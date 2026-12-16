import { NextRequest, NextResponse } from 'next/server';
import JSZip from 'jszip';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getWorkspaceRoot } from '@/lib/workspaceDir';
import crypto from 'node:crypto';
import type { ProjectSpec, ValidationCheck } from '@/types/project';

const WORKSPACE_ROOT = getWorkspaceRoot();

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'File ZIP tidak ditemukan.' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const zip = await JSZip.loadAsync(buffer);

    const workspaceId = crypto.randomUUID().slice(0, 12);
    const targetDir = path.join(WORKSPACE_ROOT, workspaceId);
    await fs.mkdir(targetDir, { recursive: true });

    const entryNames: string[] = [];
    const syncFiles: Record<string, string> = {};
    for (const [relPath, entry] of Object.entries(zip.files)) {
      if (entry.dir) continue;
      const normalized = path.posix.normalize(relPath).replace(/^(\.\.(\/|$))+/, '');
      const destPath = path.join(targetDir, normalized);
      await fs.mkdir(path.dirname(destPath), { recursive: true });
      const content = await entry.async('nodebuffer');
      await fs.writeFile(destPath, content);
      entryNames.push(normalized);
      if (
        normalized === 'project.json' ||
        normalized.startsWith('public/') ||
        normalized.startsWith('src/')
      ) {
        syncFiles[normalized] = content.toString('base64');
      }
    }

    const checks: ValidationCheck[] = [];
    const hasProjectJson = entryNames.includes('project.json');
    checks.push({
      id: '7A-PROJECT-JSON',
      label: 'project.json di akar ZIP',
      status: hasProjectJson ? 'PASS' : 'BLOCKED',
      detail: hasProjectJson ? 'Ditemukan di akar paket' : 'Wajib ada di akar ZIP (§7A)',
    });

    if (!hasProjectJson) {
      return NextResponse.json({ workspaceId, checks, project: null }, { status: 422 });
    }

    const projectRaw = await fs.readFile(path.join(targetDir, 'project.json'), 'utf-8');
    const project = JSON.parse(projectRaw) as ProjectSpec;

    const audioRel = project.audio ? `public/${project.audio.replace(/^\/+/, '')}` : 'public/audio/vo.wav';
    const hasAudio = entryNames.includes(audioRel);
    checks.push({
      id: '7A-VO-AUDIO',
      label: `Audio VO (${audioRel})`,
      status: hasAudio ? 'PASS' : 'BLOCKED',
      detail: hasAudio ? 'Audio aktual terverifikasi' : 'File VO aktual wajib ada (§7A)',
    });

    const missingLayers: string[] = [];
    for (const shot of project.shots ?? []) {
      for (const layer of shot.layers ?? []) {
        const expected = `public/${layer.src.replace(/^\/+/, '')}`;
        if (!entryNames.includes(expected)) {
          missingLayers.push(expected);
        }
      }
    }
    checks.push({
      id: '7A-LAYERS',
      label: 'Asset Layer SVG/PNG',
      status: missingLayers.length === 0 ? 'PASS' : 'BLOCKED',
      detail:
        missingLayers.length === 0
          ? 'Seluruh src layer ditemukan'
          : `Hilang: ${missingLayers.join(', ')}`,
    });

    const hasManifest = entryNames.includes('manifest.json');
    const hasQc = entryNames.includes('qc.json');
    checks.push({
      id: '7A-METADATA',
      label: 'manifest.json & qc.json',
      status: hasManifest && hasQc ? 'PASS' : 'WARN',
      detail:
        hasManifest && hasQc
          ? 'Lengkap dengan SHA-256'
          : 'Disarankan menyertakan manifest.json & qc.json',
    });

    const workerUrl = process.env.INSTABOX_RENDER_URL;
    if (workerUrl) {
      try {
        await fetch(`${workerUrl.replace(/\/$/, '')}/workspace/${encodeURIComponent(workspaceId)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ files: syncFiles }),
        });
      } catch {
        // Non-fatal; render route can still fall back to local /tmp if same instance
      }
    }

    return NextResponse.json({ workspaceId, checks, project });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memproses ZIP.' },
      { status: 500 }
    );
  }
}
