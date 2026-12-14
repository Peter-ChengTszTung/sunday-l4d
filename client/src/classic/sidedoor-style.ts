// What a burst-room side door looks like (sidedoors.ts draws it): painted metal and glass in the chapter's
// own colours, instead of one wooden door everywhere. Nothing but data and one pure function, so that
// scripts/check-bursts.ts can load it without a graphics device.
//
// NO TELL: the style of a door may depend only on what a real door and a look-alike share: the chapter and
// the floor in front of the door's face. Never on the door's kind or id, nor on its own tiles (a real door's
// are floor, a look-alike's are wall). And every style a chapter uses must be worn by real doors AND by
// look-alikes there, or the colour itself would give the door away: `npm run check:bursts` checks that.
import { F, isIndoor, type ChapterDef, type RampDir, type Rect } from '../../../shared/level';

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

const STYLES = {
  // Last Stop. Mint-teal paint on indigo steel: lighter than every facade of the street, never brown.
  street: {
    key: 'street',
    shape: 'service',
    frame: 0x332d5c,
    leaf: 0x3aa79c,
    trim: 0x57bfb0,
    plate: 0xb7b2d8,
    pane: 0x1d1a3d,
    cream: 0xf2e2c4,
    accent: 0xf2e2c4,
  },
  // Visiting Hours, in the corridors: scrub teal against the mint and blush walls, with a pink crash rail.
  ward: {
    key: 'ward',
    shape: 'ward',
    frame: 0x2b5560,
    leaf: 0x3fa3a8,
    trim: 0x62bcbd,
    plate: 0xdde6ea,
    pane: 0x1c2f45,
    cream: 0xfaf2e0,
    accent: 0xffa9c8,
  },
  // Visiting Hours, on bare concrete (plant rooms, the ambulance bay, the roof): a denim service door.
  plant: {
    key: 'plant',
    shape: 'service',
    frame: 0x25304e,
    leaf: 0x4a6fa8,
    trim: 0x6587bd,
    plate: 0xd3dbe6,
    pane: 0x161d38,
    cream: 0xeedfa6,
    accent: 0xeedfa6,
  },
  // Night Freight. Cold steel blue against brick and rust, with a hazard strip.
  freight: {
    key: 'freight',
    shape: 'freight',
    frame: 0x2c2838,
    leaf: 0x5f7fb0,
    trim: 0x8ea6c6,
    plate: 0xc8cede,
    pane: 0x14121e,
    cream: 0xc8cede,
    accent: 0xf2c14e,
  },
  // Morning Bell, outdoors: schoolhouse coral with cream panels, darker than the pastel houses around it.
  yard: {
    key: 'yard',
    shape: 'school',
    frame: 0x5b4f7a,
    leaf: 0xd9675a,
    trim: 0xf6ead6,
    plate: 0xf2cf6b,
    pane: 0x39487c,
    cream: 0xf6ead6,
    accent: 0xf2cf6b,
  },
  // Morning Bell, indoors: the same door in classroom cornflower.
  hall: {
    key: 'hall',
    shape: 'school',
    frame: 0x5b4f7a,
    leaf: 0x5f82cf,
    trim: 0xf6ead6,
    plate: 0xf2cf6b,
    pane: 0x39487c,
    cream: 0xf6ead6,
    accent: 0xf2cf6b,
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
