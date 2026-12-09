// Chapter 5 quest steps (docs/ch5-contract.md, server/quests.ts): escort, carry and split in the Testing Room's quest yard.
// Owner in phase 2: the quests agent.
import { scenario, DT, type T } from './kit';
import { PLAYER, PSTATE, PSTATUS, TILE, ZSTATE, ZT, ZTYPES } from '../../shared/constants';
import type { Level, Step, Vehicle } from '../../shared/level';
import type { GameEvent } from '../../shared/protocol';
import {
  CARRY,
  CARRY_ST,
  ESCORT,
  ESCORT_ST,
  SPLIT,
  SPLIT_ST,
  VEHICLES,
  carPose,
  pushOut,
} from '../../shared/quests';
import { TEST_QUESTS, TEST_VEHICLE } from '../../shared/testroom';
import { Quests, type QuestHost } from '../../server/quests';
import type { Player, Zombie } from '../../server/types';

/** Hold E on pickup `id` for `secs` (the 'hu' message, resent as a client does). */
function hold(t: T, p: Player, id: number, secs: number): void {
  for (let left = secs; left > 0; left -= 0.5) {
    t.room.onMessage(p, { t: 'hu', id });
    t.run(Math.min(0.5, left));
  }
}
const status = (t: T, p: Player): number => t.room.statusOf(p);
const esc = (t: T): number => t.state().quest.qx[0];
const bus = (t: T): Vehicle => t.room.L.def.vehicles[TEST_VEHICLE];
/** Stand the tester beside the bus's lead car (4 m to its side), wherever it is now. */
function beside(t: T): void {
  const v = bus(t),
    c = carPose(v, t.room.quests.at(v.id), 0);
  t.room.teleport(t.me, c.x, v.y, c.z + 4, 0);
}
/** How deep a body of radius `r` at (x, z) is inside the bus's box (0 = outside). */
function inside(t: T, x: number, z: number, r: number): number {
  const v = bus(t),
    o = { x: 0, z: 0 };
  return pushOut(v, t.room.quests.at(v.id), x, z, r, o) ? Math.hypot(o.x - x, o.z - z) : 0;
}

/**
 * A `Quests` on its own with a convoy the Testing Room does not have (bus, truck, truck on a track with a right-angle
 * corner, laid over the quest yard's open asphalt) and one escort leg along all of it. The room is only borrowed for
 * its level, its clock and its tester.
 */
function convoy(t: T) {
  const pts = [
    [150.5, 9.5],
    [160.5, 9.5],
    [160.5, 24.5],
  ].map(([x, z]) => ({ x: x * TILE, z: z * TILE }));
  const at = [0, Math.hypot(pts[1].x - pts[0].x, pts[1].z - pts[0].z)];
  at.push(at[1] + Math.hypot(pts[2].x - pts[1].x, pts[2].z - pts[1].z));
  const v: Vehicle = { id: 0, cars: ['bus', 'truck', 'truck'], track: pts, at, y: 0, speed: 0 };
  const step = {
    kind: 'escort',
    objective: 'convoy',
    radio: [],
    at: { x: pts[2].x, z: pts[2].z },
    vehicle: 0,
    from: 0,
    to: at[2],
  } as unknown as Step;
  const L = Object.create(t.room.L) as Level;
  Object.defineProperty(L, 'def', { value: { ...t.room.L.def, vehicles: [v], steps: [step] } });
  const players = new Map<number, Player>(),
    zombies = new Map<number, Zombie>(),
    events: GameEvent[] = [];
  let done = false,
    time = 0;
  const host: QuestHost = {
    get time() {
      return time;
    },
    L,
    doors: t.room.doors,
    players,
    zombies,
    events,
    difficulty: 'normal',
    get activeStep() {
      return done ? undefined : step;
    },
    holding: false,
    standing: () => [...players.values()].filter((p) => p.st === PSTATE.ALIVE),
    benched: () => false,
    isTaken: () => false,
    take: () => {},
    finishStep: () => {
      done = true;
    },
    useMul: () => 1,
    wakeQuiet: () => {},
    quietWave: () => {},
    msg: () => {},
    startHoldout: () => {},
    holdPlayer: () => {},
    releasePlayer: () => {},
    openSpot: (x, y, z) => ({ x, y, z }),
  };
  const q = new Quests(host);
  q.reset(0);
  q.begin(step);
  /** A survivor of the stub's own (a copy of the tester) at (x, z). */
  const add = (id: number, x: number, z: number): Player => {
    const p = {
      ...t.me,
      id,
      name: `P${id}`,
      x,
      z,
      y: 0,
      gy: 0,
      st: PSTATE.ALIVE as number,
      pinned: 0,
      kdT: 0,
    } as Player;
    players.set(id, p);
    return p;
  };
  const run = (secs: number) => {
    for (let i = 0; i < Math.round(secs / DT); i++) {
      time += DT;
      q.update(DT);
    }
  };
  return {
    v,
    q,
    step,
    add,
    run,
    events,
    zombies,
    state: () => q.snap()?.[0] ?? -1,
    done: () => done,
  };
}

