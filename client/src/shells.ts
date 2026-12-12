// A wall block dressed as something else (areas.ts `Shell`). Hospital Shuttle No. 4 is a safe room, so its body is a
// block of walls, and this paints that block's own faces as a bus; the same goes for Dot's No. 9, the Mallow coach and
// the jam's box trailers (perches), Bertha's cab, the roadworks crane's mast, the salt dome and the wall Wren's window
// is set in. Looks only: thin panels a few centimetres proud of the wall faces, wheels standing off the long sides, a
// roof cap (or a jib, a dome) on the wall tops, all in the chunk's prop batch. The block, its doors and its niches
// stay exactly what the map made them.
import * as pc from 'playcanvas';
import { TILE, STOREY } from '../../shared/constants';
import { hash2 } from '../../shared/level';
import { box, cylinder, make, sphere, trs } from './geo';
import { platformRoof } from './realism/platform-roof';
import type { Batch } from './gfx';
import type { Shell } from './areas';
import type { Stock } from './realism/stock';
import { surfaceModel } from './blueprints/surfaces';
import {
  coachBay,
  cant,
  corner,
  moulding,
  portal,
  header,
  step,
  tailCluster,
  mirrorBox,
  roadWheel,
  reg,
  lampCassette,
} from './blueprints/coachwork';
import { trainRed } from './blueprints/hillline';
import { carriage, panelWall } from './blueprints/guardcar';

/** What a shell may ask of world.ts besides its batch (proplooks.ts `LookKit` fits): lettered plates, flashing lamps. */
export interface ShellKit {
  /** A lettered plate `w` x `h` m centred on `m`'s origin in its xy plane, read from +z. */
  sign(text: string, m: pc.Mat4, w: number, h: number, fg: number, bg: number): void;
  /** A lamp that flashes, at a point of the world. */
  blink(x: number, y: number, z: number, size: number, color: number): void;
}
type Solid = (tx: number, tz: number) => boolean;

const T = TILE;
const cube = box(),
  cyl = cylinder(16),
  ball = sphere(12, 8),
  half = sphere(20, 6, Math.PI / 2),
  horn = cylinder(10, 1, 0.45),
  rock = sphere(7, 5);
const DK = 0x2b2540,
  TEAL = 0x3fb8a8,
  STEEL = 0xc9c6d6,
  GREY = 0x8f93a8;
const tone = (c: number, k: number): number => {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};
const luma = (c: number): number =>
  (0.299 * ((c >> 16) & 255) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255)) / 255;

type Ink = 'box' | 'smooth' | 'none';
/** Lays a unit box from point a to point c, `t` thick (its z along the span). */
const span = (
  ax: number,
  ay: number,
  az: number,
  cx: number,
  cy: number,
  cz: number,
  t: number,
): pc.Mat4 => {
  const dx = cx - ax,
    dy = cy - ay,
    dz = cz - az,
    len = Math.hypot(dx, dy, dz);
  // (Turned to its heading first, then tipped up: two steps, since one set of angles tips before it turns.)
  return trs((ax + cx) / 2, (ay + cy) / 2, (az + cz) / 2, 0, Math.atan2(dx, dz), 0).mul(
    trs(0, 0, 0, -Math.asin(dy / len), 0, 0, t, t, len),
  );
};
interface Face {
  /** Tiles along it. */ n: number;
  /** A point `u` m along the face (from its middle) and `out` m off the wall, in the shell's frame. */
  P(u: number, out: number): [number, number];
  /** Yaw that lays a box's x along the face (the way `u` grows) and its z along the face's outward normal. */ ry: number;
}
/**
 * The shell's frame and the tools every kind draws with: +x toward its front, z across it, the origin on the floor
 * under its middle. `solid(tx, tz)`: whether that tile of the shell's storey is wall.
 */
