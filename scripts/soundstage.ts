// Repeatable sound checks on a live game mixer. "reference" and the category
// solos cue the game's events on a controlled listener. "play" leaves the
// full server loop running. Times and recorded signals use the context clock.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { Player } from './cooperative';
import type { CdpPage } from './cdp';
import { listenAtOutput, saveOutput } from './audio-probe';
import { ZT, ZSTATE, WEAPONS } from '../shared/constants';

export async function soundstage(
  page: CdpPage,
  url: string,
  query: string,
  which: string,
  dir: string,
  capture: (id: string, pose: unknown, page: CdpPage) => Promise<void>,
) {
  const p = new Player(page, 'Ear', capture);
  await p.start(url, query);
  await p.call(`await t.clear('all');await t.god(true);await t.freeze(true);await t.tp('29,29');
   await frames(28);Object.assign(m,{yaw:0,pitch:-.136});`);
  await p.until('window.__audio?.sanitizer && __audio.state==="running"', 'audio safeguards');
  if (which === 'guard') return guard(p, dir);
  const output = join(dir, 'master');
  await listenAtOutput(page);
  const table = WEAPONS.map((w) => w.id);
  const result = await p.call(`
   const s=g.sound,c=s.ctx;
   const types=${JSON.stringify(ZT)},states=${JSON.stringify(ZSTATE)},items=${JSON.stringify(table)};
   const wi=id=>items.indexOf(id);
   const pause=async seconds=>{
     const end=c.currentTime+seconds;
     const deadline=performance.now()+seconds*1000+3000;
     while(c.currentTime<end&&performance.now()<deadline)await wait(Math.min(22,(end-c.currentTime)*1e3));
   };
   const mark=name=>rec.mark(name);
   const cue=async(name,time,fn)=>{mark(name);fn?.();await pause(time)};
   const oldListener={...s.lis};
   if(${JSON.stringify(which)}!=='play'){
     q.frozen=true;
     // Keep updating the mix at the normal control rate, even while the
     // render pose is held. No sample replacement, muting or bypasses.
     const ear=window.ear={...oldListener,x:29,y:0,z:29,fx:0,fz:-1,threat:0,down:false,hurt:0,dead:false,pinned:false,indoor:false,holdout:false};
     const events=window.ctl=setInterval(()=>s.update(.033,ear),33);
     let seed=0x25713;
     Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
     s.update(.017,ear);
   }
   ${section(which)}
   await cue('tail',2.1);
   clearInterval(window.ctl);
   return {air:window.ambience,audio:__audio.snapshot(),recent:__audio.recent().slice(-12)};
 `);
  if (which === 'decoy') {
    const { air } = result as { air: [number, number, number, boolean, boolean][] };
    assert(air.length >= 39 && air.length <= 42, 'Unexpected number of crank sounds ' + air.length);
    assert(air[0][1] < 24 && air.at(-1)![1] > 34, 'No stereo crossing');
    assert(air.filter((a) => a[3]).length >= 9, 'Missing rush before release');
  }
  writeFileSync(join(dir, 'sound.json'), JSON.stringify(result, null, 2));
  console.log(result);
  await p.shot('end');
  const { summary } = await saveOutput(page, output);
  assert(summary.peak > -64);
  assert.deepEqual(summary.health, [0, 0, 0]);
  await p.call('q.frozen=false;');
}

