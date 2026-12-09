// Dev check for Chapter 6's two maps (docs/ch6-contract.md), in process, no network: one god-mode tester plays every
// step of ch6a and ch6b in order, exercising quiet, ride, split, carry, boss + bossOpens, checkpoints, and kit carryover,
// plus unit contract checks for Bubble Blaster, Wind-Up Duck, Splash Cannon (F.WATER drown), Floatie, and Tooth Fairy.
// Exit code 1 on failure. Usage: npm run check:ch6
import { CHAPTERS, getLevel, nextChapter } from '../shared/chapters';
import {
  ANIM,
  PSTATE,
  PSTATUS,
  STOREY,
  TICK_HZ,
  TILE,
  WEAPONS,
  MEDS,
  ZSTATE,
  ZT,
  weaponIndex,
} from '../shared/constants';
import { TP_GRACE } from '../server/tuning';
import { BOSS_TYPE } from '../shared/bosses';
import { F, LevelBuilder, Level } from '../shared/level';
import { validateChapter } from '../shared/validate';
import { CARRY_ST, QUIET, QUIET_ST, RIDE, RIDE_ST, ridePose } from '../shared/quests';
import type { Rect, Step } from '../shared/level';
import type { GameEvent, ServerMsg } from '../shared/protocol';
import { dataOf } from '../server/chapterdata';
import { onShove } from '../server/combat';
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
  const r = new Room(`C6-${ch}`, ch, true, startAt) as Any;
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

function openMid(r: Any, a: Rect): { x: number; z: number; y: number } {
  const L = r.L,
    lv = a.lv ?? 0,
    y = lv * STOREY,
    cx = ((a.x0 + a.x1 + 1) / 2) * TILE,
    cz = ((a.z0 + a.z1 + 1) / 2) * TILE;
  let best: { x: number; z: number; y: number } | null = null,
    bestD = Infinity;
  for (let tz = a.z0; tz <= a.z1; tz++)
    for (let tx = a.x0; tx <= a.x1; tx++) {
      if (L.solidAt(tx, tz, r.doors, lv)) continue;
      const x = (tx + 0.5) * TILE,
        z = (tz + 0.5) * TILE,
        d = Math.hypot(x - cx, z - cz);
      if (d < bestD) {
        bestD = d;
        best = { x, z, y };
      }
    }
  return best ?? { x: cx, z: cz, y };
}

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

