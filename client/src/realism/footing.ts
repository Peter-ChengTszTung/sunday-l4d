// Presentation-only support surfaces. Simulation height remains a continuous
// ramp, while a sole rests on a particular tread or rung. All distances
// in the flight description are metres in map space.
import type { Vec3 } from 'playcanvas';
import { TILE, STOREY } from '../../../shared/constants';
import { type Level, type Ramp, RAMP_DX, RAMP_DZ, F } from '../../../shared/level';
import { ease, clamp, tau } from './forge';
import { ANKLE } from './skeleton';

const { min, max, abs, cos, sin, hypot, floor, round } = Math;
export const ladderFoot = 0.12,
  ladderLip = 0.05,
  rungSpacing = 0.3,
  rungWidth = 0.07;
const climbRun = TILE - ladderFoot - ladderLip;
const rungY = (STOREY * rungSpacing) / hypot(STOREY, climbRun);

export function flight(level: Level, r: Ramp) {
  const x = RAMP_DX[r.dir],
    z = RAMP_DZ[r.dir];
  const cells = x ? r.x1 - r.x0 + 1 : r.z1 - r.z0 + 1;
  const width = (x ? r.z1 - r.z0 + 1 : r.x1 - r.x0 + 1) * TILE;
  const road = level.def.floor[level.node(r.x0, r.z0, r.lv)] === F.ASPHALT && width > 4.7;
  const count = cells * max(3, round(STOREY / cells / 0.2));
  const run = (cells * TILE) / count;
  const rise = STOREY / count;
  return { x, z, cells, road, run, rise, count, ladder: r.ladder, base: r.lv * STOREY };
}
type Flight = ReturnType<typeof flight>;
const flights = new WeakMap<Level, Map<number, Flight>>();
function lookup(L: Level, n: number) {
  let map = flights.get(L);
  if (!map) {
    map = new Map();
    for (const r of L.def.ramps) {
      const info = flight(L, r);
      for (let z = r.z0; z <= r.z1; z++)
        for (let x = r.x0; x <= r.x1; x++) map.set(L.node(x, z, r.lv), info);
    }
    flights.set(L, map);
  }
  return map.get(n);
}
const lerp = (x: number, y: number, t: number) => x + (y - x) * t;
function snap(x: number, w: number) {
  const i = floor(x);
  return i + ease((x - i - 0.5 + w) / (2 * w));
}

