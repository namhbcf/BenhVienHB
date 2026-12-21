# 01 · Thông tin chính thức Bệnh viện Đa khoa Hòa Bình — đối chiếu dữ liệu ứng dụng

- **Ngày truy cập toàn bộ nguồn:** 22/12/2026 (giờ VN, Asia/Bangkok).
- **Phạm vi:** chỉ đọc. Không sửa `src/`, không đụng dev server. Tài liệu này là đầu vào đề xuất sửa cho `src/data/hospitalData.ts`, `src/data/youtubeVideos.ts`, `src/data/partnersData.ts`.
- **Phân loại:** `[ĐÃ XÁC MINH]` có nguồn chính thức nêu rõ · `[MÂU THUẪN]` dữ liệu app khác nguồn chính thức · `[KHÔNG XÁC MINH ĐƯỢC]` không tìm thấy nguồn trong thời gian nghiên cứu · `[CÓ VẺ BỊA/PHÓNG ĐẠI]` chi tiết rất cụ thể nhưng không có bất kỳ dấu vết nguồn, hoặc mâu thuẫn với nguồn.
- **Giới hạn:** chỉ xác minh được qua website chính thức `hoabinhhospital.org.vn` (HTTP). HTTPS lỗi chứng chỉ (`Could not establish trust relationship for the SSL/TLS secure channel`) cho cả `hoabinhhospital.org.vn` và `www.hoabinhhospital.org.vn`. Không truy cập được Google/DDG/Bing hiệu quả (DuckDuckGo 403; Bing trả kết quả rác), nên **chưa đối chiếu được báo chí/Cổng Sở Y tế Phú Thọ**; các nội dung chỉ có trong báo chí được ghi rõ là chưa xác minh. Chưa xem được YouTube (video ID, tiêu đề, lượt xem) và chưa kiểm tra OSM/ảnh thực tế.

## 1. Nguồn chính thức đã đọc

| # | Nội dung | URL (truy cập 22/12/2026) | Ghi chú |
|---|---|---|---|
| N1 | Trang chủ | http://hoabinhhospital.org.vn/home/ | HTTP 200, ~172 KB; HTTPS lỗi chứng chỉ |
| N2 | Giới thiệu bệnh viện | http://hoabinhhospital.org.vn/help/gioi-thieu-benh-vien-id5 | Hạng I, 45 khoa phòng, 905/935 giường, nhân lực, trang thiết bị, ảnh "Khu nhà Kỹ thuật cao Việt Nhật" |
| N3 | Ban lãnh đạo | http://hoabinhhospital.org.vn/help/ban-lanh-dao-id6 | Cập nhật "Từ tháng 2/2026" |
| N4 | Các Khoa Phòng | http://hoabinhhospital.org.vn/help/cac-khoa-phong-id3 | Danh sách đánh số 1–45 |
| N5 | Liên hệ | http://hoabinhhospital.org.vn/help/lien-he-id1 | Địa chỉ, điện thoại, email |
| N6 | Sơ đồ bệnh viện | http://hoabinhhospital.org.vn/help/so-do-benh-vien-id2 → ảnh http://hoabinhhospital.org.vn/upload_images/files/2018-12-11-151631.jpg | Ảnh 1279×929, tiêu đề "SƠ ĐỒ BỆNH VIỆN ĐA KHOA TỈNH HÒA BÌNH"; tên tệp gợi ý tải lên 11/12/2018, nội dung cho thấy thời điểm ~2019–2020 (xem §3) |
| N7 | Sơ đồ tổ chức | http://hoabinhhospital.org.vn/help/so-do-to-chuc-id4 | Chỉ có ảnh `/upload_images/files/so_do_to_chuc_benh_vien(1).jpg`, không có text |
| N8 | Bài: Bàn giao Nhà khoa Ung bướu và Phục hồi chức năng (15/8/2023) | http://hoabinhhospital.org.vn/tin-tuc/ban-giao-va-dua-vao-su-dung-cong-trinh-nha-khoa-ung-buou-va-phuc-hoi-chuc-nang-benh-vien-da-khoa-tinh-754.html | 7 tầng (6 nổi + 1 hầm), 5.096 m², 80 giường; Nhà khoa nội và chống nhiễm khuẩn bàn giao 03/6/2020 |
| N9 | Bài: Ký kết hợp tác toàn diện tim mạch với Bệnh viện Tim Hà Nội (đăng 15/03/2021) | http://hoabinhhospital.org.vn/tin-tuc/le-ky-ket-hop-tac-toan-dien-ve-linh-vuc-mach-giua-benh-vien-tim-ha-noi-va-bvdk-tinh-hoa-binh-dien-ra-thanh-cong-tot-dep-249.html | "khoa Nội tim mạch ... tại nhà toà nhà 9 tầng với hai khu tầng 5 và 6" |
| N10 | Bài: Đăng ký khám theo yêu cầu qua tổng đài CSKH (đăng 17/03/2026) | http://hoabinhhospital.org.vn/tin-tuc/dang-ky-kham-theo-yeu-cau-qua-tong-dai-cskh-benh-vien-da-khoa-hoa-binh-khach-hang-nhan-ngay-lich-gap-bac-sy-1166.html | Hotline 0353.919.595 trong giờ hành chính; khám theo yêu cầu T2–T6 |
| N11 | Tìm kiếm nội bộ site (`/search?q=...`) | http://hoabinhhospital.org.vn/search?q=Ung+b%C6%B0%E1%BB%9Bu … | Xác nhận có bài về Bệnh viện ĐH Phenikaa – Ung bướu (06/10/2025), ĐH Y Hà Nội, ĐH Y Dược Hải Phòng/Thái Nguyên, Tim Hà Nội… |

Ghi chú kỹ thuật: website chỉ chạy ổn trên `http://`; nếu ứng dụng hiển thị liên kết `https://hoabinhhospital.org.vn` người dùng có thể gặp cảnh báo chứng chỉ. Nên giữ `http://hoabinhhospital.org.vn` hoặc ghi chú.

## 2. Hồ sơ bệnh viện — đối chiếu `HOSPITAL_PROFILE_2026`

