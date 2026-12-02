// Dev check for chapter 5's two maps (docs/ch5-contract.md), in process, no network: one god-mode tester plays every
// step of ch5a and ch5b in order, doing what each step kind asks (escort: walk with the vehicle; carry: fetch each item;
// split: throw both switches, alone; a boss with Step.bossOpens: kill it and see its door open; a hold with carry gates:
// carry a drum each time the timer stops). Then: a restart from each checkpoint, and a room begun at each checkpoint,
// leave vehicles, items, switches and doors as that checkpoint implies; a wipe in the middle of an escort leg or with a
// drum on a shoulder puts the vehicle back where the attempt began and the drum home; winning a map leads to the right
// next one. Notes (not failures) say how long each escort leg takes unhindered and where a track turns sharply.
// It follows whatever the map files say, so it keeps working when the map agents replace the placeholders.
// Exit code 1 on failure. Usage: npm run check:ch5
import { CHAPTERS, getLevel, nextChapter } from '../shared/chapters';
import { TICK_HZ, TILE, STOREY, PSTATUS, WEAPONS, MEDS } from '../shared/constants';
import { BOSS_TYPE, BPART } from '../shared/bosses';
import { F, Level, LevelBuilder, vehicleAt } from '../shared/level';
import { validateChapter } from '../shared/validate';
import { dataOf } from '../server/chapterdata';
import { carOffset, carPose, CARRY_ST, ESCORT, VEHICLES } from '../shared/quests';
import type { Rect, Step, Vehicle } from '../shared/level';
import type { GameEvent, ServerMsg } from '../shared/protocol';
import { Room } from '../server/room';

let failed = 0;
const fail = (msg: string) => {
  console.error('FAIL:', msg);
  failed++;
};
const DT = 1 / TICK_HZ;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

function setup(ch: number, startAt = -1) {
  let last: (ServerMsg & { t: 's' }) | null = null;
  const events: GameEvent[] = [];
  const ws = {
    readyState: 1,
    send(raw: string) {
      const m = JSON.parse(raw) as ServerMsg;
      if (m.t === 's') {
        last = m;
        events.push(...m.ev);
      }
    },
  };
  const r = new Room(`C${ch}`, ch, true, startAt) as Any;
  r.destroy();
  const p = r.addPlayer(ws as Any, 'Tester');
  r.onMessage(p, { t: 'dbgf', god: 1, calm: 1 });
  const put = (x: number, z: number, y = 0) => {
    p.x = x;
    p.z = z;
    p.y = p.gy = y;
    p.hp = 100;
    p.st = 0;
    r.place(p);
  };
  const tick = (secs = DT) => {
    for (let i = 0; i < Math.max(1, Math.round(secs / DT)); i++) r.tick(DT);
  };
  return { r, p, events, put, tick, snap: () => last as Any };
}
const mid = (a: Rect) => ({
  x: ((a.x0 + a.x1 + 1) / 2) * TILE,
  z: ((a.z0 + a.z1 + 1) / 2) * TILE,
  y: (a.lv ?? 0) * STOREY,
});
/** An open spot beside pickup `id` (machines are solid). */
function beside(r: Any, id: number): { x: number; z: number; y: number } {
  const pk = r.L.def.pickups[id],
    L = r.L,
    lv = L.storeyOf(pk.y);
  for (const [dx, dz] of [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
  ]) {
    const tx = Math.floor(pk.x / TILE) + dx,
      tz = Math.floor(pk.z / TILE) + dz;
    if (!L.solidAt(tx, tz, r.doors, lv))
      return { x: (tx + 0.5) * TILE, z: (tz + 0.5) * TILE, y: pk.y };
  }
  return { x: pk.x, z: pk.z, y: pk.y };
}

/**
 * Where the tester walks with vehicle `v` (lead car `s` m along): on the track 2 m behind its last car. Within
 * ESCORT.near of it, and never where a car is about to be, whatever the track does (beside the lead car is, on the
 * inside of a corner: the car's body swings there when it turns, and it waits for whoever stands in the way).
 */
