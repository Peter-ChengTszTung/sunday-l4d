// Midnight Snacker (server/bosses/snacker.ts): the inhale cone and pillars, the swallow, teammate belly break,
// shooting yourself out, and the 6 s spit.
import { scenario, DT, type T } from './kit';
import { PLAYER, PSTATE, PSTATUS, ZSTATE } from '../../shared/constants';
import { BACT, BFX, BFLAG, BPART, SNACKER, auxAct, auxFlags } from '../../shared/bosses';
import type { Player, Zombie } from '../../server/types';

// Pillar hall: the Snacker between two pillar rows facing south at the tester; Hidden is 23 degrees off the axis,
// 7 m out, behind the pillar at x 102-106, z 44-48 (in the cone, out of sight); Side is beside it, in sight, out of
// the cone. Found by searching the map's line of sight (all three spots open).
const AT = { x: 107, z: 42.5 },
  ME = { x: 107, z: 49 },
  HIDDEN = { x: 104.27, z: 48.95 },
  SIDE = { x: 112, z: 42.5 };

/** Spawn the Snacker at `at` going only for the tester, its inhale ready now. */
function snackerAt(t: T, at: { x: number; z: number }): Zombie {
  const [z] = t.spawn(`snacker ${at.x},${at.z} target=me`);
  (z.bs as { cd: number }).cd = 0;
  return z;
}

/**
 * Step `secs` like a client would: survivors with a live 'pull' move toward its point at its speed (what
 * client/src/main.ts does), sliding on walls. Stops early when `stop` holds.
 */
function pulled(t: T, secs: number, stop: () => boolean = () => false): void {
  const live = new Map<number, { x: number; z: number; v: number; until: number }>();
  let seen = t.events('pull').length;
  for (let i = 0; i < Math.round(secs / DT) && !stop(); i++) {
    t.ticks(1);
    const ev = t.events('pull');
    for (; seen < ev.length; seen++) {
      const [, pid, x, z, v, s] = ev[seen] as [string, number, number, number, number, number];
      if (s > 0) live.set(pid, { x, z, v, until: t.time + s });
      else live.delete(pid);
    }
    for (const [pid, d] of live) {
      const p = t.room.players.get(pid);
      if (!p || t.time > d.until || p.pinned || p.st !== PSTATE.ALIVE) {
        live.delete(pid);
        continue;
      }
      const dx = d.x - p.x,
        dz = d.z - p.z,
        len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      const step = Math.min(len, d.v * DT),
        pos = { x: p.x, y: p.gy, z: p.z };
      t.room.L.moveSlide(pos, (dx / len) * step, (dz / len) * step, PLAYER.radius, t.room.doors);
      t.room.onMessage(p, { t: 'p', x: pos.x, y: pos.y, z: pos.z, ry: p.ry, rx: 0, w: p.w, a: 0 });
    }
  }
}

const bfx = (t: T, fx: number) => t.events('bfx').filter((e) => e[2] === fx);
const swallowed = (t: T, p: Player) =>
  (t.state().players.find((q) => q.id === p.id)!.status & PSTATUS.SWALLOWED) !== 0;

/** Tester at ME, the Snacker 6.5 m north: run the inhale with client pulls until they are inside. */
function getSwallowed(t: T): Zombie {
  t.cmd(`tp ${ME.x},${ME.z}`);
  const z = snackerAt(t, AT);
  t.ticks(1);
  t.expect(bfx(t, BFX.INHALE_WINDUP).length === 1, 'inhale windup telegraphed');
  pulled(t, SNACKER.inhaleWindup + SNACKER.inhaleTime, () => !!t.me.pinned);
  t.expect(t.me.pinned === z.id && swallowed(t, t.me), 'tester swallowed');
  t.eq(auxAct(z.aux), BACT.snacker.CHEW, 'act CHEW');
  t.expect(auxFlags(z.aux) & BFLAG.SNACKER_FULL, 'belly glowing (FULL)');
  return z;
}

