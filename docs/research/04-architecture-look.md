# 04 · Kiến trúc, diện mạo thật & Art Direction 3D — BVĐK Hòa Bình

> **Người thực hiện:** res-arch (task-13) · **Ngày khảo sát:** 22/12/2026 (giờ máy)
> **Phạm vi:** chỉ ghi tệp này. Không sửa mã nguồn, không đụng dev server, không deploy.
> **Mục tiêu:** thay "hộp trắng AI" bằng một bệnh viện công lập Việt Nam có thật — bằng bằng chứng ảnh tải trực tiếp từ kênh chính thức, không bịa nguồn.

---

## 0. TL;DR — 9 kết luận đắt giá nhất

1. **Ảnh thật đã xem được 15+ ảnh** từ website chính thức `hoabinhhospital.org.vn` (banner + trang Giới thiệu) và thumbnail kênh YouTube chính thức `@BenhVienDaKhoaTinhHB` (xác minh tiêu đề bằng oEmbed). Không có ảnh nào là ảnh chụp toàn cảnh sắc nét từng khối; **không có ảnh xác nhận từng tòa A1/A2/B3…**, nên mọi mô tả theo khối dưới đây đều ghi rõ **[ẢNH THẬT]** hay **[SUY LUẬN]**.
2. **Ảnh thật mạnh nhất về ngoại thất/nội viện** là thumbnail video *"Bệnh viện Đa khoa tỉnh Hòa Bình · 77 năm xây dựng và phát triển (1948–2025)"* (`9M5R5De0geg`): sân nội bộ nhựa đường xám có vạch vàng mờ, bồn cây cắt tỉa + ghế đá dưới tán cây, **ghế nhựa xanh dương**, khối nhà thấp tầng **màu xanh bạc hà/trắng ngà, hành lang hở cột vuông trắng, cửa kính khung trắng**, đèn LED đỏ trên cửa, kiosk tự phục vụ màu đỏ rượu vang + mũi tên vàng, nhân viên mặc đồng phục **xanh ngọc (teal)**. Đây chính là "chất Việt Nam công lập" đang thiếu trong 3D.
3. **Ảnh thật ngoại thất thứ hai** (`rOlPFAvQuNY`, video *Khám sức khỏe doanh nghiệp*): hiên nhà cột vuông trắng/ivory, cửa kính khung tối, tường chân ốp trắng, bậc tam cấp đá xám, **chậu hoa giấy (bougainvillea) tím hồng trong chậu đất nung**, bụi cây cắt hình cầu, nền lát gạch be-xám, ghế băng, tán cây lớn.
4. **Nội thất thật (ảnh thumbnail video khoa):** gạch men trắng bóng ô vuông ở phòng bệnh/ít nhất 2 phòng mổ; phòng mổ cũ ốp gạch xanh lá; lab tường xanh bạc hà nhạt/kính; sàn be; **cửa gỗ nâu sẫm**, cửa nhôm/kính trắng; tay vịn giường inox; rèm xanh nhạt; quạt treo tường; biển tên khoa nền trắng chữ đỏ. Tông chủ đạo: **trắng ngà – kem – xanh bạc hà – inox – xanh y tế**.
5. **Nhận diện thương hiệu thật:** logo tròn viền xanh dương, lõi trái tim đỏ + bàn tay + sao vàng, chữ "BỆNH VIỆN ĐA KHOA TỈNH HÒA BÌNH"; màu thương hiệu xanh dương – cam – trắng (banner App, bảng giá). Không phải xanh dương đậm kiểu tech.
6. **Hiện trạng 3D** (đã chụp headless `localhost:3000` lúc khảo sát): các khối đọc thành hộp trắng-xanh nhạt, cửa sổ kính xanh đồng nhất, mái chóp màu đỏ gạch trên vài khối, bảng tên màu đỏ/xanh dương/orange/indigo bão hòa; ánh sáng bị "wash-out", thiếu tương phản; không thấy vật liệu ốp chân, ban công, mái che, cây nhiệt đới, xe máy, người. Mã nguồn xác nhận: tường clinical `#f7f5f0`, admin `#f3f6f9`, service `#f1f3f5` (`src/scene/textures.ts:438-444`), kính gradient xanh `#1e4e6e→#4789b0` (`textures.ts:476-486`), ngói `#cf5c49` (`textures.ts:364`), biển khối đỏ `#b91c1c`/xanh `#0369a1`/cam `#9a3412`/indigo `#4338ca` (`textures.ts:37-42`).
7. **Điểm sáng đã có trong code** không nên phá: kính có gradient phản chiếu, có gờ slab, có điều hòa treo tường trong texture, mái ngói texture, biển chữ nổi, mở mái cutaway để xem mặt bằng. Vấn đề không phải "thiếu chi tiết" mà là **sai bảng màu, sai tỷ lệ tương phản, thiếu lớp kiến trúc Việt Nam (hiên/cột/ốp chân/mái che/ban công/cây) và thiếu dấu vết thời gian**.
8. **Art direction cốt lõi:** chuyển từ "white + blue glass + saturated badges" sang **kem-vàng bơ/ivory ấm + chân ốp granite xám đậm hoặc gạch trắng + kính xanh lục phản chiếu + nhôm nâu/trắng + lưới hoa sắt vàng + mái tôn xanh/ngói đỏ trầm + inox + mảng xanh nhiệt đới + đồng phục teal**. Chi tiết bảng hex/roughness/metalness ở §6.
9. **Phát hiện dữ liệu:** banner chính thức nhắc **"Quầy hướng dẫn người bệnh – Tầng 1 nhà A5"** → có **Nhà A5** trong đời thực nhưng `hospitalData.ts` không có khối A5. Cần xác minh thực địa (task-10) và bổ sung. Video "Giới thiệu" thật (`z3uoTwtuowU`, oEmbed: *GIỚI THIỆU BỆNH VIỆN ĐA KHOA TỈNH HÒA BÌNH (ENG SUB)*) khớp; nhiều video khoa khớp; riêng `u346db8zChQ` là *Khoa Hồi sức Tích cực 1* (không phải "toàn cảnh nhà B3"), `G052ovTxe8U` là *Khoa Ngoại Tổng hợp*, `9uxUAxDXfOA` là *Phẫu thuật nội soi mũi xoang* — không nên dùng làm ảnh minh họa kiến trúc B3/B8/B6.

---

## 1. Phương pháp & nguồn

### 1.1 Đã truy cập được
| Nguồn | Kết quả |
|---|---|
| `http://hoabinhhospital.org.vn` | **200**, ~172 KB, `<title>Bệnh viện Đa khoa Hoà Bình</title>` (HTTPS báo lỗi chứng chỉ TLS → dùng HTTP để đọc). Lưu `%TEMP%\bv-arch-imgs\home.html`. |
| `http://benhviendakhoatinhhoabinh.vn` và `www.…` | **200**, redirect `/home/`, cùng nội dung → tên miền mới đã hoạt động song song (không thấy được trong HTML chính vì banner là ảnh). HTTPS cũng lỗi chứng chỉ. |
| `/help/gioi-thieu-benh-vien-id5`, `/help/so-do-benh-vien-id2`, `/help/lien-he-id1` | 200; trang giới thiệu có 2 ảnh; trang sơ đồ có 1 ảnh. |
| YouTube kênh chính thức `https://www.youtube.com/@BenhVienDaKhoaTinhHB/videos` | 200, lấy được 30 `videoId` mới nhất (không nằm trong repo). |
| `https://www.youtube.com/oembed?...` | Xác minh tiêu đề thật của 35 video (gồm toàn bộ 28 `id` trong `src/data/youtubeVideos.ts` + các id tour + video mới). |
| `https://i.ytimg.com/vi/<id>/hqdefault.jpg` & `maxresdefault.jpg` | Tải 28 thumbnail của dữ liệu + 30 video mới + 6 tour về `%TEMP%\bv-arch-imgs\vy\`, `\yt\`. |
| Bing Images / Bing News RSS / Google News RSS / DuckDuckGo | Bing Images trả kết quả rác ("màu taupe") khi hỏi tên bệnh viện; News RSS chủ yếu ra tin cũ 2017–2018 (sự cố chạy thận) và tin không liên quan; **không thu được ảnh báo chí mới về công trình**. |
| Overpass (OSM) cho `way 988243339` + bán kính 300–380 m | **Thất bại**: overpass-api.de timeout/406, kumi.systems trả 0 phần tử. **Không có `building:levels`, `roof:shape`, `building:colour` nào được xác minh.** |
| Google Maps / Street View | Không truy cập trong khung giờ này. |
| Playwright headless (Chrome `--use-angle=swiftshader`) | Chụp được mô hình hiện tại `%TEMP%\bv-arch-imgs\cur3d_01.png` (1440×900), 1 canvas, 0 lỗi console. |

### 1.2 Ảnh thật đã tải và **xem trực tiếp** (`read_image`)
Tất cả nằm ngoài repo, trong `%TEMP%\bv-arch-imgs\` (đường dẫn đầy đủ `C:\Users\ADMIN\AppData\Local\Temp\bv-arch-imgs\`). Đây là bằng chứng có thể mở lại.

| # | Tệp tạm | URL gốc | Nội dung thật đã thấy |
|---|---|---|---|
| A1 | `home_4.jpg` (và `aerial_enhanced.jpg` đã tăng tương phản) | `http://hoabinhhospital.org.vn/data/banner/cao1753930612.jpg` | Banner trang chủ; nền là **ảnh chụp từ trên cao khuôn viên** bị phủ mờ làm nền chữ. Nhận diện được: nhiều khối nhà trung tầng màu trắng/kem xếp tầng, phía tiền cảnh có khối mái bằng/sân bê tông, vài mái tối màu; **xung quanh là nhà dân mái ngói đỏ dày đặc + nhiều cây xanh**. Ảnh gốc đã fade nên **không đủ nét gán từng khối theo mã A/B**, không đọc được số tầng chắc chắn. |
| A2 | `home_6.jpg` | `http://hoabinhhospital.org.vn/data/banner/qlf1753931942.jpg` | Poster "NỘI SOI DẠ DÀY, ĐẠI TRỰC TRÀNG GÂY MÊ" (nền trắng, chữ xanh); ảnh tròn giữa là **phòng nội soi thật**: tường trên màu **vàng kem nhạt**, chân tường ốp **gạch trắng**, cửa sổ khung trắng có **lưới hoa sắt vàng** trang trí, cửa trắng, điều hòa treo tường, ekip mặc đồ xanh. Chân poster: "Quầy hướng dẫn người bệnh – Tầng 1 nhà A5". |
| A3 | `2018-5-3-135329.jpg` | `http://hoabinhhospital.org.vn/upload_images/files/2018-5-3-135329.jpg` (trang Giới thiệu) | **Ảnh thật phòng chẩn đoán hình ảnh** (máy Siemens): tường ốp **gạch men trắng bóng ô vuông từ sàn tới trần**, sàn gạch lớn xám ngà, **vạch dán vàng** kẻ ô trên sàn quanh máy, xe/tủ inox, thùng rác xanh–vàng, khăn trải xanh. |
| A4 | `2018-5-3-135247.png` | `http://hoabinhhospital.org.vn/upload_images/files/2018-5-3-135247.png` | **Phối cảnh kiến trúc (render), không phải ảnh chụp**: nhà 4 tầng màu kem, mái bằng, ban công/ô văng ngang, dãy cửa sổ rộng, lối vào kính, chiếu sáng ban đêm, bãi cỏ + tường thấp. Upload 2018-05-03, trang không ghi rõ công trình nào → **không dùng để khẳng định tòa nào**. |
| V1 | `vy/9M5R5De0geg.jpg` | `https://i.ytimg.com/vi/9M5R5De0geg/maxresdefault.jpg` · video `https://www.youtube.com/watch?v=9M5R5De0geg` (*Bệnh viện Đa khoa tỉnh Hòa Bình · 77 năm xây dựng và phát triển (1948–2025)*) | **Ảnh ngoại thất + sân vườn thật, giá trị nhất.** Chi tiết ở §3.1. |
| V2 | `vy/rOlPFAvQuNY_max.jpg` | `https://i.ytimg.com/vi/rOlPFAvQuNY/maxresdefault.jpg` · video *KHÁM SỨC KHOẺ DOANH NGHIỆP TẠI BỆNH VIỆN ĐA KHOA HÒA BÌNH* | **Hiên/cửa vào thật** + cảnh quan chậu hoa. Chi tiết §3.2. |
| V3 | `vy/NAbEq5kYMVw.jpg` | video *Giới thiệu Bệnh viện Đa khoa tỉnh Hòa Bình (Bản tiêu chuẩn)* | Phòng xét nghiệm: tường **xanh bạc hà rất nhạt**, tủ trắng, vách kính, nhân viên mũ xanh. |
| V4 | `vy/-7FT6WlSqR4.jpg` | video *Bệnh viện Đa khoa tỉnh Hòa Bình xây dựng bệnh viện đa khoa hoàn chỉnh* | Phòng mổ: **tường ốp gạch xanh lá/trắng**, đèn mổ, khăn phẫu thuật xanh dương, cọc truyền inox. |
| V5 | `vy/r4JCpRcU8O8.jpg` | video *Phóng sự toàn cảnh Bệnh viện Đa khoa tỉnh Hòa Bình* | Hậu cảnh phòng bệnh: **gạch men trắng bóng ô vuông**, tay vịn giường inox, chăn xanh; tiền cảnh là bệnh nhi. |
| V6 | `vy/k7IX96yUk_c.jpg` | video *Khoa Vi sinh · Hệ thống xét nghiệm hiện đại Tầng 2 Nhà B3* | Lab thật: tường trắng/ngà, **cửa gỗ nâu sẫm**, bàn đá trắng có chậu rửa, tủ kính, poster màu, thùng vàng, ghế inox, trần trắng. |
| V7 | `vy/_hX_jsDaLLE.jpg` | video *Khoa Chẩn đoán Hình ảnh* | Bảng điều khiển X-quang trắng, tường kem, đèn báo đỏ, logo tròn trên tường. |
| V8 | `vy/8erijpgC9Vk.jpg` | video *Tán sỏi thành công ca gù vẹo cột sống nặng…* | Phòng mổ hiện đại: trần kín đèn, khăn xanh ngọc, tường trắng/ngà, tủ inox. |
| V9 | `vy/3jZXSimNj20.jpg`, `vy/8h-6E1DAeb8.jpg`, `vy/PuIbcxuHM3s.jpg` | các video khám bệnh/khoa | Phòng khám: tường kem/trắng, cửa sổ khung trắng sáng, rèm xanh nhạt, tủ trắng, **quạt treo tường**, cửa gỗ nâu. |
| V10 | `vy/5nk_KkIb6nI.jpg` (id ngoài repo), `yt/9M6jWk7JkDE.jpg` | video thanh toán QR, cải cách hành chính | Quầy giao dịch: mặt bàn **giả gỗ vàng nâu**, vách kính khung inox; lab bàn xanh lá, màn hình đen. |
| V11 | `vy/Ul6E3oMIFPA.jpg`, `vy/zwzKo56gJnI.jpg` | video App đặt lịch, bảng giá | **Nhận diện thương hiệu:** logo tròn xanh dương + trái tim đỏ/bàn tay; bảng giá header xanh dương, số tiền cam; nhân viên mặc teal/áo trắng viền xanh. |
| — | 30 thumbnail video mới (`yt/*.jpg`) | kênh chính thức | Phần lớn là poster truyền thông/đồ họa; chỉ số ít có ảnh nội thất thật (V3–V10 ở trên). |

