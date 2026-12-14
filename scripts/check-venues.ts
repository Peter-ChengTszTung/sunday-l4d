import { LOCALES } from '../client/src/i18n';
// Authored floor IDs, levels and traversal remain the same in both
// presentations. Every campaign safe tile should acquire exactly one
// local finish, including one-tile legs and storeys stacked in XZ.
import assert from 'node:assert/strict';
import { getLevel, CHAPTERS } from '../shared/chapters/index';
import { F, isIndoor } from '../shared/level';
import { STOREY, TILE } from '../shared/constants';
import { footing } from '../client/src/sound/foley';
import {
  interiorFinishes,
  venues,
  venueAt,
  floors,
  type Venue,
} from '../client/src/realism/venues';
await import('./headless');
const { storeysOf } = await import('../client/src/worldkit');
const { closedStoreys } = await import('../client/src/closed-storeys');
const { wallCaps, ceilingUnder } = await import('../client/src/areas');
const { counters } = await import('../client/src/dressing/counters');
const { supplyRuns } = await import('../client/src/dressing/refuge');
let hanging = 0;
const { servicePlan } = await import('../client/src/dressing/service-plan');
const { desks, deskLabel } = await import('../client/src/blueprints/outpatients');
const { aisle, saloonCeiling } = await import('../client/src/blueprints/saloon');
let passengerAreas = 0,
  headliners = 0;
let serviceSections = 0,
  serviceRuns = 0;
