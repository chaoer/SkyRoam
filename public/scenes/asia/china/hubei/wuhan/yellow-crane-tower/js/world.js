



/* ================================================================== *
 *  地形：蛇山 / 黄鹄矶 / 长江
 * ================================================================== */

const RIVER_PTS = [
  [-560, 1200], [-540, 800], [-500, 400], [-430, 0], [-470, -400], [-580, -800], [-700, -1200],
];

function distToPolyline(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
    const dx = x2 - x1, dz = z2 - z1;
    const l2 = dx * dx + dz * dz;
    let t = ((x - x1) * dx + (z - z1) * dz) / l2;
    t = clamp(t, 0, 1);
    const px = x1 + dx * t, pz = z1 + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < best) best = d;
  }
  return best;
}

function riverDistance(x, z) { return distToPolyline(x, z, RIVER_PTS); }

function naturalHeight(x, z) {
  const ridgeZ = 6 * Math.sin(x / 380) + 4 * Math.sin(x / 130 + 1.2);
  const d = z - ridgeZ;
  const west = smoothstep(-300, -70, x);
  const amp = 45 * west * (1 - 0.28 * smoothstep(560, 1200, x));
  let h = 9 + amp * Math.exp(-Math.pow(d / 152, 2));
  // 高观山（白云阁所在）
  h += 7.0 * Math.exp(-(((x - 255) / 155) ** 2 + ((z + 45) / 90) ** 2));
  // 黄鹄矶
  h += 5.0 * Math.exp(-(((x + 40) / 60) ** 2 + ((z - 4) / 60) ** 2));
  // 蛇山东延
  h += 4.0 * Math.exp(-(((x - 620) / 260) ** 2 + ((z + 10) / 90) ** 2));
  // 江岸切蚀
  const dr = riverDistance(x, z);
  const bank = smoothstep(150, 255, dr);
  h = lerp(-14, h, bank);
  // 山体细微起伏
  h += (fbm(x * 0.018, z * 0.018, 3) - 0.5) * 2.6 * bank * smoothstep(4, 20, h);
  h += (fbm(x * 0.07, z * 0.07, 2) - 0.5) * 0.5 * bank;
  return h;
}

/* 平台 / 建筑基址：把坡地压平成台地 */
const PADS = [
  { x: -12, z: 0, rx: 98, rz: 64, h: 57.0, f: 26 },     // 主楼前广场
  { x: -150, z: 8, rx: 40, rz: 32, h: 40.2, f: 20 },    // 西门
  { x: -116, z: 0, rx: 26, rz: 18, h: 43.4, f: 12 },    // 三楚一楼台地
  { x: -128, z: -22, rx: 12, rz: 10, h: 43.4, f: 10 },  // 西爽亭台地（台地边缘插值会高出解析值，须单独压平）
  // 南门广场：加宽并压平入口台地，避免门前铺装悬在自然坡面上
  { x: 118, z: 172, rx: 50, rz: 39, h: 22.5, f: 12 },   // 南门广场
  { x: 450, z: 62, rx: 38, rz: 30, h: 51.0, f: 18 },    // 东门
  { x: 252, z: -42, rx: 34, rz: 28, h: 59.5, f: 18 },   // 白云阁
  { x: 306, z: -6, rx: 40, rz: 32, h: 59.5, f: 20 },    // 岳飞广场
  { x: 256, z: 96, rx: 40, rz: 33, h: 47.0, f: 20 },    // 落梅轩
  { x: 200, z: 120, rx: 46, rz: 38, h: 44.0, f: 22 },   // 鹅池
  { x: 150, z: 128, rx: 28, rz: 16, h: 42.0, f: 10 },   // 诗碑廊
  { x: 330, z: 72, rx: 38, rz: 30, h: 50.0, f: 18 },    // 紫薇苑
  { x: 620, z: -20, rx: 44, rz: 34, h: 53.0, f: 22 },   // 抱冰堂
  { x: 62, z: 84, rx: 32, rz: 26, h: 52.0, f: 18 },     // 南麓
];

function heightAt(x, z) {
  let h = naturalHeight(x, z);
  for (const p of PADS) {
    const dx = (x - p.x) / p.rx, dz = (z - p.z) / p.rz;
    const d = Math.sqrt(dx * dx + dz * dz);
    const w = 1 - smoothstep(1, 1 + p.f / Math.max(p.rx, p.rz), d);
    if (w > 0.001) h = lerp(h, p.h, w);
  }
  return h;
}

