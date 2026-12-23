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
  /**
   * Gợi ý gửi xe thực tế theo phương tiện & đích đến (PKK/PKC1/PKC2/PKO), luôn được điền
   * cho mọi tuyến. Xe máy khách gửi tại PKK ngay bên phải Cổng số 2; ô tô gửi tại PKO phía sau
   * khu B5–B9 theo trục Đông hoặc trả khách nhanh trước sảnh; nếu đích chính là bãi xe thì
   * hướng dẫn vào thẳng bãi phù hợp.
   */
  parkingGuidance?: string;
}

/**
 * Mạng đường nội viện + các điểm tiếp giáp cổng trên mặt tiền (toạ độ local, mét).
 * Các tuyến được dẫn trên trục đường rộng, không cắt qua footprint khối nhà hay Hòn non bộ.
 *
 * Lưu ý giao thông thực tế: Đường Cù Chính Lan là đường hai chiều, một mặt đường liền,
 * xe đi bên phải theo luật Việt Nam (OSM: highway=secondary, surface=asphalt, lit=yes;
 * không có tag lanes/oneway/dual_carriageway). Các tuyến tiếp cận ngoài viện được dựng
 * trong `buildLocalStreetApproachToGate` theo đúng chiều rẽ thực tế.
 */
export const ROAD_NODES: RoadGraphNode[] = [
  // === ĐIỂM TIẾP GIÁP CỔNG (mặt tiền Đường Cù Chính Lan / đường vành đai phía sau) ===
  // Cổng 1 (x = -5) và Cổng 2 (x = 77) cách nhau 82 m trên cùng mặt tiền Cù Chính Lan.
  // Đường vào hai cổng là hai cung rẽ liên tục từ phần đường bên phải, xem
  // `buildLocalStreetApproachToGate`; đường Cù Chính Lan chỉ có một mặt đường cho cả hai chiều.
  { id: 'ccl_g1_curb', x: -5, z: 116, label: 'Cửa ngõ Cổng số 1 (mặt tiền Đường Cù Chính Lan)' },
  { id: 'ccl_g2_curb', x: 77, z: 116, label: 'Cửa ngõ Cổng số 2 (mặt tiền Đường Cù Chính Lan)' },
  // Lối vào Đường vành đai phía sau từ Đường Trần Hưng Đạo – Đường An Dương Vương.
  { id: 'thd_rear_entry', x: -126, z: -101, label: 'Lối rẽ Đường vành đai tang lễ' },

  // === GATE THRESHOLDS ===
  { id: 'g1_inside', x: -5, z: 96, label: 'Qua Cổng số 1 (Phòng Bảo vệ · Nhà thuốc)' },
  { id: 'hon_non_bo_s', x: -5, z: 88, label: 'Trước vòng xuyến Hòn non bộ' },
  { id: 'hon_non_bo_w', x: -14, z: 80, label: 'Vòng trái Hòn non bộ' },
  { id: 'hon_non_bo_e', x: 4, z: 80, label: 'Vòng phải Hòn non bộ' },
  { id: 'hon_non_bo', x: -5, z: 72, label: 'Sảnh chính Nhà B3 (Sau Hòn non bộ)' },
  // Intermediate points keep the route clear of the 6 m radius basin.
  { id: 'hon_non_bo_sw', x: -11.36, z: 85.66, label: 'Vòng xuyến B3' },
  { id: 'hon_non_bo_se', x: 1.36, z: 85.66, label: 'Vòng xuyến B3' },
  { id: 'hon_non_bo_nw', x: -11.36, z: 74.34, label: 'Vòng xuyến B3' },
  { id: 'hon_non_bo_ne', x: 1.36, z: 74.34, label: 'Vòng xuyến B3' },
  { id: 'g2_inside', x: 77, z: 83, label: 'Qua Cổng số 2 (Khu để xe khách PKK)' },

  // === AVENUE 1 (Front interior boulevard, z = 80) ===
  { id: 'ave1_w2', x: -89, z: 85.56, label: 'Trục vành đai Đông Bắc (cạnh A6)' },
  { id: 'ave1_w1', x: -34, z: 81.6, label: 'Ngã tư A2 – B3' },
  { id: 'ave1_e1', x: 24, z: 81.1, label: 'Ngã tư Nhà thuốc – Siêu thị' },
  { id: 'ave1_e2', x: 56, z: 82.3, label: 'Trước sảnh Nhà A1' },

  // === VERTICAL SPINES IN ROW 1 ===
  { id: 'spine_w1', x: -33.7, z: 45, label: 'Hành lang giữa B4 (Cấp cứu) & B3' },
  { id: 'spine_w2', x: -89.3, z: 55, label: 'Đường biên Đông Bắc (cạnh A2/B4)' },
  { id: 'spine_e1', x: 32, z: 55, label: 'Trục giữa B3 – Căng tin – A1' },
  { id: 'spine_e2', x: 75.24, z: 55, label: 'Trục Cổng số 2 (cạnh A1 & PKC2)' },
  // Hành lang phía Đông Siêu thị (x = 31, z = 66): nằm ngoài ST (x max 29.75) và
  // ngoài B3/CT, dùng để từ đại lộ trước mặt tiền vòng xuống trục B3–B6 mà không
  // cắt góc Siêu thị như đoạn chéo ave1_e1 → spine_e1 trước đây.
  { id: 'corr_st_ct_top', x: 31, z: 66, label: 'Hành lang Đông Siêu thị (giữa ST & Căng tin)' },
  { id: 'corr_st_ct_n', x: 31, z: 45, label: 'Hành lang giữa Siêu thị (ST) & Căng tin (CT)' },
  { id: 'corr_st_ct_s', x: 30.5, z: 25, label: 'Ngách sau Căng tin (CT) ra sảnh Nhà B6' },

  // === AVENUE 2 (Between Row 1 [B4/B3/A1] and Row 2 [B8/B6]) ===
  { id: 'ave2_w2', x: -92, z: 23.5, label: 'Ngã ba B15 – B8' },
  { id: 'mri_turn', x: -72.2, z: 20.16, label: 'Lối lên dốc MRI nhà 15' },
  { id: 'b15_aisle', x: -60.6, z: 19.3, label: 'Dãy xe đối diện B8' },
  { id: 'ave2_w1', x: -47.5, z: 19.9, label: 'Trước sảnh Nhà B8' },
  { id: 'ave2_c', x: -5, z: 18.9, label: 'Hành lang tầng trệt B3 – B8 – B6' },
  { id: 'ave2_e1', x: 38, z: 17.98, label: 'Trước sảnh Nhà B6' },
  { id: 'ave2_e2', x: 75.22, z: 16.95, label: 'Trục Cổng số 2 (cạnh B6 & PKC2)' },

  // === CENTRAL PLAZA SPINE BETWEEN B8 AND B6 ===
  { id: 'plaza_mid', x: -5, z: 1.2, label: 'Quảng trường trung tâm giữa B8 & B6' },

  // === AVENUE 3 (Between Row 2 [B8/B6] and Row 3 [B18/KD/B7/B5/B13]) ===
  { id: 'b8_west', x: -81.5, z: 22.7, label: 'Đầu nhà B8' },
  { id: 'b8_bend', x: -81.4, z: -4.3, label: 'Khúc cua trước sảnh B8' },
  { id: 'b8_entry', x: -81.9, z: 3.1, label: 'Sảnh bên B8' },
  { id: 'b8_turn', x: -81.35, z: -10.8, label: 'Lối sang PKC1' },
  { id: 'b18_front', x: -73.6, z: -27, label: 'Trước nhà B18' },
  { id: 'b18_end', x: -74.65, z: -44.85, label: 'Cuối nhà B18' },
  { id: 'ave3_w2', x: -92, z: -11, label: 'Ngã ba B18 – B8' },
  { id: 'b18_turn', x: -72.65, z: -10.7, label: 'Lối bên hông B18' },
  { id: 'ave3_w1', x: -37, z: -11, label: 'Trước Khoa Dược (KD)' },
  { id: 'ave3_c', x: -5, z: -13.7, label: 'Trước sảnh Nhà B7' },
  { id: 'ave3_e1', x: 50, z: -16, label: 'Trước sảnh Khoa Ung Bướu (B5)' },
  { id: 'ave3_e2', x: 75.19, z: -15, label: 'Ngã tư B5 – B13' },
  { id: 'corr_b7_b5_n', x: 29.6, z: -16, label: 'Hành lang giữa Nhà B7 & Khoa Ung bướu (B5)' },
  { id: 'corr_b7_b5_s', x: 29.6, z: -43.2, label: 'Ngách sau B5 ra Nhà để xe PKO' },

  // === AVENUE 4 (Between Row 3 [B7/B5] and Row 4 [ĐT/B9/PKO/B11]) ===
  { id: 'ave4_w2', x: -90.2, z: -44.6, label: 'Ngã ba Nhà Đại Thể (ĐT)' },
  { id: 'ave4_w1', x: -37.5, z: -45.35, label: 'Trục giữa KD – B7 – B9' },
  { id: 'ave4_c', x: -5, z: -45.82, label: 'Trước sảnh Nhà B9' },
  { id: 'ave4_e1', x: 48, z: -46.59, label: 'Trước Nhà để xe PKO' },
  { id: 'ave4_e2', x: 73, z: -46.9, label: 'Ngã tư B12 – XLNT – PKO' },

  // 153356 01:27–03:49: around the rear of B9 and the utility court.
  { id: 'b9_west_turn', x: -56.9, z: -45.1, label: 'Lối về Nhà Đại Thể' },
  { id: 'b9_west', x: -56.96, z: -63.9, label: 'Dãy xe phía C14' },
  { id: 'b9_c14', x: -57.18, z: -77.18, label: 'Ngã rẽ nhà C14' },
  { id: 'c14_door', x: -61.9, z: -77.04, label: 'Trước hiên C14' },
  { id: 'b9_tank', x: -41.85, z: -78.7, label: 'Lối qua khu bể nước' },
  { id: 'b9_pump', x: -22.4, z: -77.52, label: 'Sau B9, cạnh trạm bơm' },
  { id: 'b9_power', x: 5.2, z: -77.93, label: 'Sau B9, cạnh trạm điện' },
  { id: 'b9_east', x: 26.95, z: -78.12, label: 'Góc sau B9' },
  { id: 'b9_shelter', x: 26.85, z: -55.19, label: 'Lối cạnh bãi ô tô' },
  { id: 'b9_east_turn', x: 26.9, z: -46.28, label: 'Ngã ba B9 – B5' },

  // === REAR RING ROAD (Đường vành đai phục vụ tang lễ, z = -100) ===
  { id: 'ring_nw', x: -90.3, z: -100, label: 'Góc Đông Bắc Đường vành đai tang lễ' },
  { id: 'ring_w1', x: -56, z: -100, label: 'Đường vành đai (sau C14 & Bể nước)' },
  { id: 'ring_c', x: -5, z: -100, label: 'Đường vành đai (khu Trạm bơm · Gas · Điện)' },
  { id: 'ring_e1', x: 52, z: -100, label: 'Đường vành đai (sau PKO & XLNT)' },
  { id: 'ring_se', x: 77, z: -100, label: 'Góc Tây Nam Đường vành đai (gần B11)' },
  // Hành lang giữa Nhà để xe PKO (x max 67) và Khu xử lý chất thải XLNT (x min 74):
  // x = 70.5 hở 3.5 m mỗi bên, z −84…−56 ôm trọn XLNT (z −80…−68) để trục PKO → vành đai
  // không còn chạy xuyên nhà xử lý chất thải.
  { id: 'corr_pko_xlnt_n', x: 70.5, z: -61, label: 'Hành lang hẹp giữa PKO & Khu xử lý chất thải' },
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
  ['hon_non_bo_s', 'hon_non_bo_sw'],
  ['hon_non_bo_sw', 'hon_non_bo_w'],
  ['hon_non_bo_s', 'hon_non_bo_se'],
  ['hon_non_bo_se', 'hon_non_bo_e'],
  ['hon_non_bo_w', 'hon_non_bo_nw'],
  ['hon_non_bo_nw', 'hon_non_bo'],
  ['hon_non_bo_e', 'hon_non_bo_ne'],
  ['hon_non_bo_ne', 'hon_non_bo'],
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
  ['spine_e1', 'corr_st_ct_n'],
  ['corr_st_ct_n', 'corr_st_ct_s'],
  ['corr_st_ct_s', 'ave2_e1'],
  ['spine_e2', 'ave2_e2'],

  // Avenue 2 horizontal
  ['ave2_w2', 'b8_west'],
  ['b8_west', 'mri_turn'],
  ['mri_turn', 'b15_aisle'],
  ['b15_aisle', 'ave2_w1'],
  ['ave2_w1', 'ave2_c'],
  ['ave2_c', 'ave2_e1'],
  ['ave2_e1', 'ave2_e2'],

  // Vertical connections Row 2
  ['ave2_w2', 'ave3_w2'],
  ['ave2_c', 'plaza_mid'],
  ['plaza_mid', 'ave3_c'],
  ['ave2_e2', 'ave3_e2'],

  // Avenue 3 horizontal
  ['ave3_w2', 'b8_turn'],
  ['b8_turn', 'b18_turn'],
  ['b8_west', 'b8_entry'],
  ['b8_entry', 'b8_bend'],
  ['b8_bend', 'b8_turn'],
  ['b8_bend', 'b18_turn'],
  ['b18_turn', 'b18_front'],
  ['b18_front', 'b18_end'],
  ['b18_turn', 'ave3_w1'],
  ['ave3_w1', 'ave3_c'],
  ['ave3_c', 'ave3_e1'],
  ['ave3_e1', 'ave3_e2'],

  // Vertical connections Row 3
  ['ave3_w2', 'ave4_w2'],
  ['ave3_w1', 'ave4_w1'],
  // [SỬA] Trước đây là ['ave3_e1', 'ave4_e1'] — đoạn (48,−11)→(48,−49) xuyên Khoa Ung bướu B5
  // (x 30–66, z −38.25…−21.75). Đi vòng qua hành lang x = 29.6 (giữa B7 và B5).
  ['ave3_e1', 'corr_b7_b5_n'],
  ['corr_b7_b5_n', 'corr_b7_b5_s'],
  ['corr_b7_b5_s', 'ave4_e1'],
  ['ave3_e2', 'ave4_e2'],

  // Avenue 4 horizontal
  ['ave4_w2', 'b18_end'],
  ['b18_end', 'b9_west_turn'],
  ['b9_west_turn', 'ave4_w1'],
  ['b9_west_turn', 'b9_west'],
  ['b9_west', 'b9_c14'],
  ['b9_c14', 'c14_door'],
  ['b9_c14', 'b9_tank'],
  ['b9_tank', 'b9_pump'],
  ['b9_pump', 'b9_power'],
  ['b9_power', 'b9_east'],
  ['b9_east', 'b9_shelter'],
  ['b9_shelter', 'b9_east_turn'],
  ['ave4_w1', 'ave4_c'],
  ['ave4_c', 'b9_east_turn'],
  ['b9_east_turn', 'ave4_e1'],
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

/* ============================================================================
 * HÌNH HỌC TIẾP CẬN NGOÀI VIỆN – ĐƯỜNG CÙ CHÍNH LAN HAI CHIỀU, XE ĐI BÊN PHẢI
 * ----------------------------------------------------------------------------
 * Toạ độ local: +X = Tây Nam (về trung tâm TP / Cầu Hòa Bình), −X = Đông Bắc
 * (về Cầu Hữu Nghị / Hà Nội), −Z = Đông Nam (vào khuôn viên), +Z = Tây Bắc (bờ sông).
 * Tim Đường Cù Chính Lan (OSM way 223145401) chạy z ≈ 120,2 tại x = −151 → 128,6 tại x = 126.
 *
 * Đường hai chiều, một mặt đường liền, không có vạch kẻ chia chiều; xe đi bên phải theo
 * luật Việt Nam:
 *  - Xe đi hướng Tây Nam (+X, từ Cầu Hữu Nghị/QL6 về trung tâm TP): đi phần đường bên phải
 *    phía bờ sông (z ≈ tim đường + 3 m). Bệnh viện nằm BÊN TRÁI → vào cổng bằng cách giảm tốc,
 *    bật xi nhan trái, nhường xe đi ngược chiều rồi rẽ trái qua làn đường đối diện.
 *  - Xe đi hướng Đông Bắc (−X, từ Cầu Hòa Bình/trung tâm TP đi Hà Nội): đi phần đường bên phải
 *    sát phía bệnh viện (z ≈ tim đường − 3 m). Bệnh viện nằm BÊN PHẢI → rẽ phải vào cổng.
 *  - Từ Nguyễn Tri Phương: rẽ phải ra Cù Chính Lan hướng Hà Nội rồi rẽ phải vào cổng.
 *  - Từ Trần Hưng Đạo: rẽ trái ra Cù Chính Lan hướng trung tâm (bệnh viện bên trái) rồi
 *    rẽ trái qua làn đường đối diện vào cổng.
 *  - Cổng vành đai: đi theo Đường Trần Hưng Đạo → Đường An Dương Vương → Đường vành đai phía sau.
 * Các cung rẽ là cung tròn bán kính 5–17,5 m nối tiếp phần đường đang đi, không có đoạn
 * vòng ngược chiều hay điểm quay đầu giả tạo.
 * ========================================================================== */

/** Phần đường bên phải cho xe đi hướng Tây Nam (+X) – phía bờ sông, từ nút giao phía Tây về trước Cổng 1. */
const CCL_RIVER_SIDE_SEGMENT: LocalPoint[] = [
  { x: -140.0, z: 123.2 },
  { x: -135.0, z: 123.15 },
  { x: -115.3, z: 122.95 },
  { x: -80.0, z: 122.7 },
  { x: -60.0, z: 122.55 },
  { x: -37.1, z: 122.45 },
  { x: -25.0, z: 122.9 },
  { x: -18.0, z: 123.4 },
  { x: -13.0, z: 124.0 },
];

/** Cung rẽ trái qua làn đường đối diện vào Cổng số 1 (r = 8 m, tâm (−13; 116)) từ phần đường phía bờ sông. */
const CCL_RIVER_TURN_TO_GATE1: LocalPoint[] = [
  { x: -10.93, z: 123.73 },
  { x: -9.0, z: 122.93 },
  { x: -7.34, z: 121.66 },
  { x: -6.07, z: 120.0 },
  { x: -5.39, z: 118.47 },
  { x: -5.08, z: 117.11 },
  { x: -5.0, z: 116.0 },
  { x: -5.0, z: 105.0 },
];

/** Tiếp tục trên phần đường phía bờ sông rồi rẽ trái vào Cổng số 2 (r = 10,5 m, tâm (66,5; 117,5)). */
const CCL_RIVER_TO_GATE2: LocalPoint[] = [
  { x: 0.0, z: 124.1 },
  { x: 10.0, z: 124.6 },
  { x: 19.1, z: 125.1 },
  { x: 35.0, z: 126.0 },
  { x: 48.0, z: 126.8 },
  { x: 56.0, z: 127.35 },
  { x: 62.0, z: 127.75 },
  { x: 66.5, z: 128.0 },
  { x: 68.32, z: 127.84 },
  { x: 70.94, z: 127.02 },
  { x: 73.25, z: 125.54 },
  { x: 75.1, z: 123.52 },
  { x: 76.37, z: 121.09 },
  { x: 76.9, z: 118.96 },
  { x: 77.0, z: 117.5 },
  { x: 77.0, z: 116.0 },
  { x: 77.0, z: 105.0 },
];

/** Từ Cầu Hữu Nghị đi xuống, rẽ phải tại nút giao có đèn vào Cù Chính Lan hướng trung tâm (r = 6 m, tâm (−144,5; 129,5)). */
const BRIDGE_TO_CCL_RIVER_SIDE: LocalPoint[] = [
  { x: -146.0, z: 255.0 },
  { x: -147.0, z: 205.0 },
  { x: -148.8, z: 170.0 },
  { x: -150.2, z: 145.0 },
  { x: -150.5, z: 129.5 },
  { x: -150.14, z: 127.45 },
  { x: -149.1, z: 125.64 },
  { x: -147.5, z: 124.3 },
  { x: -146.05, z: 123.7 },
  { x: -144.5, z: 123.5 },
];

/** Cung rẽ trái từ Trần Hưng Đạo (đi lên) vào Cù Chính Lan hướng trung tâm (r = 6 m, tâm (−144,5; 117,5)). */
const THD_LEFT_ARC_INTO_CCL: LocalPoint[] = [
  { x: -150.3, z: 119.05 },
  { x: -149.7, z: 120.5 },
  { x: -148.74, z: 121.74 },
  { x: -147.5, z: 122.7 },
  { x: -146.05, z: 123.3 },
  { x: -144.5, z: 123.5 },
];

/** Trần Hưng Đạo nhánh phía nam (đường hai chiều, OSM way 1300853903) đi lên phía bắc. */
const THD_FROM_SOUTH_PREFIX: LocalPoint[] = [
  { x: 74.0, z: -267.0 },
  { x: 55.7, z: -264.8 },
  { x: 19.8, z: -254.2 },
  { x: -11.8, z: -238.8 },
  { x: -41.2, z: -212.3 },
  { x: -80.0, z: -169.9 },
  { x: -117.7, z: -128.6 },
  { x: -126.9, z: -113.8 },
];

/** Trần Hưng Đạo đi lên tới nút giao có đèn với Cù Chính Lan, rồi rẽ trái vào phần đường phía bờ sông. */
const THD_FROM_SOUTH_TO_CCL: LocalPoint[] = [
  ...THD_FROM_SOUTH_PREFIX,
  { x: -132.65, z: -103.1 },
  { x: -137.8, z: -94.0 },
  { x: -143.45, z: -81.2 },
  { x: -147.28, z: -63.94 },
  { x: -150.2, z: -42.0 },
  { x: -152.86, z: -22.2 },
  { x: -152.3, z: 0.0 },
  { x: -151.9, z: 20.0 },
  { x: -150.59, z: 75.2 },
  { x: -151.2, z: 100.0 },
  { x: -151.5, z: 112.0 },
  { x: -150.5, z: 117.5 },
  ...THD_LEFT_ARC_INTO_CCL,
];

/**
 * Trần Hưng Đạo nhánh phía nam rồi rẽ trái vào Đường An Dương Vương để tới Cổng vành đai.
 * Cung rẽ là đường cong bậc hai tiếp tuyến với cả hai nhánh (bán kính tương đương ≈ 10 m)
 * để xe lên dốc Trần Hưng Đạo chuyển hướng mượt sang trục vành đai phía sau.
 */
const THD_FROM_SOUTH_TO_ADV: LocalPoint[] = [
  ...THD_FROM_SOUTH_PREFIX,
  { x: -129.86, z: -108.3 },
  { x: -130.472, z: -106.824 },
  { x: -130.63, z: -105.54 },
  { x: -130.33, z: -104.46 },
  { x: -129.575, z: -103.575 },
  { x: -128.365, z: -102.886 },
  { x: -126.7, z: -102.394 },
  { x: -124.577, z: -102.098 },
  { x: -122.0, z: -102.0 },
  { x: -118.0, z: -101.7 },
  { x: -112.0, z: -101.4 },
  { x: -106.0, z: -101.2 },
  { x: -96.0, z: -101.0 },
];

/** Cầu Hữu Nghị đi xuống, qua nút giao có đèn rồi đi thẳng vào Trần Hưng Đạo (hướng nam). */
const BRIDGE_DESCENT_TO_THD: LocalPoint[] = [
  { x: -146.0, z: 255.0 },
  { x: -147.0, z: 205.0 },
  { x: -148.8, z: 170.0 },
  { x: -150.2, z: 145.0 },
  { x: -150.9, z: 132.0 },
  { x: -151.4, z: 122.0 },
  { x: -151.45, z: 110.0 },
  { x: -151.2, z: 100.0 },
];

/** Phần đường bên phải sát phía bệnh viện cho xe đi hướng Đông Bắc (−X) từ phía Cầu Hòa Bình. */
const CCL_HOSPITAL_SIDE_FROM_SW: LocalPoint[] = [
  { x: 234.1, z: 137.6 },
  { x: 183.3, z: 131.1 },
  { x: 139.3, z: 126.8 },
  { x: 126.2, z: 125.6 },
  { x: 112.0, z: 124.7 },
];

/** Phần đường sát phía bệnh viện đi qua mặt tiền (từ x = 104 về tới trước Cổng 1). */
const CCL_HOSPITAL_SIDE_TO_WEST: LocalPoint[] = [
  { x: 104.0, z: 124.1 },
  { x: 99.0, z: 123.7 },
  { x: 94.5, z: 123.4 },
  { x: 84.0, z: 122.8 },
  { x: 77.0, z: 122.5 },
  { x: 68.0, z: 122.0 },
  { x: 56.0, z: 121.4 },
  { x: 48.0, z: 120.8 },
  { x: 36.0, z: 119.9 },
  { x: 24.0, z: 119.3 },
  { x: 19.0, z: 119.0 },
  { x: 14.0, z: 118.7 },
  { x: 11.5, z: 118.55 },
  { x: 8.5, z: 118.35 },
];

/** Cung rẽ phải vào Cổng số 1 từ phần đường sát bệnh viện (r = 13,5 m, tâm (8,5; 105)). */
const CCL_HOSPITAL_TURN_TO_GATE1: LocalPoint[] = [
  { x: 3.88, z: 117.69 },
  { x: -0.18, z: 115.34 },
  { x: -3.19, z: 111.75 },
  { x: -4.79, z: 107.34 },
  { x: -5.0, z: 105.0 },
];

/** Cung rẽ phải vào Cổng số 2 từ phần đường sát bệnh viện (r = 17,5 m, tâm (94,5; 105)). */
const CCL_HOSPITAL_TURN_TO_GATE2: LocalPoint[] = [
  { x: 89.97, z: 121.91 },
  { x: 85.75, z: 120.16 },
  { x: 82.13, z: 117.37 },
  { x: 79.34, z: 113.75 },
  { x: 77.6, z: 109.53 },
  { x: 77.0, z: 105.0 },
];

/** Mặt tiền đi thẳng qua trước Cổng 1 và Cổng 2 để ra nút giao phía Tây (dùng cho Cổng vành đai). */
const CCL_HOSPITAL_SIDE_THROUGH_WEST: LocalPoint[] = [
  { x: 0.0, z: 118.1 },
  { x: -11.0, z: 117.6 },
  { x: -25.0, z: 117.0 },
  { x: -37.1, z: 116.6 },
  { x: -60.0, z: 116.55 },
  { x: -80.0, z: 116.7 },
  { x: -100.0, z: 116.8 },
  { x: -115.0, z: 116.9 },
  { x: -135.0, z: 117.05 },
  { x: -144.7, z: 117.1 },
];

/** Cung rẽ phải từ Cù Chính Lan (hướng Hà Nội) xuống Trần Hưng Đạo đi về phía nam (r = 6,5 m, tâm (−144,7; 110,6)). */
const CCL_RIGHT_ARC_INTO_THD: LocalPoint[] = [
  { x: -146.92, z: 116.71 },
  { x: -148.88, z: 115.58 },
  { x: -150.33, z: 113.85 },
  { x: -150.98, z: 112.28 },
  { x: -151.1, z: 111.73 },
  { x: -151.2, z: 110.6 },
];

/**
 * Trần Hưng Đạo đi xuống từ nút giao Cù Chính Lan, rẽ phải bằng cung tròn bán kính 10 m
 * (tâm (−127,47; −92)) qua ngã ba An Dương Vương rồi vào lối Đường vành đai tới Cổng vành đai.
 */
const THD_SOUTHBOUND_FROM_CCL: LocalPoint[] = [
  { x: -151.3, z: 100.0 },
  { x: -150.59, z: 75.2 },
  { x: -151.4, z: 40.0 },
  { x: -152.3, z: 0.0 },
  { x: -152.86, z: -22.2 },
  { x: -150.5, z: -42.0 },
  { x: -147.28, z: -63.94 },
  { x: -143.45, z: -81.2 },
  { x: -137.79, z: -93.97 },
  { x: -136.605, z: -96.067 },
  { x: -135.56, z: -97.878 },
  { x: -134.16, z: -99.431 },
  { x: -132.47, z: -100.66 },
  { x: -130.56, z: -101.51 },
  { x: -128.515, z: -101.945 },
  { x: -127.47, z: -102.0 },
  { x: -124.0, z: -101.6 },
  { x: -118.0, z: -101.3 },
  { x: -110.0, z: -101.15 },
  { x: -96.0, z: -101.0 },
];

/**
 * Nguyễn Tri Phương (OSM way 590364101) đi lên phía bắc tới ngã ba Cù Chính Lan,
 * rồi rẽ phải vào phần đường sát bệnh viện (r = 5 m, tâm (123; 120,38)).
 */
const NTP_TO_CCL_HOSPITAL_SIDE: LocalPoint[] = [
  { x: 129.9, z: -92.0 },
  { x: 130.3, z: -71.3 },
  { x: 130.65, z: -30.1 },
  { x: 130.78, z: 17.35 },
  { x: 129.73, z: 71.22 },
  { x: 128.8, z: 100.0 },
  { x: 128.3, z: 112.0 },
  { x: 128.1, z: 118.0 },
  { x: 128.0, z: 120.38 },
  { x: 127.83, z: 121.67 },
  { x: 127.33, z: 122.88 },
  { x: 126.54, z: 123.92 },
  { x: 125.5, z: 124.71 },
  { x: 124.29, z: 125.21 },
  { x: 123.0, z: 125.38 },
];

/**
 * Dựng đường tiếp cận trong hành lang 3D từ hướng xuất phát tới ngưỡng cổng.
 *
 * Đường Cù Chính Lan là đường hai chiều, một mặt đường liền, không có vạch kẻ chia chiều;
 * xe đi bên phải theo luật Việt Nam. Chi tiết quy ước toạ độ & chiều rẽ: xem khối
 * `HÌNH HỌC TIẾP CẬN NGOÀI VIỆN` ở đầu tệp. Đường đi bám tim đường thật trên OSM:
 *  - Cầu Hữu Nghị (x ≈ −146…−151) → nút giao có đèn → Cù Chính Lan;
 *  - Trần Hưng Đạo nhánh hai chiều (x ≈ −150…−152) → nút giao có đèn;
 *  - Nguyễn Tri Phương (x ≈ 129…131) → ngã ba Cù Chính Lan;
 *  - Đường vành đai phía sau đi từ ngã ba Trần Hưng Đạo – An Dương Vương (z ≈ −101…−103).
 */
export function buildLocalStreetApproachToGate(
  entrySide: ApproachOrigin['entrySide'],
  gateId: GateId,
): LocalPoint[] {
  if (gateId === 'gate_rear') {
    if (entrySide === 'se_thd') return [...THD_FROM_SOUTH_TO_ADV];
    if (entrySide === 'ne_bridge') {
      return [...BRIDGE_DESCENT_TO_THD, ...THD_SOUTHBOUND_FROM_CCL.slice(1)];
    }
    if (entrySide === 'sw_ntp') {
      return [
        ...NTP_TO_CCL_HOSPITAL_SIDE,
        { x: 120.0, z: 125.2 },
        { x: 112.0, z: 124.7 },
        ...CCL_HOSPITAL_SIDE_TO_WEST,
        ...CCL_HOSPITAL_SIDE_THROUGH_WEST,
        ...CCL_RIGHT_ARC_INTO_THD,
        ...THD_SOUTHBOUND_FROM_CCL,
      ];
    }
    // sw_ccl: đi dọc mặt tiền lên nút giao phía Tây, rẽ phải xuống Trần Hưng Đạo rồi ra An Dương Vương.
    return [
      ...CCL_HOSPITAL_SIDE_FROM_SW,
      ...CCL_HOSPITAL_SIDE_TO_WEST,
      ...CCL_HOSPITAL_SIDE_THROUGH_WEST,
      ...CCL_RIGHT_ARC_INTO_THD,
      ...THD_SOUTHBOUND_FROM_CCL,
    ];
  }

  // Cổng 1 & Cổng 2: xe đi hướng Tây Nam (+X) trên phần đường phía bờ sông, bệnh viện bên trái.
  if (entrySide === 'ne_bridge') {
    return [
      ...BRIDGE_TO_CCL_RIVER_SIDE,
      ...CCL_RIVER_SIDE_SEGMENT,
      ...(gateId === 'gate1' ? CCL_RIVER_TURN_TO_GATE1 : CCL_RIVER_TO_GATE2),
    ];
  }
  if (entrySide === 'se_thd') {
    return [
      ...THD_FROM_SOUTH_TO_CCL,
      ...CCL_RIVER_SIDE_SEGMENT,
      ...(gateId === 'gate1' ? CCL_RIVER_TURN_TO_GATE1 : CCL_RIVER_TO_GATE2),
    ];
  }

  // Cổng 1 & Cổng 2: xe đi hướng Đông Bắc (−X) trên phần đường sát bệnh viện, bệnh viện bên phải.
  if (entrySide === 'sw_ntp') {
    if (gateId === 'gate1') {
      return [
        ...NTP_TO_CCL_HOSPITAL_SIDE,
        { x: 120.0, z: 125.2 },
        { x: 112.0, z: 124.7 },
        ...CCL_HOSPITAL_SIDE_TO_WEST,
        ...CCL_HOSPITAL_TURN_TO_GATE1,
      ];
    }
    return [
      ...NTP_TO_CCL_HOSPITAL_SIDE,
      { x: 118.0, z: 125.05 },
      { x: 110.0, z: 124.55 },
      { x: 104.0, z: 123.9 },
      { x: 99.0, z: 123.2 },
      { x: 94.5, z: 122.5 },
      ...CCL_HOSPITAL_TURN_TO_GATE2,
    ];
  }
  // sw_ccl
  if (gateId === 'gate1') {
    return [
      ...CCL_HOSPITAL_SIDE_FROM_SW,
      ...CCL_HOSPITAL_SIDE_TO_WEST,
      ...CCL_HOSPITAL_TURN_TO_GATE1,
    ];
  }
  return [
    ...CCL_HOSPITAL_SIDE_FROM_SW,
    { x: 104.0, z: 124.1 },
    { x: 99.0, z: 123.2 },
    { x: 94.5, z: 122.5 },
    ...CCL_HOSPITAL_TURN_TO_GATE2,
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
 * - bike: Cổng số 2 (lối xe máy khách hàng – Nhà để xe PKK) cho mọi khối, kể cả A2/B3/B4/TH…;
 *   riêng khối có preferredGate 'gate_rear' đi Cổng vành đai. Xe máy vào Cổng số 2 rồi gửi tại
 *   PKK ngay bên phải cổng (xem `parkingGuidance`), không vào Cổng số 1.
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
    return block.preferredGate === 'gate_rear' ? 'gate_rear' : 'gate2';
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

/** Các khối là bãi đỗ xe: đích đến chính là bãi nên hướng dẫn vào thẳng bãi thay vì "gửi rồi đi bộ". */
const PARKING_BLOCK_IDS = new Set(['PKK', 'PKC1', 'PKC2', 'PKO']);

/**
 * Gợi ý gửi xe thực tế theo phương tiện & đích đến:
 * - Xe máy khách tới khối không phải bãi → gửi tại PKK ngay bên phải Cổng số 2 rồi đi bộ vào khối.
 * - Ô tô tới khối không phải PKO → gửi tại PKO phía sau khu B5–B9 theo trục Đông, hoặc trả khách
 *   nhanh trước sảnh.
 * - Đích chính là PKK/PKC1/PKC2/PKO → hướng dẫn vào thẳng bãi phù hợp với phương tiện
 *   (ô tô tới bãi xe máy được chỉ sang PKO; xe máy tới PKO được chỉ sang PKK).
 * - Đi bộ → không cần gửi xe.
 */
function buildParkingGuidance(params: {
  travelMode: 'driving' | 'bike' | 'foot';
  destinationBlockId: string;
  gateId: GateId;
}): string {
  const { travelMode, destinationBlockId, gateId } = params;
  const isBikeParking =
    destinationBlockId === 'PKK' ||
    destinationBlockId === 'PKC1' ||
    destinationBlockId === 'PKC2';
  const isParkingDestination = PARKING_BLOCK_IDS.has(destinationBlockId);

  // 1. Đích đến chính là một bãi đỗ xe → nói rõ lối vào thẳng bãi.
  if (isParkingDestination) {
    if (destinationBlockId === 'PKO') {
      if (travelMode === 'driving') {
        return 'Đích đến là Nhà để xe ô tô (PKO) phía sau khu B5–B9 theo trục Đông — vào thẳng bãi theo biển chỉ dẫn.';
      }
      if (travelMode === 'bike') {
        return 'Đích đến là Nhà để xe ô tô (PKO) phía sau khu B5–B9 theo trục Đông — bãi này dành cho ô tô; nếu bạn đi xe máy, hãy vào thẳng bãi xe máy khách hàng (PKK) ngay bên phải Cổng số 2 rồi đi bộ vào khu vực PKO.';
      }
      return 'Đích đến là Nhà để xe ô tô (PKO) phía sau khu B5–B9 theo trục Đông — vào thẳng bãi theo biển chỉ dẫn. Bạn đi bộ nên không cần gửi xe.';
    }
    const parkingName =
      destinationBlockId === 'PKK'
        ? 'Nhà để xe máy khách hàng (PKK) ngay bên phải Cổng số 2'
        : destinationBlockId === 'PKC1'
          ? 'Nhà để xe máy cán bộ, nhân viên (PKC1) sau Nhà B8'
          : 'Nhà để xe máy cán bộ, nhân viên (PKC2) dọc trục Tây Nam';
    if (travelMode === 'driving') {
      return `Bạn đang đi ô tô tới ${parkingName} — bãi này chỉ nhận xe máy; hãy vào thẳng bãi Nhà để xe ô tô (PKO) phía sau khu B5–B9 theo trục Đông, hoặc trả khách nhanh trước sảnh.`;
    }
    const staffNote = isBikeParking && destinationBlockId !== 'PKK'
      ? ' Bãi dành cho cán bộ, nhân viên.'
      : '';
    if (travelMode === 'foot') {
      return `Đích đến là ${parkingName} — vào thẳng bãi theo biển chỉ dẫn.${staffNote} Bạn đi bộ nên không cần gửi xe.`;
    }
    return `Đích đến là ${parkingName} — vào thẳng bãi theo hướng dẫn của bảo vệ.${staffNote}`;
  }

  // 2. Khối không phải bãi xe → gửi xe tại bãi dành cho phương tiện rồi đi bộ/trả khách.
  const rearAreaNote =
    gateId === 'gate_rear'
      ? ' Khu vực Cổng vành đai phía sau chỉ phục vụ tang lễ & kỹ thuật — hỏi bảo vệ tại cổng nếu bạn thuộc diện được vào.'
      : '';
  if (travelMode === 'bike') {
    return `Gửi xe tại Nhà để xe máy khách hàng (PKK) ngay bên phải Cổng số 2, rồi đi bộ vào khối.${rearAreaNote}`;
  }
  if (travelMode === 'driving') {
    return `Gửi xe tại Nhà để xe ô tô (PKO) phía sau khu B5–B9 theo trục Đông, hoặc trả khách nhanh trước sảnh.${rearAreaNote}`;
  }
  return `Bạn đi bộ nên không cần gửi xe — đi theo lối đi bộ và biển chỉ dẫn trong khuôn viên tới sảnh khối.${rearAreaNote}`;
}

/**
 * Build a complete, deterministic map-to-3D entrance route synchronously (works offline and instantaneously).
 * Can optionally be enriched with live OSRM road geometry via `enrichRouteWithOsrm`.
 * Kết quả luôn kèm `parkingGuidance` theo phương tiện & đích đến.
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

  // 2. Đường tiếp cận ngoài viện trong hành lang 3D, bám tim đường thật và luật đi bên phải:
  // đường Cù Chính Lan là đường hai chiều, một mặt đường liền; tuyến đi trên phần đường bên phải
  // của chiều đang di chuyển rồi rẽ trái (từ phía bờ sông) hoặc rẽ phải (từ phía bệnh viện) vào cổng.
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

  // 5. Hướng dẫn rẽ từng bước theo đúng luật giao thông tay phải trên đường hai chiều thực tế.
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
  const originName = params.origin.name;
  const onRiverSide = entrySide === 'ne_bridge' || entrySide === 'se_thd';
  // Cù Chính Lan: xe đi bên phải. Từ phía bờ sông (hướng Tây Nam) bệnh viện ở bên trái nên vào cổng
  // bằng cú rẽ trái qua làn đường đối diện; từ phía bệnh viện (hướng Đông Bắc) bệnh viện ở bên phải
  // nên vào cổng bằng cú rẽ phải, không cắt làn ngược chiều.
  const gateLabel =
    gateId === 'gate1'
      ? 'Cổng số 1 (lối ô tô & cấp cứu)'
      : 'Cổng số 2 (lối xe máy khách hàng – Nhà để xe PKK)';
  const gateTurnInstruction = isRearGate
    ? 'Rẽ vào Cổng Đường vành đai phía sau (khu Nhà Đại Thể & kỹ thuật), xuất trình với bảo vệ; không chạy tiếp ra mặt tiền'
    : onRiverSide
      ? `Giảm tốc, bật xi nhan trái và nhường đường cho xe đi ngược chiều rồi rẽ trái qua làn đường đối diện vào ${gateLabel}`
      : `Bệnh viện nằm bên phải: giảm tốc, bật xi nhan phải và rẽ phải vào ${gateLabel}`;

  let externalInstruction: string;
  if (isRearGate) {
    // Cổng vành đai nằm phía sau, chỉ vào được từ Đường Trần Hưng Đạo → Đường An Dương Vương.
    // Với mọi hướng tới KHÔNG phải 'se_thd' (đã ở sẵn Trần Hưng Đạo) phải hướng dẫn đi vòng
    // qua Đường Trần Hưng Đạo – An Dương Vương, không chỉ nói Cù Chính Lan.
    if (entrySide === 'ne_bridge') {
      externalInstruction = `Xuất phát từ ${originName}, qua Cầu Hữu Nghị tới nút giao có đèn, tiếp tục đi thẳng vào Đường Trần Hưng Đạo (hướng nam), rồi rẽ phải vào Đường An Dương Vương để vào Đường vành đai phía sau bệnh viện (bỏ qua Cổng số 1 và Cổng số 2)`;
    } else if (entrySide === 'sw_ntp') {
      externalInstruction = `Từ ${originName}, đi dọc Đường Nguyễn Tri Phương ra ngã ba với Đường Cù Chính Lan, rẽ phải vào Đường Cù Chính Lan hướng về Cầu Hữu Nghị, qua mặt tiền bệnh viện rồi vòng qua Đường Trần Hưng Đạo – Đường An Dương Vương để vào Đường vành đai phía sau bệnh viện (bỏ qua Cổng số 1 và Cổng số 2)`;
    } else if (entrySide === 'se_thd') {
      externalInstruction = `Từ ${originName}, đi dọc Đường Trần Hưng Đạo (đường hai chiều), rẽ trái vào lối vào Đường vành đai phục vụ tang lễ phía sau bệnh viện (khu Nhà Đại Thể & kỹ thuật)`;
    } else {
      externalInstruction = `Xuất phát từ ${originName}, đi dọc Đường Cù Chính Lan hướng về Cầu Hữu Nghị, qua mặt tiền bệnh viện rồi rẽ phải vào Đường Trần Hưng Đạo (hướng nam), tiếp tục rẽ phải vào Đường An Dương Vương để vào Đường vành đai phía sau bệnh viện (bỏ qua Cổng số 1 và Cổng số 2)`;
    }
  } else if (entrySide === 'ne_bridge') {
    externalInstruction = `Xuất phát từ ${originName}, qua Cầu Hữu Nghị (cầu một chiều) tới nút giao có đèn với Đường Trần Hưng Đạo, rẽ phải vào Đường Cù Chính Lan hướng trung tâm TP và đi phần đường bên phải phía bờ sông — bệnh viện nằm bên trái`;
  } else if (entrySide === 'se_thd') {
    externalInstruction = `Từ ${originName}, đi dọc Đường Trần Hưng Đạo (đường hai chiều) lên phía bắc tới nút giao có đèn với Đường Cù Chính Lan, rẽ trái vào Đường Cù Chính Lan hướng trung tâm TP và đi phần đường bên phải phía bờ sông — bệnh viện nằm bên trái`;
  } else if (entrySide === 'sw_ntp') {
    externalInstruction = `Từ ${originName}, đi dọc Đường Nguyễn Tri Phương ra ngã ba với Đường Cù Chính Lan, rẽ phải vào Đường Cù Chính Lan hướng về Cầu Hữu Nghị (Hà Nội) và đi phần đường bên phải sát phía bệnh viện — bệnh viện nằm bên phải`;
  } else {
    externalInstruction = `Từ ${originName}, đi dọc Đường Cù Chính Lan hướng về Cầu Hữu Nghị (Đông Bắc) và đi phần đường bên phải sát phía bệnh viện — bệnh viện nằm bên phải; qua ngã ba Nguyễn Tri Phương`;
  }

  steps.push({
    instruction: externalInstruction,
    distanceMeters: externalDistanceMeters,
    phase: 'external',
  });

  // Bổ sung mốc nhận diện cho cú rẽ vào cổng chính (vòng xoay Hòn non bộ / PKK) sau khi đã qua cổng.
  const insideLandmark =
    isRearGate
      ? ''
      : gateId === 'gate1'
        ? '; đi thẳng tới vòng xuyến Hòn non bộ'
        : '; Nhà để xe PKK nằm ngay bên phải sau cổng';
  steps.push({
    instruction: `${gateTurnInstruction}${insideLandmark}`,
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
    parkingGuidance: buildParkingGuidance({
      travelMode,
      destinationBlockId: block.id,
      gateId,
    }),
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
