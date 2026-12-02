// Chapter 5's Under-Bed, Hardhat, Stargazer, Espresso and security-alarm trap skin (docs/ch5-contract.md).
// Owner in phase 2: the specials agent.
import { scenario, DT, type T } from './kit';
import {
  ANIM,
  DIFFICULTIES,
  INTRO,
  MEDS,
  PSTATUS,
  PSTATE,
  TRAP_ST,
  WEAPONS,
  ZSTATE,
  ZT,
  ZTYPES,
  introduced,
  shotDamage,
  type DifficultyId,
} from '../../shared/constants';
import { BFX, auxAct } from '../../shared/bosses';
import { UBACT, UNDERBED } from '../../shared/specials';
import { TEST_HIDES, TEST_TRAPS } from '../../shared/testroom';
import { DIFFICULTY } from '../../server/tuning';
import { fillChance } from '../../server/specials/hiders';
import { Room } from '../../server/room';
import type { Player, Zombie } from '../../server/types';

const status = (t: T, p: Player): number => t.room.statusOf(p);
/** Hide spot `id` and a point `d` m out in front of it (on open floor). */
const front = (t: T, id: number, d: number) => {
  const hd = t.room.L.def.hides[id];
  return { hd, x: hd.x + hd.fx * d, z: hd.z + hd.fz * d };
};
/** A hidden Under-Bed under spot `id`. */
const hidden = (t: T, id: number): Zombie =>
  t.zombie((t.cmd(`trigger hide ${id}`).ids as number[])[0])!;
/** UB_* effects of Under-Bed `z` so far. */
const ubfx = (t: T, z: Zombie, fx: number) =>
  t.events('bfx').filter((e) => e[1] === z.id && e[2] === fx);

