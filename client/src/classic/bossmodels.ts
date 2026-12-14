// Geometry of the four signature bosses (docs/boss-contract.md), built from the primitive kit like every other
// chibi and posed through the same six rigid parts (chibi.ts), so each boss is still one mesh in the horde's
// instanced draws. What a part slot holds differs per boss:
//   snacker  BODY (with the belly), HEAD, ARM_L (+ the fridge door), ARM_R (+ a drumstick), LEG_L, LEG_R
//   nurse    BODY (with the skirt), HEAD, ARM_L (+ a folded sheet), ARM_R, LEG_L = both feet, LEG_R = the linen cart
//   pillow   BODY = the duvet hill, HEAD = the pillows on top, the four limb slots = four groups of slippered feet
//   bell     BODY (with the head), HEAD = the bell, ARM_L, ARM_R, LEG_L, LEG_R
//   snorer   BODY = the belly and hips lying along +X, HEAD (on its side), ARM_L = the arm draped over the belly,
//            ARM_R = the mattress and pillow (kept flat while he rolls), LEG_L = both legs, LEG_R unused
// Weak spots are placed FROM shared/bosses.ts (bossParts): the belly, the IV pole's hooks and the clapper sit on
// the hit spheres by construction, whatever the boss agents tune them to.
import * as pc from 'playcanvas';
import { type Geo, box, sphere, cylinder, capsule, ring, make, merge, trs, insideOut } from '../geo';
import { ZT, ZTYPES } from '../../../shared/constants';
import { BACT, BFLAG, BPART, bossParts, packAux } from '../../../shared/bosses';

export type BossKind = 'snacker' | 'nurse' | 'pillow' | 'bell' | 'snorer' | 'sheep';
export const isBossKind = (k: string | undefined): k is BossKind =>
  k === 'snacker' ||
  k === 'nurse' ||
  k === 'pillow' ||
  k === 'bell' ||
  k === 'snorer' ||
  k === 'sheep';
/** What chibi.ts needs to pose one: part pivots (model units) and the ring shadow's size. */
export interface BossRig {
  bodyY: number;
  headY: number;
  headS: number;
  armX: number;
  armY: number;
  legX: number;
  shadow: number;
}
export const BOSS_RIG: Record<BossKind, BossRig> = {
  snacker: { bodyY: 0.5, headY: 1.02, headS: 0.86, armX: 0.46, armY: 0.74, legX: 0.2, shadow: 1.9 },
  nurse: { bodyY: 0.58, headY: 1.08, headS: 0.9, armX: 0.23, armY: 0.74, legX: 0, shadow: 1.25 },
  pillow: { bodyY: 0, headY: 0.97, headS: 1, armX: 0, armY: 0, legX: 0, shadow: 1.9 },
  bell: { bodyY: 0.55, headY: 0, headS: 1, armX: 0.42, armY: 0.74, legX: 0.17, shadow: 1.8 },
  // The Snorer's parts are placed from `snorerLayout` (chibi.ts placeBoss); only the head's size and the shadow are read here.
  snorer: { bodyY: 0.42, headY: 0.5, headS: 0.9, armX: 0, armY: 0.7, legX: 0, shadow: 2.6 },
  sheep: { bodyY: 0.58, headY: 1.0, headS: 0.9, armX: 0.38, armY: 0.72, legX: 0.16, shadow: 1.3 },
};
/** Root-space box holding every boss pose (the bell overhead, the cart out front). */
export const BOSS_AABB = new pc.BoundingBox(new pc.Vec3(0, 1.05, -0.1), new pc.Vec3(1.2, 1.2, 1.3));
export interface BossColors {
  skin: number;
  shirt: number;
  pants: number;
  hair: number;
  eye: number;
}

const BODY = 0,
  HEAD = 1,
  ARM_L = 2,
  ARM_R = 3,
  LEG_L = 4,
  LEG_R = 5;
const DARK = 0x1a1226,
  STEEL = 0xaab0c4,
  IRON = 0x7d8399,
  CREAM = 0xfff3d6,
  WHITE = 0xfff8f4,
  HUSH = 0xc77dff,
  ROPE = 0xc9a04a;
const ball = sphere(18, 12),
  mid = sphere(12, 8),
  bit = sphere(8, 6),
  nub = sphere(6, 4);
const dome = sphere(18, 8, Math.PI / 2),
  cone = cylinder(8, 0, 1),
  hoop = cylinder(12),
  cube = box();

function shade(color: number, f: number): number {
  const c = (v: number) => Math.min(255, Math.round(v * f));
  return (c((color >> 16) & 255) << 16) | (c((color >> 8) & 255) << 8) | c(color & 255);
}
const put = (
  g: Geo,
  color: number,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy = sx,
  sz = sx,
  rx = 0,
  ry = 0,
  rz = 0,
): Geo => make(g, color, trs(x, y, z, rx, ry, rz, sx, sy, sz));
/** Height-1 tube along Y without caps (a bell's wall; `cylinder` would close its mouth). */
export function tube(seg: number, rTop: number, rBot: number): Geo {
  const g: Geo = { pos: [], nor: [], col: [], uv: [], idx: [] };
  const slope = rBot - rTop,
    nl = Math.hypot(1, slope);
  for (const [y, r] of [
    [0.5, rTop],
    [-0.5, rBot],
  ])
    for (let j = 0; j <= seg; j++) {
      const phi = (j / seg) * Math.PI * 2,
        cx = Math.cos(phi),
        cz = Math.sin(phi);
      g.pos.push(cx * r, y, cz * r);
      g.nor.push(cx / nl, slope / nl, cz / nl);
    }
  const w = seg + 1;
  for (let j = 0; j < seg; j++) g.idx.push(j, j + 1, j + w, j + w, j + 1, j + w + 1);
  return g;
}
const _m = new pc.Mat4(),
  _s = new pc.Mat4(),
  _p = new pc.Vec3(),
  _t = new pc.Vec3();
/** `g` at (x, y, z) with its -Z turned to face along (nx, ny, nz): patches and blots lying on a curved surface. */
function stick(
  g: Geo,
  color: number,
  x: number,
  y: number,
  z: number,
  nx: number,
  ny: number,
  nz: number,
  sx: number,
  sy = sx,
  sz = sx,
): Geo {
  _m.setLookAt(
    _p.set(x, y, z),
    _t.set(x + nx, y + ny, z + nz),
    Math.abs(ny) > 0.95 ? pc.Vec3.BACK : pc.Vec3.UP,
  );
  return make(g, color, new pc.Mat4().mul2(_m, _s.setScale(sx, sy, sz)));
}
/** A flat blot on a sphere (centre c, radius r) `up` rad above and `yaw` rad round from its front. */
function blot(
  color: number,
  cx: number,
  cy: number,
  cz: number,
  r: number,
  up: number,
  yaw: number,
  size: number,
  tall = size,
): Geo {
  const nx = Math.sin(yaw) * Math.cos(up),
    ny = Math.sin(up),
    nz = -Math.cos(yaw) * Math.cos(up);
  return stick(
    bit,
    color,
    cx + nx * r,
    cy + ny * r,
    cz + nz * r,
    nx,
    ny,
    nz,
    size,
    tall,
    size * 0.28,
  );
}
/** A limb hanging from its pivot along -Y with a contrasting hand or foot. */
function limb(color: number, tip: number, r: number, len: number): Geo {
  const total = len + 2 * r;
  return merge([
    make(capsule(r, len), color, trs(0, -total / 2, 0)),
    make(mid, tip, trs(0, -total + r * 0.6, 0, 0, 0, 0, r * 1.25, r * 1.1, r * 1.3)),
  ]);
}

