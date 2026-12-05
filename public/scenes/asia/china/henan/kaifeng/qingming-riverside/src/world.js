// 清明上河 · 汴河 —— 程序化世界
// 汴河两岸的北宋街市、无柱编木虹桥、柳堤、码头、城门与晨昏气氛
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';
import { rnd, rr, ri, pick, clamp, lerp } from './util.js';

export const BRIDGE = { halfW: 4.7, walkHalf: 4.15, span: 12.0, zEnd: 13.2, apex: 5.0 };
export const RIVER = { half: 10, waterY: -0.9 };
export const PIER = { x0: 15.6, x1: 20.4, z0: -10.4, z1: -4.8, y: 0.42, cx: 18 };

export function bridgeY(z) {
  const u = Math.min(1, Math.abs(z) / BRIDGE.span);
  return BRIDGE.apex * Math.pow(Math.cos((u * Math.PI) / 2), 1.18);
}

const UNIT = new THREE.BoxGeometry(1, 1, 1);
const ZAX = new THREE.Vector3(0, 0, 1);
// 由 buildWorld 注入的合批写入函数（Emit 在模块作用域调用）
let put = null;

function scaleUV(g, su, sv) {
  const uv = g.attributes.uv;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
}

// 自定义四边形，uvRect = [u0, v0, u1, v1]，a/b/c/d 依次为左上、右上、右下、左下
function quadGeo(a, b, c, d, uvRect, colorHex) {
  const u0 = uvRect[0], v0 = uvRect[1], u1 = uvRect[2], v1 = uvRect[3];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z,
    a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z,
  ], 3));
  const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
  g.setAttribute('normal', new THREE.Float32BufferAttribute([
    n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z,
    n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z,
  ], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([
    u0, v1, u1, v1, u1, v0,
    u0, v1, u1, v0, u0, v0,
  ], 2));
  if (colorHex !== undefined) {
    const col = new THREE.Color(colorHex);
    const arr = new Float32Array(18);
    for (let i = 0; i < 6; i++) {
      arr[i * 3] = col.r;
      arr[i * 3 + 1] = col.g;
      arr[i * 3 + 2] = col.b;
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
  }
  return g;
}

class Emit {
  constructor(M) {
    this.M = M;
  }
  box(mat, w, h, d, x, y, z, o = {}) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'));
    const lm = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(w, h, d));
    put(mat, UNIT, new THREE.Matrix4().multiplyMatrices(this.M, lm), o.uv);
  }
  beam(mat, p0, p1, w, d, o = {}) {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    if (len < 1e-4) return;
    dir.divideScalar(len);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
    const lm = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(w, len, d));
    put(mat, UNIT, new THREE.Matrix4().multiplyMatrices(this.M, lm), o.uv);
  }
  slab(mat, p0, p1, width, thick, o = {}) {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    if (len < 1e-4) return;
    dir.divideScalar(len);
    const q = new THREE.Quaternion().setFromUnitVectors(ZAX, dir);
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
    const lm = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(width, thick, len));
    put(mat, UNIT, new THREE.Matrix4().multiplyMatrices(this.M, lm), o.uv || [width / 2.6, len / 2.6]);
  }
  quad(mat, pts, uvRect, color) {
    const g = quadGeo(pts[0], pts[1], pts[2], pts[3], uvRect, color);
    put(mat, g, this.M, null);
  }
  sphere(mat, r, x, y, z, sy = 1) {
    const g = new THREE.SphereGeometry(r, 8, 6);
    const lm = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion(),
      new THREE.Vector3(1, sy, 1)
    );
    put(mat, g, new THREE.Matrix4().multiplyMatrices(this.M, lm), null);
  }
  cyl(mat, r0, r1, h, x, y, z, o = {}) {
    const g = new THREE.CylinderGeometry(r0, r1, h, 10, 1);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'));
    const lm = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
    put(mat, g, new THREE.Matrix4().multiplyMatrices(this.M, lm), null);
  }
}

