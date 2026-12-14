// Start each case via the real developer checkpoint facility, then use
// only movement inputs to walk the last leg on all four clients. The
// gather test, score screen and 16-second changeover belong to Room.
import assert from 'node:assert/strict';
import { CHAPTERS, getLevel, nextChapter } from '../shared/chapters';
import { BACT, BFX, SNORER, bossParts } from '../shared/bosses';
import { ZT, WEAPONS, TILE, PLAYER, weaponIndex } from '../shared/constants';
import type { Party } from './party';
import type { Player } from './cooperative';

interface Travel {
  start: number[];
  finish: number[];
  distance: number;
  frames: number;
  slowest: number;
  levels: number[];
  closest: number;
  turns: number;
}

export async function walk(
  p: Player,
  index: number,
  ch: number,
  tunnel = false,
  cell?: [x: number, z: number, lv: number],
  stepIndex = -1,
) {
  return p.call<Travel>(`
 const L=g.level,step=L.def.steps.at(${stepIndex}),area=${cell ? JSON.stringify({ x0: cell[0], z0: cell[1], x1: cell[0], z1: cell[1], lv: cell[2] }) : tunnel ? '{x0:366,x1:369,z0:46,z1:46,lv:1}' : 'step.area'},mask=g.state().doors;
 const end=L.centre.bind(L), goal=[];
 const here=()=>L.nodeAt(m.x,m.gy+.05,m.z);
 const inside=()=>L.inRect(m.x,m.gy,m.z,area);
 for(let z=area.z0;z<=area.z1;z++)for(let x=area.x0;x<=area.x1;x++){
    const node=L.node(x,z,area.lv||0);
    if(!L.blocked(node,mask))goal.push(node);
 }
 const near=n=>Math.hypot(end(n).x-step.at.x,end(n).z-step.at.z);
 goal.sort((a,b)=>near(a)-near(b));
 if(!goal.length)throw Error('No walkable gathering tile');
 const start=[m.x,m.gy,m.z],levels=new Set();
 let framesTaken=0,slowest=0,travel=0,closest=Infinity,turns=0,first=here(),arrived=0;
 const started=performance.now();
 let stalled=0;
 try{
  for(let replan=0;replan<5;replan++){
    const target=goal[(${index}+replan*4)%goal.length];
    const field=L.distanceField([target],mask);
    const route=[here()], nb=[];
    if(field[here()]>=32767){
       if(replan===4)throw Error('Unreachable from '+JSON.stringify([start,here(),end(target)]));
       continue;
    }
    while(route.at(-1)!==target) {
      const node=route.at(-1),n=L.neighbors8(node,mask,nb);
      let candidate=node;
      for(let i=0;i<n;i++)if(field[nb[i]]<field[candidate])candidate=nb[i];
      if(candidate===node)throw Error('Lost path at '+node);
      route.push(candidate);
    }
    let at=0,last=performance.now();
    while(at<route.length&&!g.state().ended){
      const now=performance.now(),x=m.x,z=m.z;
      if(now-started>50000)throw Error('Walk timed out on '+L.def.id+' '+JSON.stringify([x,m.gy,z,end(route[at]),at,m.pinned,m.pinType,m.kdT,m.status,m.mount,m.vx,m.vz,travel,framesTaken, g.state()]));
      const point=end(route[at]),dx=x-point.x,dz=z-point.z,d=Math.hypot(dx,dz);
      levels.add(L.lvOf(here()));
      closest=Math.min(closest,Math.hypot(x-step.at.x,z-step.at.z));
      if(d<.4){at++;last=now;turns++;continue;}
      if(now-last>1800)break;
      // Brake out lateral momentum around turns to avoid circling a
      // tile centre indefinitely at high refresh rates.
      m.yaw=Math.atan2(dx+.045*m.vx,dz+.045*m.vz);
      m.pitch=Math.min(.22,Math.max(-.25,(point.y-m.gy)*.21-.08));
      // On the approach to Maple Tunnel the live director can fill the
      // stairwell. Deal with close attackers using ordinary inputs.
      if (${tunnel}) {
        let foe,near=3.6;
        for (const zed of g.zeds.values()) {
          const d=Math.hypot(m.x-zed.x,m.z-zed.z);
          if(d<near && Math.abs(m.gy-zed.y)<1.45){foe=zed;near=d;}
        }
        g.mouse.left=!!foe;
        if(foe){
          m.yaw=Math.atan2(m.x-foe.x,m.z-foe.z);
          m.pitch=Math.atan2(foe.y+.93-g.camera.getPosition().y,near)-m.recoil;
          if(near<1.15&&framesTaken%32===0)g.shove();
          g.keys.delete('KeyW');
          last=now;stalled=0;
        } else g.keys.add('KeyW');
      } else g.keys.add('KeyW');
      await frames(1);
      const elapsed=performance.now()-now;
      framesTaken++;slowest=Math.max(slowest,elapsed);
      const moved=Math.hypot(m.x-x,m.z-z);
      travel+=moved;
      stalled=moved<.006?stalled+elapsed:0;
      if(stalled>600){stalled=0;break;}
      if(g.state().chapter!==${ch})throw Error('Chapter changed on approach');
    }
    g.keys.delete('KeyW');
    await frames(12);
    if(inside()){arrived=1; break;}
  }
 }finally{g.keys.delete('KeyW');if(${tunnel})g.mouse.left=false;}
 if(!arrived)throw Error('Stopped outside '+L.def.id+' '+JSON.stringify({start,x:m.x,y:m.gy,z:m.z,area,first,goal,travel,framesTaken,turns,near:[...g.zeds.values()].filter(z=>Math.hypot(m.x-z.x,m.z-z.z)<5).map(z=>[z.id,z.type,z.st,z.x,z.z,z.y]),pin:m.pinned,by:m.pinType,kd:m.kdT,mount:m.mount,status:m.status,state:g.state()}));
 return {start,finish:[m.x,m.gy,m.z],distance:travel,frames:framesTaken,slowest,levels:[...levels],closest,turns};
 `);
}

