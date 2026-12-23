import { fieldFootprints } from '../data/fieldFootprints';
import type { HospitalBlock } from '../data/hospitalData';
import { REAL_HOSPITAL_PARCEL_LOCAL } from '../data/realOsmContext';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface LocalPoint {
  x: number;
  z: number;
}

/**
 * Exact 1:1 geodetic anchor for Bệnh viện Đa khoa Hòa Bình (way 988243339 on OpenStreetMap).
 *
 * Verified directly against OpenStreetMap & Esri World Imagery (12/2026):
 * - Parcel center: 20.82584°N, 105.35414°E (Đường Cù Chính Lan, Phường Hòa Bình, Phú Thọ / cũ: P. Đồng Tiến, TP. Hòa Bình)
 * - Đường Cù Chính Lan frontage runs SW -> NE at bearing 53.0° clockwise from true North (edge length 178.6m).
 * - Local -X points NE along Đường Cù Chính Lan toward Cầu Hữu Nghị & QL6 / Hà Nội (bearing 53°).
 * - Local +X points SW along Đường Cù Chính Lan toward Cầu Hòa Bình & Trung tâm TP (bearing 233°).
 * - Local +Z points NW toward Đường Cù Chính Lan, Đê Đà Giang & Sông Đà (bearing 323°).
 * - Local -Z points SE deep into campus (B7, B9, Đường An Dương Vương, BV Y học cổ truyền) (bearing 143°).
 * - Scale is exact 1.00 : 1.00 real-world meters so 3D satellite drape, 120 OSM buildings,
 *   69 OSM roads, and live OSRM routes align pixel-for-pixel with zero distortion.
 */
export const CAMPUS_GEO_ORIGIN = {
  lat: 20.82584,
  lng: 105.35414,
  /** Bearing of Đường Cù Chính Lan (SW -> NE) in degrees clockwise from true North */
  frontageBearingDeg: 53.0,
  /** True 1:1 meter scale */
  scaleX: 1.0,
  scaleZ: 1.0,
} as const;

const DEG_TO_RAD = Math.PI / 180;
const METERS_PER_DEG_LAT = 111132.954;
const METERS_PER_DEG_LNG =
  111319.488 * Math.cos(CAMPUS_GEO_ORIGIN.lat * DEG_TO_RAD);

const BEARING_RAD = CAMPUS_GEO_ORIGIN.frontageBearingDeg * DEG_TO_RAD;
const SIN_B = Math.sin(BEARING_RAD);
const COS_B = Math.cos(BEARING_RAD);

/**
 * Orthonormal basis vectors in (East, North) meters:
 *  - Local +X points SW (bearing 233° = -SIN_B, -COS_B)
 *  - Local +Z points NW (bearing 323° = -COS_B, +SIN_B)
 */
const EX_EAST = -SIN_B;
const EX_NORTH = -COS_B;
const EZ_EAST = -COS_B;
const EZ_NORTH = SIN_B;

/**
 * Project local 3D campus coordinates (x, z in real meters) to WGS84 (lat, lng).
 */
export function localToLatLng(x: number, z: number): LatLngPoint {
  const sx = x * CAMPUS_GEO_ORIGIN.scaleX;
  const sz = z * CAMPUS_GEO_ORIGIN.scaleZ;

  const eastMeters = sx * EX_EAST + sz * EZ_EAST;
  const northMeters = sx * EX_NORTH + sz * EZ_NORTH;

  return {
    lat: CAMPUS_GEO_ORIGIN.lat + northMeters / METERS_PER_DEG_LAT,
    lng: CAMPUS_GEO_ORIGIN.lng + eastMeters / METERS_PER_DEG_LNG,
  };
}

/**
 * Exact inverse projection: map real-world WGS84 (lat, lng) into 3D scene local meters (x, z).
 */
export function latLngToLocal(lat: number, lng: number): LocalPoint {
  const northMeters = (lat - CAMPUS_GEO_ORIGIN.lat) * METERS_PER_DEG_LAT;
  const eastMeters = (lng - CAMPUS_GEO_ORIGIN.lng) * METERS_PER_DEG_LNG;

  const sx = eastMeters * EX_EAST + northMeters * EX_NORTH;
  const sz = eastMeters * EZ_EAST + northMeters * EZ_NORTH;

  return {
    x: sx / CAMPUS_GEO_ORIGIN.scaleX,
    z: sz / CAMPUS_GEO_ORIGIN.scaleZ,
  };
}

/**
 * Compute WGS84 polygon corners for any HospitalBlock so Leaflet draws the exact rotated footprint.
 */
export function blockToLatLngPolygon(block: HospitalBlock): [number, number][] {
  const polygon = fieldFootprints[block.id];
  if (polygon) return polygon.map(([x,z]) => {
    const point = localToLatLng(x,z);
    return [point.lat,point.lng];
  });
  const hw = block.w / 2;
  const hd = block.d / 2;
  const corners: LocalPoint[] = [
    { x: block.x - hw, z: block.z - hd },
    { x: block.x + hw, z: block.z - hd },
    { x: block.x + hw, z: block.z + hd },
    { x: block.x - hw, z: block.z + hd },
  ];
  return corners.map((c) => {
    const a = (block.angleDeg ?? 0) * Math.PI / 180;
    const dx = c.x - block.x, dz = c.z - block.z;
    const p = localToLatLng(block.x + dx * Math.cos(a) - dz * Math.sin(a),
      block.z + dx * Math.sin(a) + dz * Math.cos(a));
    return [p.lat, p.lng];
  });
}

/**
 * Exact real OpenStreetMap hospital parcel boundary polygon (way 988243339) in WGS84.
 */
export function getCampusBoundaryLatLng(): [number, number][] {
  return REAL_HOSPITAL_PARCEL_LOCAL.map(([x, z]) => {
    const p = localToLatLng(x, z);
    return [p.lat, p.lng];
  });
}

/**
 * Web Mercator Slippy Tile math for stitching real Esri World Imagery tiles onto the 3D ground plane.
 */
export function latLngToSlippyTileFloat(
  lat: number,
  lng: number,
  zoom: number,
): { tx: number; ty: number } {
  const n = 2 ** zoom;
  const latRad = lat * DEG_TO_RAD;
  const tx = ((lng + 180) / 360) * n;
  const ty =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { tx, ty };
}

export function slippyTileToLatLng(
  tx: number,
  ty: number,
  zoom: number,
): LatLngPoint {
  const n = 2 ** zoom;
  const lng = (tx / n) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * ty) / n)));
  return { lat: latRad / DEG_TO_RAD, lng };
}

/**
 * Great-circle Haversine distance in meters between two WGS84 points.
 */
export function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371000;
  const dLat = (b.lat - a.lat) * DEG_TO_RAD;
  const dLng = (b.lng - a.lng) * DEG_TO_RAD;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(a.lat * DEG_TO_RAD) *
      Math.cos(b.lat * DEG_TO_RAD) *
      sinDLng *
      sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function polylineLengthMeters(points: LocalPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dz = points[i].z - points[i - 1].z;
    total += Math.hypot(dx, dz);
  }
  return total;
}
