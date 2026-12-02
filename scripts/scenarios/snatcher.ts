// Snatcher lasso (docs/specials-review.zh-hant.html): the victim's self-clear window and a teammate breaking it.
import { scenario, type T } from './kit';
import { SNATCHER, ZSTATE, ZT } from '../../shared/constants';
import type { Zombie } from '../../server/types';

/** The tester in the arena, a Snatcher 12 m ahead; returns it once it has lassoed the tester. */
function lassoed(t: T): Zombie {
  t.cmd('god on');
  t.cmd('tp arena');
  const [z] = t.spawn('snatcher ahead ahead=12');
  t.until(() => t.me.pinned === z.id, 15, 'the Snatcher lassoes the tester');
  t.eq(z.st, ZSTATE.PIN, 'Snatcher state');
  return z;
}

export default [
  scenario({
    name: 'snatcher-self-clear',
    about: 'Shots inside the self-clear window break the lasso',
    run(t) {
      const z = lassoed(t);
      // Two rifle shots (36 each) inside SNATCHER.selfClear + lag: past breakDmg (50), it lets go.
      t.fire(t.me, z);
      t.ticks(4);
      t.fire(t.me, z);
      t.ticks(1);
      t.expect(
        z.pinT <= SNATCHER.selfClear + SNATCHER.lag,
        `second shot inside the window (pinT ${z.pinT.toFixed(2)})`,
      );
      t.eq(t.me.pinned, 0, 'tester freed');
      t.eq(z.st, ZSTATE.STAGGER, 'Snatcher staggered');
      t.expect(t.events('unpin').length === 1, 'one unpin event');
    },
  }),
  scenario({
    name: 'snatcher-window-closed',
    about: 'After the self-clear window the victim can no longer fire or shove',
    run(t) {
      const z = lassoed(t);
      t.until(() => z.pinT > SNATCHER.selfClear + SNATCHER.lag + 0.05, 2, 'the window to close');
      const hp = z.hp;
      t.fire(t.me, z);
      t.ticks(4);
      t.fire(t.me, z);
      t.ticks(1);
      t.eq(z.hp, hp, 'Snatcher health after shots outside the window');
      t.eq(t.me.pinned, z.id, 'still lassoed');
    },
  }),
  scenario({
    name: 'snatcher-teammate-break',
    about: 'A bot teammate shooting the Snatcher breaks the lasso',
    run(t) {
      const z = lassoed(t);
      t.until(() => z.pinT > SNATCHER.selfClear + SNATCHER.lag + 0.05, 2, 'the window to close');
      t.cmd(`bot add Helper shoot ${z.id}`);
      const secs = t.until(() => t.me.pinned === 0, 2, 'the bot shoots the tester free');
      t.expect(
        t.zombies('snatcher').length === 0 || z.st === ZSTATE.STAGGER,
        'Snatcher knocked back (or dead)',
      );
      t.log(`freed ${secs.toFixed(2)} s after the bot started shooting`);
      void ZT;
    },
  }),
];
