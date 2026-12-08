import { MAJOR_PENTATONIC } from './theory';
import type { ChordQuality, Theme, ThemeId } from './types';

const maj = (root: number): Theme['chords'][number] => ({ root, quality: 'maj' as ChordQuality });
const min = (root: number): Theme['chords'][number] => ({ root, quality: 'min' as ChordQuality });

interface ThemeInput {
  id: ThemeId;
  label: string;
  root: number;
  tempo: number;
  chords: Theme['chords'];
  motifIds: Theme['motifIds'];
  melodyRange?: readonly [number, number];
  density?: number;
  bellChance?: number;
  padLevel?: number;
  padCutoff?: number;
  pluckLevel?: number;
  pluckCutoff?: number;
  pluckWave?: OscillatorType;
  bellLevel?: number;
  airLevel?: number;
  panWidth?: number;
  texture?: Theme['texture'];
}

/**
 * 所有主题共用大调五声音阶与“舒展、留白”的默认值；
 * 场景之间只调整主音、和声走向、音色亮度与疏密，保证整站听感统一。
 */
function define(input: ThemeInput): Theme {
  const [low, high] = input.melodyRange ?? [input.root, input.root + 24];
  return {
    ...input,
    scale: MAJOR_PENTATONIC,
    melodyRange: [low, high],
    density: input.density ?? 0.75,
    bellChance: input.bellChance ?? 0.2,
    padLevel: input.padLevel ?? 0.7,
    padCutoff: input.padCutoff ?? 1150,
    pluckLevel: input.pluckLevel ?? 0.65,
    pluckCutoff: input.pluckCutoff ?? 2800,
    pluckWave: input.pluckWave ?? 'triangle',
    bellLevel: input.bellLevel ?? 0.35,
    airLevel: input.airLevel ?? 0.45,
    panWidth: input.panWidth ?? 0.45,
    texture: input.texture ?? 'silk',
  };
}

