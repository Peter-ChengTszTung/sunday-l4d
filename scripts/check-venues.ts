// Authored floor IDs, levels and traversal remain the same in both
// presentations. Every campaign safe tile should acquire exactly one
// local finish, including one-tile legs and storeys stacked in XZ.
import assert from 'node:assert/strict';
import { getLevel, CHAPTERS } from '../shared/chapters/index';
import { F } from '../shared/level';
import { STOREY, TILE } from '../shared/constants';
import { footing } from '../client/src/sound/foley';
import { venues, venueAt, floors, type Venue } from '../client/src/realism/venues';
const all = new Set<Venue>();
const count = new Map<string, number>();
let n = 0;
for (const c of CHAPTERS) {
  const level = getLevel(c.index);
  const d = level.def;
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
    assert.equal(venueAt(d, x, lv * STOREY, z), site);
    if (lv > 0) assert.notEqual(venueAt(d, x, (lv - 1) * STOREY, z), site);
    assert.equal(level.floorAt(x, lv * STOREY, z), F.SAFE);
    assert.deepEqual([site.kind, site.foot], floors[site.deck]);
    assert(site.kind >= 0 && site.kind < 16);
    if (level.speedAt(x, lv * STOREY, z, 0.5) === 1)
      assert.equal(footing(level, '', x, lv * STOREY, z), site.foot, c.id + ' ' + site.name);
    all.add(site);
    count.set(site.deck, 1 + (count.get(site.deck) ?? 0));
    n++;
  }
  assert.equal(active, sites.size);
  assert.deepEqual(d.floor, before);
}
assert.equal(all.size, 39);
assert.equal(n, 3778);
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
