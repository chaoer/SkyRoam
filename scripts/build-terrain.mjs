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

function fbm(x, y, octaves = 4) {
  let value = 0;
  let amp = 0.5;
  let fx = x;
  let fy = y;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise(fx, fy);
    fx = fx * 2.07 + 13.7;
    fy = fy * 2.07 - 7.3;
    amp *= 0.5;
  }
  return value;
}

/**
 * 画家式地图配色：低地翡翠、旱区赭沙、山地岩灰、雪线冷白，
 * 并叠加烘焙好的西北向山体阴影，让低多边形大陆也有体积感。
 */
const PALETTE = {
  ocean: [12, 40, 58],
  shallow: [30, 92, 100],
  coast: [94, 128, 104],
  beach: [206, 180, 128],
  jungle: [52, 102, 62],
  forest: [72, 112, 68],
  meadow: [132, 146, 86],
  steppe: [166, 156, 104],
  sand: [208, 178, 122],
  sandDeep: [186, 148, 94],
  taiga: [62, 92, 72],
  rock: [132, 120, 98],
  rockLight: [172, 166, 152],
  snow: [238, 244, 242],
  ice: [220, 236, 238],
};

const DESERTS = [
  { lat: 23, lon: 12, rLat: 8, rLon: 24, strength: 1.0 }, // Sahara
  { lat: 23, lon: 46, rLat: 7, rLon: 10, strength: 0.95 }, // Arabian
  { lat: 40, lon: 84, rLat: 8, rLon: 22, strength: 0.92 }, // Gobi / Taklamakan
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
    const d = Math.sqrt(dLat * dLat + dLon * dLon) + (n - 0.5) * 0.3;
    const value = (1 - smoothstep(0.5, 1.0, d)) * desert.strength;
    if (value > best) best = value;
  }
  return best;
}

function pixelColor(lat, lon, elevation, relief) {
  const absLat = Math.abs(lat);
  const moisture = clamp01(
    fbm(lon * 0.032 + 4.7, lat * 0.032 - 2.3, 5) * 0.72 +
      valueNoise(lon * 0.11 + 31.1, lat * 0.11 + 9.4) * 0.28,
  );
  // 陆地网格只会采样陆地内部；不要用高程阈值把低海拔陆地误涂成海色。
  // 真正的海洋由独立的海洋球体与海面 shader 表现，这里统一走陆地配色。
  const grain = valueNoise(lon * 0.62 + 3.1, lat * 0.62 + 11.7) - 0.5;
  const desert = desertFactor(lat, lon, moisture);

  // 低地：湿润处翡翠森林，干旱处草甸 / 赭色沙地。
  let color = mixColor(PALETTE.meadow, PALETTE.forest, smoothstep(0.25, 0.72, moisture));
  color = mixColor(color, PALETTE.jungle, smoothstep(0.58, 0.86, moisture) * smoothstep(24, 0, absLat) * 0.8);
  color = mixColor(color, PALETTE.steppe, smoothstep(0.12, 0.5, desert) * 0.62);
  color = mixColor(color, PALETTE.sand, smoothstep(0.45, 0.92, desert));
  color = mixColor(color, PALETTE.sandDeep, smoothstep(0.55, 0.95, desert) * grain * 0.8);
  color = mixColor(color, PALETTE.taiga, smoothstep(46, 66, absLat) * 0.55);

  // 海拔：岩层、裸岩、雪线。源高程整体偏暗，阈值做了压缩。
  color = mixColor(color, PALETTE.rock, smoothstep(0.2, 0.38, elevation) * 0.92);
  color = mixColor(color, PALETTE.rockLight, smoothstep(0.38, 0.56, elevation) * 0.9);
  color = mixColor(color, PALETTE.snow, smoothstep(0.56, 0.76, elevation));
  color = mixColor(color, PALETTE.snow, smoothstep(0.4, 0.62, elevation) * smoothstep(66, 82, absLat));

  // 极地冰盖与 Greenland。
  color = mixColor(color, PALETTE.ice, smoothstep(64, 76, absLat));
  if (lat > 60 && lat < 84 && lon > -62 && lon < -20) {
    color = mixColor(color, PALETTE.ice, smoothstep(0.14, 0.34, elevation + moisture * 0.08) * 0.92);
  }

  // 海岸暖沙，给大陆描一圈浅色边。
  color = mixColor(color, PALETTE.beach, (1 - smoothstep(0.0025, 0.035, elevation)) * 0.32);

  // 山体阴影：西北光源，压缩后的高程梯度。
  const shade = clamp01(0.5 + relief * 0.62);
  const lit = 0.83 + shade * 0.34;
  return color.map((c) =>
    Math.max(0, Math.min(255, Math.round(c * lit + grain * 7))),
  );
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
  const reliefPixels = new Uint8Array(WIDTH * HEIGHT * 4);

  const sample = (x, y) => {
    const sx = Math.min(width - 1, Math.max(0, x));
    const sy = Math.min(height - 1, Math.max(0, y));
    return data[(sy * width + sx) * 4] / 255;
  };

  for (let y = 0; y < HEIGHT; y++) {
    const lat = 90 - ((y + 0.5) / HEIGHT) * 180;
    for (let x = 0; x < WIDTH; x++) {
      const lon = ((x + 0.5) / WIDTH) * 360 - 180;
      const sx = Math.min(width - 1, Math.floor((x / WIDTH) * width));
      const sy = Math.min(height - 1, Math.floor((y / HEIGHT) * height));
      const elevation = sample(sx, sy);

      // 以像素为单位的高程梯度，西北向打光。
      const dx = sample(sx + 1, sy) - sample(sx - 1, sy);
      const dy = sample(sx, sy + 1) - sample(sx, sy - 1);
      const relief = Math.max(-1, Math.min(1, (-dx - dy) * 7.5));

      const [r, g, b] = pixelColor(lat, lon, elevation, relief);
      const o = (y * WIDTH + x) * 4;
      pixels[o] = r;
      pixels[o + 1] = g;
      pixels[o + 2] = b;
      pixels[o + 3] = 255;

      // 增强对比后的起伏图：低地压暗、山地提亮，让 bumpMap 真正起作用。
      const reliefByte = Math.round(
        clamp01(Math.pow(clamp01((elevation - 0.01) / 0.62), 0.72)) * 255,
      );
      reliefPixels[o] = reliefByte;
      reliefPixels[o + 1] = reliefByte;
      reliefPixels[o + 2] = reliefByte;
      reliefPixels[o + 3] = 255;
    }
  }

  await mkdir(outDir, { recursive: true });
  await writeFile(colorFile, encodePng(WIDTH, HEIGHT, pixels));
  await writeFile(reliefFile, encodePng(WIDTH, HEIGHT, reliefPixels));
  console.log(`[terrain] 已生成 ${WIDTH}×${HEIGHT} 画家式地貌配色与增强起伏贴图`);
  return true;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  await buildTerrain(root);
}
