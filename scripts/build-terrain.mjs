import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PNG } from 'pngjs';
import { encodePng } from './png.mjs';

const WIDTH = 2048;
const HEIGHT = 1024;

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixColor(a, b, t) {
  const k = clamp01(t);
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
}

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function valueNoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

const LAT_STOPS = [
  [0, [44, 98, 60]],
  [12, [62, 116, 68]],
  [24, [90, 138, 80]],
  [36, [104, 148, 86]],
  [48, [94, 130, 82]],
  [58, [76, 104, 76]],
  [66, [118, 128, 102]],
  [72, [192, 208, 204]],
  [82, [236, 243, 242]],
];

function latitudeColor(absLat) {
  for (let i = 0; i < LAT_STOPS.length - 1; i++) {
    const [latA, colorA] = LAT_STOPS[i];
    const [latB, colorB] = LAT_STOPS[i + 1];
    if (absLat <= latB) {
      const t = (absLat - latA) / (latB - latA);
      return mixColor(colorA, colorB, clamp01(t));
    }
  }
  return LAT_STOPS[LAT_STOPS.length - 1][1];
}

const DESERTS = [
  { lat: 23, lon: 12, rLat: 8, rLon: 24, strength: 1.0 }, // Sahara
  { lat: 23, lon: 46, rLat: 7, rLon: 10, strength: 0.95 }, // Arabian
  { lat: 40, lon: 94, rLat: 8, rLon: 20, strength: 0.9 }, // Gobi / Taklamakan
  { lat: 43, lon: 66, rLat: 7, rLon: 14, strength: 0.75 }, // Central Asia
  { lat: 31, lon: 57, rLat: 6, rLon: 8, strength: 0.7 }, // Iran / Thar
  { lat: -24, lon: 133, rLat: 8, rLon: 13, strength: 0.95 }, // Australia
  { lat: -23, lon: 19, rLat: 6, rLon: 7, strength: 0.75 }, // Kalahari
  { lat: -23, lon: -69, rLat: 6, rLon: 3, strength: 0.6 }, // Atacama
  { lat: 34, lon: -111, rLat: 6, rLon: 7, strength: 0.65 }, // US Southwest
  { lat: -45, lon: -69, rLat: 6, rLon: 4, strength: 0.5 }, // Patagonia
];

function desertFactor(lat, lon, n) {
  let best = 0;
  for (const desert of DESERTS) {
    const dLat = (lat - desert.lat) / desert.rLat;
    const dLon = (lon - desert.lon) / desert.rLon;
    const d = Math.sqrt(dLat * dLat + dLon * dLon) + (n - 0.5) * 0.25;
    const value = (1 - smoothstep(0.55, 1.05, d)) * desert.strength;
    if (value > best) best = value;
  }
  return best;
}

function pixelColor(lat, lon, elevation) {
  const absLat = Math.abs(lat);
  const n = valueNoise(lon * 0.09 + 17.3, lat * 0.09 - 4.1);
  let color = latitudeColor(absLat);

  // 沙漠 / 干旱区
  const desert = desertFactor(lat, lon, n);
  color = mixColor(color, [196, 164, 112], desert * 0.92);
  color = mixColor(color, [178, 142, 92], desert * 0.25 * n);

  // 海拔：丘陵 → 山地 → 高山岩 → 雪线
  color = mixColor(color, [118, 106, 84], smoothstep(0.2, 0.5, elevation) * 0.72);
  color = mixColor(color, [142, 136, 126], smoothstep(0.5, 0.78, elevation) * 0.75);
  color = mixColor(color, [238, 243, 241], smoothstep(0.8, 0.94, elevation));

  // 极地冰盖（格陵兰、南极）
  if (absLat > 70) color = mixColor(color, [238, 244, 243], smoothstep(70, 80, absLat));
  if (lat > 60 && lat < 84 && lon > -62 && lon < -20) {
    color = mixColor(color, [234, 241, 240], smoothstep(0.18, 0.42, elevation + n * 0.1) * 0.9);
  }

  // 森林/草原细微色差
  // 整体提亮，让被驱散迷雾的区域呈现鲜亮的地貌，而不是暗色补丁。
  const shade = (n - 0.5) * 10;
  return color.map((c) => Math.max(0, Math.min(255, Math.round(c * 1.3 + shade))));
}

async function newerThan(file, reference) {
  try {
    const a = await stat(file);
    const b = await stat(reference);
    return a.mtimeMs > b.mtimeMs;
  } catch {
    return false;
  }
}

export async function buildTerrain(root) {
  const srcFile = path.join(root, 'data-src', 'earth-topology.png');
  const outDir = path.join(root, 'public', 'data', 'geo');
  const colorFile = path.join(outDir, 'land-color.png');
  const reliefFile = path.join(outDir, 'relief.png');

  try {
    await stat(srcFile);
  } catch {
    console.warn('[terrain] 缺少 data-src/earth-topology.png，跳过地貌配色');
    return false;
  }

  const scriptFile = new URL(import.meta.url);
  if ((await newerThan(colorFile, scriptFile)) && (await newerThan(colorFile, srcFile))) {
    console.log('[terrain] 地貌贴图已是最新，跳过');
    return true;
  }

  const png = PNG.sync.read(await readFile(srcFile));
  const { width, height, data } = png;
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);

  for (let y = 0; y < HEIGHT; y++) {
    const lat = 90 - ((y + 0.5) / HEIGHT) * 180;
    for (let x = 0; x < WIDTH; x++) {
      const lon = ((x + 0.5) / WIDTH) * 360 - 180;
      const sx = Math.min(width - 1, Math.floor((x / WIDTH) * width));
      const sy = Math.min(height - 1, Math.floor((y / HEIGHT) * height));
      const elevation = data[(sy * width + sx) * 4] / 255;
      const [r, g, b] = pixelColor(lat, lon, elevation);
      const o = (y * WIDTH + x) * 4;
      pixels[o] = r;
      pixels[o + 1] = g;
      pixels[o + 2] = b;
      pixels[o + 3] = 255;
    }
  }

  await mkdir(outDir, { recursive: true });
  await writeFile(colorFile, encodePng(WIDTH, HEIGHT, pixels));
  await copyFile(srcFile, reliefFile);
  console.log(`[terrain] 已生成 ${WIDTH}×${HEIGHT} 地貌配色与起伏贴图`);
  return true;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  await buildTerrain(root);
}
