# Nghiên cứu 5 — Bãi đỗ xe, cổng & lưu thông thực tế trong khuôn viên BVĐK Hòa Bình

**Người thực hiện:** res-parking (task-14) · **Ngày:** 22/12/2026
**Phạm vi:** chỉ ghi tệp này. Không sửa `src/`, không đụng server/deploy.
**Quy ước:** ✅ = xác minh được từ nguồn (URL/ảnh/mã nguồn/dòng cụ thể) · 🔶 = suy luận hợp lý từ dữ liệu + quy chuẩn/kinh nghiệm bệnh viện công lập VN, **cần khảo sát thực địa trước khi công bố** · ❌ = dữ liệu giả lập/không xác minh được.

---

## 1. Kết luận nhanh (TL;DR)

| Hạng mục | Hiện trạng trong repo | Kết luận |
|---|---|---|
| Vị trí 4 bãi (PKK, PKC1, PKC2, PKO) | Có trong `HOSPITAL_BLOCKS` như khối `service`, `roofType: 'shed'` | ✅ Khớp sơ đồ bệnh viện; riêng PKO đang vẽ 3 tầng nhưng bị mô hình hoá **ngang, không mái** |
| Xe/ô che/vạch đỗ trong 3D | Có **vạch kẻ sơ bộ** cho PKK/PKC1/PKC2, **không có mái che**, **không có xe máy**, **không có barie/làn/biển P**, ô tô đỗ sai chỗ | ❌ Cần làm lại (mục 6) |
| Cổng theo phương tiện | Cổng 1 = ô tô & cấp cứu; Cổng 2 = xe máy KH; Cổng vành đai = tang lễ/kỹ thuật | 🔶 Hợp lý, giữ nguyên; nhưng dữ liệu tuyến đang mâu thuẫn (mục 3.4) |
| Xe cứu thương | `parkedAmb1` ở (-54, 69) **nằm giữa lòng Nhà A2**; `parkedAmb2` ở (-64, 73) giữa đường A2–B4 | ❌ Bắt buộc sửa (mục 5.2) |
| Giá vé, giờ gửi xe, thẻ xe | **Không có nguồn chính thức** | ❌ Không được bịa số; chỉ hiển thị "theo quy định tại chỗ" (mục 7.3) |
| Bãi xe thông minh | Có tồn tại: website BV đăng thông báo *"sửa chữa và di chuyển bãi xe thông minh"* | ✅ (mục 2.1) – chưa rõ vị trí, giá |

---

## 2. Nguồn thực tế đã kiểm chứng

### 2.1. Website chính thức bệnh viện ✅
- `https://www.hoabinhhospital.org.vn/home/` (truy cập 22/12/2026): địa chỉ "Tổ 11 – Phường Hòa Bình – Tỉnh Phú Thọ", tổng đài **0353.919.595**. Trang chủ không có mục "gửi xe/bãi xe"; trang `/help/quy-trinh-kham-benh-id23` cũng không nhắc gửi xe. Trang "Sơ đồ bệnh viện" (`/help/so-do-benh-vien-id7`) trả về rỗng.
- **Thông báo đáng chú ý:** *"THÔNG BÁO: Thư mời chào báo giá sửa chữa và di chuyển bãi xe thông minh cho BVĐK Hòa Bình"* — `https://www.hoabinhhospital.org.vn/help/thong-bao-thu-moi-chao-bao-gia-sua-chua-va-di-chuyen-bai-xe-thong-minh-cho-bvdk-hoa-binh-id753` (bản PDF scan 6 trang: `/upload_images/files/tm_1281.pdf`, tải về 3,5 MB). Nội dung scan chưa OCR hết; tiêu đề xác nhận bệnh viện **đang vận hành một bãi xe thông minh** và có kế hoạch sửa chữa/di chuyển nó. 🔶 Nhiều khả năng liên quan bãi ô tô hoặc cổng ra–vào; **chưa xác định vị trí mới**.
- Domain `hoabinhhospital.com.vn` là một site khác (hotline 0944.142.492) — không dùng làm nguồn cho nghiên cứu này.

### 2.2. OSM (trích xuất `api.openstreetmap.org/api/0.6/map?bbox=105.3515,20.8243,105.3572,20.8282`, tải 22/12/2026) ✅
- **Không có bất kỳ `amenity=parking`, `parking_space`, `bicycle_parking`, `barrier=gate`, `entrance=*` nào** quanh bệnh viện. OSM **không lập bản đồ bãi xe/cổng** của BV → mọi hình dáng bãi trong repo là từ sơ đồ bệnh viện, không phải OSM.
- Có `amenity=hospital` way **988243339** ("Bệnh viện Đa khoa Hòa Bình") và nhiều `building=hospital`.
- Đường nội viện OSM: `highway=service` **590433633** (8 điểm, đi từ gần mặt tiền Cù Chính Lan vào sâu rồi vòng ra hông Đông Nam), **590433634**, **959126023**, **1220410889** (nối ra phía sau). Đây là bằng chứng OSM rằng **có đường xe nội viện** nhưng không gắn thẻ `service=parking_aisle`, `access`, `oneway`.
- Đường Cù Chính Lan: `highway=secondary`, `surface=asphalt`, **không có tag `lanes`, `oneway`, `width`, `dual_carriageway`** → nhất quán với xác nhận của người dùng: đường không dải phân cách. (Chi tiết: xem task-12.)

### 2.3. Tìm kiếm web
- Bing/Google/DDG bị chặn bot hoặc trả kết quả rác; chỉ DDG HTML trả về đúng thông báo bãi xe thông minh ở trên. **Không tìm thấy** bài báo, bảng giá gửi xe, hay video có thuyết minh cụ thể về bãi đỗ BVĐK Hòa Bình. ❌ Không có giá vé/giờ gửi xe công khai.

---

## 3. Đối chiếu dữ liệu repo

### 3.1. Cổng (`src/data/hospitalData.ts:86-123`, `HOSPITAL_GATES`) ✅ (nội bộ nhất quán)
| Cổng | Vị trí local (x,z) | Mô tả trong dữ liệu | Hướng |
|---|---|---|---|
| `gate1` – Cổng số 1 | (-5, 105) | "Cổng chính · Ô tô & Cấp cứu", lối ô tô khách & cấp cứu 24/7 vào Hòn non bộ – B3 | Mặt tiền Cù Chính Lan |
| `gate2` – Cổng số 2 | (77, 105) | "Lối xe máy khách hàng & khám bệnh", giữa PKK & Ban BV CSSK (PCCC) | Mặt tiền Cù Chính Lan phía Tây Nam |
| `gate_rear` – Cổng vành đai | (-96, -101) | "Phục vụ tang lễ & kỹ thuật", từ Trần Hưng Đạo vào Đường vành đai tới Nhà Đại Thể (ĐT) | Phía sau (SE) |

