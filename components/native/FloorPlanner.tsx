"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FURNITURE_TEMPLATES,
  ROOM_PRESETS,
  analyzeFloorPlan,
  clampPieceToRoom,
  cutoutRect,
  doorClearanceRect,
  encodePlanToHash,
  findOpenSpot,
  formatDim,
  formatRoomSpan,
  generateAutoLayouts,
  nextPieceId,
  pieceFootprint,
  type AutoLayoutOption,
  type CornerId,
  type DoorSpec,
  type FloorPiece,
  type FurnitureTemplate,
  type RoomSpec,
  type SavedRoomEntry,
  type WallSide,
  type WindowSpec,
} from "../../lib/floor-plan-engine";
import { cmToIn, inToCm, type MeasureUnit } from "../../lib/room-engine";
import Room3DPreview from "./Room3DPreview";

export interface FloorPlannerProps {
  room: RoomSpec;
  onRoomChange: (next: RoomSpec) => void;
  pieces: FloorPiece[];
  onPiecesChange: (next: FloorPiece[]) => void;
  unit: MeasureUnit;
  onUnitChange: (next: MeasureUnit) => void;
  savedLocally?: boolean;
  savedPlans?: SavedRoomEntry[];
  activePlanId?: string;
  activePlanName?: string;
  onRenamePlan?: (name: string) => void;
  onSelectPlan?: (entry: SavedRoomEntry) => void;
  onCreateNewPlan?: (presetId?: "living" | "bedroom" | "study" | "studio") => void;
  onDuplicatePlan?: () => void;
  onDeletePlan?: (id: string) => void;
  onSwitchToAi?: () => void;
  onImportFromPhoto?: () => void;
  importNotice?: string;
}

type Snapshot = { room: RoomSpec; pieces: FloorPiece[] };
type SelectedOpening = { kind: "door" | "window"; id: string } | null;

const WALLS: WallSide[] = ["top", "right", "bottom", "left"];
const CORNERS: CornerId[] = ["bottom-right", "bottom-left", "top-right", "top-left"];
const GROUPS: ("All" | FurnitureTemplate["group"])[] = ["All", "Seating", "Tables", "Storage", "Bedroom & Decor"];

