// Set dressing: deterministic, purely decorative clutter scattered over a
// chapter (street furniture, ward trolleys, mall kiosks, yard junk, forest
// floor, wall posters and scribbles). Nothing here collides or blocks sight:
// `solid`/`opaque` are never touched. Everything is written straight into the
// per-chunk prop batches, so it costs no extra draw calls.
import { TILE, CEIL_H, STOREY } from '../../../shared/constants';
import { F, WALL, isIndoor, hash2 } from '../../../shared/level';
import { type Geo, box, sphere, cylinder } from '../geo';
import { type Batch, rgb, type V3 } from './gfx';
import { type Ctx, CHUNK, newGeo, quad, storeyOfY } from '../worldkit';
import type { GlowSpot } from './atmo';
import { closedStoreys } from '../closed-storeys';
import { wallCaps, ceilingUnder, buildings, openSkyMap } from '../areas';
import { dressAreaStyleZones } from '../dressing/index';

const T = TILE,
  HP = Math.PI / 2;
/** The unsalted hash: `dressStorey` shadows `hash2` with a per-storey one, but arch.ts's facade hashes must be mirrored exactly. */
const H2 = hash2;
/** Overall amount of clutter. 1 = shipped look; lower it to thin every kit at once. */
const DENSITY = 1;

export interface DressStats {
  items: number;
  wall: number;
  scatter: number;
  tris: number;
  trisItems: number;
  trisScatter: number;
  trisWall: number;
  ms: number;
}

// ------------------------------------------------------------- primitives
interface Tpl {
  g: Geo;
  ex: number;
  ey: number;
  ez: number;
}
const tpl = (g: Geo, ex: number, ey: number, ez: number): Tpl => ({ g, ex, ey, ez });
const BOX = tpl(box(), 0.5, 0.5, 0.5),
  CYL = tpl(cylinder(7), 1, 0.5, 1),
  TAPER = tpl(cylinder(7, 1, 0.72), 1, 0.5, 1);
const CONE = tpl(cylinder(7, 0, 1), 1, 0.5, 1),
  BALL = tpl(sphere(6, 3), 1, 1, 1),
  DOME = tpl(sphere(7, 2, HP), 1, 1, 1);
// Cheaper versions for thin poles and pebble-sized blobs.
const CYL_S = tpl(cylinder(5), 1, 0.5, 1),
  BALL_S = tpl(sphere(5, 2), 1, 1, 1);
/** A grass blade: three flat-shaded sides rising to a point, no base (it stands on the ground). */
const BLADE = ((): Tpl => {
  const g = newGeo(),
    p = [
      [1, 0, 0],
      [-0.5, 0, 0.87],
      [-0.5, 0, -0.87],
    ];
  for (let i = 0; i < 3; i++) {
    const a = p[i],
      b = p[(i + 1) % 3],
      nx = (a[0] + b[0]) / 2,
      nz = (a[2] + b[2]) / 2,
      l = Math.hypot(nx, 0.25, nz);
    g.pos.push(b[0], 0, b[2], a[0], 0, a[2], 0, 1, 0);
    for (let k = 0; k < 3; k++) g.nor.push(nx / l, 0.25 / l, nz / l);
    g.idx.push(i * 3, i * 3 + 1, i * 3 + 2);
  }
  return tpl(g, 1, 0.5, 1);
})();

// Hint districts read from the chapter's floor labels.
const HINT = {
  NONE: 0,
  ARCADE: 1,
  TOYS: 2,
  GIFT: 3,
  FOOD: 4,
  SCHOOL: 5,
  BOOKS: 6,
  OFFICE: 7,
  PARKING: 8,
  LAUNDRY: 9,
  PLANT_AQ: 10,
  ALLEY: 11,
  PAVILION: 12,
} as const;
const HINTS: [RegExp, number, number, number?][] = [
  [/PARKING|RAMP UP|PAY STATION|PARK & RIDE|AMBULANCE|BUS LOOP|FUEL POINT/, HINT.PARKING, 11],
  [/PLANT WING|CHILLER|FILTER GANTRY|BILGE PUMP|TOUCH-?POOL/, HINT.PLANT_AQ, 10, 6],
  [/FREIGHT SIDING/, HINT.PLANT_AQ, 24, 6],
  [/NAP PAVILION|NAP MEZZANINE|DORMITORY/, HINT.PAVILION, 45, 6],
  [/BACK ALLEY|UNDERPASS/, HINT.ALLEY, 10, 6],
  [/OFFICE|YARDMASTER|SECURITY|DESK|CONTROL|TICKETS|INFORMATION|RANGER/, HINT.OFFICE, 6],
  [/TICKET HALL|WINCH CABIN|LIFEGUARD STATION/, HINT.OFFICE, 6, 6],
  [/MONORAIL TICKET BOOTH/, HINT.OFFICE, 6, 6],
  [/LIBRARY|SHHH|RECORDS|CLASS /, HINT.BOOKS, 8],
  [
    /FOOD COURT|NOODLE|TACO|BUBBLE TEA|PRETZEL|SUSHI|PIZZA|DINER|SOUP|BREAK ROOM|MART|TAKE A PIE/,
    HINT.FOOD,
    7,
  ],
  [/TAFFY|ICE CREAM/, HINT.FOOD, 7, 6],
  [/WAFFLE HOUSE|COTTON CANDY/, HINT.FOOD, 9, 6],
  [/GYM|ELEMENTARY|ASSEMBLY|SWINGS|JUNGLE/, HINT.SCHOOL, 8],
  [/LAUNDR|SUDS|LINEN/, HINT.LAUNDRY, 6],
  [/BATHHOUSE/, HINT.LAUNDRY, 6, 6],
  [/GIFT|GET WELL/, HINT.GIFT, 5],
  [/TOYS|PLUSH/, HINT.TOYS, 7],
  [/PHOTOBOOTH|POSTCARD|SURF/, HINT.TOYS, 7, 6],
  [/SNOOZE PLUSHIES|SOUVENIR EMPORIUM/, HINT.TOYS, 9, 6],
  [/ARCADE|INSERT COIN/, HINT.ARCADE, 7],
  [/CANDY ARCADE/, HINT.ARCADE, 9, 6],
];

/** Signature rooms: named rooms dressed with their own set pieces (see `SIG_RULES` in buildDressing). */
const SG = {
  PIZZA: 1,
  LAUNDRY: 2,
  DINER: 3,
  GARAGE: 4,
  MARKET: 5,
  WAIT: 6,
  LOBBY: 7,
  CLINIC: 8,
  POD: 9,
  CINE: 10,
  TOYS: 11,
  FISH: 12,
  MIX: 13,
  LABS: 14,
  SAWYARD: 15,
  SAWMILL: 16,
  ARCADE_BW: 17,
  AQUA_HALL: 18,
  CHILLER: 19,
  SURF_SHOP: 20,
  TAFFY_SHOP: 21,
  MIRROR_H: 22,
  HAUNTED_H: 23,
  WARDROBE: 24,
  PAVILION: 25,
} as const;

const PASTEL = [0xff8fa3, 0x74c0fc, 0xffd43b, 0x8ce99a, 0xb197fc, 0xffa94d, 0x66d9e8, 0xf783ac];
const DARK = 0x2b2540,
  STEEL = 0x8f93a8,
  CREAM = 0xfff1e0,
  WOODC = 0xb5894f,
  PAPER = 0xfffaf0;