function section(which: string) {
  switch (which) {
    case 'portage':
      return `
      for(const strip of ['music','environment','radio'])s.mix.set(strip,0);
      for(const group of ['diesel','coupling']){
        for(const i of [1,2,1,3]){
          await cue(group+'-'+i,1.08,()=>s.at(0).carry(i,true,30,29,group))
          if(i===1)for(let j=0;j<3;j++){s.step(false);await pause(.38)}
        }
        await cue(group+'-remote',1.3,()=>s.at(0).carry(2,false,group==='diesel'?26:32,28,group))
      }`;
    case 'decoy':
      return `
      for(const strip of ['music','environment','radio'])s.mix.set(strip,0);
      await cue('key',.557,()=>s.duckWind());
      mark('walk');
      // Keep the real duck clock and mix running. Move past the
      // listener with the same 15 Hz update rate as a room snapshot.
      const feed=s.ducks.bind(s),old=s.duckQuack.bind(s);
      // The connected host has no live ducks. Isolate its empty dk rows
      // from the controlled crossing without bypassing any sound code.
      s.ducks=()=>{};
      const start=c.currentTime;let changed=false;
      const calls=window.ambience=[];
      s.duckQuack=(...args)=>{calls.push([c.currentTime-start,...args]);old(...args)};

      const from=22, length=14;
      while(c.currentTime-start<8){
        const elapsed=c.currentTime-start;
        if(!changed&&elapsed>6.5){changed=true;mark('urgency');}
        feed([1,from+length*elapsed/8,27,0,-1.57]);
        await pause(1/15);
      }
      feed(undefined);
      delete s.ducks;
      delete s.duckQuack;
      await cue('release',1.356,()=>s.at(0).blast(36,27));
      await cue('bubble',.757,()=>s.at(0).bubblePop(27.1,27));
      `;
    case 'reference':
      return `
    await cue('open air',1);
    mark('pavement');
    for(let i=0;i<7;i++){s.step(false);await pause(.39);}
    await cue('landing',.63,()=>s.land(6.41,false));
    await cue('left',1.45,()=>s.at(0).groan(25,26));
    await cue('right',1.45,()=>s.at(0).groan(33,26));
    await cue('behind',1.45,()=>s.at(0).groan(29,34,true));
    await cue('near fire',1.36,()=>s.shoot(0));
    await cue('reload',1.34,()=>s.reload(0));
    s.reloadDone(0);
    await cue('distant fire',1.36,()=>s.at(0).shoot(0,36,21));
    ear.indoor=true;
    await cue('enter room',1.31);
    mark('interior');
    for(let i=0;i<5;i++){s.step(true);await pause(.39);}
    await cue('room fire',1.36,()=>s.shoot(0));
    await cue('close warning',1.44,()=>s.special(types.LEAPER,30,25,states.IDLE));
    await cue('wound',1.1,()=>{s.swipe(29,28);s.hurt()});
    ear.threat=16;ear.holdout=true;
    await cue('horde',1.55,()=>s.horde());
    mark('automatic');
    for(let i=0;i<16;i++){
      s.shoot(wi('rifle'));
      if(i%3===0){s.impact?.({x:32,y:.9,z:25},'metal',1);s.hit(false)}
      if(i%4===0)s.at(0).pop(32,25);
      if(i%4===1)s.groan(25,31);
      if(i%2===0)s.at(0).shoot(wi('smg'),33,24);
      await pause(.104);
    }
    await cue('blast',2.24,()=>s.at(0).blast(29,24));
    ear.holdout=false;ear.threat=0;ear.hurt=.83;
    await cue('low health',2.4);
    await cue('care',1.94,()=>s.bandage());
    ear.hurt=0;ear.indoor=false;
    await cue('pickup',.93,()=>s.pickup());
    await cue('leave room',1.38,()=>s.heal());
  `;
    case 'ears':
      return `
    const pulse=(sec=.24,wet=0)=>{
      s.at(0).emit([33,29],{wet,jit:0,occlude:true,prio:true},()=>{
        const n=c.createBufferSource(),g=c.createGain();
        n.loop=true;n.buffer=s.noise;g.gain.value=.17;
        n.connect(g).connect(s.out);
        n.start();n.stop(c.currentTime+sec);s.track(n);
      });
    };
    s.mix.set('music',0);s.mix.set('environment',0);
    s.occluded=()=>false;
    await cue('settle',.9);
    await cue('right',.51,()=>pulse());
    ear.fz=1; await pause(.12);
    await cue('left',.51,()=>pulse());
    ear.fz=0;ear.fx=1;
    await cue('front',.51,()=>pulse());
    ear.fx=-1;await cue('behind',.51,()=>pulse());
    ear.fx=1;s.occluded=()=>true;
    await cue('wall',.51,()=>pulse());
    s.occluded=()=>false;ear.fx=0;ear.fz=-1;
    await cue('turn1',.44,()=>pulse(1.05));
    ear.fz=1;await cue('turn2',.85);
    ear.fz=0;ear.fx=1;s.probe=()=>28;
    await cue('empty',1);
    await cue('street',1.65,()=>pulse(.073,.9));
    ear.indoor=true;s.probe=(x,y,z)=>y>0?2.8:y<0?1.4:x>0?3.5:z<0?6.8:2;
    await cue('inside',1.3);
    await cue('hall',1.6,()=>pulse(.073,.9));
    ear.tunnel=true;await cue('underpass',1.55);
    await cue('tunnel',1.97,()=>pulse(.073,.9));
    s.mix.set('effects',0);
    await cue('zero',.7);
    await cue('dry mute',.7,()=>pulse(.25,.84));
    s.mix.set('effects',1);
    s.setMuted(true);await cue('mute',.33);
    await cue('global mute',.7,()=>pulse(.25,.84));
    s.setMuted(false);
    await cue('back',.64,()=>pulse(.24,0));
    if(s.space.live.size!==0)throw Error('Audio route leak');
    `;
    case 'foley':
      return `
      s.mix.set('music',0);s.mix.set('environment',0);
      await cue('mute background',.76);
      for (const mat of ['tar','concrete','wood','tile','vinyl','wet','mat','steel','gravel','lawn','sand']){
        s.groundAt=()=>mat; mark(mat);
        for(let foot=0;foot<4;foot++){
          s.step(false,undefined,undefined,{x:29,y:0,z:29,foot,speed:4.91});
          await pause(.355)
        }
      }
      mark('crouching');
      for(let foot=0;foot<4;foot++){
        s.step(false,undefined,undefined,{x:29,y:0,z:29,foot,speed:2.8,crouch:true});
        await pause(.47)
      }
      for(const mat of ['stone','metal','timber','cloth','glass','water','earth','tile','armour','infected']){
        mark('impact/'+mat);
        for(let i=0;i<2;i++){
          s.at(0).impact({x:i?27:31,y:0,z:27},mat,1.14);await pause(.54);
        }
      }
      await cue('landing',.8,()=>s.land(7.34,false));
      await cue('fall',.95,()=>s.fallAt({x:26.6,y:0,z:28},1.38));
      `;
    case 'sequence':
      return `
      for(const strip of ['music','environment','radio'])s.mix.set(strip,0);
      await cue('lift',1.41,()=>s.at(0).liftDing(31,27));
      await cue('fault',1.99,()=>s.at(0).liftFault(31,27));
      await cue('tram',2.1,()=>{s.at(0).tramBell(26,27);s.at(0).tramPower(26,27)});
      await cue('drawbridge',8.3,()=>s.at(0).drawbridge(30,22));
      await cue('gate',2.13,()=>s.at(0).boomGate(31,26));
      await cue('brute',2.13,()=>s.brute());
      await cue('throw',1.19,()=>s.at(0).heave(30,21));
      await cue('debris',.91,()=>s.at(0).debris(30,27,.89));
      await cue('crash',1.53,()=>s.at(0).crash(30,27));
      await cue('night-light',3.86,()=>s.at(0).nightLullaby(32,27));
      mark('car');for(let i=0;i<9;i++){s.at(0).carAlarm(24,29,i);await pause(.5)}
      await cue('spent',1.43,()=>s.at(0).trapWindDown('car',24,29));
      mark('convoy');
      for(let j=0;j<93;j++){
        const x=21+.163*j;
        s.at(0).vehicle(1,x,25,j>65?0:2.3,3);
        if(!j||j===65)s.at(0).escort(j?4:0,x,25);
        await pause(.069);
      }
      await cue('idle',2.31);
      if(s.engines.size)throw Error('vehicle keeps running');
      for(const i of [1,2,3])await cue('carry-'+i,1.1,()=>s.at(0).carry(i,true,30,29));
      for(const i of [1,2,1,3])await cue('split-'+i,1.07,()=>s.at(0).splitSwitch(i,false,28,27,2));
      for(let i=0;i<4;i++)await cue('feat-'+i,.995,()=>s.feat(i,true));
      await cue('expire',1.3);
      if(s.space.live.size)throw Error('orphaned positional sounds');
      `;
    case 'radio':
      return `
      for(const strip of ['environment','music','interface','effects'])s.mix.set(strip,0);
      s.radioEnd(false);await cue('wait',.86);
      await cue('dot',4.23,()=>s.radioLine('dot',4.23,'Incoming. They are coming from below!'));
      await cue('team',3.25,()=>s.radioLine('team',3.25,'收到。別出聲！'));
      await cue('voice',4.87,()=>s.radioLine('voice',4.87,'Everything will be fine... Take a rest.'));
      await cue('disengage',1.72,()=>s.radioEnd());
      await cue('interrupt',.69,()=>s.radioLine('dot',5.2,'Back here, I think I found something!'));
      await cue('abort',1.22,()=>s.radioEnd(false));
      if(s.line!==null)throw Error('radio stuck on air');
      s.mix.set('radio',0);
      await cue('mute',2.07,()=>s.radioLine('team',2.2,'Somebody help!'));
      s.radioEnd(false);
      `;
    case 'fields':
      return `
      // Compare the diffuse palettes without testing-room fixtures.
      for(const strip of ['music','interface','effects','radio'])s.mix.set(strip,0);
      s.landmarks=undefined;
      s.probe=(x,y,z)=>ear.indoor?(y?2.25:x?5:3):28;
      s.occluded=()=>false;
      window.ambience=[];
      for(let scene=0;scene<8;scene++){
        ear.indoor=false;ear.tunnel=false;
        s.setScene(scene);
        await cue('open-'+scene,4.41);
        ear.indoor=true;
        ear.tunnel=scene===4;
        await cue('roof-'+scene,3.36);
        const stats=s.bed.status();
        if(stats.scene!==scene||!stats.clouds)throw Error('Missing air layers '+scene);
        ambience.push(stats);
      }
      s.setScene(-1);ear.indoor=false;
      await cue('practice',3.34);
      s.mix.set('environment',0);
      await cue('isolation',2.86);
      `;
    case 'score':
      return `
      s.setScene(0);
      for(const strip of ['environment','interface','effects','radio'])s.mix.set(strip,0);
      await cue('empty street',7);
      ear.threat=4;await cue('watch',6);
      await cue('siege',8.29,()=>{ear.threat=16;ear.holdout=true;s.horde()});
      if(s.ensemble.status().band!==3)throw Error('music failed to reach siege');
      ear.threat=0;ear.holdout=false;ear.down=true;
      await cue('down',3.47,()=>s.down());
      ear.down=false;
      await cue('revived',6,()=>s.heal());
      await cue('depart',4.54,()=>s.win());
      s.mix.set('music',0);
      await cue('quiet',3.81);
      s.mix.set('music',1);
      await cue('restart',6.47,()=>{s.reset();s.setScene(7)});
      await cue('loss',5.44,()=>s.lose());
      `;
    case 'equipment':
      return `
      s.mix.set('music',0);s.mix.set('environment',0);
      await cue('floor',1.39);
      for(const id of items){
        await cue(id,1.23,()=>s.shoot(wi(id)));
      }
      await cue('pressure',2.51,()=>s.at(0).blast(29,23));
      await cue('ignition',1.21,()=>s.at(0).fireStart(27,27));
      mark('burn');for(let i=0;i<6;i++)await pause(s.at(0).fireCrackle(27,27));
      await cue('strike',.84,()=>s.meleeHit(true));
      await cue('shove',.57,()=>s.shove());
      await cue('equipment',.62,()=>s.draw(wi('smg')));
      await cue('reload',1.4,()=>s.reload(wi('smg')));
      await cue('ready',.59,()=>s.reloadDone(wi('smg')));
      const left={tx:26,ty:0,tz:29};
      s.at(0).reload(wi('rifle'),[26,29],left);
      s.reload(wi('rifle')); await pause(.28);
      if(s.pending.size!==2)throw Error('actions not isolated');
      s.cancelReload();
      if(s.pending.size!==1)throw Error('lost remote action');
      await pause(.18);
      s.releaseAction(left,false);
      await cue('cancelled',1.61);
      if(s.pending.size || s.space.live.size)throw Error('cancelled sounds retained');
      ear.indoor=true;
      await cue('indoor',1.117);
      await cue('ally burst',1.5,()=>{
        for(let i=0;i<4;i++)setTimeout(()=>s.at(0).shoot(wi('smg'),32,26),i*87);
      });
      await cue('self burst',1.5,()=>{
        for(let i=0;i<4;i++)setTimeout(()=>s.shoot(wi('smg')),i*87);
      });
      await cue('stop',1.04);
    `;
    case 'calls':
      return `
    s.mix.set('music',0);s.mix.set('environment',0);
    await cue('settle',.9);
    for(const [name,d,fn] of [
      ['snore',1.73,()=>s.at(0).snore(29,25)],
      ['moan',1.38,()=>s.at(0).groan(29,25)],
      ['swipe',.72,()=>s.at(0).swipe(29,25)],
      ['last',.92,()=>s.at(0).pop(29,25)],
      ['chitter',1.21,()=>s.leap(29,25)],
      ['charge',1.374,()=>s.chargeTell(29,25)],
      ['bellow',1.71,()=>s.chargeGo(29,25)],
      ['wake',1.41,()=>s.weeperWarn(29,25)],
      ['scream',2.26,()=>s.weeperScream(29,25)],
      ['gurgle',1.24,()=>s.gurgle(29,25)],
      ['crowd',3.98,()=>s.horde()],
    ])await cue(name,d,fn);
    for (const i of [0,3,5,7]) {
      ear.look=i; await cue('survivor'+i,.985,()=>s.hurt(19,1.27));
    }
    ear.speed=5.16;
    await cue('run',5.742);
    ear.speed=0;ear.hurt=.917;
    await cue('injured',4.618);
    ear.hurt=0;
    await cue('release',4.15);
    `;
    case 'voices':
      return `
    for(const z of Object.keys(types)){
      await cue(z,1.945,()=>s.at(0).special(types[z],28,26,states.IDLE));
    }
  `;
    case 'play':
      return `
    mark('pavement');g.keys.add('KeyW');await pause(.863);g.keys.clear();
    g.keys.add('Space');await pause(.039);g.keys.clear();await pause(.82);
    await t.tp('29,29');await frames(25);
    await t.spawn('walker','29,24.7',{frozen:true});
    await pause(.85);
    mark('hit');m.pitch=-.141;g.fire();await pause(.45);m.pitch=-.145;g.fire();
    await pause(1.3);
    mark('attack');await t.clear('zombies');await t.god(false);await t.freeze(false);
    await t.spawn('walker','29.42,28.04',{awake:true});await pause(2.36);
    g.shove();await pause(.84);
    g.give(wi('rifle'));await pause(.51);
    mark('horde');await t.god(true);await t.spawn('walker','29,22',{count:16,awake:true});
    for(let i=0;i<27;i++){m.yaw=.25*Math.sin(i*.47);m.pitch=-.093;g.fire();await pause(.127);}
    await pause(1.1);
    await t.clear('all');
  `;
    default:
      throw Error('Unknown sound review ' + which);
  }
}