function frameOf(b: Batch, sh: Shell, solid: Solid) {
  const alongX = sh.front === '+x' || sh.front === '-x',
    nx = sh.x1 - sh.x0 + 1,
    nz = sh.z1 - sh.z0 + 1,
    NL = alongX ? nx : nz, // tiles along the body, and across it
    NW = alongX ? nz : nx,
    LEN = NL * T,
    WID = NW * T,
    y0 = sh.lv * STOREY,
    H = sh.y - y0,
    yaw = { '+x': 0, '-x': Math.PI, '+z': -Math.PI / 2, '-z': Math.PI / 2 }[sh.front],
    O = trs(((sh.x0 + sh.x1 + 1) / 2) * T, y0, ((sh.z0 + sh.z1 + 1) / 2) * T, 0, yaw, 0),
    at = (m: pc.Mat4) => O.clone().mul(m);
  const _p = new pc.Vec3();
  /** The tile under the frame's point (x, z). */
  const tileAt = (x: number, z: number): [number, number] => {
    O.transformPoint(_p.set(x, 0, z), _p);
    return [Math.floor(_p.x / T), Math.floor(_p.z / T)];
  };
  /** Is the tile under the frame's point (x, z) wall? */
  const wallAt = (x: number, z: number): boolean => solid(...tileAt(x, z));
  const faces: Record<'left' | 'right' | 'front' | 'back', Face> = {
    right: { n: NL, P: (u, o) => [u, WID / 2 + o], ry: 0 },
    left: { n: NL, P: (u, o) => [-u, -WID / 2 - o], ry: Math.PI },
    front: { n: NW, P: (u, o) => [LEN / 2 + o, -u], ry: Math.PI / 2 },
    back: { n: NW, P: (u, o) => [-LEN / 2 - o, u], ry: -Math.PI / 2 },
  };
  /** Runs [from, to) of the tiles along a face that pass `is(i, u)` (`u`: the tile's middle), in metres from the face's middle. */
  const runsOf = (f: Face, is: (u: number) => boolean): [number, number][] => {
    const out: [number, number][] = [],
      h = (f.n * T) / 2;
    let a = -1;
    for (let i = 0; i <= f.n; i++) {
      const ok = i < f.n && is(-h + (i + 0.5) * T);
      if (ok && a < 0) a = i;
      else if (!ok && a >= 0) {
        out.push([-h + a * T, -h + i * T]);
        a = -1;
      }
    }
    return out;
  };
  /** Is there a ladder up the face at `u`? */
  const ladderAt = (f: Face, u: number): boolean => {
    const [tx, tz] = tileAt(...f.P(u, T / 2));
    return sh.ladders.some(([x, z]) => x === tx && z === tz);
  };
  /** Runs of wall (`wall` true) or opening tiles along a face. */
  const runs = (f: Face, wall: boolean): [number, number][] =>
    runsOf(f, (u) => wallAt(...f.P(u, -T / 2)) === wall);
  /** Does a ladder stand against the face anywhere from u0 to u1? */
  const laddered = (f: Face, u0: number, u1: number): boolean => {
    for (let u = u0 + T / 2; u < u1; u += T) if (ladderAt(f, u)) return true;
    return false;
  };
  /** The world direction a face looks along. */
  const normal = (f: Face): [number, number] => {
    const a = on(f, 0, 0, 0).getTranslation(),
      c = on(f, 0, 0, 1).getTranslation();
    return [Math.round(c.x - a.x), Math.round(c.z - a.z)];
  };
  /** Runs of wall with no ladder standing against them. */
  const clearRuns = (f: Face): [number, number][] =>
    runsOf(f, (u) => wallAt(...f.P(u, -T / 2)) && !ladderAt(f, u));
  /** A point of face `f`, `out` m off the wall, with the face's own axes (x along it, z out of it). */
  const on = (f: Face, u: number, y: number, out: number): pc.Mat4 => {
    const [x, z] = f.P(u, out);
    return at(trs(x, y, z, 0, f.ry, 0));
  };
  /** A panel on face `f` from u0 to u1 and y0 to y1, its outer side `out` m off the wall (`th` thick). */
  const panel = (
    f: Face,
    color: number,
    u0: number,
    u1: number,
    ya: number,
    yb: number,
    out: number,
    th = 0.04,
    ink: 'box' | 'none' = 'none',
  ) => {
    const [x, z] = f.P((u0 + u1) / 2, out - th / 2);
    b.add(cube, color, at(trs(x, (ya + yb) / 2, z, 0, f.ry, 0, u1 - u0, yb - ya, th)), ink, 0.02);
  };
  /** A disc of radius `r` on face `f` at (u, y), its outer side `out` m off the wall. */
  const disc = (
    f: Face,
    color: number,
    u: number,
    y: number,
    r: number,
    out: number,
    th: number,
    ink: 'smooth' | 'none' = 'none',
  ) => {
    b.add(
      cyl,
      color,
      on(f, u, y, out - th / 2).mul(trs(0, 0, 0, Math.PI / 2, 0, 0, r, th, r)),
      ink,
      0.03,
    );
  };
  /** A bar across face `f` from (ua, ya) to (ub, yb), `w` wide, its outer side `out` m off the wall. */
  const bar = (
    f: Face,
    color: number,
    ua: number,
    ya: number,
    ub: number,
    yb: number,
    w: number,
    out: number,
    th = 0.05,
  ) => {
    b.add(
      cube,
      color,
      on(f, (ua + ub) / 2, (ya + yb) / 2, out - th / 2).mul(
        trs(0, 0, 0, 0, 0, Math.atan2(yb - ya, ub - ua), Math.hypot(ub - ua, yb - ya), w, th),
      ),
      'none',
    );
  };
  /** A dark surround round an opening from u0 to u1, `h` tall, and a step plate at its foot. */
  const surround = (f: Face, u0: number, u1: number, h: number, step: boolean) => {
    for (const u of [u0, u1]) panel(f, DK, u - 0.1, u + 0.1, 0, h, 0.08, 0.08, 'box');
    panel(f, DK, u0 - 0.1, u1 + 0.1, h - 0.2, h, 0.09, 0.09, 'box');
    if (step) panel(f, STEEL, u0 + 0.1, u1 - 0.1, 0, 0.07, 0.5, 0.5, 'box');
  };
  /** Wheel places along the body (+ the front), each moved along off any opening, the same on both sides. */
  const wheelsAt = (want: [number, number][], R: number): number[] => {
    const clear = (f: Face, u: number) =>
      [-1.05, -0.5, 0, 0.5, 1.05].every((o) => {
        const [x, z] = f.P(u + o, -T / 2);
        return Math.abs(u + o) < (f.n * T) / 2 - 0.2 && wallAt(x, z);
      });
    const out: number[] = [];
    for (const [x, dir] of want)
      for (let k = 0; k <= 12; k++) {
        const u = x + dir * k * 0.25;
        if (!clear(faces.right, u) || !clear(faces.left, -u)) continue;
        if (out.every((w) => Math.abs(w - u) >= R * 2 + 0.1)) out.push(u);
        break;
      }
    return out;
  };
  return {
    NL,
    NW,
    LEN,
    WID,
    y0,
    H,
    O,
    at,
    wallAt,
    faces,
    runs,
    runsOf,
    clearRuns,
    ladderAt,
    laddered,
    normal,
    on,
    panel,
    disc,
    bar,
    surround,
    wheelsAt,
  };
}
type Frame = ReturnType<typeof frameOf>;
/** The long sides, each with the way the front lies along its own `u` (+1 or -1). */
const sides = (F: Frame): [Face, number][] => [
  [F.faces.right, 1],
  [F.faces.left, -1],
];

/**
 * Dress `sh` into `b`. `solid(tx, tz)`: whether that tile of the shell's storey is wall (pass the grid with side doors
 * shut). Panels are left off wherever the block has an opening (a door, the ignition niche), which gets a dark
 * surround instead. Without `kit` the shell has no lettering and no flashing lamps.
 */
