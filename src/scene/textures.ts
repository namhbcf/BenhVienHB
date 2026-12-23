import * as THREE from 'three';
import type { BlockCategory } from '../data/hospitalData';

function configureColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeat = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// Art-direction helpers — "Sổ tay chỉ dẫn" / BVĐK Hòa Bình (§6 tài liệu 04)
// Bảng màu ấm, trầm: tường kem, kính xanh lục, biển xanh thương hiệu, đỏ gạch.
// Font dùng "Be Vietnam Pro" (đã nạp trong index.html) để hiển thị đủ dấu tiếng Việt.
// ---------------------------------------------------------------------------

const SIGN_SANS = '"Be Vietnam Pro", "Segoe UI", Tahoma, sans-serif';
const SIGN_MONO = '"JetBrains Mono", Consolas, monospace';

const PALETTE = {
  brandBlue: '#1F8FCB',
  brandBlueDeep: '#17679A',
  brandBlueNight: '#155F8E',
  hospitalRed: '#B3261E',
  softOrange: '#F08A24',
  ivory: '#F6F1E4',
  stoneFrame: '#8D8778',
  inkNavy: '#1F3345',
} as const;

function parseHexColor(input: string): [number, number, number] | null {
  if (typeof input !== 'string') return null;
  const match = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(input.trim());
  if (!match) return null;
  let hex = match[1];
  if (hex.length === 3) {
    hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  }
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

/** amount > 0 pha trắng (sáng lên), amount < 0 pha đen (tối đi). */
function shadeHex(hex: string, amount: number): string {
  const rgb = parseHexColor(hex) ?? [128, 128, 128];
  const target = amount >= 0 ? 255 : 0;
  const t = Math.max(0, Math.min(1, Math.abs(amount)));
  return rgbToHex(
    rgb[0] + (target - rgb[0]) * t,
    rgb[1] + (target - rgb[1]) * t,
    rgb[2] + (target - rgb[2]) * t,
  );
}

/** Pha giữa hai màu kiểu CSS (t = 0 → a, t = 1 → b). */
function mixHex(a: string, b: string, t: number): string {
  const ca = parseHexColor(a) ?? [128, 128, 128];
  const cb = parseHexColor(b) ?? [128, 128, 128];
  const k = Math.max(0, Math.min(1, t));
  return rgbToHex(
    ca[0] + (cb[0] - ca[0]) * k,
    ca[1] + (cb[1] - ca[1]) * k,
    ca[2] + (cb[2] - ca[2]) * k,
  );
}

function hexAlpha(hex: string, alpha: number): string {
  const rgb = parseHexColor(hex) ?? [0, 0, 0];
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.max(0, Math.min(1, alpha))})`;
}

/** Chấp nhận hex có/không dấu #; trả về hex chuẩn hoặc fallback. */
function sanitizeHexColor(input: string, fallback: string): string {
  const rgb = parseHexColor(input);
  return rgb ? rgbToHex(rgb[0], rgb[1], rgb[2]) : fallback;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** PRNG nhỏ, tất định — không dùng Math.random để texture không nhấp nháy giữa các lần dựng. */
function mulberry32(seedInput: number): () => number {
  let a = seedInput >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Thu nhỏ cỡ chữ tới khi vừa maxWidth. */
function fitSingleLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
  weight: number | string,
  family: string,
): number {
  let size = Math.max(minSize, Math.round(startSize));
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 2;
  }
  ctx.font = `${weight} ${minSize}px ${family}`;
  return minSize;
}

/** Cắt bớt chuỗi và thêm dấu … để không bao giờ tràn khỏi bề ngang biển. */
function truncateToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const chars = Array.from(text);
  while (chars.length > 1) {
    chars.pop();
    const candidate = `${chars.join('').trimEnd()}…`;
    if (ctx.measureText(candidate).width <= maxWidth) return candidate;
  }
  return chars.join('');
}

/**
 * Chọn cỡ chữ + xuống dòng cho biển/banner:
 * 1) Ưu tiên 1 dòng, giảm cỡ từ startSize xuống minSingleSize.
 * 2) Nếu vẫn không vừa và cho phép 2 dòng: thử chia tại khoảng trắng (gần giữa trước).
 * 3) Cuối cùng: cỡ minSize, tối đa 2 dòng, cắt đuôi bằng dấu … — không tràn biển.
 */
function fitSignText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
  weight: number | string,
  family: string,
  options: { minSingleSize?: number; maxLines?: 1 | 2; twoLineStartSize?: number } = {},
): { lines: string[]; size: number } {
  const maxLines = options.maxLines ?? 2;
  const minSingle = Math.max(
    minSize,
    Math.min(Math.round(startSize), Math.round(options.minSingleSize ?? startSize)),
  );
  // 1) Một dòng
  for (let size = Math.round(startSize); size >= minSingle; size -= 2) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) return { lines: [text], size };
  }
  // 2) Hai dòng, cỡ lớn nhất có thể
  if (maxLines >= 2) {
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length > 1) {
      const twoLineStart = Math.max(
        minSize,
        Math.min(
          Math.round(startSize),
          Math.round(options.twoLineStartSize ?? startSize * 0.94),
        ),
      );
      for (let size = twoLineStart; size >= minSize; size -= 2) {
        ctx.font = `${weight} ${size}px ${family}`;
        const mid = Math.floor(words.length / 2);
        const splits: number[] = [];
        for (let d = 0; d < words.length; d++) {
          for (const c of d === 0 ? [0] : [d, -d]) {
            const split = mid + c;
            if (split > 0 && split < words.length && !splits.includes(split)) {
              splits.push(split);
            }
          }
        }
        splits.sort(
          (a, b) => Math.abs(a - words.length / 2) - Math.abs(b - words.length / 2),
        );
        for (const split of splits) {
          const l1 = words.slice(0, split).join(' ');
          const l2 = words.slice(split).join(' ');
          if (
            ctx.measureText(l1).width <= maxWidth &&
            ctx.measureText(l2).width <= maxWidth
          ) {
            return { lines: [l1, l2], size };
          }
        }
      }
    }
  }
  // 3) Phương án cuối: cỡ nhỏ nhất + cắt đuôi
  ctx.font = `${weight} ${minSize}px ${family}`;
  if (maxLines >= 2) {
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length > 1) {
      const mid = Math.ceil(words.length / 2);
      const l1 = truncateToWidth(ctx, words.slice(0, mid).join(' '), maxWidth);
      const l2 = truncateToWidth(ctx, words.slice(mid).join(' '), maxWidth);
      if (l1 && l2) return { lines: [l1, l2], size: minSize };
    }
  }
  return { lines: [truncateToWidth(ctx, text, maxWidth)], size: minSize };
}

/**
 * Architectural horizontal facade plaque mounted on the front vertical parapet of a building
 * (e.g. "NHÀ B8 · 5 TẦNG" or "NHÀ B3 · KHÁM & PHẪU THUẬT").
 */
export function createFacadeHeaderSignTexture(
  code: string,
  subtitle: string,
  category: BlockCategory,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Biển chữ nổi gắn diềm: xanh thương hiệu #1F8FCB chữ trắng cho khối lâm sàng/kỹ thuật,
  // nền trắng ngà viền xám + mã đỏ #B3261E cho khối hành chính (bỏ hẳn đỏ/cam/indigo chói).
  const isIvoryPlaque = category === 'admin';

  // Nền
  const bg = ctx.createLinearGradient(0, 0, 0, 128);
  if (isIvoryPlaque) {
    bg.addColorStop(0, '#FAF6EC');
    bg.addColorStop(1, '#EFE8D8');
  } else {
    bg.addColorStop(0, '#2498D2');
    bg.addColorStop(0.55, PALETTE.brandBlue);
    bg.addColorStop(1, '#1A80B8');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);

  // Viền trong mảnh, tông ngà/trầm thay vì trắng tinh
  ctx.strokeStyle = isIvoryPlaque ? PALETTE.stoneFrame : hexAlpha(PALETTE.ivory, 0.82);
  ctx.lineWidth = 4;
  ctx.strokeRect(7, 7, 498, 114);

  // Ô mã khối bên trái: bo góc nhẹ, tương phản rõ
  const codeBoxX = 16;
  const codeBoxY = 16;
  const codeBoxW = 148;
  const codeBoxH = 96;
  ctx.beginPath();
  ctx.roundRect(codeBoxX, codeBoxY, codeBoxW, codeBoxH, 7);
  if (isIvoryPlaque) {
    ctx.fillStyle = PALETTE.brandBlue;
  } else {
    ctx.fillStyle = PALETTE.ivory;
  }
  ctx.fill();
  if (isIvoryPlaque) {
    ctx.strokeStyle = '#B3261E';
    ctx.lineWidth = 7;
    ctx.stroke();
  }

  ctx.fillStyle = isIvoryPlaque ? '#FFFFFF' : PALETTE.hospitalRed;
  const codeFit = fitSingleLine(ctx, code, codeBoxW - 22, code.length >= 4 ? 46 : 68, 26, 800, SIGN_SANS);
  ctx.font = `800 ${codeFit}px ${SIGN_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, codeBoxX + codeBoxW / 2, codeBoxY + codeBoxH / 2 + 2);

  // Gạch nhấn cam nhẹ (chỉ chi tiết nhỏ, không phủ màu)
  if (!isIvoryPlaque) {
    ctx.fillStyle = hexAlpha(PALETTE.softOrange, 0.9);
    ctx.fillRect(codeBoxX, 116, codeBoxW, 4);
  }

  // Tên khối: in hoa, tự co cỡ chữ để không cắt cụt
  const titleText = subtitle.toUpperCase();
  const titleSize = fitSingleLine(ctx, titleText, 314, 30, 16, 700, SIGN_SANS);
  ctx.fillStyle = isIvoryPlaque ? PALETTE.inkNavy : '#FFFDF7';
  ctx.font = `700 ${titleSize}px ${SIGN_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(titleText, 182, 66);

  // Dải đỏ mảnh/phụ bên dưới tên khối
  ctx.fillStyle = isIvoryPlaque ? PALETTE.hospitalRed : hexAlpha(PALETTE.ivory, 0.55);
  ctx.fillRect(182, 88, Math.min(120, ctx.measureText(titleText).width), 3);

  return configureColorTexture(canvas, anisotropy);
}

/**
 * Vertical standing-edge architectural building number mounted directly on the
 * vertical standing wall/pier of the building ("cạnh đứng tòa nhà giống thực tế").
 * Uses bold solid accent backing + crisp pure-white lettering so numbers read effortlessly from afar.
 */
export function createVerticalEdgeSignTexture(
  code: string,
  floors: number,
  category: BlockCategory,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  // Pano đứng ốp cạnh tường: nền xanh thương hiệu (khối hành chính dùng nền trắng ngà viền xám),
  // chữ trắng hoặc đỏ gạch #B3261E — bỏ các mảng đỏ/cam/indigo bão hoà cũ.
  const isIvoryPlaque = category === 'admin';

  const bg = ctx.createLinearGradient(0, 0, 0, 384);
  if (isIvoryPlaque) {
    bg.addColorStop(0, '#FBF7EE');
    bg.addColorStop(1, '#EFE8D7');
  } else {
    bg.addColorStop(0, '#238FC9');
    bg.addColorStop(0.5, PALETTE.brandBlue);
    bg.addColorStop(1, '#1A80B8');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 384);

  // Khung trong: viền ngà trên nền xanh / viền xám đá trên nền ngà
  ctx.strokeStyle = isIvoryPlaque ? PALETTE.stoneFrame : hexAlpha(PALETTE.ivory, 0.9);
  ctx.lineWidth = 9;
  ctx.strokeRect(11, 11, 234, 362);
  ctx.strokeStyle = isIvoryPlaque ? hexAlpha(PALETTE.brandBlue, 0.55) : hexAlpha('#FFFFFF', 0.28);
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 216, 344);

  const labelColor = isIvoryPlaque ? PALETTE.inkNavy : PALETTE.ivory;
  const codeColor = isIvoryPlaque ? PALETTE.hospitalRed : '#FFFDF7';
  const bandColor = isIvoryPlaque ? PALETTE.brandBlue : PALETTE.brandBlueNight;
  const bandTextColor = isIvoryPlaque ? '#FFFDF7' : PALETTE.ivory;

  // Nhãn trên "NHÀ"
  ctx.fillStyle = labelColor;
  ctx.font = `800 38px ${SIGN_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NHÀ', 128, 66);

  // Đường phân cách mảnh + chấm cam nhỏ
  ctx.fillStyle = hexAlpha(isIvoryPlaque ? PALETTE.stoneFrame : '#FFFFFF', 0.5);
  ctx.fillRect(44, 100, 168, 3);
  ctx.fillStyle = hexAlpha(PALETTE.softOrange, 0.9);
  ctx.fillRect(114, 95, 28, 4);

  // Mã khối lớn (B8, B6, B3, B7, B9, A1...)
  ctx.fillStyle = codeColor;
  const fontSize = code.length >= 4 ? 70 : code.length === 3 ? 94 : 128;
  const codeFit = fitSingleLine(ctx, code, 204, fontSize, 42, 800, SIGN_SANS);
  ctx.font = `800 ${codeFit}px ${SIGN_SANS}`;
  ctx.fillText(code, 128, 198);

  // Dải dưới: số tầng, chữ ngà trên nền xanh đậm (không dùng nền navy đen + vàng chói cũ)
  ctx.beginPath();
  ctx.roundRect(26, 286, 204, 72, 6);
  ctx.fillStyle = bandColor;
  ctx.fill();
  ctx.strokeStyle = isIvoryPlaque ? hexAlpha('#FFFFFF', 0.45) : hexAlpha(PALETTE.ivory, 0.35);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = bandTextColor;
  const floorLabel = floors > 1 ? `${floors} TẦNG` : '1 TẦNG';
  ctx.font = `700 30px ${SIGN_MONO}`;
  ctx.fillText(floorLabel, 128, 324);

  return configureColorTexture(canvas, anisotropy);
}

/**
 * Hero main signboard mounted on Nhà B3 front parapet ("BỆNH VIỆN ĐA KHOA TỈNH HÒA BÌNH").
 */
