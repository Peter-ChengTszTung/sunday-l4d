// First-person weapon rig. Lives in its own layer and is drawn by a second
// camera that clears depth, so the gun never clips into walls.
import * as pc from 'playcanvas';
import { HandMotion, VM_FOV, SWINGS, swingPose, HELD } from '../hand-motion';
import {
  box,
  cylinder,
  sphere,
  star,
  make,
  merge,
  inflateBox,
  insideOut,
  toMesh,
  trs,
} from '../geo';
import {
  renderer,
  app,
  device,
  VM,
  Batch,
  inkBox,
  meshEntity,
  makeUnlit,
  toonVM,
  toonInkMat,
  setRot,
  setTint,
} from './gfx';
import { type WeaponDef } from '../../../shared/constants';

type GunId = WeaponDef['id'];
type P3 = [number, number, number];
export interface Gun {
  ent: pc.Entity;
  muzzle: P3;
  /**
   * Height of the line of sight in gun space: the outlined tip of the front sight (see `gunParts`), which the
   * rear sight frames. Raised to the eye, it is the middle of the screen. A gun with no sights: its top.
   */
  sightY: number;
  pump: pc.Entity | null;
  /** The minigun's barrel cluster, spun round Z while it fires. */ spin: pc.Entity | null;
}

const cube = box();
const cyl = cylinder(14);
const orb = sphere(10, 8);
/**
 * Ink outline thickness of a gun part, in gun units: thinner in first person, where the gun fills a
 * corner of the screen, than on the small guns out in the world.
 */
const INK_WORLD = 0.012,
  INK_VM = 0.008;
/** Shared trim colours. */
const DARK = 0x54506e,
  SOOT = 0x2b2540,
  PAD = 0x3d3955,
  GOLD = 0xffe066,
  BRASS = 0xf0b429,
  STEEL = 0xc3bdd8,
  WOOD = 0x8a5a3c;
/** Shotgun pump: a separate part so the first-person rig can rack it. */
// Wider than the body's outline (0.085 + 2 x INK_WORLD): narrower, the body's ink showed as a line along its sides.
const PUMP = { w: 0.112, h: 0.075, d: 0.2, color: 0x8a5a3c, t: 0.012, x: 0, y: 0.01, z: -0.36 };
/** How far past the barrel's front face the muzzle point (flash, tracer origin) sits, in gun units. */
const MUZZLE_GAP = 0.02;
/**
 * Chunky toy-like guns. Barrel points down -Z, origin at the grip. Returns the parts as an unbuilt batch,
 * plus the muzzle point in gun space: taken from the barrel-end part itself (see `tip`), so it can't drift
 * from the geometry.
 *
 * The gun sits at the right of the screen, so the player mostly sees its top and its left (-X) side:
 * one-sided detail goes there.
 *
 * Guns that can be raised to the eye (primaries and sidearms) get sights to look through: a front sight
 * (`post`, `bead`) whose tip is the point of aim, and a rear one (`notch`, `frame`) open round the same
 * height, which comes back as `sight`. Keep everything behind and between them below that line.
 */
