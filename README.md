# Bệnh viện Đa khoa Hòa Bình — Sổ tay chỉ dẫn 3D & Lối vào khuôn viên

Ứng dụng web một trang dựng mô hình **3D mở mái toàn khuôn viên Bệnh viện Đa khoa Hòa Bình**:
33 khối nhà, 45 khoa/phòng, 7 cầu nối, **bốn bãi đỗ xe (PKK, PKC1, PKC2, PKO)**, mạng đường nội viện,
và **Đường Cù Chính Lan hai chiều không dải phân cách** vẽ theo đúng tim đường OpenStreetMap.
Kèm dẫn đường theo phương tiện, sổ tay gửi xe, tra cứu khoa phòng không dấu, quy trình khám và cấp cứu 24/7.

> Đang phát triển & kiểm thử **trên server local** (`http://localhost:3000`). Chưa đẩy lại Cloudflare.
> Bản công khai trước đó: https://bvweb.pages.dev (sẽ được cập nhật sau khi chốt).

---

## 1. Thay đổi lớn trong đợt phát triển này

| Nhóm | Nội dung |
| --- | --- |
| **Giao diện “anti-AI”** | Bỏ glassmorphism, gradient tím-xanh, pill bo tròn, icon trang trí rối. Thiết kế lại theo phong cách **sổ tay chỉ dẫn kiến trúc bệnh viện**: giấy mực ấm, xanh thông (pine teal), đỏ gạch cấp cứu, vàng son; tiêu đề serif **Lora**, chữ UI Be Vietnam Pro, mã/đánh số JetBrains Mono; bo góc vuông 3–6px; đường kẻ hairline. Có chế độ Sáng/Tối theo token. |
| **Gỡ bỏ AI** | Xóa **AI Studio, Veo prompt, Gemini TTS, Trợ lý AI, nút “Nghe AI”/“Thuyết minh AI”, header “Ghi hình & AI”**, các route `/api/ai/*`, phụ thuộc `@google/genai`, `GEMINI_API_KEY`. Server chỉ còn `/api/health`. |
| **Bỏ nội dung giả lập** | Bỏ form đặt lịch giả, mã phiếu/STT/QR, bảng giá tự đặt, VietQR minh họa, đối tác “tích hợp sẵn”, danh mục video chết, nhãn “Đặt lịch” → **“Chuẩn bị đi khám”**: sổ tay tĩnh (giấy tờ cần mang, 4 bước khám, liên hệ tổng đài, BHYT). |
| **Kiến trúc thực tế hơn** | Mặt đứng theo nhóm khối: khám bệnh **kem vàng**, nội trú **ivory ấm**, kỹ thuật **trắng ngà**, hành chính **xám kem**, dịch vụ **trắng-xanh bạc hà**; kính **xanh lục** thay navy; khung trắng/nâu đen; chân ốp granite/gạch trắng; lưới hoa sắt vàng; điều hòa, vệt ố mưa; biển tên **xanh thương hiệu** thay đỏ/indigo chói. Nhà phố quanh viện có mái ngói đỏ nâu. |
| **Đường Cù Chính Lan thật** | Vẽ lại theo **tim đường OSM way 223145401** (13 điểm, z≈119,4–140,5), lòng nhựa rộng 14,5 m, **2 chiều, KHÔNG dải phân cách, không vạch chia làn**; chỉ có vỉa hè hai bên theo đường cong, vạch qua đường tại 2 cổng, gờ giảm tốc vàng–đen. Xóa toàn bộ median/median-cut, vạch đứt hai bên và cây cọ trồng giữa dải phân cách giả. |
| **Mạng đường nội viện** | Nền khuôn viên lát bê tông sáng; đường xe nội viện được vẽ **trực tiếp từ đồ thị dẫn đường** (`ROAD_NODES`/`INTERNAL_EDGES`) nên hình 3D khớp chỉ dẫn; bỏ vạch kẻ kiểu đại lộ giả. |
| **Bãi đỗ xe thật** | **PKK, PKC1, PKC2**: nhà xe mái tôn xanh khung thép, cột thép, tường chắn thấp, vạch kẻ ô theo đúng chiều dài bãi, ~hàng trăm xe máy (InstancedMesh), biển xanh “P – GỬI XE MÁY…”. **PKO**: nhà để xe ô tô 3 sàn bê tông hở, cột, lan can, dốc dẫn, mái tôn, ô tô đỗ nhiều màu, biển “P – GỬI XE Ô TÔ”. |
| **Cổng & chỉ dẫn** | Cổng 1, Cổng 2 và **Cổng Đường vành đai** (trước đây thiếu) có kiến trúc cổng; **barie đỏ–trắng** tại 3 cổng; chốt bảo vệ Cổng 2; biển chỉ dẫn thực tế trên trụ (Khám bệnh, Cấp cứu, Nhà thuốc, Gửi xe, Ung bướu…). |
| **Cấp cứu** | Vịnh cấp cứu trước sảnh Đông Nhà B4 (sàn bê tông, vạch đỏ, chữ “CẤP CỨU”, mái che đúc hẫng, biển đỏ “CẤP CỨU 24/7”); **2 xe cứu thương chuyển ra vịnh Đông B4** (trước đây đỗ trong lòng Nhà A2); nút cấp cứu gọi **115**. |
| **Sổ tay Gửi xe & lối vào** | Modal mới: 5 nhóm phương tiện (ô tô khách, xe máy khách, cấp cứu, CBNV, tang lễ/kỹ thuật) → cổng đúng, bãi đúng; 4 bãi đỗ với diện tích, **sức chứa ước tính**, lối đi bộ, lưu ý phí trung thực (không bịa giá vé/giờ). |
| **Routing thật** | Bỏ mọi giả định dải phân cách/làn/đảo tam giác. Xe đi bên phải: từ Cầu Hữu Nghị/Trần Hưng Đạo (hướng +X) bệnh viện bên trái → nhường đường, **rẽ trái qua làn đối diện**; từ Cầu Hòa Bình/Nguyễn Tri Phương bệnh viện bên phải → **rẽ phải** vào cổng. `driving` → Cổng 1 (trừ khối vành đai); `bike` → Cổng 2 (gửi PKK); `foot` → cổng gần nhất. Mọi tuyến có `parkingGuidance`. |
| **Dữ liệu chính thức** | B5 đổi tên **“Khoa Ung bướu và Phục hồi chức năng”** (6 tầng nổi + 1 hầm, thêm PHCN); PHCN chuyển từ B8 về B5; Ban Giám đốc ở **A1 Tầng 2**; địa chỉ **Tổ 10, Phường Hòa Bình, Tỉnh Phú Thọ**; bỏ chức danh phụ trách chưa có nguồn; nhãn “Tổng hợp tham khảo · 12/2026”. |
| **WebGL** | Luôn dùng cảnh Three.js (không có bản 2D). Nếu trình duyệt chưa bật WebGL: popup tự mở với nút một-bấm “Mở ngay bản 3D (tự bật WebGL)” (protocol `bvweb3d://` + launcher Chrome bật GPU thật). Chi tiết: [docs/DEPLOY.md](docs/DEPLOY.md). |

