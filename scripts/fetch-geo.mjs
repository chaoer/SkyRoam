import { mkdir, access } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';

const SOURCES = [
  {
    url: 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson',
    file: 'land-110m.geojson',
  },
  {
    url: 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson',
    file: 'countries-110m.json',
  },
];

async function exists(file) {
  try {
    await access(file, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

export async function fetchGeoData(root) {
  const dir = path.join(root, 'data-src');
  await mkdir(dir, { recursive: true });
  let ok = true;
  for (const source of SOURCES) {
    const target = path.join(dir, source.file);
    if (await exists(target)) continue;
    try {
      console.log(`[geo] downloading ${source.file} ...`);
      const res = await fetch(source.url, { signal: AbortSignal.timeout(90000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (!text.includes('"type"')) throw new Error('unexpected payload');
      const { writeFile } = await import('node:fs/promises');
      await writeFile(target, text, 'utf8');
      console.log(`[geo] saved ${source.file} (${(text.length / 1024).toFixed(0)}KB)`);
    } catch (err) {
      ok = false;
      console.warn(`[geo] could not fetch ${source.file}: ${err.message}`);
      console.warn('[geo] 离线模式下大陆将不显示；请手动把 Natural Earth GeoJSON 放入 data-src/。');
    }
  }
  return ok;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  await fetchGeoData(root);
}
