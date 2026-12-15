// What a burst-room side door looks like (sidedoors.ts draws it): painted metal and glass in the chapter's
// own colours, instead of one wooden door everywhere. Nothing but data and one pure function, so that
// scripts/check-bursts.ts can load it without a graphics device.
//
// NO TELL: the style of a door may depend only on what a real door and a look-alike share: the chapter and
// the floor in front of the door's face. Never on the door's kind or id, nor on its own tiles (a real door's
// are floor, a look-alike's are wall). And every style a chapter uses must be worn by real doors AND by
// look-alikes there, or the colour itself would give the door away: `npm run check:bursts` checks that.
import { F, isIndoor, type ChapterDef, type RampDir, type Rect } from '../../shared/level';

/**
 * - `service`: a street service door. Kick plate, pressed panel, push bar, a small wired-glass window; vent slats over it.
 * - `ward`: a hospital ward door. Tall kick plate, crash rail, push plate, a slim window by the meeting edge; a sign board over it.
 * - `freight`: a shed's steel door. Hazard strip, three riveted ribs, a peephole hatch, a pull bar; a striped plate over it.
 * - `school`: a painted panel door. Brass kick plate, a cream panel, a four-pane window; a transom window over it.
 */
export type DoorShape = 'service' | 'ward' | 'freight' | 'school';
export interface DoorStyle {
  /** One per look: doors of one key, width and height share their geometry. */ key: DoorKey;
  shape: DoorShape;
  /** Jambs and header. */ frame: number;
  /** The leaf's paint, and its raised parts (panel, ribs). */ leaf: number;
  trim: number;
  /** Bare metal: kick plate, handles, rivets. */ plate: number;
  /** Glass (dark: nothing is lit behind a side door) and what surrounds it. */ pane: number;
  cream: number;
  /** The one loud colour: crash rail, hazard stripes. */ accent: number;
}

// Only paint differs between the two palettes. A palette must cover
// every door family. Chapter and facing determine the shape once.
const shapes = {
  street: 'service',
  ward: 'ward',
  plant: 'service',
  freight: 'freight',
  yard: 'school',
  hall: 'school',
} as const satisfies Record<string, DoorShape>;
type DoorKey = keyof typeof shapes;
export type DoorStyles = Record<DoorKey, DoorStyle>;
export function paintDoors(paint: Record<DoorKey, Omit<DoorStyle, 'shape' | 'key'>>): DoorStyles {
  const styles = {} as DoorStyles;
  for (const key of Object.keys(shapes) as DoorKey[])
    styles[key] = { key, shape: shapes[key], ...paint[key] };
  return styles;
}

export const jambWidth = 0.16,
  slabHeight = 3.2;
/** Per chapter: the style of a door that faces open ground, and of one that faces a room or a corridor. */
const BY_CHAPTER: Record<string, { out: DoorKey; in: DoorKey }> = {
  ch1: { out: 'street', in: 'street' },
  ch2: { out: 'plant', in: 'ward' },
  ch3: { out: 'freight', in: 'freight' },
  ch4: { out: 'yard', in: 'hall' },
};

/**
 * The style of the side door (real or look-alike, it must not matter) on the `face` side of tiles `r` of
 * storey `lv`. It faces a room when every tile in front of it has an indoor floor.
 */
export function sideDoorKey(def: ChapterDef, r: Rect, lv: number, face: RampDir): DoorKey {
  const set = BY_CHAPTER[def.id] ?? BY_CHAPTER.ch1;
  if (set.in === set.out) return set.out;
  const dx = face === '+x' ? 1 : face === '-x' ? -1 : 0,
    dz = face === '+z' ? 1 : face === '-z' ? -1 : 0;
  for (let z = r.z0; z <= r.z1; z++)
    for (let x = r.x0; x <= r.x1; x++) {
      const fx = (dx > 0 ? r.x1 : dx < 0 ? r.x0 : x) + dx,
        fz = (dz > 0 ? r.z1 : dz < 0 ? r.z0 : z) + dz;
      if (fx < 0 || fz < 0 || fx >= def.W || fz >= def.H) return set.out;
      const f = def.floor[lv * def.W * def.H + fz * def.W + fx];
      if (f === F.NONE || !isIndoor(f)) return set.out;
    }
  return set.in;
}