function play(ch: number): number {
  const name = CHAPTERS[ch].id,
    def = getLevel(ch).def;
  const { r, p, events, put, tick, snap } = setup(ch);

  const carryOne = (s: Step, area: Rect): boolean => {
    const pk = def.pickups.find(
      (q) => q.kind === 'item' && q.group === s.group && r.quests.itemState(q.id) !== CARRY_ST.DONE,
    );
    if (!pk) {
      fail(`${name}: no item of "${s.group}" left to carry`);
      return false;
    }
    const spot = beside(r, pk.id);
    put(spot.x, spot.z, spot.y);
    r.onMessage(p, { t: 'u', id: pk.id });
    tick();
    if (!(r.statusOf(p) & PSTATUS.CARRY)) {
      fail(`${name}: E on item ${pk.id} did not pick it up`);
      return false;
    }
    const c = openMid(r, area);
    put(c.x, c.z, c.y);
    tick(DT * 2);
    if (r.statusOf(p) & PSTATUS.CARRY) {
      fail(`${name}: item ${pk.id} did not deliver inside area`);
      return false;
    }
    return true;
  };

  const serveGates = (
    s: Step,
    i: number,
    park: { x: number; z: number; y: number },
    secs: number,
  ) => {
    for (let t = 0; t < secs && r.step === i && r.state === 'play'; t++) {
      put(park.x, park.z, park.y);
      tick(1);
      const gt = snap()?.gt as [number, number, number] | undefined,
        g = gt ? s.gates?.[gt[0]] : undefined;
      if (g?.carry !== undefined && g.area) {
        if (!carryOne(s, g.area)) break;
      } else if (g?.area) {
        const a = openMid(r, g.area);
        for (let k = 0; k < (g.secs ?? 0) * TICK_HZ + 30; k++) {
          put(a.x, a.z, a.y);
          tick();
        }
      } else if (g?.items !== undefined) {
        for (const pk of def.pickups)
          if (pk.kind === 'item' && pk.group === s.group && !r.taken.has(pk.id)) {
            const sp = beside(r, pk.id);
            put(sp.x, sp.z, sp.y);
            r.onMessage(p, { t: 'u', id: pk.id });
            tick();
            break;
          }
      }
    }
  };

  for (let i = 0; i < def.steps.length && r.state === 'play'; i++) {
    if (r.step !== i) {
      fail(`${name}: expected step ${i + 1}, at ${r.step + 1}`);
      break;
    }
    const s = def.steps[i],
      what = `${name} step ${i + 1} (${s.kind})`;

    if (s.boss && s.bossOpens) {
      r.onMessage(p, { t: 'dbgf', calm: 0 });
      const btype = BOSS_TYPE[s.boss];
      const at = s.bossAt ?? { x: p.x, y: p.y, z: p.z };
      for (let k = 0; k < 20 && ![...r.zombies.values()].some((z: Any) => z.type === btype); k++) {
        put(at.x, at.z, at.y ?? 0);
        tick(0.5);
      }
      const bosses = [...r.zombies.values()].filter((z: Any) => z.type === btype);
      if (!bosses.length) {
        fail(`${what}: boss ${s.boss} never spawned`);
        break;
      }
      if (s.bossOpens.some((d) => r.doors & (1 << d)))
        fail(`${what}: bossOpens door open while ${s.boss} still alive`);
      for (const b of bosses) {
        if (r.zombies.has(b.id) && b.hp > 0) r.damageZombie(b, 1e7, p, false, { kind: 'bullet' });
      }
      tick();
      if (!s.bossOpens.every((d) => r.doors & (1 << d)))
        fail(`${what}: bossOpens door did not open when ${s.boss} died`);
      r.onMessage(p, { t: 'dbgf', calm: 1 });
    }

    switch (s.kind) {
      case 'reach':
      case 'gather': {
        const c = openMid(r, s.area!);
        put(c.x, c.z, c.y);
        tick(DT * 2);
        break;
      }
      case 'collect':
        for (const pk of def.pickups)
          if (pk.kind === 'item' && pk.group === s.group) {
            const c = beside(r, pk.id);
            put(c.x, c.z, c.y);
            r.onMessage(p, { t: 'u', id: pk.id });
            tick();
          }
        break;
      case 'holdout':
        serveGates(s, i, { x: s.at.x, z: s.at.z, y: s.at.y ?? 0 }, (s.hold ?? 60) + 30);
        break;
      case 'use': {
        const c = beside(r, s.target!);
        put(c.x, c.z, c.y);
        r.onMessage(p, { t: 'u', id: s.target! });
        tick();
        if (!s.hold) break;
        serveGates(s, i, c, s.hold * 4);
        break;
      }
      case 'split': {
        for (const id of s.pair!) {
          const c = beside(r, id);
          for (let k = 0; k < 8 && r.step === i; k++) {
            put(c.x, c.z, c.y);
            r.onMessage(p, { t: 'hu', id });
            tick(0.5);
          }
        }
        break;
      }
      case 'quiet': {
        tick(0.1);
        const qx = snap()?.qx as number[] | undefined;
        if (!qx || qx[1] !== QUIET_ST.CALM) fail(`${what}: expected initial QUIET_ST.CALM qx`);
        if (!r.quests.quietCalm()) fail(`${what}: expected quests.quietCalm() true while calm`);
        const c = openMid(r, s.area!);
        put(c.x, c.z, c.y);
        tick(0.1);
        break;
      }
      case 'ride': {
        tick(0.1);
        const qx0 = snap()?.qx as number[] | undefined;
        if (!qx0 || qx0[0] !== RIDE_ST.IDLE) fail(`${what}: expected initial RIDE_ST.IDLE qx`);
        const c = beside(r, s.target!);
        const msgStart = events.length;
        put(c.x, c.z, c.y);
        r.onMessage(p, { t: 'u', id: s.target! });
        tick(0.1);
        if (!(r.statusOf(p) & PSTATUS.RIDE))
          fail(`${what}: E on ride switch did not set PSTATUS.RIDE`);
        const snapNow = snap()?.qx as number[] | undefined;
        if (!snapNow || snapNow[0] !== RIDE_ST.RUNNING)
          fail(`${what}: expected RIDE_ST.RUNNING in qx`);
        let maxY = p.y;
        const maxSecs = Math.max(s.hold ?? 0, RIDE.duration) + 15;
        for (let t = 0; t < maxSecs && r.step === i && r.state === 'play'; t++) {
          tick(1);
          if (r.statusOf(p) & PSTATUS.RIDE) maxY = Math.max(maxY, p.y);
        }
        if (s.ride && maxY <= s.ride.hubY) {
          fail(`${what}: rider never climbed above hubY (${maxY.toFixed(1)} <= ${s.ride.hubY})`);
        }
        if (s.rideCue?.length) {
          const wantLine = s.rideCue[0][1];
          const gotCue = events
            .slice(msgStart)
            .some((e) => e[0] === 'msg' && String(e[1]).includes(wantLine));
          if (!gotCue) fail(`${what}: apex rideCue "${wantLine}" was not emitted`);
        }
        if (r.statusOf(p) & PSTATUS.RIDE) fail(`${what}: PSTATUS.RIDE stayed set after completion`);
        break;
      }
      case 'carry':
        for (let k = 0; k < (s.count ?? 0) && r.step === i; k++) if (!carryOne(s, s.area!)) break;
        break;
    }

    if (r.state === 'play' && r.step === i) {
      fail(`${what}: step did not complete`);
      break;
    }
  }

  for (let k = 0; k < 4; k++) r.tick(DT);
  const end = events.find((e) => e[0] === 'end') as Any;
  if (!end || end[1] !== 1) {
    fail(`${name}: map was not won (stopped at step ${r.step + 1} of ${def.steps.length})`);
    return -2;
  }
  return end[5];
}

