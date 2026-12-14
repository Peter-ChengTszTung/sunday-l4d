import { buildings } from './realism/buildings';
import { servicePlan } from './dressing/service-plan';
import { supplyRuns } from './dressing/refuge';
import { counters } from './dressing/counters';
import { dispensary } from './realism/dispensary';
import { BRANCH } from './realism/plaque';
import {
  stopBox,
  saloonCeiling,
  carriagePane,
  pelmet,
  glassW,
  glassTop,
  glassFace,
  sill as paneSill,
} from './blueprints/saloon';
import { interiorFinishes } from './realism/venues';
// Architecture: wall faces (interior trim, exterior shopfronts, windows,
// cornices), door frames at floor changes, and ceilings. Built per chunk as
// merged solids, fronts with virtual interiors, and a ceiling mesh.
//
// Storeys: a wall column shows a face wherever the space beside it is open at that height, so each
// (cell, direction) yields a list of `Piece`s: one per storey band, with outdoor bands that have
// nothing between them joined into one tall facade. On a flat map that is exactly one piece per
// face, from the ground to the wall's top (or the ceiling indoors), as it always was. Maps with
// storeys also get the taller wall's face above a lower neighbour, flat roofs on wall tops that
// can be looked down on, and a roof over rooms with nothing built on them.
import { TILE, STOREY } from '../../shared/constants';
import { F, WALL, hash2 } from '../../shared/level';
import { toonMat, ceilMat, cityMat, flatMat, canvasTexture, rgb, type V3 } from './gfx';
import { type Ctx, newGeo, beam, quad, aabb, mul, mix3 } from './worldkit';
import { trs } from './geo';
import { crowns as pines, patchModels } from './blueprints/woodland';
import { rockline } from './realism/escarpment';
import { cliffFace, bluff } from './blueprints/geology';
import { field } from './blueprints/turf';
import { M, tint } from './realism/forge';
import { interiors } from './dressing/interiors';
import type { Stock } from './realism/stock';
import { facade, streetGlass, streetPrints, PRINT, SHOPS } from './realism/city';
import type { GlowSpot } from './atmo';
import { AREA_STYLES, BOX_PAINT } from './areas';

import {
  type DoorTrim,
  structure,
  SCRAP_PAINT,
  ROOF_C,
  NEON,
  SHOP_LIGHT,
  WINDOW_LIT,
  WINDOW_DARK,
  DIRS,
  WHITE,
  ceilingTexture,
  poly,
} from './structure';
export { polyRoofTopY } from './structure';
const T = TILE;
const WALL_COLOR: Record<number, number[]> = {
  [WALL.ROCK]: [0x594f44, 0x5f594c, 0x545347],
  [WALL.HEDGE]: [0x414d29, 0x485732, 0x39452b],
  [WALL.FENCE]: [0x6d7975, 0x5a6660, 0x686d6a, 0x8a826c],
  // Scrap (chapter 5's breaker's yard): the rust between the shells; each shell's paint comes from SCRAP_PAINT.
  [WALL.SCRAP]: [0x8a5a44, 0x7d5a50, 0x94684a],
};
const TRUNK_H = 2.5;
const trim: DoorTrim = ({ walls, col, ox, ex, ez, a0, a1, th, yb, ylo, yhi, entrance }) => {
  // Galvanised lower lip and a dark recess on both faces. Extend the
  // coping to protect exterior joints without intruding into a slab.
  const wrap = (c: V3, u0: number, u1: number, y0: number, y1: number, d: number) => {
    if (ox) aabb(walls, c, ex - d, y0, u0, ex + d, y1, u1);
    else aabb(walls, c, u0, y0, ez - d, u1, y1, ez + d);
  };
  wrap(rgb(0x313330), a0, a1, ylo - 0.01, ylo + 0.11, th + 0.021);
  wrap(rgb(0x777c73), a0, a1, ylo + 0.029, ylo + 0.059, th + 0.037);
  if (entrance) {
    wrap(mul(col, 0.54), a0, a1, yhi - 0.155, yhi - 0.121, th + 0.02);
    wrap(rgb(0x494b47), a0, a1, yhi - 0.064, yhi + 0.002, th + 0.071);
  }

  return (side, q0, q1) => {
    // Replace the painted edge at kick height with a bolted guard.
    const a = side < 0 ? q1 - 0.03 : q0,
      b = a + 0.03;
    wrap(rgb(0x3a3d38), a, b, yb + 0.012, ylo, th + 0.011);
    const plate = entrance ? 0x5e6057 : 0x717671;
    wrap(rgb(plate), q0, q1, yb + 0.009, yb + 0.546, th + 0.026);
    wrap(rgb(0x363831), q0, q1, yb + 0.034, yb + 0.107, th + 0.031);
    if (entrance) {
      for (let j = 0; j < 3; j++) {
        const y = yb + 0.597 + 0.127 * j;
        wrap(rgb(j === 1 ? 0x272a29 : 0xa78046), q0, q1, y, y + 0.127, th + 0.017);
      }
    }
    for (const y of [yb + 0.154, yb + 0.49])
      wrap(rgb(0x383832), q0 + 0.052, q1 - 0.051, y, y + 0.031, th + 0.037);
  };
};

