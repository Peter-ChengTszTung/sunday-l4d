// Exhaustive automated checks for shared/road-kit.ts (Finite Modular Road Kit + Typed Sockets) & MapDSL socket checks.
// Tests:
//   1. kit_demo end-to-end validation (0 errors, 0 straight-road warnings, 0 chicaneSpam, all steps reachable).
//   2. 4-rotation (north/south/east/west) x handedness (left/right) seam-continuity & Brute reachability
//      for every core piece and every A->B adapter!
//   3. Build-time socket mismatch rejection in both RoadKit.snap() and MapDSL.connect().
//   4. Consecutive straight-run cap (> MAX_CONSECUTIVE_STRAIGHTS throws).
import assert from 'node:assert/strict';
import { F, Level, LevelBuilder, WALL } from '../shared/level';
import {
  MAX_CONSECUTIVE_STRAIGHTS,
  RoadKit,
  SOCKET_SPEC,
  buildRoadKitDemoChapter,
  type KitDir,
  type KitPieceSpec,
  type KitPort,
  type RoadSocket,
} from '../shared/road-kit';
import { MapDSL } from '../shared/dsl';
import { findChicaneSpam, findLongStraightRoads, validateChapter } from '../shared/validate';

const DIRS: KitDir[] = ['north', 'south', 'east', 'west'];

/** Verify that a port's cross-section on the grid has the exact expected asphalt width (no missing/shifted tiles). */
function assertPortCrossSection(b: LevelBuilder, port: KitPort, context: string): void {
  const sp = SOCKET_SPEC[port.socket];
  const halfAsLo = Math.floor((sp.asphaltW - 1) / 2);
  const halfAsHi = sp.asphaltW - 1 - halfAsLo;
  const off = port.lv * b.W * b.H;
  for (let d = -halfAsLo; d <= halfAsHi; d++) {
    const tx = port.dir === 'east' || port.dir === 'west' ? port.x : port.x + d;
    const tz = port.dir === 'east' || port.dir === 'west' ? port.z + d : port.z;
    const f = b.floor[off + tz * b.W + tx];
    assert.ok(
      f === F.ASPHALT || f === F.CONCRETE || f === F.SIDEWALK,
      `${context}: port ${port.piece.id}.${port.name} (${port.dir}, ${port.socket}) tile (${tx},${tz}) is floor=${f} (expected walkable road/plaza floor)`,
    );
  }
}

/** Test a piece in isolation: snap straight_in -> piece -> straight_out in every direction & verify reachability + seams. */
function testPieceAllRotations(
  label: string,
  spec: KitPieceSpec,
  inSocket: RoadSocket,
  outPortName: string,
  outSocket: RoadSocket,
): void {
  for (const dir of DIRS) {
    const b = new LevelBuilder(140, 140, 2);
    b.walls(0, 0, 139, 139, WALL.BUILDING, 8.4);
    const kit = new RoadKit(b);
    const entry = kit.place('entry', { kind: 'straight', socket: inSocket }, { x: 70, z: 70, dir });
    const mid = kit.snap(entry.port('out'), 'mid', spec);
    const outPort = mid.port(outPortName);
    assert.equal(
      outPort.socket,
      outSocket,
      `${label} [${dir}]: expected out port '${outPortName}' socket '${outSocket}', got '${outPort.socket}'`,
    );
    const exit = kit.snap(outPort, 'exit', { kind: 'straight', socket: outSocket });

    assertPortCrossSection(b, entry.port('out'), `${label} [${dir}] entry.out`);
    assertPortCrossSection(b, mid.port('in'), `${label} [${dir}] mid.in`);
    assertPortCrossSection(b, outPort, `${label} [${dir}] mid.${outPortName}`);
    assertPortCrossSection(b, exit.port('in'), `${label} [${dir}] exit.in`);

    b.start([[entry.port('in').x, entry.port('in').z]]);
    b.reach(exit.bounds, { objective: `${label} [${dir}]` });
    const def = b.done({
      id: `test_${label}_${dir}`,
      title: label,
      subtitle: dir,
      intro: label,
    });
    const L = new Level(def);
    const rep = validateChapter(L);
    const errs = rep.errors.filter((e) => !e.includes('start safe room'));
    assert.equal(errs.length, 0, `${label} [${dir}] errors: ${errs.join('; ')}`);
    assert.equal(rep.steps[0].reachable, true, `${label} [${dir}] exit not reachable`);
  }
}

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