export function createHospitalHeroBannerTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // Banner chính giảm chói: nền trắng ngà ấm, dòng trên navy, dòng dưới đỏ gạch #B3261E,
  // dải xanh dương–trắng–cam nhẹ ở chân banner.
  const bg = ctx.createLinearGradient(0, 0, 0, 160);
  bg.addColorStop(0, '#FBF8EF');
  bg.addColorStop(0.7, PALETTE.ivory);
  bg.addColorStop(1, '#EFE7D5');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 160);

  // Viền kép tông xám đá/ngà, không dùng đỏ tươi
  ctx.strokeStyle = PALETTE.stoneFrame;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 1012, 148);
  ctx.strokeStyle = hexAlpha(PALETTE.brandBlue, 0.55);
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 996, 132);

  // Vệt màu thương hiệu nhẹ ở hai bên (xanh dương – cam nhạt), không chiếm nền chữ
  ctx.fillStyle = hexAlpha(PALETTE.brandBlue, 0.85);
  ctx.fillRect(26, 26, 8, 108);
  ctx.fillStyle = hexAlpha(PALETTE.softOrange, 0.9);
  ctx.fillRect(40, 26, 8, 108);
  ctx.fillRect(976, 26, 8, 108);
  ctx.fillStyle = hexAlpha(PALETTE.brandBlue, 0.85);
  ctx.fillRect(990, 26, 8, 108);

  // Dòng chính: tên bệnh viện chữ đỏ gạch (không chói)
  const title = 'BỆNH VIỆN ĐA KHOA HÒA BÌNH';
  const titleSize = fitSingleLine(ctx, title, 900, 58, 34, 800, SIGN_SANS);
  ctx.fillStyle = PALETTE.hospitalRed;
  ctx.font = `800 ${titleSize}px ${SIGN_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 512, 68);

  // Dòng phụ navy nhỏ: địa danh / tinh thần phục vụ
  ctx.fillStyle = PALETTE.inkNavy;
  ctx.font = `600 24px ${SIGN_SANS}`;
  ctx.fillText('PHỤC VỤ SỨC KHỎE NHÂN DÂN · TỈNH HÒA BÌNH', 512, 118);

  // Dải chân mảnh xanh dương – cam
  ctx.fillStyle = PALETTE.brandBlue;
  ctx.fillRect(120, 140, 620, 4);
  ctx.fillStyle = PALETTE.softOrange;
  ctx.fillRect(744, 140, 160, 4);

  return configureColorTexture(canvas, anisotropy);
}

/**
 * Main gate arch header board ("BỆNH VIỆN ĐA KHOA TỈNH HÒA BÌNH — CỔNG SỐ 1 / CỔNG SỐ 2").
 */
export function createGateArchTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  // Biển cổng chào thực tế: nền trắng ngà/đá sáng, chữ đỏ gạch #B3261E và navy,
  // accentHex (màu người gọi truyền) chỉ dùng làm dải nhấn mảnh — không phủ nền chói.
  const accent = sanitizeHexColor(accentHex, PALETTE.hospitalRed);
  const accentIsWarmRed = (() => {
    const rgb = parseHexColor(accent);
    return !!rgb && rgb[0] > 130 && rgb[0] > rgb[2] + 40;
  })();
  const titleColor = accentIsWarmRed ? PALETTE.hospitalRed : PALETTE.inkNavy;
  const subColor = accentIsWarmRed ? PALETTE.inkNavy : PALETTE.brandBlueDeep;
  const trimColor = accentIsWarmRed ? mixHex(accent, PALETTE.hospitalRed, 0.45) : PALETTE.brandBlue;

  const bg = ctx.createLinearGradient(0, 0, 0, 192);
  bg.addColorStop(0, '#FBF7EC');
  bg.addColorStop(0.55, '#F5EEDD');
  bg.addColorStop(1, '#E9E0CB');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 192);

  // Gờ đá trên/dưới gợi chất cổng bệnh viện công lập
  ctx.fillStyle = '#D8D0BC';
  ctx.fillRect(0, 0, 1024, 12);
  ctx.fillRect(0, 180, 1024, 12);
  ctx.fillStyle = hexAlpha(PALETTE.stoneFrame, 0.55);
  ctx.fillRect(0, 12, 1024, 2);
  ctx.fillRect(0, 178, 1024, 2);

  // Khung trong mảnh màu nhấn + dải màu bên trái/phải
  ctx.strokeStyle = hexAlpha(trimColor, 0.8);
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 22, 984, 148);
  ctx.fillStyle = trimColor;
  ctx.fillRect(20, 22, 10, 148);
  ctx.fillRect(994, 22, 10, 148);

  // Dòng chính: chữ in hoa đậm, tự co vừa khung
  const mainText = title.toUpperCase();
  const titleSize = fitSingleLine(ctx, mainText, 892, 50, 26, 800, SIGN_SANS);
  ctx.fillStyle = titleColor;
  ctx.font = `800 ${titleSize}px ${SIGN_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mainText, 512, 76);

  // Đường kẻ mảnh ngăn hai dòng
  ctx.fillStyle = hexAlpha(PALETTE.stoneFrame, 0.45);
  ctx.fillRect(220, 112, 584, 2);

  // Dòng phụ navy/đỏ trầm
  const subText = subtitle.toUpperCase();
  const subSize = fitSingleLine(ctx, subText, 892, 30, 16, 700, SIGN_SANS);
  ctx.fillStyle = subColor;
  ctx.font = `700 ${subSize}px ${SIGN_SANS}`;
  ctx.fillText(subText, 512, 146);

  return configureColorTexture(canvas, anisotropy);
}

/**
 * Subtle crisp code stamp for rooftop plan-view legibility.
 */
