export type BlockCategory = 'clinical' | 'admin' | 'service' | 'utility';

export interface FloorDepartment {
  floor: number;
  label: string;
  departments: string[];
}

export interface HospitalBlock {
  id: string;
  code: string;
  name: string;
  shortTitle: string;
  category: BlockCategory;
  /** Center X in 3D local meters (-X = NE / Hướng Hà Nội, +X = SW / Hướng TP Hòa Bình) */
  x: number;
  /** Center Z in 3D local meters (+Z = NW / Đường Cù Chính Lan frontage, -Z = SE / Đường vành đai sau) */
  z: number;
  /** Width along X (meters) */
  w: number;
  /** Depth along Z (meters) */
  d: number;
  /** Number of storeys */
  floors: number;
  /** Roof style */
  roofType: 'hipped' | 'flat' | 'shed';
  /** Summary departments */
  summary: string;
  /** Detailed floor-by-floor breakdown from official diagram */
  floorDetails: FloorDepartment[];
  /** Drop-off entrance point on adjacent internal road */
  dropOff: { x: number; z: number; nodeId: string };
  /** Preferred gate for vehicle approach */
  preferredGate: GateId;
  /** Optional architectural note */
  note?: string;
}

export interface SkybridgeDef {
  id: string;
  label: string;
  from: { x: number; z: number };
  to: { x: number; z: number };
  width: number;
  elevationY: number;
}

export type GateId = 'gate1' | 'gate2' | 'gate_rear';

export interface HospitalGate {
  id: GateId;
  code: string;
  name: string;
  shortName: string;
  subtitle: string;
  /** Center of gate threshold in 3D local meters */
  x: number;
  z: number;
  /** Road curb connection node on external street */
  streetNodeId: string;
  /** Inside threshold node */
  insideNodeId: string;
  vehicleLabel: string;
}

export interface ApproachOrigin {
  id: string;
  name: string;
  shortName: string;
  subtitle: string;
  lat: number;
  lng: number;
  /** Entry side on local 3D perimeter for seamless projection */
  entrySide: 'ne_bridge' | 'sw_ccl' | 'se_thd' | 'sw_ntp';
  /** Authentic Hòa Bình street geometry fallback (WGS84 [lat, lng][]) to gate curb */
  streetWaypoints: [number, number][];
}

export interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const HOSPITAL_GATES: Record<GateId, HospitalGate> = {
  gate1: {
    id: 'gate1',
    code: 'CỔNG SỐ 1',
    name: 'Cổng số 1 (Cổng chính · Ô tô & Cấp cứu)',
    shortName: 'Cổng số 1 (Chính)',
    subtitle: 'Mặt tiền Đường Cù Chính Lan · Lối ô tô khách hàng & xe cấp cứu trực tiếp vào Hòn non bộ – Nhà B3',
    x: -5,
    z: 105,
    streetNodeId: 'ccl_g1_curb',
    insideNodeId: 'g1_inside',
    vehicleLabel: 'Ô tô & Cấp cứu 24/7',
  },
  gate2: {
    id: 'gate2',
    code: 'CỔNG SỐ 2',
    name: 'Cổng số 2 (Lối xe máy khách hàng & Khám bệnh)',
    shortName: 'Cổng số 2 (Xe máy)',
    subtitle: 'Mặt tiền Đường Cù Chính Lan phía Tây Nam · Giữa Nhà để xe khách (PKK) & Ban BV CSSK',
    x: 77,
    z: 105,
    streetNodeId: 'ccl_g2_curb',
    insideNodeId: 'g2_inside',
    vehicleLabel: 'Xe máy & Khu A1/B6',
  },
  gate_rear: {
    id: 'gate_rear',
    code: 'CỔNG VÀNH ĐAI',
    name: 'Cổng Đường vành đai (Phục vụ tang lễ & Kỹ thuật)',
    shortName: 'Cổng sau (Vành đai)',
    subtitle: 'Kết nối Đường Trần Hưng Đạo vào Đường vành đai phía sau tới Nhà Đại Thể (ĐT) & khu kỹ thuật',
    x: -96,
    z: -101,
    streetNodeId: 'thd_rear_entry',
    insideNodeId: 'ring_nw',
    vehicleLabel: 'Xe tang lễ & Hậu cần',
  },
};

/**
 * 33 architectural blocks positioned faithfully to the official orange-bordered
 * "SƠ ĐỒ BỆNH VIỆN ĐA KHOA HÒA BÌNH":
 * - B3 is centered directly behind Cổng số 1 & Hòn non bộ (x = -5)
 * - B8 is shifted LEFT behind B3 (x = -46) — NOT aligned straight behind B3
 * - B6 sits to the RIGHT (x = +38), connected to B8 by the central horizontal skybridge
 *   forming a T-junction with the bridge from B3
 * - B7 (x = -5) and B9 (x = -5) sit centered along the central spine behind the B8–B6 gap,
 *   with two skybridges linking B7's left front to B8 and right front to B6.
 */
