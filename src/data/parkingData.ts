/**
 * Dữ liệu bãi đỗ xe & hướng dẫn cổng theo phương tiện — Bệnh viện Đa khoa Hòa Bình.
 *
 * Nguồn: `docs/research/05-parking-circulation.md` (tổng hợp từ sơ đồ bệnh viện và
 * `src/data/hospitalData.ts`; OSM không có dữ liệu bãi đỗ/cổng của bệnh viện).
 *
 * Nguyên tắc dữ liệu:
 * - Vị trí, mã, tên, số tầng, diện tích lấy từ `HOSPITAL_BLOCKS` (sơ đồ bệnh viện).
 * - Sức chứa, khoảng cách và thời gian đi bộ đều là ƯỚC TÍNH, chưa khảo sát thực địa.
 * - KHÔNG có giá vé, giờ gửi xe hay hình thức thẻ/thu phí cụ thể: không có nguồn xác minh.
 * - Các trường `hasBarrier` / `hasAttendant` để `false` nghĩa là "chưa ghi nhận trong
 *   dữ liệu sơ đồ", KHÔNG khẳng định thực tế bãi không có barie hay người trông giữ.
 */
import {
  HOSPITAL_BLOCKS,
  HOSPITAL_GATES,
  type GateId,
  type HospitalBlock,
} from './hospitalData';

export type ParkingKind = 'motorbike' | 'car';
export type ParkingAudience = 'visitor' | 'staff' | 'both';

export interface ParkingStallLayout {
  /** Trục bãi dài nhất (hướng xếp các dãy ô đỗ). */
  axis: 'x' | 'z';
  /** Số dãy ô đỗ ước tính theo sơ đồ. */
  rows: number;
  /** Bề rộng mỗi vạch/ô đỗ (mét). */
  stallWidthM: number;
}

export interface ParkingWalkTarget {
  blockId: string;
  label: string;
  /** Khoảng cách đi bộ ước tính (mét) từ lối tiếp cận bãi tới sảnh khối. */
  meters: number;
  /** Thời gian đi bộ ước tính (phút), làm tròn, tối thiểu 1 phút. */
  minutes: number;
}

export interface ParkingFacility {
  blockId: 'PKK' | 'PKC1' | 'PKC2' | 'PKO';
  code: string;
  name: string;
  shortName: string;
  kind: ParkingKind;
  audience: ParkingAudience;
  gateIn: GateId;
  gateOut: GateId;
  /** Có mái che theo mô hình sơ đồ (mức độ xác minh thực địa ghi trong capacityNote/gateNote). */
  covered: boolean;
  levels: number;
  /** Diện tích mặt bằng (m²) = w × d của khối trong `HOSPITAL_BLOCKS`. */
  areaM2: number;
  /** Sức chứa ước tính (số chỗ); với PKO là giá trị đại diện của khoảng ước tính. */
  estimatedCapacity: number;
  /** Luôn chứa "ước tính" và nêu rõ căn cứ/caveat. */
  capacityNote: string;
  hasBarrier: boolean;
  hasAttendant: boolean;
  layout: ParkingStallLayout;
  walkTargets: ParkingWalkTarget[];
  /** Câu trung tính về mức phí & hình thức gửi xe (không có số tiền cụ thể). */
  note: string;
  /** Ghi chú riêng về cổng vào/ra và mức độ xác minh của bãi (tuỳ chọn). */
  gateNote?: string;
  source: 'so-do-benh-vien';
}

export interface VehicleGateGuide {
  mode: 'car' | 'motorbike' | 'emergency' | 'staff' | 'funeral';
  label: string;
  gateId: GateId;
  gateName: string;
  parkingBlockId?: string;
  summary: string;
  detail: string;
}

/** Tốc độ đi bộ trung bình dùng để đổi mét → phút (75 m/phút, theo nghiên cứu 05). */
export const PARKING_WALK_SPEED_M_PER_MIN = 75;

/** Câu trung tính bắt buộc cho mọi bãi — không có số tiền, không có giờ cụ thể. */
export const PARKING_FEE_NOTE =
  'Mức phí và hình thức gửi xe theo quy định hiện hành của bệnh viện — hỏi bảo vệ tại cổng hoặc gọi 0353.919.595.';

/** Ghi chú chung: sức chứa, khoảng cách và thời gian đi bộ đều là ước tính. */
export const PARKING_ESTIMATE_NOTE =
  'Sức chứa, khoảng cách và thời gian đi bộ là ước tính theo sơ đồ bệnh viện, chưa có khảo sát thực địa; thực tế có thể thay đổi tuỳ vị trí đỗ.';

