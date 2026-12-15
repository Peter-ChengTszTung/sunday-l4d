import { hash2 } from '../../../shared/level';
import { ornament, Construction } from './surfaces';

import { M, tint, type Paint, type V } from '../realism/forge';
import { Supply, sides } from '../realism/supply';
import { machined, oxide } from '../realism/workshop';

import { sampler } from '../realism/profile';
const { sin, cos, abs, floor, round, min, max } = Math;

import { ash, scaleRust, blackIron } from './bogie';
import { surfaceModel } from './surfaces';
import { trs } from '../geo';
import type { Stock } from '../realism/stock';

import { tau } from '../realism/forge';
import { lacquer } from './bedding';

const step = 0.7,
  run = 3 * step,
  gauge = 1.44;
const head = machined(0x9e9d94),
  clip = oxide(0x554034);

/** Retain the rail head height even when the track bed is interrupted
 * for markings or dry ground. No change to the underlying map surface. */
function steelway(f: Construction) {
  for (let s of sides) {
    const x = gauge * 0.5 * s;
    f.block(scaleRust, [x, 0.035, 0], [0.103, 0.07, 0.16]);
    if (!f.near) {
      f.block(scaleRust, [x, 0.119, 0], [0.071, 0.118, run]);
      f.block(head, [x, 0.178, 0], [0.059, 0.02, run]);
      continue;
    }
    // Extrude an I profile. The rusted web and polished crown meet at a
    // narrow glint which remains in the track silhouette at grazing angles.
    const edge: [number, number, Paint][] = [
      [0.075, 0.069, scaleRust],
      [0.075, 0.081, scaleRust],
      [0.033, 0.089, scaleRust],
      [0.014, 0.101, scaleRust],
      [0.011, 0.136, clip],
      [0.031, 0.149, ash],
      [0.037, 0.16, ash],
      [0.034, 0.18, head],
      [0.025, 0.188, head],
    ];
    for (let k of sides)
      for (let i = 0; i + 1 < edge.length; i++) {
        const [a, y, c] = edge[i],
          [b, t] = edge[i + 1];
        f.face(
          c,
          [
            [x + a * k, y, -run * 0.5],
            [x + a * k, y, run * 0.5],
            [x + b * k, t, run * 0.5],
            [x + b * k, t, -run * 0.5],
          ],
          [k, 0, 0],
        );
      }
    const ring = [
      [...edge].reverse().map(([a, y]): [number, number] => [a, y]),
      edge.map(([a, y]): [number, number] => [-a, y]),
    ].flat();
    f.face(
      head,
      [
        [x - 0.025, 0.188, -run * 0.5],
        [x - 0.025, 0.188, run * 0.5],
        [x + 0.025, 0.188, run * 0.5],
        [x + 0.025, 0.188, -run * 0.5],
      ],
      [0, 1, 0],
    );
    // Inset end plates leave successive pieces touching only at the edges.
    for (let k of sides)
      f.contour(
        scaleRust,
        ring.map(([a, y]): V => [x + a, y, (run * 0.5 - 0.004) * k]),
        [0, 0, k],
      );
  }
}
function bed(f: Construction, k: number) {
  const rand = sampler(671 + k * 127);
  const w = 1.52;
  const edge = (v: number) => 0.294 * (v === 0 || v === 1 ? 0.473 : rand());
  const nx = f.near ? 11 : 4,
    nz = f.near ? 9 : 3;
  f.surface(
    (u, v, i, j) => [tint(0x736c62, 0.882 + 0.216 * rand()), M.ballast] as Paint,
    nx,
    nz,
    (u, v, i, j) => {
      const s = 2 * u - 1,
        end = j === 0 || j === nz,
        rim = i === 0 || i === nx;
      return [
        s * (w + (rim ? edge(v) : 0)),
        rim ? 0.003 : end ? 0.024 : 0.023 + rand() * 0.019,
        (0.5 - v) * run,
      ];
    },
  );
  for (let j = -1; j <= 1; j++) {
    const scale = 1.164 + rand() * 0.082,
      z = j * 0.7 + 0.027 * (rand() - 0.5);
    const g = new Supply(f.near);
    const skew = (rand() - 0.5) * 0.04;
    const sleeper = lacquer(0.742 + rand() * 0.352);
    g.block(sleeper, [0, 0.031, 0], [scale * 2, 0.062, 0.247 + rand() * 0.03], f.near ? 0.013 : 0);
    if (f.near) {
      for (let s of sides) {
        const x = s * gauge * 0.5;
        g.block(clip, [x, 0.066, -x * skew], [0.353, 0.02, 0.186], 0.009);
        for (let l of sides) {
          const a = x + l * 0.11;
          g.block(scaleRust, [a - l * 0.022, 0.091, 0.002], [0.092, 0.028, 0.089], 0.007);
          g.lathe(
            ash,
            [a, 0.099, 0.002],
            1,
            [
              [0, 0.034],
              [0.022, 0.033],
              [0.026, 0.029],
            ],
            6,
          );
          g.lathe(
            clip,
            [a, 0.113, 0.002],
            1,
            [
              [0, 0.017],
              [0.023, 0.016],
            ],
            7,
          );
        }
        for (let l = 0; l < 3; l++) {
          const q = 0.146 + rand() * 0.334,
            a = rand() * 0.173 - 0.082;
          g.face(
            blackIron,
            [
              [s * scale * 0.978, 0.0627, a - 0.005],
              [s * (scale - q), 0.0627, a + 0.007],
              [s * (scale - q * 0.4), 0.0627, a + 0.011],
              [s * scale * 0.971, 0.0627, a + 0.006],
            ],
            [0, 1, 0],
          );
        }
      }
    }
    f.put(g.g, [(rand() - 0.5) * 0.057, 0, z], skew);
  }
  if (!f.near) return;
  for (let j = 0; j < 41; j++) {
    const r = 0.033 + 0.113 * rand() ** 2;
    const sign = rand() > 0.5 ? 1 : -1;
    const x = j % 4 === 1 ? (rand() - 0.5) * 1.053 : sign * (0.949 + 0.899 * rand());
    const z = (rand() - 0.5) * 1.97;
    const c: Paint = [tint(rand() > 0.3 ? 0x756b62 : 0x87786c, 0.658 + 0.616 * rand()), M.stone];
    const angle = rand() * tau;
    const h = rand() * 0.013 + 0.006;
    const rim = Array.from({ length: 5 }, (_, i): V => {
      const a = angle + (i * tau) / 5;
      return [x + r * cos(a), h + r * (0.174 + 0.114 * rand()), z + r * 0.731 * sin(a)];
    });
    const apex: V = [x + r * 0.256, h + r * 0.489, z];
    for (let i = 0; i < 5; i++) {
      const p = rim[i],
        q = rim[(i + 1) % 5];
      f.face(c, [apex, q, p]);
      f.face(c, [
        p,
        q,
        [q[0] * 0.81 + x * 0.19, 0, q[2] * 0.81 + z * 0.19],
        [p[0] * 0.81 + x * 0.19, 0, p[2] * 0.81 + z * 0.19],
      ]);
    }
  }
}
export const rails = ornament('steelway', 1.668, 0.22, run, 13, steelway);
export const sleepers = [0, 1, 2].map((k) =>
  ornament('track-' + k, 4, 0.22, run + 0.24, 12, (f) => bed(f, k)),
);
// Street running uses a recessed groove. Keep the gauge and head height
// aligned with the painted tramway. Sleepers only belong on open ballast.
export const grooved = ornament('grooved-rail', 1.59, 0.031, run, 15, (f) => {
  for (const side of sides) {
    const x = (side * gauge) / 2;
    f.block(blackIron, [x, 0.011, 0], [0.144, 0.022, run]);
    f.block(head, [x + side * 0.028, 0.025, 0], [0.064, 0.012, run]);
    if (!f.near) continue;
    f.block(machined(0x665e55), [x - side * 0.059, 0.024, 0], [0.022, 0.009, run]);
    for (const z of [-0.97, 0.97])
      f.block(oxide(0x453e37), [x - side * 0.026, 0.022, z], [0.023, 0.003, 0.081]);
  }
});
export function permanentWay(
  stock: Stock,
  x: number,
  y: number,
  z: number,
  len: number,
  yaw: number,
  dry: (x: number, z: number) => boolean,
  painted: (x: number, z: number, y: number) => boolean,
  street: (x: number, z: number) => boolean,
) {
  const n = max(1, round(len / run)),
    l = len / n;
  for (let j = 0; j < n; j++) {
    const u = x + sin(yaw) * (j + 0.5) * l,
      v = z + cos(yaw) * (j + 0.5) * l;
    if (!dry(u, v)) continue;
    const t = trs(u, y, v, 0, yaw, 0, 1, 1, l / run);
    if (street(u, v)) {
      stock.place(surfaceModel(grooved), t);
      continue;
    }
    stock.place(surfaceModel(rails), t);
    if (painted(u, v, y)) continue;
    const k = min(2, floor(hash2(round(u * 33), round(v * 35)) * 3));
    stock.place(surfaceModel(sleepers[k]), t, k === 2 ? 0x675443 : 0x6e5740);
  }
}

