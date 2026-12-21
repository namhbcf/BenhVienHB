# Nghiên cứu 2 — Dữ liệu OSM thực tế khuôn viên BVĐK Hòa Bình

**Người thực hiện:** res-osm (task-11) · **Chỉ đọc dữ liệu, không sửa `src/`**
**Dữ liệu kèm theo:** [`docs/research/osm-campus.json`](./osm-campus.json) — toạ độ local `[x,z]` (mét) + WGS84 gốc cho từng đối tượng.

## 0. Nguồn, thời điểm, phạm vi

| Mục | Giá trị |
|---|---|
| Nguồn | OpenStreetMap qua Overpass API (`overpass-api.de/api/interpreter`, mirror `overpass.openstreetmap.fr` cho truy vấn cuối). Giấy phép ODbL 1.0 © OpenStreetMap contributors |
| Thời điểm truy vấn | **2026-12-22 02:40–02:55 +07:00** (UTC 2026-12-21 19:40–19:55Z). Báo cáo chốt 03:00 +07:00 |
| `timestamp_osm_base` | bbox: `2026-12-21T19:40:51Z`; đường có tên: `19:42:51Z`; service/tiện ích: `19:48:51Z`; kiểm tra parking/barrier: `19:53:00Z` |
| Vùng truy vấn | bbox `20.8225,105.3510,20.8295,105.3575` cho nwr (273 phần tử); `around:300–1200 m` quanh `20.82584,105.35414` cho parking/barrier/cây xanh; `around:700 m` theo tên đường |
| Metadata OSM API | way 988243339 v2, changeset 169099450, `2025-07-18T09:36:36Z`; way 223145401 (Cù Chính Lan) v30, `2026-11-27T01:13:01Z`; way 590631145 v2, `2021-09-30T08:19:18Z`; way 590433633 v4, `2023-11-03T01:30:52Z` |
| Ghi chú mirror | `kumi.systems` lỗi runtime DB; `private.coffee` lỗi; `mail.ru` timeout/504; `overpass-api.de` có lúc 502 do quá tải. Dữ liệu dưới đây lấy từ các lần trả 200 hợp lệ, đã lưu raw và đối chiếu chéo |

> **Lưu ý độ tin cậy:** OSM là bản đồ cộng đồng, không phải bản vẽ thi công. Trong khuôn viên chỉ có **14 polygon nhà** và **4 way `highway=service`**; **không có** bãi đỗ xe, cổng, barrier, entrance, cây xanh, sân vườn, footway nào được tag. Mọi nhận định “thiếu/sai” dưới đây là **so với OSM**, cần đối chiếu ảnh vệ tinh/sơ đồ chính thức trước khi sửa dữ liệu app.

## 1. Công thức chiếu (khớp `src/utils/geoProjection.ts`)

Hằng số: `lat0=20.82584`, `lng0=105.35414`, bearing `53°`, scale 1:1.
`MLAT=111132.954`; `MLNG=111319.488·cos(lat0)=104107.36…` (m/độ).
`east=(lng−lng0)·MLNG`; `north=(lat−lat0)·MLAT`.
`x = east·(−sin53°) + north·(−cos53°)` → `+X` hướng Tây Nam (233°, về Cầu Hòa Bình), `−X` hướng Đông Bắc (Hà Nội).
`z = east·(−cos53°) + north·sin53°` → `+Z` hướng Tây Bắc (ra Cù Chính Lan/Sông Đà), `−Z` hướng Đông Nam (vào sâu khuôn viên).
Nghịch đảo đã kiểm chứng vòng tròn: sai số làm tròn ≤ 0,05 m. Khớp định nghĩa `EX_EAST=-sin B`, `EX_NORTH=-cos B`, `EZ_EAST=-cos B`, `EZ_NORTH=sin B` trong `geoProjection.ts:51-54`.

## 2. Khuôn viên bệnh viện (way 988243339)

- Tags: `amenity=hospital`, `healthcare=hospital`, `healthcare:speciality=general`, `name=Bệnh viện Đa khoa Hòa Bình`; **không** có `building`, `addr:*`, `operator`, `phone`, `website`.
- Polygon khép kín 7 node, **diện tích 39.885,6 m²**, chu vi 830,2 m. Toạ độ local: `[-94.36,108.01] [-96.83,-100.48] [108.62,-103.18] [110.15,-23.68] [84.75,-23.15] [84.20,109.62]` (khép về điểm đầu).
- **So với `REAL_HOSPITAL_PARCEL_LOCAL` trong `realOsmContext.ts:35`: khớp tuyệt đối** — lệch lớn nhất 0,07 m (chỉ do làm tròn 1 chữ số), diện tích baked 39.885,8 m². Không cần sửa.
- Mép trước (giáp Cù Chính Lan) là đoạn `[-94.36,108.01]→[84.20,109.62]`, dài ~178,6 m, xiên nhẹ ~0,5° so với trục X.

## 3. Toà nhà OSM trong khuôn viên — 14 polygon

**Không polygon nào có `name`, `building:levels`, `roof:shape`, `building:colour`, `height`.** Chỉ có `building=hospital` (11), `building=yes` (1: W591473116), `building=house` (1: W596808804), và 1 polygon `building=hospital` thứ 11 là W590631137… (đếm đủ 14: 11 hospital + 1 yes + 1 house = 13? — xem bảng: hospital gồm 137,138,139,140,141,142,144,145,715,717,340,341 = **12**; cộng W591473116 `yes` + W596808804 `house` = **14**). Toạ độ đầy đủ từng đỉnh trong JSON `campusBuildings`.