export const HOSPITAL_BLOCKS: HospitalBlock[] = [
  // === FRONTAGE STRIP (along Đường Cù Chính Lan, z = +98) ===
  {
    id: 'A6',
    code: 'A6',
    name: 'Nhà A6 · Khám dịch vụ',
    shortTitle: 'Khám dịch vụ',
    category: 'admin',
    x: -76,
    z: 98,
    w: 28,
    d: 9.5,
    floors: 2,
    roofType: 'flat',
    summary: 'Khu khám dịch vụ theo yêu cầu 2 tầng · Khám chuyên gia, khám sức khỏe định kỳ & tiếp đón mặt tiền',
    floorDetails: [
      { floor: 2, label: 'Tầng 2', departments: ['Phòng khám chuyên gia & Khám sức khỏe định kỳ', 'Phòng siêu âm, điện tim dịch vụ'] },
      { floor: 1, label: 'Tầng 1', departments: ['Nhà A6: Tiếp đón Khám dịch vụ theo yêu cầu', 'Quầy tư vấn & lấy mẫu xét nghiệm nhanh'] },
    ],
    dropOff: { x: -76, z: 83, nodeId: 'ave1_w2' },
    preferredGate: 'gate1',
  },
  {
    id: 'HM',
    code: 'HM',
    name: 'Nhà Hiến máu nhân đạo',
    shortTitle: 'Hiến máu',
    category: 'service',
    x: -46,
    z: 98,
    w: 22,
    d: 9.5,
    floors: 1,
    roofType: 'flat',
    summary: 'Điểm tiếp nhận hiến máu nhân đạo tỉnh Hòa Bình',
    floorDetails: [
      { floor: 1, label: 'Tầng 1', departments: ['Tiếp nhận hiến máu nhân đạo', 'Khu sàng lọc & nghỉ sau hiến máu'] },
    ],
    dropOff: { x: -46, z: 83, nodeId: 'ave1_w1' },
    preferredGate: 'gate1',
  },
  {
    id: 'BV',
    code: 'BV',
    name: 'Phòng Bảo vệ (Cổng số 1)',
    shortTitle: 'Bảo vệ',
    category: 'service',
    x: -23,
    z: 98,
    w: 15,
    d: 9.5,
    floors: 1,
    roofType: 'flat',
    summary: 'Trực bảo vệ 24/7 · Điều phối xe cấp cứu & kiểm soát ra vào Cổng số 1',
    floorDetails: [
      { floor: 1, label: 'Tầng 1', departments: ['Phòng bảo vệ Cổng số 1', 'Trực chỉ dẫn người bệnh 24/7'] },
    ],
    dropOff: { x: -20, z: 83, nodeId: 'g1_inside' },
    preferredGate: 'gate1',
  },
  {
    id: 'TH',
    code: 'TH',
    name: 'Nhà thuốc Bệnh viện',
    shortTitle: 'Nhà thuốc',
    category: 'service',
    x: 14,
    z: 98,
    w: 16,
    d: 9.5,
    floors: 1,
    roofType: 'flat',
    summary: 'Nhà thuốc đạt chuẩn GPP ngay bên phải Cổng số 1',
    floorDetails: [
      { floor: 1, label: 'Tầng 1', departments: ['Nhà thuốc bệnh viện', 'Cấp phát thuốc ngoại trú & tư vấn dược'] },
    ],
    dropOff: { x: 14, z: 83, nodeId: 'ave1_e1' },
    preferredGate: 'gate1',
  },
  {
    id: 'PKK',
    code: 'PKK',
    name: 'Nhà để xe máy khách hàng',
    shortTitle: 'Xe máy KH',
    category: 'service',
    x: 48,
    z: 98,
    w: 42,
    d: 9.5,
    floors: 1,
    roofType: 'shed',
    summary: 'Bãi gửi xe máy có mái che dành cho bệnh nhân & người nhà, cạnh Cổng số 2',
    floorDetails: [
      { floor: 1, label: 'Khu mái che', departments: ['Nhà để xe máy khách hàng (vào từ Cổng số 2)'] },
    ],
    dropOff: { x: 56, z: 83, nodeId: 'ave1_e2' },
    preferredGate: 'gate2',
  },
  {
    id: 'PCCC',
    code: 'PCCC',
    name: 'Khoa Bảo vệ Sức khỏe Cán bộ tỉnh & Trạm PCCC',
    shortTitle: 'BV SK Cán bộ & PCCC',
    category: 'admin',
    x: 94,
    z: 97,
    w: 14,
    d: 12,
    floors: 2,
    roofType: 'flat',
    summary: 'Khoa Bảo vệ sức khỏe cán bộ tỉnh · Khám quản lý sức khỏe định kỳ & Bể nước chữa cháy PCCC',
    floorDetails: [
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Bảo vệ sức khỏe cán bộ · Phòng khám & quản lý hồ sơ cán bộ'] },
      { floor: 1, label: 'Tầng 1', departments: ['Tiếp đón Ban BV CSSK cán bộ tỉnh', 'Trạm bơm & bể nước chữa cháy PCCC'] },
    ],
    dropOff: { x: 77, z: 83, nodeId: 'g2_inside' },
    preferredGate: 'gate2',
  },

  // === ROW 1 (Behind front boulevard, z ≈ +42..+70) ===
  {
    id: 'A2',
    code: 'A2',
    name: 'Nhà A2 · Khoa Khám Bệnh Ngoại trú',
    shortTitle: 'Khoa Khám Bệnh',
    category: 'clinical',
    x: -64,
    z: 66.2,
    w: 44,
    d: 9,
    floors: 2,
    roofType: 'hipped',
    summary: 'Khoa Khám bệnh 2 tầng · Tiếp đón BHYT, 24 phòng khám chuyên khoa & Tổ Công tác xã hội',
    floorDetails: [
      { floor: 2, label: 'Tầng 2', departments: ['Các phòng khám chuyên khoa Nội – Ngoại – Sản – Nhi – Mắt – TMH – RHM – Da liễu', 'Khu lấy mẫu xét nghiệm & điện tim ngoại trú'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Khám bệnh · Quầy đăng ký BHYT & phát số thứ tự', 'Quầy hướng dẫn Phòng Công tác xã hội & thu viện phí'] },
    ],
    dropOff: { x: -64, z: 76, nodeId: 'ave1_w1' },
    preferredGate: 'gate1',
  },
  {
    id: 'B4',
    code: 'B4',
    name: 'Nhà B4 · Khoa Hồi sức Cấp cứu 24/7',
    shortTitle: 'Hồi sức Cấp cứu 24/7',
    category: 'clinical',
    x: -64,
    z: 54,
    w: 44,
    d: 10.5,
    floors: 2,
    roofType: 'hipped',
    summary: 'Khoa Hồi sức cấp cứu 24/7 · Khoa Giải phẫu bệnh · Khoa Dinh dưỡng · Hội đồng Giám định Y khoa tỉnh',
    floorDetails: [
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Giải phẫu bệnh', 'Khoa Dinh dưỡng · Tư vấn tiết chế lâm sàng', 'Hội đồng Giám định Y khoa tỉnh'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Hồi sức cấp cứu (Cấp cứu 24/7, Sảnh đón xe cứu thương & Phân loại cấp cứu)', 'Phòng cấp cứu lưu & tiểu phẫu cấp cứu'] },
    ],
    dropOff: { x: -34, z: 55, nodeId: 'spine_w1' },
    preferredGate: 'gate1',
    note: 'Kết nối cầu nối trên cao trực tiếp sang Nhà B3 (Chẩn đoán hình ảnh, ICU & Phẫu thuật Gây mê hồi sức).',
  },
  {
    id: 'B16',
    code: 'B16',
    name: 'Nhà B15/B16 · Khu chụp Cộng hưởng từ (MRI)',
    shortTitle: 'Cộng hưởng từ MRI',
    category: 'utility',
    x: -71,
    z: 42,
    w: 26,
    d: 8,
    floors: 1,
    roofType: 'flat',
    summary: 'Khu chụp cộng hưởng từ (MRI) & kỹ thuật chẩn đoán cao',
    floorDetails: [
      { floor: 1, label: 'Tầng 1', departments: ['Khu chụp cộng hưởng từ (MRI)', 'Phòng điều khiển & trả kết quả hình ảnh'] },
    ],
    dropOff: { x: -71, z: 32, nodeId: 'ave2_w2' },
    preferredGate: 'gate1',
  },
  {
    id: 'B3',
    code: 'B3',
    name: 'Nhà B3 · Khu Kỹ thuật cao (CĐHA, Xét nghiệm, ICU 1–2 & Phẫu thuật)',
    shortTitle: 'Kỹ thuật cao · ICU · PT',
    category: 'clinical',
    x: -5,
    z: 55,
    w: 44,
    d: 22,
    floors: 4,
    roofType: 'hipped',
    summary: 'Khối Kỹ thuật cao 4 tầng đối diện Cổng số 1 · Chẩn đoán hình ảnh, Xét nghiệm, Hồi sức tích cực 1 & 2, Phòng mổ GMHS',
    floorDetails: [
      { floor: 4, label: 'Tầng 4', departments: ['Khoa Phẫu thuật gây mê hồi sức (Hệ thống phòng mổ vô khuẩn áp lực dương & phòng hậu phẫu)'] },
      { floor: 3, label: 'Tầng 3', departments: ['Khoa Hồi sức tích cực 1 (ICU Nội – Chống độc)', 'Khoa Hồi sức tích cực 2 (ICU Ngoại – Đột quỵ nặng)'] },
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Hóa sinh', 'Khoa Vi sinh', 'Khoa Huyết học (Huyết học – Truyền máu)'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Chẩn đoán hình ảnh (CT Scanner đa dãy, X-Quang số hóa, Siêu âm)', 'Khu Nội soi tiêu hóa, Thăm dò chức năng & Điện tim'] },
    ],
    dropOff: { x: -5, z: 71, nodeId: 'hon_non_bo' },
    preferredGate: 'gate1',
    note: 'Trục trung tâm đón khách từ Cổng số 1, nối trực tiếp 3 cầu nối trên cao sang B4, A1 và cầu chữ T nối cụm B8–B6.',
  },
  {
    id: 'ST',
    code: 'ST',
    name: 'Siêu thị mini',
    shortTitle: 'Siêu thị mini',
    category: 'service',
    x: 25,
    z: 56,
    w: 8.5,
    d: 12,
    floors: 1,
    roofType: 'flat',
    summary: 'Siêu thị tiện ích phục vụ bệnh nhân và người nhà ngay cạnh Nhà B3',
    floorDetails: [
      { floor: 1, label: 'Tầng 1', departments: ['Siêu thị mini nhu yếu phẩm & vật dụng y tế'] },
    ],
    dropOff: { x: 25, z: 75, nodeId: 'ave1_e1' },
    preferredGate: 'gate1',
  },
  {
    id: 'CT',
    code: 'CT',
    name: 'Căng tin Bệnh viện',
    shortTitle: 'Căng tin',
    category: 'service',
    x: 37,
    z: 46,
    w: 9,
    d: 10,
    floors: 1,
    roofType: 'flat',
    summary: 'Khu ăn uống, giải khát vệ sinh phục vụ người nhà và cán bộ y tế',
    floorDetails: [
      { floor: 1, label: 'Tầng 1', departments: ['Căng tin bệnh viện', 'Khu bếp ăn phục vụ người bệnh'] },
    ],
    dropOff: { x: 37, z: 32, nodeId: 'ave2_e1' },
    preferredGate: 'gate2',
  },
  {
    id: 'A1',
    code: 'A1',
    name: 'Nhà A1 · Ban Giám đốc, Các Phòng chức năng & Hội trường lớn',
    shortTitle: 'Ban GĐ & Hành chính',
    category: 'admin',
    x: 57,
    z: 55,
    w: 24,
    d: 22,
    floors: 4,
    roofType: 'flat',
    summary: 'Trụ sở Ban Giám đốc Bệnh viện · Hội trường lớn 300 chỗ · 8 Phòng chức năng điều hành & Đào tạo Chỉ đạo tuyến',
    floorDetails: [
      { floor: 4, label: 'Tầng 4', departments: ['Hội trường lớn Bệnh viện (Hội chẩn trực tuyến Telehealth)', 'Phòng Đào tạo – Chỉ đạo tuyến'] },
      { floor: 3, label: 'Tầng 3', departments: ['Ban Giám đốc Bệnh viện (Giám đốc & Các Phó Giám đốc)', 'Phòng Tổ chức Cán bộ', 'Phòng Kế hoạch tổng hợp'] },
      { floor: 2, label: 'Tầng 2', departments: ['Phòng Tài chính Kế toán', 'Phòng Điều dưỡng', 'Phòng Quản lý chất lượng'] },
      { floor: 1, label: 'Tầng 1', departments: ['Phòng Công nghệ thông tin (hạ tầng công nghệ thông tin bệnh viện)', 'Phòng Công tác xã hội & Văn thư tổng hợp'] },
    ],
    dropOff: { x: 56, z: 75, nodeId: 'ave1_e2' },
    preferredGate: 'gate2',
    note: 'Kết nối cầu nối trên cao trực tiếp sang Nhà B3.',
  },

  // === ROW 2 (STAGGERED: B8 shifted LEFT behind B3, B6 on RIGHT, open central bridge plaza!) ===
  {
    id: 'B8',
    code: 'B8',
    name: 'Nhà B8 · Khối Ngoại khoa',
    shortTitle: 'Khối Ngoại khoa',
    category: 'clinical',
    x: -46,
    z: 12,
    w: 50,
    d: 16.5,
    floors: 5,
    roofType: 'hipped',
    summary: 'Khối Ngoại khoa 5 tầng lệch trái sau Nhà B3 · Ngoại thần kinh, Ngoại tổng hợp, Tiết niệu & Nam học, Chấn thương chỉnh hình (Khoa PHCN chuyển về Nhà B5)',
    floorDetails: [
      { floor: 5, label: 'Tầng 5', departments: ['Khoa Ngoại thần kinh (Phẫu thuật sọ não – cột sống)'] },
      { floor: 4, label: 'Tầng 4', departments: ['Khoa Ngoại tổng hợp (Phẫu thuật tiêu hóa – gan mật – nội soi)'] },
      { floor: 3, label: 'Tầng 3', departments: ['Khoa Ngoại tiết niệu & Nam học (Tán sỏi nội soi laze)'] },
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Chấn thương chỉnh hình (Thay khớp, kết hợp xương)'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Chấn thương chỉnh hình · Khu khám & thủ thuật', 'Phòng kỹ thuật vật lý trị liệu (chuyển về B5)'] },
    ],
    dropOff: { x: -46, z: 27, nodeId: 'ave2_w1' },
    preferredGate: 'gate1',
    note: 'Bố trí lệch sang trái so với trục B3 đúng sơ đồ thực tế; nối cầu chữ T sang B3–B6 và cầu nối sau sang B7.',
  },
  {
    id: 'PKC1',
    code: 'PKC1',
    name: 'Nhà để xe máy CBNV (Cụm B8)',
    shortTitle: 'Xe máy CBNV B8',
    category: 'service',
    x: -46,
    z: -1,
    w: 40,
    d: 5.5,
    floors: 1,
    roofType: 'shed',
    summary: 'Khu gửi xe máy cán bộ nhân viên liền kề mặt sau Nhà B8',
    floorDetails: [
      { floor: 1, label: 'Khu mái che', departments: ['Nhà để xe máy CBNV (khu B8 – B12 – Khoa Dược)'] },
    ],
    dropOff: { x: -46, z: -11, nodeId: 'ave3_w1' },
    preferredGate: 'gate1',
  },
  {
    id: 'B6',
    code: 'B6',
    name: 'Nhà B6 · Khối Sản – Nhi – Răng Hàm Mặt – Mắt – TMH',
    shortTitle: 'Sản · Nhi · RHM · Mắt',
    category: 'clinical',
    x: 38,
    z: 12,
    w: 48,
    d: 16.5,
    floors: 5,
    roofType: 'hipped',
    summary: 'Khối chuyên khoa 5 tầng phía Tây Nam · Khoa Nhi, Phụ sản, Tai – Mũi – Họng, Mắt & Răng – Hàm – Mặt',
    floorDetails: [
      { floor: 5, label: 'Tầng 5', departments: ['Khoa Răng – Hàm – Mặt', 'Khoa Mắt (Phẫu thuật Phaco & nhãn khoa)'] },
      { floor: 4, label: 'Tầng 4', departments: ['Khoa Tai – Mũi – Họng (Nội soi TMH)', 'Khoa Phụ sản · Khu điều trị phụ khoa & phòng đẻ dịch vụ'] },
      { floor: 3, label: 'Tầng 3', departments: ['Khoa Phụ sản · Khu sinh đẻ, sản bệnh & hậu sản'] },
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Nhi · Đơn nguyên Sơ sinh & hồi sức nhi'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Nhi · Khám cấp cứu & điều trị nội trú Nhi khoa'] },
    ],
    dropOff: { x: 38, z: 27, nodeId: 'ave2_e1' },
    preferredGate: 'gate1',
    note: 'Liên thông cầu nối ngang sang Nhà B8, cầu chữ T về Nhà B3 và cầu nối sau sang Nhà B7.',
  },
  {
    id: 'PKC2',
    code: 'PKC2',
    name: 'Nhà để xe máy CBNV (Trục Tây Nam)',
    shortTitle: 'Xe máy CBNV',
    category: 'service',
    x: 92,
    z: 28,
    w: 10,
    d: 54,
    floors: 1,
    roofType: 'shed',
    summary: 'Dãy nhà để xe máy cán bộ nhân viên dọc hành lang phía Tây Nam gần Cổng số 2',
    floorDetails: [
      { floor: 1, label: 'Khu mái che', departments: ['Nhà để xe máy CBNV dọc trục Cổng số 2 – B6 – A1'] },
    ],
    dropOff: { x: 77, z: 32, nodeId: 'ave2_e2' },
    preferredGate: 'gate2',
  },

  // === ROW 3 (B7 CENTERED ON SPINE, B5 BEHIND B6, B12/KD LEFT, B13 FAR RIGHT) ===
  {
    id: 'B12',
    code: 'B12',
    name: 'Nhà B12 · Kiểm soát nhiễm khuẩn & Hành chính quản trị',
    shortTitle: 'KSNK & HCQT',
    category: 'clinical',
    x: -79,
    z: -30,
    w: 16,
    d: 18,
    floors: 2,
    roofType: 'hipped',
    summary: 'Khoa Kiểm soát nhiễm khuẩn và Phòng Hành chính quản trị',
    floorDetails: [
      { floor: 2, label: 'Tầng 2', departments: ['Phòng Hành chính quản trị'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Kiểm soát nhiễm khuẩn · Khu tiệt khuẩn trung tâm'] },
    ],
    dropOff: { x: -79, z: -14, nodeId: 'ave3_w2' },
    preferredGate: 'gate1',
  },
  {
    id: 'KD',
    code: 'KD',
    name: 'Nhà Dược · Khoa Dược & Phòng Vật tư – Thiết bị Y tế',
    shortTitle: 'Khoa Dược · VTYT',
    category: 'clinical',
    x: -55,
    z: -30,
    w: 16,
    d: 18,
    floors: 2,
    roofType: 'flat',
    summary: 'Phòng Vật tư – Thiết bị y tế và Khoa Dược trung tâm',
    floorDetails: [
      { floor: 2, label: 'Tầng 2', departments: ['Phòng Vật tư – Thiết bị y tế (Quản lý trang thiết bị toàn viện)'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Dược · Kho thuốc GSP & cấp phát nội trú'] },
    ],
    dropOff: { x: -55, z: -14, nodeId: 'ave3_w1' },
    preferredGate: 'gate1',
  },
  {
    id: 'B7',
    code: 'B7',
    name: 'Nhà B7 · Khối Nội khoa, Tim mạch, Tiêu hóa & Thận nhân tạo',
    shortTitle: 'Nội · Tim mạch · Thận',
    category: 'clinical',
    x: -5,
    z: -30,
    w: 52,
    d: 16.5,
    floors: 5,
    roofType: 'hipped',
    summary: 'Khối Nội 5 tầng trung tâm · Tâm – Thần kinh, Nội tiết, Nội tim mạch (DSA), Nội tiêu hóa, Nội tổng hợp & Thận nhân tạo',
    floorDetails: [
      { floor: 5, label: 'Tầng 5', departments: ['Khoa Tâm – Thần kinh', 'Khoa Nội tiết'] },
      { floor: 4, label: 'Tầng 4', departments: ['Khoa Nội tim mạch (Đơn nguyên Can thiệp tim mạch DSA)'] },
      { floor: 3, label: 'Tầng 3', departments: ['Khoa Nội tiêu hóa (Điều trị bệnh lý gan mật – tiêu hóa)'] },
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Nội tổng hợp'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Thận nhân tạo (Đơn nguyên Lọc máu chu kỳ)', 'Sảnh tiếp đón khối Nội B7'] },
    ],
    dropOff: { x: -5, z: -14, nodeId: 'ave3_c' },
    preferredGate: 'gate1',
    note: 'Hai cầu nối phía trước liên thông trực tiếp hai cánh B8 (trái) và B6 (phải), cầu sau nối thẳng sang Tòa nhà 7 tầng B9.',
  },
  {
    id: 'B5',
    code: 'B5',
    name: 'Nhà B5 · Khoa Ung bướu và Phục hồi chức năng',
    shortTitle: 'Ung bướu & PHCN',
    category: 'clinical',
    x: 48,
    z: -30,
    w: 36,
    d: 16.5,
    floors: 6,
    roofType: 'hipped',
    summary: 'Nhà khoa Ung bướu và Phục hồi chức năng (6 tầng nổi, 1 hầm theo giới thiệu chính thức) · Điều trị đa mô thức, hóa trị, phẫu thuật, chăm sóc giảm nhẹ & VLTL–PHCN',
    floorDetails: [
      { floor: 6, label: 'Tầng 6', departments: ['Khoa Ung bướu · Khu điều trị nội trú chất lượng cao'] },
      { floor: 5, label: 'Tầng 5', departments: ['Khoa Ung bướu · Khu chăm sóc giảm nhẹ & điều trị đích'] },
      { floor: 4, label: 'Tầng 4', departments: ['Khoa Ung bướu · Khu truyền hóa chất ban ngày'] },
      { floor: 3, label: 'Tầng 3', departments: ['Khoa Ung bướu · Buồng bệnh nội trú tổng hợp'] },
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Ung bướu · Khu thủ thuật, sinh thiết & hội chẩn K', 'Khoa Vật lý trị liệu – Phục hồi chức năng · Khu điều trị ban ngày'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Ung bướu · Sảnh tiếp đón, khám chuyên khoa & tư vấn', 'Khoa Vật lý trị liệu – Phục hồi chức năng · Phòng lượng giá & tập phục hồi'] },
    ],
    dropOff: { x: 48, z: -14, nodeId: 'ave3_e1' },
    preferredGate: 'gate2',
  },
  {
    id: 'B13',
    code: 'B13',
    name: 'Nhà B13 · Khoa Y, Dược học Cổ truyền',
    shortTitle: 'Y Dược Cổ Truyền',
    category: 'clinical',
    x: 89,
    z: -26,
    w: 18,
    d: 13,
    floors: 3,
    roofType: 'hipped',
    summary: 'Khoa Y, dược học cổ truyền 3 tầng · Kết hợp Đông – Tây y, châm cứu, cấy chỉ, xoa bóp bấm huyệt',
    floorDetails: [
      { floor: 3, label: 'Tầng 3', departments: ['Khoa Y, dược học cổ truyền · Buồng bệnh nội trú nâng cao'] },
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Y, dược học cổ truyền · Khu châm cứu, xoa bóp & cấy chỉ'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Y, dược học cổ truyền · Phòng khám, sắc thuốc & cấp phát đông dược'] },
    ],
    dropOff: { x: 77, z: -26, nodeId: 'ave3_e2' },
    preferredGate: 'gate2',
  },

  // === ROW 4 (Rear clinical & service zone, z ≈ -68) ===
  {
    id: 'ĐT',
    code: 'ĐT',
    name: 'Nhà Đại Thể (Nhà tang lễ)',
    shortTitle: 'Nhà Đại Thể',
    category: 'service',
    x: -72,
    z: -66,
    w: 24,
    d: 11,
    floors: 1,
    roofType: 'hipped',
    summary: 'Nhà đại thể & khu tổ chức tang lễ kết nối riêng ra Đường vành đai sau',
    floorDetails: [
      { floor: 1, label: 'Tầng 1', departments: ['Nhà Đại Thể (Nhà tang lễ)', 'Lối xe riêng qua Đường vành đai phía sau'] },
    ],
    dropOff: { x: -72, z: -50, nodeId: 'ave4_w2' },
    preferredGate: 'gate_rear',
  },
  {
    id: 'C14',
    code: 'C14',
    name: 'Nhà C14',
    shortTitle: 'Nhà C14',
    category: 'utility',
    x: -72,
    z: -77,
    w: 14,
    d: 7.5,
    floors: 1,
    roofType: 'hipped',
    summary: 'Khối phụ trợ kỹ thuật Nhà C14 cạnh Nhà Đại Thể',
    floorDetails: [
      { floor: 1, label: 'Tầng 1', departments: ['Nhà C14 · Khu phụ trợ & bảo quản'] },
    ],
    dropOff: { x: -72, z: -98, nodeId: 'ring_w1' },
    preferredGate: 'gate_rear',
  },
  {
    id: 'B9',
    code: 'B9',
    name: 'Nhà B9 · Tòa nhà Nội khoa Trung tâm',
    shortTitle: 'Tòa Nội khoa B9 (7T)',
    category: 'clinical',
    x: -5,
    z: -68,
    w: 52,
    d: 16.5,
    floors: 7,
    roofType: 'hipped',
    summary: 'Tòa nhà điều trị nội trú 7 tầng cao nhất khuôn viên · Nội hô hấp – Lao, Da liễu, Nội tim mạch, Nội tổng hợp & Đơn nguyên Lọc máu mở rộng',
    floorDetails: [
      { floor: 7, label: 'Tầng 7', departments: ['Khu điều trị nội trú chất lượng cao & phòng theo yêu cầu'] },
      { floor: 6, label: 'Tầng 6', departments: ['Khoa Nội hô hấp – Lao (Nội soi phế quản & điều trị hô hấp)'] },
      { floor: 5, label: 'Tầng 5', departments: ['Khoa Da liễu (Điều trị chuyên khoa da liễu – laser thẩm mỹ)'] },
      { floor: 4, label: 'Tầng 4', departments: ['Khoa Nội tim mạch (Khu nội trú & theo dõi Holter/ECG)'] },
      { floor: 3, label: 'Tầng 3', departments: ['Khoa Nội tổng hợp (Khu nội trú mở rộng)'] },
      { floor: 2, label: 'Tầng 2', departments: ['Khu Kiểm soát nhiễm khuẩn mở rộng & Phòng kỹ thuật nội trú'] },
      { floor: 1, label: 'Tầng 1', departments: ['Sảnh đón tòa nhà B9', 'Khoa Thận nhân tạo · Khu lọc máu mở rộng'] },
    ],
    dropOff: { x: -5, z: -50, nodeId: 'ave4_c' },
    preferredGate: 'gate1',
    note: 'Tòa tháp nội trú 7 tầng quy mô lớn nhất bệnh viện, nối trực tiếp cầu nối trên cao với Nhà B7.',
  },
  {
    id: 'PKO',
    code: 'PKO',
    name: 'Nhà để xe ô tô & Khối PKO',
    shortTitle: 'Nhà để xe PKO',
    category: 'service',
    x: 48,
    z: -68,
    w: 38,
    d: 16,
    floors: 3,
    roofType: 'shed',
    summary: 'Nhà để xe nhiều tầng & khu hậu cần mở rộng phía sau Tòa nhà Ung Bướu B5',
    floorDetails: [
      { floor: 3, label: 'Tầng 3', departments: ['Khu đỗ xe / dự phòng mở rộng'] },
      { floor: 2, label: 'Tầng 2', departments: ['Khu để xe ô tô cán bộ & khách'] },
      { floor: 1, label: 'Tầng 1', departments: ['Sảnh gửi xe ô tô tầng 1'] },
    ],
    dropOff: { x: 48, z: -50, nodeId: 'ave4_e1' },
    preferredGate: 'gate2',
  },
  {
    id: 'XLNT',
    code: 'XLNT',
    name: 'Khu Xử lý chất thải y tế',
    shortTitle: 'Xử lý chất thải',
    category: 'utility',
    x: 80,
    z: -74,
    w: 12,
    d: 12,
    floors: 1,
    roofType: 'flat',
    summary: 'Trạm xử lý và phân loại chất thải y tế đạt chuẩn môi trường',
    floorDetails: [
      { floor: 1, label: 'Khu kỹ thuật', departments: ['Khu xử lý chất thải rắn y tế & khu thu gom'] },
    ],
    dropOff: { x: 77, z: -50, nodeId: 'ave4_e2' },
    preferredGate: 'gate2',
  },
  {
    id: 'B11',
    code: 'B11',
    name: 'Nhà B11 · Khoa Truyền nhiễm (Bệnh Nhiệt Đới)',
    shortTitle: 'Truyền nhiễm · B11',
    category: 'clinical',
    x: 94,
    z: -68,
    w: 12,
    d: 24,
    floors: 3,
    roofType: 'hipped',
    summary: 'Khoa Truyền nhiễm (Bệnh Nhiệt Đới) 3 tầng nằm biệt lập góc Tây Nam đảm bảo kiểm soát cách ly',
    floorDetails: [
      { floor: 3, label: 'Tầng 3', departments: ['Khoa Truyền nhiễm · Khu cách ly áp lực âm & hô hấp'] },
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Truyền nhiễm · Buồng điều trị nội trú bệnh nhiệt đới'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Truyền nhiễm · Phòng khám sàng lọc & tiếp đón riêng'] },
    ],
    dropOff: { x: 77, z: -68, nodeId: 'ave4_e2' },
    preferredGate: 'gate2',
  },

  // === ROW 5 (Rear Utility Strip along Đường vành đai phục vụ tang lễ, z = -88) ===
  {
    id: 'TN',
    code: 'TN',
    name: 'Bể nước 200 m³ & Trạm bơm khí',
    shortTitle: 'Bể nước 200m³',
    category: 'utility',
    x: -56,
    z: -88,
    w: 18,
    d: 9.5,
    floors: 1,
    roofType: 'flat',
    summary: 'Bể chứa nước sinh hoạt 200 m³ (số 20) & Trạm bơm khí y tế',
    floorDetails: [
      { floor: 1, label: 'Hạ tầng số 20', departments: ['Bể nước 200 m³', 'Hệ thống bơm cấp nước sạch toàn viện'] },
    ],
    dropOff: { x: -56, z: -98, nodeId: 'ring_w1' },
    preferredGate: 'gate_rear',
  },
  {
    id: 'TB',
    code: 'TB',
    name: 'Trạm Bơm (21)',
    shortTitle: 'Trạm bơm',
    category: 'utility',
    x: -32,
    z: -88,
    w: 12,
    d: 8.5,
    floors: 1,
    roofType: 'flat',
    summary: 'Trạm bơm tăng áp trung tâm (số 21)',
    floorDetails: [
      { floor: 1, label: 'Hạ tầng số 21', departments: ['Trạm bơm cấp nước & PCCC'] },
    ],
    dropOff: { x: -32, z: -98, nodeId: 'ring_c' },
    preferredGate: 'gate_rear',
  },
  {
    id: 'GAS',
    code: 'GAS',
    name: 'Trạm Khí Ga & Oxy y tế (22)',
    shortTitle: 'Khí Ga & Oxy',
    category: 'utility',
    x: -14,
    z: -88,
    w: 14,
    d: 8.5,
    floors: 1,
    roofType: 'flat',
    summary: 'Trạm cung cấp khí y tế, Oxy lỏng trung tâm (số 22)',
    floorDetails: [
      { floor: 1, label: 'Hạ tầng số 22', departments: ['Trạm Khí ga & Oxy y tế trung tâm'] },
    ],
    dropOff: { x: -14, z: -98, nodeId: 'ring_c' },
    preferredGate: 'gate_rear',
  },
  {
    id: 'TD',
    code: 'TD',
    name: 'Trạm Điện (23)',
    shortTitle: 'Trạm điện',
    category: 'utility',
    x: 4,
    z: -88,
    w: 14,
    d: 8.5,
    floors: 1,
    roofType: 'flat',
    summary: 'Trạm biến áp & máy phát điện dự phòng toàn viện (số 23)',
    floorDetails: [
      { floor: 1, label: 'Hạ tầng số 23', departments: ['Trạm điện & máy phát dự phòng 24/7'] },
    ],
    dropOff: { x: 4, z: -98, nodeId: 'ring_c' },
    preferredGate: 'gate_rear',
  },
  {
    id: 'NXNT',
    code: 'NXNT',
    name: 'Khu Xử lý nước thải',
    shortTitle: 'Xử lý nước thải',
    category: 'utility',
    x: 52,
    z: -89,
    w: 18,
    d: 8,
    floors: 1,
    roofType: 'flat',
    summary: 'Hệ thống xử lý nước thải y tế tập trung phía sau nhà PKO',
    floorDetails: [
      { floor: 1, label: 'Hạ tầng môi trường', departments: ['Trạm xử lý nước thải y tế đạt QCVN'] },
    ],
    dropOff: { x: 52, z: -98, nodeId: 'ring_e1' },
    preferredGate: 'gate_rear',
  },
];