// ch5a ends with a boss gate. Keep the full director live for the fight,
// navigate the stairs and drive the normal client controls. Never synthesize
// a hit, door or health event. Boss minions persist even in debug calm.
async function mapleTunnel(g: Party, ch: number, gate: number) {
  const bit = 1 << gate;
  const wi = WEAPONS.findIndex((w) => w.id === 'stargazer');
  const spot = bossParts(ZT.SNORER, BACT.snorer.INHALE)[0];
  await g.wait(
    `!(g.state().doors&${bit})&&[...g.zeds.values()].some(z=>z.type===${ZT.SNORER})`,
    'tunnel sealed',
    22000,
  );
  await g.all((p) => p.call(`g.give(${weaponIndex('rifle')});await frames(12)`));
  g.log('stairs', await g.all((p, i) => walk(p, i, ch, true)));
  const attempts = g.all((p, i) =>
    p.call(`
  g.give(${wi});
  await frames(12);
  const l=performance.now(),select=()=>document.dispatchEvent(new MouseEvent('mousedown',{button:1}));
  let e=0,stable=0,reached=0;
  try {
    while(!(g.state().doors&${bit})){
       const z=[...g.zeds.values()].find(z=>z.type===${ZT.SNORER});
       if(performance.now()-l>88000)throw Error('Maple timeout '+JSON.stringify({at:[m.x,m.gy,m.z],pinned:m.pinned,act:z?.aux,shots:e,reach:reached,pops:q.events.filter(e=>e[0]==='bfx'&&e[2]===${BFX.BUBBLE_POP}).length}));
       if(!z){await frames(2);continue;}
       const act=z.aux&15;
       const mark=${754 + i * 1.3},line=${92.4 + i * 0.4};
       const fire=act===${BACT.snorer.INHALE}&&m.x>=z.x-${SNORER.gustRange - 1}&&m.x>745;
       if(!fire&&m.x<mark-.26) {
         if(m.sighted)select();
         g.mouse.left=false;stable=0;
         const next=Math.min(m.x+1.5,mark);
         m.yaw=Math.atan2(m.x-next,m.z-line);m.pitch=-.065;
         g.keys.add('KeyW');
       }else{
         g.keys.delete('KeyW');
         const dx=m.x-z.x+Math.sin(z.ry)*${spot.f},dz=m.z-z.z+Math.cos(z.ry)*${spot.f};
         m.yaw=Math.atan2(dx,dz);
         m.pitch=Math.atan2(z.y+${spot.y}-g.camera.getPosition().y,Math.hypot(dx,dz))-m.recoil;
         if(fire&&!m.sighted)select();
         if(!fire&&m.sighted)select();
         stable=fire&&m.sighted?stable+1:0;
         g.mouse.left=stable>9;
         if(g.mouse.left&&m.fireCd<=0)e++;
       }
       reached=Math.max(reached,m.x);
       await frames(1);
    }
  } finally {g.keys.delete('KeyW');g.mouse.left=false;if(m.sighted)select();}
  return {e,reached,elapsed:performance.now()-l};
 `),
  );
  // Observe the first pop before anyone leaves the encounter.
  const shots = (async () => {
    await g.wait(`q.events.some(e=>e[0]==='bfx'&&e[2]===${BFX.BUBBLE_POP})`, 'first bubble', 92000);
    await g.capture('tunnel');
  })();
  const [reports] = await Promise.all([attempts, shots]);
  g.log('tunnel', reports);
  const events = await g.all((p) =>
    p.call<number[][]>(`return q.events.filter(e=>
 (e[0]==='bfx'&&[${[BFX.BUBBLE_POP, BFX.SNORE_ROLL, BFX.SNORE_OFF].join(',')}].includes(e[2]))||(e[0]==='door'&&e[1]===${gate}))`),
  );
  for (const r of events) assert.deepEqual(r, events[0]);
  const acts = events[0].slice(0, -1).map((e) => e[2]);
  assert.deepEqual(acts, [
    BFX.BUBBLE_POP,
    BFX.SNORE_ROLL,
    BFX.BUBBLE_POP,
    BFX.SNORE_ROLL,
    BFX.BUBBLE_POP,
    BFX.SNORE_OFF,
  ]);
  assert.deepEqual(events[0].at(-1), ['door', gate, 1]);
  g.log('door', events[0]);
  await g.team[0].call('g.cheat({calm:true})');
  await g.frames(36);
  const gear = WEAPONS.findIndex((w) => w.id === 'rifle');
  const clear = await g.all((p) =>
    p.call(`
  const initial=[...g.zeds.values()].map(z=>[z.id,z.type,z.x,z.z]);
  const started=performance.now();
  g.give(${gear});await frames(12);
  let target=0,stable=0,none=0;
  try {
   while(performance.now()-started<14000){
    const d=z=>Math.hypot(m.x-z.x,m.z-z.z);
    const near=[...g.zeds.values()].filter(z=>Math.abs(m.gy-z.y)<1.2&&d(z)<15);
    near.sort((a,b)=>d(a)-d(b));
    if(!near.length){
      g.mouse.left=false;
      if(++none>20)break;
      await frames(1);continue;
    }
    none=0;
    const z=near[0];
    if(target!==z.id){stable=0;target=z.id;}
    const y=g.camera.getPosition().y;
    m.yaw=Math.atan2(m.x-z.x,m.z-z.z);
    m.pitch=Math.atan2(z.y+.917-y,d(z))-m.recoil;
    g.mouse.left=++stable>3;
    if(d(z)<1.15&&stable%37===0)g.shove();
    await frames(1);
   }
  }finally{g.mouse.left=false;}
  return {initial,elapsed:Math.round(performance.now()-started),cleared:q.events.filter(e=>e[0]==='zdie'&&initial.some(a=>a[0]===e[1])).map(e=>e[1])};
  `),
  );
  g.log('companions', clear);
  await g.frames(24);
  g.log(
    'released',
    await g.all((p) =>
      p.call(
        'return {x:m.x,y:m.gy,z:m.z,pin:m.pinned,by:m.pinType,kd:m.kdT,status:m.status,mask:g.state().doors,remaining:g.zeds.size}',
      ),
    ),
  );
}

