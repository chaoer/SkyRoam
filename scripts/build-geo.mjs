import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { ShapeUtils, Vector2 } from 'three';
import {
  alignRing,
  clampPolarRing,
  dedupeRing,
  isPolarRing,
  projectToSphere,
  ringCentroidLon,
  subdivideRing,
  unwrapRing,
  vectorToLatLon,
} from './geo-lib.mjs';

const LAND_RADIUS = 1.004;
const COAST_RADIUS = 1.0048;
const MAX_STEP = 1.5;
const GEO_VERSION = 6;
// 弦长阈值：大于该值的边会被一致细分，保证曲面贴合球面且无 T 型接缝。
const MAX_CHORD = 0.09;

function distance3(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function midpointOnSphere(a, b, radius) {
  let x = (a[0] + b[0]) / 2;
  let y = (a[1] + b[1]) / 2;
  let z = (a[2] + b[2]) / 2;
  const length = Math.hypot(x, y, z) || 1;
  return [(x / length) * radius, (y / length) * radius, (z / length) * radius];
}

function vertexKey(v) {
  return `${v[0].toFixed(6)},${v[1].toFixed(6)},${v[2].toFixed(6)}`;
}

function addVertex(verts, index, v) {
  const key = vertexKey(v);
  const existing = index.get(key);
  if (existing !== undefined) return existing;
  const id = verts.length;
  verts.push(v);
  index.set(key, id);
  return id;
}

function isOutward(verts, face) {
  const a = verts[face[0]];
  const b = verts[face[1]];
  const c = verts[face[2]];
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const cx = (a[0] + b[0] + c[0]) / 3;
  const cy = (a[1] + b[1] + c[1]) / 3;
  const cz = (a[2] + b[2] + c[2]) / 3;
  return nx * cx + ny * cy + nz * cz >= 0;
}

/** 共享边的自适应四叉细分：所有相邻三角面看到同一条边的同一中点，杜绝裂缝。 */
function refineFaces(verts, index, faces, radius) {
  let current = faces;
  for (let iteration = 0; iteration < 10; iteration++) {
    const midpoints = new Map();
    const getMidpoint = (i, j) => {
      const key = i < j ? `${i}_${j}` : `${j}_${i}`;
      const cached = midpoints.get(key);
      if (cached !== undefined) return cached;
      const mid = midpointOnSphere(verts[i], verts[j], radius);
      const id = addVertex(verts, index, mid);
      midpoints.set(key, id);
      return id;
    };

    const next = [];
    let splits = 0;
    for (const [a, b, c] of current) {
      const ab = distance3(verts[a], verts[b]) > MAX_CHORD;
      const bc = distance3(verts[b], verts[c]) > MAX_CHORD;
      const ca = distance3(verts[c], verts[a]) > MAX_CHORD;
      if (!ab && !bc && !ca) {
        next.push([a, b, c]);
        continue;
      }
      splits += 1;
      const mab = ab ? getMidpoint(a, b) : -1;
      const mbc = bc ? getMidpoint(b, c) : -1;
      const mca = ca ? getMidpoint(c, a) : -1;
      if (ab && bc && ca) {
        next.push([a, mab, mca], [mab, b, mbc], [mca, mbc, c], [mab, mbc, mca]);
      } else if (ab && bc) {
        next.push([a, mab, mbc], [mab, b, mbc], [a, mbc, c]);
      } else if (bc && ca) {
        next.push([b, mbc, mca], [mbc, c, mca], [b, mca, a]);
      } else if (ca && ab) {
        next.push([c, mca, mab], [mca, a, mab], [c, mab, b]);
      } else if (ab) {
        next.push([a, mab, c], [mab, b, c]);
      } else if (bc) {
        next.push([b, mbc, a], [mbc, c, a]);
      } else {
        next.push([c, mca, b], [mca, a, b]);
      }
    }
    current = next;
    if (splits === 0 || midpoints.size === 0) break;
  }
  return current;
}

function preparePolygon(polygon) {
  const rings = polygon.filter((r) => Array.isArray(r) && r.length >= 3);
  if (rings.length === 0) return null;

  let outer = dedupeRing(unwrapRing(rings[0]));
  if (outer.length < 3) return null;

  const polar = isPolarRing(outer);
  if (polar) outer = clampPolarRing(outer);
  outer = subdivideRing(outer);
  if (outer.length < 3) return null;

  const refLon = ringCentroidLon(outer);
  const holes = [];
  for (let i = 1; i < rings.length; i++) {
    let hole = dedupeRing(unwrapRing(rings[i]));
    if (hole.length < 3) continue;
    if (polar) hole = clampPolarRing(hole);
    hole = subdivideRing(alignRing(hole, refLon));
    if (hole.length >= 3) holes.push(hole);
  }
  return { outer, holes, polar };
}

export function triangulatePolygon(polygon, radius = LAND_RADIUS) {
  const prepared = preparePolygon(polygon);
  if (!prepared) return null;
  const { outer, holes, polar } = prepared;

  const contour = outer.map(([lon, lat]) => new Vector2(lon, lat));
  const holeVecs = holes.map((ring) => ring.map(([lon, lat]) => new Vector2(lon, lat)));

  let rawFaces;
  try {
    rawFaces = ShapeUtils.triangulateShape(contour, holeVecs);
  } catch {
    return { positions: [], coast: [], polar };
  }

  const points = [...outer, ...holes.flat()];
  const verts = [];
  const index = new Map();
  const faces = [];

  for (const face of rawFaces) {
    if (!face || face.length < 3) continue;
    const p = face.map((i) => points[i]);
    if (p.some((item) => !item)) continue;
    const av = projectToSphere(p[0][0], p[0][1], radius);
    const bv = projectToSphere(p[1][0], p[1][1], radius);
    const cv = projectToSphere(p[2][0], p[2][1], radius);
    const ux = bv[0] - av[0];
    const uy = bv[1] - av[1];
    const uz = bv[2] - av[2];
    const vx = cv[0] - av[0];
    const vy = cv[1] - av[1];
    const vz = cv[2] - av[2];
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-12) continue;

    const ia = addVertex(verts, index, av);
    const ib = addVertex(verts, index, bv);
    const ic = addVertex(verts, index, cv);
    if (ia === ib || ib === ic || ic === ia) continue;
    const triangle = [ia, ib, ic];
    if (!isOutward(verts, triangle)) [triangle[1], triangle[2]] = [triangle[2], triangle[1]];
    faces.push(triangle);
  }

  const refined = refineFaces(verts, index, faces, radius);

  const positions = [];
  for (const [ia, ib, ic] of refined) {
    let a = verts[ia];
    let b = verts[ib];
    let c = verts[ic];
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const cx = (a[0] + b[0] + c[0]) / 3;
    const cy = (a[1] + b[1] + c[1]) / 3;
    const cz = (a[2] + b[2] + c[2]) / 3;
    if (nx * cx + ny * cy + nz * cz < 0) {
      [b, c] = [c, b];
    }
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  }

  // 南极贴底边的扇形封顶
  if (polar) {
    for (let i = 0; i < outer.length; i++) {
      const p = outer[i];
      const q = outer[(i + 1) % outer.length];
      if (p[1] > -84.999 || q[1] > -84.999) continue;
      if (Math.abs(p[0] - q[0]) > 90) continue;
      const av = projectToSphere(p[0], p[1], radius);
      const bv = projectToSphere(q[0], q[1], radius);
      const pole = [0, -radius, 0];
      const ux = av[0] - pole[0];
      const uy = av[1] - pole[1];
      const uz = av[2] - pole[2];
      const vx = bv[0] - pole[0];
      const vy = bv[1] - pole[1];
      const vz = bv[2] - pole[2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const cx = (pole[0] + av[0] + bv[0]) / 3;
      const cy = (pole[1] + av[1] + bv[1]) / 3;
      const cz = (pole[2] + av[2] + bv[2]) / 3;
      const outward = nx * cx + ny * cy + nz * cz >= 0;
      positions.push(...pole, ...(outward ? av : bv), ...(outward ? bv : av));
    }
  }

  const coast = [];
  for (const ring of [outer, ...holes]) {
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i];
      const q = ring[(i + 1) % ring.length];
      coast.push(...projectToSphere(p[0], p[1], COAST_RADIUS));
      coast.push(...projectToSphere(q[0], q[1], COAST_RADIUS));
    }
  }

  return { positions, coast, polar };
}

