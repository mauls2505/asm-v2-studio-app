import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, '..');
const WORKSPACE_ROOT = process.env.INSTABOX_RENDER_WORK_DIR || '/tmp/asm-instabox-render';
const PORT = Number(process.env.PORT || 39525);
const API_KEY = process.env.INSTABOX_RENDER_API_KEY?.trim() || '';

let cachedBundleLocation = null;
const jobs = new Map();

async function getBundleLocation(publicDir) {
  if (publicDir) {
    return bundle({
      entryPoint: path.join(APP_ROOT, 'src/remotion/index.ts'),
      publicDir,
    });
  }
  if (!cachedBundleLocation) {
    cachedBundleLocation = await bundle({
      entryPoint: path.join(APP_ROOT, 'src/remotion/index.ts'),
    });
  }
  return cachedBundleLocation;
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function isAuthorized(req) {
  if (!API_KEY) return true;
  const headerKey = req.headers['x-api-key'];
  const authHeader = req.headers['authorization'];
  const bearer = typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  return headerKey === API_KEY || bearer === API_KEY;
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf-8'));
}

async function executeRender(jobDir, project, quality, publicAssets) {
  const publicDir = path.join(jobDir, 'public');
  const assetEntries = Object.entries(publicAssets);
  let hasPublicDir = false;

  if (assetEntries.length > 0) {
    await fs.mkdir(publicDir, { recursive: true });
    for (const [relPath, b64] of assetEntries) {
      if (typeof b64 !== 'string') continue;
      const safeRel = path.posix.normalize(relPath).replace(/^(\.\.(\/|$))+/, '');
      const dest = path.join(publicDir, safeRel);
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.writeFile(dest, Buffer.from(b64, 'base64'));
    }
    hasPublicDir = true;
  } else {
    await fs.mkdir(jobDir, { recursive: true });
  }

  const bundleLocation = await getBundleLocation(hasPublicDir ? publicDir : null);
  const scale = quality === 'preview' ? 0.5 : 1;
  const inputProps = { project, showCaptions: true, showSafeZone: false };

  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: 'AsmProject',
    inputProps,
  });

  const outPath = path.join(jobDir, `render-${quality}.mp4`);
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

  return outPath;
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const pathname = parsedUrl.pathname;

  if (req.method === 'GET' && pathname === '/health') {
    if (!isAuthorized(req)) {
      return sendJson(res, 404, { error: 'Not found' });
    }
    return sendJson(res, 200, {
      status: 'AVAILABLE',
      service: 'asm-instabox-render',
      port: PORT,
    });
  }

  if (req.method === 'GET' && pathname === '/render/status') {
    if (!isAuthorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
    const jobId = parsedUrl.searchParams.get('jobId') || '';
    const job = jobs.get(jobId);
    if (!job) return sendJson(res, 404, { error: 'Job render tidak ditemukan.' });
    return sendJson(res, 200, {
      jobId,
      status: job.status,
      error: job.error || null,
    });
  }

  if (req.method === 'GET' && pathname === '/render/download') {
    if (!isAuthorized(req)) return sendJson(res, 401, { error: 'Unauthorized' });
    const jobId = parsedUrl.searchParams.get('jobId') || '';
    const job = jobs.get(jobId);
    if (!job || job.status !== 'done' || !job.outPath) {
      return sendJson(res, 404, { error: 'File hasil render belum siap atau tidak ditemukan.' });
    }
    try {
      const mp4Buffer = await fs.readFile(job.outPath);
      res.writeHead(200, {
        'Content-Type': 'video/mp4',
        'Content-Disposition': `attachment; filename="${job.filename}"`,
        'Content-Length': mp4Buffer.length,
      });
      res.end(mp4Buffer);
    } finally {
      jobs.delete(jobId);
      await fs.rm(job.jobDir, { recursive: true, force: true }).catch(() => {});
    }
    return;
  }

  if (req.method === 'POST' && pathname === '/render') {
    if (!isAuthorized(req)) {
      return sendJson(res, 401, { error: 'Unauthorized' });
    }

    const jobId = crypto.randomUUID().slice(0, 12);
    const jobDir = path.join(WORKSPACE_ROOT, jobId);

    try {
      const body = await readJsonBody(req);
      const project = body.project;
      const quality = body.quality === 'final' ? 'final' : 'preview';
      const isAsync = body.async === true;
      const publicAssets = body.publicAssets && typeof body.publicAssets === 'object'
        ? body.publicAssets
        : {};

      if (!project) {
        return sendJson(res, 400, { error: 'project payload wajib diisi.' });
      }

      const filename = `${project.projectId ?? 'asm-video'}-${quality}.mp4`;

      if (isAsync) {
        const job = { status: 'queued', jobDir, filename, outPath: null, error: null };
        jobs.set(jobId, job);

        (async () => {
          job.status = 'rendering';
          try {
            job.outPath = await executeRender(jobDir, project, quality, publicAssets);
            job.status = 'done';
          } catch (err) {
            job.status = 'error';
            job.error = err instanceof Error ? err.message : 'Render MP4 di InstaBox gagal.';
            await fs.rm(jobDir, { recursive: true, force: true }).catch(() => {});
          }
        })();

        return sendJson(res, 202, { jobId, status: 'queued' });
      }

      const outPath = await executeRender(jobDir, project, quality, publicAssets);
      const mp4Buffer = await fs.readFile(outPath);
      res.writeHead(200, {
        'Content-Type': 'video/mp4',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': mp4Buffer.length,
      });
      res.end(mp4Buffer);
      await fs.rm(jobDir, { recursive: true, force: true }).catch(() => {});
    } catch (err) {
      await fs.rm(jobDir, { recursive: true, force: true }).catch(() => {});
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Render MP4 di InstaBox gagal.',
      });
    }
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[asm-instabox-render] listening on port ${PORT}`);
});