import type { Deco } from '../../../shared/level';

const { PI, atan2, hypot } = Math;
type Curve = { x: number; z: number; yaw: number; r: number; branch: boolean };
type Section = { x: number; z: number; x1: number; z1: number; y: number; bend?: Curve };

/** Roll the profiles around a common centre and turn each tie normal to
 * the arc. Keep the toe of a turnout clear of duplicate crossing timbers. */
export function elbow(r: number, branch = false) {
  const size = r + 3.96,
    nominal = PI * r * 0.5;
  return ornament((branch ? 'points-' : 'curve-') + r, size, 0.221, size, 10, (f) => {
    const n = f.near ? round(nominal / 0.303) : round(nominal / 0.588);
    const point = (a: number, x: number, y: number): V => [
      (r + x) * sin(a) - r * 0.5,
      y,
      r * 0.5 - (r + x) * cos(a),
    ];
    const rail = (s: number, w: number, y: number, a: number) =>
      point(a, s * gauge * 0.5 + w, y - (branch ? 0.0032 * max(1 - a, 0) : 0));
    for (let s of sides) {
      const line = (c: Paint, x: number, y: number, u: number, v: number) => {
        f.surface(c, n, 1, (t, p, i, j) => rail(s, j ? u : x, j ? v : y, t * PI * 0.5), {
          reverse: x > 0,
        });
      };
      for (let k of sides) {
        if (f.near) {
          line(scaleRust, 0.075 * k, 0.069, 0.075 * k, 0.082);
          line(scaleRust, 0.075 * k, 0.082, 0.016 * k, 0.099);
          line(scaleRust, 0.016 * k, 0.099, 0.015 * k, 0.141);
          line(ash, 0.015 * k, 0.141, 0.034 * k, 0.153);
          line(ash, 0.034 * k, 0.153, 0.034 * k, 0.181);
          line(head, 0.034 * k, 0.181, 0.025 * k, 0.188);
        } else line(ash, 0.031 * k, 0.069, 0.031 * k, 0.188);
      }
      line(head, 0.031, 0.188, -0.031, 0.188);
    }
    const rand = sampler(59);
    const nt = round(nominal / 0.692);
    const skip = branch ? Math.ceil((r * 0.526) / 0.692) : 0;
    for (let i = skip; i < nt; i++) {
      const t = (i + 0.5) / nt,
        a = t * PI * 0.5;
      const u = new Supply(f.near);
      u.block(
        lacquer(0.867 + rand() * 0.231),
        [0, 0.031, 0],
        [2.426, 0.062, 0.237],
        f.near ? 0.009 : 0,
      );
      for (let s of sides) {
        const x = 0.72 * s;
        u.block(clip, [x, 0.076, 0], [0.291, 0.031, 0.155]);
        if (f.near)
          for (let k of sides)
            u.lathe(
              ash,
              [x + 0.091 * k, 0.087, 0],
              1,
              [
                [0, 0.031],
                [0.029, 0.027],
              ],
              6,
            );
      }
      f.put(u.g, point(a, 0, 0), PI * 0.5 - a);
    }
    const begin = branch ? 0.28 : 0;
    f.surface([0x6c6156, M.ballast], nt * 2, 6, (t, v, i, j) => {
      const a = begin + (PI * 0.5 - begin) * t;
      return point(
        a,
        (v - 0.5) * (3.112 + rand() * 0.35),
        j === 0 || j === 6 ? 0.004 : 0.022 + rand() * 0.019,
      );
    });
    if (branch) {
      const w = max(0.73, r * 0.132);
      for (let i = 0; i < skip; i++) {
        const a = ((i + 0.5) * PI * 0.5) / nt;
        const [x, , z] = point(a, 0, 0);
        f.block(blackIron, [x, 0.044, z + 0.194], [0.136, 0.038, 1.823]);
        if (f.near)
          for (let j of sides) f.block(ash, [x, 0.068, z + 0.73 * j], [0.138, 0.063, 0.312]);
      }
      // Short guard alongside the crossing, dark from abrasion.
      for (let s of sides)
        f.surface(ash, 12, 1, (u, v) => point(0.229 + u * 0.42, s * 0.594, 0.072 + 0.079 * v));
      f.block(ash, [-r * 0.5 + w, 0.113, -r * 0.5 - 1.348], [0.731, 0.226, 0.372], 0.048);
      f.block(scaleRust, [-r * 0.5 + w, 0.24, -r * 0.5 - 1.348], [0.628, 0.048, 0.343], 0.019);
    }
  });
}
/** Solve turnout fans with the authored throat and siding centres. Clear
 * right-angle corners in continuous runs with a fixed-radius bend. */
