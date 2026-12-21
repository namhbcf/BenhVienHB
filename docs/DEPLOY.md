# Triển khai & vận hành

## 1. Cloudflare Pages (bản đang chạy: https://bvweb.pages.dev)

Thông tin project (đã tạo sẵn trên tài khoản Cloudflare của chủ dự án):

| Tham số | Giá trị |
| --- | --- |
| Account ID | `5b62d10947844251d23e0eac532531dd` |
| Pages project | `bvweb` |
| Production branch | `main` |
| Domain | https://bvweb.pages.dev |

### Triển khai

```bash
# 1. Build bản tĩnh
npm run build

# 2. Đẩy lên Cloudflare Pages (cần API token có quyền Cloudflare Pages:Edit)
export CLOUDFLARE_ACCOUNT_ID=5b62d10947844251d23e0eac532531dd
export CLOUDFLARE_API_TOKEN=<token>
npx wrangler pages deploy dist --project-name=bvweb --branch=main
```

hoặc dùng script đã chuẩn bị:

```bash
npm run deploy:cf
```

### Cấu hình kèm theo

- `public/_redirects` → `/* /index.html 200` (SPA fallback: mọi đường dẫn con đều trả app shell).
- `public/_headers` → cache dài hạn cho `/assets/*` (immutable), no-cache cho `index.html`,
  `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.
- `vite.config.ts` tự sinh `dist/404.html` + `dist/.nojekyll` khi build (dùng được cho cả GitHub Pages).
- `base: './'` → bundle chạy đúng ở domain gốc lẫn subpath.

### Lưu ý về bản tĩnh & trạng thái hiện tại

**Chưa deploy đợt cập nhật này lên Cloudflare** (đang phát triển/kiểm thử local). Khi cần deploy,
chạy lệnh ở trên; bản tĩnh chỉ phục vụ frontend + `/api/health` (nếu có server).
Các tính năng AI đã bị gỡ hoàn toàn: không còn `/api/ai/*`, không cần `GEMINI_API_KEY`,
không còn phụ thuộc `@google/genai`. Toàn bộ tính năng (3D, tra cứu, gửi xe, quy trình khám,
cấp cứu, dẫn đường) chạy độc lập, không cần mạng ngoài.

## 2. Chạy trên máy chủ riêng

```bash
npm install
npm run dev                # development: http://localhost:3000

# hoặc production:
npm run build
NODE_ENV=production PORT=8080 npm start
```

Kiểm tra nhanh:

```bash
curl http://localhost:8080/api/health
# {"ok":true,"service":"bvweb-hospital-guide","aiFeatures":false,"features":["campus-3d","directory","routing","patient-guide"]}
```

## 3. GitHub Pages

Workflow `.github/workflows/deploy-pages.yml` build `dist/` rồi deploy. Do `base: './'`,
bản này chạy được ở `https://<user>.github.io/<repo>/`. Bản GitHub Pages cũng là tĩnh
(không có `/api/*`) như bản Cloudflare Pages.

## 4. Kiểm tra sau khi deploy

```bash
# Trang chủ + asset chính
curl -I https://bvweb.pages.dev/
curl -I https://bvweb.pages.dev/favicon.svg

# SPA fallback (phải trả 200, không phải 404)
curl -o NUL -w "%{http_code}\n" https://bvweb.pages.dev/khoa-phong/tim-mach
```

Hoặc chạy smoke test giao diện trên bản build local:

```bash
npm run preview &          # cổng 4173
npm run test:ui            # Chorme headless + chụp ảnh docs/screenshots/
```

## 5. Mở nhanh bản 3D trên Windows (không cần bật WebGL thủ công)

Một số máy/trình duyệt tắt WebGL (GPU bị blocklist, Remote Desktop, Chrome chạy cờ `--use-gl=disabled`) nên cảnh 3D không dựng được. Trang web **không thể tự bật WebGL thay trình duyệt** (giới hạn bảo mật của browser), nhưng có sẵn cơ chế một-bấm:

- `launch-3d.vbs` / `launch-3d.cmd` (trong thư mục dự án và trong `public/` để tải về): mở `https://bvweb.pages.dev/` bằng Chrome với hồ sơ riêng `%LOCALAPPDATA%\bvweb-chrome3d` và các cờ `--ignore-gpu-blocklist --enable-gpu-rasterization --enable-unsafe-swiftshader --no-first-run --no-default-browser-check --window-size=1600,960` → Chrome dùng GPU thật (ví dụ Intel Iris Xe · Direct3D11); chỉ khi máy không có GPU khả dụng mới rơi xuống SwiftShader.
- Protocol `bvweb3d://` đăng ký trong `HKCU\Software\Classes\bvweb3d` (không cần quyền admin) trỏ tới `wscript.exe launch-3d.vbs "%1"`. Popup “Chỉ một bước để xem mô hình 3D” gọi protocol này khi bấm **“Mở ngay bản 3D (tự bật WebGL)”**.
- Shortcut Desktop: **`Benh vien 3D (WebGL).lnk`** (máy đã cài đặt) → bấm đúp là vào thẳng cảnh 3D.

Đăng ký lại trên máy Windows khác (PowerShell):

```powershell
$vbs = 'C:\duongdan\launch-3d.vbs'
New-Item -Path 'HKCU:\Software\Classes\bvweb3d\shell\open\command' -Force | Out-Null
Set-ItemProperty 'HKCU:\Software\Classes\bvweb3d' '(default)' 'URL:BVWeb 3D Launcher'
Set-ItemProperty 'HKCU:\Software\Classes\bvweb3d' 'URL Protocol' ''
Set-ItemProperty 'HKCU:\Software\Classes\bvweb3d\shell\open\command' '(default)' 'wscript.exe "C:\duongdan\launch-3d.vbs" "%1"'
```

### Vì sao trang web không tự chạy được launcher trước khi tải?

Trình duyệt chặn mọi lệnh mở ứng dụng ngoài (custom protocol) nếu không có thao tác người dùng. Đã thử nghiệm thực tế trên Chrome (profile bị tắt WebGL) cả 4 cách không cần click: `location.href`, thẻ `<meta http-equiv="refresh">`, `window.open`, và click giả lập bằng JS — **đều không mở được launcher**. Chỉ khi có thao tác thật (bấm nút / bấm biểu tượng) Chrome mới gọi `bvweb3d://` (đã test: click nút “Mở ngay bản 3D” → cửa sổ 3D mở với GPU thật).

Vì vậy lệnh được đặt **trước khi vào web** theo hai cách:

1. **Biểu tượng / Startup**: `Benh vien 3D (WebGL).lnk` có ở Desktop, Start Menu, và thư mục Startup (tự mở bản 3D khi đăng nhập Windows). Bấm đúp là launcher chạy trước rồi mới mở trang web trong Chrome đã bật WebGL. (Muốn tắt tự khởi động: xóa shortcut trong `shell:startup`.)
2. **Protocol `bvweb3d://open`**: có thể dùng làm bookmark; mở launcher trước, sau đó trang web được tải.

Với **các thiết bị khác** (điện thoại, tablet, máy tính khác): trình duyệt chuẩn đều bật WebGL mặc định nên chỉ cần vào thẳng https://bvweb.pages.dev/ là thấy 3D ngay, không cần launcher. Đã kiểm tra Chrome mở bình thường trên chính máy này (không cờ đặc biệt): renderer `Intel Iris Xe · Direct3D11`, canvas 3D xuất hiện, không có popup. Web không thể cài đặt hay bật WebGL thay cho thiết bị khác — chỉ khi trình duyệt của thiết bị đó bị tắt WebGL thì mới cần tải `launch-3d.cmd` từ popup (Windows) hoặc bật tăng tốc đồ họa thủ công.

## 6. Vòng đời cập nhật dữ liệu

Dữ liệu bệnh viện nằm trong `src/data/hospitalData.ts`. Khi sửa (thêm khối, đổi khoa/phòng):

1. Cập nhật `HOSPITAL_BLOCKS` / `DEPARTMENT_BLOCK_MAP`.
2. `npm test` — bộ test sẽ báo nếu khoa trỏ tới khối không tồn tại, khối không reachable,
   hay tuyến 3D cắt qua footprint khối.
3. `npm run lint && npm run build`.
4. `npm run deploy:cf`.