function gunParts(
  id: GunId,
  ink = INK_WORLD,
): {
  b: Batch;
  muzzle: P3;
  sight: number | null;
  pump: boolean;
  spin: { b: Batch; y: number } | null;
} {
  const main = new Batch();
  /** Where parts go: the gun itself, or (the minigun's barrels) a batch that spins round the Z axis. */
  let b = main;
  let spin: { b: Batch; y: number } | null = null;
  /** Centre and Z length of the part just added. */
  let lx = 0,
    ly = 0,
    lz = 0,
    ld = 0;
  const part = (
    w: number,
    h: number,
    d: number,
    color: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
  ) => {
    b.add(cube, color, trs(x, y, z, rx, 0, 0, w, h, d), 'box', ink);
    lx = x;
    ly = y;
    lz = z;
    ld = d;
  };
  /**
   * Same-colour boxes [w, h, d, color, x, y, z] that read as one piece (a trigger guard, a finger loop): one
   * outline round them all. Each with its own drew a dark line across the next where they join flush.
   */
  const group = (...parts: [number, number, number, number, number, number, number][]) =>
    b.group(parts, ink);
  /** Round part: radius r, length len, along Z (barrels, scopes), X (drums) or Y (posts). */
  const tube = (
    r: number,
    len: number,
    color: number,
    x: number,
    y: number,
    z: number,
    axis: 'z' | 'x' | 'y' = 'z',
  ) => {
    b.add(
      cyl,
      color,
      trs(x, y, z, axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0, r, len, r),
      'smooth',
      ink,
    );
    lx = x;
    ly = y;
    lz = z;
    ld = axis === 'z' ? len : 2 * r;
  };
  // Trim: small surface detail with no ink of its own (an outline that size would swallow it). Never the barrel end.
  /** Flat trim: stripes, slots, ports, plates. */
  const deco = (
    w: number,
    h: number,
    d: number,
    color: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
  ) => b.add(cube, color, trs(x, y, z, rx, 0, 0, w, h, d), 'none');
  /** Round trim: bores, lenses, bolts, studs. */
  const stud = (
    r: number,
    len: number,
    color: number,
    x: number,
    y: number,
    z: number,
    axis: 'z' | 'x' | 'y' = 'z',
  ) =>
    b.add(
      cyl,
      color,
      trs(x, y, z, axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0, r, len, r),
      'none',
    );
  /** Tapered round part along Z: radius `rFront` at the -Z end, `rBack` at the +Z end. */
  const cone = (
    rFront: number,
    rBack: number,
    len: number,
    color: number,
    x: number,
    y: number,
    z: number,
  ) =>
    b.add(
      cylinder(14, rBack, rFront),
      color,
      trs(x, y, z, Math.PI / 2, 0, 0, 1, len, 1),
      'smooth',
      ink,
    );
  /** Ball (or a squashed one: per-axis radii). */
  const ball = (color: number, x: number, y: number, z: number, rx: number, ry = rx, rz = rx) =>
    b.add(orb, color, trs(x, y, z, 0, 0, 0, rx, ry, rz), 'smooth', ink);
  /** Trigger guard and trigger hanging under the body: `z` is the trigger, `y` the underside it hangs from. */
  const trigger = (z: number, y: number, guard = DARK, blade = GOLD) => {
    group(
      [0.024, 0.012, 0.1, guard, 0, y - 0.055, z - 0.01],
      [0.024, 0.055, 0.012, guard, 0, y - 0.027, z - 0.055],
    );
    deco(0.014, 0.036, 0.012, blade, 0, y - 0.02, z, 0.3);
  };
  let muzzle: P3 = [0, 0, 0];
  /** Call right after adding the barrel-end part: the muzzle is the centre of its front (-Z) face. */
  const tip = () => {
    muzzle = [lx, ly, lz - ld / 2 - MUZZLE_GAP];
  };
  /** Sight outlines are half as thick as the body's: this close to the eye a full one closes a notch. */
  const fine = ink / 2;
  let sight: number | null = null;
  /**
   * Front sight: a blade `w` wide standing on `base`, its outlined tip at the line of sight `y`. Bright,
   * against a dark rear sight.
   */
  const post = (y: number, base: number, z: number, color: number, w = 0.014, d = 0.03) => {
    const top = y - fine;
    b.add(cube, color, trs(0, (base + top) / 2, z, 0, 0, 0, w, top - base, d), 'box', fine);
    sight = y;
  };
  /** Front sight: a ball of radius `r` on a stem, its outlined top at the line of sight `y`. */
  const bead = (y: number, base: number, z: number, color: number, r = 0.012) => {
    const c = y - fine - r;
    deco(r * 0.7, c - base, r * 0.7, DARK, 0, (base + c) / 2, z);
    b.add(orb, color, trs(0, c, z, 0, 0, 0, r, r, r), 'smooth', fine);
    sight = y;
  };
  /**
   * Rear sight: a block on `base` with a `gap` wide notch cut `cut` deep into its top, between two ears
   * whose outlined tops are level with the front sight's tip at `y`.
   */
  const notch = (
    y: number,
    base: number,
    z: number,
    color: number,
    gap: number,
    ear = 0.016,
    cut = 0.02,
    d = 0.02,
  ) => {
    const top = y - fine,
      floor = top - cut,
      x = (gap + ear) / 2;
    b.group(
      [
        [gap + 2 * ear, floor - base, d, color, 0, (base + floor) / 2, z],
        [ear, cut, d, color, -x, floor + cut / 2, z],
        [ear, cut, d, color, x, floor + cut / 2, z],
      ],
      fine,
    );
  };
  /**
   * Rear sight to look through: a square frame `len` long with a `win` wide window centred on the line
   * of sight `y` (a ring sight; longer, a tube), on a foot down to `base` if that is below it.
   */
  const frame = (
    y: number,
    base: number,
    z: number,
    len: number,
    color: number,
    win: number,
    wall = 0.012,
  ) => {
    const r = (win + wall) / 2,
      out = win + 2 * wall,
      foot = y - out / 2;
    const bars: [number, number, number, number, number, number, number][] = [
      [out, wall, len, color, 0, y + r, z],
      [out, wall, len, color, 0, y - r, z],
      [wall, win, len, color, -r, y, z],
      [wall, win, len, color, r, y, z],
    ];
    if (base < foot) bars.push([out / 2, foot - base, len, color, 0, (base + foot) / 2, z]);
    b.group(bars, fine);
  };
  let pump = false;
  switch (id) {
    case 'pistol':
      part(0.07, 0.09, 0.3, 0xff8fab, 0, 0.06, -0.1);
      tip();
      part(0.06, 0.16, 0.08, DARK, 0, -0.04, 0.02, 0.25);
      // Sights: a gold blade on a ramp, seen through a notch.
      part(0.036, 0.014, 0.06, GOLD, 0, 0.105, -0.21);
      post(0.148, 0.1, -0.215, GOLD, 0.012, 0.04);
      notch(0.148, 0.1, 0.035, DARK, 0.042, 0.012);
      // Slide: grip ridges at the back, a pale stripe, the bore.
      for (const z of [-0.02, 0.005, 0.03]) deco(0.076, 0.05, 0.012, 0xe0708f, 0, 0.075, z);
      deco(0.073, 0.012, 0.17, 0xffc2d1, 0, 0.035, -0.15);
      stud(0.02, 0.01, SOOT, 0, 0.065, -0.251);
      // Frame: trigger guard, grip panels, magazine base.
      trigger(-0.05, 0.015);
      deco(0.066, 0.09, 0.045, 0x6e698c, 0, -0.045, 0.02, 0.25);
      part(0.066, 0.02, 0.09, GOLD, 0, -0.127, -0.002, 0.25);
      break;
    case 'smg':
      part(0.08, 0.11, 0.42, 0x4dd4c6, 0, 0.06, -0.14);
      part(0.06, 0.15, 0.08, DARK, 0, -0.05, 0.03, 0.25);
      part(0.05, 0.22, 0.07, GOLD, 0, -0.1, -0.16, -0.12);
      part(0.045, 0.045, 0.16, DARK, 0, 0.065, -0.42);
      tip();
      part(0.06, 0.08, 0.16, DARK, 0, 0.05, 0.15);
      // Top rail, a ring sight at the back of it and a gold post up front; cooling slots, charging knob, muzzle ring.
      part(0.03, 0.02, 0.3, DARK, 0, 0.125, -0.14);
      post(0.175, 0.11, -0.31, GOLD);
      frame(0.175, 0.13, 0.0, 0.016, DARK, 0.06);
      for (const z of [-0.31, -0.265, -0.22]) deco(0.084, 0.035, 0.022, 0x2f9c92, 0, 0.075, z);
      deco(0.083, 0.012, 0.2, 0xb8f2ea, 0, 0.025, -0.1);
      part(0.03, 0.02, 0.03, GOLD, -0.05, 0.09, -0.1);
      tube(0.032, 0.03, GOLD, 0, 0.065, -0.47);
      stud(0.014, 0.01, SOOT, 0, 0.065, -0.501);
      trigger(-0.04, 0.005);
      part(0.058, 0.022, 0.08, BRASS, 0, -0.212, -0.147, -0.12);
      part(0.066, 0.1, 0.025, PAD, 0, 0.05, 0.24);
      break;
    case 'shotgun':
      part(0.085, 0.1, 0.62, 0xffa94d, 0, 0.07, -0.22);
      part(0.06, 0.06, 0.5, DARK, 0, 0.1, -0.42);
      tip();
      part(0.07, 0.12, 0.26, WOOD, 0, 0.01, 0.17, -0.2);
      pump = true;
      // Magazine tube under the barrel (the pump rides on it), clamped at the front.
      tube(0.02, 0.44, DARK, 0, 0.01, -0.42);
      tube(0.025, 0.02, GOLD, 0, 0.01, -0.645);
      part(0.07, 0.15, 0.025, STEEL, 0, 0.06, -0.59);
      // Sights: a gold bead at the end of the barrel, a ring on the receiver.
      bead(0.172, 0.125, -0.64, GOLD, 0.014);
      frame(0.172, 0.115, 0.04, 0.016, DARK, 0.06);
      // Receiver: loading port, spare shells on the left, trigger, butt pad.
      deco(0.089, 0.035, 0.1, SOOT, 0, 0.085, -0.02);
      deco(0.088, 0.012, 0.3, 0xffd8a8, 0, 0.04, -0.35);
      for (const z of [-0.1, -0.135, -0.17]) {
        tube(0.013, 0.05, 0xff6b6b, -0.05, 0.085, z, 'y');
        stud(0.0145, 0.014, 0xffd43b, -0.05, 0.056, z, 'y');
      }
      trigger(0.0, 0.02);
      part(0.076, 0.13, 0.025, PAD, 0, 0.038, 0.305, -0.2);
      break;
    case 'stargazer': {
      // A long bolt-action in night blue with a walnut stock, and somebody's brass telescope held on top with silver tape:
      // three draw tubes stepping down to the eyepiece, a wide objective lens up front, a star chart's worth of stickers.
      const NIGHT = 0x2c3e7a,
        TAPE = 0xd8d4e4,
        LENS = 0x9fe0ff;
      part(0.07, 0.085, 0.5, NIGHT, 0, 0.06, -0.16);
      tube(0.019, 0.5, DARK, 0, 0.075, -0.64);
      tip();
      tube(0.026, 0.05, STEEL, 0, 0.075, -0.865);
      // Stock: wrist, comb and butt, a cheek rest, a rubber pad.
      part(0.058, 0.09, 0.2, WOOD, 0, 0.035, 0.17, -0.12);
      part(0.062, 0.125, 0.14, WOOD, 0, 0.02, 0.31);
      part(0.066, 0.13, 0.025, PAD, 0, 0.02, 0.39);
      deco(0.064, 0.03, 0.12, 0xa97148, 0, 0.09, 0.3);
      part(0.05, 0.14, 0.07, WOOD, 0, -0.06, 0.06, 0.3);
      // Fore-end under the barrel, the magazine box, the bolt and its ball handle.
      part(0.06, 0.05, 0.3, WOOD, 0, 0.025, -0.45);
      part(0.05, 0.07, 0.1, DARK, 0, -0.01, -0.12);
      tube(0.014, 0.07, STEEL, 0.05, 0.085, 0.02, 'x');
      ball(STEEL, 0.09, 0.07, 0.02, 0.02);
      trigger(0.02, 0.02);
      // The telescope: brass, fattest at the front.
      tube(0.036, 0.2, BRASS, 0, 0.158, -0.33);
      tube(0.03, 0.16, GOLD, 0, 0.158, -0.16);
      tube(0.024, 0.14, BRASS, 0, 0.158, -0.02);
      tube(0.03, 0.03, SOOT, 0, 0.158, 0.06);
      tube(0.043, 0.03, BRASS, 0, 0.158, -0.44);
      stud(0.034, 0.008, LENS, 0, 0.158, -0.457);
      stud(0.02, 0.008, LENS, 0, 0.158, 0.077);
      stud(0.012, 0.01, 0xffffff, 0.012, 0.17, -0.459);
      // Tape: two fat wraps round scope and rifle together, a torn end sticking out.
      for (const z of [-0.3, -0.06]) {
        part(0.082, 0.15, 0.045, TAPE, 0, 0.108, z);
        deco(0.084, 0.012, 0.047, 0xb8b2c8, 0, 0.14, z);
      }
      deco(0.05, 0.012, 0.03, TAPE, 0.05, 0.19, -0.3, 0.4);
      // Stars on the receiver (both sides), gold on blue.
      for (const sx of [-1, 1]) {
        deco(0.004, 0.03, 0.03, GOLD, sx * 0.036, 0.065, -0.2, Math.PI / 4);
        deco(0.004, 0.018, 0.018, GOLD, sx * 0.036, 0.085, -0.27, Math.PI / 4);
        deco(0.004, 0.014, 0.014, 0xffffff, sx * 0.036, 0.045, -0.3, Math.PI / 4);
      }
      break;
    }
    case 'rifle':
      // Teal: the old lavender body matched Last Stop's walls and fog.
      part(0.08, 0.11, 0.56, 0x2fb5a8, 0, 0.06, -0.18);
      part(0.045, 0.045, 0.3, DARK, 0, 0.065, -0.58);
      tip();
      part(0.06, 0.15, 0.08, DARK, 0, -0.05, 0.03, 0.25);
      part(0.05, 0.2, 0.09, DARK, 0, -0.09, -0.2, -0.25);
      part(0.07, 0.1, 0.24, 0x1f857c, 0, 0.04, 0.2);
      // Optic: a gold box tube on two mounts, open to look through, with cross wires and a red dot at the far end.
      part(0.03, 0.03, 0.03, DARK, 0, 0.123, -0.18);
      part(0.03, 0.03, 0.03, DARK, 0, 0.123, -0.1);
      frame(0.18, 0.18, -0.14, 0.1, GOLD, 0.064, 0.011);
      deco(0.064, 0.003, 0.003, SOOT, 0, 0.18, -0.18);
      deco(0.003, 0.064, 0.003, SOOT, 0, 0.18, -0.18);
      stud(0.005, 0.004, 0xff5c5c, 0, 0.18, -0.178);
      sight = 0.18;
      // Vented handguard, front sight, muzzle brake.
      part(0.065, 0.075, 0.16, 0x1f857c, 0, 0.06, -0.54);
      for (const z of [-0.5, -0.54, -0.58]) deco(0.069, 0.022, 0.022, SOOT, 0, 0.065, z);
      part(0.018, 0.05, 0.02, DARK, 0, 0.105, -0.65);
      part(0.058, 0.058, 0.045, GOLD, 0, 0.065, -0.7);
      stud(0.014, 0.01, SOOT, 0, 0.065, -0.731);
      // Body: pale stripe, bolt and charging handle, trigger, magazine base, cheek rest, butt pad.
      deco(0.083, 0.012, 0.4, 0xc3fae8, 0, 0.03, -0.2);
      deco(0.084, 0.03, 0.09, SOOT, 0, 0.085, -0.02);
      part(0.03, 0.02, 0.03, GOLD, -0.052, 0.085, -0.05);
      trigger(-0.05, 0.005);
      part(0.056, 0.02, 0.1, GOLD, 0, -0.19, -0.175, -0.25);
      part(0.05, 0.02, 0.14, DARK, 0, 0.1, 0.2);
      part(0.076, 0.115, 0.025, PAD, 0, 0.04, 0.33);
      break;
    case 'autoshotgun': // Rumble Drum: stubby coral auto shotgun with a big yellow drum.
      part(0.1, 0.13, 0.48, 0xff6b6b, 0, 0.07, -0.15);
      tube(0.036, 0.4, DARK, 0, 0.105, -0.52);
      part(0.085, 0.07, 0.07, DARK, 0, 0.105, -0.73);
      tip();
      tube(0.11, 0.1, GOLD, 0, -0.02, -0.33, 'x');
      tube(0.04, 0.12, DARK, 0, -0.02, -0.33, 'x');
      part(0.06, 0.15, 0.08, DARK, 0, -0.05, 0.04, 0.25);
      part(0.085, 0.12, 0.2, 0xc94f4f, 0, 0.045, 0.19);
      // Drum: rims and a ring of bolts on each face.
      for (const x of [-0.043, 0.043]) tube(0.116, 0.016, BRASS, x, -0.02, -0.33, 'x');
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        stud(0.012, 0.108, DARK, 0, -0.02 + Math.cos(a) * 0.075, -0.33 + Math.sin(a) * 0.075, 'x');
      }
      // Slotted heat shield over the barrel, bore.
      part(0.06, 0.02, 0.26, 0xc94f4f, 0, 0.148, -0.5);
      for (const z of [-0.41, -0.47, -0.53, -0.59]) deco(0.04, 0.022, 0.028, SOOT, 0, 0.149, z);
      stud(0.024, 0.01, SOOT, 0, 0.105, -0.766);
      // Sights: a ring on a gold riser, a bead at the end of the heat shield.
      part(0.04, 0.02, 0.08, GOLD, 0, 0.14, -0.02);
      frame(0.192, 0.145, 0.0, 0.016, DARK, 0.06);
      bead(0.192, 0.155, -0.61, GOLD, 0.014);
      // Body: racing stripe, charging handle, trigger, butt pad.
      deco(0.104, 0.014, 0.34, 0xfff5f5, 0, 0.1, -0.17);
      part(0.03, 0.025, 0.04, GOLD, -0.06, 0.07, -0.05);
      trigger(-0.05, 0.005);
      part(0.09, 0.135, 0.025, PAD, 0, 0.045, 0.3);
      break;
    case 'launcher': // Bloop Tube: fat bubblegum tube with yellow bands, a pop-gun on steroids.
      tube(0.08, 0.5, 0xda77f2, 0, 0.1, -0.24);
      tube(0.092, 0.055, GOLD, 0, 0.1, -0.47);
      tube(0.088, 0.045, GOLD, 0, 0.1, -0.03);
      tube(0.058, 0.012, SOOT, 0, 0.1, -0.5);
      tip();
      part(0.06, 0.15, 0.08, DARK, 0, -0.05, 0.04, 0.25);
      part(0.05, 0.13, 0.06, DARK, 0, -0.01, -0.27, -0.2);
      part(0.07, 0.08, 0.08, 0xae3ec9, 0, 0.06, 0.08);
      // Middle band. Sights: a red post under a gold hoop up front, a tall notched leaf behind.
      tube(0.086, 0.03, 0xae3ec9, 0, 0.1, -0.25);
      group(
        [0.012, 0.095, 0.02, GOLD, -0.042, 0.2225, -0.32],
        [0.012, 0.095, 0.02, GOLD, 0.042, 0.2225, -0.32],
        [0.096, 0.012, 0.02, GOLD, 0, 0.276, -0.32],
      );
      post(0.235, 0.175, -0.32, 0xff6b6b, 0.016, 0.02);
      notch(0.235, 0.17, -0.06, DARK, 0.048);
      // A shell seated in the breech.
      tube(0.05, 0.03, 0xffd43b, 0, 0.115, 0.02);
      stud(0.016, 0.006, DARK, 0, 0.115, 0.036);
      // Two spare shells strapped to the left side.
      deco(0.012, 0.03, 0.13, DARK, -0.083, 0.1, -0.14);
      for (const z of [-0.11, -0.17]) {
        tube(0.022, 0.07, 0x74c0fc, -0.1, 0.1, z, 'y');
        tube(0.023, 0.016, GOLD, -0.1, 0.143, z, 'y');
      }
      // Trigger, wire stock with a shoulder pad.
      trigger(-0.05, 0.03);
      part(0.02, 0.02, 0.2, DARK, 0, 0.06, 0.2);
      part(0.06, 0.12, 0.025, PAD, 0, 0.05, 0.31);
      break;
    case 'magnum': // Thunder Pea: gold revolver, silver cylinder, red lightning stripe.
      part(0.07, 0.08, 0.3, 0xffd43b, 0, 0.08, -0.17);
      tip();
      part(0.072, 0.022, 0.12, 0xff6b6b, 0, 0.08, -0.2);
      tube(0.066, 0.11, STEEL, 0, 0.05, -0.02);
      part(0.06, 0.1, 0.14, BRASS, 0, 0.04, 0.03);
      part(0.065, 0.17, 0.08, WOOD, 0, -0.07, 0.08, 0.3);
      part(0.022, 0.045, 0.035, DARK, 0, 0.1125, 0.07); // hammer: below the notch
      // Sights: a red ramp over the muzzle, a notch over the cylinder.
      post(0.165, 0.115, -0.3, 0xff6b6b);
      notch(0.165, 0.115, -0.03, DARK, 0.044, 0.012);
      // Cylinder flutes, ejector rod under the barrel, top rib, bore.
      for (let i = 0; i < 6; i++) {
        const a = ((i + 0.5) / 6) * Math.PI * 2;
        stud(0.013, 0.08, 0x9a94b5, Math.sin(a) * 0.059, 0.05 + Math.cos(a) * 0.059, -0.02);
      }
      tube(0.014, 0.2, STEEL, 0, 0.03, -0.2);
      part(0.025, 0.015, 0.24, BRASS, 0, 0.125, -0.16);
      stud(0.02, 0.01, SOOT, 0, 0.085, -0.321);
      // Trigger, grip medallion and butt cap.
      trigger(0.0, -0.01, BRASS, DARK);
      stud(0.017, 0.069, 0xffd43b, 0, -0.06, 0.083, 'x');
      part(0.07, 0.02, 0.088, 0xffd43b, 0, -0.153, 0.055, 0.3);
      break;
    case 'deagle': // Desert Eagle: a chunky hand cannon, steel frame under a gold slide, black grip.
      part(0.08, 0.1, 0.34, STEEL, 0, 0.07, -0.12);
      tip();
      part(0.066, 0.17, 0.085, SOOT, 0, -0.05, 0.03, 0.22);
      // Slide: the top half of the body in gold (steel alone went lavender under Last Stop's light), wrapped a
      // hair proud of it; a pale stripe, a low rib, rear serrations, the wide bore.
      deco(0.084, 0.054, 0.342, GOLD, 0, 0.095, -0.12);
      deco(0.086, 0.01, 0.26, 0xfff3bf, 0, 0.105, -0.14);
      part(0.03, 0.014, 0.3, DARK, 0, 0.125, -0.12);
      // Three-dot sights: a pale post between the two dots of the notch.
      post(0.17, 0.125, -0.255, 0xfff3bf);
      notch(0.17, 0.118, 0.02, DARK, 0.042, 0.014);
      for (const x of [-0.028, 0.028]) stud(0.0045, 0.004, 0xfff3bf, x, 0.156, 0.031);
      for (const z of [-0.01, 0.015, 0.04]) deco(0.087, 0.04, 0.012, BRASS, 0, 0.095, z);
      stud(0.026, 0.01, SOOT, 0, 0.07, -0.291);
      // Frame: trigger, grip panel, a gold magazine base and hammer.
      trigger(-0.03, 0.02, DARK, GOLD);
      deco(0.07, 0.1, 0.05, PAD, 0, -0.04, 0.03, 0.22);
      part(0.07, 0.022, 0.095, GOLD, 0, -0.13, 0.05, 0.22);
      ball(STEEL, 0, 0.1, 0.055, 0.018);
      break;
    // Mounted support guns: bigger, and held square in the middle of the screen (see ViewModel).
    case 'minigun': {
      // Popcorn Gatling: a red motor housing, six spinning barrels, a striped popcorn bucket for an ammo box.
      part(0.16, 0.16, 0.34, 0xff6b6b, 0, 0.06, 0.04);
      part(0.172, 0.05, 0.3, GOLD, 0, 0.155, 0.04);
      deco(0.164, 0.03, 0.2, 0xffffff, 0, 0.02, 0.04);
      // The barrels and their clamps go on a separate batch that spins round the axis y = 0.06.
      spin = { b: new Batch(), y: 0.06 };
      b = spin.b;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        tube(0.02, 0.6, STEEL, Math.sin(a) * 0.048, Math.cos(a) * 0.048, -0.43);
      }
      tube(0.074, 0.03, DARK, 0, 0, -0.2);
      tube(0.074, 0.03, DARK, 0, 0, -0.5);
      tube(0.07, 0.03, BRASS, 0, 0, -0.71);
      stud(0.02, 0.01, SOOT, 0, 0, -0.73);
      b = main;
      muzzle = [0, 0.06, -0.725 - MUZZLE_GAP];
      // Spade grips with gold thumb triggers.
      group(
        [0.03, 0.12, 0.03, DARK, -0.1, 0.03, 0.24],
        [0.03, 0.12, 0.03, DARK, 0.1, 0.03, 0.24],
        [0.23, 0.03, 0.03, DARK, 0, 0.08, 0.24],
      );
      part(0.03, 0.02, 0.025, GOLD, -0.06, 0.1, 0.24);
      part(0.03, 0.02, 0.025, GOLD, 0.06, 0.1, 0.24);
      // Popcorn bucket on the left, a chute feeding the housing.
      part(0.13, 0.15, 0.15, 0xfff5f5, -0.19, 0.0, 0.04);
      for (const z of [-0.01, 0.05]) deco(0.134, 0.15, 0.025, 0xff6b6b, -0.19, 0.0, z);
      for (let i = 0; i < 4; i++)
        ball(0xffe8a3, -0.19 + (i % 2 ? 0.03 : -0.03), 0.09, 0.02 + (i > 1 ? 0.04 : 0), 0.025);
      part(0.06, 0.03, 0.1, DARK, -0.11, 0.09, 0.04);
      break;
    }
    case 'cannon': // Thump Cannon: an olive tank gun, a fat barrel with a muzzle brake, a breech and side plates.
      part(0.22, 0.2, 0.32, 0x6f9a6b, 0, 0.06, 0.1);
      tube(0.068, 0.8, 0x86b281, 0, 0.08, -0.45);
      tube(0.095, 0.13, DARK, 0, 0.08, -0.9);
      tip();
      // Muzzle brake slots, a gold collar, a star on the breech, the bore.
      for (const z of [-0.88, -0.92]) deco(0.2, 0.04, 0.02, SOOT, 0, 0.08, z);
      tube(0.09, 0.05, GOLD, 0, 0.08, -0.1);
      deco(0.005, 0.07, 0.07, GOLD, -0.112, 0.08, 0.1);
      stud(0.05, 0.01, SOOT, 0, 0.08, -0.967);
      // Side plates, grips, a crate of shells on the right.
      part(0.03, 0.26, 0.24, 0x5d8a5a, -0.18, 0.1, -0.12);
      part(0.03, 0.26, 0.24, 0x5d8a5a, 0.18, 0.1, -0.12);
      group(
        [0.03, 0.1, 0.03, DARK, -0.13, -0.01, 0.28],
        [0.03, 0.1, 0.03, DARK, 0.13, -0.01, 0.28],
        [0.29, 0.03, 0.03, DARK, 0, 0.04, 0.3],
      );
      part(0.14, 0.1, 0.18, WOOD, 0.24, -0.03, 0.12);
      for (const z of [0.07, 0.12, 0.17]) stud(0.022, 0.03, BRASS, 0.24, 0.03, z, 'y');
      break;
    case 'rockets': {
      // Fizzbang Pod: a sky-blue box of eight tubes with red rocket noses peeking out.
      part(0.3, 0.2, 0.5, 0x74c0fc, 0, 0.1, -0.16);
      tip();
      for (let r = 0; r < 2; r++)
        for (let c = 0; c < 4; c++) {
          const x = -0.105 + c * 0.07,
            y = 0.055 + r * 0.09;
          stud(0.028, 0.01, SOOT, x, y, -0.412);
          stud(0.018, 0.01, 0xff6b6b, x, y, -0.405);
        }
      // Gold bands, a sight frame on top, grips behind.
      for (const z of [-0.3, -0.02]) deco(0.304, 0.204, 0.03, GOLD, 0, 0.1, z);
      group(
        [0.02, 0.07, 0.02, DARK, -0.06, 0.235, -0.2],
        [0.02, 0.07, 0.02, DARK, 0.06, 0.235, -0.2],
        [0.14, 0.02, 0.02, DARK, 0, 0.27, -0.2],
      );
      group(
        [0.03, 0.12, 0.03, DARK, -0.1, -0.02, 0.15],
        [0.03, 0.12, 0.03, DARK, 0.1, -0.02, 0.15],
        [0.23, 0.03, 0.03, DARK, 0, 0.03, 0.15],
      );
      part(0.03, 0.02, 0.025, GOLD, 0.06, 0.05, 0.15);
      break;
    }
    // Close-in weapons: the business end points down -Z like a barrel; the rig tips them upright (see ViewModel).
    case 'bat': // Bonk Bat: fat wooden slugger with a red tip band and taped grip.
      tube(0.026, 0.2, DARK, 0, 0.03, 0.0);
      tube(0.034, 0.03, GOLD, 0, 0.03, 0.1);
      tube(0.046, 0.4, 0xffc078, 0, 0.03, -0.42);
      tube(0.05, 0.07, 0xff6b6b, 0, 0.03, -0.6);
      tip();
      // Tapers from the grip out to the barrel; tape wraps; a white maker's band with a red pinstripe; end cap.
      cone(0.046, 0.026, 0.14, 0xffc078, 0, 0.03, -0.15);
      for (const z of [-0.055, 0.0, 0.055]) tube(0.029, 0.018, 0x6e698c, 0, 0.03, z);
      tube(0.048, 0.06, 0xfff5f5, 0, 0.03, -0.34);
      stud(0.0485, 0.012, 0xff6b6b, 0, 0.03, -0.34);
      stud(0.022, 0.01, BRASS, 0, 0.03, 0.116);
      stud(0.036, 0.008, 0xc94f4f, 0, 0.03, -0.637);
      break;
    case 'machete': // Snip-Snap: a big pair of garden shears' single blade, mint handle.
      part(0.04, 0.055, 0.17, 0x63e6be, 0, 0.03, 0.0);
      part(0.09, 0.03, 0.03, GOLD, 0, 0.03, -0.1);
      part(0.016, 0.1, 0.5, STEEL, 0, 0.045, -0.36);
      tip();
      part(0.018, 0.03, 0.504, 0xffffff, 0, -0.01, -0.36); // a hair longer than the blade: flush ends flickered
      // Shear pivot bolt, a groove down the blade.
      tube(0.022, 0.03, GOLD, 0, 0.045, -0.15, 'x');
      stud(0.01, 0.034, DARK, 0, 0.045, -0.15, 'x');
      deco(0.02, 0.012, 0.36, 0x9a94b5, 0, 0.07, -0.4);
      // Handle: grip grooves, a finger loop underneath, pommel.
      for (const z of [-0.04, 0.0, 0.04]) deco(0.044, 0.059, 0.012, 0x38d9a9, 0, 0.03, z);
      group(
        [0.03, 0.015, 0.11, 0x38d9a9, 0, -0.045, 0.0],
        [0.03, 0.05, 0.015, 0x38d9a9, 0, -0.02, -0.05],
        [0.03, 0.05, 0.015, 0x38d9a9, 0, -0.02, 0.05],
      );
      part(0.046, 0.062, 0.02, GOLD, 0, 0.03, 0.09);
      break;
    // Throwables.
    case 'firebomb': // Hot Sauce: a squat red bottle with a yellow label and a rag in the neck.
      tube(0.055, 0.17, 0xe8413c, 0, 0.05, -0.04);
      tube(0.057, 0.06, GOLD, 0, 0.05, -0.04);
      tube(0.024, 0.09, 0xe8413c, 0, 0.05, -0.17);
      part(0.03, 0.03, 0.07, 0xfff5f5, 0, 0.05, -0.24);
      tip();
      // Shoulder up to the neck, cap ring, a band across the label, a darker base, a second rag end, an ember.
      cone(0.025, 0.055, 0.045, 0xe8413c, 0, 0.05, -0.147);
      tube(0.03, 0.02, GOLD, 0, 0.05, -0.2);
      stud(0.058, 0.014, 0xe8413c, 0, 0.05, -0.04);
      stud(0.0565, 0.014, 0xc92a2a, 0, 0.05, 0.036);
      part(0.02, 0.02, 0.05, 0xffe3e3, 0.012, 0.064, -0.245, 0.5);
      deco(0.032, 0.032, 0.014, 0xff922b, 0, 0.05, -0.27);
      break;
    case 'rattle': // Rattle Bomb: a baby rattle with a fuse.
      tube(0.02, 0.17, GOLD, 0, 0.05, 0.03);
      tube(0.075, 0.14, 0x74c0fc, 0, 0.05, -0.13);
      tube(0.079, 0.035, 0xff8fab, 0, 0.05, -0.13);
      part(0.015, 0.015, 0.05, SOOT, 0, 0.05, -0.225);
      tip();
      // Domed ends, a ring of yellow studs either side of the band.
      ball(0x74c0fc, 0, 0.05, -0.2, 0.073, 0.073, 0.022);
      ball(0x74c0fc, 0, 0.05, -0.06, 0.073, 0.073, 0.022);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        stud(
          0.012,
          0.012,
          GOLD,
          Math.sin(a) * 0.072,
          0.05 + Math.cos(a) * 0.072,
          i % 2 ? -0.17 : -0.09,
          'y',
        );
      }
      // Handle: two beads and a teething ring on the end; a spark on the fuse.
      tube(0.026, 0.02, 0xff8fab, 0, 0.05, 0.02);
      tube(0.026, 0.02, 0x74c0fc, 0, 0.05, 0.06);
      tube(0.036, 0.02, 0xff8fab, 0, 0.05, 0.14, 'x');
      stud(0.018, 0.024, GOLD, 0, 0.05, 0.14, 'x');
      deco(0.02, 0.02, 0.012, 0xff922b, 0, 0.05, -0.252);
      break;
    case 'bubble': // Bubble Blaster: boardwalk-teal housing, bubblegum-pink grip/panels, left soap tank, flared wand muzzle.
      // Main receiver & flared wand housing
      part(0.095, 0.115, 0.34, 0x2bb3c2, 0, 0.045, -0.06);
      part(0.062, 0.15, 0.075, 0xf08fb2, 0, -0.055, 0.03, 0.25);
      // Bubblegum-pink top rail & side trim panels
      deco(0.099, 0.048, 0.22, 0xf08fb2, 0, 0.062, -0.08);
      part(0.04, 0.025, 0.26, 0xfff3b0, 0, 0.112, -0.08);
      // Sights: a gold post, seen through a bubble wand's loop.
      post(0.166, 0.12, -0.195, GOLD, 0.014, 0.022);
      frame(0.166, 0.12, 0.03, 0.016, 0xf08fb2, 0.06);
      // Front wand nozzle & flared triple-ring bubble emitter
      tube(0.042, 0.22, 0x2bb3c2, 0, 0.055, -0.32);
      cone(0.068, 0.042, 0.09, 0xf08fb2, 0, 0.055, -0.45);
      tube(0.072, 0.018, 0xfff3b0, 0, 0.055, -0.495);
      tip();
      tube(0.056, 0.014, 0x9bf6ff, 0, 0.055, -0.475);
      stud(0.036, 0.012, 0x2b2540, 0, 0.055, -0.502);
      // Clear pale-cyan soap reservoir mounted on left side (-X) so it reads clearly in 1st & 3rd person
      tube(0.038, 0.2, 0x9fe8ff, -0.082, 0.048, -0.08);
      stud(0.026, 0.17, 0xbfe9ff, -0.082, 0.048, -0.08);
      tube(0.042, 0.026, BRASS, -0.082, 0.048, -0.185);
      tube(0.042, 0.026, BRASS, -0.082, 0.048, 0.025);
      // Brass pressure dial on top-left & pump trigger
      tube(0.026, 0.022, BRASS, -0.055, 0.1, 0.02, 'x');
      stud(0.019, 0.025, 0xfff3b0, -0.055, 0.1, 0.02, 'x');
      trigger(-0.04, -0.01, SOOT, GOLD);
      part(0.078, 0.095, 0.035, 0xf08fb2, 0, 0.045, 0.12);
      break;
    case 'duck': // Wind-Up Duck: canary-yellow duck body+head, orange flat bill+feet, prominent brass T wind-up key.
      ball(0xffd43b, 0, 0.035, -0.03, 0.072, 0.058, 0.092);
      ball(0xffd43b, 0, 0.11, -0.095, 0.05, 0.048, 0.05);
      // Cute tail tuft
      part(0.04, 0.032, 0.045, 0xffd43b, 0, 0.075, 0.06, -0.45);
      // Wide flat orange bill & webbed orange feet
      part(0.058, 0.022, 0.055, 0xff7a1a, 0, 0.102, -0.155);
      tip();
      for (const sx of [-1, 1]) {
        part(0.032, 0.012, 0.055, 0xff7a1a, sx * 0.034, -0.024, -0.04);
        deco(0.014, 0.014, 0.014, SOOT, sx * 0.034, 0.125, -0.132);
      }
      // Prominent brass T-shaped wind-up key on dorsal back
      tube(0.01, 0.06, BRASS, 0, 0.105, 0.015, 'y');
      tube(0.011, 0.075, BRASS, 0, 0.138, 0.015, 'x');
      for (const sx of [-1, 1]) tube(0.016, 0.016, GOLD, sx * 0.032, 0.138, 0.015, 'z');
      break;
    case 'splash': // Splash Cannon: fire-engine red manifold, teal shields, coiled cream hose, tapered steel/brass nozzle, handwheels.
      // Fire-engine red manifold & rear valve block
      part(0.14, 0.13, 0.34, 0xe8413c, 0, 0.045, 0.02);
      // Boardwalk-teal angled side splash shields
      for (const sx of [-1, 1]) {
        part(0.024, 0.18, 0.38, 0x2bb3c2, sx * 0.098, 0.055, -0.08);
        deco(0.028, 0.026, 0.34, 0xfff3b0, sx * 0.1, 0.12, -0.08);
        // Twin flank handwheels
        tube(0.042, 0.016, 0xe8413c, sx * 0.12, 0.05, 0.02, 'x');
        stud(0.015, 0.024, BRASS, sx * 0.12, 0.05, 0.02, 'x');
      }
      // Tapered steel-and-brass firehose nozzle barrel
      tube(0.058, 0.34, STEEL, 0, 0.055, -0.32);
      cone(0.038, 0.058, 0.14, BRASS, 0, 0.055, -0.54);
      tube(0.048, 0.028, GOLD, 0, 0.055, -0.61);
      tip();
      stud(0.028, 0.012, SOOT, 0, 0.055, -0.625);
      // Coiled cream canvas supply hose underneath
      for (const z of [-0.04, 0.03, 0.1]) tube(0.032, 0.16, 0xf4dfb4, 0, -0.04, z, 'x');
      // Brass pressure gauge on top & rear spade grips with red squeeze bar
      tube(0.022, 0.04, BRASS, -0.045, 0.13, -0.02, 'y');
      tube(0.034, 0.024, BRASS, -0.045, 0.155, -0.02, 'z');
      stud(0.026, 0.028, 0xfff8f4, -0.045, 0.155, -0.02, 'z');
      group(
        [0.022, 0.11, 0.022, SOOT, -0.065, 0.05, 0.23],
        [0.022, 0.11, 0.022, SOOT, 0.065, 0.05, 0.23],
        [0.15, 0.022, 0.022, SOOT, 0, 0.1, 0.23],
        [0.15, 0.022, 0.022, SOOT, 0, 0.0, 0.23],
      );
      part(0.11, 0.02, 0.022, 0xe8413c, 0, 0.08, 0.22);
      break;
    default:
      throw Error('No Classic model for ' + (id satisfies never));
  }
  main.trimHulls(); // no outline slivers where one part ends inside another
  spin?.b.trimHulls();
  return { b: main, muzzle, sight, pump, spin };
}

