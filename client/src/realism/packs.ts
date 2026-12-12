// Work bags. Pattern heights are shared by the harness and load, but
// the bag hangs on a separate joint so that it can lag the body on a run.
import {
  Forge,
  M,
  add,
  mix,
  samplePath,
  tint,
  tau,
  type V,
  type Paint,
  type Section,
} from './forge';
import { B, type Frame, type Segment } from './skeleton';
import type { Person } from './profile';
import { letter } from './lettering';
import {
  canvas,
  steel,
  weave,
  gunmetal,
  zipper,
  tailor,
  fabric,
  patch,
  pouch,
  seam,
  fold,
  type Ellipse,
} from './garments';
import { fitted } from './workwear';

const { sin, cos, PI, abs, max, min } = Math;
const medic = 0x934638;
const data = [
  // Width and depth scales, base, crown, dye and tape.
  [1.21, 1.17, 0.093, 0.392, 0x823c37, 0x45382e],
  [0.829, 0.784, 0.148, 0.369, 0x254444, 0x323434],
  [1.067, 0.89, 0.128, 0.379, 0x555353, 0x52474a],
  [0.96, 1.068, 0.068, 0.398, 0x665b44, 0x473931],
  [0.938, 0.964, 0.057, 0.416, 0x6a5439, 0x40372c],
  [1.09, 1.11, 0.07, 0.4, 0x383e46, 0x373937],
  [1.142, 0.778, 0.107, 0.34, 0x594d3f, 0x48382b],
  [1.04, 1.02, 0.075, 0.402, 0x3d443e, 0x35372e],
];
export function harness(f: Forge, p: Person, b: Frame, at: Ellipse, near: boolean) {
  const [width, , base, top, , straps] = data[p.seed];
  const wide = p.seed === 0 || p.seed === 5 || p.seed === 7;
  const steps = near ? 4 : 1;
  for (const s of [-1, 1]) {
    // Map two continuous paths under the arm, over the chest and back to
    // the crown. They span the high points of the cloth instead of tracing
    // each small wrinkle. Positive v follows the length of the webbing.
    function edge(u: number) {
      const x = ((0.077 + (wide ? 0.049 : 0.04) * u) * b.shoulder) / 0.164;
      const extra = p.seed === 3 ? 0.009 : p.seed === 1 ? 0.005 : 0;
      const chest = (a: number, y: number, d: number) => at(a * s, y, d + extra);
      const side = 0.156 * b.bulk;
      const lower = base + 0.053;
      return samplePath(
        [
          [s * 0.095 * width, lower + 0.024 * u, 0.157],
          [s * 0.128 * width, lower + 0.025 * u, 0.114],
          [s * (side + 0.008), 0.152 + 0.028 * u, 0.062],
          [s * (side + 0.013), 0.159 + 0.033 * u, -0.019],
          chest(1.063 + 0.319 * u, 0.171 + 0.028 * u, 0.014),
          chest(0.781 + 0.297 * u, 0.219 + 0.008 * u, 0.015),
          chest(0.668 + 0.269 * u, 0.285, 0.021),
          chest(0.606 + 0.244 * u, 0.336, 0.03),
          [s * (x + 0.009), 0.384, -0.133 + 0.016 * u - extra * 0.41],
          [s * x, 0.428 - 0.005 * u, -0.102 + 0.011 * u],
          [s * x, 0.464 - 0.009 * u, -0.045],
          [s * (x - 0.003), 0.47 - 0.012 * u, 0.014],
          [s * (x - 0.008), 0.449 - 0.012 * u, 0.071],
          [s * (0.055 + 0.043 * u), top - 0.02, 0.134],
          [s * (0.055 + 0.042 * u), top - 0.054, 0.143],
        ],
        steps,
      );
    }
    const a = edge(0),
      b1 = edge(1);
    function point(u: number, i: number, off = 0) {
      const q = mix(a[i], b1[i], u);
      const v = i / (steps * 14);
      const angle =
        v < 0.391 ? PI * 0.5 * (1 - v / 0.391) : -PI * max(0, min(1, (v - 0.588) / 0.366));
      const d = 0.0041 * sin(u * PI) + off;
      q[0] += s * d * max(0, sin(angle));
      q[1] -= d * min(0, sin(angle));
      q[2] -= d * cos(angle);
      return q;
    }
    f.surface(
      (u, v) => canvas(tint(straps, 0.78 + 0.126 * sin(u * 15.131) + 0.23 * sin(v * PI))),
      near ? 8 : 3,
      a.length - 1,
      (u, v, i, j) => point(u, j),
      { reverse: s > 0 },
    );
    if (!near) continue;
    // Return the foam at the high point of the shoulder. The inner
    // surface is visible from the other side of a running teammate.
    f.surface(canvas(tint(straps, 0.63)), 4, a.length - 1, (u, v, i, j) => point(u, j, -0.004), {
      reverse: s < 0,
    });
    for (const i of [0, 1])
      f.surface(
        canvas(tint(straps, 0.778)),
        1,
        a.length - 1,
        (u, v, a, j) => point(i, j, -0.004 + 0.004 * u),
        { reverse: s > 0 === (i === 0) },
      );
    for (const u of [0.032, 0.97]) {
      const rim = a.map((_, j) => point(u, j, 0.0006));
      f.tube(canvas(tint(straps, 1.39)), rim, 0.00193, 5, false);
    }
    const pos = point(0.5, 5 * steps + 1, 0.003);
    f.block([0x272626, M.plastic], pos, [0.035, 0.046, 0.017], 0.005);
    f.block(canvas(tint(straps, 1.51)), add(pos, [0, 0, -0.008]), [0.022, 0.04, 0.006], 0.002);
    for (const y of [-0.011, 0.011])
      f.block(gunmetal, add(pos, [0, y, -0.011]), [0.031, 0.005, 0.006], 0.0015);
  }
}