export default [
  scenario({
    name: 'underbed-rooted-self-clear',
    about:
      'An Under-Bed under the car grabs the tester: rooted, still able to shoot, free after UNDERBED.breakDmg of their own fire',
    run(t) {
      t.cmd('god on');
      t.cmd('give rifle');
      const hd = t.room.L.def.hides[TEST_HIDES.car];
      const z = t.zombie((t.cmd(`trigger hide ${TEST_HIDES.car}`).ids as number[])[0])!;
      t.eq(auxAct(z.aux), UBACT.HIDE, 'hiding');
      t.run(1);
      t.expect(!t.me.pinned, 'no grab from across the room');
      t.cmd(`tp ${hd.x + hd.fx * 1.5},${hd.z + hd.fz * 1.5}`);
      t.until(() => t.me.pinned === z.id, 2, 'the grab');
      t.expect(status(t, t.me) & PSTATUS.ROOTED, 'PSTATUS.ROOTED');
      t.eq(auxAct(z.aux), UBACT.GRAB, 'aux GRAB');
      t.eq(z.st, ZSTATE.PIN, 'state PIN');
      t.expect(
        t.events('pin').some((e) => e[1] === t.me.id && e[2] === z.id) &&
          t.events('bfx').some((e) => e[2] === BFX.UB_GRAB),
        "'pin' and UB_GRAB",
      );
      // Rooted: position claims are ignored, fire is not.
      const x0 = t.me.x;
      t.room.onMessage(t.me, { t: 'p', x: x0 + 3, y: t.me.y, z: t.me.z, ry: 0, rx: 0, w: 0, a: 0 });
      t.eq(t.me.x, x0, 'can not walk off');
      const hp0 = z.hp,
        shots = Math.ceil(UNDERBED.breakDmg / WEAPONS.find((w) => w.id === 'rifle')!.dmg);
      for (let i = 0; i < shots; i++) {
        t.fire(t.me, z);
        t.run(0.15);
      }
      t.expect(z.hp < hp0, 'their own shots land');
      t.expect(!t.me.pinned, 'free after breakDmg of their own fire');
      t.expect(
        t.events('unpin').some((e) => e[1] === t.me.id) &&
          t.events('bfx').some((e) => e[2] === BFX.UB_OUT && e[7] === 1),
        "'unpin' and UB_OUT",
      );
      t.eq(auxAct(z.aux), UBACT.OUT, 'it is out');
    },
  }),
  scenario({
    name: 'underbed-teammate-shove',
    about: "A teammate's shove on the rooted survivor frees them",
    run(t) {
      t.cmd('god on');
      const hd = t.room.L.def.hides[TEST_HIDES.bed];
      const z = t.zombie((t.cmd(`trigger hide ${TEST_HIDES.bed}`).ids as number[])[0])!;
      t.cmd(`tp ${hd.x + hd.fx * 1.5},${hd.z + hd.fz * 1.5}`);
      t.until(() => t.me.pinned === z.id, 2, 'the grab');
      t.cmd('bot add Buddy shove');
      t.cmd('god on Buddy');
      t.until(() => !t.me.pinned, 6, "the bot's shove");
      t.expect(z.hp > 0 && auxAct(z.aux) === UBACT.OUT, 'the Under-Bed is flushed out, not killed');
    },
  }),
  scenario({
    name: 'hardhat-no-headshot',
    about:
      'A headshot on a Hardhat does body damage, rings its helmet and is not credited as a headshot',
    run(t) {
      t.cmd('god on');
      t.cmd('tp arena');
      const [h] = t.spawn('hardhat ahead ahead=6 frozen'),
        [w] = t.spawn('walker ahead ahead=4 frozen');
      const dmg = WEAPONS[0].dmg;
      t.fire(t.me, h, { w: 'pistol', head: true });
      t.ticks(1);
      t.eq(h.hp, ZTYPES[h.type].hp - dmg, 'one pistol head hit = one body hit');
      t.expect(
        t.events('clang').some((e) => e[1] === h.id),
        "'clang' for the helmet",
      );
      t.run(0.3);
      t.fire(t.me, w, { w: 'pistol', head: true });
      t.ticks(1);
      t.expect(w.hp <= 0, 'the same shot drops a walker');
      t.cmd(`hp 1 z=${h.id}`);
      t.run(0.3);
      t.fire(t.me, h, { w: 'pistol', head: true });
      t.ticks(1);
      t.eq(t.events('zdie').find((e) => e[1] === h.id)?.[5], 0, "its 'zdie' is not a headshot");
    },
  }),
  scenario({
    name: 'kit-stargazer-espresso',
    about:
      'The Stargazer and the Espresso are picked up off the rack; the Stargazer drops a walker; the Espresso buzzes for its time and speeds a revive',
    run(t) {
      t.cmd('god on');
      const def = t.room.L.def,
        rack = (k: string) => def.pickups.find((p) => p.kind === k)!;
      const sg = rack('stargazer'),
        es = rack('espresso'),
        wi = WEAPONS.findIndex((w) => w.id === 'stargazer'),
        k = MEDS.findIndex((m) => m.id === 'espresso');
      t.room.teleport(t.me, sg.x, 0, sg.z + 2, 0);
      t.ticks(1);
      t.room.onMessage(t.me, { t: 'u', id: sg.id });
      t.room.onMessage(t.me, { t: 'u', id: es.id });
      t.ticks(1);
      t.eq(t.me.primary, wi, 'the Stargazer is the primary');
      t.eq(t.me.meds[k], 1, 'one Espresso carried');
      t.room.onMessage(t.me, { t: 'u', id: es.id });
      t.ticks(1);
      t.eq(t.me.meds[k], MEDS[k].max, 'never more than its max');
      const [w] = t.spawn('walker ahead ahead=8 frozen');
      t.fire(t.me, w, { w: 'stargazer' });
      t.ticks(1);
      t.expect(w.hp <= 0, 'one round drops a walker');
      // Full health: an ordinary med is refused, the Espresso is not.
      t.room.onMessage(t.me, { t: 'h', k });
      t.ticks(1);
      t.expect(status(t, t.me) & PSTATUS.BUZZ, 'PSTATUS.BUZZ after drinking it at full health');
      t.expect(
        t.events('heal').some((e) => e[1] === t.me.id && e[2] === k),
        "'heal' event with its index",
      );
      t.eq(t.me.hp, 100, 'it heals nothing');
      // A buzzing helper revives ESPRESSO.use x as fast.
      t.cmd('bot add Buddy stand');
      const buddy = t.player('Buddy');
      buddy.st = PSTATE.DOWN;
      buddy.hp = 100;
      buddy.revT = 0;
      t.room.teleport(t.me, buddy.x + 1, 0, buddy.z, 0);
      t.room.onMessage(t.me, { t: 'r', id: buddy.id });
      t.run(2.2);
      t.eq(buddy.st, PSTATE.ALIVE, 'helped up in 2 s instead of 3');
      t.run((MEDS[k].boost ?? 0) - 2);
      t.expect(!(status(t, t.me) & PSTATUS.BUZZ), 'the buzz wears off');
    },
  }),
  scenario({
    name: 'trap-security-alarm',
    about: "The nightlight trap's alarm skin works by the same rules and has its own feed line",
    run(t) {
      t.cmd('god on');
      const tr = t.room.L.def.traps[TEST_TRAPS.alarm[0]];
      t.eq(tr.skin, 'alarm', 'the skin is map data');
      t.cmd(`tp ${tr.x + tr.fx * 3},${tr.z + tr.fz * 3}`);
      t.until(() => t.room.traps.states()[tr.id] === TRAP_ST.WARN, 1, 'it beeps');
      t.until(() => t.room.traps.states()[tr.id] === TRAP_ST.RING, 2, 'it rings');
      t.expect(
        t.events('msg').some((e) => e[1] === 'Tester tripped a security alarm!'),
        'its feed line',
      );
      t.expect(t.events('horde').length === 1, 'a horde is called');
    },
  }),
  scenario({
    name: 'underbed-giggle-tell',
    about:
      'A hidden Under-Bed giggles (UB_GIGGLE) when someone comes within UNDERBED.notice, grabs only within grabR, and never sooner than UNDERBED.tell after its first giggle',
    run(t) {
      t.cmd('god on');
      const z = hidden(t, TEST_HIDES.car);
      // Near, not in reach: the tell and its reminder, no grab.
      const a = front(t, TEST_HIDES.car, 4.5);
      t.cmd(`tp ${a.x},${a.z}`);
      t.until(() => ubfx(t, z, BFX.UB_GIGGLE).length > 0, 0.5, 'the giggle');
      t.eq(
        ubfx(t, z, BFX.UB_GIGGLE)[0][6],
        UNDERBED.tell,
        'its first giggle says when it is armed',
      );
      t.run(UNDERBED.giggleEvery + 0.2);
      t.expect(!t.me.pinned, 'no grab from outside grabR');
      t.expect(
        ubfx(t, z, BFX.UB_GIGGLE).length >= 2 && ubfx(t, z, BFX.UB_GIGGLE)[1][6] === 0,
        'a reminder giggle (a = 0) while they linger',
      );
      // Gone for UNDERBED.calm s: it settles; straight back into reach: a fresh giggle, then the grab UNDERBED.tell later.
      t.cmd('tp hub');
      t.run(UNDERBED.calm + 0.5);
      const before = ubfx(t, z, BFX.UB_GIGGLE).length,
        b = front(t, TEST_HIDES.car, 1.4);
      t.cmd(`tp ${b.x},${b.z}`);
      const t0 = t.time;
      t.until(() => ubfx(t, z, BFX.UB_GIGGLE).length > before, 0.2, 'a fresh giggle');
      const g = t.time;
      t.until(() => t.me.pinned === z.id, 2, 'the grab');
      t.expect(
        t.time - g >= UNDERBED.tell - DT,
        `grabbed ${(t.time - g).toFixed(2)} s after the giggle (tell ${UNDERBED.tell})`,
      );
      t.expect(
        ubfx(t, z, BFX.UB_GRAB).some((e) => e[6] === t.me.id),
        'UB_GRAB names the victim',
      );
      t.log(
        `giggle ${(g - t0).toFixed(2)} s after stepping in, grab ${(t.time - g).toFixed(2)} s after the giggle`,
      );
    },
  }),
  scenario({
    name: 'underbed-flush-shot',
    about:
      'One shot at a hiding Under-Bed flushes it out (UB_OUT b=0): it crawls clear of its prop and comes on foot at about 3.6 m/s, and never grabs again',
    run(t) {
      t.cmd('god on');
      t.cmd('give rifle');
      const z = hidden(t, TEST_HIDES.bed),
        a = front(t, TEST_HIDES.bed, 12),
        r = ZTYPES[ZT.UNDERBED].radius;
      t.cmd(`tp ${a.x},${a.z}`);
      t.ticks(1);
      t.fire(t.me, z, { w: 'pistol' });
      t.ticks(1);
      t.eq(auxAct(z.aux), UBACT.OUT, 'out');
      t.expect(z.hp > 0 && z.st === ZSTATE.STAGGER, 'alive and crawling out');
      t.expect(
        ubfx(t, z, BFX.UB_OUT).some((e) => e[6] === 0 && e[7] === 0),
        'UB_OUT: nobody held, b = 0',
      );
      t.expect(!z.keep && !z.dormant, 'awake and cullable like any special');
      t.run(UNDERBED.outStun + 0.1);
      t.expect(!t.room.L.boxBlocked(z.x, z.y, z.z, r, t.room.doors), 'clear of its prop');
      const d0 = Math.hypot(z.x - t.me.x, z.z - t.me.z);
      t.run(2);
      const d1 = Math.hypot(z.x - t.me.x, z.z - t.me.z),
        sp = (d0 - d1) / 2;
      t.expect(sp > 2.4 && sp < 4.6, `comes on at ${sp.toFixed(2)} m/s`);
      t.until(() => Math.hypot(z.x - t.me.x, z.z - t.me.z) < 1.6, 6, 'it reaches the tester');
      t.run(3);
      t.expect(!t.me.pinned && !t.events('pin').length, 'on foot it swats, it does not grab');
      t.log(`on foot at ${sp.toFixed(2)} m/s`);
    },
  }),
  scenario({
    name: 'underbed-solo-break',
    about:
      'Alone, a rooted survivor who does nothing is let go after UNDERBED.soloBreak s, taking dps on the way',
    run(t) {
      const z = hidden(t, TEST_HIDES.car),
        b = front(t, TEST_HIDES.car, 1.4);
      t.cmd(`tp ${b.x},${b.z}`);
      t.until(() => t.me.pinned === z.id, 2, 'the grab');
      const at = t.time,
        hp0 = t.me.hp;
      t.until(() => !t.me.pinned, UNDERBED.soloBreak + 0.5, 'the solo break');
      t.expect(
        Math.abs(t.time - at - UNDERBED.soloBreak) < 0.1,
        `let go after ${(t.time - at).toFixed(2)} s`,
      );
      const lost = hp0 - t.me.hp;
      t.expect(
        Math.abs(lost - UNDERBED.dps * UNDERBED.soloBreak) <= UNDERBED.dps * UNDERBED.tick + 0.01,
        `lost ${lost} health (dps ${UNDERBED.dps})`,
      );
      t.expect(
        t.events('msg').some((e) => e[1] === 'The Under-Bed lets go of Tester.'),
        'its feed line',
      );
      t.expect(
        ubfx(t, z, BFX.UB_OUT).some((e) => e[6] === t.me.id && e[7] === 0),
        'UB_OUT: names the victim, b = 0',
      );
    },
  }),
  scenario({
    name: 'underbed-hold-max',
    about:
      "With a teammate able to help, the hold runs to UNDERBED.holdMax; the victim's own shove does nothing to it, a teammate's shove on it frees them",
    run(t) {
      t.cmd('god on');
      const z = hidden(t, TEST_HIDES.car),
        b = front(t, TEST_HIDES.car, 1.4);
      t.cmd('bot add Buddy stand');
      t.cmd('god on Buddy');
      const buddy = t.player('Buddy'),
        c = front(t, TEST_HIDES.car, 7);
      t.cmd(`tp ${c.x + 2},${c.z} Buddy`);
      t.cmd(`tp ${b.x},${b.z}`);
      t.until(() => t.me.pinned === z.id, 2, 'the grab');
      t.face(t.me, z.x, z.z);
      t.shove(t.me);
      t.ticks(2);
      t.eq(t.me.pinned, z.id, "the victim's own shove");
      t.run(UNDERBED.soloBreak + 1);
      t.eq(t.me.pinned, z.id, 'no solo break with a teammate on their feet');
      const at = t.time - z.pinT;
      t.until(() => !t.me.pinned, UNDERBED.holdMax, 'holdMax');
      t.expect(
        Math.abs(t.time - at - UNDERBED.holdMax) < 0.1,
        `let go after ${(t.time - at).toFixed(2)} s`,
      );
      // A second one, shoved by the teammate (on it, not on the victim).
      t.cmd('tp hub');
      t.run(UNDERBED.again + 0.5);
      const z2 = hidden(t, TEST_HIDES.bed),
        b2 = front(t, TEST_HIDES.bed, 1.4);
      t.cmd(`tp ${b2.x - 0.8},${b2.z}`);
      t.until(() => t.me.pinned === z2.id, 2, 'the second grab');
      t.room.teleport(buddy, z2.x + 1.2, z2.y, z2.z - 0.6, 0); // beside it, out on the open floor t.ticks(1);
      t.face(buddy, z2.x, z2.z);
      t.run(0.8);
      t.shove(buddy);
      t.ticks(2);
      t.expect(!t.me.pinned, "a teammate's shove on it frees the victim");
      t.expect(
        ubfx(t, z2, BFX.UB_OUT).some((e) => e[6] === t.me.id && e[7] === 1),
        'UB_OUT b = 1 (forced)',
      );
    },
  }),
  scenario({
    name: 'underbed-team-pacing',
    about:
      'Two Under-Beds, two survivors: only UNDERBED.holds[1] = 1 holds at once, and none for UNDERBED.again s after a hold ends',
    run(t) {
      t.cmd('god on');
      t.cmd('give rifle');
      t.cmd('bot add Buddy stand');
      t.cmd('god on Buddy');
      const buddy = t.player('Buddy');
      const z1 = hidden(t, TEST_HIDES.car),
        z2 = hidden(t, TEST_HIDES.bed);
      const a = front(t, TEST_HIDES.car, 1.4),
        b = front(t, TEST_HIDES.bed, 1.4);
      t.cmd(`tp ${a.x},${a.z}`);
      t.until(() => t.me.pinned === z1.id, 2, 'the first grab');
      t.cmd(`tp ${b.x},${b.z} Buddy`);
      t.run(2);
      t.eq(buddy.pinned, 0, 'no second hold while one survivor of two is held');
      t.expect(ubfx(t, z2, BFX.UB_GIGGLE).length > 0, 'it still giggles at them');
      // The tester shoots themselves free.
      let freed = 0;
      for (let i = 0; i < 4 && t.me.pinned; i++) {
        t.fire(t.me, z1);
        t.ticks(1);
        if (!t.me.pinned) freed = t.time;
        else t.run(0.15);
      }
      t.expect(!t.me.pinned, 'free by their own fire');
      t.until(
        () => buddy.pinned === z2.id,
        UNDERBED.again + 1,
        'the second grab once the pause is over',
      );
      t.expect(
        t.time - freed >= UNDERBED.again - DT,
        `second grab ${(t.time - freed).toFixed(2)} s after the first ended (again ${UNDERBED.again})`,
      );
      // Nobody is grabbed while a teammate is down.
      t.cmd('tp hub');
      t.until(() => !buddy.pinned, UNDERBED.holdMax + 1, 'Buddy let go');
      const z3 = hidden(t, TEST_HIDES.car);
      t.cmd('god off');
      t.cmd('hp 1');
      t.room.damagePlayer(t.me, 5, t.me.x, t.me.z);
      t.ticks(1);
      t.eq(t.me.st, PSTATE.DOWN, 'the tester is down');
      t.run(UNDERBED.again + 0.5);
      t.room.teleport(buddy, a.x, 0, a.z, 0);
      t.run(2);
      t.eq(buddy.pinned, 0, 'no grab while a survivor is down');
      t.expect(ubfx(t, z3, BFX.UB_GIGGLE).length > 0, 'it giggles all the same');
    },
  }),
  scenario({
    name: 'underbed-hiders-pacing',
    about:
      'Hiders: the teaching spot (Hide 0) is always filled, none within UNDERBED.clear of a survivor, and the fill grows with team size and difficulty',
    run(t) {
      for (let i = 0; i < 6; i++) {
        const r = t.cmd('trigger hides');
        t.expect((r.hides as number[]).includes(0), 'the teaching spot is filled every roll');
        t.eq(
          (r.ids as number[]).length,
          (r.hides as number[]).length,
          'one Under-Bed per filled spot',
        );
        for (const id of r.ids as number[]) {
          const z = t.zombie(id)!;
          t.expect(auxAct(z.aux) === UBACT.HIDE && z.dormant && z.keep, 'hiding, dormant, kept');
        }
      }
      t.eq(
        t.zombies('underbed').length,
        (t.state().hides as number[]).length,
        'a roll clears the last one out',
      );
      const a = front(t, 0, 2.5);
      t.cmd(`tp ${a.x},${a.z}`);
      t.ticks(1);
      t.expect(
        !(t.cmd('trigger hides').hides as number[]).includes(0),
        'not with a survivor standing on it',
      );
      const ids = DIFFICULTIES.map((d) => d.id as DifficultyId);
      for (const d of ids)
        for (let n = 1; n < 4; n++)
          t.expect(fillChance(n + 1, d) >= fillChance(n, d), `fill grows with the team (${d})`);
      for (let n = 1; n <= 4; n++)
        for (let k = 1; k < ids.length; k++)
          t.expect(
            fillChance(n, ids[k]) >= fillChance(n, ids[k - 1]),
            'fill grows with difficulty',
          );
      t.log(
        `fill solo easy ${fillChance(1, 'easy').toFixed(2)}, 4p normal ${fillChance(4, 'normal').toFixed(2)}, 4p nightmare ${fillChance(4, 'nightmare').toFixed(2)}`,
      );
    },
  }),
  scenario({
    name: 'ch5-types-intro',
    about:
      'The Under-Bed and the Hardhat never come in chapters 1-4 on any difficulty; ch5a rolls Hardhats as a share of its commons and fills its hide spots',
    run(t) {
      for (const d of DIFFICULTIES)
        for (let ch = 0; ch < 4; ch++)
          for (const f of [0, 0.5, 1]) {
            const pos = ch + f + DIFFICULTY[d.id as DifficultyId].intro;
            t.expect(
              !introduced(ZT.HARDHAT, pos, ch) && !introduced(ZT.UNDERBED, pos, ch),
              `nothing new in chapter ${ch + 1} at ${f} on ${d.id}`,
            );
          }
      t.expect(introduced(ZT.HARDHAT, 4, 4), 'Hardhats from the start of ch5a on Normal');
      t.eq(INTRO.from[ZT.UNDERBED], 4, 'Under-Beds from ch5a');
      // Real rooms: chapter 4 at its very end on Nightmare rolls no Hardhat; ch5a rolls them at DIRECTOR.uncommon's share.
      const real = Math.random;
      type Peek = { routeBest: number; destroy(): void; commonType(): number };
      const late = new Room('I4', 3, false, -1, false, 'nightmare') as unknown as Peek;
      late.destroy();
      late.routeBest = 1e9;
      let n4 = 0,
        n5 = 0;
      for (let i = 0; i < 4000; i++) if (late.commonType() === ZT.HARDHAT) n4++;
      const c5 = new Room('I5', 4, false, -1, false, 'normal');
      c5.destroy();
      for (let i = 0; i < 4000; i++) if (c5.commonType() === ZT.HARDHAT) n5++;
      Math.random = real;
      t.eq(n4, 0, 'no Hardhat at the end of chapter 4 on Nightmare');
      t.expect(n5 > 4000 * 0.05 && n5 < 4000 * 0.11, `ch5a: ${n5} Hardhats in 4000 commons`);
      t.log(`ch5a Hardhat share ${(n5 / 40).toFixed(1)}%`);
    },
  }),
  scenario({
    name: 'kit-stargazer-horde',
    about:
      'The Stargazer pierces a column three deep and drops a far special in one body round, yet clears a horde slower than an auto rifle on body shots',
    run(t) {
      t.cmd('god on');
      t.cmd('give stargazer');
      t.cmd('tp arena');
      const sg = WEAPONS.find((w) => w.id === 'stargazer')!,
        rf = WEAPONS.find((w) => w.id === 'rifle')!;
      const col = [4, 5.5, 7, 8.5, 10].map((d) => t.spawn(`walker ahead ahead=${d} frozen`)[0]);
      t.run(0.5); // the shot clock of a survivor who just arrived
      t.room.onMessage(t.me, {
        t: 'f',
        w: WEAPONS.indexOf(sg),
        h: col.map((z) => [z.id, 1, 0]),
        e: [col[4].x, col[4].y + 1, col[4].z],
      });
      t.ticks(1);
      t.eq(
        col.filter((z) => z.hp <= 0).length,
        sg.pierce,
        `one round through ${sg.pierce} of a column of 5`,
      );
      // Sustained clearing of a horde in a line (every round through `pierce`), against the rifle's body shots.
      const cycle = (w: typeof sg) => w.mag * w.rate + w.reload;
      const walker = ZTYPES[ZT.WALKER].hp;
      const sgRate =
        (sg.mag / cycle(sg)) *
        sg.pierce *
        Math.min(1, Math.floor(shotDamage(sg, ZT.WALKER, 1, 0, 10) / walker));
      const rfRate = rf.mag / cycle(rf) / Math.ceil(walker / shotDamage(rf, ZT.WALKER, 1, 0, 10));
      t.expect(
        sgRate < rfRate,
        `Stargazer ${sgRate.toFixed(2)} commons/s < rifle ${rfRate.toFixed(2)}`,
      );
      // Its job: a far special in one body round, no falloff.
      const [lp] = t.spawn('leaper ahead ahead=40 frozen'),
        far = Math.hypot(lp.x - t.me.x, lp.z - t.me.z);
      t.run(sg.rate + 0.1);
      t.fire(t.me, lp, { w: 'stargazer' });
      t.ticks(1);
      t.expect(far > 30 && lp.hp <= 0, `a Leaper ${far.toFixed(0)} m off in one body round`);
      t.log(`horde: Stargazer ${sgRate.toFixed(2)}/s, rifle ${rfRate.toFixed(2)}/s (body)`);
    },
  }),
  scenario({
    name: 'kit-espresso-clock',
    about: 'Another Espresso restarts the buzz clock; going down ends it',
    run(t) {
      t.cmd('god on');
      const k = MEDS.findIndex((m) => m.id === 'espresso');
      t.cmd('give espresso');
      t.room.onMessage(t.me, { t: 'h', k });
      t.ticks(1);
      t.run(5);
      t.cmd('give espresso');
      t.room.onMessage(t.me, { t: 'h', k });
      t.ticks(1);
      t.expect(
        Math.abs(t.me.buzzT - (MEDS[k].boost ?? 0)) < 0.1,
        'a second one starts the clock again',
      );
      t.cmd('god off');
      t.cmd('hp 1');
      const [w] = t.spawn('walker ahead ahead=1');
      t.until(() => t.me.st === PSTATE.DOWN, 5, 'down');
      t.ticks(1);
      t.expect(!(status(t, t.me) & PSTATUS.BUZZ), 'the buzz is gone with the down');
      t.room.remove(w);
    },
  }),
  scenario({
    name: 'host-stagger-openspot',
    about:
      'BossHost.stagger slides a common off balance (bosses never), BossHost.openSpot finds open floor next to a prop',
    run(t) {
      t.cmd('god on');
      t.cmd('tp arena');
      const [w] = t.spawn('walker ahead ahead=6 frozen'),
        x0 = w.x;
      t.room.stagger(w, 1, 6, 0);
      t.eq(w.st, ZSTATE.STAGGER, 'staggered');
      t.cmd('freeze off');
      t.run(0.5);
      t.expect(w.x - x0 > 1, `slid ${(w.x - x0).toFixed(2)} m`);
      const [br] = t.spawn('brute ahead ahead=12 frozen');
      t.room.stagger(br, 1, 6, 0);
      t.eq(br.stun, 0, 'a boss is never staggered');
      const hd = t.room.L.def.hides[TEST_HIDES.car],
        under = { x: (hd.tx + 0.5) * 2, z: (hd.tz + 0.5) * 2 };
      const o = t.room.openSpot(under.x, hd.y, under.z);
      t.expect(!t.room.L.boxBlocked(o.x, o.y, o.z, 0.4, t.room.doors), 'the spot is open floor');
      t.expect(Math.hypot(o.x - under.x, o.z - under.z) <= 2.9, 'next to the car');
    },
  }),
  scenario({
    name: 'underbed-rooted-anim',
    about:
      "A survivor rooted by an Under-Bed still shows teammates their reload and scope (ANIM bits); a medkit's does not show, and any other hold shows only the torch",
    run(t) {
      t.cmd('god on');
      const z = hidden(t, TEST_HIDES.car),
        f = front(t, TEST_HIDES.car, 1.5);
      t.cmd(`tp ${f.x},${f.z}`);
      t.until(() => t.me.pinned === z.id, 2, 'the grab');
      const anim = (a: number) => {
        t.room.onMessage(t.me, { t: 'p', x: t.me.x, y: t.me.y, z: t.me.z, ry: 0, rx: 0, w: 0, a });
        return (t.room as unknown as { animOf(p: Player): number }).animOf(t.me);
      };
      t.eq(
        anim(ANIM.TORCH | ANIM.RELOAD | ANIM.SCOPE | ANIM.HEAL),
        ANIM.TORCH | ANIM.RELOAD | ANIM.SCOPE,
        'rooted: torch, reload and scope are echoed, a heal is not',
      );
      // Free again: everything of theirs is echoed, as before.
      t.room.damageZombie(z, 1e6, null, false);
      t.ticks(2);
      t.expect(!t.me.pinned, 'free');
      t.eq(
        anim(ANIM.TORCH | ANIM.RELOAD | ANIM.HEAL),
        ANIM.TORCH | ANIM.RELOAD | ANIM.HEAL,
        'free: all their own bits',
      );
      // Any other pin (a Charger's): only the torch, as before.
      t.cmd('god on');
      const [c] = t.spawn('charger ahead ahead=3 frozen');
      t.room.grab(c, t.me);
      t.expect(t.me.pinned === c.id, 'pinned by a Charger');
      t.eq(
        anim(ANIM.TORCH | ANIM.RELOAD | ANIM.SCOPE),
        ANIM.TORCH,
        'held by anything else: only the torch',
      );
    },
  }),
  scenario({
    name: 'dev-boss-spawn',
    about:
      'The dev boss spawn (`?boss=snorer`, a dbgz message) puts a signature boss on open floor that takes its whole body, facing whoever asked',
    run(t) {
      // Asked for a spot in a wall, a few metres from the tester in the hub.
      t.cmd('tp arena');
      const me = t.me,
        L = t.room.L;
      let wx = 0,
        wz = 0;
      for (let r = 2; r < 40 && !wx; r++)
        for (const [dx, dz] of [
          [r, 0],
          [-r, 0],
          [0, r],
          [0, -r],
        ]) {
          const x = me.x + dx,
            z = me.z + dz;
          if (
            L.inBounds(Math.floor(x / 2), Math.floor(z / 2)) &&
            L.solidAt(Math.floor(x / 2), Math.floor(z / 2), t.room.doors, 0)
          ) {
            wx = x;
            wz = z;
            break;
          }
        }
      t.expect(wx, 'a wall near the tester');
      t.room.onMessage(me, { t: 'dbgz', zt: ZT.SNORER, x: wx, z: wz });
      t.ticks(2);
      const z = t.zombies('snorer')[0];
      t.expect(z, 'the Snorer is spawned even though the spot asked for is in a wall');
      t.expect(
        !L.boxBlocked(z.x, z.y, z.z, ZTYPES[ZT.SNORER].radius, t.room.doors),
        'his whole body is on open floor',
      );
      const want = Math.atan2(-(me.x - z.x), -(me.z - z.z)),
        off = Math.abs(Math.atan2(Math.sin(z.ry - want), Math.cos(z.ry - want)));
      t.expect(off < 0.01, `he faces the survivor who asked (off by ${off.toFixed(2)} rad)`);
      t.expect(
        t.events('boss').some((e) => e[2] === z.id),
        "'boss' announced",
      );
    },
  }),
];
