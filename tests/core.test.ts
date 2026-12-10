import { describe, expect, it, vi } from "vitest";
import { BROWS, COLORS, colorById, courage, phrase } from "../src/data";
import { boxBlur, hairStats, hslToRgb, luma, maskBox, recolorHair } from "../src/ai/pixels";
import { localBackend, rank } from "../src/backend/ranking";
import { buildPrompt, geminiEdit, GeminiError, parseImage } from "../src/ai/gemini";

function img(px: [number, number, number][]) {
  const d = new Uint8ClampedArray(px.length * 4);
  px.forEach(([r, g, b], i) => d.set([r, g, b, 255], i * 4));
  return d;
}

describe("cores", () => {
  it("hslToRgb converte casos básicos", () => {
    expect(hslToRgb(0, 1, 0.5).map(Math.round)).toEqual([255, 0, 0]);
    expect(hslToRgb(120, 1, 0.5).map(Math.round)).toEqual([0, 255, 0]);
    expect(hslToRgb(0, 0, 1).map(Math.round)).toEqual([255, 255, 255]);
  });

  it("platinado clareia cabelo escuro e não mexe fora da máscara", () => {
    const data = img([[40, 40, 40], [60, 55, 50], [90, 90, 90], [200, 150, 130]]);
    const mask = new Float32Array([1, 1, 1, 0]);
    const before = data.slice();
    recolorHair(data, mask, colorById("plat"), 1, { lo: 0.1, hi: 0.4 });
    for (let i = 0; i < 3; i++) expect(luma(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])).toBeGreaterThan(0.6);
    expect([...data.slice(12, 16)]).toEqual([...before.slice(12, 16)]);
  });

  it("preserva a textura: fio mais escuro continua mais escuro que fio claro", () => {
    const data = img([[30, 30, 30], [110, 110, 110]]);
    recolorHair(data, new Float32Array([1, 1]), colorById("pink"), 1, { lo: 0.1, hi: 0.45 });
    expect(luma(data[0], data[1], data[2])).toBeLessThan(luma(data[4], data[5], data[6]));
    expect(data[0]).toBeGreaterThan(data[1]); // rosa: vermelho > verde
  });

  it("'Grisalho' (amarelou) não altera nada", () => {
    const data = img([[50, 50, 50]]);
    recolorHair(data, new Float32Array([1]), COLORS.find((c) => c.original)!, 1);
    expect([...data]).toEqual([50, 50, 50, 255]);
  });

  it("intensidade 0.5 fica no meio do caminho", () => {
    const a = img([[40, 40, 40]]), b = img([[40, 40, 40]]);
    recolorHair(a, new Float32Array([1]), colorById("plat"), 1, { lo: 0.1, hi: 0.4 });
    recolorHair(b, new Float32Array([1]), colorById("plat"), 0.5, { lo: 0.1, hi: 0.4 });
    expect(b[0]).toBeGreaterThan(40);
    expect(b[0]).toBeLessThan(a[0]);
  });

  it("hairStats acha percentis só dentro da máscara", () => {
    const px: [number, number, number][] = [];
    for (let i = 0; i < 200; i++) px.push([i % 2 ? 50 : 100, i % 2 ? 50 : 100, i % 2 ? 50 : 100]);
    px.push([255, 255, 255]);
    const m = new Float32Array(201).fill(1);
    m[200] = 0;
    const s = hairStats(img(px), m);
    expect(s.lo).toBeCloseTo(50 / 255, 1);
    expect(s.hi).toBeCloseTo(100 / 255, 1);
  });
});

describe("máscaras", () => {
  it("boxBlur mantém a soma aproximada e espalha", () => {
    const w = 9, h = 9, m = new Float32Array(w * h);
    m[4 * w + 4] = 1;
    const b = boxBlur(m, w, h, 1);
    expect(b[4 * w + 4]).toBeCloseTo(1 / 9, 5);
    expect(b[3 * w + 3]).toBeCloseTo(1 / 9, 5);
    expect(b.reduce((a, v) => a + v, 0)).toBeCloseTo(1, 5);
  });
  it("maskBox encontra a caixa", () => {
    const w = 10, h = 10, m = new Float32Array(w * h);
    m[2 * w + 3] = 1; m[6 * w + 7] = 1;
    expect(maskBox(m, w, h)).toMatchObject({ x: 3, y: 2, w: 5, h: 5, found: true });
    expect(maskBox(new Float32Array(4), 2, 2).found).toBe(false);
  });
});

