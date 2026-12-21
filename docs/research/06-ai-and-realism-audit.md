# 06 — Rà soát tính năng AI & nội dung thiếu thực tế; kế hoạch loại bỏ/hạn chế

- **Ngày:** 22/12/2026 (giờ máy, GMT+7)
- **Phạm vi:** chỉ đọc mã nguồn tại `C:\Users\ADMIN\Desktop\bvweb` (commit `c9f1a6f`), nhánh thiết kế “Sổ tay chỉ dẫn”. **Không sửa mã nguồn, không gọi/khởi động lại server, không deploy.**
- **Tệp duy nhất được ghi:** `docs/research/06-ai-and-realism-audit.md`.
- **Lưu ý về thời điểm:** số dòng phản ánh mã nguồn tại thời điểm đọc (commit `c9f1a6f`, ~02:38–02:50 ngày 22/12/2026). Trong lúc audit, các thành viên khác đã bắt đầu sửa song song `server.ts`, `src/App.tsx`, `src/components/AIStudioModal.tsx` (đã xóa), `BuildingInspector.tsx`, `GuidedTourBar.tsx`, `contentIntegrity.test.ts`, `app.test.ts` — các thay đổi đó **không do audit này thực hiện**; khi triển khai cần đối chiếu lại số dòng với trạng thái mới nhất. Báo cáo vẫn giữ giá trị như bản kiểm kê đầy đủ và kế hoạch hành động.
- **Giới hạn:** báo cáo này không tự xác minh thông tin bên ngoài (website bệnh viện, báo chí, OSM, ảnh thực tế). Các nội dung cần đối chiếu được đánh dấu rõ và nên chốt cùng các nghiên cứu `01`–`05`. Số test là đếm tĩnh theo `^test(` (77 test trong 9 tệp), chưa chạy lại `npm test` để tránh can thiệp khi việc khác đang làm.
- **Yêu cầu người dùng:** “hạn chế các chức năng AI thôi hoặc bỏ đi. tập trung vào nhà cửa và thiết kế thực tế ở bệnh viện nhà để xe,... đường đi các thứ trong khuôn viên bệnh viện.”

---

## 0. Kết luận & việc cần làm ngay

**Khuyến nghị mặc định: BỎ TOÀN BỘ AI khỏi sản phẩm người bệnh** — AI Studio (3 tab), Veo prompt, trợ lý Gemini, TTS, 3 route `/api/ai/*`, thư viện `@google/genai`, khóa `GEMINI_API_KEY`, mọi nhãn “AI” trên header/tour/panel/hồ sơ/tài liệu. Lý do:

1. Người dùng đã nói rõ ưu tiên “bỏ đi” và “tập trung vào nhà cửa… nhà để xe, đường đi”. AI là phần phụ, không phục vụ chỉ đường thực tế.
2. AI hiện **không hoạt động ở bản tĩnh** (Cloudflare Pages/GitHub Pages) vì không có `/api/*`; kể cả khi chạy Express, thiếu `GEMINI_API_KEY` thì mọi nút AI chỉ báo lỗi `503`. Giữ lại chỉ tạo kỳ vọng sai và thêm bề mặt bảo trì.
3. Các tab “Trợ lý AI”, “Thuyết minh AI”, “Nghe AI”, “Ghi hình & AI” chiếm chỗ trên masthead và trong panel khối nhà — những chỗ đáng lẽ dành cho “Gửi xe”, “Lối vào”, “Giờ làm việc”.
4. Phần **ghi hình 3D cục bộ** (MediaRecorder quay canvas WebGL 10 giây) **không phải AI**, nhưng đang nằm chung trong `AIStudioModal` cùng Veo/Gemini/TTS. Đề xuất: xóa cả Studio; **giữ nút “Lưu ảnh” PNG ở bottom dock** (`src/App.tsx:921-928`, `src/App.tsx:460-467`) vì nó nhẹ, cục bộ, hữu ích. Nếu lãnh đạo vẫn muốn quay video WebM, tách thành nút “Quay video 3D 10 giây” riêng, không nhãn AI, không Veo prompt — nhưng đây là ưu tiên thấp, không nên làm ngay.

**Việc không phải AI nhưng cũng nên bỏ/đổi:** tab “Đối tác & Y tế số”, “Giải thưởng Chuyển đổi số Việt Nam”, EMR/HIS/LIS/PACS kèm “Đạt chuẩn Bộ Y tế”, mạng 6 bệnh viện tuyến Trung ương, VietinBank/Viettel/VietQR, Bảo Việt, Zalo OA “nhận số thứ tự/nhắc tái khám”, VietQR minh họa kèm bảng giá tự đặt, “phiếu hẹn” giả có mã phiếu/số thứ tự/QR. Các nội dung này **chưa được kiểm chứng**, có dấu hiệu “AI-slop/demo” và không giúp người bệnh đi đúng cửa. Thay bằng: sổ tay chuẩn bị đi khám, bảng chỉ dẫn tòa nhà, bãi gửi xe theo phương tiện, giờ làm việc, hotline, nguồn dữ liệu thật đang dùng.

**Thứ tự ưu tiên**

| Ưu tiên | Việc | Tệp chính |
| --- | --- | --- |
| **P0** | Xóa AI Studio + 3 tab + Veo/TTS/trợ lý; gỡ nút header/mobile/tour/inspector; gỡ 3 route `/api/ai/*` + `@google/genai`; cập nhật test, README, DEPLOY, `.env.example`, `metadata.json` | `AIStudioModal.tsx`, `App.tsx`, `GuidedTourBar.tsx`, `BuildingInspector.tsx`, `server.ts`, `app.test.ts`, `contentIntegrity.test.ts`, `campus.test.ts`, `README.md`, `DEPLOY.md` |
| **P1** | Bỏ tab “Đối tác & Y tế số”, VietQR minh họa, bảng giá tự đặt, “Giải thưởng”, “Đạt chuẩn”; đổi “Đặt lịch” → “Chuẩn bị đi khám”; bỏ mã phiếu/QR giả; sửa nút “Cấp cứu” trong inspector gọi 115 | `HospitalInfoModal.tsx`, `partnersData.ts`, `DigitalHealthModal.tsx`, `PatientJourneyPanel.tsx`, `App.tsx`, `BuildingInspector.tsx`, `smoke-ui.mjs` |
| **P1** | Thay nội dung phóng đại trong tour/checkup; sửa mô tả tour Cổng 1 (“điểm mở dải phân cách” sai theo người dùng); thêm nội dung gửi xe & lối vào theo phương tiện | `youtubeVideos.ts`, `hospitalData.ts`, `GuidedTourBar.tsx`, `EntranceRoutePanel.tsx` |
| **P2** | Dọn dữ liệu chết: catalog YouTube không render, `cinemaFlyover`, ảnh chụp cũ; đối chiếu số liệu với nghiên cứu 01–05 | `youtubeVideos.ts`, `HospitalScene3D.tsx`, `docs/screenshots/`, `hospitalData.ts` |

---

## 1. Kiểm kê đầy đủ tính năng/nội dung AI (file:dòng + mô tả + phân loại)

### 1.1. `src/App.tsx` — nơi phơi bày và điều phối AI

| Dòng | Nội dung | Phân loại |
| --- | --- | --- |
| 68 | `import { AIStudioModal, type AIStudioTab } from './components/AIStudioModal'` | **BỎ HẲN** |
| 116–117 | State `aiStudioOpen`, `aiStudioTab` (mặc định `'cinema'`) | **BỎ HẲN** |
| 160 | `anyModalOpen` tính cả `aiStudioOpen` (khóa phím tắt khi mở AI Studio) | **BỎ HẲN** |
| 414–418 | `handleOpenAiStudio(tab, blockId)` — mở modal, gán khối đang chọn | **BỎ HẲN** |
| 620, 624 | Nút “Đặt lịch” + `aria-label="Đặt lịch khám và Y tế số"` | **GIỮ nhưng đổi tên** → “Chuẩn bị đi khám” (xem §3.2) |
| 626–634 | Nút masthead “Ghi hình & AI” (icon `Sparkles`, `aria-label="AI Studio và Quay Video 3D"`) | **BỎ HẲN** |
| 652, 719 | Mobile shortcut + mục menu “Đặt lịch & Y tế số” / aria “Đặt lịch khám và Y tế số” | **ĐỔI TÊN** |
| 728–732 | Mục menu mobile “Ghi hình & AI Studio” gọi `handleOpenAiStudio('cinema')` | **BỎ HẲN** |
| 987 | `<GuidedTourBar onOpenAiVoice={(blockId) => handleOpenAiStudio('voice', blockId)} />` | **BỎ HẲN** prop |
| 997 | `<BuildingInspector onOpenAiVoice={...} />` | **BỎ HẲN** prop |
| 1008–1018 | Render `<AIStudioModal ... />` | **BỎ HẲN** |
| 1068 | `onOpenDigitalHealth={(tab) => handleOpenDigitalHealth(tab)}` truyền cho `HospitalInfoModal` (phục vụ nút hành động của đối tác) | **BỎ** khi bỏ tab đối tác |
| 20 | Icon `Sparkles` chỉ dùng cho nút “Ghi hình & AI” (dòng 632) → xóa khỏi import | **BỎ** |
| 460–467, 921–928 | `handleCaptureImage` + nút “Lưu ảnh” PNG cục bộ | **GIỮ** (không phải AI) |
| 835–844 | Nút la bàn tour `Compass` bật `GuidedTourBar` | **GIỮ** tour, chỉ bỏ phần AI voice |
| 538–587, 589–601 | Masthead: thương hiệu, Cấp cứu, các nút điều hướng | **GIỮ**, bố cục lại theo §4 |

Ghi chú: sau khi bỏ, `Sparkles` không còn nơi dùng; `Camera`, `Download` vẫn dùng cho bottom dock. Không có nút AI nào khác ngoài Studio.

### 1.2. `src/components/AIStudioModal.tsx` — toàn bộ 827 dòng là “AI Studio”

| Dòng | Nội dung | Phân loại |
| --- | --- | --- |
| 1–35, 56–127 | Component, props, state 3 tab (`cinema`, `guide`, `voice`), `QUICK_AI_QUESTIONS` (49–54) | **BỎ HẲN cả tệp** |
| 23, 25–35, 43–47 | Type `AIStudioTab`, `AIStudioModalProps`, `GuideResponse`, `VeoPromptResponse` | **BỎ HẲN** |
| 69–76, 129–197 | Tab 1a: quay canvas WebGL bằng `MediaRecorder` 10 giây (`startLiveDroneRecording`, `stopRecording`) — **không phải AI** nhưng gắn chặt trong Studio | **BỎ HẲN cùng Studio** (giữ “Lưu ảnh” ở dock; quay video là tùy chọn tách riêng sau) |
| 199–202 | “Chụp Keyframe” phục vụ Veo 3 Image-to-Video | **BỎ HẲN** |
| 204–245, 496–602 | Tab 1b: **Xưởng Kịch bản Veo 3** (`POST /api/ai/veo-prompt`), chọn khối/phong cách, sinh prompt tiếng Anh, nút sao chép; nút “Tạo Kịch bản Veo 3 bằng Gemini” (561) | **BỎ HẲN** |
| 247–277, 606–721 | Tab 2: **Trợ lý AI Dẫn đường** (`POST /api/ai/guide`), câu hỏi nhanh, hiển thị câu trả lời + mã khối + nguồn Google Search | **BỎ HẲN** |
| 279–314, 723–822 | Tab 3: **Thuyết minh Giọng nói Tiếng Việt AI** (`POST /api/ai/tts`), phạm vi toàn cảnh/khối/tuyến, phát `<audio>` + tải WAV | **BỎ HẲN** |
| 322, 339–347 | `aria-label="Google AI Studio & Quay Video 3D Drone"`; eyebrow “Google AI Studio · Quay Drone 3D · Gemini Search & TTS”; tiêu đề “AI Studio & Quay Video 3D Mở Mái” | **BỎ HẲN** |
| 365–368 | 3 tab “Quay 3D & Kịch bản Veo 3”, “Trợ lý AI Dẫn đường”, “Thuyết minh AI (TTS)” | **BỎ HẲN** |
| 396 | Nhãn “WebM · 100% cục bộ” (chữ “100%” marketing) | **BỎ** cùng Studio |