### 1.3 Điều **không** xác minh được (nói thẳng)
- Không có ảnh chụp riêng từng tòa A1, A2, A6, B3, B4, B5, B6, B7, B8, B9, B11, B12, B13, B16, KD, TH, CT, ST, HM, BV, PCCC, PKK, PKC1/2, PKO, ĐT, C14.
- Không có ảnh cổng chào, tên cổng, tường rào, nhà bảo vệ, Hòn non bộ, cột cờ, nhà tang lễ. Các mục này ở §4–§5 **hoàn toàn là [SUY LUẬN]** từ: vị trí/vai trò trong `hospitalData.ts`, ảnh V1–V2, và kiến thức kiến trúc bệnh viện công lập VN; **không phải mô tả thực tế đã kiểm chứng**.
- Không có OSM tags. Không có Google Street View. Không xác minh được năm xây dựng từng khối hay vật liệu thật (sơn/ốp/gạch) của từng khối.
- Số tầng "thực" = số tầng trong `hospitalData.ts` (nguồn ghi là "sơ đồ chính thức"), nhưng ảnh chính thức không đối chiếu được từng tòa. Các banner nhắc tới **A5** (không có trong dữ liệu 33 khối) và **A6** → danh sách khối có thể còn thiếu.

---

## 2. Đối chiếu nhanh mô hình hiện tại (bằng chứng mã nguồn + ảnh chụp)

| Hạng mục | Hiện tại (code) | Dẫn chứng | Hệ quả thị giác |
|---|---|---|---|
| Màu tường | Clinical `#f7f5f0`, admin `#f3f6f9`, service `#f1f3f5` — gần như trắng, na ná nhau | `src/scene/textures.ts:438-444` | 3 nhóm chức năng đọc như một; trên nền trời sáng + sương mờ thành "hộp trắng". |
| Cửa sổ | Kính gradient xanh `#1e4e6e → #2b6d96 → #4789b0 → #1a3f59`, mullion nhôm trắng `#e2e8f0`, 3 pane/ô, đa số ô giống nhau | `textures.ts:476-500` | Dãy kính xanh đều tăm tắp kiểu văn phòng/tech; thiếu kính trong, rèm, lưới hoa sắt, ô cửa mở. |
| Màu nhóm | Chỉ phân biệt bằng **màu bảng hiệu**: đỏ `#b91c1c`, xanh `#0369a1`, cam `#9a3412`, indigo `#4338ca` | `textures.ts:37-42`, `86-95` | Bảng màu "dashboard" bão hòa, không giống biển bệnh viện công. |
| Mái | `roofType: hipped` → ngói đất nung `#cf5c49`; `flat`; `shed` cho nhà xe/căng tin | `textures.ts:358-364`; `hospitalData.ts` từng khối | Đỏ gạch tươi trên khối trắng tạo tương phản mạnh kiểu "mô hình đồ chơi". |
| Mở mái | Mọi khối ≥2 tầng dùng mặt trên là **mặt bằng cutaway** (`openInteriorTex`), không có mái thật; chỉ khối 1 tầng `shed` mới có mái | `src/scene/HospitalScene3D.tsx:1337-1362, 1400-1430, 1808-1830` | Đây là tính năng cố ý ("33 khối mở mái") — **không được phá**; nhưng cần làm viền mái/parapet dày, màu mái để khối không thành "hộp mở nắp". |
| Mái che / hiên | Có khối đế/cửa chính, mái che một số nơi (porch) nhưng nhỏ, màu trắng; chưa có mái tôn xanh, mái polycarbonate, mái hiên vòm | Khảo sát ảnh `cur3d_01.png`; `HospitalScene3D.tsx` quanh 1400 | Thiếu bóng đổ, thiếu "bậc tam cấp + hiên cột" đặc trưng. |
| Cây xanh | Cây thân thẳng tán tròn kiểu cọ/cau cách điệu (`trunkMat #82654a`, tán `#2f7d3a/#229944/#166534`), bãi cỏ `lawnTex` | `HospitalScene3D.tsx:269-277, 771-821` | Xanh đều, ít tán rộng nhiệt đới, không có hoa giấy, bụi cắt tỉa, bồn cây, ghế đá. |
| Xe cấp cứu | Có mô hình: thân trắng `#ffffff`, sọc đỏ `#dc2626`, kính `#0f172a`, đèn xanh `#0284c7`/đỏ `#ef4444` | `HospitalScene3D.tsx:191-203` | Đúng hướng; cần đặt đúng vị trí + thêm xe máy, xe đẩy, người. |
| Ánh sáng | Hemi `#e0f2fe/#9ab094` 0.85, sun `#fff5e4` 1.45, fill xanh `#c7e0ff` 0.42; fog `#d6e9fa` | `HospitalScene3D.tsx:590-646` | Tổng sáng cao + fill xanh → mất khối, trắng bệch. |

**Ảnh chụp `cur3d_01.png` (góc Toàn cảnh, ban ngày):** thấy rõ các khối hình hộp trắng ngà, dãy cửa kính xanh nhạt lặp đều; một số khối có mái chóp đỏ gạch; vài "thẻ" đỏ/xanh dương đậm gắn trên đỉnh khối; tháp kính xanh đậm (lõi thang); cây xanh kiểu cách điệu; nền sân xám nhạt; bóng đổ yếu; tổng thể giống mô hình quy hoạch trừu tượng hơn là bệnh viện tỉnh. Mô hình đã có nỗ lực (kính gradient, gờ sàn, biển chữ) nhưng **chưa có "chất" bệnh viện công lập VN**.

---

## 3. Bằng chứng ảnh thật chi tiết

### 3.1 V1 — `9M5R5De0geg` (video 77 năm): sân nội viện & khối nhà hành lang hở
Ảnh thật, rõ nét, đã xem maxres 1280×720 (`vy/9M5R5De0geg.jpg`). Mô tả trung thực:
- **Tiền cảnh:** nhân viên mặc bộ vest **xanh ngọc/teal** trao hồ sơ cho người bệnh mặc áo tím; bên trái là **ghế nhựa xanh dương** xếp trước ghế băng gỗ/kim loại màu tối; một dải **cỏ nhân tạo xanh** dưới chân; sát mép phải là **kiosk tự phục vụ màu đỏ rượu vang** trang trí mũi tên chữ V màu vàng, màn hình trắng; sau lưng là vách kính khung nâu đậm.
- **Trung cảnh:** đường nội bộ trải **nhựa asphalt xám** hơi bạc màu, có **vạch kẻ vàng mờ**; bó vỉa bê tông thấp; **bồn cây nổi** được cắt tỉa gọn (hàng rào cây xanh thấp) quanh một **cây tán rộng**; dưới gốc có **ghế đá/bê tông** hai người ngồi nghỉ; thùng rác xanh–vàng; một người mặc áo trắng đi bộ.
- **Hậu cảnh:** khối nhà thấp tầng (1–2 tầng) chạy ngang: tường **trắng pha xanh bạc hà rất nhạt**, **cột vuông trắng** tạo hành lang hở/veranda phía trước, cửa sổ khung trắng kính tối, **đèn LED chữ đỏ** phía trên cửa, bảng chữ đỏ trên tường, bình chữa cháy đỏ, người mặc áo blouse trắng đi trong hành lang. Mái bằng có diềm; cây xanh phủ phía trên.
- **Không xác định được** đó là khối nào (A2? A6? khu khám cũ?) vì ảnh cận cảnh, không có biển mã khối.

