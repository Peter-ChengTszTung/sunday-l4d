// Testing Room `reset` while a survivor is down: they come back standing on a clean slate, the client is told
// (a 'reset' and a 'tp'), and nothing from the old down carries over (no later 'down' or self-revive 'revived').
import { scenario } from './kit';
import { PLAYER, PSTATE } from '../../shared/constants';

export default [
  scenario({
    name: 'testroom-reset-while-down',
    about:
      'Reset while downed: standing at full health, revive timer cleared, no down or revive afterwards',
    run(t) {
      t.cmd('god off');
      t.room.damagePlayer(t.me, PLAYER.hp * 1.5, t.me.x, t.me.z);
      t.ticks(2);
      t.eq(t.me.st, PSTATE.DOWN, 'down before the reset');
      const mark = t.events().length;
      t.cmd('reset');
      t.ticks(1);
      t.eq(t.me.st, PSTATE.ALIVE, 'standing after the reset');
      t.eq(t.me.hp, PLAYER.hp, 'full health');
      t.eq(t.me.revT, 0, 'self-revive timer cleared');
      t.eq(t.me.downs, 0, 'downs cleared');
      const after = () => t.events().slice(mark);
      t.expect(
        after().some((e) => e[0] === 'reset'),
        "client told: 'reset'",
      );
      t.expect(
        after().some((e) => e[0] === 'tp' && e[1] === t.me.id),
        "client told: 'tp' to the spawn",
      );
      t.run(PLAYER.reviveTime * PLAYER.selfReviveMul + 2); // longer than a self-revive would take
      t.eq(t.me.st, PSTATE.ALIVE, 'still standing');
      t.expect(
        !after().some((e) => (e[0] === 'down' || e[0] === 'revived') && e[1] === t.me.id),
        'no down or revive after the reset',
      );
    },
  }),
];
