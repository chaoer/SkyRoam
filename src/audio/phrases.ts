import { MOTIFS } from './motifs';
import { degreeToMidi } from './theory';
import type { MotifNote, Theme } from './types';

/** 一个乐句 8 拍：前 4 拍陈述动机，后 4 拍留白或轻声回应。 */
export const PHRASE_BEATS = 8;

export interface PlannedNote {
  midi: number;
  beat: number;
  duration: number;
  velocity: number;
}

/** 在音域内做八度折叠，绝不让旋律跑到刺耳的高频或浑浊的低频。 */
function fitToRange(midi: number, range: readonly [number, number]): number {
  const [low, high] = range;
  let value = midi;
  let guard = 0;
  while (value < low && guard++ < 8) value += 12;
  guard = 0;
  while (value > high && guard++ < 8) value -= 12;
  return Math.min(high, Math.max(low, value));
}

const SHIFTS = [0, 0, 0, 0, 2, -2, 5, -5, 1, -1] as const;

/**
 * 生成一个乐句的音符。动机只写级数，因此换主题时自动移调；
 * 句尾有较大概率落回主音，听感上“有始有终”，不会悬着发闷。
 */
export function planPhrase(
  theme: Theme,
  phraseIndex: number,
  rng: () => number,
): PlannedNote[] {
  const motifs = theme.motifIds
    .map((id) => MOTIFS[id])
    .filter((motif): motif is (typeof MOTIFS)[string] => Boolean(motif));
  if (motifs.length === 0) return [];

  const motif = motifs[Math.min(motifs.length - 1, Math.floor(rng() * motifs.length))];
  const shift = SHIFTS[(phraseIndex + Math.floor(rng() * SHIFTS.length)) % SHIFTS.length];
  const out: PlannedNote[] = [];

  const add = (note: MotifNote, degreeShift: number, beatOffset: number, velScale: number): void => {
    const beat = note.beat + beatOffset;
    if (beat < 0 || beat + note.len > PHRASE_BEATS + 1e-9) return;
    const midi = fitToRange(
      degreeToMidi(theme.root, theme.scale, note.deg + degreeShift),
      theme.melodyRange,
    );
    // 同一瞬间只留一个音：回声/落音与已有音符撞在一起时宁可不弹。
    if (out.some((other) => Math.abs(other.beat - beat) < 0.26 && Math.abs(other.midi - midi) < 2)) {
      return;
    }
    out.push({
      midi,
      beat,
      duration: note.len,
      velocity: Math.min(1, Math.max(0.1, note.vel * velScale)),
    });
  };

  for (const note of motif.notes) add(note, shift, 0, 1);

  // 后半句轻声回应，像山谷里的回声，而不是简单重复。
  if (rng() < 0.3) {
    for (const note of motif.notes) add(note, shift - 2, 4, 0.62);
  }

  // 句尾落回主音，给听者一个温柔的落点。
  if (rng() < 0.35) {
    add({ deg: 0, beat: 7, len: 1, vel: 0.42 }, 0, 0, 1);
  }

  return out.sort((a, b) => a.beat - b.beat || a.midi - b.midi);
}
