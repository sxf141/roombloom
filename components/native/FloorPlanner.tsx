"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FURNITURE_TEMPLATES,
  ROOM_PRESETS,
  analyzeFloorPlan,
  clampPieceToRoom,
  doorClearanceRect,
  findOpenSpot,
  formatDim,
  formatRoomSpan,
  generateAutoLayouts,
  nextPieceId,
  pieceFootprint,
  type AutoLayoutOption,
  type FloorPiece,
  type FurnitureTemplate,
  type RoomSpec,
  type WallSide,
} from "../../lib/floor-plan-engine";
import { cmToIn, inToCm, type MeasureUnit } from "../../lib/room-engine";

export interface FloorPlannerProps {
  room: RoomSpec;
  onRoomChange: (next: RoomSpec) => void;
  pieces: FloorPiece[];
  onPiecesChange: (next: FloorPiece[]) => void;
  unit: MeasureUnit;
  onUnitChange: (next: MeasureUnit) => void;
  onSwitchToAi?: () => void;
  onImportFromPhoto?: () => void;
  importNotice?: string;
}

const WALLS: WallSide[] = ["top", "right", "bottom", "left"];
const GROUPS: ("All" | FurnitureTemplate["group"])[] = ["All", "Seating", "Tables", "Storage", "Bedroom & Decor"];

/** Render architectural top-down detail inside a piece's local (0,0,w,d) coordinate box. */
function PieceDetails({ piece }: { piece: FloorPiece }) {
  const { w, d, templateId, category } = piece;
  if (category === "rug") {
    return (
      <>
        <rect x={0} y={0} width={w} height={d} rx={6} fill={piece.fill} stroke={piece.stroke} strokeWidth={2} strokeDasharray="6 4" />
        <rect x={10} y={10} width={Math.max(4, w - 20)} height={Math.max(4, d - 20)} rx={3} fill="none" stroke={piece.stroke} strokeWidth={1.2} opacity={0.7} />
      </>
    );
  }
  if (category === "sofa") {
    const back = Math.min(22, d * 0.26);
    const arm = Math.min(18, w * 0.11);
    const seats = w >= 185 ? 3 : 2;
    const seatW = (w - arm * 2) / seats;
    return (
      <>
        <rect x={0} y={0} width={w} height={d} rx={10} fill={piece.fill} stroke={piece.stroke} strokeWidth={2.5} />
        {/* Backrest */}
        <rect x={4} y={4} width={w - 8} height={back} rx={6} fill={piece.stroke} opacity={0.35} />
        {/* Armrests */}
        <rect x={4} y={back} width={arm - 4} height={d - back - 4} rx={5} fill={piece.stroke} opacity={0.28} />
        <rect x={w - arm} y={back} width={arm - 4} height={d - back - 4} rx={5} fill={piece.stroke} opacity={0.28} />
        {/* Cushion seams */}
        {Array.from({ length: seats - 1 }).map((_, idx) => (
          <line
            key={idx}
            x1={arm + seatW * (idx + 1)}
            y1={back + 3}
            x2={arm + seatW * (idx + 1)}
            y2={d - 5}
            stroke="#FFFFFF"
            strokeOpacity={0.35}
            strokeWidth={1.6}
          />
        ))}
      </>
    );
  }
  if (category === "bed") {
    const head = 16;
    const pillowW = Math.min(54, (w - 26) / 2);
    const twoPillows = w >= 130;
    return (
      <>
        <rect x={0} y={0} width={w} height={d} rx={8} fill={piece.fill} stroke={piece.stroke} strokeWidth={2.5} />
        <rect x={2} y={2} width={w - 4} height={head} rx={5} fill={piece.stroke} opacity={0.55} />
        {twoPillows ? (
          <>
            <rect x={12} y={head + 8} width={pillowW} height={28} rx={7} fill="#FFFFFF" fillOpacity={0.82} />
            <rect x={w - 12 - pillowW} y={head + 8} width={pillowW} height={28} rx={7} fill="#FFFFFF" fillOpacity={0.82} />
          </>
        ) : (
          <rect x={(w - 58) / 2} y={head + 8} width={58} height={28} rx={7} fill="#FFFFFF" fillOpacity={0.82} />
        )}
        <rect x={6} y={head + 48} width={w - 12} height={Math.max(20, d - head - 54)} rx={5} fill="#FFFFFF" fillOpacity={0.18} />
        <line x1={6} y1={head + 56} x2={w - 6} y2={head + 56} stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={2} />
      </>
    );
  }
  if (category === "tv") {
    return (
      <>
        <rect x={0} y={0} width={w} height={d} rx={5} fill={piece.fill} stroke={piece.stroke} strokeWidth={2.2} />
        <rect x={w * 0.12} y={d * 0.22} width={w * 0.76} height={Math.max(6, d * 0.24)} rx={3} fill="#141B20" />
      </>
    );
  }
  if (templateId === "plant") {
    const r = Math.min(w, d) / 2;
    return (
      <>
        <circle cx={w / 2} cy={d / 2} r={r - 1} fill={piece.fill} stroke={piece.stroke} strokeWidth={2.2} />
        <circle cx={w / 2} cy={d / 2} r={r * 0.52} fill="#88C68A" opacity={0.7} />
        <circle cx={w / 2} cy={d / 2} r={r * 0.22} fill={piece.stroke} opacity={0.45} />
      </>
    );
  }
  if (templateId === "floor-lamp") {
    const r = Math.min(w, d) / 2;
    return (
      <>
        <circle cx={w / 2} cy={d / 2} r={r - 1} fill={piece.fill} stroke={piece.stroke} strokeWidth={2.2} />
        <circle cx={w / 2} cy={d / 2} r={r * 0.35} fill="#FFF8D6" />
      </>
    );
  }
  if (category === "chair") {
    return (
      <>
        <rect x={0} y={0} width={w} height={d} rx={12} fill={piece.fill} stroke={piece.stroke} strokeWidth={2.2} />
        <rect x={6} y={4} width={w - 12} height={Math.min(16, d * 0.28)} rx={6} fill={piece.stroke} opacity={0.35} />
      </>
    );
  }
  return (
    <>
      <rect x={0} y={0} width={w} height={d} rx={6} fill={piece.fill} stroke={piece.stroke} strokeWidth={2.2} />
      {templateId === "desk" && (
        <rect x={w * 0.3} y={8} width={w * 0.4} height={Math.max(8, d * 0.16)} rx={3} fill="#FFFFFF" fillOpacity={0.3} />
      )}
      {piece.isTall && (
        <line x1={6} y1={d - 7} x2={w - 6} y2={d - 7} stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={2} strokeDasharray="6 4" />
      )}
    </>
  );
}

