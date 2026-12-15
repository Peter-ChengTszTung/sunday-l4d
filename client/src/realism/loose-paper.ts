// Local secondary motion. A flyer's home cell and printing depend only on
// level data. Its short flight is cosmetic and cannot affect a ray or step.
import { STOREY, TILE } from '../../../shared/constants';
import { F, hash2, isIndoor, type Level } from '../../../shared/level';
import { seedStream } from './grain';
import type { Point } from './suspension';
const { abs, floor, min, max, cos, sin, exp, sqrt, PI } = Math;
const block = 4,
  span = block * TILE;
export const PAPER_LIMIT = 368;
export const PAPER_RADIUS = 23;
interface Sheet extends Point {
  lv: number;
  ink: number;
  size: number;
  dirt: number;
  angle: number;
  bend: number;
  roll: number;
  lift: number;
  phase: number;
  gust: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  last: number;
}

const at = (L: Level, tx: number, tz: number, lv: number) => {
  if (!L.inBounds(tx, tz)) return false;
  const n = L.node(tx, tz, lv),
    d = L.def;
  return (
    !d.solid[n] &&
    !d.ramp[n] &&
    !d.ladder[n] &&
    !d.air[n] &&
    d.doorCell[n] < 0 &&
    d.floor[n] !== F.NONE &&
    d.floor[n] !== F.WATER
  );
};
// Check the whole swept footprint before accepting a landing, including
// diagonally adjacent pillars, ramps and the gaps along a mezzanine.
export function paperSupport(L: Level, x: number, z: number, lv: number, r: number) {
  const x1 = floor((x + r) / TILE),
    z1 = floor((z + r) / TILE);
  for (let j = floor((z - r) / TILE); j <= z1; j++)
    for (let i = floor((x - r) / TILE); i <= x1; i++) if (!at(L, i, j, lv)) return false;
  return true;
}

// Sizes are full widths. The press has four columns. Dockets, papers
// and maps share a binding axis. Leaves form irregular drifts outdoors.
export const PAGE_WIDTH = [
  0.38, 0.264, 0.35, 0.235, 0.25, 0.24, 0.265, 0.205, 0.18, 0.145, 0.169, 0.159, 0.128, 0.117,
  0.167, 0.095,
];
export const PAGE_ASPECT = [
  1.38, 1.41, 1.07, 1.42, 1.42, 1.34, 1.27, 1.36, 0.71, 1.47, 1.05, 1.55, 1.29, 1.66, 1.14, 1.6,
];
export const sweepRadius = (s: Pick<Sheet, 'size' | 'ink'>) =>
  s.size * (1 + PAGE_ASPECT[s.ink] * 0.12);
const transit = [0, 1, 1, 2, 7, 8, 8, 9, 10, 11],
  hospital = [3, 3, 3, 4, 4, 5, 9, 9, 0, 11],
  freight = [4, 6, 6, 6, 0, 0, 1, 2, 10, 10, 11],
  admission = [2, 4, 5, 7, 7, 7, 8, 8, 8, 11],
  street = [0, 0, 1, 1, 2, 4, 6, 7, 9, 10, 10, 11];
