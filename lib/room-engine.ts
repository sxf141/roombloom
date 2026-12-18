// 房间布局's own engine. Everything here runs in the browser on the visitor's
// device: a furniture catalogue with the common size ranges, a rule table that
// sorts each confirmed piece into 保留 or 挪动 with a reason, the measuring list
// in priority order, the zero-cost moves and what to buy at which size.

export type RoomType = "living" | "bedroom" | "study" | "studio";
export type Goal = "space" | "light" | "desk";
export type Constraint = "none" | "rental" | "buynothing";
export type Category = "sofa" | "bed" | "table" | "chair" | "storage" | "tv" | "lamp" | "plant" | "rug" | "other";
export type MeasureUnit = "cm" | "in";

export const ROOM_NAMES: Record<RoomType, string> = { living: "Living room", bedroom: "Bedroom", study: "Study", studio: "Studio" };
export const GOAL_NAMES: Record<Goal, string> = { space: "More walking space", light: "Better daylight", desk: "A work corner" };
export const CONSTRAINT_NAMES: Record<Constraint, string> = { none: "No restrictions", rental: "Renting: no drilling", buynothing: "No new furniture" };

export const QUICK_PIECES_BY_ROOM: Record<RoomType, string[]> = {
  living: ["Three-seat sofa", "Coffee table", "TV stand", "Armchair", "Side table", "Rug", "Floor lamp", "Potted plant", "Bookcase"],
  bedroom: ["Bed", "Nightstand", "Wardrobe", "Dresser", "Desk", "Dressing table", "Rug", "Floor lamp", "Armchair"],
  study: ["Desk", "Office chair", "Bookcase", "Shelving unit", "Floor lamp", "Side table", "Armchair", "Potted plant"],
  studio: ["Bed", "Loveseat", "Coffee table", "Desk", "Dining table", "Wardrobe", "Shelving unit", "Rug", "TV stand"],
};

export function cmToIn(cm: number): number {
  return Math.round((cm / 2.54) * 10) / 10;
}

export function inToCm(inches: number): number {
  return Math.round(inches * 2.54 * 10) / 10;
}

export function formatLength(cm: number, unit: MeasureUnit): string {
  if (unit === "in") return `${Math.round(cm / 2.54)} in`;
  return `${Math.round(cm)} cm`;
}

/** Convert cm / m dimension strings in reference copy to inches / feet when imperial is selected. */
export function formatRangeForUnit(text: string, unit: MeasureUnit): string {
  if (unit === "cm") return text;
  const toIn = (n: number) => Math.round(n / 2.54);
  const toFt = (n: number) => Math.round(n * 3.28084 * 10) / 10;
  return text
    // 1) "1.6 × 2.3 m" or "2 × 3 m" -> feet
    .replace(/(\d+(?:\.\d+)?)\s*×\s*(\d+(?:\.\d+)?)\s*m\b/g, (_, a, b) => `${toFt(Number(a))} × ${toFt(Number(b))} ft`)
    // 2) "3.6–5 m" or "3–6 m" -> feet
    .replace(/(\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)\s*m\b/g, (_, a, b) => `${toFt(Number(a))}–${toFt(Number(b))} ft`)
    // 3) "75–120 cm" -> inches (consumes "cm" so the upper bound is never converted twice)
    .replace(/(\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)\s*cm\b/g, (_, a, b) => `${toIn(Number(a))}–${toIn(Number(b))} in`)
    // 4) "L 180–240 × D 85–100 × ..." (ranges preceding "×")
    .replace(/(\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)(?=\s*×)/g, (_, a, b) => `${toIn(Number(a))}–${toIn(Number(b))}`)
    // 5) single numbers followed directly by cm, e.g. "200 cm"
    .replace(/(\d+(?:\.\d+)?)\s*cm\b/g, (_, a) => `${toIn(Number(a))} in`);
}

export interface Size {
  label: string; // shown to the visitor
  depth?: [number, number]; // cm, front-to-back when it matters for the aisle
  width?: [number, number];
}

export interface CatalogueEntry {
  name: string;
  category: Category;
  size: Size;
  keyMeasure: string; // the one measurement that decides whether this piece stays
  aisle: number; // cm of walkway it needs in front
}

