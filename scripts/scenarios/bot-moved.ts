// Bots get moved by what moves a person's client (server/testbots.ts botPush): knockback ('kb') and pulls ('pull'),
// so they can be bowled, slapped, inhaled and swallowed like real survivors.
import { scenario } from './kit';
import { PSTATUS } from '../../shared/constants';

export default [
  scenario({
    name: 'bot-knockback',
    about: "A 'kb' hop moves a standing bot (and a knocked-flat one) the way a client eases it out",
    run(t) {
      t.cmd('god on all');
      t.cmd('tp arena');
      t.cmd('bot add Bait stand');
      const b = t.player('Bait');
      t.run(0.3);
      const x0 = b.x;
      t.room.knockback(b, 8, 0);
      t.run(1);
      t.log(`moved ${(b.x - x0).toFixed(2)} m east`);
      t.expect(b.x - x0 > 1.2, 'pushed east by the knockback');
      const x1 = b.x;
      t.room.knockdown(b, 1.5, b.x - 1, b.z, 6);
      t.run(1);
      t.expect(b.x - x1 > 0.8, 'knocked flat and pushed away from the source');
    },
  }),
  scenario({
    name: 'bot-inhaled-swallowed',
    about: "A Snacker's inhale pulls a bot in and swallows it (the tester stays out of the cone)",
    run(t) {
      t.cmd('god on all');
      t.cmd('tp hub');
      t.cmd('bot add Bait stand');
      const b = t.player('Bait');
      t.cmd('tp 107,49 Bait');
      t.run(0.3);
      const [z] = t.spawn('snacker 107,42.5 target=Bait');
      (z.bs as { cd: number }).cd = 0;
      t.until(() => b.pinned === z.id, 6, 'the bot pulled in and swallowed');
      t.expect(
        t.events('pull').some((e) => e[1] === b.id),
        "a 'pull' on the bot",
      );
      t.expect(
        t.state().players.find((p) => p.id === b.id)!.status & PSTATUS.SWALLOWED,
        'swallowed',
      );
    },
  }),
];