- 🔶 Mô hình "Cổng 1 ô tô + cấp cứu, Cổng 2 xe máy khách, Cổng sau tang lễ/kỹ thuật" là **hợp lý và phổ biến** ở bệnh viện công lập VN (tách dòng xe máy khỏi dòng ô tô/cấp cứu để tránh xung đột tại sảnh cấp cứu B4). Không có nguồn chính thức khác để xác nhận; giữ nguyên và ghi rõ "theo sơ đồ bệnh viện".
- Trong 3D: `HospitalScene3D.tsx:1131-1146` dựng cổng vòm cho Cổng 1 ("LỐI Ô TÔ KHÁCH HÀNG & CẤP CỨU 24/7") và Cổng 2 ("LỐI XE MÁY KHÁCH HÀNG & KHU HÀNH CHÍNH A1"); **không dựng cổng vòm cho `gate_rear`** (chỉ có đường vành đai + nhãn đường `:1062`).

### 3.2. Bốn bãi đỗ trong `HOSPITAL_BLOCKS` ✅ (toạ độ/kích thước) – 🔶 (công năng thực tế)
| Mã | Tên | Tâm (x,z) | w × d (m) | Diện tích | Số tầng / mái | Cổng ưu tiên | Điểm trả khách (`dropOff`) |
|---|---|---|---|---|---|---|---|
| **PKK** | Nhà để xe máy khách hàng | (48, 98) | 42 × 9,5 | **399 m²** | 1 / shed | gate2 | (56, 83) `ave1_e2` |
| **PKC1** | Nhà để xe máy CBNV (cụm B8) | (-46, -1) | 40 × 5,5 | **220 m²** | 1 / shed | gate1 | (-46, -11) `ave3_w1` |
| **PKC2** | Nhà để xe máy CBNV (trục Tây Nam) | (92, 28) | 10 × 54 | **540 m²** | 1 / shed | gate2 | (77, 32) `ave2_e2` |
| **PKO** | Nhà để xe ô tô & Khối PKO | (48, -68) | 38 × 16 | **608 m²** | **3** / shed | gate2 | (48, -50) `ave4_e1` |

Nguồn: `hospitalData.ts:215-232` (PKK), `:426-443` (PKC1), `:469-486` (PKC2), `:665-684` (PKO).

- ✅ **Ngang hàng mặt tiền:** PKK nằm ngay bên trái Cổng 2 (khoảng hở PKK→Cổng 2 = 8 m, PKK→PCCC = 18 m), đúng câu "cạnh Cổng số 2". TH (nhà thuốc, x 6–22) và BV (bảo vệ Cổng 1, x −30,5…−15,5) cùng dải phía trước.
- ✅ **PKC1** nằm sau Nhà B8: B8 tâm z=12, d=16,5 → z ∈ [3,75; 20,25]; PKC1 tâm z=−1, d=5,5 → z ∈ [−3,75; 1,75] → **cách mép sau B8 đúng 2,0 m**, đúng câu "liền kề mặt sau Nhà B8".
- ✅ **PKC2** chạy dọc trục Đông Nam (x 87–97, z 1–55), cách trục cổng 2 (x=77) 10 m → sát Cổng 2/A1/B6/B13; `dropOff` đặt tại (77,32) là **lệch 10 m** so với mép Tây PKC2 (chấp nhận được vì các khối không có `dropOff` riêng cho bãi).
- 🔶 **PKO** là "nhà để xe nhiều tầng" theo `floorDetails` (T1 sảnh gửi xe, T2 ô tô cán bộ & khách, T3 dự phòng) — đây là **giả định của repo**, không xác minh được số tầng thực. Nếu PKO là nhà xe nhiều tầng thật thì sức chứa lớn hơn nhiều so với 608 m² mặt bằng.

### 3.3. Hiện trạng vẽ bãi đỗ trong `src/scene/HospitalScene3D.tsx` ✅ (đọc mã + ảnh chụp localhost 22/12/2026)
Ảnh chụp Playwright headless (lưu tạm `%TEMP%\bv_home.png`, `%TEMP%\bv_gate2.png`, `%TEMP%\bv_gate1.png`) ở góc "Toàn cảnh" cho thấy: các dãy nhà trắng/be, **không thấy bãi xe có mái, không thấy xe máy, không thấy biển P**; khu vực phía sau (PKO/PKC2) chỉ thấy nền phẳng.

Chi tiết mã:
1. **Khối `roofType === 'shed' && floors === 1` (PKK, PKC1, PKC2)** — `HospitalScene3D.tsx:1294-1333`:
   - Vẽ **sàn bê tông mở (`bayDeck`)** màu `0x64748b` cao 0,52 m, **bỏ mái** (comment: "roof removed so parking stalls & steel frame read cleanly").
   - Vẽ **vạch kẻ trắng dạng dải dọc** (`stallCount = max(4, floor(w/2.6))`): PKK 16 vạch, PKC1 15 vạch, PKC2 **chỉ 4 vạch** (vì chia theo `w` = 10 m thay vì chiều dài `d` = 54 m → sai hướng, thiếu ~20 vạch).
   - Chỉ có **cột trụ rào thấp 1,3 m** quanh chu vi, **không cột mái, không khung thép, không mái tôn** → trái với tên "Nhà để xe" và mô tả "có mái che".
   - Không có **ô đỗ xe máy** (vẽ như ô đỗ ô tô: vạch cách 2,6 m), không có **xe máy**, không có **làn vào/ra, barie, nhà bảo vệ, biển P**.
