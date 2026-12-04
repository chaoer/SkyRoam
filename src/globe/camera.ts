import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CAMERA, TIMING } from '../config';
import { latLonToVector3 } from '../data/geo';

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function slerpDirection(a: THREE.Vector3, b: THREE.Vector3, t: number): THREE.Vector3 {
  const angle = a.angleTo(b);
  if (angle < 1e-5) return a.clone().lerp(b, t).normalize();
  const sin = Math.sin(angle);
  const wa = Math.sin((1 - t) * angle) / sin;
  const wb = Math.sin(t * angle) / sin;
  return a.clone().multiplyScalar(wa).add(b.clone().multiplyScalar(wb)).normalize();
}

interface Flight {
  fromDir: THREE.Vector3;
  toDir: THREE.Vector3;
  fromDist: number;
  toDist: number;
  start: number;
  duration: number;
  resolve: () => void;
}

export class CameraRig {
  readonly controls: OrbitControls;
  private flight: Flight | null = null;

  constructor(
    private camera: THREE.PerspectiveCamera,
    dom: HTMLElement,
  ) {
    this.controls = new OrbitControls(camera, dom);
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.rotateSpeed = 0.42;
    this.controls.zoomSpeed = 0.85;
    this.controls.minDistance = CAMERA.minDistance;
    this.controls.maxDistance = CAMERA.maxDistance;
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  get distance(): number {
    return this.camera.position.length();
  }

  get isFlying(): boolean {
    return this.flight !== null;
  }

  flyTo(
    lat: number,
    lon: number,
    distance: number,
    duration: number = TIMING.flight,
  ): Promise<void> {
    this.finishFlight();
    const fromDir = this.camera.position.clone().normalize();
    const toDir = latLonToVector3(lat, lon, 1).normalize();
    return new Promise<void>((resolve) => {
      this.controls.enabled = false;
      this.flight = {
        fromDir,
        toDir,
        fromDist: this.camera.position.length(),
        toDist: distance,
        start: performance.now(),
        duration: Math.max(1, duration),
        resolve,
      };
    });
  }

  skipFlight(): void {
    if (!this.flight) return;
    const flight = this.flight;
    this.camera.position.copy(flight.toDir).multiplyScalar(flight.toDist);
    this.camera.lookAt(0, 0, 0);
    this.flight = null;
    this.controls.enabled = true;
    this.controls.update();
    flight.resolve();
  }

  update(now: number): void {
    if (!this.flight) {
      this.controls.update();
      return;
    }
    const flight = this.flight;
    const t = Math.min(1, Math.max(0, (now - flight.start) / flight.duration));
    const eased = easeInOutCubic(t);
    const dir = slerpDirection(flight.fromDir, flight.toDir, eased);
    const dist = flight.fromDist + (flight.toDist - flight.fromDist) * eased;
    this.camera.position.copy(dir.multiplyScalar(dist));
    this.camera.lookAt(0, 0, 0);
    if (t >= 1) {
      this.flight = null;
      this.controls.enabled = true;
      this.controls.update();
      flight.resolve();
    }
  }

  setPose(position: THREE.Vector3): void {
    this.flight = null;
    this.camera.position.copy(position);
    this.controls.target.set(0, 0, 0);
    this.controls.enabled = true;
    this.controls.update();
  }

  private finishFlight(): void {
    if (!this.flight) return;
    const flight = this.flight;
    this.flight = null;
    this.controls.enabled = true;
    flight.resolve();
  }
}
