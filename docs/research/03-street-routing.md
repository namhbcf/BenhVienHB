# 03 · Đường Cù Chính Lan (không dải phân cách), hệ thống cổng & routing nội viện

> Nghiên cứu cho task-12 · ngày 22/12/2026 · **Chỉ đọc mã nguồn, không sửa `src/`**.
> Nguồn OSM truy vấn trực tiếp: OpenStreetMap API 0.6 (`/api/0.6/way/{id}.json|full.json`, `/node/{id}.json`) + Overpass mirrors (`maps.mail.ru`, `overpass.kumi.systems`) ngày 22/12/2026. Toạ độ local quy đổi bằng đúng công thức `src/utils/geoProjection.ts` (origin 20.82584, 105.35414, bearing 53°, 1:1 m).
> Lưu ý: trong lúc làm, `docs/research/05-parking-circulation.md` và `06-ai-and-realism-audit.md` đã xuất hiện từ agent khác; báo cáo này độc lập, không ghi đè các tệp đó.

## 0. Kết luận nhanh (TL;DR)

1. **Người dùng xác nhận đúng; OSM không phản bác:** Cù Chính Lan (way `223145401` và các way nối) chỉ có `highway=secondary`, `surface=asphalt`, `lit=yes` (đoạn ngoài trung tâm). **Không có** `lanes`, `width`, `oneway`, `dual_carriageway`, `divider`, `turn:lanes`. Vắng `oneway` ⇒ mặc định **2 chiều**, và không có tag nào cho thấy đường đôi có dải phân cách. ⇒ Cù Chính Lan là **đường 2 chiều không dải phân cách**; mọi khái niệm "làn trong/làn ngoài", "điểm mở dải phân cách", "median cut", "nhập làn", "chuẩn làn" trong code là **bịa đặt**.
2. **Không chỉ sai chữ — sai cả hình học:** các đường cong tiếp cận hard-code trong `buildLocalStreetApproachToGate` đặt xe **sai làn so với giao thông tay phải**, và câu chữ "rẽ trái/rẽ phải" **ngược với chính hướng bẻ của polyline** ở cả 4 hướng. Ngoài ra đường tiếp cận Trần Hưng Đạo cắt xuyên **2 tòa nhà OSM thật**, đường Nguyễn Tri Phương cắt **1 tòa nhà OSM thật**.
3. **3D đang vẽ một con đường khác thực tế:** dải nhựa 28 m (z 116–144) + 2 vỉa hè ≈ 39 m, có dải phân cách xanh 2,1 m ở z=130 với 3 đoạn mở, vạch đứt 2 bên tại z=123/137, hàng cọ trồng giữa dải phân cách. OSM không có `width`; chính `src/data/realOsmContext.ts` gán width mặc định **14 m** cho Cù Chính Lan.
4. **Cổng:** Cổng 1 = ô tô + cấp cứu (chắc chắn); Cổng 2 = xe máy khách hàng vào PKK + người đi bộ/khu A1–B6–PKC2 (khá chắc); Cổng vành đai = tang lễ/kỹ thuật từ Trần Hưng Đạo (khá chắc). Giả định "mọi ô tô → Cổng 1" hiện **không có bằng chứng** cho PKO/PKC2; nhưng cũng **không có bằng chứng** ô tô được vào Cổng 2. Cần ghi rõ mức chắc chắn thay vì khẳng định.
5. **Auto-gate đang tự mâu thuẫn:** `foot` chọn cổng theo độ dài đường nội viện nhưng lại cộng quãng "ngoài viện" kiểu ô tô → tự động dài hơn cổng tốt nhất trong **109/198** ca đi bộ; `driving` dài hơn cổng tốt nhất trong **93/198** ca. Nguyên nhân: dùng chung một đường cong tiếp cận ô tô cho mọi phương tiện, và không so sánh tổng quãng.
6. **Có sẵn một đường nội viện thật trên OSM:** way `590433633` (`highway=service`, width 5.5 trong snapshot, không tên, không oneway/access) chạy vòng 3 cạnh sát biên khuôn viên, nối ra An Dương Vương tại `(-90.3,-104.5)` — nên dùng làm xương sống nội viện thay vì mạng "đại lộ" tự bịa hoàn toàn.

---

## 1. Bằng chứng OSM cho Cù Chính Lan và các đường lân cận

### 1.1 Tag OSM thật (OSM API 0.6, 22/12/2026)

| Way | Tên | Tag thật | Ghi chú |
|---|---|---|---|
| `223145401` (v30) | Đường Cù Chính Lan | `highway=secondary`; `lit=yes`; `surface=asphalt`; `name=…` | Đoạn chính qua mặt tiền BV; **không** `lanes/width/oneway/dual_carriageway/divider` |
| `502991289` (v6) | Đường Cù Chính Lan | `bridge=yes`; `highway=secondary`; `layer=1`; `surface=asphalt` | Cầu/nhánh cầu phía bắc (x≈-284→-205) |
| `502991291` (v8) | Đường Cù Chính Lan | `highway=secondary`; `surface=asphalt` | Nối tiếp phía bắc |
| `693645945` (v9) | Đường Cù Chính Lan | `highway=secondary`; `lit=yes`; `surface=asphalt` | Đoạn trung tâm (Chi Lăng – Cầu Hòa Bình) |
| `1301443139`, `1301443140` | Đường Cù Chính Lan | `secondary` (+`bridge=yes,layer=1`) | Đoạn xa phía bắc |
| `988862001` (v12) | Cầu Hữu Nghị (`alt_name=Cầu Hòa Bình 2`) | `bridge=yes`; `highway=secondary`; **`lanes=2`**; `layer=2`; `lit=yes`; **`oneway=yes`**; `surface=asphalt` | Cầu có 2 làn, **một chiều** (một nhánh của cặp cầu) |
| `988920797` | Cầu Hữu Nghị | `bridge=yes`; `lanes=2`; `oneway=yes`; `layer=2` | Nhánh cầu một chiều ngược lại |
| `1578469687` | Cầu Hữu Nghị | `bridge=yes`; `lanes=2`; `oneway=yes` | Nhánh phía bắc |
| `988862000` (v7) | Trần Hưng Đạo | `highway=secondary`; `oneway=yes`; `surface=asphalt` | Nhánh một chiều từ cầu vào nút giao Cù Chính Lan |
| `988920798` (v5) | Trần Hưng Đạo | `secondary`; `oneway=yes` | Nhánh một chiều từ nút giao ra cầu |
| `1300853903` (v7) | Đường Trần Hưng Đạo | `secondary`; **`oneway=no`**; `surface=asphalt` | Trục Trần Hưng Đạo 2 chiều dọc hông đông bắc BV |
| `502991276`, `502991285` | Đường Trần Hưng Đạo | `secondary`; `oneway=yes`; `lit=yes`; `surface=asphalt` | Cặp nhánh một chiều phía đông |

**Diễn giải:** đường Cù Chính Lan **không có bất kỳ tag nào** mô tả dải phân cách/vạch/tim đường; `lanes=2` chỉ xuất hiện trên **Cầu Hữu Nghị** (cầu có 2 làn, oneway). Số làn Cù Chính Lan thực tế: OSM không ghi → không được suy ra "4 làn" hay "2 carriageway". Snapshot nội bộ `src/data/realOsmContext.ts:39` gán cho way `223145401` `highway:"secondary", width:14` — đây là **width mặc định của app**, không phải tag OSM; nó cho thấy chính app từng coi Cù Chính Lan rộng ~14 m, chứ không phải 28 m.

### 1.2 Hình học thật (toạ độ local m, chiếu bằng `geoProjection`)

Tim Cù Chính Lan (way `223145401`, các đỉnh trong/ sát khuôn viên):

```
(-205.3,120.5) → (-190.7,120.4) → (-151.7,120.2) → (-135,120.1) → (-115.3,119.9)
→ (-37.1,119.4) → (-11.2,120.6) → (19.1,122) → (126.2,128.6) → (139.3,129.8) → (183.3,134.1) → (234.1,140.6) → …
```

- Tại x = -5 (Cổng 1): tim đường z ≈ **120.9**. Tại x = 77 (Cổng 2): z ≈ **125.6**. Tại x = 126.2 (ngã ba Nguyễn Tri Phương): z = **128.6**.
- **Nút giao Cầu Hữu Nghị – Trần Hưng Đạo – Cù Chính Lan** tại local **(-151.7, 120.2)** (OSM node `5636713461`): `highway=traffic_signals` → **có đèn tín hiệu**. OSM **không** có `junction=roundabout`, không có `traffic_calming=island`, không có `area=yes`/đảo nào ở đây. Cấu trúc thật là nút giao có đèn + **cặp nhánh một chiều** của cầu Hữu Nghị và Trần Hưng Đạo; "đảo tam giác" chỉ có thể là đảo phân luồng vật lý không được OSM tag → **không xác minh được**, không nên dùng làm chỉ dẫn bắt buộc.
- Trần Hưng Đạo 2 chiều (`1300853903`): `(-152.9,-22.2) → (-150.6,75.2) → (-151.7,120.2)` — tức chạy sát **x ≈ -151…-152** ở đoạn cạnh BV. Đây là **đường cong thật**, không phải x=-126.
- Nguyễn Tri Phương (`590364101`, residential, asphalt): `(126.2,128.6) → (129.7,71.2) → (130.8,17.4) → (130.7,-30.1) → (130,-71.3) → (128.8,-108.1)` → nối vào **An Dương Vương** tại (128.8,-108.1). Ngã ba với Cù Chính Lan tại **(126.2,128.6)**.
- An Dương Vương (`590364098`, residential, asphalt): `... → (75.1,-107.2) → (-90.3,-104.5) → (-132.6,-103.1)` — chạy sát biên sau khuôn viên, **chính là "đường vành đai" thật** ở phía sau (z≈-104…-107).
- Cầu Hữu Nghị thật trong local: nhánh vào `(-154.1,145.6)→(-153.6,165.7)→…→(-135.4,598.3)`; nhánh ra `(-135.4,598.3)→…→(-144.9,146.2)→(-145.5,133.8)→(-151.7,120.2)`. Tức cầu ở **x≈-145…-154**, dài tới z≈598; 3D chỉ vẽ tới z≈338 và đặt ở x=-146 (chấp nhận được cho horizon 3D, nhưng đường cong routing lại bắt đầu ở (-136,255)/(-134,240) — lệch khỏi trục cầu thật ~10–25 m).

### 1.3 Đường nội viện thật trên OSM: way `590433633`

- Tag thật (OSM API): **`highway=service`** (không tên, không oneway/access/surface). Snapshot `realOsmContext.ts:39` ghi `width:5.5`.
- Hình học local (từ snapshot OSM của app):
  `(75.1,-107.2) → (75.2,-47) → (75.2,17) → (75.3,89.2) → (-10.9,87.3) → (-87.5,85.6) → (-89.4,-44.6) → (-90.3,-104.5)`
- Ý nghĩa: **đường nội bộ thật** là một vòng 3 cạnh sát biên: trục Đông `x≈75` (từ sau ra trước, đầu bắc tại `(75.3,89.2)` ngay sau PKK/khu Cổng 2), trục trước `z≈86–89` (sau dãy nhà mặt tiền), trục Tây `x≈-88…-90`, và kết thúc phía sau tại `(-90.3,-104.5)` nối ra An Dương Vương. OSM **không** vẽ các "đại lộ" z=80/31/-11/-49/-100 hay Hòn non bộ; đó là mô hình hóa của app. Nhưng vòng service thật này khớp đáng kể với `spine_e2` (x=77), `ring_*` (z≈-100), `spine_w2/ave*_w2` (x=-96) và **xác nhận** lối ra phía sau tại gần `(-90,-104)` (dữ liệu đang đặt `gate_rear` tại (-96,-101), `thd_rear_entry` (-126,-101)).

---

## 2. Rà soát toàn bộ giả định "dải phân cách / làn / đảo tam giác / nhập làn"

### 2.1 `src/utils/campusRouting.ts` — nguồn chính (cần sửa)

