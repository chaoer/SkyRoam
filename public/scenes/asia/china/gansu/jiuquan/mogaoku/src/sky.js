// 星空：夜空、银河、星点、北斗七星与三台、连线与题字
import * as THREE from 'three';
import { canvas, mulberry32, smoothstep, rand, TAU } from './util.js';

const R_SKY = 860;
const R_STARS = 760;

// 真实赤经（时）、赤纬（度）、视星等
const DIPPER = [
  { name: '天枢', ra: 11.06213, dec: 61.7508, mag: 1.79 },
  { name: '天璇', ra: 11.03068, dec: 56.3824, mag: 2.37 },
  { name: '天玑', ra: 11.89717, dec: 53.6947, mag: 2.44 },
  { name: '天权', ra: 12.25708, dec: 57.0326, mag: 3.31 },
  { name: '玉衡', ra: 12.90047, dec: 55.9598, mag: 1.77 },
  { name: '开阳', ra: 13.39876, dec: 54.9254, mag: 2.23 },
  { name: '摇光', ra: 13.79234, dec: 49.3133, mag: 1.86 }
];
// 三台：大熊座 ι κ λ μ ν ξ 六星，两两成台
const SANTAI = [
  { name: '上台一', ra: 8.9868, dec: 48.0417, mag: 3.14 },
  { name: '上台二', ra: 9.0604, dec: 47.1565, mag: 3.60 },
  { name: '中台一', ra: 10.28498, dec: 42.9144, mag: 3.45 },
  { name: '中台二', ra: 10.37215, dec: 41.4995, mag: 3.05 },
  { name: '下台一', ra: 11.30799, dec: 33.0943, mag: 3.48 },
  { name: '下台二', ra: 11.30285, dec: 31.5292, mag: 4.41 }
];

function eqVec(raH, decDeg) {
  const ra = raH / 24 * TAU;
  const dec = decDeg / 180 * Math.PI;
  return new THREE.Vector3(Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec));
}

function makeStarSprite() {
  const S = 128;
  const c = canvas(S, S);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,252,238,1)');
  g.addColorStop(.12, 'rgba(255,240,205,.95)');
  g.addColorStop(.32, 'rgba(255,210,150,.35)');
  g.addColorStop(1, 'rgba(255,180,100,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  // 十字星芒
  x.globalCompositeOperation = 'lighter';
  x.strokeStyle = 'rgba(255,238,205,.55)';
  x.lineWidth = 2;
  x.beginPath(); x.moveTo(64, 12); x.lineTo(64, 116); x.stroke();
  x.beginPath(); x.moveTo(12, 64); x.lineTo(116, 64); x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeLabelTexture(text, color, size = 150, seal = false) {
  const W = 320, H = 640;
  const c = canvas(W, H);
  const x = c.getContext('2d');
  x.clearRect(0, 0, W, H);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = color;
  x.font = `${size}px "AR PL UKai CN","KaiTi","STKaiti","Noto Serif CJK SC",serif`;
  x.shadowColor = color;
  x.shadowBlur = 18;
  const chars = [...text];
  chars.forEach((ch, i) => {
    x.fillText(ch, W / 2, H * .18 + i * size * 1.22);
  });
  if (seal) {
    x.shadowBlur = 0;
    x.fillStyle = 'rgba(170,50,35,.9)';
    x.fillRect(W / 2 - 34, H * .78, 68, 68);
    x.fillStyle = 'rgba(240,225,195,.92)';
    x.font = `34px "AR PL UKai CN","KaiTi",serif`;
    x.fillText('星', W / 2, H * .78 + 24);
    x.fillText('河', W / 2, H * .78 + 56);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSealTexture(text) {
  const W = 256, H = 300;
  const c = canvas(W, H);
  const x = c.getContext('2d');
  x.clearRect(0, 0, W, H);
  // 朱印底
  x.fillStyle = 'rgba(156,44,30,.92)';
  x.fillRect(46, 34, 164, 164);
  x.strokeStyle = 'rgba(244,224,192,.5)';
  x.lineWidth = 4;
  x.strokeRect(54, 42, 148, 148);
  // 印文
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = 'rgba(248,236,214,.96)';
  x.font = '58px "AR PL UKai CN","KaiTi","STKaiti","Noto Serif CJK SC",serif';
  const chars = [...text];
  chars.forEach((ch, i) => {
    x.fillText(ch, W / 2, 84 + i * 68);
  });
  // 印泥剥蚀
  const r = mulberry32(77);
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 40; i++) {
    x.fillStyle = `rgba(0,0,0,${.08 + r() * .3})`;
    x.beginPath();
    x.arc(46 + r() * 164, 34 + r() * 164, .6 + r() * 2.6, 0, TAU);
    x.fill();
  }
  x.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSkyDome() {
  const geo = new THREE.SphereGeometry(R_SKY, 48, 32);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x050810) },
      uHorizon: { value: new THREE.Color(0x171114) },
      uWarm: { value: new THREE.Color(0x8a4a2e) },
      uMilky: { value: new THREE.Color(0x7f92b5) },
      uBandN: { value: new THREE.Vector3(.42, .52, .74).normalize() },
      uMoonDir: { value: new THREE.Vector3(.05, .30, -.952).normalize() },
      uMoon: { value: 1 },
      uTime: { value: 0 }
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uZenith, uHorizon, uWarm, uMilky, uBandN, uMoonDir;
      uniform float uTime, uMoon;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float vnoise(vec2 p){
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),
                   mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x), f.y);
      }
      float fbm(vec2 p){
        float v=0.0, a=0.5;
        for(int i=0;i<5;i++){ v+=a*vnoise(p); p*=2.03; a*=0.5; }
        return v;
      }
      void main(){
        vec3 d = normalize(vDir);
        float y = d.y;
        vec3 col = mix(uHorizon, uZenith, pow(smoothstep(-0.02, 0.62, y), 0.75));
        // 西边（-z）落日余晖
        vec2 hd = normalize(d.xz + vec2(1e-5));
        float west = max(0.0, dot(hd, vec2(0.0, -1.0)));
        float hz = exp(-max(y, 0.0) * 7.5);
        col += uWarm * west * hz * 0.17;
        col += uWarm * 0.045 * hz;
        // 银河带
        float band = exp(-pow(dot(d, uBandN) / 0.19, 2.0));
        float n = fbm(d.xz * 6.5 + d.y * 2.2);
        float n2 = fbm(d.xz * 20.0 - d.y * 6.0);
        col += uMilky * band * (0.09 + 0.23 * n + 0.08 * n2);
        // 月亮：月盘 + 光晕 + 地平暖环
        float md = dot(d, uMoonDir);
        float disc = smoothstep(0.99972, 0.99992, md);
        float glow = pow(max(md, 0.0), 420.0) * 0.24 + pow(max(md, 0.0), 24.0) * 0.05;
        vec3 moonCol = vec3(1.0, 0.955, 0.86) * disc * 1.25 + vec3(0.6, 0.68, 0.84) * glow;
        col += moonCol * uMoon;
        // 极暗的地平线以下
        col *= smoothstep(-0.12, 0.01, y) * 0.85 + 0.15;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const dome = new THREE.Mesh(geo, mat);
  dome.renderOrder = -10;
  return { dome, mat };
}

