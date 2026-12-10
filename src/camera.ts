// Câmera ao vivo dentro do app (webcam no computador, câmera frontal/traseira no celular).
import { $, esc, toast } from "./ui";

export type CamResult = { blob: Blob } | { error: "denied" | "nocam" | "unsupported" | "other" } | null;

const TIMERS = [0, 3, 10];

export function openCamera(title: string, tip: string, icon: string): Promise<CamResult> {
  return new Promise((resolve) => {
    if (!navigator.mediaDevices?.getUserMedia) return resolve({ error: "unsupported" });
    let facing: "user" | "environment" = "user";
    let stream: MediaStream | null = null;
    let timer = 0;
    let shooting = false;
    let done = false;

    const el = document.createElement("div");
    el.className = "cam";
    el.innerHTML = `
      <video playsinline muted autoplay></video>
      <div class="cam-guide"><div class="oval"></div></div>
      <div class="cam-top">
        <button class="round" data-x aria-label="Fechar">✕</button>
        <div class="cam-title"><b>${icon} ${esc(title)}</b><span>${esc(tip)}</span></div>
      </div>
      <div class="cam-count" hidden></div>
      <div class="cam-bot">
        <button class="round" data-timer aria-label="Timer">⏱️<small>off</small></button>
        <button class="shutter" data-shot aria-label="Tirar foto"></button>
        <button class="round" data-flip aria-label="Trocar câmera">🔄</button>
      </div>`;
    $("#app").appendChild(el);
    const video = el.querySelector("video")!;

    const stop = () => stream?.getTracks().forEach((t) => t.stop());
    const finish = (r: CamResult) => {
      if (done) return;
      done = true;
      stop();
      el.remove();
      resolve(r);
    };

    const start = async () => {
      stop();
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1920 } },
          audio: false,
        });
      } catch (e) {
        const n = (e as Error).name;
        finish({ error: n === "NotAllowedError" || n === "SecurityError" ? "denied" : n === "NotFoundError" || n === "OverconstrainedError" ? "nocam" : "other" });
        return;
      }
      video.srcObject = stream;
      video.classList.toggle("mirror", facing === "user");
      await video.play().catch(() => {});
    };

    const snap = async () => {
      if (shooting || !video.videoWidth) return;
      shooting = true;
      const cnt = el.querySelector<HTMLElement>(".cam-count")!;
      for (let s = timer; s > 0; s--) {
        cnt.hidden = false;
        cnt.textContent = String(s);
        await new Promise((r) => setTimeout(r, 1000));
        if (done) return;
      }
      cnt.hidden = true;
      el.classList.add("flash");
      const c = document.createElement("canvas");
      c.width = video.videoWidth;
      c.height = video.videoHeight;
      const x = c.getContext("2d")!;
      // selfie: salva como o espelho que a pessoa estava vendo
      if (facing === "user") { x.translate(c.width, 0); x.scale(-1, 1); }
      x.drawImage(video, 0, 0);
      c.toBlob((b) => (b ? finish({ blob: b }) : finish({ error: "other" })), "image/jpeg", 0.92);
    };

    el.querySelector<HTMLButtonElement>("[data-x]")!.onclick = () => finish(null);
    el.querySelector<HTMLButtonElement>("[data-shot]")!.onclick = snap;
    el.querySelector<HTMLButtonElement>("[data-flip]")!.onclick = () => {
      facing = facing === "user" ? "environment" : "user";
      start();
    };
    el.querySelector<HTMLButtonElement>("[data-timer]")!.onclick = (e) => {
      timer = TIMERS[(TIMERS.indexOf(timer) + 1) % TIMERS.length];
      (e.currentTarget as HTMLElement).querySelector("small")!.textContent = timer ? timer + "s" : "off";
      if (timer) toast(`⏱️ Timer de ${timer}s: dá tempo de posar (ou de pedir ajuda pro primo)`);
    };
    start();
  });
}

export const cameraErrorText = {
  denied: "🚫 A câmera foi bloqueada. Libere a permissão de câmera no navegador (ícone do cadeado ao lado do endereço) e tente de novo.",
  nocam: "📷 Não achei nenhuma câmera neste aparelho. Abrindo a galeria…",
  unsupported: "📷 Este navegador não abre a câmera aqui (precisa de https). Abrindo a galeria…",
  other: "😵 A câmera não abriu. Abrindo a galeria…",
};
