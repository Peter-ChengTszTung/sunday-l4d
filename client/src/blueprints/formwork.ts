// Older prop plans can span neighbouring tiles, follow the local ceiling,
// or carry signs that depend on their pose. Run that survey once. Use its
// rigid frames for both near and distant models, never the ink geometry.
import type { Mat4 } from 'playcanvas';
import { STOREY, TILE } from '../../../shared/constants';
import { trs, type Geo } from '../geo';
import { drawBasin, drawColumn, drawPropForms, formKind } from '../proplooks';
import { M, mixPaint, type V } from '../realism/forge';
import { Supply } from '../realism/supply';
import type { Placement } from './surfaces';
import { manufacture } from './fabrication';

const { hypot, max, abs, min, cos, sin, PI } = Math;
type Kind = ReturnType<typeof formKind>;
interface Piece {
  kind: Kind;
  size: V;
  colour: number;
  frame: Mat4;
}

export const foundation = {
  float: M.canvas,
  steel_beam: M.steel,
  crimson_post: M.hardwood,
  brick_pier: M.stone,
  stone_column: M.stone,
  curtain_glass: M.oxide,
  pillows: M.linen,
  swing: M.enamel,
  hoop: M.enamel,
  siren: M.oxide,
  mast: M.steel,
  climber: M.enamel,
  guideway: M.stone,
  limo: M.coach,
  towtruck: M.coach,
  forklift: M.enamel,
  highstriker: M.hardwood,
  fountain: M.stone,
} as const;
type ID = keyof typeof foundation;
const transport = new Set<ID>(['limo', 'towtruck', 'forklift']);
function substrate(id: ID, kind: Kind, c: number, y: number) {
  if (id === 'float') {
    if (c === 0x2b2540) return kind === 'cyl' ? M.rubber : M.trim;
    return kind === 'sphere' ? M.coverlet : M.canvas;
  }
  if (id === 'pillows') return kind === 'bag' ? M.linen : c === 0xe64980 ? M.wrap : M.sawn;
  if (id === 'fountain')
    return [
      0x52bcd6, 0x9cecf5, 0xbef6ff, 0x76dcf0, 0xc8f4ff, 0xe4fbff, 0x7cdaf0, 0xd8fbff,
    ].includes(c)
      ? M.wet
      : M.stone;
  if (id === 'steel_beam' && y < 0.28) return M.stone;
  if (id === 'crimson_post' && c === 0xf2c14e) return M.alloy;
  if (id === 'curtain_glass') {
    if (c === 0x7ca6c4 || c === 0x526e8c) return M.glass;
    if (c === 0xd8f0ff) return M.reflector;
  }
  if (id === 'guideway')
    return c === 0x2bb3c2
      ? M.enamel
      : c === 0x8f93a8
        ? M.machined
        : c === 0xffd43b
          ? M.lamp
          : M.stone;
  if (transport.has(id)) {
    if (c === 0x1f1a33 || c === 0xbfe6ff) return M.glass;
    if (c === 0x2b2540 && kind === 'cyl' && y <= 0.5) return M.rubber;
    if (c === 0xc9cfe0) return M.alloy;
    if (c === 0xfff3a8 || c === 0xffb300) return M.lamp;
    if (c === 0xff4d5e) return M.brake;
    if (c === 0x3a3554 || c === 0x54506e || c === 0x2b2540) return M.steel;
    if (c === 0xb5894f) return M.sawn;
    if (c === 0xf2e6c8) return M.paper;
    if (c === 0xc9a8ff) return M.hide;
  }
  if (c === 0xff3344) return M.brake;
  if (c === 0x8f93a8 || c === 0xc9a04a) return M.alloy;
  return foundation[id];
}
const zero: V = [0, 0, 0];
function finish(f: Supply, id: ID, { kind, size, frame, colour }: Piece) {
  const [w, h, d] = size;
  const type = substrate(id, kind, colour, frame.data[13]);
  const c =
    type === M.lamp || type === M.brake || type === M.wet
      ? colour
      : mixPaint(colour, 0x575747, 0.16);
  const paint = [c, type] as const;
  if (kind === 'bell' || kind === 'capital') {
    const n = new Supply(f.near);
    const lo = kind === 'bell' ? 0.42 : 0.96;
    const hi = kind === 'bell' ? 1 : 1.24;
    n.loft(
      paint,
      [
        [-h / 2, w * lo, d * lo],
        [h * 0.45, w * hi * 0.96, d * hi * 0.96],
        [h / 2, w * hi, d * hi],
      ],
      f.n,
    );
    const a = frame.data;
    function transform([x, y, z]: V, m = 0): V {
      const dot = (i: number) => x * a[i] + y * a[i + 4] + z * a[i + 8] + m * a[i + 12];
      return [dot(0), dot(1), dot(2)];
    }
    f.place(
      n.g,
      (p) => transform(p, 1),
      (p) => transform(p),
    );
    return;
  }
  const start = f.g.pos.length;
  manufacture(f, { kind, size, pos: zero, rot: zero }, paint, frame);
  if (!f.near) return;
  if (type === M.rubber && kind === 'cyl' && w > 0.16) {
    // Recess the hub into the tyre and fit five wheel nuts on both faces.
    const a = frame.data;
    const towards = (x: number, y: number, z: number): V =>
      [0, 1, 2].map((i) => a[12 + i] + x * a[i] + y * a[i + 4] + z * a[i + 8]) as V;
    for (const side of [-1, 1]) {
      const deep = side * h * 0.5;
      f.tube(
        [0x716d67, M.machined],
        [towards(0, deep - side * 0.023, 0), towards(0, deep + side * 0.001, 0)],
        w * 0.53,
        17,
      );
      for (let k = 0; k < 5; k++) {
        const x = 0.32 * w * cos((2 * k * PI) / 5),
          z = 0.32 * w * sin((2 * k * PI) / 5);
        f.tube(
          [0x363633, M.alloy],
          [towards(x, deep, z), towards(x, deep + side * 0.007, z)],
          w * 0.061,
          6,
        );
      }
    }
  }
  if (id === 'steel_beam' && kind === 'box' && abs(frame.data[13] - 0.31) < 0.001) {
    for (const x of [-0.442, 0.442])
      for (const z of [-0.246, 0.246]) {
        f.lathe(
          [0x746d5f, M.machined],
          [x, 0.34, z],
          1,
          [
            [-0.004, 0.067],
            [0.014, 0.067],
            [0.015, 0.044],
            [0.071, 0.044],
          ],
          6,
        );
      }
  }
  // Mottled stone gives the carved courses a chisel edge in raking light.
  if (type === M.stone && kind === 'cyl' && w > 0.25) {
    for (let i = start; i < f.g.pos.length; i += 3) {
      const factor = 0.976 + 0.024 * sin(8.72 * f.g.pos[i] + 2.3 * f.g.pos[i + 2]);
      for (let j = 0; j < 3; j++) f.g.col[i + j] *= factor;
    }
  }
}

