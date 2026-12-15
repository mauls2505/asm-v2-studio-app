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

async function getBundleLocation(publicDir) {
  // If custom public assets exist, bundle with that publicDir; otherwise reuse base bundle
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

const server = http.createServer(async (req, res) => {
  const url = req.url?.split('?')[0] || '/';

  if (req.method === 'GET' && url === '/health') {
    if (!isAuthorized(req)) {
      return sendJson(res, 404, { error: 'Not found' });
    }
    return sendJson(res, 200, {
      status: 'AVAILABLE',
      service: 'asm-instabox-render',
      port: PORT,
    });
  }

  if (req.method === 'POST' && url === '/render') {
    if (!isAuthorized(req)) {
      return sendJson(res, 401, { error: 'Unauthorized' });
    }

    const jobId = crypto.randomUUID().slice(0, 12);
    const jobDir = path.join(WORKSPACE_ROOT, jobId);

    try {
      const body = await readJsonBody(req);
      const project = body.project;
      const quality = body.quality === 'final' ? 'final' : 'preview';
      const publicAssets = body.publicAssets && typeof body.publicAssets === 'object'
        ? body.publicAssets
        : {};

      if (!project) {
        return sendJson(res, 400, { error: 'project payload wajib diisi.' });
      }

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

      const mp4Buffer = await fs.readFile(outPath);
      res.writeHead(200, {
        'Content-Type': 'video/mp4',
        'Content-Disposition': `attachment; filename="${project.projectId ?? 'asm-video'}-${quality}.mp4"`,
        'Content-Length': mp4Buffer.length,
      });
      res.end(mp4Buffer);
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Render MP4 di InstaBox gagal.',
      });
    } finally {
      await fs.rm(jobDir, { recursive: true, force: true }).catch(() => {});
    }
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[asm-instabox-render] listening on port ${PORT}`);
});
