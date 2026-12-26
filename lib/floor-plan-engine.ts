// True to-scale 2D room layout physics, L-shape cutout geometry, multi-door/window
// clearance checking, constraint-aware auto-arrangement, and URL/localStorage persistence.
import { categoryOf, parseFurniture, type Category, type MeasureUnit, type RoomType } from "./room-engine";

export type WallSide = "top" | "bottom" | "left" | "right";
export type CornerId = "top-left" | "top-right" | "bottom-left" | "bottom-right";

export interface DoorSpec {
  id: string;
  wall: WallSide;
  /** Distance from the wall's start corner (top for left/right walls, left for top/bottom walls) in cm. */
  offsetCm: number;
  widthCm: number;
}

export interface WindowSpec {
  id: string;
  wall: WallSide;
  offsetCm: number;
  widthCm: number;
}

export interface CutoutSpec {
  corner: CornerId;
  widthCm: number;
  depthCm: number;
}

export interface RoomSpec {
  type: RoomType;
  widthCm: number;
  depthCm: number;
  doors: DoorSpec[];
  windows: WindowSpec[];
  cutout?: CutoutSpec | null;
}

export interface FurnitureTemplate {
  id: string;
  name: string;
  shortName: string;
  category: Category;
  group: "Seating" | "Tables" | "Storage" | "Bedroom & Decor";
  w: number; // cm
  d: number; // cm
  isFloorLayer?: boolean;
  isTall?: boolean;
  isLShape?: boolean;
  fill: string;
  stroke: string;
}

export interface FloorPiece {
  id: string;
  templateId: string;
  name: string;
  category: Category;
  x: number; // left edge cm
  y: number; // top edge cm
  w: number; // unrotated width cm
  d: number; // unrotated depth cm
  rotation: 0 | 90 | 180 | 270;
  locked?: boolean;
  isFloorLayer?: boolean;
  isTall?: boolean;
  isLShape?: boolean;
  fill: string;
  stroke: string;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  d: number;
}

export interface ClearanceLine {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  gapCm: number;
  minCm: number;
  label: string;
  status: "ok" | "snug" | "tight";
}

export interface FloorAnalysis {
  collisions: [string, string][];
  collidingIds: Set<string>;
  doorBlockedIds: Set<string>;
  blockedDoorIds: Set<string>;
  windowBlockedIds: Set<string>;
  cutoutBlockedIds: Set<string>;
  doorZones: { id: string; rect: Rect }[];
  windowZones: { id: string; rect: Rect }[];
  cutoutZone: Rect | null;
  clearances: ClearanceLine[];
  tightestGapCm: number | null;
  openFloorPct: number;
  score: number;
  issues: { severity: "error" | "warn" | "ok"; text: string }[];
}

export interface AutoLayoutOption {
  id: string;
  title: string;
  subtitle: string;
  pieces: FloorPiece[];
  score: number;
  tightestGapCm: number | null;
}

export const FURNITURE_TEMPLATES: FurnitureTemplate[] = [
  // Seating
  { id: "sofa-3", name: "Three-seat sofa", shortName: "Sofa", category: "sofa", group: "Seating", w: 210, d: 90, fill: "#3B6E5C", stroke: "#1B3F33" },
  { id: "sectional", name: "L-Sectional sofa", shortName: "Sectional", category: "sofa", group: "Seating", w: 240, d: 160, isLShape: true, fill: "#336151", stroke: "#17372C" },
  { id: "loveseat", name: "Loveseat", shortName: "Loveseat", category: "sofa", group: "Seating", w: 160, d: 88, fill: "#487B68", stroke: "#1E4537" },
  { id: "armchair", name: "Armchair", shortName: "Armchair", category: "chair", group: "Seating", w: 85, d: 85, fill: "#5C8976", stroke: "#24493A" },
  { id: "dining-chair", name: "Dining chair", shortName: "Chair", category: "chair", group: "Seating", w: 48, d: 50, fill: "#6D9685", stroke: "#2D5243" },
  { id: "office-chair", name: "Office chair", shortName: "Desk chair", category: "chair", group: "Seating", w: 62, d: 62, fill: "#506E7A", stroke: "#243740" },
  // Tables
  { id: "coffee-table", name: "Coffee table", shortName: "Coffee tbl", category: "table", group: "Tables", w: 115, d: 58, fill: "#C97A4A", stroke: "#7A3F1C" },
  { id: "side-table", name: "Side table", shortName: "Side tbl", category: "table", group: "Tables", w: 48, d: 48, fill: "#D49263", stroke: "#7E4A24" },
  { id: "desk", name: "Desk", shortName: "Desk", category: "table", group: "Tables", w: 130, d: 65, fill: "#B98052", stroke: "#694121" },
  { id: "dining-table", name: "Dining table", shortName: "Dining tbl", category: "table", group: "Tables", w: 150, d: 85, fill: "#BA7B4B", stroke: "#6A3D1B" },
  { id: "dining-set", name: "Dining set (4)", shortName: "Dining (4)", category: "table", group: "Tables", w: 155, d: 135, fill: "#B27446", stroke: "#653919" },
  // Storage & Media
  { id: "tv-stand", name: "TV stand", shortName: "TV stand", category: "tv", group: "Storage", w: 160, d: 42, fill: "#4D5D66", stroke: "#232D33" },
  { id: "bookcase", name: "Bookcase", shortName: "Bookcase", category: "storage", group: "Storage", w: 95, d: 35, isTall: true, fill: "#7C6E5B", stroke: "#42392D" },
  { id: "wardrobe", name: "Wardrobe", shortName: "Wardrobe", category: "storage", group: "Storage", w: 150, d: 60, isTall: true, fill: "#746858", stroke: "#3E362C" },
  { id: "dresser", name: "Dresser", shortName: "Dresser", category: "storage", group: "Storage", w: 115, d: 45, fill: "#8C7D68", stroke: "#4D4335" },
  { id: "nightstand", name: "Nightstand", shortName: "Nightstand", category: "storage", group: "Storage", w: 48, d: 42, fill: "#9B8B75", stroke: "#554B3C" },
  // Bedroom & Decor
  { id: "queen-bed", name: "Queen bed", shortName: "Queen bed", category: "bed", group: "Bedroom & Decor", w: 160, d: 205, fill: "#4C6A82", stroke: "#23394B" },
  { id: "single-bed", name: "Single bed", shortName: "Single bed", category: "bed", group: "Bedroom & Decor", w: 105, d: 200, fill: "#5A7891", stroke: "#284054" },
  { id: "rug", name: "Area rug", shortName: "Rug", category: "rug", group: "Bedroom & Decor", w: 230, d: 160, isFloorLayer: true, fill: "#E8DFC8", stroke: "#C2B596" },
  { id: "floor-lamp", name: "Floor lamp", shortName: "Lamp", category: "lamp", group: "Bedroom & Decor", w: 38, d: 38, fill: "#E3B847", stroke: "#8A6914" },
  { id: "plant", name: "Potted plant", shortName: "Plant", category: "plant", group: "Bedroom & Decor", w: 45, d: 45, fill: "#5C9A5E", stroke: "#28582A" },
];

