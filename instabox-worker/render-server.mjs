import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { bundle } from '@remotion/bundler';
import { getCompositions, renderMedia } from '@remotion/renderer';

const PORT = Number(process.env.PORT || 39525);
const JOB_TTL_MS = 30 * 60 * 1000;
const jobs = new Map();
const bundleCache = new Map();

setInterval(() => {
  const now = Date.now();
  for (const [id, job] of jobs.entries()) {
    if (now - job.createdAt > JOB_TTL_MS) {
      if (job.outputPath && fs.existsSync(job.outputPath)) fs.rmSync(job.outputPath, { force: true });
      jobs.delete(id);
    }
  }
}, 5 * 60 * 1000).unref();

async function getCachedBundle(entryPoint, publicDir, assetHash) {
  if (bundleCache.has(assetHash)) return bundleCache.get(assetHash);
  const loc = await bundle({ entryPoint, publicDir });
  bundleCache.set(assetHash, loc);
  return loc;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, jobs: jobs.size }));
  }

  if (req.method === 'GET' && req.url?.startsWith('/render/download/')) {
    const id = req.url.split('/').pop();
    const job = jobs.get(id);
    if (!job || !job.outputPath || !fs.existsSync(job.outputPath)) {
      res.writeHead(404);
      return res.end('Not found');
    }
    res.writeHead(200, { 'Content-Type': 'video/mp4' });
    return fs.createReadStream(job.outputPath).pipe(res);
  }

  if (req.method === 'GET' && req.url?.startsWith('/render/status/')) {
    const id = req.url.split('/').pop();
    const job = jobs.get(id);
    if (!job) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ status: job.status, error: job.error || null }));
  }

  if (req.method === 'POST' && req.url === '/render') {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const jobId = crypto.randomUUID();
    jobs.set(jobId, { status: 'queued', createdAt: Date.now() });
    res.writeHead(202, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ jobId }));

    (async () => {
      try {
        const tmpWork = fs.mkdtempSync(path.join(os.tmpdir(), 'asm-render-'));
        const publicDir = path.join(tmpWork, 'public');
        fs.mkdirSync(publicDir, { recursive: true });
        const hasher = crypto.createHash('sha256');

        for (const [rel, b64] of Object.entries(body.publicAssets || {})) {
          const safeRel = path.normalize(rel).replace(/^(\.\.(\/|\\|$))+/, '');
          const dest = path.join(publicDir, safeRel);
          fs.mkdirSync(path.dirname(dest), { recursive: true });
          const buf = Buffer.from(b64, 'base64');
          fs.writeFileSync(dest, buf);
          hasher.update(safeRel);
          hasher.update(buf);
        }

        let entryPoint = body.entryPoint || path.resolve(process.cwd(), 'src/remotion/index.ts');
        if (body.customSrc && body.customSrc['index.ts']) {
          const srcDir = path.join(tmpWork, 'src');
          fs.mkdirSync(srcDir, { recursive: true });
          if (body.projectJson) {
            fs.writeFileSync(path.join(tmpWork, 'project.json'), JSON.stringify(body.projectJson, null, 2));
          }
          for (const [rel, b64] of Object.entries(body.customSrc)) {
            const safeRel = path.normalize(rel).replace(/^(\.\.(\/|\\|$))+/, '');
            const dest = path.join(srcDir, safeRel);
            fs.mkdirSync(path.dirname(dest), { recursive: true });
            const buf = Buffer.from(b64, 'base64');
            fs.writeFileSync(dest, buf);
            hasher.update(safeRel);
            hasher.update(buf);
          }
          entryPoint = path.join(srcDir, 'index.ts');
        }

        const bundleLoc = await getCachedBundle(entryPoint, publicDir, hasher.digest('hex'));
        const comps = await getCompositions(bundleLoc, { inputProps: body.inputProps });
        const targetId = body.compositionId || 'AsmProject';
        const comp = comps.find((c) => c.id === targetId) ?? comps[0];
        if (!comp) throw new Error('No Remotion composition found in bundle');
        const outMp4 = path.join(tmpWork, 'out.mp4');
        const scale = body.mode === 'preview' ? 0.5 : 1.0;
        await renderMedia({
          composition: comp,
          serveUrl: bundleLoc,
          codec: 'h264',
          outputLocation: outMp4,
          inputProps: body.inputProps,
          scale,
        });
        jobs.set(jobId, { status: 'done', outputPath: outMp4, createdAt: Date.now() });
      } catch (err) {
        jobs.set(jobId, { status: 'error', error: String(err), createdAt: Date.now() });
      }
    })();
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, () => console.log(`ASM render worker listening on ${PORT}`));
