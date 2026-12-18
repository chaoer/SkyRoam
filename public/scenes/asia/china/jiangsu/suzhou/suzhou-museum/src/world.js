// 苏州博物馆 · 花园重建
// 白墙、洞门、水院、片石假山、紫藤、水廊、玻璃殿
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from './mats.js';
import { Pond } from './water.js';

export const LAYOUT = {
  pool: { x0: -10, x1: 10, z0: 20.5, z1: 39.3, y: 0.02 },
  gateZ: 18,
  northWallZ: 39.5,
  gate: { x: 0, y: 2.55, r: 1.45 },
  hall: { x0: 15, x1: 31, z0: 22, z1: 39.5, h: 9.2 },
  pavilion: { x: -13.2, z: 28.2, r: 2.5 },
  wisteria: { x: -11.2, z: 11.6 },
  bridge: { z0: 19.2, z1: 27.4, zLeg: 27.4, xEnd: 10.3, w: 1.3, y: 0.26 },
  corridor: { x0: 10.2, x1: 13.9, z0: 19.6, z1: 38.6, h: 3.45 },
};

const SWAY = { value: 0 };

function addSway(mat, amp = 0.035) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = SWAY;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       #ifdef USE_INSTANCING
         float ph = instanceMatrix[3][0] * 0.71 + instanceMatrix[3][2] * 0.53;
         float sw = sin(uTime * 1.15 + ph) * ${amp.toFixed(3)};
         transformed.x += sw * max(0.0, transformed.y + 0.25);
         transformed.z += sw * 0.7 * max(0.0, transformed.y + 0.25);
       #endif`
    );
  };
  mat.customProgramCacheKey = () => 'sway' + amp;
}

function latticeGeo(w, h, cell, bar, depth) {
  const nx = Math.max(1, Math.round(w / cell));
  const ny = Math.max(1, Math.round(h / cell));
  const list = [];
  for (let i = 0; i <= nx; i++) {
    const x = -w / 2 + (i * w) / nx;
    list.push(new THREE.BoxGeometry(bar, h, depth).translate(x, 0, 0));
  }
  for (let j = 0; j <= ny; j++) {
    const y = -h / 2 + (j * h) / ny;
    list.push(new THREE.BoxGeometry(w, bar, depth).translate(0, y, 0));
  }
  return mergeGeometries(list);
}