export function createRoofCodeTexture(
  code: string,
  floors: number,
  isTerracotta: boolean,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 128);

  // Tag mã khối trên mặt bằng cutaway: nền xanh thương hiệu #1F8FCB hoặc trắng ngà viền xám,
  // thay vì tag đỏ/indigo/đen bão hoà. Trên ngói đỏ dùng nền trắng ngà để đủ tương phản.
  const ivoryTag = isTerracotta;
  const tagBg = ivoryTag ? 'rgba(246, 241, 228, 0.94)' : 'rgba(31, 143, 203, 0.94)';
  const tagFrame = ivoryTag ? 'rgba(141, 135, 120, 0.9)' : 'rgba(246, 241, 228, 0.6)';
  const codeColor = ivoryTag ? PALETTE.hospitalRed : '#FFFDF7';
  const floorColor = ivoryTag ? PALETTE.brandBlueDeep : '#E9F4F9';

  const tagW = code.length >= 4 ? 196 : 160;
  const tagH = floors > 1 ? 104 : 78;
  const tx = (256 - tagW) / 2;
  const ty = (128 - tagH) / 2;
  ctx.beginPath();
  ctx.roundRect(tx, ty, tagW, tagH, 9);
  ctx.fillStyle = tagBg;
  ctx.fill();
  ctx.strokeStyle = tagFrame;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = codeColor;
  const fontSize = code.length >= 4 ? 48 : code.length === 3 ? 58 : 68;
  const codeFit = fitSingleLine(ctx, code, tagW - 26, fontSize, 30, 800, SIGN_SANS);
  ctx.font = `800 ${codeFit}px ${SIGN_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, 128, floors > 1 ? ty + 38 : ty + tagH / 2 + 2);

  if (floors > 1) {
    ctx.fillStyle = floorColor;
    ctx.font = `600 21px ${SIGN_MONO}`;
    ctx.fillText(`${floors} TẦNG`, 128, ty + 78);
  }

  return configureColorTexture(canvas, anisotropy);
}

/**
 * Painted asphalt text marking (street names, gate labels, directions).
 */
export function createRoadMarkingTexture(
  text: string,
  color: string,
  anisotropy: number,
  bgStroke?: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 160);

  ctx.font = '800 58px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (bgStroke) {
    ctx.strokeStyle = bgStroke;
    ctx.lineWidth = 10;
    ctx.strokeText(text, 512, 82);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, 512, 82);

  return configureColorTexture(canvas, anisotropy);
}

/**
 * Painted red turn-in arrows right at Cổng số 1 & Cổng số 2 on Đường Cù Chính Lan
 * matching the official orange diagram!
 */
export function createGateTurnArrowsTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 256);

  ctx.strokeStyle = '#ef4444';
  ctx.fillStyle = '#ef4444';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Left curved arrow turning UP into gate (from Hướng Hà Nội -X)
  ctx.beginPath();
  ctx.moveTo(70, 185);
  ctx.quadraticCurveTo(195, 185, 195, 68);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(195, 34);
  ctx.lineTo(160, 88);
  ctx.lineTo(230, 88);
  ctx.closePath();
  ctx.fill();

  // Right curved arrow turning UP into gate (from Hướng Trung tâm TP +X)
  ctx.beginPath();
  ctx.moveTo(442, 185);
  ctx.quadraticCurveTo(317, 185, 317, 68);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(317, 34);
  ctx.lineTo(282, 88);
  ctx.lineTo(352, 88);
  ctx.closePath();
  ctx.fill();

  return configureColorTexture(canvas, anisotropy);
}

/**
 * Sleek Google Maps-style navigation ribbon texture:
 * crisp dark-blue outer casing, smooth Google navigation blue core, and delicate subtle directional micro-chevrons.
 */
export function createRouteChevronTexture(
  primaryColor: string,
  chevronColor: string,
  anisotropy: number,
  casingColor = '#1756b8',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Smooth Google Maps blue vertical gradient across the strip width
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, primaryColor);
  grad.addColorStop(0.5, primaryColor);
  grad.addColorStop(1, primaryColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  // Subtle center sheen for smooth Google Maps vector polish
  const sheen = ctx.createLinearGradient(0, 18, 0, 110);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.03)');
  sheen.addColorStop(1, 'rgba(15,23,42,0.10)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 18, 256, 92);

  // Crisp Google Maps darker casing edges
  ctx.fillStyle = casingColor;
  ctx.fillRect(0, 0, 256, 16);
  ctx.fillRect(0, 112, 256, 16);

  // Hairline inner highlight inside casing for ultra-sharp road contrast
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(0, 16, 256, 3);
  ctx.fillRect(0, 109, 256, 3);

  // Refined, subtle forward-pointing micro-chevrons (Google Maps style, never chunky)
  ctx.strokeStyle = chevronColor;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const offset of [64, 192]) {
    ctx.beginPath();
    ctx.moveTo(offset - 12, 44);
    ctx.lineTo(offset + 10, 64);
    ctx.lineTo(offset - 12, 84);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  return configureColorTexture(canvas, anisotropy, true);
}

/**
 * Subtle corrugated terracotta tile normal/albedo canvas texture for hospital pitched roofs.
 */
export function createTerracottaRoofTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Ngói đất nung đỏ trầm #A9553F (không còn #cf5c49 chói), biến thể tự nhiên & rêu loang nhẹ.
  ctx.fillStyle = '#A9553F';
  ctx.fillRect(0, 0, 256, 256);

  const rand = mulberry32(0xa9553f);
  const tileVariants = ['#B5684F', '#95493A', '#A9553F', '#9F5340'];

  // Hàng ngói âm dương: mỗi viên một sắc độ nhẹ, tất định
  const courseH = 16;
  const tileW = 24;
  for (let y = 0; y < 256; y += courseH) {
    const offset = (y / courseH) % 2 === 0 ? 0 : tileW / 2;
    for (let x = -tileW; x < 256; x += tileW) {
      const tx = x + offset;
      const pick = tileVariants[Math.floor(rand() * tileVariants.length)];
      ctx.fillStyle = pick;
      ctx.fillRect(tx, y, tileW - 1, courseH - 1);
      // Ánh trời hắt nhẹ trên đầu viên ngói (sống ngói)
      ctx.fillStyle = 'rgba(255, 236, 215, 0.07)';
      ctx.fillRect(tx + 2, y + 1, tileW - 5, 3);
      // Bóng rãnh ngang giữa các hàng
      ctx.fillStyle = 'rgba(64, 26, 20, 0.28)';
      ctx.fillRect(tx, y + courseH - 2, tileW, 2);
      // Rãnh dọc mảnh
      ctx.fillStyle = 'rgba(70, 28, 22, 0.16)';
      ctx.fillRect(tx + tileW - 1, y, 1, courseH);
    }
  }

  // Rêu loang nhẹ (xanh rêu trầm, alpha thấp) tập trung thành cụm — không phủ đều
  for (let i = 0; i < 46; i++) {
    const mx = rand() * 256;
    const my = rand() * 256;
    const mr = 6 + rand() * 16;
    const moss = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
    const strong = rand() > 0.55;
    moss.addColorStop(0, strong ? 'rgba(95, 110, 72, 0.20)' : 'rgba(110, 120, 82, 0.12)');
    moss.addColorStop(1, 'rgba(95, 110, 72, 0)');
    ctx.fillStyle = moss;
    ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
  }

  // Vệt ẩm mưa chảy dọc rất nhẹ
  for (let i = 0; i < 14; i++) {
    const sx = rand() * 256;
    ctx.fillStyle = 'rgba(48, 32, 28, 0.07)';
    ctx.fillRect(sx, 0, 2 + rand() * 3, 256);
  }

  const tex = configureColorTexture(canvas, anisotropy, true);
  tex.repeat.set(6, 4);
  return tex;
}

/**
 * Red 5-point star plaza medallion inside Cổng số 1 (matching architectural reference).
 */
export function createStarPlazaTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const cx = 128;
  const cy = 128;
  const outer = 104;
  const inner = 42;

  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  // Sao đỏ gạch trầm trong vòng tròn sơn nền xi măng nhạt (bớt đỏ chói #dc2626)
  ctx.fillStyle = '#B3261E';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#F6F1E4';
  ctx.stroke();

  // Gờ nền mảnh tông xám ấm, chìm
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(141, 135, 120, 0.55)';
  ctx.beginPath();
  ctx.arc(cx, cy, outer + 12, 0, Math.PI * 2);
  ctx.stroke();

  return configureColorTexture(canvas, anisotropy);
}

type FacadeWallGroup =
  | 'outpatient'
  | 'inpatient'
  | 'technical'
  | 'admin'
  | 'funeral'
  | 'service';

interface FacadeWallPalette {
  /** Sơn tường chính (ấm, không bao giờ dùng #ffffff). */
  wall: string;
  /** Diềm parapet / gờ sáng phía trên. */
  parapet: string;
  /** Gờ slab, ô văng, bệ cửa. */
  trim: string;
  /** Vật liệu chân ốp 1,2 m: granite xám #8C877D hoặc gạch trắng #EEF0EA có ron. */
  plinth: 'granite' | 'tile';
  /** Lưới hoa sắt vàng #D9B24C ở tầng 1–2. */
  grille: boolean;
}

// Bảng màu tường theo nhóm chức năng — §6.2 tài liệu 04-art direction.
const FACADE_WALL_PALETTES: Record<FacadeWallGroup, FacadeWallPalette> = {
  outpatient: { wall: '#EFE1C2', parapet: '#F5EAD2', trim: '#E3D0A9', plinth: 'granite', grille: true },
  inpatient: { wall: '#EDE2CB', parapet: '#F5EFE1', trim: '#DCCFB4', plinth: 'granite', grille: true },
  technical: { wall: '#ECE9DF', parapet: '#F5F2E9', trim: '#D6D2C5', plinth: 'tile', grille: true },
  admin: { wall: '#E6E4D8', parapet: '#F1EFE6', trim: '#CECABB', plinth: 'granite', grille: true },
  funeral: { wall: '#E6D8B6', parapet: '#F1E8D1', trim: '#D4C39A', plinth: 'granite', grille: true },
  service: { wall: '#DCE8E6', parapet: '#EEF4F2', trim: '#BCD3CF', plinth: 'tile', grille: true },
};

const FACADE_BLOCK_GROUPS: Record<string, FacadeWallGroup> = {
  A2: 'outpatient',
  A6: 'outpatient',
  B5: 'inpatient',
  B6: 'inpatient',
  B7: 'inpatient',
  B8: 'inpatient',
  B9: 'inpatient',
  B11: 'inpatient',
  B12: 'inpatient',
  B13: 'inpatient',
  B3: 'technical',
  B4: 'technical',
  B16: 'technical',
  KD: 'technical',
  A1: 'admin',
  PCCC: 'admin',
  ĐT: 'funeral',
  DT: 'funeral',
  HM: 'service',
  BV: 'service',
  TH: 'service',
  PKK: 'service',
  PKC1: 'service',
  PKC2: 'service',
  PKO: 'service',
  ST: 'service',
  CT: 'service',
  C14: 'service',
  TN: 'service',
  TB: 'service',
  GAS: 'service',
  TD: 'service',
  XLNT: 'service',
  NXNT: 'service',
};

/**
 * Xác định nhóm vật liệu tường. Ưu tiên blockId (khi HospitalScene3D truyền vào);
 * nếu chỉ có 4 tham số cũ thì fallback theo category để vẫn giữ tông ấm hợp lý.
 */
function resolveFacadeWallGroup(
  blockId: string | undefined,
  category: BlockCategory,
): FacadeWallGroup {
  if (blockId) {
    const normalized = blockId.normalize('NFC').trim().toUpperCase();
    const mapped = FACADE_BLOCK_GROUPS[normalized];
    if (mapped) return mapped;
  }
  if (category === 'clinical') return 'inpatient';
  if (category === 'admin') return 'admin';
  if (category === 'utility') return 'technical';
  return 'service';
}

interface FacadeLayout {
  W: number;
  H: number;
  bays: number;
  floors: number;
  floorPx: number;
  bayPx: number;
}

function getFacadeLayout(floors: number, widthMeters: number): FacadeLayout {
  const safeFloors = Math.max(1, Math.round(Number.isFinite(floors) ? floors : 1));
  const safeWidth = Number.isFinite(widthMeters) ? widthMeters : 16;
  const bays = Math.max(2, Math.min(12, Math.round(safeWidth / 4.2)));
  const H = Math.max(128, Math.min(512, safeFloors * 96));
  return { W: 512, H, bays, floors: safeFloors, floorPx: H / safeFloors, bayPx: 512 / bays };
}

/**
 * Hình học cửa sổ dùng chung cho facade, bump map và emissive map để 3 lớp khớp nhau.
 * Tầng trệt: bệ cửa cao hơn (chừa 1,2 m chân ốp); các tầng trên giữ tỷ lệ cũ.
 */
function getFacadeWindowSpan(
  f: number,
  layout: FacadeLayout,
): { isGround: boolean; yTop: number; winTop: number; winH: number } {
  const isGround = f === layout.floors - 1;
  const yTop = f * layout.floorPx;
  const winTop = yTop + layout.floorPx * (isGround ? 0.16 : 0.22);
  const winH = layout.floorPx * (isGround ? 0.52 : 0.48);
  return { isGround, yTop, winTop, winH };
}

/**
 * Facade bệnh viện công lập Việt Nam theo art direction §6:
 * - Tường sơn kem/ivory/trắng ngà ấm theo từng nhóm khối (không còn hộp trắng).
 * - Kính xanh lục phản chiếu #3A7F86 → #5FA8A8 → #2C5F6B, trộn ô rèm xanh nhạt #BFD9D2
 *   và ô kính tối #22373A; khung trên trắng #EDEDE8, tầng 1 nâu đen #3B3430.
 * - Chân ốp 1,2 m granite xám #8C877D hoặc gạch trắng #EEF0EA có ron; vệt ố mưa,
 *   rêu nhẹ chân tường; lưới hoa sắt vàng #D9B24C tầng 1–2; điều hòa, gờ slab, ô văng
 *   và diềm parapet sáng màu ở mép trên.
 *
 * Tham số thứ 5 `blockId` là tuỳ chọn — giữ tương thích mọi lời gọi cũ 4 tham số.
 */
export function createHospitalFacadeTexture(
  floors: number,
  widthMeters: number,
  category: BlockCategory,
  anisotropy: number,
  blockId?: string,
): THREE.CanvasTexture {
  const layout = getFacadeLayout(floors, widthMeters);
  const { W, H, bays, floors: safeFloors, floorPx, bayPx } = layout;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const group = resolveFacadeWallGroup(blockId, category);
  const palette = FACADE_WALL_PALETTES[group];
  const seed = hashString(`${(blockId ?? category).normalize('NFC')}|${safeFloors}|${bays}`);
  const rand = mulberry32(seed || 0x51a7);

  // Biến thể sáng/tối nhẹ (±~4,8%) theo từng khối để dãy nhà không phẳng lì
  const wash = (Math.floor(rand() * 9) - 4) * 0.012;
  const wall = shadeHex(palette.wall, wash);
  const parapetColor = shadeHex(palette.parapet, wash);
  const trimColor = shadeHex(palette.trim, wash * 0.6);

  // 1. Nền tường vôi ấm + chuyển sáng nhẹ theo chiều cao
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);
  const wallLight = ctx.createLinearGradient(0, 0, 0, H);
  wallLight.addColorStop(0, 'rgba(255, 250, 238, 0.14)');
  wallLight.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  wallLight.addColorStop(1, 'rgba(72, 56, 38, 0.08)');
  ctx.fillStyle = wallLight;
  ctx.fillRect(0, 0, W, H);

  // Vân thợ tô mịn theo từng nhịp (rất nhẹ, ấm)
  for (let i = 0; i < bays; i++) {
    const x0 = (i / bays) * W;
    const bw = W / bays;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 248, 232, 0.10)' : 'rgba(110, 90, 62, 0.045)';
    ctx.fillRect(x0, 0, bw, H);
  }

  // Vệt nước mưa rất mảnh, alpha thấp, chảy dọc theo khe tường.
  const drawRainStreak = (
    x: number,
    startY: number,
    width: number,
    length: number,
    strength: number,
  ) => {
    if (length <= 1 || width <= 0) return;
    const g = ctx.createLinearGradient(0, startY, 0, startY + length);
    g.addColorStop(0, `rgba(106, 92, 70, ${strength})`);
    g.addColorStop(0.35, `rgba(106, 92, 70, ${strength * 0.55})`);
    g.addColorStop(1, 'rgba(106, 92, 70, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, startY, width, length);
  };

  // Mép dưới của chân tường (chân ốp cao 1,2 m ≈ 0,276 chiều cao tầng trệt)
  const plinthH = Math.max(9, floorPx * 0.276);
  const plinthY = H - plinthH;

  for (let f = 0; f < safeFloors; f++) {
    // f = 0 là tầng trên cùng trong toạ độ canvas (y = 0 ở đỉnh)
    const { isGround, yTop, winTop, winH } = getFacadeWindowSpan(f, layout);

    // 2. Gờ slab bê tông sơn màu kem + bóng đổ mềm phía dưới
    const slabH = Math.max(2.5, floorPx * 0.075);
    ctx.fillStyle = shadeHex(trimColor, 0.12);
    ctx.fillRect(0, yTop, W, slabH);
    ctx.fillStyle = 'rgba(255, 251, 240, 0.45)';
    ctx.fillRect(0, yTop, W, Math.max(1, slabH * 0.28));
    const slabShadowH = Math.max(3, floorPx * 0.085);
    const slabShadow = ctx.createLinearGradient(0, yTop + slabH, 0, yTop + slabH + slabShadowH);
    slabShadow.addColorStop(0, 'rgba(62, 46, 28, 0.24)');
    slabShadow.addColorStop(1, 'rgba(62, 46, 28, 0)');
    ctx.fillStyle = slabShadow;
    ctx.fillRect(0, yTop + slabH, W, slabShadowH);
    // Đường chỉ vữa mảnh ngay dưới gờ
    ctx.fillStyle = 'rgba(86, 68, 46, 0.20)';
    ctx.fillRect(0, yTop + slabH, W, 1);

    // 3. Bẩn chân tường + rêu nhẹ (chỉ lên tường, cửa kính vẽ sau sẽ che lại)
    if (isGround) {
      const grimeTop = plinthY - floorPx * 0.26;
      const grime = ctx.createLinearGradient(0, grimeTop, 0, plinthY);
      grime.addColorStop(0, 'rgba(98, 82, 58, 0)');
      grime.addColorStop(0.6, 'rgba(98, 82, 58, 0.10)');
      grime.addColorStop(1, 'rgba(82, 70, 50, 0.24)');
      ctx.fillStyle = grime;
      ctx.fillRect(0, grimeTop, W, floorPx * 0.26);
      for (let m = 0; m < bays + 2; m++) {
        if (rand() < 0.55) {
          const mx = rand() * W;
          const my = plinthY - 1;
          const mr = Math.max(8, floorPx * (0.10 + rand() * 0.14));
          const moss = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
          moss.addColorStop(0, 'rgba(92, 110, 72, 0.18)');
          moss.addColorStop(1, 'rgba(92, 110, 72, 0)');
          ctx.fillStyle = moss;
          ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
        }
      }
    }

    // Các nhịp cửa kính vào sảnh ở tầng trệt (giữa khối; khối rộng có 2 nhịp sảnh)
    const entranceBays = new Set<number>();
    if (isGround) {
      const mid = Math.floor(bays / 2);
      entranceBays.add(mid);
      if (bays >= 9) entranceBays.add(mid + 1);
    }

    for (let b = 0; b < bays; b++) {
      const bx = b * bayPx;
      const padX = Math.max(5, bayPx * 0.12);
      const wx = bx + padX;
      const ww = bayPx - padX * 2;
      const isEntrance = entranceBays.has(b);

      // Khung: tầng trên nhôm trắng #EDEDE8, tầng 1 nâu đen #3B3430
      const frameColor = isGround ? '#3B3430' : '#EDEDE8';
      const frameW = Math.max(isGround ? 1.8 : 1.3, ww * (isGround ? 0.05 : 0.032));

      // Bóng hắt quanh hốc cửa (tông nâu ấm, không xanh slate)
      ctx.fillStyle = 'rgba(48, 36, 26, 0.36)';
      ctx.fillRect(wx - frameW - 1.5, winTop - frameW - 1.2, ww + frameW * 2 + 3, winH + frameW * 2 + 3);
      // Khung ngoài
      ctx.fillStyle = frameColor;
      ctx.fillRect(wx - frameW, winTop - frameW, ww + frameW * 2, winH + frameW * 2);

      // Chọn loại kính cho ô: ~70% xanh lục, một số rèm xanh nhạt, một số tối
      const roll = rand();
      let glass: 'green' | 'curtain' | 'dark';
      if (isEntrance) {
        glass = 'dark';
      } else if (isGround) {
        glass = roll < 0.38 ? 'dark' : roll < 0.72 ? 'green' : 'curtain';
      } else {
        glass = roll < 0.72 ? 'green' : roll < 0.86 ? 'curtain' : 'dark';
      }

      if (glass === 'green') {
        // Kính xanh lục phản chiếu: #3A7F86 → #5FA8A8 → #2C5F6B
        const g = ctx.createLinearGradient(wx, winTop, wx, winTop + winH);
        g.addColorStop(0, '#3A7F86');
        g.addColorStop(0.44, '#5FA8A8');
        g.addColorStop(0.62, '#4E9499');
        g.addColorStop(1, '#2C5F6B');
        ctx.fillStyle = g;
        ctx.fillRect(wx, winTop, ww, winH);

        // Phản chiếu trời chéo nhẹ
        ctx.save();
        ctx.beginPath();
        ctx.rect(wx, winTop, ww, winH);
        ctx.clip();
        const sheen = ctx.createLinearGradient(wx, winTop, wx + ww * 0.9, winTop + winH);
        sheen.addColorStop(0, 'rgba(232, 246, 240, 0.32)');
        sheen.addColorStop(0.26, 'rgba(232, 246, 240, 0.08)');
        sheen.addColorStop(0.32, 'rgba(232, 246, 240, 0)');
        sheen.addColorStop(0.64, 'rgba(255, 255, 255, 0.06)');
        sheen.addColorStop(0.69, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(wx, winTop, ww, winH);
        ctx.restore();

        // Đa dạng trong lòng kính xanh: rèm kéo hờ hoặc ánh đèn ấm hắt từ trần
        const interior = rand();
        if (interior < 0.28) {
          const curtainW = ww * (0.22 + rand() * 0.2);
          const cx0 = rand() > 0.5 ? wx + ww - curtainW : wx;
          const cg = ctx.createLinearGradient(cx0, 0, cx0 + curtainW, 0);
          cg.addColorStop(0, 'rgba(191, 217, 210, 0.80)');
          cg.addColorStop(0.5, 'rgba(224, 236, 230, 0.60)');
          cg.addColorStop(1, 'rgba(191, 217, 210, 0.74)');
          ctx.fillStyle = cg;
          ctx.fillRect(cx0, winTop + 0.5, curtainW, winH - 1);
          ctx.fillStyle = 'rgba(116, 148, 144, 0.22)';
          for (let fx = cx0 + 2; fx < cx0 + curtainW - 1; fx += 3.2) {
            ctx.fillRect(fx, winTop + 1, 1, winH - 2);
          }
        } else if (interior < 0.44) {
          const glow = ctx.createRadialGradient(
            wx + ww * 0.5,
            winTop + winH * 0.22,
            1,
            wx + ww * 0.5,
            winTop + winH * 0.3,
            ww * 0.6,
          );
          glow.addColorStop(0, 'rgba(255, 226, 168, 0.42)');
          glow.addColorStop(1, 'rgba(255, 226, 168, 0)');
          ctx.fillStyle = glow;
          ctx.fillRect(wx, winTop, ww, winH);
        }
      } else if (glass === 'curtain') {
        // Kính trong có rèm xanh nhạt #BFD9D2 với nếp gấp dọc
        const g = ctx.createLinearGradient(wx, winTop, wx, winTop + winH);
        g.addColorStop(0, '#8FB7B5');
        g.addColorStop(0.5, '#A9CCC6');
        g.addColorStop(1, '#6E9999');
        ctx.fillStyle = g;
        ctx.fillRect(wx, winTop, ww, winH);
        const pleat = Math.max(3, ww / 9);
        for (let fx = wx + pleat * 0.5; fx < wx + ww; fx += pleat) {
          const pg = ctx.createLinearGradient(fx - pleat * 0.5, 0, fx + pleat * 0.5, 0);
          pg.addColorStop(0, 'rgba(191, 217, 210, 0.34)');
          pg.addColorStop(0.45, 'rgba(238, 245, 239, 0.56)');
          pg.addColorStop(0.55, 'rgba(191, 217, 210, 0.46)');
          pg.addColorStop(1, 'rgba(108, 144, 142, 0.36)');
          ctx.fillStyle = pg;
          ctx.fillRect(fx - pleat * 0.5, winTop + 0.5, pleat, winH - 1);
        }
        // Diềm rèm phía trên + khe sáng ấm dưới chân rèm
        ctx.fillStyle = 'rgba(78, 112, 112, 0.42)';
        ctx.fillRect(wx, winTop, ww, Math.max(2, winH * 0.09));
        ctx.fillStyle = 'rgba(255, 226, 168, 0.22)';
        ctx.fillRect(wx + 1, winTop + winH * 0.9, ww - 2, winH * 0.1);
      } else {
        // Kính tối #22373A: tầng 1, sảnh, cửa phòng; phản chiếu cây/trời mờ + đèn ấm bên trong
        const g = ctx.createLinearGradient(wx, winTop, wx, winTop + winH);
        g.addColorStop(0, '#31494C');
        g.addColorStop(0.35, '#263D40');
        g.addColorStop(1, '#1D2F32');
        ctx.fillStyle = g;
        ctx.fillRect(wx, winTop, ww, winH);
        const refl = ctx.createLinearGradient(wx, winTop, wx + ww, winTop + winH * 0.8);
        refl.addColorStop(0, 'rgba(152, 180, 162, 0.18)');
        refl.addColorStop(0.4, 'rgba(152, 180, 162, 0.03)');
        refl.addColorStop(1, 'rgba(152, 180, 162, 0)');
        ctx.fillStyle = refl;
        ctx.fillRect(wx, winTop, ww, winH);
        const glow = ctx.createRadialGradient(
          wx + ww * 0.5,
          winTop + winH * 0.62,
          1,
          wx + ww * 0.5,
          winTop + winH * 0.62,
          ww * 0.72,
        );
        glow.addColorStop(
          0,
          isEntrance ? 'rgba(255, 219, 158, 0.48)' : 'rgba(255, 219, 158, 0.22)',
        );
        glow.addColorStop(1, 'rgba(255, 219, 158, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(wx, winTop, ww, winH);
      }

      // 4. Nan cửa / mullions
      ctx.strokeStyle = frameColor;
      ctx.lineCap = 'butt';
      if (isGround) {
        // Tầng 1: khung nâu đen dày, chia 2 cánh + ô thoáng trên
        const mw = Math.max(1.6, ww * 0.04);
        ctx.lineWidth = mw;
        ctx.beginPath();
        ctx.moveTo(wx + ww / 2, winTop);
        ctx.lineTo(wx + ww / 2, winTop + winH);
        ctx.moveTo(wx, winTop + winH * 0.22);
        ctx.lineTo(wx + ww, winTop + winH * 0.22);
        ctx.stroke();
        if (isEntrance) {
          // Cửa kính sảnh: tay nắm inox + chân cửa đồng tối
          ctx.fillStyle = '#C9CED1';
          const hW = Math.max(1.6, ww * 0.035);
          const hH = winH * 0.22;
          const hY = winTop + winH * 0.5;
          ctx.fillRect(wx + ww / 2 - hW * 3, hY, hW, hH);
          ctx.fillRect(wx + ww / 2 + hW * 2, hY, hW, hH);
          ctx.fillStyle = '#2A2421';
          ctx.fillRect(wx + 0.5, winTop + winH * 0.93, ww - 1, winH * 0.07);
          // Dải đèn ấm hắt xuống bậc sảnh (rất nhẹ)
          ctx.fillStyle = 'rgba(255, 214, 150, 0.16)';
          ctx.fillRect(wx + ww * 0.08, winTop + winH * 0.25, ww * 0.84, winH * 0.08);
        }
      } else {
        // Tầng trên: nhôm trắng, 3 khoang đứng + ô thoáng ngang
        const mw = Math.max(1.2, ww * 0.028);
        ctx.lineWidth = mw;
        ctx.beginPath();
        ctx.moveTo(wx + ww / 3, winTop);
        ctx.lineTo(wx + ww / 3, winTop + winH);
        ctx.moveTo(wx + (2 * ww) / 3, winTop);
        ctx.lineTo(wx + (2 * ww) / 3, winTop + winH);
        ctx.moveTo(wx, winTop + winH * 0.26);
        ctx.lineTo(wx + ww, winTop + winH * 0.26);
        ctx.stroke();
        // Viền sáng mảnh trên nan nhôm (bắt nắng)
        ctx.strokeStyle = 'rgba(255, 253, 246, 0.55)';
        ctx.lineWidth = Math.max(0.7, mw * 0.45);
        ctx.beginPath();
        ctx.moveTo(wx + ww / 3 - mw * 0.42, winTop + 1);
        ctx.lineTo(wx + ww / 3 - mw * 0.42, winTop + winH * 0.26);
        ctx.moveTo(wx + (2 * ww) / 3 - mw * 0.42, winTop + 1);
        ctx.lineTo(wx + (2 * ww) / 3 - mw * 0.42, winTop + winH * 0.26);
        ctx.stroke();
      }

      // 5. Lưới hoa sắt vàng #D9B24C bảo vệ cửa tầng 1–2 (trừ cửa sảnh)
      if (palette.grille && !isEntrance && f >= safeFloors - 2) {
        const gx0 = wx + Math.max(1, frameW * 0.6);
        const gx1 = wx + ww - Math.max(1, frameW * 0.6);
        const gy0 = winTop + Math.max(1, frameW * 0.6);
        const gy1 = winTop + winH - Math.max(1, frameW * 0.6);
        const gw = Math.max(1, gx1 - gx0);
        const gh = Math.max(1, gy1 - gy0);
        const bars = Math.max(4, Math.min(12, Math.round(gw / 4.6)));
        const railYs = [gy0 + gh * 0.3, gy0 + gh * 0.72];
        const drawGrille = (color: string, offset: number, lw: number) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = lw;
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (let i = 0; i < bars; i++) {
            const gx = gx0 + (i / (bars - 1)) * gw;
            ctx.moveTo(gx + offset, gy0 + offset);
            ctx.lineTo(gx + offset, gy1 + offset);
          }
          for (const ry of railYs) {
            ctx.moveTo(gx0 + offset, ry + offset);
            ctx.lineTo(gx1 + offset, ry + offset);
          }
          ctx.stroke();
          // Hoa văn ô vuông nhỏ trên thanh ngang
          ctx.beginPath();
          const d = Math.min(3.2, gw / (bars + 1));
          for (const ry of railYs) {
            const cxs = [gx0 + gw * 0.5];
            if (gw > 34) {
              cxs.push(gx0 + gw * 0.25, gx0 + gw * 0.75);
            }
            for (const cxp of cxs) {
              ctx.moveTo(cxp + offset, ry - d + offset);
              ctx.lineTo(cxp + d + offset, ry + offset);
              ctx.lineTo(cxp + offset, ry + d + offset);
              ctx.lineTo(cxp - d + offset, ry + offset);
              ctx.closePath();
            }
          }
          ctx.stroke();
        };
        // Bóng đổ mảnh + lớp sơn vàng
        drawGrille('rgba(34, 26, 14, 0.38)', 0.8, Math.max(1.4, ww * 0.025));
        drawGrille('#D9B24C', 0, Math.max(1.05, ww * 0.018));
        // Điểm sáng kim loại trên thanh đứng
        ctx.fillStyle = 'rgba(255, 240, 190, 0.30)';
        for (let i = 0; i < bars; i += 2) {
          const gx = gx0 + (i / (bars - 1)) * gw;
          ctx.fillRect(gx - 0.3, gy0, 0.6, gh * 0.5);
        }
      }

      // 6. Ô văng che nắng (eyebrow sun-shade) màu ngà/kem + bóng mảnh
      const sunH = Math.max(2, floorPx * 0.05);
      const sunY = winTop - frameW - sunH - 0.5;
      ctx.fillStyle = 'rgba(58, 44, 28, 0.22)';
      ctx.fillRect(wx - 3, sunY + sunH, ww + 6, Math.max(1.4, sunH * 0.55));
      ctx.fillStyle = shadeHex(parapetColor, wash * 0.4);
      ctx.fillRect(wx - 3, sunY, ww + 6, sunH);
      ctx.fillStyle = 'rgba(255, 252, 242, 0.5)';
      ctx.fillRect(wx - 3, sunY, ww + 6, 1);

      // 7. Bệ cửa đá/sơn sáng màu
      const sillH = Math.max(1.8, floorPx * 0.038);
      const sillY = winTop + winH + frameW;
      ctx.fillStyle = shadeHex(parapetColor, wash * 0.3);
      ctx.fillRect(wx - 4, sillY, ww + 8, sillH);
      ctx.fillStyle = 'rgba(255, 252, 242, 0.42)';
      ctx.fillRect(wx - 4, sillY, ww + 8, 1);
      ctx.fillStyle = 'rgba(52, 40, 28, 0.26)';
      ctx.fillRect(wx - 4, sillY + sillH, ww + 8, Math.max(1.4, floorPx * 0.028));

      // 8. Cục nóng điều hòa treo tường (vỏ #E3E0D5, lưới #B9B8B0), không đều tăm tắp
      const hasAc = !isGround && ww > 24 && rand() < 0.4;
      if (hasAc) {
        const acW = Math.min(16, ww * 0.3);
        const acH = Math.max(6, Math.min(12, floorPx * 0.16));
        const acX = wx + ww - acW - 1 - rand() * 3;
        const acY = Math.min(sillY + sillH + Math.max(2, floorPx * 0.035), yTop + floorPx - acH - 2);

        // Giá đỡ + ống đồng mảnh
        ctx.fillStyle = '#5B544A';
        ctx.fillRect(acX + 2, acY + acH, 1.5, 2.4);
        ctx.fillRect(acX + acW - 3.5, acY + acH, 1.5, 2.4);
        ctx.strokeStyle = '#B08A5E';
        ctx.lineWidth = Math.max(1, acW * 0.07);
        ctx.beginPath();
        ctx.moveTo(acX + acW, acY + acH * 0.55);
        ctx.lineTo(acX + acW + 3.5, acY + acH * 0.55);
        ctx.lineTo(acX + acW + 3.5, acY - 1);
        ctx.stroke();

        // Vỏ điều hòa
        const acBody = ctx.createLinearGradient(0, acY, 0, acY + acH);
        acBody.addColorStop(0, '#EFEBDF');
        acBody.addColorStop(0.45, '#E3E0D5');
        acBody.addColorStop(1, '#C9C4B6');
        ctx.fillStyle = acBody;
        ctx.fillRect(acX, acY, acW, acH);
        ctx.strokeStyle = '#8E897C';
        ctx.lineWidth = 1;
        ctx.strokeRect(acX + 0.5, acY + 0.5, acW - 1, acH - 1);
        // Mặt nạ quạt
        ctx.fillStyle = '#B9B8B0';
        ctx.beginPath();
        ctx.arc(acX + acW * 0.4, acY + acH * 0.52, acH * 0.33, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#8A887F';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(acX + acW * 0.4, acY + acH * 0.52, acH * 0.22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(acX + acW * 0.4, acY + acH * 0.52, acH * 0.1, 0, Math.PI * 2);
        ctx.stroke();
        // Khe tản nhiệt bên phải
        ctx.fillStyle = 'rgba(116, 112, 100, 0.5)';
        for (let k = 0; k < 4; k++) {
          ctx.fillRect(acX + acW * 0.64, acY + acH * (0.2 + k * 0.16), acW * 0.28, Math.max(0.8, acH * 0.055));
        }
        // Vệt ố loang dưới điều hòa
        const stainLen = Math.min(floorPx * 0.36, yTop + floorPx - (acY + acH) - 1.5);
        if (stainLen > 2) {
          drawRainStreak(acX + 1, acY + acH + 1.5, Math.max(2, acW - 2), stainLen, 0.30);
        }
      }

      // 9. Vệt ố mưa alpha dưới bệ cửa (chỉ chảy trên mảng tường còn lại)
      if (!isEntrance && rand() < 0.62) {
        const avail = yTop + floorPx - (sillY + sillH) - 1.5;
        if (avail > 3) {
          const sx = wx + rand() * Math.max(1, ww * 0.6);
          const sw = Math.max(1.6, ww * (0.13 + rand() * 0.18));
          const len = avail * (0.5 + rand() * 0.42);
          drawRainStreak(sx, sillY + sillH + 1, sw, len, 0.16 + rand() * 0.16);
        }
      }
      // Vệt ố đậm hơn ngay dưới góc bệ (nước đọng lâu)
      if (rand() < 0.4 && ww > 18) {
        const edgeLeft = rand() > 0.5;
        const ex = edgeLeft ? wx - 2 : wx + ww - 3;
        drawRainStreak(ex, sillY + sillH + 1, 2.2 + rand() * 1.4, Math.max(3, floorPx * 0.16), 0.26);
      }
    }
  }

  // 10. Vệt nước mưa dài chảy dọc theo khe tường giữa các nhịp (alpha thấp)
  for (let b = 0; b <= bays; b++) {
    if (rand() < 0.46) {
      const boundaryX = b * bayPx;
      const startFloor = Math.floor(rand() * safeFloors);
      const sy = startFloor * floorPx + floorPx * 0.14;
      const len = Math.min(H - sy - 2, floorPx * (0.6 + rand() * 1.8));
      const sw = 1.2 + rand() * 2.0;
      const sx = boundaryX - sw / 2 + (rand() - 0.5) * 2.4;
      if (len > 4) drawRainStreak(sx, sy, sw, len, 0.08 + rand() * 0.11);
    }
  }

  // 11. Diềm parapet sáng/kem ở mép trên, kèm gờ đỉnh và bóng đổ mảnh
  const parapetH = Math.max(4, Math.min(floorPx * 0.10, 10));
  const parapetGrad = ctx.createLinearGradient(0, 0, 0, parapetH);
  parapetGrad.addColorStop(0, shadeHex(parapetColor, 0.16));
  parapetGrad.addColorStop(0.55, parapetColor);
  parapetGrad.addColorStop(1, shadeHex(parapetColor, -0.08));
  ctx.fillStyle = parapetGrad;
  ctx.fillRect(0, 0, W, parapetH);
  ctx.fillStyle = 'rgba(255, 252, 243, 0.55)';
  ctx.fillRect(0, 0, W, Math.max(1, parapetH * 0.22));
  // Gờ chỉ chạy dọc + bóng dưới diềm
  ctx.fillStyle = 'rgba(92, 74, 50, 0.28)';
  ctx.fillRect(0, parapetH, W, 1.5);
  const parapetShadow = ctx.createLinearGradient(0, parapetH + 1.5, 0, parapetH + 1.5 + Math.max(4, floorPx * 0.07));
  parapetShadow.addColorStop(0, 'rgba(60, 46, 30, 0.18)');
  parapetShadow.addColorStop(1, 'rgba(60, 46, 30, 0)');
  ctx.fillStyle = parapetShadow;
  ctx.fillRect(0, parapetH + 1.5, W, Math.max(4, floorPx * 0.07));

  // 12. Chân ốp 1,2 m: granite xám #8C877D hoặc gạch trắng #EEF0EA có ron
  if (palette.plinth === 'granite') {
    const pg = ctx.createLinearGradient(0, plinthY, 0, H);
    pg.addColorStop(0, '#9A9488');
    pg.addColorStop(0.22, '#8C877D');
    pg.addColorStop(0.75, '#7C776C');
    pg.addColorStop(1, '#6F6B63');
    ctx.fillStyle = pg;
    ctx.fillRect(0, plinthY, W, plinthH);
    // Gờ đá sáng hắt sáng ở mép trên chân ốp
    ctx.fillStyle = 'rgba(246, 240, 226, 0.48)';
    ctx.fillRect(0, plinthY, W, Math.max(1.5, plinthH * 0.075));
    ctx.fillStyle = 'rgba(44, 38, 30, 0.35)';
    ctx.fillRect(0, plinthY + Math.max(1.5, plinthH * 0.075), W, 1.2);
    // Đốm vân granite & mica tất định
    const speckCount = Math.round((W * plinthH) / 34);
    for (let i = 0; i < speckCount; i++) {
      const x = rand() * W;
      const y = plinthY + rand() * plinthH;
      const sz = rand() > 0.82 ? 2 : 1;
      const tone = rand();
      ctx.fillStyle =
        tone < 0.36
          ? 'rgba(54, 50, 44, 0.34)'
          : tone < 0.72
            ? 'rgba(224, 216, 200, 0.34)'
            : 'rgba(154, 132, 108, 0.34)';
      ctx.fillRect(x, y, sz, sz);
    }
    // Đường ron tấm ốp lớn theo nhịp + đường ron đứng giữa
    for (let x = 0; x <= W; x += bayPx / 2) {
      ctx.fillStyle = 'rgba(48, 43, 36, 0.34)';
      ctx.fillRect(x - 0.6, plinthY + 1, 1.2, plinthH - 1);
      ctx.fillStyle = 'rgba(240, 233, 217, 0.14)';
      ctx.fillRect(x + 0.6, plinthY + 1, 0.8, plinthH - 1);
    }
    // Bẩn sát mặt đất + rêu nhẹ
    const baseDirt = ctx.createLinearGradient(0, H - plinthH * 0.45, 0, H);
    baseDirt.addColorStop(0, 'rgba(48, 42, 34, 0)');
    baseDirt.addColorStop(1, 'rgba(48, 42, 34, 0.42)');
    ctx.fillStyle = baseDirt;
    ctx.fillRect(0, H - plinthH * 0.45, W, plinthH * 0.45);
    for (let i = 0; i < 5; i++) {
      const mx = rand() * W;
      const mr = 8 + rand() * 16;
      const moss = ctx.createRadialGradient(mx, H, 0, mx, H, mr);
      moss.addColorStop(0, 'rgba(86, 104, 68, 0.22)');
      moss.addColorStop(1, 'rgba(86, 104, 68, 0)');
      ctx.fillStyle = moss;
      ctx.fillRect(mx - mr, H - mr, mr * 2, mr);
    }
  } else {
    // Gạch trắng bóng #EEF0EA có ron #BFC2BC
    const tg = ctx.createLinearGradient(0, plinthY, 0, H);
    tg.addColorStop(0, '#F3F4EE');
    tg.addColorStop(0.2, '#EEF0EA');
    tg.addColorStop(0.8, '#E2E4DC');
    tg.addColorStop(1, '#D3D5CC');
    ctx.fillStyle = tg;
    ctx.fillRect(0, plinthY, W, plinthH);
    const tileW = Math.max(9, bayPx / 4);
    const rows = 2;
    const rowH = plinthH / rows;
    for (let r = 0; r < rows; r++) {
      const ry = plinthY + r * rowH;
      // Bóng ron ngang
      ctx.fillStyle = '#BFC2BC';
      ctx.fillRect(0, ry, W, 1.3);
      // Mép vát sáng đầu mỗi hàng gạch
      ctx.fillStyle = 'rgba(255, 255, 250, 0.55)';
      ctx.fillRect(0, ry + 1.3, W, 1);
      // Chân hàng gạch tối nhẹ
      ctx.fillStyle = 'rgba(120, 122, 110, 0.16)';
      ctx.fillRect(0, ry + rowH - 1.8, W, 1.5);
    }
    for (let x = 0; x <= W + tileW; x += tileW) {
      for (let r = 0; r < rows; r++) {
        const ry = plinthY + r * rowH;
        ctx.fillStyle = '#BFC2BC';
        ctx.fillRect(x - 0.6, ry, 1.2, rowH);
        ctx.fillStyle = 'rgba(255, 255, 250, 0.5)';
        ctx.fillRect(x + 0.6, ry + 1, 0.9, rowH - 2);
      }
    }
    // Viền trên chân ốp + bẩn sát đất
    ctx.fillStyle = 'rgba(92, 80, 58, 0.36)';
    ctx.fillRect(0, plinthY - 1, W, 2);
    const baseDirt = ctx.createLinearGradient(0, H - plinthH * 0.42, 0, H);
    baseDirt.addColorStop(0, 'rgba(78, 70, 56, 0)');
    baseDirt.addColorStop(1, 'rgba(78, 70, 56, 0.30)');
    ctx.fillStyle = baseDirt;
    ctx.fillRect(0, H - plinthH * 0.42, W, plinthH * 0.42);
  }

  return configureColorTexture(canvas, anisotropy);
}

/**
 * Nhựa đường Việt Nam hạt mịn, xám ấm #55595B (không còn xanh slate kiểu tech):
 * cốt liệu khoáng đa sắc, mảng mòn/vết vá nhẹ, vệt bánh xe mờ. Màu baseHex do nơi gọi
 * truyền vào được kéo về tông nhựa đường thực tế theo §6.3.
 */
export function createAsphaltTexture(
  baseHex: string,
  anisotropy: number,
  blend = 0.8,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const asphalt = mixHex(sanitizeHexColor(baseHex, '#55595B'), '#55595B', blend);
  ctx.fillStyle = asphalt;
  ctx.fillRect(0, 0, 256, 256);

  const rand = mulberry32(hashString(`${baseHex}|asphalt`));

  // Mảng mòn / vết vá / dầu loang rất nhẹ (tất định)
  for (let i = 0; i < 11; i++) {
    const px = rand() * 256;
    const py = rand() * 256;
    const pr = 22 + rand() * 62;
    const patch = ctx.createRadialGradient(px, py, 0, px, py, pr);
    const lighter = rand() > 0.52;
    patch.addColorStop(
      0,
      lighter ? 'rgba(205, 200, 188, 0.085)' : 'rgba(26, 26, 26, 0.14)',
    );
    patch.addColorStop(1, lighter ? 'rgba(205, 200, 188, 0)' : 'rgba(26, 26, 26, 0)');
    ctx.fillStyle = patch;
    ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }

  // Vệt bánh xe mờ chạy dọc (sáng nhẹ do mài mòn)
  for (const sx of [62, 76, 176, 190]) {
    const g = ctx.createLinearGradient(sx - 7, 0, sx + 7, 0);
    g.addColorStop(0, 'rgba(214, 208, 194, 0)');
    g.addColorStop(0.5, 'rgba(214, 208, 194, 0.06)');
    g.addColorStop(1, 'rgba(214, 208, 194, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - 7, 0, 14, 256);
  }

  // Cốt liệu khoáng: đá sáng, đá tối, cát vàng nhạt — tất định, không nhấp nháy
  for (let i = 0; i < 3000; i++) {
    const x = Math.floor(rand() * 256);
    const y = Math.floor(rand() * 256);
    const tone = rand();
    const sz = tone > 0.93 ? 2 : 1;
    ctx.fillStyle =
      tone < 0.42
        ? 'rgba(222, 214, 198, 0.11)'
        : tone < 0.80
          ? 'rgba(22, 22, 22, 0.20)'
          : 'rgba(176, 150, 112, 0.12)';
    ctx.fillRect(x, y, sz, sz);
  }
  // Rải sỏi nhỏ sáng hơn một chút
  for (let i = 0; i < 170; i++) {
    ctx.fillStyle = 'rgba(232, 226, 212, 0.16)';
    ctx.fillRect(Math.floor(rand() * 256), Math.floor(rand() * 256), 1, 1);
  }

  const tex = configureColorTexture(canvas, anisotropy, true);
  tex.repeat.set(16, 16);
  return tex;
}

/**
 * Smooth atmospheric sky dome vertical gradient texture.
 */
export function createSkyDomeTexture(
  mode: 'day' | 'golden' | 'night',
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);

  if (mode === 'golden') {
    grad.addColorStop(0, '#3b6ea5');
    grad.addColorStop(0.38, '#87a8c8');
    grad.addColorStop(0.62, '#f5c799');
    grad.addColorStop(0.78, '#fde4c0');
    grad.addColorStop(1, '#f3d9b8');
  } else if (mode === 'night') {
    grad.addColorStop(0, '#071226');
    grad.addColorStop(0.42, '#0f2342');
    grad.addColorStop(0.7, '#1d3659');
    grad.addColorStop(1, '#1e293b');
  } else {
    grad.addColorStop(0, '#4f93d6');
    grad.addColorStop(0.35, '#8ac0ee');
    grad.addColorStop(0.62, '#cfe6fa');
    grad.addColorStop(0.78, '#e8f3fc');
    grad.addColorStop(1, '#dce9df');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 256);
  return configureColorTexture(canvas, anisotropy);
}

/**
 * Real Esri World Imagery (zoom 17, ~1.1 m/px) 3D satellite ground texture stitcher!
 * Draws a clean valley base immediately, then fetches real CORS-enabled Esri satellite tiles
 * and projects every tile 1:1 onto the 840m x 840m ground canvas using exact affine WGS84->local math.
 */
export function createLiveSatelliteGroundTexture(
  sizeMeters: number,
  anisotropy: number,
  tileProjector: (
    tx: number,
    ty: number,
    zoom: number,
  ) => {
    nw: { x: number; z: number };
    ne: { x: number; z: number };
    sw: { x: number; z: number };
  },
  centerLat: number,
  centerLng: number,
  onLoaded?: (success: boolean) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  const W = 1536;
  const H = 1536;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Immediate clean geographic Hòa Bình valley base (before satellite tiles finish loading)
  ctx.fillStyle = '#c4d8be';
  ctx.fillRect(0, 0, W, H);
  // Subtle Sông Đà river band along NW (+Z)
  const riverY = ((195 + sizeMeters / 2) / sizeMeters) * H;
  ctx.fillStyle = '#3c8599';
  ctx.fillRect(0, riverY, W, H - riverY);

  const tex = configureColorTexture(canvas, anisotropy);

  const zoom = 17;
  const n = 2 ** zoom;
  const latRad = (centerLat * Math.PI) / 180;
  const cxTile = Math.floor(((centerLng + 180) / 360) * n);
  const cyTile = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  );

  // 5x5 grid around center covers ~1,400m x 1,400m -> fully covers rotated 840m x 840m plane!
  const tiles: [number, number][] = [];
  for (let dx = -2; dx <= 2; dx++) {
    for (let dy = -2; dy <= 2; dy++) {
      tiles.push([cxTile + dx, cyTile + dy]);
    }
  }

  let loadedCount = 0;
  let successCount = 0;

  const toPx = (pt: { x: number; z: number }) => ({
    x: ((pt.x + sizeMeters / 2) / sizeMeters) * W,
    y: ((pt.z + sizeMeters / 2) / sizeMeters) * H,
  });

  for (const [tx, ty] of tiles) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const corners = tileProjector(tx, ty, zoom);
      const pNW = toPx(corners.nw);
      const pNE = toPx(corners.ne);
      const pSW = toPx(corners.sw);

      ctx.save();
      ctx.setTransform(
        (pNE.x - pNW.x) / 256,
        (pNE.y - pNW.y) / 256,
        (pSW.x - pNW.x) / 256,
        (pSW.y - pNW.y) / 256,
        pNW.x,
        pNW.y,
      );
      // Tiny 0.6px bleed eliminates hair-thin seams between adjacent rotated tiles
      ctx.drawImage(img, -0.6, -0.6, 257.2, 257.2);
      ctx.restore();

      successCount++;
      loadedCount++;
      tex.needsUpdate = true;
      if (loadedCount === tiles.length) {
        onLoaded?.(successCount > 0);
      }
    };
    img.onerror = () => {
      loadedCount++;
      if (loadedCount === tiles.length) {
        onLoaded?.(successCount > 0);
      }
    };
    img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${ty}/${tx}`;
  }

  return tex;
}

