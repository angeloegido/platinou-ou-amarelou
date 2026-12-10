// IA no próprio aparelho (MediaPipe, Apache 2.0): segmentação de cabelo/pessoa e pontos do rosto.
import { FilesetResolver, ImageSegmenter, FaceLandmarker } from "@mediapipe/tasks-vision";
import { maskBox } from "./pixels";

export interface Pt { x: number; y: number }
export interface Photo {
  slot: number;
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  /** confiança de cabelo, 0..1 por pixel */
  hair: Float32Array;
  /** confiança de pessoa (tudo que não é fundo), 0..1 */
  person: Float32Array;
  /** caixa da cabeça (cabelo + rosto) */
  head: { x: number; y: number; w: number; h: number };
  /** 478 pontos do rosto em pixels, ou null se não achou rosto (nuca, topo) */
  face: Pt[] | null;
  /** foto já tratada em JPEG, para guardar e para a IA */
  blob: Blob;
}

const MAX_SIDE = 960;
let segmenter: ImageSegmenter | null = null;
let landmarker: FaceLandmarker | null = null;
let loading: Promise<void> | null = null;

export function visionReady() {
  return !!segmenter;
}

export function initVision(onStatus?: (s: string) => void): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    onStatus?.("Carregando a IA de cabelo (só na primeira vez)…");
    const base = import.meta.env.BASE_URL;
    const fileset = await FilesetResolver.forVisionTasks(base + "wasm");
    const make = async (delegate: "GPU" | "CPU") => {
      const seg = await ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: base + "models/selfie_multiclass_256x256.tflite", delegate },
        runningMode: "IMAGE",
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      });
      const lm = await FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: base + "models/face_landmarker.task", delegate },
        runningMode: "IMAGE",
        numFaces: 1,
      });
      return [seg, lm] as const;
    };
    try {
      [segmenter, landmarker] = await make("GPU");
    } catch (e) {
      console.warn("GPU indisponível, usando CPU", e);
      [segmenter, landmarker] = await make("CPU");
    }
    onStatus?.("IA pronta ✨");
  })();
  loading.catch(() => (loading = null));
  return loading;
}

function resample(src: Float32Array, sw: number, sh: number, dw: number, dh: number): Float32Array {
  if (sw === dw && sh === dh) return src;
  const out = new Float32Array(dw * dh);
  for (let y = 0; y < dh; y++) {
    const fy = ((y + 0.5) * sh) / dh - 0.5;
    const y0 = Math.max(0, Math.floor(fy)), y1 = Math.min(sh - 1, y0 + 1), ty = Math.max(0, fy - y0);
    for (let x = 0; x < dw; x++) {
      const fx = ((x + 0.5) * sw) / dw - 0.5;
      const x0 = Math.max(0, Math.floor(fx)), x1 = Math.min(sw - 1, x0 + 1), tx = Math.max(0, fx - x0);
      const a = src[y0 * sw + x0], b = src[y0 * sw + x1], c = src[y1 * sw + x0], d = src[y1 * sw + x1];
      out[y * dw + x] = (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    }
  }
  return out;
}

/** carrega a imagem respeitando a rotação EXIF e reduz para no máximo MAX_SIDE */
export async function toCanvas(file: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const s = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

export async function analyzePhoto(slot: number, file: Blob): Promise<Photo> {
  await initVision();
  const canvas = await toCanvas(file);
  const w = canvas.width, h = canvas.height;
  let hair: Float32Array = new Float32Array(w * h), face: Float32Array = new Float32Array(w * h);
  const person = new Float32Array(w * h);
  segmenter!.segment(canvas, (res) => {
    const masks = res.confidenceMasks ?? [];
    // classes do selfie_multiclass: 0 fundo, 1 cabelo, 2 pele do corpo, 3 pele do rosto, 4 roupa, 5 outros
    const get = (i: number) => {
      const m = masks[i];
      return resample(m.getAsFloat32Array().slice(), m.width, m.height, w, h);
    };
    if (masks.length >= 4) {
      hair = get(1);
      const bg = get(0);
      for (let i = 0; i < bg.length; i++) person[i] = 1 - bg[i];
      face = get(3);
    }
  });
  const headMask = new Float32Array(w * h);
  for (let i = 0; i < headMask.length; i++) headMask[i] = Math.max(hair[i], face[i]);
  let head = maskBox(headMask, w, h, 0.5);
  if (!head.found) head = maskBox(person, w, h, 0.5);

  let pts: Pt[] | null = null;
  try {
    const r = landmarker!.detect(canvas);
    if (r.faceLandmarks?.[0]) pts = r.faceLandmarks[0].map((p) => ({ x: p.x * w, y: p.y * h }));
  } catch (e) {
    console.warn("face landmarker falhou", e);
  }
  const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), "image/jpeg", 0.9));
  return { slot, canvas, w, h, hair, person, head: { x: head.x, y: head.y, w: head.w, h: head.h }, face: pts, blob };
}