function checkpoint(ch: number, cp: number): void {
  const name = `${CHAPTERS[ch].id} checkpoint at step ${cp + 1}`,
    L = getLevel(ch),
    def = L.def;
  for (const mode of ['restart', 'fresh room'] as const) {
    const { r, tick } = mode === 'fresh room' ? setup(ch, cp) : setup(ch);
    if (mode === 'restart') {
      r.checkpoint = r.checkpointFor(cp);
      r.reset(true);
      tick();
    }
    if (r.step !== cp + 1) {
      fail(`${name} (${mode}): at step ${r.step + 1}, want ${cp + 2}`);
      continue;
    }
    if (r.doors !== (L.doorsAfter(cp + 1) & ~r.bursts.sideMask)) {
      fail(
        `${name} (${mode}): doors ${r.doors.toString(2)}, want ${L.doorsAfter(cp + 1).toString(2)}`,
      );
    }
    def.steps.forEach((s, i) => {
      if (i > cp) return;
      if (s.kind === 'split')
        for (const id of s.pair!)
          if (!r.taken.has(id))
            fail(`${name} (${mode}): split switch ${id} of step ${i + 1} is not taken`);
      if (s.kind === 'ride' && s.target !== undefined && !r.taken.has(s.target))
        fail(`${name} (${mode}): ride switch ${s.target} of step ${i + 1} is not taken`);
      if (s.kind === 'carry')
        for (const pk of def.pickups)
          if (pk.kind === 'item' && pk.group === s.group && !r.taken.has(pk.id))
            fail(`${name} (${mode}): carry item ${pk.id} of step ${i + 1} is not taken`);
    });
  }
}

