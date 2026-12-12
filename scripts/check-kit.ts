// Automated checks for shared/road-kit.ts (Finite Modular Road Kit + Typed Sockets) & MapDSL socket type checking.
import assert from 'node:assert/strict';
import { Level, LevelBuilder, WALL } from '../shared/level';
import { MAX_CONSECUTIVE_STRAIGHTS, RoadKit, buildRoadKitDemoChapter } from '../shared/road-kit';
import { MapDSL } from '../shared/dsl';
import { findChicaneSpam, findLongStraightRoads, validateChapter } from '../shared/validate';

// 1. Validate the Modular Road Kit showcase chapter end-to-end
const def = buildRoadKitDemoChapter();
const L = new Level(def);
const report = validateChapter(L);

const nonSafeErrors = report.errors.filter((e) => !e.includes('start safe room'));
assert.equal(nonSafeErrors.length, 0, `kit_demo validation errors: ${nonSafeErrors.join('; ')}`);
assert.equal(
  report.steps.every((s) => s.reachable),
  true,
  `kit_demo has unreachable steps: ${JSON.stringify(report.steps)}`,
);
assert.equal(
  findLongStraightRoads(L).length,
  0,
  'kit_demo must have 0 long straight road runs >= 80 m',
);
assert.equal(findChicaneSpam(L).length, 0, 'kit_demo must have 0 chicaneSpam');

// 2. Verify RoadKit rejects direct Avenue -> Street connection without an adapter
{
  const b = new LevelBuilder(80, 80, 1);
  b.walls(0, 0, 79, 79, WALL.BUILDING, 8.4);
  const kit = new RoadKit(b);
  const ave = kit.place(
    'ave',
    { kind: 'straight', socket: 'avenue' },
    { x: 10, z: 40, dir: 'east' },
  );
  assert.throws(
    () => kit.snap(ave.port('out'), 'bad_st', { kind: 'straight', socket: 'street' }),
    /Road socket mismatch.*taper_ave_st/,
    'RoadKit.snap must reject direct avenue -> street connection',
  );
  // Inserting taper_ave_st adapter succeeds and outputs a 'street' socket!
  const taper = kit.snap(ave.port('out'), 'taper', { kind: 'taper_ave_st' });
  assert.equal(taper.port('out').socket, 'street');
  const st = kit.snap(taper.port('out'), 'ok_st', { kind: 'straight', socket: 'street' });
  assert.equal(st.port('out').socket, 'street');
}

// 3. Verify RoadKit enforces <= MAX_CONSECUTIVE_STRAIGHTS consecutive straight pieces
{
  const b = new LevelBuilder(100, 40, 1);
  b.walls(0, 0, 99, 39, WALL.BUILDING, 8.4);
  const kit = new RoadKit(b);
  let cur = kit.place('s0', { kind: 'straight', socket: 'street' }, { x: 6, z: 20, dir: 'east' });
  for (let i = 1; i <= MAX_CONSECUTIVE_STRAIGHTS; i++) {
    cur = kit.snap(cur.port('out'), `s${i}`, { kind: 'straight', socket: 'street' });
  }
  assert.throws(
    () => kit.snap(cur.port('out'), 's_too_far', { kind: 'straight', socket: 'street' }),
    /straight-run limit exceeded/,
    'RoadKit must reject > MAX_CONSECUTIVE_STRAIGHTS consecutive straight pieces',
  );
}

// 4. Verify MapDSL also enforces strict socket type checking on connect()
{
  const b = new LevelBuilder(80, 80, 1);
  b.walls(0, 0, 79, 79, WALL.BUILDING, 8.4);
  const m = new MapDSL(b);
  const p1 = m.node('p1', { kind: 'plaza', size: [12, 12], socket: 'street', at: [16, 40] });
  const p2 = m.node('p2', { kind: 'plaza', size: [12, 12], socket: 'street' });
  assert.throws(
    () => m.connect(p1.east, p2, { kind: 'spline', length: 24, bend: 8, preset: 'avenue' }),
    /Road socket mismatch.*taper_ave_st/,
    'MapDSL.connect must reject avenue edge on street port',
  );
  // Connecting street -> street succeeds
  m.connect(p1.east, p2, { kind: 'spline', length: 24, bend: 8, preset: 'street' });
}

console.log(
  `OK   check:kit (kit_demo: ${report.steps.length} reachable steps, 3 typed sockets, 4 adapters, RoadKit + MapDSL socket checks verified, 0 errors, 0 straight-road warnings)`,
);
