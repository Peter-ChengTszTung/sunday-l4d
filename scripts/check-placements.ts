// Verify both detail levels against the *placed* prop, including pivots,
// inherited skins, repeated footprints, and the closed-door style lookup.
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { M } from '../client/src/realism/forge';
import type { Mat4 } from 'playcanvas';
import { TILE, STOREY } from '../shared/constants';
import { F, type Prop, propUnits } from '../shared/level';
import { chapterCount, getLevel } from '../shared/chapters';
import { TESTROOM_CH } from '../shared/testroom';
import type { Model } from '../client/src/realism/stock';

await import('./headless');
const { testObstacles } = await import('./realism-obstacles');
const { Batch } = await import('../client/src/gfx');
const { drawShell } = await import('../client/src/shells');
const { Stock } = await import('../client/src/realism/stock');
const { buildings } = await import('../client/src/realism/buildings');
const {
  buildings: classicBuildings,
  areaMap,
  AREA_STYLES,
  wallCaps,
} = await import('../client/src/areas');
const { storeysOf } = await import('../client/src/worldkit');
const { closedStoreys } = await import('../client/src/closed-storeys');
const { placementFor } = await import('../client/src/blueprints/surfaces');
const { looms } = await import('../client/src/blueprints/busbar');
const feeds = new Map(looms.map((b) => ['form/' + b.id, b.parts[0].size]));
let feederRuns = 0;
const { setPiece } = await import('../client/src/blueprints/collection');
const { boatDraft } = await import('../client/src/blueprints/keels');
const { waterLevelOf } = await import('../client/src/water-level');
const { railBase } = await import('../client/src/blueprints/bogie');
const { onRails, railPlan } = await import('../client/src/blueprints/track');
const { vehicle } = await import('../client/src/realism/vehicles');
const { min, max, abs } = Math;
const source = new Map<string, { pos: Float32Array; finish?: number[] }>(),
  cache = new Map<string, number[]>();
