"use client";
// 现场量尺台: one photo in, four lists out (keep/move, zero-cost, what to buy, what to measure).
import { track } from "../../lib/shipsite-events";
import { CHRISTMAS_GOALS, type ChristmasGoal } from "../../lib/christmas-layout";
import ArrangementComparison, {layoutTrials, activeChristmasGoal} from "./ArrangementComparison";
import LayoutExample from "./LayoutExample";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ExampleCredit } from "./ExampleCredit";
import exampleRoom from "../../lib/example-room.json";
import { detectFurniture } from "../../lib/detect";
import {
  adviceLists,
  exportText,
  measureNotes,
  parseFurniture,
  detectionsFromCoco,
  ROOM_NAMES,
  GOAL_NAMES,
  CONSTRAINT_NAMES,
} from "../../lib/room-engine";
import { formatMessage, uiStringsFor, type UiStrings } from "../../lib/ui-strings";

type Room = "living" | "bedroom" | "study" | "studio";
type Goal = "space" | "light" | "desk";
type Constraint = "none" | "rental" | "buynothing";
type Phase = "manual" | "idle" | "model" | "image" | "infer" | "done" | "none" | "error";
type ListState = "empty" | "processing" | "success";

type Detection = { name: string; score: number; box: number[]; count?: number };
type Det = Detection;