| Trường trong app | Giá trị hiện tại | Kết luận | Giá trị đề xuất / ghi chú |
|---|---|---|---|
| `officialName` | Bệnh viện Đa khoa Hòa Bình | `[ĐÃ XÁC MINH]` | Giữ. (Tiêu đề site "Bệnh viện Đa khoa Hoà Bình"; chân trang/đơn vị ghi "Bệnh viện Đa khoa tỉnh Hòa Bình") |
| `legacyName` | Bệnh viện Đa khoa Tỉnh Hòa Bình | `[ĐÃ XÁC MINH]` | Giữ (trang Liên hệ dùng tên này) |
| `grade` | Bệnh viện Hạng I · Tuyến tỉnh | `[ĐÃ XÁC MINH]` một phần | N2: "Bệnh viện Đa khoa hạng I trực thuộc Sở Y tế Phú Thọ". Đề xuất: `Bệnh viện Đa khoa Hạng I · trực thuộc Sở Y tế Phú Thọ` |
| `address2026` | Đường Cù Chính Lan, Phường Hòa Bình, Tỉnh Phú Thọ | `[MÂU THUẪN một phần]` | N5: "Tổ 10 - Phường Hòa Bình - Tỉnh Phú Thọ"; chân trang N1/N2/N5 lại ghi "Tổ 11 - Phường Hòa Bình - Tỉnh Phú Thọ". Đề xuất: `Tổ 10, Phường Hòa Bình, Tỉnh Phú Thọ (mặt tiền Đường Cù Chính Lan)`; ghi chú chính thức đang tự mâu thuẫn Tổ 10/Tổ 11. |
| `legacyAddress` | Tổ 10, Phường Đồng Tiến, TP. Hòa Bình, Tỉnh Hòa Bình (cũ) | `[KHÔNG XÁC MINH ĐƯỢC]` phần "Phường Đồng Tiến" | "Tổ 10" khớp N5; tên phường cũ không xuất hiện trên trang hiện tại. Đề xuất bỏ hoặc ghi "địa chỉ trước sắp xếp (chưa xác minh)" |
| `hotline` | 0353.919.595 | `[ĐÃ XÁC MINH]` | Giữ. N5, N10: tổng đài CSKH 0353.919.595 (trong giờ hành chính); email `bvdkthoabinh@gmail.com` |
| `website` | https://hoabinhhospital.org.vn | `[MÂU THUẪN kỹ thuật]` | HTTPS lỗi chứng chỉ khi truy cập 22/12/2026; đề xuất `http://hoabinhhospital.org.vn` (hoặc giữ https + ghi chú) |
| `plannedBeds` / `actualBeds` | 905 / 935 | `[ĐÃ XÁC MINH]` | N2: "quy mô 905 giường kế hoạch (thực kê 935 giường)". Giữ |
| `totalDepartments` | 45 | `[ĐÃ XÁC MINH]` | N2: 45 khoa, phòng = 10 phòng + 27 khoa lâm sàng + 8 khoa cận lâm sàng; N4 liệt kê đúng 45 mục |
| `departmentsBreakdown` | 10 + 27 + 8 | `[ĐÃ XÁC MINH]` (khớp danh sách N4) | Chỉ khác dấu gạch/chính tả nhỏ: N4 ghi "Phòng Vật tư - thiết bị y tế", "Phòng Đào tạo, chỉ đạo tuyến", "Khoa Da Liễu", "Khoa Răng-hàm-mặt", "Khoa Tai-mũi-họng", "Khoa Nội hô hấp - Lao". Đề xuất giữ nguyên tên trong app (đã có dấu chuẩn) hoặc đồng bộ đúng N4. Lưu ý N4 **không** có "Khoa Sơ sinh" (dù sơ đồ cũ có) — app không liệt kê Sơ sinh là đúng với danh sách 45 hiện hành |
| `totalBlocks` (33) | 33 khối | `[KHÔNG XÁC MINH ĐƯỢC]` | Không có nguồn chính thức nào nêu "33 khối"; sơ đồ cũ chỉ vẽ ~30 công trình. Cần bỏ nhãn "chính thức" hoặc ghi "theo mô hình 3D của ứng dụng" |
| `totalSkybridges` (7) | 7 cầu nối | `[KHÔNG XÁC MINH ĐƯỢC]` | Sơ đồ cũ vẽ nhiều đoạn "Đường cầu" (B4–B3, B3–A1, B8–B6 ngang, nhánh chữ T xuống B3, B7–B8, B7–B6, …) nhưng không đánh số; không có nguồn chữ xác nhận 7 |
| `campusAreaHa` (3,9) | 3,9 ha | `[KHÔNG XÁC MINH ĐƯỢC]` | Không tìm thấy số liệu diện tích khuôn viên trên site; bài N8 chỉ nêu diện tích sàn toà nhà mới 5.096 m² |
| `frontageMeters` 179 / `depthMeters` 209 | — | `[KHÔNG XÁC MINH ĐƯỢC]` | Không có nguồn; có vẻ suy ra từ OSM/đo đạc nội bộ, không phải số liệu chính thức |
| `osmWayId` 988243339 | — | `[KHÔNG XÁC MINH ĐƯỢC]` | Ngoài phạm vi nguồn chính thức (thuộc task OSM) |
| `workingHours` | Khám bệnh T2–T6 (07:00–17:00) · Khám dịch vụ T7 · Cấp cứu 24/7 | `[KHÔNG XÁC MINH ĐƯỢC]` / `[CÓ VẺ BỊA]` phần giờ cụ thể | N10 chỉ xác nhận: "Thời gian khám theo yêu cầu: Từ thứ 2 đến thứ 6 hàng tuần"; hotline CSKH "trong giờ hành chính". Không nguồn nào nêu 07:00–17:00 hay khám dịch vụ T7. Đề xuất tạm: `Khám theo yêu cầu: thứ 2 – thứ 6 (giờ hành chính) · Cấp cứu: Khoa Hồi sức cấp cứu · Tổng đài CSKH 0353.919.595`; chỉ thêm giờ/T7 sau khi bệnh viện xác nhận |
| `updatedLabel` | "Cập nhật thực tế 12/2026" | `[CÓ VẺ BỊA]` | Gây hiểu nhầm là toàn bộ đã kiểm chứng thực địa. Đề xuất: "Tổng hợp từ website bệnh viện, đối chiếu 12/2026" hoặc bỏ |

Thông tin chính thức khác nên bổ sung vào hồ sơ (N2): bệnh viện là **bệnh viện vệ tinh** của Bạch Mai, Việt Đức, Nhi Trung ương (trích trang chủ N1); nhân lực tính đến 6/2025: **827 người** (765 viên chức, 15 HĐ 68/CP, 47 HĐLĐ); năm 2019 được phê duyệt **hơn 13 nghìn kỹ thuật, triển khai 93 kỹ thuật mới**; trang thiết bị: MRI 1.5 Tesla, CT 64 và 32 lát cắt, máy đo loãng xương, nội soi chẩn đoán/can thiệp, CRRT, Phaco, siêu âm 2D/3D/tim…; can thiệp tim mạch chính thức từ **7/2020**; ảnh minh hoạ ghi **"Khu nhà Kỹ thuật cao Việt Nhật"**.

## 3. Sơ đồ bệnh viện chính thức (N6) — nguồn DUY NHẤT về phân tầng, và đã cũ

