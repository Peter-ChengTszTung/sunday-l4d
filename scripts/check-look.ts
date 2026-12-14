// Dev check for the static look checks (shared/validate-look.ts), in process, no network:
//   self-test: tiny levels built here with LevelBuilder, each with one planted defect and a clean twin; every kind
//     (orient, fit, dead-prop, road-overlap, road-joint, burst-door) must fire on the planted level and stay silent
//     on the clean one;
//   tables: the blueprint facts validate-look.ts copies (FACE_OPEN_LOOKS, AXIS_Z_LOOKS, ROUND_LOOKS) must match the
//     client blueprint registry (faceOpen flags, and which local axis a blueprint's model is long in);
//   report: per-chapter counts by kind for every chapter (informational: the policy is that new or reworked maps carry
//     none, existing ones are worked down).
// Exit code 1 only when the self-test or the table check fails. Usage: npm run check:look [chapterIndex] [-v]
import { CHAPTERS, chapterNo, getLevel } from '../shared/chapters';
import { F, WALL, Level, LevelBuilder } from '../shared/level';
import {
  AXIS_X_LOOKS,
  AXIS_Z_LOOKS,
  FACE_OPEN_LOOKS,
  FACE_OUT_LOOKS,
  ROUND_LOOKS,
  findLookIssues,
  type LookFinding,
  type LookKind,
} from '../shared/validate-look';
import { compileDualCity } from '../shared/dual-grid';
import { BLUEPRINTS, evalBlueprint } from '../client/src/blueprints';

let failed = 0;
const fail = (msg: string) => {
  console.error('FAIL:', msg);
  failed++;
};
const KINDS: LookKind[] = [
  'orient',
  'fit',
  'dead-prop',
  'road-overlap',
  'road-joint',
  'burst-door',
];

/**
 * A tiny test level: an outdoor square of sidewalk (2..45, 2..29) inside solid building mass, with whatever `fn`
 * adds, a start and a reach step.
 */
function tiny(fn: (b: LevelBuilder) => void): Level {
  const b = new LevelBuilder(48, 32);
  b.carve(2, 2, 45, 29, F.SIDEWALK);
  fn(b);
  b.start([
    [3.5, 3.5],
    [4.5, 3.5],
    [3.5, 4.5],
    [4.5, 4.5],
  ]);
  b.reach({ x0: 40, z0: 26, x1: 44, z1: 28 }, { objective: 'Walk to the end' });
  return new Level(b.done({ id: 'look-test', title: 'Look test', subtitle: '', intro: '' }));
}

/** One planted defect and its clean twin: `kind` must fire on `bad` (with a message matching `re`) and not on `good`. */
function pair(
  kind: LookKind,
  what: string,
  re: RegExp,
  bad: (b: LevelBuilder) => void,
  good: (b: LevelBuilder) => void,
): void {
  const fb = findLookIssues(tiny(bad)).filter((f) => f.kind === kind);
  const fg = findLookIssues(tiny(good)).filter((f) => f.kind === kind);
  if (!fb.some((f) => re.test(f.msg)))
    fail(
      `${kind} / ${what}: no finding matching ${re} on the planted level (got: ${fb.map((f) => f.msg).join(' | ') || 'none'})`,
    );
  if (fg.length)
    fail(`${kind} / ${what}: fires on the clean level: ${fg.map((f) => f.msg).join(' | ')}`);
  else if (fb.some((f) => re.test(f.msg))) console.log(`  ok  ${kind.padEnd(12)} ${what}`);
}

/** A walled room (interior floor) at x 6..17, z 6..13 for furniture tests. */
const room = (b: LevelBuilder) => {
  b.fill(5, 5, 18, 14);
  b.carve(6, 6, 17, 13, F.INTERIOR);
  b.carve(11, 14, 12, 14, F.INTERIOR); // doorway south
};
/** A straight grid road along x: asphalt z 12..17 from x 2 to 45, sidewalks either side. */
const road = (b: LevelBuilder) => {
  b.carve(2, 12, 45, 17, F.ASPHALT);
};

