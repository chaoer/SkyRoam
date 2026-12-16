

/* 轻量轨道控制（无外部依赖） */
class Orbit {
  constructor(camera, dom) {
    this.camera = camera;
    this.dom = dom;
    this.target = new THREE.Vector3(0, 40, 0);
    this.spherical = new THREE.Spherical(120, Math.PI * 0.42, Math.PI * 0.35);
    this.vel = { theta: 0, phi: 0 };
    this.minRadius = 18;
    this.maxRadius = 900;
    this.minPhi = 0.12;
    this.maxPhi = Math.PI * 0.495;
    this.enabled = true;
    this.moving = false;
    this.dragging = null;
    this.last = { x: 0, y: 0 };
    this.pointers = new Map();
    this.lastPinch = 0;
    this.keys = new Set();
    this._bind();
    this.apply();
  }

  _bind() {
    const d = this.dom;
    d.style.touchAction = 'none';
    d.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      d.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 1) {
        this.dragging = e.button === 2 || e.shiftKey ? 'pan' : 'rotate';
        this.last = { x: e.clientX, y: e.clientY };
        this.moving = true;
      } else if (this.pointers.size === 2) {
        this.dragging = null;
        this.lastPinch = this._pointerDistance();
        this.vel.theta = this.vel.phi = 0;
      }
    });
    d.addEventListener('pointermove', (e) => {
      if (!this.enabled || !this.pointers.has(e.pointerId)) return;
      const prev = this.pointers.get(e.pointerId);
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      prev.x = e.clientX;
      prev.y = e.clientY;
      if (this.pointers.size >= 2) {
        const distance = this._pointerDistance();
        if (this.lastPinch && distance) {
          const factor = this.lastPinch / distance;
          this.spherical.radius = clamp(this.spherical.radius * factor, this.minRadius, this.maxRadius);
          this.apply();
        }
        this.lastPinch = distance;
        return;
      }
      if (!this.dragging) return;
      if (this.dragging === 'rotate') {
        this.spherical.theta -= dx * 0.0042;
        this.spherical.phi = clamp(this.spherical.phi - dy * 0.0038, this.minPhi, this.maxPhi);
        this.vel.theta = -dx * 0.0012;
        this.vel.phi = -dy * 0.001;
      } else {
        const scale = this.spherical.radius * 0.0016;
        const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 0);
        const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 1);
        this.target.addScaledVector(right, -dx * scale);
        this.target.addScaledVector(up, dy * scale);
      }
      this.apply();
    });
    const end = (e) => {
      this.pointers.delete(e.pointerId);
      this.lastPinch = 0;
      this.dragging = null;
      if (this.pointers.size === 1) {
        const [point] = this.pointers.values();
        this.last = { x: point.x, y: point.y };
        this.dragging = 'rotate';
      }
    };
    d.addEventListener('pointerup', end);
    d.addEventListener('pointercancel', end);
    d.addEventListener('contextmenu', (e) => e.preventDefault());
    d.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      const k = Math.exp(e.deltaY * 0.0011);
      this.spherical.radius = clamp(this.spherical.radius * k, this.minRadius, this.maxRadius);
      this.moving = true;
      this.apply();
    }, { passive: false });
  }

  _pointerDistance() {
    const [a, b] = this.pointers.values();
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  apply() {
    const p = new THREE.Vector3().setFromSpherical(this.spherical).add(this.target);
    this.camera.position.copy(p);
    this.camera.lookAt(this.target);
  }

  update(dt) {
    if (!this.enabled) return;
    // 惯性
    if (!this.dragging) {
      if (Math.abs(this.vel.theta) > 1e-4) {
        this.spherical.theta += this.vel.theta * dt * 60;
        this.vel.theta *= Math.exp(-3.2 * dt);
      }
      if (Math.abs(this.vel.phi) > 1e-4) {
        this.spherical.phi = clamp(this.spherical.phi + this.vel.phi * dt * 60, this.minPhi, this.maxPhi);
        this.vel.phi *= Math.exp(-3.2 * dt);
      }
    }
    this.apply();
  }

  setTarget(t, keepDistance = true) { this.target.copy(t); this.apply(); }
  setRadius(r) { this.spherical.radius = r; this.apply(); }
}

/* 平滑飞行 */
class Flyer {
  constructor() { this.active = false; this.t = 0; this.dur = 1.6; this.from = null; this.to = null; this.fromT = null; this.toT = null; this.done = null; }
  start(from, to, fromTarget, toTarget, dur = 1.6, done = null) {
    this.active = true; this.t = 0; this.dur = dur;
    this.from = from.clone(); this.to = to.clone();
    this.fromT = fromTarget ? fromTarget.clone() : null;
    this.toT = toTarget ? toTarget.clone() : null;
    this.done = done;
  }
  update(dt, camera, targetVec) {
    if (!this.active) return false;
    this.t = Math.min(1, this.t + dt / this.dur);
    const k = this.t < 0.5 ? 4 * this.t ** 3 : 1 - Math.pow(-2 * this.t + 2, 3) / 2;
    camera.position.lerpVectors(this.from, this.to, k);
    if (this.fromT && this.toT && targetVec) {
      targetVec.lerpVectors(this.fromT, this.toT, k);
      camera.lookAt(targetVec);
    }
    if (this.t >= 1) {
      this.active = false;
      if (this.done) this.done();
      return false;
    }
    return true;
  }
}
