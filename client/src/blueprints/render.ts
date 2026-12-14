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

/** Unit ridge prism (ridge along Z) with recomputed slanted face normals. */
export const PRISM: Geo = (() => {
  const g = box(),
    pos = g.pos.slice(),
    nor = g.nor.slice();
  for (let i = 0; i < pos.length; i += 3) if (pos[i + 1] > 0) pos[i] = 0;
  // Recompute flat face normals for each triangle so slanted sides shade accurately
  const outPos: number[] = [],
    outNor: number[] = [],
    outUv: number[] = [],
    outIdx: number[] = [];
  for (let t = 0; t < g.idx.length; t += 3) {
    const i0 = g.idx[t] * 3,
      i1 = g.idx[t + 1] * 3,
      i2 = g.idx[t + 2] * 3;
    const ax = pos[i0],
      ay = pos[i0 + 1],
      az = pos[i0 + 2];
    const bx = pos[i1],
      by = pos[i1 + 1],
      bz = pos[i1 + 2];
    const cx = pos[i2],
      cy = pos[i2 + 1],
      cz = pos[i2 + 2];
    const e1x = bx - ax,
      e1y = by - ay,
      e1z = bz - az;
    const e2x = cx - ax,
      e2y = cy - ay,
      e2z = cz - az;
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-6) continue; // drop degenerate collapsed top face
    const base = outPos.length / 3;
    outPos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    outNor.push(nx / l, ny / l, nz / l, nx / l, ny / l, nz / l, nx / l, ny / l, nz / l);
    outUv.push(0, 0, 1, 0, 0.5, 1);
    outIdx.push(base, base + 1, base + 2);
  }
  void nor;
  return { pos: outPos, nor: outNor, col: [], uv: outUv, idx: outIdx };
})();

/** Plump superquadric sack/bag mesh shared by blueprints and proplooks. */
export const BAG: Geo = (() => {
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

export function spanMat(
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

/**
 * Determine the front yaw for a `faceOpen` blueprint (front is local -Z; yaw = PI faces +Z, 0 faces -Z,
 * -PI/2 faces +X, +PI/2 faces -X). Checks all 4 cardinal walls when `p.w === p.d`.
 */
function faceOpenYaw(p: Prop, open?: (tx: number, tz: number) => boolean): number {
  if (!open) return p.w >= p.d ? Math.PI : -Math.PI / 2;
  if (p.w === p.d) {
    const oS = open(p.x, p.z + 1);
    const oN = open(p.x, p.z - 1);
    const oE = open(p.x + 1, p.z);
    const oW = open(p.x - 1, p.z);
    // Prefer facing directly away from a backing wall into open floor
    if (!oN && oS) return Math.PI; // backed by north wall → face south (+Z)
    if (!oS && oN) return 0; // backed by south wall → face north (-Z)
    if (!oW && oE) return -Math.PI / 2; // backed by west wall → face east (+X)
    if (!oE && oW) return Math.PI / 2; // backed by east wall → face west (-X)
    return Math.PI;
  }
  let a = 0,
    c = 0;
  if (p.w > p.d) {
    for (let x = p.x; x < p.x + p.w; x++) {
      if (open(x, p.z + p.d)) a++;
      if (open(x, p.z - 1)) c++;
    }
    return c > a ? 0 : Math.PI;
  }
  for (let z = p.z; z < p.z + p.d; z++) {
    if (open(p.x + p.w, z)) a++;
    if (open(p.x - 1, z)) c++;
  }
  return c > a ? Math.PI / 2 : -Math.PI / 2;
}

const WARNED_ERRORS = new Set<string>();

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
  const y0 =
    p.type === 'barge' && (p.lv ?? 0) === 0 && kit?.waterY !== undefined
      ? kit.waterY - 0.04
      : (p.lv ?? 0) * STOREY;
  const len = Math.max(p.w, p.d) * T;

  let yaw = p.rot ?? (p.w > p.d ? Math.PI / 2 : 0);
  if (bp.faceOpen) {
    if (p.rot !== undefined) yaw = p.rot + Math.PI;
    else yaw = faceOpenYaw(p, open);
  }

  const root = trs(cx, y0, cz, 0, yaw, 0);
  const at = (m: pc.Mat4) => root.clone().mul(m);

  // Varied maritime hull/cabin liveries across Ch1 canal narrowboats so barges are never identical teal clones (`a3_23`–`34`)!
  let effSkin = p.skin;
  if (bp.id === 'ferry_vessel_kit' && p.skin === 'canal_narrowboat' && p.color === undefined) {
    const palettes = [
      { hull: 0x1e4d4f, cabin: 0x2a6b6e, stripe: 0xd9383a, roof: 0x7a2b3b },
      { hull: 0x5c2b35, cabin: 0x7a3846, stripe: 0xf2c14e, roof: 0x2e2a40 },
      { hull: 0x243854, cabin: 0x344e70, stripe: 0xe87b35, roof: 0x4b3b36 },
      { hull: 0x3b4d36, cabin: 0x4f6648, stripe: 0xebd9b4, roof: 0x6b3a2e },
    ];
    const pal = palettes[Math.abs(p.x * 7 + p.z * 13) % palettes.length];
    effSkin = { base: 'canal_narrowboat', ...pal };
  }
  const res = evalBlueprint(bp, {
    skin: effSkin,
    color: p.color,
    propType: p.type,
    propLen: len,
  });
  if (res.errors.length) {
    for (const err of res.errors) {
      if (!WARNED_ERRORS.has(err)) {
        WARNED_ERRORS.add(err);
        console.warn(`[blueprint:${bp.id}] ${err}`);
      }
    }
  }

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
      case 'sign':
        if (kit && pt.text) {
          const lit =
            bp.id === 'rooftop_billboard_kit' ||
            bp.id === 'neon_marquee_kit' ||
            bp.id === 'dead_shuttle';
          kit.sign(pt.text, at(trs(x, y, z, rx, ry, rz)), sx, sy, pt.color, pt.color2, lit);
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
