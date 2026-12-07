import { describe, expect, it } from 'vitest';
import {
  clusterScenesByDistance,
  levelIndexForDistance,
  mergeOverlappingMarkers,
} from './lod';

describe('levelIndexForDistance', () => {
  it('按距离映射到洲/国/省/市/点位', () => {
    expect(levelIndexForDistance(4.5)).toBe(0);
    expect(levelIndexForDistance(3.6)).toBe(1);
    expect(levelIndexForDistance(2.5)).toBe(2);
    expect(levelIndexForDistance(1.6)).toBe(3);
    expect(levelIndexForDistance(1.2)).toBe(4);
  });

  it('边界值归入更近的层级', () => {
    expect(levelIndexForDistance(4.2)).toBe(1);
    expect(levelIndexForDistance(3.2)).toBe(2);
    expect(levelIndexForDistance(1.9)).toBe(3);
    expect(levelIndexForDistance(1.32)).toBe(4);
  });
});

describe('clusterScenesByDistance', () => {
  const point = (id: string, lat: number, lon: number, cityKey = 'wuhan') => ({
    id,
    lat,
    lon,
    cityKey,
  });

  it('同城 1km 内的景点合并为一簇', () => {
    const groups = clusterScenesByDistance(
      [point('a', 30.5449, 114.3026), point('b', 30.5504, 114.2934)],
      20,
    );
    expect(groups.length).toBe(1);
    expect(groups[0].map((p) => p.id)).toEqual(['a', 'b']);
  });

  it('同城超过 20km 的景点分开显示', () => {
    // 黄鹤楼 ↔ 华为武汉研究所约 22km
    const groups = clusterScenesByDistance(
      [point('a', 30.5449, 114.3026), point('b', 30.4969, 114.5295)],
      20,
    );
    expect(groups.length).toBe(2);
  });

  it('不同城市即使很近也不合并', () => {
    const groups = clusterScenesByDistance(
      [point('a', 30.5449, 114.3026, 'wuhan'), point('b', 30.5504, 114.2934, 'ezhou')],
      20,
    );
    expect(groups.length).toBe(2);
  });

  it('20km 边界内合并，边界外分开', () => {
    const inside = clusterScenesByDistance(
      [point('a', 0, 0), point('b', 19.99 / 111.19, 0)],
      20,
    );
    expect(inside.length).toBe(1);
    const outside = clusterScenesByDistance(
      [point('a', 0, 0), point('b', 20.01 / 111.19, 0)],
      20,
    );
    expect(outside.length).toBe(2);
  });

  it('按两两距离约束，不沿链式传递拉长簇', () => {
    // a-b 15km，b-c 15km，a-c 30km：c 不应并入 [a, b]
    const groups = clusterScenesByDistance(
      [
        point('a', 0, 0),
        point('b', 15 / 111.19, 0),
        point('c', 30 / 111.19, 0),
      ],
      20,
    );
    expect(groups.map((g) => g.map((p) => p.id))).toEqual([['a', 'b'], ['c']]);
  });

  it('结果与输入顺序无关（按 id 稳定排序）', () => {
    const a = point('a', 30.5449, 114.3026);
    const b = point('b', 30.4969, 114.5295);
    expect(clusterScenesByDistance([a, b], 20)).toEqual(
      clusterScenesByDistance([b, a], 20),
    );
  });

  it('空输入返回空数组', () => {
    expect(clusterScenesByDistance([], 20)).toEqual([]);
  });
});

describe('mergeOverlappingMarkers', () => {
  const marker = (key: string, x: number, y: number, w = 40, h = 40) => ({
    key,
    rect: { x, y, w, h },
    item: key,
  });

  it('视觉矩形相交的标记合并', () => {
    const groups = mergeOverlappingMarkers([marker('a', 0, 0), marker('b', 30, 0)], 0);
    expect(groups).toEqual([['a', 'b']]);
  });

  it('视觉矩形分离的标记各自成组', () => {
    const groups = mergeOverlappingMarkers([marker('a', 0, 0), marker('b', 50, 0)], 0);
    expect(groups).toEqual([['a'], ['b']]);
  });

  it('间隙小于 pad 时合并，大于 pad 时分开', () => {
    // a 占 0–40，b 从 46 开始，间隙 6
    expect(mergeOverlappingMarkers([marker('a', 0, 0), marker('b', 46, 0)], 8).length).toBe(1);
    // b 从 50 开始，间隙 10
    expect(mergeOverlappingMarkers([marker('a', 0, 0), marker('b', 50, 0)], 8).length).toBe(2);
  });

  it('链式相交归入同一组', () => {
    const groups = mergeOverlappingMarkers(
      [marker('a', 0, 0), marker('b', 30, 0), marker('c', 60, 0)],
      0,
    );
    expect(groups).toEqual([['a', 'b', 'c']]);
  });

  it('结果与输入顺序无关（按 key 稳定排序）', () => {
    const a = marker('a', 0, 0);
    const b = marker('b', 20, 0);
    expect(mergeOverlappingMarkers([a, b], 0)).toEqual(mergeOverlappingMarkers([b, a], 0));
  });

  it('空输入返回空数组', () => {
    expect(mergeOverlappingMarkers([], 8)).toEqual([]);
  });
});
