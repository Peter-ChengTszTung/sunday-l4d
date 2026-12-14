import { portals, type Portal } from '../realism/docks';
import type { Link } from '../realism/actuation';
import { routes, landing, type Route } from '../realism/routes';
// Blueprint parts with an optional parametric surface in the same local
// envelope. Placement, palette inheritance and attachment names are the
// standard PropBlueprint contract. These parts are batched by Stock at two
// levels of detail rather than tessellated into every world chunk.
import type { Prop, PropType, SkinOverride } from '../../../shared/level';
import { ceilingUnder } from '../areas';
import { hash2, isIndoor, F } from '../../../shared/level';
import { TILE, STOREY } from '../../../shared/constants';
import { BLUEPRINTS, resolveSkin, type PrimPart, type PropBlueprint, type V3 } from './index';
import { faceOpenYaw } from './assembly';
import type { LookKit } from '../look-kit';
import type { FogSource } from '../atmo';
import { trs } from '../geo';
import { M, tint, type Paint, type Point, type V } from '../realism/forge';
import { Supply, graphite, iron, paper, chalk, rub } from '../realism/supply';
import { machined } from '../realism/workshop';
import type { Model, Stock } from '../realism/stock';

export type Slots = Record<string, number | string>;
export type Surface = (f: Construction) => void;
export interface Form extends PrimPart {
  kind: 'box';
  at: V3;
  size: V3;
  finish: Surface;
}
export interface SurfaceBlueprint extends PropBlueprint {
  parts: Form[];
  foliage?: boolean;
  current?: V;
  range?: number;
  detail: number;
}