function group(L: Level, tx: number, tz: number, lv: number, items: Sheet[]) {
  const n = L.node(tx, tz, lv);
  if (!at(L, tx, tz, lv)) return;
  const f = L.def.floor[n],
    indoor = isIndoor(f),
    route = L.def.id,
    woods = f === F.GRASS || f === F.DIRT;
  const test = hash2(n + L.W, tx + L.H * lv + 357);
  // Most of the scattered material has been swept to the edges of rooms.
  if (test > 0.126) return;
  const edge =
    !at(L, tx - 1, tz, lv) ||
    !at(L, tx + 1, tz, lv) ||
    !at(L, tx, tz - 1, lv) ||
    !at(L, tx, tz + 1, lv);
  if (
    test >
    (woods ? 0.062 : indoor ? 0.056 : f === F.SIDEWALK ? 0.039 : 0.027) * (edge ? 2.21 : 1)
  )
    return;
  const r = seedStream(0x31d6bd ^ Math.imul(L.W, n + 71));
  const leaves = woods || (!indoor && (route === 'ch4' || r() < 0.264));
  const set =
    route === 'ch2' && indoor
      ? hospital
      : route === 'ch3' || route === 'ch5a'
        ? freight
        : route.startsWith('ch6')
          ? admission
          : route === 'ch1'
            ? transit
            : street;
  const primary = set[floor(set.length * r())];
  const damp = !indoor && route === 'ch1';
  const len = leaves ? 5 + floor(r() * 12) : 1 + floor(r() ** 1.6 * (indoor ? 10 : 7));
  const x0 = TILE * (tx + 0.23 + r() * 0.54),
    z0 = TILE * (tz + 0.23 + r() * 0.54);
  const line = r() * PI * 2,
    angle = r() * PI * 2;
  for (let i = 0; i < len; i++) {
    const ink = leaves
      ? 12 + floor(r() * 4)
      : i === 0 || r() < 0.53
        ? primary
        : set[floor(r() * set.length)];
    const near = i < 2,
      back = near ? i * r() * 0.254 : (r() - 0.32) * (leaves ? 3.42 : 2.47);
    const cross = (r() - 0.5) * (near ? 0.21 : 1.55);
    const x = x0 + cos(line) * back - sin(line) * cross,
      z = z0 + sin(line) * back + cos(line) * cross;
    const size = PAGE_WIDTH[ink] * (0.78 + 0.49 * r());
    const a = angle + (near ? (0.5 - r()) * 1.03 : r() * PI * 2);
    const dirt = (0.57 + 0.385 * r()) * (damp ? 0.71 : 1);
    const phase = PI * 2 * r();
    const bend = (0.21 + 0.79 * r()) * (damp ? 0.59 : 1);
    if (!paperSupport(L, x, z, lv, sweepRadius({ size, ink }))) continue;
    items.push({
      x,
      y: lv * STOREY,
      z,
      lv,
      size,
      ink,
      angle: a,
      dirt,
      bend,
      roll: 0,
      lift: 0,
      phase,
      gust: indoor ? 0 : damp ? 0.31 : 1,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      last: -10,
    });
  }
}

