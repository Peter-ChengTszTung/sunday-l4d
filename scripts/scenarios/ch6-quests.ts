// Chapter 6 quest steps (docs/ch6-contract.md, server/quests.ts): `quiet` stealth/trip and Dream Wheel `ride`.
// Owner in phase 2: quests-ch6.
import { scenario, DT, type T } from './kit';
import { ANIM, PSTATE, PSTATUS, STOREY, TILE, WEAPONS, weaponIndex } from '../../shared/constants';
import { F, Level, LevelBuilder } from '../../shared/level';
import type { GameEvent, ServerMsg } from '../../shared/protocol';
import { QUIET, QUIET_ST, RIDE, RIDE_ST, ridePose } from '../../shared/quests';
import { TEST_QUESTS } from '../../shared/testroom';
import { getLevel } from '../../shared/chapters';
import { dataOf } from '../../server/chapterdata';
import { Room } from '../../server/room';
import type { Player } from '../../server/types';

const status = (t: T, p: Player): number => t.room.statusOf(p);
const qx = (t: T): number[] => t.state().quest.qx;

export default [
  scenario({
    name: 'quest-quiet-stealth',
    about:
      'Quiet step pauses director while calm; crouch, slow walk, melee and shove add 0 noise; upright speed and torch scale by 1/sqrt(N) and decay after decayDelay; reaching Step.area completes',
    run(t) {
      t.cmd('god on');
      const step = t.room.L.def.steps[TEST_QUESTS.quiet];
      const stand = t.spot('daydream.stand');
      t.room.teleport(t.me, stand.x, stand.y, stand.z, 0);
      t.cmd('quest quiet');
      t.ticks(2);
      t.expect(t.room.quests.quietCalm(), 'quietCalm() is true on start');
      t.eq(qx(t)[0], 0, 'initial noise 0%');
      t.eq(qx(t)[1], QUIET_ST.CALM, 'initial state CALM');

      // Crouch movement (torch off): 0 noise.
      t.me.anim = ANIM.CROUCH;
      for (let i = 0; i < 15; i++) {
        t.room.teleport(t.me, stand.x + i * 0.1, stand.y, stand.z, 0);
        t.ticks(1);
      }
      t.eq(qx(t)[0], 0, 'crouched movement generates 0 noise');

      // Slow upright walk (<= QUIET.moveSpeed): 0 noise.
      t.me.anim = 0;
      const slowStep = (QUIET.moveSpeed - 0.3) * DT;
      for (let i = 1; i <= 15; i++) {
        t.room.teleport(t.me, t.me.x - slowStep, stand.y, stand.z, 0);
        t.ticks(1);
      }
      t.eq(qx(t)[0], 0, 'slow upright movement (<= QUIET.moveSpeed) generates 0 noise');

      // Melee swing and shove: 0 noise.
      const batW = weaponIndex('bat');
      t.me.melee = batW;
      t.room.onMessage(t.me, { t: 'f', w: batW, h: [], e: [t.me.x, t.me.y + 1, t.me.z - 2] });
      t.shove(t.me);
      t.ticks(3);
      t.eq(qx(t)[0], 0, 'melee and shove generate 0 noise');

      // Flashlight ON while stationary adds QUIET.torchRate/s.
      t.me.anim = ANIM.TORCH;
      t.run(1.0);
      t.expect(
        Math.abs(qx(t)[0] * 100 - QUIET.torchRate) < 0.35,
        `torch ON adds ~${QUIET.torchRate}%/s (got ${(qx(t)[0] * 100).toFixed(2)}%)`,
      );

      // Upright movement (> QUIET.moveSpeed) for 2 s adds 2 * QUIET.moveRate = 7.0% (avoids 2-decimal rounding ambiguity).
      t.me.anim = 0;
      t.run(QUIET.decayDelay + 2.0);
      t.eq(qx(t)[0], 0, 'noise decayed back to 0');
      const runStep = (QUIET.moveSpeed + 2.0) * DT;
      let x = t.me.x;
      for (let i = 0; i < 60; i++) {
        x += i % 30 < 15 ? runStep : -runStep;
        t.room.teleport(t.me, x, stand.y, stand.z, 0);
        t.ticks(1);
      }
      t.expect(
        Math.abs(qx(t)[0] * 100 - QUIET.moveRate * 2) < 0.6,
        `2 s upright run adds ~${(QUIET.moveRate * 2).toFixed(1)}% (got ${(qx(t)[0] * 100).toFixed(2)}%)`,
      );

      // Multi-player 1/sqrt(N) scaling with 2 standing survivors holding torches.
      t.cmd('bot add Buddy stand');
      t.cmd('god on Buddy');
      const buddy = t.player('Buddy');
      t.room.teleport(buddy, stand.x + 2, stand.y, stand.z, 0);
      const before2 = qx(t)[0] * 100;
      t.me.anim = ANIM.TORCH;
      buddy.anim = ANIM.TORCH;
      t.run(1.0);
      const gain2 = qx(t)[0] * 100 - before2;
      const want2 = QUIET.torchRate * Math.sqrt(2);
      t.expect(
        Math.abs(gain2 - want2) < 0.45,
        `2 torches scale by 1/sqrt(2) (~${want2.toFixed(2)}%, got ${gain2.toFixed(2)}%)`,
      );

      // Decay waits QUIET.decayDelay then drops at QUIET.decayRate.
      t.me.anim = 0;
      buddy.anim = 0;
      const peak = qx(t)[0] * 100;
      t.run(QUIET.decayDelay - 0.3);
      t.expect(
        qx(t)[0] * 100 >= peak - 0.1,
        `no decay before QUIET.decayDelay (${QUIET.decayDelay} s)`,
      );
      t.run(1.3); // ~1.0 s past decayDelay -> ~8% decayed
      t.expect(qx(t)[0] * 100 < peak - 5, `decayed at QUIET.decayRate after decayDelay`);

      // Reaching Step.area completes the quiet step cleanly.
      const a = step.area!;
      t.room.teleport(
        t.me,
        ((a.x0 + a.x1 + 1) / 2) * TILE,
        (a.lv ?? 0) * STOREY,
        ((a.z0 + a.z1 + 1) / 2) * TILE,
        0,
      );
      t.ticks(2);
      t.eq(t.room.questStep, 0, 'reaching Step.area completes the quiet step');
    },
  }),

  scenario({
    name: 'quest-quiet-trip',
    about:
      'Crossing 100% noise trips QUIET_ST.TRIPPED, wakes sleepers within 40 m (not beyond), fires escalation waves every 22 s until Step.area is reached',
    run(t) {
      t.cmd('god on');
      const stand = t.spot('daydream.stand');
      const step = t.room.L.def.steps[TEST_QUESTS.quiet];
      t.room.teleport(t.me, stand.x, stand.y, stand.z, 0);
      t.cmd('quest quiet');
      t.ticks(2);

      // Near sleeper inside 40 m wakeRadius (but > 22 m gunfire wake radius) vs far sleeper outside 40 m.
      const [near] = t.spawn(`walker ${stand.x - 20},${stand.z - 22} asleep`);
      const farSpot = t.spot('arena');
      const [far] = t.spawn(`walker ${farSpot.x},${farSpot.z} asleep`);
      t.expect(near.dormant && far.dormant, 'both sleepers start dormant');

      // Fire pistol shots until meter trips at 100%.
      const hordes0 = t.events('horde').length;
      for (let i = 0; i < 15 && qx(t)[1] === QUIET_ST.CALM; i++) {
        t.fireAt(t.me, t.me.x, t.me.y + 1, t.me.z - 5, 'pistol');
        t.run(0.3);
      }
      t.eq(qx(t)[1], QUIET_ST.TRIPPED, 'gunfire tripped the quiet meter');
      t.expect(!t.room.quests.quietCalm(), 'quietCalm() is false after trip');
      t.expect(
        t.events('msg').some((e) => String(e[1]).includes('Too loud')),
        'trip feed message emitted',
      );
      t.expect(t.events('horde').length > hordes0, 'immediate horde wave triggered on trip');
      t.expect(!near.dormant, 'sleeper within 40 m woke on trip');
      t.expect(far.dormant, 'sleeper well beyond 40 m stayed dormant');

      // Extra noise while TRIPPED must not spam immediate waves or prevent decay stays pinned at 100%.
      const hordesTripped = t.events('horde').length;
      t.room.quietSpike(20, t.me.x, t.me.y, t.me.z);
      t.run(2.0);
      t.eq(qx(t)[0], 1, 'noise stays pinned at 100% while tripped');
      t.eq(t.events('horde').length, hordesTripped, 'extra noise does not trigger immediate wave');

      // Escalation wave fires every QUIET.waveEvery (22 s) until Step.area reached.
      t.run(QUIET.waveEvery);
      t.expect(
        t.events('horde').length > hordesTripped,
        `escalation wave fired after ${QUIET.waveEvery} s`,
      );

      const a = step.area!;
      t.room.teleport(
        t.me,
        ((a.x0 + a.x1 + 1) / 2) * TILE,
        (a.lv ?? 0) * STOREY,
        ((a.z0 + a.z1 + 1) / 2) * TILE,
        0,
      );
      t.ticks(2);
      t.eq(t.room.questStep, 0, 'reaching Step.area ends tripped quiet step');

      // Re-running `quest quiet` from outside Step.area starts clean at CALM / 0%.
      t.room.teleport(t.me, stand.x, stand.y, stand.z, 0);
      t.cmd('quest quiet');
      t.ticks(2);
      t.eq(qx(t)[0], 0, 'restarted quiet step starts at 0%');
      t.eq(qx(t)[1], QUIET_ST.CALM, 'restarted quiet step starts CALM');
    },
  }),

  scenario({
    name: 'quest-ride',
    about:
      'Dream Wheel boards via Step.target and Step.area (within boardMaxProgress), tracks ridePose with 360 aim and grab immunity, dismounts cleanly onto Step.area with TP_GRACE, and resets cleanly',
    run(t) {
      t.cmd('god on');
      const step = t.room.L.def.steps[TEST_QUESTS.ride];
      const sw = t.room.L.def.pickups[step.target!];
      const a = step.area!;
      const deckX = ((a.x0 + a.x1 + 1) / 2) * TILE;
      const deckZ = ((a.z0 + a.z1 + 1) / 2) * TILE;

      t.cmd('quest ride');
      t.ticks(2);
      t.eq(qx(t)[0], RIDE_ST.IDLE, 'ride starts IDLE');

      // Buddy stands inside Step.area; Grounder stands outside on the far side of the bay.
      t.cmd('bot add Buddy stand');
      t.cmd('bot add Grounder stand');
      t.cmd('god on Buddy');
      t.cmd('god on Grounder');
      const buddy = t.player('Buddy');
      const grounder = t.player('Grounder');
      t.room.teleport(buddy, deckX - 1, 0, deckZ, 0);
      const bay = t.spot('daydream.stand');
      t.room.teleport(grounder, bay.x, bay.y, bay.z, 0);

      // Tester activates Step.target.
      t.room.teleport(t.me, sw.x - 1, sw.y, sw.z, 0);
      t.room.onMessage(t.me, { t: 'u', id: sw.id });
      t.ticks(2);
      t.expect(status(t, t.me) & PSTATUS.RIDE, 'activator boarded with PSTATUS.RIDE');
      t.expect(status(t, buddy) & PSTATUS.RIDE, 'teammate in Step.area boarded at start');
      t.expect(!(status(t, grounder) & PSTATUS.RIDE), 'far teammate stayed on ground');
      t.eq(qx(t)[0], RIDE_ST.RUNNING, 'ride state is RUNNING');

      // Late boarding inside boardMaxProgress (0.08 * 50 = 4 s).
      t.cmd('bot add LateBot stand');
      t.cmd('god on LateBot');
      const late = t.player('LateBot');
      t.room.teleport(late, deckX, 0, deckZ, 0);
      t.run(0.5);
      t.expect(
        status(t, late) & PSTATUS.RIDE,
        'teammate entering Step.area within boardMaxProgress boarded',
      );

      // After boardMaxProgress, stepping into Step.area no longer boards.
      t.run(RIDE.duration * RIDE.boardMaxProgress + 0.5);
      t.room.teleport(grounder, deckX, 0, deckZ, 0);
      t.run(0.5);
      t.expect(
        !(status(t, grounder) & PSTATUS.RIDE),
        'teammate entering after boardMaxProgress stays on ground',
      );

      // Halfway to apex (~25 s): tracks ridePose, resists client pos overrides, allows 360 aim/shots & resists grabs.
      t.run(RIDE.duration * 0.5 - 2.0);
      const pose = ridePose(step.ride!, qx(t)[1]);
      t.expect(
        Math.hypot(t.me.x - pose.x, t.me.y - pose.y, t.me.z - pose.z) < 0.7,
        'rider tracks ridePose in flight',
      );
      t.expect(t.me.y > step.ride!.hubY, 'rider is above hubY near apex');

      // Client 'p' move claim is ignored for position, while yaw/pitch update and weapon fire works.
      t.room.onMessage(t.me, {
        t: 'p',
        x: 0,
        y: 0,
        z: 0,
        ry: 1.23,
        rx: -0.3,
        w: 0,
        a: 0,
      });
      t.ticks(1);
      t.expect(t.me.y > step.ride!.hubY, 'client pos claim cannot pull rider off wheel');
      t.expect(Math.abs(t.me.ry - 1.23) < 0.01, 'rider keeps free aim yaw');
      const [zBelow] = t.spawn(`walker ${t.me.x},${t.me.z + 4} frozen`);
      t.cmd(`hp 1 z=${zBelow.id}`);
      t.fire(t.me, zBelow, { w: 'pistol' });
      t.ticks(1);
      t.expect(!t.room.zombies.has(zBelow.id), 'rider can shoot targets from the wheel');

      // Grab immunity while riding.
      const [snatcher] = t.spawn(`snatcher ${t.me.x},${t.me.z} frozen`);
      t.room.grab(snatcher, t.me);
      t.eq(t.me.pinned, 0, 'rider is immune to ground grabs');

      // Finish orbit: clean dismount onto Step.area with TP_GRACE and return to step 0 in Testing Room.
      t.until(() => t.room.questStep === 0, RIDE.duration, 'ride finishes back to step 0');
      t.expect(!(status(t, t.me) & PSTATUS.RIDE), 'PSTATUS.RIDE cleared on dismount');
      t.expect(
        t.room.L.inRect(t.me.x, t.me.gy, t.me.z, a),
        'dismounted onto walkable tile inside Step.area',
      );
      t.expect(t.me.freeAt > t.time, 'TP_GRACE granted on dismount');

      // Re-running `quest ride` works a second time, and `quest off` mid-ride releases rider cleanly.
      t.cmd('quest ride');
      t.ticks(2);
      t.room.teleport(t.me, sw.x - 1, sw.y, sw.z, 0);
      t.room.onMessage(t.me, { t: 'u', id: sw.id });
      t.ticks(2);
      t.expect(status(t, t.me) & PSTATUS.RIDE, 'second quest ride run boards cleanly');
      t.run(RIDE.duration * 0.4);
      t.expect(t.me.y > step.ride!.hubY, 'climbed high on second ride');
      t.cmd('quest off');
      t.ticks(1);
      t.expect(!(status(t, t.me) & PSTATUS.RIDE), 'quest off clears PSTATUS.RIDE');
      t.expect(t.me.y < 1.5, 'quest off releases mid-air rider back onto ground');
    },
  }),

  scenario({
    name: 'quest-ride-apex-and-fallback',
    about:
      'Dream Wheel emits s.rideCue once inside RIDE.cueRange, holds remaining s.hold on ground after dismount, and completes via ground-holdout fallback when nobody stays aboard',
    run() {
      const b = new LevelBuilder(20, 16);
      b.carve(2, 2, 17, 13, F.ASPHALT);
      b.start([[4, 6]]);
      const wheelSw = b.obj('lever', 6, 5, 'Start wheel');
      b.ride(wheelSw, {
        objective: 'Ride the wheel',
        hold: 60,
        ride: { at: [8.5, 5.5], r: 8.5, hubY: 10.5, face: '+x' },
        rideCue: [['Taro', 'Look out east from the top! Tanker 13!']],
        area: { x0: 5, z0: 4, x1: 8, z1: 6 },
      });
      b.reach({ x0: 14, z0: 10, x1: 16, z1: 12 }, { objective: 'Next' });
      const L = new Level(
        b.done({
          id: 'ch6ride',
          title: 'Ride Test',
          subtitle: '',
          intro: '',
          theme: getLevel(6).def.theme,
        }),
      );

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
      const r = new Room('C6R', 0, true) as unknown as {
        loadTestLevel: (d: ReturnType<typeof dataOf>) => void;
        addPlayer: (w: unknown, n: string) => Player;
        onMessage: (p: Player, m: unknown) => void;
        tick: (dt: number) => void;
        destroy: () => void;
        statusOf: (p: Player) => number;
        place: (p: Player) => void;
        readonly step: number;
        readonly time: number;
      };
      r.destroy();
      r.loadTestLevel(dataOf(L));
      const p = r.addPlayer(ws, 'Rider');
      r.onMessage(p, { t: 'dbgf', god: 1, calm: 1 });
      const snap = () => last as (ServerMsg & { t: 's' }) | null;
      const stepNo = () => r.step;
      const tick = (secs: number) => {
        for (let i = 0; i < Math.round(secs / DT); i++) r.tick(DT);
      };

      // Place rider at switch and start ride.
      p.x = 5.5 * TILE;
      p.z = 5.5 * TILE;
      p.y = p.gy = 0;
      r.place(p);
      r.onMessage(p, { t: 'u', id: wheelSw });
      tick(0.2);
      if (!(r.statusOf(p) & PSTATUS.RIDE)) throw new Error('Rider did not board');

      // Before cueRange[0] (0.4 * 50 = 20 s): cue must not have fired yet.
      tick(RIDE.duration * (RIDE.cueRange[0] - 0.05));
      const cueCount = () =>
        events.filter((e) => e[0] === 'msg' && String(e[1]).includes('Tanker 13')).length;
      if (cueCount() !== 0) throw new Error('rideCue fired before RIDE.cueRange');

      // Inside cueRange: fires exactly once.
      tick(RIDE.duration * 0.15);
      if (cueCount() !== 1) throw new Error(`rideCue fired ${cueCount()} times, want 1`);

      // At RIDE.duration (50 s): dismounts onto s.area, holds on ground for remaining 10 s of s.hold=60.
      tick(RIDE.duration * 0.55);
      if (r.statusOf(p) & PSTATUS.RIDE) throw new Error('Rider still on wheel after RIDE.duration');
      if (!L.inRect(p.x, p.gy, p.z, L.def.steps[0].area!))
        throw new Error('Rider dismounted outside s.area');
      if (stepNo() !== 0 || snap()?.qx?.[0] !== RIDE_ST.DONE)
        throw new Error('Should remain on step 0 in ground holdout until s.hold expires');
      tick(12);
      if (stepNo() !== 1) throw new Error('Ride step did not complete after ground holdout');

      // Ground-holdout fallback: jump back to step 0, board solo, then rider goes DOWN mid-ride.
      r.onMessage(p, { t: 'dbg', step: 0 });
      tick(0.2);
      p.x = 5.5 * TILE;
      p.z = 5.5 * TILE;
      p.y = p.gy = 0;
      r.place(p);
      r.onMessage(p, { t: 'u', id: wheelSw });
      tick(5);
      p.st = PSTATE.DOWN;
      tick(0.5);
      if (r.statusOf(p) & PSTATUS.RIDE) throw new Error('Downed rider kept PSTATUS.RIDE');
      if (!L.inRect(p.x, p.gy, p.z, L.def.steps[0].area!))
        throw new Error('Downed rider was not dropped cleanly onto boarding deck');
      p.st = PSTATE.ALIVE;
      tick(60);
      if (stepNo() !== 1) throw new Error('Ground-holdout fallback failed to finish ride step');
      void WEAPONS;
    },
  }),
];
