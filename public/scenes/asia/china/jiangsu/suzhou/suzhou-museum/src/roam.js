// 连续漫游：样条路径 + 视线目标 + 自由视角 / 自由行走
import * as THREE from 'three';

const v = (x, y, z) => new THREE.Vector3(x, y, z);

// 路径点：位置 / 视线目标（一一对应，得到连续的运镜）
const PATH = [
  // 入口窄巷
  [v(0, 1.66, -5.0), v(0, 2.2, 6)],
  [v(0, 1.66, 1.5), v(0, 2.0, 10)],
  [v(0, 1.66, 7.6), v(0, 1.9, 14)],
  [v(-0.2, 1.66, 12.2), v(-1.8, 2.1, 15.4)],
  // 转入紫藤院
  [v(-1.4, 1.66, 15.2), v(-6.5, 2.3, 15.0)],
  [v(-4.8, 1.65, 16.1), v(-11.2, 2.5, 12.0)],
  [v(-8.8, 1.63, 15.1), v(-12.8, 2.8, 11.0)],
  [v(-12.2, 1.65, 13.2), v(-13.8, 2.85, 10.6)],
  [v(-13.5, 1.70, 15.7), v(-9.6, 2.4, 17.2)],
  // 转向月洞门
  [v(-9.6, 1.72, 16.8), v(-2.6, 2.55, 17.8)],
  [v(-4.8, 1.69, 15.4), v(0, 2.55, 18.2)],
  [v(-1.3, 1.66, 14.5), v(0, 2.55, 18.6)],
  // 穿过月洞门
  [v(0, 1.67, 17.5), v(0, 2.7, 28)],
  [v(0, 1.8, 19.9), v(0, 2.8, 34)],
  [v(0, 1.92, 22.6), v(0, 2.85, 36)],
  [v(0, 1.95, 25.4), v(-1.2, 2.9, 38.6)],
  // 曲桥转角
  [v(0.9, 1.95, 27.35), v(-2.0, 2.7, 38.6)],
  [v(4.6, 1.9, 27.5), v(-2.6, 2.5, 38.6)],
  [v(8.2, 1.8, 27.7), v(0.5, 2.2, 38.2)],
  [v(10.6, 1.7, 28.2), v(6.5, 2.0, 35.5)],
  // 水廊
  [v(11.8, 1.7, 29.8), v(9.0, 2.0, 32.5)],
  [v(12.5, 1.7, 30.9), v(15.5, 2.0, 31.0)],
  // 入殿
  [v(15.2, 1.7, 31.0), v(21, 2.3, 31.2)],
  [v(19.5, 1.7, 31.1), v(29.6, 3.2, 31.4)],
  [v(24.0, 1.7, 31.3), v(27, 3.0, 34.6)],
  [v(27.6, 1.7, 31.5), v(20, 3.2, 35.2)],
  [v(29.3, 1.7, 31.6), v(6, 3.3, 35.0)],
];

export const STOPS = [
  { i: 0, name: '入口' },
  { i: 7, name: '紫藤院' },
  { i: 11, name: '月洞门' },
  { i: 16, name: '片石山' },
  { i: 20, name: '水廊' },
  { i: 23, name: '殿内' },
  { i: 26, name: '回望' },
];

export const CAPTIONS = [
  [0.0, 0.17, '入 口', '白墙夹着一条窄巷。高墙、直线、无门窗——只有天光从顶上落下。'],
  [0.17, 0.36, '紫 藤 院', '藤从忠王府老干上嫁接而来。贝聿铭说：有了好的根，可以插枝。'],
  [0.36, 0.47, '月 洞 门', '圆洞是取景框。穿过它，园子才真正开始。'],
  [0.47, 0.65, '片 石 假 山', '以壁为纸，以石为绘。泰山石切成薄片，立在粉墙前，成为一幅立体的水墨。'],
  [0.65, 0.80, '水 廊', '一池三山。廊柱退为剪影，水面把建筑与园林缝在一起。'],
  [0.80, 0.93, '玻 璃 殿', '木格栅把日光切成条，落在石板上——这是现代的屋顶，也是旧的窗棂。'],
  [0.93, 1.01, '回 望', '新的与旧的，隔水相望。'],
];

export class Roam {
  constructor(camera, dom, colliders) {
    this.cam = camera;
    this.dom = dom;
    this.colliders = colliders || [];
    this.lastIndex = PATH.length - 1;
    this.posCurve = new THREE.CatmullRomCurve3(PATH.map(p => p[0]), false, 'catmullrom', 0.5);
    this.lookCurve = new THREE.CatmullRomCurve3(PATH.map(p => p[1]), false, 'catmullrom', 0.5);
    this.u = 0;
    this.speed = 1;
    this.paused = false;
    this.free = false;
    this.yaw = 0; this.pitch = 0;     // 漫游时的视角偏移
    this.fYaw = Math.PI; this.fPitch = 0; // 自由模式
    this.freePos = new THREE.Vector3();
    this.dragging = false;
    this.lastX = 0; this.lastY = 0;
    this.keys = new Set();
    this.tween = null;
    this.finished = false;
    this.onFinish = null;
    this.bind();
    this._tmp = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this.apply(0);
  }

  get duration() { return 118; }