export const TEMPLATE_BY_ID = Object.fromEntries(FURNITURE_TEMPLATES.map((t) => [t.id, t]));

let uidSeq = 1;
export function nextPieceId(prefix = "p"): string {
  return `${prefix}_${uidSeq++}`;
}

export function pieceFootprint(p: Pick<FloorPiece, "x" | "y" | "w" | "d" | "rotation">): Rect {
  const swapped = p.rotation === 90 || p.rotation === 270;
  return { x: p.x, y: p.y, w: swapped ? p.d : p.w, d: swapped ? p.w : p.d };
}

/** Exact solid sub-rectangles of a piece (handles L-shaped sectional cleanly so coffee tables tuck inside its inner nook!). */
export function pieceSolidRects(p: FloorPiece): Rect[] {
  const fp = pieceFootprint(p);
  if (!p.isLShape) return [fp];
  // Main backrest bar (depth ~90cm scaled) + chaise leg on right end (~90cm wide)
  const armDepth = Math.min(fp.d * 0.54, 92);
  const chaiseW = Math.min(fp.w * 0.4, 95);
  if (p.rotation === 0) {
    return [
      { x: fp.x, y: fp.y, w: fp.w, d: armDepth },
      { x: fp.x + fp.w - chaiseW, y: fp.y + armDepth, w: chaiseW, d: fp.d - armDepth },
    ];
  }
  if (p.rotation === 90) {
    const barW = Math.min(fp.w * 0.54, 92);
    const legD = Math.min(fp.d * 0.4, 95);
    return [
      { x: fp.x + fp.w - barW, y: fp.y, w: barW, d: fp.d },
      { x: fp.x, y: fp.y + fp.d - legD, w: fp.w - barW, d: legD },
    ];
  }
  if (p.rotation === 180) {
    return [
      { x: fp.x, y: fp.y + fp.d - armDepth, w: fp.w, d: armDepth },
      { x: fp.x, y: fp.y, w: chaiseW, d: fp.d - armDepth },
    ];
  }
  const barW = Math.min(fp.w * 0.54, 92);
  const legD = Math.min(fp.d * 0.4, 95);
  return [
    { x: fp.x, y: fp.y, w: barW, d: fp.d },
    { x: fp.x + barW, y: fp.y, w: fp.w - barW, d: legD },
  ];
}

export function createPieceFromTemplate(
  templateId: string,
  x: number,
  y: number,
  rotation: 0 | 90 | 180 | 270 = 0,
  overrides?: Partial<FloorPiece>,
): FloorPiece {
  const tpl = TEMPLATE_BY_ID[templateId] ?? FURNITURE_TEMPLATES[0];
  return {
    id: nextPieceId(tpl.id),
    templateId: tpl.id,
    name: tpl.name,
    category: tpl.category,
    x: Math.round(x),
    y: Math.round(y),
    w: tpl.w,
    d: tpl.d,
    rotation,
    isFloorLayer: tpl.isFloorLayer,
    isTall: tpl.isTall,
    isLShape: tpl.isLShape,
    fill: tpl.fill,
    stroke: tpl.stroke,
    ...overrides,
  };
}

export function cutoutRect(room: RoomSpec): Rect | null {
  const c = room.cutout;
  if (!c || c.widthCm <= 0 || c.depthCm <= 0) return null;
  const cw = Math.min(c.widthCm, room.widthCm - 120);
  const cd = Math.min(c.depthCm, room.depthCm - 120);
  if (cw <= 0 || cd <= 0) return null;
  if (c.corner === "top-left") return { x: 0, y: 0, w: cw, d: cd };
  if (c.corner === "top-right") return { x: room.widthCm - cw, y: 0, w: cw, d: cd };
  if (c.corner === "bottom-left") return { x: 0, y: room.depthCm - cd, w: cw, d: cd };
  return { x: room.widthCm - cw, y: room.depthCm - cd, w: cw, d: cd };
}