function envelope(m: Model, matrix: Mat4, near: boolean, limit = Infinity) {
  const t = matrix.data;
  const id = m.key + Number(near);
  const k = id + '/' + limit + '/' + Array.from(t.slice(0, 12)).join(',');
  let b = cache.get(k);
  if (!b) {
    let item = source.get(id);
    if (!item) {
      const g = m.build(near);
      item = { pos: Float32Array.from(g.pos), finish: g.finish };
      source.set(id, item);
    }
    const { pos: p, finish } = item;
    b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 3) {
      const a = p[i],
        y = p[i + 1],
        z = p[i + 2];
      // Separate soft leaf masks and the overhanging eaves of high
      // canopies from the frame, trunks and braces in the walking lane.
      if (limit !== Infinity) {
        const mat = finish?.[i / 3] ?? 0;
        if ((mat >= M.culm && mat < M.spray + 16) || a * t[1] + y * t[5] + z * t[9] > limit)
          continue;
      }
      for (let j = 0; j < 3; j++) {
        const v = a * t[j] + y * t[j + 4] + z * t[j + 8];
        b[j] = min(b[j], v);
        b[j + 3] = max(b[j + 3], v);
      }
    }
    if (limit === Infinity || b[0] !== Infinity)
      assert(b.every(Number.isFinite), id + ' invalid geometry');
    cache.set(k, b);
  }
  return b.map((v, i) => v + t[12 + (i % 3)]);
}
function address(id: string, p: Prop) {
  return [id, p.x, p.z, p.lv ?? 0, p.type, p.look ?? '-'].join('/');
}
class Measure extends Stock {
  floor = 0;
  items: { model: string; transform: Mat4; box: number[]; lane: number[]; near: boolean }[] = [];
  override place(model: Model, t: Mat4) {
    for (const near of [true, false])
      this.items.push({
        model: model.key,
        transform: t,
        box: envelope(model, t, near),
        lane: envelope(
          model,
          t,
          near,
          Math.round((1.94 + this.floor - t.data[13]) * 10000) / 10000,
        ),
        near,
      });
  }
}
const mapSummary = [];
const skips = new Map<string, number>();
interface Entry {
  count: number;
  worst: number;
  intrusion: number;
  problem?: string;
  site: string;
  height: number;
  floor: number;
}
const results = new Map<string, Entry>();
const add = (map: Map<string, number>, k: string) => map.set(k, (map.get(k) ?? 0) + 1);
let tested = 0;
const models = new Set<string>();
for (const index of [...Array.from({ length: chapterCount() }, (_, k) => k), TESTROOM_CH]) {
  const level = getLevel(index),
    { W, H, WH, def } = level,
    S = storeysOf(level);
  const closed = closedStoreys({ def, S, W }).S;
  const styles = areaMap(def, closed),
    built = buildings(def, closed);
  // Query both layers using the same wall grid. Neither memo should
  // be able to insert the enhanced transit shell in the other survey.
  if (def.id === 'ch1' || def.id === 'ch6b') {
    const classic = classicBuildings(def, closed);
    assert.equal(buildings(def, closed), built);
    assert.equal(classicBuildings(def, closed), classic);
    assert.notEqual(classic, built);
    assert(!classic.facades.some((f) => f.coachwork));
    assert(!classic.shells.some((s) => s.kind === 'saloon'));
    if (def.id === 'ch6b') assert.equal(built.shells.filter((s) => s.kind === 'saloon').length, 1);
    else {
      assert.equal(classic.shells.find((s) => s.kind === 'bus')?.route, '4');
      assert.equal(built.shells.find((s) => s.kind === 'bus')?.route, '4');
    }
  }
  const WATER_Y = waterLevelOf(def.id);
  const rails = railPlan(def);
  const floorOf = (x: number, z: number, lv = 0) =>
    x < 0 || z < 0 || x >= W || z >= H ? F.NONE : def.floor[lv * WH + z * W + x];
  const isWall = (x: number, z: number, lv = 0) =>
    lv
      ? x < 0 || z < 0 || x >= W || z >= H || S.wall[lv * WH + z * W + x] === 1
      : floorOf(x, z) === F.NONE;
  // Scan the actual cabin installations at both detail levels. A folded
  // seat may follow a solid wall but can never extend across boarding tiles.
  for (const sh of built.shells) {
    if (sh.kind !== 'bus' && sh.kind !== 'saloon') continue;
    const cabin = new Measure();
    cabin.floor = STOREY * sh.lv;
    drawShell(new Batch(), sh, (x, z) => closed.wall[sh.lv * WH + z * W + x] === 1, cabin);
    const fixtures = cabin.items.filter((a) => a.model.startsWith('saloon/'));
    if (def.id === 'ch1' && sh.text === 'HOSPITAL SHUTTLE') {
      for (const id of ['controls', 'bucket', 'fare', 'escape', 'folding', 'first-aid', 'line-map'])
        assert(
          fixtures.some((a) => a.model === 'saloon/' + id),
          'Missing shuttle fitting ' + id,
        );
    }
    for (const { model, box } of fixtures) {
      const [x0, y0, z0, x1, y1, z1] = box;
      const label = def.id + '/' + model;
      assert(y0 >= cabin.floor - 0.002 && y1 < sh.y, label + ' outside cabin');
      for (let z = Math.floor(z0 / TILE); z * TILE < z1; z++)
        for (let x = Math.floor(x0 / TILE); x * TILE < x1; x++)
          assert(def.doorCell[(sh.lv * H + z) * W + x] < 0, label + ' crosses boarding door');
      if (model === 'saloon/folding') {
        const offset = sh.front.endsWith('x')
          ? Math.min(z1 - (sh.z0 + 1) * TILE, sh.z1 * TILE - z0)
          : Math.min(x1 - (sh.x0 + 1) * TILE, sh.x1 * TILE - x0);
        assert(offset <= 0.402, label + ' outside folded-seat band');
      }
    }
  }
  const obstacles = testObstacles({ def, isWall });
  const stock = new Measure();
  const place = placementFor(
    stock,
    { def, floorOf, isWall },
    (x, z, k) => AREA_STYLES[styles[k * WH + z * W + x]],
    wallCaps(def, closed),
  );
  let passed = 0,
    legacy = 0,
    railCount = 0;
  function check(p: Prop) {
    const id = address(def.id, p);
    const y0 = (p.lv ?? 0) * STOREY;
    const l = p.x * TILE,
      r = (p.x + p.w) * TILE,
      t = p.z * TILE,
      b = (p.z + p.d) * TILE;
    const rolling = onRails(p, def.id);
    const vessel = p.type === 'barge';
    if (vessel)
      for (let z = p.z; z < p.z + p.d; z++)
        for (let x = p.x; x < p.x + p.w; x++)
          assert.equal(floorOf(x, z, p.lv ?? 0), F.WATER, id + ' hull over dry land');
    const datum = vessel ? WATER_Y - boatDraft : 0;
    if (rolling) {
      const x = (l + r) * 0.5,
        z = (t + b) * 0.5;
      assert(
        rails.some(
          (g) =>
            abs(g.y - y0) < 0.001 &&
            (p.w >= p.d
              ? g.z === z && g.z1 === z && min(g.x, g.x1) <= l && max(g.x, g.x1) >= r
              : g.x === x && g.x1 === x && min(g.z, g.z1) <= t && max(g.z, g.z1) >= b),
        ),
        id + ' missing rail',
      );
      railCount++;
    }
    for (const near of [false, true]) {
      let low = Infinity;
      for (const e of stock.items)
        if (e.near === near) {
          const [x0, y, z0, x1, h, z1] = e.box;
          const k = e.model;
          models.add(k);
          const data = results.get(k) ?? {
            count: 0,
            worst: -Infinity,
            intrusion: 0,
            site: id,
            height: -Infinity,
            floor: Infinity,
          };
          const over = max(l - x0, x1 - r, t - z0, z1 - b);
          if (near) data.count++;
          const [ax, , az, bx, , bz] = e.lane;
          const run = feeds.get(k);
          // A power lead is floor dressing between a switch and its motor.
          // Validate its own declared span and the supporting tiles instead
          // of treating it as a leg of the switch's collision footprint.
          const X = (l + r) / 2,
            Z = (t + b) / 2;
          const into = run
            ? max(
                X - run[0] / 2 - ax,
                bx - X - run[0] / 2,
                Z - run[2] / 2 - az,
                bz - Z - run[2] / 2,
              )
            : max(l - ax, bx - r, t - az, bz - b);
          if (run) {
            assert.equal(def.id, 'ch6b');
            assert.equal(p.type, 'lever');
            assert(
              h - y0 <= run[1] + 0.0001 && run[1] < 0.14 && abs(y - y0) < 0.001,
              id + ' cable above grade',
            );
            const points = source.get(k + Number(near))!.pos,
              m = e.transform.data;
            for (let j = 0; j < points.length; j += 3) {
              const x = points[j],
                y = points[j + 1],
                z = points[j + 2];
              const tx = Math.floor((m[0] * x + m[4] * y + m[8] * z + m[12]) / TILE);
              const tz = Math.floor((m[2] * x + m[6] * y + m[10] * z + m[14]) / TILE);
              const n = ((p.lv ?? 0) * H + tz) * W + tx;
              assert(
                floorOf(tx, tz, p.lv) !== F.NONE && !def.ramp[n] && def.doorCell[n] === -1,
                id + ' unsupported motor feed at ' + [tx, tz],
              );
            }
            if (near) feederRuns++;
          }
          if (into > data.intrusion) {
            data.intrusion = into;
            data.problem = id + (near ? ' near' : ' far');
          }
          if (over > data.worst) {
            data.site = id;
            data.worst = over;
          }
          data.height = max(data.height, h - y0);
          data.floor = min(data.floor, y - y0 - datum);
          results.set(k, data);
          low = min(low, y - y0);
        }
      assert(Number.isFinite(low), id + ' missing level of detail');
      if (vessel) {
        assert(abs(low - datum) < 0.002, id + ' keel offset ' + low);
        // ground.ts displaces the sea by at most 55+18 mm. Even the
        // trough must cover the keel, and the crest must clear the rub rail.
        assert(
          low < WATER_Y - 0.073 && low + 1.55 > WATER_Y + 0.073,
          id + ' exposed keel or submerged deck',
        );
      }
      if (rolling) assert(abs(low - railBase) < 0.003, id + ' flange ' + low);
    }
    tested++;
    passed++;
  }
  for (const p of def.props) {
    if (built.noses.has(p)) continue;
    stock.floor = (p.lv ?? 0) * STOREY;
    stock.items.length = 0;
    if (vehicle(stock, p)) {
      check(p);
      continue;
    }
    for (const u of propUnits(p)) {
      stock.items.length = 0;
      if (setPiece(place(u))) {
        check(u);
        continue;
      }
      add(skips, u.type + '/' + (u.look ?? '-'));
      legacy++;
    }
  }
  mapSummary.push({ chapter: def.id, passed, legacy, railCount, obstacles });
}
const worst = Array.from(results).sort(([, a], [, b]) => b.worst - a.worst);
const outstanding = Array.from(skips).sort((a, b) => b[1] - a[1]);
assert.equal(outstanding.length, 0, 'Missing Realism placement models ' + outstanding.join(', '));
const dir = 'docs/reviews/realism';
mkdirSync(dir, { recursive: true });
writeFileSync(
  dir + '/placements.json',
  JSON.stringify(
    {
      tested,
      maps: mapSummary,
      results: Object.fromEntries(worst),
      other: Object.fromEntries(outstanding),
    },
    null,
    2,
  ) + '\n',
);
console.log(
  tested,
  'placed props,',
  models.size,
  'models at two detail levels,',
  mapSummary.reduce((n, r) => n + r.obstacles, 0),
  'moving barricades.',
  mapSummary.map((r) => r.chapter + '=' + r.passed + '+' + r.legacy).join(' '),
);
if (process.argv.includes('--inspect')) {
  console.log('Other render paths', outstanding.map(([k, v]) => k + '=' + v).join(' '));
  for (const [k, r] of worst)
    if (r.worst > 0.001 || r.floor < -0.018)
      console.log(
        k,
        r.count,
        r.worst.toFixed(3),
        r.floor.toFixed(3),
        r.site,
        r.intrusion.toFixed(3),
        r.problem ?? '',
      );
}

assert.equal(feederRuns, looms.length);
console.log(feederRuns, 'floor cable runs checked at both detail levels');
for (const [k, r] of worst) {
  assert(r.intrusion < 0.002, k + ' overhang ' + r.intrusion + ' at ' + r.problem);
  assert(r.floor > -0.018, k + ' below floor by ' + -r.floor);
}
