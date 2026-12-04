import type { AdminRegionsFile, RegionPolygonsFile, SceneManifest } from './types';

export function assetUrl(relative: string): string {
  return new URL(relative, document.baseURI).href;
}

export async function fetchJson<T>(relative: string): Promise<T> {
  const res = await fetch(assetUrl(relative), { cache: 'no-cache' });
  if (!res.ok) throw new Error(`加载 ${relative} 失败（HTTP ${res.status}）`);
  return (await res.json()) as T;
}

export function loadManifest(): Promise<SceneManifest> {
  return fetchJson<SceneManifest>('data/scenes.json');
}

export function loadAdminRegions(): Promise<AdminRegionsFile> {
  return fetchJson<AdminRegionsFile>('data/admin/regions.json');
}

export function loadRegionPolygons(): Promise<RegionPolygonsFile> {
  return fetchJson<RegionPolygonsFile>('data/admin/region-polygons.json');
}
