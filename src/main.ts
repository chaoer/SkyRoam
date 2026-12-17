import './styles.css';
import { CAMERA, TIMING, ZOOM_IN_DISTANCE, heroDistance } from './config';
import { Soundtrack, hasOwnAudio } from './audio/soundtrack';
import { Stage } from './core/stage';
import { VisitStore } from './core/store';
import { CameraRig } from './globe/camera';
import { FogLayer } from './globe/fog';
import { createGlobe } from './globe/globe';
import { MarkerLayer } from './globe/markers';
import { createRegionMask, createRegionOutline } from './globe/regions';
import { latLonToVector3 } from './data/geo';
import { loadAdminRegions, loadManifest, loadRegionPolygons } from './data/loader';
import { SearchIndex } from './data/search';
import type { SearchHit } from './data/search';
import type {
  AdminRegionsFile,
  RegionNode,
  RegionPolygon,
  RegionPolygonsFile,
  SceneManifest,
  SceneRecord,
} from './data/types';
import { Portal } from './portal/portal';
import { Warp } from './transition/warp';
import { Destinations } from './ui/destinations';
import { Hud, type CrumbItem } from './ui/hud';
import { Picker } from './ui/picker';
import { SearchUI } from './ui/search';
import { showFallback } from './ui/fallback';
import { showToast } from './ui/toast';
import { SoundControl } from './ui/sound';

function byId<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