export function drawShell(b: Batch, sh: Shell, solid: Solid, stock: Stock, kit?: ShellKit): void {
  switch (sh.kind) {
    case 'saloon':
    case 'bus':
      return busShell(b, sh, solid, stock, kit);
    case 'loco':
      return locoShell(stock, sh, kit);
    case 'trailer':
      return trailerShell(b, sh, solid, kit);
    case 'crane':
      return craneShell(b, sh, solid, kit);
    case 'dome':
      return domeShell(b, sh, solid);
    case 'window':
      return windowShell(b, sh, solid);
    case 'rubble':
      return rubbleShell(b, sh, solid);
    case 'siren':
      return sirenShell(b, sh, solid, kit);
  }
}
/** (The name world.ts calls it by: every kind, not only a bus.) */
export const drawBusShell = drawShell;

// ------------------------------------------------------------------------------------------------ bus
function busShell(b: Batch, block: Shell, blockSolid: Solid, stock: Stock, kit?: ShellKit): void {
  // A nose (a `bus` prop's tiles past the front end) is more body: the same faces, over a box that fills those tiles.
  const n = block.nose ?? 0,
    sh: Shell = { ...block };
  if (sh.front === '+x') sh.x1 += n;
  else if (sh.front === '-x') sh.x0 -= n;
  else if (sh.front === '+z') sh.z1 += n;
  else sh.z0 -= n;
  const inBlock = (x: number, z: number) =>
      x >= block.x0 && x <= block.x1 && z >= block.z0 && z <= block.z1,
    solid: Solid = n
      ? (x, z) =>
          inBlock(x, z)
            ? blockSolid(x, z)
            : x >= sh.x0 && x <= sh.x1 && z >= sh.z0 && z <= sh.z1
              ? true
              : blockSolid(x, z)
      : blockSolid;
  const F = frameOf(b, sh, solid);
  const { LEN, WID, H, faces, runs, on, at } = F;
  if (H < 2.61) return;
  const rail = sh.kind === 'saloon',
    bus = sh.route === '9';
  const paint = rail ? 0x1a6362 : bus ? 0xd29134 : sh.text ? 0x466373 : 0x2d706c;
  const cap = H >= STOREY - 0.04;
  if (n) b.add(cube, 0x313739, at(trs(LEN / 2 - n, H / 2, 0, 0, 0, 0, n * T, H, WID)), 'none');
  for (const face of [faces.left, faces.right, faces.front, faces.back]) {
    const side = face === faces.left || face === faces.right;
    const front = face === faces.front;
    const sign = side && sh.text;
    const open = runs(face, false);
    const span = face.n * T * 0.5;
    const long = F.clearRuns(face).sort(([a, b], [c, d]) => d - c - (b - a));
    // One moulding at the high end of each face covers the seam with
    // the next face. A ladder bay gets the original unobstructed surface.
    stock.place(moulding, on(face, span, 0, 0).mul(trs(0, 0, 0, 0, 0, 0, 1, H / 3.08, 1)), paint);
    for (const [a, b] of long) {
      for (let x = a + 1; x < b; x += 2) {
        const outer = Math.abs(x) > span - 1.1;
        const key = side
          ? outer || Math.round(x - a) % 7 === 0
            ? 'motor'
            : 'side'
          : front
            ? 'bonnet'
            : 'tail';
        stock.place(coachBay(key), on(face, x, 0, 0), paint);
        if (outer) stock.place(corner, on(face, x + Math.sign(x) * 0.726, 2.579, 0.114), paint);
      }
    }
    for (const [a, b] of runs(face, true)) {
      for (let x = a + 1; x < b; x += 2) {
        const h = H - 2.461;
        if (!F.ladderAt(face, x))
          stock.place(
            cant,
            on(face, x, 2.461, 0).mul(trs(0, 0, 0, 0, 0, 0, 1, h / 0.63, 1)),
            paint,
          );
      }
    }
    if (sign && long[0] && long[0][1] - long[0][0] >= 4) {
      const [a, b] = long[0],
        h = cap ? 0.534 : 0.314;
      kit?.sign(
        sign,
        on(face, (a + b) * 0.5, 2.464 + (H - 2.461) * 0.363, 0.127),
        Math.min(5.41, b - a - 1.206),
        h,
        0x172523,
        0xb6b8a9,
      );
    }
    if (!side) {
      for (const s of [-1, 1]) {
        const k = s * (span - 0.505);
        if (!F.wallAt(...face.P(k, -1)) || F.ladderAt(face, k)) continue;
        const x = s * (span - 0.618);
        if (front) {
          stock.place(lampCassette, on(face, x, 0.729, 0.174), paint);
          if (!rail)
            stock.place(
              mirrorBox,
              on(face, s * (span - 0.139), 2.423, 0.119).mul(trs(0, 0, 0, 0, -0.42 * s, 0)),
              paint,
            );
        } else stock.place(tailCluster, on(face, s * (span - 0.291), 0.996, 0.212), paint);
      }
      if (long[0]) {
        const [a, b] = long[0];
        stock.place(reg, on(face, (a + b) * 0.5, 0.419, 0.236), paint);
      }
    }
    for (const [a, b] of open) {
      const main = side || !front,
        bottom = rail ? 3.012 : main ? 2.163 : 2.42;
      for (const u of [a, b])
        stock.place(
          portal,
          on(face, u, 0, 0).mul(trs(0, 0, 0, 0, 0, 0, 1, Math.min(H, bottom + 0.519) / 2.89, 1)),
          paint,
        );
      for (let x = a + 1; x < b; x += 2) {
        if (main) stock.place(step, on(face, x, 0, 0.031), 0xb08b48);
        stock.place(header, on(face, x, bottom + 0.26, 0), paint);
        if (H > bottom + 0.536)
          stock.place(
            cant,
            on(face, x, bottom + 0.52, 0).mul(
              trs(0, 0, 0, 0, 0, 0, 1, (H - bottom - 0.52) / 0.63, 1),
            ),
            paint,
          );
      }
      if (main && sh.route)
        kit?.sign(
          sh.route,
          on(face, (a + b) / 2, bottom + 0.294, 0.211),
          0.681,
          0.327,
          0xedaf5a,
          0x182120,
        );
    }
  }
  if (!rail) {
    const axles = F.wheelsAt(
      LEN >= 20
        ? [
            [LEN / 2 - 4, 1],
            [-LEN / 2 + 8, -1],
            [-LEN / 2 + 6, -1],
          ]
        : [
            [LEN * 0.28, 1],
            [-LEN * 0.28, -1],
          ],
      0.837,
    );
    for (const x of axles)
      for (const [face, s] of sides(F)) stock.place(roadWheel, on(face, s * x, 0, 0), paint);
  }
  if (!cap) {
    b.add(
      cube,
      0xa29e8d,
      at(trs(0, H + 0.068, 0, 0, 0, 0, LEN - 0.023, 0.136, WID - 0.023)),
      'none',
    );
    for (const s of [-1, 1])
      b.add(
        cube,
        0x665f51,
        at(trs(s * LEN * 0.221, H + 0.196, 0, 0, 0, 0, 1.916, 0.124, 1.424)),
        'none',
      );
  }
}

