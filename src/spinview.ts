// Motor do Giro 360°: gira a cabeça passando pelas fotos de cada ângulo, com crossfade, zoom e cenário.
import { ANGLES, SPIN_ORDER, TILT_TOP, TILT_UP } from "./data";

export interface Frame {
  slot: number;
  src: CanvasImageSource;
  w: number;
  h: number;
  head: { x: number; y: number; w: number; h: number };
}

export type Bg =
  | { kind: "solid"; color: string }
  | { kind: "preset"; id: string }
  | { kind: "image"; img: CanvasImageSource & { width: number; height: number } };

export const PRESETS: { id: string; name: string; css: string; paint: (x: CanvasRenderingContext2D, W: number, H: number) => void }[] = [
  {
    id: "praia", name: "Praia", css: "linear-gradient(#5fd3ff,#bdf0ff 48%,#2fb5c9 52%,#1b8aa0 70%,#f2d9a0 72%,#e8c47c)",
    paint(x, W, H) {
      const g = x.createLinearGradient(0, 0, 0, H);
      [[0, "#5fd3ff"], [0.48, "#bdf0ff"], [0.52, "#2fb5c9"], [0.7, "#1b8aa0"], [0.72, "#f2d9a0"], [1, "#e8c47c"]].forEach(([o, c]) => g.addColorStop(o as number, c as string));
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.fillStyle = "#fff6"; for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse(W * (0.15 + i * 0.2), H * 0.12 + (i % 2) * 30, 50, 14, 0, 0, 7); x.fill(); }
      x.fillStyle = "#fff8c0"; x.beginPath(); x.arc(W * 0.82, H * 0.1, Math.min(W, H) * 0.06, 0, 7); x.fill();
    },
  },
  {
    id: "por", name: "Pôr do sol", css: "linear-gradient(#2b1055,#d53369 45%,#ffb347 70%,#1a1a2e 71%)",
    paint(x, W, H) {
      const g = x.createLinearGradient(0, 0, 0, H);
      [[0, "#2b1055"], [0.45, "#d53369"], [0.7, "#ffb347"], [0.71, "#1a1a2e"], [1, "#0f0f1e"]].forEach(([o, c]) => g.addColorStop(o as number, c as string));
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.fillStyle = "#ffe08a"; x.beginPath(); x.arc(W / 2, H * 0.7, Math.min(W, H) * 0.14, Math.PI, 0); x.fill();
    },
  },
  {
    id: "espaco", name: "Espaço", css: "radial-gradient(ellipse at 30% 80%,#5b2a86,#0b0b2b 60%,#000)",
    paint(x, W, H) {
      const g = x.createRadialGradient(W * 0.3, H * 0.8, 10, W * 0.3, H * 0.8, Math.max(W, H));
      g.addColorStop(0, "#5b2a86"); g.addColorStop(0.6, "#0b0b2b"); g.addColorStop(1, "#000");
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.fillStyle = "#fff";
      for (let i = 0; i < 160; i++) { const r = ((i * 9301 + 49297) % 233280) / 233280, q = ((i * 4441 + 7) % 1000) / 1000; x.globalAlpha = 0.3 + q * 0.7; x.fillRect(r * W, q * H, 1.6, 1.6); }
      x.globalAlpha = 1;
      x.fillStyle = "#c9a36b"; x.beginPath(); x.arc(W * 0.82, H * 0.18, Math.min(W, H) * 0.07, 0, 7); x.fill();
    },
  },
  {
    id: "balada", name: "Balada", css: "conic-gradient(from 0deg at 50% 40%,#ff00cc,#3333ff,#00ffcc,#ffff00,#ff00cc)",
    paint(x, W, H) {
      x.fillStyle = "#12002a"; x.fillRect(0, 0, W, H);
      const cols = ["#ff00cc", "#3333ff", "#00ffcc", "#ffff00"];
      cols.forEach((c, i) => { const g = x.createRadialGradient(W * (0.15 + i * 0.25), H * 0.15, 5, W * (0.15 + i * 0.25), H * 0.15, H * 0.7); g.addColorStop(0, c + "cc"); g.addColorStop(1, c + "00"); x.fillStyle = g; x.fillRect(0, 0, W, H); });
    },
  },
  {
    id: "montanha", name: "Montanha", css: "linear-gradient(#9ad0ff,#e6f4ff 60%,#56775a 60%)",
    paint(x, W, H) {
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#9ad0ff"); g.addColorStop(1, "#e6f4ff");
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      const m = (c: string, pts: number[][]) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, H); pts.forEach(([a, b]) => x.lineTo(a * W, b * H)); x.lineTo(W, H); x.fill(); };
      m("#8aa3b8", [[0, 0.55], [0.25, 0.3], [0.45, 0.5], [0.7, 0.22], [1, 0.5]]);
      m("#56775a", [[0, 0.75], [0.3, 0.55], [0.6, 0.7], [0.85, 0.58], [1, 0.68]]);
    },
  },
  {
    id: "salao", name: "Salão", css: "linear-gradient(90deg,#f3d1dc,#fff 50%,#f3d1dc)",
    paint(x, W, H) {
      x.fillStyle = "#f7e3ea"; x.fillRect(0, 0, W, H);
      x.fillStyle = "#f0c9d6"; for (let i = 0; i < W; i += 40) x.fillRect(i, 0, 18, H);
      x.fillStyle = "#c8a2b2"; x.fillRect(0, H * 0.82, W, H * 0.18);
    },
  },
];