export async function crossing(g: Party, ch: number, legs: number) {
  const ids = g.ids.slice();
  assert(Number.isInteger(legs) && legs > 0 && legs <= 4);
  const wi = WEAPONS.findIndex((w) => w.id === 'smg');
  for (let leg = 0; leg < legs; leg++) {
    const from = CHAPTERS[ch],
      def = getLevel(ch).def,
      stage = def.steps.length - 1;
    assert.equal(def.steps[stage].kind, 'gather');
    const next = nextChapter(ch),
      to = CHAPTERS[next];
    const through = to.no === from.no && to.part > from.part;
    await g.wait(
      `g.state().chapter===${ch}&&g.world.culled().mode==='baked'&&g.mates.size===3`,
      'ready ' + def.id,
      45000,
    );
    await g.all((p) => p.call('q.events.length=0'));
    const snore = def.steps[stage].boss === 'snorer';
    // Teleporting to Chapter 1's last step would place everyone inside
    // the rebuilt shuttle. Play its ignition and timed hold from outside.
    const enter = ch === 0 ? stage - 1 : stage;
    await g.team[0].call((snore ? 'g.cheat({calm:false});' : '') + 'g.jump(' + enter + ')');
    await g.wait(
      `g.state().step===${enter}&&q.events.some(e=>e[0]==='tp'&&e[1]===m.id)`,
      'final stage ' + def.id,
    );
    await g.frames(30);
    if (enter !== stage) {
      const ignition = def.steps[enter];
      assert(ignition.kind === 'use' && ignition.target !== undefined && ignition.hold);
      const start = def.pickups[ignition.target],
        driver = g.team[0],
        gate = 1 << ignition.opens[0];
      const approach = await walk(
        driver,
        0,
        ch,
        false,
        [Math.floor(start.x / TILE) + 1, Math.floor(start.z / TILE), 0],
        enter,
      );
      g.log('ignition', approach);
      await driver.call(
        `m.yaw=Math.atan2(m.x-${start.x},m.z-${start.z});m.pitch=-.34;await frames(12)`,
      );
      await driver.key('KeyE');
      await g.wait(`g.state().holdout>0&&!(g.state().doors&${gate})`, 'ignition');
      await g.capture('shuttle-hold');
      await g.wait(`g.state().holdout<${ignition.hold / 2}`, 'shuttle halfway', 110000);
      await g.wait(`g.state().step===${stage}&&(g.state().doors&${gate})`, 'shuttle door', 110000);
    }
    if (snore) await mapleTunnel(g, ch, def.steps[stage].bossOpens![0]);
    await g.all((p) => p.call(`g.give(${wi});m.mag[${wi}]-=3;`));
    await g.frames(15);
    const crew = [g.team[0], g.team[1], g.team[2]];
    const order = await Promise.all(crew.map((p, i) => walk(p, i, ch)));
    const held = await g.all((p) =>
      p.call<boolean>(`
      if(g.state().ended)throw Error('Early win');
      return g.level.inRect(m.x,m.gy,m.z,g.level.def.steps.at(-1).area)`),
    );
    assert.deepEqual(held, [true, true, true, false], def.id + ' waiting for last survivor');
    await g.capture(def.id + '-waiting');
    order.push(await walk(g.team[3], 3, ch));
    g.log(def.id + '-walk', order);
    await g.wait(
      "g.state().ended&&q.events.some(e=>e[0]==='end')",
      'board together ' + def.id,
      8000,
    );
    await g.frames(18);
    const results = await g.all((p) => p.call<unknown[]>("return q.events.find(e=>e[0]==='end')"));
    for (const result of results) {
      assert.deepEqual(result, results[0]);
      assert.equal(result[1], 1);
      assert.equal(result[5], next);
    }
    assert.equal((results[0][4] as number[][]).length, 4);
    g.log(def.id + '-end', results[0]);
    await g.capture(def.id + '-end');
    await g.wait(
      `!g.state().ended&&g.state().chapter===${next}&&g.mates.size===3&&g.world.culled().mode==='baked'`,
      'automatic transition to ' + to.id,
      60000,
    );
    await g.frames(35);
    const loads = await g.all((p) =>
      p.call<{
        id: number;
        room: string;
        map: string;
        primary: number;
        bullets: number;
        mask: number;
        reset: unknown[];
        sound: string;
        snaps: number;
        contexts: number;
      }>(`
      return {id:m.id,room:location.hash.slice(1),map:g.level.def.id,
       primary:m.primary,bullets:m.mag[${wi}],mask:g.state().doors,reset:q.events.findLast(e=>e[0]==='reset'),
       sound:g.sound.ctx?.state,snaps:q.snaps,contexts:observer.audio}`),
    );
    for (const [i, r] of loads.entries()) {
      assert.equal(r.room, g.room);
      assert.equal(r.id, ids[i]);
      assert.equal(r.map, to.id);
      assert.deepEqual(r.reset, loads[0].reset);
      assert.equal(r.mask, loads[0].mask);
      assert.equal(r.reset[5], Number(through));
      assert.equal(r.primary, through ? wi : -1);
      assert.equal(r.bullets, WEAPONS[wi].mag - (through ? 3 : 0));
      assert.equal(r.contexts, 1);
    }
    g.log(def.id + '-next', loads);
    await g.capture(def.id + '-next');
    ch = next;
  }
}

