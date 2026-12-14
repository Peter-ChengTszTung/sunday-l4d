// Two actual clients in one room. Use the existing developer controls for
// scenery, loadout and population. Feed movement, actions and trigger input
// through Chromium. Debug clients have no pointer lock, so pan their view
// using elapsed time and the game's exposed yaw/pitch.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { B } from '../client/src/realism/skeleton';
import { setTimeout as wait } from 'node:timers/promises';
import { walk as walkFinal } from './crossing';
import { getLevel } from '../shared/chapters';
import { BACT, BFX, bossParts, SNORER } from '../shared/bosses';
import { WEAPONS, ZT } from '../shared/constants';
import type { Player } from './cooperative';
import { film, type Cue } from './recording';

type Team = [Player, Player];
const both = <T>(pair: Team, fn: (p: Player, i: number) => Promise<T>) => Promise.all(pair.map(fn));
const move = (p: Player, key: string, held: boolean) => p.page.key(key, held);
async function trigger(p: Player, held: boolean) {
  const [x, y] = await p.call<number[]>('return [innerWidth/2,innerHeight/2]');
  await p.page.press(x, y, held);
}
export const turn = (p: Player, yaw: number, pitch: number, ms: number) =>
  p.call(`
 const y=m.yaw,v=m.pitch,start=performance.now();
 const dy=Math.atan2(Math.sin(${yaw}-y),Math.cos(${yaw}-y));
 for(;;){
   const t=Math.min(1,(performance.now()-start)/${ms}),u=t*t*(3-2*t);
   m.yaw=y+u*dy;
   m.pitch=v+u*(${pitch}-v);
   if(t>=1)break;
   await frames(1);
 }
`);

export async function take(
  a: Player,
  b: Player,
  url: string,
  query: string,
  expected: readonly string[],
  scene: string,
  dir: string,
) {
  const pair: Team = [a, b];
  assert.deepEqual([...expected].sort(), ['classic', 'realistic']);
  const flags = scene === 'opening' ? query : 'god&calm&' + query;
  const chapter = scene === 'tunnel' ? 4 : scene === 'opening' || scene === 'aid' ? 0 : 5;
  const code = await a.start(url, flags, '', chapter);
  assert.equal(await b.start(url, flags, code, chapter), code);
  await both(pair, (p) =>
    p.until(
      'g.mates.size===1&&peer()?.chibi.group.enabled&&g.world.culled().mode!=="loading"',
      'playable',
    ),
  );
  assert.deepEqual(await both(pair, (p) => p.call('return g.presentation')), expected);
  await both(pair, (p) => p.page.fitWindow());
  console.log('Room', code, 'Mara and Ren', expected);
  let perform: (cue: Cue) => Promise<void>;
  if (scene === 'apron' || scene === 'sync') {
    perform = await tolls(pair, scene === 'sync');
  } else if (scene === 'opening') perform = await opening(pair);
  else if (scene === 'tunnel') perform = await tunnel(pair);
  else if (scene === 'aid') perform = await aid(pair);
  else throw Error('Unknown take ' + scene);
  await both(pair, (p) => p.shot('ready'));
  const data = await film(dir, pair, perform);
  await both(pair, (p) => p.shot('end'));
  if (scene === 'aid') {
    const observer = expected.indexOf('realistic');
    const rows = await pair[observer].call<number[][]>('return q.rise');
    const camera = observer === 0;
    const heights = rows.map((row) => row[3]);
    const gap = Math.max(...heights.slice(1).map((h, i) => Math.abs(h - heights[i])));
    const a = heights.findIndex((h) => h > (camera ? 0.53 : 0.255));
    const b = heights.findIndex((h) => h > (camera ? 1.16 : 0.654));
    const duration = (rows[b]?.[0] ?? 0) - (rows[a]?.[0] ?? 0);
    console.log(
      'Recovery',
      camera ? 'local eye' : 'partner hip',
      rows.length,
      'frames',
      duration.toFixed(),
      'ms, largest step',
      gap.toFixed(3),
    );
    writeFileSync(
      join(dir, 'recovery.json'),
      JSON.stringify({ camera, gap, duration, rows }) + '\n',
    );
    assert(a >= 0 && b > a && duration > 130 && gap < 0.31, 'jump on standing');
  }
  const events = data.results.map((r) =>
    r.events.filter((e) =>
      ['zdie', 'shot', 'down', 'revived', 'shove', 'got', 'use', 'door', 'step'].includes(
        String(e[0]),
      ),
    ),
  );
  const summary = events[0].reduce<Record<string, number>>((a, e) => {
    const id = String(e[0]);
    a[id] = (a[id] || 0) + 1;
    return a;
  }, {});
  console.log('Shared events', summary);
  if (scene === 'opening') assert(summary.got >= 2);
  if (scene === 'aid') assert(summary.down === 1 && summary.revived === 1);
  assert(summary.shot > 0);
  assert.deepEqual(events[0], events[1], 'events in recordings');
}

