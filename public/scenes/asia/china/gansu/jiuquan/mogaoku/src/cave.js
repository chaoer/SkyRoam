// 覆斗顶石窟：甬道、主室、四披、藻井、佛龛、佛像、灯
import * as THREE from 'three';
import { canvas, mulberry32, smoothstep, clamp, lerp, TAU } from './util.js';

export const flicker = (t) =>
  1 + .16 * Math.sin(11.3 * t) + .08 * Math.sin(17.7 * t + 1.2) + .05 * Math.sin(29.1 * t + 2.4);

const std = (map, opts = {}) => new THREE.MeshStandardMaterial({
  map, roughness: .93, metalness: 0, ...opts
});

function makeFlameTexture() {
  const c = canvas(128, 256);
  const x = c.getContext('2d');
  x.clearRect(0, 0, 128, 256);
  const g = x.createRadialGradient(64, 150, 2, 64, 150, 78);
  g.addColorStop(0, 'rgba(255,247,210,1)');
  g.addColorStop(.25, 'rgba(255,220,140,.95)');
  g.addColorStop(.55, 'rgba(255,150,55,.6)');
  g.addColorStop(1, 'rgba(180,60,20,0)');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(64, 18);
  x.bezierCurveTo(92, 90, 104, 128, 96, 170);
  x.bezierCurveTo(88, 214, 40, 214, 32, 170);
  x.bezierCurveTo(24, 128, 40, 104, 64, 18);
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeGlowTexture() {
  const c = canvas(128, 128);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,220,160,.9)');
  g.addColorStop(.35, 'rgba(255,150,70,.35)');
  g.addColorStop(1, 'rgba(255,120,40,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeHaloTexture() {
  const S = 512;
  const c = canvas(S, S);
  const x = c.getContext('2d');
  const cx = S / 2, cy = S / 2;
  x.clearRect(0, 0, S, S);
  // 外火焰光
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * TAU;
    const r0 = S * .33, r1 = S * (.39 + .04 * ((i * 7) % 5) / 5);
    x.beginPath();
    x.moveTo(cx + Math.cos(a - .045) * r0, cy + Math.sin(a - .045) * r0);
    x.quadraticCurveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1,
      cx + Math.cos(a + .045) * r0, cy + Math.sin(a + .045) * r0);
    x.fillStyle = ['rgba(158,74,50,.7)', 'rgba(111,138,104,.55)', 'rgba(77,111,121,.55)', 'rgba(228,216,187,.5)'][i % 4];
    x.fill();
  }
  // 光轮
  x.beginPath(); x.arc(cx, cy, S * .34, 0, TAU);
  x.strokeStyle = 'rgba(240,226,196,.65)'; x.lineWidth = 8; x.stroke();
  x.beginPath(); x.arc(cx, cy, S * .30, 0, TAU);
  x.fillStyle = 'rgba(111,138,104,.30)'; x.fill();
  x.strokeStyle = 'rgba(240,226,196,.55)'; x.lineWidth = 3; x.stroke();
  x.beginPath(); x.arc(cx, cy, S * .24, 0, TAU);
  x.strokeStyle = 'rgba(240,226,196,.45)'; x.lineWidth = 2; x.stroke();
  // 放射线
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * TAU;
    x.beginPath();
    x.moveTo(cx + Math.cos(a) * S * .24, cy + Math.sin(a) * S * .24);
    x.lineTo(cx + Math.cos(a) * S * .30, cy + Math.sin(a) * S * .30);
    x.strokeStyle = 'rgba(210,178,120,.35)'; x.lineWidth = 2; x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeFaceTexture() {
  const W = 512, H = 256;
  const c = canvas(W, H);
  const x = c.getContext('2d');
  // 暗赭石肤色与极轻微的壁画颗粒，避免塑料般的高饱和面部
  x.fillStyle = '#9c8062'; x.fillRect(0, 0, W, H);
  const r = mulberry32(55);
  for (let i = 0; i < 420; i++) {
    x.fillStyle = r() < .5 ? `rgba(55,40,29,${.025 + r() * .04})` : `rgba(224,204,174,${.018 + r() * .035})`;
    x.beginPath(); x.arc(r() * W, r() * H, 1 + r() * 5, 0, TAU); x.fill();
  }
  const cx = W * .25; // 球面 +z 方向
  // 低伏发际，不做卡通式高亮发髻
  x.fillStyle = '#332a22';
  x.beginPath();
  x.moveTo(cx - 100, 0); x.lineTo(cx + 100, 0);
  x.bezierCurveTo(cx + 92, 42, cx + 54, 52, cx + 12, 47);
  x.bezierCurveTo(cx - 34, 43, cx - 86, 54, cx - 100, 0); x.fill();
  // 耳部只留柔和色阶，不勾线
  for (const sgn of [-1, 1]) {
    x.beginPath(); x.ellipse(cx + sgn * 88, 132, 12, 29, 0, 0, TAU);
    x.fillStyle = '#927557'; x.fill();
  }
  // 收敛的眉眼：细线、低垂，避免表情化的弧形大眼
  x.strokeStyle = 'rgba(48,37,29,.68)'; x.lineCap = 'round'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(cx - 57, 103); x.quadraticCurveTo(cx - 34, 98, cx - 12, 104); x.stroke();
  x.beginPath(); x.moveTo(cx + 12, 104); x.quadraticCurveTo(cx + 34, 98, cx + 57, 103); x.stroke();
  x.lineWidth = 3.2;
  x.beginPath(); x.moveTo(cx - 53, 123); x.quadraticCurveTo(cx - 34, 132, cx - 15, 123); x.stroke();
  x.beginPath(); x.moveTo(cx + 15, 123); x.quadraticCurveTo(cx + 34, 132, cx + 53, 123); x.stroke();
  // 鼻梁以两道低对比阴影表现，不画硬朗卡通轮廓
  x.strokeStyle = 'rgba(55,40,29,.32)'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(cx, 119); x.quadraticCurveTo(cx - 2, 146, cx - 10, 155); x.stroke();
  x.beginPath(); x.moveTo(cx - 11, 157); x.quadraticCurveTo(cx, 161, cx + 11, 157); x.stroke();
  // 闭合、平直的唇线
  x.strokeStyle = 'rgba(62,42,32,.55)'; x.lineWidth = 2.5;
  x.beginPath(); x.moveTo(cx - 17, 181); x.quadraticCurveTo(cx, 184, cx + 17, 181); x.stroke();
  // 白毫仅用克制的矿物红点示意
  x.beginPath(); x.arc(cx, 86, 4, 0, TAU);
  x.fillStyle = 'rgba(135,65,48,.62)'; x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function setShapeUV(geo, xmin, xmax, ymin, ymax) {
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) - xmin) / (xmax - xmin), (pos.getY(i) - ymin) / (ymax - ymin));
  }
  uv.needsUpdate = true;
}

