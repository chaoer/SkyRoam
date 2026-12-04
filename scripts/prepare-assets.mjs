import path from 'node:path';
import { fetchGeoData } from './fetch-geo.mjs';
import { fetchAdminData } from './fetch-admin.mjs';
import { buildGeo } from './build-geo.mjs';
import { buildBorders } from './build-borders.mjs';
import { buildTerrain } from './build-terrain.mjs';
import { buildManifest } from './build-manifest.mjs';
import { buildRegions } from './build-regions.mjs';
import { buildRegionPolygons } from './build-region-polygons.mjs';
import { buildFog } from './build-fog.mjs';
import { vendorThree } from './vendor-three.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

async function step(name, fn) {
  try {
    await fn();
  } catch (err) {
    console.error(`[prepare] ${name} 失败：${err.stack || err.message}`);
  }
}

await step('three runtime', () => vendorThree(root));
await step('admin fetch', () => fetchAdminData(root));
await step('geo fetch', () => fetchGeoData(root));
await step('geo bake', () => buildGeo(root));
await step('borders', () => buildBorders(root));
await step('terrain', () => buildTerrain(root));
await step('manifest', () => buildManifest(root));
await step('regions', () => buildRegions(root));
await step('region polygons', () => buildRegionPolygons(root));
await step('fog', () => buildFog(root));