| Dòng | Nội dung hiện tại | Vấn đề / hướng sửa |
|---|---|---|
| 56–59 | Doc "routed on wide paved avenues" | Giữ, nhưng thêm mô tả "undivided two-way" |
| 61–68 | `ccl_ne_far` (-240,**123**, "Hướng Hà Nội"); `bridge_exit` (-136,245); `triangle_ne` (-130,136, "Ngã ba đảo tam giác Cầu Hữu Nghị"); `ccl_ne_in` (-110,**123**, "Làn vào bệnh viện"); `ccl_g1_from_ne` (-16,123, "Điểm giảm tốc rẽ phải Cổng số 1") | Xoá/đổi tên: "làn vào bệnh viện" không có; z=123 là **làn phía bệnh viện (ĐN)** dành cho xe đi **hướng Đông Bắc (ra Hà Nội)**, không phải xe từ Hà Nội vào. `triangle_ne` → đổi thành `ccl_thd_junction` (-151.7,120.2, "Nút giao Cù Chính Lan – Trần Hưng Đạo – Cầu Hữu Nghị (đèn tín hiệu)"). `bridge_exit` → trùng tim cầu thật (-146,245) |
| 68–74 | `ccl_sw_far` (240,**136**, "Hướng Trung tâm TP"); `ccl_sw_ntp` (124,**136**, "Ngã ba NTP – CCL"); `ntp_south` (124,20); `ccl_g2_median` (86,135, "Điểm mở dải phân cách Cổng số 2"); `ccl_g2_from_ne` (68,123); `ccl_g1_median` (6,135, "Điểm mở dải phân cách Cổng số 1") | **Xoá hẳn** `ccl_g2_median`, `ccl_g1_median` (không tồn tại dải phân cách/điểm mở). `ccl_sw_far`, `ccl_sw_ntp`, `ntp_south` hiện là **node mồ côi** (không nằm trong `INTERNAL_EDGES`), z=136 không khớp tim đường; thay bằng node trên tim/làn thật nếu cần: `ccl_ntp_junction` (126.2,128.6), `ccl_front_g2` (77,~125.6), `ccl_front_g1` (-5,~120.9), `ccl_thd_junction` (-151.7,120.2) |
| 76–77 | `ccl_g1_curb` (-5,116), `ccl_g2_curb` (77,116) | Giữ ID (test cũ dùng), có thể giữ z=116 làm mép nam dải nhựa; không gọi là "làn" |
| 80–82 | `thd_south` (-132,-135), `thd_mid` (-126,-15), `thd_rear_entry` (-126,-101) | `thd_mid` (-126,-15) lệch **~26 m** so với tim Trần Hưng Đạo thật (x≈-152.4 tại z=-15); `thd_south` lệch ~10 m; `thd_rear_entry` lệch ~7 m. Sửa: `thd_mid` → (-151.5,-15); `thd_south` → (-126,-130) hoặc bỏ; `thd_rear_entry` → (-133,-101) (giao với An Dương Vương/internal service tại ~(-133,-101)); giữ `ring_nw` (-96,-101) |
| 86–89 | `hon_non_bo_s/w/e`, `hon_non_bo` | Giữ (vòng quanh hồ Hòn non bộ bán kính 6 m ở (-5,79.5)); có thể đổi chữ "vòng xuyến" → "vòng quanh Hòn non bộ"; không liên quan dải phân cách |
| 102, 118, 128, 140 | `spine_e2`(77,55), `ave2_e2`(77,31), `ave3_e2`(77,-11), `ave4_e2`(77,-49) | Khớp đường service thật x≈75.2 — có thể dời x=75.5 cho khớp OSM (không bắt buộc) |
| 314–317 | Doc: "obey real-world traffic lanes & median cuts on Đường Cù Chính Lan!" | **Viết lại**: "mô phỏng đường 2 chiều không dải phân cách, xe đi bên phải, rẽ trái/rẽ phải đúng chiều" |
| 324–342 | `gate_rear`: tuyến từ cầu đi `(-134,240)→(-130,142)→(-124,95)→(-126,-15)→(-126,-101)` | Đường này lệch khỏi Trần Hưng Đạo thật ~25 m và **cắt xuyên 2 nhà OSM** `596692954` (x -136.3..-123.8, z 70.6..77.8) & `596808806` (x -136.1..-117.7, z -7.2..-0.8). Sửa theo tim Trần Hưng Đạo thật: `(-146,240)→(-150,170)→(-151.7,120.2)→(-150.6,75.2)→(-152.9,-22.2)→(-147,-64)→(-137.8,-94)→(-132.6,-103.1)→(-133,-101)→ring_nw(-96,-101)` (hoặc đi An Dương Vương). Hướng `se_thd`: `(-152,-160)→(-152.9,-22.2)→(-147,-64)→(-137.8,-94)→(-132.6,-103.1)→(-133,-101)→ring_nw` |
| 344–357 | `ne_bridge` → Cổng 1: "triangular island → right-hand lane → smooth right turn"; path z=122 rồi (-13,120)→(-6,114)→(-5,105) | **Sai làn + sai chữ.** Xe từ Cầu Hữu Nghị đi về phía trung tâm (hướng +X = Tây Nam) phải đi **làn bờ sông/Tây Bắc (z≈127–129)**; BV nằm bên **trái**. Đường đi đúng: cầu → nút giao (-151.7,120.2) → rẽ trái vào CCL, vào làn z≈124–127 → (-112,123.5)→(-37,122.7)→(-13,123)→ giảm tốc, **rẽ trái qua làn ngược chiều** vào Cổng 1: …→(-9,121)→(-6,117)→(-5,105). Chữ: "Rẽ trái vào Cổng số 1 (nhường đường cho xe đi ngược chiều)" |
| 358–371 | `se_thd` → Cổng 1: "turn left onto CCL → right into Gate 1"; path z=122 | Sau khi rẽ trái từ Trần Hưng Đạo vào CCL hướng Tây Nam, xe ở làn z≈124–127, BV bên trái → vào cổng là **rẽ trái**, không phải rẽ phải. Path nên dùng z≈125–127 thay z=122 |
| 372–384 | `sw_ntp` → Cổng 1: "turn right onto CCL (outer lane) → median opening → turn left in"; path (124,-10)→(124,95)→(124,135)→(96,136)→(14,136)→(2,132)→(-4,121)→gate | Sai làn: từ NTP rẽ phải ra CCL hướng Đông Bắc (x giảm) thì đi **làn phía BV z≈121–125**, BV bên **phải**, vào cổng là **rẽ phải**, không có "median opening", không "rẽ trái". Path ngắn gọn: (126.2,128.6)→(123,125)→(112,123.5)→(96,122.6)→(77,122.5)→(48,120.5)→(19,118.8)→(2,117.5)→(-4,116.5)→curb. Lưu ý: path x=124 hiện cắt nhà OSM `597119477` (x 116.9..127.8, z 19.3..26.7); tim NTP thật là x≈130. |
| 385–395 | `sw_ccl` → Cổng 1: "outer lane → median cut → smooth left turn in!"; path z=136 | Từ trung tâm/Cầu Hòa Bình đi Đông Bắc, BV bên **phải** → vào cổng là **rẽ phải**, đi làn phía BV z≈117–123, không có median cut, không rẽ trái. Path nên bám tim OSM trừ offset ~3 m: (245,138)→(183,131)→(139,127)→(126,125.5)→(96,123)→(77,122.3)→(48,120.5)→(19,118.7)→(2,117.4)→(-4,116.5)→curb |
| 398–409 | `ne_bridge` → Cổng 2: path z=122 → gate | Xe từ cầu phải ở làn z≈127–129 rồi **rẽ trái** vào Cổng 2: …(-37,122.7)→(-11,123.8)→(19,125.3)→(48,126.2)→(68,127)→(74,126)→(77,120)→(77,116) |
| 410–422 | `se_thd` → Cổng 2: path z=122 | Tương tự: sau khi rẽ trái vào CCL phải ở làn z≈125–127, rồi rẽ trái vào Cổng 2 |
| 423–433 | `sw_ntp` → Cổng 2: path z=136 → (96,136)→(84,132)→(78,121)→gate | Phải đi làn phía BV z≈121–124, **rẽ phải** vào Cổng 2 ngay khi tới x≈84: (126.2,128.6)→(123,125)→(112,123.5)→(96,122.6)→(84,121.8)→(79,118)→(77,116) |
| 434–442 | `sw_ccl` → Cổng 2: "via median opening at Gate 2", path z=136 | Bỏ "median opening"; đi làn phía BV z≈122–123, **rẽ phải** vào Cổng 2: (245,138)→(183,131)→(139,127)→(126,125.3)→(96,123)→(84,122)→(79,118)→(77,116) |
| 448–454 | `inferEntrySideFromLatLng`: if x<-60 && z>60 → ne_bridge; x<-40 && z<=60 → se_thd; x>65 && z<95 → sw_ntp; else sw_ccl | **Sai với origin tuỳ chọn trên chính Cù Chính Lan/Trần Hưng Đạo:** điểm trên CCL trước BV (-11.2,120.6) → `sw_ccl` → route tự bơm vòng ảo qua (245,136): ext 529 m, tổng 581 m cho người đang đứng trước cổng; (-37.1,119.4) → sw_ccl 607 m; điểm ngay nút giao (-151.7,120.2) → `ne_bridge` → dặn "đi qua Cầu Hữu Nghị" dù đang ở nút giao; điểm Trần Hưng Đạo cạnh BV (-147.3,-63.9) → se_thd (đúng). Cần suy luận theo **hình chiếu lên tim đường + hướng di chuyển**, không theo bounding-box |
| 465–507 | `resolveGateForBlock` + doc | Xem §4. Auto-gate hiện dài hơn cổng tốt nhất 109/198 (foot), 93/198 (driving), 74/198 (bike). `foot` chỉ đo nội viện, bỏ qua quãng ngoài viện, nên B16/B12/KD/PKC1/B9 từ Cầu Hữu Nghị bị đẩy ra Cổng vành đai (838–852 m) thay vì Cổng 1 (646–770 m). `driving` các khối PKO/PKC2/PKK… vẫn → Cổng 1 (không có cổng nào auto ra gate2 khi lái ô tô) |
| 509–554 | `buildCombinedEntranceRoute`: `externalLocalFor3D = localApproachToGate` luôn dùng đường cong hard-code; OSRM chỉ thay `externalLatLngs` & khoảng cách | **3D ribbon không bao giờ theo OSRM**: kể cả khi có `osrmExternalLatLngs`, `local3DPath` vẫn là đường bịa. Nên: nếu có OSRM, chiếu các điểm OSRM vào local rồi nối vào cổng; hoặc ít nhất thay đường cong hard-code bằng tim OSM |
| 550–552 | Comment "median-cut geometry … without OSM dual-carriageway U-turn overshoot!" | Viết lại |
| 599–618 | ETA: ext 480 m/ph (ô tô), 380 (xe máy), 80 (đi bộ); int 180/160/75; `Math.ceil`, min 1 | Xem §6 |
| 620–695 | Câu chữ steps | Xem §5. Các chuỗi sai: 648 "đảo tam giác", 658 "đảo tam giác nhập làn", 666 "lên đảo tam giác, rẽ trái", 672 "qua điểm mở dải phân cách", 678 "qua điểm mở dải phân cách trước mặt tiền bệnh viện", 690 "Rẽ phải chuẩn làn", 691 "Rẽ trái qua điểm mở dải phân cách", 692 "Chuyển làn rẽ vào Cổng số 2" |
| 697–711 | Bước nội viện gộp `landmarkHops = internalNodes.slice(2).filter(label).slice(0,3)` | Với Cổng 1 → B3: bước "qua Trước vòng xuyến Hòn non bộ → Vòng trái Hòn non bộ → Sảnh chính Nhà B3" ổn; nhưng nhiều khối bước này dài 200–300 m chỉ 1 câu, không rẽ theo từng giao lộ; nên tách theo từng cạnh/giao lộ với `RoadGraphNode.label` |

### 2.2 `src/scene/HospitalScene3D.tsx` — những gì đang vẽ sai