const S = (label: string, depth: [number, number], width: [number, number]): Size => ({ label, depth, width });

/** Common ranges for flat-pack and standard furniture sold in cm. */
export const CATALOGUE: Record<string, CatalogueEntry> = {
  "Three-seat sofa": { name: "Three-seat sofa", category: "sofa", size: S("L 180–240 × D 85–100 × H 75–90 cm", [85, 100], [180, 240]), keyMeasure: "Sofa front to opposite wall or TV stand", aisle: 80 },
  "Loveseat": { name: "Loveseat", category: "sofa", size: S("L 140–180 × D 85–95 × H 75–90 cm", [85, 95], [140, 180]), keyMeasure: "Sofa front to opposite wall or TV stand", aisle: 80 },
  "Armchair": { name: "Armchair", category: "sofa", size: S("W 75–95 × D 80–95 × H 75–90 cm", [80, 95], [75, 95]), keyMeasure: "Seat front to nearest piece", aisle: 60 },
  "Coffee table": { name: "Coffee table", category: "table", size: S("L 90–130 × W 45–60 × H 40–45 cm", [45, 60], [90, 130]), keyMeasure: "Table edge to sofa front", aisle: 40 },
  "Side table": { name: "Side table", category: "table", size: S("Side 40–50 × H 50–60 cm", [40, 50], [40, 50]), keyMeasure: "Table edge to sofa arm", aisle: 0 },
  "Dining table": { name: "Dining table", category: "table", size: S("L 120–180 × W 70–90 × H 74–76 cm", [70, 90], [120, 180]), keyMeasure: "Table edge to nearest obstruction", aisle: 75 },
  "Desk": { name: "Desk", category: "table", size: S("L 100–140 × W 50–70 × H 73–76 cm", [50, 70], [100, 140]), keyMeasure: "Desk edge to wall behind chair", aisle: 90 },
  "Dressing table": { name: "Dressing table", category: "table", size: S("L 80–120 × W 40–50 × H 72–76 cm", [40, 50], [80, 120]), keyMeasure: "Pulled-out stool to bed", aisle: 70 },
  "Bed": { name: "Bed", category: "bed", size: S("Double: 150–180 cm wide × 200 cm long; single: 90–120 cm wide", [190, 212], [90, 190]), keyMeasure: "Bed edge to wall or wardrobe", aisle: 60 },
  "Nightstand": { name: "Nightstand", category: "storage", size: S("W 40–50 × D 35–45 × H 45–55 cm", [35, 45], [40, 50]), keyMeasure: "Outer edge to wall", aisle: 0 },
  "Wardrobe": { name: "Wardrobe", category: "storage", size: S("D 55–60 × W 80–200 × H 180–230 cm", [55, 60], [80, 200]), keyMeasure: "Depth with doors or drawers open", aisle: 90 },
  "Bookcase": { name: "Bookcase", category: "storage", size: S("D 30–40 × W 60–120 × H 120–200 cm", [30, 40], [60, 120]), keyMeasure: "Walkway in front of doors", aisle: 60 },
  "Shelving unit": { name: "Shelving unit", category: "storage", size: S("D 24–35 × W 60–90 × H 120–180 cm", [24, 35], [60, 90]), keyMeasure: "Walkway in front of shelves", aisle: 50 },
  "TV stand": { name: "TV stand", category: "tv", size: S("L 120–200 × D 35–45 × H 40–50 cm", [35, 45], [120, 200]), keyMeasure: "Stand front to sofa front", aisle: 0 },
  "TV": { name: "TV", category: "tv", size: S("43–75 in diagonal; about 95–166 cm wide", [8, 30], [95, 166]), keyMeasure: "Screen to seated eye position", aisle: 0 },
  "Dining chair": { name: "Dining chair", category: "chair", size: S("W 42–48 × D 45–55 × H 80–95 cm", [45, 55], [42, 48]), keyMeasure: "Pulled-out chair to nearest piece", aisle: 60 },
  "Office chair": { name: "Office chair", category: "chair", size: S("Seat: 45–55 cm wide × 45–55 cm deep, on casters", [45, 55], [45, 55]), keyMeasure: "Chair back to wall when pulled out", aisle: 80 },
  "Dresser": { name: "Dresser", category: "storage", size: S("D 40–45 × W 60–120 × H 75–110 cm", [40, 45], [60, 120]), keyMeasure: "Depth with drawer fully extended", aisle: 90 },
  "Shoe cabinet": { name: "Shoe cabinet", category: "storage", size: S("D 30–35 × W 60–120 × H 90–110 cm", [30, 35], [60, 120]), keyMeasure: "Cabinet front to door swing", aisle: 75 },
  "Potted plant": { name: "Potted plant", category: "plant", size: S("Pot: 20–60 cm across; floor plants: 100–180 cm tall", [20, 60], [20, 60]), keyMeasure: "Pot edge to walkway", aisle: 0 },
  "Rug": { name: "Rug", category: "rug", size: S("Often 1.6 × 2.3 m or 2 × 3 m", [160, 300], [160, 300]), keyMeasure: "Rug edge to doorway or wall", aisle: 0 },
  "Floor lamp": { name: "Floor lamp", category: "lamp", size: S("Base: 25–35 cm across; height: 150–180 cm", [25, 35], [25, 35]), keyMeasure: "Lampshade to nearest piece", aisle: 0 },
};