console.log('self-test:');
// orient: a bench backed onto open floor, facing the wall it should back onto.
pair(
  'orient',
  'bench faces the wall',
  /faces the wall/,
  (b) => {
    room(b);
    b.prop('bench', 8, 6, 2, 1, { rot: Math.PI, look: 'bench_kit' });
  },
  (b) => {
    room(b);
    b.prop('bench', 8, 6, 2, 1, { rot: 0, look: 'bench_kit' });
  },
);
pair(
  'orient',
  'native terminal with no rot, panel to the wall',
  /turns its panel to the wall/,
  (b) => {
    room(b);
    b.prop('terminal', 14, 6, 1, 1);
  },
  (b) => {
    room(b);
    b.prop('terminal', 14, 6, 1, 1, { rot: Math.PI });
  },
);
pair(
  'orient',
  'car drawn across its footprint',
  /drawn across its footprint/,
  (b) => b.prop('car', 20, 4, 2, 1, { rot: 0, look: 'car_kit' }),
  (b) => b.prop('car', 20, 4, 2, 1, { rot: Math.PI / 2, look: 'car_kit' }),
);
pair(
  'orient',
  'car parked across the lanes',
  /across the lanes/,
  (b) => {
    road(b);
    b.prop('car', 20, 13, 1, 2, { look: 'car_kit' });
  },
  (b) => {
    road(b);
    b.prop('car', 20, 13, 2, 1, { look: 'car_kit' });
  },
);
// fit
pair(
  'fit',
  'crate in front of a door',
  /in front of door/,
  (b) => {
    room(b);
    const d = b.door(11, 14, 12, 14, 'shutter');
    b.prop('crate', 11, 15, 1, 1);
    b.reach({ x0: 8, z0: 8, x1: 9, z1: 9 }, { objective: 'In', opens: [d] });
  },
  (b) => {
    room(b);
    const d = b.door(11, 14, 12, 14, 'shutter');
    b.prop('crate', 14, 17, 1, 1);
    b.reach({ x0: 8, z0: 8, x1: 9, z1: 9 }, { objective: 'In', opens: [d] });
  },
);
pair(
  'fit',
  'prop buried in a wall',
  /buried in a wall/,
  (b) => {
    room(b);
    b.prop('barrel', 5, 9, 1, 1);
  },
  (b) => {
    room(b);
    b.prop('barrel', 6, 9, 1, 1);
  },
);
pair(
  'fit',
  'two footprints on one tile',
  /overlaps/,
  (b) => {
    b.prop('crate', 20, 4, 1, 1);
    b.prop('dumpster', 20, 4, 1, 2);
  },
  (b) => {
    b.prop('crate', 20, 4, 1, 1);
    b.prop('dumpster', 21, 4, 1, 2);
  },
);
pair(
  'fit',
  'crate in a driving lane',
  /driving lane/,
  (b) => {
    road(b);
    b.prop('crate', 24, 14, 1, 1);
  },
  (b) => {
    road(b);
    b.prop('crate', 24, 19, 1, 1);
  },
);
// dead-prop: a generator with no use point vs one a step uses (each level also has a radio the quest uses: dead-prop
// is judged against a quest that uses machines).
const usedRadio = (b: LevelBuilder) => {
  const id = b.obj('radio', 30, 4, 'Call for help');
  b.use(id, { objective: 'Call for help' });
};
pair(
  'dead-prop',
  'generator with no use point',
  /no use point/,
  (b) => {
    usedRadio(b);
    b.prop('gen', 20, 4, 1, 1);
  },
  (b) => {
    usedRadio(b);
    const id = b.obj('gen', 20, 4, 'Start the generator');
    b.use(id, { objective: 'Start the generator' });
  },
);
pair(
  'dead-prop',
  'use prompt no step uses',
  /no step uses it/,
  (b) => {
    usedRadio(b);
    b.obj('lever', 20, 4, 'Pull the lever');
  },
  (b) => {
    usedRadio(b);
    const id = b.obj('lever', 20, 4, 'Pull the lever');
    b.use(id, { objective: 'Pull the lever' });
  },
);
// road-overlap: a polyBuilding standing on asphalt; road markings under a wall.
pair(
  'road-overlap',
  'polyBuilding on the road',
  /stands on the road/,
  (b) => {
    road(b);
    b.polyBuilding({
      points: [
        [20, 11],
        [26, 11],
        [26, 16],
        [20, 16],
      ],
      height: 6,
      color: 0x888888,
    });
  },
  (b) => {
    road(b);
    b.polyBuilding({
      points: [
        [20, 20],
        [26, 20],
        [26, 26],
        [20, 26],
      ],
      height: 6,
      color: 0x888888,
    });
  },
);
pair(
  'road-overlap',
  'crosswalk under a wall',
  /runs under a wall/,
  (b) => {
    road(b);
    b.fill(30, 12, 30, 13);
    b.roadMarking({ kind: 'crosswalk', lv: 0, x0: 29, z0: 12, x1: 31, z1: 17, axis: 'z' });
  },
  (b) => {
    road(b);
    b.roadMarking({ kind: 'crosswalk', lv: 0, x0: 29, z0: 12, x1: 31, z1: 17, axis: 'z' });
  },
);
// road-joint: a road that jogs sideways with no taper; a Dual-Grid road painted over re-carved sidewalk.
pair(
  'road-joint',
  'road jogs sideways',
  /jogs 2 tile/,
  (b) => {
    b.carve(2, 12, 22, 17, F.ASPHALT);
    b.carve(23, 14, 45, 19, F.ASPHALT);
  },
  (b) => {
    b.carve(2, 12, 22, 17, F.ASPHALT);
    b.carve(23, 12, 45, 17, F.ASPHALT);
  },
);
pair(
  'road-joint',
  'sidewalk ends into a wall',
  /ends into a wall/,
  (b) => {
    road(b);
    b.fill(26, 18, 34, 20);
  },
  road,
);
const dualStreet = (b: LevelBuilder) =>
  compileDualCity(b, {
    id: 'dual-test',
    cellSize: 6,
    ox: 0,
    oz: 0,
    fillBackground: false,
    borderWall: null,
    grid: `
      _______
      _....._
      _______
    `,
  });
