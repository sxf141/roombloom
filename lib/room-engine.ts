// 房间布局's own engine. Everything here runs in the browser on the visitor's
// device: a furniture catalogue with the common size ranges, a rule table that
// sorts each confirmed piece into 保留 or 挪动 with a reason, the measuring list
// in priority order, the zero-cost moves and what to buy at which size.

export type RoomType = "living" | "bedroom" | "study" | "studio";
export type Goal = "space" | "light" | "desk";
export type Constraint = "none" | "rental" | "buynothing";
export type Category = "sofa" | "bed" | "table" | "chair" | "storage" | "tv" | "lamp" | "plant" | "rug" | "other";

export const ROOM_NAMES: Record<RoomType, string> = { living: "客厅", bedroom: "卧室", study: "书房", studio: "一居室" };
export const GOAL_NAMES: Record<Goal, string> = { space: "更宽敞", light: "采光", desk: "办公角" };
export const CONSTRAINT_NAMES: Record<Constraint, string> = { none: "没有特别限制", rental: "租房，不打孔", buynothing: "不买新家具" };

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
  三人沙发: { name: "三人沙发", category: "sofa", size: S("长 180–240 × 深 85–100 × 高 75–90 cm", [85, 100], [180, 240]), keyMeasure: "沙发前沿到对面墙或电视柜的距离", aisle: 80 },
  双人沙发: { name: "双人沙发", category: "sofa", size: S("长 140–180 × 深 85–95 × 高 75–90 cm", [85, 95], [140, 180]), keyMeasure: "沙发前沿到对面墙或电视柜的距离", aisle: 80 },
  单人沙发: { name: "单人沙发", category: "sofa", size: S("宽 75–95 × 深 80–95 × 高 75–90 cm", [80, 95], [75, 95]), keyMeasure: "座前到最近一件家具的距离", aisle: 60 },
  茶几: { name: "茶几", category: "table", size: S("长 90–130 × 宽 45–60 × 高 40–45 cm", [45, 60], [90, 130]), keyMeasure: "茶几边缘到沙发前沿的距离", aisle: 40 },
  边几: { name: "边几", category: "table", size: S("边长 40–50 × 高 50–60 cm", [40, 50], [40, 50]), keyMeasure: "边几到沙发侧面的距离", aisle: 0 },
  餐桌: { name: "餐桌", category: "table", size: S("长 120–180 × 宽 70–90 × 高 74–76 cm", [70, 90], [120, 180]), keyMeasure: "桌边到墙或最近家具的距离", aisle: 75 },
  书桌: { name: "书桌", category: "table", size: S("长 100–140 × 宽 50–70 × 高 73–76 cm", [50, 70], [100, 140]), keyMeasure: "桌前沿到身后的墙或家具的距离", aisle: 90 },
  梳妆台: { name: "梳妆台", category: "table", size: S("长 80–120 × 宽 40–50 × 高 72–76 cm", [40, 50], [80, 120]), keyMeasure: "凳子拉出后到床边的距离", aisle: 70 },
  床: { name: "床", category: "bed", size: S("双人 150–180 宽 × 200 长；单人 90–120 宽", [190, 212], [90, 190]), keyMeasure: "床边到衣柜、墙和门走道的距离", aisle: 60 },
  床头柜: { name: "床头柜", category: "storage", size: S("宽 40–50 × 深 35–45 × 高 45–55 cm", [35, 45], [40, 50]), keyMeasure: "床头柜外侧到墙的距离", aisle: 0 },
  衣柜: { name: "衣柜", category: "storage", size: S("深 55–60 × 宽 80–200 × 高 180–230 cm", [55, 60], [80, 200]), keyMeasure: "柜门或抽屉完全打开后占到的深度", aisle: 90 },
  书柜: { name: "书柜", category: "storage", size: S("深 30–40 × 宽 60–120 × 高 120–200 cm", [30, 40], [60, 120]), keyMeasure: "柜门前方的过道宽度", aisle: 60 },
  书架: { name: "书架", category: "storage", size: S("深 24–35 × 宽 60–90 × 高 120–180 cm", [24, 35], [60, 90]), keyMeasure: "书架前的过道宽度", aisle: 50 },
  电视柜: { name: "电视柜", category: "tv", size: S("长 120–200 × 深 35–45 × 高 40–50 cm", [35, 45], [120, 200]), keyMeasure: "电视柜前沿到沙发前沿的距离", aisle: 0 },
  电视: { name: "电视", category: "tv", size: S("对角线 43–75 英寸，屏宽约 95–166 cm", [8, 30], [95, 166]), keyMeasure: "屏幕到主座位眼睛的距离", aisle: 0 },
  餐椅: { name: "餐椅", category: "chair", size: S("宽 42–48 × 深 45–55 × 高 80–95 cm", [45, 55], [42, 48]), keyMeasure: "椅子拉开后到最近一件家具的距离", aisle: 60 },
  办公椅: { name: "办公椅", category: "chair", size: S("座宽 45–55 × 深 45–55 cm，带脚轮", [45, 55], [45, 55]), keyMeasure: "椅子退到最远时到身后的墙的距离", aisle: 80 },
  斗柜: { name: "斗柜", category: "storage", size: S("深 40–45 × 宽 60–120 × 高 75–110 cm", [40, 45], [60, 120]), keyMeasure: "抽屉完全拉开后占到的深度", aisle: 90 },
  鞋柜: { name: "鞋柜", category: "storage", size: S("深 30–35 × 宽 60–120 × 高 90–110 cm", [30, 35], [60, 120]), keyMeasure: "鞋柜门前到门扇打开线的距离", aisle: 75 },
  植物盆栽: { name: "植物盆栽", category: "plant", size: S("盆径 20–60 cm，落地款高 100–180 cm", [20, 60], [20, 60]), keyMeasure: "花盆外沿到过道的距离", aisle: 0 },
  地毯: { name: "地毯", category: "rug", size: S("1.6 × 2.3 m 或 2 × 3 m 居多", [160, 300], [160, 300]), keyMeasure: "地毯边缘到墙和门口的距离", aisle: 0 },
  落地灯: { name: "落地灯", category: "lamp", size: S("底座直径 25–35 cm，高 150–180 cm", [25, 35], [25, 35]), keyMeasure: "灯罩到最近一件家具的距离", aisle: 0 },
};