// ------------------------------------------------------------------------------------------------ locomotive cab
/** Exterior and cab controls complete the hood in hillline.ts. The stock is
 * centred on Bertha's walkable shell. Both original openings are clear. */
function locoShell(stock: Stock, sh: Shell, kit?: ShellKit) {
  const x = (sh.x0 + sh.x1 + 1) * T * 0.5,
    z = (sh.z0 + sh.z1 + 1) * T * 0.5,
    y = sh.lv * STOREY;
  stock.place(surfaceModel(carriage), trs(x, y, z), trainRed);
  stock.place(surfaceModel(panelWall), trs(x - 4, y, z, 0, Math.PI * 0.5), trainRed);
  kit?.sign(
    'REQUISITIONED',
    trs(x + 3.731, y + 1.685, z + 4.147),
    2.408,
    0.238,
    0xe7e1ca,
    0x3f483b,
  );
  kit?.sign(
    'MALLOW BAY GUARD',
    trs(x + 3.731, y + 1.387, z + 4.147),
    2.408,
    0.244,
    0xe7e1ca,
    0x3f483b,
  );
}

// ------------------------------------------------------------------------------------------------ box trailer
/**
 * A box trailer: a tall ribbed box (`color`) over a dark shadow with three wheels at the back and a landing leg toward
 * the cab, a band in `color2` carrying its name, two door leaves with lock bars at the back (left off behind a
 * ladder). Its roof is a perch: nothing stands on it.
 */
function trailerShell(b: Batch, sh: Shell, solid: Solid, kit?: ShellKit): void {
  const F = frameOf(b, sh, solid),
    { LEN, H, faces, runs, panel, disc } = F;
  if (H < 2.6) return;
  const body = sh.color,
    band = sh.color2 ?? TEAL,
    rib = tone(body, 0.88);
  for (const [f, s] of sides(F)) {
    for (const [u0, u1] of runs(f, true)) {
      panel(f, DK, u0 - 0.03, u1 + 0.03, 0, 1.0, 0.03);
      for (let u = u0 + 0.3; u < u1 - 0.1; u += 0.6)
        panel(f, rib, u - 0.04, u + 0.04, 1.0, H - 0.25, 0.03, 0.03);
      panel(f, band, u0 - 0.03, u1 + 0.03, 1.95, 2.95, 0.045);
      panel(f, tone(body, 0.7), u0 - 0.03, u1 + 0.03, H - 0.22, H - 0.02, 0.06, 0.06);
      if (kit && sh.text && u1 - u0 >= 6)
        kit.sign(
          sh.text,
          F.on(f, (u0 + u1) / 2, 2.45, 0.052),
          Math.min(u1 - u0 - 1.5, sh.text.length * 0.66),
          0.92,
          luma(band) > 0.55 ? DK : 0xffffff,
          band,
        );
    }
    // Three axles at the back, the landing leg toward the cab.
    for (const x of F.wheelsAt(
      [
        [-LEN / 2 + 1.0, 1],
        [-LEN / 2 + 2.15, 1],
        [-LEN / 2 + 3.3, 1],
      ],
      0.5,
    )) {
      disc(f, DK, s * x, 0.5, 0.5, 0.2, 0.17, 'smooth');
      disc(f, STEEL, s * x, 0.5, 0.24, 0.22, 0.04);
    }
    panel(
      f,
      GREY,
      s * (LEN / 2 - 2.6) - 0.08,
      s * (LEN / 2 - 2.6) + 0.08,
      0,
      1.0,
      0.14,
      0.12,
      'box',
    );
    panel(f, GREY, s * (LEN / 2 - 2.6) - 0.22, s * (LEN / 2 - 2.6) + 0.22, 0, 0.06, 0.2, 0.2);
  }
  // The back: a door leaf per tile, two lock bars on each; the tile behind a ladder is left alone.
  {
    const f = faces.back;
    for (const [u0, u1] of F.clearRuns(f)) {
      panel(f, DK, u0, u1, 0, 1.0, 0.03);
      panel(f, tone(body, 0.7), u0, u1, H - 0.22, H - 0.02, 0.06, 0.06);
      for (let u = u0; u < u1 - 0.1; u += T) {
        panel(f, tone(body, 0.94), u + 0.08, u + T - 0.08, 1.05, H - 0.3, 0.035, 0.03, 'box');
        for (const k of [0.32, 0.68])
          panel(f, GREY, u + T * k - 0.035, u + T * k + 0.035, 1.0, H - 0.3, 0.07, 0.035);
        panel(f, DK, u + T * 0.32 - 0.12, u + T * 0.68 + 0.12, 1.5, 1.6, 0.08, 0.02);
      }
      for (const u of [u0 + 0.35, u1 - 0.35])
        panel(f, 0xff4d5e, u - 0.14, u + 0.14, 0.55, 0.8, 0.05);
    }
  }
  // The front: the bulkhead, with a refrigeration unit high on it.
  {
    const f = faces.front;
    for (const [u0, u1] of runs(f, true)) {
      panel(f, DK, u0, u1, 0, 1.0, 0.03);
      panel(f, tone(body, 0.7), u0, u1, H - 0.22, H - 0.02, 0.06, 0.06);
      const m = (u0 + u1) / 2,
        w = Math.min(1.8, u1 - u0 - 0.8);
      if (w < 0.8) continue;
      panel(f, STEEL, m - w / 2, m + w / 2, H - 1.7, H - 0.45, 0.3, 0.3, 'box');
      panel(f, 0x54506e, m - w / 2 + 0.15, m + w / 2 - 0.15, H - 1.5, H - 0.9, 0.32, 0.03);
    }
  }
}

