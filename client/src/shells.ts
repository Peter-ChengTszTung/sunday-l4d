// A wall block dressed as a vehicle (areas.ts `Shell`): Hospital Shuttle No. 4 is a safe room, so its body is a block
// of walls, and this paints that block's own faces as a bus. Looks only: thin panels a few centimetres proud of the
// wall faces, wheels standing off the long sides and a roof cap on the wall tops, all in the chunk's prop batch. The
// block, its door and its niche stay exactly what the map made them.
import * as pc from 'playcanvas';
import { TILE, STOREY } from '../../shared/constants';
import { box, cylinder, trs } from './geo';
import type { Batch } from './gfx';
import type { Shell } from './areas';

const T = TILE;
const cube = box(),
  cyl = cylinder(16);
const DK = 0x2b2540,
  GLASS = 0x3b3a66,
  TEAL = 0x3fb8a8,
  STEEL = 0xc9c6d6;
const tone = (c: number, k: number): number => {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};

/**
 * Dress `sh` as a bus into `b`. `solid(tx, tz)`: whether that tile of the shell's storey is wall (pass the grid with
 * side doors shut). Panels are left off wherever the block has an opening (a door, the ignition niche), which gets
 * a dark surround instead.
 */
export function drawBusShell(
  b: Batch,
  sh: Shell,
  solid: (tx: number, tz: number) => boolean,
): void {
  const alongX = sh.front === '+x' || sh.front === '-x',
    nx = sh.x1 - sh.x0 + 1,
    nz = sh.z1 - sh.z0 + 1,
    NL = alongX ? nx : nz, // tiles along the body, and across it
    NW = alongX ? nz : nx,
    LEN = NL * T,
    WID = NW * T,
    y0 = sh.lv * STOREY,
    H = sh.y - y0,
    // The shell's frame: +x toward its front, z across it, the origin on the floor under its middle.
    yaw = { '+x': 0, '-x': Math.PI, '+z': -Math.PI / 2, '-z': Math.PI / 2 }[sh.front],
    O = trs(((sh.x0 + sh.x1 + 1) / 2) * T, y0, ((sh.z0 + sh.z1 + 1) / 2) * T, 0, yaw, 0),
    at = (m: pc.Mat4) => O.clone().mul(m);
  if (H < 2.6 || NL < 4 || NW < 2) return;
  const _p = new pc.Vec3();
  /** Is the tile under the frame's point (x, z) wall? */
  const wallAt = (x: number, z: number): boolean => {
    O.transformPoint(_p.set(x, 0, z), _p);
    return solid(Math.floor(_p.x / T), Math.floor(_p.z / T));
  };
  const body = sh.color,
    skirt = tone(body, 0.84),
    arch = tone(body, 0.6);

  type Face = {
    /** Tiles along it. */ n: number;
    /** A point `u` m along the face (from its middle) and `out` m off the wall, in the shell's frame. */
    P(u: number, out: number): [number, number];
    /** Yaw that lays a box's x along the face and its z along the face's outward normal. */ ry: number;
  };
  const faces: Record<'left' | 'right' | 'front' | 'back', Face> = {
    right: { n: NL, P: (u, o) => [u, WID / 2 + o], ry: 0 },
    left: { n: NL, P: (u, o) => [-u, -WID / 2 - o], ry: Math.PI },
    front: { n: NW, P: (u, o) => [LEN / 2 + o, -u], ry: Math.PI / 2 },
    back: { n: NW, P: (u, o) => [-LEN / 2 - o, u], ry: -Math.PI / 2 },
  };
  /** Runs [from, to) of wall (`wall` true) or opening tiles along a face, in metres from its middle. */
  const runs = (f: Face, wall: boolean): [number, number][] => {
    const out: [number, number][] = [],
      half = (f.n * T) / 2;
    let a = -1;
    for (let i = 0; i <= f.n; i++) {
      const [x, z] = f.P(-half + (i + 0.5) * T, -T / 2),
        is = i < f.n && wallAt(x, z) === wall;
      if (is && a < 0) a = i;
      else if (!is && a >= 0) {
        out.push([-half + a * T, -half + i * T]);
        a = -1;
      }
    }
    return out;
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
    const [x, z] = f.P(u, out - th / 2);
    b.add(
      cyl,
      color,
      at(trs(x, y, z, 0, f.ry, 0).mul(trs(0, 0, 0, Math.PI / 2, 0, 0, r, th, r))),
      ink,
      0.03,
    );
  };
  /** The paint every face shares, over a run of wall: the skirt and the teal stripe, carried 3 cm past the block's corners. */
  const paint = (f: Face, u0: number, u1: number) => {
    const half = (f.n * T) / 2,
      a = u0 <= -half + 1e-3 ? u0 - 0.03 : u0,
      c = u1 >= half - 1e-3 ? u1 + 0.03 : u1;
    panel(f, skirt, a, c, 0, 0.9, 0.03);
    panel(f, DK, a, c, 0.9, 0.93, 0.034);
    panel(f, TEAL, a, c, 1.0, 1.25, 0.04);
  };
  /** A dark surround round an opening from u0 to u1, `h` tall, and a step plate at its foot. */
  const surround = (f: Face, u0: number, u1: number, h: number, step: boolean) => {
    for (const u of [u0, u1]) panel(f, DK, u - 0.1, u + 0.1, 0, h, 0.08, 0.08, 'box');
    panel(f, DK, u0 - 0.1, u1 + 0.1, h - 0.2, h, 0.09, 0.09, 'box');
    if (step) panel(f, STEEL, u0 + 0.1, u1 - 0.1, 0, 0.07, 0.5, 0.5, 'box');
  };
  const top = Math.min(2.5, H - 0.7); // the window band's top, under the wall's cornice

  // ---- the long sides: a window band with mullions, the door's surround, wheels under arches.
  for (const f of [faces.left, faces.right]) {
    for (const [u0, u1] of runs(f, true)) {
      paint(f, u0, u1);
      if (u1 - u0 < 1.6) continue;
      const a = u0 + 0.4,
        c = u1 - 0.4;
      panel(f, DK, a - 0.04, c + 0.04, 1.46, top + 0.04, 0.03);
      panel(f, GLASS, a, c, 1.5, top, 0.04);
      for (let u = Math.ceil((a + 0.5) / 2) * 2; u < c - 0.5; u += 2)
        panel(f, body, u - 0.07, u + 0.07, 1.5, top, 0.05);
    }
    for (const [u0, u1] of runs(f, false)) surround(f, u0, u1, H, true);
  }
  // Wheels: one axle behind the front, two close together at the back; each is moved along (the same on both sides) off
  // any opening.
  const clear = (f: Face, u: number) =>
    [-1.05, -0.5, 0, 0.5, 1.05].every((o) => {
      const [x, z] = f.P(u + o, -T / 2);
      return Math.abs(u + o) < (f.n * T) / 2 - 0.2 && wallAt(x, z);
    });
  const R = 0.72,
    wheels: number[] = [];
  // (Along the body: + is the front. The left face's own `u` runs the other way.)
  const want: [number, number][] =
    LEN >= 20
      ? [
          [LEN / 2 - 4, 1],
          [-LEN / 2 + 8, -1],
          [-LEN / 2 + 6, -1],
        ]
      : [
          [LEN * 0.28, 1],
          [-LEN * 0.28, -1],
        ];
  for (const [x, dir] of want)
    for (let k = 0; k <= 12; k++) {
      const u = x + dir * k * 0.25;
      if (!clear(faces.right, u) || !clear(faces.left, -u)) continue;
      if (wheels.every((w) => Math.abs(w - u) >= R * 2 + 0.1)) wheels.push(u);
      break;
    }
  for (const x of wheels)
    for (const [f, u] of [
      [faces.right, x],
      [faces.left, -x],
    ] as const) {
      disc(f, arch, u, 0.6, 0.9, 0.05, 0.05);
      disc(f, DK, u, R, R, 0.25, 0.2, 'smooth');
      disc(f, STEEL, u, R, R * 0.5, 0.27, 0.04);
      disc(f, DK, u, R, R * 0.16, 0.29, 0.04);
    }

  // ---- the front: a windscreen pane and a headlamp on each wall run, a bumper under them; the niche is the engine hatch.
  {
    const f = faces.front;
    for (const [u0, u1] of runs(f, true)) {
      paint(f, u0, u1);
      const m = (u0 + u1) / 2,
        pw = Math.min(3.2, u1 - u0 - 0.6),
        py = Math.min(2.7, H - 0.5);
      if (pw > 0.6) {
        panel(f, DK, m - pw / 2 - 0.07, m + pw / 2 + 0.07, 1.43, py + 0.07, 0.035);
        panel(f, 0xbfe6ff, m - pw / 2, m + pw / 2, 1.5, py, 0.05);
        // (A wiper at rest across the foot of the pane.)
        const [x, z] = f.P(m - pw * 0.12, 0.06);
        b.add(
          cube,
          DK,
          at(trs(x, 1.72, z, 0, f.ry, 0).mul(trs(0, 0, 0, 0, 0, 1.3, 0.05, pw * 0.5, 0.02))),
          'none',
        );
      }
      disc(f, STEEL, m, 0.8, 0.31, 0.06, 0.06, 'smooth');
      disc(f, 0xfff3a8, m, 0.8, 0.25, 0.08, 0.04);
      panel(f, 0x54506e, u0 + 0.15, u1 - 0.15, 0.34, 0.56, 0.16, 0.16, 'box');
    }
    for (const [u0, u1] of runs(f, false)) surround(f, u0, u1, Math.min(2.4, H - 0.3), false);
  }
  // ---- the back: a rear window, tail lamps, one bumper.
  {
    const f = faces.back;
    for (const [u0, u1] of runs(f, true)) {
      paint(f, u0, u1);
      if (u1 - u0 >= 4) {
        panel(f, DK, u0 + 1.16, u1 - 1.16, 1.46, top + 0.04, 0.03);
        panel(f, GLASS, u0 + 1.2, u1 - 1.2, 1.5, top, 0.04);
      }
      for (const u of [u0 + 0.6, u1 - 0.6]) panel(f, 0xff4d5e, u - 0.16, u + 0.16, 1.0, 1.32, 0.06);
      panel(f, 0x54506e, u0 + 0.15, u1 - 0.15, 0.34, 0.56, 0.16, 0.16, 'box');
    }
    for (const [u0, u1] of runs(f, false)) surround(f, u0, u1, H, true);
  }

  // ---- the roof cap on the wall tops, with two hatches.
  const roof = 0xbfe0d6;
  b.add(cube, roof, at(trs(0, H + 0.175, 0, 0, 0, 0, LEN - 0.4, 0.35, WID - 0.4)), 'box', 0.04);
  for (const s of [-1, 1])
    b.add(
      cube,
      tone(roof, 0.8),
      at(trs(s * LEN * 0.22, H + 0.39, 0, 0, 0, 0, 1.8, 0.08, Math.min(1.4, WID * 0.3))),
      'box',
      0.02,
    );
}
