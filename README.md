# ASM Studio — Hybrid (Vercel + InstaBox Speech & Render)

Aplikasi web studio berbasis **Next.js 15.5 + React 19 + Remotion + Three.js (`@react-three/fiber`)** dengan fitur:
- **8 preset subtitle** (*Karaoke Word Sync* & pengatur jumlah kata per tampil) + 12 Google Fonts.
- **Speech Studio (InstaBox)**: Generate Voiceover (**Kokoro TTS**) & Transkrip Subtitle otomatis (**Whisper.cpp STT → SRT & CaptionCue**).
- **Render Video MP4 (H.264 + AAC)**: Mendukung mode **Hybrid (Vercel + InstaBox Render Worker)** dan mode lokal (`npm run dev`).

## 1. Menjalankan di Vercel (Frontend & API Proxy)
1. Push folder ini ke repository GitHub Anda.
2. Buat proyek baru di **Vercel** (Hobby plan gratis) dan hubungkan repo GitHub tersebut.
3. Tambahkan Environment Variables di Vercel (lihat `.env.example`):
   - `INSTABOX_SPEECH_URL` (contoh: `https://39489-agrems4cbgb7jiq75zvelomiby.instabox.tech`)
   - `INSTABOX_SPEECH_API_KEY`
   - `INSTABOX_RENDER_URL` (contoh: `https://39525-agrems4cbgb7jiq75zvelomiby.instabox.tech`)
   - `INSTABOX_RENDER_API_KEY`
   - `INSTABOX_EDGE_TOKEN` (jika endpoint InstaBox memakai Private HTTPS edge token)
4. Deploy.

## 2. Menjalankan Render Worker di InstaBox
Di terminal InstaBox (`snowy-nebula-4854`), pastikan port `39525` dipublikasikan di tab **Ports**, lalu jalankan:
```bash
export INSTABOX_RENDER_API_KEY="isi_api_key_render_anda"
bash instabox-worker/start-render.sh
```
Layanan **Speech** (port `39489`) tetap berjalan mandiri dengan Kokoro TTS + Whisper.cpp STT.

## 3. Menjalankan di Lokal (Fallback)
Prasyarat: **Node.js ≥ 20** dan **FFmpeg** di `PATH`.
```bash
npm install
npm run dev
```
Buka `http://localhost:3000`.
