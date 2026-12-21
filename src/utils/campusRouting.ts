import {
  APPROACH_ORIGINS,
  HOSPITAL_BLOCKS,
  HOSPITAL_GATES,
  type ApproachOrigin,
  type GateId,
  type HospitalBlock,
} from '../data/hospitalData';
import {
  haversineMeters,
  latLngToLocal,
  localToLatLng,
  polylineLengthMeters,
  type LatLngPoint,
  type LocalPoint,
} from './geoProjection';

export interface RoadGraphNode {
  id: string;
  x: number;
  z: number;
  label?: string;
}

export interface RouteStep {
  instruction: string;
  distanceMeters: number;
  phase: 'external' | 'gate' | 'internal';
}

export interface CombinedEntranceRoute {
  originId: string;
  originName: string;
  originLatLng: LatLngPoint;
  gateId: GateId;
  gateName: string;
  destinationBlockId: string;
  destinationBlockName: string;
  /** Real GPS polyline along external Hòa Bình roads right up to the gate curb */
  externalLatLngs: [number, number][];
  /** Real GPS polyline from the gate turn-in through internal avenues to the building door */
  internalLatLngs: [number, number][];
  /** Unified 3D polyline in local meters (external approach within 3D horizon + gate turn + internal route) */
  local3DPath: LocalPoint[];
  /** Index inside local3DPath where the vehicle crosses the gate threshold */
  gateSplitIndex: number;
  externalDistanceMeters: number;
  internalDistanceMeters: number;
  totalDistanceMeters: number;
  estimatedMinutes: number;
  steps: RouteStep[];
  usedLiveOsrm: boolean;
  travelMode: 'driving' | 'bike' | 'foot';
}

/**
 * Internal + immediate frontage road network nodes (in 3D local meters).
 * Carefully routed on wide paved avenues (never cutting through buildings or Hòn non bộ).
 */
