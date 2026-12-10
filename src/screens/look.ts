import { ANGLES, BROWS, COLORS, LOADING, colorById, phrase } from "../data";
import { drawCover, renderLook } from "../ai/render";
import { GeminiError, errorText, geminiEdit } from "../ai/gemini";
import { aiKey, loadAi, saveAi, saveProfile, state } from "../state";
import { $, $$, busy, canvasThumb, esc, go, modal, toast } from "../ui";
import { score } from "../share/media";
import { geminiAppFlow } from "./geminiApp";

async function blobToCanvas(b: Blob, w: number, h: number) {
  const bmp = await createImageBitmap(b);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const s = Math.max(w / bmp.width, h / bmp.height);
  c.getContext("2d")!.drawImage(bmp, (w - bmp.width * s) / 2, (h - bmp.height * s) / 2, bmp.width * s, bmp.height * s);
  bmp.close();
  return c;
}

export function askGeminiKey(): Promise<boolean> {
  return new Promise((res) => {
    const m = modal(
      `<div style="font-size:40px">✨</div><h3 style="margin:6px 0">Modo Caprichado</h3>
      <p class="small mut" style="text-align:left">Usa a IA de imagem do Google (Gemini) para um resultado de salão. Você precisa de uma <b>chave grátis</b>:</p>
      <ol class="small" style="text-align:left;padding-left:20px;margin:6px 0 10px">
        <li>Abra <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> e entre com sua conta Google.</li>
        <li>Toque em <b>Create API key</b> e copie a chave.</li>
        <li>Cole aqui embaixo. Ela fica salva só neste aparelho.</li>
      </ol>
      <input class="txt" id="gk" placeholder="Cole a chave aqui" autocomplete="off" value="${esc(state.settings.geminiKey)}">
      <p class="small mut" style="text-align:left">🔒 No Modo Caprichado as suas fotos são enviadas ao Google para processamento. O plano grátis tem limite diário.</p>
      <button class="btn pri" id="gOk">Salvar e caprichar</button>
      <button class="btn sec" data-close>Agora não</button>`,
      () => res(false),
    );
    $("#gOk", m.el).onclick = () => {
      const k = $<HTMLInputElement>("#gk", m.el).value.trim();
      if (k.length < 20) return toast("Essa chave parece incompleta 🤔");
      state.settings.geminiKey = k;
      saveProfile();
      m.el.parentElement!.remove();
      res(true);
    };
  });
}

/** assinatura do Gemini (via app/site) ou chave de API? */
function chooseAiVia(): Promise<"app" | "key" | null> {
  return new Promise((res) => {
    const m = modal(
      `<div style="font-size:40px">✨</div><h3 style="margin:6px 0">Modo Caprichado</h3>
      <p class="small mut">IA de imagem do Google (Gemini) para um resultado de salão. Como você quer usar?</p>
      <button class="btn pri" id="viaApp">💎 Com a minha assinatura do Gemini<br><small style="font-weight:400">Você gera no app/site do Gemini e traz a imagem. Sem chave.</small></button>
      <button class="btn sec" id="viaKey">🔑 Com uma chave de API<br><small style="font-weight:400">Automático: gera todas as fotos sozinho. Chave grátis do AI Studio.</small></button>
      <p class="small mut" style="text-align:left">🔒 Nos dois casos as fotos vão para o Google processar.</p>
      <button class="btn sec" data-close>Agora não</button>`,
      () => res(null),
    );
    const pick = (v: "app" | "key") => { m.el.parentElement!.remove(); res(v); };
    $("#viaApp", m.el).onclick = () => pick("app");
    $("#viaKey", m.el).onclick = () => pick("key");
  });
}

/** gera as versões caprichadas que faltam; devolve quantas ficaram prontas */
export async function runAi(): Promise<number> {
  const look = state.look, color = colorById(look.color);
  const slots = state.photos.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
  const todo = slots.filter((i) => !state.ai.has(aiKey(i, look)));
  if (!todo.length) return slots.length;
  const b = busy(LOADING[0], `Modo Caprichado: ${todo.length} fotos`);
  let ok = slots.length - todo.length, k = 0, err: GeminiError | null = null;
  for (const i of todo) {
    const p = state.photos[i]!;
    const key = aiKey(i, look);
    b.set(k / todo.length, LOADING[k % LOADING.length], `Foto ${k + 1} de ${todo.length}: ${ANGLES[i].label}`);
    try {
      let blob = await loadAi(key);
      if (!blob) {
        blob = await geminiEdit(p.blob, color, look.brow, state.settings.geminiKey, state.settings.geminiModel);
        await saveAi(key, blob);
      }
      state.ai.set(key, await blobToCanvas(blob, p.w, p.h));
      ok++;
    } catch (e) {
      err = e instanceof GeminiError ? e : new GeminiError(String(e), "other");
      console.warn("Gemini", e);
      if (err.kind === "key" || err.kind === "quota" || err.kind === "network") break;
    }
    k++;
  }
  b.close();
  if (err) toast(errorText[err.kind], 5000);
  else toast("✨ Versão caprichada pronta!");
  return ok;
}