describe("Coragômetro", () => {
  it("rosa + monocelha estoura 100; grisalho fica lá embaixo", () => {
    expect(courage(colorById("pink"), 1, 25)).toBe(100);
    expect(courage(colorById("gray"), 1, 0)).toBeLessThan(10);
    expect(phrase(4)).toContain("amarelou");
    expect(phrase(100)).toContain("lenda");
  });
  it("mais intensidade = mais coragem", () => {
    expect(courage(colorById("gold"), 1, 0)).toBeGreaterThan(courage(colorById("gold"), 0.3, 0));
  });
  it("toda sobrancelha tem bônus definido", () => {
    for (const b of BROWS) expect(typeof b.bonus).toBe("number");
  });
});

describe("ranking local", () => {
  const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  it("publica, vota uma vez só e ordena", async () => {
    const b = localBackend(mem());
    const base = { code: "X", avatar: "", brow: "", color: "c" };
    await b.upsert({ ...base, id: "a", name: "Ana", status: "platinou", courage: 90 });
    await b.upsert({ ...base, id: "b", name: "Beto", status: "amarelou", courage: 5 });
    await b.upsert({ ...base, id: "c", name: "Caio", status: "pending", courage: 0 });
    expect(await b.vote("X", "b", "a")).toBe("ok");
    expect(await b.vote("X", "b", "a")).toBe("dup");
    const list = await b.list("X");
    expect(rank(list, "courage").map((p) => p.id)).toEqual(["a", "b"]);
    expect(rank(list, "votes").map((p) => p.id)).toEqual(["b", "a"]);
    expect([...(await b.myVotes("X", "a"))]).toEqual(["b"]);
    // atualizar não duplica
    await b.upsert({ ...base, id: "a", name: "Ana", status: "platinou", courage: 95 });
    expect((await b.list("X")).filter((p) => p.id === "a")).toHaveLength(1);
  });
  it("guarda e lê o link do 360°", async () => {
    const b = localBackend(mem());
    const id = await b.createShare("X", { name: "Ana", color: "Rosa", frames: [] });
    expect((await b.getShare(id))?.name).toBe("Ana");
  });
});

describe("Gemini (Modo Caprichado)", () => {
  it("prompt pede só a mudança de cabelo e preserva o resto", () => {
    const p = buildPrompt(colorById("plat"), "fant");
    expect(p).toContain("platinum");
    expect(p).toContain("no eyebrows");
    expect(p).toContain("identity");
  });
  it("lê a imagem da resposta", () => {
    expect(parseImage({ candidates: [{ content: { parts: [{ text: "ok" }, { inlineData: { data: "QUJD", mimeType: "image/png" } }] } }] })).toEqual({ data: "QUJD", mime: "image/png" });
    expect(parseImage({})).toBeNull();
  });
  it("envia a chave no cabeçalho e devolve a imagem", async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { data: btoa("img"), mimeType: "image/png" } }] } }] }), { status: 200 }));
    const out = await geminiEdit(new Blob(["x"], { type: "image/jpeg" }), colorById("pink"), "orig", "KEY123", "modelo-x", fetchFn as any);
    expect(out.type).toBe("image/png");
    expect(await out.text()).toBe("img");
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("modelo-x:generateContent");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("KEY123");
    expect(url).not.toContain("KEY123");
  });
  it("classifica erros de cota e de chave", async () => {
    const quota = vi.fn(async () => new Response(JSON.stringify({ error: { message: "quota" } }), { status: 429 }));
    await expect(geminiEdit(new Blob(["x"]), colorById("pink"), "orig", "K".repeat(30), "m", quota as any)).rejects.toMatchObject({ kind: "quota" });
    const bad = vi.fn(async () => new Response(JSON.stringify({ error: { message: "API key not valid" } }), { status: 400 }));
    await expect(geminiEdit(new Blob(["x"]), colorById("pink"), "orig", "K".repeat(30), "m", bad as any)).rejects.toMatchObject({ kind: "key" });
    await expect(geminiEdit(new Blob(["x"]), colorById("pink"), "orig", "", "m")).rejects.toBeInstanceOf(GeminiError);
  });
});

describe("Modo Caprichado pela assinatura do Gemini", () => {
  it("monta o pedido com cor e sobrancelha escolhidas", async () => {
    const { state } = await import("../src/state");
    const { subscriptionPrompt } = await import("../src/screens/geminiApp");
    state.look.color = "pink";
    state.look.brow = "mono";
    const p = subscriptionPrompt();
    expect(p).toContain("bubblegum pink");
    expect(p).toContain("unibrow");
    expect(p).toContain("Return only the edited image");
  });
});
