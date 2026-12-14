// Resolve the physical host once. In particular, the nearest bus can be
// a wreck, and the float door can already be open on the first snapshot.
import type { ChapterDef, Prop, Door, Step } from '../../shared/level';
import { TILE, STOREY } from '../../shared/constants';

export function anchor(p: Prop | Door) {
  return {
    x: (('x0' in p ? p.x0 + p.x1 + 1 : 2 * p.x + p.w) * TILE) / 2,
    z: (('x0' in p ? p.z0 + p.z1 + 1 : 2 * p.z + p.d) * TILE) / 2,
    base: (p.lv ?? 0) * STOREY,
  };
}

export function cueAnchor(def: ChapterDef, s: Step) {
  const cue = s.cue ?? (s.kind === 'ride' ? 'ferris' : undefined);
  if (!cue) return;
  const at = s.target !== undefined ? def.pickups[s.target] : s.at;
  if (!at) return;
  const nearest = <T extends Door | Prop>(group: T[]) => {
    let best: T | undefined,
      dist = Infinity;
    for (const p of group) {
      const { x, z, base } = anchor(p),
        d = Math.hypot(x - at.x, z - at.z, base - (at.y ?? 0));
      if (d < dist) {
        best = p;
        dist = d;
      }
    }
    return best;
  };
  switch (cue) {
    case 'ferris':
      return s.ride && ({ cue, ride: s.ride } as const);
    case 'lift': {
      const door = nearest(def.doors.filter((d) => d.kind === 'lift'));
      return door && ({ cue, door, at } as const);
    }
    case 'float': {
      const doors = def.doors.filter((d) => d.look === 'float');
      const host =
        nearest(doors.filter((d) => s.opens.includes(d.id))) ??
        nearest(doors) ??
        nearest(def.props.filter((p) => p.look === 'float'));
      return host && ({ cue, host } as const);
    }
    case 'monorail':
    case 'tram':
    case 'carousel': {
      const prop = nearest(
        def.props.filter((p) => p.look === cue && (cue === 'carousel' || p.type === 'bus')),
      );
      return prop && ({ cue, prop } as const);
    }
    default:
      cue satisfies never;
  }
}
