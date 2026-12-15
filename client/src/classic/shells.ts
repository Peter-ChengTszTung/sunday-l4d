// A wall block dressed as something else (areas.ts `Shell`). Hospital Shuttle No. 4 is a safe room, so its body is a
// block of walls, and this paints that block's own faces as a bus; the same goes for Dot's No. 9, the Mallow coach and
// the jam's box trailers (perches), Bertha's cab, the roadworks crane's mast, the salt dome and the wall Wren's window
// is set in. Looks only: thin panels a few centimetres proud of the wall faces, wheels standing off the long sides, a
// roof cap (or a jib, a dome) on the wall tops, all in the chunk's prop batch. The block, its doors and its niches
// stay exactly what the map made them.
import { TILE, STOREY } from '../../../shared/constants';
import { trs } from '../geo';
import type { Batch } from './gfx';
import type { Shell } from '../areas';

import {
  type ShellKit,
  type Solid,
  coachFrame,
  fixedShell,
  sides,
  cube,
  type Face,
  frameOf,
  driverPosition,
  cyl,
  horn,
  DK,
  GLASS,
  TEAL,
  STEEL,
  GREY,
  tone,
  luma,
} from '../shell-plan';
export type { ShellKit } from '../shell-plan';
const T = TILE;

/**
 * Dress `sh` into `b`. `solid(tx, tz)`: whether that tile of the shell's storey is wall (pass the grid with side doors
 * shut). Panels are left off wherever the block has an opening (a door, the ignition niche), which gets a dark
 * surround instead. Without `kit` the shell has no lettering and no flashing lamps.
 */
export function drawShell(b: Batch, sh: Shell, solid: Solid, kit?: ShellKit): void {
  switch (sh.kind) {
    case 'saloon':
    case 'bus':
      return busShell(b, sh, solid, kit);
    case 'loco':
      return locoShell(b, sh, solid, kit);
    default:
      return fixedShell(b, sh, solid, kit);
  }
}
/** (The name world.ts calls it by: every kind, not only a bus.) */
export const drawBusShell = drawShell;

