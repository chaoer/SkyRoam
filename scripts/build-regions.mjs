import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
import { searchKeysFor } from './build-manifest.mjs';

const CONTINENTS = {
  Asia: { code: 'asia', zh: '亚洲', en: 'Asia' },
  Europe: { code: 'europe', zh: '欧洲', en: 'Europe' },
  Africa: { code: 'africa', zh: '非洲', en: 'Africa' },
  'North America': { code: 'north-america', zh: '北美洲', en: 'North America' },
  'South America': { code: 'south-america', zh: '南美洲', en: 'South America' },
  Oceania: { code: 'oceania', zh: '大洋洲', en: 'Oceania' },
  Antarctica: { code: 'antarctica', zh: '南极洲', en: 'Antarctica' },
};

/* PNG 编码见 ./png.mjs */

/* 光栅化见 ./raster.mjs */

/* ----------------------------- 国家数据 ----------------------------- */

function bboxOfGeometry(geometry) {
  let minLat = 90;
  let maxLat = -90;
  let minLon = 180;
  let maxLon = -180;
  const visit = (coords) => {
    if (typeof coords[0] === 'number') {
      minLon = Math.min(minLon, coords[0]);
      maxLon = Math.max(maxLon, coords[0]);
      minLat = Math.min(minLat, coords[1]);
      maxLat = Math.max(maxLat, coords[1]);
      return;
    }
    coords.forEach(visit);
  };
  if (geometry?.coordinates) visit(geometry.coordinates);
  return { minLat, maxLat, minLon, maxLon };
}

async function exists(file) {
  try {
    await access(file, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

export async function buildRegions(root) {
  const srcFile = path.join(root, 'data-src', 'countries-110m.json');
  if (!(await exists(srcFile))) {
    console.warn('[regions] 缺少 data-src/countries-110m.json，跳过国家名录索引');
    return false;
  }

  const geo = JSON.parse(await readFile(srcFile, 'utf8'));
  const features = geo.features ?? [];

  const countries = [];
  for (const feature of features) {
    const p = feature.properties ?? {};
    const continentName = String(p.CONTINENT ?? '');
    const continent = CONTINENTS[continentName];
    if (!continent) continue;
    if (continentName === 'Seven seas (open ocean)') continue;

    const iso2Raw = String(p.ISO_A2 ?? '').toUpperCase();
    const iso3Raw = String(p.ISO_A3 ?? '').toUpperCase();
    const iso2 = /^[A-Z]{2}$/.test(iso2Raw) && !iso2Raw.startsWith('-') ? iso2Raw : null;
    const iso3 = /^[A-Z]{3}$/.test(iso3Raw) && !iso3Raw.startsWith('-') ? iso3Raw : null;
    const nameZh = p.NAME_ZH || p.NAME || p.NAME_EN || iso2 || iso3 || '未知';
    const nameEn = p.NAME_EN || nameZh;

    const bbox = bboxOfGeometry(feature.geometry);
    const labelLon = Number.isFinite(Number(p.LABEL_X)) ? Number(p.LABEL_X) : (bbox.minLon + bbox.maxLon) / 2;
    const labelLat = Number.isFinite(Number(p.LABEL_Y)) ? Number(p.LABEL_Y) : (bbox.minLat + bbox.maxLat) / 2;

    countries.push({
      iso2,
      iso3,
      name: { zh: nameZh, en: nameEn },
      continent,
      label: { lat: Number(labelLat.toFixed(3)), lon: Number(labelLon.toFixed(3)) },
      bbox: {
        minLat: Number(bbox.minLat.toFixed(3)),
        maxLat: Number(bbox.maxLat.toFixed(3)),
        minLon: Number(bbox.minLon.toFixed(3)),
        maxLon: Number(bbox.maxLon.toFixed(3)),
      },
      searchKeys: searchKeysFor([nameZh, nameEn, iso2 ?? '', iso3 ?? '']),
    });
  }

  countries.sort((a, b) => a.name.zh.localeCompare(b.name.zh, 'zh'));

  const adminDir = path.join(root, 'public', 'data', 'admin');
  await mkdir(adminDir, { recursive: true });
  await writeFile(
    path.join(adminDir, 'regions.json'),
    JSON.stringify({ version: 1, countries }, null, 2),
    'utf8',
  );

  console.log(`[regions] 已生成 ${countries.length} 个国家/地区索引`);
  return true;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  await buildRegions(root);
}
