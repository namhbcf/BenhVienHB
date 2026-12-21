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
    floors: 1,
    roofType: 'flat',
    summary: 'Khu khám dịch vụ theo yêu cầu · Tiếp đón mặt tiền phía Đông Bắc',
    floorDetails: [
      { floor: 1, label: 'Tầng 1', departments: ['Nhà A6: Khám dịch vụ', 'Khu tư vấn & tiếp đón dịch vụ'] },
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
    name: 'Ban BV CSSK Cán bộ tỉnh & Bể PCCC',
    shortTitle: 'BV CSSK & PCCC',
    category: 'utility',
    x: 94,
    z: 97,
    w: 14,
    d: 12,
    floors: 2,
    roofType: 'flat',
    summary: 'Ban bảo vệ và chăm sóc sức khỏe cán bộ tỉnh · Bể nước chữa cháy PCCC',
    floorDetails: [
      { floor: 2, label: 'Tầng 2', departments: ['Phòng khám Ban bảo vệ & CSSK cán bộ tỉnh'] },
      { floor: 1, label: 'Tầng 1', departments: ['Tiếp đón Ban BV CSSK cán bộ tỉnh', 'Trạm & bể nước PCCC'] },
    ],
    dropOff: { x: 77, z: 83, nodeId: 'g2_inside' },
    preferredGate: 'gate2',
  },

  // === ROW 1 (Behind front boulevard, z ≈ +42..+70) ===
  {
    id: 'A2',
    code: 'A2',
    name: 'Nhà A2 · Khoa Khám Bệnh',
    shortTitle: 'Khoa Khám Bệnh',
    category: 'clinical',
    x: -64,
    z: 66,
    w: 44,
    d: 8.5,
    floors: 1,
    roofType: 'hipped',
    summary: 'Khoa Khám Bệnh ngoại trú · Tiếp đón đăng ký khám bảo hiểm & viện phí',
    floorDetails: [
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Khám Bệnh', 'Khu đăng ký BHYT, phát số & phòng khám chuyên khoa'] },
    ],
    dropOff: { x: -64, z: 76, nodeId: 'ave1_w1' },
    preferredGate: 'gate1',
  },
  {
    id: 'B4',
    code: 'B4',
    name: 'Nhà B4 · Khoa Hồi sức Cấp cứu',
    shortTitle: 'Hồi sức Cấp cứu',
    category: 'clinical',
    x: -64,
    z: 54,
    w: 44,
    d: 10,
    floors: 2,
    roofType: 'hipped',
    summary: 'Khoa Hồi sức cấp cứu 24/7 · Giải phẫu bệnh · Dinh dưỡng · Hội đồng GĐYK tỉnh',
    floorDetails: [
      { floor: 2, label: 'Tầng 2', departments: ['Khoa giải phẫu bệnh và khoa dinh dưỡng', 'Hội đồng giám định y khoa tỉnh'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Hồi sức Cấp cứu (sảnh đón xe cấp cứu trực tiếp)'] },
    ],
    dropOff: { x: -34, z: 55, nodeId: 'spine_w1' },
    preferredGate: 'gate1',
    note: 'Kết nối cầu nối trên cao trực tiếp sang Nhà B3 (Chẩn đoán hình ảnh & Gây mê hồi sức).',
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
    name: 'Nhà B3 · Trung tâm CĐHA, Xét nghiệm & Phẫu thuật',
    shortTitle: 'CĐHA · XN · PT GMHS',
    category: 'clinical',
    x: -5,
    z: 55,
    w: 44,
    d: 22,
    floors: 3,
    roofType: 'hipped',
    summary: 'Khối trung tâm mặt tiền đối diện Cổng số 1 & Hòn non bộ · Kết nối cầu nối sang B4, A1 và cụm B8–B6',
    floorDetails: [
      { floor: 3, label: 'Tầng 3', departments: ['Khoa Phẫu thuật Gây mê Hồi sức (KH. PT gây mê HS)'] },
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Xét nghiệm Huyết học · Hóa sinh - Vi sinh', 'Khoa Hồi sức Tích cực'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Chẩn đoán hình ảnh (X-Quang)', 'Khoa Nội soi, Siêu âm, Điện tim, Phòng họp'] },
    ],
    dropOff: { x: -5, z: 71, nodeId: 'hon_non_bo' },
    preferredGate: 'gate1',
    note: 'Trục trung tâm đón khách từ Cổng số 1, nối trực tiếp 3 cầu nối trên cao sang B4, A1 và cầu chữ T nối B8–B6.',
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
    name: 'Nhà A1 · Hành chính Quản trị & Hội trường lớn',
    shortTitle: 'Hành chính & Hội trường',
    category: 'admin',
    x: 56,
    z: 55,
    w: 22,
    d: 22,
    floors: 3,
    roofType: 'flat',
    summary: 'Ban Giám đốc · Hội trường lớn · Các phòng chức năng điều hành bệnh viện',
    floorDetails: [
      { floor: 3, label: 'Tầng 3', departments: ['Hội trường lớn', 'Phòng Điều dưỡng · Quản lý chất lượng', 'Phòng Kế hoạch tổng hợp · Phòng ĐDHA'] },
      { floor: 2, label: 'Tầng 2', departments: ['Ban Giám đốc', 'Phòng Tài chính - Kế toán', 'Phòng Tổ chức cán bộ'] },
      { floor: 1, label: 'Tầng 1', departments: ['Văn thư', 'Phòng Công nghệ thông tin'] },
    ],
    dropOff: { x: 56, z: 75, nodeId: 'ave1_e2' },
    preferredGate: 'gate2',
    note: 'Kết nối cầu nối trên cao trực tiếp sang Nhà B3.',
  },

  // === ROW 2 (STAGGERED: B8 shifted LEFT behind B3, B6 on RIGHT, open central bridge plaza!) ===
  {
    id: 'B8',
    code: 'B8',
    name: 'Nhà B8 · Khối Ngoại & Phục hồi chức năng',
    shortTitle: 'Ngoại & PHCN',
    category: 'clinical',
    x: -46,
    z: 12,
    w: 50,
    d: 16,
    floors: 5,
    roofType: 'hipped',
    summary: 'Khối điều trị 5 tầng nằm lệch trái sau Nhà B3 · Ngoại thần kinh, Ngoại tổng hợp, Chấn thương chỉnh hình',
    floorDetails: [
      { floor: 5, label: 'Tầng 5', departments: ['Ngoại phẫu thuật thần kinh ung bướu'] },
      { floor: 4, label: 'Tầng 4', departments: ['Khoa Ngoại tổng hợp'] },
      { floor: 3, label: 'Tầng 3', departments: ['Khoa Ngoại tiết niệu & Nam học'] },
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Ngoại chấn thương - Chỉnh hình'] },
      { floor: 1, label: 'Tầng 1', departments: ['Vật lý trị liệu - Phục hồi chức năng', 'Khoa Ngoại chấn thương - Chỉnh hình'] },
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
    name: 'Nhà B6 · Sản – Nhi – Răng Hàm Mặt – Mắt – TMH',
    shortTitle: 'Sản · Nhi · RHM · Mắt',
    category: 'clinical',
    x: 38,
    z: 12,
    w: 48,
    d: 16,
    floors: 5,
    roofType: 'hipped',
    summary: 'Khối điều trị 5 tầng phía Tây Nam · Chuyên khoa RHM, Mắt, TMH, Phụ sản, Sơ sinh & Nhi',
    floorDetails: [
      { floor: 5, label: 'Tầng 5', departments: ['Khoa Răng - Hàm - Mặt', 'Khoa Mắt'] },
      { floor: 4, label: 'Tầng 4', departments: ['Khoa Tai - Mũi - Họng', 'Khoa Phụ sản'] },
      { floor: 3, label: 'Tầng 3', departments: ['Khoa Phụ sản'] },
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Sơ sinh'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Nhi'] },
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
    name: 'Khoa Dược & Phòng Vật tư Y tế',
    shortTitle: 'Khoa Dược · VTYT',
    category: 'clinical',
    x: -55,
    z: -30,
    w: 16,
    d: 18,
    floors: 2,
    roofType: 'flat',
    summary: 'Phòng Vật tư thiết bị y tế và Khoa Dược trung tâm',
    floorDetails: [
      { floor: 2, label: 'Tầng 2', departments: ['Phòng Vật tư thiết bị y tế'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Dược · Kho thuốc & cấp phát nội trú'] },
    ],
    dropOff: { x: -55, z: -14, nodeId: 'ave3_w1' },
    preferredGate: 'gate1',
  },
  {
    id: 'B7',
    code: 'B7',
    name: 'Nhà B7 · Khối Nội Tổng hợp, Tim mạch & Lọc máu',
    shortTitle: 'Nội · Tim mạch · Lọc máu',
    category: 'clinical',
    x: -5,
    z: -30,
    w: 52,
    d: 16,
    floors: 5,
    roofType: 'hipped',
    summary: 'Khối 5 tầng nằm chính giữa trục sau B8–B6 · Nội tổng hợp, Tim mạch, Lọc máu, Da liễu, YHCT',
    floorDetails: [
      { floor: 5, label: 'Tầng 5', departments: ['Khoa Da liễu', 'Y học cổ truyền'] },
      { floor: 4, label: 'Tầng 4', departments: ['Khoa Nội tim mạch'] },
      { floor: 3, label: 'Tầng 3', departments: ['Khoa Nội tim mạch'] },
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Nội tổng hợp'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Nội tổng hợp', 'Đơn nguyên Lọc máu'] },
    ],
    dropOff: { x: -5, z: -14, nodeId: 'ave3_c' },
    preferredGate: 'gate1',
    note: 'Hai cầu nối phía trước liên thông trực tiếp hai cánh B8 (trái) và B6 (phải), cầu sau nối sang B9.',
  },
  {
    id: 'B5',
    code: 'B5',
    name: 'Nhà B5 · Khoa Ung Bướu',
    shortTitle: 'Khoa Ung Bướu',
    category: 'clinical',
    x: 48,
    z: -30,
    w: 36,
    d: 16,
    floors: 3,
    roofType: 'hipped',
    summary: 'Khoa Ung Bướu chuyên sâu · Điều trị nội trú và hóa chất',
    floorDetails: [
      { floor: 3, label: 'Tầng 3', departments: ['Khoa Ung Bướu · Khu điều trị nội trú'] },
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Ung Bướu · Khu truyền hóa chất & chăm sóc giảm nhẹ'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Ung Bướu · Tiếp đón & khám chuyên khoa'] },
    ],
    dropOff: { x: 48, z: -14, nodeId: 'ave3_e1' },
    preferredGate: 'gate2',
  },
  {
    id: 'B13',
    code: 'B13',
    name: 'Nhà B13 · Khoa Y Dược Học Cổ Truyền',
    shortTitle: 'Y Dược Cổ Truyền',
    category: 'clinical',
    x: 89,
    z: -26,
    w: 18,
    d: 13,
    floors: 2,
    roofType: 'hipped',
    summary: 'Khoa Y dược học cổ truyền · Châm cứu, xoa bóp & điều trị đông y',
    floorDetails: [
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Y Dược học cổ truyền · Buồng bệnh nội trú'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Y Dược học cổ truyền · Khu thủ thuật & bốc thuốc'] },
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
    name: 'Nhà B9 · Khối Nội mở rộng',
    shortTitle: 'Khối Nội B9',
    category: 'clinical',
    x: -5,
    z: -68,
    w: 52,
    d: 16,
    floors: 5,
    roofType: 'hipped',
    summary: 'Khối điều trị 5 tầng phía sau Nhà B7 · Nội tổng hợp, Tim mạch, Da liễu, YHCT & Lọc máu',
    floorDetails: [
      { floor: 5, label: 'Tầng 5', departments: ['Khoa Da liễu', 'Y học cổ truyền'] },
      { floor: 4, label: 'Tầng 4', departments: ['Khoa Nội tim mạch'] },
      { floor: 3, label: 'Tầng 3', departments: ['Khoa Nội tim mạch'] },
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Nội tổng hợp'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Nội tổng hợp', 'Đơn nguyên Lọc máu'] },
    ],
    dropOff: { x: -5, z: -50, nodeId: 'ave4_c' },
    preferredGate: 'gate1',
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
    summary: 'Nhà để xe nhiều tầng & khu hậu cần mở rộng phía sau Khoa Ung Bướu B5',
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
    name: 'Nhà B11 · Khoa Bệnh Nhiệt Đới',
    shortTitle: 'Bệnh Nhiệt Đới',
    category: 'clinical',
    x: 94,
    z: -68,
    w: 12,
    d: 24,
    floors: 2,
    roofType: 'hipped',
    summary: 'Khoa Bệnh Nhiệt Đới (Truyền nhiễm) nằm biệt lập góc Tây Nam phía sau',
    floorDetails: [
      { floor: 2, label: 'Tầng 2', departments: ['Khoa Bệnh Nhiệt Đới · Khu điều trị cách ly'] },
      { floor: 1, label: 'Tầng 1', departments: ['Khoa Bệnh Nhiệt Đới · Phòng khám & tiếp đón riêng'] },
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
    position: [-160, 146, 242],
    target: [-14, 6, 34],
  },
  {
    id: 'plan',
    label: 'Mặt bằng',
    position: [0, 325, 22],
    target: [0, 0, 12],
  },
  {
    id: 'gate1',
    label: 'Cổng số 1',
    position: [-26, 26, 178],
    target: [-8, 10, 48],
  },
  {
    id: 'gate2',
    label: 'Cổng số 2',
    position: [94, 28, 172],
    target: [62, 10, 44],
  },
  {
    id: 'cluster_b3_b8_b6',
    label: 'Cụm B3–B8–B6',
    position: [-18, 92, 126],
    target: [-4, 12, 18],
  },
  {
    id: 'approach_bridge',
    label: 'Cầu Hữu Nghị',
    position: [-215, 76, 228],
    target: [-32, 8, 92],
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
  address2026: 'Đường Cù Chính Lan, Phường Hòa Bình, Tỉnh Phú Thọ',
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
  updatedLabel: 'Cập nhật thực tế 12/2026',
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
