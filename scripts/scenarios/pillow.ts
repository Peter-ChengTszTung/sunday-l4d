// Pillow Pile (server/bosses/pillow.ts): the 1 -> 2 -> 4 split, commons released, fire/blast bonus, no chain
// knockdown, and split pieces going for different survivors.
import { scenario, type T } from './kit';
import { BFX, PILLOW } from '../../shared/bosses';
import { ZT, ZTYPES, isCommon } from '../../shared/constants';
import { cellOf } from '../../shared/level';
import type { Zombie } from '../../server/types';

const bfx = (t: T, fx: number) => t.events('bfx').filter((e) => e[2] === fx);
const hit = (t: T, z: Zombie, dmg: number, kind: 'bullet' | 'fire' | 'blast' = 'bullet') =>
  t.room.damageZombie(z, dmg, t.me, false, { kind, sx: t.me.x, sz: t.me.z });
const piles = (t: T, type: number) => t.zombies(ZTYPES[type].id);
/** On open floor where it stands (its node is walkable and its body fits). */
function open(t: T, z: Zombie): boolean {
  const L = t.room.L;
  return (
    L.inBounds(cellOf(z.x), cellOf(z.z)) &&
    !L.blocked(L.nodeAt(z.x, z.y, z.z), t.room.doors) &&
    !L.boxBlocked(z.x, z.y, z.z, ZTYPES[z.type].radius, t.room.doors)
  );
}