/* ---------- 地形网格 ---------- */
function buildTerrain() {
  const W = 4400, D = 3400, SEGX = 360, SEGZ = 280;
  const geo = new THREE.PlaneGeometry(W, D, SEGX, SEGZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(350, 0, -100);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cGrassA = new THREE.Color(0x8fae57);
  const cGrassB = new THREE.Color(0x6f9446);
  const cForest = new THREE.Color(0x5c7f3f);
  const cRock = new THREE.Color(0x9a9184);
  const cSand = new THREE.Color(0xc6b48b);
  const cUrban = new THREE.Color(0x9aa08f);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const hx = heightAt(x + 3, z) - heightAt(x - 3, z);
    const hz = heightAt(x, z + 3) - heightAt(x, z - 3);
    const slope = Math.hypot(hx, hz) / 6;
    const n = fbm(x * 0.03, z * 0.03, 3);
    c.copy(cGrassA).lerp(cGrassB, n);
    if (h > 40) c.lerp(cForest, smoothstep(40, 62, h) * 0.55);
    c.lerp(cRock, smoothstep(0.7, 1.5, slope) * 0.85);
    if (h < 3.2) c.lerp(cSand, smoothstep(3.2, 0.2, h) * 0.9);
    if (Math.abs(z) > 235 || x > 780 || x < -300) {
      const far = Math.max(
        smoothstep(235, 330, Math.abs(z)),
        smoothstep(780, 900, x),
        smoothstep(-300, -520, x)
      );
      c.lerp(cUrban, far * 0.6);
    }
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  // 细节纹理（灰度）
  const detail = texture(256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    const r = mulberry32(303);
    for (let i = 0; i < 4200; i++) {
      const v = 210 + Math.floor(r() * 45);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
    }
  }, { repeat: [90, 70] });
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, map: detail, color: 0xffffff });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

/* ================================================================== *
 *  天穹
 * ================================================================== */
function buildSky() {
  const geo = new THREE.SphereGeometry(4200, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x3f7ec4) },
      uMid: { value: new THREE.Color(0x8fc2e2) },
      uHorizon: { value: new THREE.Color(0xdfeef2) },
      uSunColor: { value: new THREE.Color(0xfff0cc) },
      uSunDir: { value: new THREE.Vector3(-0.5, 0.5, 0.5) },
      uNight: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vDir;
      uniform vec3 uTop, uMid, uHorizon, uSunColor, uSunDir;
      uniform float uNight;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 dir = normalize(vDir);
        float y = dir.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(-0.03, 0.22, y));
        col = mix(col, uTop, smoothstep(0.10, 0.85, y));
        // 日轮与霞光
        vec3 sd = normalize(uSunDir);
        float d = max(dot(dir, sd), 0.0);
        col += uSunColor * pow(d, 260.0) * 2.6;
        col += uSunColor * pow(d, 9.0) * 0.28;
        col += uSunColor * pow(d, 2.0) * 0.05;
        // 星空
        if (uNight > 0.01 && y > 0.02) {
          vec2 sp = floor(dir.xz / max(y, 0.15) * 42.0);
          float s = hash(sp);
          float tw = 0.6 + 0.4 * hash(sp + 3.7);
          col += vec3(0.8, 0.9, 1.0) * smoothstep(0.995, 1.0, s) * smoothstep(0.55, 0.95, uNight) * 2.2 * tw * smoothstep(0.0, 0.25, y);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  return sky;
}

/* ================================================================== *
 *  长江水面
 * ================================================================== */
