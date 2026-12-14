// Snoozle fleet livery and warning hardware. Model space is the same as
// motor.ts, including the hatchback's steep rear window and skewed bays.
import type { Prop } from '../../../shared/level';
import { make, trs } from '../geo';
import type { CarSignal, Spot, TrapArt } from '../trapgfx';
import { Forge, M, type Paint, type V, add, sub, unit, mul, cross, length, tau } from './forge';
import { carBody, lampPoint, projector, formPanels } from './motor';
import { carStyle, vehiclePose } from './vehicles';

const ink: Paint = [0x312836, M.trim],
  face: Paint = [0x8979a4, M.plastic];
const pink: Paint = [0xff7e9e, M.reflector],
  cream: Paint = [0xffedd1, M.reflector];
const led = 0xff253c,
  head = 0xfffbe0,
  tail = 0xff6a78,
  amber = 0xffb52e;
const signs = [-1, 1] as const;

function securityCar(p: Prop): CarSignal {
  const style = carStyle(p);
  const { win, side, span } = carBody(style);
  const indicator = (dir: number) => win(dir, dir * 0.47, 0.245);
  return {
    ...vehiclePose(p),
    key: style,
    decorate(batch, at) {
      const f = new Forge();
      // A reflective sun strip and a printed inspection seal on each screen.
      // Retain the glass reflection, headrests, rubber surrounds and wipers.
      for (const dir of signs) {
        const surface = (x: number, v: number, off: number): V =>
          add(win(dir, x, v), [0, off * 0.68, off * dir]);
        const band = (c: Paint, lo: number, hi: number) =>
          f.surface(c, 16, 1, (u, v) => surface(u * 1.89 - 0.945, lo + v * (hi - lo), 0.008), {
            reverse: dir < 0,
          });
        band(pink, 0.819, 0.929);
        band(cream, 0.795, 0.817);
        const cx = -dir * 0.456,
          cy = 0.491;
        const width = win(dir, 1, cy)[0];
        const height = length(sub(win(dir, cx, 1), win(dir, cx, 0)));
        const point = (x: number, y: number, offset: number) =>
          surface(cx + x / width, cy + y / height, offset);
        const normal = mul(
          unit(
            cross(
              sub(point(0.01, 0, 0), point(-0.01, 0, 0)),
              sub(point(0, 0.01, 0), point(0, -0.01, 0)),
            ),
          ),
          dir,
        );
        // Tessellate the roundels in screen coordinates. Each layer of vinyl
        // follows both axes of the window, even on the outside of a curve.
        const dot = (c: Paint, x: number, y: number, rx: number, ry: number, z: number, n = 16) => {
          const center = f.vertex(point(x, y, z), normal, c);
          for (let i = 0; i < n; i++) {
            const a = (i * tau) / n;
            f.vertex(point(x + rx * Math.cos(a), y + ry * Math.sin(a), z), normal, c);
          }
          for (let i = 0; i < n; i++)
            f.tri(center, center + 1 + i, center + 1 + ((i + 1) % n), dir < 0);
        };
        dot(ink, 0, 0, 0.161, 0.161, 0.009, 32);
        dot(pink, 0, 0, 0.149, 0.149, 0.013, 32);
        dot(cream, 0, 0.017, 0.101, 0.076, 0.017);
        for (let i = 0; i < 7; i++) {
          const t = (i * tau) / 7;
          dot(cream, 0.077 * Math.cos(t), 0.021 + 0.063 * Math.sin(t), 0.043, 0.04, 0.018, 10);
        }
        for (const s of signs) dot(face, s * 0.068, -0.023, 0.031, 0.013, 0.022, 10);
        dot(ink, 0, -0.027, 0.065, 0.055, 0.023);
        dot(face, 0, -0.027, 0.061, 0.051, 0.025);
        for (const s of signs) dot(ink, s * 0.025, -0.03, 0.014, 0.004, 0.027, 8);
        // Gasket, metal rim, lens and dark, disconnected appearance.
        const pos = indicator(dir);
        f.block(ink, add(pos, [0, 0, 0.007 * dir]), [0.168, 0.074, 0.111], 0.016);
        f.block(
          [0xb1aaa0, M.alloy],
          add(pos, [0, 0.015, 0.052 * dir]),
          [0.124, 0.05, 0.031],
          0.009,
        );
        f.oval([0x972239, M.brake], add(pos, [0, 0.015, 0.07 * dir]), [0.055, 0.021, 0.019], 12, 6);
      }
      // Side safety band follows the upper edge, between the two pillars.
      for (const s of signs) {
        for (const [a, b] of [
          [0, 0.47],
          [0.54, 1],
        ]) {
          f.surface(
            pink,
            8,
            1,
            (u, v) => {
              const h = 0.815 + v * 0.104;
              const l = span(-1, h) + 0.21,
                r = span(1, h) - 0.09;
              return side(s, l + (r - l) * (a + (b - a) * u), h, 0.011);
            },
            { reverse: s > 0 },
          );
        }
      }
      formPanels(style, f.g);
      batch.raw(make(f.g, undefined, at));
    },
    lamps() {
      const light = new Forge(),
        flash = new Forge(),
        blink: Spot[] = [],
        beams: Spot[] = [];
      for (const dir of signs) {
        const lamp = add(indicator(dir), [0, 0.017, 0.077 * dir]);
        light.oval(led, lamp, [0.061, 0.029, 0.021], 14, 6);
        light.oval(0xffcbc2, add(lamp, [0, 0, 0.018 * dir]), [0.042, 0.01, 0.008], 12, 4);
        formPanels(style, { pos: lamp });
        blink.push([...lamp, 0.5, led, 1.5]);
        for (const s of signs) {
          const front = dir > 0;
          const strip = (
            colour: number,
            x: number,
            x2: number,
            y: number,
            y2: number,
            d: number,
          ) => {
            flash.surface(
              colour,
              6,
              2,
              (u, v) => lampPoint(s, dir, x + (x2 - x) * u, v, y, y2, d),
              { reverse: s !== dir },
            );
          };
          if (front) {
            for (const j of [0, 1])
              flash.oval(j ? head : 0xffeed3, projector(s, j, 0.058), [0.056, 0.056, 0.011], 16, 6);
            strip(head, 0.391, 0.741, 0.716, 0.727, 0.051);
            strip(amber, 0.698, 0.755, 0.53, 0.699, 0.056);
          } else {
            strip(tail, 0.4, 0.741, 0.571, 0.633, 0.046);
            strip(tail, 0.542, 0.623, 0.654, 0.724, 0.051);
            strip(amber, 0.632, 0.713, 0.654, 0.724, 0.051);
          }
          const center = lampPoint(s, dir, 0.54, 0.5, 0.562, 0.736, 0.078);
          formPanels(style, { pos: center });
          beams.push([...center, front ? 0.75 : 0.5, front ? head : tail, front ? 0.9 : 0.8]);
        }
      }
      formPanels(style, light.g);
      formPanels(style, flash.g);
      return { led: light.g, blink, flash: flash.g, beams };
    },
  };
}

