// The Snorer (docs/ch5-contract.md, server/bosses/snorer.ts, tuning shared/bosses.ts SNORER). Owner: the boss agent.
// He is put down with the Step.boss path ('trigger boss snorer WHERE': the arena faces yaw 0, north, with no lanes from
// a map, so he finds his own lanes laneGap m either side). Bays used (metres, shared/testroom.ts):
//   corridor  the contract's quick check (he faces up the corridor at the wall bay)
//   cover     knee walls: one straight in front of him at x 150-154, z 42-44
//   arena     open floor, 46 m deep: the reach rule
//   hides     a car at tiles (138, 47): sleepers climb out beside it
import { scenario, type T } from './kit';
import { WEAPONS, ZTYPES, ZT } from '../../shared/constants';
import { BACT, BFX, BPART, SNORER, auxAct } from '../../shared/bosses';
import type { Step } from '../../shared/level';
import type { Zombie } from '../../server/types';

const sg = WEAPONS.find((w) => w.id === 'stargazer')!;
const bfx = (t: T, fx: number, since = -1) =>
  t.sb.query('bfx', since).filter((r) => r.ev[2] === fx);
const kdOf = (t: T, pid: number, since = -1) =>
  t.sb.query('kd', since).filter((r) => r.ev[1] === pid && (r.ev[2] as number) > 0);
const pullsOf = (t: T, pid: number, since = -1) =>
  t.sb.query('pull', since).filter((r) => r.ev[1] === pid && (r.ev[5] as number) > 0);
const act = (z: Zombie) => auxAct(z.aux);

/** Put the Snorer down through the step path at `where` and return him. */
function snorer(t: T, where: string): Zombie {
  t.cmd(`trigger boss snorer ${where}`);
  t.until(() => t.zombies('snorer').length > 0, 2, 'the Snorer');
  return t.zombies('snorer')[0];
}
/** A god-mode bot standing at `where`. */
function bot(t: T, name: string, where: string) {
  t.cmd(`bot add ${name} stand`);
  t.cmd(`tp ${where} ${name}`);
  t.cmd(`god on ${name}`);
  return t.player(name);
}
/** Run until he starts his next exhale; returns the room time it began. */
function nextExhale(t: T, z: Zombie): number {
  t.until(() => act(z) !== BACT.snorer.EXHALE, SNORER.cycle + 6, 'out of the exhale');
  t.until(() => act(z) === BACT.snorer.EXHALE, SNORER.cycle + 6, 'the exhale');
  return t.time - 1 / 30;
}
/** Shoot the bubble with the Stargazer once he inhales (from where the tester stands); he chokes. */
function pop(t: T, z: Zombie): void {
  t.until(
    () => act(z) === BACT.snorer.INHALE,
    SNORER.cycle + SNORER.choke + SNORER.roll + 6,
    'the inhale',
  );
  t.until(() => t.me.kdT <= 0, 2, 'the tester is up');
  t.fire(t.me, z, { w: 'stargazer', part: BPART.BUBBLE });
  t.ticks(1);
  t.eq(act(z), BACT.snorer.CHOKE, 'one Stargazer round on the bubble pops it');
}

// Cover bay geometry (metres).
const COVER_AT = '151,54'; // him, facing north up the bay
const COVER = '152,39'; // straight behind the knee wall at z 42-44
const OPEN = '160,44'; // clear knee-height line to his face, 10 m ahead