| OSM way | Tags | Diện tích (m²) | Tâm (x,z) | BBox x / z | Khung nhỏ nhất (xoay) | Nét đặc trưng |
|---|---|---|---|---|---|---|
| 590631145 | hospital | 1.241,8 | (−5,23; 40,84) | −29,14…19,20 / 23,79…54,05 | 48,1×30,0 @179,5° | Nhà lớn nhất; nhiều bậc lồi lõm (9 đỉnh), sâu 30 m |
| 590631137 | hospital | 1.134,3 | (−5,02; −62,62) | −34,66…24,62 / −72,35…−52,88 | 59,2×19,2 @−0,3° | Khối dài phía sau |
| 590631140 | hospital | 943,9 | (−4,60; −27,35) | −34,02…26,33 / −35,98…−15,58 | 60,0×19,2 @−1,3° | 13 đỉnh |
| 590631142 | hospital | 875,6 | (53,96; 54,22) | 39,75…69,89 / 31,78…71,45 | 30,1×39,6 @0,3° | Khối lớn phía đông bắc, kéo sâu xuống z≈31,8 |
| 590631139 | hospital | 868,1 | (−47,21; 2,09) | −73,66…−21,21 / −7,33…12,21 | 51,9×18,1 @−2,3° | 9 đỉnh |
| 590631138 | hospital | 843,3 | (37,72; −2,06) | 11,41…63,19 / −10,77…7,85 | 51,5×18,0 @−1,0° | 9 đỉnh |
| 590631144 | hospital | 708,2 | (−67,35; 40,48) | −83,47…−51,23 / 29,38…51,59 | 32,1×22,1 @179,7° | Khối phía tây bắc |
| 591459717 | hospital | 568,1 | (−63,91; −68,14) | −74,63…−53,20 / −82,52…−53,76 | 28,0×20,3 @87,7° | Khu nhà tang lễ/ĐT–C14 |
| 591473116 | yes | 546,1 | (−64,37; 60,88) | −84,52…−44,23 / 53,98…67,79 | 40,2×13,6 @179,7° | 4 đỉnh, hình chữ nhật |
| 591459715 | hospital | 452,4 | (43,27; −78,86) | 35,85…55,11 / −96,03…−56,37 | 38,7×18,9 @−93,1° | 7 đỉnh; ở khu PKO/NXNT |
| 988243341 | hospital | 397,6 | (61,15; −78,88) | 54,75…67,56 / −96,47…−61,30 | 34,8×11,4 @87,7° | 6 đỉnh; khu PKO/NXNT |
| 590631141 | hospital | 345,5 | (−60,88; −27,08) | −68,50…−53,25 / −39,93…−14,21 | 25,0×13,8 @86,7° | 5 đỉnh; khu Dược |
| 988243340 | hospital | 329,2 | (92,21; −53,55) | 76,62…107,80 / −59,14…−47,96 | 31,0×10,6 @179,0° | 4 đỉnh, dài Đ–T |
| 596808804 | house | 295,3 | (100,84; −90,48) | 91,71…106,96 / −102,75…−74,38 | 28,2×14,5 @88,4° | 7 đỉnh, góc đông nam |

**Nhận xét hình học:** các khối bệnh viện gần như **song song trục local**, góc xoay chỉ −2,3°…+0,3° → cách dựng hình chữ nhật trục của app là chấp nhận được về hướng; khác biệt chủ yếu ở **kích thước, vị trí và hình dạng bậc (L/khuyết góc)**. 12/14 polygon có `building=hospital` nhưng OSM **không ghi số tầng**, nên không thể xác minh `floors` (1–7 tầng) từ OSM.

## 4. Đường nội viện thực tế trong OSM — chỉ 4 way `highway=service`, không tên

Tất cả đều **không có** `name`, `surface`, `width`, `lanes`, `oneway`, `access`, `motor_vehicle`. OSM không phân biệt đường ô tô / xe máy / đi bộ trong viện; cũng **không có** `footway`, `path`, `steps`, `pedestrian` trong khuôn viên.

| Way | Số node | Dài | Toạ độ local (m) | Vai trò |
|---|---|---|---|---|
| **590433633** | 8 | **549,2 m** | `[75.13,-107.20] → [75.17,-46.99] → [75.22,16.95] → [75.26,89.16] → [-10.89,87.25] → [-87.51,85.56] → [-89.39,-44.60] → [-90.27,-104.48]` | Vòng bao 3 cạnh trong khuôn viên: cạnh đông x≈75 (z −107…89), cạnh trước z≈87–89 (x 75→−88), cạnh tây x≈−88…−90 (z 86→−104). **Hở cạnh sau**: hai đầu dừng ở z≈−107,2 và z≈−104,5, không nối với nhau trong OSM |
| **590433634** | 2 | **164,6 m** | `[75.17,-46.99] → [-89.39,-44.60]` | Trục ngang phía sau, z≈−45, nối cạnh đông–tây; đường thẳng |
| **959126023** | 2 | **42,8 m** | `[75.22,16.95] → [32.39,18.13]` | Nhánh cụt từ cạnh đông chạy vào giữa khu nhà, z≈17–18 |
| **1220410889** | 2 | **33,4 m** | `[-10.89,87.25] → [-11.16,120.62]` | **Lối vào duy nhất được OSM map**: từ Cù Chính Lan (tâm đường tại x=−11,16; z=120,62) vào sân trong, nối vào cạnh trước của vòng bao tại (−10,89; 87,25) |

Ngoài khuôn viên còn có W969588341 (`highway=service`, 63,2 m, `[-41.21,-212.29]→[-89.39,-253.13]`) phía nam, không liên quan trực tiếp.

