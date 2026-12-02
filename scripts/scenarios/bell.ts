// Bell Ringer (server/bosses/bell.ts) in the low-cover bay: the slam ring hits in the open, misses a jumper and
// someone behind a knee wall, every third slam calls a mini-horde, the clapper counts only while raised, and a jam
// stops the slam.
import { scenario, type T } from './kit';
import { BACT, BELL, BFX, BPART, auxAct } from '../../shared/bosses';
import type { Zombie } from '../../server/types';

// Metres in the cover bay (shared/testroom.ts): the knee wall tiles x 75-76, z 21 span x 150-154, z 42-44.
const BELL_AT = '152,36';
const OPEN_A = '160,47'; // clear knee-height line to the bell
const OPEN_B = '146,46'; // clear too, on the other side
const COVER = '152,47'; // straight behind the knee wall

const bfx = (t: T, fx: number, since = -1) =>
  t.sb.query('bfx', since).filter((r) => r.ev[2] === fx);
const kdOf = (t: T, pid: number, since: number) =>
  t.sb.query('kd', since).filter((r) => r.ev[1] === pid && (r.ev[2] as number) > 0);

/** Spawn the bell, wait for its raise, put it back on BELL_AT (it walked) and return it with the raise time. */
function raised(t: T): { bell: Zombie; at: number } {
  const [bell] = t.spawn(`bell ${BELL_AT}`);
  const home = { x: bell.x, z: bell.z };
  t.until(() => bfx(t, BFX.BELL_RAISE).length > 0, BELL.first + 3, 'the bell goes up');
  bell.x = home.x;
  bell.z = home.z;
  return { bell, at: t.time };
}