| Dòng | Đang vẽ | Đề xuất |
|---|---|---|
| 838–851 | `cclRoad`: BoxGeometry(280, 0.14, **28**) tại z=**130** → mặt đường z 116–144; `cclSidewalkS` 5.8 m tại z=113 (110.1–115.9); `cclSidewalkN` 5.2 m tại z=146.4 (143.8–149.0). Tổng bề rộng ≈ 39 m | **Bỏ dải 28 m.** Vẽ Cù Chính Lan **2 chiều không dải phân cách**, rộng thật 14–18 m: cách ít rủi ro: `BoxGeometry(280, 0.14, 16)` tại z≈124 (z 116–132), một mặt nhựa liền; giữ vỉa hè nam z≈113 (hoặc thu còn 110.5–115.9), dời vỉa hè bắc ra z≈134.5 (5 m, 132–137). Cách chuẩn hơn: dùng chính polyline tim OSM `way 223145401` (đã có trong `REAL_SURROUNDING_ROADS`, id 223145401) tạo ribbon 14–16 m, không `continue` bỏ qua nó ở dòng 1925–1926 |
| 853–870 | **Dải phân cách giữa đường**: `medianSegments = [[-120,-16],[8,66],[88,122]]`; bê tông 2,1 m × cao 0,28 tại z=130 + thảm cỏ 1,3 m × 0,34; comment "WITH EXACT MEDIAN OPENINGS at Cổng 1 (-14..+8) & Cổng 2 (+68..+88)" | **Xoá toàn bộ block 853–870** (cùng `medianCurbMat`, `medianGrassMat`) |
| 872–881 | Vạch trắng đứt "lane dividers on both carriageways", `for lz of [123, 137]`, mỗi đoạn 6,5 × 0,32 m, bước 14 m | Thay bằng **một** đường tim đơn (vàng nét đứt hoặc trắng nét đứt, rộng ~0,15 m) chạy theo tim OSM (z≈121→126); nếu muốn rõ 2 chiều: thêm 2 nét liền mảnh sát mép (z≈117,5 & 131) — **không** vẽ 2 vạch chia làn song song như đường 4 làn |
| 883–915 | Chữ sơn mặt đường: "← HƯỚNG ĐI HÀ NỘI" (-76,**137**), "ĐƯỜNG CÙ CHÍNH LAN" (16,**137**), "HƯỚNG TT PHƯỜNG HÒA BÌNH →" (88,**137**), "CỔNG SỐ 1" (-5,118.5), "CỔNG SỐ 2" (77,118.5) | Dời nhãn hướng đi lên tim/làn phải phù hợp (Hà Nội ở nửa bắc, trung tâm ở nửa nam) hoặc bỏ chữ sơn lớn kiểu quảng cáo; giữ "ĐƯỜNG CÙ CHÍNH LAN"; cân nhắc biển tên đường trên cột thay chữ dưới lòng đường |
| 917–946 | Cầu Hữu Nghị vẽ tại x=-146, rộng 19 m, z 152.5–337.5; ramp 19×26 tại z=155; **một** vạch vàng 0,5 m (comment "Yellow double centerline") | Chấp nhận cho horizon 3D; nếu muốn đúng: cầu thật x≈-145…-154, dài tới z≈598; sửa comment hoặc vẽ 2 nét vàng đôi. *Cầu có `lanes=2`, `oneway=yes` — một chiều, không phải "đường đôi có dải phân cách"* |
| 948–951 | `rearSpur` 28×10 tại (-112,-101) → x -126…-98 | Giữ, nhưng cập nhật theo nút giao thật (-133,-101)/( -90.3,-104.5) nếu sửa node; thêm biển "CỔNG VÀNH ĐAI" |
| 964–976 | Apron 22×16 tại (-5,110) & (77,110); **vạch zebra** 7 sọc 1,1×4,2 tại z=111,5 ngay miệng cổng | Zebra đặt trên apron/ngã rẽ xe vào là không thực tế; nếu giữ thì chỉ nên là vạch qua đường cho **người đi bộ băng qua Cù Chính Lan** (đặt trên mặt đường, song song trục đường, tại x≈-5±4 hoặc lệch về phía vỉa hè) — hoặc bỏ hẳn. Không vẽ vạch sang đường trên lối xe vào |
| 978–992 | Sao đỏ 8,5×8,5 tại (-5,98.5) trong Cổng 1 | Giữ (trang trí, không phải dải phân cách). Có thể chuyển thành bồn hoa/đảo nhỏ nếu muốn |
| 1043–1060 | Vạch tim nét đứt cho các "đại lộ" nội viện z=80,31,-11,-49,-100 & x=-96,77 | Giữ được (đường nội bộ 2 chiều không dải phân cách); cân nhắc giảm còn các trục chính, tránh cảm giác "đường cao tốc trong viện" |
| 1089–1146 | `buildGateArch`: chỉ dựng cổng cho `gate1` (z=106.5, span 15.5, đỏ) và `gate2` (z=106.5, span 12.0, xanh). Subtitle: "CỔNG SỐ 1 · LỐI Ô TÔ KHÁCH HÀNG & CẤP CỨU 24/7", "LỐI XE MÁY KHÁCH HÀNG & KHU HÀNH CHÍNH A1" | **Thêm cổng vành đai** tại gần (-100,-101)/( -133,-101): cột + biển "CỔNG VÀNH ĐAI · TANG LỄ & KỸ THUẬT" (hiện 3D không có cổng/ký hiệu nào cho route `gate_rear`); thêm **barie** (cần chắn) tại 3 cổng: Cổng 1 cần 2 barie (làn vào/ra), Cổng 2 barie + lối xe máy, Cổng vành đai barie/khóa; thêm biển phụ "XE MÁY KHÁCH HÀNG → PKK" ở Cổng 2, "CẤP CỨU 24/7 → B4" ở Cổng 1 |
| 1148–1159 | Hàng rào mặt tiền z=106.5: đoạn [-104,-14],[4,70],[84,104] | Giữ; nếu thu hẹp đường vẫn ổn (hàng rào ở z=106.5, đường z 116–132 → vỉa hè 115.9–106.5 rộng ~9,4 m hơi quá; có thể thu khoảng lùi) |
| 1925–1926 | `if (road.name === 'Đường Cù Chính Lan') continue;` | Nếu dựng đường theo OSM thì bỏ skip (hoặc giữ skip nhưng thay dải 28 m bằng ribbon đúng tim) |
| 2077–2089 | Hàng cọ mặt tiền; **6 cây cọ trồng trên dải phân cách** tại z=130: x = -92,-64,-36,22,48,102 | **Xoá vòng lặp cọ giữa dải phân cách (2084–2089)**; dời cọ sang vỉa hè bắc mới (z≈134,5) hoặc chỉ giữ hàng mặt tiền z≈109,2 |
| 2061–2070 | 2 xe cấp cứu đỗ tại (-54,69) & (-64,73) sát B4 | Hợp lý (sân cấp cứu B4); có thể thêm lối ưu tiên riêng từ Cổng 1 vào B4 |
| 2319–2347, 2653–2678 | `guideVehicle`, ribbon bám `route.local3DPath`; `gateSplitIndex` | Khi sửa `local3DPath` theo làn thật, ribbon & xe sẽ tự đúng; nên giữ `gateSplitIndex` là chỉ số điểm chạm cổng (curb) |

### 2.3 `src/scene/textures.ts`

| Dòng | Nội dung | Đề xuất |
|---|---|---|
| 155–220 | `createGateArchTexture` — biển cổng ("BỆNH VIỆN ĐA KHOA TỈNH HÒA BÌNH — CỔNG SỐ 1 / CỔNG SỐ 2") | Giữ; thêm texture biển "CỔNG VÀNH ĐAI" và biển phụ (cấp cứu / xe máy / tang lễ) |
| 225–249 | `createRoadMarkingTexture` | Giữ |
| 251–293 | **`createGateTurnArrowsTexture`**: "Painted red turn-in arrows right at Cổng số 1 & Cổng số 2 … matching the official orange diagram!" — mũi tên đỏ cong trái "from Hướng Hà Nội -X" + cong phải "from Hướng Trung tâm TP +X" | **Hiện không được import ở đâu** (grep toàn repo chỉ có định nghĩa) → dead code. Nếu khôi phục: phải vẽ theo đúng luật VN trên đường 2 chiều không dải phân cách: từ Hà Nội vào là **mũi tên rẽ trái** (qua làn ngược chiều), từ trung tâm vào là **mũi tên rẽ phải**; và chỉ sơn trên làn tương ứng. Tốt nhất xoá hoặc thay bằng texture biển báo (P.1/P.2/“Cổng bệnh viện”) thay vì mũi tên đỏ dưới lòng đường |
| 385–430 | `createStarPlazaTexture` (sao đỏ trong Cổng 1) | Giữ |

### 2.4 Các tệp khác cũng đang nói sai (đề nghị lead giao việc; không thuộc quyền ghi task-12)

| Tệp:dòng | Nội dung sai | Sửa gợi ý |
|---|---|---|
| `src/utils/emergency.ts:96` | "Cổng số 1 là lối dành cho ô tô và xe cấp cứu, đi thẳng qua **điểm mở dải phân cách** trước mặt tiền bệnh viện." | "Cổng số 1 là lối ô tô và cấp cứu. Từ hướng Hà Nội/Cầu Hữu Nghị: qua nút giao có đèn, rẽ trái vào Cù Chính Lan rồi rẽ trái vào Cổng 1 (nhường xe ngược chiều). Từ hướng trung tâm/Cầu Hòa Bình: đi dọc Cù Chính Lan, rẽ phải vào Cổng 1." |
| `src/data/youtubeVideos.ts:548` | "Lối ô tô và xe cấp cứu **rẽ trực tiếp qua điểm mở dải phân cách** Đường Cù Chính Lan." | "Lối ô tô và xe cấp cứu rẽ vào Cổng số 1 ngay trên mặt tiền Đường Cù Chính Lan (đường hai chiều, không có dải phân cách)." |
| `src/data/hospitalData.ts:940,947,948` | `cau_huu_nghi`: subtitle "Qua Cầu Hữu Nghị → **Đảo tam giác** → Đường Cù Chính Lan"; waypoint comment "Ngã ba đảo tam giác…", "Nhập làn…" | "Qua Cầu Hữu Nghị → nút giao có đèn Cù Chính Lan – Trần Hưng Đạo → rẽ trái vào Cù Chính Lan"; nên thay waypoint bằng tim cầu/ngã tư thật |
| `src/data/hospitalData.ts:971,979` | `tran_hung_dao`: "Dọc Đường Trần Hưng Đạo → **Đảo tam giác** → Rẽ trái Cù Chính Lan"; waypoint "Đảo tam giác Cầu Hữu Nghị - Cù Chính Lan" | "Dọc Đường Trần Hưng Đạo → nút giao có đèn → rẽ trái vào Cù Chính Lan (hướng trung tâm) rồi rẽ trái vào cổng" |
| `src/components/EntranceRoutePanel.tsx:299` | Nút "Tự động **chuẩn làn**" | "Tự động chọn cổng theo phương tiện" |
| `src/components/EntranceRoutePanel.tsx:307,315` | "Cổng 1 · Ô tô/Cấp cứu"; "Cổng 2 · Xe máy KH" | Có thể giữ nhưng thêm "Cổng 2 · Xe máy KH & đi bộ"; hoặc "Cổng 1 · Ô tô & cấp cứu" |
| `src/components/EntranceRoutePanel.tsx:290` | Tiêu đề "Cổng vào (Mặt tiền Đường Cù Chính Lan)" | Cổng vành đai không nằm mặt tiền Cù Chính Lan → "Cổng vào (Cổng 1–2: mặt tiền Cù Chính Lan; Cổng vành đai: sau, từ Trần Hưng Đạo/An Dương Vương)" |
| `src/utils/patientJourney.ts:196–201, 314` | `resolveGate` bỏ qua `travelMode`, lấy `firstBlock.preferredGate` kể cả khi `gateId='auto'` | Truyền `travelMode` xuống `resolveGateForBlock(firstBlock,'auto',travelMode)` (sau khi sửa bảng cổng) |

---

## 3. Phân tích hệ thống cổng & bãi xe (mức độ chắc chắn)

Dữ liệu gốc: `HOSPITAL_GATES` (`hospitalData.ts:86–123`), `HOSPITAL_BLOCKS.preferredGate/dropOff` (33 khối), 3D fence/arch (`HospitalScene3D.tsx:1089–1159`).

| Cổng | Vị trí trong mã | Dấu hiệu trong dữ liệu | Kết luận thực tế | Chắc chắn |
|---|---|---|---|---|
| **Cổng số 1** | x=-5, z=105; arch z=106.5 rộng 15,5 m; khe hàng rào x∈[-14,4] (18 m); giữa BV (x -30,5..-15,5) và TH (x 6..22); nối vào `g1_inside`(-5,96) → Hòn non bộ (-5,79,5) → B3, B4, A2, A6, B8… | `gate1.name` "Cổng chính · Ô tô & Cấp cứu", `vehicleLabel` "Ô tô & Cấp cứu 24/7"; `BV` (Phòng Bảo vệ Cổng 1) "Trực 24/7 · Điều phối xe cấp cứu & kiểm soát ra vào Cổng số 1" (hospitalData:177–193); `emergency.ts` gate1→B4; `appointment.ts:283–286`: B4 → "Cổng số 1 → rẽ trái ngay vào Nhà B4"; 3D arch subtitle "LỐI Ô TÔ KHÁCH HÀNG & CẤP CỨU 24/7"; xe cấp cứu 3D đỗ tại B4 (sát Cổng 1) | **Cổng chính: ô tô khách, xe cấp cứu 24/7, xe công vụ; cũng là lối đi bộ chính vào A2/B3/B4.** Xe máy cũng có thể vào khi khối ưu tiên gate1 (A2/B8/B7/B9… theo dữ liệu). | **Cao** |
| **Cổng số 2** | x=77, z=105; arch rộng 12 m; khe hàng rào x∈[70,84] (14 m); thực tế nằm giữa **PKK** (x 27..69) và **PCCC/Ban BV CSSK** (x 87..101); nối `g2_inside`(77,83) → `ave1_e2`(56,80) trước PKK/A1 và `spine_e2`(77,55) dọc trục đông | `gate2.name` "Lối xe máy khách hàng & Khám bệnh", `vehicleLabel` "Xe máy & Khu A1/B6"; `PKK` "Nhà để xe máy khách hàng … cạnh Cổng số 2 … (vào từ Cổng số 2)" (hospitalData:215–231); `A1`, `CT`, `PKC2`, `PCCC`, `B5`, `B13`, `PKO`, `XLNT`, `B11` có `preferredGate='gate2'`; 3D arch xanh "LỐI XE MÁY KHÁCH HÀNG & KHU HÀNH CHÍNH A1" | **Cổng xe máy khách hàng (vào thẳng PKK) + lối đi bộ/khu A1–B6–PKC2 và các khối phía tây nam.** Xe máy CBNV vào PKC2 (gần Cổng 2) có thể qua đây. **Không có bằng chứng ô tô khách được vào Cổng 2.** | **Cao** cho xe máy khách + PKK; **Trung bình** cho đi bộ/xe máy CBNV; **Thấp–không xác minh** cho ô tô |
| **Cổng vành đai** (sau) | mã đặt (-96,-101), nối `thd_rear_entry`(-126,-101) → `ring_nw`(-96,-101); OSM thật: An Dương Vương chạy z≈-104…-107, internal service kết thúc (-90.3,-104.5); nút giao Trần Hưng Đạo–An Dương Vương quanh (-132.6,-103.1)/(-126.9,-113.8) | `gate_rear` "Phục vụ tang lễ & Kỹ thuật", `vehicleLabel` "Xe tang lễ & Hậu cần"; `ĐT` (Nhà Đại Thể) summary "kết nối riêng ra Đường vành đai sau", `floorDetails` "Lối xe riêng qua Đường vành đai phía sau"; `C14`, `TN`, `TB`, `GAS`, `TD`, `NXNT` preferred gate_rear; 3D: **không có arch/barie nào** | **Cổng dịch vụ/tang lễ/kỹ thuật ở phía sau, vào từ Trần Hưng Đạo – An Dương Vương.** Không dành cho khách khám bệnh. Xe tang lễ có lối riêng vào thẳng Nhà Đại Thể (không đi qua mặt tiền). | **Khá chắc** (dữ liệu nhất quán + OSM có đường service nối ra An Dương Vương); vị trí chính xác cổng chưa xác minh |

