import * as THREE from 'three';
import { assetUrl } from '../data/loader';

interface BorderLayer {
  file: string;
  color: number;
  opacity: number;
  renderOrder: number;
}

const LAYERS: BorderLayer[] = [
  { file: 'data/geo/world-borders.bin', color: 0x3f5f51, opacity: 0.32, renderOrder: 4 },
  { file: 'data/geo/china-provinces.bin', color: 0x2f5f4a, opacity: 0.62, renderOrder: 6 },
  { file: 'data/geo/china-outline.bin', color: 0x0f402e, opacity: 0.95, renderOrder: 7 },
];

async function loadLayer(layer: BorderLayer): Promise<THREE.LineSegments | null> {
  try {
    const res = await fetch(assetUrl(layer.file));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const positions = new Float32Array(await res.arrayBuffer());
    if (positions.length < 6) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.LineBasicMaterial({
      color: layer.color,
      transparent: true,
      opacity: layer.opacity,
      depthWrite: false,
    });
    const mesh = new THREE.LineSegments(geometry, material);
    mesh.renderOrder = layer.renderOrder;
    mesh.frustumCulled = false;
    return mesh;
  } catch (err) {
    console.warn(`[borders] ${layer.file} 加载失败`, err);
    return null;
  }
}

export async function createBorders(): Promise<THREE.Group | null> {
  const layers = await Promise.all(LAYERS.map(loadLayer));
  const group = new THREE.Group();
  for (const layer of layers) if (layer) group.add(layer);
  return group.children.length ? group : null;
}