export const THEMES: Record<ThemeId, Theme> = {
  home: define({
    id: 'home',
    label: '云游序曲',
    root: 62, // D4
    tempo: 60,
    chords: [maj(0), maj(7), min(9), maj(5)], // D A Bm G
    motifIds: ['rise', 'step', 'turn', 'arch', 'open'],
    density: 0.8,
    bellChance: 0.25,
    padCutoff: 1200,
    pluckCutoff: 3200,
    bellLevel: 0.3,
    airLevel: 0.55,
    texture: 'air',
  }),
  lake: define({
    id: 'lake',
    label: '西湖烟柳',
    root: 67, // G4
    tempo: 56,
    chords: [maj(0), maj(7), min(9), maj(5)], // G D Em C
    motifIds: ['fall', 'step', 'gentle', 'turn', 'open'],
    density: 0.7,
    bellChance: 0.15,
    padCutoff: 1100,
    pluckCutoff: 2600,
    pluckLevel: 0.55,
    airLevel: 0.65,
    texture: 'water',
  }),
  tower: define({
    id: 'tower',
    label: '江天暮色',
    root: 62,
    tempo: 58,
    chords: [maj(0), maj(5), maj(7), maj(0)], // D G A D
    motifIds: ['rise', 'arch', 'lift', 'turn'],
    density: 0.78,
    bellChance: 0.35,
    padCutoff: 1250,
    pluckCutoff: 3800,
    bellLevel: 0.4,
    texture: 'silk',
  }),
  scroll: define({
    id: 'scroll',
    label: '青绿长卷',
    root: 64, // E4
    tempo: 66,
    chords: [maj(0), maj(7), min(9), maj(5)], // E B C#m A
    motifIds: ['rise', 'step', 'lift', 'high', 'arch'],
    density: 0.85,
    bellChance: 0.2,
    padCutoff: 1300,
    pluckCutoff: 4200,
    pluckLevel: 0.7,
    airLevel: 0.5,
    texture: 'silk',
  }),
  song: define({
    id: 'song',
    label: '汴京市声',
    root: 67,
    tempo: 72,
    chords: [maj(0), maj(5), maj(7), maj(0)], // G C D G
    motifIds: ['step', 'rise', 'turn', 'lift', 'fall'],
    density: 0.85,
    bellChance: 0.12,
    padCutoff: 1100,
    pluckCutoff: 4200,
    pluckLevel: 0.7,
    bellLevel: 0.25,
    airLevel: 0.4,
    texture: 'wood',
  }),
  campus: define({
    id: 'campus',
    label: '湖畔园区',
    root: 60, // C4
    tempo: 64,
    chords: [maj(0), maj(7), min(9), maj(5)], // C G Am F
    motifIds: ['gentle', 'rise', 'step', 'open'],
    density: 0.8,
    bellChance: 0.2,
    padCutoff: 1050,
    pluckCutoff: 3000,
    pluckLevel: 0.62,
    airLevel: 0.4,
    texture: 'silk',
  }),
  mountain: define({
    id: 'mountain',
    label: '西岳云海',
    root: 62,
    tempo: 52,
    chords: [maj(0), maj(7), maj(5), maj(0)], // D A G D
    motifIds: ['high', 'open', 'arch', 'gentle'],
    melodyRange: [74, 96],
    density: 0.55,
    bellChance: 0.4,
    padCutoff: 1400,
    pluckCutoff: 3400,
    pluckLevel: 0.55,
    bellLevel: 0.45,
    airLevel: 0.9,
    panWidth: 0.6,
    texture: 'air',
  }),
  cave: define({
    id: 'cave',
    label: '悬塑梵音',
    root: 65, // F4
    tempo: 52,
    chords: [maj(0), maj(7), maj(5), maj(0)], // F C Bb F
    motifIds: ['open', 'gentle', 'fall', 'turn'],
    density: 0.6,
    bellChance: 0.5,
    padCutoff: 950,
    pluckCutoff: 1800,
    pluckLevel: 0.55,
    bellLevel: 0.55,
    airLevel: 0.35,
    texture: 'silk',
  }),
  pagoda: define({
    id: 'pagoda',
    label: '木塔风铃',
    root: 62,
    tempo: 54,
    chords: [maj(0), maj(5), maj(7), maj(0)], // D G A D
    motifIds: ['fall', 'turn', 'open', 'descend'],
    density: 0.65,
    bellChance: 0.45,
    padCutoff: 1000,
    pluckCutoff: 2200,
    pluckLevel: 0.6,
    bellLevel: 0.5,
    airLevel: 0.4,
    texture: 'wood',
  }),
  garden: define({
    id: 'garden',
    label: '片石假山',
    root: 67,
    tempo: 58,
    chords: [maj(0), min(9), maj(5), maj(7)], // G Em C D
    motifIds: ['gentle', 'fall', 'step', 'turn'],
    density: 0.7,
    bellChance: 0.15,
    padCutoff: 1100,
    pluckCutoff: 3000,
    pluckLevel: 0.56,
    airLevel: 0.55,
    texture: 'water',
  }),
  temple: define({
    id: 'temple',
    label: '祈年殿',
    root: 60, // C4
    tempo: 52,
    chords: [maj(0), maj(5), maj(7), maj(0)], // C F G C
    motifIds: ['open', 'rise', 'arch', 'gentle'],
    density: 0.6,
    bellChance: 0.5,
    padCutoff: 1050,
    pluckCutoff: 2300,
    pluckLevel: 0.58,
    bellLevel: 0.55,
    airLevel: 0.45,
    texture: 'silk',
  }),
  dunhuang: define({
    id: 'dunhuang',
    label: '藻井星河',
    root: 62,
    tempo: 56,
    chords: [maj(0), min(9), maj(5), maj(7)], // D Bm G A
    motifIds: ['open', 'fall', 'high', 'gentle', 'turn'],
    density: 0.7,
    bellChance: 0.45,
    padCutoff: 1150,
    pluckCutoff: 2400,
    bellLevel: 0.45,
    airLevel: 0.6,
    texture: 'silk',
  }),
};

export const DEFAULT_THEME: ThemeId = 'home';

const SCENE_THEMES: Record<string, ThemeId> = {
  'hall-of-prayer': 'temple',
  'qianli-jiangshan': 'scroll',
  mogaoku: 'dunhuang',
  'qingming-bianjing': 'song',
  'qingming-riverside': 'song',
  'qingming-wuhan': 'song',
  'huawei-wuhan-yanjiusuo': 'campus',
  'yellow-crane-tower': 'tower',
  'suzhou-museum': 'garden',
  huashan: 'mountain',
  xiaoxitian: 'cave',
  'shijia-pagoda': 'pagoda',
  'west-lake': 'lake',
};

export function themeForScene(sceneId: string): Theme {
  return THEMES[SCENE_THEMES[sceneId] ?? DEFAULT_THEME];
}