function badge(f: Forge, name: string, at: Ellipse, y: number, d: number) {
  const back = at(PI, y, d);
  f.block(canvas(0x302e26), back, [0.096, 0.03, 0.008], 0.003);
  letter(f, canvas(0xc8b68b), name, add(back, [0, 0, 0.0047]), [1, 0, 0], [0, 1, 0], 0.0128, 0.17);
}

export function backpack(p: Person, near: boolean): Segment {
  const f = new Forge();
  const [width, depth, base, top, c, trim] = data[p.seed];
  const height = top - base;
  const key = fitted(p)!.key;
  const courier = key === 'courier';
  const hike = key === 'field' || key === 'watch';
  const clinic = key === 'scrubs' || key === 'rescue';
  const sling = key === 'fleece';
  const tools = key === 'apron';
  const roll = key === 'slicker';
  const zip = canvas(tint(trim, 0.674));
  const band = canvas(tint(trim, 1.437));
  const round = courier ? 0.432 : clinic || tools ? 0.549 : sling ? 0.882 : 0.707;
  const fullness = (y: number) => max(0, (y - 0.56) / 0.45);
  const measures: Section[] = [
    [0, 0.083, 0.044],
    [0.039, 0.108, 0.067],
    [0.104, 0.123, 0.071],
    [0.261, 0.127, 0.076],
    [0.598, 0.121, 0.076],
    [0.796, 0.119, 0.07],
    [0.873, 0.113, 0.067],
    [0.94, 0.103, 0.059],
    [0.986, 0.084, 0.047],
    [1, 0.061, 0.036],
  ];
  const pattern = measures.map(([t, x, z]): Section => {
    const n = fullness(t);
    const draft = courier || roll || tools ? 0.012 * n : sling ? -0.018 * n : 0;
    return [
      base + t * height,
      (x + draft) * width,
      (z + draft * 0.48) * depth,
      0,
      0.089 + 0.064 * depth - 0.015 * t + 0.007 * sin(PI * t),
      round + 0.072 * n,
    ];
  });
  const shell = tailor(
    f,
    pattern,
    near,
    37,
    (a, y, w) =>
      fabric(p, c, a, y, w, 0.19 * Math.max(0, 1 - (y - base) / 0.055), roll ? M.hide : M.canvas),
    (a, y) => (courier ? 0.00135 : 0.00284) * fold(a, y, 69, p.seed),
    82,
  );
  const at: Ellipse = (a, v, d = 0) => shell(a, base + v * height, d);
  const strip = (a: number, b: number, v: number, h: number, d: number, paint: Paint = band) => {
    patch(
      f,
      paint,
      at,
      a,
      b,
      v,
      v + h,
      d,
      near ? max(3, Math.ceil(8 * abs(b - a))) : max(2, Math.ceil(3 * abs(b - a))),
      near ? 4 : 2,
    );
  };
  strip(-PI, PI, 0.043, 0.071, 0.0039, canvas(tint(c, 0.616)));
  if (near) {
    const handle: V[] = [
      [-0.047, top - 0.034, 0.146],
      [-0.039, top + 0.017, 0.146],
      [0, top + 0.024, 0.157],
      [0.045, top + 0.012, 0.149],
      [0.049, top - 0.034, 0.139],
    ];
    f.tube(canvas(trim), samplePath(handle, 4), 0.0071, 7);
    for (const y of [0.097, 0.143, 0.881])
      seam(f, canvas(tint(c, 1.49)), (u) => at(tau * u, y, 0.003), 46, 0.00128);
  }

  if (courier) {
    // Insulated, square cut. Reflective piping and the delivery docket
    // are on the outer flap of the crimson bag.
    strip(-PI, PI, 0.246, 0.083, 0.0054, canvas(0xbdae8a));
    strip(-PI, PI, 0.371, 0.048, 0.0052, canvas(0x7a6253));
    strip(-PI, PI, 0.677, 0.193, 0.0074, canvas(tint(c, 0.79)));
    if (near) {
      seam(f, zip, (u) => at(tau * u, 0.681, 0.009), 45, 0.00371);
      for (const s of [-1, 1]) {
        strip(PI + s * 0.468 - 0.104, PI + s * 0.468 + 0.104, 0.13, 0.553, 0.009, canvas(trim));
        f.block(gunmetal, at(PI + s * 0.477, 0.637, 0.014), [0.026, 0.032, 0.013], 0.003);
        f.block(canvas(c), at(PI + s * 0.477, 0.632, 0.021), [0.016, 0.02, 0.006], 0.0021);
      }
      badge(f, 'MELLOW', at, 0.535, 0.01);
      const area = (y: number, h: number, col: number, d: number) =>
        strip(1.11, 1.955, y, h, d, canvas(col));
      area(0.433, 0.219, 0x514239, 0.006);
      area(0.454, 0.181, 0xbda684, 0.008);
      for (let k = 0; k < 5; k++)
        strip(
          1.18,
          1.565 + 0.21 * sin(k * 2.321),
          0.58 - 0.022 * k,
          0.008,
          0.009,
          canvas(0x5f5145),
        );
    }
  } else if (clinic) {
    const panel = (a: number, y: number, d = 0) => at(a, y, d + 0.018);
    pouch(
      f,
      p.seed === 2 ? 0x63403b : tint(c, 1.06),
      at,
      PI - 1.144,
      PI + 1.144,
      0.139,
      0.7,
      0.021,
      near,
    );
    strip(-PI, PI, 0.742, 0.061, 0.0047, canvas(p.seed === 2 ? 0x9a5142 : 0x999275));
    if (near) {
      const mid = panel(PI, 0.417, 0.016);
      f.block(weave(0xb8aa8b), mid, [0.071, 0.071, 0.009], 0.0036);
      f.block(weave(medic), add(mid, [0, 0, 0.006]), [0.016, 0.054, 0.004], 0.0013);
      f.block(weave(medic), add(mid, [0, 0, 0.0064]), [0.054, 0.016, 0.0043], 0.0013);
      for (const s of [-1, 1]) {
        pouch(f, tint(c, 0.859), at, 1.014 * s, 1.867 * s, 0.186, 0.687, 0.017, near);
        strip(1.028 * s, 1.865 * s, 0.435, 0.066, 0.024, canvas(0xb3ac96));
      }
      badge(f, p.seed === 2 ? 'CLINIC' : 'RESCUE', at, 0.831, 0.008);
    }
  } else if (tools) {
    strip(-PI, PI, 0.649, 0.207, 0.006, canvas(tint(c, 1.198)));
    strip(-PI, PI, 0.673, 0.044, 0.009, zip);
    for (let i = 0; i < 4; i++) {
      const a = PI - 1.252 + 0.626 * i;
      pouch(f, tint(c, 1.098 - 0.128 * (i % 2)), at, a, a + 0.609, 0.139, 0.637, 0.022, near);
    }
    if (near) badge(f, 'MT-7', at, 0.794, 0.012);
  } else {
    const pocket = roll ? 0.532 : sling ? 0.485 : 0.626;
    if (!roll)
      pouch(
        f,
        tint(c, 0.919),
        at,
        PI - 1.069,
        PI + 1.069,
        0.127,
        pocket,
        sling ? 0.019 : 0.027,
        near,
      );
    if (near) {
      for (const s of [-1, 1]) {
        if (!sling) pouch(f, tint(c, 0.881), at, 0.929 * s, 2.009 * s, 0.139, 0.542, 0.017, true);
        const zipLine = (u: number, d = 0) =>
          at(s * (2.061 + 0.046 * sin(PI * u)), 0.491 + u * 0.344, d + 0.004);
        seam(f, zip, (v) => zipLine(v), 17, 0.0044);
        seam(f, zipper, (v) => zipLine(v, 0.0024), 17, 0.00169);
        f.block(steel(0x696256), zipLine(0.267, 0.0071), [0.011, 0.021, 0.007], 0.0023);
        if (!sling) {
          for (const i of [0, 1]) {
            const depth = i ? 0.004 : 0.022;
            const rim: Ellipse = (a, v, d = 0) =>
              at(
                a,
                v,
                d + depth * (0.07 + 0.93 * max(0, sin(((abs(a) - 0.906) / 1.162) * PI)) ** 0.428),
              );
            const y = i ? 0.648 : 0.283;
            patch(f, zip, rim, s * 0.836, s * 2.142, y, y + 0.069, 0.004, 18, 5);
            f.block(gunmetal, rim(s * 1.74, y + 0.036, 0.006), [0.009, 0.028, 0.034], 0.002);
          }
        }
      }
      if (roll) {
        strip(-PI, PI, 0.395, 0.047, 0.0056, canvas(0xc49753));
        strip(-PI, PI, 0.5, 0.023, 0.0057, canvas(0x9d743e));
      }
      badge(
        f,
        sling ? 'NORTH' : roll ? 'BAY' : p.seed === 3 ? 'WATCH' : 'FIELD',
        at,
        0.746,
        0.0086,
      );
    }
  }
  if (roll || hike) {
    const bottom = p.seed === 7;
    const r = roll ? 0.028 : 0.036;
    const y = bottom ? base + 0.039 : top + 0.005;
    const z = bottom ? 0.263 : roll ? 0.16 : 0.173;
    const dy = roll ? 0xbd8734 : hike && bottom ? 0x756e5a : 0x474539;
    const width = roll ? 0.131 : 0.154;
    const wrap = (u: number, v: number, d = 0): V => {
      const a = u * tau,
        sag = sin(v * PI);
      const rip = 0.0011 * sin(v * 74 + 2 * cos(a * 3)) + 0.0016 * sin(3 * a + v * 9);
      const radius =
        r * (0.826 + 0.186 * sag) - 0.0042 * max(0, cos((v - 0.203) * 10.559)) ** 6 + rip + d;
      return [width * (v * 2 - 1), y + cos(a) * radius - 0.007 * sag, z + sin(a) * radius];
    };
    f.surface(
      (u, v) => weave(tint(dy, 0.93 + 0.081 * sin(v * 49 + cos(u * tau)))),
      near ? 22 : 9,
      near ? 42 : 14,
      (u, v) => wrap(u, v),
      { loop: true },
    );
    for (const s of [0, 1]) {
      const at = s ? 0.796 : 0.204;
      // Rolled blanket with two straps anchored at the shell.
      f.surface(
        canvas(trim),
        near ? 24 : 10,
        near ? 6 : 2,
        (u, v) => wrap(u, at + 0.064 * (v - 0.5), 0.003),
        { loop: true },
      );
      f.oval(
        canvas(tint(dy, 0.783)),
        [width * (s * 2 - 1), y, z],
        [0.0046, r * 0.849, r * 0.846],
        near ? 17 : 8,
        near ? 9 : 4,
      );
      if (near) {
        const end: V = [width * (at * 2 - 1), y, z + (bottom ? 0 : -0.024)];
        const from = shell(PI - (1 - 2 * s) * 0.424, bottom ? base + 0.041 : top - 0.034, 0.005);
        f.tube(canvas(trim), [end, from], 0.0082, 7);
        if (!roll)
          f.tube(
            weave(tint(dy, 0.511)),
            Array.from({ length: 46 }, (_, i): V => {
              const d = r * (0.095 + (0.692 * i) / 45);
              return [
                width * (s * 2 - 1) + (s * 2 - 1) * 0.0044,
                y + d * cos(i * 0.387),
                z + d * sin(i * 0.387),
              ];
            }),
            0.00125,
            5,
          );
      }
    }
  }
  return [f.g, B.pack];
}