export function clampPieceToRoom(piece: FloorPiece, room: RoomSpec, snapCm = 5): FloorPiece {
  const fp = pieceFootprint(piece);
  let x = Math.round(piece.x / snapCm) * snapCm;
  let y = Math.round(piece.y / snapCm) * snapCm;
  // Soft magnetic snap to outer walls (and L-cutout edges) when within 12 cm
  const snapWall = 12;
  if (Math.abs(x) <= snapWall) x = 0;
  if (Math.abs(y) <= snapWall) y = 0;
  if (Math.abs(x + fp.w - room.widthCm) <= snapWall) x = room.widthCm - fp.w;
  if (Math.abs(y + fp.d - room.depthCm) <= snapWall) y = room.depthCm - fp.d;

  const cz = cutoutRect(room);
  if (cz) {
    if (Math.abs(x - (cz.x + cz.w)) <= snapWall) x = cz.x + cz.w;
    if (Math.abs(x + fp.w - cz.x) <= snapWall) x = cz.x - fp.w;
    if (Math.abs(y - (cz.y + cz.d)) <= snapWall) y = cz.y + cz.d;
    if (Math.abs(y + fp.d - cz.y) <= snapWall) y = cz.y - fp.d;
  }

  x = Math.max(0, Math.min(Math.max(0, room.widthCm - fp.w), x));
  y = Math.max(0, Math.min(Math.max(0, room.depthCm - fp.d), y));
  return { ...piece, x: Math.round(x), y: Math.round(y) };
}

export interface RoomPreset {
  id: string;
  label: string;
  room: RoomSpec;
  pieces: () => FloorPiece[];
}

export const ROOM_PRESETS: RoomPreset[] = [
  {
    id: "living",
    label: "Living room",
    room: {
      type: "living",
      widthCm: 420,
      depthCm: 340,
      doors: [{ id: "d1", wall: "left", offsetCm: 235, widthCm: 85 }],
      windows: [{ id: "w1", wall: "top", offsetCm: 115, widthCm: 185 }],
      cutout: null,
    },
    pieces: () => [
      createPieceFromTemplate("rug", 95, 75, 0),
      createPieceFromTemplate("sofa-3", 105, 18, 0),
      createPieceFromTemplate("coffee-table", 150, 140, 0),
      createPieceFromTemplate("armchair", 310, 145, 270),
      createPieceFromTemplate("tv-stand", 130, 295, 0),
      createPieceFromTemplate("side-table", 45, 22, 0),
      createPieceFromTemplate("plant", 355, 25, 0),
    ],
  },
  {
    id: "bedroom",
    label: "Bedroom",
    room: {
      type: "bedroom",
      widthCm: 380,
      depthCm: 330,
      doors: [{ id: "d1", wall: "bottom", offsetCm: 270, widthCm: 85 }],
      windows: [{ id: "w1", wall: "top", offsetCm: 100, widthCm: 170 }],
      cutout: null,
    },
    pieces: () => [
      createPieceFromTemplate("rug", 75, 75, 0),
      createPieceFromTemplate("queen-bed", 110, 10, 0),
      createPieceFromTemplate("nightstand", 52, 12, 0),
      createPieceFromTemplate("nightstand", 280, 12, 0),
      createPieceFromTemplate("wardrobe", 0, 170, 90),
      createPieceFromTemplate("dresser", 120, 285, 0),
    ],
  },
  {
    id: "study",
    label: "Home office",
    room: {
      type: "study",
      widthCm: 320,
      depthCm: 280,
      doors: [{ id: "d1", wall: "bottom", offsetCm: 215, widthCm: 80 }],
      windows: [{ id: "w1", wall: "top", offsetCm: 75, widthCm: 165 }],
      cutout: null,
    },
    pieces: () => [
      createPieceFromTemplate("desk", 95, 10, 0),
      createPieceFromTemplate("office-chair", 130, 90, 0),
      createPieceFromTemplate("bookcase", 0, 75, 90),
      createPieceFromTemplate("armchair", 225, 120, 270),
      createPieceFromTemplate("floor-lamp", 270, 20, 0),
      createPieceFromTemplate("plant", 15, 215, 0),
    ],
  },
  {
    id: "studio",
    label: "L-Shape Studio",
    room: {
      type: "studio",
      widthCm: 500,
      depthCm: 380,
      doors: [
        { id: "d1", wall: "left", offsetCm: 270, widthCm: 85 },
        { id: "d2", wall: "right", offsetCm: 35, widthCm: 80 },
      ],
      windows: [{ id: "w1", wall: "top", offsetCm: 140, widthCm: 200 }],
      cutout: { corner: "bottom-right", widthCm: 145, depthCm: 120 },
    },
    pieces: () => [
      createPieceFromTemplate("rug", 230, 70, 0),
      createPieceFromTemplate("single-bed", 15, 10, 0),
      createPieceFromTemplate("nightstand", 130, 12, 0),
      createPieceFromTemplate("loveseat", 240, 16, 0),
      createPieceFromTemplate("coffee-table", 258, 134, 0),
      createPieceFromTemplate("desk", 160, 310, 0),
      createPieceFromTemplate("office-chair", 195, 240, 180),
    ],
  },
];

export function doorClearanceRect(room: RoomSpec, door: DoorSpec): Rect {
  const { wall, offsetCm, widthCm } = door;
  const s = widthCm;
  if (wall === "left") return { x: 0, y: offsetCm, w: s, d: s };
  if (wall === "right") return { x: room.widthCm - s, y: offsetCm, w: s, d: s };
  if (wall === "top") return { x: offsetCm, y: 0, w: s, d: s };
  return { x: offsetCm, y: room.depthCm - s, w: s, d: s };
}

