/* ============================================================
   主程序：渲染器 / 天空 / 相机 / 交互 / 动效
   ============================================================ */
(function () {
  const HW = window.HW;
  const L = HW.layout;
  const $ = (s) => document.querySelector(s);

  // ---------- 基础 ----------
  const app = document.getElementById('app');
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false, preserveDrawingBuffer: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  app.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfd9dd, 650, 2100);

  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.5, 6000);
  const CAMPUS_CENTER = new THREE.Vector3(L.pWorld(2700, 2600)[0], 0, L.pWorld(2700, 2600)[1]);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tex = HW.makeTextures(Math.min(8, maxAniso));

  /* ---------- 天空 ---------- */
  const skyUniforms = {
    topColor: { value: new THREE.Color(0x5b8db8) },
    horizonColor: { value: new THREE.Color(0xdfe7e4) },
    groundColor: { value: new THREE.Color(0x8c9683) },
    sunColor: { value: new THREE.Color(0xfff0d0) },
    sunDir: { value: new THREE.Vector3(0.4, 0.6, 0.5).normalize() },
    sunAmt: { value: 1.0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vDir;
      void main(){
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 topColor, horizonColor, groundColor, sunColor, sunDir;
      uniform float sunAmt;
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -1.0, 1.0);
        vec3 col = mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.52));
        col = mix(col, groundColor, smoothstep(0.0, -0.25, h));
        float sd = max(dot(d, normalize(sunDir)), 0.0);
        col += sunColor * (pow(sd, 900.0) * 3.2 + pow(sd, 24.0) * 0.22) * sunAmt;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3200, 40, 24), skyMat);
  scene.add(sky);

  // 云层
  const cloudMat = new THREE.MeshBasicMaterial({
    map: tex.cloud, transparent: true, opacity: 0.45, depthWrite: false,
    fog: false, color: 0xffffff,
  });
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200), cloudMat);
  clouds.rotation.x = -Math.PI / 2;
  clouds.position.y = 520;
  scene.add(clouds);

  /* ---------- 光照 ---------- */
  const hemi = new THREE.HemisphereLight(0xbcd4e6, 0x606b52, 0.55);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2dd, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -520; sun.shadow.camera.right = 520;
  sun.shadow.camera.top = 520; sun.shadow.camera.bottom = -520;
  sun.shadow.camera.near = 50; sun.shadow.camera.far = 2200;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.65;
  sun.target.position.copy(CAMPUS_CENTER);
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xcfe0f0, 0.22);
  fill.position.set(-300, 260, -500);
  scene.add(fill);

  /* ---------- 环境反射 ---------- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  function makeEnvTexture(preset) {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 512;
    const g = cv.getContext('2d');
    // 上半天空渐变
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, preset.envTop);
    grd.addColorStop(0.75, preset.envHorizon);
    grd.addColorStop(1, preset.envHorizon);
    g.fillStyle = grd; g.fillRect(0, 0, 1024, 256);
    // 地面
    const grd2 = g.createLinearGradient(0, 256, 0, 512);
    grd2.addColorStop(0, preset.envGround);
    grd2.addColorStop(1, '#2c2c26');
    g.fillStyle = grd2; g.fillRect(0, 256, 1024, 256);
    // 太阳
    const sx = 300, sy = 150;
    const glow = g.createRadialGradient(sx, sy, 0, sx, sy, 140);
    glow.addColorStop(0, preset.sunEnv);
    glow.addColorStop(0.15, preset.sunEnv);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = glow; g.fillRect(0, 0, 1024, 512);
    const t = new THREE.CanvasTexture(cv);
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.encoding = THREE.sRGBEncoding;
    return pmrem.fromEquirectangular(t).texture;
  }

  /* ---------- 时段预设 ---------- */
  const PRESETS = {
    day: {
      name: '午后',
      sunAz: 232, sunEl: 46, sunColor: 0xfff1dc, sunInt: 2.35,
      hemiSky: 0xbcd4e6, hemiGround: 0x5d6349, hemiInt: 0.48,
      fog: 0xc4d3da, fogNear: 800, fogFar: 2600,
      top: 0x5b8db8, horizon: 0xdfe7e4, ground: 0x96a08c,
      envTop: '#6f9dc5', envHorizon: '#e4e9e4', envGround: '#6f7a64', sunEnv: 'rgba(255,246,222,1)',
      emissive: 0, exposure: 1.02, glow: 0, cloud: 0.42, sunAmt: 1.0,
    },
    dusk: {
      name: '黄昏',
      sunAz: 262, sunEl: 8, sunColor: 0xffa662, sunInt: 2.1,
      hemiSky: 0x8e9ab5, hemiGround: 0x4d4638, hemiInt: 0.42,
      fog: 0xd7ac8f, fogNear: 700, fogFar: 2400,
      top: 0x3f5d83, horizon: 0xf1b483, ground: 0x6c5f4f,
      envTop: '#42597a', envHorizon: '#f0b184', envGround: '#4a4238', sunEnv: 'rgba(255,190,120,1)',
      emissive: 0.5, exposure: 1.08, glow: 0.35, cloud: 0.5, sunAmt: 1.35,
    },
    night: {
      name: '夜景',
      sunAz: 118, sunEl: 42, sunColor: 0x9fb8d8, sunInt: 0.42,
      hemiSky: 0x2b3a52, hemiGround: 0x1a1d22, hemiInt: 0.28,
      fog: 0x0d151f, fogNear: 600, fogFar: 2200,
      top: 0x060c16, horizon: 0x1b2a3b, ground: 0x0d1115,
      envTop: '#0a1220', envHorizon: '#22303f', envGround: '#101418', sunEnv: 'rgba(170,195,230,1)',
      emissive: 1.5, exposure: 1.15, glow: 0.9, cloud: 0.18, sunAmt: 0.35,
    },
  };
  const envMaps = {
    day: makeEnvTexture(PRESETS.day),
    dusk: makeEnvTexture(PRESETS.dusk),
    night: makeEnvTexture(PRESETS.night),
  };
  scene.environment = envMaps.day;

  /* ---------- 场景内容 ---------- */
  let savedNames = {};
  try { savedNames = JSON.parse(localStorage.getItem('hw-campus-names') || '{}'); } catch (e) {}
  HW.NAMES = Object.assign({}, window.HW_NAMES_FILE || {}, savedNames);
  // 只保留标注里命名过的建筑（其它附楼/附属/门房全部移除）
  const keepIds = new Set(Object.keys(window.HW_NAMES_FILE || {}));
  if (keepIds.size) {
    HW.BLD.A = HW.BLD.A.filter(r => keepIds.has(r.id));
    HW.BLD.B = HW.BLD.B.filter(r => keepIds.has(r.id));
  }
  const world = HW.buildWorld(scene, tex);

  /* ---------- 相机控制 ---------- */
  class Orbit {
    constructor(camera, dom) {
      this.cam = camera; this.dom = dom;
      this.target = new THREE.Vector3(0, 0, 60);
      this.az = 240 * Math.PI / 180;
      this.polar = 58 * Math.PI / 180;
      this.radius = 800;
      this.vAz = 0; this.vPol = 0;
      this.damping = 0.09;
      this.minR = 22; this.maxR = 1900;
      this.minP = 0.08; this.maxP = Math.PI * 0.495;
      this.autoRotate = false;
      this.tween = null;
      this._down = null;
      this._pointers = new Map();
      this._pinch = 0;
      this._bind();
      this.update(0);
    }
    _bind() {
      const el = this.dom;
      el.style.touchAction = 'none';
      el.addEventListener('pointerdown', (e) => {
        if (HW.ROAM && HW.ROAM.active) return;
        el.setPointerCapture(e.pointerId);
        this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        this._down = { x: e.clientX, y: e.clientY, moved: 0, button: e.button, shift: e.shiftKey };
        this.tween = null;
      });
      el.addEventListener('pointermove', (e) => {
        if (HW.ROAM && HW.ROAM.active) return;
        if (!this._pointers.has(e.pointerId)) return;
        const prev = this._pointers.get(e.pointerId);
        const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
        prev.x = e.clientX; prev.y = e.clientY;
        if (this._down) this._down.moved += Math.abs(dx) + Math.abs(dy);
        if (this._pointers.size === 1) {
          if (e.buttons === 0) return;
          const pan = e.button === 2 || e.buttons === 2 || this._down && this._down.button === 2 || e.shiftKey;
          if (pan) this.pan(dx, dy);
          else this.rotate(dx, dy);
        } else if (this._pointers.size === 2) {
          const pts = [...this._pointers.values()];
          const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          if (this._pinch) this.zoom(Math.pow(this._pinch / d, 0.9));
          this._pinch = d;
        }
      });
      const up = (e) => {
        if (HW.ROAM && HW.ROAM.active) return;
        this._pointers.delete(e.pointerId);
        this._pinch = 0;
        if (this._down && this._down.moved < 6) this._onClick = { x: e.clientX, y: e.clientY };
        this._down = null;
        setTimeout(() => { this._onClick = null; }, 0);
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('wheel', (e) => {
        if (HW.ROAM && HW.ROAM.active) return;
        e.preventDefault();
        this.tween = null;
        this.zoom(Math.exp(e.deltaY * 0.0011));
      }, { passive: false });
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    rotate(dx, dy) {
      // 拖拽方向 = 场景移动方向（"抓住地图"）
      this.vAz += dx * 0.0052;
      this.vPol -= dy * 0.0045;
    }
    pan(dx, dy) {
      const scale = this.radius * 0.0016;
      // 屏幕右方向 / 水平前方向（之前用了旋转 90° 的错误基向量，导致方向随视角反转）
      const right = new THREE.Vector3(Math.sin(this.az), 0, -Math.cos(this.az));
      const fwd = new THREE.Vector3(-Math.cos(this.az), 0, -Math.sin(this.az));
      this.target.addScaledVector(right, -dx * scale);
      this.target.addScaledVector(fwd, dy * scale);
      this.tween = null;
    }
    zoom(f) {
      this.radius = THREE.MathUtils.clamp(this.radius * f, this.minR, this.maxR);
    }
    setView(target, az, polar, radius, dur) {
      const from = {
        target: this.target.clone(), az: this.az, polar: this.polar, radius: this.radius,
      };
      let dAz = az - this.az;
      while (dAz > Math.PI) dAz -= Math.PI * 2;
      while (dAz < -Math.PI) dAz += Math.PI * 2;
      this.tween = { from, to: { target, az: this.az + dAz, polar, radius }, t: 0, dur: dur || 1.6 };
      this.vAz = this.vPol = 0;
    }
    update(dt) {
      if (this.frozen) return;
      if (this.tween) {
        const tw = this.tween;
        tw.t = Math.min(1, tw.t + dt / tw.dur);
        const k = tw.t < 0.5 ? 4 * tw.t * tw.t * tw.t : 1 - Math.pow(-2 * tw.t + 2, 3) / 2;
        this.target.lerpVectors(tw.from.target, tw.to.target, k);
        this.az = tw.from.az + (tw.to.az - tw.from.az) * k;
        this.polar = tw.from.polar + (tw.to.polar - tw.from.polar) * k;
        this.radius = tw.from.radius + (tw.to.radius - tw.from.radius) * k;
        if (tw.t >= 1) this.tween = null;
      } else {
        if (this.autoRotate) this.vAz += 0.0016;
        this.az += this.vAz;
        this.polar += this.vPol;
        this.vAz *= (1 - this.damping * 6);
        this.vPol *= (1 - this.damping * 6);
        this.polar = THREE.MathUtils.clamp(this.polar, this.minP, this.maxP);
        this.radius = THREE.MathUtils.clamp(this.radius, this.minR, this.maxR);
      }
      const sp = Math.sin(this.polar), cp = Math.cos(this.polar);
      const x = this.target.x + this.radius * sp * Math.cos(this.az);
      const z = this.target.z + this.radius * sp * Math.sin(this.az);
      const y = this.target.y + this.radius * cp;
      this.cam.position.set(x, Math.max(1.5, y), z);
      this.cam.lookAt(this.target);
    }
  }
  const controls = new Orbit(camera, renderer.domElement);

  /* ---------- 相机预设 ---------- */
  function W(px, py) { const p = L.pWorld(px, py); return new THREE.Vector3(p[0], 0, p[1]); }
  const VIEWS = {
    hero: () => {
      const t = W(2660, 2900);
      controls.setView(t.clone().setY(4), 120 * Math.PI / 180, 56 * Math.PI / 180, 700, 1.9);
    },
    axis: () => {
      const t = W(2730, 2600);
      controls.setView(t.clone().setY(16), 96 * Math.PI / 180, 88 * Math.PI / 180, 300, 1.9);
    },
    conf: () => {
      const t = W(2900, 2300);
      controls.setView(t.clone().setY(12), 214 * Math.PI / 180, 66 * Math.PI / 180, 175, 1.7);
    },
    water: () => {
      const t = W(2260, 1750);
      controls.setView(t.clone().setY(3), 198 * Math.PI / 180, 86 * Math.PI / 180, 120, 1.7);
    },
  };

  const waterPolysForWarning = (HW.ANN.water || []).map(w => w.pts.map(p => L.pWorld(p[0], p[1])));
  let lastWaterWarn = -1e9;

  /* ---------- 第一人称漫游 ---------- */
  const roam = {
    active: false, pos: new THREE.Vector3(), yaw: 0, pitch: 0,
    keys: {}, speed: 5.2, sprint: 12.5, dragging: false,
    saved: null, prevOn: 'hero', blockers: null,
  };
  HW.ROAM = roam;

  function pointInPoly2(x, z, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i][0], zi = pts[i][1], xj = pts[j][0], zj = pts[j][1];
      if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) inside = !inside;
    }
    return inside;
  }
  function segDist2(px, pz, a, b) {
    const vx = b[0] - a[0], vz = b[1] - a[1];
    const wx = px - a[0], wz = pz - a[1];
    const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / (vx * vx + vz * vz || 1)));
    return Math.hypot(px - (a[0] + vx * t), pz - (a[1] + vz * t));
  }
  function buildBlockers() {
    const offOf = (rec) => {
      const o = HW.ANN && HW.ANN.buildingOffsets && HW.ANN.buildingOffsets[rec.id];
      return o ? [o[0] * L.S, o[1] * L.S] : [0, 0];
    };
    const toWorld = (rec, theta) => {
      const o = offOf(rec), c = Math.cos(theta), s2 = Math.sin(theta);
      return rec.pts.map(p => {
        const u = p[0] + o[0], v = p[1] + o[1];
        return [u * c + v * s2, -u * s2 + v * c];
      });
    };
    const polys = [];
    for (const rec of HW.BLD.A) polys.push(toWorld(rec, L.THETA_A));
    for (const rec of HW.BLD.B) polys.push(toWorld(rec, 0));
    if (HW.BLD.CONF) polys.push(toWorld(HW.BLD.CONF, L.THETA_A));
    const water = (HW.ANN.water || []).map(w => w.pts.map(p => L.pWorld(p[0], p[1])));
    const gates = (HW.ANN.gate || []).map(f => f.pts.map(p => L.pWorld(p[0], p[1])));
    roam.blockers = { polys, water, gates };
  }
  function blockedAt(x, z) {
    if (!roam.blockers) buildBlockers();
    if (x < -620 || x > 620 || z < -430 || z > 630) return true;
    const test = (pts, margin) => {
      if (pointInPoly2(x, z, pts)) return true;
      for (let i = 0; i < pts.length; i++) {
        if (segDist2(x, z, pts[i], pts[(i + 1) % pts.length]) < margin) return true;
      }
      return false;
    };
    for (const p of roam.blockers.polys) if (test(p, 0.9)) return true;
    const onBridge = bridgeData.some(b => nearestOnPolyline(x, z, b.pts).d < b.w / 2 + 0.25);
    if (!onBridge) for (const p of roam.blockers.water) if (test(p, 0.4)) return true;
    for (const p of roam.blockers.gates) if (test(p, 0.6)) return true;
    // 月牙楼环带
    const cc = L.pWorld(2480, 3760);
    const dx = x - cc[0], dz = z - cc[1], d = Math.hypot(dx, dz);
    const rI = 98 * L.S, rO = 178 * L.S;
    let ang = Math.atan2(dz, dx) * 180 / Math.PI; if (ang < 0) ang += 360;
    if (d > rI - 0.8 && d < rO + 0.8 && ang > 78 && ang < 297) return true;
    return false;
  }
  const bridgeData = (HW.ANN.roads || []).filter(r => r.bridge).map(r => ({
    w: (r.w || 2) + 1.1,
    pts: r.pts.map(p => L.pWorld(p[0], p[1])),
  }));
  function nearestOnPolyline(x, z, pts) {
    let best = { d: 1e9, t: 0 }, acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const vx = b[0] - a[0], vz = b[1] - a[1];
      const len = Math.hypot(vx, vz) || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (len * len)));
      const px = a[0] + vx * t, pz = a[1] + vz * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < best.d) best = { d, t: acc + len * t };
      acc += len;
    }
    best.len = acc;
    return best;
  }
  function heightAt(x, z) {
    let h = (world.terrainHeight ? world.terrainHeight(x, z) : 0);
    for (const b of bridgeData) {
      const n = nearestOnPolyline(x, z, b.pts);
      if (n.d < b.w / 2) {
        let hh = 0.62;
        const ramp = 4;
        if (n.t < ramp) hh *= n.t / ramp;
        else if (n.t > n.len - ramp) hh *= (n.len - n.t) / ramp;
        h = Math.max(h, Math.max(0, hh));
      }
    }
    // 月牙楼内院（抬高 0.45 m）与东侧三级台阶
    const cc = L.pWorld(2480, 3760);
    const dx = x - cc[0], dz = z - cc[1], d = Math.hypot(dx, dz);
    const rI = 98 * L.S;
    const ang = Math.atan2(dz, dx);
    if (d < rI - 1) h = Math.max(h, 0.45);
    else if (d < rI + 3 && Math.abs(ang) < 32 * Math.PI / 180) {
      h = Math.max(h, 0.45 * Math.max(0, 1 - (d - (rI - 1)) / 4));
    }
    return h;
  }

  function enterRoam() {
    if (roam.active) return;
    roam.saved = { target: controls.target.clone(), az: controls.az, polar: controls.polar, radius: controls.radius };
    roam.prevOn = (document.querySelector('#viewSeg button.on') || {}).dataset?.view || 'hero';
    if (!roam.blockers) buildBlockers();
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    let px = controls.target.x, pz = controls.target.z;
    if (blockedAt(px, pz)) { const g = W(2700, 3270); px = g.x; pz = g.z; }
    roam.pos.set(px, 1.7, pz);
    roam.yaw = Math.atan2(-dir.x, -dir.z);
    roam.pitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(dir.y / (Math.hypot(dir.x, dir.y, dir.z) || 1), -1, 1)), -0.05, 0.22);
    roam.keys = {};
    roam.active = true;
    camera.up.set(0, 1, 0);
    document.body.classList.add('roaming');
    controls.autoRotate = false;
    document.querySelectorAll('#viewSeg button').forEach(b => b.classList.toggle('on', b.dataset.view === 'roam'));
    document.querySelectorAll('#optSeg button[data-opt="orbit"]').forEach(b => b.classList.remove('on'));
    const hint = document.getElementById('hint');
    if (hint) {
      hint._old = hint.innerHTML;
      hint.innerHTML = '<span class="k"><kbd>W A S D</kbd> 移动</span><span class="k"><kbd>鼠标</kbd> 环顾</span><span class="k"><kbd>Shift</kbd> 加速</span><span class="k"><kbd>Esc</kbd> 退出</span>';
    }
    try { renderer.domElement.requestPointerLock && renderer.domElement.requestPointerLock(); } catch (e) {}
    toast('漫游模式：WASD 移动 · 鼠标环顾 · Shift 加速 · Esc 退出');
  }
  function exitRoam() {
    if (!roam.active) return;
    roam.active = false;
    document.body.classList.remove('roaming');
    try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
    camera.up.set(0, 1, 0);
    if (roam.saved) {
      controls.target.copy(roam.saved.target);
      controls.az = roam.saved.az; controls.polar = roam.saved.polar; controls.radius = roam.saved.radius;
      controls.tween = null;
      controls.update(0);
    }
    const hint = document.getElementById('hint');
    if (hint && hint._old) hint.innerHTML = hint._old;
    const on = roam.prevOn && roam.prevOn !== 'roam' ? roam.prevOn : 'hero';
    document.querySelectorAll('#viewSeg button').forEach(b => b.classList.toggle('on', b.dataset.view === on));
  }
  function updateRoam(dt) {
    const k = roam.keys;
    const fwd = new THREE.Vector3(-Math.sin(roam.yaw), 0, -Math.cos(roam.yaw));
    const right = new THREE.Vector3(Math.cos(roam.yaw), 0, -Math.sin(roam.yaw));
    const mv = new THREE.Vector3();
    if (k['w'] || k['arrowup']) mv.add(fwd);
    if (k['s'] || k['arrowdown']) mv.sub(fwd);
    if (k['d'] || k['arrowright']) mv.add(right);
    if (k['a'] || k['arrowleft']) mv.sub(right);
    if (mv.lengthSq() > 0) {
      mv.normalize().multiplyScalar((k['shift'] ? roam.sprint : roam.speed) * dt);
      const nx = roam.pos.x + mv.x, nz = roam.pos.z + mv.z;
      if (!blockedAt(nx, nz)) { roam.pos.x = nx; roam.pos.z = nz; }
      else if (!blockedAt(nx, roam.pos.z)) roam.pos.x = nx;
      else if (!blockedAt(roam.pos.x, nz)) roam.pos.z = nz;
    }
    const gy = heightAt(roam.pos.x, roam.pos.z);
    const targetY = gy + 1.7;
    roam.pos.y += (targetY - roam.pos.y) * Math.min(1, dt * 10);
    camera.position.copy(roam.pos);
    const cp = Math.cos(roam.pitch), sp = Math.sin(roam.pitch);
    const dir = new THREE.Vector3(-Math.sin(roam.yaw) * cp, sp, -Math.cos(roam.yaw) * cp);
    camera.lookAt(roam.pos.x + dir.x, roam.pos.y + dir.y, roam.pos.z + dir.z);
  }
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (!roam.active || e.button !== 0) return;
    roam.dragging = true;
    if (document.pointerLockElement !== renderer.domElement) {
      try { renderer.domElement.requestPointerLock && renderer.domElement.requestPointerLock(); } catch (err) {}
    }
  });
  window.addEventListener('pointerup', () => { roam.dragging = false; });
  window.addEventListener('pointermove', (e) => {
    if (!roam.active) return;
    if (document.pointerLockElement === renderer.domElement || roam.dragging) {
      roam.yaw -= (e.movementX || 0) * 0.0024;
      roam.pitch -= (e.movementY || 0) * 0.0020;
      roam.pitch = THREE.MathUtils.clamp(roam.pitch, -1.25, 1.25);
    }
  });
  window.addEventListener('keyup', (e) => { if (roam.active) roam.keys[e.key.toLowerCase()] = false; });

  /* ---------- 小地图 / 指路 ---------- */
  const mm = document.getElementById('mm');
  const mctx = mm.getContext('2d');
  const MM_W = 380, MM_H = 380;
  const mmBounds = { x0: -380, x1: 380, z0: -450, z1: 580 };
  const mmScale = Math.min((MM_W - 20) / (mmBounds.x1 - mmBounds.x0), (MM_H - 20) / (mmBounds.z1 - mmBounds.z0));
  const mmOX = 10 - mmBounds.x0 * mmScale;
  const mmOY = 10 - mmBounds.z0 * mmScale;
  const mmPt = (x, z) => [x * mmScale + mmOX, z * mmScale + mmOY];
  let mmData = null, waypoint = null, poiList = [];

  function buildMMData() {
    if (!roam.blockers) buildBlockers();
    const toW = (p) => L.pWorld(p[0], p[1]);
    const roads = [];
    for (const r of (HW.ANN.roads || [])) roads.push({ w: r.w || 2, bridge: !!r.bridge, pts: r.pts.map(toW) });
    for (const r of L.roads) roads.push({ w: r.w || 14, pts: r.pts.map(toW) });
    mmData = {
      buildings: roam.blockers.polys,
      water: (HW.ANN.water || []).map(w => w.pts.map(toW)),
      roads,
      plazas: (HW.ANN.plaza || []).map(f => f.pts.map(toW)),
      parking: (HW.ANN.parking || []).map(f => f.pts.map(toW)),
      gates: (HW.ANN.gate || []).map(f => f.pts.map(toW)),
      cres: (() => { const c = L.pWorld(2480, 3760); return { x: c[0], z: c[1], rO: 178 * L.S, rI: 98 * L.S, a0: 80 * Math.PI / 180, a1: 295 * Math.PI / 180 }; })(),
    };
  }
  function drawMinimap() {
    if (!mmData) buildMMData();
    mctx.clearRect(0, 0, MM_W, MM_H);
    mctx.fillStyle = '#22301f'; mctx.fillRect(0, 0, MM_W, MM_H);
    const poly = (pts, fill, stroke) => {
      if (!pts.length) return;
      mctx.beginPath();
      pts.forEach((p, i) => { const [x, y] = mmPt(p[0], p[1]); i ? mctx.lineTo(x, y) : mctx.moveTo(x, y); });
      mctx.closePath();
      if (fill) { mctx.fillStyle = fill; mctx.fill(); }
      if (stroke) { mctx.strokeStyle = stroke; mctx.lineWidth = 1; mctx.stroke(); }
    };
    // 道路
    for (const r of mmData.roads) {
      mctx.beginPath();
      r.pts.forEach((p, i) => { const [x, y] = mmPt(p[0], p[1]); i ? mctx.lineTo(x, y) : mctx.moveTo(x, y); });
      mctx.strokeStyle = r.bridge ? '#d7d2c4' : (r.w > 2 ? '#5c6468' : '#8c8a7f');
      mctx.lineWidth = Math.max(1.1, r.w * mmScale * 0.85);
      mctx.lineCap = 'round'; mctx.stroke();
    }
    // 水体
    for (const p of mmData.water) poly(p, '#3faebd', 'rgba(255,255,255,.3)');
    // 广场 / 停车 / 门岗
    for (const p of mmData.plazas) poly(p, '#b9ad93');
    for (const p of mmData.parking) poly(p, '#454b50');
    for (const p of mmData.gates) poly(p, 'rgba(255,169,77,.55)');
    // 建筑
    for (const p of mmData.buildings) poly(p, '#e9e5da', 'rgba(0,0,0,.25)');
    // 月牙楼
    {
      const c = mmData.cres; const [cx, cy] = mmPt(c.x, c.z);
      mctx.beginPath();
      mctx.arc(cx, cy, c.rO * mmScale, c.a0, c.a1, false);
      mctx.arc(cx, cy, c.rI * mmScale, c.a1, c.a0, true);
      mctx.closePath();
      mctx.fillStyle = '#e9e5da'; mctx.fill();
      mctx.strokeStyle = 'rgba(0,0,0,.25)'; mctx.lineWidth = 1; mctx.stroke();
    }
    // 玩家 / 目标
    const player = roam.active ? roam.pos : camera.position;
    const [px, py] = mmPt(player.x, player.z);
    if (waypoint) {
      const [tx, ty] = mmPt(waypoint.x, waypoint.z);
      mctx.save();
      mctx.setLineDash([4, 3]); mctx.strokeStyle = '#ffcf70'; mctx.lineWidth = 1.6;
      mctx.beginPath(); mctx.moveTo(px, py); mctx.lineTo(tx, ty); mctx.stroke();
      mctx.setLineDash([]);
      mctx.beginPath(); mctx.arc(tx, ty, 4, 0, 7); mctx.fillStyle = '#ffcf70'; mctx.fill();
      mctx.beginPath(); mctx.arc(tx, ty, 8 + Math.sin(performance.now() / 300) * 2, 0, 7);
      mctx.strokeStyle = 'rgba(255,207,112,.7)'; mctx.stroke();
      mctx.restore();
    }
    // 朝向三角
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const ang = Math.atan2(dir.x, -dir.z);
    mctx.save();
    mctx.translate(px, py);
    mctx.rotate(ang);
    mctx.beginPath(); mctx.moveTo(0, -7); mctx.lineTo(5, 5); mctx.lineTo(0, 2); mctx.lineTo(-5, 5); mctx.closePath();
    mctx.fillStyle = roam.active ? '#e0523c' : '#e8e4da';
    mctx.fill();
    mctx.strokeStyle = 'rgba(0,0,0,.5)'; mctx.lineWidth = 1; mctx.stroke();
    mctx.restore();
  }
  const poiSel = document.getElementById('poi');
  function buildPOIs() {
    poiList = [];
    for (const b of world.buildings) {
      const i = b.info;
      if (i.anchor && (i.area || 0) >= 1500) poiList.push({ name: i.name, x: i.anchor[0], z: i.anchor[1] });
    }
    const g1 = L.pWorld(2700, 3270); poiList.push({ name: '南门', x: g1[0], z: g1[1] });
    const g2 = L.pWorld(2450, 1380); poiList.push({ name: '北湖', x: g2[0], z: g2[1] });
    poiSel.innerHTML = '<option value="">指路…</option>';
    poiList.forEach((p, i) => {
      const o = document.createElement('option');
      o.value = i; o.textContent = p.name;
      poiSel.appendChild(o);
    });
  }
  poiSel.addEventListener('change', () => {
    if (poiSel.value === '') { waypoint = null; }
    else waypoint = poiList[+poiSel.value] || null;
    updateGuide();
  });
  const guideEl = document.getElementById('guide');
  const guideArrow = document.getElementById('guideArrow');
  const guideTxt = document.getElementById('guideTxt');
  function updateGuide() {
    if (!waypoint) { guideEl.classList.remove('show'); return; }
    const pos = roam.active ? roam.pos : camera.position;
    const dx = waypoint.x - pos.x, dz = waypoint.z - pos.z;
    const dist = Math.hypot(dx, dz);
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    const fa = Math.atan2(fwd.x, fwd.z), ta = Math.atan2(dx, dz);
    const rel = (fa - ta) * 180 / Math.PI;
    guideArrow.style.transform = `rotate(${rel}deg)`;
    guideTxt.textContent = waypoint.name + ' · ' + Math.round(dist) + ' m';
    guideEl.classList.add('show');
  }
  mm.addEventListener('pointerdown', (e) => {
    const r = mm.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width * MM_W;
    const py = (e.clientY - r.top) / r.height * MM_H;
    const x = (px - mmOX) / mmScale, z = (py - mmOY) / mmScale;
    if (roam.active) {
      if (!blockedAt(x, z)) { roam.pos.x = x; roam.pos.z = z; }
    } else {
      controls.target.x = x; controls.target.z = z; controls.tween = null;
    }
    drawMinimap();
  });

  /* ---------- 时段切换 ---------- */
  let currentPreset = 'day';
  const anim = {
    sunInt: PRESETS.day.sunInt,
    hemiInt: PRESETS.day.hemiInt,
    emissive: 0,
    glow: 0,
    cloud: PRESETS.day.cloud,
    sunAmt: 1,
    exposure: PRESETS.day.exposure,
    fogNear: PRESETS.day.fogNear,
    fogFar: PRESETS.day.fogFar,
  };
  const tmpColor = new THREE.Color();
  function applyPresetNow(key) {
    const p = PRESETS[key];
    const az = p.sunAz * Math.PI / 180, el = p.sunEl * Math.PI / 180;
    const dir = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    sun.position.copy(CAMPUS_CENTER).addScaledVector(dir, 900);
    sun.target.position.copy(CAMPUS_CENTER);
    sun.color.setHex(p.sunColor);
    hemi.color.setHex(p.hemiSky); hemi.groundColor.setHex(p.hemiGround);
    skyUniforms.sunDir.value.copy(dir);
    skyUniforms.topColor.value.setHex(p.top);
    skyUniforms.horizonColor.value.setHex(p.horizon);
    skyUniforms.groundColor.value.setHex(p.ground);
    skyUniforms.sunColor.value.setHex(p.sunColor);
    skyUniforms.sunAmt.value = p.sunAmt;
    scene.fog.color.setHex(p.fog);
    renderer.toneMappingExposure = p.exposure;
    scene.environment = envMaps[key];
    document.querySelectorAll('#timeSeg button').forEach(b => b.classList.toggle('on', b.dataset.time === key));
    anim.sunInt = p.sunInt; anim.hemiInt = p.hemiInt; anim.emissive = p.emissive;
    anim.glow = p.glow; anim.cloud = p.cloud; anim.sunAmt = p.sunAmt;
    anim.exposure = p.exposure; anim.fogNear = p.fogNear; anim.fogFar = p.fogFar;
    currentPreset = key;
  }
  function setTime(key) {
    const p = PRESETS[key];
    currentPreset = key;
    const az = p.sunAz * Math.PI / 180, el = p.sunEl * Math.PI / 180;
    const dir = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    sun.position.copy(CAMPUS_CENTER).addScaledVector(dir, 900);
    sun.color.setHex(p.sunColor);
    hemi.color.setHex(p.hemiSky); hemi.groundColor.setHex(p.hemiGround);
    skyUniforms.sunDir.value.copy(dir);
    skyUniforms.topColor.value.setHex(p.top);
    skyUniforms.horizonColor.value.setHex(p.horizon);
    skyUniforms.groundColor.value.setHex(p.ground);
    skyUniforms.sunColor.value.setHex(p.sunColor);
    scene.fog.color.setHex(p.fog);
    scene.environment = envMaps[key];
    document.querySelectorAll('#timeSeg button').forEach(b => b.classList.toggle('on', b.dataset.time === key));
    toast('已切换至' + p.name);
  }
  applyPresetNow('day');

  /* ---------- 标注 ---------- */
  const labelsEl = document.getElementById('labels');
  const labelData = [];
  function addLabelWorld(x, z, text, cls, h) {
    const el = document.createElement('div');
    el.className = 'tag ' + (cls || 'minor');
    el.innerHTML = `<span>${text}</span>`;
    labelsEl.appendChild(el);
    labelData.push({ el, pos: new THREE.Vector3(x, h || 6, z), cls });
    return el;
  }
  function addLabel(px, py, text, cls, h) {
    const w = L.pWorld(px, py);
    return addLabelWorld(w[0], w[1], text, cls, h);
  }
  // 环境标签（水体、轴线、门等）
  const isBuildingLabel = (t) => /研发楼|会议中心|数据中心|月牙楼|餐厅/.test(t);
  for (const lb of [...L.A.labels, ...L.B.labels]) {
    if (isBuildingLabel(lb.t)) continue;
    addLabel(lb.p[0], lb.p[1], lb.t, lb.cls, lb.cls === 'major' ? 30 : 12);
  }
  addLabel(2620, 1120, '九峰二路', 'minor', 6);
  addLabel(2620, 3382, '九峰三路', 'minor', 6);
  addLabel(2620, 4700, '高新大道', 'minor', 6);
  addLabel(3500, 2560, '顶冠峰路', 'minor', 6);
  addLabel(1760, 2620, '光谷七路 · 有轨电车', 'minor', 6);
  // 建筑标签由模型信息生成（改名后同步）
  for (const b of world.buildings) {
    const info = b.info;
    if (!info.anchor) continue;
    if ((info.area || 0) < 1500 || /附楼|附属|门房|门卫/.test(info.name || '')) continue;
    const major = (info.floors >= 5) || /会议|接待/.test(info.kind);
    info.labelEl = addLabelWorld(info.anchor[0], info.anchor[1], info.name, major ? 'major' : 'minor', (info.floors || 3) * 4.2 + 3);
  }

  buildPOIs();

  let labelsVisible = true;
  function updateLabels() {
    const v = new THREE.Vector3();
    const w = window.innerWidth, h = window.innerHeight;
    const far = controls.radius > 520;
    for (const lb of labelData) {
      if (!labelsVisible || (far && lb.cls !== 'major')) { lb.el.classList.remove('show'); continue; }
      v.copy(lb.pos).project(camera);
      const inFront = v.z < 1 && v.z > -1;
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      if (!inFront || x < -80 || x > w + 80 || y < -40 || y > h + 40) {
        lb.el.classList.remove('show'); continue;
      }
      lb.el.style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      lb.el.classList.add('show');
    }
  }

  /* ---------- 点选 ---------- */
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const infoEl = document.getElementById('info');
  function pick(clientX, clientY) {
    pointer.x = clientX / window.innerWidth * 2 - 1;
    pointer.y = -(clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(world.pickables, false);
    if (!hits.length) return null;
    return hits[0].object.userData.building || null;
  }
  let hoverT = 0;
  renderer.domElement.addEventListener('pointermove', (e) => {
    const now = performance.now();
    if (now - hoverT < 80) return;
    hoverT = now;
    if (e.buttons) return;
    const b = pick(e.clientX, e.clientY);
    renderer.domElement.style.cursor = b ? 'pointer' : 'grab';
  });
  let currentInfo = null;
  function showInfo(b) {
    if (!b) return;
    currentInfo = b;
    $('#infoKind').textContent = b.kind || '建筑';
    $('#infoName').textContent = b.name;
    $('#infoEn').textContent = b.en || '';
    $('#infoDesc').textContent = b.desc || '';
    $('#infoFloors').textContent = (b.floors || 1) + ' 层';
    $('#infoArea').textContent = (Math.round((b.area || 0) / 100) * 100).toLocaleString('zh-CN') + ' ㎡';
    infoEl.classList.add('show');
  }
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (e.button !== 0) return;
    if (!controls._onClick) return;
    const dx = e.clientX - controls._onClick.x, dy = e.clientY - controls._onClick.y;
    if (Math.hypot(dx, dy) > 6) return;
    const b = pick(e.clientX, e.clientY);
    if (b) showInfo(b);
    else infoEl.classList.remove('show');
  });
  function renameBuilding(info) {
    if (!info) return;
    const name = prompt('建筑名称', info.name);
    if (name === null) return;
    const v = name.trim();
    if (!v) return;
    info.name = v;
    for (const site of ['A', 'B']) {
      for (const rec of (HW.BLD[site] || [])) if (rec.id === info.id) rec.name = v;
    }
    if (HW.BLD.CONF && HW.BLD.CONF.id === info.id) HW.BLD.CONF.name = v;
    if (HW.BLD.CRESC && HW.BLD.CRESC.id === info.id) HW.BLD.CRESC.name = v;
    try {
      const saved = JSON.parse(localStorage.getItem('hw-campus-names') || '{}');
      saved[info.id] = v;
      localStorage.setItem('hw-campus-names', JSON.stringify(saved));
    } catch (e) {}
    if (info.labelEl) {
      const sp = info.labelEl.querySelector('span');
      if (sp) sp.textContent = v;
    }
    if (infoEl.classList.contains('show') && currentInfo === info) showInfo(info);
    toast('已重命名：' + v);
  }
  renderer.domElement.addEventListener('dblclick', (e) => {
    if (roam.active) return;
    const b = pick(e.clientX, e.clientY);
    if (b) renameBuilding(b);
  });
  $('#infoClose').addEventListener('click', () => infoEl.classList.remove('show'));
  $('#infoRename').addEventListener('click', () => renameBuilding(currentInfo));

  /* ---------- UI ---------- */
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove('show'), 1600);
  }
  document.querySelectorAll('#viewSeg button').forEach(btn => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.view;
      if (v === 'roam') { roam.active ? exitRoam() : enterRoam(); return; }
      if (roam.active) exitRoam();
      document.querySelectorAll('#viewSeg button').forEach(b => b.classList.toggle('on', b === btn));
      (VIEWS[v] || VIEWS.hero)();
      controls.autoRotate = false;
      document.querySelectorAll('#optSeg button[data-opt="orbit"]').forEach(b => b.classList.remove('on'));
    });
  });
  document.querySelectorAll('#timeSeg button').forEach(btn => {
    btn.addEventListener('click', () => setTime(btn.dataset.time));
  });
  const mobileMapButton = document.querySelector('#optSeg button[data-opt="map"]');
  document.documentElement.classList.add('skyroam-map-uninitialized');
  const syncMobileMap = () => {
    if (!mobileMapButton) return;
    const visible = document.documentElement.classList.contains('skyroam-mobile-map-visible');
    mobileMapButton.classList.toggle('on', visible);
    mobileMapButton.setAttribute('aria-pressed', String(visible));
    mobileMapButton.setAttribute('aria-expanded', String(visible));
    mobileMapButton.setAttribute('aria-label', `园区地图：${visible ? '显示' : '隐藏'}`);
    document.documentElement.classList.toggle('skyroam-map-hidden', window.matchMedia('(max-width: 880px)').matches && !visible);
  };
  if (window.matchMedia('(max-width: 880px)').matches && mobileMapButton) {
    document.documentElement.classList.remove('skyroam-mobile-map-visible');
    syncMobileMap();
  }
  document.querySelectorAll('#optSeg button').forEach(btn => {
    btn.addEventListener('click', () => {
      const opt = btn.dataset.opt;
      if (opt === 'labels') {
        labelsVisible = !labelsVisible;
        btn.classList.toggle('on', labelsVisible);
      } else if (opt === 'orbit') {
        controls.autoRotate = !controls.autoRotate;
        btn.classList.toggle('on', controls.autoRotate);
      } else if (opt === 'map') {
        const on = btn.classList.toggle('on');
        document.documentElement.classList.toggle('skyroam-mobile-map-visible', on);
        document.getElementById('minimap').style.display = on ? '' : 'none';
        syncMobileMap();
      }
    });
  });
  // 键盘
  window.addEventListener('keydown', (e) => {
    if (roam.active) {
      const k = e.key.toLowerCase();
      if (k === 'escape') { exitRoam(); return; }
      roam.keys[k] = true;
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      return;
    }
    if (e.key.toLowerCase() === 'f') { enterRoam(); return; }
    if (e.key === '1') VIEWS.hero();
    if (e.key === '2') VIEWS.axis();
    if (e.key === '3') VIEWS.conf();
    if (e.key === '4') VIEWS.water();
  });

  /* ---------- 指北针 / 比例尺 ---------- */
  const needle = document.getElementById('needle');
  const scaleTxt = document.getElementById('scaleTxt');
  const scaleBar = document.getElementById('scaleBar');
  const north = new THREE.Vector3(0, 0, -1);
  function updateHUD() {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    // 投影北向到屏幕
    const right = new THREE.Vector3().crossVectors(dir, camera.up).normalize();
    const up2 = new THREE.Vector3().crossVectors(right, dir).normalize();
    const sx = north.dot(right), sy = north.dot(up2);
    const ang = Math.atan2(sx, sy) * 180 / Math.PI;
    needle.style.transform = `rotate(${ang.toFixed(1)}deg)`;
    // 比例尺
    const mpp = 2 * controls.radius * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / window.innerHeight;
    const want = mpp * 92;
    const steps = [5, 10, 20, 50, 100, 200, 500, 1000];
    let best = steps[0];
    for (const s of steps) if (s <= want) best = s;
    scaleTxt.textContent = best + ' m';
    scaleBar.style.width = (best / mpp).toFixed(0) + 'px';
  }

  /* ---------- 动画 ---------- */
  const clock = new THREE.Clock();
  let elapsed = 0;
  const tramState = { t: 0 };
  world.tram.car.visible = true;
  // 电车沿线参数
  const tram = world.tram;
  const tramCum = [0];
  for (let i = 1; i < tram.pts.length; i++) {
    tramCum.push(tramCum[i - 1] + Math.hypot(tram.pts[i][0] - tram.pts[i - 1][0], tram.pts[i][1] - tram.pts[i - 1][1]));
  }
  const tramTotal = tramCum[tramCum.length - 1];
  function tramPose(dist) {
    dist = ((dist % tramTotal) + tramTotal) % tramTotal;
    let i = 1;
    while (i < tramCum.length - 1 && tramCum[i] < dist) i++;
    const seg = tramCum[i] - tramCum[i - 1] || 1;
    const t = (dist - tramCum[i - 1]) / seg;
    const a = tram.pts[i - 1], b = tram.pts[i];
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  }

  // 水波
  let waterOffset = 0;

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;
    if (roam.active) updateRoam(dt); else controls.update(dt);

    // 环境/时段插值
    anim.sunInt += (PRESETS[currentPreset].sunInt - anim.sunInt) * Math.min(1, dt * 4);
    anim.hemiInt += (PRESETS[currentPreset].hemiInt - anim.hemiInt) * Math.min(1, dt * 4);
    anim.emissive += (PRESETS[currentPreset].emissive - anim.emissive) * Math.min(1, dt * 3.2);
    anim.glow += (PRESETS[currentPreset].glow - anim.glow) * Math.min(1, dt * 3.2);
    anim.cloud += (PRESETS[currentPreset].cloud - anim.cloud) * Math.min(1, dt * 2);
    anim.exposure += (PRESETS[currentPreset].exposure - anim.exposure) * Math.min(1, dt * 3);
    sun.intensity = anim.sunInt;
    hemi.intensity = anim.hemiInt;
    renderer.toneMappingExposure = anim.exposure;
    if (!HW.noFogLerp) {
      scene.fog.near += (PRESETS[currentPreset].fogNear - scene.fog.near) * Math.min(1, dt * 2);
      scene.fog.far += (PRESETS[currentPreset].fogFar - scene.fog.far) * Math.min(1, dt * 2);
    }
    for (const m of world.materials.facades) m.emissiveIntensity = anim.emissive;
    for (const sm of (world.signMats || [])) sm.emissiveIntensity = anim.glow * 2.4;
    for (const g of (world.extraGlow || [])) g.material.opacity = anim.glow;
    for (const hm of (world.extraLampMats || [])) hm.emissiveIntensity = anim.glow * 2.2;
    world.materials.storefront.emissiveIntensity = anim.emissive * 0.55;
    if (world.lampGlow) {
      world.lampGlow.material.opacity = anim.glow;
      world.lampHeadMat.emissiveIntensity = anim.glow * 2.2;
    }
    cloudMat.opacity = anim.cloud;
    clouds.position.x = Math.sin(elapsed * 0.004) * 60;
    clouds.position.z = Math.cos(elapsed * 0.0032) * 40;

    // 水面
    waterOffset += dt * 0.012;
    tex.waterN.offset.set(waterOffset, waterOffset * 0.7);

    // 电车
    tramState.t += dt * 8.5;
    const pose = tramPose(tramState.t);
    tram.car.position.set(pose.x, 0.28, pose.z);
    tram.car.rotation.y = -pose.ang + Math.PI / 2;
    // 电车灯光
    tram.car.visible = true;

    // 车流
    const cars = world.cars;
    if (cars) {
      const d = cars.dummy;
      for (const m of cars.movers) {
        m.t += m.speed * dt;
        if (m.t > 1) m.t -= 1;
        // 沿折线采样
        const pts = m.pts;
        const total = (() => {
          let s = 0; for (let i = 0; i < pts.length - 1; i++) s += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
          return s;
        })();
        let dist = m.t * total, i = 0;
        while (i < pts.length - 2) {
          const seg = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
          if (dist <= seg) break;
          dist -= seg; i++;
        }
        const a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)];
        const seg = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const t = Math.min(1, dist / seg);
        const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        // 车道偏移
        const nx = -Math.sin(ang), nz = Math.cos(ang);
        d.position.set(x + nx * m.lane, 0, z + nz * m.lane);
        d.rotation.set(0, Math.PI / 2 - ang, 0);
        d.updateMatrix();
        for (const part of cars.parts) part.setMatrixAt(m.idx, d.matrix);
      }
      for (const part of cars.parts) part.instanceMatrix.needsUpdate = true;
    }

    updateLabels();
    updateHUD();
    drawMinimap();
    updateGuide();
    if (world.windmill) world.windmill.rotation.z += dt * 0.7;
    if (world.swans) for (const f of world.swans) {
      const tt = elapsed * f.speed + f.phase;
      const x = f.cx + Math.cos(tt) * f.rx, z = f.cz + Math.sin(tt) * f.rz;
      f.mesh.position.set(x, f.y + Math.sin(tt * 2.2) * 0.025, z);
      const vx = -Math.sin(tt) * f.rx, vz = Math.cos(tt) * f.rz;
      f.mesh.rotation.y = Math.atan2(vx, vz);
    }
    if (world.fish) for (const f of world.fish) {
      const tt = elapsed * f.speed + f.phase;
      f.mesh.position.set(f.cx + Math.cos(tt) * f.rx, f.y + Math.sin(tt * 2.3) * 0.05, f.cz + Math.sin(tt) * f.rz);
      const vx = -Math.sin(tt) * f.rx, vz = Math.cos(tt) * f.rz;
      f.mesh.rotation.y = Math.atan2(vx, vz);
    }
    if (world.turtles) for (const t of world.turtles) {
      const tt = elapsed * t.speed + t.phase;
      if (t.land) {
        const amp = t.r;
        const x = t.cx + Math.sin(tt) * amp;
        const z = t.cz + Math.cos(tt * 0.8) * amp;
        t.mesh.position.set(x, world.groundAt ? world.groundAt(x, z) : t.y, z);
        if (amp > 0) t.mesh.rotation.y = Math.atan2(Math.cos(tt) * amp, -Math.sin(tt * 0.8) * amp);
      } else {
        const x = t.cx + Math.cos(tt) * t.r;
        const z = t.cz + Math.sin(tt) * t.r;
        t.mesh.position.set(x, t.y + Math.sin(tt * 3) * 0.02, z);
        if (t.r > 0) t.mesh.rotation.y = Math.atan2(-Math.sin(tt) * t.r, Math.cos(tt) * t.r);
      }
    }
    if (roam.active && world.warningCamera) {
      let dmin = 1e9;
      for (const poly of waterPolysForWarning) {
        for (let i = 0; i < poly.length - 1; i++) {
          const a = poly[i], b = poly[i + 1];
          const vx = b[0] - a[0], vz = b[1] - a[1];
          const len2 = vx * vx + vz * vz || 1;
          const tt = Math.max(0, Math.min(1, ((roam.pos.x - a[0]) * vx + (roam.pos.z - a[1]) * vz) / len2));
          dmin = Math.min(dmin, Math.hypot(roam.pos.x - (a[0] + vx * tt), roam.pos.z - (a[1] + vz * tt)));
        }
      }
      if (dmin < 2.6 && elapsed - lastWaterWarn > 12) {
        lastWaterWarn = elapsed;
        toast('请远离水体，小心溺水');
        try {
          if (window.speechSynthesis) {
            const u = new SpeechSynthesisUtterance('请远离水体，小心溺水');
            u.lang = 'zh-CN'; u.volume = 0.9;
            window.speechSynthesis.cancel();
            window.speechSynthesis.speak(u);
          }
        } catch (e) {}
      }
    }
    renderer.render(scene, camera);
  }

  // 首次进入视角
  VIEWS.hero();
  controls.tween.t = 0; // 从默认起步
  // 初始直接给出鸟瞰
  (function initCam() {
    const t = W(2680, 2920).setY(4);
    controls.target.copy(t);
    controls.az = 120 * Math.PI / 180;
    controls.polar = 56 * Math.PI / 180;
    controls.radius = 700;
    controls.tween = null;
  })();

  // 调试 / 截图参数：?shot=1&view=hero&time=day&labels=0&az=..&el=..&r=..&tx=..&ty=..&tz=..
  const Q = new URLSearchParams(location.search);
  if (Q.get('shot')) {
    document.getElementById('loader').style.display = 'none';
    if (Q.get('labels') === '0') {
      labelsVisible = false;
      document.querySelectorAll('#optSeg button[data-opt="labels"]').forEach(b => b.classList.remove('on'));
    }
    if (Q.get('time') && PRESETS[Q.get('time')]) applyPresetNow(Q.get('time'));
    if (Q.get('view') && VIEWS[Q.get('view')]) {
      VIEWS[Q.get('view')]();
      if (controls.tween) controls.tween.dur = 0.4;
    }
    if (Q.get('az') !== null) controls.az = (+Q.get('az')) * Math.PI / 180;
    if (Q.get('el') !== null) controls.polar = (90 - (+Q.get('el'))) * Math.PI / 180;
    if (Q.get('r') !== null) controls.radius = +Q.get('r');
    if (Q.get('tx') !== null) controls.target.x = +Q.get('tx');
    if (Q.get('ty') !== null) controls.target.y = +Q.get('ty');
    if (Q.get('tz') !== null) controls.target.z = +Q.get('tz');
    controls.update(0);
    if (Q.get('roam')) enterRoam();
    if (Q.get('plan')) {
      const h = +(Q.get('h') || 1500);
      const tx = +(Q.get('tx') || 40), tz = +(Q.get('tz') || 50);
      camera.up.set(0, 0, -1);
      camera.position.set(tx, h, tz);
      camera.lookAt(tx, 0, tz);
      camera.fov = +(Q.get('fov') || 40);
      camera.updateProjectionMatrix();
      controls.frozen = true;
      scene.fog.near = 6000; scene.fog.far = 30000;
      HW.noFogLerp = true;
    }
  }

  let mapWasHiddenByResize = false;
  document.documentElement.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    document.documentElement.classList.remove('skyroam-mobile-map-visible');
    if (mobileMapButton) {
      mobileMapButton.classList.remove('on');
      mobileMapButton.style.removeProperty('background');
      mobileMapButton.style.removeProperty('color');
    }
    document.getElementById('minimap').style.display = 'none';
    syncMobileMap();
  });
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (mobileMapButton) {
      const nowMobile = window.matchMedia('(max-width: 880px)').matches;
      if (nowMobile && !document.documentElement.classList.contains('skyroam-mobile-map-visible')) {
        mapWasHiddenByResize = mobileMapButton.classList.contains('on');
        document.documentElement.classList.remove('skyroam-mobile-map-visible');
        syncMobileMap();
      } else if (!nowMobile && mapWasHiddenByResize) {
        document.documentElement.classList.add('skyroam-mobile-map-visible');
        mapWasHiddenByResize = false;
        syncMobileMap();
      } else {
        syncMobileMap();
      }
    }
  });

  // 加载完成
  const loader = document.getElementById('loader');
  const ldb = document.getElementById('ldbar');
  const ldt = document.getElementById('ldtip');
  let pct = 0;
  const steps = [
    ['正在生成地形与建筑体量…', 40],
    ['正在铺设路网与植被…', 78],
    ['正在点亮园区…', 96],
  ];
  let si = 0;
  const tick = setInterval(() => {
    if (si < steps.length) { ldt.textContent = steps[si][0]; pct = steps[si][1]; si++; }
    else { pct = 100; }
    ldb.style.width = pct + '%';
    if (pct >= 100) {
      clearInterval(tick);
      setTimeout(() => loader.classList.add('done'), 250);
    }
  }, 420);

  const SHOT = !!Q.get('shot');

  animate();

  // 全局调试
  HW.app = { scene, camera, controls, renderer, world, setTime, VIEWS };
})();