export const ROAD_NODES: RoadGraphNode[] = [
  // === EXTERNAL STREET APPROACH & CURB TURNS ON ĐƯỜNG CÙ CHÍNH LAN ===
  // Northbound/SW-bound lane (from Cầu Hữu Nghị / Hà Nội, z = 123 — inner hospital-side lane)
  { id: 'ccl_ne_far', x: -240, z: 123, label: 'Đường Cù Chính Lan (Hướng Hà Nội)' },
  { id: 'bridge_exit', x: -136, z: 245, label: 'Cầu Hữu Nghị (Vượt Sông Đà)' },
  { id: 'triangle_ne', x: -130, z: 136, label: 'Ngã ba đảo tam giác Cầu Hữu Nghị' },
  { id: 'ccl_ne_in', x: -110, z: 123, label: 'Đường Cù Chính Lan (Làn vào bệnh viện)' },
  { id: 'ccl_g1_from_ne', x: -16, z: 123, label: 'Điểm giảm tốc rẽ phải Cổng số 1' },
  // SW-coming lane (from Cầu Hòa Bình / Trung tâm TP, z = 136 — outer lane, uses median cut!)
  { id: 'ccl_sw_far', x: 240, z: 136, label: 'Đường Cù Chính Lan (Hướng Trung tâm TP)' },
  { id: 'ccl_sw_ntp', x: 124, z: 136, label: 'Ngã ba Đường Nguyễn Tri Phương – Cù Chính Lan' },
  { id: 'ntp_south', x: 124, z: 20, label: 'Đường Nguyễn Tri Phương (Trường TC Y tế)' },
  { id: 'ccl_g2_median', x: 86, z: 135, label: 'Điểm mở dải phân cách Cổng số 2' },
  { id: 'ccl_g2_from_ne', x: 68, z: 123, label: 'Điểm giảm tốc rẽ phải Cổng số 2' },
  { id: 'ccl_g1_median', x: 6, z: 135, label: 'Điểm mở dải phân cách Cổng số 1' },
  // Curb flared turn-in aprons
  { id: 'ccl_g1_curb', x: -5, z: 116, label: 'Cửa ngõ Cổng số 1 (Đường Cù Chính Lan)' },
  { id: 'ccl_g2_curb', x: 77, z: 116, label: 'Cửa ngõ Cổng số 2 (Đường Cù Chính Lan)' },

  // Đường Trần Hưng Đạo (left / NE flank) -> Rear Ring Road
  { id: 'thd_south', x: -132, z: -135, label: 'Đường Trần Hưng Đạo (BV Y học Cổ truyền)' },
  { id: 'thd_mid', x: -126, z: -15, label: 'Đường Trần Hưng Đạo' },
  { id: 'thd_rear_entry', x: -126, z: -101, label: 'Lối rẽ Đường vành đai tang lễ' },

  // === GATE THRESHOLDS ===
  { id: 'g1_inside', x: -5, z: 96, label: 'Qua Cổng số 1 (Phòng Bảo vệ · Nhà thuốc)' },
  { id: 'hon_non_bo_s', x: -5, z: 88, label: 'Trước vòng xuyến Hòn non bộ' },
  { id: 'hon_non_bo_w', x: -14, z: 80, label: 'Vòng trái Hòn non bộ' },
  { id: 'hon_non_bo_e', x: 4, z: 80, label: 'Vòng phải Hòn non bộ' },
  { id: 'hon_non_bo', x: -5, z: 72, label: 'Sảnh chính Nhà B3 (Sau Hòn non bộ)' },
  { id: 'g2_inside', x: 77, z: 83, label: 'Qua Cổng số 2 (Khu để xe khách PKK)' },

  // === AVENUE 1 (Front interior boulevard, z = 80) ===
  { id: 'ave1_w2', x: -96, z: 80, label: 'Trục vành đai Đông Bắc (cạnh A6)' },
  { id: 'ave1_w1', x: -34, z: 80, label: 'Ngã tư A2 – B3' },
  { id: 'ave1_e1', x: 24, z: 80, label: 'Ngã tư Nhà thuốc – Siêu thị' },
  { id: 'ave1_e2', x: 56, z: 80, label: 'Trước sảnh Nhà A1' },

  // === VERTICAL SPINES IN ROW 1 ===
  { id: 'spine_w1', x: -34, z: 55, label: 'Hành lang giữa B4 (Cấp cứu) & B3' },
  { id: 'spine_w2', x: -96, z: 55, label: 'Đường biên Đông Bắc (cạnh A2/B4)' },
  { id: 'spine_e1', x: 32, z: 55, label: 'Trục giữa B3 – Căng tin – A1' },
  { id: 'spine_e2', x: 77, z: 55, label: 'Trục Cổng số 2 (cạnh A1 & PKC2)' },
  // Hành lang phía Đông Siêu thị (x = 31, z = 66): nằm ngoài ST (x max 29.75) và
  // ngoài B3/CT, dùng để từ đại lộ trước mặt tiền vòng xuống trục B3–B6 mà không
  // cắt góc Siêu thị như đoạn chéo ave1_e1 → spine_e1 trước đây.
  { id: 'corr_st_ct_top', x: 31, z: 66, label: 'Hành lang Đông Siêu thị (giữa ST & Căng tin)' },
  // Hành lang tránh Căng tin CT (footprint x 32.5–41.5, z 41–51):
  // x = 31 nằm giữa Siêu thị ST (x max 29.25) và CT (x min 32.5) — hở 1.75 m / 1.5 m;
  // z 34–45 nằm dưới CT (z min 41). Nhờ vậy trục B3 → B6 không còn xuyên mái Căng tin.
  { id: 'corr_st_ct_n', x: 31, z: 45, label: 'Hành lang giữa Siêu thị (ST) & Căng tin (CT)' },
  { id: 'corr_st_ct_s', x: 31, z: 34, label: 'Ngách sau Căng tin (CT) ra sảnh Nhà B6' },

  // === AVENUE 2 (Between Row 1 [B4/B3/A1] and Row 2 [B8/B6], z = 31) ===
  { id: 'ave2_w2', x: -96, z: 31, label: 'Ngã ba B16 – B8' },
  { id: 'ave2_w1', x: -46, z: 31, label: 'Trước sảnh Nhà B8' },
  { id: 'ave2_c', x: -5, z: 31, label: 'Dưới gầm Đường cầu B3 – B8 – B6' },
  { id: 'ave2_e1', x: 38, z: 31, label: 'Trước sảnh Nhà B6' },
  { id: 'ave2_e2', x: 77, z: 31, label: 'Trục Cổng số 2 (cạnh B6 & PKC2)' },

  // === CENTRAL PLAZA SPINE BETWEEN B8 AND B6 ===
  { id: 'plaza_mid', x: -5, z: 12, label: 'Quảng trường trung tâm giữa B8 & B6' },

  // === AVENUE 3 (Between Row 2 [B8/B6] and Row 3 [B12/KD/B7/B5/B13], z = -11) ===
  { id: 'ave3_w2', x: -96, z: -11, label: 'Ngã ba B12 – B8' },
  { id: 'ave3_w1', x: -46, z: -11, label: 'Trước Khoa Dược (KD) & PKC1' },
  { id: 'ave3_c', x: -5, z: -11, label: 'Trước sảnh Nhà B7' },
  { id: 'ave3_e1', x: 48, z: -11, label: 'Trước sảnh Khoa Ung Bướu (B5)' },
  { id: 'ave3_e2', x: 77, z: -11, label: 'Ngã tư B5 – B13' },
  // Hành lang giữa Nhà B7 (x max 21) và Khoa Ung bướu B5 (x min 30):
  // x = 25.5 cách mỗi khối 4.5 m, z −45…−15 phủ trọn chiều sâu B5 (z −38.25…−21.75)
  // nên tuyến B5/PKO đi vòng qua hông thay vì cắt ngang tòa Ung bướu.
  { id: 'corr_b7_b5_n', x: 25.5, z: -15, label: 'Hành lang giữa Nhà B7 & Khoa Ung bướu (B5)' },
  { id: 'corr_b7_b5_s', x: 25.5, z: -45, label: 'Ngách sau B5 ra Nhà để xe PKO' },

  // === AVENUE 4 (Between Row 3 [B7/B5] and Row 4 [ĐT/B9/PKO/B11], z = -49) ===
  { id: 'ave4_w2', x: -96, z: -49, label: 'Ngã ba Nhà Đại Thể (ĐT)' },
  { id: 'ave4_w1', x: -42, z: -49, label: 'Trục giữa KD – B7 – B9' },
  { id: 'ave4_c', x: -5, z: -49, label: 'Trước sảnh Nhà B9' },
  { id: 'ave4_e1', x: 48, z: -49, label: 'Trước Nhà để xe PKO' },
  { id: 'ave4_e2', x: 77, z: -49, label: 'Ngã tư B11 – XLNT – PKO' },

  // === REAR RING ROAD (Đường vành đai phục vụ tang lễ, z = -100) ===
  { id: 'ring_nw', x: -96, z: -100, label: 'Góc Đông Bắc Đường vành đai tang lễ' },
  { id: 'ring_w1', x: -56, z: -100, label: 'Đường vành đai (sau C14 & Bể nước)' },
  { id: 'ring_c', x: -5, z: -100, label: 'Đường vành đai (khu Trạm bơm · Gas · Điện)' },
  { id: 'ring_e1', x: 52, z: -100, label: 'Đường vành đai (sau PKO & XLNT)' },
  { id: 'ring_se', x: 77, z: -100, label: 'Góc Tây Nam Đường vành đai (gần B11)' },
  // Hành lang giữa Nhà để xe PKO (x max 67) và Khu xử lý chất thải XLNT (x min 74):
  // x = 70.5 hở 3.5 m mỗi bên, z −84…−56 ôm trọn XLNT (z −80…−68) để trục PKO → vành đai
  // không còn chạy xuyên nhà xử lý chất thải.
  { id: 'corr_pko_xlnt_n', x: 70.5, z: -56, label: 'Hành lang hẹp giữa PKO & Khu xử lý chất thải' },
  { id: 'corr_pko_xlnt_s', x: 70.5, z: -84, label: 'Ngách sau XLNT ra Đường vành đai' },
];