function buildWater() {
  const pts = RIVER_PTS.map(([x, z]) => new THREE.Vector3(x, 0.12, z));
  // 向两端延长
  const first = pts[0], last = pts[pts.length - 1];
  pts.unshift(new THREE.Vector3(first.x + 46, 0.12, first.z + 900));
  pts.unshift(new THREE.Vector3(first.x + 60, 0.12, first.z + 1800));
  pts.push(new THREE.Vector3(last.x - 55, 0.12, last.z - 900));
  pts.push(new THREE.Vector3(last.x - 70, 0.12, last.z - 1800));
  const geo = ribbonFromPoints(pts, 372, { yOffset: 0, uvScale: 0.02 });
  const mat = new THREE.ShaderMaterial({
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(0x2a6a84) },
      uShallow: { value: new THREE.Color(0x7fb6c4) },
      uSunColor: { value: new THREE.Color(0xffd9a0) },
      uSunDir: { value: new THREE.Vector3(-0.5, 0.4, 0.4) },
      uFogColor: { value: new THREE.Color(0xcfe0e6) },
      uNight: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec3 vW;
      void main(){
        vec4 wp = modelMatrix * vec4(position,1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uNight;
      uniform vec3 uDeep, uShallow, uSunColor, uSunDir, uFogColor;
      varying vec3 vW;
      void main(){
        vec2 p = vW.xz;
        float w1 = sin(p.x * 0.055 + uTime * 0.55) * 0.5 + 0.5;
        float w2 = sin(p.y * 0.083 - uTime * 0.42) * 0.5 + 0.5;
        float w3 = sin((p.x + p.y) * 0.021 + uTime * 0.22) * 0.5 + 0.5;
        float ripple = w1 * 0.45 + w2 * 0.35 + w3 * 0.2;
        vec3 col = mix(uDeep, uShallow, 0.28 + ripple * 0.42);
        vec3 viewDir = normalize(cameraPosition - vW);
        vec3 h = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(h.y, 0.0), 90.0);
        col += uSunColor * spec * (1.6 - uNight * 0.9);
        // 远处融入天色
        float d = length(cameraPosition - vW);
        col = mix(col, uFogColor, smoothstep(420.0, 2400.0, d) * 0.9);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.02;
  return mesh;
}

/* ================================================================== *
 *  城市
 * ================================================================== */
function buildCity() {
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshToonMaterial({
    map: buildingTexture(), color: 0xffffff,
    emissiveMap: buildingEmissive(),
    emissive: new THREE.Color(0xffc478), emissiveIntensity: 0,
  });
  const rnd = mulberry32(909);
  const count = 460;
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const palette = [0xd9d6cc, 0xc8cfd2, 0xd8c9b6, 0xbfc9c8, 0xcbc2b2, 0xaebbc2];
  let n = 0, guard = 0;
  while (n < count && guard++ < 5000) {
    const x = -1500 + rnd() * 3200;
    const z = -1000 + rnd() * 2200;
    const h = heightAt(x, z);
    if (h < 8) continue;
    const inPark = x > -250 && x < 740 && z > -190 && z < 215;
    const nearRail = Math.abs(x - (-205 + Math.sin(z / 260) * 8)) < 30;
    const onGuishan = Math.hypot(x + 880, z + 310) < 250;
    const nearQingchuan = Math.hypot(x + 690, z + 150) < 90;
    const nearRiver = riverDistance(x, z) < 230;
    if (inPark || nearRiver || nearRail || onGuishan || nearQingchuan) continue;
    const dist = Math.hypot(x - 100, z);
    if (dist < 330) continue;
    const tall = dist > 700 && rnd() < 0.28;
    const bh = tall ? 36 + rnd() * 70 : 9 + rnd() * 18;
    const bw = 14 + rnd() * 26, bd = 14 + rnd() * 26;
    p.set(x, h - 1.5, z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI);
    s.set(bw, bh, bd);
    m.compose(p, q, s);
    mesh.setMatrixAt(n, m);
    const col = new THREE.Color(palette[Math.floor(rnd() * palette.length)]);
    col.offsetHSL(0, 0, (rnd() - 0.5) * 0.06);
    mesh.setColorAt(n, col);
    n++;
  }
  mesh.count = n;
  mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.userData.emissiveMat = mat;
  group.add(mesh);
  return group;
}

/* ================================================================== *
 *  武汉长江大桥（公铁两用钢桁架）
 * ================================================================== */
function boxGeo(w, h, d, x, y, z, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz));
  mtx.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(mtx);
  return g;
}

function buildBridge() {
  const group = new THREE.Group();
  const E = new THREE.Vector2(-235, -72);
  const Wp = new THREE.Vector2(-700, -252);
  const L = E.distanceTo(Wp);
  const mid = E.clone().add(Wp).multiplyScalar(0.5);
  const ang = Math.atan2(-(Wp.y - E.y), Wp.x - E.x);
  const deckY = 24, trussH = 12, bw = 18;

  const steel = new THREE.MeshToonMaterial({ color: 0x55645f });
  const concrete = new THREE.MeshToonMaterial({ color: 0xcfc9ba });
  const stone = new THREE.MeshToonMaterial({ color: 0xc9c2b1 });
  const dark = new THREE.MeshBasicMaterial({ color: 0x241f18 });

  const geoms = [];
  // 下层铁路桥面 / 上层公路桥面
  geoms.push(boxGeo(L, 1.6, bw, 0, 0, 0));
  geoms.push(boxGeo(L, 1.2, bw + 2, 0, trussH, 0));

  // 钢桁架：上下弦、竖杆、交叉斜杆
  const bays = 20;
  const bay = L / bays;
  for (const side of [-1, 1]) {
    const z = side * (bw / 2);
    geoms.push(boxGeo(L, 1.0, 0.9, 0, -0.5, z));
    geoms.push(boxGeo(L, 1.0, 0.9, 0, trussH - 0.2, z));
    for (let i = 0; i <= bays; i++) {
      const x = -L / 2 + i * bay;
      geoms.push(boxGeo(0.75, trussH, 0.75, x, trussH / 2, z));
      if (i < bays) {
        const len = Math.hypot(bay, trussH);
        const a = Math.atan2(trussH, bay);
        geoms.push(boxGeo(len, 0.5, 0.5, x + bay / 2, trussH / 2, z, 0, a));
        geoms.push(boxGeo(len, 0.5, 0.5, x + bay / 2, trussH / 2, z, 0, -a));
      }
    }
  }
  // 上弦横向联系
  for (let i = 0; i <= bays; i++) {
    const x = -L / 2 + i * bay;
    geoms.push(boxGeo(0.5, 0.5, bw, x, trussH - 0.2, 0));
  }
  const truss = new THREE.Mesh(mergeAll(geoms), steel);
  truss.castShadow = true;
  group.add(truss);

  // 桥墩：8 墩 9 孔
  const pierGeos = [];
  for (let i = 1; i < 9; i++) {
    const x = -L / 2 + (i * L) / 9;
    pierGeos.push(boxGeo(7, 26, 15, x, -13, 0));
    pierGeos.push(boxGeo(9.4, 1.6, 17, x, 1.2, 0));
    pierGeos.push(boxGeo(11, 4, 19, x, -25, 0));
  }
  const piers = new THREE.Mesh(mergeAll(pierGeos), concrete);
  piers.castShadow = true;
  group.add(piers);

  // 公路栏杆
  const railGeos = [];
  for (const side of [-1, 1]) {
    const z = side * (bw / 2 + 1.2);
    railGeos.push(boxGeo(L, 0.16, 0.16, 0, trussH + 1.7, z));
    railGeos.push(boxGeo(L, 0.1, 0.12, 0, trussH + 0.9, z));
    for (let x = -L / 2; x < L / 2; x += 3) {
      railGeos.push(boxGeo(0.1, 1.6, 0.1, x, trussH + 0.9, z));
    }
  }
  group.add(new THREE.Mesh(mergeAll(railGeos), steel));

  // 路灯
  const lampGeos = [];
  for (let x = -L / 2 + 18; x < L / 2; x += 46) {
    for (const side of [-1, 1]) {
      const z = side * (bw / 2 + 1.7);
      const g = new THREE.CylinderGeometry(0.12, 0.16, 5.4, 6);
      g.translate(x, trussH + 3.7, z);
      lampGeos.push(g);
      const arm = new THREE.BoxGeometry(1.7, 0.12, 0.12);
      arm.translate(x, trussH + 6.2, z - side * 0.75);
      lampGeos.push(arm);
    }
  }
  group.add(new THREE.Mesh(mergeAll(lampGeos), steel));

  // 下层双轨
  const railGeos2 = [];
  for (const off of [-2.2, 2.2]) {
    const g = new THREE.BoxGeometry(L, 0.18, 0.14);
    g.translate(0, 0.95, off);
    railGeos2.push(g);
  }
  group.add(new THREE.Mesh(mergeAll(railGeos2), new THREE.MeshStandardMaterial({ color: 0x8a8f8c, metalness: 0.7, roughness: 0.4 })));

  // 两端桥头堡（石塔 + 中式重檐）
  const dir = new THREE.Vector2(E.x - Wp.x, E.y - Wp.y).normalize();
  const ends = [
    { sgn: 1, center: E.clone().add(dir.clone().multiplyScalar(10)) },
    { sgn: -1, center: Wp.clone().add(dir.clone().multiplyScalar(-10)) },
  ];
  for (const { sgn, center } of ends) {
    const localX = sgn > 0 ? L / 2 + 10 : -L / 2 - 10;
    const baseLocal = heightAt(center.x, center.y) - deckY;
    const t = new THREE.Group();
    t.position.set(localX, baseLocal, 0);

    t.add(box(18, 30, 20, stone, 0, 15, 0));
    // 窗洞
    for (let r = 0; r < 4; r++) {
      for (const side of [-1, 1]) {
        t.add(box(1.6, 2.4, 0.2, dark, -5.2 + r * 3.4, 8 + r * 5.0, side * 10.05));
      }
    }
    // 观景平台
    t.add(box(22, 0.9, 24, stone, 0, 30, 0));
    t.add(box(20.4, 0.3, 22.4, MAT.marble, 0, 30.7, 0));
    // 上部小楼
    t.add(box(13, 7.0, 15, stone, 0, 34.5, 0));
    for (const side of [-1, 1]) t.add(box(9.4, 2.4, 0.2, dark, 0, 35.5, side * 7.6));
    const roof = buildRoof({ w: 21, d: 23, h: 4.1, topW: 6.5, topD: 0, lift: 1.3, sag: 0.18, curve: 1.04, uSeg: 18, vSeg: 5 });
    roof.position.y = 38.2;
    t.add(roof);
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), MAT.gold);
    fin.position.y = 42.6;
    t.add(fin);
    // 面桥拱门
    {
      const shape = new THREE.Shape();
      shape.moveTo(-2.7, 0);
      shape.lineTo(-2.7, 4.2);
      shape.absarc(0, 4.2, 2.7, Math.PI, 0, true);
      shape.lineTo(2.7, 0);
      shape.closePath();
      const arch = new THREE.Mesh(new THREE.ShapeGeometry(shape), dark);
      arch.position.set(sgn > 0 ? -9.06 : 9.06, 1.0, 0);
      arch.rotation.y = sgn > 0 ? -Math.PI / 2 : Math.PI / 2;
      t.add(arch);
    }
    // 壁柱与檐口线脚
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        t.add(box(1.5, 30, 1.6, stone, sx * 8.35, 15, sz * 9.2));
      }
    }
    t.add(box(19.4, 0.7, 21.4, stone, 0, 26.4, 0));
    t.add(box(18.6, 0.35, 20.6, MAT.marble, 0, 26.9, 0));
    // 观景平台栏杆
    for (const [px, pz, ry, len] of [[0, 10.6, 0, 21.2], [0, -10.6, Math.PI, 21.2], [10.2, 0, Math.PI / 2, 22.4], [-10.2, 0, -Math.PI / 2, 22.4]]) {
      const b = balustrade(len, 0.95, 1.5);
      b.position.set(px, 30.8, pz);
      b.rotation.y = ry;
      t.add(b);
    }
    const bp = plaque('武汉长江大桥', 5.6, 1.25, { w: 900, h: 230 });
    bp.position.set(sgn > 0 ? -9.2 : 9.2, 24, 0);
    bp.rotation.y = sgn > 0 ? -Math.PI / 2 : Math.PI / 2;
    t.add(bp);
    group.add(t);
  }

  group.position.set(mid.x, deckY, mid.y);
  group.rotation.y = ang;
  group.userData = { L, deckY };
  return group;
}