/** Render architectural top-down detail inside a piece's local (0,0,w,d) coordinate box. */
function PieceDetails({ piece }: { piece: FloorPiece }) {
  const { w, d, templateId, category } = piece;

  if (piece.isLShape) {
    // True L-Shaped Sectional Sofa (main backrest bar along top + chaise lounge on right)
    const armD = Math.min(d * 0.54, 92);
    const chaiseW = Math.min(w * 0.4, 95);
    const back = 20;
    const pathD = `M 10 0 H ${w - 10} Q ${w} 0 ${w} 10 V ${d - 10} Q ${w} ${d} ${w - 10} ${d} H ${w - chaiseW + 10} Q ${w - chaiseW} ${d} ${w - chaiseW} ${d - 10} V ${armD} H 10 Q 0 ${armD} 0 ${armD - 10} V 10 Q 0 0 10 0 Z`;
    return (
      <>
        <path d={pathD} fill={piece.fill} stroke={piece.stroke} strokeWidth={2.5} />
        {/* Backrest along top + right chaise arm */}
        <rect x={4} y={4} width={w - 8} height={back} rx={6} fill={piece.stroke} opacity={0.38} />
        <rect x={4} y={back} width={14} height={armD - back - 4} rx={4} fill={piece.stroke} opacity={0.28} />
        <rect x={w - 18} y={back} width={14} height={d - back - 4} rx={4} fill={piece.stroke} opacity={0.28} />
        {/* Cushion seams */}
        <line x1={(w - chaiseW) * 0.52} y1={back + 3} x2={(w - chaiseW) * 0.52} y2={armD - 4} stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={1.6} />
        <line x1={w - chaiseW} y1={back + 3} x2={w - chaiseW} y2={armD - 4} stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={1.6} />
        <line x1={w - chaiseW + 4} y1={armD} x2={w - 18} y2={armD} stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={1.6} />
      </>
    );
  }

  if (templateId === "dining-set") {
    const padY = 24;
    const tw = w - 16;
    const td = d - padY * 2;
    return (
      <>
        {/* 4 tucked dining chairs (2 top, 2 bottom) */}
        {[w * 0.28, w * 0.72].map((cx, idx) => (
          <g key={idx}>
            <rect x={cx - 20} y={2} width={40} height={22} rx={6} fill="#6D9685" stroke="#2D5243" strokeWidth={1.6} />
            <rect x={cx - 20} y={d - 24} width={40} height={22} rx={6} fill="#6D9685" stroke="#2D5243" strokeWidth={1.6} />
          </g>
        ))}
        {/* Dining table */}
        <rect x={8} y={padY} width={tw} height={td} rx={8} fill={piece.fill} stroke={piece.stroke} strokeWidth={2.4} />
      </>
    );
  }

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
        <rect x={4} y={4} width={w - 8} height={back} rx={6} fill={piece.stroke} opacity={0.35} />
        <rect x={4} y={back} width={arm - 4} height={d - back - 4} rx={5} fill={piece.stroke} opacity={0.28} />
        <rect x={w - arm} y={back} width={arm - 4} height={d - back - 4} rx={5} fill={piece.stroke} opacity={0.28} />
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

/** Draggable architectural door opening + quarter-circle swing arc on any of the 4 walls. */
function DoorGraphic({
  room,
  door,
  blocked,
  selected,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: {
  room: RoomSpec;
  door: DoorSpec;
  blocked: boolean;
  selected: boolean;
  onPointerDown: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp: (e: React.PointerEvent<SVGGElement>) => void;
}) {
  const { wall, offsetCm: o, widthCm: s } = door;
  const W = room.widthCm;
  const D = room.depthCm;
  const stroke = blocked ? "#C83E2B" : selected ? "#0B6E4F" : "#1F5A46";
  const fill = blocked ? "rgba(200, 62, 43, 0.15)" : selected ? "rgba(20, 83, 60, 0.16)" : "rgba(31, 90, 70, 0.08)";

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

  const dz = doorClearanceRect(room, door);
  const cursor = wall === "left" || wall === "right" ? "ns-resize" : "ew-resize";

  return (
    <g
      className="fp-door"
      style={{ cursor }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <line x1={gapLine[0]} y1={gapLine[1]} x2={gapLine[2]} y2={gapLine[3]} stroke="#FCFBF7" strokeWidth={11} />
      <path d={arcD} fill={fill} stroke={stroke} strokeWidth={selected ? 2.6 : 2} strokeDasharray="6 4" />
      <line x1={leaf[0]} y1={leaf[1]} x2={leaf[2]} y2={leaf[3]} stroke={stroke} strokeWidth={4} strokeLinecap="round" />
      <text
        x={dz.x + dz.w / 2}
        y={dz.y + dz.d / 2 + 4}
        textAnchor="middle"
        fontSize={11.5}
        fontWeight={700}
        fill={stroke}
        pointerEvents="none"
      >
        {blocked ? "Blocked!" : "Door"}
      </text>
    </g>
  );
}

/** Draggable architectural window glass + soft daylight cone. */
function WindowGraphic({
  room,
  win,
  selected,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: {
  room: RoomSpec;
  win: WindowSpec;
  selected: boolean;
  onPointerDown: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp: (e: React.PointerEvent<SVGGElement>) => void;
}) {
  const { wall, offsetCm: o, widthCm: s } = win;
  const W = room.widthCm;
  const D = room.depthCm;
  const stroke = selected ? "#14533C" : "#5B9EA6";
  const cursor = wall === "left" || wall === "right" ? "ns-resize" : "ew-resize";

  return (
    <g style={{ cursor }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}>
      {wall === "top" && (
        <>
          <polygon points={`${o},0 ${o + s},0 ${Math.min(W, o + s + 30)},95 ${Math.max(0, o - 30)},95`} fill="#F5C518" opacity={0.09} pointerEvents="none" />
          <line x1={o} y1={0} x2={o + s} y2={0} stroke={stroke} strokeWidth={selected ? 13 : 10} />
          <line x1={o} y1={0} x2={o + s} y2={0} stroke="#D9F2F5" strokeWidth={3} />
          <text x={o + s / 2} y={16} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#366B72" pointerEvents="none">
            Window
          </text>
        </>
      )}
      {wall === "bottom" && (
        <>
          <polygon points={`${o},${D} ${o + s},${D} ${Math.min(W, o + s + 30)},${D - 95} ${Math.max(0, o - 30)},${D - 95}`} fill="#F5C518" opacity={0.09} pointerEvents="none" />
          <line x1={o} y1={D} x2={o + s} y2={D} stroke={stroke} strokeWidth={selected ? 13 : 10} />
          <line x1={o} y1={D} x2={o + s} y2={D} stroke="#D9F2F5" strokeWidth={3} />
          <text x={o + s / 2} y={D - 10} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#366B72" pointerEvents="none">
            Window
          </text>
        </>
      )}
      {wall === "left" && (
        <>
          <polygon points={`0,${o} 0,${o + s} 95,${Math.min(D, o + s + 30)} 95,${Math.max(0, o - 30)}`} fill="#F5C518" opacity={0.09} pointerEvents="none" />
          <line x1={0} y1={o} x2={0} y2={o + s} stroke={stroke} strokeWidth={selected ? 13 : 10} />
          <line x1={0} y1={o} x2={0} y2={o + s} stroke="#D9F2F5" strokeWidth={3} />
        </>
      )}
      {wall === "right" && (
        <>
          <polygon points={`${W},${o} ${W},${o + s} ${W - 95},${Math.min(D, o + s + 30)} ${W - 95},${Math.max(0, o - 30)}`} fill="#F5C518" opacity={0.09} pointerEvents="none" />
          <line x1={W} y1={o} x2={W} y2={o + s} stroke={stroke} strokeWidth={selected ? 13 : 10} />
          <line x1={W} y1={o} x2={W} y2={o + s} stroke="#D9F2F5" strokeWidth={3} />
        </>
      )}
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
  savedLocally,
  savedPlans = [],
  activePlanId,
  activePlanName = "Living Room Plan",
  onRenamePlan,
  onSelectPlan,
  onCreateNewPlan,
  onDuplicatePlan,
  onDeletePlan,
  onSwitchToAi,
  onImportFromPhoto,
  importNotice,
}: FloorPlannerProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const traceFileRef = useRef<HTMLInputElement>(null);

  const [viewMode, setViewMode] = useState<"2d" | "3d">("2d");
  const [plansOpen, setPlansOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(pieces.find((p) => !p.isFloorLayer)?.id ?? null);
  const [selectedOpening, setSelectedOpening] = useState<SelectedOpening>(null);
  const [groupFilter, setGroupFilter] = useState<(typeof GROUPS)[number]>("All");
  const [autoOptions, setAutoOptions] = useState<AutoLayoutOption[] | null>(null);
  const [activeAutoId, setActiveAutoId] = useState<string | null>(null);

  // Multi-step Undo / Redo stacks
  const [past, setPast] = useState<Snapshot[]>([]);
  const [future, setFuture] = useState<Snapshot[]>([]);

  // Floorplan Trace Underlay (semi-transparent reference blueprint)
  const [traceUrl, setTraceUrl] = useState<string | null>(null);
  const [traceOpacity, setTraceOpacity] = useState(0.35);

  const [exportStatus, setExportStatus] = useState("");
  const [shareStatus, setShareStatus] = useState("");

  const [draggingPiece, setDraggingPiece] = useState<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    snapshot: Snapshot;
    moved: boolean;
  } | null>(null);

  const [draggingOpening, setDraggingOpening] = useState<{
    kind: "door" | "window";
    id: string;
    wall: WallSide;
    startClientX: number;
    startClientY: number;
    origOffset: number;
    widthCm: number;
    snapshot: Snapshot;
    moved: boolean;
  } | null>(null);

  useEffect(() => () => { if (traceUrl) URL.revokeObjectURL(traceUrl); }, [traceUrl]);

  const analysis = useMemo(() => analyzeFloorPlan(room, pieces), [room, pieces]);
  const selectedPiece = useMemo(() => pieces.find((p) => p.id === selectedId) ?? null, [pieces, selectedId]);
  const activeOpeningObj = useMemo(() => {
    if (!selectedOpening) return null;
    if (selectedOpening.kind === "door") return room.doors.find((d) => d.id === selectedOpening.id) ?? null;
    return room.windows.find((w) => w.id === selectedOpening.id) ?? null;
  }, [selectedOpening, room]);

  const filteredTemplates = useMemo(
    () => (groupFilter === "All" ? FURNITURE_TEMPLATES : FURNITURE_TEMPLATES.filter((t) => t.group === groupFilter)),
    [groupFilter],
  );

  const pushHistory = useCallback((snap?: Snapshot) => {
    const entry = snap ?? { room, pieces };
    setPast((prev) => [...prev.slice(-39), { room: structuredClone(entry.room), pieces: entry.pieces.map((p) => ({ ...p })) }]);
    setFuture([]);
  }, [room, pieces]);

  const commitChange = useCallback(
    (nextRoom: RoomSpec, nextPieces: FloorPiece[]) => {
      pushHistory();
      onRoomChange(nextRoom);
      onPiecesChange(nextPieces);
    },
    [pushHistory, onRoomChange, onPiecesChange],
  );

  const undo = useCallback(() => {
    if (!past.length) return;
    const prev = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [{ room: structuredClone(room), pieces: pieces.map((x) => ({ ...x })) }, ...f.slice(0, 39)]);
    onRoomChange(prev.room);
    onPiecesChange(prev.pieces);
    setActiveAutoId(null);
  }, [past, room, pieces, onRoomChange, onPiecesChange]);

  const redo = useCallback(() => {
    if (!future.length) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p.slice(-39), { room: structuredClone(room), pieces: pieces.map((x) => ({ ...x })) }]);
    onRoomChange(next.room);
    onPiecesChange(next.pieces);
    setActiveAutoId(null);
  }, [future, room, pieces, onRoomChange, onPiecesChange]);

  const margin = 46;
  const vbW = room.widthCm + margin * 2;
  const vbH = room.depthCm + margin * 2;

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

  // Piece Dragging
  const handlePiecePointerDown = (e: React.PointerEvent<SVGGElement>, piece: FloorPiece) => {
    e.stopPropagation();
    setSelectedOpening(null);
    setSelectedId(piece.id);
    setActiveAutoId(null);
    if (piece.locked) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingPiece({
      id: piece.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: piece.x,
      origY: piece.y,
      snapshot: { room: structuredClone(room), pieces: pieces.map((p) => ({ ...p })) },
      moved: false,
    });
  };

  const handlePiecePointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!draggingPiece) return;
    const { dx, dy } = clientDeltaToCm(e.clientX - draggingPiece.startClientX, e.clientY - draggingPiece.startClientY);
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) draggingPiece.moved = true;
    onPiecesChange(
      pieces.map((p) =>
        p.id === draggingPiece.id ? clampPieceToRoom({ ...p, x: draggingPiece.origX + dx, y: draggingPiece.origY + dy }, room, 5) : p,
      ),
    );
  };

  const handlePiecePointerUp = (e: React.PointerEvent<SVGGElement>) => {
    if (!draggingPiece) return;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    if (draggingPiece.moved) pushHistory(draggingPiece.snapshot);
    setDraggingPiece(null);
  };

  // Opening (Door/Window) Dragging Along Wall
  const handleOpeningPointerDown = (
    e: React.PointerEvent<SVGGElement>,
    kind: "door" | "window",
    item: DoorSpec | WindowSpec,
  ) => {
    e.stopPropagation();
    setSelectedId(null);
    setSelectedOpening({ kind, id: item.id });
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingOpening({
      kind,
      id: item.id,
      wall: item.wall,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origOffset: item.offsetCm,
      widthCm: item.widthCm,
      snapshot: { room: structuredClone(room), pieces: pieces.map((p) => ({ ...p })) },
      moved: false,
    });
  };

  const handleOpeningPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!draggingOpening) return;
    const { dx, dy } = clientDeltaToCm(e.clientX - draggingOpening.startClientX, e.clientY - draggingOpening.startClientY);
    const delta = draggingOpening.wall === "left" || draggingOpening.wall === "right" ? dy : dx;
    if (Math.abs(delta) > 2) draggingOpening.moved = true;
    const span = draggingOpening.wall === "left" || draggingOpening.wall === "right" ? room.depthCm : room.widthCm;
    const nextOffset = Math.max(10, Math.min(span - draggingOpening.widthCm - 10, Math.round((draggingOpening.origOffset + delta) / 5) * 5));
    if (draggingOpening.kind === "door") {
      onRoomChange({
        ...room,
        doors: room.doors.map((d) => (d.id === draggingOpening.id ? { ...d, offsetCm: nextOffset } : d)),
      });
    } else {
      onRoomChange({
        ...room,
        windows: room.windows.map((w) => (w.id === draggingOpening.id ? { ...w, offsetCm: nextOffset } : w)),
      });
    }
  };

  const handleOpeningPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    if (!draggingOpening) return;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    if (draggingOpening.moved) pushHistory(draggingOpening.snapshot);
    setDraggingOpening(null);
  };

  // Piece actions
  const updateSelected = useCallback(
    (patch: Partial<FloorPiece>) => {
      if (!selectedId) return;
      setActiveAutoId(null);
      commitChange(
        room,
        pieces.map((p) => (p.id === selectedId ? clampPieceToRoom({ ...p, ...patch }, room, 5) : p)),
      );
    },
    [selectedId, pieces, room, commitChange],
  );

  const rotateSelected = useCallback(() => {
    if (!selectedPiece || selectedPiece.locked) return;
    const nextRot = ((selectedPiece.rotation + 90) % 360) as 0 | 90 | 180 | 270;
    const oldFp = pieceFootprint(selectedPiece);
    const nextFp = pieceFootprint({ ...selectedPiece, rotation: nextRot });
    const cx = selectedPiece.x + oldFp.w / 2;
    const cy = selectedPiece.y + oldFp.d / 2;
    updateSelected({ rotation: nextRot, x: cx - nextFp.w / 2, y: cy - nextFp.d / 2 });
  }, [selectedPiece, updateSelected]);

  const deleteSelected = useCallback(() => {
    if (!selectedId) return;
    setActiveAutoId(null);
    const remaining = pieces.filter((p) => p.id !== selectedId);
    commitChange(room, remaining);
    setSelectedId(remaining[remaining.length - 1]?.id ?? null);
  }, [selectedId, pieces, room, commitChange]);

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
    commitChange(room, [...pieces, copy]);
    setSelectedId(copy.id);
  };

  const addFromLibrary = (tpl: FurnitureTemplate) => {
    const placed = findOpenSpot(room, pieces, tpl.id);
    const next = placed.isFloorLayer ? [placed, ...pieces] : [...pieces, placed];
    commitChange(room, next);
    setSelectedOpening(null);
    setSelectedId(placed.id);
    setActiveAutoId(null);
  };

  // Multi-Door / Window / L-Shape Cutout Controls
  const addOpening = (kind: "door" | "window") => {
    if (kind === "door" && room.doors.length >= 3) return;
    if (kind === "window" && room.windows.length >= 3) return;
    const usedWalls = new Set((kind === "door" ? room.doors : room.windows).map((x) => x.wall));
    const wall = WALLS.find((w) => !usedWalls.has(w)) ?? (kind === "door" ? "bottom" : "right");
    const span = wall === "left" || wall === "right" ? room.depthCm : room.widthCm;
    const widthCm = kind === "door" ? 80 : Math.min(140, span - 40);
    const offsetCm = Math.max(15, Math.round((span - widthCm) / 2));
    const id = nextPieceId(kind === "door" ? "d" : "w");
    const nextRoom: RoomSpec =
      kind === "door"
        ? { ...room, doors: [...room.doors, { id, wall, offsetCm, widthCm }] }
        : { ...room, windows: [...room.windows, { id, wall, offsetCm, widthCm }] };
    commitChange(nextRoom, pieces);
    setSelectedId(null);
    setSelectedOpening({ kind, id });
  };

  const updateSelectedOpening = (patch: Partial<DoorSpec>) => {
    if (!selectedOpening || !activeOpeningObj) return;
    const nextWall = patch.wall ?? activeOpeningObj.wall;
    const span = nextWall === "left" || nextWall === "right" ? room.depthCm : room.widthCm;
    const nextW = Math.max(50, Math.min(span - 30, patch.widthCm ?? activeOpeningObj.widthCm));
    const nextOff = Math.max(10, Math.min(span - nextW - 10, patch.offsetCm ?? (patch.wall ? Math.round((span - nextW) / 2) : activeOpeningObj.offsetCm)));
    const nextRoom: RoomSpec =
      selectedOpening.kind === "door"
        ? { ...room, doors: room.doors.map((d) => (d.id === selectedOpening.id ? { ...d, wall: nextWall, widthCm: nextW, offsetCm: nextOff } : d)) }
        : { ...room, windows: room.windows.map((w) => (w.id === selectedOpening.id ? { ...w, wall: nextWall, widthCm: nextW, offsetCm: nextOff } : w)) };
    commitChange(nextRoom, pieces);
  };

  const removeSelectedOpening = () => {
    if (!selectedOpening) return;
    if (selectedOpening.kind === "door" && room.doors.length <= 1) return;
    const nextRoom: RoomSpec =
      selectedOpening.kind === "door"
        ? { ...room, doors: room.doors.filter((d) => d.id !== selectedOpening.id) }
        : { ...room, windows: room.windows.filter((w) => w.id !== selectedOpening.id) };
    commitChange(nextRoom, pieces);
    setSelectedOpening(null);
  };

  const toggleLShape = () => {
    const nextRoom: RoomSpec = room.cutout
      ? { ...room, cutout: null }
      : {
          ...room,
          cutout: {
            corner: "bottom-right",
            widthCm: Math.max(90, Math.round(room.widthCm * 0.3)),
            depthCm: Math.max(85, Math.round(room.depthCm * 0.32)),
          },
        };
    commitChange(nextRoom, pieces);
  };

  const cycleCutoutCorner = () => {
    if (!room.cutout) return;
    const nextCorner = CORNERS[(CORNERS.indexOf(room.cutout.corner) + 1) % CORNERS.length];
    commitChange({ ...room, cutout: { ...room.cutout, corner: nextCorner } }, pieces);
  };

  const runAutoArrange = () => {
    if (!pieces.length) return;
    pushHistory();
    const options = generateAutoLayouts(room, pieces);
    setAutoOptions(options);
    const best = [...options].sort((a, b) => b.score - a.score)[0] ?? options[0];
    setActiveAutoId(best.id);
    onPiecesChange(best.pieces);
  };

  const applyPreset = (presetId: string) => {
    const preset = ROOM_PRESETS.find((r) => r.id === presetId);
    if (!preset) return;
    const freshPieces = preset.pieces();
    setAutoOptions(null);
    setActiveAutoId(null);
    setSelectedOpening(null);
    commitChange(structuredClone(preset.room), freshPieces);
    setSelectedId(freshPieces.find((p) => !p.isFloorLayer)?.id ?? null);
  };

  const resizeRoom = (nextW: number, nextD: number) => {
    const w = Math.max(220, Math.min(800, Math.round(nextW)));
    const d = Math.max(200, Math.min(700, Math.round(nextD)));
    const clampOpenings = <T extends DoorSpec | WindowSpec>(list: T[]): T[] =>
      list.map((o) => {
        const span = o.wall === "left" || o.wall === "right" ? d : w;
        const widthCm = Math.min(o.widthCm, span - 30);
        return { ...o, widthCm, offsetCm: Math.max(10, Math.min(span - widthCm - 10, o.offsetCm)) };
      });
    const nextRoom: RoomSpec = {
      ...room,
      widthCm: w,
      depthCm: d,
      doors: clampOpenings(room.doors),
      windows: clampOpenings(room.windows),
      cutout: room.cutout
        ? { ...room.cutout, widthCm: Math.min(room.cutout.widthCm, w - 130), depthCm: Math.min(room.cutout.depthCm, d - 130) }
        : null,
    };
    commitChange(nextRoom, pieces.map((p) => clampPieceToRoom(p, nextRoom, 5)));
  };

  const sharePlanLink = () => {
    const encoded = encodePlanToHash({ v: 2, unit, room, pieces });
    if (!encoded) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}#plan=${encoded}`;
    try {
      window.history.replaceState(null, "", `#plan=${encoded}`);
    } catch { /* ignore */ }
    const done = () => {
      setShareStatus("Link copied!");
      setTimeout(() => setShareStatus(""), 2500);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareUrl).then(done, () => {
        setShareStatus("URL updated!");
        setTimeout(() => setShareStatus(""), 2500);
      });
    } else {
      done();
    }
  };

  const handleTraceUpload = (file: File | undefined | null) => {
    if (!file) return;
    if (traceUrl) URL.revokeObjectURL(traceUrl);
    setTraceUrl(URL.createObjectURL(file));
  };

  // Keyboard shortcuts: Ctrl+Z undo, Ctrl+Y / Ctrl+Shift+Z redo, R rotate, Arrows nudge, Del remove
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }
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
  }, [selectedPiece, rotateSelected, deleteSelected, updateSelected, undo, redo]);

  // Export architectural blueprint PNG directly from the SVG
  const exportBlueprintPng = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    // Remove external blob trace image from serialized SVG export to avoid tainted canvas
    clone.querySelectorAll(".fp-trace-img").forEach((n) => n.remove());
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
        `Room: ${formatRoomSpan(room.widthCm, unit)} × ${formatRoomSpan(room.depthCm, unit)}${room.cutout ? " (L-Shape)" : ""}  ·  Fit score: ${analysis.score}/100  ·  Open floor: ${analysis.openFloorPct}%  ·  ${pieces.length} pieces`,
        32,
        72,
      );
      ctx.drawImage(img, 32, headerH + 16, outW, outH);
      ctx.fillStyle = "#5B6A62";
      ctx.font = "400 14px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Drawn to scale from your entered dimensions. Double-check tight doorways before moving furniture.", 32, cv.height - 18);
      ctx.fillStyle = "#14533C";
      ctx.font = "700 15px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText("Made free at roomrefit.app", cv.width - 32, cv.height - 18);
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

  const floorPieces = useMemo(() => pieces.filter((p) => p.isFloorLayer), [pieces]);
  const solidPieces = useMemo(() => {
    const solids = pieces.filter((p) => !p.isFloorLayer && p.id !== selectedId);
    const sel = pieces.find((p) => !p.isFloorLayer && p.id === selectedId);
    return sel ? [...solids, sel] : solids;
  }, [pieces, selectedId]);

  const cz = cutoutRect(room);
  const scoreTone = analysis.score >= 85 ? "ok" : analysis.score >= 60 ? "warn" : "bad";

  return (
    <div className="fp-root">
      <input
        ref={traceFileRef}
        type="file"
        accept="image/*"
        className="rb-file"
        aria-label="Upload floorplan image to trace"
        onChange={(e) => {
          handleTraceUpload(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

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
                aria-pressed={room.type === pr.room.type && room.widthCm === pr.room.widthCm && room.depthCm === pr.room.depthCm && Boolean(room.cutout) === Boolean(pr.room.cutout)}
                onClick={() => applyPreset(pr.id)}
              >
                {pr.label}
              </button>
            ))}
          </div>
        </div>

        <div className="fp-tb-group fp-dims-group">
          <span className="fp-tb-label">Room</span>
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
          <button type="button" className={`fp-ghost-btn ${room.cutout ? "is-active" : ""}`} onClick={toggleLShape} title="Toggle L-shaped corner cutout">
            {room.cutout ? "L-Shape ✓" : "L-Shape"}
          </button>
          {room.cutout && (
            <button type="button" className="fp-ghost-btn" onClick={cycleCutoutCorner} title="Move L-shape corner">
              Corner: {room.cutout.corner}
            </button>
          )}
          <button type="button" className="fp-ghost-btn" onClick={() => addOpening("door")} disabled={room.doors.length >= 3} title="Add another door">
            + Door
          </button>
          <button type="button" className="fp-ghost-btn" onClick={() => addOpening("window")} disabled={room.windows.length >= 3} title="Add another window">
            + Window
          </button>
          <button type="button" className="fp-ghost-btn" onClick={() => traceFileRef.current?.click()} title="Upload floorplan photo to trace underneath">
            {traceUrl ? "Change trace" : "Trace floorplan"}
          </button>
          <button type="button" className="fp-ghost-btn" onClick={undo} disabled={!past.length} title="Undo (Ctrl+Z)">
            ↩ Undo
          </button>
          <button type="button" className="fp-ghost-btn" onClick={redo} disabled={!future.length} title="Redo (Ctrl+Y)">
            ↪ Redo
          </button>
          <button type="button" className="fp-auto-btn" onClick={runAutoArrange}>
            Auto-Arrange
          </button>
          <button type="button" className="fp-ghost-btn" onClick={sharePlanLink}>
            {shareStatus || "Share link"}
          </button>
          <button type="button" className="fp-ghost-btn" onClick={exportBlueprintPng}>
            {exportStatus || "Export PNG"}
          </button>
          <button
            type="button"
            className={`fp-ghost-btn ${plansOpen ? "is-active" : ""}`}
            onClick={() => setPlansOpen((o) => !o)}
            aria-expanded={plansOpen}
            title="Switch between multiple saved rooms"
          >
            My Rooms ({Math.max(1, savedPlans.length)})
          </button>
          {savedLocally && <span className="fp-saved-tag">Saved</span>}
        </div>
      </div>

      {/* Multi-Room Saved Plans Drawer */}
      {plansOpen && (
        <div className="fp-plans-drawer" role="region" aria-label="Saved room plans">
          <div className="fp-plans-head">
            <label className="fp-plan-rename">
              <span>Current room name</span>
              <input
                type="text"
                value={activePlanName}
                maxLength={40}
                onChange={(e) => onRenamePlan?.(e.target.value)}
                aria-label="Current room plan name"
              />
            </label>
            <div className="fp-plans-btns">
              <button type="button" className="fp-mini-btn" onClick={() => onCreateNewPlan?.("living")}>
                + New Living
              </button>
              <button type="button" className="fp-mini-btn" onClick={() => onCreateNewPlan?.("bedroom")}>
                + New Bedroom
              </button>
              <button type="button" className="fp-mini-btn" onClick={() => onCreateNewPlan?.("study")}>
                + New Office
              </button>
              <button type="button" className="fp-mini-btn" onClick={() => onDuplicatePlan?.()}>
                Duplicate
              </button>
            </div>
          </div>

          {savedPlans.length > 0 && (
            <div className="fp-plans-list">
              {savedPlans.map((entry) => (
                <div
                  key={entry.id}
                  className={`fp-plan-chip ${entry.id === activePlanId ? "is-current" : ""}`}
                >
                  <button
                    type="button"
                    className="fp-plan-select"
                    onClick={() => {
                      onSelectPlan?.(entry);
                      setPast([]);
                      setFuture([]);
                    }}
                  >
                    <strong>{entry.name}</strong>
                    <small>
                      {formatRoomSpan(entry.plan.room.widthCm, unit)} × {formatRoomSpan(entry.plan.room.depthCm, unit)} · {entry.plan.pieces.length} pcs
                    </small>
                  </button>
                  {savedPlans.length > 1 && (
                    <button
                      type="button"
                      className="fp-plan-del"
                      aria-label={`Delete ${entry.name}`}
                      onClick={() => onDeletePlan?.(entry.id)}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Floorplan Trace Opacity Bar (when a trace underlay is loaded) */}
      {traceUrl && (
        <div className="fp-trace-bar">
          <strong>Floorplan trace underlay</strong>
          <label className="fp-trace-slider">
            <span>Opacity {Math.round(traceOpacity * 100)}%</span>
            <input
              type="range"
              min={10}
              max={80}
              value={Math.round(traceOpacity * 100)}
              onChange={(e) => setTraceOpacity(Number(e.target.value) / 100)}
            />
          </label>
          <button
            type="button"
            className="fp-ghost-btn is-danger"
            onClick={() => {
              URL.revokeObjectURL(traceUrl);
              setTraceUrl(null);
            }}
          >
            Remove trace
          </button>
        </div>
      )}

      {/* Auto-Arrange Options Strip */}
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
          <button type="button" className="fp-ghost-btn" onClick={undo} disabled={!past.length}>
            Undo
          </button>
        </div>
      )}

      {/* Main 2-Column Studio Grid */}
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
              <p>Upload a room photo in AI Photo Redesign for Before/After visuals &amp; brush editing.</p>
              <button type="button" className="fp-ai-promo-btn" onClick={onSwitchToAi}>
                Open AI Photo Redesign →
              </button>
            </div>
          )}
        </aside>

        {/* Interactive Canvas + Live Metrics HUD + Selected Inspector */}
        <div className="fp-stage-col">
          <div className="fp-hud" aria-label="Live room clearance metrics">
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
              <span>Door swings ({room.doors.length})</span>
              <strong>{analysis.doorBlockedIds.size > 0 ? "Blocked" : "Clear"}</strong>
            </div>
          </div>

          <div className="fp-view-bar">
            <div className="fp-view-seg" role="group" aria-label="Planner view mode">
              <button
                type="button"
                className="fp-view-btn"
                aria-pressed={viewMode === "2d"}
                onClick={() => setViewMode("2d")}
              >
                2D Blueprint
              </button>
              <button
                type="button"
                className="fp-view-btn"
                aria-pressed={viewMode === "3d"}
                onClick={() => setViewMode("3d")}
              >
                3D Dollhouse Preview
              </button>
            </div>
            <span className="fp-view-room-tag">
              {activePlanName} · {formatRoomSpan(room.widthCm, unit)} × {formatRoomSpan(room.depthCm, unit)}
            </span>
          </div>

          <div className="fp-canvas-shell">
            {viewMode === "3d" ? (
              <Room3DPreview
                room={room}
                pieces={pieces}
                unit={unit}
                analysis={analysis}
                selectedId={selectedId}
                onSelectPiece={(pid) => {
                  setSelectedOpening(null);
                  setSelectedId(pid);
                }}
              />
            ) : (
              <>
                <svg
              ref={svgRef}
              className="fp-svg"
              viewBox={`${-margin} ${-margin} ${vbW} ${vbH}`}
              role="application"
              aria-label="Interactive to-scale 2D room floor plan. Drag furniture, doors, or windows to test clearances."
              onPointerDown={() => {
                setSelectedId(null);
                setSelectedOpening(null);
              }}
            >
              <defs>
                <pattern id="fp-grid-minor" width="25" height="25" patternUnits="userSpaceOnUse">
                  <path d="M 25 0 L 0 0 0 25" fill="none" stroke="#EFECE3" strokeWidth="0.9" />
                </pattern>
                <pattern id="fp-grid-major" width="100" height="100" patternUnits="userSpaceOnUse">
                  <rect width="100" height="100" fill="url(#fp-grid-minor)" />
                  <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#E2DDD0" strokeWidth="1.4" />
                </pattern>
                <pattern id="fp-cutout-hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="14" height="14" fill="#E6E3DA" />
                  <line x1="0" y1="0" x2="0" y2="14" stroke="#CCC7B9" strokeWidth="3" />
                </pattern>
              </defs>

              {/* Floor */}
              <rect x={0} y={0} width={room.widthCm} height={room.depthCm} fill="#FCFBF7" />
              <rect x={0} y={0} width={room.widthCm} height={room.depthCm} fill="url(#fp-grid-major)" />

              {/* Optional Semi-Transparent Trace Blueprint Underlay */}
              {traceUrl && (
                <image
                  className="fp-trace-img"
                  href={traceUrl}
                  x={0}
                  y={0}
                  width={room.widthCm}
                  height={room.depthCm}
                  preserveAspectRatio="xMidYMid meet"
                  opacity={traceOpacity}
                  pointerEvents="none"
                />
              )}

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

              {/* L-Shape Structural Wall Cutout */}
              {cz && (
                <g pointerEvents="none">
                  <rect x={cz.x} y={cz.y} width={cz.w} height={cz.d} fill="url(#fp-cutout-hatch)" stroke="#1F2B25" strokeWidth={6} />
                  <text x={cz.x + cz.w / 2} y={cz.y + cz.d / 2 + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="#5C635D">
                    Wall Cutout
                  </text>
                </g>
              )}

              {/* Floor Layer Pieces (Rugs render underneath door swings & furniture) */}
              {floorPieces.map((piece) => {
                const fp = pieceFootprint(piece);
                const isSelected = piece.id === selectedId;
                const cx = piece.x + fp.w / 2;
                const cy = piece.y + fp.d / 2;
                return (
                  <g
                    key={piece.id}
                    className={`fp-piece ${isSelected ? "is-selected" : ""} ${piece.locked ? "is-locked" : ""}`}
                    style={{ cursor: piece.locked ? "pointer" : draggingPiece?.id === piece.id ? "grabbing" : "grab" }}
                    onPointerDown={(e) => handlePiecePointerDown(e, piece)}
                    onPointerMove={handlePiecePointerMove}
                    onPointerUp={handlePiecePointerUp}
                  >
                    <g transform={`translate(${cx}, ${cy}) rotate(${piece.rotation}) translate(${-piece.w / 2}, ${-piece.d / 2})`}>
                      <PieceDetails piece={piece} />
                    </g>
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
                  </g>
                );
              })}

              {/* Draggable Windows & Doors */}
              {room.windows.map((win) => (
                <WindowGraphic
                  key={win.id}
                  room={room}
                  win={win}
                  selected={selectedOpening?.kind === "window" && selectedOpening.id === win.id}
                  onPointerDown={(e) => handleOpeningPointerDown(e, "window", win)}
                  onPointerMove={handleOpeningPointerMove}
                  onPointerUp={handleOpeningPointerUp}
                />
              ))}
              {room.doors.map((door) => (
                <DoorGraphic
                  key={door.id}
                  room={room}
                  door={door}
                  blocked={analysis.blockedDoorIds.has(door.id)}
                  selected={selectedOpening?.kind === "door" && selectedOpening.id === door.id}
                  onPointerDown={(e) => handleOpeningPointerDown(e, "door", door)}
                  onPointerMove={handleOpeningPointerMove}
                  onPointerUp={handleOpeningPointerUp}
                />
              ))}

              {/* Interactive Solid Furniture Pieces */}
              {solidPieces.map((piece) => {
                const fp = pieceFootprint(piece);
                const isSelected = piece.id === selectedId;
                const hasError =
                  analysis.collidingIds.has(piece.id) ||
                  analysis.doorBlockedIds.has(piece.id) ||
                  analysis.cutoutBlockedIds.has(piece.id);
                const hasWarn = analysis.windowBlockedIds.has(piece.id);
                const cx = piece.x + fp.w / 2;
                const cy = piece.y + fp.d / 2;
                let labelX = cx;
                let labelY = cy;
                if (piece.isLShape) {
                  if (piece.rotation === 0) labelY = piece.y + fp.d * 0.28;
                  else if (piece.rotation === 180) labelY = piece.y + fp.d * 0.72;
                  else if (piece.rotation === 90) labelX = piece.x + fp.w * 0.72;
                  else if (piece.rotation === 270) labelX = piece.x + fp.w * 0.28;
                }
                const shortDisplay =
                  piece.templateId === "plant" ? "Plant" : piece.templateId === "floor-lamp" ? "Lamp" : piece.name;
                const maxChars = Math.max(5, Math.floor(fp.w / 7.5));
                const labelText = shortDisplay.length > maxChars ? shortDisplay.slice(0, maxChars - 1).trimEnd() + "…" : shortDisplay;

                return (
                  <g
                    key={piece.id}
                    className={`fp-piece ${isSelected ? "is-selected" : ""} ${piece.locked ? "is-locked" : ""}`}
                    style={{ cursor: piece.locked ? "pointer" : draggingPiece?.id === piece.id ? "grabbing" : "grab" }}
                    onPointerDown={(e) => handlePiecePointerDown(e, piece)}
                    onPointerMove={handlePiecePointerMove}
                    onPointerUp={handlePiecePointerUp}
                  >
                    <g transform={`translate(${cx}, ${cy}) rotate(${piece.rotation}) translate(${-piece.w / 2}, ${-piece.d / 2})`}>
                      <PieceDetails piece={piece} />
                    </g>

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

                    <g pointerEvents="none">
                      <text
                        x={labelX}
                        y={labelY + (fp.d >= 52 ? -1 : 4)}
                        textAnchor="middle"
                        fontSize={fp.w < 58 ? 9.5 : 11.5}
                        fontWeight={700}
                        fill="#FFFFFF"
                        style={{ textShadow: "0 1px 2px rgba(0,0,0,0.45)" }}
                      >
                        {piece.locked ? `🔒 ${labelText}` : labelText}
                      </text>
                      {fp.d >= 52 && fp.w >= 65 && (
                        <text x={labelX} y={labelY + 13} textAnchor="middle" fontSize={9.5} fontWeight={600} fill="rgba(255,255,255,0.88)">
                          {formatDim(fp.w, unit)}×{formatDim(fp.d, unit)}
                        </text>
                      )}
                    </g>
                  </g>
                );
              })}

              {/* Real-Time Walkway Clearance Lines */}
              {analysis.clearances.map((line) => {
                const color = line.status === "tight" ? "#C83E2B" : line.status === "snug" ? "#B87A14" : "#14533C";
                const bg = line.status === "tight" ? "#FDEAE6" : line.status === "snug" ? "#FEF5DF" : "#E5F4EC";
                const mx = (line.x1 + line.x2) / 2;
                const my = (line.y1 + line.y2) / 2;
                const txt = formatDim(line.gapCm, unit);
                return (
                  <g key={line.id} pointerEvents="none">
                    <line x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} stroke={color} strokeWidth={2} strokeDasharray="4 3" />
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
            <p className="fp-canvas-tip">
              Drag furniture, doors, or windows along walls · Snaps automatically · Shortcuts: R rotate, Ctrl+Z undo, Arrows nudge, Del remove
            </p>
              </>
            )}
          </div>

          {/* Context-Sensitive Inspector Bar (Furniture OR Door/Window) */}
          {selectedPiece ? (
            <div className="fp-inspector" role="region" aria-label="Selected furniture controls">
              <div className="fp-insp-name">
                <strong>{selectedPiece.name}</strong>
                <span>{selectedPiece.locked ? "Locked" : "Movable"}</span>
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
          ) : selectedOpening && activeOpeningObj ? (
            <div className="fp-inspector" role="region" aria-label="Selected door or window controls">
              <div className="fp-insp-name">
                <strong>{selectedOpening.kind === "door" ? "Door" : "Window"}</strong>
                <span>Drag along wall or switch side</span>
              </div>
              <div className="fp-insp-dims">
                <label className="fp-dim-box">
                  <span>Width</span>
                  <input
                    type="number"
                    min={unit === "in" ? 20 : 50}
                    max={unit === "in" ? 120 : 300}
                    step={unit === "in" ? 2 : 5}
                    aria-label="Opening width"
                    value={unit === "in" ? Math.round(cmToIn(activeOpeningObj.widthCm)) : activeOpeningObj.widthCm}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isFinite(v) && v >= 20) updateSelectedOpening({ widthCm: unit === "in" ? Math.round(inToCm(v)) : Math.round(v) });
                    }}
                  />
                </label>
                <span className="fp-insp-unit">{unit}</span>
              </div>
              <div className="fp-insp-btns">
                {WALLS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    className={`fp-ghost-btn ${activeOpeningObj.wall === w ? "is-active" : ""}`}
                    onClick={() => updateSelectedOpening({ wall: w })}
                  >
                    {w}
                  </button>
                ))}
                {(selectedOpening.kind === "window" || room.doors.length > 1) && (
                  <button type="button" className="fp-ghost-btn is-danger" onClick={removeSelectedOpening}>
                    Remove
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="fp-inspector fp-inspector-idle">
              <span>Click any furniture piece, door, or window to resize, rotate, switch walls, lock, or remove it.</span>
            </div>
          )}

          {/* Live Geometry Alerts */}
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