// 2. Exhaustive 4-rotation x handedness x socket matrix
testPieceAllRotations(
  'straight_alley',
  { kind: 'straight', socket: 'alley' },
  'alley',
  'out',
  'alley',
);
testPieceAllRotations(
  'straight_street',
  { kind: 'straight', socket: 'street' },
  'street',
  'out',
  'street',
);
testPieceAllRotations(
  'straight_avenue',
  { kind: 'straight', socket: 'avenue' },
  'avenue',
  'out',
  'avenue',
);
testPieceAllRotations(
  'curve_90_st_R',
  { kind: 'curve_90', socket: 'street', turn: 'right' },
  'street',
  'out',
  'street',
);
testPieceAllRotations(
  'curve_90_st_L',
  { kind: 'curve_90', socket: 'street', turn: 'left' },
  'street',
  'out',
  'street',
);
testPieceAllRotations(
  'curve_90_ave_R',
  { kind: 'curve_90', socket: 'avenue', turn: 'right' },
  'avenue',
  'out',
  'avenue',
);
testPieceAllRotations(
  'curve_90_ave_L',
  { kind: 'curve_90', socket: 'avenue', turn: 'left' },
  'avenue',
  'out',
  'avenue',
);
testPieceAllRotations('t_junction_L', { kind: 't_junction' }, 'street', 'left', 'street');
testPieceAllRotations('t_junction_R', { kind: 't_junction' }, 'street', 'right', 'street');
testPieceAllRotations('cross_4way', { kind: 'cross_4way' }, 'street', 'out', 'street');
testPieceAllRotations('roundabout', { kind: 'roundabout' }, 'street', 'out', 'street');
testPieceAllRotations('plaza', { kind: 'plaza' }, 'street', 'out', 'street');
testPieceAllRotations('hill_crest', { kind: 'hill_crest' }, 'street', 'out', 'street');
testPieceAllRotations('taper_ave_st', { kind: 'taper_ave_st' }, 'avenue', 'out', 'street');
testPieceAllRotations(
  't_ave_st_R',
  { kind: 't_ave_st', turn: 'right' },
  'avenue',
  'branch',
  'street',
);
testPieceAllRotations(
  't_ave_st_L',
  { kind: 't_ave_st', turn: 'left' },
  'avenue',
  'branch',
  'street',
);
testPieceAllRotations(
  't_st_alley_R',
  { kind: 't_st_alley', turn: 'right' },
  'street',
  'branch',
  'alley',
);
testPieceAllRotations(
  't_st_alley_L',
  { kind: 't_st_alley', turn: 'left' },
  'street',
  'branch',
  'alley',
);
testPieceAllRotations('hub_roundabout', { kind: 'hub_roundabout' }, 'avenue', 'out', 'street');

// 3. Verify RoadKit rejects direct Avenue -> Street connection without an adapter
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
  const taper = kit.snap(ave.port('out'), 'taper', { kind: 'taper_ave_st' });
  assert.equal(taper.port('out').socket, 'street');
  const st = kit.snap(taper.port('out'), 'ok_st', { kind: 'straight', socket: 'street' });
  assert.equal(st.port('out').socket, 'street');
}

// 4. Verify RoadKit enforces <= MAX_CONSECUTIVE_STRAIGHTS consecutive straight pieces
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

// 5. Verify MapDSL also enforces strict socket type checking on connect()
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
  m.connect(p1.east, p2, { kind: 'spline', length: 24, bend: 8, preset: 'street' });
}

console.log(
  `OK   check:kit (kit_demo: ${report.steps.length} steps, 19 piece configs x 4 rotations = 76 matrix tests PASS, 0 errors, 0 straight-road warnings)`,
);