**Bài học cho 3D:** đây là "bộ gen" cần đưa vào: màu trắng-xanh bạc hà nhạt + cột hiên trắng + hành lang hở; đường nhựa xám có vạch vàng mờ; bồn cây + ghế đá + tán cây; ghế nhựa xanh; kiosk đỏ-vàng; cỏ nhân tạo; người & áo teal.

### 3.2 V2 — `rOlPFAvQuNY` (Khám sức khỏe doanh nghiệp): hiên vào & chậu hoa
Ảnh thật (`yt/rOlPFAvQuNY_max.jpg`, 1280×720):
- **Kiến trúc:** hiên trước nhà với **cột vuông lớn màu trắng ngà**; sau hiên là hệ **cửa kính khung tối (đen/nâu xám)**, tường chân ốp **gạch trắng**; bậc lên bằng **đá xám**; tay vịn kim loại/inox; bảng chữ nền đỏ–chữ vàng gắn trên tường phía trái (không đọc rõ chữ); logo tròn trắng-xanh-đỏ in ở góc ảnh (đồ họa của video).
- **Cảnh quan:** sân lát **gạch be–xám**; chậu lớn **hoa giấy tím hồng** trong chậu đất nung có chân; bụi cây xanh cắt tròn; ghế băng; cây lớn phía sau; người mặc áo trắng/teal đứng bên trong.

**Bài học:** màu tường thật ngoài trời là **trắng ngà/ivory ấm**, không phải trắng tinh; nhấn bằng chậu hoa giấy + bụi cầu + bậc đá; cửa kính khung tối.

### 3.3 Nội thất (dùng cho cutaway, texture mặt bằng, tông màu tổng thể)
| Ảnh | Không gian | Vật liệu/màu thật |
|---|---|---|
| A2 (`home_6`) | Nội soi | tường trên vàng kem nhạt; chân gạch trắng; lưới hoa sắt vàng; cửa trắng; điều hòa trắng |
| A3 (`2018-5-3-135329`) | Chẩn đoán hình ảnh | gạch trắng bóng ô vuông tường; sàn xám ngà; vạch vàng; inox; xanh–vàng |
| V3 (`NAbEq5kYMVw`) | Xét nghiệm | xanh bạc hà nhạt; tủ trắng; vách kính; mũ xanh |
| V4 (`-7FT6WlSqR4`) | Phòng mổ cũ | gạch xanh lá/trắng; khăn xanh dương; inox |
| V5 (`r4JCpRcU8O8`) | Phòng bệnh | gạch trắng bóng ô vuông; inox; chăn xanh |
| V6 (`k7IX96yUk_c`) | Lab Vi sinh | trắng/ngà; cửa gỗ nâu sẫm; bàn trắng; thùng vàng; poster màu |
| V8 (`8erijpgC9Vk`) | Phòng mổ hiện đại | trắng/ngà; khăn xanh ngọc; inox; đèn trần |
| V9 | Phòng khám | kem; cửa sổ trắng; rèm xanh nhạt; quạt treo tường; cửa gỗ nâu |
| V10 | Quầy giao dịch | mặt bàn giả gỗ vàng nâu; vách kính inox |

### 3.4 Nhận diện thương hiệu (từ V11 + logo trong V1/V2)
- Logo tròn: vòng xanh dương, chữ vàng/trắng "BỆNH VIỆN ĐA KHOA TỈNH HÒA BÌNH", trái tim đỏ + bàn tay + sao vàng.
- Màu: xanh dương tươi `#1F8FCB`–`#2B9AD6`, cam `#F08A24`, trắng, đỏ tim `#D9262E`, vàng sao `#F2C230`.
- Ứng dụng thật: header bảng giá xanh dương, số tiền cam; đồng phục teal `#3FC1BE`-ish (V1) hoặc áo trắng viền xanh; mũ xanh.
- **Không** dùng indigo/tím, không dùng đỏ tươi `#dc2626` kiểu cảnh báo cho mọi bảng tên.

### 3.5 Video: tiêu đề thật so với dữ liệu repo (oEmbed, 22/12/2026)
| `id` trong repo | Tiêu đề repo | Tiêu đề thật (oEmbed) | Ghi chú dùng cho kiến trúc |
|---|---|---|---|
| `z3uoTwtuowU` | Giới thiệu BVĐK tỉnh Hòa Bình (Bản đầy đủ · ENG SUB) | GIỚI THIỆU BỆNH VIỆN ĐA KHOA TỈNH HÒA BÌNH (ENG SUB) | Khớp (repo thêm chữ "Bản đầy đủ"). |
| `9M5R5De0geg` | 77 năm xây dựng và phát triển | KHỚP | **Ảnh ngoại thất/sân vườn thật V1.** |
| `r4JCpRcU8O8` | Phóng sự toàn cảnh cơ sở vật chất | Phóng sự toàn cảnh Bệnh viện Đa khoa tỉnh Hòa Bình | Thumbnail là phòng bệnh (V5), không phải toàn cảnh. |
| `u346db8zChQ` | Khoa Hồi sức Tích cực 1 · Video quảng bá… (B3) | KHOA HỒI SỨC TÍCH CỰC 1 · CUỘC THI SÁNG TẠO VIDEO QUẢNG BÁ HÌNH ẢNH BVĐK TỈNH HÒA BÌNH | Khớp khoa; **không phải** video "Nhà B3 4 tầng" như tour-b3 mô tả. |
| `G052ovTxe8U` | Khoa Ngoại Tổng hợp · Khối Ngoại 5 tầng Nhà B8 | KHOA NGOẠI TỔNG HỢP · CUỘC THI… | Khớp khoa; không phải phóng sự kiến trúc B8. |
| `9uxUAxDXfOA` | Phẫu thuật nội soi mũi xoang · Khoa TMH (B6) | PHẪU THUẬT NỘI SOI MŨI XOANG | Khớp; thumbnail là ca mổ, không phải tòa B6. |
| `N4ojPOFV_ew` | Khoa Nội Tim mạch · … (B7) | KHOA NỘI TIM MẠCH · CUỘC THI… | Khớp; thumbnail là ekip y bác sĩ, không phải tòa B7. |
| `maL7QKC7-68` | Hướng dẫn khám bệnh… | HƯỚNG DẪN KHÁM BỆNH TẠI BỆNH VIỆN ĐA KHOA HÒA BÌNH | Khớp. Tour-b3 đang gán id này cho "toàn cảnh B3" → **sai mục đích**; nên dùng `z3uoTwtuowU`/`9M5R5De0geg` cho toàn cảnh. |
| 30 video mới trên kênh | (không có trong repo) | vd. `16R8qWItjzQ` Hưởng ứng Ngày Văn hóa VN; `3jZXSimNj20` Khám sức khỏe định kỳ…; `5nk_KkIb6nI` Thanh toán QR; `WxqtlmEobmY` Ngày Tiêu chuẩn Thế giới… | Có thể bổ sung nếu muốn ảnh thật mới. |

---

## 4. Mô tả từng khối

> **Quy ước nhãn:** `[ẢNH THẬT]` = đã thấy ảnh và ảnh cho biết trực tiếp đặc điểm đó. `[SUY LUẬN]` = không có ảnh riêng khối, đề xuất dựa trên công năng, số tầng/mái trong `hospitalData.ts`, ảnh thật V1–V2/V3–V10, và kiểu kiến trúc bệnh viện công lập VN. **Không có khối nào dưới đây có ảnh riêng xác nhận màu sơn/mái/biển tên** → cột "Diện mạo thật" chỉ ghi những gì suy ra; cột "Đề xuất 3D" là hướng thiết kế.

### 4.1 Nhóm A — Khối khám bệnh ngoại trú (tiền cảnh, đông người)
| Khối | Chức năng (repo) | Tầng/mái (repo) | Diện mạo thật / cơ sở | Đề xuất 3D (tóm tắt; chi tiết §6) |
|---|---|---|---|---|
| **A2** | Khoa Khám bệnh Ngoại trú | 2 tầng, mái hipped | `[SUY LUẬN + ẢNH THẬT gián tiếp V1, V2]` Khối khám đông người thường có **hiên rộng cột vuông trắng/ivory, hành lang hở hoặc sảnh kính, ghế chờ**, tường kem/vàng nhạt, chân ốp granite hoặc gạch trắng. V2 cho thấy cột ivory + cửa kính khung tối + bậc đá; V1 cho thấy khối thấp tầng xanh bạc hà nhạt + hiên cột trắng + LED đỏ. | Tường `#EFE3C8`, khối đế ốp đá `#8B8880` cao ~1,1 m; hiên cột vuông trắng ngà nhô 3–4 m có mái che; bậc tam cấp; kính khung nâu đen; bảng "KHOA KHÁM BỆNH" chữ đỏ trên nền trắng; hàng ghế nhựa xanh ngoài hiên. |
| **A6** | Khám dịch vụ (repo) | 2 tầng, phẳng | `[SUY LUẬN + ẢNH THẬT gián tiếp A2/V1/V2]` Khám theo yêu cầu/dịch vụ thường được sơn sáng hơn, sạch hơn khối cổ; banner chính thức nhắc quầy hướng dẫn người bệnh ở tầng 1 nhà A5/A6. | Tông kem sáng `#F3E8CF`, viền vàng bơ `#E3C27A`, mái che kính/polycarbonate; biển xanh dương–trắng kiểu "KHÁM THEO YÊU CẦU"; chậu hoa giấy hai bên lối vào; kiosk đỏ-vàng gần cửa. |
| **A5** | **Không có trong dữ liệu 33 khối** | — | `[ẢNH THẬT gián tiếp: banner home_6]` "Quầy hướng dẫn người bệnh – Tầng 1 nhà A5" → nhà A5 tồn tại thực tế. | **Bổ sung khối A5** (vị trí cần xác minh thực địa) với chức năng "Quầy hướng dẫn người bệnh / đón tiếp"; sơn kem sáng, biển xanh dương chữ trắng, mái che lối vào. |

