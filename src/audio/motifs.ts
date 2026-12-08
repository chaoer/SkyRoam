import type { Motif } from './types';

/**
 * 五声音阶动机库。级数相对主题主音，时值以拍为单位。
 * 既有舒展的长音，也有轻快的八分音符流动，供不同场景挑选。
 */
export const MOTIFS: Record<string, Motif> = {
  rise: {
    id: 'rise',
    notes: [
      { deg: 0, beat: 0, len: 1.2, vel: 0.9 },
      { deg: 2, beat: 1.2, len: 0.7, vel: 0.78 },
      { deg: 4, beat: 1.9, len: 2.0, vel: 0.72 },
    ],
  },
  fall: {
    id: 'fall',
    notes: [
      { deg: 4, beat: 0, len: 1.0, vel: 0.82 },
      { deg: 2, beat: 1.0, len: 1.0, vel: 0.72 },
      { deg: 0, beat: 2.0, len: 1.9, vel: 0.68 },
    ],
  },
  step: {
    id: 'step',
    notes: [
      { deg: 0, beat: 0, len: 0.8, vel: 0.86 },
      { deg: 1, beat: 0.8, len: 0.8, vel: 0.74 },
      { deg: 2, beat: 1.6, len: 0.8, vel: 0.8 },
      { deg: 4, beat: 2.4, len: 1.6, vel: 0.7 },
    ],
  },
  turn: {
    id: 'turn',
    notes: [
      { deg: 2, beat: 0, len: 0.9, vel: 0.86 },
      { deg: 3, beat: 0.9, len: 0.7, vel: 0.76 },
      { deg: 2, beat: 1.6, len: 0.7, vel: 0.7 },
      { deg: 0, beat: 2.3, len: 1.7, vel: 0.64 },
    ],
  },
  arch: {
    id: 'arch',
    notes: [
      { deg: 4, beat: 0, len: 0.8, vel: 0.78 },
      { deg: 3, beat: 0.8, len: 0.8, vel: 0.82 },
      { deg: 2, beat: 1.6, len: 0.8, vel: 0.76 },
      { deg: 3, beat: 2.4, len: 1.3, vel: 0.68 },
    ],
  },
  open: {
    id: 'open',
    notes: [
      { deg: 0, beat: 0, len: 1.8, vel: 0.85 },
      { deg: 3, beat: 1.8, len: 1.0, vel: 0.72 },
      { deg: 2, beat: 2.8, len: 1.2, vel: 0.64 },
    ],
  },
  descend: {
    id: 'descend',
    notes: [
      { deg: 3, beat: 0, len: 0.9, vel: 0.82 },
      { deg: 2, beat: 0.9, len: 0.9, vel: 0.74 },
      { deg: 1, beat: 1.8, len: 0.9, vel: 0.68 },
      { deg: 0, beat: 2.7, len: 1.3, vel: 0.62 },
    ],
  },
  lift: {
    id: 'lift',
    notes: [
      { deg: 1, beat: 0, len: 0.9, vel: 0.8 },
      { deg: 2, beat: 0.9, len: 0.8, vel: 0.76 },
      { deg: 4, beat: 1.7, len: 1.7, vel: 0.7 },
    ],
  },
  gentle: {
    id: 'gentle',
    notes: [
      { deg: 0, beat: 0, len: 1.4, vel: 0.72 },
      { deg: 2, beat: 1.4, len: 0.8, vel: 0.64 },
      { deg: 1, beat: 2.2, len: 1.4, vel: 0.58 },
    ],
  },
  high: {
    id: 'high',
    notes: [
      { deg: 4, beat: 0, len: 1.5, vel: 0.7 },
      { deg: 2, beat: 1.5, len: 0.8, vel: 0.64 },
      { deg: 3, beat: 2.3, len: 1.4, vel: 0.58 },
    ],
  },

  // —— 轻快的八分音符流动 ——
  flowA: {
    id: 'flowA',
    notes: [
      { deg: 0, beat: 0, len: 0.45, vel: 0.86 },
      { deg: 1, beat: 0.5, len: 0.45, vel: 0.74 },
      { deg: 2, beat: 1, len: 0.45, vel: 0.8 },
      { deg: 4, beat: 1.5, len: 0.45, vel: 0.7 },
      { deg: 3, beat: 2, len: 0.45, vel: 0.78 },
      { deg: 2, beat: 2.5, len: 0.45, vel: 0.68 },
      { deg: 1, beat: 3, len: 0.45, vel: 0.74 },
      { deg: 2, beat: 3.5, len: 0.45, vel: 0.66 },
    ],
  },
  flowB: {
    id: 'flowB',
    notes: [
      { deg: 2, beat: 0, len: 0.5, vel: 0.82 },
      { deg: 3, beat: 0.5, len: 0.45, vel: 0.72 },
      { deg: 4, beat: 1, len: 0.5, vel: 0.78 },
      { deg: 3, beat: 1.5, len: 0.45, vel: 0.68 },
      { deg: 2, beat: 2, len: 0.5, vel: 0.74 },
      { deg: 1, beat: 2.5, len: 0.45, vel: 0.66 },
      { deg: 2, beat: 3, len: 0.5, vel: 0.72 },
      { deg: 0, beat: 3.5, len: 0.45, vel: 0.62 },
    ],
  },
  flowC: {
    id: 'flowC',
    notes: [
      { deg: 0, beat: 0, len: 0.45, vel: 0.8 },
      { deg: 2, beat: 0.5, len: 0.45, vel: 0.7 },
      { deg: 3, beat: 1, len: 0.45, vel: 0.76 },
      { deg: 4, beat: 1.5, len: 0.5, vel: 0.72 },
      { deg: 2, beat: 2, len: 0.45, vel: 0.68 },
      { deg: 3, beat: 2.5, len: 0.45, vel: 0.7 },
      { deg: 4, beat: 3, len: 0.5, vel: 0.66 },
      { deg: 2, beat: 3.5, len: 0.45, vel: 0.6 },
    ],
  },

  // —— 带切分的轻快短句 ——
  playA: {
    id: 'playA',
    notes: [
      { deg: 0, beat: 0, len: 0.6, vel: 0.86 },
      { deg: 2, beat: 0.75, len: 0.5, vel: 0.74 },
      { deg: 1, beat: 1.5, len: 0.5, vel: 0.78 },
      { deg: 4, beat: 2.25, len: 0.6, vel: 0.7 },
      { deg: 3, beat: 3, len: 0.5, vel: 0.66 },
    ],
  },
  playB: {
    id: 'playB',
    notes: [
      { deg: 4, beat: 0, len: 0.5, vel: 0.8 },
      { deg: 3, beat: 0.5, len: 0.4, vel: 0.72 },
      { deg: 2, beat: 1, len: 0.5, vel: 0.78 },
      { deg: 4, beat: 1.5, len: 0.5, vel: 0.7 },
      { deg: 2, beat: 2.5, len: 0.5, vel: 0.68 },
      { deg: 3, beat: 3.5, len: 0.45, vel: 0.64 },
    ],
  },
  brightA: {
    id: 'brightA',
    notes: [
      { deg: 0, beat: 0, len: 0.45, vel: 0.84 },
      { deg: 1, beat: 0.5, len: 0.45, vel: 0.74 },
      { deg: 2, beat: 1, len: 0.45, vel: 0.8 },
      { deg: 4, beat: 1.5, len: 0.5, vel: 0.76 },
      { deg: 3, beat: 2, len: 0.45, vel: 0.7 },
      { deg: 4, beat: 2.5, len: 0.45, vel: 0.74 },
      { deg: 3, beat: 3, len: 0.45, vel: 0.66 },
      { deg: 4, beat: 3.5, len: 0.5, vel: 0.68 },
    ],
  },
};
