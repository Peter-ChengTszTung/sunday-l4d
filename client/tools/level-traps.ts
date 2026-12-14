// Review one fixture without starting a server. Keep the actual chapter's
// position, occlusion fan, lighting and model, including the mounted lamp.
import { TRAP_ST } from '../../shared/constants';
import type { Level } from '../../shared/level';
import type { TrapView } from '../src/trap-state';

export function previewTrap(
  level: Level,
  traps: TrapView,
  eye: { x: number; y: number; z: number },
  state: number,
) {
  if (!Object.values<number>(TRAP_ST).includes(state)) throw Error('Unknown trap state ' + state);
  const distance = (p: typeof eye) => Math.hypot(eye.x - p.x, eye.y - p.y, eye.z - p.z);
  const target = level.def.traps.slice().sort((a, b) => distance(a) - distance(b))[0];
  if (!target || distance(target) > 8) throw Error('No trap within eight metres');
  traps.rearm();
  traps.set(target.id, state, true);
  // The same short blink is visible in each inspector. For a spent
  // light, leave time for the last sparks to subside.
  const phase = target.id * 0.37;
  const time = Math.ceil(phase) + 2 - phase + 0.035 + (state === TRAP_ST.SPENT ? 0.53 : 0);
  return { trap: target.id, kind: target.skin ?? target.kind, state, time };
}
