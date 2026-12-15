import { NextRequest, NextResponse } from 'next/server';
import { buildInstaBoxHeaders, getInstaBoxConfig, parseSrtToCaptionCues } from '@/lib/instabox';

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
      const parsed = JSON.parse(rawText) as { srt?: string; text?: string };
      if (typeof parsed.srt === 'string') {
        srt = parsed.srt;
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