/** Architectural door opening + quarter-circle swing arc on any of the 4 walls. */
function DoorGraphic({ room, blocked }: { room: RoomSpec; blocked: boolean }) {
  const { wall, offsetCm: o, widthCm: s } = room.door;
  const W = room.widthCm;
  const D = room.depthCm;
  const stroke = blocked ? "#C83E2B" : "#1F5A46";
  const fill = blocked ? "rgba(200, 62, 43, 0.14)" : "rgba(31, 90, 70, 0.08)";

  let leaf: [number, number, number, number];
  let arcD: string;
  let gapLine: [number, number, number, number];

  if (wall === "left") {
    gapLine = [0, o, 0, o + s];
    leaf = [0, o, s, o];
    arcD = `M 0 ${o} L ${s} ${o} A ${s} ${s} 0 0 1 0 ${o + s} Z`;
  } else if (wall === "right") {
    gapLine = [W, o, W, o + s];
    leaf = [W, o, W - s, o];
    arcD = `M ${W} ${o} L ${W - s} ${o} A ${s} ${s} 0 0 0 ${W} ${o + s} Z`;
  } else if (wall === "top") {
    gapLine = [o, 0, o + s, 0];
    leaf = [o, 0, o, s];
    arcD = `M ${o} 0 L ${o} ${s} A ${s} ${s} 0 0 0 ${o + s} 0 Z`;
  } else {
    gapLine = [o, D, o + s, D];
    leaf = [o, D, o, D - s];
    arcD = `M ${o} ${D} L ${o} ${D - s} A ${s} ${s} 0 0 1 ${o + s} ${D} Z`;
  }

  const dz = doorClearanceRect(room);
  return (
    <g className="fp-door">
      <line x1={gapLine[0]} y1={gapLine[1]} x2={gapLine[2]} y2={gapLine[3]} stroke="#FCFBF7" strokeWidth={11} />
      <path d={arcD} fill={fill} stroke={stroke} strokeWidth={2} strokeDasharray="6 4" />
      <line x1={leaf[0]} y1={leaf[1]} x2={leaf[2]} y2={leaf[3]} stroke={stroke} strokeWidth={4} strokeLinecap="round" />
      <text
        x={dz.x + dz.w / 2}
        y={dz.y + dz.d / 2 + 4}
        textAnchor="middle"
        fontSize={12}
        fontWeight={700}
        fill={stroke}
      >
        {blocked ? "Door blocked!" : "Door"}
      </text>
    </g>
  );
}