Ảnh N6 là sơ đồ chính thức duy nhất đang đăng. Nội dung cho thấy **được vẽ khoảng 2019–2020**, trước khi các toà mới hoàn thành:
- Có ô **"NHÀ KHỐI NỘI (Tòa nhà đang thi công, xây dựng)"** ở khu sau.
- **NHÀ B12** ghi "Khoa nội thần kinh cơ xương khớp"; **NHÀ B18** ghi "Khoa kiểm soát nhiễm khuẩn và phòng hành chính quản trị"; **B13** ghi "Khoa lao & bệnh phổi"; **B7** ghi "Khoa da liễu / Y học cổ truyền"; chưa có toà Ung bướu – PHCN.
- Bài N8 (15/8/2023) xác nhận sau đó đã bàn giao **Nhà khoa Ung bướu và Phục hồi chức năng** (7 tầng: 6 nổi + 1 hầm, ~5.096 m², 80 giường, khởi công 02/10/2020) và trước đó **Nhà khoa nội và chống nhiễm khuẩn** (bàn giao 03/6/2020), thuộc Dự án mở rộng BVĐK tỉnh Hòa Bình (ODA Quỹ Ả-rập Xê-út + vốn đối ứng; tổng mức đầu tư 437 tỷ đồng; 260 giường cho 2 toà).

⇒ **Kết luận quan trọng:** `hospitalData.ts` ghi `floorDetails` là "from official diagram" và `DEPARTMENT_BLOCK_MAP` là "chính xác 100% cả 45 khoa & phòng ban chính thức" là **không có cơ sở**. Sơ đồ chính thức chỉ cho biết phân tầng của một số toà ở thời điểm ~2019–2020; website hiện tại **không đăng sơ đồ phân tầng mới**. Mọi phân tầng của B5, B7, B9, B12, B13, B16… trong app là **không xác minh được**; nhiều chỗ mâu thuẫn với sơ đồ cũ hoặc bài báo chính thức.

### 3.1. Những gì sơ đồ N6 ghi (phiên âm từ ảnh, đã phóng to từng vùng)

- **NHÀ B3** — sơ đồ vẽ **3 tầng**:
  - Tầng 3: `KH. PT gây mê HS` | `Khoa phẫu thuật gây mê hồi sức`
  - Tầng 2: `Khoa xét nghiệm huyết học hóa sinh - vi sinh` | `Khoa hồi sức tích cực`
  - Tầng 1: `Khoa chẩn đoán hình ảnh (XQ)` | `Khoa nội soi, siêu âm, điện TD, Phòng họp`
  - Phía trước: `HÒN NON BỘ`; cầu nối sang B4 (trái) và A1 (phải); cầu chữ T lên trục B8–B6.
  - **Đối chiếu app:** app ghi B3 **4 tầng**, T3 = ICU 1 & ICU 2, T4 = Phẫu thuật GMHS, T2 = Hóa sinh/Vi sinh/Huyết học, T1 = CĐHA + Nội soi tiêu hóa. → `[MÂU THUẪN]` về số tầng và vị trí ICU (N6: ICU ở Tầng 2, không có tầng 4). Có thể bệnh viện đã cải tạo/nâng tầng sau 2020 nhưng **không có nguồn nào xác nhận**; không được ghi "theo sơ đồ chính thức".