---

## 2. Nghiên cứu thực tế (docs/research)

Sáu báo cáo có nguồn, ngày truy cập và phân loại **[ĐÃ XÁC MINH] / [SUY LUẬN] / [CHƯA XÁC MINH]**:

| Tệp | Nội dung |
| --- | --- |
| [01-official-hospital-info.md](docs/research/01-official-hospital-info.md) | Đối chiếu website chính thức, khoa phòng, ban lãnh đạo, tòa nhà, lịch sử; phát hiện mâu thuẫn dữ liệu |
| [02-osm-campus-geometry.md](docs/research/02-osm-campus-geometry.md) + [osm-campus.json](docs/research/osm-campus.json) | Overpass/OSM: khuôn viên, 14 polygon nhà, đường service nội viện, tim Cù Chính Lan, Trần Hưng Đạo, Nguyễn Tri Phương, An Dương Vương; sai lệch với 33 khối |
| [03-street-routing.md](docs/research/03-street-routing.md) | Bằng chứng Cù Chính Lan 2 chiều không dải phân cách; luật đi bên phải; mô hình cổng & luồng rẽ |
| [04-architecture-look.md](docs/research/04-architecture-look.md) | Ảnh thật từ kênh YouTube/website bệnh viện; art direction vật liệu, màu, biển hiệu |
| [05-parking-circulation.md](docs/research/05-parking-circulation.md) | Bốn bãi đỗ, cổng theo phương tiện, lỗi xe cứu thương trong A2, đề xuất bố trí & nội dung UI |
| [06-ai-and-realism-audit.md](docs/research/06-ai-and-realism-audit.md) | Kiểm kê toàn bộ tính năng AI & nội dung thiếu thực tế; kế hoạch loại bỏ |

