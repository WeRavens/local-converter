import { getBaseFilename } from './formatUtils';
import { ConversionResult, WordConversionOptions, throwIfAborted } from './types';

const PAGE_DIMENSIONS = {
  a4: { ptW: 595.28, ptH: 841.89, pxW: 1240, pxH: 1754 },
  letter: { ptW: 612, ptH: 792, pxW: 1275, pxH: 1650 },
} as const;

interface DocBlock {
  kind: 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'img';
  text: string;
  src?: string;
}

function extractBlocksFromHtml(html: string): DocBlock[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const blocks: DocBlock[] = [];

  const walk = (node: Element) => {
    const tag = node.tagName.toLowerCase();
    if (tag === 'img') {
      const src = node.getAttribute('src');
      if (src) blocks.push({ kind: 'img', text: '', src });
      return;
    }
    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      const text = (node.textContent || '').trim();
      if (text) blocks.push({ kind: tag === 'h1' ? 'h1' : tag === 'h2' ? 'h2' : 'h3', text });
      return;
    }
    if (tag === 'li') {
      const text = (node.textContent || '').trim();
      if (text) blocks.push({ kind: 'li', text });
      return;
    }
    if (tag === 'p' || tag === 'blockquote' || tag === 'pre') {
      const imgs = node.querySelectorAll('img');
      const text = (node.textContent || '').trim();
      if (text) blocks.push({ kind: 'p', text });
      imgs.forEach((img) => {
        const src = img.getAttribute('src');
        if (src) blocks.push({ kind: 'img', text: '', src });
      });
      return;
    }
    if (tag === 'tr') {
      const cells = Array.from(node.querySelectorAll('th,td'))
        .map((c) => (c.textContent || '').trim())
        .filter(Boolean);
      if (cells.length > 0) {
        blocks.push({ kind: 'p', text: cells.join('  |  ') });
      }
      return;
    }
    for (const child of Array.from(node.children)) {
      walk(child);
    }
  };

  for (const child of Array.from(doc.body.children)) {
    walk(child);
  }

  if (blocks.length === 0) {
    const fallback = (doc.body.textContent || '').trim();
    if (fallback) {
      for (const line of fallback.split(/\r?\n/)) {
        if (line.trim()) blocks.push({ kind: 'p', text: line.trim() });
      }
    }
  }

  return blocks;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

async function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderBlocksToPdfViaCanvas(
  blocks: DocBlock[],
  pageSize: 'a4' | 'letter',
  onProgress?: (progress: number) => void,
  signal?: AbortSignal,
): Promise<Uint8Array> {
  const dims = PAGE_DIMENSIONS[pageSize];
  const marginX = 96;
  const marginY = 104;
  const contentWidth = dims.pxW - marginX * 2;
  const maxY = dims.pxH - marginY;

  const pageCanvases: HTMLCanvasElement[] = [];

  const createPageCanvas = () => {
    const canvas = document.createElement('canvas');
    canvas.width = dims.pxW;
    canvas.height = dims.pxH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dims.pxW, dims.pxH);
    pageCanvases.push(canvas);
    return ctx;
  };

  let ctx = createPageCanvas();
  if (!ctx) {
    throw new Error('CANVAS_2D_UNAVAILABLE');
  }

  let cursorY = marginY;

  for (let i = 0; i < blocks.length; i += 1) {
    throwIfAborted(signal);
    const block = blocks[i];

    if (block.kind === 'img' && block.src) {
      const img = await loadImageElement(block.src);
      if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const scale = Math.min(1, contentWidth / img.naturalWidth);
        const drawW = img.naturalWidth * scale;
        const drawH = Math.min(dims.pxH - marginY * 2, img.naturalHeight * scale);
        if (cursorY + drawH > maxY) {
          ctx = createPageCanvas();
          if (!ctx) throw new Error('CANVAS_2D_UNAVAILABLE');
          cursorY = marginY;
        }
        ctx.drawImage(img, marginX, cursorY, drawW, drawH);
        cursorY += drawH + 22;
      }
      continue;
    }

    const fontSize =
      block.kind === 'h1' ? 40 : block.kind === 'h2' ? 32 : block.kind === 'h3' ? 27 : 23;
    const lineHeight = Math.round(fontSize * 1.48);
    const isHeading = block.kind === 'h1' || block.kind === 'h2' || block.kind === 'h3';
    ctx.font = `${isHeading ? '700' : '400'} ${fontSize}px Inter, "Segoe UI", Arial, sans-serif`;
    ctx.fillStyle = '#141413';

    const prefix = block.kind === 'li' ? '•  ' : '';
    const indent = block.kind === 'li' ? 24 : 0;
    const lines = wrapTextLines(ctx, `${prefix}${block.text}`, contentWidth - indent);

    if (isHeading && cursorY > marginY) {
      cursorY += 12;
    }

    for (const line of lines) {
      if (cursorY + lineHeight > maxY) {
        ctx = createPageCanvas();
        if (!ctx) throw new Error('CANVAS_2D_UNAVAILABLE');
        ctx.font = `${isHeading ? '700' : '400'} ${fontSize}px Inter, "Segoe UI", Arial, sans-serif`;
        ctx.fillStyle = '#141413';
        cursorY = marginY;
      }
      ctx.fillText(line, marginX + indent, cursorY + fontSize);
      cursorY += lineHeight;
    }
    cursorY += isHeading ? 12 : 10;

    if (i % 5 === 0) {
      onProgress?.(Math.min(75, 25 + Math.round((i / Math.max(1, blocks.length)) * 45)));
    }
  }

  const { PDFDocument } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.create();

  for (let i = 0; i < pageCanvases.length; i += 1) {
    throwIfAborted(signal);
    const blob = await new Promise<Blob | null>((resolve) =>
      pageCanvases[i].toBlob((b) => resolve(b), 'image/jpeg', 0.92),
    );
    if (!blob) throw new Error('Failed to encode Word page to PDF.');
    const jpgBytes = new Uint8Array(await blob.arrayBuffer());
    const embedded = await pdfDoc.embedJpg(jpgBytes);
    const page = pdfDoc.addPage([dims.ptW, dims.ptH]);
    page.drawImage(embedded, { x: 0, y: 0, width: dims.ptW, height: dims.ptH });
    onProgress?.(Math.min(95, 75 + Math.round(((i + 1) / pageCanvases.length) * 20)));
  }

  return pdfDoc.save({ useObjectStreams: true });
}

