"use client";
import { useRef, useState } from "react";

export interface ShowcaseCase {
  id: string;
  label: string;
  presetRoomId: "living" | "bedroom" | "study" | "studio";
  beforeSrc: string;
  afterSrc: string;
  beforeAlt: string;
  afterAlt: string;
  kept: string;
  gain: string;
  budget: string;
  summary: string;
  furniture: string[];
}

export const SHOWCASE_CASES: ShowcaseCase[] = [
  {
    id: "living",
    label: "Rental Living Room",
    presetRoomId: "living",
    beforeSrc: "/images/example-rental-living-room.png",
    afterSrc: "/images/showcase-living-after.jpg",
    beforeAlt: "Original rental living room with bulky ottoman blocking the hallway path",
    afterAlt: "Redesigned rental living room keeping the same sofa, TV, kitchenette and walls with a clear walkway",
    kept: "Kept brown sofa, TV & speakers",
    gain: "+42 cm walkway to hallway",
    budget: "Under $500 · No drilling",
    summary: "Swapped the bulky center ottoman for a lighter round oak table and unified TV console — opening the route to the door without moving heavy pieces.",
    furniture: ["Three-seat sofa", "Coffee table", "TV stand", "Potted plant", "Floor lamp", "Rug"],
  },
  {
    id: "bedroom",
    label: "Cozy Bedroom",
    presetRoomId: "bedroom",
    beforeSrc: "/images/showcase-bedroom-before.jpg",
    afterSrc: "/images/showcase-bedroom-after.jpg",
    beforeAlt: "Cluttered rental bedroom with unmade bed, cardboard box, hamper, and flat lighting",
    afterAlt: "Serene bedroom makeover keeping the exact grey bed, nightstand, dresser, and window with warm linen and lighting",
    kept: "Kept bed, nightstand & dresser",
    gain: "Cleared back corner + full aisle",
    budget: "Under $350 · Renter-safe",
    summary: "Cleared floor boxes and tangled chargers, anchored the existing bed with a woven rug and sheer curtains, and replaced harsh glare with warm bedside light.",
    furniture: ["Queen bed", "Nightstand", "Dresser", "Potted plant", "Rug"],
  },
  {
    id: "office",
    label: "Home Office",
    presetRoomId: "study",
    beforeSrc: "/images/showcase-office-before.jpg",
    afterSrc: "/images/showcase-office-after.jpg",
    beforeAlt: "Cramped rental home office with tangled desk cables, overflowing bookcase, and storage bins",
    afterAlt: "Bright calm home office keeping the same walnut desk, chair, and bookcase with organized storage and daylight",
    kept: "Kept walnut desk, chair & bookcase",
    gain: "Hidden cables + bright window nook",
    budget: "Under $280 · No renovations",
    summary: "Tucked cables into an under-desk tray, swapped floor bins for matching woven bookcase baskets, and opened the window wall with a warm oak bench.",
    furniture: ["Desk", "Office chair", "Bookcase", "Potted plant", "Rug"],
  },
  {
    id: "small",
    label: "Small Apartment Nook",
    presetRoomId: "studio",
    beforeSrc: "/images/living-room-sofa-window.png",
    afterSrc: "/images/showcase-small-after.jpg",
    beforeAlt: "Bare small apartment corner with grey sofa under a high window beside built-in wardrobes",
    afterAlt: "Cozy renter-friendly small apartment corner keeping the exact grey sofa and wardrobes with warm lighting and clear door swing",
    kept: "Kept grey sofa & built-in wardrobes",
    gain: "Full wardrobe door clearance",
    budget: "Under $300 · Renter-safe",
    summary: "Anchored the existing sofa with a woven rug, slim C-side table, warm lamp and adhesive oak frames while keeping every wardrobe door clear.",
    furniture: ["Loveseat", "Side table", "Rug", "Floor lamp", "Wardrobe"],
  },
];

export interface HeroShowcaseProps {
  headline: string;
  subheadline: string;
  onStartAi: () => void;
  onStartPlanner: () => void;
  onLoadCaseInPlanner: (c: ShowcaseCase) => void;
}

