import { mkdir, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { encodePng } from './png.mjs';

const WIDTH = 2048;
const HEIGHT = 1024;
const DEG = Math.PI / 180;

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function hash3(x, y, z, seed) {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 17.13) * 43758.5453;
  return n - Math.floor(n);
}

function valueNoise3(x, y, z, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  let fx = x - xi;
  let fy = y - yi;
  let fz = z - zi;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const h = (a, b, c) => hash3(xi + a, yi + b, zi + c, seed);
  const x00 = h(0, 0, 0) * (1 - fx) + h(1, 0, 0) * fx;
  const x10 = h(0, 1, 0) * (1 - fx) + h(1, 1, 0) * fx;
  const x01 = h(0, 0, 1) * (1 - fx) + h(1, 0, 1) * fx;
  const x11 = h(0, 1, 1) * (1 - fx) + h(1, 1, 1) * fx;
  const y0 = x00 * (1 - fy) + x10 * fy;
  const y1 = x01 * (1 - fy) + x11 * fy;
  return y0 * (1 - fz) + y1 * fz;
}

function fbm3(x, y, z, octaves, seed) {
  let value = 0;
  let amp = 0.5;
  let fx = x;
  let fy = y;
  let fz = z;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise3(fx, fy, fz, seed + i * 19);
    fx = fx * 2.03 + 17.1;
    fy = fy * 2.03 + 17.1;
    fz = fz * 2.03 + 17.1;
    amp *= 0.5;
  }
  return value;
}

/**
 * 在球面上采样三维噪声，烘焙成等距圆柱双通道云图：
 * R = 大尺度云团，G = 细节。横向天然无缝，无 UV 接缝。
 */
export async function buildFog(root) {
  const outDir = path.join(root, 'public', 'data', 'fog');
  const outFile = path.join(outDir, 'clouds.png');

  try {
    const outStat = await stat(outFile);
    const scriptStat = await stat(new URL(import.meta.url));
    if (outStat.mtimeMs > scriptStat.mtimeMs) {
      console.log('[fog] 云图已是最新，跳过');
      return true;
    }
  } catch {
    /* 首次生成或文件缺失 */
  }

  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  let sumBase = 0;
  let sumDetail = 0;
  let minBase = 1;
  let maxBase = 0;
  let minDetail = 1;
  let maxDetail = 0;

  for (let y = 0; y < HEIGHT; y++) {
    const lat = 90 - ((y + 0.5) / HEIGHT) * 180;
    const la = lat * DEG;
    const cosLat = Math.cos(la);
    for (let x = 0; x < WIDTH; x++) {
      const lon = ((x + 0.5) / WIDTH) * 360 - 180;
      const lo = lon * DEG;
      const dx = cosLat * Math.cos(lo);
      const dy = Math.sin(la);
      const dz = -cosLat * Math.sin(lo);

      const base = fbm3(dx * 3.1, dy * 3.1, dz * 3.1, 5, 1);
      const detail = fbm3(dx * 8.6 + 5.2, dy * 8.6 - 3.1, dz * 8.6, 4, 7);
      const baseByte = Math.round(clamp01(base) * 255);
      const detailByte = Math.round(clamp01(detail) * 255);

      sumBase += base;
      sumDetail += detail;
      minBase = Math.min(minBase, base);
      maxBase = Math.max(maxBase, base);
      minDetail = Math.min(minDetail, detail);
      maxDetail = Math.max(maxDetail, detail);

      const offset = (y * WIDTH + x) * 4;
      pixels[offset] = baseByte;
      pixels[offset + 1] = detailByte;
      pixels[offset + 2] = 0;
      pixels[offset + 3] = 255;
    }
  }

  const count = WIDTH * HEIGHT;
  await mkdir(outDir, { recursive: true });
  await writeFile(outFile, encodePng(WIDTH, HEIGHT, pixels));
  console.log(
    `[fog] 云图已生成：base 均值 ${(sumBase / count).toFixed(3)} ` +
      `[${minBase.toFixed(2)}, ${maxBase.toFixed(2)}]，detail 均值 ${(sumDetail / count).toFixed(3)} ` +
      `[${minDetail.toFixed(2)}, ${maxDetail.toFixed(2)}]`,
  );
  return true;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  await buildFog(root);
}
