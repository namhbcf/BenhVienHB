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

  const accent =
    category === 'clinical'
      ? '#b91c1c'
      : category === 'admin'
        ? '#0369a1'
        : category === 'service'
          ? '#9a3412'
          : '#4338ca';

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 118);

  ctx.fillStyle = accent;
  ctx.fillRect(8, 8, 168, 112);

  ctx.fillStyle = '#ffffff';
  const codeSize = code.length >= 4 ? 46 : 62;
  ctx.font = `800 ${codeSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, 92, 66);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const titleText = subtitle.length > 19 ? subtitle.slice(0, 18) + '…' : subtitle;
  ctx.fillText(titleText.toUpperCase(), 192, 66);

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

  const accent =
    category === 'clinical'
      ? '#b91c1c'
      : category === 'admin'
        ? '#0369a1'
        : category === 'service'
          ? '#9a3412'
          : '#4338ca';

  // Solid architectural vertical signboard with crisp white frame
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 256, 384);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 370);

  // Subtle top label ("NHÀ")
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '800 40px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NHÀ', 128, 66);

  // Divider line
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(42, 102, 172, 4);

  // Huge ultra-bold white building code (B8, B6, B3, B7, B9, A1...)
  ctx.fillStyle = '#ffffff';
  const fontSize = code.length >= 4 ? 76 : code.length === 3 ? 98 : 132;
  ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(code, 128, 206);

  // Bottom dark storey band
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(14, 294, 228, 76);
  ctx.fillStyle = '#fef08a';
  ctx.font = '800 32px "JetBrains Mono", monospace';
  ctx.fillText(floors > 1 ? `${floors} TẦNG` : '1 TẦNG', 128, 334);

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

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 1024, 160);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 1014, 150);

  ctx.fillStyle = '#dc2626';
  ctx.font = '800 54px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BỆNH VIỆN ĐA KHOA HÒA BÌNH', 512, 82);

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

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 1024, 192);
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 1012, 180);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 512, 68);

  ctx.fillStyle = '#fef08a';
  ctx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(subtitle, 512, 134);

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
  ctx.fillStyle = isTerracotta ? 'rgba(255,255,255,0.92)' : 'rgba(15,23,42,0.86)';
  ctx.strokeStyle = isTerracotta ? 'rgba(127,29,29,0.7)' : 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;

  const fontSize = code.length >= 4 ? 54 : code.length === 3 ? 64 : 74;
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(code, 128, floors > 1 ? 52 : 64);
  ctx.fillText(code, 128, floors > 1 ? 52 : 64);

  if (floors > 1) {
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.strokeText(`${floors} TẦNG`, 128, 102);
    ctx.fillText(`${floors} TẦNG`, 128, 102);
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
 * Animated repeating directional chevron ribbon texture for the map-projected 3D entrance route.
 */
export function createRouteChevronTexture(
  primaryColor: string,
  chevronColor: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, 0, 256, 128);

  // Crisp white edge trim lines
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(0, 0, 256, 10);
  ctx.fillRect(0, 118, 256, 10);

  // Forward-pointing chevron arrows
  ctx.strokeStyle = chevronColor;
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const offset of [64, 192]) {
    ctx.beginPath();
    ctx.moveTo(offset - 26, 30);
    ctx.lineTo(offset + 22, 64);
    ctx.lineTo(offset - 26, 98);
    ctx.stroke();
  }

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

  ctx.fillStyle = '#cf5c49';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal tile courses & vertical seams
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(120,30,20,0.08)';
    ctx.fillRect(0, y, 256, 8);
    ctx.fillStyle = 'rgba(90,22,16,0.16)';
    ctx.fillRect(0, y + 14, 256, 2);
  }
  for (let x = 0; x < 256; x += 24) {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, 0, 2, 256);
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
  ctx.fillStyle = '#dc2626';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  return configureColorTexture(canvas, anisotropy);
}

/**
 * Photorealistic Vietnamese Grade-I hospital architectural facade texture:
 * warm ivory stucco walls, recessed concrete floor slab shadows, aluminum-framed
 * mullioned sky-reflective glass windows, interior depth, sun-breakers & exterior AC units.
 */
export function createHospitalFacadeTexture(
  floors: number,
  widthMeters: number,
  category: BlockCategory,
  anisotropy: number,
): THREE.CanvasTexture {
  const bays = Math.max(2, Math.min(12, Math.round(widthMeters / 4.2)));
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.max(128, Math.min(512, floors * 96));
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;

  // Warm ivory architectural plaster base
  const wallBase =
    category === 'clinical'
      ? '#f7f5f0'
      : category === 'admin'
        ? '#f3f6f9'
        : '#f1f3f5';
  ctx.fillStyle = wallBase;
  ctx.fillRect(0, 0, W, H);

  // Subtle vertical plaster micro-variation
  for (let i = 0; i < bays; i++) {
    const x0 = (i / bays) * W;
    const bw = W / bays;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.25)' : 'rgba(148,163,184,0.06)';
    ctx.fillRect(x0, 0, bw, H);
  }

  const floorPx = H / Math.max(1, floors);
  const bayPx = W / bays;

  for (let f = 0; f < floors; f++) {
    // f=0 is top floor in canvas coordinates (y=0 at top)
    const yTop = f * floorPx;
    const isGround = f === floors - 1;

    // Horizontal concrete slab shadow line & overhanging sun-shade lip
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, yTop, W, Math.max(3, floorPx * 0.08));
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.fillRect(0, yTop + Math.max(3, floorPx * 0.08), W, Math.max(2, floorPx * 0.06));

    // Balcony railing / sill band at bottom of each upper storey
    const winTop = yTop + floorPx * 0.22;
    const winH = floorPx * (isGround ? 0.56 : 0.48);

    for (let b = 0; b < bays; b++) {
      const bx = b * bayPx;
      const padX = Math.max(5, bayPx * 0.12);
      const wx = bx + padX;
      const ww = bayPx - padX * 2;

      // Recessed dark window reveal
      ctx.fillStyle = '#334155';
      ctx.fillRect(wx - 1.5, winTop - 1.5, ww + 3, winH + 3);

      // Sky-reflective glass gradient (realistic hospital blue-teal glazing)
      const grad = ctx.createLinearGradient(wx, winTop, wx, winTop + winH);
      grad.addColorStop(0, '#1e4e6e');
      grad.addColorStop(0.45, '#2b6d96');
      grad.addColorStop(0.55, '#4789b0');
      grad.addColorStop(1, '#1a3f59');
      ctx.fillStyle = grad;
      ctx.fillRect(wx, winTop, ww, winH);

      // Subtle interior room blinds / daylight variation on deterministic bays
      if ((b + f * 3) % 4 === 0) {
        ctx.fillStyle = 'rgba(241, 245, 249, 0.22)';
        ctx.fillRect(wx + 2, winTop + 2, ww - 4, winH * 0.45);
      } else if ((b + f) % 5 === 1) {
        ctx.fillStyle = 'rgba(254, 243, 199, 0.18)';
        ctx.fillRect(wx + 2, winTop + winH * 0.35, ww - 4, winH * 0.6);
      }

      // Crisp aluminum mullions (3 panes per bay)
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(1.5, ww * 0.028);
      ctx.strokeRect(wx, winTop, ww, winH);
      ctx.beginPath();
      ctx.moveTo(wx + ww / 3, winTop);
      ctx.lineTo(wx + ww / 3, winTop + winH);
      ctx.moveTo(wx + (2 * ww) / 3, winTop);
      ctx.lineTo(wx + (2 * ww) / 3, winTop + winH);
      ctx.moveTo(wx, winTop + winH * 0.26);
      ctx.lineTo(wx + ww, winTop + winH * 0.26);
      ctx.stroke();

      // Sun-shading eyebrow louver above window
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(wx - 2, winTop - 4, ww + 4, 3);

      // Exterior AC condenser box tucked neatly on alternating upper bays (realistic Vietnamese hospital detail!)
      if (!isGround && (b + f) % 3 === 0 && ww > 22) {
        const acW = Math.min(14, ww * 0.22);
        const acH = Math.min(10, floorPx * 0.16);
        const acX = wx + ww - acW - 2;
        const acY = winTop + winH + 4;
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(acX, acY, acW, acH);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.strokeRect(acX, acY, acW, acH);
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(acX + acW * 0.4, acY + acH * 0.5, acH * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Subtle light balcony rail line along floor base
    if (!isGround) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.38)';
      ctx.fillRect(0, yTop + floorPx - 4, W, 2);
    }
  }

  // Granite ground plinth band along bottom edge
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, H - Math.max(6, floorPx * 0.14), W, Math.max(6, floorPx * 0.14));

  return configureColorTexture(canvas, anisotropy);
}

/**
 * Fine-grained realistic Vietnamese asphalt texture (subtle mineral aggregate & weathered surface).
 */
export function createAsphaltTexture(
  baseHex: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Deterministic pseudo-random mineral speckles (no Math.random flicker)
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 2400; i++) {
    const x = Math.floor(rand() * 256);
    const y = Math.floor(rand() * 256);
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.12)';
    ctx.fillRect(x, y, 2, 2);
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
