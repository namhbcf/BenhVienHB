/**
 * Kiểm thử tính toàn vẹn nội dung của Sổ tay chỉ dẫn 3D — Bệnh viện Đa khoa Hòa Bình.
 *
 * Phạm vi:
 * 1. Tour tham quan 3D (GUIDED_3D_TOUR_STOPS) ↔ nguồn chuẩn `src/data/hospitalData.ts`
 *    (camera preset, mã khối, tầng/khoa trong floorDetails).
 * 2. Quy trình khám 4 bước & mốc lịch sử: thông tin trung thực, không còn nội dung
 *    chưa xác minh (thanh toán QR, kiosk, "hàng nghìn kỹ thuật"...).
 * 3. Dữ liệu chết đã dọn: không còn catalog video YouTube / đối tác / y tế số.
 * 4. Hướng dẫn tĩnh trong các tệp nguồn: không còn VietQR, bảng giá tự đặt, mã phiếu giả,
 *    đối tác chưa kiểm chứng; nút cấp cứu gọi 115.
 * 5. partnersData.ts: ánh xạ thời tiết WMO → hiệu ứng 3D và nhãn tiếng Việt.
 *
 * Chạy: node --import tsx --test src/data/contentIntegrity.test.ts (hoặc `npm test`).
 * Không gọi mạng.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CAMERA_PRESETS,
  DEPARTMENT_BLOCK_MAP,
  HOSPITAL_BLOCKS,
  HOSPITAL_GATES,
  getBlockById,
  type HospitalBlock,
} from './hospitalData';
import * as youtubeVideosModule from './youtubeVideos';
import {
  GUIDED_3D_TOUR_STOPS,
  HOSPITAL_HISTORY_MILESTONES,
  PATIENT_CHECKUP_STEPS,
  type GuidedTourStop,
} from './youtubeVideos';
import * as partnersModule from './partnersData';
import {
  getWeatherEffectLabel,
  mapWeatherCodeTo3DEffect,
  type Weather3DEffect,
} from './partnersData';
import {
  PATIENT_JOURNEY_INSURANCE_NOTES,
  buildPatientJourney,
} from '../utils/patientJourney';
import { getBlockOperatingInfo } from '../utils/operatingHours';

function readSource(relativeToTestDir: string): string {
  return readFileSync(new URL(relativeToTestDir, import.meta.url), 'utf8');
}

// ============================================================================
// Tiện ích dùng chung cho các heuristic kiểm tra nội dung tour
// ============================================================================

const BLOCK_BY_ID = new Map<string, HospitalBlock>(HOSPITAL_BLOCKS.map((b) => [b.id, b]));
const VALID_BLOCK_IDS = new Set(BLOCK_BY_ID.keys());
const BLOCK_CODES_LONGEST_FIRST = Array.from(new Set(HOSPITAL_BLOCKS.map((b) => b.code))).sort(
  (a, b) => b.length - a.length || a.localeCompare(b, 'vi'),
);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Quét mọi lần xuất hiện của một mã khối hợp lệ (kèm vị trí ký tự đầu của mã). */
const CODE_SCAN_PATTERN = new RegExp(
  `(?:^|[^\\p{L}\\p{N}])(${BLOCK_CODES_LONGEST_FIRST.map(escapeRegExp).join('|')})(?=$|[^\\p{L}\\p{N}])`,
  'gu',
);

interface CodeHit {
  code: string;
  index: number;
}

function findBlockCodeHits(text: string): CodeHit[] {
  const hits: CodeHit[] = [];
  for (const match of text.matchAll(CODE_SCAN_PATTERN)) {
    const code = match[1];
    // match[0] gồm ký tự phân cách phía trước + mã; mã nằm ở cuối match[0].
    hits.push({ code, index: (match.index ?? 0) + match[0].length - code.length });
  }
  return hits;
}

interface FloorMention {
  /** Số tầng được nhắc, ví dụ "Tầng 1" → 1 (chỉ nhận số nguyên, không nhận "Tầng 3–4" thành 34). */
  floor: number;
  /** Vị trí ký tự đầu của chữ "Tầng". */
  index: number;
  raw: string;
}

/** Tìm các cụm "Tầng N" / "tầng N" (chữ N viết hoa hoặc thường) trong văn bản. */
const FLOOR_SCAN_PATTERN = /(^|[^\p{L}])([Tt]ầng\s+(\d+))(?!\d)/gu;

function findFloorMentions(text: string): FloorMention[] {
  const mentions: FloorMention[] = [];
  for (const match of text.matchAll(FLOOR_SCAN_PATTERN)) {
    mentions.push({
      floor: Number(match[3]),
      index: (match.index ?? 0) + match[1].length,
      raw: match[2],
    });
  }
  return mentions;
}

/**
 * Gán một lần nhắc "Tầng N" cho khối nhà được nhắc ngay cạnh nó (trong bán kính 30 ký tự).
 * Nếu không có mã khối nào ở gần (ví dụ tour đang mô tả chính khối của nó), dùng blockId của tour.
 */
const FLOOR_ATTRIBUTION_WINDOW_CHARS = 30;

function attributeFloorMention(
  hits: CodeHit[],
  mention: FloorMention,
  fallbackBlockId: string | undefined,
): string | undefined {
  let nearest: { code: string; distance: number } | null = null;
  for (const hit of hits) {
    if (!VALID_BLOCK_IDS.has(hit.code)) continue;
    const distance = Math.abs(hit.index - mention.index);
    if (distance <= FLOOR_ATTRIBUTION_WINDOW_CHARS && (nearest === null || distance < nearest.distance)) {
      nearest = { code: hit.code, distance };
    }
  }
  return nearest?.code ?? fallbackBlockId;
}

