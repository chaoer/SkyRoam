import { MAJOR_PENTATONIC } from './theory';
import type { ChordSpec, Theme, ThemeId } from './types';

const maj = (root: number): ChordSpec => ({ root });

type OptionalThemeFields = Pick<
  Theme,
  | 'melodyRange'
  | 'density'
  | 'voice'
  | 'arpVoice'
  | 'backing'
  | 'pulse'
  | 'arpLevel'
  | 'padLevel'
  | 'padCutoff'
  | 'reverb'
  | 'bellChance'
  | 'bellLevel'
  | 'airLevel'
  | 'waterDrops'
  | 'panWidth'
>;

type ThemeInput = Pick<Theme, 'id' | 'label' | 'root' | 'tempo' | 'chords' | 'motifIds'> &
  Partial<OptionalThemeFields>;

/**
 * 所有主题共用大调五声音阶，但主音、速度、主奏音色、伴奏织体与律动各不相同。
 * 默认值偏明亮：中高音区、较高的滤波截止、克制的混响。
 */
function define(input: ThemeInput): Theme {
  const [low, high] = input.melodyRange ?? [input.root + 7, Math.min(96, input.root + 31)];
  return {
    scale: MAJOR_PENTATONIC,
    density: input.density ?? 0.8,
    voice: input.voice ?? 'kalimba',
    arpVoice: input.arpVoice ?? 'kalimba',
    backing: input.backing ?? 'arp-up',
    pulse: input.pulse ?? 'none',
    arpLevel: input.arpLevel ?? 0.6,
    padLevel: input.padLevel ?? 0.5,
    padCutoff: input.padCutoff ?? 1800,
    reverb: input.reverb ?? 0.18,
    bellChance: input.bellChance ?? 0.2,
    bellLevel: input.bellLevel ?? 0.25,
    airLevel: input.airLevel ?? 0.4,
    waterDrops: input.waterDrops ?? false,
    panWidth: input.panWidth ?? 0.5,
    ...input,
    melodyRange: [low, high],
  };
}

