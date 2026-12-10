import { backend, rank, type Player } from "../backend/ranking";
import { state } from "../state";
import { $, $$, esc, toast } from "../ui";
import { waUrl } from "../share/media";

export function rankingScreen(root: HTMLElement) {
  let by: "courage" | "votes" = "courage";
  let players: Player[] = [];
  let mine = new Set<string>();
  const code = state.settings.code;
  root.innerHTML = `
    <div class="small mut" style="text-align:center;margin-bottom:8px">Campeonato <b style="color:var(--gold)">${esc(code)}</b>${backend().kind === "local" ? " · <span title='Configure o Supabase para jogar online'>modo offline (só este aparelho)</span>" : " · ao vivo 🔴"}</div>
    <div class="tabs" style="margin-top:0"><button class="on" data-by="courage">🔥 Mais corajosos</button><button data-by="votes">❤️ Mais votados</button></div>
    <div id="body"><div class="empty">Carregando…</div></div>`;

  const av = (p: Player) => (p.avatar ? `<img src="${esc(p.avatar)}" alt="">` : p.status === "amarelou" ? "🐔" : "🙂");
  const draw = () => {
    const L = rank(players, by);
    const pending = players.filter((p) => p.status === "pending");
    const pod = [L[1], L[0], L[2]];
    const med = ["🥈", "🥇", "🥉"], hh = [24, 34, 14];
    $("#body", root).innerHTML = `
      ${L.length ? `<div class="podium">${pod.map((p, i) => (p ? `<div style="padding-bottom:${hh[i]}px"><div class="av">${av(p)}</div><b>${med[i]} ${esc(p.name.split(" ")[0])}</b><br><span class="mut">${by === "courage" ? p.courage + " 🔥" : p.votes + " ❤️"}</span></div>` : "<div style='background:none'></div>")).join("")}</div>` : `<div class="empty"><div style="font-size:44px">🏆</div>Ninguém publicou ainda.<br>Seja o primeiro corajoso!</div>`}
      ${L.map((p, i) => `<div class="rk ${p.id === state.deviceId ? "me" : ""}"><span class="pos">${i + 1}</span><div class="av">${av(p)}</div>
        <div class="nm"><b>${esc(p.name)}${p.id === state.deviceId ? " (você)" : ""}</b><span>${esc(p.color)} · 🔥 ${p.courage}</span></div>
        <span class="badge ${p.status}">${p.status === "platinou" ? "PLATINOU" : "AMARELOU 🐔"}</span>
        <div class="vote"><button data-v="${esc(p.id)}" aria-label="Votar em ${esc(p.name)}">${mine.has(p.id) ? "❤️" : "🤍"}</button>${p.votes}</div></div>`).join("")}
      <div class="card" style="margin-top:6px">
        <b>🐔 Ainda não aceitaram:</b>
        <div class="small mut" style="margin:6px 0 10px">${pending.length ? pending.map((p) => esc(p.name)).join(" · ") : "Ninguém na lista: quem entrar e não publicar aparece aqui 😏"}</div>
        <a class="btn wa" style="padding:11px;font-size:14px" target="_blank" rel="noopener" href="${waUrl(
          `🐔 ${pending.length ? pending.map((p) => p.name).join(", ") + ": " : ""}o ranking do PLATINOU OU AMARELOU tá esperando vocês! Código do campeonato: ${code}. Vão amarelar? 😂 ${location.origin}${location.pathname}`,
        )}">👉 Cutucar no grupo do WhatsApp</a>
      </div>`;
    $$<HTMLButtonElement>("[data-v]", root).forEach(
      (b) =>
        (b.onclick = async () => {
          const id = b.dataset.v!;
          if (id === state.deviceId) return toast("Votar em si mesmo? Que feio 😂");
          if (mine.has(id)) return toast("1 voto por visual, espertinho 😏");
          const r = await backend().vote(code, id, state.deviceId).catch(() => "err" as const);
          if (r === "dup") toast("1 voto por visual, espertinho 😏");
          else if (r === "err") toast("😵 Não consegui votar agora");
          else toast("❤️ Voto registrado!");
          load();
        }),
    );
  };
  const load = async () => {
    try {
      [players, mine] = await Promise.all([backend().list(code), backend().myVotes(code, state.deviceId)]);
      draw();
    } catch (e) {
      console.error(e);
      $("#body", root).innerHTML = `<div class="empty">😵 Não consegui carregar o ranking. Confere a internet.</div>`;
    }
  };
  $$<HTMLButtonElement>("[data-by]", root).forEach(
    (b) =>
      (b.onclick = () => {
        by = b.dataset.by as any;
        $$("[data-by]", root).forEach((x) => x.classList.toggle("on", x === b));
        draw();
      }),
  );
  load();
  return backend().subscribe(code, load);
}