**Kết luận quan trọng về “Đường vành đai”:** không có bất kỳ đường nào tên “vành đai”/“Vành đai” trong bán kính 700–900 m (truy vấn theo tên + `around:900`). Đường bao quanh khuôn viên thực chất là **`highway=service` không tên W590433633** (và trục ngang W590433634). Cạnh sau của vòng bao **không được vẽ**; hai đầu service đông/tây lại trùng vị trí với **Đường An Dương Vương** (xem §6.4). Vì vậy tên gọi “Đường vành đai” trong app là quy ước nội bộ, không phải tên OSM; nếu hiển thị cho người bệnh nên ghi rõ “lối nội viện phía sau (từ An Dương Vương)”.

## 5. Bãi đỗ xe, cổng, barrier, cây xanh, tiện ích — OSM KHÔNG có dữ liệu

Truy vấn q4/q5 (`around:600–1200 m`, `out center tags` + `out body geom`):

- **Parking: 0 đối tượng.** Không có `amenity=parking`, `parking_entrance`, `bicycle_parking`, `motorcycle_parking`, `building=parking`, `parking=*` nào trong 1.200 m. → **Không thể xác minh PKK, PKC1, PKC2, PKO từ OSM.** Các bãi này chỉ có trong sơ đồ app; nghiên cứu 05 tự tìm nguồn khác.
- **Cổng/barrier/entrance: 0 đối tượng.** Không có `entrance=*`, `barrier=gate/bollard/…`, `highway=gate` trong 600 m. Lối vào duy nhất được suy ra từ `highway=service` W1220410889 tại x≈−11 (tương ứng Cổng 1 trong app). **Không có bằng chứng OSM cho Cổng 2 (x=77)**; đầu bắc cạnh đông W590433633 dừng ở z≈89,16, cách Cù Chính Lan ~32 m theo z, không nối ra đường.
- **Cây xanh/sân vườn: 0 đối tượng.** Không có `natural=tree`, `tree_row`, `wood`, `scrub`, `grassland`, `leisure=garden/playground`, `landuse=grass/forest` trong 300–600 m quanh viện. Hòn non bộ, cây xanh, bồn hoa trong app **không có nguồn OSM**.
- **Tiện ích trong viện:** chỉ có 2 node `tourism=attraction`, `addr:street=Cù Chính Lan` tại local `[156.11,-60.71]` (N4689435790) và `[166.03,-73.39]` (N4689435791) — nằm ngoài khuôn viên, phía đông, không tên. Không có nhà thuốc, căng tin, siêu thị, ATM, toilet, bến xe, trạm xăng trong khuôn viên được OSM tag.
- **Giao thông:** 1 node `highway=traffic_signals` tại `[-151.66,120.18]` (N5636713461) — nút Cù Chính Lan × Trần Hưng Đạo × Đê Đà Giang, ngay phía tây bắc viện.
- **Mặt nước:** Sông Đà là way `141670726` (`natural=water`, `water=river`, 956 node toàn tuyến); đoạn gần nhất trong cửa sổ local chạy `[-335.94,216.02] … [-124,239.48] [43.87,244.7] [229.73,269.44] [312.21,284.27]`, cách mép sau khuôn viên ~105 m về phía +Z. Toạ độ đoạn trong cửa sổ có ở JSON `treesWater.river.pts`.
- **Ngoài viện (tham chiếu):** `leisure=park` Vườn hoa Trần Hưng Đạo W591449517 (tâm local ≈ 235,9; −322,7); `leisure=pitch` tennis W591449515; `amenity=place_of_worship` Nhà thờ Thành phố Hòa Bình W591459720 (≈ 20.82809,105.35892); `natural=wood` W1456220056 (rất xa, ~1,9 km đông); `amenity=college` Trường TC Y tế Hoà Bình W1220410890 — polygon x 163,0…216,6; z −81,7…119,3, centroid (187,9; 44,9), phía đông bắc ngoài viện (cách tâm viện ~190 m); `amenity=hospital` BV Y học cổ truyền W1220410891: polygon x 46,4…124,8; z −256,8…−127,6, centroid **(89,2; −191,6)** — tức ở phía **đông nam**, cách tâm viện ~190 m về phía −Z, không phải phía tây như node `thd_south` của app ngụ ý.

## 6. Đường phố thực tế — tags đầy đủ

> Tất cả đường trong vùng **không có tag `width`, `maxspeed`, `dual_carriageway`, `divider`, `median`**. `width` trong `realOsmContext.ts` là **giá trị app tự đặt**, không phải dữ liệu OSM.

### 6.1. Đường Cù Chính Lan — W223145401 (+ W502991289, W502991291, W1301443139, W1301443140, W1301443139 ngoài vùng)

Tags thực tế W223145401: `highway=secondary`, `name=Đường Cù Chính Lan`, `lit=yes`, `surface=asphalt`. **Vắng mặt:** `lanes`, `width`, `oneway`, `dual_carriageway`, `divider`, `maxspeed`, `sidewalk`, `cycleway`, `ref`.
→ OSM thể hiện Cù Chính Lan là **một đường centerline duy nhất, hai chiều không phân cách** (`oneway` không tag ⇒ mặc định 2 chiều; không có cặp way one-way song song, không có `dual_carriageway=yes`). **Khớp với xác nhận của người dùng: không có dải phân cách.** Ngoài ra W502991289 có `bridge=yes`, `layer=1`, dài 79,0 m (cầu nhỏ phía đông bắc, local x −284,3…−205,3); W502991291 nối tiếp ra xa; không có `lanes` trên các đoạn này.

29 node, tổng dài 1.460,9 m (toàn tuyến trong dữ liệu). Các node gần viện (local `[x,z]`):

`[-205.33,120.50] [-190.66,120.41] [-151.66,120.18] [-135.03,120.08] [-115.31,119.95] [-37.11,119.44] [-11.16,120.62] [19.10,122.00] [126.18,128.55] [139.33,129.82] [183.32,134.08] [234.07,140.55]`

