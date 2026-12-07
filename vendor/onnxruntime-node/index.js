// Local stub for onnxruntime-node.
// The real onnxruntime-node package ships native .node binaries and a postinstall
// that downloads CUDA provider NuGet packages, which fails `npm ci` on the build
// runner. This site only uses @huggingface/transformers in the browser
// (onnxruntime-web wasm, fetched at build time by scripts/fetch-runtime.mjs),
// so the Node backend is never loaded; this stub keeps the dependency graph valid.
module.exports = {};
