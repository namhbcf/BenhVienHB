import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import {
  CAMERA_PRESETS,
  HOSPITAL_BLOCKS,
  HOSPITAL_GATES,
  SKYBRIDGES,
  type HospitalBlock,
} from '../data/hospitalData';
import {
  REAL_SURROUNDING_BUILDINGS,
  REAL_SURROUNDING_ROADS,
} from '../data/realOsmContext';
import {
  latLngToLocal,
  localToLatLng,
} from '../utils/geoProjection';
import { INTERNAL_EDGES, ROAD_NODES } from '../utils/campusRouting';
import type { CombinedEntranceRoute } from '../utils/campusRouting';
import {
  createArchitecturalTerrainTexture,
  createAsphaltTexture,
  createCanopySignTexture,
  createContactShadowTexture,
  createDirectionSignTexture,
  createEmergencySignTexture,
  createFacadeHeaderSignTexture,
  createGateArchTexture,
  createHospitalBumpTexture,
  createHospitalEmissiveWindowTexture,
  createHospitalFacadeTexture,
  createHospitalHeroBannerTexture,
  createLushGrassTexture,
  createOpenRoofInteriorTexture,
  createParkingSignTexture,
  createRoadMarkingTexture,
  createRouteChevronTexture,
  createSkyDomeTexture,
  createStarPlazaTexture,
  createVerticalEdgeSignTexture,
} from './textures';

export interface HospitalScene3DHandle {
  flyToPreset: (presetId: string) => void;
  focusBlock: (blockId: string) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetNorth: () => void;
  syncToLatLng: (lat: number, lng: number) => void;
  captureScreenshot: () => string | null;
  getCanvasElement: () => HTMLCanvasElement | null;
  startCinemaFlyover: (durationMs?: number) => void;
  stopCinemaFlyover: () => void;
}

export type LightingMode3D = 'day' | 'golden' | 'night';

export interface CameraSyncInfo {
  lat: number;
  lng: number;
  bearingDeg: number;
  distance: number;
}

interface HospitalScene3DProps {
  selectedBlockId: string | null;
  onSelectBlock: (blockId: string | null) => void;
  activeRoute: CombinedEntranceRoute | null;
  showGreenery: boolean;
  lightingMode: LightingMode3D;
  driveAlongRoute: boolean;
  onDriveFinished?: () => void;
  onCameraChange?: (info: CameraSyncInfo) => void;
  /** When true, a click on the terrain sets the trip origin instead of selecting a block */
  pickingOrigin?: boolean;
  /** Receives WGS84 coordinates of the clicked terrain point */
  onPickLatLng?: (lat: number, lng: number) => void;
  /** Increment to re-attempt WebGL initialisation (e.g. after the visitor enabled hardware acceleration) */
  webglRetryKey?: number;
  /** Called with true when WebGL cannot be initialised, false once a renderer is created */
  onWebglStatusChange?: (blocked: boolean) => void;
  /** Called when the browser revokes an existing WebGL context (GPU reset / driver sleep) */
  onWebglContextLost?: () => void;
  /** Called when the browser restores a previously lost WebGL context */
  onWebglContextRestored?: () => void;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _scratchVec = new THREE.Vector3();
const _scratchNext = new THREE.Vector3();
const _scratchDir = new THREE.Vector3();
const _dummyObj = new THREE.Object3D();
const _tempColor = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Try progressively more tolerant WebGL configurations before giving up.
 *
 * We must never rely on the visitor having hardware acceleration enabled: a lot
 * of hospital/office machines, remote desktop sessions and sandboxed browsers
 * only expose the software rasteriser. Returning true here means "a context could
 * be created", including the SwiftShader fallback path.
 */
function hasWebGLSupport(): boolean {
  const attempts: Array<[string, WebGLContextAttributes]> = [
    ['webgl2', { failIfMajorPerformanceCaveat: false, antialias: false, powerPreference: 'default' }],
    ['webgl', { failIfMajorPerformanceCaveat: false, antialias: false, powerPreference: 'default' }],
    ['experimental-webgl', { failIfMajorPerformanceCaveat: false }],
    ['webgl2', { failIfMajorPerformanceCaveat: false, powerPreference: 'high-performance' }],
    ['webgl', { failIfMajorPerformanceCaveat: false, powerPreference: 'high-performance' }],
    ['webgl2', {}],
    ['webgl', {}],
  ];
  for (const [kind, attrs] of attempts) {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext(kind, attrs) as WebGLRenderingContext | WebGL2RenderingContext | null;
      if (gl) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return true;
      }
    } catch {
      // try the next context type
    }
  }
  return false;
}

/**
 * Build the renderer, retrying every configuration Chromium may accept before
 * reporting the failure. `preserveDrawingBuffer` is enabled so the screenshot /
 * video export features can always read back the frame.
 */
function createRenderer(isSoftwareGl: boolean): THREE.WebGLRenderer | null {
  const configs: THREE.WebGLRendererParameters[] = [
    {
      antialias: !isSoftwareGl,
      powerPreference: isSoftwareGl ? 'default' : 'high-performance',
      preserveDrawingBuffer: true,
      failIfMajorPerformanceCaveat: false,
    },
    {
      antialias: false,
      powerPreference: 'default',
      preserveDrawingBuffer: true,
      failIfMajorPerformanceCaveat: false,
    },
    {
      antialias: false,
      alpha: false,
      stencil: false,
      depth: true,
      powerPreference: 'low-power',
      preserveDrawingBuffer: true,
      failIfMajorPerformanceCaveat: false,
    },
  ];

  for (const config of configs) {
    try {
      const renderer = new THREE.WebGLRenderer(config);
      if (renderer.getContext()) return renderer;
      renderer.dispose();
    } catch {
      // try the next configuration
    }
  }
  return null;
}

/**
 * Build a composite multi-part 3D hospital ambulance / guide vehicle.
 */
function createAmbulanceMesh(): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.1 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.1 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.5 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const lightBlueMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const lightRedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xf87171,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  // Main rear box & cab (front faces +Z in local vehicle coords)
  const rearBox = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.0, 4.1), bodyMat);
  rearBox.position.set(0, 1.45, -0.7);
  group.add(rearBox);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.5, 1.8), bodyMat);
  cab.position.set(0, 1.2, 2.0);
  group.add(cab);

  // Windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.72, 0.15), glassMat);
  windshield.position.set(0, 1.55, 2.86);
  group.add(windshield);

  // Red emergency belt stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.36, 5.7), stripeMat);
  stripe.position.set(0, 1.05, 0.1);
  group.add(stripe);

  // Roof lightbar (blue & red)
  const barL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.24, 0.35), lightBlueMat);
  barL.position.set(-0.36, 2.55, 1.0);
  group.add(barL);
  const barR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.24, 0.35), lightRedMat);
  barR.position.set(0.36, 2.55, 1.0);
  group.add(barR);

  // 4 Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.35, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelCoords: [number, number][] = [
    [-1.18, 1.85],
    [1.18, 1.85],
    [-1.18, -1.65],
    [1.18, -1.65],
  ];
  for (const [wx, wz] of wheelCoords) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.42, wz);
    group.add(w);
  }

  // Contact shadow disc underneath vehicle
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(2.9, 20),
    new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.06;
  group.add(shadowDisc);

  return group;
}

function createPalmTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x82654a, roughness: 0.9 });
  const crownShaftMat = new THREE.MeshStandardMaterial({ color: 0x2f7d3a, roughness: 0.65 });
  const frondUpperMat = new THREE.MeshStandardMaterial({
    color: 0x229944,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  const frondLowerMat = new THREE.MeshStandardMaterial({
    color: 0x166534,
    roughness: 0.74,
    side: THREE.DoubleSide,
  });

  // Ringed royal palm trunk + emerald crownshaft
  const lowerTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 4.4, 8), trunkMat);
  lowerTrunk.position.y = 2.2;
  g.add(lowerTrunk);

  const crownShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 1.35, 8), crownShaftMat);
  crownShaft.position.y = 5.05;
  g.add(crownShaft);

  // Two lush tiers of arching multi-segment palm fronds (12 fronds total!)
  const frondBaseGeo = new THREE.ConeGeometry(0.46, 2.3, 4);
  frondBaseGeo.scale(1.3, 1, 0.35);
  frondBaseGeo.translate(0, 1.15, 0);

  const frondTipGeo = new THREE.ConeGeometry(0.32, 1.7, 4);
  frondTipGeo.scale(1.25, 1, 0.28);
  frondTipGeo.translate(0, 0.85, 0);

  for (let tier = 0; tier < 2; tier++) {
    const count = 6;
    const mat = tier === 0 ? frondLowerMat : frondUpperMat;
    const tilt = tier === 0 ? 1.24 : 0.78;
    const tipDrop = tier === 0 ? 0.55 : 0.48;
    const yBase = tier === 0 ? 5.55 : 5.75;
    for (let i = 0; i < count; i++) {
      const frondPivot = new THREE.Group();
      frondPivot.position.y = yBase;
      frondPivot.rotation.y = (i * Math.PI * 2) / count + tier * (Math.PI / count);

      const seg1 = new THREE.Mesh(frondBaseGeo, mat);
      seg1.rotation.z = tilt;
      frondPivot.add(seg1);

      const seg2 = new THREE.Mesh(frondTipGeo, mat);
      seg2.position.set(-Math.sin(tilt) * 2.1, Math.cos(tilt) * 2.1, 0);
      seg2.rotation.z = tilt + tipDrop;
      frondPivot.add(seg2);

      g.add(frondPivot);
    }
  }

  g.scale.setScalar(scale);
  return g;
}

/**
 * Create a flat ribbon mesh along a polyline at elevation y so the map-projected entrance route
 * stays sharp, readable, and never clips through asphalt.
 */
