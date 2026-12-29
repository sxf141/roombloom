"use client";
import { useEffect, useRef, useState } from "react";
import { detectFurniture } from "../../lib/detect";
import exampleRoom from "../../lib/example-room.json";
import { detectionsFromCoco, parseFurniture } from "../../lib/room-engine";

export type RedesignMode = "rearrange" | "restyle" | "stage" | "declutter" | "mask" | "product";

export interface ShortlistItem {
  item: string;
  size: string;
  estBudget: string;
  reason: string;
}

export interface AiCritique {
  keep: string;
  move: string;
  measure: string;
  buy: string;
  furniture?: string[];
  shortlist?: ShortlistItem[];
}

interface HistoryVersion {
  id: string;
  label: string;
  mode: RedesignMode;
  style: string;
  afterUrl: string;
  critique: AiCritique | null;
}

export interface AiPhotoStudioProps {
  onSendToFloorPlanner: (furnitureNames: string[], sourceNote: string) => void;
  onAddSinglePieceToPlanner?: (itemName: string) => void;
}

const STYLES = [
  { id: "keep", label: "Keep Current", swatch: ["#DDD6C8", "#5E7268", "#F7F5F0"] },
  { id: "warm-minimal", label: "Warm Minimal", swatch: ["#EFE7D8", "#A37B56", "#FAF6EE"] },
  { id: "scandi", label: "Scandinavian", swatch: ["#F4F2EC", "#6E8B82", "#D9CCB8"] },
  { id: "japandi", label: "Japandi", swatch: ["#E6DEC8", "#5E503F", "#B6A68E"] },
  { id: "modern-cozy", label: "Modern Cozy", swatch: ["#E9DDD0", "#B56A43", "#3D4B44"] },
  { id: "mid-century", label: "Mid-Century", swatch: ["#E8D5B7", "#2F5D50", "#C86D3B"] },
  { id: "coastal", label: "Coastal Light", swatch: ["#EEF4F6", "#6D94A1", "#D8C8AE"] },
  { id: "organic", label: "Organic Modern", swatch: ["#EAE4D7", "#6B7C5E", "#9C7B5B"] },
  { id: "industrial", label: "Soft Loft", swatch: ["#DCD9D2", "#474D52", "#9A623C"] },
  { id: "contemporary", label: "Contemporary", swatch: ["#F2F1ED", "#2B3A35", "#C4A874"] },
] as const;

const BUDGETS = [
  { id: "0", label: "$0 · Rearrange only" },
  { id: "500", label: "Under $500" },
  { id: "1500", label: "$500–$1,500" },
  { id: "open", label: "Flexible" },
] as const;

const FOLLOW_UP_CHIPS = [
  "Make lighting warmer & softer",
  "Use a smaller coffee table for wider walkway",
  "Remove extra floor clutter",
  "Add a tall plant in the bare corner",
];

function buildShopLinks(item: string, size: string) {
  const cleanQuery = `${item} ${size.replace(/·/g, " ").replace(/cm|dia|H \d+/gi, "").trim()}`.replace(/\s+/g, " ").trim();
  const q = encodeURIComponent(cleanQuery);
  const amazonTag = process.env.NEXT_PUBLIC_AMAZON_TAG || "";
  const amz = `https://www.amazon.com/s?k=${q}${amazonTag ? `&tag=${encodeURIComponent(amazonTag)}` : ""}`;
  const ikea = `https://www.ikea.com/us/en/search/?q=${encodeURIComponent(item)}`;
  const wayfair = `https://www.wayfair.com/keyword.php?keyword=${q}`;
  return [
    { label: "Amazon", href: amz },
    { label: "IKEA", href: ikea },
    { label: "Wayfair", href: wayfair },
  ];
}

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

async function dataUrlToFile(dataUrl: string, name: string): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], name, { type: blob.type || "image/png" });
}

/** Interactive Before/After split-screen slider. */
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
  const [split, setSplit] = useState(50);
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
        try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
      }}
    >
      <img src={afterUrl} alt="Redesigned room preview" className="ai-slider-img ai-slider-after" draggable={false} />
      <div className="ai-slider-before-wrap" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
        <img src={beforeUrl} alt="Original uploaded room photo" className="ai-slider-img" draggable={false} />
      </div>
      <div className="ai-slider-line" style={{ left: `${split}%` }}>
        <span className="ai-slider-knob" aria-hidden="true">⇄</span>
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

