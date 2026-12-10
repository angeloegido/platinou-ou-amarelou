// Modo Caprichado: edição realista com o modelo de imagem do Gemini, com a chave do próprio usuário (BYOK).
// A chave fica só no aparelho. A chamada sai direto do navegador para o Google.
import type { BrowId, HairColor } from "../data";
import { BROWS } from "../data";

export function buildPrompt(color: HairColor, brow: BrowId): string {
  const parts: string[] = [];
  if (!color.original) parts.push(`Change ONLY the hair color to ${color.prompt}, like a professional salon result, keeping the hair cut, length, texture and strands natural.`);
  const b = BROWS.find((x) => x.id === brow);
  if (b && b.prompt) parts.push(`Also change the eyebrows: ${b.prompt}.`);
  if (!parts.length) parts.push("Return the same photo without changes.");
  parts.push("Keep the face, identity, expression, skin, clothes, pose, lighting, camera angle and background exactly the same. Photorealistic. Same framing and aspect ratio.");
  return parts.join(" ");
}

export class GeminiError extends Error {
  constructor(msg: string, public kind: "key" | "quota" | "blocked" | "network" | "other") {
    super(msg);
  }
}

async function toBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

export function parseImage(json: any): { data: string; mime: string } | null {
  for (const c of json?.candidates ?? [])
    for (const p of c?.content?.parts ?? []) {
      const d = p.inlineData ?? p.inline_data;
      if (d?.data) return { data: d.data, mime: d.mimeType ?? d.mime_type ?? "image/png" };
    }
  return null;
}

export async function geminiEdit(photo: Blob, color: HairColor, brow: BrowId, key: string, model: string, fetchFn: typeof fetch = fetch): Promise<Blob> {
  if (!key) throw new GeminiError("Falta a chave do Gemini", "key");
  const body = {
    contents: [{ parts: [{ inline_data: { mime_type: "image/jpeg", data: await toBase64(photo) } }, { text: buildPrompt(color, brow) }] }],
    generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
  };
  let r: Response;
  try {
    r = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
    });
  } catch {
    throw new GeminiError("Sem conexão com o Google", "network");
  }
  const json = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = json?.error?.message ?? `HTTP ${r.status}`;
    if (r.status === 429) throw new GeminiError(msg, "quota");
    if (r.status === 400 && /api key/i.test(msg)) throw new GeminiError(msg, "key");
    if (r.status === 401 || r.status === 403) throw new GeminiError(msg, "key");
    throw new GeminiError(msg, "other");
  }
  const img = parseImage(json);
  if (!img) throw new GeminiError("A IA não devolveu imagem (pode ter sido bloqueada)", "blocked");
  const bin = atob(img.data);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: img.mime });
}

export const errorText: Record<GeminiError["kind"], string> = {
  key: "🔑 Chave do Gemini inválida ou ausente. Confira em ⚙️ Ajustes.",
  quota: "🧴 A cota de água oxigenada de hoje acabou (limite grátis do Gemini). Tenta mais tarde ou usa a Prévia rápida!",
  blocked: "🙈 A IA se recusou a pintar essa foto. Tenta outra cor ou usa a Prévia rápida.",
  network: "📡 Sem internet para o Modo Caprichado. A Prévia rápida funciona offline!",
  other: "😵 Deu ruim no Modo Caprichado. Tenta de novo daqui a pouco.",
};
