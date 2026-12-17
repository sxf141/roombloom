"use client";
import { useEffect, useRef, useState } from "react";
import { detectFurniture } from "../../lib/detect";
import exampleRoom from "../../lib/example-room.json";
import { detectionsFromCoco, parseFurniture } from "../../lib/room-engine";

export type RedesignMode = "rearrange" | "restyle";

export interface AiCritique {
  keep: string;
  move: string;
  measure: string;
  buy: string;
  furniture?: string[];
}

export interface AiPhotoStudioProps {
  onSendToFloorPlanner: (furnitureNames: string[], sourceNote: string) => void;
}

const STYLES = [
  { id: "keep", label: "Keep Current", swatch: ["#D6CFC2", "#6E7F75"] },
  { id: "warm-minimal", label: "Warm Minimal", swatch: ["#EFE7D8", "#A37B56"] },
  { id: "scandi", label: "Scandinavian", swatch: ["#F4F2EC", "#6E8B82"] },
  { id: "japandi", label: "Japandi", swatch: ["#E6DEC8", "#5E503F"] },
  { id: "modern-cozy", label: "Modern Cozy", swatch: ["#E9DDD0", "#B56A43"] },
  { id: "mid-century", label: "Mid-Century", swatch: ["#E8D5B7", "#2F5D50"] },
] as const;

const BUDGETS = [
  { id: "0", label: "$0 · Rearrange only" },
  { id: "500", label: "Under $500" },
  { id: "1500", label: "$500–$1,500" },
  { id: "open", label: "Flexible" },
] as const;

function isHeicLike(file: File): boolean {
  return /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}

async function normalizePhotoFile(file: File): Promise<File> {
  if (["image/jpeg", "image/png", "image/webp"].includes(file.type)) return file;
  const isImage = file.type.startsWith("image/") || /\.(jpe?g|png|webp|avif|gif|bmp|heic|heif)$/i.test(file.name);
  if (!isImage) throw new Error("NOT_IMAGE");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(isHeicLike(file) ? "HEIC_UNSUPPORTED" : "DECODE_FAILED"));
      el.src = url;
    });
    const maxEdge = 1400;
    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("DECODE_FAILED");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) throw new Error("DECODE_FAILED");
    return new File([blob], "room-photo.jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function fileToBase64(file: File): Promise<{ b64: string; mime: string }> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return { b64: btoa(binary), mime: file.type || "image/jpeg" };
}

/** Interactive Before/After split-screen slider (mouse, touch, and keyboard accessible). */
function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  afterLabel = "AI Redesign",
}: {
  beforeUrl: string;
  afterUrl: string;
  afterLabel?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(52);
  const [dragging, setDragging] = useState(false);

  const updateFromClientX = (clientX: number) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect || !rect.width) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.max(4, Math.min(96, Math.round(pct))));
  };

  return (
    <div
      ref={wrapRef}
      className="ai-slider"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (dragging) updateFromClientX(e.clientX);
      }}
      onPointerUp={(e) => {
        setDragging(false);
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }}
    >
      <img src={afterUrl} alt="Redesigned room preview" className="ai-slider-img ai-slider-after" draggable={false} />
      <div className="ai-slider-before-wrap" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
        <img src={beforeUrl} alt="Original uploaded room photo" className="ai-slider-img" draggable={false} />
      </div>
      <div className="ai-slider-line" style={{ left: `${split}%` }}>
        <span className="ai-slider-knob" aria-hidden="true">
          ⇄
        </span>
      </div>
      <span className="ai-tag ai-tag-left">Original</span>
      <span className="ai-tag ai-tag-right">{afterLabel}</span>
      <input
        type="range"
        className="ai-slider-range"
        min={4}
        max={96}
        value={split}
        aria-label="Compare original and redesigned room"
        onChange={(e) => setSplit(Number(e.target.value))}
      />
    </div>
  );
}

