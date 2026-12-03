// Charger rush into the wall bay: a wall pin, then a bot teammate shoves it off.
import { scenario } from './kit';
import { CHARGER, ZSTATE } from '../../shared/constants';

export default scenario({
  name: 'charger-pin-shove',
  about:
    'A Charger rushes the tester into the wall bay and pins them; a bot shoves it off before pinMax',
  run(t) {
    t.cmd('god on');
    t.cmd('tp corridor');
    const [z] = t.spawn('charger corridor');
    t.until(() => t.me.pinned === z.id, 15, 'the Charger pins the tester to the wall');
    t.expect(t.events('slam').length > 0, 'a slam event');
    // A helper arrives once the tester is pinned (else the Charger might rush the bot).
    const bot = t.cmd('bot add Helper shove');
    const pinnedAt = t.time;
    t.until(() => t.me.pinned === 0, CHARGER.pinMax - 0.5, 'the bot shoves the Charger off');
    t.expect(
      t.events('shove').some((e) => e[1] === bot.id),
      'the bot shoved',
    );
    t.eq(z.st, ZSTATE.STAGGER, 'Charger staggered off its victim');
    t.log(`freed ${(t.time - pinnedAt).toFixed(2)} s into the pin`);
  },
});
