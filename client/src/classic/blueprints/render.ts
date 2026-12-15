// PlayCanvas Batch + LookKit renderer for evaluated PropBlueprints.
// Emits directly into the caller's per-chunk static Batch with zero extra draw calls.
import * as pc from 'playcanvas';
import type { Prop } from '../../../../shared/level';
import { type Geo, box, capsule, cylinder, ring, sphere, trs } from '../../geo';
import type { Batch } from '../gfx';
import type { FogSource } from '../atmo';
import type { LookKit } from '../proplooks';
import type { PropBlueprint } from '../../blueprints/index';
import { assemble, attachment, BAG, PRISM, spanMat } from '../../blueprints/assembly';
export { BAG, PRISM, spanMat, faceOpenYaw } from '../../blueprints/assembly';

const CUBE = box();
const CYL = cylinder(14);
const CONE = cylinder(10, 0, 1);
const BALL = sphere(10, 7);
const DOME = sphere(10, 5, Math.PI / 2);
const CAPS_CACHE = new Map<string, Geo>();
const RING_CACHE = new Map<string, Geo>();

function getCapsule(r: number, len: number): Geo {
  const key = `${r.toFixed(3)}:${len.toFixed(3)}`;
  let g = CAPS_CACHE.get(key);
  if (!g) {
    g = capsule(r, len, 10, 4);
    CAPS_CACHE.set(key, g);
  }
  return g;
}

function getRing(inner: number, outer: number): Geo {
  const key = `${inner.toFixed(3)}:${outer.toFixed(3)}`;
  let g = RING_CACHE.get(key);
  if (!g) {
    g = ring(inner, outer, 20);
    RING_CACHE.set(key, g);
  }
  return g;
}

export function drawBlueprint(
  bp: PropBlueprint,
  b: Batch,
  p: Prop,
  fog?: FogSource[],
  open?: (tx: number, tz: number) => boolean,
  kit?: LookKit,
): boolean {
  if (!bp.types.includes(p.type)) return false;

  const { root, res } = assemble(bp, p, open, kit?.waterY);
  const at = (m: pc.Mat4) => root.clone().mul(m);
  for (const pt of res.parts) {
    const [x, y, z] = pt.pos;
    const [rx, ry, rz] = pt.rot;
    const [sx, sy, sz] = pt.size;

    switch (pt.kind) {
      case 'box':
        b.add(CUBE, pt.color, at(trs(x, y, z, rx, ry, rz, sx, sy, sz)), pt.outline, pt.outlineTh);
        break;
      case 'cyl':
        b.add(CYL, pt.color, at(trs(x, y, z, rx, ry, rz, sx, sy, sz)), pt.outline, pt.outlineTh);
        break;
      case 'cone':
        b.add(CONE, pt.color, at(trs(x, y, z, rx, ry, rz, sx, sy, sz)), pt.outline, pt.outlineTh);
        break;
      case 'sphere':
        b.add(BALL, pt.color, at(trs(x, y, z, rx, ry, rz, sx, sy, sz)), pt.outline, pt.outlineTh);
        break;
      case 'dome':
        b.add(DOME, pt.color, at(trs(x, y, z, rx, ry, rz, sx, sy, sz)), pt.outline, pt.outlineTh);
        break;
      case 'capsule':
        b.add(
          getCapsule(sx, sy),
          pt.color,
          at(trs(x, y, z, rx, ry, rz, 1, 1, 1)),
          pt.outline,
          pt.outlineTh,
        );
        break;
      case 'prism':
        b.add(PRISM, pt.color, at(trs(x, y, z, rx, ry, rz, sx, sy, sz)), pt.outline, pt.outlineTh);
        break;
      case 'bag':
        b.add(BAG, pt.color, at(trs(x, y, z, rx, ry, rz, sx, sy, sz)), pt.outline, pt.outlineTh);
        break;
      case 'ring':
        b.add(
          getRing(sx, sz),
          pt.color,
          at(trs(x, y, z, rx, ry, rz, 1, 1, 1)),
          pt.outline,
          pt.outlineTh,
        );
        break;
      case 'rod':
        if (pt.from && pt.to)
          b.add(CYL, pt.color, at(spanMat(pt.from, pt.to, pt.r ?? 0.03)), pt.outline, pt.outlineTh);
        break;
      case 'bar':
        if (pt.from && pt.to)
          b.add(
            CUBE,
            pt.color,
            at(spanMat(pt.from, pt.to, pt.r ?? 0.04)),
            pt.outline,
            pt.outlineTh,
          );
        break;
      case 'glow': {
        const m = at(trs(x, y, z, rx, ry, rz, sx, sy, sz));
        if (kit?.glow) kit.glow(CUBE, pt.color, m);
        else b.add(CUBE, pt.color, m, 'none');
        break;
      }
      default:
        attachment(bp, pt, root, kit, fog);
    }
  }
  return true;
}