// ------------------------------------------------------------------------------------------------ tower crane
/**
 * The roadworks crane. The block is its mast: a dark recessed panel (the wall's own paint, `color`) behind corner
 * posts and cross braces in `color2`, left off behind the ladder. The open floor on top is its cab: four posts, a rail
 * on the sides with no ladder, a roof slab with the slewing ring on it. Over that a lattice jib out to `reach`, where
 * the hook hangs, and a short counter-jib with its weight the other way. Nothing collides.
 */
function craneShell(b: Batch, sh: Shell, solid: Solid, kit?: ShellKit): void {
  const F = frameOf(b, sh, solid),
    { LEN, WID, y0, H, at, faces, panel, bar } = F;
  const steel = 0xcf9132,
    all = [faces.left, faces.right, faces.front, faces.back];
  // ---- the mast: corner posts, and an X in every 2 m bay of every face.
  const bays = Math.max(1, Math.round(H / 2.1)),
    bh = H / bays;
  for (const f of all) {
    const half = (f.n * T) / 2;
    panel(f, steel, half - 0.3, half + 0.06, 0, H, 0.06, 0.36, 'box');
    for (let i = 0; i < f.n; i++) {
      const u0 = -half + i * T + (i ? 0 : 0.3),
        u1 = -half + (i + 1) * T - (i === f.n - 1 ? 0.3 : 0);
      if (F.ladderAt(f, -half + (i + 0.5) * T) || !F.wallAt(...f.P(-half + (i + 0.5) * T, -T / 2)))
        continue;
      for (let k = 0; k < bays; k++) {
        bar(f, steel, u0, k * bh + 0.06, u1, (k + 1) * bh - 0.06, 0.14, 0.05);
        bar(f, steel, u0, (k + 1) * bh - 0.06, u1, k * bh + 0.06, 0.14, 0.05);
        if (k) panel(f, steel, u0, u1, k * bh - 0.08, k * bh + 0.08, 0.055, 0.05);
      }
    }
  }
  // The plate on its east face: LOAD MOVING.
  if (sh.text) {
    const f = all.find((q) => F.normal(q)[0] === 1);
    if (f) {
      panel(f, 0xe03131, -1.25, 1.25, 2.32, 2.88, 0.09, 0.04, 'box');
      kit?.sign(sh.text, F.on(f, 0, 2.6, 0.096), 2.4, 0.5, 0xffffff, 0xe03131);
    }
  }
  // ---- the cab on the mast: posts, a rail where there is no ladder, the roof and the slewing ring.
  const CH = 2.5,
    ry = H + CH;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      b.add(
        cube,
        steel,
        at(trs(sx * (LEN / 2 - 0.06), H + CH / 2, sz * (WID / 2 - 0.06), 0, 0, 0, 0.12, CH, 0.12)),
        'box',
        0.02,
      );
  for (const f of all) {
    const half = (f.n * T) / 2;
    let laddered = false;
    for (let i = 0; i < f.n; i++) laddered ||= F.ladderAt(f, -half + (i + 0.5) * T);
    if (laddered) continue;
    for (const y of [0.55, 1.0])
      panel(f, steel, -half + 0.12, half - 0.12, H + y - 0.025, H + y + 0.025, -0.03, 0.05);
    for (let u = -half + T; u < half - 0.1; u += T)
      panel(f, steel, u - 0.025, u + 0.025, H, H + 1.0, -0.03, 0.05);
  }
  b.raw(make(platformRoof(LEN, WID), undefined, at(trs(0, ry - 0.12, 0))));
  b.add(cube, DK, at(trs(0, ry - 0.06, 0, 0, 0, 0, LEN + 0.3, 0.12, WID + 0.3)), 'none');
  b.add(cube, steel, at(trs(0, ry + 0.1, 0, 0, 0, 0, LEN + 0.2, 0.2, WID + 0.2)), 'box', 0.03);
  b.add(cyl, GREY, at(trs(0, ry + 0.45, 0, 0, 0, 0, 1.2, 0.5, 1.2)), 'smooth', 0.03);
  for (const [sx, sz] of [
    [1, 1],
    [-1, -1],
  ]) {
    const m = at(trs(sx * (LEN / 2 - 0.2), ry + 0.26, sz * (WID / 2 - 0.2), 0, 0, 0, 0.14)),
      p = m.getTranslation();
    b.add(ball, 0xffb300, m, 'none');
    kit?.blink(p.x, p.y, p.z, 1.6, 0xffb300);
  }
  // ---- the jib, in the world's own axes: from the mast's middle out over the hook, the counter-jib the other way.
  const c = at(trs(0, 0, 0)).getTranslation(),
    hx = sh.reach ? sh.reach[0] * T - c.x : 0,
    hz = sh.reach ? sh.reach[1] * T - c.z : 12,
    reach = Math.hypot(hx, hz),
    J = trs(c.x, y0, c.z, 0, Math.atan2(hx, hz), 0), // +z along the jib
    jb = (m: pc.Mat4) => J.clone().mul(m),
    ya = ry + 0.7, // the lower chords, and the top one
    yt = ya + 1.0;
  /** A bar of the jib's frame from (x, y, z) to (x1, y1, z1), `t` thick. */
  const strut = (
    x: number,
    y: number,
    z: number,
    x1: number,
    y1: number,
    z1: number,
    t: number,
    ink: Ink = 'none',
  ) => b.add(cube, steel, jb(span(x, y, z, x1, y1, z1, t)), ink, 0.02);
  // Keep the suspended weights outside the diagonal of the operator platform.
  const z0 = -Math.hypot(LEN / 2, WID / 2) - 2.1,
    z1 = reach + 1;
  strut(0, yt, z0, 0, yt, z1, 0.16, 'box');
  for (const sx of [-1, 1]) strut(sx * 0.5, ya, z0, sx * 0.5, ya, z1, 0.14, 'box');
  for (let z = z0, i = 0; z < z1 - 0.2; z += 1.5, i++) {
    const zn = Math.min(z1, z + 1.5);
    for (const sx of [-1, 1]) {
      // (A zigzag up each side, and a tie across the bottom at every other node.)
      if (i % 2) strut(sx * 0.5, ya, z, 0, yt, zn, 0.08);
      else strut(0, yt, z, sx * 0.5, ya, zn, 0.08);
    }
    if (i % 2 === 0) strut(-0.5, ya, zn, 0.5, ya, zn, 0.08);
  }
  // The tie bars from the tower head, the counterweight, the hoist and the hook block.
  b.add(cube, steel, jb(trs(0, yt + 1.1, 0, 0, 0, 0, 0.3, 2.2, 0.3)), 'box', 0.02);
  strut(0, yt + 2.2, 0, 0, yt + 0.1, reach * 0.55, 0.06);
  strut(0, yt + 2.2, 0, 0, yt + 0.1, z0 + 0.6, 0.06);
  for (let i = 0; i < 4; i++)
    b.add(cube, 0x827e70, jb(trs(0, ya - 0.135 - i * 0.32, z0 + 0.9, 0, 0, 0, 1.21, 0.304, 1.56)));
  for (const z of [0.37, 1.43]) {
    for (const side of [-1, 1])
      b.add(cube, steel, jb(trs(0.608 * side, ya - 0.691, z0 + z, 0, 0, 0, 0.065, 1.435, 0.137)));
    b.add(cube, 0x383632, jb(trs(0, ya - 1.36, z0 + z, 0, 0, 0, 1.32, 0.117, 0.142)));
  }
  const hy = 3.4; // the hook block's middle over the pit floor
  b.add(cube, DK, jb(trs(0, (ya + hy) / 2, reach, 0, 0, 0, 0.04, ya - hy, 0.04)), 'none');
  b.add(cube, steel, jb(trs(0, ya - 0.18, reach, 0, 0, 0, 0.6, 0.3, 0.5)), 'box', 0.02);
  b.add(cube, steel, jb(trs(0, hy, reach, 0, 0, 0, 0.5, 0.5, 0.36)), 'box', 0.025);
  for (const y of [-0.1, 0.1])
    b.add(cube, DK, jb(trs(0, hy + y, reach, 0, 0, 0, 0.51, 0.06, 0.37)), 'none');
  b.add(cube, DK, jb(trs(0, hy - 0.42, reach, 0, 0, 0, 0.07, 0.36, 0.07)), 'none');
  b.add(cube, DK, jb(trs(0.1, hy - 0.6, reach, 0, 0, 0, 0.27, 0.07, 0.07)), 'none');
  b.add(cube, DK, jb(trs(0.2, hy - 0.5, reach, 0, 0, 0, 0.07, 0.2, 0.07)), 'none');
}

