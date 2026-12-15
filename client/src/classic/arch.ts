// Architecture: wall faces (interior trim, exterior shopfronts, windows,
// cornices), door frames at floor changes, and ceilings. Built per chunk as
// three merged meshes (toon, flat/unlit, ink strokes) plus one ceiling mesh.
//
// Storeys: a wall column shows a face wherever the space beside it is open at that height, so each
// (cell, direction) yields a list of `Piece`s: one per storey band, with outdoor bands that have
// nothing between them joined into one tall facade. On a flat map that is exactly one piece per
// face, from the ground to the wall's top (or the ceiling indoors), as it always was. Maps with
// storeys also get the taller wall's face above a lower neighbour, flat roofs on wall tops that
// can be looked down on, and a roof over rooms with nothing built on them.
import { TILE, STOREY } from '../../../shared/constants';
import { F, WALL, hash2 } from '../../../shared/level';
import { toonMat, ceilMat, flatMat, inkLineMat, canvasTexture, rgb, type V3 } from './gfx';
import { type Ctx, newGeo, beam, quad, aabb, mul, mix3 } from '../worldkit';
import type { Geo } from '../geo';
import type { GlowSpot } from './atmo';
import { AREA_STYLES, BOX_PAINT, buildings } from '../areas';

import {
  type DoorTrim,
  structure,
  SCRAP_PAINT,
  NEON,
  SHOP_LIGHT,
  WINDOW_LIT,
  WINDOW_DARK,
  DIRS,
  WHITE,
  ceilingTexture,
  poly,
} from '../structure';
export { polyRoofTopY } from '../structure';
const T = TILE;
const WALL_COLOR: Record<number, number[]> = {
  [WALL.ROCK]: [0x7d6f73, 0x8a7a72, 0x6f6578],
  [WALL.HEDGE]: [0x3f8f5a, 0x4a9a62, 0x37804f],
  [WALL.FENCE]: [0x8f93a8, 0x9a9db0],
  // Scrap (chapter 5's breaker's yard): the rust between the shells; each shell's paint comes from SCRAP_PAINT.
  [WALL.SCRAP]: [0x8a5a44, 0x7d5a50, 0x94684a],
};
/** Tree lines (tall hedge walls): the trunk band and how high it goes, the canopy's greens, how many rows of crowns stand behind an edge. */
const TRUNK = 0x2f5a44,
  TRUNK_H = 2.5,
  CANOPY = [0x2f6f4a, 0x3a8056, 0x4a9a62];
/** A tree crown: a six-sided cone from a ring of radius `r` at `y0` to its tip at `y1`, darker at the foot; `cap` closes it underneath. */
function crown(
  g: Geo,
  cx: number,
  cz: number,
  y0: number,
  y1: number,
  r: number,
  c: V3,
  turn: number,
  cap: boolean,
): void {
  const o = g.pos.length / 3,
    lo = mul(c, 0.74),
    hi = mul(c, 1.12),
    slope = r / (y1 - y0),
    nl = Math.hypot(1, slope);
  for (let i = 0; i < 6; i++) {
    const a = turn + (i * Math.PI) / 3,
      ca = Math.cos(a),
      sa = Math.sin(a);
    g.pos.push(cx + ca * r, y0, cz + sa * r);
    g.nor.push(ca / nl, slope / nl, sa / nl);
    g.col.push(lo[0], lo[1], lo[2]);
  }
  g.pos.push(cx, y1, cz);
  g.nor.push(0, 1, 0);
  g.col.push(hi[0], hi[1], hi[2]);
  for (let i = 0; i < 6; i++) g.idx.push(o + 6, o + ((i + 1) % 6), o + i);
  if (!cap) return;
  const q = g.pos.length / 3,
    under = mul(c, 0.66);
  for (let i = 0; i < 6; i++) {
    g.pos.push(g.pos[(o + i) * 3], y0, g.pos[(o + i) * 3 + 2]);
    g.nor.push(0, -1, 0);
    g.col.push(under[0], under[1], under[2]);
  }
  for (let i = 1; i < 5; i++) g.idx.push(q, q + i, q + i + 1);
}

const trim: DoorTrim = ({ ink, floored, k, ox, ex, ez, a0, a1, th, yb, ylo, yhi, entrance }) => {
  const e = th + 0.005;
  for (const s of [-e, e]) {
    const yt = floored ? yhi - 0.022 : yhi; // under a floor, the top stroke stays below it
    if (ox) {
      beam(ink, ex + s, ylo, a0, ex + s, ylo, a1, 0.014);
      if (entrance) beam(ink, ex + s, yt, a0, ex + s, yt, a1, 0.02);
    } else {
      beam(ink, a0, ylo, ez + s, a1, ylo, ez + s, 0.014);
      if (entrance) beam(ink, a0, yt, ez + s, a1, yt, ez + s, 0.02);
    }
  }

  return (side, q0, q1) => {
    const qi = side < 0 ? q1 + 0.005 : q0 - 0.005;
    const yf = k ? yb + 0.017 : yb; // upstairs, the stroke's foot stays above the slab
    for (const s of [-e, e]) {
      if (ox) beam(ink, ex + s, yf, qi, ex + s, ylo, qi, 0.014);
      else beam(ink, qi, yf, ez + s, qi, ylo, ez + s, 0.014);
    }
  };
};

