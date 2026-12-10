// Copia o WASM do MediaPipe e baixa os modelos para public/ (roda antes do dev/build).
import { existsSync, mkdirSync, copyFileSync, readdirSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";
const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const wasmSrc = join(root, "node_modules/@mediapipe/tasks-vision/wasm");
const wasmDst = join(root, "public/wasm");
mkdirSync(wasmDst, { recursive: true });
for (const f of readdirSync(wasmSrc)) copyFileSync(join(wasmSrc, f), join(wasmDst, f));
const models = {
  "selfie_multiclass_256x256.tflite": "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite",
  "face_landmarker.task": "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task",
};
const mdir = join(root, "public/models");
mkdirSync(mdir, { recursive: true });
for (const [name, url] of Object.entries(models)) {
  const p = join(mdir, name);
  if (existsSync(p) && statSync(p).size > 100000) continue;
  console.log("Baixando", name, "...");
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Falha ao baixar ${name}: ${r.status}`);
  writeFileSync(p, Buffer.from(await r.arrayBuffer()));
}
console.log("Assets OK (wasm + modelos)");
