import { categoryOf, parseFurniture, type Constraint } from './room-engine';

export const CHRISTMAS_GOALS = { tree: 'Christmas tree placement', seats: 'Christmas gathering seats', path: 'Clear Christmas walkways' } as const;
export type ChristmasGoal = keyof typeof CHRISTMAS_GOALS;
export type LayoutTrial = [title: string, move: string, measure: string, tradeoff: string];

/** A position to test with tape, never an inference about room geometry or capacity. */
export function christmasTrials(names: string[], goal: ChristmasGoal, constraint: Constraint) {
  const pieces = names.map(name => ({name, kind: categoryOf(parseFurniture(name)[0] ?? name)}));
  const seats = pieces.filter(p => p.kind === 'sofa' || p.kind === 'chair');
  const movable = pieces.filter(p => !(constraint === 'rental' && ['storage','tv'].includes(p.kind)));
  const order = goal === 'seats' ? ['chair','table','plant','lamp','rug','sofa'] : ['table','plant','lamp','chair','rug','sofa'];
  const mover = order.map(c => movable.find(p => p.kind === c)).find(Boolean) ?? movable[0];
  const m = mover?.name ?? 'a movable piece';
  const anchor = seats.find(p=>p !== mover)?.name;
  const near = anchor ? `beside ${anchor}` : 'at one end of the gathering area';
  const seatCheck = seats.length ? `Check access to ${seats.map(p=>p.name).join(' and ')} with people seated.` : 'No seats confirmed; mark any guest seats before judging access.';
  const plans: LayoutTrial[] = goal === 'tree' ? [
    ['Tree at the room edge',`Tape the widest branch outline at a free wall end. Shift ${m} along the wall beyond that outline; leave doors and heat sources clear.`, `Measure branch depth, overhead clearance and the gap to the nearest seat. ${seatCheck}`, 'A wall-end tree leaves the middle for guests, but branches can limit access from one side.'],
    ['Tree beside the gathering area',`Instead of using the wall end, mark a tree spot ${near}. Move ${m} to the opposite edge to keep an outside route open.`, `Measure the gap past the widest branches with seats in use and the door open. ${seatCheck}`, 'Guests can see the tree from closer up, but walking around the group takes more room.']
  ] : goal === 'seats' ? [
    ['Gather seats together',`Mark a conversation group ${near}. ${mover?.kind==='chair' || mover?.kind==='sofa' ? `Turn ${m} toward its center.` : `Move ${m} outside the group to free the center.`}`, `Measure the route behind the group and space for each guest to stand. ${seatCheck}`, 'Face-to-face seats favor conversation; the route around them may be longer.'],
    ['Leave an aisle between guests',`Mark a door-to-door aisle first. Place ${m} along one side rather than grouping pieces across it. Keep guest positions on the edges.`, `Measure the tightest aisle gap with guests sitting and standing. ${seatCheck}`, 'A through aisle makes arrivals easier but puts some guests farther apart.']
  ] : [
    ['Walk through the center',`Trace your usual route from the entry. Shift ${m} to a free wall so neither it nor the proposed tree footprint crosses that line.`, `Measure the pinch point between the tree outline and furniture with doors open. ${seatCheck}`, 'A direct walk is shorter, but seats may need to sit farther apart.'],
    ['Walk around the seating group',`Try ${m} ${near}, inside a taped activity zone. Put the tree outline at the closed end of the zone and test a route around the outside.`, `Measure the outer passage where it passes ${m} and where it turns. ${seatCheck}`, 'Guests can sit closer together; the longer perimeter route needs clearance at its turns.']
  ];
  return {plans, mover, fixed: pieces.filter(p => p !== mover)};
}