/** A weak spot in model units (x right, y up, z back: the model faces -Z), read from shared/bosses.ts. */
export function partModel(
  type: number,
  aux: number,
  part: number,
): { x: number; y: number; z: number; r: number } {
  const s = ZTYPES[type].scale;
  for (const p of bossParts(type, aux))
    if (p.part === part) return { x: p.r / s, y: p.y / s, z: -p.f / s, r: p.rad / s };
  throw new Error(`boss part ${part} of type ${type} is not live at aux ${aux}`);
}
export const bellyModel = () =>
  partModel(ZT.SNACKER, packAux(BACT.snacker.CHEW, BFLAG.SNACKER_FULL), BPART.BELLY);
export const clapperModel = () => partModel(ZT.BELL, packAux(BACT.bell.RAISE, 0), BPART.CLAPPER);
export const bagModels = () =>
  [BPART.BAG0, BPART.BAG1, BPART.BAG2].map((p) => partModel(ZT.NURSE, 0, p));

/** Bell geometry: the crown is the part's origin, the mouth opens along -Y, BELL_H below it (where the clapper's ball hangs). */
export const BELL_H = 0.6;
/** How far below level the raised bell's mouth points (rad): tipped at the survivors, so they see the clapper. */
export const BELL_TIP = 0.56;
/** The bell part's transform when raised: position and pitch (rx) that put the clapper's ball on its hit sphere. */
export function bellRaised(): { x: number; y: number; z: number; rx: number } {
  const c = clapperModel();
  return {
    x: c.x,
    y: c.y + BELL_H * Math.sin(BELL_TIP),
    z: c.z + BELL_H * Math.cos(BELL_TIP),
    rx: Math.PI / 2 - BELL_TIP,
  };
}

// ------------------------------------------------------------------ Midnight Snacker
const SAUCE = 0xb5452c,
  MUSTARD = 0xe0a030,
  BELLY = 0xffc46a;
function snacker(l: BossColors, head: Geo): [Geo, number][] {
  const R = BOSS_RIG.snacker,
    B = bellyModel(),
    by = B.y - R.bodyY,
    br = B.r * 0.96;
  const stripe = shade(l.shirt, 0.82);
  const body: Geo[] = [
    put(ball, l.shirt, 0, -0.02, 0.03, 0.5, 0.42, 0.45),
    put(mid, l.pants, 0, -0.24, 0.05, 0.45, 0.2, 0.42),
    // The belly: bare, warm and far too big for the pyjamas, which ride up over the top of it and sag underneath.
    put(ball, BELLY, B.x, by, B.z, br),
    make(sphere(16, 5, 0.95), l.shirt, trs(B.x, by, B.z, 0.12, 0, 0, br * 1.035)),
    make(sphere(16, 4, 0.8), l.pants, trs(B.x, by, B.z, Math.PI - 0.1, 0, 0, br * 1.035)),
    blot(shade(BELLY, 0.7), B.x, by, B.z, br, -0.12, 0, 0.035, 0.045),
    blot(0xfff0c0, B.x, by, B.z, br * 0.99, 0.3, -0.5, 0.11, 0.08),
    blot(0xfff0c0, B.x, by, B.z, br * 0.99, 0.12, -0.78, 0.045),
    // Pyjama stripes round the back, a stretched waistband, one button hanging on.
    put(hoop, stripe, 0, 0.16, 0.04, 0.44, 0.03, 0.4),
    put(hoop, stripe, 0, 0.02, 0.05, 0.495, 0.03, 0.45),
    put(hoop, shade(l.pants, 1.3), 0, -0.16, 0.05, 0.47, 0.035, 0.43),
    blot(CREAM, B.x, by, B.z, br * 1.04, 0.72, 0, 0.03),
    // Sauce down the front and the sides.
    blot(SAUCE, B.x, by, B.z, br * 1.04, 0.95, 0.5, 0.09, 0.07),
    blot(SAUCE, B.x, by, B.z, br * 1.04, 0.7, 0.85, 0.05, 0.08),
    blot(MUSTARD, B.x, by, B.z, br * 1.04, 0.8, -0.75, 0.07, 0.05),
    blot(SAUCE, 0, -0.02, 0.03, 0.47, 0.35, 1.5, 0.08, 0.1),
    blot(MUSTARD, 0, -0.02, 0.03, 0.47, 0.1, -1.7, 0.07),
    blot(SAUCE, B.x, by, B.z, br * 1.04, -1.0, -0.3, 0.06),
  ];
  // The napkin bib: tied round the neck, lying on the top of the belly, already a mess.
  {
    const up = 1.0,
      ny = Math.sin(up),
      nz = -Math.cos(up),
      cx = B.x,
      cy = by + ny * br * 1.07,
      cz = B.z + nz * br * 1.07;
    body.push(stick(cube, WHITE, cx, cy, cz, 0, ny, nz, 0.36, 0.34, 0.022));
    body.push(
      stick(cube, 0xe8413c, cx, cy + nz * 0.15, cz - ny * 0.15, 0, ny, nz, 0.36, 0.03, 0.026),
    );
    body.push(
      stick(bit, SAUCE, cx + 0.06, cy + ny * 0.012, cz + nz * 0.012, 0, ny, nz, 0.07, 0.055, 0.012),
      stick(
        nub,
        MUSTARD,
        cx - 0.09,
        cy + ny * 0.012 + nz * 0.07,
        cz + nz * 0.012 - ny * 0.07,
        0,
        ny,
        nz,
        0.04,
        0.04,
        0.012,
      ),
    );
    for (const sx of [-1, 1])
      body.push(put(nub, WHITE, sx * 0.07, 0.39, 0.3, 0.06, 0.035, 0.03, 0, 0, sx * 0.5)); // the knot at the nape
    body.push(put(hoop, WHITE, 0, 0.36, 0.04, 0.3, 0.035, 0.27));
  }
  const hd: Geo[] = [head];
  for (const sx of [-1, 1])
    hd.push(put(bit, shade(l.skin, 1.06), sx * 0.25, -0.12, -0.18, 0.12, 0.11, 0.1)); // cheeks
  hd.push(put(bit, shade(l.skin, 0.94), 0, -0.31, -0.1, 0.25, 0.1, 0.2)); // a second chin
  hd.push(put(bit, 0xff8fab, 0.03, -0.235, -0.335, 0.06, 0.035, 0.05)); // tongue
  hd.push(
    put(nub, SAUCE, 0.13, -0.19, -0.3, 0.04, 0.03, 0.03),
    put(nub, SAUCE, -0.12, -0.23, -0.29, 0.03, 0.045, 0.03),
    put(cone, SAUCE, -0.12, -0.3, -0.29, 0.016, 0.07, 0.016, Math.PI),
  );
  hd.push(
    put(nub, MUSTARD, 0.2, -0.06, -0.28, 0.022),
    put(nub, CREAM, -0.22, 0.02, -0.28, 0.014),
    put(nub, CREAM, 0.06, -0.27, -0.3, 0.014),
  ); // crumbs
  for (const [x, z, rz] of [
    [-0.05, 0.02, 0.3],
    [0.04, -0.03, -0.25],
    [0.0, 0.08, 0.05],
  ])
    hd.push(put(cone, l.hair, x, 0.37, z, 0.035, 0.14, 0.035, 0, 0, rz));
  const ar = 0.1,
    al = 0.2,
    total = al + 2 * ar;
  const sleeve = (side: number) => [
    limb(l.skin, l.skin, ar, al),
    put(mid, l.shirt, 0, -ar * 0.9, 0, ar * 1.3, ar * 1.4, ar * 1.3),
    put(hoop, stripe, 0, -ar * 2.0, 0, ar * 1.32, 0.03, ar * 1.32),
    ...[-0.6, 0, 0.6].map((k) =>
      put(
        nub,
        shade(l.skin, 0.88),
        k * ar * 0.9 + side * 0,
        -total + 0.01,
        -ar * 0.9,
        0.035,
        0.035,
        0.04,
      ),
    ),
  ];
  // Left arm: the fridge door, hugged to its side like a shield, the hinges torn out of the wall.
  const DOOR = 0xe6f2ee,
    dx = -0.15,
    dy = -0.3,
    dz = -0.03;
  const armL = merge([
    ...sleeve(-1),
    put(cube, DOOR, dx, dy, dz, 0.075, 0.64, 0.46),
    put(cube, shade(DOOR, 0.8), dx + 0.042, dy, dz, 0.012, 0.56, 0.38), // the inner liner and its two empty racks
    put(cube, 0xcfe0dc, dx + 0.07, dy + 0.1, dz, 0.05, 0.016, 0.36),
    put(cube, 0xcfe0dc, dx + 0.07, dy - 0.14, dz, 0.05, 0.016, 0.36),
    put(cube, STEEL, dx - 0.07, dy + 0.08, dz - 0.16, 0.028, 0.26, 0.03),
    put(cube, IRON, dx - 0.05, dy + 0.19, dz - 0.16, 0.03, 0.025, 0.03),
    put(cube, IRON, dx - 0.05, dy - 0.03, dz - 0.16, 0.03, 0.025, 0.03), // handle
    put(cube, CREAM, dx - 0.04, dy + 0.06, dz + 0.08, 0.008, 0.15, 0.13, 0.12), // a child's drawing under a magnet
    put(nub, 0xe8413c, dx - 0.045, dy + 0.13, dz + 0.08, 0.016, 0.024, 0.024),
    put(nub, 0xffd43b, dx - 0.045, dy - 0.1, dz + 0.12, 0.016, 0.03, 0.03),
    put(nub, 0x5a7fe0, dx - 0.045, dy - 0.16, dz - 0.02, 0.016, 0.026, 0.026),
    put(bit, SAUCE, dx - 0.04, dy - 0.2, dz + 0.1, 0.012, 0.06, 0.05), // a handprint in sauce
    put(hoop, IRON, dx, dy + 0.22, dz + 0.24, 0.022, 0.07, 0.022),
    put(hoop, IRON, dx, dy - 0.22, dz + 0.24, 0.022, 0.07, 0.022), // hinges
  ]);
  // Right arm: the slapping hand, a drumstick still in it.
  const armR = merge([
    ...sleeve(1),
    put(hoop, CREAM, 0.0, -total - 0.1, -0.03, 0.02, 0.2, 0.02, 0.5),
    put(nub, CREAM, 0, -total - 0.02, 0.015, 0.035),
    put(mid, 0xa8632e, 0, -total - 0.2, -0.085, 0.085, 0.11, 0.085, 0.5),
    put(bit, shade(0xa8632e, 0.75), 0.03, -total - 0.26, -0.11, 0.045),
    put(nub, SAUCE, -0.04, -total - 0.16, -0.12, 0.035),
  ]);
  const leg = (side: number) =>
    merge([
      limb(l.pants, l.skin, 0.1, 0.09),
      put(hoop, shade(l.pants, 1.3), 0, -0.17, 0, 0.115, 0.03, 0.115),
      ...[-0.06, 0, 0.06].map((x) =>
        put(nub, shade(l.skin, 0.9), x + side * 0, -0.265, -0.12, 0.034, 0.03, 0.038),
      ),
    ]);
  return [
    [merge(body), BODY],
    [merge(hd), HEAD],
    [armL, ARM_L],
    [armR, ARM_R],
    [leg(-1), LEG_L],
    [leg(1), LEG_R],
  ];
}

