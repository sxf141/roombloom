"use client";
// Dual-Engine Room Layout Studio:
// Mode 1: Interactive To-Scale 2D Floor Planner (L-shape, multi-door/window drag, undo/redo, trace underlay, auto-save, URL share)
// Mode 2: AI Photo Redesign Studio (Keep & Rearrange, Full Restyle, Declutter, Brush Mask Edit, version history, shortlist)
import { useEffect, useRef, useState } from "react";
import { detectFurniture } from "../../lib/detect";
import {
  ROOM_PRESETS,
  decodePlanFromHash,
  deleteSavedRoomPlan,
  findOpenSpot,
  listSavedRoomPlans,
  piecesFromFurnitureNames,
  upsertSavedRoomPlan,
  type FloorPiece,
  type RoomSpec,
  type SavedRoomEntry,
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
  const [activePlanId, setActivePlanId] = useState<string>("room_default");
  const [activePlanName, setActivePlanName] = useState<string>("Living Room Plan");
  const [savedPlans, setSavedPlans] = useState<SavedRoomEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [savedLocally, setSavedLocally] = useState(false);
  const [importNotice, setImportNotice] = useState("");
  const scanFileRef = useRef<HTMLInputElement>(null);

  // Restore shared URL (#plan=...), URL preset (?preset=...), or saved multi-room plans from localStorage!
  useEffect(() => {
    const existing = listSavedRoomPlans();
    const params = new URLSearchParams(window.location.search || "");
    const qMode = params.get("mode");
    if (qMode === "ai") setMode("ai");
    else if (qMode === "planner") setMode("planner");

    const hash = window.location.hash || "";
    const match = hash.match(/#plan=([A-Za-z0-9_-]+)/);
    if (match) {
      const decoded = decodePlanFromHash(match[1]);
      if (decoded) {
        const sharedId = `room_shared_${Date.now().toString(36)}`;
        setUnit(decoded.unit);
        setRoom(decoded.room);
        setPieces(decoded.pieces);
        setActivePlanId(sharedId);
        setActivePlanName("Shared Room Layout");
        setSavedPlans(existing);
        setImportNotice("Loaded shared room layout from link.");
        setHydrated(true);
        return;
      }
    }

    const qPreset = params.get("preset");
    if (qPreset) {
      const preset = ROOM_PRESETS.find((r) => r.id === qPreset);
      if (preset) {
        const nextRoom = structuredClone(preset.room);
        const nextPieces = preset.pieces();
        const newId = `room_${preset.id}_${Date.now().toString(36)}`;
        setRoom(nextRoom);
        setPieces(nextPieces);
        setActivePlanId(newId);
        setActivePlanName(`${preset.label} Plan`);
        setSavedPlans(existing);
        setImportNotice(`Loaded ${preset.label} preset — drag furniture or switch to 3D Preview.`);
        setHydrated(true);
        return;
      }
    }

    if (existing.length > 0) {
      const first = existing[0];
      setActivePlanId(first.id);
      setActivePlanName(first.name);
      setUnit(first.plan.unit);
      setRoom(first.plan.room);
      setPieces(first.plan.pieces);
      setSavedPlans(existing);
      setSavedLocally(true);
    }
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-save active room cleanly into the multi-plan localStorage workspace once hydrated
  useEffect(() => {
    if (!hydrated) return;
    const entry: SavedRoomEntry = {
      id: activePlanId,
      name: activePlanName.trim() || "Untitled Room",
      updatedAt: Date.now(),
      plan: { v: 2, unit, room, pieces },
    };
    setSavedPlans(upsertSavedRoomPlan(entry));
    setSavedLocally(true);
  }, [hydrated, activePlanId, activePlanName, unit, room, pieces]);

  const handleSelectPlan = (entry: SavedRoomEntry) => {
    setActivePlanId(entry.id);
    setActivePlanName(entry.name);
    setUnit(entry.plan.unit);
    setRoom(structuredClone(entry.plan.room));
    setPieces(entry.plan.pieces.map((p) => ({ ...p })));
    setImportNotice(`Switched to "${entry.name}".`);
  };

  const handleCreateNewPlan = (presetId: "living" | "bedroom" | "study" | "studio" = "living") => {
    const preset = ROOM_PRESETS.find((r) => r.id === presetId) ?? ROOM_PRESETS[0];
    const newId = `room_${Date.now().toString(36)}`;
    const count = savedPlans.length + 1;
    setActivePlanId(newId);
    setActivePlanName(`${preset.label} #${count}`);
    setRoom(structuredClone(preset.room));
    setPieces(preset.pieces());
    setImportNotice(`Created new plan "${preset.label} #${count}".`);
  };

  const handleDuplicatePlan = () => {
    const newId = `room_${Date.now().toString(36)}`;
    const copyName = `${activePlanName.replace(/\s*\(Copy\)$/i, "")} (Copy)`;
    setActivePlanId(newId);
    setActivePlanName(copyName);
    setRoom(structuredClone(room));
    setPieces(pieces.map((p) => ({ ...p })));
    setImportNotice(`Duplicated as "${copyName}".`);
  };

  const handleDeletePlan = (id: string) => {
    const remaining = deleteSavedRoomPlan(id);
    setSavedPlans(remaining);
    if (id === activePlanId) {
      if (remaining.length > 0) {
        const next = remaining[0];
        setActivePlanId(next.id);
        setActivePlanName(next.name);
        setUnit(next.plan.unit);
        setRoom(structuredClone(next.plan.room));
        setPieces(next.plan.pieces.map((p) => ({ ...p })));
      } else {
        setActivePlanId("room_default");
        setActivePlanName("Living Room Plan");
        setRoom(structuredClone(ROOM_PRESETS[0].room));
        setPieces(ROOM_PRESETS[0].pieces());
      }
    }
  };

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
            <strong>2D / 3D Floor Planner</strong>
            <small>To-scale 2D + 3D preview · L-shape rooms · Multi-room save · Free</small>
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
            <small>Before/After · Empty Room Staging · Try a Product · Brush Mask</small>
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
            savedPlans={savedPlans}
            activePlanId={activePlanId}
            activePlanName={activePlanName}
            onRenamePlan={setActivePlanName}
            onSelectPlan={handleSelectPlan}
            onCreateNewPlan={handleCreateNewPlan}
            onDuplicatePlan={handleDuplicatePlan}
            onDeletePlan={handleDeletePlan}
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
