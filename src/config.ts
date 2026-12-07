export const EARTH_RADIUS = 1;

export const CAMERA = {
  fov: 42,
  near: 0.01,
  far: 240,
  minDistance: 1.05,
  maxDistance: 9,
  startDistance: 6.4,
  /** 开场落点：让整颗地球留出呼吸感，中国位于画面中心偏上。 */
  introTarget: { lat: 33.5, lon: 104.0, distance: 3.02 },
} as const;

/** 按视口宽高比计算「完整看到地球」的相机距离。 */
export function heroDistance(width: number, height: number, margin = 1.1): number {
  const aspect = Math.max(0.35, width / Math.max(1, height));
  const vHalf = (CAMERA.fov * Math.PI) / 360;
  const hHalf = Math.atan(Math.tan(vHalf) * aspect);
  const vertical = 1 / Math.sin(vHalf);
  const horizontal = 1 / Math.sin(hHalf);
  return Math.min(CAMERA.maxDistance, Math.max(2.6, Math.max(vertical, horizontal) * margin));
}

/** 相机距离高于阈值时，对应显示层级（conglomerate level）。 */
export const LOD_THRESHOLDS = [4.2, 3.2, 1.9, 1.32] as const;

/**
 * 点位层地理聚类阈值（km）：同一城市内，两两相距不超过该值的景点合并为
 * 一个多点簇（点击打开黑洞环选择器）；超过该值的景点单独显示为 POI。
 */
export const POI_CLUSTER_KM = 20;

/**
 * 点位标记在屏幕上的最小间隙（px）：即使地理上已分开，若圆点/缩略卡的
 * 视觉矩形重叠或间隙小于该值，就先合并成一个多点标记，避免叠在一起。
 */
export const POI_SCREEN_PAD_PX = 10;

/** 点击某一层级后，镜头飞向下一层级所使用的距离。 */
export const ZOOM_IN_DISTANCE = [3.7, 2.4, 1.65, 1.2] as const;

export const FOG = {
  shellRadius: 1.04,
} as const;

export const TIMING = {
  intro: 4200,
  introReduced: 700,
  flight: 1050,
  warpIn: 900,
  warpOut: 760,
  portalFade: 450,
} as const;

export const COLORS = {
  bg: 0x030a14,
  oceanDeep: 0x061d30,
  oceanShallow: 0x0b4a62,
  oceanAccent: 0x3fb8c9,
  land: 0xffffff,
  landDark: 0x3f7f5c,
  coast: 0x0a2f33,
  atmosphere: 0x86e7ff,
  atmosphereWarm: 0xffd9a8,
  fog: 0xe8f7fb,
  star: 0xeaf6ff,
} as const;

export const BASE_URL = import.meta.env.BASE_URL || './';
