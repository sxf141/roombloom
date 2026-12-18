"use client";
import { useState } from "react";
import type { UiStrings } from "../../lib/ui-strings";
import HeroShowcase, { type ShowcaseCase } from "./HeroShowcase";
import RoomTool, { type ExternalRoomImport, type StudioMode } from "./RoomTool";

export default function HomeExperience({
  strings,
  h1,
  heroText,
}: {
  strings: UiStrings;
  h1: string;
  heroText: string;
}) {
  const [studioMode, setStudioMode] = useState<StudioMode>("planner");
  const [externalImport, setExternalImport] = useState<ExternalRoomImport | null>(null);

  const scrollToStudio = () => {
    const el = document.getElementById("tool");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const openStudio = (mode: StudioMode) => {
    setStudioMode(mode);
    scrollToStudio();
  };

  const loadShowcaseInPlanner = (c: ShowcaseCase) => {
    setStudioMode("planner");
    setExternalImport({
      seq: Date.now(),
      presetId: c.presetRoomId,
      names: c.furniture,
      note: `Loaded "${c.label}" layout (${c.kept}). Drag pieces or click Auto-Arrange to test clearances.`,
    });
    scrollToStudio();
  };

  return (
    <>
      <HeroShowcase
        headline={h1 || "See your room transformed before moving a single piece."}
        subheadline={
          heroText ||
          "Keep your sofa and walls intact. Preview realistic renter-friendly makeovers and verify walkways to scale — free, with no account needed."
        }
        onStartAi={() => openStudio("ai")}
        onStartPlanner={() => openStudio("planner")}
        onLoadCaseInPlanner={loadShowcaseInPlanner}
      />

      <section className="rb-first st-studio-section" id="tool" aria-label="Interactive Room Studio">
        <div className="rb-container">
          <div className="st-section-head">
            <div>
              <span className="st-section-eyebrow">Interactive Studio · Free to try</span>
              <h2>Try it on your own room</h2>
            </div>
            <p className="st-section-sub">
              Drag to-scale furniture in the 2D Floor Planner to verify clearances, or switch to AI Photo Redesign to preview a real makeover on your photo.
            </p>
          </div>
          <RoomTool
            strings={strings}
            mode={studioMode}
            onModeChange={setStudioMode}
            externalImport={externalImport}
          />
        </div>
      </section>
    </>
  );
}