// Take the rebuilt diner's checkpoint, open the next gate with E and
// let a real wave defeat the team. Room owns the loss timer and reset.
export async function checkpoint(g: Party) {
  const ch = 0,
    L = getLevel(ch),
    { steps } = L.def;
  const stage = steps.findIndex(
    (s, i) =>
      s.kind === 'gather' &&
      s.checkpoint &&
      steps[i + 1]?.kind === 'use' &&
      steps[i + 1].opens.length &&
      s.objective.includes('Kettle Corner Diner'),
  );
  assert(stage > 0, 'missing diner checkpoint');
  const gather = steps[stage],
    lever = steps[stage + 1],
    gate = lever.opens[0];
  assert(gather.area && lever.target !== undefined);
  const usr = g.team[0],
    runner = g.team[1];
  await g.all((p) => p.call('q.events.length=0'));
  await usr.call(`g.jump(${stage})`);
  await g.wait(
    `g.state().step===${stage}&&q.events.some(e=>e[0]==='tp'&&e[1]===m.id)`,
    'checkpoint approach',
  );
  await g.frames(18);
  const travel = await g.all((p, i) => walk(p, i, ch, false, undefined, stage));
  g.log('safe-room', travel);
  await g.wait(
    `g.state().step===${stage + 1}&&q.events.some(e=>e[0]==='checkpoint')`,
    'checkpoint saved',
  );
  const saved = await g.all((p) => p.call<number>('return g.state().doors'));
  assert(saved.every((m) => m === saved[0] && !(m & (1 << gate))));
  await g.capture('safe');
  const gadget = L.def.pickups[lever.target];
  await walk(runner, 0, ch, false, [
    Math.floor(gadget.x / TILE) + 1,
    Math.floor(gadget.z / TILE),
    0,
  ]);
  await runner.call(
    `m.yaw=Math.atan2(m.x-${gadget.x},m.z-${gadget.z});m.pitch=-.38;await frames(12)`,
  );
  await runner.key('KeyE');
  await g.wait(
    `g.state().step===${stage + 2}&&(g.state().doors&${1 << gate})&&q.events.some(e=>e[0]==='door'&&e[1]===${gate}&&e[2]===1)`,
    'lever opens the back door',
  );
  await g.frames(36);
  await g.capture('open-gate');
  const wi = WEAPONS.findIndex((w) => w.id === 'rifle');
  await g.all((p) => p.call(`g.give(${wi});m.mag[${wi}]-=3;await frames(12);q.events.length=0`));
  await usr.call('g.cheat({god:false,calm:true})');
  await g.all((p) =>
    p.call(
      `for(let j=0;j<6;j++){const a=j*Math.PI/3;g.spawn(${ZT.WALKER},m.x+Math.cos(a),m.z+Math.sin(a));}`,
    ),
  );
  await g.wait(
    "g.state().ended&&q.events.some(e=>e[0]==='end'&&e[1]===0)",
    'squad defeated',
    55000,
  );
  const loss = await g.all((p) =>
    p.call<unknown[][]>("return q.events.filter(e=>['down','dead','end'].includes(e[0]))"),
  );
  for (const row of loss) {
    assert.deepEqual(row, loss[0]);
    assert.deepEqual(
      row
        .filter((ev) => ev[0] === 'down')
        .map((e) => e[1])
        .sort(),
      [...g.ids].sort(),
    );
  }
  g.log('loss', loss[0]);
  await g.capture('defeat');
  await g.wait(
    `!g.state().ended&&g.state().step===${stage + 1}&&g.state().doors===${saved[0]}&&q.events.some(e=>e[0]==='reset')&&g.mates.size===3`,
    'checkpoint restart',
    24000,
  );
  await usr.call('g.cheat({god:true})');
  await g.frames(24);
  const resets = await g.all((p) =>
    p.call<{ msg: unknown[]; room: string; id: number; kit: number[]; ready: boolean }>(`return {
    msg:q.events.find(e=>e[0]==='reset'), room:location.hash.slice(1),id:m.id,
    kit:[m.primary,m.mag[${wi}],m.reserve[${wi}]],ready:g.level.inRect(m.x,m.gy,m.z,g.level.def.steps[${stage}].area)&&
    [m,...g.mates.values()].every(p=>p.st===0&&p.hp===${PLAYER.hp})&&!m.pinned&&!m.status
  }`),
  );
  g.log('restart', resets);
  for (const [i, row] of resets.entries()) {
    assert.deepEqual(row.msg, resets[0].msg);
    assert.equal(row.msg[5], 1);
    assert.equal(row.room, g.room);
    assert.equal(row.id, g.ids[i]);
    assert(row.ready);
    assert.deepEqual(row.kit, [wi, WEAPONS[wi].mag, WEAPONS[wi].reserve]);
  }
  await g.capture('restarted');
}