/**
 * Procedural night emissive window mask for photorealistic hospital night illumination:
 * warm golden patient rooms, crisp white surgical/ICU wards, and darker unlit bays.
 */
export function createHospitalEmissiveWindowTexture(
  floors: number,
  widthMeters: number,
  seedInput: number,
  is24hEmergency: boolean,
  anisotropy: number,
): THREE.CanvasTexture {
  const layout = getFacadeLayout(floors, widthMeters);
  const { W, H, bays, floors: safeFloors, floorPx, bayPx } = layout;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);

  // Cùng một nguồn hình học cửa sổ với facade để lớp phát sáng khớp từng ô kính
  const rand = mulberry32((Math.abs(Math.floor(seedInput * 9973)) + 137) >>> 0);

  for (let f = 0; f < safeFloors; f++) {
    const { isGround, winTop, winH } = getFacadeWindowSpan(f, layout);
    for (let b = 0; b < bays; b++) {
      const r = rand();
      // Tỷ lệ sáng dịu hơn ban đêm (§6.5): khu 24/7 ~80%, tầng trệt ~58%, tầng trên ~44%.
      const litThreshold = is24hEmergency ? 0.8 : isGround ? 0.58 : 0.44;
      if (r > litThreshold) continue;

      const bx = b * bayPx;
      const padX = Math.max(5, bayPx * 0.12);
      const wx = bx + padX;
      const ww = bayPx - padX * 2;

      // Phần lớn phòng bệnh ánh vàng ấm; phòng mổ/ICU/hành chính ánh trắng ngà dịu
      const warm = rand() > (is24hEmergency ? 0.42 : 0.3);
      const intensity = 0.62 + rand() * 0.38;
      ctx.save();
      ctx.beginPath();
      ctx.rect(wx + 0.8, winTop + 0.8, ww - 1.6, winH - 1.6);
      ctx.clip();
      ctx.globalAlpha = intensity;
      const grad = ctx.createLinearGradient(wx, winTop, wx, winTop + winH);
      if (warm) {
        // Đèn trong nhà ấm #FFE2A8 — vàng mật dịu, không vàng huỳnh quang chói
        grad.addColorStop(0, '#FFE2A8');
        grad.addColorStop(0.55, '#F5CD8A');
        grad.addColorStop(1, '#D6A35F');
      } else {
        // Ánh trắng ngà hơi lạnh của phòng mổ/ICU — không xanh cyan neon
        grad.addColorStop(0, '#F5F1DF');
        grad.addColorStop(0.6, '#E7E8D8');
        grad.addColorStop(1, '#C3D2CC');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(wx, winTop, ww, winH);

      // Rèm kéo che một phần ô (ánh sáng dịu lại phía sau rèm, vẫn ấm)
      if (rand() < 0.34) {
        const coverFromTop = winH * (0.24 + rand() * 0.36);
        const curtainShade = ctx.createLinearGradient(0, winTop, 0, winTop + coverFromTop);
        curtainShade.addColorStop(0, 'rgba(42, 36, 28, 0.66)');
        curtainShade.addColorStop(1, 'rgba(42, 36, 28, 0.30)');
        ctx.fillStyle = curtainShade;
        ctx.fillRect(wx, winTop, ww, coverFromTop);
      }
      // Vệt sáng ấm hắt từ trần/đèn ngủ trong phòng
      if (rand() < 0.45) {
        const glow = ctx.createRadialGradient(
          wx + ww * (0.3 + rand() * 0.4),
          winTop + winH * (0.3 + rand() * 0.3),
          1,
          wx + ww * 0.5,
          winTop + winH * 0.5,
          ww * 0.55,
        );
        glow.addColorStop(0, 'rgba(255, 244, 214, 0.45)');
        glow.addColorStop(1, 'rgba(255, 244, 214, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(wx, winTop, ww, winH);
      }
      ctx.restore();

      // Nan cửa tối màu ấm để ô sáng vẫn sắc nét ban đêm (khớp chia khoang với facade)
      const frameW = Math.max(isGround ? 1.8 : 1.3, ww * (isGround ? 0.05 : 0.032));
      ctx.fillStyle = '#17120F';
      if (isGround) {
        const mw = Math.max(1.2, ww * 0.04) * 0.7;
        ctx.fillRect(wx + ww / 2 - mw / 2, winTop, mw, winH);
        ctx.fillRect(wx, winTop + winH * 0.22 - mw / 2, ww, mw);
      } else {
        const mw = Math.max(0.9, ww * 0.028) * 0.7;
        ctx.fillRect(wx + ww / 3 - mw / 2, winTop, mw, winH);
        ctx.fillRect(wx + (2 * ww) / 3 - mw / 2, winTop, mw, winH);
        ctx.fillRect(wx, winTop + winH * 0.26 - mw / 2, ww, mw);
      }
      // Viền khung tối quanh ô phát sáng
      ctx.strokeStyle = '#12100E';
      ctx.lineWidth = Math.max(1.4, frameW * 0.85);
      ctx.strokeRect(wx + 0.4, winTop + 0.4, ww - 0.8, winH - 0.8);
    }
  }

  return configureColorTexture(canvas, anisotropy);
}

/**
 * Procedural PBR facade bump map giving recessed window reveals and horizontal concrete slab relief.
 */
export function createHospitalBumpTexture(
  floors: number,
  widthMeters: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const bays = Math.max(2, Math.min(12, Math.round(widthMeters / 4.2)));
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = Math.max(64, Math.min(256, floors * 48));
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;

  // Mid-height wall stucco
  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 0, W, H);

  const floorPx = H / Math.max(1, floors);
  const bayPx = W / bays;

  for (let f = 0; f < floors; f++) {
    const yTop = f * floorPx;
    const isGround = f === floors - 1;
    // Raised concrete slab edge
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, yTop, W, Math.max(2, floorPx * 0.1));

    // Recessed window opening — cùng công thức với facade để bump khớp ô kính
    const winTop = yTop + floorPx * (isGround ? 0.16 : 0.22);
    const winH = floorPx * (isGround ? 0.52 : 0.48);
    ctx.fillStyle = '#404040';
    for (let b = 0; b < bays; b++) {
      const bx = b * bayPx;
      const padX = Math.max(3, bayPx * 0.12);
      ctx.fillRect(bx + padX, winTop, bayPx - padX * 2, winH);
    }
  }

  // Chân ốp 1,2 m nhô nhẹ khỏi mặt tường + diềm parapet trên cùng
  const plinthH = Math.max(4, floorPx * 0.276);
  ctx.fillStyle = '#e2e2e2';
  ctx.fillRect(0, H - plinthH, W, plinthH);
  ctx.fillStyle = '#b0b0b0';
  ctx.fillRect(0, H - plinthH, W, 1.5);
  const parapetH = Math.max(1.5, Math.min(floorPx * 0.1, 5));
  ctx.fillStyle = '#efefef';
  ctx.fillRect(0, 0, W, parapetH);
  ctx.fillStyle = '#9a9a9a';
  ctx.fillRect(0, parapetH, W, 1.2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft Ambient Occlusion contact shadow apron placed directly under hospital buildings.
 */
export function createContactShadowTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const grad = ctx.createRadialGradient(128, 128, 42, 128, 128, 126);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.46)');
  grad.addColorStop(0.65, 'rgba(15, 23, 42, 0.24)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Hộp đèn mái che Cấp cứu ("CẤP CỨU 24/7 · EMERGENCY · GỌI 115") gắn trên Nhà B4.
 * Đỏ bệnh viện #C62828 trầm (bỏ #b91c1c chói), chữ trắng ngà, chữ thập trắng, viền ngà.
 * Số cấp cứu quốc gia là 115 (không dùng tổng đài bệnh viện làm số cấp cứu).
 */
export function createEmergencySignTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Nền đỏ gạch trầm có chuyển sắc nhẹ kiểu hộp đèn
  const bg = ctx.createLinearGradient(0, 0, 0, 128);
  bg.addColorStop(0, '#CF2D2A');
  bg.addColorStop(0.5, '#C62828');
  bg.addColorStop(1, '#AA2020');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);

  // Viền bo góc màu trắng ngà ấm + chỉ trong mảnh
  ctx.strokeStyle = 'rgba(255, 249, 239, 0.94)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(7, 7, 498, 114, 11);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 232, 196, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(14, 14, 484, 100, 8);
  ctx.stroke();

  // Chữ thập trắng ngà bo góc, có bóng đổ mảnh cho cảm giác chữ nổi
  ctx.fillStyle = 'rgba(92, 16, 16, 0.35)';
  ctx.beginPath();
  ctx.roundRect(43, 25, 22, 82, 3);
  ctx.roundRect(13, 55, 82, 22, 3);
  ctx.fill();
  ctx.fillStyle = '#FFF9EF';
  ctx.beginPath();
  ctx.roundRect(41, 23, 22, 82, 3);
  ctx.roundRect(11, 53, 82, 22, 3);
  ctx.fill();

  // Dòng chính: CẤP CỨU 24/7 — chữ trắng in hoa đậm, tự co vừa khung
  const title = 'CẤP CỨU 24/7';
  const titleSize = fitSingleLine(ctx, title, 374, 46, 28, 800, SIGN_SANS);
  ctx.fillStyle = '#FFF9EF';
  ctx.font = `800 ${titleSize}px ${SIGN_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 112, 47);

  // Dòng phụ: số cấp cứu 115, màu ngà ấm (không vàng huỳnh quang)
  ctx.fillStyle = '#FFE8C4';
  ctx.font = `600 23px ${SIGN_SANS}`;
  ctx.fillText('EMERGENCY · GỌI 115', 113, 92);

  return configureColorTexture(canvas, anisotropy);
}

/**
 * High-resolution architectural open-roof floorplan cutaway texture for exposed hospital top floors.
 * Renders crisp terrazzo corridors, clinical ward/exam/OR rooms, hospital beds, elevator/stair cores,
 * nurse stations, and official top-floor department names directly on the exposed floor slab.
 */
export function createOpenRoofInteriorTexture(
  code: string,
  floors: number,
  widthMeters: number,
  depthMeters: number,
  category: string,
  anisotropy: number,
  topFloorDepartments: string[] = [],
): THREE.CanvasTexture {
  const aspect = Math.max(0.5, Math.min(3.5, widthMeters / Math.max(4, depthMeters)));
  const baseRes = widthMeters >= 24 || depthMeters >= 20 ? 768 : 512;
  const W = aspect >= 1 ? baseRes : Math.round(baseRes * aspect);
  const H = aspect >= 1 ? Math.round(baseRes / aspect) : baseRes;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(224, W);
  canvas.height = Math.max(224, H);
  const ctx = canvas.getContext('2d')!;
  const cw = canvas.width;
  const ch = canvas.height;

  // Mặt bằng cutaway tông gạch men trắng #EEF0EA / sàn be ấm / tường kem — giảm cảm giác tech lạnh.
  // (Tham chiếu ảnh thật V5: gạch trắng bóng phòng bệnh; V6/V9: sàn be, tường kem.)
  const floorBase =
    code === 'B3'
      ? '#EEF0EA' // gạch men trắng khu kỹ thuật / phòng mổ
      : category === 'clinical'
        ? '#ECE7DC' // sàn be nhạt
        : category === 'admin'
          ? '#E9E1D0' // sàn be ấm
          : category === 'service'
            ? '#EBE6D9'
            : '#ECEBE3';
  ctx.fillStyle = floorBase;
  ctx.fillRect(0, 0, cw, ch);

  // Lưới gạch lát men ô vuông kiểu bệnh viện công lập (ron mờ, tông xám ấm)
  ctx.strokeStyle = 'rgba(126, 114, 94, 0.20)';
  ctx.lineWidth = 1;
  const step = Math.max(14, Math.round(baseRes / 36));
  for (let x = step; x < cw; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ch);
    ctx.stroke();
  }
  for (let y = step; y < ch; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(cw, y);
    ctx.stroke();
  }
  // Đường ron chính sau mỗi 4 ô, đậm hơn rất nhẹ
  ctx.strokeStyle = 'rgba(108, 96, 78, 0.14)';
  for (let x = step * 4; x < cw; x += step * 4) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ch);
    ctx.stroke();
  }
  for (let y = step * 4; y < ch; y += step * 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(cw, y);
    ctx.stroke();
  }

  const pad = Math.max(12, Math.round(Math.min(cw, ch) * 0.055));
  const innerW = cw - pad * 2;
  const innerH = ch - pad * 2;

  // Tường bao kết cấu: nâu xám ấm thay cho slate lạnh
  ctx.strokeStyle = '#5A5046';
  ctx.lineWidth = Math.max(5, Math.round(Math.min(cw, ch) * 0.024));
  ctx.strokeRect(pad, pad, innerW, innerH);

  // Central corridor running along the longer axis
  const horizontal = cw >= ch;
  const roomsAlong = Math.max(2, Math.min(8, Math.round((horizontal ? widthMeters : depthMeters) / 6.4)));
  const corrRatio = 0.25;

  if (horizontal) {
    const corrH = innerH * corrRatio;
    const corrY = pad + (innerH - corrH) / 2;
    const roomH = (innerH - corrH) / 2;
    const roomW = innerW / roomsAlong;

    // Hành lang lát đá mài/gạch be ấm; khối kỹ thuật B3 dùng tông trắng ngà hơi xanh dịu
    ctx.fillStyle = code === 'B3' ? '#E3E9E1' : code === 'A1' ? '#E4DAC4' : '#E8DECB';
    ctx.fillRect(pad + 2, corrY, innerW - 4, corrH);
    // Dải dẫn hướng mảnh: teal y tế dịu cho khối lâm sàng/kỹ thuật, vàng đất cho hành chính
    ctx.fillStyle = code === 'A1' ? 'rgba(179, 144, 84, 0.52)' : 'rgba(46, 143, 145, 0.42)';
    ctx.fillRect(pad + 14, corrY + corrH / 2 - 1.2, innerW - 28, 2.4);

    // Vách hành lang: nâu xám ấm
    ctx.strokeStyle = '#6A5D4F';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(pad, corrY);
    ctx.lineTo(pad + innerW, corrY);
    ctx.moveTo(pad, corrY + corrH);
    ctx.lineTo(pad + innerW, corrY + corrH);
    ctx.stroke();

    // Room divider walls & interior furniture (OR suites / Auditorium / MRI / Wards / Desks)
    for (let i = 0; i < roomsAlong; i++) {
      const rx = pad + i * roomW;
      if (i > 0) {
        ctx.strokeStyle = '#8A7C6A';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(rx, pad);
        ctx.lineTo(rx, corrY);
        ctx.moveTo(rx, corrY + corrH);
        ctx.lineTo(rx, pad + innerH);
        ctx.stroke();
      }

      const isCore = floors >= 2 && i === Math.floor(roomsAlong / 2);
      if (isCore) {
        // Stairwell + dual elevator core in upper central bay
        ctx.fillStyle = '#D9D0BE';
        ctx.fillRect(rx + 5, pad + 5, roomW - 10, roomH - 10);
        ctx.strokeStyle = '#7A6D5C';
        ctx.lineWidth = 1.6;
        for (let s = 0; s < 6; s++) {
          const sx = rx + 8 + (s / 6) * (roomW * 0.44);
          ctx.beginPath();
          ctx.moveTo(sx, pad + 7);
          ctx.lineTo(sx, pad + roomH - 7);
          ctx.stroke();
        }
        const ex = rx + roomW * 0.54;
        const ew = roomW * 0.38;
        ctx.strokeRect(ex, pad + 7, ew, roomH - 14);
        ctx.beginPath();
        ctx.moveTo(ex, pad + 7);
        ctx.lineTo(ex + ew, pad + roomH - 7);
        ctx.moveTo(ex + ew, pad + 7);
        ctx.lineTo(ex, pad + roomH - 7);
        ctx.stroke();

        // Bàn trực khoa / quầy tiếp đón màu xanh y tế trầm (teal), chữ ngà
        ctx.fillStyle = '#2E8B9A';
        ctx.fillRect(rx + 8, corrY + corrH + 8, roomW - 16, Math.max(8, roomH * 0.28));
        // Mặt bàn sáng mảnh phía trên
        ctx.fillStyle = 'rgba(247, 242, 229, 0.55)';
        ctx.fillRect(rx + 8, corrY + corrH + 8, roomW - 16, 2);
        ctx.fillStyle = '#F7F2E5';
        ctx.font = `700 ${Math.max(9, Math.round(roomW * 0.11))}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (roomW > 52) {
          ctx.fillText('TRỰC KHOA', rx + roomW / 2, corrY + corrH + 8 + Math.max(8, roomH * 0.28) / 2);
        }
      } else if (code === 'B3') {
        // Phòng mổ: sàn xanh bạc hà nhạt, bàn mổ teal trầm, đèn mổ vàng ấm
        const drawOR = (cx: number, cy: number) => {
          ctx.fillStyle = '#D9E8E1';
          ctx.fillRect(cx - roomW * 0.36, cy - roomH * 0.36, roomW * 0.72, roomH * 0.72);
          ctx.fillStyle = '#3F7F78';
          ctx.fillRect(cx - roomW * 0.14, cy - roomH * 0.24, roomW * 0.28, roomH * 0.48);
          ctx.strokeStyle = '#C9B27A';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.min(roomW, roomH) * 0.16, 0, Math.PI * 2);
          ctx.stroke();
        };
        if (roomW > 32 && roomH > 24) {
          drawOR(rx + roomW / 2, pad + roomH / 2);
          drawOR(rx + roomW / 2, corrY + corrH + roomH / 2);
        }
      } else if (code === 'A1') {
        // Phòng họp/bàn làm việc gỗ tông nâu vàng trầm (bỏ cam gắt)
        ctx.fillStyle = '#B08A5E';
        if (roomW > 28 && roomH > 22) {
          ctx.fillRect(rx + roomW * 0.18, pad + roomH * 0.26, roomW * 0.64, roomH * 0.44);
          ctx.fillStyle = '#7A5A3A';
          ctx.fillRect(rx + roomW * 0.22, corrY + corrH + roomH * 0.26, roomW * 0.56, roomH * 0.44);
        }
      } else if (code === 'B16') {
        // MRI Magnet ring room
        const cx = rx + roomW / 2;
        const cy = pad + roomH / 2;
        ctx.fillStyle = '#F7F3E8';
        ctx.strokeStyle = '#4F8A8C';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(roomW, roomH) * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#A8C2B8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(roomW, roomH) * 0.18, 0, Math.PI * 2);
        ctx.stroke();
      } else if (category === 'clinical') {
        // Giường bệnh: khung trắng ngà, gối sáng, chăn màu trầm dịu (không neon)
        const drawBed = (bx: number, by: number, bw: number, bh: number, accent: string) => {
          ctx.fillStyle = '#F8F5EC';
          ctx.fillRect(bx, by, bw, bh);
          ctx.fillStyle = accent;
          ctx.fillRect(bx + 1.5, by + bh * 0.36, bw - 3, bh * 0.6);
          // Gối trắng ngà
          ctx.fillStyle = 'rgba(255, 252, 244, 0.9)';
          ctx.fillRect(bx + bw * 0.18, by + bh * 0.08, bw * 0.64, bh * 0.22);
          ctx.strokeStyle = '#8B7F6C';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(bx, by, bw, bh);
        };
        const bedAccent =
          code === 'B4'
            ? '#B55A4E'
            : code === 'B5'
              ? '#8C7BA6'
              : code === 'B6'
                ? '#C48A8F'
                : code === 'B8'
                  ? '#6E9C82'
                  : code === 'B7'
                    ? '#B9975B'
                    : '#4F8FA3';
        const bw = Math.min(24, Math.max(9, roomW * 0.27));
        const bh = Math.min(34, Math.max(13, roomH * 0.58));
        if (roomW > 28 && roomH > 20) {
          drawBed(rx + roomW * 0.15, pad + 8, bw, bh, bedAccent);
          drawBed(rx + roomW * 0.57, pad + 8, bw, bh, bedAccent);
          drawBed(rx + roomW * 0.15, corrY + corrH + roomH - bh - 8, bw, bh, bedAccent);
          drawBed(rx + roomW * 0.57, corrY + corrH + roomH - bh - 8, bw, bh, bedAccent);
        }
      } else {
        // Bàn làm việc hành chính/dịch vụ: gỗ be vàng trầm hoặc xám be
        ctx.fillStyle = category === 'admin' ? '#B7A17E' : '#A9A391';
        if (roomW > 24 && roomH > 18) {
          ctx.fillRect(rx + roomW * 0.2, pad + roomH * 0.28, roomW * 0.6, roomH * 0.4);
          ctx.fillRect(rx + roomW * 0.2, corrY + corrH + roomH * 0.3, roomW * 0.6, roomH * 0.4);
        }
      }
    }
  } else {
    // Vertical spine layout (for blocks deeper than wide)
    const corrW = innerW * corrRatio;
    const corrX = pad + (innerW - corrW) / 2;
    const roomW = (innerW - corrW) / 2;
    const roomH = innerH / roomsAlong;

    // Hành lang dọc lát gạch be ấm (B3 hơi xanh dịu), không còn xanh tech #d8e6f2
    ctx.fillStyle = code === 'B3' ? '#E3E9E1' : code === 'A1' ? '#E4DAC4' : '#E8DECB';
    ctx.fillRect(corrX, pad + 2, corrW, innerH - 4);
    // Dải dẫn hướng mảnh chạy dọc hành lang
    ctx.fillStyle = code === 'A1' ? 'rgba(179, 144, 84, 0.5)' : 'rgba(46, 143, 145, 0.4)';
    ctx.fillRect(corrX + corrW / 2 - 1.2, pad + 12, 2.4, innerH - 24);
    ctx.strokeStyle = '#6A5D4F';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(corrX, pad);
    ctx.lineTo(corrX, pad + innerH);
    ctx.moveTo(corrX + corrW, pad);
    ctx.lineTo(corrX + corrW, pad + innerH);
    ctx.stroke();

    for (let i = 1; i < roomsAlong; i++) {
      const ry = pad + i * roomH;
      ctx.beginPath();
      ctx.moveTo(pad, ry);
      ctx.lineTo(corrX, ry);
      ctx.moveTo(corrX + corrW, ry);
      ctx.lineTo(pad + innerW, ry);
      ctx.stroke();
    }
    for (let i = 0; i < roomsAlong; i++) {
      const ry = pad + i * roomH;
      if (roomW > 18 && roomH > 18) {
        // Bàn gỗ be (hành chính/dịch vụ) hoặc xanh y tế trầm (lâm sàng)
        ctx.fillStyle =
          category === 'clinical' ? '#4F8FA3' : category === 'admin' ? '#B7A17E' : '#A9A391';
        ctx.fillRect(pad + 8, ry + roomH * 0.26, roomW * 0.58, roomH * 0.46);
        ctx.fillRect(corrX + corrW + roomW * 0.26, ry + roomH * 0.26, roomW * 0.58, roomH * 0.46);
      }
    }
  }

  // Crisp architectural top-floor identity + official top-floor department badge centered on corridor
  const rawTopDept = topFloorDepartments[0] || '';
  const cleanDept = rawTopDept
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s*·.*$/g, '')
    .trim();
  const shortDept = cleanDept.length > 26 ? `${cleanDept.slice(0, 25)}…` : cleanDept;

  const badgeW = Math.min(cw * 0.68, shortDept ? 268 : 132);
  const badgeH = Math.min(ch * 0.36, shortDept ? 66 : 50);
  const bx = (cw - badgeW) / 2;
  const by = (ch - badgeH) / 2;

  // Tag định vị trên cutaway theo hệ thống biển bệnh viện thật:
  // nền trắng ngà #F7F2E6, viền xanh thương hiệu #1F8FCB, mã khối đỏ gạch #B3261E,
  // tên khoa xanh đậm — thay cho tag navy/đỏ/cyan kiểu tech.
  ctx.fillStyle = 'rgba(54, 44, 30, 0.24)';
  ctx.beginPath();
  ctx.roundRect(bx + 2, by + 3, badgeW, badgeH, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(248, 244, 233, 0.97)';
  ctx.beginPath();
  ctx.roundRect(bx, by, badgeW, badgeH, 9);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brandBlue;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(141, 135, 120, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx + 5, by + 5, badgeW - 10, badgeH - 10, 5);
  ctx.stroke();
  // Vạch nhấn xanh dương – cam nhẹ bên trái plaque
  ctx.fillStyle = PALETTE.brandBlue;
  ctx.fillRect(bx + 12, by + Math.max(8, badgeH * 0.2), 4, badgeH - Math.max(16, badgeH * 0.4));
  ctx.fillStyle = hexAlpha(PALETTE.softOrange, 0.92);
  ctx.fillRect(bx + 18, by + Math.max(8, badgeH * 0.2), 2.4, badgeH - Math.max(16, badgeH * 0.4));

  ctx.fillStyle = PALETTE.hospitalRed;
  ctx.font = `800 ${Math.round(badgeH * (shortDept ? 0.34 : 0.46))}px ${SIGN_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    floors >= 2 ? `${code} · TẦNG ${floors}` : code,
    cw / 2 + 3,
    shortDept ? by + badgeH * 0.34 : by + badgeH * 0.52,
  );

  if (shortDept) {
    ctx.fillStyle = PALETTE.brandBlueDeep;
    ctx.font = `700 ${Math.max(11, Math.round(badgeH * 0.23))}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText(shortDept.toUpperCase(), cw / 2 + 3, by + badgeH * 0.72);
  }

  return configureColorTexture(canvas, anisotropy);
}