### 4.2 Nhóm B — Điều trị nội trú (khối tháp, tầng cao, mặt đứng lặp ô cửa)
| Khối | Chức năng (repo) | Tầng/mái (repo) | Diện mạo thật / cơ sở | Đề xuất 3D |
|---|---|---|---|---|
| **B9** | Nội khoa Trung tâm | 7 tầng, hipped | `[SUY LUẬN]` Tháp nội trú lớn nhất; ảnh thật không có. Nội trú VN: tường kem/ivory, hành lang hở có lan can, **ô cửa sổ có hoa sắt/lưới bảo vệ**, điều hòa treo, rèm xanh, có thể có ban công lô-gia. | Cao nhất, màu kem ấm `#EADFC6`; nhấn dải ngang mỗi tầng `#D8C8A6`; ban công lô-gia + lan can inox/trắng; lưới hoa sắt vàng ở tầng thấp; mái (nếu giữ hipped) ngói đỏ trầm `#A9553F`; biển đứng chữ trắng nền xanh dương "B9". |
| **B7** | Nội khoa, Tim mạch, Tiêu hóa, Thận nhân tạo | 5 tầng, hipped | `[SUY LUẬN]` Tương tự B9, thấp hơn; nội trú + lọc máu tầng 1 cần sảnh sạch, sàn chống trượt. | `#EDE2CB`, dải chân `#8F9A8E`/granite; ô cửa có rèm xanh nhạt; mái ngói đỏ trầm; biển "B7". |
| **B8** | Ngoại khoa & PHCN | 5 tầng, hipped | `[SUY LUẬN + V4/V8 gián tiếp]` Khối ngoại khoa: trong nhà thấy phòng mổ gạch xanh/trắng, inox. Ngoài trời thường kem/trắng, sạch. | `#EFE6D1`; tầng 1 có sảnh + mái che; điểm nhấn xanh y tế `#3E8E7E` ở dải chân/diềm; mái đỏ trầm; biển "KHỐI NGOẠI – B8" đỏ trên trắng. |
| **B6** | Sản – Nhi – RHM – Mắt – TMH | 5 tầng, hipped | `[SUY LUẬN]` Khối Sản–Nhi thường sơn sáng, có thể pha hồng nhạt/cream; khu chờ đông. Ảnh V5 thấy tông gạch trắng, chăn xanh. | `#F1E6D4` pha hồng nhạt `#EBD7CC` ở dải chân; mái đỏ trầm; biển có icon/trái tim; trang trí màu pastel nhẹ ở sảnh Nhi (không sặc sỡ toàn khối). |
| **B5** | Khoa Ung bướu | 6 tầng, hipped | `[SUY LUẬN]` Tòa chuyên biệt riêng phía sau; thường tông trầm, riêng tư, ít ồn. | `#E9E0D2`, ít bão hòa, dải chân xám xanh `#7D8F8A`; mái đỏ trầm/xám; biển xanh dương nhạt; cây xanh che chắn. |
| **B12** | KSNK & HCQT | 2 tầng, hipped | `[SUY LUẬN]` Khối thấp hậu trường. | `#E6E0D0`, mái bằng/ngói trầm; ít điểm nhấn. |
| **B13** | Y, Dược học Cổ truyền | 3 tầng, hipped | `[SUY LUẬN]` Khối thấp riêng; có thể pha nâu gỗ/ngói đỏ vì là y học cổ truyền. | `#E8D9B8` ấm, diềm gỗ nâu `#6B4A32`, mái ngói đỏ trầm; biển gỗ/nâu chữ vàng; vườn thuốc nhỏ. |
| **B11** | Truyền nhiễm | 3 tầng, hipped | `[SUY LUẬN]` Thường tách xa, sơn sáng, dễ nhận diện, có lối riêng. | `#EFE9D8`, dải xanh lá nhạt `#CFE3D2`; biển vàng–đen cảnh báo khu cách ly; mái trầm. |

### 4.3 Nhóm C — Kỹ thuật cao / cận lâm sàng / cấp cứu (trái tim chuyên môn)
| Khối | Chức năng (repo) | Tầng/mái (repo) | Diện mạo thật / cơ sở | Đề xuất 3D |
|---|---|---|---|---|
| **B3** | Khu Kỹ thuật cao: CĐHA, Xét nghiệm, ICU 1–2, PT-GMHS | 4 tầng, hipped | `[SUY LUẬN + ẢNH THẬT gián tiếp A2, A3, V3, V4, V6, V8]` Chức năng kỹ thuật cao nhưng **nội thất thật rất "bệnh viện công"**: gạch men trắng bóng ô vuông, inox, vạch vàng trên sàn, cửa gỗ nâu, tường kem/xanh bạc hà nhạt; phòng mổ gạch xanh. Không có ảnh ngoại thất B3. | Khối trung tâm, tông **trắng ngà kỹ thuật `#ECE9DF`** + dải xanh y tế `#2E7F86`; khối đế ốp đá xám đánh bóng `#7E807B`; sảnh kính lớn + mái che kim loại/kính; biển đứng xanh dương "B3 · KHU KỸ THUẬT CAO"; pano LED đỏ "CẤP CỨU – CHẨN ĐOÁN HÌNH ẢNH"; không dùng màu indigo. |
| **B4** | Hồi sức Cấp cứu 24/7 | 2 tầng, hipped | `[SUY LUẬN]` Cấp cứu phải nhận diện nhanh: mái che đón xe cấp cứu, biển đỏ "CẤP CỨU 24/7", đèn sáng. Trong nhà: inox/trắng/xanh. | Tường `#F1E8D6`; **mái che cấp cứu nhô rộng** khung thép trắng + tấm polycarbonate xanh nhạt `#BFD8E6`; dải đỏ `#C62828` + chữ trắng "CẤP CỨU 24/7"; vạch kẻ đỗ xe cấp cứu; đèn sáng ấm; xe cứu thương đỗ dưới mái. |
| **B16** | Khu chụp MRI (B15/B16) | 1 tầng, phẳng | `[SUY LUẬN + A3 gián tiếp]` Phòng máy MRI cần tường gạch trắng, che chắn từ; vỏ ngoài thường là khối thấp riêng, sạch, có biển cảnh báo từ trường. | Khối thấp trắng ngà `#EEECE4`, ốp chân xám; mái bằng có pano kỹ thuật; biển xanh "CỘNG HƯỞNG TỪ – MRI" + biển vàng cảnh báo `#F2C230`; không trồng cây lớn sát tường. |
| **KD** | Khoa Dược & VTYT | 2 tầng, phẳng | `[SUY LUẬN]` Nhà kho/kho dược: cửa cuốn, sảnh giao nhận, tường sạch. | `#ECE8DC`, cửa cuốn xám `#9AA0A0`, mái bằng có bồn nước; biển xanh lá "KHOA DƯỢC". |

### 4.4 Nhóm D — Hành chính
| Khối | Chức năng (repo) | Tầng/mái (repo) | Diện mạo thật / cơ sở | Đề xuất 3D |
|---|---|---|---|---|
| **A1** | Ban Giám đốc, phòng chức năng, hội trường | 4 tầng, phẳng | `[SUY LUẬN + A4 gián tiếp]` Ảnh A4 (render 2018) cho thấy một phong cách công sở 4 tầng kem, mái bằng, ban công ngang, cửa kính lớn — **chỉ là phối cảnh, không xác nhận là A1**; nếu dùng chỉ nên tham khảo tinh thần. | `#E8E6DB` hơi lạnh, ốp chân granite xám đậm `#5E5F5B`, kính xanh lục phản chiếu; sảnh kính + mái che; biển đại sứ quán kiểu "BỆNH VIỆN ĐA KHOA HÒA BÌNH" chữ đỏ trên nền trắng phía trên; cột cờ phía trước; ít điều hòa lộ. |
| **PCCC** | BV SK Cán bộ tỉnh & Trạm PCCC | 2 tầng, phẳng | `[SUY LUẬN]` Khối nhỏ phía Tây Nam; trạm PCCC có thể có cửa cuốn đỏ, biển PCCC. | `#EBE7DA`, mái bằng, biển đỏ "PCCC" + biển xanh "BV SK CÁN BỘ"; cửa cuốn đỏ `#B23A32`, bồn nước inox. |

### 4.5 Nhóm E — Nhà xe / dịch vụ / hạ tầng
| Khối | Chức năng (repo) | Tầng/mái (repo) | Diện mạo thật / cơ sở | Đề xuất 3D |
|---|---|---|---|---|
| **PKK** | Nhà để xe máy khách hàng | 1 tầng, shed | `[SUY LUẬN]` Nhà xe máy công lập VN: khung thép, **mái tôn xanh** (hoặc tôn trắng ngà), nền xi măng, vạch kẻ, hàng xe máy dày đặc, bảo vệ thu vé. | Khung thép `#5E6A70` + mái tôn xanh `#2F5E86` gân sóng; nền bê tông `#9A9A94`; hàng xe máy đủ màu (đỏ, xanh, trắng, đen); biển xanh "P · GỬI XE MÁY"; quầy thu vé nhỏ. |
| **PKC1** | Xe máy CBNV (cụm B8) | 1 tầng, shed | `[SUY LUẬN]` Tương tự PKK, nhỏ hơn, sau B8. | Mái tôn xanh nhạt hơn `#3B6E8F`, khung thép xám; ít xe hơn. |
| **PKC2** | Xe máy CBNV (trục Tây Nam) | 1 tầng, shed | `[SUY LUẬN]` Dải dài sát rào. | Mái tôn xanh `#33637F`; vạch kẻ trắng; tường rào phía sau. |
| **PKO** | Nhà để xe ô tô & Khối PKO | 3 tầng, shed | `[SUY LUẬN]` Nhà xe nhiều tầng: sàn bê tông hở, dầm/sàn trắng ngà, lan can, mái tôn/khung thép, biển "P". | Sàn bê tông `#B8B6AE`, dầm trắng `#E9E5DA`, lan can trắng; mái tôn xanh `#2F5E86` hoặc tấm che; các xe ô tô màu trung tính; biển xanh chữ trắng "P · Ô TÔ". |
| **TH** | Nhà thuốc Bệnh viện | 1 tầng, phẳng | `[SUY LUẬN]` Nhà thuốc bệnh viện: sáng, sạch, biển xanh lá/trắng chữ "NHÀ THUỐC", quầy kính. | `#F3F0E8`, khung kính nhôm trắng, biển xanh lá `#1F7A4D` chữ trắng + chữ thập xanh; mái hiên che nắng. |
| **CT** | Căng tin Bệnh viện | 1 tầng, phẳng | `[SUY LUẬN]` Quán ăn nhỏ trong viện: mái tôn, bàn ghế nhựa, biển thực đơn. | Mái tôn xanh/xám `#4A6B7A`, tường kem `#EFE4C8`, ghế nhựa xanh/đỏ, bảng menu vàng; hàng rào lan can. |
| **ST** | Siêu thị mini | 1 tầng, phẳng | `[SUY LUẬN]` Ki-ốt nhỏ: kính, biển xanh/đỏ, máy bán nước. | Khung kính tối, biển trắng–xanh `#2B8CC4`, mái hiên; sát trục B3–A1. |
| **HM** | Nhà Hiến máu nhân đạo | 1 tầng, phẳng | `[SUY LUẬN]` Nhà nhỏ đón hiến máu: sạch, sáng, biển đỏ "HIẾN MÁU". | `#F4EFE4`, dải đỏ `#C62828`, mái che nhẹ, ghế chờ. |
| **BV** | Phòng Bảo vệ (Cổng 1) | 1 tầng, phẳng | `[SUY LUẬN]` Nhà bảo vệ nhỏ cạnh cổng: kính, mái che, barie. | Xem §5. |
| **TN** | Bể nước 200 m³ & Trạm bơm khí | 1 tầng, phẳng | `[SUY LUẬN]` Hạ tầng: bể inox/bê tông, ống, cỏ. | Bồn inox tròn `#C9CED1` hoặc bể bê tông `#B5B3AA`, mái tôn nhỏ, hàng rào. |
| **TB, GAS, TD** | Trạm bơm, Khí ga & Oxy, Trạm điện | 1 tầng, phẳng | `[SUY LUẬN]` Nhà kỹ thuật thấp, cửa sắt xám/xanh, biển cảnh báo vàng–đen. | `#E5E2D6` hoặc tường gạch xám; cửa sắt `#5C6770`; biển vàng `#F2C230` chữ đen; bồn khí, tủ điện, dây cáp. |
| **XLNT, NXNT** | Xử lý chất thải y tế / nước thải | 1 tầng, phẳng | `[SUY LUẬN]` Khu hậu trường: bể tròn/bê tông, nhà kho, ít cây. | Bê tông xám `#A9A9A2`, bồn tròn xanh dương nhạt, hàng rào; biển cảnh báo sinh học. |

