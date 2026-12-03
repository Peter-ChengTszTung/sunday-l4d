// Step.boss (docs/boss-contract.md section 6): beginning a step with `boss` brings that boss, announced, at bossAt.
import { scenario } from './kit';
import { BOSS_IDS, BOSS_TYPE } from '../../shared/bosses';
import { ZTYPES } from '../../shared/constants';

export default BOSS_IDS.map((id) =>
  scenario({
    name: `step-boss-${id}`,
    about: `Step.boss '${id}' spawns it at bossAt with its scaled health and a 'boss' event`,
    run(t) {
      t.cmd('god on');
      t.cmd('tp arena');
      const type = BOSS_TYPE[id],
        at = t.spot('arena');
      t.cmd(`trigger boss ${id} arena`);
      t.until(() => t.zombies(ZTYPES[type].id).length > 0, 2, `the ${id} arrives`);
      const z = t.zombies(ZTYPES[type].id)[0];
      t.expect(
        Math.hypot(z.x - at.x, z.z - at.z) < 3,
        `${id} at bossAt (${z.x.toFixed(1)}, ${z.z.toFixed(1)})`,
      );
      t.eq(z.hp, t.room.hp(type), 'scaled health');
      t.expect(
        t.events('boss').some((e) => e[1] === type && e[2] === z.id),
        "'boss' event",
      );
      t.run(3);
      t.expect(t.zombie(z.id) || t.zombies().length, 'it survives ticking');
    },
  }),
);