export function windowClearanceRect(room: RoomSpec, win: WindowSpec): Rect {
  const { wall, offsetCm, widthCm } = win;
  const depth = 45;
  if (wall === "top") return { x: offsetCm, y: 0, w: widthCm, d: depth };
  if (wall === "bottom") return { x: offsetCm, y: room.depthCm - depth, w: widthCm, d: depth };
  if (wall === "left") return { x: 0, y: offsetCm, w: depth, d: widthCm };
  return { x: room.widthCm - depth, y: offsetCm, w: depth, d: widthCm };
}

function rectsOverlap(a: Rect, b: Rect, pad = 0): boolean {
  return (
    a.x + pad < b.x + b.w &&
    a.x + a.w - pad > b.x &&
    a.y + pad < b.y + b.d &&
    a.y + a.d - pad > b.y
  );
}

function pieceOverlapsRect(piece: FloorPiece, rect: Rect, pad = 0): boolean {
  return pieceSolidRects(piece).some((sr) => rectsOverlap(sr, rect, pad));
}

function piecesOverlap(a: FloorPiece, b: FloorPiece, pad = 2): boolean {
  const ra = pieceSolidRects(a);
  const rb = pieceSolidRects(b);
  return ra.some((x) => rb.some((y) => rectsOverlap(x, y, pad)));
}

/** Orthogonal clearance between two non-overlapping rects if they share horizontal or vertical projection. */
function orthogonalGap(a: Rect, b: Rect): { gap: number; x1: number; y1: number; x2: number; y2: number } | null {
  const xOverlapStart = Math.max(a.x, b.x);
  const xOverlapEnd = Math.min(a.x + a.w, b.x + b.w);
  const yOverlapStart = Math.max(a.y, b.y);
  const yOverlapEnd = Math.min(a.y + a.d, b.y + b.d);

  if (xOverlapEnd - xOverlapStart >= 20) {
    const midX = (xOverlapStart + xOverlapEnd) / 2;
    if (b.y >= a.y + a.d) return { gap: b.y - (a.y + a.d), x1: midX, y1: a.y + a.d, x2: midX, y2: b.y };
    if (a.y >= b.y + b.d) return { gap: a.y - (b.y + b.d), x1: midX, y1: b.y + b.d, x2: midX, y2: a.y };
  }
  if (yOverlapEnd - yOverlapStart >= 20) {
    const midY = (yOverlapStart + yOverlapEnd) / 2;
    if (b.x >= a.x + a.w) return { gap: b.x - (a.x + a.w), x1: a.x + a.w, y1: midY, x2: b.x, y2: midY };
    if (a.x >= b.x + b.w) return { gap: a.x - (b.x + b.w), x1: b.x + b.w, y1: midY, x2: a.x, y2: midY };
  }
  return null;
}

export function formatDim(cm: number, unit: MeasureUnit): string {
  if (unit === "in") return `${Math.round(cm / 2.54)} in`;
  return `${Math.round(cm)} cm`;
}

export function formatRoomSpan(cm: number, unit: MeasureUnit): string {
  if (unit === "in") return `${(cm / 30.48).toFixed(1)} ft`;
  return `${(cm / 100).toFixed(2)} m`;
}

