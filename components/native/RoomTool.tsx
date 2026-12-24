"use client";
// Dual-Engine Room Layout Studio:
// Mode 1: Interactive To-Scale 2D Floor Planner (L-shape, multi-door/window drag, undo/redo, trace underlay, auto-save, URL share)
// Mode 2: AI Photo Redesign Studio (Keep & Rearrange, Full Restyle, Declutter, Brush Mask Edit, version history, shortlist)
import { useEffect, useRef, useState } from "react";
import { detectFurniture } from "../../lib/detect";
import {
  ROOM_PRESETS,
  decodePlanFromHash,
  findOpenSpot,
  loadPlanFromLocal,
  piecesFromFurnitureNames,
  savePlanToLocal,
  type FloorPiece,
  type RoomSpec,
} from "../../lib/floor-plan-engine";
import { categoryOf, detectionsFromCoco, type MeasureUnit } from "../../lib/room-engine";
import type { UiStrings } from "../../lib/ui-strings";
import AiPhotoStudio from "./AiPhotoStudio";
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
  const [room, setRoom] = useState<RoomSpec>(() => structuredClone(ROOM_PRESETS[0].room));
  const [pieces, setPieces] = useState<FloorPiece[]>(() => ROOM_PRESETS[0].pieces());
  const [hydrated, setHydrated] = useState(false);
  const [savedLocally, setSavedLocally] = useState(false);
  const [importNotice, setImportNotice] = useState("");
  const scanFileRef = useRef<HTMLInputElement>(null);

  // Restore shared URL (#plan=...) first, otherwise restore auto-saved localStorage draft!
  useEffect(() => {
    const hash = window.location.hash || "";
    const match = hash.match(/#plan=([A-Za-z0-9_-]+)/);
    if (match) {
      const decoded = decodePlanFromHash(match[1]);
      if (decoded) {
        setUnit(decoded.unit);
        setRoom(decoded.room);
        setPieces(decoded.pieces);
        setImportNotice("Loaded shared room layout from link.");
        setHydrated(true);
        return;
      }
    }
    const saved = loadPlanFromLocal();
    if (saved) {
      setUnit(saved.unit);
      setRoom(saved.room);
      setPieces(saved.pieces);
      setSavedLocally(true);
    }
    setHydrated(true);
  }, []);

  // Auto-save room changes cleanly to localStorage once hydrated
  useEffect(() => {
    if (!hydrated) return;
    savePlanToLocal({ v: 2, unit, room, pieces });
    setSavedLocally(true);
  }, [hydrated, unit, room, pieces]);

  useEffect(() => {
    if (!externalImport) return;
    const preset = ROOM_PRESETS.find((r) => r.id === externalImport.presetId) ?? ROOM_PRESETS[0];
    const nextRoom = structuredClone(preset.room);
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

  const handleAddSingleShortlistItem = (itemName: string) => {
    const lower = itemName.toLowerCase();
    const cat = categoryOf(itemName);
    const tplId = lower.includes("coffee")
      ? "coffee-table"
      : lower.includes("console") || lower.includes("tv")
        ? "tv-stand"
        : lower.includes("lamp")
          ? "floor-lamp"
          : lower.includes("plant") || lower.includes("tree")
            ? "plant"
            : lower.includes("rug")
              ? "rug"
              : lower.includes("sectional")
                ? "sectional"
                : lower.includes("chair")
                  ? "armchair"
                  : lower.includes("desk")
                    ? "desk"
                    : cat === "storage"
                      ? "bookcase"
                      : "side-table";
    const placed = findOpenSpot(room, pieces, tplId);
    const namedPiece: FloorPiece = { ...placed, name: itemName };
    setPieces((prev) => (namedPiece.isFloorLayer ? [namedPiece, ...prev] : [...prev, namedPiece]));
    setImportNotice(`Added "${itemName}" to your 2D floor plan — drag it to verify exact clearances.`);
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
    <div className="st-shell" id="rb-tool" data-instrument>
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
            <small>L-shape rooms · Drag doors &amp; furniture · Auto-save &amp; Share · Free</small>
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
            <small>Before/After · Declutter · Brush Mask Edit · Multi-turn refine</small>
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
            savedLocally={savedLocally}
            onSwitchToAi={() => setMode("ai")}
            onImportFromPhoto={() => scanFileRef.current?.click()}
            importNotice={importNotice}
          />
        ) : (
          <AiPhotoStudio
            onSendToFloorPlanner={handleImportFromAi}
            onAddSinglePieceToPlanner={handleAddSingleShortlistItem}
          />
        )}
      </div>
    </div>
  );
}