pair(
  'road-joint',
  'Dual-Grid paint over re-carved sidewalk',
  /painted over/,
  (b) => {
    dualStreet(b);
    b.carve(18, 7, 22, 10, F.SIDEWALK);
  },
  dualStreet,
);
pair(
  'road-joint',
  'grid road butting into a Dual-Grid end cap',
  /without a matching shape/,
  (b) => {
    dualStreet(b);
    b.carve(36, 7, 45, 10, F.ASPHALT);
    b.carve(33, 7, 36, 10, F.ASPHALT);
  },
  (b) => {
    dualStreet(b);
    b.carve(38, 7, 45, 10, F.ASPHALT);
  },
);
// burst-door: a burst room behind a fence; a look-alike side door on a free-standing wall.
const burstIn = (b: LevelBuilder, kind: number) => {
  b.fill(20, 22, 30, 29);
  b.walls(20, 22, 30, 29, kind as 0);
  b.burstRoom({ x0: 23, z0: 23, x1: 27, z1: 27 }, { x0: 24, z0: 22, x1: 25, z1: 22 }, '-z', {
    trigger: 'fuse',
  });
};
pair(
  'burst-door',
  'side door in a fence',
  /sits in a fence wall/,
  (b) => burstIn(b, WALL.FENCE),
  (b) => burstIn(b, WALL.BUILDING),
);
pair(
  'burst-door',
  'look-alike on a free-standing wall',
  /free-standing wall/,
  (b) => {
    b.fill(8, 6, 15, 6);
    b.fakeDoor(11, 6, 12, 6, '-z');
  },
  (b) => {
    b.fill(8, 2, 15, 6);
    b.fakeDoor(11, 6, 12, 6, '+z');
  },
);

