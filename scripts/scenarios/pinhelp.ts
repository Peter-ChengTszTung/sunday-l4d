// Pinners' solo break on Easy/Normal: only teammates within PIN_HELP.tiles path tiles count as able to help.
import { scenario, type T } from './kit';
import { SNATCHER } from '../../shared/constants';
import { PIN_HELP } from '../../server/tuning';

/** The tester lassoed in the arena on `diff`, a standing teammate at `where`; true if still held after 5 s. */
function held(t: T, diff: string, where: string): boolean {
  t.cmd(`difficulty ${diff}`);
  t.cmd('god on all');
  t.cmd('tp arena');
  t.cmd('bot add Mate stand');
  t.cmd(`tp ${where} Mate`);
  const mate = t.player('Mate');
  const tiles = t.room.pathTiles(
    { x: t.me.x, y: t.me.gy, z: t.me.z },
    { x: mate.x, y: mate.gy, z: mate.z },
    40,
  );
  t.log(`${diff}: teammate ${tiles} path tiles away`);
  const [z] = t.spawn('snatcher arena target=me');
  t.room.grab(z, t.me);
  t.run(SNATCHER.soloBreak + 1.5);
  return t.me.pinned === z.id;
}

export default [
  scenario({
    name: 'pinhelp-normal-far',
    about: `Normal: a teammate over ${PIN_HELP.tiles} path tiles away does not count; the Snatcher lets go at soloBreak`,
    run(t) {
      t.expect(!held(t, 'normal', 'traps.stand'), 'let go (solo break)');
      t.expect(
        t.events('unpin').some((e) => e[1] === t.me.id),
        'unpin',
      );
    },
  }),
  scenario({
    name: 'pinhelp-normal-near',
    about: 'Normal: a teammate a few metres away counts; no solo break',
    run(t) {
      t.expect(held(t, 'normal', 'arena.stand'), 'still held');
    },
  }),
  scenario({
    name: 'pinhelp-hard-far',
    about: 'Hard: any teammate on their feet counts, however far; no solo break',
    run(t) {
      t.expect(held(t, 'hard', 'traps.stand'), 'still held');
    },
  }),
];
