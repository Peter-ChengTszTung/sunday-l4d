// Live set-piece holds driven by the same E input and the server's normal
// clock. God mode lets a fixed camera survive the horde. Add --query=calm
// for a clear comparison of the moving parts and their spatial music.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { getLevel } from '../shared/chapters/index';
import type { Player } from './cooperative';
import { listenAtOutput, saveOutput } from './audio-probe';
const routes = {
  carousel: [7, 2, 302, 4.2, 183, -0.301, 0.071],
  tram: [0, 8, 285.31, 0, 101.197, -0.831, 0.047],
  monorail: [7, 21, 983.69, 8.4, 111.137, -0.691, 0.072],
} as const;
export async function liveRide(
  a: Player,
  b: Player,
  url: string,
  query: string,
  expected: readonly string[],
  stage: string,
  dir: string,
) {
  const [ch, i, x, y, z, yaw, pitch] = routes[stage as keyof typeof routes];
  const def = getLevel(ch).def,
    s = def.steps[i],
    p = def.pickups[s.target!];
  assert(s.hold && s.cue === stage);
  const both = <T>(fn: (p: Player) => Promise<T>) => Promise.all([a, b].map(fn));
  const run = 'god&' + query;
  const code = await a.start(url, run, '', ch);
  assert.equal(await b.start(url, run, code, ch), code);
  await both((v) =>
    v.until(`g.mates.size===1&&g.level.def.id==='${def.id}'`, 'two on the same map'),
  );
  assert.deepEqual(await both((v) => v.call('return g.presentation')), expected);
  await a.call(`g.jump(${i})`);
  await both((v) => v.until(`g.state().step===${i}`, 'prepare'));
  const place = (v: Player, x: number, y: number, z: number, yaw: number, pitch: number) =>
    v.call(`
    await frames(22);
    Object.assign(m,{x:${x},y:${y},gy:${y},jy:0,z:${z},yaw:${yaw},pitch:${pitch}})
    await frames(25);
  `);
  const shot = (id: string) => both((v) => v.shot(id));
  await Promise.all([
    place(a, p.x, p.y ?? 0, p.z + 1.804, 0, -0.131),
    place(b, x, y, z, yaw, pitch),
  ]);
  const ear = expected[1] === 'realistic' ? b : a;
  await both(async (v) => {
    await v.until('window.__audio?.sanitizer && __audio.state==="running"', 'audio safeguards');
    await listenAtOutput(v.page);
  });
  await both((v) =>
    v.call(`
    q.beats=[];q.maxZ=0;q.turn=0;q.maxLift=-1;q.minLift=99
    const original=g.sound.organ?.bind(g.sound)
    if(original)g.sound.organ=(x,z,beat)=>{q.beats.push(beat);original(x,z,beat)}
    const spindle=g.app.root.findByName('gallopers-0')
    engine.on('frameend',()=>{
      q.maxZ=Math.max(q.maxZ,g.zeds.size)
      if(spindle&&g.state().holdout>0){
        const h=spindle.getLocalPosition().y
        q.maxLift=Math.max(q.maxLift,h);q.minLift=Math.min(q.minLift,h)
      }
    })
  `),
  );
  await shot('idle');
  await both((v) => v.call("rec.mark('motor')"));
  await a.key('KeyE');
  await both((v) => v.until('g.state().holdout>0', 'start hold', 4600));
  await both((v) => v.call('await frames(74)'));
  await shot('start');
  await a.until('g.state().holdout<=' + (s.hold - 7), 'seventh second');
  await both((v) => v.call("rec.mark('running')"));
  await shot('working');
  await a.until('g.state().holdout<=' + (s.hold - 15), 'fifteenth second');
  await both(async (v) => {
    const result = await saveOutput(v.page, join(dir, v === ear ? 'master' : 'master-companion'));
    assert.equal(result.summary.clips, 0);
  });
  await shot('hold');
  // Keep each CDP wait under its transport deadline, even on longer holds.
  if (s.hold >= 105) {
    await both((v) =>
      v.until('g.state().holdout<=75', 'last 75 seconds', (s.hold! - 75) * 1000 + 8000),
    );
    await shot('midway');
  }
  await both((v) =>
    v.until(`g.state().step>${i}`, 'doors release', Math.min(s.hold!, 105) * 1000 + 10000),
  );
  await shot('done');
  const data = await both((v) =>
    v.call<{
      gates: number;
      step: number;
      peak: number;
      beats: number[];
      low: number;
      high: number;
    }>(`
    return {gates:g.state().doors,step:g.state().step,peak:q.maxZ,beats:q.beats,low:q.minLift,high:q.maxLift}`),
  );
  assert.equal(data[0].step, data[1].step);
  for (const [index, d] of data.entries()) {
    for (const door of s.opens) assert(d.gates & (1 << door));
    console.log(
      stage,
      expected[index],
      d.step,
      d.gates,
      d.peak,
      'peak infected',
      d.beats.length,
      'beats',
      d.low,
      d.high,
    );
    if (stage === 'carousel') {
      assert(d.beats.length >= s.hold * 3.8);
      assert.equal(new Set(d.beats).size, d.beats.length);
      if (expected[index] === 'realistic') assert(d.low < 1.37 && d.high > 1.705);
    }
  }
}
