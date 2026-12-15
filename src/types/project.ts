export interface LayerSpec {
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  k: number;
  anim?: 'bob' | 'sway';
  speed?: number;
  amount?: number;
  phase?: number;
}

export interface SpatialBackdropSpec {
  enabled: boolean;
  accentColor?: string;
  bgColor?: string;
}

export interface ShotSpec {
  start: number;
  end: number;
  label?: string;
  cam: [number, number];
  zoom: [number, number];
  layers: LayerSpec[];
  spatial?: SpatialBackdropSpec;
}

export interface CaptionCue {
  start_frame: number;
  end_frame_exclusive: number;
  text: string;
}

export type SubtitlePresetId =
  | 'karaoke-clean'
  | 'karaoke-gold'
  | 'bold-reels'
  | 'kinetic-pop'
  | 'minimal-shadow'
  | 'neon-glow'
  | 'editorial-serif'
  | 'classic-box';

export interface SubtitleStyleSpec {
  preset: SubtitlePresetId;
  position: 'bottom' | 'center' | 'top';
  fontFamily: string;
  fontSize: number;
  textColor: string;
  bgColor: string;
  accentColor: string;
  uppercase: boolean;
  showBox: boolean;
  wordsPerChunk: number;
  karaokeSync: boolean;
}

export interface ProjectSpec {
  projectId?: string;
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  audio?: string;
  mode?: '2.5d' | 'spatial';
  subtitleStyle?: SubtitleStyleSpec;
  captions: CaptionCue[];
  shots: ShotSpec[];
}

export interface ValidationCheck {
  id: string;
  label: string;
  status: 'PASS' | 'BLOCKED' | 'WARN';
  detail: string;
}