function behind(v: Vehicle, s: number): { x: number; z: number } {
  const last = v.cars.length - 1;
  return carPose(v, s - carOffset(v, last) - VEHICLES[v.cars[last]].len / 2 - 2, 0);
}

/** Play map `ch` from its start to its win. Returns the 'end' event's next-chapter index (or -2 if it never ended). */
function play(ch: number): number {
  const name = CHAPTERS[ch].id,
    def = getLevel(ch).def;
  const { r, p, events, put, tick, snap } = setup(ch);
  const seen = new Set<string>();
  const carryOne = (s: Step, area: Rect): boolean => {
    const pk = def.pickups.find(
      (q) => q.kind === 'item' && q.group === s.group && r.quests.itemState(q.id) !== CARRY_ST.DONE,
    );
    if (!pk) {
      fail(`${name}: no item of "${s.group}" left to carry`);
      return false;
    }
    put(pk.x, pk.z, pk.y);
    r.onMessage(p, { t: 'u', id: pk.id });
    tick();
    if (!(r.statusOf(p) & PSTATUS.CARRY)) {
      fail(`${name}: E on item ${pk.id} did not pick it up`);
      return false;
    }
    const c = mid(area);
    put(c.x, c.z, c.y);
    tick(DT * 2);
    if (r.quests.itemState(pk.id) !== CARRY_ST.DONE) {
      fail(`${name}: item ${pk.id} was not delivered in its area`);
      return false;
    }
    return true;
  };
  for (let guard = 0; guard < 60 && r.state === 'play'; guard++) {
    const i = r.step as number,
      s = def.steps[i] as Step,
      what = `${name} step ${i + 1} (${s.kind} "${s.objective}")`;
    seen.add(
      s.kind +
        (s.boss ? '+boss' : '') +
        (s.gates?.some((g) => g.carry !== undefined) ? '+carrygate' : ''),
    );
    // A boss whose body is a door: it must come, its door must be shut until it dies and open the moment it does.
    if (s.boss && s.bossOpens) {
      r.onMessage(p, { t: 'dbgf', calm: 0 });
      // In front of it, 12 m down the way it faces (yaw 0 = -z, PI/2 = -x; the Snorer is only hurt from inside his gust zone).
      const at = s.bossAt ?? s.at,
        yaw = s.bossYaw ?? Math.PI / 2;
      const front = (o: { x: number; z: number }) =>
        put(o.x - Math.sin(yaw) * 12, o.z - Math.cos(yaw) * 12, at.y ?? 0);
      front(at);
      for (
        let k = 0;
        k < 90 && ![...r.zombies.values()].some((z: Any) => z.type === BOSS_TYPE[s.boss!]);
        k++
      )
        tick();
      const boss = [...r.zombies.values()].find((z: Any) => z.type === BOSS_TYPE[s.boss!]) as Any;
      if (!boss) {
        fail(`${what}: its boss never came`);
        break;
      }
      if (s.bossYaw !== undefined && Math.abs(boss.ry - s.bossYaw) > 0.01)
        fail(`${what}: the boss does not face bossYaw`);
      if (s.bossOpens.some((d) => r.doors & (1 << d)))
        fail(`${what}: a bossOpens door is open while the boss lives`);
      // Kill it from there: hit after hit, on its weak spot whenever that is live (the Snorer's health is gated by his
      // phases: he only goes after his third bubble has popped, and may roll off rather than drop), for up to 90 s.
      const open = () => s.bossOpens!.every((d) => r.doors & (1 << d));
      const t0 = r.time;
      for (let k = 0; k < 90 * TICK_HZ && !open(); k++) {
        front(r.zombies.has(boss.id) ? boss : at);
        if (r.zombies.has(boss.id) && boss.hp > 0)
          r.damageZombie(boss, 1e7, p, false, { kind: 'bullet', part: BPART.BUBBLE });
        tick();
      }
      if (open())
        console.log(
          `note: ${what}: the ${s.boss} beaten in ${(r.time - t0).toFixed(0)} s by a tester who never misses`,
        );
      if (!open())
        fail(
          `${what}: bossOpens doors did not open when the boss died (boss hp ${boss.hp}, ${r.zombies.has(boss.id) ? 'still there' : 'gone'})`,
        );
      r.onMessage(p, { t: 'dbgf', calm: 1 });
    }
    switch (s.kind) {
      case 'reach':
      case 'gather': {
        const c = mid(s.area!);
        put(c.x, c.z, c.y);
        tick(DT * 2);
        break;
      }
      case 'collect':
        for (const pk of def.pickups)
          if (pk.kind === 'item' && pk.group === s.group) {
            put(pk.x, pk.z, pk.y);
            r.onMessage(p, { t: 'u', id: pk.id });
            tick();
          }
        break;
      case 'holdout': {
        const guardT = (s.hold ?? 60) + 30;
        for (let t = 0; t < guardT && r.step === i; t += 1) {
          put(s.at.x, s.at.z, s.at.y ?? 0);
          tick(1);
        }
        break;
      }
      case 'use': {
        const c = beside(r, s.target!);
        put(c.x, c.z, c.y);
        r.onMessage(p, { t: 'u', id: s.target! });
        tick();
        if (!s.hold) break;
        // The hold: stand by the machine; each time the timer stops on a carry gate, carry a drum to its area.
        let stops = 0;
        for (let t = 0; t < s.hold * 4 && r.step === i && r.state === 'play'; t++) {
          put(c.x, c.z, c.y);
          tick(1);
          const gt = snap()?.gt as [number, number, number] | undefined,
            g = gt ? s.gates?.[gt[0]] : undefined;
          if (g?.carry !== undefined && g.area) {
            stops++;
            if (!carryOne(s, g.area)) break;
          } else if (g?.area) {
            const a = mid(g.area);
            for (let k = 0; k < (g.secs ?? 0) * TICK_HZ + 30; k++) {
              put(a.x, a.z, a.y);
              tick();
            }
          } else if (g?.items !== undefined)
            for (const pk of def.pickups)
              if (pk.kind === 'item' && pk.group === s.group && !r.taken.has(pk.id)) {
                put(pk.x, pk.z, pk.y);
                r.onMessage(p, { t: 'u', id: pk.id });
                tick();
                break;
              }
        }
        const want = s.gates?.filter((g) => g.carry !== undefined).length ?? 0;
        if (want && stops < want)
          fail(`${what}: the timer stopped on ${stops} carry gate(s), want ${want}`);
        // Every drum the gates asked for is in: a spare one stays in its store (nobody lugs a drum nothing wants).
        const spare = def.pickups.find(
          (q) =>
            q.kind === 'item' && q.group === s.group && r.quests.itemState(q.id) === CARRY_ST.HOME,
        );
        if (want && stops >= want && spare && r.step === i && r.state === 'play') {
          put(spare.x, spare.z, spare.y);
          r.onMessage(p, { t: 'u', id: spare.id });
          tick();
          if (r.statusOf(p) & PSTATUS.CARRY)
            fail(`${what}: a spare item could be picked up after the last carry gate was passed`);
          for (let t = 0; t < s.hold * 4 && r.step === i && r.state === 'play'; t++) {
            put(c.x, c.z, c.y);
            tick(1);
          }
        }
        break;
      }
      case 'escort': {
        const v = def.vehicles[s.vehicle!];
        // Far away it must wait; beside it, it rolls to the end of the leg.
        put(def.spawns[0].x, def.spawns[0].z, def.spawns[0].y ?? 0);
        tick(1);
        if (Math.abs(r.quests.at(v.id) - (s.from ?? 0)) > 0.01)
          fail(`${what}: the vehicle moved with nobody near`);
        const secs = (s.to! - (s.from ?? 0)) / ((v.speed || ESCORT.speed) * 0.66) + 20;
        let took = 0;
        for (; took < secs * TICK_HZ && r.step === i; took++) {
          const c = behind(v, r.quests.at(v.id));
          put(c.x, c.z, v.y);
          tick();
        }
        if (r.step === i)
          fail(
            `${what}: the vehicle never arrived (at ${r.quests.at(v.id).toFixed(1)} of ${s.to}, state ${snap()?.qx?.[0]})`,
          );
        else
          console.log(
            `note: ${what}: ${(s.to! - (s.from ?? 0)).toFixed(0)} m, ${(took / TICK_HZ).toFixed(0)} s with a clear road`,
          );
        if (r.step === i) break;
        else if (Math.abs((snap()?.vh?.[v.id] ?? -1) - s.to!) > 0.02)
          fail(`${what}: the snapshot's vh is ${snap()?.vh?.[v.id]}, want ${s.to}`);
        break;
      }
      case 'carry':
        for (let k = 0; k < (s.count ?? 0) && r.step === i; k++) if (!carryOne(s, s.area!)) break;
        break;
      case 'split': {
        // Alone: throw one, run to the other inside SPLIT.soloWindow.
        for (const id of s.pair!) {
          const c = beside(r, id);
          for (let k = 0; k < 6 && r.step === i; k++) {
            put(c.x, c.z, c.y);
            r.onMessage(p, { t: 'hu', id });
            tick(0.5);
          }
        }
        break;
      }
    }
    if (r.state === 'play' && r.step === i) {
      fail(`${what}: could not be completed`);
      break;
    }
  }
  for (let k = 0; k < 4; k++) r.tick(DT);
  const end = events.find((e) => e[0] === 'end') as Any;
  if (!end || end[1] !== 1) {
    fail(`${name}: the map was not won (stopped at step ${r.step + 1} of ${def.steps.length})`);
    return -2;
  }
  console.log(
    `ok: ${name} played start to win (${def.steps.length} steps; kinds: ${[...seen].sort().join(', ')})`,
  );
  return end[5];
}