export default function AiPhotoStudio({ onSendToFloorPlanner }: AiPhotoStudioProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<{ file: File; url: string; sample: boolean } | null>(null);
  const [drag, setDrag] = useState(false);

  // Studio controls
  const [mode, setMode] = useState<RedesignMode>("rearrange");
  const [styleId, setStyleId] = useState<string>("warm-minimal");
  const [budget, setBudget] = useState<string>("500");
  const [keepSofa, setKeepSofa] = useState(true);
  const [rentalOnly, setRentalOnly] = useState(true);
  const [prompt, setPrompt] = useState("");

  // Optional browser-side Gemini API key for immediate local testing without Cloudflare deployment
  const [byokKey, setByokKey] = useState("");

  // Output states
  const [status, setStatus] = useState<"idle" | "working" | "done" | "needs-key" | "error">("idle");
  const [statusMsg, setStatusMsg] = useState("");
  const [afterUrl, setAfterUrl] = useState<string | null>(null);
  const [critique, setCritique] = useState<AiCritique | null>(null);
  const [detectedNames, setDetectedNames] = useState<string[]>([]);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const handlePhotoFile = async (raw: File | undefined | null, sample = false) => {
    if (!raw) return;
    setAfterUrl(null);
    setCritique(null);
    setStatus("idle");
    setStatusMsg("");
    setDetectedNames([]);
    try {
      const file = await normalizePhotoFile(raw);
      const url = URL.createObjectURL(file);
      setPhoto({ file, url, sample });
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      setStatus("error");
      setStatusMsg(
        code === "HEIC_UNSUPPORTED"
          ? "This browser can’t open HEIC directly. Please upload JPG, PNG, or WebP."
          : "Please choose a valid JPG, PNG, or WebP room photo.",
      );
    }
  };

  const loadSamplePhoto = async () => {
    try {
      const res = await fetch(exampleRoom.src);
      const blob = await res.blob();
      await handlePhotoFile(new File([blob], "sample-living-room.png", { type: "image/png" }), true);
    } catch {
      setStatus("error");
      setStatusMsg("Could not load sample room photo. Please upload your own.");
    }
  };

  const loadSampleBeforeAfter = async () => {
    await loadSamplePhoto();
    setAfterUrl("/images/showcase-living-after.jpg");
    setDetectedNames(["Three-seat sofa", "Coffee table", "TV stand", "Potted plant", "Floor lamp", "Rug"]);
    setCritique({
      keep: "Keep the brown leather sofa, wall-mounted TV, and floorstanding speakers in place so you avoid heavy lifting or new wall holes.",
      move: "Swap the bulky center ottoman for a lighter round oak coffee table shifted closer to the sofa to open a straight 95+ cm route to the hallway door.",
      measure: "Check the gap from the sofa front to the new round table (aim for 40–45 cm) and confirm at least 85 cm clear walking space past the table toward the open door.",
      buy: "Round oak coffee table (75–90 cm diameter), low slatted oak media console (150–180 cm wide), warm linen cushions, and an arc floor lamp — all renter-safe.",
    });
    setStatus("done");
    setStatusMsg("Sample Before/After result loaded — drag the slider to compare, or upload your own room photo.");
  };

  /** Direct client-side Gemini test when user enters their own API key in the optional drawer. */
  const runWithDirectGeminiKey = async (file: File, apiKey: string) => {
    const { b64, mime } = await fileToBase64(file);
    const styleLabel = STYLES.find((s) => s.id === styleId)?.label ?? "Warm Minimal";
    const rules = [
      mode === "rearrange"
        ? "Rearrange the existing furniture to open up walking space and improve room flow while keeping the room architecture, walls, floor, windows, and doors strictly identical."
        : `Restyle this exact room into a cohesive ${styleLabel} aesthetic while preserving the exact walls, windows, ceiling, and room geometry.`,
      keepSofa ? "Keep the main existing sofa / largest seating piece recognizable." : "",
      rentalOnly ? "Renter-friendly changes only: no drilling, no structural renovations, no permanent built-ins." : "",
      budget === "0" ? "Zero-cost layout improvement using only existing items." : `Target soft-furnishing budget: ${BUDGETS.find((b) => b.id === budget)?.label}.`,
      prompt.trim() ? `Specific user request: ${prompt.trim()}` : "",
    ]
      .filter(Boolean)
      .join(" ");

    // 1) Parallel: Gemini Vision critique + Gemini Image Generation redesign
    const critiquePrompt = `You are a practical interior layout specialist reviewing this real room photo. ${rules}
Return ONLY valid JSON with keys:
- "furniture": array of 3-8 furniture names visible in this room (e.g. ["Three-seat sofa", "Coffee table", "TV stand"])
- "keep": 1-2 sentences on what to keep in place and why, referencing this exact photo
- "move": 1-2 sentences on the highest-impact move to test in this specific room
- "measure": 1-2 sentences on the exact tightest clearance to measure in this photo
- "buy": 1-2 sentences on one optional addition with target cm/in dimensions (or "No new purchases needed.")`;

    const [visionRes, imgRes] = await Promise.all([
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: critiquePrompt }, { inline_data: { mime_type: mime, data: b64 } }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }),
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Edit this real room photograph realistically. ${rules} Maintain realistic lighting, shadows, perspective, and exact camera angle. Photorealistic interior photography.`,
                },
                { inline_data: { mime_type: mime, data: b64 } },
              ],
            },
          ],
          generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
        }),
      }),
    ]);

    let parsedCritique: AiCritique | null = null;
    if (visionRes.ok) {
      const vData = await visionRes.json().catch(() => ({}));
      const rawText = vData?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
      const match = rawText.match(/\{[\s\S]*\}/);
      if (match) {
        const obj = JSON.parse(match[0]);
        parsedCritique = {
          keep: String(obj.keep || ""),
          move: String(obj.move || ""),
          measure: String(obj.measure || ""),
          buy: String(obj.buy || ""),
          furniture: Array.isArray(obj.furniture) ? obj.furniture.map(String) : undefined,
        };
      }
    }

    let generatedDataUrl: string | null = null;
    if (imgRes.ok) {
      const iData = await imgRes.json().catch(() => ({}));
      const parts = iData?.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        const inline = part.inlineData || part.inline_data;
        if (inline?.data) {
          generatedDataUrl = `data:${inline.mimeType || inline.mime_type || "image/png"};base64,${inline.data}`;
          break;
        }
      }
    } else {
      const errData = await imgRes.json().catch(() => ({}));
      if (!parsedCritique) {
        throw new Error(errData?.error?.message || `Gemini API returned ${imgRes.status}`);
      }
    }

    return { imageUrl: generatedDataUrl, critique: parsedCritique };
  };

  const generateRedesign = async () => {
    if (!photo) {
      fileRef.current?.click();
      return;
    }

    setStatus("working");
    setStatusMsg(byokKey.trim() ? "Generating AI redesign & room critique via Gemini…" : "Analyzing your room and generating redesign…");

    // Path 1: User supplied a temporary Gemini API key for immediate direct testing
    if (byokKey.trim()) {
      try {
        const out = await runWithDirectGeminiKey(photo.file, byokKey.trim());
        if (out.imageUrl) setAfterUrl(out.imageUrl);
        if (out.critique) {
          setCritique(out.critique);
          if (out.critique.furniture?.length) setDetectedNames(out.critique.furniture);
        }
        setStatus("done");
        setStatusMsg(
          out.imageUrl
            ? "AI redesign ready! Drag the slider to compare Before & After."
            : "AI room critique ready (image model did not return an image for this key/region).",
        );
        return;
      } catch (e) {
        setStatus("error");
        setStatusMsg(e instanceof Error ? e.message : "Gemini request failed. Check your API key and network.");
        return;
      }
    }

    // Path 2: Production Cloudflare Worker endpoint `/api/redesign`
    try {
      const fd = new FormData();
      fd.append("photo", photo.file);
      fd.append("consent", "true");
      fd.append("mode", mode);
      fd.append("style", styleId);
      fd.append("budget", budget);
      fd.append("keep_sofa", String(keepSofa));
      fd.append("rental", String(rentalOnly));
      fd.append("prompt", prompt);

      const res = await fetch("/api/redesign", { method: "POST", body: fd, signal: AbortSignal.timeout(90000) });
      const data = await res.json().catch(() => ({}));

      if (res.ok && (data.image_url || data.keep)) {
        if (data.image_url) setAfterUrl(data.image_url);
        if (data.keep) {
          setCritique({
            keep: data.keep,
            move: data.move || "",
            measure: data.measure || "",
            buy: data.buy || "",
            furniture: Array.isArray(data.furniture) ? data.furniture : undefined,
          });
          if (Array.isArray(data.furniture) && data.furniture.length) setDetectedNames(data.furniture);
        }
        setStatus("done");
        setStatusMsg(data.image_url ? "AI redesign ready! Drag the slider to compare Before & After." : "AI room analysis ready.");
        return;
      }

      // If running on static preview or server LLM_API_KEY not yet configured,
      // fall back gracefully to real on-device furniture scan + clear setup instructions!
      if (res.status === 404 || res.status === 503 || data?.error === "api_key_missing") {
        setStatusMsg("Cloud AI key not connected yet — running on-device furniture detection so you can test in 2D Planner…");
        const controller = new AbortController();
        try {
          const raw = await detectFurniture(photo.file, () => {}, controller.signal);
          const found = detectionsFromCoco(raw, 0.38);
          const names = [...new Set(found.map((d) => d.name))];
          setDetectedNames(names.length ? names : photo.sample ? parseFurniture(exampleRoom.furniture.join("\n")) : []);
        } catch {
          if (photo.sample) setDetectedNames(parseFurniture(exampleRoom.furniture.join("\n")));
        }
        setStatus("needs-key");
        setStatusMsg(
          "Cloud AI image generation needs LLM_API_KEY configured on Cloudflare (or paste a Gemini API key in the Test Key box below to run live AI Before/After right now).",
        );
        return;
      }

      if (res.status === 429) {
        setStatus("error");
        setStatusMsg("Free daily AI preview limit reached. Try the unlimited 2D Floor Planner or upgrade to Pro.");
        return;
      }

      throw new Error(data?.error || `Server responded ${res.status}`);
    } catch (e) {
      // Local static server without Worker backend: also run on-device scan + show clean test key option
      try {
        const controller = new AbortController();
        const raw = await detectFurniture(photo.file, () => {}, controller.signal);
        const found = detectionsFromCoco(raw, 0.38);
        const names = [...new Set(found.map((d) => d.name))];
        setDetectedNames(names.length ? names : photo.sample ? parseFurniture(exampleRoom.furniture.join("\n")) : []);
      } catch {
        if (photo.sample) setDetectedNames(parseFurniture(exampleRoom.furniture.join("\n")));
      }
      setStatus("needs-key");
      setStatusMsg(
        "Live AI redesign requires /api/redesign with LLM_API_KEY (or paste a Gemini API key below to test real AI Before/After directly in your browser).",
      );
      console.warn("AI redesign fallback:", e);
    }
  };

  const downloadRedesign = () => {
    if (!afterUrl) return;
    const a = document.createElement("a");
    a.href = afterUrl;
    a.download = "room-ai-redesign.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="ai-root">
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
        className="rb-file"
        aria-label="Upload room photo for AI redesign"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          void handlePhotoFile(f);
        }}
      />

      {/* Left Control Rail */}
      <aside className="ai-controls" aria-label="AI redesign controls">
        <div className="ai-ctrl-section">
          <span className="fp-tb-label">Mode</span>
          <div className="ai-mode-grid">
            <button type="button" className="ai-mode-btn" aria-pressed={mode === "rearrange"} onClick={() => setMode("rearrange")}>
              <strong>Keep &amp; Rearrange</strong>
              <small>Improve layout using what you own</small>
            </button>
            <button type="button" className="ai-mode-btn" aria-pressed={mode === "restyle"} onClick={() => setMode("restyle")}>
              <strong>Full Restyle</strong>
              <small>Test a new look with budget limits</small>
            </button>
          </div>
        </div>

        <div className="ai-ctrl-section">
          <span className="fp-tb-label">Style Vibe</span>
          <div className="ai-style-grid">
            {STYLES.map((s) => (
              <button
                key={s.id}
                type="button"
                className="ai-style-card"
                aria-pressed={styleId === s.id}
                onClick={() => setStyleId(s.id)}
              >
                <span className="ai-swatch" aria-hidden="true">
                  <i style={{ background: s.swatch[0] }} />
                  <i style={{ background: s.swatch[1] }} />
                </span>
                <span>{s.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="ai-ctrl-section">
          <span className="fp-tb-label">Constraints &amp; Budget</span>
          <div className="ai-toggle-row">
            <button type="button" className="fp-pill" aria-pressed={keepSofa} onClick={() => setKeepSofa((v) => !v)}>
              Keep my sofa
            </button>
            <button type="button" className="fp-pill" aria-pressed={rentalOnly} onClick={() => setRentalOnly((v) => !v)}>
              Renter-friendly
            </button>
          </div>
          <div className="ai-budget-row">
            {BUDGETS.map((b) => (
              <button key={b.id} type="button" className="fp-cat-pill" aria-pressed={budget === b.id} onClick={() => setBudget(b.id)}>
                {b.label}
              </button>
            ))}
          </div>
        </div>

        <div className="ai-ctrl-section">
          <label className="fp-tb-label" htmlFor="ai-prompt">
            Custom instruction (optional)
          </label>
          <textarea
            id="ai-prompt"
            className="ai-textarea"
            rows={2}
            value={prompt}
            placeholder="e.g. Move the coffee table aside to clear the walkway and add warm floor lighting"
            onChange={(e) => setPrompt(e.target.value)}
          />
        </div>

        <button
          type="button"
          className="ai-generate-btn"
          disabled={status === "working"}
          onClick={generateRedesign}
        >
          {status === "working" ? "Generating AI Redesign…" : photo ? "Generate AI Redesign & Critique" : "Upload Photo to Start"}
        </button>

        <details className="ai-byok">
          <summary>Test live right now with your own Gemini API key</summary>
          <p className="rb-small">
            Optional for local testing before configuring Cloudflare secrets. Sent directly from your browser to Google Gemini — never stored.
          </p>
          <input
            type="password"
            className="ai-byok-input"
            placeholder="AIza..."
            value={byokKey}
            onChange={(e) => setByokKey(e.target.value)}
          />
        </details>
      </aside>

      {/* Right Visual Stage */}
      <div className="ai-stage">
        {!photo ? (
          <div className="ai-empty-stage">
            <button
              type="button"
              className={"ai-dropzone" + (drag ? " is-drag" : "")}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                void handlePhotoFile(e.dataTransfer.files?.[0]);
              }}
            >
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M12 4v11m0-11 4 4m-4-4-4 4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" strokeLinecap="round" />
              </svg>
              <strong>Drop your room photo here</strong>
              <span>Get a Before / After AI redesign + real spatial critique of your exact space</span>
              <span className="ai-drop-cta">Choose photo</span>
            </button>

            <div className="ai-sample-bar">
              <span>Want to preview first?</span>
              <button type="button" className="fp-ghost-btn" onClick={loadSampleBeforeAfter}>
                Preview sample Before/After
              </button>
              <button type="button" className="fp-ghost-btn" onClick={loadSamplePhoto}>
                Load raw sample photo
              </button>
            </div>
          </div>
        ) : (
          <div className="ai-visual-wrap">
            <div className="ai-stage-head">
              <strong>{afterUrl ? "Before & After Comparison" : "Uploaded Room Photo"}</strong>
              <div className="ai-stage-acts">
                <button type="button" className="fp-ghost-btn" onClick={() => fileRef.current?.click()}>
                  Change photo
                </button>
                {afterUrl && (
                  <button type="button" className="fp-ghost-btn" onClick={downloadRedesign}>
                    Download PNG
                  </button>
                )}
              </div>
            </div>

            {afterUrl ? (
              <BeforeAfterSlider beforeUrl={photo.url} afterUrl={afterUrl} afterLabel={mode === "rearrange" ? "Rearranged" : STYLES.find((s) => s.id === styleId)?.label} />
            ) : (
              <div className="ai-single-photo">
                <img src={photo.url} alt="Uploaded room" />
                {status === "working" && (
                  <div className="ai-loading-overlay" role="status" aria-live="polite">
                    <div className="ai-spinner" aria-hidden="true" />
                    <strong>{statusMsg}</strong>
                    <span>Preserving your room walls, doors, and windows…</span>
                  </div>
                )}
              </div>
            )}

            {statusMsg && status !== "working" && (
              <div className={`ai-status-banner is-${status}`} role="status">
                <span>{statusMsg}</span>
              </div>
            )}

            {/* Bridge straight into 2D To-Scale Floor Planner! */}
            {(detectedNames.length > 0 || critique) && (
              <div className="ai-bridge-card">
                <div>
                  <strong>Verify whether this layout actually fits to scale</strong>
                  <p className="rb-small">
                    {detectedNames.length
                      ? `Spotted pieces: ${detectedNames.join(", ")}. Send them straight to the 2D Floor Planner to drag & check exact walkways.`
                      : "Open the 2D Floor Planner to verify clearances and door swings with real dimensions."}
                  </p>
                </div>
                <button
                  type="button"
                  className="fp-auto-btn"
                  onClick={() =>
                    onSendToFloorPlanner(
                      detectedNames.length ? detectedNames : ["Three-seat sofa", "Coffee table", "TV stand", "Armchair"],
                      `Imported ${detectedNames.length || 4} pieces from your room photo`,
                    )
                  }
                >
                  Open in 2D Floor Planner →
                </button>
              </div>
            )}

            {/* Real Photo-Specific AI Critique */}
            {critique && (
              <div className="ai-critique-grid">
                <div className="ai-crit-card">
                  <span>Keep</span>
                  <p>{critique.keep}</p>
                </div>
                <div className="ai-crit-card">
                  <span>Move</span>
                  <p>{critique.move}</p>
                </div>
                <div className="ai-crit-card">
                  <span>Measure</span>
                  <p>{critique.measure}</p>
                </div>
                <div className="ai-crit-card">
                  <span>Add / Budget</span>
                  <p>{critique.buy}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
