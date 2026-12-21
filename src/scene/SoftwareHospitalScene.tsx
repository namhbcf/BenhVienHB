/**
 * Automatic software 3D fallback.
 *
 * A large share of hospital/office machines, Remote Desktop sessions and
 * sandboxed browsers cannot create a WebGL context at all (Chrome reports
 * "GL_VENDOR = Disabled"). Instead of asking the visitor to change browser
 * settings, the app silently swaps the WebGL scene for this Canvas-2D
 * isometric projector: the same 33 blocks, gates, route ribbon and selection
 * behaviour, rendered in 3D perspective without any GPU requirement.
 */

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  CAMERA_PRESETS,
  HOSPITAL_BLOCKS,
  HOSPITAL_GATES,
  type GateId,
  type HospitalBlock,
} from '../data/hospitalData';
import { localToLatLng } from '../utils/geoProjection';
import type { CombinedEntranceRoute } from '../utils/campusRouting';
import type {
  CameraSyncInfo,
  HospitalScene3DHandle,
  LightingMode3D,
} from './HospitalScene3D';

interface SoftwareSceneProps {
  selectedBlockId: string | null;
  onSelectBlock: (blockId: string | null) => void;
  activeRoute: CombinedEntranceRoute | null;
  showGreenery: boolean;
  lightingMode: LightingMode3D;
  driveAlongRoute: boolean;
  onDriveFinished?: () => void;
  onCameraChange?: (info: CameraSyncInfo) => void;
  pickingOrigin?: boolean;
  onPickLatLng?: (lat: number, lng: number) => void;
}

interface Palette {
  sky: string;
  ground: string;
  groundEdge: string;
  road: string;
  roadEdge: string;
  top: string;
  sideA: string;
  sideB: string;
  outline: string;
  label: string;
  tree: string;
  treeDark: string;
  selection: string;
  route: string;
  routeGlow: string;
  gate: string;
  gateText: string;
}

const PALETTES: Record<LightingMode3D, Palette> = {
  day: {
    sky: '#cfe4fa',
    ground: '#dfe8f0',
    groundEdge: '#c3d2df',
    road: '#b9c6d3',
    roadEdge: '#a8b7c6',
    top: '#fbfdff',
    sideA: '#cbd9e8',
    sideB: '#aebdc9',
    outline: '#7f93a8',
    label: '#0f172a',
    tree: '#5fa564',
    treeDark: '#3d7a44',
    selection: '#dc2626',
    route: '#1a73e8',
    routeGlow: 'rgba(26,115,232,0.35)',
    gate: '#0f172a',
    gateText: '#ffffff',
  },
  golden: {
    sky: '#f6d7b0',
    ground: '#efe0cd',
    groundEdge: '#dbc7ad',
    road: '#c9b7a2',
    roadEdge: '#b6a189',
    top: '#fffaf1',
    sideA: '#e6ceac',
    sideB: '#c8a97f',
    outline: '#8d7355',
    label: '#3f2a17',
    tree: '#7d9a55',
    treeDark: '#556c37',
    selection: '#dc2626',
    route: '#1a73e8',
    routeGlow: 'rgba(26,115,232,0.35)',
    gate: '#3f2a17',
    gateText: '#ffffff',
  },
  night: {
    sky: '#0b1220',
    ground: '#131c2b',
    groundEdge: '#0d1522',
    road: '#1c2635',
    roadEdge: '#141d29',
    top: '#33455e',
    sideA: '#1a2534',
    sideB: '#121a25',
    outline: '#4a5f7a',
    label: '#e2e8f0',
    tree: '#1f3d2a',
    treeDark: '#132619',
    selection: '#f87171',
    route: '#38bdf8',
    routeGlow: 'rgba(56,189,248,0.45)',
    gate: '#e2e8f0',
    gateText: '#0b1220',
  },
};

const DEG = Math.PI / 180;
const MIN_ZOOM = 1.6;
const MAX_ZOOM = 16;

interface CameraState {
  yawDeg: number;
  pitchDeg: number;
  zoom: number;
  targetX: number;
  targetZ: number;
}

const DEFAULT_CAMERA: CameraState = { yawDeg: 30, pitchDeg: 40, zoom: 3.1, targetX: 6, targetZ: 6 };