### 1.3. `src/components/GuidedTourBar.tsx` — tour 3D có nút AI voice

| Dòng | Nội dung | Phân loại |
| --- | --- | --- |
| 1 | `import { ..., Volume2, ... }` | **BỎ** `Volume2` |
| 8, 16 | Prop `onOpenAiVoice` | **BỎ HẲN** |
| 26 | `aria-label="Tham quan khuôn viên 3D có thuyết minh"` → đổi “Tham quan khuôn viên 3D theo từng điểm dừng” | **ĐỔI TÊN** |
| 119–131 | Nút “Thuyết minh AI” (icon loa) | **BỎ HẲN** |
| 133–152 | Nút “Điểm dừng trước” / “Tiếp” | **GIỮ** |
| 21–22, 35–117 | Nội dung điểm dừng, số thứ tự, progress ticks | **GIỮ** (tour văn bản thuần; xem §3.3 về nội dung) |

### 1.4. `src/components/BuildingInspector.tsx` — nút “Nghe AI”

| Dòng | Nội dung | Phân loại |
| --- | --- | --- |
| 9 | `Volume2` trong import | **BỎ** |
| 26, 34 | Prop `onOpenAiVoice` | **BỎ HẲN** |
| 255 | `grid-cols-3` cho cụm nút thao tác nhanh | **SỬA** → `grid-cols-2` (còn “Chuẩn bị đi khám” và “Cấp cứu”) |
| 256–267 | Nút “Đặt lịch” mở form chuẩn bị | **ĐỔI TÊN** “Chuẩn bị đi khám” |
| 268–281 | Nút **“Nghe AI”** mở `AIStudioModal('voice')` | **BỎ HẲN** |
| 282–288 | Nút “Cấp cứu” nhưng `href="tel:0353919595"` (tổng đài), không phải `115` | **SỬA**: gọi `tel:115` (hoặc ghi rõ “Gọi tổng đài”); đây là lỗi an toàn/nội dung, không chỉ AI |

### 1.5. `server.ts` — toàn bộ phần AI phía máy chủ

| Dòng | Nội dung | Phân loại |
| --- | --- | --- |
| 1 | `import 'dotenv/config'` — chỉ cần nếu còn đọc `.env` (`GEMINI_API_KEY`, `PORT`) | **CÂN NHẮC BỎ** nếu bỏ `.env`/khóa; nếu vẫn dùng `PORT` trong `.env` có thể giữ `dotenv` |
| 6 | `import { GoogleGenAI } from '@google/genai'` | **BỎ HẲN** |
| 18–21 | `resolveGeminiApiKey()` | **BỎ HẲN** |
| 23–38 | `HOSPITAL_CONTEXT` (ngữ cảnh nhồi vào prompt AI) | **BỎ HẲN** |
| 40–48 | `extractTextFromInteraction` | **BỎ HẲN** |
| 50–76 | `extractSourcesFromInteraction` (nguồn Google Search) | **BỎ HẲN** |
| 78–83 | `buildGateDirectoryText()` — chỉ dùng cho prompt AI | **BỎ HẲN** |
| 85–105 | `buildGuidePrompt()` — “Bạn là Trợ lý AI Dẫn đường…” | **BỎ HẲN** |
| 107–139 | `BLOCK_CODES_LONGEST_FIRST`, `MENTIONED_BLOCK_PATTERN`, `extractMentionedBlockIds()` — trích mã khối từ câu trả lời AI | **BỎ HẲN** |
| 141–169 | `selectTtsFocusFloors()` — chọn tầng cho TTS | **BỎ HẲN** |
| 171–194 | `buildTtsBlockScript()` | **BỎ HẲN** |
| 196–210 | `buildTtsScript()` | **BỎ HẲN** |
| 212–246 | `CreateAppOptions`, khởi tạo client `GoogleGenAI` thường + `v1beta` cho audio, header `User-Agent: aistudio-build` | **BỎ HẲN** |
| 248–249 | `express.json({ limit: '1mb' })` — chỉ cần cho POST AI; sau khi bỏ có thể giữ vô hại hoặc bỏ | **BỎ** (tối giản) |
| 251–261 | `GET /api/health` trả `aiConfigured` và `models: { guide:'gemini-helium', tts:'gemini-3.8-flash-lite-tts' }` | **GIỮ nhưng thu gọn**: `{ ok: true }` (hoặc thêm `service`), bỏ trường AI/model |
| 263–309 | `POST /api/ai/guide` — Trợ lý Gemini + Google Search grounding | **BỎ HẲN** |
| 311–387 | `POST /api/ai/veo-prompt` — sinh prompt Veo 3 + “Vietnamese director notes”, fallback prompt tiếng Anh | **BỎ HẲN** |
| 389–438 | `POST /api/ai/tts` — gọi Gemini TTS, trả `audioDataUrl` base64 + `script` | **BỎ HẲN** |
| 466–478 | `startServer` log “Digital Twin server” | **ĐỔI TÊN** log → “Sổ tay chỉ dẫn 3D BVĐK Hòa Bình” (không bắt buộc) |

Sau khi bỏ: `createApp()` chỉ còn `GET /api/health` + (khi mount) Vite/static; không cần `GEMINI_API_KEY`, không gọi mạng ngoài. Có thể cân nhắc bỏ hẳn Express nếu chỉ phục vụ tệp tĩnh, nhưng **giữ `/api/health`** là rẻ và phù hợp ghi chú kiểm tra vận hành.

### 1.6. Phụ thuộc, cấu hình, metadata, tài liệu, ảnh chụp

| Tệp:dòng | Nội dung | Phân loại |
| --- | --- | --- |
| `package.json:19` | `"@google/genai": "^2.4.0"` — chỉ dùng ở `server.ts:6` và `contentIntegrity.test.ts:13` | **BỎ** khỏi dependencies (cập nhật `package-lock.json` bằng `npm uninstall @google/genai` hoặc sửa lock tương ứng) |
| `package.json:23` | `"dotenv": "^17.2.3"` — chỉ dùng `server.ts:1` | **TÙY**: giữ nếu vẫn đọc `PORT` từ `.env`; bỏ nếu không |
| `package.json:14` | `"test:server": "tsx --test src/server/app.test.ts"` | **GIỮ** (test health/404 sau khi viết lại) |
| `package.json:2,6` | `"name": "react-example"`, scripts | Không ảnh hưởng; có thể đổi tên gói cho sạch |
| `.env.example:1-9` | Toàn bộ là boilerplate AI Studio: `GEMINI_API_KEY`, `APP_URL`, chú thích “Required for Gemini AI API calls”, “Secrets panel in AI Studio UI” | **BỎ HẲN** hoặc thay bằng `PORT=3000` |
| `metadata.json:5` | `"majorCapabilities": ["MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"]` | **BỎ** capability |
| `metadata.json:2-3` | Tên/mô tả cũ “3D & Bản đồ Đường vào” (không còn bản đồ 2D) | **SỬA** cho khớp “Sổ tay chỉ dẫn 3D” |
| `.gitignore:10` | `public/assets/aistudio/` | **BỎ** dòng thừa |
| `vite.config.ts:55-59` | Chú thích “HMR is disabled in AI Studio via DISABLE_HMR env var” | **SỬA** chú thích (giữ cơ chế `DISABLE_HMR` nếu cần cho agent/CI) |
| `README.md:19` | “Cấp cứu… không cần mạng, không cần AI, không cần WebGL” | **GIỮ ý**, bỏ chữ “không cần AI” (không còn AI để nhắc) |
| `README.md:22` | Mô tả “Phiếu hẹn… VietQR gắn nhãn MINH HỌA” | **SỬA** theo §3.2 |
| `README.md:43-52` | Hướng dẫn `GEMINI_API_KEY`, “các endpoint `/api/ai/*` trả 503” | **BỎ/SỬA**: không cần khóa API; chỉ còn `PORT` |
| `README.md:78` | “API: `/api/health`, validate 400, thiếu key 503” | **SỬA**: `/api/health` trả `ok`; `/api/ai/*` đã gỡ → 404 |
| `README.md:97-98` | “bản GitHub Pages tĩnh: các tính năng AI sẽ báo chưa cấu hình” | **BỎ/SỬA** |
| `README.md:128` | `AIStudioModal.tsx # Trợ lý AI / Veo / TTS` | **BỎ** dòng |
| `README.md:140` | `server.ts # Express: /api/health, /api/ai/guide, /api/ai/veo-prompt, /api/ai/tts` | **SỬA** còn `/api/health` |
| `README.md:18,26` | “Giao diện 100% 3D”, “60+ test” | **SỬA** câu chữ (“Giao diện 3D, không có bản đồ 2D dự phòng”; cập nhật số test sau khi chạy) |
| `README.md:116,142` | Nhắc “flyover” trong mô tả scene | **SỬA** nếu xóa `cinemaFlyover` |
| `docs/DEPLOY.md:42-45` | “Ba tính năng AI… chỉ hoạt động khi chạy kèm Express + GEMINI_API_KEY” | **BỎ/SỬA**: bản tĩnh không có `/api/*`; bản Express chỉ thêm `/api/health` |
| `docs/DEPLOY.md:47-58` | Mục “Chạy trên máy chủ riêng (có API AI)”, `GEMINI_API_KEY=...` | **SỬA** tiêu đề & bỏ khóa |
| `docs/DEPLOY.md:60-65` | Ví dụ `curl /api/health` trả `aiConfigured:false, models:{...}` | **SỬA** theo response mới |
| `docs/screenshots/review-aistudio.png` | Ảnh chụp AI Studio cũ (~293 KB) | **XÓA** (hoặc chuyển khỏi thư mục công khai); rà thêm các ảnh `review-*`, `design-*`, `oneclick-*` cũ |
| `index.html:20-45` | Title/meta/OG — **không nhắc AI**, đã đúng hướng “Sổ tay chỉ dẫn 3D & Đường vào” | **GIỮ**; chỉnh số liệu nếu nghiên cứu 01 khác |
| `src/index.css` | Không có class/CSS riêng cho AI | Không cần sửa |
| `public/` | Không có asset AI; chỉ favicon, launcher WebGL, `_headers`, `_redirects` | Không cần sửa |

### 1.7. Test hiện có liên quan AI

