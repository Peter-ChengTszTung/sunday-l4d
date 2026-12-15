// Dev check for the difficulty curve, server only (no browser): a squad of survivors leaves the start safe room and
// walks a chapter's first legs on each difficulty at a human pace, shooting what they can see, while the real
// director runs. Survivors never go down (damage is recorded, health put back), so the numbers compare pressure, not
// outcomes: read the "x normal" column. Targets (server/tuning.ts DIFFICULTY): Hard about 1.5-2x Normal's damage
// taken, Nightmare 3-4x. Runs are noisy: compare averages of 10+ runs, and the same chapter and legs.
//
//   npm run sim:difficulty -- [chapterIndex=6] [lastStep=1] [players=4] [runs=10] [walk|trip-alarms|shoot-alarms]
//
// lastStep: the run ends when that step is done ('use' and 'collect' steps on the way complete at once).
// Modes: walk (alarms only go off if the path crosses their cone), trip-alarms (each nightlight / security alarm goes
// off as the lead walks past it), shoot-alarms (every one broken before the walk).
// Environment: ONLY=normal,hard (difficulties to run), WALK (m/s, 1.2), GAP (s between a survivor's kills, 1.1),
// SHOOT (m, 16), OVERRIDE='{"hard":{"dmg":1.3}}' (merged into DIFFICULTY before the runs, to try a change).
import { Room } from '../server/room';
import { DIFFICULTY } from '../server/tuning';
import {
  ZTYPES,
  ZT,
  isCommon,
  isBoss,
  PSTATE,
  DIFFICULTIES,
  type DifficultyId,
} from '../shared/constants';

const argv = process.argv.slice(2);
const ch = Number(argv[0] ?? 6);
const lastStep = Number(argv[1] ?? 1);
const N = Number(argv[2] ?? 4);
const RUNS = Number(argv[3] ?? 10);
const MODE = argv[4] ?? 'walk';
const DIFFS = (process.env.ONLY?.split(',') ?? DIFFICULTIES.map((d) => d.id)) as DifficultyId[];
if (process.env.OVERRIDE) {
  const o = JSON.parse(process.env.OVERRIDE) as Partial<Record<DifficultyId, object>>;
  for (const [k, v] of Object.entries(o)) Object.assign(DIFFICULTY[k as DifficultyId], v);
}
const DT = 1 / 30;
/** Moving pace (m/s): well under PLAYER.speed, for looting, looking round and regrouping. */
const WALK = Number(process.env.WALK ?? 1.2);
/** Seconds between a survivor's kills of a common (a special takes SP_SHOTS of them, a Brute 30). */
const GAP = Number(process.env.GAP ?? 1.1);
/** Furthest a survivor shoots (m). */
const SHOOT = Number(process.env.SHOOT ?? 16);
/** A visible active zombie this close (m) stops the squad; it never stands still more than STALL s at a stretch. */
const ENGAGE = 9,
  STALL = 6;
const SP_SHOTS = 4;
/** Seconds each survivor trails the one ahead. */
const LAG = 0.9;
const MAX_T = 900;
const ws = () => ({ send() {}, readyState: 1, close() {}, on() {} }) as any;

interface Run {
  t: number;
  done: boolean;
  perHead: number;
  spawned: number;
  specials: number;
  hordes: number;
  hordeZ: number;
  trapWaves: number;
  pinned: number;
  peakNear: number;
  byType: Record<string, number>;
}