export default function AiPhotoStudio({ onSendToFloorPlanner, onAddSinglePieceToPlanner }: AiPhotoStudioProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const productFileRef = useRef<HTMLInputElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null);
  const photoImgRef = useRef<HTMLImageElement>(null);

  const [photo, setPhoto] = useState<{ file: File; url: string; sample: boolean } | null>(null);
  const [productPhoto, setProductPhoto] = useState<{ file: File; url: string } | null>(null);
  const [drag, setDrag] = useState(false);

  // Studio controls
  const [mode, setMode] = useState<RedesignMode>("rearrange");
  const [styleId, setStyleId] = useState<string>("warm-minimal");
  const [budget, setBudget] = useState<string>("500");
  const [keepSofa, setKeepSofa] = useState(true);
  const [rentalOnly, setRentalOnly] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [followUp, setFollowUp] = useState("");

  // Brush masking state (Targeted Inpainting)
  const [brushSize, setBrushSize] = useState(34);
  const [hasMask, setHasMask] = useState(false);
  const [painting, setPainting] = useState(false);
  const strokesRef = useRef<{ x: number; y: number; r: number }[][]>([]);
  const curStrokeRef = useRef<{ x: number; y: number; r: number }[]>([]);

  // Optional browser-side Gemini API key for immediate local testing
  const [byokKey, setByokKey] = useState("");

  // Output & Multi-turn Version History
  const [status, setStatus] = useState<"idle" | "working" | "done" | "needs-key" | "error">("idle");
  const [statusMsg, setStatusMsg] = useState("");
  const [history, setHistory] = useState<HistoryVersion[]>([]);
  const [activeVersionId, setActiveVersionId] = useState<string | null>(null);
  const [detectedNames, setDetectedNames] = useState<string[]>([]);

  const activeVersion = history.find((h) => h.id === activeVersionId) ?? history[history.length - 1] ?? null;
  const afterUrl = activeVersion?.afterUrl ?? null;
  const critique = activeVersion?.critique ?? null;

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);
  useEffect(() => () => { if (productPhoto) URL.revokeObjectURL(productPhoto.url); }, [productPhoto]);

  const handleProductFile = async (raw: File | undefined | null) => {
    if (!raw) return;
    try {
      const file = await normalizePhotoFile(raw);
      const url = URL.createObjectURL(file);
      setProductPhoto({ file, url });
    } catch {
      setStatus("error");
      setStatusMsg("Please choose a valid JPG, PNG, or WebP product photo.");
    }
  };

  const redrawMask = () => {
    const cv = maskCanvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const stroke of strokesRef.current) {
      if (!stroke.length) continue;
      ctx.strokeStyle = "rgba(217, 107, 59, 0.56)";
      ctx.fillStyle = "rgba(217, 107, 59, 0.56)";
      ctx.lineWidth = stroke[0].r * 2;
      if (stroke.length === 1) {
        ctx.beginPath();
        ctx.arc(stroke[0].x, stroke[0].y, stroke[0].r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(stroke[0].x, stroke[0].y);
        for (let i = 1; i < stroke.length; i++) ctx.lineTo(stroke[i].x, stroke[i].y);
        ctx.stroke();
      }
    }
    setHasMask(strokesRef.current.length > 0);
  };

  const clearMask = () => {
    strokesRef.current = [];
    curStrokeRef.current = [];
    redrawMask();
  };

  const undoMaskStroke = () => {
    strokesRef.current = strokesRef.current.slice(0, -1);
    redrawMask();
  };

  const syncMaskCanvasSize = () => {
    const cv = maskCanvasRef.current;
    const img = photoImgRef.current;
    if (!cv || !img) return;
    const w = img.clientWidth || 720;
    const h = img.clientHeight || 480;
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
      redrawMask();
    }
  };

  const maskPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / (rect.width || 1)) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / (rect.height || 1)) * e.currentTarget.height,
    };
  };

  const exportMaskBinaryPng = (): string | null => {
    const cv = maskCanvasRef.current;
    if (!cv || !strokesRef.current.length) return null;
    const out = document.createElement("canvas");
    out.width = cv.width;
    out.height = cv.height;
    const ctx = out.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#FFFFFF";
    ctx.fillStyle = "#FFFFFF";
    for (const stroke of strokesRef.current) {
      if (!stroke.length) continue;
      ctx.lineWidth = stroke[0].r * 2;
      if (stroke.length === 1) {
        ctx.beginPath();
        ctx.arc(stroke[0].x, stroke[0].y, stroke[0].r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(stroke[0].x, stroke[0].y);
        for (let i = 1; i < stroke.length; i++) ctx.lineTo(stroke[i].x, stroke[i].y);
        ctx.stroke();
      }
    }
    return out.toDataURL("image/png");
  };

  const handlePhotoFile = async (raw: File | undefined | null, sample = false) => {
    if (!raw) return;
    setHistory([]);
    setActiveVersionId(null);
    setStatus("idle");
    setStatusMsg("");
    setDetectedNames([]);
    clearMask();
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
    const sampleCritique: AiCritique = {
      keep: "Keep the brown leather sofa, wall-mounted TV, and floorstanding speakers in place so you avoid heavy lifting or drilling new holes.",
      move: "Swap the bulky center ottoman for a lighter round oak coffee table shifted closer to the sofa to open a straight 95+ cm route to the hallway door.",
      measure: "Check the gap from the sofa front to the new round table (aim for 40–45 cm) and confirm at least 85 cm clear walking space past the table.",
      buy: "Round oak coffee table (75–90 cm), slatted oak media console (150–180 cm), warm linen cushions, and an arc floor lamp.",
      furniture: ["Three-seat sofa", "Coffee table", "TV stand", "Potted plant", "Floor lamp", "Rug"],
      shortlist: [
        { item: "Round oak coffee table", size: "80–90 cm dia · H 42 cm", estBudget: "$140–$240", reason: "Replaces the bulky ottoman and opens +42 cm to the hallway" },
        { item: "Low slatted oak TV console", size: "W 160–180 × D 40 cm", estBudget: "$180–$320", reason: "Hides cables and balances the wall-mounted TV" },
        { item: "Warm brass arc floor lamp", size: "H 165–180 cm · Base 30 cm", estBudget: "$75–$130", reason: "Replaces harsh ceiling spotlight glare with warm seating light" },
        { item: "Olive tree + woven basket", size: "H 150–170 cm · Pot 35 cm", estBudget: "$65–$110", reason: "Softens the bare corner beside the hallway without blocking flow" },
      ],
    };
    const v1: HistoryVersion = {
      id: "sample_v1",
      label: "v1 · Warm Minimal",
      mode: "rearrange",
      style: "warm-minimal",
      afterUrl: "/images/showcase-living-after.jpg",
      critique: sampleCritique,
    };
    setDetectedNames(sampleCritique.furniture ?? []);
    setHistory([v1]);
    setActiveVersionId(v1.id);
    setStatus("done");
    setStatusMsg("Sample Before/After loaded — drag the slider to compare, inspect the shortlist, or upload your own photo.");
  };

  /** Direct browser-side Gemini API execution when user supplies a temporary test key. */
  const runWithDirectGeminiKey = async (
    baseFile: File,
    apiKey: string,
    extraPrompt: string,
    maskPngDataUrl: string | null,
    refProductFile: File | null,
  ) => {
    const { b64, mime } = await fileToBase64(baseFile);
    const prodEncoded = refProductFile ? await fileToBase64(refProductFile) : null;
    const styleLabel = STYLES.find((s) => s.id === styleId)?.label ?? "Warm Minimal";
    const modeRule =
      mode === "stage"
        ? `Virtually stage this empty or lightly furnished room in a realistic ${styleLabel} aesthetic. Keep every wall, window, floor plank, door frame, ceiling fixture, and camera angle strictly identical while adding proportionate furniture with clear walkways.`
        : mode === "product" && prodEncoded
          ? "Naturally place the furniture or decor item shown in the second reference product photo into this exact room photo, replacing any conflicting old piece in that spot. Match the room's exact lighting, perspective, scale, and shadows while keeping walls, flooring, and other furniture unchanged."
          : mode === "declutter"
            ? "Remove clutter, boxes, loose cables, messy papers, and unwanted small items from the room so it looks spotless and spacious while keeping major furniture and exact room architecture intact."
            : mode === "mask" && maskPngDataUrl
              ? "Edit ONLY the white highlighted region indicated by the accompanying mask image. Keep everything outside the masked region strictly identical to the original photo."
              : mode === "rearrange"
                ? "Rearrange existing furniture to open walking space and improve room flow while keeping walls, floor, windows, and doors strictly identical."
                : `Restyle this exact room into a cohesive ${styleLabel} aesthetic while keeping exact walls, windows, ceiling, and camera angle unchanged.`;

    const rules = [
      modeRule,
      keepSofa && mode !== "mask" && mode !== "stage" && mode !== "product"
        ? "Keep the main existing sofa / largest seating piece recognizable."
        : "",
      rentalOnly ? "Renter-friendly changes only: no drilling, no permanent renovations." : "",
      budget === "0" && mode !== "stage" && mode !== "product"
        ? "Zero-cost improvement using existing items."
        : `Target budget tier: ${BUDGETS.find((b) => b.id === budget)?.label}.`,
      extraPrompt.trim() ? `Specific user request: ${extraPrompt.trim()}` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const critiquePrompt = `You are a practical interior layout specialist reviewing this real room photo. ${rules}
Return ONLY valid JSON with keys:
- "furniture": array of 3-8 furniture names visible in this room
- "keep": 1-2 sentences on what to keep in place
- "move": 1-2 sentences on the highest-impact layout move
- "measure": 1-2 sentences on the exact tightest clearance to measure
- "buy": 1-2 sentences on optional additions
- "shortlist": array of 2-4 objects { "item": string, "size": string, "estBudget": string, "reason": string }`;

    const visionParts: Record<string, unknown>[] = [
      { text: critiquePrompt },
      { inline_data: { mime_type: mime, data: b64 } },
    ];
    if (prodEncoded) visionParts.push({ inline_data: { mime_type: prodEncoded.mime, data: prodEncoded.b64 } });

    const imgParts: Record<string, unknown>[] = [
      { text: `Edit this real room photograph realistically. ${rules} Maintain realistic lighting, shadows, perspective, and exact camera angle.` },
      { inline_data: { mime_type: mime, data: b64 } },
    ];
    if (prodEncoded) imgParts.push({ inline_data: { mime_type: prodEncoded.mime, data: prodEncoded.b64 } });
    if (maskPngDataUrl) {
      const maskB64 = maskPngDataUrl.split(",")[1];
      if (maskB64) imgParts.push({ inline_data: { mime_type: "image/png", data: maskB64 } });
    }

    const [visionRes, imgRes] = await Promise.all([
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: visionParts }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }),
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: imgParts }],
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
          shortlist: Array.isArray(obj.shortlist) ? obj.shortlist.slice(0, 4) : undefined,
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
    } else if (!parsedCritique) {
      const errData = await imgRes.json().catch(() => ({}));
      throw new Error(errData?.error?.message || `Gemini API returned ${imgRes.status}`);
    }

    return { imageUrl: generatedDataUrl, critique: parsedCritique };
  };

  const generateRedesign = async (refinePrompt?: string, refineFromCurrent = false) => {
    if (!photo) {
      fileRef.current?.click();
      return;
    }

    if (mode === "product" && !productPhoto) {
      productFileRef.current?.click();
      return;
    }

    const effectivePrompt = refinePrompt ?? prompt;
    const maskPng = mode === "mask" ? exportMaskBinaryPng() : null;
    const refProd = mode === "product" ? productPhoto?.file ?? null : null;
    const baseFile =
      refineFromCurrent && afterUrl && afterUrl.startsWith("data:image/")
        ? await dataUrlToFile(afterUrl, "refined-base.png")
        : photo.file;

    setStatus("working");
    setStatusMsg(
      mode === "stage"
        ? "Virtually staging your empty room with to-scale furniture…"
        : mode === "product"
          ? "Placing your chosen product naturally into the room…"
          : mode === "declutter"
            ? "Clearing clutter and opening up your room…"
            : mode === "mask"
              ? "Applying targeted brush edit to the highlighted area…"
              : refineFromCurrent
                ? "Refining your latest redesign with your follow-up request…"
                : "Analyzing your room and generating Before/After redesign…",
    );

    const recordResult = (imageUrl: string | null, newCritique: AiCritique | null) => {
      if (newCritique?.furniture?.length) setDetectedNames(newCritique.furniture);
      const nextNum = history.length + 1;
      const modeTag =
        mode === "stage"
          ? "Staged"
          : mode === "product"
            ? "Product Swap"
            : mode === "declutter"
              ? "Decluttered"
              : mode === "mask"
                ? "Masked Edit"
                : STYLES.find((s) => s.id === styleId)?.label ?? "Redesign";
      if (imageUrl || newCritique) {
        const entry: HistoryVersion = {
          id: `v_${Date.now()}`,
          label: `v${nextNum} · ${refineFromCurrent ? "Refined" : modeTag}`,
          mode,
          style: styleId,
          afterUrl: imageUrl || afterUrl || photo.url,
          critique: newCritique || critique,
        };
        setHistory((prev) => [...prev.slice(-7), entry]);
        setActiveVersionId(entry.id);
      }
    };

    if (byokKey.trim()) {
      try {
        const out = await runWithDirectGeminiKey(baseFile, byokKey.trim(), effectivePrompt, maskPng, refProd);
        recordResult(out.imageUrl, out.critique);
        setStatus("done");
        setStatusMsg(
          out.imageUrl
            ? "AI redesign ready! Drag the slider to compare or switch versions below."
            : "AI critique ready (image output was unavailable for this key/region).",
        );
        if (refineFromCurrent) setFollowUp("");
        return;
      } catch (e) {
        setStatus("error");
        setStatusMsg(e instanceof Error ? e.message : "Gemini request failed. Check your API key.");
        return;
      }
    }

    try {
      const fd = new FormData();
      fd.append("photo", baseFile);
      fd.append("consent", "true");
      fd.append("mode", mode);
      fd.append("style", styleId);
      fd.append("budget", budget);
      fd.append("keep_sofa", String(keepSofa));
      fd.append("rental", String(rentalOnly));
      fd.append("prompt", effectivePrompt);
      if (maskPng) fd.append("mask", await dataUrlToFile(maskPng, "mask.png"));
      if (refProd) fd.append("product_photo", refProd);

      const res = await fetch("/api/redesign", { method: "POST", body: fd, signal: AbortSignal.timeout(90000) });
      const data = await res.json().catch(() => ({}));

      if (res.ok && (data.image_url || data.keep)) {
        const parsedCrit: AiCritique | null = data.keep
          ? {
              keep: data.keep,
              move: data.move || "",
              measure: data.measure || "",
              buy: data.buy || "",
              furniture: Array.isArray(data.furniture) ? data.furniture : undefined,
              shortlist: Array.isArray(data.shortlist) ? data.shortlist : undefined,
            }
          : null;
        recordResult(data.image_url || null, parsedCrit);
        setStatus("done");
        setStatusMsg(data.image_url ? "AI redesign ready! Drag the slider to compare Before & After." : "AI room analysis ready.");
        if (refineFromCurrent) setFollowUp("");
        return;
      }

      if (res.status === 429) {
        setStatus("error");
        setStatusMsg("Free daily AI preview limit reached. Grab a $9 Room Pass (30 credits) or Pro plan to keep going.");
        return;
      }

      throw new Error(data?.error || `HTTP_${res.status}`);
    } catch {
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
        "Live AI generation activates as soon as LLM_API_KEY is added to Cloudflare (or paste a temporary Gemini API key in the box on the left to test live right now).",
      );
    }
  };

  const [shareCardStatus, setShareCardStatus] = useState("");

  const downloadRedesign = () => {
    if (!afterUrl) return;
    const a = document.createElement("a");
    a.href = afterUrl;
    a.download = "room-ai-redesign.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  /** Export a 1080×1350 (4:5) Before & After social share card with subtle roomrefit.app footer. */
  const exportBeforeAfterShareCard = async () => {
    if (!photo || !afterUrl) return;
    try {
      const loadImg = (src: string) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const im = new Image();
          im.crossOrigin = "anonymous";
          im.onload = () => resolve(im);
          im.onerror = () => reject(new Error("img_load"));
          im.src = src;
        });
      const [beforeImg, afterImg] = await Promise.all([loadImg(photo.url), loadImg(afterUrl)]);
      const W = 1080;
      const H = 1350;
      const pad = 42;
      const slotW = W - pad * 2;
      const slotH = 560;
      const cv = document.createElement("canvas");
      cv.width = W;
      cv.height = H;
      const ctx = cv.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = "#F7F6F0";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#14533C";
      ctx.fillRect(0, 0, W, 10);

      const drawCover = (im: HTMLImageElement, x: number, y: number, w: number, h: number, badge: string, badgeBg: string) => {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 20);
        ctx.clip();
        const scale = Math.max(w / (im.naturalWidth || 1), h / (im.naturalHeight || 1));
        const dw = (im.naturalWidth || 1) * scale;
        const dh = (im.naturalHeight || 1) * scale;
        ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
        ctx.restore();

        ctx.strokeStyle = "#D5D0C3";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 20);
        ctx.stroke();

        ctx.font = "700 22px system-ui, -apple-system, sans-serif";
        const bw = ctx.measureText(badge).width + 32;
        ctx.fillStyle = badgeBg;
        ctx.beginPath();
        ctx.roundRect(x + 20, y + 20, bw, 42, 999);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(badge, x + 36, y + 41);
      };

      const styleTag = activeVersion?.label.replace(/^v\d+\s*·\s*/, "") || "AI Redesign";
      drawCover(beforeImg, pad, 42, slotW, slotH, "BEFORE", "rgba(23, 35, 30, 0.84)");
      drawCover(afterImg, pad, 42 + slotH + 28, slotW, slotH, `AFTER · ${styleTag.toUpperCase()}`, "rgba(20, 83, 60, 0.92)");

      // Bottom brand attribution footer
      const fy = H - 84;
      ctx.fillStyle = "#14533C";
      ctx.font = "700 26px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("Room Layout · AI Redesign + 2D/3D Floor Planner", pad, fy);
      ctx.fillStyle = "#4A5B53";
      ctx.font = "600 22px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText("Made free at roomrefit.app", W - pad, fy);

      cv.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "room-before-after-roomrefit.png";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        setShareCardStatus("Share card saved!");
        setTimeout(() => setShareCardStatus(""), 2500);
      }, "image/png");
    } catch {
      setShareCardStatus("Could not build share card");
      setTimeout(() => setShareCardStatus(""), 2500);
    }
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

      <input
        ref={productFileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
        className="rb-file"
        aria-label="Upload furniture product photo to place in your room"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          void handleProductFile(f);
        }}
      />

      {/* Left Control Rail */}
      <aside className="ai-controls" aria-label="AI redesign controls">
        <div className="ai-ctrl-section">
          <span className="fp-tb-label">Mode (6 AI workflows)</span>
          <div className="ai-mode-grid">
            <button type="button" className="ai-mode-btn" aria-pressed={mode === "rearrange"} onClick={() => setMode("rearrange")}>
              <strong>Keep &amp; Rearrange</strong>
              <small>Better flow with your pieces</small>
            </button>
            <button type="button" className="ai-mode-btn" aria-pressed={mode === "restyle"} onClick={() => setMode("restyle")}>
              <strong>Full Restyle</strong>
              <small>New aesthetic + budget cap</small>
            </button>
            <button type="button" className="ai-mode-btn" aria-pressed={mode === "stage"} onClick={() => setMode("stage")}>
              <strong>Empty Staging</strong>
              <small>Furnish a bare rental or listing</small>
            </button>
            <button type="button" className="ai-mode-btn" aria-pressed={mode === "declutter"} onClick={() => setMode("declutter")}>
              <strong>Declutter Room</strong>
              <small>1-click clear boxes &amp; mess</small>
            </button>
            <button
              type="button"
              className="ai-mode-btn"
              aria-pressed={mode === "mask"}
              onClick={() => {
                setMode("mask");
                setTimeout(syncMaskCanvasSize, 40);
              }}
            >
              <strong>Brush Mask Edit</strong>
              <small>Paint 1 object or wall to swap</small>
            </button>
            <button type="button" className="ai-mode-btn" aria-pressed={mode === "product"} onClick={() => setMode("product")}>
              <strong>Try a Product</strong>
              <small>Drop a real item photo in room</small>
            </button>
          </div>
        </div>

        {/* Reference Product Uploader when in Try-a-Product mode */}
        {mode === "product" && (
          <div className="ai-product-box">
            <span className="fp-tb-label">Reference Furniture / Decor Photo</span>
            {productPhoto ? (
              <div className="ai-product-preview">
                <img src={productPhoto.url} alt="Selected furniture product to try in room" />
                <div className="ai-product-acts">
                  <button type="button" className="fp-ghost-btn" onClick={() => productFileRef.current?.click()}>
                    Replace item
                  </button>
                  <button type="button" className="fp-ghost-btn is-danger" onClick={() => setProductPhoto(null)}>
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="ai-product-pick" onClick={() => productFileRef.current?.click()}>
                <strong>+ Upload furniture or rug screenshot</strong>
                <span>Screenshot a sofa, table, lamp, or rug from IKEA/Amazon/Wayfair to preview it in your room.</span>
              </button>
            )}
          </div>
        )}

        {/* Brush Masking Controls when in Mask mode */}
        {mode === "mask" && (
          <div className="ai-mask-controls">
            <div className="ai-mask-row">
              <span>Brush size ({brushSize}px)</span>
              <input
                type="range"
                min={14}
                max={64}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
              />
            </div>
            <div className="ai-mask-btns">
              <button type="button" className="fp-ghost-btn" onClick={undoMaskStroke} disabled={!hasMask}>
                Undo stroke
              </button>
              <button type="button" className="fp-ghost-btn is-danger" onClick={clearMask} disabled={!hasMask}>
                Clear mask
              </button>
            </div>
            <p className="rb-small">Paint directly over the item or wall you want to swap on the photo, then describe the replacement below.</p>
          </div>
        )}

        {mode !== "declutter" && (
          <div className="ai-ctrl-section">
            <span className="fp-tb-label">Style Vibe (10 curated palettes)</span>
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
                    <i style={{ background: s.swatch[2] }} />
                  </span>
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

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
            {mode === "mask"
              ? "What should replace the painted area?"
              : mode === "product"
                ? "Where should this product go?"
                : mode === "stage"
                  ? "Room type & staging goal (optional)"
                  : "Custom instruction (optional)"}
          </label>
          <textarea
            id="ai-prompt"
            className="ai-textarea"
            rows={2}
            value={prompt}
            placeholder={
              mode === "mask"
                ? "e.g. Replace the bulky dark ottoman with a slim round light-oak coffee table"
                : mode === "product"
                  ? "e.g. Place this walnut coffee table in front of the sofa and remove the old ottoman"
                  : mode === "stage"
                    ? "e.g. Stage as a cozy living room with a 3-seat linen sofa, round oak table, and soft curtains"
                    : "e.g. Move the coffee table aside to clear the walkway and add warm floor lighting"
            }
            onChange={(e) => setPrompt(e.target.value)}
          />
        </div>

        <button
          type="button"
          className="ai-generate-btn"
          disabled={status === "working"}
          onClick={() => generateRedesign()}
        >
          {status === "working"
            ? "Generating AI Result…"
            : !photo
              ? "Upload Photo to Start"
              : mode === "stage"
                ? "Stage Empty Room →"
                : mode === "product"
                  ? productPhoto
                    ? "Preview Product in Room →"
                    : "Upload Product Photo →"
                  : mode === "declutter"
                    ? "Declutter My Room →"
                    : mode === "mask"
                      ? "Apply Masked Edit →"
                      : "Generate AI Redesign →"}
        </button>

        <details className="ai-byok">
          <summary>Test live right now with your own Gemini API key</summary>
          <p className="rb-small">
            Optional for local testing before adding Cloudflare secrets. Sent directly from your browser to Gemini — never saved.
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
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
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
              <span>Rearrange existing furniture, declutter, brush-edit a single item, or preview a full style makeover</span>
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
              <strong>
                {mode === "mask"
                  ? "Brush Mask Editor — Paint the item or wall to change"
                  : afterUrl
                    ? `Before & After Comparison (${activeVersion?.label ?? "Latest"})`
                    : "Uploaded Room Photo"}
              </strong>
              <div className="ai-stage-acts">
                <button type="button" className="fp-ghost-btn" onClick={() => fileRef.current?.click()}>
                  Change photo
                </button>
                {afterUrl && (
                  <>
                    <button type="button" className="fp-ghost-btn" onClick={exportBeforeAfterShareCard}>
                      {shareCardStatus || "Share Before/After Card"}
                    </button>
                    <button type="button" className="fp-ghost-btn" onClick={downloadRedesign}>
                      Download PNG
                    </button>
                  </>
                )}
              </div>
            </div>

            {mode === "mask" ? (
              <div className="ai-mask-stage">
                <img
                  ref={photoImgRef}
                  src={afterUrl || photo.url}
                  alt="Room photo ready for brush masking"
                  onLoad={syncMaskCanvasSize}
                  draggable={false}
                />
                <canvas
                  ref={maskCanvasRef}
                  className="ai-mask-canvas"
                  onPointerDown={(e) => {
                    syncMaskCanvasSize();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setPainting(true);
                    const pt = maskPointerPos(e);
                    curStrokeRef.current = [{ x: pt.x, y: pt.y, r: brushSize / 2 }];
                    strokesRef.current = [...strokesRef.current, curStrokeRef.current];
                    redrawMask();
                  }}
                  onPointerMove={(e) => {
                    if (!painting) return;
                    const pt = maskPointerPos(e);
                    curStrokeRef.current.push({ x: pt.x, y: pt.y, r: brushSize / 2 });
                    redrawMask();
                  }}
                  onPointerUp={(e) => {
                    setPainting(false);
                    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
                  }}
                />
                {!hasMask && <span className="ai-mask-tip">Drag brush over any furniture piece or wall</span>}
              </div>
            ) : afterUrl ? (
              <BeforeAfterSlider
                beforeUrl={photo.url}
                afterUrl={afterUrl}
                afterLabel={activeVersion?.label.replace(/^v\d+\s*·\s*/, "") || "Redesign"}
              />
            ) : (
              <div className="ai-single-photo">
                <img src={photo.url} alt="Uploaded room" />
                {status === "working" && (
                  <div className="ai-loading-overlay" role="status" aria-live="polite">
                    <div className="ai-spinner" aria-hidden="true" />
                    <strong>{statusMsg}</strong>
                    <span>Preserving your walls, doors, and perspective…</span>
                  </div>
                )}
              </div>
            )}

            {/* Multi-Turn Version History Strip */}
            {history.length > 0 && (
              <div className="ai-history-strip" aria-label="Generated versions">
                <span className="fp-tb-label">Versions ({history.length})</span>
                <div className="ai-history-thumbs">
                  {history.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      className="ai-hist-btn"
                      aria-pressed={activeVersion?.id === v.id}
                      onClick={() => {
                        setActiveVersionId(v.id);
                        if (mode === "mask") setMode("rearrange");
                      }}
                    >
                      <img src={v.afterUrl} alt={v.label} />
                      <span>{v.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Conversational Multi-Turn Refinement Bar */}
            {afterUrl && (
              <div className="ai-refine-box">
                <div className="ai-refine-chips">
                  {FOLLOW_UP_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      className="fp-cat-pill"
                      onClick={() => generateRedesign(chip, true)}
                    >
                      + {chip}
                    </button>
                  ))}
                </div>
                <form
                  className="ai-refine-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (followUp.trim()) void generateRedesign(followUp.trim(), true);
                  }}
                >
                  <input
                    type="text"
                    value={followUp}
                    placeholder="Refine this redesign: e.g. 'Make the rug lighter' or 'Swap lamp to black'"
                    onChange={(e) => setFollowUp(e.target.value)}
                  />
                  <button type="submit" className="fp-auto-btn" disabled={status === "working" || !followUp.trim()}>
                    Refine
                  </button>
                </form>
              </div>
            )}

            {statusMsg && status !== "working" && (
              <div className={`ai-status-banner is-${status}`} role="status">
                <span>{statusMsg}</span>
              </div>
            )}

            {/* Bridge straight into 2D To-Scale Floor Planner */}
            {(detectedNames.length > 0 || critique) && (
              <div className="ai-bridge-card">
                <div>
                  <strong>Verify whether this layout actually fits to scale</strong>
                  <p className="rb-small">
                    {detectedNames.length
                      ? `Spotted pieces: ${detectedNames.join(", ")}. Send them to the 2D Floor Planner to drag & verify exact walkways.`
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

            {/* Shoppable / Actionable Upgrade Shortlist */}
            {critique?.shortlist && critique.shortlist.length > 0 && (
              <div className="ai-shortlist">
                <div className="ai-shortlist-head">
                  <strong>Shoppable Upgrade Shortlist</strong>
                  <span>Target dimensions, budget estimates &amp; direct retail matches</span>
                </div>
                <div className="ai-shortlist-grid">
                  {critique.shortlist.map((s) => {
                    const shops = buildShopLinks(s.item, s.size);
                    return (
                      <div key={s.item} className="ai-short-card">
                        <div className="ai-short-top">
                          <strong>{s.item}</strong>
                          <span className="ai-short-price">{s.estBudget}</span>
                        </div>
                        <span className="ai-short-size">{s.size}</span>
                        <p>{s.reason}</p>
                        <div className="ai-short-actions">
                          {onAddSinglePieceToPlanner && (
                            <button
                              type="button"
                              className="fp-import-btn"
                              onClick={() => onAddSinglePieceToPlanner(s.item)}
                            >
                              + Test size in 2D
                            </button>
                          )}
                          <div className="ai-shop-links" aria-label={`Shop ${s.item}`}>
                            {shops.map((shop) => (
                              <a
                                key={shop.label}
                                href={shop.href}
                                target="_blank"
                                rel="noopener noreferrer sponsored"
                                className="ai-shop-link"
                              >
                                {shop.label} ↗
                              </a>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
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
