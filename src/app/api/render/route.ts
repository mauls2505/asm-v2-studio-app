import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';

function collectDirBase64(dirPath: string, baseDir = dirPath): Record<string, string> {
  const out: Record<string, string> = {};
  if (!fs.existsSync(dirPath)) return out;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      Object.assign(out, collectDirBase64(full, baseDir));
    } else {
      out[path.relative(baseDir, full).replace(/\\/g, '/')] = fs.readFileSync(full).toString('base64');
    }
  }
  return out;
}

export async function POST(req: Request) {
  const body = await req.json();
  const workerUrl = process.env.INSTABOX_RENDER_URL;
  if (!workerUrl) {
    return NextResponse.json({ error: 'INSTABOX_RENDER_URL not configured' }, { status: 500 });
  }

  const wsDir = body.workspaceDir;
  const publicAssets = wsDir ? collectDirBase64(path.join(wsDir, 'public')) : {};
  const customSrc = wsDir && fs.existsSync(path.join(wsDir, 'src/index.ts'))
    ? collectDirBase64(path.join(wsDir, 'src'))
    : null;

  const upstream = await fetch(`${workerUrl.replace(/\/$/, '')}/render`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      compositionId: body.compositionId || 'AsmProject',
      mode: body.quality === 'preview' ? 'preview' : 'final',
      inputProps: { project: body.project },
      publicAssets,
      customSrc,
      projectJson: body.project,
    }),
  });

  const data = await upstream.json();
  return NextResponse.json(data, { status: upstream.status });
}
