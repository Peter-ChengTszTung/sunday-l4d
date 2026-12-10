// PlayCanvas Batch + LookKit renderer for evaluated PropBlueprints.
// Emits directly into the caller's per-chunk static Batch with zero extra draw calls.
import * as pc from 'playcanvas';
import { STOREY, TILE } from '../../../shared/constants';
import type { Prop } from '../../../shared/level';
import { type Geo, box, capsule, cylinder, ring, sphere, trs } from '../geo';
import type { Batch } from '../gfx';
import type { FogSource } from '../atmo';
import type { LookKit } from '../proplooks';
import { evalBlueprint, type PropBlueprint } from './index';

const T = TILE;
const CUBE = box();
const CYL = cylinder(14);
const CONE = cylinder(10, 0, 1);
const BALL = sphere(10, 7);
const DOME = sphere(10, 5, Math.PI / 2);
const CAPS = capsule(1, 1, 10, 4);
const PRISM: Geo = (() => {
  const g = box(),
    pos = g.pos.slice();
  for (let i = 0; i < pos.length; i += 3) if (pos[i + 1] > 0) pos[i] = 0;
  return { ...g, pos };
})();
const BAG: Geo = (() => {
  const g = sphere(10, 8),
    k = 0.62,
    f = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
  const pos: number[] = [],
    nor: number[] = [];
  for (let i = 0; i < g.pos.length; i += 3) {
    const x = g.pos[i],
      y = g.pos[i + 1],
      z = g.pos[i + 2];
    pos.push(f(x, k), f(y, k), f(z, k));
    const nx = f(x, 2 - k),
      ny = f(y, 2 - k),
      nz = f(z, 2 - k),
      l = Math.hypot(nx, ny, nz) || 1;
    nor.push(nx / l, ny / l, nz / l);
  }
  return { ...g, pos, nor };
})();

const _q = new pc.Quat();
const _axis = new pc.Vec3();

function spanMat(
  a: readonly [number, number, number],
  c: readonly [number, number, number],
  r: number,
): pc.Mat4 {
  const dx = c[0] - a[0],
    dy = c[1] - a[1],
    dz = c[2] - a[2],
    len = Math.hypot(dx, dy, dz) || 1e-6;
  _axis.set(dz, 0, -dx);
  if (_axis.lengthSq() < 1e-12) _q.setFromAxisAngle(pc.Vec3.RIGHT, dy < 0 ? 180 : 0);
  else
    _q.setFromAxisAngle(
      _axis.normalize(),
      (Math.acos(Math.max(-1, Math.min(1, dy / len))) * 180) / Math.PI,
    );
  return new pc.Mat4().setTRS(
    new pc.Vec3((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2),
    _q,
    new pc.Vec3(r, len, r),
  );
}

function openSideOf(p: Prop, open?: (tx: number, tz: number) => boolean): number {
  if (!open) return 0;
  let a = 0,
    c = 0;
  if (p.w >= p.d) {
    for (let x = p.x; x < p.x + p.w; x++) {
      if (open(x, p.z + p.d)) a++;
      if (open(x, p.z - 1)) c++;
    }
  } else {
    for (let z = p.z; z < p.z + p.d; z++) {
      if (open(p.x + p.w, z)) a++;
      if (open(p.x - 1, z)) c++;
    }
  }
  return a > c ? 1 : c > a ? -1 : 0;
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

  const cx = (p.x + p.w / 2) * T;
  const cz = (p.z + p.d / 2) * T;
  const y0 = (p.lv ?? 0) * STOREY;
  const len = Math.max(p.w, p.d) * T;

  let yaw = p.rot ?? (p.w > p.d ? Math.PI / 2 : 0);
  if (bp.faceOpen) {
    if (p.rot !== undefined) yaw = p.rot + Math.PI;
    else {
      const s = openSideOf(p, open);
      if (p.w >= p.d) yaw = s < 0 ? 0 : Math.PI;
      else yaw = s < 0 ? Math.PI / 2 : -Math.PI / 2;
    }
  }

  const root = trs(cx, y0, cz, 0, yaw, 0);
  const at = (m: pc.Mat4) => root.clone().mul(m);

  const res = evalBlueprint(bp, {
    skin: p.skin,
    color: p.color,
    propType: p.type,
    propLen: len,
  });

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
        b.add(CAPS, pt.color, at(trs(x, y, z, rx, ry, rz, sx, sy, sz)), pt.outline, pt.outlineTh);
        break;
      case 'prism':
        b.add(PRISM, pt.color, at(trs(x, y, z, rx, ry, rz, sx, sy, sz)), pt.outline, pt.outlineTh);
        break;
      case 'bag':
        b.add(BAG, pt.color, at(trs(x, y, z, rx, ry, rz, sx, sy, sz)), pt.outline, pt.outlineTh);
        break;
      case 'ring':
        b.add(
          ring(sx, sz, 20),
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
      case 'sign':
        if (kit && pt.text) {
          kit.sign(pt.text, at(trs(x, y, z, rx, ry, rz)), sx, sy, pt.color, pt.color2);
        }
        break;
      case 'halo':
        if (kit?.halo) {
          const v = at(trs(x, y, z)).getTranslation();
          kit.halo(v.x, v.y, v.z, sx, pt.color, pt.nightK);
        }
        break;
      case 'blink':
        if (kit) {
          const v = at(trs(x, y, z)).getTranslation();
          kit.blink(v.x, v.y, v.z, sx, pt.color);
        }
        break;
      case 'fog':
        if (fog) {
          const v = at(trs(x, y, z)).getTranslation();
          fog.push({ x: v.x, y: v.y, z: v.z, dx: 0, dy: 1, dz: 0, rise: sx || 1 });
        }
        break;
    }
  }
  return true;
}
