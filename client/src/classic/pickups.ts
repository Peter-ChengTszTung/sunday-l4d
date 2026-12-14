// Pickup models: supplies (medkit, vest, ammo), the small medical items and the quest items. Pure
// geometry, so the world (world.ts) and the guide page (tools/guide.ts) draw the very same models.
import {
  type Geo,
  box,
  cylinder,
  star,
  make,
  merge,
  inflateBox,
  inflateSmooth,
  insideOut,
  trs,
  unionHull,
  trimHulls,
} from '../geo';

const cube = box();
/** Ink for hull geometry drawn by the lit toon material (a touch darker than INK, since lights add to it). */
export const INK_LIT = 0x150f1f;

// Pickup models are one mesh each, shared by every pickup of that kind: the toon parts plus their
// ink hull wound inside-out and coloured ink, so a single back-face-culled toon draw shows both.
export type BoxPart = [
  w: number,
  h: number,
  d: number,
  color: number,
  x?: number,
  y?: number,
  z?: number,
  ink?: number,
];
const inkModel = (parts: BoxPart[], extra: Geo[] = []): Geo => inkGeo(parts, extra);
/** Each single part's hull → that part (for `trimHulls`). Group hulls (`inkGroup`) have none. */
const hullOf = new WeakMap<Geo, Geo>();
export function inkGeo(parts: BoxPart[], extra: Geo[] = []): Geo {
  const list: Geo[] = [...extra];
  for (const [w, h, d, color, x = 0, y = 0, z = 0, t = 0.03] of parts) {
    const m = trs(x, y, z, 0, 0, 0, w, h, d),
      solid = make(cube, color, m);
    list.push(solid);
    if (t > 0) {
      const hull = insideOut(make(inflateBox(cube, t / w, t / h, t / d), INK_LIT, m));
      hullOf.set(hull, solid);
      list.push(hull);
    }
  }
  // No outline floating in front of another part (geo.ts trimHulls): pair each part with its own hull.
  const hulls = new Set(list.filter((g) => hullOf.has(g) || isInk(g)));
  const solids = list.filter((g) => !hulls.has(g));
  const pairs = solids.map((solid) => ({ solid, hull: null as Geo | null }));
  for (const h of hulls) {
    const own = hullOf.get(h);
    const k = own ? solids.indexOf(own) : -1;
    if (k >= 0) pairs[k].hull = h;
  }
  trimHulls(pairs);
  return merge([
    ...pairs.map((p) => p.solid),
    ...pairs.flatMap((p) => (p.hull ? [p.hull] : [])),
    ...[...hulls].filter((h) => !hullOf.has(h) || solids.indexOf(hullOf.get(h)!) < 0),
  ]);
}
const isInk = (g: Geo): boolean =>
  g.col.length > 0 &&
  Math.abs(g.col[0] - 0x15 / 255) < 1e-4 &&
  Math.abs(g.col[1] - 0x0f / 255) < 1e-4 &&
  Math.abs(g.col[2] - 0x1f / 255) < 1e-4;
/**
 * Axis-aligned boxes that read as one shape (a cross, a handle), drawn without their own hulls, plus one
 * ink hull round them all (geo.ts `unionHull`): a hull per box drew dark strips across its flush neighbours.
 */
