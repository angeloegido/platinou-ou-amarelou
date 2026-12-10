// Modo Caprichado com a ASSINATURA do Gemini (sem chave de API).
// A assinatura não pode ser usada por outros apps, então o app faz a ponte:
// prepara a foto e o pedido, a pessoa gera no app/site do Gemini e traz a imagem de volta.
import { ANGLES, colorById } from "../data";
import { buildPrompt } from "../ai/gemini";
import { aiKey, saveAi, state } from "../state";
import { $, $$, canvasThumb, downloadBlob, esc, modal, toast } from "../ui";

export const GEMINI_URL = "https://gemini.google.com/app";

/** pedido para colar no Gemini (em inglês o modelo segue melhor; a explicação fica em pt) */
export function subscriptionPrompt(): string {
  return "Edit this photo. " + buildPrompt(colorById(state.look.color), state.look.brow) + " Return only the edited image.";
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** manda 1 foto + pedido para o Gemini. Celular: folha de compartilhar. Computador: copia, baixa e abre o site. */
async function sendToGemini(slot: number) {
  const p = state.photos[slot]!;
  const prompt = subscriptionPrompt();
  const file = new File([p.blob], `foto-${ANGLES[slot].id}.jpg`, { type: p.blob.type || "image/jpeg" });
  const copied = await copy(prompt);
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: prompt });
      toast("Escolha o app do Gemini na lista. Se o pedido não for junto, é só colar (já está copiado).", 6000);
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  downloadBlob(file, file.name);
  window.open(GEMINI_URL, "_blank", "noopener");
  toast(copied ? "📋 Pedido copiado e foto baixada. No Gemini: anexe a foto (+) e cole o pedido." : "Foto baixada. No Gemini: anexe a foto e cole o pedido.", 7000);
}

/** importa a imagem gerada no Gemini como versão caprichada daquela foto */
async function importResult(slot: number, file: Blob, toCanvas: (b: Blob, w: number, h: number) => Promise<HTMLCanvasElement>) {
  const p = state.photos[slot]!;
  const key = aiKey(slot, state.look);
  await saveAi(key, file);
  state.ai.set(key, await toCanvas(file, p.w, p.h));
}

export function geminiAppFlow(toCanvas: (b: Blob, w: number, h: number) => Promise<HTMLCanvasElement>): Promise<number> {
  return new Promise((resolve) => {
    const slots = state.photos.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
    const done = () => slots.filter((i) => state.ai.has(aiKey(i, state.look))).length;
    const m = modal(
      `<div style="font-size:40px">✨</div><h3 style="margin:6px 0">Caprichar com o seu Gemini</h3>
      <p class="small mut" style="text-align:left">Usa a sua assinatura do Gemini, sem chave. Para cada foto:</p>
      <ol class="small" style="text-align:left;padding-left:20px;margin:6px 0 10px">
        <li><b>📤 Enviar</b>: abre o Gemini com a foto e o pedido (copiado).</li>
        <li>No Gemini, gere e <b>salve a imagem</b>.</li>
        <li><b>📥 Trazer</b>: escolha a imagem salva.</li>
      </ol>
      <p class="small mut" style="text-align:left">Dica: comece pela <b>Frente</b>. As que você não fizer ficam na prévia rápida.</p>
      <div id="gaList" class="galist"></div>
      <details class="small" style="text-align:left;margin:8px 0"><summary>Ver / copiar o pedido</summary>
        <textarea class="txt" id="gaPrompt" rows="4" readonly style="width:100%;margin-top:6px">${esc(subscriptionPrompt())}</textarea>
        <button class="btn sec" id="gaCopy">📋 Copiar pedido</button></details>
      <input type="file" accept="image/*" id="gaFile" hidden>
      <button class="btn pri" id="gaOk">Pronto</button>`,
      () => resolve(done()),
    );
    let target = -1;
    const list = () => {
      $("#gaList", m.el).innerHTML = slots
        .map((i) => {
          const ok = state.ai.has(aiKey(i, state.look));
          return `<div class="garow" data-i="${i}"><span class="gath"></span><span class="ganm">${ANGLES[i].icon} ${ANGLES[i].label}${ok ? ' <b class="ok">✓</b>' : ""}</span>
            <button class="mini" data-send="${i}">📤 Enviar</button><button class="mini" data-get="${i}">📥 Trazer</button></div>`;
        })
        .join("");
      $$<HTMLElement>(".garow", m.el).forEach((r) => {
        const i = +r.dataset.i!, p = state.photos[i]!;
        const key = aiKey(i, state.look);
        const src = state.ai.get(key) ?? p.canvas;
        r.querySelector(".gath")!.appendChild(canvasThumb(src, 40, 52));
      });
      $$<HTMLButtonElement>("[data-send]", m.el).forEach((b) => (b.onclick = () => sendToGemini(+b.dataset.send!)));
      $$<HTMLButtonElement>("[data-get]", m.el).forEach(
        (b) =>
          (b.onclick = () => {
            target = +b.dataset.get!;
            $<HTMLInputElement>("#gaFile", m.el).click();
          }),
      );
    };
    $<HTMLInputElement>("#gaFile", m.el).onchange = async (e) => {
      const inp = e.target as HTMLInputElement;
      const f = inp.files?.[0];
      inp.value = "";
      if (!f || target < 0) return;
      try {
        await importResult(target, f, toCanvas);
        toast(`✨ ${ANGLES[target].label} caprichada!`);
      } catch {
        toast("😵 Não consegui abrir essa imagem. Tente salvar de novo no Gemini.");
      }
      list();
    };
    $("#gaCopy", m.el).onclick = async () => toast((await copy(subscriptionPrompt())) ? "📋 Pedido copiado!" : "Selecione o texto e copie manualmente.");
    $("#gaOk", m.el).onclick = () => m.close();
    list();
  });
}
