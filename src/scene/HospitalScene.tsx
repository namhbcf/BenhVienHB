import { forwardRef, useMemo } from 'react';
import { HospitalScene3D } from './HospitalScene3D';
import type { HospitalScene3DHandle } from './HospitalScene3D';
import { SoftwareHospitalScene } from './SoftwareHospitalScene';
import type { GateId } from '../data/hospitalData';
import type { CombinedEntranceRoute } from '../utils/campusRouting';

/**
 * WebGL capability probe with progressively more tolerant context settings.
 * Returns false only when the browser refuses every attempt, in which case the
 * Canvas-2D isometric renderer is used automatically — the visitor never has to
 * change a browser setting.
 */
export function detectWebGL(): boolean {
  const attempts: Array<[string, WebGLContextAttributes]> = [
    ['webgl2', { failIfMajorPerformanceCaveat: false, antialias: false }],
    ['webgl', { failIfMajorPerformanceCaveat: false, antialias: false }],
    ['experimental-webgl', { failIfMajorPerformanceCaveat: false }],
    ['webgl2', {}],
    ['webgl', {}],
  ];
  for (const [kind, attrs] of attempts) {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext(kind, attrs) as
        | WebGLRenderingContext
        | WebGL2RenderingContext
        | null;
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

interface HospitalSceneProps {
  selectedBlockId: string | null;
  onSelectBlock: (blockId: string | null) => void;
  activeRoute: CombinedEntranceRoute | null;
  showGreenery: boolean;
  lightingMode: 'day' | 'golden' | 'night';
  driveAlongRoute: boolean;
  onDriveFinished?: () => void;
  onCameraChange?: (info: {
    lat: number;
    lng: number;
    bearingDeg: number;
    distance: number;
  }) => void;
  pickingOrigin?: boolean;
  onPickLatLng?: (lat: number, lng: number) => void;
}

/**
 * Scene selector: uses the full Three.js digital twin when WebGL is available and
 * silently falls back to the Canvas-2D 3D projector otherwise. Both implement the
 * same imperative handle so the HUD, routing and selection keep working.
 */
export const HospitalScene = forwardRef<HospitalScene3DHandle, HospitalSceneProps>(
  function HospitalScene(props, ref) {
    // Probe once per page load: creating a WebGL context is not free.
    const hasWebGL = useMemo(() => {
      if (typeof document === 'undefined') return false;
      return detectWebGL();
    }, []);

    if (!hasWebGL) {
      return <SoftwareHospitalScene ref={ref} {...props} />;
    }
    return <HospitalScene3D ref={ref} {...props} />;
  },
);

export type { GateId };
