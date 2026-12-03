// Leaper rework: deadstop (shove mid-pounce), double damage and skeet mid-pounce, loner knockdown vs a covered pounce.
import { scenario, type T } from './kit';
import { FEAT, LEAPER, ZSTATE } from '../../shared/constants';
import type { Zombie } from '../../server/types';

/** A Leaper 8 m ahead of the tester going only for them; waits until it is in the air. */
function pounce(t: T, near = 99): Zombie {
  const [z] = t.spawn('leaper ahead ahead=8 target=me');
  z.leapCd = 0; // spawned zombies start with a cooldown: pounce at once
  t.until(
    () => z.st === ZSTATE.LEAP && Math.hypot(z.x - t.me.x, z.z - t.me.z) < near,
    8,
    'the Leaper pounces',
  );
  return z;
}

export default [
  scenario({
    name: 'leaper-deadstop',
    about: 'A shove mid-pounce stuns the Leaper LEAPER.deadstopStun s and sends FEAT.DEADSTOP',
    run(t) {
      t.cmd('god on');
      t.cmd('tp arena');
      const z = pounce(t, 2.6);
      t.face(t.me, z.x, z.z);
      t.shove(t.me);
      t.ticks(1);
      const f = t.events('feat');
      t.expect(
        f.some((e) => e[1] === FEAT.DEADSTOP && e[2] === t.me.id && e[3] === z.id),
        'feat DEADSTOP (tester, leaper)',
      );
      t.eq(z.st, ZSTATE.STAGGER, 'staggered');
      const at = t.time;
      t.until(() => z.st !== ZSTATE.STAGGER, 3, 'it recovers');
      const down = t.time - at;
      t.log(`down ${down.toFixed(2)} s`);
      t.expect(
        Math.abs(down - LEAPER.deadstopStun) < 0.1,
        `stunned about ${LEAPER.deadstopStun} s`,
      );
      t.expect(!t.events('kd').length && !t.events('kb').length, 'the pounce never landed');
    },
  }),
  scenario({
    name: 'leaper-skeet',
    about: 'Mid-pounce a Leaper takes LEAPER.airMul x damage; killing it there sends FEAT.SKEET',
    run(t) {
      t.cmd('god on');
      t.cmd('tp arena');
      const [g] = t.spawn('leaper ahead ahead=8 frozen');
      g.hp = 1000;
      t.fire(t.me, g, { w: 'pistol' });
      t.ticks(1);
      const ground = 1000 - g.hp;
      t.cmd('clear zombies');
      const z = pounce(t);
      z.hp = 1000;
      t.fire(t.me, z, { w: 'pistol' });
      t.ticks(1);
      const air = 1000 - z.hp;
      t.log(`pistol: ${ground} on the ground, ${air} mid-pounce`);
      t.eq(air, ground * LEAPER.airMul, 'double damage in the air');
      t.cmd('clear zombies');
      const k = pounce(t);
      k.hp = 40; // under one doubled pistol round (52), over a plain one (26)
      t.fire(t.me, k, { w: 'pistol' });
      t.ticks(1);
      t.expect(!t.zombie(k.id), 'dead');
      t.expect(
        t.events('feat').some((e) => e[1] === FEAT.SKEET && e[2] === t.me.id && e[3] === k.id),
        'feat SKEET',
      );
    },
  }),
  scenario({
    name: 'leaper-loner-knockdown',
    about:
      'A pounce on a survivor with nobody within LEAPER.lonerR m knocks them flat LEAPER.lonerKd s (not a pin)',
    run(t) {
      t.cmd('god on');
      t.cmd('tp arena');
      pounce(t);
      t.until(() => t.events('kd').some((e) => e[1] === t.me.id), 8, 'the tester is knocked flat');
      t.eq(t.events('kd').find((e) => e[1] === t.me.id)![2], LEAPER.lonerKd, 'kd seconds');
      t.eq(t.me.pinned, 0, 'not pinned');
    },
  }),
  scenario({
    name: 'leaper-covered-pounce',
    about: 'With a teammate close by, the pounce only shoves (kb), no knockdown',
    run(t) {
      t.cmd('god on all');
      t.cmd('tp arena');
      t.cmd('bot add Buddy stand');
      pounce(t);
      t.until(() => t.events('kb').some((e) => e[1] === t.me.id), 8, 'the pounce lands');
      t.expect(!t.events('kd').length, 'no knockdown');
    },
  }),
];