export default [
  scenario({
    name: 'quest-escort',
    about:
      'The bus waits with nobody near, stops for a zombie in its way, rolls with an escort, eases to a stop and completes the step on arrival',
    run(t) {
      t.cmd('god on');
      const v = bus(t),
        step = t.room.L.def.steps[TEST_QUESTS.escort];
      t.cmd('quest escort');
      t.run(1);
      t.eq(esc(t), ESCORT_ST.WAITING, 'waits while the tester is at the hub');
      t.eq(t.room.quests.at(v.id), 0, 'has not moved');
      const p0 = carPose(v, 0, 0);
      beside(t);
      // A frozen walker on the road ahead stops it.
      const [w] = t.spawn(`walker ${p0.x + 8},${p0.z} frozen`);
      t.run(1);
      t.eq(esc(t), ESCORT_ST.BLOCKED, 'blocked by the walker ahead');
      t.eq(t.room.quests.at(v.id), 0, 'has not moved while blocked');
      t.cmd(`hp 1 z=${w.id}`);
      t.fire(t.me, w, { w: 'pistol' });
      t.ticks(3);
      t.eq(
        esc(t),
        ESCORT_ST.BLOCKED,
        `does not lurch off the instant the road clears (ESCORT.resume ${ESCORT.resume} s)`,
      );
      t.run(1);
      t.eq(esc(t), ESCORT_ST.MOVING, 'rolls once the road has stayed clear');
      t.expect(
        t.room.quests.speed(v.id) < ESCORT.speed,
        `still picking up speed after ${(1 + 3 * DT - ESCORT.resume).toFixed(2)} s (ESCORT.accel ${ESCORT.accel} s)`,
      );
      t.run(ESCORT.accel);
      t.eq(t.room.quests.speed(v.id), ESCORT.speed, 'at full speed');
      // Left behind it stops (after the leash), and sets off again when the tester comes back.
      t.run(1.5);
      t.eq(
        esc(t),
        ESCORT_ST.MOVING,
        `a survivor a little behind does not stop it (ESCORT.leash ${ESCORT.leash} m)`,
      );
      t.until(
        () => esc(t) === ESCORT_ST.WAITING,
        6,
        'the bus waits for a survivor it has left behind',
      );
      t.run(1);
      t.eq(t.room.quests.speed(v.id), 0, 'stopped');
      // Walk with it to the end of the leg: it eases in rather than stopping dead.
      let slowest = Infinity;
      t.until(
        () => {
          beside(t);
          const left = (step.to ?? 0) - t.room.quests.at(v.id);
          if (left > 0.02 && left < 0.3) slowest = Math.min(slowest, t.room.quests.speed(v.id));
          return t.room.questStep === 0;
        },
        60,
        'the bus arrives',
      );
      t.expect(
        slowest < ESCORT.speed * 0.6,
        `it slows into the end of the leg (${slowest.toFixed(2)} m/s over the last 0.3 m)`,
      );
      t.expect(
        Math.abs(t.room.quests.at(v.id) - (step.to ?? 0)) < 0.01,
        'the bus is at the end of its leg',
      );
      t.expect(
        t.events('esc').some((e) => e[2] === ESCORT_ST.ARRIVED),
        "an 'esc' ARRIVED event",
      );
      t.expect(
        t.events('step').some((e) => e[1] === 0),
        'the step completed (the Testing Room goes back to step 0)',
      );
      t.eq(
        t.state().quest.vh[v.id],
        Math.round((step.to ?? 0) * 100) / 100,
        'the snapshot keeps its place after the step',
      );
    },
  }),
  scenario({
    name: 'quest-escort-crowded',
    about:
      'The bus never drives into a survivor, standing or down: it stops short of one in its lane, not for one walking beside it or one who is dead',
    run(t) {
      t.cmd('god on');
      const v = bus(t),
        q = t.room.quests,
        half = VEHICLES.bus.len / 2;
      t.cmd('quest escort');
      t.cmd('bot add Buddy stand');
      const buddy = t.player('Buddy');
      const c0 = carPose(v, 0, 0);
      // Buddy stands in the lane 6 m ahead of the bumper; the tester walks tight against the bus's side.
      t.room.teleport(buddy, c0.x + half + 6, v.y, c0.z + 0.8, 0);
      const tight = () => {
        const c = carPose(v, q.at(v.id), 0);
        t.room.teleport(t.me, c.x, v.y, c.z + VEHICLES.bus.wid / 2 + PLAYER.radius, 0);
      };
      tight();
      t.run(0.2);
      t.eq(esc(t), ESCORT_ST.MOVING, 'a survivor pressed against its side is not in its way');
      t.until(
        () => {
          tight();
          return esc(t) === ESCORT_ST.CROWDED;
        },
        10,
        'the bus stops for the survivor ahead',
      );
      t.run(1);
      const gap = buddy.x - PLAYER.radius - (carPose(v, q.at(v.id), 0).x + half);
      t.expect(
        q.speed(v.id) === 0 && gap > 1.5 && gap < ESCORT.clear + 0.1,
        `stopped short of them (${gap.toFixed(2)} m from the bumper; ESCORT.clear ${ESCORT.clear})`,
      );
      // Down in the road they still stop it; dead they do not.
      t.cmd('god off Buddy');
      t.room.damagePlayer(buddy, 500, buddy.x + 1, buddy.z);
      t.eq(buddy.st, PSTATE.DOWN, 'Buddy is down');
      for (let i = 0; i < 60; i++) {
        tight();
        t.ticks(1);
      }
      t.eq(esc(t), ESCORT_ST.CROWDED, 'a downed survivor in the road stops it too');
      const held = q.at(v.id);
      t.room.damagePlayer(buddy, 1e5, buddy.x + 1, buddy.z);
      tight();
      t.ticks(1);
      t.eq(buddy.st, PSTATE.DEAD, 'Buddy is dead');
      t.eq(q.at(v.id), held, 'it did not move while they lay there');
      t.until(
        () => {
          tight();
          return q.at(v.id) > held + 6;
        },
        10,
        'the bus rolls on once nobody alive is in the way',
      );
    },
  }),
  scenario({
    name: 'quest-escort-patience',
    about:
      'Blocked for ESCORT.patience s the bus stops waiting and noses on at a crawl, shouldering the zombies in its way out through its sides',
    run(t) {
      t.cmd('god on');
      const v = bus(t),
        q = t.room.quests,
        c0 = carPose(v, 0, 0),
        half = VEHICLES.bus.len / 2;
      t.cmd('quest escort');
      beside(t);
      const ws = [
        t.spawn(`walker ${c0.x + half + 3},${c0.z + 0.5} frozen`)[0],
        t.spawn(`walker ${c0.x + half + 4},${c0.z - 0.6} frozen`)[0],
      ];
      t.run(ESCORT.patience - 1);
      t.eq(esc(t), ESCORT_ST.BLOCKED, 'still waiting just short of its patience');
      t.eq(q.at(v.id), 0, 'has not moved');
      t.run(1 + ESCORT.resume + 0.2);
      t.eq(esc(t), ESCORT_ST.MOVING, 'out of patience: it moves');
      let deepest = 0,
        fastest = 0;
      t.until(
        () => {
          beside(t);
          for (const w of ws)
            deepest = Math.max(deepest, inside(t, w.x, w.z, ZTYPES[w.type].radius));
          const nose = carPose(v, q.at(v.id), 0).x + half;
          if (nose < ws[1].x) fastest = Math.max(fastest, q.speed(v.id));
          return nose > ws[1].x + 2;
        },
        30,
        'the bus noses past both walkers',
      );
      t.expect(
        fastest <= ESCORT.crawl + 0.001,
        `only a crawl while they are in its way (${fastest.toFixed(2)} m/s; ESCORT.crawl ${ESCORT.crawl})`,
      );
      t.expect(
        deepest < 0.05,
        `the walkers were never inside the bus (deepest ${deepest.toFixed(3)} m)`,
      );
      for (const w of ws)
        t.expect(
          Math.abs(w.z - c0.z) >= VEHICLES.bus.wid / 2 + ZTYPES[w.type].radius - 0.01 &&
            Math.abs(w.x - (w === ws[0] ? c0.x + half + 3 : c0.x + half + 4)) < 0.5,
          'shouldered out through the side, not pushed down the road',
        );
      t.until(
        () => {
          beside(t);
          return q.speed(v.id) === ESCORT.speed;
        },
        5,
        'full speed again once the road is clear',
      );
    },
  }),
  scenario({
    name: 'quest-escort-flow',
    about:
      'A walker whose path runs straight through the parked bus goes round it to reach a survivor on the far side, never through it',
    run(t) {
      t.cmd('god on');
      const v = bus(t),
        c = carPose(v, t.room.quests.at(v.id), 0);
      t.room.teleport(t.me, c.x, v.y, c.z + 4, 0);
      const [w] = t.spawn(`walker ${c.x},${c.z - 4} awake target=me`);
      let deepest = 0;
      const secs = t.until(
        () => {
          deepest = Math.max(deepest, inside(t, w.x, w.z, ZTYPES[w.type].radius));
          return Math.hypot(w.x - t.me.x, w.z - t.me.z) < 1.6;
        },
        8,
        'the walker gets round the bus to the tester',
      );
      // One tick of walking can take it a step into the box before the next push: no deeper than that.
      t.expect(
        deepest < ZTYPES[w.type].speed * DT + 0.02,
        `never inside the bus (deepest ${deepest.toFixed(3)} m)`,
      );
      t.log(`round the bus in ${secs.toFixed(1)} s (straight line 8 m)`);
    },
  }),
  scenario({
    name: 'quest-escort-convoy',
    about:
      'A convoy of three: a survivor beside any car keeps it rolling, one between two cars or on the inside of a corner stops it, and only zombies on the road it will take block it',
    run(t) {
      const k = convoy(t),
        { v, q } = k,
        pose = (car: number) => carPose(v, q.at(0), car);
      k.run(1);
      t.eq(k.state(), ESCORT_ST.WAITING, 'waits with nobody about');
      // Beside the last truck, 20 m behind the bus's middle: that is walking with the convoy.
      const tail = pose(2),
        a = k.add(1, tail.x - Math.cos(tail.yaw) * 4, tail.z + Math.sin(tail.yaw) * 4);
      // (On the truck's left: the outside of the corner to come.)
      const follow = () => {
        const c = pose(2);
        a.x = c.x - Math.cos(c.yaw) * 4;
        a.z = c.z + Math.sin(c.yaw) * 4;
      };
      k.run(1);
      t.eq(k.state(), ESCORT_ST.MOVING, 'a survivor beside the last car is with the convoy');
      t.expect(
        Math.hypot(a.x - pose(0).x, a.z - pose(0).z) > 15,
        'and that is far from the lead car',
      );
      // A second survivor steps into the gap between the bus and the first truck.
      const bx = (pose(0).x - VEHICLES.bus.len / 2 + pose(1).x + VEHICLES.truck.len / 2) / 2,
        b = k.add(2, bx, pose(0).z);
      k.run(0.5);
      t.eq(k.state(), ESCORT_ST.CROWDED, 'a survivor between two cars stops the convoy');
      t.eq(q.speed(0), 0, 'stopped');
      b.z += 6;
      k.run(1);
      t.eq(k.state(), ESCORT_ST.MOVING, 'and it rolls on when they step out');
      // A zombie straight on past the corner (where the track does not go) is not in its way; one round the corner on the track is.
      const corner = v.track[1],
        zed = {
          id: 1,
          type: 0,
          x: corner.x + 4,
          y: 0,
          z: corner.z,
          hp: 50,
          dormant: false,
          st: 1,
          stun: 0,
          target: 0,
          speed: 0,
          sit: false,
        } as unknown as Zombie;
      k.zombies.set(1, zed);
      const untilNose = (left: number) => {
        for (let i = 0; i < 3000 && v.at[1] - (q.at(0) + VEHICLES.bus.len / 2) > left; i++) {
          follow();
          k.run(DT);
        }
      };
      untilNose(1.5);
      t.eq(
        k.state(),
        ESCORT_ST.MOVING,
        'a zombie straight on past the corner, off the track, does not block it',
      );
      zed.x = corner.x;
      zed.z = corner.z + 3;
      k.run(0.2);
      t.eq(k.state(), ESCORT_ST.BLOCKED, 'a zombie round the corner, on the track, does');
      k.zombies.delete(1);
      k.run(1);
      t.eq(k.state(), ESCORT_ST.MOVING, 'rolls again');
      // On the inside of the corner, where the bus's body will swing to when it turns: it waits for them to step away.
      b.x = corner.x - 1.2;
      b.z = corner.z + 2.5;
      let hit = 0;
      for (let i = 0; i < 1200 && k.state() !== ESCORT_ST.CROWDED; i++) {
        follow();
        k.run(DT);
        const o = { x: 0, z: 0 };
        if (pushOut(v, q.at(0), b.x, b.z, PLAYER.radius - 0.11, o)) hit++;
      }
      t.eq(
        k.state(),
        ESCORT_ST.CROWDED,
        'a survivor on the inside of the corner stops it before it turns onto them',
      );
      t.eq(hit, 0, 'no car ever touched them');
      b.x -= 8;
      for (let i = 0; i < 6000 && !k.done(); i++) {
        follow();
        k.run(DT);
      }
      t.expect(
        k.done() && Math.abs(q.at(0) - k.step.to!) < 0.01,
        'the convoy arrives at the end of its leg',
      );
      t.expect(
        k.events.some((e) => e[0] === 'esc' && e[2] === ESCORT_ST.ARRIVED),
        "an 'esc' ARRIVED event",
      );
    },
  }),
  scenario({
    name: 'quest-carry',
    about:
      'A drum is picked up (sidearm only), dropped, picked up where it lies and delivered; two deliveries complete the step',
    run(t) {
      t.cmd('god on');
      const def = t.room.L.def,
        step = def.steps[TEST_QUESTS.carry],
        a = step.area!;
      const drums = def.pickups.filter((p) => p.kind === 'item' && p.group === step.group);
      const drop = { x: ((a.x0 + a.x1 + 1) / 2) * 2, z: ((a.z0 + a.z1 + 1) / 2) * 2 };
      t.cmd('quest carry');
      t.cmd(`tp ${drums[0].x},${drums[0].z + 1.5}`);
      t.room.onMessage(t.me, { t: 'u', id: drums[0].id });
      t.ticks(1);
      t.expect(status(t, t.me) & PSTATUS.CARRY, 'carrying after E on the drum');
      t.expect(
        t
          .events('cy')
          .some((e) => e[1] === drums[0].id && e[2] === CARRY_ST.HELD && e[3] === t.me.id),
        "a 'cy' HELD event",
      );
      t.room.onMessage(t.me, { t: 'u', id: drums[1].id });
      t.ticks(1);
      t.eq(
        t.room.quests.itemState(drums[1].id),
        CARRY_ST.HOME,
        'one at a time: a second drum stays where it is',
      );
      // Sidearm only: a rifle claim is refused, the pistol's is not.
      t.cmd('give rifle');
      const [w] = t.spawn('walker ahead ahead=6 frozen');
      t.fire(t.me, w, { w: 'rifle' });
      t.ticks(1);
      t.eq(w.hp, ZTYPES[w.type].hp, 'the rifle does nothing while carrying');
      t.fire(t.me, w, { w: 'pistol' });
      t.ticks(1);
      t.expect(w.hp < ZTYPES[w.type].hp, 'the pistol still fires');
      t.cmd('clear zombies');
      // Put it down half way, pick it up where it lies.
      t.cmd(`tp ${(drums[0].x + drop.x) / 2},${drums[0].z}`);
      t.room.onMessage(t.me, { t: 'dr' });
      t.ticks(1);
      t.expect(!(status(t, t.me) & PSTATUS.CARRY), 'not carrying after a drop');
      const lying = t
        .events('cy')
        .find((e) => e[1] === drums[0].id && e[2] === CARRY_ST.DROPPED) as number[] | undefined;
      t.expect(
        lying && Math.abs(lying[4] - t.me.x) < 0.1 && Math.abs(lying[5] - t.me.z) < 0.1,
        "a 'cy' DROPPED event where the tester stands",
      );
      t.room.onMessage(t.me, { t: 'u', id: drums[0].id });
      t.ticks(1);
      t.expect(
        status(t, t.me) & PSTATUS.CARRY,
        'picked up again at once from where it lay (a drum put down is not fumbled)',
      );
      t.cmd(`tp ${drop.x},${drop.z}`);
      t.ticks(2);
      t.eq(t.room.quests.delivered, 1, 'delivered on reaching the area');
      const done = t.events('cy').find((e) => e[1] === drums[0].id && e[2] === CARRY_ST.DONE) as
        | number[]
        | undefined;
      t.expect(
        done &&
          done[3] === t.me.id &&
          done[4] === 1 &&
          t.events('pk').some((e) => e[1] === drums[0].id),
        "'cy' DONE (by the tester, 1 so far) and 'pk'",
      );
      t.eq(t.state().quest.delivered, 1, 'the count the HUD reads');
      t.eq(t.room.questStep, TEST_QUESTS.carry, 'one of two: the step goes on');
      t.room.onMessage(t.me, { t: 'u', id: drums[0].id });
      t.ticks(1);
      t.expect(!(status(t, t.me) & PSTATUS.CARRY), 'a delivered drum can not be picked up again');
      t.cmd(`tp ${drums[1].x},${drums[1].z + 1.5}`);
      t.room.onMessage(t.me, { t: 'u', id: drums[1].id });
      t.ticks(1);
      t.cmd(`tp ${drop.x},${drop.z}`);
      t.ticks(2);
      t.eq(t.room.questStep, 0, 'both delivered: the step completed');
    },
  }),
  scenario({
    name: 'quest-carry-drop',
    about:
      'What knocks a drum off a shoulder: a hard hit (not a scratch, on any difficulty; never off a survivor alone), a knockdown, going down; and the fumble after a hit',
    run(t) {
      const def = t.room.L.def,
        step = def.steps[TEST_QUESTS.carry],
        drum = def.pickups.filter((p) => p.kind === 'item' && p.group === step.group)[0];
      const carry = () => (status(t, t.me) & PSTATUS.CARRY) !== 0;
      const hit = (dmg: number) => {
        t.room.setHealth(t.me, 100);
        t.room.damagePlayer(t.me, dmg, t.me.x + 1, t.me.z);
        t.ticks(1);
      };
      const grab = (p: Player = t.me) => {
        t.room.onMessage(p, { t: 'u', id: drum.id });
        t.ticks(1);
      };
      t.cmd('quest carry');
      t.cmd(`tp ${drum.x},${drum.z + 1.5}`);
      grab();
      t.expect(carry(), 'carrying');
      // Alone: nothing short of going down takes it.
      hit(ZTYPES[3].dmg);
      t.expect(
        carry(),
        `alone, even a Brute's swing (${ZTYPES[3].dmg}) leaves it on their shoulder`,
      );
      // With a teammate: a common's scratch does not, a special's hit does.
      t.cmd('bot add Buddy stand');
      t.cmd('god on Buddy');
      const buddy = t.player('Buddy');
      for (const id of ['walker', 'hardhat', 'tinpot']) {
        const d = ZTYPES.find((z) => z.id === id)!.dmg;
        hit(d);
        t.expect(carry(), `a ${id}'s scratch (${d}) does not knock it off`);
      }
      const leaper = ZTYPES.find((z) => z.id === 'leaper')!.dmg;
      hit(leaper);
      t.expect(!carry(), `a Leaper's claw (${leaper}) does`);
      const lying = t.room.quests.itemAt(drum.id)!;
      t.expect(Math.hypot(lying.x - t.me.x, lying.z - t.me.z) < 0.1, 'it lies where they stood');
      // Fumble: the one it was knocked off can't snatch it straight back; a teammate can.
      grab();
      t.expect(
        !carry(),
        `fumbled: no picking it straight back up (CARRY.fumble ${CARRY.fumble} s)`,
      );
      grab(buddy);
      t.expect(status(t, buddy) & PSTATUS.CARRY, 'a teammate can pick it up at once');
      t.room.onMessage(buddy, { t: 'dr' });
      t.run(CARRY.fumble);
      grab();
      t.expect(carry(), 'and after the fumble so can they');
      // The line is drawn before the difficulty's damage multiplier: the same zombies knock it off on every difficulty.
      for (const d of ['easy', 'hard', 'nightmare']) {
        t.cmd(`difficulty ${d}`);
        hit(ZTYPES[10].dmg);
        t.expect(carry(), `${d}: a Tinpot's scratch does not knock it off`);
        hit(leaper);
        t.expect(!carry(), `${d}: a Leaper's claw does`);
        t.run(CARRY.fumble);
        grab();
        t.expect(carry(), `${d}: picked up again`);
      }
      t.cmd('difficulty normal');
      // A knockdown always drops it.
      t.room.knockdown(t.me, 1, t.me.x + 1, t.me.z);
      t.ticks(1);
      t.expect(!carry(), 'knocked flat: dropped');
      t.run(1.2);
      grab();
      t.expect(carry(), 'up again: picked up (a knockdown is not a fumble)');
      // Going down drops it, alone or not.
      t.cmd('bot remove Buddy');
      t.room.damagePlayer(t.me, 500, t.me.x + 1, t.me.z);
      t.ticks(1);
      t.eq(t.me.st, PSTATE.DOWN, 'down');
      t.expect(
        !carry() && t.room.quests.itemState(drum.id) === CARRY_ST.DROPPED,
        'going down drops it, even alone',
      );
    },
  }),
  scenario({
    name: 'quest-carry-settle',
    about:
      'A dropped drum never lies inside the bus; left alone for CARRY.lost s it goes home, watched it stays; a new step sends it home',
    run(t) {
      t.cmd('god on');
      const def = t.room.L.def,
        step = def.steps[TEST_QUESTS.carry],
        drum = def.pickups.filter((p) => p.kind === 'item' && p.group === step.group)[0];
      const v = bus(t),
        c = carPose(v, t.room.quests.at(v.id), 0),
        q = t.room.quests;
      const grab = () => {
        t.cmd(`tp ${drum.x},${drum.z + 1.5}`);
        t.room.onMessage(t.me, { t: 'u', id: drum.id });
        t.ticks(1);
        t.expect(status(t, t.me) & PSTATUS.CARRY, 'carrying');
      };
      t.cmd('quest carry');
      // Dropped by a survivor who is (as far as the server knows) in the middle of the bus.
      grab();
      t.me.x = c.x + 1;
      t.me.z = c.z + 0.3;
      t.room.onMessage(t.me, { t: 'dr' });
      t.ticks(1);
      const at = q.itemAt(drum.id)!;
      t.eq(inside(t, at.x, at.z, CARRY.size), 0, 'the drum does not lie inside the bus');
      t.expect(
        Math.hypot(at.x - t.me.x, at.z - t.me.z) <= CARRY.settle + 0.01,
        `it came to rest within CARRY.settle (${Math.hypot(at.x - t.me.x, at.z - t.me.z).toFixed(2)} m away)`,
      );
      const ev = t
        .events('cy')
        .filter((e) => e[2] === CARRY_ST.DROPPED)
        .pop() as number[];
      t.expect(
        Math.abs(ev[4] - at.x) < 0.01 && Math.abs(ev[5] - at.z) < 0.01,
        "the 'cy' DROPPED event says where it came to rest",
      );
      t.cmd(`tp ${at.x},${at.z + 2.5}`);
      t.room.onMessage(t.me, { t: 'u', id: drum.id });
      t.ticks(1);
      t.expect(status(t, t.me) & PSTATUS.CARRY, 'and can be picked up from beside the bus');
      // Watched, it stays where it lies however long; abandoned, it goes home.
      t.room.onMessage(t.me, { t: 'dr' });
      t.ticks(1);
      t.run(CARRY.lost + 5);
      t.eq(q.itemState(drum.id), CARRY_ST.DROPPED, 'with a survivor near it stays put');
      t.cmd('tp hub');
      t.run(CARRY.lost - 5);
      t.eq(
        q.itemState(drum.id),
        CARRY_ST.DROPPED,
        `still there ${CARRY.lost - 5} s after everyone left`,
      );
      t.run(10);
      t.eq(q.itemState(drum.id), CARRY_ST.HOME, `home after CARRY.lost (${CARRY.lost} s) alone`);
      const home = t
        .events('cy')
        .filter((e) => e[1] === drum.id)
        .pop() as number[];
      t.expect(home[2] === CARRY_ST.HOME && home[3] === 0, "a 'cy' HOME event, nobody's doing");
      // A drum on a shoulder when another step begins goes home.
      grab();
      t.cmd('quest split');
      t.ticks(1);
      t.expect(
        !(status(t, t.me) & PSTATUS.CARRY) && q.itemState(drum.id) === CARRY_ST.HOME,
        'another step: nothing on a shoulder, the drum at home',
      );
    },
  }),
  scenario({
    name: 'quest-split',
    about:
      'A thrown switch springs back after SPLIT.window with a teammate about; alone the window is SPLIT.soloWindow and one survivor can do both',
    run(t) {
      t.cmd('god on');
      const def = t.room.L.def,
        [a, b] = def.steps[TEST_QUESTS.split].pair!.map((id) => def.pickups[id]);
      t.cmd('quest split');
      t.cmd(`tp ${a.x + 2},${a.z}`);
      // A tap does nothing; a short hold drains away.
      t.room.onMessage(t.me, { t: 'u', id: a.id });
      t.ticks(1);
      t.eq(t.state().quest.qx[0], 0, 'a tap of E does not throw it');
      hold(t, t.me, a.id, SPLIT.hold / 2);
      t.expect(
        t.state().quest.qx[0] > 0.3 && t.state().quest.qx[2] === t.me.id,
        'progress while held, and who holds it',
      );
      t.room.onMessage(t.me, { t: 'hu', id: -1 });
      t.run(SPLIT.hold);
      t.eq(t.state().quest.qx[0], 0, 'progress drains when let go');
      // Solo: thrown, then the long window, and the same survivor throws the other.
      hold(t, t.me, a.id, SPLIT.hold + 0.2);
      t.expect(
        t.events('sw').some((e) => e[1] === 0 && e[2] === SPLIT_ST.LIVE && e[3] === t.me.id),
        "an 'sw' LIVE event",
      );
      t.expect(t.state().quest.qx[1] > SPLIT.window, 'solo: the long window');
      t.run(SPLIT.soloWindow);
      t.expect(
        t.events('sw').some((e) => e[1] === 0 && e[2] === SPLIT_ST.BACK),
        'it springs back when the other never comes',
      );
      hold(t, t.me, a.id, SPLIT.hold + 0.2);
      t.room.teleport(t.me, b.x - 2, 0, b.z, 0);
      hold(t, t.me, b.id, SPLIT.hold + 0.2);
      t.expect(
        t.events('sw').filter((e) => e[2] === SPLIT_ST.DONE && e[3] === t.me.id).length === 2,
        "solo: one survivor throws both ('sw' DONE for each, by them)",
      );
      t.eq(t.room.questStep, 0, 'the step completed');
    },
  }),
  scenario({
    name: 'quest-split-team',
    about:
      'With a teammate alive the window is short, one survivor can not throw both, a hand already on the second switch is waited for, and the last one alive plays by the solo rules',
    run(t) {
      t.cmd('god on');
      const def = t.room.L.def,
        [a, b] = def.steps[TEST_QUESTS.split].pair!.map((id) => def.pickups[id]);
      const qx = () => t.state().quest.qx as number[];
      t.cmd('quest split');
      t.cmd('bot add Buddy stand');
      t.cmd('god on Buddy');
      const buddy = t.player('Buddy');
      t.room.teleport(buddy, a.x + 6, 0, a.z, 0);
      t.cmd(`tp ${a.x + 2},${a.z}`);
      hold(t, t.me, a.id, SPLIT.hold + 0.2);
      t.expect(qx()[1] > 0 && qx()[1] <= SPLIT.window, 'with a teammate: the short window');
      // The one who threw A can't work B while A is live.
      t.room.teleport(t.me, b.x - 2, 0, b.z, 0);
      hold(t, t.me, b.id, 1);
      t.expect(qx()[3] === 0 && qx()[5] === 0, 'whoever threw the first can not work the second');
      t.expect(
        t.events('msg').some((e) => String(e[1]).includes("can't throw both switches")),
        'and the team is told why',
      );
      t.eq(
        t.events('msg').filter((e) => String(e[1]).includes("can't throw both switches")).length,
        1,
        'told once, not every tick',
      );
      t.run(SPLIT.window);
      t.expect(
        t.events('sw').some((e) => e[1] === 0 && e[2] === SPLIT_ST.BACK),
        'A springs back',
      );
      // Now A is not live, so they may throw B; the teammate throws A late, with the window all but gone.
      hold(t, t.me, b.id, SPLIT.hold + 0.2);
      t.expect(qx()[3] === 1 && qx()[4] > 0, 'B thrown by the tester');
      t.room.teleport(buddy, a.x + 2, 0, a.z, 0);
      t.run(SPLIT.window - 0.2 - 0.6);
      const back = t.events('sw').filter((e) => e[2] === SPLIT_ST.BACK).length;
      // 0.6 s of window left and a hold of 1.5 s to go: it would spring back mid-hold without the grace.
      hold(t, buddy, a.id, SPLIT.hold + 0.2);
      t.eq(
        t.events('sw').filter((e) => e[2] === SPLIT_ST.BACK).length,
        back,
        'B did not spring back under a hand already throwing A',
      );
      const done = t.events('sw').filter((e) => e[2] === SPLIT_ST.DONE) as number[][];
      t.expect(
        done.length === 2 &&
          done.find((e) => e[1] === 0)![3] === buddy.id &&
          done.find((e) => e[1] === 1)![3] === t.me.id,
        "'sw' DONE for both, each naming who threw it",
      );
      t.eq(t.room.questStep, 0, 'the step completed');
      // A hand that lets go does not hold the window open: it springs back.
      t.cmd('quest split');
      t.cmd(`tp ${b.x - 2},${b.z}`);
      hold(t, t.me, b.id, SPLIT.hold + 0.2);
      t.run(SPLIT.window - 0.2 - 0.6);
      hold(t, buddy, a.id, 0.5);
      t.room.onMessage(buddy, { t: 'hu', id: -1 });
      t.run(1.5);
      t.expect(
        t.events('sw').filter((e) => e[2] === SPLIT_ST.BACK).length > back,
        'let go: the first springs back after all',
      );
      // The last one alive: the long window, and both switches are theirs.
      t.cmd('god off Buddy');
      t.room.damagePlayer(buddy, 500, buddy.x + 1, buddy.z);
      t.room.damagePlayer(buddy, 1e5, buddy.x + 1, buddy.z);
      t.ticks(1);
      t.eq(buddy.st, PSTATE.DEAD, 'Buddy is dead');
      t.cmd(`tp ${a.x + 2},${a.z}`);
      hold(t, t.me, a.id, SPLIT.hold + 0.2);
      t.expect(qx()[1] > SPLIT.window, 'the last one alive gets the long window');
      t.room.teleport(t.me, b.x - 2, 0, b.z, 0);
      hold(t, t.me, b.id, SPLIT.hold + 0.2);
      t.eq(t.room.questStep, 0, 'and throws both');
    },
  }),
  scenario({
    name: 'quest-escort-tail',
    about:
      'A survivor leaning on the back of a stopped vehicle (where the client parks them, a hair inside its box) is not in its way; one between two cars of a convoy still is',
    run(t) {
      t.cmd('god on');
      const v = bus(t),
        q = t.room.quests,
        half = VEHICLES.bus.len / 2;
      t.cmd('quest escort');
      // Pressed against the middle of the rear face, 0.5 mm inside it after rounding: the measured case.
      const c0 = carPose(v, 0, 0);
      t.room.teleport(t.me, c0.x - half - PLAYER.radius + 0.0005, v.y, c0.z, 0);
      t.expect(
        inside(t, t.me.x, t.me.z, PLAYER.radius) > 0,
        'the tester overlaps the box by a hair',
      );
      let crowded = 0;
      for (let i = 0; i < 60; i++) {
        t.ticks(1);
        if (esc(t) === ESCORT_ST.CROWDED) crowded++;
      }
      t.eq(crowded, 0, 'never CROWDED in 2 s of leaning on its tail');
      t.eq(esc(t), ESCORT_ST.MOVING, 'it pulls away from them');
      t.expect(q.at(v.id) > 1, `and has rolled (${q.at(v.id).toFixed(2)} m)`);
      // The same against the back of each car of a convoy: only the gap ahead of a following car is in the way.
      const k = convoy(t),
        pose = (car: number) => carPose(k.v, k.q.at(0), car);
      const lens = [VEHICLES.bus.len, VEHICLES.truck.len, VEHICLES.truck.len];
      const tail = pose(2),
        a = k.add(1, tail.x - lens[2] / 2 - PLAYER.radius + 0.0005, tail.z);
      k.run(1.5);
      t.eq(k.state(), ESCORT_ST.MOVING, 'leaning on the last truck: the convoy rolls');
      // Leaning on the back of the bus, in the 1.5 m gap: the truck behind would run them over.
      const lead = pose(0);
      a.x = lead.x - lens[0] / 2 - PLAYER.radius + 0.0005;
      a.z = lead.z;
      k.add(2, pose(2).x, pose(2).z + 4);
      k.run(0.5);
      t.eq(
        k.state(),
        ESCORT_ST.CROWDED,
        'leaning on the back of the bus, in front of the first truck: it stops',
      );
    },
  }),
  scenario({
    name: 'quest-escort-nose',
    about:
      'A survivor who just stands in front of the bus stops it for ESCORT.crowd s, then it noses on at ESCORT.crawl and their client shoulders them out of its box; one crossing does not trigger it; one who is down is never driven into',
    run(t) {
      t.cmd('god on');
      const v = bus(t),
        q = t.room.quests,
        half = VEHICLES.bus.len / 2;
      t.cmd('quest escort');
      t.cmd('bot add Buddy stand');
      const buddy = t.player('Buddy'),
        c0 = carPose(v, 0, 0);
      const tight = () => {
        const c = carPose(v, q.at(v.id), 0);
        t.room.teleport(t.me, c.x, v.y, c.z + VEHICLES.bus.wid / 2 + PLAYER.radius, 0);
      };
      // What Buddy's own client would do every frame: keep them out of the bus's box (shared/quests.ts pushOut).
      const o = { x: 0, z: 0 };
      let deepest = 0;
      const client = () => {
        if (pushOut(v, q.at(v.id), buddy.x, buddy.z, PLAYER.radius, o)) {
          deepest = Math.max(deepest, Math.hypot(o.x - buddy.x, o.z - buddy.z));
          buddy.x = o.x;
          buddy.z = o.z;
        }
      };
      const step = (secs: number, each?: () => void) => {
        for (let i = 0; i < Math.round(secs / DT); i++) {
          tight();
          client();
          t.ticks(1);
          each?.();
        }
      };
      // Crossing: 1 s in the lane just ahead of the bumper, then gone. It waits, and sets off at full speed.
      t.room.teleport(buddy, c0.x + half + 1.5, v.y, c0.z + 0.6, 0);
      step(1);
      t.eq(esc(t), ESCORT_ST.CROWDED, 'stopped for the survivor crossing');
      t.eq(q.at(v.id), 0, 'has not moved');
      t.room.teleport(buddy, c0.x, v.y, c0.z - 8, 0);
      step(ESCORT.resume + ESCORT.accel + 0.5);
      t.expect(
        esc(t) === ESCORT_ST.MOVING && q.speed(v.id) > ESCORT.crawl * 2,
        `after a crossing it drives on at its own speed (${q.speed(v.id).toFixed(2)} m/s)`,
      );
      // Standing there: CROWDED and still for nearly ESCORT.crowd s...
      step(ESCORT.crowd); // (the crossing's second has run down again)
      let c = carPose(v, q.at(v.id), 0);
      t.room.teleport(buddy, c.x + half + 1.5, v.y, c.z + 0.3, 0);
      step(1);
      const held = q.at(v.id);
      step(ESCORT.crowd - 1.5);
      t.eq(esc(t), ESCORT_ST.CROWDED, `still waiting ${ESCORT.crowd - 0.5} s in`);
      t.eq(q.at(v.id), held, 'and has not moved');
      // ...then it noses forward, slowly, and Buddy is shouldered along or aside but never run over.
      let top = 0;
      step(6, () => {
        top = Math.max(top, q.speed(v.id));
      });
      t.expect(
        q.at(v.id) > held + 1.5,
        `it noses on past a survivor who will not move (${(q.at(v.id) - held).toFixed(2)} m in 6 s)`,
      );
      t.expect(top <= ESCORT.crawl + 0.001, `at no more than ESCORT.crawl (${top.toFixed(2)} m/s)`);
      t.expect(
        deepest < ESCORT.crawl * DT * 2 + 0.02,
        `their client keeps them out of its box (deepest ${deepest.toFixed(3)} m)`,
      );
      // Down in the road: it never moves into them, however long.
      c = carPose(v, q.at(v.id), 0);
      t.room.teleport(buddy, c.x + half + 1.5, v.y, c.z, 0);
      t.cmd('god off Buddy');
      t.room.damagePlayer(buddy, 500, buddy.x + 1, buddy.z);
      t.eq(buddy.st, PSTATE.DOWN, 'Buddy is down');
      step(1);
      const lay = q.at(v.id);
      step(ESCORT.crowd + 4);
      t.eq(esc(t), ESCORT_ST.CROWDED, 'CROWDED by a downed survivor for as long as they lie there');
      t.expect(
        q.at(v.id) - lay < 0.01 && buddy.x - PLAYER.radius > carPose(v, q.at(v.id), 0).x + half,
        'and it never moves into them',
      );
    },
  }),
  scenario({
    name: 'quest-escort-underbed',
    about:
      'An Under-Bed holding a survivor from under its prop is not a zombie on the road; out on its feet it is',
    run(t) {
      const k = convoy(t),
        pose = (car: number) => carPose(k.v, k.q.at(0), car);
      const tail = pose(2);
      k.add(1, tail.x, tail.z + 4);
      const nose = pose(0).x + VEHICLES.bus.len / 2;
      const ub = {
        id: 1,
        type: ZT.UNDERBED,
        x: nose + 3,
        y: 0,
        z: pose(0).z + 1,
        hp: 150,
        dormant: false,
        keep: true,
        st: ZSTATE.PIN,
        stun: 0,
        target: 1,
        speed: 0,
        sit: false,
        wvx: 0,
        wvz: 0,
      } as unknown as Zombie;
      k.zombies.set(1, ub);
      k.run(1.5);
      t.eq(k.state(), ESCORT_ST.MOVING, 'holding somebody (state PIN): the convoy is not blocked');
      ub.st = ZSTATE.RUN;
      ub.keep = false;
      ub.x = pose(0).x + VEHICLES.bus.len / 2 + 3;
      k.run(0.3);
      t.eq(k.state(), ESCORT_ST.BLOCKED, 'out and on its feet in the road: blocked');
    },
  }),
  scenario({
    name: 'quest-carry-reach',
    about:
      'A drum can not be picked up through a wall, a mounted gun can not be manned with one on the shoulder, and a Testing Room `quest` restart sends a lying drum home on every client',
    run(t) {
      t.cmd('god on');
      t.cmd('quest carry');
      const L = t.room.L,
        def = L.def,
        step = def.steps[TEST_QUESTS.carry],
        drum = def.pickups.filter((p) => p.kind === 'item' && p.group === step.group)[0];
      // A stretch of the yard's south wall with open floor on both sides.
      let tx = -1;
      for (let x = 134; x < 166 && tx < 0; x++)
        if (
          !L.solidAt(x, 29, t.room.doors, 0) &&
          L.solidAt(x, 30, t.room.doors, 0) &&
          !L.solidAt(x, 31, t.room.doors, 0) &&
          L.solidAt(x - 1, 30, t.room.doors, 0) &&
          L.solidAt(x + 1, 30, t.room.doors, 0)
        )
          tx = x;
      t.expect(tx >= 0, 'the quest yard has a wall with floor on both sides');
      const wx = (tx + 0.5) * TILE;
      t.cmd(`tp ${drum.x},${drum.z + 1.5}`);
      t.room.onMessage(t.me, { t: 'u', id: drum.id });
      t.ticks(1);
      t.expect(status(t, t.me) & PSTATUS.CARRY, 'carrying');
      // No mounted gun while carrying.
      const m = def.mounts[0];
      t.room.teleport(t.me, m.x + Math.sin(m.yaw) * 1.2, m.y, m.z + Math.cos(m.yaw) * 1.2, 0);
      t.room.onMessage(t.me, { t: 'm', id: 0 } as never);
      t.ticks(1);
      t.eq(t.me.mount, -1, 'a mounted gun is refused with a drum on the shoulder');
      t.expect(status(t, t.me) & PSTATUS.CARRY, 'still carrying');
      // Put it down against the wall, go round to the far side: in reach, but not through the wall.
      t.cmd(`tp ${wx},${30 * TILE - 0.5}`);
      t.room.onMessage(t.me, { t: 'dr' });
      t.ticks(1);
      const lying = t.room.quests.itemAt(drum.id)!;
      t.cmd(`tp ${wx},${31 * TILE + 0.5}`);
      t.expect(
        Math.hypot(lying.x - t.me.x, lying.z - t.me.z) < CARRY.pick,
        `the drum is within reach through the wall (${Math.hypot(lying.x - t.me.x, lying.z - t.me.z).toFixed(2)} m)`,
      );
      t.room.onMessage(t.me, { t: 'u', id: drum.id });
      t.ticks(1);
      t.eq(t.room.quests.itemState(drum.id), CARRY_ST.DROPPED, 'not picked up through the wall');
      // The Testing Room begins the step again: the lying drum goes home with a 'cy' (no 'reset' goes with it).
      const before = t.events('cy').length;
      t.cmd('quest carry');
      t.ticks(1);
      t.expect(
        t
          .events('cy')
          .slice(before)
          .some((e) => e[1] === drum.id && e[2] === CARRY_ST.HOME),
        "'cy' HOME for the drum that lay about",
      );
      t.eq(t.room.quests.itemState(drum.id), CARRY_ST.HOME, 'and it is home');
      t.cmd(`tp ${drum.x},${drum.z + 1.5}`);
      t.room.onMessage(t.me, { t: 'u', id: drum.id });
      t.ticks(1);
      t.expect(status(t, t.me) & PSTATUS.CARRY, 'in plain view it is picked up as before');
    },
  }),
  scenario({
    name: 'quest-late-join',
    about:
      "A survivor who joins gets the carry items' and the boss's state before the tick's own events: a drum dropped at the join and delivered before their first snapshot is not left lying about on their screen",
    run(t) {
      t.cmd('god on');
      t.cmd('quest carry');
      const def = t.room.L.def,
        step = def.steps[TEST_QUESTS.carry],
        [d0, d1] = def.pickups.filter((p) => p.kind === 'item' && p.group === step.group);
      const area = step.area!,
        ax = ((area.x0 + area.x1 + 1) / 2) * TILE,
        az = ((area.z0 + area.z1 + 1) / 2) * TILE;
      const boss = t.spawn('snorer arena frozen')[0];
      const take = (id: number, x: number, z: number) => {
        t.cmd(`tp ${x},${z + 1.5}`);
        t.room.onMessage(t.me, { t: 'u', id });
      };
      // Drum 0 lies dropped, drum 1 lies dropped; everybody's snapshots are flushed.
      take(d0.id, d0.x, d0.z);
      t.ticks(1);
      t.room.onMessage(t.me, { t: 'dr' });
      t.ticks(1);
      take(d1.id, d1.x, d1.z);
      t.ticks(1);
      t.room.onMessage(t.me, { t: 'dr' });
      t.ticks(4);
      t.eq(t.room.quests.itemState(d0.id), CARRY_ST.DROPPED, 'drum 0 lies dropped');
      // The joiner: a socket that keeps what it is sent.
      const got: GameEvent[][] = [];
      const ws = {
        readyState: 1,
        send(raw: string) {
          const m = JSON.parse(raw);
          if (m.t === 's') got.push(m.ev);
        },
        close() {},
        terminate() {},
      };
      const late = t.room.addPlayer(ws as never, 'Late')!;
      // Before their first snapshot the tester picks drum 0 up again and delivers it.
      take(d0.id, d0.x, d0.z);
      t.room.teleport(t.me, ax, 0, az, 0);
      t.until(() => got.length > 0, 1, "the joiner's first snapshot");
      t.eq(
        t.room.quests.itemState(d0.id),
        CARRY_ST.DONE,
        'drum 0 was delivered inside that window',
      );
      const ev = got[0],
        cy = (id: number) => ev.filter((e) => e[0] === 'cy' && e[1] === id);
      const last0 = cy(d0.id).at(-1);
      t.expect(
        last0 && last0[2] === CARRY_ST.DONE,
        `the joiner's last word on drum 0 is DONE, not a stale DROPPED (${JSON.stringify(cy(d0.id))})`,
      );
      t.expect(
        !cy(d0.id).some((e) => e[2] === CARRY_ST.DROPPED),
        'and no catch-up for a drum the live events already cover',
      );
      t.eq(cy(d1.id).length, 1, 'one catch-up for the drum nobody touched');
      t.eq(cy(d1.id)[0][2], CARRY_ST.DROPPED, 'saying it lies dropped');
      const first = ev.findIndex((e) => e[0] === 'cy' && e[1] === d0.id),
        cu = ev.findIndex((e) => e[0] === 'cy' && e[1] === d1.id);
      t.expect(cu < first, 'catch-up events come before the live ones');
      t.eq(
        ev.filter((e) => e[0] === 'boss' && e[2] === boss.id).length,
        1,
        'the boss already about is announced to them once',
      );
      t.expect(ev.findIndex((e) => e[0] === 'boss') < first, 'ahead of the live events too');
      t.until(() => got.length > 1, 1, 'their next snapshot');
      t.expect(
        !got[1].some((e) => e[0] === 'boss' || (e[0] === 'cy' && e[1] === d1.id)),
        'catch-up is sent once',
      );
      t.room.removePlayer(late);
      // A drum on a shoulder at the join: its catch-up is the same event the live one was (x, z, y are 0 unless DROPPED).
      take(d1.id, t.room.quests.itemAt(d1.id)!.x, t.room.quests.itemAt(d1.id)!.z - 1.5);
      t.ticks(4);
      t.eq(t.room.quests.itemState(d1.id), CARRY_ST.HELD, 'drum 1 is on a shoulder');
      got.length = 0;
      const late2 = t.room.addPlayer(ws as never, 'Later')!;
      t.until(() => got.length > 0, 1, "the second joiner's first snapshot");
      const held = got[0].find((e) => e[0] === 'cy' && e[1] === d1.id);
      t.eq(
        JSON.stringify(held),
        JSON.stringify(['cy', d1.id, CARRY_ST.HELD, t.me.id, 0, 0, 0]),
        "the catch-up 'cy' HELD",
      );
      t.room.removePlayer(late2);
    },
  }),
  scenario({
    name: 'quest-escort-end',
    about:
      'A survivor just past the end of the leg (down or standing) is not in its way; time stopped for a downed survivor does not count toward nosing on; `quest off` ends the step',
    run(t) {
      t.cmd('god on');
      const v = bus(t),
        q = t.room.quests,
        half = VEHICLES.bus.len / 2,
        step = t.room.L.def.steps[TEST_QUESTS.escort];
      t.cmd('quest escort');
      t.cmd('bot add Buddy stand');
      const buddy = t.player('Buddy');
      const tight = () => {
        const c = carPose(v, q.at(v.id), 0);
        t.room.teleport(t.me, c.x, v.y, c.z + VEHICLES.bus.wid / 2 + PLAYER.radius, 0);
      };
      const step_ = (secs: number) => {
        for (let i = 0; i < Math.round(secs / DT); i++) {
          tight();
          t.ticks(1);
        }
      };
      // Down in the lane mid-leg for a long while, then picked up: it does not lurch on at once.
      const c0 = carPose(v, 0, 0);
      t.room.teleport(buddy, c0.x + half + 1.5, v.y, c0.z, 0);
      t.cmd('god off Buddy');
      t.room.damagePlayer(buddy, 500, buddy.x + 1, buddy.z);
      t.eq(buddy.st, PSTATE.DOWN, 'Buddy is down');
      step_(ESCORT.crowd + 3);
      t.eq(q.at(v.id), 0, 'held for as long as they lie there');
      t.cmd('god on Buddy');
      t.room.setHealth(buddy, 50);
      step_(ESCORT.crowd - 1);
      t.expect(
        esc(t) === ESCORT_ST.CROWDED && q.at(v.id) === 0,
        `revived and still standing there: it waits its ${ESCORT.crowd} s from then, not from when they fell`,
      );
      // Lying 1.5 m past where its nose will stop: the leg completes all the same.
      const end = carPose(v, step.to!, 0);
      t.room.teleport(buddy, end.x + half + 1.5, v.y, end.z, 0);
      t.cmd('god off Buddy');
      t.room.damagePlayer(buddy, 500, buddy.x + 1, buddy.z);
      t.eq(buddy.st, PSTATE.DOWN, 'Buddy is down past the end of the leg');
      let crowdedNearEnd = 0;
      for (let i = 0; i < 40 * 30 && t.room.questStep === TEST_QUESTS.escort; i++) {
        tight();
        t.ticks(1);
        if (esc(t) === ESCORT_ST.CROWDED && step.to! - q.at(v.id) < 6) crowdedNearEnd++;
      }
      t.eq(t.room.questStep, 0, 'the bus arrives and the step completes');
      t.eq(q.at(v.id), step.to!, 'at the end of its leg, not short of it');
      t.eq(crowdedNearEnd, 0, 'never CROWDED by someone it was never going to reach');
      // `quest off` (the console reads the token `off` as false).
      t.cmd('quest carry');
      t.eq(t.room.questStep, TEST_QUESTS.carry, 'a step is running');
      t.cmd('quest off');
      t.eq(t.room.questStep, 0, '`quest off` goes back to no objective');
    },
  }),
];
