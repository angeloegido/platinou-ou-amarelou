import { COLORS } from "../data";
import { renderLook } from "../ai/render";
import { backend } from "../backend/ranking";
import { firstPhoto, saveProfile, state } from "../state";
import { $, canvasThumb, esc, go, toast } from "../ui";
import { avatarOf } from "../share/media";

export function homeScreen(root: HTMLElement) {
  root.classList.add("home");
  root.innerHTML = `
    <div class="small mut" style="letter-spacing:3px">CAMPEONATO DOS PRIMOS</div>
    <div class="logo">PLATINOU<small>ou amarelou? 🐔</small></div>
    <div class="hero" id="hero"><div>🙂</div><div>👱</div><div>🧑‍🦳</div></div>
    <p class="mut" style="margin:0 8px 16px">Suba suas fotos, teste o visual sem dó e mostre pra família que você tem coragem. Ou não.</p>
    <input class="txt" id="inpName" placeholder="Seu nome de guerra" maxlength="20" autocomplete="nickname" style="text-align:center;font-size:17px" value="${esc(state.name)}">
    <div class="small mut" style="margin:8px 0 12px">Campeonato: <b style="color:var(--gold)">${esc(state.settings.code)}</b> · <a href="#ajustes">trocar</a></div>
    <button class="btn pri" id="btnStart">⚡ Aceito o desafio</button>
    <button class="btn sec" id="btnRank">🏆 Ver ranking dos primos</button>
    <button id="btnChicken">ou… amarelar 🐔</button>`;

  const p = firstPhoto();
  if (p) {
    const hero = $("#hero", root);
    hero.innerHTML = "";
    const w = hero.clientWidth * 0.31 || 110;
    for (const look of [null, COLORS[1], COLORS[0]]) {
      const src = look ? renderLook(p, { ...state.look, color: look.id, brow: "orig", mode: "fast" }) : p.canvas;
      hero.appendChild(canvasThumb(src, w, w * 4 / 3));
    }
  }

  const start = async () => {
    const n = $<HTMLInputElement>("#inpName", root).value.trim();
    if (!n) {
      $<HTMLInputElement>("#inpName", root).focus();
      toast("Coloca teu nome, valente! 😤");
      return;
    }
    state.name = n;
    saveProfile();
    // entra na lista "ainda não aceitaram" até publicar o resultado
    try {
      const list = await backend().list(state.settings.code);
      const me = list.find((x) => x.id === state.deviceId);
      if (!me) await backend().upsert({ code: state.settings.code, id: state.deviceId, name: n, avatar: "", status: "pending", color: "", brow: "", courage: 0 });
      else if (me.name !== n) await backend().upsert({ ...me, name: n });
    } catch (e) {
      console.warn("ranking indisponível", e);
    }
    go("fotos");
  };
  $("#btnStart", root).onclick = start;
  $("#btnRank", root).onclick = () => go("ranking");
  let runs = 0;
  $("#btnChicken", root).onclick = async (e) => {
    runs++;
    const msgs = ["Tem certeza? A família tá vendo 👀", "O botão fugiu de vergonha 🏃", "Mais uma e você entra no ranking com uma galinha 🐔", "Pronto: AMARELOU registrado no ranking 🐔😂"];
    toast(msgs[Math.min(runs - 1, 3)]);
    (e.currentTarget as HTMLElement).style.transform = `translate(${(Math.random() - 0.5) * 160}px,${Math.random() * -40}px) rotate(${(Math.random() - 0.5) * 30}deg)`;
    if (runs === 4) {
      const n = $<HTMLInputElement>("#inpName", root).value.trim() || state.name || "Primo Misterioso";
      state.name = n;
      saveProfile();
      const ph = firstPhoto();
      await backend()
        .upsert({ code: state.settings.code, id: state.deviceId, name: n, avatar: ph ? avatarOf(ph.canvas, ph) : "", status: "amarelou", color: "Grisalho Galã de Novela", brow: "Original de fábrica", courage: 2 })
        .catch(() => {});
      setTimeout(() => go("ranking"), 1200);
    }
  };
}