const inkGroup = (parts: BoxPart[], t: number): Geo[] => [
  ...parts.map(([w, h, d, c, x = 0, y = 0, z = 0]) =>
    make(cube, c, trs(x, y, z, 0, 0, 0, w, h, d)),
  ),
  insideOut(
    make(
      unionHull(
        parts.map(([w, h, d, , x = 0, y = 0, z = 0]) => ({
          lo: [x - w / 2, y - h / 2, z - d / 2],
          hi: [x + w / 2, y + h / 2, z + d / 2],
        })),
        t,
      ),
      INK_LIT,
    ),
  ),
];
/** Round pickup part (cylinder along Y: radius r, height h) with its ink hull; `rTop` < 1 tapers it (0 = cone). */
const round = (
  r: number,
  h: number,
  color: number,
  x: number,
  y: number,
  z: number,
  rTop = 1,
  t = 0.025,
): Geo[] => {
  const g = make(cylinder(10, rTop), color, trs(x, y, z, 0, 0, 0, r, h, r));
  if (t <= 0) return [g];
  const hull = insideOut(inflateSmooth(make(g, INK_LIT), t));
  hullOf.set(hull, g);
  return [g, hull];
};
/** Flat trim box turned by `rz` about Z (no ink): embossing and diagonal marks. */
const slash = (
  w: number,
  h: number,
  d: number,
  color: number,
  x: number,
  y: number,
  rz: number,
): Geo => make(cube, color, trs(x, y, 0, 0, 0, rz, w, h, d));
/** A cartridge standing on the ammo crate: brass case and rim, copper nose. */
const bullet = (x: number, z: number): Geo[] => [
  ...round(0.05, 0.2, 0xffc94a, x, 0.28, z),
  ...round(0.058, 0.025, 0xc9a04a, x, 0.19, z, 1, 0),
  ...round(0.05, 0.09, 0xff8a5c, x, 0.425, z, 0.25),
];
// Trim parts have ink 0 (a trailing 0): they sit a hair proud of the face they decorate.
const FLOAT: Record<string, () => Geo> = {
  // First-aid case: red cross both sides, lid seam, two brass latches a side, red base band, carry handle.
  medkit: () =>
    inkModel(
      [
        [0.55, 0.38, 0.28, 0xfff5f5],
        [0.3, 0.09, 0.3, 0xff4d6d, 0, -0.03, 0, 0],
        [0.09, 0.3, 0.3, 0xff4d6d, 0, -0.03, 0, 0],
        [0.56, 0.018, 0.29, 0xcfc8d8, 0, 0.14, 0, 0],
        [0.56, 0.054, 0.29, 0xff4d6d, 0, -0.165, 0, 0],
        [0.06, 0.07, 0.31, 0xffd43b, -0.19, 0.14, 0, 0],
        [0.06, 0.07, 0.31, 0xffd43b, 0.19, 0.14, 0, 0],
      ],
      inkGroup(
        [
          [0.05, 0.07, 0.06, 0x54506e, -0.1, 0.22, 0],
          [0.05, 0.07, 0.06, 0x54506e, 0.1, 0.22, 0],
          [0.26, 0.045, 0.07, 0x54506e, 0, 0.27, 0],
        ],
        0.02,
      ),
    ), // the handle, one outline
  // Pillow Vest: a plump pillow with two straps, shoulder pads, a buckled belt, a heart patch and tufting buttons.
  armor: () =>
    inkModel([
      [0.5, 0.56, 0.2, 0xf6f2ff],
      [0.08, 0.6, 0.22, 0x74c0fc, -0.14, 0, 0, 0],
      [0.08, 0.6, 0.22, 0x74c0fc, 0.14, 0, 0, 0],
      [0.52, 0.07, 0.23, 0x4a78c2, 0, -0.08, 0, 0], // belt a hair deeper than the straps: same depth z-fought where they cross
      [0.13, 0.07, 0.25, 0x4a78c2, -0.14, 0.3, 0, 0.02],
      [0.13, 0.07, 0.25, 0x4a78c2, 0.14, 0.3, 0, 0.02],
      [0.11, 0.11, 0.24, 0xffd43b, 0, -0.08, 0, 0],
      [0.05, 0.05, 0.25, 0x4a78c2, 0, -0.08, 0, 0],
      [0.09, 0.08, 0.215, 0xff8fab, 0, 0.13, 0, 0],
      [0.04, 0.04, 0.215, 0xcfc4ea, 0, -0.2, 0, 0],
      [0.04, 0.04, 0.215, 0xcfc4ea, -0.21, 0.2, 0, 0],
      [0.04, 0.04, 0.215, 0xcfc4ea, 0.21, 0.2, 0, 0],
      [0.04, 0.04, 0.215, 0xcfc4ea, -0.21, -0.2, 0, 0],
      [0.04, 0.04, 0.215, 0xcfc4ea, 0.21, -0.2, 0, 0],
    ]),
  // Ammo crate: darker end caps, lid seam, rope-handle blocks on the ends, five loose cartridges standing on top.
  ammo: () =>
    inkModel(
      [
        [0.62, 0.36, 0.42, 0x7fa650],
        [0.64, 0.1, 0.44, 0xffd43b, 0, -0.02, 0, 0],
        [0.09, 0.37, 0.43, 0x5f8040, -0.27, 0, 0, 0],
        [0.09, 0.37, 0.43, 0x5f8040, 0.27, 0, 0, 0],
        [0.63, 0.018, 0.43, 0x5f8040, 0, 0.11, 0, 0],
        [0.05, 0.07, 0.2, 0x54506e, -0.33, 0.06, 0, 0.02],
        [0.05, 0.07, 0.2, 0x54506e, 0.33, 0.06, 0, 0.02],
        [0.1, 0.104, 0.445, 0x2b2540, 0, -0.02, 0, 0],
      ],
      [
        ...bullet(-0.17, 0.07),
        ...bullet(0, 0.07),
        ...bullet(0.17, 0.07),
        ...bullet(-0.085, -0.08),
        ...bullet(0.085, -0.08),
      ],
    ),
  // Jerry can: embossed X on both faces, dark base, carry handle, capped spout.
  fuel: () =>
    inkModel(
      [
        [0.42, 0.55, 0.26, 0xe8413c],
        [0.1, 0.14, 0.1, 0xffd43b, 0.12, 0.33, 0],
        [0.05, 0.05, 0.05, 0x2b2540, 0.12, 0.42, 0, 0.02],
        [0.43, 0.06, 0.27, 0xb8322e, 0, -0.25, 0, 0],
        [0.43, 0.025, 0.27, 0xb8322e, 0, 0.2, 0, 0],
        [0.045, 0.09, 0.08, 0xb8322e, -0.17, 0.31, 0, 0.02],
        [0.045, 0.09, 0.08, 0xb8322e, -0.01, 0.31, 0, 0.02],
        [0.22, 0.045, 0.09, 0x2b2540, -0.09, 0.37, 0, 0.02],
      ],
      [
        slash(0.42, 0.04, 0.275, 0xc92a2a, 0, -0.03, 0.75),
        slash(0.42, 0.04, 0.275, 0xc92a2a, 0, -0.03, -0.75),
      ],
    ),
  // Cartridge fuse: glass barrel with a glowing filament, brass caps, steel end prongs.
  fuse: () =>
    inkModel([
      [0.18, 0.5, 0.18, 0xe8e6f2],
      [0.22, 0.08, 0.22, 0xc9a04a, 0, -0.22, 0],
      [0.22, 0.08, 0.22, 0xc9a04a, 0, 0.22, 0],
      [0.19, 0.26, 0.1, 0x99d5ff, 0, 0, 0, 0],
      [0.1, 0.26, 0.19, 0x99d5ff, 0, 0, 0, 0],
      [0.195, 0.2, 0.025, 0xffd43b, 0, 0, 0, 0],
      [0.025, 0.2, 0.195, 0xffd43b, 0, 0, 0, 0],
      [0.09, 0.07, 0.09, 0x8f93a8, 0, -0.29, 0, 0.02],
      [0.09, 0.07, 0.09, 0x8f93a8, 0, 0.29, 0, 0.02],
      [0.225, 0.02, 0.225, 0xa07c30, 0, -0.2, 0, 0],
      [0.225, 0.02, 0.225, 0xa07c30, 0, 0.2, 0, 0],
    ]),
  // Staff keycard: magnetic stripe, gold chip, photo, two lines of print, a clip and a red lanyard.
  keycard: () =>
    inkModel([
      [0.45, 0.3, 0.04, 0x74c0fc],
      [0.455, 0.06, 0.05, 0x2b2540, 0, 0.06, 0, 0],
      [0.09, 0.08, 0.05, 0xffd43b, -0.14, -0.06, 0, 0],
      [0.11, 0.11, 0.05, 0xfff5f5, 0.13, -0.065, 0, 0],
      [0.06, 0.05, 0.055, 0xffb4a2, 0.13, -0.05, 0, 0],
      [0.13, 0.016, 0.05, 0xe7f5ff, -0.02, -0.03, 0, 0],
      [0.09, 0.016, 0.05, 0xe7f5ff, -0.04, -0.07, 0, 0],
      [0.1, 0.05, 0.05, 0x8f93a8, 0, 0.17, 0, 0.02],
      [0.045, 0.16, 0.02, 0xff6b6b, 0, 0.27, 0, 0.02],
    ]),
  // Medicine box: teal band with a white cross, lid flap, and a pill bottle standing on top.
  medicine: () =>
    inkModel(
      [
        [0.4, 0.32, 0.3, 0xffffff],
        [0.41, 0.1, 0.31, 0x39c5bb, 0, -0.03, 0, 0],
        [0.08, 0.026, 0.32, 0xffffff, -0.1, -0.03, 0, 0],
        [0.026, 0.08, 0.32, 0xffffff, -0.1, -0.03, 0, 0],
        [0.14, 0.02, 0.315, 0xffffff, 0.08, -0.03, 0, 0],
        [0.41, 0.016, 0.31, 0xcfc8d8, 0, 0.1, 0, 0],
      ],
      [
        ...round(0.07, 0.16, 0xffa94d, 0.08, 0.24, 0),
        ...round(0.073, 0.05, 0xfff5f5, 0.08, 0.24, 0, 1, 0),
        ...round(0.078, 0.05, 0xffffff, 0.08, 0.34, 0),
      ],
    ),
  // Cassette tape: cream label with a red stripe, two reel hubs and a window, a raised lower lip, corner screws.
  tape: () =>
    inkModel([
      [0.4, 0.26, 0.08, 0x2b2540],
      [0.32, 0.13, 0.09, 0xfff1c9, 0, 0.02, 0, 0],
      [0.324, 0.022, 0.092, 0xff6b6b, 0, 0.065, 0, 0],
      [0.06, 0.06, 0.095, 0x2b2540, -0.085, 0.005, 0, 0],
      [0.06, 0.06, 0.095, 0x2b2540, 0.085, 0.005, 0, 0],
      [0.025, 0.025, 0.1, 0xfff5f5, -0.085, 0.005, 0, 0],
      [0.025, 0.025, 0.1, 0xfff5f5, 0.085, 0.005, 0, 0],
      [0.08, 0.04, 0.093, 0x8f93a8, 0, 0.005, 0, 0],
      [0.24, 0.05, 0.1, 0x3d3955, 0, -0.1, 0, 0],
      [0.022, 0.022, 0.086, 0x8f93a8, -0.175, 0.105, 0, 0],
      [0.022, 0.022, 0.086, 0x8f93a8, 0.175, 0.105, 0, 0],
      [0.022, 0.022, 0.086, 0x8f93a8, -0.175, -0.105, 0, 0],
      [0.022, 0.022, 0.086, 0x8f93a8, 0.175, -0.105, 0, 0],
    ]),
  // Car battery (and any other spare part): dark top plate, red and black terminal posts, yellow cell caps, a warning stripe.
  part: () =>
    inkModel(
      [
        [0.4, 0.4, 0.4, 0x8f93a8],
        [0.2, 0.2, 0.42, 0xffd43b, 0, -0.02, 0, 0],
        [0.41, 0.06, 0.41, 0x54506e, 0, 0.18, 0, 0],
        [0.41, 0.03, 0.41, 0x6f7388, 0, -0.17, 0, 0],
        [0.05, 0.12, 0.425, 0x2b2540, 0, -0.02, 0, 0],
        [0.045, 0.035, 0.045, 0xffd43b, -0.1, 0.22, 0.1, 0.015],
        [0.045, 0.035, 0.045, 0xffd43b, 0, 0.22, 0.1, 0.015],
        [0.045, 0.035, 0.045, 0xffd43b, 0.1, 0.22, 0.1, 0.015],
      ],
      [
        ...round(0.04, 0.09, 0xff6b6b, -0.11, 0.25, -0.08),
        ...round(0.04, 0.09, 0x2b2540, 0.11, 0.25, -0.08),
      ],
    ),
};
// Small medical items: each floats under a green cross, so they read as "health" from across a room.
// One outline round the whole cross (inkGroup): a hull per bar drew dark strips across the other bar.
const SIGN = (): Geo[] =>
  inkGroup(
    [
      [0.17, 0.055, 0.055, 0x51cf66, 0, 0.44, 0],
      [0.055, 0.17, 0.055, 0x51cf66, 0, 0.44, 0],
    ],
    0.018,
  );