export const THEMES: Record<ThemeId, Theme> = {
  home: define({
    id: 'home',
    label: '云游晨光',
    root: 62, // D4
    tempo: 84,
    chords: [maj(0), maj(7), maj(5), maj(0)], // D A G D
    motifIds: ['flowA', 'flowB', 'rise', 'lift', 'brightA'],
    melodyRange: [74, 93],
    density: 0.9,
    voice: 'kalimba',
    arpVoice: 'kalimba',
    backing: 'arp-up',
    pulse: 'shaker',
    arpLevel: 0.8,
    padLevel: 0.45,
    padCutoff: 1900,
    reverb: 0.16,
    bellChance: 0.18,
    bellLevel: 0.22,
    airLevel: 0.3,
  }),
  tower: define({
    id: 'tower',
    label: '黄鹤楼 · 江天',
    root: 62,
    tempo: 76,
    chords: [maj(0), maj(5), maj(7), maj(0)], // D G A D
    motifIds: ['rise', 'arch', 'turn', 'step'],
    melodyRange: [69, 90],
    density: 0.82,
    voice: 'guzheng',
    arpVoice: 'guzheng',
    backing: 'both',
    pulse: 'none',
    arpLevel: 0.45,
    padLevel: 0.7,
    padCutoff: 1700,
    reverb: 0.2,
    bellChance: 0.3,
    bellLevel: 0.3,
    airLevel: 0.35,
  }),
  scroll: define({
    id: 'scroll',
    label: '千里江山',
    root: 64, // E4
    tempo: 92,
    chords: [maj(0), maj(7), maj(0), maj(5)], // E B E A
    motifIds: ['flowA', 'flowC', 'brightA', 'lift'],
    melodyRange: [76, 95],
    density: 0.9,
    voice: 'kalimba',
    arpVoice: 'kalimba',
    backing: 'arp-up',
    pulse: 'shaker',
    arpLevel: 0.85,
    padLevel: 0.35,
    padCutoff: 2000,
    reverb: 0.14,
    bellChance: 0.1,
    bellLevel: 0.18,
    airLevel: 0.3,
  }),
  song: define({
    id: 'song',
    label: '汴京市声',
    root: 67, // G4
    tempo: 96,
    chords: [maj(0), maj(5), maj(7), maj(0)], // G C D G
    motifIds: ['playA', 'playB', 'step', 'rise'],
    melodyRange: [71, 91],
    density: 0.9,
    voice: 'marimba',
    arpVoice: 'marimba',
    backing: 'both',
    pulse: 'wood',
    arpLevel: 0.7,
    padLevel: 0.35,
    padCutoff: 1900,
    reverb: 0.15,
    bellChance: 0.1,
    bellLevel: 0.2,
    airLevel: 0.3,
  }),
  campus: define({
    id: 'campus',
    label: '园区晨光',
    root: 60, // C4
    tempo: 80,
    chords: [maj(0), maj(7), maj(5), maj(0)], // C G F C
    motifIds: ['brightA', 'step', 'lift', 'gentle'],
    melodyRange: [72, 91],
    density: 0.82,
    voice: 'marimba',
    arpVoice: 'marimba',
    backing: 'arp-flow',
    pulse: 'shaker',
    arpLevel: 0.65,
    padLevel: 0.45,
    padCutoff: 1800,
    reverb: 0.16,
    bellChance: 0.15,
    bellLevel: 0.22,
    airLevel: 0.3,
  }),
  mountain: define({
    id: 'mountain',
    label: '西岳云海',
    root: 62,
    tempo: 70,
    chords: [maj(0), maj(7), maj(5), maj(0)], // D A G D
    motifIds: ['open', 'high', 'gentle', 'arch'],
    melodyRange: [79, 96],
    density: 0.62,
    voice: 'flute',
    arpVoice: 'kalimba',
    backing: 'pad',
    pulse: 'none',
    arpLevel: 0,
    padLevel: 0.8,
    padCutoff: 2000,
    reverb: 0.22,
    bellChance: 0.3,
    bellLevel: 0.3,
    airLevel: 0.8,
  }),
  cave: define({
    id: 'cave',
    label: '悬塑梵音',
    root: 65, // F4
    tempo: 68,
    chords: [maj(0), maj(5), maj(7), maj(0)], // F Bb C F
    motifIds: ['open', 'gentle', 'fall', 'turn'],
    melodyRange: [69, 89],
    density: 0.62,
    voice: 'flute',
    arpVoice: 'kalimba',
    backing: 'pad',
    pulse: 'none',
    arpLevel: 0,
    padLevel: 0.75,
    padCutoff: 1600,
    reverb: 0.22,
    bellChance: 0.32,
    bellLevel: 0.3,
    airLevel: 0.3,
  }),
  pagoda: define({
    id: 'pagoda',
    label: '木塔风铃',
    root: 62,
    tempo: 72,
    chords: [maj(0), maj(5), maj(0), maj(7)], // D G D A
    motifIds: ['turn', 'descend', 'open', 'arch'],
    melodyRange: [69, 91],
    density: 0.72,
    voice: 'marimba',
    arpVoice: 'marimba',
    backing: 'both',
    pulse: 'wood',
    arpLevel: 0.5,
    padLevel: 0.55,
    padCutoff: 1700,
    reverb: 0.18,
    bellChance: 0.3,
    bellLevel: 0.3,
    airLevel: 0.35,
  }),
  garden: define({
    id: 'garden',
    label: '片石假山',
    root: 67, // G4
    tempo: 72,
    chords: [maj(0), maj(5), maj(0), maj(7)], // G C G D
    motifIds: ['gentle', 'flowB', 'fall', 'open'],
    melodyRange: [74, 93],
    density: 0.7,
    voice: 'flute',
    arpVoice: 'kalimba',
    backing: 'arp-flow',
    pulse: 'none',
    arpLevel: 0.55,
    padLevel: 0.5,
    padCutoff: 1800,
    reverb: 0.18,
    bellChance: 0.15,
    bellLevel: 0.22,
    airLevel: 0.45,
    waterDrops: true,
  }),
  temple: define({
    id: 'temple',
    label: '祈年殿',
    root: 60, // C4
    tempo: 72,
    chords: [maj(0), maj(5), maj(7), maj(0)], // C F G C
    motifIds: ['open', 'rise', 'arch', 'gentle'],
    melodyRange: [67, 89],
    density: 0.62,
    voice: 'guzheng',
    arpVoice: 'kalimba',
    backing: 'pad',
    pulse: 'none',
    arpLevel: 0,
    padLevel: 0.75,
    padCutoff: 1750,
    reverb: 0.22,
    bellChance: 0.32,
    bellLevel: 0.3,
    airLevel: 0.4,
  }),
};

export const DEFAULT_THEME: ThemeId = 'home';

/**
 * 这些场景已经自带环境音/配乐（西湖水声与南屏钟、汴京市声、莫高窟声音），
 * 进入时主站配乐自动让位，避免两层声音叠在一起。
 */
export const SCENES_WITH_OWN_AUDIO: ReadonlySet<string> = new Set([
  'west-lake',
  'qingming-bianjing',
  'mogaoku',
]);

const SCENE_THEMES: Record<string, ThemeId> = {
  'hall-of-prayer': 'temple',
  'qianli-jiangshan': 'scroll',
  'qingming-riverside': 'song',
  'qingming-wuhan': 'song',
  'huawei-wuhan-yanjiusuo': 'campus',
  'yellow-crane-tower': 'tower',
  'suzhou-museum': 'garden',
  huashan: 'mountain',
  xiaoxitian: 'cave',
  'shijia-pagoda': 'pagoda',
};

export function themeForScene(sceneId: string): Theme | null {
  if (SCENES_WITH_OWN_AUDIO.has(sceneId)) return null;
  return THEMES[SCENE_THEMES[sceneId] ?? DEFAULT_THEME] ?? null;
}