/** First-person gun for the viewmodel layer (separate toon and ink draws; the pump is its own entity). */
export function buildGun(id: GunId): Gun {
  const { b, muzzle, sight, pump: hasPump, spin: sp } = gunParts(id, INK_VM);
  const meshes: pc.Mesh[] = [];
  const ent = b.build(VM, true, meshes);
  const sightY = sight ?? Math.max(...meshes.map((m) => m.aabb.getMax().y));
  let spin: pc.Entity | null = null;
  if (sp) {
    spin = sp.b.build(VM, true, meshes);
    spin.setLocalPosition(0, sp.y, 0);
    ent.addChild(spin);
  }
  let pump: pc.Entity | null = null;
  if (hasPump) {
    pump = inkBox(PUMP.w, PUMP.h, PUMP.d, PUMP.color, INK_VM, VM, true);
    pump.setLocalPosition(PUMP.x, PUMP.y, PUMP.z);
    ent.addChild(pump);
  }
  ent.once('destroy', () => {
    for (const m of meshes) m.destroy();
  });
  return { ent, muzzle, sightY, pump, spin };
}

renderer.onRetire(() => {
  for (const mesh of worldGunMeshes.values()) mesh.destroy();
  worldGunMeshes.clear();
});
const worldGunMeshes = new Map<GunId, pc.Mesh>();
/** Gun geometry for the world: toon parts plus their ink hull (inside-out, colour alpha 0) in one mesh for `toonInkMat`. */
function worldGunMesh(id: GunId): pc.Mesh {
  let m = worldGunMeshes.get(id);
  if (!m) {
    const { b, pump, spin } = gunParts(id);
    const { solids, hulls } = b.take();
    if (spin) {
      const t = spin.b.take(),
        at = trs(0, spin.y, 0);
      for (const g of t.solids) solids.push(make(g, undefined, at));
      for (const g of t.hulls) hulls.push(make(g, undefined, at));
    }
    if (pump) {
      const g = make(cube, PUMP.color, new pc.Mat4().setScale(PUMP.w, PUMP.h, PUMP.d)),
        at = trs(PUMP.x, PUMP.y, PUMP.z);
      solids.push(make(g, undefined, at));
      hulls.push(make(inflateBox(g, PUMP.t, PUMP.t, PUMP.t), undefined, at));
    }
    const solid = merge(solids),
      hull = insideOut(merge(hulls));
    // Hull first: the ink pass used to draw before the toon pass, and the order settles depth ties.
    const nh = hull.pos.length / 3,
      alpha = new Uint8Array(nh + solid.pos.length / 3).fill(255, nh);
    m = toMesh(device, merge([hull, solid]), true, alpha);
    worldGunMeshes.set(id, m);
  }
  return m;
}
/**
 * A gun for the world layer (teammates' hands, weapon pickups): one draw. The mesh is built once per
 * weapon and shared for the life of the app, so the entity can be created and destroyed freely.
 */
