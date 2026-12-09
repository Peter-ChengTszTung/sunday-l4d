// Counting Sheep (server/bosses/sheep.ts, shared/bosses.ts SHEEP): solo/squad flock sizing,
// lit/unlit damage scaling across all HitInfo kinds, ascending lit cycling & last-sheep-stays-lit,
// patrol loop + bossSpots + hop hurdles + pounce knockdown, and enraged pursuit + charge + wall stun + bossOpens.
import { scenario, type T } from './kit';
import { BACT, BFX, SHEEP, auxAct, sheepLit, sheepNum } from '../../shared/bosses';
import { PSTATE, PSTATUS, ZSTATE, ZT, ZTYPES } from '../../shared/constants';
import type { Step } from '../../shared/level';
import type { Zombie } from '../../server/types';

const bfx = (t: T, fx: number, since = -1) =>
  t.sb.query('bfx', since).filter((r) => r.ev[2] === fx);

const hit = (
  t: T,
  z: Zombie,
  dmg: number,
  kind: 'bullet' | 'melee' | 'blast' | 'fire' = 'bullet',
) => t.room.damageZombie(z, dmg, t.me, false, { kind, sx: t.me.x, sz: t.me.z });

const flock = (t: T) => t.zombies(ZTYPES[ZT.SHEEP].id);
const findLit = (list: Zombie[]) => list.find((z) => sheepLit(z.aux));