async function tolls(pair: Team, short: boolean) {
  const [a, b] = pair;
  await a.call('g.jump(17)');
  await both(pair, (p) => p.until('g.state().step===17', 'weighbridge apron'));
  await both(pair, async (p, i) => {
    const gun = WEAPONS.findIndex((w) => w.id === (i ? 'smg' : 'rifle'));
    await p.call(
      `await frames(20);Object.assign(m,{x:${i ? 417.5 : 420.1},z:${i ? 92.87 : 90.96},gy:0,y:0,jy:0,yaw:-Math.PI/2,pitch:-.031});g.give(${gun});await frames(27);`,
    );
    await p.key('KeyW');
    await p.call('await frames(23)');
  });
  if (!short) {
    // Start off looking at the other survivor. Use the debug spawn only
    // outside their view, then play through in real time.
    await Promise.all([turn(a, 2.16, -0.156, 750), turn(b, -0.689, -0.14, 912)]);
    await both(pair, (p) => p.call('await frames(85)'));
    return (cue: Cue) => apron(pair, cue);
  }
  return async (cue: Cue) => {
    await a.call(`for(let j=0;j<3;j++){
     for(let i=0;i<7;i++)g.spawn(0,439+j*1.44+.47*Math.cos(i*7.17),92+(i-3)*1.13+.51*(j%2));
   }`);
    await both(pair, (p) => p.until('g.zeds.size>15', 'walkers on the apron'));
    await both(pair, (p) => move(p, 'KeyW', true));
    await wait(640);
    await cue('approach');
    await wait(680);
    await both(pair, (p) => move(p, 'KeyW', false));
    await trigger(a, true);
    await wait(250);
    await trigger(b, true);
    await wait(680);
    await cue('contact');
    await both(pair, (p, i) => turn(p, -Math.PI / 2 + (i ? 0.101 : -0.085), -0.02, 486));
    await both(pair, (p) => trigger(p, false));
    await both(pair, (p) => p.key('KeyR'));
    await wait(850);
    await cue('reload');
    await wait(1250);
  };
}