function run(diff: DifficultyId): Run {
  const r = new Room('SIM', ch, false, -1, false, diff) as any;
  r.destroy();
  for (let k = 0; k < N; k++) r.addPlayer(ws(), 'bot' + k);
  if (r.state !== 'play') r.reset(false);
  const L = r.L;
  const out: Run = {
    t: 0,
    done: false,
    perHead: 0,
    spawned: 0,
    specials: 0,
    hordes: 0,
    hordeZ: 0,
    trapWaves: 0,
    pinned: 0,
    peakNear: 0,
    byType: {},
  };
  const queued = () => r.waves.reduce((a: number, w: any) => a + w.left, 0);
  const trapNoise = r.trapNoise.bind(r);
  r.trapNoise = (tr: unknown) => {
    out.trapWaves++;
    trapNoise(tr);
  };
  const horde = r.horde.bind(r);
  r.horde = (...a: unknown[]) => {
    out.hordes++;
    const before = queued();
    horde(...a);
    out.hordeZ += queued() - before;
  };
  const spawnZombie = r.spawnZombie.bind(r);
  r.spawnZombie = (type: number, ...a: unknown[]) => {
    out.spawned++;
    if (!isCommon(type) && !isBoss(type)) out.specials++;
    return spawnZombie(type, ...a);
  };
  // Damage: recorded (after difficulty and armour off), health put back, so nobody goes down.
  let dmg = 0;
  const damagePlayer = r.damagePlayer.bind(r);
  r.damagePlayer = (p: any, d: number, sx: number, sz: number, ...a: unknown[]) => {
    const hp = p.hp;
    p.hp = 1e6;
    p.armor = 0;
    damagePlayer(p, d, sx, sz, ...a);
    const taken = 1e6 - p.hp;
    p.hp = hp;
    dmg += taken;
    // Blamed on the zombie nearest the hit's source point.
    let who = -1,
      wd = Infinity;
    for (const z of r.zombies.values()) {
      const dd = Math.hypot(z.x - sx, z.z - sz);
      if (dd < wd) [wd, who] = [dd, z.type];
    }
    const id = who < 0 ? 'other' : ZTYPES[who].id;
    out.byType[id] = (out.byType[id] ?? 0) + taken;
  };
  if (MODE === 'shoot-alarms')
    L.def.traps.forEach((q: any, i: number) => {
      if (q.kind === 'light') r.traps.st[i] = 3; // TRAP_ST.SPENT
    });
  const players = [...r.players.values()] as any[];
  const lead = players[0];
  const trail = [{ x: lead.x, y: lead.y, z: lead.z }];
  const nextShot = new Map<number, number>();
  const hits = new Map<number, number>();
  const { W, H } = L;
  let t = 0,
    stall = 0;
  while (t < MAX_T && r.step <= lastStep) {
    // The walk is what's measured: a 'use' or 'collect' step completes at once.
    if (r.cur?.kind === 'collect') r.collected = 999;
    else if (r.cur?.kind === 'use') r.completeStep();
    let near = 0,
      engaged = false;
    for (const z of r.zombies.values()) {
      if (z.dormant) continue;
      const d = Math.hypot(z.x - lead.x, z.z - lead.z);
      if (d < 15 && isCommon(z.type)) near++;
      if (d < 2.5 || (d < ENGAGE && r.sight(lead.x, lead.y, lead.z, z.x, z.y, z.z))) engaged = true;
    }
    if (players.some((p) => p.pinned || p.st !== PSTATE.ALIVE)) engaged = true;
    stall = engaged ? stall + DT : 0;
    if (stall > STALL) {
      engaged = false;
      if (stall > STALL + 2) stall = 0;
    }
    out.peakNear = Math.max(out.peakNear, near);
    // The lead walks down the objective field; the others follow in single file on its trail.
    const field = r.objectiveField();
    if (!engaged && field) {
      let budget = WALK * DT;
      for (let it = 0; it < 4 && budget > 1e-4; it++) {
        const n0 = L.nodeAt(lead.x, lead.y, lead.z);
        const k = Math.floor(n0 / (W * H)),
          x0 = (n0 % (W * H)) % W,
          z0 = ((n0 % (W * H)) / W) | 0;
        let best = n0,
          bv = field[n0];
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ])
          for (const dk of [0, 1, -1]) {
            const kk = k + dk,
              xx = x0 + dx,
              zz = z0 + dz;
            if (kk < 0 || kk >= L.levels || xx < 0 || zz < 0 || xx >= W || zz >= H) continue;
            const nn = kk * W * H + zz * W + xx;
            if (field[nn] < bv) [bv, best] = [field[nn], nn];
          }
        if (best === n0) break;
        const c = L.centre(best);
        const dx = c.x - lead.x,
          dz = c.z - lead.z,
          d = Math.hypot(dx, dz),
          s = Math.min(d, budget);
        lead.x += (dx / (d || 1)) * s;
        lead.z += (dz / (d || 1)) * s;
        lead.y = lead.gy = c.y;
        budget -= s;
        if (d > s) break;
      }
      trail.push({ x: lead.x, y: lead.y, z: lead.z });
    }
    players.forEach((p, i) => {
      if (i === 0 || p.pinned) return;
      const q = trail[Math.max(0, trail.length - 1 - Math.round((i * LAG) / DT))];
      p.x = q.x + (i % 2 ? 0.7 : -0.7);
      p.z = q.z;
      p.y = p.gy = q.y;
    });
    for (const p of players) {
      p.node = L.nodeAt(p.x, p.y, p.z);
      if (p.pinned) out.pinned += DT;
    }
    // Each survivor kills the nearest zombie in sight every GAP s (a special takes SP_SHOTS kills' worth).
    for (const p of players) {
      if (p.pinned || t < (nextShot.get(p.id) ?? 0)) continue;
      let best: any = null,
        bd = Infinity;
      for (const z of r.zombies.values()) {
        if (z.dormant || z.hp <= 0) continue;
        const d = Math.hypot(z.x - p.x, z.z - p.z);
        if (d < bd && d < SHOOT && r.sight(p.x, p.y, p.z, z.x, z.y, z.z)) [bd, best] = [d, z];
      }
      if (!best) continue;
      nextShot.set(p.id, t + GAP);
      if (isCommon(best.type)) r.damageZombie(best, 1e5, p, false);
      else {
        const h = (hits.get(best.id) ?? 0) + 1;
        hits.set(best.id, h);
        if (h >= (best.type === ZT.BRUTE ? 30 : SP_SHOTS)) r.damageZombie(best, 1e6, p, false);
      }
    }
    if (MODE === 'trip-alarms')
      L.def.traps.forEach((q: any, i: number) => {
        if (
          q.kind === 'light' &&
          Math.abs(q.y - lead.y) < 2 &&
          Math.hypot(q.x - lead.x, q.z - lead.z) < 10
        )
          r.traps.trigger(i, lead.id);
      });
    r.tick(DT);
    t += DT;
  }
  out.t = t;
  out.done = r.step > lastStep;
  out.perHead = dmg / N;
  return out;
}