/**
 * Elevated skybridges ("Đường cầu") matching the official orange diagram:
 * - B4 <-> B3
 * - B3 <-> A1
 * - T-junction: B3 -> horizontal bridge (B8 <-> B6)
 * - B8 (back-right) <-> B7 (front-left)
 * - B6 (back-left)  <-> B7 (front-right)
 * - B7 <-> B9
 */
export const SKYBRIDGES: SkybridgeDef[] = [
  {
    id: 'br_b4_b3',
    label: 'Cầu nối B4 – B3',
    from: { x: -42, z: 54 },
    to: { x: -27, z: 54 },
    width: 4.4,
    elevationY: 5.4,
  },
  {
    id: 'br_b3_a1',
    label: 'Cầu nối B3 – A1',
    from: { x: 17, z: 55 },
    to: { x: 45, z: 55 },
    width: 4.4,
    elevationY: 5.4,
  },
  {
    id: 'br_b8_b6',
    label: 'Đường cầu trung tâm B8 – B6',
    from: { x: -21, z: 12 },
    to: { x: 14, z: 12 },
    width: 5.0,
    elevationY: 5.6,
  },
  {
    id: 'br_b3_tee',
    label: 'Đường cầu B3 nối trục B8–B6',
    from: { x: -5, z: 44 },
    to: { x: -5, z: 12 },
    width: 4.8,
    elevationY: 5.6,
  },
  {
    id: 'br_b8_b7',
    label: 'Cầu nối B8 – B7',
    from: { x: -26, z: 4 },
    to: { x: -26, z: -22 },
    width: 4.2,
    elevationY: 5.6,
  },
  {
    id: 'br_b6_b7',
    label: 'Cầu nối B6 – B7',
    from: { x: 17.5, z: 4 },
    to: { x: 17.5, z: -22 },
    width: 4.2,
    elevationY: 5.6,
  },
  {
    id: 'br_b7_b9',
    label: 'Cầu nối B7 – B9',
    from: { x: -5, z: -38 },
    to: { x: -5, z: -60 },
    width: 4.4,
    elevationY: 5.6,
  },
];

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'overview',
    label: 'Toàn cảnh',
    position: [-168, 152, 248],
    target: [-10, 10, 22],
  },
  {
    id: 'plan',
    label: 'Mặt bằng',
    position: [0, 335, 22],
    target: [0, 0, 12],
  },
  {
    id: 'gate1',
    label: 'Cổng số 1',
    position: [-26, 30, 182],
    target: [-8, 12, 46],
  },
  {
    id: 'gate2',
    label: 'Cổng số 2',
    position: [98, 32, 176],
    target: [60, 12, 42],
  },
  {
    id: 'cluster_b3_b8_b6',
    label: 'Cụm B3–B8–B6',
    position: [-18, 98, 134],
    target: [-4, 15, 16],
  },
  {
    id: 'approach_bridge',
    label: 'Cầu Hữu Nghị',
    position: [-218, 82, 232],
    target: [-30, 10, 88],
  },
];

