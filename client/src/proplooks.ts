// What a prop is drawn as when it stands in for something its type has no look for (shared/level.ts PropLook):
// a fuel pump on a 'gen' or a 'terminal', a fog machine on a 'gen', a fuel filler on a 'valve', an ignition panel on a 'terminal', sandbags
// on a 'barrier', a swing frame or a basketball hoop on a 'beacon', a laundromat's machines or a signal box's lever frame
// on a 'counter', rooftop air-con plant on a 'gen', bus seats on a 'bench'. Looks only: each keeps inside its type's tile
// footprint and about its gameplay height (PROP_TOP), and goes into the same per-chunk batch as any other prop.
import * as pc from 'playcanvas';
import { TILE, STOREY } from '../../shared/constants';
import { hash2, type Prop } from '../../shared/level';
import { type Geo, box, sphere, cylinder, trs } from './geo';
import type { Batch } from './gfx';
import type { FogSource } from './atmo';

const T = TILE;
const cube = box(),
  cyl = cylinder(14),
  /** A bell: wide at the top (a funnel, a fog nozzle). */
  bell = cylinder(14, 1, 0.42),
  /** A plump bag: a sphere pushed out toward its box (a superquadric), so a stack reads as sacks, not as beads. */
  bag: Geo = (() => {
    const g = sphere(10, 8),
      k = 0.62,
      f = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
    const pos: number[] = [],
      nor: number[] = [];
    for (let i = 0; i < g.pos.length; i += 3) {
      const x = g.pos[i],
        y = g.pos[i + 1],
        z = g.pos[i + 2];
      pos.push(f(x, k), f(y, k), f(z, k));
      const nx = f(x, 2 - k),
        ny = f(y, 2 - k),
        nz = f(z, 2 - k),
        l = Math.hypot(nx, ny, nz) || 1;
      nor.push(nx / l, ny / l, nz / l);
    }
    return { ...g, pos, nor };
  })();
const DK = 0x2b2540,
  STEEL = 0x8f93a8,
  CREAM = 0xfff1e0,
  BRASS = 0xc9a04a,
  /** A lever frame's lever colours (points black, signals red, distants yellow, locks blue), in the order they repeat. */
  LEVERS = [0xe8413c, 0xe8413c, 0x4f7fe0, 0x2b2540, 0xffd43b, 0xe8413c, 0x2b2540, 0x4f7fe0];
const tone = (c: number, k: number): number => {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};
const lift = (c: number, k: number): number => {
  const f = (v: number) => Math.round(v + (255 - v) * k);
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};
type V3 = readonly [number, number, number];
type Outline = 'box' | 'smooth' | 'none';
const _q = new pc.Quat(),
  _axis = new pc.Vec3();
/** Unit-height geometry `g` (a cylinder: `r` its radius; a box: `r` its side) laid from `a` to `c`. */
function span(g: Geo, a: V3, c: V3, r: number): pc.Mat4 {
  const dx = c[0] - a[0],
    dy = c[1] - a[1],
    dz = c[2] - a[2],
    len = Math.hypot(dx, dy, dz) || 1e-6;
  // Turn +Y onto the direction: about Y x d, by the angle between them.
  _axis.set(dz, 0, -dx);
  if (_axis.lengthSq() < 1e-12) _q.setFromAxisAngle(pc.Vec3.RIGHT, dy < 0 ? 180 : 0);
  else
    _q.setFromAxisAngle(
      _axis.normalize(),
      (Math.acos(Math.max(-1, Math.min(1, dy / len))) * 180) / Math.PI,
    );
  return new pc.Mat4().setTRS(
    new pc.Vec3((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2),
    _q,
    new pc.Vec3(r, len, r),
  );
}

/**
 * Draw `p`'s look into `b`. `props`: every prop of the level (a swing joins its neighbours, a hoop faces the other one).
 * False when the look does not belong to this prop's type (the caller then draws the type as usual).
 * `fog`: a fog machine adds the mouth of each of its nozzles (the world gives each its plume: atmo.ts; `rise` is the caller's to set).
 * `open`: whether tile (x, z) on the prop's storey is floor, not wall; a look with a front (dryers, a lever frame) turns
 * it to the side that is, and bus seats put their aisle there. Without it they face south or east.
 */
export function drawPropLook(
  b: Batch,
  p: Prop,
  props: readonly Prop[],
  fog?: FogSource[],
  open?: (tx: number, tz: number) => boolean,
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
  }
  return false;
}
