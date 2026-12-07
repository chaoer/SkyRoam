import * as THREE from 'three';
import { POI_CLUSTER_KM, POI_SCREEN_PAD_PX } from '../config';
import { horizonDot, latLonToVector3, smoothstep } from '../data/geo';
import { assetUrl } from '../data/loader';
import type { ScreenMarker } from '../data/lod';
import { clusterScenesByDistance, levelIndexForDistance, mergeOverlappingMarkers } from '../data/lod';
import type { RegionNode, SceneManifest, SceneRecord } from '../data/types';

export interface MarkerHandlers {
  onScene: (scene: SceneRecord) => void;
  onRegion: (node: RegionNode) => void;
  onGroup: (x: number, y: number, scenes: SceneRecord[]) => void;
}

interface MarkerEl {
  el: HTMLButtonElement;
  count: HTMLElement;
  label: HTMLElement;
  thumb: HTMLImageElement | null;
  handler: () => void;
  lastSeen: number;
}

interface Projected {
  x: number;
  y: number;
  visible: boolean;
}

interface SceneNode {
  id: string;
  lat: number;
  lon: number;
  cityKey: string;
  scene: SceneRecord;
}

interface LeafEntry {
  key: string;
  x: number;
  y: number;
  alpha: number;
  scenes: SceneRecord[];
}

interface PendingMarker {
  key: string;
  kind: 'cluster' | 'point';
  x: number;
  y: number;
  alpha: number;
  count: string;
  label: string;
  visited: boolean;
  thumbUrl: string | null;
  handler: () => void;
  dotRadius: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const LEVEL_ORDER: Record<string, number> = {
  continent: 0,
  country: 1,
  province: 2,
  city: 3,
};

function overlaps(a: Rect, b: Rect, pad: number): boolean {
  return (
    a.x < b.x + b.w + pad &&
    a.x + a.w + pad > b.x &&
    a.y < b.y + b.h + pad &&
    a.y + a.h + pad > b.y
  );
}

export class MarkerLayer {
  private levels: RegionNode[][] = [[], [], [], []];
  private elements = new Map<string, MarkerEl>();
  private scenes: SceneRecord[] = [];
  private sceneById = new Map<string, SceneRecord>();
  private clusters: SceneNode[][] = [];
  private lastUpdate = 0;
  private frame = 0;
  private enabled = true;

  constructor(
    private container: HTMLElement,
    manifest: SceneManifest,
    private handlers: MarkerHandlers,
    private isVisited: (id: string) => boolean,
  ) {
    this.scenes = manifest.scenes;
    for (const scene of manifest.scenes) this.sceneById.set(scene.id, scene);
    this.flatten(manifest.facets.tree, 0);
    this.clusters = clusterScenesByDistance(
      manifest.scenes.map((scene) => ({
        id: scene.id,
        lat: scene.coords.lat,
        lon: scene.coords.lon,
        cityKey: `${scene.admin.continent}/${scene.admin.countryISO}/${scene.admin.province}/${scene.admin.city}`,
        scene,
      })),
      POI_CLUSTER_KM,
    );
  }