/** Ghi chú chung: chưa xác minh barie/người trông giữ; false = chưa ghi nhận. */
export const PARKING_UNVERIFIED_CONTROLS_NOTE =
  'Chưa khảo sát thực địa: chưa xác minh bãi có barie hay người trông giữ; hasBarrier/hasAttendant = false nghĩa là chưa ghi nhận trong dữ liệu sơ đồ, không khẳng định thực tế vắng mặt.';

/** Câu miễn trừ dùng cho mọi hướng dẫn cổng theo phương tiện. */
export const VEHICLE_GUIDE_DISCLAIMER =
  'Thông tin theo sơ đồ bệnh viện, chưa có khảo sát thực địa.';

const BLOCKS_BY_ID = new Map<string, HospitalBlock>(HOSPITAL_BLOCKS.map((block) => [block.id, block]));

function requireBlock(blockId: ParkingFacility['blockId']): HospitalBlock {
  const block = BLOCKS_BY_ID.get(blockId);
  if (!block) {
    throw new Error(`Không tìm thấy khối ${blockId} trong HOSPITAL_BLOCKS`);
  }
  return block;
}

function areaOf(blockId: ParkingFacility['blockId']): number {
  const block = requireBlock(blockId);
  return Math.round(block.w * block.d * 100) / 100;
}

function estimateWalkMinutes(meters: number): number {
  return Math.max(1, Math.round(meters / PARKING_WALK_SPEED_M_PER_MIN));
}

function buildWalkTargets(seeds: { blockId: string; label: string; meters: number }[]): ParkingWalkTarget[] {
  return seeds.map((seed) => ({
    ...seed,
    minutes: estimateWalkMinutes(seed.meters),
  }));
}

function capacityNoteOf(base: string): string {
  return `${base} ${PARKING_ESTIMATE_NOTE} ${PARKING_UNVERIFIED_CONTROLS_NOTE}`;
}