**Về `preferredGate`:** đây là nhãn **thiên về vị trí địa lý** (khối phía tây nam gần Cổng 2, khối phía sau gần vành đai), **không phải** phát biểu "cổng này chỉ cho phương tiện X". Bằng chứng: `PCCC` (khoa khám cán bộ, không phải bãi xe) và `A1` (hành chính) đều `gate2`; `PKO` (Nhà để xe ô tô) cũng `gate2`; ngược lại `B6` (khối lâm sàng lớn) lại `gate1`. Vì vậy không nên suy ra "PKO → Cổng 2 cho ô tô" chỉ từ `preferredGate`.

**Về PKO ("Nhà để xe ô tô & Khối PKO", x=48,z=-68, dropOff `ave4_e1` (48,-49), preferredGate `gate2`):**
- Dữ liệu khẳng định đây là nhà để xe ô tô (tầng 1 sảnh gửi xe, tầng 2 xe cán bộ & khách — hospitalData:665–683).
- Hiện `resolveGateForBlock('auto','driving')` → **gate1**, rồi đi xuyên campus: Cổng 1 → Hòn non bộ → `spine_e1` → `ave2_e1` → `ave2_e2` → `ave3_e2` → `ave4_e2` → `ave4_e1` (264 m nội viện) — vòng qua hông B5/phía đông. Nếu ô tô được phép vào Cổng 2 thì quãng sẽ là 195 m (Cổng 2 → `spine_e2` → `ave2_e2` → `ave3_e2` → `ave4_e2` → `ave4_e1`) gần hơn ~70 m.
- **Khuyến nghị:** giữ `driving → gate1` (an toàn theo nhãn "Cổng 2 = xe máy KH") **nhưng** ghi rõ trong ghi chú/UI: *"Ô tô gửi tại PKO: vào Cổng số 1, đi theo trục phía đông tới PKO (khoảng 260 m nội viện); nếu bệnh viện có điều tiết cho ô tô vào Cổng 2, hỏi bảo vệ tại cổng."* Đồng thời thêm test/ghi chú rằng `PKO pref=gate2` chỉ là gợi ý địa lý. **Không xác minh được** ô tô có được vào Cổng 2 hay không (không có nguồn chính thức/ảnh).
- Xe máy vào PKO hiện auto → gate2 (đúng).

**Về PKK:** x=48,z=98, rộng 42 m (x 27–69), dropOff (56,83) `ave1_e2`; Cổng 2 x=77 nằm **ngay sát góc đông PKK**; khách gửi xe đi Cổng 2 → `g2_inside`(77,83) → đi bộ ngược về tây ~21 m tới sảnh PKK (56,83). Hợp lý. Ghi chú: nếu thực tế cổng xe máy nằm trước PKK (x≈56–60) thì `g2_inside`/arch cần dời; OSM không có dữ liệu cổng → giữ x=77 theo sơ đồ.

**Về PCCC:** dropOff trùng `g2_inside` (77,83) — cách cổng 2 ~22 m về phía nam; ổn.

**Điểm dữ liệu đáng lưu ý khác (không thuộc dải phân cách nhưng ảnh hưởng chỉ dẫn):**
- `CT` (Căng tin, x=37,z=46, mặt trước z=51) có `dropOff: {x:37,z:32,nodeId:'ave2_e1'}` — điểm trả khách nằm **sau lưng** Căng tin, trước sảnh B6 (z≈20–31), không phải trước CT. Nên đổi `dropOff` về phía bắc CT (ví dụ (31,54) hoặc (45,54) trên trục `spine_e1`/`spine_e2` nối vào `corr_st_ct_top`) hoặc chấp nhận "lối vào CT từ phía B6".
- `BV` có `dropOff {x:-20,z:83}` nhưng `nodeId:'g1_inside'` là node (-5,96): code tự nối thêm 19,8 m từ (-5,96) → (-20,83); bước "Theo đường nội bộ…" sẽ gộp quãng này; ổn nhưng nên tách node `bv_front` (-20,83) cho minh bạch.
- `B9` `dropOff` ghi (x:-5,z:-50) node `ave4_c`(-5,-49) lệch 1 m → code không thêm đoạn (ngưỡng 1,5 m) → bước cuối "Đến sảnh đón B9" thực chất dừng ở trục avenue 4, cách sảnh B9 (z=-59,75) ~10 m về phía bắc. Tương tự nhiều khối khác `dropOff` cách sảnh vài mét. Chấp nhận được cho chỉ dẫn "tới sảnh đón".
- `patientJourney` dùng `resolveGate` riêng bỏ qua travelMode (xem §2.4).

---

## 4. Cách rẽ thực tế tại cổng từ 4 hướng (đường 2 chiều, không dải phân cách, giao thông tay phải)

Quy ước local: **+X = Tây Nam** (về trung tâm/Cầu Hòa Bình), **−X = Đông Bắc** (về Cầu Hữu Nghị/Hà Nội), **−Z = Đông Nam** (vào khuôn viện), **+Z = Tây Bắc** (bờ sông). Khuôn viên nằm phía **−Z** của đường ⇒:
- Xe đi **hướng Tây Nam (+X)** (từ Cầu Hữu Nghị/QL6): đi làn **+Z** (phía bờ sông, xa BV); **BV ở bên trái** → vào cổng là **rẽ trái**, cắt qua làn ngược chiều (làn −Z) đang có xe đi ra Hà Nội → phải giảm tốc, bật xi nhan trái, nhường đường.
- Xe đi **hướng Đông Bắc (−X)** (từ Cầu Hòa Bình/trung tâm/Nguyễn Tri Phương): đi làn **−Z** (phía BV); **BV ở bên phải** → vào cổng là **rẽ phải**, không cắt làn ngược chiều.

| Hướng tới | Đang ở đâu (local) | Đến Cổng 1 (xe ô tô/cấp cứu) | Đến Cổng 2 (xe máy/đi bộ) | Đến Cổng vành đai |
|---|---|---|---|---|
| **Cầu Hữu Nghị / QL6** (`ne_bridge`) | preset hiện tại (-119.8,421.8); thực tế trên cầu x≈-146, z 150–598 | Qua cầu (cầu 1 chiều, 2 làn) → nút giao **có đèn** (-151.7,120.2) → **rẽ trái** vào Cù Chính Lan, đi làn phía bờ sông (z≈124–127) ~135 m → giảm tốc, **rẽ trái** vào Cổng 1 (nhường xe ngược chiều) → Hòn non bộ, B3 thẳng; B4 rẽ trái. | Qua cầu → nút giao có đèn → rẽ trái vào CCL, làn bờ sông → đi ~220 m → **rẽ trái** vào Cổng 2 (PKK ngay bên phải sau cổng; A1/B6 đi tiếp). | Qua cầu → nút giao có đèn → rẽ trái vào CCL/chạy qua mặt tiền (~450 m) → đến ngã ba với Trần Hưng Đạo/An Dương Vương → rẽ phải vào Trần Hưng Đạo hướng nam, vòng qua góc tây nam (An Dương Vương → lối vào Đường vành đai gần (-133,-101)) → cổng dịch vụ phía sau. **Không đi qua Cổng 1/2.** (hoặc từ nút giao ban đầu đi thẳng Trần Hưng Đạo xuống An Dương Vương nếu được phép rẽ phải tại nút giao — cần khảo sát biển báo) |
| **Cầu Hòa Bình / trung tâm TP** (`sw_ccl`) | preset (1182.5,642); đường dẫn (245,138)→… | Đi dọc Cù Chính Lan hướng Đông Bắc, làn phía BV (z≈117–123). Qua ngã ba Nguyễn Tri Phương (x≈126) → **Cổng 2 ở bên phải trước** → tiếp tục ~80 m → **rẽ phải** vào Cổng 1 (xi nhan phải từ trước cổng ~20 m). | Từ Cầu Hòa Bình đi Đông Bắc, làn phía BV → qua ngã ba NTP → **rẽ phải** vào Cổng 2 (biển "XE MÁY KHÁCH HÀNG → PKK"). | Đi quá mặt tiền BV ~? tới ngã ba Trần Hưng Đạo rồi rẽ phải vào Trần Hưng Đạo hướng nam → An Dương Vương → cổng sau. Hoặc nếu muốn tránh mặt tiền: hỏi đường vòng qua Trần Hưng Đạo/An Dương Vương. |
| **Trần Hưng Đạo** (`se_thd`) | preset hiện tại (71.7,-264.6) **không nằm trên đường thật** (Trần Hưng Đạo 2 chiều thật x≈-152 tại z∈[-22..75], nối xuống (−137.8,−94)→(−132.6,−103.1)); cần đặt lại preset về ví dụ local (-152.9,-22.2) hoặc (-147,-64) | Đi dọc Trần Hưng Đạo 2 chiều lên bắc (z tăng) → tới nút giao **có đèn** (-151.7,120.2) → **rẽ trái** vào Cù Chính Lan hướng Tây Nam, vào làn bờ sông (z≈124–127) → ~135 m → giảm tốc, **rẽ trái** vào Cổng 1 (nhường xe ngược chiều). *Lưu ý cặp nhánh một chiều quanh nút giao:* chiều lên cầu Hữu Nghị đi qua 988920798/988862001, chiều từ cầu về đi 988920797/988862000 — từ Trần Hưng Đạo muốn rẽ trái vào CCL hướng Tây Nam cần đi theo nhánh/phân luồng tại nút (biển báo thực tế chưa xác minh). | Tương tự: lên nút giao có đèn → rẽ trái vào CCL làn bờ sông → ~220 m → **rẽ trái** vào Cổng 2. | Đi dọc Trần Hưng Đạo 2 chiều lên bắc → rẽ trái vào An Dương Vương (z≈-104…-108, hướng đông) → tới lối vào đường service tại (-90.3,-104.5) → cổng vành đai/khu tang lễ. (Hiện code dùng "thd_rear_entry (-126,-101)" không nằm trên đường thật; cần sửa.) |
| **Nguyễn Tri Phương** (`sw_ntp`) | preset (173.6,-76.5) — lệch tim NTP (x≈130) ~44 m; thực tế NTP x≈126–131 | Đi dọc NTP ra bắc → tại ngã ba với CCL (**126.2,128.6**) **rẽ phải** vào Cù Chính Lan hướng Đông Bắc (làn phía BV z≈122–125) → đi ~110 m, **Cổng 2 bên phải trước** → tiếp tục ~80 m → **rẽ phải** vào Cổng 1. | Ra ngã ba NTP–CCL → rẽ phải, đi ~45–50 m → **rẽ phải** ngay vào Cổng 2 (PKK). | Ra ngã ba NTP–CCL → rẽ phải đi dọc mặt tiền (~150 m tới Cổng 1, ~240 m tới ngã ba Trần Hưng Đạo) → rẽ phải xuống Trần Hưng Đạo/An Dương Vương → cổng sau. Hoặc đi NTP → An Dương Vương (NTP nối An Dương Vương tại (128.8,-108.1)) → rẽ phải vào An Dương Vương về phía tây → lối vào service (-90.3,-104.5) → cổng sau. **Đây có thể là đường vòng ngắn nhất cho Cổng vành đai từ Nguyễn Tri Phương/trung tâm** — cần xác minh hiện trạng An Dương Vương có thông xe ô tô không (OSM: residential, asphalt). |

> **Lưu ý về "đảo tam giác":** chỉ nên gọi nút giao Cầu Hữu Nghị là **"nút giao Cù Chính Lan – Trần Hưng Đạo – Cầu Hữu Nghị (có đèn tín hiệu)"**. Nếu muốn giữ hình ảnh đảo phân luồng trong 3D thì vẽ như tiểu đảo tại nút giao (không phải dải phân cách dọc đường), và không đưa "đảo tam giác" vào câu chỉ dẫn bắt buộc.

### 4.1 Câu chỉ dẫn đề xuất (thay `steps` trong `buildCombinedEntranceRoute`, dòng 635–717)

Gợi ý theo `entrySide` × `gateId` (dùng `origin.name` như hiện tại):

