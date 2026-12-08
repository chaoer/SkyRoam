import { describe, expect, it } from 'vitest';
import { planPhrase, PHRASE_BEATS } from './phrases';
import { mulberry32 } from './theory';
import { THEMES } from './themes';
import type { Theme } from './types';

const themes = Object.values(THEMES) as Theme[];

describe('planPhrase', () => {
  it('同一随机种子生成同一乐句', () => {
    const theme = themes[0];
    const a = planPhrase(theme, 0, mulberry32(99));
    const b = planPhrase(theme, 0, mulberry32(99));
    expect(a).toEqual(b);
  });

  it('全部音符落在主题音域内', () => {
    for (const theme of themes) {
      const [low, high] = theme.melodyRange;
      for (let seed = 1; seed <= 30; seed++) {
        const notes = planPhrase(theme, seed, mulberry32(seed));
        for (const note of notes) {
          expect(note.midi, `${theme.id} seed=${seed}`).toBeGreaterThanOrEqual(low);
          expect(note.midi, `${theme.id} seed=${seed}`).toBeLessThanOrEqual(high);
        }
      }
    }
  });

  it('乐句按时间排序且不越出本句范围', () => {
    for (const theme of themes) {
      for (let seed = 1; seed <= 20; seed++) {
        const notes = planPhrase(theme, seed, mulberry32(seed));
        for (let i = 1; i < notes.length; i++) {
          expect(notes[i].beat).toBeGreaterThanOrEqual(notes[i - 1].beat);
        }
        for (const note of notes) {
          expect(note.beat).toBeGreaterThanOrEqual(0);
          expect(note.beat + note.duration).toBeLessThanOrEqual(PHRASE_BEATS);
          expect(note.duration).toBeGreaterThan(0);
          expect(note.velocity).toBeGreaterThan(0);
          expect(note.velocity).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('同一时刻附近不会出现小二度撞音', () => {
    for (const theme of themes) {
      for (let seed = 1; seed <= 25; seed++) {
        const notes = planPhrase(theme, seed, mulberry32(seed));
        for (let i = 0; i < notes.length; i++) {
          for (let j = i + 1; j < notes.length; j++) {
            if (Math.abs(notes[i].beat - notes[j].beat) > 0.25) continue;
            expect(Math.abs(notes[i].midi - notes[j].midi)).toBeGreaterThanOrEqual(2);
          }
        }
      }
    }
  });

  it('所有音都来自大调五声音阶', () => {
    for (const theme of themes) {
      for (let seed = 1; seed <= 20; seed++) {
        for (const note of planPhrase(theme, seed, mulberry32(seed))) {
          const pc = (((note.midi - theme.root) % 12) + 12) % 12;
          expect(theme.scale).toContain(pc);
        }
      }
    }
  });
});
