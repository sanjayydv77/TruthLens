# TruthLens — Deepfake & AI Content Verification Platform

TruthLens is a multi-modal AI content forensics and verification platform supporting **Images**, **Videos**, **Audio**, and **Text / URLs**. It combines deterministic signal extraction with multimodal Gemini reasoning, live reverse visual search, OpenStreetMap/Google Maps geolocation, and Google News article retrieval.

## Features

- **Text Forensics**: Sentence-length burstiness (CV), windowed lexical diversity (TTR), contraction & AI-phrase detection, optional Hugging Face RoBERTa ensemble, and sentence-level AI attribution highlighting.
- **Image Forensics**: EXIF/XMP/C2PA provenance parsing, GPS extraction, 4×4 Laplacian spatial noise variance, JPEG Error Level Analysis (ELA) delta, native generative resolution detection, and multimodal visual inspection.
- **Audio Forensics**: FFmpeg 16 kHz mono WAV normalization, spectrogram generation, RMS mean & short-term dynamic variance, zero-crossing rate (ZCR), and breath-pause detection.
- **Video Forensics**: Facial boundary, blink cadence, audio-visual lip-sync, and temporal consistency evaluation.
- **Live Reverse Search & Context**: Extracts visual entities, landmarks, public events/speeches, Wikipedia summaries, Google Maps coordinates, and related news coverage.
- **URL & Drag-and-Drop Support**: Inspect pasted text, dropped files, or public web/media URLs directly.

## Project Structure

- `frontend/` — React + TypeScript + Vite + Tailwind CSS workstation UI (Daylight Editorial & Matte Carbon themes)
- `backend/` — Node.js + Express forensic API (`/health`, `/verify/upload`, `/verify/text`, `/verify/url`)

## Local Setup

1. Copy `.env.example` to `.env` and set `GEMINI_API_KEY_1` (and optionally `HUGGINGFACE_API_KEY`).
2. Start the backend (requires `ffmpeg` on PATH for audio analysis):
   ```bash
   cd backend
   npm install
   npm start
   ```
3. Start the frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## Deployment (Railway)

- **Backend**: Uses `backend/Dockerfile` (Node 22 + `ffmpeg`). Configure `GEMINI_API_KEY_1` (and optional `HUGGINGFACE_API_KEY`) in Railway variables.
- **Frontend**: Builds with `npm run build` and serves `dist/` via `frontend/server.js` (`npm start`). Set `VITE_API_BASE_URL` to your deployed backend URL.