/**
 * Danh sách cạnh của mạng đường nội viện (dùng cho kiểm thử hình học:
 * không được có cạnh nào cắt xuyên footprint khối nhà).
 */
export const INTERNAL_EDGES: [string, string][] = [
  // Gate 1 threshold & Hòn non bộ loop
  ['ccl_g1_curb', 'g1_inside'],
  ['g1_inside', 'hon_non_bo_s'],
  ['hon_non_bo_s', 'hon_non_bo_w'],
  ['hon_non_bo_s', 'hon_non_bo_e'],
  ['hon_non_bo_w', 'hon_non_bo'],
  ['hon_non_bo_e', 'hon_non_bo'],
  ['hon_non_bo_w', 'ave1_w1'],
  ['hon_non_bo_e', 'ave1_e1'],

  // Gate 2 threshold
  ['ccl_g2_curb', 'g2_inside'],
  ['g2_inside', 'ave1_e2'],
  ['g2_inside', 'spine_e2'],

  // Avenue 1 horizontal
  ['ave1_w2', 'ave1_w1'],
  ['ave1_e1', 'ave1_e2'],

  // Vertical connections Row 1
  ['ave1_w2', 'spine_w2'],
  ['spine_w2', 'ave2_w2'],
  ['ave1_w1', 'spine_w1'],
  ['spine_w1', 'ave2_w1'],
  // [SỬA] Trước đây là ['ave1_e1', 'spine_e1'] — đoạn (24,80)→(32,55) cắt góc Siêu thị ST
  // (x 20.75–29.25, z 50–62, cộng lề 0.5 m là x ≤ 29.75). Đi vòng qua hành lang x = 31.
  ['ave1_e1', 'corr_st_ct_top'],
  ['corr_st_ct_top', 'spine_e1'],
  // [SỬA] Trước đây là ['spine_e1', 'ave2_e1'] — đoạn (32,55)→(38,31) cắt chéo Căng tin CT
  // (x 32.5–41.5, z 41–51). Thay bằng hành lang x = 31: spine_e1 → corr_st_ct_n (31,45)
  // → corr_st_ct_s (31,34) → ave2_e1 (38,31) chỉ men theo hông Đông CT.
  ['spine_e1', 'corr_st_ct_n'],
  ['corr_st_ct_n', 'corr_st_ct_s'],
  ['corr_st_ct_s', 'ave2_e1'],
  ['spine_e2', 'ave2_e2'],

  // Avenue 2 horizontal
  ['ave2_w2', 'ave2_w1'],
  ['ave2_w1', 'ave2_c'],
  ['ave2_c', 'ave2_e1'],
  ['ave2_e1', 'ave2_e2'],

  // Vertical connections Row 2
  ['ave2_w2', 'ave3_w2'],
  ['ave2_c', 'plaza_mid'],
  ['plaza_mid', 'ave3_c'],
  ['ave2_e2', 'ave3_e2'],

  // Avenue 3 horizontal
  ['ave3_w2', 'ave3_w1'],
  ['ave3_w1', 'ave3_c'],
  ['ave3_c', 'ave3_e1'],
  ['ave3_e1', 'ave3_e2'],

  // Vertical connections Row 3
  ['ave3_w2', 'ave4_w2'],
  ['ave3_w1', 'ave4_w1'],
  // [SỬA] Trước đây là ['ave3_e1', 'ave4_e1'] — đoạn (48,−11)→(48,−49) xuyên Khoa Ung bướu B5
  // (x 30–66, z −38.25…−21.75). Đi vòng qua hành lang x = 25.5 (giữa B7 và B5).
  ['ave3_e1', 'corr_b7_b5_n'],
  ['corr_b7_b5_n', 'corr_b7_b5_s'],
  ['corr_b7_b5_s', 'ave4_e1'],
  ['ave3_e2', 'ave4_e2'],

  // Avenue 4 horizontal
  ['ave4_w2', 'ave4_w1'],
  ['ave4_w1', 'ave4_c'],
  ['ave4_c', 'ave4_e1'],
  ['ave4_e1', 'ave4_e2'],

  // Vertical connections Row 4 -> Rear Ring Road
  ['ave4_w2', 'ring_nw'],
  // [SỬA] Trước đây là ['ave4_e2', 'ring_se'] — đoạn (77,−49)→(77,−100) xuyên Khu xử lý
  // chất thải XLNT (x 74–86, z −80…−68). Đi qua hành lang x = 70.5 thay vì cắt ngang nhà.
  ['ave4_e2', 'corr_pko_xlnt_n'],
  ['corr_pko_xlnt_n', 'corr_pko_xlnt_s'],
  ['corr_pko_xlnt_s', 'ring_se'],
  ['thd_rear_entry', 'ring_nw'],

  // Rear Ring Road horizontal
  ['ring_nw', 'ring_w1'],
  ['ring_w1', 'ring_c'],
  ['ring_c', 'ring_e1'],
  ['ring_e1', 'ring_se'],
];