// Boo-Boo Plaster: a tin of plasters with one printed on the lid and a loose one stuck across the corner.
FLOAT.plaster = () =>
  inkModel(
    [
      [0.4, 0.26, 0.16, 0xfff5f5],
      [0.41, 0.054, 0.17, 0x63e6be, 0, 0.105, 0, 0],
      [0.41, 0.034, 0.17, 0x63e6be, 0, -0.115, 0, 0],
      [0.26, 0.085, 0.175, 0xffc9a3, 0, -0.015, 0, 0],
      [0.085, 0.09, 0.18, 0xffe8d6, 0, -0.015, 0, 0],
      [0.02, 0.02, 0.183, 0xe8a87c, -0.09, -0.015, 0, 0],
      [0.02, 0.02, 0.183, 0xe8a87c, 0.09, -0.015, 0, 0],
    ],
    [
      slash(0.2, 0.06, 0.02, 0xffc9a3, 0.16, 0.12, -0.6),
      slash(0.06, 0.062, 0.022, 0xffe8d6, 0.16, 0.12, -0.6),
      ...SIGN(),
    ],
  );
// Gummy Vitamins: an orange jar with a white cap and label, three gummies stuck to it.
FLOAT.vitamins = () =>
  inkModel(
    [
      [0.07, 0.07, 0.03, 0xff6b6b, -0.07, -0.03, 0.135, 0],
      [0.07, 0.07, 0.03, 0xffd43b, 0.0, -0.03, 0.14, 0],
      [0.07, 0.07, 0.03, 0x51cf66, 0.07, -0.03, 0.135, 0],
      [0.07, 0.07, 0.03, 0xff6b6b, 0.07, -0.03, -0.135, 0],
      [0.07, 0.07, 0.03, 0xffd43b, 0.0, -0.03, -0.14, 0],
      [0.07, 0.07, 0.03, 0x51cf66, -0.07, -0.03, -0.135, 0],
    ],
    [
      ...SIGN(),
      ...round(0.14, 0.3, 0xffa94d, 0, -0.03, 0),
      ...round(0.144, 0.14, 0xfff5f5, 0, -0.03, 0, 1, 0),
      ...round(0.11, 0.05, 0xffa94d, 0, 0.145, 0, 1, 0),
      ...round(0.15, 0.08, 0xfff5f5, 0, 0.2, 0),
    ],
  );