2. **PKO** — `HospitalScene3D.tsx:1272-1274, 1334-1426`: vì `floors = 3`, nó rơi vào nhánh nhà thường: vẽ **hộp 3 tầng kín với mái mở + "floorplan"**, không có sàn đỗ xe, không có xe, không có ram dốc. Trong khi dữ liệu ghi là nhà để xe 3 tầng → **hình dạng 3D không phản ánh công năng**.
3. **Ô tô đỗ** — `HospitalScene3D.tsx:2018-2059`: 18 xe instanced (`parkedSpots`). Đối chiếu hình học với footprint khối:
   - `(64, 48)` **nằm trong Nhà A1** (A1 x 45–69, z 44–66) ❌; `(64, 42)` sát góc trước A1 (cách 2 m).
   - `(42,−55), (48,−55), (54,−55)`: hàng xe đỗ **trước sảnh PKO** trên trục ave4 (z=−49) — hợp lý 🔶 nhưng lệch xuống z=−55, cách PKO 5 m, gần như giữa đường.
   - `(-58,−5), (-53,−5)`: trước PKC1 (PKC1 z max 1,75 → cách 1,25 m) — **ô tô đỗ trước nhà để xe máy CBNV** ❌.
   - `(-38, 92), (-31, 92)`: trước HM/BV (cách 1,25–1,35 m) — **đậu ô tô ngay trước Phòng Bảo vệ & Nhà Hiến máu** ❌ (lấn vỉa hè/đường vào Cổng 1).
   - `(24, 92), (31, 92)`: trước TH & trong PKK (PKK x 27–69, z 93,25–102,75; (31,92) cách 1,25 m) — trước nhà thuốc là đường nội bộ, chấp nhận được nếu là **đỗ khẩn cấp/đón trả**, không phải bãi ❌🔶.
   - `(-76, 30), (-71, 30)`: góc trước B8/B16 (cách 8 m) — trong sân, có thể là đỗ cán bộ 🔶.
   - `(68, 22)`: trước B6 (cách 6,25 m) trên trục ave2 — có thể là đón trả 🔶.
   - `(-22,74),(-18,74),(12,74),(16,74)`: trục ave1 trước B3 (cách 8 m) — **4 ô tô đỗ hai bên Hòn non bộ/trục chính**, 🔶 có thể là đỗ tạm nhưng không có vạch, dễ gây cảm giác "xe đỗ giữa đường".
4. **Xe cứu thương** — `HospitalScene3D.tsx:2061-2070`: xem mục 5.2 (lỗi nặng).
5. **Đường nội bộ:** `:1043-1060` kẻ **tim đường nét đứt** cho các trục ngang z = 80, 31, −11, −49, −100 và dọc x = −96, 77. Trong ảnh chụp: đường rộng, không có vạch làn/chiều, không có biển chỉ dẫn hướng, không có gờ giảm tốc. Cổng 1 & 2 chỉ có cổng vòm + vạch sang đường (`:964-976`), **không có nhà bảo vệ/barie** (BV được vẽ là một khối nhà riêng ở (−23, 98) cách cổng 7 m).
6. **Nhãn/biển tên nhà xe** — `:1807-1817`: với khối shed có dựng biển fascia trước khối, nhưng không có **biển P xanh**, không có bảng giá/giờ.

### 3.4. Routing & panel đang nói gì về gửi xe 🔶
- `src/utils/campusRouting.ts:478-510` `resolveGateForBlock`: `driving` → gate1 (trừ khối `preferredGate === 'gate_rear'`); `bike` → gate2 nếu khối ưu tiên gate2, còn lại gate1; `foot` → cổng gần nhất.
  - Kết quả kiểm tra (script tạm, 22/12/2026): `driving` tới **PKO, PKK, PKC1, PKC2 đều → gate1** (vì preferredGate của chúng là gate2/gate1 không phải gate_rear) → **ô tô được dẫn vào Cổng 1 rồi mới vòng ra PKO phía sau**; trong khi đó nhãn cổng 2 lại ghi "xe máy khách hàng & khu A1" còn PKO ghi preferredGate gate2. **Không nhất quán** giữa `resolveGateForBlock` và ý định "ô tô vào PKO".
  - `bike` tới **PKK → gate2** ✅; tới **PKC1 → gate1** 🔶 (CBNV gửi xe sau B8, đi Cổng 1 hay Cổng 2 đều ~216 m nội viện — hoà); tới **PKC2 → gate2** ✅; tới **A2, B3, B4, TH → gate1** (xe máy vào Cổng 1 rồi mới tới PKK? **Không**: người bệnh khám ở A2 gửi xe máy ở PKK cạnh Cổng 2 rồi đi bộ ~126 m tới A2; routing hiện dẫn xe máy vào thẳng Cổng 1 tới A2 mà **không có bước "gửi xe ở PKK"**).
- `campusRouting.ts:90` nhãn `g2_inside`: *"Qua Cổng số 2 (Khu để xe khách PKK)"*; `:102` `spine_e2`: *"cạnh A1 & PKC2"*; `:139` `ave4_e1`: *"Trước Nhà để xe PKO"*; `:133` `corr_b7_b5_s`: *"Ngách sau B5 ra Nhà để xe PKO"*. → Graph đã có đủ node quanh bãi.
- Khoảng cách nội viện tính từ graph (mét, script tạm):
  - Cổng 2 → PKK: **24 m**; PKK (`ave1_e2`) → TH **42 m**, → ST 37 m, → B3 **64 m**, → A1 **5 m** (dropOff A1 là `ave1_e2`), → B6 91 m, → A2 **126 m**, → B5 147 m.
  - Cổng 2 → PKC2: **52 m**; Cổng 2 → A1: 26 m; Cổng 1 → PKC1: **216 m**; Cổng 2 → PKO: **161 m**; Cổng 1 → PKO: 243 m.
  - PKO (`ave4_e1`) → B5 **79 m**, → B9 53 m, → B7 132 m, → B13 82 m, → B3 235 m, → B4 238 m.
  - Cổng 1 → B4 **65 m**, → B3 32 m, → TH 50 m, → A2 70 m, → ST 45 m, → HM 52 m, → A6 122 m.
  - Cổng vành đai → ĐT: **105 m** (từ `ring_nw` tới ĐT 75 m).
- `src/utils/emergency.ts:103` (sau khi đọc đúng mã hoá): *"Khoa Hồi sức Cấp cứu nằm ở Nhà B4, tầng 1 — cách cổng khoảng 70 m, có biển chỉ dẫn và khu đỗ xe cấp cứu ngay trước sảnh."* → Câu này **đúng hướng** (65 m theo graph) nhưng 3D **chưa có khu đỗ cấp cứu/thả cáng** nào cả.
- `src/utils/operatingHours.ts:54-58, 126-136`: nhóm `SERVICE_BLOCKS` gồm PKK, PKC1, PKC2, PKO… gán **"Hằng ngày: 06:30–19:00"** — ❌ đây là giờ giả lập, không có nguồn. Bãi xe bệnh viện thường mở sớm hơn giờ khám và có thể trực đêm cho cấp cứu/nội trú. Không nên hiển thị như giờ chính thức.
- `src/utils/appointment.ts:284`: gợi ý cổng ghi *"Cổng số 2 (lối xe máy, gần khu A1/B6/PKK)"* ✅ nhất quán.
- `patientJourney.ts` / `PatientJourneyPanel.tsx`: **không có bước gửi xe**; chỉ chọn phương tiện để tính thời gian và cổng. `HospitalInfoModal` không có mục bãi xe.
- `src/data/hospitalData.ts:1058` `workingHours`: "Khám bệnh T2–T6 07:00–17:00 · Khám dịch vụ T7 · Cấp cứu 24/7" — không nói giờ gửi xe.

