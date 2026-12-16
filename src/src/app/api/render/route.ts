import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';

function getWorkspaceRoot(): string {
  if (process.env.ASM_WORKSPACE_DIR) return process.env.ASM_WORKSPACE_DIR;
  if (process.env.VERCEL) return '/tmp/.asm-workspace';
  return path.join(process.cwd(), '.asm-workspace');
}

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

export async function GET(req: Request) {
  const workerUrl = process.env.INSTABOX_RENDER_URL;
  if (!workerUrl) {
    return NextResponse.json({ error: 'INSTABOX_RENDER_URL not configured' }, { status: 500 });
  }
  const { searchParams } = new URL(req.url);
  const jobId = searchParams.get('jobId');
  if (!jobId) {
    return NextResponse.json({ error: 'Missing jobId' }, { status: 400 });
  }
  const base = workerUrl.replace(/\/$/, '');
  if (searchParams.get('download') === '1') {
    const dl = await fetch(`${base}/render/download/${encodeURIComponent(jobId)}`);
    if (!dl.ok) return NextResponse.json({ error: 'Render output not ready' }, { status: dl.status });
    return new NextResponse(dl.body, {
      status: 200,
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Disposition': `attachment; filename="asm-render-${jobId}.mp4"`,
      },
    });
  }
  const st = await fetch(`${base}/render/status/${encodeURIComponent(jobId)}`);
  const data = await st.json();
  return NextResponse.json(data, { status: st.status });
}

export async function POST(req: Request) {
  const body = await req.json();
  const workerUrl = process.env.INSTABOX_RENDER_URL;
  if (!workerUrl) {
    return NextResponse.json({ error: 'INSTABOX_RENDER_URL not configured' }, { status: 500 });
  }

  const wsDir = body.workspaceDir
    || (body.workspaceId && body.workspaceId !== 'demo' ? path.join(getWorkspaceRoot(), String(body.workspaceId)) : null);
  const publicAssets = wsDir ? collectDirBase64(path.join(wsDir, 'public')) : {};
  const customSrc = wsDir && fs.existsSync(path.join(wsDir, 'src/index.ts'))
    ? collectDirBase64(path.join(wsDir, 'src'))
    : null;

  const upstream = await fetch(`${workerUrl.replace(/\/$/, '')}/render`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      workspaceId: body.workspaceId || null,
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