/** After checkpoint step `cp` of map `ch` (a restart after a wipe, and a room begun there): everything before it is done. */
function checkpoint(ch: number, cp: number): void {
  const name = `${CHAPTERS[ch].id} checkpoint at step ${cp + 1}`,
    L = getLevel(ch),
    def = L.def;
  for (const mode of ['restart', 'fresh room'] as const) {
    const { r, p, tick, put } = mode === 'fresh room' ? setup(ch, cp) : setup(ch);
    if (mode === 'restart') {
      r.checkpoint = r.checkpointFor(cp);
      r.reset(true);
      p.x = 0;
      tick();
    }
    if (r.step !== cp + 1) {
      fail(`${name} (${mode}): the room is at step ${r.step + 1}`);
      continue;
    }
    if (r.doors !== (L.doorsAfter(cp + 1) & ~r.bursts.sideMask))
      fail(
        `${name} (${mode}): doors ${r.doors.toString(2)}, want ${L.doorsAfter(cp + 1).toString(2)}`,
      );
    def.vehicles.forEach((v) => {
      const want = vehicleAt(def.steps, v.id, cp + 1);
      if (Math.abs(r.quests.at(v.id) - want) > 0.01)
        fail(`${name} (${mode}): vehicle ${v.id} is at ${r.quests.at(v.id)}, want ${want}`);
    });
    def.steps.forEach((s, i) => {
      if (i > cp) return;
      if (s.kind === 'split')
        for (const id of s.pair!)
          if (!r.taken.has(id))
            fail(`${name} (${mode}): split switch ${id} of step ${i + 1} is not taken`);
      if (s.kind === 'carry' || s.gates?.some((g) => g.carry !== undefined))
        for (const pk of def.pickups)
          if (pk.kind === 'item' && pk.group === s.group && !r.taken.has(pk.id))
            fail(`${name} (${mode}): carry item ${pk.id} of step ${i + 1} is not taken`);
    });
    // Nothing of a finished step can be picked up or carried again.
    const old = def.steps.find((s, i) => i <= cp && s.kind === 'carry');
    if (old) {
      const pk = def.pickups.find((q) => q.kind === 'item' && q.group === old.group)!;
      put(pk.x, pk.z, pk.y);
      r.onMessage(p, { t: 'u', id: pk.id });
      tick();
      if (r.statusOf(p) & PSTATUS.CARRY)
        fail(`${name} (${mode}): a delivered item could be picked up again`);
    }
  }
  console.log(
    `ok: ${name}: a restart and a room begun there both have the vehicles parked, items delivered, switches thrown and doors set`,
  );
}