- **ne_bridge → gate1**: `Xuất phát từ ${name}, qua Cầu Hữu Nghị (cầu một chiều) tới nút giao có đèn với Đường Trần Hưng Đạo, rẽ trái vào Đường Cù Chính Lan (hướng trung tâm TP) và đi làn phía bờ sông.` → gate: `Đi khoảng 140 m, giảm tốc và rẽ trái vào Cổng số 1 (Lối ô tô & Cấp cứu) — nhường đường cho xe đi ngược chiều; đi thẳng tới vòng quanh Hòn non bộ.`
- **sw_ccl → gate1**: `Từ ${name}, đi dọc Đường Cù Chính Lan hướng Đông Bắc (về phía Cầu Hữu Nghị), đi làn sát phía bệnh viện; qua ngã ba Nguyễn Tri Phương.` → gate: `Đi thêm khoảng 80 m sau Cổng số 2, bật xi nhan phải và rẽ phải vào Cổng số 1 (Lối ô tô & Cấp cứu), tiến vào khu Hòn non bộ.` (Không nhắc "điểm mở dải phân cách".)
- **se_thd → gate1**: `Từ ${name}, đi dọc Đường Trần Hưng Đạo (đường hai chiều) lên phía bắc tới nút giao có đèn với Đường Cù Chính Lan, rẽ trái vào Cù Chính Lan hướng trung tâm TP và đi làn phía bờ sông.` → gate: `Đi khoảng 140 m, giảm tốc và rẽ trái vào Cổng số 1 (Lối ô tô & Cấp cứu) — nhường đường cho xe đi ngược chiều; đi thẳng tới vòng quanh Hòn non bộ.`
- **sw_ntp → gate1**: `Từ ${name}, đi dọc Đường Nguyễn Tri Phương ra ngã ba với Đường Cù Chính Lan, rẽ phải vào Cù Chính Lan hướng về Cầu Hữu Nghị, đi làn sát phía bệnh viện; qua Cổng số 2.` → gate: `Đi thêm khoảng 80 m, bật xi nhan phải và rẽ phải vào Cổng số 1 (Lối ô tô & Cấp cứu), tiến vào khu Hòn non bộ.`
- **gate2** (mọi hướng): bước gate tương ứng: ne_bridge `…giảm tốc, bật xi nhan trái và rẽ trái vào Cổng số 2 (Lối xe máy khách hàng – Nhà để xe PKK); gửi xe tại PKK, đi bộ theo lối có mái vào khu A1/B6.`; sw_ccl/sw_ntp `…bật xi nhan phải và rẽ phải vào Cổng số 2 (Lối xe máy khách hàng – Nhà để xe PKK).`; se_thd `…giảm tốc, rẽ trái vào Cổng số 2 — nhường xe ngược chiều.`
- **gate_rear**: giữ ý "vòng qua Trần Hưng Đạo – An Dương Vương vào Đường vành đai phía sau, bỏ qua Cổng 1/2", nhưng bỏ "đảo tam giác": ne_bridge `…qua Cầu Hữu Nghị tới nút giao có đèn, rẽ trái vào Cù Chính Lan, đi dọc mặt tiền bệnh viện rồi rẽ phải vào Trần Hưng Đạo/An Dương Vương để vào Đường vành đai phía sau (bỏ qua Cổng 1 và Cổng 2)`; sw_ccl `…đi dọc Cù Chính Lan qua mặt tiền bệnh viện rồi vòng qua Trần Hưng Đạo – An Dương Vương…`; sw_ntp `…từ Nguyễn Tri Phương có thể theo An Dương Vương về phía tây hoặc ra Cù Chính Lan rồi vòng qua Trần Hưng Đạo – An Dương Vương…`; se_thd `Đi dọc Đường Trần Hưng Đạo, rẽ trái vào An Dương Vương/Đường vành đai phục vụ tang lễ tới cổng sau (khu Nhà Đại Thể & kỹ thuật)`. Bước gate_rear: `Rẽ vào Cổng Đường vành đai phía sau (khu Nhà Đại Thể & kỹ thuật), xuất trình với bảo vệ; không chạy tiếp ra mặt tiền.`
- Lưu ý giữ tương thích test: `campusRouting.geometry.test.ts:320–361` yêu cầu tuyến `gate_rear` từ hướng không phải `se_thd` có bước 1 nhắc "Trần Hưng Đạo" và "An Dương Vương" (cụ thể regex — cần đọc lại test trước khi sửa), bước 2 không nhắc "Cù Chính Lan". Các câu trên vẫn thoả nếu giữ đủ hai địa danh ở bước 1 và bước 2 chỉ nói "Cổng Đường vành đai…".

---

## 5. Lưu thông nội viện & bãi xe

### 5.1 Hiện trạng mô hình trong app

- Mạng `ROAD_NODES` 58 node / `INTERNAL_EDGES` 54 cạnh; **13 node mồ côi** (không cạnh nào dùng): toàn bộ nhóm node đường phố `ccl_ne_far`, `bridge_exit`, `triangle_ne`, `ccl_ne_in`, `ccl_g1_from_ne`, `ccl_sw_far`, `ccl_sw_ntp`, `ntp_south`, `ccl_g2_median`, `ccl_g2_from_ne`, `ccl_g1_median`, `thd_south`, `thd_mid` (dòng 63–82). Chúng chỉ để làm nhãn/bản đồ khái niệm; nên dọn hoặc chuyển thành hằng số `CCL_LANES`/`STREET_NODES` riêng.
- Các "đại lộ" nội viện: `ave1..ave4` (z=80,31,-11,-49), `ring` z=-100, dọc `spine_w1`(-34), `spine_w2`(-96), `spine_e1`(32), `spine_e2`(77), `plaza_mid`, `corr_*` (hành lang tránh CT, B5, XLNT). Hình học đã được test chống cắt 33 khối; nhưng là mô hình lý tưởng hóa.
- Ô tô hiện đi được mọi nơi trong mạng (trừ khi tự chọn cổng); xe máy cũng vậy; không có phân biệt cạnh theo phương tiện, không có barie/cổng bảo vệ trong graph, không có lối đi bộ riêng (foot dùng chung graph ô tô).

### 5.2 Đề xuất mô hình thực tế hơn

**(a) Trục nội viện chính thức theo OSM `590433633` (service, ~5,5 m):** vòng 3 cạnh `x≈75` (Đông) – `z≈87` (trước) – `x≈-89` (Tây), nối ra An Dương Vương tại `(-90.3,-104.5)`. Có thể thêm các node sau vào `ROAD_NODES` (hoặc dời node hiện có):
- `svc_e_front` (75.3, 89.2) — đầu bắc trục Đông, ngay sau PKK/Cổng 2 (sát `g2_inside` (77,83), cách ~6,5 m)
- `svc_e_mid` (75.2, 17) — cạnh PKC2 / B6 / A1
- `svc_e_south` (75.2, -47) — gần PKO/XLNT
- `svc_e_rear` (75.1, -107.2) — góc sau-đông (nối An Dương Vương)
- `svc_front_mid` (-10.9, 87.3); `svc_front_w` (-87.5, 85.6) — trục trước sau dãy PKK/A1/TH/BV/HM/A6 (trùng gần `ave1_w1`(-34,80)/`ave1_e1`(24,80): có thể dùng `z=87` hoặc giữ ave1 z=80 cho 3D)
- `svc_w_mid` (-89.4, -44.6); `svc_w_rear` (-90.3, -104.5) — trục Tây, góc sau-tây nối An Dương Vương (thay `ring_nw` (-96,-101)/`thd_rear_entry` (-126,-101)?)
- Ghi chú: `ring_*` z=-100 hiện tại gần An Dương Vương thật (z≈-104…-107); có thể dời `ring` xuống z=-104 hoặc giữ làm "đường vành đai nội bộ" song song An Dương Vương. Cần kiểm tra lại va chạm footprint 33 khối (ĐT z -70.5..-61.5, C14 z -80.75..-73.25, TN/TB/GAS/TD z -92.75..-83.25, NXNT z -93..-85, PKO z -76..-60, XLNT z -80..-68, B11 z -80..-56): z=-104 nằm dưới tất cả, an toàn; nhưng `thd_rear_entry` → `ring_nw` phải nối đúng.

