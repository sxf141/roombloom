"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  analyzeFloorPlan,
  cutoutRect,
  formatRoomSpan,
  pieceFootprint,
  pieceSolidRects,
  type FloorPiece,
  type RoomSpec,
} from "../../lib/floor-plan-engine";
import type { MeasureUnit } from "../../lib/room-engine";

export interface Room3DPreviewProps {
  room: RoomSpec;
  pieces: FloorPiece[];
  unit: MeasureUnit;
  analysis: ReturnType<typeof analyzeFloorPlan>;
  selectedId: string | null;
  onSelectPiece: (id: string | null) => void;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Vec2 {
  x: number;
  y: number;
  depth: number;
}

interface BoxSpec {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  color: string;
  stroke?: string;
  pieceId?: string;
  highlight?: "selected" | "error" | "warn" | null;
  topOnly?: boolean;
}

const WALL_H = 240;
const WALL_T = 10;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return [120, 140, 130];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shade(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v * factor)));
  return `rgb(${clamp(r)}, ${clamp(g)}, ${clamp(b)})`;
}

function pieceHeightCm(piece: FloorPiece): number {
  switch (piece.templateId) {
    case "rug":
      return 2;
    case "sofa":
    case "sectional":
    case "loveseat":
    case "armchair":
      return 78;
    case "dining-chair":
    case "office-chair":
      return 84;
    case "coffee-table":
      return 42;
    case "side-table":
      return 54;
    case "desk":
    case "dining-table":
    case "dining-set":
      return 75;
    case "tv-stand":
      return 52;
    case "bookcase":
      return 185;
    case "wardrobe":
      return 205;
    case "dresser":
      return 86;
    case "nightstand":
      return 56;
    case "queen-bed":
    case "single-bed":
      return 55;
    case "floor-lamp":
      return 165;
    case "plant":
      return 145;
    default:
      return 75;
  }
}

