/**
 * Kiểm thử dữ liệu bãi đỗ xe & hướng dẫn cổng theo phương tiện — `src/data/parkingData.ts`.
 *
 * Chạy: `npx tsx --test src/data/parkingData.test.ts` (hoặc `node --import tsx --test ...`).
 * Không gọi mạng, không đụng dev server.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOSPITAL_BLOCKS,
  HOSPITAL_GATES,
  type GateId,
} from './hospitalData';
import {
  PARKING_ESTIMATE_NOTE,
  PARKING_FACILITIES,
  PARKING_FEE_NOTE,
  PARKING_UNVERIFIED_CONTROLS_NOTE,
  PARKING_WALK_SPEED_M_PER_MIN,
  VEHICLE_GATE_GUIDES,
  VEHICLE_GUIDE_DISCLAIMER,
  getParkingFacility,
  getParkingForGate,
  getParkingForTravel,
  getParkingWalkMinutes,
  type ParkingFacility,
} from './parkingData';

const BLOCK_BY_ID = new Map(HOSPITAL_BLOCKS.map((block) => [block.id, block]));
const GATE_IDS = new Set<string>(Object.keys(HOSPITAL_GATES));
const EXPECTED_PARKING_IDS = ['PKK', 'PKC1', 'PKC2', 'PKO'] as const;
const EXPECTED_MODES = ['car', 'motorbike', 'emergency', 'staff', 'funeral'] as const;

test('PARKING_FACILITIES có đủ 4 bãi PKK, PKC1, PKC2, PKO (không trùng, không thiếu)', () => {
  assert.equal(PARKING_FACILITIES.length, 4);
  assert.deepEqual(
    PARKING_FACILITIES.map((facility) => facility.blockId),
    [...EXPECTED_PARKING_IDS],
  );
  assert.equal(new Set(PARKING_FACILITIES.map((facility) => facility.code)).size, 4);
});

test('mọi blockId của bãi đều tồn tại trong HOSPITAL_BLOCKS và đúng loại dịch vụ', () => {
  for (const facility of PARKING_FACILITIES) {
    const block = BLOCK_BY_ID.get(facility.blockId);
    assert.ok(block, `Khối ${facility.blockId} phải tồn tại trong HOSPITAL_BLOCKS`);
    assert.equal(block.category, 'service', `Khối ${facility.blockId} phải là khối dịch vụ`);
    assert.equal(facility.code, block.code);
    assert.equal(facility.name, block.name);
    assert.ok(facility.shortName.trim().length > 0);
    assert.equal(facility.source, 'so-do-benh-vien');
  }
});

test('mọi gateId (gateIn, gateOut) tồn tại trong HOSPITAL_GATES', () => {
  for (const facility of PARKING_FACILITIES) {
    assert.ok(GATE_IDS.has(facility.gateIn), `gateIn ${facility.gateIn} của ${facility.blockId} phải hợp lệ`);
    assert.ok(GATE_IDS.has(facility.gateOut), `gateOut ${facility.gateOut} của ${facility.blockId} phải hợp lệ`);
  }
});

test('mọi walkTarget.blockId tồn tại trong HOSPITAL_BLOCKS', () => {
  for (const facility of PARKING_FACILITIES) {
    assert.ok(facility.walkTargets.length > 0, `${facility.blockId} phải có walkTargets`);
    for (const target of facility.walkTargets) {
      assert.ok(
        BLOCK_BY_ID.has(target.blockId),
        `walkTarget ${target.blockId} của ${facility.blockId} phải tồn tại trong HOSPITAL_BLOCKS`,
      );
      assert.ok(target.label.trim().length > 0);
      assert.ok(Number.isFinite(target.meters) && target.meters > 0);
      assert.ok(Number.isInteger(target.minutes) && target.minutes >= 1);
      assert.notEqual(target.blockId, facility.blockId, 'không tính chính bãi là đích đi bộ');
    }
  }
});

test('diện tích tính đúng từ block w × d: PKK 399, PKC1 220, PKC2 540, PKO 608 (m²)', () => {
  const expectedAreas: Record<string, number> = {
    PKK: 399,
    PKC1: 220,
    PKC2: 540,
    PKO: 608,
  };
  for (const facility of PARKING_FACILITIES) {
    const block = BLOCK_BY_ID.get(facility.blockId)!;
    assert.equal(facility.areaM2, block.w * block.d, `${facility.blockId}: areaM2 = w × d`);
    assert.equal(facility.areaM2, expectedAreas[facility.blockId], `${facility.blockId}: diện tích kỳ vọng`);
  }
});

test('số tầng, mái che, loại xe, đối tượng khớp dữ liệu sơ đồ', () => {
  const byId = new Map<string, ParkingFacility>(PARKING_FACILITIES.map((f) => [f.blockId, f]));

  const pkk = byId.get('PKK')!;
  assert.equal(pkk.kind, 'motorbike');
  assert.equal(pkk.audience, 'visitor');
  assert.equal(pkk.gateIn, 'gate2');
  assert.equal(pkk.gateOut, 'gate2');
  assert.equal(pkk.covered, true);
  assert.equal(pkk.levels, 1);
  assert.equal(pkk.layout.axis, 'x');
  assert.ok(pkk.layout.rows >= 2 && pkk.layout.rows <= 3);
  assert.ok(pkk.layout.stallWidthM >= 0.9 && pkk.layout.stallWidthM <= 1);

  const pkc1 = byId.get('PKC1')!;
  assert.equal(pkc1.kind, 'motorbike');
  assert.equal(pkc1.audience, 'staff');
  assert.equal(pkc1.gateIn, 'gate1');
  assert.equal(pkc1.gateOut, 'gate1');
  assert.equal(pkc1.covered, true);
  assert.equal(pkc1.levels, 1);
  assert.equal(pkc1.layout.axis, 'x');
  assert.equal(pkc1.layout.rows, 2);
  assert.ok(pkc1.layout.stallWidthM >= 0.85 && pkc1.layout.stallWidthM <= 1);

  const pkc2 = byId.get('PKC2')!;
  assert.equal(pkc2.kind, 'motorbike');
  assert.equal(pkc2.audience, 'staff');
  assert.equal(pkc2.gateIn, 'gate2');
  assert.equal(pkc2.gateOut, 'gate2');
  assert.equal(pkc2.covered, true);
  assert.equal(pkc2.levels, 1);
  assert.equal(pkc2.layout.axis, 'z');
  assert.equal(pkc2.layout.rows, 2);
  assert.ok(pkc2.layout.stallWidthM >= 0.85 && pkc2.layout.stallWidthM <= 1);

  const pko = byId.get('PKO')!;
  assert.equal(pko.kind, 'car');
  assert.equal(pko.audience, 'both');
  assert.equal(pko.covered, true);
  assert.equal(pko.levels, 3);
  assert.equal(pko.levels, BLOCK_BY_ID.get('PKO')!.floors);
  assert.equal(pko.layout.axis, 'x');
  assert.equal(pko.layout.rows, 2);
  assert.equal(pko.layout.stallWidthM, 2.5);

  // Cổng vào ưu tiên của từng bãi khớp preferredGate trong sơ đồ khối.
  for (const facility of PARKING_FACILITIES) {
    const block = BLOCK_BY_ID.get(facility.blockId)!;
    if (facility.blockId === 'PKO') {
      // Sơ đồ khối ghi gate2; hướng dẫn ô tô tạm theo Cổng 1 — phải ghi rõ trong gateNote.
      assert.equal(block.preferredGate, 'gate2');
      assert.equal(facility.gateIn, 'gate1');
      assert.match(facility.gateNote ?? '', /gate2/);
      assert.match(facility.gateNote ?? '', /Cổng số 1/);
      assert.match(facility.gateNote ?? '', /chưa được khảo sát/);
    } else {
      assert.equal(facility.gateIn, block.preferredGate);
    }
  }
});

test('sức chứa ước tính đúng khoảng nghiên cứu và capacityNote chứa "ước tính"', () => {
  const byId = new Map<string, ParkingFacility>(PARKING_FACILITIES.map((f) => [f.blockId, f]));
  assert.equal(byId.get('PKK')!.estimatedCapacity, 140);
  assert.equal(byId.get('PKC1')!.estimatedCapacity, 75);
  assert.equal(byId.get('PKC2')!.estimatedCapacity, 170);
  assert.equal(byId.get('PKO')!.estimatedCapacity, 50);
  assert.match(byId.get('PKO')!.capacityNote, /40–60/);

  for (const facility of PARKING_FACILITIES) {
    assert.ok(Number.isInteger(facility.estimatedCapacity) && facility.estimatedCapacity > 0);
    assert.match(
      facility.capacityNote,
      /ước tính/i,
      `${facility.blockId}: capacityNote phải ghi rõ là ước tính`,
    );
    assert.match(facility.capacityNote, /chưa khảo sát thực địa/i);
    assert.ok(facility.capacityNote.includes(PARKING_ESTIMATE_NOTE));
    assert.ok(facility.capacityNote.includes(PARKING_UNVERIFIED_CONTROLS_NOTE));
  }
});

test('note trung tính: không chứa giá tiền/giờ gửi xe/thẻ từ cụ thể', () => {
  // Giá tiền cụ thể: số + đ/₫/đồng/vnd; giờ dạng HH:MM; hoặc từ khoá phí/thẻ khi chưa có nguồn.
  const forbiddenNote =
    /(\d[\d.,]*\s*(?:đ|₫|đồng|vnd)\b)|miễn phí|giá vé|thẻ từ|thẻ xe|\d{1,2}:\d{2}|06:30|19:00|thu phí|đồng\/lượt/i;
  for (const facility of PARKING_FACILITIES) {
    assert.equal(facility.note, PARKING_FEE_NOTE);
    assert.match(facility.note, /Mức phí và hình thức gửi xe theo quy định hiện hành của bệnh viện/);
    assert.match(facility.note, /0353\.919\.595/);
    assert.doesNotMatch(
      facility.note,
      forbiddenNote,
      `${facility.blockId}: note không được bịa giá tiền/giờ/thẻ`,
    );
  }
  assert.doesNotMatch(PARKING_FEE_NOTE, forbiddenNote);
});

test('không có trường nào khác trong bãi chứa giá tiền/giờ gửi xe cụ thể', () => {
  const forbidden = /(\d[\d.,]*\s*(?:đ(?!ường|ể|ến|ạo|i|ã|ây)\b|₫|đồng\b|vnd))|(\b\d{1,2}:\d{2}\b)|thẻ từ|giá vé|miễn phí|06:30|19:00/i;
  for (const facility of PARKING_FACILITIES) {
    const texts = [
      facility.name,
      facility.shortName,
      facility.capacityNote,
      facility.note,
      facility.gateNote ?? '',
      ...facility.walkTargets.map((t) => t.label),
    ];
    for (const text of texts) {
      assert.doesNotMatch(text, forbidden, `${facility.blockId}: "${text}" chứa thông tin phí/giờ/thẻ chưa xác minh`);
    }
  }
});

test('lối đi bộ ước tính đúng theo nghiên cứu 05 (PKK, PKC1, PKC2, PKO)', () => {
  const byId = new Map<string, ParkingFacility>(PARKING_FACILITIES.map((f) => [f.blockId, f]));
  const metersOf = (facility: ParkingFacility, blockId: string): number | undefined =>
    facility.walkTargets.find((target) => target.blockId === blockId)?.meters;

  // PKK
  assert.equal(metersOf(byId.get('PKK')!, 'TH'), 42);
  assert.equal(metersOf(byId.get('PKK')!, 'ST'), 37);
  assert.equal(metersOf(byId.get('PKK')!, 'B3'), 64);
  assert.ok(Math.abs((metersOf(byId.get('PKK')!, 'A1') ?? 0) - 10) <= 5);
  assert.equal(metersOf(byId.get('PKK')!, 'B6'), 91);
  assert.equal(metersOf(byId.get('PKK')!, 'A2'), 126);
  assert.equal(getParkingWalkMinutes(byId.get('PKK')!, 'A2'), 2);
  assert.equal(getParkingWalkMinutes(byId.get('PKK')!, 'TH'), 1);

  // PKC1
  for (const id of ['B8', 'B12', 'KD']) {
    assert.ok((metersOf(byId.get('PKC1')!, id) ?? 0) > 0, `PKC1 phải có walkTarget ${id}`);
  }

  // PKC2
  for (const id of ['A1', 'B6', 'B13']) {
    assert.ok((metersOf(byId.get('PKC2')!, id) ?? 0) > 0, `PKC2 phải có walkTarget ${id}`);
  }

  // PKO
  assert.equal(metersOf(byId.get('PKO')!, 'B9'), 53);
  assert.equal(metersOf(byId.get('PKO')!, 'B5'), 79);
  assert.equal(metersOf(byId.get('PKO')!, 'B13'), 82);
  assert.equal(metersOf(byId.get('PKO')!, 'B7'), 132);
  assert.equal(metersOf(byId.get('PKO')!, 'B3'), 235);
  assert.equal(getParkingWalkMinutes(byId.get('PKO')!, 'B7'), 2);
  assert.equal(getParkingWalkMinutes(byId.get('PKO')!, 'B3'), 3);
  assert.equal(getParkingWalkMinutes(byId.get('PKO')!, 'A2'), null);

  // minutes nhất quán với meters theo tốc độ đi bộ 75 m/phút (làm tròn, tối thiểu 1).
  for (const facility of PARKING_FACILITIES) {
    for (const target of facility.walkTargets) {
      const expected = Math.max(1, Math.round(target.meters / PARKING_WALK_SPEED_M_PER_MIN));
      assert.equal(target.minutes, expected, `${facility.blockId} → ${target.blockId}`);
    }
  }
});

test('VEHICLE_GATE_GUIDES có đủ 5 nhóm phương tiện, gate hợp lệ, ghi rõ theo sơ đồ/chưa khảo sát', () => {
  assert.equal(VEHICLE_GATE_GUIDES.length, 5);
  assert.deepEqual(
    VEHICLE_GATE_GUIDES.map((guide) => guide.mode),
    [...EXPECTED_MODES],
  );

  for (const guide of VEHICLE_GATE_GUIDES) {
    assert.ok(guide.label.trim().length > 0);
    assert.ok(GATE_IDS.has(guide.gateId), `${guide.mode}: gateId ${guide.gateId} phải hợp lệ`);
    assert.equal(guide.gateName, HOSPITAL_GATES[guide.gateId as GateId].name);
    if (guide.parkingBlockId !== undefined) {
      assert.ok(
        (EXPECTED_PARKING_IDS as readonly string[]).includes(guide.parkingBlockId),
        `${guide.mode}: parkingBlockId ${guide.parkingBlockId} phải là bãi hợp lệ`,
      );
    }
    assert.match(guide.summary, /theo sơ đồ bệnh viện, chưa có khảo sát thực địa/i);
    assert.ok(guide.detail.includes(VEHICLE_GUIDE_DISCLAIMER));
    assert.match(guide.detail, /theo sơ đồ bệnh viện, chưa có khảo sát thực địa/i);
    assert.doesNotMatch(guide.detail, /(\d[\d.,]*\s*(?:₫|đồng\b|vnd\b))|\b\d{1,2}:\d{2}\b|giá vé|thẻ từ/i);
  }

  const byMode = new Map(VEHICLE_GATE_GUIDES.map((guide) => [guide.mode, guide]));
  assert.equal(byMode.get('car')!.gateId, 'gate1');
  assert.equal(byMode.get('car')!.parkingBlockId, 'PKO');
  assert.match(byMode.get('car')!.summary, /PKO/);
  assert.match(byMode.get('car')!.summary, /trả khách/i);

  assert.equal(byMode.get('motorbike')!.gateId, 'gate2');
  assert.equal(byMode.get('motorbike')!.parkingBlockId, 'PKK');

  assert.equal(byMode.get('emergency')!.gateId, 'gate1');
  assert.match(byMode.get('emergency')!.detail, /rẽ trái/);
  assert.match(byMode.get('emergency')!.detail, /B4/);

  assert.equal(byMode.get('staff')!.parkingBlockId, 'PKC1');
  assert.match(byMode.get('staff')!.detail, /PKC1/);
  assert.match(byMode.get('staff')!.detail, /PKC2/);

  assert.equal(byMode.get('funeral')!.gateId, 'gate_rear');
  assert.match(byMode.get('funeral')!.detail, /Trần Hưng Đạo/);
  assert.match(byMode.get('funeral')!.detail, /Đường vành đai/);
});

test('getParkingFacility tra cứu đúng và trả undefined với mã không tồn tại', () => {
  for (const id of EXPECTED_PARKING_IDS) {
    assert.equal(getParkingFacility(id)?.blockId, id);
  }
  assert.equal(getParkingFacility('A2'), undefined);
  assert.equal(getParkingFacility('pkk'), undefined);
  assert.equal(getParkingFacility(''), undefined);
});

test("getParkingForTravel('bike') trả PKK cho khách; ('driving') trả PKO; ('foot') trả null", () => {
  assert.equal(getParkingForTravel('bike')?.blockId, 'PKK');
  for (const destination of ['A2', 'B3', 'B4', 'TH', 'ST', 'B6', 'B8', 'PKO', 'PKK', undefined]) {
    assert.equal(
      getParkingForTravel('bike', destination)?.blockId,
      'PKK',
      `bike tới ${String(destination)} phải gửi PKK`,
    );
  }
  // CBNV đích là bãi xe máy CBNV → trả đúng bãi đó.
  assert.equal(getParkingForTravel('bike', 'PKC1')?.blockId, 'PKC1');
  assert.equal(getParkingForTravel('bike', 'PKC2')?.blockId, 'PKC2');

  assert.equal(getParkingForTravel('driving')?.blockId, 'PKO');
  for (const destination of ['A2', 'B3', 'B9', 'TH', undefined]) {
    assert.equal(getParkingForTravel('driving', destination)?.kind, 'car');
    assert.equal(getParkingForTravel('driving', destination)?.blockId, 'PKO');
  }

  assert.equal(getParkingForTravel('foot'), null);
  assert.equal(getParkingForTravel('foot', 'A2'), null);
});

test('getParkingForGate lọc đúng theo cổng vào/ra', () => {
  assert.deepEqual(getParkingForGate('gate1').map((f) => f.blockId).sort(), ['PKC1', 'PKO']);
  assert.deepEqual(getParkingForGate('gate2').map((f) => f.blockId).sort(), ['PKC2', 'PKK']);
  assert.deepEqual(getParkingForGate('gate_rear'), []);
  assert.deepEqual(
    getParkingForGate('gate1').map((f) => f.blockId).sort(),
    PARKING_FACILITIES.filter((f) => f.gateIn === 'gate1' || f.gateOut === 'gate1')
      .map((f) => f.blockId)
      .sort(),
  );
});

test('getParkingWalkMinutes trả phút ước tính hoặc null khi không có đích', () => {
  const pkk = getParkingFacility('PKK')!;
  assert.equal(getParkingWalkMinutes(pkk, 'A2'), 2);
  assert.equal(getParkingWalkMinutes(pkk, 'B9'), null);
  assert.equal(getParkingWalkMinutes(pkk, 'khong-ton-tai'), null);
  const pko = getParkingFacility('PKO')!;
  assert.equal(getParkingWalkMinutes(pko, 'B9'), 1);
  assert.equal(getParkingWalkMinutes(pko, 'B3'), 3);
});