export default function HeroShowcase({
  headline,
  subheadline,
  onStartAi,
  onStartPlanner,
  onLoadCaseInPlanner,
}: HeroShowcaseProps) {
  const [caseIndex, setCaseIndex] = useState(0);
  const [split, setSplit] = useState(46);
  const [dragging, setDragging] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const active = SHOWCASE_CASES[caseIndex];

  const updateSplit = (clientX: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || !rect.width) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.max(5, Math.min(95, Math.round(pct))));
  };

  return (
    <section className="hs-hero" aria-label="Room transformation examples">
      <div className="rb-container hs-grid">
        {/* Left: Outcome-focused value proposition & clear CTAs */}
        <div className="hs-copy">
          <div className="hs-eyebrow">
            <span className="hs-dot" aria-hidden="true" />
            <span>AI Room Redesign + To-Scale 2D Fit Planner</span>
          </div>

          <h1>{headline}</h1>
          <p className="hs-lede">{subheadline}</p>

          <div className="hs-ctas">
            <button type="button" className="hs-btn-primary" onClick={onStartAi}>
              Redesign My Room Photo →
            </button>
            <button type="button" className="hs-btn-secondary" onClick={onStartPlanner}>
              Open 2D Floor Planner
            </button>
          </div>

          <ul className="hs-trust">
            <li>Keeps your real walls &amp; sofa</li>
            <li>Checks real walkway &amp; door clearance</li>
            <li>Free to start · No account needed</li>
          </ul>
        </div>

        {/* Right: Interactive Before / After Proof Slider */}
        <div className="hs-showcase">
          <div
            ref={stageRef}
            className="hs-slider"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDragging(true);
              updateSplit(e.clientX);
            }}
            onPointerMove={(e) => {
              if (dragging) updateSplit(e.clientX);
            }}
            onPointerUp={(e) => {
              setDragging(false);
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {
                /* already released */
              }
            }}
          >
            <img src={active.afterSrc} alt={active.afterAlt} className="hs-img" draggable={false} />
            <div className="hs-before-layer" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
              <img src={active.beforeSrc} alt={active.beforeAlt} className="hs-img" draggable={false} />
            </div>

            <div className="hs-divider" style={{ left: `${split}%` }}>
              <span className="hs-handle" aria-hidden="true">
                ⇄
              </span>
            </div>

            <span className="hs-badge hs-badge-left">Before</span>
            <span className="hs-badge hs-badge-right">After · Same Room</span>
            <span className="hs-drag-hint" aria-hidden="true">
              Drag to compare
            </span>

            <input
              type="range"
              className="hs-range"
              min={5}
              max={95}
              value={split}
              aria-label={`Compare before and after for ${active.label}`}
              onChange={(e) => setSplit(Number(e.target.value))}
            />
          </div>

          {/* Case Switcher & Real Outcome Strip */}
          <div className="hs-meta-bar">
            <div className="hs-case-pills" role="group" aria-label="Choose example room">
              {SHOWCASE_CASES.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  className="hs-case-pill"
                  aria-pressed={caseIndex === idx}
                  onClick={() => {
                    setCaseIndex(idx);
                    setSplit(46);
                  }}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="hs-outcomes">
              <span>{active.kept}</span>
              <span>{active.gain}</span>
              <span>{active.budget}</span>
            </div>

            <div className="hs-case-foot">
              <p>{active.summary}</p>
              <button
                type="button"
                className="hs-try-link"
                onClick={() => onLoadCaseInPlanner(active)}
              >
                Test this room in 2D Planner ↓
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Concise 3-Outcome Proof Strip bridging Hero to Studio */}
      <div className="rb-container hs-pillars" aria-label="What you get">
        <div className="hs-pillar">
          <span className="hs-step-num">01</span>
          <div>
            <strong>Preview real makeovers on your photo</strong>
            <p>See warm, renter-friendly layouts on your actual walls without replacing your sofa.</p>
          </div>
        </div>
        <div className="hs-pillar">
          <span className="hs-step-num">02</span>
          <div>
            <strong>Verify real walkways &amp; door swings in 2D</strong>
            <p>Drag to-scale furniture in cm or inches so nothing blocks a door or squeezes a path.</p>
          </div>
        </div>
        <div className="hs-pillar">
          <span className="hs-step-num">03</span>
          <div>
            <strong>Auto-arrange &amp; export a clear plan</strong>
            <p>Lock heavy pieces in place, compare 3 solved layouts, and save a blueprint PNG.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