function buildFurnitureBoxes(
  piece: FloorPiece,
  highlight: "selected" | "error" | "warn" | null,
): BoxSpec[] {
  const fp = pieceFootprint(piece);
  const h = pieceHeightCm(piece);
  const boxes: BoxSpec[] = [];

  if (piece.isFloorLayer) {
    boxes.push({
      x: fp.x,
      y: fp.y,
      z: 0,
      w: fp.w,
      d: fp.d,
      h: 2,
      color: piece.fill,
      stroke: piece.stroke,
      pieceId: piece.id,
      highlight,
      topOnly: true,
    });
    return boxes;
  }

  // L-shaped sectional builds two joined volumes + backrest bars
  if (piece.isLShape) {
    const rects = pieceSolidRects(piece);
    for (const r of rects) {
      boxes.push({
        x: r.x,
        y: r.y,
        z: 0,
        w: r.w,
        d: r.d,
        h: 44,
        color: piece.fill,
        stroke: piece.stroke,
        pieceId: piece.id,
        highlight,
      });
    }
    const back = rects[0];
    if (back) {
      const thin = Math.min(20, back.w * 0.28, back.d * 0.28);
      if (piece.rotation === 0) {
        boxes.push({ x: back.x, y: back.y, z: 44, w: back.w, d: thin, h: 36, color: shade(piece.fill, 0.88), stroke: piece.stroke, pieceId: piece.id, highlight });
      } else if (piece.rotation === 180) {
        boxes.push({ x: back.x, y: back.y + back.d - thin, z: 44, w: back.w, d: thin, h: 36, color: shade(piece.fill, 0.88), stroke: piece.stroke, pieceId: piece.id, highlight });
      } else if (piece.rotation === 90) {
        boxes.push({ x: back.x + back.w - thin, y: back.y, z: 44, w: thin, d: back.d, h: 36, color: shade(piece.fill, 0.88), stroke: piece.stroke, pieceId: piece.id, highlight });
      } else {
        boxes.push({ x: back.x, y: back.y, z: 44, w: thin, d: back.d, h: 36, color: shade(piece.fill, 0.88), stroke: piece.stroke, pieceId: piece.id, highlight });
      }
    }
    return boxes;
  }

  if (piece.category === "sofa") {
    // Base seat
    boxes.push({ x: fp.x, y: fp.y, z: 0, w: fp.w, d: fp.d, h: 42, color: piece.fill, stroke: piece.stroke, pieceId: piece.id, highlight });
    // Backrest positioned by rotation
    const backT = Math.min(20, Math.min(fp.w, fp.d) * 0.24);
    if (piece.rotation === 0) {
      boxes.push({ x: fp.x, y: fp.y, z: 42, w: fp.w, d: backT, h: 36, color: shade(piece.fill, 0.88), stroke: piece.stroke, pieceId: piece.id, highlight });
    } else if (piece.rotation === 180) {
      boxes.push({ x: fp.x, y: fp.y + fp.d - backT, z: 42, w: fp.w, d: backT, h: 36, color: shade(piece.fill, 0.88), stroke: piece.stroke, pieceId: piece.id, highlight });
    } else if (piece.rotation === 90) {
      boxes.push({ x: fp.x + fp.w - backT, y: fp.y, z: 42, w: backT, d: fp.d, h: 36, color: shade(piece.fill, 0.88), stroke: piece.stroke, pieceId: piece.id, highlight });
    } else {
      boxes.push({ x: fp.x, y: fp.y, z: 42, w: backT, d: fp.d, h: 36, color: shade(piece.fill, 0.88), stroke: piece.stroke, pieceId: piece.id, highlight });
    }
    return boxes;
  }

  if (piece.category === "bed") {
    // Frame + mattress
    boxes.push({ x: fp.x, y: fp.y, z: 0, w: fp.w, d: fp.d, h: 46, color: "#EFECE4", stroke: piece.stroke, pieceId: piece.id, highlight });
    // Blanket fold on foot 65%
    const hb = 12;
    if (piece.rotation === 0) {
      boxes.push({ x: fp.x, y: fp.y, z: 0, w: fp.w, d: hb, h: 98, color: piece.fill, stroke: piece.stroke, pieceId: piece.id, highlight });
      boxes.push({ x: fp.x + 2, y: fp.y + fp.d * 0.35, z: 46, w: fp.w - 4, d: fp.d * 0.63, h: 6, color: piece.fill, pieceId: piece.id });
    } else if (piece.rotation === 180) {
      boxes.push({ x: fp.x, y: fp.y + fp.d - hb, z: 0, w: fp.w, d: hb, h: 98, color: piece.fill, stroke: piece.stroke, pieceId: piece.id, highlight });
      boxes.push({ x: fp.x + 2, y: fp.y + 2, z: 46, w: fp.w - 4, d: fp.d * 0.63, h: 6, color: piece.fill, pieceId: piece.id });
    } else if (piece.rotation === 90) {
      boxes.push({ x: fp.x + fp.w - hb, y: fp.y, z: 0, w: hb, d: fp.d, h: 98, color: piece.fill, stroke: piece.stroke, pieceId: piece.id, highlight });
      boxes.push({ x: fp.x + 2, y: fp.y + 2, z: 46, w: fp.w * 0.63, d: fp.d - 4, h: 6, color: piece.fill, pieceId: piece.id });
    } else {
      boxes.push({ x: fp.x, y: fp.y, z: 0, w: hb, d: fp.d, h: 98, color: piece.fill, stroke: piece.stroke, pieceId: piece.id, highlight });
      boxes.push({ x: fp.x + fp.w * 0.35, y: fp.y + 2, z: 46, w: fp.w * 0.63, d: fp.d - 4, h: 6, color: piece.fill, pieceId: piece.id });
    }
    return boxes;
  }

  if (piece.templateId === "tv-stand") {
    boxes.push({ x: fp.x, y: fp.y, z: 0, w: fp.w, d: fp.d, h: 48, color: piece.fill, stroke: piece.stroke, pieceId: piece.id, highlight });
    // Sleek dark TV screen centered on console
    const isVert = fp.d > fp.w;
    const tvW = isVert ? 8 : fp.w * 0.72;
    const tvD = isVert ? fp.d * 0.72 : 8;
    boxes.push({
      x: fp.x + (fp.w - tvW) / 2,
      y: fp.y + (fp.d - tvD) / 2,
      z: 52,
      w: tvW,
      d: tvD,
      h: 64,
      color: "#1F262A",
      stroke: "#0E1315",
      pieceId: piece.id,
    });
    return boxes;
  }

  if (piece.templateId === "plant") {
    const potW = fp.w * 0.64;
    const potD = fp.d * 0.64;
    boxes.push({
      x: fp.x + (fp.w - potW) / 2,
      y: fp.y + (fp.d - potD) / 2,
      z: 0,
      w: potW,
      d: potD,
      h: 42,
      color: "#C49A6C",
      stroke: "#7B5B3A",
      pieceId: piece.id,
      highlight,
    });
    boxes.push({
      x: fp.x + fp.w * 0.14,
      y: fp.y + fp.d * 0.14,
      z: 42,
      w: fp.w * 0.72,
      d: fp.d * 0.72,
      h: 72,
      color: "#3F8654",
      stroke: "#235432",
      pieceId: piece.id,
    });
    return boxes;
  }

  if (piece.templateId === "floor-lamp") {
    const base = Math.min(fp.w, fp.d) * 0.65;
    const stem = 6;
    const shadeW = Math.min(fp.w, fp.d) * 0.82;
    boxes.push({ x: fp.x + (fp.w - base) / 2, y: fp.y + (fp.d - base) / 2, z: 0, w: base, d: base, h: 6, color: "#9E8242", pieceId: piece.id, highlight });
    boxes.push({ x: fp.x + (fp.w - stem) / 2, y: fp.y + (fp.d - stem) / 2, z: 6, w: stem, d: stem, h: 132, color: "#B89A54", pieceId: piece.id });
    boxes.push({ x: fp.x + (fp.w - shadeW) / 2, y: fp.y + (fp.d - shadeW) / 2, z: 132, w: shadeW, d: shadeW, h: 28, color: "#F6E7B4", stroke: "#C9A84C", pieceId: piece.id });
    return boxes;
  }

  if (piece.category === "table") {
    const leg = Math.max(5, Math.min(9, fp.w * 0.08));
    const topH = 8;
    const legH = Math.max(24, h - topH);
    const pad = piece.templateId === "dining-set" ? 22 : 4;
    const tx = fp.x + (piece.templateId === "dining-set" ? pad : 0);
    const ty = fp.y + (piece.templateId === "dining-set" ? pad : 0);
    const tw = Math.max(30, fp.w - (piece.templateId === "dining-set" ? pad * 2 : 0));
    const td = Math.max(30, fp.d - (piece.templateId === "dining-set" ? pad * 2 : 0));
    // Four legs
    boxes.push({ x: tx + 3, y: ty + 3, z: 0, w: leg, d: leg, h: legH, color: shade(piece.fill, 0.72), pieceId: piece.id });
    boxes.push({ x: tx + tw - leg - 3, y: ty + 3, z: 0, w: leg, d: leg, h: legH, color: shade(piece.fill, 0.72), pieceId: piece.id });
    boxes.push({ x: tx + 3, y: ty + td - leg - 3, z: 0, w: leg, d: leg, h: legH, color: shade(piece.fill, 0.72), pieceId: piece.id });
    boxes.push({ x: tx + tw - leg - 3, y: ty + td - leg - 3, z: 0, w: leg, d: leg, h: legH, color: shade(piece.fill, 0.72), pieceId: piece.id });
    // Tabletop
    boxes.push({ x: tx, y: ty, z: legH, w: tw, d: td, h: topH, color: piece.fill, stroke: piece.stroke, pieceId: piece.id, highlight });
    if (piece.templateId === "dining-set") {
      // 4 chairs tucked neatly around table
      const cw = 34;
      const cd = 22;
      boxes.push({ x: tx + tw * 0.25 - cw / 2, y: fp.y + 2, z: 0, w: cw, d: cd, h: 46, color: "#58707A", pieceId: piece.id });
      boxes.push({ x: tx + tw * 0.75 - cw / 2, y: fp.y + 2, z: 0, w: cw, d: cd, h: 46, color: "#58707A", pieceId: piece.id });
      boxes.push({ x: tx + tw * 0.25 - cw / 2, y: fp.y + fp.d - cd - 2, z: 0, w: cw, d: cd, h: 46, color: "#58707A", pieceId: piece.id });
      boxes.push({ x: tx + tw * 0.75 - cw / 2, y: fp.y + fp.d - cd - 2, z: 0, w: cw, d: cd, h: 46, color: "#58707A", pieceId: piece.id });
    }
    return boxes;
  }

  // Storage / chairs / general extruded block
  boxes.push({
    x: fp.x,
    y: fp.y,
    z: 0,
    w: fp.w,
    d: fp.d,
    h,
    color: piece.fill,
    stroke: piece.stroke,
    pieceId: piece.id,
    highlight,
  });
  return boxes;
}

