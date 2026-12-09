// The chapters' signature-boss steps (docs/campaign.md 1.11a, 2.5a, 3.9c, 4.10a). The step-boss-* scenarios
// (bosses.ts) check the Step.boss mechanism in the Testing Room; these check each chapter's placement on the real map:
// jumping to the step (the dev jump, the team where the step before ended) brings that boss, announced, at its
// authored bossAt with its scaled health; it can walk to the team; and its arena has no cheese spot: every walkable
// tile in the arena is within swing reach of a spot the boss's own body (ZTYPES radius) can get to from where it stands.
import { scenario } from './kit';
import { Room } from '../../server/room';
import { BOSS_TYPE, type BossId } from '../../shared/bosses';
import { ZTYPES, TILE } from '../../shared/constants';
import { cellOf, type Rect } from '../../shared/level';
import type { GameEvent, ServerMsg } from '../../shared/protocol';

/** Per chapter: the boss and the arena it is placed for (tile rect and storey). */
const ARENAS: { ch: number; boss: BossId; arena: Rect & { lv: number } }[] = [
  { ch: 0, boss: 'snacker', arena: { x0: 46, z0: 30, x1: 79, z1: 38, lv: 0 } }, // the night market's food court
  { ch: 1, boss: 'nurse', arena: { x0: 4, z0: 5, x1: 50, z1: 35, lv: 2 } }, // Sleep Clinic reception and pod ward
  { ch: 2, boss: 'pillow', arena: { x0: 158, z0: 86, x1: 177, z1: 115, lv: 0 } }, // the Hush Works loading yard
  { ch: 3, boss: 'bell', arena: { x0: 111, z0: 123, x1: 145, z1: 146, lv: 1 } }, // the transmitter compound yard
];

export default ARENAS.map(({ ch, boss, arena }) =>
  scenario({
    name: `chapter-boss-${boss}`,
    about: `chapter ${ch + 1}'s ${boss} step brings it at bossAt; it reaches the team and every arena tile`,
    run(t) {
      const events: GameEvent[] = [];
      const ws = {
        readyState: 1,
        send(raw: string) {
          const m = JSON.parse(raw) as ServerMsg;
          if (m.t === 's') events.push(...m.ev);
        },
      };
      const room = new Room(`CB${ch}`, ch, true);
      room.destroy();
      try {
        const p = room.addPlayer(ws as never, 'Tester')!;
        const tick = (n: number) => {
          for (let i = 0; i < n; i++) room.tick(1 / 30);
        };
        tick(5);
        room.onMessage(p, { t: 'dbgf', god: 1 });
        const L = room.L,
          steps = L.def.steps,
          k = steps.findIndex((s) => s.boss);
        t.expect(k >= 0, `chapter ${ch + 1} has a boss step`);
        t.eq(steps.filter((s) => s.boss).length, 1, 'boss steps in the chapter');
        const step = steps[k],
          type = BOSS_TYPE[boss];
        t.eq(step.boss, boss, 'its boss');
        t.expect(!step.brute, 'not on the Brute step');
        const ba = step.bossAt ?? t.fail('the boss step has no bossAt'),
          at = { x: ba.x, y: ba.y ?? 0, z: ba.z };
        t.eq(L.storeyOf(at.y), arena.lv, 'bossAt storey');
        t.expect(L.inRect(at.x, at.y, at.z, arena), 'bossAt inside its arena');

        room.onMessage(p, { t: 'dbg', step: k });
        let z = [...room.zombies.values()].find((q) => q.type === type);
        for (let i = 0; i < 60 && !z; i++) {
          tick(1);
          z = [...room.zombies.values()].find((q) => q.type === type);
        }
        if (!z) return t.fail(`the ${boss} did not come when step ${k + 1} began`);
        tick(2); // the snapshot carrying 'boss'
        t.expect(
          Math.hypot(z.x - at.x, z.z - at.z) < 2.5 && Math.abs(z.y - at.y) < 1,
          `${boss} at bossAt (${z.x.toFixed(1)}, ${z.z.toFixed(1)})`,
        );
        t.expect(
          events.some((e) => e[0] === 'boss' && e[1] === type && e[2] === z!.id),
          "'boss' event",
        );
        t.expect(
          room.pathTiles(at, { x: p.x, y: p.gy, z: p.z }, 400) < 400,
          'it can walk to the team',
        );

        // No cheese: flood the tiles the boss's body fits on (its radius, from bossAt, 8-way with no corner cutting),
        // then every walkable arena tile must be within its swing of one of them.
        // Only tiles the team can walk to count (not a burst room or a roof-access flight behind a closed door).
        const T = ZTYPES[type],
          open = room.doors,
          team = L.distanceField([L.nodeAt(p.x, p.gy, p.z)], open);
        const key = (x: number, zz: number) => zz * L.W + x;
        const fits = (x: number, zz: number) => {
          if (!L.inBounds(x, zz)) return false;
          const n = L.node(x, zz, arena.lv),
            cx = (x + 0.5) * TILE,
            cz = (zz + 0.5) * TILE;
          return (
            !L.blocked(n, open) && !L.boxBlocked(cx, L.heightAt(n, cx, cz), cz, T.radius, open)
          );
        };
        const seen = new Set<number>(),
          q: [number, number][] = [[cellOf(at.x), cellOf(at.z)]];
        t.expect(fits(q[0][0], q[0][1]), 'the boss fits where it stands');
        seen.add(key(q[0][0], q[0][1]));
        const pad = 12;
        while (q.length) {
          const [x, zz] = q.pop()!;
          for (let dz = -1; dz <= 1; dz++)
            for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx,
                nz = zz + dz;
              if ((!dx && !dz) || seen.has(key(nx, nz))) continue;
              if (
                nx < arena.x0 - pad ||
                nx > arena.x1 + pad ||
                nz < arena.z0 - pad ||
                nz > arena.z1 + pad
              )
                continue;
              if (!fits(nx, nz) || (dx && dz && (!fits(x + dx, zz) || !fits(x, zz + dz)))) continue;
              seen.add(key(nx, nz));
              q.push([nx, nz]);
            }
        }
        const reach = Math.max(T.range, TILE) + 0.3,
          bad: string[] = [];
        let walk = 0;
        for (let zz = arena.z0; zz <= arena.z1; zz++)
          for (let x = arena.x0; x <= arena.x1; x++) {
            const n = L.node(x, zz, arena.lv);
            if (L.blocked(n, open) || !L.walkable(n) || team[n] >= 32767) continue;
            walk++;
            let ok = false;
            for (let dz = -2; dz <= 2 && !ok; dz++)
              for (let dx = -2; dx <= 2 && !ok; dx++)
                if (seen.has(key(x + dx, zz + dz)) && Math.hypot(dx, dz) * TILE <= reach) ok = true;
            if (!ok) bad.push(`${x},${zz}`);
          }
        t.expect(
          !bad.length,
          `arena tiles out of the ${boss}'s reach: ${bad.slice(0, 12).join(' ')}${bad.length > 12 ? ' ...' : ''}`,
        );
        t.log(
          `step ${k + 1} "${step.objective}": ${walk} arena tiles, ${seen.size} it can stand on`,
        );
      } finally {
        room.destroy();
      }
    },
  }),
);