export function lookScreen(root: HTMLElement) {
  let tab: "cabelo" | "sobr" = "cabelo";
  root.innerHTML = `
    <div class="grid9" id="look"></div>
    <div class="small mut" style="margin-top:6px;text-align:center">Toque numa foto para ver o <b>Antes × Depois</b></div>
    <div class="tabs"><button class="on" data-tab="cabelo">💇 Cabelo</button><button data-tab="sobr">🤨 Sobrancelha</button></div>
    <div id="tabC">
      <div class="chips" id="hairChips"></div>
      <div class="row" style="margin-top:8px"><span class="small mut" style="white-space:nowrap">Intensidade</span>
        <input type="range" id="inten" min="20" max="100" value="${Math.round(state.look.intensity * 100)}" aria-label="Intensidade da cor"></div>
      <button class="btn sec" id="btnRoleta" style="margin-top:6px">🎰 Girar a Roleta do Destino</button>
    </div>
    <div id="tabS" style="display:none"><div class="chips" id="browChips"></div>
      <div class="small mut" style="margin-top:6px">A sobrancelha aparece nas fotos em que o rosto está visível.</div></div>
    <div class="mode">
      <button id="mFast"><b>⚡ Prévia rápida</b>No celular · grátis · ilimitado</button>
      <button class="ai" id="mAi"><b>✨ Modo Caprichado</b>IA Gemini · realismo de salão</button>
    </div>
    <div class="card meter">
      <div class="row" style="justify-content:space-between"><b>🔥 Coragômetro</b><b id="corVal">0</b></div>
      <div class="bar"><div class="pin" id="corPin"></div></div>
      <div class="ph" id="corPh"></div>
    </div>
    <div style="margin-top:14px"><button class="btn pri" id="btnGiro">🌀 Gerar Giro 360°</button>
    <button class="btn sec" id="btnSend">📲 Pular pro envio</button></div>`;

  let gen = 0;
  const drawGrid = () => {
    const my = ++gen;
    const g = $("#look", root);
    if (!g.children.length)
      ANGLES.forEach((a, i) => {
        const b = document.createElement("button");
        b.className = "slot" + (state.photos[i] ? " filled" : "");
        b.setAttribute("aria-label", a.label);
        b.innerHTML = state.photos[i] ? "" : `<span class="ic">${a.icon}<small>${a.label}</small></span>`;
        b.onclick = () => (state.photos[i] ? compare(i) : go("fotos"));
        g.appendChild(b);
      });
    // renderiza uma foto por vez para não travar o celular
    const slots = state.photos.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
    const step = (k: number) => {
      if (my !== gen || k >= slots.length) return;
      const i = slots[k], p = state.photos[i]!;
      const cell = g.children[i] as HTMLElement;
      const isAi = state.look.mode === "ai" && state.ai.has(aiKey(i, state.look));
      const src = renderLook(p, state.look);
      const t = canvasThumb(src, cell.clientWidth || 80, cell.clientHeight || 110, (x) => drawCover(x, p, src, 0, 0, x.canvas.width, x.canvas.height));
      cell.innerHTML = "";
      cell.appendChild(t);
      cell.insertAdjacentHTML("beforeend", `<span class="lbl">${ANGLES[i].label}</span>${isAi ? '<span class="tag">IA</span>' : ""}`);
      setTimeout(() => step(k + 1), 0);
    };
    step(0);
  };

  const drawControls = () => {
    $("#hairChips", root).innerHTML = COLORS.map((c) => `<button class="chip ${c.id === state.look.color ? "on" : ""}" data-c="${c.id}"><span class="sw" style="background:${c.swatch}"></span>${c.name}</button>`).join("");
    $("#browChips", root).innerHTML = BROWS.map((b) => `<button class="chip ${b.id === state.look.brow ? "on" : ""}" data-b="${b.id}">${b.name}</button>`).join("");
    $$<HTMLButtonElement>("[data-c]", root).forEach((b) => (b.onclick = () => change({ color: b.dataset.c! })));
    $$<HTMLButtonElement>("[data-b]", root).forEach((b) => (b.onclick = () => change({ brow: b.dataset.b as any })));
    $("#mFast", root).classList.toggle("on", state.look.mode === "fast");
    $("#mAi", root).classList.toggle("on", state.look.mode === "ai");
    const v = score();
    $("#corVal", root).textContent = String(v);
    $("#corPin", root).style.left = `calc(${v}% - 3px)`;
    $("#corPh", root).textContent = phrase(v);
    $("#hairChips .on", root)?.scrollIntoView({ inline: "center", block: "nearest" });
  };

  const change = async (patch: Partial<typeof state.look>) => {
    Object.assign(state.look, patch);
    saveProfile();
    drawControls();
    if (state.look.mode === "ai" && (patch.color || patch.brow)) {
      if (state.settings.geminiKey) await runAi();
      else if (!(await geminiAppFlow(blobToCanvas))) { state.look.mode = "fast"; saveProfile(); drawControls(); }
    }
    drawGrid();
  };

  let it = 0;
  $<HTMLInputElement>("#inten", root).oninput = (e) => {
    clearTimeout(it);
    const v = +(e.target as HTMLInputElement).value / 100;
    it = window.setTimeout(() => change({ intensity: v }), 140);
  };
  $$<HTMLButtonElement>("[data-tab]", root).forEach(
    (b) =>
      (b.onclick = () => {
        tab = b.dataset.tab as any;
        $$("[data-tab]", root).forEach((x) => x.classList.toggle("on", x === b));
        $("#tabC", root).style.display = tab === "cabelo" ? "" : "none";
        $("#tabS", root).style.display = tab === "sobr" ? "" : "none";
      }),
  );
  $("#mFast", root).onclick = () => change({ mode: "fast" });
  $("#mAi", root).onclick = async () => {
    let via: "app" | "key" | null = state.settings.geminiKey ? "key" : await chooseAiVia();
    if (via === "key" && !state.settings.geminiKey && !(await askGeminiKey())) via = null;
    if (!via) return;
    state.look.mode = "ai";
    drawControls();
    const n = via === "app" ? await geminiAppFlow(blobToCanvas) : await runAi();
    if (!n) state.look.mode = "fast";
    saveProfile();
    drawControls();
    drawGrid();
  };
  $("#btnRoleta", root).onclick = () => roleta((id) => change({ color: id }));
  $("#btnGiro", root).onclick = () => go("giro");
  $("#btnSend", root).onclick = () => go("enviar");

  function compare(i: number) {
    const p = state.photos[i]!;
    const after = renderLook(p, state.look);
    const m = modal(`<h3 style="margin:4px 0 10px">Antes × Depois · ${ANGLES[i].label}</h3>
      <div class="cmp" id="cmp"><div id="bA"></div><div class="after" id="bB"></div><div class="handle" id="cH"></div>
      <span class="tag2" style="left:8px">ANTES</span><span class="tag2" style="right:8px">DEPOIS</span></div>
      <button class="btn sec" data-close style="margin-top:12px">Fechar</button>`);
    const box = $("#cmp", m.el);
    const W = box.clientWidth, H = (W * p.h) / p.w;
    $("#bA", m.el).appendChild(canvasThumb(p.canvas, W, H));
    $("#bB", m.el).appendChild(canvasThumb(after, W, H));
    const set = (pc: number) => {
      $("#bB", m.el).style.clipPath = `inset(0 0 0 ${pc}%)`;
      $("#cH", m.el).style.left = pc + "%";
    };
    set(50);
    let on = false;
    const mv = (e: PointerEvent) => {
      if (!on) return;
      const r = box.getBoundingClientRect();
      set(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)));
    };
    box.addEventListener("pointerdown", (e) => { on = true; box.setPointerCapture(e.pointerId); mv(e); });
    box.addEventListener("pointermove", mv);
    box.addEventListener("pointerup", () => (on = false));
  }

  drawControls();
  drawGrid();
}

