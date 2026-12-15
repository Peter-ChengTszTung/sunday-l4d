// Classic proportions, colours, ink and lamp offsets. The shared driver
// places these parts, clips the light cone and handles every transition.
import type * as pc from 'playcanvas';
import { TILE } from '../../../shared/constants';
import {
  type Geo,
  box,
  cylinder,
  sphere,
  make,
  merge,
  inflateSmooth,
  insideOut,
  trs,
} from '../geo';
import type { Spot, TrapArt } from '../trapgfx';
import { INK_LIT } from './pickups';

const T = TILE;
const cube = box(),
  ball = sphere(10, 7),
  disc = cylinder(16);
// Snoozle's colours: candy pink, cream wool, a lilac face.
const PINK = 0xff8fab,
  WOOL = 0xfff4d2,
  FACE = 0xc9b3f2,
  DARK = 0x2b2540;
/** The same, for whoever else draws him (world.ts: the billboard). */
export const SNOOZLE = { pink: PINK, wool: WOOL, face: FACE } as const;
/** An alarm car's windows: paler than the 0xbfe6ff of every other car (world.ts drawProp). */
const PALE_GLASS = 0xeefaff;
const LED = 0xff2a3c,
  HEAD = 0xfffbe0,
  TAIL = 0xff6a78,
  AMBER = 0xffb52e;
/**
 * The Snoozle sheep of a nightlight, asleep: a wool cloud, a lilac face with closed eyes, drooping ears.
 * Origin: where the light hangs; +z out of the wall. Its ink hull is in the mesh, wound inside-out, so
 * one back-face-culled draw shows both (glowing with the unlit material, or dull with the toon one).
 * `broken`: what a hit leaves, knocked askew with wool missing, a cracked shell and crosses for eyes.
 */
function sheepGeo(broken: boolean): Geo {
  const wool = broken ? 0x9a95ad : WOOL,
    face = broken ? 0x6a5f86 : FACE;
  const out: Geo[] = [];
  const blob = (
    c: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    roll = 0,
  ): void => {
    const m = trs(x, y, z, 0, 0, roll, rx, ry, rz);
    out.push(make(ball, c, m), insideOut(inflateSmooth(make(ball, INK_LIT, m), 0.014)));
  };
  const ink = (x: number, y: number, z: number, w: number, h: number, roll: number): void => {
    out.push(make(cube, INK_LIT, trs(x, y, z, 0, 0, roll, w, h, 0.02)));
  };
  blob(wool, 0, 0.02, 0.05, 0.2, 0.15, 0.09);
  for (let k = 0; k < 7; k++) {
    if (broken && (k === 1 || k === 2 || k === 5)) continue;
    const a = (k / 7) * Math.PI * 2 + 0.3;
    blob(wool, Math.cos(a) * 0.17, 0.02 + Math.sin(a) * 0.125, 0.05, 0.085, 0.085, 0.075);
  }
  if (!broken) blob(wool, 0, 0.13, 0.1, 0.06, 0.055, 0.05);
  blob(face, 0, -0.035, 0.125, 0.105, 0.088, 0.07);
  blob(face, -0.13, -0.02, 0.12, 0.055, 0.028, 0.03, 0.45);
  if (!broken) blob(face, 0.13, -0.02, 0.12, 0.055, 0.028, 0.03, -0.45);
  for (const s of [-1, 1]) {
    if (broken) {
      ink(s * 0.045, -0.03, 0.19, 0.045, 0.01, 0.78);
      ink(s * 0.045, -0.03, 0.19, 0.045, 0.01, -0.78);
      continue;
    }
    // Closed eyes: a little smile-shaped arc each.
    ink(s * 0.045, -0.034, 0.19, 0.026, 0.009, 0);
    ink(s * 0.045 + 0.019, -0.028, 0.186, 0.02, 0.009, 0.6);
    ink(s * 0.045 - 0.019, -0.028, 0.186, 0.02, 0.009, -0.6);
  }
  if (broken) {
    // A crack down the shell where the wool is gone.
    const zig: [number, number][] = [
      [0.03, 0.17],
      [0.09, 0.11],
      [0.05, 0.08],
      [0.12, 0.03],
    ];
    for (let i = 0; i + 1 < zig.length; i++) {
      const [ax, ay] = zig[i],
        [bx, by] = zig[i + 1];
      out.push(
        make(
          cube,
          INK_LIT,
          trs(
            (ax + bx) / 2,
            (ay + by) / 2,
            0.1,
            0,
            0,
            Math.atan2(by - ay, bx - ax),
            Math.hypot(bx - ax, by - ay) + 0.01,
            0.014,
            0.08,
          ),
        ),
      );
    }
    return make(merge(out), undefined, trs(0.01, -0.035, 0, 0, 0, -0.28));
  }
  return merge(out);
}

