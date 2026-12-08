export type ThemeId =
  | 'home'
  | 'lake'
  | 'tower'
  | 'scroll'
  | 'song'
  | 'campus'
  | 'mountain'
  | 'cave'
  | 'pagoda'
  | 'garden'
  | 'temple'
  | 'dunhuang';

export type ChordQuality = 'maj' | 'min';

/** 和弦根音相对主题主音的半音偏移。 */
export interface ChordSpec {
  root: number;
  quality: ChordQuality;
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

export type Texture = 'air' | 'water' | 'wood' | 'silk';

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
  bellChance: number;
  padLevel: number;
  padCutoff: number;
  pluckLevel: number;
  pluckCutoff: number;
  pluckWave: OscillatorType;
  bellLevel: number;
  airLevel: number;
  panWidth: number;
  texture: Texture;
}