function plaqueBlock(text, w, h, x, y, z) {
  const grp = new THREE.Group();
  const board = box(w, h, 0.35, MAT.darkWood, x, y, z);
  grp.add(board);
  return grp;
}

/* ================================================================== *
 *  京广铁路 + 火车
 * ================================================================== */
function buildRailway() {
  const group = new THREE.Group();
  const pts = [];
  for (let z = 620; z >= -620; z -= 26) {
    const x = -205 + Math.sin(z / 260) * 8;
    const y = clamp(heightAt(x, z), 7, 22) + 0.2;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.2);
  const samples = curve.getSpacedPoints(220);
  // 路基
  const bedGeo = ribbonFromPoints(samples, 9, { yOffset: 0.05, uvScale: 0.05 });
  const bed = new THREE.Mesh(bedGeo, new THREE.MeshToonMaterial({ color: 0x8d8677 }));
  bed.receiveShadow = true;
  group.add(bed);
  // 挡土墙
  for (let i = 0; i < samples.length - 1; i += 2) {
    const p = samples[i], q = samples[i + 1];
    const dx = q.x - p.x, dz = q.z - p.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const wall = box(len + 0.4, 5.5, 0.9, MAT.stone, (p.x + q.x) / 2, p.y - 2.6, (p.z + q.z) / 2);
    wall.rotation.y = Math.atan2(-dz, dx);
    group.add(wall);
  }
  // 双轨
  for (const off of [-1.45, 1.45]) {
    const railPts = samples.map((p, i) => {
      const a = samples[Math.max(0, i - 1)], b = samples[Math.min(samples.length - 1, i + 1)];
      const dx = b.x - a.x, dz = b.z - a.z;
      const l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l, nz = dx / l;
      return new THREE.Vector3(p.x + nx * off, p.y + 0.35, p.z + nz * off);
    });
    const rc = new THREE.CatmullRomCurve3(railPts);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(rc, 260, 0.12, 4, false), new THREE.MeshStandardMaterial({ color: 0x8a8f8c, metalness: 0.7, roughness: 0.4 }));
    group.add(rail);
  }
  // 枕木
  const tieGeo = new THREE.BoxGeometry(4.6, 0.22, 0.5);
  const tieMat = new THREE.MeshToonMaterial({ color: 0x6b5140 });
  const ties = new THREE.InstancedMesh(tieGeo, tieMat, 200);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < 200; i++) {
    const t = i / 200;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-tan.z, tan.x));
    m.compose(new THREE.Vector3(p.x, p.y + 0.2, p.z), q, s);
    ties.setMatrixAt(i, m);
  }
  group.add(ties);

  // 火车
  const train = new THREE.Group();
  const carMat = new THREE.MeshToonMaterial({ color: 0x2f6f8f });
  const carMat2 = new THREE.MeshToonMaterial({ color: 0xc9c3b4 });
  for (let i = 0; i < 6; i++) {
    const car = new THREE.Group();
    const body = box(17, 3.6, 3.4, i % 2 ? carMat2 : carMat, 0, 2.6, 0);
    car.add(body);
    const win = box(15.4, 0.9, 3.46, new THREE.MeshBasicMaterial({ color: 0x223540 }), 0, 3.3, 0);
    car.add(win);
    car.position.x = -i * 18.4;
    train.add(car);
  }
  train.position.set(0, 20, 0);
  group.add(train);

  group.userData = { curve, train, samples };
  return group;
}

