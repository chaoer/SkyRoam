import * as THREE from 'three';
import { COLORS } from '../config';
import { assetUrl } from '../data/loader';

interface LandMeta {
  vertexCount: number;
  triangleCount: number;
  coastSegments: number;
  radius: number;
  uvCount?: number;
}

async function fetchBinary(relative: string): Promise<Float32Array> {
  const res = await fetch(assetUrl(relative));
  if (!res.ok) throw new Error(`加载 ${relative} 失败（HTTP ${res.status}）`);
  const buffer = await res.arrayBuffer();
  return new Float32Array(buffer);
}

export interface LandPiece {
  group: THREE.Group;
  dispose: () => void;
}

export async function createLand(): Promise<LandPiece | null> {
  try {
    const metaRes = await fetch(assetUrl('data/geo/land-meta.json'));
    if (!metaRes.ok) throw new Error(`land-meta HTTP ${metaRes.status}`);
    const meta = (await metaRes.json()) as LandMeta;

    const positions = await fetchBinary('data/geo/land-110m.bin');
    if (positions.length < 9) return null;

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    let hasUv = false;
    try {
      const uvs = await fetchBinary('data/geo/land-110m.uv.bin');
      if (uvs.length === (positions.length / 3) * 2) {
        geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        hasUv = true;
      }
    } catch (err) {
      console.warn('[land] UV 数据缺失', err);
    }
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      color: COLORS.land,
      roughness: 0.93,
      metalness: 0.02,
      flatShading: true,
    });

    const textures: THREE.Texture[] = [];
    if (hasUv) {
      const loader = new THREE.TextureLoader();
      loader.load(
        assetUrl('data/geo/land-color.png?v=2'),
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.wrapS = THREE.RepeatWrapping;
          texture.wrapT = THREE.ClampToEdgeWrapping;
          texture.anisotropy = 4;
          material.map = texture;
          material.color.setHex(0xffffff);
          material.needsUpdate = true;
          textures.push(texture);
        },
        undefined,
        (err) => console.warn('[land] 地貌配色加载失败', err),
      );
      loader.load(
        assetUrl('data/geo/relief.png?v=2'),
        (texture) => {
          texture.colorSpace = THREE.NoColorSpace;
          texture.wrapS = THREE.RepeatWrapping;
          texture.wrapT = THREE.ClampToEdgeWrapping;
          texture.anisotropy = 2;
          material.bumpMap = texture;
          material.bumpScale = 0.02;
          material.needsUpdate = true;
          textures.push(texture);
        },
        undefined,
        (err) => console.warn('[land] 起伏贴图加载失败', err),
      );
    }

    const group = new THREE.Group();
    const land = new THREE.Mesh(geometry, material);
    land.name = 'land';
    group.add(land);

    let coast: THREE.LineSegments | null = null;
    try {
      const coastPositions = await fetchBinary('data/geo/coast-110m.bin');
      if (coastPositions.length >= 6) {
        const coastGeometry = new THREE.BufferGeometry();
        coastGeometry.setAttribute('position', new THREE.BufferAttribute(coastPositions, 3));
        const coastMaterial = new THREE.LineBasicMaterial({
          color: COLORS.coast,
          transparent: true,
          opacity: 0.72,
        });
        coast = new THREE.LineSegments(coastGeometry, coastMaterial);
        coast.renderOrder = 1;
        group.add(coast);
      }
    } catch (err) {
      console.warn('[land] 海岸线加载失败', err);
    }

    console.info(
      `[land] ${meta.triangleCount ?? Math.round(positions.length / 9)} 个三角面，` +
        `${meta.coastSegments ?? 0} 段海岸线，UV ${hasUv ? '就绪' : '缺失'}`,
    );

    return {
      group,
      dispose: () => {
        geometry.dispose();
        material.dispose();
        textures.forEach((texture) => texture.dispose());
        if (coast) {
          coast.geometry.dispose();
          (coast.material as THREE.Material).dispose();
        }
      },
    };
  } catch (err) {
    console.warn('[land] 大陆网格不可用，将只显示海洋', err);
    return null;
  }
}