function tourText(stop: GuidedTourStop): string {
  return [stop.title, stop.subtitle, stop.description].join('. ');
}

/** Lấy đoạn văn bản ứng với một tầng được nhắc tới (từ "Tầng N" đến lần nhắc "Tầng M" kế tiếp). */
function floorSegment(text: string, floor: number): string {
  const match = new RegExp(`Tầng\\s+${floor}(?!\\d)`).exec(text);
  if (!match) return '';
  const rest = text.slice(match.index);
  const next = /Tầng\s+\d/.exec(rest.slice(1));
  return next ? rest.slice(0, next.index + 1) : rest;
}

function tourById(id: string): GuidedTourStop {
  const stop = GUIDED_3D_TOUR_STOPS.find((s) => s.id === id);
  assert.ok(stop, `Không tìm thấy điểm dừng tour ${id}`);
  return stop;
}

function blockById(id: string): HospitalBlock {
  const block = BLOCK_BY_ID.get(id);
  assert.ok(block, `Không tìm thấy khối ${id}`);
  return block;
}

/** Mọi khoa/phòng trong floorDetails của một khối (đã gộp chuỗi để so khớp nhanh). */
function floorDepartmentsText(block: HospitalBlock, floor?: number): string {
  return block.floorDetails
    .filter((f) => floor === undefined || f.floor === floor)
    .flatMap((f) => f.departments)
    .join(' | ');
}

// ============================================================================
// 1. Camera preset & mã khối của 6 điểm dừng tour
// ============================================================================

test('mọi cameraPreset và blockId của tour đều tồn tại trong hospitalData', () => {
  const presetIds = new Set(CAMERA_PRESETS.map((p) => p.id));

  const invalid: string[] = [];
  for (const stop of GUIDED_3D_TOUR_STOPS) {
    if (stop.cameraPreset !== undefined && !presetIds.has(stop.cameraPreset)) {
      invalid.push(`tour ${stop.id} → "${stop.cameraPreset}"`);
    }
    if (stop.blockId !== undefined && !VALID_BLOCK_IDS.has(stop.blockId)) {
      invalid.push(`tour ${stop.id} → blockId "${stop.blockId}"`);
    }
  }
  assert.deepEqual(invalid, [], `Tour tham chiếu dữ liệu không tồn tại: ${invalid.join('; ')}`);

  // Mã cũ 'b3b8b6' không còn tồn tại trong CAMERA_PRESETS và không được dùng ở bất kỳ điểm dừng nào.
  assert.equal(presetIds.has('b3b8b6'), false);
  assert.equal(GUIDED_3D_TOUR_STOPS.some((s) => s.cameraPreset === 'b3b8b6'), false);

  // 3 điểm dừng cụm B3–B8–B6 dùng đúng preset 'cluster_b3_b8_b6'.
  assert.equal(
    GUIDED_3D_TOUR_STOPS.filter((s) => s.cameraPreset === 'cluster_b3_b8_b6').length,
    3,
    'Phải có đúng 3 điểm dừng tour dùng cameraPreset cluster_b3_b8_b6',
  );
  assert.deepEqual(
    GUIDED_3D_TOUR_STOPS.filter((s) => s.cameraPreset === 'cluster_b3_b8_b6').map((s) => s.id),
    ['tour-b3', 'tour-b8', 'tour-b6'],
  );
  assert.ok(presetIds.has('cluster_b3_b8_b6'));

  // Tour toàn cảnh không gắn khối nào; các tour còn lại đều gắn khối hợp lệ.
  assert.equal(GUIDED_3D_TOUR_STOPS.length, 6);
  assert.equal(tourById('tour-overview').blockId, undefined);
  assert.equal(tourById('tour-b3').blockId, 'B3');
  assert.equal(tourById('tour-b8').blockId, 'B8');
  assert.equal(tourById('tour-b6').blockId, 'B6');
  assert.equal(tourById('tour-b7b5').blockId, 'B7');
});

// ============================================================================
// 2. Heuristic: "Tầng N" trong lời dẫn tour phải khớp floorDetails của khối
// ============================================================================

test('mọi cụm "Tầng N" trong lời dẫn tour đều khớp floorDetails của khối được nhắc', () => {
  const problems: string[] = [];
  let checkedMentions = 0;

  for (const stop of GUIDED_3D_TOUR_STOPS) {
    const text = tourText(stop);
    const hits = findBlockCodeHits(text);
    for (const mention of findFloorMentions(text)) {
      checkedMentions += 1;
      const blockId = attributeFloorMention(hits, mention, stop.blockId);
      if (!blockId) {
        problems.push(`tour ${stop.id}: nhắc "${mention.raw}" nhưng không xác định được khối`);
        continue;
      }
      const block = BLOCK_BY_ID.get(blockId);
      if (!block) {
        problems.push(`tour ${stop.id}: nhắc "${mention.raw}" gắn với khối không tồn tại "${blockId}"`);
        continue;
      }
      const floors = block.floorDetails.map((f) => f.floor).sort((a, b) => a - b);
      if (!floors.includes(mention.floor)) {
        problems.push(
          `tour ${stop.id}: nhắc "${mention.raw}" tại khối ${block.code}, nhưng floorDetails chỉ có tầng [${floors.join(', ')}]`,
        );
      }
    }
  }

  assert.deepEqual(problems, [], `Lời dẫn nhắc tầng không khớp dữ liệu chuẩn:\n- ${problems.join('\n- ')}`);
  // Chống test "rỗng": heuristic phải thực sự quét được các lần nhắc tầng (tour-b3: 4, tour-b8: 5, tour-b7b5: 2).
  assert.ok(checkedMentions >= 10, `Heuristic chỉ quét được ${checkedMentions} lần nhắc tầng — hãy kiểm tra lại regex`);
});

