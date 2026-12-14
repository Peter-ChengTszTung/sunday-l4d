// Four production clients, each with its own input, update, rig and socket.
// Keep GPU contention on this machine separate from the single-view score.
// Both runs drive the same game. The server is never told which to measure.
import assert from 'node:assert/strict';
import type { PeerCost } from './peer-work';
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { WEAPONS, ZT } from '../shared/constants';
import type { Party } from './party';
import { sample, type Sample } from './live-benchmark';
import {
  clientName,
  commonWindow,
  continuousFight,
  enduranceWindows,
  intervalName,
  jointMs,
} from './review/concurrent';
import { frameProbe, displaySettings } from './frame-probe';
import { profileRendering } from './profile-start';

export async function measureSquad(
  group: Party,
  stage: 'performance' | 'stress' | 'skirmish' | 'joint',
  profile: boolean,
  compare: string,
  isolate: boolean,
  peerCosts: PeerCost,
) {
  assert(['performance', 'stress', 'skirmish', 'joint'].includes(stage));
  const endurance = process.argv.includes('--endurance');
  if (endurance) {
    assert.equal(stage, 'skirmish');
    assert(!profile && !compare && !isolate && !peerCosts, 'run the sustained trial alone');
  }
  const joint = stage === 'joint',
    stress = stage === 'stress' || joint,
    replenish = stage === 'skirmish' || joint;
  assert.equal(group.team.length, 4);
  const clients = group.team;
  const monitor = 1; // first Realism client in the alternating lineup
  const observer = clients[monitor];
  const samples: Sample[] = [];
  const marginal: Record<string, unknown> = {};
  const setup = {
    room: group.room,
    ...(endurance ? { windows: enduranceWindows, restockReserve: true } : {}),
    ids: group.ids,
    lineup: group.modes,
    monitor: observer.label,
    profile,
    concurrentRenderers: stress ? 4 : 1,
    diagnostic: peerCosts,
    displays: await group.all((p) =>
      p.call(`const d=engine.graphicsDevice;return ${displaySettings}`),
    ),
    screens: await group.all((p) =>
      p.call(`const d=engine.graphicsDevice;
       const ext=d.gl.getExtension('WEBGL_debug_renderer_info');
       return [d.width,d.height,ext&&d.gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)]`),
    ),
  };
  group.log('setup', setup);
  await group.all((p, i) =>
    stress || i === monitor ? p.call(frameProbe(profile && i === monitor)) : Promise.resolve(),
  );
  const gun = WEAPONS.findIndex((w) => w.id === 'smg');
  assert(gun >= 0);
  const reset = async () => {
    await group.all((p) => p.call('q.events.length=0;g.mouse.left=false'));
    await clients[0].call('g.jump(17)');
    await group.wait("g.state().step===17&&q.events.some(e=>e[0]==='tp'&&e[1]===m.id)", 'apron');
    await group.frames(8);
    await group.all((p, i) => {
      const [x, z] = [
        [429, 89.5],
        [425, 92],
        [430, 93.7],
        [427.7, 95.1],
      ][i];
      return p.call(`Object.assign(m,{x:${x},z:${z},gy:0,y:0,jy:0,yaw:-Math.PI/2,pitch:0,vx:0,vz:0});
        g.give(${gun}); await frames(30)`);
    });
    await group.wait(
      'g.mates.size===3&&g.zeds.size===0&&g.world.culled().mode==="baked"',
      'warm road',
    );
    await group.frames(48);
  };
  let finish: (() => Promise<void>) | undefined;
  for (const scene of replenish ? ['skirmish'] : ['squad', 'boss']) {
    await reset();
    if (profile && !finish) {
      await observer.call(
        'frameProbe.stalls.length=0; if(frameProbe.slowFrames)frameProbe.slowFrames.length=0',
      );
      finish = await profileRendering(observer.page, group.dir, stage);
    }
    const boss = scene === 'boss';
    const baseline = await group.all((p) => p.call<number>('q.events.length=0;return q.snaps'));
    // Suspend just the three extra rasterizers for the one-view trial.
    // PlayCanvas still advances their controllers and receives game state.
    if (!stress) await group.all((p, i) => p.call(`engine.autoRender=${i === monitor}`));
    const restoreAudio = peerCosts
      ? await (await import('./peer-work')).isolateAudio(group, monitor, peerCosts)
      : undefined;
    try {
      await clients[0].call(
        boss
          ? `g.spawn(${ZT.BELL},441,92)`
          : `for(let row=0;row<5;row++)
             for(let col=0;col<4;col++)g.spawn(0,441+1.21*row,90.2+col*1.22);`,
      );
      await group.wait(
        boss ? `[...g.zeds.values()].some(z=>z.type===${ZT.BELL})` : 'g.zeds.size>=20',
        'server wave',
      );
      await group.frames(6);
      // A fixed 120 frames can mean two seconds on Classic and fifteen
      // on Realism when all four are drawing. Warm up together first.
      const epoch = joint
        ? Math.max(
            ...(await group.all((p) =>
              p.call<number>('return performance.timeOrigin+performance.now()'),
            )),
          ) + 2300
        : 0;
      await group.all((p, i) =>
        p.call(`
        const start=${joint}?${epoch}-2000-performance.timeOrigin:performance.now();
        q.renders=0;
        q.drew=()=>q.renders++;
        engine.on('prerender',q.drew);
        let supplied=0,last=0;
        q.play=()=>{
          const sec=(performance.now()-start)*.001;
          if(sec<0)return;
          if(${replenish && i === 0} && sec-last>=.35){
            last=sec;
            const add=Math.min(6,20-g.zeds.size);
            for(let j=0;j<add;j++){
              const k=supplied++%20;
              g.spawn(0,441+(k>>2)*1.21,90.2+(k%4)*1.22);
            }
          }
          ${endurance ? `if(m.reserve[${gun}]<=0)m.reserve[${gun}]=${WEAPONS[gun].reserve};` : ''}
          const dx=Math.max(4,441-m.x-sec*1.4);
          m.yaw=-Math.PI/2+Math.atan2(m.z-92,dx)+Math.sin(2*sec+${i})*.055;
          m.pitch=${boss ? 0.045 : -0.008};
          g.mouse.left=(sec+${i}*.31)%1.7 < ${boss ? 0.22 : 0.61};
          if(sec<1)g.keys.add('KeyW');else g.keys.delete('KeyW');
        };
        engine.on('update',q.play);`),
      );
      const endPeers = peerCosts
        ? await (await import('./peer-work')).peerWork(group, peerCosts !== 'cpu')
        : undefined;
      const results = await Promise.all(
        clients.map((p, i) =>
          stress || i === monitor
            ? sample(
                p,
                joint ? clientName(i, group.modes[i]) : endurance ? intervalName(0) : scene,
                replenish ? 0 : stress ? 120 : 300,
                joint ? 0 : 10,
                '',
                '',
                replenish ? jointMs : 0,
                false,
                epoch,
              )
            : null,
        ),
      );
      if (endPeers) group.log(scene + '-costs', await endPeers());
      const focus = results[monitor]!;
      if (joint) {
        samples.push(...results.filter((r): r is Sample => r !== null));
        group.log('window', commonWindow(group.modes, samples));
      } else samples.push(focus);
      group.log(scene + '-timing', results);
      assert(focus.data.population.peak >= (boss ? 1 : 12));
      assert(focus.events.shot > 0 && focus.snapshots > 0, 'live fire and snapshots');
      if (replenish) {
        assert(
          focus.data.population.median >= 15 && focus.data.bodies.median >= 14,
          'sustained squad density',
        );
        assert(focus.events.zdie > 20, 'not enough attackers replaced');
      }
      assert.equal(focus.cull, 'baked');
      if (endurance) {
        // Same session, crowd, input clock and camera. Never pause, jump,
        // force a GC or take a screenshot between measurements. Replenish
        // reserve only so magazine changes still go through live reloads.
        for (let i = 1; i < enduranceWindows; i++) {
          // Bound the browser harness's event history. Check all four
          // shoot on every peer before clearing the previous window.
          const members = await group.all((p) =>
            p.call<number[]>(
              "const shots=[...new Set(q.events.filter(e=>e[0]==='shot').map(e=>e[1]))].sort();q.events.length=0;return shots;",
            ),
          );
          for (const ids of members)
            assert.deepEqual(ids, [...group.ids].sort(), intervalName(i - 1));
          const part = await sample(observer, intervalName(i), 0, 0, '', '', jointMs);
          samples.push(part);
          group.log(part.name + '-action', [part.events, part.snapshots, part.memory]);
        }
        group.log('coverage', continuousFight(samples));
      }

      if ((compare || isolate) && (boss || replenish)) {
        // Hold the final observed frame only after the last real sample.
        // The other sockets stay live. Leave the three peer renderers
        // paused throughout the paired timings on the observer.
        await group.all((p) =>
          p.call(`engine.off('update',q.play);
          g.mouse.left=false;g.keys.delete('KeyW');`),
        );
        if (isolate) {
          const { passCost } = await import('./pass-cost');
          marginal[scene] = await passCost(observer, scene);
        } else {
          const { comparePass } = await import('./compare-pass');
          marginal[scene] = await comparePass(observer, scene, compare);
        }
      }
    } finally {
      await restoreAudio?.();
      await group.all((p) =>
        p.call(`if(q.play)engine.off('update',q.play);
        if(q.drew)engine.off('prerender',q.drew);
        g.mouse.left=false;g.keys.delete('KeyW');engine.autoRender=true;`),
      );
    }
    const peers = await group.all((p, i) =>
      p.call<{ shots: number[]; snaps: number; bosses: number[]; renders: number }>(
        `return {renders:q.renders,shots:[...new Set(q.events.filter(e=>e[0]==='shot').map(e=>e[1]))].sort(),
         snaps:q.snaps-${baseline[i]},bosses:q.events.filter(e=>e[0]==='boss').map(e=>e[2])}`,
      ),
    );
    group.log(scene + '-members', peers);
    for (const [i, peer] of peers.entries()) {
      assert.equal(peer.renders > 0, stress || i === monitor, 'unexpected active camera count');
      assert(peer.snaps >= 8);
      assert.deepEqual(peer.shots, [...group.ids].sort());
      if (boss) assert(peer.bosses.length > 0);
    }
    await group.frames(5);
    // Screenshot capture drains WebGL and inspects every program. Keep it
    // outside the CPU trace and the list of long frames.
    if (!profile) await group.capture(scene);
    writeFileSync(
      join(group.dir, 'benchmark.json'),
      JSON.stringify({ startup: setup, samples, marginal }, null, 2) + '\n',
    );
  }
  if (finish) {
    const details = await observer.call(
      `return {stalls:frameProbe.stalls,uploads:window.transferCosts,targets:frameProbe.targets,disjoint:frameProbe.disjoint??0}`,
    );
    writeFileSync(join(group.dir, 'interruptions.json'), JSON.stringify(details, null, 2) + '\n');
    await finish();
    await group.capture('after-profile');
  }
}
