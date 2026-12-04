export type SceneType = 'webgl' | '3dgs' | 'video' | 'html';
export type SceneStatus = 'live' | 'preview' | 'draft';
export type RegionLevel = 'continent' | 'country' | 'province' | 'city' | 'county';

export interface AdminRegion {
  continent: string;
  countryISO: string;
  province: string;
  city: string;
  county: string;
}

export interface LatLon {
  lat: number;
  lon: number;
}

export interface BBox {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

export interface SceneMeta {
  schemaVersion: number;
  id: string;
  name: { zh: string; en: string; pinyin?: string[]; initials?: string[] };
  aliases?: string[];
  type: SceneType;
  coords: LatLon & { viewZoom?: number };
  clarityRadiusKm?: number;
  admin: AdminRegion;
  adminNames: { zh: string[]; en: string[] };
  entry: string;
  embed?: { origin: string; sandbox?: string[]; allow?: string[] } | null;
  thumbnail?: string;
  desc?: { zh: string; en?: string };
  tags?: string[];
  license: { code: string; attribution: string; sourceUrl?: string | null };
  credits?: { role: string; name: string }[];
  generator?: { kind: 'hand' | 'agent'; model?: string; promptRef?: string };
  assets?: { format?: string; bytes?: number; baseUrl?: string | null };
  status?: SceneStatus;
}

export interface SceneRecord extends SceneMeta {
  folder: string;
  entryPath: string;
  thumbPath: string | null;
  searchKeys: string[];
}

export interface RegionNode {
  id: string;
  level: RegionLevel;
  name: { zh: string; en: string };
  centroid: LatLon;
  bbox: BBox;
  sceneCount: number;
  sceneIds: string[];
  path: string[];
  searchKeys: string[];
  children: RegionNode[];
}

export interface SceneManifest {
  schemaVersion: number;
  generatedAt: string;
  scenes: SceneRecord[];
  facets: {
    tree: RegionNode[];
    countries: Record<string, { sceneCount: number; nameZh?: string }>;
  };
  stats: { total: number; byType: Record<string, number> };
}

export interface AdminCountry {
  iso2: string | null;
  iso3: string | null;
  name: { zh: string; en: string };
  continent: { code: string; zh: string; en: string };
  label: LatLon;
  bbox: BBox;
  searchKeys?: string[];
}

export interface AdminRegionsFile {
  version: number;
  countries: AdminCountry[];
}

export interface RegionPolygon {
  name: string;
  level: 'city' | 'province';
  province?: string;
  /** polygons → rings → points([lon, lat]) */
  polygons: number[][][][];
}

export interface RegionPolygonsFile {
  regions: Record<string, RegionPolygon>;
  sceneRegions: Record<string, string>;
}
