import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { projectToSphere, unwrapRing } from './geo-lib.mjs';
import { ringsOfGeometry } from './raster.mjs';

function emitRing(out, ring, radius) {
  if (!ring || ring.length < 2) return;
  for (let i = 0; i < ring.length; i++) {
    const [lon1, lat1] = ring[i];
    const [lon2, lat2] = ring[(i + 1) % ring.length];
    if (Math.abs(lon1 - lon2) < 1e-9 && Math.abs(lat1 - lat2) < 1e-9) continue;
    out.push(...projectToSphere(lon1, lat1, radius));
    out.push(...projectToSphere(lon2, lat2, radius));
  }
}

async function writeBin(file, values) {
  await writeFile(file, Buffer.from(new Float32Array(values).buffer));
}

export async function buildBorders(root) {
  const srcDir = path.join(root, 'data-src');
  const outDir = path.join(root, 'public', 'data', 'geo');
  await mkdir(outDir, { recursive: true });

  const world = [];
  try {
    const countries = JSON.parse(await readFile(path.join(srcDir, 'countries-110m.json'), 'utf8'));
    for (const feature of countries.features ?? []) {
      const p = feature.properties ?? {};
      const iso = String(p.ISO_A2 ?? '').toUpperCase();
      const name = String(p.NAME ?? '');
      const nameZh = String(p.NAME_ZH ?? '');
      // 中国（含台港澳）的边界使用 DataV 权威数据，避免与我国标准地图冲突。
      if (['CN', 'TW', 'HK', 'MO'].includes(iso)) continue;
      if (/china|taiwan/i.test(name)) continue;
      if (nameZh === '中国' || nameZh === '台湾') continue;
      for (const ring of ringsOfGeometry(feature.geometry)) {
        emitRing(world, unwrapRing(ring), 1.005);
      }
    }
  } catch (err) {
    console.warn(`[borders] 世界国界不可用：${err.message}`);
  }
  await writeBin(path.join(outDir, 'world-borders.bin'), world);

  const china = [];
  try {
    const outline = JSON.parse(await readFile(path.join(srcDir, 'china-outline.json'), 'utf8'));
    for (const feature of outline.features ?? []) {
      for (const ring of ringsOfGeometry(feature.geometry)) {
        emitRing(china, ring, 1.0064);
      }
    }
  } catch (err) {
    console.warn(`[borders] 中国国界不可用：${err.message}`);
  }
  await writeBin(path.join(outDir, 'china-outline.bin'), china);

  const provinces = [];
  try {
    const data = JSON.parse(await readFile(path.join(srcDir, 'china-provinces.json'), 'utf8'));
    for (const feature of data.features ?? []) {
      for (const ring of ringsOfGeometry(feature.geometry)) {
        emitRing(provinces, ring, 1.0058);
      }
    }
  } catch (err) {
    console.warn(`[borders] 中国省界不可用：${err.message}`);
  }
  await writeBin(path.join(outDir, 'china-provinces.bin'), provinces);

  console.log(
    `[borders] 世界 ${world.length / 6} 段，中国国界 ${china.length / 6} 段，省界 ${provinces.length / 6} 段`,
  );
  return true;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  await buildBorders(root);
}