export default [
  scenario({
    name: 'pillow-split-chain',
    about:
      'Large splits at half into 2 medium, each into 2 small; smalls release 5-7 commons; 8400 damage in all at 4p Normal',
    run(t) {
      t.cmd('survivors 4');
      t.cmd('god on');
      t.cmd('tp arena');
      const [L] = t.spawn('pillow arena');
      t.eq(L.hp, 4200, 'large health at 4p Normal');
      let dealt = 0;
      const deal = (z: Zombie, d: number) => {
        const h0 = z.hp;
        hit(t, z, d);
        dealt += h0 - z.hp;
      };
      deal(L, 1000);
      t.eq(piles(t, ZT.PILLOW_M).length, 0, 'no split above half');
      deal(L, 7000); // overkill stops at the split line
      t.ticks(1);
      t.expect(!t.zombie(L.id), 'large removed');
      t.expect(!t.events('zdie').some((e) => e[1] === L.id), 'no death for a split');
      t.expect(
        bfx(t, BFX.SPLIT).some((e) => e[1] === L.id && e[6] === ZT.PILLOW_L && e[7] === 2),
        'SPLIT bfx',
      );
      const M = piles(t, ZT.PILLOW_M);
      t.eq(M.length, 2, 'two medium');
      for (const m of M) {
        t.eq(m.hp, 2100, 'medium health');
        t.expect(open(t, m), `medium on open floor (${m.x.toFixed(1)}, ${m.z.toFixed(1)})`);
      }
      t.run(PILLOW.spreadTime + 0.1);
      const gap = Math.hypot(M[0].x - M[1].x, M[0].z - M[1].z);
      t.expect(gap > ZTYPES[ZT.PILLOW_M].radius * 2, `mediums spread apart (${gap.toFixed(2)} m)`);
      for (const m of M) deal(m, 1500);
      t.ticks(1);
      const S = piles(t, ZT.PILLOW_S);
      t.eq(S.length, 4, 'four small');
      for (const s of S) {
        t.eq(s.hp, 1050, 'small health');
        t.expect(open(t, s), 'small on open floor');
      }
      const commons0 = t.zombies().filter((z) => isCommon(z.type)).length;
      for (const s of S) deal(s, 1050);
      t.ticks(1);
      t.eq(dealt, 8400, 'total damage to clear the pile');
      t.eq(
        t.zombies().filter((z) => z.type >= ZT.PILLOW_L && z.type <= ZT.PILLOW_S).length,
        0,
        'no piles left',
      );
      const rel = bfx(t, BFX.RELEASE);
      t.eq(rel.length, 4, 'a RELEASE per small');
      for (const e of rel)
        t.expect(
          (e[6] as number) >= PILLOW.release[0] && (e[6] as number) <= PILLOW.release[1],
          `released ${e[6]} commons`,
        );
      const released = rel.reduce((a, e) => a + (e[6] as number), 0);
      t.eq(
        t.zombies().filter((z) => isCommon(z.type)).length - commons0,
        released,
        'commons standing',
      );
      t.expect(
        t.events('msg').some((e) => e[1] === 'The Pillow Pile is down!'),
        'feed line once all are gone',
      );
      t.log(`released ${released} commons`);
    },
  }),
  scenario({
    name: 'pillow-fire-bonus',
    about: 'Fire and blast hits do x1.5 to a pile, bullets x1; hits throw feathers (BFX.FEATHERS)',
    run(t) {
      t.cmd('survivors 4');
      t.cmd('tp arena');
      const [z] = t.spawn('pillow arena frozen');
      let h0 = z.hp;
      hit(t, z, 100, 'bullet');
      t.eq(h0 - z.hp, 100, 'bullet x1');
      h0 = z.hp;
      t.run(0.3);
      hit(t, z, 100, 'fire');
      t.eq(h0 - z.hp, 150, 'fire x1.5');
      h0 = z.hp;
      t.run(0.3);
      hit(t, z, 100, 'blast');
      t.eq(h0 - z.hp, 150, 'blast x1.5');
      t.ticks(1); // events made between steps are recorded with the next one
      const f = bfx(t, BFX.FEATHERS);
      t.eq(f.length, 3, 'feathers per hit (spaced past featherEvery)');
      t.eq(f[1][7], 1, 'fire feathers flagged');
      hit(t, z, 1, 'bullet');
      t.ticks(1);
      t.eq(bfx(t, BFX.FEATHERS).length, 3, 'feathers throttled');
    },
  }),
  scenario({
    name: 'pillow-no-chain-knockdown',
    about:
      'Four small piles on one survivor: crushes knock them down, but never again within PILLOW.crushCd',
    run(t) {
      t.cmd('survivors 4'); // bench bots: never targeted
      t.cmd('god on');
      t.cmd('tp arena');
      t.spawn('pillowS ahead ahead=3 4');
      t.run(8);
      const kd = t.sb.query('kd').filter((r) => r.ev[1] === t.me.id && (r.ev[2] as number) > 0);
      t.expect(kd.length >= 2, `crushed more than once (${kd.length})`);
      for (let i = 1; i < kd.length; i++)
        t.expect(
          kd[i].t - kd[i - 1].t >= PILLOW.crushCd - 1e-6,
          `knockdowns ${(kd[i].t - kd[i - 1].t).toFixed(2)} s apart`,
        );
      const crushes = t.events('bfx').filter((e) => e[2] === BFX.CRUSH && e[6] === t.me.id).length;
      t.eq(crushes, kd.length, 'one CRUSH per knockdown');
      t.log(`${kd.length} knockdowns in 8 s`);
    },
  }),
  scenario({
    name: 'pillow-split-targets',
    about: 'The two pieces of a split go for different survivors and both reach their own',
    run(t) {
      t.cmd('god on');
      t.cmd('tp 16,50');
      t.cmd('bot add Buddy stand');
      t.cmd('tp 44,50 Buddy');
      t.cmd('god on Buddy');
      const bud = t.player('Buddy');
      const [m] = t.spawn('pillowM 30,30');
      hit(t, m, 2000);
      t.ticks(1);
      const S = piles(t, ZT.PILLOW_S);
      t.eq(S.length, 2, 'two small');
      const tg = new Set(S.map((s) => s.target));
      t.expect(tg.has(t.me.id) && tg.has(bud.id), `targets ${[...tg]} are the tester and the bot`);
      t.until(
        () =>
          S.every((s) => {
            const p = s.target === t.me.id ? t.me : bud;
            return Math.hypot(s.x - p.x, s.z - p.z) < 2;
          }),
        10,
        'each piece reaches its own survivor',
      );
    },
  }),
];