- Tim đường trước khuôn viên nằm ở **z ≈ 119,4–128,6**, dốc nhẹ: tại x=−5 → z≈120,9; tại x=77 → z≈125,5; tại x=124 → z≈128,4.
- Khoảng cách tim đường tới mép khuôn viên: ~11,8 m ở góc tây bắc (−94,3;119,8) đến ~12,3 m ở giữa (0;121,1) và ~16,3 m ở phía đông (83,2;125,9).
- PCA 12 điểm gần nhất: góc nghiêng dz/dx ≈ 0,040 (≈2,3° so với trục X local), khớp nhận định “mặt tiền chạy SW→NE”.
- WGS84 đầy đủ 29 node có trong JSON `roads[id=223145401].wgs84`.

**Đối chiếu mô hình làn của app (`campusRouting.ts`):**

| Node app | Toạ độ app | Khoảng cách tới tim CCL thật | Ghi chú |
|---|---|---|---|
| `ccl_ne_far` | (−240;123) | 1,7 m (trên W502991289) | Tốt |
| `ccl_ne_in` | (−110;123) | 3,1 m | Tốt |
| `ccl_g1_from_ne` | (−16;123) | 2,6 m | Tốt |
| `ccl_sw_far` | (240;136) | **5,4 m** lệch bắc | z=136 vượt khỏi tim đường |
| `ccl_sw_ntp` | (124;136) | **7,6 m** lệch bắc; nút NTP thật ở (126,18;128,55) | Nên dùng toạ độ thật |
| `ccl_g2_from_ne` | (68;123) | 2,0 m | Tốt |
| `ccl_g1_median` | (6;135) | **13,6 m** lệch bắc | “Điểm mở dải phân cách” không có trong OSM |
| `ccl_g2_median` | (86;135) | **8,9 m** lệch bắc | nằm ngoài mặt đường nếu width ~14 m (nửa đường 7 m) |
| `ccl_g1_curb` | (−5;116) | 4,9 m nam tim đường | Cửa ngõ Cổng 1 |
| `ccl_g2_curb` | (77;116) | 9,5 m nam tim đường | Không có service OSM nối tại đây |

→ Mô hình 2 làn cách nhau z=123 và z=136, có “median cut” tại Cổng 1/Cổng 2 là **không có cơ sở OSM**; nên thay bằng một tim đường duy nhất (các node OSM thật ở trên) và hai hướng đi cùng bám tim đường, rẽ trực tiếp vào lối vào tại x≈−11.

### 6.2. Đường Trần Hưng Đạo

| Way | Tags thực tế | Dài / node | Local |
|---|---|---|---|
| W1300853903 | `highway=secondary`, `name=Đường Trần Hưng Đạo`, `oneway=no`, `surface=asphalt` | 409,2 m / 11 | `[-11.75,-238.79] [-41.21,-212.29] [-117.66,-128.56] [-126.93,-113.80] [-132.65,-103.06] [-137.79,-93.97] [-143.45,-81.20] [-147.28,-63.94] [-152.86,-22.21] [-150.59,75.24] [-151.66,120.18]` |
| W502991276 | `highway=secondary`, `name=Đường Trần Hưng Đạo`, `oneway=yes`, `lit=yes`, `surface=asphalt` | 1.286,8 m / 28 | Cặp một chiều phía đông nam, từ `[-11.75,-238.79]` vòng qua phía nam tới `[1258.53,-109.92]` |
| W502991285 | `highway=secondary`, `name=Đường Trần Hưng Đạo`, `oneway=yes`, `lit=yes`, `surface=asphalt` | 1.257,0 m / 25 | Cặp một chiều chiều ngược lại, từ `[1257.93,-133.33]` về `[17.34,-265.91]` |
| W988862000, W988920798 | `highway=secondary`, `name=Trần Hưng Đạo`, `oneway=yes`, `surface=asphalt` | 27,3 m / 3; 25,7 m / 3 | Đoạn nối sát nút giao CCL (x −154…−145; z 120…146) |
| W590433629 | `highway=residential`, `name=Trần Hưng Đạo` (tên trùng nhưng cấp residential) | 417,4 m / 5 | Nhánh phía đông, `[164.28,-209.67] … [578.22,-155.77]` |

→ **Trần Hưng Đạo là đường đôi một chiều** ở đoạn ĐÔNG/NAM xa (cặp W502991276/W502991285 `oneway=yes`), còn đoạn kề khuôn viên phía TÂY (W1300853903) là `oneway=no`, hai chiều. Không có `lanes`, `width`, `maxspeed`. Chạy dọc ranh giới tây khuôn viên: tại z=−103, x≈−132,65; tại z=−22, x≈−152,86; tại z=+120, x≈−151,66. Giao với Cù Chính Lan tại nút `(-151.66,120.18)` (có đèn tín hiệu).

**Đối chiếu node app:** `thd_rear_entry` (−126;−101) thực chất nằm trên **An Dương Vương** (cách 2,3 m), không phải Trần Hưng Đạo; `thd_mid` (−126;−15) cách tim THD thật **26,7 m** về phía đông; `thd_south` (−132;−135) cách THD thật **15,6 m** (điểm gần nhất (−118,81;−126,72)) và nhãn “BV Y học Cổ truyền” không khớp vị trí OSM của bệnh viện đó (xem §5). Cần vẽ lại tuyến THD theo đúng 11 node W1300853903.

### 6.3. Đường Nguyễn Tri Phương — W590364101

Tags: `highway=residential`, `name=Nguyễn Tri Phương`, `surface=asphalt`. Không có `oneway`, `lanes`, `width`, `lit`.
6 node, 236,8 m: `[126.18,128.55] [129.73,71.22] [130.78,17.35] [130.65,-30.13] [130.03,-71.28] [128.85,-108.09]`.
Chạy gần bắc–nam tại x≈129–131; đầu bắc gặp Cù Chính Lan tại **(126,18;128,55)**; đầu nam gặp An Dương Vương tại **(128,85;−108,09)**. Cách tâm PKC2 app (92;28) khoảng 38,7 m về phía đông; `ntp_south` (−124? thực tế 124;20) của app lệch 6,7 m so với tim NTP thật (130,72;20,13).