/** Campus extents in local metres (blocks + perimeter trees). */
const CAMPUS_X_EXTENT = 230;
/** Screen height covered by the campus = depth * sin(pitch) + building height * cos(pitch). */
const CAMPUS_V_EXTENT = 175;

/**
 * Fit the whole 33-block campus into the viewport. The projected campus spans
 * roughly 220 m along the local X axis and 210 m along Z; the constant converts
 * those metres into a comfortable screen margin.
 */
function fitZoom(width: number, height: number): number {
  const byWidth = (width * 0.92) / CAMPUS_X_EXTENT;
  const byHeight = (height * 0.8) / CAMPUS_V_EXTENT;
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.min(byWidth, byHeight)));
}

interface ProjectedPoint {
  sx: number;
  sy: number;
  depth: number;
}

interface Face {
  points: ProjectedPoint[];
  fill: string;
  stroke: string;
  depth: number;
  highlight?: boolean;
}

export const SoftwareHospitalScene = forwardRef<HospitalScene3DHandle, SoftwareSceneProps>(
  function SoftwareHospitalScene(
    {
      selectedBlockId,
      onSelectBlock,
      activeRoute,
      showGreenery,
      lightingMode,
      driveAlongRoute,
      onDriveFinished,
      onCameraChange,
      pickingOrigin = false,
      onPickLatLng,
    },
    ref,
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const cameraRef = useRef<CameraState>({ ...DEFAULT_CAMERA });
    const [size, setSize] = useState({ width: 1200, height: 800 });
    const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number; moved: boolean } | null>(null);
    const cinemaRef = useRef<{ active: boolean; started: number; duration: number }>({
      active: false,
      started: 0,
      duration: 12000,
    });
    const frameRef = useRef(0);
    const driveProgressRef = useRef(0);
    const driveRef = useRef(driveAlongRoute);
    driveRef.current = driveAlongRoute;
    const onDriveFinishedRef = useRef(onDriveFinished);
    onDriveFinishedRef.current = onDriveFinished;
    const onCameraChangeRef = useRef(onCameraChange);
    onCameraChangeRef.current = onCameraChange;
    const pickingRef = useRef(pickingOrigin);
    pickingRef.current = pickingOrigin;
    const onPickRef = useRef(onPickLatLng);
    onPickRef.current = onPickLatLng;

    // ----- projection helpers (depend on current camera) -----
    const project = useCallback(
      (x: number, y: number, z: number, cam: CameraState, width: number, height: number): ProjectedPoint => {
        const yaw = cam.yawDeg * DEG;
        const pitch = cam.pitchDeg * DEG;
        const cy = Math.cos(yaw);
        const sy = Math.sin(yaw);
        const cp = Math.cos(pitch);
        const sp = Math.sin(pitch);
        const dx = x - cam.targetX;
        const dz = z - cam.targetZ;
        const xr = dx * cy - dz * sy;
        const zr = dx * sy + dz * cy;
        return {
          sx: width / 2 + xr * cam.zoom,
          // Slight downward bias keeps tall blocks from touching the top HUD.
          sy: height * 0.56 + (zr * sp - y * cp) * cam.zoom,
          depth: -y * sp - zr * cp,
        };
      },
      [],
    );

    /** Screen point -> ground plane (y = 0) in local metres. */
    const unproject = useCallback(
      (sx: number, sy: number, cam: CameraState, width: number, height: number) => {
        const yaw = cam.yawDeg * DEG;
        const pitch = cam.pitchDeg * DEG;
        const cp = Math.cos(pitch);
        const sp = Math.sin(pitch);
        const xr = (sx - width / 2) / cam.zoom;
        const zr = (sy - height * 0.56) / (cam.zoom * Math.max(0.08, sp));
        const cy = Math.cos(yaw);
        const sy2 = Math.sin(yaw);
        const dx = xr * cy + zr * sy2;
        const dz = -xr * sy2 + zr * cy;
        return { x: cam.targetX + dx, z: cam.targetZ + dz };
      },
      [],
    );

    // ----- draw -----
    const draw = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cam = cameraRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = size.width;
      const height = size.height;
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const palette = PALETTES[lightingMode];
      // Soft sky gradient so the scene reads as 3D even without a GPU.
      const skyGradient = ctx.createLinearGradient(0, 0, 0, height);
      skyGradient.addColorStop(0, palette.sky);
      skyGradient.addColorStop(1, palette.groundEdge);
      ctx.fillStyle = skyGradient;
      ctx.fillRect(0, 0, width, height);

      // ---- ground plane ----
      const groundSize = 620;
      const g = [
        project(-groundSize, 0, -groundSize, cam, width, height),
        project(groundSize, 0, -groundSize, cam, width, height),
        project(groundSize, 0, groundSize, cam, width, height),
        project(-groundSize, 0, groundSize, cam, width, height),
      ];
      ctx.beginPath();
      ctx.moveTo(g[0].sx, g[0].sy);
      for (let i = 1; i < 4; i++) ctx.lineTo(g[i].sx, g[i].sy);
      ctx.closePath();
      ctx.fillStyle = palette.ground;
      ctx.fill();

      // ---- campus entrance road (Cù Chính Lan) ----
      const road = [
        project(-430, 0.1, 124, cam, width, height),
        project(320, 0.1, 124, cam, width, height),
        project(320, 0.1, 138, cam, width, height),
        project(-430, 0.1, 138, cam, width, height),
      ];
      ctx.beginPath();
      ctx.moveTo(road[0].sx, road[0].sy);
      for (let i = 1; i < road.length; i++) ctx.lineTo(road[i].sx, road[i].sy);
      ctx.closePath();
      ctx.fillStyle = palette.road;
      ctx.fill();
      ctx.strokeStyle = palette.roadEdge;
      ctx.lineWidth = 1;
      ctx.stroke();

      // ---- trees (row along Đường Cù Chính Lan + perimeter belt) ----
      const treePositions: Array<[number, number]> = [];
      for (let x = -96; x <= 106; x += 13) treePositions.push([x, 113]);
      for (let z = -98; z <= 92; z += 16) {
        treePositions.push([-106, z]);
        treePositions.push([114, z]);
      }

      const faces: Face[] = [];

      // ground shadows / tree bases get their own painter groups
      if (showGreenery) {
        for (const [tx, tz] of treePositions) {
          const base = project(tx, 0.2, tz, cam, width, height);
          const top = project(tx, 9, tz, cam, width, height);
          // Scale with zoom but stay legible at the fully zoomed-out fit.
          const r = Math.max(1.6, Math.min(5.2, cam.zoom * 0.42));
          faces.push({
            points: [
              { sx: base.sx - r * 0.85, sy: top.sy + r * 0.55, depth: base.depth },
              { sx: base.sx + r * 0.85, sy: top.sy + r * 0.55, depth: base.depth },
              { sx: base.sx + r * 0.55, sy: top.sy - r * 0.75, depth: base.depth },
              { sx: base.sx - r * 0.55, sy: top.sy - r * 0.75, depth: base.depth },
            ],
            fill: palette.tree,
            stroke: palette.treeDark,
            depth: base.depth - 0.5,
          });
        }
      }

      // ---- block prisms ----
      const blockTopPolys = new Map<string, ProjectedPoint[]>();

      for (const block of HOSPITAL_BLOCKS) {
        const hw = block.w / 2;
        const hd = block.d / 2;
        const floorH = block.floors >= 2 ? 4.35 : block.roofType === 'shed' ? 3.2 : 3.9;
        const topY = block.floors * floorH;
        const cx = block.x;
        const cz = block.z;

        const corner = (sx: number, sz: number, y: number) =>
          project(cx + sx * hw, y, cz + sz * hd, cam, width, height);

        const top = [corner(-1, -1, topY), corner(1, -1, topY), corner(1, 1, topY), corner(-1, 1, topY)];
        blockTopPolys.set(block.id, top);

        const bottom = [
          corner(-1, -1, 0.2),
          corner(1, -1, 0.2),
          corner(1, 1, 0.2),
          corner(-1, 1, 0.2),
        ];
        const selected = selectedBlockId === block.id;

        // Side faces (west, east, north, south) — only the ones facing the camera are visible.
        const sides: Array<{ pts: ProjectedPoint[]; shade: string }> = [
          { pts: [bottom[0], bottom[1], top[1], top[0]], shade: palette.sideB },
          { pts: [bottom[1], bottom[2], top[2], top[1]], shade: palette.sideA },
          { pts: [bottom[2], bottom[3], top[3], top[2]], shade: palette.sideB },
          { pts: [bottom[3], bottom[0], top[0], top[3]], shade: palette.sideA },
        ];

        for (const side of sides) {
          // Back-face culling via signed area (screen-space winding).
          const area =
            (side.pts[1].sx - side.pts[0].sx) * (side.pts[3].sy - side.pts[0].sy) -
            (side.pts[3].sx - side.pts[0].sx) * (side.pts[1].sy - side.pts[0].sy);
          if (area <= 0) continue;
          const depth = side.pts.reduce((acc, p) => acc + p.depth, 0) / 4;
          faces.push({
            points: side.pts,
            fill: side.shade,
            stroke: palette.outline,
            depth,
            highlight: selected,
          });
        }

        const topDepth = top.reduce((acc, p) => acc + p.depth, 0) / 4;
        faces.push({
          points: top,
          fill: selected ? (lightingMode === 'night' ? '#7f1d1d' : '#fde8e8') : palette.top,
          stroke: selected ? palette.selection : palette.outline,
          depth: topDepth,
          highlight: selected,
        });
      }

      // ---- route ribbon ----
      const routePath = activeRoute?.local3DPath ?? [];
      const routePoints = routePath.map((p) => project(p.x, 0.7, p.z, cam, width, height));

      // painter's algorithm: farthest first
      faces.sort((a, b) => b.depth - a.depth);

      const isTree = (f: Face) => f.fill === palette.tree;
      const treeFaces = faces.filter(isTree);
      const prismFaces = faces.filter((f) => !isTree(f));

      for (const face of treeFaces) {
        ctx.beginPath();
        ctx.moveTo(face.points[0].sx, face.points[0].sy);
        for (let i = 1; i < face.points.length; i++) ctx.lineTo(face.points[i].sx, face.points[i].sy);
        ctx.closePath();
        ctx.fillStyle = face.fill;
        ctx.fill();
        ctx.strokeStyle = face.stroke;
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }

      for (const face of prismFaces) {
        ctx.beginPath();
        ctx.moveTo(face.points[0].sx, face.points[0].sy);
        for (let i = 1; i < face.points.length; i++) ctx.lineTo(face.points[i].sx, face.points[i].sy);
        ctx.closePath();
        ctx.fillStyle = face.fill;
        ctx.fill();
        ctx.strokeStyle = face.stroke;
        ctx.lineWidth = face.highlight ? 2 : 0.8;
        ctx.stroke();
      }

      // ---- route (drawn above the ground, below labels) ----
      if (routePoints.length >= 2) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(routePoints[0].sx, routePoints[0].sy);
        for (let i = 1; i < routePoints.length; i++) ctx.lineTo(routePoints[i].sx, routePoints[i].sy);
        ctx.strokeStyle = palette.routeGlow;
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.strokeStyle = palette.route;
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      // ---- gates ----
      for (const gate of Object.values(HOSPITAL_GATES)) {
        const p = project(gate.x, 2, gate.z, cam, width, height);
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, 7, 0, Math.PI * 2);
        ctx.fillStyle = palette.gate;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = palette.gateText;
        ctx.font = '700 8px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(gate.code.replace('CỔNG ', 'C'), p.sx, p.sy + 0.5);
      }

      // ---- block code labels ----
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const block of HOSPITAL_BLOCKS) {
        const poly = blockTopPolys.get(block.id);
        if (!poly) continue;
        const mid = poly.reduce((acc, p) => ({ sx: acc.sx + p.sx / 4, sy: acc.sy + p.sy / 4 }), {
          sx: 0,
          sy: 0,
        });
        const area = poly.reduce((acc, p, i) => {
          const next = poly[(i + 1) % poly.length];
          return acc + (p.sx * next.sy - next.sx * p.sy);
        }, 0) / 2;
        if (Math.abs(area) < 220) continue;
        const fontSize = Math.max(8, Math.min(13, cam.zoom * 2.1));
        ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
        const text = block.code;
        const metrics = ctx.measureText(text);
        const padX = 3;
        const padY = 2;
        ctx.fillStyle = lightingMode === 'night' ? 'rgba(11,18,32,0.82)' : 'rgba(255,255,255,0.88)';
        ctx.fillRect(
          mid.sx - metrics.width / 2 - padX,
          mid.sy - fontSize / 2 - padY,
          metrics.width + padX * 2,
          fontSize + padY * 2,
        );
        ctx.fillStyle = palette.label;
        ctx.fillText(text, mid.sx, mid.sy + 0.5);
      }
    }, [activeRoute, lightingMode, project, selectedBlockId, showGreenery, size.height, size.width]);

    // ----- resize handling -----
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;
      let firstFit = true;
      const update = () => {
        const width = container.clientWidth || window.innerWidth;
        const height = container.clientHeight || window.innerHeight;
        if (firstFit) {
          cameraRef.current.zoom = fitZoom(width, height);
          firstFit = false;
        }
        setSize({ width, height });
      };
      update();
      const observer = new ResizeObserver(update);
      observer.observe(container);
      return () => observer.disconnect();
    }, []);

    // ----- render on demand -----
    useEffect(() => {
      draw();
    }, [draw]);

    // ----- drive-along animation -----
    useEffect(() => {
      if (!driveAlongRoute) {
        driveProgressRef.current = 0;
        return;
      }
      let raf = 0;
      let last = performance.now();
      const step = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        driveProgressRef.current = Math.min(1, driveProgressRef.current + dt * 0.12);
        draw();
        if (driveProgressRef.current >= 1) {
          onDriveFinishedRef.current?.();
          return;
        }
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      return () => cancelAnimationFrame(raf);
    }, [driveAlongRoute, draw]);

    // ----- cinema flyover -----
    useEffect(() => {
      let raf = 0;
      const tick = () => {
        const cinema = cinemaRef.current;
        if (!cinema.active) return;
        const elapsed = performance.now() - cinema.started;
        cameraRef.current.yawDeg = (cameraRef.current.yawDeg + 0.35) % 360;
        draw();
        if (elapsed > cinema.duration) {
          cinema.active = false;
          return;
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    }, [draw]);

    // ----- interaction -----
    const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
      const cam = cameraRef.current;
      dragRef.current = {
        x: event.clientX,
        y: event.clientY,
        yaw: cam.yawDeg,
        pitch: cam.pitchDeg,
        moved: false,
      };
      (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    };

    const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      cameraRef.current.yawDeg = drag.yaw + dx * 0.4;
      cameraRef.current.pitchDeg = Math.max(12, Math.min(72, drag.pitch + dy * 0.25));
      draw();
    };

    const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
      const drag = dragRef.current;
      dragRef.current = null;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const sx = event.clientX - rect.left;
      const sy = event.clientY - rect.top;
      const cam = cameraRef.current;

      if (pickingRef.current) {
        const ground = unproject(sx, sy, cam, size.width, size.height);
        const { lat, lng } = localToLatLng(ground.x, ground.z);
        onPickRef.current?.(lat, lng);
        return;
      }

      if (drag?.moved) {
        const target = localToLatLng(cam.targetX, cam.targetZ);
        onCameraChangeRef.current?.({
          lat: target.lat,
          lng: target.lng,
          bearingDeg: cam.yawDeg,
          distance: 320 / cam.zoom,
        });
        return;
      }

      // Hit-test: per-block screen-space polygon test, nearest first.
      const candidates: Array<{ id: string; depth: number }> = [];
      for (const block of HOSPITAL_BLOCKS) {
        const hw = block.w / 2;
        const hd = block.d / 2;
        const floorH = block.floors >= 2 ? 4.35 : block.roofType === 'shed' ? 3.2 : 3.9;
        const topY = block.floors * floorH;
        const poly = [
          project(block.x - hw, topY, block.z - hd, cam, size.width, size.height),
          project(block.x + hw, topY, block.z - hd, cam, size.width, size.height),
          project(block.x + hw, topY, block.z + hd, cam, size.width, size.height),
          project(block.x - hw, topY, block.z + hd, cam, size.width, size.height),
        ];
        let inside = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
          const xi = poly[i].sx;
          const yi = poly[i].sy;
          const xj = poly[j].sx;
          const yj = poly[j].sy;
          if (yi > sy !== yj > sy && sx < ((xj - xi) * (sy - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) {
          candidates.push({ id: block.id, depth: poly.reduce((a, p) => a + p.depth, 0) / 4 });
        }
      }
      candidates.sort((a, b) => a.depth - b.depth);
      onSelectBlock(candidates[0]?.id ?? null);
    };

    const handleWheel = (event: React.WheelEvent<HTMLCanvasElement>) => {
      event.preventDefault();
      const cam = cameraRef.current;
      cam.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, cam.zoom * (event.deltaY > 0 ? 0.9 : 1.1)));
      draw();
    };

    // ----- imperative handle (same contract as the WebGL scene) -----
    useImperativeHandle(
      ref,
      (): HospitalScene3DHandle => ({
        flyToPreset: (presetId: string) => {
          const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
          const cam = cameraRef.current;
          if (preset) {
            const [px, py, pz] = preset.position;
            const [tx, ty, tz] = preset.target;
            cam.targetX = tx;
            cam.targetZ = tz;
            const horizontal = Math.hypot(px - tx, pz - tz) || 60;
            cam.pitchDeg = Math.max(14, Math.min(68, (Math.atan2(Math.max(1, py - ty), horizontal) / DEG)));
            cam.yawDeg = (Math.atan2(px - tx, pz - tz) / DEG + 180) % 360;
            cam.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, 260 / Math.max(40, Math.hypot(horizontal, py - ty))));
          } else {
            cam.yawDeg = DEFAULT_CAMERA.yawDeg;
            cam.pitchDeg = DEFAULT_CAMERA.pitchDeg;
            cam.zoom = DEFAULT_CAMERA.zoom;
            cam.targetX = DEFAULT_CAMERA.targetX;
            cam.targetZ = DEFAULT_CAMERA.targetZ;
          }
          draw();
        },
        focusBlock: (blockId: string) => {
          const block = HOSPITAL_BLOCKS.find((b: HospitalBlock) => b.id === blockId);
          const cam = cameraRef.current;
          if (!block) return;
          cam.targetX = block.x;
          cam.targetZ = block.z;
          cam.zoom = Math.max(cam.zoom, 8.5);
          draw();
        },
        zoomIn: () => {
          const cam = cameraRef.current;
          cam.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, cam.zoom * 1.32));
          draw();
        },
        zoomOut: () => {
          const cam = cameraRef.current;
          cam.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, cam.zoom / 1.32));
          draw();
        },
        resetNorth: () => {
          cameraRef.current.yawDeg = DEFAULT_CAMERA.yawDeg;
          draw();
        },
        syncToLatLng: (lat: number, lng: number) => {
          // Reverse-project through the same constants used by localToLatLng.
          const cam = cameraRef.current;
          const target = localToLatLng(cam.targetX, cam.targetZ);
          const scale = 111319.488 * Math.cos((20.82584 * Math.PI) / 180);
          const northMeters = (lat - target.lat) * 111132.954;
          const eastMeters = (lng - target.lng) * scale;
          cam.targetX += eastMeters * 0.6 + northMeters * 0.45;
          cam.targetZ += northMeters * 0.6 - eastMeters * 0.45;
          draw();
        },
        captureScreenshot: () => canvasRef.current?.toDataURL('image/png') ?? null,
        getCanvasElement: () => canvasRef.current,
        startCinemaFlyover: (durationMs = 12000) => {
          cinemaRef.current = { active: true, started: performance.now(), duration: durationMs };
        },
        stopCinemaFlyover: () => {
          cinemaRef.current.active = false;
        },
      }),
      [draw],
    );

    useEffect(() => {
      frameRef.current += 1;
      draw();
    }, [draw]);

    return (
      <div
        ref={containerRef}
        className={`relative h-full w-full ${pickingOrigin ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
        data-testid="hospital-soft-3d-viewport"
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full touch-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            dragRef.current = null;
          }}
          onWheel={handleWheel}
          aria-label="Mô hình 3D khuôn viên Bệnh viện Đa khoa Hòa Bình — kéo để xoay, cuộn để phóng to, nhấp vào khối nhà để xem thông tin"
          role="img"
        />
        <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-slate-900/70 px-2.5 py-1 text-[10px] font-semibold text-white">
          Chế độ tương thích · tự động
        </span>
        {pickingOrigin && (
          <div
            role="status"
            className="pointer-events-none absolute left-1/2 top-4 z-20 -translate-x-1/2 rounded-full bg-slate-900/90 px-4 py-2 text-xs font-semibold text-white shadow-lg"
          >
            Nhấp vào mô hình 3D để chọn điểm xuất phát
          </div>
        )}
      </div>
    );
  },
);
