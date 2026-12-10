// Funções puras de processamento de pixels (testáveis sem navegador).
import type { HairColor } from "../data";

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

export const luma = (r: number, g: number, b: number) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;

/** percentis de luminosidade dos pixels de cabelo (para normalizar a textura dos fios) */
export function hairStats(data: Uint8ClampedArray, mask: Float32Array, thr = 0.5): { lo: number; hi: number } {
  const hist = new Uint32Array(256);
  let n = 0;
  for (let i = 0, p = 0; i < mask.length; i++, p += 4) {
    if (mask[i] < thr) continue;
    hist[Math.round(luma(data[p], data[p + 1], data[p + 2]) * 255)]++;
    n++;
  }
  if (n < 50) return { lo: 0.15, hi: 0.85 };
  const pct = (q: number) => {
    let acc = 0;
    const target = n * q;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= target) return v / 255;
    }
    return 1;
  };
  const lo = pct(0.04), hi = pct(0.97);
  return { lo, hi: Math.max(hi, lo + 0.08) };
}

/**
 * Pinta o cabelo: "descolore" (normaliza a luminância dos fios para a faixa da cor alvo,
 * preservando a textura) e aplica matiz/saturação. mask = confiança de cabelo (0..1).
 */
export function recolorHair(
  data: Uint8ClampedArray,
  mask: Float32Array,
  color: HairColor,
  intensity: number,
  stats = hairStats(data, mask),
): void {
  if (color.original || intensity <= 0) return;
  const span = stats.hi - stats.lo;
  // tabela de cores por luminância (rápido)
  const lut = new Float32Array(256 * 3);
  for (let v = 0; v < 256; v++) {
    const n = clamp01((v / 255 - stats.lo) / span);
    const lt = color.lMin + (color.lMax - color.lMin) * Math.pow(n, 0.85);
    const [r, g, b] = hslToRgb(color.h, color.s, lt);
    lut[v * 3] = r; lut[v * 3 + 1] = g; lut[v * 3 + 2] = b;
  }
  for (let i = 0, p = 0; i < mask.length; i++, p += 4) {
    const m = mask[i];
    if (m <= 0.02) continue;
    const w = smoothstep(0.08, 0.7, m) * intensity;
    if (w <= 0) continue;
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const v = Math.round(luma(r, g, b) * 255) * 3;
    data[p] = r + (lut[v] - r) * w;
    data[p + 1] = g + (lut[v + 1] - g) * w;
    data[p + 2] = b + (lut[v + 2] - b) * w;
  }
}

/** desfoque de caixa separável em uma máscara float (raio em px) */
export function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  if (r < 1) return src.slice();
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const d = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    let acc = 0;
    const row = y * w;
    for (let x = -r; x <= r; x++) acc += src[row + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc / d;
      acc += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / d;
      acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/** caixa delimitadora dos pixels com valor >= thr */
export function maskBox(mask: Float32Array, w: number, h: number, thr = 0.5) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (mask[y * w + x] >= thr) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return { x: 0, y: 0, w, h, found: false };
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, found: true };
}

/** mistura para uma cor (array RGB) com peso por pixel */
export function blendTo(data: Uint8ClampedArray, mask: Float32Array, rgb: (i: number) => [number, number, number], strength = 1) {
  for (let i = 0, p = 0; i < mask.length; i++, p += 4) {
    const w = mask[i] * strength;
    if (w <= 0.003) continue;
    const [r, g, b] = rgb(i);
    data[p] += (r - data[p]) * w;
    data[p + 1] += (g - data[p + 1]) * w;
    data[p + 2] += (b - data[p + 2]) * w;
  }
}

/** ruído determinístico (hash) para dar textura de pele/pelos */
export function noise(i: number): number {
  let x = (i * 374761393) ^ 0x5bd1e995;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967295;
}
