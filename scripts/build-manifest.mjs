import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { pinyin } from 'pinyin-pro';
import { latLonToVector, vectorToLatLon } from './geo-lib.mjs';

const SCHEMA_VERSION = 1;
const LEVELS = [
  { level: 'continent', nameIndex: 0, id: (s) => s.admin.continent || 'unknown' },
  { level: 'country', nameIndex: 1, id: (s) => s.admin.countryISO || 'XX' },
  { level: 'province', nameIndex: 2, id: (s) => slugify(s.admin.province) || 'province' },
  { level: 'city', nameIndex: 3, id: (s) => slugify(s.admin.city) || 'city' },
];

export function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[\s　]+/g, '')
    .replace(/[·•,，.。:：;；!！?？'"“”‘’()（）\[\]【】<>《》/\\|_—\-]+/g, '');
}

export function slugify(text) {
  try {
    const parts = pinyin(String(text ?? ''), {
      toneType: 'none',
      type: 'array',
      nonZh: 'consecutive',
    });
    return String(parts.join('-'))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
  } catch {
    return '';
  }
}

export function searchKeysFor(texts) {
  const keys = new Set();
  for (const raw of texts) {
    if (!raw) continue;
    const variants = [String(raw)];
    // “北京市 / 西湖区 / 广西壮族自治区”等行政后缀会影响首字母（bjs 而非 bj），补充去后缀变体。
    const stripped = String(raw)
      .replace(/(特别行政区|自治区|自治州|地区|省|市|区|县|旗)$/u, '')
      .trim();
    if (stripped && stripped !== String(raw)) variants.push(stripped);

    for (const text of variants) {
      const base = normalize(text);
      if (base) keys.add(base);
      if (/[一-鿿]/.test(text)) {
        try {
          const full = pinyin(text, {
            toneType: 'none',
            type: 'array',
            nonZh: 'consecutive',
          })
            .join('')
            .toLowerCase();
          const initials = pinyin(text, {
            pattern: 'first',
            toneType: 'none',
            type: 'array',
            nonZh: 'consecutive',
          })
            .join('')
            .toLowerCase();
          if (full) keys.add(full);
          if (initials.length >= 2) keys.add(initials);
        } catch {
          /* pinyin is optional */
        }
      }
      const ascii = text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '');
      if (ascii.length >= 2) keys.add(ascii);
    }
  }
  return [...keys].filter(Boolean).sort();
}

async function walk(dir) {
  const out = [];
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (entry.name.startsWith('_')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await walk(full)));
    } else if (entry.name === 'meta.json') {
      out.push(full);
    }
  }
  return out;
}

function toPosix(p) {
  return p.split(path.sep).join('/');
}

export async function collectScenes(root) {
  const scenesDir = path.join(root, 'public', 'scenes');
  const files = await walk(scenesDir);
  const scenes = [];
  for (const file of files) {
    const meta = JSON.parse(await readFile(file, 'utf8'));
    if (meta.status === 'draft') continue;
    const folder = toPosix(path.relative(path.join(root, 'public'), path.dirname(file)));
    const scene = {
      ...meta,
      folder,
      entryPath: `${folder}/${meta.entry || 'index.html'}`,
      thumbPath: meta.thumbnail ? `${folder}/${meta.thumbnail}` : null,
      searchKeys: searchKeysFor([
        meta.name?.zh,
        meta.name?.en,
        ...(meta.name?.pinyin ?? []),
        ...(meta.name?.initials ?? []),
        ...(meta.aliases ?? []),
        ...(meta.adminNames?.zh ?? []),
        ...(meta.adminNames?.en ?? []),
        ...(meta.tags ?? []),
      ]),
    };
    delete scene.draft;
    scenes.push(scene);
  }
  scenes.sort((a, b) => a.folder.localeCompare(b.folder));
  return scenes;
}

function meanLatLon(scenes) {
  let x = 0;
  let y = 0;
  let z = 0;
  for (const s of scenes) {
    const v = latLonToVector(s.coords.lat, s.coords.lon, 1);
    x += v[0];
    y += v[1];
    z += v[2];
  }
  const len = Math.hypot(x, y, z);
  if (len < 1e-6) return { lat: 0, lon: 0 };
  return vectorToLatLon(x / len, y / len, z / len);
}

function bboxOf(scenes) {
  let minLat = 90;
  let maxLat = -90;
  let minLon = 180;
  let maxLon = -180;
  for (const s of scenes) {
    minLat = Math.min(minLat, s.coords.lat);
    maxLat = Math.max(maxLat, s.coords.lat);
    minLon = Math.min(minLon, s.coords.lon);
    maxLon = Math.max(maxLon, s.coords.lon);
  }
  return { minLat, maxLat, minLon, maxLon };
}

function createNode(level, id, nameZh, nameEn, parentPath) {
  return {
    id,
    level,
    name: { zh: nameZh, en: nameEn || '' },
    centroid: { lat: 0, lon: 0 },
    bbox: { minLat: 0, maxLat: 0, minLon: 0, maxLon: 0 },
    sceneCount: 0,
    sceneIds: [],
    path: [...parentPath, nameZh],
    searchKeys: searchKeysFor([nameZh, nameEn]),
    children: [],
  };
}

