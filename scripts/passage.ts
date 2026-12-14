// One continuous first chapter against the local server. This is an input
// driver, independent of either renderer. No checkpoint command, teleport,
// permission to change objectives, or writes to any simulation positions.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getLevel } from '../shared/chapters';
import { ZT, PLAYER } from '../shared/constants';
import type { Player } from './cooperative';

type Point = { x: number; y: number; z: number };
interface Visit extends Point {
  id: number;
  step: number;
  room: string;
  peak: number;
  alive: boolean;
  floor: number;
  distance: number;
  snaps: number;
  frames: number;
  status: string;
  arrived: boolean;
  boss: boolean;
  hold: number;
  pin: number;
  warnings: string[];
  trouble?: string;
}

// Run inside each page at its own display rate. Only the ordinary input
// states change. Even ladders, hazards and physical doors must be walked.
const install = `
 const L=g.level;
 const here=()=>L.nodeAt(m.x,m.gy+.05,m.z);
 const range=p=>Math.hypot(m.x-p.x,m.z-p.z);
 const delay=(code)=>{
   document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));
   document.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true}));
 };
 const next=g.net.send.bind(g.net);
 q.sent={}; q.peak=q.frames=q.distance=0; q.active=true;
 g.net.send=packet=>{
   q.sent[packet.t]=(q.sent[packet.t]??0)+1;
   next(packet);
 };
 let x=m.x,z=m.z,last=performance.now(),key=0;
 q.walk=goal=>{
   const job=q.job={goal,arrived:false,route:[],at:0,tries:0};
   last=performance.now();
 };
 // Prefer the objective tile. On a solid console choose a cardinal
 // neighbour within interaction range on the same storey.
 function plan(j) {
   const {goal}=j, f=here(), mask=g.state().doors, near=L.nodeAt(goal.x,goal.y+.05,goal.z);
   const candidates=[near];
   for(const [i,k] of [[1,0],[0,1],[-1,0],[0,-1]])
     candidates.push(L.node(L.nodeX(near)+i,L.nodeZ(near)+k,L.lvOf(near)));
   const accessible=candidates.filter(n=>!L.blocked(n,mask));
   const goals=accessible.includes(near)&&!j.tries ? [near] : accessible;
   const field=L.distanceField(goals,mask);
   const nb=[], list=[];
   let n=f;
   if(field[n]===32767){
     const adjacent=[];
     for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
       const k=L.node(L.nodeX(f)+a,L.nodeZ(f)+b,L.lvOf(f));
       if(field[k]<32767)adjacent.push(k);
     }
     adjacent.sort((a,b)=>range(L.centre(a))-range(L.centre(b)));
     n=adjacent[0];
   }
   if(n===undefined||!goals.length||field[n]>=32767)
     throw Error('No path '+JSON.stringify({step:g.state().step,goal,f,near,x,z,y:m.gy,mask,goals}));
   list.push(L.centre(n));
   let limit=0;
   while(field[n]>0){
     const count=L.neighbors8(n,mask,nb);
     let best=n;
     for(let i=0;i<count;i++)if(field[nb[i]]<field[best])best=nb[i];
     if(best===n||++limit>3000)throw Error('Disconnected route');
     n=best;
     list.push(L.centre(n));
   }
   j.route=list;j.at=0;j.replan=false;last=performance.now();
 }
 q.info=()=>{
    const s=g.state();
    return {id:m.id,room:location.hash.slice(1),step:s.step,x:m.x,y:m.gy,z:m.z,
      floor:g.level.lvOf(g.level.nodeAt(m.x,m.gy+.05,m.z)), distance:+q.distance.toFixed(1),snaps:q.snaps,
      frames:q.frames,peak:q.peak,alive:m.st===0,arrived:!!q.job?.arrived,
      boss:q.boss,hold:s.holdout,status:s.serverState,warnings:window.errors,
      trouble:q.trouble, zeds:g.zeds.size,pin:+m.pinned,kd:m.kdT,mount:m.mount,
      next:q.job?.route[q.job.at],goal:q.job?.goal,ammo:m.mag[m.weapon],presentation:g.presentation,
      audio:g.sound.ctx?.state, trips:g.app.stats.audio?.trips};
 };
 function drive(){
   if(!q.active||q.trouble||g.state().ended||g.level!==L)return;
   try{
     const now=performance.now(), j=q.job;
     const d=Math.hypot(m.x-x,m.z-z);
     q.distance+=d;x=m.x;z=m.z;q.frames++;q.peak=Math.max(q.peak,g.zeds.size);
     g.keys.delete('KeyW');g.keys.delete('Space');g.mouse.left=false;
     let target,score=Infinity;
     q.boss=false;
     for(const zed of g.zeds.values()){
       const boss=zed.type===${ZT.SNACKER};
       if(boss)q.boss=true;
       const dist=range(zed);
       if(dist>33||(!boss&&!q.cover&&dist>3.4))continue;
       const prefer=boss?-4:0;
       if(dist+prefer<score&&L.hasLOS(m.x,m.gy+1.21,m.z,zed.x,zed.y+1.16,zed.z,g.state().doors)){
         score=dist+prefer;
         target=zed;
       }
     }
     if(now>key&&!m.pinned&&m.reloadT<=0){
        if(!m.mag[m.weapon]&&!m.reserve[m.weapon]&&m.weapon!==m.sidearm) {
          delay('Digit2');key=now+510;
        }else if(!target&&!m.mag[m.weapon]){delay('KeyR');key=now+410;}
     }
     if(m.pinned||target){
        if(target){
          m.yaw=Math.atan2(m.x-target.x,m.z-target.z);
          const y=target.type===${ZT.SNACKER}?1.36:.91;
          m.pitch=Math.atan2(target.y+y-m.gy-1.22,Math.max(.15,range(target)))-m.recoil;
        }
        g.mouse.left=true;
        last=now;
        if(j&&!j.arrived&&!q.cover&&j.route.length&&range(j.route[j.at])>3)j.replan=true;
        return;
     }
     if(!j||j.arrived)return;
     if(!j.route.length||j.replan)plan(j);
     while(j.at<j.route.length&&range(j.route[j.at])<.385){j.at++;last=now;}
     if(j.at===j.route.length){
       // Coast into range, facing the objective for the use prompt.
       m.yaw=Math.atan2(m.x-j.goal.x,m.z-j.goal.z);
       m.pitch=-.18;
       j.arrived=true;
       return;
     }
     if(now-last>1850){
       if(++j.tries>6)throw Error('Stalled at '+JSON.stringify(q.info()));
       j.replan=true;
       return;
     }
     const point=j.route[j.at];
     if(now-last>810)g.keys.add('Space');
     m.yaw=Math.atan2(x-point.x+.045*m.vx,z-point.z+.045*m.vz);
     m.pitch=Math.min(.22,Math.max(-.25,(point.y-m.gy)*.21-.08));
     g.keys.add('KeyW');
   }catch(e){
     q.trouble=String(e);g.keys.delete('KeyW');g.keys.delete('Space');g.mouse.left=false;
   }
 }
 g.app.on('frameend',drive);
`;