// ============================================================================
// 3. Các mâu thuẫn nội dung cụ thể đã được sửa (đối chiếu floorDetails + DEPARTMENT_BLOCK_MAP)
// ============================================================================

test('Y học cổ truyền: tour-b7b5 chỉ đúng Nhà B13 (không còn "B7–B9"); Nội tim mạch ở Tầng 4 Nhà B7', () => {
  const stop = tourById('tour-b7b5');
  const text = tourText(stop);

  assert.deepEqual(DEPARTMENT_BLOCK_MAP['Khoa Y, dược học cổ truyền'], {
    blockId: 'B13',
    floorLabel: 'Tầng 1–3',
  });
  assert.ok(/cổ truyền/i.test(floorDepartmentsText(blockById('B13'))));
  assert.equal(/cổ truyền/i.test(floorDepartmentsText(blockById('B7'))), false);
  assert.equal(/cổ truyền/i.test(floorDepartmentsText(blockById('B9'))), false);

  assert.match(stop.description, /Y, dược học cổ truyền[^.]*B13/);
  assert.doesNotMatch(text, /Y học cổ truyền\s*\(B7\s*[–-]\s*B9\)/);
  assert.doesNotMatch(text, /cổ truyền[^.]*B7\s*[–-]\s*B9/);
  // Tour vẫn giữ đúng các khối còn lại trong cụm: B7 (tim mạch, lọc máu), B9 (lọc máu), B5 (ung bướu).
  for (const code of ['B7', 'B9', 'B5']) {
    assert.ok(findBlockCodeHits(text).some((h) => h.code === code), `tour-b7b5 phải còn nhắc ${code}`);
  }

  // Khoa Nội tim mạch chỉ nằm ở Tầng 4 Nhà B7 (không phải Tầng 3–4).
  assert.deepEqual(DEPARTMENT_BLOCK_MAP['Khoa Nội tim mạch'], {
    blockId: 'B7',
    floorLabel: 'Tầng 4',
  });
  const b7 = blockById('B7');
  assert.ok(floorDepartmentsText(b7, 4).includes('Khoa Nội tim mạch'));
  assert.equal(/Nội tim mạch/.test(floorDepartmentsText(b7, 3)), false);
  assert.match(stop.description, /Nội tim mạch \(Tầng 4 Nhà B7\)/);
});

test('tour-b3 mô tả Nhà B3 đủ 4 tầng đúng chuyên khoa từng tầng', () => {
  const b3 = blockById('B3');
  assert.equal(b3.floors, 4);
  assert.equal(b3.floorDetails.length, 4);
  assert.deepEqual(
    b3.floorDetails.map((f) => f.floor).sort((a, b) => a - b),
    [1, 2, 3, 4],
  );

  const stop = tourById('tour-b3');
  const text = tourText(stop);

  assert.match(stop.description, /4 tầng/);
  assert.doesNotMatch(text, /\b3 tầng\b/);
  for (const floor of [1, 2, 3, 4]) {
    assert.ok(floorSegment(text, floor).length > 0, `tour-b3 phải nhắc Tầng ${floor}`);
  }

  // Tầng 1: Chẩn đoán hình ảnh (CĐHA) & Nội soi tiêu hóa – Thăm dò chức năng.
  const floor1 = floorSegment(stop.description, 1);
  assert.match(floor1, /Chẩn đoán hình ảnh/);
  assert.match(floor1, /Nội soi/);
  assert.doesNotMatch(floor1, /Hồi sức tích cực|Phẫu thuật Gây mê/);

  // Tầng 2: Hóa sinh, Vi sinh, Huyết học.
  const floor2 = floorSegment(stop.description, 2);
  for (const dept of ['Hóa sinh', 'Vi sinh', 'Huyết học']) {
    assert.ok(floor2.includes(dept), `Tầng 2 của tour-b3 phải nhắc ${dept}`);
  }
  assert.doesNotMatch(floor2, /Hồi sức tích cực|Phẫu thuật/);
  assert.ok(floorDepartmentsText(b3, 2).includes('Khoa Hóa sinh'));
  assert.ok(floorDepartmentsText(b3, 2).includes('Khoa Vi sinh'));
  assert.ok(floorDepartmentsText(b3, 2).includes('Khoa Huyết học'));

  // Tầng 3: Hồi sức tích cực 1 & 2 (ICU 1–2).
  const floor3 = floorSegment(stop.description, 3);
  assert.match(floor3, /Hồi sức tích cực 1/);
  assert.match(floor3, /Hồi sức tích cực 2/);
  assert.match(floor3, /ICU/);
  assert.doesNotMatch(floor3, /Phẫu thuật|Hóa sinh|Chẩn đoán hình ảnh/);
  assert.ok(floorDepartmentsText(b3, 3).includes('Khoa Hồi sức tích cực 1'));
  assert.ok(floorDepartmentsText(b3, 3).includes('Khoa Hồi sức tích cực 2'));

  // Tầng 4: Phẫu thuật Gây mê hồi sức.
  const floor4 = floorSegment(stop.description, 4);
  assert.match(floor4, /Phẫu thuật Gây mê hồi sức/);
  assert.doesNotMatch(floor4, /ICU|Hóa sinh|Chẩn đoán hình ảnh/);
  assert.ok(floorDepartmentsText(b3, 4).includes('Khoa Phẫu thuật gây mê hồi sức'));

  // Phụ đề không còn liệt kê sai "CĐHA · Xét nghiệm · Phẫu thuật" như danh sách tầng.
  assert.match(stop.subtitle, /4 tầng/);
});

