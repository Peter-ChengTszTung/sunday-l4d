import assert from 'node:assert/strict';
import { ZT, ZTYPES } from '../shared/constants';
import { SHEEP } from '../shared/bosses';
import type { ZombieSnap } from '../shared/protocol';
import type { Party } from './party';

type Reading = {
  id: number;
  type: number;
  mode: string;
  near: number;
  vertices: number;
  joints: number;
  visible: boolean;
  finite: boolean;
  changed: boolean;
};
type Trace = {
  at: number[];
  changes: ZombieSnap[];
  stubs: number;
  checks: number;
  errors: string[];
};

// Observe the same live stream both sides of the client's normal decoder.
// Keep the compact ID-only updates in the count, and the full tuple changes
// in order. Different browsers can display different numbers of frames.
const observe = `
  const save=q.beforeCast=g.net.onMessage;
  const live=q.wire={};
  g.net.onMessage=msg=>{
    save(msg);
    if(msg.t!=='s'||q.castClosed)return;
    // A room reset reuses the ID space. Stop on the common reset message
    // before reading any tuples from the next generation.
    if(msg.ev.some(e=>e[0]==='reset')){q.castClosed=true;return;}
    for(const row of msg.z){
      const id=row[0];
      const trace=live[id]??={at:[],changes:[],stubs:0,errors:[],checks:0};
      const z=g.zeds.get(id);
      if(row.length===1) trace.stubs++;
      else {trace.at.push(trace.checks);trace.changes.push(row)}
      const known=trace.changes.at(-1);
      const actual=z&&[z.id,z.type,z.tx,z.tz,z.tr,z.st,z.ty,z.aux];
      if(!known||!actual||actual.some((value,i)=>value!==(known[i]??0))){
        if(trace.errors.length<3)trace.errors.push(JSON.stringify({row,known,actual}));
      }
      trace.checks++;
    }
  };
`;

