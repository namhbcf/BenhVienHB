import test from 'node:test';
import assert from 'node:assert/strict';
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
  findInternalRoadPath,
  resolveGateForBlock,
} from './campusRouting';
import type { LocalPoint } from './geoProjection';

/**
 * Test hình học cho mạng routing nội viện:
 *  - không cạnh/đoạn tuyến 3D nào cắt xuyên footprint khối nhà (lề an toàn 0.5 m);
 *  - chọn cổng theo phương tiện đúng ma trận nghiệp vụ;
 *  - tổng khoảng cách các bước khớp totalDistanceMeters;
 *  - hướng dẫn Cổng vành đai hợp lý từ mọi hướng tới;
 *  - toàn bộ 33 khối vẫn liên thông.
 */

const SAFETY_MARGIN_METERS = 0.5;
const APPROACH_TRIM_METERS = 2;

const TRAVEL_MODES = ['driving', 'bike', 'foot'] as const;
const GATE_SELECTIONS: readonly (GateId | 'auto')[] = ['auto', 'gate1', 'gate2', 'gate_rear'];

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
    const overlap = segmentRectOverlap(from.x, from.z, to.x, to.z, blockRect(block));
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
    // Ô tô: Cổng số 1, riêng khối ưu tiên Cổng vành đai thì giữ nguyên.
    const drivingGate = resolveGateForBlock(block, 'auto', 'driving');
    assert.equal(
      drivingGate,
      block.preferredGate === 'gate_rear' ? 'gate_rear' : 'gate1',
      `driving ${block.code} chọn sai cổng: ${drivingGate}`,
    );

    // Xe máy: Cổng số 2 nếu khối vốn ưu tiên Cổng số 2, ngược lại Cổng số 1.
    const bikeGate = resolveGateForBlock(block, 'auto', 'bike');
    assert.equal(
      bikeGate,
      block.preferredGate === 'gate2' ? 'gate2' : 'gate1',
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
  // Khối phía sau (Nhà Đại Thể) vẫn đi Cổng vành đai khi lái ô tô.
  assert.equal(buildRouteFor(0, 'ĐT', 'auto', 'driving').gateId, 'gate_rear');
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

  // Hướng đã ở sẵn Trần Hưng Đạo thì hướng dẫn rẽ thẳng vào Đường vành đai.
  const thdOriginIndex = APPROACH_ORIGINS.findIndex((o) => o.entrySide === 'se_thd');
  assert.ok(thdOriginIndex >= 0);
  const thdRoute = buildRouteFor(thdOriginIndex, rearGateBlocks[0].id, 'gate_rear', 'driving');
  assert.match(thdRoute.steps[0].instruction, /Trần Hưng Đạo/);
  assert.doesNotMatch(thdRoute.steps[0].instruction, /An Dương Vương/);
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
