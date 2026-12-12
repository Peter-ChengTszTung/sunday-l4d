import { axle, type AxleSink } from './axles';
import { Forge, M, type V, type Paint } from './forge';
import { wheel, mirror, lightbar, plate } from './motor';
import { letter } from './lettering';

const hub: Paint = [0x5b594e, M.steel],
  paint: Paint = [0xffffff, M.enamel],
  trim: Paint = [0x282d2c, M.trim],
  dark: Paint = [0x151816, M.rubber],
  aluminum: Paint = [0xa19988, M.steel],
  rubber: Paint = [0x20231f, M.rubber],
  gasket: Paint = [0x363d3c, M.rubber],
  white: Paint = [0xd2c9ac, M.dye],
  lamp: Paint = [0xa89f88, M.lamp],
  red: Paint = [0x9b3025, M.brake],
  orange: Paint = [0xcf8139, M.brake],
  bright: Paint = [0xe7cb7c, M.lamp];
const sides = [-1, 1];

export type Commercial =
  | 'delivery'
  | 'medical'
  | 'security'
  | 'dreamwell'
  | 'panel'
  | 'freight'
  | 'relief'
  | 'tractor'
  | 'chassis'
  | 'citybus';

/** Road vehicles are fitted to the authored length. Reuse individual
 * fittings at the same scale even on an articulated bus or long trailer. */
