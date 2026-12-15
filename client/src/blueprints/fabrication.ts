// Translate the evaluated skin (including kit references and repeated parts)
// into two original, material-bearing meshes. Instances share both meshes.
import { trs, type Geo } from '../geo';
import { Forge, M, tint, spow, type V, type Paint } from '../realism/forge';
import type { Model } from '../realism/stock';
import type { EvalPart, EvalResult } from './index';
import { spanMat } from './assembly';
import { Supply } from '../realism/supply';
import { wheelset } from './bogie';
import { surfacePaint } from './finishes';

const { min, max, hypot, PI, sin, cos, ceil } = Math;
const soft = new Set<number>([M.hide, M.coverlet, M.linen, M.weave, M.sleepwear]);
const joinery = new Set<number>([M.wood, M.hardwood, M.sawn]);
const zero: V = [0, 0, 0];
const seal: Paint = [0x252826, M.rubber];
const chrome: Paint = [0x918f87, M.machined];

type WorkshopPart = Pick<EvalPart, 'kind' | 'pos' | 'size' | 'rot' | 'from' | 'to' | 'r'>;

function panel(f: Forge, pt: WorkshopPart, paint: readonly [number, number], near: boolean) {
  const [w, h, d] = pt.size;
  const [color, finish] = paint;
  const thin = min(w, h, d);
  const pad = soft.has(finish);
  const bevel = min(thin * (pad ? 0.39 : 0.18), pad ? 0.081 : 0.022);
  const shadow: Paint = [tint(color, 0.51), finish];
  if (finish === M.glass && h > 0.23 && max(w, d) > 0.3) {
    // Recess each pane into a rubber gasket, with an anodised bead. Split
    // long coach glazing at metre-scale intervals as wheelbase increases.
    const across = w > d;
    const length = max(w, d);
    const count = max(1, ceil(length / 1.61));
    const rail = min(0.039, h * 0.09);
    function fill(c: Paint, x: number, y: number, width: number, height: number, depth: number) {
      f.block(
        c,
        across ? [x, y, 0] : [0, y, x],
        across ? [width, height, depth] : [depth, height, width],
        near ? 0.004 : 0,
      );
    }
    fill(paint, 0, 0, length - rail, h - rail, thin * 0.74);
    for (const side of [-1, 1]) {
      fill(seal, 0, (h - rail) * 0.5 * side, length, rail, thin);
      if (near) fill(chrome, 0, (h - rail * 1.85) * 0.5 * side, length, rail * 0.22, thin * 0.89);
    }
    for (let i = 0; i <= count; i++)
      fill(seal, (i / count - 0.5) * (length - rail), 0, rail, h - 2 * rail, thin);
    return;
  }
  if (near && joinery.has(finish) && w > 0.46 && d > 0.35 && h < 0.26) {
    // Boards have a narrow V joint. Preserve the worktop perimeter.
    const along = w > d,
      depth = min(w, d);
    const n = min(14, ceil(depth / 0.24)),
      step = depth / n;
    for (let i = 0; i < n; i++) {
      const j = (i + 0.5) * step - depth * 0.5;
      const board: Paint = [tint(color, 1 - 0.034 * ((i * 7) % 3)), finish];
      f.block(
        board,
        along ? [0, 0, j] : [j, 0, 0],
        along ? [w, h, step - 0.002] : [step - 0.002, h, d],
        min(bevel, 0.005),
      );
    }
    return;
  }
  if (near && pad && h > 0.058 && w > 0.24 && d > 0.24) {
    // Two rolls around a slightly inset, dark welt.
    f.block(paint, [0, -0.19 * h, 0], [w, 0.62 * h, d], bevel);
    f.block(shadow, [0, 0.12 * h, 0], [w * 0.985, 0.076 * h, d * 0.985], 0.007);
    f.block(
      [tint(color, 1.038), finish],
      [0, 0.315 * h, 0],
      [w * 0.996, 0.37 * h, d * 0.996],
      bevel,
    );
    return;
  }
  f.block(paint, zero, pt.size, near || pad ? bevel : 0);
  if (!near || pt.kind === 'glow') return;
  // Steel fasteners project less than a millimetre from the access panel.
  if (
    h > 0.38 &&
    max(w, d) > 0.46 &&
    min(w, d) > 0.025 &&
    (finish === M.steel ||
      finish === M.oxide ||
      finish === M.marine ||
      finish === M.enamel ||
      finish === M.rail)
  ) {
    const across = w > d,
      width = max(w, d),
      depth = min(w, d);
    const pin = min(0.014, 0.22 * depth);
    for (const side of [-1, 1])
      for (const x of [-1, 1])
        for (const y of [-1, 1]) {
          const u = (width * 0.5 - 0.051) * x,
            v = (h * 0.5 - 0.051) * y,
            t = side * (depth * 0.5 - 0.0004);
          f.lathe(
            chrome,
            across ? [u, v, t] : [t, v, u],
            across ? 2 : 0,
            [
              [-0.0013, pin],
              [0.0013, pin],
            ],
            6,
          );
        }
  }
}