### 6.4. Đường An Dương Vương — W590364098

Tags: `highway=residential`, `name=An Dương Vương`, `surface=asphalt`. Không có `oneway`, `lanes`, `width`, `lit`.
14 node, 746,1 m: `[542.51,-211.56] [536.00,-160.22] [531.40,-131.18] [506.74,-128.58] [452.88,-126.48] [373.66,-120.84] [280.62,-118.57] [262.26,-117.12] [236.71,-115.11] [152.26,-108.48] [128.85,-108.09] [75.13,-107.20] [-90.27,-104.48] [-132.65,-103.06]`.

→ Đây là **đường thật ở sát cạnh sau khuôn viên**, z≈−103…−107, chạy suốt từ nút với Trần Hưng Đạo `(-132.65,-103.06)` qua đúng **hai đầu của service W590433633** `(-90.27,-104.48)` và `(75.13,-107.20)`, qua nút Nguyễn Tri Phương `(128.85,-108.09)` rồi vòng ra đông bắc gặp lại THD tại `(542.51,-211.56)`. App hiện **không có node nào cho An Dương Vương** (chỉ có `ring_*` ở z=−100 và `thd_*`); thực chất “đường vành đai” trong app chính là An Dương Vương + service nội viện. `gate_rear` app (−96;−101) cách tim An Dương Vương ≈3,4 m và cách đầu service tây (−90,27;−104,48) 5,8 m. Khoảng cách từ nút ADV×THD (−132,65;−103,06) tới đầu service tây là **42,4 m** — đây là đoạn “vào cổng sau” thật, không phải từ THD vào thẳng.

### 6.5. Các đường khác liên quan

- **Cầu Hữu Nghị** (`alt_name=Cầu Hòa Bình 2`) W988862001/W988920797/W1578469687: `highway=secondary`, `bridge=yes`, `layer=2`, `oneway=yes`, `lanes=2`, `lit=yes`, `surface=asphalt`. Là **cặp cầu một chiều**, mỗi chiều 2 làn — đây là những đường duy nhất trong vùng có tag `lanes`. Local: `[-154.09,145.59] → [-153.60,165.71] → [-141.78,570.98] → [-135.36,598.31]` và chiều ngược `[-135.36,598.31] → [-130.57,566.18] → [-144.90,146.16]`. Baked chỉ có 2 điểm (cắt cụt).
- **Đê Đà Giang** W693645942: `highway=tertiary`, `lit=yes`, `oneway=no`, `surface=asphalt`, 40 node. Baked cắt còn 13 điểm.
- **Đường Vũ Thơ** W38023233 (`alt_name=Đê Quỳnh Lâm`, `embankment=yes`, secondary, `oneway=no`, `lit=yes`, asphalt) và W1300853904 (`oneway=no`).
- **Nguyễn Bỉnh Khiêm** W590364100, **Kim Đồng** W590364104, **Phan Đình Phùng** W590364099, **Phan Lang** W502991269/W1300853901, **Vũ Thơ**, **Tôn Đức Thắng** (trunk), **Đê Đà Giang**… đều `residential/tertiary`, không `lanes/width`.
- Nhiều đường `residential` không tên; 3 đoạn có `motorcar=no` (W591691825 và các đoạn hẻm); `highway=pedestrian` W1590566268 (25 node, xa).

## 7. Đối chiếu 14 polygon OSM với 33 khối trong `HOSPITAL_BLOCKS`

Phương pháp: chiếu polygon OSM về local; tính giao với hình chữ nhật app `[x±w/2]×[z±d/2]` (Sutherland–Hodgman, đơn vị m²); khoảng cách tâm–tâm. `%block` = phần diện tích khối app nằm trong polygon OSM; `%osm` = phần polygon OSM nằm trong khối app. Toàn bộ số liệu ở `osm-campus.json → appComparison.blocks`.

### 7.1. Bảng ánh xạ OSM → khối app (suy luận theo vị trí; OSM không có tên)