export default [
  scenario({
    name: 'bell-ring-open',
    about: 'The slam ring knocks down a survivor in the open, once',
    run(t) {
      t.cmd('god on');
      t.cmd(`tp ${OPEN_A}`);
      const { at } = raised(t);
      t.eq(auxAct(t.zombies('bell')[0].aux), BACT.bell.RAISE, 'aux RAISE during the telegraph');
      t.until(() => bfx(t, BFX.BELL_SLAM).length > 0, BELL.raise + 0.2, 'the slam');
      t.expect(t.time - at >= BELL.raise - 0.05, 'slam after the full telegraph');
      t.run(2);
      t.eq(kdOf(t, t.me.id, at).length, 1, 'knocked down once in the open');
    },
  }),
  scenario({
    name: 'bell-ring-jump',
    about:
      'A survivor in the air when the front reaches them is not hit; one beside them on the floor is',
    run(t) {
      t.cmd('god on');
      t.cmd(`tp ${OPEN_B}`);
      t.cmd('bot add Floor stand');
      t.cmd(`tp ${OPEN_A} Floor`);
      t.cmd('god on Floor');
      const bot = t.player('Floor');
      const { at } = raised(t);
      // Hold the tester 0.8 m up (a jump) from the raise until the ring has gone past.
      const end = at + BELL.raise + BELL.ringMax / BELL.ringSpeed + 0.3;
      t.until(
        () => {
          t.me.y = t.me.gy + 0.8;
          return t.time >= end;
        },
        end - t.time + 1,
        'the ring passes',
      );
      t.eq(kdOf(t, t.me.id, at).length, 0, 'jumper not knocked down');
      t.eq(kdOf(t, bot.id, at).length, 1, 'the one on the floor is');
    },
  }),
  scenario({
    name: 'bell-ring-cover',
    about: 'Behind the low-cover bay knee wall the ring misses; a bot in the open is knocked down',
    run(t) {
      t.cmd('god on');
      t.cmd(`tp ${COVER}`);
      t.cmd('bot add Open stand');
      t.cmd(`tp ${OPEN_A} Open`);
      t.cmd('god on Open');
      const bot = t.player('Open');
      const { at } = raised(t);
      t.until(() => bfx(t, BFX.BELL_SLAM).length > 0, BELL.raise + 0.2, 'the slam');
      t.run(BELL.ringMax / BELL.ringSpeed + 0.3);
      t.eq(kdOf(t, t.me.id, at).length, 0, 'behind the knee wall: not knocked down');
      t.eq(kdOf(t, bot.id, at).length, 1, 'in the open: knocked down');
    },
  }),
  scenario({
    name: 'bell-third-slam-summons',
    about: 'Every third slam calls a mini-horde (BFX.SUMMON), not the first two',
    run(t) {
      t.cmd('god on');
      t.cmd(`tp ${OPEN_A}`);
      t.spawn(`bell ${BELL_AT}`);
      t.until(
        () => bfx(t, BFX.BELL_SLAM).length >= 2,
        BELL.first + 2 * BELL.every + 2,
        'two slams',
      );
      t.eq(bfx(t, BFX.SUMMON).length, 0, 'no summon on slams 1-2');
      t.until(() => bfx(t, BFX.BELL_SLAM).length >= 3, BELL.every + 1, 'the third slam');
      const s = bfx(t, BFX.SUMMON),
        slam3 = bfx(t, BFX.BELL_SLAM)[2];
      t.eq(s.length, 1, 'one summon');
      t.eq(s[0].k, slam3.k, 'on the third slam');
      t.until(
        () => t.zombies().some((z) => z.type !== t.zombies('bell')[0].type),
        8,
        'walkers arrive',
      );
    },
  }),
  scenario({
    name: 'bell-summon-count',
    about:
      'The third slam calls exactly BELL.summonSize commons (Normal), whatever mix of walkers and uncommons',
    run(t) {
      t.cmd('god on');
      t.cmd(`tp ${OPEN_A}`);
      const [bell] = t.spawn(`bell ${BELL_AT}`);
      t.until(
        () => bfx(t, BFX.BELL_SLAM).length >= 3,
        BELL.first + 3 * BELL.every + 2,
        'the third slam',
      );
      // Every common that shows up in the next 10 s (before the sixth slam's summon), by id.
      const ids = new Set<number>();
      for (let i = 0; i < 300; i++) {
        t.ticks(1);
        for (const z of t.room.zombies.values()) if (z !== bell) ids.add(z.id);
      }
      t.eq(bfx(t, BFX.SUMMON).length, 1, 'one summon so far');
      t.eq(bfx(t, BFX.SUMMON)[0].ev[6], BELL.summonSize, 'SUMMON a = BELL.summonSize');
      t.eq(ids.size, BELL.summonSize, 'commons that came');
    },
  }),
  scenario({
    name: 'bell-clapper-raised-only',
    about:
      'A clapper claim before the raise is a body hit; during the raise it is x3 with CLAPPER_HIT',
    run(t) {
      t.cmd('god on');
      t.cmd(`tp ${OPEN_A}`);
      const [bell] = t.spawn(`bell ${BELL_AT}`);
      t.run(0.5);
      t.cmd(`tp ${OPEN_A}`);
      let h0 = bell.hp;
      t.fire(t.me, bell, { part: BPART.CLAPPER, hits: 1 });
      t.ticks(1);
      const body = h0 - bell.hp;
      t.expect(body > 0, 'the shot landed');
      t.eq(bfx(t, BFX.CLAPPER_HIT).length, 0, 'no clapper hit while lowered');
      t.until(() => auxAct(bell.aux) === BACT.bell.RAISE, BELL.first + 3, 'raised');
      t.run(0.3);
      h0 = bell.hp;
      t.fire(t.me, bell, { part: BPART.CLAPPER, hits: 1 });
      t.ticks(1);
      const clap = h0 - bell.hp,
        ratio = clap / body;
      t.eq(bfx(t, BFX.CLAPPER_HIT).length, 1, 'CLAPPER_HIT while raised');
      t.expect(
        ratio > BELL.clapperMul - 0.4 && ratio < BELL.clapperMul + 0.4,
        `clapper x${ratio.toFixed(2)} of a body hit`,
      );
    },
  }),
  scenario({
    name: 'bell-jam-stops-slam',
    about:
      'BELL.jamDmg on the clapper during a raise jams the bell: no slam or summon for BELL.jamTime, then it slams again',
    run(t) {
      t.cmd('god on');
      t.cmd(`tp ${OPEN_A}`);
      const { bell, at } = raised(t);
      t.room.damageZombie(bell, BELL.jamDmg / BELL.clapperMul / 2, t.me, false, {
        kind: 'bullet',
        part: BPART.CLAPPER,
      });
      t.ticks(1); // events made between steps are recorded with the next one
      t.eq(bfx(t, BFX.BELL_JAM).length, 0, 'half way: not jammed');
      t.eq(bfx(t, BFX.CLAPPER_HIT).length, 1, 'CLAPPER_HIT');
      t.room.damageZombie(bell, BELL.jamDmg / BELL.clapperMul / 2, t.me, false, {
        kind: 'bullet',
        part: BPART.CLAPPER,
      });
      t.ticks(1);
      const jam = bfx(t, BFX.BELL_JAM);
      t.eq(jam.length, 1, 'BELL_JAM');
      t.eq(jam[0].ev[6], BELL.jamTime, 'jam seconds');
      t.eq(auxAct(bell.aux), BACT.bell.JAMMED, 'aux JAMMED');
      t.run(BELL.jamTime - 0.2);
      t.eq(bfx(t, BFX.BELL_SLAM, at).length, 0, 'no slam while jammed');
      t.eq(kdOf(t, t.me.id, at).length, 0, 'nobody knocked down');
      t.until(() => bfx(t, BFX.BELL_UNJAM).length > 0, 1, 'unjammed');
      t.until(
        () => bfx(t, BFX.BELL_SLAM).length > 0,
        BELL.every + 1,
        'it slams again after the jam',
      );
    },
  }),
];
