// Continuous services are hung over a clear strip of a single room.
// Work in tile-centred strips so diffusers, lights and guide boards can
// share a ceiling without relying on room names or camera coordinates.
import { STOREY, TILE } from '../../../shared/constants';
import { PROP_TOP, hash2, isIndoor, type ChapterDef } from '../../../shared/level';
import { desks } from '../blueprints/outpatients';
import { trials } from '../blueprints/clinical';
import { venues } from '../realism/venues';
import type { Counter } from './counters';
export type Span = 'main' | 'trunk' | 'crown' | 'hook';
interface Section {
  key: Span;
  x: number;
  y: number;
  z: number;
  direction: number;
  first: boolean;
  last: boolean;
  variation: number;
  tint: number;
}
type Plan = {
  x: number;
  z: number;
  w: number;
  d: number;
  lv: number;
  key: Span;
  tint: number;
  public?: boolean;
};
const { floor, round, abs, max, min, PI } = Math;
export function servicePlan(
  def: ChapterDef,
  ceiling: (n: number) => number,
  counters: readonly Counter[],
) {
  const blocked = new Uint8Array(def.floor.length);
  const { W, H } = def,
    WH = W * H;
  const sites = venues(def);
  const out: Section[] = [];
  const plans: Plan[] = [];
  for (const s of new Set(sites.values())) {
    if (s.w < 5 || s.d < 5 || s.style === 'carriage' || s.style === 'midway') continue;
    const key =
      s.roof === 'timber' || s.style === 'suite'
        ? 'crown'
        : s.roof === 'dark' || s.deck === 'tread'
          ? 'main'
          : s.style === 'soap' || s.style === 'diner'
            ? 'hook'
            : 'trunk';
    plans.push({ ...s, key, tint: key === 'crown' ? s.dado : key === 'main' ? s.trim : s.ceiling });
  }
  for (const zone of def.areaOverrides ?? []) {
    const { dressing, x0, z0, x1, z1, lv } = zone;
    const medical = dressing === 'hospital' || dressing === 'clinic';
    if (!medical && dressing !== 'industrial' && dressing !== 'library') continue;
    const w = x1 - x0 + 1,
      d = z1 - z0 + 1;
    if (w * d < 91) continue;
    plans.push({
      x: x0,
      z: z0,
      w,
      d,
      lv,
      key: medical ? 'trunk' : dressing === 'library' ? 'crown' : 'main',
      tint: medical ? 0xaab8b1 : 0x8a6136,
      public: true,
    });
  }
  const index = (x: number, z: number, lv: number) => (lv * H + z) * W + x;
  const exclude = (x: number, z: number, lv: number, half: number) => {
    for (let j = floor((z - half) / TILE); j <= floor((z + half) / TILE); j++)
      for (let i = floor((x - half) / TILE); i <= floor((x + half) / TILE); i++)
        blocked[index(i, j, lv)] = 1;
  };
  for (const c of counters) exclude(c.x, c.z, c.site.lv, 1.41);
  for (const l of def.lamps) exclude(l.x, l.z, round((l.y ?? 0) / STOREY), 1.026);
  for (const l of def.decos) {
    if (l.kind === 'trail') continue;
    exclude(l.x, l.z, floor((l.y + 0.01) / STOREY), min(5, max((l.w ?? 1) * 0.5, 1.274)));
  }
  for (const p of def.props) {
    if (
      (PROP_TOP[p.type] ?? 2.8) < 2.653 &&
      p.look !== 'pod' &&
      p.look !== 'glass' &&
      p.type !== 'bed'
    )
      continue;
    for (let i = p.x; i < p.x + p.w; i++)
      for (let j = p.z; j < p.z + p.d; j++) blocked[index(i, j, p.lv ?? 0)] = 1;
  }
  for (const b of desks(def)) exclude(b.x, b.z, round(b.y / STOREY), b.width * 0.5 + 0.119);
  for (const trial of trials(def)) exclude(trial.x, trial.z, round(trial.y / STOREY), 2.7);
  for (const p of plans) {
    const along = p.w > p.d;
    const from = along ? p.x : p.z,
      depth = along ? p.d : p.w;
    const count = along ? p.w : p.d,
      row = along ? p.z : p.x;
    const strips: { r: number; begin: number; end: number; score: number }[] = [];
    const node = (i: number, j: number) => (along ? index(i, j, p.lv) : index(j, i, p.lv));
    const ok = (i: number, j: number) => {
      const n = node(i, j);
      if (
        blocked[n] ||
        !isIndoor(def.floor[n]) ||
        def.doorCell[n] >= 0 ||
        def.ramp[n] ||
        ceiling(n) < 4.13
      )
        return false;
      if (p.public) return !sites.has(n);
      const site = sites.get(n);
      return !!site && site.x === p.x && site.z === p.z;
    };
    for (let r = row + 1; r < row + depth - 1; r++) {
      let begin = -1;
      for (let i = from + 1; i < from + count; i++) {
        if (i < from + count - 1 && ok(i, r)) {
          if (begin < 0) begin = i;
        } else if (begin >= 0) {
          const k = i - begin;
          if (k >= min(4, count - 2)) {
            const score = k + 0.787 * hash2(r * 193, i * 31);
            strips.push({ r, begin, end: i, score });
          }
          begin = -1;
        }
      }
    }
    const selected: number[] = [];
    for (const { begin, end, r } of strips.sort((a, b) => b.score - a.score)) {
      if (
        selected.some((x) => abs(x - r) < 4) ||
        selected.length >= min(p.public ? 2 : 3, max(1, floor((depth + 1) / 5)))
      )
        continue;
      selected.push(r);
      const trim = p.public ? max(0, floor((end - begin - 13) * 0.5)) : 0;
      for (let i = begin + trim; i < end - trim; i++) {
        const n = node(i, r);
        blocked[n] = 2;
        out.push({
          key: p.key,
          first: i === begin + trim,
          last: i === end - trim - 1,
          variation: hash2(i * 7 + r * 33, p.lv * 51 + r * 2),
          tint: p.tint,
          x: ((n % W) + 0.5) * TILE,
          y: p.lv * STOREY + ceiling(n) - 0.03,
          z: (floor((n % WH) / W) + 0.5) * TILE,
          direction: along ? 0 : -PI * 0.5,
        });
      }
    }
  }
  return out;
}