  private flatten(nodes: RegionNode[], depth: number): void {
    for (const node of nodes) {
      const level = LEVEL_ORDER[node.level] ?? depth;
      if (node.sceneCount > 0 && level < 4) this.levels[level].push(node);
      this.flatten(node.children, depth + 1);
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.container.style.opacity = enabled ? '1' : '0';
  }

  update(camera: THREE.PerspectiveCamera, now: number): void {
    if (!this.enabled) return;
    if (now - this.lastUpdate < 90) return;
    this.lastUpdate = now;
    this.frame += 1;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const distance = camera.position.length();
    const level = levelIndexForDistance(distance);
    const camDir = camera.position.clone().normalize();
    const horizon = horizonDot(distance);
    const used = new Set<string>();
    const pending: PendingMarker[] = [];

    if (level < 4) {
      for (const node of this.levels[level]) {
        const key = `r:${node.id}:${node.level}`;
        const pos = latLonToVector3(node.centroid.lat, node.centroid.lon, 1.003);
        const dot = pos.clone().normalize().dot(camDir);
        const alpha = smoothstep(horizon, horizon + 0.08, dot);
        if (alpha <= 0.02) continue;
        const p = this.project(camera, pos, width, height);
        if (!p.visible) continue;
        used.add(key);
        const visited = node.sceneIds.every((id) => this.isVisited(id));
        const firstScene = this.sceneById.get(node.sceneIds[0]);
        pending.push({
          key,
          kind: 'cluster',
          x: p.x,
          y: p.y,
          alpha,
          count: node.sceneCount > 1 ? String(node.sceneCount) : '',
          label: node.name.zh,
          visited,
          thumbUrl: firstScene?.thumbPath ? assetUrl(firstScene.thumbPath) : null,
          handler: () => this.handlers.onRegion(node),
          dotRadius: 26,
        });
      }
    } else {
      const projected = new Map<string, { x: number; y: number; alpha: number }>();
      for (const scene of this.scenes) {
        const pos = latLonToVector3(scene.coords.lat, scene.coords.lon, 1.003);
        const dot = pos.clone().normalize().dot(camDir);
        const alpha = smoothstep(horizon, horizon + 0.06, dot);
        if (alpha <= 0.02) continue;
        const p = this.project(camera, pos, width, height);
        if (!p.visible) continue;
        projected.set(scene.id, { x: p.x, y: p.y, alpha });
      }

      // 同城景点按地理距离聚类：≤20km 合成一个多点簇（黑洞环），更远的单独显示为 POI。
      const entries: ScreenMarker<LeafEntry>[] = [];
      for (const cluster of this.clusters) {
        const visible = cluster.filter((node) => projected.has(node.id));
        if (!visible.length) continue;
        const anchor = projected.get(visible[0].id)!;
        const scenes = cluster.map((node) => node.scene);
        const key = `c:${cluster.map((node) => node.id).join('|')}`;
        const multi = scenes.length > 1;
        // 视觉包围盒：多点簇为 52px 圆章；单点为缩略卡（72×46，圆点上方）或仅圆点。
        const rect = multi
          ? { x: anchor.x - 26, y: anchor.y - 26, w: 52, h: 52 }
          : scenes[0].thumbPath
            ? { x: anchor.x - 36, y: anchor.y - 66, w: 72, h: 80 }
            : { x: anchor.x - 14, y: anchor.y - 14, w: 28, h: 28 };
        const alpha = Math.max(...visible.map((node) => projected.get(node.id)!.alpha));
        entries.push({ key, rect, item: { key, x: anchor.x, y: anchor.y, alpha, scenes } });
      }

      // 屏幕像素约束：视觉盒子仍相交（或间隙不足）的簇先合并，避免缩略卡叠在一起。
      for (const group of mergeOverlappingMarkers(entries, POI_SCREEN_PAD_PX)) {
        const scenes = group.flatMap((entry) => entry.scenes);
        const multi = scenes.length > 1;
        const anchor = group[0];
        const key = `m:${group.map((entry) => entry.key).join('+')}`;
        used.add(key);
        const alpha = Math.max(...group.map((entry) => entry.alpha));
        const visited = scenes.some((scene) => this.isVisited(scene.id));
        pending.push({
          key,
          kind: multi ? 'cluster' : 'point',
          x: anchor.x,
          y: anchor.y,
          alpha,
          count: multi ? String(scenes.length) : '',
          label: multi ? `${scenes.length} 个景点` : scenes[0].name.zh,
          visited,
          thumbUrl: scenes[0].thumbPath ? assetUrl(scenes[0].thumbPath) : null,
          handler: () => {
            if (multi) this.handlers.onGroup(anchor.x, anchor.y, scenes);
            else this.handlers.onScene(scenes[0]);
          },
          dotRadius: multi ? 26 : 12,
        });
      }
    }

    for (const item of pending) {
      const marker = this.ensure(item.key, item.kind);
      marker.handler = item.handler;
      marker.el.onclick = () => marker.handler();
      this.place(
        marker,
        item.x,
        item.y,
        item.alpha,
        item.count,
        item.label,
        item.visited,
        item.thumbUrl,
      );
    }
    this.placeLabels(pending);

    for (const [key, marker] of this.elements) {
      if (used.has(key)) {
        marker.lastSeen = this.frame;
        continue;
      }
      marker.el.classList.add('hidden');
      if (this.frame - marker.lastSeen > 8) {
        marker.el.remove();
        this.elements.delete(key);
      }
    }
  }

  /**
   * 简单标签避让：下方 → 上方 → 右侧 → 左侧，全被占用则暂时收起，
   * 悬停/聚焦时再显示。避免省层级在华东挤成一团。
   */
  private placeLabels(pending: PendingMarker[]): void {
    const labelHeight = 22;
    const pad = 6;
    const dotRects = pending.map((item) => ({
      x: item.x - item.dotRadius,
      y: item.y - item.dotRadius,
      w: item.dotRadius * 2,
      h: item.dotRadius * 2,
    }));
    const usedRects: Rect[] = [];

    for (let index = 0; index < pending.length; index += 1) {
      const item = pending[index];
      const marker = this.elements.get(item.key);
      if (!marker) continue;
      const width = Math.min(230, item.label.length * 13.5 + 24);
      const offset = item.kind === 'cluster' ? 32 : 20;
      const candidates: { cls: string; rect: Rect }[] = [
        {
          cls: '',
          rect: { x: item.x - width / 2, y: item.y + offset, w: width, h: labelHeight },
        },
      ];
      if (item.kind === 'cluster') {
        candidates.push({
          cls: 'label-top',
          rect: { x: item.x - width / 2, y: item.y - offset - labelHeight, w: width, h: labelHeight },
        });
      }
      candidates.push(
        {
          cls: 'label-right',
          rect: {
            x: item.x + item.dotRadius + 10,
            y: item.y - labelHeight / 2,
            w: width,
            h: labelHeight,
          },
        },
        {
          cls: 'label-left',
          rect: {
            x: item.x - item.dotRadius - 10 - width,
            y: item.y - labelHeight / 2,
            w: width,
            h: labelHeight,
          },
        },
      );

      marker.el.classList.remove('label-top', 'label-right', 'label-left', 'label-hide');
      let chosen: { cls: string; rect: Rect } | null = null;
      for (const candidate of candidates) {
        const hitsDot = dotRects.some((rect, dotIndex) => dotIndex !== index && overlaps(candidate.rect, rect, pad));
        const hitsLabel = usedRects.some((rect) => overlaps(candidate.rect, rect, pad));
        if (!hitsDot && !hitsLabel) {
          chosen = candidate;
          break;
        }
      }
      if (!chosen) {
        marker.el.classList.add('label-hide');
        continue;
      }
      if (chosen.cls) marker.el.classList.add(chosen.cls);
      usedRects.push(chosen.rect);
    }
  }

  private ensure(key: string, kind: 'cluster' | 'point'): MarkerEl {
    const existing = this.elements.get(key);
    if (existing) return existing;

    const el = document.createElement('button');
    el.type = 'button';
    el.className = `marker ${kind}`;
    const dot = document.createElement('span');
    dot.className = 'mk-dot';
    const count = document.createElement('em');
    dot.appendChild(count);
    const label = document.createElement('span');
    label.className = 'mk-label';

    let thumb: HTMLImageElement | null = null;
    if (kind === 'point') {
      thumb = document.createElement('img');
      thumb.className = 'mk-thumb';
      thumb.alt = '';
      thumb.decoding = 'async';
      thumb.loading = 'lazy';
      thumb.hidden = true;
      el.appendChild(thumb);
    } else {
      thumb = document.createElement('img');
      thumb.className = 'mk-cluster-img';
      thumb.alt = '';
      thumb.decoding = 'async';
      thumb.loading = 'lazy';
      thumb.hidden = true;
      dot.appendChild(thumb);
    }
    el.append(dot, label);

    this.container.appendChild(el);
    const marker: MarkerEl = {
      el,
      count,
      label,
      thumb,
      handler: () => {},
      lastSeen: this.frame,
    };
    this.elements.set(key, marker);
    return marker;
  }

  private place(
    marker: MarkerEl,
    x: number,
    y: number,
    alpha: number,
    count: string,
    label: string,
    visited: boolean,
    thumbUrl: string | null = null,
  ): void {
    marker.el.classList.remove('hidden');
    marker.el.style.setProperty('--x', `${x.toFixed(1)}px`);
    marker.el.style.setProperty('--y', `${y.toFixed(1)}px`);
    marker.el.style.setProperty('--o', alpha.toFixed(3));
    marker.count.textContent = count;
    marker.label.textContent = label;
    marker.el.setAttribute(
      'aria-label',
      count ? `${label}，${count} 个景点` : label,
    );
    marker.el.classList.toggle('visited', visited);
    if (marker.thumb) {
      if (thumbUrl) {
        if (marker.thumb.getAttribute('src') !== thumbUrl) marker.thumb.src = thumbUrl;
        marker.thumb.hidden = false;
      } else {
        marker.thumb.hidden = true;
      }
    }
  }

  private project(
    camera: THREE.PerspectiveCamera,
    pos: THREE.Vector3,
    width: number,
    height: number,
  ): Projected {
    const ndc = pos.clone().project(camera);
    const visible =
      ndc.z > -1 &&
      ndc.z < 1 &&
      ndc.x > -1.1 &&
      ndc.x < 1.1 &&
      ndc.y > -1.1 &&
      ndc.y < 1.1;
    return {
      x: (ndc.x * 0.5 + 0.5) * width,
      y: (-ndc.y * 0.5 + 0.5) * height,
      visible,
    };
  }
}
