"use client";

import { useRef, useState, type ReactNode } from "react";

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
  "l-shaped-living-room": {
    eyebrow: "L-SHAPE & SECTIONAL FIT CHECKER",
    title: "Test L-shaped cutouts and sectional walkways before moving",
    summary:
      "Toggle L-Shape in our 2D/3D planner to carve your exact wall notch, drop a to-scale 240 × 160 cm L-Sectional sofa, and verify door swings and hallway clearance live.",
    beforeSrc: "/images/example-rental-living-room.png",
    afterSrc: "/images/showcase-living-after.jpg",
    beforeAlt: "Original living room with tight central hallway pinch",
    afterAlt: "Open living room layout with clear hallway path and lighter round table",
    badges: ["True L-Shape wall cutouts", "L-Sectional collision math", "Instant 3D Dollhouse View"],
    plannerHref: "/?preset=studio#tool",
    plannerLabel: "Open L-Shape Preset (2D / 3D) →",
    aiHref: "/?mode=ai#tool",
    aiLabel: "Redesign My Living Room Photo",
  },
  "free-3d-room-planner": {
    eyebrow: "FREE 2D + 3D BROWSER STUDIO",
    title: "Switch from to-scale 2D blueprints to interactive 3D in 1 click",
    summary:
      "Drag furniture in cm or inches, watch live clearance lines update, orbit your room 360° in 3D Dollhouse Preview, and export PNG snapshots free — zero signup required.",
    beforeSrc: "/images/example-rental-living-room.png",
    afterSrc: "/images/showcase-living-after.jpg",
    beforeAlt: "Before room makeover photo",
    afterAlt: "After room makeover keeping real sofa and walls",
    badges: ["100% free · No account", "2D Blueprint + 3D Orbit", "Multi-room local save"],
    plannerHref: "/?preset=living#tool",
    plannerLabel: "Launch Free 2D / 3D Planner →",
    aiHref: "/?mode=ai#tool",
    aiLabel: "Try AI Photo Redesign",
  },
  "bedroom-layout-planner": {
    eyebrow: "10×10 & 12×12 BEDROOM DEMO",
    title: "Check queen bed aisles, closet doors, and calm bedside lighting",
    summary:
      "Drag the slider to preview how clearing floor boxes and anchoring an existing bed transforms a rental bedroom — then verify your exact bed and dresser fit in 2D & 3D.",
    beforeSrc: "/images/showcase-bedroom-before.jpg",
    afterSrc: "/images/showcase-bedroom-after.jpg",
    beforeAlt: "Cluttered rental bedroom before decluttering and layout polish",
    afterAlt: "Calm bedroom makeover keeping the exact grey bed, nightstand, and window",
    badges: ["Queen & single bed presets", "Drawer & door-swing alerts", "Inches & cm toggle"],
    plannerHref: "/?preset=bedroom#tool",
    plannerLabel: "Open Bedroom Preset (2D / 3D) →",
    aiHref: "/?mode=ai#tool",
    aiLabel: "Preview My Bedroom in AI",
  },
  "studio-apartment-layout": {
    eyebrow: "STUDIO ZONING · 2D & 3D",
    title: "Separate sleep, lounge, and desk zones inside one open room",
    summary:
      "Use our L-Shape Studio preset to balance a bed, loveseat, desk, and two doors without blocking daylight or trapping walkways.",
    beforeSrc: "/images/living-room-sofa-window.png",
    afterSrc: "/images/showcase-small-after.jpg",
    beforeAlt: "Original compact apartment sofa corner beside built-in wardrobe",
    afterAlt: "Warm studio nook keeping existing grey sofa and full wardrobe door swing",
    badges: ["L-Shape studio template", "Zone with rugs & dividers", "Compare versions in My Rooms"],
    plannerHref: "/?preset=studio#tool",
    plannerLabel: "Open Studio Preset (2D / 3D) →",
    aiHref: "/?mode=ai#tool",
    aiLabel: "Restyle My Studio Photo",
  },
  "empty-room-virtual-staging": {
    eyebrow: "EMPTY ROOM AI STAGING",
    title: "Stage bare rentals & move-in rooms while keeping real walls intact",
    summary:
      "Choose Empty Staging mode across 10 interior palettes, refine details conversationally, and send recommended furniture sizes into the 2D/3D planner to prove everything fits.",
    beforeSrc: "/images/living-room-sofa-window.png",
    afterSrc: "/images/showcase-small-after.jpg",
    beforeAlt: "Sparse bare apartment corner before virtual staging",
    afterAlt: "Warm virtually staged apartment nook with rug, lighting, and decor",
    badges: ["2 free daily AI previews", "$9 one-time Room Pass", "Real 2D scale verification"],
    plannerHref: "/?mode=ai#tool",
    plannerLabel: "Stage My Empty Room Photo →",
    aiHref: "/?preset=living#tool",
    aiLabel: "Check Scale in 2D / 3D",
  },
  "ai-room-declutter": {
    eyebrow: "1-CLICK AI ROOM DECLUTTER",
    title: "Clear boxes, cables, and floor mess without replacing your furniture",
    summary:
      "Drag to see how clearing desk wires and floor bins opens up a rental study while keeping the exact walnut desk, bookcase, chair, and window untouched.",
    beforeSrc: "/images/showcase-office-before.jpg",
    afterSrc: "/images/showcase-office-after.jpg",
    beforeAlt: "Cluttered rental home office with visible cables and floor bins",
    afterAlt: "Decluttered home office keeping the same desk, chair, and bookcase",
    badges: ["1-click Declutter Room mode", "Brush Mask single-item erase", "Zero account to try"],
    plannerHref: "/?mode=ai#tool",
    plannerLabel: "Declutter My Room Photo →",
    aiHref: "/?preset=study#tool",
    aiLabel: "Re-Plan Room in 2D / 3D",
  },
  "try-furniture-in-my-room": {
    eyebrow: "TRY ANY STORE ITEM IN YOUR ROOM",
    title: "Preview a real sofa, coffee table, or rug in your room before buying",
    summary:
      "Upload your room photo plus any product screenshot from IKEA, Amazon, or Wayfair in Try a Product mode — then verify exact cm/in walkways in the 2D/3D planner.",
    beforeSrc: "/images/example-rental-living-room.png",
    afterSrc: "/images/showcase-living-after.jpg",
    beforeAlt: "Living room before swapping bulky ottoman for round oak coffee table",
    afterAlt: "Living room preview with new round oak coffee table and slatted console",
    badges: ["Works with any brand", "Shoppable Amazon/IKEA/Wayfair", "1-click 2D size test"],
    plannerHref: "/?mode=ai#tool",
    plannerLabel: "Try a Product in My Room →",
    aiHref: "/?preset=living#tool",
    aiLabel: "Test Exact Size in 2D / 3D",
  },
  "home-office-layout": {
    eyebrow: "HOME OFFICE FLOW & DAYLIGHT",
    title: "Fix monitor glare, cable clutter, and chair roll-out clearance",
    summary:
      "Compare a cramped cable-tangled study against an organized daylight nook keeping the exact desk and bookcase, then test your exact desk dimensions in 2D & 3D.",
    beforeSrc: "/images/showcase-office-before.jpg",
    afterSrc: "/images/showcase-office-after.jpg",
    beforeAlt: "Original home office with floor clutter and tangled desk cables",
    afterAlt: "Calm organized home office with woven bookcase baskets and bright window bench",
    badges: ["Desk & chair roll-out math", "Under-$300 renter upgrades", "2D Blueprint + 3D View"],
    plannerHref: "/?preset=study#tool",
    plannerLabel: "Open Home Office Preset →",
    aiHref: "/?mode=ai#tool",
    aiLabel: "Declutter & Restyle Office",
  },
  "alt-planner-5d": {
    eyebrow: "NO-SIGNUP 2D/3D + AI ALTERNATIVE",
    title: "Skip locked furniture catalogs and mandatory account walls",
    summary:
      "Every furniture piece, L-shape room cutout, 3D dollhouse orbit, PNG export, and URL share link is free — paired with 6 real-photo AI redesign modes.",
    beforeSrc: "/images/example-rental-living-room.png",
    afterSrc: "/images/showcase-living-after.jpg",
    beforeAlt: "Original room before layout check and AI makeover",
    afterAlt: "Redesigned living room verified for walkway clearance",
    badges: ["Zero signup required", "All 21 pieces unlocked free", "Built-in AI photo studio"],
    plannerHref: "/?preset=living#tool",
    plannerLabel: "Try Free 2D / 3D Planner →",
    aiHref: "/pricing/",
    aiLabel: "View $0 & $9 Pricing",
  },
  "alt-ikea-kreativ": {
    eyebrow: "ANY-BRAND ROOM VISUALIZER",
    title: "Keep the sofa you own and test pieces from any retailer",
    summary:
      "Preview furniture screenshots from IKEA, Amazon, Wayfair, or secondhand listings right inside your real room photo, then verify exact door swings in 2D.",
    beforeSrc: "/images/example-rental-living-room.png",
    afterSrc: "/images/showcase-living-after.jpg",
    beforeAlt: "Original rental room keeping existing brown sofa",
    afterAlt: "Updated room pairing existing sofa with new round oak table and console",
    badges: ["Any brand + owned furniture", "Try a Product photo upload", "Real 2D blueprint export"],
    plannerHref: "/?mode=ai#tool",
    plannerLabel: "Try Any Item in My Room →",
    aiHref: "/?preset=living#tool",
    aiLabel: "Open 2D / 3D Planner",
  },
  "alt-reimaginehome": {
    eyebrow: "NO RECURRING SUBSCRIPTION LOCK-IN",
    title: "Pay $9 once for 30 credits — and verify every size to scale in 2D",
    summary:
      "Get Rearrange, Full Restyle, Empty Staging, Declutter, Brush Mask Edit, and Try a Product backed by a $9 non-expiring Room Pass instead of $19–$36/month plans.",
    beforeSrc: "/images/showcase-bedroom-before.jpg",
    afterSrc: "/images/showcase-bedroom-after.jpg",
    beforeAlt: "Original bedroom photo before AI refresh",
    afterAlt: "Photorealistic bedroom makeover preserving bed, dresser, and window",
    badges: ["$9 one-time (30 credits)", "2 free daily previews", "2D & 3D scale verification"],
    plannerHref: "/?mode=ai#tool",
    plannerLabel: "Try Free AI Redesign →",
    aiHref: "/pricing/",
    aiLabel: "Compare $9 Room Pass",
  },
  "alt-homestyler": {
    eyebrow: "LIGHTWEIGHT BROWSER 2D & 3D",
    title: "Verify your apartment layout in 60 seconds without heavy CAD bloat",
    summary:
      "Instant SVG 2D blueprints, live walkway clearance badges, Auto-Arrange, 3D Dollhouse Preview, and real-photo AI makeovers — runs smoothly on laptops and phones.",
    beforeSrc: "/images/showcase-office-before.jpg",
    afterSrc: "/images/showcase-office-after.jpg",
    beforeAlt: "Original home study photo",
    afterAlt: "Refreshed home study verified with clear aisles and storage",
    badges: ["Instant browser load", "Auto-Arrange 3 layouts", "No account required"],
    plannerHref: "/?preset=living#tool",
    plannerLabel: "Launch 2D / 3D Studio →",
    aiHref: "/?mode=ai#tool",
    aiLabel: "Try AI Photo Redesign",
  },
};

export default function GuideRoomWidget({ contentKey, entryActions }: { contentKey: string; entryActions?: ReactNode }) {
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
      {entryActions}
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
              onPointerDown={entryActions ? (event) => event.stopPropagation() : undefined}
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
          {!entryActions && <div className="gd-ctas">
            <a className="rb-btn rb-btn-primary" href={cfg.plannerHref}>
              {cfg.plannerLabel}
            </a>
            <a className="rb-btn rb-btn-secondary" href={cfg.aiHref}>
              {cfg.aiLabel}
            </a>
          </div>}
        </div>
      </div>
    </section>
  );
}
