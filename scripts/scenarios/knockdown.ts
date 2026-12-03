// Knockdown gating (docs/boss-contract.md section 5): knocked flat, a survivor can't fire, shove or use; back up on time.
import { scenario } from './kit';
import { PSTATUS } from '../../shared/constants';

export default scenario({
  name: 'knockdown-gating',
  about: 'While knocked flat the server refuses fire and shoves; after it, firing lands again',
  run(t) {
    t.cmd('tp arena');
    const [w] = t.spawn('walker ahead ahead=4 frozen');
    w.hp = 1000;
    t.room.knockdown(t.me, 1.5, t.me.x + 1, t.me.z, 0);
    t.ticks(1);
    t.expect(t.state().players[0].status & PSTATUS.KNOCKED, 'KNOCKED status');
    t.expect(
      t.events('kd').some((e) => e[1] === t.me.id && e[2] === 1.5),
      'kd event',
    );
    t.fire(t.me, w);
    t.shove(t.me);
    t.ticks(1);
    t.eq(w.hp, 1000, 'walker health while the tester is flat');
    t.expect(!t.events('shove').length, 'no shove while flat');
    t.until(() => t.me.kdT === 0, 2, 'back up');
    t.fire(t.me, w);
    t.ticks(1);
    t.expect(w.hp < 1000, 'a shot lands once up');
  },
});
