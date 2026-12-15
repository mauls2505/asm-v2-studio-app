import { NextRequest, NextResponse } from 'next/server';
import { buildInstaBoxHeaders, getInstaBoxConfig } from '@/lib/instabox';

export async function POST(req: NextRequest) {
  const cfg = getInstaBoxConfig();
  if (!cfg.speechUrl) {
    return NextResponse.json(
      { error: 'INSTABOX_SPEECH_URL belum diatur di environment variables.' },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const voice = typeof body.voice === 'string' && body.voice.trim() ? body.voice.trim() : 'af_heart';
    const speed = typeof body.speed === 'number' && Number.isFinite(body.speed) ? body.speed : 1.0;

    if (!text) {
      return NextResponse.json({ error: 'Teks naskah VO wajib diisi.' }, { status: 400 });
    }

    const upstream = await fetch(`${cfg.speechUrl}${cfg.speechTtsPath}`, {
      method: 'POST',
      headers: buildInstaBoxHeaders(cfg.speechApiKey, cfg.edgeToken, {
        'Content-Type': 'application/json',
      }),
      body: JSON.stringify({ text, voice, speed }),
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      let errJson: { error?: string; detail?: string } | null = null;
      try {
        errJson = JSON.parse(errText);
      } catch {
        errJson = null;
      }
      return NextResponse.json(
        {
          error:
            errJson?.error ??
            errJson?.detail ??
            `InstaBox Kokoro TTS mengembalikan HTTP ${upstream.status}`,
        },
        { status: upstream.status }
      );
    }

    const wavBuffer = await upstream.arrayBuffer();
    return new NextResponse(wavBuffer, {
      status: 200,
      headers: {
        'Content-Type': upstream.headers.get('Content-Type') || 'audio/wav',
        'Content-Disposition': 'attachment; filename="kokoro-vo.wav"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menghubungi Kokoro TTS di InstaBox.' },
      { status: 500 }
    );
  }
}