export function worldGun(id: GunId): pc.Entity {
  return meshEntity(worldGunMesh(id), toonInkMat);
}

const muzzles = new Map<GunId, P3>();
/** Muzzle point of a gun in its own space (the same for the first-person and world builds). Do not modify. */
export function gunMuzzle(id: GunId): Readonly<P3> {
  let m = muzzles.get(id);
  if (!m) {
    m = gunParts(id).muzzle;
    muzzles.set(id, m);
  }
  return m;
}

export const STAR_MESH = toMesh(device, make(star(6, 1, 0.42)));
const ballMesh = toMesh(device, make(sphere(12, 10)));

/** Sizes of the hand-held and mounted rigs in metres. */
const RIG_SCALE = 0.5,
  RIG_SCALE_MOUNT = 0.62;
export class ViewModel extends HandMotion {
  private root = new pc.Entity('viewmodel');
  private rig = new pc.Entity('rig');
  protected guns: Gun[] = [];
  private shoveHand: pc.Entity;
  protected flash: pc.Entity;
  private spinV = 0;
  private spinA = 0;

  constructor(ids: GunId[]) {
    super(ids);
    // Parked far below the level so nothing in the world layer is ever near it.
    this.root.setPosition(0, -500, 0);
    const cam = this.cam;
    cam.addComponent('camera', {
      fov: VM_FOV,
      nearClip: 0.01,
      farClip: 10,
      priority: 1,
      layers: [VM],
      clearColorBuffer: false,
      clearDepthBuffer: true,
    });
    this.root.addChild(cam);
    this.root.addChild(this.rig);
    for (const id of ids) {
      const g = buildGun(id);
      g.ent.enabled = false;
      this.rig.addChild(g.ent);
      this.guns.push(g);
    }
    // Hands use the shared first-person toon material, tinted per instance.
    const hand = meshEntity(ballMesh, toonVM, VM);
    setTint(hand, 0xffdcc2);
    hand.setLocalPosition(0, -0.04, 0.03);
    hand.setLocalScale(0.06, 0.06, 0.06);
    this.rig.addChild(hand);
    this.shoveHand = meshEntity(ballMesh, toonVM, VM);
    setTint(this.shoveHand, 0xffdcc2);
    this.shoveHand.enabled = false;
    this.root.addChild(this.shoveHand);
    const flashOpts = { fog: false, depthTest: false, cull: 'none' as const };
    this.flash = meshEntity(STAR_MESH, makeUnlit({ color: 0xffd43b, ...flashOpts }), VM);
    const core = meshEntity(STAR_MESH, makeUnlit({ color: 0xffffff, ...flashOpts }), VM);
    core.setLocalScale(0.5, 0.5, 0.5);
    core.setLocalPosition(0, 0, 0.001);
    this.flash.addChild(core);
    this.flash.enabled = false;
    this.rig.addChild(this.flash);
    app.root.addChild(this.root);
    this.setWeapon(0);
  }