### 4.6 Nhóm F — Nhà tang lễ
| Khối | Chức năng (repo) | Tầng/mái (repo) | Diện mạo thật / cơ sở | Đề xuất 3D |
|---|---|---|---|---|
| **ĐT** | Nhà Đại Thể (nhà tang lễ) | 1 tầng, hipped | `[SUY LUẬN]` Không có ảnh. Nhà tang lễ bệnh viện tỉnh thường: khối thấp riêng cuối khu, tường vàng kem/trắng, **mái ngói đỏ hoặc mái tôn xanh trầm**, hiên rộng, cửa lớn, sân đỗ xe tang, vòng hoa, ít màu sắc. | `#E7DBBB`, mái ngói đỏ trầm `#9E5140` (đây là khối hợp lý nhất để giữ mái hipped ngói đỏ), diềm trắng, cửa gỗ nâu đậm `#5B3A29`, hiên cột trắng; biển chữ đen/nâu "NHÀ ĐẠI THỂ"; sân xi măng rộng, cây bàng/hoa trắng, ít đèn màu; xe tang/đỗ xe phía sau. |
| **C14** | Nhà C14 | 1 tầng, hipped | `[SUY LUẬN]` Nhà phụ khu tang lễ. | `#E3D9C2`, mái ngói trầm, nhỏ. |

---

## 5. Cổng chào, tường rào, cảnh quan, hạ tầng giao thông

> ⚠️ **Toàn bộ §5 là [SUY LUẬN]** trừ khi ghi rõ. Không có ảnh thật cổng/tường rào/Hòn non bộ/cột cờ. Vị trí lấy theo `hospitalData.ts:86-123` và `HospitalScene3D.tsx` (đèn nhấn: Cổng 1 `(-5,11,106)`, Hòn non bộ `(-5,8.5,79.5)`, B4 cấp cứu `(-64,9.5,62)`, B3 porch `(-5,10,68)` — dòng 742-745).

### 5.1 Cổng số 1 (chính · ô tô & cấp cứu) — `x=-5, z=105`, mặt tiền Cù Chính Lan
- **[SUY LUẬN]** Kiểu cổng bệnh viện tỉnh VN: 2 trụ lớn ốp đá granite sáng/xám hoặc sơn kem, đỉnh trụ có đèn, **dầm ngang/cổng vòm với dòng chữ nổi màu đỏ "BỆNH VIỆN ĐA KHOA HÒA BÌNH"** (có thể kèm logo tròn xanh–đỏ), dưới là biển phụ "SỞ Y TẾ TỈNH HÒA BÌNH". Không nên là cổng vòm kim loại cong kiểu công viên hay cổng trắng tinh kiểu Âu.
- **Nhà bảo vệ (BV)** ngay bên phải/trái cổng: nhà 1 tầng nhỏ 2–3 × 3 m, kính trước, mái bằng có diềm hoặc mái tôn; **barie tự động** sơn trắng–đỏ (hoặc vàng–đen), đèn xanh/đỏ, bảng "DỪNG LẠI – XUẤT TRÌNH GIẤY TỜ", camera, biển "P" chỉ dẫn.
- **Màu gợi ý:** trụ `#CFC8B8` ốp đá `#8C877D`; chữ đỏ `#B3261E` (không dùng đỏ neon `#dc2626`); nền biển trắng ngà `#F4EFE3`; chữ phụ xanh navy `#1F3A5F`; đèn LED vàng ấm; barie trắng `#F1F1EC` + đỏ `#C33B32`.
- Lối vào nên có **bậc vỉa hè hạ cốt cho xe lăn**, vạch kẻ vàng–đen giảm tốc, gương cầu, biển tốc độ 5 km/h.

### 5.2 Cổng số 2 (xe máy khách · phía Tây Nam) — `x=77, z=105`
- **[SUY LUẬN]** Cổng phụ cho xe máy: trụ thấp hơn, biển xanh "CỔNG SỐ 2 · LỐI XE MÁY", mái che tôn nhỏ cho bảo vệ, barie hoặc cổng sắt kéo; sát nhà để xe PKK và ban BV CSSK. Người đi bộ có lối riêng an toàn.
- Màu biển xanh dương `#2B8CC4` chữ trắng; tường rào thấp quanh PKK.

### 5.3 Cổng Vành đai (sau · tang lễ & kỹ thuật) — `x=-96, z=-101`
- **[SUY LUẬN]** Cổng sắt 2 cánh hoặc barie, trụ gạch/bê tông sơn kem đã cũ, biển trắng chữ đen "CỔNG KỸ THUẬT – TANG LỄ", ít trang trí, có thể có nhà bảo vệ nhỏ; đường nội bộ nhựa xám dẫn vào ĐT/PKO/trạm kỹ thuật. Không dùng cổng chào đỏ hoành tráng.

### 5.4 Tường rào
- **[SUY LUẬN]** Dọc mặt tiền Cù Chính Lan: tường gạch/bê tông sơn kem nhạt `#DED5C2` cao ~1,2–1,5 m, trụ đệm mỗi 4–5 m ốp gạch/granite, trên có hàng rào sắt sơn xanh rêu `#2F5B4A` hoặc trắng; chân tường có vết ố mưa. Không dùng kính/tường trắng phẳng kiểu khu công nghệ. Đoạn giáp PKK/PKC có thể chỉ là lan can kim loại. Nên có bụi cây/hoa giấy trồng dọc chân rào (V2 cho thấy hoa giấy tím hồng).
- Hàng rào quanh trạm XLNT/NXNT/TD/GAS: tường xây + cửa sắt, biển cảnh báo.

### 5.5 Hòn non bộ (trục Cổng 1 → B3, ~z=79,5)
- **[SUY LUẬN]** Không có ảnh xác nhận. Nếu giữ (theo dữ liệu/repo): hồ nước thấp hình bầu dục/giếng trời, viền đá xanh đẽo hoặc gạch men xanh, **hòn non bộ đá vôi xám `#8A8F8C` cao 2–3 m** có rêu `#5E7F4A`, cây bonsai/trúc nhỏ, **vòi phun nước**, đèn âm nước xanh lam; quanh là bồn hoa cắt tỉa, ghế đá. Không nên là đài phun nước tròn trắng kiểu công viên châu Âu hay hòn đá xám đơn điệu như hiện tại (`rockMat #94a3b8`, `#38bdf8`). Nếu thực địa không có Hòn non bộ → ghi chú trung thực và thay bằng bồn cây/tiểu cảnh theo ảnh V1.

### 5.6 Sân vườn, cột cờ, cây xanh
- **[SUY LUẬN]** Sân trước/garden: bãi cỏ `#4F8A4C` cắt thấp, bồn cây bê tông thấp `#D4CCBC`, bụi cây cắt hình cầu/khối `#3E7C3F` (V2), **hoa giấy tím hồng `#C2477E`/`#E8A0BF` trong chậu đất nung `#A55A3B`** đặt hai bên hiên/sảnh (V2), ghế đá bê tông/gỗ nhựa, ghế nhựa xanh dương `#2E6FC7` xếp dọc hành lang chờ (V1), thùng rác đôi xanh–vàng (V1, A3).
- **Cây xanh:** ưu tiên tán rộng nhiệt đới (bàng, sấu, xà cừ, phượng) cao 8–14 m cho bóng mát; cau/vạn tuế/chuối cảnh thấp tầng; hàng cây dọc mặt tiền Cù Chính Lan và quanh bãi xe. Aerial A1 cho thấy cây xanh bao quanh viện; nhà dân quanh viện mái ngói đỏ → nên thêm **dãy nhà phố thấp tầng mái đỏ nâu** ngoài tường rào để phá cảm giác "sa mạc trắng".
- **Cột cờ [SUY LUẬN]:** thường đặt gần nhà hành chính A1/sân trung tâm: bệ bê tông ốp gạch granite sáng, 3 cột (cờ Tổ quốc đỏ sao vàng, cờ Đảng, cờ Đoàn) cao 12–18 m, cờ bay; không đặt giữa trục cổng 1 làm che B3.

### 5.7 Đường nội bộ & vỉa hè
- **[ẢNH THẬT V1]** đường nhựa asphalt xám hơi bạc, **vạch kẻ vàng mờ**; bó vỉa bê tông xám thấp. → Màu `#55595B` roughness 0.92, vá sửa `#484C4E`, vạch vàng `#D9C36A` mờ 60–70% (không trắng tinh).
- **[SUY LUẬN]** Đường chính rộng 6–7 m hai chiều (Cù Chính Lan không có dải phân cách — theo task-12, người dùng xác nhận); đường nội bộ vòng quanh các khối, bê tông nhựa hoặc bê tông xi măng có khe co giãn; gờ giảm tốc sơn vàng–đen; vạch qua đường; biển giới hạn 5 km/h; lối đi bộ lát gạch be–xám `#B9AFA0`/gạch terrazzo, có **gạch dẫn hướng sáng cho người khiếm thị**, dốc xe lăn ở mọi bậc tam cấp; mái che đi bộ (khung thép + tôn/polycarbonate) nối cổng với A2, B3, B4, PKK.

