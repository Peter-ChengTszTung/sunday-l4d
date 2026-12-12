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
      return {eye:[cam.x,cam.y,cam.z],pitch:m.pitch,yaw:m.yaw,weapon:m.weapon,mag:m.mag[m.weapon],step:g.state().step,
         population:g.zeds.size,horde:g.horde,effects:e.stats?.(),players:g.mates.size,
         infected:[...g.zeds.values()].slice(0,4).map(z=>[z.x,z.y,z.z,z.st,z.chibi.punch])}`);
    await capture(id, sample);
  };
  await act(`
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
  if (has('fire')) {
    await act(`await t.tp('29,37');await stepBy(21);Object.assign(m,{yaw:0,pitch:-.198});await stepBy(8);
     await t.hazard('fire','27.2,30.6',{r:2.3,life:60});await t.hazard('goo','31.6,31.8',{r:1.8,life:60});`);
    await mark('hazards', 86);
    await mark('hazards-2', 55);
    await act('Object.assign(m,{pitch:-.306,yaw:.351})');
    await mark('flame', 11);
  }
}
