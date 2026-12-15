// Live indoor and outdoor exposures tied to the level viewer's shot list.
// Keep the same authored frames across runs, then pan a fixed path while
// the normal client receives server snapshots, updates and renders.
import assert from 'node:assert/strict';
import { buildShots } from '../client/tools/level-shots';
import { getLevel } from '../shared/chapters';
import { isIndoor } from '../shared/level';
import { PLAYER } from '../shared/constants';
import type { Player } from './cooperative';
import { sample, type Sample } from './live-benchmark';

const routes = [
  [12, 20], // diner and freight bridge
  [18, 16], // food court and footbridge
  [9, 17], // mixing floor and Fish Dock Road
  [12, 14], // ranger cabin and trail
  [15, 2], // refuge and viaduct
  [13, 14], // points and scrapyard
  [15, 9], // aquarium and beach
  [4, 2], // mirrors and Main Street
] as const;

export async function explore(
  p: Player,
  chapter: number,
  log: (s: Sample) => Promise<void>,
  hold?: string,
) {
  const L = getLevel(chapter),
    plan = buildShots(L);
  const route = routes[chapter];
  assert(route, 'Add indoor and outdoor cameras for ' + L.def.id);
  for (const [i, shot] of route.entries()) {
    const { eye, step, raised, node } = plan[shot];
    const name = i === 0 ? 'indoor' : 'outdoor';
    if (hold && name !== hold) continue;
    assert(
      !raised && isIndoor(L.def.floor[node]) === (i === 0),
      L.def.id + ' stale camera ' + name,
    );
    const task = L.def.steps[step];
    assert(!task.boss && !task.ride && task.kind !== 'escort', L.def.id + ' moving encounter');
    await p.call(`q.events.length=0;g.jump(${step});`);
    await p.until(
      `q.events.some(e=>e[0]==='tp' && e[1]===m.id) && g.state().chapter===${chapter}`,
      name + ' step',
    );
    const y = eye.y - PLAYER.eye;
    await p.call(`await frames(12);
    Object.assign(m,${JSON.stringify({ ...eye, y, gy: y, jy: 0, vx: 0, vz: 0 })});
    await frames(10);`);
    const n = 180;
    const move = `let k=0;
     const pan=()=>{m.yaw=${eye.yaw}+.61*Math.sin(2*Math.PI*++k/${n})};
     g.app.on('update',pan);`;
    const restore = `g.app.off('update',pan);m.yaw=${eye.yaw}`;
    const result = await sample(p, name, n, 60, move, restore);
    assert.equal(result.cull, 'baked');
    const [x, z, lastX, lastZ] = result.xz;
    assert(
      Math.hypot(x - eye.x, z - eye.z) < 0.6 && Math.hypot(lastX - eye.x, lastZ - eye.z) < 0.6,
      L.def.id + ' camera moved ' + name + ' ' + result.xz,
    );
    await log(result);
  }
}
