import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

function polygonGroups(geometry) {
  if (!geometry?.coordinates) return [];
  if (geometry.type === 'Polygon') return [geometry.coordinates];
  if (geometry.type === 'MultiPolygon') return geometry.coordinates;
  return [];
}

/**
 * 场景 → 省级行政区矢量多边形。运行时用这些多边形绘制高分辨率遮罩与金色省界。
 * 只到省一级：同一省内的任意景点访问后，整省散雾。
 */
export async function buildRegionPolygons(root) {
  let manifest;
  try {
    manifest = JSON.parse(
      await readFile(path.join(root, 'public', 'data', 'scenes.json'), 'utf8'),
    );
  } catch {
    console.warn('[region-geo] 缺少 scenes.json，跳过省级多边形生成');
    return false;
  }

  let provinces;
  try {
    provinces = JSON.parse(
      await readFile(path.join(root, 'data-src', 'china-provinces.json'), 'utf8'),
    );
  } catch {
    console.warn('[region-geo] 缺少 china-provinces.json，跳过省级多边形生成');
    return false;
  }

  const provinceByName = new Map();
  for (const feature of provinces.features ?? []) {
    if (feature.properties?.name) provinceByName.set(feature.properties.name, feature);
  }

  const regions = {};
  const sceneRegions = {};

  for (const scene of manifest.scenes ?? []) {
    const province =
      provinceByName.get(scene.admin.province) ?? provinceByName.get(scene.admin.city);
    if (!province) continue;
    const key = `province:${province.properties.name}`;
    if (!regions[key]) {
      regions[key] = {
        name: province.properties.name,
        level: 'province',
        polygons: polygonGroups(province.geometry),
      };
    }
    sceneRegions[scene.id] = key;
  }

  const outDir = path.join(root, 'public', 'data', 'admin');
  await mkdir(outDir, { recursive: true });
  await writeFile(
    path.join(outDir, 'region-polygons.json'),
    JSON.stringify({ regions, sceneRegions }),
  );
  console.log(
    `[region-geo] ${Object.keys(regions).length} 个省级多边形，覆盖 ${Object.keys(sceneRegions).length} 个场景`,
  );
  return true;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  await buildRegionPolygons(root);
}