const ALIASES: Record<string, string> = {
  沙发: "三人沙发", 大沙发: "三人沙发", 双人床: "床", 单人床: "床", 桌子: "餐桌", 电脑桌: "书桌",
  柜子: "斗柜", 置物架: "书架", 展示架: "书架", 绿植: "植物盆栽", 盆栽: "植物盆栽", 植物: "植物盆栽",
  椅子: "餐椅", 凳子: "餐椅", 边桌: "边几", 角几: "边几", 茶桌: "茶几", 电视墙: "电视柜",
};

/** COCO class → catalogue name. Classes that are not furniture are left out. */
export const COCO_TO_FURNITURE: Record<string, string> = {
  couch: "三人沙发", bed: "床", "dining table": "餐桌", chair: "餐椅", "potted plant": "植物盆栽", tv: "电视",
  refrigerator: "冰箱", vase: "花瓶", laptop: "笔记本电脑", microwave: "微波炉", keyboard: "键盘",
};

/** One line, comma or 、 of the visitor's list → names, in order, without repeats. */
export function parseFurniture(text: string): string[] {
  const out: string[] = [];
  const names = Object.keys(CATALOGUE);
  names.sort((a, b) => b.length - a.length);
  for (const raw of text.split(/[\n,，、;；]+/)) {
    const token = raw.trim().replace(/^\d+[.、)）]\s*/, "");
    if (!token) continue;
    let name = token;
    const hit = names.find((n) => token.includes(n)) ?? Object.keys(ALIASES).find((a) => token.includes(a));
    if (hit) name = CATALOGUE[hit] ? hit : ALIASES[hit];
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

export function categoryOf(name: string): Category {
  if (CATALOGUE[name]) return CATALOGUE[name].category;
  if (/沙发|坐榻/.test(name)) return "sofa";
  if (/床/.test(name)) return "bed";
  if (/椅|凳/.test(name)) return "chair";
  if (/电视|投影|屏/.test(name)) return "tv";
  if (/灯/.test(name)) return "lamp";
  if (/植物|花/.test(name)) return "plant";
  if (/毯/.test(name)) return "rug";
  if (/柜|架|箱/.test(name)) return "storage";
  if (/桌|几/.test(name)) return "table";
  return "other";
}

const sizeOf = (name: string): Size =>
  CATALOGUE[name]?.size ?? (() => {
    const c = categoryOf(name);
    const base = Object.values(CATALOGUE).find((e) => e.category === c) ?? CATALOGUE.边几;
    return { ...base.size, label: `${base.size.label}（按同类常见尺寸估）` };
  })();

export interface Item { name: string; category: Category; size: Size; keyMeasure: string; custom: boolean }

export function toItems(names: string[]): Item[] {
  return names.map((name) => {
    const entry = CATALOGUE[name];
    return {
      name,
      category: entry?.category ?? categoryOf(name),
      size: entry?.size ?? sizeOf(name),
      keyMeasure: entry?.keyMeasure ?? `${name}四周到墙和过道的距离`,
      custom: !entry,
    };
  });
}

export interface AdviceLine { name: string; reason: string; action?: string }
export interface KeepMove { keep: AdviceLine[]; move: AdviceLine[] }

function reason(item: Item, room: RoomType, goal: Goal, constraint: Constraint): { keep: boolean; reason: string } {
  const c = item.category;
  if (constraint === "rental") {
    if (c === "tv") return { keep: true, reason: "租房不打孔：电视留在原有挂点或支架上，省下打孔和退租修补" };
    if (c === "storage" || c === "lamp") return { keep: true, reason: "租房不打孔：这类靠墙或落地放置的家具不动墙，位置照旧最省事" };
  }
  if (constraint === "buynothing" && (c === "chair" || c === "table")) {
    return { keep: true, reason: "不买新家具：现有的椅子和桌子继续用，改的是它们的摆放" };
  }
  switch (goal) {
    case "space": {
      if (c === "sofa") return { keep: true, reason: "是房间的主件，位置定了过道就定了；让它靠墙，其他家具围着它排" };
      if (c === "table" || c === "chair") return { keep: false, reason: "最占过道，挪到墙边或推进桌下，直路就出来了" };
      if (c === "rug") return { keep: false, reason: "把地面切开，露出完整地面更显宽" };
      if (c === "plant" || c === "lamp") return { keep: false, reason: "落地件挪到墙角，让出主过道" };
      return { keep: true, reason: "贴墙放，不占过道；它不挡路，宽敞感来自别处" };
    }
    case "light": {
      if (c === "storage" || c === "tv") return { keep: false, reason: "离窗越远越好，挪到不靠窗的墙上，光才能进到房间深处" };
      if (c === "sofa") return { keep: true, reason: "靠内墙放，座位区留在有光的一侧" };
      if (c === "plant") return { keep: false, reason: "搬到窗边，自己晒得到也不挡光" };
      return { keep: true, reason: "低件不挡光，位置可以不动" };
    }
    case "desk": {
      if (item.name === "书桌" || c === "chair" && item.name === "办公椅") return { keep: false, reason: "固定一个位置：和椅子一起挪到靠窗或有墙可倚的角落" };
      if (c === "table") return { keep: false, reason: "靠墙放，桌面就能兼作办公面" };
      if (c === "chair") return { keep: false, reason: "椅子挪到桌边配成一套，办公角才立得住" };
      if (c === "storage") return { keep: true, reason: "留在原位，桌面收纳靠它，桌面收纳靠它，不用再加东西" };
      return { keep: true, reason: "它不参与办公角，留在原位不打扰新角落" };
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
  if (big) {
    rows.push({ id: "main", what: `${big.name}占到的长与深`, where: "外沿，沿墙量长、垂直量深", range: big.size.label, priority: 1, decides: "决定主件能不能留、要不要换方向" });
  }
  if (room !== "studio") {
    rows.push({ id: "aisle", what: `${big?.name ?? "主件"}前沿到对面墙或柜子的距离`, where: "从前沿拉到对面墙或柜子", range: `${items[0]?.category === "bed" ? "60" : "75"}–120 cm 常见`, priority: 1, decides: "决定过道是直路还是要侧身", min: 60 });
  }
  if (room === "bedroom") rows.push({ id: "bedside", what: "床两侧与床尾的宽度", where: "床沿到墙、衣柜或床头柜", range: "60–90 cm 常见", priority: 1, decides: "决定衣柜门能不能全开、下床顺不顺", min: 55 });
  if (room === "study" || goal === "desk") rows.push({ id: "deskback", what: "书桌前椅子退开的深度", where: "桌前沿到身后的墙", range: "90–120 cm 常见", priority: 1, decides: "决定办公角放在墙边还是窗边", min: 90 });
  const storage = items.filter((i) => i.category === "storage");
  for (const s of storage.slice(0, 2)) {
    rows.push({ id: `open-${s.name}`, what: `${s.name}门或抽屉打开后占到的深度`, where: "柜前沿到门扇或抽屉的最远点", range: s.size.label, priority: 2, decides: `决定${s.name}前面要不要留空` });
  }
  const door = items.find((i) => i.name === "鞋柜" || i.category === "chair");
  if (door) rows.push({ id: "door", what: `${door.name}到门口或门扇打开线`, where: "外沿到门扇扫过的位置", range: "75–100 cm 常见", priority: 2, decides: `决定${door.name}要不要往里挪`, min: 75 });
  rows.push({ id: "room", what: `${roomName}的长与宽`, where: "地面，沿两面相邻的墙", range: `${room === "studio" ? "3.6–5 m" : "3–6 m"} 常见`, priority: 3, decides: "决定所有范围取上限还是下限" });
  if (room === "studio") rows.push({ id: "zone", what: "睡觉区与起居区的分界宽", where: "床沿到沙发或桌子", range: "80–120 cm 常见", priority: 2, decides: "决定一居室要不要用柜子隔开两个区" });
  return rows;
}

/** What a filled-in measurement changes. */
export function measureNotes(rows: MeasureRow[], measures: Record<string, number>): string[] {
  const notes: string[] = [];
  for (const r of rows) {
    const v = measures[r.id];
    if (v === undefined || Number.isNaN(v)) continue;
    if (r.min !== undefined && v < r.min) {
      notes.push(`${r.what}只有 ${v} cm，比常见的 ${r.min} cm 窄：${r.decides.replace("决定", "")}时要按侧身过道算，能挪的都先挪`);
    } else if (r.min !== undefined && v >= r.min + 30) {
      notes.push(`${r.what}有 ${v} cm，比常见范围宽：${r.decides.replace("决定", "")}可以按宽松排，主件不必换方向`);
    } else {
      notes.push(`${r.what}是 ${v} cm，在常见范围内：按现有清单继续`);
    }
  }
  return notes;
}

export function zeroCost(items: Item[], room: RoomType, goal: Goal, constraint: Constraint): string[] {
  const out: string[] = [];
  const has = (c: Category) => items.some((i) => i.category === c);
  if (goal === "space") {
    out.push("把茶几、边几推到沙发侧面或靠墙，沙发和电视之间留出一条直路");
    out.push("椅子平时推进桌下，只在坐下时占过道");
    if (has("rug")) out.push("卷起地毯，露出完整地面，房间视觉上大一圈");
    out.push("把落地灯和植物盆栽收进墙角，主过道只留一件落地物");
    out.push("柜子里的东西按高度排，台面清空，视线不被截断");
  } else if (goal === "light") {
    out.push("书柜、衣柜这类高件挪到不靠窗的墙面，窗前只留低于窗台的家具");
    if (has("plant")) out.push("搬到窗边，既晒得到也不挡光");
    out.push("靠内墙放，座位区留在有光的一侧");
    if (constraint !== "rental") out.push("窗前换成浅色薄帘，白天拉开时不要挡住半个窗");
  } else {
    out.push("挑一张现有桌子靠墙放当桌面，椅子挪到桌边配成办公角");
    if (has("storage")) out.push("柜子中层清出来放文件和线，桌面只留正在用的东西");
    if (has("lamp")) out.push("落地灯挪到桌角当工作灯，不用再买台灯");
    out.push("桌下收一只纸箱放杂物，椅子推进去时不绊脚");
  }
  if (room === "studio") out.push("用现有书柜或衣柜横放，隔出睡觉区和起居区，不动墙");
  if (constraint === "rental") out.push("租房不打孔：所有改动只用靠墙和落地摆放，退租时原样搬回");
  if (constraint === "buynothing") out.push("不买新家具：清单里只动位置，不添东西");
  return out.filter((v, i) => out.indexOf(v) === i).slice(0, 6);
}

export interface BuyLine { what: string; size: string; reason: string }

export function buyList(items: Item[], room: RoomType, goal: Goal, constraint: Constraint): BuyLine[] {
  if (constraint === "buynothing") return [];
  const out: BuyLine[] = [];
  const has = (c: Category) => items.some((i) => i.category === c);
  if (goal === "space") {
    out.push({ what: "壁挂搁板", size: "深 20–25 × 长 60–100 cm，每米承重 5 kg 以上", reason: "替代落地柜，台面和地面都空出来" });
    if (has("chair")) out.push({ what: "可叠放或可折叠的收纳凳", size: "高 40–45 cm，座面 30 × 30 cm 左右", reason: "来客加座，平时收进桌下或床底" });
    if (!has("storage") && room === "studio") out.push({ what: "不带背板的矮柜", size: "高 80–100 × 深 30–35 cm", reason: "分区又不挡光" });
  } else if (goal === "light") {
    out.push({ what: "浅色薄帘", size: "宽为窗宽 1.5–2 倍，离地 1–3 cm", reason: "白天透光，晚上拉上仍遮光" });
    out.push({ what: "落地阅读灯", size: "高 150–180 cm，色温 3000–4000 K", reason: "补房间深处的光，不占台面" });
  } else {
    out.push({ what: "桌面理线槽", size: "长 40–60 cm", reason: "办公角立得住的关键是桌面没有线" });
    if (!has("chair") || !items.some((i) => i.name === "办公椅")) out.push({ what: "带腰靠的办公椅", size: "座高 42–52 cm 可调", reason: "每天坐几小时，现有餐椅撑不住" });
    out.push({ what: "桌面小灯", size: "色温 4000 K，照度 500 lx 以上", reason: "窗边以外的办公角要自己补光" });
  }
  if (constraint === "rental") out.forEach((b) => (b.reason += "（租房选免打孔款）"));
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

export function exportText(names: string[], room: RoomType, goal: Goal, constraint: Constraint, measures: Record<string, number> = {}): string {
  const a = adviceLists(names, room, goal, constraint);
  const notes = measureNotes(a.measure, measures);
  const lines: string[] = [`房间布局 · 清单`, `房间：${ROOM_NAMES[room]}　目标：${GOAL_NAMES[goal]}　约束：${CONSTRAINT_NAMES[constraint]}`, `家具：${names.join("、")}`, "", "保留与挪动"];
  for (const k of a.keep) lines.push(`保留｜${k.name}：${k.reason}`);
  for (const m of a.move) lines.push(`挪动｜${m.name}：${m.reason}`);
  lines.push("", "先量哪几处（厘米）");
  for (const r of a.measure) lines.push(`${r.priority === 1 ? "先量" : "再量"}｜${r.what}：${r.where}，常见 ${r.range}`);
  if (notes.length) { lines.push("", "量回后"); for (const n of notes) lines.push(`· ${n}`); }
  lines.push("", "零成本先做");
  for (const z of a.zero) lines.push(`· ${z}`);
  lines.push("", "要买的话");
  if (!a.buy.length) lines.push("· 这次不买新家具");
  for (const b of a.buy) lines.push(`· ${b.what}：${b.size}——${b.reason}`);
  lines.push("", "尺寸是常见范围，动手前以你量到的为准");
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