---

## 4. Vòng đời thực tế của từng nhóm người dùng 🔶 (suy luận có cấu trúc, cần khảo sát thực địa)

> Mọi tuyến dưới đây dùng cổng & bãi theo đúng sơ đồ hiện có trong repo; "thời gian đi bộ" ước tính 75 m/phút (theo hằng số `campusRouting.ts:612`).

### 4.1. Khách khám bệnh đi xe máy (đông nhất)
1. Từ Cù Chính Lan (hướng Hà Nội → TP: đi làn sát bệnh viện) đến **Cổng số 2** (x=77). 🔶 Nếu đi từ hướng Cầu Hòa Bình/Trung tâm TP (phía Tây Nam) thì Cổng 2 ở **bên trái** — cần vòng qua điểm mở gần đó hoặc điều tiết; với đường không dải phân cách thì rẽ trái trực tiếp được nhưng phải nhường đường.
2. Rẽ vào Cổng 2 → **gửi xe ở Nhà để xe máy khách hàng PKK** ngay bên phải (chỉ ~24 m từ cổng). Quy trình thực tế điển hình 🔶: lấy vé/thẻ từ barie hoặc soát mã, dắt/xếp xe vào ô theo vạch, khóa xe; khi ra lấy xe tại quầy/barie ra.
3. Đi bộ từ PKK về phía Tây dọc vỉa hè/trục trước (ave1): **Nhà thuốc TH ~42 m**, **Siêu thị ST ~37 m**, **Nhà B3 ~64 m**, **sảnh Nhà A1 ~5 m** tính từ nút trả khách `ave1_e2` (đầu Đông PKK, đối diện A1 qua trục ave1; từ mép Bắc PKK tới sảnh A1 khoảng 10–15 m).
4. Khách khám ngoại trú chủ yếu tới **A2 khoa Khám bệnh** (cách PKK **~126 m**, đi bộ ~1,7 phút 🔶) — nếu trời mưa/nắng gắt thì 126 m không có mái che là bất tiện → **đề xuất mái che/vỉa hè có mái** (mục 6.4). Khách đi khối Nội – B8/B6/B7 – đi bộ 90–180 m.
5. Ra về: lấy xe tại PKK → qua Cổng 2 → nhập Cù Chính Lan. 🔶 Vì đường không dải phân cách, để hướng Hà Nội nên nhập làn sát phía bệnh viện rồi rẽ trái/vòng tại điểm mở; hướng TP Hòa Bình rẽ phải.

### 4.2. Khách đi ô tô (khám dịch vụ, người nhà đưa đón, cán bộ)
1. Vào **Cổng số 1** (x=−5) từ Cù Chính Lan — cổng rộng ~15,5 m có cổng vòm đỏ, ngay trước là Phòng Bảo vệ BV và Hòn non bộ.
2. 🔶 **Đón/trả nhanh:** dừng tại vịnh trước sảnh **B3** hoặc trước **A6 (Khám dịch vụ)** / **A2** rồi đi tiếp; không đỗ lâu.
3. **Gửi xe ô tô:** theo sơ đồ, **Nhà để xe ô tô PKO** ở phía sau (khu vực sau B5, trục ave4, z≈−68). Từ Cổng 1 vào, xe đi thẳng qua Hòn non bộ → B3 → vòng sang trục Đông (spine_e2 x=77) hoặc ngõ giữa B7–B5 (`corr_b7_b5_n`, `corr_b7_b5_s`) → trục ave4 → **PKO** (~243 m từ Cổng 1, ~161 m từ Cổng 2). 🔶 Thực tế nếu PKO là nhà xe nhiều tầng thì có ram dốc lên T2/T3; nếu chỉ là bãi ngang thì sức chứa hạn chế.
4. Đi bộ từ PKO vào bệnh viện: **B9 ~53 m**, **B5 ~79 m**, **B13 ~82 m**, **B7 ~132 m**, **B3 ~235 m**, **B4 ~238 m** → 🔶 cần lối đi bộ có mái dọc trục ave4 và ngõ B7–B5; người đi khám ở A2/B3 mà gửi ô tô ở PKO sẽ đi bộ 235–290 m (khá xa — cần xe điện/ghế chờ 🔶).
5. ⚠️ **Mâu thuẫn dữ liệu:** `PKO.preferredGate = 'gate2'` và tên "Nhà để xe ô tô & Khối PKO" nhưng `resolveGateForBlock(..., 'driving')` lại dẫn ô tô vào **gate1**. Cần chốt: hoặc (a) ô tô vào Cổng 1 (phù hợp mô tả cổng), PKO chỉ là điểm đến cuối; hoặc (b) nếu Cổng 2 đủ rộng cho ô tô thì ô tô vào Cổng 2 rồi theo `spine_e2` → `ave4_e2` → PKO (~161 m). **Đề xuất (a)** vì Cổng 2 được ghi rõ là lối xe máy; sửa `PKO.preferredGate` thành `gate1` hoặc thêm cờ `carParking: 'via_gate1'` để hướng dẫn.

### 4.3. Cấp cứu (xe cứu thương & người bệnh tự đến)
1. Xe cứu thương ưu tiên vào **Cổng số 1**, rẽ trái ngay sau cổng theo trục `ave1` về phía **Nhà B4 – Khoa Hồi sức Cấp cứu** (cách cổng ~65 m theo graph; `operatingHours.ts:87` ghi "Vào Cổng số 1, rẽ trái ngay sau cổng").
2. **Khu đỗ xe cấp cứu ngay trước sảnh B4** (`emergency.ts:103`). 🔶 Cần: 2–3 vịnh đỗ song song cho xe cứu thương + vịnh thả bệnh nhân có mái che, không bị xe khách chiếm; hiện 3D chưa có gì và 2 xe cứu thương đang đặt sai chỗ (mục 5.2).
3. Người nhà đi xe máy tới cấp cứu: 🔶 có thể gửi ở PKK (Cổng 2) rồi đi bộ ~126 m tới B4 (nếu routing bike→B4 đang dẫn vào Cổng 1 tới sảnh B4 là sai thực tế vì PKK ở Cổng 2; cần sửa thành "gửi PKK → đi bộ tới B4" hoặc cho phép gửi tạm gần B4). Ngoài giờ, bảo vệ Cổng 1 (trực 24/7) điều tiết.

