// Night Nurse (server/bosses/nurse.ts): tucking dead commons back in, IV bags slowing then stopping that and
// enraging her, and the sheet throw cleared by a teammate's shove.
import { scenario, type T } from './kit';
import { PSTATE, PSTATUS, ZSTATE, ZTYPES } from '../../shared/constants';
import { BACT, BFLAG, BFX, BPART, NURSE, auxAct, auxFlags } from '../../shared/bosses';
import type { Zombie } from '../../server/types';

const bfx = (t: T, fx: number) => t.events('bfx').filter((e) => e[2] === fx);

/** A frozen walker `off` m from the Nurse (east), killed by the tester: a fresh corpse. */
function corpse(t: T, n: Zombie, off = 4): void {
  const [w] = t.spawn(`walker ${(n.x + off).toFixed(2)},${n.z.toFixed(2)} frozen`);
  t.room.damageZombie(w, 999, t.me, false);
}

/** The Nurse in the arena, going only for the tester, held still so distances stay put (her tick still runs). */
function nurseInArena(t: T): Zombie {
  t.cmd('god on all');
  t.cmd('tp arena');
  const [n] = t.spawn('nurse arena target=me');
  n.speed = 0; // stands where she spawned: these scenarios are about her abilities, not her chase
  (n.bs as { sheetCd: number }).sheetCd = 1e9; // no sheets here
  return n;
}

/** Pop IV bag i with rifle body hits on it; returns the shots it took. */
function popBag(t: T, n: Zombie, i: number): number {
  let shots = 0;
  const bit = BFLAG.NURSE_BAG0 << i;
  while (!(auxFlags(n.aux) & bit) && shots < 20) {
    t.fire(t.me, n, { part: BPART.BAG0 + i });
    t.ticks(4);
    shots++;
  }
  t.expect(auxFlags(n.aux) & bit, `bag ${i} popped`);
  return shots;
}

/** Run until tuck number `k + 1` begins, keeping a fresh body waiting (older than NURSE.corpseAge are left alone). */
function nextTuck(t: T, n: Zombie, k: number, max = 15): void {
  const t0 = t.time;
  while (bfx(t, BFX.TUCK).length <= k) {
    if (t.time - t0 > max) t.fail(`no tuck within ${max} s`);
    if (!t.room.corpses().some((c) => t.time - c.t < 3)) corpse(t, n);
    t.ticks(1);
  }
}

/** Seconds from one tuck's rise to the next tuck, with bodies always waiting. */
function tuckGap(t: T, n: Zombie): number {
  t.until(() => auxAct(n.aux) === BACT.nurse.IDLE, NURSE.riseDelay + 0.2, 'any beam to finish');
  const k = bfx(t, BFX.TUCK).length;
  nextTuck(t, n, k);
  t.until(() => auxAct(n.aux) === BACT.nurse.IDLE, NURSE.riseDelay + 0.2, 'the rise');
  const t0 = t.time;
  nextTuck(t, n, k + 1);
  return t.time - t0;
}