const wait = (t: number) => new Promise<void>((ok) => setTimeout(ok, t));
export async function passage(
  a: Player,
  b: Player,
  url: string,
  expected: readonly string[],
  dir: string,
  depotOnly = false,
) {
  const L = getLevel(0),
    def = L.def;
  const team = [a, b];
  const stash = def.pickups;
  // A content pass may add supplies anywhere in the list. The numerical
  // ids sent on the wire must be the ones from this particular chapter.
  const spawn = def.spawns[0];
  const startingKit = stash
    .filter(
      (p) => p.kind === 'smg' && p.y === spawn.y && Math.hypot(p.x - spawn.x, p.z - spawn.z) < 16,
    )
    .sort((a, b) => a.x - b.x)
    .slice(0, team.length);
  assert.equal(startingKit.length, team.length, 'Missing starting supplies');
  const collect = def.steps.filter((s) => s.kind === 'collect');
  assert.equal(collect.length, 1);
  const [errand] = collect;
  assert.equal(errand.group, 'fuse');
  assert.equal(errand.count, 4);
  // Each survivor takes one lane, hitting the street boxes first and
  // then climbing to the laundry and the catwalk.
  const fuses = stash
    .filter((p) => p.kind === 'item' && p.group === errand.group)
    .sort((a, b) => a.y - b.y || a.x - b.x);
  assert.equal(fuses.length, errand.count);
  assert(fuses.every((p) => p.look === 'fuse'));
  assert.equal(new Set(fuses.map((p) => p.id)).size, errand.count);
  assert(fuses[1].y < fuses[2].y, 'Check the two-storey route');
  const both = <T>(f: (p: Player, i: number) => Promise<T>) => Promise.all(team.map(f));
  const visits: Record<string, Visit[]> = {};
  // Keep health intact for route coverage. Director waves are live
  // during each timed hold. The chapter's signature boss also runs.
  const flags = 'calm&god';
  const room = await a.start(url, flags, '', 0);
  assert.equal(await b.start(url, flags, room, 0), room);
  await both((p) => p.until('g.mates.size===1&&q.snaps>=5', 'both survivors'));
  assert.deepEqual(await both((p) => p.call('return g.presentation')), expected);
  const ids = await both((p) => p.call<number>('return m.id'));
  const startStep = depotOnly
    ? def.steps.reduce((last, s, i) => (s.kind === 'use' && s.hold ? i - 1 : last), -1)
    : 0;
  if (depotOnly) assert(startStep > 0 && def.steps[startStep].kind === 'use', 'No depot gate');
  if (startStep) {
    await a.call('g.jump(' + startStep + ')');
    await both((p) => p.until('g.state().step===' + startStep, 'depot'));
    await both((p) => p.call('await frames(16);q.events.length=0'));
  }
  await both((p) => p.call(install));
  const start = Date.now();
  const elapsed = () => Math.round((Date.now() - start) / 1000);
  const status = () => both((p) => p.call<Visit>('return q.info()'));
  const capture = async (label: string) => {
    const key = 'leg-' + label;
    const result = (visits[key] = await status());
    console.log(
      key,
      elapsed() + 's',
      result.map((s) => [s.step, s.floor, s.distance, s.snaps, s.peak, s.status]),
    );
    await both((p) => p.shot(key));
    for (const [i, s] of result.entries()) {
      assert.equal(s.id, ids[i]);
      assert.equal(s.room, room);
      assert.deepEqual(s.warnings, []);
      assert(s.alive);
    }
    writeFileSync(join(dir, 'travel.json'), JSON.stringify(visits, null, 2) + '\n');
  };
  async function until(label: string, ok: (s: Visit[]) => boolean, seconds = 10) {
    const limit = Date.now() + seconds * 1000;
    let last = Date.now();
    while (true) {
      const reports = await status();
      if (
        reports.some((s) => s.trouble || s.room !== room || s.warnings.length) ||
        Date.now() > limit
      )
        throw Error(label + ' ' + JSON.stringify(reports));
      if (ok(reports)) return;
      if (Date.now() - last > 16000) {
        console.log(
          '  ' + label,
          elapsed() + 's',
          reports.map((s) => [Math.round(s.x), Math.round(s.z), s.distance, s.hold, s.peak]),
        );
        last = Date.now();
      }
      await wait(160);
    }
  }
  const walk = async (label: string, goal: Point | Point[]) => {
    await both((p, i) =>
      p.call('q.walk(' + JSON.stringify(Array.isArray(goal) ? goal[i] : goal) + ')'),
    );
    await until(label, (rs) => rs.every((s) => s.arrived || s.status === 'won'), 162);
    await both((p) => p.call('await frames(12)'));
  };
  const press = async (p: Player, name: string, pickup: number) => {
    await p.key('KeyE');
    await both((v) =>
      v.until(`q.events.some(e=>e[0]==='${name}'&&e[2]===${pickup})`, name + ' ' + pickup, 4500),
    );
  };
  try {
    await capture('entry');
    if (!startStep) {
      await walk('starting supplies', startingKit);
      for (const [j, p] of team.entries()) await press(p, 'got', startingKit[j].id);
      await capture('supplies');
    }
    for (const [i, step] of def.steps.entries()) {
      if (i < startStep) continue;
      const n = String(i).padStart(2, '0');
      console.log(n, step.kind, step.objective, elapsed() + 's');
      await until('start ' + n, (s) => s.every((r) => r.step === i));
      if (step.kind === 'collect') {
        for (let at = 0; at < fuses.length; at += team.length) {
          const pair = fuses.slice(at, at + team.length);
          await walk('fuses ' + pair.map((p) => p.id).join(','), pair);
          await both((p, j) => press(p, 'item', pair[j].id));
          await capture('fuses-' + (1 + at / team.length));
        }
      } else {
        await walk('approach ' + n, { ...step.at, y: step.at.y ?? 0 });
        if (step.kind === 'use') {
          if (step.hold) {
            await both((p) => p.call('q.cover=true'));
            await a.call('g.cheat({calm:false})');
          }
          // Navigation markers can be on a neighbouring tile. At
          // the ignition, E would otherwise operate the ammo pile.
          const operator = i % 2 ? b : a;
          const obj = stash[step.target!];
          const approach = await operator.call<number[]>(`
            const point=${JSON.stringify(obj)};
            const distance=()=>Math.hypot(m.x-point.x,m.z-point.z,m.gy-(point.y??0));
            const start=distance(),end=performance.now()+6000;
            const face=()=>{m.yaw=Math.atan2(m.x-point.x,m.z-point.z);m.pitch=-.13};
            q.active=false;g.mouse.left=false;
            try{
              while(distance()>${PLAYER.useRange - 0.53}&&performance.now()<end){
                face();g.keys.add('KeyW');await frames(1);
              }
              g.keys.delete('KeyW');await frames(12);face();await frames(1);
              return [start,distance()];
            }finally{g.keys.delete('KeyW');q.active=true}
          `);
          console.log(
            'Interaction',
            obj.id,
            operator.label,
            approach.map((n) => n.toFixed(2)),
          );
          assert(approach[1] < PLAYER.useRange, 'Out of range of ' + obj.label);
          await press(operator, 'use', step.target!);
          if (step.hold) {
            await until('hold ' + n, (rs) => rs.every((s) => s.hold > 0));
            await wait(9200);
            await capture(n + '-defence');
            await until('clear ' + n, (rs) => rs.every((s) => s.step > i), step.hold + 45);
            await until('unpin ' + n, (rs) => rs.every((s) => !s.pin), 18);
            await a.call('g.cheat({calm:true})');
            await both((p) => p.call('q.cover=false'));
          }
        }
      }
      await until('complete ' + n, (s) => s.every((r) => r.step === i + 1 || r.status === 'won'));
      await capture(n);
    }
    type Finish = {
      critical: unknown[][];
      sent: Record<string, number>;
      sound: string;
      shots: number;
      kills: number;
    };
    const results = await both((p) =>
      p.call<Finish>(`
      q.active=false;
      const critical=q.events.filter(e=>['got','use','item','checkpoint','step','door','end','zdie','shot'].includes(e[0]));
      return {critical,sent:q.sent,sound:g.sound.ctx.state,shots:q.events.filter(e=>e[0]==='shot').length,
       kills:q.events.filter(e=>e[0]==='zdie').length}`),
    );
    writeFileSync(join(dir, 'observations.json'), JSON.stringify(results, null, 2) + '\n');
    const events = results[0].critical;
    assert.deepEqual(events, results[1].critical);
    for (const r of results) {
      assert.equal(r.sound, 'running');
      assert(r.shots > 0 && r.kills > 0);
      assert.deepEqual(
        Object.keys(r.sent).filter((k) => k.startsWith('dbg') && k !== 'dbgf'),
        [],
      );
    }
    const of = (name: string) => events.filter((e) => e[0] === name);
    assert.deepEqual(
      of('step').map((e) => e[1]),
      def.steps.slice(startStep + 1).map((_, i) => startStep + i + 1),
    );
    if (!startStep) {
      assert.equal(of('checkpoint').length, 3);
      assert.deepEqual(
        of('item')
          .map((e) => e[2])
          .sort(),
        fuses.map((p) => p.id).sort(),
      );
      assert(of('zdie').some((e) => e[4] === ZT.SNACKER));
    }
    assert.equal(of('end')[0][1], 1);
    console.log('Shared events', events.length, 'result', of('end'), results[0].shots, 'shots');
    await both((p) =>
      p.until(
        'g.state().chapter===1&&g.mates.size===1&&g.world.culled().mode==="baked"',
        'ch2',
        58000,
      ),
    );
    await capture('onward');
    writeFileSync(
      join(dir, 'passage.json'),
      JSON.stringify(
        {
          room,
          ids,
          expected,
          seconds: elapsed(),
          commands: results.map((r) => r.sent),
          shots: results[0].shots,
          kills: results[0].kills,
          events,
        },
        null,
        2,
      ) + '\n',
    );
  } catch (e) {
    await Promise.allSettled(team.map((p) => p.shot('stopped')));
    console.log('Stopped', elapsed(), JSON.stringify(await status()));
    throw e;
  }
}