| Tệp:dòng | Nội dung | Phân loại |
| --- | --- | --- |
| `src/server/app.test.ts:8-14` | Xóa `GEMINI_API_KEY`, khóa giả `FAKE_API_KEY`, comment AI | **BỎ** |
| `src/server/app.test.ts:16-18,25-57` | `WithServerOptions.apiKey`, set/restore env key trong `withServer` | **BỎ** (đơn giản hóa `withServer`) |
| `src/server/app.test.ts:67-73` | Test `createApp()` không listen, 404 route lạ | **GIỮ** |
| `src/server/app.test.ts:75-101` | Health trả `aiConfigured:false/true` + `models` | **VIẾT LẠI**: `ok:true`, không còn `aiConfigured`/`models` |
| `src/server/app.test.ts:103-165` | 6 test 400/503 cho `/api/ai/guide`, `/api/ai/veo-prompt`, `/api/ai/tts` | **THAY** bằng test 404 cho 3 route đã gỡ (POST + có thể GET) |
| `src/data/contentIntegrity.test.ts:2-6,10-13,32-39` | Header/import phục vụ test prompt/TTS/AI (GoogleGenAI, `once`, `Server`, helper server) | **BỎ** |
| `src/data/contentIntegrity.test.ts:502-852` | Mục 4: 7 test AI/TTS: prompt guide (505–547), `extractMentionedBlockIds` (549–611), chọn tầng TTS (613–661), nội dung TTS (663–730), route guide/tts với Gemini giả (732–852) | **BỎ TOÀN BỘ MỤC 4** |
| `src/data/contentIntegrity.test.ts:165-500` | Mục 1–3: đối chiếu video/tour với `hospitalData` | **GIỮ** nếu giữ catalog video; nếu bỏ catalog thì viết lại cho tour (xem §3.4) |
| `src/data/contentIntegrity.test.ts:855-998` | Mục 5: map thời tiết WMO → hiệu ứng 3D & nhãn tiếng Việt — **không phải AI** | **GIỮ** |
| `src/utils/campus.test.ts:31-38` | Import `HOSPITAL_YOUTUBE_VIDEOS`, `getVideoById`, `getVideosForBlock` | **SỬA** nếu bỏ catalog |
| `src/utils/campus.test.ts:180-208` | Test ≥20 video, video ↔ khối, tour 6 điểm, checkup 4 bước | **SỬA**: bỏ phần catalog video nếu xóa; giữ tour/checkup/milestones |
| `src/utils/campus.test.ts:39-45,210-226` | Test mảng đối tác (`CENTRAL_HOSPITAL_PARTNERS`, `DIGITAL_HEALTH_SYSTEMS`, `ECOSYSTEM_PARTNERS`) | **BỎ** nếu xóa 3 mảng; **GIỮ** test thời tiết (228–233) |
| `scripts/run-tests.mjs:16-26` | Danh sách 9 tệp test tường minh, có `src/server/app.test.ts`, `src/data/contentIntegrity.test.ts` | **GIỮ**; gỡ tệp nếu xóa hẳn (vd `appointment.test.ts` khi bỏ flow phiếu) |
| `src/utils/appointment.test.ts` (7 test) | Test validate phiếu, mã, `.ics`, ma trận QR | **GIỮ tạm** nếu còn nhắc lịch; **XÓA** nếu bỏ hẳn flow tạo phiếu/QR (xem §3.2) |

### 1.8. Comment/tài liệu còn nhắc AI (không phải tính năng, nên dọn để khỏi “mùi AI”)

| Tệp:dòng | Nội dung | Xử lý |
| --- | --- | --- |
| `src/utils/emergency.ts:12` | “…must never depend on the network, the Gemini API, the map…” | Sửa thành “không phụ thuộc mạng hay WebGL” |
| `src/components/EmergencyCard.tsx:25` | “no network, no Gemini, no map” | Sửa tương tự |
| `src/utils/hospitalSearch.ts:236` | “…the AI assistant so every answer points at a real door.” | Sửa thành “trợ lý tra cứu nội bộ” hoặc bỏ |
| `src/utils/campusRouting.ts:743` | “(100% free, zero API keys, short timeout…)” — nói về OSRM, không phải AI | Có thể giữ; bỏ “100%” marketing |
| `src/utils/patientJourney.ts:57-64` | Ghi chú BHYT/VNeID/VietQR cho người bệnh | Xem §3.2 |
| `src/components/PatientJourneyPanel.tsx:45-46` | Comment “Mở luồng đặt lịch khám” | Đổi theo tên mới |
| `src/utils/campus.test.ts:156`, `src/data/hospitalData.ts:1157` | Comment nội bộ “100%” | Không phải nội dung người dùng; có thể sửa cho sạch |
| `src/App.tsx:480` | Comment “100% OPEN-ROOF 3D DIGITAL TWIN” | Nội bộ; có thể đổi “bản vẽ 3D mở mái” |

---

## 2. Phân loại tổng hợp (quyết định đề xuất)

| Mục | Phân loại | Lý do ngắn |
| --- | --- | --- |
| AI Studio & Quay Video 3D Mở Mái (`AIStudioModal.tsx`) | **[BỎ HẲN]** | Gộp 3 tab AI + quay video; người dùng muốn giảm tối đa AI; chỉ chạy được trên Express có key |
| Veo 3 prompt studio (`/api/ai/veo-prompt`, UI 496–602) | **[BỎ HẲN]** | Công cụ nội bộ làm marketing, không cho người bệnh; “render Veo 3 cần khóa API trả phí” dễ gây hiểu nhầm |
| Trợ lý Gemini dẫn đường (`/api/ai/guide`, tab “Trợ lý AI Dẫn đường”) | **[BỎ HẲN]** | Thay bằng tra cứu khoa phòng không dấu + quy trình khám + bảng chỉ dẫn; AI có thể bịa đường/cổng |
| Gemini TTS / “Thuyết minh AI” / “Nghe AI” (`/api/ai/tts`) | **[BỎ HẲN]** | Không cần thiết; tour văn bản đã đủ; phụ thuộc key, giọng AI không phải giọng bệnh viện |
| Ghi hình 3D cục bộ (MediaRecorder WebM) | **[BỎ cùng Studio]** (tùy chọn tách nút “Quay video 3D” riêng) | Không phải AI, nhưng là tính năng phụ; “Lưu ảnh” PNG ở dock đã đủ nhu cầu chia sẻ |
| Chụp Keyframe cho Veo 3 | **[BỎ HẲN]** | Chỉ phục vụ Veo; “Lưu ảnh” đã có |
| 3 route `/api/ai/*` + client Gemini + `@google/genai` + `GEMINI_API_KEY` | **[BỎ HẲN]** | Không còn consumer; giảm dependency, bề mặt lỗi, chi phí |
| `GET /api/health` | **[GIỮ thu gọn]** | Dùng chẩn đoán vận hành; trả `{ ok: true }`, bỏ `aiConfigured`/`models` |
| Tour tham quan 3D (`GUIDED_3D_TOUR_STOPS`, `GuidedTourBar`, nút la bàn) | **[GIỮ]** (bỏ nút “Thuyết minh AI”, đổi aria) | Trực tiếp phục vụ “nhà cửa, đường đi”; 6 điểm dừng text ngắn |
| “Lưu ảnh” PNG ở bottom dock | **[GIỮ]** | Cục bộ, không AI, hữu ích cho khách tham quan |
| Nút “Cấp cứu” trên header + `EmergencyCard` | **[GIỮ]** | Ưu tiên an toàn; sửa nút “Cấp cứu” trong inspector gọi 115 |
| Tra cứu khoa phòng không dấu, Quy trình khám, Đường vào, cảnh 3D mở mái, nhãn giờ hoạt động | **[GIỮ]** | Đúng trọng tâm người dùng |
| “Đặt lịch & Y tế số” / form tạo phiếu hẹn | **[GIỮ THU GỌN/ĐỔI TÊN]** → “Chuẩn bị đi khám” | Giữ checklist chuẩn bị; bỏ mã phiếu/số thứ tự/QR giả/họ tên-SĐT lưu máy |
| Tab “VietQR (minh họa)” + bảng giá tự đặt + logo VietinBank | **[BỎ HẲN]** | Không dùng để thanh toán; giá có thể sai; thêm rủi ro hiểu nhầm |
| Tab “Đối tác & Y tế số”: mạng BV Trung ương, EMR/HIS/LIS/PACS, giải thưởng, VNeID/VietQR/Bảo Việt/Zalo OA | **[BỎ khỏi UI]** (dữ liệu giữ trong kho tham khảo có ghi nguồn, hoặc xóa) | Chưa kiểm chứng; “Tích hợp sẵn” sai sự thật; không giúp chỉ đường |
| Tab “Tra cứu BHYT” | **[GIỮ THU GỌN]** | Giữ link tra cứu BHXH chính thức + hướng dẫn giấy tờ chung; bỏ tên thương hiệu/khẳng định chưa xác minh |
| Tab “Liên hệ & CSKH” (Zalo) | **[GIỮ THU GỌN]** → “Liên hệ tổng đài” | Chỉ giữ tổng đài + website; bỏ chữ “Zalo OA/nhận kết quả” gây kỳ vọng |
| Bảng thời tiết/AQI Open-Meteo | **[GIỮ]** | Dữ liệu động thật, hữu ích cho người đi khám; không phải AI |
| `HOSPITAL_YOUTUBE_VIDEOS` (28 video), `OFFICIAL_YOUTUBE_CHANNEL`, `VIDEO_CATEGORY_LABELS`, `getYoutube*` | **[BỎ/ẨN khỏi sản phẩm]** — hiện không UI nào render | Dữ liệu chết, nhiều khả năng có ID/ngày/lượt xem không kiểm chứng; xem §3.4 |
| `GUIDED_3D_TOUR_STOPS`, `PATIENT_CHECKUP_STEPS`, `HOSPITAL_HISTORY_MILESTONES` | **[GIỮ]** | Đang dùng thật (tour, quy trình, hồ sơ) |
| Mảng `CENTRAL_HOSPITAL_PARTNERS`, `DIGITAL_HEALTH_SYSTEMS`, `ECOSYSTEM_PARTNERS` | **[BỎ khỏi dữ liệu]** (hoặc tách kho tham khảo có nguồn) | Hết consumer sau khi bỏ tab; test hiện chỉ kiểm tra “có ≥N mục”, không kiểm chứng nội dung |
| Hàm thời tiết trong `partnersData.ts` (212–264) | **[GIỮ]** — chuyển sang `src/utils/weatherEffects.ts` hoặc giữ tên tệp, sửa comment | Có test và logic thật; không liên quan đối tác |
| `appointment.ts` (validate, mã phiếu, `.ics`, QR) | **[TÙY]**: giữ `.ics`/validate nếu còn nhắc lịch; bỏ mã phiếu/QR | Xem §3.2 |
| `cinemaFlyover` trong `HospitalScene3D.tsx` | **[BỎ code chết]** sau khi xóa Studio | Chỉ `AIStudioModal` gọi; `captureScreenshot` vẫn cần cho “Lưu ảnh” |
| Ảnh `docs/screenshots/review-aistudio.png` và ảnh cũ | **[BỎ/DỌN]** | Tránh tài liệu ghi lại giao diện AI đã bỏ |

---

## 3. Phân tích chi tiết & kế hoạch thay thế

### 3.1. P0 — Gỡ AI khỏi UI (chi tiết từng tệp)

**`src/App.tsx`**