// ------------------------------------------------------------------------------------------------ bus
function busShell(b: Batch, block: Shell, blockSolid: Solid, kit?: ShellKit): void {
  const { F, sh, n } = coachFrame(b, block, blockSolid),
    { NL, NW, LEN, WID, H, at, faces, runs, wallAt, panel, disc, surround } = F;
  if (H < 2.6 || NL < 4 || NW < 2) return;
  const body = sh.color,
    skirt = tone(body, 0.84),
    arch = tone(body, 0.6),
    stripe = sh.color2 ?? TEAL,
    glass = sh.glass ?? GLASS,
    /** Is its top somebody's floor (a perch)? Then no cap stands on it. */
    deck = H > STOREY - 0.05;
  if (n)
    b.add(
      cube,
      body,
      at(trs(LEN / 2 - (n * T) / 2, H / 2, 0, 0, 0, 0, n * T, H, WID)),
      'box',
      0.03,
    );

  const top = Math.min(2.5, H - 0.7); // the window band's top, under the wall's cornice
  /** The paint every face shares, over a run of wall: the skirt and the stripe, carried 3 cm past the block's corners. */
  const paint = (f: Face, u0: number, u1: number) => {
    const half = (f.n * T) / 2,
      a = u0 <= -half + 1e-3 ? u0 - 0.03 : u0,
      c = u1 >= half - 1e-3 ? u1 + 0.03 : u1;
    panel(f, skirt, a, c, 0, 0.9, 0.03);
    panel(f, DK, a, c, 0.9, 0.93, 0.034);
    panel(f, stripe, a, c, 1.0, 1.25, 0.04);
    // (A livery with a roof colour of its own carries it down to the glass: the body colour stays below the windows.)
    if (sh.roof !== undefined) panel(f, sh.roof, a, c, top + 0.04, H - (deck ? 0 : 0.42), 0.03);
  };

  // ---- the long sides: a window band with mullions, the door's surround, wheels under arches, the operator's name.
  for (const f of [faces.left, faces.right]) {
    let longest: [number, number] | null = null;
    for (const [u0, u1] of runs(f, true)) {
      paint(f, u0, u1);
      if (u1 - u0 < 1.6) continue;
      const a = u0 + 0.4,
        c = u1 - 0.4;
      panel(f, DK, a - 0.04, c + 0.04, 1.46, top + 0.04, 0.03);
      panel(f, glass, a, c, 1.5, top, 0.04);
      // Warm luminous bus cabin interior backlight & translucent rain-lit glass band
      if (kit?.glow) {
        kit.glow(
          cube,
          0xffe6b8,
          F.on(f, (a + c) / 2, (1.5 + top) / 2, 0.044).mul(
            trs(
              0,
              0,
              0,
              0,
              0,
              0,
              Math.max(0.2, c - a - 0.16),
              Math.max(0.2, top - 1.5 - 0.12),
              0.014,
            ),
          ),
        );
      }
      // Window mullions & upper transom bar
      panel(f, DK, a, c, top - 0.24, top - 0.18, 0.052);
      for (let u = Math.ceil((a + 0.5) / 2) * 2; u < c - 0.5; u += 2)
        panel(f, body, u - 0.07, u + 0.07, 1.5, top, 0.056);
      if (!longest || u1 - u0 > longest[1] - longest[0]) longest = [u0, u1];
    }
    // Matching interior cabin night-glass windows, sills, transit bench seating & overhead grab rail on INNER bus walls!
    for (const [iu0, iu1] of F.cabin(f)) {
      if (iu1 - iu0 < 1.6) continue;
      const a = iu0 + 0.36,
        c = iu1 - 0.36;
      // Dark rubber window frame + pale sill ledge + luminous rain-sheened night-glass catching exterior bay lights + mullions
      panel(f, DK, a - 0.05, c + 0.05, 1.44, top + 0.05, -T - 0.005, 0.04);
      panel(f, 0xd8d4c8, a - 0.08, c + 0.08, 1.38, 1.46, -T - 0.01, 0.09);
      panel(f, 0x263554, a, c, 1.5, top, -T - 0.025, 0.03);
      // Warm lower horizon bounce & exterior bay sodium-light reflection bands across the night-glass (never pure void black!)
      panel(f, 0x3b4d70, a + 0.06, c - 0.06, 1.52, 1.94, -T - 0.042, 0.015);
      panel(f, 0x625a72, a + 0.08, c - 0.08, 1.54, 1.72, -T - 0.048, 0.01);
      for (let u = a + 0.55; u < c - 0.35; u += 1.6) {
        b.add(
          cube,
          0x6a82a8,
          F.on(f, u, (1.58 + top) / 2, -T - 0.052).mul(
            trs(0, 0, 0, 0, 0, 0.42, 0.1, (top - 1.64) * 0.72, 0.012),
          ),
          'none',
        );
        b.add(
          cube,
          0xb49f78,
          F.on(f, u + 0.24, 1.78, -T - 0.053).mul(trs(0, 0, 0, 0, 0, 0.42, 0.06, 0.36, 0.01)),
          'none',
        );
      }
      panel(f, DK, a, c, top - 0.24, top - 0.18, -T - 0.052, 0.03);
      for (let u = Math.ceil((a + 0.5) / 2) * 2; u < c - 0.5; u += 2)
        panel(f, 0xd8d4c8, u - 0.07, u + 0.07, 1.5, top, -T - 0.052, 0.036);
      // Warm brushed-steel overhead passenger handrail + vinyl hanging grab straps above windows
      panel(f, STEEL, a, c, top + 0.22, top + 0.28, -T - 0.14, 0.05);
      for (let u = a + 0.8; u < c - 0.6; u += 1.5) {
        panel(f, 0x2b2540, u - 0.02, u + 0.02, top + 0.04, top + 0.22, -T - 0.14, 0.025);
        panel(f, 0xe8b94a, u - 0.06, u + 0.06, top - 0.05, top + 0.05, -T - 0.14, 0.03);
      }
      // Bilateral folded longitudinal transit bench seating tucked neatly against the lower inner wall (clear of aisle!)
      const bSpan = c - a;
      if (bSpan >= 2.2) {
        panel(f, 0x3b3852, a + 0.15, c - 0.15, 0.0, 0.42, -T - 0.02, 0.34, 'box');
        panel(f, 0x5c6f9c, a + 0.12, c - 0.12, 0.42, 0.52, -T - 0.02, 0.38, 'box');
        panel(f, 0x4f618c, a + 0.15, c - 0.15, 0.52, 1.18, -T - 0.01, 0.09, 'box');
        // Wall-mounted first-aid kit & transit route strip on long cabin walls
        if (bSpan >= 4.2) {
          const midU = (a + c) * 0.5;
          panel(f, 0xf2f0eb, midU - 0.26, midU + 0.26, 1.0, 1.38, -T - 0.04, 0.12, 'box');
          panel(f, 0xe8413c, midU - 0.1, midU + 0.1, 1.16, 1.22, -T - 0.15, 0.02);
          panel(f, 0xe8413c, midU - 0.03, midU + 0.03, 1.09, 1.29, -T - 0.15, 0.02);
          // Backlit route map strip above windows
          panel(f, 0x26293d, midU - 1.05, midU + 1.05, top + 0.06, top + 0.24, -T - 0.02, 0.04);
          panel(f, 0xdcebf7, midU - 0.96, midU + 0.96, top + 0.1, top + 0.2, -T - 0.055, 0.015);
        }
      }
    }
    for (const [u0, u1] of runs(f, false)) surround(f, u0, u1, H, true);
    if (kit && sh.text && longest && longest[1] - longest[0] >= 4) {
      const run = longest[1] - longest[0],
        m = (longest[0] + longest[1]) / 2;
      // On a tall body (a coach), big along the panel over the windows; else on the stripe.
      if (H - top >= 1.4)
        kit.sign(
          sh.text,
          F.on(f, m, (top + H) / 2 - 0.05, 0.046),
          Math.min(run - 2, sh.text.length * 0.5),
          0.7,
          tone(stripe, 0.45),
          sh.roof ?? body,
        );
      else
        kit.sign(
          sh.text,
          F.on(f, m, 1.125, 0.046),
          Math.min(run - 1.6, sh.text.length * 0.2),
          0.25,
          luma(stripe) > 0.55 ? DK : 0xffffff,
          stripe,
        );
    }
  }
  // Wheels: one axle behind the front, two close together at the back; each is moved along (the same on both sides) off
  // any opening.
  const R = 0.72;
  // (Along the body: + is the front. The left face's own `u` runs the other way.)
  const wheels = F.wheelsAt(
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
    R,
  );
  for (const x of wheels)
    for (const [f, s] of sides(F)) {
      const u = s * x;
      // Recessed dark wheel-well arch + sculpted rubber fender flare brow
      disc(f, 0x181526, u, R * 0.96, R + 0.16, 0.05, 0.08);
      panel(f, arch, u - R - 0.18, u + R + 0.18, R * 1.45, R * 1.45 + 0.13, 0.11, 0.14, 'box');
      // 3D plump rubber tire with outer tread sidewall, deep steel rim dish, and lug hubcap
      disc(f, 0x1e1c2c, u, R, R, 0.28, 0.34, 'smooth');
      disc(f, 0x353248, u, R, R * 0.72, 0.36, 0.08);
      disc(f, STEEL, u, R, R * 0.52, 0.39, 0.06, 'smooth');
      disc(f, DK, u, R, R * 0.22, 0.42, 0.05);
      disc(f, 0xd8dce8, u, R, R * 0.11, 0.44, 0.03);
    }

  // ---- the front: a windscreen pane and a headlamp on each wall run, a bumper under them; the niche is the engine hatch.
  {
    const f = faces.front;
    for (const [u0, u1] of runs(f, true)) {
      paint(f, u0, u1);
      // (A nose is one wide face: the windscreen right across it, a headlamp at each end.)
      const wide = n > 0 && u1 - u0 >= 5,
        m = (u0 + u1) / 2,
        pw = wide ? u1 - u0 - 1.6 : Math.min(3.2, u1 - u0 - 0.6),
        py = Math.min(2.7, H - 0.5);
      if (pw > 0.6) {
        panel(f, DK, m - pw / 2 - 0.07, m + pw / 2 + 0.07, 1.43, py + 0.07, 0.035);
        panel(f, 0xbfe6ff, m - pw / 2, m + pw / 2, 1.5, py, 0.05);
        // (A wiper at rest across the foot of the pane.)
        b.add(
          cube,
          DK,
          F.on(f, m - pw * 0.12, 1.72, 0.06).mul(
            trs(0, 0, 0, 0, 0, 1.3, 0.05, Math.min(1.6, pw * 0.5), 0.02),
          ),
          'none',
        );
      }
      for (const u of wide ? [u0 + 0.9, u1 - 0.9] : [m]) {
        disc(f, STEEL, u, 0.8, 0.31, 0.06, 0.06, 'smooth');
        disc(f, 0xfff3a8, u, 0.8, 0.25, 0.08, 0.04);
        if (kit?.glow) {
          kit.glow(
            cyl,
            0xfff4c2,
            F.on(f, u, 0.8, 0.115).mul(trs(0, 0, 0, Math.PI / 2, 0, 0, 0.22, 0.03, 0.22)),
          );
        }
      }
      panel(f, 0x54506e, u0 + 0.15, u1 - 0.15, 0.34, 0.56, 0.16, 0.16, 'box');
    }
    for (const [u0, u1] of runs(f, false)) surround(f, u0, u1, Math.min(2.4, H - 0.3), false);
    // Walkable interior front cabin: inner windscreen, driver dashboard console with glowing gauges & tilted steering wheel!
    for (const [iu0, iu1] of F.cabin(f)) {
      if (iu1 - iu0 < 1.6) continue;
      const a = iu0 + 0.26,
        c = iu1 - 0.26,
        mid = (a + c) / 2;
      // Inner panoramic night-glass windscreen catching exterior Maintenance Bay lights + rain sheen + sun visor
      panel(f, DK, a - 0.05, c + 0.05, 1.44, top + 0.06, -T - 0.005, 0.04);
      panel(f, 0x263554, a, c, 1.5, top, -T - 0.025, 0.03);
      panel(f, 0x3b4d70, a + 0.06, c - 0.06, 1.52, 1.94, -T - 0.042, 0.015);
      panel(f, 0x6c6278, a + 0.1, c - 0.1, 1.54, 1.72, -T - 0.048, 0.01);
      for (const su of [-0.28, 0.22]) {
        b.add(
          cube,
          0x6a82a8,
          F.on(f, mid + (c - a) * su, (1.58 + top) / 2, -T - 0.052).mul(
            trs(0, 0, 0, 0, 0, 0.42, 0.1, (top - 1.64) * 0.74, 0.012),
          ),
          'none',
        );
      }
      panel(f, DK, mid - 0.06, mid + 0.06, 1.48, top + 0.02, -T - 0.055, 0.036);
      panel(f, 0x2b2540, a, c, top - 0.18, top + 0.04, -T - 0.06, 0.1);
      // Driver cab dashboard console tucked tightly against inner front wall (zero player collision intrusion)
      panel(f, 0x2b2840, a - 0.06, c + 0.06, 0.0, 0.96, -T - 0.02, 0.44, 'box');
      panel(f, 0x3e3b56, a - 0.08, c + 0.08, 0.96, 1.08, -T - 0.04, 0.52, 'box');
      // Driver side instrument binnacle hood & glowing teal/amber dashboard dials (u < mid = left/driver side)
      const { driver: drvU, fare: fareU } = driverPosition(iu0, iu1);
      panel(f, DK, drvU - 0.56, drvU + 0.56, 1.08, 1.24, -T - 0.1, 0.34, 'box');
      if (kit?.glow) {
        kit.glow(
          cube,
          0x5ff2e0,
          F.on(f, drvU - 0.2, 1.15, -T - 0.46).mul(trs(0, 0, 0, 0, 0, 0, 0.46, 0.1, 0.02)),
        );
        kit.glow(
          cube,
          0xffd43b,
          F.on(f, drvU + 0.22, 1.15, -T - 0.46).mul(trs(0, 0, 0, 0, 0, 0, 0.2, 0.1, 0.02)),
        );
        kit.glow(
          cube,
          0xff6b6b,
          F.on(f, drvU + 0.42, 1.15, -T - 0.46).mul(trs(0, 0, 0, 0, 0, 0, 0.09, 0.08, 0.02)),
        );
      }
      // Tilted bus steering column + steering wheel rim + crossbar spokes facing into cabin (-z of front face)
      b.add(
        cyl,
        DK,
        F.on(f, drvU, 0.96, -T - 0.56).mul(trs(0, 0, 0, -0.58, 0, 0, 0.045, 0.52, 0.045)),
        'none',
      );
      const wheelO = F.on(f, drvU, 1.18, -T - 0.72).mul(trs(0, 0, 0, -0.58, 0, 0));
      b.add(
        cyl,
        0x1c192b,
        wheelO.clone().mul(trs(0, 0, 0, 0, 0, 0, 0.28, 0.045, 0.28)),
        'smooth',
        0.015,
      );
      b.add(cyl, 0x3a3752, wheelO.clone().mul(trs(0, 0.012, 0, 0, 0, 0, 0.21, 0.03, 0.21)), 'none');
      b.add(cyl, DK, wheelO.clone().mul(trs(0, 0.024, 0, 0, 0, 0, 0.08, 0.04, 0.08)), 'none');
      b.add(cube, DK, wheelO.clone().mul(trs(0, 0.02, 0, 0, 0, 0, 0.48, 0.03, 0.04)), 'none');
      b.add(cube, DK, wheelO.clone().mul(trs(0, 0.02, 0.1, 0, 0, 0, 0.04, 0.03, 0.22)), 'none');
      // Sculpted driver's bucket seat behind the steering wheel (tucked tightly on driver side, clear of center aisle)
      panel(f, 0x2b2840, drvU - 0.24, drvU + 0.24, 0.0, 0.44, -T - 1.18, 0.34, 'box');
      panel(f, 0x3b4462, drvU - 0.32, drvU + 0.32, 0.44, 0.56, -T - 1.12, 0.46, 'box');
      panel(f, 0x323a54, drvU - 0.3, drvU + 0.3, 0.56, 1.24, -T - 1.48, 0.14, 'box');
      panel(f, 0x262c42, drvU - 0.18, drvU + 0.18, 1.24, 1.44, -T - 1.5, 0.11, 'box');
      // Fare-box pedestal on passenger entry side of dash (u > mid)
      panel(f, 0x4b4866, fareU - 0.16, fareU + 0.16, 0.0, 1.16, -T - 0.46, 0.24, 'box');
      panel(f, 0xffd43b, fareU - 0.12, fareU + 0.12, 1.16, 1.22, -T - 0.48, 0.2, 'none');
    }
    // Warm glowing cabin ceiling dome light strips + ribbed bus ceiling headliner arches down the walkable bus aisle
    if (!deck && !wallAt(0, 0)) {
      const ceilY = H - 0.3;
      const cabW = Math.max(2.2, WID - T * 2 - 0.2);
      for (let lx = -LEN / 2 + T + 1.8; lx <= LEN / 2 - T - 1.8; lx += 3.8) {
        if (wallAt(lx, 0)) continue;
        // Ribbed transverse transit bus ceiling cove rib & luggage cove trim
        b.add(cube, 0x3a3752, at(trs(lx, ceilY - 0.02, 0, 0, 0, 0, 0.16, 0.09, cabW)), 'none');
        b.add(
          cube,
          0x4a4764,
          at(trs(lx, ceilY - 0.03, 0, 0, 0, 0, 2.1, 0.055, 0.42)),
          'box',
          0.014,
        );
        if (kit?.glow) {
          kit.glow(cube, 0xfff0c8, at(trs(lx, ceilY - 0.068, 0, 0, 0, 0, 1.9, 0.028, 0.3)));
        }
        // Subtle twin brushed-steel ceiling handrail hanger brackets flanking each dome fixture
        for (const sz of [-1.25, 1.25]) {
          b.add(cube, STEEL, at(trs(lx, ceilY - 0.18, sz, 0, 0, 0, 0.04, 0.34, 0.04)), 'none');
        }
      }
      // Continuous full-length longitudinal brushed-steel passenger grab rails overhead
      const railSpan = Math.max(2.0, LEN - T * 2 - 2.2);
      for (const sz of [-1.25, 1.25]) {
        b.add(cube, STEEL, at(trs(0, ceilY - 0.36, sz, 0, 0, 0, railSpan, 0.042, 0.042)), 'none');
      }
    }
  }
  // ---- the back: a rear window, tail lamps, one bumper. A door there is the rear door: a header over it carries the
  // rear window and the route board, so the end still reads as a bus's back and not as a doorway.
  {
    const f = faces.back,
      rear = sh.route !== undefined && runs(f, false).length > 0;
    for (const [u0, u1] of runs(f, true)) {
      paint(f, u0, u1);
      if (u1 - u0 >= 4 && !F.laddered(f, u0, u1)) {
        panel(f, DK, u0 + 1.16, u1 - 1.16, 1.46, top + 0.04, 0.03);
        panel(f, glass, u0 + 1.2, u1 - 1.2, 1.5, top, 0.04);
      } else if (rear && u1 - u0 >= 1.6) {
        // (Beside a rear door: a quarter light each side.)
        panel(f, DK, u0 + 0.36, u1 - 0.36, 1.46, top + 0.04, 0.03);
        panel(f, glass, u0 + 0.4, u1 - 0.4, 1.5, top, 0.04);
      }
      // (A short run beside a door carries one lamp, at the body's corner.)
      const half = (f.n * T) / 2,
        lamps = u1 - u0 >= 3 ? [u0 + 0.6, u1 - 0.6] : [u0 <= -half + 1e-3 ? u0 + 0.6 : u1 - 0.6];
      for (const u of lamps) {
        panel(f, 0xff4d5e, u - 0.16, u + 0.16, 1.0, 1.32, 0.06);
        if (rear) panel(f, 0xffb300, u - 0.16, u + 0.16, 0.62, 0.86, 0.06);
      }
    }
    // Interior rear bulkhead emergency exit door & dark night-glass rear window on solid back wall
    for (const [iu0, iu1] of F.cabin(f)) {
      if (iu1 - iu0 < 1.6) continue;
      const mid = (iu0 + iu1) * 0.5;
      panel(f, 0x3b3852, mid - 0.56, mid + 0.56, 0.06, 2.28, -T - 0.02, 0.06, 'box');
      panel(f, DK, mid - 0.44, mid + 0.44, 1.28, 2.14, -T - 0.06, 0.03);
      panel(f, 0x161f34, mid - 0.4, mid + 0.4, 1.32, 2.1, -T - 0.08, 0.02);
      panel(f, 0xe8413c, mid - 0.38, mid + 0.38, 2.34, 2.52, -T - 0.04, 0.05);
      panel(f, 0xe8413c, mid - 0.34, mid + 0.34, 0.96, 1.06, -T - 0.08, 0.05);
    }
    // (The bumper stops either side of a ladder.)
    for (const [u0, u1] of F.clearRuns(f))
      panel(f, 0x54506e, u0 + 0.15, u1 - 0.15, 0.34, 0.56, 0.16, 0.16, 'box');
    for (const [u0, u1] of runs(f, false)) {
      if (!rear || H < 3) {
        surround(f, u0, u1, H, true);
        continue;
      }
      const hy = 2.15, // the header's underside: clear of heads
        m = (u0 + u1) / 2,
        w = Math.min(1.0, u1 - u0 - 1.2);
      surround(f, u0, u1, hy + 0.1, true);
      const gt = Math.min(H - 0.36, hy + 0.58); // the rear window's top
      panel(f, body, u0 - 0.1, u1 + 0.1, hy, H, 0.16, 0.14, 'box');
      if (sh.roof !== undefined)
        panel(f, sh.roof, u0 - 0.1, u1 + 0.1, gt + 0.06, H - 0.04, 0.17, 0.01);
      panel(f, DK, u0 + 0.16, u1 - 0.16, hy + 0.06, gt + 0.04, 0.17, 0.01);
      panel(f, glass, u0 + 0.2, u1 - 0.2, hy + 0.1, gt, 0.18, 0.01);
      panel(f, 0x1f2a4a, m - w / 2 - 0.04, m + w / 2 + 0.04, hy + 0.1, gt, 0.2, 0.03, 'box');
      kit?.sign(
        sh.route!,
        F.on(f, m, (hy + 0.1 + gt) / 2, 0.206),
        w,
        gt - hy - 0.14,
        0xffd43b,
        0x1f2a4a,
      );
    }
  }

  // ---- the roof: a cap on the wall tops, with two hatches; on a perch (a deck on top), only a cant rail round it.
  const roof = sh.roof ?? 0xbfe0d6;
  if (deck) {
    for (const f of [faces.left, faces.right, faces.front, faces.back])
      for (const [u0, u1] of F.clearRuns(f))
        panel(f, tone(roof, 0.86), u0, u1, H - 0.22, H - 0.02, 0.07, 0.07);
    return;
  }
  b.add(cube, roof, at(trs(0, H + 0.175, 0, 0, 0, 0, LEN - 0.4, 0.35, WID - 0.4)), 'box', 0.04);
  for (const s of [-1, 1])
    b.add(
      cube,
      tone(roof, 0.8),
      at(trs(s * LEN * 0.22, H + 0.39, 0, 0, 0, 0, 1.8, 0.08, Math.min(1.4, WID * 0.3))),
      'box',
      0.02,
    );
}