async function apron(pair: Team, cue: Cue) {
  const [a, b] = pair;
  const steer = (offset: number, pitch: number, ms: number) =>
    both(pair, (p, i) => turn(p, -Math.PI / 2 + (i ? offset : -offset), pitch, ms));
  await a.call(`for(let j=0;j<9;j++){
   for(let i=0;i<7;i++){
    const n=j*7+i;
    g.spawn(0,456+j*1.925+2.09*Math.cos(n*7.17),92+(i-3)*1.16+.51*Math.sin(n*11.94));
   }
 }`);
  await both(pair, (p) => p.until('g.zeds.size>43', 'walkers on the apron'));
  await wait(386);
  await cue('squad');
  await steer(0.042, -0.017, 1022);
  await both(pair, (p) => move(p, 'KeyW', true));
  await wait(1269);
  await cue('approach');
  await steer(-0.019, -0.019, 480);
  await both(pair, (p) => move(p, 'KeyW', false));
  await wait(493);
  await trigger(a, true);
  await wait(365);
  await trigger(b, true);
  await steer(0.065, -0.015, 725);
  await cue('contact');
  await steer(-0.11, -0.032, 802);
  await trigger(a, false);
  await move(a, 'KeyS', true);
  await a.key('KeyR');
  await steer(0.174, -0.036, 645);
  await trigger(b, false);
  await move(a, 'KeyS', false);
  await move(b, 'KeyS', true);
  await b.key('KeyR');
  await cue('reload');
  await wait(554);
  await move(b, 'KeyS', false);
  await steer(-0.134, -0.015, 738);
  await trigger(a, true);
  await wait(321);
  await trigger(b, true);
  await steer(0.226, -0.044, 845);
  await cue('crossfire');
  await steer(-0.03, -0.03, 856);
  await both(pair, (p) => trigger(p, false));
  await both(pair, (p) => p.key('KeyV'));
  await wait(472);
  await steer(0.371, -0.068, 520);
  await both(pair, (p) => trigger(p, true));
  await wait(596);
  await both(pair, (p) => trigger(p, false));
  await both(pair, (p) => p.key('KeyR'));
  await steer(0.217, -0.315, 749);
  await cue('road');
  await wait(812);
  await steer(0, -0.037, 614);
  await both(pair, (p) => move(p, 'KeyW', true));
  await wait(2521);
  await both(pair, (p) => move(p, 'KeyW', false));
  await cue('end');
  await wait(416);
}

async function walk(p: Player, x: number, z: number, pitch: number, ms: number) {
  const [a, b] = await p.call<number[]>('return [m.x,m.z]');
  const yaw = Math.atan2(a - x, b - z);
  await turn(p, yaw, pitch, ms);
  if (Math.hypot(a - x, b - z) < 0.48) return;
  await move(p, 'KeyW', true);
  try {
    await p.call(`
     const dx=${x - a},dz=${z - b};
     const limit=performance.now()+${1500 + 250 * Math.hypot(a - x, b - z)};
     for(;;){
       const along=((${x}-m.x)*dx+(${z}-m.z)*dz)/Math.hypot(dx,dz);
       if(along<=.42)break;
       if(performance.now()>limit)throw Error('Stopped short '+JSON.stringify({x:m.x,z:m.z,dx,dz,along}));
       await frames(1);
     }`);
  } finally {
    await move(p, 'KeyW', false);
  }
  await p.call('await frames(11)');
}

// Test driver only. Respond to the live director and follow visible walkers
// as they move. Input comes from the two browser clients independently.
async function cover(p: Player, side: number, duration: number) {
  let held = false;
  const end = performance.now() + duration;
  try {
    while (performance.now() < end) {
      const look = await p.call<number[] | null>(`
        if(m.st||!m.mag[m.weapon])return null;
        const rank=[];
        for(const z of g.zeds.values()){
          const x=m.x-z.x,a=m.z-z.z,d=Math.hypot(x,a);
          if(d>37||!g.level.hasLOS(m.x,m.gy+1.2,m.z,z.x,z.y+1.2,z.z,g.state().doors))continue;
          const yaw=Math.atan2(x,a),dy=Math.atan2(Math.sin(yaw-m.yaw),Math.cos(yaw-m.yaw));
          if(Math.abs(dy)>1.26&&d>6)continue;
          const lane=${side} ? -dy:dy;
          rank.push([d+Math.abs(dy)*6+lane*2,yaw,Math.atan2(z.y-m.gy-.259,d),Math.abs(dy),d]);
        }
        return rank.sort((l,r)=>l[0]-r[0])[0]??null;
      `);
      if (held && (!look || look[3] > 0.22)) {
        await trigger(p, false);
        held = false;
      }
      if (!look) {
        await wait(116);
        continue;
      }
      const [, angle, pitch, change, distance] = look;
      if (distance < 1.77) await p.key('KeyV');
      await turn(p, angle, pitch, Math.min(602, 106 + change * 274));
      if (!held) {
        await trigger(p, true);
        held = true;
        await wait(142);
      }
    }
  } finally {
    if (held) await trigger(p, false);
  }
}