function wipes(ch: number): void {
  const name = CHAPTERS[ch].id,
    def = getLevel(ch).def;
  def.steps.forEach((s, i) => {
    if (s.kind !== 'quiet' && s.kind !== 'ride' && s.kind !== 'carry') return;
    const what = `${name} step ${i + 1} (${s.kind})`,
      { r, p, put, tick, snap } = setup(ch);
    r.onMessage(p, { t: 'dbg', step: i });
    tick();
    if (r.step !== i) {
      fail(`${what}: dev jump failed`);
      return;
    }
    if (s.kind === 'quiet') {
      r.quietSpike(100, p.x, p.y, p.z);
      tick();
      if ((snap()?.qx?.[1] ?? -1) !== QUIET_ST.TRIPPED) fail(`${what}: quiet did not trip`);
    } else if (s.kind === 'ride') {
      const c = beside(r, s.target!);
      put(c.x, c.z, c.y);
      r.onMessage(p, { t: 'u', id: s.target! });
      tick();
      if (!(r.statusOf(p) & PSTATUS.RIDE)) fail(`${what}: ride did not board`);
    } else if (s.kind === 'carry') {
      const pk = def.pickups.find((q) => q.kind === 'item' && q.group === s.group);
      if (pk) {
        const sp = beside(r, pk.id);
        put(sp.x, sp.z, sp.y);
        r.onMessage(p, { t: 'u', id: pk.id });
        tick();
      }
    }
    let cp = -1;
    def.steps.forEach((q, k) => {
      if (k < i && q.kind === 'gather' && q.checkpoint) cp = k;
    });
    r.checkpoint = cp >= 0 ? r.checkpointFor(cp) : null;
    r.reset(cp >= 0);
    tick();
    if (r.step !== cp + 1) fail(`${what}: wipe landed at step ${r.step + 1}, want ${cp + 2}`);
    if (r.statusOf(p) & PSTATUS.CARRY) fail(`${what}: still carrying after wipe`);
    if (r.statusOf(p) & PSTATUS.RIDE) fail(`${what}: still riding after wipe`);
    if (s.kind === 'ride' && s.target !== undefined && r.taken.has(s.target))
      fail(`${what}: ride target still marked taken after wipe before it`);
    if (s.kind === 'quiet') {
      r.onMessage(p, { t: 'dbg', step: i });
      tick();
      if ((snap()?.qx?.[0] ?? -1) !== 0 || (snap()?.qx?.[1] ?? -1) !== QUIET_ST.CALM)
        fail(`${what}: quiet step did not restart calm at 0%`);
    }
    if (s.kind === 'carry')
      for (const pk of def.pickups)
        if (
          pk.kind === 'item' &&
          pk.group === s.group &&
          r.quests.itemState(pk.id) !== CARRY_ST.HOME
        )
          fail(`${what}: carry item ${pk.id} not home after wipe`);
  });
}

// 1. Validate ch6a & ch6b maps cleanly, with 3 checkpoints (4 lobby starts) and >= 700 m non-finale stretches.
for (const idx of [6, 7]) {
  const L = getLevel(idx);
  const id = CHAPTERS[idx].id;
  const res = validateChapter(L);
  if (res.errors.length) fail(`${id}: validation errors: ${res.errors.join('; ')}`);
  const cps = L.def.steps.map((s, i) => (s.checkpoint ? i : -1)).filter((i) => i >= 0);
  if (cps.length !== 3) {
    fail(`${id}: expected 3 checkpoint: true safe rooms (4 lobby starts), found ${cps.length}`);
  } else {
    let from = 0;
    for (let s = 0; s < cps.length; s++) {
      const to = cps[s];
      let metres = 0;
      for (let k = from; k <= to; k++) {
        const st = res.steps[k];
        if (st && st.pathTiles > 0) metres += st.pathTiles * TILE;
      }
      if (metres < 700)
        fail(`${id}: stretch ${s + 1} (steps ${from + 1}..${to + 1}) is ${metres} m (< 700 m)`);
      from = to + 1;
    }
  }
}

// 2. Full walkthrough of ch6a & ch6b, plus checkpoints and mid-step wipes.
const nextA = play(6);
if (nextA !== nextChapter(6) || nextA !== 7) fail(`ch6a win next chapter is ${nextA}, expected 7`);
const nextB = play(7);
if (nextB !== nextChapter(7) || nextB !== 4) fail(`ch6b win next chapter is ${nextB}, expected 4`);
for (const idx of [6, 7]) {
  getLevel(idx).def.steps.forEach((s, i) => {
    if (s.kind === 'gather' && s.checkpoint) checkpoint(idx, i);
  });
  wipes(idx);
}