const ALIASES: Record<string, string> = {
  "三人沙发": "Three-seat sofa", "双人沙发": "Loveseat", "单人沙发": "Armchair", "茶几": "Coffee table", "边几": "Side table", "餐桌": "Dining table", "书桌": "Desk", "梳妆台": "Dressing table", "床": "Bed", "床头柜": "Nightstand", "衣柜": "Wardrobe", "书柜": "Bookcase", "书架": "Shelving unit", "电视柜": "TV stand", "电视": "TV", "餐椅": "Dining chair", "办公椅": "Office chair", "斗柜": "Dresser", "鞋柜": "Shoe cabinet", "植物盆栽": "Potted plant", "地毯": "Rug", "落地灯": "Floor lamp",
  "sectional": "Three-seat sofa", "sectional sofa": "Three-seat sofa", "sofa": "Three-seat sofa", "couch": "Three-seat sofa", "settee": "Loveseat", "recliner": "Armchair", "accent chair": "Armchair", "lounge chair": "Armchair", "club chair": "Armchair", "armchair": "Armchair",
  "end table": "Side table", "bedside table": "Nightstand", "night table": "Nightstand", "console table": "Side table", "kitchen table": "Dining table", "standing desk": "Desk", "computer desk": "Desk", "writing desk": "Desk", "vanity": "Dressing table", "vanity table": "Dressing table",
  "queen bed": "Bed", "king bed": "Bed", "twin bed": "Bed", "full bed": "Bed", "double bed": "Bed", "bunk bed": "Bed", "daybed": "Bed", "futon": "Loveseat",
  "closet": "Wardrobe", "armoire": "Wardrobe", "chest of drawers": "Dresser", "bureau": "Dresser", "sideboard": "Dresser", "credenza": "TV stand", "media console": "TV stand", "tv console": "TV stand", "entertainment center": "TV stand", "bookshelf": "Bookcase", "shelf": "Shelving unit", "shelves": "Shelving unit", "cabinet": "Dresser", "shoe rack": "Shoe cabinet",
  "television": "TV", "chair": "Dining chair", "desk chair": "Office chair", "swivel chair": "Office chair", "ottoman": "Side table", "stool": "Dining chair", "bench": "Dining chair",
  "lamp": "Floor lamp", "standing lamp": "Floor lamp", "plant": "Potted plant", "houseplant": "Potted plant", "area rug": "Rug", "carpet": "Rug", "runner": "Rug",
  沙发: "Three-seat sofa", 大沙发: "Three-seat sofa", 双人床: "Bed", 单人床: "Bed", 桌子: "Dining table", 电脑桌: "Desk",
  柜子: "Dresser", 置物架: "Shelving unit", 展示架: "Shelving unit", 绿植: "Potted plant", 盆栽: "Potted plant", 植物: "Potted plant",
  椅子: "Dining chair", 凳子: "Dining chair", 边桌: "Side table", 角几: "Side table", 茶桌: "Coffee table", 电视墙: "TV stand",
};