// Play Suds & Bubbles at normal difficulty with unmodified server pacing.
// Take opposite ends of the washer row, meet at the radio and leave east.
async function opening(pair: Team) {
  const [a, b] = pair;
  const map = getLevel(0).def;
  const radio = map.steps[0].at!;
  const supplies = map.pickups
    .filter(
      (p) => p.kind === 'smg' && p.y === radio.y && Math.hypot(p.x - radio.x, p.z - radio.z) < 5,
    )
    .sort((l, r) => l.x - r.x);
  assert.equal(supplies.length, pair.length, 'two SMGs by the CB radio');
  await both(pair, (p, i) => turn(p, i ? -2.55 : -2.978, -0.198, 568));
  return async (cue: Cue) => {
    await wait(786);
    await Promise.all([walk(a, 16.85, 23.24, -0.233, 464), walk(b, 25.53, 17.94, -0.174, 548)]);
    await both(pair, (p, i) => walk(p, supplies[i].x, supplies[i].z, -0.59, 515));
    await cue('supplies');
    await both(pair, (p) => p.key('KeyE'));
    await both(pair, (p) => p.until('m.primary>=0', 'supply pickup'));
    await wait(685);
    // The new street has sleepers just behind the east shutter. Post a
    // lookout before answering and cover the exit while Ren moves up.
    await Promise.all([
      walk(a, 26.42, 23.42, -0.088, 665),
      walk(b, radio.x + 1.51, radio.z, -0.149, 716),
    ]);
    await Promise.all([walk(a, 27.2, 16.74, -0.061, 471), turn(b, 1.308, -0.242, 774)]);
    await turn(a, -1.646, -0.059, 505);
    await cue('radio');
    await b.key('KeyE');
    await both(pair, (p) => p.until('g.state().step===1&&(g.state().doors&1)', 'radio answers'));
    await cue('shutter');
    await Promise.all([
      cover(a, 0, 2019),
      walk(b, 27.4, 18.7, -0.071, 496).then(() => turn(b, -1.502, -0.071, 321)),
    ]);
    await both(pair, (p, i) => cover(p, i, 2917));
    await both(pair, (p) => p.key('KeyR'));
    await Promise.all([walk(a, 33.56, 17.25, -0.043, 419), walk(b, 32.31, 18.89, -0.049, 361)]);
    await both(pair, (p, i) => cover(p, i, 1950));
    await Promise.all([walk(a, 47.85, 17.52, -0.036, 419), walk(b, 43.62, 18.73, -0.049, 361)]);
    await cue('avenue');
    await Promise.all([turn(a, -3.015, -0.043, 439), turn(b, -2.912, -0.036, 408)]);
    await both(pair, (p, i) => cover(p, i, 4586));
    await cue('street');
    await both(pair, (p) => p.key('KeyR'));
    await Promise.all([walk(a, 50.62, 25.38, -0.091, 448), walk(b, 46.76, 24.1, -0.068, 458)]);
    await both(pair, (p, i) => turn(p, i ? 3.327 : 2.927, -0.035, i ? 459 : 596));
    await both(pair, (p) => move(p, 'KeyW', true));
    await wait(927);
    await cue('cover');
    await both(pair, (p) => move(p, 'KeyW', false));
    await both(pair, (p, i) => cover(p, i, 3659));
    await cue('return');
    await both(pair, (p) => p.key('KeyR'));
    await both(pair, (p, i) => turn(p, i ? 2.931 : 3.28, -0.14, 679));
    await wait(1139);
  };
}

