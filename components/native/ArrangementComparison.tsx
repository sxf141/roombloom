import { christmasTrials, CHRISTMAS_GOALS, type ChristmasGoal } from "../../lib/christmas-layout";
import {
  GOAL_NAMES,
  categoryOf,
  formatLength,
  parseFurniture,
  type Advice,
  type Constraint,
  type Goal,
  type MeasureUnit,
} from "../../lib/room-engine";

/** Christmas trials run when a Christmas goal is selected (or when a tree goal has a tree piece or is explicitly chosen). */
export function activeChristmasGoal(names: string[], christmas: ChristmasGoal | null): ChristmasGoal | null {
  if (!christmas) return null;
  if (christmas !== "tree" || names.some((n) => /\btree\b/i.test(n))) return christmas;
  return christmas;
}
export function layoutTrials(names:string[], advice:Advice, goal:Goal, constraint:Constraint, christmas:ChristmasGoal|null, isLivingRoom:boolean) {
  if (christmas && activeChristmasGoal(names, christmas)) return christmasTrials(names, christmas, constraint);
  const pieces = names.map(name => { const key = parseFurniture(name)[0] ?? name; return { name, key, category:categoryOf(key) }; });
  if (isLivingRoom && goal === 'space' && !christmas) {
    const sofa = pieces.find(p => p.category === 'sofa' && p.key !== 'Armchair');
    const small = ['Coffee table', 'Side table', 'Dining chair', 'Office chair', 'Potted plant', 'Floor lamp']
      .map(key => pieces.find(p => p.key === key)).find(Boolean);
    if (sofa && small) {
      const item = small.name.toLowerCase();
      const seat = sofa.name.toLowerCase();
      const measure = `Before and after the move, measure the narrowest clear gap from the ${item}’s route-facing edge to the opposite obstacle. Walk the same route from the doorway both times.`;
      const decide = `If the walk feels comfortable and doors open fully, keep the ${seat} in place. Otherwise, undo the move and test the other layout before shifting the ${seat}.`;
      return { mover: small, fixed: pieces.filter(p => p !== small), plans: [
        ['Clear the middle', `Leave the ${seat} where it is. Try the ${item} along a free room edge, out of the path through the middle.`, measure, decide],
        ['Group by use', `Leave the ${seat} where it is. Try the ${item} beside the ${seat}, with the walking route around the outside of the seating area.`, measure, decide]
      ] };
    }
  }
  const priority = goal === 'desk' ? ['table','chair','lamp'] : goal === 'light' ? ['plant','storage','sofa','chair'] : ['table','chair','plant','lamp','rug'];
  const rank = (c:string) => priority.includes(c) ? priority.indexOf(c) : priority.length;
  const mover = pieces.filter(p => !(constraint === 'rental' && ['tv','storage'].includes(p.category))).sort((a,b) => rank(a.category)-rank(b.category) || Number(advice.move.some(x=>x.name===b.key))-Number(advice.move.some(x=>x.name===a.key)))[0];
  const fixed = pieces.filter(p => p !== mover);
  // Pair with furniture that defines an activity, rather than a detected accessory.
  const anchorOrder = goal === "desk" ? ["table", "chair", "sofa"] : ["sofa", "chair", "bed", "table"];
  const anchor = anchorOrder.map((category) => fixed.find((p) => p.category === category)).find(Boolean);
  const m = mover?.name;
  const side = anchor ? `beside ${anchor.name}` : "where you use it most";
  const plans =
    goal === "light"
      ? [
          [
            "Leave the light path open",
            `Mark a spot for ${m} away from the strongest daylight, toward a room edge.`,
            `Check the width of that spot against ${m}. Compare the light beyond it at the same time of day.`,
            `Light can travel farther, but ${m} may be in shade.`,
          ],
          [
            "Use the brighter side",
            `Try ${m} to one side of the brightest spot rather than directly in front of it.`,
            `Measure the free width there. Check for glare or shade where you use ${m}.`,
            `${m} gets more light but may cast a shadow farther into the room.`,
          ],
        ]
      : goal === "desk"
        ? [
            [
              "Reserve a wall-side work area",
              `Mark a wall-side strip for work. ${mover?.category === "table" ? `Place ${m} lengthwise in that strip.` : `Try ${m} outside that strip to keep it free.`}`,
              "Measure the strip available for work and the clearance behind your working position.",
              "A dedicated strip separates work from other uses but needs uninterrupted wall space.",
            ],
            [
              "Share the activity area",
              `Instead of reserving a wall, mark a shared work spot ${side}. Try ${m} at its edge.`,
              `Measure the gap past ${m} while the work spot is in use.`,
              "Less floor is reserved solely for work, but passing traffic can interrupt it.",
            ],
          ]
        : [
            [
              "Clear the middle",
              `Mark the footprint of ${m} along a free room edge, outside your usual walking line.`,
              `Measure the narrowest gap past ${m} on the route through the middle.`,
              `A direct route takes priority; ${m} may be farther from where you use it.`,
            ],
            [
              "Group by use",
              `Mark a spot for ${m} ${side}. Route foot traffic around the outside of this activity area instead.`,
              `Measure the smallest outside gap with ${m} in the proposed spot.`,
              `${m} stays close at hand, but walking around it may mean a longer route.`,
            ],
          ];
  return { plans, mover, fixed };
}

