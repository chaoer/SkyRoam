import { describe, expect, it } from 'vitest';
import { buildTree, normalize, searchKeysFor, slugify } from './build-manifest.mjs';

function scene(id, lat, lon, province, city, county, zhNames) {
  return {
    id,
    name: { zh: zhNames[0], en: zhNames[1] },
    coords: { lat, lon },
    admin: {
      continent: 'asia',
      countryISO: 'CN',
      province,
      city,
      county,
    },
    adminNames: {
      zh: ['亚洲', '中国', province, city, county],
      en: ['Asia', 'China', province, city, county],
    },
  };
}

const scenes = [
  scene('forbidden-city', 39.92, 116.4, '北京市', '北京市', '东城区', ['故宫', 'Forbidden City']),
  scene('west-lake', 30.25, 120.14, '浙江省', '杭州市', '西湖区', ['西湖', 'West Lake']),
  scene('huangshan', 30.13, 118.17, '浙江省', '杭州市', '西湖区', ['黄山', 'Huangshan']),
];

describe('buildTree', () => {
  const tree = buildTree(scenes);

  it('按洲 → 国 → 省 → 市建立层级', () => {
    expect(tree.length).toBe(1);
    expect(tree[0].level).toBe('continent');
    expect(tree[0].name.zh).toBe('亚洲');
    expect(tree[0].children.length).toBe(1);

    const china = tree[0].children[0];
    expect(china.id).toBe('CN');
    expect(china.sceneCount).toBe(3);
    expect(china.children.length).toBe(2);
  });

  it('子节点按景点数排序并正确计数', () => {
    const zhejiang = tree[0].children[0].children.find((n) => n.name.zh === '浙江省');
    expect(zhejiang.sceneCount).toBe(2);
    const beijing = tree[0].children[0].children.find((n) => n.name.zh === '北京市');
    expect(beijing.sceneCount).toBe(1);
  });

  it('节点带质心、路径与搜索键', () => {
    const china = tree[0].children[0];
    expect(china.centroid.lat).toBeGreaterThan(30);
    expect(china.centroid.lat).toBeLessThan(40);
    expect(china.path).toEqual(['亚洲', '中国']);
    expect(china.searchKeys).toContain('zhongguo');
  });

  it('叶子节点记录场景 id', () => {
    const hangzhou = tree[0].children[0].children
      .find((n) => n.name.zh === '浙江省')
      .children.find((n) => n.name.zh === '杭州市');
    expect(hangzhou.sceneIds.sort()).toEqual(['huangshan', 'west-lake']);
  });
});

describe('搜索键', () => {
  it('中文生成全拼与首字母', () => {
    const keys = searchKeysFor(['故宫']);
    expect(keys).toContain('故宫');
    expect(keys).toContain('gugong');
    expect(keys).toContain('gg');
  });

  it('英文大小写归一', () => {
    const keys = searchKeysFor(['West Lake']);
    expect(keys).toContain('westlake');
  });

  it('normalize 去除空白与标点', () => {
    expect(normalize(' 北 京 · 市 ')).toBe('北京市');
  });

  it('slugify 生成稳定的拼音 id', () => {
    expect(slugify('北京市')).toBe('bei-jing-shi');
    expect(slugify('北京市')).toBe(slugify('北京市'));
  });
});
