import { describe, expect, it } from 'vitest';
import { MAJOR_PENTATONIC } from './theory';
import { DEFAULT_THEME, SCENES_WITH_OWN_AUDIO, THEMES, themeForScene } from './themes';
import type { Theme, ThemeId } from './types';

/** 与 public/scenes 下的官方场景 id 保持一致。 */
const OFFICIAL_SCENES = [
  'hall-of-prayer',
  'qianli-jiangshan',
  'mogaoku',
  'qingming-bianjing',
  'qingming-riverside',
  'huawei-wuhan-yanjiusuo',
  'qingming-wuhan',
  'yellow-crane-tower',
  'suzhou-museum',
  'huashan',
  'xiaoxitian',
  'shijia-pagoda',
  'west-lake',
] as const;

const OWN_AUDIO_SCENES = ['west-lake', 'mogaoku', 'qingming-bianjing'] as const;

describe('themeForScene', () => {
  it('自带音频的场景直接跳过主站配乐', () => {
    for (const id of OWN_AUDIO_SCENES) {
      expect(SCENES_WITH_OWN_AUDIO.has(id), id).toBe(true);
      expect(themeForScene(id), id).toBeNull();
    }
  });

  it('其余官方场景都有明确的配乐主题', () => {
    for (const id of OFFICIAL_SCENES) {
      if ((OWN_AUDIO_SCENES as readonly string[]).includes(id)) continue;
      const theme = themeForScene(id);
      expect(theme, id).not.toBeNull();
      expect(theme?.id, id).not.toBe(DEFAULT_THEME);
    }
  });

  it('未知场景回退到主站主题', () => {
    expect(themeForScene('not-a-scene')?.id).toBe(DEFAULT_THEME);
  });
});

describe('主题明快度与差异性', () => {
  const entries = Object.entries(THEMES) as [ThemeId, Theme][];

  it('包含主站与所有需要配乐的场景主题', () => {
    expect(entries.length).toBeGreaterThanOrEqual(10);
  });

  for (const [id, theme] of entries) {
    it(`${id}：使用大调五声音阶`, () => {
      expect(theme.scale).toEqual([...MAJOR_PENTATONIC]);
    });

    it(`${id}：速度明快，不再拖沓`, () => {
      expect(theme.tempo).toBeGreaterThanOrEqual(64);
      expect(theme.tempo).toBeLessThanOrEqual(100);
    });

    it(`${id}：旋律落在中高音区，避免低沉阴郁`, () => {
      const [low, high] = theme.melodyRange;
      expect(low).toBeGreaterThanOrEqual(48);
      expect(low).toBeGreaterThanOrEqual(theme.root + 4);
      expect(high).toBeLessThanOrEqual(96);
      expect(high - low).toBeGreaterThanOrEqual(12);
      expect(high - low).toBeLessThanOrEqual(24);
    });

    it(`${id}：只用 I / IV / V 大三和弦`, () => {
      expect(theme.chords.length).toBeGreaterThanOrEqual(3);
      const allowed = new Set([0, 5, 7]);
      for (const chord of theme.chords) {
        expect(allowed.has(chord.root), `${id} 和弦根音 ${chord.root}`).toBe(true);
      }
      expect(theme.chords.some((chord) => chord.root === 0)).toBe(true);
    });

    it(`${id}：音色明亮、混响克制`, () => {
      expect(theme.padLevel).toBeGreaterThan(0.2);
      expect(theme.padLevel).toBeLessThanOrEqual(1);
      expect(theme.padCutoff).toBeGreaterThanOrEqual(1500);
      expect(theme.padCutoff).toBeLessThanOrEqual(2600);
      expect(theme.reverb).toBeGreaterThanOrEqual(0);
      expect(theme.reverb).toBeLessThanOrEqual(0.3);
      expect(theme.arpLevel).toBeGreaterThanOrEqual(0);
      expect(theme.arpLevel).toBeLessThanOrEqual(1);
      expect(theme.bellLevel).toBeGreaterThanOrEqual(0);
      expect(theme.bellLevel).toBeLessThanOrEqual(1);
      expect(theme.airLevel).toBeGreaterThanOrEqual(0);
      expect(theme.airLevel).toBeLessThanOrEqual(1);
    });

    it(`${id}：有可演奏的动机与足够的旋律密度`, () => {
      expect(theme.motifIds.length).toBeGreaterThanOrEqual(3);
      expect(theme.density).toBeGreaterThanOrEqual(0.4);
      expect(theme.density).toBeLessThanOrEqual(0.95);
    });
  }

  it('不同场景在音色、伴奏、速度上明显区分', () => {
    const voices = new Set(entries.map(([, theme]) => theme.voice));
    const arpVoices = new Set(entries.map(([, theme]) => theme.arpVoice));
    const backings = new Set(entries.map(([, theme]) => theme.backing));
    const pulses = new Set(entries.map(([, theme]) => theme.pulse));
    const tempos = new Set(entries.map(([, theme]) => theme.tempo));

    expect(voices.size).toBeGreaterThanOrEqual(4);
    expect(arpVoices.size).toBeGreaterThanOrEqual(3);
    expect(backings.size).toBeGreaterThanOrEqual(3);
    expect(pulses.size).toBeGreaterThanOrEqual(3);
    expect(tempos.size).toBeGreaterThanOrEqual(6);

    // 没有两个场景使用完全相同的“音色 + 伴奏 + 速度 + 和声走向”组合。
    const signatures = new Set(
      entries.map(
        ([, theme]) =>
          `${theme.voice}|${theme.backing}|${theme.tempo}|${theme.chords
            .map((chord) => chord.root)
            .join(',')}`,
      ),
    );
    expect(signatures.size).toBe(entries.length);
  });
});
