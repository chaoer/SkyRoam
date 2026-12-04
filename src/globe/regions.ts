import * as THREE from 'three';
import { latLonToVector3 } from '../data/geo';
import type { RegionPolygon } from '../data/types';

const MASK_WIDTH = 4096;
const MASK_HEIGHT = 2048;
const OUTLINE_RADIUS = 1.0068;

function traceRegionPath(
  ctx: CanvasRenderingContext2D,
  region: RegionPolygon,
  width: number,
  height: number,
): void {
  for (const polygon of region.polygons) {
    ctx.beginPath();
    for (const ring of polygon) {
      ring.forEach(([lon, lat], index) => {
        const x = ((lon + 180) / 360) * width;
        // DataTexture 的 v=0 对应数据首行；这里把南半球放首行，北半球放末行。
        const y = ((lat + 90) / 180) * height;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
    }
    ctx.fill('evenodd');
  }
}

/**
 * 用真实行政区矢量绘制高分辨率 R8 遮罩。
 * 羽化边缘 + 线性过滤，避免 ID 贴图放大后的锯齿；DataTexture 内存约 8MB。
 */
export function createRegionMask(regions: RegionPolygon[]): THREE.DataTexture | null {
  if (!regions.length) return null;
  const canvas = document.createElement('canvas');
  canvas.width = MASK_WIDTH;
  canvas.height = MASK_HEIGHT;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, MASK_WIDTH, MASK_HEIGHT);
  ctx.filter = 'blur(2.5px)';
  ctx.fillStyle = '#fff';
  for (const region of regions) {
    traceRegionPath(ctx, region, MASK_WIDTH, MASK_HEIGHT);
  }

  const image = ctx.getImageData(0, 0, MASK_WIDTH, MASK_HEIGHT).data;
  const data = new Uint8Array(MASK_WIDTH * MASK_HEIGHT);
  for (let i = 0, j = 0; i < image.length; i += 4, j += 1) {
    data[j] = image[i];
  }

  const texture = new THREE.DataTexture(
    data,
    MASK_WIDTH,
    MASK_HEIGHT,
    THREE.RedFormat,
    THREE.UnsignedByteType,
  );
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

/** 已探索行政区的金色边界，形状与遮罩使用同一份矢量数据。 */
export function createRegionOutline(regions: RegionPolygon[]): THREE.LineSegments | null {
  const positions: number[] = [];
  for (const region of regions) {
    for (const polygon of region.polygons) {
      for (const ring of polygon) {
        for (let i = 0; i < ring.length; i += 1) {
          const [lon1, lat1] = ring[i];
          const [lon2, lat2] = ring[(i + 1) % ring.length];
          if (lon1 === lon2 && lat1 === lat2) continue;
          const a = latLonToVector3(lat1, lon1, OUTLINE_RADIUS);
          const b = latLonToVector3(lat2, lon2, OUTLINE_RADIUS);
          positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
      }
    }
  }
  if (!positions.length) return null;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.LineBasicMaterial({
    color: 0xffd27a,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(geometry, material);
  lines.renderOrder = 8;
  lines.frustumCulled = false;
  return lines;
}