// The car's own frame, as world.ts draws it: the floor under its middle, its nose toward -z.
// The cabin's glass is a box 1.45 wide from z = -0.8 to 1.1 and y = 0.95 to 1.55, whatever the car's length.
const LED_AT: [number, number, number][] = [
  [-0.36, 1.07, -0.9],
  [0.36, 1.07, 1.2],
];

export const classicTraps: TrapArt = {
  sheep: sheepGeo,
  sheepHalo: [0, 0, 0.3, 0.75, 0xffd98a, 0.8],
  car(p) {
    const l = Math.min(Math.max(p.w, p.d) * T - 0.3, 3.8);
    return {
      key: String(l),
      yaw: p.rot ?? (p.w > p.d ? Math.PI / 2 : 0),
      sx: 1,
      sz: 1,
      decorate(still, frame) {
        const at = (m: pc.Mat4) => frame.clone().mul(m);
        // The tell that stays: paler glass all round, a pink Snoozle sun strip, and a sheep sticker front and back.
        still.add(cube, PALE_GLASS, at(trs(0, 1.25, -0.81, 0, 0, 0, 1.3, 0.56, 0.03)), 'none');
        still.add(cube, PALE_GLASS, at(trs(0, 1.25, 1.11, 0, 0, 0, 1.3, 0.56, 0.03)), 'none');
        for (const sx of [-1, 1])
          for (const z of [-0.325, 0.625])
            still.add(
              cube,
              PALE_GLASS,
              at(trs(sx * 0.728, 1.25, z, 0, 0, 0, 0.03, 0.56, 0.85)),
              'none',
            );
        still.add(cube, PINK, at(trs(0, 1.47, -0.83, 0, 0, 0, 1.3, 0.1, 0.03)), 'none');
        for (const [z0, s, x] of [
          [-0.825, -1, 0.36],
          [1.125, 1, -0.36],
        ]) {
          // Flat discs laid on the glass, each 8 mm proud of the one under it (`s`: the way the glass faces).
          const dot = (c: number, dx: number, dy: number, r: number, layer: number) =>
            still.add(
              disc,
              c,
              at(
                trs(
                  x + dx,
                  1.19 + dy,
                  z0 + s * (layer * 0.008 - 0.001),
                  Math.PI / 2,
                  0,
                  0,
                  r,
                  0.01,
                  r,
                ),
              ),
              'none',
            );
          dot(DARK, 0, 0, 0.185, 1);
          dot(PINK, 0, 0, 0.165, 2);
          dot(WOOL, 0, 0.01, 0.085, 3);
          for (const [dx, dy] of [
            [-0.07, 0.05],
            [0.07, 0.05],
            [-0.09, -0.02],
            [0.09, -0.02],
            [0, 0.085],
          ])
            dot(WOOL, dx, dy, 0.055, 3);
          dot(0x6a5796, 0, -0.035, 0.06, 4);
        }
        // The alarm light's housing, at the foot of the windscreen and on the shelf behind the rear glass.
        for (const [x, , z] of LED_AT)
          still.add(cube, DARK, at(trs(x, 0.995, z, 0, 0, 0, 0.2, 0.05, 0.18)), 'box', 0.012);
      },
      lamps() {
        const g: Geo[] = [],
          spots: Spot[] = [];
        for (const sx of [-1, 1]) {
          g.push(make(cube, HEAD, trs(sx * 0.55, 0.7, -l / 2 - 0.02, 0, 0, 0, 0.34, 0.22, 0.07)));
          g.push(make(cube, TAIL, trs(sx * 0.6, 0.72, l / 2 + 0.02, 0, 0, 0, 0.3, 0.18, 0.06)));
          for (const sz of [-1, 1])
            g.push(
              make(cube, AMBER, trs(sx * 0.82, 0.7, sz * (l / 2 - 0.02), 0, 0, 0, 0.1, 0.16, 0.1)),
            );
          spots.push(
            [sx * 0.55, 0.7, -l / 2 - 0.08, 0.75, HEAD, 0.9],
            [sx * 0.6, 0.72, l / 2 + 0.07, 0.5, TAIL, 0.8],
          );
        }

        return {
          led: merge(
            LED_AT.map(([x, y, z]) => make(cube, LED, trs(x, y, z, 0, 0, 0, 0.14, 0.1, 0.14))),
          ),
          blink: LED_AT.map(([x, y, z]): Spot => [x, y + 0.01, z, 0.5, LED, 1.5]),
          flash: merge(g),
          beams: spots,
        };
      },
    };
  },
  plate(still, world) {
    still.add(cube, PINK, world.mul(trs(0, 0, -0.025, 0, 0, 0, 0.62, 0.5, 0.03)), 'box', 0.015);
  },
  alarm(still, world) {
    const at = (m: pc.Mat4) => world.clone().mul(m);
    // The housing: backplate, the box, a red band with the maker's plate, sounder slots, the lamp's socket, a conduit up the wall.
    still.add(cube, 0xcfc8d8, at(trs(0, 0, 0.012, 0, 0, 0, 0.56, 0.44, 0.024)), 'box', 0.015);
    still.add(cube, 0xfff5f5, at(trs(0, 0, 0.08, 0, 0, 0, 0.46, 0.32, 0.12)), 'box', 0.02);
    still.add(cube, LED, at(trs(0, 0.1, 0.082, 0, 0, 0, 0.47, 0.07, 0.122)), 'none');
    still.add(cube, 0xfff5f5, at(trs(0.11, 0.1, 0.145, 0, 0, 0, 0.16, 0.035, 0.004)), 'none');
    for (let i = 0; i < 4; i++)
      still.add(
        cube,
        DARK,
        at(trs(-0.12 + i * 0.08, -0.04, 0.142, 0, 0, 0, 0.035, 0.13, 0.004)),
        'none',
      );
    still.add(cube, DARK, at(trs(0, -0.185, 0.09, 0, 0, 0, 0.13, 0.05, 0.13)), 'box', 0.012);
    still.add(cube, 0x8a86a0, at(trs(-0.17, 0.5, 0.03, 0, 0, 0, 0.04, 0.56, 0.04)), 'box', 0.012);
  },
  lamp(broken) {
    return broken
      ? merge([
          make(cube, 0x8a86a0, trs(0, -0.255, 0.09, 0, 0, 0.5, 0.085, 0.06, 0.085)),
          make(cube, 0xcfc8d8, trs(0.16, -0.12, 0.17, 0.5, 0, -0.9, 0.44, 0.3, 0.02)),
          make(cube, DARK, trs(-0.06, 0.0, 0.142, 0, 0, 0.7, 0.2, 0.012, 0.004)),
          make(cube, DARK, trs(0.02, -0.03, 0.142, 0, 0, -0.5, 0.16, 0.012, 0.004)),
        ])
      : merge([
          make(cylinder(10), 0xffffff, trs(0, -0.215, 0.09, 0, 0, 0, 0.06, 0.03, 0.06)),
          make(cube, 0xffffff, trs(0, -0.255, 0.09, 0, 0, 0, 0.085, 0.06, 0.085)),
        ]);
  },
};