const NODE_MAP = new Map<string, RoadGraphNode>(ROAD_NODES.map((n) => [n.id, n]));

const ADJACENCY = new Map<string, { to: string; cost: number }[]>();
for (const n of ROAD_NODES) {
  ADJACENCY.set(n.id, []);
}
for (const [a, b] of INTERNAL_EDGES) {
  const na = NODE_MAP.get(a);
  const nb = NODE_MAP.get(b);
  if (!na || !nb) continue;
  const cost = Math.hypot(nb.x - na.x, nb.z - na.z);
  ADJACENCY.get(a)!.push({ to: b, cost });
  ADJACENCY.get(b)!.push({ to: a, cost });
}

/**
 * Shortest-path Dijkstra on the internal hospital road network.
 */
export function findInternalRoadPath(
  startNodeId: string,
  endNodeId: string,
): RoadGraphNode[] {
  if (startNodeId === endNodeId) {
    const single = NODE_MAP.get(startNodeId);
    return single ? [single] : [];
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, string>();
  const visited = new Set<string>();

  for (const n of ROAD_NODES) dist.set(n.id, Infinity);
  dist.set(startNodeId, 0);

  while (true) {
    let u: string | null = null;
    let best = Infinity;
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < best) {
        best = d;
        u = id;
      }
    }
    if (!u || u === endNodeId) break;
    visited.add(u);

    const neighbors = ADJACENCY.get(u) ?? [];
    for (const edge of neighbors) {
      if (visited.has(edge.to)) continue;
      const alt = best + edge.cost;
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, u);
      }
    }
  }

  if (!prev.has(endNodeId)) return [];
  const path: RoadGraphNode[] = [];
  let curr: string | undefined = endNodeId;
  while (curr) {
    const node = NODE_MAP.get(curr);
    if (node) path.unshift(node);
    curr = prev.get(curr);
  }
  return path;
}

/**
 * Build the exact road-lane approach curve on the immediate streets around the hospital
 * so the 3D entrance path obeys real-world traffic lanes & median cuts on Đường Cù Chính Lan!
 */
