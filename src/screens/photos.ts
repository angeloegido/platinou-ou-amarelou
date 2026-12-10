import { ANGLES, MIN_PHOTOS } from "../data";
import { initVision } from "../ai/vision";
import { drawCover } from "../ai/render";
import { filled, removePhoto, setPhoto, state } from "../state";
import { $, $$, canvasThumb, esc, go, modal, toast } from "../ui";
import { luma } from "../ai/pixels";
import { cameraErrorText, openCamera } from "../camera";

/** checa luz e nitidez da foto (para dar dicas) */
function quality(c: HTMLCanvasElement) {
  const s = 96;
  const t = document.createElement("canvas");
  t.width = s; t.height = s;
  const x = t.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(c, 0, 0, s, s);
  const d = x.getImageData(0, 0, s, s).data;
  const L = new Float32Array(s * s);
  let sum = 0;
  for (let i = 0; i < L.length; i++) sum += L[i] = luma(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  let lap = 0;
  for (let y = 1; y < s - 1; y++)
    for (let xx = 1; xx < s - 1; xx++) {
      const i = y * s + xx;
      const v = 4 * L[i] - L[i - 1] - L[i + 1] - L[i - s] - L[i + s];
      lap += v * v;
    }
  return { bright: sum / L.length, sharp: lap / ((s - 2) * (s - 2)) };
}

export function photosScreen(root: HTMLElement) {
  const busy = new Set<number>();
  root.innerHTML = `
    <h2>Monte seu álbum${state.name ? ", " + esc(state.name) : ""} 📸</h2>
    <p class="mut small" style="margin:0 0 12px">Toque em cada espaço e tire a foto daquele ângulo. Luz boa, cabelo solto, sem boné!</p>
    <div class="grid9" id="slots"></div>
    <div class="progress"><div id="prog"></div></div>
    <div class="small mut" id="progTxt"></div>
    <div style="margin-top:14px">
      <button class="btn sec" id="btnMany">🖼️ Escolher várias da galeria</button>
      ${import.meta.env.DEV ? '<button class="btn sec" id="btnFix">🧪 Carregar fotos de teste (dev)</button>' : ""}
      <button class="btn pri" id="btnNext">Próximo: escolher o visual →</button>
    </div>
    <div class="note">🔒 As fotos ficam só neste aparelho. A IA de cabelo roda aqui mesmo, sem enviar nada. Elas só saem se você usar o Modo Caprichado ou publicar no ranking.</div>
    <input type="file" id="fCam" accept="image/*" capture="user" hidden>
    <input type="file" id="fGal" accept="image/*" hidden>
    <input type="file" id="fMany" accept="image/*" multiple hidden>`;

  const draw = () => {
    const g = $("#slots", root);
    g.innerHTML = "";
    ANGLES.forEach((a, i) => {
      const p = state.photos[i];
      const b = document.createElement("button");
      b.className = "slot" + (p ? " filled" : "");
      b.setAttribute("aria-label", a.label);
      if (p) {
        g.appendChild(b);
        b.appendChild(canvasThumb(p.canvas, b.clientWidth || 80, b.clientHeight || 110, (x) => drawCover(x, p, p.canvas, 0, 0, x.canvas.width, x.canvas.height)));
        b.insertAdjacentHTML("beforeend", `<span class="lbl">${a.label}</span>`);
      } else b.innerHTML = `<span class="ic">${a.icon}<small>${a.label}</small></span>`;
      if (busy.has(i)) b.insertAdjacentHTML("beforeend", `<span class="busy"><span class="spinner" style="font-size:22px">💈</span></span>`);
      b.onclick = () => pick(i);
      g.appendChild(b);
    });
    const f = filled();
    $("#prog", root).style.width = (f / 9) * 100 + "%";
    const miss = ANGLES.filter((_, i) => !state.photos[i]).map((a) => a.label);
    $("#progTxt", root).innerHTML =
      f === 9
        ? "✅ 9/9 ângulos: álbum completo, digno de RG!"
        : `${f}/9 ângulos · falta: <b>${miss.slice(0, 3).join(", ")}${miss.length > 3 ? "…" : ""}</b>` + (miss.includes("Nuca") ? " (ninguém vê a nuca, mas a tia vê)" : "");
  };

  let target = 0;
  const pick = (i: number) => {
    target = i;
    const a = ANGLES[i];
    const m = modal(`<div style="font-size:42px">${a.icon}</div><h3 style="margin:6px 0">${a.label}</h3>
      <p class="mut small">${a.tip}</p>
      <button class="btn pri" id="mCam">📷 Tirar foto agora</button>
      <button class="btn sec" id="mGal">🖼️ Escolher da galeria</button>
      ${state.photos[i] ? '<button class="btn sec" id="mDel">🗑️ Remover esta foto</button>' : ""}
      <button class="btn sec" data-close>Cancelar</button>`);
    $("#mCam", m.el).onclick = async () => {
      m.close();
      const r = await openCamera(a.label, a.tip, a.icon);
      if (!r) return;
      if ("blob" in r) return process(i, r.blob);
      toast(cameraErrorText[r.error], 5000);
      if (r.error === "denied") return;
      // plano B: câmera do sistema / galeria (precisa de um novo toque do usuário)
      const g = modal(`<div style="font-size:40px">🖼️</div><p class="small mut">${cameraErrorText[r.error]}</p>
        <button class="btn pri" id="gOpen">Abrir câmera do sistema / galeria</button><button class="btn sec" data-close>Cancelar</button>`);
      $("#gOpen", g.el).onclick = () => { g.close(); $<HTMLInputElement>("#fCam", root).click(); };
    };
    $("#mGal", m.el).onclick = () => { m.close(); $<HTMLInputElement>("#fGal", root).click(); };
    const del = m.el.querySelector<HTMLButtonElement>("#mDel");
    if (del) del.onclick = async () => { m.close(); await removePhoto(i); draw(); };
  };

  const process = async (slot: number, file: Blob) => {
    busy.add(slot);
    draw();
    try {
      const p = await setPhoto(slot, file);
      const q = quality(p.canvas);
      if (q.bright < 0.22) toast("💡 Foto escura: tenta perto de uma janela");
      else if (q.sharp < 0.0009) toast("📷 Foto meio borrada: segura firme!");
      else if (p.hair.reduce((a, v) => a + (v > 0.5 ? 1 : 0), 0) < p.w * p.h * 0.01) toast("🤔 Não achei cabelo nessa foto. Confere o ângulo?");
    } catch (e) {
      console.error(e);
      toast("😵 Não consegui ler essa foto. Tenta outra?");
    }
    busy.delete(slot);
    draw();
  };

  const onFile = (inp: HTMLInputElement) => () => {
    const f = inp.files?.[0];
    inp.value = "";
    if (f) process(target, f);
  };
  $<HTMLInputElement>("#fCam", root).onchange = onFile($("#fCam", root));
  $<HTMLInputElement>("#fGal", root).onchange = onFile($("#fGal", root));
  $<HTMLInputElement>("#fMany", root).onchange = async () => {
    const inp = $<HTMLInputElement>("#fMany", root);
    const files = [...(inp.files ?? [])];
    inp.value = "";
    const free = ANGLES.map((_, i) => i).filter((i) => !state.photos[i]);
    if (files.length > free.length) toast(`Só cabem mais ${free.length} fotos; o resto ficou de fora`);
    for (const [k, f] of files.slice(0, free.length).entries()) await process(free[k], f);
    toast("Confere se cada foto caiu no ângulo certo. Toque para trocar 😉");
  };
  $("#btnMany", root).onclick = () => $<HTMLInputElement>("#fMany", root).click();
  $("#btnNext", root).onclick = () => {
    if (filled() < MIN_PHOTOS) return toast(`Mínimo ${MIN_PHOTOS} ângulos pra brincadeira ficar boa 😉`);
    if (busy.size) return toast("Calma, ainda tô analisando as fotos 💈");
    go("visual");
  };
  const fix = root.querySelector<HTMLButtonElement>("#btnFix");
  if (import.meta.env.DEV && fix)
    fix.onclick = async () => {
      const { fixtureFiles } = await import("../dev/fixtures");
      const files = await fixtureFiles();
      for (const [i, f] of files.entries()) if (!state.photos[i]) await process(i, f);
      toast("🧪 Fotos de teste carregadas");
    };

  draw();
  initVision((s) => toast(s, 1800)).catch(() => toast("😵 A IA não carregou. Confere a internet e recarrega."));
  void $$;
}
