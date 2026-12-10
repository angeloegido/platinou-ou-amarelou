// Estado do app + persistência no aparelho (IndexedDB). As fotos nunca saem do celular sem o usuário pedir.
import { get, set, del } from "idb-keyval";
import type { BrowId } from "./data";
import { analyzePhoto, type Photo } from "./ai/vision";

export interface Look {
  color: string;
  intensity: number; // 0.2 .. 1
  brow: BrowId;
  mode: "fast" | "ai";
}
export interface Settings {
  geminiKey: string;
  geminiModel: string;
  code: string; // código do campeonato
}

export const DEFAULT_MODEL = "gemini-2.5-flash-image";

export const state = {
  name: "",
  deviceId: "",
  photos: Array<Photo | null>(9).fill(null),
  photoIds: Array<string>(9).fill(""),
  look: { color: "plat", intensity: 0.85, brow: "orig", mode: "fast" } as Look,
  settings: { geminiKey: "", geminiModel: DEFAULT_MODEL, code: "PRIMOS2026" } as Settings,
  /** resultados do Modo Caprichado: chave -> imagem */
  ai: new Map<string, HTMLCanvasElement>(),
};

export const filled = () => state.photos.filter(Boolean).length;
export const firstPhoto = () => state.photos.find(Boolean) ?? null;

const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function saveProfile() {
  set("profile", { name: state.name, look: state.look, settings: state.settings, deviceId: state.deviceId }).catch(() => {});
}

export async function setPhoto(slot: number, file: Blob): Promise<Photo> {
  const p = await analyzePhoto(slot, file);
  state.photos[slot] = p;
  state.photoIds[slot] = rid();
  await set("photo:" + slot, { id: state.photoIds[slot], blob: p.blob }).catch(() => {});
  return p;
}

export async function removePhoto(slot: number) {
  state.photos[slot] = null;
  state.photoIds[slot] = "";
  await del("photo:" + slot).catch(() => {});
}

/** carrega nome/ajustes rapidamente; as fotos são reanalisadas em seguida */
export async function loadProfile() {
  try {
    const p = await get("profile");
    if (p) {
      state.name = p.name ?? "";
      state.look = { ...state.look, ...p.look };
      state.settings = { ...state.settings, ...p.settings };
      state.deviceId = p.deviceId ?? "";
    }
  } catch { /* sem IndexedDB: segue sem salvar */ }
  if (!state.deviceId) {
    state.deviceId = rid();
    saveProfile();
  }
}

export async function loadSavedPhotos(onEach?: (n: number) => void) {
  for (let s = 0; s < 9; s++) {
    try {
      const rec = await get("photo:" + s);
      if (!rec) continue;
      state.photos[s] = await analyzePhoto(s, rec.blob);
      state.photoIds[s] = rec.id;
      onEach?.(s);
    } catch (e) {
      console.warn("falha ao recarregar foto", s, e);
    }
  }
}

export const aiKey = (slot: number, look: Look) => `${state.photoIds[slot]}:${look.color}:${look.brow}`;

export async function saveAi(key: string, blob: Blob) {
  await set("ai:" + key, blob).catch(() => {});
}
export async function loadAi(key: string): Promise<Blob | undefined> {
  try { return await get("ai:" + key); } catch { return undefined; }
}
