import * as pc from 'playcanvas';
import { sideRig, leafW, type Place, type SideDoors } from '../side-plan';
import { STYLES } from './sidedoor-style';
import type { Ctx } from '../worldkit';
import * as gfx from './gfx';

import { jambWidth as JAMB, slabHeight as LEAF_H, type DoorStyle } from '../side-role';
import { type Geo, box, sphere, make, merge, trs } from '../geo';
import { INK, type Batch, meshEntity, toonInstSolid, inkBackInst, toonInstMat } from './gfx';
const PROUD = 0.2,
  HALF = 0.03;
const UNIT = box();

interface Parts {
  solid: Geo[];
  hull: Geo[];
}
/** A box and its ink hull (`t` thick, none if `t` < 0; `hy0`/`hy1` keep the hull off a floor or a ceiling it would share a plane with). */
function part(
  out: Parts,
  color: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  t = 0.03,
  hy0 = -1e9,
  hy1 = 1e9,
): void {
  out.solid.push(
    make(
      UNIT,
      color,
      trs((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, 0, 0, x1 - x0, y1 - y0, z1 - z0),
    ),
  );
  if (t < 0) return;
  const a = Math.max(y0 - t, hy0),
    b = Math.min(y1 + t, hy1);
  out.hull.push(
    make(
      UNIT,
      0xffffff,
      trs(
        (x0 + x1) / 2,
        (a + b) / 2,
        (z0 + z1) / 2,
        0,
        0,
        0,
        x1 - x0 + 2 * t,
        b - a,
        z1 - z0 + 2 * t,
      ),
    ),
  );
}
const done = (p: Parts): { solid: Geo; hull: Geo } => ({
  solid: merge(p.solid),
  hull: merge(p.hull),
});

/**
 * The fixed part, in door space (origin: the middle of the opening on the floor, in the wall face; +z out of the
 * wall, x along it): two jambs and a header up to `top`. It covers the whole opening with the leaves, and
 * is deep enough to swallow the threshold frame arch.ts builds in a real doorway, so a fake hides the same wall.
 * Over the leaves, where the header is tall enough, sits what the style puts there (slats, a sign, a transom).
 * `cap`: the door is squeezed under a wall lower than a storey (a hut, a yard wall), whose coping the frame would
 * cut through: the frame gets a coping of its own, a lip along its top that stays under the top of the wall.
 */
function frameGeo(
  st: DoorStyle,
  w: number,
  top: number,
  lh: number,
  cap: boolean,
): { solid: Geo; hull: Geo } {
  const p: Parts = { solid: [], hull: [] },
    h = w / 2,
    lo = 0.02,
    hi = top - 0.015;
  for (const s of [-1, 1])
    part(
      p,
      st.frame,
      s < 0 ? -h : h - JAMB,
      s < 0 ? -h + JAMB : h,
      0,
      lh,
      -0.02,
      PROUD,
      0.03,
      lo,
      hi,
    );
  part(p, st.frame, -h, h, lh, top, -0.02, PROUD, 0.03, lo, hi);
  if (cap)
    part(p, st.frame, -h - 0.06, h + 0.06, top - 0.1, top, -0.02, PROUD + 0.06, 0.03, lo, hi);
  if (top - lh > 0.7 && w > 1.6) {
    const x0 = -h + 0.45,
      x1 = h - 0.45,
      y0 = lh + 0.22,
      y1 = top - 0.26,
      bw = x1 - x0,
      bh = y1 - y0;
    const z0 = PROUD - 0.01,
      z1 = PROUD + 0.02,
      z2 = PROUD + 0.03,
      z3 = PROUD + 0.045;
    if (st.shape === 'service') {
      // A vent: dark, with three slats.
      part(p, st.pane, x0, x1, y0, y1, z0, z1, 0.02);
      for (let i = 0; i < 3; i++) {
        const y = y0 + bh * (0.14 + i * 0.3);
        part(p, st.plate, x0 + 0.06, x1 - 0.06, y, y + bh * 0.14, z1, z3, 0.012);
      }
    } else if (st.shape === 'ward') {
      // A blank sign board with a stripe under it.
      part(p, st.cream, x0, x1, y0, y1, z0, z1, 0.02);
      part(p, st.accent, x0, x1, y0, y0 + bh * 0.24, z1, z2, -1);
    } else if (st.shape === 'freight') {
      // A steel plate, hazard-striped along its foot, a rivet in each corner.
      part(p, st.trim, x0, x1, y0, y1, z0, z1, 0.02);
      part(p, st.accent, x0, x1, y0, y0 + bh * 0.3, z1, z2, -1);
      const n = Math.max(2, Math.round(bw / 0.5));
      for (let i = 0; i < n; i++)
        part(
          p,
          INK,
          x0 + (bw * (i + 0.5)) / n,
          x0 + (bw * (i + 1)) / n,
          y0,
          y0 + bh * 0.3,
          z1,
          z2 + 0.004,
          -1,
        );
      for (const sx of [-1, 1])
        part(
          p,
          st.plate,
          sx < 0 ? x0 + 0.07 : x1 - 0.15,
          sx < 0 ? x0 + 0.15 : x1 - 0.07,
          y1 - 0.17,
          y1 - 0.09,
          z1,
          z3,
          -1,
        );
    } else {
      // A transom window of three dark panes.
      part(p, st.cream, x0, x1, y0, y1, z0, z1, 0.02);
      part(p, st.pane, x0 + 0.07, x1 - 0.07, y0 + 0.07, y1 - 0.07, z1, z2, 0.012);
      for (const k of [1 / 3, 2 / 3])
        part(p, st.cream, x0 + bw * k - 0.03, x0 + bw * k + 0.03, y0 + 0.07, y1 - 0.07, z2, z3, -1);
    }
  }
  return done(p);
}
/**
 * One leaf `lw` wide, origin at the middle of its foot, in its own mid-plane. The same both faces and with its
 * dark meeting stile and handle on the +x edge, so the other leaf of the pair is this one turned half round.
 * Heights are laid out for a full leaf (LEAF_H) and squeezed with a shorter one.
 */
function leafGeo(st: DoorStyle, lw: number, lh: number): { solid: Geo; hull: Geo } {
  const p: Parts = { solid: [], hull: [] },
    h = lw / 2,
    u = lh / LEAF_H;
  part(p, st.leaf, -h - 0.01, h - 0.02, 0, lh, -HALF, HALF, 0.03, 0.02);
  part(p, INK, h - 0.02, h + 0.002, 0, lh, -HALF - 0.004, HALF + 0.004, 0.012, 0.02);
  /** A box on both faces, from `d0` to `d1` out of the leaf's surface; `y` in metres of a full leaf. */
  const on = (
    color: number,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    d0: number,
    d1: number,
    t = 0.02,
  ): void => {
    part(p, color, x0, x1, y0 * u, y1 * u, HALF + d0, HALF + d1, t);
    part(p, color, x0, x1, y0 * u, y1 * u, -HALF - d1, -HALF - d0, t);
  };
  /** A window: its surround, the dark glass, and bars across it at `vs` / `hs` (0..1 of the glass). */
  const glass = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    vs: number[],
    hs: number[],
    bar = 0.03,
  ): void => {
    const g = 0.07;
    on(st.cream, x0, x1, y0, y1, 0, 0.022);
    on(st.pane, x0 + g, x1 - g, y0 + g, y1 - g, 0.022, 0.03, 0.012);
    for (const k of vs) {
      const x = x0 + g + (x1 - x0 - 2 * g) * k;
      on(st.cream, x - bar / 2, x + bar / 2, y0 + g, y1 - g, 0.03, 0.038, -1);
    }
    for (const k of hs) {
      const y = y0 + g + (y1 - y0 - 2 * g) * k;
      on(st.cream, x0 + g, x1 - g, y - bar / 2, y + bar / 2, 0.03, 0.038, -1);
    }
  };
  const L = -h + 0.08,
    R = h - 0.1; // the face, clear of the hinge edge and of the meeting stile
  if (st.shape === 'service') {
    on(st.plate, L, R, 0.05, 0.42, 0, 0.018);
    on(st.trim, L + 0.14, R - 0.14, 0.64, 1.2, 0, 0.015);
    on(st.plate, L + 0.06, R - 0.02, 1.38, 1.5, 0, 0.07, 0.018); // push bar
    const ww = Math.min(0.36, h - 0.3);
    glass(-ww, ww, 1.95, 2.8, [0.5], [0.5]); // wired glass
  } else if (st.shape === 'ward') {
    on(st.plate, L, R, 0.05, 0.66, 0, 0.018);
    on(st.accent, L - 0.04, R + 0.04, 0.94, 1.12, 0, 0.06, 0.018); // crash rail
    const x0 = Math.max(L + 0.1, R - 0.4);
    on(st.plate, x0 + 0.04, R - 0.04, 1.32, 1.72, 0, 0.02); // push plate
    glass(x0, R - 0.02, 1.92, 2.86, [], []); // a slim window by the meeting edge
  } else if (st.shape === 'freight') {
    on(st.accent, L, R, 0.05, 0.32, 0, 0.018);
    const n = Math.max(2, Math.round((R - L) / 0.45));
    for (let i = 0; i < n; i++)
      on(
        INK,
        L + ((R - L) * (i + 0.5)) / n,
        L + ((R - L) * (i + 1)) / n,
        0.05,
        0.32,
        0.018,
        0.023,
        -1,
      );
    for (const y of [0.86, 1.78, 2.68]) {
      on(st.trim, L, R, y, y + 0.15, 0, 0.04);
      for (let i = 0; i < 4; i++) {
        const x = L + 0.14 + ((R - L - 0.28) * i) / 3;
        on(st.plate, x - 0.035, x + 0.035, y + 0.04, y + 0.11, 0.04, 0.058, -1);
      }
    }
    on(st.plate, R - 0.14, R - 0.04, 1.18, 1.6, 0, 0.07, 0.018); // pull bar
    const hw = Math.min(0.3, h - 0.3);
    on(st.plate, -hw, hw, 2.1, 2.4, 0, 0.022); // peephole hatch
    on(st.pane, -hw + 0.06, hw - 0.06, 2.19, 2.31, 0.022, 0.028, -1);
  } else {
    on(st.plate, L, R, 0.05, 0.3, 0, 0.018);
    on(st.trim, L + 0.14, R - 0.14, 0.52, 1.24, 0, 0.02);
    on(st.plate, R - 0.12, R - 0.03, 1.38, 1.7, 0, 0.06, 0.018); // handle
    glass(L + 0.14, R - 0.14, 1.86, 2.9, [0.5], [0.5], 0.05); // four panes
  }
  return done(p);
}