test('tour-b8 không còn ghép "Ngoại thần kinh – Ung bướu"; Ung bướu thuộc Nhà B5', () => {
  assert.deepEqual(DEPARTMENT_BLOCK_MAP['Khoa Ung bướu'], { blockId: 'B5', floorLabel: 'Tầng 1–6' });
  assert.deepEqual(DEPARTMENT_BLOCK_MAP['Khoa Ngoại thần kinh'], {
    blockId: 'B8',
    floorLabel: 'Tầng 5',
  });

  const b8 = blockById('B8');
  assert.ok(floorDepartmentsText(b8, 5).includes('Khoa Ngoại thần kinh'));
  assert.equal(/Ung bướu/i.test(floorDepartmentsText(b8)), false, 'Không tầng nào của B8 là Ung bướu');
  assert.ok(/Ung bướu/.test(floorDepartmentsText(blockById('B5'))));

  const stop = tourById('tour-b8');
  const text = tourText(stop);
  assert.equal(stop.blockId, 'B8');
  assert.doesNotMatch(text, /Ngoại thần kinh\s*[–—-]\s*Ung bướu/);
  assert.doesNotMatch(stop.title, /Ung bướu/);
  assert.match(stop.description, /Ngoại thần kinh/);
  // Nếu mô tả nhắc Ung bướu thì phải chỉ rõ tòa Nhà B5.
  assert.match(stop.description, /Ung bướu[^.]*B5/);
  assert.match(stop.description, /B5/);

  // Các tầng của B8 trong tour khớp floorDetails (kiểm tra câu mô tả ngay sau nhãn "Tầng N",
  // dừng ở dấu chấm câu để không lẫn với câu ghi chú về Khoa Ung bướu ở Nhà B5).
  const floorClause = (floor: number): string => floorSegment(stop.description, floor).split('.')[0];
  assert.match(floorClause(1), /Phục hồi chức năng/);
  assert.match(floorClause(2), /Chấn thương chỉnh hình/);
  assert.match(floorClause(3), /tiết niệu/i);
  assert.match(floorClause(4), /Ngoại tổng hợp/);
  assert.match(floorClause(5), /Ngoại thần kinh/);
  assert.doesNotMatch(floorClause(5), /Ung bướu/);
});

// ============================================================================
// 4. Sửa nội dung tour Cổng 1 theo thực tế đường Cù Chính Lan không dải phân cách
// ============================================================================

test('tour Cổng 1: đường Cù Chính Lan hai chiều không dải phân cách, rẽ tại cổng; khoảng cách ~450 m', () => {
  const gate1 = tourById('tour-gate1');
  const gateText = tourText(gate1).toLowerCase();

  assert.match(gateText, /hai chiều/);
  assert.match(gateText, /không có dải phân cách/);
  assert.match(gateText, /cổng số 1/);
  // Không còn câu sai "rẽ trực tiếp qua điểm mở dải phân cách".
  assert.doesNotMatch(gateText, /điểm mở dải phân cách/);
  assert.doesNotMatch(gateText, /qua dải phân cách/);
  assert.doesNotMatch(gateText, /rẽ trực tiếp qua/);
  // Mọi lần nhắc "dải phân cách" trong toàn bộ tour phải là phủ định "không có dải phân cách".
  for (const stop of GUIDED_3D_TOUR_STOPS) {
    const stripped = tourText(stop).toLowerCase().replace(/không có dải phân cách/g, '');
    assert.doesNotMatch(stripped, /dải phân cách/, `tour ${stop.id} còn nhắc dải phân cách khẳng định`);
  }

  // Khoảng cách tới Cầu Hữu Nghị thống nhất ~450 m (khớp hospitalData subtitle), không còn "chưa đầy 300 m".
  const overview = tourText(tourById('tour-overview'));
  assert.match(overview, /450 m/);
  assert.doesNotMatch(overview, /300 m/);
  for (const stop of GUIDED_3D_TOUR_STOPS) {
    assert.doesNotMatch(tourText(stop), /chưa đầy 300 m/, `tour ${stop.id} còn khoảng cách 300 m chưa thống nhất`);
    assert.doesNotMatch(tourText(stop), /điểm mở dải phân cách/i);
  }

  // Cổng số 1 / Cổng số 2 vẫn khớp mô tả phương tiện trong HOSPITAL_GATES.
  assert.match(HOSPITAL_GATES.gate1.vehicleLabel, /Ô tô/);
  assert.match(HOSPITAL_GATES.gate2.vehicleLabel, /Xe máy/);
});

// ============================================================================
// 5. Quy trình khám 4 bước & mốc lịch sử: trung thực, không QR/kiosk/"hàng nghìn"
// ============================================================================