/**
 * Real-world Hòa Bình City approach origins with accurate WGS84 street polylines
 * leading cleanly onto Đường Cù Chính Lan / Đường Trần Hưng Đạo / Đường Nguyễn Tri Phương.
 */
export const APPROACH_ORIGINS: ApproachOrigin[] = [
  {
    id: 'cau_huu_nghi',
    name: 'Cầu Hữu Nghị (Hướng Hà Nội · QL6)',
    shortName: 'Từ Cầu Hữu Nghị',
    subtitle: 'Qua Cầu Hữu Nghị → Đảo tam giác → Đường Cù Chính Lan (~450 m)',
    lat: 20.82952,
    lng: 105.35262,
    entrySide: 'ne_bridge',
    streetWaypoints: [
      [20.82952, 105.35262], // Trên Cầu Hữu Nghị vượt Sông Đà
      [20.82785, 105.35405], // Chân Cầu Hữu Nghị bờ Đông Nam
      [20.82735, 105.35455], // Ngã ba đảo tam giác Cù Chính Lan - Trần Hưng Đạo
      [20.82695, 105.35405], // Nhập làn Đường Cù Chính Lan hướng Tây Nam
    ],
  },
  {
    id: 'cau_hoa_binh',
    name: 'Cầu Hòa Bình (Trung tâm TP. Hòa Bình)',
    shortName: 'Từ Cầu Hòa Bình',
    subtitle: 'Qua Cầu Hòa Bình → Rẽ trái Đường Cù Chính Lan dọc Sông Đà (~1,5 km)',
    lat: 20.82405,
    lng: 105.34135,
    entrySide: 'sw_ccl',
    streetWaypoints: [
      [20.82405, 105.34135], // Cầu Hòa Bình
      [20.82132, 105.34315], // Ngã tư Chi Lăng - Cù Chính Lan
      [20.82295, 105.34635], // Dọc Đường Cù Chính Lan
      [20.82462, 105.34965], // Qua khu dân cư Đê Đà Giang
      [20.82562, 105.35162], // Tiếp cận mặt tiền BVĐK Tỉnh
    ],
  },
  {
    id: 'tran_hung_dao',
    name: 'Đường Trần Hưng Đạo (BV Y học Cổ truyền)',
    shortName: 'Từ Trần Hưng Đạo',
    subtitle: 'Dọc Đường Trần Hưng Đạo → Đảo tam giác → Rẽ trái Cù Chính Lan (~420 m)',
    lat: 20.82355,
    lng: 105.35512,
    entrySide: 'se_thd',
    streetWaypoints: [
      [20.82355, 105.35512], // Trước BV Y học cổ truyền / Sở Y tế
      [20.82478, 105.35568], // Cong dọc hông Đông Bắc bệnh viện
      [20.82628, 105.35535], // Gần góc Đông Bắc
      [20.82722, 105.35462], // Đảo tam giác Cầu Hữu Nghị - Cù Chính Lan
      [20.82692, 105.35402], // Rẽ trái vào Đường Cù Chính Lan
    ],
  },
  {
    id: 'nguyen_tri_phuong',
    name: 'Đường Nguyễn Tri Phương (Trường TC Y tế)',
    shortName: 'Từ Nguyễn Tri Phương',
    subtitle: 'Từ Trường Trung cấp Y tế → Đường Cù Chính Lan → Cổng số 2 / Cổng số 1 (~280 m)',
    lat: 20.82435,
    lng: 105.35325,
    entrySide: 'sw_ntp',
    streetWaypoints: [
      [20.82435, 105.35325], // Trước Trường Trung cấp Y tế Hòa Bình
      [20.82538, 105.35235], // Dọc Đường Nguyễn Tri Phương ra mặt tiền
      [20.82595, 105.35198], // Ngã ba Nguyễn Tri Phương - Cù Chính Lan
    ],
  },
  {
    id: 'cho_phuong_lam',
    name: 'Chợ Phương Lâm (Trung tâm Phương Lâm)',
    shortName: 'Từ Chợ Phương Lâm',
    subtitle: 'Đê Đà Giang → Đường Cù Chính Lan hướng Đông Bắc (~1,7 km)',
    lat: 20.81995,
    lng: 105.34015,
    entrySide: 'sw_ccl',
    streetWaypoints: [
      [20.81995, 105.34015],
      [20.82132, 105.34315],
      [20.82362, 105.34768],
      [20.82562, 105.35162],
    ],
  },
  {
    id: 'quang_truong',
    name: 'Quảng trường Hòa Bình',
    shortName: 'Từ Quảng trường HB',
    subtitle: 'Trục Đường Trần Hưng Đạo → Ngã ba Cầu Hữu Nghị → Cổng số 1 (~1,8 km)',
    lat: 20.81725,
    lng: 105.34685,
    entrySide: 'se_thd',
    streetWaypoints: [
      [20.81725, 105.34685],
      [20.82045, 105.35245],
      [20.82355, 105.35512],
      [20.82565, 105.35558],
      [20.82722, 105.35462],
      [20.82692, 105.35402],
    ],
  },
];