export function buildLocalStreetApproachToGate(
  entrySide: ApproachOrigin['entrySide'],
  gateId: GateId,
): LocalPoint[] {
  const gate = HOSPITAL_GATES[gateId];

  if (gateId === 'gate_rear') {
    if (entrySide === 'se_thd') {
      return [
        { x: -130, z: -175 },
        { x: -126, z: -135 },
        { x: -124, z: -101 },
        { x: gate.x, z: gate.z },
      ];
    }
    // Coming from Cầu Hữu Nghị / Cù Chính Lan -> down Trần Hưng Đạo -> rear ring road
    return [
      { x: -134, z: 240 },
      { x: -130, z: 142 },
      { x: -124, z: 95 },
      { x: -126, z: -15 },
      { x: -126, z: -101 },
      { x: gate.x, z: gate.z },
    ];
  }

  if (gateId === 'gate1') {
    if (entrySide === 'ne_bridge') {
      // Off Cầu Hữu Nghị -> triangular island -> right-hand lane of Cù Chính Lan -> smooth right turn into Gate 1
      return [
        { x: -136, z: 255 },
        { x: -132, z: 170 },
        { x: -128, z: 132 },
        { x: -112, z: 122 },
        { x: -32, z: 122 },
        { x: -13, z: 120 },
        { x: -6, z: 114 },
        { x: gate.x, z: gate.z },
      ];
    }
    if (entrySide === 'se_thd') {
      // Up Đường Trần Hưng Đạo -> triangular island -> turn left onto Cù Chính Lan -> right into Gate 1
      return [
        { x: -130, z: -155 },
        { x: -126, z: -15 },
        { x: -124, z: 88 },
        { x: -124, z: 124 },
        { x: -108, z: 122 },
        { x: -32, z: 122 },
        { x: -13, z: 120 },
        { x: -6, z: 114 },
        { x: gate.x, z: gate.z },
      ];
    }
    if (entrySide === 'sw_ntp') {
      // Up Đường Nguyễn Tri Phương -> turn right onto Cù Chính Lan (outer lane) -> median opening at Gate 1 -> turn left in
      return [
        { x: 124, z: -10 },
        { x: 124, z: 95 },
        { x: 124, z: 135 },
        { x: 96, z: 136 },
        { x: 14, z: 136 },
        { x: 2, z: 132 },
        { x: -4, z: 121 },
        { x: gate.x, z: gate.z },
      ];
    }
    // sw_ccl: Coming from Cầu Hòa Bình along Cù Chính Lan outer lane -> median cut right in front of Gate 1 -> smooth left turn in!
    return [
      { x: 245, z: 136 },
      { x: 150, z: 136 },
      { x: 65, z: 136 },
      { x: 12, z: 136 },
      { x: 2, z: 132 },
      { x: -4, z: 121 },
      { x: gate.x, z: gate.z },
    ];
  }

  // gate2 (x = 77, z = 105)
  if (entrySide === 'ne_bridge') {
    return [
      { x: -136, z: 255 },
      { x: -132, z: 170 },
      { x: -128, z: 132 },
      { x: -112, z: 122 },
      { x: 48, z: 122 },
      { x: 69, z: 120 },
      { x: 76, z: 114 },
      { x: gate.x, z: gate.z },
    ];
  }
  if (entrySide === 'se_thd') {
    return [
      { x: -130, z: -155 },
      { x: -126, z: -15 },
      { x: -124, z: 88 },
      { x: -124, z: 124 },
      { x: -108, z: 122 },
      { x: 48, z: 122 },
      { x: 69, z: 120 },
      { x: 76, z: 114 },
      { x: gate.x, z: gate.z },
    ];
  }
  if (entrySide === 'sw_ntp') {
    return [
      { x: 124, z: -10 },
      { x: 124, z: 95 },
      { x: 124, z: 135 },
      { x: 96, z: 136 },
      { x: 84, z: 132 },
      { x: 78, z: 121 },
      { x: gate.x, z: gate.z },
    ];
  }
  // sw_ccl -> Gate 2 via median opening at Gate 2
  return [
    { x: 245, z: 136 },
    { x: 150, z: 136 },
    { x: 95, z: 136 },
    { x: 84, z: 132 },
    { x: 78, z: 121 },
    { x: gate.x, z: gate.z },
  ];
}

/**
 * Determine the best entry side on the 3D perimeter for any arbitrary WGS84 origin clicked on the real map.
 */
export function inferEntrySideFromLatLng(origin: LatLngPoint): ApproachOrigin['entrySide'] {
  const local = latLngToLocal(origin.lat, origin.lng);
  if (local.x < -60 && local.z > 60) return 'ne_bridge';
  if (local.x < -40 && local.z <= 60) return 'se_thd';
  if (local.x > 65 && local.z < 95) return 'sw_ntp';
  return 'sw_ccl';
}

/** Tổng chiều dài polyline (m) của một chuỗi node đường nội bộ. */
function measureNodePathMeters(path: RoadGraphNode[]): number {
  let meters = 0;
  for (let i = 1; i < path.length; i++) {
    meters += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
  }
  return meters;
}