// A ceramic plug-in sheep with a seam around the translucent shade. The
// broken version hangs from one clip. Both occupy the same point on the
// wall as the Classic sheep, above the same pool of light.
function sheep(broken: boolean) {
  const f = new Forge();
  const shade: Paint = [broken ? 0x847e91 : 0xeed9aa, M.ceramic];
  const dye: Paint = broken ? [0x6a5e77, M.rubber] : [0x9c83b7, M.plastic];
  f.oval(ink, [0, 0, 0.048], [0.212, 0.159, 0.061], 20, 10);
  f.oval(shade, [0, 0.012, 0.077], [0.201, 0.15, 0.078], 22, 10);
  for (let i = 0; i < 10; i++) {
    if (broken && (i === 2 || i === 3)) continue;
    const a = (i * tau) / 10;
    f.oval(
      shade,
      [0.168 * Math.cos(a), 0.011 + 0.127 * Math.sin(a), 0.085],
      [0.077, 0.071, 0.068],
      12,
      7,
    );
  }
  for (const s of signs) {
    f.oval(dye, [s * 0.119, -0.046, 0.139], [0.053, 0.039, 0.031]);
    f.oval([0xd8869d, M.plastic], [s * 0.127, -0.052, 0.166], [0.026, 0.015, 0.008]);
  }
  f.oval(dye, [0, -0.049, 0.152], [0.109, 0.093, 0.056], 20, 12);
  for (const s of signs) {
    f.oval([0xe69096, M.plastic], [s * 0.069, -0.079, 0.191], [0.016, 0.009, 0.005], 10, 6);
    const x = s * 0.043;
    if (broken) {
      for (const j of signs)
        f.tube(
          ink,
          [
            [x - 0.016, -0.061 + j * 0.016, 0.205],
            [x + 0.016, -0.061 - j * 0.016, 0.205],
          ],
          0.004,
          6,
        );
    } else {
      f.tube(
        ink,
        [
          [x - 0.019, -0.056, 0.208],
          [x, -0.064, 0.208],
          [x + 0.019, -0.056, 0.208],
        ],
        0.0038,
        6,
      );
    }
  }
  f.oval(ink, [0, -0.087, 0.204], [0.009, 0.005, 0.003], 10, 5);
  for (let i = -1; i <= 1; i++)
    f.oval(shade, [i * 0.061, 0.029, 0.15], [0.051, 0.042, 0.047], 12, 7);
  if (!broken) return f.g;
  f.tube(
    ink,
    [
      [-0.02, 0.14, 0.137],
      [0.017, 0.083, 0.154],
      [-0.004, 0.068, 0.181],
      [0.013, 0.036, 0.199],
    ],
    0.006,
    6,
  );
  return make(f.g, undefined, trs(0.01, -0.035, 0, 0, 0, -0.28));
}