function createPathRibbonGeometry(
  points: { x: number; z: number }[],
  width: number,
  y: number,
): { geometry: THREE.BufferGeometry; totalLength: number } {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const halfW = width / 2;

  let accumDist = 0;
  for (let i = 0; i < points.length; i++) {
    const curr = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];

    if (i > 0) {
      accumDist += Math.hypot(curr.x - prev.x, curr.z - prev.z);
    }

    // Compute clean mitered perpendicular so rounded corners never pinch
    let px = 0;
    let pz = 0;
    if (i === 0 || i === points.length - 1) {
      let dx = next.x - prev.x;
      let dz = next.z - prev.z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      px = -dz;
      pz = dx;
    } else {
      let d1x = curr.x - prev.x;
      let d1z = curr.z - prev.z;
      const l1 = Math.hypot(d1x, d1z) || 1;
      d1x /= l1;
      d1z /= l1;

      let d2x = next.x - curr.x;
      let d2z = next.z - curr.z;
      const l2 = Math.hypot(d2x, d2z) || 1;
      d2x /= l2;
      d2z /= l2;

      const n1x = -d1z;
      const n1z = d1x;
      const n2x = -d2z;
      const n2z = d2x;

      let mx = n1x + n2x;
      let mz = n1z + n2z;
      const mLen = Math.hypot(mx, mz);
      if (mLen < 0.001) {
        px = n1x;
        pz = n1z;
      } else {
        mx /= mLen;
        mz /= mLen;
        const dot = Math.max(0.65, mx * n1x + mz * n1z);
        px = mx / dot;
        pz = mz / dot;
      }
    }

    positions.push(curr.x - px * halfW, y, curr.z - pz * halfW);
    positions.push(curr.x + px * halfW, y, curr.z + pz * halfW);

    const u = accumDist / 13.5;
    uvs.push(u, 0);
    uvs.push(u, 1);

    if (i < points.length - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return { geometry, totalLength: accumDist };
}

/**
 * Google Maps-style polyline corner filleting (quadratic Bézier rounding):
 * Keeps straight roads razor-straight and turns corners cleanly without Catmull-Rom snake overshoot.
 */
function sampleSmoothPath(
  rawPoints: { x: number; z: number }[],
  cornerSubdivisions = 8,
  maxCornerRadius = 6.2,
): { x: number; z: number }[] {
  if (rawPoints.length < 2) return rawPoints;

  // 1. Deduplicate near-identical consecutive points
  const cleaned: { x: number; z: number }[] = [rawPoints[0]];
  for (let i = 1; i < rawPoints.length; i++) {
    const prev = cleaned[cleaned.length - 1];
    const p = rawPoints[i];
    if (Math.hypot(p.x - prev.x, p.z - prev.z) >= 0.75) {
      cleaned.push(p);
    }
  }
  if (cleaned.length < 3) return cleaned;

  // 2. Round every interior corner cleanly with a bounded quadratic Bézier fillet
  const out: { x: number; z: number }[] = [cleaned[0]];
  for (let i = 1; i < cleaned.length - 1; i++) {
    const a = cleaned[i - 1];
    const b = cleaned[i];
    const c = cleaned[i + 1];

    const v1x = a.x - b.x;
    const v1z = a.z - b.z;
    const len1 = Math.hypot(v1x, v1z);

    const v2x = c.x - b.x;
    const v2z = c.z - b.z;
    const len2 = Math.hypot(v2x, v2z);

    if (len1 < 0.8 || len2 < 0.8) {
      out.push(b);
      continue;
    }

    // Check colinearity: if straight (< 6 deg turn), no extra fillet needed
    const dot = (v1x * v2x + v1z * v2z) / (len1 * len2);
    if (dot < -0.994) {
      out.push(b);
      continue;
    }

    const radius = Math.min(maxCornerRadius, len1 * 0.42, len2 * 0.42);
    const p1 = { x: b.x + (v1x / len1) * radius, z: b.z + (v1z / len1) * radius };
    const p2 = { x: b.x + (v2x / len2) * radius, z: b.z + (v2z / len2) * radius };

    out.push(p1);
    for (let s = 1; s < cornerSubdivisions; s++) {
      const t = s / cornerSubdivisions;
      const inv = 1 - t;
      out.push({
        x: inv * inv * p1.x + 2 * inv * t * b.x + t * t * p2.x,
        z: inv * inv * p1.z + 2 * inv * t * b.z + t * t * p2.z,
      });
    }
    out.push(p2);
  }
  out.push(cleaned[cleaned.length - 1]);
  return out;
}

export const HospitalScene3D = forwardRef<HospitalScene3DHandle, HospitalScene3DProps>(
  function HospitalScene3D(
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
      webglRetryKey = 0,
      onWebglStatusChange,
      onWebglContextLost,
      onWebglContextRestored,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);

    // Keep live props accessible inside imperative Three.js loop without remounting WebGL
    const onSelectBlockRef = useRef(onSelectBlock);
    onSelectBlockRef.current = onSelectBlock;
    const onDriveFinishedRef = useRef(onDriveFinished);
    onDriveFinishedRef.current = onDriveFinished;
    const onCameraChangeRef = useRef(onCameraChange);
    onCameraChangeRef.current = onCameraChange;
    const driveAlongRouteRef = useRef(driveAlongRoute);
    driveAlongRouteRef.current = driveAlongRoute;
    const pickingOriginRef = useRef(pickingOrigin);
    pickingOriginRef.current = pickingOrigin;
    const onPickLatLngRef = useRef(onPickLatLng);
    onPickLatLngRef.current = onPickLatLng;
    const onWebglStatusChangeRef = useRef(onWebglStatusChange);
    onWebglStatusChangeRef.current = onWebglStatusChange;
    const onWebglContextLostRef = useRef(onWebglContextLost);
    onWebglContextLostRef.current = onWebglContextLost;
    const onWebglContextRestoredRef = useRef(onWebglContextRestored);
    onWebglContextRestoredRef.current = onWebglContextRestored;

    const controllerRef = useRef<{
      flyTo: (pos: [number, number, number], target: [number, number, number]) => void;
      zoomBy: (factor: number) => void;
      resetNorth: () => void;
      syncToLatLng: (lat: number, lng: number) => void;
      setSelectedBlock: (id: string | null) => void;
      setRoute: (route: CombinedEntranceRoute | null) => void;
      setGreenery: (visible: boolean) => void;
      setAtmosphere: (mode: LightingMode3D) => void;
      setDriveMode: (active: boolean) => void;
      capture: () => string | null;
      getCanvas: () => HTMLCanvasElement | null;
      startCinemaFlyover: (durationMs?: number) => void;
      stopCinemaFlyover: () => void;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      flyToPreset: (presetId: string) => {
        const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
        if (preset && controllerRef.current) {
          controllerRef.current.flyTo(preset.position, preset.target);
        }
      },
      focusBlock: (blockId: string) => {
        const b = HOSPITAL_BLOCKS.find((item) => item.id === blockId);
        if (b && controllerRef.current) {
          const fH = b.floors >= 2 ? 4.35 : b.roofType === 'shed' ? 3.2 : 3.9;
          const h = b.floors * fH;
          controllerRef.current.flyTo(
            [b.x - 32, Math.max(30, h + 28), b.z + 52],
            [b.x, h * 0.48, b.z],
          );
        }
      },
      zoomIn: () => controllerRef.current?.zoomBy(0.76),
      zoomOut: () => controllerRef.current?.zoomBy(1.32),
      resetNorth: () => controllerRef.current?.resetNorth(),
      syncToLatLng: (lat: number, lng: number) => controllerRef.current?.syncToLatLng(lat, lng),
      captureScreenshot: () => controllerRef.current?.capture() ?? null,
      getCanvasElement: () => controllerRef.current?.getCanvas() ?? null,
      startCinemaFlyover: (durationMs?: number) => controllerRef.current?.startCinemaFlyover(durationMs),
      stopCinemaFlyover: () => controllerRef.current?.stopCinemaFlyover(),
    }));

    // Mount Three.js scene ONCE
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      // Some environments (remote desktop, VDI, GPU-blocked Chromium, sandboxed
      // browser) cannot create a WebGL context at all. Report it to the parent,
      // which opens the "enable WebGL" popup, instead of crashing to a blank page.
      if (!hasWebGLSupport()) {
        onWebglStatusChangeRef.current?.(true);
        return;
      }

      const isSoftwareGl = detectSoftwareWebGL();
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xcfe4fa);
      scene.fog = new THREE.FogExp2(0xd6e9fa, 0.00105);

      const camera = new THREE.PerspectiveCamera(42, width / height, 1, 1800);
      const initialPreset = CAMERA_PRESETS[0];
      camera.position.set(...initialPreset.position);

      const renderer = createRenderer(isSoftwareGl);
      if (!renderer) {
        // Every WebGL configuration was refused (GPU blocklisted and the software
        // rasteriser disabled). Surface the real cause instead of a blank canvas.
        console.warn('[HospitalScene3D] Không tạo được WebGL context với mọi cấu hình.');
        onWebglStatusChangeRef.current?.(true);
        return;
      }
      onWebglStatusChangeRef.current?.(false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.appendChild(renderer.domElement);

      const maxAniso = isSoftwareGl
        ? 1
        : Math.min(8, renderer.capabilities.getMaxAnisotropy());

      // Studio PBR environment reflections
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmremGenerator.dispose();

      // Balanced warm key + cool hemisphere fill
      const hemiLight = new THREE.HemisphereLight(0xdfeaf0, 0x94a58a, 0.62);
      scene.add(hemiLight);

      const sunLight = new THREE.DirectionalLight(0xffefd2, 1.85);
      sunLight.position.set(-140, 210, 165);
      sunLight.castShadow = !isSoftwareGl;
      sunLight.shadow.mapSize.set(2048, 2048);
      sunLight.shadow.camera.near = 20;
      sunLight.shadow.camera.far = 620;
      sunLight.shadow.camera.left = -220;
      sunLight.shadow.camera.right = 220;
      sunLight.shadow.camera.top = 220;
      sunLight.shadow.camera.bottom = -220;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.03;
      scene.add(sunLight);

      const fillLight = new THREE.DirectionalLight(0xc7e0ff, 0.24);
      fillLight.position.set(160, 90, -140);
      scene.add(fillLight);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...initialPreset.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.maxPolarAngle = Math.PI / 2 - 0.04;
      controls.minDistance = 28;
      controls.maxDistance = 460;
      controls.update();

      // Disposable registry
      const texturesToDispose: THREE.Texture[] = [envTex];
      const geometriesToDispose: THREE.BufferGeometry[] = [];
      const materialsToDispose: THREE.Material[] = [];

      const trackTex = (t: THREE.Texture) => {
        texturesToDispose.push(t);
        return t;
      };
      const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
        geometriesToDispose.push(g);
        return g;
      };
      const trackMat = <T extends THREE.Material>(m: T): T => {
        materialsToDispose.push(m);
        return m;
      };

      // ================================================================
      // 1. PHYSICAL SKY SHADER (DAY/SUNSET), STARFIELD (NIGHT) & ESRI SATELLITE DRAPE
      // ================================================================
      const physicalSky = new Sky();
      physicalSky.scale.setScalar(1800);
      const skyUniforms = physicalSky.material.uniforms;
      skyUniforms['rayleigh'].value = 1.65;
      skyUniforms['mieCoefficient'].value = 0.005;
      skyUniforms['mieDirectionalG'].value = 0.82;
      scene.add(physicalSky);

      const skyTextures = {
        day: trackTex(createSkyDomeTexture('day', maxAniso)),
        golden: trackTex(createSkyDomeTexture('golden', maxAniso)),
        night: trackTex(createSkyDomeTexture('night', maxAniso)),
      };
      const skyDomeMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: skyTextures.night,
          side: THREE.BackSide,
          depthWrite: false,
          fog: false,
        }),
      );
      const skyDome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(920, 24, 16)),
        skyDomeMat,
      );
      skyDome.visible = false;
      scene.add(skyDome);

      // Subtle nocturnal starfield dome visible in Night mode
      const starCount = 260;
      const starPos = new Float32Array(starCount * 3);
      let sSeed = 7919;
      const sRand = () => {
        sSeed = (sSeed * 16807) % 2147483647;
        return (sSeed - 1) / 2147483646;
      };
      for (let i = 0; i < starCount; i++) {
        const theta = sRand() * Math.PI * 2;
        const phi = Math.acos(0.18 + sRand() * 0.82);
        const r = 820;
        starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = r * Math.cos(phi);
        starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      }
      const starGeo = trackGeo(new THREE.BufferGeometry());
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      const starPointsMat = trackMat(
        new THREE.PointsMaterial({
          color: 0xe2e8f0,
          size: 2.6,
          sizeAttenuation: true,
          transparent: true,
          opacity: 0.85,
          fog: false,
        }),
      );
      const nightStars = new THREE.Points(starGeo, starPointsMat);
      nightStars.visible = false;
      scene.add(nightStars);

      // Night-only warm architectural point lights (capped at 4 unshadowed lights for 60 FPS)
      const nightLightSpecs: [number, number, number, number, number][] = [
        [-5, 11, 106, 0xffe4a3, 75],   // Cổng số 1 arch glow
        [-5, 8.5, 79.5, 0x7dd3fc, 50], // Hòn Non Bộ fountain glow
        [-39, 6.2, 55.5, 0xfca5a5, 58], // Vịnh cấp cứu phía Đông Nhà B4
        [-5, 6.2, 82.5, 0xffe2a8, 46],  // Sảnh chính B3 + Hòn non bộ
        [-5, 10, 68, 0xfef3c7, 65],    // Nhà B3 main porch glow
      ];
      const nightPointLights: THREE.PointLight[] = nightLightSpecs.map(([x, y, z, col, dist]) => {
        const pl = new THREE.PointLight(col, 0, dist, 1.4);
        pl.position.set(x, y, z);
        scene.add(pl);
        return pl;
      });

      // Crisp architectural Hòa Bình valley ground (satellite-free clean urban Digital Twin)
      const terrainTex = trackTex(createArchitecturalTerrainTexture(maxAniso));
      const terrainMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: terrainTex,
          roughness: 0.94,
          metalness: 0.02,
        }),
      );
      const terrain = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1600, 1600)), terrainMat);
      terrain.rotation.x = -Math.PI / 2;
      terrain.position.y = -0.18;
      terrain.receiveShadow = true;
      scene.add(terrain);

      // Distant Hòa Bình green mountain silhouettes behind & across Sông Đà
      const hillMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x8fb398, roughness: 0.96 }),
      );
      const hillSpecs: [number, number, number, number][] = [
        [-360, -450, 250, 74],
        [40, -490, 290, 88],
        [390, -430, 230, 62],
        [-470, 90, 200, 56],
      ];
      for (const [hx, hz, r, h] of hillSpecs) {
        const hill = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(r, h, 8)), hillMat);
        hill.position.set(hx, h / 2 - 4, hz);
        hill.scale.set(1.65, 1, 0.9);
        scene.add(hill);
      }

      // Vivid shimmering Sông Đà river + stone embankment along NW side
      const riverMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x1d7a96,
          roughness: 0.16,
          metalness: 0.18,
          clearcoat: 0.85,
          clearcoatRoughness: 0.12,
        }),
      );
      const river = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1200, 145)), riverMat);
      river.rotation.x = -Math.PI / 2;
      river.position.set(0, -0.05, 295);
      scene.add(river);

      // Stone embankment dike lining the south bank of Sông Đà
      const dikeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.86 }));
      const riverBank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1200, 0.8, 5.5)), dikeMat);
      riverBank.position.set(0, 0.1, 222.5);
      riverBank.receiveShadow = true;
      scene.add(riverBank);

      const asphaltTex = trackTex(createAsphaltTexture('#475569', maxAniso));
      const internalAsphaltTex = trackTex(createAsphaltTexture('#556274', maxAniso));
      const lawnTex = trackTex(createLushGrassTexture(maxAniso));
      const asphaltMat = trackMat(
        new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.88 }),
      );
      const internalAsphaltMat = trackMat(
        new THREE.MeshStandardMaterial({ map: internalAsphaltTex, roughness: 0.86 }),
      );
      const sidewalkMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.88 }),
      );
      const lawnMat = trackMat(
        new THREE.MeshStandardMaterial({ map: lawnTex, roughness: 0.92 }),
      );
      const laneWhiteMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf8fafc,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
      );
      const laneYellowMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
      );

      // === ĐƯỜNG CÙ CHÍNH LAN — OSM way 223145401: đường nhựa 2 CHIỀU, KHÔNG DẢI PHÂN CÁCH ===
      // Tim đường lấy đúng 13 điểm OSM thực tế (x -205..234; z 120.5..140.5), mặt đường rộng ~14,5 m.
      // Hiện trạng ngoài đời không có dải phân cách, không có vạch chia làn: chỉ có lòng đường
      // nhựa liền mạch, vỉa hè hai bên và vạch qua đường tại hai cổng. Không vẽ median/median cut.
      const cclCenterline: [number, number][] = [
        [-205.33, 120.5],
        [-190.66, 120.41],
        [-151.66, 120.18],
        [-135.03, 120.08],
        [-115.31, 119.95],
        [-37.11, 119.44],
        [-11.16, 120.62],
        [19.1, 122],
        [77, 125.4],
        [126.18, 128.55],
        [139.33, 129.82],
        [183.32, 134.08],
        [234.07, 140.55],
      ];
      const cclPoints = cclCenterline.map(([x, z]) => ({ x, z }));

      // Lòng đường nhựa liền mạch theo đúng đường cong thực tế
      const cclRoadRoadGeo = createPathRibbonGeometry(cclPoints, 14.5, 0.115).geometry;
      trackGeo(cclRoadRoadGeo);
      const cclRoad = new THREE.Mesh(cclRoadRoadGeo, asphaltMat);
      cclRoad.receiveShadow = true;
      scene.add(cclRoad);

      // Vỉa hè hai bên (phía bệnh viện & phía bờ đê), men theo tim đường
      const cclSidewalkS =
        createPathRibbonGeometry(
          cclPoints.map((p) => ({ x: p.x, z: p.z - 8.9 })),
          3.4,
          0.13,
        ).geometry;
      trackGeo(cclSidewalkS);
      const cclSidewalkShoe = new THREE.Mesh(cclSidewalkS, sidewalkMat);
      cclSidewalkShoe.receiveShadow = true;
      scene.add(cclSidewalkShoe);

      const cclSidewalkN =
        createPathRibbonGeometry(
          cclPoints.map((p) => ({ x: p.x, z: p.z + 8.9 })),
          3.4,
          0.13,
        ).geometry;
      trackGeo(cclSidewalkN);
      scene.add(new THREE.Mesh(cclSidewalkN, sidewalkMat));

      // Street name markings on Đường Cù Chính Lan
      const addRoadLabel = (
        text: string,
        x: number,
        z: number,
        w: number,
        h: number,
        rotY = 0,
        color = '#f8fafc',
        stroke?: string,
      ) => {
        const tex = trackTex(createRoadMarkingTexture(text, color, maxAniso, stroke));
        const mat = trackMat(
          new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -3,
          }),
        );
        const mesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.rotation.z = rotY;
        mesh.position.set(x, 0.15, z);
        scene.add(mesh);
      };

      // Chỉ sơn tên đường (mờ, màu sơn vàng ngà bạc màu như thực tế); không sơn mũi tên chỉ làn giả tạo.
      addRoadLabel('ĐƯỜNG CÙ CHÍNH LAN', 8, 123.6, 34, 4.2, 0, '#d8d2bd');

      // === CẦU HỮU NGHỊ (aligned to real OSM bridge axis at x ≈ -146) ===
      const bridgeDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(19, 0.8, 185)), asphaltMat);
      bridgeDeck.position.set(-146, 1.4, 245);
      bridgeDeck.receiveShadow = true;
      scene.add(bridgeDeck);

      // Bridge concrete ramp from Đường Cù Chính Lan onto Cầu Hữu Nghị
      const bridgeRamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(19, 0.7, 26)), asphaltMat);
      bridgeRamp.position.set(-146, 0.65, 155);
      bridgeRamp.rotation.x = -0.05;
      scene.add(bridgeRamp);

      // Bridge railings & river piers
      const railMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 }));
      for (const rx of [-155.2, -136.8]) {
        const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 1.1, 185)), railMat);
        rail.position.set(rx, 2.3, 245);
        scene.add(rail);
      }
      const pierMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 }));
      for (const pz of [210, 246, 282, 314]) {
        const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(15, 4.5, 3.2)), pierMat);
        pier.position.set(-146, -0.8, pz);
        scene.add(pier);
      }
      // Yellow double centerline on Cầu Hữu Nghị
      const bridgeLine = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.5, 180)), laneYellowMat);
      bridgeLine.rotation.x = -Math.PI / 2;
      bridgeLine.position.set(-146, 1.84, 245);
      scene.add(bridgeLine);

      // Connecting spur from real OSM side avenue into Rear Ring Road (Đường vành đai tang lễ)
      const rearSpur = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 0.14, 10)), asphaltMat);
      rearSpur.position.set(-112, 0.04, -101);
      scene.add(rearSpur);

      // ================================================================
      // 2. CAMPUS BASE, INTERNAL PAVED ROAD NETWORK & PERIMETER FENCE
      // ================================================================
      // Nền khuôn viên lát bê tông/gạch sáng màu; đường xe chạy được vẽ riêng bên dưới.
      const campusPavingMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xc5beae, roughness: 0.94 }),
      );
      const campusBase = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(208, 0.16, 214)),
        campusPavingMat,
      );
      campusBase.position.set(0, 0.04, 0);
      campusBase.receiveShadow = true;
      scene.add(campusBase);

      // Mạng đường xe nội viện thực tế: lấy đúng các tuyến trong đồ thị dẫn đường
      // (ROAD_NODES / INTERNAL_EDGES) để mặt đường 3D và chỉ dẫn khớp nhau.
      const roadNodeMap = new Map(ROAD_NODES.map((n) => [n.id, n]));
      const internalRoadMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x4c5257, roughness: 0.93, metalness: 0.02 }),
      );
      const internalRoadWidth = (a: string, b: string): number => {
        const both = `${a} ${b}`;
        if (/ccl_|g1_|g2_|g1\b|g2\b/.test(both)) return 11;
        if (/hon_non_bo/.test(both)) return 8.6;
        if (/ave/.test(both)) return 9;
        if (/ring|thd_/.test(both)) return 7.4;
        if (/spine|corr_|plaza/.test(both)) return 6.2;
        return 6.8;
      };
      for (const [aId, bId] of INTERNAL_EDGES) {
        const na = roadNodeMap.get(aId);
        const nb = roadNodeMap.get(bId);
        if (!na || !nb) continue;
        const ribbonGeo = createPathRibbonGeometry(
          [
            { x: na.x, z: na.z },
            { x: nb.x, z: nb.z },
          ],
          internalRoadWidth(aId, bId),
          0.15,
        ).geometry;
        trackGeo(ribbonGeo);
        const roadMesh = new THREE.Mesh(ribbonGeo, internalRoadMat);
        roadMesh.receiveShadow = true;
        scene.add(roadMesh);
      }

      // Sân ngõ nhựa nối từ lòng đường Cù Chính Lan vào Cổng 1 & Cổng 2 (không có dải phân cách chắn giữa)
      const speedBumpYellowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe1b737, roughness: 0.7 }));
      const speedBumpDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2a2d30, roughness: 0.8 }));
      for (const gx of [-5, 77]) {
        const isGate2 = gx > 0;
        const apron = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(20, 0.16, isGate2 ? 13 : 11)),
          internalAsphaltMat,
        );
        apron.position.set(gx, 0.06, isGate2 ? 111 : 110);
        apron.receiveShadow = true;
        scene.add(apron);

        // Vạch qua đường (zebra) bắc ngang lòng đường Cù Chính Lan ngay trước cổng
        const zebraStartZ = isGate2 ? 119.3 : 115.1;
        for (let k = 0; k < 9; k++) {
          const bar = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.4, 0.55)), laneWhiteMat);
          bar.rotation.x = -Math.PI / 2;
          bar.position.set(gx + 0.2, 0.135, zebraStartZ + k * 1.25);
          scene.add(bar);
        }

        // Gờ giảm tốc sơn vàng–đen ngay trên sân ngõ vào cổng
        for (let i = 0; i < 8; i++) {
          const bump = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(1.9, 0.09, 0.95)),
            i % 2 === 0 ? speedBumpYellowMat : speedBumpDarkMat,
          );
          bump.position.set(gx - 7 + i * 2.0, 0.185, isGate2 ? 112.6 : 110.6);
          scene.add(bump);
        }
      }

      // Red star medallion right inside Cổng số 1
      const starTex = trackTex(createStarPlazaTexture(maxAniso));
      const starMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: starTex,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
        }),
      );
      const starPlaza = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.5, 8.5)), starMat);
      starPlaza.rotation.x = -Math.PI / 2;
      starPlaza.position.set(-5, 0.16, 98.5);
      scene.add(starPlaza);

      // Raised light-concrete building block pads & courtyard lawns (so internal roads read super crisply!)
      const padMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.88 }));
      const padSpecs: [number, number, number, number][] = [
        // Frontage strip left & right of Gate 1 & Gate 2
        [-54, 98, 78, 13],
        [40, 98, 66, 13],
        [94, 97, 17, 15],
        // Row 1 pads
        [-65, 55, 50, 36], // A2, B4, B16
        [-5, 55, 50, 27], // B3
        [45, 54, 48, 29], // ST, CT, A1
        // Row 2 pads (B8 shifted LEFT, B6 RIGHT, PKC2 far right!)
        [-46, 8, 56, 29], // B8 + PKC1
        [38, 12, 54, 22], // B6
        [92, 28, 14, 58], // PKC2
        // Row 3 pads
        [-67, -30, 44, 24], // B12 + KD
        [-5, -30, 58, 22], // B7
        [48, -30, 42, 22], // B5
        [89, -26, 21, 18], // B13
        // Row 4 pads
        [-72, -70, 30, 25], // ĐT + C14
        [-5, -68, 58, 22], // B9
        [48, -68, 44, 22], // PKO
        [88, -70, 28, 29], // XLNT + B11
        // Row 5 utility strip
        [-24, -88, 86, 13], // TN, TB, GAS, TD
        [52, -89, 24, 12], // NXNT
      ];
      for (const [px, pz, pw, pd] of padSpecs) {
        const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(pw, 0.22, pd)), padMat);
        pad.position.set(px, 0.14, pz);
        pad.receiveShadow = true;
        scene.add(pad);
      }

      // Lush courtyard lawn squares (between B3 & A1, and rear gardens)
      const gardenSpecs: [number, number, number, number][] = [
        [34, 61, 18, 10],
        [-5, 12, 24, 16], // Open central plaza courtyard under T-bridge between B8 & B6!
        [14, -88, 14, 10],
      ];
      for (const [gx, gz, gw, gd] of gardenSpecs) {
        const gLawn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(gw, 0.24, gd)), lawnMat);
        gLawn.position.set(gx, 0.15, gz);
        gLawn.receiveShadow = true;
        scene.add(gLawn);
      }

      addRoadLabel('ĐƯỜNG VÀNH ĐAI', -8, -100, 30, 3.0, 0, '#d8d2bd');

      // === HÒN NON BỘ FOUNTAIN ROUNDABOUT (x = -5, z = 79.5) ===
      const hnbGroup = new THREE.Group();
      hnbGroup.position.set(-5, 0.15, 79.5);
      const basinOuter = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(5.6, 6.0, 0.65, 28)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 })),
      );
      basinOuter.position.y = 0.32;
      hnbGroup.add(basinOuter);
      const basinWater = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(4.9, 4.9, 0.55, 28)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.15 })),
      );
      basinWater.position.y = 0.38;
      hnbGroup.add(basinWater);
      const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.92 }));
      const rockMain = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(2.5, 1)), rockMat);
      rockMain.position.set(0, 2.3, 0);
      rockMain.scale.set(0.95, 1.35, 0.85);
      hnbGroup.add(rockMain);
      const rockSub = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(1.5, 0)), rockMat);
      rockSub.position.set(1.5, 1.4, 0.7);
      hnbGroup.add(rockSub);
      scene.add(hnbGroup);

      // === ENTRANCE GATE ARCHES (CỔNG SỐ 1 & CỔNG SỐ 2) ===
      const buildGateArch = (
        x: number,
        z: number,
        span: number,
        title: string,
        subtitle: string,
        accentHex: string,
      ) => {
        const g = new THREE.Group();
        g.position.set(x, 0.15, z);
        const pillarMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 }));
        const trimMat = trackMat(new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.45 }));

        for (const side of [-1, 1]) {
          const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 6.6, 1.6)), pillarMat);
          pillar.position.set(side * (span / 2), 3.3, 0);
          pillar.castShadow = !isSoftwareGl;
          g.add(pillar);
          const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.45, 2.0)), trimMat);
          cap.position.set(side * (span / 2), 6.75, 0);
          g.add(cap);
        }

        const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(span + 2.2, 2.2, 1.2)), pillarMat);
        beam.position.set(0, 6.0, 0);
        beam.castShadow = !isSoftwareGl;
        g.add(beam);

        const signTex = trackTex(createGateArchTexture(title, subtitle, accentHex, maxAniso));
        const signMat = trackMat(new THREE.MeshBasicMaterial({ map: signTex }));
        const frontBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(span + 1.4, 2.0)), signMat);
        frontBoard.position.set(0, 6.0, 0.65);
        g.add(frontBoard);
        const backBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(span + 1.4, 2.0)), signMat);
        backBoard.rotation.y = Math.PI;
        backBoard.position.set(0, 6.0, -0.65);
        g.add(backBoard);

        scene.add(g);
      };

      buildGateArch(
        HOSPITAL_GATES.gate1.x,
        106.5,
        15.5,
        'BỆNH VIỆN ĐA KHOA HÒA BÌNH',
        'CỔNG SỐ 1 · LỐI Ô TÔ KHÁCH HÀNG & CẤP CỨU 24/7',
        '#c81e1e',
      );
      buildGateArch(
        HOSPITAL_GATES.gate2.x,
        106.5,
        12.0,
        'CỔNG SỐ 2 · BỆNH VIỆN ĐA KHOA HÒA BÌNH',
        'LỐI XE MÁY KHÁCH HÀNG & KHU HÀNH CHÍNH A1',
        '#0369a1',
      );
      // Cổng Đường vành đai (tang lễ & kỹ thuật) — trước đây 3D không dựng cổng
      buildGateArch(
        HOSPITAL_GATES.gate_rear.x,
        HOSPITAL_GATES.gate_rear.z,
        9.5,
        'CỔNG ĐƯỜNG VÀNH ĐAI',
        'LỐI TANG LỄ & KỸ THUẬT · TỪ TRẦN HƯNG ĐẠO – AN DƯƠNG VƯƠNG',
        '#3f6e68',
      );

      // === BARIE SOẠC NGANG KIỂU VIỆT NAM (đỏ – trắng) TẠI CÁC CỔNG ===
      const barrierMetalMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x4e5962, roughness: 0.48, metalness: 0.55 }),
      );
      const barrierRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.52 }));
      const barrierWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf3ede0, roughness: 0.52 }));
      const buildBarrier = (pivotX: number, pivotZ: number, armLength: number, baseY = 0.16) => {
        const pivot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 1.15, 0.36)), barrierMetalMat);
        pivot.position.set(pivotX, baseY + 0.58, pivotZ);
        pivot.castShadow = !isSoftwareGl;
        scene.add(pivot);
        const segCount = Math.max(4, Math.round(armLength / 1.05));
        for (let i = 0; i < segCount; i++) {
          const seg = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(armLength / segCount, 0.16, 0.1)),
            i % 2 === 0 ? barrierRedMat : barrierWhiteMat,
          );
          seg.position.set(pivotX - (armLength / segCount) * (i + 0.5), baseY + 1.1, pivotZ);
          scene.add(seg);
        }
      };
      buildBarrier(HOSPITAL_GATES.gate1.x + 6.1, 111.4, 8.4, 0.14);
      buildBarrier(HOSPITAL_GATES.gate2.x + 5.4, 112.6, 7.6, 0.14);
      buildBarrier(HOSPITAL_GATES.gate_rear.x + 4.4, HOSPITAL_GATES.gate_rear.z, 7.8, 0.12);

      // Chốt bảo vệ nhỏ tại Cổng số 2 (bên phải cổng, giữa trụ cổng và hàng rào)
      const boothWallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xebe4d4, roughness: 0.86 }));
      const boothRoofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3f6e68, roughness: 0.55, metalness: 0.25 }));
      const boothGlassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2c4b50, roughness: 0.18, metalness: 0.35 }));
      const booth = new THREE.Group();
      booth.position.set(85.9, 0.14, 108.9);
      const boothBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.9, 0.5, 2.5)), boothWallMat);
      boothBase.position.y = 0.25;
      booth.add(boothBase);
      const boothBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.7, 2.3, 2.3)), boothWallMat);
      boothBody.position.y = 1.65;
      boothBody.castShadow = !isSoftwareGl;
      booth.add(boothBody);
      for (const face of [{ x: 0, z: 1.16 }, { x: 1.36, z: 0 }]) {
        const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(face.z !== 0 ? 1.7 : 0.08, 1.05, face.x !== 0 ? 1.5 : 0.08)), boothGlassMat);
        win.position.set(face.x, 2.05, face.z);
        booth.add(win);
      }
      const boothRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.22, 3.0)), boothRoofMat);
      boothRoof.position.y = 2.95;
      boothRoof.castShadow = !isSoftwareGl;
      booth.add(boothRoof);
      scene.add(booth);

      // Perimeter low hospital fence along frontage (with gaps for Gate 1 & Gate 2)
      const fenceWallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe4decd, roughness: 0.86 }));
      const fenceSegments: [number, number][] = [
        [-104, -14],
        [4, 70],
        [88, 104],
      ];
      for (const [fx1, fx2] of fenceSegments) {
        const w = fx2 - fx1;
        const fence = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 1.5, 0.4)), fenceWallMat);
        fence.position.set((fx1 + fx2) / 2, 0.9, 106.5);
        scene.add(fence);
      }

      // === BIỂN CHỈ DẪN THỰC TẾ (xanh/vàng/đỏ/xanh lá) ĐẶT TRÊN TRỤ INOX ===
      const signPoleMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x4e5962, roughness: 0.46, metalness: 0.55 }),
      );
      const addPoleSign = (
        text: string,
        variant: 'blue' | 'yellow' | 'red' | 'green',
        x: number,
        z: number,
        rotY = 0,
        width = 4.8,
        height = 1.25,
        elevation = 2.7,
      ) => {
        const poleH = elevation + height / 2;
        const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.085, poleH, 8)), signPoleMat);
        pole.position.set(x, 0.14 + poleH / 2, z);
        scene.add(pole);
        const tex = trackTex(createDirectionSignTexture(text, variant, maxAniso));
        const mat = trackMat(
          new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }),
        );
        const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width, height)), mat);
        sign.position.set(x, elevation, z);
        sign.rotation.y = rotY;
        scene.add(sign);
      };
      // Ngoài cổng 1 (bên trái, hướng từ Hà Nội vào): khám bệnh & cấp cứu
      addPoleSign('KHÁM BỆNH · A2 · B3  →', 'blue', -15.2, 109.6, 0, 5.4, 1.3, 2.75);
      // Ngoài cổng 2 (bên trái cổng, cạnh PKK): gửi xe máy khách
      addPoleSign('P  GỬI XE MÁY KHÁCH  →', 'blue', 70.0, 109.4, 0, 5.2, 1.25, 2.7);
      // Trong khuôn viên: chỉ dẫn nhà thuốc, khám bệnh, cấp cứu, bãi ô tô
      addPoleSign('NHÀ THUỐC  →', 'green', 5.2, 90.6, 0, 4.2, 1.15, 2.55);
      addPoleSign('KHÁM BỆNH · A2 · A6  ←', 'yellow', -33.2, 72.6, 0, 5.4, 1.25, 2.6);
      addPoleSign('CẤP CỨU 24/7  ←', 'red', -25.4, 72.6, 0, 4.8, 1.2, 2.6);
      addPoleSign('P  GỬI XE Ô TÔ', 'blue', 48, -56.2, 0, 4.8, 1.2, 2.6);
      addPoleSign('KHOA UNG BƯỚU · PHCN  →', 'yellow', 26.0, -24.6, 0, 5.6, 1.25, 2.6);

      // ================================================================
      // 3. ALL 33 HOSPITAL BUILDINGS WITH VERTICAL STANDING-EDGE SIGNAGE
      // ================================================================
      const wallWhiteMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.62, metalness: 0.04 }),
      );
      const parapetMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xdbe3ec, roughness: 0.72, metalness: 0.06 }),
      );
      const interiorWallMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78, metalness: 0.05 }),
      );
      const interiorCoreMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.68, metalness: 0.14 }),
      );
      const plinthMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 }),
      );
      const canopyMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.42, metalness: 0.25 }),
      );
      const canopyAccentMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xe05d44, roughness: 0.48 }),
      );
      const redCrossMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }),
      );
      // Shared architectural glass, mullion, balcony & open-roof 3D interior materials
      const glassAtriumMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x1d6fa5,
          roughness: 0.14,
          metalness: 0.22,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
          emissive: new THREE.Color(0x0284c7),
          emissiveIntensity: 0.1,
        }),
      );
      const balconyGlassMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x0284c7,
          transparent: true,
          opacity: 0.58,
          roughness: 0.12,
          metalness: 0.12,
          clearcoat: 0.85,
        }),
      );
      const mullionMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.32, metalness: 0.48 }),
      );
      const lobbyGlassMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x0f172a,
          roughness: 0.12,
          metalness: 0.2,
          clearcoat: 0.9,
        }),
      );
      const nurseDeskMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42, metalness: 0.12 }),
      );
      const bedFrameMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 }),
      );
      const bedBlanketMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.72 }),
      );
      const orTableMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45, metalness: 0.2 }),
      );
      const woodDeskMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 }),
      );
      const copingDarkMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.2 }),
      );

      const interactableMeshes: THREE.Object3D[] = [];
      const nightEmissiveMaterials: THREE.MeshStandardMaterial[] = [];
      const selectionRings = new Map<string, THREE.Mesh>();
      const contactShadowTex = trackTex(createContactShadowTexture(maxAniso));
      const contactShadowMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: contactShadowTex,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      const emergencySignTex = trackTex(createEmergencySignTexture(maxAniso));
      const emergencySignMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: emergencySignTex,
          emissiveMap: emergencySignTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.25,
          roughness: 0.3,
        }),
      );
      nightEmissiveMaterials.push(emergencySignMat);

      // ================================================================
      // 2B. REALISTIC PARKING FACILITIES (PKK, PKC1, PKC2 motorbike sheds; PKO multi-storey car park)
      //     Thay cho các "hộp mở mái" trước đây: mái tôn xanh khung thép, biển P, vạch kẻ ô đỗ,
      //     xe máy/ô tô thật, tường chắn thấp — dựa trên nghiên cứu 05-parking-circulation.
      // ================================================================
      const createParkingLot = (block: HospitalBlock) => {
        const group = new THREE.Group();
        group.position.set(block.x, 0.25, block.z);
        group.userData.blockId = block.id;

        const plinthParkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8a8579, roughness: 0.92 }));
        const deckParkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9d988d, roughness: 0.9 }));
        const steelParkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4e5962, roughness: 0.48, metalness: 0.55 }));
        const roofBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2f5e86, roughness: 0.5, metalness: 0.36 }));
        const roofBlueEdgeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x224763, roughness: 0.58, metalness: 0.3 }));
        const parapetCreamMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe7e0cf, roughness: 0.88 }));
        const tyreMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1f2428, roughness: 0.9 }));
        const bikeBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.25 }));
        const bikeDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2a2f35, roughness: 0.7 }));
        const bikePlateMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe9e4d4, roughness: 0.6 }));
        const carBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.34, metalness: 0.34 }));
        const carGlassMat = trackMat(new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.14, metalness: 0.5, clearcoat: 0.8 }));

        const plinth = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(block.w + 0.8, 0.55, block.d + 0.8)),
          plinthParkMat,
        );
        plinth.position.y = 0.275;
        plinth.receiveShadow = true;
        group.add(plinth);

        const hashString = (s: string): number => {
          let h = 0x811c9dc5;
          for (let i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 0x01000193) >>> 0;
          }
          return h;
        };
        const pseudo = (seed: number, i: number): number => {
          let x = (seed + Math.imul(i + 1, 0x9e3779b1)) >>> 0;
          x ^= x >>> 15;
          x = Math.imul(x, 0x2c1b3c6d) >>> 0;
          x ^= x >>> 12;
          return (x >>> 0) / 4294967296;
        };

        // Selection ring (same contract as other blocks)
        const ringGeo = trackGeo(new THREE.PlaneGeometry(block.w + 3.4, block.d + 3.4));
        const ringMat = trackMat(
          new THREE.MeshBasicMaterial({ color: 0xb3261e, transparent: true, opacity: 0.34, depthWrite: false }),
        );
        const selRing = new THREE.Mesh(ringGeo, ringMat);
        selRing.rotation.x = -Math.PI / 2;
        selRing.position.y = 0.05;
        selRing.visible = false;
        group.add(selRing);
        selectionRings.set(block.id, selRing);

        if (block.id === 'PKO') {
          // --- Nhà để xe ô tô nhiều tầng (3 sàn theo sơ đồ, chưa khảo sát thực địa) ---
          const levelYs = [0.62, 3.9, 7.16];
          levelYs.forEach((ly, li) => {
            const slab = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(block.w - 0.5, 0.3, block.d - 0.5)),
              deckParkMat,
            );
            slab.position.y = ly;
            slab.receiveShadow = true;
            slab.castShadow = !isSoftwareGl && li === 0;
            slab.userData.blockId = block.id;
            group.add(slab);
            interactableMeshes.push(slab);
          });

          // Cột bê tông lưới đều + tường lan can thấp các tầng + tường hậu kín
          const colGeo = trackGeo(new THREE.BoxGeometry(0.55, 7.3, 0.55));
          for (let ix = 0; ix < 5; ix++) {
            const px = -block.w / 2 + 1.2 + (ix / 4) * (block.w - 2.4);
            for (const pz of [-block.d / 2 + 1.1, 0, block.d / 2 - 1.1]) {
              const col = new THREE.Mesh(colGeo, parapetCreamMat);
              col.position.set(px, 4.0, pz);
              col.castShadow = !isSoftwareGl;
              group.add(col);
            }
          }
          for (let li = 0; li < levelYs.length; li++) {
            const py = levelYs[li] + 0.62;
            const backWall = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(block.w - 0.3, 1.15, 0.2)),
              parapetCreamMat,
            );
            backWall.position.set(0, py, -block.d / 2 + 0.35);
            group.add(backWall);
            for (const sx of [-1, 1]) {
              const side = new THREE.Mesh(
                trackGeo(new THREE.BoxGeometry(0.18, 1.05, block.d - 1.2)),
                parapetCreamMat,
              );
              side.position.set(sx * (block.w / 2 - 0.42), py, 0);
              group.add(side);
              const frontCorner = new THREE.Mesh(
                trackGeo(new THREE.BoxGeometry(6.2, 1.05, 0.18)),
                parapetCreamMat,
              );
              frontCorner.position.set(sx * (block.w / 2 - 3.4), py, block.d / 2 - 0.42);
              group.add(frontCorner);
            }
          }
          const roof = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(block.w + 0.9, 0.14, block.d + 0.9)),
            roofBlueMat,
          );
          roof.position.y = 7.95;
          roof.castShadow = !isSoftwareGl;
          roof.userData.blockId = block.id;
          group.add(roof);
          interactableMeshes.push(roof);
          for (let r = 0; r < 9; r++) {
            const rib = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(0.1, 0.05, block.d + 0.9)),
              roofBlueEdgeMat,
            );
            rib.position.set(-block.w / 2 + 0.3 + (r / 8) * (block.w - 0.6), 8.04, 0);
            group.add(rib);
          }
          const frontBeam = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(block.w + 1.0, 0.36, 0.18)),
            roofBlueEdgeMat,
          );
          frontBeam.position.set(0, 7.86, block.d / 2 + 0.42);
          group.add(frontBeam);

          // Dốc dẫn xe lên tầng (ramp) ở gian phía Đông
          const ramp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.28, 14.2)), deckParkMat);
          ramp.position.set(block.w / 2 - 3.2, 2.0, 0.4);
          ramp.rotation.x = -0.225;
          group.add(ramp);

          // Xe ô tô đỗ trên 3 sàn (InstancedMesh: thân + cabin, mỗi màu một biến thể)
          const carPalette = [0xe8e8e4, 0x2f3438, 0xa9afb5, 0x203b5a, 0x7a2b2b, 0x284b46, 0xd8b25a, 0x5b6670];
          const slots: Array<{ x: number; y: number; z: number }> = [];
          for (let li = 0; li < levelYs.length; li++) {
            const y = levelYs[li] + 0.3 + 0.42;
            for (const z of [-block.d / 2 + 3.4, block.d / 2 - 3.4]) {
              for (let ix = 0; ix < 9; ix++) {
                const x = -block.w / 2 + 4.2 + ix * 3.65;
                slots.push({ x, y, z });
              }
            }
          }
          const carSeed = hashString('PKO-cars');
          const carSlots = slots.filter((_, i) => pseudo(carSeed, i) < 0.58);
          const carBodies = new THREE.InstancedMesh(
            trackGeo(new THREE.BoxGeometry(1.82, 0.78, 4.05)),
            carBodyMat,
            carSlots.length,
          );
          const carCabins = new THREE.InstancedMesh(
            trackGeo(new THREE.BoxGeometry(1.56, 0.58, 2.05)),
            carGlassMat,
            carSlots.length,
          );
          carSlots.forEach((slot, i) => {
            _dummyObj.position.set(slot.x, slot.y, slot.z);
            _dummyObj.rotation.set(0, 0, 0);
            _dummyObj.scale.set(1, 1, 1);
            _dummyObj.updateMatrix();
            carBodies.setMatrixAt(i, _dummyObj.matrix);
            carBodies.setColorAt(i, _tempColor.setHex(carPalette[Math.floor(pseudo(carSeed + 7, i) * carPalette.length)]));
            _dummyObj.position.set(slot.x, slot.y + 0.62, slot.z - 0.18);
            _dummyObj.updateMatrix();
            carCabins.setMatrixAt(i, _dummyObj.matrix);
          });
          carBodies.instanceMatrix.needsUpdate = true;
          if (carBodies.instanceColor) carBodies.instanceColor.needsUpdate = true;
          carCabins.instanceMatrix.needsUpdate = true;
          carBodies.castShadow = !isSoftwareGl;
          carBodies.userData.blockId = block.id;
          group.add(carBodies, carCabins);
          interactableMeshes.push(carBodies);

          // Biển "P – GỬI XE Ô TÔ" gắn trên dầm mái phía trước, quay ra trục nội viện
          const pkoSignTex = trackTex(createParkingSignTexture('GỬI XE Ô TÔ', 'car', maxAniso));
          const pkoSignMat = trackMat(
            new THREE.MeshBasicMaterial({ map: pkoSignTex, transparent: true, side: THREE.DoubleSide }),
          );
          const pkoSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(10.5, 2.45)), pkoSignMat);
          pkoSign.position.set(0, 8.78, block.d / 2 + 0.5);
          group.add(pkoSign);
          const pkoSignBack = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(10.9, 2.8, 0.12)),
            trackMat(new THREE.MeshStandardMaterial({ color: 0x1c5a9c, roughness: 0.55 })),
          );
          pkoSignBack.position.set(0, 8.78, block.d / 2 + 0.42);
          group.add(pkoSignBack);

          scene.add(group);
          return;
        }

        // --- Nhà để xe máy có mái tôn xanh (PKK khách & PKC1/PKC2 cán bộ) ---
        const longAxisX = block.w >= block.d;
        const length = longAxisX ? block.w : block.d;
        const depth = longAxisX ? block.d : block.w;
        const deckTopLocal = 0.7;

        const deck = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(block.w - 0.45, 0.16, block.d - 0.45)),
          deckParkMat,
        );
        deck.position.y = 0.62;
        deck.receiveShadow = true;
        deck.userData.blockId = block.id;
        group.add(deck);
        interactableMeshes.push(deck);

        // Mái tôn xanh hơi dốc + dầm viền + khung thép
        const roofY = 3.98;
        const roof = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(block.w + 0.85, 0.13, block.d + 0.95)),
          roofBlueMat,
        );
        roof.position.y = roofY;
        if (longAxisX) roof.rotation.x = block.id === 'PKK' ? -0.055 : 0.05;
        else roof.rotation.z = 0.065;
        roof.castShadow = !isSoftwareGl;
        roof.userData.blockId = block.id;
        group.add(roof);
        interactableMeshes.push(roof);

        const roofEdge = new THREE.Mesh(
          longAxisX
            ? trackGeo(new THREE.BoxGeometry(block.w + 0.95, 0.3, 0.17))
            : trackGeo(new THREE.BoxGeometry(0.17, 0.3, block.d + 0.95)),
          roofBlueEdgeMat,
        );
        if (longAxisX) roofEdge.position.set(0, roofY - 0.1, block.d / 2 + 0.47);
        else roofEdge.position.set(block.w / 2 + 0.47, roofY - 0.1, 0);
        group.add(roofEdge);

        // Gân tôn trên mái
        const ribCount = Math.max(6, Math.round(length / 3.2));
        for (let r = 0; r < ribCount; r++) {
          const rib = new THREE.Mesh(
            longAxisX
              ? trackGeo(new THREE.BoxGeometry(0.09, 0.045, block.d + 0.95))
              : trackGeo(new THREE.BoxGeometry(block.w + 0.95, 0.045, 0.09)),
            roofBlueEdgeMat,
          );
          if (longAxisX) rib.position.set(-block.w / 2 + 0.3 + (r / (ribCount - 1)) * (block.w - 0.6), roofY + 0.09, 0);
          else rib.position.set(0, roofY + 0.09, -block.d / 2 + 0.3 + (r / (ribCount - 1)) * (block.d - 0.6));
          group.add(rib);
        }

        // Cột thép
        const colCount = Math.max(4, Math.round(length / 5.2) + 1);
        const colGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 3.35, 8));
        for (let c = 0; c < colCount; c++) {
          const pos = -length / 2 + 0.55 + (c / (colCount - 1)) * (length - 1.1);
          for (const side of [-1, 1]) {
            const col = new THREE.Mesh(colGeo, steelParkMat);
            if (longAxisX) col.position.set(pos, deckTopLocal + 1.62, side * (depth / 2 - 0.42));
            else col.position.set(side * (depth / 2 - 0.42), deckTopLocal + 1.62, pos);
            col.castShadow = !isSoftwareGl;
            group.add(col);
          }
        }

        // Tường thấp phía sau (chắn mưa/nắng), phía trước để mở
        const backWall = new THREE.Mesh(
          longAxisX
            ? trackGeo(new THREE.BoxGeometry(block.w - 0.4, 1.35, 0.2))
            : trackGeo(new THREE.BoxGeometry(0.2, 1.35, block.d - 0.4)),
          parapetCreamMat,
        );
        if (longAxisX) backWall.position.set(0, deckTopLocal + 0.68, -block.d / 2 + 0.42);
        else backWall.position.set(-block.w / 2 + 0.42, deckTopLocal + 0.68, 0);
        group.add(backWall);

        // Vạch kẻ ô đỗ xe máy (InstancedMesh) — theo đúng chiều dài bãi, không chia theo chiều rộng
        const stallWidth = 0.95;
        const rowOffset = depth >= 8 ? depth * 0.236 : depth * 0.25;
        const rowPositions = [-rowOffset, rowOffset];
        const stallCount = Math.max(6, Math.floor((length - 1.4) / stallWidth));
        const stallStart = -((stallCount - 1) * stallWidth) / 2;
        const stallLineLen = Math.max(2.2, Math.min(3.4, depth * 0.42));
        const lineGeo = trackGeo(new THREE.PlaneGeometry(0.075, stallLineLen));
        lineGeo.rotateX(-Math.PI / 2);
        const lineInst = new THREE.InstancedMesh(lineGeo, laneWhiteMat, (stallCount + 1) * rowPositions.length);
        let lineIdx = 0;
        const bikeSlots: Array<{ x: number; z: number; rot: number; color: number }> = [];
        const bikePalette = [0x22272e, 0x8e2f2a, 0xe6e2d6, 0x25466e, 0x3d4a55, 0xa86c22, 0x1f5c58, 0x6b7280];
        const bikeSeed = hashString(block.id + '-bikes');
        for (const rowZ of rowPositions) {
          for (let s = 0; s <= stallCount; s++) {
            const pos = stallStart + s * stallWidth;
            _dummyObj.position.set(
              longAxisX ? pos : rowZ,
              deckTopLocal + 0.015,
              longAxisX ? rowZ : pos,
            );
            _dummyObj.rotation.set(0, longAxisX ? 0 : Math.PI / 2, 0);
            _dummyObj.scale.set(1, 1, 1);
            _dummyObj.updateMatrix();
            lineInst.setMatrixAt(lineIdx++, _dummyObj.matrix);
          }
          for (let s = 0; s < stallCount; s++) {
            const occ = pseudo(bikeSeed, s + (rowZ > 0 ? 500 : 0));
            if (occ > 0.72) continue;
            const pos = stallStart + (s + 0.5) * stallWidth;
            const jitter = (pseudo(bikeSeed + 3, s) - 0.5) * 0.12;
            bikeSlots.push({
              x: longAxisX ? pos + jitter : rowZ + (pseudo(bikeSeed + 5, s) - 0.5) * 0.3,
              z: longAxisX ? rowZ + (pseudo(bikeSeed + 5, s) - 0.5) * 0.3 : pos + jitter,
              rot: longAxisX ? (rowZ > 0 ? 0 : Math.PI) + (pseudo(bikeSeed + 9, s) - 0.5) * 0.16 : (rowZ > 0 ? Math.PI / 2 : -Math.PI / 2) + (pseudo(bikeSeed + 9, s) - 0.5) * 0.16,
              color: bikePalette[Math.floor(pseudo(bikeSeed + 11, s) * bikePalette.length)],
            });
          }
        }
        lineInst.instanceMatrix.needsUpdate = true;
        group.add(lineInst);

        if (bikeSlots.length > 0) {
          const bodyGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.46, 1.34));
          const seatGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.13, 0.66));
          const frontGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.78, 0.2));
          const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.25, 0.25, 0.11, 10));
          wheelGeo.rotateZ(Math.PI / 2);
          const plateGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.16, 0.04));
          const bikeBodies = new THREE.InstancedMesh(bodyGeo, bikeBodyMat, bikeSlots.length);
          const bikeSeats = new THREE.InstancedMesh(seatGeo, bikeDarkMat, bikeSlots.length);
          const bikeFronts = new THREE.InstancedMesh(frontGeo, bikeBodyMat, bikeSlots.length);
          const bikeWheels = new THREE.InstancedMesh(wheelGeo, tyreMat, bikeSlots.length * 2);
          const bikePlates = new THREE.InstancedMesh(plateGeo, bikePlateMat, bikeSlots.length);
          const place = (inst: THREE.InstancedMesh, idx: number, slot: { x: number; z: number; rot: number }, dx: number, y: number, dz: number) => {
            const cos = Math.cos(slot.rot);
            const sin = Math.sin(slot.rot);
            _dummyObj.position.set(slot.x + dx * cos + dz * sin, y, slot.z - dx * sin + dz * cos);
            _dummyObj.rotation.set(0, slot.rot, 0);
            _dummyObj.scale.set(1, 1, 1);
            _dummyObj.updateMatrix();
            inst.setMatrixAt(idx, _dummyObj.matrix);
          };
          bikeSlots.forEach((slot, i) => {
            place(bikeBodies, i, slot, 0, deckTopLocal + 0.62, 0.02);
            bikeBodies.setColorAt(i, _tempColor.setHex(slot.color));
            place(bikeSeats, i, slot, 0, deckTopLocal + 0.9, -0.22);
            place(bikeFronts, i, slot, 0, deckTopLocal + 0.9, 0.56);
            bikeFronts.setColorAt(i, _tempColor.setHex(slot.color));
            place(bikeWheels, i * 2, slot, 0, deckTopLocal + 0.25, 0.62);
            place(bikeWheels, i * 2 + 1, slot, 0, deckTopLocal + 0.25, -0.62);
            place(bikePlates, i, slot, 0, deckTopLocal + 0.58, -0.7);
          });
          for (const inst of [bikeBodies, bikeSeats, bikeFronts, bikeWheels, bikePlates]) {
            inst.instanceMatrix.needsUpdate = true;
            if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
            inst.castShadow = !isSoftwareGl && inst === bikeBodies;
            group.add(inst);
          }
          bikeBodies.userData.blockId = block.id;
          interactableMeshes.push(bikeBodies);
        }

        // Vạch dừng lối vào bãi phía trước
        const entryBar = new THREE.Mesh(
          longAxisX
            ? trackGeo(new THREE.PlaneGeometry(5.0, 0.22))
            : trackGeo(new THREE.PlaneGeometry(0.22, 5.0)),
          laneWhiteMat,
        );
        entryBar.rotation.x = -Math.PI / 2;
        if (longAxisX) entryBar.position.set(-block.w / 2 + 5.2, 0.72, block.d / 2 - 0.2);
        else entryBar.position.set(block.w / 2 - 0.2, 0.72, block.d / 2 - 5.5);
        group.add(entryBar);

        // Biển xanh "P" + nhãn gửi xe (xe máy khách / cán bộ) gắn trên diềm mái phía trước
        const parkingLabel =
          block.id === 'PKK' ? 'GỬI XE MÁY KHÁCH' : 'GỬI XE MÁY CÁN BỘ';
        const parkSignTex = trackTex(createParkingSignTexture(parkingLabel, 'motorbike', maxAniso));
        const parkSignMat = trackMat(
          new THREE.MeshBasicMaterial({ map: parkSignTex, transparent: true, side: THREE.DoubleSide }),
        );
        const parkSign = new THREE.Mesh(
          trackGeo(
            longAxisX ? new THREE.PlaneGeometry(8.4, 1.95) : new THREE.PlaneGeometry(7.2, 1.7),
          ),
          parkSignMat,
        );
        if (longAxisX) parkSign.position.set(-block.w * 0.18, roofY + 1.15, block.d / 2 + 0.5);
        else {
          parkSign.rotation.y = -Math.PI / 2;
          parkSign.position.set(-(block.w / 2 + 0.5), roofY + 1.05, block.d / 2 - 8.5);
        }
        group.add(parkSign);

        scene.add(group);
      };

      const buildHospitalBlock = (block: HospitalBlock, blockIdx: number) => {
        const group = new THREE.Group();
        group.position.set(block.x, 0.25, block.z);
        group.userData.blockId = block.id;

        const floorH =
          block.floors >= 2 ? 4.35 : block.roofType === 'shed' ? 3.2 : 3.9;
        const bodyH = block.floors * floorH;

        if (block.id === 'PKK' || block.id === 'PKC1' || block.id === 'PKC2' || block.id === 'PKO') {
          createParkingLot(block);
          return;
        }

        // 0. Soft Ambient Occlusion Contact Shadow grounding apron
        const aoPlane = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(block.w + 6.0, block.d + 6.0)),
          contactShadowMat,
        );
        aoPlane.rotation.x = -Math.PI / 2;
        aoPlane.position.y = 0.03;
        group.add(aoPlane);

        // 1. Stepped architectural granite plinth base
        const plinth = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(block.w + 0.8, 0.55, block.d + 0.8)),
          plinthMat,
        );
        plinth.position.y = 0.275;
        plinth.receiveShadow = true;
        group.add(plinth);

        if (block.roofType === 'shed' && block.floors === 1) {
          // Open-roof parking lot bay (PKK, PKC1, PKC2) — roof removed so parking stalls & steel frame read cleanly
          const bayDeckMat = trackMat(
            new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.86 }),
          );
          const bayDeck = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(block.w - 0.6, 0.18, block.d - 0.6)),
            bayDeckMat,
          );
          bayDeck.position.y = 0.52;
          bayDeck.receiveShadow = true;
          bayDeck.userData.blockId = block.id;
          group.add(bayDeck);
          interactableMeshes.push(bayDeck);

          // Painted white parking stall lines inside open bay
          const stallCount = Math.max(4, Math.floor(block.w / 2.6));
          for (let s = 1; s < stallCount; s++) {
            const sx = -block.w / 2 + (s / stallCount) * block.w;
            const stripe = new THREE.Mesh(
              trackGeo(new THREE.PlaneGeometry(0.14, Math.max(2, block.d - 2.6))),
              laneWhiteMat,
            );
            stripe.rotation.x = -Math.PI / 2;
            stripe.position.set(sx, 0.64, 0);
            group.add(stripe);
          }

          // Low steel perimeter curb posts (no roof!)
          const colMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.45 }));
          const colsX = Math.max(2, Math.round(block.w / 9));
          const colGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 1.3, 8));
          for (let ix = 0; ix < colsX; ix++) {
            const cx = -block.w / 2 + 0.8 + (ix / Math.max(1, colsX - 1)) * (block.w - 1.6);
            for (const cz of [-block.d / 2 + 0.6, block.d / 2 - 0.6]) {
              const col = new THREE.Mesh(colGeo, colMat);
              col.position.set(cx, 1.1, cz);
              group.add(col);
            }
          }
        } else {
          // 2. Photorealistic PBR architectural wall volume with PERMANENT OPEN-ROOF FLOORPLAN TOP!
          const is24h = block.id === 'B4' || block.id === 'B3' || block.id === 'B6' || block.id === 'BV';
          const frontFacadeTex = trackTex(
            createHospitalFacadeTexture(block.floors, block.w, block.category, maxAniso, block.id),
          );
          const sideFacadeTex = trackTex(
            createHospitalFacadeTexture(block.floors, block.d, block.category, maxAniso, block.id),
          );
          const frontBumpTex = trackTex(
            createHospitalBumpTexture(block.floors, block.w, maxAniso),
          );
          const sideBumpTex = trackTex(
            createHospitalBumpTexture(block.floors, block.d, maxAniso),
          );
          const frontEmissiveTex = trackTex(
            createHospitalEmissiveWindowTexture(block.floors, block.w, blockIdx + 1, is24h, maxAniso),
          );
          const sideEmissiveTex = trackTex(
            createHospitalEmissiveWindowTexture(block.floors, block.d, blockIdx + 41, is24h, maxAniso),
          );
          const openInteriorTex = trackTex(
            createOpenRoofInteriorTexture(
              block.code,
              block.floors,
              block.w,
              block.d,
              block.category,
              maxAniso,
              block.floorDetails[0]?.departments ?? [],
            ),
          );
          const openFloorMat = trackMat(
            new THREE.MeshStandardMaterial({
              map: openInteriorTex,
              roughness: 0.72,
              metalness: 0.04,
            }),
          );
          const frontFacadeMat = trackMat(
            new THREE.MeshStandardMaterial({
              map: frontFacadeTex,
              bumpMap: frontBumpTex,
              bumpScale: 0.14,
              emissive: new THREE.Color(0xffffff),
              emissiveMap: frontEmissiveTex,
              emissiveIntensity: 0,
              roughness: 0.52,
              metalness: 0.12,
            }),
          );
          const sideFacadeMat = trackMat(
            new THREE.MeshStandardMaterial({
              map: sideFacadeTex,
              bumpMap: sideBumpTex,
              bumpScale: 0.14,
              emissive: new THREE.Color(0xffffff),
              emissiveMap: sideEmissiveTex,
              emissiveIntensity: 0,
              roughness: 0.52,
              metalness: 0.12,
            }),
          );
          nightEmissiveMaterials.push(frontFacadeMat, sideFacadeMat);

          const bodyMesh = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(block.w, bodyH, block.d)),
            [
              sideFacadeMat,
              sideFacadeMat,
              openFloorMat, // ALWAYS OPEN-ROOF architectural cutaway interior floorplan!
              wallWhiteMat,
              frontFacadeMat,
              frontFacadeMat,
            ],
          );
          bodyMesh.position.y = 0.5 + bodyH / 2;
          bodyMesh.castShadow = !isSoftwareGl;
          bodyMesh.receiveShadow = true;
          bodyMesh.userData.blockId = block.id;
          group.add(bodyMesh);
          interactableMeshes.push(bodyMesh);

          // 2b. Dedicated unobstructed open-roof architectural floorplan plane sitting cleanly inside cutaway rim!
          const openPlanMesh = new THREE.Mesh(
            trackGeo(new THREE.PlaneGeometry(Math.max(2, block.w - 0.96), Math.max(2, block.d - 0.96))),
            openFloorMat,
          );
          openPlanMesh.rotation.x = -Math.PI / 2;
          openPlanMesh.position.y = 0.5 + bodyH + 0.04;
          openPlanMesh.receiveShadow = true;
          openPlanMesh.userData.blockId = block.id;
          group.add(openPlanMesh);

          // 3. Intermediate protruding concrete floor slab ledges (stop below top floor so open-roof stays 100% open!)
          for (let f = 0; f < block.floors - 1; f++) {
            const fy = 0.5 + f * floorH;
            const slab = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(block.w + 0.6, 0.26, block.d + 0.6)),
              wallWhiteMat,
            );
            slab.position.y = fy + floorH - 0.12;
            group.add(slab);
          }

          // 4. Vertical structural corner & bay pilasters (frames facades cleanly)
          const pilasterGeo = trackGeo(new THREE.BoxGeometry(0.68, bodyH + 0.12, 0.68));
          const pCountX = Math.max(2, Math.round(block.w / 10.5) + 1);
          for (let i = 0; i < pCountX; i++) {
            const px = -block.w / 2 + (i / (pCountX - 1)) * block.w;
            for (const sz of [-1, 1]) {
              const pil = new THREE.Mesh(pilasterGeo, wallWhiteMat);
              pil.position.set(px, 0.5 + bodyH / 2, sz * (block.d / 2));
              group.add(pil);
            }
          }

          // Compute vertical standing plaque dimensions up front so balconies stay cleanly clear of plaques
          const plaqueH = Math.min(bodyH * 0.84, block.floors >= 4 ? 8.6 : block.floors >= 2 ? 5.8 : 3.2);
          const plaqueW = plaqueH * 0.68;
          const plaqueY = 0.5 + bodyH - plaqueH / 2 - 0.35;

          // 4b. Projecting Reflective Glass Curtain-Wall Atrium Bay on major towers (3+ floors)
          const hasAtrium = block.floors >= 3 && block.w >= 20 && (block.category === 'clinical' || block.category === 'admin');
          const atriumW = hasAtrium ? Math.min(11.5, block.w * 0.24) : 0;
          if (hasAtrium) {
            const atriumH = bodyH - 0.4;
            const atriumBay = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(atriumW, atriumH, 1.35)),
              glassAtriumMat,
            );
            atriumBay.position.set(0, 0.5 + atriumH / 2, block.d / 2 + 0.52);
            group.add(atriumBay);

            // Crisp aluminum vertical mullions & horizontal floor transoms across glass atrium
            const mullionCols = 4;
            const vMullGeo = trackGeo(new THREE.BoxGeometry(0.18, atriumH + 0.12, 0.24));
            for (let m = 0; m <= mullionCols; m++) {
              const mx = -atriumW / 2 + (m / mullionCols) * atriumW;
              const vMull = new THREE.Mesh(vMullGeo, mullionMat);
              vMull.position.set(mx, 0.5 + atriumH / 2, block.d / 2 + 1.16);
              group.add(vMull);
            }
            const hTransGeo = trackGeo(new THREE.BoxGeometry(atriumW + 0.24, 0.24, 0.34));
            for (let f = 1; f <= block.floors; f++) {
              const hTrans = new THREE.Mesh(hTransGeo, mullionMat);
              hTrans.position.set(0, 0.5 + f * floorH - 0.22, block.d / 2 + 1.15);
              group.add(hTrans);
            }
          }

          // 4c. 3D Upper-Floor Balcony Ledges & Translucent Sky-Glass Railings on major inpatient towers
          //     (Left wing cleanly starts to the right of the vertical corner plaque so signage is never sliced!)
          const isInpatientTower =
            block.id === 'B5' ||
            block.id === 'B6' ||
            block.id === 'B7' ||
            block.id === 'B8' ||
            block.id === 'B9';
          if (isInpatientTower) {
            const leftStart = -block.w / 2 + plaqueW + 1.4;
            const leftEnd = -atriumW / 2 - 0.9;
            const leftWingW = Math.max(4.5, leftEnd - leftStart);
            const leftCenterX = (leftStart + leftEnd) / 2;

            const rightStart = atriumW / 2 + 0.9;
            const rightEnd = block.w / 2 - 1.2;
            const rightWingW = Math.max(4.5, rightEnd - rightStart);
            const rightCenterX = (rightStart + rightEnd) / 2;

            const wingSpecs = [
              { w: leftWingW, x: leftCenterX },
              { w: rightWingW, x: rightCenterX },
            ];

            for (const wing of wingSpecs) {
              const balDeckGeo = trackGeo(new THREE.BoxGeometry(wing.w, 0.2, 1.35));
              const balGlassGeo = trackGeo(new THREE.BoxGeometry(wing.w - 0.2, 1.08, 0.12));
              const balRailGeo = trackGeo(new THREE.BoxGeometry(wing.w, 0.08, 0.16));

              for (let f = 1; f < block.floors; f++) {
                const by = 0.5 + f * floorH;
                const deck = new THREE.Mesh(balDeckGeo, wallWhiteMat);
                deck.position.set(wing.x, by, block.d / 2 + 0.62);
                group.add(deck);
                const glass = new THREE.Mesh(balGlassGeo, balconyGlassMat);
                glass.position.set(wing.x, by + 0.62, block.d / 2 + 1.24);
                group.add(glass);
                const rail = new THREE.Mesh(balRailGeo, mullionMat);
                rail.position.set(wing.x, by + 1.18, block.d / 2 + 1.24);
                group.add(rail);
              }
            }
          }

          // 5. Grand Entrance Portico with twin/quad columns, granite steps & automatic glass lobby door
          if (block.category === 'clinical' || block.category === 'admin') {
            const canopyW = Math.min(13.5, Math.max(7.2, block.w * 0.32));
            const canopyD = block.id === 'B3' || block.id === 'B4' || block.id === 'A1' ? 4.2 : 3.2;
            const canopyY = 3.85;

            const canopy = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(canopyW, 0.42, canopyD)),
              block.id === 'B4' ? canopyAccentMat : canopyMat,
            );
            canopy.position.set(0, canopyY, block.d / 2 + canopyD / 2 + 0.15);
            group.add(canopy);

            // Crisp terracotta/coral accent fascia strip along canopy rim
            const fascia = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(canopyW + 0.12, 0.14, 0.16)),
              canopyAccentMat,
            );
            fascia.position.set(0, canopyY + 0.24, block.d / 2 + canopyD + 0.14);
            group.add(fascia);

            // Granite entrance steps under portico
            const steps = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(canopyW * 0.82, 0.36, canopyD * 0.65)),
              plinthMat,
            );
            steps.position.set(0, 0.18, block.d / 2 + canopyD * 0.34);
            group.add(steps);

            // Dark-tinted automatic sliding glass lobby doors
            const doorW = Math.min(5.6, canopyW * 0.56);
            const lobbyDoor = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(doorW, 3.1, 0.22)),
              lobbyGlassMat,
            );
            lobbyDoor.position.set(0, 2.0, block.d / 2 + 0.24);
            group.add(lobbyDoor);

            // Twin or quad cylindrical architectural portico columns
            const colXs =
              canopyW >= 11
                ? [-canopyW / 2 + 0.55, -canopyW * 0.2, canopyW * 0.2, canopyW / 2 - 0.55]
                : [-canopyW / 2 + 0.55, canopyW / 2 - 0.55];
            const colGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.22, canopyY - 0.3, 10));
            for (const cx of colXs) {
              const post = new THREE.Mesh(colGeo, wallWhiteMat);
              post.position.set(cx, (canopyY - 0.3) / 2 + 0.2, block.d / 2 + canopyD - 0.25);
              group.add(post);
            }
          }

          // Hero medical cross + main hospital banner on Nhà B3, and illuminated Emergency lightbox on Nhà B4!
          if (block.id === 'B3') {
            const crossV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 2.6, 0.26)), redCrossMat);
            crossV.position.set(0, 5.55, block.d / 2 + 1.32);
            group.add(crossV);
            const crossH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.85, 0.26)), redCrossMat);
            crossH.position.set(0, 5.55, block.d / 2 + 1.32);
            group.add(crossH);

            const heroTex = trackTex(createHospitalHeroBannerTexture(maxAniso));
            const heroMat = trackMat(new THREE.MeshBasicMaterial({ map: heroTex }));
            const heroBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(30, 3.9)), heroMat);
            heroBoard.position.set(0, 0.5 + bodyH + 2.35, block.d / 2 + 0.75);
            group.add(heroBoard);
          }

          if (block.id === 'B4') {
            const emBox = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(9.6, 2.35, 0.38)),
              emergencySignMat,
            );
            emBox.position.set(0, 5.25, block.d / 2 + 4.15);
            group.add(emBox);
          }

          // ================================================================
          // 6. REALISTIC VERTICAL STANDING-EDGE BUILDING SIGNAGE
          //    ("Hay cho số vào cạnh đứng toà nhà giống thực tế hơn")
          //    Mounted directly on the VERTICAL STANDING FACES of every block!
          // ================================================================
          const vertSignTex = trackTex(
            createVerticalEdgeSignTexture(block.code, block.floors, block.category, maxAniso),
          );
          const vertSignMat = trackMat(
            new THREE.MeshBasicMaterial({
              map: vertSignTex,
            }),
          );
          const signBackMat = trackMat(
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 }),
          );

          // Mount vertical standing-edge plaques proudly OUTSIDE floor slabs on BOTH left (-X) and right (+X) walls!
          const sidePlaqueGeo = trackGeo(new THREE.BoxGeometry(0.28, plaqueH, plaqueW));
          const leftPlaque = new THREE.Mesh(sidePlaqueGeo, [
            signBackMat,
            vertSignMat, // -X outward face
            signBackMat,
            signBackMat,
            signBackMat,
            signBackMat,
          ]);
          leftPlaque.position.set(-block.w / 2 - 0.45, plaqueY, block.d * 0.22);
          group.add(leftPlaque);

          const rightPlaque = new THREE.Mesh(sidePlaqueGeo, [
            vertSignMat, // +X outward face
            signBackMat,
            signBackMat,
            signBackMat,
            signBackMat,
            signBackMat,
          ]);
          rightPlaque.position.set(block.w / 2 + 0.45, plaqueY, block.d * 0.22);
          group.add(rightPlaque);

          // ALSO mount a vertical standing corner plaque proud of floor slabs on the front (+Z) corner pier
          if (block.w >= 14) {
            const frontCornerGeo = trackGeo(new THREE.BoxGeometry(plaqueW, plaqueH, 0.28));
            const frontCorner = new THREE.Mesh(frontCornerGeo, [
              signBackMat,
              signBackMat,
              signBackMat,
              signBackMat,
              vertSignMat, // +Z outward face
              signBackMat,
            ]);
            frontCorner.position.set(-block.w / 2 + plaqueW / 2 + 0.5, plaqueY, block.d / 2 + 0.45);
            group.add(frontCorner);
          }

          // Horizontal facade parapet sign centered cleanly on upper front (+Z) wall / atrium
          const hdrW = hasAtrium
            ? Math.min(block.w * 0.44, block.w >= 34 ? 16.0 : 9.6)
            : Math.min(block.w * 0.56, block.w >= 34 ? 16.0 : 10.5);
          const hdrH = hdrW * 0.25;
          const hdrTex = trackTex(
            createFacadeHeaderSignTexture(block.code, block.shortTitle, block.category, maxAniso),
          );
          const hdrMat = trackMat(
            new THREE.MeshBasicMaterial({ map: hdrTex }),
          );
          const frontHdr = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(hdrW, hdrH)), hdrMat);
          frontHdr.position.set(
            hasAtrium ? 0 : block.w >= 16 ? plaqueW * 0.35 : 0,
            0.5 + bodyH - hdrH / 2 - 0.15,
            block.d / 2 + (hasAtrium ? 1.44 : 0.45),
          );
          group.add(frontHdr);

          // Rear (-Z) vertical face sign so orbiting behind also shows building identity
          const rearHdr = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(hdrW, hdrH)), hdrMat);
          rearHdr.rotation.y = Math.PI;
          rearHdr.position.set(0, 0.5 + bodyH - hdrH / 2 - 0.15, -block.d / 2 - 0.28);
          group.add(rearHdr);

          // 7. PERMANENT OPEN-ROOF ARCHITECTURAL CUTAWAY RIM & 3D INTERIOR ROOMS/FURNITURE
          //    (All roofs removed permanently — exposes crisp top-floor hospital architecture!)
          const rimH = 0.88;
          const rimY = 0.5 + bodyH + rimH / 2;
          const rimT = 0.48;
          const rimFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(block.w + 0.24, rimH, rimT)), parapetMat);
          rimFront.position.set(0, rimY, block.d / 2 - rimT / 2);
          const rimBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(block.w + 0.24, rimH, rimT)), parapetMat);
          rimBack.position.set(0, rimY, -block.d / 2 + rimT / 2);
          const rimLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rimT, rimH, block.d)), parapetMat);
          rimLeft.position.set(-block.w / 2 + rimT / 2, rimY, 0);
          const rimRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rimT, rimH, block.d)), parapetMat);
          rimRight.position.set(block.w / 2 - rimT / 2, rimY, 0);
          group.add(rimFront, rimBack, rimLeft, rimRight);

          // Crisp dark coping trim cap on cutaway top edge
          const capY = 0.5 + bodyH + rimH + 0.05;
          const capFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(block.w + 0.32, 0.1, rimT + 0.08)), copingDarkMat);
          capFront.position.set(0, capY, block.d / 2 - rimT / 2);
          const capBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(block.w + 0.32, 0.1, rimT + 0.08)), copingDarkMat);
          capBack.position.set(0, capY, -block.d / 2 + rimT / 2);
          group.add(capFront, capBack);

          // Real 3D extruded interior cutaway partition walls, elevator core, nurse counter & beds/desks!
          if (block.id === 'TN') {
            // Iconic twin 200 m³ water storage tanks on open deck
            const tankMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.4 }));
            for (const tx of [-4.2, 4.2]) {
              const tank = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.4, 3.4, 4.0, 18)), tankMat);
              tank.position.set(tx, 0.5 + bodyH + 2.0, 0);
              group.add(tank);
            }
          } else if (block.w >= 14 && block.d >= 10) {
            const wallH = 1.28;
            const wy = 0.5 + bodyH + wallH / 2;
            const horiz = block.w >= block.d;
            if (horiz) {
              const corrHalf = block.d * 0.14;
              const innerLen = block.w - 1.6;
              // Corridor spine walls
              const cWall1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(innerLen, wallH, 0.24)), interiorWallMat);
              cWall1.position.set(0, wy, -corrHalf);
              const cWall2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(innerLen, wallH, 0.24)), interiorWallMat);
              cWall2.position.set(0, wy, corrHalf);
              group.add(cWall1, cWall2);

              // Cross-room dividers + 3D interior room furniture (beds / surgical tables / executive desks)
              const bays = Math.max(2, Math.min(6, Math.round(block.w / 8.5)));
              const wingD = Math.max(1.2, block.d / 2 - corrHalf - 0.65);
              const bayW = block.w / bays;
              const coreBayIdx = Math.floor(bays / 2);

              const bedFrameGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.55, 2.2));
              const bedBlanketGeo = trackGeo(new THREE.BoxGeometry(1.08, 0.16, 1.4));
              const deskGeo = trackGeo(new THREE.BoxGeometry(2.8, 0.78, 1.5));

              for (let b = 0; b < bays; b++) {
                if (b > 0) {
                  const bx = -block.w / 2 + (b / bays) * block.w;
                  const d1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, wallH * 0.92, wingD)), interiorWallMat);
                  d1.position.set(bx, wy - 0.04, -corrHalf - wingD / 2);
                  const d2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, wallH * 0.92, wingD)), interiorWallMat);
                  d2.position.set(bx, wy - 0.04, corrHalf + wingD / 2);
                  group.add(d1, d2);
                }

                // Populate 3D furniture inside rooms (skip central core bay where elevator & nurse station sit)
                if (block.w >= 22 && (block.floors < 2 || b !== coreBayIdx)) {
                  const roomCenterX = -block.w / 2 + (b + 0.5) * bayW;
                  const topZ = -corrHalf - wingD * 0.52;
                  const botZ = corrHalf + wingD * 0.52;

                  if (block.id === 'B3') {
                    // 3D Surgical operating tables in B3 OR suites
                    for (const rz of [topZ, botZ]) {
                      const orTable = new THREE.Mesh(bedFrameGeo, orTableMat);
                      orTable.position.set(roomCenterX, 0.5 + bodyH + 0.32, rz);
                      group.add(orTable);
                    }
                  } else if (block.id === 'A1') {
                    // 3D Executive / conference desks in A1
                    for (const rz of [topZ, botZ]) {
                      const desk = new THREE.Mesh(deskGeo, woodDeskMat);
                      desk.position.set(roomCenterX, 0.5 + bodyH + 0.4, rz);
                      group.add(desk);
                    }
                  } else if (block.category === 'clinical') {
                    // 3D Patient beds in clinical inpatient wards
                    for (const rz of [topZ, botZ]) {
                      for (const dx of [-bayW * 0.22, bayW * 0.22]) {
                        const frame = new THREE.Mesh(bedFrameGeo, bedFrameMat);
                        frame.position.set(roomCenterX + dx, 0.5 + bodyH + 0.28, rz);
                        group.add(frame);
                        const blanket = new THREE.Mesh(bedBlanketGeo, bedBlanketMat);
                        blanket.position.set(roomCenterX + dx, 0.5 + bodyH + 0.58, rz + 0.2);
                        group.add(blanket);
                      }
                    }
                  }
                }
              }
            }
            if (block.floors >= 2) {
              // Raised central elevator/stair core + blue 3D Nurse Station counter
              const core = new THREE.Mesh(
                trackGeo(new THREE.BoxGeometry(Math.min(4.8, block.w * 0.16), 1.85, Math.min(3.8, block.d * 0.27))),
                interiorCoreMat,
              );
              core.position.set(0, 0.5 + bodyH + 0.92, -block.d * 0.25);
              group.add(core);

              const nurseCounter = new THREE.Mesh(
                trackGeo(new THREE.BoxGeometry(Math.min(4.4, block.w * 0.14), 1.05, 1.3)),
                nurseDeskMat,
              );
              nurseCounter.position.set(0, 0.5 + bodyH + 0.52, block.d * 0.24);
              group.add(nurseCounter);
            }
          }
        }

        // For open parking lots, mount crisp standing fascia sign at front curb
        if (block.roofType === 'shed' && block.floors === 1) {
          const hdrTex = trackTex(
            createFacadeHeaderSignTexture(block.code, block.shortTitle, block.category, maxAniso),
          );
          const hdrMat = trackMat(new THREE.MeshStandardMaterial({ map: hdrTex, roughness: 0.45 }));
          const signW = Math.min(block.w * 0.55, 11);
          const signH = signW * 0.25;
          const shedSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(signW, signH)), hdrMat);
          shedSign.position.set(0, 2.2, block.d / 2 + 0.35);
          group.add(shedSign);
        }

        // Selection highlight outline ring around base
        const ringGeo = trackGeo(new THREE.PlaneGeometry(block.w + 3.4, block.d + 3.4));
        const ringMat = trackMat(
          new THREE.MeshBasicMaterial({
            color: 0xdc2626,
            transparent: true,
            opacity: 0.34,
            depthWrite: false,
          }),
        );
        const selRing = new THREE.Mesh(ringGeo, ringMat);
        selRing.rotation.x = -Math.PI / 2;
        selRing.position.y = 0.14;
        selRing.visible = false;
        group.add(selRing);
        selectionRings.set(block.id, selRing);

        scene.add(group);
      };

      HOSPITAL_BLOCKS.forEach((block, idx) => {
        buildHospitalBlock(block, idx);
      });

      // ================================================================
      // 4. ELEVATED SKYBRIDGES ("ĐƯỜNG CẦU" — PHYSICAL REFLECTIVE GLASS CORRIDORS)
      // ================================================================
      const bridgeWallMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xd9effc,
          roughness: 0.14,
          metalness: 0.12,
          clearcoat: 0.85,
          clearcoatRoughness: 0.12,
          emissive: new THREE.Color(0x93c5fd),
          emissiveIntensity: 0,
        }),
      );
      const bridgeDeckMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 }),
      );
      const bridgeColMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 }),
      );

      for (const br of SKYBRIDGES) {
        const dx = br.to.x - br.from.x;
        const dz = br.to.z - br.from.z;
        const length = Math.hypot(dx, dz);
        const angle = Math.atan2(dx, dz);

        const bg = new THREE.Group();
        bg.position.set((br.from.x + br.to.x) / 2, 0.25, (br.from.z + br.to.z) / 2);
        bg.rotation.y = angle;

        // Elevated deck & glass corridor body (y = 5.4m -> vehicles drive freely underneath!)
        const floorSlab = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(br.width, 0.45, length + 0.8)),
          bridgeDeckMat,
        );
        floorSlab.position.y = br.elevationY;
        floorSlab.castShadow = !isSoftwareGl;
        bg.add(floorSlab);

        const glassCorridor = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(br.width - 0.35, 2.6, length + 0.5)),
          bridgeWallMat,
        );
        glassCorridor.position.y = br.elevationY + 1.5;
        bg.add(glassCorridor);

        const roofCap = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(br.width + 0.4, 0.38, length + 1.0)),
          bridgeDeckMat,
        );
        roofCap.position.y = br.elevationY + 2.95;
        bg.add(roofCap);

        // Support columns spaced outside road centers
        const colOffsets = length > 26 ? [-length * 0.34, length * 0.34] : [0];
        for (const cz of colOffsets) {
          for (const cx of [-br.width * 0.38, br.width * 0.38]) {
            const col = new THREE.Mesh(
              trackGeo(new THREE.CylinderGeometry(0.24, 0.28, br.elevationY, 8)),
              bridgeColMat,
            );
            col.position.set(cx, br.elevationY / 2, cz);
            bg.add(col);
          }
        }

        scene.add(bg);
      }

      // ================================================================
      // 5. REAL OPENSTREETMAP SURROUNDING CITY (120 REAL BUILDINGS + 69 REAL ROADS!)
      // ================================================================
      const osmRoadMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: asphaltTex,
          roughness: 0.88,
        }),
      );
      for (const road of REAL_SURROUNDING_ROADS) {
        if (road.pts.length < 2) continue;
        // Skip Cù Chính Lan frontage band where we already draw the detailed median-cut 28m boulevard
        if (road.name === 'Đường Cù Chính Lan') continue;
        const pts = road.pts.map(([x, z]) => ({ x, z }));
        const { geometry } = createPathRibbonGeometry(pts, road.width * 0.9, road.bridge ? 1.5 : 0.04);
        trackGeo(geometry);
        const rMesh = new THREE.Mesh(geometry, osmRoadMat);
        rMesh.receiveShadow = true;
        scene.add(rMesh);
      }

      const ctxWallPublicMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xe8e1d0, roughness: 0.86 }),
      );
      const ctxWallResMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xe9ddc6, roughness: 0.88 }),
      );
      // Mái nhà phố xung quanh: ngói đỏ nâu / nâu sẫm / xám (đặc trưng khu dân cư Hòa Bình)
      const ctxCapPalette = [
        trackMat(new THREE.MeshStandardMaterial({ color: 0xa9553f, roughness: 0.82 })),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x95493a, roughness: 0.84 })),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xb5684f, roughness: 0.82 })),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x8d8a82, roughness: 0.86 })),
      ];

      for (let bi = 0; bi < REAL_SURROUNDING_BUILDINGS.length; bi++) {
        const b = REAL_SURROUNDING_BUILDINGS[bi];
        if (b.pts.length < 3) continue;
        const shape = new THREE.Shape();
        shape.moveTo(b.pts[0][0], -b.pts[0][1]);
        for (let i = 1; i < b.pts.length; i++) {
          shape.lineTo(b.pts[i][0], -b.pts[i][1]);
        }
        shape.closePath();

        const height = b.floors * 3.35;
        const wallGeo = trackGeo(
          new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false }),
        );
        wallGeo.rotateX(-Math.PI / 2);
        const wallMesh = new THREE.Mesh(
          wallGeo,
          b.kind === 'public' ? ctxWallPublicMat : ctxWallResMat,
        );
        wallMesh.position.y = 0.02;
        wallMesh.receiveShadow = true;
        scene.add(wallMesh);

        // Clean muted architectural flat parapet cap so the 33 open-roof hospital blocks are the clear hero
        const capGeo = trackGeo(
          new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false }),
        );
        capGeo.rotateX(-Math.PI / 2);
        const capMesh = new THREE.Mesh(capGeo, ctxCapPalette[bi % ctxCapPalette.length]);
        capMesh.position.y = height + 0.02;
        scene.add(capMesh);
      }

      // ================================================================
      // 5B. INSTANCED ARCHITECTURAL DETAILS (60 FPS: STREET LAMPS, PARKED CARS, AMBULANCES)
      // ================================================================
      const lampPoleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.55 }));
      const lampBulbMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xfef9c3,
          emissive: 0xfde047,
          emissiveIntensity: 0.35,
          roughness: 0.2,
        }),
      );
      const lampPositions: [number, number][] = [
        [-112, 114.5], [-86, 114.5], [-60, 114.5], [-34, 114.5], [-16, 114.5],
        [8, 114.5], [34, 114.5], [60, 114.5], [90, 114.5], [112, 114.5],
        [-78, 145], [-40, 145], [0, 145], [40, 145], [82, 145],
        [-34, 80], [24, 80], [-34, 31], [32, 31], [-5, 31], [-34, -11], [26, -11],
      ];
      const poleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.17, 7.2, 6));
      const bulbGeo = trackGeo(new THREE.SphereGeometry(0.36, 8, 6));
      const lampPoleInst = new THREE.InstancedMesh(poleGeo, lampPoleMat, lampPositions.length);
      const lampBulbInst = new THREE.InstancedMesh(bulbGeo, lampBulbMat, lampPositions.length);
      lampPositions.forEach(([lx, lz], i) => {
        _dummyObj.position.set(lx, 3.7, lz);
        _dummyObj.rotation.set(0, 0, 0);
        _dummyObj.scale.set(1, 1, 1);
        _dummyObj.updateMatrix();
        lampPoleInst.setMatrixAt(i, _dummyObj.matrix);
        _dummyObj.position.set(lx, 7.4, lz);
        _dummyObj.updateMatrix();
        lampBulbInst.setMatrixAt(i, _dummyObj.matrix);
      });
      lampPoleInst.instanceMatrix.needsUpdate = true;
      lampBulbInst.instanceMatrix.needsUpdate = true;
      lampPoleInst.computeBoundingSphere();
      lampBulbInst.computeBoundingSphere();
      scene.add(lampPoleInst, lampBulbInst);

      // Instanced parked cars across parking bays (single draw call per part + per-instance color!)
      const carPalette = [0xf8fafc, 0x334155, 0x94a3b8, 0x1e3a5f, 0x7f1d1d, 0x0f766e, 0xd97706];
      const carBodyGeo = trackGeo(new THREE.BoxGeometry(1.88, 0.95, 4.15));
      const carTopGeo = trackGeo(new THREE.BoxGeometry(1.56, 0.65, 2.15));
      const carBodyInstMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0.32 }),
      );
      const carGlassInstMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x1e293b,
          roughness: 0.14,
          metalness: 0.45,
          clearcoat: 0.8,
        }),
      );
      // Xe chờ đón/trả khách đúng chỗ: sát lề trục Đông trước bãi ô tô PKO (không đỗ trước Phòng Bảo vệ,
      // Nhà thuốc hay trong lòng Nhà A2/A1 như trước đây). Xe trong bãi PKO do createParkingLot dựng.
      const parkedSpots: [number, number, number][] = [
        [33, -56.4, 0],
        [37.5, -56.4, 0],
        [60.5, -56.4, 0],
      ];
      const carBodiesInst = new THREE.InstancedMesh(carBodyGeo, carBodyInstMat, parkedSpots.length);
      const carCabinsInst = new THREE.InstancedMesh(carTopGeo, carGlassInstMat, parkedSpots.length);
      parkedSpots.forEach(([cx, cz, rot], i) => {
        _dummyObj.position.set(cx, 0.82, cz);
        _dummyObj.rotation.set(0, rot, 0);
        _dummyObj.scale.set(1, 1, 1);
        _dummyObj.updateMatrix();
        carBodiesInst.setMatrixAt(i, _dummyObj.matrix);
        carBodiesInst.setColorAt(i, _tempColor.setHex(carPalette[i % carPalette.length]));

        _dummyObj.position.set(cx - Math.sin(rot) * 0.2, 1.52, cz - Math.cos(rot) * 0.2);
        _dummyObj.updateMatrix();
        carCabinsInst.setMatrixAt(i, _dummyObj.matrix);
      });
      carBodiesInst.instanceMatrix.needsUpdate = true;
      if (carBodiesInst.instanceColor) carBodiesInst.instanceColor.needsUpdate = true;
      carCabinsInst.instanceMatrix.needsUpdate = true;
      carBodiesInst.computeBoundingSphere();
      carCabinsInst.computeBoundingSphere();
      scene.add(carBodiesInst, carCabinsInst);

      // Xe cứu thương đỗ tại vịnh cấp cứu phía Đông Nhà B4 (x ≈ -38,6; z 53,5 & 57,2) — KHÔNG đỗ trong lòng A2.
      const parkedAmb1 = createAmbulanceMesh();
      parkedAmb1.position.set(-38.6, 0.25, 53.4);
      parkedAmb1.rotation.y = -Math.PI / 2;
      scene.add(parkedAmb1);

      const parkedAmb2 = createAmbulanceMesh();
      parkedAmb2.position.set(-38.6, 0.25, 57.3);
      parkedAmb2.rotation.y = -Math.PI / 2;
      scene.add(parkedAmb2);

      // === VỊNH CẤP CỨU TRƯỚC SẢNH ĐÔNG NHÀ B4 ===
      // Sàn bê tông sơn vạch đỏ, mái che đúc hẫng từ tường Đông B4 (không cản trục nội viện x≈-34).
      const bayRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.82 }));
      const bayConcreteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xbdb6a7, roughness: 0.9 }));
      const bayFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.4, 0.1, 11.4)), bayConcreteMat);
      bayFloor.position.set(-39.3, 0.24, 55.5);
      bayFloor.receiveShadow = true;
      scene.add(bayFloor);
      for (const zz of [50.2, 60.8]) {
        const redLine = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.0, 0.3)), bayRedMat);
        redLine.rotation.x = -Math.PI / 2;
        redLine.position.set(-39.3, 0.3, zz);
        scene.add(redLine);
      }
      // Chữ "CẤP CỨU" sơn trên mặt vịnh (dùng lại createRoadMarkingTexture)
      const bayTextTex = trackTex(createRoadMarkingTexture('CẤP CỨU', '#c62828', maxAniso, '#ffffff'));
      const bayTextMat = trackMat(
        new THREE.MeshBasicMaterial({ map: bayTextTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }),
      );
      const bayText = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.2, 1.5)), bayTextMat);
      bayText.rotation.x = -Math.PI / 2;
      bayText.position.set(-39.3, 0.305, 50.9);
      scene.add(bayText);

      const canopyCreamMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf0e9d8, roughness: 0.82 }));
      const canopyDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8, 0.26, 12.0)), canopyCreamMat);
      canopyDeck.position.set(-39.1, 4.62, 55.5);
      canopyDeck.castShadow = !isSoftwareGl;
      scene.add(canopyDeck);
      const canopyRedFascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.72, 12.1)), bayRedMat);
      canopyRedFascia.position.set(-36.25, 4.48, 55.5);
      scene.add(canopyRedFascia);
      const emergencyCanopyTex = trackTex(
        createCanopySignTexture('CẤP CỨU 24/7', '#c62828', '#ffffff', maxAniso),
      );
      const emergencyCanopyMat = trackMat(
        new THREE.MeshBasicMaterial({ map: emergencyCanopyTex, transparent: true, side: THREE.DoubleSide }),
      );
      const emergencyCanopySign = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(8.2, 1.25)),
        emergencyCanopyMat,
      );
      emergencyCanopySign.rotation.y = Math.PI / 2;
      emergencyCanopySign.position.set(-36.1, 4.52, 55.5);
      scene.add(emergencyCanopySign);
      // Hai thanh chống nghiêng kiểu console từ tường B4 đỡ mép mái
      const bracketMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5b646a, roughness: 0.45, metalness: 0.55 }));
      for (const zz of [51.2, 59.8]) {
        const bracket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.16, 5.6)), bracketMat);
        bracket.position.set(-39.2, 4.4, zz);
        bracket.rotation.z = 0.0;
        scene.add(bracket);
      }

      // ================================================================
      // 6. ULTRA-DETAILED LUSH MULTI-LEAF 3D TREES, ROYAL PALMS & FLOWERING HEDGES
      // ================================================================
      const greeneryGroup = new THREE.Group();

      // Lush 12-frond Royal Palm avenue along Đường Cù Chính Lan frontage & median islands
      for (let tx = -104; tx <= 104; tx += 12) {
        if (Math.abs(tx + 5) < 11 || Math.abs(tx - 77) < 9.5) continue;
        const palm = createPalmTree(0.96 + ((tx + 120) % 5) * 0.045);
        palm.position.set(tx, 0.14, 109.2);
        greeneryGroup.add(palm);
      }
      // Collect 72 lush multi-branch, multi-leaf broadleaf trees across campus & boulevards!
      const broadleafSpecs: [number, number, number, number, 'green' | 'violet' | 'flame'][] = [];
      // West boulevard row (Trần Hưng Đạo side)
      for (let tz = -98; tz <= 98; tz += 13) {
        broadleafSpecs.push([-106.5, 0.06, tz, 1.12 + ((Math.abs(tz) % 3) * 0.08), 'green']);
      }
      // East perimeter avenue row
      for (let tz = -88; tz <= 84; tz += 18) {
        broadleafSpecs.push([104.5, 0.08, tz, 1.04 + ((Math.abs(tz) % 3) * 0.07), 'green']);
      }
      // Rear ring-road botanical buffer trees
      for (let tx = -88; tx <= 88; tx += 19) {
        broadleafSpecs.push([tx, 0.08, -112.5, 1.08, 'green']);
      }
      // Internal courtyards, gardens, Hòn non bộ & surrounding sidewalks (with subtle ornamental Bằng lăng / Phượng accents!)
      const courtyardTrees: [number, number, number, 'green' | 'violet' | 'flame'][] = [
        [27, 63, 1.05, 'green'], [34, 60, 1.18, 'violet'], [40, 64, 0.98, 'green'], [32, 68, 0.92, 'green'],
        [-16, 15, 1.04, 'green'], [6, 15, 1.08, 'flame'], [-15, 7, 0.96, 'green'], [7, 7, 1.0, 'green'],
        [-28, 92, 1.02, 'violet'], [22, 92, 1.02, 'green'], [-18, 92, 0.88, 'green'], [10, 92, 0.9, 'green'],
        [-128, 134, 1.15, 'green'], [-116, 148, 1.08, 'green'], [-52, 149, 1.12, 'green'], [14, 149, 1.14, 'violet'], [68, 149, 1.1, 'green'],
        [136, 42, 1.08, 'green'], [152, 22, 1.1, 'green'], [156, 6, 1.02, 'green'], [146, -24, 1.08, 'green'],
        [-94, -55, 1.06, 'green'], [-94, -28, 1.0, 'green'], [-68, -76, 1.04, 'green'], [74, -85, 1.05, 'green'],
        [-32, -32, 0.94, 'green'], [26, -32, 0.96, 'green'], [-32, -62, 0.92, 'green'], [26, -62, 0.95, 'violet'],
        [-78, 86, 1.02, 'flame'], [52, 88, 0.96, 'green'],
      ];
      for (const [tx, tz, sc, kind] of courtyardTrees) {
        broadleafSpecs.push([tx, 0.16, tz, sc, kind]);
      }

      const treeCount = broadleafSpecs.length;
      // Sculpted organic leaf-cluster geometry (subdivided & slightly organic-faceted for rich light play!)
      const leafClusterGeo = trackGeo(new THREE.IcosahedronGeometry(1.18, 1));
      const posAttrLeaf = leafClusterGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let vi = 0; vi < posAttrLeaf.count; vi++) {
        const vx = posAttrLeaf.getX(vi);
        const vy = posAttrLeaf.getY(vi);
        const vz = posAttrLeaf.getZ(vi);
        const bump = 1 + 0.17 * Math.sin(vx * 3.1 + vy * 2.4) * Math.cos(vz * 2.9);
        posAttrLeaf.setXYZ(vi, vx * bump, vy * bump * 0.86, vz * bump);
      }
      leafClusterGeo.computeVertexNormals();

      const instTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.42, 2.8, 8));
      const instBranchGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.17, 1.9, 6));
      const instBarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c402c, roughness: 0.94 }));
      const instShadeLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 }));
      const instMidLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.74 }));
      const instSunLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68 }));

      // 1 trunk + 3 forked limbs + 1 deep-shade core + 4 lush mid-canopy lobes + 4 sunlit outer leaf tufts = 9 leaf clusters per tree!
      const trunksInst = new THREE.InstancedMesh(instTrunkGeo, instBarkMat, treeCount);
      const branchesInst = new THREE.InstancedMesh(instBranchGeo, instBarkMat, treeCount * 3);
      const shadeCanopyInst = new THREE.InstancedMesh(leafClusterGeo, instShadeLeafMat, treeCount);
      const midCanopyInst = new THREE.InstancedMesh(leafClusterGeo, instMidLeafMat, treeCount * 4);
      const sunCanopyInst = new THREE.InstancedMesh(leafClusterGeo, instSunLeafMat, treeCount * 4);
      shadeCanopyInst.castShadow = !isSoftwareGl;
      midCanopyInst.castShadow = !isSoftwareGl;

      broadleafSpecs.forEach(([tx, ty, tz, sc, kind], idx) => {
        const yaw = (idx * 2.13) % (Math.PI * 2);
        const hueShift = ((idx % 7) - 3) * 0.011;

        // Tapered bark trunk
        _dummyObj.position.set(tx, ty + 1.4 * sc, tz);
        _dummyObj.rotation.set(0, yaw, 0);
        _dummyObj.scale.set(sc, sc, sc);
        _dummyObj.updateMatrix();
        trunksInst.setMatrixAt(idx, _dummyObj.matrix);

        // 3 angled wooden limbs forking up into the crown
        for (let b = 0; b < 3; b++) {
          const bAng = yaw + (b * Math.PI * 2) / 3;
          _dummyObj.position.set(
            tx + Math.cos(bAng) * 0.45 * sc,
            ty + 2.75 * sc,
            tz + Math.sin(bAng) * 0.45 * sc,
          );
          _dummyObj.rotation.set(Math.sin(bAng) * 0.55, bAng, -Math.cos(bAng) * 0.55);
          _dummyObj.scale.set(sc, sc, sc);
          _dummyObj.updateMatrix();
          branchesInst.setMatrixAt(idx * 3 + b, _dummyObj.matrix);
        }

        // Deep forest shade core cluster
        _dummyObj.position.set(tx, ty + 3.45 * sc, tz);
        _dummyObj.rotation.set(0.2, yaw, 0.15);
        _dummyObj.scale.set(sc * 1.48, sc * 1.18, sc * 1.48);
        _dummyObj.updateMatrix();
        shadeCanopyInst.setMatrixAt(idx, _dummyObj.matrix);
        shadeCanopyInst.setColorAt(
          idx,
          _tempColor.setHex(0x14532d).offsetHSL(hueShift, 0.03, 0.02),
        );

        // 4 rich mid-canopy overlapping leaf lobes surrounding the crown
        const midBaseHex =
          kind === 'violet' ? 0x227947 : kind === 'flame' ? 0x1e8244 : 0x15803d;
        for (let m = 0; m < 4; m++) {
          const a = yaw + (m * Math.PI) / 2 + 0.3;
          const r = 1.22 * sc;
          const my = ty + (3.65 + (m % 2) * 0.42) * sc;
          _dummyObj.position.set(tx + Math.cos(a) * r, my, tz + Math.sin(a) * r);
          _dummyObj.rotation.set(m * 0.7, a, m * 0.4);
          _dummyObj.scale.set(sc * 1.18, sc * 0.96, sc * 1.18);
          _dummyObj.updateMatrix();
          midCanopyInst.setMatrixAt(idx * 4 + m, _dummyObj.matrix);
          midCanopyInst.setColorAt(
            idx * 4 + m,
            _tempColor.setHex(midBaseHex).offsetHSL(hueShift + m * 0.006, 0.05, 0.03),
          );
        }

        // 4 sunlit upper & outer young-leaf clusters (with occasional Bằng lăng violet / Phượng crimson blossom tips!)
        const sunBaseHex =
          kind === 'violet' ? 0xa855f7 : kind === 'flame' ? 0xef4444 : 0x22c55e;
        for (let u = 0; u < 4; u++) {
          const a = yaw + (u * Math.PI) / 2 + 1.05;
          const r = (u === 0 ? 0.25 : 0.92) * sc;
          const uy = ty + (u === 0 ? 4.95 : 4.45 + (u % 2) * 0.35) * sc;
          _dummyObj.position.set(tx + Math.cos(a) * r, uy, tz + Math.sin(a) * r);
          _dummyObj.rotation.set(u * 0.5, a, u * 0.8);
          _dummyObj.scale.set(sc * 0.92, sc * 0.78, sc * 0.92);
          _dummyObj.updateMatrix();
          sunCanopyInst.setMatrixAt(idx * 4 + u, _dummyObj.matrix);
          const tipHex = kind !== 'green' && u % 2 === 0 ? sunBaseHex : 0x4ade80;
          sunCanopyInst.setColorAt(
            idx * 4 + u,
            _tempColor.setHex(tipHex).offsetHSL(hueShift, 0.04, u === 0 ? 0.04 : 0),
          );
        }
      });

      for (const inst of [trunksInst, branchesInst, shadeCanopyInst, midCanopyInst, sunCanopyInst]) {
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.computeBoundingSphere();
      }
      greeneryGroup.add(trunksInst, branchesInst, shadeCanopyInst, midCanopyInst, sunCanopyInst);

      // Manicured leafy garden shrubs around Hòn non bộ fountain & clinical courtyards
      const shrubSpecs: [number, number, number][] = [
        [-13.5, 79.5, 0.78], [3.5, 79.5, 0.78], [-5, 71.2, 0.72], [-5, 87.8, 0.72],
        [-11.5, 73.5, 0.65], [1.5, 73.5, 0.65], [-11.5, 85.5, 0.65], [1.5, 85.5, 0.65],
        [26, 56, 0.82], [32, 56, 0.82], [38, 56, 0.82], [26, 69, 0.8], [38, 69, 0.8],
        [-18, 22, 0.75], [8, 22, 0.75], [-18, 2, 0.75], [8, 2, 0.75],
        [-42, 85, 0.76], [28, 85, 0.76], [42, 85, 0.76],
      ];
      const shrubInst = new THREE.InstancedMesh(leafClusterGeo, instMidLeafMat, shrubSpecs.length);
      shrubSpecs.forEach(([sx, sz, sc], si) => {
        _dummyObj.position.set(sx, 0.58 * sc, sz);
        _dummyObj.rotation.set(0, si * 1.2, 0);
        _dummyObj.scale.set(sc * 1.15, sc * 0.68, sc * 1.15);
        _dummyObj.updateMatrix();
        shrubInst.setMatrixAt(si, _dummyObj.matrix);
        shrubInst.setColorAt(si, _tempColor.setHex(si % 3 === 0 ? 0x16a34a : 0x15803d));
      });
      shrubInst.instanceMatrix.needsUpdate = true;
      if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
      shrubInst.computeBoundingSphere();
      greeneryGroup.add(shrubInst);

      scene.add(greeneryGroup);

      // ================================================================
      // 7. SLEEK GOOGLE MAPS-STYLE 3D NAVIGATION RIBBON + TEARDROP PIN + GUIDE VEHICLE
      // ================================================================
      const routeGroup = new THREE.Group();
      scene.add(routeGroup);

      // Authentic Google Maps Navigation Blue (#4285F4 with #1756b8 casing) + brighter cyan-blue inside campus
      const extChevronTex = trackTex(createRouteChevronTexture('#4285f4', '#ffffff', maxAniso, '#1756b8'));
      const intChevronTex = trackTex(createRouteChevronTexture('#1a73e8', '#e0f2fe', maxAniso, '#1e40af'));
      const routeShadowMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x0f172a,
          transparent: true,
          opacity: 0.2,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
      );
      const extRibbonMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: extChevronTex,
          transparent: true,
          opacity: 0.96,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
        }),
      );
      const intRibbonMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: intChevronTex,
          transparent: true,
          opacity: 0.98,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -5,
        }),
      );

      // Clean Google Maps waypoint & teardrop destination materials
      const capBlueMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x1a73e8 }));
      const capBorderMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
      const destHaloMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x4285f4,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      const destPinRedMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xea4335,
          roughness: 0.32,
          metalness: 0.08,
          emissive: 0x991b1b,
          emissiveIntensity: 0.16,
        }),
      );
      const destPinInnerMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }),
      );

      const guideVehicle = createAmbulanceMesh();
      guideVehicle.visible = false;
      scene.add(guideVehicle);

      let activeCurve: THREE.CurvePath<THREE.Vector3> | null = null;
      let vehicleProgress = 0;
      let routeDynamicMeshes: THREE.Mesh[] = [];
      let destHaloRing: THREE.Mesh | null = null;

      const rebuildRouteVisual = (route: CombinedEntranceRoute | null) => {
        for (const m of routeDynamicMeshes) {
          routeGroup.remove(m);
          m.geometry.dispose();
        }
        routeDynamicMeshes = [];
        activeCurve = null;
        destHaloRing = null;
        guideVehicle.visible = false;

        if (!route || route.local3DPath.length < 2) return;

        const splitIdx = Math.max(1, Math.min(route.gateSplitIndex, route.local3DPath.length - 1));
        const extRaw = route.local3DPath.slice(0, splitIdx + 1);
        const intRaw = route.local3DPath.slice(splitIdx);

        // Smooth Google Maps rounded-corner polyline (ZERO Catmull-Rom snake overshoot!)
        const extSmooth = sampleSmoothPath(extRaw, 10, 7.0);
        const intSmooth = sampleSmoothPath(intRaw, 10, 5.2);
        const fullSmooth = sampleSmoothPath(route.local3DPath, 10, 5.8);

        // Soft ambient drop shadow strip directly underneath route
        if (fullSmooth.length >= 2) {
          const { geometry: shadowGeo } = createPathRibbonGeometry(fullSmooth, 3.3, 0.2);
          const shadowMesh = new THREE.Mesh(shadowGeo, routeShadowMat);
          shadowMesh.renderOrder = 5;
          routeGroup.add(shadowMesh);
          routeDynamicMeshes.push(shadowMesh);
        }

        // External road Google Maps Blue ribbon (flat, crisp, sleek)
        if (extSmooth.length >= 2) {
          const { geometry } = createPathRibbonGeometry(extSmooth, 2.45, 0.25);
          const extMesh = new THREE.Mesh(geometry, extRibbonMat);
          extMesh.renderOrder = 6;
          routeGroup.add(extMesh);
          routeDynamicMeshes.push(extMesh);
        }

        // Internal campus Google Maps Blue ribbon (slightly slimmer for courtyard paths)
        if (intSmooth.length >= 2) {
          const { geometry } = createPathRibbonGeometry(intSmooth, 2.15, 0.27);
          const intMesh = new THREE.Mesh(geometry, intRibbonMat);
          intMesh.renderOrder = 7;
          routeGroup.add(intMesh);
          routeDynamicMeshes.push(intMesh);
        }

        // Clean circular rounded endcaps at start & gate junction so joints look seamlessly vector-drawn
        const startPt = fullSmooth[0];
        const gatePt = route.local3DPath[splitIdx];
        const destPt = route.local3DPath[route.local3DPath.length - 1];

        const addWaypointDot = (x: number, z: number, outerR: number, innerR: number, yPos: number) => {
          const outerDisc = new THREE.Mesh(new THREE.CircleGeometry(outerR, 28), capBorderMat);
          outerDisc.rotation.x = -Math.PI / 2;
          outerDisc.position.set(x, yPos, z);
          outerDisc.renderOrder = 8;
          routeGroup.add(outerDisc);
          routeDynamicMeshes.push(outerDisc);

          const innerDisc = new THREE.Mesh(new THREE.CircleGeometry(innerR, 28), capBlueMat);
          innerDisc.rotation.x = -Math.PI / 2;
          innerDisc.position.set(x, yPos + 0.02, z);
          innerDisc.renderOrder = 9;
          routeGroup.add(innerDisc);
          routeDynamicMeshes.push(innerDisc);
        };

        addWaypointDot(startPt.x, startPt.z, 1.55, 1.0, 0.29);
        addWaypointDot(gatePt.x, gatePt.z, 1.65, 1.08, 0.3);

        // Soft pulsing Google Maps blue ground halo + sculpted Google Red teardrop destination pin
        const destHalo = new THREE.Mesh(new THREE.CircleGeometry(4.2, 32), destHaloMat);
        destHalo.rotation.x = -Math.PI / 2;
        destHalo.position.set(destPt.x, 0.28, destPt.z);
        destHalo.renderOrder = 8;
        routeGroup.add(destHalo);
        routeDynamicMeshes.push(destHalo);
        destHaloRing = destHalo;

        // Ground dot directly beneath pin tip
        addWaypointDot(destPt.x, destPt.z, 1.4, 0.85, 0.3);

        // Sleek sculpted Google Maps Teardrop Pin (inverted cone tip + glossy head + crisp white center dot)
        const pinTip = new THREE.Mesh(new THREE.ConeGeometry(1.72, 3.3, 24), destPinRedMat);
        pinTip.rotation.x = Math.PI;
        pinTip.position.set(destPt.x, 2.75, destPt.z);
        pinTip.castShadow = true;
        routeGroup.add(pinTip);
        routeDynamicMeshes.push(pinTip);

        const pinHead = new THREE.Mesh(new THREE.SphereGeometry(1.9, 24, 18), destPinRedMat);
        pinHead.position.set(destPt.x, 4.95, destPt.z);
        pinHead.castShadow = true;
        routeGroup.add(pinHead);
        routeDynamicMeshes.push(pinHead);

        const pinDot = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 12), destPinInnerMat);
        pinDot.position.set(destPt.x, 5.02, destPt.z);
        pinDot.scale.set(1.0, 1.0, 1.15);
        routeGroup.add(pinDot);
        routeDynamicMeshes.push(pinDot);

        // Build exact piecewise-linear CurvePath along the smooth rounded polyline for the guide vehicle
        if (fullSmooth.length >= 2) {
          const curvePath = new THREE.CurvePath<THREE.Vector3>();
          for (let i = 0; i < fullSmooth.length - 1; i++) {
            const pA = fullSmooth[i];
            const pB = fullSmooth[i + 1];
            if (Math.hypot(pB.x - pA.x, pB.z - pA.z) > 0.05) {
              curvePath.add(
                new THREE.LineCurve3(
                  new THREE.Vector3(pA.x, 0.28, pA.z),
                  new THREE.Vector3(pB.x, 0.28, pB.z),
                ),
              );
            }
          }
          if (curvePath.curves.length > 0) {
            activeCurve = curvePath;
            vehicleProgress = 0.08;
            const startPos = activeCurve.getPointAt(vehicleProgress);
            const nextPos = activeCurve.getPointAt(Math.min(1, vehicleProgress + 0.01));
            guideVehicle.position.copy(startPos);
            guideVehicle.lookAt(nextPos.x, startPos.y, nextPos.z);
            guideVehicle.visible = true;
          }
        }
      };

      // ================================================================
      // 8. INTERACTION: RAYCAST CLICK TO SELECT BUILDING + CAMERA FLY-TO
      // ================================================================
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const groundHit = new THREE.Vector3();
      let downX = 0;
      let downY = 0;

      const onPointerDown = (e: PointerEvent) => {
        downX = e.clientX;
        downY = e.clientY;
      };

      const onPointerUp = (e: PointerEvent) => {
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);

        // "Pick origin on the 3D map" mode: convert the clicked ground point into
        // real WGS84 coordinates so the 2D map is no longer needed for this task.
        if (pickingOriginRef.current && onPickLatLngRef.current) {
          const hitGround = raycaster.ray.intersectPlane(groundPlane, groundHit);
          if (hitGround) {
            const { lat, lng } = localToLatLng(hitGround.x, hitGround.z);
            onPickLatLngRef.current(lat, lng);
          }
          return;
        }

        const hits = raycaster.intersectObjects(interactableMeshes, false);
        if (hits.length > 0) {
          const hitId = hits[0].object.userData.blockId as string | undefined;
          if (hitId) {
            onSelectBlockRef.current(hitId);
          }
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      // ================================================================
      // 9. RENDER LOOP (SOFTWARE-WEBGL SAFE: ON-DEMAND + PACED ANIMATION)
      // ================================================================
      let frameId = 0;
      let isFlying = false;
      let isAnimatingDrive = false;
      let isCinemaFlyover = false;
      let cinemaStartMs = 0;
      let cinemaDurationMs = 12000;
      let disposed = false;
      let renderBusy = false;
      let renderDirty = false;
      let lastTickTime = performance.now();
      let shaderElapsed = 0;
      let lastCameraEmit = 0;

      // Smooth Catmull-Rom 3D Cinema Drone path showcasing Cổng số 1, open-roof blocks, lush trees & Sông Đà
      const cinemaPosCurve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(-125, 62, 165),
          new THREE.Vector3(-35, 42, 128),
          new THREE.Vector3(68, 48, 86),
          new THREE.Vector3(96, 68, -42),
          new THREE.Vector3(-18, 92, -108),
          new THREE.Vector3(-118, 76, 38),
          new THREE.Vector3(-125, 62, 165),
        ],
        false,
        'catmullrom',
        0.5,
      );
      const cinemaLookCurve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(0, 10, 12),
          new THREE.Vector3(4, 14, 18),
          new THREE.Vector3(10, 12, 0),
          new THREE.Vector3(2, 12, -14),
          new THREE.Vector3(-8, 10, 4),
          new THREE.Vector3(-6, 12, 18),
          new THREE.Vector3(0, 10, 12),
        ],
        false,
        'catmullrom',
        0.5,
      );

      const emitCameraSync = (force = false) => {
        const now = performance.now();
        if (!force && now - lastCameraEmit < 110) return;
        lastCameraEmit = now;
        const cb = onCameraChangeRef.current;
        if (!cb) return;
        const geo = localToLatLng(controls.target.x, controls.target.z);
        const azimuthRad = Math.atan2(
          camera.position.x - controls.target.x,
          camera.position.z - controls.target.z,
        );
        // Campus frontage faces NW (+Z ≈ 325° geographic bearing)
        const bearingDeg = ((azimuthRad * 180) / Math.PI + 360) % 360;
        const distance = camera.position.distanceTo(controls.target);
        cb({ lat: geo.lat, lng: geo.lng, bearingDeg, distance });
      };

      const onContextLost = (e: Event) => {
        e.preventDefault();
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        onWebglContextLostRef.current?.();
      };
      const onContextRestored = () => {
        disposed = false;
        requestRender();
        onWebglContextRestoredRef.current?.();
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

      controls.addEventListener('start', () => {
        isFlying = false;
        isCinemaFlyover = false;
      });
      controls.addEventListener('change', () => {
        emitCameraSync(false);
        requestRender();
      });

      function afterDraw(cb: () => void) {
        if (disposed) return;
        // `renderer` is guaranteed non-null here (we returned earlier otherwise);
        // the local alias keeps TypeScript's narrowing inside this closure.
        const glRenderer = renderer as THREE.WebGLRenderer;
        const gl = glRenderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) {
              if (sync) gl.deleteSync(sync);
              return;
            }
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 75);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(cb, 80);
        }
      }

      const stepFrame = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.08, (now - lastTickTime) / 1000);
        lastTickTime = now;
        shaderElapsed += dt;

        let needsMoreFrames = false;

        // Smooth exponential-damping camera fly-to
        if (isFlying) {
          if (isSoftwareGl) {
            camera.position.copy(_camTargetPos);
            controls.target.copy(_camTargetLook);
            isFlying = false;
            emitCameraSync(true);
          } else {
            const alpha = 1 - Math.exp(-6.2 * dt);
            camera.position.lerp(_camTargetPos, alpha);
            controls.target.lerp(_camTargetLook, alpha);
            if (
              camera.position.distanceTo(_camTargetPos) < 0.6 &&
              controls.target.distanceTo(_camTargetLook) < 0.6
            ) {
              camera.position.copy(_camTargetPos);
              controls.target.copy(_camTargetLook);
              isFlying = false;
              emitCameraSync(true);
            } else {
              needsMoreFrames = true;
            }
          }
        }

        // Calm, silky Google Maps micro-chevron flow + soft destination halo pulse + guide vehicle
        if (activeCurve && (isAnimatingDrive || !isSoftwareGl)) {
          extChevronTex.offset.x -= dt * 0.48;
          intChevronTex.offset.x -= dt * 0.48;

          if (destHaloRing) {
            const s = 1 + 0.14 * Math.sin(shaderElapsed * 2.8);
            destHaloRing.scale.set(s, s, 1);
          }

          const speed = isAnimatingDrive ? 0.085 : 0.04;
          vehicleProgress += dt * speed;
          if (vehicleProgress >= 1) {
            if (isAnimatingDrive) {
              vehicleProgress = 1;
              isAnimatingDrive = false;
              onDriveFinishedRef.current?.();
            } else {
              vehicleProgress = 0;
            }
          }
          const t = Math.min(0.995, vehicleProgress);
          activeCurve.getPointAt(t, _scratchVec);
          activeCurve.getPointAt(Math.min(1, t + 0.012), _scratchNext);
          guideVehicle.position.copy(_scratchVec);
          guideVehicle.lookAt(_scratchNext.x, _scratchVec.y, _scratchNext.z);

          if (isAnimatingDrive) {
            _scratchDir.subVectors(_scratchNext, _scratchVec).normalize();
            _camTargetPos
              .copy(_scratchVec)
              .addScaledVector(_scratchDir, -28)
              .add(new THREE.Vector3(0, 15, 0));
            _camTargetLook
              .copy(_scratchVec)
              .addScaledVector(_scratchDir, 18)
              .add(new THREE.Vector3(0, 3, 0));
            const followAlpha = isSoftwareGl ? 0.45 : 1 - Math.exp(-4.5 * dt);
            camera.position.lerp(_camTargetPos, followAlpha);
            controls.target.lerp(_camTargetLook, followAlpha);
          }

          needsMoreFrames = true;
        }

        // Smooth 3D Cinema Drone Flyover (for live WebM 3D video recording)
        if (isCinemaFlyover) {
          const elapsed = now - cinemaStartMs;
          const rawT = Math.min(1, elapsed / Math.max(2000, cinemaDurationMs));
          // Ease-in-out cubic for cinematic acceleration/deceleration
          const easedT =
            rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
          cinemaPosCurve.getPointAt(easedT, _scratchVec);
          cinemaLookCurve.getPointAt(easedT, _scratchNext);
          camera.position.copy(_scratchVec);
          controls.target.copy(_scratchNext);
          if (rawT >= 1) {
            isCinemaFlyover = false;
            emitCameraSync(true);
          } else {
            needsMoreFrames = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (disposed) return;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      };

      function requestRender() {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        renderDirty = false;
        frameId = requestAnimationFrame(stepFrame);
      }

      const resizeObserver = new ResizeObserver(() => {
        if (!container || disposed) return;
        const nw = container.clientWidth;
        const nh = container.clientHeight;
        if (nw < 10 || nh < 10) return;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
        requestRender();
      });
      resizeObserver.observe(container);

      // Weather particle effects were removed on purpose: the scene always renders
      // in stable architectural lighting (day / golden hour / night).
      const applyAtmosphere = (mode: LightingMode3D) => {
        // Compute sun direction for physical Sky shader
        const sunVec = new THREE.Vector3();
        let fogColorHex = 0xcfe4fa;
        let baseFogDensity = 0.00095;

        if (mode === 'night') {
          physicalSky.visible = false;
          skyDome.visible = true;
          skyDomeMat.map = skyTextures.night;
          skyDomeMat.needsUpdate = true;
          nightStars.visible = true;
          fogColorHex = 0x081020;
          baseFogDensity = 0.00135;

          scene.environmentIntensity = 0.14;
          sunLight.color.setHex(0x60a5fa);
          sunLight.intensity = 0.28;
          sunLight.position.set(-120, 190, 140);
          hemiLight.color.setHex(0x1e3a8a);
          hemiLight.groundColor.setHex(0x090e1c);
          hemiLight.intensity = 0.22;
          renderer.toneMappingExposure = 0.92;

          // Illuminate warm hospital windows, street lamps, emergency signs & skybridges!
          for (const em of nightEmissiveMaterials) em.emissiveIntensity = 2.05;
          emergencySignMat.emissiveIntensity = 2.5;
          bridgeWallMat.emissiveIntensity = 0.58;
          lampBulbMat.emissiveIntensity = 3.8;
          nightPointLights.forEach((pl, i) => {
            pl.intensity = i === 2 ? 44 : 34;
          });
        } else if (mode === 'golden') {
          physicalSky.visible = true;
          skyDome.visible = false;
          nightStars.visible = false;

          const phi = THREE.MathUtils.degToRad(90 - 7.5);
          const theta = THREE.MathUtils.degToRad(138);
          sunVec.setFromSphericalCoords(1, phi, theta);
          skyUniforms['sunPosition'].value.copy(sunVec);
          skyUniforms['rayleigh'].value = 2.6;
          skyUniforms['mieCoefficient'].value = 0.018;

          scene.environmentIntensity = 0.58;
          fogColorHex = 0xf4cfa5;
          baseFogDensity = 0.0011;
          sunLight.color.setHex(0xffbe7b);
          sunLight.intensity = 1.65;
          sunLight.position.set(175, 88, 165);
          hemiLight.color.setHex(0xffe0b8);
          hemiLight.groundColor.setHex(0x7c6f64);
          hemiLight.intensity = 0.68;
          renderer.toneMappingExposure = 1.04;

          for (const em of nightEmissiveMaterials) em.emissiveIntensity = 0.55;
          emergencySignMat.emissiveIntensity = 1.25;
          bridgeWallMat.emissiveIntensity = 0.18;
          lampBulbMat.emissiveIntensity = 1.65;
          nightPointLights.forEach((pl) => {
            pl.intensity = 10;
          });
        } else {
          physicalSky.visible = true;
          skyDome.visible = false;
          nightStars.visible = false;

          const phi = THREE.MathUtils.degToRad(90 - 44);
          const theta = THREE.MathUtils.degToRad(215);
          sunVec.setFromSphericalCoords(1, phi, theta);
          skyUniforms['sunPosition'].value.copy(sunVec);
          skyUniforms['rayleigh'].value = 1.55;
          skyUniforms['mieCoefficient'].value = 0.005;

          scene.environmentIntensity = 0.78;
          fogColorHex = 0xd9e4e6;
          baseFogDensity = 0.00088;
          sunLight.color.setHex(0xffefd2);
          sunLight.intensity = 1.85;
          sunLight.position.set(-140, 215, 165);
          hemiLight.color.setHex(0xdfeaf0);
          hemiLight.groundColor.setHex(0x94a58a);
          hemiLight.intensity = 0.62;
          renderer.toneMappingExposure = 1.0;

          for (const em of nightEmissiveMaterials) em.emissiveIntensity = 0;
          emergencySignMat.emissiveIntensity = 0.25;
          bridgeWallMat.emissiveIntensity = 0;
          lampBulbMat.emissiveIntensity = 0.25;
          nightPointLights.forEach((pl) => {
            pl.intensity = 0;
          });
        }

        const finalDensity = baseFogDensity;
        scene.background = new THREE.Color(fogColorHex);
        scene.fog = new THREE.FogExp2(fogColorHex, finalDensity);
        requestRender();
      };

      // Expose imperative controllers to React props
      controllerRef.current = {
        flyTo: (pos, target) => {
          isAnimatingDrive = false;
          isCinemaFlyover = false;
          _camTargetPos.set(...pos);
          _camTargetLook.set(...target);
          isFlying = true;
          requestRender();
        },
        zoomBy: (factor) => {
          isAnimatingDrive = false;
          isCinemaFlyover = false;
          const offset = camera.position.clone().sub(controls.target);
          const nextDist = THREE.MathUtils.clamp(offset.length() * factor, 32, 440);
          offset.setLength(nextDist);
          _camTargetPos.copy(controls.target).add(offset);
          _camTargetLook.copy(controls.target);
          isFlying = true;
          requestRender();
        },
        resetNorth: () => {
          isAnimatingDrive = false;
          isCinemaFlyover = false;
          const dist = Math.max(70, camera.position.distanceTo(controls.target));
          _camTargetLook.copy(controls.target);
          _camTargetPos.set(controls.target.x, controls.target.y + dist * 0.56, controls.target.z + dist * 0.82);
          isFlying = true;
          requestRender();
        },
        syncToLatLng: (lat, lng) => {
          const loc = latLngToLocal(lat, lng);
          if (Math.abs(loc.x) > 380 || Math.abs(loc.z) > 380) return;
          isCinemaFlyover = false;
          const offset = camera.position.clone().sub(controls.target);
          _camTargetLook.set(loc.x, 4, loc.z);
          _camTargetPos.set(loc.x + offset.x, Math.max(28, offset.y), loc.z + offset.z);
          isFlying = true;
          requestRender();
        },
        setSelectedBlock: (id) => {
          for (const [bId, ring] of selectionRings.entries()) {
            ring.visible = bId === id;
          }
          requestRender();
        },
        setRoute: (route) => {
          rebuildRouteVisual(route);
          requestRender();
        },
        setGreenery: (visible) => {
          greeneryGroup.visible = visible;
          requestRender();
        },
        setAtmosphere: (mode) => {
          applyAtmosphere(mode);
        },
        setDriveMode: (active) => {
          isCinemaFlyover = false;
          isAnimatingDrive = active && Boolean(activeCurve);
          if (isAnimatingDrive) {
            vehicleProgress = 0.02;
            isFlying = false;
          }
          requestRender();
        },
        capture: () => {
          renderer.render(scene, camera);
          return renderer.domElement.toDataURL('image/png');
        },
        getCanvas: () => renderer.domElement,
        startCinemaFlyover: (durationMs = 12000) => {
          isAnimatingDrive = false;
          isFlying = false;
          cinemaDurationMs = durationMs;
          cinemaStartMs = performance.now();
          isCinemaFlyover = true;
          requestRender();
        },
        stopCinemaFlyover: () => {
          isCinemaFlyover = false;
          requestRender();
        },
      };

      // Sync initial props immediately
      controllerRef.current.setGreenery(showGreenery);
      controllerRef.current.setAtmosphere(lightingMode);
      controllerRef.current.setSelectedBlock(selectedBlockId);
      controllerRef.current.setRoute(activeRoute);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      emitCameraSync(true);
      requestRender();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        controls.dispose();
        for (const m of routeDynamicMeshes) m.geometry.dispose();
        for (const g of geometriesToDispose) g.dispose();
        for (const m of materialsToDispose) m.dispose();
        for (const t of texturesToDispose) t.dispose();
        physicalSky.geometry.dispose();
        physicalSky.material.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        controllerRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [webglRetryKey]);

    // React prop -> Three.js imperative updates (never tears down WebGL!)
    useEffect(() => {
      controllerRef.current?.setSelectedBlock(selectedBlockId);
    }, [selectedBlockId]);

    useEffect(() => {
      controllerRef.current?.setRoute(activeRoute);
    }, [activeRoute]);

    useEffect(() => {
      controllerRef.current?.setGreenery(showGreenery);
    }, [showGreenery]);

    useEffect(() => {
      controllerRef.current?.setAtmosphere(lightingMode);
    }, [lightingMode]);

    useEffect(() => {
      controllerRef.current?.setDriveMode(driveAlongRoute);
    }, [driveAlongRoute]);

    return (
      <div
        ref={mountRef}
        data-testid="hospital-3d-viewport"
        className={`w-full h-full relative bg-[#cfe4fa] dark:bg-slate-950 ${
          pickingOrigin ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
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