// ------------------------------------------------------------------------------------------------ salt dome
/**
 * The salt store: the block's walls are white already (its facade); this bands their foot in `color2`, sets a low dome
 * on the wall top (kept well inside the block, clear of the conveyor deck on its corner) with ribs and a vent on the
 * crown, and runs the loading chute from the lower corner up to the dome's shoulder.
 */
function domeShell(b: Batch, sh: Shell, solid: Solid): void {
  const F = frameOf(b, sh, solid),
    { LEN, WID, y0, H, at, faces, panel } = F;
  const white = sh.color,
    base = sh.color2 ?? 0xc9c6d6;
  for (const f of [faces.left, faces.right, faces.front, faces.back])
    for (const [u0, u1] of F.runs(f, true)) panel(f, base, u0 - 0.03, u1 + 0.03, 0, 1.2, 0.03);
  const R = Math.min(12, Math.min(LEN, WID) / 2 - 2.5),
    rise = R * 0.42;
  b.add(half, white, at(trs(0, H, 0, 0, 0, 0, R, rise, R)), 'smooth', 0.06);
  b.add(
    cyl,
    tone(white, 0.9),
    at(trs(0, H + 0.12, 0, 0, 0, 0, R + 0.35, 0.24, R + 0.35)),
    'smooth',
    0.04,
  );
  // Eight ribs: four hoops over the crown, each a thin disc standing through the dome.
  for (let i = 0; i < 4; i++)
    b.add(
      cyl,
      0xd6d0e0,
      at(
        trs(0, H, 0, 0, (i * Math.PI) / 4, 0).mul(
          trs(0, 0, 0, Math.PI / 2, 0, 0, R + 0.05, 0.14, rise + 0.05),
        ),
      ),
      'none',
    );
  b.add(cyl, GREY, at(trs(0, H + rise + 0.25, 0, 0, 0, 0, 0.6, 0.7, 0.6)), 'smooth', 0.03);
  b.add(cyl, DK, at(trs(0, H + rise + 0.63, 0, 0, 0, 0, 0.75, 0.08, 0.75)), 'none');
  // The loading chute: from the conveyor's deck (`reach`) up to the dome's shoulder.
  if (sh.reach) {
    const c = at(trs(0, 0, 0)).getTranslation(),
      fx = sh.reach[0] * T,
      fz = sh.reach[1] * T,
      d = Math.hypot(fx - c.x, fz - c.z),
      k = (R * 0.86) / d; // where it meets the dome, along the way to its middle
    if (d > R)
      b.add(
        cube,
        0xf08a24,
        span(
          fx,
          y0 + STOREY + 0.7,
          fz,
          c.x + (fx - c.x) * k,
          y0 + H + rise * 0.5,
          c.z + (fz - c.z) * k,
          0.8,
        ),
        'box',
        0.03,
      );
  }
}

