// What a prop is drawn as when it stands in for something its type has no look for (shared/level.ts PropLook):
// a fuel pump on a 'gen' or a 'terminal', a fog machine on a 'gen', a fuel filler on a 'valve', an ignition panel on a 'terminal', sandbags
// on a 'barrier', a swing frame or a basketball hoop on a 'beacon', a laundromat's machines or a signal box's lever frame
// on a 'counter', rooftop air-con plant on a 'gen', bus seats on a 'bench', a heritage tram on a 'bus', an evacuation
// siren on a 'beacon', library stacks on a 'shelf', a wire-topped roadblock on a 'barrier'. Looks only: each keeps inside its type's tile
// footprint and about its gameplay height (PROP_TOP), and goes into the same per-chunk batch as any other prop.
import * as pc from 'playcanvas';
import { basin, spill } from './basin';
import { TILE, STOREY, CEIL_H } from '../../shared/constants';
import { hash2, type Deco, type Prop } from '../../shared/level';
import { type Geo, box, sphere, cylinder, ring, trs, make, merge } from './geo';
import type { GeometryBatch } from './worldkit';
type Batch = Pick<GeometryBatch, 'add'>;
import type { FogSource } from './atmo';
import { liftColor as lift, toneColor as tone } from './blueprints';
import { BAG as bag, PRISM as prism, spanMat } from './blueprints/assembly';

const T = TILE;
const cube = box(),
  cyl = cylinder(14),
  /** A bell: wide at the top (a funnel, a fog nozzle). */
  bell = cylinder(14, 1, 0.42);
const ball = sphere(10, 7),
  cone = cylinder(10, 0, 1);
const capital = cylinder(14, 1.24, 0.96);
export function formKind(g: Geo) {
  if (g === cube) return 'box';
  if (g === cyl) return 'cyl';
  if (g === bag) return 'bag';
  if (g === ball) return 'sphere';
  if (g === cone) return 'cone';
  if (g === bell) return 'bell';
  if (g === capital) return 'capital';
  if (g === prism) return 'prism';
  throw Error('Unregistered prop surface');
}
const DK = 0x2b2540,
  STEEL = 0x8f93a8,
  CREAM = 0xfff1e0,
  BRASS = 0xc9a04a,
  /** A lever frame's lever colours (points black, signals red, distants yellow, locks blue), in the order they repeat. */
  LEVERS = [0xe8413c, 0xe8413c, 0x4f7fe0, 0x2b2540, 0xffd43b, 0xe8413c, 0x2b2540, 0x4f7fe0];
/** A library's cloth bindings. */
const BOOKS = [0xb5524f, 0x3f7cc4, 0x4fa36a, 0xe3b23a, 0x8f61bd, 0xfff1c9];
import type { LookKit } from './look-kit';
export type { LookKit } from './look-kit';
type V3 = readonly [number, number, number];
type Outline = 'box' | 'smooth' | 'none';
/** Unit-height geometry `g` (a cylinder: `r` its radius; a box: `r` its side) laid from `a` to `c`. */
function span(_g: Geo, a: V3, c: V3, r: number): pc.Mat4 {
  return spanMat(a, c, r);
}

/**
 * Draw `p`'s look into `b`. `props`: every prop of the level (a swing joins its neighbours, a hoop faces the other one).
 * False when the look does not belong to this prop's type (the caller then draws the type as usual).
 * `fog`: a fog machine adds the mouth of each of its nozzles (the world gives each its plume: atmo.ts; `rise` is the caller's to set).
 * `open`: whether tile (x, z) on the prop's storey is floor, not wall; a look with a front (dryers, a lever frame) turns
 * it to the side that is, and bus seats put their aisle there. Without it they face south or east.
 * `kit`: lettered plates and flashing lamps (a tram's destination board, a siren's lamp); without it those are left off.
 */