export default function Room3DPreview({
  room,
  pieces,
  unit,
  analysis,
  selectedId,
  onSelectPiece,
}: Room3DPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [yaw, setYaw] = useState(0.68); // ~39 deg corner view
  const [pitch, setPitch] = useState(0.58); // ~33 deg elevation
  const [zoom, setZoom] = useState(1.0);
  const [snapStatus, setSnapStatus] = useState("");
  const dragRef = useRef<{ startX: number; startY: number; startYaw: number; startPitch: number; moved: boolean } | null>(null);
  const hitTargetsRef = useRef<{ pieceId: string; minX: number; maxX: number; minY: number; maxY: number; depth: number }[]>([]);

  const centerX = room.widthCm / 2;
  const centerY = room.depthCm / 2;
  const maxSpan = Math.max(room.widthCm, room.depthCm, 300);

  const projectPoint = useCallback(
    (p: Vec3, width: number, height: number): Vec2 => {
      const rx = p.x - centerX;
      const ry = p.y - centerY;
      const rz = p.z - 55;
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);

      // Rotate around Z (yaw)
      const x1 = rx * cy - ry * sy;
      const y1 = rx * sy + ry * cy;
      const z1 = rz;

      // Tilt by pitch (camera looking down from +Y/-Y side)
      const y2 = y1 * cp - z1 * sp;
      const z2 = y1 * sp + z1 * cp;

      // Gentle architectural perspective
      const camDist = maxSpan * 3.1;
      const persp = camDist / Math.max(120, camDist + y2);
      const baseScale = (Math.min(width, height) * 0.72 * zoom) / maxSpan;
      return {
        x: width / 2 + x1 * baseScale * persp,
        y: height * 0.56 - z2 * baseScale * persp,
        depth: y2,
      };
    },
    [centerX, centerY, maxSpan, pitch, yaw, zoom],
  );

  // Camera direction vector in room XY plane (used to show only back walls, cutting away front walls!)
  const camDir = useMemo(() => {
    const sy = Math.sin(yaw);
    const cy = Math.cos(yaw);
    // Pointing from room center toward viewer (where depth y2 is most negative)
    return { x: -sy, y: -cy };
  }, [yaw]);

  const drawScene = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(320, Math.round(rect.width || 720));
    const cssH = Math.max(320, Math.round(rect.height || 460));
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Subtle studio architectural backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, cssH);
    bgGrad.addColorStop(0, "#EEF1EB");
    bgGrad.addColorStop(1, "#F8F7F2");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    const proj = (x: number, y: number, z: number) => projectPoint({ x, y, z }, cssW, cssH);

    const drawPoly = (pts: Vec2[], fill: string, stroke?: string, lineWidth = 1) => {
      ctx.beginPath();
      pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    };

    const drawBox = (box: BoxSpec) => {
      const { x, y, z, w, d, h } = box;
      const b00 = proj(x, y, z);
      const b10 = proj(x + w, y, z);
      const b11 = proj(x + w, y + d, z);
      const b01 = proj(x, y + d, z);
      const t00 = proj(x, y, z + h);
      const t10 = proj(x + w, y, z + h);
      const t11 = proj(x + w, y + d, z + h);
      const t01 = proj(x, y + d, z + h);

      const allPts = [b00, b10, b11, b01, t00, t10, t11, t01];
      if (box.pieceId) {
        const minX = Math.min(...allPts.map((p) => p.x));
        const maxX = Math.max(...allPts.map((p) => p.x));
        const minY = Math.min(...allPts.map((p) => p.y));
        const maxY = Math.max(...allPts.map((p) => p.y));
        const avgD = allPts.reduce((acc, p) => acc + p.depth, 0) / allPts.length;
        hitTargetsRef.current.push({ pieceId: box.pieceId, minX, maxX, minY, maxY, depth: avgD });
      }

      if (box.topOnly) {
        drawPoly([t00, t10, t11, t01], box.color, box.stroke || "rgba(0,0,0,0.12)", 1.2);
        return;
      }

      const faces: { pts: Vec2[]; shadeFactor: number; depth: number }[] = [];
      // Backface culling by checking outward face normal dot camera vector
      const addFace = (pts: Vec2[], nx: number, ny: number, shadeFactor: number) => {
        if (nx * camDir.x + ny * camDir.y > -0.05) {
          const avg = pts.reduce((a, p) => a + p.depth, 0) / pts.length;
          faces.push({ pts, shadeFactor, depth: avg });
        }
      };

      // Side walls of the box
      addFace([b00, b10, t10, t00], 0, -1, 0.84); // North (-Y)
      addFace([b10, b11, t11, t10], 1, 0, 0.72); // East (+X)
      addFace([b11, b01, t01, t11], 0, 1, 0.78); // South (+Y)
      addFace([b01, b00, t00, t01], -1, 0, 0.9); // West (-X)

      // Sort visible side faces back-to-front
      faces.sort((a, b) => b.depth - a.depth);

      const borderColor =
        box.highlight === "error"
          ? "#C83E2B"
          : box.highlight === "selected"
            ? "#14533C"
            : box.highlight === "warn"
              ? "#D48A1A"
              : box.stroke || "rgba(23,37,31,0.22)";
      const borderW = box.highlight ? 2.2 : 0.9;

      for (const f of faces) {
        drawPoly(f.pts, shade(box.color, f.shadeFactor), borderColor, borderW);
      }

      // Top face (always visible from elevated architectural camera)
      drawPoly([t00, t10, t11, t01], shade(box.color, 1.06), borderColor, borderW);
    };

    hitTargetsRef.current = [];

    // 1. Warm oak floor slab + base thickness
    const W = room.widthCm;
    const D = room.depthCm;
    drawBox({ x: -WALL_T, y: -WALL_T, z: -12, w: W + WALL_T * 2, d: D + WALL_T * 2, h: 12, color: "#D6CEBD", stroke: "#B5AA96" });
    drawPoly([proj(0, 0, 0), proj(W, 0, 0), proj(W, D, 0), proj(0, D, 0)], "#EFE7D6", "#C8BEAA", 1.2);

    // Architectural 50cm wood-plank / floor grid lines
    ctx.strokeStyle = "rgba(130, 114, 86, 0.16)";
    ctx.lineWidth = 1;
    for (let gx = 50; gx < W; gx += 50) {
      const a = proj(gx, 0, 0.2);
      const b = proj(gx, D, 0.2);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (let gy = 50; gy < D; gy += 50) {
      const a = proj(0, gy, 0.2);
      const b = proj(W, gy, 0.2);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // 2. Back perimeter walls (automatically cutaway walls closest to camera!)
    const showTopWall = camDir.y >= -0.08;
    const showBottomWall = camDir.y < 0.08;
    const showLeftWall = camDir.x >= -0.08;
    const showRightWall = camDir.x < 0.08;

    const wallBoxes: BoxSpec[] = [];
    if (showTopWall) wallBoxes.push({ x: -WALL_T, y: -WALL_T, z: 0, w: W + WALL_T * 2, d: WALL_T, h: WALL_H, color: "#ECEAE1", stroke: "#C9C4B6" });
    if (showBottomWall) wallBoxes.push({ x: -WALL_T, y: D, z: 0, w: W + WALL_T * 2, d: WALL_T, h: WALL_H, color: "#ECEAE1", stroke: "#C9C4B6" });
    if (showLeftWall) wallBoxes.push({ x: -WALL_T, y: 0, z: 0, w: WALL_T, d: D, h: WALL_H, color: "#E5E2D7", stroke: "#C4BFB0" });
    if (showRightWall) wallBoxes.push({ x: W, y: 0, z: 0, w: WALL_T, d: D, h: WALL_H, color: "#E5E2D7", stroke: "#C4BFB0" });

    // Low 14cm cutaway curb on hidden front walls so perimeter reads crisply
    if (!showTopWall) wallBoxes.push({ x: -WALL_T, y: -WALL_T, z: 0, w: W + WALL_T * 2, d: WALL_T, h: 14, color: "#D9D4C5", stroke: "#B5AFA0" });
    if (!showBottomWall) wallBoxes.push({ x: -WALL_T, y: D, z: 0, w: W + WALL_T * 2, d: WALL_T, h: 14, color: "#D9D4C5", stroke: "#B5AFA0" });
    if (!showLeftWall) wallBoxes.push({ x: -WALL_T, y: 0, z: 0, w: WALL_T, d: D, h: 14, color: "#D9D4C5", stroke: "#B5AFA0" });
    if (!showRightWall) wallBoxes.push({ x: W, y: 0, z: 0, w: WALL_T, d: D, h: 14, color: "#D9D4C5", stroke: "#B5AFA0" });

    // 3. Draw back walls first (sorted back-to-front)
    wallBoxes
      .map((b) => ({ b, depth: proj(b.x + b.w / 2, b.y + b.d / 2, b.h / 2).depth }))
      .sort((a, b) => b.depth - a.depth)
      .forEach((item) => drawBox(item.b));

    // 4. Draw Windows on visible full walls (bright daylight glass pane + frame)
    for (const win of room.windows) {
      const z0 = 85;
      const z1 = 205;
      if (win.wall === "top" && showTopWall) {
        drawPoly(
          [proj(win.offsetCm, 0.8, z0), proj(win.offsetCm + win.widthCm, 0.8, z0), proj(win.offsetCm + win.widthCm, 0.8, z1), proj(win.offsetCm, 0.8, z1)],
          "#CFE8F3",
          "#3B7A8C",
          2,
        );
      } else if (win.wall === "bottom" && showBottomWall) {
        drawPoly(
          [proj(win.offsetCm, D - 0.8, z0), proj(win.offsetCm + win.widthCm, D - 0.8, z0), proj(win.offsetCm + win.widthCm, D - 0.8, z1), proj(win.offsetCm, D - 0.8, z1)],
          "#CFE8F3",
          "#3B7A8C",
          2,
        );
      } else if (win.wall === "left" && showLeftWall) {
        drawPoly(
          [proj(0.8, win.offsetCm, z0), proj(0.8, win.offsetCm + win.widthCm, z0), proj(0.8, win.offsetCm + win.widthCm, z1), proj(0.8, win.offsetCm, z1)],
          "#CFE8F3",
          "#3B7A8C",
          2,
        );
      } else if (win.wall === "right" && showRightWall) {
        drawPoly(
          [proj(W - 0.8, win.offsetCm, z0), proj(W - 0.8, win.offsetCm + win.widthCm, z0), proj(W - 0.8, win.offsetCm + win.widthCm, z1), proj(W - 0.8, win.offsetCm, z1)],
          "#CFE8F3",
          "#3B7A8C",
          2,
        );
      }
    }

    // 5. Draw Doors on floor (clearance zone + timber door frame on visible walls)
    for (const door of room.doors) {
      const blocked = analysis.blockedDoorIds.has(door.id);
      const fill = blocked ? "rgba(200, 62, 43, 0.22)" : "rgba(20, 83, 60, 0.14)";
      const stroke = blocked ? "#C83E2B" : "#14533C";
      const s = door.widthCm;
      let zx = 0, zy = 0;
      if (door.wall === "top") { zx = door.offsetCm; zy = 0; }
      else if (door.wall === "bottom") { zx = door.offsetCm; zy = D - s; }
      else if (door.wall === "left") { zx = 0; zy = door.offsetCm; }
      else { zx = W - s; zy = door.offsetCm; }
      drawPoly([proj(zx, zy, 0.6), proj(zx + s, zy, 0.6), proj(zx + s, zy + s, 0.6), proj(zx, zy + s, 0.6)], fill, stroke, 1.4);

      if (door.wall === "top" && showTopWall) {
        drawPoly([proj(door.offsetCm, 1, 0), proj(door.offsetCm + s, 1, 0), proj(door.offsetCm + s, 1, 205), proj(door.offsetCm, 1, 205)], "#C9A87E", "#6F4E2B", 1.8);
      } else if (door.wall === "bottom" && showBottomWall) {
        drawPoly([proj(door.offsetCm, D - 1, 0), proj(door.offsetCm + s, D - 1, 0), proj(door.offsetCm + s, D - 1, 205), proj(door.offsetCm, D - 1, 205)], "#C9A87E", "#6F4E2B", 1.8);
      } else if (door.wall === "left" && showLeftWall) {
        drawPoly([proj(1, door.offsetCm, 0), proj(1, door.offsetCm + s, 0), proj(1, door.offsetCm + s, 205), proj(1, door.offsetCm, 205)], "#C9A87E", "#6F4E2B", 1.8);
      } else if (door.wall === "right" && showRightWall) {
        drawPoly([proj(W - 1, door.offsetCm, 0), proj(W - 1, door.offsetCm + s, 0), proj(W - 1, door.offsetCm + s, 205), proj(W - 1, door.offsetCm, 205)], "#C9A87E", "#6F4E2B", 1.8);
      }
    }

    // 6. Floor rugs first (flat on z=0)
    pieces
      .filter((p) => p.isFloorLayer)
      .forEach((rug) => {
        const hl = rug.id === selectedId ? "selected" : null;
        buildFurnitureBoxes(rug, hl).forEach(drawBox);
      });

    // 7. Collect L-shape cutout structural block + all solid furniture boxes, sort back-to-front!
    const sceneObjects: { box: BoxSpec; sortDepth: number; zOrder: number }[] = [];

    const cz = cutoutRect(room);
    if (cz) {
      const box: BoxSpec = {
        x: cz.x,
        y: cz.y,
        z: 0,
        w: cz.w,
        d: cz.d,
        h: WALL_H * 0.72,
        color: "#DDD9CE",
        stroke: "#9E9889",
      };
      sceneObjects.push({
        box,
        sortDepth: proj(box.x + box.w / 2, box.y + box.d / 2, box.h / 2).depth,
        zOrder: 0,
      });
    }

    for (const piece of pieces) {
      if (piece.isFloorLayer) continue;
      const hasError =
        analysis.collidingIds.has(piece.id) ||
        analysis.doorBlockedIds.has(piece.id) ||
        analysis.cutoutBlockedIds.has(piece.id);
      const hasWarn = analysis.windowBlockedIds.has(piece.id);
      const hl: "selected" | "error" | "warn" | null = hasError
        ? "error"
        : piece.id === selectedId
          ? "selected"
          : hasWarn
            ? "warn"
            : null;
      const boxes = buildFurnitureBoxes(piece, hl);
      // Soft ambient contact shadow on floor under piece
      const fp = pieceFootprint(piece);
      drawPoly(
        [proj(fp.x + 4, fp.y + 4, 0.5), proj(fp.x + fp.w + 4, fp.y + 4, 0.5), proj(fp.x + fp.w + 4, fp.y + fp.d + 4, 0.5), proj(fp.x + 4, fp.y + fp.d + 4, 0.5)],
        "rgba(20, 35, 28, 0.11)",
      );

      for (const box of boxes) {
        sceneObjects.push({
          box,
          sortDepth: proj(box.x + box.w / 2, box.y + box.d / 2, box.z + box.h / 2).depth,
          zOrder: box.z,
        });
      }
    }

    // Painter's algorithm: farthest depth first, lower z first for stacked items (like TV on TV-stand)
    sceneObjects.sort((a, b) => {
      if (Math.abs(a.sortDepth - b.sortDepth) > 12) return b.sortDepth - a.sortDepth;
      return a.zOrder - b.zOrder;
    });

    for (const item of sceneObjects) {
      drawBox(item.box);
    }

    // 8. Floating crisp label above selected piece
    if (selectedId) {
      const sel = pieces.find((p) => p.id === selectedId);
      if (sel) {
        const fp = pieceFootprint(sel);
        const top = proj(fp.x + fp.w / 2, fp.y + fp.d / 2, pieceHeightCm(sel) + 22);
        const label = sel.name;
        ctx.font = "700 12px system-ui, -apple-system, sans-serif";
        const tw = ctx.measureText(label).width + 18;
        ctx.fillStyle = "rgba(20, 83, 60, 0.92)";
        ctx.beginPath();
        ctx.roundRect(top.x - tw / 2, top.y - 22, tw, 24, 12);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, top.x, top.y - 10);
      }
    }

    // 9. Dimension caption badge bottom-left
    const dimText = `${formatRoomSpan(room.widthCm, unit)} × ${formatRoomSpan(room.depthCm, unit)}${room.cutout ? " · L-Shape" : ""} · 3D Dollhouse View`;
    ctx.font = "600 12px system-ui, -apple-system, sans-serif";
    const badgeW = ctx.measureText(dimText).width + 20;
    ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
    ctx.beginPath();
    ctx.roundRect(14, cssH - 36, badgeW, 24, 999);
    ctx.fill();
    ctx.strokeStyle = "#D5D1C6";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#1E3028";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(dimText, 24, cssH - 24);

    // Subtle brand attribution bottom-right (carries cleanly into saved 3D PNGs)
    const brandText = "roomrefit.app";
    ctx.font = "700 12px system-ui, -apple-system, sans-serif";
    const brandW = ctx.measureText(brandText).width + 20;
    ctx.fillStyle = "rgba(20, 83, 60, 0.88)";
    ctx.beginPath();
    ctx.roundRect(cssW - brandW - 14, cssH - 36, brandW, 24, 999);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.fillText(brandText, cssW - brandW / 2 - 14, cssH - 24);

    ctx.restore();
  }, [analysis.blockedDoorIds, analysis.collidingIds, analysis.cutoutBlockedIds, analysis.doorBlockedIds, analysis.windowBlockedIds, camDir.x, camDir.y, pieces, projectPoint, room, selectedId, unit]);

  useEffect(() => {
    drawScene();
    const onResize = () => drawScene();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [drawScene]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startYaw: yaw,
      startPitch: pitch,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
    setYaw(dragRef.current.startYaw + dx * 0.008);
    setPitch(Math.max(0.24, Math.min(1.25, dragRef.current.startPitch + dy * 0.006)));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d || d.moved) return;
    // Click selection in 3D view
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const hits = hitTargetsRef.current
      .filter((t) => x >= t.minX && x <= t.maxX && y >= t.minY && y <= t.maxY)
      .sort((a, b) => a.depth - b.depth);
    onSelectPiece(hits[0]?.pieceId ?? null);
  };

  const download3DSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `room-3d-view-${room.widthCm}x${room.depthCm}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      setSnapStatus("3D snapshot saved!");
      setTimeout(() => setSnapStatus(""), 2500);
    }, "image/png");
  };

  return (
    <div className="fp-3d-wrap">
      <div className="fp-3d-bar">
        <div className="fp-3d-angles" role="group" aria-label="3D camera angle">
          <button type="button" className="fp-mini-btn" onClick={() => { setYaw(0.68); setPitch(0.58); setZoom(1.0); }}>
            Corner
          </button>
          <button type="button" className="fp-mini-btn" onClick={() => { setYaw(0.0); setPitch(0.46); setZoom(1.0); }}>
            Front
          </button>
          <button type="button" className="fp-mini-btn" onClick={() => { setYaw(-0.78); setPitch(0.58); setZoom(1.0); }}>
            Right angle
          </button>
          <button type="button" className="fp-mini-btn" onClick={() => { setYaw(0.55); setPitch(1.12); setZoom(1.05); }}>
            Bird&apos;s-eye
          </button>
        </div>
        <div className="fp-3d-zoom">
          <button type="button" className="fp-mini-btn" aria-label="Zoom out 3D view" onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.12).toFixed(2)))}>
            −
          </button>
          <button type="button" className="fp-mini-btn" aria-label="Zoom in 3D view" onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.12).toFixed(2)))}>
            +
          </button>
          <button type="button" className="fp-mini-btn" onClick={download3DSnapshot}>
            {snapStatus || "Save 3D PNG"}
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        className="fp-3d-canvas"
        aria-label="Interactive 3D dollhouse room preview. Drag to orbit around your room or click any piece to inspect."
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      />

      <p className="fp-canvas-tip">
        Drag anywhere to orbit 360° · Click a piece to select, rotate, or resize below · Front walls cut away automatically
      </p>
    </div>
  );
}