async function renderBlocksToPdfViaVectorFallback(
  blocks: DocBlock[],
  pageSize: 'a4' | 'letter',
  signal?: AbortSignal,
): Promise<Uint8Array> {
  throwIfAborted(signal);
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const dims = PAGE_DIMENSIONS[pageSize];
  const pdfDoc = await PDFDocument.create();
  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const margin = 52;
  const maxWidth = dims.ptW - margin * 2;
  let page = pdfDoc.addPage([dims.ptW, dims.ptH]);
  let cursorY = dims.ptH - margin;

  for (const block of blocks) {
    throwIfAborted(signal);
    if (block.kind === 'img') continue;

    const isHeading = block.kind === 'h1' || block.kind === 'h2' || block.kind === 'h3';
    const font = isHeading ? boldFont : regularFont;
    const fontSize = block.kind === 'h1' ? 18 : block.kind === 'h2' ? 15 : block.kind === 'h3' ? 13 : 11;
    const lineHeight = fontSize * 1.45;
    const safeText = (block.kind === 'li' ? `- ${block.text}` : block.text).replace(
      /[^\x20-\x7E\xA0-\xFF]/g,
      ' ',
    );

    const words = safeText.split(/\s+/);
    let line = '';
    const lines: string[] = [];
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        line = candidate;
      } else {
        if (line) lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);

    for (const l of lines) {
      if (cursorY - lineHeight < margin) {
        page = pdfDoc.addPage([dims.ptW, dims.ptH]);
        cursorY = dims.ptH - margin;
      }
      page.drawText(l, {
        x: margin,
        y: cursorY,
        size: fontSize,
        font,
        color: rgb(0.08, 0.08, 0.08),
      });
      cursorY -= lineHeight;
    }
    cursorY -= isHeading ? 8 : 6;
  }

  return pdfDoc.save({ useObjectStreams: true });
}

export async function convertWordFile(
  file: File,
  options: WordConversionOptions,
  onProgress?: (progress: number) => void,
  overrideFilename?: string,
  signal?: AbortSignal,
): Promise<ConversionResult> {
  throwIfAborted(signal);
  onProgress?.(10);

  const arrayBuffer = await file.arrayBuffer();
  throwIfAborted(signal);

  const mammoth = await import('mammoth');
  throwIfAborted(signal);
  onProgress?.(25);

  const mammothInput = {
    arrayBuffer,
    ...(typeof (globalThis as unknown as { Buffer?: { from: (b: ArrayBuffer) => unknown } }).Buffer !==
    'undefined'
      ? {
          buffer: (
            globalThis as unknown as { Buffer: { from: (b: ArrayBuffer) => unknown } }
          ).Buffer.from(arrayBuffer),
        }
      : {}),
  } as { arrayBuffer: ArrayBuffer };

  if (options.format === 'txt') {
    const { value } = await mammoth.extractRawText(mammothInput);
    throwIfAborted(signal);
    const blob = new Blob([value], { type: 'text/plain;charset=utf-8' });
    const filename = overrideFilename || `${getBaseFilename(file.name)}.txt`;
    onProgress?.(100);
    return {
      blob,
      url: URL.createObjectURL(blob),
      filename,
      size: blob.size,
    };
  }

  const { value: html } = await mammoth.convertToHtml(mammothInput);
  throwIfAborted(signal);
  const blocks = extractBlocksFromHtml(html);

  let pdfBytes: Uint8Array;
  try {
    pdfBytes = await renderBlocksToPdfViaCanvas(blocks, options.pageSize, onProgress, signal);
  } catch (err) {
    if (err instanceof Error && err.message === 'CANVAS_2D_UNAVAILABLE') {
      pdfBytes = await renderBlocksToPdfViaVectorFallback(blocks, options.pageSize, signal);
    } else {
      throw err;
    }
  }

  throwIfAborted(signal);
  const copy = new Uint8Array(pdfBytes.byteLength);
  copy.set(pdfBytes);
  const blob = new Blob([copy.buffer], { type: 'application/pdf' });
  const filename = overrideFilename || `${getBaseFilename(file.name)}.pdf`;
  onProgress?.(100);

  return {
    blob,
    url: URL.createObjectURL(blob),
    filename,
    size: blob.size,
  };
}
