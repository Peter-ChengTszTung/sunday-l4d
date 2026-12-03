// Puffer: killed close by it bursts, goos the survivors in reach and calls a wave. A goo puddle hurts.
import { scenario } from './kit';
import { ZTYPES, ZT } from '../../shared/constants';

export default [
  scenario({
    name: 'puffer-goo',
    about: 'A Puffer shot dead within its burst radius goos the tester and calls a wave',
    run(t) {
      t.cmd('tp arena');
      const [z] = t.spawn('puffer ahead ahead=3 frozen');
      t.expect(
        Math.hypot(z.x - t.me.x, z.z - t.me.z) < ZTYPES[ZT.PUFFER].boomRadius,
        'puffer within its burst radius',
      );
      t.until(
        () => {
          if (t.zombie(z.id)) t.fire(t.me, z);
          return !t.zombie(z.id);
        },
        3,
        'the Puffer dies',
      );
      t.ticks(1);
      t.expect(t.events('boom').length === 1, 'one boom');
      t.expect(
        t.events('goo').some((e) => e[1] === t.me.id),
        'the tester is gooed',
      );
      t.expect(
        t.events('msg').some((e) => /goo is attracting/.test(String(e[1]))),
        'a goo wave is called',
      );
      t.until(() => t.zombies('walker').length > 0, 20, 'the goo wave arrives');
    },
  }),
  scenario({
    name: 'goo-puddle',
    about: 'A goo puddle under the tester hurts after its delay (sizzle events)',
    run(t) {
      t.cmd('tp hazard');
      const hp = t.me.hp;
      t.cmd('hazard goo me');
      t.run(2);
      t.expect(t.events('puddle').length === 1, 'puddle event');
      t.expect(
        t.events('sizzle').some((e) => e[1] === t.me.id),
        'sizzle on the tester',
      );
      t.expect(t.me.hp < hp, `health dropped (${hp} -> ${t.me.hp})`);
    },
  }),
];