export class PaperField {
  private cells = new Map<number, Sheet[]>();
  private home = -1;
  private visible: Sheet[] = [];
  private clock = 0;
  private active = new Set<Sheet>();
  private level: Level | null = null;
  get sheets(): readonly Readonly<Sheet>[] {
    return this.visible;
  }
  get time() {
    return this.clock;
  }
  get flying() {
    return this.active.size;
  }
  get blocks() {
    return this.cells.size;
  }
  lifted = 0;
  setLevel(level: Level) {
    this.level = level;
    this.reset();
  }
  reset() {
    this.active.clear();
    this.cells.clear();
    this.visible.length = 0;
    this.home = -1;
    this.lifted = 0;
    this.clock = 0;
  }
  private gather(L: Level, p: Point) {
    const u = floor(p.x / span),
      v = floor(p.z / span),
      k = floor(p.y / STOREY);
    const code = (k * 4096 + v) * 4096 + u;
    if (this.home === code) return;
    this.home = code;
    this.visible.length = 0;
    // Only construct small neighbourhoods close to the eye. Keep kicked
    // items around on short backtracks. Unload the rest as a single unit.
    for (let lv = max(0, k - 1); lv <= min(L.levels - 1, k + 1); lv++) {
      for (let j = max(0, v - 4); j <= v + 4 && j * block < L.H; j++) {
        for (let i = max(0, u - 4); i <= u + 4 && i * block < L.W; i++) {
          const key = (lv * 4096 + j) * 4096 + i;
          let page = this.cells.get(key);
          if (page) this.cells.delete(key);
          else {
            page = [];
            for (let z = j * block; z < (j + 1) * block; z++)
              for (let x = i * block; x < (i + 1) * block; x++) group(L, x, z, lv, page);
          }
          this.cells.set(key, page);
          for (const item of page) this.visible.push(item);
        }
      }
    }
    while (this.cells.size > 336) {
      const first = this.cells.keys().next().value!;
      for (const s of this.cells.get(first)!) this.active.delete(s);
      this.cells.delete(first);
    }
  }
  // The same source events apply to feet, remote contacts and local blasts.
  wake(x: number, y: number, z: number, radius: number, strength: number) {
    if (!Number.isFinite(x + y + z + radius + strength) || radius <= 0 || strength <= 0) return 0;
    let count = 0;
    for (const s of this.visible) {
      const dx = s.x - x,
        dz = s.z - z;
      if (abs(dx) > radius || abs(dz) > radius) continue;
      const dy = s.y + s.lift - y,
        d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= radius * radius || this.clock - s.last < 0.146 || abs(dy) > 2) continue;
      const d = sqrt(d2);
      const fan = min(4.12, strength * (1 - (0.886 * d) / radius) * (0.778 + s.bend * 0.38));
      if (fan < 0.117) continue;
      const a = Math.atan2(dz, dx) + 0.29 * sin(s.phase);
      s.vx = cos(a) * fan * (1.1 + 0.36 * s.bend);
      s.vz = sin(a) * fan * (1.1 + 0.36 * s.bend);
      s.vy = fan * (0.719 + 0.571 * s.bend);
      s.spin = (cos(s.phase) > 0 ? 1 : -1) * fan * (1.18 + 3.026 * s.bend);
      s.last = this.clock;
      this.active.add(s);
      this.lifted++;
      count++;
    }
    return count;
  }
  // Project a pressure front along the current lane. Cover occludes
  // fast wind at paper height. Renew a moving sheet at most four times
  // a second, never pushing it past the bounding floor or into a wall.
  wind(
    x: number,
    y: number,
    z: number,
    ux: number,
    uz: number,
    reach: number,
    width: number,
    strength: number,
    doors: number,
  ) {
    if (
      !this.level ||
      !Number.isFinite(x + y + z + ux + uz + reach + width + strength) ||
      reach <= 0 ||
      width <= 0 ||
      strength <= 0
    )
      return;
    for (const s of this.visible) {
      if (abs(s.y - y) > 0.12 || this.clock - s.last < 0.267) continue;
      const dx = s.x - x,
        dz = s.z - z,
        along = ux * dx + uz * dz,
        cross = ux * dz - uz * dx;
      if (along < 0.19 || along > reach || abs(cross) > width) continue;
      const height = y + 0.39 + min(0.783, s.lift);
      if (!this.level.hasLOS(x, y + 1.013, z, s.x, height, s.z, doors)) continue;
      const fan = strength * (0.684 + 0.317 * s.bend) * (0.94 - (0.22 * along) / reach);
      const jitter = cos(s.phase);
      s.vx = fan * (6.2 * ux - 1.17 * uz * jitter);
      s.vz = fan * (6.2 * uz + 1.17 * ux * jitter);
      s.vy =
        s.lift < 0.168 ? fan * (1.94 + 1.153 * s.bend) : max(s.vy, fan * (1.322 - s.lift * 2.6));
      s.spin = fan * (jitter >= 0 ? 1 : -1) * (3.179 + s.bend * 7.243);
      s.last = this.clock;
      if (!this.active.has(s)) this.lifted++;
      this.active.add(s);
    }
  }
  private advance(L: Level, s: Sheet, dt: number) {
    const gravity = 6.147;
    const fall = 1.32 + 1.64 * s.size;
    const r = sweepRadius(s);
    for (let time = min(0.2, dt); time > 0; time -= 1 / 90) {
      const h = min(time, 1 / 90);
      const lift = max(0, s.lift + (s.vy - 0.5 * gravity * h) * h);
      s.vy = max(-fall, s.vy - gravity * h);
      if (lift <= 0) s.vy = 0;
      const drag = exp(-h * (lift > 0 ? 1.562 : 13));
      const slip = sin(13 * this.clock + s.phase);
      s.roll += (slip * min(0.71, lift * 5) - s.roll) * (1 - exp(-h * 18));
      s.angle += s.spin * h;
      s.spin *= drag;
      s.lift = lift;
      s.vx = (s.vx + lift * h * (2.7 * slip + s.gust)) * drag;
      s.vz = (s.vz + lift * h * (1.1 * slip + 0.4 * s.gust)) * drag;
      const x = s.x + s.vx * h,
        z = s.z + s.vz * h;
      if (paperSupport(L, x, z, s.lv, r)) {
        s.x = x;
        s.z = z;
      } else {
        s.vx *= -0.24;
        s.vz *= -0.24;
        s.spin *= -0.5;
      }
    }
    if (s.lift <= 0 && abs(s.vx) + abs(s.vz) + abs(s.spin) + abs(s.roll) < 0.031) {
      s.roll = s.vx = s.vy = s.vz = s.spin = 0;
      this.active.delete(s);
    }
  }
  update(p: Point, dt: number) {
    if (!this.level) return;
    this.gather(this.level, p);
    if (dt <= 0) return;
    this.clock += dt;
    for (const s of this.active) this.advance(this.level, s, dt);
  }
}