// ------------------------------------------------------------------------------------------------ Wren's window
/**
 * The reinforced window in the control shed (chapter 4): a bolted steel frame on the block's front face with a wire
 * grille in it, and behind the wire Wren at her radio, in relief: white coat, lavender collar, brown hair in a bun,
 * round glasses, a headset with its microphone, one hand up. A taped note in the corner. No collision.
 */
function windowShell(b: Batch, sh: Shell, solid: Solid): void {
  const F = frameOf(b, sh, solid),
    f = F.faces.front,
    { panel } = F;
  const W = 1.6,
    Y0 = 1.1,
    Y1 = 2.2,
    O = F.on(f, 0, 0, 0),
    /** A part in the window's own axes: x along the wall, y up from the floor, z out of it. */
    put = (g: typeof cube, color: number, m: pc.Mat4, ink: Ink = 'none') =>
      b.add(g, color, O.clone().mul(m), ink, 0.012),
    /** A disc facing out of the wall. */
    dot = (color: number, x: number, y: number, z: number, r: number, th = 0.02) =>
      put(cyl, color, trs(x, y, z, Math.PI / 2, 0, 0, r, th, r));
  // The lit room behind, and the frame standing out of the wall round it, with six bolt heads.
  panel(f, 0xffe2a0, -W / 2, W / 2, Y0, Y1, 0.02, 0.02);
  panel(f, GREY, -W / 2 - 0.12, W / 2 + 0.12, Y1, Y1 + 0.12, 0.2, 0.2, 'box');
  panel(f, GREY, -W / 2 - 0.12, W / 2 + 0.12, Y0 - 0.12, Y0, 0.2, 0.2, 'box');
  for (const s of [-1, 1]) {
    panel(f, GREY, s * (W / 2 + 0.06) - 0.06, s * (W / 2 + 0.06) + 0.06, Y0, Y1, 0.2, 0.2, 'box');
    for (const y of [Y0 - 0.06, (Y0 + Y1) / 2, Y1 + 0.06])
      put(cube, DK, trs(s * (W / 2 + 0.06), y, 0.205, 0, 0, 0, 0.05, 0.05, 0.02));
  }
  // Wren: a bust in relief, a little left of the middle.
  const x = -0.15,
    hy = Y0 + 0.62, // her head's middle
    skin = 0xffd9b8,
    hair = 0x8a5a3c,
    coat = 0xf4f4ff,
    lav = 0xc9a8ff;
  put(cube, coat, trs(x, Y0 + 0.19, 0.07, 0, 0, 0, 0.7, 0.38, 0.1), 'box');
  for (const s of [-1, 1])
    put(cube, lav, trs(x + s * 0.09, Y0 + 0.34, 0.125, 0, 0, s * 0.6, 0.18, 0.07, 0.03));
  put(ball, hair, trs(x, hy + 0.04, 0.06, 0, 0, 0, 0.27, 0.27, 0.05));
  put(ball, hair, trs(x + 0.04, hy + 0.36, 0.06, 0, 0, 0, 0.1, 0.1, 0.05)); // the bun
  put(ball, skin, trs(x, hy, 0.09, 0, 0, 0, 0.24, 0.23, 0.06), 'smooth');
  put(ball, hair, trs(x, hy + 0.16, 0.1, 0, 0, 0, 0.245, 0.1, 0.06)); // the fringe
  for (const s of [-1, 1]) {
    dot(DK, x + s * 0.1, hy, 0.15, 0.075); // round glasses
    dot(0xbfe6ff, x + s * 0.1, hy, 0.156, 0.055);
    dot(DK, x + s * 0.1, hy - 0.005, 0.162, 0.018);
    // The headset: an ear cup each side, the band over her hair.
    dot(DK, x + s * 0.25, hy - 0.01, 0.1, 0.085, 0.07);
    put(cube, DK, span(x + s * 0.25, hy + 0.06, 0.1, x + s * 0.13, hy + 0.3, 0.1, 0.04));
  }
  put(cube, DK, trs(x, hy + 0.3, 0.1, 0, 0, 0, 0.28, 0.04, 0.04));
  put(cube, DK, trs(x, hy, 0.153, 0, 0, 0, 0.06, 0.016, 0.01)); // the bridge of her glasses
  put(cube, 0xb5523b, trs(x, hy - 0.13, 0.148, 0, 0, 0, 0.07, 0.02, 0.01)); // a small smile
  put(cube, DK, span(x - 0.25, hy - 0.06, 0.13, x - 0.1, hy - 0.15, 0.16, 0.02)); // the microphone's boom
  put(ball, DK, trs(x - 0.1, hy - 0.15, 0.16, 0, 0, 0, 0.03));
  // Her hand up: hello.
  put(cube, coat, span(x + 0.33, Y0 + 0.2, 0.09, x + 0.47, Y0 + 0.56, 0.09, 0.1), 'box');
  put(ball, skin, trs(x + 0.5, Y0 + 0.66, 0.09, 0, 0, -0.3, 0.075, 0.095, 0.04), 'smooth');
  // The note taped inside the glass, low in the corner.
  put(cube, 0xfff1c9, trs(W / 2 - 0.2, Y0 + 0.2, 0.172, 0, 0, 0.08, 0.2, 0.25, 0.006));
  put(cube, 0xc9c6d6, trs(W / 2 - 0.2, Y0 + 0.32, 0.176, 0, 0, 0.08, 0.08, 0.03, 0.004));
  // The wire in the glass: four rods each way on the diagonal.
  for (const way of [1, -1])
    for (const k of [-0.6, -0.2, 0.2, 0.6]) {
      // (The line through (k, the pane's middle), cut to the pane.)
      const mid = (Y0 + Y1) / 2,
        ua = Math.max(-W / 2, k - (Y1 - Y0) / 2),
        ub = Math.min(W / 2, k + (Y1 - Y0) / 2);
      F.bar(f, 0x54506e, ua, mid + way * (ua - k), ub, mid + way * (ub - k), 0.014, 0.19, 0.01);
    }
}

