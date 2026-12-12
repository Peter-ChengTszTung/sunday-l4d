// Approach by debug jump. All strides are real keyboard movement,
// including the remote poses, sound contacts, and visual transfers.
import assert from 'node:assert/strict';
import type { Player } from './cooperative';
export async function strandWalk(
  a: Player,
  b: Player,
  url: string,
  query: string,
  expected: readonly string[],
) {
  const opts = 'god&calm&' + query,
    host = await a.start(url, opts, '', 6);
  assert.equal(await b.start(url, opts, host, 6), host);
  const both = <T>(cb: (p: Player) => Promise<T>) => Promise.all([a, b].map(cb));
  await both((p) =>
    p.until("g.level?.def.id==='ch6a'&&g.mates.size===1", 'together on the boardwalk'),
  );
  assert.deepEqual(await both((p) => p.call('return g.presentation')), expected);
  const picture = (name: string) => both((p) => p.shot(name));
  for (const [step, x, y, z, yaw, material] of [
    [1, 232, 4.2, 53, -Math.PI / 2, 'wood'],
    [7, 497, 0, 294, 0, 'sand'],
  ] as const) {
    const s = Math.sin(yaw),
      c = Math.cos(yaw);
    await a.call(`g.jump(${step})`);
    await both((p) => p.until('g.state().step===' + step, 'prepare ' + material));
    await both((p) =>
      p.call(`
    await frames(22);
    Object.assign(m,{x:${p === a ? x + 1.1 * c + 0.97 * s : x},y:${y},gy:${y},jy:0,z:${p === a ? z - 1.1 * s + 0.97 * c : z},pitch:${p === a ? -0.359 : -0.121},yaw:${p === a ? yaw + 0.317 : yaw}});
    await frames(32); q.before=g.sound.events?.steps??0;
    `),
    );
    await b.page.key('KeyW', true);
    try {
      const dist = 'Math.hypot(m.x-' + x + ',m.z-' + z + ')';
      await b.until(dist + '>3.2', 'first paces');
      await picture(material + '-walk');
      await b.until(dist + '>8.03', 'walk to far marker');
    } finally {
      await b.page.key('KeyW', false);
    }
    await both((p) => p.call('await frames(34)'));
    const data = await both((p) =>
      p.call<{ tracks?: number; last?: string; events: number; trips?: number; distance: number }>(`
    const h=${p === b ? 'm' : 'peer()'};
    return {tracks:g.fx.stats?.().tracks,last:g.sound.events?.lastFloor,events:g.sound.events?.steps-q.before,trips:g.app.stats.audio?.trips,distance:Math.hypot(h.x-${x},h.z-${z})}`),
    );
    console.log(material, data);
    await b.call('m.yaw+=Math.PI;m.pitch=-.633;await frames(20)');
    await a.call('m.pitch=-.776;await frames(20)');
    await picture(material + '-trace');
    for (let i = 0; i < 2; i++) {
      const d = data[i];
      assert(d.distance > 7.86 && d.distance < 10.2);
      if (expected[i] === 'realistic') {
        assert.equal(d.trips, 0);
        assert.equal(d.last, material);
        assert(d.events >= 3);
        if (material === 'wood') assert.equal(d.tracks, 0);
        else assert(d.tracks! >= 4);
      } else assert.equal(d.tracks, undefined);
    }
  }
}