function makeStars() {
  const group = new THREE.Group();
  const N = 6500;
  const r = mulberry32(4242);
  const pos = [], size = [], phase = [], color = [];
  const bandN = new THREE.Vector3(.42, .52, .74).normalize();
  const b1 = new THREE.Vector3(1, 0, 0).cross(bandN).normalize();
  const b2 = bandN.clone().cross(b1).normalize();
  for (let i = 0; i < N; i++) {
    let d;
    if (i < 2100) {
      // 银河带内
      const a = r() * TAU;
      const off = (r() + r() + r() - 1.5) * .16;
      d = b1.clone().multiplyScalar(Math.cos(a)).add(b2.clone().multiplyScalar(Math.sin(a))).add(bandN.clone().multiplyScalar(off));
      d.normalize();
    } else {
      const y = 1 - r() * 1.15;
      const phi = r() * TAU;
      const rr = Math.sqrt(Math.max(0, 1 - y * y));
      d = new THREE.Vector3(Math.cos(phi) * rr, y, Math.sin(phi) * rr);
    }
    d.multiplyScalar(R_STARS);
    pos.push(d.x, d.y, d.z);
    const bright = Math.pow(r(), 2.4);
    size.push(1.15 + bright * 4.6);
    phase.push(r() * TAU);
    const warm = r();
    color.push(0.75 + warm * .25, 0.78 + warm * .18, 0.85 + (1 - warm) * .15);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(color, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPR: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aSize; attribute float aPhase; attribute vec3 aColor;
      varying vec3 vC; varying float vTw; uniform float uTime; uniform float uPR;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPR * (400.0 / max(1.0, -mv.z));
        vC = aColor;
        vTw = 0.72 + 0.28 * sin(uTime * (0.8 + fract(aPhase)*1.1) + aPhase*3.0);
      }`,
    fragmentShader: `
      varying vec3 vC; varying float vTw;
      void main(){
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p) * 2.0;
        if (d > 1.0) discard;
        float a = pow(1.0 - d, 2.4);
        gl_FragColor = vec4(vC * vTw, a);
      }`
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  group.add(points);
  return { group, mat };
}

export function buildSky() {
  const group = new THREE.Group();
  group.position.set(0, 20, -9);

  const { dome, mat: domeMat } = makeSkyDome();
  group.add(dome);
  const stars = makeStars();
  group.add(stars.group);

  // 赤经赤纬 → 旋转到画面方向
  const dipperEq = DIPPER.map(s => eqVec(s.ra, s.dec));
  const centerEq = dipperEq.reduce((a, v) => a.add(v), new THREE.Vector3()).normalize();
  const targetDir = new THREE.Vector3(-0.06, 0.84, -0.54).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(centerEq, targetDir);
  // 画面里的大熊座姿态
  const roll = new THREE.Quaternion().setFromAxisAngle(targetDir, -0.62);
  q.premultiply(roll);

  const worldOf = (eq) => eq.clone().applyQuaternion(q).multiplyScalar(R_STARS);

  const starTex = makeStarSprite();
  const constellationStars = [];
  const allStars = [...DIPPER.map((s, i) => ({ ...s, idx: i })), ...SANTAI.map((s, i) => ({ ...s, idx: 10 + i }))];
  const starWorld = {};
  for (const s of allStars) {
    const eq = eqVec(s.ra, s.dec);
    const w = worldOf(eq);
    starWorld[s.name] = w;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: starTex, transparent: true, depthWrite: false, fog: false,
      blending: THREE.AdditiveBlending, opacity: 0
    }));
    spr.position.copy(w);
    const sc = 5.2 + (4.5 - Math.min(4.4, s.mag)) * 2.6;
    spr.scale.set(sc, sc, 1);
    group.add(spr);
    constellationStars.push({ ...s, sprite: spr, world: w });
  }

  // 北斗的斗魁四星（飞天落点）
  const bowlNames = ['天枢', '天璇', '天玑', '天权'];
  const bowlWorld = bowlNames.map(n => starWorld[n].clone().add(group.position));
  const bowlSprites = bowlNames.map(n => constellationStars.find(s => s.name === n).sprite);

  // 连线：一段段
  const dashVerts = [];
  const addDashed = (a, b, dash = 4.2, gap = 2.8) => {
    const pa = starWorld[a], pb = starWorld[b];
    const len = pa.distanceTo(pb);
    const n = Math.max(1, Math.floor(len / (dash + gap)));
    for (let i = 0; i < n; i++) {
      const t0 = i * (dash + gap) / len;
      const t1 = Math.min(1, (i * (dash + gap) + dash) / len);
      const p0 = pa.clone().lerp(pb, t0);
      const p1 = pa.clone().lerp(pb, t1);
      dashVerts.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
    }
  };
  // 斗魁
  addDashed('天枢', '天璇'); addDashed('天璇', '天玑'); addDashed('天玑', '天权'); addDashed('天权', '天枢');
  // 斗柄
  addDashed('天权', '玉衡'); addDashed('玉衡', '开阳'); addDashed('开阳', '摇光');
  // 三台：三对
  addDashed('上台一', '上台二'); addDashed('中台一', '中台二'); addDashed('下台一', '下台二');
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(dashVerts, 3));
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xf0cf97, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending
  });
  const lineCount = dashVerts.length / 3;
  lineGeo.setDrawRange(0, 0);
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  lines.frustumCulled = false;
  group.add(lines);

  // 北斗题字（朱印）
  const labelTex = makeSealTexture('北斗');
  const label = new THREE.Sprite(new THREE.SpriteMaterial({
    map: labelTex, transparent: true, depthWrite: false, fog: false, opacity: 0
  }));
  const labelWorld = starWorld['天枢'].clone().add(new THREE.Vector3(-98, 64, 0));
  label.position.copy(labelWorld);
  label.scale.set(42, 49, 1);
  group.add(label);

  const santaiTex = makeLabelTexture('三台', 'rgba(226,198,151,.85)', 96, false);
  const santaiLabel = new THREE.Sprite(new THREE.SpriteMaterial({
    map: santaiTex, transparent: true, depthWrite: false, fog: false, opacity: .0
  }));
  const stCenter = starWorld['中台一'].clone().add(new THREE.Vector3(-42, -62, 0));
  santaiLabel.position.copy(stCenter);
  santaiLabel.scale.set(38, 76, 1);
  group.add(santaiLabel);

  function update(t) {
    domeMat.uniforms.uTime.value = t;
    domeMat.uniforms.uMoon.value = 1 - smoothstep(45.5, 50.0, t) * .85;
    stars.mat.uniforms.uTime.value = t;
    const lineProg = smoothstep(52.2, 57.2, t);
    lineGeo.setDrawRange(0, Math.floor(lineCount * lineProg));
    lineMat.opacity = lineProg * .95;
    const labelOn = smoothstep(54.2, 57.5, t);
    label.material.opacity = labelOn;
    santaiLabel.material.opacity = smoothstep(54.6, 57.6, t) * .75;
    // 星点逐渐显现；斗魁四星等飞天落位
    constellationStars.forEach(s => {
      const isBowl = bowlNames.includes(s.name);
      let o;
      if (isBowl) o = smoothstep(54.2, 56.2, t);
      else o = smoothstep(50.5, 55.0, t) * .9;
      s.sprite.material.opacity = o;
    });
  }

  return {
    group, update, bowlWorld,
    dipperCenterWorld: targetDir.clone().multiplyScalar(R_STARS).add(group.position),
    dipperViewDir: targetDir.clone(),
    starWorld: Object.fromEntries(Object.entries(starWorld).map(([k, v]) => [k, v.clone().add(group.position)])),
    bowlSprites
  };
}
