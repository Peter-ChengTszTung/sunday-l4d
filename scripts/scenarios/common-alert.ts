import { ZSTATE } from '../../shared/constants';
import { WANDERERS } from '../../server/tuning';
import { DT, scenario } from './kit';

export default [
  scenario({
    name: 'common-alert-chase',
    about: 'A sleeper turns on sight, startles a neighbor, then commits to the chase.',
    run(t) {
      t.cmd('tp arena');
      const [walker] = t.spawn('walker ahead ahead=11 asleep');
      const [neighbor] = t.spawn('tinpot ahead ahead=17 asleep');
      const { x, z, ry } = walker;
      walker.ry += Math.PI;
      t.ticks(1);
      t.eq(walker.st, ZSTATE.ALERT, 'walker noticed the survivor');
      t.eq(walker.ry, ry, 'walker turned to the survivor');
      t.eq(neighbor.st, ZSTATE.ALERT, 'nearby sleeper heard the walker');
      const elapsed = t.until(
        () => {
          if (walker.st !== ZSTATE.ALERT) return true;
          t.eq(walker.x, x, 'still gathering its feet');
          t.eq(walker.z, z, 'still gathering its feet');
          return false;
        },
        1,
        'walker starts chasing',
      );
      t.expect(
        elapsed >= WANDERERS.alertTime[0] - DT && elapsed <= WANDERERS.alertTime[1],
        'brief hesitation',
      );
      t.eq(walker.st, ZSTATE.RUN, 'running after the tell');
      t.log(`Walker started running after ${elapsed.toFixed(2)} s`);
      t.until(() => walker.st === ZSTATE.ATTACK, 5, 'walker reaches melee range');
      const hp = t.me.hp;
      t.until(() => t.me.hp < hp, 1, 'swipe lands');
    },
  }),
  scenario({
    name: 'common-alert-close',
    about: 'Even in swiping range a sleeper hesitates, but a direct hit interrupts its tell.',
    run(t) {
      t.cmd('tp arena');
      const [walker] = t.spawn('walker ahead ahead=1 asleep');
      t.run(0.3);
      t.eq(walker.st, ZSTATE.ALERT, 'no immediate swipe');
      t.fire(t.me, walker, { w: 'pistol' });
      t.ticks(1);
      t.eq(walker.st, ZSTATE.ATTACK, 'hurt walker can fight back immediately');
    },
  }),
];
