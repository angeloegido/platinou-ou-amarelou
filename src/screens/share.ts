import { BROWS, colorById } from "../data";
import { renderLook } from "../ai/render";
import { backend } from "../backend/ranking";
import { state } from "../state";
import { $, busy, go, modal, toast } from "../ui";
import { amarelou, avatarOf, certificate, gridImage, score, shareFile, shareText, toBlob, waUrl } from "../share/media";
import { framesFor } from "./spin";

const slug = () => (state.name || "primo").toLowerCase().replace(/[^a-z0-9]+/gi, "-");

async function send(blob: Blob, name: string) {
  const r = await shareFile(blob, name);
  if (r === "fallback") {
    const m = modal(`<div style="font-size:42px">📲</div><h3 style="margin:6px 0">Arquivo baixado!</h3>
      <p class="small mut">Abra o WhatsApp Web, escolha o grupo da família e anexe o arquivo <b>${name}</b>. A mensagem já vai pronta:</p>
      <a class="btn wa" href="${waUrl(shareText())}" target="_blank" rel="noopener">Abrir WhatsApp</a>
      <button class="btn sec" data-close>Fechar</button>`);
    void m;
  } else if (r === "shared") toast("Enviado! Agora é esperar a reação da família 😂");
}

export function shareScreen(root: HTMLElement) {
  root.innerHTML = `
    <h2>Hora de expor pra família 😈</h2>
    <div id="certBox"></div>
    <div class="sharegrid">
      <button class="btn wa" id="sCert">📲 Certificado<br><span class="small">WhatsApp</span></button>
      <button class="btn wa" id="sGrid">📲 Grade 9 fotos<br><span class="small">WhatsApp</span></button>
      <button class="btn wa" id="sVid">🎬 Vídeo 360°<br><span class="small">grava e envia</span></button>
      <button class="btn sec" id="sLink">🔗 Link do 360°<br><span class="small">abre no navegador</span></button>
      <button class="btn sec" id="sBefore">🙈 Grade "antes"<br><span class="small">pra comparar</span></button>
      <button class="btn sec" id="sText">💬 Só a mensagem<br><span class="small">WhatsApp</span></button>
    </div>
    <button class="btn pri" id="pub" style="margin-top:12px">🏆 Publicar no ranking dos primos</button>
    <div class="note">No celular os botões verdes abrem o WhatsApp já com a imagem anexada. No computador o arquivo é baixado e o WhatsApp Web abre com a mensagem pronta.</div>`;

  const cert = certificate();
  cert.className = "cert";
  $("#certBox", root).appendChild(cert);

  $("#sCert", root).onclick = async () => send(await toBlob(cert), `certificado-${slug()}.jpg`);
  $("#sGrid", root).onclick = async () => send(await toBlob(gridImage()), `grade-${slug()}.jpg`);
  $("#sBefore", root).onclick = async () => send(await toBlob(gridImage(true)), `grade-antes-${slug()}.jpg`);
  $("#sVid", root).onclick = () => { toast("Abrindo o 360°: toque em 🎬 Gravar vídeo"); go("giro"); };
  $("#sText", root).onclick = () => window.open(waUrl(shareText()), "_blank", "noopener");
  $("#sLink", root).onclick = async () => {
    const b = busy("Gerando o link do 360°…", "Enviando as fotos recortadas");
    try {
      const frames = framesFor(false)
        .filter((f): f is NonNullable<typeof f> => !!f)
        .map((f) => {
          // reduz para ~520px de altura e guarda como WebP com transparência
          const s = Math.min(1, 520 / f.h);
          const c = document.createElement("canvas");
          c.width = Math.round(f.w * s); c.height = Math.round(f.h * s);
          c.getContext("2d")!.drawImage(f.src, 0, 0, c.width, c.height);
          return { slot: f.slot, src: c.toDataURL("image/webp", 0.8), w: c.width, h: c.height, head: { x: f.head.x * s, y: f.head.y * s, w: f.head.w * s, h: f.head.h * s } };
        });
      const id = await backend().createShare(state.settings.code, { name: state.name, color: colorById(state.look.color).name, frames });
      b.close();
      const url = `${location.origin}${location.pathname}#ver/${id}`;
      const local = backend().kind === "local";
      const text = `${shareText()}\n👉 Gira minha cabeça: ${url}`;
      modal(`<div style="font-size:40px">🔗</div><h3 style="margin:6px 0">Link do seu 360°</h3>
        <input class="txt" readonly value="${url}" onclick="this.select()">
        ${local ? '<p class="small" style="color:var(--gold)">⚠️ Sem servidor configurado, este link só abre neste aparelho. Configure o Supabase (veja o README) para os primos abrirem.</p>' : ""}
        <a class="btn wa" href="${waUrl(text)}" target="_blank" rel="noopener" style="margin-top:10px">Mandar no WhatsApp</a>
        <button class="btn sec" id="cp">Copiar link</button>
        <button class="btn sec" data-close>Fechar</button>`).el.querySelector<HTMLButtonElement>("#cp")!.onclick = () =>
        navigator.clipboard?.writeText(url).then(() => toast("Link copiado ✅"), () => toast("Não deu pra copiar 😅"));
    } catch (e) {
      b.close();
      console.error(e);
      toast("😵 Não consegui gerar o link agora");
    }
  };
  $("#pub", root).onclick = async () => {
    if (!state.name) return toast("Coloca teu nome na tela inicial primeiro 😉");
    const p = state.photos[0] ?? state.photos.find(Boolean)!;
    try {
      await backend().upsert({
        code: state.settings.code,
        id: state.deviceId,
        name: state.name,
        avatar: avatarOf(renderLook(p, state.look), p),
        status: amarelou() ? "amarelou" : "platinou",
        color: colorById(state.look.color).name,
        brow: BROWS.find((x) => x.id === state.look.brow)!.name,
        courage: score(),
      });
      toast("🏆 Você entrou no ranking!");
      go("ranking");
    } catch (e) {
      console.error(e);
      toast("😵 Ranking fora do ar. Tenta de novo.");
    }
  };
}
