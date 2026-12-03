// Drooler rework: goo damage ramps per survivor from DROOLER.dps0 to dps1 over `ramp` s in it; `reset` s out starts over.
import { scenario, type T } from './kit';
import { DROOLER } from '../../shared/constants';

const mine = (t: T, since: number) => t.events('sizzle', since).filter((e) => e[1] === t.me.id);

export default scenario({
  name: 'drooler-ramp',
  about:
    'Goo burns 4 -> 20 dps over 1.5 s (sizzle carries the ramp); a short step out keeps the ramp, a long one resets it',
  run(t) {
    t.cmd('tp hazard');
    const sx = t.me.x,
      sz = t.me.z;
    t.cmd('hazard goo me r=2');
    t.run(DROOLER.delay + 2.05);
    const s = mine(t, 0);
    t.log(`sizzles: ${s.map((e) => `${e[2]}@${e[3]}`).join(', ')}`);
    t.expect(s.length === 4, '4 sizzles in 2 s');
    for (let i = 1; i < s.length; i++)
      t.expect(
        (s[i][2] as number) >= (s[i - 1][2] as number) &&
          (s[i][3] as number) >= (s[i - 1][3] as number),
        'damage and ramp rise',
      );
    t.expect(Math.abs((s[0][3] as number) - 1 / 3) < 0.03, 'first ramp about a third');
    t.eq(s[3][3], 1, 'full ramp');
    t.expect(
      Math.abs((s[3][2] as number) - DROOLER.dps1 * DROOLER.tick) < 0.2,
      'full damage 20 dps',
    );
    // Half a second out and back: still at full burn.
    t.cmd(`tp ${sx + 6},${sz}`);
    t.run(0.5);
    let at = t.time;
    t.cmd(`tp ${sx},${sz}`);
    t.until(() => mine(t, at).length > 0, 1, 'a sizzle back in');
    t.eq(mine(t, at)[0][3], 1, 'ramp kept after a short step out');
    // Out for longer than `reset`: it starts low again.
    t.cmd(`tp ${sx + 6},${sz}`);
    t.run(DROOLER.reset + 0.2);
    at = t.time;
    t.cmd(`tp ${sx},${sz}`);
    t.until(() => mine(t, at).length > 0, 1, 'a sizzle after the reset');
    const r = mine(t, at)[0];
    t.log(`after the reset: ${r[2]} @ ${r[3]}`);
    t.expect((r[3] as number) < 0.4, 'ramp reset');
  },
});
