// Gera o "depois" de cada foto (cabelo + sobrancelha) e o recorte sem fundo para o Giro 360°.
import { colorById } from "../data";
import { aiKey, state, type Look } from "../state";
import { applyBrows } from "./brows";
import { boxBlur, recolorHair } from "./pixels";
import type { Photo } from "./vision";

const looks = new WeakMap<Photo, Map<string, HTMLCanvasElement>>();
const cuts = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
const feathered = new WeakMap<Photo, Float32Array>();

const keyOf = (l: Look) => `${l.color}|${l.intensity.toFixed(2)}|${l.brow}|${l.mode}`;

export function hasAi(p: Photo, look: Look) {
  return state.ai.has(aiKey(p.slot, look));
}

/** imagem com o visual aplicado; "antes" quando before=true */
export function renderLook(p: Photo, look: Look, before = false): HTMLCanvasElement {
  if (before) return p.canvas;
  if (look.mode === "ai") {
    const ai = state.ai.get(aiKey(p.slot, look));
    if (ai) return ai;
  }
  let m = looks.get(p);
  if (!m) looks.set(p, (m = new Map()));
  const k = keyOf({ ...look, mode: "fast" });
  const hit = m.get(k);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = p.w; c.height = p.h;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(p.canvas, 0, 0);
  const img = x.getImageData(0, 0, p.w, p.h);
  const color = colorById(look.color);
  recolorHair(img.data, p.hair, color, look.intensity);
  applyBrows(img, p.face, look.brow, color, look.intensity);
  x.putImageData(img, 0, 0);
  if (m.size > 24) m.delete(m.keys().next().value!);
  m.set(k, c);
  return c;
}

/** recorte da pessoa (fundo transparente) para trocar o cenário */
export function cutout(p: Photo, src: HTMLCanvasElement): HTMLCanvasElement {
  const hit = cuts.get(src);
  if (hit) return hit;
  let mask = feathered.get(p);
  if (!mask) {
    mask = boxBlur(p.person, p.w, p.h, 2);
    feathered.set(p, mask);
  }
  const c = document.createElement("canvas");
  c.width = p.w; c.height = p.h;
  const x = c.getContext("2d")!;
  x.drawImage(src, 0, 0, p.w, p.h);
  const img = x.getImageData(0, 0, p.w, p.h);
  // suaviza onde a foto termina (corpo cortado pela borda), para não aparecer um "corte reto"
  const fx = p.w * 0.07, fy = p.h * 0.12;
  for (let y = 0, i = 0; y < p.h; y++) {
    const ey = Math.min(1, (p.h - 1 - y) / fy);
    for (let x = 0; x < p.w; x++, i++) {
      const a = mask[i];
      const ex = Math.min(1, x / fx, (p.w - 1 - x) / fx);
      const edge = Math.min(ex, ey);
      const base = a > 0.85 ? 1 : a < 0.15 ? 0 : (a - 0.15) / 0.7;
      img.data[i * 4 + 3] = base * Math.max(0, edge) * 255;
    }
  }
  x.putImageData(img, 0, 0);
  cuts.set(src, c);
  return c;
}

/** desenha uma foto preenchendo um retângulo (object-fit: cover), focando na cabeça */
export function drawCover(x: CanvasRenderingContext2D, p: Photo, src: CanvasImageSource, dx: number, dy: number, dw: number, dh: number) {
  const s = Math.max(dw / p.w, dh / p.h);
  const sw = dw / s, sh = dh / s;
  const cx = p.head.x + p.head.w / 2, cy = p.head.y + p.head.h * 0.65;
  const sx = Math.min(Math.max(0, cx - sw / 2), p.w - sw);
  const sy = Math.min(Math.max(0, cy - sh / 2), p.h - sh);
  x.drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh);
}
