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
  const bays = Math.max(2, Math.min(12, Math.round(widthMeters / 4.2)));
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.max(128, Math.min(512, floors * 96));
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);

  let seed = Math.abs(Math.floor(seedInput * 9973)) + 137;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const floorPx = H / Math.max(1, floors);
  const bayPx = W / bays;

  for (let f = 0; f < floors; f++) {
    const yTop = f * floorPx;
    const isGround = f === floors - 1;
    const winTop = yTop + floorPx * 0.22;
    const winH = floorPx * (isGround ? 0.56 : 0.48);

    for (let b = 0; b < bays; b++) {
      const r = rand();
      const litThreshold = is24hEmergency ? 0.88 : isGround ? 0.72 : 0.56;
      if (r > litThreshold) continue;

      const bx = b * bayPx;
      const padX = Math.max(5, bayPx * 0.12);
      const wx = bx + padX + 2;
      const ww = bayPx - padX * 2 - 4;

      const warm = rand() > 0.38;
      const grad = ctx.createLinearGradient(wx, winTop, wx, winTop + winH);
      if (warm) {
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.6, '#fcd34d');
        grad.addColorStop(1, '#d97706');
      } else {
        grad.addColorStop(0, '#e0f2fe');
        grad.addColorStop(0.65, '#bae6fd');
        grad.addColorStop(1, '#38bdf8');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(wx, winTop + 2, ww, winH - 4);

      // Subtle dark mullion cross lines so windows stay crisp at night
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(wx + ww / 3 - 1, winTop + 2, 2, winH - 4);
      ctx.fillRect(wx + (2 * ww) / 3 - 1, winTop + 2, 2, winH - 4);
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

    // Recessed window opening
    const winTop = yTop + floorPx * 0.22;
    const winH = floorPx * (isGround ? 0.56 : 0.48);
    ctx.fillStyle = '#404040';
    for (let b = 0; b < bays; b++) {
      const bx = b * bayPx;
      const padX = Math.max(3, bayPx * 0.12);
      ctx.fillRect(bx + padX, winTop, bayPx - padX * 2, winH);
    }
  }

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
 * Glowing Emergency canopy lightbox ("CẤP CỨU 24/7 · EMERGENCY") mounted on Nhà B4.
 */
export function createEmergencySignTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#fef2f2';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);

  // Medical cross icon on left
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(42, 26, 20, 76);
  ctx.fillRect(14, 54, 76, 20);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CẤP CỨU 24/7', 112, 48);

  ctx.fillStyle = '#fef08a';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText('EMERGENCY · 0353.919.595', 112, 92);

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

  // Clean architectural porcelain floor slab base
  const floorBase =
    code === 'B3'
      ? '#e6f6f4' // Sterile OR mint-tinted floor
      : category === 'clinical'
        ? '#edf4fa'
        : category === 'admin'
          ? '#f5f2eb'
          : category === 'service'
            ? '#f1f5f9'
            : '#e8eef3';
  ctx.fillStyle = floorBase;
  ctx.fillRect(0, 0, cw, ch);

  // Subtle architectural tile grid
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.2)';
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

  const pad = Math.max(12, Math.round(Math.min(cw, ch) * 0.055));
  const innerW = cw - pad * 2;
  const innerH = ch - pad * 2;

  // Outer architectural structural wall outline
  ctx.strokeStyle = '#1e293b';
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

    // Warm terrazzo central corridor with subtle guide stripe
    ctx.fillStyle = code === 'A1' ? '#e7e2d8' : '#d8e6f2';
    ctx.fillRect(pad + 2, corrY, innerW - 4, corrH);
    ctx.strokeStyle = 'rgba(14, 116, 144, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad + 12, corrY + corrH / 2);
    ctx.lineTo(pad + innerW - 12, corrY + corrH / 2);
    ctx.stroke();

    // Corridor partition walls
    ctx.strokeStyle = '#334155';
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
        ctx.strokeStyle = '#475569';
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
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(rx + 5, pad + 5, roomW - 10, roomH - 10);
        ctx.strokeStyle = '#475569';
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

        // Nurse station / reception counter on opposite lower bay
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(rx + 8, corrY + corrH + 8, roomW - 16, Math.max(8, roomH * 0.28));
        ctx.fillStyle = '#e0f2fe';
        ctx.font = `700 ${Math.max(9, Math.round(roomW * 0.11))}px "Be Vietnam Pro", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (roomW > 52) {
          ctx.fillText('TRỰC KHOA', rx + roomW / 2, corrY + corrH + 8 + Math.max(8, roomH * 0.28) / 2);
        }
      } else if (code === 'B3') {
        // Sterile operating rooms (OR tables + overhead lamp circles)
        const drawOR = (cx: number, cy: number) => {
          ctx.fillStyle = '#ccfbf1';
          ctx.fillRect(cx - roomW * 0.36, cy - roomH * 0.36, roomW * 0.72, roomH * 0.72);
          ctx.fillStyle = '#0f766e';
          ctx.fillRect(cx - roomW * 0.14, cy - roomH * 0.24, roomW * 0.28, roomH * 0.48);
          ctx.strokeStyle = '#0284c7';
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
        // Executive boardroom & auditorium seating
        ctx.fillStyle = '#b45309';
        if (roomW > 28 && roomH > 22) {
          ctx.fillRect(rx + roomW * 0.18, pad + roomH * 0.26, roomW * 0.64, roomH * 0.44);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(rx + roomW * 0.22, corrY + corrH + roomH * 0.26, roomW * 0.56, roomH * 0.44);
        }
      } else if (code === 'B16') {
        // MRI Magnet ring room
        const cx = rx + roomW / 2;
        const cy = pad + roomH / 2;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(roomW, roomH) * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (category === 'clinical') {
        // Inpatient ward beds with crisp pillows & colored medical blankets
        const drawBed = (bx: number, by: number, bw: number, bh: number, accent: string) => {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(bx, by, bw, bh);
          ctx.fillStyle = accent;
          ctx.fillRect(bx + 1.5, by + bh * 0.32, bw - 3, bh * 0.64);
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(bx, by, bw, bh);
        };
        const bedAccent =
          code === 'B4'
            ? '#ef4444'
            : code === 'B5'
              ? '#8b5cf6'
              : code === 'B6'
                ? '#ec4899'
                : code === 'B8'
                  ? '#10b981'
                  : '#0284c7';
        const bw = Math.min(24, Math.max(9, roomW * 0.27));
        const bh = Math.min(34, Math.max(13, roomH * 0.58));
        if (roomW > 28 && roomH > 20) {
          drawBed(rx + roomW * 0.15, pad + 8, bw, bh, bedAccent);
          drawBed(rx + roomW * 0.57, pad + 8, bw, bh, bedAccent);
          drawBed(rx + roomW * 0.15, corrY + corrH + roomH - bh - 8, bw, bh, bedAccent);
          drawBed(rx + roomW * 0.57, corrY + corrH + roomH - bh - 8, bw, bh, bedAccent);
        }
      } else {
        // Admin / Service desks & workstations
        ctx.fillStyle = '#94a3b8';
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

    ctx.fillStyle = '#d8e6f2';
    ctx.fillRect(corrX, pad + 2, corrW, innerH - 4);
    ctx.strokeStyle = '#334155';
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
        ctx.fillStyle = category === 'clinical' ? '#0284c7' : '#94a3b8';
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

  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.beginPath();
  ctx.roundRect(bx, by, badgeW, badgeH, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.round(badgeH * (shortDept ? 0.36 : 0.48))}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    floors >= 2 ? `${code} · TẦNG ${floors}` : code,
    cw / 2,
    shortDept ? by + badgeH * 0.34 : ch / 2,
  );

  if (shortDept) {
    ctx.fillStyle = '#7dd3fc';
    ctx.font = `700 ${Math.max(11, Math.round(badgeH * 0.23))}px "Be Vietnam Pro", sans-serif`;
    ctx.fillText(shortDept.toUpperCase(), cw / 2, by + badgeH * 0.72);
  }

  return configureColorTexture(canvas, anisotropy);
}

/**
 * Clean architectural valley terrain texture replacing satellite drape with crisp urban park grain.
 */
export function createArchitecturalTerrainTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#cddcc6';
  ctx.fillRect(0, 0, 512, 512);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const x = Math.floor(rand() * 512);
    const y = Math.floor(rand() * 512);
    const sz = 2 + Math.floor(rand() * 4);
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255, 255, 255, 0.11)' : 'rgba(71, 114, 78, 0.08)';
    ctx.fillRect(x, y, sz, sz);
  }

  // Subtle architectural survey grid lines
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.07)';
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
 * Lush manicured hospital garden lawn texture with organic grass blade variation.
 */
export function createLushGrassTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#74b868';
  ctx.fillRect(0, 0, 256, 256);

  let seed = 8899;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 3000; i++) {
    const x = Math.floor(rand() * 256);
    const y = Math.floor(rand() * 256);
    ctx.fillStyle =
      rand() > 0.48 ? 'rgba(134, 239, 172, 0.16)' : 'rgba(22, 101, 52, 0.15)';
    ctx.fillRect(x, y, 2, 3);
  }

  const tex = configureColorTexture(canvas, anisotropy, true);
  tex.repeat.set(6, 6);
  return tex;
}


