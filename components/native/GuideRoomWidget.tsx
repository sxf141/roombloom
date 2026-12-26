"use client";

import { useRef, useState } from "react";

interface GuideCaseConfig {
  eyebrow: string;
  title: string;
  summary: string;
  beforeSrc: string;
  afterSrc: string;
  beforeAlt: string;
  afterAlt: string;
  badges: string[];
  plannerHref: string;
  plannerLabel: string;
  aiHref: string;
  aiLabel: string;
}

const GUIDE_CASES: Record<string, GuideCaseConfig> = {
  "living-room": {
    eyebrow: "INTERACTIVE LIVING ROOM DEMO",
    title: "See how clearing one center piece opens a +42 cm walkway",
    summary:
      "Drag the slider to compare the original rental living room against a warmer, unobstructed layout keeping the same sofa, TV, and walls — then test your exact dimensions in our free 2D & 3D planner.",
    beforeSrc: "/images/example-rental-living-room.png",
    afterSrc: "/images/showcase-living-after.jpg",
    beforeAlt: "Original living room with bulky ottoman squeezing the hallway path",
    afterAlt: "Redesigned living room keeping sofa and walls with round oak table and clear walkway",
    badges: ["Kept sofa & TV in place", "+42 cm walkway to hallway", "Free 2D & 3D planner"],
    plannerHref: "/?preset=living#tool",
    plannerLabel: "Open Living Room Preset (2D / 3D) →",
    aiHref: "/?mode=ai#tool",
    aiLabel: "Try AI Redesign on My Photo",
  },
  "small-apartment": {
    eyebrow: "SMALL APARTMENT & L-SHAPE DEMO",
    title: "Test tight chair pull-outs and L-shape corners before moving",
    summary:
      "Compare a cramped small-apartment corner against a calmer, breathable dining-and-sleep layout. Open our L-Shape Studio preset to drag doors, desks, and beds to exact scale.",
    beforeSrc: "/images/living-room-sofa-window.png",
    afterSrc: "/images/showcase-small-after.jpg",
    beforeAlt: "Original small apartment corner with grey sofa under a high window beside built-in wardrobes",
    afterAlt: "Refreshed small apartment corner keeping the same sofa and wardrobes with warm lighting and full wardrobe clearance",
    badges: ["65+ cm chair pull-out verified", "L-Shape wall cutouts", "No account needed"],
    plannerHref: "/?preset=studio#tool",
    plannerLabel: "Open L-Shape Studio Preset →",
    aiHref: "/?mode=ai#tool",
    aiLabel: "Preview My Small Room in AI",
  },
  rental: {
    eyebrow: "RENTER-FRIENDLY · ZERO DRILLING",
    title: "Refresh a rental bedroom without losing your security deposit",
    summary:
      "Keep landlord furniture and beige walls untouched. Clear floor clutter, anchor zones with a woven rug and sheer curtains, and check door swings to scale before ordering anything.",
    beforeSrc: "/images/showcase-bedroom-before.jpg",
    afterSrc: "/images/showcase-bedroom-after.jpg",
    beforeAlt: "Cluttered rental bedroom with floor boxes and flat overhead glare",
    afterAlt: "Serene renter-friendly bedroom makeover keeping the same bed, dresser, and window",
    badges: ["Zero drilling · Deposit safe", "Under $350 soft refresh", "Declutter + AI restyle"],
    plannerHref: "/?preset=bedroom#tool",
    plannerLabel: "Open Bedroom Preset (2D / 3D) →",
    aiHref: "/?mode=ai#tool",
    aiLabel: "Declutter & Restyle My Rental",
  },
  measure: {
    eyebrow: "TO-SCALE CLEARANCE VERIFIER",
    title: "Turn tape measurements into live walkway & door-swing checks",
    summary:
      "Enter your room width and depth in cm or inches, drop furniture from the catalog, and see live green/amber/red gap measurements — plus instant 3D dollhouse views.",
    beforeSrc: "/images/showcase-office-before.jpg",
    afterSrc: "/images/showcase-office-after.jpg",
    beforeAlt: "Cluttered home office with exposed cables and floor bins",
    afterAlt: "Organized home office with hidden cables, woven baskets, and bright window nook",
    badges: ["Live cm & inch clearance lines", "Multi-door swing checks", "Export blueprint PNG"],
    plannerHref: "/?preset=study#tool",
    plannerLabel: "Open Home Office Preset →",
    aiHref: "/?mode=ai#tool",
    aiLabel: "Upload Room Photo to AI Studio",
  },
  "move-in-day": {
    eyebrow: "MOVE-IN DAY LAYOUT PLANNER",
    title: "Hand movers a to-scale blueprint before the truck arrives",
    summary:
      "Lock heavy beds and sofas first, run Auto-Arrange to compare 3 walkway-safe layouts, and share a single URL link or blueprint PNG with roommates and movers.",
    beforeSrc: "/images/example-rental-living-room.png",
    afterSrc: "/images/showcase-living-after.jpg",
    beforeAlt: "Before move-in layout with squeezed corridor",
    afterAlt: "Solved move-in layout with clear path to hallway",
    badges: ["Empty Room AI Staging", "Shareable room link", "Printable PNG blueprint"],
    plannerHref: "/?preset=living#tool",
    plannerLabel: "Plan Move-In Room Now →",
    aiHref: "/?mode=ai#tool",
    aiLabel: "Stage My Empty Room Photo",
  },
  methodology: {
    eyebrow: "DUAL-ENGINE VERIFICATION",
    title: "Photorealistic AI inspiration paired with real 2D & 3D scale",
    summary:
      "Pure AI renders can hallucinate furniture dimensions. Room Layout combines Gemini photo editing with deterministic 2D collision math and 3D dollhouse views so every suggestion actually fits.",
    beforeSrc: "/images/showcase-bedroom-before.jpg",
    afterSrc: "/images/showcase-bedroom-after.jpg",
    beforeAlt: "Original rental bedroom photo",
    afterAlt: "Verified AI bedroom redesign preserving walls and furniture",
    badges: ["No invented measurements", "Real door & walkway math", "2D + 3D + AI combined"],
    plannerHref: "/?preset=living#tool",
    plannerLabel: "Launch Interactive Studio →",
    aiHref: "/?mode=ai#tool",
    aiLabel: "Try AI Photo Redesign",
  },
};