// 3. Kit carryover across ch6a -> ch6b (kept) vs ch6b -> ch5a (fresh).
{
  const { r, p, tick } = setup(6);
  const bubbleIdx = weaponIndex('bubble');
  const duckIdx = weaponIndex('duck');
  p.primary = bubbleIdx;
  p.thr[duckIdx] = 1;
  p.hp = 62;
  p.armor = 35;
  p.meds[0] = 1;
  r.win();
  for (let t = 0; t < 20 * TICK_HZ && r.chapter === 6; t++) tick();
  if (r.chapter !== 7) fail(`ch6a win transition: expected ch 7, got ${r.chapter}`);
  else if (p.primary !== bubbleIdx || p.hp !== 62 || p.armor !== 35 || p.meds[0] !== 1)
    fail(
      `ch6a -> ch6b kit did not carry over (primary=${p.primary}, hp=${p.hp}, armor=${p.armor}, med=${p.meds[0]})`,
    );
  else if (p.thr[duckIdx] !== 1)
    fail(`ch6a -> ch6b duck throwable did not carry over (got ${p.thr[duckIdx]})`);

  // Now winning ch6b transitions to ch 4 (start of Campaign 2, fresh kit).
  r.win();
  for (let t = 0; t < 20 * TICK_HZ && r.chapter === 7; t++) tick();
  if (r.chapter !== 4) fail(`ch6b win transition: expected ch 4, got ${r.chapter}`);
  else if (p.primary !== -1 || p.hp !== 100 || p.armor !== 0)
    fail(`ch6b -> ch5a should reset kit (primary=${p.primary}, hp=${p.hp}, armor=${p.armor})`);
}

