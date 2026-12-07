import { describe, expect, it } from 'vitest';
import { distanceKm, latLonToVector3, horizonDot, vector3ToLatLon } from './geo';

describe('geo 数学', () => {
  it('经纬度 → 三维 → 经纬度 往返一致', () => {
    const v = latLonToVector3(31.2397, 121.4998, 1);
    const back = vector3ToLatLon(v);
    expect(back.lat).toBeCloseTo(31.2397, 4);
    expect(back.lon).toBeCloseTo(121.4998, 4);
  });

  it('西经与南纬同样往返一致', () => {
    const v = latLonToVector3(-13.16, -72.54, 1);
    const back = vector3ToLatLon(v);
    expect(back.lat).toBeCloseTo(-13.16, 4);
    expect(back.lon).toBeCloseTo(-72.54, 4);
  });

  it('地平线阈值随相机距离变化', () => {
    expect(horizonDot(2)).toBeCloseTo(0.5, 6);
    expect(horizonDot(4)).toBeCloseTo(0.25, 6);
    expect(horizonDot(1)).toBeCloseTo(1, 6);
  });
});

describe('distanceKm', () => {
  it('同一点距离为 0', () => {
    expect(distanceKm(30.5449, 114.3026, 30.5449, 114.3026)).toBeCloseTo(0, 6);
  });

  it('一度纬度约 111.19km', () => {
    expect(distanceKm(0, 0, 1, 0)).toBeCloseTo(111.19, 1);
  });

  it('北京到上海约 1067km', () => {
    expect(distanceKm(39.9042, 116.4074, 31.2304, 121.4737)).toBeGreaterThan(1050);
    expect(distanceKm(39.9042, 116.4074, 31.2304, 121.4737)).toBeLessThan(1085);
  });

  it('跨 180° 经线取短弧', () => {
    expect(distanceKm(0, 179.9, 0, -179.9)).toBeCloseTo(22.26, 1);
  });
});