export function connectedRails(decos: readonly Deco[]) {
  const lines: Section[] = decos
    .filter((d) => d.kind === 'rail' && d.x1 != null && d.z1 != null)
    .map(({ x, z, x1, z1, y }) => ({ x, z, x1: x1!, z1: z1!, y }));
  const groups = new Map<string, Section[]>();
  for (let l of lines) {
    const key = [l.x, l.z, l.z1, l.y].join(':');
    let group = groups.get(key);
    if (!group) groups.set(key, (group = []));
    group.push(l);
  }
  for (const g of groups.values()) {
    if (g.length < 3 || g.some((l) => l.x1 - l.x < 5 || l.z1 - l.z <= 10)) continue;
    g.sort((a, b) => a.x1 - b.x1);
    const { x, z, y } = g[0],
      last = g[g.length - 1];
    // The authored throat ends at the jamb tile’s centre. Continue
    // the approach to the door at that tile’s west edge.
    lines.push({ x: x - 1, z, x1: last.x1 - 10, z1: z, y });
    for (let l of g) {
      const r = l.x1 - x < 10 ? 5 : 10;
      l.bend = { x: l.x1 - r, z, yaw: 0, r, branch: l !== last };
      l.x = l.x1;
      l.z = z + r;
    }
  }
  for (let l of lines) {
    if (l.bend) continue;
    const m = lines.find((m) => m !== l && !m.bend && l.x1 === m.x && l.z1 === m.z && m.y === l.y);
    if (!m) continue;
    const u = l.x1 - l.x,
      v = l.z1 - l.z,
      d = hypot(u, v);
    const a = m.x1 - m.x,
      b = m.z1 - m.z,
      h = hypot(a, b);
    if (d <= 12 || h <= 12 || a * u + b * v !== 0 || u * b - a * v <= 0) continue;
    const r = 10;
    l.x1 -= (u * r) / d;
    l.z1 -= (v * r) / d;
    m.x += (a * r) / h;
    m.z += (b * r) / h;
    l.bend = { x: l.x1, z: l.z1, r, yaw: atan2(-v, u), branch: false };
  }
  return lines;
}
export function turn(stock: Stock, c: Curve, y: number) {
  const t = c.yaw,
    a = c.r * 0.5;
  stock.place(
    surfaceModel(elbow(c.r, c.branch)),
    trs(c.x + (cos(t) + sin(t)) * a, y, c.z + (cos(t) - sin(t)) * a, 0, t),
    0x665143,
  );
}