async function guard(p: Player, dir: string) {
  const report = await p.call(`
    const s=g.sound, a=window.__audio;
    const baseline={guards:s.guards.length,routes:s.mix.inputs.length};
    const logs=[];
    const check=async(name)=>{
      await wait(360);
      const x=new Float32Array(s.taps.post.fftSize);
      s.wayfind();
      let max=0;
      for(let i=0;i<15;i++){
        await wait(14);s.taps.post.getFloatTimeDomainData(x);
        for(const v of x)max=Math.max(max,Math.abs(v));
      }
      logs.push({name,max,ctx:a.state,nonFinite:a.nonFinite,trips:a.trips,rebuilds:a.rebuilds,last:a.lastTrip?.bus});
      if(!a.sanitizer || a.state!=='running' || s.mix.inputs.length!==baseline.routes ||
        s.guards.length!==baseline.guards || !s.guards.every(g=>g.node) ||
        !Number.isFinite(max) || max<.0001 || max>1)throw Error('silent or damaged chain '+JSON.stringify(logs));
    };
    await check('before');
    for(const bus of ['voice','ui','muffle','limiter']){
      const bad=a.nonFinite, start=a.rebuilds, trips=a.trips;
      const context=s.ctx, bank=s.bank;
      a.poison(bus);
      await wait(1125);
      a.check();
      await wait(320);
      if(bus==='voice'||bus==='ui'){
        if(a.nonFinite<=bad || a.rebuilds!==start || a.trips<=trips)throw Error('unguarded '+bus+' '+JSON.stringify(a.snapshot()));
      }
      if(bus==='muffle'||bus==='limiter'){
        if(a.rebuilds===start)throw Error('no recovery '+bus+' '+JSON.stringify(a.snapshot()));
        if(context!==s.ctx && (context.state!=='closed'|| !bank.ready))throw Error('resources not retired');
      }
      await check(bus);
      if(bus==='muffle')await wait(520); // beyond the rebuild backoff
    }
    s.radioLine('team',4,'A. B. C.');
    s.mix.set('music',.29);
    const context=s.ctx, bank=s.bank;
    if(a.heal(true)!=='context')throw Error('could not replace context');
    await check('new context');
    if(s.line!==null || context===s.ctx||context.state!=='closed'||!bank.ready||s.mix.levels.music!==.29)throw Error('unclean replacement');
    const current=s.ctx;
    if(a.heal(false)!=='graph')throw Error('could not replace graph');
    await check('new graph');
    if(s.ctx!==current)throw Error('unexpected context');
    return {baseline,logs,snapshot:a.snapshot()};
  `);
  writeFileSync(join(dir, 'guard.json'), JSON.stringify(report, null, 2));
  console.log(report);
}
