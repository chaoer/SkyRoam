import type { SoundState, Soundtrack } from '../audio/soundtrack';
import { showToast } from './toast';

/** 把配乐状态同步到主站 HUD 与场景内的小喇叭按钮。 */
export class SoundControl {
  private readonly buttons: HTMLButtonElement[];

  constructor(private readonly soundtrack: Soundtrack) {
    this.buttons = ['sound-toggle', 'portal-sound']
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLButtonElement => el instanceof HTMLButtonElement);

    for (const button of this.buttons) {
      button.addEventListener('click', () => this.toggle());
    }

    soundtrack.onChange = (state, label) => this.render(state, label);
    this.render(soundtrack.state, soundtrack.themeLabel);
  }

  /** 场景自带音频时隐藏门户里的喇叭，避免用户误开两层声音。 */
  setSceneHasOwnAudio(hasOwn: boolean): void {
    const button = document.getElementById('portal-sound');
    if (!button) return;
    button.classList.toggle('hidden', hasOwn);
    if (hasOwn) button.setAttribute('aria-hidden', 'true');
    else button.removeAttribute('aria-hidden');
  }

  private toggle(): void {
    // 浏览器要求先有用户手势；首次点击按钮时只负责“开启”，不反向关掉。
    if (this.soundtrack.state === 'waiting') {
      void this.soundtrack.start();
      showToast('配乐已开启 · 可随时在右上角关闭');
      return;
    }
    const on = this.soundtrack.toggle();
    showToast(on ? '配乐已开启 · 可随时在右上角关闭' : '配乐已关闭');
  }

  private render(state: SoundState, label: string): void {
    for (const button of this.buttons) {
      button.classList.toggle('is-off', state === 'off');
      button.classList.toggle('is-on', state === 'on');
      button.classList.toggle('is-waiting', state === 'waiting');
      button.setAttribute('aria-pressed', String(state === 'on'));
      const text =
        state === 'on' ? `关闭配乐 · ${label}` : `开启配乐 · ${label}`;
      button.title = text;
      button.setAttribute('aria-label', text);
    }
  }
}
