import { NextResponse } from 'next/server';
import { buildInstaBoxHeaders, getInstaBoxConfig } from '@/lib/instabox';

export async function GET() {
  const cfg = getInstaBoxConfig();
  const renderConfigured = Boolean(cfg.renderUrl);

  if (!cfg.speechUrl) {
    return NextResponse.json({
      speechConfigured: false,
      speechOk: false,
      renderConfigured,
      message: 'INSTABOX_SPEECH_URL belum diatur di environment variables.',
    });
  }

  try {
    const res = await fetch(`${cfg.speechUrl}${cfg.speechHealthPath}`, {
      method: 'GET',
      headers: buildInstaBoxHeaders(cfg.speechApiKey, cfg.edgeToken),
      cache: 'no-store',
    });

    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { raw: text.slice(0, 300) };
    }

    return NextResponse.json({
      speechConfigured: true,
      speechOk: res.ok,
      statusCode: res.status,
      renderConfigured,
      details: parsed,
    });
  } catch (err) {
    return NextResponse.json({
      speechConfigured: true,
      speechOk: false,
      renderConfigured,
      message: err instanceof Error ? err.message : 'Gagal menghubungi InstaBox Speech.',
    });
  }
}