/* ================================================================== *
 *  龟山、晴川阁、电视塔、红楼、户部巷
 * ================================================================== */
function buildLandmarks() {
  const g = new THREE.Group();
  const rnd = mulberry32(77);

  // 龟山（移到对岸，桥头不再插进山体）
  const hillMat = new THREE.MeshToonMaterial({ color: 0x5f8350 });
  const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 30, 20, 0, Math.PI * 2, 0, Math.PI / 2), hillMat);
  hill.scale.set(185, 62, 135);
  hill.position.set(-880, -4, -310);
  hill.receiveShadow = true;
  g.add(hill);
  // 山顶平台（电视塔基座）
  g.add(cyl(30, 32, 1.6, 24, MAT.stone, -880, 57.4, -310));
  const hill2 = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), hillMat);
  hill2.scale.set(150, 34, 120);
  hill2.position.set(-650, -4, -650);
  g.add(hill2);

  // 龟山电视塔
  const tw = new THREE.Group();
  tw.position.set(-885, 58.6, -330);
  const white = new THREE.MeshToonMaterial({ color: 0xe8e4da });
  const glass = new THREE.MeshToonMaterial({ color: 0x2b3a40 });
  const redM = new THREE.MeshToonMaterial({ color: 0xd6452f });
  // 基座平台与附属建筑
  tw.add(cyl(19, 21, 5, 24, MAT.stone, 0, 2.5, 0));
  tw.add(box(24, 9, 18, white, 0, 9, 7));
  tw.add(box(10, 3.2, 0.3, glass, 0, 10.5, 16.1));
  // 锥形塔身
  const shaftProf = [];
  for (let i2 = 0; i2 <= 16; i2++) {
    const t = i2 / 16;
    shaftProf.push(new THREE.Vector2(5.4 - 3.3 * Math.pow(t, 0.65), t * 92));
  }
  const shaft = new THREE.Mesh(new THREE.LatheGeometry(shaftProf, 24), white);
  shaft.castShadow = true;
  tw.add(shaft);
  // 观景盘：玻璃带 + 上下檐口
  tw.add(cyl(12, 10.4, 1.2, 24, white, 0, 83.6, 0));
  tw.add(cyl(11.8, 11.8, 4.8, 24, glass, 0, 86.6, 0));
  tw.add(cyl(12.4, 12.4, 0.7, 24, white, 0, 89.3, 0));
  // 观景盘栏杆
  for (let i2 = 0; i2 < 24; i2++) {
    const a = (i2 / 24) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.14), white);
    post.position.set(Math.cos(a) * 12.2, 90.4, Math.sin(a) * 12.2);
    tw.add(post);
  }
  // 上部结构
  tw.add(cyl(7.4, 8.4, 4.4, 18, white, 0, 96, 0));
  tw.add(cyl(2.2, 3.6, 9, 12, white, 0, 102.5, 0));
  // 天线：红白段
  tw.add(cyl(0.55, 0.9, 24, 8, redM, 0, 119, 0));
  tw.add(cyl(0.16, 0.42, 22, 6, white, 0, 142, 0));
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 6, 5), new THREE.MeshBasicMaterial({ color: 0xff3a2a }));
  beacon.position.y = 153.5;
  tw.add(beacon);
  const tPlaque = plaque('龟山电视塔', 5.2, 1.2, { w: 900, h: 230 });
  tPlaque.position.set(0, 9.5, 16.2);
  tw.add(tPlaque);
  g.add(tw);

  // 晴川阁：落在对岸岸边
  const qc = new THREE.Group();
  qc.position.set(-690, heightAt(-690, -150), -150);
  qc.add(box(25, 4.0, 21, MAT.stone, 0, -1.2, 0));
  qc.add(box(23, 2.0, 19, MAT.marble, 0, 1, 0));
  qc.add(box(17, 8.2, 12, MAT.wallRed, 0, 6.1, 0));
  for (let i = 0; i < 4; i++) {
    qc.add(cyl(0.3, 0.32, 8.2, 8, MAT.column, -7 + i * 4.7, 6.1, 6.2));
  }
  const r1 = buildRoof({ w: 21, d: 16, h: 3.1, topW: 7, topD: 0, lift: 1.2, sag: 0.16, curve: 1.05, uSeg: 16, vSeg: 5 });
  r1.position.y = 10.2;
  qc.add(r1);
  qc.add(box(11.5, 6.0, 8, MAT.wallRed, 0, 15.2, 0));
  const r2 = buildRoof({ w: 14.5, d: 11, h: 3.2, topW: 0, topD: 0, lift: 1.25, sag: 0.16, curve: 1.05, uSeg: 16, vSeg: 5 });
  r2.position.y = 18.2;
  qc.add(r2);
  const qp = plaque('晴川阁', 3.2, 1.0, { w: 700, h: 220 });
  qp.position.set(0, 7.4, 6.15);
  qc.add(qp);
  g.add(qc);

  // 红楼（辛亥革命纪念馆）
  const hong = new THREE.Group();
  hong.position.set(120, heightAt(120, 255) - 1, 255);
  const red = new THREE.MeshToonMaterial({ color: 0x9e3a2e });
  hong.add(box(64, 12, 16, red, 0, 6, 0));
  hong.add(box(18, 12, 26, red, -23, 6, 8));
  hong.add(box(18, 12, 26, red, 23, 6, 8));
  const hr = buildRoof({ w: 70, d: 20, h: 3.4, topW: 48, topD: 0, lift: 1.0, curve: 1.05, uSeg: 18, vSeg: 5 });
  hr.position.y = 12;
  hong.add(hr);
  g.add(hong);

  // 户部巷
  const hubu = new THREE.Group();
  const hz = 250;
  for (let i = 0; i < 12; i++) {
    const x = -170 + i * 9;
    const h = heightAt(x, hz) - 1;
    const shop = box(8, 5 + (i % 3), 7, new THREE.MeshToonMaterial({ color: i % 2 ? 0xd9c9ae : 0xc9b79a }), x, h + 3, hz + (i % 2) * 4);
    hubu.add(shop);
    const roof = buildRoof({ w: 9.4, d: 8.4, h: 1.5, topW: 3, topD: 0, lift: 0.7, curve: 1.05, uSeg: 8, vSeg: 3, bells: false, beasts: false });
    roof.position.set(x, h + 5.5, hz + (i % 2) * 4);
    hubu.add(roof);
    for (const s2 of [-1, 1]) {
      const lan = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshToonMaterial({ color: 0xd2452f, emissive: 0xff5a2a, emissiveIntensity: 0.3 }));
      lan.position.set(x + s2 * 2.6, h + 4.6, hz + 4 + (i % 2) * 4);
      hubu.add(lan);
    }
  }
  g.add(hubu);

  // 远处山影
  const farMat = new THREE.MeshBasicMaterial({ color: 0x8fa7a4, fog: false, transparent: true, opacity: 0.55 });
  for (const [x, z, sx, sy, sz] of [[1600, 320, 520, 90, 260], [1800, -300, 420, 70, 220], [-1300, -900, 500, 60, 300]]) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), farMat);
    h.scale.set(sx, sy, sz);
    h.position.set(x, -4, z);
    g.add(h);
  }

  return g;
}