const casework: Paint = [0xd3ccbf, M.plastic];
export const realismTraps: TrapArt = {
  car: securityCar,
  sheep,
  // Put the halo behind the diffuser so the printed face stays readable
  // through the brightest point of the ringing cycle.
  sheepHalo: [0, 0, 0.062, 0.75, 0xffd98a, 0.8],
  plate(batch, at) {
    const f = new Forge();
    f.block([0xc26b7c, M.plastic], [0, 0, -0.019], [0.62, 0.5, 0.037], 0.018);
    f.block([0xf2a8a3, M.ceramic], [0, 0, 0.003], [0.58, 0.46, 0.025], 0.011);
    for (const s of signs)
      f.oval([0x82807a, M.steel], [0, s * 0.204, 0.017], [0.012, 0.012, 0.007], 10, 4);
    batch.raw(make(f.g, undefined, at));
  },
  alarm(batch, at) {
    const f = new Forge();
    // Pressed mounting plate, die-cast conduit and vented sounder.
    f.block([0x89888b, M.steel], [0, 0, 0.012], [0.556, 0.436, 0.024], 0.011);
    f.block(ink, [0, 0, 0.048], [0.461, 0.32, 0.057], 0.018);
    f.block(casework, [0, 0.004, 0.093], [0.464, 0.318, 0.103], 0.032);
    f.block([0xb72339, M.enamel], [0, 0.092, 0.143], [0.419, 0.067, 0.009], 0.004);
    f.block([0xe7dcbd, M.paper], [0.11, 0.092, 0.15], [0.158, 0.034, 0.006], 0.002);
    for (let i = 0; i < 3; i++)
      f.block(ink, [0.11, 0.1 - i * 0.008, 0.154], [i === 2 ? 0.072 : 0.123, 0.004, 0.002]);
    for (let i = -3; i <= 3; i++)
      f.block(ink, [i * 0.043, -0.037, 0.144], [0.018, 0.109, 0.012], 0.005);
    for (const s of signs)
      for (const t of signs)
        f.oval([0x807f7a, M.alloy], [s * 0.19, t * 0.121, 0.142], [0.009, 0.009, 0.006], 10, 4);
    f.tube(
      [0x797775, M.steel],
      [
        [-0.17, 0.17, 0.042],
        [-0.17, 0.774, 0.042],
      ],
      0.021,
      10,
    );
    for (const y of [0.22, 0.57])
      f.block(casework, [-0.17, y, 0.043], [0.069, 0.028, 0.055], 0.008);
    f.tube(
      ink,
      [
        [0, -0.137, 0.09],
        [0, -0.212, 0.09],
      ],
      0.059,
      16,
    );
    batch.raw(make(f.g, undefined, at));
  },
  lamp(broken) {
    const f = new Forge();
    if (broken) {
      f.tube(
        [0x544544, M.rubber],
        [
          [0, -0.2, 0.09],
          [0.038, -0.281, 0.076],
          [0.066, -0.263, 0.099],
        ],
        0.007,
        7,
      );
      f.block([0x812e36, M.brake], [0.07, -0.26, 0.109], [0.046, 0.031, 0.042], 0.009);
      f.tube(
        ink,
        [
          [-0.078, 0.011, 0.154],
          [-0.036, 0.04, 0.16],
          [-0.024, -0.029, 0.153],
          [0.076, -0.096, 0.154],
        ],
        0.005,
        6,
      );
    } else {
      f.tube(
        0xffffff,
        [
          [0, -0.205, 0.09],
          [0, -0.242, 0.09],
        ],
        0.057,
        16,
      );
      f.oval(0xffffff, [0, -0.245, 0.09], [0.051, 0.047, 0.051], 16, 9);
    }
    return f.g;
  },
};
