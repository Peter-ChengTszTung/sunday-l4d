import { Room } from '../../server/room';
import { ZSTATE, ZT } from '../../shared/constants';
import { DT, scenario } from './kit';

export default [
  scenario({
    name: 'common-climb-avenue-car',
    about:
      'Commons cross the laundromat car from oblique approaches and pass it on foot in an open lane.',
    run(t) {
      const room = new Room('CAR', 0, true);
      room.destroy();
      const p = room.addPlayer({ readyState: 3, send() {} } as never, 'Tester')!;
      room.onMessage(p, { t: 'dbgf', god: 1, calm: 1 });
      room.teleport(p, 23, 0, 19, 0);
      room.onMessage(p, { t: 'u', id: room.L.def.steps[0].target! });
      // The car occupies tile 21,14..15 (x=42..44, z=28..32). Lure the walker diagonally across it
      // from either side, then run a parallel chase on the clear pavement to its east.
      for (const [sx, sz, px, pz, crosses] of [
        [38, 24, 48, 35, true],
        [48, 24, 38, 35, true],
        [46, 36, 39, 24, true],
        [50, 23, 50, 35, false],
      ] as const) {
        room.teleport(p, px, 0, pz, 0);
        for (let i = 0; i < 20; i++) room.tick(DT);
        const z = room.spawn(ZT.WALKER, sx, 0, sz);
        z.dbg = true;
        let roof = false;
        for (let i = 0; i < 8 / DT && z.st !== ZSTATE.ATTACK; i++) {
          room.tick(DT);
          if (
            z.st === ZSTATE.CLIMB &&
            z.x >= 42 &&
            z.x <= 44 &&
            z.z >= 28 &&
            z.z <= 32 &&
            z.y >= 1.6
          )
            roof = true;
          if (!crosses) t.eq(z.st === ZSTATE.CLIMB, false, 'kept the clear lane');
        }
        t.eq(roof, crosses, `crossed the car roof on the chase from ${sx},${sz} to ${px},${pz}`);
        t.eq(z.st, ZSTATE.ATTACK, 'reached the survivor');
        room.zombies.delete(z.id);
      }
    },
  }),
  scenario({
    name: 'common-climb-car-crowd',
    about:
      'Walkers arriving together can follow each other over the roof without sharing a crossing.',
    run(t) {
      t.cmd('tp 61,0,105');
      t.cmd('god on');
      const walkers = t.spawn('walker 61,0,89 count=6 awake');
      const crossed = new Set<number>();
      const reached = new Set<number>();
      t.until(
        () => {
          const cells = new Set<number>();
          for (const z of walkers) {
            if (z.y === 0 && Math.hypot(z.x - t.me.x, z.z - t.me.z) < 2.5) reached.add(z.id);
            if (!z.climb) continue;
            for (const n of z.climb.link.cells) {
              t.expect(!cells.has(n), 'each crossing has room for its climber');
              cells.add(n);
            }
            if (z.y >= 1.6 && z.x >= 60 && z.x <= 62 && z.z >= 94 && z.z <= 98) crossed.add(z.id);
          }
          return reached.size === walkers.length;
        },
        18,
        'the group cleared the car and reached the survivor',
      );
      t.expect(crossed.size >= 3, 'several walkers followed over the car');
    },
  }),
  scenario({
    name: 'common-climb-cover',
    about: 'A chasing walker climbs over a parked car, clears the roof and resumes its attack.',
    run(t) {
      t.cmd('tp 67,0,97');
      const [z] = t.spawn('walker 55,0,97 awake');
      t.until(() => z.sent?.[5] === ZSTATE.CLIMB, 4, 'climb visible to clients');
      let crossed = false;
      t.until(
        () => {
          if (z.x >= 60 && z.x <= 62) {
            crossed = true;
            t.expect(z.y >= 1.6 && z.st === ZSTATE.CLIMB, 'feet above the car while crossing');
          }
          return z.x > 62 && z.y === 0;
        },
        3,
        'land beyond the car',
      );
      t.expect(crossed, 'crossed the roof');
      t.until(() => t.me.hp < 100, 4, 'resumed the chase and hit the survivor');
    },
  }),
  scenario({
    name: 'common-climb-interrupted',
    about: 'A stagger during the pull-up drops the walker back on its takeoff side.',
    run(t) {
      t.cmd('tp 67,0,97');
      const [z] = t.spawn('walker 59,0,97 awake');
      t.until(() => z.st === ZSTATE.CLIMB && z.y > 0.4, 2, 'started pulling up');
      t.room.stagger(z, 1, -3, 0);
      t.until(() => z.climb === undefined, 1, 'fell back');
      t.expect(z.st === ZSTATE.STAGGER && z.y === 0 && z.x < 60, 'staggered on walkable ground');
      t.until(() => t.me.hp < 100, 6, 'reached the survivor after recovering');
    },
  }),
  scenario({
    name: 'common-climb-blocked',
    about: 'Walkers use a ground route around a full-height pillar and stay outside a closed door.',
    run(t) {
      t.cmd('tp 99,0,21');
      const [walker] = t.spawn('walker 89,0,21 awake');
      t.until(
        () => {
          t.expect(walker.y === 0 && walker.st !== ZSTATE.CLIMB, 'went around the pillar');
          return t.me.hp < 100;
        },
        8,
        'found a ground route',
      );

      t.cmd('clear');
      t.cmd('tp 115,0,83'); // inside the shut burst room
      const door = t.room.L.node(59, 41);
      t.expect(
        t.room.L.def.doorCell[door] >= 0 && t.room.L.blocked(door, t.room.doors),
        'side door shut',
      );
      const [outside] = t.spawn('walker 123,0,83 awake');
      for (let i = 0; i < 4 / DT; i++) {
        t.ticks();
        t.expect(outside.x >= 120 && outside.st !== ZSTATE.CLIMB, 'stayed outside the shut door');
      }
    },
  }),
  scenario({
    name: 'common-climb-garage-ledge',
    about: 'A Chapter 1 walker climbs sideways from the garage ramp onto the higher deck.',
    run(t) {
      const room = new Room('LEDGE', 0, false);
      room.destroy();
      const p = room.addPlayer({ readyState: 3, send() {} } as never, 'Tester')!;
      // Garage Ramp 1 rises +z along x=72..74, z=127..131 (kerb wall on x=71 up to lv1 = 4.2 m):
      // survivor stands on lv1 deck west of the ramp top (tile 70.5, 131.2), walker on ramp slope (tile 72.5, 131.2, y=3.5).
      room.teleport(p, 141, 4.2, 262.4, 0);
      const z = room.spawn(ZT.WALKER, 145, 3.5, 262.4);
      let lifted = false;
      for (let i = 0; i < 4 / DT && p.hp === 100; i++) {
        room.tick(DT);
        if (z.st === ZSTATE.CLIMB && z.y > 3.5) lifted = true;
      }
      t.expect(
        lifted && z.y === p.gy && z.x < 144 && p.hp < 100,
        'climbed onto the deck and reached the survivor',
      );
    },
  }),
];