- Xóa import `AIStudioModal` (68), xóa `Sparkles` khỏi import `lucide-react` (20). Giữ `Camera`, `Download` (dock), `Compass` (tour), `HeartPulse`, `Info`, `ListOrdered`, `Navigation`, `Search`…
- Xóa state 116–117; bỏ `aiStudioOpen` khỏi `anyModalOpen` (156–164); xóa `handleOpenAiStudio` (414–418).
- Header: xóa khối 626–634. Kết quả còn: `Cấp cứu` (591–601), `Quy trình khám` (604–616), nút “Đặt lịch” (617–625 → đổi “Chuẩn bị đi khám”), `Đường vào` (635–644). Thêm nút “Hồ sơ” nếu muốn (xem §4; hiện chỉ vào được bằng cách bấm logo 543–546, cụm thời tiết 563–566, hoặc menu mobile 733–737).
- Mobile: xóa mục 728–732; sửa nhãn mục “Đặt lịch & Y tế số” (718–722) → “Chuẩn bị đi khám”; sửa aria các nút 619, 652.
- Xóa prop `onOpenAiVoice` ở 987, 997 và khối `<AIStudioModal>` 1008–1018.
- Giữ nguyên `handleCaptureImage` (460–467), nút “Lưu ảnh” (921–928), tour state `tourActive/tourStep` (129–130), `handleToggleTour` (394–401), `applyTourStop` (376–392), `GuidedTourBar` (983–989).
- (Tùy chọn) thêm `aria-label` rõ cho nút “Lưu ảnh”: “Tải ảnh mô hình 3D về máy”.

**`src/components/GuidedTourBar.tsx`**

- Bỏ `Volume2` (1), prop `onOpenAiVoice` (8, 16), khối nút 119–131.
- Hàng thao tác còn: nút “Trước” (134–141), “Tiếp” (142–151); có thể căn phải hoặc thêm nút “Đóng” ở hàng này (đã có nút X ở 68–75). Cân nhắc hiển thị `aria-label` “Điểm dừng trước/tiếp theo”.
- Đổi aria 26 thành “Tham quan khuôn viên 3D” (không còn “có thuyết minh” vì không còn giọng đọc AI). Nếu muốn giữ chữ “thuyết minh” theo nghĩa văn bản, nên dùng “lời dẫn” để tránh liên tưởng TTS.

**`src/components/BuildingInspector.tsx`**

- Bỏ `Volume2` (9), prop 26, destructure 34, nút 268–281.
- Đổi `grid-cols-3` (255) → `grid-cols-2`; nút “Đặt lịch” (256–267) đổi “Chuẩn bị đi khám”.
- Nút “Cấp cứu” (282–288): đổi `href` thành `tel:115`; nếu muốn giữ tổng đài thì thêm nút/nhãn riêng. Trong `EmergencyCard` đã đúng 115; inspector đang gọi nhầm hotline.

**`server.ts`** — sau khi bỏ theo bảng §1.5:

```ts
import express from 'express';
import path from 'node:path';
import type { Server } from 'node:http';
import { fileURLToPath } from 'node:url';

export function createApp(): express.Express {
  const app = express();
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  return app;
}
// giữ mountFrontend(), startServer(), isDirectRun() như cũ; log đổi tên.
```

- Không còn `HOSPITAL_BLOCKS`/`HOSPITAL_GATES`/`HOSPITAL_PROFILE_2026` trong `server.ts` (các dữ liệu này vẫn nằm ở `src/data`).
- Xóa 3 route và mọi helper AI. Nếu muốn giữ lại “kịch bản thuyết minh” dạng văn bản thuần (không gọi AI), đó là tính năng mới, không nên làm trong đợt dọn này.
- Lưu ý vận hành: `npm run dev` vẫn chạy Express + Vite middleware; `npm start` (production) cần `NODE_ENV=production` để phục vụ `dist/` (hành vi sẵn có, không đổi). Trên Cloudflare/GitHub Pages không có API, nên mọi nơi gọi `/api/health` phải chấp nhận 404 — hiện không UI nào gọi `/api/health`; chỉ test/`curl` dùng.

**`package.json` / `.env.example` / `metadata.json`**

- `npm uninstall @google/genai` (cập nhật `package-lock.json`); cân nhắc `npm uninstall dotenv` nếu không dùng `.env` cho `PORT` — nếu bỏ, xóa `import 'dotenv/config'`; nếu giữ, `.env.example` chỉ còn `PORT=3000`.
- `metadata.json`: bỏ `majorCapabilities`; sửa `name`/`description` (bỏ “Bản đồ”, dùng “Sổ tay chỉ dẫn 3D”).
- Không đụng `vite.config.ts` ngoài chú thích; không đụng `public/_headers`, `_redirects`, launcher WebGL.

**Kiểm chứng sau P0**

- `npm run lint` (tsc) bắt lỗi import/prop thừa; `npm run build`; `npm test`.
- `grep -R "/api/ai\|Gemini\|GEMINI\|AIStudio\|Veo\|TTS\|Ghi hình & AI\|Thuyết minh AI\|Nghe AI" src server.ts package.json README.md docs/DEPLOY.md .env.example metadata.json scripts` → chỉ còn các chỗ cố ý (vd test 404).
- Chạy `npm run test:ui` hoặc `node scripts/smoke-ui.mjs --swiftshader` với server preview tách riêng (không đụng server dev đang chạy ở `localhost:3000`); kiểm tra DOM không còn chữ “AI”, không request `/api/ai/*`.

### 3.2. P1 — “Đặt lịch giả / VietQR minh họa / Y tế số”: giữ gì, bỏ gì

Hiện `DigitalHealthModal` đã được vá bằng nhiều cảnh báo trung thực (tốt), nhưng **hình thức vẫn là một hệ thống đặt khám giả**: mã phiếu, số thứ tự dự kiến, mã QR giả, bảng giá, thương hiệu ngân hàng/bảo hiểm, tên “Y tế số”. Với người bệnh lớn tuổi hoặc đang vội, cảnh báo nhỏ dễ bị bỏ qua; QR “trông như thật” là rủi ro hiểu nhầm cao nhất.

**Đề xuất: đổi thành “Sổ tay chuẩn bị đi khám” (một checklist tĩnh, không thu thập dữ liệu cá nhân, không giả giao dịch).**

| Hiện tại (file:dòng) | Vấn đề | Đề xuất |
| --- | --- | --- |
| `App.tsx:624,652,719` “Đặt lịch”, “Đặt lịch & Y tế số”, aria “Đặt lịch khám và Y tế số” | Hứa hẹn đặt khám thật; chữ “Y tế số” là jargon | Đổi: nút header “Chuẩn bị đi khám”; mobile “Chuẩn bị đi khám”; aria “Sổ tay chuẩn bị đi khám, giấy tờ cần mang và lối vào” |
| `PatientJourneyPanel.tsx:480-487` “Đặt lịch khám trực tuyến” | Mở form không gửi đi đâu — sai kỳ vọng | Đổi “Chuẩn bị đi khám” / “Xem sổ tay chuẩn bị đi khám”; hoặc bỏ hẳn nút này, giữ “Gọi hotline” |
| `BuildingInspector.tsx:256-267` “Đặt lịch” | Như trên | Đổi “Chuẩn bị đi khám” |
| `DigitalHealthModal.tsx:38` type `DigitalHealthTab = 'booking' \| 'bhyt' \| 'zalo' \| 'vietqr'`; 289–298 tiêu đề “Chuẩn bị đi khám & Tiện ích bệnh nhân”, eyebrow “MỤC 02 · Tiện ích chuẩn bị đi khám · BHYT · Thanh toán” | Trộn tiện ích ngân hàng vào y tế | Đổi tên nội bộ/tiêu đề: “Sổ tay chuẩn bị đi khám”; bỏ chữ “thanh toán” khỏi eyebrow nếu bỏ VietQR |
| `DigitalHealthModal.tsx:50,63-75,77-102,204-228,527-680` | Lưu **họ tên, SĐT, ngày, khung giờ** vào `localStorage`; tạo mã phiếu/số thứ tự; QR tham chiếu giả (575–589); nút “Tạo phiếu chuẩn bị đi khám” (520–523); “Thêm vào lịch .ics” (603–610) | **Bỏ form cá nhân + mã phiếu + số thứ tự + QR giả.** Thay bằng checklist tĩnh: (1) giấy tờ cần mang (CCCD/thẻ BHYT/giấy hẹn nếu có); (2) đến khối nào, cổng nào; (3) ăn/uống theo lời dặn; (4) gọi hotline để đặt lịch thật. Nếu muốn giữ tiện ích nhắc lịch: chỉ cho chọn ngày/khung giờ + tải `.ics` với nhãn rõ “Nhắc lịch cá nhân — không phải lịch hẹn bệnh viện”, **không** lưu tên/SĐT. Khi đó `appointment.ts` có thể thu gọn còn validate ngày/giờ/mã ICS; xóa `buildTicketQrPath`/ma trận QR và test tương ứng |
| `DigitalHealthModal.tsx:56-61` `VIETQR_PACKAGES`: “Khám bệnh BHYT (đồng chi trả) 38.700 đ”, “Khám theo yêu cầu 150.000 đ”, “Gói Xét nghiệm Sinh hóa cơ bản 295.000 đ”, “CT/MRI 1.250.000 đ” + địa điểm “Quầy Kiosk · Nhà A2”, “Khoa Khám dịch vụ · Nhà A6”, “Tầng 2 · Nhà B3”, “Khu Cộng hưởng từ · Nhà B16” | Giá tự đặt, không có nguồn; có thể sai giá thật; gắn địa điểm giả định | **Xóa toàn bộ** (bảng giá + địa điểm). Nếu cần nói thanh toán: một câu trung tính “Bệnh viện có thể hỗ trợ thanh toán không dùng tiền mặt tại quầy thu viện phí; hỏi nhân viên khi đến” — chỉ giữ sau khi bệnh viện xác nhận |
| `DigitalHealthModal.tsx:317-323,792-900` tab “VietQR (minh họa)”, SVG QR giả có stamp “Minh họa”, “VietQR · VietinBank” (854), “Mức phí tham khảo · Không quét mã này” (896) | Không có giá trị chỉ đường; rủi ro bị chụp/mở nhầm | **Bỏ hẳn tab VietQR, SVG, chữ VietinBank/VietQR.** Nếu muốn giữ chỗ: thay bằng ghi chú ngắn “Thanh toán tại quầy thu viện phí” trong tab “Trước khi đi” |
| `DigitalHealthModal.tsx:688-696` “Bảo lãnh viện phí Bảo Việt”, “tiếp nhận BHYT liên thông toàn quốc bằng CCCD gắn chip, VNeID mức 2, VssID”; 712–713 “Cấp cứu 24/7 (không cần giấy chuyển tuyến) rẽ trái ngay Cổng 1 vào Nhà B4” | Tên thương hiệu + khẳng định tiếp nhận chưa kiểm chứng; mô tả rẽ đường có thể sai (đối chiếu nghiên cứu 03) | Bỏ “Bảo Việt” và các khẳng định “toàn quốc”; giữ hướng dẫn chung: “Mang CCCD hoặc thẻ BHYT/VssID (nếu có) khi đến khám; xuất trình tại quầy tiếp đón.” Câu cấp cứu: “Trong tình huống khẩn cấp, gọi 115 hoặc đến Nhà B4 — Khoa Hồi sức cấp cứu”; bỏ mô tả rẽ trái cho đến khi nghiên cứu 03/12 chốt |
| `DigitalHealthModal.tsx:720-728` link BHXH `baohiemxahoi.gov.vn/...` | Liên kết chính thức, hữu ích | **Giữ**; nói rõ “mở cổng BHXH Việt Nam để tự tra cứu” |
| `DigitalHealthModal.tsx:744-790` tab “Liên hệ & CSKH”, tiêu đề “Kênh hỗ trợ bệnh nhân & nhận kết quả”, dòng 754 “chưa kết nối Zalo OA hay hệ thống trả kết quả” | Tiêu đề gợi ý có nhận kết quả/Zalo dù thân bài nói không; mâu thuẫn với `partnersData.ts:190-196` mô tả Zalo OA như đã tích hợp | Đổi tiêu đề “Liên hệ tổng đài & cổng thông tin”; giữ thẻ gọi hotline + link website; bỏ chữ “Zalo OA”, “nhận kết quả” khỏi tiêu đề/eyebrow |
| `partnersData.ts:190-196` “Zalo OA & Tổng đài CSKH… Nhận số thứ tự, nhắc lịch tái khám và hỗ trợ giải đáp 24/7 qua Hotline…” | Khẳng định tính năng chưa có; mâu thuẫn với chính `DigitalHealthModal.tsx:754` | Xóa khỏi UI/dữ liệu; chỉ giữ hotline + website thật |
| `utils/patientJourney.ts:59,275` VNeID mức 2; `:61,284` VietQR tại quầy/kiosk; `:280` “bác sĩ chuyên khoa đã đặt lịch” | Khẳng định tiếp nhận VNeID/VietQR/kiosk chưa kiểm chứng | Làm mềm: “CCCD gắn chip hoặc thẻ BHYT/VssID”; “nếu đã đặt lịch trước, mang theo thông tin lịch hẹn”; bỏ câu khuyên dùng VietQR hoặc ghi “hỏi quầy thu viện phí về hình thức thanh toán” |
| `PatientJourneyPanel.tsx:496-498` “Thời gian chỉ là ước tính…” | Trung thực, tốt | **Giữ** |

