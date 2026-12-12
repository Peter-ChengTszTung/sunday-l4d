import { F, hash2, type Level } from '../../../shared/level';
import type { Suspension } from './suspension';
import type { Step } from '../sound/foley';
import type { Pace } from './carriage';
const { sin, cos, min, abs, hypot } = Math;
interface Transfer {
  left: number;
  x: number;
  z: number;
  at: number;
  grit: boolean;
}
type Motion = Pick<Pace, 'surge' | 'side'>;
/** Cosmetic contacts, called by the stride clock independently of Web Audio.
 * A plant makes an impression on soft ground. Water or mud on survivors'
 * boots transfers between surfaces for a few steps, including indoors. */
export class Tracks {
  private now = 0;
  private film = new Map<number, Transfer>();
  onBrush?: (x: number, y: number, z: number, speed: number, mass: number) => void;
  constructor(private air: Suspension) {}
  reset() {
    this.now = 0;
    this.film.clear();
  }
  update(dt: number) {
    this.now += dt;
    if (this.film.size)
      for (const [id, state] of this.film) if (this.now - state.at > 6) this.film.delete(id);
  }
  plant(level: Level, id: number, yaw: number, info: Step, travel?: Motion) {
    const side = info.foot & 1 ? 1 : -1;
    const actor = !!info.infected;
    const size = actor ? min(1.42, info.mass ?? 1) : 1;
    const v = info.speed;
    if (v < 0.18 || v > 15) return;
    const s = sin(yaw),
      c = cos(yaw);
    const cross = side * 0.118 * size + (0.061 * (travel?.side ?? 0)) / v;
    const advance = 0.067 + (0.084 * (travel?.surge ?? v)) / v;
    const x = info.x + c * cross - s * advance,
      z = info.z - s * cross - c * advance,
      y = info.y;
    const floor = level.floorAt(x, y, z);
    const n = level.nodeAt(x, y, z);
    if (floor === F.NONE || floor === F.WATER || level.def.ramp[n] || level.isLadder(n)) return;
    if (abs(level.floorBelow(x, y + 0.14, z) - y) > 0.023) return;
    this.onBrush?.(x, y, z, v, size);
    const beach = floor === F.DIRT && level.def.id === 'ch6a';
    const dirt = floor === F.DIRT || floor === F.GRASS;
    const soaked = level.def.id === 'ch1' && (floor === F.ASPHALT || floor === F.SIDEWALK);
    let carried = false,
      dry = false,
      strength = 1;
    if (!actor) {
      const prev = this.film.get(id);
      if (dirt || soaked) {
        const p = prev ?? { left: 0, at: 0, x, z, grit: false };
        p.at = this.now;
        p.left = dirt ? 4 : 6;
        p.grit = dirt;
        p.x = x;
        p.z = z;
        this.film.set(id, p);
      } else if (prev && this.now - prev.at < 5 && hypot(prev.x - x, prev.z - z) < 2.78) {
        dry = prev.grit;
        carried = true;
        strength = prev.left / (dry ? 4 : 6);
        prev.x = x;
        prev.z = z;
        if (--prev.left <= 0) this.film.delete(id);
      } else if (prev) this.film.delete(id);
    }
    if (!dirt && !soaked && !carried) return;
    const seed = hash2(Math.round(x * 13) + id, Math.round(z * 19) + side);
    const angle = yaw - side * (0.086 + seed * 0.08) - ((travel?.side ?? 0) / v) * 0.21;
    const tall = actor && size > 1.13;
    const scale = (actor ? 0.087 : 0.099) * size;
    const alpha =
      (beach ? 0.721 : dry ? 0.407 : floor === F.GRASS ? 0.291 : soaked ? 0.386 : 0.51) * strength;
    const colour = beach ? 0x473a2b : dirt || dry ? 0x47321e : 0x10151e;
    const life = beach ? 26 : dirt ? 13 : soaked ? 3.1 : 6.92;
    // Outside paper-thin lips around water or stairs a tilted quad
    // could bridge the drop. Require the toe and heel on the same floor.
    for (let i = -1; i <= 1; i += 2) {
      const tx = x + i * s * 0.16 * size,
        tz = z + i * c * 0.16 * size;
      if (
        level.floorAt(tx, y, tz) === F.WATER ||
        abs(level.floorBelow(tx, y + 0.14, tz) - y) > 0.018
      )
        return;
    }
    const pigment = side * (actor ? 3 : beach ? 2 : 1);
    this.air.impression(
      x,
      y + 0.009 + seed * 0.002,
      z,
      scale,
      colour,
      alpha * (tall ? 1.1 : 1),
      life,
      angle,
      pigment,
      seed * 97,
    );
  }
}
