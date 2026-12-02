// The Testing Room itself: every bay spot is open floor, the command layer answers, bots walk.
import { scenario } from './kit';
import { BAYS, HUB, spotM } from '../../shared/testroom';
import { ZTYPES, isSignature } from '../../shared/constants';

export default [
  scenario({
    name: 'testroom-spots',
    about: 'Every bay stand, spawn and camera spot is on open walkable floor',
    run(t) {
      const L = t.room.L;
      for (const b of [HUB, ...BAYS])
        for (const [k, s] of [
          ['stand', b.stand],
          ['at', b.at],
          ['cam', b.cam.at],
        ] as const) {
          const m = spotM(s),
            n = L.nodeAt(m.x, m.y, m.z);
          t.expect(
            L.walkable(n) && !L.blocked(n, t.room.doors),
            `${b.id}.${k} (${s.join(', ')}) is not open floor`,
          );
        }
    },
  }),
  scenario({
    name: 'testroom-commands',
    about: 'Spawn every non-boss type, freeze, query state, teleport, time controls, events',
    run(t) {
      t.cmd('god on');
      t.cmd('tp arena');
      const types = ZTYPES.map((z, i) => ({ id: z.id, i })).filter(({ i }) => !isSignature(i));
      for (const { id } of types) t.spawn(`${id} arena frozen`);
      t.run(1);
      const s = t.state();
      t.eq(s.zombies.length, types.length, 'zombies spawned');
      t.expect(
        s.zombies.every((z) => z.frozen),
        'all frozen',
      );
      t.cmd('clear');
      t.eq(t.state().zombies.length, 0, 'cleared');
      // Pause and single-step: time stands still until steps are queued.
      t.cmd('pause');
      const t0 = t.time;
      t.ticks(10);
      t.eq(t.time, t0, 'paused time');
      t.cmd('tick 15');
      t.ticks(1);
      t.expect(
        Math.abs(t.time - t0 - 0.5) < 1e-6,
        `tick 15 ran 0.5 s (ran ${(t.time - t0).toFixed(3)})`,
      );
      t.cmd('resume');
      t.expect(t.events('tp').length > 0, 'teleport event recorded');
      t.cmd('difficulty hard');
      t.eq(t.room.difficulty, 'hard', 'difficulty');
      t.cmd('survivors 4');
      t.eq(t.room.players.size, 4, 'team of four');
      t.cmd('survivors 1');
      t.eq(t.room.players.size, 1, 'back to one');
    },
  }),
  scenario({
    name: 'bot-goto-follow',
    about: 'A bot walks to a bay along the walk graph and follows a survivor',
    run(t) {
      const r = t.cmd('bot add Walker goto pillars');
      const bot = t.room.players.get(r.id)!;
      const goal = t.spot('pillars.stand');
      t.until(
        () => Math.hypot(bot.x - goal.x, bot.z - goal.z) < 1,
        30,
        'the bot reaches the pillar hall',
      );
      t.cmd('tp weapons');
      t.cmd('bot Walker follow me');
      t.until(
        () => Math.hypot(bot.x - t.me.x, bot.z - t.me.z) < 3,
        40,
        'the bot catches up with the tester',
      );
    },
  }),
];