test('PATIENT_CHECKUP_STEPS: 4 bước đúng khối, bỏ thanh toán QR/kiosk, A6 là lựa chọn theo yêu cầu', () => {
  assert.equal(PATIENT_CHECKUP_STEPS.length, 4);
  assert.deepEqual(
    PATIENT_CHECKUP_STEPS.map((s) => s.step),
    [1, 2, 3, 4],
  );
  assert.deepEqual(
    PATIENT_CHECKUP_STEPS.map((s) => s.blockId),
    ['A2', 'A6', 'B3', 'TH'],
  );
  for (const step of PATIENT_CHECKUP_STEPS) {
    assert.ok(step.title.trim().length > 0);
    assert.ok(step.detail.trim().length > 0);
    assert.ok(getBlockById(step.blockId), `Bước ${step.step} tham chiếu khối không tồn tại: ${step.blockId}`);
    assert.ok(step.blockLabel.includes(step.blockId), `Nhãn khối bước ${step.step} phải chứa mã ${step.blockId}`);
  }

  const allText = PATIENT_CHECKUP_STEPS.map((s) => `${s.title}. ${s.detail}`).join('\n');

  // Bước 3: cận lâm sàng theo chỉ định, thanh toán theo hướng dẫn tại quầy — không còn "Thanh toán QR".
  assert.match(PATIENT_CHECKUP_STEPS[2].title, /cận lâm sàng/i);
  assert.match(PATIENT_CHECKUP_STEPS[2].title, /theo chỉ định/i);
  assert.doesNotMatch(PATIENT_CHECKUP_STEPS[2].title, /Thanh toán|QR/i);
  assert.match(PATIENT_CHECKUP_STEPS[2].detail, /quầy thu viện phí/);
  assert.match(PATIENT_CHECKUP_STEPS[2].detail, /B3/);
  assert.match(PATIENT_CHECKUP_STEPS[2].detail, /B15/);

  // Bước 2: A6 (khám theo yêu cầu) chỉ là lựa chọn, không bắt buộc với mọi người bệnh.
  assert.match(PATIENT_CHECKUP_STEPS[1].detail, /Nếu khám theo yêu cầu/);
  assert.match(PATIENT_CHECKUP_STEPS[1].detail, /A2/);
  assert.match(PATIENT_CHECKUP_STEPS[1].detail, /A6/);

  // Bước 1: nêu đúng cổng theo phương tiện, không khẳng định VNeID.
  assert.match(PATIENT_CHECKUP_STEPS[0].detail, /Cổng số 1/);
  assert.match(PATIENT_CHECKUP_STEPS[0].detail, /Cổng số 2/);
  assert.doesNotMatch(PATIENT_CHECKUP_STEPS[0].detail, /VNeID/);

  // Không còn khẳng định thanh toán QR / kiosk / VNeID chưa được xác minh.
  assert.doesNotMatch(allText, /VietQR|\bQR\b|kiosk|Kiosk|VNeID|quét mã|không tiền mặt/i);
});

test('HOSPITAL_HISTORY_MILESTONES: giữ mốc 1948 và bỏ tuyên bố "hàng nghìn kỹ thuật" chưa kiểm chứng', () => {
  assert.ok(HOSPITAL_HISTORY_MILESTONES.length >= 5);
  assert.equal(HOSPITAL_HISTORY_MILESTONES[0].year, '1948');

  const seenYears = new Set<string>();
  for (const milestone of HOSPITAL_HISTORY_MILESTONES) {
    assert.ok(milestone.year.trim().length > 0);
    assert.ok(milestone.title.trim().length > 0);
    assert.ok(milestone.detail.trim().length > 0);
    assert.ok(!seenYears.has(milestone.year), `Mốc lịch sử bị trùng năm ${milestone.year}`);
    seenYears.add(milestone.year);
  }

  const allText = HOSPITAL_HISTORY_MILESTONES.map((m) => `${m.title}. ${m.detail}`).join('\n');
  assert.doesNotMatch(allText, /hàng nghìn|100%|hiện đại nhất|đầy đủ|tiên phong|hoàn toàn/i);
  // Mốc 2006–2007 vẫn nêu khu kỹ thuật cao viện trợ Nhật Bản gắn với Nhà B3.
  assert.match(allText, /Nhật Bản/);
  assert.match(allText, /B3/);
});

// ============================================================================
// 6. Ghi chú hành trình & giờ bãi xe: không còn nội dung chưa xác minh
// ============================================================================

test('patientJourney: ghi chú BHYT/thanh toán trung tính, không còn VietQR/kiosk/VNeID', () => {
  assert.ok(PATIENT_JOURNEY_INSURANCE_NOTES.length >= 4);
  const journey = buildPatientJourney({ travelMode: 'foot', gateId: 'auto' });
  assert.equal(journey.insuranceNotes, PATIENT_JOURNEY_INSURANCE_NOTES);

  const allNotes = [
    ...PATIENT_JOURNEY_INSURANCE_NOTES,
    ...journey.steps.flatMap((step) => step.notes),
  ].join('\n');
  assert.doesNotMatch(allNotes, /VietQR|\bQR\b|kiosk|Kiosk|VNeID|quét mã/i);
  assert.match(allNotes, /quầy thu viện phí/);
  assert.match(allNotes, /115/);
  assert.match(allNotes, /BHYT/);
  assert.match(allNotes, /CCCD/);
});

test('operatingHours: bãi giữ xe không bịa khung giờ 06:30–19:00', () => {
  for (const id of ['PKK', 'PKC1', 'PKC2', 'PKO']) {
    const info = getBlockOperatingInfo(id);
    assert.equal(info.schedule, 'Theo giờ phục vụ · hỏi bảo vệ tại cổng', `Bãi xe ${id}`);
    assert.equal(info.open24h, false);
  }
  for (const block of HOSPITAL_BLOCKS) {
    const info = getBlockOperatingInfo(block.id);
    assert.doesNotMatch(info.schedule, /06:30|19:00/, `${block.id} còn khung giờ chưa xác minh`);
  }
});

// ============================================================================
// 7. Dữ liệu chết đã dọn & nội dung tĩnh trung thực trong tệp nguồn
// ============================================================================

