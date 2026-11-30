/* Fluid Dither: the house mix of dithered looks. On unless the visitor turns it off.
   One stored preference ('fluid:dither') is shared with the Studio. */
import { bayerMatrix } from './dither-core.js';

const KEY = 'fluid:dither';
const CELL = 3; // device pixels per dot, the engine's own dither cell
const MAX_CACHE = 240;
const TURN = Math.PI * 2;
const listeners = new Set();
const canvases = new WeakMap();
const listening = new WeakSet();
const cache = new Map();

const ordered = size => {
  const matrix = bayerMatrix(size), mask = size - 1, levels = size * size;
  return (x, y) => (matrix[(y & mask) * size + (x & mask)] + 0.5) / levels;
};
const wave = value => Math.abs(value - Math.floor(value) - 0.5) * 2;
/** One threshold in 0..1 per dot, mirroring the engine's dither styles. */
export const DITHER_STYLE_THRESHOLDS = Object.freeze({
  fine: ordered(8),
  classic: ordered(4),
  chunky: ordered(2),
  halftone: (x, y) => 0.5 - 0.25 * (Math.cos(TURN * (x + y + 1) / 8) + Math.cos(TURN * (x - y) / 8)),
  dots: (x, y) => 0.5 - 0.25 * (Math.cos(TURN * (x + 0.5) / 6) + Math.cos(TURN * (y + 0.5) / 6)),
  lines: (x, y) => wave((y + 0.5) / 6),
  diagonal: (x, y) => wave((x + y + 0.5) / 6),
  hatch: (x, y) => { const m = Math.min(wave((x + y + 0.5) / 6), wave((x - y + 0.5) / 6)); return 1 - (1 - m) * (1 - m); },
  grain: (x, y) => { const v = 52.9829189 * ((0.06711056 * x + 0.00583715 * y) % 1); return v - Math.floor(v); }
});

function stored() {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}
let enabled = stored();
function reflect() { document.documentElement.dataset.dither = enabled ? 'on' : 'off'; }
function change(next, persist) {
  if (next === enabled) return;
  enabled = next;
  if (persist) {
    try { if (enabled) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off'); } catch { /* this page only */ }
  }
  reflect();
  if (enabled) repaint();
  listeners.forEach(listener => listener(enabled));
}

export function ditherOn() { return enabled; }
export function setDither(on) { change(Boolean(on), true); }
export function onDitherChange(listener) { listeners.add(listener); return () => listeners.delete(listener); }

/** Two inks taken from the picture itself, then the style's threshold on its tone. */
export function ditherTwoInk(pixels, width, height, style = 'fine') {
  const threshold = DITHER_STYLE_THRESHOLDS[style] || DITHER_STYLE_THRESHOLDS.fine;
  const count = width * height, tone = new Float32Array(count), histogram = new Uint32Array(256);
  for (let i = 0, p = 0; i < count; i++, p += 4) {
    const value = 0.2126 * pixels[p] + 0.7152 * pixels[p + 1] + 0.0722 * pixels[p + 2];
    tone[i] = value; histogram[Math.min(255, value | 0)]++;
  }
  const at = share => {
    let seen = 0; const target = count * share;
    for (let level = 0; level < 256; level++) { seen += histogram[level]; if (seen >= target) return level; }
    return 255;
  };
  const low = at(0.04), high = at(0.96), shade = at(0.3), light = at(0.7), range = Math.max(1, high - low);
  const dark = [0, 0, 0, 0], bright = [0, 0, 0, 0];
  for (let i = 0, p = 0; i < count; i++, p += 4) {
    const ink = tone[i] <= shade ? dark : tone[i] >= light ? bright : null;
    if (ink) { ink[0] += pixels[p]; ink[1] += pixels[p + 1]; ink[2] += pixels[p + 2]; ink[3]++; }
  }
  const mean = ink => ink.slice(0, 3).map(sum => sum / Math.max(1, ink[3]));
  let a = mean(dark), b = mean(bright);
  const weight = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  if (weight(b) - weight(a) < 48) { a = a.map(v => v * 0.55); b = b.map(v => v + (255 - v) * 0.45); }
  for (let y = 0, i = 0, p = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++, p += 4) {
      const ink = (tone[i] - low) / range > threshold(x, y) ? b : a;
      pixels[p] = ink[0]; pixels[p + 1] = ink[1]; pixels[p + 2] = ink[2]; pixels[p + 3] = 255;
    }
  }
  return pixels;
}

function paint(img) {
  const host = img.parentElement, style = img.dataset.ditherStyle;
  if (!enabled || !style || !host || !img.isConnected || !img.naturalWidth || img.dataset.ditherStill === 'failed') return;
  const box = host.getBoundingClientRect();
  if (box.width < 8 || box.height < 8) return; // not laid out yet; the resize observer calls again
  try {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.ceil(box.width * ratio / CELL), height = Math.ceil(box.height * ratio / CELL);
    let canvas = canvases.get(img);
    if (!canvas) {
      canvas = document.createElement('canvas'); canvas.className = 'dither-still'; canvas.setAttribute('aria-hidden', 'true');
      canvases.set(img, canvas); observer?.observe(host);
    }
    if (canvas.previousElementSibling !== img) img.after(canvas);
    const key = `${img.currentSrc || img.src}|${style}|${width}x${height}`;
    if (canvas.dataset.key === key) { img.dataset.ditherStill = 'ready'; return; }
    canvas.width = width; canvas.height = height;
    canvas.style.width = `${width * CELL / ratio}px`; canvas.style.height = `${height * CELL / ratio}px`;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    let result = cache.get(key);
    if (!result) {
      const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
      const drawn = [img.naturalWidth * scale, img.naturalHeight * scale];
      context.imageSmoothingQuality = 'high';
      context.drawImage(img, (width - drawn[0]) / 2, (height - drawn[1]) / 2, drawn[0], drawn[1]);
      result = context.getImageData(0, 0, width, height);
      ditherTwoInk(result.data, width, height, style);
      if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
      cache.set(key, result);
    }
    context.putImageData(result, 0, 0);
    canvas.dataset.key = key; img.dataset.ditherStill = 'ready';
  } catch {
    img.dataset.ditherStill = 'failed'; canvases.get(img)?.remove(); // keep the original picture
  }
}
function repaint() { document.querySelectorAll('img[data-dither-style]').forEach(paint); }
const observer = 'ResizeObserver' in window ? new ResizeObserver(entries => {
  for (const entry of entries) entry.target.querySelectorAll(':scope > img[data-dither-style]').forEach(paint);
}) : null;

/** Give a thumbnail a dithered still in the named style, or pass no style to show it as designed.
    The image keeps its alt text and stays underneath as the fallback. Safe to call again. */
export function ditherStill(img, style) {
  if (!style || !DITHER_STYLE_THRESHOLDS[style]) {
    delete img.dataset.ditherStyle; delete img.dataset.ditherStill; canvases.get(img)?.remove();
    return img;
  }
  img.dataset.ditherStyle = style;
  if (img.dataset.ditherStill !== 'failed') img.dataset.ditherStill = 'pending';
  if (!listening.has(img)) {
    listening.add(img);
    img.addEventListener('load', () => {
      if (!img.dataset.ditherStyle || img.dataset.ditherStill === 'failed') return;
      img.dataset.ditherStill = 'pending'; paint(img);
    });
  }
  if (img.complete && img.naturalWidth) paint(img);
  return img;
}

reflect();
window.addEventListener('storage', event => { if (event.key === KEY) change(event.newValue !== 'off', false); });
