// Pequenos ajudantes de interface.
export const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
export const $$ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll(sel)] as T[];

export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function toast(html: string, ms = 2800) {
  const e = $("#toast");
  e.innerHTML = html;
  e.classList.add("on");
  clearTimeout((e as any)._t);
  (e as any)._t = setTimeout(() => e.classList.remove("on"), ms);
}

export function modal(html: string, onClose?: () => void) {
  const m = document.createElement("div");
  m.className = "modal";
  m.innerHTML = `<div class="in">${html}</div>`;
  $("#app").appendChild(m);
  const close = () => {
    m.remove();
    onClose?.();
  };
  m.addEventListener("click", (e) => {
    if (e.target === m) close();
  });
  m.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", close));
  return { el: m.firstElementChild as HTMLElement, close };
}

/** sobreposição de carregamento com barra de progresso e frases */
export function busy(title: string, sub = "") {
  const m = modal(`<div class="spinner">💈</div><h3 id="bT" style="margin:12px 0 4px">${esc(title)}</h3>
    <div class="small mut" id="bS">${esc(sub)}</div><div class="progress"><div id="bP"></div></div>`);
  return {
    set(p: number, t?: string, s?: string) {
      $("#bP", m.el).style.width = Math.round(p * 100) + "%";
      if (t) $("#bT", m.el).textContent = t;
      if (s !== undefined) $("#bS", m.el).textContent = s;
    },
    close: m.close,
  };
}

export function canvasThumb(src: CanvasImageSource & { width: number; height: number }, w: number, h: number, draw?: (x: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const x = c.getContext("2d")!;
  if (draw) draw(x);
  else {
    const s = Math.max(c.width / src.width, c.height / src.height);
    x.drawImage(src, (c.width - src.width * s) / 2, (c.height - src.height * s) / 2, src.width * s, src.height * s);
  }
  return c;
}

export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function go(id: string) {
  location.hash = id;
}