### 5.8 Bãi đỗ xe, mái che, xe cứu thương
- **[SUY LUẬN]** PKK/PKC1/PKC2: nhà xe mái tôn xanh trên khung thép, vạch kẻ trắng, xe máy đủ màu; PKO 3 tầng cho ô tô; khu đón trả khách trước A2/A6; bãi riêng cho xe tang tại ĐT; xe kỹ thuật gần cổng vành đai.
- **Mái che:** hiên cột vuông + mái bê tông/ton + tấm polycarbonate xanh nhạt; sảnh kính; mái che cấp cứu B4 nhô ra đường nội bộ đủ dài cho 1–2 xe cứu thương; mái hiên nhỏ trên cửa sổ tầng 1 các khối khám (tôn xanh hoặc ngói màu); mái che xe máy dạng mái tôn mỏng.
- **Xe cứu thương:** đỗ dưới mái che B4, đầu xe hướng ra đường nội bộ; thân trắng, sọc đỏ, chữ "CẤP CỨU 115"/"XE CỨU THƯƠNG", đèn led xanh–đỏ, còi; 1–2 xe. Ngoài ra thêm xe máy, xe lăn, xe đẩy bệnh nhân, taxi, xe công vụ. Code đã có mô hình xe (`HospitalScene3D.tsx:191-203`), cần đặt đúng chỗ và đúng sắc độ (trắng ngà `#F4F2EA`, đỏ `#C62828`).

### 5.9 Biển chỉ dẫn
- **[SUY LUẬN + V1, V2]** Biển thật hay gặp: **nền trắng chữ đỏ** cho tên khoa/khối ("KHOA KHÁM BỆNH", "KHOA NỘI TIM MẠCH"); **biển đứng chữ trắng nền xanh dương** mã khối; **biển chỉ dẫn nền vàng cam `#F2B632` chữ đen** kèm mũi tên cho lối đi/bãi xe; **biển đỏ chữ trắng "CẤP CỨU"**; **biển xanh lá "NHÀ THUỐC"**; bảng LED chữ đỏ chạy trên cửa (V1); pa-nô áp phích y tế màu sắc (V6). Inox khung tròn, chân trụ đôi.
- Thay bảng hiệu "thẻ màu" hiện tại: giữ mã khối để định vị nhưng trình bày như **biển chữ nổi gắn trên diềm mái/tường**: nền trắng ngà hoặc xanh dương thương hiệu, chữ đỏ/navy, logo tròn nhỏ bên trái.

---

## 6. Art Direction cho Three.js

### 6.1 Nguyên tắc tổng thể
1. **Ấm lên, bớt trắng:** tường ngoài luôn ngả kem/vàng bơ; "trắng" chỉ dành cho gạch ốp, cột hiên, khung cửa, mái hiên. Không dùng `#ffffff` cho tường.
2. **Phân tầng vật liệu theo chiều cao:** chân ốp đá/gạch đậm (0–1,2 m) → thân sơn kem (1,2 m–diềm) → diềm/parapet sáng hoặc màu nhấn → mái.
3. **Phân nhóm bằng sắc thái + chi tiết, không bằng màu bảng hiệu:** khám bệnh = kem vàng ấm; nội trú = ivory/kem hồng nhạt; kỹ thuật = trắng ngà + xanh y tế; hành chính = xám kem + granite đậm; dịch vụ = kem nhạt + mái tôn xanh; tang lễ = vàng trầm + ngói đỏ.
4. **Bóng đổ & tương phản:** giảm ánh sáng tổng, tăng tương phản vật liệu, thêm bóng đổ và **bẩn (weathering)** vừa phải.
5. **Giữ tính năng mở mái:** không thay cutaway; làm cho **vành mái dày 0,35–0,5 m, sơn màu diềm mái** để khối đọc như "mặt cắt kiến trúc", không phải hộp mở nắp.

### 6.2 Bảng màu vật liệu (hex / roughness / metalness / emissive)

#### A. Tường & ốp (MeshStandardMaterial, `map` texture nhân với `color` trắng)
| Vật liệu | Hex | rough | metal | Ghi chú |
|---|---|---|---|---|
| Sơn kem vàng — khối khám bệnh (A2, A6) | `#EFE1C2` (sáng `#F5EAD2`, bóng `#E3D0A9`) | 0.88 | 0.0 | Thay `#f7f5f0` |
| Sơn kem sáng — khám dịch vụ / sảnh | `#F4EAD4` | 0.86 | 0.0 | |
| Sơn ivory ấm — nội trú (B5–B9, B12, B13, B11) | `#EDE2CB` | 0.88 | 0.0 | Biến thể nhẹ mỗi khối ±4% sáng |
| Sơn trắng ngà kỹ thuật (B3, B4, B16, KD) | `#ECE9DF` | 0.82 | 0.02 | Sáng hơn nội trú, hơi lạnh |
| Sơn xám kem hành chính (A1, PCCC) | `#E6E4D8` | 0.84 | 0.02 | |
| Sơn vàng trầm — ĐT, B13 | `#E6D8B6` | 0.9 | 0.0 | |
| Sơn trắng pha xanh bạc hà — khối cũ/hành lang hở (gợi ý từ V1) | `#DCE8E6` | 0.88 | 0.0 | Dùng cho khối thấp tầng cũ, nhà bảo vệ, hành lang |
| Vôi trắng ngà — cột hiên, diềm, ban công | `#F3EDE0` | 0.8 | 0.0 | |
| Gạch men trắng bóng ốp chân/tường trong | `#EEF0EA` | 0.28 | 0.05 | Viền ron `#BFC2BC`; trong nhà roughness 0.25–0.35 |
| Gạch xanh bạc hà lab | `#CFE8E4` | 0.5 | 0.02 | |
| Gạch xanh lá phòng mổ cũ | `#8FB5A5` | 0.32 | 0.02 | |
| Tường hồng nhạt phòng bệnh (V5) | `#EBD5CF` | 0.6 | 0.0 | Chỉ ốp trong/khối Nhi–Sản |
| Granite xám đánh bóng (chân cột, khối đế) | `#8C877D` | 0.38 | 0.08 | Đốm vân texture; chân `#6F6B63` |
| Granite đen/xám đậm (A1, bệ, tam cấp) | `#55565A` | 0.42 | 0.08 | |
| Bê tông xám (sân, bó vỉa, cột thô) | `#B8B5AC` | 0.9 | 0.0 | Bó vỉa `#D2CEC2` |
| Đá xanh đẽo (bậc, Hòn non bộ) | `#8F9089` / `#7C7F78` | 0.85 | 0.0 | Rêu `#5F7B4A` |
| Sơn tường pha bẩn/ố mưa | `#C9BFA8` @ alpha 0.25–0.45 | 0.95 | 0.0 | Vệt chảy dưới bệ cửa, chân tường, quanh điều hòa |

#### B. Kính & khung
| Vật liệu | Hex | rough | metal | Ghi chú |
|---|---|---|---|---|
| Kính xanh lục phản chiếu (mặt đứng chính) | `#3A7F86` → `#5FA8A8` → `#2C5F6B` | 0.08–0.15 | 0.55–0.7 | Dùng envMap/PMREM; `envMapIntensity` 1.2–1.6; không xanh navy đậm |
| Kính tối tầng 1 / cửa sổ phòng (V1, V2) | `#22373A` | 0.12 | 0.4 | Phản chiếu cây/trời |
| Kính trong có rèm xanh nhạt | `#8FB7B5` + rèm `#BFD9D2` | 0.2 | 0.2 | Một số ô (20–30%) để thấy rèm/đèn trong |
| Kính sảnh lớn | `#6FB0B8` | 0.05 | 0.35 | Trong suốt hơn, thấy quầy/ghế |
| Khung nhôm trắng / uPVC | `#EDEDE8` | 0.45 | 0.3 | Cửa sổ phòng bệnh, phòng khám |
| Khung nhôm nâu đen / bronze | `#3B3430` | 0.42 | 0.55 | Cửa kính tầng 1, sảnh (V1, V2) |
| Khung gỗ nâu sẫm | `#5B3A29` | 0.62 | 0.0 | Cửa phòng lab/khoa (V6, V9) |

#### C. Mái, hiên, mái che
| Vật liệu | Hex | rough | metal | Ghi chú |
|---|---|---|---|---|
| Ngói đất nung đỏ trầm (hipped hiện có) | `#A9553F` (biến thể `#B5684F`, `#95493A`) | 0.78 | 0.02 | Thay `#cf5c49`; thêm rêu loang |
| Tôn xanh công nghiệp (mái xe, mái hiên) | `#2F5E86` / sóng sáng `#3B6E96` | 0.5 | 0.35 | Gân sóng cao 0,12–0,2 m; mép mái `#224763` |
| Tôn xanh rêu (khối cũ, hậu cảnh) | `#3F6E68` | 0.55 | 0.3 | |
| Tôn trắng ngà / xám nhạt | `#D9D6CB` | 0.55 | 0.3 | Căng tin, nhà phụ |
| Polycarbonate xanh nhạt (mái che sảnh/cổng) | `#BCD9E4`, opacity 0.55–0.7 | 0.25 | 0.0 | Trong suốt mờ, thấy khung thép |
| Mái bê tông/parapet | `#D8D2C2` (mặt trên `#C2BDB0`) | 0.9 | 0.0 | Diềm mái dày, đổ bóng |
| Khung thép mái che | `#E9E7E0` hoặc xám `#8D9498` | 0.45 | 0.6 | Ống tròn/ hộp, giằng chéo |
| Tôn mái chống nóng | `#9EA8A8` | 0.6 | 0.4 | Bồn nước inox `#C9CED1` rough 0.28 metal 0.8 |

#### D. Kim loại, nhựa, chi tiết
| Vật liệu | Hex | rough | metal | Ghi chú |
|---|---|---|---|---|
| Inox 304 (tay vịn, cột, tủ, bồn) | `#C9CED1` | 0.26 | 0.82 | |
| Hoa sắt/lưới bảo vệ sơn vàng | `#D9B24C` | 0.42 | 0.45 | Thanh 2–3 cm, hoa văn ô vuông/chữ nhật; rất đặc trưng (A2) |
| Lan can sơn trắng | `#F0EEE8` | 0.5 | 0.2 | |
| Tay vịn gỗ | `#7A4B2E` | 0.55 | 0.0 | |
| Nhựa ghế xanh dương | `#2E6FC7` | 0.55 | 0.0 | Ghế chờ ngoài hiên/sân (V1) |
| Nhựa ghế đỏ | `#C8403A` | 0.55 | 0.0 | Căng tin |
| Vỏ điều hòa | `#E3E0D5` | 0.6 | 0.1 | Lưới tản nhiệt `#B9B8B0` |
| Thùng rác xanh/vàng | `#2E8B6E` / `#E3B93A` | 0.5 | 0.05 | |
| Inox ca-bin | `#D8D4C8` (cửa `#B7B3A8`) | 0.35 | 0.65 | |