export default [
  scenario({
    name: 'sheep-flock-sizing',
    about:
      'Root spawn makes SHEEP.soloCount (5) for 1 player and SHEEP.count (9) for 4 players, numbered 1..N with #1 lit',
    run(t) {
      t.cmd('god on');
      t.cmd('tp arena');
      t.cmd('trigger boss sheep arena');
      t.until(() => flock(t).length === SHEEP.soloCount, 2, 'solo flock of 5');
      const solo = flock(t);
      t.eq(solo.length, 5, 'solo count');
      t.eq(solo.map((z) => sheepNum(z.aux)).join(','), '1,2,3,4,5', 'solo numbers 1..5');
      t.eq(solo.filter((z) => sheepLit(z.aux)).length, 1, 'exactly one lit sheep');
      t.eq(sheepNum(findLit(solo)!.aux), 1, '#1 starts lit');
      for (const z of solo) t.eq(z.hp, t.room.hp(ZT.SHEEP), 'scaled hp per sheep');
      const cnt1 = bfx(t, BFX.SHEEP_COUNT);
      t.expect(
        cnt1.some((r) => r.ev[6] === 1 && r.ev[7] === SHEEP.soloCount),
        'initial SHEEP_COUNT (a=1, b=5)',
      );

      t.cmd('reset');
      t.cmd('god on');
      t.cmd('survivors 4');
      t.cmd('tp arena');
      t.cmd('trigger boss sheep arena');
      t.until(() => flock(t).length === SHEEP.count, 2, 'squad flock of 9');
      const squad = flock(t);
      t.eq(squad.length, 9, 'squad count');
      t.eq(squad.map((z) => sheepNum(z.aux)).join(','), '1,2,3,4,5,6,7,8,9', 'squad numbers 1..9');
      t.eq(squad.filter((z) => sheepLit(z.aux)).length, 1, 'only one lit in squad');
      t.eq(sheepNum(findLit(squad)!.aux), 1, '#1 starts lit in squad');
    },
  }),

  scenario({
    name: 'sheep-damage-scaling',
    about:
      'Lit sheep takes SHEEP.litMul (1.0x) and unlit takes SHEEP.unlitMul (0.1x) across bullet, melee, blast, and fire',
    run(t) {
      t.cmd('god on');
      t.cmd('tp arena');
      t.spawn('sheep arena frozen');
      t.until(() => flock(t).length === SHEEP.soloCount, 2, 'frozen flock');
      const list = flock(t);
      const lit = findLit(list)!;
      const dim = list.find((z) => !sheepLit(z.aux))!;
      t.expect(lit && dim, 'both lit and unlit present');

      for (const kind of ['bullet', 'melee', 'blast', 'fire'] as const) {
        const l0 = lit.hp;
        hit(t, lit, 100, kind);
        t.eq(l0 - lit.hp, 100 * SHEEP.litMul, `lit ${kind} x${SHEEP.litMul}`);

        const d0 = dim.hp;
        hit(t, dim, 100, kind);
        t.eq(d0 - dim.hp, 100 * SHEEP.unlitMul, `unlit ${kind} x${SHEEP.unlitMul}`);
      }
      t.ticks(1);
      const hits = bfx(t, BFX.SHEEP_HIT);
      t.expect(
        hits.some((r) => r.ev[1] === lit.id && r.ev[6] === t.me.id && r.ev[7] === 1),
        'SHEEP_HIT on lit has b=1',
      );
      t.expect(
        hits.some((r) => r.ev[1] === dim.id && r.ev[6] === t.me.id && r.ev[7] === 0),
        'SHEEP_HIT on unlit has b=0',
      );
    },
  }),

  scenario({
    name: 'sheep-lit-cycling-and-kills',
    about:
      'Lit cycles ascending on timer (8s, 6s enraged) and on lit kill; unlit kill does not advance litNum; last sheep stays lit; bossOpens unlocks on clear',
    run(t) {
      t.cmd('god on');
      const step = (t.room as unknown as { def: { steps: Step[] } }).def.steps[0];
      const keep = { ...step };
      try {
        Object.assign(step, {
          boss: 'sheep',
          bossAt: { x: 29, y: 0, z: 25 },
          bossSpots: [
            { x: 25, y: 0, z: 21 },
            { x: 33, y: 0, z: 21 },
            { x: 33, y: 0, z: 29 },
            { x: 25, y: 0, z: 29 },
          ],
          bossOpens: [0],
        });
        t.room.runStep({});
        t.cmd('tp arena');
        t.until(() => flock(t).length === SHEEP.soloCount, 2, 'flock spawned');
        t.eq(t.room.doors & 1, 0, 'bossOpens door locked while flock lives');

        // 1. Timer rotation: #1 -> #2 after SHEEP.litTime (8.0 s).
        t.eq(sheepNum(findLit(flock(t))!.aux), 1, 'starts at #1');
        t.run(SHEEP.litTime - 0.3);
        t.eq(sheepNum(findLit(flock(t))!.aux), 1, 'still #1 just before litTime');
        t.run(0.5);
        t.eq(sheepNum(findLit(flock(t))!.aux), 2, 'cycled to #2 after litTime');

        // 2. Killing an unlit sheep (#3) does NOT advance litNum (stays #2).
        const s3 = flock(t).find((z) => sheepNum(z.aux) === 3)!;
        const countBefore = bfx(t, BFX.SHEEP_COUNT).length;
        hit(t, s3, 1e6, 'bullet');
        t.ticks(1);
        t.eq(flock(t).length, 4, '4 sheep remain');
        t.eq(sheepNum(findLit(flock(t))!.aux), 2, 'killing unlit #3 kept lit at #2');
        t.eq(bfx(t, BFX.SHEEP_COUNT).length, countBefore, 'no SHEEP_COUNT on unlit kill');

        // 3. Killing the lit sheep (#2) advances ascending to #4 (skipping dead #3) and triggers enrage (3 left).
        const s2 = findLit(flock(t))!;
        hit(t, s2, 1e6, 'bullet');
        t.ticks(1);
        t.eq(flock(t).length, 3, '3 sheep remain (enraged)');
        t.eq(sheepNum(findLit(flock(t))!.aux), 4, 'lit jumped ascending #2 -> #4');
        t.expect(
          bfx(t, BFX.SHEEP_COUNT).some((r) => r.ev[6] === 4 && r.ev[7] === 3),
          'SHEEP_COUNT emitted for #4, 3 left',
        );

        // 4. Enraged lit timer is SHEEP.enragedLitTime (6.0 s): #4 -> #5 -> #1.
        t.run(SHEEP.enragedLitTime + 0.15);
        t.eq(sheepNum(findLit(flock(t))!.aux), 5, 'enraged cycle #4 -> #5 in 6 s');
        t.run(SHEEP.enragedLitTime + 0.15);
        t.eq(sheepNum(findLit(flock(t))!.aux), 1, 'enraged cycle wraps #5 -> #1');

        // 5. Kill down to 1 sheep (#5 alone); last living sheep stays lit past litTime.
        hit(t, findLit(flock(t))!, 1e6, 'bullet'); // kills #1 -> #4 lit
        t.ticks(1);
        hit(t, findLit(flock(t))!, 1e6, 'bullet'); // kills #4 -> #5 lit
        t.ticks(1);
        t.eq(flock(t).length, 1, '1 sheep left');
        t.eq(sheepNum(findLit(flock(t))!.aux), 5, 'last sheep #5 lit');
        t.run(SHEEP.litTime + 1);
        t.eq(sheepNum(findLit(flock(t))!.aux), 5, 'last sheep stays lit');

        // 6. Kill the last sheep -> feed msg + bossOpens door opens.
        hit(t, flock(t)[0], 1e6, 'bullet');
        t.ticks(2);
        t.eq(flock(t).length, 0, 'all sheep dead');
        t.expect(
          t.events('msg').some((e) => String(e[1]).includes('Counting Sheep are down')),
          'clear feed line',
        );
        t.expect((t.room.doors & 1) === 1, 'bossOpens door unlocked');
      } finally {
        for (const k of Object.keys(step) as (keyof Step)[]) if (!(k in keep)) delete step[k];
        Object.assign(step, keep);
      }
    },
  }),

  scenario({
    name: 'sheep-patrol-hop-and-pounce',
    about:
      'Patrolling flock synthesizes ring without bossSpots, hops hurdles (BFX.SHEEP_HOP), and pounces (ZSTATE.LEAP) for pounceDmg + non-pin knockdown',
    run(t) {
      t.cmd('tp arena');
      t.cmd('trigger boss sheep arena');
      t.until(() => flock(t).length === SHEEP.soloCount, 2, 'flock spawned');
      t.me.hp = 100;

      // Stand inside the ring so sheep pounce while patrolling.
      const ringAt = t.spot('arena');
      t.cmd(`tp ${ringAt.x},${ringAt.z}`);

      t.until(() => bfx(t, BFX.SHEEP_HOP).length >= 3, 6, 'patrol/pounce emits BFX.SHEEP_HOP');
      t.until(
        () =>
          bfx(t, BFX.SHEEP_WINDUP).some((r) => r.ev[7] === 0) &&
          flock(t).some((z) => z.st === ZSTATE.LEAP),
        6,
        'pounce windup (b=0) and ZSTATE.LEAP',
      );
      t.until(
        () =>
          t.sb.query('kd').some((r) => r.ev[1] === t.me.id && (r.ev[2] as number) > 0) &&
          t.me.hp < 100,
        6,
        'pounce lands damage + knockdown',
      );
      t.eq(t.me.pinned, 0, 'pounce knockdown is NOT a pin');
      t.expect(t.me.st === PSTATE.ALIVE, 'survivor stays standing/knocked, not pinned');
      t.expect(
        t.room.statusOf(t.me) & PSTATUS.KNOCKED || t.me.kdT >= 0,
        'knockdown applied cleanly',
      );
    },
  }),

  scenario({
    name: 'sheep-enrage-charge-wall-and-swat',
    about:
      'At <=3 remaining, sheep enrage into faster pursuit, straight-line ZSTATE.CHARGE with wall stun/recover, and close swat',
    run(t) {
      t.cmd('god on');
      t.cmd('tp corridor');
      t.cmd('trigger boss sheep corridor');
      t.until(() => flock(t).length === SHEEP.soloCount, 2, 'flock spawned in corridor');

      // Kill #1 and #2 to trigger enrage (3 remaining).
      hit(
        t,
        flock(t).find((z) => sheepNum(z.aux) === 1)!,
        1e6,
        'bullet',
      );
      t.ticks(1);
      hit(
        t,
        flock(t).find((z) => sheepNum(z.aux) === 2)!,
        1e6,
        'bullet',
      );
      t.ticks(1);
      t.eq(flock(t).length, 3, '3 sheep remain (enraged)');

      // Stand right in front of the corridor's north wall (z=6) so a south-to-north charge slams it when we sidestep.
      t.cmd('tp 69,8');
      t.until(
        () => bfx(t, BFX.SHEEP_WINDUP).some((r) => r.ev[7] === 1),
        6,
        'enraged charge windup (b=1)',
      );
      let charger: Zombie | undefined;
      t.until(
        () => {
          charger = flock(t).find(
            (z) => z.st === ZSTATE.CHARGE || auxAct(z.aux) === BACT.sheep.CHARGE,
          );
          return !!charger;
        },
        2,
        'enraged ZSTATE.CHARGE',
      );

      // Sidestep out of the charge line so it slams into the north wall at z=6.
      t.cmd('tp 76,18');
      t.until(
        () =>
          charger!.st === ZSTATE.STAGGER &&
          charger!.stun > 0 &&
          auxAct(charger!.aux) === BACT.sheep.RECOVER,
        1.5,
        'wall stun/recover on missed charge',
      );

      // Stand in the open for the next charge to hit and knock down.
      t.until(
        () =>
          t.sb
            .query('kd')
            .some((r) => r.ev[1] === t.me.id && (r.ev[2] as number) >= SHEEP.chargeKd - 0.05),
        8,
        'enraged charge knockdown',
      );

      // Also verify close-range swat when standing beside an enraged sheep.
      t.until(() => t.me.kdT <= 0, 2, 'back on feet');
      const killer = flock(t)[0];
      const kbBefore = t.events('kb').filter((e) => e[1] === t.me.id).length;
      t.cmd(`tp ${killer.x + 0.8},${killer.z}`);
      t.until(
        () =>
          killer.st === ZSTATE.ATTACK ||
          t.events('kb').filter((e) => e[1] === t.me.id).length > kbBefore,
        4,
        'close swat attack/kb',
      );
    },
  }),
];