**Kết luận cho câu hỏi “đặt lịch giả/VietQR minh họa nên đổi thành ‘Sổ tay chuẩn bị đi khám’ hay giữ?”**
→ **Đổi thành “Sổ tay chuẩn bị đi khám”** (tĩnh, không dữ liệu cá nhân, không mã/QR giả). Không giữ hình thức “phiếu hẹn” hay VietQR minh họa. Nếu bệnh viện sau này có cổng đặt khám thật/Zalo OA chính thức, khi đó mới thêm liên kết ra ngoài kèm nguồn và ngày xác nhận.

### 3.3. Rà nội dung thiếu thực tế khác (không phải AI)

> Các mục đánh dấu **[Cần xác minh]** nên chốt với nghiên cứu 01 (thông tin chính thức), 02/11 (OSM), 03/12 (đường đi, cổng, dải phân cách), 04/13 (kiến trúc), 05/14 (bãi xe). Trong phạm vi audit này tôi chỉ ra vị trí và đề xuất cách xử lý, không khẳng định đúng/sai thay nghiên cứu chuyên đề.

#### A. “Đối tác & Y tế số” trong hồ sơ bệnh viện — nên bỏ khỏi giao diện người bệnh

| Tệp:dòng | Nội dung hiện tại | Vấn đề | Đề xuất |
| --- | --- | --- | --- |
| `HospitalInfoModal.tsx:92` | aria “Hồ sơ thực tế 12/2026, mạng lưới đối tác tuyến Trung ương và dữ liệu miễn phí” | Gắn nhãn “thực tế” cho cả mạng đối tác chưa kiểm chứng | Đổi aria: “Hồ sơ bệnh viện, lịch sử, khoa phòng và nguồn dữ liệu” |
| `HospitalInfoModal.tsx:130-136` | Tab thứ 2 “Đối tác & Y tế số” | Không phục vụ chỉ đường; dồn khẳng định marketing | **Xóa tab**; còn 4 tab: Tổng quan, Lịch sử & Quy trình, Ban ngành & Khoa, Nguồn dữ liệu (xem §4) |
| `HospitalInfoModal.tsx:294-347` | “Mạng lưới Đối tác Bệnh viện Tuyến Trung ương & Bệnh viện Vệ tinh” — 6 thẻ | Khẳng định “hợp tác toàn diện”, “bệnh viện vệ tinh”, “chỉ đạo tuyến”, “ký kết”, “hội chẩn từ xa” chưa có nguồn | **Xóa khỏi UI**. Nếu bệnh viện có văn bản công khai, có thể đưa vào mục “Giới thiệu” 1–2 dòng có nguồn + ngày; không gắn khối 3D cho từng đối tác |
| `partnersData.ts:53-114` | `CENTRAL_HOSPITAL_PARTNERS`: Bạch Mai “Hợp tác toàn diện & Bệnh viện vệ tinh” (58–59), Việt Đức “Chỉ đạo tuyến & Phẫu thuật chuyên sâu” (68–69), Tim Hà Nội “Ký kết hợp tác” (78–79), Nhi TW “Bệnh viện vệ tinh Nhi khoa & Sơ sinh” (88–89), K “Liên kết chuyên khoa Ung bướu” (98–99), Đại học Y “Hội chẩn từ xa Telehealth” (108–109); kèm chuyên khoa & khối liên kết | Mô tả rất cụ thể nhưng không dẫn nguồn; dễ là suy diễn từ quan hệ tuyến | **Xóa mảng** (hoặc lưu vào `docs/research/` làm ghi chú nội bộ, không render) |
| `HospitalInfoModal.tsx:349-395`; `partnersData.ts:116-162` | “Hạ tầng Chuyển đổi số Y tế (EMR · HIS · LIS · PACS)” — EMR “Giải thưởng Chuyển đổi số Việt Nam”, “tiên phong… thay thế hoàn toàn bệnh án giấy” (121–123); HIS+HSM “Đạt chuẩn Bộ Y tế” (130); LIS 2 chiều (137–142); PACS “CT · MRI · X-Quang · DSA” (145–152); KIOSK “VietQR · CCCD” (154–161) | Giải thưởng, “đạt chuẩn”, “hoàn toàn”, tên hệ thống cụ thể, chức năng kiosk — chưa kiểm chứng; “Tích hợp sẵn” trên UI là sai (trang không kết nối các hệ thống này) | **Xóa khỏi UI**; nếu giữ làm thông tin tham khảo nội bộ phải có nguồn + ngày. Thay bằng 1 khối “Khi đến khám cần mang gì” (CCCD/thẻ BHYT/giấy tờ tùy thân) — không nêu tên hệ thống |
| `HospitalInfoModal.tsx:397-434`; `partnersData.ts:164-197` | “Đối tác Thanh toán số, Bảo hiểm & Định danh Công dân (Bên thứ 5)”: VNeID & CCCD; VietinBank & Viettel · VietQR; Bảo Việt & BHYT Liên thông; Zalo OA & Tổng đài | “Bên thứ 5” là jargon nội bộ; thương hiệu ngân hàng/bảo hiểm/Zalo chưa xác nhận; nút “Xem mã VietQR” dẫn tới QR giả; “Đặt lịch & Check-in” dẫn tới form giả | **Xóa khối này**; chuyển thông tin liên hệ thật (hotline 0353.919.595, website `hoabinhhospital.org.vn`) sang tab “Liên hệ” hoặc Tổng quan (đã có ở 224–290) |
| `HospitalInfoModal.tsx:678,693-697,713-717` | Tab “API Miễn phí”: dòng “Google Gemini AI Studio & Quay Drone 3D… Trợ lý dẫn đường AI… TTS… Veo 3…”, trạng thái “Tích hợp sẵn”; dòng “Hệ sinh thái Y tế số… VNeID/CCCD, Zalo OA, VietQR VietinBank/Viettel & Mạng lưới 6 bệnh viện tuyến Trung ương”, trạng thái “Tích hợp sẵn” | Trình bày như “tính năng đã tích hợp” dù chỉ là liệt kê/mô tả; “API Miễn phí” là ngôn ngữ kỹ thuật với người bệnh | Xóa dòng AI (693–697) và dòng “Hệ sinh thái Y tế số” (713–717); đổi tên tab “Nguồn dữ liệu & kết nối”; chỉ liệt kê nguồn **đang thực sự dùng**: OpenStreetMap/Overpass, OSRM, Open-Meteo, website bệnh viện, dữ liệu nội bộ; bỏ nhãn “Tích hợp sẵn” cho thứ không kết nối |
| `partnersData.ts:1-5` | Header mô tả “clinical network, digital health ecosystem, banking/insurance partners…” | Không còn đúng sau khi xóa mảng | Sửa header; tách hàm thời tiết sang tệp riêng nếu muốn gọn (vd `src/utils/weather.ts`), cập nhật import ở `contentIntegrity.test.ts:27-31`, `campus.test.ts:39-45` |

#### B. Các con số, tính từ tuyệt đối, giải thưởng, “chuyển đổi số”

