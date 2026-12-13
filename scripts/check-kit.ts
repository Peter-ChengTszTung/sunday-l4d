// Exhaustive automated checks for shared/road-kit.ts (Finite Modular Road Kit + Extensible Registry) & MapDSL socket checks.
// Tests:
//   1. kit_demo end-to-end validation (0 errors, 0 straight-road warnings, 0 chicaneSpam, all steps reachable).
//   2. 4-rotation (north/south/east/west) x handedness (left/right) seam-continuity & Brute reachability
//      for every built-in core/vertical piece and every A->B adapter!
//   3. Build-time socket mismatch rejection in both RoadKit.snap() and MapDSL.connect().
//   4. Consecutive straight-run cap (> MAX_CONSECUTIVE_STRAIGHTS throws).
//   5. Extensible piece registry (KIT_PIECES + registerKitPiece), living-street dressing, piece.prop(t, side), & kit.centerlineOf().
import assert from 'node:assert/strict';
import { F, Level, LevelBuilder, WALL } from '../shared/level';
import {
  DIR_VEC,
  KIT_PIECES,
  MAX_CONSECUTIVE_STRAIGHTS,
  OPPOSITE_DIR,
  KitPiece,
  RoadKit,
  SOCKET_SPEC,
  buildRoadKitDemoChapter,
  carveSocketStrip,
  registerKitPiece,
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
      `${context}: port ${port.piece.id}.${port.name} (${port.dir}, ${port.socket}, lv=${port.lv}) tile (${tx},${tz}) is floor=${f} (expected walkable road/plaza floor)`,
    );
  }
}

let matrixCases = 0;