### 4.4. Người nhà vào thăm (nội trú B5, B6, B7, B8, B9, B11, B13)
- Đi xe máy: Cổng 2 → PKK → đi bộ vào B3/B6/B8/B7/B9 (B9 ~ cách PKK 64+? đi bộ ~200–250 m) — xa nhất là B9/B11/B13.
- Đi ô tô: Cổng 1 → PKO phía sau → gần B9 (53 m) và B5 (79 m) 🔶 rất tiện cho người nhà khối Ung bướu & Nội khoa.
- 🔶 Giờ thăm bệnh không có trong dữ liệu (chỉ có giờ hành chính & 24/7).

### 4.5. Nhân viên y tế (CBNV)
- Xe máy: **PKC1** (sau B8 — gần B8, B12, KD, B7) và **PKC2** (dọc trục Tây Nam — gần Cổng 2, A1, B6, B13). Theo graph: Cổng 1 → PKC1 216 m; Cổng 2 → PKC1 217 m (hoà); Cổng 2 → PKC2 52 m. 🔶 Thực tế CBNV thường đi cổng phù hợp với nơi làm (B12/KD/B8 → Cổng 1; A1/B6/B13 → Cổng 2); cần thẻ xe/thẻ CBNV để vào bãi (hiện repo không có dữ liệu thẻ).
- Ô tô cán bộ: 🔶 PKO T2 (theo `floorDetails`), hoặc đỗ cán bộ quanh sân sau.

### 4.6. Xe tang lễ & hậu cần
- Chỉ dùng **Cổng vành đai** (gate_rear): từ Trần Hưng Đạo rẽ vào đường vành đai phía sau (z≈−100) → tới **Nhà Đại Thể ĐT** (`x −84…−60, z −71,5…−60,5`), ~105 m từ `thd_rear_entry`. **Không đi qua Cổng 1/Cổng 2.**
- Cần lưu ý: xe rác/vật tư/kỹ thuật (NXNT, XLNT, GAS, TD, TB, trạm bơm) cũng theo vành đai sau; vì vậy không được để ô tô khách đi vào đường vành đai (hiện graph không nối ave4 ra vành đai trừ qua ngõ hẹp 70,5).
- ❌ Không xác minh được có phải "cổng vành đai" là tên gọi chính thức hay không — chỉ là tên trong repo.

---

## 5. Lỗi/bất cập cụ thể phát hiện trong repo (kèm dòng)

### 5.1. Dữ liệu & vận hành
| # | Vấn đề | Bằng chứng | Mức |
|---|---|---|---|
| 1 | `resolveGateForBlock('driving')` dẫn ô tô tới PKO/PKK/PKC2 qua **gate1** dù preferredGate của chúng là gate2; không có hướng dẫn "vào Cổng 1 → gửi PKO" | `campusRouting.ts:485-487`; `hospitalData.ts:683` | 🔶 Cao |
| 2 | Xe máy tới A2/B3/B4/B6/TH đang được dẫn vào **gate1** thay vì "Cổng 2 → PKK → đi bộ"; `bike` không bao giờ tự chọn PKK làm điểm gửi | `campusRouting.ts:489-492`; script kiểm tra 22/12/2026 | 🔶 Cao |
| 3 | Giờ bãi xe gán cứng "06:30–19:00" không nguồn | `operatingHours.ts:54-58,126-136` | ❌ Trung bình |
| 4 | Không có bước gửi xe trong PatientJourney/EntranceRoute | `src/utils/patientJourney.ts`; `src/components/EntranceRoutePanel.tsx:266-268` | 🔶 Cao |
| 5 | `gate_rear` không có cổng vòm/biển trong 3D, dễ bị hiểu là đường cụt | `HospitalScene3D.tsx:1131-1146` | Trung bình |
| 6 | Cổng 1 & 2 không có barie/nhà gác; BV nằm lùi 7 m trong khối riêng | `HospitalScene3D.tsx:964-976, 1131-1146`; `hospitalData.ts:177-194` | Trung bình |

### 5.2. Lỗi hình học 3D (bắt buộc sửa)
- **Xe cứu thương `parkedAmb1` tại (−54, 0,25, 69), `rotation.y = π/2`**: Nhà A2 có footprint x ∈ [−86; −42], z ∈ [61,70; 70,70]. Điểm (−54, 69) **nằm trong lòng Nhà A2** (cách mép nam 1,7 m) → xe cứu thương xuyên tường A2. ❌ (`HospitalScene3D.tsx:2062-2065`)
- **`parkedAmb2` tại (−64, 0,25, 73)**: nằm giữa khoảng hở A2–B4 (A2 z min 61,7; B4 z max 59,25; khoảng hở chỉ 2,45 m) → xe nằm trên dải phân cách/chân tường, không phải sảnh B4. ❌ (`:2067-2070`)
- **Sảnh cấp cứu B4** quay về hướng **+z (Bắc)**? Không: `buildHospitalBlock` đặt cửa/canopy tại `z = +d/2` (phía +z, tức phía đường Cù Chính Lan/ave1) — `:1531-1576`. Với B4 (z max = 59,25), cửa sảnh ở phía Bắc giáp A2, cách A2 chỉ 2,45 m! → B4 đang bị A2 "bít" mặt sảnh chính; lối vào thực tế theo `dropOff` là node `spine_w1` (−34, 55) tức phía **Đông** B4 (qua ngõ giữa B4 và B3, rộng 8 m từ x=−42 đến x=−27? B4 x max = −42; B3 x min = −27; nhưng B4 dài 44 m nên x −86…−42; vách Đông ở x=−42, cách trục spine_w1 x=−34 là 8 m). 🔶 Xe cứu thương nên đỗ tại **vịnh phía Đông trước vách hông B4**, tức tâm khoảng **(x ≈ −38, z ≈ 54–57)** quay đầu về phía Nam/Đông, hoặc dời A2/B4 không nằm trong phạm vi task này. **Đề xuất an toàn:** đặt 2 xe cứu thương tại **(−38,5; 53,5) và (−38,5; 57,0)**, `rotation.y = −π/2` (đỗ dọc theo trục `spine_w1`), ngay cạnh sảnh hông B4 và không cắt B4/A2/B3.
- **18 ô tô tĩnh** có 1 xe trong A1 `(64,48)`, nhiều xe đỗ trước BV/HM/PKC1 (mục 3.3) → cần dọn lại (mục 6.3).
- **Không khối nào có biển P/bảng giá**; `bayDeck` màu tối `0x64748b` trông như nền nhà bị bỏ mái.

---

## 6. Đề xuất cụ thể cho repo (chỉ mô tả — KHÔNG sửa mã trong task này)