| Tệp:dòng | Nội dung | Nhận xét | Đề xuất |
| --- | --- | --- | --- |
| `youtubeVideos.ts:62` | Comment “100% verified official YouTube videos…” | “100% verified” không có kiểm chứng trong repo; nhiều khả năng do AI sinh | Bỏ catalog (xem §3.4) hoặc ít nhất bỏ tuyên bố “100% verified”; ghi nguồn/ngày kiểm tra từng video |
| `youtubeVideos.ts:91` | “…trung tâm y tế Hạng I hiện đại của khu vực với **gần 1.000 giường bệnh và hàng nghìn kỹ thuật tuyến trung ương**” | “hàng nghìn kỹ thuật” không có nguồn/số cụ thể; “hiện đại của khu vực” là so sánh không kiểm chứng | Bỏ khỏi tóm tắt; nếu cần nói quy mô, dùng số liệu chính thức đã xác minh (vd “935 giường thực kê” — vẫn **[Cần xác minh]**) |
| `youtubeVideos.ts:120` | “các chuyên khoa mũi nhọn… định hướng phát triển bệnh viện thông minh” | Tính từ marketing | Trung tính: “các chuyên khoa… định hướng phát triển” |
| `youtubeVideos.ts:125-136` | “Cải cách hành chính & chuyển đổi số 2026”, “Cập nhật mới nhất năm 2026… thanh toán QR không tiền mặt, đăng ký khám bằng CCCD/VNeID…” | Ngày/title/video ID chưa xác minh; “chuyển đổi số” là từ khóa marketing | Bỏ khỏi dữ liệu người dùng; nếu giữ, chỉ mô tả nội dung video thật và ngày đăng thật |
| `youtubeVideos.ts:147` | “Đầu tư đồng bộ các trung tâm tim mạch, ung bướu, đột quỵ…” | Khẳng định quy mô | Đối chiếu nghiên cứu 01; nếu không chắc, bỏ |
| `youtubeVideos.ts:190` | “mời chuyên gia tuyến trung ương” | Chưa xác minh | Bỏ hoặc “có thể có bác sĩ chuyên khoa” theo thông tin chính thức |
| `youtubeVideos.ts:197-204` | Video “App Đăng ký khám chữa bệnh”, tóm tắt “Đặt lịch khám trước qua điện thoại… tra cứu kết quả trực tuyến” | Nếu bệnh viện thật sự có app thì tốt, nhưng cần dẫn nguồn; đừng để người bệnh tưởng trang này đặt lịch được (xem §3.2) | Xác minh; nếu giữ, ghi rõ “theo video giới thiệu của bệnh viện” + link; không dùng làm CTA đặt lịch của trang |
| `youtubeVideos.ts:246,274,288,302,316,330,358,399,412,425,439` | Các mô tả kỹ thuật rất cụ thể: máy thở/lọc máu liên tục; “siêu âm màu 4D”, MRI “Nhà B15/B16”; “tán sỏi qua da, nội soi ngược dòng bằng laser”; “can thiệp mạch vành DSA”; “đầy đủ phẫu thuật, hóa trị, điều trị đích”; “hệ thống xét nghiệm tự động hóa”; “giúp người dân không phải chuyển tuyến” | Một số khớp `hospitalData`, nhiều chi tiết chưa kiểm chứng; mâu thuẫn nhỏ B15/B16 (274) với tên khối “Nhà B15/B16” | Không đăng lên UI khi chưa rà; nếu giữ catalog, rút gọn còn mô tả video + khối, bỏ danh từ kỹ thuật cụ thể chưa nguồn |
| `youtubeVideos.ts:493` | “Hoàn thiện mô hình bệnh viện thông minh… **làm chủ hàng nghìn kỹ thuật tuyến trung ương**.” | Lặp lại “hàng nghìn kỹ thuật” | Thay bằng mốc lịch sử trung tính: “Nâng cấp cơ sở vật chất, mở rộng kỹ thuật chuyên sâu…” + ngày nguồn; hoặc bỏ dòng |
| `youtubeVideos.ts:536-597` | Mô tả 6 điểm dừng tour: nhìn chung bám `hospitalData` (đã sửa ở task-6) | Xem các lỗi cụ thể dưới đây | Giữ tour; sửa 3 điểm dưới |
| `youtubeVideos.ts:538` | “cách Cầu Hữu Nghị chưa đầy 300 m” | Mâu thuẫn với `hospitalData.ts:940` “(~450 m)”; chưa rõ số đúng | **[Cần xác minh]** OSM/đo thực tế; dùng một con số thống nhất hoặc bỏ khoảng cách |
| `youtubeVideos.ts:548` | “Lối ô tô và xe cấp cứu **rẽ trực tiếp qua điểm mở dải phân cách** Đường Cù Chính Lan.” | **Trái với xác nhận của người dùng: Cù Chính Lan không có dải phân cách.** Đây là lỗi thực tế rõ ràng trong nội dung tour | **Sửa ngay**: “Từ Đường Cù Chính Lan rẽ vào Cổng số 1 (lối ô tô và xe cấp cứu)”; bỏ “điểm mở dải phân cách”; đối chiếu nghiên cứu 03/12 trước khi chốt hướng rẽ |
| `youtubeVideos.ts:541,552,574,585,596` | `highlightFact`: “935 giường thực kê · 45 khoa phòng · Hạng I”; “Tiếp đón CCCD/VNeID”; “Phẫu thuật nội soi, tán sỏi laser & chấn thương chỉnh hình”; “Nội soi mũi xoang · Chăm sóc sơ sinh & sản khoa”; “Can thiệp tim mạch · Lọc máu · Hóa trị & điều trị đích” | Số liệu & kỹ thuật cần nguồn; “Tiếp đón CCCD/VNeID” chưa xác minh | Đối chiếu nghiên cứu 01; nếu chưa chắc, đổi sang thông tin khối/tầng/khoa đã có trong `hospitalData` (vd “Khoa Khám bệnh · Nhà A2”; “CĐHA tầng 1 · Xét nghiệm tầng 2 · ICU tầng 3 · PT tầng 4”) |
| `youtubeVideos.ts:497-530` | `PATIENT_CHECKUP_STEPS`: bước 3 “Thực hiện Cận lâm sàng & Thanh toán QR” (516), “hỗ trợ thanh toán quét mã QR nhanh gọn” (518); bước 1 “Vào Cổng số 1 (ô tô) hoặc Cổng số 2 (xe máy)” (502); bước 4 nhận thuốc TH (523–529) | “Thanh toán QR” chưa xác minh; thứ tự A2→A6→B3→TH có thể không đúng cho mọi người (A6 là khám theo yêu cầu, không phải bước bắt buộc); cần khớp nghiên cứu quy trình thật | Đổi tiêu đề bước 3 “Thực hiện cận lâm sàng (theo chỉ định)”; bỏ “Thanh toán QR”; ghi rõ A6 “nếu khám theo yêu cầu”; giữ A2→B3→TH; phối hợp với người làm `patientJourney.ts` |
| `hospitalData.ts:270` | Tầng 1 A2: “Kiosk VNeID/CCCD & phát số tự động”, “Thanh toán viện phí VietQR” | Chi tiết vận hành chưa kiểm chứng | Đối chiếu nghiên cứu 01/05; nếu không chắc: “Quầy đăng ký, phát số thứ tự & hướng dẫn” |
| `hospitalData.ts:390,393,544,567,652` | “Hội chẩn trực tuyến Telehealth” (390), “Trung tâm dữ liệu HIS/EMR/PACS” (393), “Đơn nguyên Can thiệp tim mạch DSA” (544), “chất lượng cao” (567, 652) | Tên hệ thống/kỹ thuật cụ thể; một số có thể đúng nhưng chưa nguồn trong audit này | **[Cần xác minh]** với nghiên cứu 01; nếu không xác minh được, dùng mô tả chung (“khu điều trị nội trú”, “khu kỹ thuật”) |
| `hospitalData.ts:1041-1060,1157` | “Bệnh viện Hạng I · Tuyến tỉnh”, 935 giường thực kê, 45 khoa, 7 cầu nối, 3,9 ha, 179×209 m, “Cập nhật thực tế 12/2026”, địa chỉ sau sáp nhập Phường Hòa Bình, Tỉnh Phú Thọ, giờ làm việc | Các số liệu nền tảng của cả trang; cần nghiên cứu 01 xác nhận. “Thực tế 12/2026” là tuyên bố mạnh | **[Cần xác minh]**; đổi nhãn “Thông tin tham khảo · cập nhật 12/2026” nếu chưa có nguồn chính thức; thống nhất một nguồn số liệu trên toàn trang |
| `App.tsx:556` | “33 khối mở mái · 45 khoa phòng” | Số liệu nội bộ; đã kiểm chứng nội bộ bởi test nhưng chưa chắc khớp thực tế | Giữ nếu nghiên cứu 01 xác nhận; “mở mái” là cách thể hiện 3D, không phải thực tế công trình — cân nhắc “33 khối nhà” |
| `App.tsx:938` | “33 khối nhà · 7 cầu nối · 3,9 ha bên bờ Sông Đà” | Như trên; “bên bờ Sông Đà” cần kiểm chứng khoảng cách thực tế | Giữ sau xác minh; hoặc bỏ số diện tích nếu không nguồn |
| `App.tsx:550` | Eyebrow “Hạng I · Tuyến tỉnh · Từ 1948” | Cần nguồn chính thức (nghiên cứu 01) | Xác minh; nếu “Hạng I” chưa chắc, bỏ |
| `README.md:18` | “Giao diện **100% 3D**…” | Không sai kỹ thuật (không có 2D fallback) nhưng “100%” là marketing; trùng lặp với yêu cầu bỏ AI | Đổi “Giao diện 3D — không có bản đồ 2D dự phòng” |
| `README.md:26` | “60+ test” | Đếm tĩnh hiện có 77 test; sau khi bỏ AI còn ~65 | Cập nhật số thực sau khi chạy `npm test` |
| `partnersData.ts:121,130` | “Giải thưởng Chuyển đổi số Việt Nam”, “Đạt chuẩn Bộ Y tế” | Giải thưởng/chứng nhận chưa nguồn | Xóa cùng khối EMR/HIS |
| `DigitalHealthModal.tsx:854` | “VietQR · VietinBank” trên khung QR minh họa | Gắn thương hiệu ngân hàng cụ thể cho hình giả | Xóa cùng tab VietQR |

Ghi chú: **không tìm thấy chuỗi “hiện đại nhất”** trong mã nguồn. Các cụm gần nghĩa cần rà: “hiện đại của khu vực” (`youtubeVideos.ts:91`), “chuyên khoa mũi nhọn” (120), “đạt chuẩn Bộ Y tế” (`partnersData.ts:130`), “tiên phong” (123), “hoàn toàn” (123), “đầy đủ” (330), “chất lượng cao” (`hospitalData.ts:567,652`), “100% verified” (`youtubeVideos.ts:62`), “100% 3D” (`README.md:18`), “100% cục bộ” (`AIStudioModal.tsx:396`). Không có “hàng nghìn kỹ thuật” ngoài `youtubeVideos.ts:91,493`.

#### C. Nội dung hữu ích nên giữ & bổ sung cho trọng tâm “nhà cửa, nhà để xe, đường đi”

Giữ:
- Cảnh 3D mở mái 33 khối, nhấn khối xem tầng/khoa (`BuildingInspector`), giờ hoạt động theo khối (`utils/operatingHours.ts`).
- Tra cứu khoa phòng không dấu (`DepartmentSearchModal`, `hospitalSearch.ts`).
- Quy trình khám (`PatientJourneyPanel`, `patientJourney.ts`) — sửa nội dung theo §3.2/B.
- Dẫn đường vào viện (`EntranceRoutePanel`, `campusRouting.ts`): chọn xe ô tô/xe máy/đi bộ, cổng, tuyến 3D, nút “Dừng mô phỏng lái xe vào 3D” (không phải AI).
- Thẻ Cấp cứu 24/7 offline (`EmergencyCard`, `emergency.ts`); sửa nút Cấp cứu trong inspector gọi 115.
- Tour tham quan 3D dạng văn bản (6 điểm dừng).
- Hồ sơ: Tổng quan (địa chỉ, hotline, giờ làm việc, thời tiết/AQI thật), Lịch sử, Ban ngành & Khoa, Nguồn dữ liệu.

Bổ sung/đẩy mạnh (thay chỗ trống AI để lại, ưu tiên theo yêu cầu người dùng):
1. **“Gửi xe & lối vào”** — hiện chưa có bảng gửi xe riêng; dữ liệu khối đã có: PKK — nhà để xe máy khách hàng, vào từ Cổng số 2 (`hospitalData.ts:217-233`); PKC1 — xe máy CBNV cụm B8 (`:428-444`); PKC2 — xe máy CBNV trục Tây Nam Cổng 2–B6–A1 (`:471-487`); PKO — nhà để xe ô tô & khối PKO (`:667-681`). Đề xuất: thêm mục/thẻ “Gửi xe” trong `EntranceRoutePanel` hoặc một panel riêng “Bãi xe & cổng”, kèm sơ đồ 3D highlight bãi xe theo phương tiện người chọn (ô tô → PKO/Cổng 1; xe máy khách → PKK/Cổng 2; xe máy CBNV → PKC1/PKC2; xe tang lễ/kỹ thuật → cổng vành đai). Chỉ chốt lối vào/giờ gửi/giá vé sau nghiên cứu 05/14. Có thể thêm 1 điểm dừng tour “Bãi xe & cổng theo phương tiện” (tour hiện 6 điểm, không có bãi xe).
2. **“Bảng chỉ dẫn tòa nhà”** dạng in được: mã khối → tên → tầng/khoa trọng tâm → cổng gần nhất → có cầu nối? (dữ liệu đã có `HOSPITAL_BLOCKS`, `SKYBRIDGES`). Hữu ích khi mất mạng hoặc in dán tại sảnh.
3. **“Sổ tay chuẩn bị đi khám”** tĩnh thay “Đặt lịch & Y tế số”: giấy tờ, thời gian, địa điểm, hotline; liên kết BHXH chính thức; không thu thập dữ liệu.
4. **“Hồ sơ bệnh viện” gọn**: bỏ tab đối tác/Y tế số; giữ thông tin liên hệ chính thức, lịch sử (có nguồn), ban ngành/khoa đã kiểm chứng; nhãn “nguồn & ngày cập nhật” cho mọi số liệu.
5. Nếu có thời gian: nút “Lưu ảnh” có phản hồi rõ (toast) và tên tệp tiếng Việt không dấu; “In bản chỉ dẫn” (CSS `@media print`) cho người lớn tuổi.