- **NHÀ B4**: Tầng 2 `Khoa giải phẫu bệnh và khoa dinh dưỡng` | `Hội đồng giám định y khoa tỉnh`; Tầng 1 `KHOA HỒI SỨC CẤP CỨU`. → App khớp (`[ĐÃ XÁC MINH]` theo sơ đồ cũ); các chi tiết "Phòng cấp cứu lưu & tiểu phẫu", "Sảnh đón xe cứu thương" là suy diễn, chưa xác minh.
- **NHÀ B6**: T5 `Khoa Răng - Hàm - Mặt` | `Khoa mắt`; T4 `Khoa Tai - Mũi - Họng` | `Khoa phụ sản`; T3 `Khoa phụ sản`; T2 `Khoa sơ sinh`; T1 `Khoa nhi`. → App khớp phần lớn; app ghi T2 "Khoa Nhi · Đơn nguyên Sơ sinh" thay vì **Khoa Sơ sinh** riêng; app thiếu tên "Khoa Sơ sinh" trong mô tả tầng (danh sách 45 hiện hành không có Khoa Sơ sinh, nên có thể đã nhập/gộp — chưa rõ).
- **NHÀ B8**: T5 `Ngoại phẫu thuật thần kinh ung bướu`; T4 `Khoa ngoại tổng hợp`; T3 `Khoa ngoại tiết niệu & Nam học`; T2 `Khoa ngoại chấn thương - Chỉnh hình`; T1 `Khoa ngoại chấn thương - Chỉnh hình`. Ngoài ra có ô riêng `Vật lý trị liệu - Phục hồi chức năng` (nhà nhỏ liền kề phía trái B8). → App: T5 Ngoại thần kinh, T4 Ngoại tổng hợp, T3 Tiết niệu, T2 CTCH, **T1 VLTL–PHCN** → T1 `[MÂU THUẪN]`; VLTL–PHCN nay thuộc toà Ung bướu – PHCN mới (N8) nên càng nên sửa.
- **NHÀ B7 (thời điểm cũ, 5 tầng)**: T5 `Khoa da liễu` | `Y học cổ truyền`; T4 `Khoa nội tim mạch`; T3 `Khoa nội tim mạch`; T2 `Khoa nội tổng hợp`; T1 `Khoa nội tổng hợp` | `Đơn nguyên lọc máu`. → App: T5 Tâm–Thần kinh + Nội tiết; T4 Nội tim mạch (DSA); T3 Nội tiêu hóa; T2 Nội tổng hợp; T1 Thận nhân tạo. `[MÂU THUẪN]` với N6; có thể do bố trí lại sau khi có toà mới nhưng **không xác minh được**.
- **NHÀ A1**: khối `HỘI TRƯỜNG LỚN`; T3 `Phòng điều dưỡng, QLCL` | `Phòng kế hoạch tổng hợp` (+1 phòng chữ nhỏ khó đọc); T2 `Ban giám đốc` + `Phòng tài chính - KT` | `Phòng tổ chức cán bộ`; T1 `Văn thư` | `Phòng công nghệ TT`. → App: BGD + TC cán bộ + KHTH ở T3, Điều dưỡng + QLCL ở T2 → `[MÂU THUẪN]`: N6 đặt **Ban Giám đốc và Phòng Tổ chức cán bộ ở Tầng 2**, Điều dưỡng & QLCL ở Tầng 3.
- **NHÀ A2**: chỉ ghi `KHOA KHÁM BỆNH`, mái đỏ (hipped). Không ghi số tầng. → App ghi 2 tầng: `[KHÔNG XÁC MINH ĐƯỢC]`; các chi tiết "24 phòng khám", "Kiosk VNeID/CCCD", "thanh toán VietQR", "Tổ Công tác xã hội" tại A2: `[KHÔNG XÁC MINH ĐƯỢC]`.
- **NHÀ B15**: `Khu chụp cộng hưởng từ` → tên chính thức trên sơ đồ là **NHÀ B15**, không phải B16. App dùng id `B16`, tên "Nhà B15/B16" → đề xuất đổi hiển thị thành `Nhà B15 · Khu chụp Cộng hưởng từ (MRI)`; **B16 không xuất hiện trên sơ đồ** `[KHÔNG XÁC MINH ĐƯỢC]`. (Bài N2 xác nhận có máy MRI 1.5T.)
- **NHÀ B18**: `Khoa kiểm soát nhiễm khuẩn và phòng hành chính quản trị` → đây chính là chức năng app đang gán cho `B12`. App ghi "Nhà B12 · Kiểm soát nhiễm khuẩn & Hành chính quản trị" → `[MÂU THUẪN mã toà]`: sơ đồ cũ gọi toà này là **B18**; còn **NHÀ B12** trên sơ đồ là "Khoa nội thần kinh cơ xương khớp" (khu sau bên phải). Cần bệnh viện xác nhận đã đổi tên/đánh số hay chưa.
- **KD**: sơ đồ ghi `Phòng vật tư y tế` / `Khoa dược` → app `KD` ("Nhà Dược · Khoa Dược & Phòng Vật tư – Thiết bị Y tế") khớp chức năng `[ĐÃ XÁC MINH]`; mã "KD" và tên "Nhà Dược" là quy ước app.
- **NHÀ B11**: `Khoa bệnh nhiệt đới` → app "Khoa Truyền nhiễm (Bệnh Nhiệt Đới)" khớp `[ĐÃ XÁC MINH]`; số tầng 3 trong app không có trên sơ đồ.
- **NHÀ B13**: sơ đồ cũ ghi `Khoa lao & bệnh phổi`; app ghi `Khoa Y, Dược học Cổ truyền` → `[MÂU THUẪN với sơ đồ cũ]`, có thể đã hoán đổi sau khi có toà mới; không xác minh được. (N4 hiện hành vẫn có Khoa Nội hô hấp – Lao và Khoa Y, dược học cổ truyền.)
- **Khu hạ tầng phía sau** (sơ đồ cũ): `NHÀ C14`, `NHÀ TANG LỄ`, `Bể nước 200 m³` (20), `Trạm bơm` (21), `Khí ga & oxy` (22), `Trạm điện` (23), `Khu xử lý nước thải`, `KHU SỬ LÝ CHẤT THẢI`, `Nhà để xe máy CBNV`, `Ban bảo vệ và CSSK cán bộ tỉnh`. → App khớp tên/ý nghĩa các hạng mục TN/TB/GAS/TD/C14/ĐT/XLNT/NXNT/PCCC `[ĐÃ XÁC MINH một phần]`; số hiệu (20)-(23), "Trạm Khí Ga & Oxy", "Trạm Điện" là có căn cứ; chi tiết "bể nước 200 m³ & trạm bơm khí" gộp chung ở TN thì sơ đồ tách riêng bể nước (20) và trạm bơm (21).
- **Mặt tiền Đường Cù Chính Lan (sơ đồ cũ, từ trái = Hướng đi Hà Nội → phải = Hướng đi trung tâm TP. Hòa Bình):** `Khoa Dinh Dưỡng` → `Nhà để xe máy khách hàng` → `Siêu thị mini` → `Phòng bảo vệ` → **CỔNG VÀO** → `Nhà thuốc` → `Nhà để xe máy CBNV` (dãy dài) → **CỔNG VÀO** → `Ban bảo vệ và CSSK cán bộ tỉnh`. Dọc mặt tiền có `Hành lang giao thông` (dải mái che/hành lang); phía sau là `Đường vành đai phục vụ tang lễ`. Bên trong, cạnh B3–A1 có `Siêu thị mini` và `Căng tin`.
  - **Đối chiếu app:** app đặt `A6 Khám dịch vụ` (x=-76), `HM Hiến máu` (x=-46), `BV` (x=-23), `TH` (x=14), `PKK` (x=48), `PCCC` (x=94) và Cổng 1 ở x=-5. → `[MÂU THUẪN]`: sơ đồ cũ **không có A6, không có nhà Hiến máu nhân đạo**; ở phía Hà Nội (bên trái) là **Khoa Dinh Dưỡng**, kế đó là **Nhà để xe máy khách hàng nằm TRƯỚC Phòng bảo vệ và Cổng vào**, tức PKK ở bên trái cổng; app lại đặt PKK (x=48) bên phải Nhà thuốc (x=14) và bên phải cổng (x=-5). Sơ đồ cũng không có dãy "Nhà để xe máy CBNV" dài sát mặt tiền như app (app đặt PKC2 ở trong, x=92, z=28).
  - Sơ đồ chỉ có **2 lối "CỔNG VÀO"** trên mặt tiền, không đánh số Cổng 1/2/3, không thấy cổng sau riêng (chỉ có đường vành đai phục vụ tang lễ). Tên "Cổng số 1", "Cổng số 2", "Cổng Vành đai" trong `HOSPITAL_GATES` là quy ước của ứng dụng, **không phải tên chính thức**; mô tả "Cổng 1 ô tô & cấp cứu / Cổng 2 xe máy" chưa có nguồn chính thức.
  - Vị trí Cổng 1 (giữa Phòng bảo vệ và Nhà thuốc, thẳng trục B3 – Hòn non bộ) **phù hợp** với app (gate1 x=-5 trước B3).
  - Có thể bệnh viện đã xây mới khu mặt tiền (A6, nhà hiến máu…) sau 2020 — **không xác minh được**; nhưng không được trích sơ đồ chính thức để bảo chứng các chi tiết này.

## 4. Ban lãnh đạo — đối chiếu `HOSPITAL_LEADERSHIP_2026`

Nguồn N3 (cập nhật "Từ tháng 2/2026"):
1. **Thầy thuốc ưu tú, Tiến sĩ, Bác sĩ Nguyễn Hoàng Diệu – Giám đốc Bệnh viện** (đồng thời là người chịu trách nhiệm nội dung, Bí thư Đảng uỷ theo ngữ cảnh trang).
2. **Bác sĩ chuyên khoa II Nguyễn Quốc Phương – Phó Giám đốc Bệnh viện, Trưởng khoa Chẩn đoán hình ảnh.**
3. **Bác sĩ chuyên khoa II Trần Hoàng Dương – Phó Giám đốc Bệnh viện, Trưởng khoa Nội tim mạch.**

