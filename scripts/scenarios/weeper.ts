// Weeper rework: crowning (x6 body, x8 head while she sits; FEAT.CROWN) and torch anger (+1/s rate), with her anger on aux.
import { scenario, type T } from './kit';
import { ANIM, FEAT, PLAYER, WEEPER, ZTYPES, weeperAnger } from '../../shared/constants';
import type { Zombie } from '../../server/types';

/** A sitting Weeper in the dark bay, the tester `m` m south of her. */
function sitter(t: T, m: number): Zombie {
  t.cmd('tp dark');
  t.run(0.5); // past the shot clock from the room's start
  const [z] = t.spawn('weeper dark');
  t.cmd(`tp ${z.x},${z.z + m}`);
  t.face(t.me, z.x, z.z);
  t.expect(z.sit, 'sitting');
  return z;
}
/** Torch on (or off), aimed at yaw ry and at her middle. */
function torch(t: T, z: Zombie, on: boolean, ry = Math.atan2(t.me.x - z.x, t.me.z - z.z)): void {
  const p = t.me,
    d = Math.hypot(z.x - p.x, z.z - p.z),
    rx = Math.atan2(z.y + ZTYPES[z.type].scale * 0.5 - (p.y + PLAYER.eye), d);
  t.room.onMessage(p, { t: 'p', x: p.x, y: p.y, z: p.z, ry, rx, w: p.w, a: on ? ANIM.TORCH : 0 });
}

export default [
  scenario({
    name: 'weeper-crown',
    about: 'A point-blank shotgun headshot kills a sitting Weeper (900 hp) in one: FEAT.CROWN',
    run(t) {
      t.cmd('god on');
      const z = sitter(t, 2);
      t.eq(z.hp, 900, 'health');
      t.fire(t.me, z, { w: 'shotgun', head: true });
      t.ticks(1);
      t.expect(!t.zombie(z.id), 'crowned');
      t.expect(
        t.events('feat').some((e) => e[1] === FEAT.CROWN && e[2] === t.me.id && e[3] === z.id),
        'feat CROWN',
      );
    },
  }),
  scenario({
    name: 'weeper-body-wakes',
    about:
      'A third of a point-blank shotgun blast on the body (9 pellets, x6) leaves her standing and awake, no crown',
    run(t) {
      t.cmd('god on');
      const z = sitter(t, 2);
      t.fire(t.me, z, { w: 'shotgun', hits: 9 });
      t.ticks(1);
      t.expect(t.zombie(z.id) && !z.sit, 'awake');
      t.log(`${z.hp} hp left`);
      t.eq(z.hp, 900 - 135 * WEEPER.sitMul, 'x6 body');
      t.expect(!t.events('feat').length, 'no feat');
    },
  }),
  scenario({
    name: 'weeper-no-range-crown',
    about: `Beyond WEEPER.sitRange a Desert Eagle headshot is a normal hit: no x8, no crown, she wakes`,
    run(t) {
      t.cmd('god on');
      const z = sitter(t, 12);
      t.fire(t.me, z, { w: 'deagle', head: true });
      t.ticks(1);
      t.expect(!!t.zombie(z.id) && !z.sit, 'alive and awake');
      t.log(`${z.hp} hp left`);
      t.expect(z.hp > 900 - 85 * 3, 'no sitting multiplier');
      t.expect(!t.events('feat').length, 'no crown');
    },
  }),
  scenario({
    name: 'weeper-torch-anger',
    about:
      'Outside her 6 m, a torch on her raises anger at 1/WEEPER.wake per second (aux follows); aimed away it settles',
    run(t) {
      t.cmd('god on');
      const z = sitter(t, 10);
      t.expect(t.room.sight(z.x, z.y, z.z, t.me.x, t.me.gy, t.me.z), 'she can see the tester');
      torch(t, z, false);
      t.run(1);
      t.eq(z.anger, 0, 'no torch, no anger at 10 m');
      torch(t, z, true);
      t.run(1);
      const a1 = z.anger;
      t.log(`after 1 s lit: ${a1.toFixed(3)} (aux ${z.aux})`);
      t.expect(Math.abs(a1 - WEEPER.torch / WEEPER.wake) < 0.02, 'rate +1');
      t.expect(Math.abs(weeperAnger(z.aux) - a1) < 0.04, 'aux carries her anger');
      torch(t, z, true, t.me.ry + 1.2); // aimed well away
      t.run(1);
      t.expect(z.anger < a1, 'settles with the beam off her');
      t.expect(z.sit, 'still sitting');
    },
  }),
];