// ------------------------------------------------------------------ Night Nurse
const LILAC = 0xcdb8ff,
  CANVAS = 0xe9dfc8;
function nurse(l: BossColors, head: Geo): [Geo, number][] {
  const trim = LILAC;
  const body: Geo[] = [
    put(ball, l.shirt, 0, 0.04, 0, 0.21, 0.27, 0.18),
    // The long skirt of the uniform, down to the ankles: she glides.
    put(cylinder(16, 0.6, 1), l.shirt, 0, -0.25, 0, 0.26, 0.4, 0.23),
    put(hoop, trim, 0, -0.43, 0, 0.268, 0.03, 0.238),
    put(hoop, trim, 0, 0.0, 0, 0.2, 0.035, 0.172),
    // Apron with a pocket (thermometer, pen), buttons, a fob watch, a name badge, the apron's bow at the back.
    put(cube, l.pants, 0, -0.2, -0.2, 0.24, 0.36, 0.03, -0.1),
    put(cube, shade(l.pants, 0.86), 0.05, -0.22, -0.222, 0.11, 0.09, 0.02, -0.1),
    put(cube, 0xe8413c, 0.03, -0.165, -0.225, 0.014, 0.06, 0.014, -0.1),
    put(cube, 0x5a7fe0, 0.07, -0.17, -0.225, 0.014, 0.05, 0.014, -0.1),
    put(nub, trim, 0, 0.14, -0.165, 0.02),
    put(nub, trim, 0, 0.06, -0.178, 0.02),
    put(nub, 0xffd43b, -0.1, 0.08, -0.16, 0.03, 0.03, 0.016),
    put(cube, 0xffd43b, -0.1, 0.13, -0.15, 0.01, 0.07, 0.01),
    put(cube, WHITE, 0.1, 0.12, -0.15, 0.07, 0.04, 0.02),
    put(cube, HUSH, 0.1, 0.132, -0.153, 0.07, 0.014, 0.02),
  ];
  for (const sx of [-1, 1]) {
    body.push(put(cube, WHITE, sx * 0.06, 0.24, -0.13, 0.09, 0.035, 0.05, 0.2, 0, sx * 0.5)); // collar
    body.push(
      put(bit, WHITE, sx * 0.07, -0.02, 0.19, 0.07, 0.04, 0.025, 0, 0, sx * -0.4),
      put(cube, WHITE, sx * 0.035, -0.12, 0.2, 0.035, 0.16, 0.015, 0, 0, sx * 0.15),
    );
  }
  const hd: Geo[] = [head];
  // The cap with its Hush-purple cross, a tight bun, bags under the eyes, a mask pulled down under the chin.
  hd.push(
    put(cylinder(12, 0.82, 1), WHITE, 0, 0.31, -0.07, 0.21, 0.13, 0.15, -0.3),
    put(hoop, trim, 0, 0.265, -0.085, 0.215, 0.03, 0.155, -0.3),
  );
  hd.push(
    put(cube, HUSH, 0, 0.33, -0.222, 0.026, 0.085, 0.02, -0.3),
    put(cube, HUSH, 0, 0.33, -0.222, 0.085, 0.026, 0.02, -0.3),
  );
  hd.push(
    put(mid, l.hair, 0, 0.14, 0.34, 0.13),
    put(hoop, trim, 0, 0.12, 0.27, 0.09, 0.03, 0.09, Math.PI / 2),
  );
  hd.push(
    put(nub, shade(l.skin, 0.6), -0.135, -0.105, -0.3, 0.07, 0.022, 0.02),
    put(nub, shade(l.skin, 0.6), 0.14, -0.06, -0.305, 0.05, 0.018, 0.02),
  );
  hd.push(
    put(bit, 0xbfe3ff, 0, -0.3, -0.2, 0.17, 0.065, 0.11),
    put(cube, 0x9fc6ea, 0, -0.3, -0.31, 0.2, 0.012, 0.01),
  );
  hd.push(
    put(cube, shade(l.skin, 0.45), -0.135, 0.145, -0.315, 0.15, 0.03, 0.05, 0, 0, 0.22),
    put(cube, shade(l.skin, 0.45), 0.14, 0.125, -0.32, 0.11, 0.028, 0.05, 0, 0, -0.22),
  );
  const ar = 0.06,
    al = 0.24,
    total = al + 2 * ar,
    GLOVE = 0xbfe3ff;
  const arm = () => [
    limb(l.shirt, GLOVE, ar, al),
    put(hoop, trim, 0, -total + ar * 2.1, 0, ar * 1.2, 0.035, ar * 1.2),
    put(mid, l.shirt, 0, -ar * 0.7, 0, ar * 1.5, ar * 1.3, ar * 1.5),
    put(hoop, trim, 0, -ar * 1.7, 0, ar * 1.52, 0.022, ar * 1.52),
  ];
  // A folded sheet over the left forearm: the one she throws.
  const armL = merge([
    ...arm(),
    put(cube, WHITE, 0, -0.22, -0.075, 0.18, 0.2, 0.075),
    put(cube, shade(WHITE, 0.86), 0, -0.2, -0.116, 0.18, 0.012, 0.01),
    put(cube, shade(WHITE, 0.86), 0, -0.26, -0.116, 0.18, 0.012, 0.01),
    put(cube, trim, 0, -0.31, -0.075, 0.184, 0.025, 0.079),
  ]);
  const armR = merge([
    ...arm(),
    put(hoop, DARK, 0, -total + ar * 2.9, 0, ar * 1.14, 0.028, ar * 1.14),
    put(cube, CREAM, 0, -total + ar * 2.9, -ar * 1.1, 0.04, 0.04, 0.02),
  ]);
  // Both feet under the hem: white clogs, shuffling (the slot turns about Y, see chibi.ts).
  const feet: Geo[] = [];
  for (const sx of [-1, 1])
    feet.push(
      put(hoop, WHITE, sx * 0.09, 0.12, 0, 0.045, 0.16, 0.045),
      put(bit, WHITE, sx * 0.09, 0.047, -0.045, 0.075, 0.047, 0.12),
      put(hoop, trim, sx * 0.09, 0.07, -0.02, 0.078, 0.03, 0.09),
      put(hoop, shade(WHITE, 0.7), sx * 0.09, 0.012, -0.04, 0.07, 0.02, 0.11),
    );
  return [
    [merge(body), BODY],
    [merge(hd), HEAD],
    [armL, ARM_L],
    [armR, ARM_R],
    [merge(feet), LEG_L],
    [cartGeo(), LEG_R],
  ];
}
/** The linen cart and its IV pole, in the Nurse's root space: the hooks end where each bag's hit sphere begins. */
function cartGeo(): Geo {
  const bags = bagModels(),
    cz = bags[1].z,
    top = Math.max(...bags.map((b) => b.y + b.r)) + 0.07;
  const w = 0.46,
    d = 0.4,
    rail = shade(STEEL, 0.9);
  const g: Geo[] = [
    put(cube, IRON, 0, 0.115, cz, w, 0.03, d),
    put(cube, CANVAS, 0, 0.31, cz, w - 0.03, 0.36, d - 0.03),
    put(mid, CANVAS, 0, 0.3, cz - d * 0.42, 0.19, 0.15, 0.06),
    put(mid, CANVAS, 0, 0.3, cz + d * 0.42, 0.19, 0.15, 0.06),
    put(cube, LILAC, 0, 0.4, cz, w - 0.024, 0.045, d - 0.024),
    put(cube, WHITE, 0.1, 0.27, cz - d / 2 + 0.008, 0.12, 0.08, 0.012),
    put(cube, HUSH, 0.1, 0.285, cz - d / 2 + 0.004, 0.12, 0.022, 0.012),
    // Folded sheets piled in the hamper, one hanging over the front.
    put(cube, WHITE, -0.07, 0.525, cz + 0.05, 0.26, 0.07, 0.22, 0, 0.1),
    put(cube, 0xdbe7ff, -0.05, 0.59, cz + 0.06, 0.22, 0.06, 0.2, 0, -0.15),
    put(cube, 0xffe0ec, 0.13, 0.52, cz + 0.03, 0.14, 0.06, 0.2, 0, 0.2),
    put(cube, WHITE, -0.1, 0.4, cz - d / 2 - 0.012, 0.2, 0.24, 0.016),
    put(cube, LILAC, -0.1, 0.3, cz - d / 2 - 0.014, 0.2, 0.025, 0.016),
    // The push bar at her hands.
    put(cube, rail, 0, 0.64, cz + d / 2 + 0.06, w - 0.02, 0.03, 0.03),
    // The IV pole: clamped to the frame, a crossbar on top, a hook down to each bag.
    put(hoop, STEEL, 0, (0.46 + top) / 2, cz, 0.014, top - 0.46, 0.014),
    put(hoop, IRON, 0, 0.5, cz, 0.03, 0.05, 0.03),
    put(nub, STEEL, 0, top + 0.012, cz, 0.024),
    put(cube, STEEL, 0, top, cz, Math.abs(bags[2].x - bags[0].x) + 0.07, 0.02, 0.02),
  ];
  for (const sx of [-1, 1]) {
    g.push(put(cube, rail, sx * (w / 2 - 0.02), 0.56, cz + d / 2 + 0.03, 0.025, 0.19, 0.025, 0.36));
    for (const sz of [-1, 1]) {
      g.push(
        put(cube, rail, sx * (w / 2 - 0.012), 0.31, cz + sz * (d / 2 - 0.012), 0.026, 0.4, 0.026),
      );
      g.push(
        put(
          cylinder(10),
          DARK,
          sx * (w / 2 - 0.04),
          0.05,
          cz + sz * (d / 2 - 0.05),
          0.05,
          0.035,
          0.05,
          0,
          0,
          Math.PI / 2,
        ),
        put(nub, STEEL, sx * (w / 2 - 0.02), 0.05, cz + sz * (d / 2 - 0.05), 0.014, 0.02, 0.02),
      );
    }
  }
  for (const b of bags) {
    const hookY = b.y + b.r * 0.9;
    g.push(
      put(cube, STEEL, b.x, (top + hookY) / 2, cz, 0.012, Math.max(0.01, top - hookY), 0.012),
      put(nub, STEEL, b.x, hookY, cz, 0.018),
    );
    // What is left on the hook once a bag has popped (hidden inside a full one): a limp scrap and its line.
    g.push(
      put(nub, shade(HUSH, 0.6), b.x, hookY - 0.035, cz, 0.022, 0.035, 0.012),
      put(cube, shade(HUSH, 0.75), b.x, b.y - b.r * 0.6, cz, 0.008, b.r * 1.2, 0.008),
    );
  }
  return merge(g);
}