export function drawPropForms(
  b: Batch,
  p: Prop,
  props: readonly Prop[],
  fog?: FogSource[],
  open?: (tx: number, tz: number) => boolean,
  kit?: LookKit,
  ceiling = 0,
  tie?: (color: number, a: V3, b: V3, r: number) => void,
): boolean {
  const cx = (p.x + p.w / 2) * T,
    cz = (p.z + p.d / 2) * T,
    y0 = (p.lv ?? 0) * STOREY,
    col = p.color,
    len = Math.max(p.w, p.d) * T,
    wid = Math.min(p.w, p.d) * T;
  let yaw = p.rot ?? (p.w > p.d ? Math.PI / 2 : 0);
  /** A frame inside the prop's own (one pump of a row, a scaled nozzle); null: the prop's. */
  let sub: pc.Mat4 | null = null;
  const at = (m: pc.Mat4) => {
    const o = trs(cx, y0, cz, 0, yaw, 0);
    return (sub ? o.mul(sub) : o).mul(m);
  };
  /** A box w x h x d centred at (x, y, z). */
  const B = (
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    outline: Outline = 'none',
    th = 0.02,
  ) => b.add(cube, color, at(trs(x, y, z, 0, 0, 0, w, h, d)), outline, th);
  /** A rod (cylinder of radius `r`) from `a` to `c`. */
  const rod = (color: number, a: V3, c: V3, r: number, outline: Outline = 'none', th = 0.015) =>
    b.add(cyl, color, at(span(cyl, a, c, r)), outline, th);
  /** A square bar `w` thick from `a` to `c`. */
  const bar = (color: number, a: V3, c: V3, w: number, outline: Outline = 'none', th = 0.015) =>
    b.add(cube, color, at(span(cube, a, c, w)), outline, th);
  /** A disc of radius `r`, `h` thick, facing along z (a dial, a button) in frame `f`. */
  const disc = (
    f: pc.Mat4,
    color: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    outline: Outline = 'none',
  ) =>
    b.add(cyl, color, at(f.clone().mul(trs(x, y, z, Math.PI / 2, 0, 0, r, h, r))), outline, 0.012);
  const ID = new pc.Mat4();
  /** An ellipsoid of radii (rx, ry, rz) centred at (x, y, z). */
  const E = (
    color: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry = rx,
    rz = rx,
    outline: Outline = 'smooth',
    th = 0.02,
  ) => b.add(ball, color, at(trs(x, y, z, 0, 0, 0, rx, ry, rz)), outline, th);
  /** An upright cylinder of radius `r`, `h` tall, centred at (x, y, z). */
  const C = (
    color: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    outline: Outline = 'smooth',
    th = 0.02,
  ) => b.add(cyl, color, at(trs(x, y, z, 0, 0, 0, r, h, r)), outline, th);
  /** A wheel (a cylinder on an axle along x) of radius `r`, `w` wide, centred at (x, y, z). */
  const wheel = (
    color: number,
    x: number,
    y: number,
    z: number,
    r: number,
    w: number,
    outline: Outline = 'smooth',
  ) => b.add(cyl, color, at(trs(x, y, z, 0, 0, Math.PI / 2, r, w, r)), outline, 0.02);
  /** A lit piece (the world's glow mesh); drawn as an ordinary one where there is no kit. `m` in the prop's frame. */
  const lit = (g: Geo, color: number, m: pc.Mat4) =>
    kit?.glow ? kit.glow(g, color, at(m)) : b.add(g, color, at(m), 'none');
  /** A halo at a point of the prop's frame. */
  const halo = (x: number, y: number, z: number, size: number, color: number, k: number) => {
    const v = at(trs(x, y, z)).getTranslation();
    kit?.halo?.(v.x, v.y, v.z, size, color, k);
  };
  const night = kit?.night ?? 0,
    lv0 = p.lv ?? 0;
  /** Which long side has more open floor along it: +1 south (or east, for a prop long in z), -1 north (west), 0 neither. */
  const openSide = (): number => {
    if (!open) return 0;
    let a = 0,
      c = 0;
    if (p.w >= p.d)
      for (let x = p.x; x < p.x + p.w; x++) {
        if (open(x, p.z + p.d)) a++;
        if (open(x, p.z - 1)) c++;
      }
    else
      for (let z = p.z; z < p.z + p.d; z++) {
        if (open(p.x + p.w, z)) a++;
        if (open(p.x - 1, z)) c++;
      }
    return a > c ? 1 : c > a ? -1 : 0;
  };
  /**
   * Turn the frame so local x runs along the prop's length and local -z is its front, the front toward `rot`
   * (0 = +z) or else the open side. Returns that side (0: open both sides or neither; the front is then south or east).
   */
  const faceOut = (): number => {
    const s = p.rot === undefined ? openSide() : 0;
    if (p.rot !== undefined) yaw = p.rot + Math.PI;
    else if (p.w >= p.d) yaw = s < 0 ? 0 : Math.PI;
    else yaw = s < 0 ? Math.PI / 2 : -Math.PI / 2;
    return s;
  };

  switch (p.look) {
    // A forecourt fuel pump on its island: cabinet, a display each side, nozzle and hose on one flank, a sign on top.
    case 'pump': {
      // On a 'gen' or a 'terminal': the cabinet stands to that type's gameplay height (PROP_TOP: 1.4 / 1.93), the
      // same pump either way, the taller one with a longer lower door.
      if (p.type !== 'gen' && p.type !== 'terminal') return false;
      const c = col ?? 0xe8413c,
        top = p.type === 'terminal' ? 1.93 : 1.4,
        u = top - 1.4; // what sits in the head of the cabinet rides up by this
      // Over more than one tile it is a row of pumps on one island, a pump a tile, the island along the long side
      // and the displays facing the lanes either side of it.
      const n = Math.max(1, Math.round(len / T));
      if (p.w !== p.d) yaw = p.w > p.d ? 0 : Math.PI / 2;
      B(0xa9a6ba, 0, 0.08, 0, len - 0.5, 0.16, 1.0, 'box');
      for (let i = 0; i < n; i++) {
        sub = trs((i - (n - 1) / 2) * (len / n), 0, 0);
        B(c, 0, (top + 0.16) / 2, 0, 0.95, top - 0.16, 0.6, 'box', 0.03);
        B(tone(c, 0.72), 0, 0.25, 0, 0.97, 0.18, 0.62);
        B(CREAM, 0, 1.14 + u, 0, 0.97, 0.4, 0.62);
        for (const s of [-1, 1]) {
          B(DK, 0, 1.14 + u, s * 0.315, 0.66, 0.26, 0.02);
          B(0x6cf0c2, -0.08, 1.2 + u, s * 0.33, 0.4, 0.07, 0.02);
          B(0xffd43b, -0.08, 1.09 + u, s * 0.33, 0.4, 0.07, 0.02);
          B(CREAM, 0, 0.64 + u / 2, s * 0.305, 0.52, 0.3 + u, 0.02);
          B(c, 0, 0.64 + u / 2, s * 0.31, 0.3, 0.1, 0.02);
        }
        // The flank: holster, the nozzle hung in it (handle down, spout up into the boot), a looping hose.
        B(DK, 0.5, 1.0 + u, 0, 0.08, 0.4, 0.24, 'box', 0.015);
        rod(0x54506e, [0.575, 1.12 + u, 0], [0.63, 0.8 + u, 0], 0.045, 'smooth');
        rod(STEEL, [0.575, 1.1 + u, 0], [0.55, 1.26 + u, 0], 0.028);
        rod(DK, [0.63, 0.82 + u, 0], [0.67, 0.34, 0.1], 0.03);
        rod(DK, [0.67, 0.34, 0.1], [0.6, 0.3, 0.26], 0.03);
        rod(DK, [0.6, 0.3, 0.26], [0.47, 0.62, 0.22], 0.03);
        // The sign over it, on two short posts (thin: see-through, like a beacon's pole).
        for (const s of [-1, 1]) rod(DK, [s * 0.36, top, 0], [s * 0.36, top + 0.28, 0], 0.035);
        B(CREAM, 0, top + 0.42, 0, 1.1, 0.34, 0.14, 'box');
        B(c, 0, top + 0.33, 0, 1.12, 0.1, 0.16);
        B(c, -0.3, top + 0.48, 0, 0.2, 0.13, 0.16);
      }
      return true;
    }
    // A "Sweet Dreams Night" fog unit: a squat lilac machine on a skid, a tank across its back, a bell nozzle
    // rising forward out of it, vents and a dial on the front.
    case 'fogmachine': {
      if (p.type !== 'gen') return false;
      // Over more than one tile the same machine grown to the footprint (its long side across the front): a longer
      // body, more tanks behind, a row of nozzles. Its height stays the gen's (PROP_TOP).
      const deep = p.rot === undefined && p.d > p.w;
      if (p.rot === undefined) yaw = deep ? Math.PI / 2 : 0;
      const c = col ?? 0xcdb8f5,
        trim = tone(c, 0.78),
        X = (deep ? p.d : p.w) * T - 0.5,
        Z = (deep ? p.w : p.d) * T - 0.9,
        zf = -Z / 2, // the front face
        dz = -(Z - 1.1) / 2;
      B(0x3a3554, 0, 0.07, 0, X + 0.06, 0.14, Z + 0.06, 'box');
      B(c, 0, 0.47, 0, X, 0.66, Z, 'box', 0.03); // 0.14 .. 0.80
      B(trim, 0, 0.77, 0, X + 0.02, 0.07, Z + 0.02);
      for (let i = 0; i < 3; i++)
        B(DK, -X / 2 + 0.39, 0.34 + i * 0.1, zf - 0.005, 0.5, 0.045, 0.02);
      const dx = X / 2 - 0.33;
      disc(ID, DK, dx, 0.46, zf - 0.01, 0.16, 0.03);
      disc(ID, CREAM, dx, 0.46, zf - 0.025, 0.125, 0.02);
      b.add(
        cube,
        0xff4d5e,
        at(trs(dx + 0.03, 0.49, zf - 0.04, 0, 0, -0.7, 0.025, 0.11, 0.012)),
        'none',
      );
      // Tanks across the back on saddles, banded.
      for (let i = 0; i < 8; i++) {
        const z = Z / 2 - 0.27 - i * 0.62;
        if (i > 0 && z - 0.27 < dz + 0.15) break;
        for (const s of [-1, 1]) B(trim, s * (X / 2 - 0.35), 0.86, z, 0.12, 0.14, 0.5);
        b.add(
          cyl,
          lift(c, 0.5),
          at(trs(0, 1.06, z, 0, 0, Math.PI / 2, 0.27, X - 0.2, 0.27)),
          'smooth',
          0.025,
        );
        for (const s of [-1, 1])
          b.add(
            cyl,
            trim,
            at(trs(s * (X / 2 - 0.33), 1.06, z, 0, 0, Math.PI / 2, 0.285, 0.08, 0.285)),
            'none',
          );
      }
      // The nozzles: a neck from the body, then the bell, dark inside with a lilac glow. A little bigger on a big unit.
      const nn = Math.max(1, Math.round(X / 1.6)),
        k = Math.min(1.3, wid / T);
      for (let i = 0; i < nn; i++) {
        sub = trs((i - (nn - 1) / 2) * (X / nn), 0.8, dz, 0, 0, 0, k).mul(trs(0, -0.8, 0));
        rod(0x54506e, [0, 0.78, 0.02], [0, 0.97, -0.14], 0.13, 'smooth', 0.02);
        b.add(
          bell,
          lift(c, 0.62),
          at(span(bell, [0, 0.95, -0.12], [0, 1.27, -0.43], 0.33)),
          'smooth',
          0.025,
        );
        rod(0x3a2f55, [0, 1.25, -0.41], [0, 1.275, -0.435], 0.285);
        rod(0xb197fc, [0, 1.265, -0.425], [0, 1.28, -0.44], 0.2);
        if (fog) {
          // The mouth, and the way the bell points (forward and up).
          const m = at(trs(0, 1.3, -0.46)).getTranslation(),
            v = at(trs(0, 1.62, -0.77))
              .getTranslation()
              .sub(m)
              .normalize();
          fog.push({ x: m.x, y: m.y, z: m.z, dx: v.x, dy: v.y, dz: v.z, rise: 0 });
        }
      }
      return true;
    }
    // A locomotive's fuel filler on a short standpipe: an open funnel neck, its cap on a chain, a crank, a hose.
    case 'filler': {
      if (p.type !== 'valve') return false;
      const red = col ?? 0xe8413c;
      B(0x54506e, 0, 0.05, 0, 0.8, 0.1, 0.8, 'box');
      b.add(cyl, STEEL, at(trs(0, 0.525, 0, 0, 0, 0, 0.12, 0.85, 0.12)), 'smooth', 0.02);
      b.add(cyl, 0x6f7388, at(trs(0, 0.93, 0, 0, 0, 0, 0.16, 0.1, 0.16)), 'none');
      rod(STEEL, [0, 0.9, 0], [0, 1.17, -0.2], 0.13, 'smooth', 0.02);
      b.add(bell, red, at(span(bell, [0, 1.13, -0.17], [0, 1.41, -0.38], 0.3)), 'smooth', 0.025);
      rod(DK, [0, 1.39, -0.365], [0, 1.415, -0.385], 0.255);
      // Cap on its chain (left), "DIESEL" plate on the post.
      rod(DK, [-0.12, 1.02, -0.04], [-0.3, 0.7, 0], 0.012);
      b.add(cyl, 0xffd43b, at(trs(-0.31, 0.66, 0, 0, 0, 0.5, 0.11, 0.06, 0.11)), 'smooth', 0.015);
      B(0xffd43b, 0, 0.5, -0.135, 0.3, 0.24, 0.03, 'box', 0.015);
      B(DK, 0, 0.5, -0.155, 0.2, 0.05, 0.012);
      // Crank (right): hub, arm, a red grip.
      b.add(
        cyl,
        0x54506e,
        at(trs(0.17, 0.62, 0, 0, 0, Math.PI / 2, 0.1, 0.14, 0.1)),
        'smooth',
        0.015,
      );
      bar(DK, [0.27, 0.62, 0], [0.27, 0.92, 0.14], 0.05);
      b.add(
        cyl,
        red,
        at(trs(0.4, 0.92, 0.14, 0, 0, Math.PI / 2, 0.045, 0.26, 0.045)),
        'smooth',
        0.015,
      );
      // Hose off the back of the post, down and away along the ground to a brass coupling.
      rod(DK, [0, 0.42, 0.08], [0, 0.1, 0.5], 0.045, 'smooth');
      rod(DK, [0, 0.1, 0.5], [0.16, 0.06, 0.86], 0.045, 'smooth');
      rod(0xc9a04a, [0.16, 0.06, 0.84], [0.19, 0.06, 0.92], 0.06);
      return true;
    }
    // A vehicle's ignition panel on a post: a key in its switch (with a red fob), a green start button, a gauge.
    case 'ignition': {
      if (p.type !== 'terminal') return false;
      const c = col ?? 0x6f7f9a,
        // The panel leans its top toward the reader, as the terminal's screen does (players are short).
        F = trs(0, 1.42, -0.02, -0.3, 0, 0),
        on = (m: pc.Mat4) => at(F.clone().mul(m));
      B(0x3a3554, 0, 0.06, 0, 0.8, 0.12, 0.66, 'box');
      B(c, 0, 0.62, 0.05, 0.34, 1.0, 0.3, 'box', 0.025);
      b.add(cyl, DK, at(trs(0.1, 0.55, 0.23, 0, 0, 0, 0.035, 0.9, 0.035)), 'none');
      b.add(cube, c, on(trs(0, 0, 0, 0, 0, 0, 1.05, 0.72, 0.26)), 'box', 0.03);
      b.add(cube, tone(c, 0.7), on(trs(0, 0.38, -0.05, 0, 0, 0, 1.11, 0.06, 0.4)), 'box', 0.02);
      b.add(cube, DK, on(trs(0, 0.04, -0.135, 0, 0, 0, 0.93, 0.5, 0.02)), 'none');
      b.add(cube, 0xffd43b, on(trs(0, -0.29, -0.135, 0, 0, 0, 0.97, 0.1, 0.02)), 'none');
      for (let i = -3; i <= 3; i++)
        b.add(cube, DK, on(trs(i * 0.14, -0.29, -0.14, 0, 0, 0.6, 0.05, 0.13, 0.02)), 'none');
      // Key switch, the key in it turned a little, its fob hanging.
      disc(F, 0xc9c6d6, -0.3, 0.07, -0.16, 0.13, 0.05, 'smooth');
      disc(F, 0x54506e, -0.3, 0.07, -0.19, 0.07, 0.03);
      b.add(cube, 0xffd43b, on(trs(-0.3, 0.07, -0.26, 0, 0, 0.5, 0.035, 0.14, 0.11)), 'box', 0.012);
      b.add(cube, DK, on(trs(-0.275, -0.01, -0.3, 0, 0, 0, 0.012, 0.08, 0.012)), 'none');
      b.add(
        cube,
        0xff6b6b,
        on(trs(-0.27, -0.1, -0.3, 0, 0, 0.12, 0.08, 0.14, 0.025)),
        'box',
        0.012,
      );
      // Start button in its guard ring.
      disc(F, 0xc9c6d6, 0.02, 0.07, -0.155, 0.125, 0.04, 'smooth');
      disc(F, 0x51cf66, 0.02, 0.07, -0.19, 0.095, 0.08, 'smooth');
      // Gauge: bezel, face, a needle.
      disc(F, 0xc9c6d6, 0.32, 0.08, -0.155, 0.15, 0.04, 'smooth');
      disc(F, 0xfff6e0, 0.32, 0.08, -0.18, 0.125, 0.02);
      b.add(cube, 0xff4d5e, on(trs(0.35, 0.1, -0.195, 0, 0, -0.8, 0.022, 0.12, 0.012)), 'none');
      for (const x of [-0.3, 0.02, 0.32])
        b.add(cube, CREAM, on(trs(x, -0.16, -0.15, 0, 0, 0, 0.2, 0.05, 0.012)), 'none');
      return true;
    }
    // A sandbag wall over the barrier's footprint, to the barrier's height: four courses in running bond.
    case 'sandbags': {
      if (p.type !== 'barrier') return false;
      if (p.w !== p.d) {
        const autoYaw = p.w > p.d ? Math.PI / 2 : 0;
        if (Math.abs(Math.sin(yaw - autoYaw)) > 0.5) yaw = autoYaw;
      }
      const c = col ?? 0xc9b38a,
        run = len - 0.1,
        n = Math.max(1, Math.round(run / 0.7)),
        L = run / n,
        // (Side by side across a barrier more than a tile thick.)
        files = Math.max(1, Math.round((wid * 0.4) / 0.8)),
        fw = (wid * 0.42) / files;
      for (let row = 0; row < 4; row++) {
        const odd = row % 2 === 1,
          rx = fw / 2 - row * 0.012;
        for (let f = 0; f < files; f++)
          for (let j = 0; j < (odd ? n + 1 : n); j++) {
            // Odd courses are shifted half a bag, with a half bag at each end, so the wall ends square.
            const half = odd && (j === 0 || j === n),
              z = odd
                ? j === 0
                  ? -run / 2 + L / 4
                  : j === n
                    ? run / 2 - L / 4
                    : -run / 2 + j * L
                : -run / 2 + (j + 0.5) * L,
              h = hash2(p.x * 13 + j * 7 + row * 3 + f, p.z * 11 + row * 5 + j);
            b.add(
              bag,
              tone(c, 0.9 + h * 0.16),
              at(
                trs(
                  (f - (files - 1) / 2) * fw + (h - 0.5) * 0.03,
                  0.14 + row * 0.215,
                  z,
                  0,
                  (h - 0.5) * 0.14,
                  0,
                  rx,
                  0.14,
                  (half ? L / 4 : L / 2) * 1.05,
                ),
              ),
              'smooth',
              0.02,
            );
          }
      }
      return true;
    }
    // A playground swing: one bay per prop (two A-frames, the top rail, a seat on two chains, all inside the tile),
    // and the rail carried on across the gap to the next swing prop in line, so a row of them is one swing set.
    case 'swing': {
      if (p.type !== 'beacon') return false;
      const lv = p.lv ?? 0,
        mine = (q: Prop) =>
          q !== p && q.look === 'swing' && q.type === 'beacon' && (q.lv ?? 0) === lv;
      // Neighbours in line, at most two tiles of gap away; the rail lies along them (local x).
      const next = (dx: number, dz: number): number => {
        for (let k = 1; k <= 3; k++)
          if (props.some((q) => mine(q) && q.x === p.x + dx * k && q.z === p.z + dz * k)) return k;
        return 0;
      };
      const ex = next(1, 0),
        ez = next(0, 1),
        alongZ = !ex && !next(-1, 0) && (ez > 0 || next(0, -1) > 0);
      if (ex || next(-1, 0)) yaw = 0;
      else if (alongZ) yaw = Math.PI / 2; // local +x is then -z
      const c = col ?? 0x4fa3e0,
        H = 2.3;
      for (const s of [-1, 1]) {
        const x = s * 0.85;
        for (const k of [-1, 1]) {
          rod(c, [x, H, 0], [x, 0.04, k * 0.8], 0.05, 'smooth');
          b.add(cyl, 0x54506e, at(trs(x, 0.04, k * 0.8, 0, 0, 0, 0.1, 0.08, 0.1)), 'none');
        }
        rod(c, [x, 1.05, -0.435], [x, 1.05, 0.435], 0.035);
      }
      rod(c, [-0.97, H, 0], [0.97, H, 0], 0.06, 'smooth');
      // The seat, left a little off plumb (each one differently).
      const a = (hash2(p.x * 5 + 3, p.z * 7 + 1) - 0.5) * 0.5,
        Lc = 1.68,
        sy = H - Math.cos(a) * Lc,
        sz = Math.sin(a) * Lc;
      for (const s of [-1, 1]) rod(DK, [s * 0.24, H, 0], [s * 0.24, sy, sz], 0.016);
      b.add(cube, 0xffd43b, at(trs(0, sy, sz, -a, 0, 0, 0.6, 0.05, 0.22)), 'box', 0.018);
      // The rail on to the next bay (drawn once, from the lower-numbered tile).
      const gap = ex ? ex : alongZ ? ez : 0;
      if (gap) {
        const s = ex ? 1 : -1;
        rod(c, [s * 0.97, H, 0], [s * (gap * T - 0.97), H, 0], 0.06, 'smooth');
      }
      return true;
    }
    // A basketball hoop: a weighted base, a pole, a backboard with its target square, an orange rim and a net.
    // It faces `rot` (0 = +z); without one, the nearest other hoop (the far end of its court), else +z.
    case 'hoop': {
      if (p.type !== 'beacon') return false;
      if (p.rot === undefined) {
        let best = 16 * 16 + 1,
          to: Prop | null = null;
        for (const q of props) {
          if (q === p || q.look !== 'hoop' || (q.lv ?? 0) !== (p.lv ?? 0)) continue;
          const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
          if (d < best) [best, to] = [d, q];
        }
        yaw = to ? Math.atan2(to.x - p.x, to.z - p.z) : 0;
      }
      const c = col ?? 0x6f7f9a,
        RIM = 0xff7a3a,
        ry = 2.62,
        rz = 0.3,
        rr = 0.26;
      B(tone(c, 0.72), 0, 0.15, -0.3, 0.9, 0.3, 1.0, 'box');
      b.add(cyl, c, at(trs(0, 1.6, -0.55, 0, 0, 0, 0.08, 2.9, 0.08)), 'smooth', 0.018);
      rod(c, [0, 3.0, -0.55], [0, 3.0, -0.1], 0.055, 'smooth');
      rod(c, [0, 2.45, -0.55], [0, 2.85, -0.1], 0.035);
      B(0xfff5f5, 0, 3.0, -0.07, 1.3, 0.9, 0.06, 'box', 0.025);
      // Target square and the edge band, a hair proud of the board's face.
      for (const [x, y, w, h] of [
        [0, 3.06, 0.5, 0.04],
        [0, 2.72, 0.5, 0.04],
        [-0.23, 2.89, 0.04, 0.38],
        [0.23, 2.89, 0.04, 0.38],
      ])
        B(0xff4d5e, x, y, -0.035, w, h, 0.02);
      B(DK, 0, ry, 0, 0.14, 0.1, 0.1);
      const N = 12;
      for (let i = 0; i < N; i++) {
        const a0 = (i / N) * Math.PI * 2,
          a1 = ((i + 1) / N) * Math.PI * 2;
        bar(
          RIM,
          [Math.sin(a0) * rr, ry, rz + Math.cos(a0) * rr],
          [Math.sin(a1) * rr, ry, rz + Math.cos(a1) * rr],
          0.04,
        );
        if (i % 2 === 0)
          rod(
            0xfff5f5,
            [Math.sin(a0) * rr, ry - 0.02, rz + Math.cos(a0) * rr],
            [Math.sin(a0 + 0.5) * 0.15, ry - 0.42, rz + Math.cos(a0 + 0.5) * 0.15],
            0.012,
          );
      }
      b.add(cyl, 0xfff5f5, at(trs(0, ry - 0.42, rz, 0, 0, 0, 0.155, 0.02, 0.155)), 'none');
      return true;
    }
    // A laundromat's machines in one long white bank: front-loading washers (a big porthole under a control strip)
    // and stacked tumble dryers (two smaller portholes, a strip over each), to the counter's height. The portholes
    // face the open side; a row with floor both sides is an island, with a front each way.
    case 'dryers': {
      if (p.type !== 'counter' && p.type !== 'shelf') return false;
      const both = faceOut() === 0 && p.rot === undefined && !!open,
        c = col ?? 0xe8e6f2,
        panel = tone(c, 0.8),
        GLASS = 0x2f3b5c,
        X = len - 0.1,
        Z = Math.min(wid * 0.8, 1.6),
        n = Math.max(1, Math.round(X / 1.0)),
        mw = X / n,
        LAUNDRY = [0xff8fc8, 0x5ff2e0, 0xffd43b, 0xb197fc, 0xfff1e0];
      // (On a 'shelf' a second bank stands on the first, to the shelf's height.)
      const tiers = p.type === 'shelf' ? 2 : 1;
      for (let t = 0; t < tiers; t++) {
        sub = trs(0, t * 1.11, 0);
        B(0x3a3554, 0, 0.05, 0, X - 0.06, 0.1, Z - 0.04);
        B(c, 0, 0.62, 0, X, 1.04, Z, 'box', 0.03); // 0.10 .. 1.14
        for (let i = 1; i < n; i++) B(0x3a3554, -X / 2 + i * mw, 0.62, 0, 0.02, 1.045, Z + 0.012);
      }
      /** A porthole of radius `r` on face `s`: a steel ring, dark glass (warm when the drum is lit), washing, a glint. */
      const port = (s: number, x: number, y: number, r: number, k: number) => {
        const f = s * (Z / 2);
        disc(ID, STEEL, x, y, f + s * 0.02, r, 0.05, 'smooth');
        disc(ID, k < 0.22 ? 0xffb066 : GLASS, x, y, f + s * 0.04, r * 0.76, 0.02);
        if (k < 0.7)
          disc(
            ID,
            LAUNDRY[Math.floor(k * 37) % LAUNDRY.length],
            x + (k - 0.35) * r * 0.5,
            y - r * 0.26,
            f + s * 0.048,
            r * 0.42,
            0.012,
          );
        b.add(
          cube,
          0xdff3ff,
          at(trs(x - r * 0.32, y + r * 0.34, f + s * 0.056, 0, 0, 0.7, r * 0.5, r * 0.12, 0.01)),
          'none',
        );
        B(STEEL, x + s * -r * 1.08, y, f + s * 0.03, 0.05, r * 0.6, 0.05);
      };
      /** A control strip `h` tall centred at (x, y) on face `s`: a dial, a display, two buttons. */
      const strip = (s: number, x: number, y: number, h: number, k: number) => {
        const f = s * (Z / 2);
        B(panel, x, y, f + s * 0.008, mw - 0.1, h, 0.02);
        disc(ID, DK, x - mw * 0.3, y, f + s * 0.025, h * 0.36, 0.03);
        disc(ID, CREAM, x - mw * 0.3, y, f + s * 0.035, h * 0.2, 0.02);
        B(DK, x + mw * 0.02, y, f + s * 0.02, mw * 0.26, h * 0.56, 0.012);
        B(k < 0.5 ? 0x6cf0c2 : 0xffd43b, x + mw * 0.02, y, f + s * 0.027, mw * 0.2, h * 0.3, 0.012);
        B(0xff8fc8, x + mw * 0.26, y, f + s * 0.022, 0.07, h * 0.4, 0.016);
        B(0x5ff2e0, x + mw * 0.36, y, f + s * 0.022, 0.07, h * 0.4, 0.016);
      };
      // (Washers at one end, the taller-looking stack of dryers at the other: about half and half.)
      const nw = Math.ceil(n / 2);
      for (let t = 0; t < tiers; t++)
        for (const s of both ? [-1, 1] : [-1])
          for (let i = 0; i < n; i++) {
            sub = trs(0, t * 1.11, 0);
            const x = -X / 2 + (i + 0.5) * mw,
              k = hash2(p.x * 7 + i * 3 + s + t * 5, p.z * 5 + i),
              k2 = hash2(p.x * 3 + i * 11 + s, p.z * 13 + i * 2 + t * 3);
            if (i < nw !== (t === 1)) {
              strip(s, x, 1.02, 0.16, k);
              port(s, x, 0.52, Math.min(0.31, mw * 0.33), k2);
            } else {
              strip(s, x, 1.08, 0.09, k);
              port(s, x, 0.83, Math.min(0.2, mw * 0.24), k2);
              B(0x3a3554, x, 0.6, s * (Z / 2) + s * 0.004, mw - 0.02, 0.02, 0.02);
              strip(s, x, 0.555, 0.07, k2);
              port(s, x, 0.31, Math.min(0.2, mw * 0.24), k);
            }
          }
      sub = null;
      return true;
    }
    // A signal box's lever frame: a long cast-iron frame, a slotted plate along its top, a row of tall painted
    // levers through the slots (most standing back in the frame, a few pulled over toward the signalman), the block
    // shelf behind them and a brass maker's plate on the front. The frame stands to the counter's height; the
    // levers rise above it (thin, so see-through: as a beacon's pole).
    case 'leverframe': {
      if (p.type !== 'counter' && p.type !== 'shelf') return false;
      faceOut();
      const c = col ?? 0x8a8a99,
        iron = tone(c, 0.62),
        X = len - 0.3,
        Z = Math.min(wid * 0.8, 1.6),
        zf = -(Z - 0.2) / 2, // the frame's front face
        zs = Z / 2 - 0.2; // the shelf's centre line
      B(0x3a3554, 0, 0.05, 0, X, 0.1, Z, 'box');
      B(iron, 0, 0.4, 0, X - 0.1, 0.6, Z - 0.2, 'box', 0.03); // 0.10 .. 0.70
      B(c, 0, 0.74, -0.06, X, 0.08, Z - 0.3, 'box', 0.02); // the quadrant plate, 0.70 .. 0.78
      B(tone(c, 0.82), 0, 0.96, zs, X, 0.36, 0.34, 'box', 0.025); // the block shelf, 0.78 .. 1.14
      // (On a 'shelf', the box's track diagram stands on the block shelf, to the shelf's height.)
      if (p.type === 'shelf') {
        B(iron, 0, 1.69, zs + 0.04, X, 1.12, 0.2, 'box', 0.025); // 1.13 .. 2.25
        B(DK, 0, 1.69, zs - 0.065, X - 0.3, 0.86, 0.012);
        B(CREAM, 0, 1.74, zs - 0.073, X - 0.7, 0.04, 0.01);
        B(CREAM, 0, 1.56, zs - 0.073, X * 0.5, 0.04, 0.01);
      }
      // Standards (the castings the frame stands on), and a sunk panel in each bay between them.
      const bays = Math.max(1, Math.round(X / 1.9)),
        bw = (X - 0.1) / bays;
      for (let i = 0; i <= bays; i++)
        B(c, -(X - 0.1) / 2 + i * bw, 0.4, zf - 0.02, 0.16, 0.62, 0.06, 'box', 0.015);
      for (let i = 0; i < bays; i++)
        B(DK, -(X - 0.1) / 2 + (i + 0.5) * bw, 0.4, zf - 0.004, bw - 0.36, 0.36, 0.012);
      // The maker's plate, mid-frame: brass, a dark border line and two lines of lettering.
      const px = bays % 2 ? 0 : bw / 2,
        pw = Math.min(1.3, bw - 0.5);
      B(BRASS, px, 0.4, zf - 0.02, pw, 0.3, 0.03, 'box', 0.012);
      B(tone(BRASS, 0.55), px, 0.45, zf - 0.038, pw * 0.7, 0.05, 0.01);
      B(tone(BRASS, 0.55), px, 0.34, zf - 0.038, pw * 0.45, 0.035, 0.01);
      // Instruments along the shelf's face: a brass description plate over every few levers, a dial between.
      const ni = Math.max(1, Math.round(X / 1.5));
      for (let i = 0; i < ni; i++) {
        const x = -X / 2 + (i + 0.5) * (X / ni),
          f = zs - 0.17;
        if (i % 2) {
          disc(ID, BRASS, x, 0.97, f - 0.02, 0.13, 0.04, 'smooth');
          disc(ID, CREAM, x, 0.97, f - 0.035, 0.1, 0.02);
          b.add(
            cube,
            0xff4d5e,
            at(trs(x + 0.02, 0.99, f - 0.05, 0, 0, i % 4 === 1 ? -0.7 : 0.6, 0.02, 0.1, 0.01)),
            'none',
          );
        } else B(BRASS, x, 0.97, f - 0.012, 0.5, 0.16, 0.02, 'box', 0.01);
      }
      // The levers, each in its slot.
      const n = Math.max(1, Math.floor((X - 0.5) / 0.44)),
        gap = (X - 0.5) / n;
      for (let i = 0; i < n; i++) {
        const x = -(X - 0.5) / 2 + (i + 0.5) * gap,
          k = hash2(p.x * 11 + i * 5, p.z * 3 + i * 7),
          pulled = k < 0.24,
          lc = LEVERS[i % LEVERS.length],
          // (From its pivot inside the frame, up through the slot.)
          a: V3 = [x, 0.66, -0.1],
          t: V3 = pulled ? [x, 1.46, -0.52] : [x, 1.56, 0.1],
          m = (u: number): V3 => [x, a[1] + (t[1] - a[1]) * u, a[2] + (t[2] - a[2]) * u];
        B(DK, x, 0.783, -0.16, 0.07, 0.012, 0.6);
        bar(lc, a, m(0.74), 0.06, 'box', 0.012);
        rod(0xc9c6d6, m(0.74), t, 0.028, 'smooth', 0.01);
        // The catch handle beside the grip, and the lever's number plate.
        const g = m(0.93);
        rod(0x54506e, m(0.7), [g[0], g[1], g[2] - 0.07], 0.014);
        const q = m(0.4);
        b.add(
          cube,
          BRASS,
          at(trs(q[0], q[1], q[2] - 0.04, pulled ? -0.48 : 0.22, 0, 0, 0.1, 0.1, 0.014)),
          'none',
        );
      }
      return true;
    }
    // Rooftop air-conditioning plant: a grey-blue housing on a skid, a big fan in a round shroud on top under its
    // guard, louvred vents down both long sides, a control box on one end and a duct off the other, down into the roof.
    case 'hvac': {
      if (p.type !== 'gen') return false;
      // Local x along the longer side (as built for a 2 x 2 footprint; a single tile takes a small one, no duct).
      if (p.rot === undefined) yaw = p.d > p.w ? Math.PI / 2 : 0;
      const c = col ?? 0x8fa3b8,
        trim = tone(c, 0.74),
        duct = len >= 3,
        X = duct ? len - 1.3 : len - 0.5,
        ox = duct ? -0.4 : 0, // the housing sits toward -x, the duct takes the +x end
        Z = wid - 0.6,
        top = 1.22;
      for (const s of [-1, 1])
        B(0x3a3554, ox, 0.06, s * (Z / 2 - 0.25), X + 0.1, 0.12, 0.22, 'box');
      B(c, ox, (top + 0.12) / 2, 0, X, top - 0.12, Z, 'box', 0.03);
      B(trim, ox, top - 0.03, 0, X + 0.03, 0.06, Z + 0.03);
      B(trim, ox, 0.2, 0, X + 0.02, 0.1, Z + 0.02);
      // Fans: shroud, a dark well, blades round a hub, the guard's bars across. Up to the gen's height (PROP_TOP).
      const nf = Math.max(1, Math.round(X / Z)),
        R = Math.min(Z, X / nf) / 2 - 0.18;
      for (let i = 0; i < nf; i++) {
        const x = ox + (i - (nf - 1) / 2) * (X / nf);
        b.add(cyl, trim, at(trs(x, top + 0.07, 0, 0, 0, 0, R, 0.14, R)), 'smooth', 0.025);
        b.add(cyl, DK, at(trs(x, top + 0.05, 0, 0, 0, 0, R - 0.09, 0.1, R - 0.09)), 'none');
        const a0 = hash2(p.x * 3 + i, p.z * 7) * 1.2;
        for (let j = 0; j < 5; j++) {
          // (Set out from the hub along its own length, with a little twist about it.)
          const a = a0 + (j / 5) * Math.PI * 2;
          b.add(
            cube,
            0x6f7388,
            at(
              trs(x, top + 0.135, 0, 0, a, 0).mul(
                trs(0, 0, (R - 0.12) * 0.56, 0, 0, 0.14, R * 0.34, 0.02, R * 0.8),
              ),
            ),
            'none',
          );
        }
        b.add(cyl, STEEL, at(trs(x, top + 0.14, 0, 0, 0, 0, R * 0.2, 0.05, R * 0.2)), 'none');
        for (let j = 0; j < 4; j++)
          b.add(
            cube,
            0xc9c6d6,
            at(trs(x, top + 0.168, 0, 0, (j * Math.PI) / 4, 0, 0.035, 0.024, R * 2 - 0.1)),
            'none',
          );
        // Louvres under each fan, both sides: a dark opening, pale slats.
        const lw = X / nf - 0.5;
        for (const s of [-1, 1]) {
          B(DK, x, 0.7, s * (Z / 2 + 0.004), lw, 0.62, 0.02);
          for (let j = 0; j < 4; j++)
            b.add(
              cube,
              lift(c, 0.3),
              at(trs(x, 0.47 + j * 0.155, s * (Z / 2 + 0.02), s * 0.5, 0, 0, lw, 0.09, 0.02)),
              'none',
            );
        }
      }
      // The -x end: a control box with its warning plate and a conduit down to the skid.
      const ex = ox - X / 2;
      B(lift(c, 0.35), ex - 0.06, 0.82, -Z * 0.2, 0.12, 0.5, 0.44, 'box', 0.015);
      B(0xffd43b, ex - 0.125, 0.9, -Z * 0.2, 0.012, 0.16, 0.26);
      B(DK, ex - 0.13, 0.9, -Z * 0.2, 0.012, 0.05, 0.16);
      rod(0x54506e, [ex - 0.06, 0.57, -Z * 0.2], [ex - 0.06, 0.12, -Z * 0.2], 0.03);
      rod(0x54506e, [ex - 0.03, 1.0, Z * 0.22], [ex - 0.03, 0.2, Z * 0.22], 0.045, 'smooth');
      if (duct) {
        // The +x end: a square duct out of the housing, an elbow, down through a flashing collar.
        const dx = ox + X / 2,
          dw = Math.min(0.8, Z * 0.3),
          pale = lift(c, 0.42);
        B(pale, dx + 0.3, 0.8, 0, 0.6, dw * 0.8, dw, 'box', 0.02);
        B(pale, dx + 0.52, 0.52, 0, 0.56, 1.04 - 0.12, dw, 'box', 0.02);
        B(trim, dx + 0.02, 0.8, 0, 0.05, dw * 0.8 + 0.1, dw + 0.1);
        B(trim, dx + 0.52, 0.42, 0, 0.6, 0.05, dw + 0.05);
        B(0x3a3554, dx + 0.52, 0.05, 0, 0.74, 0.1, dw + 0.2, 'box');
      }
      return true;
    }
    // Bus seats: rows of paired seats facing along the prop's length (toward `rot`; else +x, or +z for a prop long
    // in z), cushions in the prop's colour, on low legs, a grab handle on each seat back's aisle corner (the side
    // with open floor; both corners with none or both).
    case 'busseats': {
      if (p.type !== 'bench') return false;
      const s0 = p.rot === undefined ? openSide() : 0;
      yaw = p.rot !== undefined ? p.rot - Math.PI / 2 : p.w >= p.d ? 0 : -Math.PI / 2;
      // (Local +z is south for a row along x, west for one along z.)
      const aisle = p.w >= p.d ? s0 : -s0,
        c = col ?? 0x4fa3a0,
        shell = 0x54506e,
        run = len - 0.3,
        n = Math.max(1, Math.round(run / 1.3)),
        pitch = run / n,
        sw = (wid - 0.4) / 2; // one seat's width
      for (let i = 0; i < n; i++) {
        sub = trs(-run / 2 + (i + 0.5) * pitch - 0.05, 0, 0);
        for (const s of [-1, 1]) {
          B(DK, 0.02, 0.15, s * sw * 0.72, 0.07, 0.3, 0.07);
          B(DK, 0.02, 0.02, s * sw * 0.72, 0.4, 0.04, 0.12);
        }
        B(shell, 0.02, 0.3, 0, 0.44, 0.07, sw * 2 - 0.1, 'box', 0.015);
        for (const s of [-1, 1]) {
          const z = s * (sw / 2 + 0.02);
          B(c, 0.06, 0.41, z, 0.52, 0.15, sw - 0.06, 'box', 0.02);
          b.add(
            cube,
            shell,
            at(trs(-0.25, 0.74, z, 0, 0, 0.13, 0.1, 0.72, sw - 0.04)),
            'box',
            0.02,
          );
          b.add(cube, c, at(trs(-0.19, 0.74, z, 0, 0, 0.13, 0.06, 0.56, sw - 0.14)), 'none');
          b.add(
            cube,
            lift(c, 0.3),
            at(trs(-0.2, 0.97, z, 0, 0, 0.13, 0.065, 0.14, sw - 0.3)),
            'none',
          );
        }
        // Grab handles: a yellow hoop over the seat back's corner.
        for (const s of aisle ? [aisle] : [-1, 1]) {
          const z0 = s * (sw + 0.02),
            z1 = s * (sw - 0.3);
          rod(0xffd43b, [-0.3, 1.02, z0], [-0.31, 1.2, z0], 0.022);
          rod(0xffd43b, [-0.31, 1.2, z0], [-0.31, 1.2, z1], 0.022);
          rod(0xffd43b, [-0.31, 1.2, z1], [-0.3, 1.04, z1], 0.022);
        }
      }
      sub = null;
      return true;
    }
    // A heritage tram: a cherry lower body and a cream upper one either side of a gold waist rail, a dark window band
    // with cream mullions, rounded ends, a clerestory roof, bogies in place of road wheels, a brass bell and a
    // destination board on the front (local -z, as the bus's windscreen), and one trolley pole raked back off the roof.
    // Width and length are the bus's own numbers: setpieces.ts `tramPiece` hangs its headlamps and cabin glow off them.
    case 'tram': {
      if (p.type !== 'bus') return false;
      const c = col ?? 0xc8324b,
        TCREAM = 0xfff1c9,
        ROOF = 0x8a2a3c,
        GLASS = 0x3b3a66,
        w = Math.min(wid - 0.2, 2.5),
        l = len - 0.3,
        cap = Math.min(0.5, l * 0.08), // how far each rounded end reaches
        lb = l - 2 * cap, // the straight body between them
        ze = l / 2 - cap;
      /** A slice of the rounded ends from `ya` to `yb`, standing `out` proud of the body. */
      const ends = (
        color: number,
        ya: number,
        yb: number,
        out = 0,
        outline: Outline = 'smooth',
      ) => {
        for (const s of [-1, 1])
          b.add(
            cyl,
            color,
            at(trs(0, (ya + yb) / 2, s * ze, 0, 0, 0, w / 2 + out, yb - ya, cap + out)),
            outline,
            0.03,
          );
      };
      // Bogies and their axles, a dark fender across each end.
      for (const s of [-1, 1]) {
        const bl = Math.min(3.2, l * 0.2);
        B(DK, 0, 0.3, s * l * 0.32, w * 0.82, 0.36, bl, 'box', 0.02);
        for (const k of [-1, 1])
          b.add(
            cyl,
            0x54506e,
            at(trs(0, 0.3, s * l * 0.32 + k * bl * 0.3, 0, 0, Math.PI / 2, 0.3, w * 0.94, 0.3)),
            'smooth',
            0.02,
          );
        B(DK, 0, 0.425, s * (l / 2 - 0.13), w * 0.9, 0.25, 0.3, 'box', 0.02);
      }
      // The two halves of the body (0.3 .. 1.45 .. 2.55) and the rail between them.
      B(c, 0, 0.875, 0, w, 1.15, lb, 'box');
      ends(c, 0.3, 1.45);
      B(TCREAM, 0, 2.0, 0, w, 1.1, lb, 'box');
      ends(TCREAM, 1.45, 2.55);
      B(0xffd43b, 0, 1.45, 0, w + 0.05, 0.08, lb);
      ends(0xffd43b, 1.41, 1.49, 0.025, 'none');
      B(tone(c, 0.72), 0, 0.37, 0, w + 0.03, 0.12, lb);
      // Windows: a band down each side and round the ends, a hair proud, mullions about every 2 m. (The set piece's lit
      // cabin is a box 1.65 .. 2.35 m, 4 cm proud: the band keeps inside it, the mullions stand through it.)
      B(GLASS, 0, 2.0, 0, w + 0.04, 0.68, Math.min(lb, l * 0.88));
      ends(GLASS, 1.66, 2.34, 0.02, 'none');
      const nm = Math.max(1, Math.round((l * 0.88) / 2));
      for (let i = 0; i <= nm; i++)
        B(TCREAM, 0, 2.0, -l * 0.44 + (i * l * 0.88) / nm, w + 0.12, 0.72, 0.1);
      // The roof: a dark cherry slab over the body, the clerestory along it (to the bus's height, PROP_TOP).
      B(ROOF, 0, 2.59, 0, w + 0.2, 0.08, lb, 'box', 0.02);
      ends(ROOF, 2.55, 2.63, 0.1);
      const cw = w * 0.44,
        cl = l * 0.8;
      B(TCREAM, 0, 2.69, 0, cw, 0.14, cl, 'box', 0.02);
      B(GLASS, 0, 2.69, 0, cw + 0.02, 0.07, cl - 0.5);
      B(ROOF, 0, 2.78, 0, cw + 0.1, 0.04, cl + 0.1);
      // The front: headlamp housings where the set piece's lamps go, the destination board, the bell. Tail lamps behind.
      for (const s of [-1, 1]) {
        B(DK, s * w * 0.32, 0.95, -l / 2 + 0.11, 0.54, 0.42, 0.2, 'box', 0.015);
        B(0xfff3a8, s * w * 0.32, 0.95, -l / 2 - 0.004, 0.36, 0.24, 0.02);
        B(0xff4d5e, s * w * 0.32, 0.95, l / 2 - 0.09, 0.24, 0.16, 0.06);
      }
      B(DK, 0, 2.45, -l / 2 + 0.04, 1.42, 0.24, 0.1, 'box', 0.012);
      kit?.sign(
        'CHERRY ST',
        at(trs(0, 2.45, -l / 2 - 0.016, 0, Math.PI, 0)),
        1.36,
        0.18,
        DK,
        TCREAM,
      );
      b.add(ball, BRASS, at(trs(0, 2.7, -l / 2 + cap * 0.7, 0, 0, 0, 0.09)), 'smooth', 0.012);
      // Roof-mounted diamond steel pantograph + overhead collector shoe (clearly reads as a streetcar from above & street level!)
      B(DK, 0, 2.84, 0, 0.72, 0.08, 0.84);
      for (const sx of [-0.32, 0.32]) {
        // Lower V-arms rising outward from base insulators to mid elbow
        rod(0x54506e, [sx, 2.88, -0.26], [sx, 3.68, -0.86], 0.032, 'smooth', 0.01);
        rod(0x54506e, [sx, 2.88, 0.26], [sx, 3.68, 0.86], 0.032, 'smooth', 0.01);
        // Upper diamond arms converging back up to overhead collector bow at y = 4.65 m
        rod(STEEL, [sx, 3.68, -0.86], [sx, 4.65, -0.08], 0.028, 'smooth', 0.01);
        rod(STEEL, [sx, 3.68, 0.86], [sx, 4.65, 0.08], 0.028, 'smooth', 0.01);
      }
      // Cross tie-bars + wide copper/steel collector shoe bow riding the overhead catenary wire
      rod(STEEL, [-0.34, 3.68, -0.86], [0.34, 3.68, -0.86], 0.024);
      rod(STEEL, [-0.34, 3.68, 0.86], [0.34, 3.68, 0.86], 0.024);
      B(0xc8a46b, 0, 4.68, 0, 1.38, 0.06, 0.16, 'box', 0.014);
      B(DK, 0, 4.63, 0, 0.88, 0.05, 0.24, 'none');
      const tip: V3 = [0, 4.68, 0];
      b.add(
        cyl,
        BRASS,
        at(trs(tip[0], tip[1], tip[2], 0, 0, Math.PI / 2, 0.075, 0.06, 0.075)),
        'smooth',
        0.01,
      );
      return true;
    }
    // An evacuation siren: the beacon's own base and pole, a red motor box at its head, two cream horns pointing
    // opposite ways above that (a T against the sky), a red lamp on top that flashes, a cable down the pole and a
    // SIREN plate at reading height on the side `rot` looks (0 = +z).
    case 'siren': {
      if (p.type !== 'beacon') return false;
      yaw = p.rot ?? 0;
      const RED = 0xe03131;
      B(0x6f7f9a, 0, 0.3, 0, 1.2, 0.6, 1.2, 'box', 0.03);
      b.add(cyl, 0x5a5670, at(trs(0, 1.6, 0, 0, 0, 0, 0.18, 3.2, 0.18)), 'smooth', 0.03);
      rod(DK, [0, 2.7, -0.2], [0, 0.6, -0.2], 0.022);
      B(RED, 0, 2.9, 0, 0.5, 0.4, 0.5, 'box', 0.02);
      B(tone(RED, 0.7), 0, 3.22, 0, 0.2, 0.26, 0.2);
      for (const s of [-1, 1]) {
        b.add(
          bell,
          CREAM,
          at(span(bell, [s * 0.08, 3.25, 0], [s * 0.53, 3.25, 0], 0.14)),
          'smooth',
          0.02,
        );
        rod(DK, [s * 0.52, 3.25, 0], [s * 0.535, 3.25, 0], 0.115);
      }
      b.add(ball, 0xff3344, at(trs(0, 3.38, 0, 0, 0, 0, 0.16)), 'smooth', 0.015);
      const lamp = at(trs(0, 3.44, 0)).getTranslation();
      kit?.blink(lamp.x, lamp.y, lamp.z, 2.2, 0xff3344);
      B(tone(RED, 0.6), 0, 1.6, 0.2, 0.68, 0.33, 0.05, 'box', 0.012);
      kit?.sign('SIREN', at(trs(0, 1.6, 0.231)), 0.6, 0.25, 0xffffff, RED);
      return true;
    }
    // Library stacks: the shelf's own carcass (walnut unless coloured) with books in place of products. Four rows a
    // side, three blocks of books to the metre in cloth-binding colours, each row's tops uneven; about every sixth
    // block leans on its neighbour or is out on loan.
    case 'books': {
      if (p.type !== 'shelf') return false;
      const c = col ?? 0x6e4a32;
      B(c, 0, 1.1, 0, wid * 0.7, 2.2, len - 0.15, 'box', 0.03);
      for (let y = 0.44; y < 2.2; y += 0.55)
        B(lift(c, 0.45), 0, y, 0, wid * 0.76, 0.05, len - 0.13);
      for (const s of [-1, 1])
        B(tone(c, 0.85), 0, 1.12, s * (len / 2 - 0.09), wid * 0.78, 2.26, 0.07);
      const run = len - 0.3,
        n = Math.max(1, Math.round(run * 3)),
        pitch = run / n;
      // (Each row stands on its board; the lowest on the plinth, under the first board.)
      [0.06, 0.465, 1.015, 1.565].forEach((y, row) => {
        const room = row === 0 ? 0.34 : 0.46;
        for (let i = 0; i < n; i++) {
          const k = hash2(p.x * 3 + i + row * 17, p.z * 5 + row * 7 + i * 3),
            k2 = hash2(p.x * 7 + i * 5 + 3, p.z * 3 + row * 11 + i),
            odd = Math.floor(k2 * 6) === 0, // about one in six
            h = Math.min(room, 0.28 + k * 0.12),
            z = -run / 2 + (i + 0.5) * pitch;
          if (odd && k < 0.5) continue; // out on loan
          b.add(
            cube,
            BOOKS[Math.floor(k * 97) % BOOKS.length],
            at(
              trs(
                0,
                y + h / 2 - (odd ? 0.012 : 0),
                z + (odd ? 0.03 : 0),
                odd ? 0.26 : 0,
                0,
                0,
                wid * 0.74,
                odd ? h * 0.9 : h,
                pitch * 0.9,
              ),
            ),
            'none',
          );
        }
      });
      return true;
    }
    // A Guard roadblock: the jersey barrier as it is, with a Y-shaped picket about every 2 m along its top carrying
    // three strands of wire on each arm, to about 1.4 m. Thin and see-through over the barrier, as the barrier is.
    case 'wire': {
      if (p.type !== 'barrier') return false;
      if (p.w !== p.d) {
        const autoYaw = p.w > p.d ? Math.PI / 2 : 0;
        if (Math.abs(Math.sin(yaw - autoYaw)) > 0.5) yaw = autoYaw;
      }
      B(col ?? 0xc9c6d6, 0, 0.45, 0, wid * 0.4, 0.9, len - 0.1, 'box', 0.03);
      B(0xff6b6b, 0, 0.75, 0, wid * 0.42, 0.12, len - 0.08);
      B(
        col !== undefined ? tone(col, 0.84) : 0xa9a6ba,
        0,
        0.12,
        0,
        wid * 0.62,
        0.24,
        len - 0.06,
        'box',
      );
      for (let i = 0, n = Math.max(2, Math.round(len / 1.0)); i < n; i++)
        B(0xfff6e0, 0, 0.75, -len / 2 + (i + 0.5) * (len / n), wid * 0.44, 0.15, (len / n) * 0.34);
      // Pickets: a foot plate, two arms splayed 30 degrees either way.
      const np = Math.max(2, Math.round(len / 2) + 1),
        z0 = -len / 2 + 0.35,
        ax = 0.5 * Math.sin(Math.PI / 6),
        ay = 0.5 * Math.cos(Math.PI / 6);
      for (let i = 0; i < np; i++) {
        const z = z0 + (i * (len - 0.7)) / (np - 1);
        B(DK, 0, 0.92, z, 0.2, 0.04, 0.12);
        for (const s of [-1, 1]) bar(DK, [0, 0.9, z], [s * ax, 0.9 + ay, z], 0.045);
      }
      // The strands, end to end of the prop (so a row of them reads as one run), with a barb knot between pickets.
      for (const s of [-1, 1])
        for (const k of [0.4, 0.7, 1]) {
          const x = s * ax * k,
            y = 0.9 + ay * k;
          rod(STEEL, [x, y, -len / 2 + 0.04], [x, y, len / 2 - 0.04], 0.011);
        }
      for (let i = 0; i + 1 < np; i++) {
        const z = z0 + ((i + 0.5) * (len - 0.7)) / (np - 1);
        for (const s of [-1, 1])
          b.add(cube, STEEL, at(trs(s * ax, 0.9 + ay, z, 0.8, 0, 0.8, 0.05, 0.05, 0.05)), 'none');
      }
      return true;
    }
    // Larry's helicopter, stuck through a skylight like a dart: the egg cabin up in the glazing, the tail boom slanting
    // down into the room with its fin and tail rotor well over head height, the main rotor above the roof line. Nothing
    // of it is inside the container's block; that is filled by what came down with it: a length of skylight frame leaning
    // like a lean-to, a ceiling slab, a door panel and a broken-off skid, to the container's height (PROP_TOP).
    case 'chopper': {
      if (p.type !== 'container') return false;
      const c = col ?? 0xe86a5a,
        WHITE = 0xf4f4f4,
        GL = 0x3b3a66,
        FR = 0x54506e,
        X = wid - 0.4,
        Z = len - 0.4,
        zr = 0.3, // the lean-to's ridge
        z0 = -Z / 2 + 0.15,
        hR = 2.4,
        a = Math.atan2(hR, zr - z0),
        sl = Math.hypot(hR, zr - z0),
        lean = trs(0, hR / 2, (z0 + zr) / 2, -a, 0, 0);
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * (X / 3);
        b.add(
          cube,
          0xbfe8f0,
          at(lean.clone().mul(trs(x, 0, 0, 0, 0, 0, X / 3 - 0.16, 0.07, sl - 0.1))),
          'none',
        );
        b.add(
          cube,
          0xffffff,
          at(lean.clone().mul(trs(x + 0.12, 0.045, (i - 1) * 0.3, 0, 0.5, 0, 0.1, 0.02, sl * 0.4))),
          'none',
        );
      }
      for (let i = 0; i <= 3; i++)
        b.add(
          cube,
          FR,
          at(lean.clone().mul(trs((i - 1.5) * (X / 3), 0, 0, 0, 0, 0, 0.14, 0.14, sl))),
          'box',
          0.02,
        );
      bar(FR, [-X / 2, hR, zr], [X / 2, hR, zr], 0.16, 'box', 0.02);
      for (const s of [-1, 1]) {
        bar(FR, [s * (X / 2 - 0.1), hR, zr], [s * (X / 2 - 0.3), 1.1, zr + 0.9], 0.12, 'box', 0.02);
        bar(
          FR,
          [s * (X / 2 - 0.3), 1.1, zr + 0.9],
          [s * (X / 2 - 0.1), 0.06, Z / 2 - 0.15],
          0.12,
          'box',
          0.02,
        );
      }
      B(0x3a3554, 0, 0.5, zr + 0.05, X * 0.62, 1.0, (zr - z0) * 0.5 + 1.3);
      // The back of the heap: more glazing down the bent bars, a middle bar, loose panes and bars on the floor, and the
      // helicopter's door panel lying against it.
      const ab = Math.atan2(hR - 1.1, 0.9),
        ac = Math.atan2(1.04, Z / 2 - 0.15 - zr - 0.9);
      bar(FR, [0, hR, zr], [0.1, 1.1, zr + 0.9], 0.12, 'box', 0.02);
      for (const s of [-1, 1])
        b.add(
          cube,
          0xbfe8f0,
          at(trs(s * X * 0.24, (hR + 1.1) / 2 - 0.03, zr + 0.45, ab, 0, 0, X / 2 - 0.5, 0.07, 1.5)),
          'none',
        );
      b.add(
        cube,
        0xbfe8f0,
        at(trs(-X * 0.22, 0.56, (zr + 0.9 + Z / 2 - 0.15) / 2, ac, 0, 0, X / 2 - 0.5, 0.07, 1.1)),
        'none',
      );
      for (const [x, z, ry, w, l] of [
        [X * 0.3, Z / 2 - 0.5, 0.5, 0.7, 1.0],
        [-X * 0.36, -Z / 2 + 0.35, -0.3, 0.5, 0.7],
        [X * 0.38, -Z / 2 + 0.4, 0.8, 0.45, 0.6],
      ]) {
        b.add(cube, 0xbfe8f0, at(trs(x, 0.05, z, 0.06, ry, 0.04, w, 0.06, l)), 'none');
        b.add(
          cube,
          0xffffff,
          at(trs(x, 0.085, z, 0.06, ry + 0.5, 0.04, 0.07, 0.012, l * 0.5)),
          'none',
        );
      }
      bar(FR, [X * 0.1, 0.07, Z / 2 - 0.2], [X / 2 - 0.1, 0.07, Z / 2 - 0.9], 0.12, 'box', 0.02);
      bar(FR, [-X / 2 + 0.1, 0.07, -Z / 2 + 0.2], [-X * 0.1, 0.5, -Z / 2 + 0.5], 0.12, 'box', 0.02);
      const door = trs(X * 0.2, 0.62, Z / 2 - 0.42, 0.95, 0.25, 0.1);
      b.add(cube, c, at(door.clone().mul(trs(0, 0, 0, 0, 0, 0, 1.1, 1.4, 0.07))), 'box', 0.025);
      b.add(
        cube,
        WHITE,
        at(door.clone().mul(trs(0, -0.2, -0.04, 0, 0, 0, 1.1, 0.2, 0.012))),
        'none',
      );
      // The helicopter, in a frame pitched nose-up along the footprint: z from the tail (0) to the nose (9.5), y its own
      // up. The cabin's belly rests on the glazing bars; the lowest of the fin and tail rotor is 3.3 m over the floor.
      const sky = kit?.skylight?.(cx, cz, y0) || 8.5,
        pitch = (50 * Math.PI) / 180,
        yT = Math.max(3.3, sky - 5.1),
        H = trs(0, yT, -0.5, -pitch, 0, 0),
        h = (m: pc.Mat4) => at(H.clone().mul(m));
      b.add(bell, c, h(span(bell, [0, 0, 0.2], [0, 0, 5.8], 0.36)), 'smooth', 0.03);
      b.add(cyl, WHITE, h(span(cyl, [0, 0, 2.8], [0, 0, 3.3], 0.275)), 'none');
      b.add(ball, c, h(trs(0, 0.35, 7.5, 0, 0, 0, 1.2, 1.3, 1.8)), 'smooth', 0.04);
      b.add(ball, WHITE, h(trs(0, 0.2, 7.5, 0, 0, 0, 1.215, 0.13, 1.82)), 'none');
      // (The belly, seen from under: a white keel curved like the cabin, not a slab.)
      b.add(ball, WHITE, h(trs(0, -0.02, 7.5, 0, 0, 0, 1.08, 1.0, 1.68)), 'smooth', 0.03);
      b.add(ball, GL, h(trs(0, 0.6, 8.5, 0, 0, 0, 1.02, 0.9, 1.0)), 'none');
      b.add(ball, 0xbfe6ff, h(trs(0.45, 1.22, 9.02, 0, 0, 0, 0.22, 0.1, 0.2)), 'none');
      for (const s of [-1, 1])
        b.add(cube, DK, h(trs(s * 1.19, 0.3, 7.2, 0, 0, 0, 0.03, 1.1, 0.04)), 'none');
      // Tail: a swept fin, the tailplane across its top, the rotor disc on its flank, a red lamp that flashes.
      b.add(cube, c, h(trs(0, 0.8, 0.35, -0.3, 0, 0, 0.09, 1.6, 0.7)), 'box', 0.03);
      b.add(cube, WHITE, h(trs(0, 1.55, 0.1, 0, 0, 0, 1.5, 0.07, 0.5)), 'box', 0.025);
      b.add(cyl, FR, h(trs(0.13, 0.85, 0.2, 0, 0, Math.PI / 2, 0.7, 0.03, 0.7)), 'none');
      for (const k of [0.4, 0.4 + Math.PI / 2])
        b.add(cube, DK, h(trs(0.16, 0.85, 0.2, k, 0, 0, 0.03, 1.4, 0.1)), 'none');
      b.add(ball, 0xff3344, h(trs(0, 1.68, 0.05, 0, 0, 0, 0.09)), 'smooth', 0.012);
      const lamp = h(trs(0, 1.72, 0.05)).getTranslation();
      kit?.blink(lamp.x, lamp.y, lamp.z, 1.8, 0xff3344);
      // Main rotor: mast, hub, three drooping blades. One skid still on.
      b.add(cyl, STEEL, h(trs(0, 1.8, 7.3, 0, 0, 0, 0.14, 0.5, 0.14)), 'smooth', 0.02);
      b.add(ball, STEEL, h(trs(0, 2.07, 7.3, 0, 0, 0, 0.24, 0.12, 0.24)), 'smooth', 0.02);
      for (let i = 0; i < 3; i++)
        b.add(
          cube,
          DK,
          h(
            trs(0, 2.07, 7.3, 0, 0.5 + (i * Math.PI * 2) / 3, 0).mul(
              trs(2.0, -0.2, 0, 0, 0, -0.105, 3.8, 0.05, 0.22),
            ),
          ),
          'none',
        );
      for (const sd of [-1, 1]) {
        b.add(
          cyl,
          DK,
          h(span(cyl, [sd * 0.85, -1.32, 6.3], [sd * 0.85, -1.32, 8.7], 0.055)),
          'smooth',
          0.015,
        );
        b.add(
          cyl,
          DK,
          h(span(cyl, [sd * 0.85, -1.32, 8.7], [sd * 0.85, -1.18, 8.95], 0.055)),
          'none',
        );
        for (const z of [6.9, 8.2])
          b.add(cyl, DK, h(span(cyl, [sd * 0.55, -0.7, z], [sd * 0.85, -1.32, z], 0.04)), 'none');
      }
      // The hole it made, at the glazing's own height where the boom passes through: a ring of bars bent down and in,
      // stubs out to the grid round it, three bars hanging, shards of pane still in the frame.
      const hy = sky + 0.02,
        hz = -0.5 + ((sky - yT) / Math.sin(pitch)) * Math.cos(pitch) + 0.5,
        HR = 1.9,
        ringAt = (i: number, r = HR, dy = 0): V3 => [
          Math.cos((i / 8) * Math.PI * 2 + 0.39) * r,
          hy - (i % 2 ? 0.4 : 0) + dy,
          hz + Math.sin((i / 8) * Math.PI * 2 + 0.39) * r,
        ];
      for (let i = 0; i < 8; i++) {
        bar(FR, ringAt(i), ringAt(i + 1), 0.15, 'box', 0.02);
        if (i % 2 === 0) bar(FR, ringAt(i), ringAt(i, HR + 1.5), 0.15, 'box', 0.02);
        else if (i !== 3) bar(FR, ringAt(i), ringAt(i, HR * 0.62, -1.0), 0.11, 'box', 0.02);
        const a = ringAt(i),
          e = ringAt(i + 1),
          ang = ((i + 0.5) / 8) * Math.PI * 2 + 0.39;
        b.add(
          cube,
          0xbfe8f0,
          at(
            trs((a[0] + e[0]) / 2, (a[1] + e[1]) / 2 - 0.12, (a[2] + e[2]) / 2, 0, -ang, 0).mul(
              trs(-0.3, 0, 0, 0, 0, 0.4, 0.7, 0.05, 0.9 - (i % 3) * 0.2),
            ),
          ),
          'none',
        );
      }
      return true;
    }
    // A Dreamwell sleep pod: a low white capsule tub on a lilac pad, the bed made in it, a console across its head with
    // a mint light strip. Nothing solid above the bed's 0.85 m (PROP_TOP): over that only a drip pole and a small
    // monitor on a thin arm. The head is the low-z (low-x) end, or `rot`.
    case 'pod': {
      if (p.type !== 'bed') return false;
      const SHELL = 0xe8e6f2,
        MINT = 0x9fe8d8,
        LAV = 0xc9a8ff,
        tw = wid * 0.65,
        padL = len - 0.3,
        cap = Math.min(0.45, tw * 0.3), // how far each rounded end reaches
        tl = padL - 2 * cap - 0.1,
        zh = -tl / 2, // the head end of the tub's straight part
        hl = Math.min(1.5, tl * 0.34), // the hood over the head
        zm = zh + hl, // its mouth
        bl = col ?? 0xe8dcff,
        zb0 = zm + 0.45,
        zb1 = tl / 2 - 0.1;
      B(0x8f61bd, 0, 0.02, 0, wid - 0.3, 0.04, padL);
      // The tub, 0.04 .. 0.42, rounded at both ends, a lavender trim band round it.
      B(SHELL, 0, 0.23, 0, tw, 0.38, tl, 'box', 0.03);
      B(LAV, 0, 0.36, 0, tw + 0.03, 0.06, tl + 0.02);
      for (const s of [-1, 1]) {
        b.add(
          cyl,
          SHELL,
          at(trs(0, 0.23, (s * tl) / 2, 0, 0, 0, tw / 2, 0.38, cap)),
          'smooth',
          0.03,
        );
        b.add(
          cyl,
          LAV,
          at(trs(0, 0.36, (s * tl) / 2, 0, 0, 0, tw / 2 + 0.015, 0.06, cap + 0.015)),
          'none',
        );
      }
      // The bed in it: mattress, a blanket with one crisp fold, the pillow half under the hood.
      B(0xffffff, 0, 0.47, 0, tw - 0.3, 0.1, tl - 0.1);
      B(bl, 0, 0.485, (zb0 + zb1) / 2, tw - 0.26, 0.13, zb1 - zb0);
      B(tone(bl, 0.86), 0, 0.495, zb0 + 0.08, tw - 0.25, 0.13, 0.16);
      B(0xffffff, 0, 0.57, zm + 0.02, tw * 0.6, 0.1, 0.6, 'box', 0.015);
      // The capsule's hood: a low barrel vault over the head end, closed by a dome, to the bed's 0.85 m and no higher
      // (PROP_TOP); its mouth dark inside, ringed by the mint light strip, with one small halo.
      b.add(
        cyl,
        SHELL,
        at(trs(0, 0.42, zh + hl / 2, Math.PI / 2, 0, 0, tw / 2 + 0.02, hl, 0.42)),
        'smooth',
        0.03,
      );
      E(SHELL, 0, 0.42, zh, tw / 2 + 0.02, 0.42, cap + 0.02, 'smooth', 0.03);
      b.add(
        cyl,
        0x3b3a66,
        at(trs(0, 0.42, zm + 0.004, Math.PI / 2, 0, 0, tw / 2 - 0.1, 0.012, 0.35)),
        'none',
      );
      lit(cyl, MINT, trs(0, 0.42, zm - 0.04, Math.PI / 2, 0, 0, tw / 2 + 0.035, 0.07, 0.43));
      halo(0, 0.95, zm, 1.4, MINT, 0.2);
      // A number plate on the foot.
      B(CREAM, 0, 0.2, tl / 2 + cap + 0.004, 0.34, 0.18, 0.012);
      B(DK, 0, 0.2, tl / 2 + cap + 0.012, 0.2, 0.05, 0.012);
      return true;
    }
    // A diesel shunter: a long low two-tone hood with a rounded nose, a round headlamp over a cowcatcher, one exhaust
    // stack and handrails along the walkways, on six small wheels a side in a dark frame, and a taller cab over the rear
    // third. The front is the low-z (low-x) end, or `rot`. Where the tile behind its rear end is wall it is coupled to
    // a cab that is that wall block (Bertha's, a shell rule of areas.ts): then it is the hood alone, its full length.
    case 'loco': {
      if (p.type !== 'bus') return false;
      const c = col ?? 0xc8324b,
        TC = 0xfff1c9,
        GLASS = 0x3b3a66,
        GOLD = 0xffd43b,
        w = Math.min(wid - 0.5, 3.0),
        l = len - 0.3,
        zF = -l / 2,
        fw = w + Math.min(0.4, wid - w - 0.1); // the frame: the walkways stand out past the hood
      // (The tiles behind the rear end, across the prop's width.)
      let coupled = false;
      if (open) {
        const sx = Math.sin(yaw),
          sz = Math.cos(yaw);
        coupled = true;
        for (const o of wid > T ? [-0.5, 0.5] : [0]) {
          const x = cx + sx * (len / 2 + 1) + sz * o * T,
            z = cz + sz * (len / 2 + 1) - sx * o * T;
          if (open(Math.floor(x / T), Math.floor(z / T))) coupled = false;
        }
      }
      const cabL = coupled ? 0 : Math.min(4.2, Math.max(2.2, l / 3)),
        zN = zF + 0.3, // the nose's tip: the cowcatcher is ahead of it
        cap = Math.min(0.45, w * 0.2),
        zH0 = zN + cap,
        zH1 = l / 2 - cabL - (coupled ? 0 : 0.05),
        hl = zH1 - zH0,
        zh = (zH0 + zH1) / 2;
      B(DK, 0, 0.42, 0.1, w - 0.3, 0.24, l - 0.25);
      B(DK, 0, 0.55, 0.1, fw, 0.07, l - 0.25, 'box', 0.02);
      for (const s of [-1, 1])
        for (const g of [-1, 1])
          for (const k of [-1, 0, 1]) {
            const z = g * l * 0.27 + k * Math.min(0.85, l * 0.09) + 0.1;
            wheel(0x3a3554, s * (w / 2 - 0.04), 0.38, z, 0.38, 0.22);
            wheel(0xc9c6d6, s * (w / 2 + 0.08), 0.38, z, 0.2, 0.02, 'none');
          }
      B(DK, 0, 0.5, l / 2 - 0.06, 0.34, 0.22, 0.12);
      // The hood, 0.58 .. 1.5 in the body colour and 1.5 .. 1.9 in cream, the gold waist line between (the heights of the
      // cab shell's, shells.ts, so Bertha's hood and cab are one livery); the nose rounded.
      B(c, 0, 1.04, zh, w, 0.92, hl, 'box');
      B(TC, 0, 1.7, zh, w, 0.4, hl, 'box');
      b.add(cyl, c, at(trs(0, 1.04, zH0, 0, 0, 0, w / 2, 0.92, cap)), 'smooth', 0.03);
      b.add(cyl, TC, at(trs(0, 1.7, zH0, 0, 0, 0, w / 2, 0.4, cap)), 'smooth', 0.03);
      B(GOLD, 0, 1.5, zh, w + 0.05, 0.08, hl);
      b.add(cyl, GOLD, at(trs(0, 1.5, zH0, 0, 0, 0, w / 2 + 0.025, 0.08, cap + 0.025)), 'none');
      B(tone(TC, 0.86), 0, 1.92, zh, w * 0.5, 0.05, hl * 0.9);
      for (let i = 0; i < 3; i++)
        for (const s of [-1, 1]) {
          const z = zH0 + ((i + 0.5) * hl) / 3;
          B(0x54506e, s * (w / 2 + 0.006), 1.71, z, 0.02, 0.3, hl * 0.2);
          for (let j = 0; j < 3; j++)
            B(DK, s * (w / 2 + 0.014), 1.62 + j * 0.09, z, 0.02, 0.03, hl * 0.2);
          B(tone(c, 0.8), s * (w / 2 + 0.006), 1.0, z, 0.02, 0.56, hl * 0.22);
        }
      // Headlamp (lit on a coupled loco at night: Bertha), cowcatcher, starting crank.
      disc(ID, BRASS, 0, 1.2, zN + 0.01, 0.3, 0.12, 'smooth');
      if (coupled && night > 0.3) {
        lit(cyl, 0xfff3a8, trs(0, 1.2, zN - 0.06, Math.PI / 2, 0, 0, 0.22, 0.03, 0.22));
        halo(0, 1.2, zN - 0.4, 1.6, 0xffe9b0, 0.5);
      } else disc(ID, 0xfff3a8, 0, 1.2, zN - 0.06, 0.22, 0.03);
      const cow = trs(0, 0.37, zF + 0.17, 0.5, 0, 0);
      b.add(cube, c, at(cow.clone().mul(trs(0, 0, 0, 0, 0, 0, w * 0.92, 0.58, 0.07))), 'box', 0.02);
      for (let i = -2; i <= 2; i++)
        b.add(
          cube,
          DK,
          at(cow.clone().mul(trs(i * w * 0.18, 0, -0.045, 0, 0, 0, 0.09, 0.52, 0.03))),
          'none',
        );
      disc(ID, 0x54506e, w * 0.24, 0.92, zN + 0.04, 0.09, 0.1);
      bar(DK, [w * 0.24, 0.92, zN - 0.04], [w * 0.24 + 0.2, 0.76, zN - 0.04], 0.045);
      rod(0xe8413c, [w * 0.24 + 0.2, 0.76, zN - 0.04], [w * 0.24 + 0.2, 0.76, zN - 0.24], 0.04);
      // Exhaust stack a third of the way back, handrails on posts along both walkways.
      C(0x54506e, 0, 2.25, zH0 + hl / 3, 0.18, 0.7, 'smooth', 0.02);
      C(DK, 0, 2.61, zH0 + hl / 3, 0.2, 0.04, 'none');
      if (fw > w + 0.2) {
        const rx = fw / 2 - 0.05,
          np = Math.max(2, Math.round(hl / 2) + 1);
        for (const s of [-1, 1]) {
          for (let i = 0; i < np; i++) {
            const z = zH0 + 0.1 + (i * (hl - 0.2)) / (np - 1);
            rod(STEEL, [s * rx, 0.56, z], [s * rx, 1.5, z], 0.022);
          }
          rod(STEEL, [s * rx, 1.5, zH0 + 0.1], [s * rx, 1.5, zH1 - 0.1], 0.022);
        }
      }
      if (!coupled) {
        // Its own cab: cream over the body colour, a dark window band all round, an overhanging roof, a plate each side.
        const zc = l / 2 - cabL / 2;
        B(c, 0, 1.04, zc, w, 0.92, cabL, 'box');
        B(TC, 0, 2.1, zc, w, 1.2, cabL, 'box');
        B(GOLD, 0, 1.5, zc, w + 0.05, 0.08, cabL + 0.03);
        B(GLASS, 0, 2.1, zc, w + 0.04, 0.7, cabL * 0.7);
        B(GLASS, 0, 2.1, zc, w * 0.8, 0.7, cabL + 0.04);
        B(TC, 0, 2.1, zc, w + 0.06, 0.74, 0.1);
        B(tone(c, 0.72), 0, 2.75, zc, w + 0.3, 0.1, cabL + 0.25, 'box', 0.02);
        for (const s of [-1, 1]) {
          B(TC, s * (w / 2 + 0.012), 0.95, zc, 0.02, 0.4, 0.8);
          kit?.sign(
            'MBR',
            at(trs(s * (w / 2 + 0.026), 0.95, zc, 0, (s * Math.PI) / 2, 0)),
            0.74,
            0.34,
            DK,
            TC,
          );
          B(0xff4d5e, s * w * 0.32, 0.95, l / 2 + 0.005, 0.24, 0.16, 0.03);
        }
      }
      return true;
    }
    // The Morning Bell's transmitter mast: the pillar's block as a blue-grey base with a door and a gold plate, and on
    // it a tapering lattice in red and white bands to 20 m, four gold bell horns two thirds of the way up, a cream dish,
    // a red lamp on top that flashes, and a guy wire to the pole of every plain beacon near it. The lattice is thin and
    // overhead: it blocks nothing (the pillar's own box does, to PROP_TOP).
    case 'mast': {
      if (p.type !== 'pillar') return false;
      yaw = p.rot ?? 0;
      const c = col ?? 0x6f7f96,
        bw = p.w * T * 0.6,
        bd = p.d * T * 0.6,
        k = Math.min(bw, bd) / 2.4,
        TOP = 20,
        RED = 0xe03131,
        GOLD = 0xffd43b;
      B(c, 0, CEIL_H / 2, 0, bw, CEIL_H, bd, 'box');
      B(tone(c, 0.8), 0, 0.2, 0, bw + 0.14, 0.4, bd + 0.14, 'box', 0.02);
      B(tone(c, 0.8), 0, CEIL_H - 0.1, 0, bw + 0.1, 0.2, bd + 0.1);
      B(0x54506e, 0, 1.05, bd / 2 + 0.012, Math.min(0.9, bw * 0.4), 2.1, 0.03);
      B(GOLD, Math.min(0.9, bw * 0.4) / 2 - 0.12, 1.05, bd / 2 + 0.03, 0.06, 0.06, 0.03);
      const pw = Math.min(1.0, bw * 0.7);
      B(tone(GOLD, 0.7), 0, 2.6, bd / 2 + 0.012, pw + 0.08, 0.38, 0.03);
      kit?.sign('MORNING BELL', at(trs(0, 2.6, bd / 2 + 0.03)), pw, 0.3, DK, GOLD);
      // The lattice: four legs closing from 2 m square to 0.6 m, an X on each face of every 2 m band.
      const half = (y: number) => k * (1.0 - (0.7 * (y - CEIL_H)) / (TOP - CEIL_H)),
        nb = 8,
        bh = (TOP - CEIL_H) / nb;
      for (let i = 0; i < nb; i++) {
        const ya = CEIL_H + i * bh,
          yb = ya + bh,
          ha = half(ya),
          hb = half(yb),
          bc = (nb - 1 - i) % 2 ? 0xf4f4ff : RED;
        for (let j = 0; j < 4; j++) {
          const [sx, sz] = [
              [1, 1],
              [-1, 1],
              [-1, -1],
              [1, -1],
            ][j],
            [nx, nz] = [
              [-1, 1],
              [-1, -1],
              [1, -1],
              [1, 1],
            ][j];
          bar(bc, [sx * ha, ya, sz * ha], [sx * hb, yb, sz * hb], 0.13);
          bar(bc, [sx * ha, ya, sz * ha], [nx * hb, yb, nz * hb], 0.06);
          bar(bc, [nx * ha, ya, nz * ha], [sx * hb, yb, sz * hb], 0.06);
        }
        bar(bc, [-hb, yb, hb], [hb, yb, hb], 0.06);
        bar(bc, [-hb, yb, -hb], [hb, yb, -hb], 0.06);
        bar(bc, [hb, yb, -hb], [hb, yb, hb], 0.06);
        bar(bc, [-hb, yb, -hb], [-hb, yb, hb], 0.06);
      }
      // The horns: four bells facing north, east, south and west, tipped a little down, on a dark ring.
      C(DK, 0, 13.5, 0, 0.75 * k + 0.1, 0.16);
      for (let j = 0; j < 4; j++) {
        const dx = Math.sin((j * Math.PI) / 2),
          dz = Math.cos((j * Math.PI) / 2),
          a: V3 = [dx * 0.55, 13.62, dz * 0.55],
          m: V3 = [dx * 1.65, 13.42, dz * 1.65];
        b.add(bell, GOLD, at(span(bell, a, m, 0.45)), 'smooth', 0.03);
        rod(DK, [dx * 1.62, 13.425, dz * 1.62], [dx * 1.665, 13.417, dz * 1.665], 0.38);
      }
      const q = Math.SQRT1_2;
      rod(0x54506e, [q * 0.3, 9, q * 0.3], [q * 0.78, 9, q * 0.78], 0.05);
      b.add(
        bell,
        0xfff1c9,
        at(span(bell, [q * 0.74, 9, q * 0.74], [q * 0.98, 9.06, q * 0.98], 0.45)),
        'smooth',
        0.025,
      );
      E(0xff3344, 0, TOP + 0.12, 0, 0.2, 0.2, 0.2, 'smooth', 0.015);
      rod(DK, [0, TOP + 0.2, 0], [0, TOP + 1.4, 0], 0.025);
      const lamp = at(trs(0, TOP + 0.2, 0)).getTranslation();
      kit?.blink(lamp.x, lamp.y, lamp.z, 2.4, 0xff3344);
      // Guy wires (in the world's frame): from 15 m up to each plain beacon's pole top within 12 tiles.
      for (const g of props) {
        if (g.type !== 'beacon' || g.look) continue;
        const gx = (g.x + g.w / 2) * T,
          gz = (g.z + g.d / 2) * T;
        if (Math.hypot(gx - cx, gz - cz) > 12 * T) continue;
        const hh = half(15),
          d = Math.hypot(gx - cx, gz - cz) || 1;
        const start: V3 = [cx + ((gx - cx) / d) * hh, y0 + 15, cz + ((gz - cz) / d) * hh];
        const end: V3 = [gx, (g.lv ?? 0) * STOREY + 3.2, gz];
        if (tie)
          tie(DK, [start[0] - cx, 15, start[2] - cz], [gx - cx, end[1] - y0, gz - cz], 0.0175);
        else b.add(cube, DK, span(cube, start, end, 0.035), 'none');
      }
      return true;
    }
    // A sleepwalker who has lain down: a chibi in pale pyjamas curled on their side on a pillow, slippers kicked off
    // beside them, three little Z's rising from the head. Flat and low (0.6 m: under the bed's PROP_TOP), so nothing
    // like a walker at any distance. One to a tile, two on a two-tile footprint, head to toe.
    case 'sleeper': {
      if (p.type !== 'bed') return false;
      const PJ = [0xf4c6c0, 0xbfe3d2, 0xf6e2a8, 0xc6d4f2],
        HAIR = [0x4a2c2a, 0x2b2d5b, 0xe8e8f0],
        SLIP = [0xff9ec4, 0xfff1d0, 0x8fd3ff],
        SKIN = 0xffd9b8,
        ZC = 0xc9a8ff,
        n = len >= 3.5 ? Math.round(len / 2) : 1;
      for (let i = 0; i < n; i++) {
        const k = hash2(p.x * 7 + i * 13 + 1, p.z * 11 + i * 5 + 3),
          k2 = hash2(p.x * 3 + i * 7 + 5, p.z * 13 + i * 3 + 1),
          pj = PJ[Math.floor(k * 4) % 4];
        // Each lies along the sub-frame's x, head toward -x, face and knees toward -z.
        sub =
          n === 1
            ? trs(0, 0, 0, 0, (k2 - 0.5) * 1.2 + (len > wid ? Math.PI / 2 : 0), 0)
            : trs(
                (k - 0.5) * 0.2,
                0,
                (i - (n - 1) / 2) * (len / n) * 0.92,
                0,
                (hash2(p.x, p.z) < 0.5 ? -1 : 1) * (Math.PI / 2) + (k2 - 0.5) * 0.3,
                0,
              );
        B(0xfff6e0, -0.45, 0.07, 0, 0.7, 0.14, 0.45, 'box', 0.018);
        E(HAIR[Math.floor(k2 * 3) % 3], -0.485, 0.375, 0.035, 0.25, 0.228, 0.24);
        E(SKIN, -0.45, 0.365, 0, 0.25, 0.225, 0.25);
        for (const s of [-1, 1]) B(DK, -0.43, 0.37 + s * 0.085, -0.236, 0.022, 0.1, 0.03);
        E(0xff9ec4, -0.34, 0.45, -0.2, 0.045, 0.045, 0.02, 'none');
        E(pj, -0.05, 0.19, 0.03, 0.27, 0.19, 0.21);
        E(pj, 0.3, 0.18, -0.06, 0.24, 0.18, 0.22);
        E(pj, 0.12, 0.14, -0.3, 0.2, 0.13, 0.14);
        E(SKIN, 0.4, 0.08, -0.36, 0.13, 0.07, 0.09, 'smooth', 0.015);
        E(pj, -0.27, 0.19, -0.2, 0.16, 0.075, 0.085, 'smooth', 0.015);
        E(SKIN, -0.42, 0.175, -0.26, 0.06, 0.05, 0.06, 'none');
        if (i % 2 === (k < 0.5 ? 0 : 1)) {
          // (A blanket over hips and knees: one rounded mound that follows them down to the ground all round.)
          E(ZC, 0.25, 0.15, -0.13, 0.42, 0.26, 0.38);
          E(tone(ZC, 0.88), 0.25, 0.05, -0.13, 0.46, 0.06, 0.42, 'none');
        }
        // Slippers, askew, beyond the feet; the Z's (thin, see-through) climbing away from the head.
        const sc = SLIP[Math.floor(k * 9) % 3];
        for (const s of [-1, 1]) {
          const f = trs(0.72 + s * 0.1, 0, 0.05 + s * 0.2, 0, k * 6 + s, 0);
          b.add(
            ball,
            tone(sc, 0.8),
            at(f.clone().mul(trs(0, 0.022, 0, 0, 0, 0, 0.06, 0.024, 0.14))),
            'smooth',
            0.012,
          );
          b.add(
            ball,
            sc,
            at(f.clone().mul(trs(0, 0.04, 0.06, 0, 0, 0, 0.066, 0.056, 0.08))),
            'smooth',
            0.012,
          );
        }
        [0.16, 0.22, 0.3].forEach((s, j) => {
          const z = trs(-0.6 - j * 0.11, 0.78 + j * 0.22, 0.1 + j * 0.07, 0, 0.5, 0.15);
          for (const [y, rz, len2] of [
            [s / 2, 0, s],
            [0, 0.72, s * 1.28],
            [-s / 2, 0, s],
          ])
            b.add(
              cube,
              ZC,
              at(z.clone().mul(trs(0, y, 0, 0, 0, rz, len2, s * 0.17, 0.03))),
              'none',
            );
        });
      }
      sub = null;
      return true;
    }
    // A soup kitchen's range: a steel cooker along the back of the footprint with one enormous enamel stockpot on it,
    // lid ajar, a ladle and a little steam over it (thin, above the gen's PROP_TOP), a second small pot, and on a big
    // footprint a bowl trolley in front. One warm halo, so the room glows soup-coloured.
    case 'souppot': {
      if (p.type !== 'gen') return false;
      faceOut();
      const c = col ?? 0xf2a541,
        ST = 0x9aa6b8,
        X = len - 0.6,
        Zf = wid - 0.4,
        big = Zf >= 3,
        rd = Math.min(1.6, Zf * (big ? 0.45 : 0.8)),
        zr = Zf / 2 - rd / 2,
        zf = zr - rd / 2,
        pr = Math.min(0.55, rd * 0.36, X * 0.2),
        px = X * 0.2;
      B(0x3a3554, 0, 0.05, zr, X - 0.06, 0.1, rd - 0.06);
      B(ST, 0, 0.5, zr, X, 0.8, rd, 'box');
      B(0x54506e, 0, 0.905, zr, X - 0.1, 0.02, rd - 0.1);
      B(DK, -X * 0.2, 0.45, zf - 0.006, X * 0.32, 0.5, 0.012);
      B(0xc9c6d6, -X * 0.2, 0.74, zf - 0.03, X * 0.26, 0.03, 0.03);
      for (let i = 0; i < 4; i++) disc(ID, DK, X * 0.1 + i * X * 0.09, 0.76, zf - 0.02, 0.05, 0.04);
      C(c, px, 1.15, zr, pr, 0.5, 'smooth', 0.03);
      C(0xfff1c9, px, 1.2, zr, pr + 0.012, 0.1, 'none');
      for (const s of [-1, 1]) B(c, px + s * (pr + 0.06), 1.3, zr, 0.14, 0.05, 0.2, 'box', 0.012);
      C(0xe8742a, px, 1.392, zr, pr - 0.05, 0.02, 'none');
      b.add(
        cyl,
        tone(c, 0.85),
        at(trs(px - pr * 0.55, 1.47, zr + 0.04, 0, 0, 0.35, pr + 0.02, 0.04, pr + 0.02)),
        'smooth',
        0.015,
      );
      rod(0xc9c6d6, [px + pr * 0.3, 1.36, zr - 0.1], [px + pr * 0.95, 1.8, zr - 0.25], 0.022);
      for (let i = 0; i < 3; i++)
        E(
          0xfff6f0,
          px + (i - 1) * 0.16,
          1.72 + i * 0.2,
          zr + (i % 2) * 0.14,
          0.12 - i * 0.02,
          0.1,
          0.11,
          'none',
        );
      C(0xc9c6d6, -X * 0.25, 1.05, zr, pr * 0.5, 0.3, 'smooth', 0.02);
      C(0x54506e, -X * 0.25, 1.21, zr, pr * 0.52, 0.03, 'none');
      halo(px, 1.5, zr, 2.6, 0xf2a541, 0.35);
      if (big) {
        const zt = -Zf / 2 + 0.5,
          tx = -X * 0.15;
        B(ST, tx, 0.78, zt, 1.2, 0.05, 0.7, 'box', 0.02);
        B(ST, tx, 0.3, zt, 1.1, 0.04, 0.62);
        for (const sx of [-1, 1])
          for (const sz of [-1, 1]) {
            rod(
              0x54506e,
              [tx + sx * 0.54, 0.08, zt + sz * 0.3],
              [tx + sx * 0.54, 0.78, zt + sz * 0.3],
              0.025,
            );
            E(DK, tx + sx * 0.54, 0.06, zt + sz * 0.3, 0.06, 0.06, 0.06, 'none');
          }
        for (let i = 0; i < 3; i++)
          C(
            0xfff1c9,
            tx - 0.36 + i * 0.3,
            0.805 + 0.05 * (3 - i),
            zt,
            0.13,
            0.1 * (3 - i),
            'smooth',
            0.012,
          );
      }
      return true;
    }
    // A glass partition: a waist-high sill, slim posts every 2 m and a top rail, the panes left empty but for a pale
    // band over the sill and two white glints each (the barrier lets sight and shots through, so no pane is drawn solid).
    // Under a ceiling it is a window to 2.4 m; in the open, or under an atrium's glazing, a balustrade to 1.1 m.
    case 'glass': {
      if (p.type !== 'barrier') return false;
      // Non-square architectural glazing always aligns to its footprint (1x1 square bays still honor p.rot).
      if (p.w !== p.d) yaw = p.w > p.d ? Math.PI / 2 : 0;
      const c = col ?? 0x9aa6b8,
        ch = kit?.ceil?.(Math.floor(p.x + p.w / 2), Math.floor(p.z + p.d / 2), lv0) ?? ceiling,
        H = ch > 0 ? Math.min(2.4, ch - 0.1) : 1.1,
        L = len - 0.1,
        n = Math.max(1, Math.round(L / 2)),
        bay = L / n;
      B(tone(c, 0.8), 0, 0.04, 0, 0.26, 0.08, L);
      B(c, 0, 0.27, 0, 0.2, 0.46, L, 'box', 0.025);
      B(c, 0, H, 0, 0.1, 0.07, L, 'box', 0.015);
      for (let i = 0; i <= n; i++)
        B(
          c,
          0,
          (0.5 + H) / 2,
          Math.max(-L / 2 + 0.04, Math.min(L / 2 - 0.04, -L / 2 + i * bay)),
          0.08,
          H - 0.5,
          0.08,
        );
      for (let i = 0; i < n; i++) {
        const z = -L / 2 + (i + 0.5) * bay,
          gh = H - 0.5;
        B(0xbfe8f0, 0, Math.min(0.7, 0.5 + gh * 0.35), z, 0.02, Math.min(0.4, gh * 0.7), bay - 0.1);
        for (const [o, k] of [
          [-0.16, 0.5],
          [0.1, 0.28],
        ])
          b.add(
            cube,
            0xffffff,
            at(trs(0, 0.5 + gh * 0.62, z + o * bay, 0.52, 0, 0, 0.012, gh * k, 0.035)),
            'none',
          );
      }
      return true;
    }
    // Full-height floor-to-ceiling architectural glazed curtain wall (Ferry Terminal concourse, Signal Box 2F):
    // spans clean from floor curb to ceiling header (`STOREY - 0.04`) with zero open sky gap above panes.
    case 'curtain_glass': {
      if (p.type !== 'barrier') return false;
      // Non-square architectural glazing always aligns to its footprint (1x1 square bays still honor p.rot).
      if (p.w !== p.d) yaw = p.w > p.d ? Math.PI / 2 : 0;
      const c = col ?? 0x424a62,
        ch = kit?.ceil?.(Math.floor(p.x + p.w / 2), Math.floor(p.z + p.d / 2), lv0) ?? ceiling,
        H = ch > 0 ? Math.max(2.8, ch - 0.04) : STOREY - 0.08,
        // Inset 0.03 m per end so the 0.02 m sill ink hull stays 1 cm clear of abutting doors/walls.
        L = len - 0.06,
        n = Math.max(1, Math.round(L / 2)),
        bay = L / n,
        transomY = Math.min(H - 0.65, 2.65);
      // Dark anodized steel base plinth & sill
      B(tone(c, 0.72), 0, 0.06, 0, 0.24, 0.12, L);
      B(c, 0, 0.22, 0, 0.18, 0.22, L, 'box', 0.02);
      // Mid transom bar + heavy ceiling header beam flush to ceiling slab
      B(c, 0, transomY, 0, 0.14, 0.1, L, 'box', 0.015);
      B(tone(c, 0.8), 0, H - 0.07, 0, 0.22, 0.14, L, 'box', 0.018);
      // Full-height vertical structural mullions every ~2 m
      for (let i = 0; i <= n; i++) {
        const z = Math.max(-L / 2 + 0.05, Math.min(L / 2 - 0.05, -L / 2 + i * bay));
        B(c, 0, (0.32 + H) / 2, z, 0.11, H - 0.32, 0.09, 'box', 0.014);
      }
      // Subtle translucent glazing sill sheen & diagonal specular glints (preserves clear sightlines & shots)
      for (let i = 0; i < n; i++) {
        const z = -L / 2 + (i + 0.5) * bay,
          loH = transomY - 0.36,
          hiH = H - transomY - 0.14;
        B(0x7ca6c4, 0, 0.44, z, 0.02, 0.22, bay - 0.12);
        B(0x526e8c, 0, transomY + hiH * 0.5, z, 0.018, Math.max(0.18, hiH - 0.08), bay - 0.12);
        for (const [o, k] of [
          [-0.18, 0.48],
          [0.12, 0.3],
        ]) {
          b.add(
            cube,
            0xd8f0ff,
            at(trs(0, 0.4 + loH * 0.54, z + o * bay, 0.46, 0, 0, 0.012, loH * k, 0.038)),
            'none',
          );
        }
        b.add(
          cube,
          0xd8f0ff,
          at(trs(0, transomY + hiH * 0.52, z - 0.08 * bay, 0.46, 0, 0, 0.012, hiH * 0.56, 0.032)),
          'none',
        );
      }
      return true;
    }
    // A café table: a plain top on four legs, no monitor. Long footprints are a refectory table with a bench down each
    // side; a single tile is a small square table with two stools. A tray with two cups on some.
    case 'table': {
      if (p.type !== 'desk') return false;
      const c = col ?? 0xffe0b0,
        PASTEL = [0xff8fc8, 0x9fe8d8, 0xffd43b, 0xb197fc, 0x8fd3ff],
        n = Math.max(1, Math.round(len / T)),
        m = Math.max(1, Math.round(wid / T));
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++) {
          const k = hash2(p.x * 5 + i * 3 + 3, p.z * 7 + j * 5 + i + 1),
            k2 = hash2(p.x * 3 + i * 7 + 1, p.z * 11 + j * 3 + 5),
            pc0 = Math.floor(k2 * 5),
            ns = k < 0.5 ? 3 : 2;
          sub = trs(
            (j - (m - 1) / 2) * (wid / m) + (k - 0.5) * 0.1,
            0,
            (i - (n - 1) / 2) * (len / n) + (k2 - 0.5) * 0.1,
            0,
            k * 6,
            0,
          );
          // A round top on one pedestal leg.
          C(0x54506e, 0, 0.02, 0, 0.26, 0.04, 'none');
          C(0x54506e, 0, 0.38, 0, 0.05, 0.7, 'none');
          C(tone(c, 0.8), 0, 0.735, 0, 0.44, 0.03, 'none');
          C(c, 0, 0.775, 0, 0.5, 0.05, 'smooth', 0.02);
          for (let q = 0; q < ns; q++) {
            const a = (q / ns) * Math.PI * 2 + k2,
              x = Math.cos(a) * 0.72,
              z = Math.sin(a) * 0.72;
            C(0x54506e, x, 0.015, z, 0.13, 0.03, 'none');
            C(0x54506e, x, 0.22, z, 0.035, 0.42, 'none');
            C(PASTEL[(pc0 + q) % 5], x, 0.44, z, 0.17, 0.06, 'smooth', 0.015);
          }
          if (k2 < 0.6) {
            B(0xc9c6d6, 0.05, 0.81, 0, 0.3, 0.02, 0.4, 'box', 0.012);
            C(0xfff6e0, -0.02, 0.87, -0.09, 0.04, 0.1, 'none');
            C(PASTEL[(pc0 + 3) % 5], 0.12, 0.87, 0.09, 0.04, 0.1, 'none');
          }
        }
      sub = null;
      return true;
    }
    // A coffee machine: a tall narrow cabinet, a lit orange disc with a cup on its cream front, a dark nook with a
    // paper cup on a drip tray, four buttons. To the terminal's height (PROP_TOP); its front to the open side or `rot`.
    case 'coffee': {
      if (p.type !== 'terminal') return false;
      faceOut();
      const c = col ?? 0x6e4a32,
        zf = -0.4,
        CUP = 0xfff6e0;
      B(tone(c, 0.6), 0, 0.05, 0, 0.96, 0.1, 0.76);
      B(c, 0, 1.0, 0, 1.0, 1.8, 0.8, 'box', 0.03);
      B(tone(c, 0.8), 0, 1.88, 0, 1.03, 0.06, 0.83);
      B(0xfff1c9, 0, 1.12, zf - 0.006, 0.84, 1.36, 0.012);
      lit(cyl, 0xffa94d, trs(0, 1.5, zf - 0.02, Math.PI / 2, 0, 0, 0.24, 0.02, 0.24));
      lit(cube, CUP, trs(-0.02, 1.46, zf - 0.036, 0, 0, 0, 0.16, 0.13, 0.01));
      lit(cube, CUP, trs(0.085, 1.47, zf - 0.036, 0, 0, 0, 0.05, 0.07, 0.01));
      for (let i = 0; i < 3; i++)
        lit(cube, CUP, trs(-0.07 + i * 0.05, 1.6, zf - 0.036, 0, 0, 0, 0.018, 0.07, 0.01));
      halo(0, 1.5, zf - 0.3, 1.1, 0xffa94d, 0.35);
      B(DK, -0.08, 0.92, zf - 0.012, 0.42, 0.36, 0.012);
      B(STEEL, -0.08, 0.74, zf - 0.08, 0.46, 0.04, 0.16, 'box', 0.012);
      C(CUP, -0.08, 0.815, zf - 0.07, 0.05, 0.11, 'none');
      [0xff8fc8, 0x9fe8d8, 0xffd43b, 0xb197fc].forEach((bc, i) =>
        disc(ID, bc, 0.3, 1.08 - i * 0.1, zf - 0.02, 0.035, 0.02),
      );
      return true;
    }
    // A boxcar: the container's ribbed box raised on an underframe and two bogies, daylight under it between them, a
    // sliding door in the middle of each side (one car in three has them a third open on the dark), a roof walk, a
    // ladder at one end and a coupler at each, so a line of them reads as a train. To the container's height (PROP_TOP).
    case 'boxcar': {
      if (p.type !== 'container') return false;
      const k = hash2(p.x * 5 + 3, p.z * 7 + 1),
        c = col ?? [0xb5523b, 0x2f8f8a, 0x8a3a32, 0x3f6f8a][Math.floor(k * 4)],
        w = wid - 0.15,
        l = len - 0.1,
        two = l > 5,
        dw = Math.min(1.8, l * 0.3),
        slide = hash2(p.x * 3 + 7, p.z * 5 + 1) < 0.34 ? dw / 3 : 0;
      B(DK, 0, 0.525, 0, w - 0.1, 0.15, l - 0.04);
      for (const g of two ? [-1, 1] : [0]) {
        const z0 = g * (l / 2 - 1.6);
        B(DK, 0, 0.32, z0, w * 0.74, 0.26, two ? 1.9 : Math.min(1.9, l * 0.6));
        for (const s of [-1, 1])
          for (const a of [-1, 1]) {
            wheel(0x3a3554, s * (w / 2 - 0.16), 0.34, z0 + a * 0.6, 0.34, 0.2);
            wheel(0xc9c6d6, s * (w / 2 - 0.05), 0.34, z0 + a * 0.6, 0.2, 0.02, 'none');
          }
      }
      B(c, 0, 1.55, 0, w, 1.9, l, 'box');
      for (let i = -3; i <= 3; i++) B(c, 0, 1.55, (i / 7) * len, w + 0.1, 1.78, 0.08);
      B(tone(c, 0.62), 0, 0.64, 0, w + 0.04, 0.08, l + 0.02);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          B(tone(c, 0.75), sx * (w / 2 - 0.06), 1.55, sz * (l / 2 - 0.05), 0.14, 1.94, 0.12);
      for (const s of [-1, 1]) {
        const x = s * (w / 2 + 0.055);
        if (slide) B(0x1f1a33, x, 1.5, -dw / 2 + slide / 2, 0.012, 1.66, slide);
        B(tone(c, 0.8), x, 1.5, slide, 0.07, 1.7, dw, 'box', 0.015);
        B(DK, s * (w / 2 + 0.075), 2.38, dw * 0.25, 0.05, 0.06, dw * 1.6);
        B(0xfff1c9, s * (w / 2 + 0.095), 1.7, slide + dw * 0.2, 0.012, 0.22, 0.3);
        B(DK, s * (w / 2 + 0.095), 1.3, slide - dw * 0.4, 0.02, 0.3, 0.04);
      }
      B(0x54506e, 0, 2.55, 0, 0.5, 0.08, l - 0.2, 'box', 0.015);
      for (const s of [-1, 1])
        rod(
          DK,
          [w * 0.3 + s * 0.18, 0.7, -l / 2 - 0.02],
          [w * 0.3 + s * 0.18, 2.5, -l / 2 - 0.02],
          0.018,
        );
      for (let i = 0; i < 4; i++)
        rod(
          DK,
          [w * 0.3 - 0.18, 0.95 + i * 0.42, -l / 2 - 0.02],
          [w * 0.3 + 0.18, 0.95 + i * 0.42, -l / 2 - 0.02],
          0.016,
        );
      for (const s of [-1, 1]) B(DK, 0, 0.55, s * (l / 2), 0.3, 0.18, 0.1);
      return true;
    }
    // A ship's bell: a brass bell hung mouth down in a small timber gallows on the beacon's own plinth (PROP_TOP), a
    // clapper and a knotted rope under it, a "do not ring" tag on one post. It faces `rot` (0 = +z).
    case 'shipbell': {
      if (p.type !== 'beacon') return false;
      yaw = p.rot ?? 0;
      const TIMBER = 0x8a5a3c;
      B(col ?? 0x3f6f8a, 0, 0.3, 0, 1.2, 0.6, 1.2, 'box', 0.03);
      for (const s of [-1, 1]) {
        B(TIMBER, s * 0.45, 1.25, 0, 0.1, 1.3, 0.1, 'box', 0.015);
        bar(TIMBER, [s * 0.45, 1.5, 0], [s * 0.14, 1.84, 0], 0.07);
      }
      B(TIMBER, 0, 1.88, 0, 1.14, 0.1, 0.12, 'box', 0.015);
      rod(BRASS, [0, 1.84, 0], [0, 1.68, 0], 0.035);
      b.add(bell, BRASS, at(span(bell, [0, 1.7, 0], [0, 1.2, 0], 0.25)), 'smooth', 0.02);
      E(BRASS, 0, 1.7, 0, 0.11, 0.07, 0.11, 'none');
      C(0xe8c56a, 0, 1.225, 0, 0.258, 0.05, 'none');
      E(tone(BRASS, 0.7), 0, 1.14, 0, 0.07, 0.07, 0.07, 'smooth', 0.01);
      rod(0xfff1c9, [0, 1.1, 0], [0, 0.82, 0], 0.016);
      E(0xfff1c9, 0, 0.8, 0, 0.04, 0.045, 0.04, 'none');
      B(0xfff6e0, -0.45, 1.3, 0.062, 0.4, 0.25, 0.02, 'box', 0.01);
      kit?.sign(
        'PLEASE DO NOT RING AFTER TEN',
        at(trs(-0.45, 1.3, 0.074)),
        0.38,
        0.23,
        0xe03131,
        0xfff6e0,
      );
      return true;
    }
    // A dock crane, on four pillars: each pillar with the look is a yellow leg with hazard chevrons (the pillar's own
    // block, to PROP_TOP) and a lattice above it to 9 m. The leg at the low-x, low-z corner of a rectangle of four draws
    // what joins them: portal girders, and either a machinery house with a boom raked up over the water and a hook hanging
    // from its tip, or (legs 30 m apart or more: a gantry over a container stack) a trolley and spreader under the girder.
    // All of that is overhead and thin: it blocks nothing.
    case 'crane': {
      if (p.type !== 'pillar') return false;
      yaw = 0;
      const c = col ?? 0xf2c14e,
        SH = 0xc99a3a,
        GLASS = 0x3b3a66,
        leg = Math.min(p.w, p.d) * T * 0.45,
        Y = 9,
        mine = (q: Prop) =>
          q !== p &&
          q.look === 'crane' &&
          q.type === 'pillar' &&
          (q.lv ?? 0) === lv0 &&
          q.w === p.w &&
          q.d === p.d;
      B(SH, 0, 0.1, 0, leg + 0.2, 0.2, leg + 0.2, 'box', 0.02);
      B(c, 0, CEIL_H / 2, 0, leg, CEIL_H, leg, 'box');
      for (let j = 0; j < 4; j++)
        for (const y of [0.45, 0.95])
          b.add(
            cube,
            DK,
            at(
              trs(0, 0, 0, 0, (j * Math.PI) / 2, 0).mul(
                trs(0, y, leg / 2 + 0.008, 0, 0, 0.785, leg * 0.86, 0.16, 0.012),
              ),
            ),
            'none',
          );
      const hh = leg / 2 - 0.07,
        CORNERS = [
          [1, 1],
          [-1, 1],
          [-1, -1],
          [1, -1],
        ];
      for (let j = 0; j < 4; j++) {
        const [ax, az] = CORNERS[j],
          [bx, bz] = CORNERS[(j + 1) % 4];
        bar(c, [ax * hh, CEIL_H, az * hh], [ax * hh, Y, az * hh], 0.13);
        for (let i = 0; i < 3; i++) {
          const ya = CEIL_H + (i * (Y - CEIL_H)) / 3,
            yb = CEIL_H + ((i + 1) * (Y - CEIL_H)) / 3;
          bar(
            SH,
            i % 2 ? [bx * hh, ya, bz * hh] : [ax * hh, ya, az * hh],
            i % 2 ? [ax * hh, yb, az * hh] : [bx * hh, yb, bz * hh],
            0.07,
          );
        }
      }
      /** The nearest other leg in the same row (dx) or column (dz), within 25 tiles. */
      const near = (alongX: boolean): Prop | null => {
        let best: Prop | null = null,
          bd = 26;
        for (const q of props) {
          if (!mine(q) || (alongX ? q.z !== p.z || q.x === p.x : q.x !== p.x || q.z === p.z))
            continue;
          const d = Math.abs(alongX ? q.x - p.x : q.z - p.z);
          if (d < bd) [best, bd] = [q, d];
        }
        return best;
      };
      const qx = near(true),
        qz = near(false);
      if (
        !qx ||
        !qz ||
        qx.x < p.x ||
        qz.z < p.z ||
        !props.some((q) => mine(q) && q.x === qx.x && q.z === qz.z)
      )
        return true;
      const sx = (qx.x - p.x) * T,
        sz = (qz.z - p.z) * T,
        mx = sx / 2,
        mz = sz / 2,
        alongX = sx >= sz;
      for (const z of [0, sz]) B(c, mx, Y + 0.3, z, sx + leg, 0.6, 0.5, 'box');
      for (const x of [0, sx]) B(c, x, Y + 0.3, mz, 0.5, 0.6, sz + leg, 'box');
      if (Math.max(sx, sz) >= 30) {
        // A gantry: a trolley on the long girders' middle, a spreader on four cables under it.
        B(SH, mx, Y + 0.3, mz, alongX ? 0.6 : sx, 0.5, alongX ? sz : 0.6);
        B(c, mx, Y - 0.38, mz, 2.4, 0.76, 2.0, 'box');
        B(GLASS, mx, Y - 0.4, mz, 2.44, 0.4, 1.2);
        for (const a of [-1, 1])
          for (const e of [-1, 1])
            rod(
              DK,
              [mx + a * 0.9, Y - 0.76, mz + e * 0.7],
              [mx + a * 0.9, Y - 3.6, mz + e * 0.7],
              0.03,
            );
        B(SH, mx, Y - 3.7, mz, alongX ? 2.2 : 5.6, 0.24, alongX ? 5.6 : 2.2, 'box', 0.025);
        E(0xff3344, mx, Y + 0.72, mz, 0.16, 0.16, 0.16, 'smooth', 0.015);
        const lamp = at(trs(mx, Y + 0.8, mz)).getTranslation();
        kit?.blink(lamp.x, lamp.y, lamp.z, 2.2, 0xff3344);
        return true;
      }
      // The house on two cross girders, a window band round it, a flat roof.
      const hx = alongX ? Math.min(6, sx) : Math.min(3, sx),
        hz = alongX ? Math.min(3, sz) : Math.min(6, sz);
      for (const s of [-1, 1])
        if (alongX) B(SH, mx + (s * hx) / 2, Y + 0.3, mz, 0.4, 0.5, sz);
        else B(SH, mx, Y + 0.3, mz + (s * hz) / 2, sx, 0.5, 0.4);
      B(SH, mx, Y + 0.64, mz, hx + 0.8, 0.1, hz + 0.8);
      B(c, mx, Y + 2.7, mz, hx, 4, hz, 'box', 0.04);
      B(GLASS, mx, Y + 3.3, mz, hx + 0.04, 0.9, hz * 0.7);
      B(GLASS, mx, Y + 3.3, mz, hx * 0.8, 0.9, hz + 0.04);
      B(SH, mx, Y + 4.8, mz, hx + 0.4, 0.2, hz + 0.4, 'box', 0.03);
      // The boom, toward the nearest water (or the map's edge) within 24 tiles of the portal's middle; else south.
      let dir = [0, 1],
        bestD = 25;
      const tcx = Math.floor(p.x + p.w / 2 + (qx.x - p.x) / 2),
        tcz = Math.floor(p.z + p.d / 2 + (qz.z - p.z) / 2);
      if (kit?.water)
        for (const d of [
          [0, 1],
          [0, -1],
          [1, 0],
          [-1, 0],
        ])
          for (let s = 1; s < bestD; s++)
            if (kit.water(tcx + d[0] * s, tcz + d[1] * s)) {
              [dir, bestD] = [d, s];
              break;
            }
      const [ax, az] = dir,
        reach = ax ? hx / 2 : hz / 2,
        BL = 16,
        ca = Math.cos((35 * Math.PI) / 180),
        sa = Math.sin((35 * Math.PI) / 180),
        on = (u: number, v: number, o = 0): V3 => [
          mx + ax * (reach + u) - az * o,
          Y + 1.0 + v,
          mz + az * (reach + u) + ax * o,
        ],
        along = (t: number, o = 0): V3 => on(t * ca, t * sa, o);
      for (const o of [-0.8, 0.8]) {
        bar(c, along(0, o), along(BL, o), 0.3, 'box', 0.03);
        rod(DK, on(-0.6, 6.4, o * 0.5), along(BL * 0.66, o), 0.035);
        bar(SH, on(-0.2, 3.8, o * 0.5), on(-0.6, 6.4, o * 0.5), 0.16);
        bar(SH, on(-reach * 1.6, 3.8, o * 0.5), on(-0.6, 6.4, o * 0.5), 0.1);
      }
      for (let t = 2; t < BL; t += 2) {
        bar(SH, along(t, -0.8), along(t, 0.8), 0.12);
        bar(SH, along(t, t % 4 ? -0.8 : 0.8), along(t + 2, t % 4 ? 0.8 : -0.8), 0.08);
      }
      bar(SH, along(BL, -0.8), along(BL, 0.8), 0.2);
      const tip = along(BL);
      for (const o of [-0.25, 0.25])
        rod(DK, along(BL - 0.2, o), [tip[0] - az * o, tip[1] - 6, tip[2] + ax * o], 0.03);
      B(DK, tip[0], tip[1] - 6.3, tip[2], 0.7, 0.6, 0.4, 'box', 0.02);
      B(c, tip[0], tip[1] - 6.3, tip[2], 0.72, 0.14, 0.42);
      bar(DK, [tip[0], tip[1] - 6.6, tip[2]], [tip[0], tip[1] - 7.1, tip[2]], 0.1);
      bar(DK, [tip[0], tip[1] - 7.1, tip[2]], [tip[0] + 0.28, tip[1] - 7.0, tip[2]], 0.1);
      E(0xff3344, tip[0], tip[1] + 0.3, tip[2], 0.16, 0.16, 0.16, 'smooth', 0.015);
      const lamp = at(trs(tip[0], tip[1] + 0.4, tip[2])).getTranslation();
      kit?.blink(lamp.x, lamp.y, lamp.z, 2.2, 0xff3344);
      // One lit pane on the boom's side of the house.
      const pane = trs(
        mx + ax * (hx / 2 + 0.03) - az * hx * 0.25,
        Y + 3.3,
        mz + az * (hz / 2 + 0.03) + ax * hz * 0.25,
        0,
        0,
        0,
        ax ? 0.02 : 1.0,
        0.7,
        ax ? 1.0 : 0.02,
      );
      if (night > 0.3) lit(cube, 0xffe9b0, pane);
      else b.add(cube, 0xffe9b0, at(pane), 'none');
      return true;
    }
    // A pallet of pillows: bales in clear wrap stacked on the pallet's slab, a pink printed band round each stack, one
    // bale askew and one pillow slid off onto the ground. Low (1.2 m): the pallet is a see-through type.
    case 'pillows': {
      if (p.type !== 'pallet') return false;
      const S = Math.min(wid, len) - 0.6,
        PIL = [0xfff8f4, 0xdbe7ff, 0xffe0ec, 0xfff3d6],
        bw = S * 0.44,
        k0 = hash2(p.x * 5 + 3, p.z * 7 + 1);
      yaw = p.rot ?? 0;
      B(0xb5894f, 0, 0.12, 0, S, 0.1, S, 'box', 0.02);
      for (const s of [-1, 0, 1]) B(0x96652f, s * (S / 2 - 0.1), 0.035, 0, 0.16, 0.07, S - 0.04);
      let i = 0;
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          const kk = hash2(p.x * 3 + i * 7, p.z * 11 + i * 3),
            tiers = (i + Math.floor(k0 * 4)) % 2 ? 2 : 1,
            x = sx * S * 0.25,
            z = sz * S * 0.25;
          for (let t = 0; t < tiers; t++)
            b.add(
              bag,
              PIL[(i + t + Math.floor(k0 * 4)) % 4],
              at(
                trs(
                  x,
                  0.17 + 0.25 + t * 0.5,
                  z,
                  0,
                  i === 1 && t === tiers - 1 ? 0.3 : (kk - 0.5) * 0.08,
                  0,
                  bw / 2,
                  0.26,
                  bw / 2,
                ),
              ),
              'smooth',
              0.025,
            );
          const by = 0.17 + tiers * 0.25;
          B(0xe64980, x, by, z, bw + 0.02, 0.25, bw + 0.02);
          kit?.sign(
            "PILLOWS FOR PLUMLEY'S",
            at(trs(x, by, z + sz * (bw / 2 + 0.014), 0, sz > 0 ? 0 : Math.PI, 0)),
            bw * 0.9,
            0.2,
            0xfff1c9,
            0xe64980,
          );
          i++;
        }
      b.add(
        bag,
        PIL[0],
        at(trs(S / 2 + 0.05, 0.09, S * 0.1, 0, 0.5, 0, 0.2, 0.09, 0.3)),
        'smooth',
        0.015,
      );
      return true;
    }
    // A leaking valve: the valve as it is, with a split flange a little way along its pipe, a lavender stain down the
    // pipe's side, a drip and a small puddle, and a wisp of the fog leaking up out of the split (the world keeps it low).
    case 'leak': {
      if (p.type !== 'valve') return false;
      const LAV = 0xc9a8ff;
      b.add(cyl, STEEL, at(trs(0, 0.6, 0, Math.PI / 2, 0, 0, 0.35, 1.9, 0.35)), 'smooth');
      C(0xff6b6b, 0, 1.25, 0, 0.55, 0.08, 'none');
      C(STEEL, 0, 1.0, 0, 0.08, 0.5, 'none');
      for (const dz of [-0.07, 0.07])
        b.add(
          cyl,
          0x6f7388,
          at(trs(0, 0.6, 0.45 + dz, Math.PI / 2, 0, 0, 0.43, 0.08, 0.43)),
          'smooth',
          0.015,
        );
      b.add(cyl, DK, at(trs(0, 0.6, 0.45, Math.PI / 2, 0, 0, 0.355, 0.06, 0.355)), 'none');
      E(LAV, 0.3, 0.48, 0.45, 0.09, 0.3, 0.14, 'none');
      E(LAV, -0.05, 0.93, 0.45, 0.16, 0.05, 0.1, 'none');
      rod(LAV, [0.24, 0.3, 0.45], [0.24, 0.05, 0.45], 0.02);
      E(LAV, 0.24, 0.16, 0.45, 0.035, 0.05, 0.035, 'none');
      b.add(cyl, LAV, at(trs(0.3, 0.012, 0.5, 0, 0.4, 0, 0.5, 0.02, 0.34)), 'none');
      if (fog) {
        const m = at(trs(0, 1.0, 0.45)).getTranslation(),
          v = at(trs(0.25, 1.9, 0.75))
            .getTranslation()
            .sub(m)
            .normalize();
        fog.push({ x: m.x, y: m.y, z: m.z, dx: v.x, dy: v.y, dz: v.z, rise: 0 });
      }
      return true;
    }
    // A big red button: the lever's pedestal with a sloping yellow top plate in black chevrons, one very large red dome
    // on a dark collar, its clear guard flipped up behind it, a white-on-red plate on the front (the open side, or `rot`).
    case 'redbutton': {
      if (p.type !== 'lever') return false;
      faceOut();
      const c = col ?? 0x6f7f9a,
        RED = 0xe03131,
        P = trs(0, 1.17, 0, -0.35, 0, 0),
        on = (m: pc.Mat4) => at(P.clone().mul(m));
      B(0x3a3554, 0, 0.05, 0, 0.94, 0.1, 0.64);
      B(c, 0, 0.6, 0, 0.9, 1.0, 0.6, 'box');
      B(c, 0, 1.14, 0.13, 0.86, 0.14, 0.3);
      b.add(cube, 0xffd43b, on(trs(0, 0, 0, 0, 0, 0, 0.9, 0.06, 0.66)), 'box', 0.02);
      for (const s of [-1, 1])
        for (let i = -1; i <= 1; i++)
          b.add(
            cube,
            DK,
            on(trs(s * 0.36, 0.034, i * 0.2, 0, s * 0.6, 0, 0.06, 0.012, 0.2)),
            'none',
          );
      b.add(cyl, DK, on(trs(0, 0.06, -0.02, 0, 0, 0, 0.23, 0.07, 0.23)), 'smooth', 0.015);
      b.add(ball, RED, on(trs(0, 0.11, -0.02, 0, 0, 0, 0.2, 0.14, 0.2)), 'smooth', 0.015);
      b.add(ball, 0xff6b6b, on(trs(-0.05, 0.2, -0.06, 0, 0, 0, 0.08, 0.035, 0.08)), 'none');
      b.add(cube, 0xbfe6ff, on(trs(0, 0.25, 0.27, -0.2, 0, 0, 0.52, 0.46, 0.02)), 'box', 0.012);
      B(tone(RED, 0.6), 0, 0.72, -0.306, 0.74, 0.24, 0.012);
      kit?.sign('LOWER BRIDGE', at(trs(0, 0.72, -0.314, 0, Math.PI, 0)), 0.7, 0.2, 0xffffff, RED);
      return true;
    }
    // Logs. A stack: a pyramid of logs lying along the footprint, pale round ends showing, between four stakes, two
    // chains over the top. Or, on a footprint one tile wide and at most three long that is given a `rot`: one fallen
    // trunk, its root plate at one end and a pine's cones lying along the other.
    case 'logs': {
      if (p.type !== 'tank') return false;
      const BK = col !== undefined ? [tone(col, 0.8), tone(col, 0.92)] : [0x7a4f35, 0x8a5a3c],
        END = 0xd9b88a,
        RING = 0xb08a5a;
      if (wid <= T && len <= 3 * T && p.rot !== undefined) {
        const L = len - 0.5;
        b.add(
          cyl,
          BK[0],
          at(trs(0, 0.36, 0.1, Math.PI / 2, 0, 0, 0.35, L - 0.3, 0.35)),
          'smooth',
          0.03,
        );
        E(0x4a3528, 0, 0.55, -L / 2 + 0.22, 0.55, 0.55, 0.2, 'smooth', 0.03);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + 0.4;
          rod(
            0x5a3d28,
            [0, 0.6, -L / 2 + 0.1],
            [Math.cos(a) * 0.62, Math.max(0.05, 0.55 + Math.sin(a) * 0.6), -L / 2 + 0.02],
            0.05,
          );
        }
        for (let i = 0; i < 3; i++)
          b.add(
            cone,
            i === 1 ? 0x3f8f5f : 0x357f55,
            at(
              trs(
                0,
                0.42 + i * 0.02,
                L / 2 - 1.6 + i * 0.55,
                Math.PI / 2,
                0.4 * i,
                0,
                0.75 - i * 0.14,
                1.1,
                0.75 - i * 0.14,
              ),
            ),
            'smooth',
            0.04,
          );
        return true;
      }
      const R = 0.28,
        n0 = Math.max(2, Math.floor((wid - 0.28) / (2 * R))),
        rows = Math.min(5, n0),
        L = len - 0.4,
        dy = R * 1.74;
      for (let r = 0; r < rows; r++)
        for (let i = 0; i < n0 - r; i++) {
          const k = hash2(p.x * 7 + i * 3 + r * 11, p.z * 5 + r * 7 + i),
            x = (i - (n0 - r - 1) / 2) * 2 * R,
            y = R + r * dy,
            li = L - k * 0.3,
            z = (hash2(p.x + i * 5, p.z * 3 + r) - 0.5) * 0.14;
          b.add(
            cyl,
            BK[(i + r) % 2],
            at(trs(x, y, z, Math.PI / 2, 0, 0, R, li, R)),
            'smooth',
            0.025,
          );
          for (const s of [-1, 1]) {
            b.add(
              cyl,
              END,
              at(trs(x, y, z + s * (li / 2 + 0.004), Math.PI / 2, 0, 0, R - 0.04, 0.012, R - 0.04)),
              'none',
            );
            b.add(
              cyl,
              RING,
              at(trs(x, y, z + s * (li / 2 + 0.012), Math.PI / 2, 0, 0, R * 0.5, 0.012, R * 0.5)),
              'none',
            );
            b.add(
              cyl,
              END,
              at(trs(x, y, z + s * (li / 2 + 0.02), Math.PI / 2, 0, 0, R * 0.34, 0.012, R * 0.34)),
              'none',
            );
          }
        }
      const xs = n0 * R + 0.07,
        topY = R + (rows - 1) * dy + R,
        tx = (n0 - rows) * R + 0.05;
      for (const sz of [-1, 1]) {
        for (const sx of [-1, 1])
          B(0x54506e, sx * xs, 1.2, sz * L * 0.3, 0.12, 2.4, 0.12, 'box', 0.015);
        const z = sz * L * 0.3 + 0.2;
        rod(DK, [-xs, 0.9, z], [-tx, topY + 0.02, z], 0.02);
        rod(DK, [-tx, topY + 0.02, z], [tx, topY + 0.02, z], 0.02);
        rod(DK, [tx, topY + 0.02, z], [xs, 0.9, z], 0.02);
      }
      return true;
    }
    // Pell's limo: a long, low white saloon with a strip of black glass, chrome bumpers and a PELL 1 plate, the rear
    // kerb-side door ajar on a lavender seat with a small open gift box on it. (The door stays inside the footprint.)
    case 'limo': {
      if (p.type !== 'car') return false;
      const c = col ?? 0xf2f0f6,
        CHROME = 0xc9cfe0,
        BLACK = 0x1f1a33,
        l = Math.min(len - 0.4, 5.6),
        cl = l * 0.64,
        zc = l * 0.045,
        zd = zc + cl / 2 - 1.25; // the rear door's front edge
      sub = trs(-0.1, 0, 0);
      B(c, 0, 0.65, 0, 1.7, 0.7, l, 'box');
      B(c, 0, 1.17, zc, 1.5, 0.36, cl, 'box');
      B(BLACK, 0, 1.15, zc, 1.52, 0.24, cl - 0.3);
      B(BLACK, 0, 1.15, zc, 1.3, 0.24, cl + 0.02);
      B(CHROME, 0, 0.99, 0, 1.72, 0.03, l * 0.96);
      for (const s of [-1, 1]) {
        B(CHROME, 0, 0.38, s * (l / 2 + 0.02), 1.76, 0.16, 0.12, 'box', 0.02);
        for (const e of [-1, 1]) {
          wheel(DK, s * 0.85, 0.34, e * (l / 2 - 0.9), 0.34, 0.26);
          wheel(CHROME, s * 0.99, 0.34, e * (l / 2 - 0.9), 0.16, 0.02, 'none');
        }
        B(0xfff3a8, s * 0.6, 0.72, -l / 2 - 0.01, 0.3, 0.14, 0.05);
        B(0xff4d5e, s * 0.6, 0.76, l / 2 + 0.01, 0.34, 0.1, 0.05);
      }
      B(CHROME, 0, 0.62, -l / 2 - 0.012, 0.7, 0.2, 0.03);
      for (const s of [-1, 1]) {
        B(CREAM, 0, 0.6, s * (l / 2 + 0.088), 0.5, 0.16, 0.012);
        kit?.sign(
          'PELL 1',
          at(trs(0, 0.6, s * (l / 2 + 0.096), 0, s < 0 ? Math.PI : 0, 0)),
          0.46,
          0.13,
          DK,
          CREAM,
        );
      }
      // The open doorway (kerb side: local +x), the seat and the gift box in it, the door on its front hinge.
      B(DK, 0.856, 0.84, zd + 0.42, 0.012, 0.86, 0.8);
      B(0xc9a8ff, 0.864, 0.66, zd + 0.42, 0.012, 0.22, 0.72);
      B(0xc9a8ff, 0.864, 0.98, zd + 0.68, 0.012, 0.42, 0.2);
      B(0x8f61bd, 0.88, 0.85, zd + 0.3, 0.03, 0.16, 0.2, 'box', 0.01);
      b.add(cube, 0x8f61bd, at(trs(0.88, 0.97, zd + 0.24, 0.5, 0, 0, 0.03, 0.03, 0.2)), 'none');
      B(CREAM, 0.9, 0.84, zd + 0.42, 0.012, 0.08, 0.06);
      const hinge = trs(0.87, 0.86, zd, 0, 0.35, 0);
      b.add(cube, c, at(hinge.clone().mul(trs(0, 0, 0.4, 0, 0, 0, 0.05, 0.72, 0.8))), 'box', 0.02);
      b.add(cube, BLACK, at(hinge.clone().mul(trs(0, 0.26, 0.4, 0, 0, 0, 0.06, 0.2, 0.7))), 'none');
      sub = null;
      return true;
    }
    // A flattened jungle gym: each pillar with the look is one bright tube post, straight to 1.4 m and then bent over
    // its own way; rails sag to the ground between it and its nearest neighbours, with a few bent rungs, and the first
    // post of the group has the slide lying on its side by it. (The pillar's block is more than is drawn.)
    case 'climber': {
      if (p.type !== 'pillar') return false;
      yaw = 0;
      const c = col ?? 0xff8a5c,
        pale = lift(c, 0.3),
        k = hash2(p.x * 5 + 3, p.z * 7 + 1),
        k2 = hash2(p.x * 11 + 1, p.z * 3 + 5),
        mine = (q: Prop) =>
          q !== p && q.look === 'climber' && q.type === 'pillar' && (q.lv ?? 0) === lv0,
        after = (q: Prop) => q.z > p.z || (q.z === p.z && q.x > p.x),
        /** Where a post's tube goes: a stub left in its footing, the length that was pushed over, the end bent to the ground. */
        bend = (q: Prop): [V3, V3, V3] => {
          const h = hash2(q.x * 5 + 3, q.z * 7 + 1),
            a = hash2(q.x * 11 + 1, q.z * 3 + 5) * Math.PI * 2,
            th = ((58 + h * 20) * Math.PI) / 180,
            ox = (q.x - p.x) * T,
            oz = (q.z - p.z) * T,
            r1 = Math.sin(th) * 0.8,
            y1 = 0.38 + Math.cos(th) * 0.8;
          return [
            [ox, 0.38, oz],
            [ox + Math.cos(a) * r1, y1, oz + Math.sin(a) * r1],
            [ox + Math.cos(a) * (r1 + 0.24), y1 - 0.17, oz + Math.sin(a) * (r1 + 0.24)],
          ];
        },
        [p1, p2, p3] = bend(p);
      // The footing torn half out of the ground, the tube kinked over it.
      b.add(
        cyl,
        0x9a98ac,
        at(
          trs(
            0,
            0.05,
            0,
            0.25 * Math.sin(k2 * 6.28),
            0,
            0.25 * Math.cos(k2 * 6.28),
            0.3,
            0.12,
            0.3,
          ),
        ),
        'smooth',
        0.015,
      );
      rod(c, [0, 0, 0], p1, 0.07, 'smooth');
      rod(c, p1, p2, 0.07, 'smooth');
      rod(c, p2, p3, 0.07, 'smooth');
      E(c, p1[0], p1[1], p1[2], 0.078, 0.078, 0.078, 'none');
      E(c, p2[0], p2[1], p2[2], 0.078, 0.078, 0.078, 'none');
      // Rails to the nearest posts, crumpled along the ground; rungs lying where they fell.
      const near = props
        .filter((q) => mine(q) && Math.hypot(q.x - p.x, q.z - p.z) <= 6)
        .sort((a, e) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(e.x - p.x, e.z - p.z))
        .slice(0, 2);
      for (const q of near) {
        if (!after(q)) continue;
        const [q1, q2] = bend(q),
          dx = q1[0],
          dz = q1[2],
          dl = Math.hypot(dx, dz) || 1,
          nx = -dz / dl,
          nz = dx / dl,
          kk = hash2(p.x + q.x * 3, p.z + q.z * 7),
          on = (t: number, o: number, y: number): V3 => [dx * t + nx * o, y, dz * t + nz * o],
          a1 = on(0.28 + kk * 0.1, 0.35, 0.04),
          a2 = on(0.55, -0.2, 0.3),
          a3 = on(0.74, 0.25, 0.04),
          e1 = on(0.4, -0.45, 0.04),
          e2 = on(0.66, -0.3, 0.04);
        const crossing = tie ?? rod;
        crossing(pale, p2, a1, 0.03);
        crossing(pale, a1, a2, 0.03);
        crossing(pale, a2, a3, 0.03);
        crossing(pale, a3, q2, 0.03);
        crossing(pale, p1, e1, 0.03);
        crossing(pale, e1, e2, 0.03);
        crossing(pale, e2, q1, 0.03);
        for (const [t, o, r] of [
          [0.3, 0.1, 0.5],
          [0.5, -0.3, -0.7],
          [0.7, 0.05, 1.3],
        ]) {
          const g = on(t, o, 0.035);
          crossing(
            0xffd43b,
            [g[0] - Math.cos(r) * 0.3, 0.035, g[2] - Math.sin(r) * 0.3],
            [g[0] + Math.cos(r) * 0.3, 0.035 + (t === 0.5 ? 0.22 : 0), g[2] + Math.sin(r) * 0.3],
            0.022,
          );
        }
      }
      if (!props.some((q) => mine(q) && !after(q) && Math.hypot(q.x - p.x, q.z - p.z) <= 6)) {
        // The slide, on its side by the first post.
        const s = trs(0.5, 0, 0, 0, (k - 0.5) * 0.6, 0);
        b.add(
          cube,
          0xffd43b,
          at(s.clone().mul(trs(0, 0.27, 0, 0, 0, 0, 0.06, 0.5, 1.7))),
          'box',
          0.02,
        );
        for (const y of [0.04, 0.5])
          b.add(
            cube,
            0xffd43b,
            at(s.clone().mul(trs(-0.11, y, 0, 0, 0, 0, 0.22, 0.05, 1.7))),
            'box',
            0.015,
          );
      }
      return true;
    }
    // Bed frames off a lorry: a short stack of flat slatted frames slid a little apart on two bearers, the top one
    // tilted, one headboard hoop standing at the end, a strap and a lavender shipping tag. No mattress. Nothing over
    // the bed's 0.85 m (PROP_TOP); a long footprint takes a stack to every 2 m.
    case 'bedframes': {
      if (p.type !== 'bed') return false;
      const PINE = 0xd9b07a,
        SLAT = 0xe8c99a,
        n = Math.max(1, Math.floor(len / 1.95)),
        fw = Math.min(0.95, wid - 0.5);
      for (let j = 0; j < n; j++) {
        const kj = hash2(p.x * 3 + j * 7, p.z * 5 + j),
          cnt = j === 0 ? 3 : 2,
          z0 = (j - (n - 1) / 2) * (len / n);
        sub = trs((kj - 0.5) * 0.3, 0, z0, 0, (kj - 0.5) * 0.12, 0);
        for (const s of [-1, 1]) B(0x8a6a48, 0, 0.05, s * 0.6, fw + 0.2, 0.1, 0.1);
        for (let i = 0; i < cnt; i++) {
          const top = i === cnt - 1,
            f = trs(
              [0, 0.07, -0.05][i],
              0.16 + i * 0.14 + (top ? 0.09 : 0),
              [-0.06, 0.05, -0.02][i],
              0,
              0,
              top ? 0.21 : 0,
            );
          for (const s of [-1, 1]) {
            b.add(
              cube,
              PINE,
              at(f.clone().mul(trs(s * (fw / 2 - 0.04), 0, 0, 0, 0, 0, 0.08, 0.12, 1.84))),
              'box',
              0.012,
            );
            b.add(
              cube,
              PINE,
              at(f.clone().mul(trs(0, 0, s * 0.88, 0, 0, 0, fw - 0.16, 0.12, 0.08))),
              'none',
            );
            b.add(
              cube,
              STEEL,
              at(f.clone().mul(trs(s * (fw / 2 - 0.04), 0, s * 0.88, 0, 0, 0, 0.1, 0.13, 0.1))),
              'none',
            );
            b.add(
              cube,
              STEEL,
              at(f.clone().mul(trs(s * (fw / 2 - 0.04), 0, -s * 0.88, 0, 0, 0, 0.1, 0.13, 0.1))),
              'none',
            );
          }
          for (let q = 0; q < 7; q++)
            b.add(
              cube,
              SLAT,
              at(f.clone().mul(trs(0, 0.03, -0.72 + q * 0.24, 0, 0, 0, fw - 0.16, 0.03, 0.1))),
              'none',
            );
        }
        if (j === 0) {
          for (const s of [-1, 1])
            B(PINE, s * (fw / 2 - 0.02), 0.475, -0.98, 0.07, 0.75, 0.07, 'box', 0.012);
          B(PINE, 0, 0.8, -0.98, fw, 0.1, 0.06, 'box', 0.012);
          B(PINE, 0, 0.5, -0.98, fw - 0.1, 0.06, 0.04);
        }
        B(0xfff1c9, 0, 0.3, 0.4, fw + 0.14, 0.44, 0.05);
        B(0xb79be0, fw / 2 + 0.076, 0.32, 0.4, 0.012, 0.2, 0.2);
        B(0xffffff, fw / 2 + 0.084, 0.32, 0.4, 0.012, 0.04, 0.2);
      }
      sub = null;
      return true;
    }
    // A sofa: low, fat and round-armed, its middle sagging, a lavender Snoozle cushion in one corner and a cream card
    // with three underlinings on the back. One to every two tiles of the bench's length; the back is on the side away
    // from open floor (or `rot`), as the bench's is.
    case 'sofa': {
      if (p.type !== 'bench') return false;
      if (p.rot === undefined) {
        const s = openSide(),
          alongX = p.w >= p.d;
        yaw = (alongX ? Math.PI / 2 : 0) + ((alongX ? s < 0 : s > 0) ? Math.PI : 0);
      }
      const c = col ?? 0xd9a441,
        cu = lift(c, 0.25),
        n = len <= 6.1 ? 1 : Math.round(len / 4),
        L = len / n - 0.6;
      for (let j = 0; j < n; j++) {
        sub = trs(0, 0, (j - (n - 1) / 2) * (len / n));
        for (const sx of [-1, 1])
          for (const sz of [-1, 1]) B(DK, sx * 0.38, 0.03, sz * (L / 2 - 0.16), 0.1, 0.06, 0.1);
        B(c, 0, 0.17, 0, 0.95, 0.24, L, 'box');
        B(0x8a5a2c, -0.48, 0.28, 0, 0.012, 0.03, L - 0.5);
        const nc = Math.max(2, Math.round((L - 0.6) / 1.1)),
          cw = (L - 0.6) / nc;
        for (let i = 0; i < nc; i++) {
          const z = -(L - 0.6) / 2 + (i + 0.5) * cw,
            dip = nc > 2 ? (i > 0 && i < nc - 1 ? 0.07 : 0) : 0.03;
          B(cu, -0.1, 0.35 - dip, z, 0.7, 0.14, cw - 0.04, 'box', 0.02);
          E(cu, -0.1, 0.41 - dip, z, 0.32, 0.045, cw * 0.44, 'none');
          b.add(cube, c, at(trs(0.33, 0.6, z, 0, 0, -0.14, 0.26, 0.6, cw - 0.03)), 'box', 0.025);
        }
        for (const s of [-1, 1]) {
          B(c, 0, 0.3, s * (L / 2 - 0.15), 0.95, 0.36, 0.3, 'box', 0.02);
          b.add(
            cyl,
            c,
            at(trs(0, 0.47, s * (L / 2 - 0.15), 0, 0, Math.PI / 2, 0.19, 0.95, 0.19)),
            'smooth',
            0.025,
          );
        }
        if (j === 0) {
          E(0xb79be0, 0.08, 0.58, L / 2 - 0.52, 0.13, 0.19, 0.2, 'smooth', 0.015);
          B(0xfff6e0, 0.165, 0.74, -L * 0.14, 0.012, 0.2, 0.3);
          for (let i = 0; i < 3; i++) B(DK, 0.157, 0.71 - i * 0.03, -L * 0.14, 0.012, 0.012, 0.22);
        }
      }
      sub = null;
      return true;
    }
    // A coin telescope: the beacon's base (PROP_TOP) in sea-front teal, a steel pedestal, and on a yoke a fat cream tube
    // tilted up a little and aimed along `rot` (0 = +z), its eyepiece at a chibi's eye height; a coin box and a plaque.
    case 'telescope': {
      if (p.type !== 'beacon') return false;
      yaw = p.rot ?? 0;
      const c = col ?? 0x3fb8a8,
        Tm = trs(0, 1.4, 0, -0.175, 0, 0),
        on = (m: pc.Mat4) => at(Tm.clone().mul(m));
      B(c, 0, 0.3, 0, 1.2, 0.6, 1.2, 'box', 0.03);
      C(STEEL, 0, 0.9, 0, 0.16, 0.6, 'smooth', 0.02);
      B(0x54506e, 0, 1.24, 0, 0.36, 0.18, 0.2, 'box', 0.015);
      b.add(
        cyl,
        0xf4f0f8,
        on(trs(0, 0, 0.05, Math.PI / 2, 0, 0, 0.15, 0.75, 0.15)),
        'smooth',
        0.02,
      );
      b.add(cyl, c, on(trs(0, 0, 0.22, Math.PI / 2, 0, 0, 0.157, 0.12, 0.157)), 'none');
      b.add(cyl, DK, on(trs(0, 0, -0.38, Math.PI / 2, 0, 0, 0.06, 0.14, 0.06)), 'smooth', 0.012);
      b.add(cyl, DK, on(trs(0, 0, 0.43, Math.PI / 2, 0, 0, 0.125, 0.012, 0.125)), 'none');
      B(0xffd43b, 0.22, 1.0, 0, 0.2, 0.22, 0.2, 'box', 0.012);
      B(DK, 0.22, 1.06, -0.104, 0.1, 0.02, 0.012);
      B(tone(CREAM, 0.8), 0, 0.36, -0.606, 0.56, 0.26, 0.012);
      kit?.sign(
        'PILLOW POINT 6 MILES',
        at(trs(0, 0.36, -0.614, 0, Math.PI, 0)),
        0.52,
        0.22,
        DK,
        CREAM,
      );
      return true;
    }
    // Lou's mattress: the bed without its bedstead. Two mattresses on the ground, one on the other a little askew, in
    // the cream ticking with lavender and sky stripes of his lorry's load (world.ts, the 'boss' door's heap), and a
    // pillow at the head (low-z or low-x) end. No legs and no gap. To the bed's height (PROP_TOP).
    case 'mattress': {
      if (p.type !== 'bed') return false;
      const TICK = 0xfff3d6,
        mw = wid * 0.6,
        ml = len * 0.9;
      // (The upper one is a little smaller and barely turned, so its ink outline never runs out across the lower's sides.)
      [0xb9a6ee, 0x8fd0ff].forEach((sc, i) => {
        const f = trs(0, 0.2 + i * 0.39, 0, 0, i * 0.03, 0),
          w = mw - i * 0.26,
          l = ml - i * 0.26;
        b.add(
          cube,
          TICK,
          at(f.clone().mul(trs(0, 0, 0, 0, 0, 0, w, 0.38, l))),
          'box',
          i ? 0.02 : 0.035,
        );
        for (let q = 0; q < 5; q++)
          b.add(
            cube,
            sc,
            at(
              f
                .clone()
                .mul(trs(0, 0, -l / 2 + ((q + 0.5) * l) / 5, 0, 0, 0, w + 0.012, 0.392, 0.07)),
            ),
            'none',
          );
      });
      b.add(
        cube,
        0xffffff,
        at(trs(0.06, 0.815, -ml * 0.36, 0, 0.12, 0, mw * 0.55, 0.07, 0.5)),
        'box',
        0.015,
      );
      return true;
    }
    // A tow truck: the lorry's cab with an amber light bar, tool lockers down both sides of a low recovery body, a winch
    // drum across the tail and a raked boom with a pulley, a cable and a hook. The cab is the low-z (low-x) end, or `rot`.
    case 'towtruck': {
      if (p.type !== 'truck') return false;
      const c = col ?? 0xe8a33d,
        w = Math.min(wid - 0.2, 2.5),
        l = len - 0.3,
        HV = 0xf2c230,
        zb = -l / 2 + l * 0.26, // where the body starts
        bl = l / 2 - zb;
      B(DK, 0, 0.62, 0.1, w - 0.5, 0.26, l - 0.3);
      B(tone(c, 0.82), 0, 1.3, -l / 2 + l * 0.13, w * 0.95, 1.8, l * 0.24, 'box');
      B(0xbfe6ff, 0, 1.7, -l / 2 - 0.004, w * 0.8, 0.6, 0.05);
      for (const s of [-1, 1]) {
        B(0xbfe6ff, s * (w * 0.475 + 0.006), 1.7, -l / 2 + l * 0.13, 0.02, 0.5, l * 0.14);
        B(0xfff3a8, s * w * 0.32, 0.8, -l / 2 - 0.012, 0.3, 0.18, 0.05);
        for (const z of [-l * 0.34, l * 0.3]) wheel(DK, s * w * 0.43, 0.45, z, 0.45, 0.3);
      }
      B(0x3a3554, 0, 0.5, -l / 2 - 0.03, w + 0.02, 0.22, 0.14, 'box', 0.02);
      B(DK, 0, 2.24, -l / 2 + l * 0.13, 1.2, 0.08, 0.3);
      B(0xffb300, 0, 2.34, -l / 2 + l * 0.13, 1.1, 0.14, 0.24, 'box', 0.015);
      // Body: a deck, a locker bank each side to 2.2 m with cream RECOVERY plates, a headboard behind the cab.
      B(c, 0, 0.95, zb + bl / 2, w, 0.4, bl, 'box');
      B(tone(c, 0.7), 0, 1.7, zb + 0.08, w, 1.9, 0.16, 'box', 0.02);
      for (const s of [-1, 1]) {
        B(0x54506e, s * (w / 2 - 0.3), 1.68, zb + bl * 0.42, 0.6, 1.06, bl * 0.7, 'box');
        for (let i = 0; i < 2; i++) {
          const z = zb + bl * (0.25 + i * 0.35);
          B(CREAM, s * (w / 2 + 0.008), 1.7, z, 0.012, 0.5, bl * 0.3);
          kit?.sign(
            'RECOVERY',
            at(trs(s * (w / 2 + 0.016), 1.7, z, 0, (s * Math.PI) / 2, 0)),
            bl * 0.27,
            0.22,
            DK,
            CREAM,
          );
        }
      }
      // Winch, boom, pulley, cable and hook; a length of cable lying off the tail.
      b.add(
        cyl,
        0x8f93a8,
        at(trs(0, 1.5, l / 2 - 0.45, 0, 0, Math.PI / 2, 0.35, 1.2, 0.35)),
        'smooth',
        0.025,
      );
      const top: V3 = [0, 2.9, l / 2 - 0.25];
      for (const s of [-1, 1]) {
        bar(HV, [s * 0.5, 2.2, zb + bl * 0.3], [s * 0.12, top[1], top[2]], 0.14, 'box', 0.02);
        for (const t of [0.3, 0.6])
          bar(
            DK,
            [
              s * (0.5 - 0.38 * (t - 0.04)),
              2.2 + 0.7 * (t - 0.04),
              zb + bl * 0.3 + (top[2] - zb - bl * 0.3) * (t - 0.04),
            ],
            [
              s * (0.5 - 0.38 * (t + 0.04)),
              2.2 + 0.7 * (t + 0.04),
              zb + bl * 0.3 + (top[2] - zb - bl * 0.3) * (t + 0.04),
            ],
            0.15,
          );
      }
      wheel(DK, 0, top[1], top[2], 0.16, 0.12);
      rod(DK, [0, 1.8, l / 2 - 0.45], top, 0.025);
      rod(DK, top, [0, 1.55, l / 2 + 0.02], 0.025);
      B(HV, 0, 1.45, l / 2 + 0.02, 0.16, 0.2, 0.1, 'box', 0.012);
      bar(DK, [0, 1.35, l / 2 + 0.02], [0, 1.1, l / 2 + 0.02], 0.06);
      bar(DK, [0, 1.1, l / 2 + 0.02], [0.12, 1.14, l / 2 + 0.02], 0.06);
      rod(DK, [0.4, 0.03, l / 2 - 0.3], [0.6, 0.03, l / 2 + 0.1], 0.025);
      return true;
    }
    // A forklift: a squat truck body with a rounded counterweight behind, a seat under an overhead guard, and a black
    // mast holding a loaded pallet up on its forks, so what the truck type blocks (PROP_TOP) is filled.
    case 'forklift': {
      if (p.type !== 'truck') return false;
      const c = col ?? 0xf2c14e,
        w = Math.min(wid - 0.4, 2.4),
        l = Math.min(len - 0.4, 5.5),
        zm = -l / 2 + 1.7; // the mast
      for (const s of [-1, 1]) {
        wheel(DK, s * (w / 2 - 0.1), 0.3, zm + 0.5, 0.3, 0.3);
        wheel(DK, s * (w / 2 - 0.2), 0.3, l / 2 - 0.6, 0.3, 0.26);
      }
      B(c, 0, 0.85, (zm + l / 2) / 2 + 0.1, w - 0.3, 1.1, l / 2 - zm - 0.3, 'box');
      b.add(
        ball,
        0x54506e,
        at(trs(0, 0.9, l / 2 - 0.5, 0, 0, 0, w / 2 - 0.1, 0.6, 0.5)),
        'smooth',
        0.03,
      );
      B(0x3a3554, 0, 1.5, zm + 1.3, 0.7, 0.2, 0.6, 'box', 0.02);
      B(0x3a3554, 0, 1.8, zm + 1.56, 0.7, 0.6, 0.14, 'box', 0.02);
      rod(DK, [0, 1.4, zm + 0.5], [0, 1.75, zm + 0.75], 0.03);
      for (const s of [-1, 1]) {
        rod(DK, [s * (w / 2 - 0.3), 1.4, zm + 0.35], [s * (w / 2 - 0.3), 2.3, zm + 0.55], 0.04);
        rod(DK, [s * (w / 2 - 0.3), 1.4, l / 2 - 0.9], [s * (w / 2 - 0.3), 2.3, l / 2 - 1.1], 0.04);
        B(DK, s * 0.45, 1.6, zm, 0.14, 3.0, 0.16, 'box', 0.02);
        B(DK, s * 0.5, 1.22, zm - 0.75, 0.14, 0.07, 1.4);
      }
      B(DK, 0, 2.32, (zm + l / 2) / 2 - 0.25, w - 0.5, 0.06, l / 2 - zm - 0.9, 'box', 0.015);
      B(DK, 0, 1.4, zm - 0.1, 1.1, 0.5, 0.06);
      B(0xb5894f, 0, 1.33, zm - 0.8, Math.min(1.6, w - 0.3), 0.14, 1.3, 'box', 0.02);
      for (let i = 0; i < 3; i++)
        B(
          i % 2 ? 0xf2e6c8 : 0xfff6e0,
          (i - 1) * 0.06,
          1.66 + i * 0.52,
          zm - 0.8,
          1.4 - i * 0.1,
          0.5,
          1.2 - i * 0.08,
          'box',
          0.02,
        );
      return true;
    }
    // A shop dummy in pyjamas: a featureless cream figure standing stiff on a round plinth, arms straight at its sides,
    // a nightcap with a pompom, a price tag on the plinth. Rigid and faceless, so it is never taken for a walker.
    case 'mannequin': {
      if (p.type !== 'terminal') return false;
      faceOut();
      const k = hash2(p.x * 5 + 3, p.z * 7 + 1),
        pj = col ?? [0xff8fc8, 0x9fe8d8, 0xffd43b, 0xb197fc, 0x8fd3ff][Math.floor(k * 5)],
        DUM = 0xfff1e0;
      C(0xe8e6f2, 0, 0.15, 0, 0.45, 0.3, 'smooth', 0.025);
      C(0xc9c6d6, 0, 0.31, 0, 0.47, 0.03, 'none');
      for (const s of [-1, 1]) {
        C(pj, s * 0.11, 0.62, 0, 0.085, 0.6, 'smooth', 0.015);
        E(DUM, s * 0.11, 0.35, -0.03, 0.08, 0.05, 0.12, 'smooth', 0.012);
        C(pj, s * 0.3, 1.02, 0, 0.065, 0.56, 'smooth', 0.015);
        E(DUM, s * 0.3, 0.71, 0, 0.06, 0.06, 0.06, 'none');
      }
      B(pj, 0, 1.1, 0, 0.46, 0.5, 0.28, 'box', 0.02);
      for (let i = 0; i < 3; i++)
        E(0xffffff, 0, 1.0 + i * 0.13, -0.145, 0.025, 0.025, 0.012, 'none');
      B(lift(pj, 0.5), 0, 1.33, -0.02, 0.3, 0.06, 0.26);
      E(DUM, 0, 1.52, 0, 0.2, 0.2, 0.2, 'smooth', 0.02);
      b.add(cone, pj, at(trs(0.05, 1.74, 0.02, 0, 0, -0.5, 0.2, 0.34, 0.2)), 'smooth', 0.015);
      E(0xffffff, 0.2, 1.8, 0.02, 0.055, 0.055, 0.055, 'none');
      B(CREAM, 0.2, 0.2, -0.46, 0.18, 0.12, 0.012);
      B(0xe03131, 0.2, 0.2, -0.468, 0.1, 0.03, 0.012);
      return true;
    }
    // The Morning Bell's console: a cream cabinet under a steel top, one big gold lever with a red ball on its right,
    // a round dial, and four battery clamps (two red, two black) on its front. To the terminal's height (PROP_TOP).
    case 'bell': {
      if (p.type !== 'terminal') return false;
      faceOut();
      const c = col ?? 0xfff1c9,
        GOLD = 0xffd43b,
        zf = -0.45;
      B(0x3a3554, 0, 0.05, 0, 1.26, 0.1, 0.86);
      B(c, 0, 0.66, 0, 1.3, 1.12, 0.9, 'box');
      B(STEEL, 0, 1.25, 0, 1.36, 0.07, 0.96, 'box', 0.02);
      b.add(cube, c, at(trs(0, 1.56, 0.2, -0.3, 0, 0, 1.2, 0.62, 0.14)), 'box', 0.025);
      const F = trs(0, 1.56, 0.2, -0.3, 0, 0);
      disc(F, BRASS, -0.25, 0.02, -0.08, 0.2, 0.04, 'smooth');
      disc(F, 0xfff6e0, -0.25, 0.02, -0.105, 0.16, 0.02);
      b.add(
        cube,
        0xff4d5e,
        at(F.clone().mul(trs(-0.22, 0.05, -0.12, 0, 0, -0.7, 0.025, 0.15, 0.012))),
        'none',
      );
      b.add(
        cube,
        GOLD,
        at(F.clone().mul(trs(0.25, 0.02, -0.08, 0, 0, 0, 0.5, 0.2, 0.012))),
        'none',
      );
      B(DK, 0.5, 1.3, -0.1, 0.12, 0.06, 0.3);
      bar(GOLD, [0.5, 1.3, -0.1], [0.5, 1.84, -0.34], 0.07, 'box', 0.012);
      E(0xe03131, 0.5, 1.85, -0.35, 0.08, 0.08, 0.08, 'smooth', 0.012);
      B(DK, 0, 0.75, zf - 0.006, 1.1, 0.4, 0.012);
      [0xe03131, DK, 0xe03131, DK].forEach((bc, i) => {
        const x = -0.39 + i * 0.26;
        disc(ID, STEEL, x, 0.75, zf - 0.02, 0.1, 0.03, 'smooth');
        disc(ID, bc === DK ? 0x54506e : bc, x, 0.75, zf - 0.04, 0.07, 0.04);
        rod(bc === DK ? 0x54506e : bc, [x, 0.72, zf - 0.05], [x + 0.04, 0.3, zf - 0.07], 0.018);
      });
      return true;
    }
    // A beach hut on stilts: the cabin raised half a metre on four corner posts with a cross brace, the gap under its
    // floor open; plank walls in broad stripes of its colour and white, a cream pitched roof with a bargeboard in the
    // colour, a door and three steps on one short end. To the cabin's height (PROP_TOP).
    case 'beachhut': {
      if (p.type !== 'cabin') return false;
      const c = col ?? 0x3fb8a8,
        cw = wid - 0.5,
        cl = len - 0.9,
        zc = 0.3,
        odd = (v: number) => Math.max(3, Math.round(v / 0.4)) | 1, // an odd count: both ends white
        n = odd(cl),
        sw = cl / n;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1])
          B(
            0x8a6a48,
            sx * (cw / 2 - 0.12),
            0.25,
            zc + sz * (cl / 2 - 0.12),
            0.15,
            0.5,
            0.15,
            'box',
            0.012,
          );
        bar(
          0x8a6a48,
          [sx * (cw / 2 - 0.12), 0.06, zc - cl / 2 + 0.12],
          [sx * (cw / 2 - 0.12), 0.46, zc + cl / 2 - 0.12],
          0.07,
        );
      }
      B(0x8a6a48, 0, 0.55, zc, cw + 0.06, 0.1, cl + 0.06, 'box', 0.02);
      B(0xffffff, 0, 1.3, zc, cw, 1.4, cl, 'box');
      for (let i = 1; i < n; i += 2)
        B(c, 0, 1.3, zc - cl / 2 + (i + 0.5) * sw, cw + 0.024, 1.4, sw);
      for (let i = 1, m = odd(cw); i < m; i += 2)
        B(c, -cw / 2 + ((i + 0.5) * cw) / m, 1.3, zc, cw / m, 1.4, cl + 0.024);
      b.add(prism, 0xfff6e0, at(trs(0, 2.3, zc, 0, 0, 0, cw + 0.4, 0.6, cl + 0.3)), 'box', 0.035);
      for (const s of [-1, 1])
        for (const e of [-1, 1])
          bar(
            c,
            [e * (cw / 2 + 0.2), 2.0, zc + s * (cl / 2 + 0.16)],
            [0, 2.6, zc + s * (cl / 2 + 0.16)],
            0.08,
          );
      B(tone(c, 0.6), 0, 1.35, zc - cl / 2 - 0.02, 0.7, 1.5, 0.03);
      B(0xffd43b, 0.24, 1.3, zc - cl / 2 - 0.04, 0.06, 0.06, 0.03);
      for (let i = 0; i < 3; i++)
        B(
          0x8a6a48,
          0,
          0.12 + i * 0.16,
          zc - cl / 2 - 0.62 + i * 0.22,
          0.9,
          0.06,
          0.24,
          'box',
          0.012,
        );
      return true;
    }
    case 'float': {
      // Pastel-skirted Snoozle parade float: deck, scalloped rose bunting, driver booth, arch & giant mascot sheep.
      const w = Math.min(wid - 0.15, 2.8),
        l = Math.max(2.0, len - 0.2),
        deckC = col ?? 0xffd6e3;
      // Undercarriage & 4 parade tires
      B(DK, 0, 0.28, 0, w - 0.4, 0.24, l - 0.4, 'box');
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) wheel(DK, sx * (w * 0.44), 0.36, sz * (l * 0.32), 0.36, 0.24);
      // Skirted float chassis & cream trim band
      B(deckC, 0, 0.8, 0, w, 0.85, l, 'box');
      B(0xfff3b0, 0, 1.25, 0, w + 0.06, 0.12, l + 0.06, 'box');
      // Scalloped rose bunting panels along both flanks (proud by 0.03m)
      for (const sx of [-1, 1]) {
        const n = Math.max(3, Math.floor(l / 1.1));
        for (let i = 0; i < n; i++) {
          const z = -l / 2 + ((i + 0.5) / n) * l;
          E(0xf08fb2, sx * (w / 2 + 0.04), 0.78, z, 0.06, 0.28, (l / n) * 0.44, 'none');
          lit(ball, 0xfff3b0, trs(sx * (w / 2 + 0.06), 1.18, z, 0, 0, 0, 0.065, 0.065, 0.065));
        }
      }
      // Forward driver booth & canopy (-Z)
      B(0x2bb3c2, 0, 1.72, -l * 0.28, w * 0.72, 0.85, Math.min(1.8, l * 0.32), 'box');
      B(DK, 0, 1.78, -l * 0.28 - Math.min(0.9, l * 0.16) - 0.02, w * 0.56, 0.46, 0.04, 'none');
      // Pastel star arch over center
      for (const sx of [-1, 1]) {
        B(0xf08fb2, sx * (w * 0.42), 2.0, -0.2, 0.14, 1.4, 0.14, 'box');
        lit(ball, 0xffd43b, trs(sx * (w * 0.42), 2.72, -0.2, 0, 0, 0, 0.11, 0.11, 0.11));
      }
      B(0xfff3b0, 0, 2.68, -0.2, w * 0.92, 0.18, 0.18, 'box');
      // Giant Snoozle sheep mascot sculpture on the rear deck (+Z)
      const sz = l * 0.18;
      E(0xf4f0ff, 0, 1.82, sz, 0.72, 0.58, 0.82, 'smooth');
      E(0xf4f0ff, -0.45, 1.88, sz - 0.18, 0.42, 0.38, 0.42, 'smooth');
      E(0xf4f0ff, 0.45, 1.88, sz - 0.18, 0.42, 0.38, 0.42, 'smooth');
      E(0xcdb8ff, 0, 2.38, sz - 0.38, 0.42, 0.38, 0.4, 'smooth');
      E(0xf4f0ff, 0, 2.58, sz - 0.25, 0.44, 0.26, 0.4, 'smooth');
      for (const sx of [-1, 1]) {
        E(0xf7b2d9, sx * 0.46, 2.38, sz - 0.38, 0.22, 0.09, 0.12, 'smooth');
        E(0x8f61bd, sx * 0.14, 2.42, sz - 0.74, 0.09, 0.04, 0.04, 'none');
      }
      halo(0, 2.7, -0.2, 2.4, 0xfff3b0, night * 0.6 + 0.25);
      return true;
    }
    case 'lifeguard': {
      // Boardwalk lifeguard watch cabin: axes matched to faceOut() (local X along width, -Z front).
      // On an elevated playable tower deck (lv >= 1), sits flush as a full watch booth (no double stilts);
      // on ground sand (lv === 0), stands on short timber stilts with front steps.
      if (p.type !== 'cabin') return false;
      faceOut();
      const rotY = p.rot !== undefined ? Math.abs(Math.sin(p.rot)) > 0.5 : p.d > p.w;
      const fx = (rotY ? p.d : p.w) * T,
        fz = (rotY ? p.w : p.d) * T;
      const w = Math.min(fx - 0.16, 5.8),
        l = Math.min(fz - 0.16, 4.0);
      const elevated = lv0 >= 1;
      const cw = w * (elevated ? 0.86 : 0.78),
        cl = l * (elevated ? 0.72 : 0.62),
        cz = l * (elevated ? 0.08 : 0.14);
      const cabBase = elevated ? 0.14 : 1.2;
      const cabH = elevated ? 2.08 : 1.32;
      const cabMid = cabBase + cabH / 2;
      if (elevated) {
        // Flush timber sill & front lookout porch apron
        B(0x8a5a3c, 0, 0.07, 0, w * 0.94, 0.14, l * 0.92, 'box');
        // Porch railing along the front apron (-Z)
        for (const sx of [-1, 1])
          B(0xf4dfb4, sx * (w * 0.44), 0.56, -l * 0.42, 0.1, 0.84, 0.1, 'box');
        B(0xf4dfb4, 0, 0.96, -l * 0.42, w * 0.9, 0.09, 0.09, 'box');
      } else {
        // Solid timber base locker + protruding corner pilings + front beach steps (-Z)
        B(0x8a5a3c, 0, 0.55, 0.15, w - 0.5, 1.1, l - 0.7, 'box');
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            B(0x5a3a24, sx * (w * 0.44), 0.62, sz * (l * 0.44), 0.22, 1.24, 0.22, 'box');
        B(0xc89d6c, 0, 1.16, 0, w, 0.14, l, 'box');
        for (let i = 0; i < 4; i++)
          B(0xb08456, 0, 0.16 + i * 0.25, -l / 2 - 0.45 + i * 0.15, w * 0.52, 0.12, 0.32, 'box');
        for (const sx of [-1, 1])
          B(0xf4dfb4, sx * (w * 0.44), 1.6, -l * 0.36, 0.1, 0.76, 0.1, 'box');
        B(0xf4dfb4, 0, 1.94, -l * 0.45, w * 0.9, 0.09, 0.09, 'box');
      }
      // Cream clapboard watch cabin + wraparound dark-tinted observation windows + coastal-teal hipped roof
      B(0xf4dfb4, 0, cabMid, cz, cw, cabH, cl, 'box');
      const bandYs = elevated ? [0.55, 0.95, 1.35, 1.85] : [1.45, 1.85, 2.25];
      for (const y of bandYs) B(0xd8c094, 0, y, cz, cw + 0.04, 0.05, cl + 0.04, 'none');
      const winY = cabBase + cabH * 0.62,
        winH = elevated ? 0.68 : 0.48;
      // Front lookout window + pale sky glint + mullions
      B(0x1f2842, 0, winY, cz - cl / 2 - 0.02, cw * 0.76, winH, 0.04, 'none');
      B(
        0x7ec8e3,
        0,
        winY + winH * 0.24,
        cz - cl / 2 - 0.045,
        cw * 0.72,
        winH * 0.24,
        0.015,
        'none',
      );
      B(0xfff3b0, 0, winY - winH / 2 - 0.04, cz - cl / 2 - 0.04, cw * 0.82, 0.07, 0.08, 'none');
      for (const sx of [-1, 1]) {
        B(0x1f2842, sx * (cw / 2 + 0.02), winY, cz, 0.04, winH, cl * 0.62, 'none');
        B(
          0x7ec8e3,
          sx * (cw / 2 + 0.045),
          winY + winH * 0.24,
          cz,
          0.015,
          winH * 0.24,
          cl * 0.58,
          'none',
        );
      }
      // Coastal-teal hipped overhang roof (within PROP_TOP.cabin = 2.62 m when elevated)
      const roofY = cabBase + cabH + 0.12;
      B(
        0x2bb3c2,
        0,
        roofY,
        cz - (elevated ? 0.2 : 0.08),
        cw + 0.55,
        0.2,
        cl + (elevated ? 0.85 : 0.55),
        'box',
      );
      B(
        0x1f8c99,
        0,
        roofY + 0.18,
        cz - (elevated ? 0.14 : 0.08),
        cw * 0.74,
        0.18,
        cl * 0.74,
        'box',
      );
      // Coral-red rescue ring buoy + torpedo buoy + "01" station plate on front wall
      const frontZ = cz - cl / 2 - 0.06,
        badgeY = elevated ? 0.82 : 1.65;
      b.add(
        ring(0.14, 0.28, 14),
        0xff5a5a,
        at(trs(cw * 0.34, badgeY, frontZ, Math.PI / 2, 0, 0)),
        'none',
      );
      b.add(
        ring(0.14, 0.285, 14),
        0xfff8f4,
        at(trs(cw * 0.34, badgeY, frontZ - 0.012, Math.PI / 2, 0, 0, 0.35, 1, 0.35)),
        'none',
      );
      // Orange-red torpedo rescue buoy slung diagonally on left-front porch
      b.add(
        cyl,
        0xff5a5a,
        at(trs(-cw * 0.36, badgeY, frontZ - 0.03, 0, 0, 0.42, 0.08, 0.62, 0.08)),
        'smooth',
        0.015,
      );
      kit?.sign(
        '01',
        at(trs(-cw * 0.08, badgeY + 0.04, frontZ + 0.01, 0, Math.PI, 0)),
        0.58,
        0.36,
        0x1a1226,
        0xfff3b0,
      );
      return true;
    }
    case 'bilgepump': {
      // Heavy industrial marine bilge pump on a 1x1 'gen' (<= 1.4 m): cast-iron volute drum, finned motor,
      // flanged cyan pipes with red gate valves, brass pressure dial & amber strobe beacon.
      if (p.type !== 'gen') return false;
      faceOut();
      const TEAL = 0x2b6e78,
        CYAN = 0x2bb3c2,
        RED = 0xe8413c;
      // Steel sump skid + hazard base band
      B(0x3a3554, 0, 0.07, 0, 1.56, 0.14, 1.36, 'box', 0.025);
      B(0xffd43b, 0, 0.08, -0.695, 1.44, 0.09, 0.02, 'none');
      for (let i = -2; i <= 2; i++) B(DK, i * 0.28, 0.08, -0.71, 0.11, 0.09, 0.015, 'none');
      // Centrifugal volute pump drum (left) + bolted flange ring
      b.add(
        cyl,
        TEAL,
        at(trs(-0.24, 0.56, 0.06, Math.PI / 2, 0, 0, 0.4, 0.54, 0.4)),
        'smooth',
        0.025,
      );
      b.add(
        cyl,
        0x1e4d6b,
        at(trs(-0.24, 0.56, -0.22, Math.PI / 2, 0, 0, 0.43, 0.07, 0.43)),
        'none',
      );
      b.add(cyl, 0x1e4d6b, at(trs(-0.24, 0.56, 0.34, Math.PI / 2, 0, 0, 0.43, 0.07, 0.43)), 'none');
      // Finned electric impeller motor (right) coupled to volute
      b.add(
        cyl,
        STEEL,
        at(trs(0.38, 0.5, 0.06, 0, 0, Math.PI / 2, 0.25, 0.62, 0.25)),
        'smooth',
        0.02,
      );
      for (const fx of [0.16, 0.29, 0.42, 0.55])
        b.add(cyl, 0x54506e, at(trs(fx, 0.5, 0.06, 0, 0, Math.PI / 2, 0.275, 0.04, 0.275)), 'none');
      // Swept intake & discharge pipes + flanges + twin red handwheel gate valves
      for (const [px, pz] of [
        [-0.44, -0.18],
        [-0.04, 0.28],
      ] as const) {
        C(CYAN, px, 0.88, pz, 0.11, 0.56, 'smooth', 0.02);
        C(0x54506e, px, 1.06, pz, 0.15, 0.06, 'none');
        C(0x54506e, px, 1.18, pz, 0.03, 0.14, 'none');
        b.add(ring(0.08, 0.16, 12), RED, at(trs(px, 1.25, pz)), 'none');
        B(RED, px, 1.25, pz, 0.28, 0.03, 0.03, 'none');
      }
      // Discharge header bar linking the risers
      b.add(
        cyl,
        CYAN,
        at(trs(-0.24, 0.96, 0.06, 0, 0, Math.PI / 2, 0.09, 0.56, 0.09)),
        'smooth',
        0.015,
      );
      // Front pressure control console + brass dial + glowing cyan status strip
      B(0x54506e, 0.36, 0.86, -0.44, 0.56, 0.52, 0.26, 'box', 0.02);
      disc(ID, BRASS, 0.22, 0.94, -0.585, 0.11, 0.03, 'smooth');
      disc(ID, CREAM, 0.22, 0.94, -0.602, 0.085, 0.015);
      b.add(cube, RED, at(trs(0.24, 0.96, -0.614, 0, 0, -0.65, 0.018, 0.08, 0.01)), 'none');
      lit(cube, 0x4fd4f0, trs(0.49, 0.94, -0.58, 0, 0, 0, 0.16, 0.14, 0.02));
      // Top amber warning strobe beacon
      C(DK, -0.24, 1.12, 0.06, 0.11, 0.08, 'none');
      lit(ball, 0xffa94d, trs(-0.24, 1.24, 0.06, 0, 0, 0, 0.1, 0.12, 0.1));
      const bp = at(trs(-0.24, 1.32, 0.06)).getTranslation();
      kit?.blink(bp.x, bp.y, bp.z, 1.4, 0xffa94d);
      return true;
    }
    case 'stilt': {
      // Round creosote timber piling stilt on 'pillar' (Lifeguard Tower corners on beach sand):
      // no parking-garage yellow stripes; timber column, iron bolting collars, sand mound & deck capital.
      if (p.type !== 'pillar') return false;
      const ph = STOREY - 0.02;
      const rPost = Math.min(0.32, wid * 0.22);
      // Sand mound collar around piling foot
      C(0xe8d098, 0, 0.08, 0, rPost + 0.24, 0.16, 'smooth', 0.015);
      // Weathered dark base + creosote timber column
      C(0x4e3826, 0, 0.36, 0, rPost + 0.02, 0.72, 'none');
      C(0x6b4f35, 0, ph / 2, 0, rPost, ph - 0.04, 'smooth', 0.025);
      // Dark iron bolting bands
      for (const by of [1.25, ph - 0.48]) C(DK, 0, by, 0, rPost + 0.03, 0.12, 'none');
      // Heavy timber capital bracket supporting the slab underside above
      B(0x5a3e28, 0, ph - 0.16, 0, rPost * 2.7, 0.28, rPost * 2.7, 'box', 0.02);
      return true;
    }
    case 'tankreef': {
      // Recessed Aquarium Shark Tunnel reef assembly on 'rock' inside F.WATER tank bays:
      // seabed boulders, pastel coral heads, tall swaying kelp blades, hovering shark/manta silhouette & cyan caustic glow.
      if (p.type !== 'rock') return false;
      const h1 = hash2(p.x * 13 + 7, p.z * 17 + 3),
        h2 = hash2(p.x * 29 + 5, p.z * 11 + 19),
        CORALS = [0xff8fa3, 0xffd43b, 0x2bb3c2, 0xf08fb2, 0xffa94d];
      // Deep seabed boulders rooted down below WATER_Y (-0.24 m)
      E(0x1f3f58, 0, 0.18, 0, wid * 0.42, 0.48, len * 0.42, 'smooth', 0.03);
      E(
        0x28516e,
        (h1 - 0.5) * 0.5,
        0.36,
        (h2 - 0.5) * 0.5,
        wid * 0.28,
        0.42,
        len * 0.28,
        'smooth',
        0.025,
      );
      // Vibrant coral heads atop the reef rocks
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + h1 * 4,
          rad = 0.32 + hash2(p.x + i * 5, p.z + i * 3) * 0.32,
          cc = CORALS[Math.floor(hash2(p.x * 3 + i, p.z * 7 + i) * CORALS.length)];
        if (i % 2 === 0)
          E(
            cc,
            Math.cos(a) * rad,
            0.68 + (i % 3) * 0.14,
            Math.sin(a) * rad,
            0.24,
            0.22 + (i === 0 ? 0.12 : 0),
            0.24,
            'smooth',
            0.02,
          );
        else
          b.add(
            cone,
            cc,
            at(trs(Math.cos(a) * rad, 0.85, Math.sin(a) * rad, 0.12, a, -0.1, 0.16, 0.65, 0.16)),
            'smooth',
            0.015,
          );
      }
      // Tall kelp blades framing the tank depth
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + h2 * 5,
          rad = 0.42 + (i % 2) * 0.24,
          kh = 1.85 + hash2(p.x + i * 11, p.z + i * 7) * 1.15;
        b.add(
          cube,
          i % 2 ? 0x1f7a72 : 0x2a9d8f,
          at(
            trs(
              Math.cos(a) * rad,
              0.25 + kh / 2,
              Math.sin(a) * rad,
              0.08 * Math.sin(a),
              a,
              0.1 * Math.cos(a),
              0.14,
              kh,
              0.03,
            ),
          ),
          'none',
        );
      }
      // Suspended marine silhouette (reef shark or manta ray) cruising mid-tank at y = 2.2..2.9 m
      const sy = 2.25 + h1 * 0.65,
        syaw = h2 * Math.PI * 2;
      const sf = (m: pc.Mat4) => at(trs(0, sy, 0, 0, syaw, 0).mul(m));
      if (h1 < 0.55) {
        // Reef shark silhouette: sleek navy torpedo body, pale underbelly, dorsal, pectoral & tail fins
        b.add(ball, 0x18304d, sf(trs(0, 0, 0, 0, 0, 0, 0.22, 0.2, 0.92)), 'smooth', 0.02);
        b.add(ball, 0x7ec8e3, sf(trs(0, -0.09, 0.04, 0, 0, 0, 0.17, 0.12, 0.72)), 'none');
        b.add(cone, 0x18304d, sf(trs(0, 0.28, -0.05, -0.32, 0, 0, 0.06, 0.36, 0.18)), 'none');
        for (const sx of [-1, 1])
          b.add(
            cube,
            0x18304d,
            sf(trs(sx * 0.32, -0.06, -0.1, 0, sx * -0.4, sx * -0.25, 0.42, 0.04, 0.2)),
            'none',
          );
        b.add(cone, 0x18304d, sf(trs(0, 0.12, 0.96, 0.45, 0, 0, 0.04, 0.44, 0.16)), 'none');
      } else {
        // Gliding manta ray silhouette: broad diamond wings, pale underside, whip tail
        b.add(ball, 0x18304d, sf(trs(0, 0, 0, 0, 0, 0, 0.85, 0.09, 0.56)), 'smooth', 0.02);
        b.add(ball, 0x8fd3ff, sf(trs(0, -0.05, 0.02, 0, 0, 0, 0.65, 0.06, 0.42)), 'none');
        b.add(
          cyl,
          0x18304d,
          sf(trs(0, -0.02, 0.82, Math.PI / 2, 0, 0, 0.025, 0.78, 0.025)),
          'none',
        );
      }
      // Overhead cyan caustic bar + blue tank glow halo
      lit(cube, 0x4fd4f0, trs(0, 3.55, 0, 0, 0, 0, wid * 0.65, 0.08, len * 0.65));
      halo(0, 1.85, 0, 3.2, 0x4fd4f0, 0.72);
      return true;
    }
    case 'carousel': {
      // Tiered cream/rose carousel platform, fluted center column, miniature Snoozle figures on brass poles, circus canopy.
      const R = Math.min(wid, len) * 0.48;
      C(0xfff3b0, 0, 0.14, 0, R, 0.28, 'smooth');
      C(0xf08fb2, 0, 0.34, 0, R * 0.92, 0.16, 'smooth');
      // Fluted central core column
      C(0xf4f0ff, 0, 1.9, 0, Math.max(0.45, R * 0.24), 3.1, 'smooth');
      C(0xf08fb2, 0, 0.75, 0, Math.max(0.52, R * 0.28), 0.35, 'smooth');
      C(0xffd43b, 0, 3.15, 0, Math.max(0.52, R * 0.28), 0.24, 'smooth');
      // 6 (or 10 on large hero carousels) brass poles with alternating miniature sheep & yellow ducks
      const count = R > 4 ? 10 : 6,
        pr = R * 0.72;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2,
          px = Math.cos(a) * pr,
          pz = Math.sin(a) * pr,
          bob = (i % 2) * 0.24;
        rod(BRASS, [px, 0.42, pz], [px, 3.35, pz], 0.045, 'smooth');
        if (i % 2 === 0) {
          E(0xf4f0ff, px, 1.25 + bob, pz, 0.3, 0.24, 0.38, 'smooth');
          E(0xcdb8ff, px, 1.56 + bob, pz - 0.22, 0.18, 0.18, 0.18, 'smooth');
        } else {
          E(0xffd43b, px, 1.25 + bob, pz, 0.28, 0.22, 0.36, 'smooth');
          E(0xff7a1a, px, 1.48 + bob, pz - 0.32, 0.14, 0.07, 0.14, 'none');
        }
      }
      // Scalloped tent canopy & marquee lights
      C(0xf08fb2, 0, 3.45, 0, R * 0.98, 0.32, 'smooth');
      b.add(cone, 0xfff3b0, at(trs(0, 4.15, 0, 0, 0, 0, R * 1.02, 1.15, R * 1.02)), 'smooth', 0.02);
      b.add(
        cone,
        0xf08fb2,
        at(trs(0, 4.25, 0, 0, Math.PI / 6, 0, R * 0.72, 1.05, R * 0.72)),
        'none',
      );
      C(0xffd43b, 0, 4.95, 0, 0.12, 0.5, 'smooth');
      const bulbs = R > 4 ? 12 : 8;
      for (let i = 0; i < bulbs; i++) {
        const a = (i / bulbs) * Math.PI * 2;
        lit(
          ball,
          i % 2 ? 0xfff3b0 : 0xffd6e3,
          trs(Math.cos(a) * R * 0.95, 3.46, Math.sin(a) * R * 0.95, 0, 0, 0, 0.09, 0.09, 0.09),
        );
      }
      halo(0, 3.6, 0, R * 1.4, 0xffd6e3, night * 0.6 + 0.3);
      return true;
    }
    case 'mirror': {
      // Opaque framed silver-blue funhouse mirror panel with diagonal white sheen and pink/gold marquee crest.
      const w = Math.max(0.5, wid - 0.08),
        l = Math.max(0.8, len - 0.08);
      // Solid opaque core & gilt border
      B(0x2e2166, 0, 1.18, 0, w, 2.36, l, 'box');
      B(0xffd43b, 0, 2.42, 0, w + 0.08, 0.18, l + 0.08, 'box');
      B(0xf08fb2, 0, 0.14, 0, w + 0.08, 0.28, l + 0.08, 'box');
      // Mirror panels & crisp diagonal reflection sheen on long faces
      const alongZ = len >= wid;
      if (alongZ) {
        for (const sx of [-1, 1]) {
          B(0xcfe8f2, sx * (w / 2 + 0.02), 1.28, 0, 0.04, 1.92, l - 0.28, 'none');
          b.add(
            cube,
            0xffffff,
            at(trs(sx * (w / 2 + 0.045), 1.32, 0, 0.55, 0, 0, 0.02, 1.5, 0.14)),
            'none',
          );
          for (const sz of [-1, 1])
            B(0xf08fb2, sx * (w / 2 + 0.02), 1.28, sz * (l * 0.44), 0.12, 2.1, 0.14, 'box');
        }
        for (let i = 0; i < 3; i++) {
          const z = (i - 1) * (l * 0.34);
          lit(ball, 0xfff3b0, trs(0, 2.58, z, 0, 0, 0, 0.09, 0.09, 0.09));
        }
      } else {
        for (const sz of [-1, 1]) {
          B(0xcfe8f2, 0, 1.28, sz * (l / 2 + 0.02), w - 0.28, 1.92, 0.04, 'none');
          b.add(
            cube,
            0xffffff,
            at(trs(0, 1.32, sz * (l / 2 + 0.045), 0, 0, 0.55, 0.14, 1.5, 0.02)),
            'none',
          );
          for (const sx of [-1, 1])
            B(0xf08fb2, sx * (w * 0.44), 1.28, sz * (l / 2 + 0.02), 0.14, 2.1, 0.12, 'box');
        }
        for (let i = 0; i < 3; i++) {
          const x = (i - 1) * (w * 0.34);
          lit(ball, 0xfff3b0, trs(x, 2.58, 0, 0, 0, 0, 0.09, 0.09, 0.09));
        }
      }
      return true;
    }
    case 'ferris': {
      // Monumental Dream Wheel A-frame support tower & boarding deck (wheel & gondolas animate in setpieces.ts).
      const hubH = 10.5,
        spanX = Math.min(1.95, Math.max(1.55, wid * 0.42)),
        spanZ = Math.max(1.8, len * 0.42);
      // Boarding gantry base & safety railings
      B(0xc89d6c, 0, 0.2, 0, wid * 0.92, 0.4, len * 0.92, 'box');
      B(0xf08fb2, 0, 0.46, 0, wid * 0.86, 0.12, len * 0.86, 'box');
      // Twin splayed A-frame trusses straddling the wheel plane (axle along local X, wheel rotates in local Z-Y)
      for (const sx of [-1, 1]) {
        const tx = sx * spanX;
        rod(0x2bb3c2, [tx, 0.4, -spanZ], [tx, hubH, 0], 0.2, 'smooth');
        rod(0x2bb3c2, [tx, 0.4, spanZ], [tx, hubH, 0], 0.2, 'smooth');
        // Horizontal cross-ties & gold accent bulbs
        for (const q of [0.35, 0.68])
          rod(
            0xfff3b0,
            [tx, 0.4 + (hubH - 0.4) * q, -spanZ * (1 - q)],
            [tx, 0.4 + (hubH - 0.4) * q, spanZ * (1 - q)],
            0.11,
            'smooth',
          );
        C(0xffd43b, tx, hubH, 0, 0.44, 0.36, 'smooth');
        lit(ball, 0xfff3b0, trs(tx, hubH, 0, 0, 0, 0, 0.24, 0.24, 0.24));
      }
      // Horizontal axle drum spanning between the two A-frames
      wheel(STEEL, 0, hubH, 0, 0.26, spanX * 2.15);
      halo(0, hubH, 0, 3.2, 0xffd6e3, night * 0.6 + 0.3);
      return true;
    }
    case 'highstriker': {
      // Padded carnival striker pad + rubber mallet + tall slender gilt/teal column + graduated score pips + brass bell.
      C(0xe8413c, 0, 0.18, 0, 0.68, 0.36, 'smooth');
      C(0xfff3b0, 0, 0.39, 0, 0.56, 0.08, 'smooth');
      C(DK, 0, 0.44, -0.34, 0.22, 0.06, 'smooth');
      // Mallet resting beside the striker pad
      rod(0x8a5a3c, [-0.52, 0.45, -0.35], [-0.42, 0.45, 0.25], 0.035, 'smooth');
      wheel(0xf08fb2, -0.53, 0.45, -0.38, 0.12, 0.24);
      // Tall slender tower column + graduated neon score pips + crown bell
      B(0x2bb3c2, 0, 2.45, 0.12, 0.26, 4.3, 0.18, 'box');
      B(0xffd43b, 0, 2.45, 0.02, 0.12, 4.1, 0.04, 'none');
      for (let i = 0; i < 7; i++)
        lit(
          ball,
          i > 4 ? 0xf08fb2 : 0xfff3b0,
          trs(0, 0.9 + i * 0.52, -0.02, 0, 0, 0, 0.065, 0.065, 0.065),
        );
      // Crown brass bell
      C(0xffd43b, 0, 4.72, 0.06, 0.26, 0.3, 'smooth');
      E(0xffe066, 0, 4.9, 0.06, 0.16, 0.14, 0.16, 'smooth');
      halo(0, 4.75, 0.06, 1.4, 0xffd43b, night * 0.6 + 0.35);
      return true;
    }
    case 'tanker13': {
      // Coast-line Dreamwell rail tank car (Tanker 13): rail sleepers/tracks, steel bogies, lavender tank, "NO. 13" sign.
      const R = Math.min(wid / 2 - 0.15, 1.3),
        cy = 0.75 + R,
        tl = Math.max(2.2, len - 0.6);
      // Rails & wooden sleepers
      for (let z = -len / 2 + 0.35; z <= len / 2 - 0.3; z += 0.7)
        B(0x6b452e, 0, 0.05, z, wid * 0.86, 0.1, 0.22, 'box');
      for (const sx of [-1, 1]) B(STEEL, sx * 0.72, 0.13, 0, 0.1, 0.08, len, 'box');
      // Steel chassis bolster, bogies & flanged rail wheels
      B(DK, 0, 0.62, 0, wid * 0.68, 0.22, len - 0.4, 'box');
      for (const sz of [-1, 1]) {
        const bz = sz * (len * 0.34);
        B(DK, 0, 0.45, bz, wid * 0.74, 0.22, 1.4, 'box');
        for (const dz of [-0.42, 0.42])
          for (const sx of [-1, 1]) wheel(STEEL, sx * 0.74, 0.38, bz + dz, 0.32, 0.14);
        B(0x54506e, 0, 0.62, sz * (len * 0.48), 0.34, 0.22, 0.34, 'box'); // coupler pocket
      }
      // Massive lavender-and-slate cylindrical tank + end domes + saddle straps
      const tankC = col ?? 0xb9a6ee;
      b.add(cyl, tankC, at(trs(0, cy, 0, Math.PI / 2, 0, 0, R, tl, R)), 'smooth', 0.025);
      for (const sz of [-1, 1]) E(tankC, 0, cy, sz * (tl / 2), R, R, R * 0.38, 'smooth');
      for (const sz of [-1, 0, 1])
        b.add(
          cyl,
          DK,
          at(trs(0, cy, sz * tl * 0.3, Math.PI / 2, 0, 0, R + 0.03, 0.16, R + 0.03)),
          'none',
        );
      // Cream-gold hazard band along sides & rooftop catwalk + hatch dome
      for (const sx of [-1, 1])
        B(0xffd43b, sx * (R + 0.03), cy - 0.12, 0, 0.04, 0.18, tl * 0.82, 'none');
      B(STEEL, 0, cy + R + 0.05, 0, 0.65, 0.06, tl * 0.65, 'box');
      C(DK, 0, cy + R + 0.12, 0, 0.36, 0.16, 'smooth');
      for (const sx of [-1, 1])
        kit?.sign(
          'NO. 13',
          at(trs(sx * (R + 0.05), cy + 0.14, 0, 0, sx > 0 ? Math.PI / 2 : -Math.PI / 2, 0)),
          1.35,
          0.48,
          0x1a1226,
          0xfff3b0,
        );
      return true;
    }
    case 'monorail': {
      // Streamlined boardwalk-teal & cream Snoozeland monorail tram on elevated guideway beam.
      const w = Math.min(wid - 0.2, 2.55),
        l = Math.max(2.6, len - 0.25),
        hullC = col ?? 0x2bb3c2;
      // Concrete guideway beam underneath
      B(0xaeb7c6, 0, 0.3, 0, w * 0.56, 0.6, len, 'box');
      // Aerodynamic main carriage & cream roof crown (PROP_TOP.bus = 2.8m)
      B(hullC, 0, 1.5, 0, w, 1.8, l - 0.6, 'box');
      B(0xfff3b0, 0, 2.52, 0, w - 0.18, 0.32, l - 0.8, 'box');
      // Tapered front & rear noses
      for (const sz of [-1, 1]) {
        const nz = sz * (l / 2 - 0.25);
        B(hullC, 0, 1.38, nz, w * 0.88, 1.5, 0.55, 'box');
        B(DK, 0, 1.85, nz + sz * 0.29, w * 0.72, 0.54, 0.05, 'none');
      }
      // Twin front headlamps (-Z) + side pastel pink stripe & dark passenger windows
      for (const sx of [-1, 1]) {
        B(0xfff3b0, sx * w * 0.28, 0.96, -l / 2 - 0.04, 0.34, 0.22, 0.06, 'none');
        B(0xf08fb2, sx * (w / 2 + 0.03), 1.05, 0, 0.04, 0.24, l * 0.84, 'none');
        B(DK, sx * (w / 2 + 0.03), 1.85, 0, 0.04, 0.62, l * 0.78, 'none');
      }
      // Rooftop AC pod & collector rail
      B(STEEL, 0, 2.74, 0.4, w * 0.52, 0.18, 1.2, 'box');
      return true;
    }
    case 'guideway': {
      // Precast concrete Snoozeland monorail guideway T-beam & tapered piers ('barrier' on-deck track or 'pillar' elevated viaduct).
      if (p.type !== 'barrier' && p.type !== 'pillar') return false;
      const bw = Math.min(wid - 0.12, 1.38),
        elevated = p.type === 'pillar',
        beamY = elevated ? 2.85 : 0.48,
        beamH = elevated ? 0.68 : 0.52,
        nPiers = Math.max(1, Math.round(len / 4));
      // Tapered precast concrete piers & chamfered pier caps
      for (let i = 0; i < nPiers; i++) {
        const pz = nPiers === 1 ? 0 : -len / 2 + ((i + 0.5) * len) / nPiers;
        const pH = beamY - beamH / 2;
        if (pH > 0.12) {
          B(0x8f93a8, 0, pH / 2, pz, bw * 0.58, pH, 0.52, 'box');
          B(0xaeb7c6, 0, pH - 0.09, pz, bw * 0.84, 0.18, 0.72, 'box');
          if (elevated) B(0x54506e, 0, 0.18, pz, bw * 0.78, 0.36, 0.74, 'box');
        }
      }
      // Main precast concrete T-beam box girder & top running plate
      B(0xaeb7c6, 0, beamY, 0, bw, beamH, len, 'box');
      B(0xfff3b0, 0, beamY + beamH / 2 + 0.05, 0, bw * 0.76, 0.1, len, 'box');
      // Boardwalk-teal safety stripe & stainless power collector busbar along both flanks
      for (const sx of [-1, 1]) {
        B(0x2bb3c2, sx * (bw / 2 + 0.025), beamY + 0.04, 0, 0.05, 0.16, len, 'none');
        B(STEEL, sx * (bw / 2 + 0.03), beamY - 0.16, 0, 0.04, 0.06, len, 'none');
      }
      // Subtle amber pier navigation beacons on elevated viaduct spans
      if (elevated) {
        const nz = len * 0.36;
        for (const sz of nPiers > 1 ? [-nz, nz] : [0]) {
          lit(ball, 0xffd43b, trs(0, beamY + beamH / 2 + 0.22, sz, 0, 0, 0, 0.1, 0.1, 0.1));
          halo(0, beamY + beamH / 2 + 0.24, sz, 1.4, 0xffd43b, 0.45);
        }
      }
      return true;
    }
    case 'snoozle': {
      // Giant smiling Snoozle mascot statue (1.5 x 1.5 x 3.6 m): 0.9 m tiered plinth + 2.7 m mascot sculpture.
      faceOut();
      const trim = col ?? 0xffd6e3,
        wool = 0xfff4d2,
        face = 0xc9b3f2,
        cap = col ?? 0xf08fb2;
      // 0.9 m tiered pastel-pink / slate-cream plinth + brass front/back plaques
      B(0xcfd8e6, 0, 0.2, 0, 1.5, 0.4, 1.5, 'box');
      B(trim, 0, 0.55, 0, 1.32, 0.3, 1.32, 'box');
      B(0xcfd8e6, 0, 0.8, 0, 1.18, 0.2, 1.18, 'box');
      for (const sz of [-1, 1]) B(0xffd43b, 0, 0.55, sz * 0.68, 0.66, 0.2, 0.04, 'none');
      // Dark mascot hooves planted on plinth (y = 0.9..1.25)
      for (const sx of [-1, 1]) E(DK, sx * 0.24, 1.06, -0.05, 0.18, 0.16, 0.22, 'smooth');
      // Cloud-puffed wool body (y = 1.25..2.35)
      E(wool, 0, 1.72, 0, 0.56, 0.52, 0.54, 'smooth');
      E(wool, -0.34, 1.82, -0.18, 0.3, 0.28, 0.3, 'smooth');
      E(wool, 0.34, 1.82, -0.18, 0.3, 0.28, 0.3, 'smooth');
      E(wool, 0, 1.85, 0.34, 0.38, 0.34, 0.3, 'smooth');
      E(wool, 0, 1.34, 0.44, 0.18, 0.16, 0.18, 'smooth');
      // One arm waving high (+X) + one arm hugging a teal #2bb3c2 star pillow (-X)
      rod(wool, [0.46, 1.98, -0.04], [0.72, 2.52, -0.16], 0.14, 'smooth');
      E(DK, 0.74, 2.58, -0.18, 0.15, 0.15, 0.15, 'smooth');
      rod(wool, [-0.46, 1.92, -0.06], [-0.42, 1.66, -0.38], 0.14, 'smooth');
      E(DK, -0.38, 1.62, -0.46, 0.14, 0.14, 0.14, 'smooth');
      // Teal star pillow hugged against chest
      b.add(
        cube,
        0x2bb3c2,
        at(trs(-0.22, 1.68, -0.44, 0, 0.2, 0.78, 0.4, 0.4, 0.14)),
        'box',
        0.015,
      );
      b.add(cube, 0x2bb3c2, at(trs(-0.22, 1.68, -0.44, 0, 0.2, 0, 0.4, 0.4, 0.13)), 'none');
      // Lilac smiling Snoozle head (y = 2.35..3.05) + wool hood + floppy ears + rosy cheeks + happy eyes
      E(face, 0, 2.66, -0.08, 0.44, 0.4, 0.4, 'smooth');
      E(wool, 0, 2.74, 0.1, 0.48, 0.44, 0.42, 'smooth');
      for (const sx of [-1, 1]) {
        E(cap, sx * 0.52, 2.66, -0.04, 0.24, 0.11, 0.14, 'smooth');
        E(0xf08fb2, sx * 0.22, 2.56, -0.42, 0.09, 0.06, 0.04, 'none');
        B(DK, sx * 0.15, 2.7, -0.44, 0.12, 0.045, 0.04, 'none');
      }
      E(0xf08fb2, 0, 2.53, -0.46, 0.07, 0.045, 0.04, 'none');
      // Candy-pink nightcap cone + cream pompom reaching 3.6 m
      b.add(cone, cap, at(trs(0.06, 3.22, 0.06, -0.25, 0, -0.2, 0.42, 0.62, 0.42)), 'smooth', 0.02);
      E(wool, 0.16, 3.52, 0.18, 0.14, 0.14, 0.14, 'smooth');
      return true;
    }
  }
  return false;
}

