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
  /** One per look: doors of one key, width and height share their geometry. */ key: string;
  shape: DoorShape;
  /** Jambs and header. */ frame: number;
  /** The leaf's paint, and its raised parts (panel, ribs). */ leaf: number;
  trim: number;
  /** Bare metal: kick plate, handles, rivets. */ plate: number;
  /** Glass (dark: nothing is lit behind a side door) and what surrounds it. */ pane: number;
  cream: number;
  /** The one loud colour: crash rail, hazard stripes. */ accent: number;
}

export const STYLES = {
  // Last Stop. Faded green paint on dark steel.
  street: {
    key: 'street',
    shape: 'service',
    frame: 0x353c3c,
    leaf: 0x496b63,
    trim: 0x65817a,
    plate: 0x888b85,
    pane: 0x1a292c,
    cream: 0xcfc2ac,
    accent: 0xbda469,
  },
  // Visiting Hours, in the corridors: scrub green with a red crash rail.
  ward: {
    key: 'ward',
    shape: 'ward',
    frame: 0x474f4c,
    leaf: 0x8ba89b,
    trim: 0xadc1ac,
    plate: 0xb4bab5,
    pane: 0x293e41,
    cream: 0xddd7c7,
    accent: 0x974437,
  },
  // Visiting Hours, on bare concrete (plant rooms, the ambulance bay, the roof): a denim service door.
  plant: {
    key: 'plant',
    shape: 'service',
    frame: 0x393d40,
    leaf: 0x495e6a,
    trim: 0x657982,
    plate: 0x969b9f,
    pane: 0x171f25,
    cream: 0xc8b78f,
    accent: 0xc8b78f,
  },
  // Night Freight. Cold steel blue against brick and rust, with a hazard strip.
  freight: {
    key: 'freight',
    shape: 'freight',
    frame: 0x342f2d,
    leaf: 0x43545e,
    trim: 0x65787c,
    plate: 0x949590,
    pane: 0x202627,
    cream: 0xd0cfc4,
    accent: 0xd19b3e,
  },
  // Morning Bell, outdoors: red oak with a cream trim.
  yard: {
    key: 'yard',
    shape: 'school',
    frame: 0x42362f,
    leaf: 0x7d4430,
    trim: 0xbfad8e,
    plate: 0xa17339,
    pane: 0x2e3a3f,
    cream: 0xbfac90,
    accent: 0xc29658,
  },
  // Morning Bell, indoors: the same door in classroom green.
  hall: {
    key: 'hall',
    shape: 'school',
    frame: 0x46433c,
    leaf: 0x526964,
    trim: 0xb6b8a3,
    plate: 0x9a743d,
    pane: 0x27363d,
    cream: 0xd5cbb4,
    accent: 0xc4944b,
  },
} satisfies Record<string, DoorStyle>;

/** Per chapter: the style of a door that faces open ground, and of one that faces a room or a corridor. */
const BY_CHAPTER: Record<string, { out: DoorStyle; in: DoorStyle }> = {
  ch1: { out: STYLES.street, in: STYLES.street },
  ch2: { out: STYLES.plant, in: STYLES.ward },
  ch3: { out: STYLES.freight, in: STYLES.freight },
  ch4: { out: STYLES.yard, in: STYLES.hall },
};

/**
 * The style of the side door (real or look-alike, it must not matter) on the `face` side of tiles `r` of
 * storey `lv`. It faces a room when every tile in front of it has an indoor floor.
 */
export function sideDoorStyle(def: ChapterDef, r: Rect, lv: number, face: RampDir): DoorStyle {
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