// Hot Cocoa: a pink mug, cocoa to the brim, two marshmallows, a handle.
FLOAT.cocoa = () =>
  inkModel(
    [
      [0.07, 0.05, 0.07, 0xfff5f5, -0.04, 0.165, 0.02, 0.015],
      [0.06, 0.05, 0.06, 0xfff5f5, 0.05, 0.16, -0.04, 0.015],
    ],
    [
      ...SIGN(),
      ...inkGroup(
        [
          [0.05, 0.045, 0.06, 0xff8fab, 0.2, 0.07, 0],
          [0.05, 0.045, 0.06, 0xff8fab, 0.2, -0.09, 0],
          [0.045, 0.2, 0.06, 0xff8fab, 0.235, -0.01, 0],
        ],
        0.02,
      ), // the handle, one outline
      ...round(0.17, 0.3, 0xff8fab, 0, -0.01, 0),
      ...round(0.176, 0.035, 0xfff5f5, 0, 0.125, 0, 1, 0),
      ...round(0.174, 0.03, 0xffc2d1, 0, -0.06, 0, 1, 0),
      ...round(0.145, 0.012, 0x7a4a3a, 0, 0.142, 0, 1, 0),
    ],
  );

// Chapter 5 (docs/ch5-contract.md).
// Espresso: a white demitasse on its saucer, black coffee to the brim, a yellow sleeve with a lightning bolt, steam.
FLOAT.espresso = () =>
  inkModel(
    [
      [0.03, 0.07, 0.03, 0xfff5f5, -0.03, 0.2, 0.0, 0.012],
      [0.03, 0.06, 0.03, 0xfff5f5, 0.04, 0.26, 0.02, 0.012],
    ],
    [
      ...SIGN(),
      ...inkGroup(
        [
          [0.045, 0.035, 0.05, 0xfff5f5, 0.16, 0.05, 0],
          [0.045, 0.035, 0.05, 0xfff5f5, 0.16, -0.06, 0],
          [0.04, 0.145, 0.05, 0xfff5f5, 0.19, -0.005, 0],
        ],
        0.018,
      ),
      ...round(0.21, 0.03, 0xfff5f5, 0, -0.13, 0),
      ...round(0.115, 0.2, 0xfff5f5, 0, -0.01, 0, 1.22),
      ...round(0.124, 0.07, 0xffd43b, 0, -0.02, 0, 1.08, 0),
      ...round(0.128, 0.012, 0x3a2418, 0, 0.092, 0, 1, 0),
      ...round(0.07, 0.006, 0xc98a4a, 0.02, 0.099, 0.01, 1, 0),
      slash(0.03, 0.07, 0.262, 0x2b2540, 0.012, 0.0, -0.5),
      slash(0.03, 0.07, 0.262, 0x2b2540, -0.012, -0.045, -0.5),
    ],
  );