function wallShape(w, h, hole) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
  if (hole) s.holes.push(hole);
  return s;
}

function makeArchShape(rx, y0, y1, spring) {
  const s = new THREE.Shape();
  s.moveTo(-rx, y0);
  s.lineTo(rx, y0);
  s.lineTo(rx, spring);
  s.absarc(0, spring, rx, 0, Math.PI, false);
  s.lineTo(-rx, y0);
  s.closePath();
  return s;
}

export function buildCave(T) {
  const group = new THREE.Group();
  group.name = 'cave';

  // ——— 地面 ———
  const floorMat = std(T.floor, { roughness: 1 });
  const mainFloor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), floorMat);
  mainFloor.rotation.x = -Math.PI / 2;
  mainFloor.position.set(0, 0, -9);
  mainFloor.receiveShadow = true;
  group.add(mainFloor);
  const corridorFloor = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 5),
    new THREE.MeshStandardMaterial({ color: 0x66523e, roughness: 1 }));
  corridorFloor.rotation.x = -Math.PI / 2;
  corridorFloor.position.set(0, 0.002, -2.5);
  corridorFloor.receiveShadow = true;
  group.add(corridorFloor);

  // ——— 四壁 ———
  const mSouth = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.2), std(T.wallSouth));
  mSouth.rotation.y = -Math.PI / 2;
  mSouth.position.set(4, 2.1, -9);
  mSouth.receiveShadow = true; group.add(mSouth);

  const mNorth = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.2), std(T.wallNorth));
  mNorth.rotation.y = Math.PI / 2;
  mNorth.position.set(-4, 2.1, -9);
  mNorth.receiveShadow = true; group.add(mNorth);

  // 西壁：拱龛开洞
  const archHole = new THREE.Path();
  archHole.moveTo(-1.6, .8);
  archHole.lineTo(1.6, .8);
  archHole.lineTo(1.6, 2.3);
  archHole.absarc(0, 2.3, 1.6, 0, Math.PI, false);
  archHole.lineTo(-1.6, .8);
  archHole.closePath();
  const westGeo = new THREE.ShapeGeometry(wallShape(8, 4.2, archHole), 12);
  setShapeUV(westGeo, -4, 4, 0, 4.2);
  const mWest = new THREE.Mesh(westGeo, std(T.wallWest, { side: THREE.DoubleSide }));
  mWest.position.set(0, 0, -13);
  mWest.receiveShadow = true; group.add(mWest);

  // 东壁：门洞
  const doorHole = new THREE.Path();
  doorHole.moveTo(-.9, 0); doorHole.lineTo(.9, 0); doorHole.lineTo(.9, 2.7);
  doorHole.lineTo(-.9, 2.7); doorHole.closePath();
  const eastGeo = new THREE.ShapeGeometry(wallShape(8, 4.2, doorHole), 12);
  setShapeUV(eastGeo, -4, 4, 0, 4.2);
  const mEast = new THREE.Mesh(eastGeo, std(T.wallEast, { side: THREE.DoubleSide }));
  mEast.rotation.y = Math.PI;
  mEast.position.set(0, 0, -5);
  mEast.receiveShadow = true; group.add(mEast);

  // ——— 甬道 ———
  const corMat = std(T.corridor, { side: THREE.DoubleSide });
  for (const sgn of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.7), corMat.clone());
    m.rotation.y = sgn < 0 ? Math.PI / 2 : -Math.PI / 2;
    m.position.set(sgn * .9, 1.35, -2.5);
    m.receiveShadow = true;
    group.add(m);
  }
  const corCeil = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 5),
    new THREE.MeshStandardMaterial({ color: 0x5c4837, roughness: 1 }));
  corCeil.rotation.x = Math.PI / 2;
  corCeil.position.set(0, 2.7, -2.5);
  corCeil.receiveShadow = true;
  group.add(corCeil);

  // 甬道门框
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x4a3526, roughness: .95 });
  for (const z of [0, -5]) {
    for (const sgn of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(.18, 2.9, .28), frameMat);
      jamb.position.set(sgn * 1.0, 1.45, z);
      jamb.castShadow = true; jamb.receiveShadow = true;
      group.add(jamb);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.36, .28, .3), frameMat);
    lintel.position.set(0, 2.86, z);
    lintel.castShadow = true; lintel.receiveShadow = true;
    group.add(lintel);
  }

  // ——— 佛龛内壁 ———
  const nicheMat = new THREE.MeshStandardMaterial({ color: 0x6c3b2c, roughness: .96 });
  const backShape = makeArchShape(1.6, .8, 3.9, 2.3);
  const backGeo = new THREE.ShapeGeometry(backShape, 10);
  setShapeUV(backGeo, -1.6, 1.6, .8, 3.9);
  const nicheBack = new THREE.Mesh(backGeo, std(T.nicheBack));
  nicheBack.position.set(0, 0, -14.6);
  nicheBack.receiveShadow = true; group.add(nicheBack);
  // 两侧
  for (const sgn of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.1), nicheMat);
    m.rotation.y = sgn < 0 ? Math.PI / 2 : -Math.PI / 2;
    m.position.set(sgn * 1.6, 2.35, -13.8);
    m.receiveShadow = true; group.add(m);
  }
  const nFloor = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), nicheMat);
  nFloor.rotation.x = -Math.PI / 2;
  nFloor.position.set(0, .8, -13.8);
  nFloor.receiveShadow = true; group.add(nFloor);
  const nTop = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), nicheMat);
  nTop.rotation.x = Math.PI / 2;
  nTop.position.set(0, 3.9, -13.8);
  group.add(nTop);

  // ——— 四披 ———
  const slopeDefs = [
    [[-4, 4.2, -5], [4, 4.2, -5], [1.75, 7, -7.25], [-1.75, 7, -7.25]],
    [[4, 4.2, -5], [4, 4.2, -13], [1.75, 7, -10.75], [1.75, 7, -7.25]],
    [[4, 4.2, -13], [-4, 4.2, -13], [-1.75, 7, -10.75], [1.75, 7, -10.75]],
    [[-4, 4.2, -13], [-4, 4.2, -5], [-1.75, 7, -7.25], [-1.75, 7, -10.75]]
  ];
  const inward = new THREE.Vector3(0, 4.3, -9);
  slopeDefs.forEach((pts, i) => {
    const geo = new THREE.BufferGeometry();
    const verts = new Float32Array(pts.flat());
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.computeVertexNormals();
    // 让法线朝向室内
    const n = new THREE.Vector3().fromBufferAttribute(geo.attributes.normal, 0);
    const centroid = new THREE.Vector3();
    pts.forEach(p => centroid.add(new THREE.Vector3(...p)));
    centroid.divideScalar(4);
    if (n.dot(inward.clone().sub(centroid)) < 0) {
      geo.setIndex([0, 2, 1, 0, 3, 2]);
      geo.computeVertexNormals();
    }
    const mat = std(T.slopes[i], { side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    group.add(m);
  });

  // ——— 藻井外框 ———
  const frameShape = new THREE.Shape();
  frameShape.moveTo(-1.75, -1.75); frameShape.lineTo(1.75, -1.75);
  frameShape.lineTo(1.75, 1.75); frameShape.lineTo(-1.75, 1.75); frameShape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-1.05, -1.05); hole.lineTo(-1.05, 1.05); hole.lineTo(1.05, 1.05); hole.lineTo(1.05, -1.05); hole.closePath();
  frameShape.holes.push(hole);
  const frameGeo = new THREE.ShapeGeometry(frameShape, 4);
  setShapeUV(frameGeo, -1.75, 1.75, -1.75, 1.75);
  const frame = new THREE.Mesh(frameGeo, std(T.frame, { side: THREE.DoubleSide }));
  frame.rotation.x = Math.PI / 2;
  frame.position.set(0, 7, -9);
  frame.receiveShadow = true;
  group.add(frame);

  // ——— 方井四壁 ———
  const wellSideMat = std(T.wellSide, { side: THREE.DoubleSide });
  const wellGeo = new THREE.PlaneGeometry(2.1, .35);
  const sides = [
    { p: [0, 7.175, -10.05], r: 0 },
    { p: [0, 7.175, -7.95], r: Math.PI },
    { p: [-1.05, 7.175, -9], r: Math.PI / 2 },
    { p: [1.05, 7.175, -9], r: -Math.PI / 2 }
  ];
  for (const s of sides) {
    const m = new THREE.Mesh(wellGeo, wellSideMat);
    m.position.set(...s.p); m.rotation.y = s.r;
    group.add(m);
  }

  // ——— 方井顶：大莲花（可化开） ———
  const lotusShape = new THREE.Shape();
  lotusShape.moveTo(-1.05, -1.05); lotusShape.lineTo(1.05, -1.05);
  lotusShape.lineTo(1.05, 1.05); lotusShape.lineTo(-1.05, 1.05); lotusShape.closePath();
  const lotusGeo = new THREE.ShapeGeometry(lotusShape, 4);
  setShapeUV(lotusGeo, -1.05, 1.05, -1.05, 1.05);
  const lotusMat = std(T.lotus, { side: THREE.DoubleSide });
  lotusMat.onBeforeCompile = (shader) => {
    shader.uniforms.uDissolve = { value: 0 };
    shader.fragmentShader = 'uniform float uDissolve;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
      {
        vec2 p = vMapUv * 9.0;
        float n = sin(p.x * 2.7 + sin(p.y * 2.1) * 1.7) * sin(p.y * 2.3 + sin(p.x * 1.9) * 1.6);
        n = n * .5 + .5;
        if (n < uDissolve) discard;
      }`);
    lotusMat.userData.shader = shader;
  };
  const lotus = new THREE.Mesh(lotusGeo, lotusMat);
  lotus.rotation.x = Math.PI / 2;
  lotus.position.set(0, 7.35, -9);
  group.add(lotus);

  // ——— 佛龛门套：层叠券脸、立柱与供台，强化石窟主视觉的纵深 ———
  const archStone = new THREE.MeshStandardMaterial({ color: 0x8a6547, roughness: .96 });
  const archLight = new THREE.MeshStandardMaterial({ color: 0xb28a5d, roughness: .9 });
  const archDark = new THREE.MeshStandardMaterial({ color: 0x38271e, roughness: .98 });
  // 三道拱券由拱形曲线管构成，前后错开，呈现凿入岩壁的厚重门套。
  for (const [radius, tube, z, mat] of [[1.77, .13, -13.16, archDark], [1.66, .09, -13.3, archStone], [1.52, .055, -13.42, archLight]]) {
    const pts = [];
    for (let i = 0; i <= 32; i++) {
      const a = Math.PI - (i / 32) * Math.PI;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 2.3 + Math.sin(a) * radius, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const band = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, tube, 8, false), mat);
    band.castShadow = true; band.receiveShadow = true;
    group.add(band);
  }
  // 拱券脚线与两侧方形壁柱，按洞口宽度落地。
  for (const sgn of [-1, 1]) {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(.22, 2.42, .25), archStone);
    pilaster.position.set(sgn * 1.72, 2.0, -13.18);
    pilaster.castShadow = true; pilaster.receiveShadow = true;
    group.add(pilaster);
    const capital = new THREE.Mesh(new THREE.BoxGeometry(.42, .16, .38), archLight);
    capital.position.set(sgn * 1.72, 3.2, -13.18); group.add(capital);
    const base = new THREE.Mesh(new THREE.BoxGeometry(.38, .18, .34), archDark);
    base.position.set(sgn * 1.72, .88, -13.18); group.add(base);
  }
  // 佛座：多层须弥座置于龛内，不再让造像直接落地。
  for (const [w, h, d, y, mat] of [[2.55, .22, 1.0, .17, archDark], [2.2, .2, .82, .38, archStone], [1.9, .2, .68, .7, archLight]]) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    step.position.set(0, y, -14.18); step.castShadow = true; step.receiveShadow = true;
    group.add(step);
  }

  // ——— 佛像 ———
  const buddha = new THREE.Group();
  buddha.position.set(0, 0, -14.02);
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x5d4431, roughness: .95 });
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(.86, .96, .25, 28), baseMat);
  platform.position.y = .925;
  platform.castShadow = true; platform.receiveShadow = true;
  buddha.add(platform);
  // 莲座只保留暗赭与灰绿的矿物色阶，不使用糖果式交替色
  const petalMats = [
    new THREE.MeshStandardMaterial({ color: 0x675746, roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: 0x4f5b4d, roughness: 1 })
  ];
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * TAU;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(.15, 10, 7), petalMats[i % 2]);
    petal.scale.set(1.08, .32, 1.65);
    petal.position.set(Math.cos(a) * .78, 1.08, Math.sin(a) * .34);
    petal.rotation.y = -a;
    petal.castShadow = true;
    buddha.add(petal);
  }
  const robeMat = new THREE.MeshStandardMaterial({ color: 0x594537, roughness: 1 });
  const underMat = new THREE.MeshStandardMaterial({ color: 0x4c5145, roughness: 1 });
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x766247, roughness: 1 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x79634e, roughness: 1 });
  // 结跏趺坐的腿与膝：压低轮廓，扩大横向体量以形成稳定、沉静的坐姿
  const lap = new THREE.Mesh(new THREE.SphereGeometry(.68, 28, 18), robeMat);
  lap.scale.set(1.34, .31, .88);
  lap.position.set(0, 1.18, .1);
  lap.castShadow = true; lap.receiveShadow = true;
  buddha.add(lap);
  for (const sgn of [-1, 1]) {
    const knee = new THREE.Mesh(new THREE.SphereGeometry(.31, 20, 14), robeMat);
    knee.scale.set(1.18, .62, .92);
    knee.position.set(sgn * .53, 1.23, .18);
    knee.castShadow = true;
    buddha.add(knee);
  }
  const foot = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), skinMat);
  foot.scale.set(1.2, .45, 1.35);
  foot.position.set(0, 1.29, .46);
  buddha.add(foot);
  // 躯干以连续、宽肩收束的石塑轮廓表现袈裟下的坐姿
  const profile = [
    [.02, 0], [.46, .02], [.49, .16], [.46, .36], [.43, .56],
    [.36, .74], [.25, .86], [.14, .94], [.1, .98]
  ].map(p => new THREE.Vector2(p[0], p[1]));
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 40), robeMat);
  body.position.y = 1.22;
  body.castShadow = true; body.receiveShadow = true;
  buddha.add(body);
  // 胸口内衬仅在领口处露出窄边
  const chest = new THREE.Mesh(new THREE.SphereGeometry(.22, 24, 16), underMat);
  chest.scale.set(.78, .8, .22);
  chest.position.set(0, 1.88, .31);
  buddha.add(chest);
  // 袈裟折线以低对比曲线沿肩胸垂落
  for (const sgn of [-1, 1]) {
    const points = [
      new THREE.Vector3(sgn * .34, 2.02, .1),
      new THREE.Vector3(sgn * .4, 1.84, .28),
      new THREE.Vector3(sgn * .31, 1.62, .37),
      new THREE.Vector3(sgn * .18, 1.43, .4)
    ];
    const fold = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 18, .012, 5, false), seamMat);
    buddha.add(fold);
  }
  // 衣缘只以暗赭色细线提示，避免金属装饰的玩具感
  for (let i = 0; i < 3; i++) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(.40 - i * .04, .008, 5, 40), seamMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.46 + i * .12;
    band.scale.z = .05;
    buddha.add(band);
  }
  // 交叉手印：袖筒向下收束，手掌在腹前相叠，避免张臂的玩偶姿态
  for (const sgn of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(.2, 16, 12), robeMat);
    shoulder.scale.set(1.05, .9, .95);
    shoulder.position.set(sgn * .31, 1.94, .02);
    buddha.add(shoulder);
    const a0 = new THREE.Vector3(sgn * .39, 1.9, .04);
    const a1 = new THREE.Vector3(sgn * .1, 1.48, .38);
    const dir = a1.clone().sub(a0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.145, Math.max(.04, dir.length() - .18), 8, 14), robeMat);
    arm.position.copy(a0).add(dir.clone().multiplyScalar(.5));
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    arm.castShadow = true;
    buddha.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(.09, 14, 10), skinMat);
    hand.scale.set(1.25, .5, 1.5);
    hand.position.copy(a1);
    hand.castShadow = true;
    buddha.add(hand);
  }
  // 头部以完整轮廓塑形：微低头、发髻收束，避免漂浮的小球比例
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.15, .19, .22, 20), skinMat);
  neck.position.set(0, 2.12, 0); buddha.add(neck);
  const faceTex = makeFaceTexture();
  const headMat = new THREE.MeshStandardMaterial({ map: faceTex, color: 0x766452, roughness: 1 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(.36, 36, 28), headMat);
  head.scale.set(.94, 1.04, .94);
  head.position.set(0, 2.42, .015);
  head.rotation.x = -.045;
  head.castShadow = true;
  buddha.add(head);
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x332a22, roughness: 1 });
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.315, 32, 20, 0, TAU, 0, Math.PI * .34), hairMat);
  hair.scale.set(.98, 1.06, .98);
  hair.position.set(0, 2.44, 0);
  buddha.add(hair);
  const ushnisha = new THREE.Mesh(new THREE.SphereGeometry(.085, 18, 14), hairMat);
  ushnisha.position.set(0, 2.71, 0);
  ushnisha.castShadow = true;
  buddha.add(ushnisha);
  for (const sgn of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(.065, 12, 10), skinMat);
    ear.scale.set(.48, 1.75, .8);
    ear.position.set(sgn * .29, 2.39, 0);
    buddha.add(ear);
  }
  // 薄而克制的圆光，不使用彩色火焰尖瓣
  const haloTex = canvas(512, 512);
  const hx = haloTex.getContext('2d');
  const hg = hx.createRadialGradient(256, 256, 126, 256, 256, 196);
  hg.addColorStop(0, 'rgba(190,163,119,0)');
  hg.addColorStop(.72, 'rgba(190,163,119,0)');
  hg.addColorStop(.88, 'rgba(190,163,119,.34)');
  hg.addColorStop(1, 'rgba(190,163,119,0)');
  hx.fillStyle = hg; hx.fillRect(0, 0, 512, 512);
  const haloMap = new THREE.CanvasTexture(haloTex);
  haloMap.colorSpace = THREE.SRGBColorSpace;
  // 光轮缩成低对比圆环，把视觉重点留给雕像轮廓
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 1.48),
    new THREE.MeshBasicMaterial({ map: haloMap, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: 0xb9a681, opacity: .3 }));
  halo.position.set(0, 2.34, -.3);
  buddha.add(halo);
  group.add(buddha);

  // ——— 油灯 ———
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-.72, 0, -12.62);
  const bronze = new THREE.MeshStandardMaterial({ color: 0x8a6a42, metalness: .6, roughness: .45 });
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(.24, .3, .06, 20), bronze);
  lBase.position.y = .03; lampGroup.add(lBase);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.035, .05, .72, 10), bronze);
  stem.position.y = .4; lampGroup.add(stem);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(.17, .09, .13, 20), bronze);
  cup.position.y = .8; lampGroup.add(cup);
  const oil = new THREE.Mesh(new THREE.CircleGeometry(.15, 20),
    new THREE.MeshStandardMaterial({ color: 0x3a2416, roughness: .3 }));
  oil.rotation.x = -Math.PI / 2; oil.position.y = .866; lampGroup.add(oil);
  const flameTex = makeFlameTexture();
  const flameMat = new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  const flame = new THREE.Sprite(flameMat);
  flame.position.set(0, 1.0, 0);
  flame.scale.set(.18, .38, 1);
  lampGroup.add(flame);
  const glowTex = makeGlowTexture();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: .35 }));
  glow.position.set(0, .96, 0);
  glow.scale.set(.85, .85, 1);
  lampGroup.add(glow);
  const lampLight = new THREE.PointLight(0xffa85a, 0, 6.5, 2);
  lampLight.position.set(0, 1.2, 0);
  lampGroup.add(lampLight);
  group.add(lampGroup);

  // ——— 八盏地灯 ———
  const floorLamps = [];
  const lampPositions = [
    [-3.65, -6.3], [3.65, -6.3], [-3.65, -11.7], [3.65, -11.7],
    [-2.8, -5.25], [2.8, -5.25], [-2.9, -12.75], [2.9, -12.75]
  ];
  const bowlMat = new THREE.MeshStandardMaterial({
    color: 0x5f4a36, emissive: 0xff9a4a, emissiveIntensity: 0, roughness: .7
  });
  for (let i = 0; i < 8; i++) {
    const [x, z] = lampPositions[i];
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(.13, .09, .1, 16), bowlMat.clone());
    bowl.position.y = .12;
    g.add(bowl);
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
    f.position.y = .3; f.scale.set(.065, .135, 1);
    g.add(f);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
    gl.position.y = .24; gl.scale.set(.32, .32, 1);
    g.add(gl);
    const light = new THREE.PointLight(0xffb066, 0, 3.8, 2);
    light.position.set(0, .45, 0);
    g.add(light);
    group.add(g);
    floorLamps.push({ group: g, flame: f, glow: gl, light, bowl, phase: i * 1.7, x, z });
  }

  // 洞内补光（不可见的柔和顶光）
  const fill = new THREE.PointLight(0xffcf9c, 0, 9, 2);
  fill.position.set(0, 5.4, -9);
  group.add(fill);
  const fill2 = new THREE.PointLight(0xffb87a, 0, 7, 2);
  fill2.position.set(0, 1.8, -4.0);
  group.add(fill2);
  const fillAmb = new THREE.AmbientLight(0x3a2c24, .35);
  group.add(fillAmb);

  // ——— 月光光柱（门口柔光帘） ———
  const curtainCv = canvas(256, 512);
  const cctx = curtainCv.getContext('2d');
  const cg = cctx.createLinearGradient(0, 0, 0, 512);
  cg.addColorStop(0, 'rgba(170,195,225,.0)');
  cg.addColorStop(.15, 'rgba(170,195,225,.55)');
  cg.addColorStop(.75, 'rgba(170,195,225,.18)');
  cg.addColorStop(1, 'rgba(170,195,225,0)');
  cctx.fillStyle = cg; cctx.fillRect(0, 0, 256, 512);
  const cgrad = cctx.createLinearGradient(0, 0, 256, 0);
  cgrad.addColorStop(0, 'rgba(0,0,0,0)');
  cgrad.addColorStop(.22, 'rgba(0,0,0,1)');
  cgrad.addColorStop(.78, 'rgba(0,0,0,1)');
  cgrad.addColorStop(1, 'rgba(0,0,0,0)');
  cctx.globalCompositeOperation = 'destination-in';
  cctx.fillStyle = cgrad; cctx.fillRect(0, 0, 256, 512);
  cctx.globalCompositeOperation = 'source-over';
  const curtainTex = new THREE.CanvasTexture(curtainCv);
  curtainTex.colorSpace = THREE.SRGBColorSpace;
  const shaftCurtain = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 2.45),
    new THREE.MeshBasicMaterial({
      map: curtainTex, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, opacity: .1, color: 0xa9c1e2, side: THREE.DoubleSide, fog: false
    }));
  shaftCurtain.position.set(0, 1.32, -.32);
  group.add(shaftCurtain);

  // 地面月光
  const poolTex = makeGlowTexture();
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.4),
    new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .22, color: 0x8fa8cc }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, .01, -1.5);
  group.add(pool);

  // 光柱里的浮尘
  const dustCount = 140;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount);
  const r = mulberry32(33);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (r() - .5) * 1.5;
    dustPos[i * 3 + 1] = r() * 2.4;
    dustPos[i * 3 + 2] = -r() * 4.8;
    dustSeed[i] = r();
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0xcfd9e8, size: .015, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  group.add(dust);

  // ——— 每帧状态 ———
  function update(t) {
    const fl = flicker(t);
    const lampOn = smoothstep(24.6, 26.2, t);
    lampLight.intensity = 6.2 * lampOn * fl;
    flame.scale.set(.17 + .025 * fl, .34 + .07 * fl, 1);
    glow.material.opacity = .26 * lampOn * (.85 + .15 * fl);
    // 地灯逐盏亮起
    floorLamps.forEach((L, i) => {
      const on = smoothstep(24.8 + i * .35, 25.9 + i * .35, t);
    L.light.intensity = 1.35 * on * (0.9 + .1 * Math.sin(t * 9 + L.phase));
      L.flame.material.opacity = on * .95;
      L.glow.material.opacity = on * .28;
      L.bowl.material.emissiveIntensity = on * 1.1;
      L.flame.scale.set(.055 + .015 * fl, .12 + .03 * fl, 1);
    });
    const inCave = smoothstep(22.0, 26.0, t);
    fill.intensity = 1.35 * inCave * (0.92 + .08 * Math.sin(t * 1.7));
    fill2.intensity = .38 * inCave;
    fillAmb.intensity = .16 * inCave + .025;
    // 藻井化开
    const sh = lotusMat.userData.shader;
    if (sh) sh.uniforms.uDissolve.value = smoothstep(47.7, 50.4, t);
    // 光柱与浮尘
    const enter = smoothstep(9.0, 13.0, t);
    shaftCurtain.material.opacity = (.075 + .02 * Math.sin(t * .8)) * (.35 + .65 * enter);
    dust.material.opacity = .32 * enter * (0.8 + .2 * Math.sin(t * .9));
    // 浮尘缓慢漂移
    const posAttr = dust.geometry.attributes.position;
    for (let i = 0; i < dustCount; i++) {
      const ph = dustSeed[i];
      posAttr.setY(i, (dustPos[i * 3 + 1] + t * .04 * (0.4 + ph)) % 2.4);
      posAttr.setX(i, dustPos[i * 3] + Math.sin(t * .25 + ph * 9) * .05);
    }
    posAttr.needsUpdate = true;
  }

  update(0);

  return {
    group, update, lotusMat, lampLight, floorLamps,
    points: {
      niche: new THREE.Vector3(0, 2.1, -12.6),
      well: new THREE.Vector3(0, 7.0, -9),
      door: new THREE.Vector3(0, 1.5, -4.6),
      wall: new THREE.Vector3(-3.9, 2.4, -9)
    }
  };
}
