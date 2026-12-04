export const EARTH_RADIUS = 1;

export const CAMERA = {
  fov: 42,
  near: 0.01,
  far: 200,
  minDistance: 1.13,
  maxDistance: 4.6,
  startDistance: 4.35,
  introTarget: { lat: 33.5, lon: 104.0, distance: 1.78 },
} as const;

/** 相机距离高于阈值时，对应显示层级（conglomerate level）。 */
export const LOD_THRESHOLDS = [2.72, 2.08, 1.64, 1.3] as const;

/** 点击某一层级后，镜头飞向下一层级所使用的距离。 */
export const ZOOM_IN_DISTANCE = [1.95, 1.6, 1.45, 1.17] as const;

export const FOG = {
  shellRadius: 1.032,
  introSpotRadiusRad: 0.16,
} as const;

export const TIMING = {
  intro: 3800,
  introReduced: 700,
  flight: 1000,
  warpIn: 900,
  warpOut: 760,
  portalFade: 450,
} as const;

export const COLORS = {
  bg: 0x0a1a2e,
  oceanDeep: 0x14607d,
  oceanShallow: 0x2f9cb4,
  land: 0x64a97e,
  landDark: 0x3f7f5c,
  coast: 0x123f3c,
  atmosphere: 0x9af0ff,
  fog: 0xe8f7fb,
  star: 0xeaf6ff,
} as const;

export const BASE_URL = import.meta.env.BASE_URL || './';
