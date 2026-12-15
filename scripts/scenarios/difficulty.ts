// Difficulty sets how hard encounters hit, never the director's pacing (server/tuning.ts DIFFICULTY), and
// back-to-back waves don't each come at full weight (MOB_RAMP, set pieces).
import { scenario } from './kit';
import { DIFFICULTIES, type DifficultyId } from '../../shared/constants';
import { DIFFICULTY, DIRECTOR, HORDE, MOB_RAMP, TRAP_HORDE } from '../../server/tuning';
import { Room } from '../../server/room';

/** Room internals these scenarios read (Room keeps them private). */
type Peek = {
  destroy(): void;
  setPhase(ph: number, why: string): void;
  phaseLen: number;
  mobRamp(): number;
  horde(side?: number, size?: number): void;
  burstWave(): void;
  t: { horde: number };
};
const RELAX = 3,
  BUILD_UP = 0;
const near = (a: number, b: number) => Math.abs(a - b) < 0.01;

export default [
  scenario({
    name: 'difficulty-pacing',
    about:
      'BUILD_UP and RELAX last as long on every difficulty, and no difficulty adds special slots',
    run(t) {
      for (const d of DIFFICULTIES) {
        const r = new Room('DP', 0, false, -1, false, d.id) as unknown as Peek;
        r.destroy();
        for (let i = 0; i < 40; i++) {
          r.setPhase(RELAX, 'test');
          const [rlo, rhi] = DIRECTOR.relaxMax;
          t.expect(
            r.phaseLen >= rlo && r.phaseLen <= rhi,
            `${d.id}: RELAX ${r.phaseLen.toFixed(1)} s within relaxMax`,
          );
          r.setPhase(BUILD_UP, 'test');
          const [blo, bhi] = DIRECTOR.buildMax;
          t.expect(
            r.phaseLen >= blo && r.phaseLen <= bhi,
            `${d.id}: BUILD_UP ${r.phaseLen.toFixed(1)} s within buildMax`,
          );
        }
        t.expect(
          DIFFICULTY[d.id].slots.every((s) => s <= 0),
          `${d.id}: no extra special slots`,
        );
      }
    },
  }),
  scenario({
    name: 'difficulty-mob-ramp',
    about:
      'A director horde is MOB_RAMP.from of its size right after a horde and grows back to full over MOB_RAMP.secs',
    run(t) {
      const r = t.room as unknown as Peek;
      t.expect(near(r.mobRamp(), 1), 'no horde yet this attempt: full size');
      r.horde(1, 0.2);
      t.expect(
        near(r.mobRamp(), MOB_RAMP.from),
        `just after a horde: ${MOB_RAMP.from} of a full one`,
      );
      t.run(MOB_RAMP.secs / 2);
      t.expect(near(r.mobRamp(), (1 + MOB_RAMP.from) / 2), `half way: ${r.mobRamp().toFixed(2)}`);
      t.run(MOB_RAMP.secs / 2 + 1);
      t.expect(near(r.mobRamp(), 1), 'full size again after MOB_RAMP.secs');
    },
  }),
  scenario({
    name: 'difficulty-set-piece-wave',
    about:
      'A burst room counts as the next timed horde (mob timer pushed back, ramp restarts); trap waves follow the horde curve',
    run(t) {
      const r = t.room as unknown as Peek;
      r.t.horde = 0;
      r.burstWave();
      t.expect(
        r.t.horde >= DIRECTOR.mobEvery[0] * DIFFICULTY.normal.mobEvery,
        `mob timer pushed back to ${r.t.horde.toFixed(0)} s`,
      );
      t.expect(near(r.mobRamp(), MOB_RAMP.from), 'and the next director horde starts small');
      // A nightlight / security alarm and an alarm car are never a bigger jump between difficulties than a horde.
      const N = TRAP_HORDE.normal;
      for (const id of ['hard', 'nightmare'] as DifficultyId[]) {
        const H = TRAP_HORDE[id],
          k = DIFFICULTY[id].mob;
        for (let n = 1; n <= 8; n++) {
          const want = (N.base + N.per * n) * k;
          t.expect(
            Math.abs(H.base + H.per * n - want) <= 1,
            `${id} ${n}p nightlight ${H.base + H.per * n} vs ${want}`,
          );
        }
        t.expect(near(H.car, N.car * k), `${id}: car ${H.car} = Normal's ${N.car} x ${k}`);
      }
      t.log(
        `4p horde ${HORDE.base + HORDE.per * 4}, ramp ${MOB_RAMP.from} -> 1 over ${MOB_RAMP.secs} s`,
      );
    },
  }),
];