#### E. Màu nhấn chức năng & thương hiệu (chỉ dùng cho biển, dải nhận diện, đèn)
| Mục đích | Hex | Ghi chú |
|---|---|---|
| Đỏ bệnh viện (chữ biển, dải cấp cứu) | `#B3261E` (đậm `#8E1F1A`) | Không dùng `#dc2626`/`#b91c1c` bão hòa |
| Xanh dương thương hiệu | `#1F8FCB` / đậm `#17679A` | Logo, bảng giá, biển khối |
| Xanh y tế teal (đồng phục, dải kỹ thuật) | `#2E9C9A` / `#3FBDB8` | Lấy cảm hứng từ V1 |
| Cam thương hiệu | `#F08A24` | Chỉ chi tiết nhỏ, số tiền, mũi tên |
| Vàng sao/hoa sắt/biển chỉ dẫn | `#E8B93A` / `#F2C230` | |
| Xanh lá nhà thuốc | `#1F7A4D` | |
| Đỏ rượu vang kiosk + mũi tên vàng | `#6E1E2A` + `#F2C230` | V1, rất đặc trưng |
| Trắng ngà biển chữ | `#F6F1E4` | |
| Đèn LED chữ đỏ | `#FF4B3A` emissive 0.8 | Biển điện tử trên cửa (V1) |
| Đèn trong nhà ấm | `#FFE2A8` emissive 0.3–0.6 | Một số ô cửa tối |
| Cỏ nhân tạo | `#4C9B5A` | Dải nhỏ trước hiên |
| Cỏ tự nhiên | `#5A8F4E` / `#477A42` | Không neon `#4d9c5a` |
| Lá cây nhiệt đới | `#2F6B3A`, `#3F8248`, `#5A9B4E` | Đa sắc, tán lớn |
| Hoa giấy | `#C2477E`, `#E8A0BF`, `#D95C86` | Chậu `#A55A3B`, lá `#3E7A3F` |
| Thân cây | `#6B5440` | |

### 6.3 Gợi ý hình học cụ thể (chi phí thấp, hiệu quả cao)
**Tầng 1 & lối vào (mọi khối ≥2 tầng):**
- **Khối đế** cao 4,2–4,6 m: ốp chân granite/gạch trắng đậm; cửa chính kính khung nâu đen, cửa phụ cuốn xám; biển tên khoa trên tường.
- **Mái che sảnh** nhô 2,5–4 m: bản bê tông trắng ngà dày 0,25 m hoặc khung thép + polycarbonate xanh nhạt; 2 cột vuông 0,55–0,7 m ốp granite/ sơn trắng; đèn downlight vàng ấm dưới mái; bậc tam cấp 3–5 bậc đá xám + dốc xe lăn; tay vịn inox.
- **Mái hiên cửa sổ** tầng 1: ô văng 0,6–0,9 m, tôn xanh hoặc ngói nhỏ; bóng đổ xiên đặc trưng.
- **Bảng tên khoa** 2,4 × 0,5 m: nền trắng ngà, viền xanh dương, chữ đỏ; gắn cao 2,4–2,8 m.

**Mặt đứng tầng 2+ (tùy nhóm):**
- Thay vì 100% ô kính xanh giống nhau: tỷ lệ **70% kính xanh phản chiếu, 15% kính tối có rèm xanh, 10% cửa mở hé, 5% bịt/ốp**; mỗi tầng thêm **dải ban công/lô-gia** ở 2–3 nhịp (sàn nhô 1,2–1,5 m, lan can sơn trắng hoặc inox, một số phơi đồ/khăn? không khuyến khích; có thể đặt chậu cây, máy điều hòa, bồn nước nóng).
- **Thanh lam che nắng (louvers)** ngang hoặc đứng, màu trắng/kem, trước các ô kính hướng Tây/Nam; tạo nhịp đứng.
- **Lưới hoa sắt vàng** bảo vệ cửa sổ tầng 1–2 (từ A2): dạng texture alpha hoặc 3–4 thanh hộp mảnh; rất nhanh mà "Việt Nam".
- **Điều hòa treo tường**: cục nóng 0,8×0,55×0,3 m màu `#E3E0D5`, có giá đỡ, ống đồng mỏng, đặt dưới bệ cửa/ban công; không đều tăm tắp.
- **Diềm mái/parapet**: dày 0,4–0,6 m, cao 0,8–1,2 m, sơn sáng hoặc màu nhấn; đỉnh có gờ; **với cutaway, đây là "mái" nhìn thấy** → tô màu diềm theo nhóm (kem sáng, xanh y tế, xám hành chính) thay vì trắng.
- **Mái thật cho khối 1 tầng & nhà xe:** tôn xanh gân sóng; khối hipped giữ ngói đỏ trầm; thêm **bồn nước inox**, ống thông gió, cột thu lôi, giàn nóng lạnh trên mặt bằng cutaway (nhỏ, ở mép, không che mặt bằng).
- **Tháp kính/thang** hiện có màu xanh navy đậm đọc rất "tech": đổi sang xanh lục xám `#4E8A91` hoặc ốp trắng ngà, hoặc thay bằng lồng thang sơn kem + cửa sổ nhỏ.

**Cây xanh & cảnh quan:**
- Thay tán cọ/cầu vồng bằng **3–4 loại cây nhiệt đới tán rộng**: tán gồm 3–5 ellipsoid/icosahedron dẹt màu `#2F6B3A/#3F8248/#568F4A`, cao 9–13 m, thân `#6B5440`; cây nhỏ dạng bụi cầu `#3E7C3F`; bụi hoa giấy (cụm cầu hồng tím trên chậu đất nung) tại hiên các khối khám; hàng cau/vạn tuế gần cổng; bồn cây bê tông thấp; thảm cỏ có viền bó vỉa.
- Thêm **ghế nhựa xanh dương** thành hàng trước hiên A2/A6/B3/B4, ghế đá dưới tán cây, thùng rác đôi, kiosk đỏ-vàng gần cổng 1/sảnh.
- **Đường:** asphalt `#55595B` rough 0.92, vết vá, vạch vàng mờ `#D9C36A`; lối đi bộ gạch be–xám có ron; bồn cây bo góc; gờ giảm tốc vàng–đen.

**Xe & người:**
- Xe cứu thương dưới mái che B4 (2 xe, một xe xuất phát); 15–25 xe máy trước PKK (đủ màu, đậu chéo), 5–8 ô tô ở PKO/sân trước A1; xe lăn, băng ca; 20–40 hình người thấp (áo trắng, teal, xanh bảo hộ, quần áo thường) ở sảnh/ghế chờ/đường — chỉ cần silhouette màu, tạo sức sống.

### 6.4 Signage (chữ & biển) — đặc tả
- **Biển cổng chính:** chữ in hoa đỏ `#B3261E` trên nền trắng ngà/đá sáng, font sans-serif đậm kiểu LED/chữ nổi (Arial/ Roboto Condensed Bold); dòng trên "BỆNH VIỆN ĐA KHOA HÒA BÌNH" (hoặc "BỆNH VIỆN ĐA KHOA TỈNH HÒA BÌNH" theo logo thật), dòng phụ navy "SỞ Y TẾ TỈNH PHÚ THỌ" (nếu xác minh sau sáp nhập; hiện website vẫn dùng tên cũ "Bệnh viện Đa khoa Hoà Bình").
- **Biển khối:** giữ mã B3/B8/… nhưng làm thành biển chữ nổi gắn tường: nền xanh dương thương hiệu `#1F8FCB` bo góc nhẹ hoặc nền trắng viền xám; chữ trắng; kèm tên khoa tiếng Việt bên dưới; bỏ nền đỏ/cam/indigo hiện tại. Trên cutaway, mã khối có thể giữ dạng tag nhỏ bán trong suốt để định vị.
- **Biển đứng (pano):** trụ inox đôi, mặt trắng ngà 1,1×2,2 m, chữ đỏ "B3" lớn + danh sách khoa chữ navy; đặt gần lối vào mỗi khối.
- **Biển chỉ dẫn:** nền vàng `#F2C230` chữ đen + mũi tên đen, hoặc xanh dương `#1F8FCB` chữ trắng; đặt ở ngã ba nội bộ, trước PKK/PKO, cổng 1/2.
- **Biển cấp cứu:** nền đỏ `#C62828`, chữ trắng in hoa "CẤP CỨU 24/7", chữ thập trắng, đèn sáng; đặt trên mái che B4 và biển đứng hướng về đường.
- **LED ticker:** dải đen `#1A1A1A`, chữ đỏ `#FF4B3A` phát sáng, đặt trên cửa sảnh khối khám.
- **Logo:** vòng tròn xanh `#1F8FCB`, tim đỏ `#D9262E`, bàn tay vàng `#F2C230`, chữ trắng/vàng; đặt trên cổng, pano, góc màn hình.

### 6.5 Ánh sáng, hậu kỳ & không khí
- Giảm hemi từ 0.85 → ~0.55, sun 1.45 → ~1.9 nhưng làm **ấm** `#FFEFD6`, fill xanh ~0.22; fog `#E3EBEA` nhạt và ít hơn (hoặc giữ); `toneMappingExposure` ~0.95–1.05 để trắng không cháy.
- Thêm **bóng đổ mềm** (PCFSoft), AO nhẹ dưới tán cây/hiên; `castShadow` cho khối & cây; texture giấy nhám/ plaster bump.
- Màu trời: xanh nhạt hơi ngả vàng về chiều `#CFE0EC`→`#E8EEF0`; buổi tối: đèn sảnh vàng ấm, biển LED đỏ, đèn đường vàng cam, cửa sổ 20–30% phát sáng.
- Hậu cảnh ngoài tường rào: dãy nhà phố 2–4 tầng mái ngói đỏ nâu `#9B4A3C/#B56A52`, tường kem/vàng nhạt, cây xanh — lấy từ aerial A1 và V1 (nhà dân quanh viện).

### 6.6 "Trước → Sau" (một khối nội trú điển hình, ví dụ B8)
| Yếu tố | Hiện tại | Đề xuất |
|---|---|---|
| Tường | `#f7f5f0` gần trắng | `#EDE2CB` kem ấm, có vệt ố mưa dưới bệ |
| Chân | cùng màu, không phân biệt | 1,2 m granite `#8C877D` / gạch trắng bóng |
| Kính | 100% gradient xanh `#1e4e6e→#4789b0` | 70% xanh lục `#3A7F86→#5FA8A8`, 15% rèm xanh nhạt, 10% tối, 5% khác |
| Khung | nhôm trắng đều | trắng `#EDEDE8` tầng trên, nâu đen `#3B3430` tầng 1 |
| Ban công | không có | 3 nhịp lô-gia nhô 1,3 m, lan can trắng, chậu cây, vài cục nóng |
| Chân tường | phẳng | điều hòa treo, lưới hoa sắt vàng tầng 1–2, biển khoa |
| Sảnh | hộp + cửa | mái che cột vuông + bậc đá + kính sảnh + ghế chờ + chậu hoa giấy |
| Mái/đỉnh | cutaway trắng; tag đỏ | diềm dày màu kem sáng `#F3EDE0`/xanh y tế, tag xanh thương hiệu nhỏ; bồn nước inox |
| Cây | cọ cách điệu | bàng/sấu tán rộng + bụi cầu + hoa giấy + cỏ |
| Tổng thể | hộp trắng + kính xanh + đỏ giật | bệnh viện tỉnh Việt Nam ấm, có tuổi, có người |

---

## 7. Danh sách cải tiến ưu tiên (triển khai được trong repo)

