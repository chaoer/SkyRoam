import { LOD_THRESHOLDS } from '../config';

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

export interface ScreenItem {
  id: string;
  x: number;
  y: number;
}

/**
 * 叶子层屏幕合并：按 id 稳定排序后贪心聚合，避免旋转时簇抖动。
 */
export function mergeScreenPoints<T extends ScreenItem>(items: T[], radius: number): T[][] {
  const sorted = [...items].sort((a, b) => a.id.localeCompare(b.id));
  const groups: T[][] = [];
  const anchors: { x: number; y: number }[] = [];
  const radiusSq = radius * radius;
  for (const item of sorted) {
    let placed = false;
    for (let i = 0; i < groups.length; i++) {
      const anchor = anchors[i];
      const dx = item.x - anchor.x;
      const dy = item.y - anchor.y;
      if (dx * dx + dy * dy <= radiusSq) {
        groups[i].push(item);
        placed = true;
        break;
      }
    }
    if (!placed) {
      groups.push([item]);
      anchors.push({ x: item.x, y: item.y });
    }
  }
  return groups;
}