**(b) Cổng & barie trong graph:**
- Thêm node `g1_booth` (Phòng Bảo vệ, (-23,98)? hiện BV dropOff (-20,83)) và cạnh `ccl_g1_curb` → `g1_inside` (đã có) coi là "qua barie Cổng 1"; tương tự `g2_inside` là "qua barie Cổng 2"; thêm node `g_rear_booth` tại (-100,-101) hoặc (-92,-103) giữa `thd_rear_entry`/`ring_nw`.
- Gắn thuộc tính cạnh `allowedModes` / `gateKind`: cổng 1 `['car','bike','foot','emergency']`, cổng 2 `['bike','foot']` (car: `'staff-only'` chưa xác minh → không auto), cổng vành đai `['service','funeral','foot']`. Với graph hiện tại chỉ cần thêm bảng `GATE_ACCESS` trong `hospitalData.ts`/`campusRouting.ts`; nếu muốn đơn giản: giữ nguyên `resolveGateForBlock` ma trận như đề xuất §6.
- Thêm lối vào bãi xe:
  - **PKK**: `g2_inside` (77,83) → cạnh ngắn `pkk_entry` (69,85) hoặc trực tiếp `ave1_e2` (56,80) như hiện tại; thêm node `pkk_gate` (69,84) đặt barie soát vé xe máy; đường đi bộ có mái `g2_inside → pkk_gate → pkk_lobby (56,84) → ave1_e2 (56,80) → A1 (`ave1_e2`), TH (`ave1_e1` 24,80), B3 qua Hòn non bộ.
  - **PKC1** (xe máy CBNV, x=-46,z=-1, sau B8): lối vào từ `ave3_w1` (-46,-11) — hiện dropOff đúng; nên thêm node `pkc1_gate` (-46,-5) với barie; đường vào từ Cổng 1: `g1_inside → ave1_w1 → spine_w1 → ave2_w1 → ave3_w1 → pkc1_gate`, hoặc trục Tây `spine_w2→ave2_w2→ave3_w2→ave3_w1`.
  - **PKC2** (xe máy CBNV, x=92,z=28, dọc trục đông): cổng vào từ `spine_e2` (77,55)→(77,31) `ave2_e2`; thêm node `pkc2_gate` (85,31) & `pkc2_mid` (85,28)? dropOff hiện `ave2_e2` (77,32) ổn.
  - **PKO** (ô tô, x=48,z=-68): lối vào `ave4_e1` (48,-49) hiện tại là trước mặt bắc PKO; nên thêm `pko_gate` (48,-58) barie + đường vào `pko_ramp` (48,-60) nếu muốn thể hiện dốc lên tầng; ô tô từ Cổng 1 theo trục đông: Hòn non bộ → `ave1_e1` → `corr_st_ct_top` → `spine_e1` → `corr_st_ct_n` → `corr_st_ct_s` → `ave2_e1` → `ave2_e2` → `ave3_e2` → `ave4_e2` → `ave4_e1` → `pko_gate`; từ Cổng 2 (nếu được phép): `g2_inside → spine_e2 → ave2_e2 → ave3_e2 → ave4_e2 → ave4_e1 → pko_gate`.
  - **Bãi cấp cứu B4 / đón trả khách**: thêm node `b4_er_bay` (-50,72)? và cạnh `hon_non_bo_w` (-14,80) → `b4_er_bay` (-48,75)? Hiện `spine_w1`(-34,55) dropOff B4; đường từ Cổng 1: `g1_inside → hon_non_bo_s → hon_non_bo_w → ave1_w1 (-34,80) → spine_w1 (-34,55)` = 85 m (Cổng 1 → B4). Có thể thêm nhánh ưu tiên `hon_non_bo_w → b4_er_bay (-48,74) → b4_er_door (-48,62)` để xe cấp cứu rẽ trái ngay sau cổng vào thẳng sảnh cấp cứu B4 thay vì vòng qua Hòn non bộ rồi xuống `spine_w1`; nhưng phải kiểm tra footprint A2 (x -86..-42, z 61.7..70.7) & B4 (x -86..-42, z 48.75..59.25): khoảng hở A2–B4 chỉ z 59.25–61.7 (2,45 m) → không có đường giữa A2/B4. Lối vào B4 thực tế là từ phía đông (trục `spine_w1` x=-34) hoặc từ sân trước B4 (z 61.7–59.25? không). Vậy giữ `spine_w1` là hợp lý; có thể thêm node `b4_forecourt` (-34,62.5)? nằm giữa B4 (z max 59.25) và A2 (z min 61.7)? (-34,61) sát khe 2,45 m — không nên. Giữ nguyên, nhưng sửa câu chữ: "Từ Cổng 1 đi thẳng qua vòng quanh Hòn non bộ, rẽ phải ra trục trước B3 rồi rẽ trái vào trục giữa B4–B3 tới sảnh cấp cứu B4" — kiểm tra hướng: từ Hòn non bộ `hon_non_bo_w` (-14,80) → `ave1_w1` (-34,80): đang đi hướng −X (Đông Bắc? wait -X = NE) hmm từ (-14,80) tới (-34,80): x giảm = đi về phía Đông Bắc (ra Hà Nội), B4 ở bên trái (z 54 < 80). Vậy rẽ trái vào `spine_w1` (-34,55) — đúng với câu "rẽ trái ngay sau cổng" (emergency.ts:101). OK.
  - **Nhà tang lễ ĐT**: hiện `dropOff` (x=-72,z=-50, node `ave4_w2` (-96,-49)) — xe từ Cổng vành đai đi `ring_nw` (-96,-101) → `ave4_w2` (-96,-49) → thêm đoạn 22 m tới (-72,-50) trước ĐT. Hợp lý; có thể thêm cạnh `ring_nw → dt_forecourt (-84,-70) → dt_door (-72,-61)` để vào thẳng sảnh tang lễ từ đường vành đai mà không vòng lên ave4; kiểm tra footprint ĐT (x -86..-58, z -70.5..-61.5) & C14 (x -79..-65, z -80.75..-73.25): lối từ phía đông ĐT (x=-86..-84) dọc z=-70..-61 an toàn; nối `ring_w1` (-56,-100)? Hmm ring_nw (-96,-101) → (-80,-78)? C14 x -79..-65, z -80.75..-73.25; x=-84 nằm giữa tường tây C14 (-79) và biên? (-84 < -79) hở 5 m; ĐT x min -86. Vậy đường x≈-84 từ z=-101 lên z=-66 nằm giữa ĐT/C14 (x≥-86/-79) và ... bên trái x=-84 < -86? Wait ĐT x from -86 to -58; x=-84 is INSIDE ĐT x-range; dọc z=-66..-70.5 would be inside ĐT! So x=-84 not safe beside ĐT. Use x=-90 (west of both ĐT xmin -86 and C14 xmin -79): path `ring_nw`(-96,-101) → `dt_west`(-90,-88) → `dt_west_n`(-90,-66) → `dt_front`(-76,-58)? DT front is z=-61.5 (north side) facing ave4 at z=-49; so from west side x=-90 up to z=-58 then east to (-78,-58) then dropOff (-72,-50) existing. Could simply keep existing via ave4_w2. Not essential; suggest as optional.

**(c) Lối đi bộ:** thêm "foot shortcuts" cho người đi bộ (không bắt buộc đi vòng đường ô tô):
- Cổng 1 → B3: `g1_inside` (-5,96) → `hon_non_bo_s` (-5,88) → vòng Hòn non bộ → `hon_non_bo` (-5,72) (52 m). Hiện foot auto B3 = gate1 OK.
- Cổng 2 → PKK/A1: `g2_inside` (77,83) → `ave1_e2` (56,80) → A1 sảnh (56,75) 21 m; → TH (24,80) 53 m; → B3 qua `ave1_e1` (24,80) → `hon_non_bo_e` (4,80) → `hon_non_bo` (-5,72): 33+52=85 m từ Cổng 2 tới B3? Actually Cổng 2 → g2_inside 33? no: Cổng 2 (77,105) → g2_inside (77,83) = 22 m (wait earlier GATE len printed 33 m for gate2: from ccl_g2_curb (77,116) → g2_inside (77,83) = 33 m; internalLocal includes curb→inside; units confusion: ccl_g2_curb z=116 is on road edge outside the "fence" z=106.5; gate arch z=106.5; inside node at z=83. So gate apron = 33 m includes crossing the sidewalk/apron; the arch is midway. For foot from gate2 curb to B3 measured 118/119 m. Fine.)
- Foot auto should compare **total** = external distance to gate (walking along Cù Chính Lan sidewalks) + internal route. With current bug, it only compares internal; fixing that gives: from Cầu Hữu Nghị, gate1 for all front/central blocks; gate2 only where genuinely closer (A1? PKK? PKC2?); gate_rear almost never for pedestrians from frontage. Only from Trần Hưng Đạo/An Dương Vương should gate_rear be considered for rear blocks. Recommend: `foot` auto: evaluate total `externalToGate(gate)` (distance from origin to gate curb along foot path — approximate by haversine/direct along street or reuse external approach for foot with foot speed) + internal; choose minimum with tie → gate1; **never auto-route pedestrians through gate_rear unless origin is `se_thd` or block is a rear block (`preferredGate==='gate_rear'`)**. Or simpler rule matching real life: foot auto = gate2 for blocks in west-south cluster (`preferredGate==='gate2'` and block ≠ rear) else gate1; rear blocks −> gate1 (walk through campus) or gate_rear only from se_thd. But letting the algorithm compare totals is cleaner.

**(d) Cổng dịch vụ/vành đai:** cho phép `gate_rear` chỉ với `driving` tới khối `preferredGate==='gate_rear'` (như hiện tại) — giữ. Với `bike`, các khối rear hiện auto → gate1 (đi xuyên viện); thực tế xe máy CBNV vào khu kỹ thuật phía sau có thể đi Cổng 2 → trục đông → vành đai; chưa xác minh. Với `foot` tới khối rear từ hướng se_thd → gate_rear; từ hướng khác → cân nhắc tổng quãng.

---

## 6. Đề xuất sửa `campusRouting.ts` (cụ thể)

### 6.1 Hằng số & node/cạnh

```ts
// Cù Chính Lan: đường 2 chiều KHÔNG dải phân cách (OSM way 223145401; không lanes/width/oneway/dual_carriageway).
// Hình học 3D đề xuất: dải nhựa 16 m, mép nam z=116 (khớp ccl_g1_curb/ccl_g2_curb), mép bắc z=132, tim z=124.
// Làn theo luật VN (tay phải):
//  - CCL_LANE_NE (z≈119..121): làn phía bệnh viện (Đông Nam), xe đi hướng Đông Bắc (về Cầu Hữu Nghị/Hà Nội) — dùng cho xe từ trung tâm/Cầu Hòa Bình/NTP.
//  - CCL_LANE_SW (z≈127..129): làn phía bờ sông (Tây Bắc), xe đi hướng Tây Nam (về trung tâm) — dùng cho xe từ Cầu Hữu Nghị/Trần Hưng Đạo.
```

- **Xoá node**: `ccl_ne_far`, `triangle_ne`, `ccl_ne_in`, `ccl_g1_from_ne`, `ccl_sw_far`, `ccl_sw_ntp`, `ntp_south`, `ccl_g2_median`, `ccl_g2_from_ne`, `ccl_g1_median`, `thd_south` (hoặc thay bằng bộ node đường phố mới dưới đây).
- **Thêm/đổi node giao thông ngoài viện** (có thể tách thành `STREET_NODES` riêng, không cần nằm trong `ROAD_NODES` nội viện):
  - `ccl_thd_junction` (-151.7, 120.2) — nút giao có đèn với Cầu Hữu Nghị/Trần Hưng Đạo
  - `ccl_g1_front` (-5, 121.0) — tim đường trước Cổng 1; `g1_far_lane` (-5, 123.5) & `g1_near_lane` (-5, 117.5) nếu cần
  - `ccl_g2_front` (77, 125.6) — tim đường trước Cổng 2
  - `ccl_ntp_junction` (126.2, 128.6) — ngã ba NTP–CCL
  - `bridge_south` (-145, 132) / `bridge_mid` (-146, 245) — tim cầu thật
  - `thd_at_bv` (-151.5, -15), `thd_an_duong` (-140, -97), `adv_service` (-90.3, -104.5) — Trần Hưng Đạo/An Dương Vương/lối vào service
- **Cạnh nội viện thêm** (giữ nguyên 54 cạnh cũ để test hiện tại xanh; thêm dần):
  - OSM service: `g2_inside` (77,83) → `svc_e_front` (75.3,89.2)? (hoặc `g2_inside` ↔ `svc_e_front` 6.5 m); `svc_e_front → svc_e_mid (75.2,17) → svc_e_south (75.2,-47) → svc_e_rear (75.1,-107.2)`; `svc_e_front → svc_front_mid (-10.9,87.3) → svc_front_w (-87.5,85.6) → svc_w_mid (-89.4,-44.6) → svc_w_rear (-90.3,-104.5)`; nối `svc_e_rear`/`svc_w_rear` với `ring_*`/`adv_service`. Phải kiểm tra cạnh `svc_front_mid→svc_front_w` (z≈86–87) có cắt khối nào không: các khối frontage z≥91, hàng 1 z≤70.7, an toàn; `svc_e_*` x≈75.2: PKC2 x 87..97, PKO x 29..67, B11 x 88..100, PCCC x 87..101, PKK x 27..69 — x=75.2 nằm trong khoảng trống 69..87 (trừ A1 x 45..69, B6 x 14..62, B13 x 80..98? B13 x 89±9 = 80..98 at z -32.5..-19.5; x=75.2 < 80 an toàn). `svc_w_*` x≈-89: B12 x -87..-71 (x=-89 < -87, cách 2 m), C14 x -79..-65, ĐT x -86..-58, B8 x -71..-21 → x=-89 an toàn nhưng cách B12 2 m → dùng x=-90.5 cho thoáng. `svc_w_rear` (-90.3,-104.5) nối `ring_nw` (-96,-101) ~7 m hoặc thay `ring_nw` bằng node này. `svc_front_*` z≈86–87 cách hàng frontage z min 91 (PCCC) / 93.25 ≥ 4 m; cách hàng 1 z max 70.7 (A2) ≥ 15 m → an toàn.
  - Barie/lối vào bãi: `pkk_gate` (69,84)? `pkc1_gate` (-46,-5), `pkc2_gate` (84,31), `pko_gate` (48,-58); cạnh tương ứng vào `ave1_e2`/`ave3_w1`/`ave2_e2`/`ave4_e1`.
  - `dt_gate` (-84,-101)? hoặc `dt_forecourt` (-72,-58) trên trục `ave4_w2→…` (chỉ thêm nếu cần).
  - Nếu muốn giữ test cũ về reachability (`campus.test.ts:104–117`: mọi khối phải reachable từ `ccl_g1_curb` và `ccl_g2_curb`), các cạnh mới chỉ thêm, không xoá cạnh cũ → xanh.

### 6.2 Viết lại `buildLocalStreetApproachToGate`

Thay toàn bộ thân hàm (318–443) bằng bảng path theo `entrySide` × `gateId` dùng toạ độ làn thật ở trên. Ví dụ các mảng đầy đủ (local m):

```ts
// Làn phía bờ sông (Tây Bắc, z≈127) — xe đi hướng Tây Nam (+X): từ Cầu Hữu Nghị / Trần Hưng Đạo
const SW_LANE_FROM_JUNCTION = [
  { x: -151.7, z: 120.2 }, // nút giao có đèn
  { x: -143, z: 124.5 }, { x: -128, z: 125.5 }, { x: -112, z: 125.0 },
  { x: -37.1, z: 124.2 }, { x: -11.2, z: 125.2 },
];
// Từ Cầu Hữu Nghị: qua cầu -> nút giao -> rẽ trái -> làn SW
// gate1: ...(-11.2,125.2) -> (-7.5,123.5) -> (-5.5,119) -> (-5,116) -> (-5,105)
// gate2: ...(-11.2,125.2) -> (19.1,126.3) -> (48,127.0) -> (68,127.2) -> (75,123.5) -> (77,119) -> (77,116) -> (77,105)
```

```ts
// Làn phía bệnh viện (Đông Nam, z≈120→122) — xe đi hướng Đông Bắc (−X): từ Cầu Hòa Bình / trung tâm / Nguyễn Tri Phương
const NE_LANE_FROM_SW = [
  { x: 245, z: 138.5 }, { x: 183.3, z: 131.0 }, { x: 139.3, z: 127.0 },
  { x: 126.2, z: 125.3 }, { x: 96, z: 123.0 }, { x: 77, z: 122.3 },
  { x: 48, z: 120.6 }, { x: 19.1, z: 118.8 }, { x: -8, z: 117.8 },
];
// sw_ccl gate1: ...(-8,117.8) -> (-5,116.5) -> (-5,116) -> (-5,105)
// sw_ccl gate2: ...(96,123.0) -> (84,122.0) -> (79.5,118.5) -> (77,116) -> (77,105)
// sw_ntp gate1: (126.2,128.6) -> (123,125.3) -> (112,123.6) -> (96,123.0) -> ... như trên
// sw_ntp gate2: (126.2,128.6) -> (123,125.3) -> (112,123.6) -> (96,123.0) -> (84,122.0) -> (79.5,118.5) -> (77,116) -> (77,105)
```

```ts
// Từ Trần Hưng Đạo (se_thd):
// gate1/gate2: dọc tim THĐ 2 chiều lên bắc -> nút giao (-151.7,120.2) -> rẽ trái vào làn SW (z≈124–127) -> như SW_LANE_FROM_JUNCTION
// gate_rear: (-152.9,-22.2) -> (-147.3,-63.9) -> (-137.8,-94) -> (-132.6,-103.1) -> (-133,-101) -> ring_nw (-96,-101) ... (hoặc qua An Dương Vương/adv_service (-90.3,-104.5))
```

- `gate_rear` từ hướng khác: bám tim Trần Hưng Đạo thật (x≈-151, z từ 120 xuống -103) rồi An Dương Vương → `ring_nw`; tuyệt đối không dùng x=-124/-126 nữa.
- Có thể tính làn bằng offset pháp tuyến từ tim OSM (`CCL_CENTERLINE` mảng ~8 điểm) thay vì hard-code; nếu muốn nhanh, dùng các mảng trên.
- **Quan trọng:** khi `osrmExternalLatLngs` có mặt, nên dùng chính các điểm OSRM (chiếu sang local) cho phần `externalLocalFor3D` thay vì mảng hard-code, để 3D khớp đường thật; chỉ fallback mảng trên khi không có OSRM.

### 6.3 Sửa `inferEntrySideFromLatLng`

Thay bounding-box bằng suy luận theo hình học:
1. Tính `local = latLngToLocal(lat,lng)`.
2. Nếu gần tim Trần Hưng Đạo (x < -120 và z < 110) → `se_thd`.
3. Nếu gần Nguyễn Tri Phương (x > 105 và z < 120 và |x-130|<15, hoặc khoảng cách tới tim NTP < ~15 m) → `sw_ntp`.
4. Nếu trên Cù Chính Lan (khoảng cách tới tim CCL < ~15 m hoặc z trong [112,145]): so `x` với vị trí nút giao THĐ:
   - nếu `x < -151.7 - 5` (phía Cầu Hữu Nghị/ngoài nút giao, hoặc z>150 trên cầu) → `ne_bridge`;
   - nếu `x ≥ -151.7 - 5` (đã ở phía đông bắc nút giao, trên đoạn qua BV) → xét **hướng tới**: nếu người dùng đang ở phía trung tâm (x > 126) hoặc đang di chuyển về phía đông bắc → `sw_ccl`; nếu đang ở đoạn giữa và đứng ngay trước cổng → không cần "đi dọc CCL" dài; dùng origin trực tiếp: bước external chỉ là đoạn ngắn từ vị trí tới cổng. Cách đơn giản: cho `sw_ccl` khởi đầu từ `x = clamp(origin.x, -140, 245)` thay vì luôn 245, và `ne_bridge` khởi đầu từ `z = clamp(origin.z, 132, 255)` thay vì luôn 255 → không bơm vòng ảo.
5. Không chắc → `sw_ccl` (mặc định hiện tại) nhưng với điểm khởi đầu kẹp theo origin.
6. Kiểm thử: origin tại (-11.2,120.6) → tổng quãng tới Cổng 1 phải ≈ 10–20 m (hiện 581 m!); origin (-37.1,119.4) → ≈ 35–45 m (hiện 607 m); origin (-147.3,-63.9) trên Trần Hưng Đạo → tuyến gate1 đi qua nút giao, không được nói "qua Cầu Hữu Nghị".

### 6.4 Sửa `resolveGateForBlock` (đề xuất bảng)

| Phương tiện | Quy tắc auto đề xuất | Ghi chú |
|---|---|---|
| `driving` | `preferredGate==='gate_rear'` → `gate_rear`; còn lại → `gate1` | Giữ như hiện tại (an toàn, nhất quán với nhãn "Cổng 1 ô tô/cấp cứu"). Riêng khối `PKO` (bãi ô tô): vẫn `gate1`, thêm `gateNote` "Ô tô vào Cổng 1, theo trục phía đông tới PKO (~260 m); nếu bảo vệ cho phép vào Cổng 2 thì gần hơn (~195 m)" |
| `bike` | `preferredGate==='gate2'` → `gate2`; `preferredGate==='gate1'` → `gate1`; `gate_rear` → `gate1` (hoặc `gate2` nếu muốn gần khu kỹ thuật, chưa xác minh) | Giữ như hiện tại. Riêng `B9`,`B7`… (khối giữa) hiện `gate1`; từ hướng trung tâm/NTP có thể `gate2` gần hơn về tổng quãng? auto hiện không tối ưu tổng quãng; có thể thêm tùy chọn "tối ưu tổng quãng" sau |
| `foot` | **So sánh tổng quãng** `externalWalk(origin→cổng) + internal(gate→block)`; nhưng giới hạn: `gate_rear` chỉ được xét khi `origin.entrySide === 'se_thd'` hoặc `block.preferredGate==='gate_rear'`; hoà → `gate1`. Đơn giản hơn: `gate2` nếu `block.preferredGate==='gate2'` và block không phải rear; còn lại `gate1`; riêng `se_thd` + khối rear → `gate_rear` | Sửa lỗi hiện tại: 109/198 ca auto dài hơn cổng tốt nhất; ví dụ từ Cầu Hữu Nghị: B16 auto gate_rear 852 m / 11 phút vs gate1 646 m / 9 phút; B12 802 vs 680; PKC1 835 vs 695; B9 838 vs 770. Với quy tắc đề xuất: B16/B12/B9/PKC1 → gate1; A1/PKK/PKC2/CT → gate2 |

- Nếu muốn giữ test cũ `campusRouting.geometry.test.ts:209–276` xanh nguyên vẹn thì **không đổi ma trận** trong task sửa code ngắn hạn; chỉ sửa khi cập nhật test tương ứng (xem §8).

### 6.5 ETA

- Hiện: `extMetersPerMin = foot 80 / bike 380 / driving 480`; `intMetersPerMin = foot 75 / bike 160 / driving 180`; `Math.ceil`, min 1. Với quãng nội viện 50–300 m: ô tô lấy 3,3 m/s (12 km/h) trong viện là hợp lý cho khu đông người; xe máy 2,67 m/s (9,6 km/h) hơi chậm so với thực tế (nên ~3,3–4 m/s ≈ 12–15 km/h → 200–240 m/phút); đi bộ 75 m/phút = 4,5 km/h (hợp lý; người bệnh đi chậm 60–70 m/phút cũng được).
- Ngoài viện: driving 480 m/phút = 28,8 km/h (ổn cho đô thị); bike 380 m/phút = 22,8 km/h (ổn); foot 80 m/phút = 4,8 km/h.
- Vấn đề: ETA cộng quãng ô tô "external" (đến mép đường) với quãng nội viện cho **foot**, trong khi quãng ngoài viện đi bộ thực tế dọc vỉa hè Cù Chính Lan tương đương; nhưng vì đường cong ngoài viện hiện bị bơm ảo (origin trên CCL bị tính 400–500 m), ETA foot cũng sai theo. Sau khi sửa §6.3 ETA sẽ đúng.
- Đề xuất thêm `etaBreakdown: { externalMinutes, internalMinutes }` (không bắt buộc) và làm tròn lên; với foot trong viện 75 m/phút giữ nguyên. Với khoảng cách < 30 m nội viện, `Math.ceil` vẫn cho 1 phút — chấp nhận được.
- Thời gian chờ barie/gửi xe: có thể thêm hằng số gợi ý (ô tô +1–2 phút gửi xe PKO, xe máy +1 phút gửi PKK) ở tầng UI, không cộng vào `estimatedMinutes` của tuyến để tránh vỡ test.

---

## 7. Đề xuất sửa `hospitalData.ts` (gates) & 3D

### 7.1 `hospitalData.ts` — `HOSPITAL_GATES` (86–123) & `ApproachOrigin` (935–1028)

- `gate1`: giữ name/shortName; subtitle gợi ý: `'Mặt tiền Đường Cù Chính Lan (đường hai chiều, không dải phân cách) · Lối ô tô khách hàng & xe cấp cứu đi thẳng vào khu Hòn non bộ – Nhà B3; từ hướng Hà Nội rẽ trái qua làn ngược chiều, từ hướng trung tâm rẽ phải'`. `vehicleLabel`: `'Ô tô khách & Cấp cứu 24/7'`. Có thể thêm `access: ['car','emergency','bike','foot']`, `barrier: true`.
- `gate2`: giữ name/shortName; subtitle: `'Mặt tiền Đường Cù Chính Lan phía Tây Nam · Giữa Nhà để xe máy khách hàng (PKK) & Khoa BVSK Cán bộ (PCCC) · Lối xe máy khách hàng vào PKK, đi bộ vào khu A1 – B6'`; `vehicleLabel`: `'Xe máy khách hàng & đi bộ'`. Thêm `access: ['bike','foot']` (ô tô: `'unknown'`/không auto).
- `gate_rear`: giữ; subtitle: `'Từ Đường Trần Hưng Đạo – An Dương Vương vào đường vành đai/đường nội bộ phía sau tới Nhà Đại Thể (ĐT) & khu kỹ thuật'`; `vehicleLabel`: `'Xe tang lễ & Hậu cần'`; toạ độ có thể dời về gần (-96,-101) hoặc (-100,-101) với `streetNodeId: 'thd_rear_entry'` giữ nguyên để không vỡ test; `insideNodeId: 'ring_nw'`. Thêm `access: ['service','funeral']`.
- `APPROACH_ORIGINS`:
  - `cau_huu_nghi`: subtitle `'Qua Cầu Hữu Nghị → nút giao có đèn Cù Chính Lan – Trần Hưng Đạo → rẽ trái vào Đường Cù Chính Lan (~450 m)'`; sửa waypoint comment; cân nhắc đổi `lat/lng` gốc về đầu nam cầu thật (~20.8279, 105.3544) hoặc giữ; các waypoint nên bám tim cầu/ngã tư thật: [20.82952,105.35262] hiện lệch ~26 m so với tim cầu; thay bằng lat/lng của local (-146, 300) chẳng hạn. Ít nhất bỏ chữ "đảo tam giác"/"nhập làn".
  - `cau_hoa_binh`: subtitle giữ ý "Qua Cầu Hòa Bình → rẽ trái Đường Cù Chính Lan dọc Sông Đà (~1,5 km)" — thực tế từ Cầu Hòa Bình rẽ trái vào CCL là đúng (đi về phía đông bắc); chỉ cần bỏ chữ "nhập làn/Làn" nếu có; waypoint (20.82132,105.34315) lệch tim ~14 m; có thể thay bằng tim Chi Lăng/Cù Chính Lan.
  - `tran_hung_dao`: subtitle `'Dọc Đường Trần Hưng Đạo (2 chiều) → nút giao có đèn → rẽ trái vào Cù Chính Lan → Cổng 1/2 (~420 m)'`; **đặt lại `lat/lng` gốc** về điểm trên Trần Hưng Đạo thật, ví dụ local (-147.3,-63.9) hoặc (-150.6,75.2); sửa `streetWaypoints` bám tim Trần Hưng Đạo thật (x≈-151..-152) thay vì x≈-124..-132. (Hiện gốc (20.82355,105.35512) → local (71.7,-264.6), lệch đường thật hàng trăm mét.)
  - `nguyen_tri_phuong`: subtitle giữ, bỏ "Cổng số 2 / Cổng số 1 (~280 m)" vẫn ổn; gốc nên dời về tim NTP (local (130, -30) chẳng hạn); waypoint bám tim x≈130.
  - `cho_phuong_lam`, `quang_truong`: giữ; rà lại để không nhắc "đảo tam giác".

### 7.2 `HospitalScene3D.tsx` — checklist sửa

1. **Xoá dải phân cách** 853–870; xoá cọ giữa dải phân cách 2084–2089.
2. **Thu đường & đổi sang 1 mặt đường liền**: 838–851; đề xuất `cclRoad` rộng 16 m tại z=124; `cclSidewalkS` giữ z≈113 (hoặc z=112), `cclSidewalkN` dời về z≈134.5; nếu muốn chuẩn hơn: dựng ribbon theo tim OSM (bỏ `continue` ở 1925–1926).
3. **Vạch kẻ**: thay 872–881 bằng 1 đường tim nét đứt (vàng hoặc trắng) + tuỳ chọn 2 nét mép; bỏ chữ sơn hướng đi lớn hoặc dời lên làn đúng; thêm biển báo thay thế nếu muốn.
4. **Cổng**: thêm `buildGateArch` thứ 3 cho Cổng vành đai; thêm barie (cần chắn) + cabin bảo vệ ở 3 cổng; thêm biển phụ: "XE MÁY KHÁCH HÀNG → PKK" (Cổng 2), "CẤP CỨU 24/7 → B4" (Cổng 1), "TANG LỄ & KỸ THUẬT" (Cổng vành đai); đổi subtitle arch gate2 nếu cần "LỐI XE MÁY KHÁCH HÀNG · ĐI BỘ KHU A1 – B6".
5. **Zebra** 969–975: bỏ hoặc chuyển thành vạch qua đường cho người đi bộ băng qua Cù Chính Lan (vẽ trên mặt đường z 117–131, sọc song song trục đường, đặt tại x≈-5 và/hoặc x≈77, lệch khỏi miệng xe vào) — không đặt trên apron.
6. **Nhãn đường**: cập nhật vị trí z cho khớp dải đường mới; thêm nhãn "CỔNG VÀNH ĐAI" ở phía sau; có thể thêm mũi tên chỉ hướng trên biển (không sơn dưới đường).
7. Cập nhật comment 1925, 2077, 2084.

### 7.3 `textures.ts`

- Xoá `createGateTurnArrowsTexture` (251–293) hoặc viết lại theo hướng rẽ đúng; không import → vô hại nhưng gây hiểu nhầm.
- Thêm `createGateArchTexture` variant cho Cổng vành đai (màu xám/lam, chữ "CỔNG VÀNH ĐAI · TANG LỄ & KỸ THUẬT"), thêm texture biển chỉ dẫn phụ và texture biển báo giao thông (hình tròn/chữ nhật) nếu cần.

---

## 8. Kiểm thử: ràng buộc hiện tại & test mới đề xuất

### 8.1 Ràng buộc hiện có (phải giữ xanh nếu không sửa test)

- `campus.test.ts:76–93`: round-trip `localToLatLng/latLngToLocal` cho (-5,105), (77,105), (-46,12), (38,12), (-136,245) — **đừng đổi toạ độ các khối/gate**; `camera preset` không liên quan.
- `campus.test.ts:104–117`: mọi 33 khối reachable từ `ccl_g1_curb` (ID) và `ccl_g2_curb` (ID) — **giữ nguyên 2 ID node này**; có thể đổi z nếu muốn nhưng tốt nhất giữ (-5,116)/(77,116).
- `campus.test.ts:119–141`: external ≥3 điểm, internal ≥2, `local3DPath` ≥6, `gateSplitIndex` trong (0, len), total >100, foot ETA ≥ driving, destination B8.
- `campusRouting.geometry.test.ts`:
  - 159–177: mọi cạnh trong `INTERNAL_EDGES` không cắt footprint khối (bán kính/epsilon — đọc kỹ trước khi thêm cạnh).
  - 179–207: `local3DPath` mọi tổ hợp (33×6×4×3) không cắt khối; nếu thêm điểm cong mới phải chạy lại test này.
  - 209–263: ma trận auto gate **đúng như hiện tại** (driving: gate_rear nếu pref rear else gate1; bike: gate2 nếu pref gate2 else gate1; foot: cổng có tuyến nội viện ngắn nhất, hoà → gate1; cổng chọn tay giữ nguyên). **Nếu đổi ma trận foot → phải cập nhật test này**.
  - 266–279: B5 auto phải khớp `resolveGateForBlock`; ĐT driving auto → gate_rear.
  - 282–317: tổng distanceMeters = total, bước cuối 0 m.
  - 320–361: gate_rear từ hướng ≠ se_thd: bước 1 nhắc Trần Hưng Đạo & An Dương Vương; bước 2 không nhắc Cù Chính Lan; se_thd bước 1 nhắc Trần Hưng Đạo, không nhắc An Dương Vương.
  - 364–376: reachability cả 3 cổng, path bắt đầu bằng `gate.streetNodeId` và kết thúc bằng `dropOff.nodeId` (⚠ test này yêu cầu node cuối = dropOff.nodeId; nếu thêm node `pkk_gate`/`pko_gate` mà đổi dropOff.nodeId thì phải cập nhật; an toàn nhất là giữ nodeId cũ).

### 8.2 Test mới đề xuất (thêm vào `campusRouting.geometry.test.ts` hoặc file mới `streetRouting.test.ts`)

1. **Không còn từ khoá dải phân cách trong output**: với mọi origin×gate×mode, `steps[].instruction` không khớp `/dải phân cách|median|chuẩn làn|nhập làn|đảo tam giác/` (trừ khi ta chủ động giữ "nút giao có đèn").
2. **Đúng làn theo hướng**: với `ne_bridge`/`se_thd` (xe đi hướng Tây Nam, +X): các điểm trên approach trước khi vào cổng phải có `z ≥ 123` (làn bờ sông) và câu gate phải chứa "rẽ trái" cho cả gate1/gate2. Với `sw_ccl`/`sw_ntp` (xe đi hướng Đông Bắc, −X): các điểm approach trước cổng phải có `z ≤ 126` (làn phía BV) và câu gate chứa "rẽ phải".
3. **Hình học tiếp cận không cắt nhà OSM thật**: quét các đoạn `local3DPath` ngoài viện (trước `gateSplitIndex`) với `REAL_SURROUNDING_BUILDINGS` (point-in-polygon như script đã chạy) — hiện **fail** với `596692954`, `596808806` (THD) và `597119477` (NTP); sau khi sửa phải pass. (Chỉ kiểm tra các đoạn cách xa ga-ra/nhà dân sát vỉa hè; có thể nới bằng cách chỉ xét buildings có khoảng cách tâm > 8 m hoặc chỉ kiểm tra các way đường OSM.)
4. **Bám tim đường thật**: mọi điểm của approach (trừ 10 m cuối flare vào cổng) phải cách tim đường OSM tương ứng ≤ 9 m (Cù Chính Lan/Trần Hưng Đạo/NTP); hiện `thd_mid` lệch 26 m, `sw_ccl` lệch tới 15–17 m tại x≈65, `ne_bridge` lệch 6–10 m.
5. **Origin tuỳ chọn trên Cù Chính Lan**: origin đặt tại (-11.2,120.6) (trước Cổng 1) → `totalDistanceMeters` tới B3 ≤ 80 m (hiện 581 m); tại (-37.1,119.4) → ≤ 110 m (hiện 607 m); không có bước nào nhắc "qua Cầu Hữu Nghị" khi origin đã ở phía BV.
6. **Auto-gate không dài hơn cổng tốt nhất**: với mọi origin×block×mode, `auto.totalDistanceMeters ≤ min_g(total_g) + 50 m` (hiện foot vi phạm 109/198 ca, driving 93/198). Riêng `foot`: không auto ra `gate_rear` trừ khi origin `se_thd` hoặc block rear.
7. **Cổng 2 không cho ô tô auto**: `resolveGateForBlock(b,'auto','driving') !== 'gate2'` với mọi block (kể cả PKO) — ghi rõ đây là quyết định thiết kế có chủ đích.
8. **Bước từng bước có "rẽ trái/phải" đúng**: bảng kỳ vọng 4 entrySide × 3 gate (regex).
9. **Không còn median trong 3D**: test tĩnh (đọc source `HospitalScene3D.tsx`): không còn `medianSegments`, `medianCurbMat`, `medianGrassMat`; không còn mảng `for (const lz of [123, 137])`; không còn chuỗi "median-cut"/"center median". Có thể viết test đọc file bằng `fs.readFileSync` tương tự cách `contentIntegrity.test.ts` kiểm tra prompt.
10. **Cổng vành đai có trong 3D**: source chứa `buildGateArch` với `HOSPITAL_GATES.gate_rear` hoặc chuỗi "CỔNG VÀNH ĐAI"; 3D có barie.
11. **Fallback không OSRM**: `local3DPath` (external) bắt đầu gần origin preset (khoảng cách ≤ ~30 m tới `latLngToLocal(origin.lat, origin.lng)`); hiện `cau_huu_nghi` origin local (-119.8,421.8) vs start (-136,255) lệch ~168 m — nên sửa hoặc nới test.
12. **Khoảng cách/ETA**: foot ≥ bike ≥ driving cho cùng chặng (đã có ở campus.test:138 gián tiếp); thêm kiểm tra `estimatedMinutes` không âm, không vượt quá hợp lý (foot 1 km ≤ 20 phút).

---

## 9. Nguồn & mức độ xác minh

| Nội dung | Nguồn | Mức xác minh |
|---|---|---|
| Cù Chính Lan không lanes/width/oneway/dual_carriageway; secondary, asphalt, lit | OSM API 0.6 way `223145401` v30 (và `693645945`, `502991289`, `502991291`, `1301443139`, `1301443140`) | **Xác minh trực tiếp** 22/12/2026 |
| Cầu Hữu Nghị: bridge, lanes=2, oneway=yes, layer=2; nhánh one-way; Trần Hưng Đạo đoạn gần nút giao oneway=yes, đoạn dài oneway=no | OSM API way `988862001`, `988920797`, `988862000`, `988920798`, `1300853903`, `502991276`, `502991285` | **Xác minh trực tiếp** |
| Nút giao Cù Chính Lan–Trần Hưng Đạo–Cầu Hữu Nghị có đèn tín hiệu tại (-151.7,120.2); không có tag roundabout/island | OSM node `5636713461` (`highway=traffic_signals`) + Overpass quanh khu vực | **Xác minh trực tiếp**; sự tồn tại "đảo tam giác" vật lý: **không xác minh được** |
| Đường nội viện OSM way `590433633` `highway=service`, hình học vòng 3 cạnh | OSM API way `590433633` v4 (tag) + `REAL_SURROUNDING_ROADS` snapshot của app (hình học, width 5.5) | Tag xác minh trực tiếp; hình học lấy từ snapshot OSM của app (chưa tự fetch full geometry way này, nhưng các way khác cùng snapshot khớp toạ độ OSM khi đối chiếu) |
| Nguyễn Tri Phương residential asphalt; An Dương Vương residential asphalt | OSM API `590364101`, `590364098` | **Xác minh trực tiếp** |
| Các toạ độ local của way OSM | Tự chiếu bằng công thức `geoProjection` (origin 20.82584,105.35414,bearing 53°) | Tính toán lại được |
| 3 tòa nhà OSM bị đường cong tiếp cận cắt | `REAL_SURROUNDING_BUILDINGS` snapshot của app + point-in-polygon tại các điểm cách 1 m dọc đoạn | Phát hiện nội bộ, nên đối chiếu thêm với ảnh vệ tinh/khảo sát |
| Cổng 1 ô tô/cấp cứu; Cổng 2 xe máy KH; Cổng vành đai tang lễ/kỹ thuật | `hospitalData.ts` (HOSPITAL_GATES, PKK, PKO, ĐT, BV), `emergency.ts`, `appointment.ts`, 3D arch | Nhất quán nội bộ + hợp lý; **không có nguồn chính thức/ảnh** trong phạm vi task này để xác nhận ô tô có được vào Cổng 2 hay không; PKO có lối vào riêng từ Cổng 2 cho ô tô hay không: **chưa xác minh** |
| Bãi PKK/PKC1/PKC2/PKO vị trí & chức năng | Chỉ `hospitalData.ts`; OSM không tag `amenity=parking` quanh khu vực (Overpass trả 0 kết quả cho amenity quanh khu vực; một phần do mirror timeout) | Theo dữ liệu app, chưa đối chiếu thực địa |
| Ảnh/Street View | Không truy cập được trong môi trường này (không có công cụ mở web/ảnh; Overpass chỉ trả tag/hình học) | — |

**Điều chưa xác minh / cần khảo sát thực địa:**
1. Bề rộng thật & số làn thực tế Cù Chính Lan (OSM không ghi; app giả định 14 m). Đề xuất 3D 14–18 m.
2. Ô tô có được phép vào Cổng 2 không; PKO có lối vào trực tiếp từ Cổng 2/đường nội bộ phía đông không.
3. Có đảo phân luồng vật lý tại nút giao Cầu Hữu Nghị không; biển báo cho phép rẽ trái từ Trần Hưng Đạo vào Cù Chính Lan hướng trung tâm.
4. Vị trí thật của Cổng vành đai và việc An Dương Vương có cho ô tô chạy qua hay không (OSM residential, asphalt).
5. Lối đi bộ có mái, vị trí barie/cabin bảo vệ, giờ mở cổng, quy trình gửi xe (thuộc task-14/05).
6. Vị trí chính xác của cổng so với PKK/PCCC: hiện dữ liệu đặt Cổng 2 tại x=77 sát góc đông PKK; nếu thực tế cổng trước PKK (x≈56) thì phải dời cả cổng, arch, hàng rào và node.

---

## 10. Phụ lục: số liệu chẩn đoán trích từ code hiện tại (trước khi sửa)

- `ROAD_NODES`: 58 node; `INTERNAL_EDGES`: 54 cạnh; 13 node mồ côi (danh sách ở §5.1).
- Auto-gate hiện tại (tóm tắt): driving → gate1 cho mọi khối không `preferredGate==='gate_rear'` (kể cả PKO, PKC2, PKK, A1, B5…); **không khối nào auto ra gate2 khi driving**. bike → gate2 cho 10 khối `{PKK,PCCC,CT,A1,PKC2,B5,B13,PKO,XLNT,B11}`, còn lại gate1 (kể cả ĐT/C14/TN/TB/GAS/TD/NXNT vì preferredGate=gate_rear không phải gate2 → gate1). foot → gate_rear cho 8 khối `{B16,PKC1,B12,KD,ĐT,C14,TN,TB,GAS,TD,NXNT,B9}`? (thực tế đo: B16, PKC1, B12, KD, B9, ĐT, C14, TN, TB, GAS, TD, NXNT — 12 khối; trong đó nhiều khối không phải rear), gate2 cho `{PKK,PCCC,A1,PKC2,B5,B13,PKO,XLNT,B11}` (CT lại → gate1), còn lại gate1.
- Quãng nội viện từ cổng tới điểm trả khách (gồm đoạn nối dropOff, m): xem bảng dưới (đo bằng script trên code hiện tại, có thể lệch <1 m do làm tròn):

| Khối | từ Cổng 1 | từ Cổng 2 | từ Cổng vành đai |
|---|---|---|---|
| A2 | 90 | 181 | 293 |
| B3 | 53 | 119 | 296 |
| B4 | 85 | 175 | 238 |
| A1 | 97 | 59 | 364 |
| PKK | 95 | 57 | 362 |
| B6 | 119 | 128 | 299 |
| B7 | 198 | 212 | 213 |
| B8 | 116 | 206 | 215 |
| B9 | 312 | 248 | 173 |
| PKO | 264 | 195 | 226 |
| PKC1 | 236 | 250 | 169 |
| PKC2 | 155 | 86 | 335 |
| B5 | 228 | 159 | 266 |
| B13 | 211 | 142 | 307 |
| ĐT | 266 | 356 | 105 |

- Ví dụ tuyến hiện tại (Cầu Hữu Nghị → Cổng 1 → B3): ext 459 m, gate 20 m, internal 32 m, tổng 511 m, ETA ô tô 2 phút; các câu sai: "…đi qua Cầu Hữu Nghị và đảo tam giác nhập làn Đường Cù Chính Lan"; "Rẽ phải chuẩn làn vào Cổng số 1…".
- Từ Cầu Hòa Bình → Cổng 1 → B3: ext 1610 m; "…qua điểm mở dải phân cách trước mặt tiền bệnh viện"; "Rẽ trái qua điểm mở dải phân cách vào Cổng số 1…".
- Từ Nguyễn Tri Phương → Cổng 1 → B3: ext 421 m; "…qua điểm mở dải phân cách"; "Rẽ trái qua điểm mở dải phân cách…".
- Từ Trần Hưng Đạo → Cổng 1 → B3: ext 592 m; "…lên đảo tam giác, rẽ trái vào Đường Cù Chính Lan"; "Rẽ phải chuẩn làn…".
- Auto `foot` từ Cầu Hữu Nghị: B9 → gate_rear 838 m / 11 phút (gate1: 770 m / 10 phút); B16 → gate_rear 852 m / 11 phút (gate1: 646 m / 9 phút); KD → gate_rear 845 m (gate1: 704 m); B12 → gate_rear 802 m (gate1: 680 m); PKC1 → gate_rear 835 m (gate1: 695 m).
