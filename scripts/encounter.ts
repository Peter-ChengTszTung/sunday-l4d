// The actual Testing Room, network event stream, renderer and HUD. Lock
// updates to 60 Hz for frame-by-frame inspection, keeping the render loop
// live. No simulation hooks are installed in the production client.
import type { CdpPage } from './cdp';
import { WEAPONS } from '../shared/constants';
type Snapshot = (id: string, pose: unknown) => Promise<void>;

export async function encounter(
  page: CdpPage,
  capture: Snapshot,
  next: (frames: number) => Promise<unknown>,
  which: string,
) {
  const has = (id: string) => which === 'all' || which.split(',').includes(id);
  const act = (body: string) =>
    page.eval(`(async()=>{const t=__test,g=__game,m=g.me,e=g.fx;${body}})()`);
  const mark = async (id: string, n = 0) => {
    if (n) await act(`await window.stepBy(${n})`);
    await next(2);
    const sample = await act(`const cam=g.camera.getPosition();
      const {x,y,z}=g.camera.getEulerAngles();
      const rig=g.pose?.();
      return {hp:m.hp,affliction:['vignette','gas','goo','dmgdir'].map(id=>+document.getElementById(id).style.opacity), bearing:document.getElementById('dmgdir').style.transform,xyz:[m.x,m.y,m.z],angles:[x,y,z],rig,eye:[cam.x,cam.y,cam.z],pitch:m.pitch,yaw:m.yaw,weapon:m.weapon,mag:m.mag[m.weapon],step:g.state().step,
         population:g.zeds.size,horde:g.horde,effects:e.stats?.(),players:g.mates.size,
         infected:[...g.zeds.values()].slice(0,4).map(z=>[z.x,z.y,z.z,z.st,z.chibi.punch])}`);
    await capture(id, sample);
  };
  await act(`
  const stats=document.querySelector('[name=gfxstats]');
  if(stats?.checked)stats.click();
  for(const id of ['stats','testpanel']) document.getElementById(id)?.style.setProperty('display','none','important');
  await t.god(true);await t.freeze(true);await t.clear('all');await t.tp('29,37');
  g.give(${WEAPONS.findIndex((w) => w.id === 'rifle')});
 `);
  await next(85);
  await act(`
    const update=engine.update.bind(engine);
    let frames=0,ready;
    engine.update=function(){
      if(frames>0){
        update(1/60);
        if(--frames===0)ready();
      }
    };
    window.stepBy=n=>new Promise(done=>{frames=n;ready=done});
    let seed=72237;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    Object.assign(m,{yaw:0,pitch:-.12,torch:true});
    await stepBy(8);
 `);
  if (which === 'formation') {
    // Two deterministic, overlapping depth ranges in the open arena.
    // These are repeatable inspection stills only. Score moving crowds
    // with --bench and --soak against a running server instead.
    await act(`
      await t.spawn('walker','21,25',{count:48,frozen:true});
      await t.spawn('walker','37,25',{count:48,frozen:true});
      await stepBy(45);
      if(g.zeds.size!==96 || g.horde.bodies<80)throw Error('Incomplete formation '+JSON.stringify(g.horde));`);
    await mark('ranks');
    await act(`await t.tp('21,34.6'); Object.assign(m,{yaw:0,pitch:-.08});`);
    await mark('front', 33);
    await act('m.yaw=-1.02;');
    await mark('across', 27);
    await act('m.yaw=-.36; m.torch=false;');
    await mark('shade', 23);
    return;
  }
  if (which === 'focus') {
    // The same position and timing on both sides of the quality menu.
    await act(`await t.tp('251,74.4');g.give(0);m.primary=-1;await stepBy(56);`);
    const verify = async (id: string, hidden: boolean, key = false) => {
      await act(`const p=document.getElementById('prompt');
        if(p.hidden!==${hidden}||(!p.hidden&&(!p.textContent||!!p.querySelector('kbd')!==${key})))
          throw Error('Unexpected ${id} '+JSON.stringify([m.x,m.y,m.z,m.fireCd,g.world.pickups.filter(k=>Math.hypot(m.x-k.def.x,m.z-k.def.z)<3).map(k=>[k.def.kind,k.shown,k.taken])])+' '+p.outerHTML.slice(0,240));`);
      await mark(id);
    };
    await verify('reading', false);
    const real = await page.eval<boolean>('__game.presentation==="realistic"');
    await act(
      'const before=m.mag[m.weapon];g.fire();await stepBy(3);if(m.mag[m.weapon]===before)throw Error("No shot");',
    );
    await verify('engaged', real);
    await act('await stepBy(67)');
    await verify('returned', false);
    await act(
      `g.give(${WEAPONS.findIndex((w) => w.id === 'rifle')});await stepBy(60);g.fire();await stepBy(3);`,
    );
    await verify('available', false, true);
    return;
  }
  if (which === 'aftermath') {
    // Keep a reference to the actual rendered instance so a pooled rig
    // or a stale draw count can't be mistaken for the same fallen actor.
    await act(`await t.tp('29,29');g.give(0);await stepBy(24);
      await t.spawn('walker','29,24.7',{frozen:true});await stepBy(30);
      Object.assign(m,{yaw:0,pitch:-.141});await stepBy(6);
      window.subject=[...g.zeds.values()][0].chibi;g.fire();await stepBy(28);
      m.pitch=-.148;g.fire();await stepBy(134);m.pitch=-.29;await stepBy(28);
      if(g.zeds.size||!subject.visible||!subject.onScreen||!g.horde.bodies)throw Error('Missing fall');
      window.packed=Array.from(subject.parts);`);
    await mark('resting');
    const kept = `if(!subject.visible||!subject.onScreen||!g.horde.bodies||!packed.length||
      !packed.every((n,i)=>subject.parts[i]===n)) throw Error('Lost resting pose');`;
    await act(`m.yaw=Math.PI;await stepBy(110);if(subject.onScreen)throw Error('Still in frame');
      m.yaw=0;await stepBy(20);${kept}`);
    await mark('return');
    await act(`await stepBy(1250);${kept}`);
    await mark('hold');
    await act(`m.yaw=Math.PI;await stepBy(115);m.yaw=0;await stepBy(32);
      if(subject.visible||g.horde.bodies||g.horde.shadows)throw Error('Missed release');`);
    await mark('departed');
    return;
  }
  if (has('hit')) {
    await act(`await t.spawn('walker','29,32',{frozen:true});
     await t.spawn('walker','30.6,30',{frozen:true});
     await stepBy(27);
     Object.assign(m,{yaw:0,pitch:-.084});`);
    await mark('target', 5);
    await act('g.fire()');
    await mark('hit', 1);
    await mark('hit-6', 5);
    await mark('hit-14', 8);
    await act('g.fire()');
    await mark('down', 5);
    await mark('down-24', 19);
    await mark('down-64', 40);
    await act('await t.clear("zombies");await stepBy(30)');
  }
  if (has('near')) {
    await act(`await t.tp('29,29');await t.clear('zombies');g.give(0);
     await stepBy(32);await t.spawn('walker','29,27.92',{frozen:true});
     await t.spawn('walker','29.82,27.39',{frozen:true});
     await stepBy(31);Object.assign(m,{yaw:0,pitch:0});`);
    await mark('close-in', 5);
    await act('g.fire()');
    for (const [i, n] of [1, 1, 2, 2, 3, 3, 4, 6, 12].entries()) await mark('spatter-' + i, n);
    await act(`await t.clear('zombies');g.give(3);await stepBy(28)`);
  }
  if (has('react')) {
    await act(`await t.tp('29,29');await t.clear('zombies');g.give(0);
     await stepBy(32);await t.spawn('walker','29,24.7',{frozen:true});
     await stepBy(27);Object.assign(m,{yaw:0,pitch:-.141});`);
    await mark('brace', 4);
    await act('g.fire()');
    for (const [i, n] of [1, 4, 4, 7, 12].entries()) await mark('flinch-' + i, n);
    await act('m.pitch=-.148;g.fire()');
    for (const [i, n] of [4, 5, 6, 5, 5, 5, 6, 6, 7, 14, 46].entries()) await mark('fall-' + i, n);
    await act(
      `await t.tp('31.2,25.5'); await stepBy(18); Object.assign(m,{yaw:1.223,pitch:-.412});`,
    );
    await mark('landed', 8);
    await act(
      `await t.tp('28.72,23.26'); await stepBy(18); Object.assign(m,{yaw:-2.96,pitch:-.704});`,
    );
    await mark('rest', 7);
    await act(`await t.clear('zombies');g.give(3);await stepBy(22);`);
  }
  if (has('walk')) {
    await act(
      `await t.tp('29,37');await stepBy(26);Object.assign(m,{yaw:0,pitch:-.10}); g.give(0); await stepBy(24)`,
    );
    await mark('still');
    await act(`g.keys.add('KeyW')`);
    for (const [i, n] of [6, 8, 8, 7, 7, 7].entries()) await mark('run-' + i, n);
    await act(`g.keys.add('KeyD');g.keys.delete('KeyW')`);
    await mark('veer', 13);
    await act(`g.keys.add('Space');await stepBy(2);g.keys.clear()`);
    for (const [i, n] of [4, 12, 15, 6, 4, 4, 6, 9, 15].entries()) await mark('jump-' + i, n);
    await act(`g.keys.add('ShiftLeft');g.keys.add('KeyA')`);
    await mark('crouch', 19);
    await act(`g.keys.clear()`);
    await mark('halt', 9);
  }
  if (has('press')) {
    await act(`await t.tp('29,29');await t.clear('zombies');
      g.give(${WEAPONS.findIndex((w) => w.id === 'rifle')});
      await stepBy(24);
      Object.assign(m,{yaw:0,pitch:-.051});`);
    await mark('open', 20);
    await act("await t.spawn('walker','29.32,28.04',{frozen:true})");
    await mark('arrive', 9);
    await mark('crowd', 31);
    await act('m.sighted=true');
    await mark('line', 24);
    await act('m.sighted=false;g.give(0)');
    await mark('backup', 31);
    await act(
      "await t.clear('zombies');await stepBy(40);await t.tp('29,12.51');await stepBy(21);Object.assign(m,{yaw:0,pitch:-.051});",
    );
    await mark('corner', 25);
    await act('m.yaw=Math.PI');
    await mark('away', 34);
    await act('m.yaw=0;');
    await act(`g.give(${WEAPONS.findIndex((w) => w.id === 'rifle')});await stepBy(28);`);
  }
  if (has('hurt')) {
    await act(`await t.tp('29,29');await t.clear('zombies');await t.hp(36);await t.god(false);await t.freeze(false);
     Object.assign(m,{yaw:0,pitch:-.09});await stepBy(22);await t.spawn('walker','29.34,28.16',{awake:true});
     for(let j=0;j<85&&m.hp>=36;j++)await stepBy(1);
     await t.god(true);await t.freeze(true)`);
    for (const [i, n] of [1, 3, 5, 6, 9, 18, 16, 32].entries()) {
      if (i === 4) await act('m.yaw+=.69');
      if (i === 6) await act('m.yaw=0');
      await mark('hurt-' + i, n);
    }
    await act(`await t.clear('zombies');await t.hp(100);await stepBy(24);`);
  }
  if (has('acid')) {
    await act(`await t.tp('29,29');await t.clear('zombies');await t.hp(100);await t.god(false);await t.freeze(false);
     Object.assign(m,{yaw:0,pitch:-.09});await stepBy(22);await t.spawn('puffer','29.12,27.86',{awake:true});
     for(let j=0;j<85&&m.hp>=100;j++)await stepBy(1);
     await t.god(true);await t.freeze(true)`);
    for (const [i, n] of [2, 15, 45, 45, 51, 41, 47, 22].entries()) await mark('acid-' + i, n);
    await act(`await t.clear('zombies');await t.hp(100);await stepBy(24);`);
  }
  if (has('wall')) {
    await act(
      `await t.tp('29,13');await stepBy(26);Object.assign(m,{yaw:0,pitch:-.09});await stepBy(10);g.fire()`,
    );
    await mark('wall', 2);
    await mark('wall-9', 7);
    await mark('wall-24', 15);
  }
  if (has('blast')) {
    await act(
      `await t.tp('29,37');await stepBy(30);Object.assign(m,{yaw:0,pitch:-.173});await stepBy(9);e.blast({x:29,y:.86,z:30.6},1)`,
    );
    await mark('blast', 2);
    await mark('blast-9', 7);
    await mark('blast-19', 10);
    await mark('blast-43', 24);
    await mark('blast-100', 57);
  }
  if (has('paper')) {
    await act(`await t.clear('zombies');await t.tp('24.75,33.94');
      await stepBy(26);Object.assign(m,{yaw:0,pitch:-.63,torch:true});`);
    await mark('loose', 8);
    await act('g.keys.add("KeyW");await stepBy(22)');
    await mark('flutter', 8);
    await act('await stepBy(9);g.keys.delete("KeyW")');
    await mark('passing', 2);
    await act(`await stepBy(21);
      if(!e.paper.lifted)throw Error('no floor response '+JSON.stringify([m.x,m.z]));
      if(!g.sound.snapshot().events.rustles)throw Error('no foley');
      await t.tp('24.75,33.94');await stepBy(62);Object.assign(m,{yaw:0,pitch:-.54,torch:true})`);
    await mark('kicked', 12);
    await act('e.blast({x:24.72,y:.012,z:31.15},1.08)');
    await mark('risen', 10);
    await mark('whirl', 21);
    await mark('settled', 135);
    await act("if(e.paper.flying)throw Error('unsettled debris')");
  }
  if (has('fire')) {
    await act(`await t.tp('29,37');await stepBy(21);Object.assign(m,{yaw:0,pitch:-.198});await stepBy(8);
     await t.hazard('fire','27.2,30.6',{r:2.3,life:60});await t.hazard('goo','31.6,31.8',{r:1.8,life:60});`);
    await mark('hazards', 86);
    await mark('hazards-2', 55);
    await act('Object.assign(m,{pitch:-.306,yaw:.351})');
    await mark('flame', 11);
  }
}