export async function enemyCast(group: Party) {
  const host = group.team[0];
  const reset = async () => {
    await group.all((p) => p.call('q.events.length=0'));
    await host.call('await t.reset(); await t.freeze(true)');
    await group.wait("q.events.some(e=>e[0]==='reset')&&!g.zeds.size&&!m.pinned", 'clean arena');
  };
  let total = 0,
    stubs = 0,
    checks = 0,
    active = 0,
    summoned = 0;
  const seen = new Set<number>();
  for (let start = 0; start < ZTYPES.length; start += 3) {
    const groupId = 'cast-' + start;
    const targets = ZTYPES.slice(start, start + 3).map((type, i) => ({
      type: start + i,
      name: type.id,
      at: [29 + (i - 1) * 3.45, 42].join(','),
    }));
    const types = targets.map((t) => t.type);
    await reset();
    await group.teleport([
      [28.5, 49, 0, -0.055],
      [29.5, 49, 0, -0.055],
      [24.5, 51, -0.43, -0.045],
      [33.5, 51, 0.43, -0.045],
    ]);
    await group.all((p) => p.call(observe));
    try {
      // Count only the ID acknowledged by each command as a requested
      // target. Counting Sheep can create the rest of its flock immediately.
      const ids = await host.call<number[]>(`
        const ids=[];
        for(const target of ${JSON.stringify(targets)}){
          const reply=await t.spawn(target.name,target.at,{awake:true,target:m.id});
          ids.push(...reply.ids);
        }
        return ids;`);
      assert.equal(new Set(ids).size, types.length);
      const cast = `${JSON.stringify(ids)}.map(id=>g.zeds.get(id))`;
      await group.wait(
        `${cast}.every(z=>z?.chibi.onScreen&&z.chibi.visible&&z.seen)`,
        groupId + ' in view',
      );
      await group.frames(12);
      const rigs = await group.all((p) =>
        p.call<Reading[]>(`
        const actors=${cast};
        const poses=actors.map(z=>z.chibi.parts.slice());
        await frames(8);
        return actors.map(({id,type,chibi:c},i)=>({
          id,type,mode:g.presentation,near:c.mesh.primitive[0].count/3,vertices:c.mesh.vertexBuffer.numVertices,
          joints:c.parts.length/12,visible:c.onScreen&&c.visible,
          finite:c.parts.every(Number.isFinite)&&c.parts.some(x=>x!==0),
          changed:poses[i].some((v,k)=>v!==c.parts[k])
        }));
      `),
      );
      group.log(groupId + '-rigs', rigs);
      for (const [j, list] of rigs.entries()) {
        assert.deepEqual(
          list.map((v) => v.type),
          types,
          groupId + ' spawn mismatch',
        );
        assert.deepEqual(
          list.map((v) => v.id),
          ids,
          groupId + ' ID mismatch',
        );
        for (const v of list) {
          assert.equal(v.mode, group.modes[j]);
          assert(
            v.visible && v.finite && v.joints > 0 && v.vertices > 0 && v.near > 0,
            JSON.stringify(v),
          );
          seen.add(v.type);
          if (v.changed) active++;
          total++;
        }
      }
      await group.capture(groupId);
      // Let the real AI select acts, move, hit, split or summon. Freeze
      // again for delivery before reading the ordered changes on all peers.
      await host.call('await t.freeze(false); q.began=q.snaps');
      await host.until('q.snaps-q.began>=42', groupId + ' AI');
      await host.call('await t.freeze(true)');
      await group.all((p) => p.call('q.began=q.snaps'));
      await group.wait('q.snaps-q.began>=5', groupId + ' delivery');
      await group.capture(groupId + '-action');
      // Goo and boss mechanics can keep summoning attackers after clear.
      // Require every tested ID to leave the actual client map. Then use
      // reset as a synchronized boundary for the extra IDs, too.
      await host.call("await t.clear('all')");
      await group.wait(`${JSON.stringify(ids)}.every(id=>!g.zeds.has(id))`, groupId + ' despawn');
      await reset();
      await group.wait('q.castClosed', groupId + ' closed');
      const streams = await group.all((p) => p.call<Record<number, Trace>>('return q.wire'));
      const all = Object.keys(streams[0]).map(Number);
      for (const id of ids) assert(all.includes(id));
      for (const peer of streams.slice(1))
        assert.deepEqual(Object.keys(peer).map(Number), all, groupId + ' IDs');
      summoned += all.length - ids.length;
      const evidence = all.map((id) => {
        const type = streams[0][id].changes[0][1];
        const requested = rigs[0].find((v) => v.id === id);
        if (requested) assert.equal(requested.type, type);
        const peers = streams.map((s) => s[id]);
        const ordinals = peers.map(({ checks, stubs }) => [checks, stubs]);
        for (const v of peers) {
          assert.deepEqual(v.errors, [], ZTYPES[type].id + ' decoding error');
          assert(v.checks > (requested ? 8 : 0) && v.changes.length >= 1, ZTYPES[type].id);
          stubs += v.stubs;
          checks += v.checks;
        }
        const clip = peers[0].changes;
        for (const v of peers.slice(1))
          assert.deepEqual(v, peers[0], ZTYPES[type].id + ' stream mismatch');
        return {
          id,
          type,
          name: ZTYPES[type].id,
          summoned: !requested,
          ordinals,
          updates: peers[0].at,
          states: [...new Set(clip.map((v) => v[5]))],
          aux: [...new Set(clip.map((v) => v[7] ?? 0))],
          changes: clip,
        };
      });
      if (types.includes(ZT.SHEEP)) {
        const sheep = evidence.filter((z) => z.type === ZT.SHEEP);
        assert.equal(sheep.length, SHEEP.count);
        assert(sheep.every((z) => z.aux.some((v) => v !== 0)));
      }
      group.log(groupId + '-events', evidence);
    } finally {
      await group.all((p) =>
        p.call(
          'g.net.onMessage=q.beforeCast;delete q.beforeCast;delete q.wire;delete q.castClosed',
        ),
      );
    }
  }
  assert.equal(seen.size, ZTYPES.length);
  assert.equal(total, ZTYPES.length * group.team.length);
  assert(stubs > 0);
  assert.equal(active, total, 'Missing motion in an on-screen rig');
  group.log('catalogue', { types: seen.size, total, active, checks, stubs, summoned });
  await reset();
}
