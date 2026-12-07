// Fetches the heavy files the home tool loads at run time, so they never sit
// in the source: the furniture detector's model (pinned Hugging Face revision,
// every file checked against a pinned sha256) and the ONNX runtime's wasm
// engine, copied from the npm package the lockfile pins. npm run build writes
// them under dist/runtime/ and the page loads them from this origin.
import { createHash } from "node:crypto";
import { mkdir, writeFile, copyFile, readFile } from "node:fs/promises";
import path from "node:path";

const REVISION = "4c9a10a995f309a4183e74e0f5e9963418e7462d";
const HF = `https://huggingface.co/Xenova/yolos-tiny/resolve/${REVISION}`;
const MODEL_FILES = {
  "config.json": "ce8640ba6bd97a7b36ccf2d0dba9a6ac233211e2dc0c5dc4c63d922e80338c08",
  "preprocessor_config.json": "b010730968cdbccf8767b61b0a8e903396d831fd97f3c44cc9f0c0437deb7b7f",
  "onnx/model_quantized.onnx": "82b5c1de8aaaffd763c67d67b09b742a1c53628acfee3077af3fa59233e86b6b",
};

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function fetchChecked(url, expected, label) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${label}: ${url} answered ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const actual = sha256(bytes);
  if (actual !== expected) throw new Error(`${label}: sha256 ${actual} does not match the pinned ${expected}`);
  return bytes;
}

export async function fetchRuntime(distDir = "dist") {
  const modelDir = path.join(distDir, "runtime", "yolos-tiny");
  const ortDir = path.join(distDir, "runtime", "ort");
  await mkdir(path.join(modelDir, "onnx"), { recursive: true });
  await mkdir(ortDir, { recursive: true });

  for (const [file, expected] of Object.entries(MODEL_FILES)) {
    const target = path.join(modelDir, file);
    let have = null;
    try {
      have = sha256(await readFile(target));
    } catch {
      have = null;
    }
    if (have !== expected) {
      console.log(`runtime: fetching ${file}`);
      await writeFile(target, await fetchChecked(`${HF}/${file}`, expected, file));
    }
  }

  // The ONNX runtime's wasm engine comes from the npm package the lockfile
  // pins; the package's own dist folder is the exact bytes the JS expects.
  const pkg = path.join(process.cwd(), "node_modules", "@huggingface", "transformers", "dist");
  for (const file of ["transformers.min.js", "ort-wasm-simd-threaded.jsep.mjs", "ort-wasm-simd-threaded.jsep.wasm"]) {
    const from = path.join(pkg, file);
    const to = path.join(ortDir, file);
    try {
      const [a, b] = await Promise.all([readFile(from), readFile(to)]);
      if (sha256(a) === sha256(b)) continue;
    } catch {
      /* not copied yet */
    }
    console.log(`runtime: copying ${file}`);
    await copyFile(from, to);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  fetchRuntime().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