async function boot(): Promise<void> {
  const intro = byId<HTMLDivElement>('intro');
  const statusEl = byId<HTMLDivElement>('intro-status');
  const markersRoot = byId<HTMLDivElement>('markers');

  // 配乐尽早创建：首次点击/按键后解锁，开场跳过的那一下就能自然接上音乐。
  const soundtrack = new Soundtrack();
  const soundControl = new SoundControl(soundtrack);

  let manifest: SceneManifest;
  let admin: AdminRegionsFile;
  let regionPolygons: RegionPolygonsFile;
  try {
    [manifest, admin, regionPolygons] = await Promise.all([
      loadManifest(),
      loadAdminRegions(),
      loadRegionPolygons().catch(
        () => ({ regions: {}, sceneRegions: {} }) as RegionPolygonsFile,
      ),
    ]);
  } catch (err) {
    console.error(err);
    statusEl.textContent = '世界数据加载失败，请刷新重试';
    return;
  }

  if (manifest.scenes.length === 0) {
    statusEl.textContent = '还没有可云游的场景，请先添加场景资源';
  } else {
    statusEl.textContent = `已收录 ${manifest.scenes.length} 个景点，正在铺开世界…`;
  }

  let stage: Stage;
  try {
    stage = new Stage(byId<HTMLDivElement>('stage'));
  } catch (err) {
    console.error(err);
    showFallback(manifest, '当前浏览器无法创建 WebGL 上下文。');
    return;
  }

  const rig = new CameraRig(stage.camera, stage.renderer.domElement);
  const globe = await createGlobe(stage.scene);
  // 桌面端让整颗地球完整入画；窄屏按横向视场自动拉远，避免裁掉地球。
  const hero = Math.max(3.35, heroDistance(window.innerWidth, window.innerHeight, 0.96));
  let currentHero = hero;

  const fog = new FogLayer(stage.scene);
  const store = new VisitStore();
  const warp = new Warp(byId<HTMLCanvasElement>('warp'));

  const sceneMap = new Map(manifest.scenes.map((scene) => [scene.id, scene]));
  let destinations: Destinations | null = null;

  let regionOutline: ReturnType<typeof createRegionOutline> = null;
  let currentBreadcrumb: CrumbItem[] = [{ label: '中国' }, { label: '湖北省' }, { label: '武汉市' }];
  let breadcrumbBeforeScene = currentBreadcrumb;

  const visitedScenes = (): SceneRecord[] => manifest.scenes.filter((s) => store.has(s.id));

  const portal = new Portal({
    stage,
    rig,
    warp,
    onOpened: (scene) => {
      breadcrumbBeforeScene = currentBreadcrumb;
      setBreadcrumbForScene(scene);
      // 自带环境音的场景让位，避免两层风声叠在一起。
      const ownAudio = hasOwnAudio(scene.id);
      soundtrack.setSceneSilent(ownAudio);
      soundControl.setSceneHasOwnAudio(ownAudio);
    },
    onClosed: () => {
      soundtrack.setSceneSilent(false);
      soundControl.setSceneHasOwnAudio(false);
      hud.setBreadcrumb(breadcrumbBeforeScene);
      markersRoot.focus?.({ preventScroll: true });
    },
  });

  // 横竖屏切换 / 窗口缩放时，如果用户仍停在主屏构图距离，就重新把整颗地球装回画面。
  window.addEventListener('resize', () => {
    const nextHero = Math.max(3.35, heroDistance(window.innerWidth, window.innerHeight, 0.96));
    if (!portal.isOpen && !rig.isFlying && Math.abs(rig.distance - currentHero) < 0.4) {
      stage.camera.position.setLength(nextHero);
      rig.controls.update();
    }
    currentHero = nextHero;
  });

  const picker = new Picker({
    onSelect: (scene) => {
      void enterScene(scene, { fly: true });
    },
  });

  async function enterScene(scene: SceneRecord, options: { fly?: boolean } = {}): Promise<void> {
    if (portal.isOpen) return;
    picker.close();
    const fly = options.fly ?? true;
    // 记住点击前的视角；返回时回到这里，能立即看到被驱散的迷雾。
    const savedPose = stage.camera.position.clone();
    if (fly && rig.distance > 1.45 && !reduceMotion) {
      await rig.flyTo(scene.coords.lat, scene.coords.lon, 1.26, 950);
    }
    try {
      await portal.open(scene, { pushHistory: true, restorePose: savedPose });
    } catch (err) {
      console.error(err);
      showToast('场景打开失败，请稍后重试');
      return;
    }
    if (!portal.isOpen) return;
    store.mark(scene.id);
    updateFogVisited(true);
    setBreadcrumbForScene(scene);
    destinations?.refresh();
  }

  function chainFor(target: RegionNode): RegionNode[] {
    const walk = (nodes: RegionNode[], trail: RegionNode[]): RegionNode[] | null => {
      for (const node of nodes) {
        const next = [...trail, node];
        if (node === target) return next;
        const found = walk(node.children, next);
        if (found) return found;
      }
      return null;
    };
    return walk(manifest.facets.tree, []) ?? [target];
  }

  function setBreadcrumbForScene(scene: SceneRecord): void {
    const items = scene.adminNames.zh.slice(0, 3).map((label) => ({ label }));
    currentBreadcrumb = items;
    hud.setBreadcrumb(items);
  }

  function setHomeBreadcrumb(): void {
    setBreadcrumb([{ label: '中国' }, { label: '湖北省' }, { label: '武汉市' }]);
  }

  async function focusRegion(node: RegionNode): Promise<void> {
    const distance =
      node.level === 'continent'
        ? ZOOM_IN_DISTANCE[0]
        : node.level === 'country'
          ? ZOOM_IN_DISTANCE[1]
          : node.level === 'province'
            ? ZOOM_IN_DISTANCE[2]
            : ZOOM_IN_DISTANCE[3];
    const items = chainFor(node).map((n) => ({ label: n.name.zh, node: n }));
    setBreadcrumb(items);
    await rig.flyTo(
      node.centroid.lat,
      node.centroid.lon,
      distance,
      reduceMotion ? 260 : TIMING.flight,
    );
  }

  async function focusCountry(hit: SearchHit): Promise<void> {
    setBreadcrumb([{ label: hit.title }]);
    await rig.flyTo(hit.centroid.lat, hit.centroid.lon, 2.05, reduceMotion ? 260 : TIMING.flight);
    showToast(`${hit.title} · 这片区域尚未探索`);
  }

  const index = new SearchIndex(manifest.scenes, manifest.facets.tree, admin.countries);
  const search = new SearchUI(index, {
    onScene: (hit) => {
      if (hit.scene) void enterScene(hit.scene, { fly: true });
    },
    onRegion: (hit) => {
      if (hit.node) void focusRegion(hit.node);
    },
    onCountry: (hit) => {
      void focusCountry(hit);
    },
  });

  const hud = new Hud({
    onReset: () => {
      store.reset();
      setHomeBreadcrumb();
      updateFogVisited(false);
      destinations?.refresh();
      showToast('探索进度已重置，迷雾重新聚拢');
    },
    onCrumb: (node) => {
      void focusRegion(node);
    },
  });

  function setBreadcrumb(items: CrumbItem[]): void {
    currentBreadcrumb = items;
    hud.setBreadcrumb(items);
  }

  destinations = new Destinations(manifest, {
    onSelect: (scene) => {
      void enterScene(scene, { fly: true });
    },
    isVisited: (id) => store.has(id),
  });

  function updateFogVisited(animate = false): void {
    const visited = visitedScenes();
    const keys = new Set<string>();
    for (const scene of visited) {
      const key = regionPolygons.sceneRegions[scene.id];
      if (key) keys.add(key);
    }
    const regions = [...keys]
      .map((key) => regionPolygons.regions[key])
      .filter((region): region is RegionPolygon => Boolean(region));

    fog.setRegionMask(createRegionMask(regions), animate);

    if (regionOutline) {
      globe.group.remove(regionOutline);
      regionOutline.geometry.dispose();
      (regionOutline.material as { dispose: () => void }).dispose();
      regionOutline = null;
    }
    if (regions.length) {
      const outline = createRegionOutline(regions);
      if (outline) {
        globe.group.add(outline);
        regionOutline = outline;
      }
    }

    hud.setProgress(visited.length, manifest.scenes.length);
  }

  const markers = new MarkerLayer(
    markersRoot,
    manifest,
    {
      onScene: (scene) => {
        void enterScene(scene);
      },
      onRegion: (node) => {
        void focusRegion(node);
      },
      onGroup: (x, y, scenes) => {
        search.close();
        picker.show(x, y, scenes);
      },
    },
    (id) => store.has(id),
  );

  markersRoot.style.opacity = '0';
  updateFogVisited(false);

  const params = new URLSearchParams(window.location.search);
  const skipCinematic = params.get('intro') === 'off';
  if (params.get('fog') === 'off') fog.setEnabled(false);
  if (params.get('sheet') === '1') {
    window.setTimeout(() => destinations?.show(), 700);
  }
  (window as Window & { __skyroam?: unknown }).__skyroam = {
    stage,
    rig,
    fog,
    markers,
    store,
    manifest,
    regionPolygons,
    picker,
    search: index,
    sound: soundtrack,
    soundControl,
  };

  stage.onFrame((_dt, elapsed, now) => {
    rig.update(now);
    globe.update(elapsed);
    fog.update(elapsed, rig.distance);
    markers.update(stage.camera, now);
  });
  stage.start();

  if (skipCinematic) {
    intro.classList.add('done');
    document.body.classList.add('ready');
    markersRoot.style.opacity = '1';
    rig.setPose(
      latLonToVector3(
        CAMERA.introTarget.lat,
        CAMERA.introTarget.lon,
        hero,
      ),
    );
    fog.setOpacity(1);
  } else {
    // 开场：从深空拉近到中国上空，穿雾而入，不驱散迷雾。
    const introDuration = reduceMotion ? TIMING.introReduced : TIMING.intro;
    const flight = rig.flyTo(
      CAMERA.introTarget.lat,
      CAMERA.introTarget.lon,
      hero,
      introDuration,
    );
    window.setTimeout(
      () => {
        intro.classList.add('done');
        document.body.classList.add('ready');
        // 等开场遮罩淡出后再让光点浮现，避免透过半透明开场层看到一团标记。
        window.setTimeout(() => {
          markersRoot.style.opacity = '1';
        }, reduceMotion ? 120 : 950);
      },
      reduceMotion ? 180 : 700,
    );

    let skipped = false;
    const skipIntro = (): void => {
      if (skipped) return;
      skipped = true;
      rig.skipFlight();
      intro.classList.add('done');
      document.body.classList.add('ready');
      markersRoot.style.opacity = '1';
    };
    window.addEventListener('pointerdown', skipIntro, { once: true, passive: true });
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape' || event.key === ' ') skipIntro();
      },
      { once: true },
    );

    await flight;
    markersRoot.style.opacity = '1';
  }

  stage.renderer.domElement.addEventListener('webglcontextlost', (event: Event) => {
    event.preventDefault();
    stage.pause();
    showFallback(manifest, '图形上下文已丢失。');
  });

  // 深链：#/scene/{id}
  const match = /^#\/scene\/([a-z0-9-]+)$/.exec(window.location.hash);
  if (match) {
    const scene = sceneMap.get(match[1]);
    if (scene) {
      rig.setPose(latLonToVector3(scene.coords.lat, scene.coords.lon, 2.2));
      await enterScene(scene, { fly: false });
    } else {
      showToast('未找到该景点，已停留在主站');
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }
}

boot().catch((err) => {
  console.error(err);
  const status = document.getElementById('intro-status');
  if (status) status.textContent = '启动失败，请刷新页面重试';
});