export interface NearbyPlace {
  id: string;
  name: string;
  category: 'medical' | 'landmark' | 'market';
  subtitle: string;
  lat: number;
  lng: number;
  distanceLabel: string;
}

export const HOSPITAL_PROFILE_2026 = {
  officialName: 'Bệnh viện Đa khoa Hòa Bình',
  legacyName: 'Bệnh viện Đa khoa Tỉnh Hòa Bình',
  grade: 'Bệnh viện Hạng I · Tuyến tỉnh',
  address2026: 'Tổ 10, Phường Hòa Bình, Tỉnh Phú Thọ (mặt tiền Đường Cù Chính Lan)',
  legacyAddress: 'Tổ 10, Phường Đồng Tiến, TP. Hòa Bình, Tỉnh Hòa Bình (cũ)',
  hotline: '0353.919.595',
  website: 'https://hoabinhhospital.org.vn',
  plannedBeds: 905,
  actualBeds: 935,
  totalDepartments: 45,
  totalBlocks: 33,
  totalSkybridges: 7,
  campusAreaHa: 3.9,
  frontageMeters: 179,
  depthMeters: 209,
  osmWayId: 988243339,
  workingHours: 'Khám bệnh T2–T6 (07:00–17:00) · Khám dịch vụ T7 · Cấp cứu 24/7',
  updatedLabel: 'Tổng hợp tham khảo · 12/2026',
  departmentsBreakdown: {
    functional: [
      'Phòng Tổ chức Cán bộ',
      'Phòng Kế hoạch tổng hợp',
      'Phòng Tài chính Kế toán',
      'Phòng Điều dưỡng',
      'Phòng Vật tư – Thiết bị y tế',
      'Phòng Quản lý chất lượng',
      'Phòng Hành chính quản trị',
      'Phòng Công nghệ thông tin',
      'Phòng Đào tạo – Chỉ đạo tuyến',
      'Phòng Công tác xã hội',
    ],
    clinical: [
      'Khoa Khám bệnh',
      'Khoa Hồi sức cấp cứu',
      'Khoa Hồi sức tích cực 1',
      'Khoa Hồi sức tích cực 2',
      'Khoa Nội tổng hợp',
      'Khoa Nội tiêu hóa',
      'Khoa Nội tim mạch',
      'Khoa Tâm – Thần kinh',
      'Khoa Ngoại tổng hợp',
      'Khoa Ngoại tiết niệu & Nam học',
      'Khoa Ung bướu',
      'Khoa Ngoại thần kinh',
      'Khoa Chấn thương chỉnh hình',
      'Khoa Phụ sản',
      'Khoa Phẫu thuật gây mê hồi sức',
      'Khoa Da liễu',
      'Khoa Vật lý trị liệu – Phục hồi chức năng',
      'Khoa Y, dược học cổ truyền',
      'Khoa Nội hô hấp – Lao',
      'Khoa Truyền nhiễm',
      'Khoa Nhi',
      'Khoa Mắt',
      'Khoa Răng – Hàm – Mặt',
      'Khoa Tai – Mũi – Họng',
      'Khoa Nội tiết',
      'Khoa Thận nhân tạo',
      'Khoa Bảo vệ sức khỏe cán bộ',
    ],
    paraclinical: [
      'Khoa Kiểm soát nhiễm khuẩn',
      'Khoa Vi sinh',
      'Khoa Hóa sinh',
      'Khoa Huyết học',
      'Khoa Giải phẫu bệnh',
      'Khoa Chẩn đoán hình ảnh',
      'Khoa Dinh dưỡng',
      'Khoa Dược',
    ],
  },
} as const;

