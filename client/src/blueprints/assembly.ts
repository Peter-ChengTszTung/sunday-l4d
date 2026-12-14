// Coordinate frames and attachment points belong to the placement, regardless
// of whether a renderer draws the part as a toon primitive or machined stock.
import * as pc from 'playcanvas';
import { STOREY, TILE } from '../../../shared/constants';
import type { Prop } from '../../../shared/level';
import { type Geo, box, sphere, trs } from '../geo';
import type { FogSource } from '../atmo';
import type { LookKit } from '../proplooks';
import { evalBlueprint, type EvalPart, type PropBlueprint } from './index';

const T = TILE;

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
export function faceOpenYaw(p: Prop, open?: (tx: number, tz: number) => boolean): number {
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

/** Some older road placements use a skew relative to the parking bay.
 * Limit the rotation of mirrors into the next walkable lane. */
export function parkingAngle(p: Prop) {
  const { PI, abs, round, min, max } = Math;
  const axis = p.w > p.d ? PI * 0.5 : 0;
  let requested = p.rot ?? axis;
  if (p.w !== p.d && abs(Math.cos(requested - axis)) < Math.SQRT1_2) requested += PI * 0.5;
  const heading = p.w === p.d ? requested : axis + round((requested - axis) / PI) * PI;
  const cap = p.type === 'car' ? 0.074 : p.type === 'van' ? 0.028 : min(p.w, p.d) > 2 ? 0.18 : 0.04;
  const skew = max(-cap, min(cap, requested - heading));
  return { yaw: heading + skew, skew };
}

export function assemble(
  bp: PropBlueprint,
  p: Prop,
  open?: (tx: number, tz: number) => boolean,
  waterY?: number,
) {
  const cx = (p.x + p.w / 2) * T;
  const cz = (p.z + p.d / 2) * T;
  const y0 =
    p.type === 'barge' && (p.lv ?? 0) === 0 && waterY !== undefined
      ? waterY - 0.04
      : (p.lv ?? 0) * STOREY;
  const len = Math.max(p.w, p.d) * T;

  let yaw = p.rot ?? (p.w > p.d ? Math.PI / 2 : 0);
  if (bp.faceOpen) {
    if (p.rot !== undefined) yaw = p.rot + Math.PI;
    else yaw = faceOpenYaw(p, open);
  }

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

  // A leg, bumper or fallen slab at actor height must stay in the
  // occupied rectangle. Allow overhead arches, yards and lamp heads.
  if (bp.id === 'car_kit' || bp.id === 'van_kit') yaw = parkingAngle(p).yaw;
  let x = 0,
    z = 0,
    minY = 0;
  for (const part of res.parts) {
    if (!part.solid || part.kind === 'sign' || part.aabb.min[1] > 1.94) continue;
    const { min, max } = part.aabb;
    x = Math.max(x, -min[0], max[0]);
    z = Math.max(z, -min[2], max[2]);
    minY = Math.min(minY, min[1]);
  }
  const halfW = p.w * T * 0.5,
    halfD = p.d * T * 0.5;
  // Prefer a quarter turn to flattening a table or a buffer stop sideways.
  const extent = (a: number) => Math.abs(Math.cos(a)) * x + Math.abs(Math.sin(a)) * z;
  const crosses = (a: number) => Math.max(extent(a) / halfW, extent(a - Math.PI / 2) / halfD);
  const ratio = crosses(yaw);
  if (p.w !== p.d && ratio > 1.001 && crosses(yaw + Math.PI / 2) < ratio - 0.001)
    yaw += Math.PI / 2;
  const fit = (half: number, span: number) => (span > half + 0.001 ? (half - 0.004) / span : 1);
  const root = trs(cx, y0 - minY, cz, 0, yaw, 0);
  const fitX = fit(halfW, extent(yaw));
  const fitZ = fit(halfD, extent(yaw - Math.PI / 2));
  // Scale in world axes around the pivot, never the world position.
  for (let j = 0; j < 12; j += 4) {
    root.data[j] *= fitX;
    root.data[j + 2] *= fitZ;
  }
  return { root, res, skin: effSkin };
}

export function attachment(
  bp: PropBlueprint,
  pt: EvalPart,
  root: pc.Mat4,
  kit?: LookKit,
  fog?: FogSource[],
) {
  const [x, y, z] = pt.pos;
  const [rx, ry, rz] = pt.rot;
  const [sx, sy] = pt.size;
  const at = (m: pc.Mat4) => root.clone().mul(m);
  switch (pt.kind) {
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