export const form = (id: string, at: V3, size: V3, finish: Surface, rot?: V3): Form => ({
  id,
  at,
  size,
  finish,
  kind: 'box',
  color: '$body',
  rot,
});
export function spec(
  id: string,
  types: PropType[],
  slots: Slots,
  detail: number,
  ...parts: Form[]
): SurfaceBlueprint {
  return {
    id,
    types,
    detail,
    slots: { body: 0xb2b2a9, trim: 0x414543, accent: 0x9e5434, ...slots },
    parts,
    faceOpen: true,
  };
}
/** Small decorative stock placed at floor level by the room and district kits. */
export function ornament(
  id: string,
  w: number,
  h: number,
  d: number,
  detail: number,
  build: Surface,
) {
  return spec(id, [], {}, detail, form('detail', [0, h * 0.5, 0], [w, h, d], build));
}
/** Settle an irregular silhouette on its lowest point before placement. */
export function settle(f: Supply, base = 0) {
  const { pos } = f.g;
  let y = Infinity;
  for (let i = 1; i < pos.length; i += 3) y = Math.min(y, pos[i]);
  for (let i = 1; i < pos.length; i += 3) pos[i] += base - y;
}
// The body slot is selected per instance, everything else is determined by
// the profile. White is neutral. A secondary coat can age it locally.
export const coated = (k = 1): Paint => [tint(0xffffff, k), M.enamel];
export const glass = (color = 0x324444): Paint => [color, M.glass];
export const lit = (color: number): Paint => [color, M.lit];
export const glow = (color: number): Paint => [color, M.lamp];
export const alloy = (color: number): Paint => [color, M.alloy];
export const porcelain = (color: number): Paint => [color, M.ceramic];
export const timber = (color: number): Paint => [color, M.wood];
const { sin, cos, PI, max, hypot } = Math;
export class Construction extends Supply {
  constructor(
    near: boolean,
    readonly slots: Slots,
  ) {
    super(near);
  }
  colour(key: string) {
    const c = this.slots[key];
    if (typeof c !== 'number') throw Error('Expected colour for ' + key);
    return c;
  }
  text(key: string) {
    return String(this.slots[key]);
  }
  /** A set of small aluminium louvres over a dark recess. */
  vents(x: number, y: number, z: number, w: number, h: number, count: number, paint: Paint = iron) {
    this.block(rub, [x, y, z], [w, h, 0.011], 0.004);
    const n = this.near ? count : Math.min(4, count);
    for (let j = 0; j < n; j++) {
      const yy = y + h * ((j + 0.5) / n - 0.5);
      this.block(
        paint,
        [x, yy, z + 0.006],
        [w * 0.94, (h * 0.52) / n, 0.013],
        this.near ? 0.002 : 0,
      );
    }
  }
  dial(x: number, y: number, z: number, r: number, state: number, cream = false) {
    this.lathe(
      machined(0x9d9d98),
      [x, y, z],
      2,
      [
        [0, r],
        [0.015, r],
        [0.022, r * 0.86],
      ],
      this.n,
    );
    this.lathe(
      cream ? porcelain(0xb9b7a7) : graphite,
      [x, y, z],
      2,
      [
        [0.017, r * 0.81],
        [0.048, r * 0.79],
        [0.051, r * 0.73],
      ],
      this.n,
    );
    if (!this.near) return;
    this.tube(
      cream ? rub : chalk,
      [
        [x, y, z + 0.051],
        [x + r * 0.61 * cos(state), y + r * 0.61 * sin(state), z + 0.051],
      ],
      r * 0.084,
      6,
    );
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6;
      this.pin(
        iron,
        x + r * 1.203 * sin(a),
        y + r * 1.203 * cos(a),
        z + 0.002,
        r * (i % 3 ? 0.047 : 0.091),
      );
    }
  }
  // Twisted wire, tie or cord in space, perpendicular to local winding axis.
  coil(p: V, q: V, r: number, turns: number, paint: Paint, w: number) {
    const n = this.near ? Math.round(turns * 11) : Math.max(4, Math.round(turns * 2));
    const pts: V[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        a = t * turns * PI * 2;
      const k = this.near ? r : 0;
      pts.push([
        p[0] + (q[0] - p[0]) * t + cos(a) * k,
        p[1] + (q[1] - p[1]) * t,
        p[2] + (q[2] - p[2]) * t + sin(a) * k,
      ]);
    }
    this.tube(paint, pts, this.near ? w : r + w, this.near ? 6 : 5);
  }
  // Stamped asset plate and barcode. Frayed edges are in the paint shader.
  serial(x: number, y: number, z: number, color: Paint = paper(0xcfc3a4)) {
    if (!this.near) return;
    this.block(color, [x, y, z], [0.112, 0.052, 0.0015]);
    for (let j = 0; j < 21; j++) {
      this.block(
        graphite,
        [x - 0.043 + 0.0041 * j, y + 0.009, z + 0.001],
        [0.001 + Math.abs(sin(j * 12.86)) * 0.00189, 0.022, 0.00091],
      );
    }
    this.print(graphite, '04 78213', x, y - 0.013, z + 0.00091, 0.0081);
  }
}
export function surfaceModel(bp: SurfaceBlueprint, skin?: SkinOverride) {
  const inherited = BLUEPRINTS.get(bp.id);
  const slots = inherited
    ? { ...bp.slots, ...resolveSkin(inherited, skin).slots }
    : resolveSkin(bp, skin).slots;
  const label =
    typeof skin === 'object'
      ? Object.entries(skin)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, v]) => k + '-' + encodeURIComponent(String(v)))
          .join('-')
      : skin;
  const key = 'form/' + bp.id + (label ? '/' + label : '');
  const radius = bp.parts.reduce(
    (a, part) => max(a, hypot(...part.at) + 0.5 * hypot(...part.size)),
    0,
  );
  const build = (near: boolean) => {
    const f = new Construction(near, slots);
    for (const part of bp.parts) {
      const node = new Construction(near, slots);
      part.finish(node);
      const r = part.rot ?? [0, 0, 0],
        d = PI / 180;
      const [x, y, z] = part.at;
      // Detail generators use a floor pivot. at denotes envelope centre.
      f.put(node.g, [x, y - part.size[1] * 0.5, z], r[1] * d, r[0] * d, r[2] * d);
    }
    return f.g;
  };
  return {
    key,
    radius,
    detail: bp.detail,
    build,
    foliage: bp.foliage,
    current: bp.current,
    range: bp.range,
  } satisfies Model;
}