---

## 3. Chạy local

Yêu cầu: **Node.js ≥ 20** (khuyến nghị 20/22/24; máy phát triển dùng Node 26). Không cần API key nào.

```bash
npm install          # cài phụ thuộc
npm run dev          # server local (Express + Vite middleware) → http://localhost:3000
npm test             # toàn bộ test tự động
npm run lint         # kiểm tra kiểu TypeScript
npm run build        # build production vào dist/
npm run preview      # xem thử bản build
```

- `GET /api/health` → `{ ok: true, service: "bvweb-hospital-guide", aiFeatures: false, features: [...] }`.
- Mọi `/api/ai/*` cũ đã bị gỡ (trả `404`).
- Trên máy Windows có sẵn biểu tượng **`BVWeb Local 3D`** / **`Benh vien 3D (WebGL)`** ngoài Desktop để mở Chrome đúng hồ sơ có WebGL phần cứng.

### Kiểm thử

```bash
npm test                      # 86 test node:test qua tsx
npm run test:server           # test API Express
SMOKE_URL=http://localhost:3000/ node scripts/smoke-ui.mjs --swiftshader   # smoke test WebGL + chụp ảnh
SMOKE_URL=http://localhost:3000/ node scripts/smoke-ui.mjs                 # nhánh không WebGL: popup tự mở
```

Bộ test gồm: dữ liệu 33 khối/45 khoa, tìm kiếm không dấu, cấp cứu, hành trình khám, giờ hoạt động, dữ liệu bãi đỗ (15 test), **routing hình học (13 test: không xuyên khối, 2.376 tổ hợp tuyến, ma trận cổng theo phương tiện, tổng mét khớp bước, không còn từ “dải phân cách”, gợi ý gửi xe)**, toàn vẹn nội dung tour, API server. Ảnh chụp ở `docs/screenshots/`.

---

## 4. Cấu trúc mã nguồn (các tệp chính)