// ------------------------------------------------------------------ Pillow Pile
const SLIPPERS = [0xff9bd0, 0x8fb4ff, 0xffd43b, 0x9be8c8, 0xfff5f5, 0xff8a6a];
const PILLOWS = [0xfff8f4, 0xdbe7ff, 0xffe0ec, 0xfff3d6];
/** `size`: 0 large, 1 medium, 2 small (the type's scale does the rest): fewer pillows on a smaller hill. */
function pillow(l: BossColors, size: number): [Geo, number][] {
  const ex = 0.6,
    ey = 0.92,
    ez = 0.56,
    y0 = 0.08,
    quilt = l.shirt,
    seam = shade(quilt, 0.78),
    hem = l.pants;
  const body: Geo[] = [
    put(dome, quilt, 0, y0, 0, ex, ey, ez),
    put(cylinder(18, 0.96, 1.06), hem, 0, 0.075, 0, ex, 0.11, ez),
    put(make(ring(0, 1, 18), undefined, trs(0, 0, 0, Math.PI)), DARK, 0, 0.03, 0, ex, 1, ez),
  ];
  // Quilting seams, and the lumps of whoever is underneath.
  for (const y of [0.3, 0.54, 0.76]) {
    const k = Math.sqrt(1 - ((y - y0) / ey) ** 2);
    body.push(put(hoop, seam, 0, y, 0, ex * k * 1.012, 0.014, ez * k * 1.012));
  }
  for (const [x, y, z, r] of [
    [0.3, 0.52, 0.2, 0.22],
    [-0.3, 0.46, -0.08, 0.23],
    [0.06, 0.7, -0.16, 0.2],
    [-0.12, 0.6, 0.28, 0.2],
    [0.34, 0.3, -0.22, 0.2],
  ])
    body.push(put(mid, quilt, x, y, z, r));
  /** A patch sewn on the quilt, `up` rad above the hem and `yaw` rad round from the front. */
  const patch = (color: number, up: number, yaw: number, s: number, g: Geo = bit) => {
    const dx = Math.sin(yaw) * Math.cos(up),
      dy = Math.sin(up),
      dz = -Math.cos(yaw) * Math.cos(up);
    const nx = dx / ex,
      ny = dy / ey,
      nz = dz / ez,
      n = Math.hypot(nx, ny, nz);
    body.push(
      stick(
        g,
        color,
        dx * ex * 1.01,
        y0 + dy * ey * 1.01,
        dz * ez * 1.01,
        nx / n,
        ny / n,
        nz / n,
        s,
        s,
        s * 0.22,
      ),
    );
  };
  patch(0xffd43b, 0.75, 0.7, 0.07);
  patch(CREAM, 0.5, -0.9, 0.08, cube);
  patch(0xff9bd0, 0.95, -0.3, 0.06);
  patch(0x8fd8ff, 0.4, 2.2, 0.09, cube);
  patch(0xffd43b, 0.7, 3.4, 0.07);
  patch(CREAM, 0.55, -2.3, 0.07);
  patch(0xff9bd0, 0.3, 1.5, 0.06, cube);
  // The hem lifted at the front: dark underneath, and too many eyes looking out.
  body.push(
    put(bit, DARK, 0, 0.19, -ez * 0.93, 0.24, 0.15, 0.09),
    put(hoop, hem, 0, 0.33, -ez * 0.9, 0.25, 0.04, 0.08, 0.5),
  );
  for (const [x, y, r] of [
    [-0.11, 0.21, 0.03],
    [0.07, 0.25, 0.034],
    [0.0, 0.14, 0.024],
  ])
    for (const sx of [-1, 1]) {
      body.push(
        put(nub, l.eye, x + sx * r * 1.25, y, -ez * 0.93 - 0.082, r, r * 1.1, 0.02),
        put(nub, DARK, x + sx * r * 1.25 + 0.006, y - 0.004, -ez * 0.93 - 0.098, r * 0.4),
      );
    }
  // A hand feeling its way out from under one side.
  body.push(
    put(mid, l.skin, 0.5, 0.1, -0.33, 0.07, 0.05, 0.09, 0, -0.9),
    ...[-1, 0, 1].map((k) =>
      put(
        cone,
        CREAM,
        0.55 + k * 0.03,
        0.09,
        -0.4 - Math.abs(k) * -0.012,
        0.016,
        0.06,
        0.016,
        -Math.PI / 2,
        -0.9,
      ),
    ),
  );
  // The pillows on top (the slot's origin is the top of the hill), each askew on the last.
  const n = size === 0 ? 4 : size === 1 ? 3 : 2,
    stack: Geo[] = [];
  for (let i = 0; i < n; i++) {
    const y = 0.035 + i * 0.088,
      yaw = [0.2, -0.5, 0.75, -0.15][i],
      ox = [0.0, 0.05, -0.04, 0.02][i],
      oz = [0.0, -0.03, 0.04, -0.02][i],
      c = PILLOWS[i % PILLOWS.length];
    const m = trs(ox, y, oz, 0, yaw, [0.05, -0.08, 0.06, -0.04][i]);
    const at = (g: Geo, color: number, t: pc.Mat4) => make(g, color, new pc.Mat4().mul2(m, t));
    stack.push(
      at(ball, c, trs(0, 0, 0, 0, 0, 0, 0.23, 0.062, 0.16)),
      at(hoop, shade(c, 0.84), trs(0, 0, 0, 0, 0, 0, 0.232, 0.012, 0.162)),
    );
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        stack.push(at(nub, c, trs(sx * 0.19, 0, sz * 0.125, 0, 0, 0, 0.045, 0.035, 0.045)));
    if (i % 2)
      for (const x of [-0.1, 0, 0.1])
        stack.push(
          at(cube, i === 1 ? 0x8fb4ff : 0xff9bd0, trs(x, 0.05, 0, 0, 0, 0, 0.03, 0.02, 0.24)),
        );
  }
  if (size < 2) {
    // A Snoozle plushie asleep on the top pillow: wool cloud, lilac face, eyes closed.
    const y = 0.035 + n * 0.088 + 0.03,
      WOOL = 0xfff8f4,
      FACE = 0x8a7fb0;
    for (const [x, yy, z, r] of [
      [0, 0, 0, 0.075],
      [0.06, 0.01, 0.02, 0.06],
      [-0.055, 0.015, 0.025, 0.06],
      [0.0, 0.045, 0.03, 0.055],
    ])
      stack.push(put(bit, WOOL, x, y + yy, z, r));
    stack.push(
      put(bit, FACE, 0, y + 0.01, -0.075, 0.045, 0.04, 0.04),
      put(cube, DARK, -0.018, y + 0.018, -0.115, 0.018, 0.006, 0.006),
      put(cube, DARK, 0.018, y + 0.018, -0.115, 0.018, 0.006, 0.006),
    );
    for (const sx of [-1, 1])
      stack.push(
        put(nub, FACE, sx * 0.05, y + 0.02, -0.06, 0.022, 0.012, 0.016, 0, 0, sx * -0.5),
        put(nub, FACE, sx * 0.04, y - 0.055, -0.03, 0.016, 0.03, 0.016),
      );
  }
  // Twelve feet round the hem in four groups (every fourth foot steps together), each in whatever it wore to the party.
  const groups: Geo[][] = [[], [], [], []];
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2,
      w = a > Math.PI ? a - Math.PI * 2 : a,
      face = w * 0.55;
    const x = Math.sin(a) * ex * 0.97,
      z = -Math.cos(a) * ez * 0.97,
      c = SLIPPERS[(i * 5) % SLIPPERS.length],
      g = groups[i % 4];
    g.push(
      put(bit, c, x, 0.045, z, 0.07, 0.045, 0.115, 0, -face),
      put(hoop, shade(c, 0.8), x, 0.014, z, 0.066, 0.02, 0.108, 0, -face),
    );
    g.push(
      put(
        nub,
        i % 3 ? WHITE : shade(c, 1.2),
        x + Math.sin(face) * 0.085,
        0.075,
        z - Math.cos(face) * 0.085,
        0.03,
      ),
      put(
        hoop,
        i % 2 ? l.skin : 0x8fb4ff,
        x - Math.sin(face) * 0.03,
        0.11,
        z + Math.cos(face) * 0.03,
        0.04,
        0.1,
        0.04,
      ),
    );
  }
  return [
    [merge(body), BODY],
    [merge(stack), HEAD],
    [merge(groups[2]), ARM_L],
    [merge(groups[3]), ARM_R],
    [merge(groups[0]), LEG_L],
    [merge(groups[1]), LEG_R],
  ];
}

