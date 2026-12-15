import type { CaptionCue } from '@/types/project';

export interface InstaBoxConfig {
  speechUrl: string | null;
  speechApiKey: string | null;
  speechHealthPath: string;
  speechTtsPath: string;
  speechSttPath: string;
  renderUrl: string | null;
  renderApiKey: string | null;
  edgeToken: string | null;
}

export function getInstaBoxConfig(): InstaBoxConfig {
  const cleanUrl = (val?: string) => (val ? val.trim().replace(/\/+$/, '') : null);

  return {
    speechUrl: cleanUrl(process.env.INSTABOX_SPEECH_URL),
    speechApiKey: process.env.INSTABOX_SPEECH_API_KEY?.trim() || null,
    speechHealthPath: process.env.INSTABOX_SPEECH_HEALTH_PATH?.trim() || '/health',
    speechTtsPath: process.env.INSTABOX_SPEECH_TTS_PATH?.trim() || '/tts',
    speechSttPath: process.env.INSTABOX_SPEECH_STT_PATH?.trim() || '/stt',
    renderUrl: cleanUrl(process.env.INSTABOX_RENDER_URL),
    renderApiKey: process.env.INSTABOX_RENDER_API_KEY?.trim() || null,
    edgeToken: process.env.INSTABOX_EDGE_TOKEN?.trim() || null,
  };
}

export function buildInstaBoxHeaders(
  apiKey: string | null,
  edgeToken: string | null,
  extra: Record<string, string> = {}
): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  if (apiKey) {
    headers['x-api-key'] = apiKey;
    headers['Authorization'] = `Bearer ${apiKey}`;
  }
  if (edgeToken) {
    headers['x-instabox-edge-token'] = edgeToken;
    headers['Cookie'] = `instabox_edge_token=${edgeToken}`;
  }
  return headers;
}

function srtTimestampToSeconds(ts: string): number {
  const normalized = ts.trim().replace(',', '.');
  const parts = normalized.split(':');
  if (parts.length !== 3) return 0;
  const hours = Number(parts[0]) || 0;
  const mins = Number(parts[1]) || 0;
  const secs = Number(parts[2]) || 0;
  return hours * 3600 + mins * 60 + secs;
}

export function parseSrtToCaptionCues(srtText: string, fps: number = 30): CaptionCue[] {
  const safeFps = fps > 0 ? fps : 30;
  const blocks = srtText
    .replace(/\r\n/g, '\n')
    .trim()
    .split(/\n\s*\n/);

  const cues: CaptionCue[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) continue;

    const timeLineIndex = lines[0].includes('-->') ? 0 : 1;
    const timeLine = lines[timeLineIndex];
    if (!timeLine || !timeLine.includes('-->')) continue;

    const [startRaw, endRaw] = timeLine.split('-->');
    const startSec = srtTimestampToSeconds(startRaw);
    const endSec = srtTimestampToSeconds(endRaw);
    const text = lines
      .slice(timeLineIndex + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .trim();

    if (!text) continue;

    const startFrame = Math.max(0, Math.round(startSec * safeFps));
    const endFrame = Math.max(startFrame + 1, Math.round(endSec * safeFps));

    cues.push({
      start_frame: startFrame,
      end_frame_exclusive: endFrame,
      text,
    });
  }

  return cues;
}