// ------------------------------------------------------------------------------------------------ rockslide
const ROCKS = [0x8a8596, 0x756f86, 0x9a8f8a, 0x7d7a94, 0x8a6a4c, 0x6f5a48];
/**
 * A rockslide: the block stays the wall it is, heaped over with boulders. On every face with open ground before it,
 * boulders piled from the foot to past the top (so the top line is broken) and scree spilling a little way out; more
 * boulders lying on the top. All from the place, the same every time. Nothing collides.
 */
function rubbleShell(b: Batch, sh: Shell, solid: Solid): void {
  const F = frameOf(b, sh, solid),
    { LEN, WID, H, at, faces } = F;
  let seed = sh.x0 * 31 + sh.z0 * 17;
  const r = () => hash2(seed++, sh.z0 + (seed >> 5));
  const stone = (m: pc.Mat4, earth = false) => {
    const c = ROCKS[earth ? 4 + Math.floor(r() * 2) : Math.floor(r() * 4)];
    b.add(rock, tone(c, 0.9 + r() * 0.2), m, 'smooth', 0.035);
  };
  for (const f of [faces.left, faces.right, faces.front, faces.back]) {
    const half = (f.n * T) / 2;
    for (const [u0, u1] of F.runsOf(f, (u) => !F.wallAt(...f.P(u, T / 2)) && u > -half - 1)) {
      // Courses of boulders up the face, each a little further back than the one under it, the top one over the edge.
      for (let y = 0.5; y < H + 1.2; y += 1.25)
        for (let u = u0 + 0.4 + r() * 0.5; u < u1 - 0.2; u += 1.15 + r() * 0.5) {
          const k = 0.95 + r() * 0.75,
            out = Math.max(-0.2, 0.75 * (1 - y / H)) + r() * 0.3 - (y > H ? 0.6 : 0);
          stone(
            F.on(f, u, y + (r() - 0.5) * 0.5, out).mul(
              trs(0, 0, 0, r() * 3, r() * 3, r() * 3, k * (1 + r() * 0.5), k * 0.8, k),
            ),
            r() < 0.18,
          );
        }
      // Scree at the foot: small stones and clods of earth.
      for (let u = u0 + 0.3; u < u1; u += 0.55 + r() * 0.6) {
        const k = 0.18 + r() * 0.3;
        stone(
          F.on(f, u, k * 0.4, 1.0 + r() * 0.9).mul(
            trs(0, 0, 0, 0, r() * 3, 0, k * 1.3, k * 0.7, k),
          ),
          r() < 0.4,
        );
      }
    }
  }
  // The heap's top: big slabs lying every which way.
  for (let x = -LEN / 2 + 1.5; x < LEN / 2 - 1; x += 2.6)
    for (let z = -WID / 2 + 1.5; z < WID / 2 - 1; z += 2.8) {
      const k = 1.5 + r() * 0.9;
      stone(
        at(
          trs(
            x + (r() - 0.5) * 1.4,
            H + (r() - 0.3) * 0.7,
            z + (r() - 0.5) * 1.4,
            r() * 0.5,
            r() * 3,
            r() * 0.5,
            k * 1.2,
            k * 0.6,
            k,
          ),
        ),
        r() < 0.15,
      );
    }
}

// ------------------------------------------------------------------------------------------------ rooftop siren
/**
 * An evacuation siren on the block's top, at its front edge (the Guard's command post: "the cabin with the siren on
 * the roof"): proplooks.ts 'siren' on a short mast, a size up so it carries from the ground. A grey foot, the mast,
 * a red head with a cream horn each way along the roof edge, a red lamp that flashes.
 */
function sirenShell(b: Batch, sh: Shell, solid: Solid, kit?: ShellKit): void {
  const { LEN, H, at } = frameOf(b, sh, solid),
    RED = sh.color,
    x = LEN / 2 - 0.55,
    top = H + 2.3; // the head's middle
  b.add(cube, 0x6f7f9a, at(trs(x, H + 0.15, 0, 0, 0, 0, 0.9, 0.3, 0.9)), 'box', 0.03);
  b.add(cyl, 0x5a5670, at(trs(x, H + 1.2, 0, 0, 0, 0, 0.11, 2.0, 0.11)), 'smooth', 0.03);
  b.add(cube, RED, at(trs(x, top, 0, 0, 0, 0, 0.66, 0.54, 0.66)), 'box', 0.025);
  b.add(cube, tone(RED, 0.7), at(trs(x, top + 0.42, 0, 0, 0, 0, 0.27, 0.34, 0.27)), 'none');
  for (const s of [-1, 1]) {
    b.add(
      horn,
      0xfff1c9,
      at(trs(x, top + 0.44, s * 0.42, (s * Math.PI) / 2, 0, 0, 0.21, 0.62, 0.21)),
      'smooth',
      0.025,
    );
    b.add(cyl, DK, at(trs(x, top + 0.44, s * 0.73, Math.PI / 2, 0, 0, 0.16, 0.02, 0.16)), 'none');
  }
  const lamp = at(trs(x, top + 0.7, 0, 0, 0, 0, 0.2));
  b.add(ball, 0xff3344, lamp, 'smooth', 0.015);
  const p = lamp.getTranslation();
  kit?.blink(p.x, p.y, p.z, 2.6, 0xff3344);
}
