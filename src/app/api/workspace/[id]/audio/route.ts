import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { getWorkspaceRoot } from '@/lib/workspaceDir';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const targetWorkspaceId = id === 'demo' || !id ? crypto.randomUUID().slice(0, 12) : id;

    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'File audio tidak ditemukan.' }, { status: 400 });
    }

    const audioRel = 'audio/vo.wav';
    const destPath = path.join(getWorkspaceRoot(), targetWorkspaceId, 'public', audioRel);
    await fs.mkdir(path.dirname(destPath), { recursive: true });
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(destPath, buffer);

    return NextResponse.json({
      workspaceId: targetWorkspaceId,
      audio: audioRel,
      bytes: buffer.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menyimpan audio VO ke workspace.' },
      { status: 500 }
    );
  }
}