export function PhotoChecklist({ strings }: { strings: UiStrings }) {
  const t = strings;
  const fm = (s: string, v: Record<string, string | number>) => formatMessage(s, v);
  const fileRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const exportRef = useRef<HTMLTextAreaElement>(null);

  const [photo, setPhoto] = useState<{ file: File; url: string; sample: boolean } | null>(null);
  const [sampleInventory, setSampleInventory] = useState(false);
  const [drag, setDrag] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [phaseMsg, setPhaseMsg] = useState("");
  const [dets, setDets] = useState<Det[]>([]);
  const [furnitureText, setFurnitureText] = useState("");
  const [added, setAdded] = useState<string[]>([]);
  const [addText, setAddText] = useState("");
  const [room, setRoom] = useState<Room>("living");
  const [christmas,setChristmas] = useState<ChristmasGoal|null>('tree');
  const [trialIndex,setTrialIndex] = useState(0);
  function selectTrial(i:number) { setTrialIndex(i); setExportBox(null); setExportStatus(''); }
  const [goal, setGoal] = useState<Goal>("space");
  const [constraint, setConstraint] = useState<Constraint>("none");
  const [measures, setMeasures] = useState<Record<string, string>>({});
  const [exportBox, setExportBox] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState("");
  const cloudVersion = useRef(0);
  const [consentedPhoto, setConsentedPhoto] = useState<File | null>(null);
  const [cloud, setCloud] = useState<{ state: "idle" | "working" | "done" | "error" | "limit"; text: string }>({ state: "idle", text: "" });
  const [cloudPrompt, setCloudPrompt] = useState("");

  const displayNames = parseFurniture(furnitureText, true);
  const itemNames = parseFurniture(furnitureText);
  const working = phase === "model" || phase === "image" || phase === "infer";

  // every event the tool reports goes through the site's one event helper (lib/shipsite-events track):
  // it adds the path and task attempt context, reports the vendors, and posts to /api/_site/events
  // at the moment the event happens (the route answers 422 unknown_page to a body without a path,
  // which is where a direct post here lost every tool_job, task_error and export event).
  function event(name: string, props: Record<string, string | number | boolean>) {
    track(name, props);
  }

  const attempt = useRef<{ id: string; complete: boolean } | null>(null);
  const example = useRef(false);
  function startAttempt() {
    if (attempt.current) return;
    const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, "0")).join("");
    attempt.current = { id, complete: false };
    track("task_start", { attempt_id: id });
  }

  // one job at a time: reported as tool_job at the visitor's first action after the result or the failure
  const jobRef = useRef<{ start: number; lane: string; outcome: string; reason: string } | null>(null);
  function beginJob(lane: string) { jobRef.current = { start: Date.now(), lane, outcome: "done", reason: "" }; }
  function failJob(reason: string) { if (jobRef.current) { jobRef.current.outcome = "error"; jobRef.current.reason = reason; } }
  function flushJob(outcome: string) {
    const j = jobRef.current;
    if (!j) return;
    jobRef.current = null;
    const ms = Date.now() - j.start;
    event("tool_job", { outcome, reason: j.reason, ms, lane: j.lane, dur_s: Math.round(ms / 1000), fmt: "", kbps: 0 });
  }

  useEffect(() => {
    const leave = () => flushJob("leave");
    window.addEventListener("pagehide", leave);
    return () => { window.removeEventListener("pagehide", leave); leave(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the example photo: a real furnished living room shipped with the site, run through the same onFile path
  async function loadExample() {
    try {
      const res = await fetch(exampleRoom.src);
      if (!res.ok) throw new Error("example unavailable");
      const blob = await res.blob();
      await onFile(new File([blob], "example-rental-living-room.png", { type: "image/png" }), true);
    } catch { setPhase("error"); setPhaseMsg("The example photo could not be opened. Try again or choose your own photo."); }
  }

  function loadExampleAdvice() {
    startAttempt();
    example.current = true;
    editList(exampleRoom.furniture.join("\n"));
    setSampleInventory(true);
    setRoom("living");
    setGoal("space");
    setConstraint("none");
  }

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  // the photo with its boxes, drawn on the canvas beside the list
  function drawBoxes(ds: Det[]) {
    const img = new Image();
    const c = canvasRef.current;
    if (!c || !photo) return;
    let active = true;
    img.onload = () => {
      if (!active) return;
      if (img.naturalWidth && img.naturalHeight) startAttempt();
      const ratio = Math.min(1, 640 / img.width);
      c.width = Math.round(img.width * ratio);
      c.height = Math.round(img.height * ratio);
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const sx = c.width / img.width, sy = c.height / img.height;
      for (const d of ds) {
        const [x1, y1, x2, y2] = d.box;
        const X = x1 * sx, Y = y1 * sy, W = (x2 - x1) * sx, H = (y2 - y1) * sy;
        ctx.lineWidth = 3; ctx.strokeStyle = "#1F5A46"; ctx.strokeRect(X, Y, W, H);
        ctx.font = "600 14px sans-serif";
        const tw = ctx.measureText(d.name).width;
        ctx.fillStyle = "#1F5A46";
        ctx.fillRect(X, Math.max(0, Y - 22), tw + 12, 22);
        ctx.fillStyle = "#fff";
        ctx.fillText(d.name, X + 6, Math.max(16, Y - 6));
      }
    };
    img.src = photo.url;
    return () => { active = false; };
  }

  const request = useRef(0);
  const detection = useRef<AbortController | null>(null);
  useEffect(() => () => { ++request.current; detection.current?.abort(); }, []);
  const [confirmed, setConfirmed] = useState(false);
  function editList(value: string) {
    setTrialIndex(0);
    if (!parseFurniture(value).length) example.current = false;
    else startAttempt();
    request.current++; detection.current?.abort();
    setConfirmed(false); setExportBox(null); setExportStatus(""); setMeasures({});
    setFurnitureText(value); setPhase("manual"); setPhaseMsg("Using your manual furniture list.");
  }

  async function onFile(file: File | undefined | null, sample = false) {
    if (!file) return;
    example.current = sample;
    setSampleInventory(sample);
    const id = ++request.current;
    detection.current?.abort();
    setConfirmed(false); setFurnitureText(""); setAddText(""); setMeasures({});
    setDets([]); setAdded([]); setExportBox(null); setExportStatus("");
    setCloud({ state: "idle", text: "" });
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      cloudVersion.current++; setCloud({ state: "idle", text: "" }); setConsentedPhoto(null); setPhoto(null); setPhase("error"); setPhaseMsg(t.detectBadType);
      failJob("not_image");
      event("photo_rejected", { reason: "not_image" });
      return;
    }
    beginJob("browser");
    const url = URL.createObjectURL(file);
    cloudVersion.current++; setCloud({ state: "idle", text: "" }); setConsentedPhoto(null); setPhoto({ file, url, sample });
    setPhase("model"); setPhaseMsg(t.modelLoading);
    try {
      const controller = new AbortController();
      detection.current = controller;
      const raw = await detectFurniture(file, (m) => {
        if (id !== request.current) return;
        setPhase(m); setPhaseMsg(t.detecting);
      }, controller.signal);
      if (id !== request.current) return;
      const found = detectionsFromCoco(raw, 0.4);
      const byName = new Map<string, typeof found[number]>();
      for (const d of found) { const k = d.name; const o = byName.get(k); if (!o) byName.set(k, { ...d, count: 1 }); else (o as { count?: number }).count = ((o as { count?: number }).count ?? 1) + 1; }
      setDets([...byName.values()]);
      const names = [...new Set(found.map((d) => d.name))];
      setFurnitureText(names.join("\n"));
      setPhase("done");
      setPhaseMsg(names.length ? fm(t.detectFound, { n: names.length }) : t.detectNone);
      event("detect_done", { n: names.length });
    } catch (e) {
      if (id !== request.current) return;
      console.error("detect failed", e);
      setPhase("error"); setPhaseMsg(t.detectFail);
      failJob("detect_failed");
      event("detect_error", {});
      event("task_error", { reason: "detect_failed" });
    }
  }

  function add() {
    const fresh = parseFurniture(addText, true).filter((n) => !displayNames.includes(n));
    if (!fresh.length) return;
    setAdded([...added, ...fresh]);
    editList([...displayNames, ...fresh].join("\n"));
    setAddText("");
  }

  function pressGenerate() {
    if (!photo && !itemNames.length) { fileRef.current?.click(); return; }
    if (!itemNames.length) { document.getElementById("rb-furniture")?.focus(); return; }
    setConfirmed(true); setMeasures({}); setExportBox(null);
    requestAnimationFrame(() => document.getElementById("rb-arrangements")?.focus());
  }

  // the four lists follow the confirmed checklist live: edit a name, a goal or a constraint and they update
  const lists = useMemo(() => (confirmed && itemNames.length ? adviceLists(itemNames, room, goal, constraint) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [confirmed, furnitureText, room, goal, constraint]);
  useEffect(() => {
    const current = attempt.current;
    if (current && !current.complete && lists && (lists.keep.length || lists.move.length)) {
      current.complete = true;
      track("task_complete", { attempt_id: current.id });
    }
  }, [lists]);
  const numeric = Object.fromEntries(Object.entries(measures).filter(([, v]) => v !== "" && Number.isFinite(Number(v))).map(([k, v]) => [k, Number(v)]));
  const notes = lists ? measureNotes(lists.measure, numeric) : [];
  const activeChristmas = activeChristmasGoal(displayNames, christmas);
  const trials = lists ? layoutTrials(displayNames,lists,goal,constraint,christmas,room === "living") : null;
  const goalLabel = activeChristmas ? CHRISTMAS_GOALS[activeChristmas] : GOAL_NAMES[goal];
  const trial = trials?.mover ? trials.plans[trialIndex] : null;
  const trialText = trial && trials ? [sampleInventory ? 'Sample inventory' : 'Confirmed inventory', `${ROOM_NAMES[room]} · ${goalLabel}`, displayNames.join(', '),`Arrangement ${trialIndex ? 'B' : 'A'} · ${trial[0]}`,`Stays in place: ${trials.fixed.map(p=>p.name).join(', ') || 'No other pieces confirmed.'}`, `Move to test: ${trial[1]}`, `Measure: ${trial[2]}`, `Tradeoff: ${trial[3]}`].join('\n') : '';
  const exportValue = exportBox ?? (lists ? [trialText, exportText(itemNames, room, goal, constraint, numeric)].filter(Boolean).join('\n\n') : '');

  function copy() {
    if (!exportValue) return;
    const done = () => { setExportStatus(t.copied); flushJob("download"); event("export_copy", {}); };
    const legacy = () => {
      // browsers without the Clipboard API (plain http, older Safari): select the text and copy it the old way
      const el = exportRef.current;
      if (!el) { setExportStatus(t.copyFail); return; }
      el.focus(); el.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      el.setSelectionRange(0, 0);
      if (ok) done(); else setExportStatus(t.copyFail);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(exportValue).then(done, legacy);
    } else legacy();
  }

  async function saveImage() {
    if (!exportValue) return;
    const pad = 28, lineH = 26, width = 860;
    const cv = document.createElement("canvas");
    cv.width = width;
    const cx = cv.getContext("2d");
    if (!cx) return;
    cx.font = "16px sans-serif";
    const wrap = (s: string) => {
      const out: string[] = [];
      for (const para of s.split("\n")) {
        let line = "";
        for (const ch of para) {
          if (cx.measureText(line + ch).width > width - pad * 2 && line) { out.push(line); line = ch; } else line += ch;
        }
        out.push(line);
      }
      return out;
    };
    const lines = wrap(exportValue);
    cv.height = Math.max(120, lines.length * lineH + pad * 2);
    cx.fillStyle = "#fff"; cx.fillRect(0, 0, width, cv.height);
    cx.fillStyle = "#1F1D18"; cx.font = "16px sans-serif"; cx.textBaseline = "middle";
    lines.forEach((l, i) => cx.fillText(l, pad, pad + i * lineH + lineH / 2));
    cv.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "room-layout-checklist.png";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      setExportStatus(t.saved);
      flushJob("download");
      event("export_png", {});
      track("export", { format: "png", attempt_id: attempt.current?.id ?? "" });
    }, "image/png");
  }

  async function askCloud() {
    if (!photo || consentedPhoto !== photo.file || cloud.state === "working") return;
    const version = ++cloudVersion.current;
    flushJob("another");
    beginJob("cloud");
    setCloud({ state: "working", text: t.cloudWorking });
    event("cloud_read_start", {});
    try {
      const fd = new FormData();
      fd.append("photo", photo.file, "room-photo");
      fd.append("consent", "true");
      fd.append("prompt", cloudPrompt);
      fd.append("goal", goal);
      fd.append("constraint", constraint);
      const res = await fetch("/api/analyze", { method: "POST", body: fd, cache: "no-store", signal: AbortSignal.timeout(75000) });
      const data = await res.json().catch(() => ({}));
      if (version !== cloudVersion.current) return;
      if (res.status === 401) { setCloud({ state: "error", text: "Cloud review requires an active Pro account. You can still use the free on-device checklist." }); event("cloud_read_error", {}); return; }
      if (res.status === 429) { setCloud({ state: "limit", text: data?.error === "rate_limited" ? "Too many review attempts. Wait a minute before trying again." : t.cloudNoAllowance }); event("cloud_read_error", {}); return; }
      if (res.status === 503 && ["api_key_missing", "vision_not_connected"].includes(data?.error)) { setCloud({ state: "error", text: t.cloudNotConnected }); return; }
      if (!res.ok) throw new Error(data?.error || "analyze failed");
      const sections = { keep: "Keep", move: "Move", measure: "Measure", buy: "Consider buying" };
      const lines = Object.entries(sections).map(([field, label]) => {
        const value = data?.[field];
        if (typeof value !== "string" || !value.trim()) throw new Error("Incomplete room analysis");
        const body = value.trim().replace(new RegExp(`^${label}\\s*[：:]\\s*`), "");
        return `${label}: ${body}`;
      });
      setCloud({ state: "done", text: lines.join("\n") });
      event("cloud_read_done", {});
    } catch (e) {
      if (version !== cloudVersion.current) return;
      setCloud({ state: "error", text: t.cloudErr });
      failJob("cloud_read_failed");
      event("cloud_read_error", {});
      event("task_error", { reason: "cloud_read_failed" });
    }
  }

  useEffect(() => drawBoxes(dets), [photo, dets]);

  const detectState = working ? "processing" : dets.length ? "success" : phase === "error" ? "validation_error" : "empty";
  const resultState: ListState = working ? "processing" : lists ? "success" : "empty";
  const primaryLabel = itemNames.length ? t.generate : !photo ? t.needPhoto : t.needItems;

  return (
    <div className={"rb-tool" + (!photo ? " rb-awaiting-photo" : "")} id="rb-tool" data-instrument ref={rootRef}>
      <div className={photo ? "rb-tool-grid" : "ss-stack"}>
        <div className="rb-col rb-col-left ss-tool-part">
          <div className="rb-season-goal">
            <label className="rb-field"><span className="rb-label">{t.goalLabel}</span>
              <select value={christmas ?? goal} data-tool-input="goal" onChange={(e) => {const v=e.target.value; setChristmas(v in CHRISTMAS_GOALS ? v as ChristmasGoal : null); setGoal(v in CHRISTMAS_GOALS ? 'space' : v as Goal); selectTrial(0);}}>
                <optgroup label="Christmas planning">{Object.entries(CHRISTMAS_GOALS).map(([v,label])=><option key={v} value={v}>{label}</option>)}</optgroup><optgroup label="Everyday layouts">
                <option value="space">{GOAL_NAMES.space}</option><option value="light">{GOAL_NAMES.light}</option><option value="desk">{GOAL_NAMES.desk}</option></optgroup>
              </select></label>
          </div>
          <section data-capability="detect-furniture" data-operation="tool-spec" data-state={detectState} className="rb-spec" aria-label={t.detectTitle}>
            <input ref={fileRef} tabIndex={-1} id="rb-photo" type="file" accept="image/jpeg,image/png,image/webp" aria-label={t.uploadChoose} className="rb-file" data-tool-input="photo"
              onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; void onFile(file); }} />
            {photo ? (
              <div className="rb-photo-wrap">
                <canvas ref={canvasRef} className="rb-canvas" role="img" aria-label={t.detectTitle} />
              </div>
            ) : (
              <button type="button" onClick={() => fileRef.current?.click()} className={"rb-drop ss-drop" + (drag ? " is-drag" : "")}
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files?.[0]); }}>
                <svg className="rb-drop-icon" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 3v12m0-12 4 4m-4-4-4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
                <span>{t.uploadChoose}</span>
                <span className="rb-drop-btn">{t.uploadDropBtn}</span>
                <span className="rb-small">{t.uploadHint}</span>
              </button>
            )}
            <div className="rb-example">
              <button type="button" className="rb-btn rb-btn-secondary" data-shipsite-example="detect-furniture" onClick={loadExample}>{t.exampleLabel}</button>
            </div>
            {working ? (
              <div className="rb-progress" role="status" aria-live="polite">
                <div className="rb-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={phase === "model" ? 30 : phase === "image" ? 60 : 85}><span style={{ width: (phase === "model" ? 30 : phase === "image" ? 60 : 85) + "%" }} /></div>
                <p data-tool-output>{phaseMsg}</p>
              </div>
            ) : phaseMsg ? <p className={phase === "error" ? "rb-error" : "rb-status"} role="status" data-tool-output>{phaseMsg}</p> : null}
            {photo ? <span className="rb-links">{phase === "error" && <button type="button" className="rb-link" onClick={() => onFile(photo.file, photo.sample)}>{t.detectRetry}</button>}<button type="button" className="rb-link" onClick={() => fileRef.current?.click()}>{t.uploadReplace}</button></span> : null}

            {dets.length ? (
              <ul className="rb-detected" aria-label={t.furnitureLabel}>
                {dets.map((d, i) => {
                  const on = furnitureText.split("\n").map((x) => x.trim()).filter(Boolean).includes(d.name);
                  return (
                    <li key={i}>
                      <label>
                        <input type="checkbox" data-furniture-item checked={on} onChange={(e) => {
                          const lines = furnitureText.split("\n").map((x) => x.trim()).filter(Boolean);
                          const next = e.target.checked ? [...lines, d.name] : lines.filter((x) => x !== d.name);
                          if (photo?.sample) example.current = true;
                          editList(next.join("\n"));
                        }} />
                        <span>{d.name}{d.count && d.count > 1 ? ` ×${d.count}` : ""}</span>
                        <small>{fm(t.confidence, { p: Math.round(d.score * 100) })}</small>
                      </label>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>
        </div>

        {/* 2. The goal, the start, and the lists that answer it */}
        <section id="rb-advice" data-capability="keep-move-advice" data-operation="tool-spec" data-state={resultState} className="rb-spec rb-advice" aria-labelledby="rb-advice-h">
          <h2 id="rb-advice-h" className="rb-sr">{t.keepMoveTitle}</h2>
          <div className="rb-legal-grid"><p className="rb-status rb-advice-sum" role="status" data-tool-output>{lists ? fm(t.adviceReady, { room: ROOM_NAMES[room], goal: goalLabel }) : itemNames.length ? "Review your furniture, then confirm to create your plan." : !photo ? "Choose a room photo to start your checklist." : "Enter your furniture below or review the pieces found in your photo."}</p></div>
          <div className="rb-actions">
            <button type="button" className="rb-btn rb-btn-primary" data-tool-primary data-jtbd-action="generate" onClick={pressGenerate}
>{primaryLabel}</button>
          </div>
          <details className="rb-inventory-options" open={photo || itemNames.length ? true : undefined}><summary>More options</summary>
              <details className="rb-credit-details"><summary>Sample photo credit</summary><ExampleCredit /></details>
      {!photo && <details className="rb-example-details"><summary>Same room, clearer walkway</summary><LayoutExample /></details>}
          <div className="rb-example">
            <button type="button" className="rb-btn rb-btn-secondary" data-shipsite-example="keep-move-advice" onClick={loadExampleAdvice}>{t.exampleAdviceLabel}</button>
          </div>
          <div className="rb-selects">
            <label className="rb-field"><span className="rb-label">{t.roomLabel}</span>
              <select value={room} data-tool-input="rtroom" onChange={(e) => setRoom(e.target.value as Room)}>
                <option value="living">{ROOM_NAMES.living}</option><option value="bedroom">{ROOM_NAMES.bedroom}</option><option value="study">{ROOM_NAMES.study}</option><option value="studio">{ROOM_NAMES.studio}</option>
              </select></label>

            <label className="rb-field"><span className="rb-label">{t.constraintLabel}</span>
              <select value={constraint} data-tool-input="constraint" onChange={(e) => setConstraint(e.target.value as Constraint)}>
                <option value="none">{CONSTRAINT_NAMES.none}</option><option value="rental">{CONSTRAINT_NAMES.rental}</option><option value="buynothing">{CONSTRAINT_NAMES.buynothing}</option>
              </select></label>
          </div>
          <div className="rb-list-edit">
            <div className="rb-field">
              <label htmlFor="rb-furniture" className="rb-label">{t.furnitureLabel}</label>
              <textarea id="rb-furniture" className="rb-list-text" rows={5} value={furnitureText} data-tool-input="furniture" placeholder={t.furniturePlaceholder}
                onChange={(e) => editList(e.target.value)} />
            </div>
            {added.length ? (
              <ul className="rb-chips" aria-label={t.addedList}>
                {added.map((n) => (
                  <li key={n} data-furniture-item data-added="true" className="rb-chip">
                    {n}
                    <button type="button" className="rb-chip-x" aria-label={fm(t.removeAdded, { n })} onClick={() => { setAdded(added.filter((a) => a !== n)); editList(displayNames.filter((x) => x !== n).join("\n")); }}>×</button>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="rb-add">
              <label className="rb-field">
                <span className="rb-label">{t.addItemPlaceholder}</span>
                <input type="text" id="rtText" name="rtText" data-testid="rtText" aria-label={"rtText " + t.addItemPlaceholder} value={addText} data-tool-input="rttext" placeholder={t.addItemPlaceholder}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
                  onChange={(e) => setAddText(e.target.value)} />
              </label>
              <button type="button" className="rb-btn rb-btn-secondary" onClick={add}>{t.addBtn}</button>
            </div>
          </div>

          </details>
          {lists && trials && <ArrangementComparison christmas={activeChristmas} trials={trials} index={trialIndex} onSelect={selectTrial} names={displayNames} advice={lists} goal={goal} constraint={constraint} values={numeric} sample={sampleInventory} />}
          <div className="rb-folder" data-state={lists ? "success" : "empty"}>
              <div className="rb-two-lists rb-lists-km">
                <div data-tool-output className="rb-tile rb-tile-keep">
                  <h3 className="rb-tab">{lists ? fm(t.keepCount, { n: lists.keep.length }) : t.keepIdleLabel}</h3>
                  {lists ? <ul className="rb-items">{lists.keep.map((k) => <li key={k.name} data-kind="keep"><strong>{k.name}</strong>{k.reason}</li>)}</ul> : <p className="rb-status">{t.listIdleNote}</p>}
                </div>
                <div data-tool-output className="rb-tile rb-tile-move">
                  <h3 className="rb-tab">{lists ? fm(t.moveCount, { n: lists.move.length }) : t.moveIdleLabel}</h3>
                  {lists ? <ul className="rb-items">{lists.move.map((m) => <li key={m.name} data-kind="move"><strong>{m.name}</strong>{m.reason}</li>)}</ul> : <p className="rb-status">{t.listIdleNote}</p>}
                </div>
              </div>
          <section data-capability="measure-list" data-operation="tool-spec" data-state={resultState} className="rb-tile rb-tile-measure" role="region" aria-labelledby="rb-measure-h">
            <label className="rb-field rb-measure-room"><span className="rb-label">{t.roomLabel}</span>
              <select value={room} data-tool-input="room" onChange={(e) => setRoom(e.target.value as Room)}>
                <option value="living">{ROOM_NAMES.living}</option><option value="bedroom">{ROOM_NAMES.bedroom}</option><option value="study">{ROOM_NAMES.study}</option><option value="studio">{ROOM_NAMES.studio}</option>
              </select></label>
            {lists ? (<>
              <h3 id="rb-measure-h" className="rb-tab">{t.measureTitle}</h3>
              <div data-tool-output className="rb-measure">
                {lists.measure.slice(0, 3).map((r) => (
                  <div className="rb-measure-row" key={r.id}>
                    <span className={"rb-measure-what" + (r.priority === 1 ? " rb-first-measure" : "")}>{r.what}<span className="rb-small">{r.priority === 1 ? t.measurePriority + " · " : ""}{r.where}</span></span>
                    <label className="rb-measure-in">
                      <input type="text" inputMode="decimal" min={0} aria-label={fm(t.measureInput, { what: r.what })} placeholder="" value={measures[r.id] ?? ""}
                        onChange={(e) => { setMeasures({ ...measures, [r.id]: e.target.value }); setExportBox(null); flushJob("adjust"); event("measure_update", {}); }} />{t.cmUnit}
                    </label>
                  </div>
                ))}
              </div>
              {notes.length ? <ul className="rb-notes">{notes.slice(0,2).map((n) => <li key={n}>{n}</li>)}</ul> : null}
            </>) : null}
          </section>
        <section data-capability="zero-cost-and-buy" data-operation="tool-spec" data-state={resultState} className="rb-tile rb-tile-buy" role="region" aria-labelledby="rb-zero-h">
            {lists ? (<>
              <h3 id="rb-zero-h" className="rb-tab">{t.zeroTitle}</h3>
              <ul className="rb-items">{lists.zero.slice(0, 3).map((z) => <li key={z}><span>{z}</span></li>)}</ul>
              <div className="rb-two-lists">
                <div data-tool-output><h4 className="rb-mini">{t.buyTitle}</h4>
                  {lists.buy.length ? <ul className="rb-items rb-buy">{lists.buy.slice(0, 2).map((b) => <li key={b.what}><strong>{b.what}</strong>{b.reason}<span>{b.size}</span></li>)}</ul> : <p className="rb-small">{t.buyNone}</p>}
                </div>
              </div>
            </>) : null}
          </section>
        </div>
      </section>

        {(photo || lists || exportBox != null) && <div className="rb-col rb-col-right">
          <section data-capability="export-list" data-operation="tool-spec" data-state={lists ? "success" : "empty"} className="rb-spec rb-export" aria-labelledby="rb-export-h">
            <h2 id="rb-export-h" className="rb-sr">{t.exportTitle}</h2>
            <div className="rb-field">
              <label htmlFor="rb-export-text" className="rb-label">{t.exportLabel}</label>
              <textarea id="rb-export-text" ref={exportRef} rows={2} value={exportBox ?? exportValue} data-tool-input="checklist" placeholder={t.exportPlaceholder}
                onChange={() => { setExportBox(exportRef.current?.value ?? null); }} />
            </div>
            <div className="rb-export-btns">
              <button type="button" className="rb-btn rb-btn-secondary" onClick={copy} aria-disabled={!(exportBox ?? exportValue)}>{t.copyText}</button>
              <button type="button" className="rb-btn rb-btn-secondary" onClick={saveImage} aria-disabled={!(exportBox ?? exportValue)}>{t.saveImage}</button>
            </div>
            {exportStatus ? <p className="rb-status" data-tool-output role="status">{exportStatus}</p> : null}
          </section>
        </div>}

        {/* 3. Pro: a second read of the photo by the cloud model */}
        {photo && <details className="rb-cloud" data-capability="cloud-read" data-operation="tool-spec" data-state={cloud.state === "working" ? "processing" : cloud.state === "done" ? "success" : cloud.state === "error" ? "validation_error" : "empty"}>
          <summary>{t.cloudTitle}</summary>
          <p className="rb-small">{t.cloudNote}</p>
          <label className="rb-field"><span className="rb-label">{t.cloudPromptLabel}</span>
            <textarea rows={2} value={cloudPrompt} data-tool-input="prompt" placeholder={t.cloudPromptPlaceholder} onChange={(e) => setCloudPrompt(e.target.value)} />
          </label>
          <div className="rb-actions"><label><input type="checkbox" checked={!!photo && consentedPhoto === photo.file} disabled={!photo || cloud.state === "working"} onChange={e => setConsentedPhoto(e.target.checked ? photo?.file ?? null : null)} /> I agree to send this photo to OpenAI for room recognition.</label>
                <button type="button" className="rb-btn rb-btn-secondary" data-jtbd-action="analyze" onClick={askCloud} disabled={!photo || consentedPhoto !== photo.file || cloud.state === "working"}>{t.cloudBtn}</button></div>
          <p className={cloud.state === "done" ? "rb-cloud-answer" : "rb-error"} data-tool-output role="status">{cloud.text}</p>
            </details>}
      </div>
    </div>
  );
}

import {
  ROOM_PRESETS,
  piecesFromFurnitureNames,
  type FloorPiece,
  type RoomSpec,
} from "../../lib/floor-plan-engine";

import AiPhotoStudio from "./AiPhotoStudio";
import {  type MeasureUnit } from "../../lib/room-engine";
import FloorPlanner from "./FloorPlanner";

export type StudioMode = "planner" | "ai";

export interface ExternalRoomImport {
  seq: number;
  presetId?: "living" | "bedroom" | "study" | "studio";
  names: string[];
  note: string;
}

export default function RoomTool({
  strings: _strings,
  mode: controlledMode,
  onModeChange,
  externalImport,
}: {
  strings: UiStrings;
  mode?: StudioMode;
  onModeChange?: (next: StudioMode) => void;
  externalImport?: ExternalRoomImport | null;
}) {
  const [internalMode, setInternalMode] = useState<StudioMode>("planner");
  const mode = controlledMode ?? internalMode;
  const setMode = (next: StudioMode) => {
    setInternalMode(next);
    onModeChange?.(next);
  };

  const [unit, setUnit] = useState<MeasureUnit>("cm");
  const [room, setRoom] = useState<RoomSpec>(() => ({ ...ROOM_PRESETS[0].room }));
  const [pieces, setPieces] = useState<FloorPiece[]>(() => ROOM_PRESETS[0].pieces());
  const [importNotice, setImportNotice] = useState("");
  const scanFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!externalImport) return;
    const preset = ROOM_PRESETS.find((r) => r.id === externalImport.presetId) ?? ROOM_PRESETS[0];
    const nextRoom = { ...preset.room };
    setRoom(nextRoom);
    setPieces(piecesFromFurnitureNames(nextRoom, externalImport.names));
    setImportNotice(externalImport.note);
    setMode("planner");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalImport?.seq]);

  const handleImportFromAi = (names: string[], note: string) => {
    const generated = piecesFromFurnitureNames(room, names);
    setPieces(generated);
    setImportNotice(note);
    setMode("planner");
  };

  const handleQuickPhotoScan = async (file: File | undefined | null) => {
    if (!file) return;
    setImportNotice("Scanning your photo on-device to import furniture…");
    try {
      const controller = new AbortController();
      const raw = await detectFurniture(file, () => {}, controller.signal);
      const found = detectionsFromCoco(raw, 0.38);
      const names = [...new Set(found.map((d) => d.name))];
      if (!names.length) {
        setImportNotice("No major furniture spotted in that angle — add pieces directly from the catalog below.");
        return;
      }
      const generated = piecesFromFurnitureNames(room, names);
      setPieces(generated);
      setImportNotice(`Imported ${names.length} pieces from your photo (${names.join(", ")}). Drag or resize them to match your space.`);
    } catch {
      setImportNotice("Auto-scan couldn’t finish on this image — pick pieces from the catalog below.");
    }
  };

  return (
    <div className="st-shell" id="rb-studio" data-instrument>
      <input
        ref={scanFileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="rb-file"
        aria-label="Scan furniture from room photo"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          void handleQuickPhotoScan(f);
        }}
      />

      {/* Bold Dual-Engine Mode Switcher Header */}
      <div className="st-mode-bar" role="tablist" aria-label="Studio workspace mode">
        <button
          type="button"
          role="tab"
          id="studio-tab-planner"
          aria-selected={mode === "planner"}
          className="st-mode-tab"
          onClick={() => setMode("planner")}
        >
          <span className="st-mode-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M3 12h9v9M15 3v6h6" />
            </svg>
          </span>
          <span className="st-mode-copy">
            <strong>2D Floor Planner</strong>
            <small>Drag to-scale furniture · Live walkway &amp; door clearance · Free</small>
          </span>
        </button>

        <button
          type="button"
          role="tab"
          id="studio-tab-ai"
          aria-selected={mode === "ai"}
          className="st-mode-tab"
          onClick={() => setMode("ai")}
        >
          <span className="st-mode-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 3l2.2 5.3L20 10l-5.8 1.7L12 17l-2.2-5.3L4 10l5.8-1.7L12 3z" />
              <path d="M19 15l1 2.5L22.5 18.5 20 19.5 19 22l-1-2.5-2.5-1 2.5-1L19 15z" />
            </svg>
          </span>
          <span className="st-mode-copy">
            <strong>AI Photo Redesign</strong>
            <small>Before / After visual makeover · Keep your sofa &amp; walls</small>
          </span>
        </button>
      </div>

      {/* Engine Body */}
      <div className="st-body">
        {mode === "planner" ? (
          <FloorPlanner
            room={room}
            onRoomChange={setRoom}
            pieces={pieces}
            onPiecesChange={setPieces}
            unit={unit}
            onUnitChange={setUnit}
            onSwitchToAi={() => setMode("ai")}
            onImportFromPhoto={() => scanFileRef.current?.click()}
            importNotice={importNotice}
          />
        ) : (
          <AiPhotoStudio onSendToFloorPlanner={handleImportFromAi} />
        )}
      </div>
    </div>
  );
}
