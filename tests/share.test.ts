import { afterEach, describe, expect, it, vi } from "vitest";
import { shareFile, waUrl } from "../src/share/media";

afterEach(() => vi.unstubAllGlobals());

function fakeDocument() {
  const clicks: string[] = [];
  vi.stubGlobal("document", {
    createElement: () => ({ click() { clicks.push((this as any).download); }, remove() {} }),
    body: { appendChild() {} },
  });
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL() {} }));
  return clicks;
}

describe("compartilhar no WhatsApp", () => {
  it("celular: abre a folha de compartilhar com o arquivo e a mensagem", async () => {
    const share = vi.fn(async () => {});
    vi.stubGlobal("navigator", { canShare: () => true, share });
    const r = await shareFile(new Blob(["v"], { type: "video/mp4" }), "giro.mp4", "oi primos");
    expect(r).toBe("shared");
    const arg = (share.mock.calls[0] as any)[0];
    expect(arg.text).toBe("oi primos");
    expect(arg.files[0].name).toBe("giro.mp4");
    expect(arg.files[0].type).toBe("video/mp4");
  });

  it("celular: se a pessoa cancelar, não baixa nada", async () => {
    const clicks = fakeDocument();
    vi.stubGlobal("navigator", { canShare: () => true, share: async () => { throw Object.assign(new Error("x"), { name: "AbortError" }); } });
    expect(await shareFile(new Blob(["v"]), "a.jpg", "t")).toBe("cancel");
    expect(clicks).toEqual([]);
  });

  it("computador: sem compartilhar nativo, baixa o arquivo (WhatsApp Web abre depois)", async () => {
    const clicks = fakeDocument();
    vi.stubGlobal("navigator", {});
    expect(await shareFile(new Blob(["v"]), "certificado.jpg", "t")).toBe("fallback");
    expect(clicks).toEqual(["certificado.jpg"]);
  });

  it("link do WhatsApp leva a mensagem codificada", () => {
    expect(waUrl("Rosa & Azul? 🐔")).toBe("https://wa.me/?text=" + encodeURIComponent("Rosa & Azul? 🐔"));
  });
});