// A carry step's diesel drum (ch5view.ts draws the same model on a shoulder and lying where it was dropped): blue steel,
// two rolled hoops and a yellow band, a bung on the lid, a flammable diamond front and back. About 0.52 tall, 0.42 across.
FLOAT.drum = () =>
  inkModel(
    [],
    [
      ...round(0.2, 0.5, 0x3f7fd0, 0, 0, 0),
      ...round(0.212, 0.035, 0x2f5fa8, 0, 0.235, 0, 1, 0),
      ...round(0.212, 0.035, 0x2f5fa8, 0, -0.235, 0, 1, 0),
      ...round(0.208, 0.03, 0x2f5fa8, 0, 0.085, 0, 1, 0),
      ...round(0.208, 0.03, 0x2f5fa8, 0, -0.085, 0, 1, 0),
      ...round(0.206, 0.07, 0xffd43b, 0, 0, 0, 1, 0),
      ...round(0.045, 0.03, 0xffd43b, 0.09, 0.262, 0.04, 1, 0.012),
      ...round(0.025, 0.02, 0x2b2540, -0.1, 0.257, -0.05, 1, 0),
      slash(0.16, 0.16, 0.412, 0xfff5f5, 0, 0, Math.PI / 4),
      slash(0.12, 0.12, 0.418, 0xff6b3a, 0, 0, Math.PI / 4),
      slash(0.03, 0.07, 0.424, 0x2b2540, 0, -0.005, 0),
    ],
  );

/** A box (unit cube under `m`, which carries its size) with its ink hull, for parts that are turned. */
const piece = (m: ReturnType<typeof trs>, color: number, t = 0.02): Geo[] => {
  const solid = make(cube, color, m);
  if (t <= 0) return [solid];
  const s = m.getScale();
  const hull = insideOut(make(inflateBox(cube, t / s.x, t / s.y, t / s.z), INK_LIT, m));
  hullOf.set(hull, solid);
  return [solid, hull];
};
// Keep the existing terminals and yellow cell caps for both battery jobs.
FLOAT.carBattery = FLOAT.powerCell = FLOAT.part;

// The riding and floor versions share the same centreline. Eye, striped
// keeper, machined shoulders and the steel shank of Tanker 13's pin.
FLOAT.coupling = () =>
  inkModel(
    [],
    [
      ...round(0.073, 0.52, 0x59617d, 0, -0.062, 0, 1, 0.016),
      ...round(0.084, 0.073, 0xc7d3e5, 0, -0.259, 0, 1, 0.011),
      ...round(0.084, 0.071, 0xc7d3e5, 0, 0.061, 0, 1, 0.011),
      ...round(0.104, 0.078, 0xffcb3d, 0, 0.155, 0, 1, 0.013),
      ...round(0.074, 0.023, 0x29213d, 0, -0.081, 0, 1, 0),
      ...inkGroup(
        [
          [0.139, 0.035, 0.044, 0xffcd45, 0, 0.303, 0],
          ...[-1, 1].map((s): BoxPart => [0.035, 0.122, 0.045, 0xe69631, s * 0.052, 0.246, 0]),
        ],
        0.011,
      ),
    ],
  );

// Boardwalk staff medallion, readable on either face of the spin.
FLOAT.staffToken = () =>
  inkModel(
    [],
    [
      ...round(0.206, 0.059, 0xf9b63c, 0, 0, 0, 1, 0.019).map((g) =>
        make(g, undefined, trs(0, 0, 0, Math.PI / 2)),
      ),
      make(cylinder(16), 0x2f9a9c, trs(0, 0, 0, Math.PI / 2, 0, 0, 0.164, 0.067, 0.164)),
      ...[-1, 1].map((s) =>
        make(
          star(5, 0.124, 0.061),
          0xffe478,
          trs(0, 0, s * 0.035, 0, s < 0 ? Math.PI : 0, Math.PI / 2),
        ),
      ),
      ...inkGroup(
        [
          [0.07, 0.11, 0.035, 0xd75051, 0, 0.228, 0],
          [0.119, 0.042, 0.035, 0xff7852, 0, 0.282, 0],
        ],
        0.013,
      ),
    ],
  );

// Spoked return wheel with a brass stem behind the hub.
FLOAT.tankerValve = () => {
  const out: Geo[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * i) / 6;
    out.push(
      ...piece(
        trs(0.194 * Math.cos(a), 0.194 * Math.sin(a), 0.039, 0, 0, a, 0.045, 0.112, 0.055),
        0xe34c44,
        0.011,
      ),
    );
  }
  for (let i = 0; i < 2; i++)
    out.push(
      ...piece(
        trs(0, 0, 0.027, 0, 0, (Math.PI * (i + 0.25)) / 2, 0.375, 0.041, 0.043),
        0xa63546,
        0.008,
      ),
    );
  return inkModel(
    [],
    [
      ...out,
      make(cylinder(10), 0xe9a03b, trs(0, 0, -0.048, Math.PI / 2, 0, 0, 0.039, 0.18, 0.039)),
      make(cylinder(6), 0x615374, trs(0, 0, -0.099, Math.PI / 2, 0, 0, 0.071, 0.055, 0.071)),
      make(cylinder(10), 0xb52a3a, trs(0, 0, 0.034, Math.PI / 2, 0, 0, 0.065, 0.079, 0.065)),
      make(cylinder(6), 0xffcf54, trs(0, 0, 0.078, Math.PI / 2, 0, 0, 0.038, 0.031, 0.038)),
    ],
  );
};