/** COCO class → catalogue name. Classes that are not furniture are left out. */
export const COCO_TO_FURNITURE: Record<string, string> = {
  couch: "Three-seat sofa", bed: "Bed", "dining table": "Dining table", chair: "Dining chair", "potted plant": "Potted plant", tv: "TV",
  refrigerator: "Refrigerator", vase: "Vase", laptop: "Laptop", microwave: "Microwave", keyboard: "Keyboard",
};

/** One line, comma or 、 of the visitor's list → names, in order, without repeats. */
export function parseFurniture(text: string, preserveNames = false): string[] {
  const out: string[] = [];
  const names = Object.keys(CATALOGUE);
  names.sort((a, b) => b.length - a.length);
  for (const raw of text.split(/[\n,，、;；]+/)) {
    const token = raw.trim().replace(/^\d+[.、)）]\s*/, "");
    if (!token) continue;
    let name = token;
    const hit = names.find((n) => token.toLowerCase().includes(n.toLowerCase()))
      ?? Object.keys(ALIASES).sort((a, b) => b.length - a.length).find((a) => token.toLowerCase().includes(a.toLowerCase()));
    if (hit && !preserveNames) name = CATALOGUE[hit] ? hit : ALIASES[hit];
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

export function categoryOf(name: string): Category {
  if (CATALOGUE[name]) return CATALOGUE[name].category;
  if (/sofa|couch|sectional|loveseat|recliner|settee|futon|daybed|沙发|坐榻/i.test(name)) return "sofa";
  if (/\bbed\b|mattress|crib|bunk|床/i.test(name)) return "bed";
  if (/chair|stool|bench|ottoman|pouf|seat|椅|凳/i.test(name)) return "chair";
  if (/\btv\b|television|media\s*console|entertainment\s*center|monitor|screen|电视|投影|屏/i.test(name)) return "tv";
  if (/lamp|light|sconce|chandelier|灯/i.test(name)) return "lamp";
  if (/plant|tree|fern|monstera|palm|ficus|植物|花/i.test(name)) return "plant";
  if (/rug|carpet|runner|\bmat\b|毯/i.test(name)) return "rug";
  if (/wardrobe|closet|armoire|dresser|bookcase|bookshelf|shelf|shelving|cabinet|sideboard|credenza|nightstand|chest|rack|storage|drawer|柜|架|箱/i.test(name)) return "storage";
  if (/table|desk|vanity|console|island|counter|桌|几/i.test(name)) return "table";
  return "other";
}

const sizeOf = (name: string): Size =>
  CATALOGUE[name]?.size ?? (() => {
    const c = categoryOf(name);
    const base = Object.values(CATALOGUE).find((e) => e.category === c) ?? CATALOGUE["Side table"];
    return { ...base.size, label: `${base.size.label} (estimate for a similar piece)` };
  })();

export interface Item { name: string; category: Category; size: Size; keyMeasure: string; custom: boolean }

export function toItems(names: string[]): Item[] {
  return names.map((name) => {
    const entry = CATALOGUE[name];
    return {
      name,
      category: entry?.category ?? categoryOf(name),
      size: entry?.size ?? sizeOf(name),
      keyMeasure: entry?.keyMeasure ?? `Distance from ${name} to walls and walkways`,
      custom: !entry,
    };
  });
}

export interface AdviceLine { name: string; reason: string; action?: string }
export interface KeepMove { keep: AdviceLine[]; move: AdviceLine[] }

function reason(item: Item, room: RoomType, goal: Goal, constraint: Constraint): { keep: boolean; reason: string } {
  const c = item.category;
  if (constraint === "rental") {
    if (c === "tv") return { keep: true, reason: "Use the existing TV stand or mounting point rather than drilling new holes." };
    if (c === "storage" || c === "lamp") return { keep: true, reason: "Keep this piece where it is if the walkway is clear." };
  }
  if (constraint === "buynothing" && (c === "chair" || c === "table")) {
    return { keep: true, reason: "Reuse your table and chairs. Try a different arrangement first." };
  }
  switch (goal) {
    case "space": {
      if (c === "sofa") return { keep: true, reason: "Use the sofa as a fixed point. Try the smaller pieces around it first." };
      if (c === "table" || c === "chair") return { keep: false, reason: "Move this piece out of the main route and test the walk again." };
      if (c === "rug") return { keep: false, reason: "Try rolling up the rug to see if the continuous floor feels more open." };
      if (c === "plant" || c === "lamp") return { keep: false, reason: "Try a corner outside the main walking route." };
      return { keep: true, reason: "Leave it in place if the path past it is already clear." };
    }
    case "light": {
      if (c === "storage" || c === "tv") return { keep: false, reason: "Try an interior wall so daylight reaches farther into the room." };
      if (c === "sofa") return { keep: true, reason: "Keep the seats on the brighter side without blocking the window." };
      if (c === "plant") return { keep: false, reason: "Try the side of the window rather than directly in front of the glass." };
      return { keep: true, reason: "If it sits below the sill, leave it where it is." };
    }
    case "desk": {
      if (item.name === "Desk" || c === "chair" && item.name === "Office chair") return { keep: false, reason: "Move the desk and chair together. Check the window for screen glare." };
      if (c === "table") return { keep: false, reason: "Try it against the wall as a work surface." };
      if (c === "chair") return { keep: false, reason: "Pull the chair up to the work surface and test the space behind it." };
      if (c === "storage") return { keep: true, reason: "Use this storage for cables and papers to keep the worktop clear." };
      return { keep: true, reason: "Leave it in place unless it blocks the work corner." };
    }
  }
}

export function keepMove(items: Item[], room: RoomType, goal: Goal, constraint: Constraint): KeepMove {
  const out: KeepMove = { keep: [], move: [] };
  for (const item of items) {
    const r = reason(item, room, goal, constraint);
    if (r.keep) out.keep.push({ name: item.name, reason: r.reason });
    else out.move.push({ name: item.name, reason: r.reason });
  }
  return out;
}

export interface MeasureRow {
  id: string;
  what: string; // what to measure
  where: string; // from where to where
  range: string; // common range, cm
  priority: 1 | 2 | 3;
  decides: string; // what the number decides
  min?: number; // cm, below which the aisle is tight
}

export function measureList(items: Item[], room: RoomType, goal: Goal): MeasureRow[] {
  const rows: MeasureRow[] = [];
  const big = items.find((i) => i.category === "bed") ?? items.find((i) => i.category === "sofa") ?? items[0];
  const roomName = ROOM_NAMES[room];
  if (big) rows.push({ id: "main", what: `${big.name}: width and depth`, where: "Measure across the widest part and from the wall to the front edge.", range: big.size.label, priority: 1, decides: "Check whether this piece fits in either orientation." });
  if (room !== "studio") rows.push({ id: "aisle", what: `Walkway past the ${big?.name.toLowerCase() ?? "largest piece"}`, where: "Measure from its front edge to the opposite wall or cabinet.", range: `${big?.category === "bed" ? "60" : "75"}–120 cm`, priority: 1, decides: "Check the narrowest point on your usual route.", min: 60 });
  if (room === "bedroom") rows.push({ id: "bedside", what: "Space beside and beyond the bed", where: "Measure from the mattress edge to the nearest obstruction.", range: "60–90 cm", priority: 1, decides: "Open the wardrobe and try getting out of bed.", min: 55 });
  if (room === "study" || goal === "desk") rows.push({ id: "deskback", what: "Chair pullback space", where: "Measure from the front of the desk to the wall behind the chair.", range: "90–120 cm", priority: 1, decides: "Pull the chair back and try standing up.", min: 90 });
  for (const piece of items.filter(i => i.category === "storage").slice(0,2)) rows.push({ id: `open-${piece.name}`, what: `${piece.name}: opening depth`, where: "Open the door or drawer fully and measure how far it projects.", range: piece.size.label, priority: 2, decides: "Check that you can still reach inside." });
  const door = items.find(i => i.name === "Shoe cabinet" || i.category === "chair");
  if (door) rows.push({ id: "door", what: `Clearance between the door and ${door.name.toLowerCase()}`, where: "Measure to the closest point in the door swing.", range: "75–100 cm", priority: 2, decides: "Test the door with someone walking through.", min: 75 });
  rows.push({ id: "room", what: `${roomName}: length and width`, where: "Measure along two adjacent walls at floor level.", range: room === "studio" ? "3.6–5 m" : "3–6 m", priority: 3, decides: "Use your actual dimensions to check the arrangement." });
  if (room === "studio") rows.push({ id: "zone", what: "Space between living and sleeping areas", where: "Measure from the bed to the nearest seat or table.", range: "80–120 cm", priority: 2, decides: "Test whether a divider would leave room to pass." });
  return rows;
}

export interface MeasureFeedback {
  id: string;
  what: string;
  valueCm: number;
  status: "tight" | "ok";
  badge: string;
  text: string;
}

/** Structured feedback for each entered measurement (values always in cm internally). */
export function measureFeedback(rows: MeasureRow[], measuresCm: Record<string, number>, unit: MeasureUnit = "cm"): MeasureFeedback[] {
  const out: MeasureFeedback[] = [];
  for (const r of rows) {
    const v = measuresCm[r.id];
    if (v === undefined || Number.isNaN(v)) continue;
    const shown = formatLength(v, unit);
    if (r.min !== undefined && v < r.min) {
      const target = formatLength(r.min, unit);
      out.push({
        id: r.id,
        what: r.what,
        valueCm: v,
        status: "tight",
        badge: `Tight (< ${target})`,
        text: `${r.what}: ${shown} is tight (aim for at least ${target}). Try moving a smaller piece out of the way. ${r.decides}`,
      });
    } else {
      out.push({
        id: r.id,
        what: r.what,
        valueCm: v,
        status: "ok",
        badge: r.min !== undefined ? "Clearance OK" : "Recorded",
        text: `${r.what}: ${shown} recorded. ${r.decides}`,
      });
    }
  }
  return out;
}

/** What a filled-in measurement changes. */
export function measureNotes(rows: MeasureRow[], measuresCm: Record<string, number>, unit: MeasureUnit = "cm"): string[] {
  return measureFeedback(rows, measuresCm, unit).map((f) => f.text);
}

export function zeroCost(items: Item[], room: RoomType, goal: Goal, constraint: Constraint): string[] {
  const out: string[] = [];
  const has = (c: Category) => items.some((i) => i.category === c);
  if (goal === "space") {
    if (has("table")) out.push("Try the table beside the seating instead of in the walkway.");
    if (has("chair")) out.push("Push unused chairs under the table and test the route again.");
    if (has("rug")) out.push("Roll up the rug temporarily to see how the continuous floor feels.");
    out.push("Walk from the doorway to your usual seat. Move the first obstacle and try again.");
  } else if (goal === "light") {
    if (has("storage")) out.push("Try tall storage against an interior wall so it does not shade the window.");
    if (has("plant")) out.push("Shift large plants to one side of the glass.");
    out.push("Open the curtains fully, then test your usual seat for glare.");
  } else {
    out.push("Test an existing work surface against the wall before adding a desk.");
    if (has("storage")) out.push("Clear one shelf for papers and cables so the work surface stays usable.");
    if (has("lamp")) out.push("Try your existing lamp beside the work surface.");
  }
  if (room === "studio") out.push("Try separating the sleeping and living areas with a low piece you already own.");
  if (constraint === "rental") out.push("Use freestanding arrangements that do not need new holes.");
  if (constraint === "buynothing") out.push("Test each move with the furniture you already own.");
  return out.filter((v, i) => out.indexOf(v) === i).slice(0, 6);
}

export interface BuyLine { what: string; size: string; reason: string }

export function buyList(items: Item[], room: RoomType, goal: Goal, constraint: Constraint): BuyLine[] {
  if (constraint === "buynothing") return [];
  const out: BuyLine[] = [];
  const has = (c: Category) => items.some((i) => i.category === c);
  if (goal === "space") {
    out.push(constraint === "rental" ? { what: "Slim freestanding shelf", size: "Look for a depth around 20–25 cm.", reason: "Consider one only if the measured walkway stays clear and the unit can be safely installed." } : { what: "Wall shelf", size: "Try a footprint 20–25 cm deep and 60–100 cm long.", reason: "If storage still blocks the path, check the wall and load rating before buying." });
    if (has("chair")) out.push({ what: "Stacking stool", size: "Seat height around 40–45 cm", reason: "Consider extra seating only if it fits under the table when not in use." });
    if (!has("storage") && room === "studio") out.push({ what: "Low open shelf", size: "80–100 cm high and 30–35 cm deep", reason: "A low divider can separate zones without blocking daylight." });
  } else if (goal === "light") {
    out.push({ what: "Light-filtering curtains", size: "Measure your existing rail and drop first.", reason: "Try these only if opening the current curtains leaves the room too dark." });
    out.push({ what: "Reading lamp", size: "150–180 cm high; 3000–4000 K", reason: "Light the seat farthest from the window without using table space." });
  } else {
    out.push({ what: "Cable tray", size: "40–60 cm long", reason: "Check the desk edge before choosing a clamp-on model." });
    if (!items.some(i => i.name === "Office chair")) out.push({ what: "Adjustable office chair", size: "Seat height around 42–52 cm", reason: "Try the current chair first. Check legroom under the desk before replacing it." });
    out.push({ what: "Task lamp", size: "Check the base against your usable desktop.", reason: "Add light only if the work area remains dim after rearranging it." });
  }
  return out.slice(0, 3);
}

export interface Advice {
  keep: AdviceLine[];
  move: AdviceLine[];
  measure: MeasureRow[];
  zero: string[];
  buy: BuyLine[];
}

export function adviceLists(names: string[], room: RoomType, goal: Goal, constraint: Constraint): Advice {
  const items = toItems(names);
  return {
    ...keepMove(items, room, goal, constraint),
    measure: measureList(items, room, goal),
    zero: zeroCost(items, room, goal, constraint),
    buy: buyList(items, room, goal, constraint),
  };
}

export function exportText(
  names: string[],
  room: RoomType,
  goal: Goal,
  constraint: Constraint,
  measuresCm: Record<string, number> = {},
  unit: MeasureUnit = "cm",
): string {
  const a = adviceLists(names, room, goal, constraint);
  const notes = measureNotes(a.measure, measuresCm, unit);
  const lines = [
    "Room Layout · Checklist",
    `Room: ${ROOM_NAMES[room]} | Goal: ${GOAL_NAMES[goal]} | Constraint: ${CONSTRAINT_NAMES[constraint]}`,
    `Furniture: ${names.join(", ")}`,
    "",
    "Keep and move",
  ];
  for (const k of a.keep) lines.push(`Keep ${k.name}: ${k.reason}`);
  for (const m of a.move) lines.push(`Move ${m.name}: ${m.reason}`);
  lines.push("", `Measurements (${unit})`);
  for (const r of a.measure) lines.push(`${r.priority === 1 ? "Measure first" : "Then measure"} | ${r.what}: ${r.where} Reference: ${formatRangeForUnit(r.range, unit)}`);
  if (notes.length) lines.push("", "Your measurements", ...notes);
  lines.push("", "Try without spending", ...a.zero, "", "Before buying");
  if (!a.buy.length) lines.push("No new furniture needed.");
  for (const b of a.buy) lines.push(`${b.what}: ${formatRangeForUnit(b.size, unit)} — ${b.reason}`);
  lines.push("", "Reference dimensions are estimates. Measure your space before making changes.");
  return lines.join("\n");
}

/** Detection boxes: one per piece of furniture, in image pixels. */
export interface Detection { name: string; label: string; score: number; box: [number, number, number, number]; count?: number }

const iou = (a: number[], b: number[]) => {
  const x1 = Math.max(a[0], b[0]), y1 = Math.max(a[1], b[1]), x2 = Math.min(a[2], b[2]), y2 = Math.min(a[3], b[3]);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const ua = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter;
  return ua > 0 ? inter / ua : 0;
};

/** Raw YOLOs output → furniture list. Threshold low enough to catch a sofa at the edge. */
export function detectionsFromCoco(raw: { boxes: number[][]; labels: string[]; scores: number[] }, minScore = 0.4): Detection[] {
  const all: Detection[] = [];
  raw.boxes.forEach((box, i) => {
    const label = raw.labels[i];
    const name = COCO_TO_FURNITURE[label];
    if (!name || raw.scores[i] < minScore) return;
    all.push({ name, label, score: raw.scores[i], box: box as Detection["box"] });
  });
  all.sort((a, b) => b.score - a.score);
  const kept: Detection[] = [];
  for (const d of all) if (!kept.some((k) => k.name === d.name && iou(k.box, d.box) > 0.3)) kept.push(d);
  return kept;
}
