import { NextRequest, NextResponse } from 'next/server';
import path from 'node:path';
import fs from 'node:fs/promises';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { buildInstaBoxHeaders, getInstaBoxConfig } from '@/lib/instabox';
import { getWorkspaceRoot } from '@/lib/workspaceDir';
import type { ProjectSpec } from '@/types/project';

async function collectPublicAssetsBase64(publicDir: string): Promise<Record<string, string>> {
  const result: Record<string, string> = {};

  async function walk(dir: string) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile()) {
        const rel = path.relative(publicDir, fullPath).split(path.sep).join('/');
        const buf = await fs.readFile(fullPath);
        result[rel] = buf.toString('base64');
      }
    }
  }

  try {
    const stat = await fs.stat(publicDir);
    if (stat.isDirectory()) {
      await walk(publicDir);
    }
  } catch {
    // No public assets directory
  }

  return result;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const project = body.project as ProjectSpec | undefined;
    const workspaceId = (body.workspaceId as string | undefined) || 'demo';
    const quality = (body.quality as 'preview' | 'final' | undefined) || 'preview';

    if (!project) {
      return NextResponse.json({ error: 'project payload wajib diisi.' }, { status: 400 });
    }

    const cfg = getInstaBoxConfig();
    const workDir = path.join(getWorkspaceRoot(), workspaceId);
    const publicDir = path.join(workDir, 'public');

    // Mode Hybrid: Delegasikan render MP4 ke worker InstaBox
    if (cfg.renderUrl) {
      const publicAssets = await collectPublicAssetsBase64(publicDir);
      const upstream = await fetch(`${cfg.renderUrl}/render`, {
        method: 'POST',
        headers: buildInstaBoxHeaders(cfg.renderApiKey, cfg.edgeToken, {
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify({
          project,
          workspaceId,
          quality,
          publicAssets,
        }),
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
              `InstaBox Render Worker mengembalikan HTTP ${upstream.status}`,
          },
          { status: upstream.status }
        );
      }

      const mp4Buffer = await upstream.arrayBuffer();
      return new NextResponse(mp4Buffer, {
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Disposition': `attachment; filename="${project.projectId ?? 'asm-video'}-${quality}.mp4"`,
        },
      });
    }

    // Jika berjalan di Vercel tanpa INSTABOX_RENDER_URL
    if (process.env.VERCEL) {
      return NextResponse.json(
        {
          error:
            'INSTABOX_RENDER_URL belum diatur. Pada Vercel, render MP4 wajib didelegasikan ke worker InstaBox.',
        },
        { status: 503 }
      );
    }

    // Mode Lokal Fallback (non-Vercel)
    await fs.mkdir(workDir, { recursive: true });
    const outPath = path.join(workDir, `render-${quality}.mp4`);

    let hasPublicDir = false;
    try {
      const stat = await fs.stat(publicDir);
      hasPublicDir = stat.isDirectory();
    } catch {
      hasPublicDir = false;
    }

    const bundleLocation = await bundle({
      entryPoint: path.join(process.cwd(), 'src/remotion/index.ts'),
      publicDir: hasPublicDir ? publicDir : undefined,
    });

    const scale = quality === 'preview' ? 0.5 : 1;
    const inputProps = { project, showCaptions: true, showSafeZone: false };

    const composition = await selectComposition({
      serveUrl: bundleLocation,
      id: 'AsmProject',
      inputProps,
    });

    await renderMedia({
      composition: {
        ...composition,
        width: Math.round(project.width * scale),
        height: Math.round(project.height * scale),
      },
      serveUrl: bundleLocation,
      codec: 'h264',
      audioCodec: 'aac',
      outputLocation: outPath,
      inputProps,
    });

    const mp4Buffer = await fs.readFile(outPath);
    return new NextResponse(mp4Buffer, {
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Disposition': `attachment; filename="${project.projectId ?? 'asm-video'}-${quality}.mp4"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Render MP4 gagal.' },
      { status: 500 }
    );
  }
}
