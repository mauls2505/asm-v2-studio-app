'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Player, type PlayerRef } from '@remotion/player';
import { AsmVideo } from '@/remotion/Video';
import { SAMPLE_PROJECT } from '@/lib/sampleProject';
import { DEFAULT_SUBTITLE_STYLE, FONT_OPTIONS, SUBTITLE_PRESETS } from '@/lib/subtitlePresets';
import type { CaptionCue, ProjectSpec, SubtitleStyleSpec, ValidationCheck } from '@/types/project';

export default function StudioPage() {
  const playerRef = useRef<PlayerRef>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [project, setProject] = useState<ProjectSpec>(SAMPLE_PROJECT);
  const [workspaceId, setWorkspaceId] = useState<string>('demo');
  const [dragActive, setDragActive] = useState(false);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [tab, setTab] = useState<'shots' | 'captions' | 'styles' | 'speech'>('styles');

  const [speechHealth, setSpeechHealth] = useState<{
    speechConfigured: boolean;
    speechOk: boolean;
    renderConfigured: boolean;
    message?: string;
  } | null>(null);
  const [ttsText, setTtsText] = useState(
    'In 1518, a sudden dancing mania swept through Strasbourg, baffling doctors and authorities alike.'
  );
  const [ttsVoice, setTtsVoice] = useState('af_heart');
  const [ttsSpeed, setTtsSpeed] = useState(1.0);
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsWavUrl, setTtsWavUrl] = useState<string | null>(null);
  const [ttsWavBlob, setTtsWavBlob] = useState<Blob | null>(null);
  const [sttFile, setSttFile] = useState<File | null>(null);
  const [sttLoading, setSttLoading] = useState(false);
  const [sttSrt, setSttSrt] = useState('');
  const [sttCues, setSttCues] = useState<CaptionCue[]>([]);
  const [speechMsg, setSpeechMsg] = useState<string | null>(null);
  const [speechErr, setSpeechErr] = useState<string | null>(null);

  const [showCaptions, setShowCaptions] = useState(true);
  const [showSafeZone, setShowSafeZone] = useState(false);

  const [checks, setChecks] = useState<ValidationCheck[]>([
    {
      id: 'DEMO',
      label: 'Mode Demo Spatial 3D + 2.5D',
      status: 'PASS',
      detail: 'Siap diputar. Unggah ZIP §7A untuk memuat proyek apa pun.',
    },
  ]);

  const [quality, setQuality] = useState<'preview' | 'final'>('preview');
  const [rendering, setRendering] = useState(false);
  const [renderSeconds, setRenderSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mp4Url, setMp4Url] = useState<string | null>(null);

  const subStyle: SubtitleStyleSpec = project.subtitleStyle ?? DEFAULT_SUBTITLE_STYLE;

  const assetBaseUrl = useMemo(
    () => (workspaceId !== 'demo' ? `/api/workspace/${workspaceId}` : undefined),
    [workspaceId]
  );

  const playerInputProps = useMemo(
    () => ({ project, assetBaseUrl, showCaptions, showSafeZone }),
    [project, assetBaseUrl, showCaptions, showSafeZone]
  );

  const playerStyle = useMemo(
    () => ({
      width: '100%',
      borderRadius: 14,
      overflow: 'hidden',
      border: '1px solid var(--border-strong)',
      boxShadow: 'var(--shadow)',
    }),
    []
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const ref = playerRef.current;
    if (!ref) return;
    const onFrame = (e: { detail: { frame: number } }) => {
      const next = e.detail.frame;
      setCurrentFrame((prev) => (prev === next ? prev : next));
    };
    ref.addEventListener('frameupdate', onFrame);
    return () => ref.removeEventListener('frameupdate', onFrame);
  }, [project]);

  useEffect(() => {
    if (!rendering) return;
    const start = Date.now();
    const timer = setInterval(() => {
      setRenderSeconds(Math.round((Date.now() - start) / 100) / 10);
    }, 100);
    return () => clearInterval(timer);
  }, [rendering]);

  async function processZipFile(file: File) {
    setErrorMsg(null);
    setMp4Url(null);

    const form = new FormData();
    form.append('file', file);

    const res = await fetch('/api/upload', { method: 'POST', body: form });
    const data = await res.json();
    if (data.checks) setChecks(data.checks);
    if (!res.ok || !data.project) {
      setErrorMsg(data.error ?? 'Paket ZIP belum memenuhi kontrak §7A.');
      return;
    }

    setWorkspaceId(data.workspaceId);
    setProject({
      ...data.project,
      subtitleStyle: data.project.subtitleStyle ?? DEFAULT_SUBTITLE_STYLE,
    });
    setCurrentFrame(0);
    playerRef.current?.seekTo(0);
  }

  async function handleRenderMp4() {
    setRendering(true);
    setRenderSeconds(0);
    setErrorMsg(null);
    setMp4Url(null);
    try {
      const res = await fetch('/api/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project, workspaceId, quality }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? 'Gagal render MP4');
      }
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const job = (await res.json()) as { jobId?: string };
        if (!job.jobId) throw new Error('Job ID render tidak diterima.');
        while (true) {
          await new Promise((r) => setTimeout(r, 3000));
          const stRes = await fetch(`/api/render?jobId=${encodeURIComponent(job.jobId)}`);
          const stData = (await stRes.json()) as { status?: string; error?: string };
          if (!stRes.ok || stData.status === 'error') {
            throw new Error(stData.error ?? 'Render MP4 di InstaBox gagal.');
          }
          if (stData.status === 'done') {
            const dlRes = await fetch(`/api/render?jobId=${encodeURIComponent(job.jobId)}&download=1`);
            if (!dlRes.ok) {
              const dlErr = await dlRes.json().catch(() => ({}));
              throw new Error(dlErr.error ?? 'Gagal mengunduh hasil MP4.');
            }
            const blob = await dlRes.blob();
            setMp4Url(URL.createObjectURL(blob));
            break;
          }
        }
      } else {
        const blob = await res.blob();
        setMp4Url(URL.createObjectURL(blob));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan render.');
    } finally {
      setRendering(false);
    }
  }

  function handleExportProjectJson() {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${project.projectId ?? 'project'}.json`;
    a.click();
  }

  function updateSubtitleStyle(patch: Partial<SubtitleStyleSpec>) {
    setProject((prev) => ({
      ...prev,
      subtitleStyle: { ...(prev.subtitleStyle ?? DEFAULT_SUBTITLE_STYLE), ...patch },
    }));
  }

  function updateCaption(index: number, patch: Partial<CaptionCue>) {
    setProject((prev) => ({
      ...prev,
      captions: prev.captions.map((c, i) => (i === index ? { ...c, ...patch } : c)),
    }));
  }

  function addCaption() {
    const start = currentFrame;
    const end = Math.min(project.durationInFrames, start + project.fps * 2);
    setProject((prev) => ({
      ...prev,
      captions: [
        ...prev.captions,
        { start_frame: start, end_frame_exclusive: Math.max(start + 15, end), text: 'Teks subtitle baru...' },
      ].sort((a, b) => a.start_frame - b.start_frame),
    }));
  }

  function deleteCaption(index: number) {
    setProject((prev) => ({
      ...prev,
      captions: prev.captions.filter((_, i) => i !== index),
    }));
  }

  async function refreshInstaBoxHealth() {
    try {
      const res = await fetch('/api/speech/health', { cache: 'no-store' });
      const data = await res.json();
      setSpeechHealth(data);
    } catch {
      setSpeechHealth({
        speechConfigured: false,
        speechOk: false,
        renderConfigured: false,
        message: 'Gagal memeriksa status InstaBox.',
      });
    }
  }

  useEffect(() => {
    refreshInstaBoxHealth();
  }, []);

  function splitTtsChunks(input: string, maxLen = 280): string[] {
    const clean = input.trim();
    if (!clean) return [];
    if (clean.length <= maxLen) return [clean];
    const sentences = clean.split(/(?<=[.!?\n])\s+/).filter(Boolean);
    const chunks: string[] = [];
    let current = '';
    for (const s of sentences) {
      if (s.length > maxLen) {
        if (current) {
          chunks.push(current);
          current = '';
        }
        const words = s.split(/\s+/);
        let part = '';
        for (const w of words) {
          if (part && part.length + 1 + w.length > maxLen) {
            chunks.push(part);
            part = w;
          } else {
            part = part ? `${part} ${w}` : w;
          }
        }
        if (part) chunks.push(part);
        continue;
      }
      if (current && current.length + 1 + s.length > maxLen) {
        chunks.push(current);
        current = s;
      } else {
        current = current ? `${current} ${s}` : s;
      }
    }
    if (current) chunks.push(current);
    return chunks;
  }

  function stitchWavBuffers(buffers: ArrayBuffer[]): Blob {
    if (buffers.length === 1) return new Blob([buffers[0]], { type: 'audio/wav' });
    let headerPrefix: Uint8Array | null = null;
    const pcmParts: Uint8Array[] = [];
    let totalPcmBytes = 0;

    for (const buf of buffers) {
      const view = new DataView(buf);
      const bytes = new Uint8Array(buf);
      let offset = 12;
      let dataStart = 44;
      let dataLen = Math.max(0, bytes.length - 44);
      while (offset + 8 <= bytes.length) {
        const id = String.fromCharCode(
          bytes[offset],
          bytes[offset + 1],
          bytes[offset + 2],
          bytes[offset + 3]
        );
        const size = view.getUint32(offset + 4, true);
        if (id === 'data') {
          dataStart = offset + 8;
          dataLen = Math.min(size, bytes.length - dataStart);
          break;
        }
        offset += 8 + size + (size % 2);
      }
      if (!headerPrefix) {
        headerPrefix = bytes.slice(0, dataStart);
      }
      const pcm = bytes.slice(dataStart, dataStart + dataLen);
      pcmParts.push(pcm);
      totalPcmBytes += pcm.length;
    }

    const prefix = headerPrefix ?? new Uint8Array(44);
    const out = new Uint8Array(prefix.length + totalPcmBytes);
    out.set(prefix, 0);
    let cursor = prefix.length;
    for (const part of pcmParts) {
      out.set(part, cursor);
      cursor += part.length;
    }
    const outView = new DataView(out.buffer);
    outView.setUint32(4, out.length - 8, true);
    outView.setUint32(prefix.length - 4, totalPcmBytes, true);
    return new Blob([out], { type: 'audio/wav' });
  }

  async function handleGenerateTts() {
    setTtsLoading(true);
    setSpeechErr(null);
    setSpeechMsg(null);
    try {
      const chunks = splitTtsChunks(ttsText, 280);
      if (chunks.length === 0) throw new Error('Teks naskah VO wajib diisi.');
      const buffers: ArrayBuffer[] = [];
      for (let i = 0; i < chunks.length; i++) {
        if (chunks.length > 1) {
          setSpeechMsg(`Memproses Kokoro TTS (${i + 1}/${chunks.length})...`);
        }
        const res = await fetch('/api/speech/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: chunks[i], voice: ttsVoice, speed: ttsSpeed }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error ?? `Kokoro TTS gagal (HTTP ${res.status})`);
        }
        buffers.push(await res.arrayBuffer());
      }
      const blob = stitchWavBuffers(buffers);
      setTtsWavBlob(blob);
      setTtsWavUrl(URL.createObjectURL(blob));
      setSpeechMsg(
        chunks.length > 1
          ? `Audio VO Kokoro berhasil dibuat (${chunks.length} bagian digabung utuh).`
          : 'Audio VO Kokoro berhasil dibuat.'
      );
    } catch (err) {
      setSpeechErr(err instanceof Error ? err.message : 'Gagal membuat audio TTS.');
    } finally {
      setTtsLoading(false);
    }
  }

  async function handleApplyTtsToProject() {
    if (!ttsWavBlob) return;
    setSpeechErr(null);
    setSpeechMsg(null);
    try {
      const form = new FormData();
      form.append('file', new File([ttsWavBlob], 'vo.wav', { type: 'audio/wav' }));
      const res = await fetch(`/api/workspace/${workspaceId}/audio`, {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Gagal menyimpan VO ke workspace.');
      setWorkspaceId(data.workspaceId);
      setProject((prev) => ({ ...prev, audio: data.audio }));
      setSpeechMsg('Audio VO diterapkan ke proyek. Siap diputar & dirender ke MP4.');
    } catch (err) {
      setSpeechErr(err instanceof Error ? err.message : 'Gagal menerapkan audio.');
    }
  }

  async function handleRunStt(useTtsOutput: boolean = false) {
    setSttLoading(true);
    setSpeechErr(null);
    setSpeechMsg(null);
    try {
      const targetFile =
        useTtsOutput && ttsWavBlob
          ? new File([ttsWavBlob], 'kokoro-vo.wav', { type: 'audio/wav' })
          : sttFile;
      if (!targetFile) {
        throw new Error('Pilih file audio (.wav / .mp3) atau generate TTS terlebih dahulu.');
      }
      const form = new FormData();
      form.append('file', targetFile);
      form.append('fps', String(project.fps));

      const res = await fetch('/api/speech/stt', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Whisper STT gagal (HTTP ${res.status})`);
      setSttSrt(data.srt ?? '');
      setSttCues(Array.isArray(data.cues) ? data.cues : []);
      setSpeechMsg(`Transkripsi selesai: ${Array.isArray(data.cues) ? data.cues.length : 0} cue subtitle.`);
    } catch (err) {
      setSpeechErr(err instanceof Error ? err.message : 'Gagal menjalankan Whisper STT.');
    } finally {
      setSttLoading(false);
    }
  }

  function handleApplySttCues() {
    if (sttCues.length === 0) return;
    setProject((prev) => ({
      ...prev,
      captions: sttCues,
    }));
    setSpeechMsg(`${sttCues.length} cue subtitle dari Whisper diterapkan ke proyek.`);
  }

  function handleDownloadSrt() {
    if (!sttSrt) return;
    const blob = new Blob([sttSrt], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${project.projectId ?? 'subtitles'}.srt`;
    a.click();
  }

  const durationSec = (project.durationInFrames / project.fps).toFixed(1);
  const currentSec = (currentFrame / project.fps).toFixed(1);
  const hasBlocked = checks.some((c) => c.status === 'BLOCKED');

  return (
    <div className="studio-shell">
      <header className="topbar">
        <div className="brand-group">
          <div className="brand-badge">ASM</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 16, letterSpacing: 0.2 }}>
              ASM Studio
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Next.js + Remotion + Three.js · Karaoke Subtitle & MP4
            </div>
          </div>
        </div>

        <div className="meta-pills">
          <span className="pill pill-accent">{project.projectId ?? 'UNTITLED'}</span>
          <span className="pill">{project.width}×{project.height}</span>
          <span className="pill">{project.fps} FPS</span>
          <span className="pill">{project.durationInFrames}f ({durationSec}s)</span>
          <button
            className="btn btn-ghost"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          >
            {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
          <button className="btn btn-ghost" onClick={handleExportProjectJson}>
            Ekspor JSON
          </button>
          {workspaceId !== 'demo' && (
            <button
              className="btn btn-ghost"
              onClick={() => {
                setWorkspaceId('demo');
                setProject(SAMPLE_PROJECT);
                setMp4Url(null);
              }}
            >
              Reset Demo
            </button>
          )}
        </div>
      </header>

      <div className="workspace-grid">
        {/* LEFT PANEL */}
        <div style={{ display: 'grid', gap: 18 }}>
          <section className="panel">
            <h2 className="panel-title">1. Paket Proyek (§7A)</h2>
            <div
              className={`dropzone ${dragActive ? 'active' : ''}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const file = e.dataTransfer.files?.[0];
                if (file) processZipFile(file);
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>
                Tarik & lepas file ZIP ke sini
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                atau klik untuk memilih paket (`project.json` di akar ZIP)
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".zip"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) processZipFile(f);
                }}
              />
            </div>

            <div style={{ marginTop: 14 }}>
              <ul className="check-list">
                {checks.map((c) => (
                  <li key={c.id} className="check-item">
                    <span className={`badge badge-${c.status}`}>{c.status}</span>
                    <strong>{c.label}</strong>
                    <div style={{ color: 'var(--text-secondary)', marginTop: 3 }}>{c.detail}</div>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="panel">
            <h2 className="panel-title">2. Render & Ekspor MP4</h2>
            <div style={{ display: 'grid', gap: 10 }}>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Profil Resolusi (H.264 + AAC)
              </label>
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value as 'preview' | 'final')}
                className="input-field"
              >
                <option value="preview">Preview (50% resolusi · Cepat)</option>
                <option value="final">Final (100% resolusi · Produksi)</option>
              </select>

              <button
                className="btn btn-primary"
                onClick={handleRenderMp4}
                disabled={rendering || hasBlocked}
              >
                {rendering
                  ? `Merender MP4... (${renderSeconds}s)`
                  : hasBlocked
                  ? 'Render Terblokir (§7A BLOCKED)'
                  : 'Render Video MP4'}
              </button>

              {rendering && (
                <div className="progress-bar">
                  <div className="progress-fill" />
                </div>
              )}

              {errorMsg && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'var(--blocked-bg)',
                    color: 'var(--blocked)',
                    fontSize: 12.5,
                  }}
                >
                  {errorMsg}
                </div>
              )}

              {mp4Url && (
                <div style={{ display: 'grid', gap: 10, marginTop: 6 }}>
                  <video
                    src={mp4Url}
                    controls
                    style={{ width: '100%', borderRadius: 10, border: '1px solid var(--border)' }}
                  />
                  <a
                    href={mp4Url}
                    download={`${project.projectId ?? 'asm-video'}-${quality}.mp4`}
                    className="btn btn-primary"
                    style={{ textDecoration: 'none', background: 'var(--pass)', color: '#ffffff' }}
                  >
                    Unduh File MP4
                  </a>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* CENTER STAGE */}
        <section
          className="panel"
          style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}
        >
          <div
            style={{
              width: '100%',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <span className="pill">
              Frame {currentFrame} / {project.durationInFrames} · {currentSec}s
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="btn btn-ghost"
                style={{ padding: '6px 10px', fontSize: 12 }}
                onClick={() => setShowCaptions((v) => !v)}
              >
                Subtitle: {showCaptions ? 'ON' : 'OFF'}
              </button>
              <button
                className="btn btn-ghost"
                style={{ padding: '6px 10px', fontSize: 12 }}
                onClick={() => setShowSafeZone((v) => !v)}
              >
                Safe Zone: {showSafeZone ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          <div style={{ width: '100%', maxWidth: 380 }}>
            <Player
              ref={playerRef}
              component={AsmVideo}
              inputProps={playerInputProps}
              durationInFrames={project.durationInFrames}
              fps={project.fps}
              compositionWidth={project.width}
              compositionHeight={project.height}
              controls
              style={playerStyle}
            />
          </div>
        </section>

        {/* RIGHT PANEL */}
        <section className="panel">
          <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
            <button
              className={`btn ${tab === 'styles' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ flex: 1 }}
              onClick={() => setTab('styles')}
            >
              Gaya & Preset
            </button>
            <button
              className={`btn ${tab === 'captions' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ flex: 1 }}
              onClick={() => setTab('captions')}
            >
              Subtitle ({project.captions.length})
            </button>
            <button
              className={`btn ${tab === 'shots' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ flex: 1 }}
              onClick={() => setTab('shots')}
            >
              Shots ({project.shots.length})
            </button>
            <button
              className={`btn ${tab === 'speech' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ flex: 1 }}
              onClick={() => setTab('speech')}
            >
              Speech
            </button>
          </div>

          {tab === 'styles' && (
            <div style={{ display: 'grid', gap: 12 }}>
              <div className="preset-grid">
                {SUBTITLE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    className={`preset-card ${subStyle.preset === p.id ? 'active' : ''}`}
                    onClick={() => updateSubtitleStyle(p.style)}
                  >
                    <div style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--accent)' }}>
                      {p.name}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {p.desc}
                    </div>
                  </button>
                ))}
              </div>

              <div style={{ display: 'grid', gap: 10 }}>
                <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Jumlah Kata Muncul Sekaligus:{' '}
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {subStyle.wordsPerChunk === 0
                      ? 'Semua kata'
                      : `${subStyle.wordsPerChunk} kata`}
                  </strong>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    value={subStyle.wordsPerChunk}
                    onChange={(e) =>
                      updateSubtitleStyle({ wordsPerChunk: Number(e.target.value) })
                    }
                    style={{ width: '100%' }}
                  />
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button
                    type="button"
                    className={`btn ${subStyle.karaokeSync ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => updateSubtitleStyle({ karaokeSync: !subStyle.karaokeSync })}
                  >
                    Word Sync: {subStyle.karaokeSync ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    className={`btn ${subStyle.showBox ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => updateSubtitleStyle({ showBox: !subStyle.showBox })}
                  >
                    Box Latar: {subStyle.showBox ? 'ON' : 'OFF'}
                  </button>
                </div>

                <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Posisi Subtitle
                  <select
                    className="input-field"
                    value={subStyle.position}
                    onChange={(e) =>
                      updateSubtitleStyle({ position: e.target.value as 'top' | 'center' | 'bottom' })
                    }
                  >
                    <option value="bottom">Bawah (Standar)</option>
                    <option value="center">Tengah (Shorts Hook)</option>
                    <option value="top">Atas</option>
                  </select>
                </label>

                <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Jenis Font ({FONT_OPTIONS.length} pilihan)
                  <select
                    className="input-field"
                    value={subStyle.fontFamily}
                    onChange={(e) => updateSubtitleStyle({ fontFamily: e.target.value })}
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.label} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Ukuran Font: {subStyle.fontSize}px
                  <input
                    type="range"
                    min={28}
                    max={68}
                    value={subStyle.fontSize}
                    onChange={(e) => updateSubtitleStyle({ fontSize: Number(e.target.value) })}
                    style={{ width: '100%' }}
                  />
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <label style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                    Warna Teks
                    <input
                      type="color"
                      value={subStyle.textColor.startsWith('#') ? subStyle.textColor : '#FFFFFF'}
                      onChange={(e) => updateSubtitleStyle({ textColor: e.target.value })}
                      style={{ width: '100%', height: 32, border: 'none', background: 'none' }}
                    />
                  </label>
                  <label style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                    Warna Sorotan
                    <input
                      type="color"
                      value={subStyle.accentColor.startsWith('#') ? subStyle.accentColor : '#38BDF8'}
                      onChange={(e) => updateSubtitleStyle({ accentColor: e.target.value })}
                      style={{ width: '100%', height: 32, border: 'none', background: 'none' }}
                    />
                  </label>
                  <label style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                    Kapital (AA)
                    <button
                      type="button"
                      className={`btn ${subStyle.uppercase ? 'btn-primary' : 'btn-ghost'}`}
                      style={{ width: '100%', marginTop: 4 }}
                      onClick={() => updateSubtitleStyle({ uppercase: !subStyle.uppercase })}
                    >
                      {subStyle.uppercase ? 'ON' : 'OFF'}
                    </button>
                  </label>
                </div>
              </div>
            </div>
          )}

          {tab === 'captions' && (
            <div style={{ display: 'grid', gap: 10 }}>
              <button className="btn btn-ghost" onClick={addCaption}>
                + Tambah Subtitle di Frame {currentFrame}
              </button>
              <div className="shot-list">
                {project.captions.map((cue, idx) => {
                  const isActive =
                    currentFrame >= cue.start_frame && currentFrame < cue.end_frame_exclusive;
                  return (
                    <div
                      key={idx}
                      className={`shot-card ${isActive ? 'active' : ''}`}
                      style={{ cursor: 'default', display: 'grid', gap: 8 }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: 11,
                          color: 'var(--accent)',
                          fontWeight: 700,
                        }}
                      >
                        <button
                          className="btn btn-ghost"
                          style={{ padding: '3px 8px', fontSize: 11 }}
                          onClick={() => playerRef.current?.seekTo(cue.start_frame)}
                        >
                          CUE {idx + 1} · Lompat
                        </button>
                        <button
                          className="btn btn-ghost"
                          style={{ padding: '3px 8px', fontSize: 11, color: 'var(--blocked)' }}
                          onClick={() => deleteCaption(idx)}
                        >
                          Hapus
                        </button>
                      </div>

                      <textarea
                        rows={2}
                        className="input-field"
                        value={cue.text}
                        onChange={(e) => updateCaption(idx, { text: e.target.value })}
                      />

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <label style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          Start Frame
                          <input
                            type="number"
                            className="input-field"
                            value={cue.start_frame}
                            min={0}
                            max={project.durationInFrames}
                            onChange={(e) =>
                              updateCaption(idx, { start_frame: Number(e.target.value) || 0 })
                            }
                          />
                        </label>
                        <label style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          End Frame
                          <input
                            type="number"
                            className="input-field"
                            value={cue.end_frame_exclusive}
                            min={cue.start_frame + 1}
                            max={project.durationInFrames}
                            onChange={(e) =>
                              updateCaption(idx, {
                                end_frame_exclusive: Number(e.target.value) || cue.start_frame + 1,
                              })
                            }
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'shots' && (
            <div className="shot-list">
              {project.shots.map((shot, idx) => {
                const isActive = currentFrame >= shot.start && currentFrame < shot.end;
                return (
                  <button
                    key={idx}
                    className={`shot-card ${isActive ? 'active' : ''}`}
                    onClick={() => playerRef.current?.seekTo(shot.start)}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 11,
                        color: 'var(--accent)',
                        fontWeight: 700,
                        marginBottom: 4,
                      }}
                    >
                      <span>SHOT {String(idx + 1).padStart(2, '0')}</span>
                      <span>
                        [{shot.start}, {shot.end}) · {shot.layers.length} layer
                      </span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>
                      {shot.label || 'Untitled Shot'}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'speech' && (
            <div style={{ display: 'grid', gap: 14 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: '1px solid var(--border-strong)',
                  fontSize: 12,
                }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>Koneksi InstaBox</div>
                  <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
                    Speech:{' '}
                    <strong style={{ color: speechHealth?.speechOk ? '#22c55e' : 'var(--accent)' }}>
                      {speechHealth === null
                        ? 'Mengecek...'
                        : speechHealth.speechOk
                        ? 'Online'
                        : speechHealth.speechConfigured
                        ? 'Offline / Error'
                        : 'Belum diset'}
                    </strong>
                    {' · '}
                    Render:{' '}
                    <strong>
                      {speechHealth?.renderConfigured ? 'InstaBox Worker' : 'Lokal'}
                    </strong>
                  </div>
                </div>
                <button className="btn btn-ghost" onClick={refreshInstaBoxHealth}>
                  Cek Status
                </button>
              </div>

              {speechErr && (
                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'rgba(239, 68, 68, 0.14)',
                    color: '#ef4444',
                    fontSize: 12,
                  }}
                >
                  {speechErr}
                </div>
              )}

              {speechMsg && (
                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'rgba(34, 197, 94, 0.14)',
                    color: '#22c55e',
                    fontSize: 12,
                  }}
                >
                  {speechMsg}
                </div>
              )}

              {/* Kokoro TTS */}
              <div
                style={{
                  display: 'grid',
                  gap: 10,
                  padding: 12,
                  borderRadius: 10,
                  border: '1px solid var(--border-strong)',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 13 }}>
                  1. Kokoro TTS (Naskah → Audio WAV)
                </div>
                <textarea
                  className="input-field"
                  rows={3}
                  value={ttsText}
                  onChange={(e) => setTtsText(e.target.value)}
                  placeholder="Tulis naskah voiceover di sini..."
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <label style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                    Voice
                    <select
                      className="input-field"
                      value={ttsVoice}
                      onChange={(e) => setTtsVoice(e.target.value)}
                    >
                      <optgroup label="US Female (11)">
                        <option value="af_heart">Heart · US Female</option>
                        <option value="af_alloy">Alloy · US Female</option>
                        <option value="af_aoede">Aoede · US Female</option>
                        <option value="af_bella">Bella · US Female</option>
                        <option value="af_jessica">Jessica · US Female</option>
                        <option value="af_kore">Kore · US Female</option>
                        <option value="af_nicole">Nicole · US Female</option>
                        <option value="af_nova">Nova · US Female</option>
                        <option value="af_river">River · US Female</option>
                        <option value="af_sarah">Sarah · US Female</option>
                        <option value="af_sky">Sky · US Female</option>
                      </optgroup>
                      <optgroup label="US Male (9)">
                        <option value="am_adam">Adam · US Male</option>
                        <option value="am_echo">Echo · US Male</option>
                        <option value="am_eric">Eric · US Male</option>
                        <option value="am_fenrir">Fenrir · US Male</option>
                        <option value="am_liam">Liam · US Male</option>
                        <option value="am_michael">Michael · US Male</option>
                        <option value="am_onyx">Onyx · US Male</option>
                        <option value="am_puck">Puck · US Male</option>
                        <option value="am_santa">Santa · US Male</option>
                      </optgroup>
                      <optgroup label="UK Female (4)">
                        <option value="bf_alice">Alice · UK Female</option>
                        <option value="bf_emma">Emma · UK Female</option>
                        <option value="bf_isabella">Isabella · UK Female</option>
                        <option value="bf_lily">Lily · UK Female</option>
                      </optgroup>
                      <optgroup label="UK Male (4)">
                        <option value="bm_daniel">Daniel · UK Male</option>
                        <option value="bm_fable">Fable · UK Male</option>
                        <option value="bm_george">George · UK Male</option>
                        <option value="bm_lewis">Lewis · UK Male</option>
                      </optgroup>
                    </select>
                  </label>
                  <label style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                    Kecepatan ({ttsSpeed.toFixed(2)}x)
                    <input
                      type="range"
                      min={0.75}
                      max={1.35}
                      step={0.05}
                      value={ttsSpeed}
                      onChange={(e) => setTtsSpeed(Number(e.target.value))}
                      style={{ width: '100%', marginTop: 8 }}
                    />
                  </label>
                </div>
                <button
                  className="btn btn-primary"
                  disabled={ttsLoading}
                  onClick={handleGenerateTts}
                >
                  {ttsLoading ? 'Memproses Kokoro TTS...' : 'Generate VO (WAV)'}
                </button>

                {ttsWavUrl && (
                  <div style={{ display: 'grid', gap: 8, marginTop: 4 }}>
                    <audio controls src={ttsWavUrl} style={{ width: '100%' }} />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <a
                        className="btn btn-ghost"
                        style={{ flex: 1, textAlign: 'center', textDecoration: 'none' }}
                        href={ttsWavUrl}
                        download="kokoro-vo.wav"
                      >
                        Unduh WAV
                      </a>
                      <button
                        className="btn btn-ghost"
                        style={{ flex: 1 }}
                        onClick={handleApplyTtsToProject}
                      >
                        Pakai di Proyek
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Whisper.cpp STT */}
              <div
                style={{
                  display: 'grid',
                  gap: 10,
                  padding: 12,
                  borderRadius: 10,
                  border: '1px solid var(--border-strong)',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 13 }}>
                  2. Whisper.cpp STT (Audio → Subtitle SRT)
                </div>
                <input
                  type="file"
                  accept="audio/*,.wav,.mp3"
                  className="input-field"
                  onChange={(e) => setSttFile(e.target.files?.[0] ?? null)}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    className="btn btn-primary"
                    style={{ flex: 1 }}
                    disabled={sttLoading || !sttFile}
                    onClick={() => handleRunStt(false)}
                  >
                    {sttLoading ? 'Mentranskrip...' : 'Transkrip File'}
                  </button>
                  {ttsWavBlob && (
                    <button
                      className="btn btn-ghost"
                      style={{ flex: 1 }}
                      disabled={sttLoading}
                      onClick={() => handleRunStt(true)}
                    >
                      Transkrip WAV TTS
                    </button>
                  )}
                </div>

                {sttSrt && (
                  <div style={{ display: 'grid', gap: 8 }}>
                    <textarea
                      className="input-field"
                      rows={5}
                      readOnly
                      value={sttSrt}
                      style={{ fontFamily: 'monospace', fontSize: 11.5 }}
                    />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn btn-ghost" style={{ flex: 1 }} onClick={handleDownloadSrt}>
                        Unduh SRT
                      </button>
                      <button
                        className="btn btn-primary"
                        style={{ flex: 1 }}
                        disabled={sttCues.length === 0}
                        onClick={handleApplySttCues}
                      >
                        Terapkan ke Subtitle ({sttCues.length})
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
