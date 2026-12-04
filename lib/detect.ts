// detect-furniture: the visitor's room photo, read in the browser.
// YOLOS-tiny (COCO 80 classes, ONNX q8) and the ONNX runtime wasm are fetched by
// scripts/fetch-runtime.mjs at build time (every file checked against a pinned
// sha256) under dist/runtime, and served from the site's own origin.
import type { UiStrings } from "./ui-strings";

export type CocoRaw = { boxes: number[][]; labels: string[]; scores: number[] };
type Box = { xmin: number; ymin: number; xmax: number; ymax: number };
type Detector = (image: unknown, opts?: Record<string, unknown>) => Promise<Array<{ score: number; label: string; box: Box }>>;
type Img = { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer>; channels: number };

let loaded: Promise<Detector> | null = null;
type StageMsg = UiStrings["modelLoading"] | UiStrings["detecting"];

/** The browser's wasm engine, from the site's own origin (no CDN at run time). */
export async function loadDetector(): Promise<Detector> {
  if (!loaded) {
    loaded = (async () => {
      const T = await import("@huggingface/transformers");
      const env = (T as unknown as { env: Record<string, any> }).env;
      const onnx = env.backends?.onnx as { wasm?: Record<string, unknown> } | undefined;
      env.allowLocalModels = true;
      env.useBrowserCache = true;
      if (onnx?.wasm) onnx.wasm.wasmPaths = "/runtime/ort/";
      return (await T.pipeline("object-detection", "/runtime/yolos-tiny", { dtype: "q8" })) as unknown as Detector;
    })();
  }
  try {
    return await loaded;
  } catch (e) {
    loaded = null;
    throw e;
  }
}

export function resetDetectorCache(): void {
  loaded = null;
}

/** Decode a JPEG/PNG/WebP file into the raw RGB the model takes. */
export async function loadImage(file: Blob): Promise<Img> {
  const { RawImage } = await import("@huggingface/transformers");
  const url = URL.createObjectURL(file);
  try {
    return (await RawImage.fromURL(url)) as unknown as Img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Runs the detector once the engine is loaded. Output is in the photo's pixel coordinates. */
export async function detectImage(
  detector: Detector,
  image: Img,
): Promise<CocoRaw> {
  const out = (await detector(image, { threshold: 0.35 })) as unknown as Array<{ score: number; label: string; box: Box }>;
  const boxes: number[][] = [];
  const labels: string[] = [];
  const scores: number[] = [];
  for (const o of out) {
    boxes.push([o.box.xmin, o.box.ymin, o.box.xmax, o.box.ymax]);
    labels.push(o.label);
    scores.push(o.score);
  }
  return { boxes, labels, scores };
}

/** Load the model (first run only), read the photo and return COCO-shaped detections. */
export async function detectFurniture(
  file: File,
  onStage?: (message: StageMsg) => void,
  strings?: UiStrings,
): Promise<CocoRaw> {
  if (onStage && strings) onStage(strings.modelLoading);
  const detector = await loadDetector();
  if (onStage && strings) onStage(strings.detecting);
  const image = await loadImage(file);
  return detectImage(detector, image);
}