### 6.1. Bố trí & hình dáng bãi (giữ vị trí hiện có, sửa hình khối 3D)
Giữ toạ độ 4 bãi trong `hospitalData.ts` (vì khớp sơ đồ), nhưng đề xuất thêm dữ liệu mô tả bãi vào `hospitalData.ts` (hoặc file `parkingData.ts` mới) dạng:
```ts
export interface ParkingFacility {
  blockId: 'PKK' | 'PKC1' | 'PKC2' | 'PKO';
  kind: 'motorbike' | 'car' | 'mixed';
  audience: 'visitor' | 'staff' | 'both';
  gateIn: GateId; gateOut: GateId;
  covered: boolean;
  levels: number;
  areaM2: number;            // PKK 399, PKC1 220, PKC2 540, PKO 608
  estimatedCapacity: number; // ước tính, ghi rõ là ước tính
  hasBarrier: boolean; hasAttendant: boolean; hasTicket: boolean;
  walkTargets: { blockId: string; meters: number; minutes: number }[];
  source: 'official-diagram' | 'inferred';
}
```
Sức chứa ước tính 🔶 (diễn giải, **không phải số liệu chính thức**):
- **PKK** (xe máy khách): 399 m². Ô xe máy tiêu chuẩn ~0,9 × 2,1 m + lối đi/dắt xe → ~2,2–2,5 m²/xe nếu xếp dày, thực tế 2,8–3,2 m²/xe kể cả lối đi. → **~125–160 xe máy** (chọn 140 để hiển thị "≈140 chỗ (ước tính)"). Bố trí: 2 dãy đối đầu hoặc 3 dãy, vạch kẻ mỗi 0,9–1,0 m theo chiều sâu 9,5 m (xe đỗ vuông góc, dãy dài 42 m → ~40–45 ô/dãy × 3 dãy ≈ 130).
- **PKC1** (xe máy CBNV): 220 m² → **~70–80 xe**; 2 dãy, chiều sâu 5,5 m.
- **PKC2** (xe máy CBNV): 540 m², dài 54 m × rộng 10 m → **~160–190 xe**; 2 dãy dọc trục Tây Nam.
- **PKO** (ô tô): nếu 3 tầng theo `floorDetails` (608 m²/sàn) → T1 ~608 m², T2 ~608 m², T3 dự phòng. Ô ô tô tiêu chuẩn 2,5 × 5,0 m + lối đi 6 m → ~30–32 m²/xe nếu đỗ vuông góc 90°. Mỗi sàn ~18–20 xe × 2–3 sàn → **~36–60 xe**. Nếu chỉ là bãi ngang 608 m² → **~18–20 xe**. Ghi "≈40–60 chỗ (ước tính theo mô hình 3 tầng)".
- Tổng xe máy toàn viện 🔶 ~370–430 chỗ — phù hợp quy mô bệnh viện hạng I ~900 giường.

### 6.2. Hình dáng 3D từng bãi
- **PKK (x 27–69, z 93,25–102,75):** dựng **mái tôn/khung thép nhẹ** cao ~3,2 m, nhịp 10 m, cột thép ∅0,18 m; mái hơi dốc về phía sau (shed roof) màu tôn xanh/đỏ nhạt; **tường sau thấp 1,5 m** (chắn nắng mưa phía sau), phía trước mở. Vạch kẻ **theo chiều sâu**: 42 m / 0,95 m ≈ 44 vạch mỗi dãy, 2–3 dãy (vị trí z = 95,5; 98; 100,5). **Vẽ xe máy** instanced (~120–140 chiếc) bằng hình khối đơn giản: bánh trước/sau (torus/cylinder), thân, yên, tay lái, biển số, màu theo palette (đen/xám/trắng/đỏ/xanh). Khoảng ~140 instances × 5 part vẫn nhẹ nếu dùng `InstancedMesh`.
- **PKC1 (x −66…−26, z −3,75…1,75):** mái tôn 1 nhịp sâu 5,5 m, cột thép, vạch kẻ dày đặc 0,9 m; khoảng 70 xe máy instanced; biển "NHÀ ĐỂ XE CÁN BỘ – CỔNG 1".
- **PKC2 (x 87–97, z 1–55):** sửa công thức vạch kẻ: dùng chiều **d** (54 m) → 54/0,95 ≈ 56 vạch/dãy × 2 dãy = ~110–180 ô; mái tôn dọc, cột mỗi 6 m; ~160 xe máy.
- **PKO (x 29–67, z −76…−60):** nếu giữ mô hình 3 tầng: dựng khối hở 3 tầng có **ram dốc xoắn/xiên** ở mặt trước (z=−60) hoặc mặt Đông, sàn bê tông, lan can, vạch kẻ ô đỗ 2,5 × 5,0 m, ~20 xe ô tô đủ màu trên T1/T2, không có tường kín che kín; biển lớn "P – NHÀ ĐỂ XE Ô TÔ" + mũi tên lên tầng. Nếu không đủ dữ liệu tin cậy về số tầng, phương án an toàn: **hạ xuống 1 tầng mở có mái che** nhưng khi đó phải sửa `floorDetails`/`floors` và giảm kỳ vọng sức chứa. 🔶 Ưu tiên giữ 3 tầng theo dữ liệu gốc nhưng ghi chú "số tầng theo sơ đồ, chưa khảo sát".
- **Vật liệu:** mái tôn `MeshStandardMaterial` màu xanh công nghiệp `#3b6e8f` hoặc đỏ sẫm `#8f3b32`, metalness 0.5, roughness 0.55; cột thép `#334155`; sàn bê tông `#9aa5b1`; vạch kẻ `#f8fafc`.

### 6.3. Barie, làn vào–ra, biển báo, ô đỗ
- **Cổng 2 (xe máy):** thêm **2 làn** (vào/ra) tách bởi đảo bê tông nhỏ 0,6 m; mỗi làn có **barie tự động** (cần dài 3 m sơn đỏ–trắng, trục quay, hộp điều khiển), **đầu đọc thẻ/vé**; **nhà gác bảo vệ** nhỏ 3 × 3 m (hoặc dùng chung Phòng Bảo vệ BV nếu có, nhưng BV nằm ở Cổng 1 nên Cổng 2 cần chốt riêng 🔶); biển xanh **"P" + "GỬI XE MÁY"**; vạch dừng.
- **Cổng 1 (ô tô & cấp cứu):** **barie 1 làn vào + 1 làn ra** (làn xe ưu tiên riêng cho cứu thương hoặc cho phép mở ngay); biển "Ô TÔ – CẤP CỨU 24/7", biển tốc độ 5 km/h, gờ giảm tốc.
- **Trước PKK:** lối vào bãi từ trục nội bộ ave1 (z=80) hoặc thẳng từ Cổng 2; biển "P → 140 chỗ xe máy"; vạch qua đường cho người đi bộ từ PKK sang TH/ST.
- **Trước PKO:** cổng vào riêng từ trục ave4 (z=−49), barie vào/ra, biển "P – Ô TÔ" + chiều cao hạn chế (nếu có mái).
- **Cổng vành đai:** dựng cổng đơn giản + biển "ĐƯỜNG VÀNH ĐAI – TANG LỄ & KỸ THUẬT" (cấm khách), barie mở cho xe tang lễ.
- **Đánh dấu khu đỗ cấp cứu:** vịnh sơn đỏ chữ "CẤP CỨU" trước sảnh B4 (xem 6.5), 2 ô 3,5 × 6 m.
- **Biển P** nên là texture canvas (`createSignTexture` sẵn có trong `textures.ts`) — chữ "P" trắng trên nền xanh `#1565c0`, bo góc, có mũi tên; gắn ở độ cao 2,2–2,6 m, quay ra đường.