export interface HospitalLeader {
  id: string;
  role: string;
  titleAndName: string;
  specialtyNote: string;
  blockId: string;
  floorLabel: string;
}

/** Ban Giám đốc Bệnh viện Đa khoa Hòa Bình (nguồn chính thức hoabinhhospital.org.vn) */
export const HOSPITAL_LEADERSHIP_2026: HospitalLeader[] = [
  {
    id: 'director',
    role: 'Giám đốc Bệnh viện',
    titleAndName: 'TTƯT.TS.BS Nguyễn Hoàng Diệu',
    specialtyNote: 'Bí thư Đảng ủy · Giám đốc Bệnh viện',
    blockId: 'A1',
    floorLabel: 'Nhà A1 · Tầng 2',
  },
  {
    id: 'deputy_1',
    role: 'Phó Giám đốc Bệnh viện',
    titleAndName: 'BSCKII Nguyễn Quốc Phương',
    specialtyNote: 'Phó Giám đốc · Trưởng khoa Chẩn đoán hình ảnh',
    blockId: 'A1',
    floorLabel: 'Nhà A1 · Tầng 2',
  },
  {
    id: 'deputy_2',
    role: 'Phó Giám đốc Bệnh viện',
    titleAndName: 'BSCKII Trần Hoàng Dương',
    specialtyNote: 'Phó Giám đốc · Trưởng khoa Nội tim mạch',
    blockId: 'A1',
    floorLabel: 'Nhà A1 · Tầng 2',
  },
];