/**
 * A wipe in the middle of each escort leg and each carry of map `ch` (jumped to as a dev jump does): the attempt starts
 * again from the last checkpoint before it (or the map's start) with every vehicle where that implies, no drum on a
 * shoulder and every drum of the step at home.
 */
function wipes(ch: number): void {
  const name = CHAPTERS[ch].id,
    def = getLevel(ch).def;
  let n = 0;
  def.steps.forEach((s, i) => {
    if (s.kind !== 'escort' && s.kind !== 'carry') return;
    const what = `${name} step ${i + 1} (${s.kind})`,
      { r, p, put, tick } = setup(ch);
    r.onMessage(p, { t: 'dbg', step: i });
    tick();
    if (r.step !== i) {
      fail(`${what}: a dev jump did not get there`);
      return;
    }
    if (s.kind === 'escort') {
      const v = def.vehicles[s.vehicle!];
      for (let t = 0; t < 4 * TICK_HZ; t++) {
        const c = behind(v, r.quests.at(v.id));
        put(c.x, c.z, v.y);
        tick();
      }
      if (!(r.quests.at(v.id) > (s.from ?? 0) + 1))
        fail(
          `${what}: the vehicle did not set off (at ${r.quests.at(v.id).toFixed(2)}, leg from ${s.from})`,
        );
    } else {
      const pk = def.pickups.find((q) => q.kind === 'item' && q.group === s.group)!;
      put(pk.x, pk.z, pk.y);
      r.onMessage(p, { t: 'u', id: pk.id });
      tick();
      if (!(r.statusOf(p) & PSTATUS.CARRY)) fail(`${what}: E on item ${pk.id} did not pick it up`);
    }
    let cp = -1;
    def.steps.forEach((q, k) => {
      if (k < i && q.kind === 'gather' && q.checkpoint) cp = k;
    });
    r.checkpoint = cp >= 0 ? r.checkpointFor(cp) : null;
    r.reset(cp >= 0);
    tick();
    if (r.step !== cp + 1)
      fail(`${what}: after the wipe the room is at step ${r.step + 1}, want ${cp + 2}`);
    def.vehicles.forEach((v) => {
      const want = vehicleAt(def.steps, v.id, cp + 1);
      if (Math.abs(r.quests.at(v.id) - want) > 0.01)
        fail(
          `${what}: after the wipe vehicle ${v.id} is at ${r.quests.at(v.id).toFixed(2)}, want ${want}`,
        );
    });
    if (r.statusOf(p) & PSTATUS.CARRY) fail(`${what}: still carrying after the wipe`);
    if (s.kind === 'carry')
      for (const pk of def.pickups)
        if (
          pk.kind === 'item' &&
          pk.group === s.group &&
          r.quests.itemState(pk.id) !== CARRY_ST.HOME
        )
          fail(`${what}: item ${pk.id} is not at home after the wipe`);
    n++;
  });
  if (n)
    console.log(
      `ok: ${name}: a wipe in the middle of each of its ${n} escort and carry steps starts that attempt clean`,
    );
}
/**
 * Notes on each vehicle's track: a vertex where it turns sharply. A car's pose snaps to the next segment as its middle
 * passes a vertex (shared/quests.ts carPose), so at a sharp one its body swings round at once; the server stops the
 * vehicle while a survivor stands where it will swing to. Many gentle vertices drive better than one sharp one.
 */
