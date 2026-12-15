// What only a map with storeys has: the visible edges and undersides of floor
// slabs, railings along drops, stair flights and ladders. Everything goes into
// the per-chunk prop batches (world.ts), so it costs no draw calls of its own.
import * as pc from 'playcanvas';
import { TILE, STOREY } from '../../shared/constants';
import { F, RAMP_DX, RAMP_DZ, isIndoor, type RailStyle } from '../../shared/level';
import { box, cylinder, trs } from './geo';
import { rgb, type V3 } from './colour';
import type { GeometryBatch as Batch } from './worldkit';
import { flight, ladderFoot, ladderLip, rungSpacing, rungWidth } from './stair-geometry';
import { type Ctx, CHUNK, newGeo, quad, sideQuad, aabb, mul, mix3, SLAB_T } from './worldkit';
import { waterLevelOf } from './water-level';
import { indoorAtriumMap } from './areas';
import { closedStoreys } from './closed-storeys';

const T = TILE;
const EDGE = 0xb4b1c8,
  UNDER = 0x8a87a6,
  INKY = 0x1a1226;
/** Under a slab: a downstand beam every BEAM_EVERY tiles (4 m), and one along each edge that ends in the open. */
const BEAM_EVERY = 2,
  BEAM_W = 0.3,
  BEAM_D = 0.22,
  EDGE_BEAM = 0.3;
const RAIL = 0xd4d1e2,
  POST = 0x54506e;
const STRINGER = 0x4a4662;
const LADDER = 0xffb84a,
  RUNG = 0xfff1c9;
const PIER_EDGE = 0x7a5b3e,
  PIER_UNDER = 0x5e442e,
  PILING = 0x6b4f35,
  TIDE = 0x263845;
const cube = box(),
  cyl = cylinder(10);

/** A box from point a to point b, `w` wide (level, across the run) and `t` thick: for anything that leans. */
function bar(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  w: number,
  t: number,
): pc.Mat4 {
  const dx = bx - ax,
    dy = by - ay,
    dz = bz - az,
    len = Math.hypot(dx, dy, dz),
    fx = dx / len,
    fy = dy / len,
    fz = dz / len;
  let rx = fz,
    rz = -fx;
  const rl = Math.hypot(rx, rz);
  if (rl < 1e-4) {
    rx = 1;
    rz = 0;
  } else {
    rx /= rl;
    rz /= rl;
  }
  const m = new pc.Mat4(),
    d = m.data;
  d[0] = rx * w;
  d[1] = 0;
  d[2] = rz * w;
  d[3] = 0;
  d[4] = fy * rz * t;
  d[5] = (fz * rx - fx * rz) * t;
  d[6] = -fy * rx * t;
  d[7] = 0;
  d[8] = fx * len;
  d[9] = fy * len;
  d[10] = fz * len;
  d[11] = 0;
  d[12] = (ax + bx) / 2;
  d[13] = (ay + by) / 2;
  d[14] = (az + bz) / 2;
  d[15] = 1;
  return m;
}

