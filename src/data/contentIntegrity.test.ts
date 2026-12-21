/**
 * Kiểm thử tính toàn vẹn nội dung giữa dữ liệu giới thiệu (video, tour 3D, lời thuyết minh TTS,
 * prompt Trợ lý AI, nhãn thời tiết) và nguồn chuẩn `src/data/hospitalData.ts`.
 *
 * Chạy: node --import tsx --test src/data/contentIntegrity.test.ts (hoặc `npm test`).
 * Không gọi mạng: các route /api/ai/* được kiểm thử bằng client Gemini giả truyền qua createApp().
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { GoogleGenAI } from '@google/genai';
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
import {
  buildGuidePrompt,
  buildTtsBlockScript,
  buildTtsScript,
  createApp,
  extractMentionedBlockIds,
  selectTtsFocusFloors,
} from '../../server.ts';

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

// ============================================================================
// 4. server.ts: prompt Trợ lý AI, trích mã khối, lời thuyết minh TTS
// ============================================================================

test('prompt /api/ai/guide liệt kê cổng sinh từ HOSPITAL_GATES, không bịa "Cổng số 3"', () => {
  const gates = Object.values(HOSPITAL_GATES);
  assert.deepEqual(
    gates.map((g) => g.id),
    ['gate1', 'gate2', 'gate_rear'],
  );

  for (const activeBlock of [null, ...HOSPITAL_BLOCKS]) {
    const question = 'Tôi muốn khám tổng quát thì nên vào cổng nào?';
    const prompt = buildGuidePrompt(question, activeBlock);

    for (const gate of gates) {
      assert.ok(prompt.includes(gate.name), `Prompt thiếu cổng "${gate.name}"`);
      assert.ok(prompt.includes(gate.vehicleLabel), `Prompt thiếu mô tả phương tiện "${gate.vehicleLabel}"`);
    }
    // Danh sách cổng trong lời dặn phải đúng thứ tự và đúng định dạng dữ liệu chuẩn.
    assert.ok(
      prompt.includes(gates.map((g) => `${g.name} — ${g.vehicleLabel}`).join('; ')),
      'Danh sách cổng trong prompt phải được sinh trực tiếp từ HOSPITAL_GATES',
    );
    // Không còn câu dặn sai "Cổng số 1/2/3 đường Cù Chính Lan".
    assert.doesNotMatch(prompt, /Cổng số 3/);
    assert.doesNotMatch(prompt, /Cổng số 1\/2\/3/);
    assert.doesNotMatch(prompt, /Cổng số 1, 2, 3/);
    // Vẫn nêu đúng đường của từng cổng: Cổng 1/2 mặt tiền Cù Chính Lan, cổng sau nối Trần Hưng Đạo.
    assert.match(prompt, /Cổng số 1 và Cổng số 2 nằm trên mặt tiền Đường Cù Chính Lan/);
    assert.match(prompt, /Cổng Đường vành đai nằm phía sau khuôn viên, kết nối từ Đường Trần Hưng Đạo/);
    // Dữ liệu từng khối (tên + cổng gần nhất) vẫn được nhúng đầy đủ.
    for (const block of HOSPITAL_BLOCKS) {
      const gate = HOSPITAL_GATES[block.preferredGate];
      assert.ok(
        prompt.includes(`[${block.code}] ${block.name} (${block.floors} tầng, cổng gần nhất: ${gate.shortName})`),
        `Prompt thiếu dữ liệu khối ${block.code}`,
      );
    }
    assert.ok(prompt.includes(`Câu hỏi của người dùng: ${question}`));
    if (activeBlock) {
      assert.ok(prompt.includes(`Người dùng đang xem khối nhà [${activeBlock.code}] ${activeBlock.name}`));
    } else {
      assert.ok(prompt.includes('Người dùng đang xem toàn cảnh 3D mở mái của khuôn viên bệnh viện.'));
    }
  }
});

test('extractMentionedBlockIds nhận diện đủ 33 mã khối, gồm TH, CT, ST, B16, PCCC, GAS, TD, ĐT, TB, XLNT, NXNT', () => {
  const allCodes = HOSPITAL_BLOCKS.map((b) => b.code);
  assert.equal(allCodes.length, 33);
  const formerlyMissing = ['TH', 'CT', 'ST', 'B16', 'PCCC', 'GAS', 'TD', 'ĐT', 'TB', 'XLNT', 'NXNT'];
  for (const code of formerlyMissing) {
    assert.ok(allCodes.includes(code), `HOSPITAL_BLOCKS phải có mã ${code}`);
  }

  // Từng mã đứng riêng trong câu đều được nhận diện (không còn mã nào bị bỏ sót).
  for (const code of allCodes) {
    assert.deepEqual(
      extractMentionedBlockIds(`Mời bạn ghé ${code} để được hướng dẫn thêm.`),
      [code],
      `Không nhận diện được mã khối ${code}`,
    );
  }

  // Đặc biệt kiểm tra nhóm mã từng bị bỏ sót.
  for (const code of formerlyMissing) {
    const sentence = `Bạn có thể ghé ${code} để được hỗ trợ.`;
    assert.deepEqual(extractMentionedBlockIds(sentence), [code], `Bỏ sót mã ${code}`);
  }

  // Mã đứng cạnh dấu câu, ngoặc, gạch chéo, gạch ngang hoặc chữ Việt có dấu.
  assert.deepEqual(
    extractMentionedBlockIds('Đi qua Nhà thuốc (TH), căng tin CT, siêu thị ST; gửi xe ở PKK/PKC1/PKC2.'),
    ['TH', 'CT', 'ST', 'PKK', 'PKC1', 'PKC2'],
  );
  assert.deepEqual(extractMentionedBlockIds('B3/B8, B16–B15, PCCC.'), ['B3', 'B8', 'B16', 'PCCC']);
  assert.deepEqual(extractMentionedBlockIds('Nhà Đại Thể (ĐT) nằm cuối khu, gần TB, GAS, TD và XLNT, NXNT.'), [
    'ĐT',
    'TB',
    'GAS',
    'TD',
    'XLNT',
    'NXNT',
  ]);
  assert.deepEqual(extractMentionedBlockIds('Nhà B15/B16 · Khu chụp Cộng hưởng từ (MRI)'), ['B16']);
});

test('extractMentionedBlockIds: giữ thứ tự, không trùng, tối đa 6 mã và không bắt nhầm', () => {
  // Thứ tự xuất hiện, bỏ trùng lặp.
  assert.deepEqual(
    extractMentionedBlockIds('Nhà thuốc TH ở gần B3; căng tin CT cạnh B8 và quay lại B3, TH.'),
    ['TH', 'B3', 'CT', 'B8'],
  );
  // Giới hạn 6 mã đầu tiên.
  const seven = extractMentionedBlockIds('A1, A2, A6, B3, B4, B5, B6');
  assert.deepEqual(seven, ['A1', 'A2', 'A6', 'B3', 'B4', 'B5']);
  assert.equal(seven.length, 6);

  // Mã không tồn tại, mã nằm trong từ dài hơn, số dính liền hoặc chữ thường đều không bị bắt nhầm.
  assert.deepEqual(
    extractMentionedBlockIds('B15, B99, A7, BA2, B165, B3x, XB3, B1, D1, E3, NT, PKKK, CTScanner, THÁNG'),
    [],
  );
  assert.deepEqual(extractMentionedBlockIds('b3, th, ct, b16, pccc, đt'), []);
  assert.deepEqual(extractMentionedBlockIds('Tháng 12 năm 2026, bệnh viện có 33 khối nhà và 45 khoa phòng.'), []);
  // Đầu/cuối chuỗi và chuỗi rỗng.
  assert.deepEqual(extractMentionedBlockIds('TH'), ['TH']);
  assert.deepEqual(extractMentionedBlockIds('...B16.'), ['B16']);
  assert.deepEqual(extractMentionedBlockIds(''), []);
});

test('TTS chọn tầng trọng tâm: luôn có tầng 1 đọc trước, tối đa 3 tầng, gồm tầng nhiều khoa nhất và tầng đặc trưng', () => {
  for (const block of HOSPITAL_BLOCKS) {
    const picked = selectTtsFocusFloors(block);
    const sorted = [...block.floorDetails].sort((a, b) => a.floor - b.floor);
    const ground = sorted.find((f) => f.floor === 1) ?? sorted[0];
    const label = `${block.code} (${block.name})`;

    assert.equal(picked.length, Math.min(3, block.floorDetails.length), `${label}: số tầng đọc sai`);
    assert.ok(picked.length >= 1 && picked.length <= 3, `${label}: tối đa 3 tầng`);
    assert.equal(picked[0], ground, `${label}: tầng 1 (hoặc tầng thấp nhất) phải được đọc đầu tiên`);
    assert.equal(new Set(picked.map((f) => f.floor)).size, picked.length, `${label}: không đọc trùng tầng`);

    const rest = sorted.filter((f) => f !== ground);
    if (rest.length > 0) {
      // Tầng đặc trưng: luôn có tầng cao nhất của khối.
      const highest = rest[rest.length - 1];
      assert.ok(picked.includes(highest), `${label}: thiếu tầng cao nhất ${highest.label}`);
      // Tầng có nhiều khoa nhất trong các tầng còn lại (hoà thì ưu tiên tầng cao hơn).
      const busiest = [...rest].sort(
        (a, b) => b.departments.length - a.departments.length || b.floor - a.floor,
      )[0];
      assert.ok(picked.includes(busiest), `${label}: thiếu tầng nhiều khoa nhất ${busiest.label}`);
      // Tầng 1 không bao giờ bị bỏ; các tầng còn lại giữ nguyên dữ liệu chuẩn (không bịa).
      for (const floor of picked) {
        assert.ok(block.floorDetails.includes(floor), `${label}: tầng lạ ${floor.label}`);
      }
    }
  }

  // Các khối từng bị "đọc ngược" nay đều bắt đầu từ tầng 1 và có tầng trệt trong lời đọc.
  assert.deepEqual(selectTtsFocusFloors(blockById('B3')).map((f) => f.floor), [1, 2, 4]);
  assert.deepEqual(selectTtsFocusFloors(blockById('B7')).map((f) => f.floor), [1, 5, 4]);
  assert.deepEqual(selectTtsFocusFloors(blockById('B9')).map((f) => f.floor), [1, 7, 6]);
  // Khối chỉ có 1 tầng (kể cả nhà mái che không đánh số "Tầng 1") vẫn đọc được tầng duy nhất.
  const singleFloorBlocks = HOSPITAL_BLOCKS.filter((b) => b.floorDetails.length === 1);
  assert.ok(singleFloorBlocks.length >= 10, 'Phải có nhiều khối 1 tầng để kiểm tra nhánh biên');
  for (const block of singleFloorBlocks) {
    const picked = selectTtsFocusFloors(block);
    assert.equal(picked.length, 1, `${block.code}: khối 1 tầng chỉ đọc 1 tầng`);
    assert.equal(picked[0], block.floorDetails[0]);
  }
  // Nhà để xe mái che không có nhãn "Tầng 1" vẫn được chọn làm tầng trệt (tầng thấp nhất), không bị bỏ trống.
  for (const id of ['PKK', 'PKC1', 'PKC2']) {
    const block = blockById(id);
    assert.equal(block.floorDetails[0].label, 'Khu mái che');
    assert.deepEqual(selectTtsFocusFloors(block), [block.floorDetails[0]]);
    assert.match(buildTtsBlockScript(block), /Khu mái che có Nhà để xe máy/);
  }
});

test('TTS khối: B3 đọc Tầng 1 CĐHA trước, B7 có Tầng 1 Thận nhân tạo, B9 có Tầng 1 và Tầng 6 Nội hô hấp', () => {
  const scriptB3 = buildTtsBlockScript(blockById('B3'));
  assert.match(scriptB3, /Đây là khối nhà B3,/);
  assert.match(scriptB3, /quy mô 4 tầng/);
  assert.match(scriptB3, /Tầng 1 có Khoa Chẩn đoán hình ảnh/);
  assert.ok(scriptB3.indexOf('Tầng 1 có') < scriptB3.indexOf('Tầng 2 có'), 'B3 phải đọc Tầng 1 trước Tầng 2');
  assert.ok(scriptB3.indexOf('Tầng 2 có') < scriptB3.indexOf('Tầng 4 có'));
  // Tối đa 3 tầng: Tầng 1 (trệt) + Tầng 2 (nhiều khoa nhất) + Tầng 4 (đặc trưng, cao nhất) — không đọc Tầng 3.
  assert.doesNotMatch(scriptB3, /Tầng 3/);

  const scriptB7 = buildTtsBlockScript(blockById('B7'));
  assert.match(scriptB7, /Tầng 1 có Khoa Thận nhân tạo/);
  assert.ok(scriptB7.indexOf('Tầng 1 có') < scriptB7.indexOf('Tầng 5 có'));
  assert.match(scriptB7, /Tầng 5 có Khoa Tâm – Thần kinh/);
  assert.match(scriptB7, /Tầng 4 có Khoa Nội tim mạch/);
  assert.doesNotMatch(scriptB7, /Tầng 2|Tầng 3/);

  const scriptB9 = buildTtsBlockScript(blockById('B9'));
  assert.match(scriptB9, /Tầng 1 có Sảnh đón tòa nhà B9/);
  assert.match(scriptB9, /Tầng 6 có Khoa Nội hô hấp – Lao \(Nội soi phế quản/);
  assert.ok(scriptB9.indexOf('Tầng 1 có') < scriptB9.indexOf('Tầng 6 có'));
  assert.doesNotMatch(scriptB9, /Tầng 2|Tầng 3|Tầng 4|Tầng 5/);
});

test('TTS khối: mọi khối đọc đúng cổng gần nhất; chỉ nói "trên đường Cù Chính Lan" với Cổng số 1 / Cổng số 2', () => {
  const rearGateBlocks: string[] = [];

  for (const block of HOSPITAL_BLOCKS) {
    const gate = HOSPITAL_GATES[block.preferredGate];
    const script = buildTtsBlockScript(block);

    assert.ok(script.startsWith(`Đây là khối nhà ${block.code}, ${block.name},`), `${block.code}: mở đầu sai`);
    assert.ok(script.includes(`quy mô ${block.floors} tầng`), `${block.code}: thiếu quy mô tầng`);
    assert.ok(script.includes(block.summary), `${block.code}: thiếu mô tả chuẩn của khối`);
    assert.ok(script.includes(gate.name), `${block.code}: phải nhắc đúng cổng gần nhất "${gate.name}"`);
    for (const floor of selectTtsFocusFloors(block)) {
      assert.ok(script.includes(floor.label), `${block.code}: thiếu nhãn tầng ${floor.label}`);
      assert.ok(script.includes(floor.departments[0]), `${block.code}: thiếu khoa đầu tiên của ${floor.label}`);
    }

    if (block.preferredGate === 'gate_rear') {
      rearGateBlocks.push(block.code);
      // Cổng Đường vành đai (phía sau, nối từ Trần Hưng Đạo) không nằm trên đường Cù Chính Lan.
      assert.doesNotMatch(script, /Cù Chính Lan/i, `${block.code} dùng cổng vành đai nhưng vẫn nhắc Cù Chính Lan: ${script}`);
      assert.match(script, /kết nối từ Đường Trần Hưng Đạo vào Đường vành đai/);
      assert.match(script, new RegExp(`Quý khách nên di chuyển qua ${escapeRegExp(gate.name)}`));
    } else {
      assert.match(script, /trên đường Cù Chính Lan/, `${block.code} dùng ${gate.id} nhưng thiếu "trên đường Cù Chính Lan"`);
      assert.doesNotMatch(script, /Đường vành đai|Trần Hưng Đạo/);
    }
  }

  // Đúng 7 khối dùng Cổng Đường vành đai theo dữ liệu chuẩn.
  assert.deepEqual(rearGateBlocks.sort(), ['C14', 'GAS', 'NXNT', 'TB', 'TD', 'TN', 'ĐT'].sort());

  // Phạm vi route / overview giữ nguyên hành vi.
  const routeScript = buildTtsScript({
    scope: 'route',
    block: null,
    routeSummary: 'Đi từ Cầu Hữu Nghị vào Cổng số 1, đích đến khối B3.',
  });
  assert.match(routeScript, /^Hướng dẫn lộ trình vào Bệnh viện Đa khoa Hòa Bình\./);
  assert.ok(routeScript.includes('Đi từ Cầu Hữu Nghị vào Cổng số 1, đích đến khối B3.'));
  const overviewScript = buildTtsScript({ scope: 'overview', block: null, routeSummary: '' });
  assert.match(overviewScript, /^Chào mừng quý khách/);
  // scope 'block' nhưng blockId không tồn tại → rơi về lời chào tổng quan, không crash.
  assert.equal(buildTtsScript({ scope: 'block', block: null, routeSummary: '' }), overviewScript);
});

// --- Kiểm thử tích hợp route với client Gemini giả (không gọi mạng) ---

const FAKE_GUIDE_ANSWER =
  'Bạn nên đến Nhà B3 (Tầng 1 – Chẩn đoán hình ảnh) để làm cận lâm sàng, sau đó ghé Nhà thuốc TH. Căng tin CT ở gần Nhà B8; Phòng Bảo vệ BV ngay Cổng số 1.';

interface FakeServerCapture {
  guidePrompts: string[];
  audioInputs: string[];
}

async function withFakeGeminiServer(
  run: (baseUrl: string, capture: FakeServerCapture) => Promise<void>,
): Promise<void> {
  const capture: FakeServerCapture = { guidePrompts: [], audioInputs: [] };
  const fakeAi = {
    interactions: {
      create: async (params: { input?: string }) => {
        capture.guidePrompts.push(String(params?.input ?? ''));
        return { outputs: [{ type: 'text', text: FAKE_GUIDE_ANSWER }] };
      },
    },
  };
  const fakeAudioAi = {
    interactions: {
      create: async (params: { input?: string }) => {
        capture.audioInputs.push(String(params?.input ?? ''));
        return { output_audio: { data: 'UklGRg==', mime_type: 'audio/wav' } };
      },
    },
  };
  const app = createApp({
    aiClient: fakeAi as unknown as GoogleGenAI,
    audioAiClient: fakeAudioAi as unknown as GoogleGenAI,
  });
  const server: Server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`, capture);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
      // fetch (undici) giữ kết nối keep-alive: đóng cưỡng bức để test không bị treo.
      server.closeAllConnections?.();
    });
  }
}

function postJson(baseUrl: string, route: string, body: unknown): Promise<Response> {
  return fetch(`${baseUrl}${route}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('API /api/ai/guide và /api/ai/tts dùng đúng nội dung đã sửa (client Gemini giả, không gọi mạng)', async () => {
  await withFakeGeminiServer(async (baseUrl, capture) => {
    // --- /api/ai/guide: prompt thực gửi AI sinh cổng từ HOSPITAL_GATES ---
    const guideRes = await postJson(baseUrl, '/api/ai/guide', {
      question: 'Tôi muốn khám tổng quát, nên vào cổng nào?',
      selectedBlockId: 'B3',
    });
    assert.equal(guideRes.status, 200);
    const guideBody = (await guideRes.json()) as {
      answer: string;
      mentionedBlocks: string[];
      sources: unknown[];
    };
    assert.equal(guideBody.answer, FAKE_GUIDE_ANSWER);
    // Thứ tự xuất hiện trong câu trả lời, gồm cả các mã TH/CT/BV/B8 từng bị bỏ sót hoặc bị cắt.
    assert.deepEqual(guideBody.mentionedBlocks, ['B3', 'TH', 'CT', 'B8', 'BV']);
    assert.deepEqual(guideBody.sources, []);

    const sentPrompt = capture.guidePrompts[capture.guidePrompts.length - 1];
    assert.ok(sentPrompt, 'Route /api/ai/guide phải gọi ai.interactions.create');
    for (const gate of Object.values(HOSPITAL_GATES)) {
      assert.ok(sentPrompt.includes(gate.name), `Prompt gửi AI thiếu cổng ${gate.name}`);
    }
    assert.doesNotMatch(sentPrompt, /Cổng số 3|Cổng số 1\/2\/3/);
    assert.ok(sentPrompt.includes('Người dùng đang xem khối nhà [B3]'));
    assert.ok(sentPrompt.includes('Câu hỏi của người dùng: Tôi muốn khám tổng quát, nên vào cổng nào?'));

    // --- /api/ai/tts: mọi khối đều trả đúng lời thuyết minh đã sửa ---
    for (const block of HOSPITAL_BLOCKS) {
      const res = await postJson(baseUrl, '/api/ai/tts', { scope: 'block', blockId: block.id });
      assert.equal(res.status, 200, `TTS lỗi cho khối ${block.code}`);
      const body = (await res.json()) as { script: string; audioDataUrl: string };
      assert.equal(body.script, buildTtsBlockScript(block), `TTS ${block.code} không khớp helper`);
      assert.equal(capture.audioInputs[capture.audioInputs.length - 1], body.script, 'Audio phải đọc đúng script');
      assert.match(body.audioDataUrl, /^data:audio\/wav;base64,/);
      if (block.preferredGate === 'gate_rear') {
        assert.doesNotMatch(body.script, /Cù Chính Lan/i, `TTS ${block.code} vẫn ghi sai Cù Chính Lan`);
      }
    }

    // Một số khối trọng tâm: kiểm tra nội dung thực tế trả về qua HTTP.
    const ttsB3 = (await (await postJson(baseUrl, '/api/ai/tts', { scope: 'block', blockId: 'B3' })).json()) as {
      script: string;
    };
    assert.match(ttsB3.script, /Tầng 1 có Khoa Chẩn đoán hình ảnh/);
    assert.ok(ttsB3.script.indexOf('Tầng 1 có') < ttsB3.script.indexOf('Tầng 2 có'));

    const ttsDoi = (await (await postJson(baseUrl, '/api/ai/tts', { scope: 'block', blockId: 'ĐT' })).json()) as {
      script: string;
    };
    assert.ok(ttsDoi.script.includes(HOSPITAL_GATES.gate_rear.name));
    assert.doesNotMatch(ttsDoi.script, /Cù Chính Lan/i);
    assert.match(ttsDoi.script, /Đường vành đai/);

    // Phạm vi route vẫn hoạt động.
    const routeRes = await postJson(baseUrl, '/api/ai/tts', {
      scope: 'route',
      routeSummary: 'Đi từ Cầu Hữu Nghị vào Cổng số 1, đích đến khối B3.',
    });
    assert.equal(routeRes.status, 200);
    const routeBody = (await routeRes.json()) as { script: string };
    assert.match(routeBody.script, /^Hướng dẫn lộ trình vào Bệnh viện Đa khoa Hòa Bình\./);
    assert.equal(capture.audioInputs[capture.audioInputs.length - 1], routeBody.script);
  });
});

// ============================================================================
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