export const PARKING_FACILITIES: ParkingFacility[] = [
  {
    blockId: 'PKK',
    code: requireBlock('PKK').code,
    name: requireBlock('PKK').name,
    shortName: 'Xe máy khách · PKK',
    kind: 'motorbike',
    audience: 'visitor',
    gateIn: 'gate2',
    gateOut: 'gate2',
    covered: true,
    levels: 1,
    areaM2: areaOf('PKK'),
    estimatedCapacity: 140,
    capacityNote: capacityNoteOf(
      '≈140 chỗ xe máy — ước tính theo diện tích 399 m² (khoảng 2,85 m²/chỗ đã gồm lối đi), bố trí ước tính 3 dãy theo trục ngang bãi (42 m), vạch chia khoảng 0,95 m.',
    ),
    hasBarrier: false,
    hasAttendant: false,
    layout: { axis: 'x', rows: 3, stallWidthM: 0.95 },
    walkTargets: buildWalkTargets([
      { blockId: 'TH', label: 'Nhà thuốc Bệnh viện', meters: 42 },
      { blockId: 'ST', label: 'Siêu thị mini', meters: 37 },
      { blockId: 'B3', label: 'Nhà B3 · Khu Kỹ thuật cao', meters: 64 },
      { blockId: 'A1', label: 'Nhà A1 · Ban Giám đốc & Hội trường lớn', meters: 10 },
      { blockId: 'B6', label: 'Nhà B6 · Khối Sản – Nhi – RHM – Mắt – TMH', meters: 91 },
      { blockId: 'A2', label: 'Nhà A2 · Khoa Khám bệnh Ngoại trú', meters: 126 },
    ]),
    note: PARKING_FEE_NOTE,
    gateNote:
      'Theo sơ đồ bệnh viện: Cổng số 2 là lối xe máy khách hàng, PKK nằm ngay cạnh cổng; chưa có khảo sát thực địa.',
    source: 'so-do-benh-vien',
  },
  {
    blockId: 'PKC1',
    code: requireBlock('PKC1').code,
    name: requireBlock('PKC1').name,
    shortName: 'Xe máy CBNV · PKC1',
    kind: 'motorbike',
    audience: 'staff',
    gateIn: 'gate1',
    gateOut: 'gate1',
    covered: true,
    levels: 1,
    areaM2: areaOf('PKC1'),
    estimatedCapacity: 75,
    capacityNote: capacityNoteOf(
      '≈75 chỗ xe máy — ước tính theo diện tích 220 m² (khoảng 2,9 m²/chỗ đã gồm lối đi), bố trí ước tính 2 dãy, vạch chia khoảng 0,9 m.',
    ),
    hasBarrier: false,
    hasAttendant: false,
    layout: { axis: 'x', rows: 2, stallWidthM: 0.9 },
    walkTargets: buildWalkTargets([
      { blockId: 'B8', label: 'Nhà B8 · Khối Ngoại khoa & Phục hồi chức năng', meters: 30 },
      { blockId: 'B12', label: 'Nhà B12 · Kiểm soát nhiễm khuẩn & Hành chính quản trị', meters: 50 },
      { blockId: 'KD', label: 'Nhà Dược · Khoa Dược & Vật tư – Thiết bị Y tế', meters: 25 },
    ]),
    note: PARKING_FEE_NOTE,
    gateNote:
      'Theo sơ đồ: PKC1 liền kề mặt sau Nhà B8, cổng ưu tiên là Cổng số 1. CBNV làm việc khu A1–B6–B13 có thể dùng Cổng số 2 tới PKC2. Chưa khảo sát thực địa.',
    source: 'so-do-benh-vien',
  },
  {
    blockId: 'PKC2',
    code: requireBlock('PKC2').code,
    name: requireBlock('PKC2').name,
    shortName: 'Xe máy CBNV · PKC2',
    kind: 'motorbike',
    audience: 'staff',
    gateIn: 'gate2',
    gateOut: 'gate2',
    covered: true,
    levels: 1,
    areaM2: areaOf('PKC2'),
    estimatedCapacity: 170,
    capacityNote: capacityNoteOf(
      '≈170 chỗ xe máy — ước tính theo diện tích 540 m² (khoảng 3,2 m²/chỗ đã gồm lối đi), bố trí ước tính 2 dãy dọc trục Tây Nam (54 m), vạch chia khoảng 0,9 m.',
    ),
    hasBarrier: false,
    hasAttendant: false,
    layout: { axis: 'z', rows: 2, stallWidthM: 0.9 },
    walkTargets: buildWalkTargets([
      { blockId: 'A1', label: 'Nhà A1 · Ban Giám đốc & Hội trường lớn', meters: 73 },
      { blockId: 'B6', label: 'Nhà B6 · Khối Sản – Nhi – RHM – Mắt – TMH', meters: 39 },
      { blockId: 'B13', label: 'Nhà B13 · Khoa Y, Dược học Cổ truyền', meters: 42 },
    ]),
    note: PARKING_FEE_NOTE,
    gateNote:
      'Theo sơ đồ: dãy nhà để xe máy CBNV dọc trục Tây Nam (Cổng số 2 – B6 – A1), cổng ưu tiên là Cổng số 2. Chưa khảo sát thực địa.',
    source: 'so-do-benh-vien',
  },
  {
    blockId: 'PKO',
    code: requireBlock('PKO').code,
    name: requireBlock('PKO').name,
    shortName: 'Ô tô · PKO',
    kind: 'car',
    audience: 'both',
    gateIn: 'gate1',
    gateOut: 'gate1',
    covered: true,
    levels: 3,
    areaM2: areaOf('PKO'),
    estimatedCapacity: 50,
    capacityNote: capacityNoteOf(
      '≈40–60 chỗ ô tô — ước tính theo mô hình 3 tầng trên diện tích 608 m²/sàn (khoảng 30–32 m²/chỗ); estimatedCapacity = 50 là con số đại diện. Số tầng 3 và mái che lấy theo dữ liệu sơ đồ, chưa khảo sát thực địa; nếu thực tế chỉ là bãi ngang 608 m² thì ước tính khoảng 18–20 chỗ.',
    ),
    hasBarrier: false,
    hasAttendant: false,
    layout: { axis: 'x', rows: 2, stallWidthM: 2.5 },
    walkTargets: buildWalkTargets([
      { blockId: 'B9', label: 'Nhà B9 · Tòa nhà Nội khoa Trung tâm', meters: 53 },
      { blockId: 'B5', label: 'Nhà B5 · Tòa nhà Khoa Ung Bướu', meters: 79 },
      { blockId: 'B13', label: 'Nhà B13 · Khoa Y, Dược học Cổ truyền', meters: 82 },
      { blockId: 'B7', label: 'Nhà B7 · Khối Nội khoa, Tim mạch, Tiêu hóa & Thận nhân tạo', meters: 132 },
      { blockId: 'B3', label: 'Nhà B3 · Khu Kỹ thuật cao', meters: 235 },
    ]),
    note: PARKING_FEE_NOTE,
    gateNote:
      'Sơ đồ khối trong hospitalData ghi preferredGate = gate2 cho PKO, trong khi Cổng số 2 được mô tả là lối xe máy khách hàng. Hướng dẫn gửi ô tô tạm theo phương án vào Cổng số 1 rồi theo trục nội viện ra PKO (phía sau khu B5–B9); cổng vào/ra thực tế của PKO chưa được khảo sát, cần xác minh tại chỗ.',
    source: 'so-do-benh-vien',
  },
];

