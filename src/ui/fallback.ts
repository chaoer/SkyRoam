import { assetUrl } from '../data/loader';
import type { SceneManifest } from '../data/types';

/** WebGL 不可用时的静态景点列表。 */
export function showFallback(manifest: SceneManifest | null, message: string): void {
  const root = document.getElementById('fallback');
  if (!root) return;
  root.textContent = '';

  const title = document.createElement('h1');
  title.textContent = 'SkyRoam 云游 · 景点列表';
  const subtitle = document.createElement('p');
  subtitle.textContent = `${message} 你仍然可以直接打开任意景点场景。`;

  const hint = document.createElement('p');
  hint.className = 'fallback-hint';
  hint.textContent =
    '常见原因：同时打开的 3D 场景标签过多、浏览器硬件加速被关闭，或 GPU 进程异常。' +
    '请先关闭其它 3D 页面与重复的景点标签，再点「重试」；仍失败可重启浏览器，或在设置中开启硬件加速。';

  const actions = document.createElement('div');
  actions.className = 'fallback-actions';
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'ghost-btn';
  retry.textContent = '重试';
  retry.addEventListener('click', () => window.location.reload());
  const note = document.createElement('span');
  note.className = 'fallback-note';
  note.textContent = '下面仍可直接打开单个景点；建议一次只开一个 3D 场景';
  actions.append(retry, note);

  root.append(title, subtitle, hint, actions);

  if (manifest?.scenes.length) {
    const grid = document.createElement('div');
    grid.className = 'fallback-grid';
    for (const scene of manifest.scenes) {
      const card = document.createElement('a');
      card.className = 'fallback-card';
      card.href = assetUrl(scene.entryPath);
      card.target = '_blank';
      card.rel = 'noopener';
      if (scene.thumbPath) {
        const img = document.createElement('img');
        img.src = assetUrl(scene.thumbPath);
        img.alt = '';
        img.loading = 'lazy';
        card.appendChild(img);
      }
      const body = document.createElement('div');
      const name = document.createElement('strong');
      name.textContent = scene.name.zh;
      const meta = document.createElement('span');
      meta.textContent = scene.adminNames.zh.slice(0, 4).join(' / ');
      body.append(name, meta);
      card.appendChild(body);
      grid.appendChild(card);
    }
    root.appendChild(grid);
  }

  root.classList.remove('hidden');
  document.getElementById('hud')?.classList.add('hidden');
  document.getElementById('markers')?.classList.add('hidden');
  document.getElementById('hint')?.classList.add('hidden');
  const intro = document.getElementById('intro');
  intro?.classList.add('done');
}