export default [
  scenario({
    name: 'snacker-inhale-cone',
    about:
      'The inhale telegraphs, then pulls the survivor in the cone, not one behind a pillar or one beside it',
    run(t) {
      t.cmd('god on all');
      t.cmd('bot add Hidden stand');
      t.cmd('bot add Side stand');
      t.cmd(`tp ${ME.x},${ME.z}`);
      t.cmd(`tp ${HIDDEN.x},${HIDDEN.z} Hidden`);
      t.cmd(`tp ${SIDE.x},${SIDE.z} Side`);
      const hidden = t.player('Hidden'),
        side = t.player('Side');
      const z = snackerAt(t, AT);
      t.ticks(1);
      const w = bfx(t, BFX.INHALE_WINDUP)[0];
      t.expect(w, 'INHALE_WINDUP sent');
      t.eq(w[6], SNACKER.inhaleWindup, 'windup seconds');
      t.eq(auxAct(z.aux), BACT.snacker.INHALE_WINDUP, 'act INHALE_WINDUP');
      t.run(SNACKER.inhaleWindup * 0.9);
      t.eq(t.events('pull').length, 0, 'no pull during the windup');
      t.until(() => bfx(t, BFX.INHALE).length > 0, 0.5, 'INHALE');
      t.run(1);
      const pulls = t.events('pull').filter((e) => (e[5] as number) > 0);
      t.expect(
        pulls.some((e) => e[1] === t.me.id),
        'tester (in the cone, in sight) pulled',
      );
      t.expect(!pulls.some((e) => e[1] === hidden.id), 'Hidden (behind the pillar) not pulled');
      t.expect(!pulls.some((e) => e[1] === side.id), 'Side (out of the cone) not pulled');
      t.expect(
        pulls.every(
          (e) =>
            Math.hypot((e[2] as number) - z.x, (e[3] as number) - z.z) < 0.1 &&
            e[4] === SNACKER.pull,
        ),
        'pulled toward it at SNACKER.pull',
      );
      // Step out of the cone: the pull stops at once.
      t.cmd(`tp ${AT.x + 5},${AT.z + 3}`);
      t.ticks(2);
      t.expect(
        t.events('pull').some((e) => e[1] === t.me.id && e[5] === 0),
        'pull stopped on leaving the cone',
      );
      t.until(() => auxAct(z.aux) === BACT.snacker.IDLE, SNACKER.inhaleTime, 'inhale over');
      t.expect(!t.me.pinned, 'nobody swallowed');
    },
  }),
  scenario({
    name: 'snacker-swallow-belly-break',
    about:
      'Pulled in and swallowed; a teammate shooting the glowing belly frees them and stuns the Snacker',
    run(t) {
      t.cmd('god on all');
      const z = getSwallowed(t);
      t.cmd('bot add Buddy stand');
      const buddy = t.player('Buddy');
      // In front of it, where the belly shows (server/combat.ts claimPart: a belly claim from behind its body is a body hit).
      t.cmd(`tp ${AT.x},${AT.z + 6} Buddy`);
      const hp0 = z.hp;
      // A body shot is not a belly shot.
      t.fire(buddy, z);
      t.ticks(4);
      t.eq(bfx(t, BFX.BELLY_HIT).length, 0, 'body shot: no belly progress');
      let shots = 0;
      while (t.me.pinned && shots < 20) {
        t.fire(buddy, z, { part: BPART.BELLY });
        t.ticks(4);
        shots++;
      }
      t.expect(!t.me.pinned && !swallowed(t, t.me), `freed by belly shots (${shots})`);
      const hits = bfx(t, BFX.BELLY_HIT);
      t.expect(
        hits.length === shots && hits.every((e) => e[6] === buddy.id),
        'BELLY_HIT per shot, from Buddy',
      );
      t.expect((hits.at(-1)![7] as number) >= 1, 'belly progress reached 1');
      const spit = bfx(t, BFX.SPIT).at(-1)!;
      t.eq(spit[7], 1, 'SPIT b = 1 (broken out)');
      t.eq(spit[6], t.me.id, 'SPIT victim');
      t.expect(
        z.stun > 1.5 &&
          auxAct(z.aux) === BACT.snacker.IDLE &&
          !(auxFlags(z.aux) & BFLAG.SNACKER_FULL),
        'stunned, belly empty',
      );
      t.expect(Math.hypot(t.me.x - z.x, t.me.z - z.z) > 1.2, 'spat out in front, not inside it');
      t.expect(z.hp < hp0 - SNACKER.bellyBreak * 0.9, 'belly hits also came off its health');
      t.log(`belly break in ${shots} rifle shots; hp ${hp0} -> ${Math.round(z.hp)}`);
      t.ticks(1);
      t.eq(z.st, ZSTATE.STAGGER, 'staggering');
    },
  }),
  scenario({
    name: 'snacker-belly-from-behind',
    about:
      'A belly claim from behind its body counts as a body hit (server/combat.ts claimPart); from in front it is a belly hit. One feed line for the swallow',
    run(t) {
      t.cmd('god on all');
      const z = getSwallowed(t);
      t.expect(
        !t.events('msg').some((e) => /swallowed/i.test(String(e[1]))),
        "no server feed line for the swallow (clients write their own on 'pin')",
      );
      t.cmd('bot add Buddy stand');
      const buddy = t.player('Buddy');
      // Straight behind it (it faces (-sin ry, -cos ry)), then straight in front; each shot right after the move.
      const at = (k: number) => {
        buddy.x = z.x + Math.sin(z.ry) * 6 * k;
        buddy.z = z.z + Math.cos(z.ry) * 6 * k;
      };
      at(1);
      t.fire(buddy, z, { part: BPART.BELLY });
      t.ticks(4);
      at(1);
      t.fire(buddy, z, { part: BPART.BELLY });
      t.ticks(4);
      t.eq(bfx(t, BFX.BELLY_HIT).length, 0, 'belly hits claimed from behind it');
      at(-1);
      t.fire(buddy, z, { part: BPART.BELLY });
      t.ticks(4);
      t.eq(bfx(t, BFX.BELLY_HIT).length, 1, 'belly hits claimed from in front');
    },
  }),
  scenario({
    name: 'snacker-self-shoot-out',
    about:
      'Alone and swallowed, the survivor shoots their way out from inside (x3) before the 6 s spit',
    run(t) {
      t.cmd('god on');
      const z = getSwallowed(t);
      const t0 = t.time;
      let shots = 0;
      while (t.me.pinned && shots < 10) {
        t.fire(t.me, z, { w: 'pistol' });
        t.ticks(6);
        shots++;
      }
      t.expect(!t.me.pinned, `shot out from inside (${shots} pistol shots)`);
      t.expect(t.time - t0 < SNACKER.holdMax, 'before the time-up spit');
      t.eq(bfx(t, BFX.SPIT).at(-1)![7], 1, 'SPIT b = 1');
      t.expect(z.stun > 0, 'Snacker stunned');
      t.log(`${shots} pistol shots from inside`);
    },
  }),
  scenario({
    name: 'snacker-auto-spit',
    about: 'Nobody helps: digested at 6 dps (quiet) and spat out after 6 s, no stun',
    run(t) {
      const z = getSwallowed(t);
      const hp0 = t.me.hp,
        t0 = t.time;
      t.until(() => !t.me.pinned, SNACKER.holdMax + 0.5, 'spat out');
      const held = t.time - t0,
        lost = hp0 - t.me.hp;
      t.expect(Math.abs(held - SNACKER.holdMax) < 0.2, `held ${held.toFixed(2)} s`);
      t.expect(
        Math.abs(lost - SNACKER.digestDps * SNACKER.holdMax) <=
          SNACKER.digestDps * SNACKER.digestEvery + 0.01,
        `digested ${lost} hp`,
      );
      t.expect(
        t.events('sizzle').some((e) => e[1] === t.me.id),
        'quiet damage (sizzle)',
      );
      t.eq(bfx(t, BFX.SPIT).at(-1)![7], 0, 'SPIT b = 0 (time up)');
      t.eq(z.stun, 0, 'no stun on a time-up spit');
      t.eq(t.me.st, PSTATE.ALIVE, 'still standing');
    },
  }),
  scenario({
    name: 'snacker-cheese-guard',
    about:
      'After 3 s with no walkable way to anyone it takes a quarter damage; normal again once it can walk to them',
    run(t) {
      t.cmd('god on');
      t.cmd(`tp ${ME.x},${ME.z}`);
      const z = snackerAt(t, AT),
        s = z.bs as { cd: number; stuck: number };
      s.cd = 99;
      const shot = () => {
        t.ticks(6);
        const h0 = z.hp;
        t.fire(t.me, z);
        t.ticks(1);
        return h0 - z.hp;
      };
      const full = shot();
      t.expect(full > 0, 'a plain shot lands');
      s.stuck = SNACKER.stuckAfter + 1; // as if the chase had found no way for 4 s
      t.cmd(`freeze on ${z.id}`);
      const cut = shot();
      t.expect(Math.abs(cut - full * SNACKER.stuckMul) < 0.5, `perched shot ${cut} vs ${full}`);
      t.cmd(`freeze off ${z.id}`);
      t.ticks(2); // it walks again: the guard is off
      t.eq(s.stuck, 0, 'stuck clock reset');
      const again = shot();
      t.expect(
        Math.abs(again - full) < 0.5,
        `full damage again (${again} vs ${full}, st ${z.st}, stuck ${s.stuck})`,
      );
    },
  }),
];