### P0 — làm ngay, thay đổi cảm nhận rõ nhất (chỉ sửa `textures.ts`, `HospitalScene3D.tsx`; không phá tính năng)
1. **Bảng màu tường theo nhóm** (thay `textures.ts:438-444`): thêm hàm/ map `wallBase` theo `block.id`/nhóm: khám `#EFE1C2`, nội trú `#EDE2CB`, kỹ thuật `#ECE9DF`, hành chính `#E6E4D8`, ĐT/B13 `#E6D8B6`, khối cũ `#DCE8E6`. Truyền `block.id` hoặc nhóm vào `createHospitalFacadeTexture` (hiện chỉ nhận `category`).
2. **Chân ốp + bẩn:** vẽ dải chân tường 0–1,2 m (granite `#8C877D`/gạch trắng `#EEF0EA` có ron), vệt nước mưa alpha dưới bệ cửa & chân tường, rêu nhẹ chân; giữ AC condenser.
3. **Kính & khung:** đổi gradient kính sang xanh lục `#3A7F86→#5FA8A8→#2C5F6B`; giảm độ đồng nhất (rèm, tối, mở); khung tầng trên trắng, tầng 1 nâu đen; thêm lưới hoa sắt vàng ở mặt tiền tầng 1–2.
4. **Biển hiệu:** thay màu header đỏ/xanh dương đậm/cam/indigo bằng nền xanh thương hiệu `#1F8FCB` hoặc trắng ngà, chữ trắng/đỏ `#B3261E`; giữ mã khối; thêm biển tên khoa chữ đỏ trên tường tầng 1; giảm diện tích "thẻ màu" trên đỉnh khối.
5. **Ánh sáng:** giảm hemi/fill, tăng tương phản, exposure ~1.0, warm sun, shadow mềm; xử lý để tường kem không bị cháy trắng (screenshot hiện tại quá sáng).
6. **Diềm mái cutaway:** tô màu diềm/parapet theo nhóm; mặt cắt trắng kem; thêm bồn nước inox/ống thông gió nhỏ ở góc; giữ nguyên mặt bằng mở.
7. **Cây & tiền cảnh:** thêm 3–4 cây tán rộng nhiệt đới, bụi cầu, chậu hoa giấy ở sảnh A2/A6/B3/B4, ghế nhựa xanh; đổi `lawnTex` sang xanh tự nhiên hơn.
8. **Mái tôn xanh** cho PKK/PKC1/PKC2/CT (thay tông hiện tại) + hàng xe máy; giữ `shed` cho khối 1 tầng.

### P1 — nên làm trong đợt này nếu còn thời gian
9. **Sảnh & mái che từng khối khám/cấp cứu:** cột vuông ốp granite + mái che bê tông/polycarbonate; B4 thêm mái che cấp cứu + dải đỏ + chữ "CẤP CỨU 24/7"; B3 sảnh kính; đặt xe cứu thương đúng chỗ.
10. **Cổng & rào:** thiết kế lại cổng 1 (trụ đá + chữ đỏ + logo + nhà bảo vệ kính + barie trắng đỏ); cổng 2 xe máy; cổng vành đai giản dị; tường rào kem + sắt xanh rêu; thêm dãy nhà phố mái đỏ ngoài rào.
11. **Hòn non bộ & sân vườn:** thay đá xám/đài phun hiện tại bằng đá vôi có rêu, hồ nước, vòi phun, bonsai, viền đá; thêm bồn cây cắt tỉa + ghế đá + cột cờ (3 cột) gần A1.
12. **Đường & bãi xe:** asphalt xám có vạch vàng mờ + vết vá; gờ giảm tốc; lối đi bộ gạch be có gạch dẫn hướng; vạch kẻ bãi xe máy/ô tô; PKO 3 tầng sàn bê tông hở.
13. **Signage system:** bộ biển vàng chỉ dẫn, xanh "P", xanh lá "NHÀ THUỐC", đỏ cấp cứu, LED đỏ trên cửa sảnh, pano đứng ở lối vào; logo tròn thật.
14. **Người & phương tiện:** thêm hình người (áo trắng/teal/quần áo thường) + xe máy + ô tô + xe lăn; tạo cảm giác "đang hoạt động".
15. **Mặt đứng đa dạng:** ban công/lô-gia, lam che nắng, ô văng cửa sổ tầng 1, cửa cuốn/xưởng ở nhà xe/hạ tầng; khối kỹ thuật (B16, KD, trạm) thiết kế khác biệt rõ với khối lâm sàng.

### P2 — hoàn thiện chiều sâu (sau khi ổn định P0/P1)
16. **Weathering nâng cao:** rêu mái ngói, ố vàng quanh ống xả, vệt sơn bong, pa-nô cũ, hàng rào gỉ sét nhẹ, cây mọc ven chân tường.
17. **Nội thất trong cutaway:** bảng màu mặt bằng theo phòng thật (gạch trắng phòng bệnh, bàn xanh lab, teal phòng mổ, sàn be); thêm icon giường/quầy/ghế; đèn ấm một số ô.
18. **Ban đêm & thời tiết:** cửa sổ phát sáng ấm, đèn sảnh vàng, đèn đường cam, biển LED đỏ; mưa ướt bóng asphalt (liên kết `weatherEffect`).
19. **Âm thanh/vi tương tác:** nếu có hover khối, hiển thị thẻ theo phong cách biển bệnh viện (nền trắng ngà, viền xanh, chữ đỏ/navy) thay vì tooltip tech.
20. **Xác minh hiện trường:** chụp ảnh thực tế từng khối/cổng/rào/Hòn non bộ/cột cờ, cập nhật báo cáo này từ `[SUY LUẬN]` → `[ẢNH THẬT]`.

---

## 8. Bổ sung dữ liệu & nội dung nên sửa kèm (phát hiện trong quá trình xem ảnh)
- **Thiếu khối A5:** banner chính thức ghi "Quầy hướng dẫn người bệnh – Tầng 1 nhà A5"; `HOSPITAL_BLOCKS` không có A5 → đề nghị task-10 xác minh vị trí/chức năng và thêm vào mô hình cùng biển "HƯỚNG DẪN – A5".
- **Tên video/tour:** trong `GUIDED_3D_TOUR_STOPS`, tour-b3 đang dùng `videoId: 'u346db8zChQ'` (thực tế là video *Khoa Hồi sức Tích cực 1*), tour-b6 dùng `9uxUAxDXfOA` (*Phẫu thuật nội soi mũi xoang*), tour-b8 dùng `G052ovTxe8U` (*Khoa Ngoại Tổng hợp*), tour-b7b5 dùng `N4ojPOFV_ew` (*Khoa Nội Tim mạch*) — không phải video toàn cảnh kiến trúc. Nên dùng `z3uoTwtuowU` (Giới thiệu), `9M5R5De0geg` (77 năm — có ảnh sân vườn thật), `r4JCpRcU8O8`/`NAbEq5kYMVw` cho các điểm dừng toàn cảnh; giữ video khoa cho thẻ khoa tương ứng.
- **Không có ảnh thật của Hòn non bộ/cột cờ/nhà tang lễ trong nguồn đã xem** → nếu mô hình đang khẳng định chi tiết nào trong số này, nên ghi chú là "mô phỏng theo sơ đồ" hoặc xác minh thực địa trước khi đưa vào nội dung giới thiệu.
- **Tên website:** dùng `https://hoabinhhospital.org.vn` trong dữ liệu nhưng HTTPS lỗi chứng chỉ tại thời điểm khảo sát; tên miền mới `benhviendakhoatinhhoabinh.vn` hoạt động (HTTP). Cân nhắc cập nhật trường `website` và ghi chú.

---

## 9. Phụ lục — URL bằng chứng
**Website chính thức**
- Trang chủ: `http://hoabinhhospital.org.vn` (tên miền mới: `http://benhviendakhoatinhhoabinh.vn/home/`)
- Banner: `/data/banner/cao1753930612.jpg` (aerial nền), `/data/banner/qlf1753931942.jpg` (nội soi + A5), `/data/banner/qii1753932155.jpg`, `/data/banner/lex1751965942.jpg`, `/data/banner/hkb1753931710.jpg`, `/data/banner/seq1753931166.jpg`
- Giới thiệu: `http://hoabinhhospital.org.vn/help/gioi-thieu-benh-vien-id5` → ảnh `/upload_images/files/2018-5-3-135247.png` (render 4 tầng), `/upload_images/files/2018-5-3-135329.jpg` (phòng CĐHA gạch trắng)
- Sơ đồ: `http://hoabinhhospital.org.vn/help/so-do-benh-vien-id2` → `/upload_images/files/2018-12-11-151631.jpg` (sơ đồ cũ 2018, chữ nhỏ, không dùng làm căn cứ kiến trúc)

**YouTube chính thức** (`https://www.youtube.com/@BenhVienDaKhoaTinhHB`, channelId `UCF1nPOpxzP7z2BNpwSMkXYQ`)
- Ảnh ngoại thất/sân vườn: `https://www.youtube.com/watch?v=9M5R5De0geg` — thumbnail `https://i.ytimg.com/vi/9M5R5De0geg/maxresdefault.jpg`
- Ảnh hiên + hoa giấy: `https://www.youtube.com/watch?v=rOlPFAvQuNY` — `https://i.ytimg.com/vi/rOlPFAvQuNY/maxresdefault.jpg`
- Nội thất: `NAbEq5kYMVw`, `-7FT6WlSqR4`, `r4JCpRcU8O8`, `k7IX96yUk_c`, `_hX_jsDaLLE`, `8erijpgC9Vk`, `3jZXSimNj20`, `8h-6E1DAeb8`, `PuIbcxuHM3s`, `9uxUAxDXfOA`, `u346db8zChQ`, `G052ovTxe8U`, `N4ojPOFV_ew`, `zwzKo56gJnI`, `Ul6E3oMIFPA`, `5nk_KkIb6nI`, `9M6jWk7JkDE`
- Tiêu đề xác minh qua `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=<id>&format=json`

**Nội bộ repo (chỉ đọc)**
- `src/data/hospitalData.ts` — khối, tầng, mái, cổng, ghi chú sơ đồ; dòng 86–123 cổng, 125–134 ghi chú sơ đồ, 135+ khối.
- `src/scene/textures.ts` — dòng 37–42 màu biển; 358–379 ngói; 423+ facade; 438–444 wallBase; 476–500 kính; 491–511 cục nóng điều hòa.
- `src/scene/HospitalScene3D.tsx` — 191–203 xe cứu thương; 269–277 cây; 590–646 ánh sáng/fog; 742–745 đèn nhấn cảnh quan; 1337–1430 cutaway & facade; 1808–1830 mái shed.
- `src/data/youtubeVideos.ts` — 45–50 kênh chính thức; 65–450 danh sách video; 532–598 tour.
- Ảnh chụp hiện trạng: `%TEMP%\bv-arch-imgs\cur3d_01.png`; ảnh đã xem: `%TEMP%\bv-arch-imgs\home_*.jpg`, `vy\*.jpg`, `yt\*.jpg`, `sheet_data0..2.jpg`, `aerial_enhanced.jpg`.

> **Lưu ý cuối:** mọi màu/chi tiết trong §4–§6 là **đề xuất art direction**, không phải khẳng định về hiện trạng công trình, trừ những dòng gắn nhãn `[ẢNH THẬT]`. Đề nghị nhóm triển khai giữ nguyên nhãn này khi trích dẫn.