export function analyzeFloorPlan(room: RoomSpec, pieces: FloorPiece[]): FloorAnalysis {
  const solids = pieces.filter((p) => !p.isFloorLayer);
  const collisions: [string, string][] = [];
  const collidingIds = new Set<string>();

  for (let i = 0; i < solids.length; i++) {
    for (let j = i + 1; j < solids.length; j++) {
      if (piecesOverlap(solids[i], solids[j], 2)) {
        collisions.push([solids[i].id, solids[j].id]);
        collidingIds.add(solids[i].id);
        collidingIds.add(solids[j].id);
      }
    }
  }

  const doorZones = room.doors.map((d) => ({ id: d.id, rect: doorClearanceRect(room, d) }));
  const windowZones = room.windows.map((w) => ({ id: w.id, rect: windowClearanceRect(room, w) }));
  const cutoutZone = cutoutRect(room);

  const doorBlockedIds = new Set<string>();
  const blockedDoorIds = new Set<string>();
  const windowBlockedIds = new Set<string>();
  const cutoutBlockedIds = new Set<string>();

  for (const p of solids) {
    for (const dz of doorZones) {
      if (pieceOverlapsRect(p, dz.rect, 3)) {
        doorBlockedIds.add(p.id);
        blockedDoorIds.add(dz.id);
      }
    }
    if (p.isTall) {
      for (const wz of windowZones) {
        if (pieceOverlapsRect(p, wz.rect, 3)) windowBlockedIds.add(p.id);
      }
    }
    if (cutoutZone && pieceOverlapsRect(p, cutoutZone, 2)) {
      cutoutBlockedIds.add(p.id);
    }
  }

  // Compute real orthogonal clearance lines between primary solid furniture
  const candidates: ClearanceLine[] = [];
  for (let i = 0; i < solids.length; i++) {
    for (let j = i + 1; j < solids.length; j++) {
      const pA = solids[i];
      const pB = solids[j];
      const pairCats = new Set([pA.category, pB.category]);
      if (pairCats.has("plant") || pairCats.has("lamp")) continue;
      if ((pairCats.has("sofa") && pB.templateId === "side-table") || (pairCats.has("sofa") && pA.templateId === "side-table")) continue;
      if (pairCats.has("bed") && (pA.templateId === "nightstand" || pB.templateId === "nightstand")) continue;

      let bestGap: ReturnType<typeof orthogonalGap> = null;
      for (const ra of pieceSolidRects(pA)) {
        for (const rb of pieceSolidRects(pB)) {
          const g = orthogonalGap(ra, rb);
          if (g && (!bestGap || g.gap < bestGap.gap)) bestGap = g;
        }
      }
      if (!bestGap || bestGap.gap < 1 || bestGap.gap > 160) continue;
      if (pairCats.has("table") && pairCats.has("chair") && bestGap.gap < 35) continue;

      const isSofaCoffee = pairCats.has("sofa") && (pA.templateId === "coffee-table" || pB.templateId === "coffee-table");
      const minCm = isSofaCoffee ? 40 : 65;
      const snugCm = isSofaCoffee ? 50 : 80;
      const status: ClearanceLine["status"] = bestGap.gap < minCm ? "tight" : bestGap.gap < snugCm ? "snug" : "ok";

      candidates.push({
        id: `${pA.id}-${pB.id}`,
        x1: bestGap.x1,
        y1: bestGap.y1,
        x2: bestGap.x2,
        y2: bestGap.y2,
        gapCm: Math.round(bestGap.gap),
        minCm,
        label: `${pA.name} ↔ ${pB.name}`,
        status,
      });
    }
  }

  candidates.sort((a, b) => a.gapCm - b.gapCm);
  const clearances = candidates.slice(0, 4);
  const tightestGapCm = clearances.length ? clearances[0].gapCm : null;

  // Accurate open floor % across usable floor area (excluding L-shape structural cutout)
  const step = 10;
  const allSubRects = solids.flatMap(pieceSolidRects);
  let totalCells = 0;
  let occupiedCells = 0;
  for (let gx = step / 2; gx < room.widthCm; gx += step) {
    for (let gy = step / 2; gy < room.depthCm; gy += step) {
      if (cutoutZone && gx >= cutoutZone.x && gx <= cutoutZone.x + cutoutZone.w && gy >= cutoutZone.y && gy <= cutoutZone.y + cutoutZone.d) {
        continue;
      }
      totalCells++;
      for (const r of allSubRects) {
        if (gx >= r.x && gx <= r.x + r.w && gy >= r.y && gy <= r.y + r.d) {
          occupiedCells++;
          break;
        }
      }
    }
  }
  const openFloorPct = totalCells ? Math.max(0, Math.round(((totalCells - occupiedCells) / totalCells) * 100)) : 100;

  const issues: FloorAnalysis["issues"] = [];
  let score = 100;

  if (cutoutBlockedIds.size > 0) {
    score -= 30;
    const names = solids.filter((p) => cutoutBlockedIds.has(p.id)).map((p) => p.name);
    issues.push({
      severity: "error",
      text: `${names.join(", ")} overlaps the L-shape wall cutout — move it inside the usable floor area.`,
    });
  }
  if (collisions.length > 0) {
    score -= Math.min(45, collisions.length * 22);
    issues.push({
      severity: "error",
      text: `${collisions.length} overlapping furniture ${collisions.length === 1 ? "pair" : "pairs"} — drag pieces apart so they fit cleanly.`,
    });
  }
  if (doorBlockedIds.size > 0) {
    score -= 28;
    const names = solids.filter((p) => doorBlockedIds.has(p.id)).map((p) => p.name);
    issues.push({
      severity: "error",
      text: `Door swing blocked by ${names.join(", ")}. Clear the arc so doors open fully.`,
    });
  }
  if (windowBlockedIds.size > 0) {
    score -= 12;
    const names = solids.filter((p) => windowBlockedIds.has(p.id)).map((p) => p.name);
    issues.push({
      severity: "warn",
      text: `Tall storage (${names.join(", ")}) sits in front of a window and blocks daylight.`,
    });
  }
  const tightLines = clearances.filter((c) => c.status === "tight");
  if (tightLines.length > 0) {
    score -= Math.min(24, tightLines.length * 10);
    const worst = tightLines[0];
    issues.push({
      severity: "warn",
      text: `Tight squeeze (${worst.gapCm} cm) between ${worst.label} — aim for ${worst.minCm}+ cm.`,
    });
  }
  if (openFloorPct < 38) {
    score -= 10;
    issues.push({
      severity: "warn",
      text: `Only ${openFloorPct}% open floor space — consider moving a secondary piece out or downsizing.`,
    });
  }
  if (issues.length === 0) {
    issues.push({
      severity: "ok",
      text: `Clear walkways, unobstructed door swings, and ${openFloorPct}% open floor space.`,
    });
  }

  return {
    collisions,
    collidingIds,
    doorBlockedIds,
    blockedDoorIds,
    windowBlockedIds,
    cutoutBlockedIds,
    doorZones,
    windowZones,
    cutoutZone,
    clearances,
    tightestGapCm,
    openFloorPct,
    score: Math.max(10, Math.min(100, score)),
    issues,
  };
}