### 6.4. Lối đi bộ có mái che / vỉa hè
- Vẽ **vỉa hè** nổi 0,15 m dọc trục ave1 (z=80) từ Cổng 2 → TH → ST → B3 → Hòn non bộ → B4 (và nhánh sang A1/A6/A2), màu gạch xám `#cbd5e1`.
- **Mái che đi bộ** (canopy) từ PKK (x 48, z 91) chạy dọc vỉa hè bắc trục ave1 tới TH (x 22) rồi vòng tới **sảnh B3** (dài ~70–80 m, rộng 2,4 m, cao 2,8 m), cột thép mảnh, mái polycarbonate/tôn sáng. Tương tự từ **PKO** dọc trục ave4 tới sảnh B9/B5 (~60 m).
- Vạch sang đường tại các điểm giao với trục xe (ave1 × spine_e2, ave1 gần Hòn non bộ, ave4 trước PKO).
- Ghế chờ + biển chỉ dẫn hướng tại các nút: "← Khám bệnh A2 · B3 · Nhà thuốc", "Gửi xe máy →", v.v.

### 6.5. Xe cứu thương & sảnh B4
- Dời `parkedAmb1/2` khỏi A2: đặt tại **vịnh cấp cứu phía Đông B4** (x ≈ −38,5; z = 53,5 và 57,0; rotation.y = −π/2) — kiểm tra không đè B4 (x max −42), B3 (x min −27), trục `spine_w1` x=−34 (xe rộng ~2,2 m, tâm −38,5 → x ∈ [−39,6; −37,4], cách B4 3,4–4,6 m, cách trục 4,5 m) ✅. Nếu muốn sát sảnh B4 hơn thì đặt tâm x=−40,5 (cách tường 1,5 m), z 53–57.
- Thêm **vịnh thả bệnh nhân có mái che** trước sảnh Đông B4, sơn chữ CẤP CỨU đỏ, cột đèn xanh cấp cứu (đã có đèn point light đỏ-warm tại (−64, 9.5, 62) — nên dời về (−40, 6, 55) cho đúng sảnh).
- 🔶 Cửa chính của B4 trong 3D đang quay về phía Bắc (z+ = 59,25) giáp A2 (cách 2,45 m) → nên xoay cửa/canopy của riêng B4 sang hướng Đông (spine_w1) hoặc Nam; đây là lỗi bố cục cần xử lý ở task 3D.

### 6.6. Trạm bảo vệ
- **Phòng Bảo vệ BV** (khối BV, x −30,5…−15,5, z 93,25…102,75) giữ nguyên — ngay cạnh Cổng 1 (~7 m về bên trái), trực 24/7, điều phối cấp cứu. Thêm **quầy bảo vệ/chốt gác nhỏ tại Cổng 2** (khoảng x 72–74, z 104–106, sát trụ cổng phải) và **chốt tại Cổng vành đai** (x −100, z −101).
- Di chuyển các ô tô đỗ trước BV/HM (mục 5.2 phần ô tô) và trước PKC1 để không che biển/cản trở lối ra vào.
- Sửa `parkedSpots`: bỏ xe trong A1 `(64,48)` và trước BV/HM/PKC1; giữ/chuẩn hoá xe trong PKO; thêm hàng đỗ trước sảnh B3–Hòn non bộ chỉ ở vịnh đón trả có vạch; thêm **xe máy** instanced (hiện chỉ có ô tô).

### 6.7. Routing & dữ liệu nên bổ sung (đề xuất cho team code)
1. `hospitalData.ts`: thêm `parking?: { kind, audience, covered, estimatedCapacity, gateIn, gateOut }` cho 4 khối; sửa `PKO.preferredGate` → `gate1` (nếu theo phương án ô tô vào Cổng 1) hoặc giữ `gate2` nhưng thêm ghi chú; thêm `parkingResearchNotes` nêu rõ "sức chứa & giá vé là ước tính, chưa có nguồn".
2. `resolveGateForBlock`: với `bike` và đích là khối khám ngoại trú A2/B3/B4/TH/ST/B6…, cổng phù hợp là **gate2** (vì bãi xe máy khách PKK ở đó) trừ khi người dùng chủ động chọn cổng 1; hoặc tách khái niệm "cổng vào bãi" khỏi "cổng tới khối".
3. `patientJourney.ts`: thêm bước **"Gửi xe"** sau bước vào cổng, ví dụ với `bike` + đích A2: `Cổng 2 → PKK (24 m, gửi xe ~2 phút) → đi bộ theo mái che (126 m, ~2 phút) → A2`. Với `driving` + đích B9: `Cổng 1 → PKO (243 m) → đi bộ 53 m → B9`.
4. `operatingHours.ts`: bỏ giờ "06:30–19:00" cho bãi xe; hiển thị **"Mở theo giờ phục vụ · Cấp cứu 24/7 qua Cổng 1"** (🔶 ghi rõ chưa xác minh giờ chính xác). Không bịa giá vé.
5. `emergency.ts`: giữ câu "có khu đỗ xe cấp cứu ngay trước sảnh" sau khi 3D đã có vịnh cấp cứu thật (mục 6.5).
6. `campusRouting.ts`: nếu giữ mô hình hiện tại, bổ sung ghi chú `note` cho các node gần bãi (đã có nhãn). Không cần sửa hình học graph (đã được task-05 sửa không xuyên nhà).

---

## 7. Nội dung UI thực tế nên hiển thị