  // 慢行区：在几个关键场景前减速
  slowdown(u) {
    let s = 1;
    for (const c of [0.14, 0.36, 0.46, 0.56, 0.66, 0.78, 0.9]) {
      s *= 1 - 0.72 * Math.exp(-Math.pow((u - c) / 0.045, 2));
    }
    return Math.max(0.22, s);
  }

  bind() {
    const el = this.dom;
    el.addEventListener('pointerdown', (e) => {
      this.dragging = true; this.lastX = e.clientX; this.lastY = e.clientY;
      el.setPointerCapture?.(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX, dy = e.clientY - this.lastY;
      this.lastX = e.clientX; this.lastY = e.clientY;
      if (this.free) {
        this.fYaw -= dx * 0.0035;
        this.fPitch = THREE.MathUtils.clamp(this.fPitch - dy * 0.003, -1.2, 1.2);
      } else {
        this.yaw = THREE.MathUtils.clamp(this.yaw - dx * 0.0028, -0.9, 0.9);
        this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0022, -0.55, 0.55);
      }
    });
    window.addEventListener('pointerup', () => { this.dragging = false; });

    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.free) {
        this.freePos.addScaledVector(this._fwd, -Math.sign(e.deltaY) * 0.9);
      } else {
        this.speed = THREE.MathUtils.clamp(this.speed * (e.deltaY > 0 ? 0.88 : 1.14), 0.15, 5);
        if (this.onSpeed) this.onSpeed(this.speed);
      }
    }, { passive: false });

    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'Space') { e.preventDefault(); this.togglePause(); }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
  }

  togglePause() {
    this.paused = !this.paused;
    if (this.onPause) this.onPause(this.paused);
  }

  jumpTo(u, dur = 2.2) {
    u = THREE.MathUtils.clamp(u, 0, 1);
    this.yaw = this.pitch = 0;
    this.tween = { from: this.u, to: u, t: 0, dur };
    this.finished = false;
  }

  setFree(on) {
    this.free = on;
    if (on) {
      this.freePos.copy(this.cam.position);
      const d = new THREE.Vector3();
      this.cam.getWorldDirection(d);
      this.fYaw = Math.atan2(d.x, d.z);
      this.fPitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
      this.yaw = this.pitch = 0;
    } else {
      this.fYaw = Math.PI; this.fPitch = 0;
      this.jumpTo(this.u, 0.9);
    }
  }

  collide(p) {
    const r = 0.38;
    for (const c of this.colliders) {
      if (p.x > c.x0 - r && p.x < c.x1 + r && p.z > c.z0 - r && p.z < c.z1 + r) {
        // 推出最近的一侧
        const dl = Math.abs(p.x - (c.x0 - r)), dr = Math.abs((c.x1 + r) - p.x);
        const dn = Math.abs(p.z - (c.z0 - r)), df = Math.abs((c.z1 + r) - p.z);
        const m = Math.min(dl, dr, dn, df);
        if (m === dl) p.x = c.x0 - r; else if (m === dr) p.x = c.x1 + r;
        else if (m === dn) p.z = c.z0 - r; else p.z = c.z1 + r;
      }
    }
  }

  update(dt) {
    if (this.free) { this.updateFree(dt); return; }
    if (this.tween) {
      const tw = this.tween;
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      this.u = THREE.MathUtils.lerp(tw.from, tw.to, k * k * (3 - 2 * k));
      if (k >= 1) this.tween = null;
    } else if (!this.paused && !this.finished) {
      this.u += (dt / this.duration) * this.slowdown(this.u) * this.speed;
      if (this.u >= 1) { this.u = 1; this.finished = true; this.onFinish?.(); }
    }
    this.apply(dt);
  }

  apply(dt) {
    const u = THREE.MathUtils.clamp(this.u, 0, 1);
    const p = this.posCurve.getPoint(u);
    const t = this.lookCurve.getPoint(u);
    this.cam.position.copy(p);
    const dir = this._tmp.copy(t).sub(p);
    // 用户视角偏移
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    dir.applyQuaternion(q);
    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    dir.applyAxisAngle(right, this.pitch);
    this.cam.lookAt(p.clone().add(dir));

  }

  updateFree(dt) {
    const sp = (this.keys.has('ShiftLeft') ? 3.4 : 1.5) * dt;
    // 视线水平方向
    this._fwd.set(Math.sin(this.fYaw), 0, Math.cos(this.fYaw)).normalize();
    // 屏幕右方向
    this._right.set(-Math.cos(this.fYaw), 0, Math.sin(this.fYaw)).normalize();
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.freePos.addScaledVector(this._fwd, sp);
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.freePos.addScaledVector(this._fwd, -sp);
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.freePos.addScaledVector(this._right, sp);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.freePos.addScaledVector(this._right, -sp);
    this.freePos.y = THREE.MathUtils.clamp(this.freePos.y, 1.2, 4.2);
    this.collide(this.freePos);
    this.cam.position.copy(this.freePos);
    const d = new THREE.Vector3(
      Math.sin(this.fYaw) * Math.cos(this.fPitch),
      Math.sin(this.fPitch),
      Math.cos(this.fYaw) * Math.cos(this.fPitch)
    );
    this.cam.lookAt(this.freePos.clone().add(d));
  }
}