const _m = new pc.Mat4(),
  _s = new pc.Vec3(),
  _q = new pc.Quat(),
  _v = new pc.Vec3();
export function buildSideDoors(ctx: Ctx, batchFor: (x: number, z: number) => Batch): SideDoors {
  const frames = new Map<string, { solid: Geo; hull: Geo }>(),
    leafs = new Map<string, { solid: Geo; hull: Geo }>();
  const frameFor = (p: Place) => {
    let g = frames.get(p.key);
    if (!g) frames.set(p.key, (g = frameGeo(p.st, p.w, p.top, p.lh, p.capped)));
    return g;
  };

  const leafFor = (p: Place) => {
    let g = leafs.get(p.key);
    if (!g) leafs.set(p.key, (g = leafGeo(p.st, leafW(p.w), p.lh)));
    return g;
  };

  // All moving leaves, including those still shut, use one draw per
  // width and material. Imitations are part of the chunk with the frame.
  const stamp = (p: Place, g: ReturnType<typeof done>, m: pc.Mat4) => {
    batchFor(p.cx, p.cz).raw(make(g.solid, undefined, m), make(g.hull, undefined, m));
  };
  return sideRig(ctx, gfx, {
    styles: STYLES,
    frame: (p) => stamp(p, frameFor(p), p.m),
    slab: (p, m) => stamp(p, leafFor(p), m),
    moving(p) {
      const g = leafFor(p);
      return meshEntity(
        [ctx.mesh(g.solid), ctx.mesh({ ...make(g.hull, INK), nor: [] })],
        [toonInstSolid, inkBackInst],
        undefined,
        'side-leaves',
      );
    },
    flatHeight: 0.09,
    dust: [0xcfc9dc, 0xa39cb8],
    shards: 26,
    puffs: 16,
    puffLife: [0.5, 0.9],
    landingLife: [0.45, 0.75],
    chip: () => make(UNIT),
    cloud: () => make(sphere(10, 8)),
    dustMaterial: () => toonInstMat,
    drawBit(p, dust, data, o) {
      const age = p.max - p.life,
        k = p.life / p.max;
      // Like fx.ts: opaque and cel-flat, so they shrink away instead of fading. Dust swells first.
      if (dust) {
        const s = p.size * (1 + 0.9 * (1 - k)) * Math.min(1, k * 3);
        _s.set(s, s, s);
        _q.copy(pc.Quat.IDENTITY);
      } else {
        const s = p.size * Math.min(1, k * 3);
        _s.set(0.045 * s, 0.03 * s, 0.2 * s);
        _q.setFromEulerAngles(p.rx + p.spin * age, p.ry + p.spin * 0.6 * age, 0);
      }
      _m.setTRS(_v.set(p.x, p.y, p.z), _q, _s);

      data.set(_m.data, o);
      data[o + 19] = 1;
    },
  });
}
