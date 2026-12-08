export type ThemeId =
  | 'home'
  | 'tower'
  | 'scroll'
  | 'song'
  | 'campus'
  | 'mountain'
  | 'cave'
  | 'pagoda'
  | 'garden'
  | 'temple';

/** 旋律音色：不同场景用不同主奏，避免听起来都是同一首曲子。 */
export type VoiceId = 'kalimba' | 'guzheng' | 'marimba' | 'flute' | 'bell';

/** 伴奏织体：分解和弦、柱式和弦或铺底。 */
export type BackingId = 'arp-up' | 'arp-flow' | 'stabs' | 'pad' | 'both';

/** 轻打击：沙锤或木鱼，用来给明快的场景一点律动。 */
export type PulseId = 'none' | 'shaker' | 'wood';

/** 和弦根音相对主题主音的半音偏移，全部使用大三和弦。 */
export interface ChordSpec {
  root: number;
}

/** 动机中的一个音：音阶级数、起始拍、时值（拍）、力度。 */
export interface MotifNote {
  deg: number;
  beat: number;
  len: number;
  vel: number;
}

export interface Motif {
  id: string;
  notes: MotifNote[];
}

export interface Theme {
  id: ThemeId;
  label: string;
  /** 主音 MIDI；旋律与和弦都相对它推导。 */
  root: number;
  scale: readonly number[];
  tempo: number;
  chords: readonly ChordSpec[];
  motifIds: readonly string[];
  melodyRange: readonly [number, number];
  /** 每个乐句出现旋律的概率。 */
  density: number;
  voice: VoiceId;
  arpVoice: VoiceId;
  backing: BackingId;
  pulse: PulseId;
  arpLevel: number;
  padLevel: number;
  padCutoff: number;
  /** 混响发送量，越大越空灵；明快的场景保持克制。 */
  reverb: number;
  bellChance: number;
  bellLevel: number;
  airLevel: number;
  waterDrops: boolean;
  panWidth: number;
}