/**
 * Nền đất/thảm cây vùng thung lũng Hòa Bình: xanh rêu trầm, loang mảng cỏ — đất khô,
 * không còn mint/neon nhạt kiểu tech. Dùng làm nền dưới mô hình khi chưa có ảnh vệ tinh.
 */
export function createArchitecturalTerrainTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#C3CFB2';
  ctx.fillRect(0, 0, 512, 512);

  const rand = mulberry32(0x4242c0de);

  // Mảng cỏ xanh rêu / đất khô loang nhẹ
  for (let i = 0; i < 22; i++) {
    const px = rand() * 512;
    const py = rand() * 512;
    const pr = 34 + rand() * 88;
    const patch = ctx.createRadialGradient(px, py, 0, px, py, pr);
    if (rand() > 0.45) {
      patch.addColorStop(0, 'rgba(100, 132, 86, 0.30)');
      patch.addColorStop(1, 'rgba(100, 132, 86, 0)');
    } else {
      patch.addColorStop(0, 'rgba(206, 196, 160, 0.22)');
      patch.addColorStop(1, 'rgba(206, 196, 160, 0)');
    }
    ctx.fillStyle = patch;
    ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }

  // Hạt cây cỏ/đất đa sắc trầm (không dùng trắng tinh)
  for (let i = 0; i < 4200; i++) {
    const x = Math.floor(rand() * 512);
    const y = Math.floor(rand() * 512);
    const sz = 2 + Math.floor(rand() * 4);
    const tone = rand();
    ctx.fillStyle =
      tone < 0.42
        ? 'rgba(84, 120, 76, 0.16)'
        : tone < 0.76
          ? 'rgba(220, 212, 180, 0.14)'
          : 'rgba(60, 92, 62, 0.10)';
    ctx.fillRect(x, y, sz, sz);
  }

  // Lưới khảo sát kiến trúc rất mờ, tông xám ấm
  ctx.strokeStyle = 'rgba(104, 100, 78, 0.06)';
  ctx.lineWidth = 1;
  for (let p = 0; p < 512; p += 64) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  const tex = configureColorTexture(canvas, anisotropy, true);
  tex.repeat.set(22, 22);
  return tex;
}