export default function ArrangementComparison({
  names,
  advice,
  goal,
  constraint,
  values,
  unit = "cm",
  sample,
  christmas,
  trials,
  index,
  onSelect,
}: {
  names: string[];
  advice: Advice;
  goal: Goal;
  constraint: Constraint;
  values: Record<string, number>;
  unit?: MeasureUnit;
  sample: boolean;
  christmas: ChristmasGoal | null;
  trials: ReturnType<typeof layoutTrials>;
  index: number;
  onSelect: (i: number) => void;
}) {
  const { plans, mover, fixed } = trials;
  const rows = advice.measure.filter((r) => values[r.id] !== undefined);
  const [title, move, measure, trade] = plans[index];

  return (
    <section id="rb-arrangements" className="rb-arrangements" aria-labelledby="rb-arr-title" tabIndex={-1}>
      <div className="rb-arr-head">
        <div>
          <p className="rb-arr-kicker">
            {sample ? "Sample room" : "Your room"} · {christmas ? CHRISTMAS_GOALS[christmas] : GOAL_NAMES[goal]}
          </p>
          <h3 id="rb-arr-title">Compare two moves to test</h3>
        </div>
        {mover ? (
          <div className="rb-layout-switch" role="group" aria-label="Choose an arrangement">
            {(plans as readonly (readonly string[])[]).map(([label], i) => (
              <button key={label} type="button" aria-pressed={index === i} onClick={() => onSelect(i)}>
                {i === 0 ? "A" : "B"} · {label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {mover ? (
        <>
          {names.length === 1 && (
            <p className="rb-arr-hint">
              Only one piece listed — add a nearby piece on the left for a more specific route comparison.
            </p>
          )}
          <article data-arrangement={index === 0 ? "a" : "b"} aria-live="polite">
            <h4 className="rb-arr-opt-title">{title}</h4>
            <dl>
              {[
                ["Stays in place", fixed.map((p) => p.name).join(", ") || "No other pieces listed yet."],
                ["Move to test", move],
                ["What to check", measure],
                ["Trade-off", trade],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </article>
          {rows.length > 0 && (
            <p className="rb-arr-measured">
              <strong>Your measurements:</strong>{" "}
              {rows
                .map(
                  (r) =>
                    `${r.what}: ${formatLength(values[r.id], unit)}${r.min && values[r.id] < r.min ? " (tight — test moving a smaller piece)" : ""}`,
                )
                .join(" · ")}
            </p>
          )}
          <p className="rb-arr-foot">
            {constraint === "rental"
              ? "Rental mode: keeps mounted pieces fixed and tests freestanding moves only."
              : constraint === "buynothing"
                ? "Buy-nothing mode: both trials rearrange only what you already own."
                : "Tip: mark the new footprint with painter’s tape before lifting heavy furniture."}
          </p>
        </>
      ) : (
        <p className="rb-arr-hint">
          Add at least one freestanding piece (like a coffee table, chair, or lamp) on the left to compare layout moves.
        </p>
      )}
    </section>
  );
}