export interface DepartmentLocationInfo {
  blockId: string;
  floorLabel: string;
}

/** Ánh xạ chính xác 100% cả 45 Khoa & Phòng ban chính thức sang từng khối nhà 3D và số tầng */
export const DEPARTMENT_BLOCK_MAP: Record<string, DepartmentLocationInfo> = {
  // 10 Phòng chức năng
  'Phòng Tổ chức Cán bộ': { blockId: 'A1', floorLabel: 'Tầng 3' },
  'Phòng Kế hoạch tổng hợp': { blockId: 'A1', floorLabel: 'Tầng 3' },
  'Phòng Tài chính Kế toán': { blockId: 'A1', floorLabel: 'Tầng 2' },
  'Phòng Điều dưỡng': { blockId: 'A1', floorLabel: 'Tầng 2' },
  'Phòng Vật tư – Thiết bị y tế': { blockId: 'KD', floorLabel: 'Tầng 2' },
  'Phòng Quản lý chất lượng': { blockId: 'A1', floorLabel: 'Tầng 2' },
  'Phòng Hành chính quản trị': { blockId: 'B12', floorLabel: 'Tầng 2' },
  'Phòng Công nghệ thông tin': { blockId: 'A1', floorLabel: 'Tầng 1' },
  'Phòng Đào tạo – Chỉ đạo tuyến': { blockId: 'A1', floorLabel: 'Tầng 4' },
  'Phòng Công tác xã hội': { blockId: 'A1', floorLabel: 'Tầng 1' },

  // 27 Khoa Lâm sàng
  'Khoa Khám bệnh': { blockId: 'A2', floorLabel: 'Tầng 1–2' },
  'Khoa Hồi sức cấp cứu': { blockId: 'B4', floorLabel: 'Tầng 1' },
  'Khoa Hồi sức tích cực 1': { blockId: 'B3', floorLabel: 'Tầng 3' },
  'Khoa Hồi sức tích cực 2': { blockId: 'B3', floorLabel: 'Tầng 3' },
  'Khoa Nội tổng hợp': { blockId: 'B7', floorLabel: 'Tầng 2' },
  'Khoa Nội tiêu hóa': { blockId: 'B7', floorLabel: 'Tầng 3' },
  'Khoa Nội tim mạch': { blockId: 'B7', floorLabel: 'Tầng 4' },
  'Khoa Tâm – Thần kinh': { blockId: 'B7', floorLabel: 'Tầng 5' },
  'Khoa Ngoại tổng hợp': { blockId: 'B8', floorLabel: 'Tầng 4' },
  'Khoa Ngoại tiết niệu & Nam học': { blockId: 'B8', floorLabel: 'Tầng 3' },
  'Khoa Ung bướu': { blockId: 'B5', floorLabel: 'Tầng 1–6' },
  'Khoa Ngoại thần kinh': { blockId: 'B8', floorLabel: 'Tầng 5' },
  'Khoa Chấn thương chỉnh hình': { blockId: 'B8', floorLabel: 'Tầng 2' },
  'Khoa Phụ sản': { blockId: 'B6', floorLabel: 'Tầng 3–4' },
  'Khoa Phẫu thuật gây mê hồi sức': { blockId: 'B3', floorLabel: 'Tầng 4' },
  'Khoa Da liễu': { blockId: 'B9', floorLabel: 'Tầng 5' },
  'Khoa Vật lý trị liệu – Phục hồi chức năng': { blockId: 'B5', floorLabel: 'Tầng 1–2' },
  'Khoa Y, dược học cổ truyền': { blockId: 'B13', floorLabel: 'Tầng 1–3' },
  'Khoa Nội hô hấp – Lao': { blockId: 'B9', floorLabel: 'Tầng 6' },
  'Khoa Truyền nhiễm': { blockId: 'B11', floorLabel: 'Tầng 1–3' },
  'Khoa Nhi': { blockId: 'B6', floorLabel: 'Tầng 1–2' },
  'Khoa Mắt': { blockId: 'B6', floorLabel: 'Tầng 5' },
  'Khoa Răng – Hàm – Mặt': { blockId: 'B6', floorLabel: 'Tầng 5' },
  'Khoa Tai – Mũi – Họng': { blockId: 'B6', floorLabel: 'Tầng 4' },
  'Khoa Nội tiết': { blockId: 'B7', floorLabel: 'Tầng 5' },
  'Khoa Thận nhân tạo': { blockId: 'B7', floorLabel: 'Tầng 1' },
  'Khoa Bảo vệ sức khỏe cán bộ': { blockId: 'PCCC', floorLabel: 'Tầng 1–2' },

  // 8 Khoa Cận lâm sàng
  'Khoa Kiểm soát nhiễm khuẩn': { blockId: 'B12', floorLabel: 'Tầng 1' },
  'Khoa Vi sinh': { blockId: 'B3', floorLabel: 'Tầng 2' },
  'Khoa Hóa sinh': { blockId: 'B3', floorLabel: 'Tầng 2' },
  'Khoa Huyết học': { blockId: 'B3', floorLabel: 'Tầng 2' },
  'Khoa Giải phẫu bệnh': { blockId: 'B4', floorLabel: 'Tầng 2' },
  'Khoa Chẩn đoán hình ảnh': { blockId: 'B3', floorLabel: 'Tầng 1' },
  'Khoa Dinh dưỡng': { blockId: 'B4', floorLabel: 'Tầng 2' },
  'Khoa Dược': { blockId: 'KD', floorLabel: 'Tầng 1' },
};

