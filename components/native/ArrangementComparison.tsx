import { christmasTrials, CHRISTMAS_GOALS, type ChristmasGoal } from '../../lib/christmas-layout';
import { GOAL_NAMES, categoryOf, parseFurniture, type Goal, type Constraint, type Advice } from '../../lib/room-engine';

/** Christmas trials run when the goal is a christmas task, or a tree goal whose list actually carries a tree piece. */
export function activeChristmasGoal(names:string[], christmas:ChristmasGoal|null):ChristmasGoal|null {
  if (!christmas) return null;
  if (christmas !== 'tree' || names.some(n => /\btree\b/i.test(n))) return christmas;
  return null;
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
  const anchorOrder = goal === 'desk' ? ['table','chair','sofa'] : ['sofa','chair','bed','table'];
  const anchor = anchorOrder.map(category => fixed.find(p => p.category === category)).find(Boolean);
  const m = mover?.name;
  const side = anchor ? `beside ${anchor.name}` : 'where you use it most';
  const plans = goal === 'light' ? [
    ['Leave the light path open',`Mark a spot for ${m} away from the strongest daylight, toward a room edge.`, `Check the width of that spot against ${m}. Compare the light beyond it at the same time of day.`, `Light can travel farther, but ${m} may be in shade.`],
    ['Use the brighter side',`Try ${m} to one side of the brightest spot rather than directly in front of it.`,`Measure the free width there. Check for glare or shade where you use ${m}.`,`${m} gets more light but may cast a shadow farther into the room.`]
  ] : goal === 'desk' ? [
    ['Reserve a wall-side work area',`Mark a wall-side strip for work. ${mover?.category==='table' ? `Place ${m} lengthwise in that strip.` : `Try ${m} outside that strip to keep it free.`}`,'Measure the strip available for work and the clearance behind your working position.','A dedicated strip separates work from other uses but needs uninterrupted wall space.'],
    ['Share the activity area',`Instead of reserving a wall, mark a shared work spot ${side}. Try ${m} at its edge.`,`Measure the gap past ${m} while the work spot is in use.`,'Less floor is reserved solely for work, but passing traffic can interrupt it.']
  ] : [
    ['Clear the middle',`Mark the footprint of ${m} along a free room edge, outside your usual walking line.`,`Measure the narrowest gap past ${m} on the route through the middle.`,`A direct route takes priority; ${m} may be farther from where you use it.`],
    ['Group by use',`Mark a spot for ${m} ${side}. Route foot traffic around the outside of this activity area instead.`,`Measure the smallest outside gap with ${m} in the proposed spot.`,`${m} stays close at hand, but walking around it may mean a longer route.`]
  ];
  return {plans,mover,fixed};
}
export default function ArrangementComparison({names, advice, goal, constraint, values, sample, christmas, trials, index, onSelect}:{names:string[]; advice:Advice; goal:Goal; constraint:Constraint; values:Record<string,number>; sample:boolean; christmas:ChristmasGoal|null; trials:ReturnType<typeof layoutTrials>; index:number; onSelect:(i:number)=>void}) {
  const {plans,mover,fixed}=trials;
  const rows = advice.measure.filter(r=>values[r.id] !== undefined);
  const [title,move,measure,trade] = plans[index];
  return <section id="rb-arrangements" className="rb-arrangements" aria-labelledby="rb-arr-title" tabIndex={-1}>
    <p className="rb-label">{sample ? 'Sample inventory' : 'Confirmed inventory'} · {christmas ? CHRISTMAS_GOALS[christmas] : GOAL_NAMES[goal]}</p><h3 id="rb-arr-title">Compare two arrangements</h3>
    <p>Placement trials, not a scaled floor plan or an AI rendering. {constraint==='rental' ? 'Keep mounted pieces fixed; test only freestanding moves.' : constraint==='buynothing' ? 'Both trials use only pieces you own.' : 'Mark footprints before moving anything.'}</p>
    {mover ? <>{names.length===1 && <p>Only one piece confirmed. Try these positions if space permits, or add the nearest piece for a more specific comparison.</p>}
    <div className="rb-layout-switch" role="group" aria-label="Choose an arrangement">{(plans as readonly (readonly string[])[]).map(([label],i)=><button key={label} type="button" aria-pressed={index===i} onClick={()=>onSelect(i)}>{i===0?'A':'B'} · {label}</button>)}</div>
    <article data-arrangement={index===0?'a':'b'} aria-live="polite"><h4>{title}</h4><dl>{[['Stays in place',fixed.map(p=>p.name).join(', ') || 'No other pieces confirmed.'],['Move to test',move],['Measure',measure],['Tradeoff',trade]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></article>
    {rows.length>0 && <p><strong>Compare against your measurements:</strong> {rows.map(r=>`${r.what}: ${values[r.id]} cm${r.min && values[r.id]<r.min?' (tight; check this gap first)':''}`).join('; ')}. Remeasure each trial; the original gaps may change.</p>}</> : <p>Which piece is freestanding and safe to move? Add a movable piece to compare positions that need no new mounting points.</p>}
  </section>;
}