| Trường | Hiện tại | Kết luận / đề xuất |
|---|---|---|
| Họ tên, học hàm/học vị, chức danh | TTƯT.TS.BS Nguyễn Hoàng Diệu; BSCKII Nguyễn Quốc Phương; BSCKII Trần Hoàng Dương | `[ĐÃ XÁC MINH]` — giữ nguyên |
| `specialtyNote` | PGĐ Phương "Phụ trách khối Cận lâm sàng, Chẩn đoán hình ảnh & Công nghệ thông tin"; PGĐ Dương "Phụ trách khối Lâm sàng, Nội tim mạch & Đào tạo – Chỉ đạo tuyến" | `[KHÔNG XÁC MINH ĐƯỢC]` phần phân công khối; N3 chỉ nêu kiêm Trưởng khoa CĐHA / Trưởng khoa Nội tim mạch. Đề xuất: `Phó Giám đốc · Trưởng khoa Chẩn đoán hình ảnh` và `Phó Giám đốc · Trưởng khoa Nội tim mạch`; bỏ phần "phụ trách khối … & CNTT/Đào tạo" nếu không có văn bản |
| `blockId` / `floorLabel` | A1 · Tầng 3 | `[MÂU THUẪN]` với N6: Ban Giám đốc ở **Nhà A1 · Tầng 2**. Đề xuất đổi `floorLabel` thành `Nhà A1 · Tầng 2` (và sửa A1 T3/T2 tương ứng), trừ khi bệnh viện xác nhận đã chuyển tầng |

## 5. Các toà nhà mới & khoa phòng — đề xuất sửa cụ thể

### 5.1. Nhà khoa Ung bướu và Phục hồi chức năng (N8 — `[ĐÃ XÁC MINH]`)
- Quy mô: **7 tầng gồm 6 tầng nổi + 01 tầng hầm**; tổng diện tích ~**5.096 m²**; công suất thiết kế **80 giường**; khởi công 02/10/2020; bàn giao, đưa vào sử dụng **15/8/2023**.
- Thuộc Dự án "Bệnh viện Đa khoa tỉnh Hòa Bình mở rộng" (vốn ODA Quỹ Ả-rập Xê-út phát triển + vốn đối ứng; tổng mức đầu tư 437 tỷ đồng; 2 toà, tổng công suất 260 giường).
- Trước đó **Nhà khoa nội và chống nhiễm khuẩn** đã khánh thành, bàn giao **03/6/2020**.

**Đề xuất sửa `hospitalData.ts`:**
- `B5` hiện tại: `name: 'Nhà B5 · Tòa nhà Khoa Ung Bướu'`, `shortTitle: 'Khoa Ung Bướu 6T'`, `floors: 6`, summary "6 tầng chuyên sâu…".
  → Đề xuất: `name: 'Nhà khoa Ung bướu và Phục hồi chức năng'`, `shortTitle: 'Ung bướu & PHCN'`, `floors: 7` (hoặc giữ 6 tầng nổi + ghi chú `note: '7 tầng gồm 6 tầng nổi và 01 tầng hầm · ~5.096 m² · 80 giường · bàn giao 15/8/2023'`), bổ sung **Khoa Vật lý trị liệu – Phục hồi chức năng** vào `floorDetails`/summary. Mã "B5" và vị trí (x=48, z=-30, sau B6) **chưa được nguồn chính thức xác nhận** — chỉ nên ghi nhãn "B5" như quy ước hiển thị, không khẳng định là tên chính thức. Các chi tiết "Khu điều trị nội trú chất lượng cao", "chăm sóc giảm nhẹ & điều trị đích", "truyền hóa chất ban ngày", "hội chẩn K" ở từng tầng: `[CÓ VẺ BỊA]` (không có nguồn; có thể một phần đúng thực tế nhưng không được ghi như dữ liệu chính thức).
- `DEPARTMENT_BLOCK_MAP['Khoa Vật lý trị liệu – Phục hồi chức năng']`: hiện `B8 / Tầng 1` → đề xuất `B5` (tầng cụ thể chưa xác minh; ghi `Tầng 1–?` hoặc chỉ `B5`). B8 T1 theo N6 là Khoa Ngoại chấn thương – Chỉnh hình.
- `HOSPITAL_BLOCKS` B8 `floorDetails` T1: hiện "Khoa VLTL–PHCN, Phòng tập vận động & điện trị liệu" → đề xuất `Khoa Ngoại chấn thương – Chỉnh hình` (theo N6) hoặc để trống chờ xác nhận.
- `HOSPITAL_PROFILE_2026.totalBeds`: có thể bổ sung 80 giường thiết kế của toà mới (không thay 905/935).

### 5.2. Khoa Nội tim mạch & "toà nhà 9 tầng" (N9, đăng 15/03/2021 — `[ĐÃ XÁC MINH]`)
- Bài N9: "Hiện tại, khoa Nội tim mạch BVĐK tỉnh Hoà Bình được phân bố tại nhà toà nhà 9 tầng với hai khu tầng 5 và 6. Tổng số cán bộ khoa gồm 11 bác sỹ và 20 điều dưỡng." Từ 2020 đã triển khai can thiệp tim mạch, siêu âm lòng mạch, cấy tạo nhịp tim vĩnh viễn.
- **Mâu thuẫn:** app ghi Khoa Nội tim mạch tại **B7 Tầng 4** (và video `N4ojPOFV_ew` "Tầng 4 tòa Nhà B7"); app ghi B9 **7 tầng**, B7 5 tầng. Không có toà nào trong app là 9 tầng. Nhiều khả năng toà 9 tầng là toà được bàn giao 03/6/2020 ("Nhà khoa nội và chống nhiễm khuẩn") — tức khối Nội mới, có thể ứng với B9 trong app — nhưng **bài N9 không nêu mã toà**, nên việc gán B9 là suy luận.
- **Đề xuất:** (a) sửa `DEPARTMENT_BLOCK_MAP['Khoa Nội tim mạch']` và `B7.floorDetails`/video Nội tim mạch: tạm ghi `B9` (hoặc "toà nhà 9 tầng") `Tầng 5–6`, đồng thời `B9.floors` xem lại 7 → 9; (b) tốt nhất là **ẩn phân tầng cụ thể của B7/B9/B5/B12/B13** cho đến khi có sơ đồ mới từ bệnh viện, chỉ giữ tên khoa + toà nếu có nguồn; (c) các tầng còn lại của B9 (Nội hô hấp – Lao T6, Da liễu T5, Nội tổng hợp T3, KSNK mở rộng T2, Thận nhân tạo T1) và B7 (Tâm–Thần kinh + Nội tiết T5, Nội tiêu hóa T3, Nội tổng hợp T2, Thận nhân tạo T1) là `[KHÔNG XÁC MINH ĐƯỢC]`/`[CÓ VẺ BỊA]`.