// ------------------------------------------------------------------ Bell Ringer
const BRONZE = 0xb08d3a,
  VERDIGRIS = 0x5fb8a0,
  WOOD = 0x6a4a30,
  CLAPPER = 0xffd84a;
/** The bell: crown at the origin, mouth open along -Y, the clapper's ball at (0, -BELL_H, 0). */
function bellGeo(): Geo {
  const H = BELL_H,
    dark = 0x3a2c1a,
    lite = shade(BRONZE, 1.25);
  const g: Geo[] = [
    // Headstock and its iron straps, the rope's loop.
    put(cube, WOOD, 0, 0.06, 0, 0.52, 0.11, 0.13),
    put(cube, IRON, -0.15, 0.06, 0, 0.04, 0.125, 0.145),
    put(cube, IRON, 0.15, 0.06, 0, 0.04, 0.125, 0.145),
    put(hoop, ROPE, 0, 0.14, 0, 0.05, 0.05, 0.05),
    put(hoop, IRON, 0, 0.0, 0, 0.07, 0.03, 0.07),
    // Crown, waist, flare and lip.
    put(dome, BRONZE, 0, -0.1, 0, 0.17, 0.1, 0.17),
    put(tube(18, 0.17, 0.235), BRONZE, 0, -0.26, 0, 1, 0.32, 1),
    put(tube(18, 0.235, 0.34), BRONZE, 0, -0.51, 0, 1, 0.18, 1),
    put(tube(18, 0.352, 0.36), lite, 0, -0.6, 0, 1, 0.05, 1),
    put(tube(18, 0.183, 0.19), lite, 0, -0.17, 0, 1, 0.03, 1),
    put(tube(18, 0.243, 0.256), lite, 0, -0.44, 0, 1, 0.03, 1),
    // The inside (seen up the mouth when it is raised), and the clapper: an iron rod and the bright ball that jams it.
    insideOut(put(tube(18, 0.15, 0.325), dark, 0, -0.365, 0, 1, 0.52, 1)),
    make(ring(0, 0.15, 14), shade(dark, 0.7), trs(0, -0.105, 0, Math.PI)),
    make(ring(0.325, 0.36, 18), lite, trs(0, -0.625, 0, Math.PI)),
    put(hoop, IRON, 0, -0.33, 0, 0.02, 0.44, 0.02),
    put(mid, CLAPPER, 0, -H, 0, 0.105),
    put(nub, shade(CLAPPER, 0.8), 0, -H - 0.11, 0, 0.035, 0.04, 0.035),
    // A crack up from the lip.
    put(cube, DARK, 0.06, -0.55, -0.318, 0.012, 0.1, 0.012, 0.52, 0, 0.3),
    put(cube, DARK, 0.085, -0.47, -0.262, 0.012, 0.08, 0.012, 0.5, 0, -0.35),
  ];
  // Verdigris where the rain got at it.
  for (const [y, a, s] of [
    [-0.3, 0.6, 0.05],
    [-0.5, 2.1, 0.07],
    [-0.22, 3.6, 0.045],
    [-0.52, 4.6, 0.06],
    [-0.38, 5.4, 0.05],
    [-0.56, -0.5, 0.05],
  ]) {
    const r = y > -0.42 ? 0.17 + ((-0.1 - y) / 0.32) * 0.065 : 0.235 + ((-0.42 - y) / 0.18) * 0.105;
    g.push(
      stick(
        bit,
        VERDIGRIS,
        Math.sin(a) * r,
        y,
        -Math.cos(a) * r,
        Math.sin(a),
        -0.3,
        -Math.cos(a),
        s,
        s * 1.3,
        0.012,
      ),
    );
  }
  return merge(g);
}
function bell(l: BossColors, head: Geo): [Geo, number][] {
  const R = BOSS_RIG.bell,
    sack = l.shirt,
    patch = shade(sack, 0.72);
  const body: Geo[] = [
    put(ball, sack, 0, 0.02, 0, 0.34, 0.26, 0.26),
    put(mid, sack, 0, 0.17, 0.1, 0.3, 0.2, 0.22), // the hump the bell rides on
    put(mid, l.pants, 0, -0.13, 0, 0.29, 0.14, 0.22),
    // Rope harness crossed over the chest, a rope belt and its knot, stitched patches, the frayed hem.
    put(hoop, ROPE, 0, 0.06, 0, 0.345, 0.04, 0.27, 0, 0, 0.72),
    put(hoop, ROPE, 0, 0.06, 0, 0.345, 0.04, 0.27, 0, 0, -0.72),
    put(hoop, ROPE, 0, -0.09, 0, 0.335, 0.04, 0.255),
    put(bit, ROPE, 0.07, -0.09, -0.25, 0.045, 0.04, 0.035),
    put(cube, ROPE, 0.09, -0.17, -0.25, 0.026, 0.12, 0.02, 0, 0, -0.2),
    put(cube, patch, -0.14, 0.02, -0.225, 0.1, 0.09, 0.02, 0, 0.5),
    put(cube, patch, 0.2, -0.03, -0.19, 0.08, 0.07, 0.02, 0, -0.75),
    put(hoop, patch, 0, -0.2, 0, 0.3, 0.03, 0.23),
    // The head, sunk between the shoulders (it is part of the body: the slot it would use carries the bell).
    make(head, undefined, trs(0, 0.98 - R.bodyY, -0.13, -0.12, 0, 0, 0.8)),
  ];
  for (const sx of [-1, 1]) body.push(put(mid, l.skin, sx * 0.31, 0.2, 0.0, 0.14, 0.11, 0.14));
  const hx = (g: Geo) => make(g, undefined, trs(0, 0.98 - R.bodyY, -0.13, -0.12, 0, 0, 0.8));
  // A ring of bronze hair round a bald crown, one heavy brow, a set jaw, and earmuffs: he wants QUIET.
  body.push(
    hx(put(hoop, l.hair, 0, 0.14, 0.03, 0.365, 0.07, 0.355, 0.25)),
    hx(put(cube, shade(l.skin, 0.66), 0, 0.125, -0.285, 0.5, 0.08, 0.13, 0.2)),
    hx(put(bit, shade(l.skin, 0.92), 0, -0.22, -0.2, 0.22, 0.1, 0.15)),
  );
  body.push(hx(put(hoop, DARK, 0, 0.1, 0.02, 0.4, 0.045, 0.4, 0, 0, Math.PI / 2)));
  for (const sx of [-1, 1])
    body.push(
      hx(put(hoop, VERDIGRIS, sx * 0.375, -0.02, 0.02, 0.13, 0.08, 0.13, 0, 0, Math.PI / 2)),
      hx(
        put(
          hoop,
          shade(VERDIGRIS, 0.7),
          sx * 0.42,
          -0.02,
          0.02,
          0.08,
          0.02,
          0.08,
          0,
          0,
          Math.PI / 2,
        ),
      ),
    );
  const ar = 0.11,
    al = 0.4,
    total = al + 2 * ar;
  const arm = (side: number) =>
    merge([
      limb(l.skin, l.skin, ar, al),
      put(mid, sack, 0, -ar * 0.7, 0, ar * 1.3, ar * 1.2, ar * 1.3),
      put(hoop, patch, 0, -ar * 1.6, 0, ar * 1.32, 0.03, ar * 1.32),
      // Rope wound round the wrist, rags round the forearm, knuckles worn flat on the ground.
      put(hoop, ROPE, 0, -total + ar * 2.2, 0, ar * 1.14, 0.035, ar * 1.14),
      put(hoop, ROPE, 0, -total + ar * 2.6, 0, ar * 1.14, 0.035, ar * 1.14, 0, 0, 0.12),
      put(hoop, CREAM, 0, -total * 0.52, 0, ar * 1.08, 0.05, ar * 1.08, 0, 0, side * 0.15),
      put(hoop, CREAM, 0, -total * 0.6, 0, ar * 1.08, 0.04, ar * 1.08, 0, 0, side * -0.12),
      ...[-0.07, 0, 0.07].map((x) =>
        put(bit, shade(l.skin, 0.82), x, -total + 0.02, -0.085, 0.036, 0.036, 0.045),
      ),
    ]);
  const leg = () =>
    merge([
      limb(l.pants, l.skin, 0.095, 0.12),
      put(hoop, patch, 0, -0.15, 0, 0.11, 0.035, 0.11),
      put(hoop, ROPE, 0, -0.19, 0, 0.1, 0.025, 0.1),
      ...[-0.06, 0, 0.06].map((x) =>
        put(nub, shade(l.skin, 0.85), x, -0.275, -0.115, 0.032, 0.03, 0.036),
      ),
    ]);
  return [
    [merge(body), BODY],
    [bellGeo(), HEAD],
    [arm(-1), ARM_L],
    [arm(1), ARM_R],
    [leg(), LEG_L],
    [leg(), LEG_R],
  ];
}

