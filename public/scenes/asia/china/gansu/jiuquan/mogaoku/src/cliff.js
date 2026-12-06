// 崖面、九层楼、鸣沙山
import * as THREE from 'three';
import { mulberry32, smoothstep, TAU } from './util.js';

const noise2 = (x, y) =>
  Math.sin(x * .7 + y * 1.3) * .5 +
  Math.sin(x * 1.9 - y * .8 + 1.7) * .28 +
  Math.sin(x * 4.3 + y * 2.7 + 4.1) * .12;

function cliffDisplacement(x, y) {
  const doorFlat = smoothstep(2.3, 9, Math.abs(x)) * smoothstep(3.5, 10, y);
  return (noise2(x * .08, y * .09) * 2.1 + noise2(x * .31, y * .27) * .45 +
    noise2(x * .015, y * .05) * 1.2) * doorFlat;
}

function makeCliff(T) {
  const geo = new THREE.PlaneGeometry(200, 46, 220, 56);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i) + 23;
    pos.setZ(i, cliffDisplacement(x, y));
    // 崖顶不规则
    if (pos.getY(i) > 22.3) {
      const ny = 23 + 23 + Math.abs(noise2(x * .07, 3.2)) * 1.9;
      pos.setY(i, Math.min(ny, 23 + 22.8));
    }
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    map: T.cliff.map, bumpMap: T.cliff.bump, bumpScale: 2.2,
    emissive: new THREE.Color(0x0b0805), emissiveIntensity: 1,
    roughness: 1, metalness: 0,
    alphaTest: .5, transparent: false, side: THREE.FrontSide
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGlow = { value: T.cliff.glow };
    shader.uniforms.uProgress = { value: 0 };
    shader.fragmentShader = 'uniform sampler2D uGlow; uniform float uProgress;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {
        vec4 gm = texture2D(uGlow, vMapUv);
        float lit = smoothstep(gm.g - 0.015, gm.g + 0.025, uProgress);
        float flick = 0.82 + 0.18 * sin(uProgress * 95.0 + gm.g * 47.0);
        float pulse = 0.7 + 0.3 * smoothstep(0.0, 0.06, abs(uProgress - gm.g));
        totalEmissiveRadiance += vec3(1.0, 0.58, 0.22) * gm.r * lit * flick * 1.15;
      }`);
    mat.userData.shader = shader;
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 23, 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, mat, cliffDisplacement };
}

// 中国式起翘歇山/庑殿顶（近似）：檐口中部下凹，四角起翘
function makeHipRoof(hw, hd, h, lift) {
  const rx = Math.max(0, hw - hd);
  const positions = [];
  const push = (x, y, z) => positions.push(x, y, z);
  const eaveY = (x, z) => {
    const e = Math.max(Math.abs(x) / hw, Math.abs(z) / hd);
    return lift * Math.pow(e, 2.6);
  };
  const addQuad = (a, b, c, d) => {
    push(...a); push(...b); push(...c);
    push(...a); push(...c); push(...d);
  };
  // 前后两坡
  for (const sz of [-1, 1]) {
    const N = 10;
    for (let i = 0; i < N; i++) {
      const x0 = -hw + 2 * hw * i / N, x1 = -hw + 2 * hw * (i + 1) / N;
      const e0 = [x0, eaveY(x0, sz * hd), sz * hd];
      const e1 = [x1, eaveY(x1, sz * hd), sz * hd];
      const mx0 = THREE.MathUtils.lerp(x0, THREE.MathUtils.clamp(x0, -rx, rx), .58);
      const mx1 = THREE.MathUtils.lerp(x1, THREE.MathUtils.clamp(x1, -rx, rx), .58);
      const m0 = [mx0, lift * .12 + h * .58, sz * hd * .42];
      const m1 = [mx1, lift * .12 + h * .58, sz * hd * .42];
      const r0 = [THREE.MathUtils.clamp(x0, -rx, rx), h, 0];
      const r1 = [THREE.MathUtils.clamp(x1, -rx, rx), h, 0];
      addQuad(e0, e1, m1, m0);
      addQuad(m0, m1, r1, r0);
    }
  }
  // 两端三角坡
  for (const sx of [-1, 1]) {
    const N = 6;
    for (let i = 0; i < N; i++) {
      const z0 = -hd + 2 * hd * i / N, z1 = -hd + 2 * hd * (i + 1) / N;
      const e0 = [sx * hw, eaveY(sx * hw, z0), z0];
      const e1 = [sx * hw, eaveY(sx * hw, z1), z1];
      const m0 = [sx * (hw - (hw - rx) * .55), h * .55, z0 * .45];
      const m1 = [sx * (hw - (hw - rx) * .55), h * .55, z1 * .45];
      const r = [sx * rx, h, 0];
      addQuad(e0, e1, m1, m0);
      push(...m0); push(...m1); push(...r);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}


function makeMouthMask() {
  const W = 128, H = 160;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.clearRect(0, 0, W, H);
  const archH = W * .5;
  const g = x.createRadialGradient(W / 2, H * .55, 2, W / 2, H * .55, H * .62);
  g.addColorStop(0, 'rgba(255,246,220,1)');
  g.addColorStop(.28, 'rgba(255,206,130,.9)');
  g.addColorStop(.62, 'rgba(240,140,60,.55)');
  g.addColorStop(1, 'rgba(120,40,10,0)');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(2, H - 2);
  x.lineTo(2, archH);
  x.arc(W / 2, archH, W / 2 - 2, Math.PI, TAU);
  x.lineTo(W - 2, H - 2);
  x.closePath();
  x.fill();
  // 中心灯焰
  const g2 = x.createRadialGradient(W / 2, H * .55, 0, W / 2, H * .55, H * .25);
  g2.addColorStop(0, 'rgba(255,250,230,.95)');
  g2.addColorStop(1, 'rgba(255,190,100,0)');
  x.fillStyle = g2;
  x.beginPath(); x.arc(W / 2, H * .55, H * .25, 0, TAU); x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeMouthLights(mouths, zfn) {
  const pos = [], uv = [], ord = [], idx = [];
  let v = 0;
  for (const m of mouths) {
    const w = m.w * 1.12, h = m.h * 1.02;
    const cx = m.x, cy = m.y + m.h / 2;
    const z = zfn(cx, cy) + .22;
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
    pos.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (let k = 0; k < 4; k++) ord.push(m.order);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    v += 4;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aOrder', new THREE.Float32BufferAttribute(ord, 1));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: {
      uMask: { value: makeMouthMask() },
      uProgress: { value: 0 },
      uGain: { value: .5 }
    },
    vertexShader: `
      attribute float aOrder; varying vec2 vUv; varying float vOrder;
      void main(){ vUv=uv; vOrder=aOrder; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      varying vec2 vUv; varying float vOrder; uniform sampler2D uMask; uniform float uProgress; uniform float uGain;
      void main(){
        vec4 m = texture2D(uMask, vUv);
        float lit = smoothstep(vOrder - .012, vOrder + .045, uProgress);
        float flick = .86 + .14 * sin(uProgress * 90.0 + vOrder * 33.0);
        float a = m.a * lit * flick * uGain;
        vec3 col = vec3(1.0, .43, .13) * 1.35;
        gl_FragColor = vec4(col, a);
      }`
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return { mesh, mat };
}

function makeNineStory() {
  const g = new THREE.Group();
  g.position.set(22, 0, 2.2);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x5a3023, roughness: .94 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x232d28, roughness: .82, metalness: .06 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x9a5237, roughness: .85 });
  const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, .64, .26), toneMapped: false });
  const winMat2 = new THREE.MeshBasicMaterial({ color: new THREE.Color(.72, .34, .13), toneMapped: false });

  // 基座
  const base = new THREE.Mesh(new THREE.BoxGeometry(11, 2, 7.4), new THREE.MeshStandardMaterial({ color: 0x4a3427, roughness: 1 }));
  base.position.y = 1; base.castShadow = true; base.receiveShadow = true;
  g.add(base);
  const hw0 = 6.2, hd0 = 3.4;
  let y = 2;
  const tiers = [];
  for (let i = 0; i < 9; i++) {
    const shrink = 1 - i * .035;
    const hw = hw0 * shrink, hd = hd0 * shrink;
    const bodyH = 2.35;
    // 层身
    const body = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, bodyH, hd * 2), bodyMat);
    body.position.y = y + bodyH / 2;
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);
    // 檐下横枋
    const beam = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + .35, .22, hd * 2 + .35), trimMat);
    beam.position.y = y + bodyH + .06;
    beam.castShadow = true;
    g.add(beam);
    // 窗
    const nWin = 2;
    for (let k = 0; k < nWin; k++) {
      const wx = (k - (nWin - 1) / 2) * hw * .5;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(.58, 1.02), (i + k) % 3 === 0 ? winMat2 : winMat);
      win.position.set(wx, y + bodyH * .55, hd + .011);
      g.add(win);
      const back = win.clone();
      back.position.z = -hd - .011;
      back.rotation.y = Math.PI;
      g.add(back);
    }
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 1; k++) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(.5, .92), winMat2);
        win.position.set(sx * (hw + .011), y + bodyH * .55, 0);
        win.rotation.y = sx * Math.PI / 2;
        g.add(win);
      }
    }
    // 屋檐
    const roofH = 1.38;
    const roof = new THREE.Mesh(makeHipRoof(hw + 1.35, hd + 1.15, roofH, .92), roofMat);
    roof.position.y = y + bodyH + .12;
    roof.castShadow = true;
    g.add(roof);
    // 檐口红边
    const fascia = new THREE.Mesh(new THREE.BoxGeometry((hw + 1.35) * 2, .14, (hd + 1.15) * 2), trimMat);
    fascia.position.y = y + bodyH + .14;
    g.add(fascia);
    // 前檐柱
    for (const sx of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(.2, bodyH, .2), trimMat);
      col.position.set(sx * (hw - .35), y + bodyH / 2, hd + .08);
      col.castShadow = true;
      g.add(col);
    }
    tiers.push({ y, hw, hd });
    y += bodyH + roofH + .3;
  }
  // 顶部塔刹
  const topY = y + .1;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(.55, 1.8, 8), roofMat);
  cap.position.y = topY + .9;
  g.add(cap);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2.4, 6), trimMat);
  spire.position.y = topY + 2.6;
  g.add(spire);
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.22 - i * .04, .035, 6, 16), trimMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = topY + 1.9 + i * .3;
    g.add(ring);
  }
  // 楼前暖光（夜色里透出的灯）
  const light = new THREE.PointLight(0xffa860, 8, 22, 2);
  light.position.set(0, 4.2, 7.5);
  g.add(light);
  g.userData.light = light;
  return g;
}

function makeSoftGlow() {
  const S = 128;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,232,190,.95)');
  g.addColorStop(.32, 'rgba(255,178,96,.42)');
  g.addColorStop(1, 'rgba(255,140,60,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeHazeTexture() {
  const W = 512, H = 128;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.clearRect(0, 0, W, H);
  const r = mulberry32(97);
  for (let i = 0; i < 34; i++) {
    const cx = 40 + r() * (W - 80), cy = H * (.35 + r() * .4), rad = 30 + r() * 90;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, `rgba(196,214,236,${.05 + r() * .09})`);
    g.addColorStop(1, 'rgba(196,214,236,0)');
    x.fillStyle = g;
    x.beginPath(); x.ellipse(cx, cy, rad, rad * .42, 0, 0, TAU); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeDunes(T) {
  const g = new THREE.Group();
  // 地面
  const groundGeo = new THREE.PlaneGeometry(700, 700, 1, 1);
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({
    map: T.sand, color: 0xa08060, roughness: 1
  }));
  T.sand.repeat.set(80, 80);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -.03, 20);
  ground.receiveShadow = true;
  g.add(ground);

  const ridgeDefs = [
    { z: -60, depth: 80, h: 58, w: 520, seed: 3 },
    { z: -120, depth: 110, h: 84, w: 600, seed: 7 },
    { z: -210, depth: 160, h: 112, w: 700, seed: 11 },
    { z: -340, depth: 230, h: 148, w: 800, seed: 19 },
    { z: -520, depth: 320, h: 190, w: 900, seed: 23 }
  ];
  for (const d of ridgeDefs) {
    const NX = 120, NZ = 34;
    const geo = new THREE.PlaneGeometry(d.w, d.depth, NX, NZ);
    const pos = geo.attributes.position;
    const r = mulberry32(d.seed);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), zLocal = pos.getY(i);
      const t = Math.abs(zLocal) / (d.depth / 2); // 0 脊 1 脚
      const crest = Math.pow(Math.max(0, 1 - t), 1.12) * d.h;
      const along = .82 + .18 * (Math.sin(x * .013 + d.seed) * .5 + Math.sin(x * .031 + 2.1) * .5);
      const ripple = (Math.sin(x * .22 + zLocal * .12) * .6 + Math.sin(x * .53 - zLocal * .2) * .35) * (1 - t) * 1.2;
      pos.setZ(i, crest * along + ripple);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(.07, .5, .045 + (d.seed % 3) * .004),
      roughness: 1, metalness: 0, flatShading: false
    }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, 0, d.z);
    m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

function sceneLightParent(group, light) {
  group.add(light);
  if (light.target) group.add(light.target);
}

export function buildCliff(T) {
  const group = new THREE.Group();
  const { mesh, mat, cliffDisplacement } = makeCliff(T);
  group.add(mesh);
  const mouth = makeMouthLights(T.cliff.mouths, cliffDisplacement);
  group.add(mouth.mesh);

  // 崖面门洞石框与台阶
  const stone = new THREE.MeshStandardMaterial({ color: 0x4e3b2c, roughness: .97 });
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.6, .38, .5), stone);
  lintel.position.set(0, 2.9, .2);
  lintel.castShadow = true;
  group.add(lintel);
  for (const sgn of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(.3, 2.85, .45), stone);
    jamb.position.set(sgn * 1.02, 1.43, .18);
    jamb.castShadow = true;
    group.add(jamb);
  }
  // 门前平台
  const platform = new THREE.Mesh(new THREE.BoxGeometry(5.2, .18, 2.4), stone);
  platform.position.set(0, .09, 1.1);
  platform.receiveShadow = true;
  group.add(platform);
  // 门侧小灯
  const doorLight = new THREE.PointLight(0xffa05a, 2.2, 7.5, 2);
  doorLight.position.set(0, 2.25, 1.5);
  group.add(doorLight);
  const lampGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, .95, .4), toneMapped: false });
  const glowTex = makeSoftGlow();
  for (const sgn of [-1, 1]) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(.34, .06, .18), stone);
    bracket.position.set(sgn * 1.32, 2.16, .34);
    group.add(bracket);
    const core = new THREE.Mesh(new THREE.SphereGeometry(.065, 10, 8), lampGlow);
    core.position.set(sgn * 1.32, 2.0, .36);
    group.add(core);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      opacity: .34, color: 0xffc07a, fog: false
    }));
    halo.position.set(sgn * 1.32, 2.0, .4);
    halo.scale.set(.62, .62, 1);
    group.add(halo);
  }
  // 崖脚碎石
  const r = mulberry32(71);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5d4431, roughness: 1 });
  for (let i = 0; i < 34; i++) {
    const s = .1 + r() * .28;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
    rock.position.set((r() - .5) * 180, s * .4, .4 + r() * 1.5);
    rock.scale.y = .5 + r() * .5;
    rock.rotation.set(r() * TAU, r() * TAU, r() * TAU);
    rock.castShadow = true; rock.receiveShadow = true;
    group.add(rock);
  }

  const nine = makeNineStory();
  group.add(nine);
  const dunes = makeDunes(T);
  group.add(dunes);

  // 沙丘的冷月光与西侧暖边（只照 layer 0 的沙地）
  const duneFill = new THREE.DirectionalLight(0x9db3d2, 3.1);
  duneFill.position.set(30, 74, 120);
  duneFill.target.position.set(0, 0, 10);
  duneFill.layers.set(0);
  sceneLightParent(group, duneFill);
  const duneRim = new THREE.DirectionalLight(0x8a5a3a, .55);
  duneRim.position.set(-90, 26, -140);
  duneRim.target.position.set(0, 0, 20);
  duneRim.layers.set(0);
  sceneLightParent(group, duneRim);

  // 崖前夜雾：把崖脚与沙地缝在一起
  const hazeTex = makeHazeTexture();
  const hazes = [];
  const hazeDefs = [
    [4.5, 1.7, 190, 9, .10],
    [13, 1.1, 230, 13, .085],
    [24, 2.3, 290, 18, .06],
    [38, 1.4, 340, 22, .04]
  ];
  hazeDefs.forEach(([z, y, w, h, op], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({
      map: hazeTex, transparent: true, opacity: op, depthWrite: false,
      blending: THREE.AdditiveBlending, color: 0x7d93b0, fog: false
    }));
    m.position.set(0, y, z);
    m.renderOrder = 1;
    group.add(m);
    hazes.push({ m, base: op, phase: i * 1.9, z });
  });

  // 仅照外景的冷月光与西侧余晖（用 layer 1，避免提亮窟内）
  const fillA = new THREE.DirectionalLight(0x7188ab, 1.8);
  fillA.position.set(20, 42, 55);
  fillA.target.position.set(0, 18, 0);
  fillA.layers.set(1);
  sceneLightParent(group, fillA);
  const fillB = new THREE.DirectionalLight(0x9a5a34, .32);
  fillB.position.set(-60, 20, -80);
  fillB.target.position.set(0, 25, 0);
  fillB.layers.set(1);
  sceneLightParent(group, fillB);
  group.traverse(o => { if (o.isMesh) o.layers.enable(1); });
  dunes.traverse(o => { if (o.isMesh) o.layers.set(0); });

  // 月光下崖面微弱轮廓补光
  const rim = new THREE.PointLight(0x6f88b0, 6, 40, 2);
  rim.position.set(6, 10, 14);
  group.add(rim);

  let shaderRef = null;
  function update(t) {
    if (!shaderRef) shaderRef = mat.userData.shader;
    const prog = smoothstep(8.6, 19.2, t);
    if (shaderRef) shaderRef.uniforms.uProgress.value = prog;
    mouth.mat.uniforms.uProgress.value = prog;
    nine.userData.light.intensity = .9 + 7.0 * smoothstep(9.5, 16.0, t);
    dunes.visible = t < 50.6;
    const hazeFade = 1 - smoothstep(14.5, 19.5, t);
    hazes.forEach(h => {
      h.m.visible = t < 50.6 && hazeFade > .01;
      h.m.position.x = Math.sin(t * .032 + h.phase) * 7;
      h.m.material.opacity = h.base * hazeFade * (0.72 + 0.28 * Math.sin(t * .09 + h.phase));
    });
  }
  update(0);
  return { group, update, cliffMat: mat, nine };
}