export function buildDressing(
  ctx: Ctx,
  batchFor: (x: number, z: number) => Batch,
  glows: Geo[],
  glowSpots: GlowSpot[],
): DressStats {
  const t0 = performance.now();
  const { def, W, H, L: LV } = ctx,
    { levels, WH, wall: SW, top: STOP } = ctx.S;
  // How high the walls let each room's ceiling be (areas.ts; arch.ts hangs the ceilings from the same numbers). Read with
  // every side door shut, so a burst room's door and its look-alikes are the same wall to it.
  const closedS = closedStoreys(ctx).S;
  const caps = wallCaps(def, closedS);
  const openSky = openSkyMap(def, closedS);
  const chap = Number(def.id.replace(/\D/g, '')) || 1;
  const stats: DressStats = {
    items: 0,
    wall: 0,
    scatter: 0,
    tris: 0,
    trisItems: 0,
    trisScatter: 0,
    trisWall: 0,
    ms: 0,
  };
  let triCount = 0; // running total, for the per-category split in `stats`

  // ---------------------------------------------------------------- emitter
  const chunkGeo = new Map<number, { s: Geo; h: Geo; x: number; z: number }>();
  let S: Geo = newGeo(),
    HULL: Geo = newGeo();
  const glow = newGeo();
  let ox = 0,
    oy = 0,
    oz = 0,
    ca = 1,
    sa = 0,
    seedA = 0,
    seedB = 0;
  // Props whose look fills its footprint right to the edge (proplooks.ts: a café table's stools, a soup range, an
  // ambulance, a sleep pod): nothing is dressed within a metre of one, or it stands in the model. [x0, z0, x1, z1, storey], metres.
  const FULL_LOOKS = new Set<string>([
    'table',
    'souppot',
    'ambulance',
    'pod',
    'sofa',
    'coffee',
    'mannequin',
    'glass',
    'sleeper',
    'bedframes',
    'mattress',
    'limo',
    'loco',
    'boxcar',
    'pillows',
    'logs',
    'towtruck',
    'forklift',
    'chopper',
    'beachhut',
    'bell',
    'redbutton',
    'telescope',
    'shipbell',
  ]);
  const CH6_FULL_LOOKS = new Set<string>([
    'float',
    'lifeguard',
    'bilgepump',
    'stilt',
    'tankreef',
    'carousel',
    'mirror',
    'ferris',
    'highstriker',
    'tanker13',
    'monorail',
    'snoozle',
    'guideway',
  ]);
  const keepClear = ctx.L.def.props
    .filter((p) => p.look && (FULL_LOOKS.has(p.look) || (chap === 6 && CH6_FULL_LOOKS.has(p.look))))
    .map((p) => [p.x * T, p.z * T, (p.x + p.w) * T, (p.z + p.d) * T, p.lv ?? 0]);
  /** The item being placed is too near one of those: its parts are dropped (`prim`). */
  let veto = false;
  /** Start an item at world metres (x, z), rotated `yaw` about Y (local +Z maps to (sin yaw, cos yaw)). */
  const begin0 = (x: number, z: number, yaw: number, y = 0, seed = 0): void => {
    const slv = Math.round(y / STOREY);
    veto = keepClear.some(
      ([x0, z0, x1, z1, lv]) => lv === slv && x > x0 - 1 && x < x1 + 1 && z > z0 - 1 && z < z1 + 1,
    );
    const cx = Math.floor(x / (CHUNK * T)),
      cz = Math.floor(z / (CHUNK * T)),
      k = cz * 1000 + cx;
    let c = chunkGeo.get(k);
    if (!c) {
      c = { s: newGeo(), h: newGeo(), x, z };
      chunkGeo.set(k, c);
    }
    S = c.s;
    HULL = c.h;
    ox = x;
    oy = y;
    oz = z;
    ca = Math.cos(yaw);
    sa = Math.sin(yaw);
    seedA = Math.round(x * 37) + 11 + seed;
    seedB = Math.round(z * 53) + 5;
  };
  /** The item's own random numbers. */
  const R = (k: number): number => hash2(seedA + k * 131, seedB + k * 71);
  const pick = <V>(r: number, a: readonly V[]): V =>
    a[Math.min(a.length - 1, Math.floor(r * a.length))];

  /** Tops of the parts built so far for the item being placed (reset when the placement changes), for `prim`. */
  const itemTops: { y: number; x0: number; x1: number; z0: number; z1: number }[] = [];
  let itemKey = '';
  /** One primitive in item space. `o`: 0 = no ink, 1 = box hull, 2 = smooth hull. */
  function prim(
    tp: Tpl,
    color: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    o = 1,
    rx = 0,
    ry = 0,
    rz = 0,
    into: Geo = S,
  ): void {
    if (veto) return;
    let m00 = 1,
      m01 = 0,
      m02 = 0,
      m10 = 0,
      m11 = 1,
      m12 = 0,
      m20 = 0,
      m21 = 0,
      m22 = 1;
    if (rx || ry || rz) {
      const cx = Math.cos(rx),
        sxx = Math.sin(rx),
        cy = Math.cos(ry),
        syy = Math.sin(ry),
        cz = Math.cos(rz),
        szz = Math.sin(rz);
      m00 = cy * cz;
      m01 = -cy * szz;
      m02 = syy;
      m10 = cx * szz + sxx * syy * cz;
      m11 = cx * cz - sxx * syy * szz;
      m12 = -sxx * cy;
      m20 = sxx * szz - cx * syy * cz;
      m21 = sxx * cz + cx * syy * szz;
      m22 = cx * cy;
    }
    const a00 = ca * m00 + sa * m20,
      a01 = ca * m01 + sa * m21,
      a02 = ca * m02 + sa * m22;
    const a20 = -sa * m00 + ca * m20,
      a21 = -sa * m01 + ca * m21,
      a22 = -sa * m02 + ca * m22;
    const tx = ox + ca * x + sa * z,
      ty = oy + y,
      tz = oz - sa * x + ca * z;
    const P = tp.g.pos,
      N = tp.g.nor,
      I = tp.g.idx,
      n = P.length / 3,
      base = into.pos.length / 3;
    const cr = ((color >> 16) & 255) / 255,
      cg = ((color >> 8) & 255) / 255,
      cb = (color & 255) / 255;
    const hull = o && into === S ? HULL : null,
      hb = hull ? hull.pos.length / 3 : 0;
    const t = Math.max(0.007, Math.min(0.02, Math.min(sx * tp.ex, sy * tp.ey, sz * tp.ez) * 0.22));
    const kx = 1 + t / (sx * tp.ex),
      ky = 1 + t / (sy * tp.ey),
      kz = 1 + t / (sz * tp.ez);
    const key = `${ox},${oy},${oz},${ca}`;
    if (key !== itemKey) {
      itemKey = key;
      itemTops.length = 0;
    }
    let topY = -Infinity,
      bx0 = Infinity,
      bx1 = -Infinity,
      bz0 = Infinity,
      bz1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const px = P[i * 3] * sx,
        py = P[i * 3 + 1] * sy,
        pz = P[i * 3 + 2] * sz;
      const wx = a00 * px + a01 * py + a02 * pz + tx,
        wy = m10 * px + m11 * py + m12 * pz + ty,
        wz = a20 * px + a21 * py + a22 * pz + tz;
      const qx = N[i * 3] / sx,
        qy = N[i * 3 + 1] / sy,
        qz = N[i * 3 + 2] / sz;
      let nx = a00 * qx + a01 * qy + a02 * qz,
        ny = m10 * qx + m11 * qy + m12 * qz,
        nz = a20 * qx + a21 * qy + a22 * qz;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      into.pos.push(wx, wy, wz);
      into.nor.push(nx, ny, nz);
      into.col.push(cr, cg, cb);
      topY = Math.max(topY, wy);
      bx0 = Math.min(bx0, wx);
      bx1 = Math.max(bx1, wx);
      bz0 = Math.min(bz0, wz);
      bz1 = Math.max(bz1, wz);
      if (hull) {
        let qx2: number, qy2: number, qz2: number;
        if (o === 1) {
          const hx = px * kx,
            hy = py * ky,
            hz = pz * kz;
          qx2 = a00 * hx + a01 * hy + a02 * hz + tx;
          qy2 = m10 * hx + m11 * hy + m12 * hz + ty;
          qz2 = a20 * hx + a21 * hy + a22 * hz + tz;
        } else {
          qx2 = wx + nx * t;
          qy2 = wy + ny * t;
          qz2 = wz + nz * t;
        }
        // An outline's underside that lands within a centimetre of what the part stands on (a floor, or the top
        // of a part of the same item under it: a bottle on its cooler) flickers with it, a dark ring round the
        // part: sink it 1.5 cm into that surface. Its sides still draw the ring.
        if (qy2 < wy) {
          const fy = Math.round(qy2 / STOREY) * STOREY;
          if (Math.abs(qy2 - fy) < 0.012) qy2 = fy - 0.015;
          else
            for (const u of itemTops)
              if (
                Math.abs(qy2 - u.y) < 0.012 &&
                qx2 > u.x0 - 0.05 &&
                qx2 < u.x1 + 0.05 &&
                qz2 > u.z0 - 0.05 &&
                qz2 < u.z1 + 0.05
              ) {
                qy2 = u.y - 0.015;
                break;
              }
        }
        hull.pos.push(qx2, qy2, qz2);
        hull.nor.push(nx, ny, nz);
      }
    }
    for (let i = 0; i < I.length; i++) into.idx.push(base + I[i]);
    if (into === S) itemTops.push({ y: topY, x0: bx0, x1: bx1, z0: bz0, z1: bz1 });
    triCount += (I.length / 3) * (hull ? 2 : 1);
    if (hull) for (let i = 0; i < I.length; i++) hull.idx.push(hb + I[i]);
  }
  // Shorthands. All take the centre of the primitive except D (dome), which takes its base.
  const B = (
    c: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    o = 1,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => prim(BOX, c, x, y, z, sx, sy, sz, o, rx, ry, rz);
  const C = (
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    o = 2,
    rx = 0,
    rz = 0,
  ) => prim(r < 0.09 ? CYL_S : CYL, c, x, y, z, r, h, r, o, rx, 0, rz);
  const TP = (c: number, x: number, y: number, z: number, r: number, h: number, o = 2) =>
    prim(TAPER, c, x, y, z, r, h, r, o);
  const K = (
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    o = 2,
    rx = 0,
    rz = 0,
  ) => prim(CONE, c, x, y, z, r, h, r, o, rx, 0, rz);
  const SP = (c: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, o = 2) =>
    prim(sx < 0.12 ? BALL_S : BALL, c, x, y, z, sx, sy, sz, o);
  const D = (c: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, o = 2) =>
    prim(DOME, c, x, y, z, sx, sy, sz, o);
  const G = (c: number, x: number, z: number, r: number, h: number, rx = 0, rz = 0) =>
    prim(BLADE, c, x, 0, z, r, h, r, 0, rx, 0, rz);
  /** Unlit, unfogged bright bit (screens, flames). */
  const GL = (
    c: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rx = 0,
  ) => prim(BOX, c, x, y, z, sx, sy, sz, 0, rx, 0, 0, glow);
  /**
   * Flat sheet on the ground (paper, leaf, card), optionally with an ink rim. Piles overlap, so each sheet
   * lies a few mm above the last (3 layers, 5 mm apart, rims 16 mm under their sheet, so no sheet or rim is
   * within 5 mm of another): at one height they flickered where they crossed.
   */
  let sheetLayer = 0;
  function sheet(
    c: number,
    x: number,
    z: number,
    w: number,
    d: number,
    rot: number,
    rim = true,
    y0 = 0.03,
  ): void {
    const y = y0 + (sheetLayer++ % 3) * 0.005;
    const cr = Math.cos(rot),
      sr = Math.sin(rot);
    const put = (col: V3, hw: number, hd: number, yy: number) => {
      const p: number[] = [];
      for (const [u, v] of [
        [-hw, -hd],
        [-hw, hd],
        [hw, hd],
        [hw, -hd],
      ]) {
        const lx = x + u * cr + v * sr,
          lz = z - u * sr + v * cr;
        p.push(ox + ca * lx + sa * lz, oy + yy, oz - sa * lx + ca * lz);
      }
      quad(S, col, [0, 1, 0], p);
    };
    if (rim) put(rgb(0x1a1226), w / 2 + 0.018, d / 2 + 0.018, y - 0.016);
    triCount += rim ? 4 : 2;
    put(rgb(c), w / 2, d / 2, y);
  }

  // ------------------------------------------------------------------ items
  interface Item {
    d: number;
    h: number;
    f: (r: number) => void;
  }
  const it = (d: number, h: number, f: (r: number) => void): Item => ({ d, h, f });

  // ---- street
  const hydrant = it(0.42, 0.75, (r) => {
    const c = r < 0.6 ? 0xe8413c : 0xffc94a;
    C(c, 0, 0.29, 0, 0.14, 0.58);
    D(c, 0, 0.56, 0, 0.15, 0.13, 0.15, 0);
    C(c, 0, 0.36, 0, 0.065, 0.44, 0, 0, HP);
    B(0xe8e6f2, 0, 0.72, 0, 0.07, 0.07, 0.07, 0);
  });
  const bollard = it(0.3, 0.92, () => {
    C(0x3a3654, 0, 0.42, 0, 0.1, 0.84);
    D(0x3a3654, 0, 0.84, 0, 0.1, 0.07, 0.1, 0);
    C(0xffd43b, 0, 0.6, 0, 0.106, 0.12, 0);
  });
  const bin = it(0.62, 0.95, (r) => {
    TP(pick(r, [0x3f9f7b, 0x5a6ea8, 0x8f6fb0]), 0, 0.42, 0, 0.27, 0.84);
    C(DARK, 0, 0.87, 0, 0.29, 0.07, 0);
    if (R(1) < 0.4) {
      SP(0x3b3558, 0.44, 0.2, 0.04, 0.25, 0.21, 0.23);
      B(0x3b3558, 0.44, 0.42, 0.04, 0.08, 0.08, 0.08, 0);
    } else {
      SP(CREAM, 0.05, 0.92, 0, 0.15, 0.08, 0.13, 0);
      B(0xff8fa3, -0.08, 0.95, 0.05, 0.12, 0.07, 0.1, 0, 0.3, 0.5);
    }
  });
  const bags = it(0.6, 0.5, (r) => {
    SP(0x3b3558, -0.2, 0.22, 0, 0.28, 0.23, 0.25);
    SP(0x4a4470, 0.25, 0.18, 0.06, 0.24, 0.19, 0.22);
    B(0x3b3558, -0.2, 0.46, 0, 0.08, 0.08, 0.08, 0);
    if (r < 0.3) SP(0x3b3558, 0.02, 0.5, -0.02, 0.2, 0.17, 0.19, 0);
  });
  const newsbox = it(0.45, 1.05, (r) => {
    const c = pick(r, [0x3f7cc4, 0xe8413c, 0xffc94a, 0x4fa36a]);
    B(c, 0, 0.6, 0, 0.46, 0.8, 0.4);
    B(DARK, 0, 0.1, 0, 0.36, 0.2, 0.3, 0);
    B(0xbfe6ff, 0, 0.72, 0.205, 0.34, 0.34, 0.02, 0);
    B(PAPER, 0, 0.66, 0.21, 0.24, 0.16, 0.02, 0);
    B(CREAM, 0, 1.03, 0, 0.4, 0.06, 0.3, 0);
  });
  const cone = it(0.36, 0.55, (r) => {
    const tip = r < 0.18;
    B(0xff8a3c, 0, 0.025, 0, 0.34, 0.05, 0.34);
    if (tip) {
      K(0xff8a3c, 0.3, 0.14, 0.1, 0.13, 0.5, 2, 0, -HP * 1.05);
    } else {
      K(0xff8a3c, 0, 0.3, 0, 0.13, 0.5);
      C(PAPER, 0, 0.3, 0, 0.075, 0.09, 0);
    }
  });
  const meter = it(0.26, 1.3, (r) => {
    C(0x54506e, 0, 0.5, 0, 0.035, 1.0);
    B(0x6f7f9a, 0, 1.13, 0, 0.17, 0.28, 0.13);
    D(0x6f7f9a, 0, 1.27, 0, 0.085, 0.07, 0.065, 0);
    B(r < 0.5 ? 0xff4d5e : 0x8ce99a, 0, 1.17, 0.07, 0.1, 0.07, 0.01, 0);
  });
  const sign = it(0.2, 2.5, (r) => {
    C(0x54506e, 0, 1.2, 0, 0.03, 2.4);
    if (r < 0.35) {
      B(0xffd43b, 0, 2.15, 0.03, 0.44, 0.44, 0.03, 1, 0, 0, Math.PI / 4);
      B(DARK, 0, 2.15, 0.05, 0.05, 0.2, 0.01, 0);
    } else if (r < 0.7) {
      C(0xe8413c, 0, 2.15, 0.03, 0.24, 0.03, 2, HP);
      B(PAPER, 0, 2.15, 0.05, 0.3, 0.07, 0.01, 0);
    } else {
      B(0x3f7cc4, 0, 2.15, 0.03, 0.42, 0.52, 0.03);
      B(PAPER, 0, 2.2, 0.05, 0.14, 0.26, 0.01, 0);
      B(PAPER, 0, 2.0, 0.05, 0.26, 0.05, 0.01, 0);
    }
  });
  const bike = it(0.34, 1.0, (r) => {
    const c = pick(r, PASTEL),
      lean = 0.16;
    B(STEEL, -0.75, 0.42, -0.02, 0.05, 0.84, 0.05, 0); // rack post
    for (const s of [-1, 1]) C(DARK, s * 0.48, 0.33, 0, 0.33, 0.045, 2, HP + lean);
    B(c, -0.14, 0.56, -0.04, 0.72, 0.06, 0.05, 0, 0, 0, 0.62);
    B(c, 0.2, 0.56, -0.04, 0.62, 0.06, 0.05, 0, 0, 0, -0.72);
    B(DARK, -0.36, 0.86, -0.08, 0.24, 0.06, 0.12, 0);
    B(DARK, 0.42, 0.94, -0.09, 0.06, 0.06, 0.46, 0);
  });
  const planter = it(0.55, 0.85, (r) => {
    B(r < 0.5 ? 0xa9a6ba : 0xb5894f, 0, 0.22, 0, 1.0, 0.44, 0.5);
    SP(0x4f9f62, -0.2, 0.58, 0, 0.3, 0.22, 0.24);
    SP(0x5fbb72, 0.24, 0.55, 0.02, 0.26, 0.19, 0.22, 0);
    for (let i = 0; i < 3; i++)
      B(
        pick(R(i + 2), [0xff8fa3, 0xffd43b, 0xfff1e0]),
        -0.3 + i * 0.28,
        0.76 - (i % 2) * 0.05,
        0.08,
        0.09,
        0.09,
        0.09,
        0,
        0.5,
        i,
      );
  });
  const boxes = it(0.62, 0.8, (r) => {
    B(0xc8a06a, -0.2, 0.22, 0, 0.56, 0.44, 0.5, 1, 0, r * 0.4);
    B(0xfff1c9, -0.2, 0.445, 0, 0.1, 0.01, 0.5, 0, 0, r * 0.4);
    B(0xb98d57, 0.36, 0.15, 0.04, 0.4, 0.3, 0.38, 1, 0, -r);
    if (r < 0.6) B(0xd4ae78, -0.16, 0.6, 0, 0.4, 0.3, 0.36, 1, 0, r * 2);
  });
  const sawhorse = it(0.4, 0.95, () => {
    for (let i = 0; i < 4; i++)
      B(i % 2 ? PAPER : 0xff8a3c, -0.525 + i * 0.35, 0.78, 0, 0.35, 0.2, 0.05, 0);
    B(DARK, 0, 0.78, -0.01, 1.42, 0.22, 0.04);
    for (const s of [-1, 1])
      for (const q of [-1, 1]) B(0x54506e, s * 0.55, 0.38, q * 0.13, 0.05, 0.78, 0.05, 0, q * 0.3);
  });
  const umbrella = it(0.8, 0.6, (r) => {
    const c = pick(r, [0xff7ac8, 0x5ff0e0, 0xffd45e, 0x9d8cff, 0xe8413c]);
    K(c, 0, 0.3, 0, 0.4, 0.26, 2, 0, 1.9);
    C(DARK, 0.2, 0.23, 0, 0.014, 0.66, 0, 0, 1.9);
    B(DARK, 0.5, 0.12, 0, 0.04, 0.1, 0.04, 0);
  });
  const cardboard = it(0.7, 0.1, (r) => {
    B(0xc8a06a, 0, 0.02, 0, 0.9, 0.035, 0.6, 1, 0, r * 3);
    B(0xb98d57, 0.1, 0.055, 0.05, 0.6, 0.03, 0.45, 0, 0, r * 5);
  });
  const scooter = it(0.3, 1.0, (r) => {
    const c = pick(r, PASTEL);
    B(c, 0, 0.12, 0, 0.7, 0.05, 0.14);
    for (const s of [-1, 1]) C(DARK, s * 0.36, 0.09, 0, 0.09, 0.05, 0, HP);
    C(STEEL, 0.34, 0.52, -0.05, 0.022, 0.86, 0, -0.12);
    B(DARK, 0.34, 0.95, -0.1, 0.05, 0.05, 0.4, 0);
  });
  const postbox = it(0.5, 1.15, () => {
    B(0x3f7cc4, 0, 0.6, 0, 0.5, 0.8, 0.45);
    C(0x3f7cc4, 0, 1.0, 0, 0.225, 0.5, 2, 0, HP);
    B(DARK, 0, 0.9, 0.23, 0.36, 0.05, 0.02, 0);
    B(PAPER, 0, 0.6, 0.23, 0.26, 0.16, 0.02, 0);
    for (const s of [-1, 1]) B(0x2b2540, s * 0.19, 0.1, 0, 0.07, 0.2, 0.36, 0);
  });
  const vending = it(0.72, 1.95, (r) => {
    const c = pick(r, [0xe8413c, 0x3f7cc4, 0x39c5bb, 0xff7ac8]);
    B(c, 0, 0.98, 0, 0.92, 1.92, 0.7);
    B(DARK, 0, 0.07, 0, 0.94, 0.14, 0.72, 0);
    GL(0xd8f6ff, -0.1, 1.25, 0.352, 0.56, 1.0, 0.01);
    B(DARK, 0.33, 1.2, 0.355, 0.1, 0.5, 0.01, 0);
    B(DARK, -0.1, 0.36, 0.355, 0.5, 0.16, 0.01, 0);
    for (let j = 0; j < 3; j++)
      B(pick(R(j), PASTEL), -0.1, 0.95 + j * 0.3, 0.36, 0.48, 0.14, 0.01, 0);
    glowSpots.push({
      x: ox + sa * 0.5,
      y: oy + 1.3,
      z: oz + ca * 0.5,
      size: 1.1,
      color: 0xbfeaff,
      k: 0.3,
    });
  });
  const aboard = it(0.5, 0.95, (r) => {
    const c = r < 0.5 ? 0x3a3654 : 0xffd43b;
    for (const s of [-1, 1]) B(c, 0, 0.45, s * 0.14, 0.55, 0.92, 0.04, 1, s * 0.3);
    B(r < 0.5 ? PAPER : DARK, 0, 0.62, 0.2, 0.36, 0.05, 0.01, 0, 0.3);
    B(r < 0.5 ? 0xff8fa3 : DARK, 0, 0.45, 0.25, 0.26, 0.05, 0.01, 0, 0.3);
  });
  const bottleCrate = it(0.5, 0.5, (r) => {
    B(pick(r, [0xe8413c, 0x3f7cc4, 0xffc94a]), 0, 0.16, 0, 0.6, 0.32, 0.44);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++)
        if (R(i * 2 + j) < 0.6)
          C(i % 2 ? 0x4fa36a : 0x8a5a3c, -0.19 + i * 0.19, 0.36, -0.1 + j * 0.2, 0.05, 0.22, 0);
  });
  const wheelie = it(0.62, 1.1, (r) => {
    const c = pick(r, [0x4fa36a, 0x3f7cc4, 0x54506e]);
    B(c, 0, 0.5, 0, 0.55, 0.9, 0.56);
    B(c, 0, 0.99, 0.02, 0.6, 0.07, 0.64, 1, R(1) < 0.3 ? -0.5 : 0);
    for (const s of [-1, 1]) B(DARK, s * 0.28, 0.1, -0.2, 0.06, 0.2, 0.2, 0);
  });

  // ---- hospital
  const gurney = it(0.8, 0.95, (r) => {
    B(STEEL, 0, 0.56, 0, 1.75, 0.06, 0.66);
    B(0xe8e6f2, 0, 0.66, 0, 1.7, 0.14, 0.62);
    B(PAPER, -0.62, 0.77, 0, 0.36, 0.1, 0.44, 0);
    B(pick(r, [0x74c0fc, 0x8ce99a, 0xa5d8ff]), 0.3, 0.75, 0, 1.0, 0.05, 0.64, 0);
    for (const s of [-1, 1]) {
      B(STEEL, s * 0.7, 0.3, 0, 0.05, 0.5, 0.56, 0);
      B(DARK, s * 0.7, 0.05, 0, 0.1, 0.1, 0.6, 0);
    }
  });
  const wheelchair = it(0.62, 0.95, (r) => {
    const c = pick(r, [0x3b3a66, 0x39c5bb, 0xe8413c]);
    B(c, 0, 0.46, 0, 0.46, 0.06, 0.44);
    B(c, 0, 0.72, -0.2, 0.46, 0.46, 0.05);
    for (const s of [-1, 1]) C(DARK, s * 0.27, 0.3, -0.08, 0.3, 0.04, 2, 0, HP);
    B(STEEL, 0, 0.14, 0.3, 0.4, 0.03, 0.14, 0);
  });
  const ivStand = it(0.44, 1.75, (r) => {
    C(STEEL, 0, 0.03, 0, 0.2, 0.05, 0);
    C(STEEL, 0, 0.86, 0, 0.02, 1.66, 0);
    B(STEEL, 0, 1.68, 0, 0.3, 0.03, 0.03, 0);
    B(r < 0.5 ? 0xffc9d6 : 0xd8f6ff, 0.13, 1.48, 0, 0.13, 0.24, 0.06);
    if (r > 0.3) B(0xfff3bf, -0.13, 1.52, 0, 0.11, 0.18, 0.05);
  });
  const chair = it(0.5, 0.9, (r) => {
    const c = pick(r, [0x74c0fc, 0xffa94d, 0x8ce99a, 0xb197fc, 0xff8fa3]);
    B(c, 0, 0.45, 0, 0.46, 0.06, 0.44);
    B(c, 0, 0.72, -0.2, 0.46, 0.34, 0.05);
    for (const s of [-1, 1]) B(STEEL, s * 0.2, 0.22, 0, 0.04, 0.44, 0.4, 0);
  });
  const seatRow = it(0.55, 0.9, (r) => {
    const c = pick(r, [0x74c0fc, 0x39c5bb, 0xffa94d]);
    B(STEEL, 0, 0.36, 0, 1.7, 0.06, 0.08, 0);
    for (const s of [-1, 1]) B(STEEL, s * 0.7, 0.18, 0, 0.06, 0.36, 0.44, 0);
    B(c, 0, 0.44, 0.02, 1.66, 0.07, 0.44);
    for (let i = -1; i <= 1; i++) B(c, i * 0.56, 0.7, -0.2, 0.5, 0.36, 0.06);
  });
  const plant = it(0.5, 1.2, (r) => {
    TP(r < 0.5 ? 0xd9825a : 0xe8e6f2, 0, 0.19, 0, 0.21, 0.38);
    if (R(1) < 0.4) {
      SP(0x4f9f62, 0, 0.68, 0, 0.3, 0.3, 0.28);
      SP(0x6cc67a, 0.1, 0.95, 0.04, 0.2, 0.2, 0.19, 0);
    } else
      for (let i = 0; i < 5; i++) {
        const a = i * 1.257 + r * 3;
        prim(
          BLADE,
          i % 2 ? 0x4f9f62 : 0x3f8f5f,
          Math.cos(a) * 0.06,
          0.38,
          Math.sin(a) * 0.06,
          0.09,
          0.8,
          0.09,
          0,
          Math.sin(a) * 0.45,
          0,
          -Math.cos(a) * 0.45,
        );
      }
  });
  const cabinet = it(0.56, 1.35, (r) => {
    B(r < 0.5 ? 0x8f9ab8 : 0xa9a6ba, 0, 0.66, 0, 0.5, 1.32, 0.56);
    for (let i = 0; i < 3; i++) {
      B(DARK, 0, 0.44 + i * 0.42, 0.283, 0.46, 0.015, 0.01, 0);
      B(CREAM, 0, 0.3 + i * 0.42, 0.285, 0.16, 0.05, 0.015, 0);
    }
    if (R(1) < 0.5) B(0xc8a06a, 0.02, 1.43, 0, 0.36, 0.2, 0.3, 1, 0, r);
  });
  const crashCart = it(0.5, 1.05, (r) => {
    B(r < 0.6 ? 0xe8413c : 0x39c5bb, 0, 0.52, 0, 0.62, 0.74, 0.46);
    B(0xe8e6f2, 0, 0.92, 0, 0.68, 0.05, 0.5);
    for (let i = 0; i < 3; i++) B(DARK, 0, 0.36 + i * 0.2, 0.233, 0.56, 0.015, 0.01, 0);
    B(DARK, 0, 0.07, 0, 0.5, 0.14, 0.36, 0);
    C(0x8ce99a, 0.16, 1.03, 0, 0.05, 0.18, 0);
    B(PAPER, -0.12, 0.98, 0, 0.2, 0.07, 0.16, 0);
  });
  const wetSign = it(0.4, 0.62, () => {
    for (const s of [-1, 1]) B(0xffd43b, 0, 0.3, s * 0.1, 0.3, 0.62, 0.03, 1, s * 0.3);
    B(DARK, 0, 0.36, 0.13, 0.05, 0.2, 0.01, 0, 0.3);
    B(DARK, 0, 0.2, 0.18, 0.05, 0.05, 0.01, 0, 0.3);
  });
  const o2 = it(0.3, 1.15, (r) => {
    C(r < 0.5 ? 0x4fa36a : 0xe8e6f2, 0, 0.5, 0, 0.11, 0.92);
    D(r < 0.5 ? 0x4fa36a : 0xe8e6f2, 0, 0.96, 0, 0.11, 0.08, 0.11, 0);
    C(STEEL, 0, 1.08, 0, 0.04, 0.12, 0);
  });
  const laundryCart = it(0.6, 0.95, (r) => {
    B(r < 0.5 ? 0x74c0fc : 0xfff3bf, 0, 0.5, 0, 0.8, 0.6, 0.55);
    B(STEEL, 0, 0.82, 0, 0.84, 0.04, 0.59, 0);
    SP(PAPER, -0.1, 0.84, 0, 0.3, 0.13, 0.22, 0);
    B(DARK, 0, 0.1, 0, 0.7, 0.2, 0.45, 0);
  });
  const medBin = it(0.4, 0.75, (r) => {
    TP(r < 0.5 ? 0xffd43b : 0xe8e6f2, 0, 0.32, 0, 0.2, 0.64);
    C(r < 0.5 ? 0xe8413c : 0x39c5bb, 0, 0.67, 0, 0.215, 0.07, 0);
  });
  const waterCooler = it(0.4, 1.3, () => {
    B(0xe8e6f2, 0, 0.45, 0, 0.36, 0.9, 0.36);
    C(0x9fd8ff, 0, 1.1, 0, 0.15, 0.36);
    D(0x9fd8ff, 0, 1.28, 0, 0.15, 0.06, 0.15, 0);
    B(0x74c0fc, -0.07, 0.68, 0.185, 0.05, 0.06, 0.02, 0);
    B(0xff6b6b, 0.07, 0.68, 0.185, 0.05, 0.06, 0.02, 0);
  });
  const mopBucket = it(0.42, 1.4, (r) => {
    TP(r < 0.5 ? 0xffd43b : 0x74c0fc, 0, 0.17, 0.02, 0.2, 0.34);
    C(WOODC, 0.05, 0.75, -0.08, 0.02, 1.3, 0, -0.13);
    SP(0xe8e6f2, 0.05, 0.14, 0.08, 0.1, 0.1, 0.1, 0);
  });
  const wardBed = it(0.95, 1.05, (r) => {
    B(STEEL, 0, 0.42, 0, 1.9, 0.08, 0.84);
    B(0xe8e6f2, 0, 0.54, 0, 1.84, 0.16, 0.8, 0);
    B(CREAM, -0.95, 0.62, 0, 0.06, 0.86, 0.88);
    B(CREAM, 0.95, 0.5, 0, 0.06, 0.62, 0.88);
    B(PAPER, -0.66, 0.67, 0, 0.36, 0.1, 0.5, 0);
    B(pick(r, [0x74c0fc, 0x8ce99a, 0xffc9d6, 0xb197fc]), 0.28, 0.635, 0, 1.2, 0.05, 0.82, 0);
    B(STEEL, 0.1, 0.8, 0.41, 1.0, 0.04, 0.03, 0);
    for (const s of [-1, 1]) B(DARK, s * 0.8, 0.19, 0, 0.08, 0.38, 0.7, 0);
  });
  const linenCart = it(0.55, 1.3, (r) => {
    for (const s of [-1, 1]) B(STEEL, s * 0.42, 0.66, 0, 0.04, 1.24, 0.5);
    for (let j = 0; j < 3; j++) {
      B(0xc9c6d6, 0, 0.2 + j * 0.42, 0, 0.82, 0.03, 0.48, 0);
      B(
        pick(R(j), [PAPER, 0xbfeaff, 0xd3f9d8, 0xffc9d6]),
        (R(j + 3) - 0.5) * 0.16,
        0.3 + j * 0.42,
        0,
        0.46 + R(j + 6) * 0.2,
        0.17,
        0.4,
        j === 2 ? 1 : 0,
      );
    }
    void r;
  });
  const bioBin = it(0.42, 0.8, (r) => {
    B(r < 0.6 ? 0xff8a3c : 0xe8413c, 0, 0.34, 0, 0.4, 0.68, 0.38);
    B(DARK, 0, 0.71, 0, 0.44, 0.07, 0.42, 0);
    B(0xffd43b, 0, 0.4, 0.193, 0.22, 0.22, 0.01, 0);
    B(DARK, 0, 0.4, 0.2, 0.1, 0.1, 0.01, 0, 0, 0, Math.PI / 4);
  });
  const supplyBoxes = it(0.6, 0.95, (r) => {
    B(0xe8e6f2, -0.2, 0.2, 0, 0.58, 0.4, 0.5);
    B(0x39c5bb, -0.2, 0.3, 0, 0.59, 0.07, 0.51, 0);
    B(0xd8ecf5, 0.36, 0.16, 0.02, 0.44, 0.32, 0.42, 1, 0, r - 0.5);
    if (r < 0.7) {
      B(0xe8e6f2, -0.16, 0.56, 0, 0.44, 0.32, 0.4, 1, 0, r * 2);
      B(0xff4d6d, -0.16, 0.725, 0, 0.14, 0.01, 0.14, 0, 0, r * 2);
    }
  });

  // ---- mall and shops
  const lowBench = it(0.5, 0.5, (r) => {
    B(r < 0.5 ? WOODC : 0xd9c7e8, 0, 0.42, 0, 1.5, 0.1, 0.46);
    for (const s of [-1, 1]) B(0x54506e, s * 0.55, 0.19, 0, 0.1, 0.38, 0.4, 0);
    if (R(1) < 0.35) B(pick(R(2), PASTEL), 0.3, 0.6, 0, 0.26, 0.28, 0.12, 1, 0, 0.4);
  });
  const palm = it(0.7, 1.7, (r) => {
    B(0xd9c7e8, 0, 0.25, 0, 0.66, 0.5, 0.66);
    B(0x5a4636, 0, 0.51, 0, 0.56, 0.02, 0.56, 0);
    C(0x8a5a3c, 0, 0.9, 0, 0.06, 0.8);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + r * 3;
      prim(
        BLADE,
        i % 2 ? 0x4fae6a : 0x3f8f5f,
        Math.cos(a) * 0.05,
        1.28,
        Math.sin(a) * 0.05,
        0.14,
        0.75,
        0.14,
        0,
        Math.sin(a) * 0.95,
        0,
        -Math.cos(a) * 0.95,
      );
    }
  });
  const kiosk = it(0.7, 2.1, (r) => {
    const c = pick(r, PASTEL);
    B(CREAM, 0, 0.5, 0, 1.2, 1.0, 0.6);
    B(c, 0, 0.5, 0.305, 1.1, 0.5, 0.01, 0);
    B(0x8f7aa8, 0, 1.03, 0, 1.28, 0.06, 0.68);
    for (const s of [-1, 1]) B(0x54506e, s * 0.56, 1.5, -0.24, 0.05, 0.9, 0.05, 0);
    for (let i = 0; i < 4; i++)
      B(i % 2 ? CREAM : c, -0.48 + i * 0.32, 2.0, 0.05, 0.32, 0.05, 0.8, 0, 0.3);
    B(DARK, 0, 2.0, 0.05, 1.3, 0.04, 0.82, 1, 0.3);
  });
  const dressForm = it(0.4, 1.5, (r) => {
    C(0x54506e, 0, 0.02, 0, 0.19, 0.04, 0);
    C(STEEL, 0, 0.45, 0, 0.02, 0.86, 0);
    TP(pick(r, PASTEL), 0, 1.15, 0, 0.19, 0.56);
    D(CREAM, 0, 1.43, 0, 0.19, 0.06, 0.19, 0);
  });
  const rack = it(0.5, 1.5, (r) => {
    for (const s of [-1, 1]) {
      B(STEEL, s * 0.7, 0.72, 0, 0.04, 1.44, 0.04, 0);
      B(STEEL, s * 0.7, 0.02, 0, 0.06, 0.04, 0.46, 0);
    }
    B(STEEL, 0, 1.42, 0, 1.44, 0.04, 0.04, 0);
    for (let i = 0; i < 4; i++)
      B(
        pick(R(i + 9), PASTEL),
        -0.5 + i * 0.33,
        1.0 - R(i + 5) * 0.12,
        0,
        0.09,
        0.7 + R(i + 5) * 0.2,
        0.4,
        i % 2 ? 0 : 1,
      );
    void r;
  });
  const shopBags = it(0.4, 0.5, (r) => {
    for (let i = 0; i < (r < 0.5 ? 2 : 3); i++) {
      const c = pick(R(i), PASTEL),
        x = -0.22 + i * 0.24,
        h = 0.3 + R(i + 3) * 0.12;
      B(c, x, h / 2, (i % 2) * 0.08, 0.26, h, 0.12, 1, 0, (R(i + 5) - 0.5) * 0.7);
      B(CREAM, x, h + 0.04, (i % 2) * 0.08, 0.12, 0.08, 0.02, 0, 0, (R(i + 5) - 0.5) * 0.7);
    }
  });
  const cafeSet = it(0.9, 0.78, (r) => {
    C(CREAM, 0, 0.73, 0, 0.36, 0.05);
    C(0x54506e, 0, 0.36, 0, 0.035, 0.7, 0);
    C(0x54506e, 0, 0.02, 0, 0.2, 0.04, 0);
    for (const s of r < 0.5 ? [1] : [-1, 1]) {
      C(pick(R(s + 2), PASTEL), s * 0.6, 0.44, 0.05 * s, 0.16, 0.06);
      C(0x54506e, s * 0.6, 0.21, 0.05 * s, 0.03, 0.42, 0);
    }
    C(pick(r, PASTEL), 0.1, 0.82, 0.05, 0.045, 0.12, 0);
  });
  const arcade = it(0.76, 1.85, (r) => {
    const c = pick(r, [0x9d8cff, 0xff7ac8, 0x39c5bb, 0xffa94d, 0x3f7cc4]);
    B(c, 0, 0.9, -0.04, 0.72, 1.8, 0.66);
    B(DARK, 0, 0.92, 0.2, 0.74, 0.12, 0.36);
    B(DARK, 0, 1.3, 0.25, 0.6, 0.5, 0.05, 0, -0.25);
    GL(pick(R(1), [0x8ce99a, 0xffd43b, 0x74c0fc, 0xff8fa3]), 0, 1.3, 0.285, 0.5, 0.4, 0.01, -0.25);
    GL(CREAM, 0, 1.68, 0.3, 0.6, 0.16, 0.01);
    SP(0xe8413c, -0.16, 1.03, 0.24, 0.045, 0.045, 0.045, 0);
    B(0xffd43b, 0.14, 1.0, 0.26, 0.07, 0.03, 0.07, 0);
    B(CREAM, 0, 0.5, 0.292, 0.3, 0.4, 0.01, 0);
    glowSpots.push({
      x: ox + sa * 0.5,
      y: oy + 1.35,
      z: oz + ca * 0.5,
      size: 1.0,
      color: 0xc9b8ff,
      k: 0.3,
    });
  });
  const stanchion = it(0.3, 0.98, () => {
    for (const s of [-1, 1]) {
      C(0xc9a04a, s * 0.7, 0.03, 0, 0.14, 0.05, 0);
      C(0xc9a04a, s * 0.7, 0.48, 0, 0.03, 0.9);
    }
    B(0xe8413c, 0, 0.8, 0, 1.36, 0.06, 0.04, 0);
  });
  const plush = it(0.5, 0.62, (r) => {
    const c = pick(r, [0xfff1e0, 0xffc9d6, 0xc9b8ff, 0xbfeaff]);
    SP(c, 0, 0.19, 0, 0.2, 0.19, 0.18);
    SP(c, 0, 0.44, 0.02, 0.15, 0.14, 0.14);
    for (const s of [-1, 1]) B(c, s * 0.07, 0.64, 0, 0.06, 0.2, 0.04, 1, 0, 0, -s * 0.2);
    for (const s of [-1, 1]) B(DARK, s * 0.055, 0.46, 0.155, 0.045, 0.012, 0.01, 0); // closed, sleepy eyes
    if (R(1) < 0.4) {
      SP(pick(R(2), [0xffc9d6, 0xbfeaff]), 0.36, 0.13, 0.05, 0.14, 0.13, 0.13, 0);
      SP(pick(R(2), [0xffc9d6, 0xbfeaff]), 0.36, 0.3, 0.06, 0.1, 0.1, 0.1, 0);
    }
  });
  const balloons = it(0.4, 1.9, (r) => {
    B(0x54506e, 0, 0.05, 0, 0.16, 0.1, 0.16);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.2,
        y = 1.45 + (i % 2) * 0.26;
      SP(
        pick(R(i), [0xff8fa3, 0xffd43b, 0x74c0fc, 0xb197fc]),
        x,
        y,
        (i % 2) * 0.08,
        0.16,
        0.19,
        0.16,
      );
      B(CREAM, x / 2, y / 2, (i % 2) * 0.04, 0.012, y - 0.18, 0.012, 0, 0, 0, -Math.atan2(x, y));
    }
    void r;
  });
  const trashcan = it(0.44, 0.9, (r) => {
    B(r < 0.5 ? 0x8f93a8 : 0x8f7aa8, 0, 0.4, 0, 0.42, 0.8, 0.42);
    B(DARK, 0, 0.84, 0, 0.46, 0.1, 0.46);
    B(DARK, 0, 0.66, 0.212, 0.26, 0.08, 0.01, 0);
  });
  const stackChairs = it(0.5, 1.0, (r) => {
    const c = pick(r, [0xffa94d, 0x74c0fc, 0xff8fa3]);
    for (let i = 0; i < 3; i++) {
      B(c, 0, 0.45 + i * 0.13, i * 0.02, 0.46, 0.05, 0.44);
      B(c, 0, 0.68 + i * 0.13, -0.2 + i * 0.02, 0.46, 0.3, 0.04, i === 2 ? 1 : 0);
    }
    for (const s of [-1, 1]) B(STEEL, s * 0.2, 0.22, 0, 0.04, 0.44, 0.4, 0);
  });
  const bookStack = it(0.42, 0.6, (r) => {
    const n = 3 + Math.floor(r * 3);
    for (let i = 0; i < n; i++)
      B(
        pick(R(i), [0xe8413c, 0x3f7cc4, 0x4fa36a, 0xffc94a, 0x8f6fb0, 0xfff1e0]),
        (R(i + 7) - 0.5) * 0.06,
        0.045 + i * 0.09,
        0,
        0.34 - R(i + 3) * 0.06,
        0.085,
        0.26,
        i === n - 1 || i === 0 ? 1 : 0,
        0,
        (R(i + 5) - 0.5) * 0.6,
      );
    if (R(9) < 0.5) B(pick(R(8), PASTEL), 0.36, 0.14, 0, 0.07, 0.28, 0.22, 1, 0, 0, -0.25);
  });
  const backpack = it(0.36, 0.5, (r) => {
    const c = pick(r, PASTEL);
    SP(c, 0, 0.23, 0, 0.19, 0.24, 0.14);
    B(c, 0, 0.16, 0.13, 0.22, 0.16, 0.06);
    B(DARK, 0, 0.36, 0.13, 0.16, 0.02, 0.02, 0);
  });
  const laundryBasket = it(0.5, 0.6, (r) => {
    TP(r < 0.5 ? 0xfff1e0 : 0x74c0fc, 0, 0.2, 0, 0.28, 0.4);
    SP(pick(R(1), PASTEL), -0.05, 0.42, 0, 0.2, 0.1, 0.18, 0);
    if (R(2) < 0.4) C(0xff8fa3, 0.42, 0.12, 0.05, 0.07, 0.24, 0);
  });
  const ball = it(0.36, 0.36, (r) => {
    SP(pick(r, [0xff8a3c, 0xe8413c, 0xfff1e0, 0x74c0fc]), 0, 0.17, 0, 0.17);
  });

  // ---- industrial
  const palletGoods = it(0.95, 0.95, (r) => {
    B(WOODC, 0, 0.07, 0, 1.05, 0.14, 0.9);
    if (r < 0.75) {
      B(pick(R(1), [0xd8ecf5, 0xe8e3f0, 0xd9c08a]), 0, 0.5, 0, 0.92, 0.7, 0.78);
      B(pick(R(2), [0x3f7cc4, 0xe8413c, 0x4fa36a]), 0, 0.55, 0, 0.94, 0.07, 0.8, 0);
      B(PAPER, 0.2, 0.62, 0.395, 0.22, 0.16, 0.01, 0);
    }
  });
  const drum = it(0.62, 0.92, (r) => {
    const c = pick(r, [0x3f7cc4, 0xd9534f, 0xe39b3a, 0x4fa36a, 0x6f7f9a]);
    if (R(1) < 0.22) {
      C(c, 0, 0.29, 0, 0.29, 0.88, 2, 0, HP);
      C(DARK, 0.2, 0.29, 0, 0.3, 0.04, 0, 0, HP);
    } else {
      C(c, 0, 0.44, 0, 0.29, 0.88);
      C(DARK, 0, 0.58, 0, 0.297, 0.04, 0);
      if (R(2) < 0.3) B(0xffd43b, 0, 0.45, 0.295, 0.2, 0.2, 0.01, 0);
    }
  });
  const hoseCoil = it(0.6, 0.3, (r) => {
    const c = pick(r, [0x4fa36a, 0xff8a3c, 0xffd43b]);
    C(c, 0, 0.05, 0, 0.32, 0.1);
    C(c, 0.02, 0.14, 0, 0.27, 0.09, 0);
    B(0xc9a04a, 0.36, 0.05, 0.14, 0.2, 0.06, 0.06, 0, 0, 0.6);
  });
  const tyres = it(0.7, 0.75, (r) => {
    const n = 2 + Math.floor(r * 1.6);
    for (let i = 0; i < n; i++) {
      C(0x2b2540, (R(i) - 0.5) * 0.1, 0.11 + i * 0.21, (R(i + 3) - 0.5) * 0.08, 0.33, 0.2);
    }
    C(0x8f93a8, 0, 0.11 + (n - 1) * 0.21 + 0.1, 0, 0.16, 0.012, 0);
    if (R(8) < 0.2) {
      C(0x2b2540, 0.52, 0.33, -0.1, 0.33, 0.2, 2, HP - 0.25);
    }
  });
  const toolbox = it(0.36, 0.34, (r) => {
    B(r < 0.6 ? 0xe8413c : 0x3f7cc4, 0, 0.12, 0, 0.52, 0.22, 0.26);
    B(DARK, 0, 0.24, 0, 0.54, 0.04, 0.28, 0);
    B(STEEL, 0, 0.3, 0, 0.22, 0.03, 0.04, 0);
    B(STEEL, 0.44, 0.015, 0.1, 0.3, 0.03, 0.06, 0, 0, 0.7);
    B(0xffd43b, -0.42, 0.02, 0.08, 0.22, 0.04, 0.05, 0, 0, -0.4);
  });
  const sleepers = it(0.75, 0.6, (r) => {
    const n = 2 + Math.floor(r * 1.5);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < 2; i++)
        B(
          j % 2 ? 0x7a5235 : 0x6b4a34,
          j % 2 ? -0.4 + i * 0.8 : 0,
          0.075 + j * 0.15,
          j % 2 ? 0 : -0.2 + i * 0.4,
          j % 2 ? 0.24 : 1.6,
          0.14,
          j % 2 ? 0.7 : 0.24,
          1,
          0,
          (R(i + j * 3) - 0.5) * 0.06,
        );
  });
  const sacks = it(0.6, 0.6, (r) => {
    const c = r < 0.5 ? 0xd9c08a : 0xc9c6d6;
    for (let i = 0; i < 3 + Math.floor(R(1) * 2); i++)
      B(
        c,
        (i % 2) * 0.32 - 0.16 + (i > 1 ? 0.16 : 0),
        0.1 + Math.floor(i / 2) * 0.19,
        0,
        0.6,
        0.18,
        0.4,
        1,
        0,
        (R(i + 2) - 0.5) * 0.3,
        (R(i + 5) - 0.5) * 0.08,
      );
    B(0xe8413c, -0.16, 0.1, 0.205, 0.2, 0.1, 0.01, 0);
  });
  const gasCyl = it(0.34, 1.35, (r) => {
    for (const s of [-1, 1]) {
      const c = s < 0 ? 0xe8413c : r < 0.5 ? 0x3f7cc4 : 0xffd43b;
      C(c, s * 0.14, 0.55, 0, 0.12, 1.1);
      D(c, s * 0.14, 1.1, 0, 0.12, 0.09, 0.12, 0);
    }
    B(DARK, 0, 0.8, 0, 0.56, 0.05, 0.27, 0);
  });
  const spool = it(0.7, 1.1, (r) => {
    C(r < 0.5 ? 0x2b2540 : 0xe39b3a, 0, 0.54, 0, 0.36, 0.5, 0, HP);
    for (const s of [-1, 1]) C(WOODC, 0, 0.54, s * 0.28, 0.54, 0.06, 2, HP);
  });
  const handTruck = it(0.4, 1.2, (r) => {
    for (const s of [-1, 1]) {
      B(0xe8413c, s * 0.18, 0.6, -0.05, 0.04, 1.14, 0.04, 0, -0.14);
      B(DARK, s * 0.22, 0.11, -0.1, 0.05, 0.22, 0.22, 0);
    }
    B(0xe8413c, 0, 0.75, -0.07, 0.4, 0.05, 0.04, 0, -0.14);
    B(0xe8413c, 0, 1.15, -0.13, 0.4, 0.05, 0.04, 1, -0.14);
    B(STEEL, 0, 0.03, 0.14, 0.42, 0.03, 0.3);
    if (r < 0.5) B(0xc8a06a, 0, 0.26, 0.14, 0.38, 0.42, 0.28);
  });
  const jerry = it(0.3, 0.5, (r) => {
    for (let i = 0; i < (r < 0.5 ? 1 : 2); i++) {
      const c = i ? 0x4fa36a : 0xe8413c,
        x = i * 0.38 - (r < 0.5 ? 0 : 0.19);
      B(c, x, 0.21, 0, 0.3, 0.42, 0.16, 1, 0, i * 0.5);
      B(DARK, x + 0.08, 0.45, 0, 0.07, 0.07, 0.07, 0);
      B(c, x - 0.05, 0.46, 0, 0.14, 0.03, 0.04, 0);
    }
  });
  const pipeStack = it(0.6, 0.45, (r) => {
    const c = r < 0.5 ? 0x8f93a8 : 0xb46a4a;
    for (const [x, y] of [
      [-0.11, 0.1],
      [0.11, 0.1],
      [0, 0.28],
    ])
      prim(CYL, c, 0, y, x, 0.1, 1.6, 0.1, 2, 0, 0, HP);
  });
  const lockers = it(0.5, 1.85, (r) => {
    const c = pick(r, [0x6f7f9a, 0x4fa3a0, 0xb46a4a]);
    B(c, 0, 0.92, 0, 1.2, 1.84, 0.46);
    for (let i = 0; i < 3; i++) {
      B(DARK, -0.4 + i * 0.4, 1.5, 0.232, 0.22, 0.1, 0.01, 0);
      B(CREAM, -0.3 + i * 0.4, 0.95, 0.235, 0.04, 0.1, 0.012, 0);
      if (i) B(DARK, -0.6 + i * 0.4, 0.92, 0.232, 0.014, 1.8, 0.01, 0);
    }
  });

  // ---- yards and forest
  const fern = it(0.6, 0.6, (r) => {
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + r * 3,
        l = 0.45 + R(i) * 0.2;
      prim(
        BLADE,
        i % 2 ? 0x3f8f5f : 0x4fae6a,
        Math.cos(a) * 0.04,
        0,
        Math.sin(a) * 0.04,
        0.09,
        l,
        0.09,
        0,
        Math.sin(a) * 1.0,
        0,
        -Math.cos(a) * 1.0,
      );
    }
  });
  const bushlet = it(0.6, 0.55, (r) => {
    SP(r < 0.5 ? 0x4f9f62 : 0x5aa86a, 0, 0.22, 0, 0.36, 0.26, 0.3);
    SP(0x6cc67a, 0.2, 0.36, 0.05, 0.2, 0.16, 0.18, 0);
    if (R(1) < 0.4)
      for (let i = 0; i < 3; i++)
        B(0xffb3d1, -0.2 + i * 0.16, 0.42 - (i % 2) * 0.06, 0.2, 0.07, 0.07, 0.07, 0, 0.6, i);
  });
  const log = it(0.5, 0.42, (r) => {
    C(0x8a5a3c, 0, 0.2, 0, 0.2, 1.3 + r * 0.3, 2, 0, HP);
    for (const s of [-1, 1]) C(0xd9b98a, s * (0.655 + r * 0.15), 0.2, 0, 0.15, 0.01, 0, 0, HP);
    if (R(1) < 0.4) {
      C(CREAM, 0.2, 0.42, 0, 0.03, 0.1, 0);
      D(0xe8413c, 0.2, 0.45, 0, 0.09, 0.07, 0.09, 0);
    }
  });
  const stump = it(0.6, 0.4, (r) => {
    C(0x8a5a3c, 0, 0.16, 0, 0.26, 0.32);
    C(0xd9b98a, 0, 0.325, 0, 0.21, 0.01, 0);
    if (r < 0.3) {
      B(STEEL, 0.05, 0.5, 0, 0.22, 0.14, 0.03, 1, 0, 0, 0.5);
      B(WOODC, 0.22, 0.56, 0, 0.5, 0.04, 0.04, 0, 0, 0, 0.5);
    }
  });
  const mushrooms = it(0.4, 0.3, (r) => {
    for (let i = 0; i < 2 + Math.floor(r * 2.5); i++) {
      const x = (R(i) - 0.5) * 0.4,
        z = (R(i + 4) - 0.5) * 0.3,
        s = 0.7 + R(i + 8) * 0.7;
      C(CREAM, x, 0.06 * s, z, 0.03 * s, 0.12 * s, 0);
      D(r < 0.6 ? 0xe8413c : 0xc98f6a, x, 0.11 * s, z, 0.1 * s, 0.08 * s, 0.1 * s, i ? 0 : 2);
    }
  });
  const rocks = it(0.5, 0.35, (r) => {
    SP(0x8a8197, 0, 0.1, 0, 0.26, 0.17, 0.2);
    if (r < 0.6) SP(0x9a91a8, 0.3, 0.06, 0.1, 0.11, 0.09, 0.1, 0);
  });
  const gnome = it(0.36, 0.62, (r) => {
    TP(pick(r, [0x3f7cc4, 0x4fa36a, 0x8f6fb0]), 0, 0.14, 0, 0.13, 0.28);
    SP(0xffdcc2, 0, 0.34, 0, 0.11, 0.1, 0.1);
    SP(PAPER, 0, 0.27, 0.07, 0.09, 0.1, 0.06, 0);
    K(0xe8413c, 0, 0.53, 0, 0.12, 0.26);
  });
  const tricycle = it(0.5, 0.6, (r) => {
    const c = pick(r, [0xe8413c, 0xff7ac8, 0x39c5bb]);
    C(DARK, 0.32, 0.16, 0, 0.16, 0.05, 2, HP);
    for (const s of [-1, 1]) C(DARK, -0.26, 0.11, s * 0.18, 0.11, 0.05, 0, HP);
    B(c, 0.02, 0.26, 0, 0.6, 0.06, 0.07, 1, 0, 0, 0.25);
    B(c, 0.3, 0.4, 0, 0.05, 0.4, 0.05, 0);
    B(DARK, 0.3, 0.6, 0, 0.05, 0.05, 0.38, 0);
    B(CREAM, -0.16, 0.3, 0, 0.2, 0.05, 0.18, 0);
  });
  const lawnChair = it(0.6, 0.85, (r) => {
    const c = pick(r, [0xff8fa3, 0x74c0fc, 0xffd43b, 0x8ce99a]);
    for (let i = 0; i < 3; i++) B(i % 2 ? PAPER : c, 0, 0.36, -0.15 + i * 0.17, 0.5, 0.04, 0.17, 0);
    B(DARK, 0, 0.345, 0.02, 0.52, 0.02, 0.53);
    B(c, 0, 0.62, -0.33, 0.5, 0.56, 0.04, 1, -0.3);
    for (const s of [-1, 1])
      for (const q of [-1, 1]) B(STEEL, s * 0.24, 0.17, q * 0.2, 0.03, 0.36, 0.03, 0, q * 0.25);
  });
  const pickets = it(0.2, 0.7, (r) => {
    for (let i = 0; i < 5; i++) {
      if (R(i) < 0.15) continue;
      const lean = R(i + 5) < 0.2 ? (R(i + 9) - 0.5) * 0.9 : 0;
      B(PAPER, -0.48 + i * 0.24, 0.3, 0, 0.13, 0.6, 0.03, 1, 0, 0, lean);
      prim(
        BLADE,
        PAPER,
        -0.48 + i * 0.24 - Math.sin(lean) * 0.3,
        0.6 * Math.cos(lean),
        0,
        0.07,
        0.1,
        0.02,
        0,
        0,
        0,
        lean,
      );
    }
    B(0xe8e3f0, 0, 0.42, -0.025, 1.2, 0.06, 0.03, 0);
    void r;
  });
  const birdhouse = it(0.3, 1.75, (r) => {
    C(WOODC, 0, 0.7, 0, 0.035, 1.4, 0);
    B(pick(r, [0xfff1e0, 0x74c0fc, 0xffd43b]), 0, 1.5, 0, 0.26, 0.26, 0.24);
    for (const s of [-1, 1]) B(0xe8413c, s * 0.09, 1.69, 0, 0.24, 0.04, 0.3, 1, 0, 0, -s * 0.7);
    C(DARK, 0, 1.52, 0.122, 0.045, 0.01, 0, HP);
  });
  const flamingo = it(0.3, 0.85, () => {
    C(DARK, 0, 0.2, 0, 0.012, 0.4, 0);
    SP(0xff8fc0, 0, 0.47, 0, 0.14, 0.1, 0.09);
    C(0xff8fc0, 0.12, 0.62, 0, 0.022, 0.3, 0, 0, -0.35);
    SP(0xff8fc0, 0.17, 0.78, 0, 0.05, 0.05, 0.045, 0);
    B(DARK, 0.23, 0.76, 0, 0.07, 0.03, 0.03, 0, 0, 0, -0.5);
  });
  const bbq = it(0.5, 0.95, (r) => {
    SP(r < 0.5 ? 0xe8413c : 0x2b2540, 0, 0.7, 0, 0.26, 0.22, 0.26);
    C(STEEL, 0, 0.72, 0, 0.265, 0.02, 0);
    B(DARK, 0, 0.95, 0, 0.1, 0.05, 0.04, 0);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094;
      C(
        STEEL,
        Math.cos(a) * 0.15,
        0.26,
        Math.sin(a) * 0.15,
        0.014,
        0.56,
        0,
        Math.sin(a) * 0.3,
        -Math.cos(a) * 0.3,
      );
    }
  });
  const birdBath = it(0.5, 0.8, () => {
    C(0xa8a4c4, 0, 0.36, 0, 0.08, 0.72);
    TP(0xa8a4c4, 0, 0.72, 0, 0.3, 0.1);
    C(0x6ad1e3, 0, 0.775, 0, 0.26, 0.01, 0);
  });
  const mailbox = it(0.26, 1.08, (r) => {
    C(WOODC, 0, 0.42, 0, 0.04, 0.84, 0);
    B(pick(r, [0x3a3654, 0xe8e6f2, 0x3f7cc4, 0xe8413c]), 0, 0.92, 0, 0.2, 0.16, 0.42);
    C(pick(r, [0x3a3654, 0xe8e6f2, 0x3f7cc4, 0xe8413c]), 0, 1.0, 0, 0.1, 0.42, 2, HP);
    B(0xe8413c, 0.115, 1.02, 0.06, 0.02, 0.16, 0.05, 0);
  });
  const woodpile = it(0.5, 0.7, (r) => {
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 3 - j; i++) {
        B(
          i % 2 ? 0x8a5a3c : 0x7a4f35,
          -0.24 + i * 0.24 + j * 0.12,
          0.11 + j * 0.21,
          0,
          0.21,
          0.2,
          0.5,
          1,
          0,
          0,
          (R(i + j * 3) - 0.5) * 0.5,
        );
        B(0xd9b98a, -0.24 + i * 0.24 + j * 0.12, 0.11 + j * 0.21, 0.252, 0.14, 0.13, 0.01, 0);
      }
    void r;
  });

  // ---- safe rooms
  const sleepingBag = it(0.75, 0.25, (r) => {
    const c = pick(r, [0xe8413c, 0x3f7cc4, 0x4fa36a, 0x8f6fb0, 0xffa94d]);
    B(c, 0.1, 0.08, 0, 1.5, 0.15, 0.62, 1, 0, (r - 0.5) * 0.2);
    B(CREAM, 0.1, 0.165, 0, 0.3, 0.02, 0.63, 0, 0, (r - 0.5) * 0.2);
    B(PAPER, -0.72, 0.09, 0, 0.3, 0.14, 0.44, 1, 0, (r - 0.5) * 0.2);
  });
  const supplyCrate = it(0.62, 1.0, (r) => {
    B(0xc8924e, 0, 0.28, 0, 0.62, 0.56, 0.58);
    for (const y of [0.06, 0.5]) B(0xa9763a, 0, y, 0, 0.64, 0.1, 0.6, 0);
    B(PAPER, 0, 0.28, 0.292, 0.24, 0.24, 0.01, 0);
    B(0xff4d6d, 0, 0.28, 0.296, 0.16, 0.05, 0.01, 0);
    B(0xff4d6d, 0, 0.28, 0.296, 0.05, 0.16, 0.01, 0);
    if (r < 0.5) B(0x7fa650, 0.04, 0.7, 0, 0.42, 0.28, 0.34, 1, 0, r * 2);
    else
      for (let i = 0; i < 3; i++)
        C(
          pick(R(i), [0xe8413c, 0xffd43b, 0x74c0fc]),
          -0.16 + i * 0.16,
          0.64,
          (i % 2) * 0.1,
          0.065,
          0.16,
          i === 1 ? 2 : 0,
        );
  });
  const radioCrate = it(0.5, 0.85, () => {
    B(0xb5894f, 0, 0.2, 0, 0.56, 0.4, 0.46);
    B(0x5a7a5a, 0, 0.53, 0, 0.42, 0.26, 0.16);
    B(DARK, -0.09, 0.53, 0.082, 0.16, 0.14, 0.01, 0);
    C(0xffd43b, 0.12, 0.55, 0.085, 0.04, 0.01, 0, HP);
    C(STEEL, 0.17, 0.9, 0, 0.01, 0.5, 0, 0, -0.2);
  });
  const candles = it(0.4, 0.3, (r) => {
    C(0x8f7aa8, 0, 0.012, 0, 0.2, 0.024, 0);
    for (let i = 0; i < 3; i++) {
      const x = -0.1 + i * 0.1,
        z = (i % 2) * 0.08 - 0.03,
        h = 0.1 + R(i) * 0.14;
      C(CREAM, x, h / 2 + 0.02, z, 0.035, h, i === 1 ? 2 : 0);
      GL(0xffd98a, x, h + 0.06, z, 0.03, 0.07, 0.03);
    }
    glowSpots.push({ x: ox, y: oy + 0.32, z: oz, size: 0.7, color: 0xffc46b, k: 0.55 });
    void r;
  });
  const jugs = it(0.36, 0.5, (r) => {
    for (let i = 0; i < (r < 0.4 ? 1 : 2); i++) {
      C(0x9fd8ff, -0.17 + i * 0.34, 0.2, 0, 0.14, 0.4);
      C(0x3f7cc4, -0.17 + i * 0.34, 0.43, 0, 0.05, 0.06, 0);
    }
  });
  const cans = it(0.34, 0.36, (r) => {
    for (let i = 0; i < 3; i++)
      C(
        pick(R(i), [0xe8413c, 0xffa94d, 0x8ce99a]),
        -0.14 + i * 0.14,
        0.08,
        0,
        0.065,
        0.16,
        i === 1 ? 2 : 0,
      );
    for (let i = 0; i < 2; i++)
      C(pick(R(i + 4), [0xffd43b, 0xe8413c]), -0.07 + i * 0.14, 0.24, 0, 0.065, 0.16, i ? 2 : 0);
    C(PAPER, 0.3, 0.05, 0.1, 0.05, 0.1, 0);
    void r;
  });
  const lantern = it(0.3, 0.42, () => {
    C(0x4fa36a, 0, 0.03, 0, 0.11, 0.06, 0);
    GL(0xffe9b0, 0, 0.17, 0, 0.13, 0.2, 0.13);
    C(0x4fa36a, 0, 0.3, 0, 0.12, 0.05);
    B(DARK, 0, 0.4, 0, 0.16, 0.02, 0.02, 0);
    glowSpots.push({ x: ox, y: oy + 0.3, z: oz, size: 0.9, color: 0xffd9a0, k: 0.55 });
  });

  // ---- rooftops (upper storeys only)
  const acUnit = it(0.8, 0.95, (r) => {
    const c = r < 0.5 ? 0xc9c6d6 : 0xb4b8cc;
    for (const s of [-1, 1]) B(DARK, s * 0.36, 0.06, 0, 0.1, 0.12, 0.72, 0);
    B(c, 0, 0.5, 0, 1.0, 0.76, 0.78);
    C(DARK, 0, 0.885, 0, 0.3, 0.02, 0);
    C(0x54506e, 0, 0.9, 0, 0.08, 0.05, 0);
    for (let i = 0; i < 4; i++) B(DARK, -0.08, 0.3 + i * 0.13, 0.392, 0.72, 0.03, 0.01, 0);
    B(r < 0.5 ? 0xffd43b : 0x39c5bb, 0.38, 0.7, 0.393, 0.12, 0.08, 0.01, 0);
  });
  const acTwin = it(0.9, 1.05, (r) => {
    const c = r < 0.5 ? 0xb4b8cc : 0xc9c6d6;
    B(0x54506e, 0, 0.07, 0, 1.7, 0.14, 0.8, 0);
    B(c, 0, 0.58, 0, 1.8, 0.88, 0.86);
    for (const s of [-1, 1]) {
      C(DARK, s * 0.45, 1.025, 0, 0.32, 0.02, 0);
      C(0x54506e, s * 0.45, 1.04, 0, 0.09, 0.05, 0);
    }
    for (let i = 0; i < 5; i++) B(DARK, 0, 0.3 + i * 0.13, 0.432, 1.6, 0.03, 0.01, 0);
    B(0x8f93a8, 0.98, 0.3, 0, 0.16, 0.09, 0.09, 0);
    B(0x8f93a8, 1.06, 0.15, 0, 0.09, 0.3, 0.09, 0);
  });
  const roofVent = it(0.5, 0.75, (r) => {
    B(0x54506e, 0, 0.03, 0, 0.5, 0.06, 0.5, 0);
    C(STEEL, 0, 0.28, 0, 0.14, 0.5);
    if (r < 0.6) {
      C(DARK, 0, 0.52, 0, 0.21, 0.04, 0);
      D(r < 0.3 ? STEEL : 0xc9c6d6, 0, 0.54, 0, 0.27, 0.17, 0.27);
    } else {
      B(0xc9c6d6, 0, 0.62, 0, 0.5, 0.24, 0.5);
      for (let i = 0; i < 2; i++) B(DARK, 0, 0.57 + i * 0.1, 0.252, 0.4, 0.03, 0.01, 0);
    }
  });
  const gooseneck = it(0.4, 0.95, (r) => {
    const c = r < 0.5 ? 0x8f93a8 : 0xb46a4a;
    B(0x54506e, 0, 0.03, 0, 0.36, 0.06, 0.36, 0);
    C(c, 0, 0.42, 0, 0.09, 0.84);
    SP(c, 0, 0.84, 0, 0.1, 0.1, 0.1, 0);
    C(c, 0, 0.84, 0.15, 0.09, 0.3, 2, HP);
    C(DARK, 0, 0.84, 0.305, 0.07, 0.01, 0, HP);
  });
  const roofBox = it(0.45, 0.9, (r) => {
    for (const s of [-1, 1]) B(0x54506e, s * 0.26, 0.15, 0, 0.05, 0.3, 0.05, 0);
    B(0x6f7f9a, 0, 0.58, 0, 0.7, 0.6, 0.36);
    B(0x8f93a8, 0, 0.9, 0, 0.76, 0.05, 0.42, 0);
    B(0xffd43b, -0.16, 0.66, 0.183, 0.16, 0.16, 0.01, 0);
    B(DARK, 0.2, 0.58, 0.183, 0.03, 0.2, 0.01, 0);
    if (r < 0.6) B(0x54506e, 0.72, 0.04, 0, 0.8, 0.05, 0.06, 0); // a conduit run across the felt
  });

  // ---- signature pieces: what a named room is known by (placed by `SG` rooms and safe-room themes in dressStorey)
  const RED = 0xe8413c,
    TEAL = 0x39c5bb,
    ICE = 0xcfe8f0,
    BRICK = 0xb5563c,
    OLIVE = 0x6b7a4a;
  const pizzaOven = it(0.95, 2.9, () => {
    B(BRICK, 0, 0.85, 0, 1.5, 1.7, 0.95);
    for (const y of [0.42, 1.38]) B(0x8f3f2c, 0, y, 0.482, 1.5, 0.04, 0.012, 0);
    B(DARK, 0, 1.0, 0.47, 0.8, 0.44, 0.05, 0);
    GL(0xffa94d, 0, 0.88, 0.5, 0.62, 0.14, 0.012);
    B(CREAM, 0, 0.72, 0.6, 1.1, 0.06, 0.26);
    C(0xf2c14e, 0.22, 0.765, 0.6, 0.17, 0.03, 0);
    C(0xd9534f, 0.22, 0.787, 0.6, 0.12, 0.014, 0);
    B(0x8f3f2c, 0, 1.76, 0, 1.6, 0.12, 1.0);
    B(STEEL, 0, 2.35, -0.12, 0.34, 1.06, 0.34);
    glowSpots.push({
      x: ox + sa * 0.6,
      y: oy + 0.95,
      z: oz + ca * 0.6,
      size: 0.9,
      color: 0xffa94d,
      k: 0.35,
    });
  });
  const pizzaBoxes = it(0.45, 0.5, (r) => {
    const nb = 3 + Math.floor(r * 3);
    for (let i = 0; i < nb; i++)
      B(
        i % 2 ? CREAM : 0xfff1c9,
        (R(i) - 0.5) * 0.05,
        0.03 + i * 0.06,
        0,
        0.42,
        0.055,
        0.42,
        i === 0 || i === nb - 1 ? 1 : 0,
        0,
        (R(i + 5) - 0.5) * 0.5,
      );
    B(RED, 0, nb * 0.06 + 0.006, 0, 0.2, 0.012, 0.2, 0, 0, (R(nb + 4) - 0.5) * 0.5);
  });
  const washer = it(0.82, 1.65, (r) => {
    for (const s of [-1, 1]) {
      const x = s * 0.45;
      B(0xe8e6f2, x, 0.4, 0, 0.8, 0.8, 0.8);
      C(STEEL, x, 0.38, 0.4, 0.27, 0.05, 2, HP);
      C(s < 0 ? 0x9fd8ff : pick(R(2), PASTEL), x, 0.38, 0.42, 0.2, 0.03, 0, HP);
      B(0xc9c6d6, x, 0.73, 0.404, 0.7, 0.09, 0.012, 0);
      B(pick(R(s + 4), [RED, TEAL, 0xffd43b]), x + 0.24, 0.73, 0.414, 0.07, 0.05, 0.012, 0);
    }
    if (r < 0.65) {
      B(0xd8ecf5, -0.45, 1.21, 0, 0.8, 0.8, 0.8);
      C(STEEL, -0.45, 1.21, 0.4, 0.27, 0.05, 2, HP);
      C(DARK, -0.45, 1.21, 0.42, 0.2, 0.03, 0, HP);
    } else {
      C(0x74c0fc, 0.5, 0.94, 0, 0.1, 0.26);
      C(PAPER, 0.5, 1.1, 0, 0.045, 0.06, 0);
    } // a detergent bottle left on top
  });
  const foldTable = it(0.8, 1.1, (r) => {
    B(PAPER, 0, 0.84, 0, 1.6, 0.06, 0.8);
    for (const s of [-1, 1])
      for (const q of [-1, 1]) B(STEEL, s * 0.7, 0.4, q * 0.32, 0.05, 0.8, 0.05, 0);
    for (let i = 0; i < 3; i++) {
      const nk = 1 + Math.floor(R(i) * 3);
      for (let k = 0; k < nk; k++)
        B(
          pick(R(i * 3 + k + 3), [PAPER, 0xbfeaff, 0xffc9d6, 0xd3f9d8]),
          -0.5 + i * 0.48,
          0.905 + k * 0.07,
          (R(i + 7) - 0.5) * 0.2,
          0.36,
          0.065,
          0.3,
          k === nk - 1 ? 1 : 0,
        );
    }
    if (r < 0.5) {
      TP(0x74c0fc, 0.25, 0.2, 0, 0.26, 0.4);
      SP(pick(R(9), PASTEL), 0.22, 0.41, 0, 0.18, 0.09, 0.17, 0);
    }
  });
  const bookcase = it(0.44, 2.3, (r) => {
    B(0x8a5a3c, 0, 1.12, 0, 1.6, 2.24, 0.42);
    for (let j = 0, k = 0; j < 4; j++) {
      const y0 = 0.16 + j * 0.53;
      B(0x4a2f22, 0, y0 + 0.2, 0.19, 1.44, 0.42, 0.06, 0);
      for (let x = -0.68, end = j === 2 && r < 0.5 ? 0.1 : 0.6; x < end; k += 2) {
        const w = 0.1 + R(k) * 0.1,
          hh = 0.26 + R(k + 1) * 0.13;
        B(
          pick(R(k + 40), [RED, 0x3f7cc4, 0x4fa36a, 0xffc94a, 0x8f6fb0, CREAM, 0xff8fa3]),
          x + w / 2,
          y0 + hh / 2,
          0.2,
          w - 0.014,
          hh,
          0.08,
          0,
        );
        x += w;
      }
    }
  });
  const leverFrame = it(0.6, 1.4, () => {
    B(0x3a3654, 0, 0.2, 0, 1.7, 0.4, 0.5);
    B(STEEL, 0, 0.42, 0, 1.6, 0.04, 0.36, 0);
    for (let i = 0; i < 5; i++) {
      const a = i % 2 ? -0.32 : 0.28,
        x = -0.64 + i * 0.32;
      B(
        [RED, 0x3f7cc4, 0xffd43b, RED, PAPER][i],
        x,
        0.44 + Math.cos(a) * 0.42,
        Math.sin(a) * 0.42,
        0.06,
        0.84,
        0.06,
        1,
        a,
      );
      B(DARK, x, 0.44 + Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.08, 0.16, 0.08, 0, a);
    }
  });
  const railMap = it(0.07, 2.45, () => {
    B(0x8a5a3c, 0, 1.8, 0, 1.8, 1.2, 0.06);
    B(0x2f4a3f, 0, 1.8, 0.012, 1.66, 1.06, 0.06, 0);
    for (const [x, y, w] of [
      [0, 2.08, 1.4],
      [-0.12, 1.78, 1.16],
      [0.2, 1.5, 0.9],
    ])
      B(PAPER, x, y, 0.045, w, 0.03, 0.012, 0);
    for (const [x, y, a] of [
      [-0.45, 1.93, 0.75],
      [0.36, 1.93, -0.75],
      [-0.1, 1.64, -0.75],
    ])
      B(PAPER, x, y, 0.045, 0.42, 0.03, 0.012, 0, 0, 0, a);
    for (const [x, y, c] of [
      [-0.7, 2.08, RED],
      [0.1, 2.08, 0xffd43b],
      [0.7, 2.08, RED],
      [-0.7, 1.78, 0x8ce99a],
      [0.46, 1.78, 0xffd43b],
      [-0.25, 1.5, RED],
      [0.65, 1.5, 0x8ce99a],
    ])
      B(c, x, y, 0.054, 0.08, 0.08, 0.012, 0);
  });
  const stainedGlass = it(0.1, 2.62, () => {
    B(DARK, 0, 1.85, 0, 0.96, 1.52, 0.08);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 4; j++)
        GL(
          [RED, 0x3f7cc4, 0xffd43b, 0x4fa36a, 0xb197fc, TEAL, 0xffa94d][(i * 3 + j * 2) % 7],
          -0.28 + i * 0.28,
          1.31 + j * 0.36,
          0.042,
          0.24,
          0.32,
          0.02,
        );
    glowSpots.push({
      x: ox + sa * 0.3,
      y: oy + 1.85,
      z: oz + ca * 0.3,
      size: 1.1,
      color: 0xc9b8ff,
      k: 0.3,
    });
  });
  const pew = it(0.6, 1.15, (r) => {
    B(0x8a5a3c, 0, 0.45, 0.05, 1.8, 0.08, 0.46);
    B(0x7a4f35, 0, 0.76, -0.2, 1.8, 0.7, 0.07);
    for (const s of [-1, 1]) B(0x6b4a34, s * 0.9, 0.52, 0, 0.08, 1.04, 0.58);
    if (r < 0.7) B(0x3f7cc4, 0.3, 0.52, 0.08, 0.2, 0.05, 0.28, 1, 0, r * 2);
  });
  const stove = it(0.72, 3.0, () => {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + 0.5;
      B(DARK, Math.cos(a) * 0.24, 0.08, Math.sin(a) * 0.24, 0.07, 0.16, 0.07, 0);
    }
    C(0x3a3654, 0, 0.56, 0, 0.32, 0.8);
    C(DARK, 0, 0.9, 0, 0.335, 0.05, 0);
    C(0x54506e, 0, 0.985, 0, 0.36, 0.05);
    B(DARK, 0, 0.5, 0.3, 0.3, 0.26, 0.06, 0);
    GL(0xffa94d, 0, 0.5, 0.336, 0.2, 0.14, 0.012);
    C(0x54506e, 0, 2.0, -0.14, 0.09, 2.0);
    SP(0xc9c6d6, 0.1, 1.1, 0.1, 0.13, 0.1, 0.13);
    B(DARK, 0.1, 1.22, 0.1, 0.16, 0.02, 0.03, 0);
    glowSpots.push({
      x: ox + sa * 0.45,
      y: oy + 0.5,
      z: oz + ca * 0.45,
      size: 1.0,
      color: 0xffa94d,
      k: 0.4,
    });
  });
  const bunk = it(0.95, 1.85, (r) => {
    for (const s of [-1, 1])
      for (const q of [-1, 1]) B(WOODC, s * 0.92, 0.9, q * 0.42, 0.08, 1.8, 0.08);
    for (const y of [0.4, 1.3]) {
      B(WOODC, 0, y, 0, 1.84, 0.08, 0.84, 0);
      B(PAPER, 0, y + 0.11, 0, 1.74, 0.14, 0.78);
      B(y < 1 === r < 0.5 ? RED : 0x4fa36a, 0.3, y + 0.19, 0, 1.1, 0.03, 0.8, 0);
      B(CREAM, -0.64, y + 0.22, 0, 0.36, 0.1, 0.5, 0);
    }
    for (let i = 0; i < 3; i++) B(0x8a5a3c, 0.62, 0.55 + i * 0.3, 0.47, 0.34, 0.04, 0.04, 0);
  });
  const valleyMap = it(0.07, 2.4, () => {
    B(0x8a5a3c, 0, 1.8, 0, 1.5, 1.1, 0.06);
    B(0xf4ecd8, 0, 1.8, 0.012, 1.36, 0.96, 0.06, 0);
    for (const [x, y, w, hh] of [
      [-0.35, 2.0, 0.46, 0.3],
      [0.3, 1.62, 0.5, 0.36],
      [0.4, 2.08, 0.3, 0.2],
    ])
      B(0x8fcf8a, x, y, 0.045, w, hh, 0.012, 0);
    for (const [x, y, a] of [
      [-0.3, 1.6, 0.6],
      [0.02, 1.84, 0.9],
      [0.2, 2.1, 0.3],
    ])
      B(0x74c0fc, x, y, 0.05, 0.44, 0.05, 0.012, 0, 0, 0, a);
    for (const a of [0.78, -0.78]) B(RED, 0.45, 1.84, 0.056, 0.2, 0.04, 0.012, 0, 0, 0, a);
  });
  const liftPanel = it(0.07, 2.0, () => {
    B(STEEL, 0, 1.5, 0, 0.5, 0.9, 0.06);
    B(DARK, 0, 1.72, 0.034, 0.36, 0.3, 0.012, 0);
    prim(BLADE, 0xffc94a, 0, 1.63, 0.044, 0.1, 0.18, 0.004, 0);
    for (let i = 0; i < 4; i++) {
      B(DARK, -0.15 + i * 0.1, 1.3, 0.034, 0.07, 0.14, 0.012, 0);
      if (i < 1) B(0x8ce99a, -0.15, 1.3, 0.044, 0.04, 0.1, 0.012, 0);
    }
  });
  const departures = it(0.1, 2.6, () => {
    B(DARK, 0, 2.02, 0, 1.7, 1.06, 0.08);
    B(PAPER, 0, 2.44, 0.042, 1.5, 0.1, 0.012, 0);
    for (let j = 0; j < 4; j++) {
      B(
        j === 1 ? RED : 0xffc94a,
        -0.28,
        2.24 - j * 0.19,
        0.042,
        [0.9, 0.7, 0.96, 0.6][j],
        0.09,
        0.012,
        0,
      );
      B(0xffc94a, 0.58, 2.24 - j * 0.19, 0.042, 0.3, 0.09, 0.012, 0);
    }
  });
  const luggage = it(0.6, 1.25, (r) => {
    B(0xc9a04a, 0, 0.2, 0, 1.1, 0.06, 0.55);
    for (const s of [-1, 1]) {
      C(0xc9a04a, s * 0.52, 0.72, -0.22, 0.025, 1.0, 0);
      B(DARK, s * 0.4, 0.08, 0, 0.12, 0.16, 0.5, 0);
    }
    B(0xc9a04a, 0, 1.2, -0.22, 1.08, 0.04, 0.04, 0);
    B(0x8a5a3c, -0.2, 0.43, 0, 0.6, 0.38, 0.42);
    B(RED, 0.33, 0.37, 0.02, 0.36, 0.26, 0.4);
    B(0x3f7cc4, -0.1, 0.73, 0, 0.5, 0.2, 0.36, 1, 0, r * 0.4);
    B(CREAM, -0.2, 0.43, 0.215, 0.12, 0.06, 0.012, 0);
  });
  const peachShelf = it(0.5, 1.95, () => {
    for (const s of [-1, 1])
      for (const q of [-1, 1]) B(STEEL, s * 0.74, 0.96, q * 0.2, 0.05, 1.92, 0.05, 0);
    for (let j = 0; j < 4; j++) {
      const y = 0.15 + j * 0.55;
      B(0xc9c6d6, 0, y, 0, 1.5, 0.04, 0.46, j === 3 ? 1 : 0);
      if (j < 3)
        for (let i = 0; i < 5; i++)
          if (R(j * 5 + i) < 0.85) {
            const x = -0.56 + i * 0.28,
              z = (i % 2) * 0.1 - 0.05;
            C(0xffa94d, x, y + 0.115, z, 0.085, 0.19, i === 0 ? 2 : 0);
            C(CREAM, x, y + 0.115, z, 0.089, 0.08, 0);
          }
    }
  });
  const ammoCrates = it(0.7, 1.15, (r) => {
    B(OLIVE, 0, 0.21, 0, 1.3, 0.42, 0.6);
    B(0x5f6e42, -0.15, 0.62, 0, 0.9, 0.38, 0.56, 1, 0, (r - 0.5) * 0.3);
    B(0xffd43b, 0.1, 0.21, 0.306, 0.4, 0.1, 0.012, 0);
    for (const s of [-1, 1]) B(DARK, s * 0.4, 0.3, 0.306, 0.1, 0.03, 0.012, 0);
    D(0x5f6e42, 0.46, 0.42, 0.04, 0.16, 0.14, 0.18);
    B(0x4f5a3a, -0.18, 0.91, 0, 0.3, 0.2, 0.16);
  });
  const toolChest = it(0.55, 1.3, (r) => {
    B(RED, 0, 0.56, 0, 0.9, 0.9, 0.5);
    B(RED, 0, 1.13, 0, 0.86, 0.22, 0.46);
    B(DARK, 0, 0.06, 0, 0.8, 0.12, 0.4, 0);
    for (let i = 0; i < 4; i++) {
      B(DARK, 0, 0.3 + i * 0.2, 0.252, 0.84, 0.02, 0.012, 0);
      B(STEEL, 0, 0.38 + i * 0.2, 0.26, 0.4, 0.03, 0.02, 0);
    }
    if (r < 0.7) C(DARK, 0.68, 0.3, 0.05, 0.3, 0.2, 2, HP - 0.3);
  });
  const pieRack = it(0.5, 1.75, () => {
    for (const s of [-1, 1])
      for (const q of [-1, 1]) B(STEEL, s * 0.42, 0.86, q * 0.2, 0.04, 1.72, 0.04, 0);
    for (let j = 0; j < 4; j++) {
      const y = 0.3 + j * 0.42;
      B(0xc9c6d6, 0, y, 0, 0.86, 0.03, 0.44, j === 3 ? 1 : 0);
      for (const s of [-1, 1])
        if (R(j * 2 + s + 1) < 0.8) {
          C(0xd9a05a, s * 0.2, y + 0.05, 0, 0.17, 0.07, s < 0 ? 2 : 0);
          C(
            pick(R(j + s + 9), [0xfff1c9, 0xd9534f, 0xffc94a]),
            s * 0.2,
            y + 0.09,
            0,
            0.13,
            0.014,
            0,
          );
        }
    }
  });
  const privacyScreen = it(0.3, 1.8, () => {
    for (let i = 0; i < 3; i++) {
      B(0x9fe3cf, -0.62 + i * 0.62, 1.05, 0, 0.56, 1.4, 0.03);
      for (const s of [-1, 1]) B(STEEL, -0.62 + i * 0.62 + s * 0.29, 0.9, 0, 0.03, 1.8, 0.03, 0);
    }
    B(PAPER, 0, 1.35, 0.03, 0.3, 0.3, 0.02, 0);
    B(RED, 0, 1.35, 0.046, 0.2, 0.06, 0.012, 0);
    B(RED, 0, 1.35, 0.046, 0.06, 0.2, 0.012, 0);
  });
  const palletJack = it(0.7, 1.25, (r) => {
    for (const s of [-1, 1]) B(0xffc94a, 0.1, 0.08, s * 0.18, 1.1, 0.06, 0.14);
    B(0xffc94a, -0.5, 0.3, 0, 0.2, 0.5, 0.4);
    C(DARK, -0.64, 0.82, 0, 0.025, 0.9, 0, 0, 0.3);
    B(DARK, -0.78, 1.24, 0, 0.05, 0.05, 0.3, 0);
    B(0xc8a06a, 0.22, 0.37, 0, 0.7, 0.5, 0.56);
    B(0xd4ae78, 0.2, 0.79, 0, 0.5, 0.32, 0.44, 1, 0, r);
  });
  const ticketMachine = it(0.5, 1.75, () => {
    B(0xffd43b, 0, 0.87, 0, 0.7, 1.7, 0.5);
    B(DARK, 0, 0.06, 0, 0.72, 0.12, 0.52, 0);
    B(DARK, 0, 1.3, 0.256, 0.46, 0.32, 0.012, 0);
    GL(0x9fe8ff, 0, 1.3, 0.268, 0.38, 0.24, 0.012);
    B(DARK, 0, 0.98, 0.256, 0.3, 0.04, 0.012, 0);
    B(0x3f7cc4, 0, 1.6, 0.256, 0.3, 0.14, 0.012, 0);
    B(STEEL, 0, 0.72, 0.28, 0.3, 0.05, 0.08, 0);
  });
  const bigPlush = it(0.95, 1.5, (r) => {
    const c = pick(r, [0xfff1e0, 0xffc9d6, 0xc9b8ff, 0xbfeaff]);
    SP(c, 0, 0.42, 0, 0.48, 0.42, 0.42);
    SP(c, 0, 0.96, 0.06, 0.36, 0.32, 0.33);
    for (const s of [-1, 1]) {
      B(c, s * 0.18, 1.34, 0.04, 0.12, 0.34, 0.08, 1, 0, 0, -s * 0.2);
      B(DARK, s * 0.13, 0.99, 0.378, 0.1, 0.024, 0.012, 0);
      SP(c, s * 0.44, 0.5, 0.1, 0.14, 0.2, 0.14, 0);
      SP(c, s * 0.22, 0.13, 0.36, 0.16, 0.12, 0.18, 0);
    }
    SP(0xff8fa3, 0, 0.9, 0.385, 0.045, 0.035, 0.03, 0);
  });
  const coffeeBar = it(0.6, 1.35, () => {
    B(WOODC, 0, 0.44, 0, 1.35, 0.88, 0.56);
    B(CREAM, 0, 0.9, 0, 1.4, 0.05, 0.6, 0);
    B(DARK, -0.35, 1.12, -0.05, 0.34, 0.38, 0.3);
    C(STEEL, -0.35, 1.08, 0.1, 0.09, 0.24, 0);
    GL(0xffa94d, -0.22, 1.24, 0.11, 0.04, 0.04, 0.01);
    for (let i = 0; i < 3; i++)
      C(i === 1 ? 0x2bb3c2 : PAPER, 0.12 + i * 0.18, 0.98, 0.04, 0.05, 0.11, 0);
  });
  const vipSofa = it(0.85, 0.95, () => {
    B(0x54408a, 0, 0.24, 0.05, 1.75, 0.36, 0.72);
    B(0x6b52c9, 0, 0.62, -0.24, 1.75, 0.58, 0.22);
    for (const s of [-1, 1]) B(0x6b52c9, s * 0.82, 0.44, 0.04, 0.18, 0.42, 0.74);
    for (const x of [-0.46, 0.46]) B(0xffd6e3, x, 0.48, 0.02, 0.32, 0.24, 0.22, 1, 0, 0.15);
    for (const s of [-1, 1]) B(0xc9a04a, s * 0.76, 0.04, 0.26, 0.08, 0.08, 0.08, 0);
  });
  const eegCart = it(0.5, 1.5, () => {
    B(0xe8e6f2, 0, 0.52, 0, 0.6, 0.8, 0.45);
    B(DARK, 0, 0.07, 0, 0.5, 0.14, 0.36, 0);
    C(STEEL, 0, 0.97, 0, 0.03, 0.1, 0);
    B(DARK, 0, 1.24, 0, 0.6, 0.44, 0.1);
    for (let i = 0; i < 5; i++)
      GL(0x8ce99a, -0.2 + i * 0.1, 1.24 + [0, 0.09, -0.1, 0.05, 0][i], 0.056, 0.09, 0.026, 0.012);
    SP(0x9fe3cf, 0.42, 0.14, 0.1, 0.13, 0.1, 0.13);
    B(DARK, 0.3, 0.5, 0.228, 0.012, 0.7, 0.012, 0);
  });
  const chairBank = it(1.1, 0.9, (r) => {
    const c = pick(r, [0x74c0fc, 0x39c5bb, 0xffa94d]);
    B(STEEL, 0, 0.36, 0, 1.7, 0.06, 0.1, 0);
    for (const s of [-1, 1]) B(STEEL, s * 0.7, 0.18, 0, 0.06, 0.36, 0.9, 0);
    for (const q of [-1, 1]) {
      B(c, 0, 0.44, q * 0.31, 1.66, 0.07, 0.44);
      for (let i = -1; i <= 1; i++) B(c, i * 0.56, 0.7, q * 0.07, 0.5, 0.36, 0.05);
    }
  });
  const napPod = it(0.9, 1.1, (r) => {
    B(0x54506e, 0, 0.1, 0, 1.5, 0.2, 0.7);
    prim(CYL, 0xe8e6f2, 0, 0.6, 0, 0.42, 1.1, 0.42, 2, 0, 0, HP);
    for (const s of [-1, 1]) SP(0xe8e6f2, s * 0.55, 0.6, 0, 0.42, 0.42, 0.42);
    GL(0x9fe8d8, 0.1, 0.845, 0.355, 0.8, 0.2, 0.02, -0.61);
    B(pick(r, [0x8ce99a, 0xffd43b, 0xff8fa3]), -0.6, 0.24, 0.352, 0.1, 0.06, 0.012, 0);
    B(TEAL, 0, 0.22, 0.352, 0.7, 0.03, 0.012, 0);
    glowSpots.push({
      x: ox + sa * 0.5,
      y: oy + 0.85,
      z: oz + ca * 0.5,
      size: 0.9,
      color: 0x9fe8d8,
      k: 0.22,
    });
  });
  const posterCase = it(0.1, 2.5, (r) => {
    B(DARK, 0, 1.6, 0, 1.1, 1.6, 0.08);
    B(pick(r, [0x3b3a66, 0x8f6fb0, 0x3f7cc4, 0xd9534f]), 0, 1.6, 0.012, 0.94, 1.4, 0.08, 0);
    B(CREAM, 0, 2.1, 0.05, 0.7, 0.14, 0.012, 0);
    B(pick(R(1), PASTEL), 0, 1.52, 0.05, 0.5, 0.5, 0.012, 0, 0, 0, R(2) < 0.5 ? 0.78 : 0);
    B(CREAM, 0, 1.06, 0.05, 0.5, 0.06, 0.012, 0);
    for (let i = 0; i < 5; i++) GL(0xffe9b0, -0.4 + i * 0.2, 2.45, 0.02, 0.06, 0.06, 0.04);
  });
  /** The glass popper of a popcorn machine, its base at height `y0`. */
  const popper = (x: number, y0: number, z: number) => {
    B(RED, x, y0 + 0.05, z, 0.66, 0.1, 0.46);
    B(0xfff3bf, x, y0 + 0.36, z, 0.6, 0.52, 0.4);
    B(0xffd43b, x, y0 + 0.2, z, 0.62, 0.2, 0.42, 0);
    B(RED, x, y0 + 0.67, z, 0.72, 0.1, 0.52);
  };
  const popcornCart = it(0.6, 1.7, () => {
    B(RED, 0, 0.52, 0, 0.8, 0.76, 0.5);
    for (const s of [-1, 1]) C(DARK, s * 0.3, 0.16, 0.27, 0.16, 0.05, 2, HP);
    for (let i = 0; i < 4; i++) B(CREAM, -0.3 + i * 0.2, 0.52, 0.256, 0.08, 0.7, 0.012, 0);
    popper(0, 0.9, 0);
  });
  const toyShelf = it(0.5, 1.95, (r) => {
    const c = pick(r, [0xff8fa3, 0x74c0fc, 0xffd43b, 0x8ce99a, 0xb197fc]);
    for (const s of [-1, 1]) B(c, s * 0.76, 0.95, 0, 0.06, 1.9, 0.46);
    B(CREAM, 0, 0.95, -0.2, 1.46, 1.9, 0.05, 0);
    for (let j = 0; j < 4; j++) {
      const y = 0.12 + j * 0.58;
      B(c, 0, y, 0, 1.46, 0.05, 0.46, j === 3 ? 1 : 0);
      if (j === 3) break;
      for (let i = 0; i < 3; i++) {
        const x = -0.46 + i * 0.46,
          t = Math.floor(R(j * 3 + i) * 4),
          tc = pick(R(j * 3 + i + 11), PASTEL),
          b = y + 0.025;
        if (t === 0) SP(tc, x, b + 0.15, 0.02, 0.15, 0.15, 0.15, i === 1 ? 2 : 0);
        else if (t === 1) {
          B(tc, x, b + 0.09, 0, 0.18, 0.18, 0.18, 0);
          B(pick(R(i + 20), PASTEL), x + 0.03, b + 0.26, 0, 0.16, 0.16, 0.16, 0, 0, 0.5);
        } else if (t === 2) {
          SP(tc, x, b + 0.12, 0, 0.13, 0.12, 0.12, 0);
          SP(tc, x, b + 0.3, 0.01, 0.1, 0.09, 0.09, 0);
          for (const s of [-1, 1]) B(tc, x + s * 0.05, b + 0.42, 0, 0.04, 0.1, 0.03, 0);
        } else {
          C(PAPER, x, b + 0.14, 0, 0.07, 0.28, 0);
          K(RED, x, b + 0.36, 0, 0.08, 0.16, 0);
        }
      }
    }
  });
  const toyBin = it(0.8, 0.75, (r) => {
    TP(pick(r, PASTEL), 0, 0.25, 0, 0.42, 0.5);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + r * 5;
      SP(
        pick(R(i), [RED, 0x74c0fc, 0xffd43b, 0x8ce99a, 0xff8fa3]),
        Math.cos(a) * (i ? 0.2 : 0),
        0.52 + (i % 2) * 0.06,
        Math.sin(a) * (i ? 0.2 : 0),
        0.13,
        0.13,
        0.13,
        i < 2 ? 2 : 0,
      );
    }
    SP(pick(R(8), PASTEL), 0.6, 0.13, 0.2, 0.13);
  });
  /** A fish lying on ice at (x, y, z), `l` long, turned `a`. */
  const fish = (x: number, y: number, z: number, l: number, a: number, k: number) => {
    const c = pick(k, [0xb8c4d6, 0xb8c4d6, 0xff9fb0, 0x9fb8d8, 0xffc078]);
    prim(BALL_S, c, x, y, z, l / 2, l * 0.1, l * 0.16, 0, 0, a, 0);
    prim(
      BLADE,
      c,
      x - Math.cos(a) * l * 0.5,
      y,
      z + Math.sin(a) * l * 0.5,
      l * 0.03,
      l * 0.22,
      l * 0.16,
      0,
      0,
      a,
      HP,
    );
  };
  const iceCrate = it(0.62, 0.95, (r) => {
    const nk = r < 0.45 ? 1 : 2,
      top = nk * 0.42;
    for (let k = 0; k < nk; k++) {
      B(0xe8f4f8, 0, 0.2 + k * 0.42, 0, 0.8, 0.4, 0.58, 1, 0, k ? (R(1) - 0.5) * 0.24 : 0);
      if (!k) B(TEAL, 0, 0.2, 0.292, 0.5, 0.1, 0.012, 0);
    }
    B(ICE, 0, top + 0.005, 0, 0.7, 0.05, 0.48, 0, 0, nk > 1 ? (R(1) - 0.5) * 0.24 : 0);
    for (let i = 0; i < 3; i++)
      SP(ICE, -0.22 + i * 0.22, top + 0.04, (R(i + 2) - 0.5) * 0.25, 0.09, 0.05, 0.08, 0);
    fish(0.05, top + 0.09, 0.02, 0.5, (R(6) - 0.5) * 1.2, R(7));
  });
  const fishTubs = it(0.6, 0.62, (r) => {
    for (const s of [-1, 1]) {
      TP(s < 0 ? 0x3f7cc4 : TEAL, s * 0.32, 0.2, 0, 0.27, 0.4);
      C(0x9fd8ff, s * 0.32, 0.385, 0, 0.22, 0.03, 0);
    }
    fish(-0.32, 0.43, 0, 0.34, r * 3, r);
    if (r < 0.5) B(STEEL, 0.32, 0.5, 0, 0.04, 0.3, 0.04, 0, 0.4);
  });
  const fishStall = it(1.0, 1.15, (r) => {
    for (const s of [-1, 1])
      for (const q of [-1, 1]) B(0x54506e, s * 0.75, 0.39, q * 0.36, 0.06, 0.78, 0.06, 0);
    B(WOODC, 0, 0.8, 0, 1.7, 0.06, 0.9);
    B(ICE, 0, 0.92, 0, 1.6, 0.12, 0.8, 1, 0.1);
    for (let i = 0; i < 4; i++)
      fish(
        -0.54 + i * 0.36,
        1.0 - (R(i + 3) - 0.5) * 0.05,
        (R(i + 3) - 0.5) * 0.4,
        0.4,
        HP + (R(i) - 0.5) * 0.8,
        R(i + 8),
      );
    B(PAPER, 0.6, 1.14, -0.3, 0.16, 0.12, 0.012, 0);
    B(STEEL, 0.6, 1.02, -0.3, 0.015, 0.14, 0.015, 0);
    if (r < 0.45) {
      for (const s of [-1, 1])
        for (const q of [-1, 1]) C(STEEL, s * 0.82, 1.25, q * 0.42, 0.03, 2.5, 0);
      B(DARK, 0, 2.5, 0, 1.84, 0.04, 1.3, 1, 0.14);
      for (let i = 0; i < 4; i++)
        B(i % 2 ? CREAM : TEAL, -0.675 + i * 0.45, 2.53, 0, 0.45, 0.04, 1.28, 0, 0.14);
    }
  });
  const pipeManifold = it(0.5, 3.4, (r) => {
    for (let i = 0; i < 3; i++) {
      const x = -0.4 + i * 0.4;
      C([0x8f93a8, 0xb46a4a, 0xffd43b][i], x, 1.7, -0.06, 0.08, 3.4);
      C(DARK, x, 0.5, -0.06, 0.105, 0.06, 0);
      C(DARK, x, 2.6, -0.06, 0.105, 0.06, 0);
    }
    prim(CYL, STEEL, 0, 0.95, 0.07, 0.065, 1.3, 0.065, 2, 0, 0, HP);
    const v = -0.4 + Math.floor(r * 3) * 0.4;
    C(STEEL, v, 1.3, 0.08, 0.03, 0.2, 0, HP);
    C(RED, v, 1.3, 0.19, 0.15, 0.03, 2, HP);
    C(PAPER, v > 0.2 ? -0.4 : 0.4, 1.7, 0.06, 0.09, 0.03, 0, HP);
  });
  const valveStand = it(0.5, 1.15, (r) => {
    C(0x54506e, 0, 0.03, 0, 0.22, 0.06, 0);
    C(0x6f7f9a, 0, 0.45, 0, 0.1, 0.84);
    C(0x6f7f9a, 0, 0.3, -0.24, 0.08, 0.5, 2, HP);
    C(DARK, 0, 0.9, 0, 0.13, 0.06, 0);
    C(r < 0.6 ? RED : 0xffd43b, 0, 1.0, 0.03, 0.24, 0.04, 2, 0.5);
    B(0xffd43b, 0.11, 0.6, 0.02, 0.012, 0.14, 0.1, 0);
  });
  const fumeHood = it(0.7, 2.9, () => {
    B(0xc9c6d6, 0, 0.45, 0, 1.4, 0.9, 0.66);
    B(DARK, 0, 0.925, 0, 1.46, 0.05, 0.7);
    B(0xe8e6f2, 0, 1.76, -0.05, 1.4, 1.1, 0.56);
    B(0x3b3a66, 0, 1.52, 0.236, 1.2, 0.6, 0.012, 0);
    B(STEEL, 0, 1.2, 0.25, 1.24, 0.04, 0.03, 0);
    B(0xffd43b, 0.5, 2.1, 0.236, 0.16, 0.16, 0.012, 0, 0, 0, 0.78);
    for (let i = 0; i < 3; i++)
      C([0x8ce99a, 0x74c0fc, 0xffa94d][i], -0.36 + i * 0.2, 1.03, 0.28, 0.05, 0.16, 0);
    C(STEEL, 0, 2.6, -0.1, 0.14, 0.58);
  });
  const labBench = it(0.7, 1.35, (r) => {
    B(0xe8e6f2, 0, 0.45, 0, 1.6, 0.9, 0.66);
    B(DARK, 0, 0.925, 0, 1.66, 0.05, 0.7);
    for (const s of [-1, 1]) B(STEEL, s * 0.4, 0.5, 0.336, 0.2, 0.03, 0.012, 0);
    K(pick(r, [0x8ce99a, 0x74c0fc, 0xff8fa3]), -0.5, 1.06, 0.05, 0.1, 0.22, 2);
    C(PAPER, -0.5, 1.2, 0.05, 0.03, 0.08, 0);
    B(WOODC, 0, 0.99, 0.05, 0.4, 0.08, 0.12, 0);
    for (let i = 0; i < 3; i++)
      C(pick(R(i), [0x8ce99a, 0xffd43b, 0xb197fc]), -0.12 + i * 0.12, 1.08, 0.05, 0.025, 0.18, 0);
    B(DARK, 0.5, 1.0, 0, 0.18, 0.1, 0.24);
    B(DARK, 0.5, 1.18, -0.06, 0.07, 0.3, 0.07, 0, 0.2);
    C(STEEL, 0.5, 1.3, 0.03, 0.045, 0.12, 0, 0.5);
  });
  const logPile = it(0.95, 0.9, () => {
    let k = 0;
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 3 - j; i++, k++) {
        const x = (R(k) - 0.5) * 0.14,
          y = 0.155 + j * 0.265,
          z = (i - (2 - j) / 2) * 0.31,
          rr = 0.15 + (R(k + 9) - 0.5) * 0.02;
        prim(CYL, k % 2 ? 0x8a5a3c : 0x7a4f35, x, y, z, rr, 1.8, rr, 2, 0, 0, HP);
        for (const s of [-1, 1]) C(0xd9b98a, x + s * 0.905, y, z, 0.115, 0.012, 0, 0, HP);
      }
  });
  const plankStack = it(0.7, 0.75, (r) => {
    for (const s of [-1, 1]) B(0x7a4f35, s * 0.6, 0.04, 0, 0.1, 0.08, 0.6, 0);
    for (let j = 0; j < 5; j++)
      B(
        j % 2 ? 0xd9b98a : 0xc8a06a,
        (R(j) - 0.5) * 0.1,
        0.13 + j * 0.105,
        0,
        1.8,
        0.1,
        j === 4 ? 0.36 : 0.6,
        j === 4 || j === 0 ? 1 : 0,
        0,
        (R(j + 5) - 0.5) * 0.06,
      );
    if (r < 0.5) B(0xe8c98a, 0.2, 0.68, 0.1, 1.5, 0.05, 0.2, 1, 0, 0.35);
  });
  const leanPlanks = it(0.5, 2.55, (r) => {
    const nk = 4 + Math.floor(r * 2);
    for (let i = 0; i < nk; i++)
      B(
        i % 2 ? 0xd9b98a : 0xc8a06a,
        -0.13 * (nk - 1) + i * 0.26,
        1.24,
        0,
        0.2,
        2.5 - R(i) * 0.4,
        0.04,
        1,
        -0.15 - R(i + 3) * 0.05,
        0,
        (R(i + 6) - 0.5) * 0.07,
      );
  });
  const sawBench = it(1.0, 1.3, (r) => {
    for (const s of [-1, 1])
      for (const q of [-1, 1]) B(0x54506e, s * 0.9, 0.38, q * 0.38, 0.08, 0.76, 0.08, 0);
    B(0x6f7f9a, 0, 0.8, 0, 2.0, 0.08, 0.9);
    C(0xc9c6d6, 0.2, 0.84, 0, 0.42, 0.025, 2, HP);
    C(DARK, 0.2, 0.84, 0, 0.1, 0.05, 0, HP);
    B(RED, 0, 0.9, -0.38, 1.9, 0.12, 0.05);
    prim(CYL, 0x8a5a3c, -0.52, 0.99, 0.24, 0.15, 0.9, 0.15, 2, 0, 0, HP);
    B(0x4fa36a, 0.7, 0.4, 0, 0.4, 0.4, 0.5);
    D(0xe8c98a, 0.4 + r * 0.3, 0, 0.72, 0.36, 0.16, 0.3, 0);
  });
  const wheelStop = it(0.22, 0.14, () => {
    B(0xc9c6d6, 0, 0.07, 0, 1.6, 0.14, 0.22);
    for (const s of [-1, 1]) B(0xffd43b, s * 0.45, 0.076, 0, 0.3, 0.146, 0.226, 0);
  });
  /** A crate of produce standing on a surface at height `y0`. */
  const produce = (x: number, y0: number, z: number, k: number) => {
    const c = pick(k, [0xffa94d, RED, 0x8ce99a, 0x8f6fb0, 0xffd43b]);
    B(WOODC, x, y0 + 0.09, z, 0.5, 0.18, 0.62, 1);
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 3; j++)
        SP(c, x - 0.12 + i * 0.24, y0 + 0.2, z - 0.2 + j * 0.2, 0.105, 0.095, 0.105, 0);
  };
  /** A seven-segment digit `s` tall and `s / 2` wide, centred at (x, y) on the plane z. */
  const SEG: Record<number, string> = {
    0: 'abcdef',
    1: 'bc',
    2: 'abged',
    3: 'abgcd',
    4: 'fgbc',
    5: 'afgcd',
  };
  const digit = (c: number, dgt: number, x: number, y: number, z: number, s: number) => {
    const w = s * 0.14;
    for (const ch of SEG[dgt] ?? '') {
      if (ch === 'a' || ch === 'g' || ch === 'd')
        B(c, x, y + (ch === 'a' ? s / 2 : ch === 'd' ? -s / 2 : 0), z, s / 2 + w, w, 0.012, 0);
      else
        B(
          c,
          x + (ch === 'b' || ch === 'c' ? s / 4 : -s / 4),
          y + (ch === 'b' || ch === 'f' ? s / 4 : -s / 4),
          z,
          w,
          s / 2 + w,
          0.012,
          0,
        );
    }
  };

  // -------------------------------------------------------------------- kits
  const K_STREET = [
    bin,
    bin,
    bags,
    bags,
    hydrant,
    bollard,
    newsbox,
    newsbox,
    cone,
    meter,
    sign,
    bike,
    planter,
    planter,
    boxes,
    boxes,
    sawhorse,
    cardboard,
    scooter,
    postbox,
    vending,
    aboard,
    bottleCrate,
  ];
  const K_SUBURB_ST = [
    wheelie,
    wheelie,
    wheelie,
    bags,
    hydrant,
    cone,
    tricycle,
    scooter,
    bike,
    boxes,
    planter,
    sign,
    postbox,
    bushlet,
    ball,
  ];
  const K_PARKING = [
    cone,
    cone,
    cone,
    sawhorse,
    tyres,
    drum,
    bollard,
    bollard,
    boxes,
    bin,
    jerry,
    sign,
    bags,
  ];
  const K_HOSP = [
    gurney,
    gurney,
    wheelchair,
    wheelchair,
    ivStand,
    ivStand,
    chair,
    seatRow,
    seatRow,
    plant,
    cabinet,
    crashCart,
    crashCart,
    wetSign,
    o2,
    laundryCart,
    medBin,
    waterCooler,
    mopBucket,
    boxes,
  ];
  // Hospital corridors (ch2): big things parked along the wall, and slim things tucked in beside them.
  const K_CORR_BIG = [
    gurney,
    seatRow,
    linenCart,
    wardBed,
    crashCart,
    cabinet,
    laundryCart,
    gurney,
    supplyBoxes,
    wheelchair,
    wardBed,
    waterCooler,
    seatRow,
    plant,
  ];
  const K_CORR_SMALL = [
    ivStand,
    o2,
    medBin,
    bioBin,
    wetSign,
    plant,
    chair,
    wheelchair,
    boxes,
    mopBucket,
    ivStand,
  ];
  const K_LAB = [
    cabinet,
    cabinet,
    chair,
    plant,
    o2,
    crashCart,
    medBin,
    boxes,
    waterCooler,
    gasCyl,
    drum,
    mopBucket,
  ];
  const K_MALL = [
    lowBench,
    lowBench,
    palm,
    palm,
    kiosk,
    dressForm,
    dressForm,
    rack,
    rack,
    shopBags,
    shopBags,
    cafeSet,
    vending,
    stanchion,
    trashcan,
    trashcan,
    aboard,
    plant,
    boxes,
  ];
  const K_SHOP = [
    boxes,
    boxes,
    chair,
    plant,
    vending,
    trashcan,
    cabinet,
    bookStack,
    bottleCrate,
    shopBags,
    mopBucket,
    stackChairs,
    lowBench,
  ];
  const K_HOME = [
    chair,
    plant,
    boxes,
    backpack,
    bookStack,
    cabinet,
    shopBags,
    laundryBasket,
    ball,
    lowBench,
  ];
  const K_PLANT = [
    drum,
    drum,
    palletGoods,
    toolbox,
    gasCyl,
    lockers,
    hoseCoil,
    sacks,
    handTruck,
    jerry,
    cabinet,
    mopBucket,
    pipeStack,
    cone,
    boxes,
  ];
  const K_INDUS = [
    palletGoods,
    palletGoods,
    drum,
    drum,
    drum,
    hoseCoil,
    tyres,
    tyres,
    toolbox,
    sacks,
    gasCyl,
    spool,
    handTruck,
    jerry,
    cone,
    sawhorse,
    pipeStack,
    boxes,
    bags,
  ];
  const K_RAIL = [
    sleepers,
    sleepers,
    sleepers,
    drum,
    tyres,
    sacks,
    spool,
    palletGoods,
    pipeStack,
    bushlet,
    rocks,
    toolbox,
    jerry,
  ];
  const K_YARD = [
    gnome,
    hoseCoil,
    lawnChair,
    lawnChair,
    bbq,
    flamingo,
    wheelie,
    tricycle,
    ball,
    planter,
    birdBath,
    pickets,
    bushlet,
    woodpile,
    fern,
  ];
  const K_FOREST = [
    fern,
    fern,
    fern,
    fern,
    fern,
    log,
    log,
    stump,
    stump,
    mushrooms,
    mushrooms,
    rocks,
    rocks,
    bushlet,
    birdhouse,
    woodpile,
  ];
  const K_PARK = [bushlet, bushlet, planter, bin, lowBench, rocks, fern, birdBath, bike];
  const K_BEACH = [log, log, rocks, rocks, umbrella, umbrella, ball, lawnChair, bottleCrate];
  const K_BOARDWALK = [
    aboard,
    bin,
    planter,
    lowBench,
    umbrella,
    ball,
    boxes,
    bottleCrate,
    vending,
    shopBags,
  ];
  const K_AQUA = [
    stanchion,
    stanchion,
    lowBench,
    wetSign,
    mopBucket,
    trashcan,
    waterCooler,
    hoseCoil,
  ];
  const K_COAST_SHOP = [
    rack,
    plush,
    shopBags,
    balloons,
    cafeSet,
    boxes,
    trashcan,
    lowBench,
    vending,
    aboard,
  ];
  const K_SAFE = [
    sleepingBag,
    sleepingBag,
    supplyCrate,
    supplyCrate,
    radioCrate,
    candles,
    candles,
    jugs,
    cans,
    backpack,
    lantern,
    bookStack,
    boxes,
  ];
  const K_ROAD = [cone, cone, sawhorse, cardboard, boxes, bags];
  const K_ROOF = [
    acUnit,
    acUnit,
    acTwin,
    roofVent,
    roofVent,
    gooseneck,
    roofBox,
    roofBox,
    boxes,
    bags,
    cone,
    hoseCoil,
    toolbox,
    pipeStack,
    jerry,
    bottleCrate,
  ];
  const K_DECK = [toolbox, jerry, cone, hoseCoil, gooseneck, roofBox, bags];
  const K_HINT: Record<number, Item[]> = {
    [HINT.ARCADE]: [arcade, arcade, arcade, arcade, vending, trashcan, stanchion],
    [HINT.TOYS]: [plush, plush, plush, shopBags, rack, boxes, balloons, ball],
    [HINT.GIFT]: [balloons, balloons, plush, plant, shopBags, rack],
    [HINT.FOOD]: [
      cafeSet,
      cafeSet,
      trashcan,
      aboard,
      vending,
      plant,
      stackChairs,
      bottleCrate,
      boxes,
    ],
    [HINT.SCHOOL]: [
      chair,
      backpack,
      backpack,
      ball,
      ball,
      bookStack,
      cabinet,
      plant,
      stackChairs,
      lockers,
    ],
    [HINT.BOOKS]: [bookStack, bookStack, bookStack, chair, plant, cabinet, boxes, lowBench],
    [HINT.OFFICE]: [cabinet, cabinet, chair, plant, waterCooler, boxes, bookStack, trashcan],
    [HINT.LAUNDRY]: [laundryBasket, laundryBasket, laundryCart, boxes, chair, mopBucket],
    [HINT.PLANT_AQ]: K_PLANT,
    [HINT.PAVILION]: [
      plush,
      plush,
      laundryBasket,
      linenCart,
      lowBench,
      sleepingBag,
      plant,
      candles,
      bookStack,
    ],
  };

  // Signature rooms (`SG`) swap the chapter's stock kit for their own trade's.
  const SIGKIT: (Item[] | undefined)[] = [];
  SIGKIT[SG.PIZZA] = [
    cafeSet,
    cafeSet,
    pizzaBoxes,
    pizzaBoxes,
    stackChairs,
    bottleCrate,
    trashcan,
    plant,
    aboard,
  ];
  SIGKIT[SG.LAUNDRY] = [
    washer,
    washer,
    laundryBasket,
    laundryBasket,
    laundryCart,
    foldTable,
    mopBucket,
    chair,
    boxes,
  ];
  SIGKIT[SG.DINER] = [cafeSet, cafeSet, stackChairs, trashcan, plant, bottleCrate, aboard, pieRack];
  SIGKIT[SG.GARAGE] = K_PARKING;
  SIGKIT[SG.WAIT] = [
    seatRow,
    seatRow,
    seatRow,
    plant,
    plant,
    waterCooler,
    wheelchair,
    vending,
    trashcan,
    stanchion,
  ];
  SIGKIT[SG.LOBBY] = [
    seatRow,
    seatRow,
    plant,
    plant,
    palm,
    waterCooler,
    wheelchair,
    stanchion,
    trashcan,
    vending,
  ];
  SIGKIT[SG.CLINIC] = [napPod, napPod, plant, seatRow, waterCooler, cabinet, ivStand, eegCart];
  SIGKIT[SG.POD] = [napPod, napPod, napPod, plant, stanchion, eegCart];
  SIGKIT[SG.CINE] = [
    stanchion,
    stanchion,
    trashcan,
    palm,
    vending,
    arcade,
    lowBench,
    popcornCart,
    popcornCart,
  ];
  SIGKIT[SG.TOYS] = [toyShelf, toyShelf, toyShelf, plush, plush, balloons, toyBin, shopBags, ball];
  SIGKIT[SG.FISH] = [
    iceCrate,
    iceCrate,
    iceCrate,
    fishTubs,
    fishTubs,
    handTruck,
    hoseCoil,
    mopBucket,
    palletGoods,
  ];
  SIGKIT[SG.MIX] = [
    pipeManifold,
    pipeManifold,
    valveStand,
    valveStand,
    drum,
    drum,
    gasCyl,
    hoseCoil,
    pipeStack,
    palletGoods,
    toolbox,
    jerry,
  ];
  SIGKIT[SG.LABS] = [
    fumeHood,
    fumeHood,
    labBench,
    labBench,
    gasCyl,
    valveStand,
    drum,
    bioBin,
    supplyBoxes,
    o2,
  ];
  SIGKIT[SG.SAWYARD] = [
    logPile,
    logPile,
    plankStack,
    plankStack,
    leanPlanks,
    leanPlanks,
    sawhorse,
    stump,
    woodpile,
    sacks,
    spool,
    toolbox,
  ];
  SIGKIT[SG.SAWMILL] = [
    plankStack,
    plankStack,
    leanPlanks,
    sawhorse,
    toolbox,
    sacks,
    woodpile,
    drum,
    handTruck,
  ];
  SIGKIT[SG.ARCADE_BW] = [
    arcade,
    arcade,
    arcade,
    arcade,
    vending,
    plush,
    balloons,
    stanchion,
    trashcan,
  ];
  SIGKIT[SG.AQUA_HALL] = [stanchion, stanchion, lowBench, lowBench, wetSign, trashcan];
  SIGKIT[SG.CHILLER] = [
    pipeManifold,
    valveStand,
    drum,
    drum,
    hoseCoil,
    toolbox,
    pipeStack,
    handTruck,
  ];
  SIGKIT[SG.SURF_SHOP] = [rack, rack, umbrella, ball, shopBags, boxes, aboard, palm];
  SIGKIT[SG.TAFFY_SHOP] = [cafeSet, cafeSet, pieRack, balloons, shopBags, plush, aboard, boxes];
  SIGKIT[SG.MIRROR_H] = [stanchion, stanchion, stanchion, balloons, lowBench, plush, trashcan];
  SIGKIT[SG.HAUNTED_H] = [candles, candles, lantern, boxes, bookStack, chair, lowBench, stanchion];
  SIGKIT[SG.WARDROBE] = [
    lockers,
    lockers,
    rack,
    rack,
    dressForm,
    dressForm,
    plush,
    laundryBasket,
    boxes,
  ];
  SIGKIT[SG.PAVILION] = [
    linenCart,
    linenCart,
    laundryBasket,
    plush,
    lowBench,
    sleepingBag,
    candles,
    plant,
  ];
  /**
   * Signature rooms, found by their floor label: [chapter, label, room, tile rect round the label that bounds the room
   * (x0, z0, x1, z1), the floors it is made of, where to start looking from the label (default: on it)].
   */
  const SIG_RULES: [
    number,
    RegExp,
    number,
    [number, number, number, number],
    number[],
    [number, number]?,
  ][] = [
    [1, /TONY'S PIZZA/, SG.PIZZA, [-9, -3, 9, 14], [F.TILES]],
    [1, /LATHER LAUNDRY/, SG.LAUNDRY, [-9, -8, 17, 8], [F.INTERIOR]],
    [1, /KETTLE CORNER DINER/, SG.DINER, [-13, -5, 6, 7], [F.TILES]],
    [1, /^RAMP UP|^LEVEL \d|PAY STATION/, SG.GARAGE, [-70, -16, 70, 16], [F.INTERIOR]],
    [1, /NIGHT MARKET/, SG.MARKET, [-13, -20, 13, 2], [F.CONCRETE]],
    [2, /^WAITING ROOM/, SG.WAIT, [-9, -21, 10, 2], [F.TILES]],
    [2, /^MAIN LOBBY/, SG.LOBBY, [-19, -5, 18, 19], [F.TILES]],
    [2, /NAP POD SHOWROOM/, SG.POD, [-8, -5, 1, 5], [F.TILES]],
    [2, /^DREAMWELL SLEEP CLINIC/, SG.CLINIC, [-10, -6, 6, 24], [F.TILES]],
    [2, /^SLEEP TRIALS/, SG.CLINIC, [-13, -29, 14, 1], [F.TILES]],
    [2, /^GALLERIA CINEPLEX/, SG.CINE, [-22, -7, 11, 8], [F.INTERIOR]],
    [2, /^BUN BUN TOYS/, SG.TOYS, [-13, -16, 13, 10], [F.WOOD]],
    [
      3,
      /^WET FISH|^AUCTION FLOOR|^PACKING ROOM|^ICE HOUSE/,
      SG.FISH,
      [-12, -15, 12, 13],
      [F.TILES],
    ],
    [3, /^MIXING FLOOR|^MIX CONTROL/, SG.MIX, [-33, -20, 34, 20], [F.INTERIOR]],
    [3, /LABORATORIES|^LAB B|^FORMULATION|^SOUND LAB/, SG.LABS, [-16, -12, 16, 12], [F.TILES]],
    [4, /^SAWMILL/, SG.SAWMILL, [-9, -3, 9, 13], [F.WOOD], [0, 5]],
    [4, /^SAWMILL|^LOG LOADER/, SG.SAWYARD, [-16, -10, 16, 1], [F.DIRT]],
    [4, /^PINECONE LUMBER CO/, SG.SAWYARD, [-3, -23, 30, 4], [F.DIRT]],
    [6, /PENNY ARCADE/, SG.ARCADE_BW, [-12, -8, 12, 8], [F.INTERIOR]],
    [6, /SHARK TUNNEL|DEEP-TANK HALL/, SG.AQUA_HALL, [-45, -30, 45, 30], [F.TILES]],
    [6, /CHILLER BASEMENT|PLANT WING|BILGE PUMP/, SG.CHILLER, [-22, -18, 22, 18], [F.INTERIOR]],
    [6, /SURF SHOP/, SG.SURF_SHOP, [-8, -7, 8, 7], [F.WOOD]],
    [6, /TAFFY SHOP|POSTCARD GALLERY/, SG.TAFFY_SHOP, [-8, -7, 8, 7], [F.WOOD, F.INTERIOR]],
    [6, /MIRROR HOUSE/, SG.MIRROR_H, [-24, -20, 24, 20], [F.TILES]],
    [6, /HAUNTED HOUSE|ATTIC BOOTH/, SG.HAUNTED_H, [-40, -27, 40, 20], [F.INTERIOR]],
    [6, /BACKSTAGE WARDROBE/, SG.WARDROBE, [-14, -18, 14, 18], [F.INTERIOR]],
    [6, /NAP PAVILION|NAP MEZZANINE/, SG.PAVILION, [-40, -20, 40, 35], [F.INTERIOR, F.CONCRETE]],
    [6, /CANDY ARCADE/, SG.ARCADE_BW, [-10, -6, 10, 6], [F.TILES, F.INTERIOR]],
    [
      6,
      /COTTON CANDY|WAFFLE HOUSE/,
      SG.TAFFY_SHOP,
      [-10, -6, 10, 6],
      [F.TILES, F.WOOD, F.INTERIOR],
    ],
  ];
  /** A safe room's own look, read off the labels in it: what is chalked on its walls and in what colours, the one thing it is known by, a wall piece, a dado. */
  interface SafeTheme {
    chap: number;
    re: RegExp;
    words: [string, string];
    chalk: number[];
    heart: number;
    hero: Item[];
    wall?: Item[];
    dado?: number;
    /**
     * The room is the inside of a bus, its driver's end toward this tile direction: bus floor and panelling, a window
     * band down both sides, grab rails, a windscreen, dashboard and driver's seat, and none of a safe room's own clutter
     * (no chalk, posters or supplies kit). See `busInside`.
     */
    bus?: [number, number];
  }
  const SAFE_TH: (SafeTheme | undefined)[] = [
    undefined,
    {
      chap: 1,
      re: /SUDS/,
      words: ['WASH UP', 'SAFE'],
      chalk: [0xbfeaff, 0xfff6e0],
      heart: 0x5ff0e0,
      hero: [washer],
    },
    {
      chap: 1,
      re: /SHHH|LIBRARY/,
      words: ['SHHH', 'READ'],
      chalk: [0xfff1c9, 0xffd43b],
      heart: 0xffa94d,
      hero: [bookcase, bookcase],
    },
    {
      chap: 1,
      re: /TAKE A PIE/,
      words: ['PIE', 'EAT UP'],
      chalk: [0xffc9d6, 0xffd43b],
      heart: 0xff8fa3,
      hero: [pieRack],
    },
    {
      chap: 1,
      re: /MARIGOLD|SHUTTLE/,
      words: ['GO HOME', 'BUS 4'],
      chalk: [0xffa94d, 0xfff6e0],
      heart: 0xffd43b,
      // Shuttle No. 4's inside (the chapter's end zone): the driver sits at its east end.
      hero: [],
      bus: [1, 0],
    },
    {
      chap: 1,
      re: /SIGNAL BOX/,
      words: ['HOLD', 'ALL OK'],
      chalk: [0x8ce99a, 0xfff6e0],
      heart: 0xff8fa3,
      hero: [leverFrame],
    },
    {
      chap: 2,
      re: /TRIAGE/,
      words: ['HELP', 'REST'],
      chalk: [0xffc9d6, 0xfff6e0],
      heart: 0xff4d6d,
      hero: [privacyScreen],
    },
    {
      chap: 2,
      re: /FREIGHT LIFT/,
      words: ['GOING UP', 'OK'],
      chalk: [0xffd43b, 0xfff6e0],
      heart: 0xffa94d,
      hero: [palletJack],
      wall: [liftPanel],
    },
    {
      chap: 2,
      re: /PARKING OFFICE/,
      words: ['PAY HERE', 'NO ZZZ'],
      chalk: [0xffd43b, 0xbfeaff],
      heart: 0x74c0fc,
      hero: [ticketMachine],
    },
    {
      chap: 2,
      re: /PLUSHIES|STOCKROOM/,
      words: ['HUGS', 'SOFT'],
      chalk: [0xffc9d6, 0xc9b8ff],
      heart: 0xff8fa3,
      hero: [bigPlush],
    },
    {
      chap: 2,
      re: /OBSERVATION/,
      words: ['AWAKE', 'NO ZZZ'],
      chalk: [0x9fe3cf, 0xfff6e0],
      heart: 0x5ff0e0,
      hero: [eegCart],
    },
    {
      chap: 3,
      re: /YARDMASTER/,
      words: ['ON TIME', 'SAFE'],
      chalk: [0xffd43b, 0xfff6e0],
      heart: 0xff8a6a,
      hero: [leverFrame],
      wall: [railMap],
    },
    {
      chap: 3,
      re: /BREAK ROOM/,
      words: ['SNACKS', 'BREAK'],
      chalk: [0xfff6e0, 0xffd43b],
      heart: 0xff8fa3,
      hero: [vending],
      dado: TEAL,
    },
    {
      chap: 3,
      re: /MISSION|SHIP'S BELL/,
      words: ['PEACE', 'REST'],
      chalk: [0xc9b8ff, 0xfff1c9],
      heart: 0xffd43b,
      hero: [pew],
      wall: [stainedGlass],
    },
    {
      chap: 3,
      re: /SWITCHMAN|SERVICE TUNNEL/,
      words: ['WARM', 'TEA'],
      chalk: [0xffa94d, 0xfff6e0],
      heart: 0xff8a6a,
      hero: [stove],
    },
    {
      chap: 4,
      re: /WAITING ROOM|TICKETS/,
      words: ['NEXT 3', 'DAWN'],
      chalk: [0xffc94a, 0xfff6e0],
      heart: 0xff8fa3,
      hero: [luggage],
      wall: [departures],
    },
    {
      chap: 4,
      re: /BASEMENT|PEACHES|HATCH/,
      words: ['PEACHES', 'KEEP OUT'],
      chalk: [0xffa94d, 0xfff1c9],
      heart: 0xffa94d,
      hero: [peachShelf],
    },
    {
      chap: 4,
      re: /RANGER|WOOD STOVE|VALLEY MAP/,
      words: ['CAMP', 'WARM'],
      chalk: [0x8ce99a, 0xfff1c9],
      heart: 0xffa94d,
      hero: [stove, bunk],
      wall: [valleyMap],
    },
    {
      chap: 4,
      re: /ARMY|GENERATOR/,
      words: ['HOLD', 'DAWN'],
      chalk: [0xd3f9d8, 0xfff6e0],
      heart: 0xffd43b,
      hero: [ammoCrates, ammoCrates],
    },
    {
      chap: 6,
      re: /LIFEGUARD STATION/,
      words: ['WATCH', 'TIDE'],
      chalk: [0xfff3b0, 0x9fe8ff],
      heart: 0xff5a5a,
      hero: [radioCrate, lockers],
      wall: [valleyMap],
      dado: 0x2bb3c2,
    },
    {
      chap: 6,
      re: /PIERHEAD BATHHOUSE/,
      words: ['RINSE', 'SAFE'],
      chalk: [0xfff3b0, 0xffd6e3],
      heart: 0x2bb3c2,
      hero: [lockers, laundryBasket],
      dado: 0x7fd0d8,
    },
    {
      chap: 6,
      re: /AQUARIUM GIFT SHOP/,
      words: ['DEEP', 'SHARK'],
      chalk: [0x9bf6ff, 0xfff3b0],
      heart: 0xf08fb2,
      hero: [bigPlush, toyShelf],
      dado: 0x1e4d6b,
    },
    {
      chap: 6,
      re: /PUMP CONTROL/,
      words: ['DRAIN', 'HOLD'],
      chalk: [0xffd43b, 0x9bf6ff],
      heart: 0xff5a5a,
      hero: [leverFrame, toolChest],
      dado: 0x33464f,
    },
    {
      chap: 6,
      re: /SNOOZELAND TICKET HALL/,
      words: ['NEXT', 'RIDES'],
      chalk: [0xffd6e3, 0xfff3b0],
      heart: 0xf08fb2,
      hero: [ticketMachine, bigPlush],
      wall: [departures],
      dado: 0xf08fb2,
    },
    {
      chap: 6,
      re: /STAFF BREAKROOM/,
      words: ['BREAK', 'SHIFT'],
      chalk: [0xfff3b0, 0xffd6e3],
      heart: 0x2bb3c2,
      hero: [coffeeBar, lockers],
      dado: 0x6a5acd,
    },
    {
      chap: 6,
      re: /VIP SUITE/,
      words: ['VIP', 'DREAM'],
      chalk: [0xffd43b, 0xffd6e3],
      heart: 0xf08fb2,
      hero: [vipSofa, bigPlush],
      dado: 0x54408a,
    },
    {
      chap: 6,
      re: /MONORAIL TICKET BOOTH/,
      words: ['LAST', 'TRAIN'],
      chalk: [0x9bf6ff, 0xffd43b],
      heart: 0x2bb3c2,
      hero: [ticketMachine, radioCrate],
      wall: [departures],
      dado: 0x2bb3c2,
    },
    {
      chap: 6,
      re: /CLOUD MONORAIL/,
      words: ['HQ', 'EAST'],
      chalk: [0x9bf6ff, 0xfff3b0],
      heart: 0xf08fb2,
      hero: [radioCrate, ammoCrates],
      dado: 0x1e4d6b,
    },
  ];

  /** Dresses one storey. Storey 0 is the whole of a flat map; upper storeys add rooftop plant and railing-side bits. */
  const dressStorey = (lv: number): void => {
    // ------------------------------------------------------------------ masks
    const n = WH,
      o = lv * WH,
      yb = lv * STOREY,
      upper = lv > 0;
    // This storey's slice of the per-node arrays, so everything below indexes by cell (z * W + x) as on a flat map.
    const floor = def.floor.subarray(o, o + n),
      solid = def.solid.subarray(o, o + n),
      doorCell = def.doorCell.subarray(o, o + n),
      propCell = def.propCell.subarray(o, o + n),
      wallKind = def.wallKind.subarray(o, o + n);
    const floorOf = (x: number, z: number) => ctx.floorOf(x, z, lv);
    // Upper storeys salt every placement hash, so a floor is not a copy of the one below it. (Storey 0 keeps its old numbers.)
    const hash2 = upper ? (a: number, b: number) => H2(a + lv * 89, b + lv * 53) : H2;
    const begin = (x: number, z: number, yaw: number) => begin0(x, z, yaw, yb, lv * 7919);
    /** Cell c is wall on this storey. (Upstairs a NONE cell may be open air instead.) */
    const isWallC = (c: number): boolean => (upper ? SW[o + c] === 1 : floor[c] === F.NONE);
    /** Height of the wall column at cell c above this storey's floor. */
    const wallTop = (c: number): number => (upper ? STOP[o + c] - yb : def.wallH[c]);
    /** Height over its floor of the ceiling above indoor cell `i`: CEIL_H, less in a hut, a bus or a cab, 0 where the room is open to the sky (or `i` is not a room). */
    const ceilAt = (i: number): number => ceilingUnder(caps[o + i]);
    /** True iff cell `idx` on this storey is a genuinely enclosed indoor floor (never an open-sky wooden deck/pier). */
    const isIn = (f: number, idx: number): boolean => isIndoor(f) && !openSky[o + idx];
    /**
     * How high the wall at cell `wc` shows over the floor of type `f` at cell `i` beside it: outdoors its own height;
     * indoors up to the ceiling there (lower in a hut, a bus, a cab), and in a room open to the sky (a flatcar with low
     * sides) its own height again.
     */
    const roomTop = (f: number, wc: number, i: number): number => {
      if (!isIn(f, i)) return wallTop(wc);
      const ch = ceilAt(i);
      if (ch <= 0) return Math.min(CEIL_H, wallTop(wc));
      return upper ? ch : Math.min(ch, wallTop(wc));
    };
    const NO_FLOOR = 1,
      NO_WALL = 2,
      NO_PAINT = 4,
      NO_PLANT = 8;
    const mask = new Uint8Array(n),
      hint = new Uint8Array(n);
    const stamp = (cx: number, cz: number, rad: number, bits: number) => {
      for (
        let z = Math.max(0, Math.floor(cz - rad));
        z <= Math.min(H - 1, Math.floor(cz + rad));
        z++
      )
        for (
          let x = Math.max(0, Math.floor(cx - rad));
          x <= Math.min(W - 1, Math.floor(cx + rad));
          x++
        )
          if (Math.hypot(x + 0.5 - cx, z + 0.5 - cz) <= rad) mask[z * W + x] |= bits;
    };
    const rectMask = (x0: number, z0: number, x1: number, z1: number, bits: number) => {
      for (let z = Math.max(0, Math.floor(z0)); z <= Math.min(H - 1, Math.floor(z1)); z++)
        for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, Math.floor(x1)); x++)
          mask[z * W + x] |= bits;
    };
    // Nothing is hung on a wall block that is dressed as something else (areas.ts `Shell`: a bus, a trailer, a crane):
    // a building's pipes, vents and signs do not belong on a lorry's side. On every storey its walls pass through.
    for (const sh of buildings(def, closedStoreys(ctx).S).shells)
      rectMask(sh.x0 - 1, sh.z0 - 1, sh.x1 + 1, sh.z1 + 1, NO_WALL);
    // (A burst-room door's look-alikes keep the same clear tiles round them as the doors themselves, below.)
    for (const f of def.fakeDoors ?? [])
      if ((f.lv ?? 0) === lv) rectMask(f.x0 - 1, f.z0 - 1, f.x1 + 1, f.z1 + 1, NO_FLOOR | NO_WALL);
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) {
        const i = z * W + x,
          f = floor[i];
        if (doorCell[i] >= 0) rectMask(x - 1, z - 1, x + 1, z + 1, NO_FLOOR | NO_WALL);
        if (f === F.NONE || f === F.WATER) continue;
        // Thresholds: arch.ts hangs a door frame wherever an indoor floor meets a different floor.
        for (const [ax, az] of [
          [1, 0],
          [0, 1],
        ]) {
          const g = floorOf(x + ax, z + az);
          const j = (z + az) * W + x + ax;
          if (g === F.NONE || g === F.WATER || g === f || !(isIn(f, i) || isIn(g, j))) continue;
          rectMask(x - 1 + ax * 0, z - 1, x + 1 + ax, z + 1 + az, NO_FLOOR);
          mask[i] |= NO_WALL;
          mask[(z + az) * W + x + ax] |= NO_WALL;
        }
      }
    // Only what stands on this storey keeps clutter away.
    const onGround = (q: { y?: number }): boolean =>
      upper ? storeyOfY(q.y, levels) === lv : (q.y ?? 0) < 1;
    /** Outdoor paving laid on a building (a roof, a deck, a catwalk), not on the ground or a rock shelf. */
    const roofCell = (i: number, f: number): boolean => {
      if (!upper || !(f === F.CONCRETE || f === F.ASPHALT || f === F.SIDEWALK)) return false;
      const b = o - WH + i;
      return !(
        def.floor[b] === F.NONE &&
        !def.air[b] &&
        (def.wallKind[b] === WALL.ROCK ||
          def.wallKind[b] === WALL.HEDGE ||
          def.wallKind[b] === WALL.SCRAP)
      ); /* nothing hangs on a scrap stack either */
    };
    if (levels > 1) {
      // Nothing on stairs or ladders or in the way at their foot, and nothing around the hole and the landing of one that arrives from below...
      for (const r of def.ramps) {
        if (r.lv === lv) rectMask(r.x0 - 1, r.z0 - 1, r.x1 + 1, r.z1 + 1, NO_FLOOR | NO_WALL);
        else if (upper && r.lv === lv - 1)
          rectMask(r.x0 - 2, r.z0 - 2, r.x1 + 2, r.z1 + 2, NO_FLOOR | NO_WALL);
      }
      // ...and nothing under a slab outdoors (a skybridge, a balcony), where trees, poles and wall signs would poke through it.
      if (lv + 1 < levels)
        for (let i = 0; i < n; i++)
          if (
            floor[i] !== F.NONE &&
            !isIn(floor[i], i) &&
            (def.floor[o + WH + i] !== F.NONE || SW[o + WH + i])
          )
            mask[i] |= NO_FLOOR | NO_WALL;
    }
    for (const p of def.notes) if (onGround(p)) stamp(p.x / T, p.z / T, 2.0, NO_FLOOR);
    for (const s of def.steps) if (onGround(s.at)) stamp(s.at.x / T, s.at.z / T, 2.0, NO_FLOOR);
    for (const s of def.spawns) if (onGround(s)) stamp(s.x / T, s.z / T, 1.2, NO_FLOOR);
    for (const k in def.checkpointSpawns)
      for (const s of def.checkpointSpawns[k])
        if (onGround(s)) stamp(s.x / T, s.z / T, 1.2, NO_FLOOR);
    for (const a of def.arrows)
      if (onGround(a)) {
        stamp(a.x, a.z, 1.1, NO_FLOOR);
        stamp(a.x, a.z, 0.75, NO_PAINT);
      }
    for (const l of def.labels) {
      if (!onGround(l)) continue;
      const across = Math.abs(Math.sin(l.rot)) > 0.7,
        hw = (l.text.length * l.size * 0.62) / 80 + 0.2,
        hh = (l.size * 1.1) / 80 + 0.1;
      rectMask(
        l.x - (across ? hh : hw),
        l.z - (across ? hw : hh),
        l.x + (across ? hh : hw),
        l.z + (across ? hw : hh),
        NO_FLOOR | NO_PAINT,
      );
      for (const [re, id, rad, ch] of HINTS)
        if ((ch === undefined || ch === chap) && re.test(l.text)) {
          for (
            let z = Math.max(0, Math.floor(l.z - rad));
            z <= Math.min(H - 1, Math.floor(l.z + rad));
            z++
          )
            for (
              let x = Math.max(0, Math.floor(l.x - rad));
              x <= Math.min(W - 1, Math.floor(l.x + rad));
              x++
            )
              hint[z * W + x] = id;
        }
    }
    // Railway tracks (`Deco` 'rail': 1.44 m gauge on 2.4 m sleepers) stay clear of clutter and paint: every tile that
    // reaches within 1.2 m of a track's centre line.
    for (const d of def.decos ?? []) {
      if (d.kind !== 'rail' || d.x1 === undefined || d.z1 === undefined || !onGround(d)) continue;
      const len = Math.hypot(d.x1 - d.x, d.z1 - d.z),
        ns = Math.max(1, Math.ceil(len / 0.5));
      for (let k = 0; k <= ns; k++)
        stamp(
          (d.x + ((d.x1 - d.x) * k) / ns) / T,
          (d.z + ((d.z1 - d.z) * k) / ns) / T,
          1.1,
          NO_FLOOR | NO_PAINT,
        );
    }
    // Way signs and the sleepwalkers' trail (waysigns.ts) are there to be seen: no clutter on a sign's tile (and nothing
    // hung on the wall a painted or neon one is on), none on the tiles beside a sandwich board, none on a trail's spot.
    for (const d of def.decos ?? []) {
      if (d.kind !== 'waysign' && d.kind !== 'trail') continue;
      const onWall = d.kind === 'waysign' && d.look !== 'board';
      if (storeyOfY(onWall ? d.y - 1.5 : d.y, levels) !== lv) continue;
      const tx = Math.floor(d.x / T),
        tz = Math.floor(d.z / T);
      if (tx < 0 || tz < 0 || tx >= W || tz >= H) continue;
      mask[tz * W + tx] |= d.kind === 'trail' ? NO_FLOOR : NO_FLOOR | NO_WALL;
      if (!onWall) stamp(d.x / T, d.z / T, d.kind === 'trail' ? 0.8 : 1.1, NO_FLOOR);
    }
    const last = def.steps[def.steps.length - 1];
    // Upstairs, every place the quest sends the team to (a helipad, a holdout deck) stays clear of rooftop plant.
    if (upper)
      for (const st of def.steps)
        if (st.area && (st.area.lv ?? 0) === lv)
          rectMask(st.area.x0, st.area.z0, st.area.x1, st.area.z1, NO_PLANT);
    if (last?.area && (last.area.lv ?? 0) === lv)
      rectMask(last.area.x0 - 1, last.area.z0 - 1, last.area.x1 + 1, last.area.z1 + 1, NO_FLOOR);
    // Never place sidewalk bins, planters, posters or clutter inside curved/angled PolyBuilding border tiles!
    if (def.polyBuildings && def.polyBuildings.length) {
      for (const pb of def.polyBuildings) {
        const y0 = (pb.lv ?? 0) * STOREY;
        if (yb + 1.6 <= y0 || yb >= y0 + pb.height - 0.05) continue;
        let minX = Infinity,
          maxX = -Infinity,
          minZ = Infinity,
          maxZ = -Infinity;
        for (const [px, pz] of pb.points) {
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (pz < minZ) minZ = pz;
          if (pz > maxZ) maxZ = pz;
        }
        const x0 = Math.max(0, Math.floor(minX) - 1);
        const x1 = Math.min(W - 1, Math.ceil(maxX));
        const z0 = Math.max(0, Math.floor(minZ) - 1);
        const z1 = Math.min(H - 1, Math.ceil(maxZ));
        for (let z = z0; z <= z1; z++) {
          for (let x = x0; x <= x1; x++) {
            if (ctx.L.nearPolyBuilding((x + 0.5) * T, yb, (z + 0.5) * T, T * 0.55)) {
              mask[z * W + x] |= NO_FLOOR | NO_PLANT | NO_WALL | NO_PAINT;
            }
          }
        }
      }
    }
    // The masks without the supplies' own wide clearings, for the burst rooms below (they keep a smaller one).
    const maskBare = mask.slice();
    for (const p of def.pickups)
      if (onGround(p))
        stamp(p.x / T, p.z / T, 2.0, p.kind === 'obj' ? NO_FLOOR | NO_WALL : NO_FLOOR);
    // Keep crosswalks, stop bars, and parking bays free of random street furniture / planters / trash bags.
    if (def.roadMarkings) {
      for (const m of def.roadMarkings) {
        if (m.lv !== lv) continue;
        if (m.kind === 'crosswalk' || m.kind === 'stopbar')
          rectMask(m.x0 - 1, m.z0 - 1, m.x1 + 1, m.z1 + 1, NO_FLOOR);
        else if (m.kind === 'parking_bay') rectMask(m.x0, m.z0, m.x1, m.z1, NO_FLOOR);
      }
    }

    // Free run lengths through each cell (walls and props both narrow a passage).
    const runX = new Uint8Array(n),
      runZ = new Uint8Array(n);
    const free = (i: number) => solid[i] === 0;
    for (let z = 0; z < H; z++)
      for (let x = 0, s = 0; x <= W; x++) {
        if (x < W && free(z * W + x)) continue;
        for (let k = s; k < x; k++) runX[z * W + k] = Math.min(255, x - s);
        s = x + 1;
      }
    for (let x = 0; x < W; x++)
      for (let z = 0, s = 0; z <= H; z++) {
        if (z < H && free(z * W + x)) continue;
        for (let k = s; k < z; k++) runZ[k * W + x] = Math.min(255, z - s);
        s = z + 1;
      }
    const lampNear = (x: number, z: number, r: number): boolean => {
      for (const l of def.lamps)
        if (onGround(l) && Math.abs(l.x - x) < r && Math.abs(l.z - z) < r) return true;
      return false;
    };

    // ---------------------------------------------- hospital corridors (ch2)
    // Long 2-5 tile wide passages on the hospital's tiled floors get their own treatment: a steady
    // rhythm of parked equipment down both walls, handrails, signs and floor stripes, with the
    // middle lane left clear. `corr` holds which way each such cell runs.
    const CX = 1,
      CZ = 2;
    const corr = new Uint8Array(n),
      hosp = new Uint8Array(n);
    if (chap === 2) {
      // The hospital is the big connected tiled areas (not the mall's tiled shop floors or the roof huts).
      const seen = new Uint8Array(n);
      for (let s = 0; s < n; s++) {
        if (seen[s] || floor[s] !== F.TILES) continue;
        const comp = [s];
        seen[s] = 1;
        for (let k = 0; k < comp.length; k++) {
          const c = comp[k],
            cx = c % W;
          for (const d of [1, -1, W, -W]) {
            const j = c + d;
            if (
              j < 0 ||
              j >= n ||
              seen[j] ||
              floor[j] !== F.TILES ||
              (d === 1 && cx === W - 1) ||
              (d === -1 && cx === 0)
            )
              continue;
            seen[j] = 1;
            comp.push(j);
          }
        }
        if (comp.length >= 600) for (const c of comp) hosp[c] = 1;
      }
      // One pass per axis. `at(a, b)` is the cell `a` tiles along the corridor on line `b`.
      for (const bit of [CX, CZ]) {
        const LA = bit === CX ? W : H,
          LB = bit === CX ? H : W;
        const at = (a: number, b: number) => (bit === CX ? b * W + a : a * W + b);
        const along = new Uint16Array(n),
          across = new Uint16Array(n);
        for (let b = 0; b < LB; b++)
          for (let a = 0, s = 0; a <= LA; a++) {
            if (a < LA && hosp[at(a, b)]) continue;
            for (let k = s; k < a; k++) along[at(k, b)] = a - s;
            s = a + 1;
          }
        for (let a = 0; a < LA; a++)
          for (let b = 0, s = 0; b <= LB; b++) {
            if (b < LB && hosp[at(a, b)]) continue;
            for (let k = s; k < b; k++) across[at(a, k)] = b - s;
            s = b + 1;
          }
        const is = new Uint8Array(n);
        for (let i = 0; i < n; i++)
          if (hosp[i] && across[i] >= 2 && across[i] <= 5 && along[i] >= Math.max(8, across[i] * 3))
            is[i] = 1;
        for (let b = 0; b < LB; b++) {
          // A doorway stub can look like a corridor seen end-on: forget those first.
          for (let a = 0, s = -1; a <= LA; a++) {
            const on = a < LA && is[at(a, b)] > 0;
            if (on && s < 0) s = a;
            if (!on && s >= 0) {
              if (a - s < 3) for (let k = s; k < a; k++) is[at(k, b)] = 0;
              s = -1;
            }
          }
          // Carry the corridor across side openings and junctions...
          for (let a = 0, prev = -1; a <= LA; a++) {
            if (a === LA || !hosp[at(a, b)]) {
              prev = -1;
              continue;
            }
            if (is[at(a, b)] !== 1) continue;
            if (prev >= 0 && a - prev - 1 <= 20)
              for (let m = prev + 1; m < a; m++) is[at(m, b)] = 2;
            prev = a;
          }
          // ...drop short stubs (a lift shaft, a doorway vestibule)...
          for (let a = 0, s = -1; a <= LA; a++) {
            const on = a < LA && is[at(a, b)] > 0;
            if (on && s < 0) s = a;
            if (!on && s >= 0) {
              if (a - s < 8) for (let k = s; k < a; k++) is[at(k, b)] = 0;
              s = -1;
            }
          }
          // ...and run on to the end wall.
          for (let a = 0, s = 0; a <= LA; a++) {
            if (a < LA && hosp[at(a, b)]) continue;
            let first = -1,
              last = -1;
            for (let k = s; k < a; k++)
              if (is[at(k, b)]) {
                if (first < 0) first = k;
                last = k;
              }
            if (first >= 0 && first - s <= 5) for (let m = s; m < first; m++) is[at(m, b)] = 2;
            if (last >= 0 && a - 1 - last <= 5) for (let m = last + 1; m < a; m++) is[at(m, b)] = 2;
            s = a + 1;
          }
        }
        for (let i = 0; i < n; i++) if (is[i]) corr[i] |= bit;
      }
    }
    const wallAt = (x: number, z: number): boolean =>
      x >= 0 && z >= 0 && x < W && z < H && isWallC(z * W + x);
    const CORR_MINOR = 0.8; // how often a slim item is tucked in after a big one
    /** The corridor rhythm: a big item every fourth tile on each wall (the two walls half a step apart), slim ones between. */
    function corridorItem(x: number, z: number, i: number, narrow: number): boolean {
      if (narrow < 2) return false;
      for (let di = 0; di < 4; di++) {
        const [dx, dz] = DIRS[di];
        if (!(corr[i] & (dz ? CX : CZ)) || !wallAt(x - dx, z - dz)) continue;
        const a = dz ? x : z,
          line = dz ? z - dz : x - dx,
          side = di & 1,
          k = (a + side * 2) & 3;
        const major = k === 0;
        if (!major && !(k === 1 && hash2(a * 7 + side, line * 13 + 5) < CORR_MINOR * DENSITY))
          continue;
        const slim = narrow === 2 ? 0.5 : narrow === 3 ? 0.8 : 9;
        let list = (major ? K_CORR_BIG : K_CORR_SMALL).filter((it) => it.d <= slim);
        if (!list.length) list = K_CORR_SMALL.filter((it) => it.d <= slim);
        if (!list.length) continue;
        const item = list[((a >> 2) * 3 + side * 5 + line * 7 + (major ? 0 : 2)) % list.length];
        const off = 1 - item.d / 2 - 0.09,
          j = hash2(x * 3 + 9, z * 5 + 1) - 0.5,
          sh = major ? j * 0.12 : -0.4 + j * 0.2;
        const px = (x + 0.5) * T - dx * off + (dz ? sh : 0),
          pz = (z + 0.5) * T - dz * off + (dx ? sh : 0);
        if (item.h > 1.2 && lampNear(px, pz, 0.8)) continue;
        begin(px, pz, Math.atan2(dx, dz));
        item.f(hash2(x * 41 + 1, z * 43 + 3));
        faceItem.set(i * 4 + di, item.h);
        stats.items++;
        return true;
      }
      return false;
    }
    /** Things dropped in a hurry: charts, a clipboard, a stethoscope. All flat on the floor. */
    function corridorLitter(x: number, z: number): void {
      const r = hash2(x * 19 + 31, z * 13 + 47),
        p = 0.13 * DENSITY;
      if (r > p) return;
      const q = hash2(x * 11 + 3, z * 19 + 7),
        k = r / p;
      begin(
        (x + 0.2 + hash2(x * 5 + 1, z * 3 + 2) * 0.6) * T,
        (z + 0.2 + hash2(x * 3 + 4, z * 7 + 6) * 0.6) * T,
        q * 6.283,
      );
      stats.scatter++;
      const clipboard = (cx: number, cz: number, rot: number) => {
        B(0x8a5a3c, cx, 0.014, cz, 0.25, 0.028, 0.34, 1, 0, rot);
        sheet(PAPER, cx, cz + 0.015, 0.2, 0.26, rot, false, 0.032);
        B(
          STEEL,
          cx - Math.sin(rot) * 0.14,
          0.04,
          cz - Math.cos(rot) * 0.14,
          0.11,
          0.025,
          0.04,
          0,
          0,
          rot,
        );
      };
      if (k < 0.46) {
        // Patient charts: sheets with a coloured header strip.
        for (let b = 0; b < 2 + Math.floor(q * 3); b++) {
          const sx = (R(b) - 0.5) * 0.9,
            sz = (R(b + 4) - 0.5) * 0.9,
            rot = R(b + 8) * 6;
          sheet(b % 3 === 2 ? 0xf4ecd8 : PAPER, sx, sz, 0.21, 0.3, rot);
          if (b % 2 === 0)
            sheet(
              pick(R(b + 12), [0x74c0fc, 0xff8fa3, 0x8ce99a, 0xffd43b]),
              sx - Math.sin(rot) * 0.11,
              sz - Math.cos(rot) * 0.11,
              0.19,
              0.05,
              rot,
              false,
              0.046,
            ); // over its sheet's top layer
        }
      } else if (k < 0.66) {
        clipboard(0, 0, q * 5);
        if (q < 0.5) sheet(PAPER, 0.34, 0.2, 0.21, 0.3, q * 9);
      } else if (k < 0.8) {
        // A dropped stethoscope beside its owner's clipboard.
        clipboard(-0.3, 0.1, q * 5);
        B(DARK, 0.2, 0.012, 0, 0.36, 0.024, 0.028, 0);
        B(DARK, 0.46, 0.012, 0.07, 0.24, 0.024, 0.026, 0, 0, -0.6);
        B(DARK, 0.46, 0.012, -0.07, 0.24, 0.024, 0.026, 0, 0, 0.6);
        C(STEEL, 0, 0.014, 0, 0.045, 0.028, 0);
      } else if (k < 0.92) {
        C(pick(q, [0xe8413c, 0xfff1e0, 0x74c0fc]), 0, 0.045, 0, 0.045, 0.13, 0, HP);
        sheet(0xd8ecf5, 0.2, 0.1, 0.2, 0.14, q * 5, false, 0.02);
      } else
        for (let b = 0; b < 3; b++)
          sheet(
            pick(R(b), PASTEL),
            (R(b + 2) - 0.5) * 0.7,
            (R(b + 5) - 0.5) * 0.7,
            0.16,
            0.11,
            R(b + 8) * 6,
          );
    }

    // ------------------------------------------------------------ wall faces
    // Same order as arch.ts: the direction from a wall cell out to the open cell it faces.
    const DIRS = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const PLAIN = 0,
      WINDOW = 1,
      DOOR = 2,
      NATURAL = 3;
    /** What arch.ts drew on the face of wall cell (wx, wz) looking out along DIRS[di]. Mirrors its hashes. */
    function faceKind(wx: number, wz: number, di: number, nf: number): number {
      const [dx, dz] = DIRS[di];
      const ox = wx + dx,
        oz = wz + dz;
      const ni = ox >= 0 && oz >= 0 && ox < W && oz < H ? oz * W + ox : -1;
      if (ni >= 0 ? isIn(nf, ni) : isIndoor(nf)) return PLAIN;
      if (wallKind[wz * W + wx] !== WALL.BUILDING) return NATURAL;
      const h = wallTop(wz * W + wx);
      // On Ch1 (`arch.ts`), every ground-floor exterior WALL.BUILDING face >= 3.8 m carries shopfronts, parlor windows,
      // or stoops: never glue wall_pipes, corkboards, tool pegboards, or lifebuoys over exterior building glazing (`a2_27/29`, `a4_09`, `37`, `46`, `48`)!
      if (def.id === 'ch1' && lv === 0 && h >= 3.8 && nf !== F.WATER) return WINDOW;
      const street = nf === F.ASPHALT || nf === F.SIDEWALK,
        bx = Math.floor(wx / 3),
        bz = Math.floor(wz / 3);
      const along = (wx * Math.abs(dz) + wz * Math.abs(dx)) % 3;
      if (street && h >= 6.5 && H2(bx * 3 + di, bz * 5 + 7) < 0.6)
        return along === 1 && H2(bx + di, bz) < 0.5 ? DOOR : WINDOW;
      if (h >= 4 && along === 1 && H2(bx * 5 + di, bz * 3 + 1) < 0.35) return DOOR;
      return PLAIN;
    }
    /** Height of the tallest floor item standing against each wall face (key: open cell index * 4 + di). */
    const faceItem = new Map<number, number>();

    const kitFor = (f: number, i: number, wallKind: number): Item[] => {
      const h = hint[i];
      if (f === F.SAFE) return K_SAFE;
      if (SIGKIT[sig[i]]) return SIGKIT[sig[i]]!;
      if (isIn(f, i)) {
        if (K_HINT[h]) return K_HINT[h];
        if (f === F.TILES) return chap === 2 ? K_HOSP : chap === 6 ? K_AQUA : K_LAB;
        return chap === 2
          ? K_MALL
          : chap === 3
            ? K_PLANT
            : chap === 4
              ? K_HOME
              : chap === 6
                ? K_COAST_SHOP
                : K_SHOP;
      }
      if (roofCell(i, f)) return hint[i] === HINT.PARKING ? K_PARKING : K_ROOF;
      if (f === F.ASPHALT || f === F.SIDEWALK)
        return chap === 3
          ? K_INDUS
          : chap === 6
            ? f === F.SIDEWALK
              ? K_BOARDWALK
              : h === HINT.ALLEY
                ? K_INDUS
                : K_PARKING
            : h === HINT.PARKING
              ? K_PARKING
              : chap === 4
                ? K_SUBURB_ST
                : K_STREET;
      if (f === F.CONCRETE)
        return chap === 6 && h === HINT.PAVILION
          ? K_HINT[HINT.PAVILION]
          : h === HINT.PARKING && chap !== 3
            ? K_PARKING
            : K_INDUS;
      if (chap === 3) return K_RAIL;
      if (chap === 6) return f === F.DIRT ? K_BEACH : K_PARK;
      if (chap !== 4) return K_PARK;
      return wallKind === WALL.BUILDING || wallKind === WALL.FENCE ? K_YARD : K_FOREST;
    };

    // ----------------------------------------------------------- open scatter
    const LEAF = [0xffa94d, 0xffd43b, 0xe8793c, 0xc98f6a];
    function scatter(f: number, x: number, z: number, i: number, r: number, edge: boolean): void {
      const q = hash2(x * 11 + 3, z * 19 + 7),
        px = (x + 0.2 + hash2(x * 5 + 1, z * 3 + 2) * 0.6) * T,
        pz = (z + 0.2 + hash2(x * 3 + 4, z * 7 + 6) * 0.6) * T;
      const yaw = q * 6.283;
      if (f === F.GRASS || f === F.DIRT) {
        if (f === F.DIRT && chap === 6) {
          // Coastal beach sand (ch6): seashells, smooth pebbles, bleached driftwood twigs & stray ticket stubs — never green grass or ferns.
          const p = 0.16 * DENSITY;
          if (r > p) return;
          begin(px, pz, yaw);
          stats.scatter++;
          const k = r / p;
          if (k < 0.54) {
            const SHELL = [0xfff6e0, 0xf7caa8, 0xd8c8b0, 0xffd6e3];
            for (let b = 0; b < 2 + Math.floor(q * 3); b++)
              SP(
                pick(R(b), SHELL),
                (R(b + 3) - 0.5) * 0.85,
                0.025,
                (R(b + 7) - 0.5) * 0.85,
                0.055 + R(b + 11) * 0.035,
                0.028,
                0.05 + R(b + 13) * 0.03,
                0,
              );
          } else if (k < 0.82) {
            B(0xb89c7a, 0, 0.028, 0, 0.42 + q * 0.25, 0.045, 0.065, 1, 0, q * 6);
            if (q < 0.5) B(0xa38664, 0.18, 0.024, 0.12, 0.24, 0.036, 0.05, 0, 0, q * 4 + 1.1);
          } else {
            for (let b = 0; b < 2; b++)
              sheet(
                pick(R(b), [0xffd6e3, 0xfff3b0, 0xc7e8e4]),
                (R(b + 2) - 0.5) * 0.65,
                (R(b + 5) - 0.5) * 0.65,
                0.15,
                0.1,
                R(b + 8) * 6,
              );
          }
          return;
        }
        const grass = f === F.GRASS,
          forest = chap === 4,
          p = (grass ? 0.3 : chap === 3 ? 0.1 : 0.2) * DENSITY;
        if (r > p) return;
        begin(px, pz, yaw);
        stats.scatter++;
        const k = r / p;
        if (k < (grass ? 0.56 : 0.3)) {
          // Tuft: a few blades, sometimes with flowers.
          const c = grass ? 0x7fcf8a : 0x8fae6a,
            nb = 3 + Math.floor(q * 3);
          for (let b = 0; b < nb; b++) {
            const a = b * 2.2 + q * 6;
            G(
              b % 2 ? c : 0x4f9f62,
              Math.cos(a) * 0.09,
              Math.sin(a) * 0.09,
              0.035,
              0.2 + R(b) * 0.2,
              Math.sin(a) * 0.3,
              -Math.cos(a) * 0.3,
            );
          }
          if (grass && q < 0.4)
            for (let b = 0; b < 3; b++) {
              const fx = (R(b + 6) - 0.5) * 0.5,
                fz = (R(b + 9) - 0.5) * 0.5;
              G(0x4f9f62, fx, fz, 0.012, 0.2);
              prim(
                BLADE,
                pick(R(b + 3), [0xfff1c9, 0xffb3d1, 0xffd43b, 0xc9b8ff]),
                fx,
                0.27,
                fz,
                0.06,
                0.09,
                0.06,
                0,
                0,
                b,
                Math.PI,
              );
            }
        } else if (k < 0.72 && (forest || chap === 1)) {
          for (let b = 0; b < 3 + Math.floor(q * 4); b++)
            sheet(
              pick(R(b), LEAF),
              (R(b + 4) - 0.5) * 1.1,
              (R(b + 9) - 0.5) * 1.1,
              0.13,
              0.08,
              R(b + 14) * 6,
              false,
              0.022,
            );
        } else if (k < 0.82) {
          SP(0x8a8197, 0, 0.05, 0, 0.08 + q * 0.035, 0.07, 0.09);
        } // pebble
        else if (k < 0.88 && forest) {
          C(CREAM, 0, 0.06, 0, 0.03, 0.12, 0);
          D(q < 0.6 ? 0xe8413c : 0xc98f6a, 0, 0.11, 0, 0.1, 0.08, 0.1, 0);
        } else if (k < 0.93 && forest && !grass) {
          prim(BLADE, 0x8a5a3c, 0, 0.05, 0, 0.05, 0.14, 0.05, 0, HP * 0.9);
          prim(BLADE, 0x7a4f35, 0.3, 0.05, 0.2, 0.045, 0.12, 0.045, 0, HP * 0.9, 1);
        } // pinecones
        else if (forest && !edge) fern.f(q);
        else
          for (let b = 0; b < 3; b++) {
            const a = b * 2.2 + q * 6;
            G(
              0x5aa86a,
              Math.cos(a) * 0.08,
              Math.sin(a) * 0.08,
              0.03,
              0.18 + R(b) * 0.1,
              Math.sin(a) * 0.3,
              -Math.cos(a) * 0.3,
            );
          }
        return;
      }
      if (f === F.SAFE) return;
      // (A roof is swept by the wind and nobody walks it: a third of the street's litter.)
      const indoor = isIn(f, i),
        p = (indoor ? 0.06 : roofCell(i, f) ? 0.02 : f === F.CONCRETE ? 0.055 : 0.07) * DENSITY;
      if (r > p) return;
      begin(px, pz, yaw);
      stats.scatter++;
      const k = r / p,
        h = hint[i];
      if (k < 0.42) {
        // Dropped sheets (the ground texture has a few too; these catch the light).
        for (let b = 0; b < 2 + Math.floor(q * 3); b++)
          sheet(
            b % 3 === 2 ? 0xf4ecd8 : PAPER,
            (R(b) - 0.5) * 0.9,
            (R(b + 4) - 0.5) * 0.9,
            0.21,
            0.3,
            R(b + 8) * 6,
          );
      } else if (indoor) {
        if (k < 0.5 && (chap === 2 || h === HINT.TOYS) && f !== F.TILES) shopBags.f(q * 0.49);
        else if (k < 0.48 && f === F.TILES && chap === 2) wetSign.f(q);
        else if (k < 0.64) {
          C(pick(q, [0xe8413c, 0xfff1e0, 0x74c0fc]), 0, 0.045, 0, 0.045, 0.13, 0, HP);
          sheet(0xd8ecf5, 0.2, 0.1, 0.2, 0.14, q * 5, false, 0.02);
        } // dropped cup and a spill
        else if (k < 0.7 && (chap === 3 || h === HINT.PARKING)) cone.f(q);
        else if (k < 0.74 && chap === 4) backpack.f(q);
        else if (k < 0.84) cardboard.f(q);
        else
          for (let b = 0; b < 3; b++)
            sheet(
              pick(R(b), PASTEL),
              (R(b + 2) - 0.5) * 0.7,
              (R(b + 5) - 0.5) * 0.7,
              0.16,
              0.11,
              R(b + 8) * 6,
            ); // flyers
      } else {
        if (k < 0.5 && chap === 1) umbrella.f(q);
        else if (k < 0.52 && chap === 4)
          for (let b = 0; b < 5; b++)
            sheet(
              pick(R(b), LEAF),
              (R(b + 4) - 0.5) * 1.1,
              (R(b + 9) - 0.5) * 1.1,
              0.13,
              0.08,
              R(b + 14) * 6,
              false,
              0.022,
            );
        else if (k < 0.57) cone.f(q * 0.5);
        else if (k < 0.7) cardboard.f(q);
        else if (k < 0.8) {
          C(pick(q, [0xe8413c, 0xc9c6d6, 0x8ce99a]), 0, 0.04, 0, 0.04, 0.12, 0, HP);
          C(0xc9c6d6, 0.25, 0.04, 0.2, 0.04, 0.12, 0, HP, 0.8);
        } // cans
        else if (k < 0.88 && chap === 3) {
          B(STEEL, 0, 0.03, 0, 0.5, 0.05, 0.08, 1, 0, 0.4);
          B(0x6b4a34, 0.2, 0.05, 0.3, 0.8, 0.1, 0.16, 1, 0, -0.5);
        } // scrap
        else if (k < 0.91 && chap !== 3) bags.f(0.6 + q * 0.4);
        else
          for (let b = 0; b < 3; b++)
            sheet(
              pick(R(b), PASTEL),
              (R(b + 2) - 0.5) * 0.7,
              (R(b + 5) - 0.5) * 0.7,
              0.16,
              0.11,
              R(b + 8) * 6,
            );
      }
    }

    // ------------------------------------------------------------ burst rooms
    // A burst room (docs/traps-and-bursts.html, "Burst rooms") is a few tiles with supplies along its back wall, and those keep all
    // other clutter two tiles off: it stood bare. So each gets up to three things of its chapter against its side
    // walls or beside its door, clear of the supplies and of the lane from the door to the back wall. Seen only
    // once the door is off: nothing here is as tall as the room's walls, and nothing glows.
    {
      const triB = triCount;
      const kit = (f: number): Item[] => {
        if (chap === 2)
          return f === F.TILES || f === F.INTERIOR || f === F.WOOD
            ? [supplyBoxes, cabinet, linenCart, medBin, o2, supplyBoxes, boxes]
            : [drum, toolbox, boxes, gasCyl, jerry, cabinet];
        if (chap === 3) return [drum, sacks, toolbox, lockers, gasCyl, boxes, palletGoods, jerry];
        if (chap === 4)
          return isIndoor(f)
            ? [lockers, stackChairs, bookStack, boxes, cabinet, backpack]
            : [boxes, woodpile, hoseCoil, toolbox, cabinet, wheelie];
        return [boxes, cabinet, bottleCrate, stackChairs, boxes, mopBucket];
      };
      for (const b of def.bursts ?? []) {
        if (b.lv !== lv) continue;
        const d = def.doors.find((q) => q.id === b.door);
        if (!d) continue;
        const fx = b.face === '+x' ? 1 : b.face === '-x' ? -1 : 0,
          fz = b.face === '+z' ? 1 : b.face === '-z' ? -1 : 0;
        const { x0, z0, x1, z1 } = b.room;
        const cands: { x: number; z: number; di: number; k: number }[] = [];
        for (let z = Math.max(0, z0); z <= Math.min(H - 1, z1); z++)
          for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
            const i = z * W + x,
              f = floor[i];
            if (
              f === F.NONE ||
              f === F.WATER ||
              solid[i] ||
              propCell[i] ||
              doorCell[i] >= 0 ||
              maskBare[i] & NO_FLOOR
            )
              continue;
            // The lane the crowd leaves by: straight in from the door's tiles.
            if (fx ? z >= d.z0 && z <= d.z1 : x >= d.x0 && x <= d.x1) continue;
            for (let di = 0; di < 4; di++) {
              const [dx, dz] = DIRS[di],
                wx = x - dx,
                wz = z - dz;
              if (dx === fx && dz === fz) continue; // the back wall is the supplies'
              if (
                wx < 0 ||
                wz < 0 ||
                wx >= W ||
                wz >= H ||
                !isWallC(wz * W + wx) ||
                faceKind(wx, wz, di, f) !== PLAIN
              )
                continue;
              cands.push({ x, z, di, k: hash2(x * 23 + di * 5 + 9, z * 37 + di * 11 + 2) });
            }
          }
        cands.sort((p, q) => p.k - q.k);
        const want = Math.max(1, Math.min(3, Math.floor(((x1 - x0 + 1) * (z1 - z0 + 1)) / 5)));
        const took: { x: number; z: number }[] = [];
        for (const c of cands) {
          if (took.length >= want) break;
          if (took.some((q) => Math.abs(q.x - c.x) + Math.abs(q.z - c.z) < 2)) continue;
          const { x, z, di } = c,
            [dx, dz] = DIRS[di],
            i = z * W + x,
            f = floor[i];
          const room = roomTop(f, (z - dz) * W + x - dx, i) - 0.5;
          const list = kit(f).filter((q) => q.h <= room);
          if (!list.length) continue;
          const item = list[Math.floor(hash2(x * 29 + 7, z * 31 + 17) * list.length)];
          const off = 1 - item.d / 2 - 0.09,
            u = (hash2(x * 3 + 9, z * 5 + 1) - 0.5) * 0.3;
          const px = (x + 0.5) * T - dx * off - dz * u,
            pz = (z + 0.5) * T - dz * off + dx * u;
          let clear = true;
          for (const p of def.pickups)
            if (onGround(p) && Math.hypot(p.x - px, p.z - pz) < 1.5) clear = false;
          if (!clear) continue;
          begin(px, pz, Math.atan2(dx, dz));
          item.f(hash2(x * 41 + 1, z * 43 + 3));
          faceItem.set(i * 4 + di, item.h);
          mask[i] |= NO_FLOOR;
          stats.items++;
          took.push(c);
        }
      }
      stats.trisItems += triCount - triB;
    }

    // Declarative DressingKits from explicit AreaOverrides (`b.areaStyle(..., area, dressing)`).
    if (def.areaOverrides?.some((z) => z.lv === lv && z.dressing)) {
      const kitTaken = new Uint8Array(n);
      const tplFor = (kind: 'box' | 'cyl' | 'cone' | 'dome' | 'ball' | 'glow'): Tpl => {
        if (kind === 'cyl') return CYL;
        if (kind === 'cone') return CONE;
        if (kind === 'dome') return DOME;
        if (kind === 'ball') return BALL;
        return BOX;
      };
      let kitTriStart = triCount;
      dressAreaStyleZones({
        W,
        H,
        lv,
        zones: def.areaOverrides,
        floor,
        doorCell,
        propCell,
        mask,
        taken: kitTaken,
        NO_FLOOR,
        NO_WALL,
        isWallC,
        isPlainWallFace: (wx, wz, di, nf) => faceKind(wx, wz, di, nf) === PLAIN,
        roomTop,
        emitter: {
          begin: (x, z, yaw) => {
            kitTriStart = triCount;
            begin(x, z, yaw);
          },
          prim: (kind, color, x, y, z, sx, sy, sz, outline, rx, ry, rz) => {
            prim(
              tplFor(kind),
              color,
              x,
              y,
              z,
              sx,
              sy,
              sz,
              outline,
              rx,
              ry,
              rz,
              kind === 'glow' ? glow : S,
            );
          },
          // Vertical wall card in local XY plane at (x, y, z) facing local +Z (outward wall normal [sa, 0, ca])
          sheet: (color, x, y, w, h, z) => {
            if (veto) return;
            const hw = w / 2,
              hh = h / 2;
            const p: number[] = [];
            for (const [dx, dy] of [
              [-hw, -hh],
              [hw, -hh],
              [hw, hh],
              [-hw, hh],
            ]) {
              const lx = x + dx;
              p.push(ox + ca * lx + sa * z, oy + y + dy, oz - sa * lx + ca * z);
            }
            quad(S, rgb(color), [sa, 0, ca], p);
            triCount += 2;
          },
        },
        onWall: () => {
          stats.wall++;
          stats.trisWall += triCount - kitTriStart;
        },
        onItem: () => {
          stats.items++;
        },
        onScatter: () => {
          stats.scatter++;
          stats.trisScatter += triCount - kitTriStart;
        },
      });
    }

    // -------------------------------------------------------- signature rooms
    // A room with a name on its floor gets the things it is named for: a pizzeria its oven, a laundrette its washers,
    // a fish hall its ice. Each is found by flooding out from its label (`SIG_RULES`), then (1) every wall or island
    // item pass 1 puts in it comes from its own kit (`SIGKIT`, through `sig`), (2) a few set pieces are stood against
    // its walls or out on its floor for certain, and (3) the props already in it are dressed to match (a cloth over
    // a desk, fish on a counter). Safe rooms get a theme the same way (`SAFE_TH`, through `safeTheme`).
    // Burst rooms are never entered, and their doors and the look-alikes keep the same clear tiles and lanes.
    const sig = new Uint8Array(n),
      safeTheme = new Uint8Array(n);
    {
      const taken = new Uint8Array(n),
        lane = new Uint8Array(n),
        burstCell = new Uint8Array(n),
        maskHung = new Uint8Array(n);
      for (let i = 0; i < n; i++) if (mask[i] & NO_WALL) maskHung[i] = NO_FLOOR;
      for (const b of def.bursts ?? [])
        if (b.lv === lv)
          for (let z = Math.max(0, b.room.z0); z <= Math.min(H - 1, b.room.z1); z++)
            for (let x = Math.max(0, b.room.x0); x <= Math.min(W - 1, b.room.x1); x++)
              burstCell[z * W + x] = 1;
      const walk = (i: number): boolean => floor[i] !== F.NONE && floor[i] !== F.WATER;
      // Lanes: the six tiles straight in from every door and threshold stay clear of island pieces.
      const march = (c: number, ax: number, az: number): void => {
        for (let k = 0; k < 6; k++) {
          lane[c] = 1;
          const nx = (c % W) + ax,
            nz = Math.floor(c / W) + az;
          if (nx < 0 || nz < 0 || nx >= W || nz >= H || !walk(nz * W + nx) || solid[nz * W + nx])
            break;
          c = nz * W + nx;
        }
      };
      for (let z = 0; z < H; z++)
        for (let x = 0; x < W; x++) {
          const i = z * W + x;
          if (!walk(i)) continue;
          for (const [ax, az] of [
            [1, 0],
            [0, 1],
          ]) {
            if (x + ax >= W || z + az >= H) continue;
            const j = i + ax + az * W;
            if (!walk(j)) continue;
            if (
              doorCell[i] < 0 &&
              doorCell[j] < 0 &&
              (floor[i] === floor[j] || !(isIn(floor[i], i) || isIn(floor[j], j)))
            )
              continue;
            march(i, -ax, -az);
            march(j, ax, az);
          }
        }
      for (const f of def.fakeDoors ?? [])
        if ((f.lv ?? 0) === lv) {
          const ax = f.face === '+x' ? 1 : f.face === '-x' ? -1 : 0,
            az = f.face === '+z' ? 1 : f.face === '-z' ? -1 : 0;
          for (let z = f.z0; z <= f.z1; z++)
            for (let x = f.x0; x <= f.x1; x++) {
              const xx = x + ax,
                zz = z + az;
              if (xx >= 0 && zz >= 0 && xx < W && zz < H && walk(zz * W + xx))
                march(zz * W + xx, ax, az);
            }
        }
      const cellOf = (wx: number, wz: number): number => {
        const x = Math.floor(wx / T),
          z = Math.floor(wz / T);
        return x < 0 || z < 0 || x >= W || z >= H ? -1 : z * W + x;
      };
      /** Scenery the level itself hangs or stands at a point on this storey (a poster, a sign: `Deco`) is within `r` m. */
      const decoNear = (px: number, pz: number, r: number): boolean => {
        for (const d of def.decos ?? [])
          if (
            d.x1 === undefined &&
            storeyOfY(d.y, levels) === lv &&
            Math.abs(d.x - px) < r + (d.w ?? 0) / 2 &&
            Math.abs(d.z - pz) < r + (d.d ?? 0) / 2
          )
            return true;
        return false;
      };
      const pickupClear = (px: number, pz: number, r: number): boolean => {
        for (const p of def.pickups)
          if (onGround(p) && Math.hypot(p.x - px, p.z - pz) < r) return false;
        return true;
      };
      /** Tile i can take a piece: open floor, nothing on it, not kept clear by mask M, not a corridor or a burst room. */
      const freeAt = (i: number, M: Uint8Array = mask): boolean =>
        walk(i) &&
        !solid[i] &&
        !propCell[i] &&
        doorCell[i] < 0 &&
        !(M[i] & NO_FLOOR) &&
        !taken[i] &&
        !burstCell[i] &&
        !corr[i] &&
        def.ramp[o + i] === 0;
      interface Slot {
        x: number;
        z: number;
        di: number;
        k: number;
      }
      /** Free tiles of `cells` with a plain wall face behind them, in a fixed shuffled order. */
      const wallSlots = (cells: number[], M: Uint8Array = mask): Slot[] => {
        const out: Slot[] = [];
        for (const i of cells) {
          if (!freeAt(i, M) || Math.min(runX[i], runZ[i]) < 2) continue;
          const x = i % W,
            z = (i - x) / W;
          for (let di = 0; di < 4; di++) {
            const [dx, dz] = DIRS[di],
              wx = x - dx,
              wz = z - dz;
            if (
              wx < 0 ||
              wz < 0 ||
              wx >= W ||
              wz >= H ||
              !isWallC(wz * W + wx) ||
              faceKind(wx, wz, di, floor[i]) !== PLAIN
            )
              continue;
            out.push({ x, z, di, k: hash2(x * 23 + di * 5 + 9, z * 37 + di * 11 + 2) });
          }
        }
        return out.sort((a, b) => a.k - b.k);
      };
      /** Stands `item` against the wall of slot `s` (`flush`: hung on it), if it fits under the wall's top and, with `clear`, that far from any pickup. */
      const putWall = (s: Slot, item: Item, flush = false, clear = 0): boolean => {
        const { x, z, di } = s,
          [dx, dz] = DIRS[di],
          i = z * W + x;
        if (taken[i] || item.h > roomTop(floor[i], (z - dz) * W + x - dx, i) - 0.25) return false;
        const off = 1 - item.d / 2 - (flush ? 0.012 : 0.09),
          px = (x + 0.5) * T - dx * off,
          pz = (z + 0.5) * T - dz * off;
        if (
          (item.h > 1.2 && lampNear(px, pz, 0.8)) ||
          (clear > 0 && !pickupClear(px, pz, clear)) ||
          decoNear(px, pz, 1.1)
        )
          return false;
        begin(px, pz, Math.atan2(dx, dz));
        item.f(hash2(x * 41 + 1, z * 43 + 3));
        faceItem.set(i * 4 + di, item.h);
        taken[i] = 1;
        mask[i] |= NO_FLOOR;
        stats.items++;
        return true;
      };
      /** Up to `want` pieces from `items` (in turn) against the walls of `cells`, at least `gap` tiles apart. */
      const wallSet = (
        cells: number[],
        items: Item[],
        want: number,
        gap = 2,
        M: Uint8Array = mask,
        flush = false,
        clear = 0,
      ): number => {
        const took: Slot[] = [];
        for (const s of wallSlots(cells, M)) {
          if (took.length >= want) break;
          if (took.some((q) => Math.abs(q.x - s.x) + Math.abs(q.z - s.z) < gap)) continue;
          if (putWall(s, items[took.length % items.length], flush, clear)) took.push(s);
        }
        return took.length;
      };
      /** Tiles of `cells` out in the open (nothing on any tile round them, off the lanes) that `on` picks: for island pieces. */
      const openCells = (cells: number[], on: (x: number, z: number) => boolean): number[] =>
        cells.filter((i) => {
          const x = i % W,
            z = (i - x) / W;
          if (!on(x, z) || !freeAt(i) || lane[i] || Math.min(runX[i], runZ[i]) < 5) return false;
          for (let az = -1; az <= 1; az++)
            for (let ax = -1; ax <= 1; ax++) {
              const xx = x + ax,
                zz = z + az,
                j = zz * W + xx;
              if (
                xx < 0 ||
                zz < 0 ||
                xx >= W ||
                zz >= H ||
                !walk(j) ||
                solid[j] ||
                doorCell[j] >= 0 ||
                taken[j] ||
                burstCell[j]
              )
                return false;
            }
          return (
            !lampNear((x + 0.5) * T, (z + 0.5) * T, 1.2) &&
            !decoNear((x + 0.5) * T, (z + 0.5) * T, 1.5)
          );
        });
      const putOpen = (i: number, item: Item, yaw: number): void => {
        const x = i % W,
          z = (i - x) / W;
        begin((x + 0.5) * T, (z + 0.5) * T, yaw);
        item.f(hash2(x * 41 + 1, z * 43 + 3));
        taken[i] = 1;
        mask[i] |= NO_FLOOR;
        stats.items++;
      };
      const islands = (
        cells: number[],
        items: Item[],
        want: number,
        on: (x: number, z: number) => boolean,
      ): void => {
        const list = openCells(cells, on);
        for (let k = 0; k < Math.min(want, list.length); k++) {
          const i = list[Math.floor((k * list.length) / Math.min(want, list.length))];
          putOpen(i, items[k % items.length], hash2(i % W, 7 + Math.floor(i / W)) < 0.5 ? 0 : HP);
        }
      };

      // Find the rooms.
      const rooms: { id: number; cells: number[] }[] = [];
      for (const [rc, re, id, rect, floors, seed] of SIG_RULES) {
        if (rc !== chap) continue;
        for (const l of def.labels) {
          if (!onGround(l) || !re.test(l.text)) continue;
          const sx = Math.floor(l.x) + (seed?.[0] ?? 0),
            sz = Math.floor(l.z) + (seed?.[1] ?? 0);
          const x0 = Math.max(0, sx + rect[0]),
            z0 = Math.max(0, sz + rect[1]),
            x1 = Math.min(W - 1, sx + rect[2]),
            z1 = Math.min(H - 1, sz + rect[3]);
          const ok = (i: number): boolean =>
            floors.includes(floor[i]) && sig[i] === 0 && doorCell[i] < 0 && !burstCell[i];
          // (A label can lie on a threshold or against a wall: start from the nearest tile of the room's floor.)
          let start = -1;
          for (const [ax, az] of [
            [0, 0],
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
            [1, 1],
            [-1, 1],
            [1, -1],
            [-1, -1],
          ]) {
            const xx = sx + ax,
              zz = sz + az;
            if (start < 0 && xx >= x0 && zz >= z0 && xx <= x1 && zz <= z1 && ok(zz * W + xx))
              start = zz * W + xx;
          }
          if (start < 0) continue;
          const cells = [start];
          sig[start] = id;
          for (let k = 0; k < cells.length; k++) {
            const c = cells[k],
              cx = c % W,
              cz = (c - cx) / W;
            for (const [ax, az] of DIRS) {
              const xx = cx + ax,
                zz = cz + az,
                j = zz * W + xx;
              if (xx < x0 || zz < z0 || xx > x1 || zz > z1 || !ok(j)) continue;
              sig[j] = id;
              cells.push(j);
            }
          }
          rooms.push({ id, cells });
        }
      }

      // Set pieces, room by room.
      for (const { id, cells: c } of rooms) {
        if (id === SG.PIZZA) {
          wallSet(c, [pizzaOven], 1);
          wallSet(c, [pizzaBoxes, stackChairs], 2);
        } else if (id === SG.LAUNDRY) {
          wallSet(c, [washer], 5, 1);
          wallSet(c, [foldTable], 1);
          islands(c, [foldTable], 2, (x, z) => (x + z * 3) % 7 === 0);
        } else if (id === SG.DINER) wallSet(c, [pieRack, vending], 2);
        else if (id === SG.GARAGE) {
          // Wheel stops in the empty bays of every row of parked cars along a wall.
          const rows = new Set<number>();
          const rowKey = (x: number, z: number, di: number): number =>
            di * 4096 + (DIRS[di][0] ? x : z);
          for (const p of def.props)
            if (p.type === 'car' && (p.lv ?? 0) === lv)
              for (let z = p.z; z < p.z + p.d; z++)
                for (let x = p.x; x < p.x + p.w; x++)
                  for (let di = 0; di < 4; di++)
                    if (wallAt(x - DIRS[di][0], z - DIRS[di][1])) rows.add(rowKey(x, z, di));
          for (const s of wallSlots(c)) {
            if (!rows.has(rowKey(s.x, s.z, s.di)) || lane[s.z * W + s.x]) continue;
            const [dx, dz] = DIRS[s.di];
            begin((s.x + 0.5 + dx * 0.125) * T, (s.z + 0.5 + dz * 0.125) * T, Math.atan2(dx, dz));
            wheelStop.f(0);
            stats.items++;
          }
        } else if (id === SG.WAIT) wallSet(c, [seatRow, seatRow, plant], 10, 1);
        else if (id === SG.LOBBY) {
          wallSet(c, [seatRow, plant, seatRow, palm], 10, 2);
          islands(c, [chairBank], 12, (x, z) => x % 6 === 2 && z % 5 === 3);
        } else if (id === SG.POD) wallSet(c, [napPod], 5, 2);
        else if (id === SG.CLINIC) wallSet(c, [napPod, napPod, eegCart], 7, 3);
        else if (id === SG.CINE) {
          wallSet(c, [posterCase], 8, 3, mask, true);
          wallSet(c, [popcornCart], 1);
        } else if (id === SG.TOYS) {
          wallSet(c, [toyShelf], 12, 2);
          islands(c, [toyBin, plush], 8, (x, z) => x % 5 === 1 && z % 5 === 2);
        } else if (id === SG.FISH) {
          wallSet(c, [iceCrate, iceCrate, fishTubs], 7, 2);
          islands(c, [fishStall], 4, (x, z) => x % 5 === 2 && z % 4 === 1);
        } else if (id === SG.MIX) {
          wallSet(c, [pipeManifold, valveStand], 16, 4);
          // Hazard-taped keep-clear boxes on the floor, a drum or a valve standing in each.
          const list = openCells(c, (x, z) => x % 7 === 3 && z % 6 === 2).filter(
            (i) => !(mask[i] & NO_PAINT),
          );
          for (let k = 0; k < Math.min(12, list.length); k++) {
            const i = list[Math.floor((k * list.length) / Math.min(12, list.length))],
              x = i % W,
              z = (i - x) / W;
            begin((x + 0.5) * T, (z + 0.5) * T, 0);
            for (let e = 0; e < 4; e++)
              for (let j = 0; j < 4; j++) {
                const a = -0.6 + j * 0.4,
                  b = e < 2 ? -0.75 : 0.75;
                sheet(
                  j % 2 ? 0x2b2540 : 0xffd43b,
                  e % 2 ? b : a,
                  e % 2 ? a : b,
                  e % 2 ? 0.1 : 0.4,
                  e % 2 ? 0.4 : 0.1,
                  0,
                  false,
                  0.022,
                );
              }
            (k % 3 === 2 ? valveStand : drum).f(hash2(x * 41 + 1, z * 43 + 3));
            taken[i] = 1;
            mask[i] |= NO_FLOOR;
            stats.items++;
          }
        } else if (id === SG.LABS) wallSet(c, [fumeHood, labBench], 4, 2);
        else if (id === SG.SAWYARD) {
          wallSet(c, [leanPlanks, logPile, plankStack], 9, 2);
          islands(c, [logPile, sawBench], 4, (x, z) => x % 6 === 1 && z % 4 === 2);
        } else if (id === SG.SAWMILL) {
          wallSet(c, [plankStack, leanPlanks], 4, 2);
          islands(c, [sawBench], 2, (x, z) => x % 5 === 0 && z % 4 === 1);
        } else if (id === SG.ARCADE_BW) {
          wallSet(c, [arcade, arcade, vending], 6, 1);
        } else if (id === SG.AQUA_HALL) {
          wallSet(c, [lowBench, stanchion], 3, 2);
        } else if (id === SG.CHILLER) {
          wallSet(c, [pipeManifold, valveStand], 5, 2);
        } else if (id === SG.SURF_SHOP) {
          wallSet(c, [rack, umbrella, palm], 4, 2);
        } else if (id === SG.TAFFY_SHOP) {
          wallSet(c, [pieRack, balloons], 3, 2);
        } else if (id === SG.MIRROR_H) {
          wallSet(c, [posterCase], 5, 3, mask, true);
          wallSet(c, [stanchion, lowBench], 5, 2);
        } else if (id === SG.HAUNTED_H) {
          wallSet(c, [posterCase], 5, 3, mask, true);
          wallSet(c, [bookcase, candles, stanchion], 5, 3);
        } else if (id === SG.WARDROBE) {
          wallSet(c, [lockers, rack, dressForm], 7, 2);
        } else if (id === SG.PAVILION) {
          wallSet(c, [linenCart, laundryBasket, lowBench], 6, 3);
        }
      }

      // The props standing in those rooms, dressed to match. Each is drawn in its own frame: x across it, z along it.
      for (const p of def.props) {
        if ((p.lv ?? 0) !== lv || p.rot !== undefined || p.x < 0 || p.z < 0 || p.x >= W || p.z >= H)
          continue;
        if (p.look) continue; // drawn as something else (proplooks.ts): not this type's furniture
        const id = sig[Math.floor(p.z) * W + Math.floor(p.x)];
        if (
          !id ||
          (p.type !== 'desk' &&
            p.type !== 'counter' &&
            p.type !== 'pillar' &&
            p.type !== 'terminal')
        )
          continue;
        const cx = (p.x + p.w / 2) * T,
          cz = (p.z + p.d / 2) * T,
          ry = p.w > p.d ? HP : 0,
          len = Math.max(p.w, p.d) * T,
          wid = Math.min(p.w, p.d) * T;
        const ux = Math.cos(ry),
          uz = -Math.sin(ry),
          vx = Math.sin(ry),
          vz = Math.cos(ry),
          pr = hash2(p.x * 31 + 7, p.z * 17 + 3);
        /** How many tiles beside the prop, `dist` m out on side `s`, are free. */
        const sideFree = (s: number, dist: number): number => {
          let k = 0;
          for (let t = -len / 2 + 1; t < len / 2; t += T) {
            const c = cellOf(cx + ux * s * dist + vx * t, cz + uz * s * dist + vz * t);
            if (c >= 0 && freeAt(c)) k++;
          }
          return k;
        };
        const bestSide = (dist: number): number => {
          const a = sideFree(1, dist) + sideFree(1, dist + T),
            b = sideFree(-1, dist) + sideFree(-1, dist + T);
          return a === 0 && b === 0 ? 0 : a >= b ? 1 : -1;
        };
        /** Keeps the tiles beside the prop, `dist` m out on side `s`, for what was just put there. */
        const claim = (s: number, dist: number): void => {
          for (let t = -len / 2 + 1; t < len / 2; t += T) {
            const c = cellOf(cx + ux * s * dist + vx * t, cz + uz * s * dist + vz * t);
            if (c >= 0) {
              taken[c] = 1;
              mask[c] |= NO_FLOOR;
            }
          }
        };
        /** A line of rope posts along the prop, `dist` m out on side `s`. */
        const rope = (s: number, dist: number): number => {
          let k = 0;
          for (let t = -len / 2 + 1; t < len / 2; t += T) {
            const px = cx + ux * s * dist + vx * t,
              pz = cz + uz * s * dist + vz * t,
              c = cellOf(px, pz);
            if (c < 0 || !freeAt(c)) continue;
            begin(px, pz, ry - HP);
            stanchion.f(0);
            taken[c] = 1;
            mask[c] |= NO_FLOOR;
            stats.items++;
            k++;
          }
          return k;
        };
        const top = 1.165,
          till = 0.125 * len + 0.4; // a counter's top, and the middle stretch its till may stand in
        if (p.type === 'pillar') {
          // Level number on every face of a car-park pillar, above its safety band.
          if (id !== SG.GARAGE || p.w !== p.d) continue;
          for (let k = 0; k < 4; k++) {
            begin(cx, cz, k * HP);
            const fz = wid * 0.3 + 0.02;
            B(0xffd43b, 0, 2.3, fz, 0.6, 0.6, 0.04);
            B(DARK, 0, 2.06, fz + 0.024, 0.44, 0.04, 0.012, 0);
            digit(DARK, lv + 1, 0, 2.34, fz + 0.024, 0.34);
          }
          stats.items++;
        } else if (p.type === 'desk') {
          if (id !== SG.PIZZA && id !== SG.DINER) continue;
          // A tablecloth to the floor over the desk, and something on it where the monitor was.
          const tw = wid * 0.8 + 0.1,
            tl = len * 0.8 + 0.1,
            pizza = id === SG.PIZZA;
          begin(cx, cz, ry);
          B(pizza ? PAPER : CREAM, 0, 0.495, 0, tw, 0.75, tl);
          B(pizza ? RED : TEAL, 0, 0.2, 0, tw + 0.02, 0.07, tl + 0.02, 0);
          if (pizza) {
            const nx = Math.round(tw / 0.42),
              nz = Math.round(tl / 0.42);
            for (let a = 0; a < nx; a++)
              for (let b = 0; b < nz; b++)
                if ((a + b) & 1)
                  sheet(
                    RED,
                    -tw / 2 + (a + 0.5) * (tw / nx),
                    -tl / 2 + (b + 0.5) * (tl / nz),
                    tw / nx,
                    tl / nz,
                    0,
                    false,
                    0.882,
                  );
            for (let k = 0; k < 5; k++)
              B(
                k % 2 ? CREAM : 0xfff1c9,
                0,
                0.925 + k * 0.1,
                0,
                0.72,
                0.096,
                0.72,
                k === 0 || k === 4 ? 1 : 0,
                0,
                (hash2(p.x + k, p.z * 3) - 0.5) * 0.3,
              );
            B(RED, 0, 1.378, 0, 0.3, 0.012, 0.3, 0, 0, 0.5);
            C(0xf2c14e, 0, 0.89, -tl * 0.3, 0.3, 0.03, 2);
            C(0xd9534f, 0, 0.91, -tl * 0.3, 0.24, 0.014, 0);
          } else {
            B(CREAM, 0, 0.9, 0, 0.8, 0.06, 0.8);
            B(0xbfe6ff, 0, 1.15, 0, 0.72, 0.46, 0.72);
            B(RED, 0, 1.41, 0, 0.82, 0.06, 0.82);
            C(0xd9a05a, 0, 1.47, 0, 0.2, 0.07, 2);
            C(0xfff1c9, 0, 1.51, 0, 0.15, 0.014, 0);
            for (const s of [-1, 1])
              for (const q of [-1, 1]) {
                C(PAPER, s * tw * 0.26, 0.878, q * tl * 0.3, 0.16, 0.016, 0);
                C(
                  pick(hash2(p.x + s, p.z + q), [RED, 0xffd43b]),
                  s * tw * 0.26 + 0.2,
                  0.93,
                  q * tl * 0.3 + 0.1,
                  0.035,
                  0.12,
                  0,
                );
              }
            // Booth benches down both long sides, where the floor beside the table is free.
            for (const s of [-1, 1]) {
              const bx = s * (wid * 0.4 + 0.42);
              if (sideFree(s, wid * 0.4 + 0.5) < Math.round(len / T)) continue;
              B(RED, bx, 0.25, 0, 0.5, 0.5, len * 0.8);
              B(RED, bx + s * 0.22, 0.8, 0, 0.14, 0.8, len * 0.8);
              B(CREAM, bx + s * 0.22, 1.22, 0, 0.16, 0.05, len * 0.8 + 0.02, 0);
              claim(s, wid * 0.4 + 0.5);
            }
          }
          stats.items++;
        } else if (p.type === 'terminal') {
          // The take-a-number machine of a waiting room: a queue rope in front of it.
          if (id === SG.WAIT) {
            const s = bestSide(T * 2);
            if (s && !rope(s, T * 2)) rope(s, T * 3);
          }
        } else if (id === SG.LAUNDRY) {
          // A counter here is a bank of washers: a round door every metre down each open face, soap and towels on top.
          begin(cx, cz, ry);
          const nw = Math.max(1, Math.round(len / 1.0));
          for (const s of [-1, 1]) {
            const c = cellOf(cx + ux * s * (wid * 0.4 + 0.6), cz + uz * s * (wid * 0.4 + 0.6));
            if (c < 0 || isWallC(c)) continue;
            for (let k = 0; k < nw; k++) {
              const z = -len / 2 + (k + 0.5) * (len / nw),
                fx = s * wid * 0.4;
              C(STEEL, fx, 0.56, z, 0.3, 0.07, 2, 0, HP);
              C(
                hash2(p.x + k, p.z + s) < 0.3
                  ? pick(hash2(p.x * 3 + k, p.z + s), PASTEL)
                  : 0x9fd8ff,
                fx + s * 0.03,
                0.56,
                z,
                0.22,
                0.05,
                0,
                0,
                HP,
              );
              B(
                pick(hash2(p.x + k * 7, p.z - s), [RED, TEAL, 0xffd43b]),
                fx + s * 0.012,
                0.98,
                z + 0.28,
                0.02,
                0.06,
                0.1,
                0,
              );
            }
          }
          for (let k = 0; k < nw; k += 3) {
            const z = -len / 2 + (k + 0.5) * (len / nw);
            if (Math.abs(z) < till) continue;
            if (k % 2) {
              C(0x74c0fc, 0, top + 0.14, z, 0.1, 0.28);
              C(PAPER, 0, top + 0.31, z, 0.045, 0.06, 0);
            } else
              for (let j = 0; j < 3; j++)
                B(
                  pick(hash2(p.x + k, p.z + j), [PAPER, 0xbfeaff, 0xffc9d6]),
                  0,
                  top + 0.035 + j * 0.07,
                  z,
                  0.4,
                  0.065,
                  0.32,
                  j === 2 ? 1 : 0,
                );
          }
          stats.items++;
        } else if (id === SG.MARKET) {
          // Crates of produce on a market stall.
          begin(cx, cz, ry);
          if (len < 3) produce(0, top, -0.62, pr);
          else
            for (const f of [-0.4, -0.27, 0.27, 0.4])
              if (Math.abs(f * len) > till + 0.3)
                produce(
                  (hash2(p.x * 3 + Math.round(f * 10), p.z) - 0.5) * 0.3,
                  top,
                  f * len,
                  hash2(p.x + Math.round(f * 20), p.z * 5 + 1),
                );
          stats.items++;
        } else if (id === SG.PIZZA || id === SG.DINER) {
          begin(cx, cz, ry);
          if (id === SG.PIZZA) {
            for (const f of [-0.38, 0.24]) {
              C(0xf2c14e, 0, top + 0.015, f * len, 0.3, 0.03, 2);
              C(0xd9534f, 0, top + 0.036, f * len, 0.24, 0.014, 0);
            }
            for (let k = 0; k < 4; k++)
              B(
                k % 2 ? CREAM : 0xfff1c9,
                0.1,
                top + 0.03 + k * 0.06,
                0.36 * len,
                0.42,
                0.055,
                0.42,
                k === 0 || k === 3 ? 1 : 0,
                0,
                (hash2(p.x + k, p.z) - 0.5) * 0.4,
              );
            for (let k = 0; k < 3; k++)
              C(
                pick(hash2(p.x, p.z + k), [RED, 0x74c0fc, 0xffd43b]),
                -0.2 + k * 0.2,
                top + 0.09,
                -0.26 * len,
                0.06,
                0.18,
                k === 1 ? 2 : 0,
              );
          } else {
            // Pies under a cover, a coffee pot, and chrome stools down the side people sit at.
            for (const f of [-0.36, 0.3]) {
              C(STEEL, 0, top + 0.02, f * len, 0.26, 0.04, 2);
              C(0xd9a05a, 0, top + 0.08, f * len, 0.2, 0.08, 0);
              C(
                pick(hash2(p.x, p.z + Math.round(f * 9)), [0xfff1c9, 0xd9534f]),
                0,
                top + 0.127,
                f * len,
                0.15,
                0.014,
                0,
              );
            }
            C(DARK, 0, top + 0.03, 0.42 * len, 0.14, 0.06);
            C(0x8a5a3c, 0, top + 0.17, 0.42 * len, 0.1, 0.22);
            C(DARK, 0, top + 0.3, 0.42 * len, 0.06, 0.04, 0);
            const s = bestSide(wid * 0.4 + 0.5);
            if (s)
              for (let t = -len / 2 + 0.6; t < len / 2 - 0.3; t += 1.2) {
                const c = cellOf(
                    cx + ux * s * (wid * 0.4 + 0.45) + vx * t,
                    cz + uz * s * (wid * 0.4 + 0.45) + vz * t,
                  ),
                  sxx = s * (wid * 0.4 + 0.45);
                if (c < 0 || !freeAt(c)) continue;
                C(STEEL, sxx, 0.02, t, 0.2, 0.04, 0);
                C(STEEL, sxx, 0.34, t, 0.04, 0.64, 0);
                C(RED, sxx, 0.7, t, 0.2, 0.1);
                C(STEEL, sxx, 0.64, t, 0.21, 0.03, 0);
              }
            if (s) claim(s, wid * 0.4 + 0.5);
          }
          stats.items++;
        } else if (id === SG.CINE) {
          // The concession counter: popcorn machines, cups and sweets, and a rope line for the queue.
          if (len < 6) continue;
          begin(cx, cz, ry);
          for (const f of [-0.38, 0.36]) popper(0, top, f * len);
          for (const f of [-0.26, -0.2, 0.2, 0.26]) {
            TP(
              pick(hash2(p.x + Math.round(f * 30), p.z), [RED, 0x74c0fc, 0xffd43b]),
              0.1,
              top + 0.11,
              f * len,
              0.07,
              0.22,
            );
            C(PAPER, 0.1, top + 0.23, f * len, 0.075, 0.02, 0);
          }
          for (let k = 0; k < 5; k++)
            B(
              pick(hash2(p.x + k, p.z + 5), PASTEL),
              -0.3,
              top + 0.05,
              (0.27 + k * 0.012) * len,
              0.24,
              0.09,
              0.16,
              k === 0 ? 1 : 0,
              0,
              0.2,
            );
          const s = bestSide(T * 2);
          if (s) rope(s, T * 2);
          stats.items++;
        } else if (id === SG.LOBBY || id === SG.WAIT) {
          if (len >= 6) {
            const s = bestSide(T * 2);
            if (s) rope(s, T * 2);
          }
        } else if (id === SG.FISH) {
          // A slab of ice each side of the till, fish laid out on it, a price flag; a teal awning over some of the big stalls.
          begin(cx, cz, ry);
          const z1 = len / 2 - 0.25,
            sw = wid * 0.8 - 0.3;
          if (z1 - till >= 0.7)
            for (const s of [-1, 1]) {
              const zc = (s * (till + z1)) / 2,
                sl = z1 - till,
                nf = Math.max(1, Math.round((sl * sw) / 1.6));
              B(ICE, 0, top + 0.03, zc, sw, 0.08, sl);
              for (let k = 0; k < nf; k++)
                fish(
                  (hash2(p.x * 5 + k, p.z + s) - 0.5) * (sw - 0.6),
                  top + 0.1,
                  zc + ((k + 0.5) / nf - 0.5) * (sl - 0.3),
                  0.42 + hash2(p.x + k, p.z * 3 + s) * 0.22,
                  (hash2(p.x + s, p.z + k * 7) - 0.5) * 1.4,
                  hash2(p.x + k * 3, p.z - s),
                );
              B(STEEL, sw * 0.4, top + 0.17, zc, 0.015, 0.2, 0.015, 0);
              B(PAPER, sw * 0.4, top + 0.3, zc, 0.16, 0.12, 0.012, 0);
            }
          if (len >= 8 && wid >= 3 && pr < 0.45) {
            const al = len * 0.72,
              ns = 6;
            for (const s of [-1, 1])
              for (const q of [-1, 1])
                C(STEEL, s * (wid * 0.43 - 0.08), top + 0.76, q * al * 0.46, 0.035, 1.52, 0);
            B(DARK, 0, 2.7, 0, wid + 0.5, 0.04, al + 0.04, 1, 0, 0, 0.06);
            for (let k = 0; k < ns; k++)
              B(
                k % 2 ? CREAM : TEAL,
                0,
                2.735,
                -al / 2 + (k + 0.5) * (al / ns),
                wid + 0.46,
                0.04,
                al / ns,
                0,
                0,
                0,
                0.06,
              );
          }
          stats.items++;
        }
      }

      /**
       * The inside of a bus over safe-floor tiles `cells`, its driver's end toward tile direction (fx, fz). Everything is
       * laid over what arch.ts and ground.ts drew for a safe room (the floor stays F.SAFE: the director reads it):
       * grey-blue lino with ribs along the aisle and a yellow edge at the door; pale panelling over a teal dado; a
       * window a tile down both sides and across the back, dark glass with the street's glow low in it; a windscreen,
       * a dashboard and the driver's seat at the front; yellow grab rails under the roof with hanging straps, and a
       * pole at the aisle end of every other seat tile. The tiles then take no kit of their own.
       */
      const busInside = (cells: number[], [fx, fz]: [number, number]): void => {
        const LINO = 0x56607a,
          RIB = 0x485068,
          PANEL = 0xdfe3ea,
          BAND = 0x3f8f8c,
          SEAT = 0x4fa3a0,
          GLASS = 0x2c3a5e,
          STREET = 0x56709f,
          RAIL = 0xffd43b,
          UP: V3 = [0, 1, 0];
        const inBus = new Uint8Array(n);
        for (const i of cells) {
          inBus[i] = 1;
          mask[i] |= NO_FLOOR;
        }
        const tri0 = triCount;
        /** A flat quad on the floor of tile (x, z) from (u0, v0) to (u1, v1) in tile units, `y` over the floor. */
        const fq = (
          c: number,
          x: number,
          z: number,
          u0: number,
          v0: number,
          u1: number,
          v1: number,
          y: number,
        ) => {
          const xa = (x + u0) * T,
            xb = (x + u1) * T,
            za = (z + v0) * T,
            zb = (z + v1) * T;
          quad(S, rgb(c), UP, [xa, yb + y, za, xa, yb + y, zb, xb, yb + y, zb, xb, yb + y, za]);
          triCount += 2;
        };
        let driver = -1,
          far = -1;
        for (const i of cells) {
          const x = i % W,
            z = (i - x) / W;
          begin((x + 0.5) * T, (z + 0.5) * T, 0);
          // Floor: lino, three ribs along the bus, a yellow edge where the door is.
          fq(LINO, x, z, 0, 0, 1, 1, 0.014);
          if (!propCell[i])
            for (const k of [0.25, 0.5, 0.75])
              if (fx) fq(RIB, x, z, 0, k - 0.012, 1, k + 0.012, 0.018);
              else fq(RIB, x, z, k - 0.012, 0, k + 0.012, 1, 0.018);
          for (const [dx, dz] of DIRS) {
            const xx = x + dx,
              zz = z + dz;
            if (xx < 0 || zz < 0 || xx >= W || zz >= H || doorCell[zz * W + xx] < 0) continue;
            if (dx) fq(RAIL, x, z, dx > 0 ? 0.92 : 0, 0, dx > 0 ? 1 : 0.08, 1, 0.022);
            else fq(RAIL, x, z, 0, dz > 0 ? 0.92 : 0, 1, dz > 0 ? 1 : 0.08, 0.022);
          }
          const ch = ceilAt(i) || CEIL_H;
          // Walls.
          for (let di = 0; di < 4; di++) {
            const [dx, dz] = DIRS[di],
              wx = x - dx,
              wz = z - dz;
            if (wx < 0 || wz < 0 || wx >= W || wz >= H || !isWallC(wz * W + wx)) continue;
            const h = roomTop(F.SAFE, wz * W + wx, i);
            const mx = (wx + 0.5 + dx * 0.5) * T,
              mz = (wz + 0.5 + dz * 0.5) * T,
              tx = -dz,
              tz = dx,
              qx = mx + dx * 0.011,
              qz = mz + dz * 0.011;
            begin(mx, mz, Math.atan2(dx, dz));
            // (Over arch.ts's wall, 11 mm proud of it, as a themed room's dado is: its skirting and ink seams still show.)
            for (const [c, ya, yc] of [
              [BAND, 0.2, 1.1],
              [PANEL, 1.1, h - 0.02],
            ]) {
              quad(
                S,
                rgb(c),
                [dx, 0, dz],
                [
                  qx + tx,
                  yb + ya,
                  qz + tz,
                  qx - tx,
                  yb + ya,
                  qz - tz,
                  qx - tx,
                  yb + yc,
                  qz - tz,
                  qx + tx,
                  yb + yc,
                  qz + tz,
                ],
              );
              triCount += 2;
            }
            B(STEEL, 0, 1.1, 0.02, T, 0.05, 0.02, 0);
            if (h < 2.4) continue;
            const front = dx === -fx && dz === -fz;
            if (front) {
              // The windscreen (a wiper parked across it) over the dashboard, its dials lit.
              const top = Math.min(2.5, h - 0.35),
                yc = (1.12 + top) / 2,
                hh = top - 1.12;
              B(DARK, 0, yc, 0.03, 1.92, hh + 0.12, 0.06);
              GL(GLASS, 0, yc, 0.062, 1.8, hh, 0.012);
              GL(STREET, 0, 1.13 + hh * 0.14, 0.066, 1.76, hh * 0.28, 0.012);
              B(DARK, 0.25, 1.12 + hh * 0.3, 0.085, 0.035, hh * 0.62, 0.02, 0, 0, 0, 0.9);
              B(0x3a3554, 0, 0.5, 0.3, T, 1.0, 0.6);
              B(BAND, 0, 1.03, 0.31, T, 0.06, 0.64, 0);
              B(DARK, 0, 0.78, 0.604, 1.5, 0.3, 0.012, 0);
              for (const [gx, gc] of [
                [-0.5, 0x6cf0c2],
                [-0.2, 0xffd43b],
                [0.1, 0x6cf0c2],
                [0.45, 0xff6b6b],
              ])
                GL(gc, gx, 0.78, 0.612, 0.2, 0.16, 0.012);
              // The driver sits at the front-row tile furthest from any door.
              if (!solid[i] && !propCell[i]) {
                let dd = 1e9;
                for (const d of def.doors)
                  if (d.lv === lv)
                    dd = Math.min(dd, Math.hypot((d.x0 + d.x1) / 2 - x, (d.z0 + d.z1) / 2 - z));
                if (dd > far) [far, driver] = [dd, i];
              }
            } else {
              // A window: dark glass in an inked frame, the street's glow low in it, a vent bar across the top.
              // (The glow sits inside the glass's own edges: two unlit faces in one plane flicker.)
              B(DARK, 0, 1.68, 0.03, 1.72, 1.02, 0.06);
              GL(GLASS, 0, 1.68, 0.062, 1.6, 0.9, 0.012);
              GL(STREET, 0, 1.37, 0.066, 1.56, 0.26, 0.012);
              B(DARK, 0, 1.94, 0.07, 1.6, 0.035, 0.02, 0);
              if ((x + z) % 2 === 0)
                glowSpots.push({
                  x: mx + dx * 0.3,
                  y: yb + 1.6,
                  z: mz + dz * 0.3,
                  size: 1.3,
                  color: 0x8fb0e8,
                  k: 0.16,
                });
            }
            stats.wall++;
          }
          // Grab rails: along the tile line on this tile's far side (across the bus), where the bus goes on over it.
          const j = i + (fx ? W : 1);
          if (fx ? z + 1 < H && inBus[j] : x + 1 < W && inBus[j]) {
            const hr = ch - 0.42;
            begin((x + (fx ? 0.5 : 1)) * T, (z + (fx ? 1 : 0.5)) * T, fx ? 0 : HP);
            C(RAIL, 0, hr, 0, 0.028, T, 2, 0, HP);
            C(STEEL, 0, hr + 0.21, 0, 0.018, 0.42, 0);
            for (const u of [-0.5, 0.5]) {
              B(DARK, u, hr - 0.14, 0, 0.03, 0.24, 0.012, 0);
              B(CREAM, u, hr - 0.28, 0, 0.16, 0.035, 0.035);
            }
            // (A pole to the floor where seats end at this line: every other tile.)
            if (!!propCell[i] !== !!propCell[j] && (fx ? x : z) % 2 === 0)
              C(RAIL, 0.7, hr / 2, 0, 0.03, hr);
          }
        }
        if (driver >= 0) {
          // The driver's seat on its pedestal, the wheel on its column, a screen behind with a pole at each end.
          const x = driver % W,
            z = (driver - x) / W,
            hr = (ceilAt(driver) || CEIL_H) - 0.42;
          begin((x + 0.5) * T, (z + 0.5) * T, Math.atan2(fx, fz));
          B(0x54506e, 0, 0.2, -0.3, 0.4, 0.4, 0.4);
          B(SEAT, 0, 0.47, -0.28, 0.64, 0.14, 0.6);
          B(0x54506e, 0, 0.98, -0.6, 0.64, 0.92, 0.1, 1, -0.1);
          B(SEAT, 0, 0.98, -0.545, 0.52, 0.74, 0.05, 0, -0.1);
          B(SEAT, 0, 1.52, -0.66, 0.36, 0.2, 0.1, 1, -0.1);
          C(DARK, 0, 0.93, 0.29, 0.035, 0.44, 0, -0.45);
          prim(CYL, DARK, 0, 1.13, 0.2, 0.27, 0.04, 0.27, 2, -0.45);
          prim(CYL, CREAM, 0, 1.145, 0.193, 0.09, 0.04, 0.09, 0, -0.45);
          B(STEEL, 0, 0.62, -0.96, 1.7, 1.1, 0.05);
          B(BAND, 0, 1.19, -0.96, 1.74, 0.05, 0.07, 0);
          for (const s of [-1, 1]) C(RAIL, s * 0.86, hr / 2, -0.96, 0.03, hr);
          stats.items++;
        }
        stats.trisWall += triCount - tri0;
      };

      // Safe rooms: each connected patch of safe floor takes the theme of the labels on or beside it.
      const comp = new Int32Array(n);
      let nc = 0;
      for (let s0 = 0; s0 < n; s0++) {
        if (comp[s0] || floor[s0] !== F.SAFE) continue;
        const cells = [s0];
        comp[s0] = ++nc;
        for (let k = 0; k < cells.length; k++) {
          const c = cells[k],
            cx = c % W,
            cz = (c - cx) / W;
          for (const [ax, az] of DIRS) {
            const xx = cx + ax,
              zz = cz + az,
              j = zz * W + xx;
            if (xx < 0 || zz < 0 || xx >= W || zz >= H || comp[j] || floor[j] !== F.SAFE) continue;
            comp[j] = nc;
            cells.push(j);
          }
        }
        let th = 0;
        for (const l of def.labels) {
          if (!onGround(l)) continue;
          const lx = Math.floor(l.x),
            lz = Math.floor(l.z);
          let inside = false;
          for (const [ax, az] of [
            [0, 0],
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const xx = lx + ax,
              zz = lz + az;
            if (xx >= 0 && zz >= 0 && xx < W && zz < H && comp[zz * W + xx] === nc) inside = true;
          }
          if (!inside) continue;
          for (let t = 1; t < SAFE_TH.length; t++)
            if (SAFE_TH[t]!.chap === chap && SAFE_TH[t]!.re.test(l.text) && (!th || t < th)) th = t;
        }
        if (!th) continue;
        const t = SAFE_TH[th]!,
          open = cells.filter((i) => !burstCell[i]);
        for (const i of open) safeTheme[i] = th;
        if (t.bus) {
          busInside(cells, t.bus);
          continue;
        }
        // (A safe room is full of supplies, each with a wide clearing: the hero pieces only keep off the supplies themselves.)
        // A piece hung on the wall needs no floor: it may hang over a clearing (the chapter's last room is one), only not by a door.
        if (t.wall) wallSet(open, t.wall, t.wall.length, 2, maskHung, true, 0.9);
        wallSet(open, t.hero, t.hero.length, 3, maskBare, false, 1.5);
        if (t.dado !== undefined)
          for (const i of open) {
            if (mask[i] & NO_WALL) continue;
            const x = i % W,
              z = (i - x) / W;
            for (let di = 0; di < 4; di++) {
              const [dx, dz] = DIRS[di],
                wx = x - dx,
                wz = z - dz;
              if (wx < 0 || wz < 0 || wx >= W || wz >= H || !isWallC(wz * W + wx)) continue;
              const mx = (wx + 0.5 + dx * 0.5) * T,
                mz = (wz + 0.5 + dz * 0.5) * T,
                tx = -dz,
                tz = dx;
              begin(mx, mz, 0);
              // Over arch.ts's own dado (skirting top to rail), 11 mm proud of it: its ink seams and rail still show.
              const qx = mx + dx * 0.011,
                qz = mz + dz * 0.011,
                ya = yb + 0.2,
                yc = yb + 1.1;
              quad(
                S,
                rgb(t.dado),
                [dx, 0, dz],
                [
                  qx + tx,
                  ya,
                  qz + tz,
                  qx - tx,
                  ya,
                  qz - tz,
                  qx - tx,
                  yc,
                  qz - tz,
                  qx + tx,
                  yc,
                  qz + tz,
                ],
              );
              triCount += 2;
            }
          }
      }
    }

    // --------------------------------------------------------- pass 1: floors
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) {
        const i = z * W + x,
          f = floor[i];
        if (f === F.NONE || f === F.WATER || solid[i] || doorCell[i] >= 0 || mask[i] & NO_FLOOR)
          continue;
        const walls: number[] = [],
          props: number[] = [];
        for (let di = 0; di < 4; di++) {
          // Looking from the open cell towards DIRS[di]'s wall cell means stepping against the face direction.
          const wx = x - DIRS[di][0],
            wz = z - DIRS[di][1];
          if (wx < 0 || wz < 0 || wx >= W || wz >= H) continue;
          if (isWallC(wz * W + wx)) walls.push(di);
          else if (propCell[wz * W + wx]) props.push(di);
        }
        const narrow = Math.min(runX[i], runZ[i]),
          r = hash2(x * 7 + 13, z * 11 + 29),
          r2 = hash2(x * 17 + 5, z * 23 + 3);
        const nature = f === F.GRASS || f === F.DIRT;
        let placed = false;
        const tri0 = triCount;
        if (corr[i]) {
          // Hospital corridor: its own rhythm instead of the random kit.
          if (!corridorItem(x, z, i, narrow) && narrow >= 2) {
            corridorLitter(x, z);
            stats.trisScatter += triCount - tri0;
          }
          continue;
        }
        if (walls.length && narrow >= 2) {
          const corner =
            walls.length >= 2 &&
            !(walls.includes(0) && walls.includes(1) && walls.length === 2) &&
            !(walls.includes(2) && walls.includes(3) && walls.length === 2);
          const base =
            f === F.SAFE ? 0.5 : nature ? 0.17 : isIn(f, i) ? 0.16 : chap === 1 ? 0.29 : 0.2; // ch1 is the smallest map: spend its spare budget on the streets
          if (r < base * (corner ? 1.8 : 1) * (narrow === 2 ? 0.5 : 1) * DENSITY) {
            const di = walls[Math.floor(r2 * walls.length)],
              [dx, dz] = DIRS[di],
              wx = x - dx,
              wz = z - dz;
            const fk = faceKind(wx, wz, di, f),
              wk = wallKind[wz * W + wx];
            if (fk !== DOOR) {
              let list = kitFor(f, i, wk);
              const lowOnly = fk === WINDOW || wk === WALL.FENCE,
                slim = narrow === 2 ? 0.45 : narrow === 3 ? 0.65 : 9;
              if (lowOnly || slim < 9)
                list = list.filter((it) => (!lowOnly || it.h <= 1.1) && it.d <= slim);
              if (list.length) {
                const item = list[Math.floor(hash2(x * 29 + 7, z * 31 + 17) * list.length)];
                const off = 1 - item.d / 2 - (isIn(f, i) ? 0.09 : 0.06),
                  u = (hash2(x * 3 + 9, z * 5 + 1) - 0.5) * 0.3;
                const px = (x + 0.5) * T - dx * off - dz * u,
                  pz = (z + 0.5) * T - dz * off + dx * u;
                if (
                  !(item.h > 1.2 && lampNear(px, pz, 0.8)) &&
                  !(walls.length > 1 && item.d > 0.8 && !corner)
                ) {
                  begin(px, pz, Math.atan2(dx, dz) + (item.h < 1 ? (r2 - 0.5) * 0.3 : 0));
                  item.f(hash2(x * 41 + 1, z * 43 + 3));
                  faceItem.set(i * 4 + di, item.h);
                  stats.items++;
                  placed = true;
                }
              }
            }
          }
        } else if (!walls.length && props.length && narrow >= 3 && r < 0.26 * DENSITY) {
          // Beside a car, crate or counter: low junk only.
          const di = props[Math.floor(r2 * props.length)],
            [dx, dz] = DIRS[di];
          const list = kitFor(f, i, WALL.BUILDING).filter((it) => it.h <= 1.1 && it.d <= 0.7);
          if (list.length) {
            const item = list[Math.floor(hash2(x * 29 + 7, z * 31 + 17) * list.length)];
            const px = (x + 0.5) * T - dx * 0.5 + dz * (r2 - 0.5) * 0.8,
              pz = (z + 0.5) * T - dz * 0.5 + dx * (r2 - 0.5) * 0.8;
            if (!lampNear(px, pz, 0.6)) {
              begin(px, pz, Math.atan2(dx, dz) + (r2 - 0.5) * 1.2);
              item.f(hash2(x * 41 + 1, z * 43 + 3));
              stats.items++;
              placed = true;
            }
          }
        }
        // Islands: a few low things out in the open of big halls, plazas and yards (never tall, so never cover).
        if (
          !walls.length &&
          !props.length &&
          narrow >= 7 &&
          f !== F.SAFE &&
          (x * 3 + z * 7) % 23 === 0 &&
          r < 0.45 * DENSITY
        ) {
          let clear = true;
          for (const [ax, az] of [
            [2, 0],
            [-2, 0],
            [0, 2],
            [0, -2],
            [1, 1],
            [-1, 1],
            [1, -1],
            [-1, -1],
          ]) {
            const g = floorOf(x + ax, z + az);
            if (g === F.NONE || g === F.WATER || solid[(z + az) * W + x + ax]) clear = false;
          }
          const road = f === F.ASPHALT && chap !== 3;
          const list = road
            ? K_ROAD
            : kitFor(f, i, WALL.HEDGE).filter((it) => it.h <= 1.1 && it.d >= 0.36);
          if (clear && list.length && !lampNear((x + 0.5) * T, (z + 0.5) * T, 1.2)) {
            begin((x + 0.5) * T, (z + 0.5) * T, Math.floor(r2 * 4) * HP + (r2 - 0.5) * 0.5);
            list[Math.floor(hash2(x * 29 + 7, z * 31 + 17) * list.length)].f(
              hash2(x * 41 + 1, z * 43 + 3),
            );
            stats.items++;
            placed = true;
          }
        }
        // Rooftops: plant out in the open, in short rows (a bank of AC units, a pair of vents), plus the odd loner.
        if (!placed && !walls.length && !props.length && narrow >= 5 && roofCell(i, f)) {
          const bx = Math.floor(x / 6),
            bz = Math.floor(z / 5),
            lx = x - bx * 6,
            lz = z - bz * 5,
            cl = hash2(bx * 13 + 5, bz * 17 + 3) / DENSITY;
          let item: Item | null = null;
          if (cl < 0.08) {
            if (lz === 2 && (lx === 1 || lx === 3 || (lx === 5 && cl < 0.04))) item = acUnit;
          } else if (cl < 0.13) {
            if (lx === 2 && (lz === 1 || lz === 3)) item = roofVent;
            else if (lx === 4 && lz === 2) item = gooseneck;
          } else if (cl < 0.17) {
            if (lx === 2 && lz === 2) item = acTwin;
            else if (lx === 4 && lz === 2) item = roofBox;
          } else if ((x * 5 + z * 3) % 31 === 0 && r < 0.4 * DENSITY)
            item = pick(r2, [roofVent, gooseneck, roofBox, roofVent]);
          if (item) {
            let clear = !(mask[i] & NO_PLANT) && !lampNear((x + 0.5) * T, (z + 0.5) * T, 1.2);
            for (const [ax, az] of [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
              [1, 1],
              [-1, 1],
              [1, -1],
              [-1, -1],
            ]) {
              const j = (z + az) * W + x + ax;
              if (floorOf(x + ax, z + az) !== f || solid[j] || mask[j] & (NO_FLOOR | NO_PLANT))
                clear = false;
            }
            if (clear) {
              begin(
                (x + 0.5) * T + (r2 - 0.5) * 0.2,
                (z + 0.5) * T,
                (hash2(bx * 7 + 1, bz * 3 + 2) < 0.5 ? 0 : HP) + (r - 0.5) * 0.08,
              );
              item.f(hash2(x * 41 + 1, z * 43 + 3));
              stats.items++;
              placed = true;
            }
          }
        }
        // Decks and catwalks have railings, not walls: now and then something small is left at the foot of one
        // (never where the railing has a gap for a stair or ladder: the masks keep those clear).
        if (
          upper &&
          !placed &&
          !walls.length &&
          narrow >= 2 &&
          !isIn(f, i) &&
          !nature &&
          r < 0.07 * DENSITY
        ) {
          for (let di = 0; di < 4; di++) {
            const [dx, dz] = DIRS[di],
              ax = x - dx,
              az = z - dz;
            const air = ax < 0 || az < 0 || ax >= W || az >= H || def.air[o + az * W + ax] === 1;
            if (!air || LV.adj[(o + i) * 4 + (di ^ 1)] >= 0) continue;
            const list = (roofCell(i, f) ? K_DECK : kitFor(f, i, WALL.FENCE)).filter(
              (it) => it.h <= 1.0 && it.d <= 0.5,
            );
            if (!list.length) break;
            const item = list[Math.floor(hash2(x * 29 + 7, z * 31 + 17) * list.length)];
            const off = 1 - 0.24 - item.d / 2 - 0.06,
              px = (x + 0.5) * T - dx * off - dz * (r2 - 0.5) * 0.8,
              pz = (z + 0.5) * T - dz * off + dx * (r2 - 0.5) * 0.8;
            if (!lampNear(px, pz, 0.7)) {
              begin(px, pz, Math.atan2(dx, dz) + (r2 - 0.5) * 0.4);
              item.f(hash2(x * 41 + 1, z * 43 + 3));
              stats.items++;
              placed = true;
            }
            break;
          }
        }
        stats.trisItems += triCount - tri0;
        const tri1 = triCount;
        // Open-floor litter and undergrowth. Paved cells with an item keep clear; grass grows everywhere.
        if ((!placed || nature) && narrow >= 3)
          scatter(f, x, z, i, hash2(x * 19 + 31, z * 13 + 47), walls.length > 0);
        stats.trisScatter += triCount - tri1;
        // Banners hung across big indoor halls, well above head height.
        if (
          (f === F.INTERIOR || f === F.WOOD) &&
          chap === 2 &&
          runX[i] >= 9 &&
          runZ[i] >= 9 &&
          !walls.length &&
          x % 5 === 2 &&
          z % 4 === 1 &&
          hash2(x * 3 + 1, z * 3 + 2) < 0.5 &&
          !lampNear((x + 0.5) * T, (z + 0.5) * T, 1.3)
        ) {
          let clear = true;
          for (const [ax, az] of [
            [2, 0],
            [-2, 0],
            [0, 2],
            [0, -2],
          ])
            if (floorOf(x + ax, z + az) !== f) clear = false;
          // (Hung from the ceiling that is there: none under an open sky, and not under one too low to walk beneath it.)
          const top = ceilAt(i);
          if (clear && top >= 3.4) {
            begin((x + 0.5) * T, (z + 0.5) * T, r < 0.5 ? 0 : HP);
            const c = pick(r2, PASTEL),
              y = top - 0.95;
            B(c, 0, y, 0, 1.5, 0.9, 0.03);
            B(CREAM, 0, y + 0.22, 0, 1.1, 0.14, 0.04, 0);
            B(CREAM, 0, y - 0.05, 0, 0.7, 0.08, 0.04, 0);
            for (const s of [-1, 1])
              prim(BLADE, c, s * 0.38, y - 0.45, 0, 0.37, 0.3, 0.015, 0, 0, 0, Math.PI);
            for (const s of [-1, 1]) B(DARK, s * 0.65, top - 0.25, 0, 0.015, 0.5, 0.015, 0);
            stats.items++;
          }
        }
      }
    // Kerbside furniture: low things only, since this is away from any wall.
    const K_KERB = [hydrant, bollard, bollard, cone, bin, newsbox, bags];
    if (chap !== 3 && chap !== 6)
      for (let z = 1; z < H - 1; z++)
        for (let x = 1; x < W - 1; x++) {
          const i = z * W + x;
          if (
            floor[i] !== F.SIDEWALK ||
            solid[i] ||
            mask[i] & NO_FLOOR ||
            Math.min(runX[i], runZ[i]) < 3 ||
            hash2(x * 23 + 9, z * 29 + 5) > (chap === 1 ? 0.12 : 0.075) * DENSITY
          )
            continue;
          for (const [dx, dz] of DIRS)
            if (
              floor[(z + dz) * W + x + dx] === F.ASPHALT &&
              floor[(z - dz) * W + x - dx] !== F.NONE
            ) {
              const px = (x + 0.5 + dx * 0.24) * T,
                pz = (z + 0.5 + dz * 0.24) * T;
              if (lampNear(px, pz, 0.9)) break;
              begin(px, pz, Math.atan2(-dx, -dz));
              pick(hash2(x * 7 + 1, z * 3 + 8), K_KERB).f(hash2(x, z));
              stats.items++;
              break;
            }
        }
    // Mailboxes down suburban sidewalks, on the lawn side.
    if (chap === 4)
      for (let z = 1; z < H - 1; z++)
        for (let x = 1; x < W - 1; x++) {
          const i = z * W + x;
          if (floor[i] !== F.SIDEWALK || solid[i] || mask[i] & NO_FLOOR || (x + z * 3) % 7 !== 0)
            continue;
          for (const [dx, dz] of DIRS)
            if (
              floor[(z + dz) * W + x + dx] === F.GRASS &&
              floor[(z - dz) * W + x - dx] !== F.GRASS
            ) {
              const px = (x + 0.5 + dx * 0.36) * T,
                pz = (z + 0.5 + dz * 0.36) * T;
              if (lampNear(px, pz, 0.8)) break;
              begin(px, pz, Math.atan2(-dx, -dz));
              mailbox.f(hash2(x, z));
              stats.items++;
              break;
            }
        }

    stats.trisItems = triCount - stats.trisScatter - stats.trisWall;
    // ---------------------------------------------------------- pass 2: walls
    const NEONS = [0xff7ac8, 0x5ff0e0, 0xffd45e, 0x9d8cff, 0xff8a6a];
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) {
        const i = z * W + x,
          f = floor[i];
        if (f === F.NONE || f === F.WATER || propCell[i] || mask[i] & NO_WALL) continue;
        for (let di = 0; di < 4; di++) {
          const [dx, dz] = DIRS[di],
            wx = x - dx,
            wz = z - dz;
          if (wx < 0 || wz < 0 || wx >= W || wz >= H || !isWallC(wz * W + wx)) continue;
          const fk = faceKind(wx, wz, di, f);
          if (fk === DOOR || fk === WINDOW || fk === NATURAL) continue;
          const indoor = isIn(f, i),
            h = roomTop(f, wz * W + wx, i);
          if (h < 2.4) continue;
          /** A height for something hung high on an indoor wall, brought down under a low ceiling. */
          const hi = (y: number): number => Math.min(y, h - 0.5);
          const r = hash2(x * 13 + di * 7 + 3, z * 17 + di * 3 + 11),
            q = hash2(x * 5 + di + 23, z * 9 + di * 5 + 1);
          const mx = (wx + 0.5 + dx * 0.5) * T,
            mz = (wz + 0.5 + dz * 0.5) * T,
            tx = -dz,
            tz = dx,
            nrm: V3 = [dx, 0, dz];
          const below = faceItem.get(i * 4 + di) ?? 0;
          begin(mx, mz, Math.atan2(dx, dz));
          // Face frame: u runs along the wall (positive = the viewer's left), y up, o out of the wall.
          const P = (u: number, y: number, o: number) => [
            mx + tx * u + dx * o,
            yb + y,
            mz + tz * u + dz * o,
          ];
          const rq = (
            c: number,
            u: number,
            y: number,
            hw: number,
            hh: number,
            o = 0.05,
            ang = 0,
          ) => {
            const cs = Math.cos(ang),
              sn = Math.sin(ang),
              p: number[] = [];
            for (const [a, b] of [
              [hw, -hh],
              [-hw, -hh],
              [-hw, hh],
              [hw, hh],
            ])
              p.push(...P(u + a * cs - b * sn, y + a * sn + b * cs, o));
            quad(S, rgb(c), nrm, p);
            triCount += 2;
          };
          /** A flat card with an ink border behind it. */
          const card = (c: number, u: number, y: number, hw: number, hh: number, ang = 0) => {
            rq(0x1a1226, u, y, hw + 0.022, hh + 0.022, 0.03, ang);
            rq(c, u, y, hw, hh, 0.048, ang);
          };
          /** A chalk/paint stroke between two points given in the viewer's frame (x to the right). */
          const stroke = (
            c: number,
            x0: number,
            y0: number,
            x1: number,
            y1: number,
            w = 0.035,
            o = 0.03,
          ) =>
            rq(
              c,
              -(x0 + x1) / 2,
              (y0 + y1) / 2,
              Math.hypot(x1 - x0, y1 - y0) / 2 + w * 0.4,
              w / 2,
              o,
              Math.atan2(y1 - y0, -(x1 - x0)),
            );
          const glyphs: Record<string, number[][]> = {
            S: [
              [1, 1, 0, 1],
              [0, 1, 0, 0.5],
              [0, 0.5, 1, 0.5],
              [1, 0.5, 1, 0],
              [1, 0, 0, 0],
            ],
            A: [
              [0, 0, 0.5, 1],
              [0.5, 1, 1, 0],
              [0.22, 0.4, 0.78, 0.4],
            ],
            F: [
              [0, 0, 0, 1],
              [0, 1, 1, 1],
              [0, 0.5, 0.7, 0.5],
            ],
            E: [
              [0, 0, 0, 1],
              [0, 1, 1, 1],
              [0, 0.5, 0.7, 0.5],
              [0, 0, 1, 0],
            ],
            Z: [
              [0, 1, 1, 1],
              [1, 1, 0, 0],
              [0, 0, 1, 0],
            ],
            O: [
              [0, 0, 0, 1],
              [0, 1, 1, 1],
              [1, 1, 1, 0],
              [1, 0, 0, 0],
            ],
            K: [
              [0, 0, 0, 1],
              [0, 0.5, 1, 1],
              [0, 0.5, 1, 0],
            ],
            W: [
              [0, 1, 0.25, 0],
              [0.25, 0, 0.5, 0.6],
              [0.5, 0.6, 0.75, 0],
              [0.75, 0, 1, 1],
            ],
            R: [
              [0, 0, 0, 1],
              [0, 1, 1, 1],
              [1, 1, 1, 0.5],
              [1, 0.5, 0, 0.5],
              [0.4, 0.5, 1, 0],
            ],
            D: [
              [0, 0, 0, 1],
              [0, 1, 0.7, 1],
              [0.7, 1, 1, 0.7],
              [1, 0.7, 1, 0.3],
              [1, 0.3, 0.7, 0],
              [0.7, 0, 0, 0],
            ],
            3: [
              [0, 1, 1, 1],
              [1, 1, 1, 0],
              [1, 0, 0, 0],
              [0.3, 0.5, 1, 0.5],
            ],
            T: [
              [0, 1, 1, 1],
              [0.5, 1, 0.5, 0],
            ],
            H: [
              [0, 0, 0, 1],
              [1, 0, 1, 1],
              [0, 0.5, 1, 0.5],
            ],
            I: [
              [0.5, 0, 0.5, 1],
              [0.2, 1, 0.8, 1],
              [0.2, 0, 0.8, 0],
            ],
            L: [
              [0, 1, 0, 0],
              [0, 0, 1, 0],
            ],
            N: [
              [0, 0, 0, 1],
              [0, 1, 1, 0],
              [1, 0, 1, 1],
            ],
            P: [
              [0, 0, 0, 1],
              [0, 1, 1, 1],
              [1, 1, 1, 0.5],
              [1, 0.5, 0, 0.5],
            ],
            M: [
              [0, 0, 0, 1],
              [0, 1, 0.5, 0.4],
              [0.5, 0.4, 1, 1],
              [1, 1, 1, 0],
            ],
            U: [
              [0, 1, 0, 0],
              [0, 0, 1, 0],
              [1, 0, 1, 1],
            ],
            Y: [
              [0, 1, 0.5, 0.5],
              [1, 1, 0.5, 0.5],
              [0.5, 0.5, 0.5, 0],
            ],
            C: [
              [1, 1, 0, 1],
              [0, 1, 0, 0],
              [0, 0, 1, 0],
            ],
            B: [
              [0, 0, 0, 1],
              [0, 1, 0.8, 1],
              [0.8, 1, 1, 0.75],
              [1, 0.75, 0.8, 0.5],
              [0, 0.5, 0.8, 0.5],
              [0.8, 0.5, 1, 0.25],
              [1, 0.25, 0.8, 0],
              [0.8, 0, 0, 0],
            ],
            G: [
              [1, 1, 0, 1],
              [0, 1, 0, 0],
              [0, 0, 1, 0],
              [1, 0, 1, 0.5],
              [1, 0.5, 0.5, 0.5],
            ],
            X: [
              [0, 0, 1, 1],
              [0, 1, 1, 0],
            ],
            V: [
              [0, 1, 0.5, 0],
              [0.5, 0, 1, 1],
            ],
            Q: [
              [0, 0, 0, 1],
              [0, 1, 1, 1],
              [1, 1, 1, 0],
              [1, 0, 0, 0],
              [0.6, 0.35, 1.05, -0.05],
            ],
            4: [
              [0, 1, 0, 0.5],
              [0, 0.5, 1, 0.5],
              [1, 1, 1, 0],
            ],
            '<': [
              [0.5, 0, 0, 0.6],
              [0.5, 0, 1, 0.6],
              [0, 0.6, 0.25, 0.95],
              [0.25, 0.95, 0.5, 0.65],
              [0.5, 0.65, 0.75, 0.95],
              [0.75, 0.95, 1, 0.6],
            ], // heart
          };
          const write = (
            text: string,
            c: number,
            x0: number,
            y0: number,
            size: number,
            w = 0.035,
            o = 0.03,
          ) => {
            let cx = x0;
            for (const ch of text) {
              for (const [a, b, c2, d2] of glyphs[ch] ?? [])
                stroke(
                  c,
                  cx + a * size * 0.6,
                  y0 + b * size,
                  cx + c2 * size * 0.6,
                  y0 + d2 * size,
                  w,
                  o,
                );
              cx += size * (ch === ' ' ? 0.5 : 0.85);
            }
          };
          const poster = (u: number, y: number) => {
            const c = pick(q, PASTEL),
              ang = (hash2(x + di, z * 3) - 0.5) * 0.14,
              hw = 0.3,
              hh = 0.42;
            card(c, u, y, hw, hh, ang);
            rq(CREAM, u, y + 0.2, hw * 0.75, 0.08, 0.055, ang);
            rq(pick(1 - q, PASTEL), u, y - 0.1, hw * 0.6, 0.16, 0.055, ang);
          };
          const picture = (u: number, y: number) => {
            const hw = 0.3 + q * 0.12,
              hh = 0.24;
            B(q < 0.5 ? 0x8a5a3c : 0xc9a04a, -u, y, 0.03, hw * 2 + 0.1, hh * 2 + 0.1, 0.05);
            rq(pick((r * 7) % 1, [0xbfe6ff, 0xffd9a0, 0xc9b8ff]), u, y, hw, hh, 0.062);
            rq(pick(q, [0x5fbb72, 0x8f6fb0, 0xe8793c]), u, y - hh * 0.55, hw, hh * 0.45, 0.066);
            rq(0xfff1c9, u + hw * 0.4, y + hh * 0.4, 0.06, 0.06, 0.066, 0.78);
          };
          const clock = (u: number, y: number) => {
            prim(CYL, PAPER, -u, y, 0.03, 0.22, 0.05, 0.22, 2, HP);
            rq(0x1a1226, u, y + 0.07, 0.014, 0.08, 0.062);
            rq(0x1a1226, u - 0.055, y, 0.06, 0.016, 0.062); // stopped at 3:00
          };
          const vent = (u: number, y: number) => {
            B(0x8f93a8, -u, y, 0.03, 0.66, 0.4, 0.06);
            for (let k = 0; k < 3; k++) rq(DARK, u, y - 0.1 + k * 0.1, 0.27, 0.018, 0.064);
          };
          const fuseBox = (u: number, y: number) => {
            B(0x6f7f9a, -u, y, 0.07, 0.42, 0.56, 0.14);
            rq(0xffd43b, u, y + 0.08, 0.08, 0.08, 0.144);
            rq(DARK, u - 0.14, y - 0.05, 0.015, 0.05, 0.144);
            const top = indoor ? h - 0.45 : 2.6;
            B(0x54506e, -u, (y + 0.28 + top) / 2, 0.04, 0.05, top - y - 0.28, 0.05, 0);
          };
          const extinguisher = (u: number) => {
            rq(CREAM, u, 1.2, 0.13, 0.3, 0.02);
            C(0xe8413c, -u, 1.16, 0.12, 0.085, 0.44);
            B(DARK, -u + 0.03, 1.43, 0.12, 0.12, 0.08, 0.05, 0);
          };
          const sanitiser = (u: number) => {
            B(PAPER, -u, 1.42, 0.06, 0.16, 0.26, 0.11);
            rq(0x39c5bb, u, 1.42, 0.05, 0.05, 0.118);
            B(0x8f93a8, -u, 1.26, 0.09, 0.07, 0.04, 0.1, 0);
          };
          const board = (u: number, y: number) => {
            B(0x8a5a3c, -u, y, 0.025, 1.2, 0.8, 0.04);
            rq(0xd9b98a, u, y, 0.55, 0.35, 0.05);
            for (let k = 0; k < 5; k++) {
              const a = hash2(x * 3 + k, z + di),
                b = hash2(x + k * 5, z * 7 + di);
              rq(
                pick(a, [PAPER, 0xfff3bf, 0xffc9d6, 0xbfeaff, 0xd3f9d8]),
                u - 0.42 + k * 0.21,
                y + (b - 0.5) * 0.3,
                0.085,
                0.11,
                0.056,
                (a - 0.5) * 0.4,
              );
            }
          };
          const signPlate = (u: number, y: number, kind: number) => {
            if (kind === 0) {
              card(0xffd43b, u, y, 0.26, 0.26);
              stroke(0x1a1226, u * -1 - 0.14, y - 0.12, u * -1, y + 0.14, 0.04, 0.055);
              stroke(0x1a1226, u * -1, y + 0.14, u * -1 + 0.14, y - 0.12, 0.04, 0.055);
              stroke(0x1a1226, u * -1 - 0.14, y - 0.12, u * -1 + 0.14, y - 0.12, 0.04, 0.055);
            } // hazard triangle
            else if (kind === 1) {
              card(0x4fa36a, u, y, 0.34, 0.15);
              rq(PAPER, u + 0.1, y, 0.14, 0.035, 0.055);
              rq(PAPER, u - 0.16, y, 0.07, 0.07, 0.055, 0.78);
            } // exit arrow
            else if (kind === 2) {
              card(PAPER, u, y, 0.24, 0.24);
              rq(0x39c5bb, u, y, 0.16, 0.055, 0.055);
              rq(0x39c5bb, u, y, 0.055, 0.16, 0.055);
            } // cross
            else {
              card(0xe8413c, u, y, 0.3, 0.12);
              rq(PAPER, u, y, 0.22, 0.03, 0.055);
            } // red notice
          };
          const graffiti = (u: number, y: number) => {
            const c = pick(q, NEONS),
              k = hash2(x * 7 + di, z * 3 + 5);
            if (k < 0.45) {
              write('Z', c, -u - 0.4, y - 0.1, 0.36, 0.06);
              write('Z', c, -u - 0.05, y + 0.05, 0.5, 0.07);
              write('Z', pick(1 - q, NEONS), -u + 0.42, y + 0.3, 0.3, 0.05);
            } else if (k < 0.7) {
              write('<', c, -u - 0.3, y - 0.2, 0.6, 0.07);
            } else {
              for (let s = 0; s < 4; s++)
                stroke(
                  c,
                  -u - 0.5 + s * 0.26,
                  y - 0.25 + (s % 2) * 0.5,
                  -u - 0.24 + s * 0.26,
                  y + 0.25 - (s % 2) * 0.5,
                  0.07,
                );
              stroke(pick(1 - q, NEONS), -u - 0.55, y - 0.36, -u + 0.55, y - 0.36, 0.05);
            }
            if (k > 0.8 || k < 0.1) rq(c, u + 0.2, y - 0.5, 0.02, 0.14, 0.03); // a drip
          };
          const pipeRun = (y: number, c: number) => {
            prim(CYL_S, c, 0, y, 0.1, 0.06, 2, 0.06, 2, 0, 0, HP);
            if ((x * Math.abs(tx) + z * Math.abs(tz)) % 3 === 0)
              B(DARK, 0, y, 0.07, 0.07, 0.17, 0.14, 0);
          };

          if (corr[i] & (dz ? CX : CZ)) {
            // Hospital corridor wall: a fixed rhythm of fittings instead of the random scatter.
            const a = dz ? x : z,
              side = di & 1,
              b = a + side * 3 + (dz ? wz : wx),
              m = b % 6,
              g = Math.floor(b / 6);
            // A side opening next door gets a room-number plaque on the near edge of this panel.
            let open = 0;
            for (const s of [-1, 1])
              if (
                !wallAt(wx + (dz ? s : 0), wz + (dz ? 0 : s)) &&
                !(corr[i + (dz ? s : s * W)] & (dz ? CZ : CX))
              )
                open = s * (dz ? tx : tz);
            if (open) {
              const pu = open * 0.66;
              card(PAPER, pu, 1.62, 0.2, 0.12);
              rq(pick(q, [0x39c5bb, 0xff8fa3, 0x74c0fc, 0xffa94d]), pu, 1.7, 0.2, 0.04, 0.055);
              write(
                '3' + pick(r, ['OS', 'Z3', 'SO', '3Z', 'OZ']),
                0x1a1226,
                -pu - 0.14,
                1.53,
                0.1,
                0.02,
                0.056,
              );
              stats.wall++;
              continue;
            }
            const cu = (q - 0.5) * 0.3;
            if (m === 0) {
              if (below <= 1.05) sanitiser(cu);
              else vent(cu, hi(3.1));
            } else if (m === 1) {
              if (g % 2 === 0) {
                // Directional sign pointing along the wall to the nearest ward (floor 3) or the ER (ground floor).
                let to: { x: number; z: number } | null = null,
                  best = 1e9,
                  ward = false;
                for (const l of def.labels) {
                  if (upper && storeyOfY(l.y, levels) !== lv) continue;
                  const w = /^WARD 3/.test(l.text) && l.z - z > -10 && l.z - z < 38,
                    er = l.text === 'ER' && Math.abs(l.z - z) < 40 && Math.abs(l.x - x) < 70;
                  const d = Math.hypot(l.x - x, l.z - z) - (w ? 1000 : 0);
                  if ((w || er) && d < best) {
                    best = d;
                    to = l;
                    ward = w;
                  }
                }
                if (to) {
                  const sd = (to.x - x - 0.5) * tx + (to.z - z - 0.5) * tz,
                    left = Math.abs(sd) > 2 ? sd > 0 : q < 0.5;
                  const text = ward ? 'WARD 3' : 'ER',
                    tw = ward ? 0.7 : 0.24,
                    x0 = -(tw + 0.3) / 2 + (left ? 0.3 : 0),
                    xa = left ? x0 - 0.3 : x0 + tw + 0.06,
                    hd = left ? 1 : -1,
                    tipx = left ? xa : xa + 0.2;
                  card(ward ? 0x3f7cc4 : 0xe8413c, 0, 2.42, (tw + 0.3) / 2 + 0.1, 0.14);
                  write(text, PAPER, x0, 2.35, 0.14, 0.026, 0.056);
                  stroke(PAPER, xa, 2.42, xa + 0.2, 2.42, 0.03, 0.056);
                  stroke(PAPER, tipx, 2.42, tipx + hd * 0.08, 2.49, 0.03, 0.056);
                  stroke(PAPER, tipx, 2.42, tipx + hd * 0.08, 2.35, 0.03, 0.056);
                } else signPlate(cu, hi(2.9), 1);
              } else if (g % 4 === 1) clock(cu, hi(2.75));
              else signPlate(cu, hi(2.9), 1);
            } else if (m === 2) {
              if (below <= 1.5) {
                if (g % 2) picture(cu, 1.98);
                else poster(cu, 1.95);
              }
            } else if (m === 4) {
              if (below > 1.0) {
                if (below <= 1.5 && g % 2) board(0, 2.05);
              } else if (g % 3 === 0) board(0, 1.95);
              else if (g % 3 === 1) {
                B(0xe8413c, -cu, 1.25, 0.06, 0.42, 0.68, 0.12);
                rq(0xd8f6ff, cu, 1.25, 0.15, 0.27, 0.125);
                rq(0xc0322e, cu, 1.2, 0.055, 0.17, 0.13);
                rq(DARK, cu, 1.4, 0.03, 0.035, 0.13);
              } // extinguisher cabinet
              else {
                B(0xffd43b, -cu, 1.34, 0.07, 0.24, 0.3, 0.14);
                B(0xe8413c, -cu, 1.51, 0.07, 0.26, 0.05, 0.16, 0);
                rq(DARK, cu, 1.32, 0.05, 0.05, 0.145, 0.78);
              } // sharps box
            } else if (m === 5 && q < 0.6) signPlate(cu, below > 1.5 ? hi(2.7) : 2.05, 2);
            else continue;
            stats.wall++;
            continue;
          }
          const industrial = chap === 3 || (!indoor && f === F.CONCRETE);
          // Long pipe runs: decided per stretch of wall so neighbouring tiles line up.
          const stretch = hash2(
            Math.floor((x * Math.abs(tx) + z * Math.abs(tz)) / 6) + di * 31,
            (x * Math.abs(dx) + z * Math.abs(dz)) * 7 + 5,
          );
          let pipes = false;
          if ((industrial && stretch < 0.3) || (f === F.INTERIOR && chap !== 2 && stretch < 0.12)) {
            pipes = true;
            pipeRun(indoor ? hi(3.55) - 0.25 : 2.4, stretch < 0.1 ? 0xb46a4a : 0x8f93a8);
            if (stretch < 0.15) pipeRun(indoor ? hi(3.55) - 0.5 : 2.18, 0xffd43b);
            stats.wall++;
          }
          const u = (q - 0.5) * 0.8;
          if (f === F.SAFE) {
            // Each themed safe room (`SAFE_TH`) chalks its own words in its own colours, and hangs its own thing where the others have a pin-board.
            const tn = safeTheme[i],
              th = SAFE_TH[tn];
            // (A bus has its windows there: `busInside`.)
            if (th?.bus || r > 0.55 * DENSITY) continue;
            stats.wall++;
            const chalk = pick(q, th ? th.chalk : [0xfff6e0, 0xfff1c9, 0xbfeaff, 0xffc9d6]),
              heart = th ? th.heart : 0xff8fa3;
            if (below > 1.2) {
              if (r < 0.2) clock(u, hi(2.9));
              continue;
            }
            const k = r / 0.55;
            /** A word centred on the panel, sized to fit it. */
            const word = (text: string, y: number) => {
              const sz = Math.min(0.42, 1.5 / (text.length * 0.85));
              write(text, chalk, (-(text.length * 0.85 - 0.25) * sz) / 2, y, sz, 0.02 + sz * 0.07);
            };
            if (k < 0.28) {
              word(th ? th.words[0] : 'SAFE', 1.7);
              write('<', heart, 0.3, 2.3, 0.3, 0.05);
            } else if (k < 0.42) {
              for (let s = 0; s < 4; s++)
                stroke(chalk, -0.3 + s * 0.14, 1.6, -0.3 + s * 0.14 + 0.02, 2.0, 0.04);
              stroke(chalk, -0.4, 1.66, 0.24, 1.94, 0.04);
            } // days survived
            else if (k < 0.56) {
              word(th ? th.words[1] : 'OK', 1.7);
              write('<', heart, th ? 0.3 : 0.36, th ? 2.3 : 1.72, 0.3, 0.05);
            } else if (k < 0.7) picture(u, 1.95);
            else if (k < 0.84) poster(u, 1.95);
            else if (tn % 3 === 0) board(0, 1.95);
            else if (tn % 3 === 1) {
              poster(u - 0.36, 1.9);
              signPlate(u + 0.4, 2.05, tn % 2 ? 2 : 1);
            } else {
              for (let s = 0; s < 3; s++)
                rq(
                  pick(hash2(x + s * 3, z + di), [PAPER, 0xfff3bf, 0xffc9d6, 0xbfeaff]),
                  -0.4 + s * 0.4,
                  1.9 + (hash2(x + s, z * 3 + di) - 0.5) * 0.2,
                  0.14,
                  0.18,
                  0.04,
                  (hash2(x * 5 + s, z + di) - 0.5) * 0.3,
                );
              write('<', heart, -0.15, 2.35, 0.26, 0.04);
            } // taped-up notes
            continue;
          }
          if (indoor) {
            const p = (f === F.TILES ? 0.3 : 0.26) * DENSITY;
            if (r > p) continue;
            stats.wall++;
            const k = r / p,
              tall = below > 1.0;
            if (tall) {
              if (k < 0.35) clock(u, hi(2.95));
              else if (k < 0.7) vent(u, hi(3.1));
              else signPlate(u, hi(2.9), 1);
              continue;
            }
            if (f === F.TILES) {
              if (chap === 6) {
                // Aquarium / coastal underpass tiles: no hospital sanitisers or green medical crosses.
                if (k < 0.18) board(0, 1.95);
                else if (k < 0.34) extinguisher(u);
                else if (k < 0.5) poster(u, 1.95);
                else if (k < 0.64) fuseBox(u, 1.6);
                else if (k < 0.78) signPlate(u, hi(2.9), 1);
                else if (k < 0.9) signPlate(u, 2.0, 0);
                else vent(u, hi(3.1));
              } else if (k < 0.16) sanitiser(u);
              else if (k < 0.34) board(0, 1.95);
              else if (k < 0.46) signPlate(u, 2.0, 2);
              else if (k < 0.58) extinguisher(u);
              else if (k < 0.7) clock(u, hi(2.6));
              else if (k < 0.82) poster(u, 1.95);
              else if (k < 0.92) signPlate(u, hi(2.9), 1);
              else vent(u, hi(3.1));
            } else if (chap === 3 || hint[i] === HINT.PARKING) {
              if (k < 0.2) fuseBox(u, 1.6);
              else if (k < 0.4) signPlate(u, 1.9, 0);
              else if (k < 0.55) extinguisher(u);
              else if (k < 0.7) vent(u, hi(3.0));
              else if (k < 0.82) signPlate(u, 2.0, 3);
              else if (k < 0.92) poster(u, 1.95);
              else if (!pipes) clock(u, hi(2.7));
            } else {
              if (k < 0.34) poster(u, 1.95);
              else if (k < 0.56) picture(u, 1.95);
              else if (k < 0.66) clock(u, hi(2.6));
              else if (k < 0.76) vent(u, hi(3.1));
              else if (k < 0.84) signPlate(u, hi(2.9), 1);
              else if (k < 0.92) extinguisher(u);
              else if (hint[i] === HINT.BOOKS || hint[i] === HINT.SCHOOL || hint[i] === HINT.OFFICE)
                board(0, 1.95);
              else poster(u, 2.0);
            }
            continue;
          }
          // Exterior building wall (plain stretch: no shop window or door here). Windows start at 2.7 m.
          const p = (industrial ? 0.26 : chap === 4 ? 0.1 : 0.3) * DENSITY;
          if (r > p || h < 2.9) continue;
          stats.wall++;
          const k = r / p;
          if (below > 1.2) continue;
          if (industrial) {
            if (k < 0.3) signPlate(u, 1.8, 0);
            else if (k < 0.48) fuseBox(u, 1.5);
            else if (k < 0.68) graffiti(u, 1.5);
            else if (k < 0.8) signPlate(u, 1.9, 3);
            else if (k < 0.9) vent(u, 1.6);
            else {
              B(DARK, -u, 1.9, 0.04, 0.05, 0.08, 0.08, 0);
              for (let s = 0; s < 5; s++)
                B(
                  s % 2 ? 0x54506e : 0x8f93a8,
                  -u,
                  1.75 - s * 0.2,
                  0.05 + (s % 2) * 0.02,
                  0.05,
                  0.2,
                  0.04,
                  0,
                );
            } // hanging chain
          } else if (chap === 4) {
            if (k < 0.4) vent(u, 0.7);
            else if (k < 0.7) fuseBox(u, 1.4);
            else poster(u, 1.6);
          } else if (chap === 6 && hint[i] !== HINT.ALLEY) {
            // Pastel boardwalk & pier exteriors: seaside posters, coastal pictures & notices — keep ZZZ graffiti strictly in back alleys.
            if (k < 0.38) {
              poster(u - 0.34, 1.6);
              if (q < 0.6) poster(u + 0.36, 1.66);
            } else if (k < 0.64) picture(u, 1.65);
            else if (k < 0.78) vent(u, 0.75);
            else if (k < 0.9) fuseBox(u, 1.45);
            else signPlate(u, 2.0, 3);
          } else {
            if (k < 0.34) graffiti(u, 1.5);
            else if (k < 0.62) {
              poster(u - 0.34, 1.6);
              if (q < 0.6) poster(u + 0.36, 1.66);
            } else if (k < 0.74) vent(u, 0.75);
            else if (k < 0.86) fuseBox(u, 1.45);
            else if (k < 0.93) signPlate(u, 2.0, 3);
            else {
              const pipeH = Math.min(h - 0.35, 3.6);
              B(0x3a364c, -u, 0.12, 0.06, 0.14, 0.24, 0.12, 0);
              B(0x54506e, -u, pipeH / 2, 0.05, 0.07, pipeH, 0.07, 0);
              for (const cy of [0.85, 1.85, Math.min(pipeH - 0.25, 2.85)])
                B(DARK, -u, cy, 0.06, 0.13, 0.05, 0.1, 0);
              B(0x3f3c56, -u, Math.min(pipeH - 0.1, 1.5), 0.08, 0.22, 0.26, 0.14, 0);
            } // grounded full-height conduit + junction box
          }
        }
      }

    // ------------------------------------- pass 3: corridor rails and stripes
    // One beam (or one painted quad) per straight run, cut at chunk edges so culling stays tight.
    if (chap === 2)
      for (const di of [0, 1, 2, 3]) {
        const [dx, dz] = DIRS[di],
          bit = dz ? CX : CZ,
          LA = dz ? W : H,
          LB = dz ? H : W;
        const cell = (a: number, b: number) => (dz ? b * W + a : a * W + b);
        /** Runs of `ok` cells along line `b`; `fn` gets the inclusive ends and whether each end is cut short by an opening. */
        const runs = (
          b: number,
          ok: (a: number, i: number) => boolean,
          fn: (a0: number, a1: number, e0: boolean, e1: boolean) => void,
        ) => {
          for (let a = 0, s = -1, e0 = true; a <= LA; a++) {
            const on = a < LA && ok(a, cell(a, b));
            if (s >= 0 && (!on || a % CHUNK === 0)) {
              fn(s, a - 1, e0, !on);
              s = -1;
            }
            if (on && s < 0) {
              s = a;
              e0 = a % CHUNK !== 0 || a === 0 || !ok(a - 1, cell(a - 1, b));
            }
          }
        };
        /** World position `a` tiles along line `b`, `o` metres out from the wall face on this side. */
        const place = (a: number, b: number, o: number) => {
          const pa = a * T,
            pb = (b + 0.5 - (dx + dz) * 0.5) * T + (dx + dz) * o;
          return dz ? [pa, pb] : [pb, pa];
        };
        const wallSide = (a: number, b: number) => (dz ? wallAt(a, b - dz) : wallAt(b - dx, a));
        for (let b = 0; b < LB; b++) {
          // Handrail at 0.9 m.
          runs(
            b,
            (a, i) => (corr[i] & bit) !== 0 && !(mask[i] & NO_WALL) && wallSide(a, b),
            (a0, a1, e0, e1) => {
              const s0 = a0 * T + (e0 ? 0.14 : 0),
                s1 = (a1 + 1) * T - (e1 ? 0.14 : 0),
                [px, pz] = place((s0 + s1) / 2 / T, b, 0);
              begin(px, pz, Math.atan2(dx, dz));
              B(0xe8b98a, 0, 0.92, 0.05, s1 - s0, 0.1, 0.06);
              stats.wall++;
            },
          );
          // A curtain rail over each room opening, the curtain bunched to one side.
          runs(
            b,
            (a, i) =>
              (corr[i] & bit) !== 0 &&
              !(mask[i] & NO_WALL) &&
              !wallSide(a, b) &&
              hosp[i - (dz ? dz * W : dx)] === 1 &&
              !corr[i - (dz ? dz * W : dx)] &&
              doorCell[i - (dz ? dz * W : dx)] < 0,
            (a0, a1, e0, e1) => {
              if (!e0 || !e1 || a1 - a0 > 2 || !wallSide(a0 - 1, b) || !wallSide(a1 + 1, b)) return;
              const len = (a1 - a0 + 1) * T,
                [px, pz] = place((a0 + a1 + 1) / 2, b, 0),
                hs = hash2(a0 * 5 + di, b * 3 + 1);
              begin(px, pz, Math.atan2(dx, dz));
              B(STEEL, 0, 2.66, -0.16, len, 0.045, 0.045, 0);
              const cx = (hs < 0.5 ? -1 : 1) * (len / 2 - 0.22),
                c = pick((hs * 2) % 1, [0x9fe3cf, 0xffc9d6, 0xbfeaff, 0xfff3bf]);
              B(c, cx, 1.6, -0.16, 0.36, 2.08, 0.14);
              for (const s of [-1, 1]) B(DARK, cx + s * 0.07, 1.6, -0.085, 0.012, 2.0, 0.01, 0);
              stats.wall++;
            },
          );
          // Wayfinding stripes painted down the first lane (one wall only).
          if (!(di & 1))
            runs(
              b,
              (a, i) =>
                (corr[i] & bit) !== 0 &&
                !(corr[i - (dz ? W : 1)] & bit) &&
                !(mask[i] & NO_PAINT) &&
                !propCell[i] &&
                doorCell[i] < 0 &&
                hash2(a * 3 + 1, b * 7 + di) > 0.05,
              (a0, a1) => {
                const len = (a1 - a0 + 1) * T,
                  [px, pz] = place((a0 + a1 + 1) / 2, b, 0),
                  hs = (b + di) % 3;
                begin(px, pz, Math.atan2(dx, dz));
                for (let k = 0; k < 2; k++)
                  sheet(
                    [0x39c5bb, 0xff8fa3, 0xffd43b, 0x74c0fc, 0xff8a3c, 0x8ce99a][hs * 2 + k],
                    0,
                    1.2 + k * 0.2,
                    len,
                    0.1,
                    0,
                    true,
                    0.024,
                  );
              },
            );
        }
      }

    stats.trisWall = triCount - stats.trisItems - stats.trisScatter;
  };
  for (let lv = 0; lv < levels; lv++) dressStorey(lv);

  stats.trisWall = triCount - stats.trisItems - stats.trisScatter;
  // ---------------------------------------------------------------- handoff
  for (const c of chunkGeo.values()) {
    batchFor(c.x, c.z).raw(c.s, c.h);
  }
  if (glow.idx.length) glows.push(glow);
  stats.tris = triCount;
  stats.ms = Math.round(performance.now() - t0);
  return stats;
}
