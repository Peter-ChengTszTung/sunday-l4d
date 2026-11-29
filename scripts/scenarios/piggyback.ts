// Piggyback rework: the victim's movement keys ('p' mv) slow or speed its steering; it steers toward goo or fire nearby.
import { scenario, type T } from './kit';
import { PIGGY } from '../../shared/constants';
import type { Zombie } from '../../server/types';

/** The tester ridden in the arena, a teammate 4 m south so it steers them north (-z). */
function ridden(t: T): Zombie {
  t.cmd('god on all');
  t.cmd('tp arena');
  t.cmd('bot add Mate stand');
  t.cmd(`tp ${t.me.x},${t.me.z + 4} Mate`);
  const [z] = t.spawn('piggyback ahead ahead=3 target=me');
  t.room.grab(z, t.me);
  t.ticks(1);
  return z;
}
/** The way the tester's keys push while held. */
function keys(t: T, mx: number, mz: number): void {
  const p = t.me;
  t.room.onMessage(p, { t: 'p', x: p.x, y: p.y, z: p.z, ry: p.ry, rx: 0, w: p.w, a: 0, mv: [mx, mz] });
}
/** Ground speed of the tester over `secs`. */
function speed(t: T, secs: number): number {
  const x = t.me.x, z = t.me.z;
  t.run(secs);
  return Math.hypot(t.me.x - x, t.me.z - z) / secs;
}

export default [
  scenario({
    name: 'piggyback-resist',
    about: `Pushing against the rider: ${PIGGY.against} m/s; with it: ${PIGGY.along} m/s; hands off: ${PIGGY.steer} m/s`,
    run(t) {
      const z = ridden(t);
      const free = speed(t, 0.5);
      keys(t, 0, 1); // south, against the steer north
      const against = speed(t, 0.5);
      keys(t, 0, -1);
      const along = speed(t, 0.5);
      t.log(`hands off ${free.toFixed(2)}, against ${against.toFixed(2)}, along ${along.toFixed(2)} m/s`);
      t.eq(t.me.pinned, z.id, 'still ridden');
      t.expect(Math.abs(free - PIGGY.steer) < 0.1, 'hands off');
      t.expect(Math.abs(against - PIGGY.against) < 0.1, 'against');
      t.expect(Math.abs(along - PIGGY.along) < 0.1, 'along');
    },
  }),
  scenario({
    name: 'piggyback-steer-goo',
    about: 'With goo 4 m to the east (inside PIGGY.lureR), the rider steers its victim into it rather than straight north',
    run(t) {
      t.cmd('tp arena');
      const x0 = t.me.x, z0 = t.me.z;
      t.cmd(`hazard goo ${x0 + 5},${z0} r=1.5`);
      ridden(t);
      t.run(1.2);
      const dx = t.me.x - x0, dz = t.me.z - z0;
      t.log(`moved (${dx.toFixed(2)}, ${dz.toFixed(2)})`);
      t.expect(dx > 2 && dx > -dz, 'mostly east, toward the goo');
    },
  }),
];
