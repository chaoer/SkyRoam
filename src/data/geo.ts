import * as THREE from 'three';

const DEG = Math.PI / 180;

/** 经纬度 → 单位球面坐标（与 fog 遮罩、球面几何使用同一映射）。 */
export function latLonToVector3(
  lat: number,
  lon: number,
  radius = 1,
  target = new THREE.Vector3(),
): THREE.Vector3 {
  const la = lat * DEG;
  const lo = lon * DEG;
  const c = Math.cos(la);
  return target.set(c * Math.cos(lo) * radius, Math.sin(la) * radius, -c * Math.sin(lo) * radius);
}

export function vector3ToLatLon(v: THREE.Vector3): { lat: number; lon: number } {
  const r = v.length() || 1;
  const lat = Math.asin(THREE.MathUtils.clamp(v.y / r, -1, 1)) / DEG;
  const lon = Math.atan2(-v.z, v.x) / DEG;
  return { lat, lon };
}

/** 球面地平线判据：相机距离 d>1 时，POI 可见需 dot(poiDir, camDir) > 1/d。 */
export function horizonDot(cameraDistance: number): number {
  return 1 / Math.max(cameraDistance, 1);
}

export function angularDistanceRad(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const a = latLonToVector3(aLat, aLon, 1);
  const b = latLonToVector3(bLat, bLon, 1);
  return Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1));
}

const EARTH_RADIUS_KM = 6371;

/** 两点大圆距离（km），haversine 计算，跨反经线自动取短弧。 */
export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const dLat = (bLat - aLat) * DEG;
  const dLon = (bLon - aLon) * DEG;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat * DEG) * Math.cos(bLat * DEG) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
