// Brute rework: bullets from behind deal BRUTE.backMul x; the debris throw (heave, lob, crash) hits a survivor who
// stands still and misses one who moves off after the throw.
import { scenario, type T } from './kit';
import { BRUTE, PLAYER, PSTATUS } from '../../shared/constants';
import type { Zombie } from '../../server/types';
import { TICK_HZ } from '../../shared/constants';

/** The tester on the arena stand, a Brute 24 m north at the bay's spawn spot, ready to throw. */
function thrower(t: T): Zombie {
  t.cmd('tp arena');
  const [z] = t.spawn('brute arena target=me');
  z.sp = 0;
  return z;
}
/** Walk the tester (vx, vz) m/s for one tick, as a client would report it. */
function walk(t: T, vx: number, vz: number): void {
  const p = t.me;
  t.room.onMessage(p, {
    t: 'p',
    x: p.x + vx / TICK_HZ,
    y: p.y,
    z: p.z + vz / TICK_HZ,
    ry: p.ry,
    rx: 0,
    w: p.w,
    a: 0,
  });
  t.ticks(1);
}

export default [
  scenario({
    name: 'brute-back-shots',
    about: `Rifle rounds into the Brute's back deal ${BRUTE.backMul} x what they do to its front`,
    run(t) {
      t.cmd('god on');
      t.cmd('tp arena');
      t.run(0.5);
      const [z] = t.spawn('brute ahead ahead=10 frozen');
      z.hp = 10000;
      t.fire(t.me, z);
      t.ticks(6);
      const front = 10000 - z.hp;
      // Round the back: 10 m on the far side of it.
      const dx = z.x - t.me.x,
        dz = z.z - t.me.z,
        d = Math.hypot(dx, dz);
      t.cmd(`tp ${(z.x + (dx / d) * 10).toFixed(2)},${(z.z + (dz / d) * 10).toFixed(2)}`);
      t.face(t.me, z.x, z.z);
      const hp = z.hp;
      t.fire(t.me, z);
      t.ticks(1);
      const back = hp - z.hp;
      t.log(`front ${front}, back ${back}`);
      t.expect(front > 0 && Math.abs(back - front * BRUTE.backMul) < 0.01, 'x1.75 from behind');
    },
  }),
  scenario({
    name: 'brute-debris-hit',
    about:
      'In sight 24 m away it heaves (1.2 s), lobs at a survivor standing still: 20 damage and a knockdown on landing',
    run(t) {
      const z = thrower(t);
      t.until(() => t.events('heave').length > 0, 2, 'heave');
      const h = t.events('heave')[0],
        at = t.time;
      t.eq(h[1], z.id, 'heave zid');
      t.eq(h[2], BRUTE.heave, 'heave seconds');
      t.until(() => t.events('debris').length > 0, BRUTE.heave + 0.2, 'debris');
      t.expect(Math.abs(t.time - at - BRUTE.heave) < 0.1, 'thrown after the heave');
      const [, zid, , y0, , x1, , z1, flight] = t.events('debris')[0] as number[];
      t.eq(zid, z.id, 'debris zid');
      t.expect(Math.hypot(x1 - t.me.x, z1 - t.me.z) < 0.2, 'aimed at where the tester stands');
      t.expect(y0 > z.y + 2, 'launched from its hands');
      t.log(`flight ${flight} s over ${Math.hypot(x1 - z.x, z1 - z.z).toFixed(1)} m`);
      const t0 = t.time;
      t.until(() => t.events('crash').length > 0, flight + 0.2, 'crash');
      t.expect(Math.abs(t.time - t0 - flight) < 0.1, 'lands after its flight');
      t.eq(t.events('crash')[0][4], BRUTE.debrisR, 'crash radius');
      t.ticks(1);
      t.expect(
        t.events('hurt').some((e) => e[1] === t.me.id && e[2] === BRUTE.debrisDmg),
        '20 damage',
      );
      t.expect(
        t.events('kd').some((e) => e[1] === t.me.id && e[2] === BRUTE.debrisKd),
        'knocked down',
      );
      t.expect(t.state().players[0].status & PSTATUS.KNOCKED, 'KNOCKED');
    },
  }),
  scenario({
    name: 'brute-debris-dodge',
    about:
      'Walking sideways through the heave and the flight: the throw leads by at most leadMax m and misses',
    run(t) {
      t.cmd('god on');
      thrower(t);
      t.until(() => t.events('heave').length > 0, 2, 'heave');
      let rel: { x: number; z: number } | null = null;
      for (let i = 0; i < 4 * TICK_HZ && !t.events('crash').length; i++) {
        walk(t, PLAYER.speed, 0);
        if (!rel && t.events('debris').length) rel = { x: t.me.x, z: t.me.z };
      }
      t.expect(rel && t.events('crash').length, 'thrown and landed');
      const [, , , , , x1, , z1] = t.events('debris')[0] as number[];
      const lead = Math.hypot(x1 - rel!.x, z1 - rel!.z);
      t.log(
        `lead ${lead.toFixed(2)} m; landed ${Math.hypot(x1 - t.me.x, z1 - t.me.z).toFixed(2)} m from the tester`,
      );
      t.expect(lead > 0.3 && lead <= BRUTE.leadMax + 0.3, 'a light lead');
      t.expect(!t.events('kd').some((e) => e[1] === t.me.id), 'dodged: no knockdown');
    },
  }),
];
