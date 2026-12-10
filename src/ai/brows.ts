// Laboratório de Sobrancelha: usa os pontos do rosto (FaceLandmarker) para editar as sobrancelhas.
import type { BrowId, HairColor } from "../data";
import type { Pt } from "./vision";
import { boxBlur, blendTo, clamp01, luma, noise, recolorHair } from "./pixels";

// índices dos pontos de cada sobrancelha (contorno superior de fora p/ dentro, inferior de fora p/ dentro)
const L_UP = [70, 63, 105, 66, 107], L_LO = [46, 53, 52, 65, 55];
const R_UP = [300, 293, 334, 296, 336], R_LO = [276, 283, 282, 295, 285];

function polyMask(w: number, h: number, polys: Pt[][], blur: number): Float32Array {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff";
  for (const poly of polys) {
    x.beginPath();
    poly.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)));
    x.closePath();
    x.fill();
  }
  const d = x.getImageData(0, 0, w, h).data;
  const m = new Float32Array(w * h);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] / 255;
  return boxBlur(m, w, h, Math.max(1, Math.round(blur)));
}

/** contorno de uma sobrancelha, escalado verticalmente em torno da linha média */
function browPoly(f: Pt[], up: number[], lo: number[], scaleY = 1, padX = 0): Pt[] {
  const U = up.map((i) => f[i]), Lw = lo.map((i) => f[i]);
  const mid = U.map((p, k) => ({ x: (p.x + Lw[k].x) / 2, y: (p.y + Lw[k].y) / 2 }));
  const sc = (p: Pt, k: number) => ({ x: p.x, y: mid[k].y + (p.y - mid[k].y) * scaleY });
  const top = U.map(sc), bot = Lw.map(sc);
  if (padX) {
    const dir = Math.sign(top[0].x - top[4].x) || 1;
    top[0] = { x: top[0].x + dir * padX, y: top[0].y };
    bot[0] = { x: bot[0].x + dir * padX, y: bot[0].y };
  }
  return [...top, ...bot.reverse()];
}

function browHeight(f: Pt[]) {
  const a = Math.hypot(f[105].x - f[52].x, f[105].y - f[52].y);
  const b = Math.hypot(f[334].x - f[282].x, f[334].y - f[282].y);
  return Math.max(3, (a + b) / 2);
}

function avgColor(data: Uint8ClampedArray, mask: Float32Array, pick: (l: number) => boolean) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0, p = 0; i < mask.length; i++, p += 4) {
    if (mask[i] < 0.6) continue;
    const l = luma(data[p], data[p + 1], data[p + 2]);
    if (!pick(l)) continue;
    r += data[p]; g += data[p + 1]; b += data[p + 2]; n++;
  }
  return n ? [r / n, g / n, b / n] as [number, number, number] : null;
}

/** pele média logo acima das sobrancelhas (testa) */
function skinTone(data: Uint8ClampedArray, w: number, h: number, f: Pt[]) {
  const bh = browHeight(f);
  const up = (poly: Pt[]) => poly.map((p) => ({ x: p.x, y: p.y - bh * 1.8 }));
  const m = polyMask(w, h, [up(browPoly(f, L_UP, L_LO)), up(browPoly(f, R_UP, R_LO))], 1);
  return avgColor(data, m, () => true) ?? [200, 160, 140];
}

export function applyBrows(
  img: ImageData,
  face: Pt[] | null,
  brow: BrowId,
  hairColor: HairColor,
  intensity: number,
): void {
  if (!face || brow === "orig") return;
  const { data, width: w, height: h } = img;
  const bh = browHeight(face);
  const orig = polyMask(w, h, [browPoly(face, L_UP, L_LO, 1.25), browPoly(face, R_UP, R_LO, 1.25)], bh * 0.25);
  const dark = avgColor(data, orig, (l) => l < 0.45) ?? [70, 55, 45];
  const skin = skinTone(data, w, h, face);
  const skinNoise = (i: number): [number, number, number] => {
    const n = (noise(i) - 0.5) * 14;
    return [skin[0] + n, skin[1] + n, skin[2] + n];
  };
  const hairNoise = (i: number): [number, number, number] => {
    const n = 0.75 + noise(i) * 0.45;
    return [dark[0] * n, dark[1] * n, dark[2] * n];
  };
  const erase = (k = 0.95) => {
    const big = polyMask(w, h, [browPoly(face, L_UP, L_LO, 1.6, bh * 0.4), browPoly(face, R_UP, R_LO, 1.6, bh * 0.4)], bh * 0.45);
    blendTo(data, big, skinNoise, k);
  };

  switch (brow) {
    case "plat": {
      const base = hairColor.original ? { ...hairColor, h: 210, s: 0.1, original: false } : hairColor;
      // sobrancelha um tom abaixo do cabelo, para manter textura de pelos
      const c = { ...base, lMin: base.lMin * 0.72, lMax: Math.min(0.92, base.lMax) };
      // só os pelos escuros dentro da sobrancelha
      const m = new Float32Array(orig.length);
      for (let i = 0, p = 0; i < m.length; i++, p += 4) {
        const l = luma(data[p], data[p + 1], data[p + 2]);
        m[i] = orig[i] * clamp01((0.7 - l) / 0.3) * 0.82;
      }
      recolorHair(data, m, c, Math.max(0.6, intensity), { lo: 0.08, hi: 0.7 });
      break;
    }
    case "fant":
      erase(0.97);
      break;
    case "fina": {
      erase(0.95);
      const thin = polyMask(w, h, [browPoly(face, L_UP, L_LO, 0.35), browPoly(face, R_UP, R_LO, 0.35)], bh * 0.12);
      blendTo(data, thin, hairNoise, 0.85);
      break;
    }
    case "tatu": {
      const thick = polyMask(w, h, [browPoly(face, L_UP, L_LO, 2.1, bh * 0.5), browPoly(face, R_UP, R_LO, 2.1, bh * 0.5)], bh * 0.18);
      blendTo(data, thick, hairNoise, 0.82);
      break;
    }
    case "mono": {
      const bridge: Pt[] = [face[107], face[336], face[285], face[55]].map((p, k) => ({
        x: p.x,
        y: p.y + (k < 2 ? -bh * 0.15 : bh * 0.15),
      }));
      const m = polyMask(w, h, [browPoly(face, L_UP, L_LO, 1.5), browPoly(face, R_UP, R_LO, 1.5), bridge], bh * 0.2);
      blendTo(data, m, hairNoise, 0.82);
      break;
    }
  }
}
