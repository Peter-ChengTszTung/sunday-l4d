// Traps and burst rooms in the trap row and the burst corridor.
import { scenario } from './kit';
import { TRAP_ST } from '../../shared/constants';
import { TEST_BURSTS, TEST_TRAPS } from '../../shared/testroom';

export default [
  scenario({
    name: 'trap-car-shot',
    about: 'Shooting an alarm car sets it ringing and calls a horde',
    run(t) {
      t.cmd('god on');
      t.cmd('tp traps');
      const car = t.room.L.def.traps[TEST_TRAPS.car[0]];
      // Where a client's bullet would stop: on the car's side, along the line from the eye to its middle.
      const L = t.room.L,
        ex = t.me.x,
        ey = t.me.gy + 1.2,
        ez = t.me.z,
        dx = car.x - ex,
        dy = car.y + 0.8 - ey,
        dz = car.z - ez,
        d = Math.hypot(dx, dy, dz);
      const hit = L.ray(ex, ey, ez, dx / d, dy / d, dz / d, d, t.room.doors);
      t.fireAt(t.me, ex + (dx / d) * hit, ey + (dy / d) * hit, ez + (dz / d) * hit);
      t.ticks(1);
      t.eq(t.room.traps.states()[car.id], TRAP_ST.RING, 'car state');
      t.expect(
        t.events('trap').some((e) => e[1] === car.id && e[2] === TRAP_ST.RING && e[3] === t.me.id),
        'trap event by the tester',
      );
      t.expect(t.events('horde').length === 1, 'a horde is called');
      t.until(() => t.zombies().length > 0, 20, 'the car horde arrives');
    },
  }),
  scenario({
    name: 'trap-nightlight',
    about: "Standing in a nightlight's cone makes it chirp, then play",
    run(t) {
      t.cmd('god on');
      const tr = t.room.L.def.traps[TEST_TRAPS.light[0]];
      t.cmd(`tp ${tr.x + tr.fx * 3},${tr.z + tr.fz * 3}`);
      t.until(() => t.room.traps.states()[tr.id] === TRAP_ST.WARN, 1, 'the nightlight chirps');
      t.until(() => t.room.traps.states()[tr.id] === TRAP_ST.RING, 2, 'the nightlight plays');
    },
  }),
  scenario({
    name: 'burst-fuse',
    about: 'An armed fuse room bursts once the tester comes near its door: door open, zombies out',
    run(t) {
      t.cmd('god on');
      const id = TEST_BURSTS.fuse,
        br = t.room.L.def.bursts[id],
        d = t.room.L.def.doors[br.door];
      t.cmd('tp burst');
      t.run(1);
      t.expect(!t.events('burst').length, 'nothing bursts by itself (all duds)');
      t.cmd(`trigger burst ${id} mode=fuse`);
      t.cmd(`tp ${(d.x1 + 1) * 2 + 2.5},${d.z0 + d.z1 + 1}`);
      t.until(() => t.events('burst').length > 0, 3, 'the room bursts');
      t.expect(t.room.doors & (1 << br.door), 'its door is open');
      const fired = t.room.bursts.fired[0];
      t.expect(fired?.id === id && fired.zombies.length > 0, 'zombies came out');
      t.log(`${fired.zombies.length} zombies`);
    },
  }),
];
