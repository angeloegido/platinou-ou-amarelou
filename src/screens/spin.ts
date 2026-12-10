import { colorById } from "../data";
import { cutout, renderLook } from "../ai/render";
import { state } from "../state";
import { $, $$, busy, go, toast } from "../ui";
import { BG_BLACK, PRESETS, createSpin, type Bg, type Frame } from "../spinview";
import { shareFile, shareText, waUrl } from "../share/media";

let bg: Bg = { kind: "preset", id: "praia" };
let bgColor = "#ff4fa3";
let userBg: HTMLImageElement | null = null;

export function framesFor(before: boolean): (Frame | null)[] {
  return state.photos.map((p) =>
    p ? { slot: p.slot, src: cutout(p, renderLook(p, state.look, before)), w: p.w, h: p.h, head: p.head } : null,
  );
}

export function spinScreen(root: HTMLElement) {
  let before = false;
  root.innerHTML = `
    <div class="spin">
      <canvas class="stage" id="stage" aria-label="Cabeça em 360 graus: arraste para girar"></canvas>
      <div class="hint" id="hint">👆 Arraste para girar a cabeça<br><span class="small mut">↕ para cima/baixo · pinça ou roda = zoom</span></div>
      <div class="hud t">
        <button class="round" id="gBack" aria-label="Voltar">‹</button>
        <div class="seg"><button id="gA">Antes</button><button class="on" id="gD">Depois</button></div>
        <span style="flex:1"></span><span class="angle" id="ang">Frente</span>
      </div>
      <div class="zoomv">
        <button class="round" id="zIn" aria-label="Aproximar">＋</button>
        <button class="round" id="zOut" aria-label="Afastar">－</button>
        <button class="round" id="auto" aria-label="Girar sozinho">⟳</button>
      </div>
      <div class="hud b">
        <div class="bgopts" id="bgs"></div>
        <div class="row">
          <button class="btn sec" id="rec" style="margin:0;padding:12px;font-size:14px">🎬 Gravar vídeo</button>
          <button class="btn wa" id="send" style="margin:0;padding:12px;font-size:14px">Enviar 📲</button>
        </div>
      </div>
      <input type="file" id="bgFile" accept="image/*" hidden>
      <input type="color" id="bgCol" value="${bgColor}" style="position:absolute;opacity:0;pointer-events:none;bottom:0">
    </div>`;

  // pré-calcula os recortes (pode levar 1-2 s no celular)
  let frames: (Frame | null)[] = [];
  const b = busy("Montando seu Giro 360°…", "Recortando o fundo das fotos");
  setTimeout(() => {
    frames = framesFor(false);
    b.close();
    view.draw();
    setTimeout(() => ($("#hint", root).style.opacity = "0"), 3000);
  }, 30);

  const view = createSpin($<HTMLCanvasElement>("#stage", root), {
    frames: () => frames,
    bg: () => bg,
    onAngle: (l) => ($("#ang", root).textContent = "📐 " + l),
  });

  const drawBgs = () => {
    const items: { k: string; label: string; style: string; on: boolean }[] = [
      { k: "black", label: "Preto", style: "background:#000", on: bg === BG_BLACK || (bg.kind === "solid" && bg.color === "#000") },
      { k: "color", label: "Cor", style: `background:${bgColor}`, on: bg.kind === "solid" && bg.color !== "#000" },
      ...PRESETS.map((p) => ({ k: "p:" + p.id, label: p.name, style: `background:${p.css}`, on: bg.kind === "preset" && bg.id === p.id })),
      { k: "img", label: userBg ? "Sua foto" : "📷 Sua foto", style: userBg ? `background-image:url(${userBg.src})` : "background:#333", on: bg.kind === "image" },
    ];
    $("#bgs", root).innerHTML = items.map((i) => `<button class="${i.on ? "on" : ""}" data-k="${i.k}" style="${i.style}">${i.label}</button>`).join("");
    $$<HTMLButtonElement>("[data-k]", root).forEach(
      (btn) =>
        (btn.onclick = () => {
          const k = btn.dataset.k!;
          if (k === "black") bg = BG_BLACK;
          else if (k === "color") { bg = { kind: "solid", color: bgColor }; $<HTMLInputElement>("#bgCol", root).click(); }
          else if (k === "img") { if (userBg && bg.kind !== "image") bg = { kind: "image", img: userBg }; else $<HTMLInputElement>("#bgFile", root).click(); }
          else bg = { kind: "preset", id: k.slice(2) };
          drawBgs();
          view.draw();
        }),
    );
  };
  $<HTMLInputElement>("#bgCol", root).oninput = (e) => {
    bgColor = (e.target as HTMLInputElement).value;
    bg = { kind: "solid", color: bgColor };
    drawBgs();
    view.draw();
  };
  $<HTMLInputElement>("#bgFile", root).onchange = (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    const img = new Image();
    img.onload = () => { userBg = img; bg = { kind: "image", img }; drawBgs(); view.draw(); };
    img.src = URL.createObjectURL(f);
  };

  const setBefore = (v: boolean) => {
    before = v;
    $("#gA", root).classList.toggle("on", v);
    $("#gD", root).classList.toggle("on", !v);
    frames = framesFor(v);
    view.draw();
  };
  $("#gA", root).onclick = () => setBefore(true);
  $("#gD", root).onclick = () => setBefore(false);
  $("#gBack", root).onclick = () => go("visual");
  $("#zIn", root).onclick = () => view.zoomBy(1.25);
  $("#zOut", root).onclick = () => view.zoomBy(0.8);
  $("#auto", root).onclick = () => {
    if (view.auto) { view.stopAuto(); $("#auto", root).style.background = ""; }
    else { view.startAuto(); $("#auto", root).style.background = "#ffd23f66"; }
  };
  $("#send", root).onclick = () => go("enviar");
  $("#rec", root).onclick = async () => {
    const btn = $<HTMLButtonElement>("#rec", root);
    btn.disabled = true;
    try {
      const color = colorById(state.look.color);
      const blob = await view.record(7, (x, W, H) => {
        const s = W / 400;
        x.fillStyle = "#000a"; x.fillRect(0, H - 64 * s, W, 64 * s);
        x.fillStyle = "#fff"; x.textAlign = "center"; x.font = `900 ${20 * s}px "Segoe UI",sans-serif`;
        x.fillText(`${state.name || "Primo"} · ${before ? "ANTES" : color.name}`, W / 2, H - 36 * s);
        x.font = `600 ${13 * s}px "Segoe UI",sans-serif`; x.fillStyle = "#ffd23f";
        x.fillText("Platinou ou Amarelou? 🐔", W / 2, H - 14 * s);
      }, (p) => (btn.textContent = `⏺ Gravando… ${Math.round(p * 100)}%`));
      lastVideo = blob;
      const ext = blob.type.includes("mp4") ? "mp4" : "webm";
      const r = await shareFile(blob, `giro360-${(state.name || "primo").toLowerCase()}.${ext}`, shareText());
      if (r === "fallback") toast(`🎬 Vídeo baixado! Agora é só anexar no <a href="${waUrl(shareText())}" target="_blank" rel="noopener">WhatsApp</a>`, 6000);
    } catch (e) {
      console.error(e);
      toast("😵 Este navegador não consegue gravar vídeo. Tenta no Chrome.");
    }
    btn.disabled = false;
    btn.textContent = "🎬 Gravar vídeo";
  };

  drawBgs();
  return () => view.destroy();
}

export let lastVideo: Blob | null = null;
