import { env, pipeline, RawImage } from './ort/transformers.min.js';

// Everything, including the matching ONNX glue module, is served by this site.
env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = '/runtime/';
env.backends.onnx.wasm.wasmPaths = new URL('./ort/', import.meta.url).href;
env.backends.onnx.wasm.numThreads = 1;
self.onmessage = async ({ data: file }) => {
  try {
    const detector = await pipeline('object-detection', 'yolos-tiny', { device: 'wasm', dtype: 'q8' });
    self.postMessage({ stage: 'infer' });
    const rows = await detector(await RawImage.fromBlob(file), { threshold: 0.35 });
    self.postMessage({ result: {
      boxes: rows.map(({ box }) => [box.xmin, box.ymin, box.xmax, box.ymax]),
      labels: rows.map(r => r.label), scores: rows.map(r => r.score)
    } });
  } catch (error) { self.postMessage({ error: String(error) }); }
};