| OSM way | Tâm OSM | Khối app gần nhất (tâm app) | Lệch tâm | Giao thực tế | Đánh giá |
|---|---|---|---|---|---|
| 590631145 | (−5,23;40,84) 48,1×30 | **B3** (−5;55) 44×22 | **14,2 m** (app lệch bắc) | 433,9 m² = 45% block / 35% OSM | OSM sâu 30 m, kéo tới z=23,8; app chỉ phủ phần bắc. App thiếu ~45% diện tích, sai hình dạng bậc |
| 590631140 | (−4,60;−27,35) 60×19,2 | **B7** (−5;−30) 52×16,5 | 2,7 m | 704 m² = 82% block / 75% OSM | Khá khớp nhưng OSM rộng hơn 8 m, sâu hơn 2,7 m; thiếu ~250 m² |
| 590631137 | (−5,02;−62,62) 59,2×19,2 | **B9** (−5;−68) 52×16,5 | **5,4 m** (app lệch nam) | 647,4 m² = 75% block / 57% OSM | OSM trải z −72,35…−52,88; app z −76,25…−59,75 |
| 590631139 | (−47,21;2,09) 51,9×18,1 | **B8** (−46;12) 50×16,5 | **10,0 m** (app lệch bắc) | 332,6 m² = 40% block / 38% OSM | App B8 đè lên ~40% OSM; đồng thời **PKC1** (−46;−1) nằm trọn 100% trong polygon OSM này |
| 590631138 | (37,72;−2,06) 51,5×18 | **B6** (38;12) 48×16,5 | **14,1 m** (app lệch bắc) | 115,4 m² = 15% block / 14% OSM | Lệch lớn nhất; OSM z −10,77…7,85; app z 3,75…20,25 |
| 590631142 | (53,96;54,22) 30,1×39,6 | **A1** (57;55) 24×22 | 3,1 m | 435,8 m² = 83% block / 50% OSM | OSM lớn hơn nhiều (875,6 m² vs 528 m²), kéo tới z=31,8 và x=39,75. **ST, CT không có polygon riêng** |
| 590631141 | (−60,88;−27,08) 25×13,8 | **KD** (−55;−30) 16×18 | 6,6 m | 159,9 m² = 56% block / 46% OSM | OSM kéo dài tới z=−14,2; **B12 (−79;−30) không có polygon OSM** (cách 18,4 m) |
| 591473116 (`yes`) | (−64,37;60,88) 40,2×13,6 | **A2** (−64;66,2) 44×9 **và B4** (−64;54) 44×10,5 | A2 5,3 m / B4 6,9 m | A2: 240,1 m² (61% / 44%); B4: 207,4 m² (45% / 38%) | OSM vẽ **một** khối mái che cả vùng app tách thành A2 + B4 |
| 590631144 | (−67,35;40,48) 32,1×22,1 | **B16** (−71;42) 26×8 **và B4** (−64;54) | B16 4,0 m / B4 13,9 m | B16: 203,1 m² (98% / 29%); B4: 88,8 m² (19% / 13%) | OSM là khối 32×22, app B16 chỉ 26×8 → B16 thiếu ~50% diện tích |
| 591459717 | (−63,91;−68,14) 28×20,3 | **ĐT** (−72;−66) 24×11 **và C14** (−72;−77) 14×7,5 | ĐT 8,4 m / C14 12,0 m | ĐT: 153,8 m² (58% / 27%); C14: 70,8 m² (67% / 12%) | OSM gộp 1 polygon cho cả cụm; tâm lệch đông ~8 m; C14 không tách riêng |
| 591459715 | (43,27;−78,86) 38,7×18,9 | **PKO** (48;−68) 38×16 và **NXNT** (52;−89) 18×8 | PKO 11,8 m / NXNT 13,4 m | PKO: 151,4 m² (25% / 33%); NXNT: 81,6 m² (57% / 18%) | `building=hospital`, 2 khối kề nhau ở khu sau; app không có khối nào khớp trọn |
| 988243341 | (61,15;−78,88) 34,8×11,4 | **PKO** / **NXNT** | PKO 17,1 m / NXNT 13,6 m | PKO: 161,9 m² (27% / 41%); NXNT: 47,8 m² (33% / 12%) | Cùng cụm với 591459715 |
| 988243340 | (92,21;−53,55) 31×10,6 | **B11** (94;−68) 12×24 | **14,6 m** | 34,8 m² = 12% block / 11% OSM | OSM là khối dài Đ–T ở z≈−53,6; app B11 dài B–N ở z −80…−56 → lệch bắc ~14 m và sai hướng |
| 596808804 (`house`) | (100,84;−90,48) 28,2×14,5 | **B11** 23,5 m / **XLNT** 26,6 m | — | 7,3 m² (3% / 2%) | Công trình nhỏ góc đông nam, app không có |

### 7.2. Tổng hợp sai lệch theo 33 khối app

- **17/33 khối có giao diện tích với OSM** (A2, B4, B16, B3, A1, B8, PKC1, B6, KD, B7, ĐT, C14, B9, PKO, XLNT, B11, NXNT) — nhưng phần lớn chỉ chồng lấn một phần, không khớp trọn.
- **16/33 khối không giao mét nào với OSM:** A6, HM, BV, TH, PKK, PCCC (cả dãy mặt tiền), ST, CT, PKC2, B12, B5, B13, TN, TB, GAS, TD.
  - Nhóm mặt tiền A6/HM/BV/TH/PKK/PCCC, nhà xe PKC2, khu kỹ thuật TN/TB/GAS/TD, B5, B13, B12, ST, CT: OSM **không map** (có thể là công trình nhỏ/mái che/nhà tạm hoặc OSM thiếu) → không kết luận app sai, chỉ kết luận **OSM không xác minh được**.
  - Riêng **B5 (Khoa Ung bướu, 48;−30)** và **B12** không có polygon OSM nào gần hơn 29,8 m / 18,4 m; nếu B5 là toà nhà lớn 36×16,5 thì OSM đang thiếu.
- **Các lệch tâm lớn nhất (tâm OSM vs tâm app):** B6 **14,1 m**, B3 **14,2 m** (OSM nặng hơn về phía nam), B11 **14,6 m** + sai hướng (Đ–T vs B–N), B8 **10,0 m**, ĐT 8,4 m, B16 4,0 m (nhưng thiếu diện tích), B9 5,4 m, B7 2,7 m.
- **Kích thước:** OSM cho thấy B3, B7, B9, B6, B8, A1, B16 đều **lớn hơn** hình chữ nhật app (B3 48×30 vs 44×22; B16 32×22 vs 26×8; A1 30×39,6 vs 24×22; B7 60×19,2 vs 52×16,5); B6/B8 app dài hơn OSM một chút về X nhưng lệch bắc.
- **Hình dạng:** nhiều polygon OSM có cạnh bậc/L (590631145 9 đỉnh; 590631140 13 đỉnh; 590631137 5 đỉnh…), app dựng hộp chữ nhật đơn giản. Nếu muốn thay footprint thật, dùng trực tiếp `campusBuildings[].pts`.
- **Số tầng/mái/màu:** OSM không có → không đối chiếu được; giữ nguyên nguồn sơ đồ chính thức của app.

