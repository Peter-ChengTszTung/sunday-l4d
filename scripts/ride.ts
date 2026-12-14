// Chapter 6B. Two clients board, two watch from across the deck.
// Use actual inputs for boarding and disembark via the server's release.
import assert from 'node:assert/strict';
import { getLevel } from '../shared/chapters';
import { PSTATUS, STOREY, TILE } from '../shared/constants';
import { RIDE, RIDE_ST } from '../shared/quests';
import type { Party } from './party';
import { walk } from './crossing';
import { turn } from './takes';

export async function dreamWheel(g: Party) {
  const ch = 7,
    L = getLevel(ch),
    d = L.def;
  const step = d.steps.findIndex((s) => s.kind === 'ride');
  const s = d.steps[step],
    r = s.ride!;
  assert(r && s.area && s.target !== undefined && s.opens.length);
  const button = d.pickups[s.target],
    x = Math.floor(button.x / TILE),
    z = Math.floor(button.z / TILE),
    lv = Math.round(button.y / STOREY);
  const gate = s.opens[0],
    [a] = g.team;
  await g.all((p) => p.call('q.events.length=0'));
  await a.call(`g.jump(${step})`);
  await g.wait(
    `g.state().step===${step}&&q.events.some(e=>e[0]==='tp'&&e[1]===m.id)`,
    'boarding checkpoint',
  );
  await g.frames(12);
  const positions: [number, number, number][] = [
    [x, z - 1, lv],
    [x + 2, z, lv],
    [x + 3, z + 9, lv],
    [x + 5, z + 9, lv],
  ];
  const approaches = await g.all((p, i) => walk(p, 0, ch, false, positions[i], step));
  g.log('boarding', approaches);
  await g.all(async (p, i) => {
    const target = i === 0 ? button : { x: r.cx, z: r.cz };
    const yaw = await p.call<number>(`return Math.atan2(m.x-${target.x},m.z-${target.z})`);
    await turn(p, yaw, i < 2 ? -0.18 : 0.276, 300);
    await p.call(`
      const spin=g.app.root.findByName('ferris-spin');
      const cars=spin.children.filter(e=>e.name.startsWith('gondola-'));
      if(cars.length!==12)throw Error('gondolas '+cars.length);
      const body=cars[0];
      const stats=q.orbit={frames:0,maxDrift:0,low:100,high:-100,tilt:0,seats:[],radius:0,packets:0};
      let last=-1;
      q.scanWheel=()=>{
        const {step,qx}=g.state();
        if(step!==${step}||qx?.[0]!==${RIDE_ST.RUNNING}||qx[1]<.05||qx[1]>.95)return;
        const seated=[m,...g.mates.values()].filter(u=>u.status&${PSTATUS.RIDE}).map(u=>u.id).sort();
        if(seated.join(',')!=='${g.ids.slice(0, 2).sort().join(',')}')stats.mismatch=seated;
        if(qx[1]!==last){
          stats.packets++;
          last=qx[1];
          stats.seats=seated;
        }
        const loc=body.getPosition();
        const y=loc.y;
        stats.frames++;
        stats.low=Math.min(stats.low,y);
        stats.high=Math.max(stats.high,y);
        const dist=Math.hypot(loc.x-${r.cx},y-${r.hubY},loc.z-${r.cz});
        stats.radius=Math.max(stats.radius,Math.abs(dist-${r.r}));
        stats.tilt=Math.max(stats.tilt,1-body.up.y);
        if(m.status&${PSTATUS.RIDE}){
          const drift=Math.hypot(m.x-loc.x,m.y-y,m.z-loc.z);
          stats.maxDrift=Math.max(stats.maxDrift,drift);
        }
      };
      engine.on('frameend',q.scanWheel);
    `);
  });
  await g.capture('boarding');
  await a.key('KeyE');
  const running = `g.state().step===${step}&&g.state().qx?.[0]===${RIDE_ST.RUNNING}`;
  await g.wait(running, 'wheel departure');
  await g.all((p, i) => p.until(`!!(m.status&${PSTATUS.RIDE})===${i < 2}`, 'riders and deck'));
  await g.all((p, i) => (i < 2 ? turn(p, -Math.PI / 2, -0.36, 560) : Promise.resolve()));
  await g.wait(running + '&&g.state().qx[1]>=.13', 'rising');
  await g.capture('rising');
  await g.wait(
    running + '&&g.state().qx[1]>=' + (RIDE.cueRange[0] + 0.04),
    'freight sightline',
    RIDE.duration * 600,
  );
  await g.capture('siding');
  await g.wait(running + '&&g.state().qx[1]>=.50', 'highest point', RIDE.duration * 600);
  await g.capture('apex');
  await g.wait(running + '&&g.state().qx[1]>=.77', 'descent', RIDE.duration * 600);
  await g.capture('descent');
  await g.wait(
    `!(m.status&${PSTATUS.RIDE})&&m.gy<${button.y + 0.08}&&g.state().step===${step + 1}&&(g.state().doors&(1<<${gate}))`,
    'clear the deck',
    RIDE.duration * 700,
  );
  await g.frames(8);
  await g.capture('back-on-deck');
  const stats = await g.all((p) =>
    p.call<{
      frames: number;
      packets: number;
      maxDrift: number;
      low: number;
      high: number;
      tilt: number;
      radius: number;
      mismatch?: number[];
      seats: number[];
      events: (number | string)[][];
    }>(`engine.off('frameend',q.scanWheel);
      return {...q.orbit,events:q.events.filter(e=>['step','use','door','msg'].includes(e[0]))};`),
  );
  g.log('orbit', stats);
  for (const [i, a] of stats.entries()) {
    assert(
      !a.mismatch && a.frames > 100 && a.packets >= 75,
      JSON.stringify({ ...a, events: undefined }),
    );
    assert(Math.abs(a.high - r.hubY - r.r) < 0.02 && a.low < r.hubY - r.r + 1);
    assert(a.radius < 0.001 && a.tilt < 0.0001);
    if (i < 2) assert(a.maxDrift < 0.1, 'wheel slip ' + a.maxDrift);
    assert.deepEqual(a.events, stats[0].events);
    for (const [, cue] of s.rideCue ?? [])
      assert(
        a.events.some((e) => e[0] === 'msg' && String(e[1]).includes(cue)),
        'apex dialogue',
      );
  }
}