### 3.4. `src/data/youtubeVideos.ts` — catalog 28 video là dữ liệu chết, nên xử lý

Bằng chứng: grep toàn `src` cho thấy `HOSPITAL_YOUTUBE_VIDEOS`, `OFFICIAL_YOUTUBE_CHANNEL`, `VIDEO_CATEGORY_LABELS`, `getYoutubeThumbnail/EmbedUrl/WatchUrl`, `getVideosForBlock`, `getVideoById` **chỉ xuất hiện trong** `youtubeVideos.ts`, `campus.test.ts`, `contentIntegrity.test.ts`. Không component nào render video (App.tsx:106 ghi “Zero YouTube clutter”; đã bỏ trình phát). `GUIDED_3D_TOUR_STOPS.videoId` (540, 551, 562, 573, 584, 595) cũng không được UI dùng.

Rủi ro: 28 video với ID, thời lượng, ngày đăng (“10/2026”, “11/2026”, “2026”), “lượt xem”, mô tả kỹ thuật chi tiết — chưa được kiểm chứng trong repo; nếu công bố/đưa lại UI sẽ là nội dung AI-slop. Test hiện tại chỉ kiểm tra ID đúng định dạng 11 ký tự và khớp khối, không kiểm tra video tồn tại thật.

Đề xuất (P2, sau P0/P1):
- **Cách A (khuyến nghị)**: xóa `HOSPITAL_YOUTUBE_VIDEOS` (65–456), `OFFICIAL_YOUTUBE_CHANNEL` (45–51), `VIDEO_CATEGORY_LABELS`/`VideoCategory`/`HospitalYouTubeVideo` (1–18, 53–59), các hàm `getYoutube*`/`getVideosForBlock`/`getVideoById` (600–618) và trường `videoId` trong `GuidedTourStop` (41, 540…) nếu không dùng. Giữ `GUIDED_3D_TOUR_STOPS`, `PATIENT_CHECKUP_STEPS`, `HOSPITAL_HISTORY_MILESTONES`; có thể đổi tên tệp thành `src/data/guideContent.ts` (cập nhật import ở `App.tsx:32`, `GuidedTourBar.tsx:2`, `HospitalInfoModal.tsx:29-32`, `patientJourney.ts:10`, `patientJourney.test.ts:4`). Cập nhật `campus.test.ts:31-38,180-208` (bỏ phần video, còn tour/checkup/milestones) và `contentIntegrity.test.ts:13-26,165-500` (bỏ test video, giữ test tour). Cân nhắc giữ 1 link duy nhất tới kênh YouTube chính thức ở tab “Nguồn dữ liệu” nếu kênh được xác minh.
- **Cách B**: giữ catalog nhưng chỉ để tham khảo nội bộ, không đưa lên UI; rút gọn mô tả phóng đại; thêm ghi chú nguồn/ngày kiểm tra; không tuyên bố “100% verified”.

---

## 4. Đề xuất cấu trúc UI mới gọn (tránh chữ “AI”)

### 4.1. Header (masthead)

```
[Biểu trưng] Bệnh viện Đa khoa Hòa Bình                         [Cấp cứu 115] [Quy trình khám] [Chuẩn bị đi khám] [Đường vào] [Hồ sơ bệnh viện]   [🔍] [☾]
             Sổ tay chỉ dẫn 3D · 33 khối nhà · 45 khoa phòng
```

| Vị trí | Hiện tại | Đề xuất | Ghi chú |
| --- | --- | --- | --- |
| Logo + tên | `App.tsx:543-559`; tooltip 546 nhắc “mạng lưới đối tác tuyến Trung ương” | Giữ logo + tên; tooltip “Hồ sơ bệnh viện: địa chỉ, lịch sử, khoa phòng & nguồn dữ liệu”; bấm mở `HospitalInfoModal('overview')` | “Sổ tay chỉ dẫn 3D” giữ; bỏ “mở mái” khỏi tagline nếu muốn gọn (mở mái là kỹ thuật 3D) |
| Cấp cứu | 591–601, luôn hiện, `hb-btn-accent` | **Giữ nguyên** vị trí đầu, luôn hiện trên mobile (`115`) | Không bao giờ ẩn sau menu |
| Quy trình khám | 604–616, `hidden lg:inline-flex` | **Giữ**; có thể cho hiện từ `md` nếu đủ chỗ | Lối vào hành trình người bệnh |
| “Đặt lịch” → **“Chuẩn bị đi khám”** | 617–625, hiện từ `md` | **Đổi tên**; icon `CalendarCheck2` hoặc `ClipboardList` | Bỏ chữ “Y tế số” khỏi aria |
| “Ghi hình & AI” | 626–634 | **BỎ** | Không thay bằng nút AI nào khác |
| Đường vào | 635–644, toggle panel | **Giữ** (có thể đổi “Đường vào & Gửi xe” nếu thêm nội dung bãi xe) | Nút toggle có `aria-pressed` |
| Hồ sơ bệnh viện | Chưa có nút riêng; chỉ vào qua logo/cụm thời tiết/menu | **Thêm nút nav “Hồ sơ”** (hiện từ `lg`, hoặc `md` nếu đủ), mở `overview` | Người bệnh/khách cần tìm thông tin liên hệ, lịch sử, khoa phòng mà không đoán “bấm vào tên bệnh viện” |
| Cụm thời tiết/AQI | 563–586, click mở overview | Giữ như tiện ích; tooltip “Thời tiết & chất lượng không khí (Open-Meteo)”; **không** biến nó thành lối vào hồ sơ duy nhất | Cân nhắc `aria-label` rõ |
| Tìm kiếm | Icon 669–677, `/` hoặc Ctrl+K | **Giữ** | `aria-label="Tra cứu khoa phòng"` |
| Sáng/Tối | 678–690 | **Giữ** | |
| Mobile | 649–667: Cấp cứu compact, nút “Đặt lịch” icon, “⋯” menu, search | Giữ Cấp cứu + search + “⋯”; có thể giữ shortcut “Chuẩn bị đi khám” | Menu “⋯”: Quy trình khám, Chuẩn bị đi khám, Đường vào, Hồ sơ bệnh viện, (Tham quan 3D), Sáng/Tối — **không** “Ghi hình & AI”, **không** “Y tế số” |

Tên gọi thay thế tránh chữ “AI”/jargon: “Trợ lý AI Dẫn đường” → **“Tra cứu khoa phòng”** (đã có) hoặc “Bảng chỉ dẫn”; “Thuyết minh AI”/“Nghe AI” → **bỏ**, không đổi tên (tour văn bản là “lời dẫn”); “Ghi hình & AI” → **bỏ**, giữ “Lưu ảnh”; “Đặt lịch & Y tế số” → **“Chuẩn bị đi khám”** hoặc “Sổ tay chuẩn bị đi khám”; “Đối tác & Y tế số” → **bỏ**, thay “Liên hệ”/“Nguồn dữ liệu”; “API Miễn phí” → **“Nguồn dữ liệu”**; “Hồ sơ thực tế 12/2026” → **“Hồ sơ bệnh viện”**.

### 4.2. Các bề mặt khác

- **Thanh công cụ trái (left rail)** `App.tsx:778-845`: giữ la bàn, zoom +/−, đặt lại góc nhìn, nút `Compass` “Tham quan 3D”. Không thêm nút AI. Có thể đổi tooltip `Compass` thành “Tham quan khuôn viên 3D theo 6 điểm dừng”.
- **Bottom dock** `App.tsx:850-931`: giữ các preset camera, “Cây xanh”, chu kỳ ánh sáng, “Lưu ảnh”. Có thể thêm “Bãi xe” như một preset camera (nếu muốn nhấn mạnh nhà để xe) — ví dụ `CAMERA_PRESETS` có `overview`, `gate1`, `gate2`, `cluster_b3_b8_b6`, `cau_huu_nghi`…; thêm `parking` khi dữ liệu OSM/bãi xe được xác minh.
- **`BuildingInspector` footer**: `[Dẫn đường 3D tới X (cổng)]` + 2 nút `[Chuẩn bị đi khám]` `[Cấp cứu 115]`; bỏ “Nghe AI”. Nếu muốn 3 nút, thêm `[Gọi tổng đài]` thay vì AI.
- **`GuidedTourBar`**: chỉ còn lời dẫn chữ + `highlightFact` + progress ticks + Trước/Tiếp/Đóng. Không có nút loa/AI. Có thể thêm liên kết “Xem khối này trên 3D” (tour đã tự focus khối qua `applyTourStop`).
- **`HospitalInfoModal`** — tab đề xuất:
  1. `Tổng quan` — tên, hạng/địa chỉ (đã kiểm chứng), hotline, giờ làm việc, thời tiết/AQI, liên kết Google Maps/OSM/website; có thể thêm nút “Chỉ đường” tới `EntranceRoutePanel`.
  2. `Lịch sử & Quy trình` — giữ `HOSPITAL_HISTORY_MILESTONES` (đã lược bỏ “hàng nghìn kỹ thuật”) + `PATIENT_CHECKUP_STEPS`; hoặc tách “Lịch sử” và “Quy trình khám” nếu tab quá dài.
  3. `Ban ngành & Khoa` — giữ (Ban Giám đốc, 45 khoa/phòng) sau khi xác minh tên/ngày; đây là nội dung hữu ích “tìm khoa phòng”.
  4. `Nguồn dữ liệu` — chỉ liệt kê nguồn thật: OpenStreetMap/Overpass, OSRM, Open-Meteo, website bệnh viện, dữ liệu nội bộ; bỏ hoàn toàn mục “AI Studio”, “Hệ sinh thái Y tế số”, nhãn “Tích hợp sẵn”.
  - Bỏ tab `partners` (và `onOpenDigitalHealth` prop ở `HospitalInfoModal.tsx:53,66,419-430`, `App.tsx:1068`).
- **`DigitalHealthModal`** đổi tên thành `PreVisitGuideModal` (hoặc giữ tên tệp cho đỡ churn, chỉ đổi export/tiêu đề) — “Sổ tay chuẩn bị đi khám”, 2–3 mục: `Trước khi đi`, `Tại bệnh viện`, `Liên hệ & BHYT`. Không form cá nhân, không mã/QR, không bảng giá, không thương hiệu.
- **Trang chính**: giữ tấm “Bản vẽ 01 · Toàn cảnh khuôn viên” (`App.tsx:933-944`) sau khi xác minh số liệu; có thể thêm dòng “Gửi xe: xe máy khách — PKK (Cổng 2) · ô tô — PKO · xe máy CBNV — PKC1/PKC2” khi dữ liệu chốt. Đây là chỗ đáng để lộ thông tin bãi xe hơn là nút AI.

