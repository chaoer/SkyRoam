/**
 * 纯几何工具：GeoJSON 环预处理、细分、球面投影。
 * 不在这里做 IO，方便单元测试。
 */

const DEG = Math.PI / 180;

export function closeRing(ring) {
  if (ring.length === 0) return ring;
  const [fx, fy] = ring[0];
  const [lx, ly] = ring[ring.length - 1];
  if (fx !== lx || fy !== ly) ring.push([fx, fy]);
  return ring;
}

export function dedupeRing(ring) {
  const out = [];
  for (const p of ring) {
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
    const prev = out[out.length - 1];
    if (prev && Math.abs(prev[0] - p[0]) < 1e-9 && Math.abs(prev[1] - p[1]) < 1e-9) continue;
    out.push([p[0], p[1]]);
  }
  if (out.length > 1) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.abs(first[0] - last[0]) < 1e-9 && Math.abs(first[1] - last[1]) < 1e-9) out.pop();
  }
  return out;
}

/** 把环的经度展开为连续值，避免 ±180 处的跳变。 */
export function unwrapRing(ring) {
  if (ring.length === 0) return [];
  const out = [[ring[0][0], ring[0][1]]];
  let prevLon = ring[0][0];
  for (let i = 1; i < ring.length; i++) {
    let lon = ring[i][0];
    const lat = ring[i][1];
    while (lon - prevLon > 180) lon -= 360;
    while (lon - prevLon < -180) lon += 360;
    out.push([lon, lat]);
    prevLon = lon;
  }
  return out;
}

/** 将内环平移到与外环质心同一经度区间，避免 360° 偏移错位。 */
export function alignRing(ring, refLon) {
  if (ring.length === 0) return ring;
  const mean = ring.reduce((s, p) => s + p[0], 0) / ring.length;
  let shift = Math.round((refLon - mean) / 360) * 360;
  if (Math.abs(shift) < 1e-9) return ring;
  return ring.map(([lon, lat]) => [lon + shift, lat]);
}

export function ringCentroidLon(ring) {
  let sum = 0;
  for (const p of ring) sum += p[0];
  return sum / ring.length;
}

/** 沿每条边线性插入点，使任一方向跨度不超过 maxStep 度。 */
export function subdivideRing(ring, maxStep = 1.5) {
  if (ring.length < 2) return ring;
  const out = [ring[0]];
  for (let i = 1; i < ring.length; i++) {
    const [x0, y0] = out[out.length - 1] ?? ring[i - 1];
    const [x1, y1] = ring[i];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(len / maxStep));
    for (let s = 1; s < steps; s++) {
      out.push([x0 + (dx * s) / steps, y0 + (dy * s) / steps]);
    }
    out.push([x1, y1]);
  }
  return out;
}

export function signedArea(ring) {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[(i + 1) % ring.length];
    area += x0 * y1 - x1 * y0;
  }
  return area / 2;
}

/** 是否是横跨整张地图的极地环（南极大陆的贴底多边形）。 */
export function isPolarRing(ring) {
  let minLat = 90;
  let maxLat = -90;
  let minLon = 180;
  let maxLon = -180;
  for (const [lon, lat] of ring) {
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
    minLon = Math.min(minLon, lon);
    maxLon = Math.max(maxLon, lon);
  }
  return minLat <= -89.4 && maxLon - minLon > 300;
}

/** 将南极环的贴底纬度钳制，避免球面投影退化。 */
export function clampPolarRing(ring, minLat = -85) {
  return ring.map(([lon, lat]) => [lon, Math.max(minLat, lat)]);
}

export function projectToSphere(lon, lat, radius = 1, out = [0, 0, 0]) {
  const la = lat * DEG;
  const lo = lon * DEG;
  const c = Math.cos(la);
  out[0] = c * Math.cos(lo) * radius;
  out[1] = Math.sin(la) * radius;
  out[2] = -c * Math.sin(lo) * radius;
  return out;
}

export function latLonToVector(lat, lon, radius = 1) {
  return projectToSphere(lon, lat, radius);
}

export function vectorToLatLon(x, y, z) {
  const r = Math.hypot(x, y, z) || 1;
  const lat = Math.asin(Math.max(-1, Math.min(1, y / r))) / DEG;
  const lon = Math.atan2(-z, x) / DEG;
  return { lat, lon };
}