/** Test a piece in isolation: snap straight_in -> piece -> straight_out (if outPortName given) in every direction. */
function testPieceAllRotations(
  label: string,
  spec: KitPieceSpec,
  inSocket: RoadSocket,
  outPortName: string | null,
  outSocket?: RoadSocket,
): void {
  for (const dir of DIRS) {
    matrixCases++;
    const b = new LevelBuilder(150, 150, 2);
    b.walls(0, 0, 149, 149, WALL.BUILDING, 8.4);
    const kit = new RoadKit(b);
    const entry = kit.place('entry', { kind: 'straight', socket: inSocket }, { x: 75, z: 75, dir });
    const mid = kit.snap(entry.port('out'), 'mid', spec);

    assertPortCrossSection(b, entry.port('out'), `${label} [${dir}] entry.out`);
    assertPortCrossSection(b, mid.port('in'), `${label} [${dir}] mid.in`);

    let targetBounds = mid.bounds;
    if (outPortName && outSocket) {
      const outPort = mid.port(outPortName);
      assert.equal(
        outPort.socket,
        outSocket,
        `${label} [${dir}]: expected out port '${outPortName}' socket '${outSocket}', got '${outPort.socket}'`,
      );
      const exit = kit.snap(outPort, 'exit', { kind: 'straight', socket: outSocket });
      assertPortCrossSection(b, outPort, `${label} [${dir}] mid.${outPortName}`);
      assertPortCrossSection(b, exit.port('in'), `${label} [${dir}] exit.in`);
      targetBounds = exit.bounds;
    }

    b.start([[entry.port('in').x, entry.port('in').z]]);
    b.reach(targetBounds, { objective: `${label} [${dir}]` });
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
    assert.equal(rep.steps[0].reachable, true, `${label} [${dir}] target not reachable`);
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
const kitRoadWarns = report.warnings.filter(
  (w) => w.includes('straight road') || w.includes('chicaneSpam'),
);
assert.equal(
  kitRoadWarns.length,
  0,
  `kit_demo must have 0 straight-road / chicaneSpam warnings (got: ${kitRoadWarns.join('; ')})`,
);
assert.equal(findChicaneSpam(L).length, 0, 'kit_demo must have 0 chicaneSpam');

// 2. Exhaustive 4-rotation x handedness x socket matrix (all 11 core/vertical + 4 adapters)
testPieceAllRotations(
  'straight_alley',
  { kind: 'straight', socket: 'alley' },
  'alley',
  'out',
  'alley',
);
testPieceAllRotations(
  'straight_street',
  {
    kind: 'straight',
    socket: 'street',
    dressing: { lamps: true, trees: true, guardrail: 'right', traffic: { density: 0.5, seed: 7 } },
  },
  'street',
  'out',
  'street',
);
testPieceAllRotations(
  'straight_avenue',
  {
    kind: 'straight',
    socket: 'avenue',
    dressing: { lamps: true, crosswalks: true, signals: true, traffic: { density: 0.5, seed: 11 } },
  },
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
testPieceAllRotations(
  't_junction_alley',
  { kind: 't_junction', socket: 'alley' },
  'alley',
  'left',
  'alley',
);
testPieceAllRotations(
  't_junction_avenue',
  { kind: 't_junction', socket: 'avenue' },
  'avenue',
  'right',
  'avenue',
);
testPieceAllRotations('cross_4way', { kind: 'cross_4way' }, 'street', 'out', 'street');
testPieceAllRotations(
  'cross_4way_alley',
  { kind: 'cross_4way', socket: 'alley' },
  'alley',
  'out',
  'alley',
);
testPieceAllRotations(
  'cross_4way_avenue',
  { kind: 'cross_4way', socket: 'avenue' },
  'avenue',
  'out',
  'avenue',
);
testPieceAllRotations('roundabout', { kind: 'roundabout' }, 'street', 'out', 'street');
testPieceAllRotations('plaza', { kind: 'plaza' }, 'street', 'out', 'street');
testPieceAllRotations(
  'plaza_statue_hedge',
  { kind: 'plaza', centerpiece: 'statue', wallKind: WALL.HEDGE },
  'street',
  'out',
  'street',
);
testPieceAllRotations('cul_de_sac_st', { kind: 'cul_de_sac', socket: 'street' }, 'street', null);
testPieceAllRotations('cul_de_sac_alley', { kind: 'cul_de_sac', socket: 'alley' }, 'alley', null);
testPieceAllRotations(
  'hill_crest_st',
  { kind: 'hill_crest', socket: 'street' },
  'street',
  'out',
  'street',
);
testPieceAllRotations(
  'hill_crest_ave',
  { kind: 'hill_crest', socket: 'avenue' },
  'avenue',
  'out',
  'avenue',
);
testPieceAllRotations(
  'underpass_alley',
  { kind: 'underpass', socket: 'alley' },
  'alley',
  'out',
  'alley',
);
testPieceAllRotations(
  'underpass_st',
  { kind: 'underpass', socket: 'street' },
  'street',
  'out',
  'street',
);
testPieceAllRotations(
  'underpass_ave',
  { kind: 'underpass', socket: 'avenue' },
  'avenue',
  'out',
  'avenue',
);
testPieceAllRotations(
  'bridge_alley',
  { kind: 'bridge', socket: 'alley', floor: F.CONCRETE },
  'alley',
  'out',
  'alley',
);
testPieceAllRotations(
  'bridge_st',
  { kind: 'bridge', socket: 'street', dressing: { rail: true } },
  'street',
  'out',
  'street',
);
testPieceAllRotations(
  'bridge_ave',
  { kind: 'bridge', socket: 'avenue' },
  'avenue',
  'out',
  'avenue',
);
testPieceAllRotations(
  'viaduct_split_st_out',
  { kind: 'viaduct_split', socket: 'street', turn: 'right' },
  'street',
  'out',
  'street',
);
testPieceAllRotations(
  'viaduct_split_st_frontage',
  { kind: 'viaduct_split', socket: 'street', turn: 'left' },
  'street',
  'frontage',
  'alley',
);
testPieceAllRotations(
  'viaduct_split_ave_out',
  { kind: 'viaduct_split', socket: 'avenue', turn: 'right' },
  'avenue',
  'out',
  'avenue',
);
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
testPieceAllRotations(
  'lot_entry_st_R',
  { kind: 'lot_entry', socket: 'street', turn: 'right', gate: 'none' },
  'street',
  'lot',
  'street',
);
testPieceAllRotations(
  'lot_entry_ave_L',
  { kind: 'lot_entry', socket: 'avenue', turn: 'left', gate: 'none' },
  'avenue',
  'lot',
  'street',
);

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
  for (let i = 1; i < MAX_CONSECUTIVE_STRAIGHTS; i++) {
    cur = kit.snap(cur.port('out'), `s${i}`, { kind: 'straight', socket: 'street' });
  }
  assert.throws(
    () => kit.snap(cur.port('out'), 's_too_far', { kind: 'straight', socket: 'street' }),
    /straight-run limit exceeded/,
    'RoadKit must reject > MAX_CONSECUTIVE_STRAIGHTS consecutive straight pieces',
  );
}

// 4b. Verify door/gate variants (underpass shutter, bridge drawbridge, lot_entry boom) and kit_demo parked traffic
{
  const b = new LevelBuilder(120, 80, 2);
  b.walls(0, 0, 119, 79, WALL.BUILDING, 8.4);
  const kit = new RoadKit(b);
  const up = kit.place(
    'up',
    { kind: 'underpass', socket: 'street', shutter: true },
    { x: 10, z: 40, dir: 'east' },
  );
  const br = kit.snap(up.port('out'), 'br', { kind: 'bridge', socket: 'street', drawbridge: true });
  kit.snap(br.port('out'), 'lot', { kind: 'lot_entry', socket: 'street', gate: 'boom' });
  const kinds = b.doors.map((d) => d.kind);
  assert.deepEqual(
    kinds,
    ['shutter', 'bridge', 'boom'],
    `Expected shutter/bridge/boom doors, got ${kinds}`,
  );
  assert.ok(
    def.props.some((p) => p.type === 'car'),
    'kit_demo st_east with traffic density 0.5 should spawn >= 1 parked car',
  );
}

// 5. Verify extensible piece registry (KIT_PIECES + registerKitPiece), piece.prop(t, side), & kit.centerlineOf()
{
  assert.ok(KIT_PIECES.size >= 15, `Expected >= 15 built-in pieces, got ${KIT_PIECES.size}`);
  registerKitPiece({
    kind: 'custom_tollbooth',
    category: 'custom',
    label: 'Custom Toll Booth (Test)',
    sockets: ['street'],
    entrySocket: () => 'street',
    build(ctx) {
      const { b, id, inX, inZ, dir, lv, addPort, styleBounds } = ctx;
      const [fx, fz] = DIR_VEC[dir];
      const bounds = carveSocketStrip(b, inX, inZ, dir, 8, 'street', lv, false);
      styleBounds(bounds);
      const outX = inX + fx * 7;
      const outZ = inZ + fz * 7;
      const p = new KitPiece(b, id, 'custom_tollbooth', lv, bounds, 0, [
        [inX, inZ, lv],
        [outX, outZ, lv],
      ]);
      addPort(p, 'in', OPPOSITE_DIR[dir], 'street', inX, inZ);
      addPort(p, 'out', dir, 'street', outX, outZ);
      return p;
    },
  });

  const b = new LevelBuilder(100, 80, 1);
  b.walls(0, 0, 99, 79, WALL.BUILDING, 8.4);
  const kit = new RoadKit(b);
  const s1 = kit.place('s1', { kind: 'straight', socket: 'street' }, { x: 10, z: 40, dir: 'east' });
  const toll = kit.snap(s1.port('out'), 'toll', { kind: 'custom_tollbooth' });
  const c90 = kit.snap(toll.port('out'), 'c90', {
    kind: 'curve_90',
    socket: 'street',
    turn: 'right',
  });
  // Parametric prop placement along symbolic 'right' / 'left' and numeric offsets
  assert.equal(
    s1.prop(0.5, 'right', 'crate', 1, 1),
    true,
    'piece.prop(0.5, right) should place on right kerb',
  );
  assert.equal(
    s1.prop(0.5, 'left', 'crate', 1, 1),
    true,
    'piece.prop(0.5, left) should place on left kerb',
  );
  // Centerline extraction for escort vehicles (with laneOffset & quarter-arc corner bevels)
  const track = kit.centerlineOf(['s1', 'toll', 'c90']);
  assert.ok(
    track.length >= 6,
    `Expected >= 6 centerline points across 3 pieces, got ${track.length}`,
  );
  const convoyTrack = kit.centerlineOf(['s1', 'toll', 'c90'], { laneOffset: 2, arcSteps: 4 });
  assert.ok(
    convoyTrack.length > track.length,
    `Expected arcSteps=4 to emit smoothed corner vertices (${convoyTrack.length} > ${track.length})`,
  );
}

// 6. Verify MapDSL also enforces strict socket type checking on connect()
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
  `OK   check:kit (kit_demo: ${report.steps.length} steps, ${matrixCases} matrix tests PASS, ${KIT_PIECES.size} registered pieces, 0 errors, 0 straight-road warnings)`,
);