// Recreate a rescue under the lamps on Marshmallow Avenue. Isolate a
// group of walkers with calm. Health, incapacitation, clearing them,
// movement to the downed partner and revival all run on normal rules.
async function aid(pair: Team) {
  const [a, b] = pair;
  await a.call('g.jump(1)');
  await both(pair, (p) => p.until('g.state().step===1', 'stand clear of the shutter'));
  await both(pair, async (p, i) => {
    await p.call(`await frames(24);Object.assign(m,{x:${i ? 47.53 : 45.84},z:${i ? 18.6 : 24.15},gy:0,y:0,jy:0,yaw:${i ? 2.85 : -0.301},pitch:-.077});
     if(${i})g.give(${WEAPONS.findIndex((w) => w.id === 'smg')});await frames(29)`);
    await p.key('KeyW');
    await p.call('await frames(101)');
  });
  await a.call('g.cheat({god:false})');
  await wait(253);
  return async (cue: Cue) => {
    await a.call(`for(let i=0;i<8;i++)g.spawn(0,44.76+i*.679,42.92+Math.sin(i*8.814));`);
    await both(pair, (p) => p.until('g.zeds.size>=7', 'approaching walkers'));
    await cue('patrol');
    await wait(658);
    await turn(a, -3.162, -0.048, 1049);
    await move(a, 'KeyW', true);
    await wait(482);
    await move(a, 'KeyW', false);
    await cue('crowd');
    await trigger(a, true);
    await wait(124);
    await trigger(a, false);
    await a.until('m.hp<83', 'first hits');
    await cue('danger');
    await turn(b, 2.976, -0.056, 524);
    await a.key('KeyV');
    await a.until('m.st===1', 'down');
    await b.until('peer()?.st===1', 'need help');
    await cue('down');
    await wait(273);
    const position = () =>
      b.call<number[]>('const r=peer();return [r.x,r.z,m.x,m.z,Math.atan2(m.x-r.x,m.z-r.z)]');
    let [, , , , angle] = await position();
    await turn(b, angle - 0.147, -0.024, 182);
    await trigger(b, true);
    try {
      await turn(b, angle + 0.175, -0.022, 1134);
      await turn(b, angle - 0.15, -0.047, 866);
    } finally {
      await trigger(b, false);
    }
    await cue('clear');
    // Sweep up stragglers with the normal game input. Read only the
    // current client's visible poses. Leave all contact/damage to the game.
    for (let n = 0; n < 6; n++) {
      const look = await b.call<number[] | null>(`
       const gap=z=>Math.hypot(m.x-z.x,m.z-z.z);
       const z=[...g.zeds.values()].sort((u,v)=>gap(u)-gap(v))[0];
       if(!z)return null;
       return [Math.atan2(m.x-z.x,m.z-z.z),Math.atan2(-.283,gap(z)),m.mag[m.weapon]];
     `);
      if (!look) break;
      if (!look[2]) {
        await b.key('KeyR');
        await wait(1598);
      }
      await turn(b, look[0], look[1], 210);
      await trigger(b, true);
      await wait(348);
      await trigger(b, false);
      await wait(89);
    }
    await b.until('g.zeds.size===0', 'clear avenue', 1400);
    const [x, z, bx, bz] = await position();
    const d = Math.hypot(x - bx, z - bz);
    angle = Math.atan2(bx - x, bz - z);
    await Promise.all([
      turn(a, angle + Math.PI, 0.129, 841),
      walk(b, x + ((bx - x) * 1.66) / d, z + ((bz - z) * 1.66) / d, -0.238, 306),
    ]);
    await turn(b, angle, -0.529, 349);
    await cue('reach');
    await both(pair, (p, i) =>
      p.call(`
      if(g.presentation!=='realistic')return;
      const start=performance.now();
      q.rise=[];
      q.follow=()=>{
        const who=${i ? 'peer()' : 'm'};
        const height=${i ? 'who.chibi.motion.joints[' + B.pelvis + '].getLocalPosition().y' : 'g.camera.getPosition().y-m.y'};
        q.rise.push([performance.now()-start,who.st,who.rev,height]);
      };
      g.app.on('frameend',q.follow);
    `),
    );
    await move(b, 'KeyE', true);
    try {
      await b.until('peer().rev>.37', 'giving aid');
      await cue('help');
      await a.until('m.st===0&&m.hp>1', 'received help');
    } finally {
      await move(b, 'KeyE', false);
    }
    await b.until('peer()?.st===0&&peer().hp===30', 'standing');
    await both(pair, (p, i) => turn(p, angle + (i ? 0 : Math.PI), -0.092, 632));
    await both(pair, (p) => p.call("if(q.follow)g.app.off('frameend',q.follow)"));
    await cue('recovered');
    await b.key('KeyR');
    await wait(935);
    await both(pair, (p, i) => turn(p, i ? 2.911 : 3.26, -0.073, i ? 638 : 943));
    await wait(646);
  };
}