function buildClouds() {
  const group = new THREE.Group();
  const tex = texture(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const r = mulberry32(202);
    for (let i = 0; i < 22; i++) {
      const x = w * (0.22 + r() * 0.56), y = h * (0.42 + r() * 0.26), s = 45 + r() * 110;
      const gr = g.createRadialGradient(x, y - s * 0.2, 0, x, y, s);
      gr.addColorStop(0, 'rgba(255,255,255,0.62)');
      gr.addColorStop(0.5, 'rgba(250,250,255,0.30)');
      gr.addColorStop(1, 'rgba(245,250,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
    }
  }, { wrap: THREE.ClampToEdgeWrapping });
  const rnd = mulberry32(31);
  const list = [];
  for (let i = 0; i < 14; i++) {
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.32, depthWrite: false, fog: false });
    const s = new THREE.Sprite(mat);
    const ang = rnd() * Math.PI * 2;
    const rad = 500 + rnd() * 1800;
    s.position.set(Math.cos(ang) * rad + 100, 260 + rnd() * 260, Math.sin(ang) * rad - 100);
    const sc = 220 + rnd() * 380;
    s.scale.set(sc, sc * 0.42, 1);
    group.add(s);
    list.push({ sprite: s, speed: 1.5 + rnd() * 2.5, startX: s.position.x, rad });
  }
  group.userData.clouds = list;
  return group;
}