// ------------------------------------------------------------------------------------------------ locomotive cab
/**
 * Bertha's body behind her hood (a prop, proplooks.ts 'loco', whose heights these are): cream over cherry (`color` over
 * `color2`) with the gold waist line, on a dark frame with two three-wheel bogies a side. Only its rear third is the
 * cab: a side window each side there, and windows across both ends. The rest is engine room: louvred panels, access
 * doors and a handrail. A rounded roof overhangs all round, with a pair of horns over the front. The long side with
 * the door carries the Guard's padlock and stencil; the other her name and number.
 */
function locoShell(b: Batch, sh: Shell, solid: Solid, kit?: ShellKit): void {
  const F = frameOf(b, sh, solid),
    { LEN, WID, H, at, faces, runs, panel, disc, surround } = F;
  if (H < 2.6) return;
  const cream = sh.color,
    cherry = sh.color2 ?? 0xc8324b,
    gold = 0xffd43b,
    FRAME = 0x3a3554,
    wt = Math.min(2.95, H - 0.4), // the windows' top
    cabX = -LEN / 2 + 1.7, // the side window's middle, along the body (+ is the front)
    engX = -LEN / 2 + 3.0; // where the engine room starts
  const body = (f: Face, u0: number, u1: number) => {
    const half = (f.n * T) / 2,
      a = u0 <= -half + 1e-3 ? u0 - 0.03 : u0,
      c = u1 >= half - 1e-3 ? u1 + 0.03 : u1;
    panel(f, DK, a, c, 0, 0.5, 0.03);
    panel(f, FRAME, a, c, 0.42, 0.62, 0.09, 0.07, 'box');
    panel(f, cherry, a, c, 0.62, 1.5, 0.03);
    panel(f, gold, a, c, 1.5, 1.58, 0.04);
  };
  /** A cab window from u0 to u1 in its dark frame. */
  const pane = (f: Face, u0: number, u1: number, glass = GLASS) => {
    if (u1 - u0 < 0.5) return;
    panel(f, DK, u0 - 0.06, u1 + 0.06, 1.84, wt + 0.06, 0.03);
    panel(f, glass, u0, u1, 1.9, wt, 0.04);
  };
  for (const [f, s] of sides(F)) {
    const walls = runs(f, true),
      gaps = runs(f, false),
      named = !gaps.length;
    for (const [u0, u1] of walls) {
      body(f, u0, u1);
      // (Along the body: this run from xa to xb, + the front.)
      const xa = Math.min(s * u0, s * u1),
        xb = Math.max(s * u0, s * u1);
      // The cab's side window (lit on the door's side: somebody left the cab lamp on).
      if (xa <= cabX - 0.8 && xb >= cabX + 0.8)
        pane(f, s * cabX - 0.7, s * cabX + 0.7, named ? GLASS : 0xffe9b0);
      // The engine room: a louvred panel and an access door to every 2 m, under a handrail on stubs.
      const ea = Math.max(xa, engX),
        n = Math.floor((xb - ea - 0.2) / 2);
      if (n < 1) continue;
      const pad = (xb - ea - n * 2) / 2;
      for (let i = 0; i < n; i++) {
        const m = s * (ea + pad + i * 2 + 1);
        panel(f, 0x54506e, m - 0.62, m + 0.62, 2.0, 2.66, 0.045, 0.03, 'box');
        for (let j = 0; j < 4; j++)
          panel(f, DK, m - 0.55, m + 0.55, 2.07 + j * 0.15, 2.12 + j * 0.15, 0.055, 0.02);
        if (!named) panel(f, tone(cherry, 0.8), m - 0.62, m + 0.62, 0.72, 1.4, 0.04, 0.02, 'box');
        panel(f, tone(cream, 0.8), m + 0.97, m + 1.0, 1.6, H - 0.2, 0.035, 0.01);
      }
      const ra = s * (ea + pad + 0.15),
        rb = s * (xb - pad - 0.15);
      F.bar(f, STEEL, ra, 1.74, rb, 1.74, 0.05, 0.17, 0.05);
      for (let i = 0; i <= n; i++) {
        const u = ra + ((rb - ra) * i) / n;
        panel(f, STEEL, u - 0.025, u + 0.025, 1.715, 1.765, 0.14, 0.14);
      }
    }
    for (const [u0, u1] of gaps) {
      surround(f, u0, u1, H, true);
      // The Guard's padlock on the jamb, and their stencil on the wall beside the door (toward the back).
      const j = s > 0 ? u0 : u1; // the jamb on the door's rear side
      panel(f, 0xc9a04a, j - 0.15, j + 0.15, 1.02, 1.37, 0.2, 0.12, 'box');
      b.add(
        cyl,
        GREY,
        F.on(f, j, 1.44, 0.14).mul(trs(0, 0, 0, Math.PI / 2, 0, 0, 0.1, 0.04, 0.1)),
        'none',
      );
      const m = j - s * 1.25;
      if (Math.abs(m) < (f.n * T) / 2 - 0.95) {
        panel(f, 0x5a6b3a, m - 0.92, m + 0.92, 0.66, 1.46, 0.05, 0.02, 'box');
        kit?.sign('REQUISITIONED', F.on(f, m, 1.25, 0.056), 1.76, 0.36, 0xfff1c9, 0x5a6b3a);
        kit?.sign('MALLOW BAY GUARD', F.on(f, m, 0.87, 0.056), 1.76, 0.36, 0xfff1c9, 0x5a6b3a);
      }
    }
    if (named && walls.length) {
      // Her number on a brass plate under the cab window, and her name along the engine room.
      if (sh.route) {
        panel(f, 0xc9a04a, s * cabX - 0.5, s * cabX + 0.5, 0.72, 1.42, 0.06, 0.03, 'box');
        kit?.sign(sh.route, F.on(f, s * cabX, 1.07, 0.066), 0.9, 0.6, DK, 0xc9a04a);
      }
      if (sh.text) kit?.sign(sh.text, F.on(f, s * 1.2, 1.06, 0.036), 3.4, 0.66, cream, cherry);
    }
    // Two bogies a side, three small wheels each, as under the hood.
    for (const g of [-1, 1])
      for (const k of [-1, 0, 1]) {
        const u = s * (g * LEN * 0.27 + k * 0.85);
        if (!F.wallAt(...f.P(u, -T / 2))) continue;
        disc(f, FRAME, u, 0.38, 0.38, 0.24, 0.2, 'smooth');
        disc(f, STEEL, u, 0.38, 0.2, 0.26, 0.03);
      }
  }
  // The ends: cab windows across the back (round the gangway), and a pane either side of the hood at the front.
  for (const f of [faces.front, faces.back]) {
    for (const [u0, u1] of runs(f, true)) {
      body(f, u0, u1);
      if (f === faces.back) pane(f, u0 + 0.4, u1 - 0.4);
    }
    for (const [u0, u1] of runs(f, false)) surround(f, u0, u1, Math.min(2.6, H - 0.2), true);
  }
  if (WID / 2 - 2 >= 1.4)
    for (const s of [-1, 1]) {
      const u = (s * (WID / 2 + 2.1)) / 2; // between the hood's side and the corner
      pane(faces.front, u - 0.6, u + 0.6);
    }
  // The roof: a slab overhanging all round, its long edges rounded, and the horns.
  const roof = 0x8a2a3c;
  b.add(cube, roof, at(trs(0, H + 0.2, 0, 0, 0, 0, LEN + 0.6, 0.4, WID + 0.2)), 'box', 0.04);
  for (const s of [-1, 1])
    b.add(
      cyl,
      roof,
      at(trs(0, H + 0.2, s * (WID / 2 + 0.1), 0, 0, Math.PI / 2, 0.2, LEN + 0.6, 0.2)),
      'smooth',
      0.04,
    );
  for (const s of [-1, 1])
    b.add(
      horn,
      0xfff1c9,
      at(trs(LEN / 2 + 0.1, H + 0.55, s * 0.28, 0, 0, -Math.PI / 2, 0.14, 0.5, 0.14)),
      'smooth',
      0.02,
    );
}