import { STOREY, TILE } from '../../../shared/constants';
import type { ChapterDef, Prop } from '../../../shared/level';
/** Some props were authored over the area named by a siding without
 * rails under their axles. A few neighbouring decos are half a tile off.
 * Resolve these visual supports without changing the walk or wire grids. */
export function onRails(p: Prop, chapter: string) {
  return (
    (p.look === 'rail_rolling_stock_kit' && p.type !== 'barrier') ||
    p.look === 'loco' ||
    p.look === 'boxcar' ||
    p.look === 'tanker13' ||
    p.look === 'tram' ||
    p.look === 'monorail' ||
    (p.type === 'hopper' && min(p.w, p.d) >= 2) ||
    (p.type === 'tank' && !p.look && p.w !== p.d && (chapter === 'ch1' || chapter === 'ch3'))
  );
}
export function railPlan(def: ChapterDef) {
  const lines = connectedRails(def.decos);
  for (const p of def.props) {
    if (!onRails(p, def.id)) continue;
    const x = (p.x + p.w * 0.5) * TILE,
      z = (p.z + p.d * 0.5) * TILE,
      y = (p.lv ?? 0) * STOREY;
    const across = p.w >= p.d;
    const a = across ? 'x' : 'z',
      b = across ? 'z' : 'x',
      end = across ? 'x1' : 'z1',
      cross = across ? 'z1' : 'x1';
    const center = across ? x : z,
      spot = across ? z : x,
      extent = TILE * max(p.w, p.d) * 0.5;
    const from = center - extent,
      to = center + extent;
    // A one-tile pedestrian gap separates the shuttle and its tank
    // wagon at the elevated station. Continue the rails across it.
    const reach = p.look === 'monorail' ? TILE : 0;
    // Exclude bends and paths entering the turnout fan.
    const line = lines.find(
      (l) =>
        !l.bend &&
        l.y === y &&
        l[b] === l[cross] &&
        abs(l[b] - spot) <= 1 &&
        l[a] <= to + reach &&
        l[end] >= from - reach,
    );
    if (line) {
      line[b] = line[cross] = spot;
      line[a] = min(line[a], from);
      line[end] = max(line[end], to);
    } else {
      lines.push({
        x: across ? from : x,
        z: across ? z : from,
        y,
        x1: across ? to : x,
        z1: across ? z : to,
      });
    }
  }
  return lines;
}