const flatRing = (inner: number, outer: number): Geo => ring(inner, outer, 20);
const RING_A = flatRing(0.24, 0.27),
  RING_B = flatRing(0.36, 0.385);
/**
 * A story trail (docs/wayfinding-and-story-props.md "Trails"): a `trail` deco whose `text` names one piece of somebody's trail.
 * Pell's: `prints` (one bare foot, one slippered), `slipper` (silk, plum and gold), `phone` (ringing), `bottle` (a Pillow
 * Mist spray), `belt` (a dressing-gown belt hung over something `y` up). Lou's: `furrow` (his mattress's drag marks, with
 * feathers and a burst pillow; `soft`: on sand or dirt), `cap`. `props`: the level's, so the belt can find the barrier
 * it is draped over (within 1.6 m of it; with none there it lies on the floor). All flat or tiny, without collision; +z is the way they
 * went (`rot`). False for any other text: the caller then draws the sleepers' slippers.
 */
export function drawStoryTrail(
  b: Batch,
  d: Deco,
  soft = false,
  kit?: LookKit,
  props?: readonly Prop[],
): boolean {
  const at = (m: pc.Mat4) => trs(d.x, d.y, d.z, 0, d.rot ?? 0, 0).mul(m),
    hx = Math.round(d.x * 4),
    hz = Math.round(d.z * 4),
    PLUM = 0x5a2a5e,
    GOLD = 0xffd43b;
  switch (d.text) {
    case 'prints': {
      // Six prints over 2.5 m, half as big again as a chibi's foot so they can be followed from a way off: the right foot bare (five toes), the left in a
      // slipper (a plain sole). Dark damp sand, each part on an ink rim a size bigger.
      const c = 0x6a4a2c,
        mark = (f: (m: pc.Mat4) => pc.Mat4, x: number, z: number, rx: number, rz: number) => {
          b.add(ball, DK, f(trs(x, 0, z, 0, 0, 0, rx + 0.014, 0.004, rz + 0.014)), 'none');
          b.add(ball, c, f(trs(x, 0.004, z, 0, 0, 0, rx, 0.006, rz)), 'none');
        };
      for (let i = 0; i < 6; i++) {
        const left = i % 2 === 1,
          a = (hash2(hx + i * 7, hz + i * 3) - 0.5) * 0.3 + (left ? 0.14 : -0.14),
          f = (m: pc.Mat4) =>
            at(trs(left ? 0.24 : -0.24, 0.012, -1.25 + i * 0.5, 0, a, 0, 1.45, 1, 1.45).mul(m));
        if (left) {
          mark(f, 0, 0, 0.085, 0.19);
          continue;
        }
        mark(f, 0, -0.04, 0.07, 0.13);
        mark(f, 0.005, 0.08, 0.082, 0.075);
        for (let t = 0; t < 5; t++)
          mark(
            f,
            0.075 - t * 0.037,
            0.19 - Math.abs(t - 1) * 0.017,
            t ? 0.018 : 0.026,
            t ? 0.021 : 0.03,
          );
      }
      return true;
    }
    case 'slipper': {
      // One left slipper on its side, twice a trail slipper's size.
      const f = (m: pc.Mat4) => at(trs(0, 0.075, 0, 0, 0.4, 1.25).mul(m));
      b.add(
        ball,
        tone(PLUM, 0.7),
        f(trs(0, -0.03, 0, 0, 0, 0, 0.075, 0.025, 0.15)),
        'smooth',
        0.012,
      );
      b.add(ball, PLUM, f(trs(0, 0.01, 0.055, 0, 0, 0, 0.078, 0.06, 0.095)), 'smooth', 0.012);
      b.add(ball, GOLD, f(trs(0, 0.012, -0.03, 0, 0, 0, 0.074, 0.05, 0.035)), 'none');
      b.add(ball, tone(PLUM, 0.55), f(trs(0, 0.016, -0.034, 0, 0, 0, 0.066, 0.05, 0.034)), 'none');
      b.add(ball, GOLD, f(trs(0, 0.07, 0.07, 0, 0, 0, 0.02, 0.012, 0.02)), 'none');
      return true;
    }
    case 'phone': {
      // Face up and ringing: a lit screen, two pale rings round it.
      const m = trs(0, 0, 0, 0, 0.35, 0);
      b.add(cube, DK, at(m.clone().mul(trs(0, 0.012, 0, 0, 0, 0, 0.16, 0.02, 0.32))), 'box', 0.01);
      const scr = at(m.clone().mul(trs(0, 0.024, 0, 0, 0, 0, 0.13, 0.006, 0.27)));
      if (kit?.glow) kit.glow(cube, 0x9fe8ff, scr);
      else b.add(cube, 0x9fe8ff, scr, 'none');
      b.add(RING_A, 0xdff3ff, at(trs(0, 0.014, 0)), 'none');
      b.add(RING_B, 0xdff3ff, at(trs(0, 0.012, 0)), 'none');
      return true;
    }
    case 'bottle': {
      // A spray bottle on its side: lavender glass, a cream label, a white pump head with its nozzle and trigger.
      const f = (m: pc.Mat4) => at(trs(0, 0.045, 0, 0, 0.3, Math.PI / 2).mul(m));
      b.add(cyl, 0xc9a8ff, f(trs(0, 0, 0, 0, 0, 0, 0.045, 0.24, 0.045)), 'smooth', 0.012);
      b.add(cyl, 0xfff6e0, f(trs(0, -0.02, 0, 0, 0, 0, 0.047, 0.09, 0.047)), 'none');
      b.add(cyl, 0xc9a8ff, f(trs(0, 0.14, 0, 0, 0, 0, 0.022, 0.05, 0.022)), 'none');
      b.add(cube, 0xf4f0f8, f(trs(0, 0.19, 0, 0, 0, 0, 0.06, 0.06, 0.06)), 'box', 0.008);
      b.add(cube, 0xf4f0f8, f(trs(0, 0.2, 0.05, 0, 0, 0, 0.03, 0.03, 0.06)), 'none');
      b.add(cube, 0xf4f0f8, f(trs(0, 0.15, 0.04, 0.4, 0, 0, 0.02, 0.07, 0.02)), 'none');
      // (A little of it spilt: a lavender patch on the ground under the nozzle.)
      b.add(cyl, 0xc9a8ff, at(trs(-0.24, 0.008, 0.05, 0, 0, 0, 0.11, 0.012, 0.07)), 'none');
      return true;
    }
    case 'belt': {
      if (props) {
        // Onto the nearest barrier: over the top strand of a wire-topped one (on the side the piece is), or across the
        // top of a plain one; `w` then carries how far apart its two ends hang. With no barrier near, onto the floor.
        const lv = Math.floor(d.y / STOREY + 0.01);
        let best = 1.6,
          e: Deco = { ...d, y: lv * STOREY };
        for (const q of props) {
          if (q.type !== 'barrier' || (q.lv ?? 0) !== lv || (q.look && q.look !== 'wire')) continue;
          const alongZ = q.d >= q.w,
            qx = (q.x + q.w / 2) * T,
            qz = (q.z + q.d / 2) * T,
            half = (Math.max(q.w, q.d) * T) / 2 - 0.35,
            u = Math.max(-half, Math.min(half, alongZ ? d.z - qz : d.x - qx)),
            px = alongZ ? qx : qx + u,
            pz = alongZ ? qz + u : qz,
            dist = Math.hypot(d.x - px, d.z - pz);
          if (dist >= best) continue;
          best = dist;
          const wire = q.look === 'wire',
            side = (alongZ ? d.x - qx : d.z - qz) < 0 ? -1 : 1,
            o = wire ? 0.25 * side : 0;
          e = {
            ...d,
            x: px + (alongZ ? o : 0),
            z: pz + (alongZ ? 0 : o),
            y: lv * STOREY + (wire ? 1.345 : 0.91),
            rot: alongZ ? Math.PI / 2 : 0,
            w: wire ? 0.035 : Math.min(q.w, q.d) * T * 0.2 + 0.03,
          };
        }
        return drawStoryTrail(b, e, soft, kit);
      }
      // A limp silk cord, 6 cm wide. Over something (`y` up): a short lap across the top and the two ends hanging close
      // together down one side and the other, each with a kink and a tassel, one longer than the other. On the floor: a
      // loose S.
      const strip = (a: [number, number, number], c: [number, number, number]) =>
          b.add(
            cube,
            PLUM,
            at(span(cube, a, c, 1)).mul(trs(0, 0, 0, 0, 0, 0, 0.06, 1, 0.014)),
            'box',
            0.008,
          ),
        tassel = (x: number, y: number, z: number) => {
          b.add(ball, GOLD, at(trs(x, y, z, 0, 0, 0, 0.022, 0.022, 0.022)), 'none');
          b.add(cone, GOLD, at(trs(x, y - 0.06, z, 0, 0, 0, 0.03, 0.1, 0.03)), 'smooth', 0.006);
        };
      if (d.y - Math.floor(d.y / STOREY + 0.01) * STOREY < 0.25) {
        const pts: [number, number, number][] = [
          [-0.1, 0.012, -0.5],
          [0.16, 0.012, -0.3],
          [0.12, 0.012, -0.05],
          [-0.14, 0.012, 0.1],
          [-0.12, 0.012, 0.34],
          [0.1, 0.012, 0.5],
        ];
        for (let k = 0; k + 1 < pts.length; k++)
          b.add(
            cube,
            PLUM,
            at(
              trs(
                (pts[k][0] + pts[k + 1][0]) / 2,
                0.012,
                (pts[k][2] + pts[k + 1][2]) / 2,
                0,
                Math.atan2(pts[k + 1][0] - pts[k][0], pts[k + 1][2] - pts[k][2]),
                0,
                0.06,
                0.016,
                Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][2] - pts[k][2]) + 0.05,
              ),
            ),
            'box',
            0.008,
          );
        for (const e of [pts[0], pts[pts.length - 1]])
          b.add(
            ball,
            GOLD,
            at(trs(e[0], 0.03, e[2], 0, 0, 0, 0.035, 0.025, 0.035)),
            'smooth',
            0.006,
          );
        return true;
      }
      const gap = d.w ?? 0.035,
        up = d.y - Math.floor(d.y / STOREY + 0.01) * STOREY;
      b.add(cube, PLUM, at(trs(0, 0.012, 0, 0, 0, 0, 0.06, 0.02, gap * 2 + 0.02)), 'box', 0.008);
      for (const [sd, l, kx] of [
        [-1, 0.5, 0.05],
        [1, 0.8, -0.04],
      ]) {
        const dn = Math.min(l, Math.max(0.15, up - 0.12)), // not into the ground
          z = sd * gap;
        strip([0, 0.012, z], [kx, -dn * 0.55, z + sd * 0.02]);
        strip([kx, -dn * 0.55, z + sd * 0.02], [kx * 0.3, -dn, z + sd * 0.03]);
        tassel(kx * 0.3, -dn - 0.02, z + sd * 0.03);
      }
      return true;
    }
    case 'furrow': {
      // Two scuffs 4 m long and 1.6 m apart (each in three lengths, not quite in line), feathers, a burst pillow.
      const c = soft ? 0xc9b280 : 0x4a4e66;
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const k = hash2(hx + i * 5 + s, hz + i * 3);
          b.add(
            cube,
            c,
            at(
              trs(
                s * 0.8 + (k - 0.5) * 0.12,
                0.008,
                -1.35 + i * 1.35,
                0,
                (k - 0.5) * 0.1,
                0,
                0.28 + k * 0.1,
                0.012,
                1.3,
              ),
            ),
            'none',
          );
          b.add(
            cube,
            tone(c, soft ? 0.9 : 0.8),
            at(
              trs(
                s * 0.8 + (k - 0.5) * 0.12,
                0.012,
                -1.35 + i * 1.35,
                0,
                (k - 0.5) * 0.1,
                0,
                0.1,
                0.012,
                1.2,
              ),
            ),
            'none',
          );
        }
      for (let i = 0; i < 4; i++) {
        const k = hash2(hx * 3 + i * 11, hz + i * 7),
          k2 = hash2(hx + i * 3, hz * 5 + i * 13);
        b.add(
          ball,
          0xffffff,
          at(trs((k - 0.5) * 1.9, 0.014, (k2 - 0.5) * 3.4, 0, k * 6, 0, 0.035, 0.006, 0.08)),
          'none',
        );
      }
      const p = (m: pc.Mat4) => at(trs(0.15, 0, 0.5, 0, 0.7, 0).mul(m));
      b.add(cube, 0xf6f2ff, p(trs(0, 0.065, 0, 0, 0, 0, 0.5, 0.13, 0.32)), 'box', 0.016);
      for (const sx of [-1, 1])
        b.add(cube, 0x9fc5f8, p(trs(sx * 0.17, 0.066, 0, 0, 0, 0, 0.035, 0.134, 0.324)), 'none');
      b.add(cube, 0x8a86a0, p(trs(0.2, 0.09, 0.13, 0, 0.785, 0, 0.14, 0.09, 0.14)), 'none');
      for (let i = 0; i < 3; i++)
        b.add(
          ball,
          0xffffff,
          p(trs(0.3 + i * 0.07, 0.05 + (i % 2) * 0.04, 0.2 + i * 0.05, 0, 0, 0, 0.06, 0.045, 0.06)),
          'none',
        );
      return true;
    }
    case 'cap': {
      // A trucker's cap: a cherry crown, a cream front panel, a flat peak.
      const f = (m: pc.Mat4) => at(trs(0, 0, 0, 0, 0.5, 0).mul(m));
      b.add(ball, 0xc8324b, f(trs(0, 0.03, 0, 0, 0, 0, 0.13, 0.11, 0.13)), 'smooth', 0.012);
      b.add(ball, 0xfff1c9, f(trs(0, 0.045, 0.035, 0, 0, 0, 0.105, 0.09, 0.105)), 'none');
      b.add(cyl, 0xc8324b, f(trs(0, 0.018, 0.15, 0, 0, 0, 0.11, 0.016, 0.1)), 'smooth', 0.01);
      return true;
    }
    case 'ticket': {
      // Scattered pastel-pink & cream Snoozeland admission ticket stubs trailing along +z.
      for (let i = 0; i < 3; i++) {
        const sx = i === 1 ? 0.16 : -0.14 + i * 0.06,
          sz = -0.6 + i * 0.65,
          ry = (i - 1) * 0.45;
        const m = (w: number, h: number, d: number, y: number) =>
          at(trs(sx, y, sz, 0, ry, 0, w, h, d));
        b.add(cube, 0xf08fb2, m(0.24, 0.012, 0.11, 0.008), 'box', 0.01);
        b.add(cube, 0xfff3b0, m(0.14, 0.014, 0.075, 0.014), 'none');
      }
      return true;
    }
    case 'token': {
      // Gleaming brass boardwalk arcade tokens dropped along the path.
      for (let i = 0; i < 3; i++) {
        const sx = (i - 1) * 0.22,
          sz = -0.5 + i * 0.58;
        b.add(cyl, 0xffd43b, at(trs(sx, 0.012, sz, 0, 0, 0, 0.08, 0.022, 0.08)), 'smooth', 0.01);
        b.add(cyl, 0xf0b429, at(trs(sx, 0.024, sz, 0, 0, 0, 0.045, 0.006, 0.045)), 'none');
      }
      return true;
    }
    case 'memo': {
      // Dropped gold-trimmed Dreamwell executive stationery sheets in Penthouse/Boardroom corridors.
      for (let i = 0; i < 2; i++) {
        const m = (w: number, h: number, dd: number, y: number) =>
          at(trs((i - 0.5) * 0.24, y, (i - 0.5) * 0.32, 0, i ? -0.45 : 0.3, 0, w, h, dd));
        b.add(cube, 0xf4eefc, m(0.28, 0.01, 0.36, 0.008), 'box', 0.008);
        b.add(cube, GOLD, m(0.18, 0.012, 0.04, 0.013), 'none');
      }
      return true;
    }
  }
  return false;
}

