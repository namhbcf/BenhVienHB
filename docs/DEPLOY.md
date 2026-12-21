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

### Lưu ý về bản tĩnh

Cloudflare Pages chỉ phục vụ tệp tĩnh nên **không có** `/api/*`. Ba tính năng AI
(`/api/ai/guide`, `/api/ai/veo-prompt`, `/api/ai/tts`) chỉ hoạt động khi chạy kèm
Express server (`npm run dev` hoặc `npm start` trên máy chủ riêng) và có `GEMINI_API_KEY`.
Toàn bộ tính năng còn lại (3D, tra cứu, quy trình khám, cấp cứu, dẫn đường) chạy độc lập.

## 2. Chạy trên máy chủ riêng (có API AI)

```bash
npm install
npm run build

# .env
GEMINI_API_KEY=...      # tuỳ chọn
PORT=8080

NODE_ENV=production PORT=8080 npm start
```

Kiểm tra nhanh:

```bash
curl http://localhost:8080/api/health
# {"ok":true,"aiConfigured":false,"models":{"guide":"gemini-helium","tts":"gemini-3.8-flash-lite-tts"}}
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

## 5. Vòng đời cập nhật dữ liệu

Dữ liệu bệnh viện nằm trong `src/data/hospitalData.ts`. Khi sửa (thêm khối, đổi khoa/phòng):

1. Cập nhật `HOSPITAL_BLOCKS` / `DEPARTMENT_BLOCK_MAP`.
2. `npm test` — bộ test sẽ báo nếu khoa trỏ tới khối không tồn tại, khối không reachable,
   hay tuyến 3D cắt qua footprint khối.
3. `npm run lint && npm run build`.
4. `npm run deploy:cf`.