export function buildStoreys(
  ctx: Ctx,
  batchFor: (x: number, z: number) => Batch,
  floorBase: (f: number) => V3,
): void {
  const { L, def, W, H } = ctx,
    { levels, WH, wall, look, base, top } = ctx.S;
  const inb = (x: number, z: number) => x >= 0 && z >= 0 && x < W && z < H;
  const coastal = def.id === 'ch6a' || def.id === 'ch6b';
  const urbanCh1 = def.id === 'ch1';
  const atrium = indoorAtriumMap(def, closedStoreys(ctx).S);
  const pierEdgeC = rgb(PIER_EDGE),
    pierUnderC = rgb(PIER_UNDER);

  // Pre-collect truss and upper-level rail decos so bridge decks auto-suppress duplicate pipe railings
  // along truss edges and rail viaducts get low concrete ballast parapets instead of chrome handrails.
  const trusses = def.decos.filter(
    (d) => d.kind === 'truss' && d.x1 !== undefined && d.z1 !== undefined,
  );
  const railDecos = def.decos.filter(
    (d) => d.kind === 'rail' && d.x1 !== undefined && d.z1 !== undefined && d.y >= STOREY * 0.5,
  );
  const segDist = (
    px: number,
    pz: number,
    ax: number,
    az: number,
    bx: number,
    bz: number,
  ): number => {
    const dx = bx - ax,
      dz = bz - az,
      l2 = dx * dx + dz * dz;
    const t = l2 < 1e-6 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
    return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
  };
  const hasTrussNear = (wx: number, wz: number, yb: number): boolean => {
    for (const tr of trusses) {
      if (Math.abs(tr.y - yb) > 1.2) continue;
      if (segDist(wx, wz, tr.x, tr.z, tr.x1!, tr.z1!) <= 0.65) return true;
    }
    return false;
  };
  const hasRailNear = (wx: number, wz: number, yb: number): boolean => {
    for (const rl of railDecos) {
      if (Math.abs(rl.y - yb) > 1.0) continue;
      if (segDist(wx, wz, rl.x, rl.z, rl.x1!, rl.z1!) <= 2.4) return true;
    }
    return false;
  };
  const railStyleAt = (
    x: number,
    z: number,
    lv: number,
    wx: number,
    wz: number,
    yb: number,
  ): RailStyle => {
    if (def.railOverrides?.length) {
      for (let i = def.railOverrides.length - 1; i >= 0; i--) {
        const o = def.railOverrides[i];
        if (o.lv === lv && x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1) return o.style;
      }
    }
    if (hasTrussNear(wx, wz, yb)) return 'none';
    if (hasRailNear(wx, wz, yb)) return 'parapet';
    return 'standard';
  };
  const STYLE_CODE: Record<RailStyle, number> = { standard: 0, parapet: 1, iron: 2, none: 3 };
  const CODE_STYLE: readonly RailStyle[] = ['standard', 'parapet', 'iron', 'none'];

  // ------------------------------------------------- slab edges and railings
  // A floor that ends in open air gets a kerb along the edge (the full slab thickness where the slab
  // hangs free or borders an indoor stairwell cutout) and a railing/parapet, except where the walk
  // graph crosses the edge (the top of a stair or ladder).
  const edgeC = rgb(EDGE);
  for (let lv = 1; lv < levels; lv++)
    for (const horiz of [true, false]) {
      const N = horiz ? H : W,
        M = horiz ? W : H,
        yb = lv * STOREY;
      for (let j = 0; j < N; j++)
        for (const side of [-1, 1]) {
          const d = horiz ? (side > 0 ? 2 : 3) : side > 0 ? 0 : 1; // Level.adj order: +x, -x, +z, -z
          let start = -1,
            kind = 0,
            contLo = false;
          for (let i = 0; i <= M; i++) {
            let k = 0;
            if (i < M) {
              const x = horiz ? i : j,
                z = horiz ? j : i,
                nx = horiz ? x : x + side,
                nz = horiz ? z + side : z;
              const n = lv * WH + z * W + x;
              if (def.floor[n] !== F.NONE) {
                const out = !inb(nx, nz),
                  m = lv * WH + nz * W + nx;
                if (out || def.air[m]) {
                  // Indoor stairwell cutout or double-height atrium/chasm rim: emit full SLAB_T fascia even when the tile below is indoor!
                  const stairHole = !out && def.ramp[m - WH] !== 0;
                  const atriumHole = !out && atrium[m] === 1;
                  const hangs =
                    stairHole ||
                    atriumHole ||
                    (!wall[n - WH] &&
                      !isIndoor(look[n - WH]) &&
                      !(!out && wall[m - WH] && top[m - WH] >= yb - 0.01));
                  const rail = !def.ramp[n] && L.adj[n * 4 + d] < 0;
                  const timber =
                    coastal &&
                    lv === 1 &&
                    (def.floor[n - WH] === F.WATER || def.floor[n] === F.SIDEWALK);
                  const broken =
                    def.id === 'ch6b' &&
                    lv === 1 &&
                    rail &&
                    def.floor[n] === F.SIDEWALK &&
                    !out &&
                    def.floor[nz * W + nx] === F.WATER;
                  const ex = horiz ? (x + 0.5) * T : (side > 0 ? j + 1 : j) * T;
                  const ez = horiz ? (side > 0 ? j + 1 : j) * T : (z + 0.5) * T;
                  const rStyle: RailStyle =
                    rail && !timber && !broken ? railStyleAt(x, z, lv, ex, ez, yb) : 'standard';
                  const isRailViaduct = rStyle === 'parapet' && hasRailNear(ex, ez, yb);
                  k =
                    1 +
                    (hangs ? 1 : 0) +
                    (rail ? 2 : 0) +
                    (timber ? 4 : 0) +
                    (broken ? 8 : 0) +
                    (STYLE_CODE[rStyle] << 4) +
                    (isRailViaduct ? 64 : 0);
                }
              }
            }
            if (start >= 0 && (k !== kind || i % CHUNK === 0)) {
              const bits = kind - 1;
              // Rail continuity ignores the `hangs` bit (bit 0) so posts NEVER double up where a deck transitions from wall-supported to cantilevered (`a2_36`)!
              const sameRail =
                k > 0 &&
                kind > 0 &&
                ((k - 1) & 2) !== 0 &&
                (bits & 2) !== 0 &&
                (((k - 1) >> 4) & 3) === ((bits >> 4) & 3);
              const contHi = sameRail;
              edge(
                start * T,
                i * T,
                (side > 0 ? j + 1 : j) * T,
                side,
                horiz,
                yb,
                bits & 1,
                bits & 2,
                (bits & 4) !== 0,
                (bits & 8) !== 0,
                CODE_STYLE[(bits >> 4) & 3],
                (bits & 64) !== 0,
                contLo,
                contHi,
              );
              start = -1;
              contLo = contHi;
            }
            if (k && start < 0) {
              start = i;
              kind = k;
            }
            if (!k) contLo = false;
          }
        }
    }
  function edge(
    lo: number,
    hi: number,
    e: number,
    side: number,
    horiz: boolean,
    yb: number,
    hangs: number,
    rail: number,
    timber = false,
    broken = false,
    rStyle: RailStyle = 'standard',
    viaductBallast = false,
    contLo = false,
    contHi = false,
  ): void {
    const b = horiz
      ? batchFor((lo + hi) / 2, e - side * 0.1)
      : batchFor(e - side * 0.1, (lo + hi) / 2);
    /** Axis-aligned box given along (a0..a1), across (c0..c1) and height. */
    const put = (
      g: ReturnType<typeof newGeo>,
      c: V3,
      a0: number,
      a1: number,
      c0: number,
      c1: number,
      y0: number,
      y1: number,
      normals = true,
    ) =>
      horiz
        ? aabb(g, c, a0, y0, c0, a1, y1, c1, normals)
        : aabb(g, c, c0, y0, a0, c1, y1, a1, normals);
    if (hangs || rail) {
      // Hanging, the edge drops a hair below the slab's underside (level with it, the two flickered seen from below).
      const curbLip = rail && rStyle !== 'none';
      const c0 = e - side * 0.22,
        c1 = e + side * (hangs ? 0.06 : 0),
        y0 = hangs ? yb - SLAB_T - 0.015 : yb,
        y1 = broken ? yb + 0.22 : curbLip ? yb + (horiz ? 0.1 : 0.096) : yb - 0.008,
        t = 0.02;
      const solid = newGeo(),
        hull = newGeo();
      put(solid, timber ? pierEdgeC : edgeC, lo, hi, c0, c1, y0, y1);
      put(
        hull,
        [1, 1, 1],
        lo - t,
        hi + t,
        Math.min(c0, c1) - t,
        Math.max(c0, c1) + t,
        hangs ? y0 - t : yb + 0.025,
        curbLip ? y1 + t : y1,
      ); // (2.5 cm clear of the floor: 4 mm flickered; and of cornice lips)
      b.raw(solid, hull);
    }
    if (!rail || rStyle === 'none') return;
    const cc = e - side * 0.1,
      at = (a: number, y: number, sa: number, sy: number, sc: number) =>
        horiz ? trs(a, y, cc, 0, 0, 0, sa, sy, sc) : trs(cc, y, a, 0, 0, 0, sc, sy, sa);
    if (broken) {
      // ch6b Freight Pier drown-zone edges: low 0.22 m timber bull-rail kerb + snapped mooring bollards every ~3–4 tiles (no tall handrail).
      for (let ti = Math.floor(lo / T); ti < Math.ceil(hi / T); ti++) {
        if ((ti + Math.round(e / T)) % 3 !== 0) continue;
        const a = ti * T + T * 0.5;
        if (a <= lo + 0.15 || a >= hi - 0.15) continue;
        const ph = 0.52 + ((ti * 7) % 3) * 0.09;
        b.add(cube, PIER_UNDER, at(a, yb + 0.18 + ph / 2, 0.18, ph, 0.18), 'box', 0.018);
        b.add(cube, PIER_EDGE, at(a, yb + 0.18 + ph + 0.03, 0.22, 0.06, 0.22), 'none');
      }
      return;
    }
    if (rStyle === 'parapet') {
      // Solid concrete/masonry parapet wall with overhanging dressed stone coping (micro-staggered on vertical runs to eliminate corner cap z-fighting!)
      const pH = (viaductBallast ? 0.56 : 0.86) + (horiz ? 0 : -0.005);
      const bodyC = viaductBallast ? rgb(0x6e6c82) : rgb(0x88849e);
      const capC = viaductBallast ? rgb(0x9896ae) : rgb(0xbcb8d0);
      const w0 = e - side * 0.24,
        w1 = e;
      const solid = newGeo(),
        hull = newGeo();
      put(solid, bodyC, lo, hi, w0, w1, yb + 0.1, yb + pH);
      put(solid, capC, lo, hi, e - side * 0.27, e + side * 0.04, yb + pH, yb + pH + 0.09);
      const t = 0.02;
      put(
        hull,
        [1, 1, 1],
        lo - t,
        hi + t,
        Math.min(e - side * 0.27, e + side * 0.04) - t,
        Math.max(e - side * 0.27, e + side * 0.04) + t,
        yb + 0.1,
        yb + pH + 0.09 + t,
      );
      b.raw(solid, hull);
      return;
    }
    if (rStyle === 'iron') {
      // Dark wrought-iron balustrade with slim vertical pickets & topped square newels (zero doubled posts at chunk seams or corners!)
      const IRON = 0x262338,
        IRON_HI = 0x45415e;
      const dyBar = horiz ? 0 : -0.005;
      const posts = [contLo ? lo : lo + 0.1];
      for (let a = lo + T; a < hi - 0.5; a += T) posts.push(a);
      if (!contHi) posts.push(hi - 0.1);
      for (const a of posts) {
        b.add(cube, IRON, at(a, yb + 0.62, 0.1, 1.04, 0.1), 'box', 0.016);
        b.add(cube, IRON_HI, at(a, yb + 1.19 + dyBar, 0.13, 0.07, 0.13), 'none');
      }
      b.add(cube, IRON_HI, at((lo + hi) / 2, yb + 1.14 + dyBar, hi - lo, 0.08, 0.11), 'box', 0.018);
      b.add(cube, IRON, at((lo + hi) / 2, yb + 0.22 + dyBar, hi - lo, 0.05, 0.06), 'none');
      for (let a = lo + 0.36; a < hi - 0.25; a += 0.45) {
        b.add(cube, IRON, at(a, yb + 0.68, 0.036, 0.88, 0.036), 'none');
      }
      return;
    }
    const dyStd = horiz ? 0 : -0.005;
    const posts = [contLo ? lo : lo + 0.1];
    for (let a = lo + T; a < hi - 0.5; a += T) posts.push(a);
    if (!contHi) posts.push(hi - 0.1);
    for (const a of posts)
      b.add(cube, timber ? PIER_UNDER : POST, at(a, yb + 0.62, 0.1, 1.04, 0.1), 'box', 0.018);
    b.add(
      cube,
      timber ? PIER_EDGE : RAIL,
      at((lo + hi) / 2, yb + 1.14 + dyStd, hi - lo, 0.1, 0.13),
      'box',
      0.02,
    );
    b.add(
      cube,
      timber ? PIER_EDGE : RAIL,
      at((lo + hi) / 2, yb + 0.62 + dyStd, hi - lo, 0.06, 0.06),
      'none',
    );
  }

  // ---------------------------------------------------------------- undersides
  // Under a slab that hangs over the open (a skybridge, a balcony), and under an upstairs wall that
  // stands over one. Over a room, the room's ceiling is the underside.
  // (cull.ts repeats this test to know where a sight line from below is stopped: keep the two in step.)
  const underC = rgb(UNDER);
  /**
   * A floor of storey `lv` over tile (x,z): where the beams run. (A wall that starts on that storey gets its underside
   * in the loop further down, but no beams: they stop at it, with an edge beam along it.)
   */
  const slabAt = (x: number, z: number, lv: number): boolean =>
    def.floor[lv * WH + z * W + x] !== F.NONE;
  /** ...and its underside shows (the test of the loop below). Skips enclosed indoor atriums/chasms where arch.ts draws the flush ceiling. */
  const underAt = (x: number, z: number, lv: number): boolean => {
    const n = lv * WH + z * W + x;
    return (
      inb(x, z) && slabAt(x, z, lv) && !wall[n - WH] && !isIndoor(look[n - WH]) && !atrium[n - WH]
    );
  };
  // The structure under it, so it reads as a deck overhead and not as a patch of dark sky: beams across it every
  // 4 m, and a deeper one along every edge where the slab ends in the open. Runs of tiles are one box each (broken
  // at chunk borders), with an ink hull; all of it hangs under the underside, inside the slab's own footprint.
  for (let lv = 1; lv < levels; lv++) {
    const yu = lv * STOREY - SLAB_T,
      beamC = mul(coastal && lv === 1 ? pierUnderC : underC, 0.8),
      edgeBeamC = urbanCh1 ? rgb(0x3f435a) : mul(coastal && lv === 1 ? pierEdgeC : rgb(EDGE), 0.8),
      edgeD = urbanCh1 ? 0.36 : EDGE_BEAM,
      t = 0.018;
    const box = (c: V3, x0: number, z0: number, x1: number, z1: number, d: number) => {
      const solid = newGeo(),
        hull = newGeo();
      aabb(solid, c, x0, yu - d, z0, x1, yu, z1);
      aabb(hull, [1, 1, 1], x0 - t, yu - d - t, z0 - t, x1 + t, yu + t, z1 + t);
      batchFor((x0 + x1) / 2, (z0 + z1) / 2).raw(solid, hull);
    };
    for (let x = 0; x < W; x += BEAM_EVERY) {
      let start = -1;
      for (let z = 0; z <= H; z++) {
        const on = z < H && underAt(x, z, lv);
        if (start >= 0 && (!on || z % CHUNK === 0)) {
          box(
            beamC,
            (x + 0.5) * T - BEAM_W / 2,
            start * T,
            (x + 0.5) * T + BEAM_W / 2,
            z * T,
            BEAM_D,
          );
          start = -1;
        }
        if (on && start < 0) start = z;
      }
    }
    // Open edges: the slab stops there (nothing of this storey beside it), and no wall comes up from below to meet it.
    for (const horiz of [true, false]) {
      const NJ = horiz ? H : W,
        NI = horiz ? W : H;
      for (let j = 0; j < NJ; j++)
        for (const side of [-1, 1]) {
          let start = -1;
          for (let i = 0; i <= NI; i++) {
            let on = false;
            if (i < NI) {
              const x = horiz ? i : j,
                z = horiz ? j : i,
                ax = horiz ? x : x + side,
                az = horiz ? z + side : z;
              if (underAt(x, z, lv)) {
                const m = lv * WH + az * W + ax;
                on =
                  !inb(ax, az) ||
                  (!slabAt(ax, az, lv) && !(wall[m - WH] && top[m - WH] >= yu - 0.01));
              }
            }
            if (start >= 0 && (!on || i % CHUNK === 0)) {
              const e = (side > 0 ? j + 1 : j) * T,
                c0 = Math.min(e, e - side * EDGE_BEAM),
                c1 = Math.max(e, e - side * EDGE_BEAM);
              if (horiz) box(edgeBeamC, start * T, c0, i * T, c1, edgeD);
              else box(edgeBeamC, c0, start * T, c1, i * T, edgeD);
              // Bottom steel girder flange lip + diagonal knee-brace corbels on cantilevered Ch1 bridges/passing bays
              if (urbanCh1) {
                const f0 = Math.min(c0, c1) - 0.05,
                  f1 = Math.max(c0, c1) + 0.05;
                const fl = newGeo();
                if (horiz)
                  aabb(fl, rgb(0x525772), start * T, yu - edgeD - 0.06, f0, i * T, yu - edgeD, f1);
                else
                  aabb(fl, rgb(0x525772), f0, yu - edgeD - 0.06, start * T, f1, yu - edgeD, i * T);
                batchFor(
                  horiz ? ((start + i) * T) / 2 : (f0 + f1) / 2,
                  horiz ? (f0 + f1) / 2 : ((start + i) * T) / 2,
                ).raw(fl);
                // Structural steel knee-brace corbels under wide cantilevered edges (every 4 m, >= 2.4 m clear headroom!)
                if (yu - edgeD - 1.15 >= 2.35) {
                  for (let k = start + 1; k < i; k += 2) {
                    const tx = horiz ? k : j,
                      tz = horiz ? j : k;
                    const in1x = horiz ? tx : tx - side,
                      in1z = horiz ? tz - side : tz;
                    const in2x = horiz ? tx : tx - side * 2,
                      in2z = horiz ? tz - side * 2 : tz;
                    // Only brace where slab continues inward AND an actual solid lower-storey wall carries the brace load
                    // (eliminates knee-braces dangling into mid-air under open-span bridges `a2_52`–`53`, `a4_19`–`20`!)
                    if (!inb(in1x, in1z) || !slabAt(in1x, in1z, lv)) continue;
                    const anchored =
                      (inb(in1x, in1z) && wall[(lv - 1) * WH + in1z * W + in1x] === 1) ||
                      (inb(in2x, in2z) && wall[(lv - 1) * WH + in2z * W + in2x] === 1);
                    if (!anchored) continue;
                    const alongM = (k + 0.5) * T;
                    const outE = e - side * 0.22;
                    const inE = e - side * 1.48;
                    const yTop = yu - edgeD - 0.02;
                    const yBot = yTop - 1.1;
                    const bMid = batchFor(
                      horiz ? alongM : (outE + inE) * 0.5,
                      horiz ? (outE + inE) * 0.5 : alongM,
                    );
                    bMid.add(
                      cube,
                      0x3f435a,
                      horiz
                        ? bar(alongM, yTop, outE, alongM, yBot, inE, 0.16, 0.22)
                        : bar(outE, yTop, alongM, inE, yBot, alongM, 0.16, 0.22),
                      'box',
                      0.016,
                    );
                  }
                }
              }
              start = -1;
            }
            if (on && start < 0) start = i;
          }
        }
    }
  }
  for (let lv = 1; lv < levels; lv++)
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) {
        const n = lv * WH + z * W + x,
          yb = lv * STOREY,
          upWall = wall[n] === 1 && Math.abs(base[n] - yb) < 0.01; // (base is float32: never === yb)
        if (
          !(def.floor[n] !== F.NONE || upWall) ||
          wall[n - WH] ||
          isIndoor(look[n - WH]) ||
          atrium[n - WH]
        )
          continue;
        const g = newGeo(),
          x0 = x * T,
          z0 = z * T,
          yu = yb - SLAB_T;
        const timberUnder =
          coastal && lv === 1 && (def.floor[n - WH] === F.WATER || def.floor[n] === F.SIDEWALK);
        const inUnderpass =
          urbanCh1 &&
          lv === 1 &&
          Boolean(
            def.areaOverrides?.some(
              (az) =>
                az.lv === 0 &&
                az.style === 'underpass' &&
                x >= Math.min(az.x0, az.x1) &&
                x <= Math.max(az.x0, az.x1) &&
                z >= Math.min(az.z0, az.z1) &&
                z <= Math.max(az.z0, az.z1),
            ),
          );
        const tunnelUnder =
          urbanCh1 &&
          lv === 1 &&
          (inUnderpass ||
            (upWall && (def.floor[n - WH] === F.CONCRETE || def.floor[n - WH] === F.ASPHALT)));
        quad(
          g,
          timberUnder ? pierUnderC : tunnelUnder ? rgb(0x3a3750) : underC,
          [0, -1, 0],
          [x0, yu, z0, x0 + T, yu, z0, x0 + T, yu, z0 + T, x0, yu, z0 + T],
        );
        // Vaulted dark masonry tunnel soffit ribs under Ch1 viaduct/freight-spur slabs (`a4_50`–`51`, never flat lilac plane!)
        if (tunnelUnder && x % 2 === 0) {
          aabb(g, rgb(0x2e2b42), x0 - 0.14, yu - 0.18, z0, x0 + 0.14, yu - 0.005, z0 + T);
          aabb(g, rgb(0x474460), x0 - 0.22, yu - 0.06, z0, x0 + 0.22, yu - 0.005, z0 + T);
        }
        // The wall's own faces start at the floor line: close the slab's depth below them.
        if (upWall)
          for (let di = 0; di < 4; di++) {
            const ax = x + [1, -1, 0, 0][di],
              az = z + [0, 0, 1, -1][di];
            if (inb(ax, az) && !def.air[lv * WH + az * W + ax]) continue;
            sideQuad(g, timberUnder ? pierEdgeC : edgeC, x, z, di, yu, yb);
          }
        batchFor((x + 0.5) * T, (z + 0.5) * T).raw(g);
      }

  // ------------------------------------------------ coastal timber pilings
  // Over F.WATER in ch6a/ch6b, ground every overhanging lv 1 pier / offshore platform on creosote timber pilings
  // with wet tide bands and diagonal X-bracing. Skips drawbridge leaves, props, and walkable lv 0 catwalks.
  if (coastal && levels > 1) {
    const bridgeCell = new Uint8Array(WH);
    for (const d of def.doors) {
      if (d.kind !== 'bridge' || d.lv !== 1) continue;
      for (let z = Math.max(0, d.z0); z <= Math.min(H - 1, d.z1); z++)
        for (let x = Math.max(0, d.x0); x <= Math.min(W - 1, d.x1); x++) bridgeCell[z * W + x] = 1;
    }
    const deckAt = (x: number, z: number): boolean => {
      if (!inb(x, z)) return false;
      const c = z * W + x,
        n1 = WH + c;
      if (bridgeCell[c]) return false;
      return def.floor[n1] !== F.NONE || (wall[n1] === 1 && Math.abs(base[n1] - STOREY) < 0.01);
    };
    const waterUnder = (x: number, z: number): boolean => {
      if (!inb(x, z)) return false;
      const c = z * W + x;
      return (
        def.floor[c] === F.WATER &&
        !wall[c] &&
        !def.propCell[c] &&
        !def.ramp[c] &&
        !def.ramp[WH + c] &&
        deckAt(x, z)
      );
    };
    const yBot = -0.5,
      yTop = STOREY - SLAB_T - 0.02,
      hPost = yTop - yBot;
    /** 1 = interior piling, 2 = perimeter piling (candidate for X-bracing). */
    const piling = new Uint8Array(WH);
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) {
        if (!waterUnder(x, z)) continue;
        const eN = !deckAt(x, z - 1),
          eS = !deckAt(x, z + 1),
          eW = !deckAt(x - 1, z),
          eE = !deckAt(x + 1, z);
        const edgeH = eN || eS,
          edgeV = eW || eE;
        const perim = edgeH || edgeV;
        const corner = edgeH && edgeV;
        const place = perim
          ? corner || (edgeH && x % 3 === 0) || (edgeV && z % 3 === 0)
          : x % 4 === 0 && z % 4 === 0;
        if (!place) continue;
        piling[z * W + x] = perim ? 2 : 1;
        const cx = (x + 0.5) * T,
          cz = (z + 0.5) * T,
          b = batchFor(cx, cz);
        // Creosote timber cylinder, dark barnacle/wet waterline band, and deck cap pad
        b.add(
          cyl,
          PILING,
          trs(cx, yBot + hPost / 2, cz, 0, 0, 0, 0.22, hPost, 0.22),
          'smooth',
          0.022,
        );
        b.add(cyl, TIDE, trs(cx, 0.06, cz, 0, 0, 0, 0.242, 0.64, 0.242), 'none');
        b.add(cube, PIER_UNDER, trs(cx, yTop - 0.11, cz, 0, 0, 0, 0.64, 0.22, 0.64), 'box', 0.015);
      }
    // Diagonal timber X-bracing between adjacent perimeter pilings (2..3 tiles apart over open F.WATER)
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) {
        if (piling[z * W + x] !== 2) continue;
        for (const [dx, dz] of [
          [1, 0],
          [0, 1],
        ] as const) {
          for (let step = 2; step <= 3; step++) {
            const nx = x + dx * step,
              nz = z + dz * step;
            if (!inb(nx, nz) || piling[nz * W + nx] !== 2) continue;
            let clear = true;
            for (let s = 1; s < step && clear; s++) {
              const mx = x + dx * s,
                mz = z + dz * s;
              if (piling[mz * W + mx] || !waterUnder(mx, mz)) clear = false;
            }
            if (!clear) break;
            const ax = (x + 0.5) * T,
              az = (z + 0.5) * T,
              bx = (nx + 0.5) * T,
              bz = (nz + 0.5) * T;
            const bb = batchFor((ax + bx) / 2, (az + bz) / 2);
            bb.add(cube, PIER_UNDER, bar(ax, 0.5, az, bx, yTop - 0.35, bz, 0.11, 0.11), 'none');
            bb.add(cube, PIER_UNDER, bar(ax, yTop - 0.35, az, bx, 0.5, bz, 0.11, 0.11), 'none');
            break;
          }
        }
      }
  }

  // Ground the elevated lv 2 Cloud Monorail Station (ch6b, 480..499, 51..65) on sea-weathered pilings down to y = 0.
  if (def.id === 'ch6b' && levels > 2) {
    const sx0 = 480,
      sx1 = Math.min(W - 1, 499),
      sz0 = 51,
      sz1 = Math.min(H - 1, 65);
    const deck2 = (x: number, z: number): boolean => {
      if (x < sx0 || x > sx1 || z < sz0 || z > sz1) return false;
      const c = z * W + x,
        n2 = 2 * WH + c;
      return (
        def.floor[c] === F.WATER &&
        !wall[c] &&
        !def.propCell[c] &&
        !def.ramp[c] &&
        def.floor[WH + c] === F.NONE &&
        !wall[WH + c] &&
        !def.ramp[WH + c] &&
        (def.floor[n2] !== F.NONE || (wall[n2] === 1 && Math.abs(base[n2] - 2 * STOREY) < 0.01))
      );
    };
    const yBot2 = -0.5,
      yTop2 = 2 * STOREY - SLAB_T - 0.02,
      hPost2 = yTop2 - yBot2;
    const piling2 = new Uint8Array(WH);
    for (let z = sz0; z <= sz1; z++)
      for (let x = sx0; x <= sx1; x++) {
        if (!deck2(x, z)) continue;
        const eN = !deck2(x, z - 1),
          eS = !deck2(x, z + 1),
          eW = !deck2(x - 1, z),
          eE = !deck2(x + 1, z);
        const edgeH = eN || eS,
          edgeV = eW || eE;
        const perim = edgeH || edgeV;
        const corner = edgeH && edgeV;
        const place = perim
          ? corner || (edgeH && x % 3 === 0) || (edgeV && z % 3 === 0)
          : x % 4 === 0 && z % 4 === 0;
        if (!place) continue;
        piling2[z * W + x] = perim ? 2 : 1;
        const cx = (x + 0.5) * T,
          cz = (z + 0.5) * T,
          b = batchFor(cx, cz);
        b.add(
          cyl,
          0x6f7a88,
          trs(cx, yBot2 + hPost2 / 2, cz, 0, 0, 0, 0.28, hPost2, 0.28),
          'smooth',
          0.024,
        );
        b.add(cyl, TIDE, trs(cx, 0.08, cz, 0, 0, 0, 0.31, 0.72, 0.31), 'none');
        b.add(cube, PIER_UNDER, trs(cx, STOREY, cz, 0, 0, 0, 0.72, 0.22, 0.72), 'box', 0.016);
        b.add(cube, 0x8f93a8, trs(cx, yTop2 - 0.14, cz, 0, 0, 0, 0.86, 0.28, 0.86), 'box', 0.018);
      }
    for (let z = sz0; z <= sz1; z++)
      for (let x = sx0; x <= sx1; x++) {
        if (piling2[z * W + x] !== 2) continue;
        for (const [dx, dz] of [
          [1, 0],
          [0, 1],
        ] as const) {
          for (let step = 2; step <= 3; step++) {
            const nx = x + dx * step,
              nz = z + dz * step;
            if (!inb(nx, nz) || piling2[nz * W + nx] !== 2) continue;
            let clear = true;
            for (let s = 1; s < step && clear; s++) {
              const mx = x + dx * s,
                mz = z + dz * s;
              if (piling2[mz * W + mx] || !deck2(mx, mz)) clear = false;
            }
            if (!clear) break;
            const ax = (x + 0.5) * T,
              az = (z + 0.5) * T,
              bx = (nx + 0.5) * T,
              bz = (nz + 0.5) * T;
            const bb = batchFor((ax + bx) / 2, (az + bz) / 2);
            for (const [ya, yb2] of [
              [0.5, STOREY - 0.2],
              [STOREY + 0.2, yTop2 - 0.35],
            ] as const) {
              bb.add(cube, PIER_UNDER, bar(ax, ya, az, bx, yb2, bz, 0.12, 0.12), 'none');
              bb.add(cube, PIER_UNDER, bar(ax, yb2, az, bx, ya, bz, 0.12, 0.12), 'none');
            }
            break;
          }
        }
      }
  }

  // ------------------------------------------------ urban river/canal bridge piers (Ch1)
  // Ground elevated bridges spanning F.WATER in Ch1 on masonry cutwater piers & steel bridge columns.
  if (urbanCh1 && levels > 1) {
    const wy = waterLevelOf(def.id);
    const yBot = wy - 0.14;
    const bridgeSkip = new Uint8Array(WH);
    for (const d of def.doors) {
      if (d.kind !== 'bridge') continue;
      for (let z = Math.max(0, d.z0); z <= Math.min(H - 1, d.z1); z++)
        for (let x = Math.max(0, d.x0); x <= Math.min(W - 1, d.x1); x++) bridgeSkip[z * W + x] = 1;
    }
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) {
        const c = z * W + x;
        if (def.floor[c] !== F.WATER || wall[c] || def.propCell[c] || def.ramp[c] || bridgeSkip[c])
          continue;
        let deckLv = 0;
        for (let lv = 1; lv < levels; lv++) {
          if (def.floor[lv * WH + c] !== F.NONE) {
            deckLv = lv;
            break;
          }
        }
        if (!deckLv) continue;
        // Place piers along outer deck edges every 5 tiles (10 m span) so river/canal bridges look engineered
        const eN = !inb(x, z - 1) || def.floor[deckLv * WH + (z - 1) * W + x] === F.NONE;
        const eS = !inb(x, z + 1) || def.floor[deckLv * WH + (z + 1) * W + x] === F.NONE;
        const eW = !inb(x - 1, z) || def.floor[deckLv * WH + z * W + (x - 1)] === F.NONE;
        const eE = !inb(x + 1, z) || def.floor[deckLv * WH + z * W + (x + 1)] === F.NONE;
        const edgeH = eN || eS,
          edgeV = eW || eE;
        if (!((edgeH && x % 5 === 0) || (edgeV && z % 5 === 0))) continue;
        const yTop = deckLv * STOREY - SLAB_T - 0.04;
        const cx = (x + 0.5) * T,
          cz = (z + 0.5) * T;
        const b = batchFor(cx, cz);
        // Cutwater masonry base plinth rising out of water + concrete pier column + bridge bearing capital
        const baseH = Math.min(1.35, (yTop - yBot) * 0.34);
        b.add(
          cube,
          0x62657c,
          trs(cx, yBot + baseH / 2, cz, 0, 0, 0, 1.05, baseH, 1.05),
          'box',
          0.02,
        );
        b.add(cube, 0x3b485a, trs(cx, wy + 0.14, cz, 0, 0, 0, 1.09, 0.34, 1.09), 'none');
        const shaftH = Math.max(0.4, yTop - (yBot + baseH) - 0.34);
        b.add(
          cube,
          0x7e8098,
          trs(cx, yBot + baseH + shaftH / 2, cz, 0, 0, 0, 0.76, shaftH, 0.76),
          'box',
          0.02,
        );
        b.add(cube, 0x4b4f68, trs(cx, yTop - 0.17, cz, 0, 0, 0, 1.18, 0.34, 1.18), 'box', 0.02);
      }
  }

  // ----------------------------------------------------------- stairs, ladders
  for (const r of def.ramps) {
    const dx = RAMP_DX[r.dir],
      dz = RAMP_DZ[r.dir],
      alongX = dx !== 0,
      sgn = alongX ? dx : dz,
      yb = r.lv * STOREY;
    const b = batchFor(((r.x0 + r.x1 + 1) / 2) * T, ((r.z0 + r.z1 + 1) / 2) * T);
    if (r.ladder) {
      ladder(b, (r.x0 + 0.5) * T, (r.z0 + 0.5) * T, dx, dz, yb, r.x0, r.z0, r.lv);
      continue;
    }
    const style = r.style ?? 'stairs';
    const { cells, road, count: n, rise, run } = flight(r);
    // Low end of the flight along its axis, and its extent across.
    const low = (sgn > 0 ? (alongX ? r.x0 : r.z0) : (alongX ? r.x1 : r.z1) + 1) * T;
    const high = low + sgn * cells * T;
    const w0 = (alongX ? r.z0 : r.x0) * T,
      w1 = ((alongX ? r.z1 : r.x1) + 1) * T;
    const width = w1 - w0,
      wm = (w0 + w1) * 0.5;
    const f = def.floor[r.lv * WH + r.z0 * W + r.x0];

    // ---- 1) Parking Garage smooth vehicular concrete drive ramp ('garage_ramp')
    if (road) {
      const slabC = 0x67657e,
        curbY = 0xffcc3d,
        curbK = 0x262438;
      // Continuous sloped concrete deck slab + underside solid concrete wedge walls on sides
      const loP: [number, number, number] = alongX ? [low, yb - 0.14, wm] : [wm, yb - 0.14, low];
      const hiP: [number, number, number] = alongX
        ? [high, yb + STOREY - 0.14, wm]
        : [wm, yb + STOREY - 0.14, high];
      b.add(cube, slabC, bar(...loP, ...hiP, width, 0.28), 'box', 0.02);
      // Solid concrete underside infill wedges so the ramp feels massive & grounded
      const slices = Math.max(4, cells * 2);
      const g = newGeo();
      const sCol = rgb(0x57556c);
      for (let i = 0; i < slices; i++) {
        const a0 = low + sgn * (i / slices) * cells * T;
        const a1 = low + sgn * ((i + 1) / slices) * cells * T;
        const yTop = yb + ((i + 0.5) / slices) * STOREY - 0.18;
        if (yTop <= yb + 0.05) continue;
        if (alongX) aabb(g, sCol, a0, yb, w0 + 0.04, a1, yTop, w1 - 0.04);
        else aabb(g, sCol, w0 + 0.04, yb, a0, w1 - 0.04, yTop, a1);
      }
      b.raw(g);
      // Transverse anti-slip traction ribs along the drive surface
      const ribs = Math.max(6, Math.round((cells * T) / 0.65));
      for (let i = 1; i < ribs; i++) {
        const frac = i / ribs;
        const a = low + sgn * frac * cells * T;
        const y = yb + frac * STOREY + 0.014;
        const m = alongX
          ? trs(a, y, wm, 0, 0, 0, 0.07, 0.024, width - 0.54)
          : trs(wm, y, a, 0, 0, 0, width - 0.54, 0.024, 0.07);
        b.add(cube, 0x525066, m, 'none');
      }
      // Yellow/black striped wheel curbs + low concrete side guard parapets
      for (const side of [-1, 1]) {
        const wc = side < 0 ? w0 + 0.13 : w1 - 0.13;
        const pLo: [number, number, number] = alongX ? [low, yb + 0.14, wc] : [wc, yb + 0.14, low];
        const pHi: [number, number, number] = alongX
          ? [high, yb + STOREY + 0.14, wc]
          : [wc, yb + STOREY + 0.14, high];
        b.add(cube, 0x7b7892, bar(...pLo, ...pHi, 0.24, 0.28), 'box', 0.018);
        // Alternating yellow & dark hazard blocks along the ramp kerb
        const segs = cells * 2;
        for (let si = 0; si < segs; si++) {
          const f0 = si / segs,
            f1 = (si + 1) / segs;
          const q0: [number, number, number] = alongX
            ? [low + sgn * f0 * cells * T, yb + f0 * STOREY + 0.3, wc]
            : [wc, yb + f0 * STOREY + 0.3, low + sgn * f0 * cells * T];
          const q1: [number, number, number] = alongX
            ? [low + sgn * f1 * cells * T, yb + f1 * STOREY + 0.3, wc]
            : [wc, yb + f1 * STOREY + 0.3, low + sgn * f1 * cells * T];
          b.add(cube, si % 2 === 0 ? curbY : curbK, bar(...q0, ...q1, 0.25, 0.09), 'none');
        }
        // Check if this side is open air / open floor -> add solid sloped concrete safety parapet
        let anyOpen = false;
        for (let ci = 0; ci < cells; ci++) {
          const along = sgn > 0 ? ci : cells - 1 - ci;
          const cx = alongX ? r.x0 + along : side < 0 ? r.x0 - 1 : r.x1 + 1,
            cz = alongX ? (side < 0 ? r.z0 - 1 : r.z1 + 1) : r.z0 + along;
          if (!inb(cx, cz) || !wall[r.lv * WH + cz * W + cx]) {
            anyOpen = true;
            break;
          }
        }
        if (anyOpen) {
          const rLo: [number, number, number] = alongX
            ? [low, yb + 0.62, wc]
            : [wc, yb + 0.62, low];
          const rHi: [number, number, number] = alongX
            ? [high, yb + STOREY + 0.62, wc]
            : [wc, yb + STOREY + 0.62, high];
          b.add(cube, 0x8d8aa6, bar(...rLo, ...rHi, 0.2, 0.56), 'box', 0.02);
        }
      }
      // Overhead yellow-black clearance bar hanging at ramp foot (y = yb + 2.55 m)
      const gA = low + sgn * 0.4;
      const gBar = alongX
        ? trs(gA, yb + 2.55, wm, 0, 0, 0, 0.14, 0.18, width - 0.3)
        : trs(wm, yb + 2.55, gA, 0, 0, 0, width - 0.3, 0.18, 0.14);
      b.add(cube, curbY, gBar, 'box', 0.018);
      for (const side of [-1, 1]) {
        const wc = side < 0 ? w0 + 0.22 : w1 - 0.22;
        const rod = alongX
          ? trs(gA, yb + 3.25, wc, 0, 0, 0, 0.04, 1.3, 0.04)
          : trs(wc, yb + 3.25, gA, 0, 0, 0, 0.04, 1.3, 0.04);
        b.add(cube, curbK, rod, 'none');
      }
      continue;
    }

    // ---- 2) Stepped flights: 'stairs', 'steel_stairs', 'fire_escape', 'stone_stairs'
    const openUnder = style === 'steel_stairs' || style === 'fire_escape';
    const treadCol =
      style === 'steel_stairs'
        ? rgb(0x7c849a)
        : style === 'fire_escape'
          ? rgb(0x3a384e)
          : style === 'stone_stairs'
            ? rgb(0xc4c0d6)
            : mix3(floorBase(f === F.NONE ? F.CONCRETE : f), [1, 1, 1], 0.32);
    const ink = rgb(INKY);
    const g = newGeo();
    const put = (c: V3, a0: number, a1: number, y0: number, y1: number, pad = 0) =>
      alongX
        ? aabb(g, c, a0, y0, w0 + pad, a1, y1, w1 - pad)
        : aabb(g, c, w0 + pad, y0, a0, w1 - pad, y1, a1);

    for (let i = 0; i < n; i++) {
      const a0 = low + sgn * i * run,
        a1 = a0 + sgn * run,
        y = yb + (i + 0.5) * rise;
      if (openUnder) {
        // Open-underside industrial steel or wrought-iron fire escape grate treads
        const thick = style === 'fire_escape' ? 0.065 : 0.08;
        put(mul(treadCol, i % 2 ? 0.92 : 1), a0, a1, y - thick, y, 0.08);
        put(ink, a0 - sgn * 0.01, a0 + sgn * 0.04, y - 0.032, y + 0.01, 0.08);
      } else {
        put(mul(treadCol, i % 2 ? 0.92 : 1), a0, a1, yb, y);
        put(ink, a0 - sgn * 0.012, a0 + sgn * 0.045, y - 0.04, y + 0.012);
      }
    }
    // Flush top landing closure riser so there is ZERO 10 cm void slit between top tread and upper slab
    put(
      mul(treadCol, 0.88),
      high - sgn * 0.14,
      high,
      yb + STOREY - SLAB_T,
      yb + STOREY - 0.004,
      openUnder ? 0.06 : 0,
    );
    put(
      ink,
      high - sgn * 0.15,
      high - sgn * 0.09,
      yb + STOREY - 0.04,
      yb + STOREY + 0.008,
      openUnder ? 0.06 : 0,
    );
    b.raw(g);

    // Structural steel/iron stringers & wall-brackets/stanchions for open-underside flights
    if (openUnder) {
      const strCol = style === 'fire_escape' ? 0x252336 : 0x363a4c;
      for (const side of [-1, 1]) {
        const wc = side < 0 ? w0 + 0.09 : w1 - 0.09;
        const pLo: [number, number, number] = alongX ? [low, yb + 0.06, wc] : [wc, yb + 0.06, low];
        const pHi: [number, number, number] = alongX
          ? [high, yb + STOREY - 0.08, wc]
          : [wc, yb + STOREY - 0.08, high];
        b.add(cube, strCol, bar(...pLo, ...pHi, 0.12, 0.3), 'box', 0.018);
      }
      // Mid-span structural steel support columns & upper-landing gusset braces so open stairs never look ungrounded
      const midC = Math.max(1, Math.floor(cells * 0.6));
      const midFrac = midC / cells;
      const midA = low + sgn * midFrac * cells * T;
      const midY = yb + midFrac * STOREY - 0.14;
      if (midY > yb + 0.45) {
        for (const side of [-1, 1]) {
          const wc = side < 0 ? w0 + 0.1 : w1 - 0.1;
          const m = alongX
            ? trs(midA, yb + (midY - yb) / 2, wc, 0, 0, 0, 0.12, midY - yb, 0.12)
            : trs(wc, yb + (midY - yb) / 2, midA, 0, 0, 0, 0.12, midY - yb, 0.12);
          b.add(cube, strCol, m, 'box', 0.015);
          // Upper-landing steel header hanger tying stringer cleanly into the upper slab soffit
          const topA = high - sgn * 0.18;
          const topBrace = alongX
            ? bar(midA, midY - 0.35, wc, topA, yb + STOREY - SLAB_T - 0.08, wc, 0.08, 0.08)
            : bar(wc, midY - 0.35, midA, wc, yb + STOREY - SLAB_T - 0.08, topA, 0.08, 0.08);
          b.add(cube, strCol, topBrace, 'none');
        }
      }
    }

    // Open sides get style-matched stringers/cheeks and handrails aligned to deck railings (y = +1.14 m, inset 0.10 m).
    const railCol =
      style === 'fire_escape'
        ? 0x262338
        : style === 'steel_stairs'
          ? 0xf4c44e
          : style === 'stone_stairs'
            ? 0x2b2840
            : RAIL;
    const postCol =
      style === 'fire_escape'
        ? 0x1e1c2c
        : style === 'steel_stairs'
          ? 0x3b4056
          : style === 'stone_stairs'
            ? 0x2b2840
            : POST;
    const strCol =
      style === 'fire_escape'
        ? 0x252336
        : style === 'steel_stairs'
          ? 0x363a4c
          : style === 'stone_stairs'
            ? 0xaaa6be
            : STRINGER;

    for (const side of [-1, 1]) {
      const wc = side < 0 ? w0 + 0.1 : w1 - 0.1;
      const wallEdge = side < 0 ? w0 : w1;
      let from = -1;
      let wFrom = -1;
      for (let ci = 0; ci <= cells; ci++) {
        let open = false;
        let walled = false;
        if (ci < cells) {
          const along = sgn > 0 ? ci : cells - 1 - ci;
          const cx = alongX ? r.x0 + along : side < 0 ? r.x0 - 1 : r.x1 + 1,
            cz = alongX ? (side < 0 ? r.z0 - 1 : r.z1 + 1) : r.z0 + along;
          const nb = r.lv * WH + cz * W + cx;
          open = !inb(cx, cz) || (!wall[nb] && !(ci === 0 && L.walkable(nb) && !def.ramp[nb]));
          walled = !open && inb(cx, cz) && wall[nb] === 1;
        }
        if (open && from < 0) from = ci;
        if (!open && from >= 0) {
          const P = (c: number, y: number): [number, number, number] =>
            alongX
              ? [low + sgn * c * T, yb + (c / cells) * STOREY + y, wc]
              : [wc, yb + (c / cells) * STOREY + y, low + sgn * c * T];
          const seg = (
            c0: number,
            y0: number,
            c1: number,
            y1: number,
            w: number,
            t: number,
            color: number,
            th = 0.02,
          ) => b.add(cube, color, bar(...P(c0, y0), ...P(c1, y1), w, t), 'box', th);
          if (style === 'stone_stairs') {
            // Dressed limestone cheek balustrade wall + wrought-iron top grip rail
            seg(from, 0.36, ci, 0.36, 0.22, 0.72, strCol);
            seg(from, 0.75, ci, 0.75, 0.26, 0.09, 0xd0cce0);
            seg(from, 1.14, ci, 1.14, 0.08, 0.08, railCol, 0.016);
            for (let c = from; c <= ci; c++) {
              const q = Math.min(ci - 0.05, Math.max(from + 0.05, c));
              seg(q, 0.75, q, 1.14, 0.06, 0.06, postCol, 0.014);
            }
          } else {
            if (!openUnder) seg(from, 0.1, ci, 0.1, 0.14, 0.4, strCol);
            seg(from, 1.14, ci, 1.14, 0.1, 0.11, railCol);
            seg(from, 0.62, ci, 0.62, 0.06, 0.06, railCol, 0.012);
            for (let c = from; c <= ci; c++) {
              const q = Math.min(ci - 0.05, Math.max(from + 0.05, c));
              seg(q, 0.22, q, 1.14, 0.09, 0.09, postCol, 0.016);
            }
            // Extra vertical wrought-iron pickets on fire escapes
            if (style === 'fire_escape') {
              const spanM = (ci - from) * T;
              const pN = Math.max(2, Math.floor(spanM / 0.45));
              for (let pi = 1; pi < pN; pi++) {
                const q = from + ((ci - from) * pi) / pN;
                b.add(cube, postCol, bar(...P(q, 0.18), ...P(q, 1.1), 0.035, 0.035), 'none');
              }
            }
          }
          from = -1;
        }
        // Wall-mounted handrail on enclosed/walled stair sides (Ferry Terminal, Siding Yard, Stair Tower, Library!)
        // Clamp upper end cleanly to the wall (never jutting past the 2F opening like a floating spear `a2_18`!)
        // and return both ends cleanly into wall brackets (`a2_33`).
        if (walled && wFrom < 0) wFrom = ci;
        if (!walled && wFrom >= 0) {
          const wRailC = side < 0 ? w0 + 0.1 : w1 - 0.1;
          const PW = (c: number, y: number, wPos = wRailC): [number, number, number] =>
            alongX
              ? [low + sgn * c * T, yb + (c / cells) * STOREY + y, wPos]
              : [wPos, yb + (c / cells) * STOREY + y, low + sgn * c * T];
          const wCol =
            style === 'steel_stairs' ? 0xf4c44e : style === 'fire_escape' ? 0x262338 : RAIL;
          // Check whether a wall actually continues above the top step on r.lv + 1; if not, stop rail cleanly below upper floor
          const topAlong = sgn > 0 ? ci - 1 : cells - ci;
          const topCx = alongX ? r.x0 + topAlong : side < 0 ? r.x0 - 1 : r.x1 + 1,
            topCz = alongX ? (side < 0 ? r.z0 - 1 : r.z1 + 1) : r.z0 + topAlong;
          const upperWall =
            r.lv + 1 < levels &&
            inb(topCx, topCz) &&
            wall[(r.lv + 1) * WH + topCz * W + topCx] === 1;
          const maxC = upperWall ? ci - 0.14 : Math.min(ci - 0.14, cells * (1 - 1.12 / STOREY));
          const minC = wFrom + 0.16;
          if (maxC > minC + 0.25) {
            b.add(cube, wCol, bar(...PW(minC, 0.96), ...PW(maxC, 0.96), 0.07, 0.07), 'box', 0.014);
            // Wall-return brackets at both ends + mid-run posts so the rail is visibly anchored at every point
            b.add(
              cube,
              postCol,
              bar(...PW(minC, 0.96, wallEdge), ...PW(minC, 0.96, wRailC), 0.055, 0.055),
              'none',
            );
            b.add(
              cube,
              postCol,
              bar(...PW(maxC, 0.96, wallEdge), ...PW(maxC, 0.96, wRailC), 0.055, 0.055),
              'none',
            );
            for (let c = wFrom; c < ci; c++) {
              const q = c + 0.5;
              if (q <= minC + 0.12 || q >= maxC - 0.12) continue;
              b.add(
                cube,
                postCol,
                bar(...PW(q, 0.96, wallEdge), ...PW(q, 0.96, wRailC), 0.05, 0.05),
                'none',
              );
            }
          }
          wFrom = -1;
        }
      }
    }
  }

  /** A ladder leaning from the low edge of its tile up to the roof edge, with wall standoffs, grab hoops & top safety wings. */
  function ladder(
    b: Batch,
    cx: number,
    cz: number,
    dx: number,
    dz: number,
    yb: number,
    txTile: number,
    tzTile: number,
    lv: number,
  ): void {
    const px = -dz,
      pz = dx,
      HW = 0.34; // across the ladder
    // Crisp urban fixed-wall ladder pitch (~0.48 m base offset instead of sprawling 1.83 m diagonally across sidewalks `a2_44`, `52`!)
    const fx = cx + dx * (ladderFoot - T / 2),
      fz = cz + dz * (ladderFoot - T / 2); // foot
    const hx = cx + dx * (T / 2 - ladderLip),
      hz = cz + dz * (T / 2 - ladderLip),
      hy = yb + STOREY; // head, at the edge it climbs to
    const len = Math.hypot(hx - fx, hy - yb, hz - fz),
      ux = (hx - fx) / len,
      uy = (hy - yb) / len,
      uz = (hz - fz) / len;
    for (const s of [-1, 1]) {
      const ox = px * HW * s,
        oz = pz * HW * s;
      b.add(cube, LADDER, bar(fx + ox, yb, fz + oz, hx + ox, hy, hz + oz, 0.1, 0.1), 'box', 0.022);
      // OSHA roof walk-through hoop: rises cleanly above 1.14 m deck rails & parapets (`ty = hy + 1.26`) so orange horns NEVER clip parapet bars!
      const tx = hx + dx * 0.56,
        tz = hz + dz * 0.56,
        ty = hy + 1.26;
      b.add(
        cube,
        LADDER,
        bar(hx + ox, hy - 0.05, hz + oz, hx + ox, ty, hz + oz, 0.09, 0.09),
        'box',
        0.02,
      );
      b.add(
        cube,
        LADDER,
        bar(
          hx + ox - dx * 0.045,
          ty,
          hz + oz - dz * 0.045,
          tx + ox + dx * 0.045,
          ty,
          tz + oz + dz * 0.045,
          0.09,
          0.09,
        ),
        'box',
        0.02,
      );
      b.add(cube, LADDER, bar(tx + ox, hy, tz + oz, tx + ox, ty, tz + oz, 0.09, 0.09), 'box', 0.02);
      b.add(cube, POST, trs(fx + ox, yb + 0.03, fz + oz, 0, 0, 0, 0.2, 0.06, 0.2), 'none');
      // Wall mounting brackets anchoring ladder stiles to the wall behind it
      for (const k of [0.35, 0.72]) {
        const bx = fx + ux * len * k + ox,
          by = yb + uy * len * k,
          bz = fz + uz * len * k + oz;
        b.add(cube, POST, bar(bx, by, bz, bx + dx * 0.22, by, bz + dz * 0.22, 0.06, 0.05), 'none');
      }
      // Top safety return wing rails: only bridge the narrow gap on standard/iron decks (skip on solid parapets where coping sits directly beside ladder!)
      const wingX = txTile + dx + px * s,
        wingZ = tzTile + dz + pz * s;
      const topNode = (lv + 1) * WH + (tzTile + dz) * W + (txTile + dx);
      const topRailStyle =
        lv + 1 < levels && inb(txTile + dx, tzTile + dz)
          ? railStyleAt(
              txTile + dx,
              tzTile + dz,
              lv + 1,
              (txTile + dx + 0.5) * T,
              (tzTile + dz + 0.5) * T,
              hy,
            )
          : 'standard';
      if (
        lv + 1 < levels &&
        topRailStyle !== 'parapet' &&
        topRailStyle !== 'none' &&
        inb(txTile + dx, tzTile + dz) &&
        def.floor[topNode] !== F.NONE &&
        inb(wingX, wingZ) &&
        !wall[(lv + 1) * WH + wingZ * W + wingX] &&
        def.floor[(lv + 1) * WH + wingZ * W + wingX] !== F.NONE
      ) {
        const wStartX = hx + ox + px * s * 0.06,
          wStartZ = hz + oz + pz * s * 0.06;
        const wEndX = hx + px * s * (T * 0.5 - 0.02),
          wEndZ = hz + pz * s * (T * 0.5 - 0.02);
        const wCol = topRailStyle === 'iron' ? 0x45415e : RAIL;
        b.add(
          cube,
          wCol,
          bar(wStartX, hy + 1.14, wStartZ, wEndX, hy + 1.14, wEndZ, 0.08, 0.08),
          'box',
          0.015,
        );
        b.add(
          cube,
          wCol,
          bar(wStartX, hy + 0.62, wStartZ, wEndX, hy + 0.62, wEndZ, 0.055, 0.055),
          'none',
        );
      }
    }
    for (let d = rungSpacing; d < len - 0.1; d += rungSpacing) {
      const x = fx + ux * d,
        y = yb + uy * d,
        z = fz + uz * d;
      b.add(
        cube,
        RUNG,
        bar(x - px * HW, y, z - pz * HW, x + px * HW, y, z + pz * HW, rungWidth, rungWidth),
        'none',
      );
    }
  }
}
