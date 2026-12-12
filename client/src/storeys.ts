// What only a map with storeys has: the visible edges and undersides of floor
// slabs, railings along drops, stair flights and ladders. Everything goes into
// the per-chunk prop batches (world.ts), so it costs no draw calls of its own.
import * as pc from 'playcanvas';
import { TILE, STOREY } from '../../shared/constants';
import { F, RAMP_DX, RAMP_DZ, isIndoor } from '../../shared/level';
import { box, cylinder, trs } from './geo';
import { type Batch, rgb, type V3 } from './gfx';
import { type Ctx, CHUNK, newGeo, quad, sideQuad, aabb, mul, mix3, SLAB_T } from './worldkit';
import { roadGrade } from './realism/gradient';
import { floorColors } from './ground';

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

export function buildStoreys(ctx: Ctx, batchFor: (x: number, z: number) => Batch): void {
  const { L, def, W, H } = ctx,
    { levels, WH, wall, look, base, top } = ctx.S;
  const floorBase = floorColors(ctx.theme);
  const inb = (x: number, z: number) => x >= 0 && z >= 0 && x < W && z < H;
  const coastal = def.id === 'ch6a' || def.id === 'ch6b';
  const pierEdgeC = rgb(PIER_EDGE),
    pierUnderC = rgb(PIER_UNDER);

  // ------------------------------------------------- slab edges and railings
  // A floor that ends in open air gets a kerb along the edge (the full slab thickness where the slab
  // hangs free) and a railing, except where the walk graph crosses the edge (the top of a stair or
  // ladder). Runs of edge cells are merged into long boxes, broken at chunk borders.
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
            kind = 0;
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
                  const hangs =
                    !wall[n - WH] &&
                    !isIndoor(look[n - WH]) &&
                    !(!out && wall[m - WH] && top[m - WH] >= yb - 0.01);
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
                  k = 1 + (hangs ? 1 : 0) + (rail ? 2 : 0) + (timber ? 4 : 0) + (broken ? 8 : 0);
                }
              }
            }
            if (start >= 0 && (k !== kind || i % CHUNK === 0)) {
              edge(
                start * T,
                i * T,
                (side > 0 ? j + 1 : j) * T,
                side,
                horiz,
                yb,
                (kind - 1) & 1,
                (kind - 1) & 2,
                ((kind - 1) & 4) !== 0,
                ((kind - 1) & 8) !== 0,
              );
              start = -1;
            }
            if (k && start < 0) {
              start = i;
              kind = k;
            }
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
      const c0 = e - side * 0.22,
        c1 = e + side * (hangs ? 0.06 : 0),
        y0 = hangs ? yb - SLAB_T - 0.015 : yb,
        y1 = broken ? yb + 0.22 : rail ? yb + 0.1 : yb - 0.015,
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
        rail ? y1 + t : y1,
      ); // (2.5 cm clear of the floor: 4 mm flickered; and of cornice lips)
      b.raw(solid, hull);
    }
    if (!rail) return;
    const cc = e - side * 0.11,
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
    const posts = [lo + 0.09];
    for (let a = lo + T; a < hi - 0.5; a += T) posts.push(a);
    posts.push(hi - 0.09);
    for (const a of posts)
      b.add(cube, timber ? PIER_UNDER : POST, at(a, yb + 0.62, 0.1, 1.04, 0.1), 'box', 0.018);
    b.add(
      cube,
      timber ? PIER_EDGE : RAIL,
      at((lo + hi) / 2, yb + 1.14, hi - lo, 0.1, 0.13),
      'box',
      0.02,
    );
    b.add(
      cube,
      timber ? PIER_EDGE : RAIL,
      at((lo + hi) / 2, yb + 0.62, hi - lo, 0.06, 0.06),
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
  /** ...and its underside shows (the test of the loop below). */
  const underAt = (x: number, z: number, lv: number): boolean => {
    const n = lv * WH + z * W + x;
    return inb(x, z) && slabAt(x, z, lv) && !wall[n - WH] && !isIndoor(look[n - WH]);
  };
  // The structure under it, so it reads as a deck overhead and not as a patch of dark sky: beams across it every
  // 4 m, and a deeper one along every edge where the slab ends in the open. Runs of tiles are one box each (broken
  // at chunk borders), with an ink hull; all of it hangs under the underside, inside the slab's own footprint.
  for (let lv = 1; lv < levels; lv++) {
    const yu = lv * STOREY - SLAB_T,
      beamC = mul(coastal && lv === 1 ? pierUnderC : underC, 0.8),
      edgeBeamC = mul(coastal && lv === 1 ? pierEdgeC : rgb(EDGE), 0.8),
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
              if (horiz) box(edgeBeamC, start * T, c0, i * T, c1, EDGE_BEAM);
              else box(edgeBeamC, c0, start * T, c1, i * T, EDGE_BEAM);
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
        if (!(def.floor[n] !== F.NONE || upWall) || wall[n - WH] || isIndoor(look[n - WH]))
          continue;
        const g = newGeo(),
          x0 = x * T,
          z0 = z * T,
          yu = yb - SLAB_T;
        const timberUnder =
          coastal && lv === 1 && (def.floor[n - WH] === F.WATER || def.floor[n] === F.SIDEWALK);
        quad(
          g,
          timberUnder ? pierUnderC : underC,
          [0, -1, 0],
          [x0, yu, z0, x0 + T, yu, z0, x0 + T, yu, z0 + T, x0, yu, z0 + T],
        );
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

  // ----------------------------------------------------------- stairs, ladders
  for (const r of def.ramps) {
    const dx = RAMP_DX[r.dir],
      dz = RAMP_DZ[r.dir],
      alongX = dx !== 0,
      sgn = alongX ? dx : dz,
      yb = r.lv * STOREY;
    const b = batchFor(((r.x0 + r.x1 + 1) / 2) * T, ((r.z0 + r.z1 + 1) / 2) * T);
    if (r.ladder) {
      ladder(b, (r.x0 + 0.5) * T, (r.z0 + 0.5) * T, dx, dz, yb);
      continue;
    }
    const cells = alongX ? r.x1 - r.x0 + 1 : r.z1 - r.z0 + 1,
      per = Math.max(3, Math.round(STOREY / cells / 0.2)),
      n = cells * per;
    const rise = STOREY / n,
      run = (cells * T) / n;
    // Low end of the flight along its axis, and its extent across.
    const low = (sgn > 0 ? (alongX ? r.x0 : r.z0) : (alongX ? r.x1 : r.z1) + 1) * T;
    const w0 = (alongX ? r.z0 : r.x0) * T,
      w1 = ((alongX ? r.z1 : r.x1) + 1) * T;
    const f = def.floor[r.lv * WH + r.z0 * W + r.x0],
      tread = mix3(floorBase(f === F.NONE ? F.CONCRETE : f), [1, 1, 1], 0.32),
      ink = rgb(INKY);
    if (f === F.ASPHALT && w1 - w0 > 4.7) {
      b.raw(roadGrade(low, cells * T, sgn, w0, w1, yb, alongX, 0x525260));
    } else {
      const g = newGeo();
      const put = (c: V3, a0: number, a1: number, y0: number, y1: number) =>
        alongX ? aabb(g, c, a0, y0, w0, a1, y1, w1) : aabb(g, c, w0, y0, a0, w1, y1, a1);
      for (let i = 0; i < n; i++) {
        // Each step is a block down to the floor, so the flight is solid; its top sits half a riser
        // either side of the ramp the walker actually follows.
        const a0 = low + sgn * i * run,
          y = yb + (i + 0.5) * rise;
        put(mul(tread, i % 2 ? 0.9 : 1), a0, a0 + sgn * run, yb, y);
        put(ink, a0 - sgn * 0.012, a0 + sgn * 0.045, y - 0.04, y + 0.012); // a dark nosing so every step reads (1.2 cm proud: at 5 mm it flickered from afar)
      }
      b.raw(g);
    }
    // Open sides get a stringer and a handrail (the foot of the flight stays open where you can step on from the side).
    for (const side of [-1, 1]) {
      const wc = side < 0 ? w0 + 0.075 : w1 - 0.075;
      let from = -1;
      for (let ci = 0; ci <= cells; ci++) {
        let open = false;
        if (ci < cells) {
          const along = sgn > 0 ? ci : cells - 1 - ci;
          const cx = alongX ? r.x0 + along : side < 0 ? r.x0 - 1 : r.x1 + 1,
            cz = alongX ? (side < 0 ? r.z0 - 1 : r.z1 + 1) : r.z0 + along;
          const nb = r.lv * WH + cz * W + cx;
          open = !inb(cx, cz) || (!wall[nb] && !(ci === 0 && L.walkable(nb) && !def.ramp[nb]));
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
          seg(from, 0.1, ci, 0.1, 0.13, 0.4, STRINGER);
          seg(from, 1.12, ci, 1.12, 0.1, 0.1, RAIL);
          for (let c = from; c <= ci; c++) {
            const q = Math.min(ci - 0.04, Math.max(from + 0.04, c));
            seg(q, 0.28, q, 1.1, 0.09, 0.09, POST, 0.016);
          }
          from = -1;
        }
      }
    }
  }

  /** A ladder leaning from the low edge of its tile up to the roof edge, with hoops to grab at the top. */
  function ladder(b: Batch, cx: number, cz: number, dx: number, dz: number, yb: number): void {
    const px = -dz,
      pz = dx,
      HW = 0.34; // across the ladder
    const fx = cx - dx * (T / 2 - 0.12),
      fz = cz - dz * (T / 2 - 0.12); // foot
    const hx = cx + dx * (T / 2 - 0.05),
      hz = cz + dz * (T / 2 - 0.05),
      hy = yb + STOREY; // head, at the edge it climbs to
    const len = Math.hypot(hx - fx, hy - yb, hz - fz),
      ux = (hx - fx) / len,
      uy = (hy - yb) / len,
      uz = (hz - fz) / len;
    for (const s of [-1, 1]) {
      const ox = px * HW * s,
        oz = pz * HW * s;
      b.add(cube, LADDER, bar(fx + ox, yb, fz + oz, hx + ox, hy, hz + oz, 0.1, 0.1), 'box', 0.022);
      // Hoop: up from the head, over onto the roof, and down.
      const tx = hx + dx * 0.6,
        tz = hz + dz * 0.6,
        ty = hy + 1.05;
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
    }
    for (let d = 0.3; d < len - 0.1; d += 0.3) {
      const x = fx + ux * d,
        y = yb + uy * d,
        z = fz + uz * d;
      b.add(
        cube,
        RUNG,
        bar(x - px * HW, y, z - pz * HW, x + px * HW, y, z + pz * HW, 0.07, 0.07),
        'none',
      );
    }
  }
}