// ------------------------------------------------------------------ tables vs the client registry
console.log('tables:');
{
  let bad = 0;
  for (const [id, bp] of BLUEPRINTS) {
    const fo = !!bp.faceOpen;
    if (fo !== FACE_OPEN_LOOKS.has(id)) {
      fail(
        `blueprint ${id}: faceOpen ${fo} but FACE_OPEN_LOOKS ${FACE_OPEN_LOOKS.has(id) ? 'has' : 'lacks'} it`,
      );
      bad++;
    }
    if (!fo && !AXIS_Z_LOOKS.has(id) && !AXIS_X_LOOKS.has(id)) {
      fail(`blueprint ${id}: not faceOpen and missing from AXIS_Z_LOOKS / AXIS_X_LOOKS`);
      bad++;
    }
    // Which local axis the drawn model is long in, on a 2-tile footprint.
    const r = evalBlueprint(bp, { propType: bp.types[0], propLen: 4 });
    const ex = r.aabb.max[0] - r.aabb.min[0],
      ez = r.aabb.max[2] - r.aabb.min[2],
      ratio = Math.max(ex, ez) / Math.max(0.01, Math.min(ex, ez));
    if (ROUND_LOOKS.has(id)) {
      if (ratio >= 1.35) {
        fail(
          `blueprint ${id}: in ROUND_LOOKS but its model is ${ex.toFixed(2)} x ${ez.toFixed(2)} m`,
        );
        bad++;
      }
      continue;
    }
    if (ratio < 1.25) {
      fail(
        `blueprint ${id}: model is ${ex.toFixed(2)} x ${ez.toFixed(2)} m, about square: add it to ROUND_LOOKS`,
      );
      bad++;
      continue;
    }
    const longX = ex > ez,
      wantX = fo || AXIS_X_LOOKS.has(id);
    if (wantX !== longX) {
      fail(
        `blueprint ${id}: assumed long in local ${wantX ? 'x' : 'z'} (${fo ? 'faceOpen' : wantX ? 'AXIS_X_LOOKS' : 'AXIS_Z_LOOKS'}), but its model is ${ex.toFixed(2)} x ${ez.toFixed(2)} m`,
      );
      bad++;
    }
  }
  for (const id of FACE_OPEN_LOOKS)
    if (!BLUEPRINTS.has(id) && !FACE_OUT_LOOKS.has(id)) {
      fail(`FACE_OPEN_LOOKS has ${id}: no such blueprint (and not a proplooks.ts faceOut look)`);
      bad++;
    }
  for (const id of [...AXIS_Z_LOOKS, ...AXIS_X_LOOKS])
    if (!BLUEPRINTS.has(id)) {
      fail(`AXIS_Z_LOOKS has ${id}: no such blueprint`);
      bad++;
    }
  if (!bad)
    console.log(
      `  ok  ${BLUEPRINTS.size} blueprints match FACE_OPEN_LOOKS / AXIS_Z_LOOKS / ROUND_LOOKS`,
    );
}

// ------------------------------------------------------------------ per-chapter report
const args = process.argv.slice(2);
const verbose = args.includes('-v');
const only = args.find((a) => /^\d+$/.test(a));
console.log('\nper chapter (informational):');
console.log(
  `  ${'chapter'.padEnd(16)}${KINDS.map((k) => k.padStart(13)).join('')}${'total'.padStart(8)}`,
);
for (const c of CHAPTERS) {
  if (only !== undefined && c.index !== Number(only)) continue;
  let list: LookFinding[];
  try {
    list = findLookIssues(getLevel(c.index));
  } catch (e) {
    fail(`${c.id}: findLookIssues threw: ${(e as Error).message}`);
    continue;
  }
  const by = (k: LookKind) => list.filter((f) => f.kind === k).length;
  console.log(
    `  ${`${chapterNo(c.index)} ${c.id}`.padEnd(16)}${KINDS.map((k) => String(by(k)).padStart(13)).join('')}${String(list.length).padStart(8)}`,
  );
  if (verbose || only !== undefined)
    for (const f of list)
      console.log(
        `      ${f.kind.padEnd(12)} ${`${f.x},${f.z}${f.lv ? ` L${f.lv}` : ''}`.padEnd(12)} ${f.msg}`,
      );
}
if (failed) console.error(`\n${failed} failure(s)`);
else console.log('\nself-test and tables ok');
process.exit(failed ? 1 : 0);