export function buildArchitecture(ctx: Ctx, glows: GlowSpot[]): void {
  const { def, W, night } = ctx;
  const {
    section,
    wall,
    segTop,
    segBase,
    levels,
    WH,
    look,
    multi,
    area,
    facadeOf,
    facades,
    roofs,
    isEnclosedIndoor,
    inb,
    dim,
    roomColor,
    facadeColor,
    forest,
    tree,
    woods,
    noShops,
    facadeFlags,
    pieces,
    sideHeight,
    isCh1,
    nearArch,
    FOREST_MIN,
    roofscape,
  } = structure(ctx, glows, buildings, { wall: WALL_COLOR, trim, canopy: CANOPY[0] });
  const ceilTex = canvasTexture(ceilingTexture, true, true);
  ctx.textures.push(ceilTex);

  ctx.chunks((cx0, cz0, cx1, cz1) => {
    const walls = newGeo(),
      flat = newGeo(),
      ink = newGeo(),
      ceil = newGeo();
    const { column, gable } = section(walls, flat, ink, ceil);
    for (let z = cz0; z < cz1; z++)
      for (let x = cx0; x < cx1; x++) {
        const c = z * W + x,
          c0 = c; // (c0: the faces below have a colour `c` of their own)
        if (!column(x, z, c, crowns)) continue;
        for (let di = 0; di < 4; di++)
          for (const piece of pieces(x, z, di)) {
            const [dx, dz] = DIRS[di];
            const yb = piece.y0,
              h = piece.y1 - yb,
              nf = piece.nf,
              kind = def.wallKind[piece.n],
              ground = piece.ground;
            // Behind a side door: everything below `cut` (from the stretch's base) is left out, cut off where it crosses.
            const cut = piece.cut ? piece.cut - yb : 0,
              plain = !!piece.plain;
            if (cut >= h - 1e-3) continue;
            const tx = -dz,
              tz = dx,
              n: V3 = [dx, 0, dz];
            const mx = (x + 0.5 + dx * 0.5) * T,
              mz = (z + 0.5 + dz * 0.5) * T;
            // Face-local frame: u along the wall (-1..1 m), y up from the stretch's base, o out of the wall.
            const P = (u: number, y: number, o: number) => [
              mx + tx * u + dx * o,
              yb + y,
              mz + tz * u + dz * o,
            ];
            const rect = (
              c: V3,
              u0: number,
              u1: number,
              y0: number,
              y1: number,
              o = 0,
              c2: V3 = c,
            ) => {
              if (y1 <= cut) return;
              if (y0 < cut) {
                c = mix3(c, c2, (cut - y0) / (y1 - y0));
                y0 = cut;
              }
              quad(
                walls,
                c,
                n,
                [...P(u1, y0, o), ...P(u0, y0, o), ...P(u0, y1, o), ...P(u1, y1, o)],
                c2,
              );
            };
            const lit = (c: V3, u0: number, u1: number, y0: number, y1: number, o = 0.03) => {
              if (y1 > cut) {
                y0 = Math.max(y0, cut);
                quad(flat, c, null, [
                  ...P(u1, y0, o),
                  ...P(u0, y0, o),
                  ...P(u0, y1, o),
                  ...P(u1, y1, o),
                ]);
              }
            };
            const lbox = (
              c: V3,
              u0: number,
              u1: number,
              y0: number,
              y1: number,
              o0: number,
              o1: number,
            ) => {
              if (y1 <= cut) return;
              const a = P(u0, Math.max(y0, cut), o0),
                b = P(u1, y1, o1);
              aabb(walls, c, a[0], a[1], a[2], b[0], b[1], b[2]);
            };
            // Ink strokes are beams with thickness: where this stretch stands on a slab or ends under one, keep them
            // inside it, or they show as stray lines on the ceiling below and the floor above. (Never on a flat map.)
            // Under one, 1.5 cm short of it: 2 mm was closer than the depth buffer resolves at range, and the
            // strokes flickered through the floor upstairs.
            const inkLo = yb > 0 ? 0.003 : -1e9,
              inkHi = multi && (piece.indoor || !piece.roof) ? h - 0.015 : 1e9;
            const line = (u0: number, y0: number, u1: number, y1: number, o = 0.02, t = 0.016) => {
              if (plain || (cut && Math.max(y0, y1) < cut)) return;
              if (cut) {
                y0 = Math.max(y0, cut);
                y1 = Math.max(y1, cut);
              }
              const a = P(u0, Math.min(Math.max(y0, inkLo + t), inkHi - t), o),
                b = P(u1, Math.min(Math.max(y1, inkLo + t), inkHi - t), o);
              beam(ink, a[0], a[1], a[2], b[0], b[1], b[2], t);
            };
            const frame = (
              u0: number,
              u1: number,
              y0: number,
              y1: number,
              o = 0.035,
              t = 0.018,
            ) => {
              line(u0, y0, u1, y0, o, t);
              line(u1, y0, u1, y1, o, t);
              line(u1, y1, u0, y1, o, t);
              line(u0, y1, u0, y0, o, t);
            };
            const y0 = nf === F.WATER ? -0.4 : 0;
            const hL = sideHeight(x - tx, z - tz, di, yb),
              hR = sideHeight(x + tx, z + tz, di, yb);
            // A stand of trees is one mass: no strokes where its clumps differ in height, only round its trunks at a corner.
            const trees =
              !piece.indoor &&
              kind === WALL.HEDGE &&
              forest[c0] === 1 &&
              (!ground || h > FOREST_MIN);
            if (trees) {
              if (ground) {
                if (hL === 0) line(-1, y0, -1, Math.min(h, TRUNK_H), 0, 0.022);
                if (hR === 0) line(1, y0, 1, Math.min(h, TRUNK_H), 0, 0.022);
                line(-1, 0.02, 1, 0.02, 0, 0.022);
              }
            } else {
              if (hL !== h) line(-1, y0, -1, h, 0, 0.022);
              if (hR !== h) line(1, y0, 1, h, 0, 0.022);
              line(-1, 0.02, 1, 0.02, 0, 0.022);
            }

            if (piece.indoor) {
              // ---- interior: skirting, darker dado with panel seams, rail, wall, shadowed crown. A named area (areas.ts)
              // brings its own colours: a wainscot, a rail (hazard-striped in a plant), a signage strip.
              const rn = Math.round(yb / STOREY) * WH + (z + dz) * W + x + dx,
                st = AREA_STYLES[area[rn]];
              const c = roomColor(rn),
                safe = nf === F.SAFE;
              const lo = st.wallLo !== undefined ? rgb(st.wallLo) : null;
              const trim =
                  st.rail !== undefined ? rgb(st.rail) : safe ? rgb(0xfff1c9) : mix3(c, WHITE, 0.5),
                skirt = mul(mix3(lo ?? c, rgb(0x2a2440), 0.6), 0.9);
              // Under a low wall (a flatcar's side, a hut) the bands close up: the rail becomes the wall's cap.
              const hd = Math.min(1.1, h - 0.16),
                ht = Math.min(1.26, h),
                crownY = h - ht > 0.9 ? h - 0.4 : h;
              lbox(skirt, -1, 1, 0, 0.2, 0, 0.045);
              if (lo) rect(mul(lo, 0.86), -1, 1, 0.2, hd, 0, lo);
              else rect(mul(c, 0.66), -1, 1, 0.2, hd, 0, mul(c, 0.74));
              rect(trim, -1, 1, hd, ht);
              if (st.hazard)
                for (let u = -0.95; u < 1; u += 0.5)
                  rect(rgb(0x2a2440), u, u + 0.22, hd + 0.015, ht - 0.015, 0.012);
              if (h > ht) rect(mul(c, 0.9), -1, 1, ht, crownY, 0, c);
              if (crownY < h) rect(mul(c, 0.7), -1, 1, crownY, h);
              // A midnight-blue frieze with gold stars marks the safe rooms.
              // Keep its top level across tile boundaries and clear of the
              // header on doors. The little facets share the wall batch.
              if (safe && !plain && st.strip === undefined && crownY >= 3.6 && cut < 2.76) {
                const night = rgb(0x29315d),
                  gold = rgb(0xffce68),
                  pearl = rgb(0xfff3d4);
                rect(mul(c, 0.69), -1, 1, 2.76, 3.56, 0.006);
                rect(gold, -1, 1, 2.82, 3.52, 0.012);
                rect(night, -1, 1, 2.87, 3.47, 0.018, rgb(0x495890));
                for (const sign of [-1, 1]) {
                  rect(gold, sign < 0 ? -1 : 0.27, sign < 0 ? -0.27 : 1, 3.15, 3.19, 0.024);
                  rect(
                    mul(night, 0.65),
                    sign < 0 ? -1 : 0.27,
                    sign < 0 ? -0.27 : 1,
                    3.1,
                    3.14,
                    0.024,
                  );
                }
                const star = (u: number, y: number, r: number, o: number, color: V3) =>
                  quad(walls, color, n, [
                    ...P(u + r, y, o),
                    ...P(u, y - r, o),
                    ...P(u - r, y, o),
                    ...P(u, y + r, o),
                  ]);
                star(0, 3.17, 0.244, 0.026, gold);
                star(0, 3.17, 0.134, 0.032, pearl);
                star(-0.54, 3.31, 0.063, 0.026, pearl);
                star(0.54, 3.01, 0.063, 0.026, pearl);
                // Routed panels below the handrail.
                if (!cut && !st.hazard) {
                  rect(mul(c, 0.44), -0.91, 0.91, 0.29, 1.02, 0.006);
                  rect(mul(c, 0.76), -0.86, 0.86, 0.33, 0.96, 0.012, mul(c, 0.6));
                  rect(mul(c, 0.9), -0.91, 0.91, 0.27, 0.3, 0.012);
                }
              }
              if (st.strip !== undefined && h > 3.4) {
                rect(rgb(st.strip), -1, 1, 2.72, 2.94, 0.012);
                line(-1, 2.72, 1, 2.72, 0.02, 0.008);
                line(-1, 2.94, 1, 2.94, 0.02, 0.008);
              }
              line(-1, 0.2, 1, 0.2, 0.05, 0.012);
              line(-1, hd, 1, hd, 0.012, 0.01);
              if (h > ht) line(-1, ht, 1, ht, 0.012, 0.01);
              if (crownY < h) line(-1, crownY, 1, crownY, 0.012, 0.01);
              line(-1, h, 1, h, 0, 0.022);
              line(-1, 0.2, -1, hd, 0.012, 0.009);
              if (nf === F.TILES && crownY > ht) line(-1, ht, -1, crownY, 0.012, 0.006); // tiled wards: seams run full height
              continue;
            }

            const fac =
              kind === WALL.BUILDING && facadeOf[piece.n] >= 0 ? facades[facadeOf[piece.n]] : null;
            const c =
              kind === WALL.BUILDING
                ? facadeColor(piece.n, x, z)
                : rgb(
                    WALL_COLOR[kind][
                      Math.floor(
                        hash2(Math.floor(x / 3) + 91, Math.floor(z / 3) + 17) *
                          WALL_COLOR[kind].length,
                      )
                    ],
                  );
            // Walls shade from dark at the ground to full colour at the top; a stretch that starts higher up picks the gradient up where it is.
            const shade0 = yb > 0 ? 0.72 + 0.28 * Math.min(1, yb / piece.y1) : 0.72;
            if (trees) {
              // ---- tree line: trunks in the gloom up to TRUNK_H, dark canopy above (the crowns stand in front of it and over it).
              const dark = woods[c0 * 2],
                leaf = mul(rgb(CANOPY[0]), 0.78 * dark);
              if (!ground) {
                rect(leaf, -1, 1, 0, h, 0, mul(leaf, 1.12));
                continue;
              }
              const trunk = mul(rgb(TRUNK), dark);
              rect(mul(trunk, 0.7), -1, 1, y0, TRUNK_H, 0, trunk);
              rect(mul(leaf, 0.9), -1, 1, TRUNK_H, h, 0, mul(leaf, 1.15));
              // Two or three boles a tile, and a ragged hem where the canopy comes down over them.
              for (let i = 0; i < 3; i++) {
                const k = hash2(x * 5 + i * 3 + di, z * 7 + i);
                if (i === 2 && k < 0.5) continue;
                const u = -0.9 + i * 0.62 + k * 0.3,
                  w = 0.12 + hash2(x + i, z * 3 + di) * 0.1;
                rect(mul(trunk, 0.5), u, u + w, y0, TRUNK_H, 0.012, mul(trunk, 0.62));
              }
              for (let i = 0; i < 4; i++) {
                const d = 0.15 + hash2(x * 3 + i, z * 5 + di * 7) * 0.45;
                rect(
                  mul(leaf, 0.9),
                  -1 + i * 0.5,
                  -0.5 + i * 0.5,
                  TRUNK_H - d,
                  TRUNK_H + 0.02,
                  0.014,
                );
              }
              continue;
            }
            if (kind !== WALL.BUILDING) {
              rect(mul(c, shade0), -1, 1, y0, h, 0, c);
              line(-1, h, 1, h, 0, 0.022);
              if (kind === WALL.FENCE) {
                // Chain-link: a diamond mesh of thin flat strips half a metre apart (in the wall mesh, a shade darker than
                // the panel: sharp up close, and too little contrast to shimmer far off), in a frame of ink: a post per tile,
                // a rail under the top and one at the foot. The strips run on from tile to tile.
                const lo = Math.max(0.1, cut),
                  hi = h - 0.1,
                  wire = mul(c, 0.58),
                  hw = 0.016;
                for (const sgn of [1, -1])
                  for (
                    let k = -1 - Math.ceil(hi * 2) / 2;
                    k <= 1 + Math.ceil(hi * 2) / 2;
                    k += 0.5
                  ) {
                    // u = k + sgn * y, kept to the tile.
                    const ya = Math.max(lo, sgn > 0 ? -1 - k : k - 1),
                      yz = Math.min(hi, sgn > 0 ? 1 - k : k + 1);
                    if (yz - ya < 0.05) continue;
                    const ua = k + sgn * ya,
                      uz = k + sgn * yz;
                    poly(
                      walls,
                      [
                        P(ua - hw, ya + sgn * hw, 0.012),
                        P(ua + hw, ya - sgn * hw, 0.012),
                        P(uz + hw, yz - sgn * hw, 0.012),
                        P(uz - hw, yz + sgn * hw, 0.012),
                      ],
                      n,
                      wire,
                    );
                  }
                line(-1, h - 0.1, 1, h - 0.1, 0.03, 0.014);
                line(-1, 0.1, 1, 0.1, 0.03, 0.01);
                line(-1, 0, -1, h, 0.03, 0.03);
              } else if (kind === WALL.HEDGE) {
                rect(mul(c, 1.18), -1, 1, h - 0.5, h, 0.012);
                // A darker sprig on half the faces, kept inside the face: on a short face (a low hedge, or the step
                // where one hedge stands above another) it would otherwise poke out of the top as a floating box.
                const sprigTop = Math.min(h, 1.5 + hash2(z, x) * (h - 2.4));
                if (hash2(x * 3 + di, z * 7) < 0.5 && sprigTop > 0.6)
                  rect(
                    mul(c, 0.82),
                    -0.7 + hash2(x, z + di) * 0.8,
                    0.1 + hash2(x + di, z) * 0.8,
                    0.5,
                    sprigTop,
                    0.012,
                  );
              } else if (kind === WALL.SCRAP) {
                // Crushed car shells stacked flat, one to a tile and about 1.15 m to a layer, each its own paint: a squashed
                // strip of window, a dark wheel arch at one end or the other, a chrome bumper line, ink between the layers.
                const LH = 1.15;
                for (let k = 0, ya = Math.max(y0, 0); ya < h - 0.05; k++, ya += LH) {
                  const yz = Math.min(h, ya + LH),
                    r = hash2(x * 7 + k * 13 + di, z * 5 + k * 3),
                    r2 = hash2(z * 11 + k, x * 3 + di * 7 + k);
                  const paint = mul(
                      rgb(SCRAP_PAINT[Math.floor(r * SCRAP_PAINT.length) % SCRAP_PAINT.length]),
                      0.8 + r2 * 0.25,
                    ),
                    lh = yz - ya;
                  rect(mul(paint, 0.82), -0.96, 0.96, ya + 0.05, yz - 0.04, 0.012, paint);
                  if (lh > 0.7) {
                    rect(
                      mul(rgb(0x35506e), 0.9),
                      -0.6 + r2 * 0.2,
                      0.55 + r * 0.15,
                      ya + lh * 0.56,
                      ya + lh * 0.8,
                      0.02,
                    );
                    const wx = r > 0.5 ? 0.42 : -0.78;
                    rect(rgb(0x2b2540), wx, wx + 0.36, ya + 0.05, ya + lh * 0.36, 0.02);
                    rect(rgb(0xc9cfe0), -0.96, 0.96, ya + lh * 0.4, ya + lh * 0.45, 0.02);
                  }
                  line(-1, yz, 1, yz, 0.022, 0.02);
                }
                line(-1, 0, -1, h, 0.022, 0.02);
              } else {
                // Rock: inside Ch1 viaduct tunnels/underpasses (e.g. Towpath Arch `a3_37`–`39`), emit level ashlar masonry courses
                // instead of stepped per-2-tile rock strata stripes!
                const rK = Math.min(levels - 1, Math.max(0, Math.round(yb / STOREY)));
                const rAdjX = x + dx,
                  rAdjZ = z + dz;
                const rAdjN = inb(rAdjX, rAdjZ) ? rK * WH + rAdjZ * W + rAdjX : -1;
                const rAdjSt = rAdjN >= 0 ? AREA_STYLES[area[rAdjN]].name : '';
                const rTunnel =
                  isCh1 &&
                  rAdjN >= 0 &&
                  (rAdjSt === 'underpass' ||
                    (rK + 1 < levels &&
                      (wall[rAdjN + WH] === 1 || def.floor[rAdjN + WH] !== F.NONE)));
                if (rTunnel) {
                  // Offset 12 mm proud of base WALL.ROCK quad so tunnel masonry NEVER z-fights (`a4_50`, `51`)!
                  const tunC = mul(rgb(0x5a5870), 0.78);
                  rect(mul(tunC, 0.56), -1, 1, y0, 0.85, 0.012);
                  rect(tunC, -1, 1, 0.85, h, 0.012, mul(tunC, 0.88));
                  line(-1, 0.85, 1, 0.85, 0.024, 0.014);
                  for (let ty = 1.45; ty < h - 0.25; ty += 0.65) line(-1, ty, 1, ty, 0.022, 0.009);
                } else {
                  // Rock: two strata bands so cliffs are not a flat gradient.
                  const s1 = h * (0.3 + hash2(Math.floor(x / 2), Math.floor(z / 2)) * 0.15),
                    s2 = h * 0.68;
                  rect(mul(c, 0.62), -1, 1, s1, s1 + 0.3, 0.012);
                  rect(mul(c, 1.12), -1, 1, s2, s2 + 0.22, 0.012);
                }
              }
              continue;
            }

            // ---- building exterior.
            const kFace = Math.min(levels - 1, Math.max(0, Math.round(yb / STOREY)));
            const adjX = x + dx,
              adjZ = z + dz;
            const adjN = inb(adjX, adjZ) ? kFace * WH + adjZ * W + adjX : -1;
            const adjStyle = adjN >= 0 ? AREA_STYLES[area[adjN]].name : '';
            // Detect underpass / viaduct tunnel walls (e.g. Rail Underpass & Freight Spur) so residential doors/windows NEVER appear inside tunnels!
            const inTunnel =
              adjN >= 0 &&
              (adjStyle === 'underpass' ||
                (kFace + 1 < levels &&
                  !isEnclosedIndoor(adjN) &&
                  (wall[adjN + WH] === 1 || def.floor[adjN + WH] !== F.NONE)));
            if (inTunnel) {
              // Dark weathered masonry tunnel lining with ashlar course joints & concrete crash plinth
              const tunC = mul(rgb(0x5a5870), 0.78);
              rect(mul(tunC, 0.56), -1, 1, y0, 0.85);
              rect(tunC, -1, 1, 0.85, h, 0, mul(tunC, 0.88));
              line(-1, 0.85, 1, 0.85, 0.016, 0.014);
              for (let ty = 1.45; ty < h - 0.25; ty += 0.65) line(-1, ty, 1, ty, 0.012, 0.009);
              if ((x + z) % 2 === 0) lbox(mul(tunC, 0.76), -1.0, -0.82, 0.85, h - 0.08, 0, 0.07);
              continue;
            }
            const inNarrowAlley =
              isCh1 &&
              ground &&
              adjN >= 0 &&
              (adjStyle === 'alley' ||
                ((nf === F.CONCRETE || nf === F.SIDEWALK || nf === F.ASPHALT) &&
                  ((inb(x + dx * 2, z + dz * 2) &&
                    wall[kFace * WH + (z + dz * 2) * W + (x + dx * 2)] === 1) ||
                    (inb(x + dx * 3, z + dz * 3) &&
                      wall[kFace * WH + (z + dz * 3) * W + (x + dx * 3)] === 1) ||
                    (inb(x + dx * 4, z + dz * 4) &&
                      wall[kFace * WH + (z + dz * 4) * W + (x + dx * 4)] === 1) ||
                    (nf !== F.ASPHALT &&
                      inb(x + dx * 5, z + dz * 5) &&
                      wall[kFace * WH + (z + dz * 5) * W + (x + dx * 5)] === 1))));
            const nearWater =
              nf === F.WATER ||
              (inb(x + dx * 2, z + dz * 2) &&
                look[kFace * WH + (z + dz * 2) * W + (x + dx * 2)] === F.WATER) ||
              (inb(x + dx * 3, z + dz * 3) &&
                look[kFace * WH + (z + dz * 3) * W + (x + dx * 3)] === F.WATER);
            const street =
              ground &&
              !inNarrowAlley &&
              (nf === F.ASPHALT ||
                nf === F.SIDEWALK ||
                (isCh1 && (nf === F.CONCRETE || nf === F.WOOD)));
            // A building with a look of its own (areas.ts) keeps one upper window style & colour, while Ch1 long
            // ground-floor facades vary per 5-tile (10 m) shop bay so 60 m blocks never become 30-bay cyan clone strips!
            const bx = fac ? fac.sx : Math.floor(x / 3),
              bz = fac ? fac.sz : Math.floor(z / 3),
              along = (x * Math.abs(tx) + z * Math.abs(tz)) % 3;
            const bayIdx = isCh1 ? Math.floor((x * Math.abs(tx) + z * Math.abs(tz)) / 5) : 0;
            const sBx = isCh1 && fac ? bx * 13 + bayIdx * 7 : bx;
            const sBz = isCh1 && fac ? bz * 11 + bayIdx * 5 : bz;
            const shopK = hash2(sBx * 3 + di, sBz * 5 + 7),
              shop =
                street &&
                !nearWater &&
                h >= (isCh1 ? 4.2 : 6.5) &&
                shopK < (isCh1 ? 0.64 : 0.6) &&
                !noShops &&
                !fac?.plain &&
                !fac?.logs;
            if (fac?.boxes) {
              // ---- steel boxes (areas.ts `Facade.boxes`): shipping containers stacked in tiers, or coupled boxcars. Each
              // box its own paint; its long sides ribbed between corner posts, its ends a pair of doors with lock bars.
              const cars = fac.boxes === 'cars',
                LEN = cars ? 5 : 6,
                ox = fac.ox ?? 0,
                oz = fac.oz ?? 0,
                a = fac.alongX ? x - ox : z - oz,
                lane = fac.alongX ? z - oz : x - ox,
                side = fac.alongX ? tx !== 0 : tz !== 0,
                fwd = fac.alongX ? tx : tz, // (+1: the boxes' own direction runs with u)
                bi = Math.floor(a / LEN),
                pos = a - bi * LEN;
              const base = segBase[piece.n],
                total = segTop[piece.n] - base,
                foot = cars ? 0.6 : 0,
                tiers = cars ? 1 : Math.max(1, Math.round(total / 2.6)),
                th = cars ? total - foot : Math.min(2.6, total / tiers);
              if (cars && ground) {
                // The underframe, and a bogie's two wheels under each end of a car.
                rect(rgb(0x2b2540), -1, 1, y0, foot + 0.02);
                if (side && (pos === 0 || pos === LEN - 1))
                  for (const u of [-0.5, 0.5])
                    rect(rgb(0x54506e), u - 0.3, u + 0.3, 0.02, 0.52, 0.02);
              }
              for (let t = 0; t <= tiers; t++) {
                // (Past the last tier: what is left of the wall, the top box's roof rail.)
                const ya = Math.max(0, base + foot + t * th - yb),
                  yz = Math.min(h, t < tiers ? base + foot + (t + 1) * th - yb : h);
                if (yz - ya < 0.02) continue;
                const k1 = hash2(bi * 7 + t * 13 + ox, lane * 5 + t * 3 + oz),
                  k2 = hash2(lane * 11 + t + oz, bi * 3 + t * 7 + ox),
                  paint = mul(
                    rgb(BOX_PAINT[Math.floor(k1 * BOX_PAINT.length) % BOX_PAINT.length]),
                    0.86 + k2 * 0.2,
                  );
                if (t === tiers) {
                  rect(mul(paint, 0.55), -1, 1, ya, yz);
                  continue;
                }
                rect(mul(paint, 0.76), -1, 1, ya, yz, 0, paint);
                rect(mul(paint, 0.45), -1, 1, ya, ya + 0.1, 0.014);
                rect(mul(paint, 0.6), -1, 1, yz - 0.12, yz, 0.014);
                line(-1, yz, 1, yz, 0.02, 0.016);
                if (!side) {
                  // A box's end: two door leaves, four lock bars, a tally plate.
                  for (const u of [-0.62, -0.26, 0.26, 0.62])
                    rect(mul(paint, 1.25), u - 0.03, u + 0.03, ya + 0.16, yz - 0.18, 0.016);
                  rect(
                    mul(paint, 0.5),
                    -0.9,
                    0.9,
                    ya + (yz - ya) * 0.42,
                    ya + (yz - ya) * 0.42 + 0.06,
                    0.018,
                  );
                  rect(rgb(0xfff1c9), 0.34, 0.56, yz - 0.62, yz - 0.4, 0.02);
                  line(0, ya + 0.1, 0, yz - 0.12, 0.02, 0.012);
                  line(-1, ya, -1, yz, 0.02, 0.014);
                  continue;
                }
                for (let u = -0.8; u < 0.9; u += 0.4)
                  rect(mul(paint, 0.84), u - 0.07, u + 0.07, ya + 0.1, yz - 0.12, 0.012);
                // Corner posts where one box ends and the next begins.
                if (pos === 0) {
                  rect(mul(paint, 0.6), -fwd - 0.1, -fwd + 0.1, ya, yz, 0.016);
                  line(-fwd, ya, -fwd, yz, 0.022, 0.016);
                }
                if (pos === LEN - 1) rect(mul(paint, 0.6), fwd - 0.1, fwd + 0.1, ya, yz, 0.016);
                if (cars && pos === 2) {
                  // A boxcar's sliding door, on its rail.
                  rect(mul(paint, 0.7), -0.8, 0.8, ya + 0.1, yz - 0.3, 0.02, mul(paint, 0.9));
                  frame(-0.8, 0.8, ya + 0.1, yz - 0.3, 0.024, 0.014);
                  rect(rgb(0x2b2540), -1, 1, yz - 0.3, yz - 0.24, 0.022);
                  rect(rgb(0xc9cfe0), 0.5, 0.58, ya + 0.9, ya + 1.3, 0.026);
                }
              }
              line(-1, h, 1, h, 0, 0.022);
              continue;
            }
            if (fac?.logs) {
              // ---- log walls: a dark sill log, a stroke between every two logs, a plate log under the eaves, a small window.
              rect(mul(c, 0.5), -1, 1, y0, 0.3);
              rect(mul(c, ground ? 0.74 : shade0), -1, 1, ground ? 0.3 : 0, h, 0, c);
              for (let y = ground ? 0.3 : 0.45; y < h - 0.2; y += 0.45)
                line(-1, y, 1, y, 0.012, 0.009);
              if (piece.roof) {
                rect(mul(c, 0.62), -1, 1, h - 0.22, h, 0.012);
                line(-1, h, 1, h, 0, 0.022);
              }
              if (ground && h >= 2.6 && along === 1 && hash2(bx * 5 + di + x, bz * 3 + z) < 0.6) {
                lit(rgb(WINDOW_DARK), -0.42, 0.42, 1.3, 2.2);
                lit(rgb(0x3d3670), -0.42, 0.42, 1.8, 2.2, 0.034);
                frame(-0.42, 0.42, 1.3, 2.2);
                line(0, 1.3, 0, 2.2, 0.035, 0.01);
                lbox(mul(c, 0.6), -0.52, 0.52, 1.2, 1.3, 0, 0.08);
              }
              continue;
            }
            const accent = rgb(NEON[Math.floor(hash2(bx + 5, bz + di * 3) * NEON.length)]);
            if (ground) {
              const plinthH = isCh1 ? 0.56 : 0.35;
              rect(mul(c, 0.5), -1, 1, y0, plinthH);
              rect(mul(c, 0.72), -1, 1, plinthH, h, 0, c);
              if (isCh1) lbox(mix3(c, WHITE, 0.18), -1, 1, plinthH - 0.06, plinthH + 0.03, 0, 0.05);
              line(-1, plinthH, 1, plinthH, isCh1 ? 0.055 : 0.012, 0.01);
            } else rect(mul(c, shade0), -1, 1, 0, h, 0, c);
            if (!piece.roof) {
              /* the top meets a floor above: no roofline */
            } else if (h >= 2.5) {
              // Cornice: a lighter lip along the roofline, mitred past the ends of the run.
              const top = mix3(c, WHITE, 0.3);
              // Its top stands 6-15 mm proud of the roof: level with it, the lip (and its mitred ends) overlapped the
              // roof of a neighbour of the same height and flickered. Under a floor over the open side (a walkway
              // along the facade) it stops 1.5 cm short of that floor instead.
              const ky = Math.round((yb + h) / STOREY),
                ax = x + dx,
                az = z + dz;
              const deckAtKy = (tx0: number, tz0: number) =>
                inb(tx0, tz0) && def.floor[ky * WH + tz0 * W + tx0] !== F.NONE;
              const atStorey = Math.abs(yb + h - ky * STOREY) < 1e-3 && ky < levels;
              const deckAtop = atStorey && deckAtKy(x, z);
              const floored =
                deckAtop ||
                (atStorey &&
                  (deckAtKy(ax, az) ||
                    deckAtKy(ax + tx, az + tz) ||
                    deckAtKy(ax - tx, az - tz) ||
                    deckAtKy(x + tx, z + tz) ||
                    deckAtKy(x - tx, z - tz)));
              // (Each wall direction a few mm apart, so two lips meeting at an outside corner don't share a top.)
              // Skip proud cornice lip & y = h ink stroke when a walkable deck/balcony rests directly on or alongside this wall top
              // (prevents black floor seam lines across Tony's fire escape & pink cornice stubs poking into Lather 2F catwalk!).
              const dl = di * 0.003;
              if (!floored) {
                lbox(
                  top,
                  hL !== h ? -1.14 : -1,
                  hR !== h ? 1.14 : 1,
                  h - 0.42 - dl,
                  h + 0.006 + dl,
                  0,
                  0.14,
                );
                rect(mul(c, 0.6), -1, 1, h - 0.72, h - 0.6, 0.012);
                line(-1, h, 1, h, 0.14, 0.022);
                line(-1, h - 0.42, 1, h - 0.42, 0.14, 0.014);
              } else {
                rect(mul(c, 0.62), -1, 1, h - 0.36, h - 0.18, 0.012);
              }
            } else {
              // A low wall (a parapet, a flatcar's side, a yard wall): a coping stone in place of the cornice.
              if (h >= 0.6)
                lbox(mix3(c, WHITE, 0.3), -1, 1, h - 0.14, h + 0.006 + di * 0.003, 0, 0.06);
              line(-1, h, 1, h, h >= 0.6 ? 0.06 : 0, 0.022);
            }
            if (
              !fac &&
              hR !== 0 &&
              hash2(bx * 7 + 1, bz * 3 + di) < 0.55 &&
              Math.floor((x + tx) / 3) + Math.floor((z + tz) / 3) !== bx + bz &&
              h > 4
            ) {
              lbox(mul(c, 0.42), 0.9, 1.0, 0, h - 0.42, 0, 0.1); // drainpipe where two buildings meet
            }

            // One bare face (areas.ts `Facade.blank`): no windows, no back door.
            if (fac?.blank) continue;
            const fBits = facadeFlags[piece.n];
            // Classical stone pilasters on civic grid facades (`b.facadeStyle(..., { pilasters: true })`).
            if ((fBits & 2) !== 0 && h >= 3.5 && (x * Math.abs(tx) + z * Math.abs(tz)) % 2 === 0) {
              const pCol = mix3(c, WHITE, 0.22);
              if (ground) lbox(pCol, -0.98, -0.64, 0.35, 0.82, 0, 0.13);
              lbox(pCol, -0.95, -0.67, ground ? 0.82 : 0.02, h - 0.78, 0, 0.1);
              lbox(pCol, -1.0, -0.62, h - 0.78, h - 0.48, 0, 0.14);
              line(-0.95, ground ? 0.35 : 0.02, -0.95, h - 0.48, 0.115, 0.011);
              line(-0.67, ground ? 0.35 : 0.02, -0.67, h - 0.48, 0.115, 0.011);
            }
            // Varied industrial / warehouse skyline: explicit `industrial: true`, OR long dark `plain: true` flat-roofed runs
            // (e.g. far-bank harbor warehouses) — breaks up 200 m monotone residential window ribbons into stepped warehouse bays!
            const lum = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
            const longDarkPlain =
              !!fac?.plain &&
              h >= 5.0 &&
              lum < 0.42 &&
              facadeOf[piece.n] >= 0 &&
              inb(x + tx * 2, z + tz * 2) &&
              inb(x - tx * 2, z - tz * 2) &&
              facadeOf[Math.round(yb / STOREY) * WH + (z + tz * 2) * W + (x + tx * 2)] ===
                facadeOf[piece.n] &&
              facadeOf[Math.round(yb / STOREY) * WH + (z - tz * 2) * W + (x - tx * 2)] ===
                facadeOf[piece.n];
            if (((fBits & 1) !== 0 || longDarkPlain) && h >= 4.2) {
              const coord = x * Math.abs(tx) + z * Math.abs(tz);
              const ortho = x * Math.abs(dx) + z * Math.abs(dz);
              const sec = Math.floor(coord / 6);
              const pos = ((coord % 6) + 6) % 6;
              const secKind = Math.floor(hash2(sec * 7 + di * 3, ortho * 5 + 17) * 3);
              // Concrete dado plinth + structural pier pilaster between 12 m warehouse sections
              if (ground) {
                rect(mul(c, 0.62), -1, 1, 0.35, 1.35, 0.012);
                line(-1, 1.35, 1, 1.35, 0.018, 0.012);
              }
              if (pos === 0) {
                lbox(mix3(c, WHITE, 0.16), -1.0, -0.74, ground ? 0.35 : 0.02, h - 0.44, 0, 0.11);
                line(-0.74, ground ? 0.35 : 0.02, -0.74, h - 0.44, 0.115, 0.012);
              }
              if (secKind === 0) {
                // Warehouse bay A: high multi-pane clerestory ribbon + ground-level corrugated roller shutter
                if (pos >= 1 && pos <= 4) {
                  const wy0 = h - 1.92,
                    wy1 = h - 1.02;
                  const on = hash2(sec * 13 + pos * 5 + di, ortho * 7 + 3) < 0.22 * night;
                  lit(rgb(on ? 0xffe2a0 : WINDOW_DARK), -0.86, 0.86, wy0, wy1);
                  if (!on) lit(rgb(0x3a3660), -0.86, 0.86, wy0 + 0.5, wy1, 0.034);
                  frame(-0.86, 0.86, wy0, wy1);
                  line(0, wy0, 0, wy1, 0.035, 0.012);
                  lbox(mix3(c, WHITE, 0.2), -0.92, 0.92, wy0 - 0.09, wy0, 0, 0.07);
                }
                if (ground && nf !== F.WATER && (pos === 2 || pos === 3)) {
                  rect(mul(c, 0.42), -0.88, 0.88, 0.06, 2.85, 0.02);
                  for (let sy = 0.42; sy < 2.8; sy += 0.36) line(-0.86, sy, 0.86, sy, 0.032, 0.009);
                  frame(-0.88, 0.88, 0.06, 2.85, 0.036, 0.012);
                }
              } else if (secKind === 1) {
                // Warehouse bay B: tall industrial factory sash windows on alternating tiles + horizontal steel girt
                rect(mul(c, 0.72), -1, 1, h * 0.48, h * 0.48 + 0.14, 0.014);
                if (pos === 1 || pos === 4) {
                  const wy0 = Math.max(2.1, h - 3.6),
                    wy1 = h - 1.15;
                  if (wy1 - wy0 >= 1.1) {
                    const on = hash2(sec * 11 + pos * 7 + di, ortho * 3 + 29) < 0.18 * night;
                    lit(rgb(on ? 0xffd480 : WINDOW_DARK), -0.68, 0.68, wy0, wy1);
                    if (!on) lit(rgb(0x3a3660), -0.68, 0.68, wy0 + (wy1 - wy0) * 0.55, wy1, 0.034);
                    frame(-0.68, 0.68, wy0, wy1);
                    line(0, wy0, 0, wy1, 0.035, 0.012);
                    line(-0.68, (wy0 + wy1) * 0.5, 0.68, (wy0 + wy1) * 0.5, 0.035, 0.012);
                    lbox(mix3(c, WHITE, 0.2), -0.76, 0.76, wy0 - 0.1, wy0, 0, 0.08);
                  }
                }
              } else {
                // Warehouse bay C: solid corrugated metal siding + high exhaust louver vent
                for (let ry = ground ? 1.8 : 0.6; ry < h - 0.85; ry += 0.65)
                  rect(mul(c, 0.84), -1, 1, ry, ry + 0.08, 0.012);
                if (pos === 2 || pos === 3) {
                  rect(mul(c, 0.38), -0.65, 0.65, h - 2.1, h - 1.2, 0.018);
                  for (let ly = h - 1.95; ly < h - 1.25; ly += 0.18)
                    line(-0.6, ly, 0.6, ly, 0.025, 0.01);
                  frame(-0.65, 0.65, h - 2.1, h - 1.2, 0.026, 0.015);
                }
              }
              // Varied stepped warehouse parapet silhouette along the roofline (strictly non-coplanar with wall & roof!)
              if (piece.roof && h >= 5.0 && secKind !== 2 && pos >= 1 && pos <= 4) {
                const stepH = secKind === 0 ? 1.1 : 0.62;
                lbox(mul(c, 0.82), -0.96, 0.96, h + 0.02, h + stepH, -0.34, -0.02);
                lbox(mix3(c, WHITE, 0.25), -0.98, 0.98, h + stepH, h + stepH + 0.12, -0.38, 0.02);
                line(-0.98, h + stepH + 0.12, 0.98, h + stepH + 0.12, 0.025, 0.018);
              }
              continue;
            }
            let firstRow = 2.7;
            if (shop) {
              firstRow = 4.1;
              const bayAccent = isCh1
                ? rgb(NEON[Math.floor(hash2(sBx + 5, sBz + di * 3) * NEON.length)])
                : accent;
              // On Ch1 at 3:20 a.m., ~28% of shop bays are closed with corrugated steel roll-down security shutters (breaks clone monotony!)
              const closedShutter = isCh1 && shopK >= 0.46;
              const glass =
                shopK < 0.42
                  ? dim(rgb(SHOP_LIGHT[Math.floor(hash2(sBx, sBz + di) * SHOP_LIGHT.length)]))
                  : rgb(0x3a3466);
              if (closedShutter) {
                // Pulled-down corrugated security shutter + dark painted fascia sign
                rect(mul(c, 0.42), -0.86, 0.86, 0.06, 2.68, 0.022);
                for (let sy = 0.36; sy < 2.64; sy += 0.28) line(-0.84, sy, 0.84, sy, 0.032, 0.009);
                frame(-0.86, 0.86, 0.06, 2.68, 0.035, 0.014);
                lbox(mul(c, 0.32), -0.92, 0.92, 2.68, 2.95, 0, 0.16);
              } else if (along === 1 && hash2(sBx + di, sBz) < 0.5) {
                // Shop door with a lit transom.
                lit(rgb(0x241d3d), -0.55, 0.55, 0.05, 2.25);
                lit(glass, -0.55, 0.55, 2.3, 2.6);
                lit(mul(glass, 0.8), -0.4, 0.4, 1.1, 2.05, 0.04);
                frame(-0.55, 0.55, 0.05, 2.6);
                line(-0.55, 2.27, 0.55, 2.27, 0.035, 0.014);
              } else {
                lit(glass, -0.82, 0.82, 0.6, 2.5);
                lit(mul(glass, 0.82), -0.82, 0.82, 0.6, 0.95, 0.035);
                frame(-0.82, 0.82, 0.6, 2.5);
                line(0, 0.6, 0, 2.5, 0.035, 0.012);
                lbox(mix3(c, WHITE, 0.25), -0.9, 0.9, 0.5, 0.6, 0, 0.09);
                if (!cut && shopK < 0.42 && along === 0 && night > 0.3)
                  glows.push({
                    x: P(0, 1.6, 0.3)[0],
                    y: yb + 1.6,
                    z: P(0, 1.6, 0.3)[2],
                    size: 1.7,
                    color: 0xffe2a0,
                    k: 0.35,
                  });
              }
              // Fascia band, then a striped awning on open shops (not cloned across closed shutters, and suppressed near tunnel arch piers `a3_36`!).
              const archBlock =
                nearArch[z * W + x] === 1 || (inb(adjX, adjZ) && nearArch[adjZ * W + adjX] === 1);
              rect(mul(c, 0.45), -1, 1, 3.0, 3.55, 0.012);
              line(-1, 3.55, 1, 3.55, 0.02, 0.012);
              if (!closedShutter && !archBlock && shopK < 0.38 && !cut) {
                const out = 0.85,
                  ya = 3.0,
                  ybA = 2.68,
                  up: V3 = [dx * 0.35, 0.94, dz * 0.35];
                for (let sIdx = 0; sIdx < 2; sIdx++) {
                  const u0 = sIdx - 1,
                    u1 = sIdx,
                    colA = sIdx ? rgb(0xfff1e0) : bayAccent;
                  quad(walls, colA, up, [
                    ...P(u1, ybA, out),
                    ...P(u0, ybA, out),
                    ...P(u0, ya, 0.02),
                    ...P(u1, ya, 0.02),
                  ]);
                  quad(
                    walls,
                    mul(colA, 0.7),
                    [0, -1, 0],
                    [
                      ...P(u0, ybA, out),
                      ...P(u1, ybA, out),
                      ...P(u1, ya, 0.02),
                      ...P(u0, ya, 0.02),
                    ],
                  );
                  rect(mul(colA, 0.9), u0, u1, ybA - 0.2, ybA, out);
                }
                // Bolted dark-iron wall-mount header bar + solid side gusset cheeks + support brackets so awnings never float
                lbox(rgb(0x28253a), -1, 1, ya - 0.05, ya + 0.07, 0, 0.08);
                if (along === 0 || hL !== h) {
                  lbox(rgb(0x28253a), -0.96, -0.88, ybA - 0.28, ybA + 0.02, 0, out * 0.85);
                  poly(
                    walls,
                    [P(-0.98, ya, 0.02), P(-0.98, ybA, 0.02), P(-0.98, ybA, out)],
                    [-tx, 0, -tz],
                    mul(bayAccent, 0.74),
                  );
                }
                if (along === 2 || hR !== h) {
                  lbox(rgb(0x28253a), 0.88, 0.96, ybA - 0.28, ybA + 0.02, 0, out * 0.85);
                  poly(
                    walls,
                    [P(0.98, ya, 0.02), P(0.98, ybA, out), P(0.98, ybA, 0.02)],
                    [tx, 0, tz],
                    mul(bayAccent, 0.74),
                  );
                }
                line(-1, ybA - 0.2, 1, ybA - 0.2, out, 0.016);
                line(-1, ybA, 1, ybA, out, 0.012);
                if (hL !== h || Math.floor((x - tx) / 3) + Math.floor((z - tz) / 3) !== bx + bz)
                  line(-1, ya, -1, ybA, out / 2, 0.012);
              }
              if (!closedShutter && along === 1) {
                // Small neon sign: a few glowing "letter" bars on a dark board.
                const colN = dim(
                  rgb(NEON[Math.floor(hash2(sBx * 3 + di, sBz + 9) * NEON.length)]),
                  0.45,
                );
                lit(rgb(0x1d1733), -0.78, 0.78, 3.08, 3.48, 0.05);
                for (let i = 0, u = -0.66; i < 5 && u < 0.6; i++) {
                  const wd = 0.14 + hash2(sBx + i, sBz * 3 + di) * 0.2;
                  lit(colN, u, Math.min(0.68, u + wd), 3.15, 3.41, 0.07);
                  u += wd + 0.07;
                }
                const gp = P(0, 3.28, 0.25);
                if (!cut)
                  glows.push({
                    x: gp[0],
                    y: gp[1],
                    z: gp[2],
                    size: 1.5,
                    color: NEON[Math.floor(hash2(sBx * 3 + di, sBz + 9) * NEON.length)],
                    k: 0.6,
                  });
              }
            } else if (ground && isCh1 && inNarrowAlley && h >= 3.8 && nf !== F.WATER && !cut) {
              // Authentic narrow back-alley walls: grimy brick pilasters, recessed steel service doors, basement grilles & exhaust louvers (no mall glass!)
              const aSeed = hash2(bx * 7 + di * 5 + x, bz * 11 + z);
              if (along === 0) {
                lbox(mul(c, 0.8), -1.0, -0.78, 0.56, Math.min(h - 0.44, 3.6), 0, 0.09);
                line(-0.78, 0.56, -0.78, Math.min(h - 0.44, 3.6), 0.095, 0.011);
              }
              if (along === 1 && aSeed < 0.26) {
                // Heavy steel back-alley service door with concrete threshold & dark louver vent
                lit(rgb(0x28263a), -0.52, 0.52, 0.1, 2.22);
                frame(-0.52, 0.52, 0.1, 2.22);
                lbox(mul(c, 0.55), -0.64, 0.64, 2.22, 2.38, 0, 0.09);
                lbox(mul(c, 0.52), -0.62, 0.62, 0, 0.1, 0, 0.26);
                lit(rgb(0xc8cbd8), 0.24, 0.34, 1.02, 1.14, 0.045);
              } else {
                // Recessed basement iron cellar vent grille + high industrial wall louver
                rect(rgb(0x1f1c32), -0.44, 0.44, 0.12, 0.48, 0.018);
                for (let u = -0.3; u <= 0.31; u += 0.15) line(u, 0.12, u, 0.48, 0.026, 0.01);
                if (aSeed > 0.52) {
                  rect(mul(c, 0.36), -0.52, 0.52, 2.05, 2.68, 0.02);
                  for (let ly = 2.16; ly < 2.64; ly += 0.15)
                    line(-0.48, ly, 0.48, ly, 0.028, 0.009);
                  frame(-0.52, 0.52, 2.05, 2.68, 0.028, 0.012);
                }
              }
              firstRow = 3.85;
            } else if (
              ground &&
              isCh1 &&
              h >= 3.8 &&
              nf !== F.WATER &&
              !(
                nearWater &&
                (fac?.plain || adjStyle === 'depot_bay' || adjStyle === 'industrial')
              ) &&
              !cut
            ) {
              // Active Ch1 ground-floor facades (0..3.2 m): eliminate featureless blank walls with brick pilasters,
              // recessed brownstone stoops/apartment entries, shuttered parlor windows & cast-iron basement cellar grilles!
              const gSeed = hash2(bx * 5 + di * 3 + x, bz * 7 + z);
              const trimCol = mix3(c, WHITE, 0.26);
              if (along === 0) {
                lbox(mul(c, 0.84), -1.0, -0.78, 0.56, Math.min(h - 0.44, 3.6), 0, 0.09);
                line(-0.78, 0.56, -0.78, Math.min(h - 0.44, 3.6), 0.095, 0.011);
              }
              if (along === 1 && !nearWater && hash2(bx * 5 + di, bz * 3 + 1) < 0.42) {
                // Recessed brownstone apartment entry / service stoop with transom glass, lintel & twin steps
                lit(rgb(0x26203c), -0.54, 0.54, 0.14, 2.24);
                const tOn = gSeed < 0.45 * night;
                lit(tOn ? dim(rgb(0xffe6aa), 0.35) : rgb(0x3a3466), -0.54, 0.54, 2.28, 2.58);
                frame(-0.54, 0.54, 0.14, 2.58);
                line(-0.54, 2.26, 0.54, 2.26, 0.036, 0.014);
                lbox(trimCol, -0.68, 0.68, 2.58, 2.74, 0, 0.11);
                lit(rgb(0xffd43b), 0.24, 0.34, 1.04, 1.16, 0.045);
                lbox(mul(c, 0.54), -0.72, 0.72, 0, 0.14, 0, 0.34);
                firstRow = 3.85;
              } else {
                // Shuttered parlor window + stone sill/lintel + cast-iron basement cellar grille
                const on = gSeed < 0.28 * night;
                const wCol = on
                  ? dim(
                      rgb(WINDOW_LIT[Math.floor(hash2(x * 7 + di, z * 11) * WINDOW_LIT.length)]),
                      0.4,
                    )
                  : rgb(WINDOW_DARK);
                lit(wCol, -0.52, 0.52, 1.12, 2.34);
                if (!on) lit(rgb(0x3d3670), -0.52, 0.52, 1.76, 2.34, 0.034);
                frame(-0.52, 0.52, 1.12, 2.34);
                line(0, 1.12, 0, 2.34, 0.036, 0.012);
                line(-0.52, 1.72, 0.52, 1.72, 0.036, 0.012);
                lbox(trimCol, -0.62, 0.62, 1.01, 1.12, 0, 0.1);
                lbox(trimCol, -0.6, 0.6, 2.34, 2.47, 0, 0.09);
                const shCol = mul(c, 0.52);
                rect(shCol, -0.78, -0.55, 1.12, 2.34, 0.022);
                rect(shCol, 0.55, 0.78, 1.12, 2.34, 0.022);
                if (along !== 1) {
                  rect(rgb(0x1f1c32), -0.42, 0.42, 0.12, 0.46, 0.018);
                  for (let u = -0.28; u <= 0.29; u += 0.14) line(u, 0.12, u, 0.46, 0.026, 0.01);
                }
                firstRow = 3.85;
              }
            } else if (
              ground &&
              h >= 4 &&
              along === 1 &&
              hash2(bx * 5 + di, bz * 3 + 1) < 0.35 &&
              nf !== F.WATER &&
              !nearWater
            ) {
              // Plain back door with a little lamp-lit step.
              lit(rgb(0x2b2444), -0.5, 0.5, 0.05, 2.2);
              frame(-0.5, 0.5, 0.05, 2.2);
              lit(mul(accent, 0.9), 0.22, 0.34, 1.0, 1.12, 0.04);
              lbox(mul(c, 0.5), -0.65, 0.65, 0, 0.12, 0, 0.3);
              firstRow = 4.1;
            }

            // Above the ground, window rows keep to the building's own grid so neighbouring stretches line up.
            if (yb > 0) {
              let gy = 2.7 + 2.3 * Math.ceil((yb + 0.7 - 2.7) / 2.3) - yb;
              while (gy < firstRow - 0.01) gy += 2.3;
              firstRow = gy;
            }
            // Upper windows: one of three styles per building, a few of them lit.
            const style = Math.floor(hash2(bx + 31, bz + 57) * 3),
              wh = style === 2 ? 1.5 : 1.2;
            const sill = mix3(c, WHITE, 0.3);
            for (let y = firstRow, row = 0; y + wh < h - 0.75; y += 2.3, row++) {
              const panes =
                style === 1
                  ? [
                      [-0.78, -0.12],
                      [0.12, 0.78],
                    ]
                  : style === 2
                    ? [[-0.4, 0.4]]
                    : [[-0.52, 0.52]];
              for (let pi = 0; pi < panes.length; pi++) {
                const [u0, u1] = panes[pi];
                const on = hash2(x * 7 + di * 3 + row * 11 + pi * 5, z * 13 + row) < 0.2 * night;
                lit(
                  rgb(
                    on
                      ? WINDOW_LIT[Math.floor(hash2(x + row, z + pi) * WINDOW_LIT.length)]
                      : WINDOW_DARK,
                  ),
                  u0,
                  u1,
                  y,
                  y + wh,
                );
                if (!on) lit(rgb(0x3d3670), u0, u1, y + wh * 0.55, y + wh, 0.034); // a paler reflection band keeps dark panes from reading as holes
                frame(u0, u1, y, y + wh);
                if (style !== 1) line(u0, y + wh * 0.55, u1, y + wh * 0.55, 0.035, 0.01);
              }
              lbox(
                sill,
                panes[0][0] - 0.08,
                panes[panes.length - 1][1] + 0.08,
                y - 0.1,
                y,
                0,
                0.08,
              );
              if (row > 0 && hash2(x * 5 + row, z * 3 + di) < 0.05) {
                lbox(rgb(0xc9c6d6), -0.4, 0.4, y - 0.62, y - 0.14, 0, 0.36); // AC unit
                lit(rgb(0x4a4666), -0.3, 0.3, y - 0.54, y - 0.22, 0.37);
              }
            }
          }
      }

    /** The crowns of the trees of forest column (x,z): one, or two along the edge, tips above the canopy's top by up to 3 m. */
    function crowns(x: number, z: number): void {
      const c = z * W + x,
        row = tree[c],
        top = segTop[c],
        dark = woods[c * 2],
        grow = woods[c * 2 + 1];
      for (let i = 0; i < (row === 1 ? 2 : 1); i++) {
        const k1 = hash2(x * 7 + i * 13 + 1, z * 5 + 3),
          k2 = hash2(x * 3 + 11, z * 11 + i * 7 + 5),
          k3 = hash2(x + 29 + i * 3, z * 13 + 7),
          k4 = hash2(x * 17 + i, z + 41);
        const r = (1.6 + 0.6 * k1) * grow,
          hgt = 4 + 2 * k2,
          tip = top + 0.5 + 2.6 * k3 + (grow - 1) * 6;
        // Rows stand staggered: the edge row's two crowns either side of the tile, the next rows off-centre the other way.
        const px = (x + 0.5 + (i ? 0.3 : -0.3) * (row === 1 ? 1 : 0) + (k4 - 0.5) * 0.6) * T,
          pz = (z + 0.5 + (hash2(x + i * 5, z * 3 + 17) - 0.5) * (row === 1 ? 0.5 : 0.9)) * T;
        const col = mul(
          rgb(CANOPY[Math.floor(hash2(x * 5 + i, z * 3 + 9) * CANOPY.length)]),
          dark * (row === 1 ? 1 : row === 2 ? 0.94 : 0.88),
        );
        // Its foot stays well over head height (the edge row leans out over the path), and only the edge row's shows from below.
        crown(
          walls,
          px,
          pz,
          Math.max(grow > 1 ? 3.0 : 3.4, tip - hgt * (grow > 1 ? 1.2 : 1)),
          tip,
          r,
          col,
          k1 * 1.05,
          row === 1,
        );
      }
    }
    for (const r of roofs) if (r.x0 >= cx0 && r.x0 < cx1 && r.z0 >= cz0 && r.z0 < cz1) gable(r);

    roofscape(cx0, cz0, cx1, cz1, walls, flat, ink);

    // Lit panes and ink strokes lie on the wall faces (within a few centimetres): "deco", dropped once in the fog.
    ctx.put(walls, toonMat);
    ctx.put(flat, flatMat, true);
    ctx.put(ink, inkLineMat, true);
    for (const mi of ctx.put(ceil, ceilMat)) mi.setParameter('uTex', ceilTex);
  });
}
