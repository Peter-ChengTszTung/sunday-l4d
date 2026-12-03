// Charger lining up its rush (Room.chargerRush): a fresh Charger, its spawn cooldown left as rolled, with the tester
// inside CHARGER.minRange when that runs out. Before the fix it walked in and swatted for the rest of its life.
import { scenario, DT, type T } from './kit';
import { CHARGER, ZSTATE, ZTYPES, ZT } from '../../shared/constants';
import type { Zombie } from '../../server/types';
import { POS } from '../../server/tuning';

const SWAT = ZTYPES[ZT.CHARGER].cd;
const dist = (t: T, z: Zombie): number => Math.hypot(z.x - t.me.x, z.z - t.me.z);
/** A time bound in s, rounded up to a tenth (readable in a timeout message). */
const within = (s: number): number => Math.ceil(s * 10) / 10;

/** Step until it starts its windup (fails after `max` s), then through the windup into the rush; checks the windup ran in full. */
function windupThenRush(t: T, z: Zombie, max: number, what: string): { at: number; d: number } {
  t.until(() => z.st === ZSTATE.WINDUP, max, what);
  const at = t.time,
    d = dist(t, z);
  t.until(() => z.st !== ZSTATE.WINDUP, CHARGER.windup + 0.2, 'the windup ends');
  t.eq(z.st, ZSTATE.CHARGE, 'the windup ends in a rush');
  t.expect(t.time - at >= CHARGER.windup - DT, `a full windup (${(t.time - at).toFixed(2)} s)`);
  return { at, d };
}

export default [
  scenario({
    name: 'charger-close-backoff',
    about:
      'A fresh Charger 3 m from the tester (cooldown as rolled) swats, backs off past minRange as the rush comes ready, winds up and pins them',
    run(t) {
      t.cmd('god on');
      t.cmd('tp corridor');
      const s = t.spot('corridor.stand');
      // 3 m up the corridor from the tester, who has the wall bay 1 m behind them.
      const [z] = t.spawn(`charger ${s.x.toFixed(2)},${(s.z + 3).toFixed(2)} target=me`);
      const sp0 = z.sp;
      t.expect(sp0 > POS.ready, `spawned with its rush on cooldown (${sp0.toFixed(2)} s)`);
      // The broken case: they are inside minRange for the whole cooldown, up to when it starts lining up.
      t.until(
        () => {
          t.expect(
            dist(t, z) <= CHARGER.minRange,
            `inside minRange while the rush recovers (${dist(t, z).toFixed(2)} m)`,
          );
          return z.sp <= POS.ready;
        },
        within(sp0 + SWAT),
        'the rush comes nearly ready',
      );
      const { at, d } = windupThenRush(t, z, CHARGER.backOff + SWAT + 0.5, 'the Charger winds up');
      t.expect(d > CHARGER.minRange, `it got room first (${d.toFixed(2)} m)`);
      t.until(() => t.me.pinned === z.id, 1.5, 'the rush pins the tester');
      t.log(
        `cooldown ${sp0.toFixed(2)} s, windup ${at.toFixed(2)} s in at ${d.toFixed(2)} m, pinned ${t.time.toFixed(2)} s in`,
      );
    },
  }),
  scenario({
    name: 'charger-close-crowded',
    about:
      'A tester who stays on top of a fresh Charger (no room to back off into) still gets a full windup and a rush, CHARGER.backOff s after it comes ready',
    run(t) {
      t.cmd('god on');
      t.cmd('tp corridor');
      const s = t.spot('corridor.stand');
      const [z] = t.spawn(`charger ${s.x.toFixed(2)},${(s.z + 2).toFixed(2)} target=me`);
      t.expect(z.sp > 0, 'spawned with its rush on cooldown');
      // Keep within 2.5 m of it, on the wall side, until it winds up.
      const crowd = (): void => {
        if (z.st !== ZSTATE.WINDUP && z.st !== ZSTATE.CHARGE && dist(t, z) > 2.5)
          t.cmd(`tp ${z.x.toFixed(2)},${(z.z - 2).toFixed(2)}`);
      };
      t.until(
        () => {
          crowd();
          return z.sp <= 0;
        },
        within(z.sp + SWAT),
        'the rush comes ready',
      );
      const ready = t.time;
      t.expect(
        dist(t, z) <= CHARGER.minRange,
        `inside minRange when the rush comes ready (${dist(t, z).toFixed(2)} m)`,
      );
      // A swat begun before the rush came ready may finish; none starts after.
      let prev = z.st;
      t.until(
        () => {
          crowd();
          t.expect(
            z.st !== ZSTATE.ATTACK || prev === ZSTATE.ATTACK,
            'no new swat while the rush is ready',
          );
          prev = z.st;
          return z.st === ZSTATE.WINDUP;
        },
        CHARGER.backOff + SWAT + 0.2,
        'the Charger winds up',
      );
      const at = t.time,
        d = dist(t, z);
      t.expect(d <= CHARGER.minRange, `wound up close (${d.toFixed(2)} m)`);
      t.expect(
        at - ready >= CHARGER.backOff - DT,
        `it tried for room first (${(at - ready).toFixed(2)} s)`,
      );
      t.until(() => z.st !== ZSTATE.WINDUP, CHARGER.windup + 0.2, 'the windup ends');
      t.eq(z.st, ZSTATE.CHARGE, 'the windup ends in a rush');
      t.expect(t.time - at >= CHARGER.windup - DT, 'a full windup');
      const t0 = t.time;
      t.until(
        () => t.me.pinned === z.id || t.events('kb', t0).some((e) => e[1] === t.me.id),
        1,
        'the rush hits the tester',
      );
      t.log(
        `ready ${ready.toFixed(2)} s, windup ${(at - ready).toFixed(2)} s later at ${d.toFixed(2)} m`,
      );
    },
  }),
];