/** Find an unoccupied position in the room for a newly added piece. */
export function findOpenSpot(room: RoomSpec, pieces: FloorPiece[], templateId: string): FloorPiece {
  const sample = createPieceFromTemplate(templateId, 20, 20, 0);
  if (sample.isFloorLayer) {
    return clampPieceToRoom({ ...sample, x: (room.widthCm - sample.w) / 2, y: (room.depthCm - sample.d) / 2 }, room);
  }
  const dZones = room.doors.map((d) => doorClearanceRect(room, d));
  const cZone = cutoutRect(room);
  const existing = pieces.filter((p) => !p.isFloorLayer);

  for (let y = 15; y <= room.depthCm - sample.d; y += 20) {
    for (let x = 15; x <= room.widthCm - sample.w; x += 20) {
      const cand = clampPieceToRoom({ ...sample, x, y }, room);
      if (cZone && pieceOverlapsRect(cand, cZone, 0)) continue;
      if (dZones.some((dz) => pieceOverlapsRect(cand, dz, 0))) continue;
      if (!existing.some((other) => piecesOverlap(cand, other, -10))) return cand;
    }
  }
  return clampPieceToRoom({ ...sample, x: (room.widthCm - sample.w) / 2, y: (room.depthCm - sample.d) / 2 }, room);
}

/** Map detected/listed furniture names onto real to-scale pieces placed cleanly in the room. */
export function piecesFromFurnitureNames(room: RoomSpec, names: string[]): FloorPiece[] {
  const canonical = parseFurniture(names.join("\n"));
  const out: FloorPiece[] = [];
  const mapToTemplate = (name: string): string => {
    const lower = name.toLowerCase();
    if (lower.includes("sectional")) return "sectional";
    if (lower.includes("loveseat")) return "loveseat";
    if (lower.includes("sofa") || lower.includes("couch")) return "sofa-3";
    if (lower.includes("armchair")) return "armchair";
    if (lower.includes("office chair")) return "office-chair";
    if (lower.includes("chair")) return "dining-chair";
    if (lower.includes("coffee table")) return "coffee-table";
    if (lower.includes("side table")) return "side-table";
    if (lower.includes("dining set")) return "dining-set";
    if (lower.includes("dining table")) return "dining-table";
    if (lower.includes("desk")) return "desk";
    if (lower.includes("tv") || lower.includes("console")) return "tv-stand";
    if (lower.includes("wardrobe")) return "wardrobe";
    if (lower.includes("bookcase") || lower.includes("shelv")) return "bookcase";
    if (lower.includes("dresser")) return "dresser";
    if (lower.includes("nightstand")) return "nightstand";
    if (lower.includes("bed")) return "queen-bed";
    if (lower.includes("rug")) return "rug";
    if (lower.includes("lamp")) return "floor-lamp";
    if (lower.includes("plant")) return "plant";
    const cat = categoryOf(name);
    if (cat === "sofa") return "sofa-3";
    if (cat === "bed") return "queen-bed";
    if (cat === "chair") return "armchair";
    if (cat === "table") return "coffee-table";
    if (cat === "tv") return "tv-stand";
    if (cat === "storage") return "bookcase";
    if (cat === "rug") return "rug";
    if (cat === "lamp") return "floor-lamp";
    if (cat === "plant") return "plant";
    return "side-table";
  };

  for (const name of canonical) {
    const tplId = mapToTemplate(name);
    const placed = findOpenSpot(room, out, tplId);
    out.push({ ...placed, name });
  }
  const auto = generateAutoLayouts(room, out);
  return auto[0]?.pieces ?? out;
}

function placeWithoutCollision(
  piece: FloorPiece,
  room: RoomSpec,
  placed: FloorPiece[],
  preferredSlots: { x: number; y: number; rotation: 0 | 90 | 180 | 270 }[],
): FloorPiece {
  const dZones = room.doors.map((d) => doorClearanceRect(room, d));
  const wZones = room.windows.map((w) => windowClearanceRect(room, w));
  const cZone = cutoutRect(room);
  const solids = placed.filter((p) => !p.isFloorLayer);

  const isValid = (cand: FloorPiece, pad = 12, checkWindow = true) => {
    const fp = pieceFootprint(cand);
    if (fp.x < 0 || fp.y < 0 || fp.x + fp.w > room.widthCm || fp.y + fp.d > room.depthCm) return false;
    if (cZone && pieceOverlapsRect(cand, cZone, 0)) return false;
    if (dZones.some((dz) => pieceOverlapsRect(cand, dz, 0))) return false;
    if (checkWindow && cand.isTall && wZones.some((wz) => pieceOverlapsRect(cand, wz, 0))) return false;
    return !solids.some((other) => piecesOverlap(cand, other, -pad));
  };

  for (const slot of preferredSlots) {
    const cand = clampPieceToRoom({ ...piece, x: slot.x, y: slot.y, rotation: slot.rotation }, room);
    if (isValid(cand, 15, true)) return cand;
  }
  for (const slot of preferredSlots) {
    const cand = clampPieceToRoom({ ...piece, x: slot.x, y: slot.y, rotation: slot.rotation }, room);
    if (isValid(cand, 4, false)) return cand;
  }

  for (const rot of [0, 90, 180, 270] as const) {
    const fp = pieceFootprint({ ...piece, rotation: rot });
    for (let y = 0; y <= room.depthCm - fp.d; y += 20) {
      for (let x = 0; x <= room.widthCm - fp.w; x += 20) {
        const cand = clampPieceToRoom({ ...piece, x, y, rotation: rot }, room);
        if (isValid(cand, 10, true)) return cand;
      }
    }
  }
  return clampPieceToRoom(piece, room);
}