export function buildTree(scenes) {
  const roots = [];
  const index = new Map();

  for (const scene of scenes) {
    let siblings = roots;
    let parentPath = [];
    for (const spec of LEVELS) {
      const idx = spec.nameIndex;
      const nameZh = scene.adminNames?.zh?.[idx] || scene.admin?.[spec.level] || '未命名';
      const nameEn = scene.adminNames?.en?.[idx] || '';
      let id = spec.id(scene);
      if (spec.level !== 'continent' && spec.level !== 'country') {
        id = id || `${spec.level}-${normalize(nameZh)}`;
      }
      const key = `${spec.level}:${id}`;
      let node = index.get(key);
      if (!node) {
        // id 冲突时（不同中文名同一拼音）追加序号
        let uniqueId = id;
        let n = 1;
        while (
          siblings.some((s) => s.id === uniqueId) &&
          siblings.find((s) => s.id === uniqueId).name.zh !== nameZh
        ) {
          n += 1;
          uniqueId = `${id}-${n}`;
        }
        node = createNode(spec.level, uniqueId, nameZh, nameEn, parentPath);
        index.set(`${spec.level}:${uniqueId}`, node);
        // 重新登记真实 key
        index.set(key, node);
        siblings.push(node);
      }
      node.sceneIds.push(scene.id);
      parentPath = node.path;
      siblings = node.children;
    }
  }

  const finalize = (node) => {
    const leafScenes = node.sceneIds
      .map((id) => scenes.find((s) => s.id === id))
      .filter(Boolean);
    node.sceneCount = node.sceneIds.length;
    const c = meanLatLon(leafScenes);
    node.centroid = { lat: Number(c.lat.toFixed(4)), lon: Number(c.lon.toFixed(4)) };
    const bbox = bboxOf(leafScenes);
    node.bbox = {
      minLat: Number(bbox.minLat.toFixed(4)),
      maxLat: Number(bbox.maxLat.toFixed(4)),
      minLon: Number(bbox.minLon.toFixed(4)),
      maxLon: Number(bbox.maxLon.toFixed(4)),
    };
    node.children.sort(
      (a, b) => b.sceneCount - a.sceneCount || a.name.zh.localeCompare(b.name.zh, 'zh'),
    );
    node.children.forEach(finalize);
  };
  roots.sort((a, b) => b.sceneCount - a.sceneCount || a.id.localeCompare(b.id));
  roots.forEach(finalize);
  return roots;
}

export async function buildManifest(root) {
  const scenes = await collectScenes(root);
  const tree = buildTree(scenes);

  const countries = {};
  const byType = {};
  for (const scene of scenes) {
    const iso = scene.admin?.countryISO || 'XX';
    countries[iso] = countries[iso] || { sceneCount: 0, nameZh: scene.adminNames?.zh?.[1] || iso };
    countries[iso].sceneCount += 1;
    byType[scene.type] = (byType[scene.type] || 0) + 1;
  }

  const manifest = {
    schemaVersion: SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    scenes,
    facets: { tree, countries },
    stats: { total: scenes.length, byType },
  };

  const outDir = path.join(root, 'public', 'data');
  await mkdir(outDir, { recursive: true });
  const outFile = path.join(outDir, 'scenes.json');
  await writeFile(outFile, JSON.stringify(manifest, null, 2), 'utf8');
  return manifest;
}

function comparable(manifest) {
  const copy = JSON.parse(JSON.stringify(manifest));
  delete copy.generatedAt;
  return JSON.stringify(copy);
}

export async function checkManifest(root) {
  const outFile = path.join(root, 'public', 'data', 'scenes.json');
  let existing;
  try {
    existing = JSON.parse(await readFile(outFile, 'utf8'));
  } catch {
    console.error('[manifest] 找不到 public/data/scenes.json，请先运行 npm run manifest');
    return false;
  }
  const fresh = JSON.parse(JSON.stringify(await collectAndBuild(root)));
  if (comparable(existing) !== comparable(fresh)) {
    console.error('[manifest] public/data/scenes.json 与场景 meta.json 不一致，请运行 npm run manifest');
    return false;
  }
  console.log(`[manifest] 一致，共 ${fresh.scenes.length} 个场景`);
  return true;
}

async function collectAndBuild(root) {
  const scenes = await collectScenes(root);
  const tree = buildTree(scenes);
  const countries = {};
  const byType = {};
  for (const scene of scenes) {
    const iso = scene.admin?.countryISO || 'XX';
    countries[iso] = countries[iso] || { sceneCount: 0, nameZh: scene.adminNames?.zh?.[1] || iso };
    countries[iso].sceneCount += 1;
    byType[scene.type] = (byType[scene.type] || 0) + 1;
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    scenes,
    facets: { tree, countries },
    stats: { total: scenes.length, byType },
  };
}

const isMain = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  if (process.argv.includes('--check')) {
    const ok = await checkManifest(root);
    process.exitCode = ok ? 0 : 1;
  } else {
    const manifest = await buildManifest(root);
    console.log(
      `[manifest] 已生成 ${manifest.scenes.length} 个场景，` +
        `${manifest.facets.tree.length} 个大洲节点`,
    );
  }
}