### 5.3. Các khoa khác trong `DEPARTMENT_BLOCK_MAP` — mức độ tin cậy
- **Có căn cứ từ N6 (sơ đồ cũ, có thể đã thay đổi):** Khám bệnh → A2; Hồi sức cấp cứu → B4 T1; Giải phẫu bệnh, Dinh dưỡng → B4 T2; Ngoại tổng hợp → B8 T4; Ngoại tiết niệu & Nam học → B8 T3; CTCH → B8 T2 (N6 còn ghi T1); Ngoại thần kinh → B8 T5 (N6: "Ngoại phẫu thuật thần kinh ung bướu"); Phụ sản, Nhi, Mắt, RHM, TMH → B6 (đúng tầng N6, trừ Nhi/Sơ sinh); Phẫu thuật GMHS → B3 (N6: T3, app: T4); Hóa sinh/Vi sinh/Huyết học → B3 T2 (N6 gộp "xét nghiệm huyết học hóa sinh - vi sinh"); CĐHA → B3 T1 (đúng); KSNK + HCQT → toà mang mã B12 trong app nhưng N6 gọi B18; Dược + VTYT → KD; Truyền nhiễm → B11; BVSK cán bộ → toà "Ban bảo vệ và CSSK cán bộ tỉnh" (N6) — app gán PCCC, mã này là quy ước.
- **Không có căn cứ/trái sơ đồ cũ:** Hồi sức tích cực 1 & 2 → B3 T3 (N6: ICU ở T2, chỉ 1 khoa "Hồi sức tích cực"); Nội tổng hợp B7 T2, Nội tiêu hóa B7 T3, Nội tim mạch B7 T4, Tâm–Thần kinh B7 T5, Nội tiết B7 T5, Thận nhân tạo B7 T1, Nội hô hấp – Lao B9 T6, Da liễu B9 T5, Y dược học cổ truyền B13, Ung bướu B5, VLTL–PHCN B8 T1, toàn bộ phân tầng A1 (xem §3.1), Quản lý chất lượng A1 T2 (N6: A1 T3), Hành chính quản trị B12 T2 (N6: thuộc B18), Công nghệ thông tin A1 T1 (khớp N6), Văn thư A1 T1 (khớp N6).
- **Khuyến nghị mạnh:** đổi nhãn UI từ "chính xác 100%", "theo sơ đồ chính thức" thành "vị trí tương đối theo mô hình 3D, đối chiếu sơ đồ cũ 2018; một số khoa đã chuyển toà – cần cập nhật". Với người bệnh, chỉ đường tới **toà** là hữu ích; chỉ đường tới **tầng** sai còn tệ hơn không có.

## 6. `youtubeVideos.ts` — đối chiếu

- `OFFICIAL_YOUTUBE_CHANNEL.url` = `https://www.youtube.com/@BenhVienDaKhoaTinhHB`: `[ĐÃ XÁC MINH]` — trang chủ N1 có liên kết "Khám phá kênh Youtube của bệnh viện" trỏ đúng handle này. Tên kênh, `channelId UCF1nPOpxzP7z2BNpwSMkXYQ`, danh sách video/lượt xem/thời lượng: **chưa xem được YouTube → `[KHÔNG XÁC MINH ĐƯỢC]`**.
- `HOSPITAL_YOUTUBE_VIDEOS`: 25 video với tiêu đề rất cụ thể (nhiều video ghi published "10/2026", "11/2026", "2026", views…). Không có nguồn nào trong trang chính thức (danh sách tin mới nhất 12/2026 không nhắc các video này). **Không kết luận là bịa**, nhưng phải ghi `[KHÔNG XÁC MINH ĐƯỢC]`; không nên giữ nhãn "100% verified official YouTube videos".
- Các mâu thuẫn nội dung với nguồn chính thức:
  1. Video `u346db8zChQ` "Khoa Hồi sức Tích cực 1 … Tầng 3 Nhà B3": N6 ghi ICU ở **Tầng 2** B3 → `[MÂU THUẪN]`.
  2. Video `N4ojPOFV_ew` "Khoa Nội Tim mạch … Tầng 4 tòa Nhà B7": N9 ghi Nội tim mạch ở **toà nhà 9 tầng, tầng 5–6** → `[MÂU THUẪN]`.
  3. `tour-b3` mô tả B3 4 tầng (T1 CĐHA & nội soi, T2 Hóa sinh/Vi sinh/Huyết học, T3 ICU 1–2, T4 PT GMHS): N6 vẽ B3 **3 tầng** với T3 PT GMHS, T2 gồm xét nghiệm + Hồi sức tích cực, T1 CĐHA + nội soi/siêu âm/điện TD/phòng họp → `[MÂU THUẪN]`.
  4. Video `8h-6E1DAeb8` "Khoa Nội tiết … Tầng 5 Nhà B7": không nguồn → `[KHÔNG XÁC MINH ĐƯỢC]`.
  5. Video `iolQJTIGf0o` "Khoa Ung bướu (Nhà B5)": tên toà Ung bướu – PHCN đã xác minh (N8) nhưng mã B5 và việc chỉ có Ung bướu (không có PHCN) chưa đúng → cập nhật thành "Nhà khoa Ung bướu và Phục hồi chức năng".
  6. Video `_hX_jsDaLLE` "Khoa Chẩn đoán Hình ảnh (Nhà B3 & B16)" + summary "MRI tại Nhà B15/B16": N6 gọi **Nhà B15**; đề xuất "Nhà B3 & B15", bỏ B16 nếu không xác minh được.
  7. Video `ALfqL7KbKOc` "Hành chính Quản trị … Tầng 2 Nhà B12": N6 ghi HCQT thuộc **Nhà B18** → `[MÂU THUẪN mã toà]`; tầng 2 chưa xác minh.
  8. Video `Fc7cj0hyQeo` "Quản lý Chất lượng … Tầng 2 Nhà A1": N6 ghi QLCL ở **Tầng 3 Nhà A1** → `[MÂU THUẪN]`.
  9. Video `4iV2eeGhj60` "Nội soi phế quản … Tầng 6 Nhà B9": chưa xác minh; B9 có phải toà 9 tầng không cũng chưa rõ.
  10. Video `G052ovTxe8U` "Ngoại tổng hợp Tầng 4 Nhà B8", `ZmUyCKTcuO4` "Tiết niệu & Nam học Tầng 3 Nhà B8", `9uxUAxDXfOA` "TMH Tầng 4 Nhà B6", `k7IX96yUk_c` "Vi sinh Tầng 2 Nhà B3": phù hợp N6 `[ĐÃ XÁC MINH theo sơ đồ cũ]`.
  11. `maL7QKC7-68` mô tả "từ Cổng số 1 vào Khoa Khám bệnh (Nhà A2)… nhận thuốc tại Nhà thuốc": phù hợp sơ đồ cũ (A2 bên trái cổng, Nhà thuốc bên phải cổng) ở mức tương đối; chưa xem video.