  dispose() {
    this.root.destroy();
  }
  setWeapon(i: number): void {
    if (i !== this.current) this.swap = 1;
    this.current = i;
    // Hand-held weapons are drawn smaller than mounted ones: at 0.62 a primary spanned about 40% of the screen and ran under the ammo panel.
    const s = this.mounted[i] ? RIG_SCALE_MOUNT : RIG_SCALE;
    this.rig.setLocalScale(s, s, s);
    this.guns.forEach((g, j) => {
      g.ent.enabled = j === i;
    });
    this.reload = 0;
  }

  fire(): void {
    if (this.melee[this.current]) {
      this.swingT = 1;
      this.swings++;
      return;
    }
    this.kick = 1;
    if (this.guns[this.current].spin) this.spinV = Math.min(40, this.spinV + 9);
    const id = this.ids[this.current];
    if (id === 'bubble' || id === 'splash') return;
    this.flashT = 0.055;
    const [x, y, z] = this.guns[this.current].muzzle;
    this.flash.setLocalPosition(x, y, z);
    setRot(this.flash, 0, 0, Math.random() * Math.PI);
    const s = 0.075 + Math.random() * 0.04;
    this.flash.setLocalScale(s, s, s);
  }
  update(dt: number, moving: number, lookDX: number, lookDY: number, crouch = 0, sights = 0): void {
    this.root.enabled = this.visible;
    if (!this.visible) return;
    this.kick = Math.max(0, this.kick - dt * 9);
    this.swap = Math.max(0, this.swap - dt * 4.5);
    this.shoveT = Math.max(0, this.shoveT - dt * 3.2);
    this.swingT = Math.max(0, this.swingT - dt / (SWINGS[this.ids[this.current]]?.secs ?? 0.4));
    this.tossT = Math.max(0, this.tossT - dt * 3.4);
    this.flashT -= dt;
    this.flash.enabled = this.flashT > 0;
    this.bob += dt * (4 + moving * 9);
    this.swayX += (-lookDX * 0.0006 - this.swayX) * Math.min(1, dt * 10);
    this.swayY += (lookDY * 0.0006 - this.swayY) * Math.min(1, dt * 10);
    const r = this.reload > 0 ? Math.sin(Math.min(1, this.reload) * Math.PI) : 0;
    const amp = (0.004 + moving * 0.012) * (1 - 0.45 * crouch);
    const hip = 1 - sights;
    this.rig.setLocalPosition(
      (0.17 - 0.025 * crouch + Math.cos(this.bob * 0.5) * amp + this.swayX) * hip,
      (-0.15 + 0.012 * crouch + Math.abs(Math.sin(this.bob * 0.5)) * amp + this.swayY) * hip -
        this.guns[this.current].sightY * RIG_SCALE * sights -
        this.swap * 0.3 -
        r * 0.16 -
        this.shoveT * 0.1,
      -0.4 + sights * 0.12 + this.kick * 0.05,
    );
    if (this.melee[this.current]) {
      // Held upright at the right of the screen; each weapon swings its own way (SWINGS).
      const sw = SWINGS[this.ids[this.current]];
      const p =
        this.swingT > 0 && sw
          ? swingPose(this.swings % 2 === 0 && sw.alt ? sw.alt : sw.keys, 1 - this.swingT)
          : HELD;
      const lp = this.rig.getLocalPosition();
      this.rig.setLocalPosition(lp.x + p[1], lp.y + p[2], lp.z + p[3]);
      setRot(this.rig, p[4] - this.swap * 0.8, p[5] + this.swayX * 2, p[6]);
    } else if (this.thrown[this.current]) {
      // Held upright in the fist (neck and rag up, not pointed like a barrel); aiming, it comes up and tips back over the shoulder, cocked to throw.
      this.aim += ((this.aimWant ? 1 : 0) - this.aim) * Math.min(1, dt * 12);
      const a = this.aim,
        lp = this.rig.getLocalPosition();
      // (Kept at arm's length: nearer the eye it fills the corner of the screen.)
      this.rig.setLocalPosition(
        lp.x + 0.05 + a * 0.03,
        lp.y - 0.06 + a * 0.13 + Math.sin(this.bob * 3) * 0.004 * a,
        lp.z - 0.05 + a * 0.02,
      );
      setRot(this.rig, 1.35 + a * 0.55 - this.swap * 0.8, this.swayX * 2, -0.12 - a * 0.1);
    } else if (this.mounted[this.current]) {
      // A mounted gun sits square in front of you, lower and further out; it shakes rather than kicks up, and tips down while it cools.
      this.rig.setLocalPosition(
        this.swayX * 0.5 + (Math.random() - 0.5) * this.kick * 0.006,
        -0.24 - this.swap * 0.3 - r * 0.08 + this.swayY * 0.5,
        -0.5 + this.kick * 0.035,
      );
      setRot(this.rig, this.kick * 0.03 - r * 0.35 - this.swap * 0.8, this.swayX, 0);
    } else
      setRot(
        this.rig,
        this.kick * 0.16 - r * 0.9 - this.swap * 0.8,
        (0.04 + this.swayX * 2) * hip,
        r * 0.5,
      );
    const spin = this.guns[this.current].spin;
    if (spin) {
      this.spinV = Math.max(0, this.spinV - dt * 14);
      this.spinA += this.spinV * dt;
      setRot(spin, 0, 0, this.spinA);
    }
    this.guns[this.current].ent.enabled = !this.thrown[this.current] || this.held;
    const pump = this.guns[this.current].pump;
    if (pump)
      pump.setLocalPosition(
        0,
        0.01,
        -0.36 + Math.sin(Math.min(1, this.kick * 1.4) * Math.PI) * 0.09,
      );
    // Shove: an open palm sweeps across the screen.
    this.shoveHand.enabled = this.shoveT > 0 || this.tossT > 0;
    if (this.tossT > 0 && this.shoveT <= 0) {
      // Throw: the left hand comes up from the bottom corner and flicks forward.
      const k = 1 - this.tossT;
      this.shoveHand.setLocalPosition(
        -0.2 + k * 0.08,
        -0.2 + Math.sin(k * Math.PI) * 0.16,
        -0.3 - k * 0.2,
      );
      this.shoveHand.setLocalScale(0.07, 0.07, 0.07);
    }
    if (this.shoveT > 0) {
      const k = 1 - this.shoveT;
      this.shoveHand.setLocalPosition(
        -0.28 + k * 0.42,
        -0.14 + Math.sin(k * Math.PI) * 0.07,
        -0.34 - Math.sin(k * Math.PI) * 0.14,
      );
      this.shoveHand.setLocalScale(0.1, 0.13, 0.05);
    }
  }
}
