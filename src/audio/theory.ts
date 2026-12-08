/** 大调五声音阶：宫、商、角、徵、羽（相对主音的半音数）。 */
export const MAJOR_PENTATONIC = [0, 2, 4, 7, 9] as const;

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * 把音阶级数映射到 MIDI：0 是主音，5 是上方八度的主音，-1 是下方八度的羽音。
 * 这样动机可以只写级数，主题换主音时整体移调。
 */
export function degreeToMidi(
  root: number,
  scale: readonly number[],
  degree: number,
): number {
  const len = scale.length;
  const octave = Math.floor(degree / len);
  const index = ((degree % len) + len) % len;
  return root + octave * 12 + scale[index];
}

/** 把任意 MIDI 吸附到最近的音阶音，用于避免撞音。 */
export function nearestInScale(
  midi: number,
  root: number,
  scale: readonly number[],
): number {
  const rel = midi - root;
  const pc = ((rel % 12) + 12) % 12;
  let bestDelta = Infinity;
  for (const step of scale) {
    let delta = step - pc;
    if (delta > 6) delta -= 12;
    if (delta < -6) delta += 12;
    // 等距时优先向下解决：听感更松弛，也避免把旋律推到更高的音区。
    if (
      Math.abs(delta) < Math.abs(bestDelta) ||
      (Math.abs(delta) === Math.abs(bestDelta) && delta < 0)
    ) {
      bestDelta = delta;
    }
  }
  return midi + bestDelta;
}

/** 和弦低音区铺底：根音、三音、五音、九音。 */
export function chordMidi(root: number, chord: { root: number; quality: 'maj' | 'min' }): number[] {
  const base = root - 12 + chord.root;
  const third = chord.quality === 'maj' ? 4 : 3;
  return [base, base + third, base + 7, base + 14];
}

/** 确定性伪随机，便于测试与“每次进入略有不同但总体稳定”的编排。 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.min(items.length - 1, Math.floor(rng() * items.length))];
}
