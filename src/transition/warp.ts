type WarpMode = 'in' | 'out';

interface Streak {
  angle: number;
  speed: number;
  phase: number;
  width: number;
  alpha: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** 全屏 2D 穿越特效：径向星线加速 + 白闪。 */
export class Warp {
  private ctx: CanvasRenderingContext2D;
  private width = 1;
  private height = 1;
  private streaks: Streak[] = [];
  private raf = 0;
  private settle: (() => void) | null = null;
  private settleTimer = 0;
  private readonly reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D 不可用');
    this.ctx = ctx;
    for (let i = 0; i < 150; i++) {
      this.streaks.push({
        angle: Math.random() * Math.PI * 2,
        speed: 0.55 + Math.random() * 1.25,
        phase: Math.random(),
        width: 0.5 + Math.random() * 1.8,
        alpha: 0.25 + Math.random() * 0.75,
      });
    }
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  private resize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.max(1, Math.round(this.width * dpr));
    this.canvas.height = Math.max(1, Math.round(this.height * dpr));
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  play(mode: WarpMode, duration: number): Promise<void> {
    // 新过渡到来时，结束上一个 Promise，避免调用方永远等待。
    if (this.settle) {
      const settle = this.settle;
      this.settle = null;
      cancelAnimationFrame(this.raf);
      settle();
    }
    window.clearTimeout(this.settleTimer);
    this.resize();
    this.ctx.clearRect(0, 0, this.width, this.height);
    if (this.reduceMotion) return this.playFade();

    return new Promise<void>((resolve) => {
      this.settle = resolve;
      const start = performance.now();
      const cx = this.width / 2;
      const cy = this.height / 2;
      const maxR = Math.hypot(this.width, this.height) / 2;
      const ctx = this.ctx;

      // 低帧率/后台标签页下 rAF 可能停摆，保证过渡最终能收尾。
      this.settleTimer = window.setTimeout(() => {
        if (!this.settle) return;
        cancelAnimationFrame(this.raf);
        ctx.clearRect(0, 0, this.width, this.height);
        const settle = this.settle;
        this.settle = null;
        settle();
      }, duration + 350);

      const frame = (now: number): void => {
        const t = Math.min(1, (now - start) / duration);
        ctx.clearRect(0, 0, this.width, this.height);

        const intensity =
          mode === 'in' ? smoothstep(0, 0.28, t) : 1 - smoothstep(0.55, 1, t);
        const flash =
          mode === 'in'
            ? smoothstep(0.6, 0.9, t) * 0.22
            : (1 - smoothstep(0.05, 0.42, t)) * 0.18;

        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR * 0.55);
        glow.addColorStop(0, `rgba(180, 246, 238, ${0.22 * intensity})`);
        glow.addColorStop(0.45, `rgba(95, 208, 199, ${0.08 * intensity})`);
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, this.width, this.height);

        ctx.lineCap = 'round';
        for (const streak of this.streaks) {
          const cycle =
            ((mode === 'in' ? t * 1.35 : 1 - t) * streak.speed + streak.phase) % 1;
          const radius = cycle * maxR * 1.05;
          const length =
            (0.05 + 0.16 * streak.speed) * maxR * (mode === 'in' ? 0.5 + t * 1.1 : 1.25 - t * 0.6);
          const alpha = intensity * streak.alpha * (0.1 + 0.45 * cycle);
          if (alpha <= 0.004) continue;
          const cos = Math.cos(streak.angle);
          const sin = Math.sin(streak.angle);
          ctx.strokeStyle = `rgba(174, 246, 238, ${alpha})`;
          ctx.lineWidth = streak.width;
          ctx.beginPath();
          ctx.moveTo(cx + cos * radius, cy + sin * radius);
          ctx.lineTo(cx + cos * (radius + length), cy + sin * (radius + length));
          ctx.stroke();
        }

        if (flash > 0.002) {
          ctx.fillStyle = `rgba(214, 250, 244, ${flash})`;
          ctx.fillRect(0, 0, this.width, this.height);
        }

        if (t >= 1) {
          window.clearTimeout(this.settleTimer);
          ctx.clearRect(0, 0, this.width, this.height);
          this.settle = null;
          resolve();
          return;
        }
        this.raf = requestAnimationFrame(frame);
      };

      this.raf = requestAnimationFrame(frame);
    });
  }

  /** 强制清空覆盖层，避免低帧率下最后一帧残留。 */
  clear(): void {
    window.clearTimeout(this.settleTimer);
    if (this.settle) {
      const settle = this.settle;
      this.settle = null;
      settle();
    }
    cancelAnimationFrame(this.raf);
    this.ctx.clearRect(0, 0, this.width, this.height);
  }

  private playFade(): Promise<void> {
    return new Promise<void>((resolve) => {
      this.settle = resolve;
      const start = performance.now();
      const duration = 260;
      this.settleTimer = window.setTimeout(() => {
        if (!this.settle) return;
        cancelAnimationFrame(this.raf);
        this.ctx.clearRect(0, 0, this.width, this.height);
        const settle = this.settle;
        this.settle = null;
        settle();
      }, duration + 350);
      const frame = (now: number): void => {
        const t = Math.min(1, (now - start) / duration);
        const alpha = Math.sin(t * Math.PI) * 0.18;
        this.ctx.clearRect(0, 0, this.width, this.height);
        this.ctx.fillStyle = `rgba(214, 250, 244, ${alpha})`;
        this.ctx.fillRect(0, 0, this.width, this.height);
        if (t >= 1) {
          window.clearTimeout(this.settleTimer);
          this.ctx.clearRect(0, 0, this.width, this.height);
          this.settle = null;
          resolve();
          return;
        }
        this.raf = requestAnimationFrame(frame);
      };
      this.raf = requestAnimationFrame(frame);
    });
  }
}