- `HOSPITAL_HISTORY_MILESTONES`: các mốc 1948, 1958–1960, 1991, "01/11/2004 theo Quyết định số 2168/QĐ-UB", "2006–2007 khánh thành khu Kỹ thuật cao viện trợ Nhật Bản", "2025–12/2026" → **`[KHÔNG XÁC MINH ĐƯỢC]`**; trang Giới thiệu N2 không có mục lịch sử, chỉ có ảnh "Khu nhà Kỹ thuật cao Việt Nhật" và thành tựu từ 2019. Số hiệu quyết định và mốc 2006–2007 rất cụ thể nhưng không có nguồn → `[CÓ VẺ BỊA]`, nên bỏ hoặc ghi rõ "tư liệu tham khảo chưa kiểm chứng". (Tiêu đề video "77 năm … 1948–2025" gợi ý mốc 1948 có thể có thật, nhưng chưa xem video.)
- `GUIDED_3D_TOUR_STOPS` / `PATIENT_CHECKUP_STEPS`: mô tả quy trình khám 4 bước, "thanh toán QR", "Kiosk VNeID/CCCD", "lấy số tự động", "xuất trình CCCD gắn chip/VNeID/thẻ BHYT VssID" → `[KHÔNG XÁC MINH ĐƯỢC]` trên website; trang chủ chỉ có liên kết "Đăng ký khám bệnh", "Thẻ khám bệnh thông minh", "Khai báo y tế" (Google Form), "Tra kết quả XN qua website — Tính năng đang được cập nhật". Đề xuất hạ giọng thành hướng dẫn chung ("mang CCCD/thẻ BHYT, liên hệ quầy tiếp đón/tổng đài") thay vì khẳng định công nghệ cụ thể.
- `tour-overview` "3,9 ha", "33 khối nhà", "7 cầu nối", "cách Cầu Hữu Nghị chưa đầy 300 m" → chưa xác minh (khoảng cách ước lượng từ OSM, không phải nguồn chính thức).
- `tour-gate1` "rẽ trực tiếp qua điểm mở dải phân cách Đường Cù Chính Lan": không có nguồn chính thức; lưu ý người dùng xác nhận đường Cù Chính Lan không có dải phân cách (thuộc task-12).

## 7. `partnersData.ts` — đối chiếu

### 7.1. `CENTRAL_HOSPITAL_PARTNERS`
| Đối tác | Tuyên bố trong app | Kết luận |
|---|---|---|
| Bệnh viện Bạch Mai | "Hợp tác toàn diện & Bệnh viện vệ tinh"; Telehealth, đào tạo | `[ĐÃ XÁC MINH một phần]` Trang chủ N1: "bệnh viện vệ tinh của các bệnh viện đầu ngành … Bạch Mai, Việt Đức, Nhi trung ương". Tin 14/12/2026: BVĐK Hòa Bình phối hợp BV Bạch Mai khai mạc khóa đào tạo "Phương pháp dạy – học lâm sàng…"; 07–11/12/2026 khóa "Cập nhật chuyên đề Nội tiết – Đái tháo đường". "Hợp tác toàn diện", "Telehealth", "chuyển giao kỹ thuật cao" cụ thể: chưa xác minh |
| Bệnh viện Hữu nghị Việt Đức | "Chỉ đạo tuyến & Phẫu thuật chuyên sâu" | `[ĐÃ XÁC MINH một phần]` là bệnh viện vệ tinh (N1); nội dung "mổ nội soi, chấn thương chỉnh hình, sọ não, gây mê" chưa xác minh |
| Bệnh viện Tim Hà Nội | "Ký kết hợp tác chuyên ngành Tim mạch"; DSA, máy tạo nhịp, siêu âm lòng mạch | `[ĐÃ XÁC MINH]` N9 (15/03/2021): lễ ký kết hợp tác toàn diện lĩnh vực tim mạch ngày 11/3; nội dung gồm đào tạo, chuyển giao kỹ thuật, hội chẩn, can thiệp tim mạch, phẫu thuật tim mạch… "Điện sinh lý tim" không có trong bài → bỏ/giảm |
| Bệnh viện Nhi Trung ương | "Bệnh viện vệ tinh Nhi khoa & Sơ sinh"; hội chẩn 24/7 | `[ĐÃ XÁC MINH một phần]` là bệnh viện vệ tinh (N1); "hội chẩn 24/7", "đào tạo hồi sức sơ sinh" chưa xác minh |
| Bệnh viện K Trung ương | "Liên kết chuyên khoa Ung bướu" | `[KHÔNG XÁC MINH ĐƯỢC]` — tìm `/search?q=Bệnh viện K` chỉ ra bài nghiên cứu có nhắc BV K, không có tin hợp tác. Trong khi đó N11 có tin hợp tác Ung bướu với **Bệnh viện Đại học Phenikaa** (06/10/2025). Đề xuất: bỏ BV K khỏi danh sách đối tác hoặc thay bằng Phenikaa (có nguồn), hoặc hạ nhãn "chưa xác minh" |
| Bệnh viện Đại học Y Hà Nội | "Hội chẩn từ xa Telehealth & Đào tạo"; giao ban hội chẩn ca khó hàng tuần | `[ĐÃ XÁC MINH một phần]` có nhiều bài hợp tác: 770 (biên bản hợp tác), 938 (cử bác sĩ về hỗ trợ trực tiếp), 953 (chuyên gia Tim mạch khám theo yêu cầu), 826, 678; đào tạo. "Giao ban hội chẩn hàng tuần", "Telehealth", "liên kết block B3/B16" chưa xác minh |
- Thiếu trong danh sách (có nguồn chính thức N11): **Bệnh viện Đại học Phenikaa** (hợp tác chuyên môn Ung bướu, tin 06/10/2025), **Trường ĐH Y Dược Hải Phòng**, **Trường ĐH Y Dược Thái Nguyên** (ký kết hợp tác đào tạo), Bệnh viện Đại học Y Hà Nội (đã có). Nên thêm Phenikaa vào nhóm đối tác ung bướu.
- `linkedBlockIds` của từng đối tác: suy diễn, `[KHÔNG XÁC MINH ĐƯỢC]`.

