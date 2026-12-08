<div align="center">

# LokalConvert

**100% Client-Side, Privacy-First File Converter PWA**

Convert & compress **Images, HEIC, AVIF, SVG, PDF, Audio, and Video** directly inside your browser — **zero server uploads**, **automatic target file size**, and **offline-ready**.

[![Live App](https://img.shields.io/badge/Live_App-local--converter.weravens.com-FF5416?style=for-the-badge&logo=cloudflare&logoColor=white)](https://local-converter.weravens.com)
[![PWA Ready](https://img.shields.io/badge/PWA-Offline_Ready-16A34A?style=for-the-badge)](https://local-converter.weravens.com)
[![Zero Uploads](https://img.shields.io/badge/Privacy-0%25_Server_Uploads-141413?style=for-the-badge)](https://local-converter.weravens.com)

**[Open Live App → https://local-converter.weravens.com](https://local-converter.weravens.com)**

</div>

---

## Why LokalConvert?

Most online converters upload your personal photos, IDs, PDFs, or videos to remote servers. **LokalConvert** runs the entire conversion pipeline locally inside your browser using **Canvas API, OffscreenCanvas Web Workers, WebAssembly (`@jsquash/avif`, `heic2any`, `@ffmpeg/ffmpeg`), `pdf-lib`, and `pdfjs-dist`**.

- **Total Privacy**: 0 bytes leave your device. EXIF/GPS metadata on photos is automatically stripped.
- **Smart Target File Size**: Need a photo under `500 KB`, a GIF under `3 MB`, or a WhatsApp video under `15 MB`? Set your limit and let binary-search optimization tune quality & bitrate automatically.
- **Tactile Precision Studio UI**: 2-panel Split-Studio workspace (`01 // Queue Stage` + sticky `02 // Control Deck` & Action Dock), List/Grid toggle, Light/Dark theme (`prefers-color-scheme`), and **English / Indonesian** support.
- **Installable Offline PWA**: Install on desktop or mobile and cache all heavy WASM engines with one click inside *Privacy & How It Works*.

---

## Core Capabilities

| Category | Supported Formats & Operations |
| :--- | :--- |
| **Images & Vectors** | Convert **JPG, PNG, WebP, AVIF, SVG, GIF, BMP, HEIC/HEIF** → **WebP, JPG, PNG, AVIF** (native + local WASM fallback), or **PDF**. Includes per-image `↻ 90°` quick rotate, aspect-ratio crop (`1:1`, `4:5`, `16:9`, `3:4`) with focus anchor, max-width resize, and Before/After comparison (slider & side-by-side). |
| **PDF Toolkit** | **Compress PDF** (lossless + rasterized target size preserving original page dimensions), **Merge PDFs** (drag-and-drop card reordering), **Extract Pages** (`1-3, 5`), and **PDF → Images** (JPG/PNG/WebP, auto-zipped for multi-page). |
| **Audio & Video** | Convert **MP4, WebM, GIF, MP3, M4A, WAV, OGG**, or extract audio from video. Includes an interactive **Timeline Range Slider & Mini Player** for trimming clips and adaptive 2-pass target-size encoding. |

---

## Keyboard Shortcuts

- `Ctrl + V` — Paste image/screenshot directly from clipboard
- `Ctrl + Enter` — Start / Re-run batch conversion
- `Ctrl + Shift + D` — Download all converted outputs as `.ZIP`
- `Esc` — Close active preview or privacy modal

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4
- **PWA**: `vite-plugin-pwa` (Workbox service worker with runtime caching)
- **Engines**: `@jsquash/avif`, `heic2any`, `pdf-lib`, `pdfjs-dist`, `@ffmpeg/ffmpeg`, `jszip`
- **Testing**: Vitest & Testing Library

---

## Local Development

```bash
# 1. Install dependencies (automatically syncs local PDF.js & AVIF WASM assets)
npm install

# 2. Start development server
npm run dev

# 3. Build for production (runs prebuild asset sync + tsc -b + vite build)
npm run build

# 4. Run test suite
npx vitest run
```

---

<div align="center">
Built by <strong>WeRavens</strong> • <a href="https://local-converter.weravens.com">local-converter.weravens.com</a>
</div>
