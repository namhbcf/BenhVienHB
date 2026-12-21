/**
 * Nội dung hướng dẫn tĩnh của Sổ tay chỉ dẫn 3D — Bệnh viện Đa khoa Hòa Bình:
 * - GUIDED_3D_TOUR_STOPS: 6 điểm dừng tham quan 3D (lời dẫn chữ, không phát video/AI).
 * - PATIENT_CHECKUP_STEPS: quy trình 4 bước khi đi khám ngoại trú.
 * - HOSPITAL_HISTORY_MILESTONES: các mốc lịch sử dùng trong hồ sơ bệnh viện.
 *
 * Catalog video YouTube và các helper trình phát đã được gỡ bỏ (dữ liệu chết,
 * không UI nào render — xem docs/research/06-ai-and-realism-audit.md §3.4).
 * Tên tệp được giữ nguyên để không phải sửa import ở App.tsx, GuidedTourBar,
 * HospitalInfoModal, patientJourney và các tệp kiểm thử.
 */

export interface HistoryMilestone {
  year: string;
  title: string;
  detail: string;
}

export interface CheckupStep {
  step: number;
  title: string;
  detail: string;
  blockId: string;
  blockLabel: string;
}

export interface GuidedTourStop {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  cameraPreset?: string;
  blockId?: string;
  highlightFact: string;
}

export const HOSPITAL_HISTORY_MILESTONES: HistoryMilestone[] = [
  {
    year: '1948',
    title: 'Thành lập tiền thân Nhà thương Hòa Bình',
    detail:
      'Ra đời trong kháng chiến chống Pháp, đặt nền móng chăm sóc sức khỏe cho bộ đội và nhân dân các dân tộc tỉnh Hòa Bình.',
  },
  {
    year: '1958–1960',
    title: 'Xây dựng cơ sở kiên cố đầu tiên',
    detail:
      'Đầu tư khu nhà gạch ngói kiên cố trực thuộc Ty Y tế với đội ngũ ban đầu khoảng 60 cán bộ, y bác sĩ.',
  },
  {
    year: '1991',
    title: 'Tái lập tỉnh · Quy mô 200 giường bệnh',
    detail:
      'Đổi tên thành Bệnh viện tỉnh Hòa Bình, từng bước mở rộng các chuyên khoa nội, ngoại, sản, nhi cơ bản.',
  },
  {
    year: '01/11/2004',
    title: 'Chính thức mang tên Bệnh viện Đa khoa tỉnh Hòa Bình',
    detail:
      'Theo Quyết định số 2168/QĐ-UB của UBND tỉnh; chọn ngày 01/01 hằng năm làm Ngày truyền thống của Bệnh viện.',
  },
  {
    year: '2006–2007',
    title: 'Khánh thành khu Kỹ thuật cao viện trợ Nhật Bản',
    detail:
      'Bước ngoặt hiện đại hóa hạ tầng y tế với khu phẫu thuật, hồi sức, chẩn đoán hình ảnh trung tâm (Nhà B3) và hệ thống cầu nối.',
  },
  {
    year: '2025–12/2026',
    title: 'Bệnh viện Đa khoa Hạng I · 935 giường thực kê & 45 khoa phòng',
    detail:
      'Nâng cấp cơ sở vật chất, mở rộng kỹ thuật chuyên sâu tại Đường Cù Chính Lan, Phường Hòa Bình.',
  },
];

export const PATIENT_CHECKUP_STEPS: CheckupStep[] = [
  {
    step: 1,
    title: 'Tiếp đón & Lấy số thứ tự',
    detail:
      'Vào Cổng số 1 (Cổng chính, dành cho ô tô và xe cấp cứu) hoặc Cổng số 2 (xe máy khách hàng). Xuất trình CCCD hoặc thẻ BHYT (nếu có) tại quầy tiếp đón để được hướng dẫn.',
    blockId: 'A2',
    blockLabel: 'Nhà A2 · Khám bệnh',
  },
  {
    step: 2,
    title: 'Khám lâm sàng chuyên khoa',
    detail:
      'Thăm khám với bác sĩ tại Khoa Khám bệnh (A2). Nếu khám theo yêu cầu hoặc chọn bác sĩ, gói tầm soát, bạn sẽ được hướng dẫn tới khu Khám theo yêu cầu (A6).',
    blockId: 'A6',
    blockLabel: 'Nhà A6 · Khám yêu cầu',
  },
  {
    step: 3,
    title: 'Thực hiện cận lâm sàng (theo chỉ định)',
    detail:
      'Thực hiện các kỹ thuật cận lâm sàng theo chỉ định của bác sĩ: chụp X-quang, CT, siêu âm, xét nghiệm tại Nhà B3 hoặc chụp MRI tại Nhà B16. Thanh toán theo hướng dẫn tại quầy thu viện phí.',
    blockId: 'B3',
    blockLabel: 'Nhà B3 · CĐHA & XN',
  },
  {
    step: 4,
    title: 'Nhận kết luận, lĩnh thuốc hoặc nhập viện',
    detail:
      'Quay lại phòng khám để nhận kết luận và đơn thuốc; nhận thuốc tại Nhà thuốc bệnh viện (TH) nếu được kê đơn, hoặc di chuyển qua cầu nối vào các khối điều trị B5–B9 khi có chỉ định nhập viện.',
    blockId: 'TH',
    blockLabel: 'Nhà thuốc (TH)',
  },
];