/**
 * Resolve which gate should be used when mode is 'auto'.
 *
 * Ma trận chọn cổng theo phương tiện:
 * - driving: Cổng số 1 (lối ô tô & cấp cứu), riêng khối có preferredGate 'gate_rear'
 *   (Nhà Đại Thể, khu kỹ thuật phía sau) giữ Cổng vành đai.
 * - bike: Cổng số 2 khi khối vốn ưu tiên Cổng số 2 (khối Tây Nam: B5, B13, PKO, PKK…),
 *   còn lại Cổng số 1.
 * - foot: chọn cổng có tuyến nội viện NGẮN NHẤT tới sảnh khối (đo bằng tổng polyline của
 *   findInternalRoadPath); hoà nhau thì ưu tiên Cổng số 1.
 *
 * Khi người dùng đã chọn cổng cụ thể thì luôn giữ nguyên cổng đó.
 */
export function resolveGateForBlock(
  block: HospitalBlock,
  requestedGate: GateId | 'auto',
  travelMode: 'driving' | 'bike' | 'foot' = 'driving',
): GateId {
  if (requestedGate !== 'auto') return requestedGate;

  if (travelMode === 'driving') {
    return block.preferredGate === 'gate_rear' ? 'gate_rear' : 'gate1';
  }

  if (travelMode === 'bike') {
    return block.preferredGate === 'gate2' ? 'gate2' : 'gate1';
  }

  // foot: so sánh chiều dài tuyến nội viện thực tế từ cửa ngõ từng cổng tới sảnh khối.
  let bestGate: GateId = 'gate1';
  let bestMeters = Number.POSITIVE_INFINITY;
  for (const gateId of ['gate1', 'gate2', 'gate_rear'] as const) {
    const path = findInternalRoadPath(HOSPITAL_GATES[gateId].streetNodeId, block.dropOff.nodeId);
    if (path.length === 0) continue;
    const meters = measureNodePathMeters(path);
    // Dùng '<' để khi hoà nhau Cổng số 1 (xét trước) luôn được giữ.
    if (meters < bestMeters) {
      bestMeters = meters;
      bestGate = gateId;
    }
  }
  return bestGate;
}

/**
 * Build a complete, deterministic map-to-3D entrance route synchronously (works offline and instantaneously).
 * Can optionally be enriched with live OSRM road geometry via `enrichRouteWithOsrm`.
 */