/* ================================================================== *
 *  组装世界 & 时间
 * ================================================================== */
function buildWorld(scene) {
  const root = new THREE.Group();

  const terrain = buildTerrain();
  root.add(terrain);
  // 远景地面，填补地形边缘到地平线之间的空隙
  const farGround = new THREE.Mesh(
    new THREE.CircleGeometry(6000, 48),
    new THREE.MeshBasicMaterial({ color: 0x93a389, fog: true })
  );
  farGround.rotation.x = -Math.PI / 2;
  farGround.position.y = -6;
  root.add(farGround);

  const water = buildWater();
  root.add(water);

  const sky = buildSky();
  root.add(sky);

  const city = buildCity();
  root.add(city);

  const bridge = buildBridge();
  root.add(bridge);

  const rail = buildRailway();
  root.add(rail);

  const landmarks = buildLandmarks();
  root.add(landmarks);

  const clouds = buildClouds();
  root.add(clouds);

  scene.add(root);

  const env = {
    top: new THREE.Color(0x3f7ec4),
    mid: new THREE.Color(0x8fc2e2),
    horizon: new THREE.Color(0xdfeef2),
    sunColor: new THREE.Color(0xfff2d2),
    sunDir: new THREE.Vector3(-0.55, 0.42, 0.35).normalize(),
    fog: new THREE.Color(0xcfe2ea),
    night: 0,
    exposure: 1.0,
  };
  const target = {
    top: env.top.clone(), mid: env.mid.clone(), horizon: env.horizon.clone(),
    sunColor: env.sunColor.clone(), fog: env.fog.clone(), night: 0,
    sunDir: env.sunDir.clone(),
  };
  let transitioning = 0;

  const cityMat = city.children[0].userData.emissiveMat;

  function applyEnv(dt, instant = false) {
    const k = instant ? 1 : 1 - Math.exp(-2.4 * dt);
    env.top.lerp(target.top, k);
    env.mid.lerp(target.mid, k);
    env.horizon.lerp(target.horizon, k);
    env.sunColor.lerp(target.sunColor, k);
    env.fog.lerp(target.fog, k);
    env.sunDir.lerp(target.sunDir, k).normalize();
    env.night += (target.night - env.night) * k;

    const u = sky.material.uniforms;
    u.uTop.value.copy(env.top);
    u.uMid.value.copy(env.mid);
    u.uHorizon.value.copy(env.horizon);
    u.uSunColor.value.copy(env.sunColor);
    u.uSunDir.value.copy(env.sunDir);
    u.uNight.value = env.night;

    const w = water.material.uniforms;
    w.uSunColor.value.copy(env.sunColor);
    w.uSunDir.value.copy(env.sunDir);
    w.uFogColor.value.copy(env.horizon).lerp(env.fog, 0.5);
    w.uNight.value = env.night;
    w.uDeep.value.copy(env.night > 0.05 ? new THREE.Color(0x142e40) : new THREE.Color(0x2a6a84)).lerp(env.horizon, env.night * 0.12);

    cityMat.emissiveIntensity = Math.max(0, (env.night - 0.15)) * 1.6;
    scene.fog.color.copy(env.fog);
    scene.background = null;

    // 云色与透明度随时辰衰减
    for (const c of clouds.userData.clouds) {
      c.sprite.material.color.copy(env.sunColor).lerp(new THREE.Color(0xffffff), 0.28).lerp(env.fog, env.night * 0.4);
      c.sprite.material.opacity = 0.32 * (1 - env.night * 0.68);
    }
  }

  applyEnv(0, true);

  let t = 0;
  return {
    root, terrain, water, sky, city, bridge, rail, landmarks, clouds,
    env, heightAt, riverDistance,
    setEnv(next, instant = false) {
      if (next.top) target.top.set(next.top);
      if (next.mid) target.mid.set(next.mid);
      if (next.horizon) target.horizon.set(next.horizon);
      if (next.sunColor) target.sunColor.set(next.sunColor);
      if (next.fog) target.fog.set(next.fog);
      if (typeof next.night === 'number') target.night = next.night;
      if (next.sunDir) target.sunDir.copy(next.sunDir).normalize();
      if (instant) applyEnv(1, true);
    },
    update(dt, camera) {
      t += dt;
      water.material.uniforms.uTime.value = t;
      applyEnv(dt);
      sky.position.copy(camera.position);
      // 云飘
      for (const c of clouds.userData.clouds) {
        c.sprite.position.x += c.speed * dt;
        if (c.sprite.position.x > c.startX + 900) c.sprite.position.x = c.startX - 900;
      }
      // 火车运行
      const { curve, train } = rail.userData;
      if (curve) {
        const speed = 0.012;
        const u = (t * speed) % 1.4;
        const uu = u > 1 ? 2 - u : u; // 往返
        const p = curve.getPointAt(clamp(uu, 0.001, 0.999));
        const tan = curve.getTangentAt(clamp(uu, 0.001, 0.999));
        train.position.set(p.x, p.y + 0.4, p.z);
        train.rotation.y = Math.atan2(-tan.z, tan.x) + (u > 1 ? Math.PI : 0);
      }
    },
  };
}
