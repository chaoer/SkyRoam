
/* ------------------------------------------------------------------ *
 *  small math helpers
 * ------------------------------------------------------------------ */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* value noise, cheap but smooth */
const PERM = (() => {
  const r = mulberry32(1337);
  const p = new Uint8Array(512);
  for (let i = 0; i < 256; i++) p[i] = Math.floor(r() * 256);
  for (let i = 0; i < 256; i++) p[256 + i] = p[i];
  return p;
})();
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function noise2(x, y) {
  const xi = Math.floor(x) & 255, yi = Math.floor(y) & 255;
  const xf = x - Math.floor(x), yf = y - Math.floor(y);
  const u = fade(xf), v = fade(yf);
  const h = (a, b) => PERM[PERM[a & 255] + (b & 255)] / 255;
  const n00 = h(xi, yi), n10 = h(xi + 1, yi), n01 = h(xi, yi + 1), n11 = h(xi + 1, yi + 1);
  return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v);
}
function fbm(x, y, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * noise2(x * f, y * f); f *= 2.03; a *= 0.5; }
  return s;
}


/* 本地几何合并（替代 three/addons 的 mergeGeometries） */
function mergeGeometries(geometries, useGroups = false) {
  const list = geometries.filter(Boolean).map((g) => (g.index ? g.toNonIndexed() : g));
  if (!list.length) return null;
  let total = 0;
  for (const g of list) total += g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const size = name === 'uv' ? 2 : 3;
    const arr = new Float32Array(total * size);
    let off = 0;
    for (const g of list) {
      const a = g.attributes[name];
      if (a) arr.set(a.array.subarray(0, a.count * size), off);
      off += g.attributes.position.count * size;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  return out;
}

/* ------------------------------------------------------------------ *
 *  canvas texture helpers
 * ------------------------------------------------------------------ */
function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c, g: c.getContext('2d') };
}
function texFromCanvas(c, { repeat = [1, 1], srgb = true, aniso = 8, wrap = THREE.RepeatWrapping } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = wrap;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}
function texture(w, h, draw, opts) {
  const { c, g } = canvas2d(w, h);
  draw(g, w, h);
  return texFromCanvas(c, opts);
}
function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/* deterministic sparkle for stone */
function speckle(g, w, h, n, color, alpha = 0.25, size = 1.4, seed = 7) {
  const r = mulberry32(seed);
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    g.globalAlpha = alpha * (0.35 + r());
    g.fillRect(r() * w, r() * h, size * (0.5 + r()), size * (0.5 + r()));
  }
  g.globalAlpha = 1;
}

/* ------------------------------------------------------------------ *
 *  geometry helpers
 * ------------------------------------------------------------------ */
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, seg, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function mergeAll(geoms) {
  const clean = geoms.filter(Boolean);
  if (!clean.length) return null;
  return mergeGeometries(clean, false);
}
/* merge the geometry of a group's meshes into one mesh (keeps materials by group) */
function mergeGroup(group, mat) {
  const geoms = [];
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    if (o.isMesh) {
      const g = o.geometry.clone();
      o.updateMatrix();
      g.applyMatrix4(o.matrixWorld);
      geoms.push(g.toNonIndexed ? g.toNonIndexed() : g);
    }
  });
  if (!geoms.length) return null;
  const merged = mergeGeometries(geoms, false);
  const m = new THREE.Mesh(merged, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/* a soft radial sprite texture, reused for glows / lanterns / petals */
let _glow = null;
function glowTexture() {
  if (_glow) return _glow;
  _glow = texture(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.25, 'rgba(255,240,200,0.85)');
    gr.addColorStop(0.55, 'rgba(255,190,110,0.35)');
    gr.addColorStop(1, 'rgba(255,160,60,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { wrap: THREE.ClampToEdgeWrapping });
  return _glow;
}

/* billboard helper for clouds / glows */
function sprite(texture, scale, opacity = 1, color = 0xffffff) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture, transparent: true, opacity, depthWrite: false, color,
    blending: THREE.AdditiveBlending, fog: false,
  }));
  s.scale.set(scale, scale, 1);
  return s;
}

/* 按材质合并一个 Group 内的全部网格，显著降低 draw call */
function collapseGroup(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map();
  group.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    }
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    g.applyMatrix4(m);
    if (Array.isArray(o.material)) return; // 多材质网格跳过
    if (!buckets.has(o.material)) buckets.set(o.material, []);
    buckets.get(o.material).push(g);
  });
  const out = new THREE.Group();
  for (const [mat, gs] of buckets) {
    const merged = mergeGeometries(gs, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    out.add(mesh);
  }
  return out;
}

/* 沿折线生成带状网格（道路 / 轨道 / 河岸） */
function ribbonFromPoints(points, width, { yOffset = 0.12, uvScale = 0.08, closed = false, drape = null } = {}) {
  const pos = [], uv = [], idx = [];
  const n = points.length;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(n - 1, i + 1)];
    const dx = pNext.x - pPrev.x, dz = pNext.z - pPrev.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len, nz = dx / len;
    if (i > 0) acc += Math.hypot(p.x - pPrev.x, p.z - pPrev.z);
    const lx = p.x + nx * width / 2, lz = p.z + nz * width / 2;
    const rx = p.x - nx * width / 2, rz = p.z - nz * width / 2;
    const ly = drape ? drape(lx, lz) + yOffset : p.y + yOffset;
    const ry = drape ? drape(rx, rz) + yOffset : p.y + yOffset;
    pos.push(lx, ly, lz);
    pos.push(rx, ry, rz);
    const u = acc * uvScale;
    uv.push(u, 0, u, 1);
  }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