const { trials } = await import('../client/src/blueprints/clinical');
const all = new Set<Venue>();
const count = new Map<string, number>();
let n = 0;
// Per-map baselines also catch one chapter silently masking a loss on another.
const totals: Record<string, number[]> = {
  ch1: [351, 8, 34, 4, 5, 39],
  ch2: [527, 8, 320, 29, 5, 0],
  ch3: [590, 8, 303, 25, 5, 0],
  ch4: [605, 8, 88, 8, 5, 0],
  ch5a: [286, 6, 57, 7, 5, 0],
  ch5b: [226, 8, 35, 6, 4, 0],
  ch6a: [614, 8, 207, 18, 5, 0],
  ch6b: [519, 8, 47, 5, 5, 0],
};
for (const c of CHAPTERS) {
  const level = getLevel(c.index);
  const d = level.def;
  const clinic = trials(d);
  if (d.id === 'ch2') {
    const ids = clinic.map((b) => b.id);
    assert.equal(ids.length, 23);
    assert(!ids.includes(11) && new Set(ids).size === 23);
    for (const b of clinic) {
      const held = d.props.find(
        (p) =>
          p.look === 'pod' && p.lv === 2 && (p.x + 1) * TILE === b.x && (p.z + 1.5) * TILE === b.z,
      );
      assert.equal(!!held, b.id !== 20);
      assert.equal(b.state === 'vacant', b.id === 20);
      if (b.id === 12) assert.equal(b.x, 90);
      for (const p of d.lamps) {
        if (Math.abs((p.y ?? 0) - b.y) > 0.3) continue;
        assert(Math.abs(b.x - p.x) > 1.94 || Math.abs(b.z - p.z) > 2.08);
      }
    }
  } else assert.equal(clinic.length, 0);
  const before = d.floor.slice();
  const sites = venues(d);
  assert.equal(sites, venues(d));
  let active = 0;
  for (let k = 0; k < before.length; k++) {
    if (before[k] !== F.SAFE) {
      assert(!sites.has(k));
      continue;
    }
    active++;
    const x = ((k % d.W) + 0.5) * TILE,
      z = ((Math.floor(k / d.W) % d.H) + 0.5) * TILE;
    const lv = Math.floor(k / (d.W * d.H));
    const site = sites.get(k);
    assert(site, c.id + ' ' + k + ' unassigned');
    assert.equal(site.lv, lv);
    assert(LOCALES['zh-hant'][site.name], site.name);
    assert(site.number > 0 && site.number <= 5);

    assert.equal(venueAt(d, x, lv * STOREY, z), site);
    if (lv > 0) assert.notEqual(venueAt(d, x, (lv - 1) * STOREY, z), site);
    assert.equal(level.floorAt(x, lv * STOREY, z), F.SAFE);
    assert.deepEqual([site.kind, site.foot], floors[site.deck]);
    assert(site.kind >= 0 && site.kind < 16);
    if (level.speedAt(x, lv * STOREY, z, 0.5) === 1)
      assert.equal(
        footing(level, '', x, lv * STOREY, z),
        site.style === 'quay' && x >= 54 ? 'wood' : site.foot,
        c.id + ' ' + site.name,
      );
    all.add(site);
    count.set(site.deck, 1 + (count.get(site.deck) ?? 0));
    n++;
  }
  const closed = closedStoreys({ def: d, W: d.W, S: storeysOf(level) }),
    caps = wallCaps(d, closed.S);
  const finishes = interiorFinishes(d);
  for (const [i, site] of finishes) {
    if (sites.has(i)) assert.equal(site, sites.get(i));
    else {
      assert.equal(c.id, 'ch1');
      assert.equal(site.style, 'carriage');
      assert.equal(d.floor[i], F.INTERIOR);
      const a = d.steps.at(-1)!.area!;
      const x = i % d.W,
        z = Math.floor(i / d.W) % d.H;
      assert(x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1);
    }
  }
  for (const site of new Set(finishes.values())) {
    if (site.style !== 'carriage') continue;
    passengerAreas++;
    const bays = aisle(d, site);
    assert(bays.some((b) => b.active));
    const map = new Set();
    for (const b of bays) {
      const j = (site.lv * d.H + Math.floor(b.z / TILE)) * d.W + Math.floor(b.x / TILE);
      assert(finishes.get(j) === site && d.doorCell[j] < 0 && !map.has(j));
      assert(saloonCeiling(ceilingUnder(caps[j])) >= 2.79);
      if (b.hang) assert(finishes.get(j + d.W) === site);
      map.add(j);
      headliners++;
    }
    for (const [j, target] of finishes)
      if (site === target) assert.equal(d.doorCell[j] < 0, map.has(j));
  }
  const runs = supplyRuns(d, closed.S.wall, closed.door);
  const signs = counters(d, runs, (n) => ceilingUnder(caps[n]));
  for (const b of signs) {
    assert(b.ceiling - 1.574 > 2.15 && sites.get(b.node) === b.site);
    assert(b.row.items.length >= 2 && b.row.aid === b.aid);
    assert.equal(b.dx * b.dx + b.dz * b.dz, 1);
    for (const k of [-1.121, 0, 1.121]) {
      const x = b.x + b.dz * k,
        z = b.z - b.dx * k;
      const j = (b.site.lv * d.H + Math.floor(z / TILE)) * d.W + Math.floor(x / TILE);
      assert.equal(sites.get(j), b.site);
      assert(!d.ramp[j] && !d.propCell[j] && d.doorCell[j] < 0);
    }
    for (const c of signs)
      if (c.site === b.site && c !== b) {
        assert(c.aid !== b.aid);
        assert(Math.hypot(b.x - c.x, b.z - c.z) >= 5.25);
      }
  }
  hanging += signs.length;
  const desksHere = desks(d);
  assert.equal(desksHere.length, c.index === 1 ? 12 : 0);
  for (const b of desksHere) {
    const p = d.props.find(
      (p) =>
        p.type === 'counter' &&
        (p.lv ?? 0) === Math.round(b.y / STOREY) &&
        b.x === (p.x + p.w * 0.5) * TILE &&
        b.z === (p.z + p.d * 0.5) * TILE,
    );
    assert(p && deskLabel(p) === b.text);
    assert(LOCALES['zh-hant'][b.text], b.text);
  }
  const plan = servicePlan(d, (n) => ceilingUnder(caps[n]), signs);
  const covered = new Set<number>();
  for (const [i, s] of plan.entries()) {
    const lv = Math.floor(s.y / STOREY);
    const index = (lv * d.H + Math.floor(s.z / TILE)) * d.W + Math.floor(s.x / TILE);
    assert(!covered.has(index));
    covered.add(index);
    assert(isIndoor(d.floor[index]) && !d.ramp[index] && d.doorCell[index] < 0);
    assert(s.y - lv * STOREY > 4.08);
    for (const b of desksHere)
      if (Math.round(b.y / STOREY) === lv)
        assert(Math.max(Math.abs(b.x - s.x), Math.abs(b.z - s.z)) > b.width * 0.5 + 0.119);
    if (s.first) {
      assert(i === 0 || plan[i - 1].last);
      serviceRuns++;
    } else {
      const a = plan[i - 1];
      assert(!a.last && s.key === a.key && s.direction === a.direction && s.y === a.y);
      assert.equal(s.x - a.x, s.direction === 0 ? TILE : 0);
      assert.equal(s.z - a.z, s.direction === 0 ? 0 : TILE);
    }
  }
  if (plan.length) assert(plan.at(-1)?.last);
  serviceSections += plan.length;
  assert.deepEqual(
    [
      sites.size,
      signs.length,
      plan.length,
      plan.filter((a) => a.first).length,
      new Set(sites.values()).size,
      finishes.size - sites.size,
    ],
    totals[d.id],
    d.id,
  );
  assert.equal(active, sites.size);
  assert.deepEqual(d.floor, before);
}
console.log(serviceSections, 'overhead bays in', serviceRuns, 'contiguous runs');
assert.equal(serviceSections, 1091);
assert.equal(serviceRuns, 102);
assert.equal(passengerAreas, 3);
assert.equal(headliners, 90);
assert.equal(all.size, 39);
assert.equal(hanging, 62);
console.log(hanging, 'hanging signs at stocked first aid and equipment stations');
assert.equal(n, 3718);
assert.equal(count.size, Object.keys(floors).length);
const styles = new Set([...all].map((v) => v.style));
console.log(
  all.size,
  'locations',
  n,
  'tiles',
  styles.size,
  'schemes',
  JSON.stringify(Object.fromEntries(count)),
);