### 7.2. `DIGITAL_HEALTH_SYSTEMS` & `ECOSYSTEM_PARTNERS` — phần lớn `[KHÔNG XÁC MINH ĐƯỢC]`/`[CÓ VẺ PHÓNG ĐẠI]`
- Trang chủ N1 **không** có các từ khoá: VNeID, VietQR, VietinBank, Bảo Việt, Zalo, BHYT, "chuyển đổi số", EMR, PACS, LIS, HIS+HSM (chỉ có liên kết "Hướng dẫn sử dụng HIS", "Thẻ khám bệnh thông minh", "Thẻ bảo hiểm nhân thọ", "dịch vụ bảo lãnh viện phí", "Đăng ký khám bệnh", "Khai báo y tế" Google Form, "Tra kết quả XN qua website – Tính năng đang được cập nhật"). N2 chỉ nói chung về đổi mới, đào tạo, kỹ thuật; không nêu EMR/LIS/PACS/giải thưởng.
- Đề xuất: **không hiển thị** các khẳng định "Bệnh án điện tử không giấy tờ – Giải thưởng Chuyển đổi số Việt Nam", "LIS 2-chiều", "PACS không in phim", "HIS + HSM đạt chuẩn Bộ Y tế", "Kiosk VietQR/CCCD", "VietinBank & Viettel", "Bảo hiểm Bảo Việt", "Zalo OA" như dữ liệu thực tế, cho đến khi bệnh viện cung cấp xác nhận. Có thể giữ mô tả trung tính: "Bệnh viện có triển khai phần mềm HIS, thẻ khám bệnh thông minh, tra cứu kết quả xét nghiệm trực tuyến (đang cập nhật), tổng đài CSKH 0353.919.595".
- `mapWeatherCodeTo3DEffect` / `getWeatherEffectLabel`: không phải thông tin bệnh viện, không đối chiếu trong tài liệu này (logic WMO tự kiểm chứng bằng test hiện có).

## 8. Điều KHÔNG xác minh được (tóm tắt)
- Lịch sử thành lập (1948, 1958–1960, 1991, 2004, 2006–2007), Quyết định 2168/QĐ-UB, ngày truyền thống 01/01.
- Số khối nhà (33), số cầu nối (7), diện tích khuôn viên 3,9 ha, kích thước mặt tiền/sâu, mã OSM.
- Phân tầng hiện tại (2026) của B3, B5, B7, B9, B12, B13, B16, A1, A2, A6; sự tồn tại của A6, HM, B16, PKO 3 tầng, PKC1, PKC2; chức năng "nhà để xe nhiều tầng PKO", "nhà để xe máy CBNV".
- Bãi đỗ xe: quy trình gửi xe, vé, barie, giờ gửi xe, phí — **không có thông tin chính thức** trên website; sơ đồ cũ chỉ cho biết vị trí các nhà để xe (xem §3.1).
- Giờ làm việc cụ thể (07:00–17:00, T7), cấp cứu 24/7 (chưa có câu chữ xác nhận, dù có Khoa Hồi sức cấp cứu).
- Sáp nhập tỉnh: **gián tiếp xác nhận** qua việc site dùng "Tỉnh Phú Thọ", "Sở Y tế Phú Thọ" (N2), "Hội Y Dược học tỉnh Phú Thọ" (tin 30/11/2026); **không xác minh được** số hiệu nghị quyết/ngày hiệu lực cụ thể (không truy cập được báo chí/cổng tỉnh).
- Danh sách video YouTube, lượt xem, ngày đăng, nội dung video; nguồn ảnh kiến trúc thực tế.
- Đối tác Bệnh viện K; mức độ "Telehealth", "hội chẩn hàng tuần"; toàn bộ hệ sinh thái số (EMR/LIS/PACS/VietQR/VNeID/Zalo/Bảo Việt).
- Các đối tác/khoa trong bài có thể đã thay đổi sau 2023–2026 mà website chưa cập nhật (ví dụ sơ đồ 2018).

## 9. Danh sách hành động ưu tiên (đề xuất cho lead)
1. **Ngừng khẳng định "chính xác 100% / theo sơ đồ chính thức"** cho `floorDetails` & `DEPARTMENT_BLOCK_MAP`; thêm disclaimer "phân tầng tham khảo, có thể thay đổi".
2. **Sửa các mâu thuẫn có nguồn rõ ràng:**
   - B5 → "Nhà khoa Ung bướu và Phục hồi chức năng", 7 tầng (6 nổi + 1 hầm), ~5.096 m², 80 giường; thêm PHCN; bỏ PHCN khỏi B8 T1.
   - Nội tim mạch: B7 T4 → toà 9 tầng (khả năng B9) T5–6; xem lại `B9.floors` 7 → 9.
   - Ban Giám đốc: A1 Tầng 3 → Tầng 2 (và điều chỉnh A1: Điều dưỡng/QLCL T3; TC cán bộ T2).
   - B3: ghi chú rõ sơ đồ chính thức (cũ) vẽ 3 tầng, ICU T2; dữ liệu 4 tầng chưa được xác nhận.
   - B15 thay vì B16/"Nhà B15/B16"; xem lại B12 ↔ B18.
3. **Sửa hồ sơ:** địa chỉ "Tổ 10, Phường Hòa Bình, Tỉnh Phú Thọ" (chú thích chân trang ghi Tổ 11); bỏ/giảm `workingHours` chi tiết; website dùng http; bỏ nhãn "Cập nhật thực tế 12/2026"; bổ sung 827 nhân lực (6/2025), 93 kỹ thuật mới (2019), bệnh viện vệ tinh Bạch Mai – Việt Đức – Nhi TW, "Khu nhà Kỹ thuật cao Việt Nhật".
4. **Đối tác:** bỏ/hạ nhãn BV K; bổ sung Phenikaa (ung bướu), ĐH Y Dược Hải Phòng/Thái Nguyên (đào tạo); bỏ các chi tiết chưa xác minh (điện sinh lý tim, hội chẩn 24/7, giao ban hàng tuần); gỡ hoặc ghi "đang cập nhật" các hệ thống EMR/LIS/PACS/VietQR/VNeID/Zalo/Bảo Việt.
5. **YouTube/tour:** không gắn nhãn "100% verified"; sửa các mô tả mâu thuẫn (B3, Nội tim mạch, QLCL A1, HCQT B12, MRI B15); bỏ các mốc lịch sử chưa kiểm chứng; xem xét ẩn các video có tiêu đề/ngày đăng không kiểm chứng được.
6. **Việc cần bệnh viện xác nhận (đề xuất liên hệ Phòng HCQT/CNTT):** sơ đồ phân tầng mới nhất; danh sách toà nhà & mã toà (B5/B7/B9/B12/B15/B18/A6); giờ khám, bãi xe; các hệ thống số đang dùng.

---
*Phụ lục ảnh:* ảnh sơ đồ chính thức đã tải về máy cục bộ `%TEMP%\hbresearch\sodobv.jpg` (nguồn N6). Không lưu ảnh vào repo để tránh vượt phạm vi ghi; có thể tải lại từ URL N6.