/* ================================================================== */
export function buildWorld(scene, renderer, opts = {}) {
  const colliders = [];
  const lanternPos = [];
  const buckets = new Map();
  const sway = { value: 0 };
  const low = !!opts.low;

  function putOne(mat, geo, matrix, uv) {
    const g = geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    if (uv) scaleUV(g, uv[0], uv[1]);
    if (mat.vertexColors && !g.attributes.color) {
      const n = g.attributes.position.count;
      const arr = new Float32Array(n * 3).fill(1);
      g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
    }
    const ng = g.index ? g.toNonIndexed() : g;
    let list = buckets.get(mat);
    if (!list) buckets.set(mat, (list = []));
    list.push(ng);
  }
  put = putOne;

  /* ================= 贴图 ================= */
  const T = {
    sky: TX.tex(TX.skyTexture(), { wrap: false }),
    hill: TX.tex(TX.hillTexture(), { wrap: false }),
    roof: TX.tex(TX.roofTexture()),
    wood: TX.tex(TX.woodTexture()),
    plaster: TX.tex(TX.plasterTexture()),
    pave: TX.tex(TX.streetTexture()),
    quay: TX.tex(TX.quayTexture()),
    earth: TX.tex(TX.earthTexture()),
    cloth: TX.tex(TX.clothTexture()),
    mat: TX.tex(TX.matTexture()),
    banner: TX.tex(TX.bannerAtlas(), { wrap: false }),
    willow: TX.tex(TX.willowTexture(), { wrap: false }),
    shadow: TX.tex(TX.shadowTexture(), { wrap: false }),
    dirt: TX.tex(TX.dirtTexture()),
    glow: TX.tex(TX.glowTexture(), { wrap: false }),
    moon: TX.tex(TX.moonTexture(), { wrap: false }),
    star: TX.tex(TX.starTexture(), { wrap: false }),
    mist: TX.tex(TX.mistTexture(), { wrap: false }),
    steam: TX.tex(TX.steamTexture(), { wrap: false }),
  };

  /* ================= 材质 ================= */
  const M = {
    plaster: new THREE.MeshStandardMaterial({ map: T.plaster, color: 0xded6c2, roughness: 0.95 }),
    plasterDark: new THREE.MeshStandardMaterial({ map: T.plaster, color: 0xb9ae98, roughness: 0.96 }),
    timber: new THREE.MeshStandardMaterial({ map: T.wood, roughness: 0.82 }),
    timberDark: new THREE.MeshStandardMaterial({ map: T.wood, color: 0x8f7d68, roughness: 0.8 }),
    wood: new THREE.MeshStandardMaterial({ map: T.wood, color: 0xdccbb2, roughness: 0.84 }),
    roof: new THREE.MeshStandardMaterial({ map: T.roof, roughness: 0.86 }),
    stone: new THREE.MeshStandardMaterial({ map: T.quay, color: 0xcfc6b4, roughness: 0.9 }),
    stoneDark: new THREE.MeshStandardMaterial({ map: T.quay, color: 0x9c9587, roughness: 0.88 }),
    quay: new THREE.MeshStandardMaterial({ map: T.quay, color: 0x9f9888, roughness: 0.92 }),
    pave: new THREE.MeshStandardMaterial({ map: T.pave, color: 0xd6cdb8, roughness: 0.95 }),
    earth: new THREE.MeshStandardMaterial({ map: T.earth, roughness: 0.99 }),
    deck: new THREE.MeshStandardMaterial({ map: T.wood, color: 0xb8a488, roughness: 0.8 }),
    cloth: new THREE.MeshStandardMaterial({
      map: T.cloth, vertexColors: true, side: THREE.DoubleSide, roughness: 0.92,
    }),
    banner: new THREE.MeshStandardMaterial({
      map: T.banner, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9,
    }),
    inner: new THREE.MeshStandardMaterial({ color: 0x1d1812, roughness: 1 }),
    clay: new THREE.MeshStandardMaterial({ color: 0x8a5f42, roughness: 0.9 }),
    lantern: new THREE.MeshStandardMaterial({
      color: 0x3d2114, emissive: 0xff7c33, emissiveIntensity: 0, roughness: 0.7,
    }),
    window: new THREE.MeshStandardMaterial({
      color: 0x241a12, emissive: 0xffab55, emissiveIntensity: 0, roughness: 0.8,
    }),
    bark: new THREE.MeshStandardMaterial({ map: T.wood, color: 0x947f64, roughness: 0.96 }),
    leaf: new THREE.MeshStandardMaterial({
      map: T.willow, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.95,
    }),
    tree: new THREE.MeshStandardMaterial({ color: 0x606b4d, roughness: 1, flatShading: true }),
    contact: new THREE.MeshBasicMaterial({
      map: T.shadow, transparent: true, opacity: 0.42, depthWrite: false, color: 0x14130f,
    }),
    dirt: new THREE.MeshBasicMaterial({
      map: T.dirt, transparent: true, opacity: 0.5, depthWrite: false, color: 0xe4dcc8,
    }),
  };
  M.lantern.userData.cast = false;
  M.window.userData.cast = false;
  M.inner.userData.cast = false;
  M.banner.userData.cast = false;
  M.leaf.userData.cast = false;
  M.contact.userData.cast = false;
  M.contact.userData.recv = false;
  M.dirt.userData.cast = false;
  M.dirt.userData.recv = false;

  /* ================= 湿地面材质登记 ================= */
  const wetMats = [];
  function markWet(m, r1, m1) {
    m.userData.wet = { r0: m.roughness, m0: m.metalness, r1, m1 };
    m.userData.color0 = m.color.clone();
    wetMats.push(m);
  }
  markWet(M.pave, 0.62, 0.1);
  markWet(M.stone, 0.55, 0.1);
  markWet(M.stoneDark, 0.52, 0.12);
  markWet(M.quay, 0.55, 0.08);
  markWet(M.deck, 0.6, 0.06);
  markWet(M.roof, 0.5, 0.12);
  markWet(M.earth, 0.7, 0.04);

  /* ================= 基础工具 ================= */
  function box(mat, w, h, d, x, y, z, o = {}) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(w, h, d));
    put(mat, UNIT, m, o.uv);
  }
  function plane(mat, w, d, x, y, z, o = {}) {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(o.rx === undefined ? -Math.PI / 2 : o.rx);
    if (o.ry) g.rotateY(o.ry);
    g.translate(x, y, z);
    put(mat, g, null, o.uv || [w / 4, d / 4]);
  }
  function beamW(mat, p0, p1, w, d, o = {}) {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    if (len < 1e-4) return;
    dir.divideScalar(len);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
    const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(w, len, d));
    put(mat, UNIT, m, o.uv);
  }
  function quadW(mat, pts, uvRect, color) {
    put(mat, quadGeo(pts[0], pts[1], pts[2], pts[3], uvRect, color), null, null);
  }
  function V(x, y, z) {
    return new THREE.Vector3(x, y, z);
  }

  /* ================= 天空与远山 ================= */
  const skyMat = new THREE.MeshBasicMaterial({
    map: T.sky, side: THREE.BackSide, fog: false, depthWrite: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(430, 32, 20), skyMat);
  sky.renderOrder = -10;
  scene.add(sky);

  const hillMat = new THREE.MeshBasicMaterial({
    map: T.hill, transparent: true, opacity: 0.95, fog: false, depthWrite: false, side: THREE.BackSide,
  });
  const hills = new THREE.Mesh(new THREE.CylinderGeometry(250, 250, 40, 48, 1, true), hillMat);
  hills.position.y = 15.5;
  scene.add(hills);

  scene.fog = new THREE.Fog(0xcdc6b3, 30, 172);
  scene.background = new THREE.Color(0xcdc6b3);

  /* ================= 地面 ================= */
  plane(M.earth, 320, 70, 0, -0.08, -46, { uv: [0.05 * 320, 0.05 * 70] });
  plane(M.earth, 320, 70, 0, -0.08, 46, { uv: [0.05 * 320, 0.05 * 70] });

  // 街道（南岸临河街、北岸临河街）
  plane(M.pave, 200, 12, 0, 0.03, -16, { uv: [200 / 5.5, 12 / 5.5] });
  plane(M.pave, 200, 12, 0, 0.03, 16, { uv: [200 / 5.5, 12 / 5.5] });
  // 浮土与污渍
  plane(M.dirt, 200, 12, 0, 0.046, -16, { uv: [200 / 24, 12 / 24] });
  plane(M.dirt, 200, 12, 0, 0.046, 16, { uv: [200 / 24, 12 / 24] });
  // 街沿石
  for (const z of [-22.1, -9.9, 9.9, 22.1]) {
    box(M.stone, 200, 0.14, 0.5, 0, 0.07, z, { uv: [200 / 2.4, 1] });
  }

  /* ================= 河岸挡墙与压顶 ================= */
  for (const s of [-1, 1]) {
    const zc = s * 10.16;
    box(M.quay, 200, 2.3, 0.7, 0, -0.85, zc, { uv: [200 / 2.6, 2.3 / 1.2] });
    box(M.stone, 200, 0.2, 1.15, 0, 0.1, s * 10.22, { uv: [200 / 2.6, 1] });
    // 系船木桩
    for (let x = -94; x <= 94; x += 6.5) {
      const off = rr(-0.6, 0.6);
      box(M.timber, 0.26, 0.62, 0.2, x + off, -0.36, s * 10.62, { ry: rr(-0.08, 0.08) });
    }
  }

  /* ================= 码头栈桥 ================= */
  {
    const P = PIER;
    const w = P.x1 - P.x0, d = P.z0 - P.z1;
    // 台阶（岸上）
    for (let i = 0; i < 3; i++) {
      box(M.stone, w, 0.16, 0.9, P.cx, 0.08 + i * 0.13, P.z0 + 0.6 + i * 0.85, { uv: [w / 2.4, 1] });
    }
    // 桥面
    box(M.deck, w, 0.2, d, P.cx, P.y - 0.1, (P.z0 + P.z1) / 2, { uv: [w / 1.6, d / 1.6] });
    // 桩
    for (const x of [P.x0 + 0.35, P.x1 - 0.35]) {
      for (const z of [P.z0 - 0.2, P.z1 + 0.2, (P.z0 + P.z1) / 2]) {
        box(M.timber, 0.24, 1.9, 0.24, x, -0.5, z);
      }
    }
    // 四角系船柱
    for (const x of [P.x0 + 0.12, P.x1 - 0.12]) {
      for (const z of [P.z0 - 0.12, P.z1 + 0.12]) {
        box(M.timber, 0.18, 1.45, 0.18, x, P.y + 0.72, z);
        box(M.timberDark, 0.24, 0.1, 0.24, x, P.y + 1.46, z);
      }
    }
    // 灯柱
    box(M.timber, 0.14, 2.4, 0.14, P.x1 - 0.5, P.y + 1.2, P.z1 + 0.5);
    {
      const e = new Emit(new THREE.Matrix4().makeTranslation(P.x1 - 0.5, P.y, P.z1 + 0.5));
      e.sphere(M.lantern, 0.2, 0, 2.3, 0.42, 1.25);
      lanternPos.push(P.x1 - 0.5, P.y + 2.3, P.z1 + 0.92);
    }
    // 货物
    for (let i = 0; i < 4; i++) {
      box(M.wood, 0.8, 0.5, 0.7, P.x0 + 0.9 + i * 0.9, P.y + 0.25, P.z0 - 0.9);
    }
    // 码头边石阶入水
    for (let i = 0; i < 3; i++) {
      box(M.stone, 1.5, 0.22, 0.8, P.x0 - 1.4, -0.42 - i * 0.3, P.z0 - 0.6 - i * 0.6, { uv: [1, 1] });
    }
  }

  /* ================= 虹桥：无柱编木拱 ================= */
  {
    const B = BRIDGE;
    const N = 26;
    for (let i = 0; i < N; i++) {
      const z0 = -B.zEnd + (i / N) * 2 * B.zEnd;
      const z1 = -B.zEnd + ((i + 1) / N) * 2 * B.zEnd;
      const y0 = bridgeY(z0), y1 = bridgeY(z1);
      const ang = Math.atan2(y1 - y0, z1 - z0);
      const len = Math.hypot(z1 - z0, y1 - y0);
      box(M.deck, B.halfW * 2, 0.22, len + 0.04, 0, (y0 + y1) / 2 - 0.11, (z0 + z1) / 2, {
        rx: -ang, uv: [B.halfW * 2 / 1.7, len / 1.7],
      });
    }
    // 桥头引道石阶
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        box(M.stoneDark, B.halfW * 2 - i * 0.3, 0.16, 0.55, 0, 0.08 + i * 0.02, s * (B.zEnd - 0.2 - i * 0.5), {
          uv: [B.halfW * 2 / 2.4, 1],
        });
      }
    }
    // 栏杆
    for (const sx of [-1, 1]) {
      const x = sx * 4.44;
      for (let z = -12.4; z <= 12.4; z += 1.45) {
        const y = bridgeY(z);
        box(M.timber, 0.15, 1.16, 0.15, x, y + 0.58, z, { uv: [1, 1] });
        if (Math.abs(z % 5.8) < 0.4) {
          box(M.timberDark, 0.2, 0.1, 0.34, x, y + 1.14, z);
        }
      }
      for (let z = -12.4; z < 12.4; z += 1.45) {
        const z2 = Math.min(12.4, z + 1.45);
        const y1 = bridgeY(z) + 1.12, y2 = bridgeY(z2) + 1.12;
        beamW(M.timberDark, V(x, y1, z), V(x, y2, z2), 0.11, 0.11);
        beamW(M.timber, V(x, y1 - 0.44, z), V(x, y2 - 0.44, z2), 0.06, 0.06);
      }
    }
    // 编木拱：多重木拱肋 + 两套交错的弦杆
    const ribs = [-4.5, -3.0, -1.2, 1.2, 3.0, 4.5];
    const archY = (u, lift) => -0.55 + 3.5 * Math.pow(Math.cos(Math.min(1, Math.abs(u)) * Math.PI / 2), 1.1) + lift;
    for (const rx of ribs) {
      // A 系统
      const PA = [];
      for (let i = 0; i <= 12; i++) {
        const u = -1 + (2 * i) / 12;
        PA.push(V(rx, archY(u, 0), u * 10.45));
      }
      for (let i = 0; i < 12; i++) beamW(M.timber, PA[i], PA[i + 1], 0.17, 0.26);
      // B 系统（错开半榀，抬高），形成编木交叉
      const PB = [];
      for (let i = 0; i < 12; i++) {
        const u = -1 + (2 * (i + 0.5)) / 12;
        PB.push(V(rx, archY(u, 0.34), u * 10.45));
      }
      for (let i = 0; i < 11; i++) beamW(M.timberDark, PB[i], PB[i + 1], 0.15, 0.23);
      // 拱肋到桥面的立柱
      for (let i = 1; i < 12; i++) {
        const u = -1 + (2 * i) / 12;
        const z = u * 10.45;
        const ya = archY(u, 0.3);
        const yd = bridgeY(z) - 0.22;
        if (yd > ya + 0.1) box(M.timber, 0.14, yd - ya, 0.14, rx, (ya + yd) / 2, z);
      }
    }
    // 横向连梁
    for (let i = 1; i < 12; i++) {
      const u = -1 + (2 * i) / 12;
      const z = u * 10.45;
      const y = archY(u, 0.17);
      box(M.timberDark, 8.0, 0.13, 0.16, 0, y, z);
    }
    // 桥台
    for (const s of [-1, 1]) {
      box(M.quay, B.halfW * 2 + 0.4, 2.6, 1.3, 0, -0.75, s * 10.55, { uv: [6, 2] });
    }
    // 桥头幌子：虹 / 桥
    {
      const rectH = TX.bannerUV(10); // 虹
      const rectQ = TX.bannerUV(9); // 桥
      for (const s of [-1, 1]) {
        const z = s * 12.3;
        const x = 4.15;
        box(M.timber, 0.1, 4.2, 0.1, x, 1.9, z);
        beamW(M.timber, V(x, 3.95, z), V(x - 0.75, 3.95, z), 0.08, 0.08);
        quadW(M.banner, [
          V(x - 0.72, 3.9, z + 0.01), V(x - 0.06, 3.9, z + 0.01),
          V(x - 0.06, 2.15, z + 0.01), V(x - 0.72, 2.15, z + 0.01),
        ], s > 0 ? rectH : rectQ);
      }
    }
    // 桥面两侧的小摊
    bridgeStall(-3.3, -6.4, 0.4);
    bridgeStall(3.35, 5.4, -0.5);
    // 栏杆阻挡：只能从桥头上下
    colliders.push({ x0: -4.62, x1: -4.28, z0: -12.6, z1: 12.6 });
    colliders.push({ x0: 4.28, x1: 4.62, z0: -12.6, z1: 12.6 });
  }

  function bridgeStall(x, z, ry) {
    const y = bridgeY(z);
    const e = new Emit(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
    e.box(M.wood, 1.5, 0.09, 0.85, 0, 0.9, 0, { uv: [2, 1] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      e.box(M.timberDark, 0.06, 0.9, 0.06, sx * 0.66, 0.45, sz * 0.33);
    }
    e.quad(M.cloth, [
      V(-0.95, 2.3, -0.42), V(0.95, 2.3, -0.42), V(0.95, 1.9, 1.05), V(-0.95, 1.9, 1.05),
    ], [0, 0, 1, 1], pick([0xc8a15a, 0xb4553d, 0x3f5a72, 0x7c8b6a]));
    for (const sx of [-1, 1]) e.box(M.timber, 0.06, 2.3, 0.06, sx * 0.9, 1.15, -0.4);
    e.box(M.clay, 0.24, 0.3, 0.24, -0.3, 1.06, 0);
    e.box(M.clay, 0.24, 0.3, 0.24, 0.25, 1.06, 0.05);
    const ca = Math.cos(ry), sa = Math.sin(ry);
    const bx = x, bz = z;
    colliders.push({
      x0: bx - (Math.abs(ca) * 0.9 + Math.abs(sa) * 0.7),
      x1: bx + (Math.abs(ca) * 0.9 + Math.abs(sa) * 0.7),
      z0: bz - (Math.abs(ca) * 0.7 + Math.abs(sa) * 0.9),
      z1: bz + (Math.abs(ca) * 0.7 + Math.abs(sa) * 0.9),
    });
  }

  /* ================= 街市铺面 ================= */
  const CLOTH = [0xb4553d, 0x3f5a72, 0xc8a15a, 0x7c8b6a, 0x9a4a3c, 0xd8cbb0, 0x6b7f8a, 0xa87a52];
  const BAN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 11, 12, 13, 14, 15];

  function gableRoofY(e, w, d, top, rise, front, back) {
    const ridgeZ = -d / 2;
    const eaveY = top + 0.34;
    const ridgeY = eaveY + rise;
    e.slab(M.roof, V(0, eaveY, front), V(0, ridgeY, ridgeZ), w + 2.0, 0.18);
    e.slab(M.roof, V(0, ridgeY, ridgeZ), V(0, eaveY, -d - back), w + 2.0, 0.18);
    e.box(M.roof, w + 2.2, 0.26, 0.34, 0, ridgeY + 0.1, ridgeZ, { uv: [w / 2.6, 1] });
    e.box(M.timberDark, w + 2.0, 0.2, 0.14, 0, eaveY - 0.08, front, { uv: [w / 2, 1] });
    e.box(M.timberDark, w + 2.0, 0.2, 0.14, 0, eaveY - 0.08, -d - back, { uv: [w / 2, 1] });
    for (const sx of [-1, 1]) {
      e.box(M.roof, 1.0, 0.13, 0.42, sx * (w / 2 + 0.5), eaveY + 0.2, front - 0.05, { rz: sx * 0.44 });
      e.box(M.roof, 0.9, 0.12, 0.38, sx * (w / 2 + 0.45), eaveY + 0.16, -d - back + 0.05, { rz: sx * 0.36 });
    }
    return { eaveY, ridgeY, ridgeZ };
  }

  function drawShop(e, o) {
    const { w, d, h, two } = o;
    const y0 = 0.4, top = y0 + h;

    // 台基与地板
    e.box(M.stoneDark, w + 0.6, 0.4, d + 0.6, 0, 0.2, -d / 2 + 0.1, { uv: [w / 2.4, 1] });
    e.box(M.wood, w - 0.2, 0.08, d - 0.2, 0, y0 - 0.04, -d / 2, { uv: [w / 2, d / 2] });
    // 墙体
    e.box(o.wall, w, h, 0.28, 0, y0 + h / 2, -d + 0.14, { uv: [w / 3.2, h / 3.2] });
    e.box(o.wall, 0.28, h, d, -w / 2 + 0.14, y0 + h / 2, -d / 2, { uv: [d / 3.2, h / 3.2] });
    e.box(o.wall, 0.28, h, d, w / 2 - 0.14, y0 + h / 2, -d / 2, { uv: [d / 3.2, h / 3.2] });
    // 室内暗面（拉开进深）
    e.box(M.inner, w - 0.9, h - 0.35, 0.06, 0, y0 + h / 2, -d + 0.38);
    // 后墙木构（临河一侧也成形）
    e.box(M.timberDark, w, 0.5, 0.32, 0, y0 + 0.25, -d + 0.02, { uv: [w / 2, 1] });
    e.box(M.timber, w, 0.13, 0.33, 0, y0 + 0.95, -d + 0.02, { uv: [w / 2, 1] });
    // 侧墙木构：墙裙、腰线、角柱
    for (const sx of [-1, 1]) {
      e.box(M.timberDark, 0.3, 0.55, d, sx * (w / 2 - 0.14), y0 + 0.28, -d / 2, { uv: [d / 2, 1] });
      e.box(M.timber, 0.3, 0.14, d, sx * (w / 2 - 0.13), y0 + 0.95, -d / 2, { uv: [d / 2, 1] });
      e.box(M.timber, 0.3, h + 0.18, 0.3, sx * (w / 2 - 0.08), y0 + h / 2, -0.08);
    }
    // 前檐柱
    const nCol = Math.max(3, Math.round(w / 2.4));
    for (let i = 0; i <= nCol; i++) {
      const lx = -w / 2 + 0.16 + (i / nCol) * (w - 0.32);
      e.box(M.timber, 0.27, h + 0.4, 0.27, lx, y0 + (h + 0.4) / 2, 0.06, { uv: [1, h / 2.2] });
    }
    // 额枋
    e.box(M.timber, w + 0.25, 0.34, 0.38, 0, top + 0.17, 0.06, { uv: [w / 2.2, 1] });
    // 板门闭店
    if (o.closed) {
      const sideW = Math.max(1.1, (w - 1.8) / 2);
      for (const sx of [-1, 1]) {
        e.box(M.wood, sideW, h * 0.74, 0.14, sx * (0.9 + sideW / 2), y0 + h * 0.37, 0.04, {
          uv: [sideW / 2.4, h / 2.4],
        });
      }
      e.box(M.timber, 0.12, h * 0.74, 0.12, -0.9, y0 + h * 0.37, 0.05);
      e.box(M.timber, 0.12, h * 0.74, 0.12, 0.9, y0 + h * 0.37, 0.05);
      e.box(M.timberDark, w - 0.2, 0.72, 0.16, 0, y0 + 0.36, 0.08, { uv: [w / 2, 1] });
      e.box(M.inner, w - 1.0, h * 0.16, 0.08, 0, y0 + h * 0.86, 0.05);
      for (let i = 0; i <= 5; i++) {
        e.box(M.timberDark, 0.06, h * 0.2, 0.09, -w * 0.32 + (i / 5) * w * 0.64, y0 + h * 0.87, 0.06);
      }
    }
    // 柜台与货品
    if (o.counter && !o.closed) {
      e.box(M.wood, w * 0.58, 0.96, 0.64, 0, y0 + 0.48, -d * 0.42, { uv: [w / 2, 1] });
      for (let i = 0; i < 4; i++) {
        e.box(M.clay, 0.2, 0.26, 0.2, -w * 0.22 + i * 0.46, y0 + 1.09, -d * 0.42 + rr(-0.1, 0.1));
      }
      // 墙上货架
      e.box(M.wood, w * 0.5, 0.08, 0.32, 0, y0 + 1.9, -d + 0.46, { uv: [w / 2, 1] });
      e.box(M.wood, w * 0.5, 0.08, 0.32, 0, y0 + 1.35, -d + 0.46, { uv: [w / 2, 1] });
      for (let i = 0; i < 5; i++) {
        e.box(M.wood, 0.16, 0.2, 0.16, -w * 0.2 + i * 0.28, y0 + 2.04, -d + 0.46);
      }
    }
    // 二楼
    if (two) {
      const by = y0 + Math.min(2.85, h * 0.5);
      e.box(M.wood, w + 0.7, 0.18, 1.35, 0, by, 0.52, { uv: [w / 2, 1] });
      const nb = Math.max(6, Math.round(w / 0.95));
      for (let i = 0; i <= nb; i++) {
        e.box(M.timberDark, 0.07, 0.92, 0.07, -w / 2 + (i / nb) * w, by + 0.55, 1.1);
      }
      e.box(M.timberDark, w, 0.1, 0.1, 0, by + 1.04, 1.1);
      e.box(M.timberDark, w, 0.07, 0.07, 0, by + 0.62, 1.1);
      // 楼上窗
      e.box(M.window, w * 0.7, 1.15, 0.08, 0, by + 1.65, 0.02);
      for (let i = 0; i <= 4; i++) {
        e.box(M.timberDark, 0.06, 1.2, 0.1, -w * 0.35 + (i / 4) * w * 0.7, by + 1.65, 0.03);
      }
      e.box(M.timberDark, w, 0.06, 0.1, 0, by + 1.06, 0.03);
    } else {
      // 一层窗（暗）
      e.box(M.inner, w * 0.5, 1.0, 0.06, 0, y0 + 1.7, -d * 0.72);
    }
    // 雨棚
    if (o.awning) {
      const ax = w * 0.44;
      const aTop = y0 + Math.min(2.55, h * 0.7);
      const aOut = aTop - 0.48;
      e.quad(M.cloth, [
        V(-ax, aTop, 0.1), V(ax, aTop, 0.1), V(ax, aOut, 2.2), V(-ax, aOut, 2.2),
      ], [0, 0, 1, 1], o.clothColor);
      for (const sx of [-1, 1]) {
        e.box(M.timber, 0.08, aOut - y0, 0.08, sx * ax, y0 + (aOut - y0) / 2, 2.2);
      }
      e.box(M.timberDark, ax * 2, 0.07, 0.07, 0, aOut - 0.03, 2.2);
      // 幌子的木夹
      e.box(M.timberDark, 0.1, 0.1, 0.1, ax * 1.02, aTop, 0.1);
    }
    // 幌子
    if (o.banner >= 0) {
      const bx = w / 2 - 0.5;
      const rect = TX.bannerUV(o.banner);
      e.box(M.timber, 0.09, 4.0, 0.09, bx, y0 + 2.0, 0.5);
      e.beam(M.timber, V(bx, 4.35, 0.5), V(bx + 0.06, 4.35, 1.35), 0.07, 0.07);
      e.quad(M.banner, [
        V(bx - 0.3, y0 + 3.9, 1.3), V(bx + 0.32, y0 + 3.9, 1.3),
        V(bx + 0.32, y0 + 2.05, 1.3), V(bx - 0.3, y0 + 2.05, 1.3),
      ], rect);
    }
    // 檐下灯笼
    for (const sx of [-0.3, 0.3]) {
      e.sphere(M.lantern, 0.17, sx * w, top + 0.34 - 0.55, 0.95, 1.18);
      e.box(M.timberDark, 0.02, 0.28, 0.02, sx * w, top + 0.34 - 0.32, 0.95);
      const lp = new THREE.Vector3(sx * w, top + 0.34 - 0.55, 0.95).applyMatrix4(e.M);
      lanternPos.push(lp.x, lp.y, lp.z);
    }
    // 屋顶
    gableRoofY(e, w, d, top, o.rise, 1.15, 1.0);
    // 屋脊小兽
    for (const sx of [-1, 1]) {
      e.box(M.roof, 0.26, 0.42, 0.3, sx * (w / 2 + 0.95), top + 0.34 + o.rise + 0.3, -d / 2, { rz: sx * 0.15 });
    }
  }

  function shopRow(side) {
    const zFront = side === 'south' ? -22 : 22;
    const ry = side === 'south' ? 0 : Math.PI;
    const sgn = side === 'south' ? 1 : -1;
    let x = -88;
    let idx = 0;
    while (x < 86) {
      const w = rr(7.2, 11.6);
      const d = rr(5.6, 7.4);
      const two = rnd() < 0.24;
      const h = two ? rr(5.1, 5.7) : rr(3.1, 3.9);
      const cx = x + w / 2;
      if (cx + w / 2 > 88) break;
      const o = {
        w, d, h, two,
        rise: Math.min(1.65, d * 0.25 + 0.4),
        wall: rnd() < 0.28 ? M.plasterDark : M.plaster,
        awning: rnd() < 0.72,
        clothColor: pick(CLOTH),
        banner: rnd() < 0.72 ? pick(BAN) : -1,
        counter: rnd() < 0.6,
        closed: rnd() < 0.34,
      };
      const M4 = new THREE.Matrix4().makeRotationY(ry).setPosition(cx, 0, zFront);
      drawShop(new Emit(M4), o);
      // 碰撞（含台基）
      const zA = zFront + sgn * 0.4;
      const zB = zFront - sgn * (d + 0.4);
      colliders.push({
        x0: cx - w / 2 - 0.3, x1: cx + w / 2 + 0.3,
        z0: Math.min(zA, zB), z1: Math.max(zA, zB),
      });
      x += w + (rnd() < 0.2 ? rr(4.4, 6.2) : rr(1.4, 3.2));
      idx++;
    }
  }
  shopRow('south');
  shopRow('north');

  /* ================= 街边摊棚 ================= */
  function streetStall(x, z, ry, color) {
    const e = new Emit(new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z));
    e.box(M.wood, 2.3, 0.12, 1.0, 0, 0.94, -0.2, { uv: [2, 1] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      e.box(M.timberDark, 0.09, 0.9, 0.09, sx * 1.02, 0.45, -0.2 + sz * 0.36);
    }
    e.quad(M.cloth, [
      V(-1.55, 2.5, -0.1), V(1.55, 2.5, -0.1), V(1.55, 2.0, 1.75), V(-1.55, 2.0, 1.75),
    ], [0, 0, 1, 1], color);
    for (const sx of [-1, 1]) {
      e.box(M.timber, 0.07, 2.5, 0.07, sx * 1.4, 1.25, -0.1);
      e.box(M.timber, 0.07, 2.0, 0.07, sx * 1.4, 1.0, 1.62);
    }
    // 货物
    for (let i = 0; i < 3; i++) {
      e.box(M.clay, 0.22, 0.3, 0.22, -0.7 + i * 0.55, 1.13, -0.15 + rr(-0.12, 0.12));
    }
    e.box(M.wood, 0.4, 0.32, 0.5, 0.65, 1.14, -0.2);
    // 篮子
    e.cyl(M.wood, 0.24, 0.18, 0.24, -0.85, 0.55, 1.1);
    const ca = Math.abs(Math.cos(ry)), sa = Math.abs(Math.sin(ry));
    colliders.push({
      x0: x - (ca * 1.25 + sa * 0.9), x1: x + (ca * 1.25 + sa * 0.9),
      z0: z - (ca * 0.9 + sa * 1.25), z1: z + (ca * 0.9 + sa * 1.25),
    });
  }
  // 桥头一带的摊棚
  streetStall(-13, -13.2, Math.PI, pick(CLOTH));
  streetStall(7.4, -14.6, Math.PI, pick(CLOTH));
  streetStall(-6.8, -14.1, Math.PI, pick(CLOTH));
  streetStall(6.8, 14.6, 0, pick(CLOTH));
  streetStall(-7.6, 13.9, 0, pick(CLOTH));
  streetStall(12.4, -14.6, Math.PI, pick(CLOTH));
  streetStall(44, -13.8, Math.PI, pick(CLOTH));
  streetStall(-20, -14.9, Math.PI, pick(CLOTH));
  streetStall(9.5, 13.6, 0, pick(CLOTH));
  streetStall(-11.5, 14.8, 0, pick(CLOTH));
  streetStall(33, 13.9, 0, pick(CLOTH));

  /* ================= 沿河茶肆 ================= */
  const TEA = { x: 22.5, z: -17.2, yaw: 2.23, eye: 1.24 };
  let teaSteamPos = new THREE.Vector3(TEA.x, 0.98, TEA.z + 1);
  {
    const teaRy = TEA.yaw + Math.PI;
    const e = new Emit(new THREE.Matrix4().makeRotationY(teaRy).setPosition(TEA.x, 0, TEA.z));
    // 条凳（坐处）
    e.box(M.wood, 1.7, 0.07, 0.34, 0, 0.46, 0.0, { uv: [2, 1] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      e.box(M.timberDark, 0.07, 0.46, 0.07, sx * 0.72, 0.23, sz * 0.1);
    }
    // 茶桌（朝向虹桥）
    e.box(M.wood, 1.4, 0.08, 0.72, 0, 0.74, 0.98, { uv: [2, 1] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      e.box(M.timberDark, 0.08, 0.72, 0.08, sx * 0.58, 0.37, 0.98 + sz * 0.26);
    }
    // 茶壶与茶盏
    e.box(M.wood, 0.5, 0.02, 0.36, 0.24, 0.79, 0.92, { uv: [1, 1] });
    e.sphere(M.clay, 0.135, 0.27, 0.9, 0.92, 0.86);
    e.box(M.clay, 0.035, 0.035, 0.18, 0.4, 0.93, 1.0, { ry: -0.5, rx: 0.15 });
    e.cyl(M.clay, 0.045, 0.055, 0.03, 0.27, 1.02, 0.92);
    e.cyl(M.clay, 0.06, 0.05, 0.07, -0.3, 0.84, 0.92);
    e.cyl(M.clay, 0.06, 0.05, 0.07, -0.06, 0.84, 1.06);
    // 茶棚
    const px = 1.78, pz1 = 2.0, pz2 = -1.5;
    for (const sx of [-1, 1]) {
      if (sx > 0) e.box(M.timber, 0.09, 2.6, 0.09, sx * px, 1.3, pz1);
      e.box(M.timber, 0.09, 2.32, 0.09, sx * px, 1.16, pz2);
      e.beam(M.timber, V(sx * px, 2.6, pz1), V(sx * px, 2.32, pz2), 0.07, 0.07);
    }
    e.quad(M.cloth, [
      V(-px, 2.62, pz1), V(px, 2.62, pz1), V(px, 2.34, pz2), V(-px, 2.34, pz2),
    ], [0, 0, 1, 1], 0xcabd9e);
    // 茶旗
    {
      const rect = TX.bannerUV(1);
      e.box(M.timber, 0.08, 3.1, 0.08, -2.02, 1.55, -1.3);
      e.quad(M.banner, [
        V(-2.02, 2.98, -1.26), V(-1.42, 2.98, -1.26),
        V(-1.42, 1.5, -1.26), V(-2.02, 1.5, -1.26),
      ], rect);
    }
    // 炉与壶
    e.cyl(M.clay, 0.2, 0.25, 0.46, 1.32, 0.23, 1.4);
    e.cyl(M.clay, 0.11, 0.13, 0.24, 1.32, 0.58, 1.4);
    // 檐下灯
    e.sphere(M.lantern, 0.15, 1.3, 2.14, 1.55, 1.15);
    e.box(M.timberDark, 0.02, 0.26, 0.02, 1.3, 2.28, 1.55);
    const lp = new THREE.Vector3(1.3, 2.14, 1.55).applyMatrix4(e.M);
    lanternPos.push(lp.x, lp.y, lp.z);
    // 茶烟位置（杯口上方）
    teaSteamPos = new THREE.Vector3(-0.06, 0.98, 1.02).applyMatrix4(e.M);
    // 桌子碰撞（坐处可入）
    const tc = new THREE.Vector3(0, 0, 0.98).applyMatrix4(e.M);
    colliders.push({ x0: tc.x - 0.7, x1: tc.x + 0.7, z0: tc.z - 0.7, z1: tc.z + 0.7 });
  }

  // 茶烟
  const steamMat = new THREE.PointsMaterial({
    map: T.steam, size: 0.34, transparent: true, opacity: 0.8, depthWrite: false, color: 0xfffaf0,
  });
  const steamData = [];
  const steamCount = 26;
  for (let i = 0; i < steamCount; i++) {
    steamData.push({ ox: rr(-0.09, 0.09), oy: rr(0, 0.6), oz: rr(-0.08, 0.08), ph: rr(0, 6.28), sp: rr(0.05, 0.12) });
  }
  const steamGeo = new THREE.BufferGeometry();
  steamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(steamCount * 3), 3));
  const steam = new THREE.Points(steamGeo, steamMat);
  steam.position.copy(teaSteamPos);
  steam.frustumCulled = false;
  steam.visible = false;
  scene.add(steam);

  // 太平车
  function cart(x, z, ry) {
    const e = new Emit(new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z));
    e.box(M.wood, 2.4, 0.12, 1.25, 0, 0.62, 0, { uv: [2, 1] });
    for (const sz of [-1, 1]) {
      e.box(M.wood, 2.4, 0.34, 0.08, 0, 0.82, sz * 0.6, { uv: [2, 1] });
      e.cyl(M.timber, 0.58, 0.58, 0.1, 0.2, 0.56, sz * 0.72, { rx: Math.PI / 2 });
    }
    e.beam(M.timber, V(1.2, 0.62, 0.3), V(2.9, 0.34, 0.42), 0.09, 0.09);
    e.beam(M.timber, V(1.2, 0.62, -0.3), V(2.9, 0.34, -0.42), 0.09, 0.09);
    e.box(M.wood, 1.0, 0.52, 0.9, -0.4, 0.94, 0, { uv: [1, 1] });
    e.box(M.wood, 0.7, 0.4, 0.7, 0.5, 0.88, 0.1, { uv: [1, 1] });
    colliders.push({ x0: x - 1.5, x1: x + 1.5, z0: z - 0.95, z1: z + 0.95 });
  }
  cart(9.5, -18.4, 0.14);
  cart(-16.5, -11.7, Math.PI * 0.93);
  cart(38.5, -17.6, -0.22);
  cart(-9.8, 17.9, Math.PI + 0.2);

  // 街上的酒瓮、竹筐、麻袋
  for (let i = 0; i < 26; i++) {
    const side = rnd() < 0.5 ? -1 : 1;
    const x = rr(-84, 84);
    if (Math.abs(x) < 7) continue;
    const z = side * rr(20.6, 21.4);
    const t = rnd();
    if (t < 0.4) box(M.clay, 0.5, 0.62, 0.5, x, 0.31, z, { ry: rr(0, 1) });
    else if (t < 0.7) box(M.wood, 0.65, 0.55, 0.65, x, 0.28, z, { ry: rr(0, 1) });
    else box(M.wood, 0.8, 0.5, 0.6, x, 0.25, z, { ry: rr(0, 1), uv: [1, 1] });
  }
  for (let i = 0; i < 22; i++) {
    const side = rnd() < 0.5 ? -1 : 1;
    const x = rr(-84, 84);
    const z = side * rr(10.4, 10.9);
    if (Math.abs(x) < 6) continue;
    if (rnd() < 0.5) box(M.timber, 0.2, 2.2, 0.2, x, 1.1, z, { ry: rr(0, 1) });
    else box(M.timberDark, 0.16, 1.7, 0.16, x, 0.85, z);
  }

  /* ================= 后排房舍（远景） ================= */
  for (const side of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      const x = -86 + i * 16.4 + rr(-2.5, 2.5);
      const z = side > 0 ? rr(30.5, 34.5) : -rr(30.5, 34.5);
      const w = rr(7, 12), d = rr(5, 7), h = rr(3.4, 5.4);
      const e = new Emit(
        new THREE.Matrix4().makeRotationY(side > 0 ? Math.PI : 0)
          .setPosition(x, 0, side > 0 ? z : z - 0)
      );
      // 局部前方 z=0 在远处，房身向街心一侧延伸
      e.box(M.plasterDark, w, h, 0.3, 0, h / 2, 0);
      e.box(M.plasterDark, w, h, d, 0, h / 2, -d / 2 - 0.1);
      e.box(M.timberDark, w, 0.5, 0.36, 0, 0.25, 0.02);
      e.box(M.inner, w * 0.16, 1.7, 0.1, -w * 0.22, 0.95, 0.17);
      e.box(M.inner, w * 0.16, 1.7, 0.1, w * 0.22, 0.95, 0.17);
      e.box(M.timber, 0.16, h, 0.18, 0, h / 2, 0.12);
      const top = h;
      e.slab(M.roof, V(0, top + 0.3, 1.0), V(0, top + 0.3 + 1.2, -d / 2), w + 1.6, 0.18);
      e.slab(M.roof, V(0, top + 0.3 + 1.2, -d / 2), V(0, top + 0.3, -d - 0.9), w + 1.6, 0.18);
      e.box(M.roof, w + 1.7, 0.24, 0.3, 0, top + 0.3 + 1.27, -d / 2);
    }
  }

  /* ================= 城门（西端背景） ================= */
  {
    const gx = -91.5, gz = -16;
    // 带拱门的城墙断面（沿街横断，止于河岸）
    const shape = new THREE.Shape();
    shape.moveTo(-15, 0);
    shape.lineTo(6.5, 0);
    shape.lineTo(6.5, 8.6);
    shape.lineTo(-15, 8.6);
    shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-2.6, 0);
    hole.lineTo(-2.6, 2.5);
    hole.absarc(0, 2.5, 2.6, Math.PI, 0, true);
    hole.lineTo(2.6, 0);
    hole.closePath();
    shape.holes.push(hole);
    const gg = new THREE.ExtrudeGeometry(shape, { depth: 3.0, bevelEnabled: false, curveSegments: 24 });
    gg.rotateY(Math.PI / 2);
    gg.translate(gx + 1.5, 0, gz);
    put(M.plasterDark, gg, null, [1 / 3.2, 1 / 3.2]);
    // 压顶
    box(M.timberDark, 3.4, 0.32, 21.7, gx, 8.75, gz - 4.25, { uv: [1, 21] });
    // 垛口
    for (let i = 0; i < 10; i++) {
      box(M.plasterDark, 3.4, 0.8, 0.9, gx, 9.3, gz - 13.6 + i * 2.1);
    }
    // 城楼
    const g = new Emit(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(gx, 8.9, gz));
    g.box(M.plaster, 10.6, 0.5, 4.6, 0, 0.25, 0, { uv: [10, 4] });
    g.box(M.plaster, 9.4, 3.4, 3.6, 0, 2.2, 0, { uv: [9 / 3.2, 3.4 / 3.2] });
    for (let i = 0; i < 6; i++) {
      g.box(M.timber, 0.26, 3.4, 0.26, -4.4 + i * 1.76, 2.2, 1.86, { uv: [1, 2] });
      g.box(M.timber, 0.26, 3.4, 0.26, -4.4 + i * 1.76, 2.2, -1.86, { uv: [1, 2] });
    }
    g.box(M.timber, 9.6, 0.36, 3.9, 0, 3.9, 0, { uv: [9, 1] });
    g.slab(M.roof, V(0, 4.1, 2.4), V(0, 5.9, 0), 11.6, 0.2);
    g.slab(M.roof, V(0, 5.9, 0), V(0, 4.1, -2.4), 11.6, 0.2);
    g.box(M.roof, 11.9, 0.3, 0.4, 0, 6.0, 0);
    for (const sx of [-1, 1]) g.box(M.roof, 0.9, 0.14, 0.5, sx * 6.0, 4.3, 2.2, { rz: sx * 0.45 });
    // 城门洞里的深色
    box(M.inner, 0.1, 4.6, 5.0, gx - 1.4, 2.2, gz);
    colliders.push({ x0: gx - 2, x1: gx + 2, z0: gz - 16, z1: gz - 2.6 });
    colliders.push({ x0: gx - 2, x1: gx + 2, z0: gz + 2.6, z1: gz + 6.6 });
  }

  /* ================= 柳树 ================= */
  const leaves = [];
  const blobTrees = [];
  function willow(x, z, side, scaleF = 1) {
    const leanX = rr(-0.45, 0.45) * scaleF;
    const leanZ = -side * rr(0.3, 0.85) * scaleF;
    const h = rr(2.7, 3.4) * scaleF;
    const top = V(x + leanX, h, z + leanZ);
    beamW(M.bark, V(x, -0.15, z), top, 0.42, 0.42, { uv: [1, 2] });
    beamW(M.bark, V(x + leanX * 0.5, h * 0.6, z + leanZ * 0.5), top, 0.24, 0.24, { uv: [1, 1] });
    const nb = 3;
    for (let i = 0; i < nb; i++) {
      const a = (i / nb) * Math.PI * 2 + rr(-0.5, 0.5);
      beamW(M.bark,
        top,
        V(x + leanX + Math.cos(a) * rr(0.8, 1.5), h + rr(0.4, 1.0), z + leanZ + Math.sin(a) * rr(0.8, 1.5)),
        0.11, 0.11);
    }
    // 冠：三片交叉柳帘
    const cy = h + 2.25 * scaleF;
    const cw = 4.15 * scaleF, ch = 6.3 * scaleF;
    for (let i = 0; i < 3; i++) {
      leaves.push({
        x: x + leanX * 0.8,
        y: cy,
        z: z + leanZ * 0.8,
        ry: (i / 3) * Math.PI + rr(-0.2, 0.2),
        sx: cw * rr(0.86, 1.08),
        sy: ch * rr(0.9, 1.06),
        hue: rr(0.19, 0.235),
        li: rr(0.4, 0.54),
      });
    }
    plane(M.contact, 7.2 * scaleF, 7.2 * scaleF, x + leanX * 0.4, 0.05, z + leanZ * 0.4, { uv: [1, 1] });
  }

  for (let x = -92; x <= 92; x += rr(13, 21)) {
    if (Math.abs(x) < 9.5) continue;
    if (x > 8 && x < 39) continue;
    willow(x + rr(-1.5, 1.5), -11.3 + rr(-0.3, 0.3), -1, rr(0.9, 1.12));
  }
  for (let x = -88; x <= 92; x += rr(15, 24)) {
    if (Math.abs(x) < 9.5) continue;
    willow(x + rr(-1.5, 1.5), 11.3 + rr(-0.3, 0.3), 1, rr(0.88, 1.1));
  }

  // 远处杂树
  for (let i = 0; i < 150; i++) {
    const side = rnd() < 0.5 ? -1 : 1;
    const x = rr(-130, 130);
    const z = side * rr(34, 62);
    blobTrees.push({ x, y: rr(2.5, 5), z, s: rr(1.6, 3.4), c: rr(0.2, 0.34) });
  }
  // 河道尽头的树丛，收住地平线
  for (const side of [-1, 1]) {
    for (let i = 0; i < 30; i++) {
      const x = (rnd() < 0.5 ? -1 : 1) * rr(96, 152);
      blobTrees.push({
        x, y: rr(2.6, 6.2), z: side * rr(11.4, 34), s: rr(2.0, 4.4), c: rr(0.17, 0.3),
      });
    }
  }

  {
    const leafGeo = new THREE.PlaneGeometry(1, 1);
    const inst = new THREE.InstancedMesh(leafGeo, M.leaf, leaves.length);
    inst.castShadow = false;
    inst.receiveShadow = false;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const col = new THREE.Color();
    leaves.forEach((L, i) => {
      q.setFromEuler(new THREE.Euler(0, L.ry, 0));
      m4.compose(V(L.x, L.y, L.z), q, V(L.sx, L.sy, 1));
      inst.setMatrixAt(i, m4);
      col.setHSL(L.hue, 0.26, L.li);
      inst.setColorAt(i, col);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    scene.add(inst);

    // 远树球
    const blobGeo = new THREE.IcosahedronGeometry(1, 0);
    const blobs = new THREE.InstancedMesh(blobGeo, M.tree, blobTrees.length);
    blobs.castShadow = false;
    blobs.receiveShadow = false;
    blobTrees.forEach((b, i) => {
      q.setFromEuler(new THREE.Euler(rr(0, 3), rr(0, 6), rr(0, 3)));
      m4.compose(V(b.x, b.y, b.z), q, V(b.s, b.s * rr(0.75, 1.0), b.s));
      blobs.setMatrixAt(i, m4);
      col.setHSL(rr(0.2, 0.26), rr(0.16, 0.28), b.c);
      blobs.setColorAt(i, col);
    });
    blobs.instanceMatrix.needsUpdate = true;
    if (blobs.instanceColor) blobs.instanceColor.needsUpdate = true;
    scene.add(blobs);
  }

  // 柳帘摆动
  M.leaf.onBeforeCompile = (sh) => {
    sh.uniforms.uSway = sway;
    sh.vertexShader = 'uniform float uSway;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3][0] * 0.37 + instanceMatrix[3][2] * 0.61;
        float amp = 0.09 + 0.05 * sin(ph * 1.7);
        float up = clamp(transformed.y + 0.5, 0.0, 1.0);
        transformed.x += sin(uSway * 1.05 + ph) * amp * up * up;
        transformed.z += cos(uSway * 0.83 + ph * 1.3) * amp * 0.6 * up * up;
      #endif`
    );
  };
  M.leaf.customProgramCacheKey = () => 'qmsh-willow';


  /* ================= 月夜：月、星、灯晕、河灯与薄雾 ================= */
  const moonMat = new THREE.SpriteMaterial({
    map: T.moon, transparent: true, opacity: 0, depthWrite: false, fog: false,
  });
  const moon = new THREE.Sprite(moonMat);
  moon.position.set(-248, 206, 138);
  moon.scale.set(64, 64, 1);
  scene.add(moon);

  const starGeo = new THREE.BufferGeometry();
  {
    const arr = [];
    for (let i = 0; i < 340; i++) {
      const a = rr(0, Math.PI * 2);
      const el = Math.asin(rr(0.1, 0.985));
      const r = 415;
      arr.push(Math.cos(a) * Math.cos(el) * r, Math.sin(el) * r, Math.sin(a) * Math.cos(el) * r);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
  }
  const starMat = new THREE.PointsMaterial({
    map: T.star, size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: 0xffffff,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(stars);

  // 灯笼光晕
  let glows = null;
  const glowMat = new THREE.PointsMaterial({
    map: T.glow, size: 2.1, transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending, color: 0xffc07a, sizeAttenuation: true, fog: false,
  });
  if (lanternPos.length) {
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(lanternPos, 3));
    glows = new THREE.Points(gg, glowMat);
    glows.frustumCulled = false;
    scene.add(glows);
  }

  // 河灯
  const RL = 14;
  const rlMat = new THREE.MeshStandardMaterial({
    color: 0x2c1c11, emissive: 0xffa24f, emissiveIntensity: 0, roughness: 0.6,
  });
  const rl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 6, 4), rlMat, RL);
  rl.frustumCulled = false;
  const rlData = [];
  for (let i = 0; i < RL; i++) {
    rlData.push({ x: rr(-72, 72), z: rr(-7.4, 7.4), ph: rr(0, 6.28), sp: rr(0.05, 0.14) });
  }
  const rlGlowGeo = new THREE.BufferGeometry();
  const rlGlowArr = new Float32Array(RL * 3);
  rlGlowGeo.setAttribute('position', new THREE.BufferAttribute(rlGlowArr, 3));
  const rlGlowMat = new THREE.PointsMaterial({
    map: T.glow, size: 1.2, transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending, color: 0xffb266, sizeAttenuation: true, fog: false,
  });
  const rlGlow = new THREE.Points(rlGlowGeo, rlGlowMat);
  rlGlow.frustumCulled = false;
  scene.add(rl, rlGlow);
  const rlM4 = new THREE.Matrix4();
  const rlQ = new THREE.Quaternion();
  const rlS = new THREE.Vector3(1, 1, 1);
  const rlP = new THREE.Vector3();

  // 薄雾带
  const mistMat = new THREE.MeshBasicMaterial({
    map: T.mist, transparent: true, opacity: 0.1, depthWrite: false, color: 0xefe9da,
    side: THREE.DoubleSide,
  });
  const mists = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(46, 9), mistMat);
    m.position.set(-60 + i * 24, 1.9 + (i % 2) * 0.9, -3.5 + (i % 3) * 3.4);
    m.userData.ph = rr(0, 6.28);
    m.userData.x0 = m.position.x;
    m.renderOrder = 2;
    m.frustumCulled = false;
    scene.add(m);
    mists.push(m);
  }

  /* ================= 汴河飞鸟 ================= */
  const birdM4 = new THREE.Matrix4();
  const birdQ = new THREE.Quaternion();
  const birdE = new THREE.Euler(0, 0, 0, 'YXZ');
  const birdP = new THREE.Vector3();
  const birdS = new THREE.Vector3();
  const flock = [];
  let birdInst = null;
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0, -0.55, 0.06, -0.18, 0, 0, 0.22,
      0, 0, 0, 0, 0, 0.22, 0.55, 0.06, -0.18,
    ], 3));
    g.computeVertexNormals();
    const m = new THREE.MeshBasicMaterial({ color: 0x2e2f2a, side: THREE.DoubleSide });
    birdInst = new THREE.InstancedMesh(g, m, 11);
    birdInst.frustumCulled = false;
    birdInst.castShadow = false;
    for (let i = 0; i < 11; i++) {
      flock.push({
        cx: rr(-36, 36), cz: rr(-22, 22), r: rr(16, 44),
        y: rr(15, 27), a: rr(0, 6.28), sp: rr(0.035, 0.085), ph: rr(0, 6.28),
      });
    }
    scene.add(birdInst);
  }

  /* ================= 晴朗光 / 光照 ================= */
  const hemi = new THREE.HemisphereLight(0xd6e2ea, 0x6e6350, 0.48);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff0d6, 2.35);
  sun.castShadow = true;
  const SM = low ? 1024 : 2048;
  sun.shadow.mapSize.set(SM, SM);
  const sc = sun.shadow.camera;
  sc.left = -48; sc.right = 48; sc.top = 48; sc.bottom = -48;
  sc.near = 20; sc.far = 260;
  sc.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  scene.add(sun.target);

  const sunDir = new THREE.Vector3(0.74, 0.56, -0.24).normalize();
  const sunDirDusk = new THREE.Vector3(-0.72, 0.55, 0.4).normalize();
  const lightDir = sunDir.clone();
  const focus = new THREE.Vector3(0, 0, 0);

  function setFocus(x, z) {
    focus.set(x, 0, z);
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(lightDir, 120);
  }
  setFocus(0, 0);

  /* ================= 气氛 ================= */
  const C = {
    sunDay: new THREE.Color(0xfff0d6), sunRain: new THREE.Color(0xb9c4c8), sunDusk: new THREE.Color(0x9fb6d2),
    fogDay: new THREE.Color(0xcdc6b3), fogRain: new THREE.Color(0xa9b4b3), fogDusk: new THREE.Color(0x1b2634),
    skyDay: new THREE.Color(0xffffff), skyRain: new THREE.Color(0x9aa6a6), skyDusk: new THREE.Color(0x33475e),
    hillDay: new THREE.Color(0xffffff), hillRain: new THREE.Color(0xb6c0be), hillDusk: new THREE.Color(0x22303a),
    hSkyDay: new THREE.Color(0xd6e2ea), hSkyRain: new THREE.Color(0xb4c2c6), hSkyDusk: new THREE.Color(0x3b4c63),
    hGndDay: new THREE.Color(0x6e6350), hGndRain: new THREE.Color(0x4e514c), hGndDusk: new THREE.Color(0x10161c),
  };
  const mixC = (a, b, c, w, d, out) => out.copy(a).lerp(b, w).lerp(c, d);

  let curWet = -1, curDusk = -1;
  function setAtmosphere(wet, dusk) {
    if (Math.abs(wet - curWet) < 0.001 && Math.abs(dusk - curDusk) < 0.001) return;
    curWet = wet; curDusk = dusk;

    mixC(C.sunDay, C.sunRain, C.sunDusk, wet, dusk, sun.color);
    sun.intensity = lerp(2.35 - 1.45 * wet, 0.52, dusk);
    mixC(C.hSkyDay, C.hSkyRain, C.hSkyDusk, wet, dusk, hemi.color);
    mixC(C.hGndDay, C.hGndRain, C.hGndDusk, wet, dusk, hemi.groundColor);
    hemi.intensity = (0.48 + 0.14 * wet) * (1 - 0.4 * dusk);

    mixC(C.fogDay, C.fogRain, C.fogDusk, wet, dusk, scene.fog.color);
    scene.fog.near = lerp(lerp(30, 13, wet), 14, dusk);
    scene.fog.far = lerp(lerp(172, 84, wet), 118, dusk);
    scene.background.copy(scene.fog.color);

    mixC(C.skyDay, C.skyRain, C.skyDusk, wet, dusk, skyMat.color);
    mixC(C.hillDay, C.hillRain, C.hillDusk, wet, dusk, hillMat.color);

    // 灯火
    M.lantern.emissiveIntensity = dusk * 3.4;
    M.window.emissiveIntensity = dusk * 2.2;
    moonMat.opacity = dusk * 0.95;
    starMat.opacity = dusk * 0.9;
    glowMat.opacity = dusk * 0.9;
    rlMat.emissiveIntensity = dusk * 4.2;
    rlGlowMat.opacity = dusk * 0.85;
    rl.visible = dusk > 0.03;
    rlGlow.visible = dusk > 0.03;
    if (glows) glows.visible = dusk > 0.03;
    stars.visible = dusk > 0.03;
    mistMat.opacity = 0.085 + wet * 0.12 + dusk * 0.05;

    // 湿地面
    for (const m of wetMats) {
      const w0 = m.userData.wet;
      m.roughness = lerp(w0.r0, w0.r1, wet);
      m.metalness = lerp(w0.m0, w0.m1, wet);
      m.envMapIntensity = 1 + wet * 0.22;
      m.color.copy(m.userData.color0).multiplyScalar(1 - wet * 0.26);
    }

    // 光线方向
    lightDir.copy(sunDir).lerp(sunDirDusk, dusk).normalize();
    setFocus(focus.x, focus.z);
  }

  /* ================= 合批 ================= */
  for (const [mat, list] of buckets) {
    if (!list.length) continue;
    const merged = mergeGeometries(list, false);
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = mat.userData.cast !== false;
    mesh.receiveShadow = mat.userData.recv !== false;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    scene.add(mesh);
  }
  buckets.clear();

  /* ================= 对外接口 ================= */
  function heightAt(x, z) {
    if (Math.abs(x) <= BRIDGE.halfW && Math.abs(z) <= BRIDGE.zEnd + 0.1) return bridgeY(z);
    if (
      x > PIER.x0 && x < PIER.x1 &&
      z > PIER.z1 - 0.1 && z < PIER.z0 + 0.4
    ) return PIER.y;
    return 0;
  }

  const world = {
    colliders,
    heightAt,
    bridgeY,
    sun,
    hemi,
    lightDir,
    setFocus,
    setAtmosphere,
    update(t, dt, cam) {
      sway.value = t;
      if (birdInst) {
        for (let i = 0; i < flock.length; i++) {
          const b = flock[i];
          const a = b.a + t * b.sp;
          birdP.set(b.cx + Math.cos(a) * b.r, b.y + Math.sin(t * 0.5 + b.ph) * 1.3, b.cz + Math.sin(a) * b.r * 0.62);
          const flap = Math.sin(t * 4.6 + b.ph);
          birdQ.setFromEuler(birdE.set(0, -a + Math.PI / 2, flap * 0.22));
          birdS.set(1, 1, 1 + flap * 0.18);
          birdM4.compose(birdP, birdQ, birdS);
          birdInst.setMatrixAt(i, birdM4);
        }
        birdInst.instanceMatrix.needsUpdate = true;
      }

      // 雾带朝向镜头
      if (cam) {
        const cx = cam.position.x;
        const cz = cam.position.z;
        for (let i = 0; i < mists.length; i++) {
          const m = mists[i];
          m.position.x = m.userData.x0 + Math.sin(t * 0.045 + m.userData.ph) * 3.4;
          m.lookAt(cx, m.position.y, cz);
        }
      }
      // 河灯缓流
      if (rl.visible) {
        const rlPos = rlGlowGeo.attributes.position;
        for (let i = 0; i < RL; i++) {
          const d = rlData[i];
          d.x += d.sp * (dt || 0.016);
          if (d.x > 82) d.x = -82;
          const y = RIVER.waterY + 0.03 + Math.sin(t * 0.9 + d.ph) * 0.02;
          rlP.set(d.x, y, d.z);
          rlM4.compose(rlP, rlQ, rlS);
          rl.setMatrixAt(i, rlM4);
          rlPos.setXYZ(i, d.x, y + 0.14, d.z);
        }
        rl.instanceMatrix.needsUpdate = true;
        rlPos.needsUpdate = true;
      }
      // 茶烟
      if (steam.visible) {
        const sp = steamGeo.attributes.position;
        for (let i = 0; i < steamData.length; i++) {
          const d = steamData[i];
          const yy = (d.oy + t * d.sp) % 0.62;
          sp.setXYZ(i, d.ox + Math.sin(t * 0.6 + d.ph) * 0.04, yy, d.oz + Math.cos(t * 0.5 + d.ph) * 0.03);
        }
        sp.needsUpdate = true;
        steamMat.opacity = 0.66 + Math.sin(t * 1.3) * 0.1;
      }
    },
    get atmosphere() {
      return { wet: curWet, dusk: curDusk };
    },
    skyMat,
    hillMat,
    teaSeat: TEA,
    setSteam(on) {
      steam.visible = !!on;
    },
  };
  setAtmosphere(0, 0);
  return world;
}