function corners(ch: number): void {
  for (const v of getLevel(ch).def.vehicles)
    for (let i = 1; i < v.track.length - 1; i++) {
      const a = v.track[i - 1],
        b = v.track[i],
        c = v.track[i + 1];
      let turn =
        (Math.abs(Math.atan2(c.z - b.z, c.x - b.x) - Math.atan2(b.z - a.z, b.x - a.x)) * 180) /
        Math.PI;
      if (turn > 180) turn = 360 - turn;
      if (turn > 30)
        console.log(
          `note: ${CHAPTERS[ch].id} vehicle ${v.id} turns ${turn.toFixed(0)} degrees at track point ${i} (${(b.x / TILE).toFixed(1)}, ${(b.z / TILE).toFixed(1)}): its cars snap round there`,
        );
    }
}

/**
 * Step.park (docs/ch5-contract.md section 5), on a small map built here: a bus escorted one leg, then moved on by a
 * `reach` step's park. It is simply there the moment the step completes (the snapshot's `vh` jumps), unless a survivor
 * stands where it will be (then as soon as they leave); a checkpoint restart, a room begun at the checkpoint and a
 * restart from the map's start all put it where the completed steps say.
 */
function parks(): void {
  const b = new LevelBuilder(44, 20);
  b.carve(2, 2, 41, 17, F.ASPHALT);
  b.carve(36, 12, 41, 17, F.SAFE);
  b.start([
    [4, 12],
    [5, 12],
    [4, 13],
    [5, 13],
  ]);
  const bus = b.vehicle('bus', [
    [8.5, 6.5],
    [16.5, 6.5],
    [30.5, 6.5],
  ]);
  b.escort(bus, 1, { objective: 'Escort the bus' });
  b.reach({ x0: 4, z0: 14, x1: 6, z1: 16 }, { objective: 'Walk away', park: [bus, 2] });
  b.gather({ x0: 36, z0: 12, x1: 41, z1: 17 }, { objective: 'Safe room', checkpoint: true });
  b.reach({ x0: 2, z0: 2, x1: 3, z1: 3 }, { objective: 'Go on' });
  let threw = false;
  try {
    b.reach({ x0: 2, z0: 2, x1: 3, z1: 3 }, { objective: 'Back up', park: [bus, 1] });
  } catch {
    threw = true;
  }
  if (!threw) fail('park: the builder accepted a park behind where the vehicle already is');
  // A park followed at once by a leg of the same vehicle: the validator refuses it.
  {
    const c = new LevelBuilder(44, 20);
    c.carve(2, 2, 41, 17, F.ASPHALT);
    c.start([
      [4, 12],
      [5, 12],
      [4, 13],
      [5, 13],
    ]);
    const v2 = c.vehicle('bus', [
      [8.5, 6.5],
      [16.5, 6.5],
      [30.5, 6.5],
    ]);
    c.reach({ x0: 4, z0: 14, x1: 6, z1: 16 }, { objective: 'Walk away', park: [v2, 1] });
    c.escort(v2, 2, { objective: 'Escort the bus' });
    const errs = validateChapter(
      new Level(
        c.done({
          id: 'parktest2',
          title: 'Park test 2',
          subtitle: '',
          intro: '',
          theme: getLevel(0).def.theme,
        }),
      ),
    ).errors;
    if (!errs.some((e) => /escorts it straight away/.test(e)))
      fail('park: the validator accepts a park followed at once by an escort of the same vehicle');
  }
  const L = new Level(
    b.done({
      id: 'parktest',
      title: 'Park test',
      subtitle: '',
      intro: '',
      theme: getLevel(0).def.theme,
    }),
  );
  const def = L.def,
    v = def.vehicles[bus],
    at1 = v.at[1],
    at2 = v.at[2];
  const bad = validateChapter(L).errors.filter((e) => /vehicle|park/.test(e));
  if (bad.length) fail(`park: the validator rejects the test map: ${bad.join('; ')}`);
  if (def.steps[1].park?.vehicle !== bus || Math.abs((def.steps[1].park?.to ?? 0) - at2) > 0.01)
    fail(`park: Step.park is ${JSON.stringify(def.steps[1].park)}, want vehicle ${bus} at ${at2}`);
  if (vehicleAt(def.steps, bus, 1) !== at1 || vehicleAt(def.steps, bus, 2) !== at2)
    fail('park: vehicleAt does not follow the leg and the park');
  const { r, p, put, tick, snap } = setup(0);
  r.loadTestLevel(dataOf(L));
  r.onMessage(p, { t: 'dbgf', god: 1, calm: 1 });
  // The leg, walked from behind the bus.
  for (let k = 0; k < 60 * TICK_HZ && r.step === 0; k++) {
    const w = behind(v, r.quests.at(bus));
    put(w.x, w.z);
    tick();
  }
  if (r.step !== 1 || Math.abs(r.quests.at(bus) - at1) > 0.01) {
    fail(`park: the leg did not finish (step ${r.step + 1}, bus at ${r.quests.at(bus)})`);
    return;
  }
  // A teammate stands where it is to be parked: the step completes, the bus waits for them to move, then it is there.
  const mate = r.addPlayer({ readyState: 3, send() {} } as Any, 'Mate'),
    spot = carPose(v, at2, 0);
  mate.x = spot.x;
  mate.z = spot.z;
  mate.y = mate.gy = 0;
  r.place(mate);
  const c = mid(def.steps[1].area!);
  put(c.x, c.z);
  tick(DT * 3);
  if (r.step !== 2) {
    fail(`park: the reach step did not complete (step ${r.step + 1})`);
    return;
  }
  if (Math.abs(r.quests.at(bus) - at1) > 0.01)
    fail(`park: the bus was put on top of a survivor (at ${r.quests.at(bus)})`);
  mate.x = c.x;
  mate.z = c.z;
  r.place(mate);
  tick(DT * 3);
  if (Math.abs(r.quests.at(bus) - at2) > 0.01)
    fail(`park: the bus is at ${r.quests.at(bus)} after the step, want ${at2}`);
  if (Math.abs((snap()?.vh?.[bus] ?? -1) - at2) > 0.02)
    fail(`park: the snapshot's vh is ${snap()?.vh?.[bus]}, want ${at2.toFixed(2)}`);
  r.removePlayer(mate);
  // Restarts: from the checkpoint after it (a wipe, and a room begun there), and from the map's start.
  for (const fresh of [false, true]) {
    r.checkpoint = r.checkpointFor(2);
    r.reset(true, fresh);
    tick();
    if (r.step !== 3 || Math.abs(r.quests.at(bus) - at2) > 0.01)
      fail(
        `park: after a checkpoint ${fresh ? 'start' : 'restart'} the bus is at ${r.quests.at(bus)} (step ${r.step + 1}), want ${at2}`,
      );
  }
  r.checkpoint = null;
  r.reset(false);
  tick();
  if (r.quests.at(bus) !== 0)
    fail(`park: after a restart from the start the bus is at ${r.quests.at(bus)}, want 0`);
  // A dev jump past the park step, and to before it.
  r.debugJump(2);
  tick();
  if (Math.abs(r.quests.at(bus) - at2) > 0.01)
    fail(`park: after a jump past the park the bus is at ${r.quests.at(bus)}, want ${at2}`);
  r.debugJump(1);
  tick();
  if (Math.abs(r.quests.at(bus) - at1) > 0.01)
    fail(`park: after a jump to the park step the bus is at ${r.quests.at(bus)}, want ${at1}`);
  console.log(
    `ok: park: a step's park moves its vehicle on (${at1.toFixed(0)} m to ${at2.toFixed(0)} m) once nobody stands there, in the snapshot, after restarts and jumps`,
  );
}