/**
 * Thảm cỏ vườn bệnh viện xanh tự nhiên #5A8F4E / #477A42 (không neon), có mảng loang
 * và sợi cỏ đa sắc. Dùng cho bồn hoa, thảm cỏ nội viện.
 */
export function createLushGrassTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#5A8F4E';
  ctx.fillRect(0, 0, 256, 256);

  const rand = mulberry32(0x8899);

  // Mảng cỏ non sáng / cỏ già tối loang tự nhiên
  for (let i = 0; i < 16; i++) {
    const px = rand() * 256;
    const py = rand() * 256;
    const pr = 16 + rand() * 42;
    const patch = ctx.createRadialGradient(px, py, 0, px, py, pr);
    if (rand() > 0.48) {
      patch.addColorStop(0, 'rgba(118, 158, 92, 0.34)');
      patch.addColorStop(1, 'rgba(118, 158, 92, 0)');
    } else {
      patch.addColorStop(0, 'rgba(60, 106, 58, 0.36)');
      patch.addColorStop(1, 'rgba(60, 106, 58, 0)');
    }
    ctx.fillStyle = patch;
    ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }

  // Sợi cỏ: lá non vàng xanh, lá già xanh rêu, không dùng xanh mint neon
  for (let i = 0; i < 3600; i++) {
    const x = Math.floor(rand() * 256);
    const y = Math.floor(rand() * 256);
    const tone = rand();
    ctx.fillStyle =
      tone < 0.4
        ? 'rgba(132, 170, 102, 0.28)'
        : tone < 0.76
          ? 'rgba(52, 96, 54, 0.28)'
          : 'rgba(160, 184, 116, 0.20)';
    ctx.fillRect(x, y, 1 + (tone > 0.86 ? 1 : 0), 2 + (tone > 0.6 ? 1 : 0));
  }

  const tex = configureColorTexture(canvas, anisotropy, true);
  tex.repeat.set(6, 6);
  return tex;
}