const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
const res = new Map<DifficultyId, Run[]>();
for (const d of DIFFS)
  res.set(
    d,
    Array.from({ length: RUNS }, () => run(d)),
  );
const normal = res.get('normal') ? avg(res.get('normal')!.map((x) => x.perHead)) : NaN;
console.log(
  `chapter index ${ch}, steps 0-${lastStep}, ${N} survivors, ${RUNS} runs each, ${MODE}, walk ${WALK} m/s`,
);
console.table(
  DIFFS.map((d) => {
    const rs = res.get(d)!;
    const dmg = avg(rs.map((x) => x.perHead));
    const types: Record<string, number> = {};
    for (const x of rs)
      for (const [k, v] of Object.entries(x.byType)) types[k] = (types[k] ?? 0) + v / RUNS / N;
    const top = Object.entries(types)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, v]) => `${k} ${Math.round(v)}`)
      .join(', ');
    return {
      difficulty: d,
      'time s': Math.round(avg(rs.map((x) => x.t))),
      done: `${rs.filter((x) => x.done).length}/${RUNS}`,
      'damage/survivor': Math.round(dmg),
      'x normal': Number.isFinite(normal) && normal > 0 ? +(dmg / normal).toFixed(1) : '-',
      worst: Math.round(Math.max(...rs.map((x) => x.perHead))),
      spawned: Math.round(avg(rs.map((x) => x.spawned))),
      specials: +avg(rs.map((x) => x.specials)).toFixed(1),
      hordes: +avg(rs.map((x) => x.hordes)).toFixed(1),
      'horde zombies': Math.round(avg(rs.map((x) => x.hordeZ))),
      'trap waves': +avg(rs.map((x) => x.trapWaves)).toFixed(1),
      'pinned s': Math.round(avg(rs.map((x) => x.pinned))),
      'most damage': top,
    };
  }),
);
process.exit(0);
