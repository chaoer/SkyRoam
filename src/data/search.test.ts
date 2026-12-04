import { describe, expect, it } from 'vitest';
import { SearchIndex, normalizeQuery } from './search';
import type { AdminCountry, RegionNode, SceneRecord } from './types';

function node(overrides: Partial<RegionNode>): RegionNode {
  return {
    id: 'node',
    level: 'country',
    name: { zh: '节点', en: 'Node' },
    centroid: { lat: 0, lon: 0 },
    bbox: { minLat: 0, maxLat: 0, minLon: 0, maxLon: 0 },
    sceneCount: 1,
    sceneIds: [],
    path: ['节点'],
    searchKeys: [],
    children: [],
    ...overrides,
  };
}

function scene(overrides: Partial<SceneRecord>): SceneRecord {
  return {
    schemaVersion: 1,
    id: 'scene-a',
    name: { zh: '故宫', en: 'Forbidden City' },
    type: 'webgl',
    coords: { lat: 39.9, lon: 116.4 },
    admin: {
      continent: 'asia',
      countryISO: 'CN',
      province: '北京市',
      city: '北京市',
      county: '东城区',
    },
    adminNames: {
      zh: ['亚洲', '中国', '北京市', '北京市', '东城区'],
      en: ['Asia', 'China', 'Beijing', 'Beijing', 'Dongcheng'],
    },
    entry: 'index.html',
    license: { code: 'CC-BY-4.0', attribution: 'Test' },
    folder: 'scenes/asia/china/beijing/dongcheng/scene-a',
    entryPath: 'scenes/asia/china/beijing/dongcheng/scene-a/index.html',
    thumbPath: null,
    searchKeys: ['故宫', 'gugong', 'gg', 'forbiddencity'],
    ...overrides,
  };
}

const chinaNode = node({
  id: 'CN',
  name: { zh: '中国', en: 'China' },
  path: ['亚洲', '中国'],
  sceneCount: 2,
  searchKeys: ['中国', 'zhongguo', 'zg'],
});

const tree = [
  node({
    id: 'asia',
    level: 'continent',
    name: { zh: '亚洲', en: 'Asia' },
    path: ['亚洲'],
    sceneCount: 2,
    searchKeys: ['亚洲', 'yazhou', 'yz'],
    children: [chinaNode],
  }),
];

const countries: AdminCountry[] = [
  {
    iso2: 'CN',
    iso3: 'CHN',
    name: { zh: '中国', en: 'China' },
    continent: { code: 'asia', zh: '亚洲', en: 'Asia' },
    label: { lat: 35, lon: 104 },
    bbox: { minLat: 0, maxLat: 0, minLon: 0, maxLon: 0 },
    searchKeys: ['中国', 'zhongguo', 'zg'],
  },
  {
    iso2: 'JP',
    iso3: 'JPN',
    name: { zh: '日本', en: 'Japan' },
    continent: { code: 'asia', zh: '亚洲', en: 'Asia' },
    label: { lat: 36, lon: 138 },
    bbox: { minLat: 0, maxLat: 0, minLon: 0, maxLon: 0 },
    searchKeys: ['日本', 'riben', 'rb', 'japan'],
  },
];

const index = new SearchIndex([scene({})], tree, countries);

describe('SearchIndex', () => {
  it('中文命中景点', () => {
    const hits = index.search('故宫');
    expect(hits[0]?.kind).toBe('scene');
    expect(hits[0]?.title).toBe('故宫');
  });

  it('拼音首字母命中', () => {
    expect(index.search('gg')[0]?.title).toBe('故宫');
  });

  it('英文命中', () => {
    expect(index.search('forbidden city')[0]?.title).toBe('故宫');
  });

  it('区域层级可检索', () => {
    const hits = index.search('中国');
    expect(hits.some((h) => h.kind === 'region' && h.node?.id === 'CN')).toBe(true);
  });

  it('无景点国家返回尚未探索标记', () => {
    const hit = index.search('日本')[0];
    expect(hit?.title).toBe('日本');
    expect(hit?.hasScenes).toBe(false);
  });

  it('空查询无结果', () => {
    expect(index.search('   ')).toEqual([]);
  });

  it('无匹配时返回空数组', () => {
    expect(index.search('不存在的景点')).toEqual([]);
  });

  it('normalizeQuery 去除空格和标点', () => {
    expect(normalizeQuery(' Bei Jing · 北京 ')).toBe('beijing北京');
  });
});
