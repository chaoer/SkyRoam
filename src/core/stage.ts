import * as THREE from 'three';
import { CAMERA, COLORS } from '../config';

type FrameCallback = (dt: number, elapsed: number, now: number) => void;

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly container: HTMLElement;
  private callbacks: FrameCallback[] = [];
  private last = performance.now();
  private elapsed = 0;
  private active = false;

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(COLORS.bg, 1);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(COLORS.bg);

    this.camera = new THREE.PerspectiveCamera(
      CAMERA.fov,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      CAMERA.near,
      CAMERA.far,
    );
    this.camera.position.set(0, 0, CAMERA.startDistance);
    this.camera.lookAt(0, 0, 0);

    window.addEventListener('resize', this.onResize);
  }

  private onResize = (): void => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
  };

  onFrame(cb: FrameCallback): void {
    this.callbacks.push(cb);
  }

  start(): void {
    if (this.active) return;
    this.active = true;
    this.last = performance.now();
    this.renderer.setAnimationLoop(this.tick);
  }

  pause(): void {
    if (!this.active) return;
    this.active = false;
    this.renderer.setAnimationLoop(null);
  }

  resume(): void {
    if (this.active) return;
    this.active = true;
    this.last = performance.now();
    this.renderer.setAnimationLoop(this.tick);
  }

  get isRunning(): boolean {
    return this.active;
  }

  private tick = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.elapsed += dt;
    for (const cb of this.callbacks) cb(dt, this.elapsed, now);
    this.renderer.render(this.scene, this.camera);
  };
}