/** Generate 3 real, geometrically solved, non-overlapping layouts honoring locked pieces, multiple doors, and L-shape cutouts! */
export function generateAutoLayouts(room: RoomSpec, currentPieces: FloorPiece[]): AutoLayoutOption[] {
  const W = room.widthCm;
  const D = room.depthCm;
  const firstWin = room.windows[0];

  const solveStrategy = (strategy: "walkway" | "conversation" | "daylight"): FloorPiece[] => {
    const locked = currentPieces.filter((p) => p.locked).map((p) => ({ ...p }));
    const movable = currentPieces.filter((p) => !p.locked);
    const rugs = movable.filter((p) => p.isFloorLayer);
    const solids = movable.filter((p) => !p.isFloorLayer);

    const weight = (c: Category) =>
      c === "bed" ? 0 : c === "sofa" ? 1 : c === "tv" ? 2 : c === "storage" ? 3 : c === "table" ? 4 : c === "chair" ? 5 : 6;
    solids.sort((a, b) => weight(a.category) - weight(b.category) || b.w * b.d - a.w * a.d);

    const placed: FloorPiece[] = [...locked];
    const findAnchor = () => placed.find((p) => p.category === "sofa" || p.category === "bed");

    for (const piece of solids) {
      const slots: { x: number; y: number; rotation: 0 | 90 | 180 | 270 }[] = [];
      const anchor = findAnchor();
      const afp = anchor ? pieceFootprint(anchor) : null;

      if (piece.category === "sofa" || piece.category === "bed") {
        if (strategy === "walkway") {
          slots.push({ x: (W - piece.w) / 2, y: 0, rotation: 0 });
          slots.push({ x: W - piece.d, y: (D - piece.w) / 2, rotation: 90 });
          slots.push({ x: (W - piece.w) / 2, y: D - piece.d, rotation: 180 });
        } else if (strategy === "conversation") {
          slots.push({ x: W - piece.d, y: Math.max(15, (D - piece.w) / 2 - 15), rotation: 90 });
          slots.push({ x: (W - piece.w) / 2, y: 20, rotation: 0 });
          slots.push({ x: 0, y: 20, rotation: 270 });
        } else {
          slots.push({ x: 0, y: Math.max(10, (D - piece.w) / 2 - 20), rotation: 270 });
          slots.push({ x: W - piece.d, y: 15, rotation: 90 });
          slots.push({ x: (W - piece.w) / 2, y: D - piece.d, rotation: 180 });
        }
      } else if (piece.category === "tv") {
        if (afp && afp.y < D / 3) {
          slots.push({ x: afp.x + (afp.w - piece.w) / 2, y: D - piece.d, rotation: 0 });
        } else if (afp && afp.x > W / 2) {
          slots.push({ x: 0, y: afp.y + (afp.d - piece.w) / 2, rotation: 90 });
        } else if (afp && afp.x < W / 3) {
          slots.push({ x: W - piece.d, y: afp.y + (afp.d - piece.w) / 2, rotation: 90 });
        }
        slots.push({ x: (W - piece.w) / 2, y: D - piece.d, rotation: 0 });
        slots.push({ x: W - piece.d, y: (D - piece.w) / 2, rotation: 90 });
        slots.push({ x: (W - piece.w) / 2, y: 0, rotation: 0 });
      } else if (piece.templateId === "coffee-table") {
        if (afp && afp.y < D / 2) {
          slots.push({ x: afp.x + (afp.w - piece.w) / 2, y: afp.y + (anchor?.isLShape ? 96 : afp.d) + 45, rotation: 0 });
          slots.push({ x: afp.x + 15, y: afp.y + 100, rotation: 0 });
        } else if (afp) {
          slots.push({ x: afp.x - piece.d - 45, y: afp.y + (afp.d - piece.w) / 2, rotation: 90 });
        }
        slots.push({ x: (W - piece.w) / 2, y: (D - piece.d) / 2, rotation: 0 });
      } else if (piece.templateId === "desk") {
        if (strategy === "daylight" && firstWin && firstWin.wall === "top") {
          slots.push({ x: firstWin.offsetCm + (firstWin.widthCm - piece.w) / 2, y: 0, rotation: 0 });
        }
        slots.push({ x: W - piece.w - 15, y: 0, rotation: 0 });
        slots.push({ x: 0, y: 15, rotation: 90 });
        slots.push({ x: (W - piece.w) / 2, y: D - piece.d, rotation: 0 });
      } else if (piece.templateId === "side-table" || piece.templateId === "nightstand") {
        if (afp) {
          slots.push({ x: afp.x - piece.w - 10, y: afp.y + 5, rotation: 0 });
          slots.push({ x: afp.x + afp.w + 10, y: afp.y + 5, rotation: 0 });
        }
        slots.push({ x: 10, y: 10, rotation: 0 }, { x: W - piece.w - 10, y: 10, rotation: 0 });
      } else if (piece.category === "chair") {
        const desk = placed.find((p) => p.templateId === "desk");
        if (piece.templateId === "office-chair" && desk) {
          const dfp = pieceFootprint(desk);
          slots.push({ x: dfp.x + (dfp.w - piece.w) / 2, y: dfp.y + dfp.d + 15, rotation: 0 });
          slots.push({ x: dfp.x + (dfp.w - piece.w) / 2, y: dfp.y - piece.d - 15, rotation: 180 });
        }
        slots.push({ x: W - piece.w - 20, y: D - piece.d - 25, rotation: 270 });
        slots.push({ x: 20, y: 20, rotation: 0 });
      } else if (piece.category === "storage") {
        slots.push({ x: 0, y: 20, rotation: 90 });
        slots.push({ x: W - piece.d, y: D - piece.w - 20, rotation: 90 });
        slots.push({ x: 20, y: D - piece.d, rotation: 0 });
      } else {
        slots.push({ x: W - piece.w - 12, y: 12, rotation: 0 }, { x: 12, y: 12, rotation: 0 });
      }

      placed.push(placeWithoutCollision(piece, room, placed, slots));
    }

    const anchor = findAnchor();
    const afp = anchor ? pieceFootprint(anchor) : null;
    const placedRugs = rugs.map((rug) => {
      if (afp) {
        const cx = Math.max(0, Math.min(W - rug.w, afp.x + afp.w / 2 - rug.w / 2));
        const cy = Math.max(0, Math.min(D - rug.d, afp.y + afp.d / 2 - rug.d / 2 + (afp.y < D / 2 ? 35 : -35)));
        return clampPieceToRoom({ ...rug, x: cx, y: cy, rotation: 0 }, room);
      }
      return clampPieceToRoom({ ...rug, x: (W - rug.w) / 2, y: (D - rug.d) / 2, rotation: 0 }, room);
    });

    return [...placedRugs, ...placed];
  };

  const defs: { id: "walkway" | "conversation" | "daylight"; title: string; subtitle: string }[] = [
    { id: "walkway", title: "Open Walkway", subtitle: "Clears the direct path from the door" },
    { id: "conversation", title: "Grouped Zone", subtitle: "Pulls seating & tables into a cozy cluster" },
    { id: "daylight", title: "Daylight Flow", subtitle: "Opens the window wall for light & work" },
  ];

  return defs.map((def) => {
    const pieces = solveStrategy(def.id);
    const analysis = analyzeFloorPlan(room, pieces);
    return {
      id: def.id,
      title: def.title,
      subtitle: def.subtitle,
      pieces,
      score: analysis.score,
      tightestGapCm: analysis.tightestGapCm,
    };
  });
}

