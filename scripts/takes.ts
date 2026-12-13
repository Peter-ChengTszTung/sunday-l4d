// Two actual clients in one room. Use the existing developer controls for
// scenery, loadout and population. Feed movement, actions and trigger input
// through Chromium. Debug clients have no pointer lock, so pan their view
// using elapsed time and the game's exposed yaw/pitch.
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { WEAPONS } from '../shared/constants';
import type { Player } from './cooperative';
import { film, type Cue } from './recording';

type Team = [Player, Player];
const both = <T>(pair: Team, fn: (p: Player, i: number) => Promise<T>) => Promise.all(pair.map(fn));
const move = (p: Player, key: string, held: boolean) => p.page.key(key, held);
async function trigger(p: Player, held: boolean) {
  const [x, y] = await p.call<number[]>('return [innerWidth/2,innerHeight/2]');
  await p.page.press(x, y, held);
}
const turn = (p: Player, yaw: number, pitch: number, ms: number) =>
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
  const chapter = scene === 'opening' || scene === 'aid' ? 0 : 5;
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
  else if (scene === 'aid') perform = await aid(pair);
  else throw Error('Unknown take ' + scene);
  await both(pair, (p) => p.shot('ready'));
  const data = await film(dir, pair, perform);
  await both(pair, (p) => p.shot('end'));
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

// Play the original opening at normal difficulty with unmodified server
// pacing. Pick up the two supplies, answer Dispatch and exit by the shutter.
async function opening(pair: Team) {
  const [a, b] = pair;
  await both(pair, (p, i) => turn(p, i ? -1.688 : -1.803, -0.198, 568));
  return async (cue: Cue) => {
    await wait(786);
    await both(pair, (p, i) => walk(p, i ? 52.61 : 56.6, i ? 20.54 : 20.57, -0.39, 515));
    await cue('supplies');
    await both(pair, (p) => p.key('KeyE'));
    await both(pair, (p) => p.until('m.primary>=0', 'supply pickup'));
    await wait(840);
    await Promise.all([turn(a, 0.987, -0.189, 1015), walk(b, 56.94, 14.91, -0.149, 716)]);
    await turn(b, 0, -0.242, 454);
    await cue('radio');
    await b.key('KeyE');
    await both(pair, (p) => p.until('g.state().step===1&&(g.state().doors&1)', 'radio answers'));
    await wait(312);
    await Promise.all([walk(a, 44.8, 13.17, -0.088, 665), turn(b, 1.67, -0.071, 882)]);
    await cue('shutter');
    await Promise.all([walk(a, 34.15, 12.746, -0.036, 419), walk(b, 37.62, 15.12, -0.049, 361)]);
    await cue('avenue');
    await Promise.all([turn(a, 2.22, -0.043, 439), turn(b, 1.993, -0.036, 408)]);
    await both(pair, (p, i) => cover(p, i, 4586));
    await cue('street');
    await both(pair, (p) => p.key('KeyR'));
    await Promise.all([walk(a, 27.62, 18.38, -0.091, 448), walk(b, 31.76, 20.1, -0.068, 458)]);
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
    await p.call(`await frames(24);Object.assign(m,{x:${i ? 27.53 : 25.84},z:${i ? 24.6 : 30.15},gy:0,y:0,jy:0,yaw:${i ? 2.85 : -0.301},pitch:-.077});
     if(${i})g.give(${WEAPONS.findIndex((w) => w.id === 'smg')});await frames(29)`);
    await p.key('KeyW');
    await p.call('await frames(101)');
  });
  await a.call('g.cheat({god:false})');
  await wait(253);
  return async (cue: Cue) => {
    await a.call(`for(let i=0;i<8;i++)g.spawn(0,24.76+i*.679,48.92+Math.sin(i*8.814));`);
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
    await cue('recovered');
    await b.key('KeyR');
    await wait(935);
    await both(pair, (p, i) => turn(p, i ? 2.911 : 3.26, -0.073, i ? 638 : 943));
    await wait(646);
  };
}