/**
 * A crescent moon, 0.12 m thick in z: what is left of a disc of radius 1.2 about the origin when a disc of radius 1.0
 * centred 0.5 to its +x is cut out of it.
 */
const CRESCENT: Geo = (() => {
  const g: Geo = { pos: [], nor: [], col: [], uv: [], idx: [] },
    N = 22,
    hz = 0.06,
    quad = (p: number[][], n: number[]) => {
      // (Wound so that it faces along `n`.)
      const u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]],
        v = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]],
        c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        flip = c[0] * n[0] + c[1] * n[1] + c[2] * n[2] < 0,
        o = g.pos.length / 3;
      for (const q of p) {
        g.pos.push(q[0], q[1], q[2]);
        g.nor.push(n[0], n[1], n[2]);
      }
      if (flip) g.idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
      else g.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    },
    D2R = Math.PI / 180,
    outer = (t: number) => {
      const a = (54.9 + t * 250.2) * D2R;
      return [Math.cos(a) * 1.2, Math.sin(a) * 1.2];
    },
    inner = (t: number) => {
      const a = (79.1 + t * 201.8) * D2R;
      return [0.5 + Math.cos(a), Math.sin(a)];
    };
  for (let i = 0; i < N; i++) {
    const a = outer(i / N),
      c = outer((i + 1) / N),
      e = inner(i / N),
      f = inner((i + 1) / N);
    for (const s of [-1, 1])
      quad(
        [
          [a[0], a[1], s * hz],
          [c[0], c[1], s * hz],
          [f[0], f[1], s * hz],
          [e[0], e[1], s * hz],
        ],
        [0, 0, s],
      );
    quad(
      [
        [a[0], a[1], -hz],
        [c[0], c[1], -hz],
        [c[0], c[1], hz],
        [a[0], a[1], hz],
      ],
      [(a[0] + c[0]) / 2.4, (a[1] + c[1]) / 2.4, 0],
    );
    quad(
      [
        [e[0], e[1], -hz],
        [f[0], f[1], -hz],
        [f[0], f[1], hz],
        [e[0], e[1], hz],
      ],
      [0.5 - (e[0] + f[0]) / 2, -(e[1] + f[1]) / 2, 0],
    );
  }
  return g;
})();
/** A 5 x 7 dot face for the letters a tube sign needs (rows top to bottom, bit 4 the left column). */
const TUBE_FONT: Record<string, number[]> = {
  F: [31, 16, 16, 30, 16, 16, 16],
  O: [14, 17, 17, 17, 17, 17, 14],
  R: [30, 17, 17, 30, 20, 18, 17],
  T: [31, 4, 4, 4, 4, 4, 4],
  Y: [17, 17, 10, 4, 4, 4, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  I: [31, 4, 4, 4, 4, 4, 31],
  N: [17, 25, 21, 19, 17, 17, 17],
  K: [17, 18, 20, 24, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
};
/**
 * The Forty Winks motel's sign (the `moonsign` look, on a 'billboard'): two legs to the billboard's PROP_TOP and, above
 * them, an open frame the sky shows through, carrying a crescent moon in a drooping nightcap at the reader's left,
 * FORTY WINKS in tube letters and three stars. `frame` goes into the prop batch. The tubes come twice, in the world's
 * frame: `off` in dead grey-lilac glass and `on` in their lit colours (world.ts shows one or the other).
 */
export function drawMoonSign(frame: Batch, p: Prop): { off: Geo[]; on: Geo[] } {
  const len = Math.max(p.w, p.d) * T,
    bw = len - 0.4,
    face = p.rot ?? (p.w > p.d ? 0 : Math.PI / 2),
    at = (m: pc.Mat4) =>
      trs((p.x + p.w / 2) * T, (p.lv ?? 0) * STOREY, (p.z + p.d / 2) * T, 0, face, 0).mul(m),
    FR = 0x2b2540,
    DEAD = 0xb9b4c8,
    off: Geo[] = [],
    on: Geo[] = [],
    tube = (g: Geo, color: number, m: pc.Mat4, dead = DEAD) => {
      off.push(make(g, dead, at(m)));
      on.push(make(g, color, at(m)));
    };
  for (const sx of [-1, 1])
    frame.add(
      cube,
      0x5a4a5e,
      at(trs(sx * (bw / 2 - 0.9), 1.3, 0, 0, 0, 0, 0.25, 2.6, 0.25)),
      'box',
      0.02,
    );
  for (const y of [2.66, 3.9, 5.14])
    frame.add(
      cube,
      FR,
      at(trs(0, y, 0, 0, 0, 0, bw, 0.12, 0.12)),
      y === 3.9 ? 'none' : 'box',
      0.015,
    );
  for (let i = 0; i < 5; i++)
    frame.add(
      cube,
      FR,
      at(trs(-bw / 2 + 0.06 + (i * (bw - 0.12)) / 4, 3.9, 0, 0, 0, 0, 0.12, 2.6, 0.12)),
      'none',
    );
  // The moon: a crescent cut as a shape (the sky shows through its bite), its horns to the reader's right.
  const mx = -bw / 2 + 1.5,
    my = 3.9,
    CREAM2 = 0xfff1c9,
    PINK = 0xff8fc8;
  tube(CRESCENT, CREAM2, trs(mx, my, 0.1));
  // (A closed eye and a small smile on the crescent.)
  for (let i = -1; i <= 1; i++)
    tube(
      cube,
      FR,
      trs(
        mx - 0.82 + Math.abs(i) * 0.03,
        my + 0.2 + i * 0.2,
        0.17,
        0,
        0,
        i * 0.35 + Math.PI / 2,
        0.25,
        0.06,
        0.02,
      ),
      FR,
    );
  tube(cube, FR, trs(mx - 0.62, my - 0.45, 0.17, 0, 0, 0.5, 0.22, 0.05, 0.02), FR);
  // The nightcap over the top horn, bent once, a pompom hanging at its tip.
  tube(cone, PINK, span(cone, [mx - 0.25, my + 0.85, 0.1], [mx - 1.0, my + 1.6, 0.1], 0.5));
  tube(cone, PINK, span(cone, [mx - 0.8, my + 1.45, 0.1], [mx - 1.55, my + 1.05, 0.1], 0.2));
  tube(ball, CREAM2, trs(mx - 1.6, my + 0.92, 0.1, 0, 0, 0, 0.16));
  // FORTY WINKS in dots run together, three four-point stars over it.
  const text = 'FORTY WINKS',
    x0 = mx + 1.55,
    px = Math.min(0.13, (bw / 2 - 0.3 - x0) / (text.length * 6 - 1)),
    ty = 3.2 + px * 3.5;
  // (A dark board behind the letters: from behind the sign shows that, not the name in mirror writing.)
  frame.add(
    cube,
    FR,
    at(
      trs(
        x0 + (text.length * 6 - 1) * px * 0.5,
        ty,
        0.02,
        0,
        0,
        0,
        text.length * 6 * px + 0.3,
        px * 9,
        0.05,
      ),
    ),
    'box',
    0.015,
  );
  [...text].forEach((ch, ci) => {
    const rows = TUBE_FONT[ch];
    if (!rows) return;
    rows.forEach((bits, r) => {
      for (let c0 = 0; c0 < 5; c0++) {
        if (!(bits & (16 >> c0))) continue;
        let c1 = c0;
        while (c1 < 4 && bits & (16 >> (c1 + 1))) c1++;
        tube(
          cube,
          CREAM2,
          trs(
            x0 + (ci * 6 + (c0 + c1 + 1) / 2) * px,
            ty + (3 - r) * px,
            0.1,
            0,
            0,
            0,
            (c1 - c0 + 1) * px,
            px * 0.92,
            0.1,
          ),
        );
        c0 = c1;
      }
    });
  });
  for (let i = 0; i < 3; i++) {
    const sx = x0 + (text.length * 6 * px * (i + 0.6)) / 3.2,
      sy = 4.72 - (i % 2) * 0.22;
    for (const a of [0, Math.PI / 2])
      tube(cube, 0xffd43b, trs(sx, sy, 0.1, 0, 0, a, 0.5, 0.1, 0.08));
    tube(cube, 0xffd43b, trs(sx, sy, 0.1, 0, 0, Math.PI / 4, 0.2, 0.2, 0.09));
  }
  return { off, on };
}

let maskGeo: Geo | null = null;
/**
 * The `mask` note look (lore left on the road): a short steel post with a stub of guardrail, and hanging from it a
 * lavender silk eye mask with darker piping, a gold monogram, its elastic looped over the post and a cream tag. Origin
 * on the floor; it stands there itself (no pedestal).
 */
export function maskNoteGeo(): Geo {
  if (maskGeo) return maskGeo;
  const parts: Geo[] = [],
    add = (g: Geo, c: number, m: pc.Mat4) => parts.push(make(g, c, m)),
    LAV = 0xb79be0,
    PIPE = 0x8f61bd;
  add(cyl, STEEL, trs(0, 0.4, 0, 0, 0, 0, 0.045, 0.8, 0.045));
  add(cube, 0x54506e, trs(0, 0.02, 0, 0, 0, 0, 0.22, 0.04, 0.22));
  add(cube, 0xc9c6d6, trs(0.2, 0.6, -0.06, 0, 0, 0, 0.62, 0.24, 0.04));
  add(cube, STEEL, trs(0.2, 0.6, -0.085, 0, 0, 0, 0.62, 0.07, 0.02));
  for (const s of [-1, 1]) {
    add(ball, PIPE, trs(s * 0.1, 0.5, 0.07, 0, 0, s * -0.15, 0.125, 0.07, 0.018));
    add(ball, LAV, trs(s * 0.1, 0.5, 0.078, 0, 0, s * -0.15, 0.11, 0.056, 0.02));
    add(cyl, DK, span(cyl, [s * 0.2, 0.52, 0.07], [0, 0.8, 0.02], 0.008));
  }
  add(ball, 0xf4c95d, trs(0.1, 0.5, 0.1, 0, 0, 0, 0.022, 0.022, 0.008));
  add(cyl, 0xfff6e0, span(cyl, [-0.2, 0.5, 0.07], [-0.24, 0.38, 0.08], 0.004));
  add(cube, 0xfff6e0, trs(-0.25, 0.33, 0.08, 0, 0, 0.3, 0.09, 0.12, 0.008));
  return (maskGeo = merge(parts));
}

/** Architectural looks whose shaft depends on the closed building survey. */
export function drawColumn(b: Batch, p: Prop, ph: number) {
  const wid = Math.min(p.w, p.d) * T,
    len = Math.max(p.w, p.d) * T;
  const col = p.color;
  const at = (m: pc.Mat4) =>
    trs(
      (p.x + p.w / 2) * T,
      (p.lv ?? 0) * STOREY,
      (p.z + p.d / 2) * T,
      0,
      p.rot ?? (p.w > p.d ? Math.PI / 2 : 0),
      0,
    ).mul(m);
  if (p.look === 'stone_column') {
    // Classical fluted stone column with stepped plinth, torus base, necking collar & carved abacus capital
    const c = col ?? 0xe6dfd0,
      trim = tone(c, 0.86),
      rCol = Math.min(wid, len) * 0.34;
    b.add(cube, trim, at(trs(0, 0.17, 0, 0, 0, 0, rCol * 2.55, 0.34, rCol * 2.55)), 'box', 0.02);
    b.add(cube, c, at(trs(0, 0.41, 0, 0, 0, 0, rCol * 2.2, 0.14, rCol * 2.2)), 'none');
    b.add(cyl, trim, at(trs(0, 0.54, 0, 0, 0, 0, rCol * 1.14, 0.12, rCol * 1.14)), 'smooth', 0.015);
    const shY0 = 0.6,
      shY1 = Math.max(1.2, ph - 0.44);
    b.add(
      cyl,
      c,
      at(trs(0, (shY0 + shY1) * 0.5, 0, 0, 0, 0, rCol, shY1 - shY0, rCol)),
      'smooth',
      0.025,
    );
    for (let f = 0; f < 4; f++) {
      const a = (f * Math.PI) / 4;
      b.add(
        cube,
        tone(c, 0.92),
        at(trs(0, (shY0 + shY1) * 0.5, 0, 0, a, 0, rCol * 2.03, shY1 - shY0 - 0.1, 0.06)),
        'none',
      );
    }
    b.add(cyl, trim, at(trs(0, ph - 0.4, 0, 0, 0, 0, rCol * 1.12, 0.1, rCol * 1.12)), 'none');
    b.add(capital, c, at(trs(0, ph - 0.27, 0, 0, 0, 0, rCol, 0.18, rCol)), 'smooth', 0.018);
    b.add(
      cube,
      trim,
      at(trs(0, ph - 0.09, 0, 0, 0, 0, rCol * 2.55, 0.18, rCol * 2.55)),
      'box',
      0.02,
    );
    return true;
  }
  if (p.look === 'crimson_post') {
    // Ornate crimson lacquered column with dark stone pedestal, gilded brass collars & timber bracket capital
    const c = col ?? 0xc8324b,
      stone = 0x565268,
      gold = 0xf2c14e,
      dk = 0x2b2540,
      rCol = Math.min(wid, len) * 0.27;
    b.add(cube, stone, at(trs(0, 0.23, 0, 0, 0, 0, wid * 0.68, 0.46, len * 0.68)), 'box', 0.02);
    b.add(
      cube,
      tone(stone, 0.8),
      at(trs(0, 0.51, 0, 0, 0, 0, wid * 0.56, 0.1, len * 0.56)),
      'none',
    );
    const shY0 = 0.56,
      shY1 = Math.max(1.2, ph - 0.36);
    b.add(
      cyl,
      c,
      at(trs(0, (shY0 + shY1) * 0.5, 0, 0, 0, 0, rCol, shY1 - shY0, rCol)),
      'smooth',
      0.024,
    );
    for (const gy of [0.68, 1.65, ph - 0.5]) {
      if (gy > shY0 && gy < shY1)
        b.add(cyl, gold, at(trs(0, gy, 0, 0, 0, 0, rCol + 0.03, 0.09, rCol + 0.03)), 'none');
    }
    b.add(cube, dk, at(trs(0, ph - 0.26, 0, 0, 0, 0, wid * 0.72, 0.14, 0.22)), 'box', 0.018);
    b.add(cube, dk, at(trs(0, ph - 0.26, 0, 0, 0, 0, 0.22, 0.14, len * 0.72)), 'box', 0.018);
    b.add(cube, gold, at(trs(0, ph - 0.16, 0, 0, 0, 0, wid * 0.62, 0.06, len * 0.62)), 'none');
    b.add(cube, dk, at(trs(0, ph - 0.065, 0, 0, 0, 0, wid * 0.74, 0.13, len * 0.74)), 'box', 0.018);
    return true;
  }
  if (p.look === 'steel_beam') {
    // Structural industrial steel H-beam column on concrete footing pad + bolted steel baseplate
    const c = col ?? 0x4a5064,
      flange = tone(c, 0.84),
      pad = 0x7c7b8e,
      dk = 0x2b2540;
    b.add(cube, pad, at(trs(0, 0.14, 0, 0, 0, 0, wid * 0.72, 0.28, len * 0.72)), 'box', 0.02);
    b.add(cube, dk, at(trs(0, 0.31, 0, 0, 0, 0, wid * 0.56, 0.06, len * 0.56)), 'none');
    const shY0 = 0.34,
      shY1 = Math.max(1.0, ph - 0.14),
      shH = shY1 - shY0,
      shMid = (shY0 + shY1) * 0.5;
    b.add(cube, c, at(trs(0, shMid, 0, 0, 0, 0, wid * 0.16, shH, len * 0.42)), 'box', 0.018);
    for (const sz of [-1, 1])
      b.add(
        cube,
        flange,
        at(trs(0, shMid, sz * len * 0.21, 0, 0, 0, wid * 0.48, shH, 0.11)),
        'box',
        0.018,
      );
    if (shH > 2.2)
      b.add(cube, dk, at(trs(0, shMid, 0, 0, 0, 0, wid * 0.51, 0.22, len * 0.51)), 'none');
    b.add(cube, dk, at(trs(0, ph - 0.07, 0, 0, 0, 0, wid * 0.64, 0.14, len * 0.64)), 'box', 0.018);
    return true;
  }
  if (p.look === 'brick_pier') {
    // Masonry brick pier / chimney stack with limestone plinth, stringcourses & coping cap
    const c = col ?? 0x9c4f44,
      cap = 0xc9c2b8;
    b.add(cube, cap, at(trs(0, 0.19, 0, 0, 0, 0, wid * 0.72, 0.38, len * 0.72)), 'box', 0.02);
    const shY0 = 0.38,
      shY1 = Math.max(1.0, ph - 0.22);
    b.add(cube, c, at(trs(0, (shY0 + shY1) * 0.5, 0, 0, 0, 0, wid * 0.6, shY1 - shY0, len * 0.6)));
    for (const sy of [1.5, 2.8]) {
      if (sy < shY1 - 0.25)
        b.add(cube, cap, at(trs(0, sy, 0, 0, 0, 0, wid * 0.64, 0.1, len * 0.64)), 'none');
    }
    b.add(cube, cap, at(trs(0, ph - 0.11, 0, 0, 0, 0, wid * 0.74, 0.22, len * 0.74)), 'box', 0.02);
    return true;
  }

  return false;
}

export function basinFrame(p: Prop) {
  return trs(
    (p.x + p.w / 2) * T,
    (p.lv ?? 0) * STOREY,
    (p.z + p.d / 2) * T,
    0,
    p.rot ?? (p.w > p.d ? Math.PI / 2 : 0),
    0,
  );
}

/** Identical water lights for the original beads and sculpted jets. */
export function basinCues(p: Prop, kit?: LookKit, spray?: { crown: Geo; impact: Geo }) {
  if (p.color !== undefined || !kit) return;
  const at = (m: pc.Mat4) => basinFrame(p).mul(m);
  kit.glow?.(spray?.crown ?? ball, 0xd8fbff, at(trs(0, 2.56, 0, 0, 0, 0, 0.11, 0.08, 0.11)));
  for (let k = 0; k < basin.lower.count; k++) {
    const [x, , z] = spill(false, k, 1);
    kit.glow?.(spray?.impact ?? cyl, 0xd8fbff, at(trs(x, 0.655, z, 0, 0, 0, 0.15, 0.025, 0.15)));
  }
  kit.halo?.(
    (p.x + p.w / 2) * T,
    (p.lv ?? 0) * STOREY + 1.9,
    (p.z + p.d / 2) * T,
    2.6,
    0x74e4f8,
    0.34,
  );
}

/** The basin, wet/dry variants, jets and spray share a common centre. */
export function drawBasin(b: Batch, p: Prop, kit?: LookKit) {
  const col = p.color;
  const at = (m: pc.Mat4) => basinFrame(p).mul(m);
  // Multi-tiered carved limestone civic fountain (dry stone variant when `color` is passed).
  const stone = col ?? 0xb8b3cc,
    stoneDk = tone(stone, 0.78),
    stoneLt = lift(stone, 0.24),
    dry = col !== undefined;
  // Stepped outer stone basin plinth + molded coping rim + recessed inner basin
  b.add(
    cyl,
    stoneDk,
    at(trs(0, 0.09, 0, 0, 0, 0, basin.plinth, 0.18, basin.plinth)),
    'smooth',
    0.024,
  );
  b.add(cyl, stone, at(trs(0, 0.38, 0, 0, 0, 0, 1.88, 0.44, 1.88)), 'smooth', 0.026);
  b.add(
    cyl,
    stoneLt,
    at(trs(0, 0.63, 0, 0, 0, 0, basin.coping, 0.12, basin.coping)),
    'smooth',
    0.02,
  );
  // Water pool (or dry recessed basin floor) + central foam ripple ring
  b.add(
    cyl,
    dry ? tone(stone, 0.68) : 0x52bcd6,
    at(trs(0, dry ? 0.34 : 0.58, 0, 0, 0, 0, 1.66, 0.1, 1.66)),
    'none',
  );
  if (!dry) {
    // Concentric frothy splash ripple rings on the main pool surface where the cascading jets land
    b.add(cyl, 0x9cecf5, at(trs(0, basin.pool, 0, 0, 0, 0, 1.32, 0.02, 1.32)), 'none');
    b.add(cyl, 0x52bcd6, at(trs(0, 0.644, 0, 0, 0, 0, 1.18, 0.02, 1.18)), 'none');
    b.add(cyl, 0xbef6ff, at(trs(0, 0.648, 0, 0, 0, 0, 0.86, 0.018, 0.86)), 'none');
    b.add(cyl, 0x52bcd6, at(trs(0, 0.652, 0, 0, 0, 0, 0.74, 0.018, 0.74)), 'none');
  }
  // Stepped central pedestal + fluted shaft + wide mid-tier scalloped catch-basin bowl
  b.add(cube, stoneDk, at(trs(0, 0.72, 0, 0, Math.PI / 4, 0, 0.74, 0.34, 0.74)), 'box', 0.02);
  b.add(cyl, stone, at(trs(0, 1.1, 0, 0, 0, 0, 0.3, 0.68, 0.3)), 'smooth', 0.02);
  b.add(cyl, stoneLt, at(trs(0, 1.46, 0, 0, 0, 0, 0.96, 0.2, 0.96)), 'smooth', 0.024);
  b.add(cyl, stoneDk, at(trs(0, 1.35, 0, 0, 0, 0, 0.76, 0.12, 0.76)), 'none');
  if (!dry) {
    b.add(cyl, 0x76dcf0, at(trs(0, 1.56, 0, 0, 0, 0, 0.82, 0.05, 0.82)), 'none');
  }
  // Upper sculpted finial urn + multi-segment curved parabolic cascading water arcs & frothy mist crown
  b.add(cyl, stone, at(trs(0, 1.78, 0, 0, 0, 0, 0.22, 0.42, 0.22)), 'smooth', 0.018);
  b.add(cyl, stoneLt, at(trs(0, 2.02, 0, 0, 0, 0, 0.44, 0.14, 0.44)), 'smooth', 0.018);
  b.add(ball, stoneLt, at(trs(0, 2.16, 0, 0, 0, 0, 0.16, 0.2, 0.16)), 'smooth', 0.014);
  if (!dry) {
    // Soft tiered misty water crown + graceful multi-bead cascading parabolic arcs (zero stiff neon cylinder sticks!)
    b.add(ball, 0xc8f4ff, at(trs(0, 2.34, 0, 0, 0, 0, 0.09, 0.14, 0.09)), 'none');
    b.add(ball, 0xe4fbff, at(trs(0, 2.52, 0, 0, 0, 0, 0.16, 0.11, 0.16)), 'none');
    // 4 upper beaded parabolic fountain arcs curving from finial nozzle into mid catch-basin
    for (let k = 0; k < basin.upper.count; k++) {
      for (let s = 0; s < 6; s++) {
        const t = (s + 0.5) / 6;
        const [x, y, z] = spill(true, k, t);
        const rDrop = 0.044 - t * 0.012;
        b.add(
          ball,
          s >= 4 ? 0xd8fbff : 0x8ae2f4,
          at(trs(x, y, z, 0, 0, 0, rDrop, rDrop * 1.45, rDrop)),
          'none',
        );
      }
    }
    // 8 curved beaded spill cascades arcing from mid-basin rim down to frothy splash rings in main pool
    for (let k = 0; k < basin.lower.count; k++) {
      for (let s = 0; s < 7; s++) {
        const t = (s + 0.5) / 7;
        const [x, y, z] = spill(false, k, t);
        const rDrop = 0.042 - t * 0.01;
        b.add(
          ball,
          s >= 5 ? 0xd8fbff : 0x7cdaf0,
          at(trs(x, y, z, 0, 0, 0, rDrop, rDrop * 1.6, rDrop)),
          'none',
        );
      }
    }
    basinCues(p, kit);
  }
}