function gateNameOf(gateId: GateId): string {
  return HOSPITAL_GATES[gateId].name;
}

function guideDetail(text: string): string {
  return `${text} ${VEHICLE_GUIDE_DISCLAIMER}`;
}

export const VEHICLE_GATE_GUIDES: VehicleGateGuide[] = [
  {
    mode: 'car',
    label: 'Ô tô khách',
    gateId: 'gate1',
    gateName: gateNameOf('gate1'),
    parkingBlockId: 'PKO',
    summary:
      'Vào Cổng số 1, gửi xe tại Nhà để xe ô tô (PKO) phía sau khu B5–B9 hoặc trả khách nhanh trước sảnh B3/A6 — theo sơ đồ bệnh viện, chưa có khảo sát thực địa.',
    detail: guideDetail(
      'Ô tô khách vào Cổng số 1 (cổng chính, mặt tiền Đường Cù Chính Lan). Nếu chỉ đưa đón, trả khách nhanh trước sảnh Nhà B3 hoặc Nhà A6 rồi đi tiếp, không đỗ lâu. Nếu gửi xe, theo trục nội viện ra Nhà để xe ô tô PKO ở phía sau khu B5–B9 (trục ave4, z ≈ −68); đây là bãi ô tô chung cho khách và cán bộ theo dữ liệu sơ đồ. Lưu ý: sơ đồ khối ghi cổng ưu tiên của PKO là Cổng số 2, nhưng Cổng số 2 được mô tả là lối xe máy khách hàng; hướng dẫn này tạm theo phương án ô tô vào Cổng số 1 và cần khảo sát thực địa để xác nhận. Mức phí và hình thức gửi xe theo quy định hiện hành của bệnh viện — hỏi bảo vệ tại cổng hoặc gọi 0353.919.595.',
    ),
  },
  {
    mode: 'motorbike',
    label: 'Xe máy khách',
    gateId: 'gate2',
    gateName: gateNameOf('gate2'),
    parkingBlockId: 'PKK',
    summary:
      'Vào Cổng số 2, gửi xe tại Nhà để xe máy khách hàng (PKK) ngay cạnh cổng rồi đi bộ vào khối khám — theo sơ đồ bệnh viện, chưa có khảo sát thực địa.',
    detail: guideDetail(
      'Xe máy khách vào Cổng số 2 (mặt tiền Đường Cù Chính Lan phía Tây Nam, lối xe máy khách hàng & khám bệnh). Ngay cạnh cổng là Nhà để xe máy khách hàng PKK (có mái che theo sơ đồ); gửi xe tại đây rồi đi bộ vào bệnh viện. Khoảng cách đi bộ ước tính từ PKK: Nhà thuốc TH khoảng 42 m (≈1 phút), Siêu thị ST khoảng 37 m, Nhà B3 khoảng 64 m, Nhà A1 khoảng 10 m, Nhà B6 khoảng 91 m, Nhà A2 (Khoa Khám bệnh) khoảng 126 m (≈2 phút). Mức phí và hình thức gửi xe theo quy định hiện hành của bệnh viện — hỏi bảo vệ tại cổng hoặc gọi 0353.919.595.',
    ),
  },
  {
    mode: 'emergency',
    label: 'Cấp cứu',
    gateId: 'gate1',
    gateName: gateNameOf('gate1'),
    summary:
      'Vào Cổng số 1, rẽ trái ngay sau cổng để tới Nhà B4 – Khoa Hồi sức Cấp cứu — theo sơ đồ bệnh viện, chưa có khảo sát thực địa.',
    detail: guideDetail(
      'Trường hợp cấp cứu vào Cổng số 1 (cổng chính), rẽ trái ngay sau cổng theo trục nội viện về phía Nhà B4 – Khoa Hồi sức Cấp cứu (cách cổng khoảng 65 m theo ước tính trên sơ đồ). Xe cứu thương ưu tiên tuyến này; vị trí vịnh đỗ cấp cứu trước sảnh B4 cần được khảo sát thực địa trước khi công bố. Người nhà đi xe máy có thể gửi tại PKK (Cổng số 2) rồi đi bộ tới B4, hoặc hỏi bảo vệ Cổng số 1 để được điều tiết. Cấp cứu qua Cổng số 1 phục vụ 24/7 theo dữ liệu bệnh viện.',
    ),
  },
  {
    mode: 'staff',
    label: 'Cán bộ nhân viên (CBNV)',
    gateId: 'gate1',
    gateName: gateNameOf('gate1'),
    parkingBlockId: 'PKC1',
    summary:
      'CBNV đi xe máy: Cổng số 1 → PKC1 (sau Nhà B8) hoặc Cổng số 2 → PKC2 (trục Tây Nam); gửi đúng bãi dành cho CBNV — theo sơ đồ bệnh viện, chưa có khảo sát thực địa.',
    detail: guideDetail(
      'Cán bộ nhân viên đi xe máy gửi tại 2 bãi riêng: PKC1 — Nhà để xe máy CBNV sau Nhà B8 (cụm B8 – B12 – Khoa Dược), thuận tiện từ Cổng số 1; PKC2 — Nhà để xe máy CBNV dọc trục Tây Nam (Cổng số 2 – B6 – A1), thuận tiện từ Cổng số 2. Nên chọn cổng gần khu làm việc: khu B8/B12/KD dùng Cổng số 1 → PKC1; khu A1/B6/B13 dùng Cổng số 2 → PKC2. Chưa xác minh điều kiện xác nhận CBNV khi vào bãi; hỏi bảo vệ tại cổng. Mức phí và hình thức gửi xe theo quy định hiện hành của bệnh viện — hỏi bảo vệ tại cổng hoặc gọi 0353.919.595.',
    ),
  },
  {
    mode: 'funeral',
    label: 'Tang lễ & kỹ thuật',
    gateId: 'gate_rear',
    gateName: gateNameOf('gate_rear'),
    summary:
      'Đi Cổng vành đai từ Đường Trần Hưng Đạo vào Đường vành đai phía sau tới Nhà Đại Thể (ĐT) và khu kỹ thuật — theo sơ đồ bệnh viện, chưa có khảo sát thực địa.',
    detail: guideDetail(
      'Xe tang lễ và xe hậu cần/kỹ thuật đi theo Cổng vành đai (gate_rear) từ Đường Trần Hưng Đạo vào Đường vành đai phía sau. Từ đầu vào vành đai tới Nhà Đại Thể (ĐT) khoảng 105 m theo ước tính trên sơ đồ; khu kỹ thuật (trạm bơm, khí ga – oxy, trạm điện, xử lý nước thải, xử lý chất thải y tế) nằm dọc tuyến này. Không đi qua Cổng số 1 hoặc Cổng số 2. Vị trí đỗ xe tang lễ và quy trình điều tiết tại cổng chưa được khảo sát thực địa.',
    ),
  },
];