export const BG_BLACK: Bg = { kind: "solid", color: "#000" };

export function paintBg(x: CanvasRenderingContext2D, W: number, H: number, bg: Bg) {
  if (bg.kind === "solid") { x.fillStyle = bg.color; x.fillRect(0, 0, W, H); return; }
  if (bg.kind === "preset") { (PRESETS.find((p) => p.id === bg.id) ?? PRESETS[0]).paint(x, W, H); return; }
  const s = Math.max(W / bg.img.width, H / bg.img.height);
  x.drawImage(bg.img, (W - bg.img.width * s) / 2, (H - bg.img.height * s) / 2, bg.img.width * s, bg.img.height * s);
}

export interface SpinOpts {
  frames: () => (Frame | null)[]; // indexado por ângulo (0..8)
  bg: () => Bg;
  onAngle?: (label: string) => void;
}

export function createSpin(canvas: HTMLCanvasElement, opts: SpinOpts) {
  const x = canvas.getContext("2d")!;
  let ang = 0, tilt = 0, zoom = 1, raf = 0, auto = false, decorate: ((x: CanvasRenderingContext2D, W: number, H: number) => void) | null = null;
  let W = 0, H = 0;

  const order = () => {
    const f = opts.frames();
    const o = SPIN_ORDER.filter((i) => f[i]);
    if (!o.length) for (let i = 0; i < 9; i++) if (f[i]) o.push(i);
    return o;
  };

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.width = Math.max(1, Math.round(r.width * dpr));
    H = canvas.height = Math.max(1, Math.round(r.height * dpr));
    draw();
  };

  function drawFrame(f: Frame, alpha: number) {
    if (alpha <= 0.01) return;
    const headSize = (f.head.w + f.head.h) / 2;
    const s = (Math.min(W, H * 0.8) * 0.5 * zoom) / headSize;
    const cx = f.head.x + f.head.w / 2, cy = f.head.y + f.head.h / 2;
    x.globalAlpha = alpha;
    x.drawImage(f.src, W / 2 - cx * s, H * 0.4 - cy * s, f.w * s, f.h * s);
    x.globalAlpha = 1;
  }

  function draw() {
    if (!W) return;
    const f = opts.frames();
    const o = order();
    paintBg(x, W, H, opts.bg());
    if (!o.length) return;
    const n = o.length;
    const a = ((ang % n) + n) % n;
    const i0 = Math.floor(a), t = a - i0;
    const A = f[o[i0]]!, B = f[o[(i0 + 1) % n]]!;
    const vert = tilt < -0.5 && f[TILT_UP] ? f[TILT_UP] : tilt > 0.5 && f[TILT_TOP] ? f[TILT_TOP] : null;
    const tv = vert ? Math.min(1, (Math.abs(tilt) - 0.5) * 2) : 0;
    drawFrame(A, 1 - tv);
    drawFrame(B, t * (1 - tv));
    if (vert) drawFrame(vert, tv);
    const lbl = vert && tv > 0.5 ? ANGLES[vert.slot].label : ANGLES[o[Math.round(a) % n]].label;
    opts.onAngle?.(lbl);
    decorate?.(x, W, H);
  }

  // gestos: arrastar gira, vertical inclina, pinça/roda dá zoom
  const pts = new Map<number, PointerEvent>();
  let last: { x: number; y: number } | null = null, pinch0 = 0;
  const settle = () => {
    const tgt = Math.round(ang);
    const step = () => {
      if (pts.size || auto) return;
      ang += (tgt - ang) * 0.22;
      tilt *= 0.8;
      if (Math.abs(tgt - ang) < 0.005 && Math.abs(tilt) < 0.01) { ang = tgt; tilt = 0; draw(); return; }
      draw();
      raf = requestAnimationFrame(step);
    };
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(step);
  };
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, e);
    last = { x: e.clientX, y: e.clientY };
    stopAuto();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, e);
    if (pts.size === 2) {
      const [p, q] = [...pts.values()];
      const d = Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY);
      if (pinch0) zoom = Math.max(0.5, Math.min(4, zoom * (d / pinch0)));
      pinch0 = d;
      draw();
      return;
    }
    const dx = e.clientX - last!.x, dy = e.clientY - last!.y;
    last = { x: e.clientX, y: e.clientY };
    ang -= dx / 80;
    tilt = Math.max(-1.2, Math.min(1.2, tilt + dy / 110));
    draw();
  });
  const up = (e: PointerEvent) => {
    pts.delete(e.pointerId);
    pinch0 = 0;
    if (!pts.size) settle();
  };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.1 : 0.9)); }, { passive: false });
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") { ang -= 1; settle(); }
    if (e.key === "ArrowRight") { ang += 1; settle(); }
  };
  window.addEventListener("keydown", onKey);
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  function setZoom(z: number) { zoom = Math.max(0.5, Math.min(4, z)); draw(); }
  function stopAuto() { auto = false; cancelAnimationFrame(raf); }
  function startAuto(speed = 0.012) {
    stopAuto();
    auto = true;
    const f = () => { if (!auto) return; ang += speed; draw(); raf = requestAnimationFrame(f); };
    f();
  }

  /** grava um vídeo da cabeça girando (uma volta completa) */
  async function record(seconds: number, deco: (x: CanvasRenderingContext2D, W: number, H: number) => void, onProgress?: (p: number) => void): Promise<Blob> {
    const types = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
    const mime = types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
    if (!mime || !canvas.captureStream) throw new Error("Este navegador não grava vídeo");
    stopAuto();
    const stream = canvas.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise<Blob>((res) => (rec.onstop = () => res(new Blob(chunks, { type: mime.split(";")[0] }))));
    decorate = deco;
    const n = order().length, a0 = Math.round(ang), t0 = performance.now();
    rec.start(200);
    await new Promise<void>((res) => {
      const f = () => {
        const p = Math.min(1, (performance.now() - t0) / (seconds * 1000));
        ang = a0 + p * n;
        tilt = 0;
        draw();
        onProgress?.(p);
        if (p < 1) requestAnimationFrame(f);
        else res();
      };
      f();
    });
    await new Promise((r) => setTimeout(r, 250));
    rec.stop();
    decorate = null;
    ang = a0;
    draw();
    return done;
  }

  resize();
  return {
    draw,
    setZoom,
    zoomBy: (k: number) => setZoom(zoom * k),
    startAuto,
    stopAuto,
    get auto() { return auto; },
    record,
    destroy() { stopAuto(); ro.disconnect(); window.removeEventListener("keydown", onKey); },
  };
}