export class Footing {
  private active?: Flight;
  private y = 0;
  private scale = 1;
  private h = 0;
  private x = 0;
  private z = 0;
  private phase = 0;
  climb = 0;
  slope = 0;
  reset() {
    this.active = undefined;
    this.climb = this.slope = 0;
  }
  locate(L: Level | null, x: number, y: number, z: number, yaw: number, scale = 1) {
    if (!L || L.levels < 2 || !L.def.ramps.length) return this.reset();
    const c = floor(z / TILE) * L.W + floor(x / TILE);
    let k = 0;
    for (; k < L.levels - 1; k++) if (L.def.ramp[k * L.WH + c]) break;
    if (k >= L.levels - 1) return this.reset();
    const n = L.nodeAt(x, y, z);
    const f = L.def.ramp[n] && lookup(L, n);
    if (!f) return this.reset();
    const ground = L.heightAt(n, x, z);
    if (abs(y - ground) > 0.184) return this.reset();
    this.active = f;
    this.scale = scale;
    this.h = ground - f.base;
    this.y = y - f.base;
    this.x = cos(yaw) * f.x - sin(yaw) * f.z;
    this.z = sin(yaw) * f.x + cos(yaw) * f.z;
    const edge = min(this.h, STOREY - this.h);
    this.slope = ease(edge / (f.ladder ? 0.451 : 0.218));
    this.climb = f.ladder ? this.slope : 0;
    this.phase = (tau * this.h) / (4 * rungY);
  }
  // Keep the breastbone behind a slanted ladder. Offset the pelvis in the
  // wearer's coordinate frame even when the player looks across the flight.
  seat(hip: Vec3, weight: number) {
    const f = this.active;
    if (!f) return;
    const side = f.ladder ? -0.091 : 0.023;
    hip.x += this.x * side * this.slope;
    hip.z += this.z * side * this.slope;
    const drop = (f.ladder ? 0.09 : f.road ? 0.021 : 0.064) * (1 - 0.736 * weight);
    hip.y -= this.slope * drop;
  }
  lean() {
    return this.slope * -this.z * (this.climb ? 0.186 : 0.092);
  }
  foot(end: Vec3, s: number, lift: number, yaw: number, pitch: number) {
    const f = this.active,
      w = this.slope;
    if (!f || w <= 0) return pitch;
    const height = this.h,
      scale = this.scale;
    if (f.ladder) {
      // Fingers and toes follow alternate arcs. Pass the boot behind the
      // rung during recovery, then lower the ball onto its top surface.
      const beat = sin(this.phase) * s;
      const desired = height + (0.114 + 0.132 * beat) * scale;
      const top = rungWidth * 0.5;
      const target =
        clamp(snap((desired - top) / rungY, 0.211), 1, floor(STOREY / rungY)) * rungY + top;
      const along = ((target * climbRun) / STOREY + ladderFoot - (height * TILE) / STOREY) / scale;
      const off = (0.083 + 0.069 * beat * beat) * this.z;
      const shift = along + off - 0.068 * max(0, s * cos(this.phase));
      const lateral = s * 0.137;
      const fx = -this.z * lateral + this.x * shift;
      const fz = this.x * lateral + this.z * shift;
      const face = ease((-this.z + 0.03) * 1.4);
      end.x = lerp(end.x, lerp(s * 0.139, fx, face), w);
      end.z = lerp(end.z, lerp(0, fz, face), w);
      end.y = lerp(end.y, ANKLE + (target - this.y) / scale + 0.018, w);
      return lerp(pitch, -0.158, w);
    }
    const x = end.x - 0.048 * sin(yaw),
      z = end.z - 0.048 * cos(yaw);
    const ground = height + ((x * this.x + z * this.z) * scale * f.rise) / f.run;
    let y = ground;
    if (!f.road) {
      const u = ground / f.rise - 0.5;
      const tread = lerp(round(u), snap(u, 0.394), ease(lift / 0.116));
      y = clamp((tread + 0.5) * f.rise, 0, STOREY);
      const shift = (((tread - u) * f.run) / scale) * w;
      end.x += this.x * shift;
      end.z += this.z * shift;
    }
    end.y += w * ((y - this.y) / scale + (f.road ? 0.006 : 0.012 + 0.066 * ease(lift / 0.086)));
    return pitch;
  }
  // A free hand finds a higher rung as weight moves onto the opposite
  // foot. A held item remains on its own author-provided target.
  reach(end: Vec3, s: number, arm: Vec3, span: number) {
    const w = this.climb * ease((-this.z - 0.17) / 0.62);
    if (w <= 0) return 0;
    // Intersect the reach sphere with the slope. The metacarpals, not
    // the wrist, meet the rung. Above the last rung, follow the hoop.
    const m = climbRun / STOREY;
    const offset = (ladderFoot + this.y * m - (this.h * TILE) / STOREY) / this.scale - 0.072;
    const lateral = s * 0.192;
    const ax = arm.x + this.z * lateral,
      az = arm.z - this.x * lateral;
    const toArm = this.x * ax + this.z * az - offset;
    const across = -this.z * ax + this.x * az;
    const closestY = (toArm * m + arm.y) / (1 + m * m);
    const d2 = (closestY - arm.y) ** 2 + (closestY * m - toArm) ** 2 + across * across;
    const limit = closestY + Math.sqrt(max(0, ((span - 0.009) ** 2 - d2) / (1 + m * m)));
    const desired = this.h + (arm.y + 0.086 - 0.176 * s * sin(this.phase + 0.44)) * this.scale;
    const last = (this.y + limit * this.scale) / rungY;
    // Begin transferring when a rung is about to enter the reach arc.
    const full = floor(last);
    const ceiling = full - 1 + ease((last - full) / 0.282);
    const rung = min(ceiling, snap(desired / rungY, 0.198)) * rungY;
    const rise = ease((desired - STOREY + 0.142) / 0.29);
    const target = lerp(rung, min(desired, STOREY + 0.765), rise);
    const side = lerp(lateral, s * 0.323, rise);
    const d = offset + ((min(target, STOREY) - this.y) * m) / this.scale;
    end.x = lerp(end.x, -side * this.z + this.x * d, w);
    end.z = lerp(end.z, side * this.x + this.z * d, w);
    end.y = lerp(end.y, (target - this.y) / this.scale, w);
    return w;
  }
}