let wheelRot = 0;
function roleta(onPick: (id: string) => void) {
  const opts = [COLORS[0], COLORS[2], COLORS[3], COLORS[4], COLORS[5], COLORS[6], COLORS[1], COLORS[7]];
  const seg = 360 / opts.length;
  const m = modal(`<h3 style="margin:4px 0">🎰 Roleta do Destino</h3>
    <div class="small mut">O que cair, você aceita. Combinado é combinado.</div>
    <div class="wheel-wrap"><div class="pointer">▼</div><div class="wheel" id="wheel" style="transform:rotate(${wheelRot}deg);background:conic-gradient(${opts.map((o, i) => `${o.swatch} ${i * seg}deg ${(i + 1) * seg}deg`).join(",")})">
      ${opts.map((o, i) => `<span style="transform:rotate(${i * seg + seg / 2 - 90}deg) translate(26px,-6px)">${o.name.split(" ").slice(0, 2).join(" ")}</span>`).join("")}</div></div>
    <div id="wRes" style="min-height:48px;font-weight:700;font-size:17px"></div>
    <button class="btn pri" id="spinBtn">GIRAR!</button>
    <button class="btn sec" data-close>Fechar</button>`);
  $("#spinBtn", m.el).onclick = () => {
    const k = Math.floor(Math.random() * opts.length);
    wheelRot += 360 * 6 + (360 - (k * seg + seg / 2)) - (wheelRot % 360);
    $("#wheel", m.el).style.transform = `rotate(${wheelRot}deg)`;
    $("#wRes", m.el).textContent = "🥁 rufem os tambores…";
    ($("#spinBtn", m.el) as HTMLButtonElement).disabled = true;
    setTimeout(() => {
      const c = opts[k];
      $("#wRes", m.el).innerHTML = `Caiu: <span style="color:${c.swatch}">${c.name}</span>!<br><span class="small mut">${c.original ? "A roleta teve pena de você 🐔" : "Sem choro, sem chororô 😈"}</span>`;
      ($("#spinBtn", m.el) as HTMLButtonElement).disabled = false;
      onPick(c.id);
    }, 4100);
  };
}