/**
 * Kit across the parts of one chapter: winning map `ch` loads the next; if that is a later part of the same chapter the
 * survivor keeps weapons, throwables, medical items, armour and health ('reset' says keep gear), otherwise all is fresh.
 */
function kit(ch: number): void {
  const { r, p, events, tick } = setup(ch),
    next = nextChapter(ch),
    a = CHAPTERS[ch],
    b = CHAPTERS[next];
  const same = b.no === a.no && b.part > a.part,
    gun = WEAPONS.findIndex((w) => w.slot === 'primary'),
    side = WEAPONS.findIndex((w, i) => i > 0 && w.slot === 'sidearm');
  const thr = WEAPONS.findIndex((w) => w.slot === 'throw' || (w as Any).throw);
  p.primary = gun;
  if (side > 0) p.sidearm = side;
  p.meds = MEDS.map(() => 1);
  p.armor = 40;
  p.hp = 63;
  p.downs = 1;
  if (thr >= 0) p.thr = { [thr]: 1 };
  r.win();
  for (let k = 0; k < 20 * TICK_HZ && r.ch === ch; k++) r.tick(DT);
  r.tick(DT);
  r.tick(DT);
  if (r.ch !== next) {
    fail(`kit: ${a.id} did not lead on to ${b.id}`);
    return;
  }
  const reset = [...events].reverse().find((e) => e[0] === 'reset') as Any,
    what = `kit: ${a.id} -> ${b.id}`;
  if (same) {
    if (
      p.primary !== gun ||
      (side > 0 && p.sidearm !== side) ||
      p.meds.some((n: number) => n !== 1) ||
      p.armor !== 40 ||
      (thr >= 0 && p.thr[thr] !== 1)
    )
      fail(
        `${what}: the kit was not carried over (primary ${p.primary}, sidearm ${p.sidearm}, meds ${p.meds}, armour ${p.armor}, throwables ${JSON.stringify(p.thr)})`,
      );
    if (p.hp !== 63 || p.downs !== 0)
      fail(
        `${what}: health ${p.hp} and downs ${p.downs}, want 63 and 0 (as a safe room leaves them)`,
      );
    if (reset?.[1] !== next || reset?.[5] !== 1)
      fail(`${what}: 'reset' is ${JSON.stringify(reset)}, want chapter ${next} with keep gear 1`);
    console.log(
      `ok: ${what}: weapons, throwables, medical items, armour and health are carried into the next part`,
    );
  } else {
    if (
      p.primary !== -1 ||
      p.sidearm !== 0 ||
      p.meds.some((n: number) => n !== 0) ||
      p.armor !== 0 ||
      p.hp !== 100 ||
      Object.keys(p.thr).length
    )
      fail(
        `${what}: a different chapter must start fresh (primary ${p.primary}, sidearm ${p.sidearm}, meds ${p.meds}, armour ${p.armor}, hp ${p.hp})`,
      );
    if (reset?.[5] !== 0) fail(`${what}: 'reset' says keep gear ${reset?.[5]}, want 0`);
    console.log(`ok: ${what}: a fresh start, as between any two chapters`);
  }
}

