// One span of the glazed Warren-truss depot. Each instance has its own
// lower ties, paired folded-metal pitches and translucent ridge lantern.
// The long axis is local X. Heights are relative to the authored soffit.
import { shedBays } from '../shed';
import { STOREY } from '../../../shared/constants';
import { trs } from '../geo';
import type { OpenRoof } from '../realism/canopy';
import type { Stock } from '../realism/stock';
import { type Paint, type V, M } from '../realism/forge';
import { iron, sides } from '../realism/supply';
import { machined, oxide } from '../realism/workshop';
import { beam } from './cargo';
import { coated, ornament, surfaceModel, type SurfaceBlueprint } from './surfaces';

const steel = oxide(0x414947),
  cap = machined(0x808477),
  enamel = coated(0.91);
const wired: Paint = [0xb8c4bd, M.opal];
export function shedBay(length: number, span: number, rise: number) {
  const u = length / 2,
    v = span / 2,
    glass = Math.min(0.8, span * 0.06);
  return ornament(
    'shed-' + [length, span, rise].map((n) => n.toFixed(4)).join('-'),
    length + 0.2,
    rise + 0.52,
    span + 0.25,
    36,
    (f) => {
      const crest = rise + 0.32;
      const level = (z: number) => crest - (rise * Math.abs(z)) / v;
      // Cross-sections on the ends. The two channels meet across the bay
      // joint, with the shared gusset lying to one side of its centre.
      const cuts = Math.max(4, Math.min(10, Math.round(span / 3.2) * 2));
      for (const side of sides) {
        const x = side * (u - 0.064);
        f.block(steel, [x, 0.081, 0], [0.102, 0.144, span]);
        for (let j = 0; j < cuts; j++) {
          const z0 = (span * j) / cuts - v,
            z1 = (span * (j + 1)) / cuts - v;
          const p: V = [x, level(z0) - 0.046, z0],
            q: V = [x, level(z1) - 0.046, z1];
          beam(f, steel, p, q, 0.078, 0.112);
          beam(f, cap, j % 2 ? p : [x, 0.111, z0], j % 2 ? [x, 0.111, z1] : q, 0.054, 0.064);
          if (f.near) {
            const h = j % 2 ? p[1] : 0.112;
            f.block(steel, [x - side * 0.047, h, z0], [0.026, 0.138, 0.174], 0.009);
            for (const a of sides)
              f.lathe(
                cap,
                [x - side * 0.062, h, z0 + a * 0.046],
                0,
                [
                  [-0.008, 0.016],
                  [0.008, 0.016],
                ],
                6,
              );
          }
        }
        const z = side * (v - 0.244);
        f.block(steel, [0, 0.121, z], [length, 0.21, 0.191]);
        f.block(enamel, [0, 0.196, side * v], [length, 0.24, 0.055]);
        f.block(cap, [0, 0.3, side * v], [length, 0.064, 0.111]);
        // Weather side, shadowed underside and an insulated drip lip.
        const edge = side * (v + 0.044),
          lip = glass * side;
        const corner = (a: number, b: number, offset = 0): V => [a, level(b) + offset, b];
        for (const dy of [0, 0.05]) {
          f.face(
            dy ? enamel : steel,
            [corner(-u, edge, dy), corner(u, edge, dy), corner(u, lip, dy), corner(-u, lip, dy)],
            [0, dy ? 1 : -1, 0],
          );
        }
        for (const k of [0, 0.51, 1]) {
          const q = lip + (edge - lip) * k;
          f.block(steel, [0, level(q) - 0.047, q], [length, 0.096, 0.089]);
        }
        if (f.near) {
          const count = Math.ceil(length / 0.338);
          for (let i = 0; i < count; i++) {
            const a = (length * (i + 0.5)) / count - u;
            beam(f, cap, corner(a, edge, 0.055), corner(a, lip, 0.055), 0.029, 0.031, 0);
          }
        }
      }
      f.block(wired, [0, crest + 0.049, 0], [length, 0.126, glass * 2]);
      for (const side of sides)
        f.block(cap, [0, level(glass) + 0.076, side * glass], [length, 0.213, 0.065]);
      const bars = Math.max(3, Math.round(length / 1.283));
      for (let i = 0; i < bars; i++)
        f.block(
          steel,
          [((i + 0.5) * length) / bars - u, crest + 0.051, 0],
          [0.051, 0.156, glass * 2 + 0.1],
        );
      // A channel between the side ties carries the downlight.
      f.block(steel, [0, 0.085, 0], [0.101, 0.124, span - 0.37]);
      f.block(iron, [0, 0.037, 0], [0.526, 0.072, 0.462], 0.009);
    },
  );
}
export function transitShed(stock: Stock, roof: OpenRoof, post: SurfaceBlueprint) {
  const { x, z, x1, z1, y, lv, colour } = roof;
  const { alongX, longLen, spanLen, peakH, bays, center } = shedBays(x, z, x1 - x, z1 - z);
  const bay = surfaceModel(shedBay(longLen / bays, spanLen, peakH));
  for (let i = 0; i < bays; i++) {
    const [a, b] = center(i);
    stock.place(bay, trs(a, y, b, 0, alongX ? 0 : -Math.PI / 2, 0), colour);
  }
  const base = lv * STOREY;
  for (const [a, b] of roof.posts) {
    stock.place(surfaceModel(post), trs(a, base, b, 0, 0, 0, 1, (y + 0.064 - base) / 4, 1), colour);
    // Tie inward-offset supports back to the continuous eave beam.
    const dx = (a < (x + x1) * 0.5 ? x + 0.244 : x1 - 0.244) - a;
    const dz = (b < (z + z1) * 0.5 ? z + 0.244 : z1 - 0.244) - b;
    const offset = alongX ? dz : dx;
    const bracket = ornament('eave-outrigger', 1, 0.241, 0.183, 12, (f) => {
      f.block(steel, [0, 0.117, 0], [1, 0.147, 0.081]);
      for (const y of [0.02, 0.213]) f.block(cap, [0, y, 0], [1, 0.039, 0.175]);
    });
    stock.place(
      surfaceModel(bracket),
      trs(
        a + (alongX ? 0 : offset / 2),
        y - 0.084,
        b + (alongX ? offset / 2 : 0),
        0,
        alongX ? Math.PI / 2 : 0,
        0,
        Math.abs(offset) + 0.295,
        1,
        1,
      ),
    );
  }
}