### 7.1. Bảng "Gửi xe – Phương tiện" (gợi ý nội dung, đặt trong panel Cổng/Đường vào hoặc sheet "Tiện ích")
| Phương tiện | Vào cổng | Gửi tại | Từ cổng tới bãi | Đi bộ tới | Ghi chú |
|---|---|---|---|---|---|
| 🏍 Xe máy khách | **Cổng số 2** (Cù Chính Lan) | **PKK** – Nhà để xe máy khách hàng (mái che, sức chứa ≈140 xe – ước tính) | ~24 m | TH 42 m · ST 37 m · B3 64 m · A1 5 m · B6 91 m · A2 126 m | Gửi xe tại bãi, đi bộ vào khối khám; có lối đi bộ/vỉa hè |
| 🚗 Ô tô khách | **Cổng số 1** (Cù Chính Lan) | **PKO** – Nhà để xe ô tô (phía sau B5, qua trục Đông) hoặc trả khách nhanh trước B3/A6 | ~243 m (Cổng 1 → PKO) | B9 53 m · B5 79 m · B13 82 m · B7 132 m · B3 235 m | Không đỗ trước Phòng Bảo vệ/Nhà thuốc |
| 🚑 Cấp cứu | **Cổng số 1**, rẽ trái ngay sau cổng | Vịnh cấp cứu **trước sảnh B4** (xe cứu thương & thả bệnh nhân) | ~65 m tới B4 | — | Ưu tiên tuyến, trực 24/7 |
| 🏍 Cán bộ nhân viên | Cổng 1 hoặc Cổng 2 tuỳ khu làm việc | **PKC1** (sau B8 – cụm B8/B12/KD) hoặc **PKC2** (trục Tây Nam – A1/B6/B13) | Cổng 2 → PKC2 52 m; Cổng 1/2 → PKC1 ~216 m | B8/B7 gần PKC1; A1/B6 gần PKC2 | Cần thẻ/xác nhận CBNV 🔶 |
| ⚰ Tang lễ / kỹ thuật | **Cổng vành đai** (từ Trần Hưng Đạo) | Đường vành đai → Nhà Đại Thể **ĐT** | ~105 m từ đầu vào vành đai | ĐT | Không đi qua Cổng 1/2 |

### 7.2. Chỉ dẫn cổng theo phương tiện (text ngắn, dùng trong panel)
- **Xe máy:** "Bạn đi xe máy? Vào **Cổng số 2** (mặt tiền Cù Chính Lan, phía Tây Nam), gửi xe tại **Nhà để xe máy khách hàng PKK** ngay bên phải cổng, rồi đi bộ vào khối khám."
- **Ô tô:** "Bạn đi ô tô? Vào **Cổng số 1** (cổng chính). Trả khách nhanh trước Nhà B3/A6; gửi xe tại **Nhà để xe ô tô PKO** phía sau (qua trục Đông – B5/B9)."
- **Cấp cứu:** "Trường hợp cấp cứu: vào **Cổng số 1**, rẽ trái ngay sau cổng tới **Nhà B4 – Hồi sức Cấp cứu** (~65 m). Xe cứu thương đỗ tại vịnh cấp cứu trước sảnh."
- **Tang lễ:** "Nhà Đại Thể (ĐT) đi theo **Cổng Đường vành đai** từ phía Trần Hưng Đạo."

### 7.3. Bảng "Gửi xe & vé" – những gì ĐƯỢC và KHÔNG ĐƯỢC ghi
- **Được ghi (đã xác minh):** có 4 bãi (PKK xe máy khách; PKC1, PKC2 xe máy CBNV; PKO ô tô); PKK cạnh Cổng 2; bệnh viện có hệ thống **bãi xe thông minh** (theo thông báo chính thức trên website BV).
- **Không được bịa:** giá vé (VD "5.000đ/lượt"), giờ mở–đóng cụ thể, "thẻ từ", "thu phí không tiền mặt", "miễn phí cho bệnh nhân BHYT"… — **không có nguồn**. Nếu cần hiển thị, dùng câu trung tính: *"Mức phí và hình thức gửi xe theo quy định hiện hành của bệnh viện — vui lòng hỏi nhân viên bảo vệ tại cổng hoặc gọi tổng đài 0353.919.595."*
- **Nên ghi nhãn "ước tính":** sức chứa (~140 xe máy PKK; ~70–80 PKC1; ~160–190 PKC2; ~40–60 ô tô PKO) và khoảng cách đi bộ (tính từ graph, sai số ±10–15%).

---

## 8. Điều chưa xác minh được (cần khảo sát thực địa/OCR)
1. Nội dung chi tiết 6 trang PDF thư mời báo giá "sửa chữa và di chuyển bãi xe thông minh" (chưa OCR; có thể cho biết vị trí bãi thông minh hiện tại & dự kiến).
2. Giờ mở cửa bãi, mức phí, hình thức vé/thẻ, làn vào–ra thực tế, có mái che thật hay không, số chỗ chính xác.
3. Số tầng thực của PKO (repo giả định 3 tầng).
4. Cổng 2 có cho ô tô vào không; Cổng 1 có làn riêng cho xe máy CBNV không.
5. Có khu đỗ cấp cứu riêng trước sảnh B4 thật không (chỉ có câu trong `emergency.ts`, không có nguồn ngoài).
6. Tên gọi chính thức "Cổng số 1/2", "Cổng Đường vành đai" và vị trí cổng sau trên thực địa.
7. Ảnh/Street View khu bãi xe (Google Maps/Street View không truy cập được trong phiên này).

---

## 9. Phụ lục – Bằng chứng thô
- **Ảnh chụp 3D localhost (Playwright headless, 22/12/2026):** `%TEMP%\bv_home.png` (toàn cảnh), `%TEMP%\bv_gate2.png`, `%TEMP%\bv_gate1.png` — không thấy mái che/xe máy/biển P ở cụm bãi phía trước; nền bãi xám phẳng.
- **OSM extract:** `%TEMP%\osm_map.xml` (487 KB) — 0 kết quả `amenity=parking`, 0 `barrier=gate`; 5 way `highway=service`; bệnh viện way 988243339.
- **PDF gốc:** `%TEMP%\tm_1281.pdf` (6 trang scan) + ảnh trang 1–4 đã xem trích từ `%TEMP%\tm1281_p*.jpg`.
- **Script kiểm tra tạm (không nằm trong repo):** `%TEMP%\calc_parking.mts`, `%TEMP%\calc2.mts` — dùng để tính khoảng cách graph, ma trận cổng, vị trí xe đỗ so với footprint.
- **Dòng mã tham chiếu chính:** `hospitalData.ts:86-123, 215-232, 426-443, 469-486, 665-684`; `HospitalScene3D.tsx:1272-1333, 1531-1576, 1807-1817, 2018-2070`; `campusRouting.ts:60-153, 478-510`; `operatingHours.ts:54-58, 126-136`; `emergency.ts:103`; `appointment.ts:284`.
