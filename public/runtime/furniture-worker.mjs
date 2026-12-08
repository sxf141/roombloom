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
    const image = await RawImage.fromBlob(file);
    const processor = detector.processor.image_processor;
    // Resolve YOLOS's short-edge target and long-edge cap explicitly. The
    // processor otherwise expands the longest side to the cap on every upload.
    const { shortest_edge, longest_edge } = processor.size;
    const scale = Math.min(shortest_edge / Math.min(image.width, image.height),
      longest_edge / Math.max(image.width, image.height));
    processor.size = {
      width: Math.max(16, Math.round(image.width * scale)),
      height: Math.max(16, Math.round(image.height * scale))
    };
    const rows = await detector(image, { threshold: 0.35 });
    self.postMessage({ result: {
      boxes: rows.map(({ box }) => [box.xmin, box.ymin, box.xmax, box.ymax]),
      labels: rows.map(r => r.label), scores: rows.map(r => r.score)
    } });
  } catch (error) { self.postMessage({ error: String(error) }); }
};
