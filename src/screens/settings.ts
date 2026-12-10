import { backend } from "../backend/ranking";
import { DEFAULT_MODEL, saveProfile, state } from "../state";
import { $, esc, toast } from "../ui";
import { clear } from "idb-keyval";

export function settingsScreen(root: HTMLElement) {
  root.innerHTML = `
    <h2>⚙️ Ajustes</h2>
    <label class="f" for="cName">Seu nome de guerra</label>
    <input class="txt" id="cName" maxlength="20" value="${esc(state.name)}">
    <label class="f" for="cCode">Código do campeonato (o mesmo para todos os primos)</label>
    <input class="txt" id="cCode" maxlength="24" value="${esc(state.settings.code)}" style="text-transform:uppercase">
    <label class="f" for="cKey">Chave grátis do Gemini (Modo Caprichado)</label>
    <input class="txt" id="cKey" type="password" autocomplete="off" placeholder="cole aqui" value="${esc(state.settings.geminiKey)}">
    <div class="small mut" style="margin-top:6px">Pegue em <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a>. Fica salva só neste aparelho.</div>
    <label class="f" for="cModel">Modelo de imagem do Gemini</label>
    <input class="txt" id="cModel" value="${esc(state.settings.geminiModel)}" placeholder="${DEFAULT_MODEL}">
    <div class="card" style="margin-top:14px">
      <b>Ranking:</b> ${backend().kind === "supabase" ? "online (Supabase) ✅" : "offline, só neste aparelho. Para jogar online com os primos, configure o Supabase (veja o README)."}
    </div>
    <button class="btn pri" id="save" style="margin-top:14px">Salvar</button>
    <button class="btn sec" id="wipe">🗑️ Apagar minhas fotos deste aparelho</button>`;
  $("#save", root).onclick = () => {
    state.name = $<HTMLInputElement>("#cName", root).value.trim();
    state.settings.code = $<HTMLInputElement>("#cCode", root).value.trim().toUpperCase() || "PRIMOS2026";
    state.settings.geminiKey = $<HTMLInputElement>("#cKey", root).value.trim();
    state.settings.geminiModel = $<HTMLInputElement>("#cModel", root).value.trim() || DEFAULT_MODEL;
    saveProfile();
    toast("Salvo ✅");
  };
  $("#wipe", root).onclick = async () => {
    if (!confirm("Apagar todas as fotos e resultados deste aparelho?")) return;
    await clear().catch(() => {});
    state.photos.fill(null);
    state.ai.clear();
    saveProfile();
    toast("Fotos apagadas 🧹");
  };
}