// ============================================================================
// Persistence: localStorage Auto-Save + Shareable URL Encoding (zero backend!)
// ============================================================================
export interface SavedFloorPlan {
  v: 2;
  unit: MeasureUnit;
  room: RoomSpec;
  pieces: FloorPiece[];
}

const STORAGE_KEY = "roomlayout_studio_plan_v2";

function isValidRoom(r: unknown): r is RoomSpec {
  if (!r || typeof r !== "object") return false;
  const o = r as Record<string, unknown>;
  return (
    typeof o.widthCm === "number" &&
    typeof o.depthCm === "number" &&
    Array.isArray(o.doors) &&
    Array.isArray(o.windows)
  );
}

export function encodePlanToHash(state: SavedFloorPlan): string {
  try {
    const json = JSON.stringify(state);
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  } catch {
    return "";
  }
}

export function decodePlanFromHash(encoded: string): SavedFloorPlan | null {
  try {
    const pad = encoded.length % 4 ? "=".repeat(4 - (encoded.length % 4)) : "";
    const b64 = encoded.replace(/-/g, "+").replace(/_/g, "/") + pad;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<SavedFloorPlan>;
    if (parsed.v !== 2 || !isValidRoom(parsed.room) || !Array.isArray(parsed.pieces)) return null;
    return {
      v: 2,
      unit: parsed.unit === "in" ? "in" : "cm",
      room: parsed.room,
      pieces: parsed.pieces,
    };
  } catch {
    return null;
  }
}

export function savePlanToLocal(state: SavedFloorPlan): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore private browsing quota errors */
  }
}

export function loadPlanFromLocal(): SavedFloorPlan | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedFloorPlan>;
    if (parsed.v !== 2 || !isValidRoom(parsed.room) || !Array.isArray(parsed.pieces)) return null;
    return {
      v: 2,
      unit: parsed.unit === "in" ? "in" : "cm",
      room: parsed.room,
      pieces: parsed.pieces,
    };
  } catch {
    return null;
  }
}

// Multi-Plan Local Workspace Manager (switch between Living Room, Bedroom, Studio, etc.)
export interface SavedRoomEntry {
  id: string;
  name: string;
  updatedAt: number;
  plan: SavedFloorPlan;
}

const MULTI_STORAGE_KEY = "roomlayout_saved_rooms_v1";

export function listSavedRoomPlans(): SavedRoomEntry[] {
  try {
    const raw = window.localStorage.getItem(MULTI_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (e): e is SavedRoomEntry =>
            Boolean(e) &&
            typeof e.id === "string" &&
            typeof e.name === "string" &&
            e.plan?.v === 2 &&
            isValidRoom(e.plan.room) &&
            Array.isArray(e.plan.pieces),
        );
      }
    }
    const legacy = loadPlanFromLocal();
    if (legacy) {
      const migrated: SavedRoomEntry[] = [
        { id: "room_default", name: "My Room Plan", updatedAt: Date.now(), plan: legacy },
      ];
      window.localStorage.setItem(MULTI_STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch {
    /* ignore storage errors */
  }
  return [];
}

export function upsertSavedRoomPlan(entry: SavedRoomEntry): SavedRoomEntry[] {
  try {
    const list = listSavedRoomPlans().filter((e) => e.id !== entry.id);
    const next = [entry, ...list].slice(0, 12);
    window.localStorage.setItem(MULTI_STORAGE_KEY, JSON.stringify(next));
    savePlanToLocal(entry.plan);
    return next;
  } catch {
    return [entry];
  }
}

export function deleteSavedRoomPlan(id: string): SavedRoomEntry[] {
  try {
    const next = listSavedRoomPlans().filter((e) => e.id !== id);
    window.localStorage.setItem(MULTI_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}