export const NEARBY_PLACES: NearbyPlace[] = [
  {
    id: 'bv_yhct',
    name: 'Bệnh viện Y học cổ truyền Hòa Bình',
    category: 'medical',
    subtitle: 'Đường An Dương Vương / Trần Hưng Đạo, liền kề phía Đông Nam (OSM #1220410891)',
    lat: 20.823995,
    lng: 105.354601,
    distanceLabel: '205 m',
  },
  {
    id: 'tc_yte',
    name: 'Trường Trung cấp Y tế Hòa Bình',
    category: 'medical',
    subtitle: 'Đường Nguyễn Tri Phương, đối diện hông Tây Nam bệnh viện (OSM #1220410890)',
    lat: 20.824898,
    lng: 105.352602,
    distanceLabel: '165 m',
  },
  {
    id: 'cau_huu_nghi_poi',
    name: 'Cầu Hữu Nghị (Cầu Đồng Tiến)',
    category: 'landmark',
    subtitle: 'Kết nối Đường Cù Chính Lan vượt Sông Đà đi QL6 · Hà Nội',
    lat: 20.82952,
    lng: 105.35262,
    distanceLabel: '410 m',
  },
  {
    id: 'cau_hoa_binh_poi',
    name: 'Cầu Hòa Bình',
    category: 'landmark',
    subtitle: 'Trục giao thông trung tâm kết nối đôi bờ Sông Đà',
    lat: 20.82405,
    lng: 105.34135,
    distanceLabel: '1,4 km',
  },
  {
    id: 'cho_phuong_lam_poi',
    name: 'Chợ Phương Lâm',
    category: 'market',
    subtitle: 'Đê Đà Giang, khu vực trung tâm Phương Lâm',
    lat: 20.81995,
    lng: 105.34015,
    distanceLabel: '1,6 km',
  },
  {
    id: 'quang_truong_poi',
    name: 'Quảng trường Hòa Bình',
    category: 'landmark',
    subtitle: 'Trung tâm văn hóa – hành chính khu vực Hòa Bình',
    lat: 20.81725,
    lng: 105.34685,
    distanceLabel: '1,7 km',
  },
];

export const CATEGORY_LABELS: Record<BlockCategory, string> = {
  clinical: 'Khối khám & điều trị',
  admin: 'Khối hành chính & dịch vụ',
  service: 'Khối phục vụ & gửi xe',
  utility: 'Khối hạ tầng kỹ thuật',
};

export function getBlockById(id: string | null | undefined): HospitalBlock | undefined {
  if (!id) return undefined;
  return HOSPITAL_BLOCKS.find((b) => b.id === id);
}

export function searchHospitalBlocks(query: string): HospitalBlock[] {
  const q = query.trim().toLowerCase();
  if (!q) return HOSPITAL_BLOCKS;
  return HOSPITAL_BLOCKS.filter((block) => {
    if (block.code.toLowerCase().includes(q)) return true;
    if (block.name.toLowerCase().includes(q)) return true;
    if (block.summary.toLowerCase().includes(q)) return true;
    return block.floorDetails.some((f) =>
      f.departments.some((d) => d.toLowerCase().includes(q)),
    );
  });
}