// A key on a fob (a crane key, a cab key): a brass key and a red tag hanging either side of a steel split ring.
FLOAT.key = () => {
  const K = trs(-0.1, 0.02, 0, 0, 0, 0.3),
    F = trs(0.11, 0.0, 0, 0, 0, -0.3),
    on = (f: ReturnType<typeof trs>, m: ReturnType<typeof trs>) => f.clone().mul(m);
  return inkModel(
    [],
    [
      // Split ring.
      ...inkGroup(
        [
          [0.16, 0.03, 0.03, 0x8f93a8, 0, 0.3, 0],
          [0.16, 0.03, 0.03, 0x8f93a8, 0, 0.18, 0],
          [0.03, 0.15, 0.03, 0x8f93a8, -0.065, 0.24, 0],
          [0.03, 0.15, 0.03, 0x8f93a8, 0.065, 0.24, 0],
        ],
        0.015,
      ),
      // Key: bow, a dark hole through it, shank, two bits.
      ...piece(on(K, trs(0, 0.08, 0, 0, 0, 0, 0.2, 0.18, 0.045)), 0xffd43b),
      ...piece(on(K, trs(0, 0.1, 0, 0, 0, 0, 0.07, 0.06, 0.05)), 0x2b2540, 0),
      ...piece(on(K, trs(0, -0.14, 0, 0, 0, 0, 0.06, 0.3, 0.04)), 0xffd43b),
      ...piece(on(K, trs(0.05, -0.18, 0, 0, 0, 0, 0.06, 0.05, 0.04)), 0xc9a04a, 0.015),
      ...piece(on(K, trs(0.05, -0.26, 0, 0, 0, 0, 0.06, 0.05, 0.04)), 0xc9a04a, 0.015),
      // Fob: a red tag with a cream label and its eyelet.
      ...piece(on(F, trs(0, -0.06, 0, 0, 0, 0, 0.17, 0.32, 0.035)), 0xff6b6b),
      ...piece(on(F, trs(0, -0.09, 0, 0, 0, 0, 0.12, 0.13, 0.042)), 0xfff5f5, 0),
      ...piece(on(F, trs(0, -0.075, 0, 0, 0, 0, 0.08, 0.02, 0.046)), 0x2b2540, 0),
      ...piece(on(F, trs(0, -0.115, 0, 0, 0, 0, 0.06, 0.02, 0.046)), 0x2b2540, 0),
      ...piece(on(F, trs(0, 0.06, 0, 0, 0, 0, 0.05, 0.04, 0.042)), 0x8f93a8, 0),
    ],
  );
};
// A plastic jug (coolant, water): a pale body with the liquid showing teal in its lower half, a label both faces,
// a moulded handle, a blue screw cap.
FLOAT.jug = () =>
  inkModel(
    [
      [0.36, 0.42, 0.24, 0xe3f6ff, 0, -0.06, 0],
      [0.365, 0.2, 0.245, 0x4dd0e1, 0, -0.165, 0, 0],
      [0.26, 0.09, 0.2, 0xe3f6ff, -0.05, 0.19, 0],
      [0.2, 0.15, 0.25, 0xfff5f5, -0.03, -0.02, 0, 0],
      [0.2, 0.035, 0.255, 0x3f7cc4, -0.03, 0.03, 0, 0],
      [0.06, 0.06, 0.26, 0x3f7cc4, -0.03, -0.045, 0, 0],
    ],
    [
      ...inkGroup(
        [
          [0.13, 0.045, 0.07, 0xe3f6ff, 0.12, 0.26, 0],
          [0.045, 0.13, 0.07, 0xe3f6ff, 0.16, 0.2, 0],
        ],
        0.02,
      ),
      ...round(0.055, 0.07, 0xe3f6ff, -0.07, 0.26, 0, 1, 0.02),
      ...round(0.068, 0.05, 0x3f7cc4, -0.07, 0.31, 0, 1, 0.02),
    ],
  );

// ------------------------------------------------------------------ lore notes
// What a lore note is drawn as (shared/level.ts NoteLook). Origin: the floor under the note. `flyer` and `whiteboard`
// stand on the floor themselves; the others lie on the note's pedestal box (0.5 m tall, world.ts), so they start there.
const PAPER = 0xfff6e0,
  PED = 0.5;