/** Tra cứu bãi đỗ theo mã khối (PKK, PKC1, PKC2, PKO). */
export function getParkingFacility(blockId: string): ParkingFacility | undefined {
  return PARKING_FACILITIES.find((facility) => facility.blockId === blockId);
}

/**
 * Gợi ý bãi đỗ theo phương tiện di chuyển:
 * - foot → null (không cần gửi xe).
 * - driving → PKO (bãi ô tô duy nhất trong dữ liệu) cho mọi đích.
 * - bike → nếu đích chính là bãi xe máy CBNV (PKC1/PKC2) thì trả bãi đó;
 *   còn lại (khách tới A2, B3, TH, PKO, …) trả PKK — bãi xe máy khách hàng.
 */
export function getParkingForTravel(
  travelMode: 'driving' | 'bike' | 'foot',
  destinationBlockId?: string,
): ParkingFacility | null {
  if (travelMode === 'foot') return null;

  if (travelMode === 'driving') {
    return getParkingFacility('PKO') ?? null;
  }

  if (destinationBlockId === 'PKC1' || destinationBlockId === 'PKC2') {
    return getParkingFacility(destinationBlockId) ?? null;
  }

  return getParkingFacility('PKK') ?? null;
}

/** Danh sách bãi đỗ gắn với một cổng (theo gateIn/gateOut). */
export function getParkingForGate(gateId: GateId): ParkingFacility[] {
  return PARKING_FACILITIES.filter(
    (facility) => facility.gateIn === gateId || facility.gateOut === gateId,
  );
}

/** Số phút đi bộ ước tính từ bãi tới khối đích; null nếu không có trong walkTargets. */
export function getParkingWalkMinutes(facility: ParkingFacility, blockId: string): number | null {
  const target = facility.walkTargets.find((item) => item.blockId === blockId);
  return target ? target.minutes : null;
}
