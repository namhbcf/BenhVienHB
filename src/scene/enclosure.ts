import * as THREE from 'three';
import { HOSPITAL_GATES } from '../data/hospitalData';

// The current building layout extends beyond the OSM parcel at both sides.
// Keep this fitted enclosure distinct from the survey reference in Blender.
const { gate1, gate2, gate_rear } = HOSPITAL_GATES;
export const wallRuns = [
  [-102, 106.5, gate1.x - 9, 106.5],
  [gate1.x + 9, 106.5, gate2.x - 9, 106.5],
  [gate2.x + 9, 106.5, 103, 106.5],
  [103, 106.5, 103, -23.2],
  [103, -23.2, 110.15, -23.68],
  [110.15, -23.68, 108.62, -103.18],
  [108.62, -103.18, -102, -106],
  [-102, -106, -102, gate_rear.z - 4.5],
  [-102, gate_rear.z + 5, -102, 106.5],
] as const;

export function makeEnclosure(
  trackGeo: <T extends THREE.BufferGeometry>(geometry: T) => T,
  trackMat: <T extends THREE.Material>(material: T) => T,
) {
  const group = new THREE.Group();
  group.name = 'Tường bao và hàng rào';
  const parts: THREE.Matrix4[] = [];
  const colors: number[] = [];
  const box = new THREE.Object3D();
  for (const [x, z, endX, endZ] of wallRuns) {
    const length = Math.hypot(endX - x, endZ - z);
    const front = z === endZ && z > 0;
    const bays = Math.ceil(length / 4.2);
    const height = front ? 1.65 : 2.25;
    const add = (offset: number, y: number, w: number, h: number, d: number, color: number) => {
      box.position.set(x + (endX - x) * offset / length, y + 0.12, z + (endZ - z) * offset / length);
      box.rotation.y = Math.atan2(z - endZ, endX - x);
      box.scale.set(w, h, d);
      box.updateMatrix();
      parts.push(box.matrix.clone());
      colors.push(color);
    };
    add(length / 2, 0.16, length, 0.32, 0.38, 0x858580);
    if (front) {
      const bars = Math.ceil(length / 0.22);
      for (let i = 0; i < bars; i++) add(length * i / bars, 0.99, 0.045, 1.34, 0.045, 0x355951);
      for (const y of [0.48, 1.47]) add(length / 2, y, length, 0.07, 0.09, 0x355951);
    } else {
      add(length / 2, (height + 0.32) / 2, length, height - 0.32, 0.23, 0xc9c6b9);
      add(length / 2, height, length, 0.12, 0.35, 0x95958b);
    }
    for (let i = 0; i <= bays; i++) {
      const t = length * i / bays;
      add(t, height / 2, 0.43, height + 0.16, 0.43, 0xdcd7c8);
      add(t, height + 0.13, 0.54, 0.13, 0.54, 0x797e76);
    }
  }
  const panels = new THREE.InstancedMesh(trackGeo(new THREE.BoxGeometry()),
    trackMat(new THREE.MeshStandardMaterial({ roughness: 0.93 })), parts.length);
  const color = new THREE.Color();
  parts.forEach((matrix, i) => {
    panels.setMatrixAt(i, matrix);
    panels.setColorAt(i, color.setHex(colors[i]));
  });
  panels.receiveShadow = panels.castShadow = true;
  group.add(panels);
  return group;
}