// ===========================================================================
// BỘ BIỂN CHỈ DẪN THỰC TẾ (P1 §7.13) — sẵn sàng để HospitalScene3D gọi:
//   createParkingSignTexture, createCanopySignTexture, createDirectionSignTexture
// Tất cả đều tự co chữ, hiển thị đủ dấu tiếng Việt, canvas ≤ 1024px.
// ===========================================================================

/** Vẽ pictogram xe máy/ô tô trắng cách điệu cho biển bãi đỗ (kind 'general' bỏ qua). */
function drawVehiclePictogram(
  ctx: CanvasRenderingContext2D,
  kind: 'motorbike' | 'car',
  x: number,
  y: number,
  size: number,
  color: string,
  cutoutColor: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const s = size;
  if (kind === 'car') {
    // Thân xe thấp + cabin bo góc
    ctx.beginPath();
    ctx.roundRect(s * 0.06, s * 0.46, s * 0.88, s * 0.25, s * 0.09);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(s * 0.22, s * 0.22, s * 0.56, s * 0.32, s * 0.12);
    ctx.fill();
    // Cửa kính (khoét màu nền)
    ctx.fillStyle = cutoutColor;
    ctx.beginPath();
    ctx.roundRect(s * 0.285, s * 0.275, s * 0.17, s * 0.17, s * 0.04);
    ctx.roundRect(s * 0.545, s * 0.275, s * 0.17, s * 0.17, s * 0.04);
    ctx.fill();
    // Đèn pha nhỏ + bánh xe
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(s * 0.25, s * 0.76, s * 0.115, 0, Math.PI * 2);
    ctx.arc(s * 0.75, s * 0.76, s * 0.115, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cutoutColor;
    ctx.beginPath();
    ctx.arc(s * 0.25, s * 0.76, s * 0.05, 0, Math.PI * 2);
    ctx.arc(s * 0.75, s * 0.76, s * 0.05, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'motorbike') {
    // Xe máy/scooter: hai bánh tròn, yên + thân xe, đầu xe và ghi đông
    ctx.lineWidth = s * 0.075;
    ctx.beginPath();
    ctx.arc(s * 0.24, s * 0.73, s * 0.125, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 0.77, s * 0.73, s * 0.125, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(s * 0.22, s * 0.43, s * 0.4, s * 0.16, s * 0.07);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(s * 0.58, s * 0.29, s * 0.13, s * 0.36, s * 0.055);
    ctx.fill();
    // Yên xe và ghi đông
    ctx.beginPath();
    ctx.roundRect(s * 0.2, s * 0.36, s * 0.3, s * 0.085, s * 0.04);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(s * 0.52, s * 0.22, s * 0.28, s * 0.07, s * 0.035);
    ctx.fill();
    // Gác chân / ống xả mảnh
    ctx.lineWidth = s * 0.055;
    ctx.beginPath();
    ctx.moveTo(s * 0.44, s * 0.59);
    ctx.lineTo(s * 0.56, s * 0.63);
    ctx.lineTo(s * 0.66, s * 0.76);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Biển bãi đỗ xe kiểu Việt Nam: nền xanh #1565C0, chữ trắng, viền trắng bo góc,
 * chữ "P" lớn + nhãn tiếng Việt ("GỬI XE MÁY", "GỬI XE Ô TÔ"...). Pictogram theo `kind`:
 * 'motorbike' → xe máy, 'car' → ô tô, 'general' → chỉ chữ P.
 *
 * @param label nhãn tiếng Việt (tự in hoa; rỗng → mặc định theo kind)
 * @param kind loại bãi xe để chọn pictogram
 * @param anisotropy mức lọc anisotropic (mặc định 4)
 */
export function createParkingSignTexture(
  label: string,
  kind: 'motorbike' | 'car' | 'general',
  anisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  const safeKind: 'motorbike' | 'car' | 'general' =
    kind === 'motorbike' || kind === 'car' ? kind : 'general';
  const fallbackLabel =
    safeKind === 'motorbike'
      ? 'GỬI XE MÁY'
      : safeKind === 'car'
        ? 'GỬI XE Ô TÔ'
        : 'BÃI ĐỖ XE';
  const labelText = ((label ?? '').trim() || fallbackLabel).toUpperCase();

  const bgTop = '#1E74C9';
  const bgMid = '#1565C0';
  const bgDeep = '#0E529E';
  const bg = ctx.createLinearGradient(0, 0, 0, 384);
  bg.addColorStop(0, bgTop);
  bg.addColorStop(0.48, bgMid);
  bg.addColorStop(1, bgDeep);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 384);

  // Ánh sáng trời hắt nhẹ phía trên + tối dần phía chân biển (men sơn ngoài trời)
  const sheen = ctx.createLinearGradient(0, 0, 0, 220);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 512, 220);

  // Viền trắng bo góc (đôi: viền dày + chỉ mảnh bên trong)
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(10, 10, 492, 364, 22);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(25, 25, 462, 334, 13);
  ctx.stroke();

  // Pictogram hai góc trên (đối xứng) — chỉ dẫn loại phương tiện bằng hình
  if (safeKind !== 'general') {
    drawVehiclePictogram(ctx, safeKind, 36, 32, 58, '#FFFFFF', bgMid);
    drawVehiclePictogram(ctx, safeKind, 418, 32, 58, '#FFFFFF', bgMid);
  }

  // Chữ "P" trắng cỡ lớn, có bóng đổ mảnh kiểu chữ nổi trên men
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(8, 40, 84, 0.35)';
  ctx.font = `800 184px ${SIGN_SANS}`;
  ctx.fillText('P', 258, 146);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('P', 256, 142);
  // Gạch chân ngắn dưới chữ P
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.beginPath();
  ctx.roundRect(206, 232, 100, 6, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.roundRect(226, 243, 60, 3, 1.5);
  ctx.fill();

  // Nhãn tiếng Việt: 1 dòng nếu vừa, không thì 2 dòng, cuối cùng mới cắt đuôi
  const labelFit = fitSignText(ctx, labelText, 440, 58, 26, 800, SIGN_SANS, {
    minSingleSize: 38,
    twoLineStartSize: 46,
    maxLines: 2,
  });
  ctx.font = `800 ${labelFit.size}px ${SIGN_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  if (labelFit.lines.length === 1) {
    ctx.fillText(labelFit.lines[0], 256, 301);
  } else {
    const gap = labelFit.size * 1.13;
    ctx.fillText(labelFit.lines[0], 256, 296 - gap / 2);
    ctx.fillText(labelFit.lines[1], 256, 296 + gap / 2);
  }

  return configureColorTexture(canvas, anisotropy);
}

/**
 * Biển chữ in hoa trên nền màu cho mái che / fascia sảnh:
 * vd. "CẤP CỨU 24/7" trên #C62828 chữ trắng; "KHÁM BỆNH" trên #1F8FCB;
 * "NHÀ THUỐC" trên #1F7A4D. Chữ tự co vừa biển, ưu tiên 1 dòng, tối đa 2 dòng.
 *
 * @param text nội dung biển (tự in hoa)
 * @param bgHex màu nền (hex, có hoặc không dấu #)
 * @param fgHex màu chữ (hex)
 * @param anisotropy mức lọc anisotropic (mặc định 4)
 */
export function createCanopySignTexture(
  text: string,
  bgHex: string,
  fgHex: string,
  anisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const bgColor = sanitizeHexColor(bgHex, PALETTE.brandBlue);
  const fgColor = sanitizeHexColor(fgHex, '#FFFDF7');
  const label = ((text ?? '').trim() || 'BỆNH VIỆN ĐA KHOA HÒA BÌNH').toUpperCase();

  // Nền sơn men hơi chuyển sắc trên → dưới (không chói)
  const bg = ctx.createLinearGradient(0, 0, 0, 192);
  bg.addColorStop(0, shadeHex(bgColor, 0.1));
  bg.addColorStop(0.5, bgColor);
  bg.addColorStop(1, shadeHex(bgColor, -0.15));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 192);

  // Ánh sáng nhẹ phía trên
  const sheen = ctx.createLinearGradient(0, 0, 0, 110);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.03)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 1024, 110);

  // Viền trong màu chữ + chỉ mảnh bên trong
  ctx.strokeStyle = hexAlpha(fgColor, 0.88);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(9, 9, 1006, 174, 14);
  ctx.stroke();
  ctx.strokeStyle = hexAlpha(fgColor, 0.26);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(21, 21, 982, 150, 8);
  ctx.stroke();

  // Chữ in hoa đậm, tự co vừa; bóng mờ cùng tông nền tạo cảm giác chữ nổi
  const fit = fitSignText(ctx, label, 876, 112, 40, 800, SIGN_SANS, {
    minSingleSize: 70,
    twoLineStartSize: 74,
    maxLines: 2,
  });
  ctx.font = `800 ${fit.size}px ${SIGN_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const shadow = hexAlpha(shadeHex(bgColor, -0.62), 0.55);
  const centers =
    fit.lines.length === 1
      ? [98]
      : [98 - fit.size * 0.55, 98 + fit.size * 0.55];
  for (let pass = 0; pass < 2; pass++) {
    ctx.fillStyle = pass === 0 ? shadow : fgColor;
    const dy = pass === 0 ? 3 : 0;
    fit.lines.forEach((line, i) => ctx.fillText(line, 512, centers[i] + dy));
  }

  return configureColorTexture(canvas, anisotropy);
}

/**
 * Biển chỉ dẫn ngang có mũi tên (hướng phải mặc định; nếu text bắt đầu bằng ←/⬅ thì mũi tên
 * quay trái và ký tự mũi tên được bỏ khỏi nhãn). Bảng màu thật theo §6.4:
 * - 'blue'   : nền #1F8FCB, chữ trắng ngà
 * - 'yellow' : nền #F2C230, chữ đen ấm
 * - 'red'    : nền #C62828, chữ trắng ngà (cấp cứu)
 * - 'green'  : nền #1F7A4D, chữ trắng ngà (nhà thuốc / lối xanh)
 * Chữ tiếng Việt có dấu, in hoa, tự co vừa biển.
 *
 * @param text nhãn biển (có thể kèm ký tự ← hoặc → ở đầu/cuối để chọn hướng mũi tên)
 * @param variant bảng màu biển
 * @param anisotropy mức lọc anisotropic (mặc định 4)
 */
export function createDirectionSignTexture(
  text: string,
  variant: 'blue' | 'yellow' | 'red' | 'green',
  anisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const schemes: Record<
    'blue' | 'yellow' | 'red' | 'green',
    { bg: string; fg: string }
  > = {
    blue: { bg: '#1F8FCB', fg: '#FFFDF7' },
    yellow: { bg: '#F2C230', fg: '#1C1B18' },
    red: { bg: '#C62828', fg: '#FFFDF7' },
    green: { bg: '#1F7A4D', fg: '#FFFDF7' },
  };
  const scheme = schemes[variant] ?? schemes.blue;
  const bgColor = scheme.bg;
  const fgColor = scheme.fg;

  const raw = ((text ?? '').trim() || 'LỐI ĐI BỘ').toUpperCase();
  // Mặc định mũi tên chỉ sang phải; có ←/⬅ thì quay trái
  const arrowOnLeft = /[←⬅]/.test(raw);
  const cleaned =
    raw.replace(/[←➜→➡⬅]/g, '').replace(/\s+/g, ' ').trim() || 'LỐI ĐI BỘ';

  // Nền sơn men chuyển sắc nhẹ
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, shadeHex(bgColor, 0.1));
  bg.addColorStop(0.5, bgColor);
  bg.addColorStop(1, shadeHex(bgColor, -0.15));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);
  // Vệt sáng chéo rất nhẹ kiểu tôn/mica phản quang
  const sheen = ctx.createLinearGradient(0, 0, 1024, 256);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
  sheen.addColorStop(0.32, 'rgba(255, 255, 255, 0.02)');
  sheen.addColorStop(0.62, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.10)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 1024, 256);

  // Viền bo góc màu chữ + chỉ mảnh bên trong
  ctx.strokeStyle = hexAlpha(fgColor, 0.9);
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(9, 9, 1006, 238, 22);
  ctx.stroke();
  ctx.strokeStyle = hexAlpha(fgColor, 0.24);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(24, 24, 976, 208, 12);
  ctx.stroke();

  // Bu-lông cố định 4 góc (nhỏ, chìm)
  ctx.fillStyle = hexAlpha(fgColor, 0.34);
  for (const [rx, ry] of [
    [42, 42],
    [982, 42],
    [42, 214],
    [982, 214],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vùng chữ & vùng mũi tên
  const arrowW = 74;
  const textX0 = arrowOnLeft ? 62 + arrowW + 30 : 62;
  const textX1 = arrowOnLeft ? 962 : 962 - arrowW - 30;
  const maxTextWidth = textX1 - textX0;
  const textCenterX = (textX0 + textX1) / 2;

  // Mũi tên chỉ hướng (vẽ trước để chữ luôn nổi trên)
  const arrowCenterX = arrowOnLeft ? 62 + arrowW / 2 : 962 - arrowW / 2;
  const drawArrow = (color: string, dy: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 24;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const cy = 128 + dy;
    if (arrowOnLeft) {
      ctx.beginPath();
      ctx.moveTo(arrowCenterX + 32, cy);
      ctx.lineTo(arrowCenterX - 30, cy);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(arrowCenterX - 2, cy - 32);
      ctx.lineTo(arrowCenterX - 36, cy);
      ctx.lineTo(arrowCenterX - 2, cy + 32);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(arrowCenterX - 32, cy);
      ctx.lineTo(arrowCenterX + 26, cy);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(arrowCenterX - 4, cy - 32);
      ctx.lineTo(arrowCenterX + 34, cy);
      ctx.lineTo(arrowCenterX - 4, cy + 32);
      ctx.stroke();
    }
  };
  drawArrow(hexAlpha(shadeHex(bgColor, -0.62), 0.5), 3);
  drawArrow(fgColor, 0);

  // Nhãn chữ in hoa có dấu: ưu tiên 1 dòng, tối đa 2 dòng
  const fit = fitSignText(ctx, cleaned, maxTextWidth, 108, 38, 800, SIGN_SANS, {
    minSingleSize: 74,
    twoLineStartSize: 84,
    maxLines: 2,
  });
  ctx.font = `800 ${fit.size}px ${SIGN_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const shadow = hexAlpha(shadeHex(bgColor, -0.62), 0.5);
  const centers =
    fit.lines.length === 1 ? [130] : [130 - fit.size * 0.55, 130 + fit.size * 0.55];
  for (let pass = 0; pass < 2; pass++) {
    ctx.fillStyle = pass === 0 ? shadow : fgColor;
    const dy = pass === 0 ? 3 : 0;
    fit.lines.forEach((line, i) => ctx.fillText(line, textCenterX, centers[i] + dy));
  }

  return configureColorTexture(canvas, anisotropy);
}
