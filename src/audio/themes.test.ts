import { describe, expect, it } from 'vitest';
import { MAJOR_PENTATONIC } from './theory';
import { DEFAULT_THEME, THEMES, themeForScene } from './themes';
import type { ThemeId } from './types';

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

describe('themeForScene', () => {
  it('每个官方场景都有明确的配乐主题', () => {
    for (const id of OFFICIAL_SCENES) {
      const theme = themeForScene(id);
      expect(theme, id).toBeDefined();
      expect(theme.id).not.toBe(DEFAULT_THEME);
    }
  });

  it('未知场景回退到主站主题', () => {
    expect(themeForScene('not-a-scene').id).toBe(DEFAULT_THEME);
  });
});

describe('主题音乐性约束', () => {
  const entries = Object.entries(THEMES) as [ThemeId, (typeof THEMES)[ThemeId]][];

  it('包含主站与全部场景主题', () => {
    expect(entries.length).toBeGreaterThanOrEqual(12);
  });

  for (const [id, theme] of entries) {
    it(`${id}：使用大调五声音阶`, () => {
      expect(theme.scale).toEqual([...MAJOR_PENTATONIC]);
    });

    it(`${id}：速度舒缓，适合作为背景配乐`, () => {
      expect(theme.tempo).toBeGreaterThanOrEqual(48);
      expect(theme.tempo).toBeLessThanOrEqual(76);
    });

    it(`${id}：旋律音域集中在中高音区且不超过两个八度`, () => {
      const [low, high] = theme.melodyRange;
      expect(low).toBeGreaterThanOrEqual(48);
      expect(high).toBeLessThanOrEqual(96);
      expect(high - low).toBeGreaterThanOrEqual(12);
      expect(high - low).toBeLessThanOrEqual(24);
    });

    it(`${id}：和弦以大三和弦为主，没有减/增和弦`, () => {
      expect(theme.chords.length).toBeGreaterThanOrEqual(3);
      const majorCount = theme.chords.filter((chord) => chord.quality === 'maj').length;
      expect(majorCount / theme.chords.length).toBeGreaterThanOrEqual(0.75);
      for (const chord of theme.chords) {
        expect(chord.root).toBeGreaterThanOrEqual(-3);
        expect(chord.root).toBeLessThanOrEqual(10);
      }
    });

    it(`${id}：和弦落在自然大调音级上，大小调性质正确`, () => {
      // D 大调的调内音级：I ii iii IV V vi vii°
      const majorDegrees = new Set([0, 5, 7]); // I IV V
      const minorDegrees = new Set([2, 4, 9]); // ii iii vi
      for (const chord of theme.chords) {
        if (chord.quality === 'maj') {
          expect(majorDegrees.has(chord.root), `${id} 大三和弦根音 ${chord.root}`).toBe(true);
        } else {
          expect(minorDegrees.has(chord.root), `${id} 小三和弦根音 ${chord.root}`).toBe(true);
        }
      }
    });

    it(`${id}：乐器比例在 0..1 且音色不至于发闷`, () => {
      expect(theme.padLevel).toBeGreaterThan(0.2);
      expect(theme.padLevel).toBeLessThanOrEqual(1);
      expect(theme.pluckLevel).toBeGreaterThan(0.3);
      expect(theme.pluckLevel).toBeLessThanOrEqual(1);
      expect(theme.bellLevel).toBeGreaterThanOrEqual(0);
      expect(theme.bellLevel).toBeLessThanOrEqual(1);
      expect(theme.airLevel).toBeGreaterThanOrEqual(0);
      expect(theme.airLevel).toBeLessThanOrEqual(1);
      expect(theme.padCutoff).toBeGreaterThanOrEqual(700);
      expect(theme.padCutoff).toBeLessThanOrEqual(2600);
      expect(theme.pluckCutoff).toBeGreaterThanOrEqual(1200);
      expect(theme.pluckCutoff).toBeLessThanOrEqual(6000);
    });

    it(`${id}：每句都有可演奏的动机`, () => {
      expect(theme.motifIds.length).toBeGreaterThanOrEqual(3);
      expect(theme.density).toBeGreaterThanOrEqual(0.4);
      expect(theme.density).toBeLessThanOrEqual(0.95);
    });
  }
});
