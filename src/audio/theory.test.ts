import { describe, expect, it } from 'vitest';
import {
  MAJOR_PENTATONIC,
  chordMidi,
  degreeToMidi,
  midiToFreq,
  mulberry32,
  nearestInScale,
} from './theory';

describe('midiToFreq', () => {
  it('A4 为 440Hz', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 6);
  });

  it('C4 约 261.63Hz', () => {
    expect(midiToFreq(60)).toBeCloseTo(261.63, 1);
  });

  it('每升高八度频率翻倍', () => {
    expect(midiToFreq(72)).toBeCloseTo(midiToFreq(60) * 2, 4);
    expect(midiToFreq(48)).toBeCloseTo(midiToFreq(60) / 2, 4);
  });
});

describe('degreeToMidi', () => {
  const root = 62; // D4

  it('五声音阶级进', () => {
    expect([0, 1, 2, 3, 4].map((d) => degreeToMidi(root, MAJOR_PENTATONIC, d))).toEqual([
      62, 64, 66, 69, 71,
    ]);
  });

  it('跨八度继续按音阶排列', () => {
    expect(degreeToMidi(root, MAJOR_PENTATONIC, 5)).toBe(74);
    expect(degreeToMidi(root, MAJOR_PENTATONIC, 10)).toBe(86);
  });

  it('负度数回到低八度', () => {
    expect(degreeToMidi(root, MAJOR_PENTATONIC, -1)).toBe(59);
    expect(degreeToMidi(root, MAJOR_PENTATONIC, -5)).toBe(50);
  });
});

describe('nearestInScale', () => {
  it('音阶内的音原样返回', () => {
    expect(nearestInScale(62, 62, MAJOR_PENTATONIC)).toBe(62);
    expect(nearestInScale(71, 62, MAJOR_PENTATONIC)).toBe(71);
  });

  it('音阶外的音落到最近音级', () => {
    // D 大调五声音阶：D E F# A B；C# 更接近 D
    expect(nearestInScale(61, 62, MAJOR_PENTATONIC)).toBe(62);
    // G 更接近 F#
    expect(nearestInScale(67, 62, MAJOR_PENTATONIC)).toBe(66);
  });

  it('跨八度仍然吸附', () => {
    expect(nearestInScale(86, 62, MAJOR_PENTATONIC)).toBe(86);
    expect(nearestInScale(87, 62, MAJOR_PENTATONIC)).toBe(86);
  });
});

describe('chordMidi', () => {
  it('主和弦落在低音区，并带九音', () => {
    expect(chordMidi(62, { root: 0 })).toEqual([50, 54, 57, 64]);
  });

  it('下属和弦同样是大三和弦', () => {
    expect(chordMidi(62, { root: 5 })).toEqual([55, 59, 62, 69]);
  });

  it('属和弦同样是大三和弦', () => {
    expect(chordMidi(62, { root: 7 })).toEqual([57, 61, 64, 71]);
  });
});

describe('mulberry32', () => {
  it('同一 seed 产生同一序列', () => {
    const a = mulberry32(2024);
    const b = mulberry32(2024);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('取值稳定落在 [0, 1)', () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 200; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('不同 seed 产生不同序列', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
});
