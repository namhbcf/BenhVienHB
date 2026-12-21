# Bệnh viện Đa khoa Hòa Bình — Digital Twin 3D & Dẫn đường vào viện

Ứng dụng web một trang (SPA) dựng mô hình **3D mở mái toàn khuôn viên Bệnh viện Đa khoa Hòa Bình**
(33 khối nhà, 45 khoa/phòng, 7 cầu nối trên cao, Đường Cù Chính Lan, bờ Sông Đà), kèm dẫn đường
vào từng khối, tra cứu khoa phòng, quy trình khám bệnh và thông tin cấp cứu 24/7.

> Bản triển khai công khai: **https://bvweb.pages.dev**

---

## 1. Có gì trong bản phát triển này

Repo gốc: `https://github.com/namhbcf/BenhVienHB` (nhánh `main`). Bản này giữ nguyên toàn bộ dữ liệu
và mô hình 3D, đồng thời bổ sung:

| Nhóm | Nội dung |
| --- | --- |
| **Giao diện** | **100% 3D** — bỏ hoàn toàn bản đồ Leaflet 2D (kèm `leaflet` khỏi dependencies) và bỏ mọi bản dựng 2D dự phòng. Chấm điểm xuất phát ngay trên mô hình 3D (raycast xuống mặt đất → toạ độ WGS84). |
| **Cấp cứu** | Thẻ **Cấp cứu 24/7** luôn hiện trên header, hoạt động **không cần mạng, không cần AI, không cần WebGL**: số 115, tổng đài bệnh viện, 3 bước đường tới Nhà B4, checklist chuẩn bị. |
| **Quy trình khám** | Panel **Quy trình khám bệnh** 4 bước (A2 → A6 → B3 → TH) có thời gian ước tính, mét nội viện, chọn phương tiện/cổng, dẫn đường từng bước. |
| **Tra cứu** | Tìm **không dấu tiếng Việt** (`tim mach` → Khoa Nội tim mạch · B7 Tầng 4), kết quả theo **khoa + tầng + khối**, gộp 45 khoa chính thức với sơ đồ tầng của 33 khối. |
| **Phiếu hẹn** | Đổi thành **“Phiếu chuẩn bị đi khám”** trung thực: có cảnh báo rõ không phải lịch hẹn đã xác nhận, validate họ tên/SĐT VN/ngày khám, lưu cục bộ, xuất **.ics** thêm vào lịch điện thoại. VietQR gắn nhãn **MINH HỌA**. |
| **Routing** | Sửa lỗi tuyến 3D **xuyên qua Căng tin CT và Nhà B5**, chọn cổng theo phương tiện, tổng khoảng cách các bước khớp tổng tuyến. |
| **Giờ hoạt động** | Mô hình giờ phục vụ theo khối: cấp cứu 24/7 (B4), nội trú 24/7 (B5, B7, B8, B9…), cận lâm sàng, hành chính, khu kỹ thuật — thay cho suy đoán cũ. |
| **WebGL** | Luôn dựng cảnh Three.js gốc (không có bản 2D). Nếu trình duyệt chưa bật WebGL khi vào trang, **popup tự động mở** với nút một-bấm **“Mở ngay bản 3D (tự bật WebGL)”**: trên Windows, nút này gọi protocol `bvweb3d://` đã đăng ký sẵn → mở Chrome với hồ sơ riêng đã cho phép GPU (`--ignore-gpu-blocklist`), dùng WebGL phần cứng (Intel/AMD/NVIDIA). Kèm biểu tượng **“Benh vien 3D (WebGL)”** ngoài Desktop (máy phát triển), nút “Tôi đã bật WebGL — thử lại”, và hướng dẫn thủ công thu gọn cho trình duyệt khác. Mất ngữ cảnh WebGL giữa chừng cũng mở lại popup. |
| **Kiểm thử** | 60+ test `node:test` (dữ liệu, routing hình học, tìm kiếm, phiếu hẹn, cấp cứu, giờ hoạt động, API server) + smoke test giao diện bằng Chrome headless. |

---

## 2. Chạy dự án

Yêu cầu: **Node.js ≥ 20** (khuyến nghị 20/22/24; máy phát triển dùng Node 26).

```bash
npm install          # cài phụ thuộc
npm run dev          # dev server (Vite middleware) tại http://localhost:3000
npm test             # toàn bộ test tự động
npm run lint         # kiểm tra kiểu TypeScript
npm run build        # build production vào dist/
npm run preview      # xem thử bản build
```

`npm run dev` chạy `tsx server.ts` (Express + Vite middleware). API AI cần biến môi trường:

```bash
# .env
GEMINI_API_KEY=...   # tuỳ chọn: chỉ cần cho Trợ lý AI / Veo / TTS
PORT=3000
```

Không có `GEMINI_API_KEY` thì mọi tính năng khác vẫn chạy bình thường; các endpoint `/api/ai/*`
trả `503` kèm thông báo tiếng Việt dễ hiểu.

---

## 3. Kiểm thử

```bash
npm test                      # node:test qua tsx (campus, tìm kiếm, phiếu hẹn, cấp cứu,
                              #  giờ hoạt động, hành trình, routing hình học, nội dung, API)
npm run test:server           # riêng test API Express
node scripts/smoke-ui.mjs --swiftshader   # smoke test giao diện + ảnh chụp (cần preview đang chạy)
node scripts/smoke-ui.mjs                 # kiểm tra nhánh "không có WebGL": popup tự mở, không crash
npm run test:ui               # tự build + preview + smoke test
```