export default [
  scenario({
    name: 'nurse-tuck-revive',
    about:
      'A common killed within 10 m is beamed (TUCK) and stands back up 1.5 s later (TUCK_RISE)',
    run(t) {
      const n = nurseInArena(t);
      corpse(t, n);
      const walkers = () => t.zombies('walker').length;
      t.eq(walkers(), 0, 'the walker is dead');
      t.until(() => bfx(t, BFX.TUCK).length > 0, NURSE.firstTuck + 0.5, 'TUCK');
      const tuck = bfx(t, BFX.TUCK)[0],
        at = t.time;
      t.eq(tuck[6], NURSE.riseDelay, 'TUCK a = rise delay');
      t.eq(auxAct(n.aux), BACT.nurse.TUCK, 'act TUCK');
      t.until(() => bfx(t, BFX.TUCK_RISE).length > 0, NURSE.riseDelay + 0.2, 'TUCK_RISE');
      t.expect(Math.abs(t.time - at - NURSE.riseDelay) < 0.1, 'rises after riseDelay');
      const rise = bfx(t, BFX.TUCK_RISE)[0];
      const back = t.zombie(rise[6] as number);
      t.expect(
        back && ZTYPES[back.type].id === 'walker',
        'the walker is back (TUCK_RISE a = its id)',
      );
      // Too far: a corpse 14 m away is left alone.
      t.room.damageZombie(back!, 999, t.me, false);
      t.room.corpses(); // (prune)
      for (const c of [...t.room.corpses()]) t.room.takeCorpse(c);
      corpse(t, n, 14);
      t.run(NURSE.tuckEvery[0] + 1);
      t.eq(bfx(t, BFX.TUCK).length, 1, 'no tuck beyond tuckRange');
    },
  }),
  scenario({
    name: 'nurse-bags-enrage',
    about:
      'Each popped IV bag slows her tucks (5 -> 7.5 -> 11 s); all three: no tucks, enraged (faster, 30 melee)',
    run(t) {
      const n = nurseInArena(t);
      const hp0 = n.hp;
      const g0 = tuckGap(t, n);
      t.log(`0 bags popped: ${g0.toFixed(2)} s between tucks`);
      t.expect(Math.abs(g0 - NURSE.tuckEvery[0]) < 0.15, 'tucks every tuckEvery[0] s');
      const shots = popBag(t, n, 0);
      const pop = bfx(t, BFX.BAG_POP)[0];
      t.expect(pop[6] === 0 && pop[7] === 2, 'BAG_POP a = bag 0, b = 2 left');
      t.eq(n.hp, hp0, 'a bag hit takes nothing off her health');
      const g1 = tuckGap(t, n);
      t.log(`1 bag popped (${shots} rifle shots): ${g1.toFixed(2)} s`);
      t.expect(Math.abs(g1 - NURSE.tuckEvery[1]) < 0.15, 'slower with one bag gone');
      popBag(t, n, 1);
      const g2 = tuckGap(t, n);
      t.log(`2 bags popped: ${g2.toFixed(2)} s`);
      t.expect(Math.abs(g2 - NURSE.tuckEvery[2]) < 0.15, 'slower again with two gone');
      popBag(t, n, 2);
      t.expect(bfx(t, BFX.ENRAGE).length === 1, 'ENRAGE');
      t.expect(auxFlags(n.aux) & BFLAG.NURSE_ENRAGED, 'aux ENRAGED');
      t.eq(n.speed, ZTYPES[n.type].speed * NURSE.enragedSpeed, 'faster');
      const k = bfx(t, BFX.TUCK).length;
      corpse(t, n);
      t.run(NURSE.tuckEvery[2] + 2);
      t.eq(bfx(t, BFX.TUCK).length, k, 'no more tucks');
      // Her swing now: let her reach the tester, god off.
      for (const w of t.zombies('walker')) t.room.remove(w); // her patients' bites would muddle the count
      t.cmd('god off');
      const since = t.time;
      t.until(() => t.events('hurt', since).some((e) => e[1] === t.me.id), 8, 'an enraged swing');
      t.eq(
        t.events('hurt', since).find((e) => e[1] === t.me.id)![2],
        NURSE.enragedDmg,
        'enraged melee damage',
      );
    },
  }),
  scenario({
    name: 'nurse-sheet-shove',
    about:
      'Arm back, sheet thrown at the survivor 10 m away (in sight), they are covered; a teammate shove clears it',
    run(t) {
      t.cmd('god on all');
      t.cmd('tp arena');
      const me = t.spot('arena.stand');
      const [n] = t.spawn(`nurse ${me.x},${me.z - 10} target=me`);
      n.speed = 0;
      const s = n.bs as { sheetCd: number; tuckT: number };
      s.sheetCd = 0;
      t.ticks(1);
      t.eq(auxAct(n.aux), BACT.nurse.THROW_WINDUP, 'arm back (the telegraph)');
      t.eq(n.st, ZSTATE.WINDUP, 'ZSTATE.WINDUP during the arm-back (the sound cue)');
      t.until(() => bfx(t, BFX.SHEET_THROW).length > 0, NURSE.sheetWindup + 0.1, 'SHEET_THROW');
      const th = bfx(t, BFX.SHEET_THROW)[0];
      t.expect(
        th[6] === t.me.id && th[7] === NURSE.sheetFlight,
        'thrown at the tester, flight time',
      );
      t.until(() => t.me.sheetT > 0, NURSE.sheetFlight + 0.1, 'covered');
      t.expect(t.state().players[0].status & PSTATUS.SHEET, 'SHEET status');
      t.cmd('bot add Helper shove');
      const helper = t.player('Helper');
      t.until(() => t.me.sheetT === 0, NURSE.sheetTime - 0.3, 'shoved off before it wears off');
      t.expect(
        t.events('sheet').some((e) => e[1] === t.me.id && e[2] === 0 && e[3] === helper.id),
        "'sheet' off, by Helper",
      );
      // The next one is dodged: step 3 m aside while it flies.
      s.sheetCd = 0;
      t.until(() => bfx(t, BFX.SHEET_THROW).length > 1, NURSE.sheetWindup + 0.5, 'second throw');
      t.cmd(`tp ${me.x + 3},${me.z}`);
      t.run(NURSE.sheetFlight + 0.1);
      t.eq(t.me.sheetT, 0, 'dodged by stepping aside');
      t.eq(t.me.st, PSTATE.ALIVE, 'still up');
    },
  }),
];
