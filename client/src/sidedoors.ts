import * as pc from 'playcanvas';
import { sideRig, leafW, type Place, type SideDoors } from './side-plan';
import { STYLES } from './sidedoor-style';
import type { Ctx } from './worldkit';
import * as gfx from './gfx';

import { mist, flake } from './realism/plume';
import type { Stock, Model } from './realism/stock';
import { sideFrame, sideSlab } from './realism/threshold';
import { quad, make } from './geo';
import { meshEntity, sceneryMat } from './gfx';
const DEG = Math.PI / 180;

const _m = new pc.Mat4(),
  _s = new pc.Vec3(),
  _q = new pc.Quat(),
  _v = new pc.Vec3();
export function buildSideDoors(ctx: Ctx, stock: Stock): SideDoors {
  const frames = new Map<string, Model>(),
    leafs = new Map<string, Model>();
  const frameFor = (p: Place) => {
    let g = frames.get(p.key);
    if (!g)
      frames.set(
        p.key,
        (g = {
          key: 'sideframe/' + p.key,
          radius: Math.hypot(p.top, p.w * 0.5),
          detail: 10,
          build: (near) => sideFrame(p.st, p.w, p.top, p.lh, p.capped, near),
        }),
      );
    return g;
  };

  const leafFor = (p: Place) => {
    let g = leafs.get(p.key);
    if (!g)
      leafs.set(
        p.key,
        (g = {
          key: 'sideslab/' + p.key,
          radius: Math.hypot(p.lh, leafW(p.w) * 0.5),
          detail: 10,
          build: (near) => sideSlab(p.st, leafW(p.w), p.lh, near),
        }),
      );
    return g;
  };

  // Use the same culling and near/far meshes for every closed door.
  // Only the leaves blown off their hinges move to the dynamic stream.
  return sideRig(ctx, gfx, {
    styles: STYLES,
    frame: (p) => stock.place(frameFor(p), p.m),
    slab: (p, m, present) => stock.place(leafFor(p), m, 0xffffff, present),
    moving: (p) =>
      meshEntity(ctx.mesh(leafFor(p).build(true)), sceneryMat, undefined, 'side-leaves'),
    invalidateClosed: () => stock.invalidate(),
    flatHeight: 0.099,
    dust: [0xcaba9e, 0xaa9e8a, 0xd1c3ad],
    shards: 51,
    puffs: 29,
    puffLife: [0.79, 1.27],
    landingLife: [0.64, 1.11],
    chip: flake,
    cloud: () => make(quad()),
    dustMaterial: mist,
    drawBit(p, dust, data, o) {
      const age = p.max - p.life,
        k = p.life / p.max;

      if (dust) {
        const span = p.size * (1.11 + 3.39 * Math.sqrt(1 - k));
        data[o] = span * 1.36;
        data[o + 1] = span;
        data[o + 2] = p.ry * DEG + 0.049 * p.spin * DEG * age;
        data[o + 3] = p.rx;
        data[o + 4] = 1 - k;
        data[o + 12] = p.x;
        data[o + 13] = p.y;
        data[o + 14] = p.z;
      } else {
        const s = p.size * Math.min(1, k * 4);
        _s.set(0.027 * s, 0.089 * s, 0.008 * s);
        _q.setFromEulerAngles(
          p.rx + p.spin * age,
          p.ry + p.spin * 0.6 * age,
          p.rx - p.spin * 0.23 * age,
        );
        _m.setTRS(_v.set(p.x, p.y, p.z), _q, _s);
        data.set(_m.data, o);
      }
      data[o + 19] = dust ? 0.91 * k : 1;
    },
  });
}