parks();
const maps = CHAPTERS.filter((c) => c.no === 5);
if (maps.length !== 2) fail(`chapter 5 should be two maps, found ${maps.length}`);
for (const c of maps) {
  const next = play(c.index);
  if (next !== -2 && next !== nextChapter(c.index))
    fail(`${c.id}: the 'end' event names map ${next} next, want ${nextChapter(c.index)}`);
  getLevel(c.index).def.steps.forEach((s, i) => {
    if (s.kind === 'gather' && s.checkpoint) checkpoint(c.index, i);
  });
  wipes(c.index);
  corners(c.index);
}
// Kit: carried from part 1 into part 2, fresh from part 2 back to part 1 and between chapters 1 and 2.
for (const c of maps) kit(c.index);
kit(0);
// Campaign order: the first campaign still loops on itself; chapter 5's halves follow each other.
const first = CHAPTERS.filter((c) => c.campaign === 1);
if (nextChapter(first[first.length - 1].index) !== first[0].index)
  fail('the last map of campaign 1 no longer leads back to its first');
if (maps.length === 2 && nextChapter(maps[0].index) !== maps[1].index)
  fail('ch5a does not lead to ch5b');
else
  console.log(
    `ok: campaign order: ${CHAPTERS.map((c) => `${c.id}->${CHAPTERS[nextChapter(c.index)].id}`).join(', ')}`,
  );

if (failed) {
  console.error(`${failed} chapter 5 check(s) failed`);
  process.exit(1);
}
console.log('CHAPTER 5 CHECK PASSED');
process.exit(0);
