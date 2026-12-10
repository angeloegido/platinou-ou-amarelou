// Página pública do link do 360°: qualquer primo abre e gira a cabeça (sem precisar das fotos originais).
import { backend } from "../backend/ranking";
import { $, esc, go } from "../ui";
import { PRESETS, createSpin, type Bg, type Frame } from "../spinview";

export function viewerScreen(root: HTMLElement, id?: string) {
  root.innerHTML = `<div class="spin"><canvas class="stage" id="stage"></canvas>
    <div class="hud t"><span class="angle" id="who">Carregando…</span><span style="flex:1"></span><span class="angle" id="ang"></span></div>
    <div class="hud b"><div class="row">
      <button class="btn sec" id="bg" style="margin:0;padding:12px;font-size:14px">🎨 Trocar cenário</button>
      <button class="btn pri" id="me" style="margin:0;padding:12px;font-size:14px">⚡ Quero tentar também</button>
    </div></div></div>`;
  let frames: (Frame | null)[] = Array(9).fill(null);
  let k = 0;
  let bg: Bg = { kind: "preset", id: PRESETS[0].id };
  const view = createSpin($<HTMLCanvasElement>("#stage", root), { frames: () => frames, bg: () => bg, onAngle: (l) => ($("#ang", root).textContent = l) });
  $("#bg", root).onclick = () => {
    k = (k + 1) % (PRESETS.length + 1);
    bg = k === PRESETS.length ? { kind: "solid", color: "#000" } : { kind: "preset", id: PRESETS[k].id };
    view.draw();
  };
  $("#me", root).onclick = () => go("inicio");
  (async () => {
    const s = id ? await backend().getShare(id).catch(() => null) : null;
    if (!s) {
      $("#who", root).textContent = "😵 Link não encontrado ou expirado";
      return;
    }
    $("#who", root).innerHTML = `${esc(s.name)} · ${esc(s.color)}`;
    await Promise.all(
      s.frames.map(
        (f) =>
          new Promise<void>((res) => {
            const img = new Image();
            img.onload = () => { frames[f.slot] = { slot: f.slot, src: img, w: f.w, h: f.h, head: f.head }; res(); };
            img.onerror = () => res();
            img.src = f.src;
          }),
      ),
    );
    view.draw();
    view.startAuto(0.008);
  })();
  return () => view.destroy();
}
