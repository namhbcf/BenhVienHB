import { fieldFootprints } from '../data/fieldFootprints';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  APPROACH_ORIGINS,
  HOSPITAL_BLOCKS,
  HOSPITAL_GATES,
  type GateId,
  type HospitalBlock,
} from '../data/hospitalData';
import {
  INTERNAL_EDGES,
  ROAD_NODES,
  buildCombinedEntranceRoute,
  buildLocalStreetApproachToGate,
  findInternalRoadPath,
  resolveGateForBlock,
} from './campusRouting';
import type { LocalPoint } from './geoProjection';

/**
 * Test routing thực tế cho Bệnh viện Đa khoa Hòa Bình:
 *  - Đường Cù Chính Lan là đường hai chiều, một mặt đường liền, xe đi bên phải; nguồn
 *    campusRouting.ts không còn từ ngữ dải phân cách / median / làn trong–ngoài / đảo tam giác;
 *  - hướng dẫn rẽ trái/rẽ phải khớp chiều đường thực tế & phần đường bên phải (OSM centerline);
 *  - đường tiếp cận trơn tru, không khúc gấp/U-turn giả tạo, không cắt footprint khối nhà;
 *  - chọn cổng theo phương tiện đúng ma trận nghiệp vụ (driving → Cổng 1, bike → Cổng 2, foot → ngắn nhất);
 *  - tổng distanceMeters các bước khớp totalDistanceMeters;
 *  - Cổng vành đai hướng dẫn vòng qua Trần Hưng Đạo – An Dương Vương;
 *  - parkingGuidance gửi xe đúng theo phương tiện & đích đến (PKK/PKC1/PKC2/PKO);
 *  - toàn bộ 33 khối vẫn liên thông từ cả 3 cổng.
 */

const SAFETY_MARGIN_METERS = 0.5;
const APPROACH_TRIM_METERS = 2;

const TRAVEL_MODES = ['driving', 'bike', 'foot'] as const;
const GATE_SELECTIONS: readonly (GateId | 'auto')[] = ['auto', 'gate1', 'gate2', 'gate_rear'];
const PARKING_BLOCK_IDS = ['PKK', 'PKC1', 'PKC2', 'PKO'] as const;

/** Từ ngữ giả định không có thực trên Cù Chính Lan (người dùng xác nhận đường không có dải phân cách). */
const BANNED_TERMS = /dải phân cách|median|làn ngoài|làn trong|đảo tam giác/i;
const BANNED_EXTRA_TERMS = /điểm mở|chuẩn làn|chuyển làn|nhập làn|U-turn|dual-carriageway/i;

/** Tim Đường Cù Chính Lan theo OSM way 223145401 (local mét) – dùng kiểm chứng xe đi bên phải. */
const CCL_OSM_CENTERLINE: readonly [number, number][] = [
  [-205.33, 120.5],
  [-190.66, 120.41],
  [-151.66, 120.18],
  [-135.03, 120.08],
  [-115.31, 119.95],
  [-37.11, 119.44],
  [-11.16, 120.62],
  [19.1, 122.0],
  [126.18, 128.55],
  [139.33, 129.82],
  [183.32, 134.08],
  [234.07, 140.55],
];

function cclCenterlineZ(x: number): number {
  for (let i = 1; i < CCL_OSM_CENTERLINE.length; i++) {
    const [x0, z0] = CCL_OSM_CENTERLINE[i - 1];
    const [x1, z1] = CCL_OSM_CENTERLINE[i];
    if (x <= x1) {
      return z0 + ((x - x0) / (x1 - x0)) * (z1 - z0);
    }
  }
  return NaN;
}

interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Footprint khối nhà theo đúng quy ước: x ± w/2, z ± d/2, cộng lề an toàn. */
function blockRect(block: HospitalBlock, margin = SAFETY_MARGIN_METERS): Rect {
  return {
    minX: block.x - block.w / 2 - margin,
    maxX: block.x + block.w / 2 + margin,
    minZ: block.z - block.d / 2 - margin,
    maxZ: block.z + block.d / 2 + margin,
  };
}

/**
 * Liang–Barsky: trả về khoảng tham số [t0, t1] của đoạn p0→p1 nằm trong hình chữ nhật,
 * hoặc null nếu đoạn không cắt. Dùng để phát hiện đoạn đường chạy xuyên khối nhà.
 */
function segmentRectOverlap(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  rect: Rect,
): [number, number] | null {
  let t0 = 0;
  let t1 = 1;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const boundaries: [number, number][] = [
    [-dx, x0 - rect.minX],
    [dx, rect.maxX - x0],
    [-dz, z0 - rect.minZ],
    [dz, rect.maxZ - z0],
  ];
  for (const [p, q] of boundaries) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const t = q / p;
    if (p < 0) {
      if (t > t1) return null;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return null;
      if (t < t1) t1 = t;
    }
  }
  return [t0, t1];
}

function segmentHitsAnyBlock(
  from: LocalPoint,
  to: LocalPoint,
  blocks: readonly HospitalBlock[],
): HospitalBlock | null {
  for (const block of blocks) {
    const a = -(block.angleDeg ?? 0) * Math.PI / 180;
    const local = (p: LocalPoint) => ({
      x: block.x + (p.x - block.x) * Math.cos(a) - (p.z - block.z) * Math.sin(a),
      z: block.z + (p.x - block.x) * Math.sin(a) + (p.z - block.z) * Math.cos(a),
    });
    const p = local(from), q = local(to);
    const overlap = segmentRectOverlap(p.x, p.z, q.x, q.z, blockRect(block));
    // Bỏ qua va chạm chỉ ở đúng một điểm (tiếp xúc góc), chỉ tính khi đoạn thực sự đi vào nhà.
    if (overlap && overlap[1] - overlap[0] > 0.001) return block;
  }
  return null;
}