/** Architectural window glass + soft daylight cone. */
function WindowGraphic({ room }: { room: RoomSpec }) {
  const { wall, offsetCm: o, widthCm: s } = room.window;
  const W = room.widthCm;
  const D = room.depthCm;

  if (wall === "top") {
    return (
      <g>
        <polygon points={`${o},0 ${o + s},0 ${Math.min(W, o + s + 35)},110 ${Math.max(0, o - 35)},110`} fill="#F5C518" opacity={0.1} />
        <line x1={o} y1={0} x2={o + s} y2={0} stroke="#5B9EA6" strokeWidth={10} />
        <line x1={o} y1={0} x2={o + s} y2={0} stroke="#D9F2F5" strokeWidth={3} />
        <text x={o + s / 2} y={16} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#366B72">
          Window
        </text>
      </g>
    );
  }
  if (wall === "bottom") {
    return (
      <g>
        <polygon points={`${o},${D} ${o + s},${D} ${Math.min(W, o + s + 35)},${D - 110} ${Math.max(0, o - 35)},${D - 110}`} fill="#F5C518" opacity={0.1} />
        <line x1={o} y1={D} x2={o + s} y2={D} stroke="#5B9EA6" strokeWidth={10} />
        <line x1={o} y1={D} x2={o + s} y2={D} stroke="#D9F2F5" strokeWidth={3} />
      </g>
    );
  }
  if (wall === "left") {
    return (
      <g>
        <polygon points={`0,${o} 0,${o + s} 110,${Math.min(D, o + s + 35)} 110,${Math.max(0, o - 35)}`} fill="#F5C518" opacity={0.1} />
        <line x1={0} y1={o} x2={0} y2={o + s} stroke="#5B9EA6" strokeWidth={10} />
        <line x1={0} y1={o} x2={0} y2={o + s} stroke="#D9F2F5" strokeWidth={3} />
      </g>
    );
  }
  return (
    <g>
      <polygon points={`${W},${o} ${W},${o + s} ${W - 110},${Math.min(D, o + s + 35)} ${W - 110},${Math.max(0, o - 35)}`} fill="#F5C518" opacity={0.1} />
      <line x1={W} y1={o} x2={W} y2={o + s} stroke="#5B9EA6" strokeWidth={10} />
      <line x1={W} y1={o} x2={W} y2={o + s} stroke="#D9F2F5" strokeWidth={3} />
    </g>
  );
}

