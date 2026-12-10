import "./styles.css";
import { registerSW } from "virtual:pwa-register";
import { $, $$, go } from "./ui";
import { loadProfile, loadSavedPhotos, filled } from "./state";
import { initVision } from "./ai/vision";
import { homeScreen } from "./screens/home";
import { photosScreen } from "./screens/photos";
import { lookScreen } from "./screens/look";
import { spinScreen } from "./screens/spin";
import { shareScreen } from "./screens/share";
import { rankingScreen } from "./screens/ranking";
import { settingsScreen } from "./screens/settings";
import { viewerScreen } from "./screens/viewer";

type Screen = (root: HTMLElement, arg?: string) => void | (() => void);
const routes: Record<string, { title: string; fn: Screen; full?: boolean; needPhotos?: boolean }> = {
  inicio: { title: "Platinou ou Amarelou?", fn: homeScreen },
  fotos: { title: "1 · Suas fotos", fn: photosScreen },
  visual: { title: "2 · Escolha o visual", fn: lookScreen, needPhotos: true },
  giro: { title: "3 · Giro 360°", fn: spinScreen, full: true, needPhotos: true },
  enviar: { title: "4 · Enviar pro grupo", fn: shareScreen, needPhotos: true },
  ranking: { title: "🏆 Ranking dos Primos", fn: rankingScreen },
  ajustes: { title: "⚙️ Ajustes", fn: settingsScreen },
  ver: { title: "Giro 360°", fn: viewerScreen, full: true },
};

let cleanup: void | (() => void);
const hist: string[] = [];
let current = "";
let restoring = true;

function render() {
  const raw = location.hash.slice(1) || "inicio";
  const [id, arg] = raw.split("/");
  const r = routes[id] ?? routes.inicio;
  if (r.needPhotos && filled() === 0) {
    if (restoring) {
      $("#main").innerHTML = `<div class="empty" style="padding-top:30vh"><div class="spinner">💈</div><p>Reabrindo suas fotos…</p></div>`;
      return;
    }
    history.replaceState(null, "", "#fotos");
    return render();
  }
  if (current && current !== raw) hist.push(current);
  current = raw;
  if (typeof cleanup === "function") cleanup();
  const main = $("#main");
  main.innerHTML = "";
  main.scrollTop = 0;
  const root = document.createElement("section");
  root.className = "screen";
  main.appendChild(root);
  $("#hdr").style.display = r.full ? "none" : "";
  $("#nav").style.display = r.full || id === "ver" ? "none" : "";
  $("#hdrTitle").textContent = r.title;
  $("#btnBack").style.visibility = id === "inicio" ? "hidden" : "visible";
  $$("nav.bot button").forEach((b) => b.classList.toggle("on", b.dataset.go === id));
  if (r.full) root.style.padding = "0";
  if (r.full) root.style.height = "100%";
  cleanup = r.fn(root, arg);
}

$$("nav.bot button").forEach((b) => (b.onclick = () => go(b.dataset.go!)));
$("#btnBack").onclick = () => {
  hist.pop();
  const prev = hist.pop();
  if (prev) location.hash = prev;
  else go("inicio");
};
$("#btnCfg").onclick = () => go("ajustes");
window.addEventListener("hashchange", render);

(async () => {
  await loadProfile();
  render();
  // carrega a IA em segundo plano e reabre as fotos salvas
  initVision().catch((e) => console.error("IA não carregou", e));
  const n0 = filled();
  await loadSavedPhotos();
  restoring = false;
  if (filled() !== n0 || current !== (location.hash.slice(1) || "inicio")) {
    current = "";
    render();
  }
})();

if ("serviceWorker" in navigator && import.meta.env.PROD) registerSW({ immediate: true });

if (import.meta.env.DEV) Promise.all([import("./state"), import("./ai/render")]).then(([m, r]) => Object.assign(window as any, { __state: m.state, __render: r }));
