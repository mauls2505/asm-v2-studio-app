import { NextRequest, NextResponse } from 'next/server';
import { buildInstaBoxHeaders, getInstaBoxConfig, parseSrtToCaptionCues } from '@/lib/instabox';

function formatSrtTimestamp(sec: number): string {
  const msTotal = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(msTotal / 3600000);
  const m = Math.floor((msTotal % 3600000) / 60000);
  const s = Math.floor((msTotal % 60000) / 1000);
  const ms = msTotal % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export async function POST(req: NextRequest) {
  const cfg = getInstaBoxConfig();
  if (!cfg.speechUrl) {
    return NextResponse.json(
      { error: 'INSTABOX_SPEECH_URL belum diatur di environment variables.' },
      { status: 503 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    const fpsRaw = formData.get('fps');
    const fps = typeof fpsRaw === 'string' && Number(fpsRaw) > 0 ? Number(fpsRaw) : 30;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'File audio (.wav / .mp3) wajib diunggah.' }, { status: 400 });
    }

    const upstreamForm = new FormData();
    upstreamForm.append('file', file, file.name || 'audio.wav');
    upstreamForm.append('output', 'srt');

    const upstream = await fetch(`${cfg.speechUrl}${cfg.speechSttPath}`, {
      method: 'POST',
      headers: buildInstaBoxHeaders(cfg.speechApiKey, cfg.edgeToken),
      body: upstreamForm,
    });

    const rawText = await upstream.text();
    if (!upstream.ok) {
      let errJson: { error?: string; detail?: string } | null = null;
      try {
        errJson = JSON.parse(rawText);
      } catch {
        errJson = null;
      }
      return NextResponse.json(
        {
          error:
            errJson?.error ??
            errJson?.detail ??
            `InstaBox Whisper STT mengembalikan HTTP ${upstream.status}`,
        },
        { status: upstream.status }
      );
    }

    let srt = rawText;
    try {
      const parsed = JSON.parse(rawText) as {
        srt?: string;
        text?: string;
        segments?: Array<{ start?: number; end?: number; text?: string }>;
      };
      if (typeof parsed.srt === 'string') {
        srt = parsed.srt;
      } else if (Array.isArray(parsed.segments) && parsed.segments.length > 0) {
        srt = parsed.segments
          .filter((seg) => typeof seg.text === 'string' && seg.text.trim())
          .map((seg, idx) => {
            const start = formatSrtTimestamp(Number(seg.start) || 0);
            const end = formatSrtTimestamp(Number(seg.end) || 0);
            return `${idx + 1}\n${start} --> ${end}\n${(seg.text || '').trim()}`;
          })
          .join('\n\n') + '\n';
      } else if (typeof parsed.text === 'string' && !srt.includes('-->')) {
        srt = `1\n00:00:00,000 --> 00:00:05,000\n${parsed.text}\n`;
      }
    } catch {
      // Upstream returned plain SRT text directly
    }

    const cues = parseSrtToCaptionCues(srt, fps);
    return NextResponse.json({ srt, cues, fps });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menghubungi Whisper STT di InstaBox.' },
      { status: 500 }
    );
  }
}