function roof(f: Forge, c: Paint, [w, h, d]: V) {
  const a = w * 0.5,
    b = h * 0.5,
    k = d * 0.5;
  for (const s of [-1, 1]) {
    f.face(
      c,
      [
        [-a, -b, s * k],
        [a, -b, s * k],
        [0, b, s * k],
      ],
      [0, 0, s],
    );
    f.face(
      c,
      [
        [s * a, -b, -k],
        [s * a, -b, k],
        [0, b, k],
        [0, b, -k],
      ],
      [s, 1, 0],
    );
  }
  f.face(
    c,
    [
      [-a, -b, -k],
      [a, -b, -k],
      [a, -b, k],
      [-a, -b, k],
    ],
    [0, -1, 0],
  );
}

/** Apply the local rigid pose to only the vertices just made by this part. */
export function pose(g: Geo, start: number, m: ReturnType<typeof trs>) {
  const t = m.data;
  for (const a of [g.pos, g.nor]) {
    for (let i = start; i < a.length; i += 3) {
      const x = a[i],
        y = a[i + 1],
        z = a[i + 2];
      for (let j = 0; j < 3; j++)
        a[i + j] = x * t[j] + y * t[j + 4] + z * t[j + 8] + (a === g.pos ? t[12 + j] : 0);
    }
  }
}

export function manufacture(
  f: Supply,
  pt: WorkshopPart,
  paint: readonly [number, number],
  frame?: ReturnType<typeof trs>,
) {
  const { near } = f;
  const [x, y, z] = pt.size;
  const seg = near ? (x > 0.26 ? 24 : 14) : 8;
  const start = f.g.pos.length;
  switch (pt.kind) {
    case 'sign':
    case 'blink':
    case 'fog':
    case 'halo':
      return;
    case 'bar':
    case 'rod': {
      if (!pt.from || !pt.to) throw Error(pt.kind + ' missing endpoints');
      const r = pt.r!;
      if (pt.kind === 'rod') f.tube(paint, [pt.from, pt.to], r, near ? 10 : 6);
      else {
        const m = spanMat(pt.from, pt.to, 1),
          t = m.data;
        const length = hypot(t[4], t[5], t[6]);
        for (let i = 4; i < 7; i++) t[i] /= length;
        f.block(paint, zero, [r, length, r], near ? min(0.006, r * 0.14) : 0);
        pose(f.g, start, m);
      }
      return;
    }
    case 'glow':
    case 'box':
      panel(f, pt, paint, near);
      break;
    case 'prism':
      roof(f, paint, pt.size);
      break;
    case 'sphere':
      f.oval(paint, zero, pt.size, seg, near ? 10 : 5);
      break;
    case 'dome':
    case 'bag':
    case 'capsule': {
      const dome = pt.kind === 'dome',
        pill = pt.kind === 'capsule';
      const power = pt.kind === 'bag' ? 0.62 : 1;
      const steps = near ? 10 : 6;
      const rows: [number, number, number, number, number, number][] = [];
      for (let j = 0; j <= steps; j++) {
        const angle = PI * 0.5 * (dome ? j / steps : (2 * j) / steps - 1);
        const rad = max(0.001, spow(cos(angle), power));
        const h = spow(sin(angle), power) * (pill ? x : y);
        if (pill && 2 * j === steps) rows.push([-y / 2, x, x, 0, 0, 1]);
        rows.push([
          h + (pill ? ((j * 2 < steps ? -1 : 1) * y) / 2 : 0),
          x * rad,
          (pill ? x : z) * rad,
          0,
          0,
          power,
        ]);
      }
      f.loft(paint, rows, seg);
      break;
    }
    case 'ring': {
      const r = min(0.009, (z - x) * 0.23);
      f.lathe(
        paint,
        zero,
        1,
        [
          [-r, x + r],
          [-r, z - r],
          [0, z],
          [r, z - r],
          [r, x + r],
          [0, x],
        ],
        seg,
        false,
        true,
      );
      break;
    }
    case 'cyl':
    case 'cone': {
      const arc = pt.kind === 'cone' ? 0.027 : 1;
      const lip = min(y * 0.12, x * 0.08, z * 0.08, 0.018);
      f.loft(
        paint,
        near
          ? [
              [-y / 2, x - lip, z - lip],
              [-y / 2 + lip, x, z],
              [y / 2 - lip, x * arc, z * arc],
              [y / 2, (x - lip) * arc, (z - lip) * arc],
            ]
          : [
              [-y / 2, x, z],
              [y / 2, x * arc, z * arc],
            ],
        seg,
      );
      break;
    }
    default: {
      const unknown: never = pt.kind;
      throw Error('Unsupported primitive ' + unknown);
    }
  }
  pose(f.g, start, frame ?? trs(...pt.pos, ...pt.rot));
}

