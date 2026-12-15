// Both peers act on the same server items. Only positioning between
// camera stations uses the room console. Pick up and put down on keys.
import assert from 'node:assert/strict';
import { ANIM, PSTATUS } from '../shared/constants';
import { B } from '../client/src/realism/skeleton';
import type { Player } from './cooperative';
export async function handOff(a: Player, b: Player) {
  const team = [a, b];
  const both = <T>(fn: (p: Player) => Promise<T>) => Promise.all(team.map(fn));
  const at = async (p: Player, x: number, z: number, yaw = 0, pitch = -0.18) =>
    p.call(`q.frozen=false;await t.tp('${x},${z}');await frames(12);
 Object.assign(m,{yaw:${yaw},pitch:${pitch}});await frames(12);`);
  const shot = async (id: string) => {
    await both((p) => p.shot(id));
  };
  const expect = async (who: Player, held: boolean) => {
    const pid = await who.call<number>('return m.id');
    await both((p) =>
      p.until(
        `(g.ch5.heldBy(${pid})>=0)===${held}&&!!(${p === who ? 'm' : 'peer()'}.status&${PSTATUS.CARRY})===${held}`,
        'shoulder state',
      ),
    );
    const ids = await both((p) => p.call<number>(`return g.ch5.heldBy(${pid})`));
    assert.equal(ids[0], ids[1]);
    await both((p) => p.call('await frames(24)'));
    const observer = who === a ? b : a;
    const reach = await observer.call<number | null>(`if(g.presentation==='classic')return null;
    const a=peer(),e=a.cargo?.node; if(!e)return -1;
    return a.chibi.motion.joints[${B.handL}].getLocalPosition().distance(a.cargo.hand.p)`);
    if (reach !== null) {
      if (held) assert(reach >= 0 && reach < 0.009, 'detached wrist: ' + reach);
      else assert.equal(reach, -1);
    }
    return ids[0];
  };
  await both((p) =>
    p.call(
      "await t.god(true);g.give(0);document.querySelector('input[name=gfxstats]:checked')?.click()",
    ),
  );
  await a.call("await t.quest('carry')");
  await both((p) => p.until('g.state().step===2', 'carry step'));
  await Promise.all([at(a, 281, 46.27, 0, -0.57), at(b, 279.89, 44.1, -2.67, -0.11)]);
  await shot('take');
  await a.key('KeyE');
  const item = await expect(a, true);
  await a.call('m.pitch=0');
  await at(b, 281.3, 44.197, 2.996, -0.024);
  await shot('front');
  await at(b, 279.15, 46.42, -1.49, -0.107);
  await shot('profile');
  await a.page.key('ShiftLeft', true);
  await b.until(`peer().anim&${ANIM.CROUCH}`, 'crouching carrier');
  await b.call('await frames(25)');
  await expect(a, true);
  await shot('kneel');
  await a.page.key('ShiftLeft', false);
  await at(b, 282.19, 48.24, 0.537, -0.15);
  await shot('rear');
  await a.key('KeyX');
  await expect(a, false);
  await both((p) => p.until('g.ch5.item(' + item + ')?.state===2', 'dropped load'));
  await at(a, 281, 48, 0, -0.49);
  await at(b, 282.28, 46.42, 1.45, -0.566);
  await shot('put');
  await b.key('KeyE');
  assert.equal(await expect(b, true), item);
  await b.call('m.pitch=-.04');
  await shot('relay');
  await at(a, 289, 46.32, 0, -0.55);
  await a.key('KeyE');
  const other = await expect(a, true);
  assert.notEqual(other, item);
  await Promise.all([at(a, 310.4, 43, -Math.PI / 2, -0.156), at(b, 309.34, 42, -1.57, -0.181)]);
  await shot('team');
  await both((p) => p.page.key('KeyW', true));
  await both((p) =>
    p.until('g.state().step===0 && g.ch5.heldBy(m.id)<0', 'delivery and step completion', 9000),
  );
  await both((p) => p.page.key('KeyW', false));
  await both((p) => p.call('await frames(9)'));
  await shot('done');
  const deliveries = await both((p) =>
    p.call<number[]>('return q.events.filter(e=>e[0]==="cy"&&e[2]===3).map(e=>e[1])'),
  );
  assert.deepEqual(deliveries[0], deliveries[1]);
  assert.deepEqual([...deliveries[0]].sort(), [item, other].sort());
  console.log('Paired deliveries', deliveries);
}
