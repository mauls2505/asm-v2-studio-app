import type { ProjectSpec } from '@/types/project';
import { DEFAULT_SUBTITLE_STYLE } from './subtitlePresets';

export const SAMPLE_PROJECT: ProjectSpec = {
  projectId: 'DEMO_STUDIO_PROJECT',
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 180,
  mode: 'spatial',
  subtitleStyle: DEFAULT_SUBTITLE_STYLE,
  captions: [
    {
      start_frame: 0,
      end_frame_exclusive: 90,
      text: 'Preview dan edit subtitle langsung tanpa kotak latar dengan jumlah kata yang bisa diatur.',
    },
    {
      start_frame: 90,
      end_frame_exclusive: 180,
      text: 'Unggah paket ZIP proyek Anda untuk mulai merender video MP4.',
    },
  ],
  shots: [
    {
      start: 0,
      end: 90,
      label: 'Scene 01 · Intro',
      cam: [0, 80],
      zoom: [1.0, 1.08],
      spatial: { enabled: true, bgColor: '#0F172A', accentColor: '#3B82F6' },
      layers: [],
    },
    {
      start: 90,
      end: 180,
      label: 'Scene 02 · Showcase',
      cam: [80, -40],
      zoom: [1.08, 1.0],
      spatial: { enabled: true, bgColor: '#111827', accentColor: '#6366F1' },
      layers: [],
    },
  ],
};