const NOTES: Record<string, () => Geo> = {
  // A poster sheet pinned to a small cork board on a post.
  flyer: () =>
    inkModel(
      [
        [0.4, 0.05, 0.32, 0x54506e, 0, 0.025, 0],
        [0.07, 0.95, 0.07, 0xb5894f, 0, 0.5, 0],
        [0.66, 0.54, 0.06, 0xc8924e, 0, 1.2, 0],
        [0.7, 0.04, 0.08, 0x8a6a40, 0, 1.48, 0, 0],
        [0.7, 0.04, 0.08, 0x8a6a40, 0, 0.92, 0, 0],
      ],
      [
        make(cube, PAPER, trs(0, 1.2, 0.038, 0, 0, 0.05, 0.42, 0.44, 0.012)),
        make(cube, 0xb197fc, trs(0.007, 1.34, 0.046, 0, 0, 0.05, 0.34, 0.09, 0.012)),
        make(cube, 0x54506e, trs(0, 1.22, 0.046, 0, 0, 0.05, 0.3, 0.022, 0.012)),
        make(cube, 0x54506e, trs(-0.02, 1.16, 0.046, 0, 0, 0.05, 0.26, 0.022, 0.012)),
        make(cube, 0x54506e, trs(0, 1.1, 0.046, 0, 0, 0.05, 0.3, 0.022, 0.012)),
        make(cube, 0xff8fab, trs(-0.01, 1.03, 0.046, 0, 0, 0.05, 0.16, 0.05, 0.012)),
        make(cube, 0xff4d5e, trs(0.01, 1.4, 0.056, 0, 0, 0, 0.04, 0.04, 0.03)),
      ],
    ),
  whiteboard: () => board(0xfff5f5, [0x3f7cc4, 0xff4d5e, 0x2f9e5b, 0x2b2540]),
  // (A lore note whose title calls it a chalkboard: the same stand, a dark green board, chalk marks.)
  chalkboard: () => board(0x2f5d50, [0xfff6e0, 0xffe066, 0xffc2d1, 0xfff6e0]),
  // A folded greetings card standing open on the box: pink outside with a heart, cream inside.
  card: () => {
    const out: Geo[] = [];
    for (const s of [-1, 1]) {
      // Each leaf swings back from the spine (x = 0) toward -z; its +z face is the outside of the card.
      const leaf = trs(0, PED + 0.19, 0.09, 0, s * 0.72, 0).mul(trs(s * 0.14, 0, 0));
      out.push(
        ...piece(leaf.clone().mul(trs(0, 0, 0, 0, 0, 0, 0.28, 0.38, 0.014)), 0xff8fab, 0.015),
      );
      out.push(make(cube, PAPER, leaf.clone().mul(trs(0, 0, -0.01, 0, 0, 0, 0.25, 0.35, 0.01))));
      for (let i = 0; i < 3; i++)
        out.push(
          make(
            cube,
            0x8f7aa8,
            leaf
              .clone()
              .mul(trs(0, 0.06 - i * 0.06, -0.016, 0, 0, 0, 0.17 - i * 0.03, 0.016, 0.01)),
          ),
        );
      out.push(
        make(
          cube,
          0xfff5f5,
          leaf.clone().mul(trs(0, 0.02, 0.01, 0, 0, Math.PI / 4, 0.11, 0.11, 0.01)),
        ),
      );
      out.push(
        make(
          cube,
          0xff4d5e,
          leaf.clone().mul(trs(0, 0.02, 0.016, 0, 0, Math.PI / 4, 0.075, 0.075, 0.01)),
        ),
      );
    }
    return inkModel([], out);
  },
  // A logbook lying open: a green cover, two blocks of ruled pages, a red ribbon, a pen across it.
  book: () =>
    inkModel(
      [
        [0.6, 0.03, 0.42, 0x2f7a5e, 0, PED + 0.015, 0],
        [0.275, 0.04, 0.38, PAPER, -0.142, PED + 0.05, 0, 0.015],
        [0.275, 0.04, 0.38, PAPER, 0.142, PED + 0.05, 0, 0.015],
        [0.03, 0.006, 0.2, 0xff4d5e, 0.03, PED + 0.073, 0.14, 0],
        ...[-1, 1].flatMap((s) =>
          [0, 1, 2, 3, 4].map((i): BoxPart => [
            0.2 - ((i * 3 + (s > 0 ? 1 : 0)) % 3) * 0.03,
            0.006,
            0.016,
            0x6f7388,
            s * 0.142,
            PED + 0.073,
            -0.13 + i * 0.06,
            0,
          ]),
        ),
      ],
      [
        ...piece(trs(0.16, PED + 0.085, 0.02, 0, 0.5, 0, 0.03, 0.03, 0.26), 0x3f7cc4, 0.012),
        make(cube, 0x2b2540, trs(0.105, PED + 0.085, 0.12, 0, 0.5, 0, 0.022, 0.022, 0.04)),
      ],
    ),
  // An order spike: a weighted base, the pin, four slips run through it at odd angles.
  spike: () =>
    inkModel(
      [],
      [
        ...round(0.14, 0.05, 0x54506e, 0, PED + 0.025, 0),
        ...round(0.014, 0.46, 0xc9c6d6, 0, PED + 0.28, 0, 0.2, 0.01),
        ...(
          [
            [0.09, 0.3, PAPER, 0],
            [0.14, -0.5, 0xfff3bf, 0.05],
            [0.2, 0.9, 0xffc2d1, -0.06],
            [0.27, -0.2, PAPER, 0.16],
          ] as const
        ).flatMap(([y, ry, c, rx]) => [
          ...piece(trs(0, PED + y, 0, rx, ry, 0, 0.24, 0.01, 0.18), c, 0.012),
          make(
            cube,
            0x6f7388,
            trs(0, PED + y + 0.007, 0, rx, ry, 0).mul(
              trs(0, 0, -0.03, 0, 0, 0, 0.16, 0.004, 0.016),
            ),
          ),
          make(
            cube,
            0x6f7388,
            trs(0, PED + y + 0.007, 0, rx, ry, 0).mul(
              trs(-0.02, 0, 0.03, 0, 0, 0, 0.12, 0.004, 0.016),
            ),
          ),
        ]),
      ],
    ),
  // A clipboard propped up on the box: brown board, a sheet of ruled lines under a steel clip, a pencil.
  clipboard: () => {
    const F = trs(0, PED + 0.14, 0, -0.45, 0, 0),
      on = (m: ReturnType<typeof trs>) => F.clone().mul(m);
    return inkModel(
      [],
      [
        ...piece(on(trs(0, 0, 0, 0, 0, 0, 0.36, 0.024, 0.5)), 0xb5894f),
        make(cube, PAPER, on(trs(0, 0.016, 0.015, 0, 0, 0, 0.3, 0.01, 0.42))),
        ...piece(on(trs(0, 0.03, -0.215, 0, 0, 0, 0.16, 0.035, 0.06)), 0x8f93a8, 0.012),
        ...[0, 1, 2, 3, 4].map((i) =>
          make(
            cube,
            0x6f7388,
            on(
              trs(
                i % 2 ? -0.02 : 0,
                0.023,
                -0.1 + i * 0.065,
                0,
                0,
                0,
                i % 2 ? 0.2 : 0.24,
                0.004,
                0.018,
              ),
            ),
          ),
        ),
        ...piece(on(trs(0.2, 0.02, 0.05, 0, 0.15, 0, 0.028, 0.028, 0.3)), 0xffd43b, 0.012),
      ],
    );
  },
};
/** A small wheeled board on two legs: `face` its colour, `ink` the four scribble colours on its front (+z). */
function board(face: number, ink: readonly number[]): Geo {
  const parts: BoxPart[] = [
    [0.92, 0.62, 0.04, face, 0, 1.02, 0],
    [0.96, 0.04, 0.06, 0x8f93a8, 0, 1.34, 0, 0],
    [0.96, 0.04, 0.06, 0x8f93a8, 0, 0.7, 0, 0],
    [0.5, 0.03, 0.09, 0x8f93a8, 0, 0.69, 0.06, 0.012],
    [0.12, 0.028, 0.028, ink[1], -0.1, 0.718, 0.07, 0],
    [0.07, 0.04, 0.05, 0xfff5f5, 0.12, 0.724, 0.07, 0],
  ];
  for (const s of [-1, 1]) {
    parts.push([0.045, 1.26, 0.045, 0x8f93a8, s * 0.44, 0.72, 0]);
    parts.push([0.05, 0.05, 0.52, 0x8f93a8, s * 0.44, 0.095, 0]);
    for (const k of [-1, 1]) parts.push([0.06, 0.07, 0.08, 0x2b2540, s * 0.44, 0.035, k * 0.22, 0]);
  }
  const z = 0.028,
    mark = (c: number, x: number, y: number, w: number, rz: number): Geo =>
      make(cube, c, trs(x, y, z, 0, 0, rz, w, 0.024, 0.012));
  return inkModel(parts, [
    mark(ink[0], -0.1, 1.24, 0.52, 0.03),
    mark(ink[3], -0.16, 1.15, 0.4, -0.02),
    mark(ink[3], -0.12, 1.07, 0.46, 0.02),
    mark(ink[1], -0.2, 0.97, 0.3, -0.05),
    mark(ink[1], 0.25, 1.1, 0.22, Math.PI / 4),
    mark(ink[1], 0.25, 1.1, 0.22, -Math.PI / 4),
    mark(ink[2], 0.2, 0.86, 0.12, -0.9),
    mark(ink[2], 0.29, 0.9, 0.22, 0.9),
    mark(ink[0], -0.18, 0.86, 0.34, 0.04),
  ]);
}
const noteCache = new Map<string, Geo>();
/** Which model a note of `look` titled `title` gets: its look, or the chalkboard for a "whiteboard" its title calls one. */
export const noteModel = (look: string, title = ''): string =>
  look === 'whiteboard' && /chalk\s*board|blackboard/i.test(title) ? 'chalkboard' : look;
/** Geometry of note model `key` (a NoteLook, or 'chalkboard'), origin on the floor; null for the plain sheet of paper. */
export function noteGeo(key: string): Geo | null {
  if (!(key in NOTES)) return null;
  let g = noteCache.get(key);
  if (!g) {
    g = NOTES[key]();
    noteCache.set(key, g);
  }
  return g;
}
/** Whether note model `key` stands on the floor by itself (no pedestal box under it). */
export const noteStands = (key: string): boolean =>
  key === 'flyer' || key === 'whiteboard' || key === 'chalkboard';

const geoCache = new Map<string, Geo>();
/** Geometry of the pickup model `key` (a supply or medical item kind, or a quest item look). */
export function pickupGeo(key: string): Geo {
  let g = geoCache.get(key);
  if (!g) {
    if (!Object.hasOwn(FLOAT, key)) throw new Error('No Classic supply model for ' + key);
    g = FLOAT[key]();
    geoCache.set(key, g);
  }
  return g;
}
/** Whether `key` has its own pickup model. */
export const hasPickupModel = (key: string): boolean => Object.hasOwn(FLOAT, key);