async function fileMtime(file) {
  try {
    return (await stat(file)).mtimeMs;
  } catch {
    return 0;
  }
}

export async function buildGeo(root) {
  const srcFile = path.join(root, 'data-src', 'land-110m.geojson');
  const outDir = path.join(root, 'public', 'data', 'geo');
  const binFile = path.join(outDir, 'land-110m.bin');
  const coastFile = path.join(outDir, 'coast-110m.bin');
  const uvFile = path.join(outDir, 'land-110m.uv.bin');
  const metaFile = path.join(outDir, 'land-meta.json');

  const srcTime = await fileMtime(srcFile);
  if (!srcTime) {
    console.warn('[geo] 缺少 data-src/land-110m.geojson，跳过大陆烘焙');
    return false;
  }
  const binTime = await fileMtime(binFile);
  const metaTime = await fileMtime(metaFile);
  if (binTime > srcTime && metaTime > srcTime) {
    const existing = JSON.parse(await readFile(metaFile, 'utf8'));
    if (existing.version === GEO_VERSION) {
      console.log('[geo] 大陆网格已是最新，跳过');
      return true;
    }
  }

  console.log('[geo] 读取 Natural Earth 陆地数据…');
  const geo = JSON.parse(await readFile(srcFile, 'utf8'));
  const stats = {
    version: GEO_VERSION,
    radius: LAND_RADIUS,
    polygons: 0,
    skipped: 0,
    vertexCount: 0,
    triangleCount: 0,
    coastSegments: 0,
  };
  const positions = [];
  const coast = [];

  for (const feature of geo.features ?? []) {
    const geom = feature.geometry;
    if (!geom) continue;
    const polygons =
      geom.type === 'Polygon'
        ? [geom.coordinates]
        : geom.type === 'MultiPolygon'
          ? geom.coordinates
          : [];
    for (const polygon of polygons) {
      stats.polygons += 1;
      const result = triangulatePolygon(polygon, LAND_RADIUS);
      if (!result || result.positions.length === 0) {
        stats.skipped += 1;
        continue;
      }
      positions.push(...result.positions);
      coast.push(...result.coast);
    }
  }

  stats.vertexCount = positions.length / 3;
  stats.triangleCount = positions.length / 9;
  stats.coastSegments = coast.length / 6;

  // 为每个顶点生成等距圆柱 UV。三角形内部相对首顶点展开经度，避免反经线处跨越整张贴图。
  const uvs = [];
  for (let i = 0; i < positions.length; i += 9) {
    const verts = [];
    for (let k = 0; k < 3; k++) {
      const x = positions[i + k * 3];
      const y = positions[i + k * 3 + 1];
      const z = positions[i + k * 3 + 2];
      verts.push(vectorToLatLon(x, y, z));
    }
    const baseLon = verts[0].lon;
    for (let k = 1; k < 3; k++) {
      while (verts[k].lon - baseLon > 180) verts[k].lon -= 360;
      while (verts[k].lon - baseLon < -180) verts[k].lon += 360;
    }
    for (const vertex of verts) {
      uvs.push((vertex.lon + 180) / 360, (vertex.lat + 90) / 180);
    }
  }
  stats.uvCount = uvs.length / 2;

  await mkdir(outDir, { recursive: true });
  await writeFile(binFile, Buffer.from(new Float32Array(positions).buffer));
  await writeFile(coastFile, Buffer.from(new Float32Array(coast).buffer));
  await writeFile(uvFile, Buffer.from(new Float32Array(uvs).buffer));
  await writeFile(metaFile, JSON.stringify(stats, null, 2));
  console.log(
    `[geo] 完成：${stats.polygons} 个多边形，${stats.triangleCount} 三角面，` +
      `${stats.coastSegments} 段海岸线，跳过 ${stats.skipped} 个`,
  );
  return true;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  await buildGeo(root);
}
