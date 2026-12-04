import { describe, expect, it } from 'vitest';
import { levelIndexForDistance, mergeScreenPoints } from './lod';

describe('levelIndexForDistance', () => {
  it('按距离映射到洲/国/省/市/点位', () => {
    expect(levelIndexForDistance(3.2)).toBe(0);
    expect(levelIndexForDistance(2.5)).toBe(1);
    expect(levelIndexForDistance(1.8)).toBe(2);
    expect(levelIndexForDistance(1.4)).toBe(3);
    expect(levelIndexForDistance(1.2)).toBe(4);
  });

  it('边界值归入更近的层级', () => {
    expect(levelIndexForDistance(2.72)).toBe(1);
    expect(levelIndexForDistance(2.08)).toBe(2);
    expect(levelIndexForDistance(1.64)).toBe(3);
    expect(levelIndexForDistance(1.3)).toBe(4);
  });
});

describe('mergeScreenPoints', () => {
  it('半径内的点合并，半径外保持独立', () => {
    const groups = mergeScreenPoints(
      [
        { id: 'a', x: 0, y: 0 },
        { id: 'b', x: 10, y: 0 },
        { id: 'c', x: 200, y: 200 },
      ],
      40,
    );
    expect(groups.length).toBe(2);
    expect(groups[0].map((p) => p.id)).toEqual(['a', 'b']);
    expect(groups[1].map((p) => p.id)).toEqual(['c']);
  });

  it('结果与输入顺序无关（按 id 稳定排序）', () => {
    const first = mergeScreenPoints(
      [
        { id: 'b', x: 0, y: 0 },
        { id: 'a', x: 5, y: 0 },
      ],
      40,
    );
    const second = mergeScreenPoints(
      [
        { id: 'a', x: 5, y: 0 },
        { id: 'b', x: 0, y: 0 },
      ],
      40,
    );
    expect(first.map((g) => g.map((p) => p.id))).toEqual(
      second.map((g) => g.map((p) => p.id)),
    );
  });

  it('空输入返回空数组', () => {
    expect(mergeScreenPoints([], 40)).toEqual([]);
  });
});