export type Placement = {
  /** A row of swings and a fallen climbing frame span several authored props. */
  neighbours?: readonly Prop[];
  /** Thin non-solid guys or fallen rails, extending between anchors. */
  spans?: { model: Model; lines: { a: Point; b: Point; r: number; color: number }[] };
  open?: (x: number, z: number) => boolean;
  kit?: LookKit;
  fog?: FogSource[];
  stock: Stock;
  p: Prop;
  area: string;
  chapter: string;
  floor?: number;
  berth?: Route;
  portal?: Portal;
  link?: (v: Link) => void;
  lamp?: readonly [number, number];
  /** Local jets, each aimed toward its second point. */
  jets?: [from: V, to: V, lift?: number, steam?: boolean][];
  /** A steady halo takes an intensity. Without one, the lamp flashes. */
  fixtures?: [center: V, diameter: number, color: number, intensity?: number][];
  height?: number;
  dressing?: string;
  x: number;
  y: number;
  z: number;
  len: number;
  wid: number;
  yaw: number;
  seed: number;
};
export function arrange(
  stock: Stock,
  p: Prop,
  area: string,
  open: (x: number, z: number) => boolean,
  chapter: string,
  dressing?: string,
): Placement {
  const x = (p.x + p.w * 0.5) * TILE,
    z = (p.z + p.d * 0.5) * TILE;
  const y = (p.lv ?? 0) * STOREY;
  const len = max(p.w, p.d) * TILE,
    wid = Math.min(p.w, p.d) * TILE;
  let yaw = p.rot ?? faceOpenYaw(p, open) + PI;
  // A single-tile test often finds both sides of a counter open.
  // Prefer the broad dining floor to the narrow staff passage.
  if (p.rot == null && p.type === 'counter' && p.w !== p.d) {
    const broad = p.w > p.d;
    const room = (s: number) => {
      let score = 0;
      for (let i = 0; i < max(p.w, p.d); i++)
        for (let j = 0; j < 5; j++) {
          const u = broad ? i : s < 0 ? -1 - j : p.w + j,
            v = !broad ? i : s < 0 ? -1 - j : p.d + j;
          if (!open(p.x + u, p.z + v)) break;
          score += j === 0 ? 6 : 1;
        }
      return score;
    };
    const gap = room(-1) - room(1);
    if (gap > 0) yaw = broad ? PI : -PI / 2;
    else if (gap < 0) yaw = broad ? 0 : PI / 2;
  }
  return {
    stock,
    p,
    open,
    area,
    chapter,
    dressing,
    x,
    y,
    z,
    len,
    wid,
    yaw,
    seed: hash2(p.x * 11 + 3, p.z * 13 + 5),
  };
}
export function furnish(
  place: Placement,
  bp: SurfaceBlueprint,
  colour: number,
  x = 0,
  z = 0,
  y = 0,
  yaw = 0,
  sx = 1,
  sy = 1,
  sz = 1,
  skin?: SkinOverride,
) {
  const a = place.yaw;
  const matrix = trs(
    place.x + x * cos(a) + z * sin(a),
    place.y + y,
    place.z + z * cos(a) - x * sin(a),
    0,
    a + yaw,
    0,
    sx,
    sy,
    sz,
  );
  place.stock.place(surfaceModel(bp, skin), matrix, colour);
}

export function paintFor(p: Prop, key = 'body') {
  const inherited = BLUEPRINTS.get(p.look ?? '');
  const slot = inherited ? resolveSkin(inherited, p.skin, p.color).slots[key] : undefined;
  return typeof slot === 'number' ? slot : p.color;
}

// A few original looks used a native longitudinal Z axis. Orient the
// local X span along the footprint even with an explicit legacy rotation.
export function along(a: Placement): Placement {
  const { p, yaw } = a;
  return p.w !== p.d && p.w > p.d !== Math.abs(Math.cos(yaw)) > 0.5
    ? { ...a, yaw: yaw + PI * 0.5 }
    : a;
}