/**
 * The six [geometry, part slot] pairs of a boss. `head`: the stock zombie head for its look (chibi.ts headGeo),
 * which the Snacker, the Nurse and the Ringer dress up; `size`: the Pillow Pile's (0 large .. 2 small).
 */
// ------------------------------------------------------------------ the Snorer (chapter 5)
/**
 * Where the Snorer's parts lie, in model units (x right, y up, z back; he faces -Z, toward the team, and lies on his
 * side along +X). Everything hangs off the nose bubble's hit sphere (shared/bosses.ts PARTS): the bubble swells from the
 * tip of his nose up to that sphere, so the head is put where its nose touches the sphere's underside, and the body,
 * the legs and the mattress follow the head. Retuning the sphere moves the whole man with it.
 */
export interface SnorerLayout {
  /** The bubble at full size, and the tip of the nose it hangs from. */ bubble: {
    x: number;
    y: number;
    z: number;
    r: number;
  };
  nose: { x: number; y: number; z: number };
  head: { x: number; y: number; z: number };
  body: { x: number; y: number; z: number };
  arm: { x: number; y: number; z: number };
  hip: { x: number; y: number; z: number };
  /** The height and depth of the axis he rolls about (the middle of the belly). */ rollY: number;
  rollZ: number;
}
let snorerMemo: SnorerLayout | null = null;
export function snorerLayout(): SnorerLayout {
  if (snorerMemo) return snorerMemo;
  let b = { x: 0, y: 0.62, z: -0.45, r: 0.2 };
  try {
    b = partModel(ZT.SNORER, packAux(BACT.snorer.INHALE, 0), BPART.BUBBLE);
  } catch {
    /* no row: the default above */
  }
  // From the nose to the bubble's middle: up and toward the team.
  const nose = { x: b.x, y: b.y - b.r * 0.6, z: b.z + b.r * 0.8 },
    hs = BOSS_RIG.snorer.headS;
  // The head lies on its side (turned a quarter about Z, crown toward -X): its nose (0.01, -0.07, -0.345) comes out at (0.07, 0.01, -0.345).
  const head = {
    x: nose.x - 0.07 * hs,
    y: Math.max(0.47, nose.y - 0.01 * hs),
    z: nose.z + 0.345 * hs,
  };
  // Curled up round the root: the belly just behind and beside the head, the knees drawn up in front, so the whole of him
  // lies about the zombie's position (and its body hit sphere) while the nose stays on the bubble.
  const body = { x: head.x + 0.3, y: 0.44, z: head.z + 0.16 };
  return (snorerMemo = {
    bubble: b,
    nose,
    head,
    body,
    arm: { x: body.x - 0.2, y: body.y + 0.3, z: body.z - 0.12 },
    hip: { x: body.x + 0.3, y: 0.36, z: body.z },
    rollY: body.y,
    rollZ: body.z,
  });
}
function snorer(l: BossColors, head: Geo): [Geo, number][] {
  const L = snorerLayout(),
    check = CREAM,
    denim = l.pants,
    boot = 0x4a3526;
  /** A band round the belly (an ellipsoid a, b, c lying along X) at `dx` along him. */
  const A = 0.42,
    B = 0.38,
    C = 0.4;
  const girth = (color: number, dx: number, h: number, grow = 1.03) => {
    const k = Math.sqrt(Math.max(0.05, 1 - (dx / A) ** 2));
    return put(hoop, color, dx, 0, 0, B * k * grow, h, C * k * grow, 0, 0, Math.PI / 2);
  };
  const body: Geo[] = [
    make(ball, l.shirt, trs(0, 0, 0, 0, 0, 0, A, B, C)),
    // Flannel check: pale bands round him and one along the top; a dark belt where the shirt ends and the jeans begin.
    girth(check, -0.26, 0.035),
    girth(check, -0.08, 0.035),
    girth(check, 0.1, 0.035),
    girth(shade(l.shirt, 0.72), 0.24, 0.03, 1.035),
    put(cube, check, -0.04, B * 0.985, 0, 0.62, 0.02, 0.05),
    put(cube, check, -0.04, 0.2, -C * 0.86, 0.62, 0.03, 0.03),
    put(mid, denim, 0.34, -0.03, 0, 0.26, 0.31, 0.33),
    girth(0x3a2f2f, 0.3, 0.045, 1.05),
    put(cube, 0xffd43b, 0.3, 0.08, -C * 0.78, 0.07, 0.075, 0.04),
    // The shirt has ridden up: a roll of belly, and its button.
    put(mid, l.skin, 0.2, -0.16, -0.25, 0.14, 0.15, 0.17),
    put(nub, shade(l.skin, 0.7), 0.2, -0.15, -0.415, 0.022),
    // Shirt buttons down the front, a breast pocket with a pen.
    ...[-0.3, -0.17, -0.04].map((x) =>
      put(nub, check, x, 0.02, -C * Math.sqrt(1 - (x / A) ** 2) - 0.004, 0.022, 0.022, 0.014),
    ),
    put(cube, shade(l.shirt, 0.78), -0.2, 0.2, -0.31, 0.11, 0.09, 0.03, -0.5),
    put(cube, 0x2b6cff, -0.17, 0.26, -0.3, 0.014, 0.07, 0.014, -0.5),
    // The under arm, stretched out along the mattress beneath the pillow.
    make(capsule(0.1, 0.34), l.shirt, trs(-0.62, -0.3, -0.06, 0, 0, Math.PI / 2)),
    put(mid, l.skin, -0.92, -0.3, -0.08, 0.12, 0.09, 0.13),
  ];
  // Both legs along +X from the hip, knees a little bent, the upper one forward; work boots with pale soles, a sock showing.
  const legs: Geo[] = [];
  for (const [y, z, bend] of [
    [-0.14, 0.04, 0.95],
    [0.08, -0.06, 1.2],
  ] as const) {
    // (`bend`: how far the thigh is drawn up toward his front, radians from straight out along +X.)
    legs.push(
      make(
        capsule(0.125, 0.3),
        denim,
        trs(Math.cos(bend) * 0.2, y, z - Math.sin(bend) * 0.2, 0, bend, Math.PI / 2),
      ),
    );
    const ex = Math.cos(bend) * 0.42,
      ez = z - Math.sin(bend) * 0.42;
    legs.push(
      put(hoop, CREAM, ex - 0.06, y, ez, 0.12, 0.05, 0.12, 0, bend, Math.PI / 2),
      put(mid, boot, ex + 0.02, y, ez, 0.13, 0.15, 0.14),
      put(mid, boot, ex + 0.05, y, ez - 0.1, 0.11, 0.14, 0.17),
      put(cube, 0xe8dcc0, ex + 0.165, y, ez - 0.06, 0.03, 0.26, 0.3),
    );
  }
  // The mattress across the road: cream ticking with lavender stripes, piping round the edge, a sagging pillow under his head.
  const mx = 0.08,
    mz = L.head.z - 0.02,
    LAV = 0xb9a6ee;
  const bed: Geo[] = [
    put(cube, CREAM, mx, 0.075, mz, 2.3, 0.15, 1.3),
    put(cube, shade(CREAM, 0.82), mx, 0.02, mz, 2.32, 0.04, 1.32),
    put(cube, LAV, mx, 0.15, mz, 2.3, 0.012, 1.3 * 0.04),
  ];
  for (let i = 0; i < 9; i++)
    bed.push(put(cube, LAV, mx - 1.02 + i * 0.255, 0.076, mz, 0.045, 0.153, 1.302));
  for (const sz of [-1, 1])
    for (let i = 0; i < 4; i++)
      bed.push(
        put(nub, shade(CREAM, 0.7), mx - 0.8 + i * 0.53, 0.152, mz + sz * 0.26, 0.03, 0.012, 0.03),
      ); // buttons
  bed.push(
    put(mid, WHITE, L.head.x - 0.06, 0.2, L.head.z + 0.06, 0.4, 0.085, 0.3),
    put(cube, 0x8fd8ff, L.head.x - 0.06, 0.205, L.head.z - 0.2, 0.7, 0.05, 0.02),
  );
  // What he went to bed with: a thermos and a lunch pail at the head of the mattress.
  bed.push(
    put(hoop, 0x3fa56b, mx - 1.3, 0.16, mz + 0.25, 0.07, 0.32, 0.07),
    put(hoop, STEEL, mx - 1.3, 0.34, mz + 0.25, 0.075, 0.05, 0.075),
    put(cube, 0xe8413c, mx - 1.32, 0.1, mz - 0.15, 0.2, 0.2, 0.3),
    put(cube, STEEL, mx - 1.32, 0.215, mz - 0.15, 0.03, 0.03, 0.22),
  );
  return [
    [merge(body), BODY],
    [head, HEAD],
    [limb(l.shirt, l.skin, 0.115, 0.26), ARM_L],
    [merge(bed), ARM_R],
    [merge(legs), LEG_L],
  ];
}
/** Root-space box holding every Snorer pose (the mattress is 2.3 long; he rolls about his own length). */
export const SNORER_AABB = new pc.BoundingBox(
  new pc.Vec3(0.2, 0.6, 0),
  new pc.Vec3(2.3, 0.95, 1.4),
);