### 7.3. Đối chiếu đường nội viện OSM với mạng `ROAD_NODES/INTERNAL_EDGES` (58 node, 54 cạnh)

- **Cạnh đông (x≈75–77):** OSM W590433633 chạy x≈75,1–75,3 từ z=−107 tới +89, rồi bẻ ngang. App: `ring_se(77;−100) → spine_e2/ave*_e2 (77;−49…55) → g2_inside(77;83)` → **khớp 1,8–1,9 m** ở các nút ave2_e2, ave3_e2, ave4_e2, spine_e2, g2_inside; `ring_se` lệch 1,9 m; `ave4_e2→corr_pko_xlnt_n` 1,4 m. Tốt.
- **Cạnh trước (z≈86–89):** OSM đi `[75.26,89.16] → [-10.89,87.25] → [-87.51,85.56]`. App `ave1_*` ở z=80 → lệch 6,7–8,7 m về phía nam (app đặt đại lộ trong viện sâu hơn thực tế ~7 m). `hon_non_bo_s(−5;88)` khớp 0,6 m với OSM; `g2_inside(77;83)` lệch 1,7 m; `g1_inside(−5;96)` lệch 6,0 m; `hon_non_bo(−5;72)` lệch 15,4 m.
- **Cạnh tây (x≈−87,5…−90,3):** OSM đi gần thẳng từ `(−87.51;85.56)` xuống `(−90.27;−104.48)`. App: `ave1_w2(−96;80)` lệch 8,4 m; `spine_w2(−96;55)` 8,1 m; `ave2_w2(−96;31)` 7,7 m; `ave3_w2(−96;−11)` 7,1 m; `ave4_w2(−96;−49)` 6,5 m; `ring_nw(−96;−100)` 5,8 m. → App đặt trục biên tây ở x=−96, **lệch ~6–8 m ra ngoài** so với service OSM (x≈−88…−90).
- **Trục ngang giữa z≈−45 (W590433634):** App `ave4_*` ở z=−49 → lệch 2,4–7,9 m (ave4_w2 6,5; ave4_w1 3,7; ave4_c 3,2; ave4_e1 2,4; ave4_e2 1,8; corr_b7_b5_s→ave4_e1 0,6). → Nên dời `ave4` từ z=−49 lên z≈−45 và kéo dài tới x≈−89,4.
- **Nhánh cụt W959126023 (z≈17–18, x 75,2→32,4):** App **không có cạnh nào tương ứng**; ngược lại nhánh này chạy xuyên qua hình chữ nhật B6 của app (B6 app z 3,75…20,25; x 14…62) — thêm bằng chứng B6 app đặt lệch bắc ~14 m. Nếu giữ B6 theo OSM thì nhánh này là lối vào giữa B6 (thực) và dãy nhà phía sau.
- **W1220410889 (x≈−11, z 87,25→120,62):** App có `ccl_g1_curb(−5;116) → g1_inside(−5;96) → hon_non_bo_s(−5;88)`; lệch ~6 m về phía đông so với trục OSM x≈−11. Nên dùng x=−11 cho trục Cổng 1.
- **Đường vành đai z=−100 của app:** OSM **không có** cạnh nối ngang phía sau; chỉ có hai đầu service tại (−90,27;−104,48) và (75,13;−107,20) nằm trên An Dương Vương. App tự nối `ring_nw…ring_se` ở z=−100, lệch bắc ~3,4–7,2 m so với tim An Dương Vương (z≈−103…−107) và **không có** dữ liệu OSM cho đoạn giữa (có thể là đường nội bộ chưa map hoặc không tồn tại — cần ảnh vệ tinh). `ring_c(−5;−100)` cách service gần nhất 54,2 m; `ring_w1(−56;−100)` 34,2 m; `ring_e1(52;−100)` 23,1 m → phần lớn “vành đai” app là giả định.
- **Kết luận chung:** 12/54 cạnh app nằm trong ≤4 m của service OSM, 24/54 trong ≤8 m, 34/54 trong ≤15 m, 20/54 >15 m (chủ yếu là các trục ngang z=31, z=−11, z=−49… do OSM không map đường nội bộ giữa viện).

## 8. Đối chiếu `src/data/realOsmContext.ts` (dữ liệu nướng sẵn)

| Hạng mục | Baked | OSM sống (cùng vùng) | Kết luận |
|---|---|---|---|
| Nhà trong khuôn viên | **0/14** | 14 polygon | **Thiếu toàn bộ** toà bệnh viện. `REAL_SURROUNDING_BUILDINGS` chỉ gồm nhà dân/quanh viện; `HospitalScene3D.tsx:1947` chỉ vẽ baked → 3D không có toà OSM nào trong viện |
| Tổng nhà | 120 | 128 trong bbox (thiếu 8 thêm ngoài bbox) | Baked thiếu các toà trong viện + vài nhà dân |
| Đường | 69 | 63 trong bbox + đường xa | Baked **thiếu 4 way service/quan trọng:** W590433634 (trục ngang z≈−45), W959126023 (nhánh z≈17), W988920797 (chiều còn lại Cầu Hữu Nghị); thiếu cả W590364099 Phan Đình Phùng, W591691822, W591691824, W959125623 |
| Hình học đường | Bị cắt cụt | Đầy đủ | CCL 29→15 điểm (mất đoạn x>427 và đoạn xa); THD 28→13 và 25→12; Đê Đà Giang 40→13; Nguyễn Đình Chiểu 51→24; An Dương Vương 14→9; Cầu Hữu Nghị 4→2 và 3→0; Tôn Đức Thắng 113→14; pedestrian 25→9. Tổng 16 way bị giảm số điểm |
| `width` | Tự gán: secondary 14; tertiary 11; residential 7,5; service 5,5; secondary_link 9; tertiary_link 8 | OSM **không có `width`** cho bất kỳ đường nào trong vùng | Là mặc định ước lượng của app, cần ghi chú rõ; không trích dẫn như dữ liệu OSM |
| `bridge` | Chỉ W502991289, W988862001, W1116483431, W1476165380, … | Khớp cho các cầu đã có; W502991289 `bridge=yes` ✓ | OK |
| POIs | 7 điểm | Không có bãi xe/cổng/cây xanh | OK cho tiện ích quanh viện; không giúp gì cho bố trí nội viện |

