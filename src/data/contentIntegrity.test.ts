/**
 * Kiểm thử tính toàn vẹn nội dung giữa dữ liệu giới thiệu (video, tour 3D, nhãn thời tiết) và nguồn chuẩn `src/data/hospitalData.ts`.
 *
 * Chạy: node --import tsx --test src/data/contentIntegrity.test.ts (hoặc `npm test`).
 * Không gọi mạng.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMERA_PRESETS,
  DEPARTMENT_BLOCK_MAP,
  HOSPITAL_BLOCKS,
  HOSPITAL_GATES,
  type HospitalBlock,
} from './hospitalData';
import {
  GUIDED_3D_TOUR_STOPS,
  HOSPITAL_YOUTUBE_VIDEOS,
  type GuidedTourStop,
  type HospitalYouTubeVideo,
} from './youtubeVideos';
import {
  getWeatherEffectLabel,
  mapWeatherCodeTo3DEffect,
  type Weather3DEffect,
} from './partnersData';

// ============================================================================
// Tiện ích dùng chung cho các heuristic kiểm tra nội dung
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
 * Nếu không có mã khối nào ở gần (ví dụ tour đang mô tả chính khối của nó), dùng blockId của video/tour.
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

function videoText(video: HospitalYouTubeVideo): string {
  return [video.title, video.shortTitle, video.summary].join('. ');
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

function videoById(id: string): HospitalYouTubeVideo {
  const video = HOSPITAL_YOUTUBE_VIDEOS.find((v) => v.id === id);
  assert.ok(video, `Không tìm thấy video ${id}`);
  return video;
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
// 1. Camera preset & mã khối của video / tour
// ============================================================================

test('mọi cameraPreset của video và tour đều tồn tại trong CAMERA_PRESETS', () => {
  const presetIds = new Set(CAMERA_PRESETS.map((p) => p.id));

  const invalid: string[] = [];
  for (const video of HOSPITAL_YOUTUBE_VIDEOS) {
    if (video.cameraPreset !== undefined && !presetIds.has(video.cameraPreset)) {
      invalid.push(`video ${video.id} (${video.shortTitle}) → "${video.cameraPreset}"`);
    }
  }
  for (const stop of GUIDED_3D_TOUR_STOPS) {
    if (stop.cameraPreset !== undefined && !presetIds.has(stop.cameraPreset)) {
      invalid.push(`tour ${stop.id} → "${stop.cameraPreset}"`);
    }
  }
  assert.deepEqual(invalid, [], `Camera preset không tồn tại trong hospitalData.CAMERA_PRESETS: ${invalid.join('; ')}`);

  // Mã cũ 'b3b8b6' không còn tồn tại trong CAMERA_PRESETS và không được dùng ở bất kỳ video/tour nào.
  assert.equal(presetIds.has('b3b8b6'), false);
  assert.equal(HOSPITAL_YOUTUBE_VIDEOS.some((v) => v.cameraPreset === 'b3b8b6'), false);
  assert.equal(GUIDED_3D_TOUR_STOPS.some((s) => s.cameraPreset === 'b3b8b6'), false);

  // Toàn bộ 10 video và 3 điểm dừng tour từng dùng mã sai đều đã trỏ về 'cluster_b3_b8_b6'.
  assert.equal(
    HOSPITAL_YOUTUBE_VIDEOS.filter((v) => v.cameraPreset === 'cluster_b3_b8_b6').length,
    10,
    'Phải có đúng 10 video dùng cameraPreset cluster_b3_b8_b6',
  );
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
});

test('mọi blockId của video/tour tồn tại trong HOSPITAL_BLOCKS (kể cả tour không gắn khối)', () => {
  for (const video of HOSPITAL_YOUTUBE_VIDEOS) {
    if (video.blockId !== undefined) {
      assert.ok(
        VALID_BLOCK_IDS.has(video.blockId),
        `Video ${video.id} (${video.shortTitle}) gắn blockId không tồn tại: "${video.blockId}"`,
      );
    }
  }
  for (const stop of GUIDED_3D_TOUR_STOPS) {
    if (stop.blockId !== undefined) {
      assert.ok(
        VALID_BLOCK_IDS.has(stop.blockId),
        `Tour ${stop.id} gắn blockId không tồn tại: "${stop.blockId}"`,
      );
    }
  }
  // Tour toàn cảnh không gắn khối nào; các tour còn lại đều gắn khối hợp lệ.
  assert.equal(tourById('tour-overview').blockId, undefined);
  assert.equal(tourById('tour-b3').blockId, 'B3');
  assert.equal(tourById('tour-b8').blockId, 'B8');
  assert.equal(tourById('tour-b6').blockId, 'B6');
  assert.equal(tourById('tour-b7b5').blockId, 'B7');
});

// ============================================================================
// 2. Heuristic: "Tầng N" trong mô tả video/tour phải khớp floorDetails của khối
// ============================================================================

test('mọi cụm "Tầng N" trong mô tả video/tour đều khớp floorDetails của khối được nhắc', () => {
  const problems: string[] = [];
  let checkedMentions = 0;

  const checkItem = (
    label: string,
    text: string,
    fallbackBlockId: string | undefined,
  ): void => {
    const hits = findBlockCodeHits(text);
    for (const mention of findFloorMentions(text)) {
      checkedMentions += 1;
      const blockId = attributeFloorMention(hits, mention, fallbackBlockId);
      if (!blockId) {
        problems.push(`${label}: nhắc "${mention.raw}" nhưng không xác định được khối`);
        continue;
      }
      const block = BLOCK_BY_ID.get(blockId);
      if (!block) {
        problems.push(`${label}: nhắc "${mention.raw}" gắn với khối không tồn tại "${blockId}"`);
        continue;
      }
      const floors = block.floorDetails.map((f) => f.floor).sort((a, b) => a - b);
      if (!floors.includes(mention.floor)) {
        problems.push(
          `${label}: nhắc "${mention.raw}" tại khối ${block.code}, nhưng floorDetails chỉ có tầng [${floors.join(', ')}]`,
        );
      }
    }
  };

  for (const video of HOSPITAL_YOUTUBE_VIDEOS) {
    checkItem(`video ${video.id} (${video.shortTitle})`, videoText(video), video.blockId);
  }
  for (const stop of GUIDED_3D_TOUR_STOPS) {
    checkItem(`tour ${stop.id}`, tourText(stop), stop.blockId);
  }

  assert.deepEqual(problems, [], `Mô tả nhắc tầng không khớp dữ liệu chuẩn:\n- ${problems.join('\n- ')}`);
  // Chống test "rỗng": heuristic phải thực sự quét được nhiều lần nhắc tầng.
  assert.ok(checkedMentions >= 12, `Heuristic chỉ quét được ${checkedMentions} lần nhắc tầng — hãy kiểm tra lại regex`);
});

// ============================================================================
// 3. Các mâu thuẫn nội dung cụ thể đã được sửa (đối chiếu floorDetails + DEPARTMENT_BLOCK_MAP)
// ============================================================================

test('Khoa Nội tiết: video thuộc Nhà B7 Tầng 5 (không còn gắn nhầm B9)', () => {
  const video = videoById('8h-6E1DAeb8');
  const text = videoText(video);

  // Nguồn chuẩn: bản đồ khoa → khối và floorDetails của B7.
  assert.deepEqual(DEPARTMENT_BLOCK_MAP['Khoa Nội tiết'], { blockId: 'B7', floorLabel: 'Tầng 5' });
  assert.ok(floorDepartmentsText(blockById('B7'), 5).includes('Khoa Nội tiết'));
  assert.equal(floorDepartmentsText(blockById('B9')).includes('Nội tiết'), false);

  assert.equal(video.blockId, 'B7');
  assert.equal(video.cameraPreset, 'overview');
  assert.match(text, /Nội tiết/);
  assert.match(text, /Tầng 5 Nhà B7/);
  assert.doesNotMatch(text, /Nhà B9|\bB9\b/);
  assert.ok(!getVideosForBlockSafe('B9').includes(video.id));
  assert.ok(getVideosForBlockSafe('B7').includes(video.id));
});

test('Y học cổ truyền: tour-b7b5 chỉ đúng Nhà B13 (không còn "B7–B9")', () => {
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
});

test('Phòng Quản lý chất lượng: Nhà A1 Tầng 2; Phòng Hành chính quản trị: Nhà B12 Tầng 2', () => {
  // --- Quản lý chất lượng (A1 Tầng 2) ---
  const qualityMap = DEPARTMENT_BLOCK_MAP['Phòng Quản lý chất lượng'];
  assert.deepEqual(qualityMap, { blockId: 'A1', floorLabel: 'Tầng 2' });
  const a1 = blockById('A1');
  assert.ok(floorDepartmentsText(a1, 2).includes('Phòng Quản lý chất lượng'));
  assert.equal(floorDepartmentsText(a1, 3).includes('Phòng Quản lý chất lượng'), false);

  const qualityVideo = videoById('Fc7cj0hyQeo');
  assert.equal(qualityVideo.blockId, 'A1');
  assert.match(videoText(qualityVideo), /Tầng 2 Nhà A1/);
  assert.doesNotMatch(videoText(qualityVideo), /Tầng 3 Nhà A1/);
  assert.equal(qualityVideo.cameraPreset, 'gate2');

  // --- Hành chính quản trị (B12 Tầng 2) ---
  const adminMap = DEPARTMENT_BLOCK_MAP['Phòng Hành chính quản trị'];
  assert.deepEqual(adminMap, { blockId: 'B12', floorLabel: 'Tầng 2' });
  const b12 = blockById('B12');
  assert.ok(floorDepartmentsText(b12, 2).includes('Phòng Hành chính quản trị'));
  assert.equal(/Hành chính quản trị/i.test(floorDepartmentsText(a1)), false);

  const adminVideo = videoById('ALfqL7KbKOc');
  const adminText = videoText(adminVideo);
  assert.equal(adminVideo.blockId, 'B12');
  assert.equal(adminVideo.cameraPreset, 'overview');
  assert.match(adminText, /Hành chính [Qq]uản trị/);
  assert.match(adminText, /Tầng 2 Nhà B12/);
  assert.doesNotMatch(adminText, /Nhà A1|\bA1\b/);
  assert.ok(!getVideosForBlockSafe('A1').includes(adminVideo.id));
  assert.ok(getVideosForBlockSafe('B12').includes(adminVideo.id));
});

test('Nội soi phế quản: thuộc Khoa Nội hô hấp – Lao, Nhà B9 Tầng 6 (không còn gắn B3)', () => {
  const video = videoById('4iV2eeGhj60');
  const text = videoText(video);

  assert.deepEqual(DEPARTMENT_BLOCK_MAP['Khoa Nội hô hấp – Lao'], {
    blockId: 'B9',
    floorLabel: 'Tầng 6',
  });
  const b9 = blockById('B9');
  assert.ok(floorDepartmentsText(b9, 6).includes('Khoa Nội hô hấp – Lao'));
  assert.match(floorDepartmentsText(b9, 6), /Nội soi phế quản/);
  assert.equal(/Nội soi phế quản/.test(floorDepartmentsText(blockById('B3'))), false);

  assert.equal(video.blockId, 'B9');
  assert.equal(video.cameraPreset, 'cluster_b3_b8_b6');
  assert.match(text, /Nội soi phế quản/);
  assert.match(text, /Nội hô hấp – Lao/);
  assert.match(text, /Tầng 6 Nhà B9/);
  assert.doesNotMatch(text, /Nhà B3|\bB3\b/);
  assert.ok(!getVideosForBlockSafe('B3').includes(video.id));
  assert.ok(getVideosForBlockSafe('B9').includes(video.id));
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

test('video Hồi sức tích cực 1 ghi đúng Tầng 3 Nhà B3; Nội tim mạch ghi đúng Tầng 4 Nhà B7', () => {
  assert.deepEqual(DEPARTMENT_BLOCK_MAP['Khoa Hồi sức tích cực 1'], {
    blockId: 'B3',
    floorLabel: 'Tầng 3',
  });
  assert.ok(floorDepartmentsText(blockById('B3'), 3).includes('Khoa Hồi sức tích cực 1'));

  const icuVideo = videoById('u346db8zChQ');
  const icuText = videoText(icuVideo);
  assert.equal(icuVideo.blockId, 'B3');
  assert.match(icuText, /Hồi sức [Tt]ích cực 1/);
  assert.match(icuText, /Tầng 3 Nhà B3/);
  assert.doesNotMatch(icuText, /Tầng 2 Nhà B3/);
  assert.equal(icuVideo.cameraPreset, 'cluster_b3_b8_b6');

  // Khoa Nội tim mạch chỉ nằm ở Tầng 4 Nhà B7 (không phải Tầng 3–4).
  assert.deepEqual(DEPARTMENT_BLOCK_MAP['Khoa Nội tim mạch'], {
    blockId: 'B7',
    floorLabel: 'Tầng 4',
  });
  const b7 = blockById('B7');
  assert.ok(floorDepartmentsText(b7, 4).includes('Khoa Nội tim mạch'));
  assert.equal(/Nội tim mạch/.test(floorDepartmentsText(b7, 3)), false);

  const cardioVideo = videoById('N4ojPOFV_ew');
  const cardioText = videoText(cardioVideo);
  assert.equal(cardioVideo.blockId, 'B7');
  assert.match(cardioText, /Nội [Tt]im mạch/);
  assert.match(cardioText, /Tầng 4 tòa Nhà B7/);
  assert.doesNotMatch(cardioText, /Tầng 3/);
  assert.equal(cardioVideo.cameraPreset, 'cluster_b3_b8_b6');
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

/** Lấy video theo blockId mà không phụ thuộc việc import thêm hàm từ youtubeVideos. */
function getVideosForBlockSafe(blockId: string): string[] {
  return HOSPITAL_YOUTUBE_VIDEOS.filter((v) => v.blockId === blockId).map((v) => v.id);
}

// 5. partnersData.ts: ánh xạ thời tiết WMO → hiệu ứng 3D và nhãn tiếng Việt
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