export function fabricate(id: string, result: EvalResult, near: boolean, keel = 0): Geo {
  if (result.errors.length) throw Error(id + ' ' + result.errors.join(', '));
  const f = new Supply(near);
  const rolling = id === 'rail_rolling_stock_kit' && result.parts.some((p) => p.id === 'wheel');
  for (const pt of result.parts) {
    // The track builder supplies sleepers and two steel heads all along the
    // siding. Fit a flanged pair to each axle, including the mirrored wheel.
    if (rolling && pt.slot === 'rail') continue;
    if (rolling && pt.id === 'wheel') {
      if (pt.pos[0] > 0) wheelset(f, pt.pos[2], pt.size[0], pt.pos[0] + pt.size[1] * 0.5);
      continue;
    }
    manufacture(f, pt, surfacePaint(id, pt));
  }
  if (keel > 0) {
    const x = result.aabb.max[0] * 0.97,
      z = result.aabb.max[2] * 0.88;
    f.loft(
      [0x342f2b, M.bulk],
      [
        [-keel, x * 0.84, z * 0.28, 0, 0, 0.52],
        [-keel * 0.65, x * 0.94, z * 0.73, 0, 0, 0.43],
        [0.09, x, z, 0, 0, 0.38],
      ],
      near ? 48 : 20,
    );
  }
  return f.g;
}

export function fabricatedModel(id: string, variant: string, result: EvalResult, keel = 0): Model {
  const { min: lo, max: hi } = result.aabb;
  return {
    key: 'blueprint/' + id + '/' + variant,
    detail: 18,
    radius: hypot(...hi.map((v, i) => max(Math.abs(lo[i]), Math.abs(v)))) + keel + 0.04,
    build: (near) => fabricate(id, result, near, keel),
  };
}

/** Separate the unit axes from scale, around an instance's local anchor. */
export function rigidFrame(m: ReturnType<typeof trs>, origin: V) {
  const frame = m.clone();
  const t = frame.data;
  t[12] -= origin[0];
  t[13] -= origin[1];
  t[14] -= origin[2];
  const size: V = [0, 0, 0];
  for (let col = 0; col < 3; col++) {
    const k = 4 * col;
    size[col] = hypot(t[k], t[k + 1], t[k + 2]);
    if (size[col] < 1e-6) throw Error('Zero-length structural part');
    for (let j = 0; j < 3; j++) t[k + j] /= size[col];
  }

  return { frame, size };
}
