// Charger rework: leveled by a shove or a swing mid-rush (FEAT.LEVELED, CHARGER.levelStun, x3 melee), and bowling
// teammates near the rush's line.
import { scenario, type T } from './kit';
import { CHARGER, FEAT, WEAPONS, ZSTATE } from '../../shared/constants';
import type { Zombie } from '../../server/types';

/** A Charger rushing the tester in the corridor, `near` m from them. */
function rush(t: T, near: number): Zombie {
  t.cmd('tp corridor');
  const [z] = t.spawn('charger corridor target=me');
  t.until(
    () => z.st === ZSTATE.CHARGE && Math.hypot(z.x - t.me.x, z.z - t.me.z) < near,
    15,
    'the Charger rushes',
  );
  t.face(t.me, z.x, z.z);
  return z;
}

export default [
  scenario({
    name: 'charger-leveled-shove',
    about:
      'A shove that meets a rushing Charger levels it: FEAT.LEVELED, CHARGER.levelStun s down, no pin',
    run(t) {
      t.cmd('god on');
      const z = rush(t, 2.8);
      t.shove(t.me);
      t.ticks(1);
      t.expect(
        t.events('feat').some((e) => e[1] === FEAT.LEVELED && e[2] === t.me.id && e[3] === z.id),
        'feat LEVELED',
      );
      t.eq(z.st, ZSTATE.STAGGER, 'staggered');
      const at = t.time;
      t.until(() => z.st !== ZSTATE.STAGGER, 4, 'it gets up');
      t.log(`down ${(t.time - at).toFixed(2)} s`);
      t.expect(
        Math.abs(t.time - at - CHARGER.levelStun) < 0.1,
        `down about ${CHARGER.levelStun} s`,
      );
      t.eq(t.me.pinned, 0, 'not pinned');
    },
  }),
  scenario({
    name: 'charger-leveled-melee',
    about: 'A bat swing into a rushing Charger deals CHARGER.levelMelee x and levels it',
    run(t) {
      t.cmd('god on');
      t.cmd('give bat');
      const z = rush(t, 3.2);
      const hp = z.hp;
      t.fire(t.me, z, { w: 'bat', hits: 1 });
      t.ticks(1);
      const bat = WEAPONS.find((w) => w.id === 'bat')!.dmg;
      t.eq(hp - z.hp, bat * CHARGER.levelMelee, 'triple swing damage');
      t.expect(
        t.events('feat').some((e) => e[1] === FEAT.LEVELED),
        'feat LEVELED',
      );
      t.eq(z.st, ZSTATE.STAGGER, 'staggered');
    },
  }),
  scenario({
    name: 'charger-bowling',
    about:
      'A rush that pins the tester bowls a teammate beside them aside: CHARGER.bowlDmg and a bowlKnock shove',
    run(t) {
      t.cmd('god on');
      t.cmd('tp corridor');
      const bot = t.cmd('bot add Buddy stand');
      t.cmd(`tp ${(t.me.x + 0.9).toFixed(2)},${t.me.z.toFixed(2)} Buddy`);
      const [z] = t.spawn('charger corridor target=me');
      t.until(() => t.me.pinned === z.id, 15, 'the tester is pinned');
      const hurt = t.events('hurt').filter((e) => e[1] === bot.id);
      t.eq(hurt.length, 1, 'the teammate is hit once');
      t.eq(hurt[0][2], CHARGER.bowlDmg, 'bowl damage');
      const kb = t.events('kb').find((e) => e[1] === bot.id);
      t.expect(kb, 'the teammate is knocked aside');
      const v = Math.hypot(kb![2] as number, kb![3] as number);
      t.expect(Math.abs(v - CHARGER.bowlKnock) < 0.05, `knockback ${v.toFixed(2)} m/s`);
      // Aside: mostly across the rush (+x side, where the teammate stands).
      t.expect((kb![2] as number) > 5, 'pushed out to its own side');
      t.eq(t.player('Buddy').pinned, 0, 'only one victim');
    },
  }),
];
