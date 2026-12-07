import { LOD_THRESHOLDS } from '../config';
import { distanceKm } from './geo';

export type LodLevel = 0 | 1 | 2 | 3 | 4;

/** 相机距离 → 显示层级：0 洲 / 1 国 / 2 省 / 3 市 / 4 点位。 */
export function levelIndexForDistance(
  distance: number,
  thresholds: readonly number[] = LOD_THRESHOLDS,
): LodLevel {
  if (distance > thresholds[0]) return 0;
  if (distance > thresholds[1]) return 1;
  if (distance > thresholds[2]) return 2;
  if (distance > thresholds[3]) return 3;
  return 4;
}

export interface GeoScenePoint {
  id: string;
  lat: number;
  lon: number;
  cityKey: string;
}

/**
 * 点位层地理聚类：同一城市内，两两相距都不超过 maxKm 的景点合并为一簇。
 * 采用完整连接（complete linkage）而非链式传递，避免 A-B、B-C 都够近时
 * 把相隔很远的 A、C 拉进同一簇；按 id 稳定排序，结果与输入顺序无关。
 */
export function clusterScenesByDistance<T extends GeoScenePoint>(
  items: T[],
  maxKm: number,
): T[][] {
  const sorted = [...items].sort((a, b) => a.id.localeCompare(b.id));
  const groups: T[][] = [];
  for (const item of sorted) {
    let placed = false;
    for (const group of groups) {
      if (group[0].cityKey !== item.cityKey) continue;
      const near = group.every(
        (member) => distanceKm(member.lat, member.lon, item.lat, item.lon) <= maxKm,
      );
      if (!near) continue;
      group.push(item);
      placed = true;
      break;
    }
    if (!placed) groups.push([item]);
  }
  return groups;
}

export interface ScreenRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ScreenMarker<T> {
  key: string;
  rect: ScreenRect;
  item: T;
}

function unionRect(a: ScreenRect, b: ScreenRect): ScreenRect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    w: Math.max(a.x + a.w, b.x + b.w) - x,
    h: Math.max(a.y + a.h, b.y + b.h) - y,
  };
}

/**
 * 屏幕空间合并：视觉矩形相交（含 pad 间隙）的标记并入同一组。
 * 地理上已按距离分开的簇，若投影到屏幕上仍会叠在一起（圆点、缩略卡），
 * 就先合并成一个多点标记，等放大到彼此有足够像素间隔时再分开。
 * 按 key 稳定排序，结果与输入顺序无关。
 */
export function mergeOverlappingMarkers<T>(items: ScreenMarker<T>[], pad: number): T[][] {
  const sorted = [...items].sort((a, b) => a.key.localeCompare(b.key));
  const groups: { rect: ScreenRect; items: T[] }[] = [];
  for (const entry of sorted) {
    let target: { rect: ScreenRect; items: T[] } | null = null;
    for (const group of groups) {
      const r = group.rect;
      if (
        entry.rect.x < r.x + r.w + pad &&
        entry.rect.x + entry.rect.w + pad > r.x &&
        entry.rect.y < r.y + r.h + pad &&
        entry.rect.y + entry.rect.h + pad > r.y
      ) {
        target = group;
        break;
      }
    }
    if (target) {
      target.items.push(entry.item);
      target.rect = unionRect(target.rect, entry.rect);
    } else {
      groups.push({ rect: { ...entry.rect }, items: [entry.item] });
    }
  }
  return groups.map((group) => group.items);
}