Ảnh chụp kiểm thử được lưu ở `docs/screenshots/`.

### Những gì được kiểm chứng tự động

- 33 khối, 7 cầu nối, 45 khoa/phòng, ánh xạ khoa → tầng/khối, 6 điểm xuất phát.
- **Không tuyến 3D nào cắt qua footprint khối nhà** (quét 33 khối × 6 điểm đi × 4 cổng × 3 phương tiện).
- Chọn cổng theo phương tiện (ô tô → Cổng 1, xe máy → Cổng 2, đi bộ → cổng gần nhất).
- Tổng khoảng cách các bước = tổng chiều dài tuyến.
- Tìm không dấu: `tim mach` → B7, `rang ham mat` → B6, `cap cuu` → B4.
- Phiếu hẹn: SĐT Việt Nam, ngày trong 60 ngày, mã phiếu ổn định, file `.ics` đúng RFC 5545.
- Thẻ cấp cứu: 115 là liên hệ chính, luôn trỏ Nhà B4 và Cổng 1.
- API: `/api/health`, validate 400, thiếu key 503 — không gọi mạng ngoài.

---

## 4. Triển khai

### Cloudflare Pages (bản đang chạy)

```bash
npm run build
npx wrangler pages deploy dist --project-name=bvweb --branch=main
```

Cấu hình kèm theo: `public/_headers` (cache + security headers) và `dist/404.html`
(SPA fallback do plugin trong `vite.config.ts` sinh ra).

### GitHub Pages

Workflow `.github/workflows/deploy-pages.yml` đã có sẵn; `vite.config.ts` dùng `base: './'`
nên chạy được cả ở subpath. Lưu ý bản GitHub Pages là **tĩnh**: không có `/api/*`, nên các
tính năng AI sẽ báo chưa cấu hình (phần còn lại vẫn hoạt động đầy đủ).

### Máy chủ riêng

```bash
npm run build
NODE_ENV=production PORT=8080 npm start
```

---

## 5. Cấu trúc mã nguồn

```
src/
  App.tsx                     # khung ứng dụng 3D + HUD + điều phối panel/modal
  main.tsx                    # bootstrap React + ErrorBoundary
  index.css                   # Tailwind v4 + tiện ích
  scene/HospitalScene3D.tsx   # toàn bộ cảnh Three.js (33 khối, cây, đường, tuyến, mưa, flyover)
  scene/textures.ts           # sinh texture bằng canvas (không phụ thuộc ảnh ngoài)
  components/
    AppErrorBoundary.tsx      # chống trắng trang khi lỗi render
    WebGLEnableModal.tsx      # popup tự bật hướng dẫn bật WebGL + nút thử lại
    EmergencyCard.tsx         # thẻ cấp cứu 24/7 (offline)
    PatientJourneyPanel.tsx   # quy trình khám bệnh
    DepartmentSearchModal.tsx # tra cứu khoa phòng không dấu
    DigitalHealthModal.tsx    # phiếu chuẩn bị đi khám / BHYT / VietQR minh họa
    EntranceRoutePanel.tsx    # dẫn đường vào viện
    BuildingInspector.tsx     # chi tiết khối nhà + giờ hoạt động
    GuidedTourBar.tsx         # tham quan 3D
    AIStudioModal.tsx         # Trợ lý AI / Veo / TTS (cần GEMINI_API_KEY)
    HospitalInfoModal.tsx     # hồ sơ, đối tác, lịch sử, nguồn dữ liệu
  data/                       # dữ liệu chuẩn: khối nhà, khoa phòng, OSM, video, đối tác
  utils/
    campusRouting.ts          # đồ thị đường nội viện (Dijkstra) + tuyến vào cổng
    geoProjection.ts          # chiếu toạ độ local ↔ WGS84
    hospitalSearch.ts         # tìm kiếm tiếng Việt không dấu
    appointment.ts            # validate phiếu hẹn, mã phiếu, .ics, ma trận QR
    emergency.ts              # nội dung cấp cứu offline
    patientJourney.ts         # hành trình 4 bước + thời gian
    operatingHours.ts         # giờ phục vụ theo khối
  server/app.test.ts          # test API Express
server.ts                     # Express: /api/health, /api/ai/guide, /api/ai/veo-prompt, /api/ai/tts
scripts/run-tests.mjs         # runner test đa nền tảng
scripts/smoke-ui.mjs          # smoke test giao diện bằng Chrome headless
```

---

## 6. Ghi chú về tính trung thực của dữ liệu

Trang web là công cụ **hỗ trợ di chuyển và tra cứu**, không phải hệ thống đặt khám của bệnh viện:

- Phiếu hẹn tạo trên máy người dùng, **không gửi tới bệnh viện** — luôn hiển thị cảnh báo này.
- VietQR và mức phí chỉ là **hình minh họa quy trình**, không dùng để thanh toán.
- Thời gian/ khoảng cách là **ước tính** từ dữ liệu địa hình đã nướng sẵn và OSRM công khai.
- Trong tình huống nguy kịch, luôn **gọi 115** — thẻ cấp cứu nhắc điều này ở mọi màn hình.

Nguồn dữ liệu tham chiếu: OpenStreetMap (way `988243339`), Open-Meteo (thời tiết/AQI),
OSRM demo (tuyến xe hơi), và dữ liệu công khai của bệnh viện (hạng I, 935 giường thực kê,
45 khoa phòng, cập nhật 12/2026).
