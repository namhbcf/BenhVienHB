import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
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
import { CAMPUS_GEO_ORIGIN } from '../utils/geoProjection';
import { getLocalCoordsForTileCorners } from '../services/realWorldData';
import type { CombinedEntranceRoute } from '../utils/campusRouting';
import {
  createAsphaltTexture,
  createFacadeHeaderSignTexture,
  createGateArchTexture,
  createGateTurnArrowsTexture,
  createHospitalFacadeTexture,
  createHospitalHeroBannerTexture,
  createLiveSatelliteGroundTexture,
  createRoadMarkingTexture,
  createRoofCodeTexture,
  createRouteChevronTexture,
  createSkyDomeTexture,
  createStarPlazaTexture,
  createTerracottaRoofTexture,
  createVerticalEdgeSignTexture,
} from './textures';

export interface HospitalScene3DHandle {
  flyToPreset: (presetId: string) => void;
  focusBlock: (blockId: string) => void;
  captureScreenshot: () => string | null;
}

export type LightingMode3D = 'day' | 'golden' | 'night';

interface HospitalScene3DProps {
  selectedBlockId: string | null;
  onSelectBlock: (blockId: string | null) => void;
  activeRoute: CombinedEntranceRoute | null;
  showGreenery: boolean;
  showRoofCutaway: boolean;
  showRoofLabels: boolean;
  showSatelliteGround: boolean;
  lightingMode: LightingMode3D;
  driveAlongRoute: boolean;
  onDriveFinished?: () => void;
  onSatelliteStatus?: (live: boolean) => void;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _scratchVec = new THREE.Vector3();
const _scratchNext = new THREE.Vector3();
const _scratchDir = new THREE.Vector3();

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
 * Create a sloped 4-sided hipped roof geometry matching Vietnamese provincial hospital roofs.
 */
function createHippedRoofGeometry(w: number, d: number, h: number): THREE.BufferGeometry {
  const hw = w / 2 + 0.75;
  const hd = d / 2 + 0.75;
  const ridgeHalfW = Math.max(0.4, hw - hd * 0.65);

  const positions = new Float32Array([
    // Bottom perimeter: 0:(-hw,0,hd), 1:(hw,0,hd), 2:(hw,0,-hd), 3:(-hw,0,-hd)
    // Ridge: 4:(-ridgeHalfW,h,0), 5:(ridgeHalfW,h,0)
    // Front (+Z) slope
    -hw, 0, hd,  hw, 0, hd,  ridgeHalfW, h, 0,
    -hw, 0, hd,  ridgeHalfW, h, 0,  -ridgeHalfW, h, 0,
    // Back (-Z) slope
    hw, 0, -hd,  -hw, 0, -hd,  -ridgeHalfW, h, 0,
    hw, 0, -hd,  -ridgeHalfW, h, 0,  ridgeHalfW, h, 0,
    // Right (+X) hip
    hw, 0, hd,  hw, 0, -hd,  ridgeHalfW, h, 0,
    // Left (-X) hip
    -hw, 0, -hd,  -hw, 0, hd,  -ridgeHalfW, h, 0,
  ]);

  const uvs = new Float32Array([
    0, 0, 1, 0, 0.85, 1,
    0, 0, 0.85, 1, 0.15, 1,
    0, 0, 1, 0, 0.85, 1,
    0, 0, 0.85, 1, 0.15, 1,
    0, 0, 1, 0, 0.5, 1,
    0, 0, 1, 0, 0.5, 1,
  ]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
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

/**
 * Create a multi-tiered broadleaf tree or palm tree (composite 3-5 part mesh, grounded at y=0).
 */
function createBroadleafTree(scale = 1, tint = 0): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.9 });
  const leafColor = new THREE.Color(0x2f8f46).offsetHSL(tint * 0.03, 0, tint * 0.05);
  const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.78 });
  const leafHighlightMat = new THREE.MeshStandardMaterial({
    color: leafColor.clone().offsetHSL(0.015, 0.04, 0.08),
    roughness: 0.72,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 2.4, 7), trunkMat);
  trunk.position.y = 1.2;
  g.add(trunk);

  const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 1), leafMat);
  crown1.position.set(0, 3.3, 0);
  crown1.scale.set(1.05, 0.88, 1.05);
  g.add(crown1);

  const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 1), leafHighlightMat);
  crown2.position.set(0.6, 4.1, 0.4);
  g.add(crown2);

  const crown3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2, 1), leafMat);
  crown3.position.set(-0.65, 3.8, -0.35);
  g.add(crown3);

  g.scale.setScalar(scale);
  return g;
}

function createPalmTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5c42, roughness: 0.88 });
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x368c44,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 5.2, 7), trunkMat);
  trunk.position.y = 2.6;
  g.add(trunk);

  const frondGeo = new THREE.ConeGeometry(0.55, 3.2, 4);
  frondGeo.translate(0, 1.6, 0);
  for (let i = 0; i < 6; i++) {
    const frond = new THREE.Mesh(frondGeo, frondMat);
    frond.position.y = 5.1;
    frond.rotation.y = (i * Math.PI * 2) / 6;
    frond.rotation.z = 1.15;
    g.add(frond);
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

    let dx = next.x - prev.x;
    let dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;

    // Perpendicular right vector in XZ plane
    const px = -dz;
    const pz = dx;

    positions.push(curr.x - px * halfW, y, curr.z - pz * halfW);
    positions.push(curr.x + px * halfW, y, curr.z + pz * halfW);

    const u = accumDist / 8.5;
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
 * Smoothly subdivide a polyline with Catmull-Rom interpolation for graceful road curves.
 */
function sampleSmoothPath(
  rawPoints: { x: number; z: number }[],
  samplesPerSegment = 6,
): { x: number; z: number }[] {
  if (rawPoints.length < 3) return rawPoints;
  const vecs = rawPoints.map((p) => new THREE.Vector3(p.x, 0, p.z));
  const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', 0.35);
  const count = Math.min(220, Math.max(24, (rawPoints.length - 1) * samplesPerSegment));
  return curve.getPoints(count).map((v) => ({ x: v.x, z: v.z }));
}

export const HospitalScene3D = forwardRef<HospitalScene3DHandle, HospitalScene3DProps>(
  function HospitalScene3D(
    {
      selectedBlockId,
      onSelectBlock,
      activeRoute,
      showGreenery,
      showRoofCutaway,
      showRoofLabels,
      showSatelliteGround,
      lightingMode,
      driveAlongRoute,
      onDriveFinished,
      onSatelliteStatus,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);

    // Keep live props accessible inside imperative Three.js loop without remounting WebGL
    const onSelectBlockRef = useRef(onSelectBlock);
    onSelectBlockRef.current = onSelectBlock;
    const onDriveFinishedRef = useRef(onDriveFinished);
    onDriveFinishedRef.current = onDriveFinished;
    const onSatelliteStatusRef = useRef(onSatelliteStatus);
    onSatelliteStatusRef.current = onSatelliteStatus;
    const driveAlongRouteRef = useRef(driveAlongRoute);
    driveAlongRouteRef.current = driveAlongRoute;

    const controllerRef = useRef<{
      flyTo: (pos: [number, number, number], target: [number, number, number]) => void;
      setSelectedBlock: (id: string | null) => void;
      setRoute: (route: CombinedEntranceRoute | null) => void;
      setGreenery: (visible: boolean) => void;
      setRoofCutaway: (cut: boolean) => void;
      setRoofLabels: (visible: boolean) => void;
      setSatelliteGround: (visible: boolean) => void;
      setLighting: (mode: LightingMode3D) => void;
      setDriveMode: (active: boolean) => void;
      capture: () => string | null;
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
          const h = b.floors * 3.8;
          controllerRef.current.flyTo(
            [b.x - 28, Math.max(26, h + 24), b.z + 46],
            [b.x, h * 0.45, b.z],
          );
        }
      },
      captureScreenshot: () => controllerRef.current?.capture() ?? null,
    }));

    // Mount Three.js scene ONCE
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xdbeafe);
      scene.fog = new THREE.Fog(0xdbeafe, 260, 740);

      const camera = new THREE.PerspectiveCamera(42, width / height, 1, 1200);
      const initialPreset = CAMERA_PRESETS[0];
      camera.position.set(...initialPreset.position);

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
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
      const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x9ab094, 0.85);
      scene.add(hemiLight);

      const sunLight = new THREE.DirectionalLight(0xfff5e4, 1.45);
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

      const fillLight = new THREE.DirectionalLight(0xc7e0ff, 0.42);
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
      // 1. REAL ESRI SATELLITE GROUND DRAPE, ATMOSPHERIC SKY DOME & SÔNG ĐÀ
      // ================================================================
      const skyTextures = {
        day: trackTex(createSkyDomeTexture('day', maxAniso)),
        golden: trackTex(createSkyDomeTexture('golden', maxAniso)),
        night: trackTex(createSkyDomeTexture('night', maxAniso)),
      };
      const skyDomeMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: skyTextures.day,
          side: THREE.BackSide,
          depthWrite: false,
          fog: false,
        }),
      );
      const skyDome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(760, 24, 16)),
        skyDomeMat,
      );
      scene.add(skyDome);

      // Outer valley base plane beyond the 840m satellite tile square
      const terrainMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xb7cbb0, roughness: 0.95 }),
      );
      const terrain = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1600, 1600)), terrainMat);
      terrain.rotation.x = -Math.PI / 2;
      terrain.position.y = -0.22;
      terrain.receiveShadow = true;
      scene.add(terrain);

      // Real 1:1 Esri World Imagery satellite terrain plane (840m x 840m centered on campus)
      const SAT_PLANE_SIZE = 840;
      let satRenderTrigger: (() => void) | null = null;
      const satGroundTex = trackTex(
        createLiveSatelliteGroundTexture(
          SAT_PLANE_SIZE,
          maxAniso,
          getLocalCoordsForTileCorners,
          CAMPUS_GEO_ORIGIN.lat,
          CAMPUS_GEO_ORIGIN.lng,
          (ok) => {
            onSatelliteStatusRef.current?.(ok);
            satRenderTrigger?.();
          },
        ),
      );
      const satGroundMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: satGroundTex,
          roughness: 0.92,
          metalness: 0.02,
        }),
      );
      const satGroundPlane = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(SAT_PLANE_SIZE, SAT_PLANE_SIZE)),
        satGroundMat,
      );
      satGroundPlane.rotation.x = -Math.PI / 2;
      satGroundPlane.position.y = -0.06;
      satGroundPlane.receiveShadow = true;
      scene.add(satGroundPlane);

      // Distant Hòa Bình green mountain silhouettes behind & across Sông Đà
      const hillMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x9ab8a0, roughness: 0.96 }),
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

      // Translucent shimmering water sheen over Sông Đà (aligns with real satellite river channel)
      const riverMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x2c7a8f,
          roughness: 0.2,
          metalness: 0.28,
          transparent: true,
          opacity: 0.34,
        }),
      );
      const river = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(960, 130)), riverMat);
      river.rotation.x = -Math.PI / 2;
      river.position.set(0, -0.02, 290);
      scene.add(river);

      const asphaltTex = trackTex(createAsphaltTexture('#4b5563', maxAniso));
      const internalAsphaltTex = trackTex(createAsphaltTexture('#586373', maxAniso));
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
        new THREE.MeshStandardMaterial({ color: 0x98c98a, roughness: 0.92 }),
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

      // === ĐƯỜNG CÙ CHÍNH LAN (28m wide hospital frontage boulevard, trimmed to real campus frontage x ∈ [-154..+126] so it blends cleanly into real OSM roads & satellite outside) ===
      const cclSidewalkN = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(280, 0.2, 5.2)), sidewalkMat);
      cclSidewalkN.position.set(-14, 0.08, 146.4);
      scene.add(cclSidewalkN);

      const cclSidewalkS = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(280, 0.2, 5.8)), sidewalkMat);
      cclSidewalkS.position.set(-14, 0.08, 113.0);
      cclSidewalkS.receiveShadow = true;
      scene.add(cclSidewalkS);

      const cclRoad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(280, 0.14, 28)), asphaltMat);
      cclRoad.position.set(-14, 0.04, 130);
      cclRoad.receiveShadow = true;
      scene.add(cclRoad);

      // Landscaped center median on Đường Cù Chính Lan WITH EXACT MEDIAN OPENINGS at Cổng 1 (-14..+8) & Cổng 2 (+68..+88)!
      const medianSegments: [number, number][] = [
        [-120, -16],
        [8, 66],
        [88, 122],
      ];
      const medianCurbMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 }));
      const medianGrassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4d9c5a, roughness: 0.9 }));
      for (const [x1, x2] of medianSegments) {
        const len = x2 - x1;
        const cx = (x1 + x2) / 2;
        const curb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, 0.28, 2.1)), medianCurbMat);
        curb.position.set(cx, 0.16, 130);
        scene.add(curb);
        const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len - 1.2, 0.34, 1.3)), medianGrassMat);
        strip.position.set(cx, 0.18, 130);
        scene.add(strip);
      }

      // Dashed white lane dividers on both carriageways of Đường Cù Chính Lan frontage
      for (let x = -144; x <= 118; x += 14) {
        if (Math.abs(x + 144) < 12) continue;
        for (const lz of [123, 137]) {
          const dash = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(6.5, 0.32)), laneWhiteMat);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(x, 0.13, lz);
          scene.add(dash);
        }
      }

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

      addRoadLabel('← HƯỚNG ĐI HÀ NỘI', -76, 137, 40, 5.2);
      addRoadLabel('ĐƯỜNG CÙ CHÍNH LAN', 16, 137, 42, 5.2);
      addRoadLabel('HƯỚNG TT PHƯỜNG HÒA BÌNH →', 88, 137, 48, 4.8);
      addRoadLabel('CỔNG SỐ 1', -5, 118.5, 19, 3.8, 0, '#ffffff', '#dc2626');
      addRoadLabel('CỔNG SỐ 2', 77, 118.5, 17, 3.6, 0, '#ffffff', '#0369a1');

      // Red curved turn-in arrows painted on Đường Cù Chính Lan right at Cổng 1 & Cổng 2!
      const turnArrowTex = trackTex(createGateTurnArrowsTexture(maxAniso));
      const turnArrowMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: turnArrowTex,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
        }),
      );
      for (const gx of [-5, 77]) {
        const arrowPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(24, 12)), turnArrowMat);
        arrowPlane.rotation.x = -Math.PI / 2;
        arrowPlane.position.set(gx, 0.16, 125.5);
        scene.add(arrowPlane);
      }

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
      const campusBase = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(208, 0.16, 214)),
        internalAsphaltMat,
      );
      campusBase.position.set(0, 0.04, 0);
      campusBase.receiveShadow = true;
      scene.add(campusBase);

      // Flared asphalt entrance aprons bridging Đường Cù Chính Lan -> Cổng 1 & Cổng 2
      for (const gx of [-5, 77]) {
        const apron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22, 0.16, 16)), internalAsphaltMat);
        apron.position.set(gx, 0.06, 110);
        scene.add(apron);
        // Crosswalk stripes right at gate entrance
        for (let sx = -7.5; sx <= 7.5; sx += 2.2) {
          const stripe = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.1, 4.2)), laneWhiteMat);
          stripe.rotation.x = -Math.PI / 2;
          stripe.position.set(gx + sx, 0.16, 111.5);
          scene.add(stripe);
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

      // Dashed internal road centerlines for clear avenue hierarchy
      for (const rz of [80, 31, -11, -49, -100]) {
        for (let x = -92; x <= 74; x += 11) {
          if (rz === 80 && Math.abs(x + 5) < 12) continue;
          const d = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5, 0.24)), laneWhiteMat);
          d.rotation.x = -Math.PI / 2;
          d.position.set(x, 0.14, rz);
          scene.add(d);
        }
      }
      for (const rx of [-96, 77]) {
        for (let z = -94; z <= 76; z += 11) {
          const d = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.24, 5)), laneWhiteMat);
          d.rotation.x = -Math.PI / 2;
          d.position.set(rx, 0.14, z);
          scene.add(d);
        }
      }

      addRoadLabel('ĐƯỜNG VÀNH ĐAI PHỤC VỤ TANG LỄ', -8, -100, 56, 3.6, 0, '#e2e8f0');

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

      // Perimeter low hospital fence along frontage (with gaps for Gate 1 & Gate 2)
      const fenceWallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 }));
      const fenceSegments: [number, number][] = [
        [-104, -14],
        [4, 70],
        [84, 104],
      ];
      for (const [fx1, fx2] of fenceSegments) {
        const w = fx2 - fx1;
        const fence = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 1.5, 0.4)), fenceWallMat);
        fence.position.set((fx1 + fx2) / 2, 0.9, 106.5);
        scene.add(fence);
      }

      // ================================================================
      // 3. ALL 33 HOSPITAL BUILDINGS WITH VERTICAL STANDING-EDGE SIGNAGE
      // ================================================================
      const wallWhiteMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.62, metalness: 0.04 }),
      );
      const plinthMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 }),
      );
      const glassWindowMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1d5b85,
          roughness: 0.16,
          metalness: 0.42,
        }),
      );
      const roofTex = trackTex(createTerracottaRoofTexture(maxAniso));
      const terracottaMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: roofTex,
          roughness: 0.72,
          metalness: 0.05,
        }),
      );
      const shedRoofMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x6483a1, roughness: 0.55, metalness: 0.2 }),
      );
      const flatRoofMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.82 }),
      );
      const canopyMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xe05d44, roughness: 0.52 }),
      );
      const redCrossMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }),
      );

      const interactableMeshes: THREE.Object3D[] = [];
      const roofGroups: THREE.Object3D[] = [];
      const roofLabelMeshes: THREE.Object3D[] = [];
      const selectionRings = new Map<string, THREE.Mesh>();

      const buildHospitalBlock = (block: HospitalBlock) => {
        const group = new THREE.Group();
        group.position.set(block.x, 0.25, block.z);
        group.userData.blockId = block.id;

        const floorH = block.floors >= 4 ? 3.55 : block.floors === 1 && block.roofType === 'shed' ? 3.2 : 3.7;
        const bodyH = block.floors * floorH;

        // 1. Granite plinth base
        const plinth = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(block.w + 0.5, 0.5, block.d + 0.5)),
          plinthMat,
        );
        plinth.position.y = 0.25;
        plinth.receiveShadow = true;
        group.add(plinth);

        if (block.roofType === 'shed' && block.floors === 1) {
          // Open covered parking shed (PKK, PKC1, PKC2) with steel columns & blue corrugated canopy
          const colMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.4 }));
          const colsX = Math.max(2, Math.round(block.w / 8));
          const colsZ = Math.max(2, Math.round(block.d / 7));
          const colGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.2, bodyH, 8));
          for (let ix = 0; ix < colsX; ix++) {
            for (let iz = 0; iz < colsZ; iz++) {
              const cx = -block.w / 2 + 1 + (ix / Math.max(1, colsX - 1)) * (block.w - 2);
              const cz = -block.d / 2 + 1 + (iz / Math.max(1, colsZ - 1)) * (block.d - 2);
              const col = new THREE.Mesh(colGeo, colMat);
              col.position.set(cx, 0.5 + bodyH / 2, cz);
              group.add(col);
            }
          }
          const shedRoof = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(block.w + 0.8, 0.45, block.d + 0.8)),
            shedRoofMat,
          );
          shedRoof.position.y = 0.5 + bodyH;
          shedRoof.castShadow = !isSoftwareGl;
          shedRoof.userData.blockId = block.id;
          group.add(shedRoof);
          interactableMeshes.push(shedRoof);
        } else {
          // 2. Photorealistic architectural wall volume with real mullioned windows, balcony rails & AC units
          const frontFacadeTex = trackTex(
            createHospitalFacadeTexture(block.floors, block.w, block.category, maxAniso),
          );
          const sideFacadeTex = trackTex(
            createHospitalFacadeTexture(block.floors, block.d, block.category, maxAniso),
          );
          const frontFacadeMat = trackMat(
            new THREE.MeshStandardMaterial({
              map: frontFacadeTex,
              roughness: 0.58,
              metalness: 0.08,
            }),
          );
          const sideFacadeMat = trackMat(
            new THREE.MeshStandardMaterial({
              map: sideFacadeTex,
              roughness: 0.58,
              metalness: 0.08,
            }),
          );
          const bodyMesh = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(block.w, bodyH, block.d)),
            [
              sideFacadeMat,
              sideFacadeMat,
              wallWhiteMat,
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

          // 3. Architectural protruding concrete floor slab ledges (real 3D depth & shadow lines!)
          for (let f = 0; f < block.floors; f++) {
            const fy = 0.5 + f * floorH;
            const slab = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(block.w + 0.45, 0.24, block.d + 0.45)),
              wallWhiteMat,
            );
            slab.position.y = fy + floorH - 0.1;
            group.add(slab);
          }

          // 4. Vertical structural corner & bay pilasters (frames facades cleanly)
          const pilasterGeo = trackGeo(new THREE.BoxGeometry(0.55, bodyH + 0.1, 0.55));
          const pCountX = Math.max(2, Math.round(block.w / 12) + 1);
          for (let i = 0; i < pCountX; i++) {
            const px = -block.w / 2 + (i / (pCountX - 1)) * block.w;
            for (const sz of [-1, 1]) {
              const pil = new THREE.Mesh(pilasterGeo, wallWhiteMat);
              pil.position.set(px, 0.5 + bodyH / 2, sz * (block.d / 2));
              group.add(pil);
            }
          }

          // 5. Entrance canopy porch on front (+Z) face for clinical/admin buildings
          if (block.category === 'clinical' || block.category === 'admin') {
            const canopyW = Math.min(10, block.w * 0.34);
            const canopy = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(canopyW, 0.35, 3.0)),
              canopyMat,
            );
            canopy.position.set(0, 3.3, block.d / 2 + 1.45);
            group.add(canopy);
            for (const cx of [-canopyW / 2 + 0.5, canopyW / 2 - 0.5]) {
              const post = new THREE.Mesh(
                trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 2.8, 8)),
                wallWhiteMat,
              );
              post.position.set(cx, 1.9, block.d / 2 + 2.65);
              group.add(post);
            }
          }

          // Hero medical cross + main hospital banner on Nhà B3!
          if (block.id === 'B3') {
            const crossV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 2.2, 0.22)), redCrossMat);
            crossV.position.set(0, 4.9, block.d / 2 + 0.32);
            group.add(crossV);
            const crossH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.7, 0.22)), redCrossMat);
            crossH.position.set(0, 4.9, block.d / 2 + 0.32);
            group.add(crossH);

            const heroTex = trackTex(createHospitalHeroBannerTexture(maxAniso));
            const heroMat = trackMat(new THREE.MeshBasicMaterial({ map: heroTex }));
            const heroBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(28, 3.6)), heroMat);
            heroBoard.position.set(0, 0.5 + bodyH + 2.0, block.d / 2 + 0.55);
            group.add(heroBoard);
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

          // Standing vertical plaque height scaled naturally to building storeys
          const plaqueH = Math.min(bodyH * 0.84, block.floors >= 4 ? 8.6 : block.floors >= 2 ? 5.8 : 3.2);
          const plaqueW = plaqueH * 0.68;
          const plaqueY = 0.5 + bodyH - plaqueH / 2 - 0.3;

          // Mount vertical standing-edge plaques on BOTH left (-X) and right (+X) vertical standing walls!
          const sidePlaqueGeo = trackGeo(new THREE.BoxGeometry(0.28, plaqueH, plaqueW));
          const leftPlaque = new THREE.Mesh(sidePlaqueGeo, [
            signBackMat,
            vertSignMat, // -X outward face
            signBackMat,
            signBackMat,
            signBackMat,
            signBackMat,
          ]);
          leftPlaque.position.set(-block.w / 2 - 0.16, plaqueY, block.d * 0.22);
          group.add(leftPlaque);

          const rightPlaque = new THREE.Mesh(sidePlaqueGeo, [
            vertSignMat, // +X outward face
            signBackMat,
            signBackMat,
            signBackMat,
            signBackMat,
            signBackMat,
          ]);
          rightPlaque.position.set(block.w / 2 + 0.16, plaqueY, block.d * 0.22);
          group.add(rightPlaque);

          // ALSO mount a vertical standing corner plaque on the front (+Z) vertical corner pier
          // AND a crisp horizontal facade parapet signboard on the front (+Z) & rear (-Z) walls!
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
            frontCorner.position.set(-block.w / 2 + plaqueW / 2 + 0.5, plaqueY, block.d / 2 + 0.18);
            group.add(frontCorner);
          }

          // Horizontal facade parapet sign centered on upper front (+Z) wall
          const hdrW = Math.min(block.w * 0.58, block.w >= 34 ? 16.0 : 10.5);
          const hdrH = hdrW * 0.25;
          const hdrTex = trackTex(
            createFacadeHeaderSignTexture(block.code, block.shortTitle, block.category, maxAniso),
          );
          const hdrMat = trackMat(
            new THREE.MeshBasicMaterial({ map: hdrTex }),
          );
          const frontHdr = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(hdrW, hdrH)), hdrMat);
          frontHdr.position.set(
            block.w >= 16 ? plaqueW * 0.35 : 0,
            0.5 + bodyH - hdrH / 2 - 0.15,
            block.d / 2 + 0.28,
          );
          group.add(frontHdr);

          // Rear (-Z) vertical face sign so orbiting behind also shows building identity
          const rearHdr = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(hdrW, hdrH)), hdrMat);
          rearHdr.rotation.y = Math.PI;
          rearHdr.position.set(0, 0.5 + bodyH - hdrH / 2 - 0.15, -block.d / 2 - 0.28);
          group.add(rearHdr);

          // 7. Roof group (can lift/hide cleanly when "Mở mái" is toggled!)
          const roofGroup = new THREE.Group();
          roofGroup.position.y = 0.5 + bodyH;
          if (block.roofType === 'hipped') {
            const roofH = Math.min(4.6, Math.max(2.2, Math.min(block.w, block.d) * 0.22));
            const hipMesh = new THREE.Mesh(
              trackGeo(createHippedRoofGeometry(block.w, block.d, roofH)),
              terracottaMat,
            );
            hipMesh.castShadow = !isSoftwareGl;
            hipMesh.receiveShadow = true;
            hipMesh.userData.blockId = block.id;
            roofGroup.add(hipMesh);
            interactableMeshes.push(hipMesh);

            // Subtle crisp roof plan-view code stamp on top ridge
            const roofStampTex = trackTex(
              createRoofCodeTexture(block.code, block.floors, true, maxAniso),
            );
            const roofStamp = new THREE.Mesh(
              trackGeo(new THREE.PlaneGeometry(Math.min(12, block.w * 0.45), Math.min(6, block.d * 0.42))),
              trackMat(
                new THREE.MeshBasicMaterial({
                  map: roofStampTex,
                  transparent: true,
                  depthWrite: false,
                }),
              ),
            );
            roofStamp.rotation.x = -Math.PI / 2;
            roofStamp.position.y = roofH + 0.18;
            roofGroup.add(roofStamp);
            roofLabelMeshes.push(roofStamp);
          } else {
            // Flat roof with parapet wall & HVAC penthouse box
            const roofSlab = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(block.w + 0.4, 0.45, block.d + 0.4)),
              flatRoofMat,
            );
            roofSlab.position.y = 0.22;
            roofSlab.userData.blockId = block.id;
            roofGroup.add(roofSlab);
            interactableMeshes.push(roofSlab);

            if (block.id === 'TN') {
              // Twin cylindrical 200 m³ water storage tanks on TN!
              const tankMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45, metalness: 0.35 }));
              for (const tx of [-4.2, 4.2]) {
                const tank = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.4, 3.4, 4.2, 18)), tankMat);
                tank.position.set(tx, 2.3, 0);
                roofGroup.add(tank);
              }
            } else if (block.floors >= 2) {
              // Realistic elevator machine penthouse & stainless-steel rooftop water tanks
              const penthouse = new THREE.Mesh(
                trackGeo(new THREE.BoxGeometry(Math.min(6, block.w * 0.22), 2.1, Math.min(5, block.d * 0.32))),
                wallWhiteMat,
              );
              penthouse.position.set(-block.w * 0.22, 1.35, -block.d * 0.12);
              roofGroup.add(penthouse);

              const inoxMat = trackMat(
                new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.28, metalness: 0.72 }),
              );
              const tank = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.85, 0.85, 1.8, 12)), inoxMat);
              tank.position.set(block.w * 0.26, 1.3, -block.d * 0.15);
              roofGroup.add(tank);
            }

            const roofStampTex = trackTex(
              createRoofCodeTexture(block.code, block.floors, false, maxAniso),
            );
            const roofStamp = new THREE.Mesh(
              trackGeo(new THREE.PlaneGeometry(Math.min(11, block.w * 0.65), Math.min(5.5, block.d * 0.65))),
              trackMat(
                new THREE.MeshBasicMaterial({
                  map: roofStampTex,
                  transparent: true,
                  depthWrite: false,
                }),
              ),
            );
            roofStamp.rotation.x = -Math.PI / 2;
            roofStamp.position.y = 0.6;
            roofGroup.add(roofStamp);
            roofLabelMeshes.push(roofStamp);
          }
          group.add(roofGroup);
          roofGroups.push(roofGroup);
        }

        // For single-storey sheds, also add a crisp standing fascia sign + rooftop stamp
        if (block.roofType === 'shed' && block.floors === 1) {
          const hdrTex = trackTex(
            createFacadeHeaderSignTexture(block.code, block.shortTitle, block.category, maxAniso),
          );
          const hdrMat = trackMat(new THREE.MeshStandardMaterial({ map: hdrTex, roughness: 0.45 }));
          const signW = Math.min(block.w * 0.55, 11);
          const signH = signW * 0.25;
          const shedSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(signW, signH)), hdrMat);
          shedSign.position.set(0, 0.5 + bodyH + 0.05, block.d / 2 + 0.46);
          group.add(shedSign);

          const roofStampTex = trackTex(createRoofCodeTexture(block.code, 1, true, maxAniso));
          const roofStamp = new THREE.Mesh(
            trackGeo(new THREE.PlaneGeometry(Math.min(10, block.w * 0.55), Math.min(5, block.d * 0.55))),
            trackMat(new THREE.MeshBasicMaterial({ map: roofStampTex, transparent: true, depthWrite: false })),
          );
          roofStamp.rotation.x = -Math.PI / 2;
          roofStamp.position.y = 0.5 + bodyH + 0.32;
          group.add(roofStamp);
          roofLabelMeshes.push(roofStamp);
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

      for (const block of HOSPITAL_BLOCKS) {
        buildHospitalBlock(block);
      }

      // ================================================================
      // 4. ELEVATED SKYBRIDGES ("ĐƯỜNG CẦU" — T-SHAPED B3-B8-B6 + B8-B7 + B6-B7 + B7-B9)
      // ================================================================
      const bridgeWallMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xe2f1fa, roughness: 0.22, metalness: 0.2 }),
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
          color: 0x475569,
          roughness: 0.9,
          transparent: true,
          opacity: 0.78,
        }),
      );
      for (const road of REAL_SURROUNDING_ROADS) {
        if (road.pts.length < 2) continue;
        // Skip Cù Chính Lan frontage band where we already draw the detailed median-cut 28m boulevard
        if (road.name === 'Đường Cù Chính Lan') continue;
        const pts = road.pts.map(([x, z]) => ({ x, z }));
        const { geometry } = createPathRibbonGeometry(pts, road.width * 0.82, road.bridge ? 1.5 : 0.03);
        trackGeo(geometry);
        const rMesh = new THREE.Mesh(geometry, osmRoadMat);
        rMesh.receiveShadow = true;
        scene.add(rMesh);
      }

      const ctxWallPublicMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xedeae2, roughness: 0.82 }),
      );
      const ctxWallResMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.86 }),
      );
      const ctxRoofPalette = [
        trackMat(new THREE.MeshStandardMaterial({ color: 0xb85b4c, roughness: 0.78 })), // muted terracotta
        trackMat(new THREE.MeshStandardMaterial({ color: 0x527494, roughness: 0.72 })), // steel blue corrugated
        trackMat(new THREE.MeshStandardMaterial({ color: 0x8d959e, roughness: 0.85 })), // flat concrete slab
        trackMat(new THREE.MeshStandardMaterial({ color: 0xa45d50, roughness: 0.8 })),  // warm brick tile
      ];

      for (let bi = 0; bi < REAL_SURROUNDING_BUILDINGS.length; bi++) {
        const b = REAL_SURROUNDING_BUILDINGS[bi];
        if (b.pts.length < 3) continue;
        const shape = new THREE.Shape();
        // Shape uses (x, -z) so after rotation.x = -Math.PI / 2, y_shape -> -z_world => -(-z) = +z!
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

        // Crisp roof cap slab matching typical Hòa Bình terracotta / blue corrugated / concrete rooftops
        const capGeo = trackGeo(
          new THREE.ExtrudeGeometry(shape, { depth: 0.55, bevelEnabled: false }),
        );
        capGeo.rotateX(-Math.PI / 2);
        const roofMat =
          b.kind === 'public'
            ? ctxRoofPalette[0]
            : ctxRoofPalette[bi % ctxRoofPalette.length];
        const capMesh = new THREE.Mesh(capGeo, roofMat);
        capMesh.position.y = height + 0.02;
        scene.add(capMesh);
      }

      // Street lamps along Đường Cù Chính Lan & main campus plaza + parked vehicles for lived-in scale
      const lampPoleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.4 }));
      const lampBulbMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xfef9c3,
          emissive: 0xfde047,
          emissiveIntensity: 0.35,
          roughness: 0.25,
        }),
      );
      const lampPositions: [number, number][] = [
        [-90, 114], [-55, 114], [-22, 114], [12, 114], [48, 114], [92, 114],
        [-34, 80], [24, 80], [-34, 31], [32, 31], [-5, 31],
      ];
      const poleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.16, 6.8, 6));
      const bulbGeo = trackGeo(new THREE.SphereGeometry(0.32, 8, 6));
      for (const [lx, lz] of lampPositions) {
        const pole = new THREE.Mesh(poleGeo, lampPoleMat);
        pole.position.set(lx, 3.5, lz);
        scene.add(pole);
        const bulb = new THREE.Mesh(bulbGeo, lampBulbMat);
        bulb.position.set(lx, 7.0, lz);
        scene.add(bulb);
      }

      // Subtle parked cars in front of B3/A1 & near PKO for true architectural scale
      const carPalette = [0xf8fafc, 0x334155, 0x94a3b8, 0x1e3a5f, 0x7f1d1d];
      const carBodyGeo = trackGeo(new THREE.BoxGeometry(1.85, 0.95, 4.1));
      const carTopGeo = trackGeo(new THREE.BoxGeometry(1.55, 0.65, 2.1));
      const parkedSpots: [number, number, number][] = [
        [-22, 74, 0], [-18, 74, 0], [12, 74, 0], [16, 74, 0],
        [42, -55, Math.PI / 2], [48, -55, Math.PI / 2], [54, -55, Math.PI / 2],
        [-58, -5, 0], [-53, -5, 0], [64, 42, 0], [64, 48, 0],
      ];
      parkedSpots.forEach(([cx, cz, rot], idx) => {
        const carMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: carPalette[idx % carPalette.length],
            roughness: 0.4,
            metalness: 0.25,
          }),
        );
        const cg = new THREE.Group();
        cg.position.set(cx, 0.28, cz);
        cg.rotation.y = rot;
        const body = new THREE.Mesh(carBodyGeo, carMat);
        body.position.y = 0.55;
        cg.add(body);
        const cabin = new THREE.Mesh(carTopGeo, carMat);
        cabin.position.set(0, 1.25, -0.2);
        cg.add(cabin);
        scene.add(cg);
      });

      // ================================================================
      // 6. GREENERY GROUP (BROADLEAF TREES + PALMS ALONG ĐƯỜNG CÙ CHÍNH LAN)
      // ================================================================
      const greeneryGroup = new THREE.Group();
      // Palm & broadleaf avenue along Đường Cù Chính Lan frontage
      for (let tx = -98; tx <= 98; tx += 14) {
        if (Math.abs(tx + 5) < 12 || Math.abs(tx - 77) < 10) continue;
        const palm = createPalmTree(0.92 + ((tx + 100) % 5) * 0.04);
        palm.position.set(tx, 0.12, 109.2);
        greeneryGroup.add(palm);
      }
      // Perimeter green belt along left (Trần Hưng Đạo) flank
      for (let tz = -96; tz <= 96; tz += 16) {
        const tree = createBroadleafTree(1.05, ((tz % 3) - 1) * 0.5);
        tree.position.set(-106.5, 0.05, tz);
        greeneryGroup.add(tree);
      }
      // Courtyard trees around B3-A1 garden, central plaza, and B11/B13
      const courtyardTrees: [number, number, number][] = [
        [29, 62, 0.95],
        [36, 61, 1.1],
        [41, 63, 0.9],
        [-15, 14, 0.92],
        [6, 14, 0.95],
        [-14, 8, 0.88],
        [7, 8, 0.9],
        [-30, 91, 0.9],
        [23, 91, 0.9],
        [-130, 132, 1.05], // Tree on triangular junction island
        [152, 22, 1.0],
        [156, 8, 0.95],
        [-94, -55, 0.95],
        [74, -85, 0.92],
      ];
      for (const [tx, tz, sc] of courtyardTrees) {
        const t = createBroadleafTree(sc, ((tx + tz) % 3) - 1);
        t.position.set(tx, 0.16, tz);
        greeneryGroup.add(t);
      }
      scene.add(greeneryGroup);

      // ================================================================
      // 7. MAP-PROJECTED 3D ENTRANCE ROUTE VISUALIZATION + GUIDE AMBULANCE
      // ================================================================
      const routeGroup = new THREE.Group();
      scene.add(routeGroup);

      const extChevronTex = trackTex(createRouteChevronTexture('#0284c7', '#ffffff', maxAniso));
      const intChevronTex = trackTex(createRouteChevronTexture('#dc2626', '#fef08a', maxAniso));
      const extRibbonMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: extChevronTex,
          transparent: true,
          opacity: 0.94,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
        }),
      );
      const intRibbonMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: intChevronTex,
          transparent: true,
          opacity: 0.96,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
        }),
      );

      const beaconRingMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xdc2626,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
        }),
      );
      const gateRingMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x0284c7,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
        }),
      );

      const guideVehicle = createAmbulanceMesh();
      guideVehicle.visible = false;
      scene.add(guideVehicle);

      let activeCurve: THREE.CatmullRomCurve3 | null = null;
      let vehicleProgress = 0;
      let routeDynamicMeshes: THREE.Mesh[] = [];

      const rebuildRouteVisual = (route: CombinedEntranceRoute | null) => {
        for (const m of routeDynamicMeshes) {
          routeGroup.remove(m);
          m.geometry.dispose();
        }
        routeDynamicMeshes = [];
        activeCurve = null;
        guideVehicle.visible = false;

        if (!route || route.local3DPath.length < 2) return;

        const splitIdx = Math.max(1, Math.min(route.gateSplitIndex, route.local3DPath.length - 1));
        const extRaw = route.local3DPath.slice(0, splitIdx + 1);
        const intRaw = route.local3DPath.slice(splitIdx);

        if (extRaw.length >= 2) {
          const extSmooth = sampleSmoothPath(extRaw, 6);
          const { geometry } = createPathRibbonGeometry(extSmooth, 4.4, 0.34);
          const extMesh = new THREE.Mesh(geometry, extRibbonMat);
          extMesh.renderOrder = 6;
          routeGroup.add(extMesh);
          routeDynamicMeshes.push(extMesh);
        }

        if (intRaw.length >= 2) {
          const intSmooth = sampleSmoothPath(intRaw, 6);
          const { geometry } = createPathRibbonGeometry(intSmooth, 3.8, 0.36);
          const intMesh = new THREE.Mesh(geometry, intRibbonMat);
          intMesh.renderOrder = 7;
          routeGroup.add(intMesh);
          routeDynamicMeshes.push(intMesh);
        }

        // Gate entry ring marker
        const gatePt = route.local3DPath[splitIdx];
        const gateRing = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.8, 32), gateRingMat);
        gateRing.rotation.x = -Math.PI / 2;
        gateRing.position.set(gatePt.x, 0.38, gatePt.z);
        routeGroup.add(gateRing);
        routeDynamicMeshes.push(gateRing);

        // Destination drop-off beacon ring + vertical pin
        const destPt = route.local3DPath[route.local3DPath.length - 1];
        const destRing = new THREE.Mesh(new THREE.RingGeometry(2.6, 4.4, 32), beaconRingMat);
        destRing.rotation.x = -Math.PI / 2;
        destRing.position.set(destPt.x, 0.4, destPt.z);
        routeGroup.add(destRing);
        routeDynamicMeshes.push(destRing);

        const pinPole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 12, 10), beaconRingMat);
        pinPole.position.set(destPt.x, 6.4, destPt.z);
        routeGroup.add(pinPole);
        routeDynamicMeshes.push(pinPole);

        const pinHead = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12), beaconRingMat);
        pinHead.position.set(destPt.x, 12.8, destPt.z);
        routeGroup.add(pinHead);
        routeDynamicMeshes.push(pinHead);

        // Build smooth vehicle curve along entire map-projected path
        const fullSmooth = sampleSmoothPath(route.local3DPath, 4).map(
          (p) => new THREE.Vector3(p.x, 0.22, p.z),
        );
        if (fullSmooth.length >= 2) {
          activeCurve = new THREE.CatmullRomCurve3(fullSmooth, false, 'centripetal', 0.25);
          vehicleProgress = 0.08;
          const startPos = activeCurve.getPointAt(vehicleProgress);
          const nextPos = activeCurve.getPointAt(Math.min(1, vehicleProgress + 0.01));
          guideVehicle.position.copy(startPos);
          guideVehicle.lookAt(nextPos.x, startPos.y, nextPos.z);
          guideVehicle.visible = true;
        }
      };

      // ================================================================
      // 8. INTERACTION: RAYCAST CLICK TO SELECT BUILDING + CAMERA FLY-TO
      // ================================================================
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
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
      let disposed = false;
      let renderBusy = false;
      let renderDirty = false;
      let lastTickTime = performance.now();

      controls.addEventListener('start', () => {
        isFlying = false;
      });
      controls.addEventListener('change', () => {
        requestRender();
      });

      function afterDraw(cb: () => void) {
        if (disposed) return;
        const gl = renderer.getContext() as WebGL2RenderingContext;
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

        let needsMoreFrames = false;

        // Smooth camera fly-to (snappy convergence on software WebGL so presets settle immediately)
        if (isFlying) {
          if (isSoftwareGl) {
            camera.position.copy(_camTargetPos);
            controls.target.copy(_camTargetLook);
            isFlying = false;
          } else {
            const alpha = 1 - Math.exp(-6.0 * dt);
            camera.position.lerp(_camTargetPos, alpha);
            controls.target.lerp(_camTargetLook, alpha);
            if (
              camera.position.distanceTo(_camTargetPos) < 0.6 &&
              controls.target.distanceTo(_camTargetLook) < 0.6
            ) {
              camera.position.copy(_camTargetPos);
              controls.target.copy(_camTargetLook);
              isFlying = false;
            } else {
              needsMoreFrames = true;
            }
          }
        }

        // Scroll chevron route textures & move guide vehicle when driving or on GPU
        if (activeCurve && (isAnimatingDrive || !isSoftwareGl)) {
          extChevronTex.offset.x -= dt * 1.15;
          intChevronTex.offset.x -= dt * 1.15;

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

          // In "Mô phỏng lái xe vào 3D" mode, chase-camera glides behind the vehicle!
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

      // Resize observer for Split View <-> Full 3D transitions!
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

      satRenderTrigger = () => {
        requestRender();
      };

      // Expose imperative controllers to React props
      controllerRef.current = {
        flyTo: (pos, target) => {
          isAnimatingDrive = false;
          _camTargetPos.set(...pos);
          _camTargetLook.set(...target);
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
        setRoofCutaway: (cut) => {
          for (const rg of roofGroups) {
            rg.visible = !cut;
          }
          requestRender();
        },
        setRoofLabels: (visible) => {
          for (const rl of roofLabelMeshes) {
            rl.visible = visible;
          }
          requestRender();
        },
        setSatelliteGround: (visible) => {
          satGroundPlane.visible = visible;
          river.visible = !visible;
          requestRender();
        },
        setLighting: (mode) => {
          skyDomeMat.map = skyTextures[mode];
          skyDomeMat.needsUpdate = true;
          if (mode === 'golden') {
            scene.background = new THREE.Color(0xf6d5b0);
            scene.fog = new THREE.Fog(0xf6d5b0, 320, 820);
            sunLight.color.setHex(0xffc98b);
            sunLight.intensity = 1.65;
            sunLight.position.set(160, 115, 170);
            hemiLight.color.setHex(0xffe4c4);
            hemiLight.intensity = 0.72;
            lampBulbMat.emissiveIntensity = 1.2;
          } else if (mode === 'night') {
            scene.background = new THREE.Color(0x0f1f38);
            scene.fog = new THREE.Fog(0x0f1f38, 300, 800);
            sunLight.color.setHex(0x93c5fd);
            sunLight.intensity = 0.62;
            sunLight.position.set(-120, 190, 140);
            hemiLight.color.setHex(0x3b5b8a);
            hemiLight.intensity = 0.55;
            lampBulbMat.emissiveIntensity = 2.6;
          } else {
            scene.background = new THREE.Color(0xd2e7fa);
            scene.fog = new THREE.Fog(0xd8eaf9, 340, 860);
            sunLight.color.setHex(0xfff7ea);
            sunLight.intensity = 1.48;
            sunLight.position.set(-140, 210, 165);
            hemiLight.color.setHex(0xe0f2fe);
            hemiLight.intensity = 0.88;
            lampBulbMat.emissiveIntensity = 0.25;
          }
          requestRender();
        },
        setDriveMode: (active) => {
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
      };

      // Sync initial props immediately
      controllerRef.current.setGreenery(showGreenery);
      controllerRef.current.setRoofCutaway(showRoofCutaway);
      controllerRef.current.setRoofLabels(showRoofLabels);
      controllerRef.current.setSatelliteGround(showSatelliteGround);
      controllerRef.current.setLighting(lightingMode);
      controllerRef.current.setSelectedBlock(selectedBlockId);
      controllerRef.current.setRoute(activeRoute);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      requestRender();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        controls.dispose();
        for (const m of routeDynamicMeshes) m.geometry.dispose();
        for (const g of geometriesToDispose) g.dispose();
        for (const m of materialsToDispose) m.dispose();
        for (const t of texturesToDispose) t.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        controllerRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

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
      controllerRef.current?.setRoofCutaway(showRoofCutaway);
    }, [showRoofCutaway]);

    useEffect(() => {
      controllerRef.current?.setRoofLabels(showRoofLabels);
    }, [showRoofLabels]);

    useEffect(() => {
      controllerRef.current?.setSatelliteGround(showSatelliteGround);
    }, [showSatelliteGround]);

    useEffect(() => {
      controllerRef.current?.setLighting(lightingMode);
    }, [lightingMode]);

    useEffect(() => {
      controllerRef.current?.setDriveMode(driveAlongRoute);
    }, [driveAlongRoute]);

    return (
      <div
        ref={mountRef}
        data-testid="hospital-3d-viewport"
        className="w-full h-full relative bg-[#dbeafe] cursor-grab active:cursor-grabbing"
      />
    );
  },
);