function sheep(l: BossColors, _head: Geo): [Geo, number][] {
  const WOOL = 0xf4f0ff,
    SHADE_WOOL = 0xe5dcf8,
    COLLAR = 0xd8c6ff,
    HOOF = 0x2b2540,
    SEAM = 0x54506e,
    FACE = 0xcdb8ff,
    SNOUT = 0xe8dcff,
    ROSE = 0xf7b2d9,
    LID = 0x8f61bd,
    GOLD = 0xffd43b;

  // Plush round Snoozle sheep mascot suit: scalloped cloud fleece, back zipper seam, felt jersey pads, pompom tail.
  const bodyParts: Geo[] = [
    put(mid, WOOL, 0, 0.04, 0, 0.34, 0.31, 0.34),
    put(bit, SHADE_WOOL, 0, -0.14, 0, 0.28, 0.16, 0.28),
    // Scalloped fleece puffs round torso & shoulders
    put(bit, WOOL, -0.24, 0.16, -0.14, 0.18, 0.17, 0.18),
    put(bit, WOOL, 0.24, 0.16, -0.14, 0.18, 0.17, 0.18),
    put(bit, WOOL, -0.25, -0.04, 0.12, 0.19, 0.18, 0.19),
    put(bit, WOOL, 0.25, -0.04, 0.12, 0.19, 0.18, 0.19),
    put(bit, WOOL, 0, 0.18, 0.22, 0.22, 0.19, 0.18),
    put(bit, WOOL, 0, 0.18, -0.22, 0.22, 0.18, 0.18),
    put(bit, SHADE_WOOL, 0, -0.12, -0.22, 0.22, 0.16, 0.17),
    // Lavender ruffled mascot collar
    put(hoop, COLLAR, 0, 0.3, 0, 0.25, 0.06, 0.25),
    // Dark zipper seam up the back + brass pull tab
    put(cube, HOOF, 0, 0.08, 0.34, 0.032, 0.38, 0.03),
    put(cube, GOLD, 0, 0.26, 0.365, 0.038, 0.055, 0.024),
    // Pompom sheep tail
    put(bit, WOOL, 0, -0.1, 0.39, 0.12, 0.11, 0.12),
    put(nub, SHADE_WOOL, 0.04, -0.14, 0.43, 0.06),
    // Subtle dark slate felt mounting discs seated cleanly on the chest/back fleece
    put(hoop, HOOF, 0, 0.14, -0.39, 0.19, 0.025, 0.19, Math.PI / 2),
    put(hoop, HOOF, 0, 0.14, 0.39, 0.21, 0.025, 0.21, Math.PI / 2),
  ];

  // Mascot head: lilac Snoozle face peeking out of a scalloped cloud-wool hood, droopy half-lids, horizontal ears.
  const headParts: Geo[] = [
    put(ball, FACE, 0, 0.0, -0.05, 0.3, 0.29, 0.29),
    // Cloud wool hood & cheek puffs
    put(mid, WOOL, 0, 0.07, 0.08, 0.34, 0.33, 0.31),
    put(bit, WOOL, 0, 0.3, -0.05, 0.24, 0.14, 0.22),
    put(bit, WOOL, 0, 0.34, -0.17, 0.14, 0.11, 0.13),
    put(bit, WOOL, -0.25, 0.14, -0.02, 0.15, 0.18, 0.18),
    put(bit, WOOL, 0.25, 0.14, -0.02, 0.15, 0.18, 0.18),
    put(bit, WOOL, -0.22, -0.1, 0.02, 0.14, 0.14, 0.16),
    put(bit, WOOL, 0.22, -0.1, 0.02, 0.14, 0.14, 0.16),
    // Snoozle snout + sleepy stitched nose/mouth
    put(mid, SNOUT, 0, -0.09, -0.31, 0.13, 0.09, 0.08),
    put(nub, HOOF, 0, -0.06, -0.38, 0.032, 0.022, 0.022),
    put(cube, HOOF, 0, -0.125, -0.365, 0.08, 0.014, 0.015),
  ];
  for (const sx of [-1, 1]) {
    headParts.push(
      // Rose eyes + white glint + droopy half-lids
      put(nub, l.eye, sx * 0.105, 0.025, -0.305, 0.044, 0.044, 0.026),
      put(nub, WHITE, sx * 0.12, 0.04, -0.328, 0.015),
      put(cube, LID, sx * 0.105, 0.065, -0.32, 0.11, 0.042, 0.035, 0.15, 0, sx * -0.18),
      // Floppy horizontal sheep ears
      put(mid, WOOL, sx * 0.4, 0.05, -0.02, 0.19, 0.075, 0.1, 0, 0, sx * -0.38),
      put(bit, ROSE, sx * 0.4, 0.035, -0.05, 0.13, 0.038, 0.055, 0, 0, sx * -0.38),
    );
  }

  // Fleece sleeves ending in dark slate cloven hoof-mitts (hanging -Y from shoulder).
  const arm = merge([
    put(capsule(0.095, 0.14, 10, 3), WOOL, 0, -0.13, 0, 1, 1, 1),
    put(bit, COLLAR, 0, -0.23, 0, 0.115, 0.045, 0.115),
    put(mid, HOOF, 0, -0.31, -0.015, 0.1, 0.09, 0.115),
    put(cube, SEAM, 0, -0.34, -0.105, 0.022, 0.065, 0.035),
  ]);

  // Fleece legs ending in dark slate hoof-boots (hanging -Y from hipY = 0.33).
  const leg = merge([
    put(capsule(0.09, 0.11, 10, 3), WOOL, 0, -0.11, 0, 1, 1, 1),
    put(mid, HOOF, 0, -0.27, -0.02, 0.105, 0.075, 0.13),
    put(cube, SEAM, 0, -0.28, -0.12, 0.022, 0.055, 0.04),
  ]);

  return [
    [merge(bodyParts), BODY],
    [merge(headParts), HEAD],
    [arm, ARM_L],
    [arm, ARM_R],
    [leg, LEG_L],
    [leg, LEG_R],
  ];
}

export function bossGeo(kind: BossKind, l: BossColors, head: Geo, size = 0): [Geo, number][] {
  if (kind === 'snorer') return snorer(l, head);
  if (kind === 'sheep') return sheep(l, head);
  return kind === 'snacker'
    ? snacker(l, head)
    : kind === 'nurse'
      ? nurse(l, head)
      : kind === 'pillow'
        ? pillow(l, size)
        : bell(l, head);
}