---

## 5. Hệ quả kỹ thuật & kiểm thử sau khi thay đổi

### 5.1. Danh sách tệp dự kiến sửa/xóa

| Hành động | Tệp |
| --- | --- |
| **Xóa** | `src/components/AIStudioModal.tsx`; `docs/screenshots/review-aistudio.png`; (tùy) `src/utils/appointment.ts` + `src/utils/appointment.test.ts` nếu bỏ hẳn nhắc lịch; (tùy) phần lớn `src/data/youtubeVideos.ts` nếu chọn Cách A §3.4; (tùy) `.env.example` nếu không còn biến môi trường nào |
| **Sửa** | `src/App.tsx`, `src/components/GuidedTourBar.tsx`, `src/components/BuildingInspector.tsx`, `src/components/HospitalInfoModal.tsx`, `src/components/DigitalHealthModal.tsx`, `src/components/PatientJourneyPanel.tsx`, `src/data/partnersData.ts`, `src/data/youtubeVideos.ts`, `src/utils/patientJourney.ts`, `src/server/app.test.ts`, `src/data/contentIntegrity.test.ts`, `src/utils/campus.test.ts`, `scripts/smoke-ui.mjs`, `scripts/run-tests.mjs` (nếu xóa tệp test), `package.json`, `package-lock.json`, `server.ts`, `README.md`, `docs/DEPLOY.md`, `.env.example`, `metadata.json`, `.gitignore`, `vite.config.ts` (comment), `src/scene/HospitalScene3D.tsx` (dọn `cinemaFlyover`), comment ở `src/utils/emergency.ts`, `src/components/EmergencyCard.tsx`, `src/utils/hospitalSearch.ts` |

Không cần sửa: `src/index.css`, `index.html` (trừ số liệu nếu nghiên cứu 01 khác), `public/*`, `.github/workflows/*`, `src/main.tsx`, `src/components/WebGLEnableModal.tsx`, `src/components/AppErrorBoundary.tsx`, `src/utils/campusRouting.ts` (trừ comment), `src/utils/geoProjection.ts`, `src/data/hospitalData.ts` (trừ nội dung cần xác minh), `src/utils/emergency.ts` (chỉ comment).

### 5.2. Kiểm thử cần cập nhật / thêm

- **`src/server/app.test.ts`** (viết lại gọn):
  - `createApp()` không tự listen, `isDirectRun() === false`, route lạ → 404.
  - `GET /api/health` → 200 `{ ok: true }`; `assert.equal('aiConfigured' in body, false)`, `assert.equal('models' in body, false)`.
  - `POST /api/ai/guide`, `/api/ai/veo-prompt`, `/api/ai/tts` → 404 (đã gỡ; không còn 400/503); có thể thêm `GET /api/ai/guide` → 404.
  - Không cần `GEMINI_API_KEY`, không fake key, không `GoogleGenAI`; `withServer` chỉ cần `createApp().listen(0, '127.0.0.1')` rồi đóng.
- **`src/data/contentIntegrity.test.ts`**: xóa import `once`, `Server`, `GoogleGenAI`, các helper server (32–39) và toàn bộ mục 4 (502–852). Còn 12 test (10 tour/video + 2 thời tiết). Nếu bỏ catalog YouTube: xóa/viết lại 165–500 cho tour; giữ 855–998 nguyên.
- **`src/utils/campus.test.ts`**: bỏ import 34,36–37,40–42; sửa test 180–208 (bỏ assertions catalog video 180–193; giữ 195–207 tour/checkup/milestones); sửa test 210–226 (bỏ assertions đối tác 211–226; giữ 228–233; đổi tên test thành “Open-Meteo weather mapping…”).
- **`src/utils/appointment.test.ts`**: nếu bỏ mã phiếu/QR, xóa test tương ứng; nếu bỏ hẳn `appointment.ts`, xóa tệp test và dòng `src/utils/appointment.test.ts` trong `scripts/run-tests.mjs:19`.
- **`scripts/smoke-ui.mjs`**:
  - Dòng 168, 200: đổi selector `/Đặt lịch khám và Y tế số/i` → `/Chuẩn bị đi khám/i` (khớp `aria-label` mới ở `App.tsx`).
  - Dòng 172: `getByRole('dialog', { name: /Chuẩn bị đi khám|Sổ tay chuẩn bị đi khám/i })` theo tiêu đề mới (`DigitalHealthModal.tsx:293-298`).
  - Dòng 176–177, 181–187: bỏ kiểm tra “Tạo phiếu chuẩn bị”, “không tạo phiếu khi dữ liệu chưa hợp lệ”, “Quét mã tại Kiosk” nếu bỏ form; thay bằng kiểm tra nội dung checklist mới + “không có mã QR giả/giá tiền”.
  - Thêm kiểm tra hồi quy: `bodyText` **không** chứa `AI Studio|Ghi hình & AI|Thuyết minh AI|Nghe AI|Gemini|Veo|TTS|Y tế số|VietQR`; không còn nút `name: /Ghi hình & AI/i`; không request `/api/ai/` (có thể chặn qua `page.on('request')`).
  - Kiểm tra nút Hồ sơ (nếu thêm) mở được `HospitalInfoModal`; kiểm tra “Cấp cứu” trong inspector có `href="tel:115"` nếu làm P1.
  - Các selector còn lại (Cấp cứu, Tìm kiếm, Quy trình khám, WebGL popup) giữ nguyên.
- **Kiểm thử thủ công/QA**: mở `http://localhost:3000` (không khởi động lại server dev đang chạy; sau khi sửa mã, Vite HMR sẽ nạp lại — chỉ kiểm tra khi lead cho phép); kiểm tra desktop 1366×820, mobile 390×844, dark mode; tab “Hồ sơ” không còn “Đối tác & Y tế số”; nút “Chuẩn bị đi khám” không tạo mã/QR; tour 3D không còn nút AI; inspector không còn “Nghe AI”; không có request mạng tới `/api/ai/*` hay Google Gemini.
- **Lệnh xác nhận khi triển khai**: `npm run lint`, `npm run build`, `npm test`; `npm run test:ui` (tự build + preview + smoke) — lưu ý `npm run test:ui` dùng preview riêng, không đụng server dev; kiểm tra `dist/` không chứa chuỗi “Gemini/Veo/TTS/AI Studio” (grep sau build).

### 5.3. Rủi ro & lưu ý

- **Không làm vỡ hành vi đang tốt**: tour 3D, dẫn đường, cấp cứu, tìm kiếm, thời tiết không phụ thuộc AI; sau khi gỡ cần chắc chắn các nút liên quan vẫn mở đúng panel.
- **TypeScript**: xóa prop `onOpenAiVoice` phải xóa ở cả 3 nơi (App, GuidedTourBar, BuildingInspector); `AIStudioTab` không còn import; `HospitalInfoTab` bỏ `'partners'` kéo theo xóa nhánh render và `onOpenDigitalHealth`; `DigitalHealthTab` bỏ `'vietqr'` (và có thể `'zalo'`) kéo theo `partnersData.modalTab` union; `App.tsx:114,408-412,1020-1026` cập nhật theo.
- **Dependency**: gỡ `@google/genai` khỏi `package.json` phải cập nhật `package-lock.json` (không sửa tay lệch); kiểm tra `npm ci`/`npm install` sạch. `dotenv` chỉ bỏ nếu không còn đọc `.env`.
- **Không để lại khóa**: xóa `GEMINI_API_KEY` khỏi `.env.example`; nếu máy chủ đang có `.env` thật (không nằm trong repo, `.gitignore` che), lead nên nhắc chủ dự án thu hồi/khóa nếu từng lộ; không in khóa vào log/tài liệu.
- **Tài liệu & ảnh chụp**: cập nhật README/DEPLOY cùng commit với code để không còn hướng dẫn “API AI”; xóa ảnh AI Studio cũ; nếu có ảnh chụp review khác trong `docs/screenshots/` (review-*, oneclick-*, design-*) nên rà xem còn dùng không.
- **Dữ liệu chưa xác minh**: không nên “sửa cho hay” bằng số liệu mới chưa nguồn; mọi con số/giải thưởng/đối tác chỉ đưa lại UI khi có nguồn + ngày truy cập, và ghi nguồn ngay trong báo cáo/nghiên cứu 01.

---

## 6. Bảng đối chiếu nhanh theo yêu cầu người dùng

| Người dùng nói | Trang đang làm gì | Đề xuất |
| --- | --- | --- |
| “hạn chế các chức năng AI thôi hoặc bỏ đi” | 3 tab AI Studio + nút header “Ghi hình & AI” + “Thuyết minh AI” ở tour + “Nghe AI” ở inspector + 3 route `/api/ai/*` + mục AI trong tab “API Miễn phí” | **Bỏ toàn bộ** (P0); giữ `/api/health`; giữ “Lưu ảnh” và tour 3D |
| “tập trung vào nhà cửa” | Có 3D mở mái + inspector + tra cứu khoa; nhưng bị lấp chỗ bởi đối tác/Y tế số/giải thưởng | Giữ và làm nổi bật bảng chỉ dẫn tòa nhà, tầng/khoa, giờ làm việc; bỏ tab đối tác/Y tế số |
| “nhà để xe” | Chỉ có dữ liệu khối PKK/PKC1/PKC2/PKO trong `hospitalData.ts`; không có mục “Gửi xe” nào trên UI | Thêm mục “Gửi xe & lối vào” + highlight 3D; chốt chi tiết cùng nghiên cứu 05/14 |
| “đường đi các thứ trong khuôn viên” | Dẫn đường vào viện, tour 3D, quy trình khám; tour Cổng 1 còn nói “điểm mở dải phân cách” | Giữ routing/OSM/OSRM; sửa mô tả tour theo thực tế không dải phân cách; bỏ “Đặt lịch” giả để người bệnh tin vào hướng dẫn thật |

---

## 7. Phụ lục — Tệp đã đọc trong phạm vi audit

`src/App.tsx`; `src/components/AIStudioModal.tsx`; `src/components/GuidedTourBar.tsx`; `src/components/BuildingInspector.tsx` (các phần liên quan + toàn bộ cuối tệp); `src/components/HospitalInfoModal.tsx` (các phần liên quan); `src/components/DigitalHealthModal.tsx` (các phần liên quan); `src/components/PatientJourneyPanel.tsx` (các phần liên quan); `src/components/EntranceRoutePanel.tsx` (grep); `src/components/EmergencyCard.tsx`, `DepartmentSearchModal.tsx`, `WebGLEnableModal.tsx` (grep); `src/data/partnersData.ts`; `src/data/youtubeVideos.ts`; `src/data/hospitalData.ts` (các phần liên quan); `src/server/app.test.ts`; `src/data/contentIntegrity.test.ts` (các phần liên quan); `src/utils/campus.test.ts` (các phần liên quan); `src/utils/appointment.ts`; `src/utils/patientJourney.ts` (các phần liên quan); `src/scene/HospitalScene3D.tsx` (grep các phần liên quan); `server.ts`; `scripts/smoke-ui.mjs`; `scripts/run-tests.mjs`; `package.json`; `.env.example`; `.gitignore`; `metadata.json`; `index.html`; `vite.config.ts` (grep); `README.md`; `docs/DEPLOY.md`; `.github/workflows/deploy-pages.yml`; danh sách `docs/screenshots/` và `public/`.

Không có tệp mã nguồn nào bị sửa trong quá trình audit này.