export const GUIDED_3D_TOUR_STOPS: GuidedTourStop[] = [
  {
    id: 'tour-overview',
    title: 'Toàn cảnh khuôn viên 3,9 ha bên bờ Sông Đà',
    subtitle: 'Điểm dừng 1/6 · Tổng quan 1948–2026',
    description:
      'Bệnh viện Đa khoa Hòa Bình tọa lạc ngay mặt tiền Đường Cù Chính Lan, cách Cầu Hữu Nghị khoảng 450 m theo tuyến qua Đảo tam giác, quy hoạch đồng bộ 33 khối nhà và 7 cầu nối trên cao.',
    cameraPreset: 'overview',
    highlightFact: '935 giường thực kê · 45 khoa phòng · Hạng I',
  },
  {
    id: 'tour-gate1',
    title: 'Cổng số 1, Hòn non bộ & Khu tiếp đón A2 – A6',
    subtitle: 'Điểm dừng 2/6 · Trục vào chính & Cấp cứu 24/7',
    description:
      'Đường Cù Chính Lan là đường hai chiều, không có dải phân cách; lối ô tô và xe cấp cứu rẽ trực tiếp tại Cổng số 1 từ mặt đường vào khuôn viên. Bên trái là Khoa Khám bệnh (A2), Khám theo yêu cầu (A6) và Hồi sức Cấp cứu (B4).',
    cameraPreset: 'gate1',
    blockId: 'A2',
    highlightFact: 'Khoa Khám bệnh (A2) · Khám theo yêu cầu (A6) · Cấp cứu (B4)',
  },
  {
    id: 'tour-b3',
    title: 'Nhà B3 · Trái tim Kỹ thuật cao & Cầu nối trung tâm',
    subtitle: 'Điểm dừng 3/6 · 4 tầng: CĐHA – Xét nghiệm – ICU – Phẫu thuật',
    description:
      'Tòa nhà 4 tầng nằm ngay chính diện Hòn non bộ: Tầng 1 là Chẩn đoán hình ảnh (CĐHA) và khu Nội soi tiêu hóa – Thăm dò chức năng; Tầng 2 gồm Hóa sinh, Vi sinh, Huyết học; Tầng 3 là Hồi sức tích cực 1 và Hồi sức tích cực 2 (ICU 1–2); Tầng 4 là Khoa Phẫu thuật Gây mê hồi sức.',
    cameraPreset: 'cluster_b3_b8_b6',
    blockId: 'B3',
    highlightFact: 'Kết nối cầu trên cao hình chữ T sang B8, B6, B4 & A1',
  },
  {
    id: 'tour-b8',
    title: 'Nhà B8 (5 tầng) · Khối Ngoại khoa & Phục hồi chức năng',
    subtitle: 'Điểm dừng 4/6 · Bố cục lệch trái sau Nhà B3',
    description:
      'Khối điều trị ngoại khoa 5 tầng gồm: Tầng 1 là Khoa Vật lý trị liệu – Phục hồi chức năng; Tầng 2 là Khoa Chấn thương chỉnh hình; Tầng 3 là Khoa Ngoại tiết niệu & Nam học; Tầng 4 là Khoa Ngoại tổng hợp; Tầng 5 là Khoa Ngoại thần kinh. Khoa Ung bướu điều trị tại tòa Nhà B5 riêng phía sau B6.',
    cameraPreset: 'cluster_b3_b8_b6',
    blockId: 'B8',
    highlightFact: 'Phẫu thuật nội soi, tán sỏi laser & chấn thương chỉnh hình',
  },
  {
    id: 'tour-b6',
    title: 'Nhà B6 (5 tầng) · Sản – Nhi – Răng Hàm Mặt – Mắt – TMH',
    subtitle: 'Điểm dừng 5/6 · Cánh phải khối điều trị chính',
    description:
      'Tòa nhà 5 tầng chuyên sâu chăm sóc mẹ và bé (Khoa Nhi, Sơ sinh, Phụ sản) cùng các chuyên khoa Tai Mũi Họng, Mắt và Răng Hàm Mặt.',
    cameraPreset: 'cluster_b3_b8_b6',
    blockId: 'B6',
    highlightFact: 'Nội soi mũi xoang · Chăm sóc sơ sinh & sản khoa',
  },
  {
    id: 'tour-b7b5',
    title: 'Cụm Nhà B7, B9 & B5 · Tim mạch, Lọc máu & Ung bướu',
    subtitle: 'Điểm dừng 6/6 · Khu điều trị nội khoa chuyên sâu',
    description:
      'Trục sau yên tĩnh quy tụ Khoa Nội tim mạch (Tầng 4 Nhà B7), các đơn nguyên lọc máu – Thận nhân tạo (Tầng 1 Nhà B7 và Nhà B9) cùng tòa Nhà B5 chuyên biệt điều trị Ung bướu. Khoa Y, dược học cổ truyền nằm riêng tại Nhà B13.',
    cameraPreset: 'overview',
    blockId: 'B7',
    highlightFact: 'Can thiệp tim mạch · Lọc máu · Hóa trị & điều trị đích',
  },
];
