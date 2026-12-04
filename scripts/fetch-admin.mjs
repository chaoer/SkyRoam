import { writeFile, mkdir, access } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';

const DATA_V = 'https://geo.datav.aliyun.com/areas_v3/bound';
const FIXED = [
  { url: `${DATA_V}/100000_full.json`, file: 'china-provinces.json', binary: false },
  { url: `${DATA_V}/100000.json`, file: 'china-outline.json', binary: false },
  {
    url: 'https://unpkg.com/three-globe/example/img/earth-topology.png',
    file: 'earth-topology.png',
    binary: true,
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

async function download(url, target, binary) {
  const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if (binary) {
    await writeFile(target, Buffer.from(await res.arrayBuffer()));
  } else {
    const text = await res.text();
    if (!text.includes('FeatureCollection') && !text.includes('"type"')) {
      throw new Error('unexpected payload');
    }
    await writeFile(target, text, 'utf8');
  }
}

export async function fetchAdminData(root) {
  const dir = path.join(root, 'data-src');
  await mkdir(dir, { recursive: true });
  for (const item of FIXED) {
    const target = path.join(dir, item.file);
    if (await exists(target)) continue;
    try {
      console.log(`[admin] downloading ${item.file} ...`);
      await download(item.url, target, item.binary);
    } catch (err) {
      console.warn(`[admin] 无法获取 ${item.file}：${err.message}`);
    }
  }
  return true;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  await fetchAdminData(root);
}
