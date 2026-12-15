// A wall block dressed as something else (areas.ts `Shell`). Hospital Shuttle No. 4 is a safe room, so its body is a
// block of walls, and this paints that block's own faces as a bus; the same goes for Dot's No. 9, the Mallow coach and
// the jam's box trailers (perches), Bertha's cab, the roadworks crane's mast, the salt dome and the wall Wren's window
// is set in. Looks only: thin panels a few centimetres proud of the wall faces, wheels standing off the long sides, a
// roof cap (or a jib, a dome) on the wall tops, all in the chunk's prop batch. The block, its doors and its niches
// stay exactly what the map made them.
import { TILE, STOREY } from '../../shared/constants';
import { trs } from './geo';
import { platformRoof } from './realism/platform-roof';
import type { Batch } from './gfx';
import type { Shell } from './areas';
import type { Stock } from './realism/stock';
import { surfaceModel } from './blueprints/surfaces';
import {
  coachBay,
  cant,
  corner,
  moulding,
  portal,
  header,
  step,
  tailCluster,
  mirrorBox,
  roadWheel,
  reg,
  lampCassette,
} from './blueprints/coachwork';
import { trainRed } from './blueprints/hillline';
import { carriage, panelWall } from './blueprints/guardcar';

import {
  type ShellKit,
  type Solid,
  coachFrame,
  driverPosition,
  fixedShell,
  sides,
  cube,
} from './shell-plan';
export type { ShellKit } from './shell-plan';
import {
  consoleDeck,
  jumpSeat,
  wallCase,
  routeMap,
  escapeHatch,
  driverSeat,
  fareBox,
} from './blueprints/saloon';
const T = TILE;
/**
 * Dress `sh` into `b`. `solid(tx, tz)`: whether that tile of the shell's storey is wall (pass the grid with side doors
 * shut). Panels are left off wherever the block has an opening (a door, the ignition niche), which gets a dark
 * surround instead. Without `kit` the shell has no lettering and no flashing lamps.
 */
export function drawShell(b: Batch, sh: Shell, solid: Solid, stock: Stock, kit?: ShellKit): void {
  switch (sh.kind) {
    case 'saloon':
    case 'bus':
      return busShell(b, sh, solid, stock, kit);
    case 'loco':
      return locoShell(stock, sh, kit);
    default:
      return fixedShell(b, sh, solid, kit, platformRoof);
  }
}
/** (The name world.ts calls it by: every kind, not only a bus.) */
export const drawBusShell = drawShell;

