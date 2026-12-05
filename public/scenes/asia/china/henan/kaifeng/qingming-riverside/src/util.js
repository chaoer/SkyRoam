// 通用工具：确定性随机、插值、画布
// 全部内置，无任何外部依赖。

let _seed = 0x51a7c3d;

export function srand(v) {
  _seed = v >>> 0;
}

export function rnd() {
  _seed = (_seed * 1664525 + 1013904223) >>> 0;
  return _seed / 4294967296;
}

export const rr = (a = 0, b = 1) => a + (b - a) * rnd();
export const ri = (a, b) => Math.floor(rr(a, b + 1));
export const pick = (list) => list[Math.floor(rnd() * list.length)];

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// JSON 风格深拷贝，仅用于简单配置
export const clone = (o) => JSON.parse(JSON.stringify(o));