## 9. Đề xuất dữ liệu mới dùng được ngay (đã xuất trong `osm-campus.json`)

Cấu trúc JSON (toạ độ `pts: [[x,z],…]` là **mét local**, kèm `wgs84` gốc `[lat,lng]`):

```
{ schemaVersion, source{...}, fetchedAt, units, localOrigin{lat,lng,bearingDeg,formula,inverse},
  queries, hospitalParcel{osmWayId,tags,areaM2,pts,wgs84},
  roads:[{id,name,highway,lanes,widthM|null,widthTagPresent,oneway,onewayEffective,surface,lit,bridge,layer,
          dualCarriageway|null,divider|null,lengthM,pts,wgs84}],   // 67 way, gồm 4 service nội viện
  serviceRoads:[...], parking:[], gates:[], footways:[], barriers:[], entrances:[],
  amenities:[...], treesWater{...},
  campusBuildings:[{id,name|null,building,levels:null,areaM2,centroid,bboxXZ,pts,wgs84}],  // 14 polygon
  surroundingBuildingsNearby:[{id,name,building,center,pts,wgs84}],                         // 27 nhà gần viện
  appComparison{parcelVsAppBaked, blocks:[{id,app{x,z,w,d,...},centerInsideOsm,nearestOsmCentroid,overlaps}], bakedContextGaps{...}},
  appInternalNetwork{nodes,edges} }
```

**Đề xuất hành động cụ thể (ưu tiên):**

1. **Bổ sung 14 polygon `campusBuildings` vào dữ liệu dựng 3D** thay vì chỉ dùng baked; tối thiểu thêm 12 khối `building=hospital` (có thể giữ tên/số tầng từ sơ đồ chính thức, nhưng hình học lấy OSM).
2. **Sửa vị trí/kích thước các khối lệch lớn:** B6 → tâm ≈(37,7;−2,1), 51,5×18; B8 → (−47,2;2,1), 51,9×18,1 (PKC1 không được nằm trong B8); B9 → (−5,0;−62,6), 59,2×19,2; B3 → (−5,2;40,8), 48,1×30 (hoặc polygon bậc); B7 → (−4,6;−27,4), 60×19,2; B11 → (92,2;−53,6), 31×10,6 hướng Đ–T; B16 → (−67,4;40,5), 32,1×22,1. Cân nhắc gộp/định vị lại A2–B4 theo polygon W591473116 và W590631144; ĐT–C14 theo W591459717; cụm PKO/NXNT theo W591459715 + W988243341.
3. **Vẽ đường theo dữ liệu thật:** dùng `roads` thay hình học cắt cụt; thêm 4 service + An Dương Vương; dời `ave4` lên z≈−45, trục biên tây về x≈−89, đại lộ trước về z≈87–89, trục Cổng 1 về x≈−11.
4. **Sửa mô hình Cù Chính Lan:** bỏ giả định 2 làn z=123/136 và “median cut”; dùng 1 tim đường OSM (z≈119,4–128,6), hai hướng cùng bám tim; Cổng 1 tại x≈−11 (nối `[-11.16,120.62]→[-10.89,87.25]`); không khẳng định Cổng 2/Cổng sau từ OSM khi chưa có ảnh.
5. **Sửa THD:** dùng 11 node W1300853903; bỏ node `thd_mid`/`thd_south` sai vị trí; cổng sau thực tế đi từ nút THD×An Dương Vương `(-132,65;−103,06)` theo An Dương Vương 42,4 m tới đầu service tây `(-90,27;−104,48)`.
6. **Không sửa** `REAL_HOSPITAL_PARCEL_LOCAL` (đã khớp ≤0,07 m). Nếu muốn chính xác hơn, dùng trực tiếp `hospitalParcel.pts`/`wgs84` trong JSON (7 điểm, gồm điểm khép).

## 10. Điều chưa xác minh được / giới hạn

- Không có dữ liệu OSM cho **bãi đỗ xe PKK/PKC1/PKC2/PKO, cổng, barrier, cây xanh, hòn non bộ, vỉa hè, footway, biển báo, chiều lưu thông nội viện** → mọi mô tả các hạng mục này cần nguồn khác (ảnh vệ tinh, sơ đồ chính thức, khảo sát thực địa; xem nghiên cứu 05).
- OSM không ghi `building:levels`, tên toà, màu, mái → không xác minh được số tầng hay chức năng từng toà; ánh xạ OSM↔mã khối (B3, B6, B7, B8, B9, A1, B5…) ở §7.1 là **suy luận theo vị trí/tương quan**, trừ các trường hợp rõ ràng (KD, ĐT, B16).
- Việc OSM không có polygon cho A6/HM/BV/TH/PKK/PCCC/ST/CT/PKC2/B5/B12/B13/TN/TB/GAS/TD không chứng minh các khối này không tồn tại.
- “Đường vành đai” phía sau (z≈−100) không có trong OSM; không xác định được từ OSM liệu có đường nội bộ nối hai đầu service hay không.
- Vị trí Cổng 2 (x=77) và toàn bộ lưu thông xe máy/ô tô trong viện không thể xác minh bằng OSM.
- Dữ liệu OSM có thể đã thay đổi sau `timestamp_osm_base` (2026-12-21T19:40–19:53Z).
