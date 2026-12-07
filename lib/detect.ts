export type CocoRaw = { boxes: number[][]; labels: string[]; scores: number[] };

/** Keep inference off the UI thread so manual review is available throughout. */
export function detectFurniture(file: File, onStage: (stage: 'infer') => void, signal: AbortSignal): Promise<CocoRaw> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker('/runtime/furniture-worker.mjs', { type: 'module' });
    const stop = () => {
      worker.terminate();
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
    };
    const fail = (error: Error) => { stop(); reject(error); };
    const abort = () => fail(new Error('Detection cancelled'));
    const timer = setTimeout(() => fail(new Error('Detection timed out')), 45000);
    signal.addEventListener('abort', abort, { once: true });
    worker.onerror = e => fail(new Error(e.message || 'Detector unavailable'));
    worker.onmessage = ({ data }) => {
      if (data.stage === 'infer') onStage('infer');
      else if (data.result) { stop(); resolve(data.result); }
      else fail(new Error(data.error || 'Detector failed'));
    };
    worker.postMessage(file);
  });
}