// ------------------------------------------------------------------------------------------------ bus
function busShell(b: Batch, block: Shell, blockSolid: Solid, stock: Stock, kit?: ShellKit): void {
  const { F, sh, n } = coachFrame(b, block, blockSolid);
  const { LEN, WID, H, faces, runs, on, at } = F;
  if (H < 2.61) return;
  const rail = sh.kind === 'saloon',
    bus = sh.route === '9';
  const paint = rail ? 0x1a6362 : bus ? 0xd29134 : sh.text ? 0x466373 : 0x2d706c;
  const cap = H >= STOREY - 0.04;
  if (n) b.add(cube, 0x313739, at(trs(LEN / 2 - n, H / 2, 0, 0, 0, 0, n * T, H, WID)), 'none');
  for (const face of [faces.left, faces.right, faces.front, faces.back]) {
    const side = face === faces.left || face === faces.right;
    const front = face === faces.front;
    // Fit only solid wall runs backed by an aisle. Windows, grab straps and
    // the headliner are installed by the wall and ceiling builders.
    if (!rail)
      for (const [a, b] of F.cabin(face)) {
        const inside = (u: number, y = 0, offset = 0) =>
          on(face, u, y, -T - offset).mul(trs(0, 0, 0, 0, Math.PI, 0));
        const centre = (a + b) / 2;
        if (side) {
          const width = b - a - 0.72;
          if (width >= 2.2) {
            const usable = width - 0.3,
              count = Math.max(1, Math.round(usable));
            for (let i = 0; i < count; i++)
              stock.place(
                jumpSeat,
                inside(centre + usable * ((i + 0.5) / count - 0.5)).mul(
                  trs(0, 0, 0, 0, 0, 0, usable / count, 1, 1),
                ),
              );
            if (width >= 4.2) {
              stock.place(wallCase, inside(centre, 1.196, 0.121));
              stock.place(routeMap, inside(centre, 2.478, 0.101));
            }
          }
        } else if (b - a >= 1.6) {
          if (front) {
            const { driver, fare } = driverPosition(a, b);
            stock.place(consoleDeck, inside(driver), paint);
            stock.place(driverSeat, inside(driver, 0, 1.151));
            stock.place(fareBox, inside(fare, 0, 0.46));
          } else stock.place(escapeHatch, inside(centre), paint);
        }
      }
    const sign = side && sh.text;
    const open = runs(face, false);
    const span = face.n * T * 0.5;
    const long = F.clearRuns(face).sort(([a, b], [c, d]) => d - c - (b - a));
    // One moulding at the high end of each face covers the seam with
    // the next face. A ladder bay gets the original unobstructed surface.
    stock.place(moulding, on(face, span, 0, 0).mul(trs(0, 0, 0, 0, 0, 0, 1, H / 3.08, 1)), paint);
    for (const [a, b] of long) {
      for (let x = a + 1; x < b; x += 2) {
        const outer = Math.abs(x) > span - 1.1;
        const key = side
          ? outer || Math.round(x - a) % 7 === 0
            ? 'motor'
            : 'side'
          : front
            ? 'bonnet'
            : 'tail';
        stock.place(coachBay(key), on(face, x, 0, 0), paint);
        if (outer) stock.place(corner, on(face, x + Math.sign(x) * 0.726, 2.579, 0.114), paint);
      }
    }
    for (const [a, b] of runs(face, true)) {
      for (let x = a + 1; x < b; x += 2) {
        const h = H - 2.461;
        if (!F.ladderAt(face, x))
          stock.place(
            cant,
            on(face, x, 2.461, 0).mul(trs(0, 0, 0, 0, 0, 0, 1, h / 0.63, 1)),
            paint,
          );
      }
    }
    if (sign && long[0] && long[0][1] - long[0][0] >= 4) {
      const [a, b] = long[0],
        h = cap ? 0.534 : 0.314;
      kit?.sign(
        sign,
        on(face, (a + b) * 0.5, 2.464 + (H - 2.461) * 0.363, 0.127),
        Math.min(5.41, b - a - 1.206),
        h,
        0x172523,
        0xb6b8a9,
      );
    }
    if (!side) {
      for (const s of [-1, 1]) {
        const k = s * (span - 0.505);
        if (!F.wallAt(...face.P(k, -1)) || F.ladderAt(face, k)) continue;
        const x = s * (span - 0.618);
        if (front) {
          stock.place(lampCassette, on(face, x, 0.729, 0.174), paint);
          if (!rail)
            stock.place(
              mirrorBox,
              on(face, s * (span - 0.139), 2.423, 0.119).mul(trs(0, 0, 0, 0, -0.42 * s, 0)),
              paint,
            );
        } else stock.place(tailCluster, on(face, s * (span - 0.291), 0.996, 0.212), paint);
      }
      if (long[0]) {
        const [a, b] = long[0];
        stock.place(reg, on(face, (a + b) * 0.5, 0.419, 0.236), paint);
      }
    }
    for (const [a, b] of open) {
      const main = side || !front,
        bottom = rail ? 3.012 : main ? 2.163 : 2.42;
      for (const u of [a, b])
        stock.place(
          portal,
          on(face, u, 0, 0).mul(trs(0, 0, 0, 0, 0, 0, 1, Math.min(H, bottom + 0.519) / 2.89, 1)),
          paint,
        );
      for (let x = a + 1; x < b; x += 2) {
        if (main) stock.place(step, on(face, x, 0, 0.031), 0xb08b48);
        stock.place(header, on(face, x, bottom + 0.26, 0), paint);
        if (H > bottom + 0.536)
          stock.place(
            cant,
            on(face, x, bottom + 0.52, 0).mul(
              trs(0, 0, 0, 0, 0, 0, 1, (H - bottom - 0.52) / 0.63, 1),
            ),
            paint,
          );
      }
      if (main && sh.route)
        kit?.sign(
          sh.route,
          on(face, (a + b) / 2, bottom + 0.294, 0.211),
          0.681,
          0.327,
          0xedaf5a,
          0x182120,
        );
    }
  }
  if (!rail) {
    const axles = F.wheelsAt(
      LEN >= 20
        ? [
            [LEN / 2 - 4, 1],
            [-LEN / 2 + 8, -1],
            [-LEN / 2 + 6, -1],
          ]
        : [
            [LEN * 0.28, 1],
            [-LEN * 0.28, -1],
          ],
      0.837,
    );
    for (const x of axles)
      for (const [face, s] of sides(F)) stock.place(roadWheel, on(face, s * x, 0, 0), paint);
  }
  if (!cap) {
    b.add(
      cube,
      0xa29e8d,
      at(trs(0, H + 0.068, 0, 0, 0, 0, LEN - 0.023, 0.136, WID - 0.023)),
      'none',
    );
    for (const s of [-1, 1])
      b.add(
        cube,
        0x665f51,
        at(trs(s * LEN * 0.221, H + 0.196, 0, 0, 0, 0, 1.916, 0.124, 1.424)),
        'none',
      );
  }
}

// ------------------------------------------------------------------------------------------------ locomotive cab
/** Exterior and cab controls complete the hood in hillline.ts. The stock is
 * centred on Bertha's walkable shell. Both original openings are clear. */
function locoShell(stock: Stock, sh: Shell, kit?: ShellKit) {
  const x = (sh.x0 + sh.x1 + 1) * T * 0.5,
    z = (sh.z0 + sh.z1 + 1) * T * 0.5,
    y = sh.lv * STOREY;
  stock.place(surfaceModel(carriage), trs(x, y, z), trainRed);
  stock.place(surfaceModel(panelWall), trs(x - 4, y, z, 0, Math.PI * 0.5), trainRed);
  kit?.sign(
    'REQUISITIONED',
    trs(x + 3.731, y + 1.685, z + 4.147),
    2.408,
    0.238,
    0xe7e1ca,
    0x3f483b,
  );
  kit?.sign(
    'MALLOW BAY GUARD',
    trs(x + 3.731, y + 1.387, z + 4.147),
    2.408,
    0.244,
    0xe7e1ca,
    0x3f483b,
  );
}
