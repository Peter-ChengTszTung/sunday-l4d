// Puffer rework: 70 hp, and no bursting on its own for PUFFER.shoveGrace s after a shove.
import { scenario } from './kit';
import { PUFFER, ZTYPES, ZT } from '../../shared/constants';

export default scenario({
  name: 'puffer-shove-grace',
  about:
    'A shoved Puffer held right beside the tester does not burst until PUFFER.shoveGrace s after the shove',
  run(t) {
    t.cmd('god on');
    t.cmd('tp arena');
    t.run(1); // past the shove cooldown from the room's start
    const [z] = t.spawn('puffer ahead ahead=2.4 target=me');
    t.eq(z.hp, ZTYPES[ZT.PUFFER].hp, 'spawn health');
    t.eq(ZTYPES[ZT.PUFFER].hp, 70, 'Puffer hp 70');
    t.face(t.me, z.x, z.z);
    t.shove(t.me);
    const at = t.time;
    t.ticks(1);
    t.expect(t.events('shove').length === 1, 'shoved');
    // Stand it right beside the tester (well inside its 1.7 m burst reach) for the rest of its stagger.
    const hold = () => {
      if (t.zombie(z.id)) {
        z.x = t.me.x + 1;
        z.z = t.me.z;
        z.vx = z.vz = 0;
      }
    };
    t.until(
      () => {
        hold();
        return t.events('boom').length > 0;
      },
      3,
      'it bursts',
    );
    const after = t.time - at;
    t.log(`burst ${after.toFixed(2)} s after the shove (stagger 0.7 s)`);
    t.expect(
      after >= PUFFER.shoveGrace - 0.05 && after < PUFFER.shoveGrace + 0.2,
      'not before the grace, soon after it',
    );
  },
});