test('youtubeVideos.ts chỉ còn nội dung hướng dẫn tĩnh; catalog YouTube chết đã bị gỡ', () => {
  assert.deepEqual(
    Object.keys(youtubeVideosModule).sort(),
    ['GUIDED_3D_TOUR_STOPS', 'HOSPITAL_HISTORY_MILESTONES', 'PATIENT_CHECKUP_STEPS'],
  );
  for (const stop of GUIDED_3D_TOUR_STOPS) {
    assert.equal('videoId' in stop, false, `Tour ${stop.id} không còn trường videoId chết`);
    assert.doesNotMatch(tourText(stop), /youtube|youtu\.be|video/i);
  }

  const source = readSource('./youtubeVideos.ts');
  assert.doesNotMatch(source, /HOSPITAL_YOUTUBE_VIDEOS|OFFICIAL_YOUTUBE_CHANNEL|VIDEO_CATEGORY_LABELS|getYoutube|getVideoById|getVideosForBlock|HospitalYouTubeVideo|VideoCategory/);
  assert.doesNotMatch(source, /youtube\.com|youtu\.be|i\.ytimg|videoId/);
  assert.doesNotMatch(source, /100% verified|hàng nghìn|chưa đầy 300 m|điểm mở dải phân cách|Thanh toán QR/i);
});

test('partnersData.ts chỉ còn helper thời tiết; các mảng đối tác/y tế số đã bị gỡ', () => {
  assert.deepEqual(
    Object.keys(partnersModule).sort(),
    ['getWeatherEffectLabel', 'mapWeatherCodeTo3DEffect'],
  );
  const source = readSource('./partnersData.ts');
  assert.doesNotMatch(source, /CENTRAL_HOSPITAL_PARTNERS|DIGITAL_HEALTH_SYSTEMS|ECOSYSTEM_PARTNERS|CentralHospitalPartner|DigitalHealthSystem|EcosystemPartner/);
  assert.doesNotMatch(
    source,
    /Bạch Mai|Việt Đức|VietinBank|Viettel|VietQR|Bảo Việt|Zalo OA|VNeID|\bEMR\b|\bHIS\b|\bLIS\b|\bPACS\b|Giải thưởng|Đạt chuẩn/i,
  );
  // Hàm thời tiết vẫn hoạt động.
  assert.equal(mapWeatherCodeTo3DEffect(0), 'clear');
  assert.ok(getWeatherEffectLabel('rain').length > 0);
});

test('HospitalInfoModal: chỉ còn 4 mục Tổng quan / Lịch sử & Quy trình / Ban ngành & Khoa / Nguồn dữ liệu', () => {
  const source = readSource('../components/HospitalInfoModal.tsx');
  assert.match(
    source,
    /export type HospitalInfoTab = 'overview' \| 'history' \| 'departments' \| 'sources';/,
  );
  for (const label of ['Tổng quan', 'Lịch sử & Quy trình', 'Ban ngành & 45 Khoa', 'Nguồn dữ liệu']) {
    assert.ok(source.includes(label), `HospitalInfoModal thiếu nhãn mục "${label}"`);
  }
  for (const banned of [
    'Đối tác & Y tế số',
    'partnersData',
    'CENTRAL_HOSPITAL_PARTNERS',
    'DIGITAL_HEALTH_SYSTEMS',
    'ECOSYSTEM_PARTNERS',
    'VietQR',
    'Bảo Việt',
    'VNeID',
    'EMR · HIS',
    'Chuyển đổi số',
    'Giải thưởng',
    'API Miễn phí',
    'Tích hợp sẵn',
    'Zalo OA',
    'Bạch Mai',
  ]) {
    assert.equal(source.includes(banned), false, `HospitalInfoModal còn nội dung đã bỏ: "${banned}"`);
  }
  // Prop tương thích App vẫn còn (tuỳ chọn) và không còn nhánh render tab partners.
  assert.match(source, /onOpenDigitalHealth\?:/);
  assert.doesNotMatch(source, /tab === 'partners'/);
  assert.match(source, /sổ tay chuẩn bị đi khám tĩnh/i);
});

