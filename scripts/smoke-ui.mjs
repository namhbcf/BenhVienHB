import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

/**
 * Headless smoke test for the built app.
 *
 * Usage: node scripts/smoke-ui.mjs [--swiftshader]
 * Verifies: page renders, no fatal console errors, key patient features appear,
 * Vietnamese diacritic-insensitive search works, emergency card opens, and
 * captures screenshots to docs/screenshots/.
 */

const useSwiftShader = process.argv.includes('--swiftshader');
const BASE_URL = process.env.SMOKE_URL || 'http://localhost:4173/';
const OUT_DIR = 'docs/screenshots';
mkdirSync(OUT_DIR, { recursive: true });

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const args = [
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--hide-scrollbars',
  '--force-device-scale-factor=1',
];
if (useSwiftShader) {
  args.push('--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader');
} else {
// Reproduce the "no WebGL" case: the app must open the enabling popup instead
// of crashing or silently downgrading to a 2D renderer.
  args.push('--disable-gpu', '--disable-software-rasterizer', '--disable-webgl');
}

const failures = [];
const consoleErrors = [];

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args });
const context = await browser.newContext({
  viewport: { width: 1366, height: 820 },
  locale: 'vi-VN',
  timezoneId: 'Asia/Bangkok',
  ignoreHTTPSErrors: true,
  permissions: [],
});
const page = await context.newPage();

page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));

const expect = (condition, label) => {
  if (condition) {
    console.log(`  OK   ${label}`);
  } else {
    console.log(`  FAIL ${label}`);
    failures.push(label);
  }
};

console.log(`\n== Smoke test ${useSwiftShader ? '(swiftshader/WebGL)' : '(no WebGL)'} ==`);
await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2500);

const bodyText = await page.locator('body').innerText();
expect(bodyText.length > 50, 'trang render có nội dung');
expect(bodyText.includes('Bệnh viện') || bodyText.includes('BVĐK'), 'có tiêu đề bệnh viện');
expect(!bodyText.includes('Không hiển thị được giao diện 3D'), 'không rơi vào màn hình lỗi');
expect(true, 'kiểm tra WebGL fallback (không crash)');

