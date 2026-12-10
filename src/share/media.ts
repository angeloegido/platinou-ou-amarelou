// Gera o que vai pro WhatsApp: certificado, grade 5+4, avatar, e o compartilhamento em si.
import { ANGLES, BROWS, colorById, courage } from "../data";
import { drawCover, renderLook } from "../ai/render";
import type { Photo } from "../ai/vision";
import { state } from "../state";
import { downloadBlob } from "../ui";

export const score = () => courage(colorById(state.look.color), state.look.intensity, BROWS.find((b) => b.id === state.look.brow)!.bonus);
export const amarelou = () => !!colorById(state.look.color).original;
const nm = () => state.name || "Primo Anônimo";

export function avatarOf(src: CanvasImageSource, p: Photo, size = 160): string {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d")!;
  const side = Math.max(p.head.w, p.head.h) * 1.25;
  const cx = p.head.x + p.head.w / 2, cy = p.head.y + p.head.h * 0.55;
  x.drawImage(src, cx - side / 2, cy - side / 2, side, side, 0, 0, size, size);
  return c.toDataURL("image/jpeg", 0.8);
}

const font = (w: number, px: number) => `${w} ${px}px "Segoe UI", system-ui, sans-serif`;

export function certificate(): HTMLCanvasElement {
  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#15151f"); g.addColorStop(1, "#2a2140");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = "#ffd23f"; x.lineWidth = 14; x.strokeRect(30, 30, W - 60, H - 60);
  x.strokeStyle = "#ffffff44"; x.lineWidth = 3; x.strokeRect(58, 58, W - 116, H - 116);
  x.textAlign = "center";
  x.fillStyle = "#ffd23f"; x.font = font(800, 38); x.fillText(`CAMPEONATO DOS PRIMOS · ${state.settings.code}`, W / 2, 135);
  x.fillStyle = "#fff"; x.font = font(900, 76); x.fillText("CERTIFICADO OFICIAL", W / 2, 225);
  const p = state.photos[0] ?? state.photos.find(Boolean)!;
  const pw = 380, ph = 480, py = 275;
  const box = (src: CanvasImageSource, px: number, lab: string) => {
    x.save(); x.beginPath(); x.roundRect(px, py, pw, ph, 28); x.clip();
    drawCover(x, p, src, px, py, pw, ph);
    x.restore();
    x.fillStyle = "#000b"; x.beginPath(); x.roundRect(px + pw / 2 - 90, py + ph - 62, 180, 46, 23); x.fill();
    x.fillStyle = "#fff"; x.font = font(800, 26); x.fillText(lab, px + pw / 2, py + ph - 30);
  };
  box(p.canvas, 110, "ANTES");
  box(renderLook(p, state.look), W - 110 - pw, "DEPOIS");
  x.fillStyle = "#ffd23f"; x.font = font(900, 64); x.fillText("➜", W / 2, py + ph / 2 + 20);
  const color = colorById(state.look.color), am = amarelou(), v = score();
  x.fillStyle = "#ddd"; x.font = font(400, 36); x.fillText("Declaro, para os devidos fins familiares, que", W / 2, 850);
  x.fillStyle = "#fff"; x.font = font(900, 84);
  const name = nm().toUpperCase();
  while (x.measureText(name).width > W - 200) x.font = font(900, parseInt(x.font) - 6);
  x.fillText(name, W / 2, 945);
  x.fillStyle = "#ddd"; x.font = font(400, 36);
  x.fillText(am ? "AMARELOU e continua galã grisalho 🐔" : "aceitou o desafio e NÃO amarelou, encarando o", W / 2, 1010);
  if (!am) { x.fillStyle = color.swatch; x.font = font(800, 50); x.fillText(color.name, W / 2, 1075); }
  x.fillStyle = "#fff"; x.font = font(700, 34); x.fillText(`🔥 Coragômetro: ${v}/100`, W / 2, 1140);
  x.fillStyle = "#bbb"; x.font = font(400, 28); x.fillText(`🤨 Sobrancelha: ${BROWS.find((b) => b.id === state.look.brow)!.name}`, W / 2, 1185);
  x.save(); x.translate(W - 190, H - 150); x.rotate(-0.25);
  x.strokeStyle = x.fillStyle = am ? "#ffd23f" : "#ff4f6d"; x.lineWidth = 8;
  x.beginPath(); x.arc(0, 0, 95, 0, 7); x.stroke();
  x.font = font(900, 30); x.fillText(am ? "AMARELOU" : "PLATINOU", 0, -5);
  x.font = font(700, 20); x.fillText(new Date().toLocaleDateString("pt-BR"), 0, 28);
  x.restore();
  x.fillStyle = "#9a9aae"; x.font = font(400, 26); x.textAlign = "left"; x.fillText("Platinou ou Amarelou? 🐔", 90, H - 95);
  return c;
}

/** grade 5 em cima + 4 embaixo, igual ao exemplo */
export function gridImage(before = false): HTMLCanvasElement {
  const W = 2000, gap = 8, top = 120;
  const h1 = 560, h2 = 520;
  const H = top + h1 + gap + h2 + 70;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
  x.fillStyle = "#111"; x.textAlign = "left"; x.font = font(900, 58);
  const color = colorById(state.look.color);
  x.fillText(`${nm()} · ${before ? "ANTES" : color.name}`, 30, 80);
  x.textAlign = "right"; x.font = font(700, 34); x.fillStyle = "#666";
  x.fillText(before ? "" : `🔥 ${score()}/100`, W - 30, 78);
  const rows: [number, number, number][] = [[0, 5, h1], [5, 4, h2]];
  let y = top;
  for (const [start, n, h] of rows) {
    const w = (W - gap * (n - 1)) / n;
    for (let k = 0; k < n; k++) {
      const i = start + k, p = state.photos[i], dx = k * (w + gap);
      if (p) drawCover(x, p, before ? p.canvas : renderLook(p, state.look), dx, y, w, h);
      else { x.fillStyle = "#eee"; x.fillRect(dx, y, w, h); x.fillStyle = "#aaa"; x.textAlign = "center"; x.font = font(600, 30); x.fillText(ANGLES[i].label, dx + w / 2, y + h / 2); }
    }
    y += h + gap;
  }
  x.fillStyle = "#888"; x.textAlign = "center"; x.font = font(600, 30); x.fillText("Platinou ou Amarelou? 🐔 · campeonato dos primos", W / 2, H - 22);
  return c;
}

export const toBlob = (c: HTMLCanvasElement, type = "image/jpeg", q = 0.9) => new Promise<Blob>((r) => c.toBlob((b) => r(b!), type, q));

export function shareText() {
  const color = colorById(state.look.color);
  return amarelou()
    ? `${nm()} AMARELOU no desafio do platinado 🐔😂 Coragômetro ${score()}/100.`
    : `${nm()} encarou o desafio: ${color.name}! 🔥 Coragômetro ${score()}/100. E você, vai amarelar? 🐔`;
}

export const waUrl = (text: string) => "https://wa.me/?text=" + encodeURIComponent(text);

/**
 * Celular: abre a folha de compartilhar com o arquivo (→ WhatsApp).
 * Computador/sem suporte: baixa o arquivo e devolve o link do WhatsApp Web com a mensagem.
 */
export async function shareFile(blob: Blob, filename: string, text = shareText()): Promise<"shared" | "cancel" | "fallback"> {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancel";
    }
  }
  downloadBlob(blob, filename);
  return "fallback";
}