export default [
  scenario({
    name: 'snorer-bubble',
    about:
      'The Snorer snores in place; the bubble is only a weak spot while he inhales; popping it chokes him (extra damage); the first choke can only end in a roll',
    run(t) {
      t.cmd('god on');
      t.cmd('give stargazer');
      t.cmd('tp corridor');
      t.cmd('trigger boss snorer corridor');
      t.until(() => t.zombies('snorer').length > 0, 2, 'the Snorer');
      const z = t.zombies('snorer')[0],
        x0 = z.x,
        z0 = z.z;
      t.expect(
        t.events('boss').some((e) => e[1] === z.type),
        "'boss' event",
      );
      t.eq(z.hp, t.room.hp(z.type), 'boss-scaled health');
      // Before the inhale a bubble claim is a body hit (asleep: x sleepMul).
      t.until(() => act(z) === BACT.snorer.EXHALE, SNORER.cycle + 1, 'an exhale');
      let hp = z.hp;
      t.fire(t.me, z, { w: 'stargazer', part: BPART.BUBBLE });
      t.ticks(1);
      t.eq(
        hp - z.hp,
        sg.dmg * SNORER.sleepMul,
        'a bubble claim outside the inhale is a plain body hit, x sleepMul asleep',
      );
      t.until(() => act(z) === BACT.snorer.INHALE, SNORER.cycle, 'the inhale');
      t.expect(
        bfx(t, BFX.SNORE_EXHALE).length && bfx(t, BFX.SNORE_INHALE).length,
        'SNORE_EXHALE and SNORE_INHALE effects',
      );
      t.until(() => t.me.kdT <= 0, 2, 'the tester is up');
      t.run(sg.rate);
      // Topped up before each measured hit, so the phase floor (two thirds of his health) does not cap it.
      t.cmd(`hp ${t.room.hp(z.type)} z=${z.id}`);
      hp = z.hp;
      t.fire(t.me, z, { w: 'stargazer', part: BPART.BUBBLE });
      t.ticks(1);
      t.eq(hp - z.hp, sg.dmg * SNORER.bubbleMul, 'bubble damage x bubbleMul');
      t.eq(act(z), BACT.snorer.CHOKE, 'one Stargazer round pops it: choking');
      t.expect(
        bfx(t, BFX.BUBBLE_POP).some((r) => r.ev[6] === t.me.id && r.ev[7] === SNORER.choke),
        'BUBBLE_POP by the tester, b = choke seconds',
      );
      t.run(sg.rate);
      t.cmd(`hp ${t.room.hp(z.type)} z=${z.id}`);
      hp = z.hp;
      t.fire(t.me, z, { w: 'stargazer' });
      t.ticks(1);
      t.eq(hp - z.hp, sg.dmg * SNORER.chokeMul, 'choking: x chokeMul');
      t.expect(z.x === x0 && z.z === z0, 'he has not moved');
      // Health forced under the first phase's floor: the next hit ends the choke in a roll, it does not kill him.
      t.cmd(`hp 1 z=${z.id}`);
      t.run(sg.rate);
      t.fire(t.me, z, { w: 'stargazer' });
      t.ticks(2);
      t.expect(
        z.hp > 0 && !t.events('zdie').some((e) => e[1] === z.id),
        'not killed in his first choke',
      );
      t.eq(act(z), BACT.snorer.ROLL, 'he rolls instead');
    },
  }),

  scenario({
    name: 'snorer-gust-cover',
    about:
      'The exhale pushes a survivor in the open down the tube and knocks them flat (SNORE_BLOWN); one behind a knee wall is untouched',
    run(t) {
      const z = snorer(t, COVER_AT);
      const open = bot(t, 'Open', OPEN),
        hid = bot(t, 'Hid', COVER);
      t.expect(
        t.room.los(z.x, z.y + SNORER.knee, z.z - 1.5, hid.x, hid.gy + SNORER.knee, hid.z) === false,
        'the knee wall cuts the line to Hid',
      );
      const at = nextExhale(t, z),
        z1 = open.z;
      const ex = bfx(t, BFX.SNORE_EXHALE, at)[0];
      t.eq(ex.ev[6], SNORER.exhale, 'SNORE_EXHALE a = exhale seconds');
      t.eq(ex.ev[7], 0, 'SNORE_EXHALE b = his yaw (north)');
      t.run(SNORER.exhale + 0.1);
      const blown = bfx(t, BFX.SNORE_BLOWN, at);
      t.eq(
        blown.filter((r) => r.ev[6] === open.id).length,
        1,
        'SNORE_BLOWN once on the survivor in the open',
      );
      t.eq(kdOf(t, open.id, at).length, 1, "'kd' on them");
      t.eq(kdOf(t, open.id, at)[0].ev[2], SNORER.knock, 'knocked flat for SNORER.knock s');
      t.expect(pullsOf(t, open.id, at).length > 0, "'pull' (the push) on them");
      t.expect(z1 - open.z > 3, `pushed north down the tube (${(z1 - open.z).toFixed(1)} m)`);
      t.eq(blown.filter((r) => r.ev[6] === hid.id).length, 0, 'not blown behind the knee wall');
      t.eq(kdOf(t, hid.id, at).length, 0, 'not knocked behind the knee wall');
      t.eq(pullsOf(t, hid.id, at).length, 0, 'not pushed behind the knee wall');
      t.log(`pushed ${(z1 - open.z).toFixed(1)} m in one exhale`);
    },
  }),

  scenario({
    name: 'snorer-gust-grace',
    about: `Diving into cover within SNORER.grace s of the exhale: pushed but not knocked; staying out: knocked after grace`,
    run(t) {
      const z = snorer(t, COVER_AT);
      const late = bot(t, 'Late', OPEN),
        stay = bot(t, 'Stay', '146,44');
      const at = nextExhale(t, z);
      t.run(SNORER.grace / 2);
      t.cmd(`tp ${COVER} Late`);
      t.run(SNORER.exhale);
      t.expect(pullsOf(t, late.id, at).length > 0, 'Late was pushed while out');
      t.eq(kdOf(t, late.id, at).length, 0, 'Late made it to cover inside the grace: not knocked');
      const kd = t.sb.query('kd', at).find((r) => r.ev[1] === stay.id);
      t.expect(kd, 'Stay is knocked');
      t.expect(
        kd!.t - at >= SNORER.grace - 0.05,
        `not before the grace (${(kd!.t - at).toFixed(2)} s)`,
      );
    },
  }),

  scenario({
    name: 'snorer-gust-bowls',
    about:
      'The exhale staggers zombies in the open down the tube (BossHost.stagger); one behind the knee wall and a sleeping one are left alone',
    run(t) {
      t.cmd('god on');
      t.cmd('tp 152,64'); // the spine, behind him: out of the gust
      const z = snorer(t, COVER_AT);
      nextExhale(t, z);
      t.until(() => act(z) === BACT.snorer.REST, SNORER.cycle, 'the rest');
      t.run(SNORER.rest - 0.1);
      const [open] = t.spawn(`walker ${OPEN}`),
        [hid] = t.spawn(`walker ${COVER}`),
        [asleep] = t.spawn('walker 146,44 asleep');
      t.until(() => act(z) === BACT.snorer.EXHALE, 0.5, 'the exhale');
      t.ticks(2);
      t.expect(
        open.stun > 0 && open.vz < -1,
        `the one in the open is staggered north (stun ${open.stun.toFixed(2)}, vz ${open.vz.toFixed(1)})`,
      );
      t.eq(hid.stun, 0, 'the one behind the knee wall is not');
      t.expect(asleep.dormant && asleep.stun === 0, 'a sleeping one sleeps on');
    },
  }),

  scenario({
    name: 'snorer-reach',
    about:
      'Out of the gust zone shots do nothing (a feed line says why) and the bubble cannot be popped; inside they count',
    run(t) {
      t.cmd('god on');
      t.cmd('give stargazer');
      const z = snorer(t, '29,54'); // the open arena, facing north
      t.cmd('tp 29,20'); // 34 m in front: out of reach
      t.run(0.5);
      let hp = z.hp;
      t.fire(t.me, z, { w: 'stargazer' });
      t.ticks(1);
      t.eq(hp - z.hp, sg.dmg * SNORER.farMul, 'a body shot from out of reach: x farMul');
      t.expect(
        t.events('msg').some((e) => String(e[1]).includes('from out there')),
        'the "too far" feed line',
      );
      t.until(() => act(z) === BACT.snorer.INHALE, SNORER.cycle + 1, 'the inhale');
      t.fire(t.me, z, { w: 'stargazer', part: BPART.BUBBLE });
      t.ticks(1);
      t.eq(act(z), BACT.snorer.INHALE, 'a bubble claim from out of reach does not pop it');
      t.eq(
        bfx(t, BFX.BUBBLE_HIT).length + bfx(t, BFX.BUBBLE_POP).length,
        0,
        'no BUBBLE_HIT or BUBBLE_POP',
      );
      // Into reach (16 m) during the same inhale: it counts.
      t.cmd('tp 29,38');
      t.run(sg.rate);
      hp = z.hp;
      t.fire(t.me, z, { w: 'stargazer', part: BPART.BUBBLE });
      t.ticks(1);
      t.eq(act(z), BACT.snorer.CHOKE, 'from inside the zone the bubble pops');
      t.eq(hp - z.hp, sg.dmg * SNORER.bubbleMul, 'bubble x bubbleMul');
      // Fire burns where it lies: a patch on him counts wherever the thrower went.
      t.cmd('tp 29,20');
      hp = z.hp;
      t.room.damageZombie(z, 10, t.me, false, { kind: 'fire', sx: z.x, sz: z.z - 1 });
      t.ticks(1);
      t.eq(
        hp - z.hp,
        10 * SNORER.chokeMul,
        'a fire patch on him counts (x chokeMul while choking)',
      );
    },
  }),

  scenario({
    name: 'snorer-roll-lanes',
    about:
      'After the choke he rolls to another lane (SNORE_ROLL), flattening whoever is in the way; the next exhale comes rest + afterRoll later, from the new lane',
    run(t) {
      t.cmd('god on');
      t.cmd('give stargazer');
      const z = snorer(t, '29,54');
      const x0 = z.x,
        z0 = z.z;
      t.cmd('tp 29,40');
      pop(t, z);
      const popAt = t.time;
      t.until(() => act(z) === BACT.snorer.ROLL, SNORER.choke + 0.2, 'the roll');
      t.expect(
        Math.abs(t.time - popAt - SNORER.choke) < 0.1,
        `the choke lasts SNORER.choke s (${(t.time - popAt).toFixed(2)})`,
      );
      const r = bfx(t, BFX.SNORE_ROLL)[0];
      t.expect(r, 'SNORE_ROLL');
      const [, , , rx, , rz, secs, n] = r.ev as number[];
      t.eq(secs, SNORER.roll, 'SNORE_ROLL a = roll seconds');
      t.eq(n, 1, 'SNORE_ROLL b = rolls so far');
      t.expect(
        Math.abs(Math.hypot(rx - x0, rz - z0) - SNORER.laneGap) < 0.2 && Math.abs(rz - z0) < 0.2,
        `a lane laneGap m to his side (${rx},${rz})`,
      );
      // Stand in his way half way along.
      const w = bot(t, 'InTheWay', `${(x0 + rx) / 2 + (rx - x0) * 0.2},${z0}`);
      const rollAt = t.time;
      t.until(() => act(z) === BACT.snorer.REST, SNORER.roll + 0.2, 'settled');
      t.expect(Math.abs(z.x - rx) < 0.01 && Math.abs(z.z - rz) < 0.01, 'he lies in the new lane');
      t.eq(kdOf(t, w.id, rollAt).length, 1, 'whoever he rolls over is knocked flat');
      t.eq(z.ry, 0, 'still facing down the tube');
      const restAt = t.time;
      t.until(
        () => act(z) === BACT.snorer.EXHALE,
        SNORER.rest + SNORER.afterRoll + 0.2,
        'the next exhale',
      );
      t.expect(
        Math.abs(t.time - restAt - SNORER.rest - SNORER.afterRoll) < 0.1,
        'rest + afterRoll after a roll',
      );
      const ex = bfx(t, BFX.SNORE_EXHALE).pop()!;
      t.expect(Math.abs((ex.ev[3] as number) - rx) < 0.01, 'the gust comes from the new lane');
    },
  }),

  scenario({
    name: 'snorer-phases',
    about:
      'His health is gated by phase: two thirds until the first roll, one third until the second, a sliver until the third pop; a choke at its floor ends in a roll at once; only the third choke kills (SNORE_OFF before zdie)',
    run(t) {
      t.cmd('god on');
      t.cmd('give stargazer');
      const z = snorer(t, '29,54');
      const max = z.hp,
        big = () => {
          t.room.damageZombie(z, max * 10, t.me, false, { kind: 'bullet', sx: t.me.x, sz: t.me.z });
          t.ticks(1);
        };
      const near = (got: number, want: number, what: string) =>
        t.expect(
          Math.abs(got - want) < 0.01,
          `${what}: health ${got.toFixed(1)}, want ${want.toFixed(1)}`,
        );
      t.cmd('tp 29,40');
      t.eq(
        max,
        3600,
        'a lone survivor on Normal: 3600 health (the case that used to end in the second choke)',
      );
      for (let k = 1; k <= SNORER.rolls; k++) {
        const last = k === SNORER.rolls,
          floor = last ? max * SNORER.lastFloor : max * (1 - k / SNORER.rolls);
        t.until(() => act(z) !== BACT.snorer.ROLL, SNORER.roll + 1, 'the roll is over');
        big();
        near(z.hp, floor, `asleep in phase ${k} he stops at its floor`);
        const said = t.events('msg').filter((e) => String(e[1]).includes('Pop his bubble')).length;
        big();
        big();
        near(z.hp, floor, 'and takes nothing more');
        t.expect(
          t.events('msg').filter((e) => String(e[1]).includes('Pop his bubble')).length >=
            Math.max(1, said),
          'a feed line says to pop the bubble',
        );
        pop(t, z);
        near(z.hp, floor, `the pop itself does not take him under the floor of phase ${k}`);
        const at = t.time;
        big();
        if (!last) {
          t.eq(act(z), BACT.snorer.ROLL, `choke ${k} at its floor: rolling at once`);
          t.expect(t.time - at < 0.2 && z.hp > 0, 'well before the choke time, alive');
          near(z.hp, floor, 'the choke stops at the floor too');
        }
      }
      const all = t.events(),
        die = all.findIndex((e) => e[0] === 'zdie' && e[1] === z.id),
        off = all.findIndex((e) => e[0] === 'bfx' && e[2] === BFX.SNORE_OFF);
      t.expect(die >= 0, 'the third choke can kill him');
      t.expect(
        off >= 0 && off < die,
        "SNORE_OFF comes before his 'zdie' (clients read the roll-off off the zombie)",
      );
      t.eq(bfx(t, BFX.BUBBLE_POP).length, SNORER.rolls, 'three pops');
      t.eq(bfx(t, BFX.SNORE_ROLL).length, SNORER.rolls - 1, 'two rolls');
    },
  }),

  scenario({
    name: 'snorer-fight-length',
    about:
      'Simulated fights on Normal for 1-4 survivors (rifle fire from cover between gusts, the bubble popped 0.6 s into each inhale): always three pops and two rolls',
    run(t) {
      const rifle = WEAPONS.find((w) => w.id === 'rifle')!;
      // Sustained rifle damage per survivor: the cyclic rate less reloads, at 60 % hits.
      const dps = ((rifle.dmg * rifle.mag) / (rifle.mag * rifle.rate + rifle.reload)) * 0.6;
      const out: string[] = [];
      for (let n = 1; n <= 4; n++) {
        t.cmd('reset');
        t.cmd('god on');
        t.cmd('tp 29,40');
        const team = [t.me];
        for (let k = 1; k < n; k++) team.push(bot(t, `S${k}`, `${29 + k * 2},40`));
        const pops = bfx(t, BFX.BUBBLE_POP).length,
          rolls = bfx(t, BFX.SNORE_ROLL).length;
        const z = snorer(t, '29,54'),
          max = z.hp,
          t0 = t.time;
        let inhaled = 0;
        while (t.zombies('snorer').length && t.time - t0 < 240) {
          const a = act(z);
          inhaled = a === BACT.snorer.INHALE ? inhaled + 1 / 30 : 0;
          for (const p of team) {
            if (a === BACT.snorer.EXHALE || a === BACT.snorer.ROLL) continue; // behind a car, or finding the next one
            const bubble = a === BACT.snorer.INHALE && inhaled >= 0.6;
            t.room.damageZombie(z, dps / 30, p, false, {
              kind: 'bullet',
              sx: 29,
              sz: 40,
              ...(bubble ? { part: BPART.BUBBLE } : {}),
            });
            if (!t.zombies('snorer').length) break;
          }
          t.ticks(1);
        }
        const secs = t.time - t0;
        t.expect(!t.zombies('snorer').length, `${n} survivor(s): he is beaten within 240 s`);
        t.eq(bfx(t, BFX.BUBBLE_POP).length - pops, SNORER.rolls, `${n} survivor(s): three pops`);
        t.eq(
          bfx(t, BFX.SNORE_ROLL).length - rolls,
          SNORER.rolls - 1,
          `${n} survivor(s): two rolls`,
        );
        t.eq(t.room.players.size, n, `${n} survivor(s) in the room`);
        out.push(`${n}p ${max} hp: ${secs.toFixed(0)} s`);
        for (let k = 1; k < n; k++) t.cmd(`bot remove S${k}`);
      }
      t.log(`Snorer on Normal, ${dps.toFixed(0)} dps per survivor: ${out.join(', ')}`);
    },
  }),

  scenario({
    name: 'snorer-trigger-calm',
    about:
      "Testing Room 'trigger boss snorer corridor' with the dev calm switch on: the step's boss is not culled",
    run(t) {
      t.room.onMessage(t.me, { t: 'dbgf', calm: 1 });
      t.cmd('trigger boss snorer corridor');
      t.run(4);
      const z = t.zombies('snorer')[0];
      t.expect(z, 'the Snorer is there 4 s after the trigger');
      t.expect(
        t.events('boss').some((e) => e[1] === ZT.SNORER && e[2] === z.id),
        "'boss' names the zombie that is there",
      );
      t.expect(!t.events('zdie').length, 'nothing died');
      t.room.onMessage(t.me, { t: 'dbgf', calm: 0 });
    },
  }),

  scenario({
    name: 'snorer-rolls-off',
    about:
      "The SNORER.rolls-th pop ends with him rolling off (zdie, SNORE_OFF toward the mouth) at any health, and the step's bossOpens door opens",
    run(t) {
      t.cmd('god on');
      t.cmd('give stargazer');
      // A step whose boss is the Snorer with a door for his body (door 0 stands in for the 'boss' door; the room opens
      // any listed door). The Testing Room's level is shared between scenarios, so put step 0 back afterwards.
      const step = (t.room as unknown as { def: { steps: Step[] } }).def.steps[0],
        keep = { ...step };
      try {
        Object.assign(step, {
          boss: 'snorer',
          bossAt: { x: 29, y: 0, z: 54 },
          bossYaw: 0,
          bossSpots: [
            { x: 35, y: 0, z: 54 },
            { x: 23, y: 0, z: 54 },
          ],
          bossOpens: [0],
        });
        t.room.runStep({});
        t.until(() => t.zombies('snorer').length > 0, 2, 'the Snorer');
        const z = t.zombies('snorer')[0];
        t.eq(t.room.doors & 1, 0, 'his door is shut while he lives');
        t.cmd('tp 29,40');
        const lanes: number[] = [];
        for (let i = 1; i <= SNORER.rolls; i++) {
          pop(t, z);
          if (i < SNORER.rolls) {
            t.until(
              () => act(z) === BACT.snorer.REST && bfx(t, BFX.SNORE_ROLL).length === i,
              SNORER.choke + SNORER.roll + 1,
              `roll ${i}`,
            );
            lanes.push(z.x);
          }
        }
        t.eq(lanes.join(','), '35,23', 'the lanes in Step.bossSpots order');
        t.expect(z.hp > 0, 'alive at the last pop');
        t.until(
          () => t.events('zdie').some((e) => e[1] === z.id),
          SNORER.choke + 0.5,
          'he rolls off',
        );
        t.eq(
          bfx(t, BFX.SNORE_ROLL).length,
          SNORER.rolls - 1,
          'the last roll is the roll off, not another lane',
        );
        const off = bfx(t, BFX.SNORE_OFF)[0];
        t.expect(
          off && off.ev[6] === SNORER.off && Math.abs((off.ev[7] as number) - Math.PI) < 0.01,
          'SNORE_OFF: off seconds, toward the mouth behind him',
        );
        t.expect(
          t.events('door').some((e) => e[1] === 0 && e[2] === 1) && (t.room.doors & 1) === 1,
          "his door opens ('door')",
        );
      } finally {
        for (const k of Object.keys(step) as (keyof Step)[]) if (!(k in keep)) delete step[k];
        Object.assign(step, keep);
      }
    },
  }),

  scenario({
    name: 'snorer-wake',
    about:
      'Each exhale wakes sleepers beside the cars in front of him (SNORE_WAKE), more for a bigger team, never past the cap, and none with nobody near',
    run(t) {
      t.cmd('god on');
      t.cmd('tp 280,65'); // the spine, 45 m away: out of wakeNear
      const z = snorer(t, '280,110'); // the hide row, facing north at the car (tiles 138-139, 47)
      nextExhale(t, z);
      t.ticks(1);
      t.eq(bfx(t, BFX.SNORE_WAKE).length, 0, 'nobody within wakeNear: nobody wakes');
      t.cmd('tp 284,100');
      const at = nextExhale(t, z);
      t.ticks(2);
      const w = bfx(t, BFX.SNORE_WAKE, at);
      t.eq(w.length, 1, 'SNORE_WAKE on the exhale');
      t.eq(w[0].ev[6], SNORER.wake[0], 'alone: wake[0] sleepers');
      const commons = t.zombies().filter((o) => o !== z);
      t.eq(commons.length, SNORER.wake[0], 'that many commons');
      for (const c of commons)
        t.expect(
          c.x > 270 && c.x < 284 && c.z > 88 && c.z < 102,
          `beside the car (${c.x.toFixed(1)}, ${c.z.toFixed(1)})`,
        );
      // Four survivors: wake[3] per exhale, up to wakeCap[3] up at once (nobody shoots them, so they stay up).
      t.cmd('survivors 4');
      for (let i = 0; i < 6; i++) nextExhale(t, z);
      t.ticks(2);
      const up = t.zombies().filter((o) => o !== z && !o.dormant).length;
      t.eq(up, SNORER.wakeCap[3], 'capped at wakeCap[3]');
      // How many wake on one exhale also depends on the open spots beside this bay's single car that are wakeMin from
      // every survivor (the bots stand where the seed puts them), so it may be fewer than wake[3], never more.
      const four = bfx(t, BFX.SNORE_WAKE).map((r) => r.ev[6] as number);
      t.expect(
        four.every((n) => n <= SNORER.wake[3]),
        'never more than wake[3] at once',
      );
      t.expect(
        four.some((n) => n > SNORER.wake[0]),
        'more at once with four than alone',
      );
    },
  }),
];

void ZTYPES;
void ZT;