// 4. Synthetic Ch6 mechanics test: quiet (torch/crouch/melee/shove/decay/scaling/trip), ride (board/apex/dismount/fallback),
//    Bubble Blaster, Wind-Up Duck, Splash Cannon water drown, Floatie pop/rebound, Tooth Fairy steal/trip/drop.
{
  const b = new LevelBuilder(24, 16);
  b.carve(2, 2, 21, 13, F.ASPHALT);
  b.carve(14, 4, 18, 8, F.WATER);
  b.start([[4, 6]]);
  b.mount('splash', 12, 6, '+x');
  const wheelSw = b.obj('lever', 6, 4, 'Start wheel');
  b.quiet({ x0: 20, z0: 11, x1: 21, z1: 12 }, { objective: 'Quiet trip test' });
  b.ride(wheelSw, {
    objective: 'Ride test',
    hold: 60,
    ride: { at: [8.5, 4.5], r: 8.5, hubY: 10.5, face: '+x' },
    rideCue: [['Taro', 'Look out east from the top! Tanker 13!']],
    area: { x0: 5, z0: 3, x1: 8, z1: 5 },
  });
  b.reach({ x0: 20, z0: 11, x1: 21, z1: 12 }, { objective: 'Done' });
  const L = new Level(
    b.done({
      id: 'ch6mech',
      title: 'Ch6 Mechanics',
      subtitle: '',
      intro: '',
      theme: getLevel(6).def.theme,
    }),
  );
  const { r, p, events, put, tick, snap } = setup(0);
  r.loadTestLevel(dataOf(L));
  r.onMessage(p, { t: 'dbgf', god: 1, calm: 1 });
  put(5, 12);

  // Quiet step: torch adds noise, crouch/melee/shove add 0, decay waits decayDelay then decays at decayRate.
  p.anim = ANIM.TORCH;
  tick(1.0);
  const torchNoise = snap()?.qx?.[0] ?? 0;
  if (Math.abs(torchNoise * 100 - QUIET.torchRate) > 0.25)
    fail(
      `quiet torch noise after 1s: got ${(torchNoise * 100).toFixed(2)}%, want ~${QUIET.torchRate}%`,
    );
  p.anim = ANIM.CROUCH; // crouched, torch off
  const preCrouch = snap()?.qx?.[0] ?? 0;
  put(8, 12);
  tick(0.5); // well inside QUIET.decayDelay (1.5s) -> no decay, no movement gain
  const postCrouch = snap()?.qx?.[0] ?? 0;
  if (Math.abs(postCrouch - preCrouch) > 0.001)
    fail(`quiet crouch move or early decay changed noise (${preCrouch} -> ${postCrouch})`);
  put(5, 12);
  p.anim = 0;
  const batW = weaponIndex('bat');
  p.melee = batW;
  r.onMessage(p, { t: 'f', w: batW, h: [], e: [p.x, p.y + 1, p.z - 2] });
  onShove(r, p);
  tick(0.2);
  if (Math.abs((snap()?.qx?.[0] ?? 0) - preCrouch) > 0.001) fail(`quiet melee/shove changed noise`);
  //Wait past decayDelay and check decayRate.
  r.quietSpike(40, p.x, p.y, p.z);
  tick(QUIET.decayDelay - 0.3);
  const beforeDecay = (snap()?.qx?.[0] ?? 0) * 100;
  if (beforeDecay < 39) fail(`quiet decayed before QUIET.decayDelay (${beforeDecay.toFixed(1)}%)`);
  tick(1.3); // 1.0s past decayDelay -> ~8% decayed
  const afterDecay = (snap()?.qx?.[0] ?? 0) * 100;
  if (afterDecay > beforeDecay - 5 || afterDecay < beforeDecay - 12)
    fail(`quiet decayRate mismatch (${beforeDecay.toFixed(1)}% -> ${afterDecay.toFixed(1)}%)`);

  // Multi-player 1/sqrt(N) scaling check on torch noise.
  const mate = r.addPlayer({ readyState: 1, send() {} } as Any, 'Mate');
  mate.x = 5;
  mate.z = 14;
  mate.y = mate.gy = 0;
  mate.anim = ANIM.TORCH;
  p.anim = ANIM.TORCH;
  r.place(mate);
  const baseScaleNoise = (snap()?.qx?.[0] ?? 0) * 100;
  tick(1.0);
  const delta2 = (snap()?.qx?.[0] ?? 0) * 100 - baseScaleNoise;
  const wantDelta2 = QUIET.torchRate * Math.sqrt(2);
  if (Math.abs(delta2 - wantDelta2) > 0.35)
    fail(
      `2-player 1/sqrt(2) scaling mismatch: got +${delta2.toFixed(2)}%, want ~+${wantDelta2.toFixed(2)}%`,
    );
  p.anim = 0;
  r.removePlayer(mate);

  // Quiet trip at 100% -> QUIET_ST.TRIPPED and waveEvery escalation.
  r.quietSpike(100, p.x, p.y, p.z);
  tick(0.1);
  if ((snap()?.qx?.[1] ?? -1) !== QUIET_ST.TRIPPED) fail(`quiet did not trip at 100%`);
  const hordesBefore = events.filter((e) => e[0] === 'horde').length;
  r.quietSpike(10, p.x, p.y, p.z); // extra noise while tripped must NOT delay or spam quietWave every tick
  tick(0.2);
  const hordesAfter = events.filter((e) => e[0] === 'horde').length;
  if (hordesAfter !== hordesBefore) fail(`extra noise while TRIPPED triggered immediate wave`);
  tick(QUIET.waveEvery + 0.5);
  if (events.filter((e) => e[0] === 'horde').length <= hordesBefore)
    fail(`quiet TRIPPED did not fire escalation wave after waveEvery s`);

  // Wind-Up Duck waddles, replicates in SnapMsg.dk, lures commons, and blasts at DUCK.time.
  const duckW = weaponIndex('duck');
  const lureTarget = r.spawn(ZT.WALKER, 14, 0, 14);
  lureTarget.dbg = true;
  r.addDuck(8, 0, 14, 0, p, duckW);
  tick(0.2);
  if (!snap()?.dk?.length) fail(`SnapMsg.dk missing while Wind-Up Duck active`);
  tick(8.5);
  if (snap()?.dk?.length) fail(`SnapMsg.dk still present after Wind-Up Duck expired`);
  if (!events.some((e) => e[0] === 'blast'))
    fail(`Wind-Up Duck did not emit blast event on expiry`);

  // Bubble Blaster suspends a common AND a module special (Tooth Fairy) in ZSTATE.BUBBLE without re-stunlocking.
  const z1 = r.spawn(ZT.WALKER, 6, 0, 10);
  z1.dbg = true;
  r.bubbleZombie(z1, p);
  if (z1.st !== ZSTATE.BUBBLE)
    fail(`bubbleZombie did not put walker into ZSTATE.BUBBLE (st=${z1.st})`);
  tick(3.5);
  if (z1.st === ZSTATE.BUBBLE) fail(`walker stayed bubbled past BUBBLE.commonSecs`);

  const tfBub = r.spawn(ZT.TOOTH_FAIRY, 6, 0, 10);
  tfBub.dbg = true;
  r.bubbleZombie(tfBub, p);
  if (tfBub.st !== ZSTATE.BUBBLE) fail(`bubbleZombie did not bubble module special Tooth Fairy`);
  tick(1.0);
  r.bubbleZombie(tfBub, p); // must not refresh timer while already bubbled
  tick(0.8);
  if (tfBub.st === ZSTATE.BUBBLE)
    fail(`re-bubbling special extended ZSTATE.BUBBLE past specialSecs`);

  // Floatie shove rebound + pop event on death.
  const fl = r.spawn(ZT.FLOATIE, 5, 0, 10);
  fl.dbg = true;
  p.ry = 0; // facing -Z toward z=10
  onShove(r, p);
  tick(0.1);
  if (!events.some((e) => e[0] === 'kb' && e[1] === p.id))
    fail(`shoving Floatie did not emit 'kb' rebound to survivor`);
  r.damageZombie(fl, 1e6, p, false, { kind: 'bullet' });
  tick(0.1);
  if (!events.some((e) => e[0] === 'pop')) fail(`killing Floatie did not emit 'pop' event`);

  // Tooth Fairy: shove during STALK trips & emits TF_TRIP; steals small med (espresso, not medkit) and drops dynamic 'drop' on death during FLEE.
  const espMk = MEDS.findIndex((m) => m.id === 'espresso');
  p.meds[0] = 1;
  p.meds[espMk] = 1;
  const tfStalk = r.spawn(ZT.TOOTH_FAIRY, 5.2, 0, 12);
  tfStalk.dbg = true;
  p.ry = Math.atan2(-(tfStalk.x - p.x), -(tfStalk.z - p.z));
  r.shoveSpecial(tfStalk, p);
  tick(0.1);
  if (p.meds[0] !== 1 || p.meds[espMk] !== 1)
    fail(`shoving Tooth Fairy in STALK should prevent steal`);
  r.damageZombie(tfStalk, 1e6, p, false, { kind: 'bullet' });
  tick(0.1);

  const tfSteal = r.spawn(ZT.TOOTH_FAIRY, 5.2, 0, 12);
  tfSteal.dbg = true;
  tick(0.2);
  if (p.meds[0] !== 1) fail(`Tooth Fairy should never steal medkit`);
  if (p.meds[espMk] !== 0) fail(`Tooth Fairy did not steal espresso`);
  const dropsBefore = events.filter((e) => e[0] === 'drop').length;
  r.damageZombie(tfSteal, 1e6, p, false, { kind: 'bullet' });
  tick(0.1);
  const newDrops = events.filter((e) => e[0] === 'drop').slice(dropsBefore) as Any[];
  const stolenDrop = newDrops.find((e) => e[2] === 'espresso');
  if (!stolenDrop) fail(`killing fleeing Tooth Fairy did not drop stolen espresso`);
  else {
    put(stolenDrop[3], stolenDrop[5], stolenDrop[4]);
    r.onMessage(p, { t: 'u', id: stolenDrop[1] });
    tick(0.1);
    if (p.meds[espMk] !== 1) fail(`picking up dynamic Tooth Fairy drop did not restore espresso`);
  }
  const duckDropId = r.dropLoot('duck', p.x, p.y, p.z);
  p.thr[duckW] = 0;
  r.onMessage(p, { t: 'u', id: duckDropId });
  tick(0.1);
  if (p.thr[duckW] !== 1)
    fail(`picking up dynamic throwable 'duck' drop failed (got ${p.thr[duckW]})`);

  // Splash Cannon pushes zombie into F.WATER and emits 'splash' drown-kill.
  const splashW = WEAPONS[weaponIndex('splash')];
  const zw = r.spawn(ZT.WALKER, 27.4, 0, 13);
  zw.dbg = true;
  put(25, 13);
  p.ry = -Math.PI / 2; // facing +X toward zw & water at x>=28
  r.splashCone(p, splashW, null);
  tick(0.5);
  if (!events.some((e) => e[0] === 'splash'))
    fail(`Splash Cannon push into F.WATER did not emit 'splash' drown event`);
  if (r.zombies.has(zw.id)) fail(`zombie pushed into F.WATER survived`);

  // Complete quiet step -> advance to synthetic ride step (with s.hold=60 > RIDE.duration=50 and rideCue).
  const qArea = L.def.steps[0].area!;
  const qc = openMid(r, qArea);
  put(qc.x, qc.z, qc.y);
  tick(0.1);
  if (r.step !== 1) fail(`quiet step did not advance to ride step (at ${r.step})`);

  // Ride: boarding via Step.target + late Step.area boarding, ridePose tracking, apex cue, clean dismount with TP_GRACE, then ground holdout.
  const rideStep = L.def.steps[1];
  const groundMate = r.addPlayer({ readyState: 1, send() {} } as Any, 'GroundMate');
  groundMate.x = 30;
  groundMate.z = 22;
  groundMate.y = groundMate.gy = 0;
  r.place(groundMate);
  const swSpot = beside(r, rideStep.target!);
  put(swSpot.x, swSpot.z, swSpot.y);
  const msgIdx = events.length;
  r.onMessage(p, { t: 'u', id: rideStep.target! });
  tick(0.1);
  if (!(r.statusOf(p) & PSTATUS.RIDE)) fail(`synthetic ride: E on target did not set PSTATUS.RIDE`);
  if (r.statusOf(groundMate) & PSTATUS.RIDE)
    fail(`synthetic ride: far GroundMate should not have boarded`);

  // Late boarding inside s.area within RIDE.boardMaxProgress.
  const lateMate = r.addPlayer({ readyState: 1, send() {} } as Any, 'LateMate');
  const deckMid = openMid(r, rideStep.area!);
  lateMate.x = deckMid.x;
  lateMate.z = deckMid.z;
  lateMate.y = lateMate.gy = deckMid.y;
  r.place(lateMate);
  tick(0.2);
  if (!(r.statusOf(lateMate) & PSTATUS.RIDE))
    fail(`synthetic ride: teammate entering Step.area during boardMaxProgress did not board`);

  // Track ridePose at 50% (apex) and check Tanker 13 cue emission.
  tick(RIDE.duration * 0.5 - 0.3);
  const expectedApex = ridePose(rideStep.ride!, snap().qx[1]);
  if (Math.hypot(p.x - expectedApex.x, p.y - expectedApex.y, p.z - expectedApex.z) > 0.6)
    fail(`synthetic ride: rider position did not track ridePose at apex`);
  if (
    !events
      .slice(msgIdx)
      .some((e) => e[0] === 'msg' && String(e[1]).includes('Look out east from the top!'))
  )
    fail(`synthetic ride: apex Tanker 13 cue did not fire`);

  // Dismount at RIDE.duration onto openSpot inside s.area with TP_GRACE, while s.hold=60 keeps step in ground holdout for 10s.
  tick(RIDE.duration * 0.5 + 0.3);
  if (r.statusOf(p) & PSTATUS.RIDE || r.statusOf(lateMate) & PSTATUS.RIDE)
    fail(`synthetic ride: riders still had PSTATUS.RIDE after RIDE.duration`);
  if (!L.inRect(p.x, p.gy, p.z, rideStep.area!))
    fail(`synthetic ride: dismounted outside s.area (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
  if (p.freeAt <= r.time)
    fail(`synthetic ride: dismount did not grant TP_GRACE (freeAt=${p.freeAt}, time=${r.time})`);
  if (r.step !== 1 || (snap()?.qx?.[0] ?? -1) !== RIDE_ST.DONE)
    fail(`synthetic ride: should hold on ground for remaining s.hold after dismount`);
  tick(11);
  if (r.step !== 2) fail(`synthetic ride: ground holdout did not finish step after 60s`);
  r.removePlayer(groundMate);
  r.removePlayer(lateMate);

  // Ground-holdout fallback when all riders are downed (or nobody rides).
  r.onMessage(p, { t: 'dbg', step: 1 });
  tick(0.1);
  const gGuard = r.addPlayer({ readyState: 1, send() {} } as Any, 'GroundGuard');
  gGuard.x = 30;
  gGuard.z = 22;
  gGuard.y = gGuard.gy = 0;
  r.place(gGuard);
  put(swSpot.x, swSpot.z, swSpot.y);
  r.onMessage(p, { t: 'u', id: rideStep.target! });
  tick(0.2);
  p.st = PSTATE.DOWN; // rider goes down -> released to deck, nobody left riding
  tick(0.2);
  if (r.statusOf(p) & PSTATUS.RIDE) fail(`downed rider still had PSTATUS.RIDE`);
  if (!L.inRect(p.x, p.gy, p.z, rideStep.area!))
    fail(`downed rider was not safely released to deck`);
  tick(62);
  if (r.step !== 2) fail(`ground-holdout fallback did not complete ride step when nobody rode`);
  r.removePlayer(gGuard);

  void PSTATE;
  void TP_GRACE;
  void MEDS;
}

if (failed) {
  console.error(`${failed} check(s) failed.`);
  process.exit(1);
}
console.log('check-ch6 passed.');