export default function FloorPlanner({
  room,
  onRoomChange,
  pieces,
  onPiecesChange,
  unit,
  onUnitChange,
  onSwitchToAi,
  onImportFromPhoto,
  importNotice,
}: FloorPlannerProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(pieces.find((p) => !p.isFloorLayer)?.id ?? null);
  const [groupFilter, setGroupFilter] = useState<(typeof GROUPS)[number]>("All");
  const [autoOptions, setAutoOptions] = useState<AutoLayoutOption[] | null>(null);
  const [activeAutoId, setActiveAutoId] = useState<string | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<FloorPiece[] | null>(null);
  const [exportStatus, setExportStatus] = useState("");
  const [dragging, setDragging] = useState<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const analysis = useMemo(() => analyzeFloorPlan(room, pieces), [room, pieces]);
  const selectedPiece = useMemo(() => pieces.find((p) => p.id === selectedId) ?? null, [pieces, selectedId]);

  const filteredTemplates = useMemo(
    () => (groupFilter === "All" ? FURNITURE_TEMPLATES : FURNITURE_TEMPLATES.filter((t) => t.group === groupFilter)),
    [groupFilter],
  );

  const margin = 46;
  const vbW = room.widthCm + margin * 2;
  const vbH = room.depthCm + margin * 2;

  // Convert screen delta pixels into room centimeters using the SVG's real CTM
  const clientDeltaToCm = useCallback(
    (dxPx: number, dyPx: number): { dx: number; dy: number } => {
      const svg = svgRef.current;
      if (!svg) return { dx: dxPx, dy: dyPx };
      const rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return { dx: dxPx, dy: dyPx };
      const scale = Math.max(vbW / rect.width, vbH / rect.height);
      return { dx: dxPx * scale, dy: dyPx * scale };
    },
    [vbW, vbH],
  );

  const handlePiecePointerDown = (e: React.PointerEvent<SVGGElement>, piece: FloorPiece) => {
    e.stopPropagation();
    setSelectedId(piece.id);
    setActiveAutoId(null);
    if (piece.locked) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging({
      id: piece.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: piece.x,
      origY: piece.y,
    });
  };

  const handlePiecePointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!dragging) return;
    const { dx, dy } = clientDeltaToCm(e.clientX - dragging.startClientX, e.clientY - dragging.startClientY);
    onPiecesChange(
      pieces.map((p) =>
        p.id === dragging.id ? clampPieceToRoom({ ...p, x: dragging.origX + dx, y: dragging.origY + dy }, room, 5) : p,
      ),
    );
  };

  const handlePiecePointerUp = (e: React.PointerEvent<SVGGElement>) => {
    if (!dragging) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
    setDragging(null);
  };

  const updateSelected = useCallback(
    (patch: Partial<FloorPiece>) => {
      if (!selectedId) return;
      setActiveAutoId(null);
      onPiecesChange(
        pieces.map((p) => (p.id === selectedId ? clampPieceToRoom({ ...p, ...patch }, room, 5) : p)),
      );
    },
    [selectedId, pieces, onPiecesChange, room],
  );

  const rotateSelected = useCallback(() => {
    if (!selectedPiece || selectedPiece.locked) return;
    const nextRot = ((selectedPiece.rotation + 90) % 360) as 0 | 90 | 180 | 270;
    const oldFp = pieceFootprint(selectedPiece);
    const nextFp = pieceFootprint({ ...selectedPiece, rotation: nextRot });
    // Rotate around center so it feels natural
    const cx = selectedPiece.x + oldFp.w / 2;
    const cy = selectedPiece.y + oldFp.d / 2;
    updateSelected({ rotation: nextRot, x: cx - nextFp.w / 2, y: cy - nextFp.d / 2 });
  }, [selectedPiece, updateSelected]);

  const deleteSelected = useCallback(() => {
    if (!selectedId) return;
    setActiveAutoId(null);
    const remaining = pieces.filter((p) => p.id !== selectedId);
    onPiecesChange(remaining);
    setSelectedId(remaining[remaining.length - 1]?.id ?? null);
  }, [selectedId, pieces, onPiecesChange]);

  const duplicateSelected = () => {
    if (!selectedPiece) return;
    const copy = clampPieceToRoom(
      {
        ...selectedPiece,
        id: nextPieceId(selectedPiece.templateId),
        locked: false,
        x: selectedPiece.x + 25,
        y: selectedPiece.y + 25,
      },
      room,
    );
    onPiecesChange([...pieces, copy]);
    setSelectedId(copy.id);
  };

  const addFromLibrary = (tpl: FurnitureTemplate) => {
    const placed = findOpenSpot(room, pieces, tpl.id);
    const next = placed.isFloorLayer ? [placed, ...pieces] : [...pieces, placed];
    onPiecesChange(next);
    setSelectedId(placed.id);
    setActiveAutoId(null);
  };

  const runAutoArrange = () => {
    if (!pieces.length) return;
    setUndoSnapshot(pieces.map((p) => ({ ...p })));
    const options = generateAutoLayouts(room, pieces);
    setAutoOptions(options);
    // Apply highest-scoring layout first!
    const best = [...options].sort((a, b) => b.score - a.score)[0] ?? options[0];
    setActiveAutoId(best.id);
    onPiecesChange(best.pieces);
  };

  const applyPreset = (presetId: string) => {
    const preset = ROOM_PRESETS.find((r) => r.id === presetId);
    if (!preset) return;
    const freshPieces = preset.pieces();
    setUndoSnapshot(null);
    setAutoOptions(null);
    setActiveAutoId(null);
    onRoomChange({ ...preset.room });
    onPiecesChange(freshPieces);
    setSelectedId(freshPieces.find((p) => !p.isFloorLayer)?.id ?? null);
  };

  const resizeRoom = (nextW: number, nextD: number) => {
    const w = Math.max(220, Math.min(800, Math.round(nextW)));
    const d = Math.max(200, Math.min(700, Math.round(nextD)));
    const doorMax = (room.door.wall === "left" || room.door.wall === "right" ? d : w) - room.door.widthCm - 10;
    const winMax = (room.window.wall === "left" || room.window.wall === "right" ? d : w) - room.window.widthCm - 10;
    const nextRoom: RoomSpec = {
      ...room,
      widthCm: w,
      depthCm: d,
      door: { ...room.door, offsetCm: Math.max(10, Math.min(doorMax, room.door.offsetCm)) },
      window: { ...room.window, offsetCm: Math.max(10, Math.min(winMax, room.window.offsetCm)) },
    };
    onRoomChange(nextRoom);
    onPiecesChange(pieces.map((p) => clampPieceToRoom(p, nextRoom, 5)));
  };

  const cycleWall = (which: "door" | "window") => {
    const cur = room[which].wall;
    const nextWall = WALLS[(WALLS.indexOf(cur) + 1) % WALLS.length];
    const span = nextWall === "left" || nextWall === "right" ? room.depthCm : room.widthCm;
    const size = Math.min(room[which].widthCm, span - 30);
    const offsetCm = Math.max(15, Math.round((span - size) / 2));
    onRoomChange({
      ...room,
      [which]: { wall: nextWall, widthCm: size, offsetCm },
    });
  };

  // Keyboard shortcuts when canvas or planner has focus (R = rotate, Arrow keys = nudge, Del = delete)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (!selectedPiece) return;
      if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        rotateSelected();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteSelected();
      } else if (!selectedPiece.locked && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 20 : 5;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        updateSelected({ x: selectedPiece.x + dx, y: selectedPiece.y + dy });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedPiece, rotateSelected, deleteSelected, updateSelected]);

  // Export architectural blueprint PNG directly from the SVG
  const exportBlueprintPng = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const outW = 1280;
    const outH = Math.round((vbH / vbW) * outW);
    clone.setAttribute("width", String(outW));
    clone.setAttribute("height", String(outH));
    const xml = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const headerH = 92;
      const footerH = 48;
      const cv = document.createElement("canvas");
      cv.width = outW + 64;
      cv.height = outH + headerH + footerH + 32;
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = "#14533C";
      ctx.fillRect(0, 0, cv.width, 8);
      ctx.fillStyle = "#F6F5F0";
      ctx.fillRect(0, 8, cv.width, headerH - 8);
      ctx.fillStyle = "#17251F";
      ctx.font = "700 26px system-ui, -apple-system, sans-serif";
      ctx.fillText("Room Layout · 2D Floor Plan", 32, 42);
      ctx.fillStyle = "#4A5A52";
      ctx.font = "600 16px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `Room: ${formatRoomSpan(room.widthCm, unit)} × ${formatRoomSpan(room.depthCm, unit)}  ·  Fit score: ${analysis.score}/100  ·  Open floor: ${analysis.openFloorPct}%  ·  ${pieces.length} pieces`,
        32,
        72,
      );
      ctx.drawImage(img, 32, headerH + 16, outW, outH);
      ctx.fillStyle = "#5B6A62";
      ctx.font = "400 14px system-ui, -apple-system, sans-serif";
      ctx.fillText("Drawn to scale from your entered dimensions. Double-check tight doorways and trim before lifting furniture.", 32, cv.height - 18);
      URL.revokeObjectURL(url);
      cv.toBlob((png) => {
        if (!png) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(png);
        a.download = `room-floor-plan-${room.widthCm}x${room.depthCm}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        setExportStatus("Blueprint saved!");
        setTimeout(() => setExportStatus(""), 2500);
      }, "image/png");
    };
    img.src = url;
  };

  // Render rugs first, then unlocked pieces, then selected piece on top
  const orderedPieces = useMemo(() => {
    const rugs = pieces.filter((p) => p.isFloorLayer);
    const solids = pieces.filter((p) => !p.isFloorLayer && p.id !== selectedId);
    const sel = pieces.find((p) => !p.isFloorLayer && p.id === selectedId);
    return sel ? [...rugs, ...solids, sel] : [...rugs, ...solids];
  }, [pieces, selectedId]);

  const scoreTone = analysis.score >= 85 ? "ok" : analysis.score >= 60 ? "warn" : "bad";

  return (
    <div className="fp-root">
      {/* Top Studio Toolbar */}
      <div className="fp-toolbar">
        <div className="fp-tb-group">
          <span className="fp-tb-label">Preset</span>
          <div className="fp-preset-pills">
            {ROOM_PRESETS.map((pr) => (
              <button
                key={pr.id}
                type="button"
                className="fp-pill"
                aria-pressed={room.type === pr.room.type && room.widthCm === pr.room.widthCm && room.depthCm === pr.room.depthCm}
                onClick={() => applyPreset(pr.id)}
              >
                {pr.label}
              </button>
            ))}
          </div>
        </div>

        <div className="fp-tb-group fp-dims-group">
          <span className="fp-tb-label">Room Size</span>
          <div className="fp-dim-inputs">
            <label className="fp-dim-box">
              <span>W</span>
              <input
                type="number"
                min={unit === "in" ? 86 : 220}
                max={unit === "in" ? 315 : 800}
                step={unit === "in" ? 2 : 10}
                aria-label="Room width"
                value={unit === "in" ? Math.round(cmToIn(room.widthCm)) : room.widthCm}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v > 0) resizeRoom(unit === "in" ? inToCm(v) : v, room.depthCm);
                }}
              />
            </label>
            <span className="fp-dim-x">×</span>
            <label className="fp-dim-box">
              <span>D</span>
              <input
                type="number"
                min={unit === "in" ? 78 : 200}
                max={unit === "in" ? 275 : 700}
                step={unit === "in" ? 2 : 10}
                aria-label="Room depth"
                value={unit === "in" ? Math.round(cmToIn(room.depthCm)) : room.depthCm}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v > 0) resizeRoom(room.widthCm, unit === "in" ? inToCm(v) : v);
                }}
              />
            </label>
            <div className="rb-seg" role="group" aria-label="Unit">
              <button type="button" className="rb-seg-btn" aria-pressed={unit === "cm"} onClick={() => onUnitChange("cm")}>
                cm
              </button>
              <button type="button" className="rb-seg-btn" aria-pressed={unit === "in"} onClick={() => onUnitChange("in")}>
                in
              </button>
            </div>
          </div>
        </div>

        <div className="fp-tb-actions">
          <button type="button" className="fp-ghost-btn" onClick={() => cycleWall("door")} title="Move door to next wall">
            Door: {room.door.wall}
          </button>
          <button type="button" className="fp-ghost-btn" onClick={() => cycleWall("window")} title="Move window to next wall">
            Window: {room.window.wall}
          </button>
          <button type="button" className="fp-auto-btn" onClick={runAutoArrange}>
            Auto-Arrange
          </button>
          <button type="button" className="fp-ghost-btn" onClick={exportBlueprintPng}>
            {exportStatus || "Export PNG"}
          </button>
        </div>
      </div>

      {/* Auto-Arrange Options Strip (appears right when clicked!) */}
      {autoOptions && (
        <div className="fp-auto-strip" role="region" aria-label="Auto-arranged layout options">
          <span className="fp-auto-title">3 solved layouts (respects locked pieces):</span>
          <div className="fp-auto-cards">
            {autoOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className="fp-auto-card"
                aria-pressed={activeAutoId === opt.id}
                onClick={() => {
                  setActiveAutoId(opt.id);
                  onPiecesChange(opt.pieces);
                }}
              >
                <strong>{opt.title}</strong>
                <span>{opt.subtitle}</span>
                <em>Score {opt.score}/100</em>
              </button>
            ))}
          </div>
          {undoSnapshot && (
            <button
              type="button"
              className="fp-ghost-btn"
              onClick={() => {
                onPiecesChange(undoSnapshot);
                setActiveAutoId(null);
              }}
            >
              Revert original
            </button>
          )}
        </div>
      )}

      {/* Main 2-Column Studio Grid: Library Sidebar + Interactive Canvas Stage */}
      <div className="fp-body">
        <aside className="fp-library" aria-label="Furniture catalog">
          <div className="fp-lib-head">
            <h3>Add Furniture</h3>
            {onImportFromPhoto && (
              <button type="button" className="fp-import-btn" onClick={onImportFromPhoto}>
                Scan from photo
              </button>
            )}
          </div>
          {importNotice && <p className="fp-import-note">{importNotice}</p>}

          <div className="fp-cat-pills" role="group" aria-label="Furniture categories">
            {GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                className="fp-cat-pill"
                aria-pressed={groupFilter === g}
                onClick={() => setGroupFilter(g)}
              >
                {g === "Bedroom & Decor" ? "Bed & Decor" : g}
              </button>
            ))}
          </div>

          <div className="fp-tpl-grid">
            {filteredTemplates.map((tpl) => (
              <button key={tpl.id} type="button" className="fp-tpl-btn" onClick={() => addFromLibrary(tpl)}>
                <span className="fp-tpl-swatch" style={{ background: tpl.fill, borderColor: tpl.stroke }} aria-hidden="true" />
                <span className="fp-tpl-meta">
                  <strong>{tpl.shortName}</strong>
                  <small>
                    {formatDim(tpl.w, unit)} × {formatDim(tpl.d, unit)}
                  </small>
                </span>
              </button>
            ))}
          </div>

          {onSwitchToAi && (
            <div className="fp-ai-promo">
              <strong>Want to see your real room restyled?</strong>
              <p>Upload a room photo in AI Photo Redesign for a Before/After makeover.</p>
              <button type="button" className="fp-ai-promo-btn" onClick={onSwitchToAi}>
                Open AI Photo Redesign →
              </button>
            </div>
          )}
        </aside>

        {/* Interactive Canvas + Live Metrics HUD + Selected Inspector */}
        <div className="fp-stage-col">
          {/* Live Spatial Metrics HUD */}
          <div role="group" className="fp-hud" aria-label="Live room clearance metrics">
            <div className={`fp-metric is-${scoreTone}`}>
              <span>Fit score</span>
              <strong>{analysis.score}/100</strong>
            </div>
            <div className="fp-metric">
              <span>Open floor</span>
              <strong>{analysis.openFloorPct}%</strong>
            </div>
            <div className={`fp-metric ${analysis.tightestGapCm !== null && analysis.tightestGapCm < 55 ? "is-warn" : "is-ok"}`}>
              <span>Tightest gap</span>
              <strong>{analysis.tightestGapCm !== null ? formatDim(analysis.tightestGapCm, unit) : "Open"}</strong>
            </div>
            <div className={`fp-metric ${analysis.doorBlockedIds.size > 0 ? "is-bad" : "is-ok"}`}>
              <span>Door swing</span>
              <strong>{analysis.doorBlockedIds.size > 0 ? "Blocked" : "Clear"}</strong>
            </div>
          </div>

          {/* Interactive SVG Drafting Canvas */}
          <div className="fp-canvas-shell">
            <svg
              ref={svgRef}
              className="fp-svg"
              viewBox={`${-margin} ${-margin} ${vbW} ${vbH}`}
              role="application"
              aria-label="Interactive to-scale 2D room floor plan. Drag furniture to test clearances."
              onPointerDown={() => setSelectedId(null)}
            >
              {/* Subtle drafting grid */}
              <defs>
                <pattern id="fp-grid-minor" width="25" height="25" patternUnits="userSpaceOnUse">
                  <path d="M 25 0 L 0 0 0 25" fill="none" stroke="#EFECE3" strokeWidth="0.9" />
                </pattern>
                <pattern id="fp-grid-major" width="100" height="100" patternUnits="userSpaceOnUse">
                  <rect width="100" height="100" fill="url(#fp-grid-minor)" />
                  <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#E2DDD0" strokeWidth="1.4" />
                </pattern>
              </defs>

              {/* Floor */}
              <rect x={0} y={0} width={room.widthCm} height={room.depthCm} fill="#FCFBF7" />
              <rect x={0} y={0} width={room.widthCm} height={room.depthCm} fill="url(#fp-grid-major)" />

              {/* Outer wall dimension rulers */}
              <g fill="#4E5E56" fontSize={12} fontWeight={700}>
                <line x1={0} y1={-24} x2={room.widthCm} y2={-24} stroke="#9EA8A2" strokeWidth={1.2} />
                <line x1={0} y1={-30} x2={0} y2={-18} stroke="#9EA8A2" strokeWidth={1.4} />
                <line x1={room.widthCm} y1={-30} x2={room.widthCm} y2={-18} stroke="#9EA8A2" strokeWidth={1.4} />
                <rect x={room.widthCm / 2 - 42} y={-34} width={84} height={20} rx={4} fill="#F4F2EC" />
                <text x={room.widthCm / 2} y={-20} textAnchor="middle">
                  {formatRoomSpan(room.widthCm, unit)}
                </text>

                <line x1={-24} y1={0} x2={-24} y2={room.depthCm} stroke="#9EA8A2" strokeWidth={1.2} />
                <line x1={-30} y1={0} x2={-18} y2={0} stroke="#9EA8A2" strokeWidth={1.4} />
                <line x1={-30} y1={room.depthCm} x2={-18} y2={room.depthCm} stroke="#9EA8A2" strokeWidth={1.4} />
                <text
                  x={-28}
                  y={room.depthCm / 2}
                  textAnchor="middle"
                  transform={`rotate(-90, -28, ${room.depthCm / 2})`}
                >
                  {formatRoomSpan(room.depthCm, unit)}
                </text>
              </g>

              {/* Perimeter walls */}
              <rect x={0} y={0} width={room.widthCm} height={room.depthCm} fill="none" stroke="#1F2B25" strokeWidth={8} />

              {/* Window & Door */}
              <WindowGraphic room={room} />
              <DoorGraphic room={room} blocked={analysis.doorBlockedIds.size > 0} />

              {/* Interactive Furniture Pieces */}
              {orderedPieces.map((piece) => {
                const fp = pieceFootprint(piece);
                const isSelected = piece.id === selectedId;
                const hasError = analysis.collidingIds.has(piece.id) || analysis.doorBlockedIds.has(piece.id);
                const hasWarn = analysis.windowBlockedIds.has(piece.id);
                const cx = piece.x + fp.w / 2;
                const cy = piece.y + fp.d / 2;
                const shortDisplay =
                  piece.templateId === "plant"
                    ? "Plant"
                    : piece.templateId === "floor-lamp"
                      ? "Lamp"
                      : piece.name;
                const maxChars = Math.max(5, Math.floor(fp.w / 7.5));
                const labelText = shortDisplay.length > maxChars ? shortDisplay.slice(0, maxChars - 1).trimEnd() + "…" : shortDisplay;

                return (
                  <g
                    key={piece.id}
                    className={`fp-piece ${isSelected ? "is-selected" : ""} ${piece.locked ? "is-locked" : ""}`}
                    style={{ cursor: piece.locked ? "pointer" : dragging?.id === piece.id ? "grabbing" : "grab" }}
                    onPointerDown={(e) => handlePiecePointerDown(e, piece)}
                    onPointerMove={handlePiecePointerMove}
                    onPointerUp={handlePiecePointerUp}
                  >
                    {/* Rotated piece geometry around center */}
                    <g transform={`translate(${cx}, ${cy}) rotate(${piece.rotation}) translate(${-piece.w / 2}, ${-piece.d / 2})`}>
                      <PieceDetails piece={piece} />
                    </g>

                    {/* Error / selection outline in axis-aligned box */}
                    {hasError && (
                      <rect
                        x={fp.x - 2}
                        y={fp.y - 2}
                        width={fp.w + 4}
                        height={fp.d + 4}
                        rx={8}
                        fill="rgba(200, 62, 43, 0.16)"
                        stroke="#C83E2B"
                        strokeWidth={3}
                      />
                    )}
                    {!hasError && hasWarn && (
                      <rect
                        x={fp.x - 2}
                        y={fp.y - 2}
                        width={fp.w + 4}
                        height={fp.d + 4}
                        rx={8}
                        fill="none"
                        stroke="#D48A1A"
                        strokeWidth={2.5}
                        strokeDasharray="5 3"
                      />
                    )}
                    {isSelected && (
                      <rect
                        x={fp.x - 4}
                        y={fp.y - 4}
                        width={fp.w + 8}
                        height={fp.d + 8}
                        rx={9}
                        fill="none"
                        stroke="#14533C"
                        strokeWidth={3}
                        strokeDasharray="7 4"
                      />
                    )}

                    {/* Upright readable label */}
                    {!piece.isFloorLayer && (
                      <g pointerEvents="none">
                        <text
                          x={cx}
                          y={cy + (fp.d >= 52 ? -1 : 4)}
                          textAnchor="middle"
                          fontSize={fp.w < 58 ? 9.5 : 11.5}
                          fontWeight={700}
                          fill="#FFFFFF"
                          style={{ textShadow: "0 1px 2px rgba(0,0,0,0.45)" }}
                        >
                          {piece.locked ? `🔒 ${labelText}` : labelText}
                        </text>
                        {fp.d >= 52 && fp.w >= 65 && (
                          <text
                            x={cx}
                            y={cy + 13}
                            textAnchor="middle"
                            fontSize={9.5}
                            fontWeight={600}
                            fill="rgba(255,255,255,0.88)"
                          >
                            {formatDim(fp.w, unit)}×{formatDim(fp.d, unit)}
                          </text>
                        )}
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Real-Time Walkway Clearance Lines drawn directly on the floor plan! */}
              {analysis.clearances.map((line) => {
                const color = line.status === "tight" ? "#C83E2B" : line.status === "snug" ? "#B87A14" : "#14533C";
                const bg = line.status === "tight" ? "#FDEAE6" : line.status === "snug" ? "#FEF5DF" : "#E5F4EC";
                const mx = (line.x1 + line.x2) / 2;
                const my = (line.y1 + line.y2) / 2;
                const txt = formatDim(line.gapCm, unit);
                return (
                  <g key={line.id} pointerEvents="none">
                    <line
                      x1={line.x1}
                      y1={line.y1}
                      x2={line.x2}
                      y2={line.y2}
                      stroke={color}
                      strokeWidth={2}
                      strokeDasharray="4 3"
                    />
                    <circle cx={line.x1} cy={line.y1} r={3.5} fill={color} />
                    <circle cx={line.x2} cy={line.y2} r={3.5} fill={color} />
                    <rect x={mx - 26} y={my - 10} width={52} height={20} rx={10} fill={bg} stroke={color} strokeWidth={1.3} />
                    <text x={mx} y={my + 4} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={color}>
                      {txt}
                    </text>
                  </g>
                );
              })}
            </svg>
            <p className="fp-canvas-tip">Drag any piece to test fit · Snaps to walls · Keys: R rotate, Arrows nudge, Del remove</p>
          </div>

          {/* Selected Piece Inspector Bar */}
          {selectedPiece ? (
            <div className="fp-inspector" role="region" aria-label="Selected furniture controls">
              <div className="fp-insp-name">
                <strong>{selectedPiece.name}</strong>
                <span>{selectedPiece.locked ? "Locked in place" : "Movable"}</span>
              </div>
              <div className="fp-insp-dims">
                <label className="fp-dim-box">
                  <span>W</span>
                  <input
                    type="number"
                    min={unit === "in" ? 10 : 25}
                    max={unit === "in" ? 140 : 360}
                    step={unit === "in" ? 1 : 5}
                    aria-label="Selected piece width"
                    value={unit === "in" ? Math.round(cmToIn(selectedPiece.w)) : selectedPiece.w}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isFinite(v) && v >= 10) updateSelected({ w: unit === "in" ? Math.round(inToCm(v)) : Math.round(v) });
                    }}
                  />
                </label>
                <span className="fp-dim-x">×</span>
                <label className="fp-dim-box">
                  <span>D</span>
                  <input
                    type="number"
                    min={unit === "in" ? 10 : 25}
                    max={unit === "in" ? 120 : 300}
                    step={unit === "in" ? 1 : 5}
                    aria-label="Selected piece depth"
                    value={unit === "in" ? Math.round(cmToIn(selectedPiece.d)) : selectedPiece.d}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isFinite(v) && v >= 10) updateSelected({ d: unit === "in" ? Math.round(inToCm(v)) : Math.round(v) });
                    }}
                  />
                </label>
                <span className="fp-insp-unit">{unit}</span>
              </div>
              <div className="fp-insp-btns">
                <button type="button" className="fp-ghost-btn" onClick={rotateSelected} disabled={Boolean(selectedPiece.locked)}>
                  Rotate 90°
                </button>
                <button
                  type="button"
                  className={`fp-ghost-btn ${selectedPiece.locked ? "is-active" : ""}`}
                  onClick={() => updateSelected({ locked: !selectedPiece.locked })}
                >
                  {selectedPiece.locked ? "🔒 Locked" : "Lock"}
                </button>
                <button type="button" className="fp-ghost-btn" onClick={duplicateSelected}>
                  Duplicate
                </button>
                <button type="button" className="fp-ghost-btn is-danger" onClick={deleteSelected}>
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <div className="fp-inspector fp-inspector-idle">
              <span>Click any furniture piece on the floor plan to resize, rotate, lock in place, or remove it.</span>
            </div>
          )}

          {/* Real-Time Geometry Diagnosis Alerts */}
          <ul className="fp-issues" aria-live="polite">
            {analysis.issues.map((issue, idx) => (
              <li key={idx} className={`fp-issue is-${issue.severity}`}>
                {issue.text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
