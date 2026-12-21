import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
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
import type { Weather3DEffect } from '../data/partnersData';
import {
  REAL_SURROUNDING_BUILDINGS,
  REAL_SURROUNDING_ROADS,
} from '../data/realOsmContext';
import {
  latLngToLocal,
  localToLatLng,
} from '../utils/geoProjection';
import type { CombinedEntranceRoute } from '../utils/campusRouting';
import {
  createArchitecturalTerrainTexture,
  createAsphaltTexture,
  createContactShadowTexture,
  createEmergencySignTexture,
  createFacadeHeaderSignTexture,
  createGateArchTexture,
  createGateTurnArrowsTexture,
  createHospitalBumpTexture,
  createHospitalEmissiveWindowTexture,
  createHospitalFacadeTexture,
  createHospitalHeroBannerTexture,
  createLushGrassTexture,
  createOpenRoofInteriorTexture,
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
  weatherEffect: Weather3DEffect;
  driveAlongRoute: boolean;
  onDriveFinished?: () => void;
  onCameraChange?: (info: CameraSyncInfo) => void;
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
      lightingMode,
      weatherEffect,
      driveAlongRoute,
      onDriveFinished,
      onCameraChange,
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

    const controllerRef = useRef<{
      flyTo: (pos: [number, number, number], target: [number, number, number]) => void;
      zoomBy: (factor: number) => void;
      resetNorth: () => void;
      syncToLatLng: (lat: number, lng: number) => void;
      setSelectedBlock: (id: string | null) => void;
      setRoute: (route: CombinedEntranceRoute | null) => void;
      setGreenery: (visible: boolean) => void;
      setAtmosphere: (mode: LightingMode3D, weather: Weather3DEffect) => void;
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
          const h = b.floors * 3.8;
          controllerRef.current.flyTo(
            [b.x - 28, Math.max(26, h + 24), b.z + 46],
            [b.x, h * 0.45, b.z],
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

      const isSoftwareGl = detectSoftwareWebGL();
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xcfe4fa);
      scene.fog = new THREE.FogExp2(0xd6e9fa, 0.00105);

      const camera = new THREE.PerspectiveCamera(42, width / height, 1, 1800);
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
        [-64, 9.5, 62, 0xfca5a5, 65],  // Nhà B4 Cấp cứu red-warm bay light
        [-5, 10, 68, 0xfef3c7, 65],    // Nhà B3 main porch glow
      ];
      const nightPointLights: THREE.PointLight[] = nightLightSpecs.map(([x, y, z, col, dist]) => {
        const pl = new THREE.PointLight(col, 0, dist, 1.4);
        pl.position.set(x, y, z);
        scene.add(pl);
        return pl;
      });

      // Live 3D rain particle system (toggled when Open-Meteo or user selects 'rain')
      const RAIN_COUNT = isSoftwareGl ? 320 : 850;
      const rainPositions = new Float32Array(RAIN_COUNT * 6);
      for (let i = 0; i < RAIN_COUNT; i++) {
        const rx = (sRand() - 0.5) * 420;
        const ry = sRand() * 140 + 4;
        const rz = (sRand() - 0.5) * 420;
        rainPositions[i * 6] = rx;
        rainPositions[i * 6 + 1] = ry;
        rainPositions[i * 6 + 2] = rz;
        rainPositions[i * 6 + 3] = rx - 0.35;
        rainPositions[i * 6 + 4] = ry - 3.6;
        rainPositions[i * 6 + 5] = rz + 0.2;
      }
      const rainGeo = trackGeo(new THREE.BufferGeometry());
      rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
      const rainMat = trackMat(
        new THREE.LineBasicMaterial({
          color: 0xcbd5e1,
          transparent: true,
          opacity: 0.42,
        }),
      );
      const rainSystem = new THREE.LineSegments(rainGeo, rainMat);
      rainSystem.visible = false;
      rainSystem.frustumCulled = false;
      scene.add(rainSystem);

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
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 }),
      );
      const canopyMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xe05d44, roughness: 0.52 }),
      );
      const redCrossMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }),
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

      const buildHospitalBlock = (block: HospitalBlock, blockIdx: number) => {
        const group = new THREE.Group();
        group.position.set(block.x, 0.25, block.z);
        group.userData.blockId = block.id;

        const floorH = block.floors >= 4 ? 3.55 : block.floors === 1 && block.roofType === 'shed' ? 3.2 : 3.7;
        const bodyH = block.floors * floorH;

        // 0. Soft Ambient Occlusion Contact Shadow grounding apron
        const aoPlane = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(block.w + 5.2, block.d + 5.2)),
          contactShadowMat,
        );
        aoPlane.rotation.x = -Math.PI / 2;
        aoPlane.position.y = 0.03;
        group.add(aoPlane);

        // 1. Granite plinth base
        const plinth = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(block.w + 0.5, 0.5, block.d + 0.5)),
          plinthMat,
        );
        plinth.position.y = 0.25;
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
            createHospitalFacadeTexture(block.floors, block.w, block.category, maxAniso),
          );
          const sideFacadeTex = trackTex(
            createHospitalFacadeTexture(block.floors, block.d, block.category, maxAniso),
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

          // Hero medical cross + main hospital banner on Nhà B3, and illuminated Emergency lightbox on Nhà B4!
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

          if (block.id === 'B4') {
            const emBox = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(8.8, 2.2, 0.35)),
              emergencySignMat,
            );
            emBox.position.set(0, 4.65, block.d / 2 + 2.95);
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

          // 7. PERMANENT OPEN-ROOF ARCHITECTURAL CUTAWAY RIM & 3D INTERIOR PARTITIONS
          //    (All roofs removed permanently — exposes crisp top-floor hospital architecture!)
          const rimY = 0.5 + bodyH + 0.34;
          const rimH = 0.68;
          const rimT = 0.44;
          const rimFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(block.w + 0.2, rimH, rimT)), parapetMat);
          rimFront.position.set(0, rimY, block.d / 2 - rimT / 2);
          const rimBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(block.w + 0.2, rimH, rimT)), parapetMat);
          rimBack.position.set(0, rimY, -block.d / 2 + rimT / 2);
          const rimLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rimT, rimH, block.d)), parapetMat);
          rimLeft.position.set(-block.w / 2 + rimT / 2, rimY, 0);
          const rimRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rimT, rimH, block.d)), parapetMat);
          rimRight.position.set(block.w / 2 - rimT / 2, rimY, 0);
          group.add(rimFront, rimBack, rimLeft, rimRight);

          // Real 3D extruded interior cutaway partition walls & elevator core inside major blocks!
          if (block.id === 'TN') {
            // Iconic twin 200 m³ water storage tanks on open deck
            const tankMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.4 }));
            for (const tx of [-4.2, 4.2]) {
              const tank = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.4, 3.4, 4.0, 18)), tankMat);
              tank.position.set(tx, 0.5 + bodyH + 2.0, 0);
              group.add(tank);
            }
          } else if (block.w >= 14 && block.d >= 10) {
            const wallH = 1.05;
            const wy = 0.5 + bodyH + wallH / 2;
            const horiz = block.w >= block.d;
            if (horiz) {
              const corrHalf = block.d * 0.14;
              const innerLen = block.w - 1.6;
              // Corridor spine walls
              const cWall1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(innerLen, wallH, 0.22)), interiorWallMat);
              cWall1.position.set(0, wy, -corrHalf);
              const cWall2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(innerLen, wallH, 0.22)), interiorWallMat);
              cWall2.position.set(0, wy, corrHalf);
              group.add(cWall1, cWall2);

              // Cross-room dividers
              const bays = Math.max(2, Math.min(6, Math.round(block.w / 8.5)));
              const wingD = Math.max(1.2, block.d / 2 - corrHalf - 0.6);
              for (let b = 1; b < bays; b++) {
                const bx = -block.w / 2 + (b / bays) * block.w;
                const d1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, wallH * 0.9, wingD)), interiorWallMat);
                d1.position.set(bx, wy - 0.05, -corrHalf - wingD / 2);
                const d2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, wallH * 0.9, wingD)), interiorWallMat);
                d2.position.set(bx, wy - 0.05, corrHalf + wingD / 2);
                group.add(d1, d2);
              }
            }
            if (block.floors >= 2) {
              // Subtle central elevator/stair core rising slightly inside cutaway
              const core = new THREE.Mesh(
                trackGeo(new THREE.BoxGeometry(Math.min(4.2, block.w * 0.15), 1.45, Math.min(3.6, block.d * 0.26))),
                interiorCoreMat,
              );
              core.position.set(0, 0.5 + bodyH + 0.72, -block.d * 0.24);
              group.add(core);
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
        new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.84 }),
      );
      const ctxWallResMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xe2e4e8, roughness: 0.88 }),
      );
      const ctxCapPalette = [
        trackMat(new THREE.MeshStandardMaterial({ color: 0xd2d8e0, roughness: 0.86 })),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xc5ced8, roughness: 0.86 })),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xd8dde4, roughness: 0.88 })),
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
      const parkedSpots: [number, number, number][] = [
        [-22, 74, 0], [-18, 74, 0], [12, 74, 0], [16, 74, 0],
        [42, -55, Math.PI / 2], [48, -55, Math.PI / 2], [54, -55, Math.PI / 2],
        [-58, -5, 0], [-53, -5, 0], [64, 42, 0], [64, 48, 0],
        [-38, 92, Math.PI / 2], [-31, 92, Math.PI / 2], [24, 92, Math.PI / 2], [31, 92, Math.PI / 2],
        [-76, 30, 0], [-71, 30, 0], [68, 22, 0],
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

      // Parked 3D Emergency Ambulances stationed at Nhà B4 (Hồi sức Cấp cứu) & Cổng số 1 bay
      const parkedAmb1 = createAmbulanceMesh();
      parkedAmb1.position.set(-54, 0.25, 69);
      parkedAmb1.rotation.y = Math.PI / 2;
      scene.add(parkedAmb1);

      const parkedAmb2 = createAmbulanceMesh();
      parkedAmb2.position.set(-64, 0.25, 73);
      parkedAmb2.rotation.y = 0;
      scene.add(parkedAmb2);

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
      // Additional palms framing the center median of Đường Cù Chính Lan
      for (const mx of [-92, -64, -36, 22, 48, 102]) {
        const medPalm = createPalmTree(0.82);
        medPalm.position.set(mx, 0.2, 130);
        greeneryGroup.add(medPalm);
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
      // 7. ANIMATED GLOWING 3D SHADER ROUTE TUBE + CHEVRON RIBBON + GUIDE AMBULANCE
      // ================================================================
      const routeGroup = new THREE.Group();
      scene.add(routeGroup);

      const extChevronTex = trackTex(createRouteChevronTexture('#0284c7', '#ffffff', maxAniso));
      const intChevronTex = trackTex(createRouteChevronTexture('#dc2626', '#fef08a', maxAniso));
      const extRibbonMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: extChevronTex,
          transparent: true,
          opacity: 0.82,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
        }),
      );
      const intRibbonMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: intChevronTex,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
        }),
      );

      // Custom GLSL Animated Glowing Shader Tube for Apple Maps / Digital Twin navigation beam!
      const glowTubeMat = trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uColorStart: { value: new THREE.Color(0x0ea5e9) },
            uColorEnd: { value: new THREE.Color(0xf43f5e) },
            uPulseColor: { value: new THREE.Color(0xffffff) },
            uSplitT: { value: 0.55 },
          },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uTime;
            uniform vec3 uColorStart;
            uniform vec3 uColorEnd;
            uniform vec3 uPulseColor;
            uniform float uSplitT;
            varying vec2 vUv;

            void main() {
              float segMix = smoothstep(uSplitT - 0.04, uSplitT + 0.04, vUv.x);
              vec3 baseCol = mix(uColorStart, uColorEnd, segMix);

              // Flowing luminous energy chevrons along the tube length (vUv.x)
              float flow = fract(vUv.x * 18.0 - uTime * 1.45);
              float pulse = smoothstep(0.18, 0.55, flow) * (1.0 - smoothstep(0.55, 0.92, flow));

              // Soft Fresnel-like rim highlight across tube circumference (vUv.y)
              float core = 0.72 + 0.28 * sin(vUv.y * 6.28318);
              vec3 finalCol = mix(baseCol, uPulseColor, pulse * 0.72) * core;
              float alpha = 0.78 + pulse * 0.2;
              gl_FragColor = vec4(finalCol, alpha);
            }
          `,
          transparent: true,
          depthWrite: false,
        }),
      );

      const beaconRingMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xe11d48,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.84,
        }),
      );
      const gateRingMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x0284c7,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.84,
        }),
      );

      const guideVehicle = createAmbulanceMesh();
      guideVehicle.visible = false;
      scene.add(guideVehicle);

      let activeCurve: THREE.CatmullRomCurve3 | null = null;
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

        if (extRaw.length >= 2) {
          const extSmooth = sampleSmoothPath(extRaw, 6);
          const { geometry } = createPathRibbonGeometry(extSmooth, 4.0, 0.34);
          const extMesh = new THREE.Mesh(geometry, extRibbonMat);
          extMesh.renderOrder = 6;
          routeGroup.add(extMesh);
          routeDynamicMeshes.push(extMesh);
        }

        if (intRaw.length >= 2) {
          const intSmooth = sampleSmoothPath(intRaw, 6);
          const { geometry } = createPathRibbonGeometry(intSmooth, 3.4, 0.36);
          const intMesh = new THREE.Mesh(geometry, intRibbonMat);
          intMesh.renderOrder = 7;
          routeGroup.add(intMesh);
          routeDynamicMeshes.push(intMesh);
        }

        // Elevated glowing 3D Shader Tube curving smoothly over the route
        const tubePts = sampleSmoothPath(route.local3DPath, 5).map(
          (p) => new THREE.Vector3(p.x, 1.35, p.z),
        );
        if (tubePts.length >= 2) {
          const tubeCurve = new THREE.CatmullRomCurve3(tubePts, false, 'centripetal', 0.25);
          const tubeGeo = new THREE.TubeGeometry(tubeCurve, Math.min(180, tubePts.length * 2), 0.52, 8, false);
          glowTubeMat.uniforms.uSplitT.value = splitIdx / Math.max(1, route.local3DPath.length - 1);
          const tubeMesh = new THREE.Mesh(tubeGeo, glowTubeMat);
          tubeMesh.renderOrder = 8;
          routeGroup.add(tubeMesh);
          routeDynamicMeshes.push(tubeMesh);
        }

        // Gate entry ring marker
        const gatePt = route.local3DPath[splitIdx];
        const gateRing = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.8, 32), gateRingMat);
        gateRing.rotation.x = -Math.PI / 2;
        gateRing.position.set(gatePt.x, 0.38, gatePt.z);
        routeGroup.add(gateRing);
        routeDynamicMeshes.push(gateRing);

        // Destination drop-off pulsing beacon ring + vertical glowing pin
        const destPt = route.local3DPath[route.local3DPath.length - 1];
        const destRing = new THREE.Mesh(new THREE.RingGeometry(2.6, 4.6, 32), beaconRingMat);
        destRing.rotation.x = -Math.PI / 2;
        destRing.position.set(destPt.x, 0.42, destPt.z);
        routeGroup.add(destRing);
        routeDynamicMeshes.push(destRing);
        destHaloRing = destRing;

        const pinPole = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 12.5, 10), beaconRingMat);
        pinPole.position.set(destPt.x, 6.6, destPt.z);
        routeGroup.add(pinPole);
        routeDynamicMeshes.push(pinPole);

        const pinHead = new THREE.Mesh(new THREE.SphereGeometry(1.45, 16, 12), beaconRingMat);
        pinHead.position.set(destPt.x, 13.2, destPt.z);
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
      let isCinemaFlyover = false;
      let cinemaStartMs = 0;
      let cinemaDurationMs = 12000;
      let isRaining = false;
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
      };
      const onContextRestored = () => {
        disposed = false;
        requestRender();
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

        // Scroll glowing 3D shader tube + chevron ribbons + guide ambulance
        if (activeCurve && (isAnimatingDrive || !isSoftwareGl)) {
          glowTubeMat.uniforms.uTime.value = shaderElapsed;
          extChevronTex.offset.x -= dt * 1.15;
          intChevronTex.offset.x -= dt * 1.15;

          if (destHaloRing) {
            const s = 1 + 0.16 * Math.sin(shaderElapsed * 3.8);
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

        // Animate 3D falling rain particles when weatherEffect === 'rain'
        if (isRaining && !isSoftwareGl) {
          const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          const fall = 95 * dt;
          for (let i = 0; i < RAIN_COUNT; i++) {
            const idx = i * 6;
            arr[idx + 1] -= fall;
            arr[idx + 4] -= fall;
            if (arr[idx + 1] < 0.5) {
              const resetY = 128 + (i % 24);
              arr[idx + 1] = resetY;
              arr[idx + 4] = resetY - 3.6;
            }
          }
          posAttr.needsUpdate = true;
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

      const applyAtmosphere = (mode: LightingMode3D, weather: Weather3DEffect) => {
        isRaining = weather === 'rain';
        rainSystem.visible = isRaining;

        // Compute sun direction for physical Sky shader
        const sunVec = new THREE.Vector3();
        let fogColorHex = 0xcfe4fa;
        let baseFogDensity = 0.00095;

        if (mode === 'night') {
          physicalSky.visible = false;
          skyDome.visible = true;
          skyDomeMat.map = skyTextures.night;
          skyDomeMat.needsUpdate = true;
          nightStars.visible = weather === 'clear';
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
          skyUniforms['rayleigh'].value = weather === 'clear' ? 1.55 : 0.9;
          skyUniforms['mieCoefficient'].value = weather === 'clear' ? 0.005 : 0.022;

          scene.environmentIntensity = 0.88;
          fogColorHex = weather === 'clear' ? 0xd4e8fa : weather === 'mist' ? 0xdce6ee : 0xc6d4e2;
          baseFogDensity = 0.00088;
          sunLight.color.setHex(weather === 'clear' ? 0xfff8ec : 0xeef4fa);
          sunLight.intensity = weather === 'clear' ? 1.52 : weather === 'cloudy' ? 1.15 : 0.95;
          sunLight.position.set(-140, 215, 165);
          hemiLight.color.setHex(0xe0f2fe);
          hemiLight.groundColor.setHex(0x9ab094);
          hemiLight.intensity = 0.9;
          renderer.toneMappingExposure = 1.08;

          for (const em of nightEmissiveMaterials) em.emissiveIntensity = 0;
          emergencySignMat.emissiveIntensity = 0.25;
          bridgeWallMat.emissiveIntensity = 0;
          lampBulbMat.emissiveIntensity = 0.25;
          nightPointLights.forEach((pl) => {
            pl.intensity = 0;
          });
        }

        // Modulate FogExp2 density smoothly for Hòa Bình mountain valley mist / rain
        const weatherMultiplier =
          weather === 'mist' ? 2.65 : weather === 'rain' ? 1.95 : weather === 'cloudy' ? 1.3 : 1.0;
        const finalDensity = baseFogDensity * weatherMultiplier;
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
        setAtmosphere: (mode, weather) => {
          applyAtmosphere(mode, weather);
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
      controllerRef.current.setAtmosphere(lightingMode, weatherEffect);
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
      controllerRef.current?.setAtmosphere(lightingMode, weatherEffect);
    }, [lightingMode, weatherEffect]);

    useEffect(() => {
      controllerRef.current?.setDriveMode(driveAlongRoute);
    }, [driveAlongRoute]);

    return (
      <div
        ref={mountRef}
        data-testid="hospital-3d-viewport"
        className="w-full h-full relative bg-[#cfe4fa] dark:bg-slate-950 cursor-grab active:cursor-grabbing"
      />
    );
  },
);