test('DigitalHealthModal là sổ tay tĩnh: không form cá nhân, mã phiếu/QR, bảng giá hay thương hiệu chưa xác minh', () => {
  const source = readSource('../components/DigitalHealthModal.tsx');

  // Tương thích App: giữ nguyên export type và props.
  assert.match(
    source,
    /export type DigitalHealthTab = 'booking' \| 'bhyt' \| 'zalo' \| 'vietqr';/,
  );
  assert.match(source, /open: boolean;/);
  assert.match(source, /initialTab\?: DigitalHealthTab;/);
  assert.match(source, /initialBlockId\?: string \| null;/);
  assert.match(source, /onClose: \(\) => void;/);
  assert.match(source, /onRouteToBlock: \(blockId: string\) => void;/);
  assert.match(source, /export function DigitalHealthModal\(/);

  // Tiêu đề & cấu trúc truy cập.
  assert.ok(source.includes('Sổ tay chuẩn bị đi khám'));
  assert.match(source, /role="dialog"/);
  assert.match(source, /aria-modal="true"/);
  assert.match(source, /hb-sheet/);
  assert.match(source, /href="tel:115"/);
  assert.match(source, /baohiemxahoi\.gov\.vn/);
  assert.match(source, /HOSPITAL_PROFILE_2026\.hotline/);
  assert.match(source, /HOSPITAL_PROFILE_2026\.website/);
  assert.match(source, /PATIENT_CHECKUP_STEPS/);

  // Không còn dữ liệu cá nhân / mã phiếu / QR / bảng giá / thương hiệu chưa kiểm chứng.
  for (const banned of [
    'localStorage',
    'STORAGE_KEY',
    'VIETQR_PACKAGES',
    'buildTicketQrPath',
    'buildAppointmentCode',
    'buildQueueNumber',
    'buildAppointmentIcs',
    'validateAppointment',
    'APPOINTMENT_TIME_SLOTS',
    'utils/appointment',
    '<svg',
    'VietQR',
    'VietinBank',
    'Viettel',
    'Bảo Việt',
    'Bảo hiểm Bảo Việt',
    'VNeID',
    'Zalo',
    'Zalo OA',
    'Kiosk',
    'kiosk',
    '38.700',
    '150.000',
    '295.000',
    '1.250.000',
    'Minh họa',
    'mô phỏng',
    'Tạo phiếu',
    'Mã phiếu',
    'Số thứ tự dự kiến',
    'Đặt lịch',
    'CSKH',
  ]) {
    assert.equal(source.includes(banned), false, `DigitalHealthModal còn nội dung đã bỏ: "${banned}"`);
  }
  // Không còn tab hiển thị cho 'vietqr'; id cũ 'vietqr' chỉ được chuẩn hoá về 'booking'.
  assert.equal(source.includes("id: 'vietqr'"), false);
  assert.match(source, /id: 'zalo', label: 'Liên hệ tổng đài'/);
  assert.match(source, /tab === 'booking'/);
  assert.match(source, /tab === 'bhyt'/);
  assert.match(source, /tab === 'zalo'/);
  // Không còn nhánh render cho 'vietqr': giá trị cũ được chuẩn hoá về 'booking'.
  assert.equal(source.includes("tab === 'vietqr'"), false);
  assert.match(source, /function normalizeHealthTab\(/);
});

test('BuildingInspector: nút Cấp cứu gọi 115, nút đổi tên "Chuẩn bị đi khám", không còn "Đặt lịch"/"Nghe AI"', () => {
  const source = readSource('../components/BuildingInspector.tsx');
  assert.match(source, /href="tel:115"/);
  assert.match(source, /aria-label="Gọi cấp cứu 115"/);
  assert.ok(source.includes('Chuẩn bị đi khám'));
  assert.match(source, /<Phone[^>]*aria-hidden="true" \/>\s*Cấp cứu\s*<\/a>/);
  for (const banned of ['Đặt lịch', 'Nghe AI', 'onOpenAiVoice', 'tel:0353919595', 'hotline.replace', 'HOSPITAL_PROFILE_2026']) {
    assert.equal(source.includes(banned), false, `BuildingInspector còn nội dung đã bỏ: "${banned}"`);
  }
  // Vẫn giữ 2 nút thao tác nhanh (Chuẩn bị đi khám + Cấp cứu) trên lưới 2 cột.
  assert.match(source, /grid-cols-2/);
  assert.match(source, /onOpenBooking\(block\.id\)/);
  assert.match(source, /onRouteToBlock\(block\.id\)/);
});

// ============================================================================
// 8. partnersData.ts: ánh xạ thời tiết WMO → hiệu ứng 3D và nhãn tiếng Việt
// ============================================================================

test('mapWeatherCodeTo3DEffect phân biệt mưa nhẹ, mưa lớn, dông sét, tuyết theo đúng mã WMO', () => {
  const cases: Array<[number | null | undefined, Weather3DEffect]> = [
    // Quang đãng / ít mây
    [0, 'clear'],
    [1, 'clear'],
    // Mây
    [2, 'cloudy'],
    [3, 'cloudy'],
    // Sương mù
    [45, 'mist'],
    [48, 'mist'],
    // Mưa nhẹ / mưa phùn / mưa vừa / mưa rào nhỏ
    [51, 'rain'],
    [53, 'rain'],
    [55, 'rain'],
    [56, 'rain'],
    [57, 'rain'],
    [61, 'rain'],
    [63, 'rain'],
    [66, 'rain'],
    [67, 'rain'],
    [80, 'rain'],
    [81, 'rain'],
    [83, 'rain'],
    [84, 'rain'],
    // Mưa to / mưa rào lớn
    [65, 'heavyRain'],
    [82, 'heavyRain'],
    // Dông sét (kèm / không kèm mưa đá)
    [95, 'thunderstorm'],
    [96, 'thunderstorm'],
    [99, 'thunderstorm'],
    // Tuyết rơi / tuyết hạt / mưa tuyết
    [71, 'snow'],
    [73, 'snow'],
    [75, 'snow'],
    [77, 'snow'],
    [85, 'snow'],
    [86, 'snow'],
    // Giá trị thiếu / không hữu hạn / mã lạ → an toàn về 'clear'
    [null, 'clear'],
    [undefined, 'clear'],
    [Number.NaN, 'clear'],
    [Number.POSITIVE_INFINITY, 'clear'],
    [Number.NEGATIVE_INFINITY, 'clear'],
    [999, 'clear'],
  ];
  for (const [code, expected] of cases) {
    assert.equal(
      mapWeatherCodeTo3DEffect(code),
      expected,
      `Mã WMO ${String(code)} phải ánh xạ thành "${expected}"`,
    );
  }

  // Các mã từng bị gộp chung thành 'rain' nay không còn rơi vào 'rain'.
  for (const code of [65, 82, 95, 96, 99, 71, 73, 75, 77, 85, 86]) {
    assert.notEqual(mapWeatherCodeTo3DEffect(code), 'rain', `Mã ${code} không được gộp thành mưa nhẹ`);
  }
  // Các mã mưa nhẹ/vừa được yêu cầu giữ ở 'rain'.
  for (const code of [51, 53, 55, 61, 63, 80, 81]) {
    assert.equal(mapWeatherCodeTo3DEffect(code), 'rain', `Mã ${code} phải giữ ở "rain"`);
  }
});

test('getWeatherEffectLabel: nhãn tiếng Việt riêng cho từng hiệu ứng và nhãn chi tiết theo mã WMO', () => {
  // Giữ nguyên nhãn cũ để không hồi quy giao diện hiện có.
  assert.equal(getWeatherEffectLabel('clear'), 'Trời quang nắng đẹp');
  assert.equal(getWeatherEffectLabel('cloudy'), 'Nhiều mây dịu');
  assert.equal(getWeatherEffectLabel('mist'), 'Sương mù thung lũng');
  assert.equal(getWeatherEffectLabel('rain'), 'Mưa nhẹ Hòa Bình');
  // Nhãn mới cho các trạng thái chi tiết.
  assert.equal(getWeatherEffectLabel('heavyRain'), 'Mưa lớn Hòa Bình');
  assert.equal(getWeatherEffectLabel('thunderstorm'), 'Dông sét Hòa Bình');
  assert.equal(getWeatherEffectLabel('snow'), 'Tuyết rơi Hòa Bình');

  // Union vẫn chấp nhận đủ 4 giá trị cũ + 3 giá trị mới, mỗi giá trị có nhãn riêng không rỗng.
  const legacyEffects: Weather3DEffect[] = ['clear', 'cloudy', 'mist', 'rain'];
  const allEffects: Weather3DEffect[] = [...legacyEffects, 'heavyRain', 'thunderstorm', 'snow'];
  const labels = allEffects.map((e) => getWeatherEffectLabel(e));
  assert.equal(labels.length, 7);
  for (const label of labels) assert.ok(label.trim().length > 0);
  assert.equal(new Set(labels).size, allEffects.length, 'Mỗi hiệu ứng phải có nhãn riêng, không trùng nhau');

  // Đi từ mã WMO (như App.tsx đang làm): nhãn không còn gộp mưa to / dông sét / tuyết thành "Mưa nhẹ Hòa Bình".
  const byCode: Array<[number, string]> = [
    [0, 'Trời quang nắng đẹp'],
    [3, 'Nhiều mây dịu'],
    [45, 'Sương mù thung lũng'],
    [51, 'Mưa nhẹ Hòa Bình'],
    [53, 'Mưa nhẹ Hòa Bình'],
    [55, 'Mưa nhẹ Hòa Bình'],
    [61, 'Mưa nhẹ Hòa Bình'],
    [63, 'Mưa nhẹ Hòa Bình'],
    [80, 'Mưa nhẹ Hòa Bình'],
    [81, 'Mưa nhẹ Hòa Bình'],
    [65, 'Mưa lớn Hòa Bình'],
    [82, 'Mưa lớn Hòa Bình'],
    [95, 'Dông sét Hòa Bình'],
    [96, 'Dông sét Hòa Bình'],
    [99, 'Dông sét Hòa Bình'],
    [71, 'Tuyết rơi Hòa Bình'],
    [73, 'Tuyết rơi Hòa Bình'],
    [75, 'Tuyết rơi Hòa Bình'],
    [77, 'Tuyết rơi Hòa Bình'],
    [85, 'Tuyết rơi Hòa Bình'],
    [86, 'Tuyết rơi Hòa Bình'],
  ];
  for (const [code, label] of byCode) {
    // Cách dùng chính (như App.tsx): truyền hiệu ứng đã ánh xạ từ mã WMO.
    assert.equal(getWeatherEffectLabel(mapWeatherCodeTo3DEffect(code)), label, `Nhãn cho mã WMO ${code}`);
  }

  // Tương thích ngược: nơi gọi cũ chỉ truyền hiệu ứng chung 'rain' kèm mã WMO.
  // Mưa to / dông sét / tuyết được nâng lên nhãn chi tiết; các mã còn lại giữ nhãn của hiệu ứng 'rain'.
  const detailedEffects: Weather3DEffect[] = ['heavyRain', 'thunderstorm', 'snow'];
  for (const [code, label] of byCode) {
    const detailed = detailedEffects.includes(mapWeatherCodeTo3DEffect(code));
    assert.equal(
      getWeatherEffectLabel('rain', code),
      detailed ? label : 'Mưa nhẹ Hòa Bình',
      `Nhãn 'rain' + mã WMO ${code}`,
    );
  }
  assert.notEqual(getWeatherEffectLabel('rain', 65), 'Mưa nhẹ Hòa Bình');
  assert.equal(getWeatherEffectLabel('rain', 65), 'Mưa lớn Hòa Bình');
  assert.equal(getWeatherEffectLabel('rain', 82), 'Mưa lớn Hòa Bình');
  assert.equal(getWeatherEffectLabel('rain', 95), 'Dông sét Hòa Bình');
  assert.equal(getWeatherEffectLabel('rain', 99), 'Dông sét Hòa Bình');
  assert.equal(getWeatherEffectLabel('rain', 71), 'Tuyết rơi Hòa Bình');

  // Mã không truyền / không hữu hạn / không phải mưa to–dông–tuyết → giữ nhãn theo hiệu ứng.
  assert.equal(getWeatherEffectLabel('rain', null), 'Mưa nhẹ Hòa Bình');
  assert.equal(getWeatherEffectLabel('rain', undefined), 'Mưa nhẹ Hòa Bình');
  assert.equal(getWeatherEffectLabel('rain', 0), 'Mưa nhẹ Hòa Bình');
  assert.equal(getWeatherEffectLabel('rain', 61), 'Mưa nhẹ Hòa Bình');
  assert.equal(getWeatherEffectLabel('rain', Number.NaN), 'Mưa nhẹ Hòa Bình');
  assert.equal(getWeatherEffectLabel('mist', 65), 'Sương mù thung lũng');
  assert.equal(getWeatherEffectLabel('clear', 99), 'Trời quang nắng đẹp');
  assert.equal(getWeatherEffectLabel('cloudy', 71), 'Nhiều mây dịu');
});