/**
 * Cắt bỏ `trim` mét ở cả hai đầu polyline rồi trả về các đoạn còn lại.
 * Cho phép bỏ qua đoạn nối sát sảnh/điểm đỗ (nơi luôn nằm trên mép footprint khối đích).
 */
function trimPolylineEnds(points: LocalPoint[], trim: number): [LocalPoint, LocalPoint][] {
  if (points.length < 2) return [];
  const lengths: number[] = [];
  for (let i = 1; i < points.length; i++) {
    lengths.push(Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
  }
  const total = lengths.reduce((sum, len) => sum + len, 0);
  if (total <= trim * 2) return [];

  const segments: [LocalPoint, LocalPoint][] = [];
  let travelled = 0;
  for (let i = 1; i < points.length; i++) {
    const segStart = travelled;
    const segEnd = travelled + lengths[i - 1];
    travelled = segEnd;
    // Phần giao với [trim, total - trim]
    const visibleStart = Math.max(segStart, trim);
    const visibleEnd = Math.min(segEnd, total - trim);
    if (visibleEnd - visibleStart <= 0.001) continue;
    const t0 = (visibleStart - segStart) / lengths[i - 1];
    const t1 = (visibleEnd - segStart) / lengths[i - 1];
    const a = points[i - 1];
    const b = points[i];
    segments.push([
      { x: a.x + (b.x - a.x) * t0, z: a.z + (b.z - a.z) * t0 },
      { x: a.x + (b.x - a.x) * t1, z: a.z + (b.z - a.z) * t1 },
    ]);
  }
  return segments;
}

function buildRouteFor(
  originIndex: number,
  blockId: string,
  gateSelection: GateId | 'auto',
  travelMode: (typeof TRAVEL_MODES)[number],
) {
  const origin = APPROACH_ORIGINS[originIndex];
  return buildCombinedEntranceRoute({
    origin: {
      id: origin.id,
      name: origin.name,
      lat: origin.lat,
      lng: origin.lng,
      entrySide: origin.entrySide,
      streetWaypoints: origin.streetWaypoints,
    },
    destinationBlockId: blockId,
    gateSelection,
    travelMode,
  });
}

/** Góc đổi hướng (độ, trong mặt phẳng x–z) tại từng đỉnh giữa của polyline. */
function turnAngles(points: LocalPoint[]): number[] {
  const angles: number[] = [];
  for (let i = 1; i < points.length - 1; i++) {
    const a1 = Math.atan2(points[i].z - points[i - 1].z, points[i].x - points[i - 1].x);
    const a2 = Math.atan2(points[i + 1].z - points[i].z, points[i + 1].x - points[i].x);
    let deg = ((a2 - a1) * 180) / Math.PI;
    while (deg > 180) deg -= 360;
    while (deg < -180) deg += 360;
    angles.push(deg);
  }
  return angles;
}

test('nguồn campusRouting.ts không còn từ ngữ dải phân cách / làn trong–ngoài / đảo tam giác / median', () => {
  const source = readFileSync(new URL('./campusRouting.ts', import.meta.url), 'utf8');
  const banned = source.match(BANNED_TERMS);
  assert.equal(
    banned,
    null,
    `campusRouting.ts còn chuỗi không được phép: "${banned?.[0]}" (đường Cù Chính Lan là đường hai chiều, một mặt đường liền)`,
  );
  assert.doesNotMatch(
    source,
    BANNED_EXTRA_TERMS,
    'campusRouting.ts còn từ ngữ giả định làn xe/vòng ngược chiều không có thực trên Cù Chính Lan',
  );

  // API công khai vẫn được giữ nguyên để App/panel/patientJourney dùng tiếp.
  for (const exportName of [
    'ROAD_NODES',
    'INTERNAL_EDGES',
    'buildLocalStreetApproachToGate',
    'inferEntrySideFromLatLng',
    'resolveGateForBlock',
    'buildCombinedEntranceRoute',
    'fetchOsrmStreetPolyline',
    'getOriginById',
    'findInternalRoadPath',
  ]) {
    assert.match(
      source,
      new RegExp(`export (async )?(const|function) ${exportName}\\b`),
      `Thiếu export ${exportName} trong campusRouting.ts`,
    );
  }
});

test('không cạnh nào của mạng đường nội viện cắt xuyên footprint khối nhà', () => {
  const nodeById = new Map(ROAD_NODES.map((node) => [node.id, node]));
  const violations: string[] = [];

  for (const [fromId, toId] of INTERNAL_EDGES) {
    const from = nodeById.get(fromId);
    const to = nodeById.get(toId);
    assert.ok(from, `Cạnh tham chiếu node không tồn tại: ${fromId}`);
    assert.ok(to, `Cạnh tham chiếu node không tồn tại: ${toId}`);
    const hit = segmentHitsAnyBlock(from!, to!, HOSPITAL_BLOCKS);
    if (hit) {
      violations.push(
        `${fromId}(${from!.x},${from!.z}) → ${toId}(${to!.x},${to!.z}) xuyên ${hit.code}`,
      );
    }
  }

  assert.deepEqual(violations, [], `Cạnh đường nội viện đi xuyên tòa nhà:\n${violations.join('\n')}`);
});

test('local3DPath của mọi khối × mọi hướng tới × mọi cổng × mọi phương tiện không cắt khối nhà', () => {
  const violations: string[] = [];

  APPROACH_ORIGINS.forEach((origin, originIndex) => {
    for (const block of HOSPITAL_BLOCKS) {
      for (const gateSelection of GATE_SELECTIONS) {
        for (const travelMode of TRAVEL_MODES) {
          const route = buildRouteFor(originIndex, block.id, gateSelection, travelMode);
          const segments = trimPolylineEnds(route.local3DPath, APPROACH_TRIM_METERS);
          for (const [from, to] of segments) {
            const hit = segmentHitsAnyBlock(from, to, HOSPITAL_BLOCKS);
            if (hit) {
              violations.push(
                `${origin.id}/${block.code}/${gateSelection}/${travelMode}: (${from.x.toFixed(1)},${from.z.toFixed(1)})→(${to.x.toFixed(1)},${to.z.toFixed(1)}) xuyên ${hit.code}`,
              );
              break;
            }
          }
        }
      }
    }
  });

  assert.deepEqual(
    violations.slice(0, 10),
    [],
    `Tuyến 3D đi xuyên tòa nhà (${violations.length} vi phạm):\n${violations.slice(0, 10).join('\n')}`,
  );
});

test('ma trận chọn cổng tự động theo phương tiện đúng nghiệp vụ', () => {
  for (const block of HOSPITAL_BLOCKS) {
    // Ô tô: Cổng số 1 (lối ô tô & cấp cứu), riêng khối ưu tiên Cổng vành đai thì giữ nguyên.
    const drivingGate = resolveGateForBlock(block, 'auto', 'driving');
    assert.equal(
      drivingGate,
      block.preferredGate === 'gate_rear' ? 'gate_rear' : 'gate1',
      `driving ${block.code} chọn sai cổng: ${drivingGate}`,
    );

    // Xe máy: Cổng số 2 (lối xe máy khách hàng – PKK) cho mọi khối, kể cả A2/B3/B4/TH…;
    // riêng khối ưu tiên Cổng vành đai thì đi Cổng vành đai.
    const bikeGate = resolveGateForBlock(block, 'auto', 'bike');
    assert.equal(
      bikeGate,
      block.preferredGate === 'gate_rear' ? 'gate_rear' : 'gate2',
      `bike ${block.code} chọn sai cổng: ${bikeGate}`,
    );

    // Đi bộ: cổng có tuyến nội viện ngắn nhất tới sảnh khối.
    const footGate = resolveGateForBlock(block, 'auto', 'foot');
    const gateLengths = new Map<GateId, number>();
    for (const gateId of ['gate1', 'gate2', 'gate_rear'] as const) {
      const path = findInternalRoadPath(HOSPITAL_GATES[gateId].streetNodeId, block.dropOff.nodeId);
      if (path.length === 0) continue;
      let meters = 0;
      for (let i = 1; i < path.length; i++) {
        meters += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
      }
      gateLengths.set(gateId, meters);
    }
    const shortest = Math.min(...gateLengths.values());
    assert.ok(
      Math.abs((gateLengths.get(footGate) ?? Infinity) - shortest) < 1e-9,
      `foot ${block.code} nên chọn cổng ngắn nhất (${[...gateLengths.entries()]
        .map(([id, len]) => `${id}=${len.toFixed(1)}m`)
        .join(', ')}), nhưng chọn ${footGate}`,
    );

    // Hoà nhau thì ưu tiên Cổng số 1.
    const tieGates = [...gateLengths.entries()].filter(([, len]) => Math.abs(len - shortest) < 1e-9);
    if (tieGates.length > 1 && tieGates.some(([id]) => id === 'gate1')) {
      assert.equal(footGate, 'gate1', `foot ${block.code}: hoà nhau phải ưu tiên Cổng số 1`);
    }

    // Chọn cổng thủ công phải được tôn trọng với mọi phương tiện.
    for (const requestedGate of ['gate1', 'gate2', 'gate_rear'] as const) {
      for (const travelMode of TRAVEL_MODES) {
        assert.equal(
          resolveGateForBlock(block, requestedGate, travelMode),
          requestedGate,
          `${block.code}/${travelMode} phải giữ cổng chọn tay ${requestedGate}`,
        );
      }
    }
  }

  // Chốt rõ các khối từng bị dẫn nhầm vào Cổng 1 khi đi xe máy: A2, B3, B4, TH.
  for (const code of ['A2', 'B3', 'B4', 'TH'] as const) {
    const block = HOSPITAL_BLOCKS.find((b) => b.code === code)!;
    assert.equal(block.preferredGate, 'gate1', `${code} vốn có preferredGate gate1`);
    assert.equal(resolveGateForBlock(block, 'auto', 'bike'), 'gate2', `bike ${code} phải vào Cổng số 2`);
    assert.equal(resolveGateForBlock(block, 'auto', 'driving'), 'gate1', `driving ${code} đi Cổng số 1`);
  }
  // Cổng 1 cách Cổng 2 đúng 82 m trên cùng mặt tiền.
  assert.equal(
    Math.round(Math.hypot(HOSPITAL_GATES.gate1.x - HOSPITAL_GATES.gate2.x, HOSPITAL_GATES.gate1.z - HOSPITAL_GATES.gate2.z)),
    82,
  );
});

test('buildCombinedEntranceRoute truyền travelMode xuống để chọn đúng cổng auto', () => {
  const block = HOSPITAL_BLOCKS.find((b) => b.id === 'B5')!;
  assert.equal(block.preferredGate, 'gate2');
  for (const travelMode of TRAVEL_MODES) {
    const route = buildRouteFor(0, 'B5', 'auto', travelMode);
    assert.equal(
      route.gateId,
      resolveGateForBlock(block, 'auto', travelMode),
      `auto/${travelMode} phải dùng ${resolveGateForBlock(block, 'auto', travelMode)}`,
    );
    assert.equal(route.travelMode, travelMode);
  }
  // Khối phía sau (Nhà Đại Thể) vẫn đi Cổng vành đai khi lái ô tô / xe máy.
  assert.equal(buildRouteFor(0, 'ĐT', 'auto', 'driving').gateId, 'gate_rear');
  assert.equal(buildRouteFor(0, 'ĐT', 'auto', 'bike').gateId, 'gate_rear');
  // Xe máy tới A2/B3/TH đi Cổng số 2; ô tô đi Cổng số 1.
  assert.equal(buildRouteFor(0, 'A2', 'auto', 'bike').gateId, 'gate2');
  assert.equal(buildRouteFor(0, 'A2', 'auto', 'driving').gateId, 'gate1');
  assert.equal(buildRouteFor(0, 'B3', 'auto', 'bike').gateId, 'gate2');
  assert.equal(buildRouteFor(0, 'TH', 'auto', 'bike').gateId, 'gate2');
  // Người dùng chọn tay Cổng số 1 khi đi xe máy vẫn được tôn trọng.
  assert.equal(buildRouteFor(0, 'A2', 'gate1', 'bike').gateId, 'gate1');
  assert.equal(buildRouteFor(0, 'B5', 'gate1', 'driving').gateId, 'gate1');
});

test('tổng distanceMeters của các bước luôn khớp totalDistanceMeters', () => {
  const mismatches: string[] = [];

  APPROACH_ORIGINS.forEach((origin, originIndex) => {
    for (const block of HOSPITAL_BLOCKS) {
      for (const gateSelection of GATE_SELECTIONS) {
        for (const travelMode of TRAVEL_MODES) {
          const route = buildRouteFor(originIndex, block.id, gateSelection, travelMode);
          const sum = route.steps.reduce((total, step) => total + step.distanceMeters, 0);
          const label = `${origin.id}/${block.code}/${gateSelection}/${travelMode}`;
          if (sum !== route.totalDistanceMeters) {
            mismatches.push(`${label}: steps=${sum} total=${route.totalDistanceMeters}`);
          }
          // Bước cuối là bước "đã tới sảnh" nên 0 m.
          const lastStep = route.steps[route.steps.length - 1];
          assert.equal(lastStep.distanceMeters, 0, `${label}: bước cuối phải là 0 m`);
          // Không có bước nào âm, mọi bước đều dương trừ bước cuối.
          for (const [index, step] of route.steps.entries()) {
            assert.ok(
              step.distanceMeters >= 0,
              `${label}: bước ${index + 1} có khoảng cách âm (${step.distanceMeters})`,
            );
            const isLast = index === route.steps.length - 1;
            if (!isLast && step.phase !== 'internal') {
              assert.ok(
                step.distanceMeters > 0,
                `${label}: bước ${step.phase} ${index + 1} phải > 0 m`,
              );
            }
          }
        }
      }
    }
  });

  assert.deepEqual(mismatches, [], `Bước lệch tổng khoảng cách:\n${mismatches.slice(0, 10).join('\n')}`);
});

test('tuyến Cổng vành đai từ hướng không phải Trần Hưng Đạo có nhắc Trần Hưng Đạo – An Dương Vương', () => {
  const rearGateBlocks = HOSPITAL_BLOCKS.filter((b) => b.preferredGate === 'gate_rear');
  assert.ok(rearGateBlocks.length > 0, 'Phải có khối dùng Cổng vành đai để kiểm thử');

  for (const origin of APPROACH_ORIGINS) {
    if (origin.entrySide === 'se_thd') continue;
    for (const block of rearGateBlocks) {
      const route = buildRouteFor(APPROACH_ORIGINS.indexOf(origin), block.id, 'gate_rear', 'driving');
      assert.equal(route.gateId, 'gate_rear');
      const firstStepInstruction = route.steps[0]?.instruction ?? '';
      assert.match(
        firstStepInstruction,
        /Trần Hưng Đạo/,
        `${origin.id}/${block.code}: bước 1 phải hướng dẫn vòng qua Đường Trần Hưng Đạo (nhận: "${firstStepInstruction}")`,
      );
      assert.match(
        firstStepInstruction,
        /An Dương Vương/,
        `${origin.id}/${block.code}: bước 1 phải nhắc Đường An Dương Vương (nhận: "${firstStepInstruction}")`,
      );
      assert.match(
        firstStepInstruction,
        /vành đai/,
        `${origin.id}/${block.code}: bước 1 phải nhắc Đường vành đai đích (nhận: "${firstStepInstruction}")`,
      );

      // Bước 2 (qua cổng) không được nói đang ở trên đường Cù Chính Lan nữa.
      const gateStepInstruction = route.steps[1]?.instruction ?? '';
      assert.ok(
        !gateStepInstruction.includes('Cù Chính Lan'),
        `${origin.id}/${block.code}: bước 2 của Cổng vành đai không nên nhắc Cù Chính Lan (nhận: "${gateStepInstruction}")`,
      );
      assert.equal(route.steps[1]?.phase, 'gate');
    }
  }

  // Hướng đã ở sẵn Trần Hưng Đạo thì hướng dẫn đi dọc Trần Hưng Đạo rồi rẽ trái vào lối vành đai.
  const thdOriginIndex = APPROACH_ORIGINS.findIndex((o) => o.entrySide === 'se_thd');
  assert.ok(thdOriginIndex >= 0);
  const thdRoute = buildRouteFor(thdOriginIndex, rearGateBlocks[0].id, 'gate_rear', 'driving');
  assert.match(thdRoute.steps[0].instruction, /Trần Hưng Đạo/);
  assert.match(thdRoute.steps[0].instruction, /rẽ trái/);
  assert.match(thdRoute.steps[0].instruction, /vành đai/);
  assert.doesNotMatch(thdRoute.steps[0].instruction, /An Dương Vương/);
});

test('hướng dẫn rẽ trái / rẽ phải khớp chiều đường thực tế cho mọi hướng tới Cổng 1 và Cổng 2', () => {
  for (const origin of APPROACH_ORIGINS) {
    const originIndex = APPROACH_ORIGINS.indexOf(origin);
    for (const gateId of ['gate1', 'gate2'] as const) {
      // Ép cổng để kiểm tra câu chữ theo hướng tới, không phụ thuộc phương tiện.
      const route = buildRouteFor(originIndex, 'B3', gateId, 'driving');
      assert.equal(route.gateId, gateId);
      const external = route.steps.find((s) => s.phase === 'external')?.instruction ?? '';
      const gateStep = route.steps.find((s) => s.phase === 'gate')?.instruction ?? '';
      const label = `${origin.id}/${gateId}`;

      assert.ok(external.includes(origin.name), `${label}: bước ngoài viện phải nhắc điểm xuất phát`);
      assert.ok(gateStep.length > 20, `${label}: thiếu hướng dẫn vào cổng`);
      // Từ Cầu Hữu Nghị / Trần Hưng Đạo: rẽ vào Cù Chính Lan hướng trung tâm (đi về +X),
      // bệnh viện bên trái → vào cổng bằng cú rẽ trái qua làn đường đối diện, nhường xe ngược chiều.
      if (origin.entrySide === 'ne_bridge' || origin.entrySide === 'se_thd') {
        assert.match(
          external,
          origin.entrySide === 'ne_bridge'
            ? /rẽ phải vào Đường Cù Chính Lan/
            : /rẽ trái vào Đường Cù Chính Lan/,
          `${label}: câu rẽ vào Cù Chính Lan từ nút giao chưa đúng chiều thực tế (nhận: "${external}")`,
        );
        assert.match(external, /bệnh viện nằm bên trái/, `${label}: phải nói rõ bệnh viện bên trái`);
        assert.match(gateStep, /rẽ trái/, `${label}: vào cổng từ phía bờ sông phải là rẽ trái`);
        assert.match(
          gateStep,
          /nhường đường cho xe đi ngược chiều/,
          `${label}: rẽ trái qua làn đối diện phải nhắc nhường xe ngược chiều`,
        );
        assert.match(gateStep, /làn đường đối diện/, `${label}: phải nói rõ rẽ trái qua làn đường đối diện`);
        assert.doesNotMatch(gateStep, /rẽ phải/, `${label}: câu rẽ vào cổng bị ngược chiều (nhận: "${gateStep}")`);
      } else {
        // Từ Cầu Hòa Bình / Nguyễn Tri Phương: đi Đông Bắc (−X) trên phần đường sát bệnh viện,
        // bệnh viện bên phải → rẽ phải vào cổng, không cắt làn ngược chiều.
        assert.match(external, /bệnh viện nằm bên phải/, `${label}: phải nói rõ bệnh viện bên phải`);
        if (origin.entrySide === 'sw_ntp') {
          assert.match(
            external,
            /rẽ phải vào Đường Cù Chính Lan/,
            `${label}: từ Nguyễn Tri Phương phải rẽ phải ra Cù Chính Lan (nhận: "${external}")`,
          );
        }
        assert.match(gateStep, /rẽ phải/, `${label}: vào cổng từ phía bệnh viện phải là rẽ phải`);
        assert.doesNotMatch(gateStep, /rẽ trái/, `${label}: câu rẽ vào cổng bị ngược chiều (nhận: "${gateStep}")`);
      }

      if (gateId === 'gate1') {
        assert.match(gateStep, /Cổng số 1/);
        assert.match(gateStep, /Hòn non bộ/);
      } else {
        assert.match(gateStep, /Cổng số 2/);
        assert.match(gateStep, /PKK/);
      }
    }
  }

  // Cổng vành đai: chỉ dẫn vòng qua Trần Hưng Đạo – An Dương Vương, không còn nhắc đảo tam giác.
  for (const origin of APPROACH_ORIGINS) {
    const route = buildRouteFor(APPROACH_ORIGINS.indexOf(origin), 'ĐT', 'gate_rear', 'driving');
    const external = route.steps[0].instruction;
    const gateStep = route.steps.find((s) => s.phase === 'gate')?.instruction ?? '';
    assert.match(external, /Trần Hưng Đạo/);
    if (origin.entrySide === 'ne_bridge') {
      assert.match(external, /đi thẳng vào Đường Trần Hưng Đạo/);
      assert.match(external, /rẽ phải vào Đường An Dương Vương/);
    } else if (origin.entrySide === 'sw_ccl') {
      assert.match(external, /rẽ phải vào Đường Trần Hưng Đạo/);
      assert.match(external, /rẽ phải vào Đường An Dương Vương/);
    } else if (origin.entrySide === 'sw_ntp') {
      assert.match(external, /rẽ phải vào Đường Cù Chính Lan/);
      assert.match(external, /Đường An Dương Vương/);
    } else {
      assert.match(external, /rẽ trái/);
      assert.match(external, /vành đai/);
    }
    assert.ok(!gateStep.includes('Cù Chính Lan'), 'Bước qua Cổng vành đai không được nhắc Cù Chính Lan');
  }
});

test('mọi bước hướng dẫn đều thực tế, không chứa từ ngữ cấm', () => {
  const violations: string[] = [];
  APPROACH_ORIGINS.forEach((origin, originIndex) => {
    for (const block of HOSPITAL_BLOCKS) {
      for (const gateSelection of GATE_SELECTIONS) {
        for (const travelMode of TRAVEL_MODES) {
          const route = buildRouteFor(originIndex, block.id, gateSelection, travelMode);
          const label = `${origin.id}/${block.code}/${gateSelection}/${travelMode}`;
          for (const [index, step] of route.steps.entries()) {
            if (!step.instruction || step.instruction.trim().length < 8) {
              violations.push(`${label} bước ${index + 1}: câu hướng dẫn rỗng`);
            }
            if (BANNED_TERMS.test(step.instruction) || BANNED_EXTRA_TERMS.test(step.instruction)) {
              violations.push(`${label} bước ${index + 1}: "${step.instruction}"`);
            }
          }
          if (!route.parkingGuidance || route.parkingGuidance.trim().length < 10) {
            violations.push(`${label}: thiếu parkingGuidance`);
          } else if (BANNED_TERMS.test(route.parkingGuidance)) {
            violations.push(`${label}: parkingGuidance chứa từ ngữ cấm`);
          }
        }
      }
    }
  });
  assert.deepEqual(
    violations.slice(0, 10),
    [],
    `Hướng dẫn chưa thực tế (${violations.length} vi phạm):\n${violations.slice(0, 10).join('\n')}`,
  );
});

test('xe đi đúng phần đường bên phải trên Đường Cù Chính Lan theo tim đường OSM', () => {
  for (const origin of APPROACH_ORIGINS) {
    const originIndex = APPROACH_ORIGINS.indexOf(origin);
    for (const gateId of ['gate1', 'gate2'] as const) {
      const route = buildRouteFor(originIndex, 'B3', gateId, 'driving');
      const approach = route.local3DPath.slice(0, route.gateSplitIndex + 1);
      const label = `${origin.id}/${gateId}`;
      const riverSide = origin.entrySide === 'ne_bridge' || origin.entrySide === 'se_thd';

      if (riverSide) {
        // Hướng Tây Nam (+X, về trung tâm TP): phần đường bên phải nằm phía bờ sông (+Z so với tim đường).
        const lanePoints = approach.filter((p) => p.x >= -100 && p.x <= -15 && p.z > 114);
        assert.ok(lanePoints.length >= 4, `${label}: phải có đoạn đi trên phần đường phía bờ sông`);
        for (const p of lanePoints) {
          const offset = p.z - cclCenterlineZ(p.x);
          assert.ok(
            offset > 1.5 && offset < 4.5,
            `${label}: điểm (${p.x},${p.z}) phải nằm bên phải tim đường phía bờ sông, lệch ${offset.toFixed(2)} m`,
          );
        }
      } else if (gateId === 'gate1') {
        // Hướng Đông Bắc (−X, đi Hà Nội): phần đường bên phải nằm sát phía bệnh viện (−Z so với tim đường).
        const lanePoints = approach.filter((p) => p.x >= 15 && p.x <= 95 && p.z > 114);
        assert.ok(lanePoints.length >= 5, `${label}: phải có đoạn đi trên phần đường sát bệnh viện`);
        for (const p of lanePoints) {
          const offset = p.z - cclCenterlineZ(p.x);
          assert.ok(
            offset < -1.5 && offset > -4.2,
            `${label}: điểm (${p.x},${p.z}) phải nằm bên phải tim đường phía bệnh viện, lệch ${offset.toFixed(2)} m`,
          );
        }
      } else {
        // Tới Cổng số 2: đoạn thẳng cuối cùng trước khi bắt đầu cung rẽ phải vẫn ở phần đường sát bệnh viện.
        const lanePoints = approach.filter((p) => p.x >= 94 && p.x <= 112 && p.z > 114);
        assert.ok(lanePoints.length >= 3, `${label}: thiếu đoạn thẳng cuối trước cung rẽ vào Cổng số 2`);
        for (const p of lanePoints) {
          const offset = p.z - cclCenterlineZ(p.x);
          assert.ok(
            offset < -1.5 && offset > -4.6,
            `${label}: điểm (${p.x},${p.z}) phải nằm trên phần đường sát bệnh viện trước khi rẽ phải, lệch ${offset.toFixed(2)} m`,
          );
        }
      }
    }
  }
});

test('đường tiếp cận ngoài viện trơn tru, không khúc gấp / U-turn giả tạo, kết thúc đúng ngưỡng cổng', () => {
  const expectedEnd: Record<GateId, LocalPoint> = {
    gate1: { x: -5, z: 105 },
    gate2: { x: 77, z: 105 },
    gate_rear: { x: -96, z: -101 },
  };
  for (const entrySide of ['ne_bridge', 'sw_ccl', 'se_thd', 'sw_ntp'] as const) {
    for (const gateId of ['gate1', 'gate2', 'gate_rear'] as const) {
      const points = buildLocalStreetApproachToGate(entrySide, gateId);
      const label = `${entrySide}→${gateId}`;
      assert.ok(points.length >= 10, `${label}: đường tiếp cận quá ngắn (${points.length} điểm)`);
      const last = points[points.length - 1];
      assert.ok(
        Math.hypot(last.x - expectedEnd[gateId].x, last.z - expectedEnd[gateId].z) < 0.01,
        `${label}: kết thúc tại (${last.x},${last.z}) thay vì ngưỡng cổng (${expectedEnd[gateId].x},${expectedEnd[gateId].z})`,
      );
      // Không có khúc gấp hay đoạn quay đầu: mỗi lần đổi hướng ≤ 45° và không có đoạn dài 0.
      for (const [i, deg] of turnAngles(points).entries()) {
        assert.ok(
          Math.abs(deg) <= 45,
          `${label}: khúc gấp ${deg.toFixed(1)}° tại đỉnh ${i + 1} (${points[i + 1].x},${points[i + 1].z})`,
        );
      }
      for (let i = 1; i < points.length; i++) {
        const seg = Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
        assert.ok(seg > 0.3, `${label}: đoạn ${i} quá ngắn (${seg.toFixed(2)} m)`);
      }
    }
  }
});

test('parkingGuidance hướng dẫn gửi xe thực tế theo phương tiện và đích đến', () => {
  // 1. Xe máy tới khối không phải bãi: gửi PKK ngay bên phải Cổng số 2 rồi đi bộ vào khối.
  for (const block of HOSPITAL_BLOCKS) {
    if ((PARKING_BLOCK_IDS as readonly string[]).includes(block.id)) continue;
    const bike = buildRouteFor(0, block.id, 'auto', 'bike');
    assert.match(
      bike.parkingGuidance ?? '',
      /^Gửi xe tại Nhà để xe máy khách hàng \(PKK\) ngay bên phải Cổng số 2, rồi đi bộ vào khối\./,
      `bike ${block.code}: chưa hướng dẫn gửi PKK đúng thực tế`,
    );
    if (block.preferredGate !== 'gate_rear') {
      assert.equal(bike.gateId, 'gate2', `bike ${block.code}: phải đi Cổng số 2 để vào PKK`);
    }
  }
  for (const code of ['A2', 'B3', 'B4', 'TH', 'B6', 'B9'] as const) {
    const bike = buildRouteFor(0, code, 'auto', 'bike');
    assert.match(bike.parkingGuidance ?? '', /PKK/);
    assert.match(bike.parkingGuidance ?? '', /bên phải Cổng số 2/);
  }

  // 2. Ô tô tới khối không phải PKO: gửi PKO phía sau khu B5–B9 theo trục Đông hoặc trả khách nhanh trước sảnh.
  for (const block of HOSPITAL_BLOCKS) {
    if ((PARKING_BLOCK_IDS as readonly string[]).includes(block.id)) continue;
    const drive = buildRouteFor(0, block.id, 'auto', 'driving');
    assert.match(
      drive.parkingGuidance ?? '',
      /^Gửi xe tại Nhà để xe ô tô \(PKO\) phía sau khu B5–B9 theo trục Đông, hoặc trả khách nhanh trước sảnh\./,
      `driving ${block.code}: chưa hướng dẫn gửi PKO đúng thực tế`,
    );
    assert.ok(!/PKK/.test(drive.parkingGuidance ?? ''), `driving ${block.code}: ô tô không gửi tại PKK`);
  }
  // Khối phía sau (Cổng vành đai): vẫn nêu PKO cho khách, kèm lưu ý khu vực chỉ phục vụ tang lễ & kỹ thuật.
  const rearDrive = buildRouteFor(0, 'ĐT', 'auto', 'driving');
  assert.equal(rearDrive.gateId, 'gate_rear');
  assert.match(rearDrive.parkingGuidance ?? '', /PKO/);
  assert.match(rearDrive.parkingGuidance ?? '', /Cổng vành đai phía sau chỉ phục vụ tang lễ & kỹ thuật/);

  // 3. Đích chính là bãi đỗ xe → hướng dẫn vào thẳng bãi phù hợp phương tiện.
  for (const parkingId of PARKING_BLOCK_IDS) {
    for (const mode of TRAVEL_MODES) {
      const route = buildRouteFor(0, parkingId, 'auto', mode);
      assert.match(
        route.parkingGuidance ?? '',
        /vào thẳng bãi/,
        `${mode} tới ${parkingId}: đích là bãi xe phải hướng dẫn vào thẳng bãi`,
      );
    }
  }
  const bikePkk = buildRouteFor(0, 'PKK', 'auto', 'bike');
  assert.equal(bikePkk.gateId, 'gate2');
  assert.match(bikePkk.parkingGuidance ?? '', /Nhà để xe máy khách hàng \(PKK\) ngay bên phải Cổng số 2/);
  assert.ok(!/PKO/.test(bikePkk.parkingGuidance ?? ''), 'Xe máy tới PKK không cần gửi PKO');

  for (const parkingId of ['PKC1', 'PKC2'] as const) {
    const bike = buildRouteFor(0, parkingId, 'auto', 'bike');
    assert.match(bike.parkingGuidance ?? '', new RegExp(`\\(${parkingId}\\)`));
    assert.match(bike.parkingGuidance ?? '', /Nhà để xe máy cán bộ, nhân viên/);
    assert.match(bike.parkingGuidance ?? '', /vào thẳng bãi/);
    assert.match(bike.parkingGuidance ?? '', /cán bộ, nhân viên/);
  }

  const drivePko = buildRouteFor(0, 'PKO', 'auto', 'driving');
  assert.match(drivePko.parkingGuidance ?? '', /^Đích đến là Nhà để xe ô tô \(PKO\) phía sau khu B5–B9 theo trục Đông — vào thẳng bãi/);
  assert.ok(!/trả khách nhanh/.test(drivePko.parkingGuidance ?? ''), 'Ô tô tới PKO đi thẳng vào bãi, không trả khách rồi bỏ đi');

  // Ô tô tới bãi xe máy: chỉ sang PKO; xe máy tới PKO: chỉ sang PKK.
  for (const parkingId of ['PKK', 'PKC1', 'PKC2'] as const) {
    const drive = buildRouteFor(0, parkingId, 'auto', 'driving');
    assert.match(drive.parkingGuidance ?? '', /chỉ nhận xe máy/);
    assert.match(drive.parkingGuidance ?? '', /vào thẳng bãi Nhà để xe ô tô \(PKO\)/);
  }
  const bikePko = buildRouteFor(0, 'PKO', 'auto', 'bike');
  assert.match(bikePko.parkingGuidance ?? '', /dành cho ô tô/);
  assert.match(bikePko.parkingGuidance ?? '', /PKK/);

  // 4. Đi bộ: không cần gửi xe.
  for (const block of HOSPITAL_BLOCKS) {
    const foot = buildRouteFor(0, block.id, 'auto', 'foot');
    assert.match(foot.parkingGuidance ?? '', /không cần gửi xe/, `foot ${block.code}: cần nói rõ người đi bộ không gửi xe`);
  }
});

test('toàn bộ 33 khối vẫn liên thông từ Cổng số 1, Cổng số 2 và Cổng vành đai', () => {
  for (const block of HOSPITAL_BLOCKS) {
    for (const gateId of ['gate1', 'gate2', 'gate_rear'] as const) {
      const gate = HOSPITAL_GATES[gateId];
      const path = findInternalRoadPath(gate.streetNodeId, block.dropOff.nodeId);
      assert.ok(
        path.length >= 2,
        `${block.code} không có tuyến nội viện từ ${gate.code} (node ${block.dropOff.nodeId})`,
      );
      // Tuyến phải bắt đầu đúng cửa ngõ của cổng và kết thúc đúng điểm đỗ của khối.
      assert.equal(path[0].id, gate.streetNodeId);
      assert.equal(path[path.length - 1].id, block.dropOff.nodeId);
    }
  }
});


test('tim đường tránh các cạnh giật cấp trong bản dựng Blender', () => {
  const nodes = new Map(ROAD_NODES.map(n => [n.id,n]));
  const cross = (ax: number, az: number, bx: number, bz: number) => ax*bz - az*bx;
  const hits: string[] = [];
  for (const [u,v] of INTERNAL_EDGES) {
    const a = nodes.get(u)!, b = nodes.get(v)!;
    for (const [code, points] of Object.entries(fieldFootprints)) {
      points!.forEach(([x,z],i) => {
        const [x2,z2] = points![(i+1) % points!.length];
        const dx = b.x-a.x, dz = b.z-a.z;
        const d = cross(dx,dz,x2-x,z2-z);
        if (Math.abs(d) < 1e-8) return;
        const t = cross(x-a.x,z-a.z,x2-x,z2-z)/d;
        const r = cross(x-a.x,z-a.z,dx,dz)/d;
        if (t >= 0 && t <= 1 && r >= 0 && r <= 1) hits.push(code+' '+u+'–'+v);
      });
    }
  }
  assert.deepEqual(hits, []);
});

test('tuyến quanh hòn non bộ không cắt qua bể bán kính 6 m', () => {
  const nodes = new Map(ROAD_NODES.map(n => [n.id,n]));
  for (const [u,v] of INTERNAL_EDGES) {
    const a = nodes.get(u)!, b = nodes.get(v)!;
    const dx = b.x-a.x, dz = b.z-a.z;
    const t = Math.max(0, Math.min(1, ((-5-a.x)*dx + (80-a.z)*dz)/(dx*dx+dz*dz)));
    assert.ok(Math.hypot(a.x+t*dx+5,a.z+t*dz-80) > 7, u+' '+v);
  }
});
