import { forwardRef } from 'react';
import { HospitalScene3D } from './HospitalScene3D';
import type { HospitalScene3DHandle } from './HospitalScene3D';
import type { CombinedEntranceRoute } from '../utils/campusRouting';

interface HospitalSceneProps {
  selectedBlockId: string | null;
  onSelectBlock: (blockId: string | null) => void;
  activeRoute: CombinedEntranceRoute | null;
  showGreenery: boolean;
  showLabels: boolean;
  onSelectView: (id: string) => void;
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
  webglRetryKey?: number;
  onWebglStatusChange?: (blocked: boolean) => void;
  onWebglContextLost?: () => void;
  onWebglContextRestored?: () => void;
}

/**
 * Always renders the Three.js campus model.
 *
 * If the browser refuses to create a WebGL context, HospitalScene3D reports it
 * through `onWebglStatusChange` and App opens the "enable WebGL" popup — there
 * is no 2D fallback renderer.
 */
export const HospitalScene = forwardRef<HospitalScene3DHandle, HospitalSceneProps>(
  function HospitalScene(props, ref) {
    return <HospitalScene3D ref={ref} {...props} />;
  },
);
