import { describe, expect, it } from 'vitest';
import {
  alignRing,
  clampPolarRing,
  isPolarRing,
  latLonToVector,
  subdivideRing,
  unwrapRing,
  vectorToLatLon,
} from './geo-lib.mjs';

describe('unwrapRing', () => {
  it('跨反经线的环展开为连续经度', () => {
    const out = unwrapRing([
      [170, 10],
      [-175, 12],
      [-160, 8],
    ]);
    expect(out[1][0]).toBeCloseTo(185, 6);
    expect(out[2][0]).toBeCloseTo(200, 6);
  });

  it('普通环保持不变', () => {
    const out = unwrapRing([
      [10, 1],
      [12, 2],
      [14, 1],
    ]);
    expect(out.map((p) => p[0])).toEqual([10, 12, 14]);
  });
});

describe('subdivideRing', () => {
  it('长边被细分到不超过 maxStep', () => {
    const out = subdivideRing(
      [
        [0, 0],
        [10, 0],
      ],
      2,
    );
    expect(out.length).toBe(6);
    for (let i = 1; i < out.length; i++) {
      expect(Math.abs(out[i][0] - out[i - 1][0])).toBeLessThanOrEqual(2 + 1e-9);
    }
  });

  it('短边不插入点', () => {
    const out = subdivideRing(
      [
        [0, 0],
        [1, 0],
        [1, 1],
      ],
      2,
    );
    expect(out.length).toBe(3);
  });
});

describe('极地环', () => {
  const antarctic = [
    [-180, -90],
    [0, -90],
    [180, -90],
    [180, -70],
    [0, -68],
    [-180, -70],
  ];

  it('识别贴底极地环', () => {
    expect(isPolarRing(antarctic)).toBe(true);
  });

  it('钳制到指定纬度', () => {
    const clamped = clampPolarRing(antarctic, -85);
    expect(Math.min(...clamped.map((p) => p[1]))).toBe(-85);
  });

  it('普通环不被误判', () => {
    expect(
      isPolarRing([
        [100, 20],
        [110, 30],
        [120, 20],
      ]),
    ).toBe(false);
  });
});

describe('alignRing', () => {
  it('把洞平移到外环同一经度区间', () => {
    const hole = unwrapRing([
      [190, 0],
      [195, 1],
      [200, 0],
    ]);
    const aligned = alignRing(hole, 10);
    expect(aligned[0][0]).toBeCloseTo(-170, 6);
  });
});

describe('球面投影', () => {
  it('经纬度往返一致', () => {
    const [x, y, z] = latLonToVector(39.9163, 116.3972, 1);
    const back = vectorToLatLon(x, y, z);
    expect(back.lat).toBeCloseTo(39.9163, 4);
    expect(back.lon).toBeCloseTo(116.3972, 4);
  });

  it('南半球与负经度往返一致', () => {
    const [x, y, z] = latLonToVector(-33.86, -151.2, 1);
    const back = vectorToLatLon(x, y, z);
    expect(back.lat).toBeCloseTo(-33.86, 4);
    expect(back.lon).toBeCloseTo(-151.2, 4);
  });
});
