import type { Pickup, Step } from '../../shared/level';

// This affects whether findTarget can offer an interaction. Keep the
// decision common, independent of which scenery hides or lights a prop.
export function consoleId(s?: Step) {
  return s?.kind === 'ride' || s?.kind === 'use' ? (s.target ?? -1) : -1;
}
export function objectiveSwitch(s: Step | undefined, id: number) {
  return consoleId(s) === id || !!(s?.kind === 'split' && s.pair?.includes(id));
}
export function showObjectives(s: Step | undefined, p: { def: Pickup; shown: boolean }) {
  if (p.def.kind === 'obj') p.shown = objectiveSwitch(s, p.def.id);
  else if (p.def.kind === 'item')
    p.shown =
      (s?.kind === 'collect' ||
        s?.kind === 'carry' ||
        !!s?.gates?.some((g) => g.items !== undefined || g.carry !== undefined)) &&
      s.group === p.def.group;
}