export function formwork(a: Placement) {
  const { p, neighbours, kit, open, fog } = a;
  const name = p.look ?? p.type;
  if (!Object.hasOwn(foundation, name)) return false;
  const id = name as ID;
  const parts: Piece[] = [];
  const lines: NonNullable<Placement['spans']>['lines'] = [];
  let radius = 0;
  const plan = {
    add(g: Geo, colour: number, m: Mat4) {
      const kind = formKind(g);
      const frame = m.clone();
      const t = frame.data;
      t[12] -= a.x;
      t[13] -= a.y;
      t[14] -= a.z;
      const size: V = [0, 0, 0];
      for (let col = 0; col < 3; col++) {
        const k = 4 * col;
        size[col] = hypot(t[k], t[k + 1], t[k + 2]);
        if (size[col] < 1e-6) throw Error('Zero-length part of ' + name);
        for (let j = 0; j < 3; j++) t[k + j] /= size[col];
      }
      if (id === 'climber' && colour === 0x9a98ac && kind === 'cyl') {
        // Place the tilted foot on its lowest rim.
        t[13] = hypot(size[0] * t[1], size[2] * t[9]) + abs(size[1] * t[5]) * 0.5;
      }
      if (
        id === 'limo' ||
        id === 'climber' ||
        (id === 'pillows' && kind === 'bag' && t[13] < 0.15)
      ) {
        // The ajar door, wheel hubs, kinked tube and loose pillow are at the outer
        // boundary. Move just the projecting detail inside the authored bay.
        for (const axis of [0, 2]) {
          const along = abs(size[1] * t[4 + axis]);
          const side = hypot(size[0] * t[axis], size[2] * t[8 + axis]);
          const edge =
            kind === 'cyl'
              ? side + along / 2
              : kind === 'bag'
                ? 0.27
                : (abs(size[0] * t[axis]) + along + abs(size[2] * t[8 + axis])) / 2;
          const limit =
            (axis === 0 ? p.w : p.d) * 0.5 * TILE - edge - (kind === 'cyl' ? 0.009 : 0.003);
          t[axis + 12] = max(-limit, min(limit, t[axis + 12]));
        }
      }
      radius = max(radius, hypot(t[12], t[13], t[14]) + hypot(...size));
      parts.push({ kind, size, frame, colour });
    },
  };
  if (p.type === 'fountain') drawBasin(plan, p, kit);
  else if (
    !(p.type === 'pillar' && drawColumn(plan, p, a.height ?? STOREY)) &&
    !drawPropForms(plan, p, neighbours ?? [], fog, open, kit, a.height, (color, a, b, r) =>
      lines.push({ color, a, b, r }),
    )
  )
    return false;
  if (!parts.length) throw Error('Empty plan for ' + name);
  // Neighbour-dependent structures have different spans at each site.
  const key = ['fixture', id, a.chapter, p.x, p.z, p.lv ?? 0].join('/');
  if (lines.length)
    a.spans = {
      lines,
      model: {
        key: key + '/spans',
        detail: 13,
        radius: max(...lines.flatMap(({ a, b, r }) => [hypot(...a) + r, hypot(...b) + r])),
        build(near) {
          const f = new Supply(near);
          for (const { color, a, b, r } of lines)
            f.tube(
              [mixPaint(color, 0x625949, 0.19), id === 'mast' ? M.steel : M.enamel],
              [a, b],
              r,
              near ? 9 : 5,
            );
          return f.g;
        },
      },
    };
  a.stock.place(
    {
      key,
      radius: radius + 0.06,
      detail: 17,
      build(near) {
        const f = new Supply(near);
        for (const part of parts) finish(f, id, part);
        return f.g;
      },
    },
    trs(a.x, a.y, a.z),
  );
  return true;
}