export default function GuideRoomWidget({ contentKey }: { contentKey: string }) {
  const cfg = GUIDE_CASES[contentKey];
  const sliderRef = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(48);
  const [dragging, setDragging] = useState(false);

  if (!cfg) return null;

  const updateFromClientX = (clientX: number) => {
    const rect = sliderRef.current?.getBoundingClientRect();
    if (!rect || !rect.width) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.max(6, Math.min(94, Math.round(pct))));
  };

  return (
    <section className="gd-widget" aria-label={cfg.title}>
      <div className="gd-widget-grid">
        <div className="gd-slider-wrap">
          <div
            ref={sliderRef}
            className="hs-slider"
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
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {
                /* ignore */
              }
            }}
          >
            <img src={cfg.afterSrc} alt={cfg.afterAlt} className="hs-img" draggable={false} />
            <div className="hs-before-layer" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
              <img src={cfg.beforeSrc} alt={cfg.beforeAlt} className="hs-img" draggable={false} />
            </div>
            <div className="hs-divider" style={{ left: `${split}%` }}>
              <span className="hs-handle" aria-hidden="true">⇄</span>
            </div>
            <span className="hs-badge hs-badge-left">Before</span>
            <span className="hs-badge hs-badge-right">After · Same Room</span>
            <input
              type="range"
              className="hs-range"
              min={6}
              max={94}
              value={split}
              aria-label={`Compare before and after for ${cfg.title}`}
              onChange={(e) => setSplit(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="gd-widget-copy">
          <span className="gd-eyebrow">{cfg.eyebrow}</span>
          <h2>{cfg.title}</h2>
          <p>{cfg.summary}</p>
          <div className="gd-pills">
            {cfg.badges.map((b) => (
              <span key={b}>{b}</span>
            ))}
          </div>
          <div className="gd-ctas">
            <a className="rb-btn rb-btn-primary" href={cfg.plannerHref}>
              {cfg.plannerLabel}
            </a>
            <a className="rb-btn rb-btn-secondary" href={cfg.aiHref}>
              {cfg.aiLabel}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