export function buildWorld(scene, renderer) {
  const colliders = [];
  const world = { colliders, animate: [] };

  /* ================= 材质 ================= */
  const plasterCv = T.plasterTexture();
  const pavingCv = T.pavingTexture('#a9a59b', '#7c786e');
  const pavingInCv = T.pavingTexture('#9c9990', '#6d6a62');
  const graniteCv = T.graniteTexture('#3a3e42');
  const floorCv = T.graniteTexture('#45474a', 0.08);
  const slabCv = T.slabTexture();

  // 按世界尺寸铺贴，避免拉伸
  function tiled(cv, w, d, tile) {
    const t = T.texFrom(cv);
    t.repeat.set(Math.max(1, w / tile), Math.max(1, d / tile));
    return t;
  }
  const floorMat = (w, d) => new THREE.MeshStandardMaterial({
    map: tiled(floorCv, w, d, 1.35), roughness: 0.3, metalness: 0.14,
  });

  const M = {
    plaster: new THREE.MeshStandardMaterial({ map: T.texFrom(plasterCv), color: 0xffffff, roughness: 0.94, metalness: 0 }),
    plasterInner: new THREE.MeshStandardMaterial({ color: 0xf6f4ee, roughness: 0.95, metalness: 0 }),
    dark: new THREE.MeshStandardMaterial({ map: T.texFrom(graniteCv), color: 0xffffff, roughness: 0.6, metalness: 0.06 }),
    darkSmooth: new THREE.MeshStandardMaterial({ color: 0x2c3033, roughness: 0.32, metalness: 0.12 }),
    pave: new THREE.MeshStandardMaterial({ map: tiled(pavingCv, 160, 160, 3.6), color: 0xffffff, roughness: 0.92 }),
    paveInner: new THREE.MeshStandardMaterial({ map: tiled(pavingInCv, 12.4, 11.6, 3.4), roughness: 0.9 }),
    floorDark: new THREE.MeshStandardMaterial({ map: tiled(floorCv, 6, 6, 1.3), roughness: 0.3, metalness: 0.12 }),
    floorMat,
    slab: new THREE.MeshStandardMaterial({ map: T.texFrom(slabCv), color: 0xffffff, roughness: 0.84, metalness: 0.05, vertexColors: true }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x574636, roughness: 0.95 }),
    bamboo: new THREE.MeshStandardMaterial({ color: 0x7c9357, roughness: 0.85 }),
    leaf: new THREE.MeshStandardMaterial({
      map: T.texFrom(T.leafTexture()), transparent: true, alphaTest: 0.42, side: THREE.DoubleSide,
      color: 0x93ab7a, roughness: 0.9,
    }),
    wisteriaLeaf: new THREE.MeshStandardMaterial({
      map: T.texFrom(T.wisteriaLeafTexture()), transparent: true, alphaTest: 0.42, side: THREE.DoubleSide,
      color: 0x93ab7a, roughness: 0.9,
    }),
    flower: new THREE.MeshStandardMaterial({ color: 0xb9a6e4, roughness: 0.85, flatShading: true }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xd9e6e4, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.2,
      side: THREE.DoubleSide, depthWrite: false,
    }),
    lattice: new THREE.MeshStandardMaterial({ color: 0x4a3d30, roughness: 0.72 }),
    soffit: new THREE.MeshStandardMaterial({ color: 0x40352a, roughness: 0.88 }),
    latticeDark: new THREE.MeshStandardMaterial({ color: 0x33302c, roughness: 0.6 }),
    moss: new THREE.MeshStandardMaterial({ color: 0x71805a, roughness: 1 }),
    celadon: new THREE.MeshStandardMaterial({ color: 0x9fb8a6, roughness: 0.32, metalness: 0.05 }),
  };
  addSway(M.leaf, 0.028);
  addSway(M.wisteriaLeaf, 0.03);
  addSway(M.flower, 0.018);

  /* ================= 天空 ================= */
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(320, 32, 24),
    new THREE.MeshBasicMaterial({ map: T.texFrom(T.skyTexture()), side: THREE.BackSide, fog: false, depthWrite: false })
  );
  sky.material.map.wrapS = THREE.ClampToEdgeWrapping;
  sky.material.map.wrapT = THREE.ClampToEdgeWrapping;
  scene.add(sky);
  scene.background = new THREE.Color(0xd8e0e2);
  scene.fog = new THREE.Fog(0xdfe2dd, 46, 150);

  // 墙外远树
  const treeTex = T.texFrom(T.treelineTexture());
  treeTex.wrapS = THREE.ClampToEdgeWrapping;
  const trees = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 22),
    new THREE.MeshBasicMaterial({ map: treeTex, transparent: true, opacity: 0.55, depthWrite: false, fog: true })
  );
  trees.position.set(0, 13, 74);
  scene.add(trees);
  const trees2 = trees.clone();
  trees2.position.set(-60, 12, 30);
  trees2.rotation.y = Math.PI / 2;
  scene.add(trees2);

  // 墙外树冠：让墙头不再是一条硬边
  const crownTex = T.texFrom(T.treeCrownTexture());
  const crownMat = new THREE.MeshBasicMaterial({
    map: crownTex, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    opacity: .8, color: 0xc9d4c4, fog: true
  });
  const crowns = [
    [-16.5, 41.5, 11.8, 8.4], [-11.0, 41.6, 11.5, 7.2], [-5.2, 41.8, 11.4, 7.4],
    [1.0, 41.7, 11.2, 6.8], [7.4, 41.5, 11.9, 8.0], [17.8, 41.6, 12.3, 9.0],
    [-21.6, 24.0, 10.8, 7.2], [-21.4, 33.8, 11.2, 7.8],
  ];
  for (const [x, z, y, s] of crowns) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    for (const ry of [0, Math.PI / 2]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(s, s), crownMat);
      p.rotation.y = ry;
      g.add(p);
    }
    scene.add(g);
  }

  /* ================= 地面 ================= */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), M.pave);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, 20);
  ground.receiveShadow = true;
  scene.add(ground);

  // 墙脚渐暗，压住白墙的飘浮感
  {
    const washMat = new THREE.MeshBasicMaterial({
      map: T.texFrom(T.wallWashTexture(), { linear: true }), transparent: true,
      depthWrite: false, opacity: .52, fog: true
    });
    const wash = (w, h, x, y, z, ry) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), washMat);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      scene.add(m);
    };
    wash(39, 2.6, 0, 1.3, 39.23, Math.PI);
    wash(20, 2.0, 3.17, 1.0, 4, -Math.PI / 2);
    wash(20, 2.0, -3.17, 1.0, 4, Math.PI / 2);
    wash(14, 1.8, -15.77, .9, 12, Math.PI / 2);
  }

  // 粉墙题字：以壁为纸，以石为绘
  {
    const insc = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 3.8),
      new THREE.MeshBasicMaterial({
        map: T.texFrom(T.inscriptionTexture()), transparent: true,
        depthWrite: false, opacity: .86
      })
    );
    insc.position.set(7.2, 4.45, 39.24);
    insc.rotation.y = Math.PI;
    scene.add(insc);
  }

  /* ================= 工具 ================= */
  const boxCache = new THREE.BoxGeometry(1, 1, 1);
  function box(w, h, d, mat, x, y, z, ry = 0, cast = true, recv = true) {
    const m = new THREE.Mesh(boxCache, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = cast; m.receiveShadow = recv;
    scene.add(m);
    return m;
  }
  function plane(w, d, mat, x, y, z, rotX = -Math.PI / 2, cast = false, recv = true) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = rotX;
    m.position.set(x, y, z);
    m.castShadow = cast; m.receiveShadow = recv;
    scene.add(m);
    return m;
  }
  function collider(x0, z0, x1, z1) {
    colliders.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) });
  }
  // 白墙：底勒脚 + 墙身 + 压顶
  function whiteWall(x1, z1, x2, z2, h, opt = {}) {
    const th = opt.thick ?? 0.45;
    const w = Math.abs(x2 - x1) + (opt.alongX ? th : th);
    const d = Math.abs(z2 - z1) + th;
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const W = Math.abs(x2 - x1) + th, D = Math.abs(z2 - z1) + th;
    box(W, h, D, M.plaster, cx, h / 2, cz);
    box(W + 0.06, 0.3, D + 0.06, M.dark, cx, 0.15, cz);
    box(W + 0.12, 0.18, D + 0.12, M.dark, cx, h - 0.09, cz);
    collider(cx - W / 2, cz - D / 2, cx + W / 2, cz + D / 2);
    return { cx, cz, W, D };
  }

  /* ================= 入口窄巷 ================= */
  whiteWall(3.4, -6, 3.4, 14, 8.0);
  whiteWall(-3.4, -6, -3.4, 14, 8.0);
  // 巷中过梁
  box(7.2, 0.55, 0.6, M.dark, 0, 6.2, 8.4);
  box(6.4, 0.12, 0.7, M.darkSmooth, 0, 6.5, 8.4);
  // 巷内石板路
  plane(6.3, 20, floorMat(6.3, 20), 0, 0.012, 4);

  /* ================= 月洞门墙 ================= */
  {
    const gz = LAYOUT.gateZ, R = LAYOUT.gate.r, cy = LAYOUT.gate.y;
    const shape = new THREE.Shape();
    shape.moveTo(-16, 0); shape.lineTo(16, 0); shape.lineTo(16, 8.6); shape.lineTo(-16, 8.6); shape.lineTo(-16, 0);
    const hole = new THREE.Path();
    hole.absarc(0, cy, R, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false, curveSegments: 48 });
    const m = new THREE.Mesh(geo, M.plaster);
    m.position.z = gz - 0.25;
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    // 洞门石圈
    const ringG = new THREE.TorusGeometry(R + 0.02, 0.055, 6, 72);
    for (const z of [gz - 0.255, gz + 0.255]) {
      const ring = new THREE.Mesh(ringG, M.darkSmooth);
      ring.position.set(0, cy, z);
      ring.castShadow = true;
      scene.add(ring);
    }
    box(32.4, 0.3, 0.56, M.dark, 0, 0.15, gz);
    box(32.4, 0.18, 0.62, M.dark, 0, 8.51, gz);
    collider(-16, gz - 0.3, -R + 0.05, gz + 0.3);
    collider(R - 0.05, gz - 0.3, 16, gz + 0.3);
  }
  // 门前石台
  plane(3.4, 1.4, floorMat(3.4, 1.4), 0, 0.014, 19.0, -Math.PI / 2);

  /* ================= 西侧紫藤院 ================= */
  whiteWall(-16, 6, -16, 18, 7.6);
  whiteWall(-16, 6, -3.4, 6, 7.6);
  // 院墙内侧落影
  plane(12.4, 11.6, M.paveInner, -9.8, 0.006, 11.8, -Math.PI / 2);

  /* ================= 北墙（片石山的纸） ================= */
  whiteWall(-20, LAYOUT.northWallZ, 20, LAYOUT.northWallZ, 2.7, { thick: 0.5 });
  whiteWall(-20, 18, -20, LAYOUT.northWallZ, 8.4);
  whiteWall(15, 18, 15, 22, 8.6);

  /* ================= 水面 ================= */
  const pond = new Pond(scene, LAYOUT.pool, renderer);
  world.pond = pond;
  // 池底
  plane(20, 19, new THREE.MeshStandardMaterial({ color: 0x2a3134, roughness: 1 }), 0, -0.62, 29.9, -Math.PI / 2);
  // 池岸压石
  {
    const { x0, x1, z0, z1, y } = LAYOUT.pool;
    const cy = 0.11, cw = 0.42;
    box(x1 - x0 + cw * 2, 0.22, cw, M.dark, 0, cy, z0 - cw / 2);
    box(x1 - x0 + cw * 2, 0.22, cw, M.dark, 0, cy, z1 + cw / 2);
    box(cw, 0.22, z1 - z0, M.dark, x0 - cw / 2, cy, (z0 + z1) / 2);
    box(cw, 0.22, z1 - z0, M.dark, x1 + cw / 2, cy, (z0 + z1) / 2);
  }

  /* ================= 曲桥 ================= */
  {
    const B = LAYOUT.bridge;
    const deckMat = M.dark;
    // 南北向
    const nSlab = 9;
    for (let i = 0; i < nSlab; i++) {
      const z = B.z0 + (i + 0.5) * ((B.z1 - B.z0) / nSlab);
      box(B.w, 0.16, (B.z1 - B.z0) / nSlab - 0.055, deckMat, 0, B.y - 0.08, z);
    }
    // 东西向
    const nS2 = 11;
    for (let i = 0; i < nS2; i++) {
      const x = (i + 0.5) * (B.xEnd / nS2);
      box(B.xEnd / nS2 - 0.055, 0.16, B.w, deckMat, x, B.y - 0.08, B.zLeg);
    }
    // 转角石台
    box(2.1, 0.16, 2.1, deckMat, 0, B.y - 0.08, B.zLeg);
    // 桥墩
    for (const z of [20.6, 23.2, 25.9]) box(0.26, 0.8, 0.26, M.darkSmooth, 0, -0.25, z);
    for (const x of [2.4, 5.0, 7.6]) box(0.26, 0.8, 0.26, M.darkSmooth, x, -0.25, B.zLeg);
  }

  /* ================= 片石假山：层叠太湖石群峰 ================= */
  {
    // 连续的起伏轮廓由有棱面的自然石体叠成，不再像一排薄片屏风。
    const rocks = [];
    const caps = [];
    const peaks = [
      { x: -2.6, z: 35.7, h: 4.9, r: 2.0, weight: 1.0 },
      { x: 3.25, z: 35.9, h: 3.2, r: 1.55, weight: 0.74 },
      { x: -7.4, z: 36.0, h: 2.2, r: 1.35, weight: 0.56 },
    ];
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const cTmp = new THREE.Color();
    for (const peak of peaks) {
      // 底层宽石稳住山脚，上层石体向峰顶收束，形成可读的双峰山势。
      // 少量大体量石块比密集碎片更接近片石叠山的连续轮廓。
      const count = Math.round(peak.h * 3.1);
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const a = i * 2.39996 + T.rr(-0.24, 0.24);
        const radial = peak.r * Math.sqrt(T.rr(0.04, 1)) * (1 - 0.28 * t);
        const y = 0.18 + t * peak.h + T.rr(-0.22, 0.22);
        const width = peak.r * (0.72 - 0.34 * t) * T.rr(0.72, 1.18);
        const depth = peak.r * (0.56 - 0.20 * t) * T.rr(0.72, 1.22);
        const geo = rockGeo.clone();
        const pos = geo.attributes.position;
        for (let v = 0; v < pos.count; v++) {
          const n = 0.88 + T.rr(-0.15, 0.13);
          pos.setXYZ(v, pos.getX(v) * n, pos.getY(v) * (0.9 + T.rr(-0.1, 0.1)), pos.getZ(v) * n);
        }
        pos.needsUpdate = true;
        geo.computeVertexNormals();
        const color = new Float32Array(pos.count * 3);
        const base = T.rr(0.40, 0.57);
        const hue = 0.10 + T.rr(-0.018, 0.018);
        const sat = 0.07 + T.rr(0.02, 0.05);
        for (let v = 0; v < pos.count; v++) {
          const shade = THREE.MathUtils.clamp(base + pos.getY(v) * 0.08 + T.rr(-0.035, 0.02), 0.34, 0.68);
          cTmp.setHSL(hue, sat, shade);
          color[v * 3] = cTmp.r; color[v * 3 + 1] = cTmp.g; color[v * 3 + 2] = cTmp.b;
        }
        geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(T.rr(-0.34, 0.34), T.rr(0, 6.28), T.rr(-0.28, 0.28)));
        const x = peak.x + Math.cos(a) * radial;
        const z = peak.z + Math.sin(a) * radial * 0.42;
        const scale = new THREE.Vector3(width * 1.16, Math.max(0.62, peak.h / Math.sqrt(count) * T.rr(1.35, 2.15)), depth * 1.12);
        const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, scale);
        geo.applyMatrix4(matrix);
        rocks.push(geo);
      }
      // 峰顶露出少量尖棱石，避免圆润土堆感.
      for (let i = 0; i < 4; i++) {
        const geo = new THREE.ConeGeometry(T.rr(0.42, 0.68), T.rr(0.9, 1.55), 5, 1);
        geo.rotateY(T.rr(0, 6.28));
        geo.rotateZ(T.rr(-0.16, 0.16));
        const capColor = new Float32Array(geo.attributes.position.count * 3);
        const capTone = T.rr(0.62, 0.78);
        for (let v = 0; v < geo.attributes.position.count; v++) {
          cTmp.setHSL(0.10 + T.rr(-0.012, 0.012), 0.09, T.rr(0.43, 0.58));
          capColor[v * 3] = cTmp.r; capColor[v * 3 + 1] = cTmp.g; capColor[v * 3 + 2] = cTmp.b;
        }
        geo.setAttribute('color', new THREE.BufferAttribute(capColor, 3));
        geo.translate(peak.x + T.rr(-0.72, 0.72), peak.h + T.rr(-0.25, 0.48), peak.z + T.rr(-0.16, 0.16));
        caps.push(geo);
      }
    }
    const merged = mergeGeometries(rocks, false);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, vertexColors: true, flatShading: true });
    const mesh = new THREE.Mesh(merged, stoneMat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    scene.add(mesh);
    const capMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, vertexColors: true, flatShading: true });
    for (const cap of caps) {
      const capMesh = new THREE.Mesh(cap, capMat);
      capMesh.castShadow = true; capMesh.receiveShadow = true;
      scene.add(capMesh);
    }
    // 墙脚压石
    box(29, 0.35, 0.5, M.dark, 0, 0.1, 39.28);
  }

  /* ================= 石脚苔草 ================= */
  {
    const shrubM = new THREE.MeshStandardMaterial({ color: 0x41533b, roughness: 1 });
    const shrubGeo = new THREE.IcosahedronGeometry(1, 1);
    const spots = [
      [-10.2, 38.0, .34], [-9.0, 37.6, .22], [-6.2, 38.4, .38], [-2.4, 38.9, .3],
      [1.6, 38.75, .36], [4.2, 38.5, .28], [5.6, 37.9, .24], [-12.4, 38.4, .42],
      [-15.2, 38.6, .5], [7.2, 38.2, .26],
    ];
    const shrub = new THREE.InstancedMesh(shrubGeo, shrubM, spots.length);
    const mtx = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    spots.forEach(([x, z, r], i) => {
      q.setFromEuler(new THREE.Euler(T.rr(-.2, .2), T.rr(0, 6.28), T.rr(-.2, .2)));
      s.set(r * T.rr(.9, 1.35), r * T.rr(.55, .8), r * T.rr(.9, 1.3));
      mtx.compose(new THREE.Vector3(x, .18 + r * .2, z), q, s);
      shrub.setMatrixAt(i, mtx);
      shrub.setColorAt(i, new THREE.Color().setHSL(T.rr(.25, .31), T.rr(.18, .32), T.rr(.2, .3)));
    });
    shrub.castShadow = true;
    shrub.receiveShadow = true;
    scene.add(shrub);
  }

  /* ================= 薄雾（米氏云山） ================= */
  {
    const mistTex = T.texFrom(T.mistTexture());
    const mistMat = new THREE.MeshBasicMaterial({
      map: mistTex, transparent: true, opacity: 0.55, depthWrite: false, fog: false,
      color: 0xdde6e1,
    });
    const mist = [];
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(13 + i * 2.4, 4.2), mistMat.clone());
      m.position.set(-8.6 + i * 2.5, 0.82 + (i % 3) * 0.42, 37.15 - i * 0.2);
      m.material.opacity = 0.2 + T.rr(0, 0.12);
      m.userData.ph = T.rr(0, 6.28);
      m.userData.base = m.position.x;
      m.userData.op = m.material.opacity;
      scene.add(m);
      mist.push(m);
    }
    // 水面薄雾
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(19.4, 17.6), mistMat.clone());
    wm.rotation.x = -Math.PI / 2;
    wm.position.set(0, 0.2, 29.8);
    wm.material.opacity = 0.1;
    wm.material.color.set(0xd7e2df);
    scene.add(wm);
    world.animate.push((t) => {
      for (const m of mist) {
        m.position.x = m.userData.base + Math.sin(t * 0.075 + m.userData.ph) * 1.7;
        m.material.opacity = m.userData.op * (0.78 + 0.3 * Math.sin(t * 0.11 + m.userData.ph));
      }
      wm.material.opacity = 0.07 + 0.04 * (0.5 + 0.5 * Math.sin(t * 0.09));
    });
  }

  /* ================= 水廊 ================= */
  {
    const C = LAYOUT.corridor;
    plane(C.x1 - C.x0, C.z1 - C.z0, floorMat(C.x1 - C.x0, C.z1 - C.z0), (C.x0 + C.x1) / 2, 0.06, (C.z0 + C.z1) / 2, -Math.PI / 2);
    const zs = [21.2, 24.2, 27.2, 30.2, 33.2, 36.2];
    for (const z of zs) {
      box(0.13, C.h, 0.13, M.darkSmooth, 10.75, C.h / 2, z);
      box(0.13, C.h, 0.13, M.darkSmooth, 13.35, C.h / 2, z);
    }
    // 屋面 + 檐口
    box(3.9, 0.2, C.z1 - C.z0 + 0.6, M.dark, (C.x0 + C.x1) / 2, C.h + 0.1, (C.z0 + C.z1) / 2);
    box(3.9, 0.06, C.z1 - C.z0 + 0.6, M.soffit, (C.x0 + C.x1) / 2, C.h - 0.01, (C.z0 + C.z1) / 2);
    // 美人靠（格栅栏板）
    const bal = latticeGeo(2.6, 0.55, 0.26, 0.045, 0.05);
    for (let i = 0; i < zs.length - 1; i++) {
      const m = new THREE.Mesh(bal, M.lattice);
      m.position.set(10.75, 0.86, (zs[i] + zs[i + 1]) / 2);
      m.rotation.y = Math.PI / 2;
      m.castShadow = true; m.receiveShadow = true;
      scene.add(m);
      box(0.1, 0.1, 2.6, M.lattice, 10.75, 1.16, (zs[i] + zs[i + 1]) / 2);
    }
    // 水廊是敞开的，不设整体碰撞
  }

  /* ================= 六角亭 ================= */
  {
    const P = LAYOUT.pavilion;
    const g = new THREE.CylinderGeometry(P.r + 0.35, P.r + 0.4, 0.42, 6);
    const plat = new THREE.Mesh(g, M.dark);
    plat.position.set(P.x, 0.21, P.z);
    plat.rotation.y = Math.PI / 6;
    plat.castShadow = true; plat.receiveShadow = true;
    scene.add(plat);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      box(0.14, 3.1, 0.14, M.darkSmooth, P.x + Math.cos(a) * (P.r - 0.28), 0.42 + 1.55, P.z + Math.sin(a) * (P.r - 0.28));
    }
    // 薄薄的深色攒尖顶
    const roof = new THREE.Mesh(new THREE.ConeGeometry(P.r + 0.55, 1.05, 6), M.dark);
    roof.position.set(P.x, 0.42 + 3.1 + 0.52, P.z);
    roof.rotation.y = Math.PI / 6;
    roof.castShadow = true; roof.receiveShadow = true;
    scene.add(roof);
    const under = new THREE.Mesh(new THREE.CircleGeometry(P.r + 0.5, 6), M.darkSmooth);
    under.rotation.x = Math.PI / 2;
    under.position.set(P.x, 0.42 + 3.08, P.z);
    under.rotation.z = Math.PI / 6;
    scene.add(under);
    box(0.12, 0.55, 0.12, M.darkSmooth, P.x, 0.42 + 3.1 + 1.05, P.z);
    // 坐凳栏杆（寻杖式，东侧一面留空作入口）
    {
      const R = P.r - 0.28, apothem = R * Math.cos(Math.PI / 6);
      const chord = 2 * R * Math.sin(Math.PI / 6);
      for (let i = 0; i < 6; i++) {
        const a1 = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const a2 = ((i + 1) / 6) * Math.PI * 2 + Math.PI / 6;
        const am = (a1 + a2) / 2;
        // 东侧（am≈0）不设栏
        if (Math.abs(Math.atan2(Math.sin(am), Math.cos(am))) < 0.2) continue;
        const mx = P.x + Math.cos(am) * apothem;
        const mz = P.z + Math.sin(am) * apothem;
        const ry = -(am + Math.PI / 2);
        const L = chord - 0.14;
        box(L, 0.08, 0.34, M.lattice, mx, 0.42 + 0.42, mz, ry);       // 凳面
        box(L, 0.055, 0.07, M.lattice, mx, 0.42 + 0.75, mz, ry);      // 寻杖
        box(L, 0.04, 0.05, M.lattice, mx, 0.42 + 0.56, mz, ry);       // 下横档
        // 两端短柱
        for (const sgn of [-1, 1]) {
          const dx = Math.cos(ry) * sgn * (L / 2 - 0.03);
          const dz = -Math.sin(ry) * sgn * (L / 2 - 0.03);
          box(0.07, 0.38, 0.07, M.lattice, mx + dx, 0.42 + 0.79, mz + dz, ry);
        }
      }
    }
    // 石桌石凳
    box(0.9, 0.1, 0.9, M.dark, P.x, 1.02, P.z);
    box(0.18, 0.6, 0.18, M.darkSmooth, P.x, 0.72, P.z);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      box(0.44, 0.42, 0.44, M.dark, P.x + Math.cos(a) * 1.35, 0.42 + 0.21, P.z + Math.sin(a) * 1.35);
    }
    collider(P.x - 0.7, P.z - 0.7, P.x + 0.7, P.z + 0.7);
  }

  /* ================= 紫藤 ================= */
  {
    const W = LAYOUT.wisteria;
    const TY = 4.05, HALF = 3.8;
    // 石台
    box(3.4, 0.6, 3.4, M.dark, W.x, 0.3, W.z);
    box(3.5, 0.1, 3.5, M.darkSmooth, W.x, 0.62, W.z);
    collider(W.x - 1.75, W.z - 1.75, W.x + 1.75, W.z + 1.75);
    // 老干
    let p = new THREE.Vector3(W.x, 0.65, W.z);
    const dir = new THREE.Vector3(0.07, 1, 0.05).normalize();
    for (let i = 0; i < 11; i++) {
      const len = 0.36;
      const r0 = 0.21 - i * 0.013, r1 = 0.21 - (i + 1) * 0.013;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 8), M.trunk);
      const mid = p.clone().addScaledVector(dir, len / 2);
      seg.position.copy(mid);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      seg.castShadow = true; seg.receiveShadow = true;
      scene.add(seg);
      p.addScaledVector(dir, len * 0.94);
      dir.x += T.rr(-0.22, 0.18); dir.z += T.rr(-0.2, 0.22); dir.normalize();
    }
    // 主枝伸向四角
    for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const a = new THREE.Vector3(W.x, 3.5, W.z);
      const b2 = new THREE.Vector3(W.x + dx * 3.25, TY + 0.06, W.z + dz * 3.25);
      const d = b2.clone().sub(a), len = d.length();
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.1, len, 6), M.trunk);
      br.position.copy(a).addScaledVector(d, 0.5);
      br.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      br.castShadow = true;
      scene.add(br);
    }
    // 藤架
    const x0 = W.x - HALF, x1 = W.x + HALF, z0 = W.z - HALF, z1 = W.z + HALF;
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) box(0.13, TY, 0.13, M.lattice, x, TY / 2, z);
    for (let i = 0; i < 7; i++) box(0.09, 0.13, z1 - z0, M.lattice, x0 + (i / 6) * (x1 - x0), TY + 0.05, W.z);
    for (let j = 0; j < 7; j++) box(x1 - x0, 0.11, 0.08, M.lattice, W.x, TY + 0.16, z0 + (j / 6) * (z1 - z0));
    // 叶冠
    const nLeaf = 3000;
    const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.42), M.wisteriaLeaf, nLeaf);
    inst.castShadow = true; inst.receiveShadow = true;
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sv = new THREE.Vector3();
    for (let i = 0; i < nLeaf; i++) {
      const x = T.rr(x0 - 0.35, x1 + 0.35);
      const z = T.rr(z0 - 0.35, z1 + 0.35);
      const edge = Math.max(Math.abs(x - W.x), Math.abs(z - W.z)) / HALF;
      const y = edge > 0.86 ? TY - T.rr(0.05, 1.05) : TY + T.rr(0.0, 0.85);
      e.set(T.rr(-0.7, 0.7), T.rr(0, 6.28), T.rr(-0.8, 0.8));
      q.setFromEuler(e);
      sv.setScalar(T.rr(0.6, 1.15));
      mtx.compose(new THREE.Vector3(x, y, z), q, sv);
      inst.setMatrixAt(i, mtx);
      inst.setColorAt(i, new THREE.Color().setHSL(T.rr(0.23, 0.27), T.rr(0.2, 0.36), T.rr(0.3, 0.46)));
    }
    scene.add(inst);
    // 花穗：总状花序（上部花大而开，向下渐小渐密）
    const parts = [];
    const flowerCol = [];
    // 逐段压入几何并同步写入顶点色，保证顶点顺序与颜色一一对应
    const pushPart = (g, c) => {
      const n = g.attributes.position.count;
      for (let k = 0; k < n; k++) flowerCol.push(c[0], c[1], c[2]);
      parts.push(g);
    };
    const stem = new THREE.CylinderGeometry(0.008, 0.014, 0.6, 4);
    stem.translate(0, -0.3, 0);
    pushPart(stem, [0.52, 0.47, 0.58]);
    const FLORETS = 30;
    for (let i = 0; i < FLORETS; i++) {
      const t = i / (FLORETS - 1);                 // 0 顶 → 1 底
      const y = -0.04 - t * 0.56 + T.rr(-0.012, 0.012);
      const ang = i * 2.3999;                       // 黄金角，螺旋着生
      const spread = (1 - t * 0.62) * 0.085;
      const rad = spread * (0.35 + 0.65 * Math.sqrt(T.rr(0.15, 1)));
      const r = 0.040 * (1 - t * 0.5) * T.rr(0.8, 1.15);
      const g = new THREE.SphereGeometry(r, 5, 4);
      g.translate(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
      g.scale(1, 1.35, 1);                          // 豆科花略长
      // 顶端偏浅、末端偏深
      const l = 0.72 + (1 - t) * 0.24 + T.rr(-0.05, 0.05);
      pushPart(g, [l * 0.96, l * 0.92, l]);
    }
    const racemeG = mergeGeometries(parts);
    racemeG.setAttribute('color', new THREE.Float32BufferAttribute(flowerCol, 3));
    M.flower.vertexColors = true;
    M.flower.needsUpdate = true;

    const spots = [];
    for (let c = 0; c < 74; c++) {
      const cx = T.rr(x0 + 0.25, x1 - 0.25), cz = T.rr(z0 + 0.25, z1 - 0.25);
      const edge = Math.max(Math.abs(cx - W.x), Math.abs(cz - W.z)) / HALF;
      const cy = edge > 0.84 ? TY - T.rr(0.0, 0.6) : TY + T.rr(-0.05, 0.05);
      spots.push([cx + T.rr(-0.15, 0.15), cy, cz + T.rr(-0.15, 0.15)]);
    }
    const flowers = new THREE.InstancedMesh(racemeG, M.flower, spots.length);
    flowers.castShadow = true;
    spots.forEach(([x, y, z], i) => {
      q.setFromEuler(new THREE.Euler(T.rr(-0.08, 0.08), T.rr(0, 6.28), T.rr(-0.08, 0.08)));
      sv.set(T.rr(0.95, 1.3), T.rr(0.9, 1.35), T.rr(0.95, 1.3));
      mtx.compose(new THREE.Vector3(x, y, z), q, sv);
      flowers.setMatrixAt(i, mtx);
      flowers.setColorAt(i, new THREE.Color().setHSL(T.rr(0.72, 0.765), T.rr(0.3, 0.52), T.rr(0.62, 0.78)));
    });
    scene.add(flowers);
  }

  /* ================= 竹 ================= */
  {
    const clusters = [
      { x: 2.92, z0: 1.5, z1: 12.0, n: 12, spread: 0.22 },
      { x: -17.9, z: 21.6, n: 16, spread: 1.1 },
      { x: -18.3, z: 33.0, n: 18, spread: 1.2 },
      { x: -13.2, z: 37.6, n: 12, spread: 1.0 },
      { x: -15.4, z: 38.0, n: 10, spread: 0.9 },
    ];
    let total = 0;
    for (const c of clusters) total += c.n;
    const stalkG = new THREE.CylinderGeometry(1, 1.08, 1, 5, 1, true);
    stalkG.translate(0, 0.5, 0);
    const stalks = new THREE.InstancedMesh(stalkG, M.bamboo, total);
    stalks.castShadow = true; stalks.receiveShadow = true;
    const leafG = new THREE.PlaneGeometry(0.62, 0.62);
    const leaves = new THREE.InstancedMesh(leafG, M.leaf, total * 16);
    leaves.castShadow = true; leaves.receiveShadow = true;
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    let si = 0, li = 0;
    for (const c of clusters) {
      for (let i = 0; i < c.n; i++) {
        const zz = c.z0 !== undefined ? T.rr(c.z0, c.z1) : c.z + T.rr(-c.spread, c.spread);
        const xx = c.x + T.rr(-c.spread, c.spread);
        const h = T.rr(3.6, 6.6);
        const r = T.rr(0.035, 0.062);
        const lean = T.rr(-0.05, 0.05);
        q.setFromEuler(new THREE.Euler(lean, T.rr(0, 6.28), T.rr(-0.05, 0.05)));
        s.set(r, h, r);
        mtx.compose(new THREE.Vector3(xx, 0, zz), q, s);
        stalks.setMatrixAt(si, mtx);
        stalks.setColorAt(si, new THREE.Color().setHSL(T.rr(0.2, 0.26), T.rr(0.18, 0.32), T.rr(0.34, 0.46)));
        si++;
        // 叶
        for (let k = 0; k < 16; k++) {
          const yy = h * T.rr(0.55, 0.99);
          const rad = T.rr(0.1, 0.55);
          const ang = T.rr(0, 6.28);
          q.setFromEuler(new THREE.Euler(T.rr(-0.5, 0.15), ang, T.rr(-0.4, 0.4)));
          s.setScalar(T.rr(0.55, 1.05));
          mtx.compose(new THREE.Vector3(xx + Math.cos(ang) * rad, yy, zz + Math.sin(ang) * rad), q, s);
          leaves.setMatrixAt(li, mtx);
          leaves.setColorAt(li, new THREE.Color().setHSL(T.rr(0.2, 0.28), T.rr(0.25, 0.45), T.rr(0.24, 0.42)));
          li++;
        }
      }
    }
    scene.add(stalks); scene.add(leaves);
  }

  /* ================= 荷叶 ================= */
  {
    const padG = new THREE.CircleGeometry(1, 14);
    const padM = new THREE.MeshStandardMaterial({ color: 0x557045, roughness: 0.75, side: THREE.DoubleSide });
    const n = 34;
    const pads = new THREE.InstancedMesh(padG, padM, n);
    pads.receiveShadow = true;
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    const groups = [
      { x: -7.2, z: 23.6, r: 2.6, c: 14 },
      { x: 7.0, z: 34.6, r: 2.2, c: 12 },
      { x: -6.5, z: 36.0, r: 1.8, c: 8 },
    ];
    let i = 0;
    for (const g of groups) {
      for (let k = 0; k < g.c && i < n; k++, i++) {
        const a = T.rr(0, 6.28), rad = Math.sqrt(T.rnd()) * g.r;
        q.setFromEuler(new THREE.Euler(-Math.PI / 2 + T.rr(-0.06, 0.06), 0, T.rr(0, 6.28)));
        s.setScalar(T.rr(0.16, 0.42));
        mtx.compose(new THREE.Vector3(g.x + Math.cos(a) * rad, -0.09, g.z + Math.sin(a) * rad), q, s);
        pads.setMatrixAt(i, mtx);
        pads.setColorAt(i, new THREE.Color().setHSL(T.rr(0.22, 0.27), T.rr(0.2, 0.35), T.rr(0.24, 0.36)));
      }
    }
    scene.add(pads);
  }

  /* ================= 荷花 ================= */
  {
    const petalParts = [];
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      const g = new THREE.SphereGeometry(.1, 7, 5);
      g.scale(.6, .3, 1.35);
      g.translate(0, 0, .085);
      g.rotateX(-0.55);
      g.rotateY(a);
      petalParts.push(g);
    }
    const petalGeo = mergeGeometries(petalParts);
    const petalM = new THREE.MeshStandardMaterial({ color: 0xf2dbe0, roughness: .8, side: THREE.DoubleSide });
    const spots = [
      [-6.8, 23.2, .95], [-7.9, 24.5, 1.12], [-6.0, 24.9, .82], [-8.2, 22.4, .7],
      [6.2, 33.8, .96], [7.4, 34.9, 1.05], [6.8, 35.7, .84], [-6.1, 35.6, .9], [-7.3, 36.3, .8],
    ];
    const flowers = new THREE.InstancedMesh(petalGeo, petalM, spots.length);
    const centerGeo = new THREE.SphereGeometry(.048, 8, 6);
    const centerM = new THREE.MeshStandardMaterial({
      color: 0xe4bd62, roughness: .7, emissive: 0x4a3410, emissiveIntensity: .45
    });
    const centers = new THREE.InstancedMesh(centerGeo, centerM, spots.length);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    spots.forEach(([x, z, sc], i) => {
      q.setFromEuler(new THREE.Euler(0, T.rr(0, 6.28), 0));
      s.setScalar(sc);
      mtx.compose(new THREE.Vector3(x, .03, z), q, s);
      flowers.setMatrixAt(i, mtx);
      mtx.compose(new THREE.Vector3(x, .03 + .085 * sc, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
      centers.setMatrixAt(i, mtx);
    });
    flowers.castShadow = true;
    scene.add(flowers);
    scene.add(centers);
  }

  /* ================= 紫藤落花 ================= */
  {
    const petalM = new THREE.MeshBasicMaterial({
      map: T.texFrom(T.petalTexture()), transparent: true, depthWrite: false,
      opacity: .82, side: THREE.DoubleSide, color: 0xd9cbe8
    });
    const n = 190;
    const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(.075, .05), petalM, n);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const a = T.rr(0, 6.28);
      const rad = T.rr(2.2, 5.4);
      const x = LAYOUT.wisteria.x + Math.cos(a) * rad;
      const z = LAYOUT.wisteria.z + Math.sin(a) * rad * .85;
      q.setFromEuler(new THREE.Euler(-Math.PI / 2 + T.rr(-.15, .15), T.rr(0, 6.28), T.rr(0, 6.28)));
      s.setScalar(T.rr(.7, 1.35));
      mtx.compose(new THREE.Vector3(x, .018, z), q, s);
      inst.setMatrixAt(i, mtx);
    }
    inst.receiveShadow = true;
    scene.add(inst);
  }

  /* ================= 玻璃殿 ================= */
  {
    const H = LAYOUT.hall;
    // 地面
    plane(H.x1 - H.x0, H.z1 - H.z0, floorMat(H.x1 - H.x0, H.z1 - H.z0), (H.x0 + H.x1) / 2, 0.03, (H.z0 + H.z1) / 2, -Math.PI / 2);
    // 西墙（临水玻璃幕）
    const wx = H.x0, t = 0.4;
    box(t, H.h, 4.0, M.plaster, wx, H.h / 2, 24.0);
    box(t, H.h, 3.5, M.plaster, wx, H.h / 2, 37.75);
    box(t, H.h - 4.8, 12.0, M.plaster, wx, 4.8 + (H.h - 4.8) / 2, 31.0);
    // 玻璃
    for (const [z0, z1] of [[26, 29.6], [32, 36]]) {
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, 4.7), M.glass);
      gl.rotation.y = Math.PI / 2;
      gl.position.set(wx, 2.45, (z0 + z1) / 2);
      gl.renderOrder = 3;
      scene.add(gl);
    }
    // 竖梃
    for (let z = 26; z <= 36; z += 2) box(0.07, 4.8, 0.06, M.darkSmooth, wx, 2.4, z);
    // 门框
    box(0.1, 2.9, 0.12, M.darkSmooth, wx, 1.45, 29.6);
    box(0.1, 2.9, 0.12, M.darkSmooth, wx, 1.45, 32.0);
    box(0.1, 0.1, 2.5, M.darkSmooth, wx, 2.86, 30.8);
    // 北墙 + 高窗
    box(H.x1 - H.x0, H.h, t, M.plaster, (H.x0 + H.x1) / 2, H.h / 2, H.z1);
    {
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.0), M.glass);
      gl.position.set(23, H.h - 1.5, H.z1 - 0.21);
      gl.rotation.y = Math.PI;
      gl.renderOrder = 3;
      scene.add(gl);
      for (let x = 17; x <= 29; x += 2) box(0.1, 1.05, 0.1, M.darkSmooth, x, H.h - 1.5, H.z1 - 0.21);
      // 窗框：让竖梃落在框里
      box(12.3, 0.14, 0.16, M.lattice, 23, H.h - 1.0, H.z1 - 0.22);
      box(12.3, 0.14, 0.16, M.lattice, 23, H.h - 2.0, H.z1 - 0.22);
      for (const x of [16.92, 29.08]) box(0.14, 1.16, 0.16, M.lattice, x, H.h - 1.5, H.z1 - 0.22);
    }
    // 南墙 + 横向长窗
    box(H.x1 - H.x0, H.h, t, M.plaster, (H.x0 + H.x1) / 2, H.h / 2, H.z0);
    {
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.3), M.glass);
      gl.position.set(23, 3.9, H.z0 + 0.21);
      gl.renderOrder = 3;
      scene.add(gl);
      box(10.2, 0.12, 0.12, M.darkSmooth, 23, 4.6, H.z0 + 0.21);
      box(10.2, 0.12, 0.12, M.darkSmooth, 23, 3.2, H.z0 + 0.21);
      box(10.4, 0.14, 0.16, M.lattice, 23, 4.62, H.z0 + 0.22);
      box(10.4, 0.14, 0.16, M.lattice, 23, 3.18, H.z0 + 0.22);
      for (const x of [18.0, 28.0]) box(0.14, 1.5, 0.16, M.lattice, x, 3.9, H.z0 + 0.22);
    }
    // 东墙（展厅）
    box(t, H.h, H.z1 - H.z0, M.plaster, H.x1, H.h / 2, (H.z0 + H.z1) / 2);
    // 屋面：四周实心 + 中部玻璃格栅
    box(H.x1 - H.x0, 0.28, 2.7, M.dark, (H.x0 + H.x1) / 2, H.h + 0.14, 23.35);
    box(H.x1 - H.x0, 0.28, 2.7, M.dark, (H.x0 + H.x1) / 2, H.h + 0.14, 38.15);
    box(1.9, 0.28, H.z1 - H.z0 - 5.4, M.dark, H.x0 + 0.95, H.h + 0.14, (H.z0 + H.z1) / 2);
    box(1.9, 0.28, H.z1 - H.z0 - 5.4, M.dark, H.x1 - 1.1, H.h + 0.14, (H.z0 + H.z1) / 2);
    // 玻璃顶
    const roofGlass = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 11.6), M.glass);
    roofGlass.rotation.x = Math.PI / 2;
    roofGlass.position.set(23, H.h + 0.16, 31.0);
    roofGlass.renderOrder = 2;
    scene.add(roofGlass);
    // 木格栅
    const lat = new THREE.Mesh(latticeGeo(12.4, 11.6, 0.62, 0.085, 0.18), M.lattice);
    lat.rotation.x = -Math.PI / 2;
    lat.position.set(23, H.h - 0.12, 31.0);
    lat.castShadow = true; lat.receiveShadow = true;
    scene.add(lat);
    // 顶部外露的深色压顶
    box(H.x1 - H.x0 + 0.5, 0.16, H.z1 - H.z0 + 0.5, M.darkSmooth, (H.x0 + H.x1) / 2, H.h + 0.36, (H.z0 + H.z1) / 2, 0, false);
    // 室内：长凳 + 展台 + 青瓷
    box(4.2, 0.45, 0.85, M.darkSmooth, 27.6, 0.225, 33.6);
    box(3.9, 0.15, 0.78, new THREE.MeshStandardMaterial({ color: 0xe2d7c0, roughness: 1 }), 27.6, 0.525, 33.6);
    box(0.9, 0.62, 0.9, M.dark, 19.5, 0.34, 35.2);
    let vaseGeo = null;
    {
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const t2 = i / 12;
        pts.push(new THREE.Vector2(0.02 + Math.sin(t2 * Math.PI) * 0.16 + (t2 > 0.9 ? 0.02 : 0), t2 * 0.62));
      }
      vaseGeo = new THREE.LatheGeometry(pts, 24);
      const vase = new THREE.Mesh(vaseGeo, M.celadon);
      vase.position.set(19.5, 0.65, 35.2);
      vase.castShadow = true;
      scene.add(vase);
    }
    // 东墙北段：长条展台与三只青瓷
    box(0.6, 1.1, 4.6, M.dark, H.x1 - 0.55, 0.55, 25.6);
    box(0.72, 0.08, 4.8, M.darkSmooth, H.x1 - 0.55, 1.13, 25.6);
    for (const z of [24.2, 25.6, 27.0]) {
      const v = new THREE.Mesh(vaseGeo, M.celadon);
      v.position.set(H.x1 - 0.55, 1.17, z);
      v.scale.setScalar(z === 25.6 ? 1.15 : .9);
      v.castShadow = true;
      scene.add(v);
    }
    // 东墙：水墨立轴
    box(0.05, 6.0, 3.1, new THREE.MeshStandardMaterial({ color: 0x2e2a24, roughness: 0.8 }), H.x1 - 0.24, 4.55, 31.6);
    {
      const scroll = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 5.5),
        new THREE.MeshStandardMaterial({ map: T.texFrom(T.inkScrollTexture()), roughness: 0.92 })
      );
      scroll.rotation.y = -Math.PI / 2;
      scroll.position.set(H.x1 - 0.28, 4.55, 31.6);
      scene.add(scroll);
    }
    // 室内暖光：画灯与檐下补光
    for (const [x, y, z, i2, d] of [[30.15, 6.1, 31.6, 2.6, 4], [30.15, 5.4, 25.6, 2.0, 3.6], [24, 6.8, 28, 4.5, 11], [24, 6.8, 35, 4.5, 11]]) {
      const pl = new THREE.PointLight(0xffd6a6, i2, d, 2);
      pl.position.set(x, y, z);
      scene.add(pl);
    }
    // 玻璃展柜
    box(2.2, 0.9, 0.9, M.darkSmooth, 25.0, 0.45, 37.2);
    box(2.0, 1.05, 0.72, M.glass, 25.0, 1.42, 37.2, 0, false);
    box(2.0, 0.06, 0.72, M.darkSmooth, 25.0, 1.95, 37.2, 0, false);
    // 殿内只挡墙体，留出可走的空间（西墙留门洞）
    collider(H.x0 - 0.25, H.z0, H.x0 + 0.25, 29.6);
    collider(H.x0 - 0.25, 32.0, H.x0 + 0.25, H.z1);
    collider(H.x0, H.z0 - 0.25, H.x1, H.z0 + 0.25);
    collider(H.x0, H.z1 - 0.25, H.x1, H.z1 + 0.25);
    collider(H.x1 - 0.25, H.z0, H.x1 + 0.25, H.z1);
  }

  /* ================= 殿内光尘 ================= */
  {
    const N = 160;
    const pos = new Float32Array(N * 3);
    const base = new Float32Array(N);
    const seed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = T.rr(16, 30.2);
      pos[i * 3 + 1] = T.rr(0.6, 8.4);
      pos[i * 3 + 2] = T.rr(23, 38.4);
      base[i] = pos[i * 3 + 1];
      seed[i] = T.rr(0, 6.28);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xfff0d2, size: .022, transparent: true, opacity: .3,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
    }));
    scene.add(pts);
    world.animate.push((t) => {
      const a = geo.attributes.position;
      for (let i = 0; i < N; i++) {
        a.setY(i, base[i] + Math.sin(t * .11 + seed[i]) * .55);
        a.setX(i, pos[i * 3] + Math.sin(t * .07 + seed[i] * 2.1) * .35);
      }
      a.needsUpdate = true;
    });
  }

  /* ================= 竹林投影（假 AO） ================= */
  {
    const aoM = new THREE.MeshBasicMaterial({ map: T.texFrom(T.aoTexture()), transparent: true, opacity: 0.5, depthWrite: false });
    const list = [[-11.2, 11.6, 6.5], [-13.2, 28.2, 4.5], [-12.6, 37, 3.2], [12.8, 36.2, 3.0], [-17.9, 21.6, 3.2], [-18.3, 33, 3.4], [2.55, 6.5, 2.4]];
    for (const [x, z, r] of list) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(r, r), aoM);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.02, z);
      scene.add(m);
    }
  }

  /* ================= 光照 ================= */
  const hemi = new THREE.HemisphereLight(0xcfe0ee, 0x6b6659, 0.34);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2df, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -32; sc.right = 32; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 170;
  sc.updateProjectionMatrix();
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);
  sun.target.position.set(0, 0, 26);

  // 南来的暖反弹光，托住背光面
  const bounce = new THREE.DirectionalLight(0xffe0bf, .42);
  bounce.position.set(-30, 16, 70);
  scene.add(bounce);
  scene.add(bounce.target);
  bounce.target.position.set(0, 1, 30);

  const sunColor = new THREE.Color();
  function setHour(h) {
    const t = (h - 6) / 12;
    const el = (16 + Math.sin(Math.PI * THREE.MathUtils.clamp(t, 0, 1)) * 54) * Math.PI / 180;
    const az = (t - 0.5) * 2.2;
    const dist = 90;
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    sun.position.copy(sun.target.position).addScaledVector(dir, dist);
    const warm = new THREE.Color(0xffb877), noon = new THREE.Color(0xfff4e2);
    const k = THREE.MathUtils.smoothstep(el, 0.18, 0.85);
    sunColor.copy(warm).lerp(noon, k);
    sun.color.copy(sunColor);
    sun.intensity = 1.45 + 1.65 * k;
    hemi.intensity = 0.34 + 0.26 * k;
    bounce.intensity = 0.32 + 0.22 * k;
    hemi.color.copy(new THREE.Color(0xbcd2e4)).lerp(new THREE.Color(0xe6e2d6), 1 - k);
    // 雾 / 天光
    const fogC = new THREE.Color(0xdfe2dd).lerp(new THREE.Color(0xf6dfc2), (1 - k) * 0.55);
    scene.fog.color.copy(fogC);
    scene.background.copy(fogC).lerp(new THREE.Color(0x9db9cd), 0.35);
    sky.material.color.copy(new THREE.Color(0xffffff)).lerp(new THREE.Color(0xffe2c0), (1 - k) * 0.6);
    renderer.shadowMap.needsUpdate = true;
    world.sunDir = dir;
    world.hour = h;
  }
  setHour(9.4);
  world.setHour = setHour;

  world.animate.push((t) => { SWAY.value = t; pond.update(t); });
  world.update = (t, dt) => { for (const f of world.animate) f(t, dt); };

  return world;
}
