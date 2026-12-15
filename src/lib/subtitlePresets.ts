import type { SubtitlePresetId, SubtitleStyleSpec } from '@/types/project';

export interface SubtitlePresetOption {
  id: SubtitlePresetId;
  name: string;
  desc: string;
  style: SubtitleStyleSpec;
}

export interface FontOption {
  label: string;
  value: string;
}

export const FONT_OPTIONS: FontOption[] = [
  { label: 'Inter — Modern Clean Sans', value: "'Inter', system-ui, sans-serif" },
  { label: 'Montserrat — Bold Social / Shorts', value: "'Montserrat', sans-serif" },
  { label: 'Poppins — Friendly Geometric', value: "'Poppins', sans-serif" },
  { label: 'Bebas Neue — Tall Viral Reels', value: "'Bebas Neue', sans-serif" },
  { label: 'Anton — Ultra-Thick Impact', value: "'Anton', sans-serif" },
  { label: 'Oswald — Condensed Punchy', value: "'Oswald', sans-serif" },
  { label: 'Cinzel — Epic / Historical Serif', value: "'Cinzel', serif" },
  { label: 'Playfair Display — Editorial Luxury', value: "'Playfair Display', serif" },
  { label: 'Space Grotesk — Modern Tech', value: "'Space Grotesk', sans-serif" },
  { label: 'JetBrains Mono — Code / Cyber', value: "'JetBrains Mono', monospace" },
  { label: 'Bangers — Comic / Cartoon Pop', value: "'Bangers', cursive" },
  { label: 'Georgia — Classic Serif', value: 'Georgia, Times New Roman, serif' },
];

export const SUBTITLE_PRESETS: SubtitlePresetOption[] = [
  {
    id: 'karaoke-clean',
    name: 'Karaoke Word Sync',
    desc: 'Tanpa box, sorotan kata biru bersih',
    style: {
      preset: 'karaoke-clean',
      position: 'bottom',
      fontFamily: "'Montserrat', sans-serif",
      fontSize: 48,
      textColor: '#FFFFFF',
      bgColor: 'rgba(15, 23, 42, 0.85)',
      accentColor: '#38BDF8',
      uppercase: false,
      showBox: false,
      wordsPerChunk: 3,
      karaokeSync: true,
    },
  },
  {
    id: 'karaoke-gold',
    name: 'Karaoke Gold Punch',
    desc: 'Tanpa box, kapital tebal sorotan emas',
    style: {
      preset: 'karaoke-gold',
      position: 'center',
      fontFamily: "'Anton', sans-serif",
      fontSize: 58,
      textColor: '#FFFFFF',
      bgColor: 'rgba(9, 9, 11, 0.85)',
      accentColor: '#FACC15',
      uppercase: true,
      showBox: false,
      wordsPerChunk: 2,
      karaokeSync: true,
    },
  },
  {
    id: 'bold-reels',
    name: 'Reels / Shorts Bold',
    desc: 'Tanpa box, 2 kata per tampil + hijau neon',
    style: {
      preset: 'bold-reels',
      position: 'center',
      fontFamily: "'Bebas Neue', sans-serif",
      fontSize: 64,
      textColor: '#F8FAFC',
      bgColor: 'rgba(9, 9, 11, 0.85)',
      accentColor: '#4ADE80',
      uppercase: true,
      showBox: false,
      wordsPerChunk: 2,
      karaokeSync: true,
    },
  },
  {
    id: 'kinetic-pop',
    name: 'Kinetic Pop',
    desc: 'Tanpa box, efek memantul tiap pergantian',
    style: {
      preset: 'kinetic-pop',
      position: 'center',
      fontFamily: "'Bangers', cursive",
      fontSize: 60,
      textColor: '#FFE600',
      bgColor: 'rgba(9, 9, 11, 0.85)',
      accentColor: '#FFFFFF',
      uppercase: true,
      showBox: false,
      wordsPerChunk: 3,
      karaokeSync: false,
    },
  },
  {
    id: 'minimal-shadow',
    name: 'Minimalist Cinema',
    desc: 'Tanpa box, bayangan lembut penuh kalimat',
    style: {
      preset: 'minimal-shadow',
      position: 'bottom',
      fontFamily: "'Inter', system-ui, sans-serif",
      fontSize: 42,
      textColor: '#FFFFFF',
      bgColor: 'rgba(15, 23, 42, 0.85)',
      accentColor: '#94A3B8',
      uppercase: false,
      showBox: false,
      wordsPerChunk: 0,
      karaokeSync: false,
    },
  },
  {
    id: 'neon-glow',
    name: 'Neon Cyber Glow',
    desc: 'Tanpa box, pendar neon cyan',
    style: {
      preset: 'neon-glow',
      position: 'bottom',
      fontFamily: "'Space Grotesk', sans-serif",
      fontSize: 46,
      textColor: '#E0F2FE',
      bgColor: 'rgba(10, 14, 28, 0.84)',
      accentColor: '#22D3EE',
      uppercase: true,
      showBox: false,
      wordsPerChunk: 3,
      karaokeSync: true,
    },
  },
  {
    id: 'editorial-serif',
    name: 'Editorial Serif',
    desc: 'Tanpa box, gaya dokumenter klasik',
    style: {
      preset: 'editorial-serif',
      position: 'bottom',
      fontFamily: "'Cinzel', serif",
      fontSize: 44,
      textColor: '#F8FAFC',
      bgColor: 'rgba(15, 23, 42, 0.85)',
      accentColor: '#FBBF24',
      uppercase: false,
      showBox: false,
      wordsPerChunk: 4,
      karaokeSync: true,
    },
  },
  {
    id: 'classic-box',
    name: 'Classic Dark Box',
    desc: 'Dengan kotak gelap untuk latar ramai',
    style: {
      preset: 'classic-box',
      position: 'bottom',
      fontFamily: "'Poppins', sans-serif",
      fontSize: 42,
      textColor: '#FFFFFF',
      bgColor: 'rgba(15, 23, 42, 0.88)',
      accentColor: '#3B82F6',
      uppercase: false,
      showBox: true,
      wordsPerChunk: 0,
      karaokeSync: false,
    },
  },
];

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyleSpec = SUBTITLE_PRESETS[0].style;