export function buildArchitecture(ctx: Ctx, glows: GlowSpot[], stock: Stock) {
  const fit = interiors(ctx, stock);
  const switches = (ctx.switches = new Map<number, number>());
  const { def, W, night } = ctx;
  const schemes = interiorFinishes(def);
  const {
    section,
    wall,
    segTop,
    segBase,
    doorNode,
    levels,
    WH,
    look,
    N,
    multi,
    area,
    facadeOf,
    facades,
    roofs,
    isEnclosedIndoor,
    ceilH,
    inb,
    dim,
    room,
    safeNo,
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
  } = structure(ctx, glows, buildings, {
    wall: WALL_COLOR,
    trim,
    canopy: 0x37482c,
    sites: schemes,
    ceilingTag: (cell) => (cell === 3 ? 5 : cell),
    frame: (base, entrance) =>
      mix3(base, rgb(entrance ? 0x55564f : 0x7f817b), entrance ? 0.796 : 0.737),
  });
  // A wall-mounted direction reserves its actual face, including upper
  // storeys. Keep adjacent faces available for notices and service runs.
  const directions = new Set<number>();
  for (const d of def.decos) {
    if (d.kind !== 'waysign' || d.look === 'board') continue;
    const angle = d.rot ?? 0,
      dx = Math.round(Math.sin(angle)),
      dz = Math.round(Math.cos(angle));
    const face = DIRS.findIndex(([x, z]) => x === dx && z === dz);
    const rn =
      Math.round((d.y - 1.5) / STOREY) * WH + Math.floor(d.z / T) * W + Math.floor(d.x / T);
    if (face !== -1) directions.add(rn * 4 + face);
  }
  const outcrop = new Uint8Array(WH);
  const runs = supplyRuns(def, wall, doorNode);
  const suspended = counters(def, runs, ceilH);
  const branches = [...new Set(schemes.values())];
  const fronts = canvasTexture(() => streetPrints(branches));
  ctx.textures.push(fronts);
  const ceilTex = canvasTexture(ceilingTexture, true, true);
  ctx.textures.push(ceilTex);

  ctx.chunks((cx0, cz0, cx1, cz1) => {
    const walls = newGeo(),
      flat = newGeo(),
      shopPanes = newGeo(),
      ink = newGeo(),
      ceil = newGeo();
    const glass = streetGlass(shopPanes);
    const { column, gable } = section(walls, flat, ink, ceil, glass);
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
            if (!ground && nf === F.NONE && !cut && h > 1e-4 && h <= 0.05) {
              // Close the step without growing trim or vegetation on it.
              quad(walls, rgb(WALL_COLOR[kind]?.[0] ?? ROOF_C), n, [
                ...P(1, 0, 0),
                ...P(-1, 0, 0),
                ...P(-1, h, 0),
                ...P(1, h, 0),
              ]);
              continue;
            }
            // A false entrance still has an opaque wall. Keep its core behind
            // the instanced door so neither a bevel nor independent LOD/culling
            // of the leaves can open a pinhole into the solid used by the PVS.
            if (cut > 0 && !doorNode[piece.n]) {
              const lid = Math.min(h, cut);
              quad(walls, rgb(0x17191a), n, [
                ...P(1, 0, 0),
                ...P(-1, 0, 0),
                ...P(-1, lid, 0),
                ...P(1, lid, 0),
              ]);
            }
            if (cut >= h - 1e-3) continue;
            const rect = (
              c: V3,
              u0: number,
              u1: number,
              y0: number,
              y1: number,
              o = 0,
              c2: V3 = c,
              finish = 0,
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
              if (finish || (y1 - y0 > 0.28 && u1 - u0 > 1.5)) {
                const tags = (walls.finish ??= []);
                const end = walls.pos.length / 3;
                const style =
                  finish ||
                  (piece.indoor
                    ? 1
                    : kind === WALL.ROCK
                      ? 5
                      : kind === WALL.HEDGE
                        ? 6
                        : kind === WALL.BUILDING
                          ? 2
                          : 3);
                for (let k = end - 4; k < end; k++) tags[k] = style;
              }
            };
            const place = facade(shopPanes, n, P, cut);
            const pane = (
              c: V3,
              u0: number,
              u1: number,
              y0: number,
              y1: number,
              retail = false,
            ) => {
              if (y0 < cut) return;
              const frame = rgb(0x424641);
              rect(rgb(0x151a1d), u0 - 0.055, u1 + 0.055, y0 - 0.066, y1 + 0.065, 0.025);
              rect(frame, u0 - 0.036, u1 + 0.036, y0 - 0.031, y1 + 0.034, 0.034);
              place(
                retail ? PRINT.shop : PRINT.apartment,
                u0,
                u1,
                y0,
                y1,
                0.043,
                c,
                hash2(x * 61 + Math.round(y0 * 11) + di * 179, z * 73 + Math.round(u0 * 13)),
              );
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
              const rn = Math.round(yb / STOREY) * WH + (z + dz) * W + x + dx,
                st = AREA_STYLES[area[rn]];
              const safe = nf === F.SAFE,
                site = schemes.get(rn),
                raw = roomColor(rn);
              if (site?.style === 'carriage' && h >= 2.69 && cut === 0) {
                // The shutter recess keeps the regular door trim.
                if (def.doorCell[rn] < 0) {
                  rect(rgb(0x283231), -1, 1, 0, h, 0, rgb(0x272a26), 3);
                  const yaw = Math.atan2(dx, dz);
                  stock.place(carriagePane, trs(mx, yb, mz, 0, yaw, 0), site.dado);
                  stock.place(
                    pelmet(site.lv === 2),
                    trs(mx, yb + saloonCeiling(h), mz, 0, yaw, 0),
                    site.dado,
                  );
                  if (dz !== 0 && x % 3 === 1)
                    stock.place(
                      stopBox,
                      trs(mx, yb + 1.276, mz, 0, yaw, 0).mul(trs(-0.96, 0, 0.108)),
                      site.trim,
                    );
                  place(101 + site.lv, -glassW, glassW, paneSill, glassTop, glassFace);
                  continue;
                }
              }
              const tile =
                safe ||
                nf === F.TILES ||
                st.name === 'laundry' ||
                st.name === 'diner' ||
                st.name === 'fish market';
              const industrial = site
                ? site.roof === 'concrete' || site.roof === 'dark'
                : !!(st.hazard || st.ceil === 'concrete' || st.ceil === 'dark');
              const c = site
                ? rgb(site.paint)
                : mix3(
                    raw,
                    rgb(industrial ? 0x928d82 : safe ? 0xcfccbb : 0xbab8aa),
                    industrial ? 0.48 : 0.63,
                  );
              const lower = site
                ? rgb(site.dado)
                : st.wallLo !== undefined
                  ? mix3(rgb(st.wallLo), rgb(0x565c55), 0.47)
                  : safe
                    ? rgb(0x516664)
                    : mul(c, 0.67);
              const trim = site
                ? rgb(site.trim)
                : st.hazard
                  ? rgb(0xac8940)
                  : st.rail
                    ? mix3(rgb(st.rail), rgb(0x41463e), 0.62)
                    : mul(lower, 0.68);
              const hd = Math.min(
                site?.band === 8 ? 1.346 : site?.band === 3 ? 0.858 : 1.04,
                h - 0.12,
              );
              const ht = Math.min(h, hd + 0.082);
              const panel = site ? site.band : tile ? 7 : nf === F.WOOD ? 8 : industrial ? 3 : 1;
              const r = hash2(x * 91 + di * 113 + Math.round(yb), z * 41 + 67);
              const q = hash2(x * 11 + di * 41, z * 67 + 23);
              // Layered skirting, glazed dado or T&G boards, impact rail.
              lbox(mul(lower, 0.5), -1, 1, 0, Math.min(0.123, h), 0, 0.031);
              if (hd > 0.119) rect(mul(lower, 0.71), -1, 1, 0.116, hd, 0, lower, panel);
              lbox(trim, -1, 1, hd, ht, 0, 0.024);
              rect(mul(trim, 0.48), -1, 1, hd, hd + 0.013, 0.027);
              if (st.hazard)
                for (let u = -0.95; u < 1; u += 0.48)
                  quad(walls, rgb(0x222424), n, [
                    ...P(u + 0.16, hd, 0.032),
                    ...P(u, hd, 0.032),
                    ...P(u + 0.074, ht, 0.032),
                    ...P(u + 0.234, ht, 0.032),
                  ]);
              if (h > ht)
                rect(c, -1, 1, ht, h, 0, mul(c, 0.78), site?.lining ?? (industrial ? 3 : 1));
              if (plain || h < 2.4 || site?.style === 'carriage') continue;
              if (st.strip !== undefined && h > 3.43)
                rect(mix3(rgb(st.strip), c, 0.34), -1, 1, 2.37, 2.49, 0.012);
              const hasDirection = directions.has(rn * 4 + di);
              if (h >= 3.1) {
                const serviceY = h - (industrial ? 0.58 : 0.263);
                // Surface-mounted trunking and a narrow raceway below it.
                lbox(
                  rgb(industrial ? 0x575754 : 0x908d82),
                  -1,
                  1,
                  serviceY,
                  serviceY + 0.094,
                  0,
                  0.088,
                );
                rect(rgb(0x444842), -1, 1, serviceY - 0.027, serviceY, 0.003);
                if (industrial || safe)
                  lbox(rgb(0x514539), -1, 1, serviceY - 0.135, serviceY - 0.095, 0.009, 0.047);
                if (q < 0.66)
                  lbox(rgb(0x4e5047), -0.73, -0.692, serviceY - 0.012, serviceY + 0.105, 0, 0.096);
                if (!hasDirection && industrial && r < 0.29) {
                  lbox(rgb(0x55514b), 0.756, 0.895, 0.009, serviceY, 0.002, 0.115);
                  for (let i = 0.19; i < serviceY; i += 1.4)
                    lbox(rgb(0x292c2b), 0.732, 0.919, i, i + 0.036, 0, 0.126);
                }
              }
              if (cut || hasDirection) continue;
              if (
                fit({
                  rn,
                  room: room[rn],
                  h,
                  mx,
                  mz,
                  dx,
                  dz,
                  di,
                  yb,
                  hL,
                  hR,
                  place,
                  lbox,
                  industrial,
                })
              )
                continue;
              const siteSign = site
                ? BRANCH + site.number - 1
                : st.name === 'laundry' || (safe && def.id === 'ch1' && safeNo.get(room[rn]) === 0)
                  ? PRINT.laundry
                  : st.name === 'diner'
                    ? PRINT.diner
                    : safe
                      ? PRINT.safe
                      : 0;
              const key = rn * 4 + di;
              const top = Math.min(
                h - (industrial ? 0.91 : 0.68),
                3.47,
                (ctx.highFittings!.get(key) ?? h) - 0.026,
              );
              if (siteSign && top > 2.74 && (tx ? x : z) % (site ? 12 : 7) === 3 && hL && hR) {
                ctx.highFittings!.set(key, top - 0.699);
                lbox(rgb(0x393831), -0.976, 0.976, top - 0.655, top, 0.015, 0.136);
                place(siteSign, -0.94, 0.94, top - 0.62, top - 0.037, 0.148);
              } else if (q > 0.79 && top > 2.63) {
                ctx.highFittings!.set(key, top - 0.431);
                lbox(rgb(0x6d7067), -0.45, 0.45, top - 0.39, top, 0, 0.085);
                place(PRINT.grille, -0.432, 0.432, top - 0.36, top - 0.024, 0.096);
              } else if (r < 0.18 && q > 0.28) {
                ctx.hung![rn] = 1;
                lbox(rgb(0x463b30), -0.64, 0.64, 1.31, 2.09, 0.003, 0.04);
                place(PRINT.bulletin, -0.61, 0.61, 1.35, 2.05, 0.049);
              } else if ((r > 0.55 && r < 0.79) || (safe && r > 0.84)) {
                ctx.hung![rn] = 1;
                const a = 0.79 * (q - 0.5);
                place(PRINT.notice + Math.floor(q * 5), a - 0.146, a + 0.146, 1.35, 1.764, 0.013);
                if (q < 0.56)
                  place(
                    Math.floor(q * 5) === 2 ? PRINT.missing : PRINT.curfew,
                    a + 0.155,
                    a + 0.451,
                    1.46,
                    1.857,
                    0.015,
                  );
              } else if (q < 0.19) {
                const a = 0.57 - r;
                switches.set(key, a);
                lbox(rgb(0x393c35), a - 0.081, a + 0.081, 1.207, 1.316, 0, 0.035);
                rect(rgb(0xb3b1a4), a - 0.076, a + 0.076, 1.215, 1.31, 0.038);
                for (const dx of [-0.04, 0.031])
                  lbox(rgb(0x716e5d), a + dx - 0.017, a + dx + 0.017, 1.234, 1.285, 0.038, 0.05);
              }
              continue;
            }

            const fac =
              kind === WALL.BUILDING && facadeOf[piece.n] >= 0 ? facades[facadeOf[piece.n]] : null;
            if (fac?.coachwork) {
              rect(rgb(0x303534), -1, 1, y0, h, 0, rgb(0x4c534f), 3);
              continue;
            }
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
              // The blocking plane stays in place behind the open growth.
              // Raised shelves and gaps by a bridge expose only part of it.
              const dark = woods[c0 * 2],
                key = hash2(x + di * 71, z * 3 + 61);
              const shadow = mul(rgb(0x262d1f), dark);
              rect(mul(shadow, 0.5), -1, 1, y0, h, 0, mul(shadow, 1.18), 9);
              if (h - cut > 0.141) {
                const level = yb + Math.max(0, cut);
                const extent = h - Math.max(0, cut);
                const lean = hash2(x * 7 + di, z * 23 + 74);
                if (ground && extent > 4.5) {
                  const w = 0.83 + 0.42 * key;
                  const stature = extent + 2.13 + 3.45 * lean;
                  const base = P((lean - 0.5) * 1.13, 0, -0.255 - 0.24 * key);
                  if (key < 0.71)
                    stock.place(
                      pines[lean < 0.21 ? 2 : 1],
                      trs(base[0], base[1], base[2], 0, lean * 6.283, 0, w, stature / 7.57, w),
                      tint(lean > 0.52 ? 0xfff1c8 : 0xe4eff6, dark * (0.83 + 0.194 * key)),
                    );
                  stock.place(
                    patchModels[lean < 0.21 ? 5 : 4],
                    trs(
                      mx - 0.091 * dx,
                      level + extent - 3.16 - 0.71 * key,
                      mz - 0.091 * dz,
                      0,
                      key * 6.28,
                      0,
                      1.26,
                      1.13 + 0.28 * lean,
                      1.26,
                    ),
                    tint(0xf4f1ea, 0.79 + 0.21 * lean),
                  );
                }
                if (ground && extent > 2.57) {
                  // One outward-facing cluster straddles the top lip,
                  // including on a raised road looking across the crowns.
                  const t = extent - 1.86 - 0.27 * key;
                  stock.place(
                    patchModels[6],
                    trs(
                      mx,
                      level + t,
                      mz,
                      0,
                      Math.atan2(dx, dz),
                      0,
                      1,
                      0.94 + lean * 0.22,
                      0.67 + key * 0.46,
                    ),
                    tint(0xf4f2e8, 0.76 + 0.24 * lean),
                  );
                }
                stock.place(
                  patchModels[key > 0.43 ? 1 : 0],
                  trs(
                    mx,
                    level,
                    mz,
                    0,
                    Math.atan2(dx, dz),
                    0,
                    1,
                    extent / (4.98 + 1.32 * lean),
                    ground ? 0.74 + 0.273 * key : 0.52,
                  ),
                  tint(0xfffaee, dark * (0.891 + 0.18 * key)),
                );
              }
              continue;
            }
            if (kind !== WALL.BUILDING) {
              if (kind === WALL.FENCE) {
                // Security fencing backed by heavy privacy cloth. Place the
                // rail and post profiles in the opaque batch. The finer mesh
                // lives on the backing so far shots cannot see through a wall.
                rect(mul(c, shade0), -1, 1, y0, h, 0, c, M.hoarding);
                const a = hash2(x + di * 91, z * 197);
                const steel = rgb(a < 0.18 ? 0x625345 : 0x737977);
                const iron = rgb(0x424540);
                if (h - cut > 0.197) {
                  lbox(steel, -1, 1, h - 0.104, h - 0.017, 0.002, 0.066);
                  lbox(iron, -0.995, -0.909, y0, h - 0.004, 0.028, 0.102);
                  if (h > 2.715 && h - cut > 1.34)
                    lbox(iron, -1, 1, h - 1.24, h - 1.193, 0.002, 0.036);
                  if (h > 1.5 && a < 0.25) {
                    lbox(steel, -0.998, -0.906, 0.874, 0.979, 0.073, 0.113);
                    rect(rgb(a < 0.132 ? 0xe8c164 : 0xb2b7b2), -0.99, -0.914, 0.886, 0.969, 0.116);
                  }
                  if (cut === 0 && h > 0.36) {
                    lbox(iron, -1, 1, 0.016, 0.151, 0.001, 0.055);
                    if (h > 2 && a < 0.048) {
                      lbox(steel, -0.279, 0.279, 1.311, 1.536, 0, 0.039);
                      place(PRINT.warning, -0.255, 0.255, 1.332, 1.511, 0.045);
                    }
                  }
                }
                continue;
              }
              rect(mul(c, shade0), -1, 1, y0, h, 0, c);
              line(-1, h, 1, h, 0, 0.022);
              if (kind === WALL.HEDGE) {
                const lo = Math.max(0, cut);
                if (h - lo > 0.038) {
                  const k = hash2(x + di * 37, z * 3 + 5);
                  stock.place(
                    patchModels[k > 0.41 ? 2 : 3],
                    trs(mx, yb + lo, mz, 0, Math.atan2(dx, dz), 0, 1, h - lo, 0.858),
                    tint(0xfaf7e8, 0.86 + 0.162 * k),
                  );
                }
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
                  const ashlar = mul(rgb(0x79776d), 0.78);
                  rect(mul(ashlar, 0.58), -1, 1, y0, 0.85, 0.012);
                  rect(ashlar, -1, 1, 0.85, h, 0.012, mul(ashlar, 0.88));
                  for (let band = 0.85; band < h - 0.19; band += 0.65)
                    rect(mul(ashlar, 0.49), -1, 1, band - 0.018, band, 0.014);
                } else if (kind === WALL.ROCK && !piece.plain) {
                  const lo = cut > 0 ? cut : y0,
                    rise = h - lo;
                  if (rise > 0.39) {
                    const q = hash2(x * 11 + 41, z * 7 + 8),
                      t = hash2(x * 19 + 3, z * 5 + 71);
                    const water = nf === F.WATER;
                    const coast = def.id.startsWith('ch6');
                    if (nf !== F.NONE || rise > 0.296) {
                      cliffFace(
                        stock,
                        mx,
                        mz,
                        yb + lo,
                        Math.atan2(dx, dz),
                        rise,
                        q,
                        coast,
                        !water && nf !== F.DIRT && nf !== F.GRASS,
                        yb + h > 9 && def.id.startsWith('ch5') && rise > 3.9,
                      );
                    }
                    // Leave the cap completely free under upstairs floors,
                    // even when it is also the top of a slab.
                    const top = yb + h;
                    const bank = top > 9 && def.id.startsWith('ch5');
                    if (
                      outcrop[c0] ||
                      rise < 1.1 ||
                      top < segTop[piece.n] - 0.013 ||
                      (nf === F.NONE && !bank)
                    )
                      continue;
                    outcrop[c0] = 1;
                    let clear = true;
                    for (let upper = piece.n + WH; upper < N; upper += WH)
                      if (def.floor[upper] !== F.NONE) clear = false;
                    if (!clear) continue;
                    // Require a solid shelf behind this face. Never grow a
                    // tree on the far side of a thin ledge or on a roof path.
                    if (bank && inb(x - dx, z - dz)) {
                      const rear = piece.n - dz * W - dx;
                      let anchored =
                        wall[rear] &&
                        def.wallKind[rear] === WALL.ROCK &&
                        segTop[rear] >= top - 0.01;
                      for (let level = 0; level < levels; level++) {
                        if (level * STOREY < top - 2.5) continue;
                        for (let j = -1; j <= 1; j++)
                          for (let k = 0; k <= 1; k++) {
                            const u = x - dx * k + dz * j,
                              v = z - dz * k - dx * j;
                            if (inb(u, v) && def.floor[level * WH + v * W + u] !== F.NONE)
                              anchored = false;
                          }
                      }
                      if (anchored) {
                        rockline(stock, x, z, top, dx, dz);
                        continue;
                      }
                    }
                    if (nf === F.NONE) continue;
                    const xx = (x + 0.5) * T,
                      zz = (z + 0.5) * T;
                    const wild = water || nf === F.DIRT || nf === F.GRASS;
                    const wave =
                      0.5 +
                      0.31 * Math.sin(1.37 * x + 0.727 * z) +
                      0.19 * Math.sin(0.419 * x + 0.11 * z);
                    const ht = (wild ? 0.32 + wave * 1.416 : q * 0.431 + 0.141) * (0.68 + 0.59 * t);
                    if (q < 0.94)
                      stock.place(
                        bluff,
                        trs(xx, top - 0.121 * ht, zz, 0, t * 6.28, 0, 1.17, ht, 1.129),
                        tint(coast ? 0x998d77 : 0x7d7869, 0.81 + 0.231 * t),
                      );
                    if (q > 0.57 || wild) {
                      const blades = q < 0.461 ? field[5] : q > 0.74 ? field[1] : field[0];
                      stock.place(
                        blades,
                        trs(
                          xx + dx * 0.66,
                          top - 0.018,
                          zz + dz * 0.66,
                          0,
                          q * 6.28,
                          0,
                          0.861,
                          0.94 + 0.713 * wave,
                          0.861,
                        ),
                        0xf3e5c4,
                      );
                    }
                  }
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
                pane(rgb(WINDOW_DARK), -0.42, 0.42, 1.3, 2.2);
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
                  pane(rgb(on ? 0xffe2a0 : WINDOW_DARK), -0.86, 0.86, wy0, wy1);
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
                    pane(rgb(on ? 0xffd480 : WINDOW_DARK), -0.68, 0.68, wy0, wy1);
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
                lbox(rgb(0x303836), -0.6, 0.6, 0.035, 2.67, 0.008, 0.032);
                pane(glass, -0.52, 0.52, 2.27, 2.58, true);
                pane(glass, -0.44, 0.44, 0.4, 2.16, true);
                lbox(rgb(0x77736c), -0.53, 0.53, 0.06, 0.26, 0.04, 0.063);
                lbox(rgb(0x847a65), 0.38, 0.414, 0.88, 1.27, 0.044, 0.11);
                if (hash2(x + 38, z) < 0.55) place(PRINT.notice, -0.28, 0.027, 1.27, 1.68, 0.061);
              } else {
                pane(glass, -0.82, 0.82, 0.53, 2.53, true);
                lbox(rgb(0x45433e), -0.022, 0.022, 0.526, 2.55, 0.04, 0.072);
                lbox(mix3(c, WHITE, 0.25), -0.9, 0.9, 0.44, 0.52, 0, 0.12);
                if (hash2(x + 371, z + 92) < 0.12)
                  place(PRINT.blind, -0.85, 0.85, 1.03, 2.6, 0.083);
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
                    colA = mix3(rgb(0x473d2d), bayAccent, sIdx ? 0.18 : 0.23);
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
                const idx = Math.floor(hash2(sBx * 3 + di, sBz + 9) * SHOPS.length);
                lbox(rgb(0x222623), -0.974, 0.974, 2.96, 3.636, 0.015, 0.136);
                place(PRINT.sign + idx, -0.93, 0.93, 3.008, 3.59, 0.146);
                const gp = P(0, 3.28, 0.25);
                if (!cut)
                  glows.push({
                    x: gp[0],
                    y: gp[1],
                    z: gp[2],
                    size: 1.5,
                    color: parseInt(SHOPS[idx][3].slice(1), 16),
                    k: 0.28,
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
                rect(rgb(0x313835), -0.52, 0.52, 0.1, 2.22, 0.026);
                for (let i = 0; i < 6; i++)
                  lbox(rgb(0x171c1a), -0.34, 0.34, 1.62 + i * 0.055, 1.66 + i * 0.055, 0.028, 0.05);
                frame(-0.52, 0.52, 0.1, 2.22);
                lbox(mul(c, 0.55), -0.64, 0.64, 2.22, 2.38, 0, 0.09);
                lbox(mul(c, 0.52), -0.62, 0.62, 0, 0.1, 0, 0.26);
                rect(rgb(0xc8cbd8), 0.24, 0.34, 1.02, 1.14, 0.045);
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
                rect(rgb(0x483328), -0.54, 0.54, 0.14, 2.24, 0.026);
                for (const u of [-0.42, 0.04])
                  for (const y of [0.26, 1.18])
                    lbox(rgb(0x37261e), u, u + 0.38, y, y + 0.79, 0.026, 0.039);
                const tOn = gSeed < 0.45 * night;
                pane(tOn ? dim(rgb(0xffe6aa), 0.35) : rgb(0x3a3466), -0.54, 0.54, 2.28, 2.58);
                frame(-0.54, 0.54, 0.14, 2.58);
                line(-0.54, 2.26, 0.54, 2.26, 0.036, 0.014);
                lbox(trimCol, -0.68, 0.68, 2.58, 2.74, 0, 0.11);
                rect(rgb(0xb7955a), 0.24, 0.34, 1.04, 1.16, 0.045);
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
                pane(wCol, -0.52, 0.52, 1.12, 2.34);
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
              lbox(rgb(0x252621), -0.53, 0.53, 0.045, 2.26, 0, 0.026);
              rect(rgb(0x4c5651), -0.487, 0.487, 0.065, 2.2, 0.038);
              lbox(rgb(0x84867d), 0.28, 0.429, 0.99, 1.046, 0.04, 0.091);
              lbox(rgb(0x45433e), -0.695, 0.695, 2.29, 2.36, 0.0, 0.21);
              place(PRINT.warning, -0.24, 0.24, 1.34, 1.5, 0.045);
              place(PRINT.grille, -0.302, 0.302, 0.28, 0.47, 0.047);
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
                pane(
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
              if (y > 3.6 && hash2(x * 5 + row, z * 3 + di) < 0.11) {
                lbox(rgb(0xc9c6d6), -0.4, 0.4, y - 0.62, y - 0.14, 0, 0.36); // AC unit
                place(PRINT.grille, -0.385, 0.385, y - 0.6, y - 0.165, 0.372);
              }
            }
          }
      }

    /** Rooted conifers along the playable edge. The shelter belt in the
     * next two rows rises from behind the dark blocking plane. */
    function crowns(x: number, z: number) {
      const c = z * W + x,
        row = tree[c],
        top = segTop[c],
        dark = woods[2 * c],
        grow = woods[2 * c + 1];
      const a = hash2(x * 7 + 1, z * 5 + 3),
        b = hash2(x * 3 + 11, z * 11 + 5),
        k = hash2(x + 29, z * 13 + 7),
        v = hash2(x * 17, z + 41),
        r = hash2(x * 37 + 37, z + 43);
      const px = (x + 0.5) * T + (a - 0.5) * 1.38,
        pz = (z + 0.5) * T + (v - 0.5) * 1.38;
      const tip = top + 1.47 + 4.71 * k + (grow - 1) * 7.13;
      const w = (0.966 + 0.382 * a) * grow;
      const paint = tint(
        r > 0.69 ? 0xe6f4ee : r > 0.27 ? 0xf9f8ef : 0xfdeecc,
        dark * (0.812 + 0.201 * b),
      );
      if (row === 1 && v > 0.54) {
        stock.place(
          pines[b < 0.42 ? 2 : 1],
          trs(px, 0, pz, 0, r * 6.28, 0, w, Math.max(1, tip / 7.57), w),
          paint,
        );
      } else if (row === 2 || v > 0.39) {
        const ht = tip - top + 4.23,
          s = w * 1.18;
        stock.place(
          patchModels[4 + (r < 0.13 ? 1 : 0)],
          trs(px, top - 3.21, pz, 0, b * 6.28, 0, s, ht / 5.46, s),
          paint,
        );
      }
    }
    for (const r of roofs) if (r.x0 >= cx0 && r.x0 < cx1 && r.z0 >= cz0 && r.z0 < cz1) gable(r);

    roofscape(cx0, cz0, cx1, cz1, walls, flat, ink, glass);

    for (const b of suspended)
      if (b.x >= cx0 * T && b.x < cx1 * T && b.z >= cz0 * T && b.z < cz1 * T)
        dispensary(b, walls, shopPanes);
    // Lit panes and ink strokes lie on the wall faces (within a few centimetres): "deco", dropped once in the fog.
    ctx.put(walls, toonMat);
    ctx.put(flat, flatMat, true);
    for (const mi of ctx.put(shopPanes, cityMat, true)) mi.setParameter('uTex', fronts);

    for (const mi of ctx.put(ceil, ceilMat)) mi.setParameter('uTex', ceilTex);
  });
  return { runs, suspended, racks: servicePlan(def, ceilH, suspended) };
}