export function buildCombinedEntranceRoute(params: {
  origin: {
    id: string;
    name: string;
    lat: number;
    lng: number;
    entrySide?: ApproachOrigin['entrySide'];
    streetWaypoints?: [number, number][];
  };
  destinationBlockId: string;
  gateSelection: GateId | 'auto';
  osrmExternalLatLngs?: [number, number][];
  travelMode?: 'driving' | 'bike' | 'foot';
}): CombinedEntranceRoute {
  const travelMode = params.travelMode ?? 'driving';
  const block =
    HOSPITAL_BLOCKS.find((b) => b.id === params.destinationBlockId) ??
    HOSPITAL_BLOCKS.find((b) => b.id === 'B3')!;
  // Truyền travelMode xuống để chọn cổng đúng theo phương tiện (auto → cổng phù hợp).
  const gateId = resolveGateForBlock(block, params.gateSelection, travelMode);
  const gate = HOSPITAL_GATES[gateId];

  const entrySide =
    params.origin.entrySide ??
    inferEntrySideFromLatLng({ lat: params.origin.lat, lng: params.origin.lng });

  // 1. Internal hospital road path via Dijkstra from gate curb -> block drop-off node -> block front door
  const internalNodes = findInternalRoadPath(gate.streetNodeId, block.dropOff.nodeId);
  const internalLocal: LocalPoint[] = internalNodes.map((n) => ({ x: n.x, z: n.z }));
  const lastNode = internalLocal[internalLocal.length - 1];
  if (
    !lastNode ||
    Math.hypot(block.dropOff.x - lastNode.x, block.dropOff.z - lastNode.z) > 1.5
  ) {
    internalLocal.push({ x: block.dropOff.x, z: block.dropOff.z });
  }

  // 2. Local 3D external approach along real-world surrounding streets right into the gate curb.
  // Always uses exact traffic-lane & median-cut geometry inside the 3D corridor so the ribbon
  // turns smoothly into Cổng số 1 / Cổng số 2 without OSM dual-carriageway U-turn overshoot!
  const localApproachToGate = buildLocalStreetApproachToGate(entrySide, gateId);
  const externalLocalFor3D = localApproachToGate;

  // Stitch external 3D approach + internal 3D path (avoid duplicating gate curb point)
  const internalAfterCurb = internalLocal.slice(1);
  const local3DPath: LocalPoint[] = [...externalLocalFor3D, ...internalAfterCurb];
  const gateSplitIndex = externalLocalFor3D.length - 1;

  // 3. WGS84 polylines for the Leaflet real GIS map
  const internalLatLngs: [number, number][] = internalLocal.map((p) => {
    const ll = localToLatLng(p.x, p.z);
    return [ll.lat, ll.lng];
  });

  const gateCurbLatLng = localToLatLng(
    NODE_MAP.get(gate.streetNodeId)!.x,
    NODE_MAP.get(gate.streetNodeId)!.z,
  );

  let externalLatLngs: [number, number][];
  let usedLiveOsrm = false;

  if (params.osrmExternalLatLngs && params.osrmExternalLatLngs.length >= 2) {
    externalLatLngs = [
      ...params.osrmExternalLatLngs,
      [gateCurbLatLng.lat, gateCurbLatLng.lng],
    ];
    usedLiveOsrm = true;
  } else if (params.origin.streetWaypoints && params.origin.streetWaypoints.length >= 2) {
    const turnPointsLatLng: [number, number][] = localApproachToGate
      .slice(-4)
      .map((p) => {
        const ll = localToLatLng(p.x, p.z);
        return [ll.lat, ll.lng];
      });
    externalLatLngs = [...params.origin.streetWaypoints, ...turnPointsLatLng];
  } else {
    externalLatLngs = [
      [params.origin.lat, params.origin.lng],
      ...localApproachToGate.map((p): [number, number] => {
        const ll = localToLatLng(p.x, p.z);
        return [ll.lat, ll.lng];
      }),
    ];
  }

  // 4. Distances & ETA
  let externalDistanceMeters = 0;
  for (let i = 1; i < externalLatLngs.length; i++) {
    externalDistanceMeters += haversineMeters(
      { lat: externalLatLngs[i - 1][0], lng: externalLatLngs[i - 1][1] },
      { lat: externalLatLngs[i][0], lng: externalLatLngs[i][1] },
    );
  }
  const internalDistanceMeters = Math.round(polylineLengthMeters(internalLocal));
  externalDistanceMeters = Math.round(externalDistanceMeters);
  const totalDistanceMeters = externalDistanceMeters + internalDistanceMeters;
  // Mode-accurate realistic urban speeds (driving ~30 km/h, bike/scooter ~24 km/h, foot ~4.8 km/h)
  const extMetersPerMin =
    travelMode === 'foot' ? 80 : travelMode === 'bike' ? 380 : 480;
  const intMetersPerMin =
    travelMode === 'foot' ? 75 : travelMode === 'bike' ? 160 : 180;
  const estimatedMinutes = Math.max(
    1,
    Math.ceil(externalDistanceMeters / extMetersPerMin + internalDistanceMeters / intMetersPerMin),
  );

  // 5. Crisp Vietnamese turn-by-turn entrance steps
  // Phân bổ khoảng cách theo hành trình thực tế: ra tới cổng (external) → qua cổng (gate)
  // → nội viện (internal). Bước 'gate' lấy đúng độ dài cửa ngõ (node ngoài → node trong viện)
  // thay vì hard-code 22 m, bước nội viện cuối nhận toàn bộ phần còn lại, nhờ vậy
  // tổng distanceMeters của các bước luôn khớp tuyệt đối totalDistanceMeters.
  const gateApronMeters = (() => {
    if (internalLocal.length < 2) return Math.min(22, internalDistanceMeters);
    const firstLeg = Math.hypot(
      internalLocal[1].x - internalLocal[0].x,
      internalLocal[1].z - internalLocal[0].z,
    );
    return Math.min(internalDistanceMeters, Math.max(0, Math.round(firstLeg)));
  })();
  const internalRemainderMeters = Math.max(0, internalDistanceMeters - gateApronMeters);

  const steps: RouteStep[] = [];
  const isRearGate = gateId === 'gate_rear';
  // Cổng vành đai nằm phía sau, chỉ vào được từ Đường Trần Hưng Đạo → Đường vành đai.
  // Với mọi hướng tới KHÔNG phải 'se_thd' (đã ở sẵn Trần Hưng Đạo) phải hướng dẫn đi vòng
  // qua Đường Trần Hưng Đạo / An Dương Vương, không chỉ nói Cù Chính Lan hay đảo tam giác.
  const rearGateDetourHint =
    'vòng qua Đường Trần Hưng Đạo – An Dương Vương để vào Đường vành đai phía sau bệnh viện (bỏ qua Cổng số 1 và Cổng số 2)';

  if (isRearGate && entrySide !== 'se_thd') {
    const fromBridge = entrySide === 'ne_bridge';
    const fromNtp = entrySide === 'sw_ntp';
    steps.push({
      instruction: fromBridge
        ? `Xuất phát từ ${params.origin.name}, qua Cầu Hữu Nghị – đảo tam giác, đi dọc Đường Cù Chính Lan rồi ${rearGateDetourHint}`
        : fromNtp
          ? `Từ Đường Nguyễn Tri Phương rẽ ra Đường Cù Chính Lan, rồi ${rearGateDetourHint}`
          : `Đi dọc Đường Cù Chính Lan qua mặt tiền bệnh viện rồi ${rearGateDetourHint}`,
      distanceMeters: externalDistanceMeters,
      phase: 'external',
    });
  } else {
    if (entrySide === 'ne_bridge') {
      steps.push({
        instruction: `Xuất phát từ ${params.origin.name}, đi qua Cầu Hữu Nghị và đảo tam giác nhập làn Đường Cù Chính Lan`,
        distanceMeters: externalDistanceMeters,
        phase: 'external',
      });
    } else if (entrySide === 'se_thd') {
      steps.push({
        instruction: isRearGate
          ? `Đi dọc Đường Trần Hưng Đạo, rẽ trực tiếp vào Đường vành đai phục vụ tang lễ`
          : `Đi dọc Đường Trần Hưng Đạo lên đảo tam giác, rẽ trái vào Đường Cù Chính Lan`,
        distanceMeters: externalDistanceMeters,
        phase: 'external',
      });
    } else if (entrySide === 'sw_ntp') {
      steps.push({
        instruction: `Từ Đường Nguyễn Tri Phương rẽ phải ra Đường Cù Chính Lan, qua điểm mở dải phân cách`,
        distanceMeters: externalDistanceMeters,
        phase: 'external',
      });
    } else {
      steps.push({
        instruction: `Đi dọc Đường Cù Chính Lan hướng Đông Bắc, qua điểm mở dải phân cách trước mặt tiền bệnh viện`,
        distanceMeters: externalDistanceMeters,
        phase: 'external',
      });
    }
  }

  steps.push({
    instruction: isRearGate
      ? 'Rẽ vào Cổng Đường vành đai phía sau từ Đường Trần Hưng Đạo (khu Nhà Đại Thể & kỹ thuật), không chạy tiếp ra mặt tiền'
      : gateId === 'gate1'
        ? entrySide === 'ne_bridge' || entrySide === 'se_thd'
          ? 'Rẽ phải chuẩn làn vào Cổng số 1 (Lối ô tô & Cấp cứu), đi thẳng tới vòng xuyến Hòn non bộ'
          : 'Rẽ trái qua điểm mở dải phân cách vào Cổng số 1 (Lối ô tô & Cấp cứu), tiến vào Hòn non bộ'
        : 'Chuyển làn rẽ vào Cổng số 2 (Lối xe máy khách hàng, cạnh nhà gửi xe PKK)',
    distanceMeters: gateApronMeters,
    phase: 'gate',
  });

  // Add key internal landmark hops (bước nội viện cuối nhận phần còn lại của quãng trong viện)
  const landmarkHops = internalNodes
    .slice(2)
    .filter((n) => n.label)
    .slice(0, 3);
  if (internalRemainderMeters > 0) {
    steps.push({
      instruction:
        landmarkHops.length > 0
          ? `Theo đường nội bộ qua ${landmarkHops.map((h) => h.label).join(' → ')}`
          : `Theo đường nội bộ từ cổng vào tới sảnh ${block.code}, đi theo biển chỉ dẫn của bệnh viện`,
      distanceMeters: internalRemainderMeters,
      phase: 'internal',
    });
  }

  steps.push({
    instruction: `Đến sảnh đón ${block.code} · ${block.name}`,
    distanceMeters: 0,
    phase: 'internal',
  });

  return {
    originId: params.origin.id,
    originName: params.origin.name,
    originLatLng: { lat: params.origin.lat, lng: params.origin.lng },
    gateId,
    gateName: gate.name,
    destinationBlockId: block.id,
    destinationBlockName: block.name,
    externalLatLngs,
    internalLatLngs,
    local3DPath,
    gateSplitIndex,
    externalDistanceMeters,
    internalDistanceMeters,
    totalDistanceMeters,
    estimatedMinutes,
    steps,
    usedLiveOsrm,
    travelMode,
  };
}