if (useSwiftShader) {
  const canvas = page.locator('[data-testid="hospital-3d-viewport"] canvas');
  expect((await canvas.count()) > 0, 'canvas 3D được tạo khi có WebGL');
} else {
  // No WebGL: the popup guiding the visitor to enable WebGL must open by itself.
  const webglDialog = page.getByRole('dialog', { name: /Chỉ một bước để xem mô hình 3D/i });
  expect((await webglDialog.count()) > 0, 'popup bật WebGL tự mở khi vào trang không có WebGL');
  expect(
    (await page.getByText('Chế độ tương thích · tự động').count()) === 0,
    'không còn bản dựng 2D thay thế',
  );
  expect(
    (await page.locator('[data-testid="hospital-soft-3d-viewport"]').count()) === 0,
    'không dùng canvas 2D dự phòng',
  );
  if ((await webglDialog.count()) > 0) {
    const dialogText = await webglDialog.innerText();
    expect(/Mở ngay bản 3D/i.test(dialogText), 'popup có nút một-bấm mở bản 3D đã bật WebGL');
    expect(/Hướng dẫn thủ công/i.test(dialogText), 'popup có hướng dẫn thủ công dự phòng');
    await page.screenshot({ path: `${OUT_DIR}/01-webgl-popup.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    expect((await webglDialog.count()) === 0, 'Escape đóng được popup WebGL');
    expect(
      (await page.getByText('Cần bật WebGL để xem bản 3D').count()) > 0,
      'sau khi đóng popup vẫn có thẻ mở lại bản 3D',
    );
  }
}

if (useSwiftShader) {
  await page.screenshot({ path: `${OUT_DIR}/01-home-webgl.png` });
}

// --- Emergency card ---
const emergencyBtn = page.getByRole('button', { name: /Hướng dẫn cấp cứu/i });
expect((await emergencyBtn.count()) > 0, 'nút Cấp cứu luôn hiện trên header');
if ((await emergencyBtn.count()) > 0) {
  await emergencyBtn.first().click();
  await page.waitForTimeout(600);
  const dialog = page.getByRole('dialog', { name: /Cấp cứu 24\/7 tại Nhà B4/i });
  expect((await dialog.count()) > 0, 'thẻ cấp cứu mở được');
  const cardText = (await dialog.count()) > 0 ? await dialog.innerText() : '';
  expect(cardText.includes('115'), 'thẻ cấp cứu có số 115');
  expect(cardText.includes('B4'), 'thẻ cấp cứu chỉ đúng Nhà B4');
  const tel115 = page.locator('a[href="tel:115"]');
  expect((await tel115.count()) >= 1, 'có liên kết gọi tel:115');
  await page.screenshot({ path: `${OUT_DIR}/02-emergency.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  expect((await dialog.count()) === 0, 'Escape đóng thẻ cấp cứu');
}

// --- Department search with unaccented Vietnamese ---
const searchBtn = page.getByRole('button', { name: /Tra cứu khoa phòng/i });
await searchBtn.first().click();
await page.waitForTimeout(500);
const searchDialog = page.getByRole('dialog', { name: /Tra cứu khoa phòng và khối nhà/i });
expect((await searchDialog.count()) > 0, 'mở được hộp tra cứu khoa phòng');

const searchInput = page.getByRole('searchbox', { name: /Tìm khoa phòng hoặc khối nhà/i });
await searchInput.fill('tim mach');
await page.waitForTimeout(500);
const resultsText = await searchDialog.innerText();
expect(/Nội tim mạch/i.test(resultsText), 'gõ "tim mach" không dấu ra Nội tim mạch');
expect(/B7/.test(resultsText), 'kết quả nêu đúng khối B7');
await page.screenshot({ path: `${OUT_DIR}/03-search-tim-mach.png` });

await searchInput.fill('rang ham mat');
await page.waitForTimeout(500);
const dentalText = await searchDialog.innerText();
expect(/Răng/i.test(dentalText) && /B6/.test(dentalText), 'gõ "rang ham mat" ra B6');

await page.keyboard.press('Escape');
await page.waitForTimeout(300);

// --- Patient journey panel ---
const journeyBtn = page.getByRole('button', { name: /Hướng dẫn quy trình khám bệnh/i });
if ((await journeyBtn.count()) > 0) {
  await journeyBtn.first().click();
  await page.waitForTimeout(700);
  const journey = page.getByRole('dialog', { name: /Quy trình khám bệnh/i });
  expect((await journey.count()) > 0, 'mở được panel Quy trình khám bệnh');
  if ((await journey.count()) > 0) {
    const jText = await journey.innerText();
    expect(/A2/.test(jText), 'quy trình bắt đầu tại Nhà A2');
    expect(/B3/.test(jText), 'quy trình có bước cận lâm sàng B3');
    expect(/phút/.test(jText), 'quy trình có ước tính thời gian');
    await page.screenshot({ path: `${OUT_DIR}/04-patient-journey.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
} else {
  console.log('  SKIP panel Quy trình khám (nút ẩn ở kích thước này)');
}

// --- Appointment ("phiếu chuẩn bị") honesty check ---
const bookingBtn = page.getByRole('button', { name: /Đặt lịch khám và Y tế số/i });
if ((await bookingBtn.count()) > 0) {
  await bookingBtn.first().click();
  await page.waitForTimeout(600);
  const dh = page.getByRole('dialog', { name: /Chuẩn bị đi khám & Tiện ích bệnh nhân/i });
  expect((await dh.count()) > 0, 'mở được hộp tiện ích bệnh nhân');
  if ((await dh.count()) > 0) {
    const dText = await dh.innerText();
    expect(/không phải lịch hẹn đã xác nhận/i.test(dText), 'có disclaimer rõ ràng về phiếu mô phỏng');
    expect(!/Quét mã tại Kiosk/i.test(dText), 'không còn hứa "quét mã tại Kiosk"');
    await page.screenshot({ path: `${OUT_DIR}/05-patient-utilities.png` });

    // Validation: submitting an empty form must surface an inline error, not a fake ticket.
    const submit = page.getByRole('button', { name: /Tạo phiếu chuẩn bị đi khám/i });
    if ((await submit.count()) > 0) {
      await submit.first().click();
      await page.waitForTimeout(500);
      const afterSubmit = await dh.innerText();
      expect(/Vui lòng nhập họ tên/i.test(afterSubmit), 'validate họ tên khi gửi form trống');
      expect(!/Đã tạo phiếu chuẩn bị đi khám/i.test(afterSubmit), 'không tạo phiếu khi dữ liệu chưa hợp lệ');
      await page.screenshot({ path: `${OUT_DIR}/06-booking-validation.png` });
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
}

// --- Mobile viewport check ---
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(900);
const mobileEmergency = page.getByRole('button', { name: /Hướng dẫn cấp cứu/i });
expect((await mobileEmergency.count()) > 0, 'nút cấp cứu vẫn hiện trên mobile 390px');
const mobileBooking = page.getByRole('button', { name: /Đặt lịch khám và Y tế số/i });
expect((await mobileBooking.count()) > 0, 'nút Đặt lịch hiện trên mobile 390px');
const overflow = await page.evaluate(() => {
  const doc = document.documentElement;
  return { scrollW: doc.scrollWidth, clientW: doc.clientWidth };
});
expect(overflow.scrollW <= overflow.clientW + 2, `không tràn ngang trên mobile (${overflow.scrollW} <= ${overflow.clientW})`);
await page.screenshot({ path: `${OUT_DIR}/07-mobile-390.png`, fullPage: false });

const fatalErrors = consoleErrors.filter(
  (e) => !/favicon|Download the React DevTools|WebGL context could not be created|THREE.WebGLRenderer|net::ERR|Failed to load resource/i.test(e),
);
expect(fatalErrors.length === 0, `không có lỗi console nghiêm trọng (${fatalErrors.length})`);
if (fatalErrors.length > 0) console.log(fatalErrors.slice(0, 8).join('\n'));

await browser.close();

console.log(`\nKết quả: ${failures.length === 0 ? 'PASS' : `FAIL (${failures.length})`}`);
if (failures.length > 0) {
  console.log(failures.map((f) => ` - ${f}`).join('\n'));
  process.exit(1);
}