import type { Ctx } from '../worldkit';
/** Resolve all map-dependent orientation and kit decisions once, using the
 * same storey grid for the renderer and the placement audit. */
export function placementFor(
  stock: Stock,
  { def, isWall, floorOf }: Pick<Ctx, 'def' | 'isWall' | 'floorOf'>,
  areaAt: (x: number, z: number, lv: number) => { name: string },
  caps: Float32Array,
) {
  const frames = portals({ def, floorOf });
  const gates = routes({ def, isWall });
  const overridePriority = def.areaOverrides?.slice().reverse();
  const canopies = def.decos.filter((d) => d.kind === 'canopy');
  const marketBays = def.decos.filter((d) => d.kind === 'awning');

  return (p: Prop) => {
    const T = TILE,
      cx = (p.x + p.w * 0.5) * T,
      cz = (p.z + p.d * 0.5) * T;
    // Safe rooms have neutral wall styles but still participate in the
    // furnishings of the surrounding business.
    const ux = Math.floor(cx / T),
      uz = Math.floor(cz / T);
    const style = overridePriority?.find(
      (o) => o.lv === (p.lv ?? 0) && ux >= o.x0 && ux <= o.x1 && uz >= o.z0 && uz <= o.z1,
    );
    const place = arrange(
      stock,
      p,
      style?.style ?? areaAt(ux, uz, p.lv ?? 0).name,
      (x, z) => !isWall(x, z, p.lv ?? 0),
      def.id,
      p.type === 'counter' &&
        marketBays.some(
          (d) => d.x === cx && d.z === cz && (p.lv ?? 0) === Math.floor((d.y + 0.01) / STOREY),
        )
        ? style?.dressing === 'boardwalk'
          ? 'kiosk'
          : 'market'
        : style?.dressing,
    );
    place.neighbours = def.props;
    if (p.type === 'barrier' || p.type === 'pallet')
      place.berth = gates.find((r) => landing(r, cx, place.y, cz));
    if (p.look === 'crane') place.portal = frames.get(p);
    place.floor = floorOf(ux, uz, p.lv ?? 0);
    if (p.type === 'tank' && !p.look && p.w === p.d) {
      // Keep the whole vessel beneath a lab slab, including when
      // only its outer rim falls under an upstairs room.
      const lv = p.lv ?? 0;
      for (let z = p.z; z < p.z + p.d; z++)
        for (let x = p.x; x < p.x + p.w; x++) {
          const floor = floorOf(x, z, lv);
          if (floor === F.NONE) continue;
          const above = ((lv + 1) * def.H + z) * def.W + x;
          if (isIndoor(floor) || (lv + 1 < def.levels && !def.air[above])) place.height = STOREY;
        }
    }
    if (p.look === 'curtain_glass' && isIndoor(place.floor)) {
      place.height = ceilingUnder(caps[((p.lv ?? 0) * def.H + uz) * def.W + ux]);
    }
    if (p.type === 'pillar') {
      const cover = canopies.find(
        (d) =>
          d.y > place.y + 1 &&
          cx >= Math.min(d.x, d.x1 ?? d.x) &&
          cx <= Math.max(d.x, d.x1 ?? d.x) &&
          cz >= Math.min(d.z, d.z1 ?? d.z) &&
          cz <= Math.max(d.z, d.z1 ?? d.z),
      );
      const index = ((p.lv ?? 0) * def.H + uz) * def.W + ux;
      const top = isIndoor(place.floor) ? ceilingUnder(caps[index]) : 0;
      // Just through a suspended slab, still below the walkable surface.
      place.height = cover ? cover.y - place.y + 0.022 : Math.min(top || STOREY, STOREY - 0.016);
    }
    // Paired consoles use the arcade's original -Z face convention.
    if (place.dressing === 'arcade' && p.type === 'terminal' && !p.look)
      place.yaw = (p.rot ?? 0) + Math.PI;

    return place;
  };
}