/**
 * Fetch real street geometry from public OSRM for driving, bike/motorbike, or walking
 * (100% free, zero API keys, short timeout & safe fallback to null).
 */
export async function fetchOsrmStreetPolyline(
  origin: LatLngPoint,
  gateId: GateId,
  travelMode: 'driving' | 'bike' | 'foot' = 'driving',
): Promise<[number, number][] | null> {
  const gate = HOSPITAL_GATES[gateId];
  const curbNode = NODE_MAP.get(gate.streetNodeId);
  if (!curbNode) return null;
  const dest = localToLatLng(curbNode.x, curbNode.z);

  const profile =
    travelMode === 'foot' ? 'foot' : travelMode === 'bike' ? 'bike' : 'driving';
  const url = `https://router.project-osrm.org/route/v1/${profile}/${origin.lng.toFixed(6)},${origin.lat.toFixed(6)};${dest.lng.toFixed(6)},${dest.lat.toFixed(6)}?overview=full&geometries=geojson`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    const coords: [number, number][] | undefined =
      data?.routes?.[0]?.geometry?.coordinates;
    if (!coords || coords.length < 2) return null;
    // OSRM returns [lng, lat] -> convert to [lat, lng]
    return coords.map(([lng, lat]) => [lat, lng]);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export function getOriginById(id: string): ApproachOrigin {
  return APPROACH_ORIGINS.find((o) => o.id === id) ?? APPROACH_ORIGINS[0];
}