```
src/
  App.tsx                      # khung ứng dụng 3D + masthead/HUD + điều phối panel
  index.css                    # hệ thống thiết kế "Sổ tay chỉ dẫn" (token + lớp hb-*)
  scene/HospitalScene3D.tsx    # toàn bộ cảnh Three.js: đường CCL theo OSM, mạng đường nội viện,
                               #  bãi xe PKK/PKC1/PKC2/PKO, cổng/barie/biển, vịnh cấp cứu, cây, OSM context
  scene/textures.ts            # sinh texture canvas: mặt đứng theo khối, kính lục, biển P/cấp cứu/chỉ dẫn…
  components/
    ParkingGuideModal.tsx      # sổ tay Gửi xe & lối vào (mới)
    EmergencyCard.tsx          # thẻ cấp cứu 24/7 (offline)
    PatientJourneyPanel.tsx    # quy trình khám 4 bước
    DigitalHealthModal.tsx     # sổ tay chuẩn bị đi khám (tĩnh, trung thực)
    EntranceRoutePanel.tsx     # dẫn đường + gợi ý gửi xe
    BuildingInspector.tsx      # chi tiết khối + giờ hoạt động
    DepartmentSearchModal.tsx  # tra cứu khoa phòng không dấu
    HospitalInfoModal.tsx      # hồ sơ 2026, lịch sử, khoa phòng, nguồn dữ liệu
    GuidedTourBar.tsx          # tham quan 3D 6 điểm dừng (không còn AI voice)
    WebGLEnableModal.tsx       # popup bật WebGL + nút một-bấm
    AppErrorBoundary.tsx       # màn hình lỗi
  data/
    hospitalData.ts            # 33 khối, 45 khoa, cổng, hồ sơ, ban lãnh đạo
    parkingData.ts             # 4 bãi đỗ + 5 nhóm phương tiện + ghi chú trung thực (mới)
    realOsmContext.ts          # nhà/đường OSM quanh viện
    youtubeVideos.ts           # tour 3D, quy trình khám, mốc lịch sử (đã bỏ catalog video chết)
    partnersData.ts            # chỉ còn helper thời tiết WMO
  utils/
    campusRouting.ts           # đồ thị nội viện, tiếp cận từ 6 hướng theo OSM, chọn cổng, ETA, parkingGuidance
    hospitalSearch.ts, emergency.ts, patientJourney.ts, operatingHours.ts, geoProjection.ts, webgl.ts
  server/app.test.ts           # test API (health + 404 AI routes)
server.ts                      # Express tối giản: /api/health + Vite middleware/static
docs/research/…                # 6 báo cáo nghiên cứu + JSON OSM
docs/DEPLOY.md                 # triển khai Cloudflare/GitHub Pages + launcher/WebGL popup
```

---

## 5. Trung thực dữ liệu & giới hạn đã biết

- **Không phải bản sao đo đạc**: 33 khối giữ vị trí/tên theo sơ đồ bệnh viện trong repo gốc. Nghiên cứu 01–02 cho thấy sơ đồ chính thức trên website là bản cũ (~2019–2020); OSM chỉ có 14 polygon nhà trong viện và không có tên/số tầng. Một số vị trí/tầng/khoa có thể đã thay đổi (B3 3 hay 4 tầng; B9 7 hay 9 tầng; vị trí PKK/TH theo sơ đồ cũ khác vị trí app). Cần khảo sát thực địa để xác nhận.
- **Đã sửa theo nguồn chính thức**: B5 = Nhà khoa Ung bướu và Phục hồi chức năng (6 nổi + 1 hầm; PHCN về B5); Ban Giám đốc A1 Tầng 2; địa chỉ Tổ 10, P. Hòa Bình, T. Phú Thọ; 45 khoa khớp 100% tên; hotline 0353.919.595.
- **Bãi đỗ & gửi xe**: vị trí/hình dáng bãi từ sơ đồ; sức chứa chỉ là **ước tính theo diện tích** (PKK ≈140 xe máy, PKC1 ≈75, PKC2 ≈170, PKO ≈40–60 ô tô); chưa có khảo sát thực địa về mái che, barie, giờ mở cửa, giá vé. Không có giá/giờ nào được bịa.
- **Cù Chính Lan**: OSM xác nhận đường `secondary`, `surface=asphalt`, `lit=yes`, **không** tag `lanes/oneway/dual_carriageway` → 2 chiều không dải phân cách. Bề rộng 14,5 m là ước lượng (OSM không ghi width).
- **Đi bộ/OSRM**: OSRM công khai chủ yếu trả tuyến ô tô; hướng dẫn là ước tính, không thay thế biển báo thực tế.
- **Cấp cứu**: trong tình huống nguy kịch luôn gọi **115**.

---

## 6. Triển khai (khi cần)

Xem [docs/DEPLOY.md](docs/DEPLOY.md). Tóm tắt: `npm run build` → `npx wrangler pages deploy dist --project-name=bvweb --branch=main` (cần token Cloudflare). Bản tĩnh không có `/api/*` và không còn tính năng AI.
