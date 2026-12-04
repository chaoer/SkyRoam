import type { AdminCountry, RegionLevel, RegionNode, SceneRecord } from './types';

export interface SearchHit {
  kind: 'scene' | 'region';
  id: string;
  title: string;
  subtitle: string;
  keys: string[];
  level: RegionLevel | 'point';
  centroid: { lat: number; lon: number };
  scene?: SceneRecord;
  node?: RegionNode;
  hasScenes: boolean;
}

export function normalizeQuery(text: string): string {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[\s　]+/g, '')
    .replace(/[·•,，.。:：;；!！?？'"“”‘’()（）[\]【】<>《》/\\|_—\-]+/g, '');
}

export class SearchIndex {
  readonly hits: SearchHit[] = [];

  constructor(scenes: SceneRecord[], tree: RegionNode[], countries: AdminCountry[]) {
    this.collectNodes(tree);
    this.collectScenes(scenes);
    const withScenes = new Set(
      countries
        .filter((c) => scenes.some((s) => s.admin.countryISO === c.iso2))
        .map((c) => c.iso2 ?? c.iso3 ?? c.name.en),
    );
    this.collectCountries(countries, withScenes);
  }

  private collectNodes(nodes: RegionNode[]): void {
    for (const node of nodes) {
      if (node.sceneCount > 0) {
        this.hits.push({
          kind: 'region',
          id: `region:${node.level}:${node.id}`,
          title: node.name.zh,
          subtitle: this.regionSubtitle(node),
          keys: node.searchKeys,
          level: node.level,
          centroid: node.centroid,
          node,
          hasScenes: true,
        });
      }
      this.collectNodes(node.children);
    }
  }

  private collectScenes(scenes: SceneRecord[]): void {
    for (const scene of scenes) {
      this.hits.push({
        kind: 'scene',
        id: `scene:${scene.id}`,
        title: scene.name.zh,
        subtitle: scene.adminNames.zh.slice(0, 4).join(' / '),
        keys: scene.searchKeys,
        level: 'point',
        centroid: { lat: scene.coords.lat, lon: scene.coords.lon },
        scene,
        hasScenes: true,
      });
    }
  }

  private collectCountries(countries: AdminCountry[], covered: Set<string>): void {
    for (const country of countries) {
      const code = country.iso2 ?? country.iso3 ?? country.name.en;
      if (covered.has(code)) continue;
      this.hits.push({
        kind: 'region',
        id: `country:${code}`,
        title: country.name.zh,
        subtitle: `${country.continent.zh} · 尚未收录景点`,
        keys: country.searchKeys ?? [country.name.zh, country.name.en, country.iso2 ?? '', country.iso3 ?? ''],
        level: 'country',
        centroid: country.label,
        hasScenes: false,
      });
    }
  }

  private regionSubtitle(node: RegionNode): string {
    const parent = node.path.slice(0, -1).join(' / ');
    const count = `${node.sceneCount} 个景点`;
    return parent ? `${parent} · ${count}` : count;
  }

  search(query: string, limit = 12): SearchHit[] {
    const q = normalizeQuery(query);
    if (!q) return [];
    const scored: { hit: SearchHit; score: number }[] = [];
    for (const hit of this.hits) {
      let best = 0;
      for (const rawKey of hit.keys) {
        const key = normalizeQuery(rawKey);
        if (!key) continue;
        if (key === q) best = Math.max(best, 130);
        else if (key.startsWith(q)) best = Math.max(best, 108);
        else if (key.includes(q)) best = Math.max(best, 76);
      }
      if (!best) continue;
      const bonus = hit.kind === 'scene' ? 12 : 0;
      scored.push({ hit, score: best + bonus });
    }
    scored.sort((a, b) => b.score - a.score || a.hit.title.length - b.hit.title.length);
    return scored.slice(0, limit).map((s) => s.hit);
  }
}
