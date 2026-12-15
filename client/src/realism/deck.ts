import { STOREY, TILE } from '../../../shared/constants';
import { F, type ChapterDef } from '../../../shared/level';
// The promenade was authored as sidewalk for navigation. Its exposed
// timber needs to agree across the ground, contacts and footstep voices.
export function timberWalk(d: ChapterDef, lv: number, cell: number, f: number) {
  return (
    f === F.SIDEWALK &&
    (d.id === 'ch6a' || (d.id === 'ch6b' && lv === 1 && d.floor[cell] === F.WATER))
  );
}

export function timberAt(d: ChapterDef, x: number, y: number, z: number) {
  return timberWalk(
    d,
    Math.round(y / STOREY),
    Math.floor(z / TILE) * d.W + Math.floor(x / TILE),
    F.SIDEWALK,
  );
}