export function commercial(
  style: Commercial,
  length: number,
  near = true,
  take?: AxleSink,
  evacuating = false,
) {
  const f = new Forge(),
    end = length * 0.5 - 0.172;
  const bus = style === 'citybus',
    bare = style === 'tractor' || style === 'chassis',
    truck = bare || style === 'freight' || style === 'relief',
    van = !truck && !bus;
  const military = style === 'relief',
    ambulance = style === 'medical',
    ribbon = style === 'security' || ambulance;
  const wid = van ? 0.848 : bus ? 1.237 : 1.166;
  const top = van ? 1.588 : bus ? 2.688 : 2.634;
  const radius = van ? 0.305 : bus ? 0.411 : 0.448;
  const apron = top * (van ? 0.603 : bus ? 0.512 : 0.574);
  const reach = van ? 1.59 : bus ? 2.51 : Math.min(2.37, length * 0.427);
  const cab = end - reach;
  const windowFront = end - (van ? 0.39 : 0.091);
  const tall = top - 0.125,
    frontCorner = windowFront - (van ? 0.463 : 0.196);
  const bumperY = radius + 0.087;
  const belt = van ? 0.763 : bus ? 1.032 : 1.195;
  const stripe: Paint = ambulance
    ? [0xa83224, M.dye]
    : style === 'security'
      ? white
      : style === 'delivery'
        ? [0xa54b21, M.dye]
        : style === 'dreamwell'
          ? [0x68345b, M.dye]
          : bus
            ? [0xebd6af, M.dye]
            : [0x787060, M.dye];
  const frontWheel = end - (van ? 0.782 : bus ? 1.94 : 0.902);
  const backWheel = -end + (van ? 0.787 : bus ? 1.768 : Math.min(1.713, length * 0.191));
  const tandem = (length >= 8 && truck) || style === 'tractor';
  const articulated = bus && length > 13;
  const axles = [
    backWheel,
    frontWheel,
    ...(tandem ? [backWheel + 1.065] : articulated ? [-0.916] : []),
  ];
  // Ladder rails and tanks. A clear shadow gap remains behind the matching
  // colliding envelope on long lorries and coaches.
  if (style === 'chassis')
    f.block(trim, [0, 0.713, 0], [wid * 1.432, 0.247, 2 * end - 0.144], 0.064);
  else f.block(trim, [0, radius + 0.071, 0], [wid * 1.44, radius * 1.195, 2 * end - 0.129], 0.087);
  for (const s of sides)
    f.block(dark, [s * (wid - 0.24), radius + 0.091, 0], [0.129, 0.203, 2 * end - 0.174], 0.023);
  for (const z of axles) {
    const pair = take ? new Forge() : f;
    if (near)
      f.lathe(
        trim,
        [0, radius, z],
        0,
        [
          [-wid + 0.084, 0.121],
          [wid - 0.084, 0.121],
        ],
        12,
      );
    for (const s of sides) {
      const r = radius + 0.061;
      const ty = radius + Math.sin(0.05) * r;
      f.block(dark, [s * (wid - 0.151), ty, z - r - 0.029], [0.234, 0.36, 0.032], 0.008);
      f.surface(
        trim,
        near ? 14 : 7,
        1,
        (u, v) => [
          s * (wid - 0.246 + 0.24 * v),
          radius + Math.sin(u * Math.PI) * r,
          z - r * Math.cos(u * Math.PI),
        ],
        { reverse: s < 0 },
      );
      wheel(pair, s, wid + 0.021, z, radius, van ? 0.181 : 0.29, near, !van);
    }
    if (take) axle(pair, radius, z, radius, take);
  }
  // Swept cabin, kicked-up bonnet, tapered pillars.
  const aft = truck ? cab : -end;
  const row = (
    y: number,
    w: number,
    a: number,
    b: number,
    e = 0.13,
  ): [number, number, number, number, number, number] => [y, w, (b - a) * 0.5, 0, (a + b) * 0.5, e];
  const head = radius * 2 + 0.034;
  const lengthSeg = near ? 32 : 16;
  f.loft(
    paint,
    [
      row(head - 0.05, wid - 0.052, aft + 0.042, end - 0.047),
      row(head + 0.01, wid, aft, end),
      row(apron - 0.064, wid, aft, end),
      row(apron - 0.01, wid - 0.014, aft, windowFront + 0.024),
      row(tall, wid - 0.048, aft + 0.023, frontCorner + 0.046),
      row(top - 0.028, wid - 0.081, aft + 0.075, frontCorner - 0.006),
      row(top, wid - 0.149, aft + 0.135, frontCorner - 0.087),
    ],
    lengthSeg,
  );
  // Segmented lower body follows the wheel arches, with skirts in the gaps.
  for (const s of sides) {
    const cuts = [...axles].sort((a, b) => a - b);
    const stations = [-end, ...cuts.flatMap((z) => [z - radius - 0.07, z + radius + 0.07]), end];
    for (let j = 0; j < stations.length; j += 2) {
      const a = stations[j],
        b = stations[j + 1],
        z = (a + b) / 2;
      if (truck && z < cab) continue;
      if (b - a < 0.026) continue;
      const bottom = bus ? 0.286 : van ? 0.217 : 0.383;
      f.block(
        paint,
        [s * (wid - 0.136), (head + bottom) * 0.5, z],
        [0.259, head - bottom + 0.037, b - a],
        0.039,
      );
      f.block(gasket, [s * (wid - 0.012), bottom + 0.051, z], [0.031, 0.083, b - a], 0.011);
    }
    // Black surround and painted arch lip.
    for (const axle of axles) {
      const path: V[] = [];
      for (let j = 0; j <= 14; j++) {
        const a = (Math.PI * j) / 14;
        path.push([
          s * (wid + 0.002),
          radius + Math.sin(a) * (radius + 0.064),
          axle - (radius + 0.064) * Math.cos(a),
        ]);
      }
      f.tube(trim, path, 0.039, near ? 6 : 4, false);
    }
  }
  // Formed glass, bonded trim and paired wiper arms.
  const face = (c: Paint, offset: number, hl: number, hh: number) => {
    f.surface(c, near ? 14 : 6, 3, (u, v) => {
      const x = (u * 2 - 1) * ((wid - 0.085) * (1 - v) + (wid - 0.119) * v);
      const z = windowFront + (frontCorner - windowFront) * v;
      return [x, hl + (hh - hl) * v, z + offset + 0.051 * (1 - (2 * u - 1) ** 2)];
    });
  };
  const glass: Paint = [0x243335, evacuating ? (bus ? M.coach : M.lorry) : M.glass];
  const upper = bus ? top - 0.443 : tall;
  face(trim, 0.047, apron - 0.037, upper + 0.028);
  face(glass, 0.078, apron, upper);
  if (near) {
    for (const s of sides) {
      const w = wid - 0.21;
      const y = apron + 0.022,
        z = windowFront + 0.119;
      f.tube(
        trim,
        [
          [s * 0.34, y - 0.065, z],
          [s * 0.59, y + 0.033, z - 0.021],
          [s * 0.36, y + 0.119, z - 0.065],
        ],
        0.014,
        6,
      );
      f.tube(
        rubber,
        [
          [s * 0.057, y + 0.089, z - 0.043],
          [s * w, y + 0.139, z - 0.079],
        ],
        0.014,
        6,
      );
      mirror(f, s, [s * (wid - 0.043), apron + 0.138, windowFront - 0.22], !van);
    }
  }
  for (const s of sides) {
    const panel = (c: Paint, z0: number, z1: number, y0: number, y1: number, depth: number) => {
      const p = (z: number, y: number): V => [
        s * (wid + depth - 0.045 * Math.max(0, (y - apron) / (tall - apron))),
        y,
        z,
      ];
      f.face(c, [p(z0, y0), p(z1, y0), p(z1, y1), p(z0, y1)], [s, 0, 0]);
    };
    const glazing = (c: Paint, k: number) => {
      const z = cab + 0.176 + k;
      const p = (y: number, z: number): V => [
        s * (wid + 0.016 + k * 0.39 - (0.045 * (y - apron)) / (tall - apron)),
        y,
        z,
      ];
      f.face(
        c,
        [
          p(apron + k, z),
          p(apron + k, windowFront - 0.04 - 2 * k),
          p(tall - k, frontCorner - 0.044 - k),
          p(tall - k, z),
        ],
        [s, 0, 0],
      );
    };
    glazing(trim, 0);
    glazing(glass, 0.045);
    panel(stripe, cab + 0.033, windowFront - 0.057, belt - 0.063, belt + 0.047, 0.011);
    if (near) {
      const handle = cab + 0.252;
      f.block(dark, [s * (wid + 0.018), apron - 0.132, handle], [0.024, 0.054, 0.18], 0.011);
      f.block(aluminum, [s * (wid + 0.036), apron - 0.121, handle], [0.027, 0.021, 0.136], 0.01);
      panel(trim, cab + 0.06, cab + 0.075, head, tall, 0.012);
      if (truck) {
        f.block(trim, [s * (wid - 0.111), 0.471, cab + 0.372], [0.29, 0.074, 0.57], 0.018);
        f.block(aluminum, [s * (wid - 0.06), 0.711, cab + 0.3], [0.197, 0.046, 0.36], 0.013);
      }
    }
  }
  // Bumper, lights, grille and lower front panel.
  if (van) {
    const bonnet = (u: number, v: number): V => [
      (u * 2 - 1) * (wid - 0.052),
      apron - 0.057 + 0.065 * v + 0.025 * (1 - (u * 2 - 1) ** 2),
      end - 0.01 - 0.46 * v,
    ];
    f.surface(paint, 14, 3, bonnet);
    for (const s of sides) {
      f.tube(
        paint,
        [
          [s * (wid - 0.068), apron - 0.005, windowFront + 0.075],
          [s * (wid - 0.071), tall + 0.032, frontCorner + 0.097],
        ],
        0.053,
        9,
      );
      f.block(trim, [s * (wid - 0.151), apron - 0.025, end - 0.063], [0.018, 0.014, 0.168]);
    }
  }
  const front = van ? end - 0.009 : end - 0.018;
  f.block(paint, [0, (apron + 0.29) / 2, front - 0.103], [wid * 1.94, apron - 0.29, 0.196], 0.083);
  f.block(gasket, [0, bumperY, end - 0.012], [wid * 2 + 0.017, 0.197, 0.233], 0.063);
  f.block(
    dark,
    [0, (apron + bumperY) * 0.5, end + 0.013],
    [wid * 1.14, apron - bumperY - 0.215, 0.087],
    0.041,
  );
  for (let j = 0; j < (near ? 7 : 3); j++)
    f.block(
      j === 1 ? aluminum : gasket,
      [0, apron - 0.149 - (j * (apron - bumperY - 0.314)) / (near ? 6 : 2), end + 0.056],
      [wid * 1.028, van ? 0.017 : 0.026, 0.022],
      0.007,
    );
  for (const s of sides) {
    const x = s * wid * 0.741,
      y = bumperY + 0.21;
    f.block(trim, [x, y, end + 0.018], [wid * 0.362, 0.194, 0.093], 0.041);
    f.block(lamp, [x, y, end + 0.071], [wid * 0.291, 0.131, 0.031], 0.014);
    f.block(orange, [x + s * wid * 0.151, y, end + 0.072], [0.047, 0.14, 0.023], 0.01);
    if (near)
      for (const i of sides)
        f.lathe(
          [0xe2ddd2, M.glass],
          [x + i * wid * 0.064, y, end + 0.084],
          2,
          [
            [-0.004, 0.063],
            [0.011, 0.051],
          ],
          12,
        );
    f.block(red, [x, 0.6, -end - 0.027], [0.213, 0.123, 0.036], 0.014);
  }
  if (near) {
    plate(f, 1, bumperY, end + 0.119);
    plate(f, -1, bumperY, -end - 0.082);
    f.block(trim, [0, apron - 0.21, end + 0.071], [0.17, 0.081, 0.043], 0.013);
    f.block(aluminum, [0, apron - 0.21, end + 0.099], [0.079, 0.043, 0.022], 0.01);
  }
  f.block(trim, [0, bumperY, -end - 0.013], [wid * 2, 0.185, 0.117], 0.027);

  if (van) {
    const load = (-end + cab) * 0.5,
      panelLength = end + cab - 0.164;
    if (ribbon) lightbar(f, top, frontCorner - 0.411, style === 'security');
    if (style === 'delivery' && near) {
      for (const s of sides)
        f.tube(
          trim,
          [
            [s * 0.58, top - 0.04, -end + 0.113],
            [s * 0.58, top + 0.1, -end + 0.235],
            [s * 0.58, top + 0.1, cab - 0.138],
            [s * 0.58, top - 0.031, cab + 0.003],
          ],
          0.022,
          8,
        );
      for (let j = 0; j < 5; j++)
        f.block(
          aluminum,
          [0, top + 0.069, -end + 0.23 + (panelLength * j) / 4],
          [1.258, 0.054, 0.054],
          0.021,
        );
    }
    for (const s of sides) {
      const x = s * wid;
      f.block(stripe, [x, belt - 0.008, load], [0.022, 0.115, panelLength], 0.01);
      f.block(stripe, [s * (wid - 0.013), belt + 0.116, load], [0.045, 0.016, panelLength]);
      f.block(trim, [x, 0.567, load + 0.67], [0.033, 0.062, panelLength - 1.333], 0.009);
      if (near) {
        const x1 = s * (wid - 0.014);
        f.block(paint, [x1, 1.213, load], [0.065, 0.491, panelLength - 0.249], 0.032);
        f.block(
          dark,
          [s * (wid + 0.014), 0.965, load - 0.217],
          [0.015, 0.037, panelLength - 0.876],
        );
        f.block(trim, [s * (wid + 0.007), 1.023, cab - 0.153], [0.032, 0.891, 0.016], 0.007);
        f.block(gasket, [s * (wid + 0.023), 0.983, cab - 0.316], [0.021, 0.047, 0.186], 0.009);
        f.block(gasket, [s * wid, 1.033, -end + 0.287], [0.044, 0.82, 0.017], 0.006);
        const text = ambulance
          ? 'EMS'
          : style === 'security'
            ? 'POLICE'
            : style === 'dreamwell'
              ? 'DREAMWELL'
              : style === 'delivery'
                ? 'FRESH'
                : 'MB';
        const c: Paint = ambulance ? stripe : [0x323b40, M.dye];
        if (ambulance) {
          f.block(stripe, [s * (wid + 0.022), 1.217, load + 0.453], [0.023, 0.347, 0.123]);
          f.block(stripe, [s * (wid + 0.023), 1.217, load + 0.453], [0.024, 0.116, 0.354]);
        }
        if (style === 'security')
          f.block(white, [s * (wid + 0.026), 1.213, load], [0.016, 0.29, 1.436]);
        letter(
          f,
          c,
          text,
          [s * (wid + 0.039), 1.218, load - (ambulance ? 0.071 : 0)],
          [0, 0, -s],
          [0, 1, 0],
          text.length > 7 ? 0.129 : 0.164,
        );
        f.block(trim, [s * 0.354, 1.212, -end - 0.027], [0.648, 0.454, 0.035], 0.017);
        f.block(glass, [s * 0.354, 1.212, -end - 0.05], [0.594, 0.392, 0.023], 0.011);
        f.block(trim, [s * 0.734, 0.956, -end - 0.034], [0.106, 0.593, 0.058], 0.026);
        f.block(red, [s * 0.734, 0.96, -end - 0.079], [0.083, 0.435, 0.047], 0.017);
        f.block(orange, [s * 0.734, 1.143, -end - 0.082], [0.081, 0.125, 0.045], 0.012);
        for (const y of [0.638, 1.344])
          f.block(hub, [s * 0.677, y, -end - 0.066], [0.124, 0.044, 0.044]);
      }
    }
    f.block(dark, [0, 1.06, -end - 0.025], [0.021, 0.902, 0.041]);
    f.block(paint, [0, 0.564, -end + 0.047], [1.544, 0.264, 0.112], 0.043);
    f.block(stripe, [0, belt, -end - 0.02], [1.373, 0.126, 0.024]);
    f.block(trim, [0.173, 0.888, -end - 0.035], [0.216, 0.058, 0.052], 0.012);
  } else if (truck) {
    const load = (cab - end - 0.093) * 0.5,
      len = end + cab - 0.093;
    const x = 1.207;
    f.block(trim, [0, 0.931, load], [x * 2, 0.22, len], 0.024);
    if (bare) return f.g;
    if (military) {
      // Fabric tilt over hoops with pocketed sides and draw ropes.
      const hoop = Math.max(2, Math.round(len / 1.23));
      f.loft(
        [0x63664a, M.canvas],
        [
          row(1.16, x, -end, cab - 0.091, 0.14),
          row(1.981, x - 0.01, -end, cab - 0.091, 0.14),
          row(2.675, x - 0.035, -end, cab - 0.092, 0.136),
          row(3.012, x - 0.263, -end + 0.021, cab - 0.131, 0.136),
          row(3.081, x - 0.473, -end + 0.041, cab - 0.151, 0.15),
        ],
        near ? 36 : 16,
      );
      for (const s of sides) {
        f.block(paint, [s * x, 1.302, load], [0.076, 0.508, len], 0.021);
        f.surface(
          [0x646642, M.canvas],
          near ? hoop * 12 : hoop * 3,
          near ? 5 : 2,
          (u, v) => [
            s *
              (x +
                0.029 +
                0.008 * Math.cos(u * hoop * Math.PI * 2) +
                0.006 * Math.sin(13 * u + v * 3) -
                0.008 * Math.sin(v * Math.PI)),
            1.472 + v * 1.163 + 0.025 * Math.sin(u * 23),
            load + (u - 0.5) * (len - 0.126),
          ],
          { reverse: s > 0 },
        );
        for (let i = 0; i <= hoop; i++) {
          const z = load + (i / hoop - 0.5) * (len - 0.451);
          f.tube(
            [0x424735, M.canvas],
            [
              [s * (x + 0.044), 1.071, z],
              [s * (x + 0.042), 2.641, z],
              [s * (x - 0.241), 3.016, z],
              [0, 3.088, z],
            ],
            0.012,
            5,
            false,
          );
          if (near) {
            f.block(trim, [s * (x + 0.061), 1.167, z], [0.018, 0.167, 0.062], 0.008);
            if (i < hoop)
              f.tube(
                [0x8c825b, M.cloth],
                [
                  [s * (x + 0.077), 1.13, z],
                  [s * (x + 0.047), 1.603, z + ((len - 0.451) * 0.443) / hoop],
                  [s * (x + 0.077), 1.13, z + (len - 0.451) / hoop],
                ],
                0.008,
                5,
                false,
              );
          }
        }
        if (near) {
          f.block(paint, [s * wid, 1.231, cab + 0.519], [0.064, 0.366, 0.62]);
          letter(
            f,
            white,
            '17',
            [s * (wid + 0.037), 1.22, cab + 0.519],
            [0, 0, -s],
            [0, 1, 0],
            0.209,
          );
        }
      }
      f.block(paint, [0, 1.249, -end], [2 * x, 0.459, 0.089], 0.034);
    } else {
      f.block(paint, [0, 2.047, load], [x * 2, 2.058, len], 0.06);
      for (const s of sides) {
        f.block(aluminum, [s * x, 3.031, load], [0.036, 0.083, len]);
        f.block(gasket, [s * x, 1.091, load], [0.03, 0.082, len]);
        f.block([0x7e3529, M.dye], [s * (x + 0.021), 1.346, load], [0.024, 0.138, len - 0.061]);
        const bays = Math.max(2, Math.round(len / 0.84));
        for (let i = 0; i <= bays; i++) {
          const z = load + (i / bays - 0.5) * (len - 0.061);
          f.block(aluminum, [s * (x + 0.016), 2.018, z], [0.028, 1.962, 0.036], near ? 0.009 : 0);
          if (i % 2 === 0) f.block(orange, [s * (x + 0.041), 1.029, z], [0.014, 0.064, 0.137]);
        }
        f.block([0x928879, M.trim], [s * 0.584, 2.05, -end - 0.021], [1.126, 1.842, 0.053], 0.02);
        f.block(paint, [s * 0.584, 2.05, -end - 0.057], [1.047, 1.744, 0.038], 0.012);
        if (near) {
          for (let i = 0; i < 3; i++) {
            const z = load + (i - 1) * len * 0.177;
            f.block(paint, [s * (x + 0.038), 2.125, z], [0.042, 0.438, len * 0.182]);
          }
          if (len > 2.85)
            letter(
              f,
              [0x273d45, M.dye],
              'MV  FREIGHT',
              [s * (x + 0.061), 2.113, load],
              [0, 0, -s],
              [0, 1, 0],
              Math.min(0.234, len * 0.043),
            );
          for (const u of [0.251, 0.94]) {
            f.lathe(
              aluminum,
              [s * u, 2.02, -end - 0.1],
              1,
              [
                [-0.946, 0.026],
                [0.955, 0.026],
              ],
              8,
            );
            for (const y of [1.216, 2.068, 2.847])
              f.block(trim, [s * u, y, -end - 0.103], [0.111, 0.034, 0.095]);
          }
          f.block(hub, [s * 0.433, 1.508, -end - 0.127], [0.401, 0.039, 0.059], 0.017);
        }
      }
    }
    if (near && length > 5) {
      const mid = length > 7 ? load + 0.561 : load + 0.17;
      for (const s of sides) {
        f.block(
          aluminum,
          [s * 0.963, 0.652, mid],
          [0.364, 0.521, Math.min(1.62, len * 0.33)],
          0.098,
        );
        for (const j of sides)
          f.block(
            trim,
            [s * 0.969, 0.657, mid + j * Math.min(0.51, len * 0.116)],
            [0.378, 0.54, 0.053],
            0.022,
          );
        f.block(red, [s * 0.97, 0.673, -end - 0.046], [0.317, 0.141, 0.068], 0.024);
        f.block(orange, [s * 1.108, 0.669, -end - 0.073], [0.09, 0.135, 0.049], 0.021);
      }
    }
  } else {
    const joint = articulated ? 0.743 : -Infinity;
    const n = Math.max(3, Math.round((2 * end - reach) / 1.284));
    const dw = (2 * end - reach - 0.19) / n;
    for (const s of sides) {
      f.block(stripe, [s * wid, belt + 0.091, -0.063], [0.023, 0.133, 2 * end - 0.297]);
      f.block(trim, [s * (wid - 0.017), 1.331, -0.06], [0.048, 0.076, 2 * end - 0.285]);
      for (let j = 0; j < n; j++) {
        const z = cab - (j + 0.5) * dw;
        if (Math.abs(z - joint) < 0.706) continue;
        const door =
          s === 1 &&
          (j === 1 || j === Math.floor(n * 0.66)) &&
          axles.every((a) => Math.abs(a - z) > 0.603);
        if (door) {
          f.block(trim, [s * (wid + 0.016), 1.448, z], [0.104, 2.19, dw], 0.049);
          for (const a of sides) {
            f.block(
              glass,
              [s * (wid + 0.074), 1.574, z + a * dw * 0.238],
              [0.018, 1.616, dw * 0.393],
              0.008,
            );
            if (near)
              f.block(
                orange,
                [s * (wid + 0.099), 1.307, z + a * dw * 0.058],
                [0.024, 0.684, 0.032],
              );
          }
        } else {
          f.block(dark, [s * (wid - 0.029), 1.947, z], [0.079, 1.104, dw - 0.023], 0.038);
          f.block(glass, [s * (wid + 0.017), 1.957, z], [0.035, 0.989, dw - 0.109], 0.017);
          f.block(gasket, [s * (wid + 0.049), 2.236, z], [0.015, 0.046, dw - 0.072]);
          if (near) f.block(trim, [s * (wid + 0.011), 0.788, z], [0.011, 0.544, 0.011]);
        }
        if (near && j % 2 === 0)
          f.block(orange, [s * (wid + 0.019), 1.246, z], [0.022, 0.067, 0.118], 0.01);
      }
      f.block(gasket, [s * (wid - 0.201), top + 0.047, -end * 0.45], [0.145, 0.083, 1.745], 0.023);
      f.block(trim, [s * 1.061, 1.132, -end - 0.029], [0.158, 0.647, 0.074], 0.025);
      for (let j = 0; j < 3; j++)
        f.block(
          j === 2 ? orange : red,
          [s * 1.061, 0.916 + j * 0.18, -end - 0.064],
          [0.128, 0.14, 0.054],
          0.026,
        );
    }
    if (articulated) {
      f.block(rubber, [0, 1.463, joint], [2.57, 2.411, 1.027], 0.083);
      for (let j = -6; j <= 6; j++)
        f.block(gasket, [0, 1.464, joint + 0.078 * j], [2.643, 2.494, 0.034], 0.014);
    }
    f.block(trim, [0, 2.442, end - 0.173], [2.066, 0.281, 0.086], 0.033);
    f.block(trim, [0, 1.919, -end - 0.014], [2.094, 0.949, 0.072], 0.023);
    f.block(glass, [0, 1.919, -end - 0.058], [1.993, 0.817, 0.024], 0.01);
    if (near) {
      letter(
        f,
        bright,
        evacuating ? '09  EVAC' : '09  DOWNTOWN',
        [0, 2.443, end - 0.122],
        [1, 0, 0],
        [0, 1, 0],
        0.136,
      );
      letter(f, aluminum, 'TRANSIT', [0, 1.171, -end - 0.054], [-1, 0, 0], [0, 1, 0], 0.082);
      f.block(gasket, [0, 1.267, end + 0.021], [2.138, 0.073, 0.048]);
    }
    f.block([0x9e9d94, M.dye], [0, top + 0.041, -end * 0.236], [1.721, 0.137, 2.873], 0.062);
    for (let k = 0; k < 3; k++)
      f.block(trim, [0, top + 0.109, -end * 0.236 + (k - 1) * 0.699], [1.068, 0.005, 0.317]);
  }
  return f.g;
}