// Reach the tunnel by navigating the actual stairs, then start the
// recording looking over a teammate's shoulder. One camera follows the
// bubble through the scope. The other stays wide, covering the approach
// against the infected that spawn during the gust. Both use player input.
// A debug jump, supplied gear and invulnerability isolate this late fight.
// Calm mutes the director's extra groups. The boss still wakes its own.
async function tunnel(pair: Team) {
  const [a] = pair;
  const stage = getLevel(4).def.steps.length - 1;
  const goal = getLevel(4).def.steps[stage];
  assert.equal(goal.boss, 'snorer');
  const gate = goal.bossOpens![0],
    bit = 1 << gate;
  const spot = bossParts(ZT.SNORER, BACT.snorer.INHALE)[0];
  await a.call(`q.events.length=0;g.jump(${stage})`);
  await both(pair, (p) =>
    p.until(
      `g.state().step===${stage}&&!(g.state().doors&${bit})&&
    [...g.zeds.values()].some(z=>z.type===${ZT.SNORER})&&q.events.some(e=>e[0]==='tp'&&e[1]===m.id)`,
      'arrive on the roof',
      25000,
    ),
  );
  const stairs = await both(pair, async (p, i) => {
    await p.call('await frames(30)');
    const route = await walkFinal(p, i, 4, true);
    const wi = WEAPONS.findIndex((w) => w.id === (i ? 'smg' : 'stargazer'));
    await p.call(`g.give(${wi});await frames(21);`);
    await turn(p, i ? -1.325 : -1.678, -0.04, 578);
    return route.distance;
  });
  console.log('Stairs', stairs);
  return async (cue: Cue) => {
    await wait(560);
    const run = both(pair, (p, i) =>
      p.call(`
      const select=()=>document.dispatchEvent(new MouseEvent('mousedown',{button:1}));
      const scope=${!i},line=${i ? 93.28 : 92.46};
      const start=performance.now(),clamp=(s,d)=>Math.min(d,Math.max(-d,s));
      let last=start,hold=0,shots=0,closest=Infinity;
      try{
        while(!(g.state().doors&${bit})){
          const now=performance.now(),dt=Math.max(.004,Math.min(.08,(now-last)/1000));
          last=now;
          if(now-start>72800)throw Error('Missed tunnel exit '+JSON.stringify([m.x,m.z,m.gy,shots,m.mag[m.weapon],g.state()]));
          const boss=[...g.zeds.values()].find(z=>z.type===${ZT.SNORER});
          if(!boss){await frames(1);continue;}
          // Change position with the roll. The last lane sits across
          // the roof of a parked car from the initial vantage point.
          const lastLane=boss.z>95,watch=lastLane?(scope?759.76:759.09):(scope?755.91:754.58);
          const inhale=(!lastLane||m.x>758.41)&&(boss.aux&15)===${BACT.snorer.INHALE}&&m.x>=boss.x-${SNORER.gustRange - 1}&&m.x>745;
          const walk=(!scope||!inhale)&&m.x<watch-.28;
          const pos=[...g.zeds.values()].filter(z=>z.type!==${ZT.SNORER}&&z.x>m.x-1.18)
            .map(z=>[Math.hypot(z.x-m.x,z.z-m.z),z])
            .filter(([d,z])=>d<9.5&&g.level.hasLOS(m.x,m.gy+1.2,m.z,z.x,z.y+1.2,z.z,g.state().doors))
            .sort((a,b)=>a[0]-b[0]);
          const other=!scope&&!inhale&&pos.length&&(!walk||pos[0][0]<2.52)&&m.mag[m.weapon]?pos[0][1]:null;
          const press=walk&&!other;
          const dx=press?-1.842:other?m.x-other.x:m.x-boss.x+Math.sin(boss.ry)*${spot.f};
          const dz=press?m.z-line:other?m.z-other.z:m.z-boss.z+Math.cos(boss.ry)*${spot.f};
          const dy=(other?other.y+1.38:boss.y+${spot.y})-g.camera.getPosition().y;
          const turn=Math.atan2(dx,dz)-m.yaw,angle=Math.atan2(Math.sin(turn),Math.cos(turn));
          if(press&&Math.abs(angle)<.6)g.keys.add('KeyW');else g.keys.delete('KeyW');
          const pitch=press?-.052:Math.atan2(dy,Math.hypot(dx,dz))-(scope?m.recoil:0);
          m.yaw+=clamp(angle,dt*3.11);
          m.pitch+=clamp(pitch-m.pitch,dt*1.24);
          const shoot=scope?inhale:!!other;
          if(scope&&shoot!==!!m.sighted&&(!shoot||Math.abs(angle)<.139))select();
          hold=shoot&&(!scope||m.sighted)&&Math.abs(angle)<.053?hold+dt:0;
          g.mouse.left=hold>(scope?.253:.082);
          if(g.mouse.left&&m.fireCd<=0&&m.mag[m.weapon]>0&&m.reloadT<=0)shots++;
          closest=Math.min(closest,boss.x-m.x);
          await frames(1);
        }
      }finally{
        g.keys.delete('KeyW');g.mouse.left=false;
        if(m.sighted)select();
      }
      return {shots,closest};
    `),
    );
    const marks = (async () => {
      await cue('entry');
      for (let j = 1; j <= 3; j++) {
        await a.until(
          `q.events.filter(e=>e[0]==='bfx'&&e[2]===${BFX.BUBBLE_POP}).length>=${j}`,
          'bubble ' + j,
          43500,
        );
        await cue('bubble' + j);
        if (j < 3) {
          await a.until(
            `q.events.filter(e=>e[0]==='bfx'&&e[2]===${BFX.SNORE_ROLL}).length>=${j}`,
            'roll ' + j,
            10000,
          );
          await wait(725);
          await cue('roll' + j);
        }
      }
    })();
    const [results] = await Promise.all([run, marks]);
    console.log('Reached gate', results);
    await cue('gate');
    await both(pair, async (p, i) => {
      await turn(p, i ? -1.528 : -1.621, -0.06, 460);
      await move(p, 'KeyW', true);
      await wait(1211);
      await move(p, 'KeyW', false);
    });
    await wait(742);
    await cue('passage');
    await wait(690);
    const outcome = await both(pair, (p) =>
      p.call<number[][]>(`return q.events.filter(e=>
       (e[0]==='bfx'&&[${[BFX.BUBBLE_POP, BFX.SNORE_ROLL, BFX.SNORE_OFF].join(',')}].includes(e[2]))||(e[0]==='door'&&e[1]===${gate}))`),
    );
    assert.deepEqual(outcome[0], outcome[1]);
    assert.deepEqual(
      outcome[0].slice(0, -1).map((e) => e[2]),
      [
        BFX.BUBBLE_POP,
        BFX.SNORE_ROLL,
        BFX.BUBBLE_POP,
        BFX.SNORE_ROLL,
        BFX.BUBBLE_POP,
        BFX.SNORE_OFF,
      ],
    );
    assert.deepEqual(outcome[0].at(-1), ['door', gate, 1]);
  };
}
