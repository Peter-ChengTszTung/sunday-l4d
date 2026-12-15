// Two clean Chromium profiles and two actual WebSocket connections to
// one local private room. The driver observes the real event handlers.
// It can hold a displayed frame for capture without pausing the server.
import assert from 'node:assert/strict';
import { compareResources, type Resources } from './resource-probe';
import type { CdpPage } from './cdp';
import { B } from '../client/src/realism/skeleton';
import { ANIM, PLAYER, PSTATUS, WEAPONS, ZSTATE } from '../shared/constants';

type Capture = (id: string, pose: unknown, page: CdpPage) => Promise<void>;
export class Player {
  constructor(
    readonly page: CdpPage,
    readonly label: string,
    private capture: Capture,
  ) {}
  call<T = unknown>(code: string) {
    return this.page.eval<T>(`(async()=>{
      const g=window.__game, m=g?.me, t=window.__test,q=window.pair;
      const peer=()=>[...g.mates.values()][0];
      const wait=ms=>new Promise(ok=>setTimeout(ok,ms));
      const frames=async n=>{while(n-->0)await new Promise(ok=>g.app.once('frameend',()=>ok()));};
      ${code}
    })()`);
  }
  until(cond: string, task: string, timeout = 12000) {
    return this.page.eval(`(async()=>{
      const end=performance.now()+${timeout};
      while(performance.now()<end){
        if(window.errors?.length)throw Error(errors.join(' ').slice(-500));
        const g=window.__game,m=g?.me,t=window.__test,q=window.pair,peer=()=>[...g.mates.values()][0];
        if(${cond})return;
        await new Promise(ok=>setTimeout(ok,35));
      }
      const g=window.__game;
      throw Error('${this.label} timeout waiting for '+${JSON.stringify(task)}+' '+JSON.stringify({
        state:g?.state(),msg:document.getElementById('lobbymsg')?.textContent,
        self:g?.me.id,others:g?.mates.size,infected:g?.zeds.size,fx:g?.fx.stats?.(),events:window.pair?.events.slice(-6)
      }));
    })()`);
  }
  async start(base: string, query: string, code = '', chapter?: number) {
    const room = code ? '#' + code : '';
    await this.page.goto(
      `${base}/?debug&name=${this.label}&${chapter === undefined ? '' : 'ch=' + chapter + '&'}${query}${room}`,
    );
    await this.until('g&&window.engine', 'menu', 45000);
    if (chapter !== undefined && !room)
      await this.call("document.getElementById('priv').checked=true");
    await this.page.click(room ? '#joininvite' : chapter === undefined ? '#testroom' : '#play');
    await this.until(
      'g?.state().inGame&&' + (chapter === undefined ? 't' : 'g.level') + '&&m.id&&location.hash',
      'join',
      45000,
    );
    await this.call(`
      const stats=document.querySelector('[name=gfxstats]');
      if(stats?.checked)stats.click();
      document.getElementById('testpanel')?.style.setProperty('display','none','important');
      const old=g.net.onMessage;
      const obs=window.pair={events:[],snaps:0,watch:'',remaining:0,frozen:false,peak:0,traced:0};
      g.net.onMessage=msg=>{
        if(msg.t==='s'){
          obs.snaps++;
          for(const ev of msg.ev){
            obs.events.push(ev);
            if(obs.watch===ev[0]){
              obs.watch='';
              obs.remaining=1;
            }
          }
        }
        old(msg);
      };
      const step=engine.update.bind(engine);
      obs.step=step;
      engine.update=dt=>{
        if(obs.frozen)return;
        step(dt);
        obs.peak=Math.max(obs.peak,peer()?.kick||0);
        // The owner's tracer begins immediately. Its 70 ms lifetime can
        // end before the 15 Hz server echo plus one displayed frame.
        if(g.presentation!=='realistic'&&g.fx.tracers.some(t=>t.life>0&&t.ent.enabled))
          obs.traced++;
        if(obs.remaining>0&&--obs.remaining===0)obs.frozen=true;
      };
      await frames(6);
    `);
    return this.call<string>('return location.hash.slice(1)');
  }
  async shot(key: string) {
    const data = await this.call(`
      const a=peer();
      const context=g.app.stats.audio;
      return {
        code:location.hash,player:m.id,hp:m.hp,st:m.st,eye:[m.x,m.y,m.z,m.yaw,m.pitch],
        weapon:m.weapon,ammo:m.mag[m.weapon],rig:g.pose?.(),fps:g.app.stats.frame.fps,
        partner:a&&{id:a.id,name:a.name,x:a.x,y:a.y,z:a.z,ry:a.ry,weapon:a.gunW,anim:a.anim,st:a.st,hp:a.hp,aim:a.aim,
           act:a.act,shove:a.shove,kick:a.kick,visible:a.chibi.group.enabled,held:a.gun?.enabled,care:a.care?.active,rev:a.rev,light:!!a.carried?.light?.enabled,
           condition:a.chibi.condition,peak:q.peak,steps:a.pace?.count,phase:a.chibi.phase,torso:a.chibi.motion?.joints[0].getLocalPosition().toString()},
        crowd:[...g.zeds.values()].slice(0,6).map(z=>[z.x,z.y,z.z,z.st,z.ry,z.chibi.punch,z.impulse?.force,z.chibi.phase,z.chibi.condition]),
        population:g.zeds.size,events:q.events.slice(-8),snaps:q.snaps,presentation:g.presentation??'checkpoint',effects:g.fx.stats?.()??{displayedFrames:q.traced,tracers:g.fx.tracers.filter(t=>t.life>0).length},horde:g.horde,audio:context&&{voices:context.voices,trips:context.trips,running:context.running}
      }`);
    await this.capture(key + '-' + this.label.toLowerCase(), data, this.page);
  }
  async arm(event: string) {
    await this.call(`q.watch=${JSON.stringify(event)};q.events.length=0;q.peak=0;q.traced=0;`);
  }
  async waitHeld() {
    await this.until('q.frozen', 'shared event');
  }
  async release() {
    await this.call('q.frozen=false;');
  }
  async key(code: string) {
    await this.page.key(code, true);
    await this.page.key(code, false);
  }
}
export async function cooperative(
  pages: [CdpPage, CdpPage],
  url: string,
  query: string,
  capture: Capture,
  expected: readonly string[],
  rejoins = 0,
  stairs = false,
  press = false,
  stage = '',
  dir = '',
  current?: string,
) {
  const a = new Player(pages[0], 'Mara', capture);
  const b = new Player(pages[1], 'Ren', capture);
  const team = [a, b];
  const both = <T>(f: (p: Player) => Promise<T>) => Promise.all(team.map(f));
  const shot = (id: string) => both((p) => p.shot(id));
  if (stage === 'passage' || stage === 'depot')
    return (await import('./passage')).passage(a, b, url, expected, dir, stage === 'depot');
  if (stage.startsWith('record-'))
    return (await import('./takes')).take(a, b, url, query, expected, stage.slice(7), dir);
  if (['carousel', 'tram', 'monorail'].includes(stage))
    return (await import('./live-ride')).liveRide(a, b, url, query, expected, stage, dir);
  if (stage === 'tracks')
    return (await import('./strand-walk')).strandWalk(a, b, url, query, expected);
  if (stage === 'ride') return (await import('./skyride')).skyride(a, b, url, query, expected);
  const code = await a.start(url, query);
  assert.match(code, /^[A-Z0-9]+$/);
  const guest = await b.start(current ?? url, query, code);
  assert.equal(guest, code);
  await both((p) => p.until('g.mates.size===1&&peer()?.chibi.group.enabled', 'other survivor'));
  const presentations = await both((p) => p.call<string>('return g.presentation??"checkpoint"'));
  assert.deepEqual(presentations, expected);
  console.log('Client presentations', presentations);
  const ids = await both((p) => p.call<number>('return m.id'));
  assert.notEqual(ids[0], ids[1]);
  console.log('Two players connected', ids);
  await a.call("await t.clear('all');await t.freeze(true)");
  if (stage === 'contact') return contact(a, b);
  if (stage === 'radio') return (await import('./radio')).radio(a, b);
  if (stage === 'carry') return (await import('./hand-off')).handOff(a, b);
  if (stage && stage !== 'cover' && stage !== 'overlap')
    return (await import('./ward')).ward(a, b, stage);
  if (stairs) return traverse(a, b);
  if (press) return personalSpace(a, b);
  await both(async (p) => {
    const isA = p === a;
    await p.call(`await t.god(true);await t.tp('${isA ? '29,29' : '31.5,29.85'}');
     await frames(18);Object.assign(m,{yaw:${isA ? 0 : 0.885},pitch:${isA ? -0.141 : -0.126}});
     g.give(${isA ? 0 : WEAPONS.findIndex((w) => w.id === 'rifle')});`);
  });
  await a.call("await t.spawn('walker','29,24.7',{frozen:true})");
  await both((p) => p.until('g.zeds.size===1&&q.snaps>3', 'fixed target'));
  await both((p) => p.call('await frames(27)'));
  await shot('ready');
  if (rejoins) {
    // Disconnect only our disposable guest. Keep the host socket, retry
    // the invite without navigating and compare resources on each join.
    let reference: Resources | undefined;
    const inspect = () =>
      b.call<{
        z: number;
        actors: number;
        labels: number;
        title: number;
        boss: boolean;
        continuous: boolean;
        room: string;
        resources: Resources;
        eye: number[];
      }>(`
      const root=engine.root;
      return {eye:[m.x,m.y,m.z,m.yaw,m.pitch],z:g.zeds.size,actors:g.mates.size,labels:document.querySelectorAll('.nameplate').length,
        title:root.find(n=>n.name.startsWith('Title ')).length,
        boss:!!(g.bossView.inside||g.bossView.belly?.enabled||document.querySelector('#bossfx .sheet.on')),
        continuous:q.audio===g.sound.ctx&&q.device===engine.graphicsDevice&&q.out===g.sound.outputNode,
        room:location.hash,draws:engine.stats.drawCalls.total,resources:census()};
    `);
    await b.call('q.audio=g.sound.ctx;q.out=g.sound.outputNode;q.device=engine.graphicsDevice');
    for (let i = 0; i < rejoins; i++) {
      const f = await b.call<number>('return m.id');
      await b.call(`
        q.frozen=true;
        g.bossView.overlay(.1,{cam:g.camera.getPosition(),me:{...m,kdT:.6,sheetT:0,status:${PSTATUS.SWALLOWED},pinBy:651}},.55);
      `);
      assert((await inspect()).boss);
      await b.shot('blocked-' + i);
      await b.call('g.net.ws.close(1000,"end local guest test")');
      await b.until(
        "!g.state().inGame&&!document.getElementById('lobby').hidden",
        'clean return',
        35000,
      );
      await a.until('g.mates.size===0', 'departure');
      // New arrivals start on the host. Survivor separation pushes the host
      // another body width on every visit and eventually reveals other
      // scenery. Restore the same spawn before measuring the next visit.
      await a.call("await t.tp('29,29')");
      await a.until('Math.hypot(m.x-29,m.z-29)<.02', 'host back at the reference point');
      await b.release();
      await b.call('await frames(14)');
      const closed = { ...(await inspect()), retained: await b.page.heap(true) };
      await capture('lobby-' + i, closed, b.page);
      assert.deepEqual(
        [closed.z, closed.actors, closed.labels, closed.title, closed.boss, closed.continuous],
        [0, 0, 0, expected[1] === 'realistic' ? 4 : 0, false, true],
      );
      await b.page.click('#joininvite');
      await b.until(
        'g?.state().inGame&&m.id&&g.zeds.size===1&&peer()?.chibi.group.enabled',
        'rejoin',
        35000,
      );
      await a.until('g.mates.size===1&&peer()?.chibi.group.enabled', 'returning partner');
      await b.call('await frames(14)');
      const resumed = { ...(await inspect()), retained: await b.page.heap(true) };
      assert.deepEqual(
        [
          resumed.room,
          resumed.actors,
          resumed.labels,
          resumed.title,
          resumed.boss,
          resumed.continuous,
        ],
        ['#' + code, 1, expected[1] === 'realistic' ? 1 : 0, 0, false, true],
      );
      assert(
        Math.hypot(resumed.eye[0] - 29, resumed.eye[2] - 29) < 1,
        'rejoined beside the fixed host',
      );
      assert.equal(await a.call('return m.id'), ids[0]);
      assert.equal(await a.call('return peer().id'), await b.call('return m.id'));
      await capture('joined-' + i, resumed, b.page);
      if (reference) compareResources(reference, resumed.resources);
      if (i === 1) reference = resumed.resources;
      console.log('returned after guest ' + f, resumed.room);
    }
    return;
  }
  const shared = async (ev: string, action: () => Promise<unknown>, key: string) => {
    await both((p) => p.arm(ev));
    await action();
    await both((p) => p.waitHeld());
    const [ea, eb] = await both((p) =>
      p.call<unknown[]>('return q.events.find(e=>e[0]===' + JSON.stringify(ev) + ')'),
    );
    assert.deepEqual(ea, eb);
    if (ev === 'shot' && presentations[1] === 'realistic')
      assert(await b.call('return peer()?.carried?.light?.enabled'), 'missing partner pulse');
    if (key === 'defence' && presentations[1] !== 'checkpoint')
      assert(await b.call('return peer().gun?.enabled'), 'downed sidearm hidden');
    await shot(key);
    await both((p) => p.release());
    console.log(key, ea);
    return ea;
  };
  const hit = await shared('shot', () => a.call('g.fire()'), 'contact');
  assert(Array.isArray(hit[6]) && hit[6].length === 1, 'missing accepted contact');
  await both((p) =>
    p.until(
      "g.zeds.size===1&&(g.presentation!=='realistic'?q.traced>0:g.fx.stats().injuries===1&&g.fx.stats().discharges===1&&[...g.zeds.values()][0].chibi.condition>2)",
      'visible responses',
    ),
  );
  if (presentations.every((s) => s === 'realistic')) {
    const wear = await both((p) =>
      p.call<number>('return [...g.zeds.values()][0].chibi.condition'),
    );
    assert.equal(wear[0], wear[1], 'inconsistent mark on the stationary walker');
    console.log('Shared contact state', wear);
  }
  assert(await b.call('return q.peak>0'), 'missing kick on teammate');
  await a.until('m.fireCd<0', 'ready');
  const fatal = await shared('zdie', () => a.call('m.pitch=-.147;g.fire()'), 'lethal');
  assert.equal(fatal[6], ids[0]);
  await both((p) =>
    p.until(
      "g.zeds.size===0&&(g.presentation!=='realistic'||g.fx.stats().injuries>=2)",
      'removal and response',
    ),
  );
  await both((p) => p.call('await frames(8)'));
  await shot('fall');
  await both((p) => p.call('await frames(60)'));
  await shot('rest');
  await a.call('m.yaw=-1.704;m.pitch=-.117;');
  await b.call(`await t.spawn('walker','30.94,29.01',{frozen:true});
   await t.spawn('walker','30.47,29.76',{frozen:true});`);
  await both((p) => p.until('g.zeds.size===2', 'pair in reach'));
  await both((p) => p.call('await frames(22)'));
  const push = await shared('shove', () => b.call('g.shove()'), 'shove');
  assert(Array.isArray(push[2]) && push[2].length === 2, 'missing grouped contacts');
  for (const p of team) {
    const response = await p.call<number[] | null>(
      'return g.presentation!=="realistic"?null:[g.fx.stats().pushes,g.sound.events.braces]',
    );
    if (response)
      assert.deepEqual(response, [2, 1], 'two shoulder reactions with one contact sound');
  }
  assert(await a.call('return peer().shove>0'), 'teammate shove not displayed');
  await both((p) => p.call('await frames(6)'));
  await shot('palm');
  await both((p) => p.call('await frames(10)'));
  await a.call("await t.clear('zombies');m.yaw=0;m.pitch=-.147;");
  await a.key('KeyR');
  await b.until('peer().act>0', 'reload');
  await b.until('peer().actT>.387', 'reload movement');
  await shot('reload');
  await a.until('m.reloadT<=0', 'reload finished');
  await a.call(`await t.clear('zombies');await t.god(false);await t.hp(1);
   await t.freeze(false);await t.spawn('walker','29.05,28.09',{awake:true,target:m.id});`);
  await a.until('m.st===1', 'incapacitation');
  await a.call("await t.freeze(true);await t.clear('zombies');await t.god(true);m.pitch=0;");
  await b.call('m.pitch=-.332;m.yaw=1.31;');
  await b.until('peer()?.st===1', 'partner down');
  await both((p) => p.call('await frames(26)'));
  if (presentations[1] === 'realistic') {
    const wear = await b.call<number>('return Math.abs(peer().chibi.condition)%1');
    assert.equal(wear, 0.875, 'missing downed teammate wear');
  }
  await shot('down');
  if (stage === 'overlap') {
    await a.call('m.yaw=-1.92; m.pitch=0.095;await frames(33)');
    await b.call('m.yaw=1.26;m.pitch=-0.4;await frames(13)');
    await shot('braced');
    await a.call('m.yaw=0;m.pitch=0;await frames(26)');
  }
  await a.until('m.fireCd<0', 'ready on ground');
  await shared('shot', () => a.call('g.fire()'), 'defence');
  await b.call("await t.tp('30.46,29.64');await frames(14);m.yaw=1.16;m.pitch=-.49");
  await a.call('m.yaw=-1.91;m.pitch=.24;');
  await b.page.key('KeyE', true);
  try {
    await a.until('peer()?.act>0', 'revive started');
    await b.until('peer()?.rev>.319', 'revive progress');
    if (presentations[0] === 'realistic') {
      await a.until('peer()?.care?.assist.knee>.99', 'helper lowering into reach');
      const plant = await a.call<number[]>(
        `const member=peer(),rig=member.chibi.motion;
        return [rig.joints[${B.shinR}].getLocalPosition().y,rig.joints[${B.head}].getLocalPosition().y,member.care.assist.knee];`,
      );
      assert(
        plant[0] > 0.06 && plant[0] < 0.095 && plant[1] < 0.852,
        'expected planted helper ' + plant,
      );
    }
    await shot('aid');
    if (stage === 'overlap') {
      await both((p) => p.arm('shot'));
      try {
        await b.call('m.pitch=.045;g.fire()');
        await both((p) => p.waitHeld());
        const [patient, helper] = await both((p) =>
          p.call<unknown[]>("return q.events.find(e=>e[0]==='shot')"),
        );
        assert.deepEqual(patient, helper);
        assert.equal(helper[1], ids[1]);
        assert(
          await a.call(
            'return peer().gun?.enabled && peer().gesture.helping && peer().gesture.cover',
          ),
        );
        assert.equal(await b.call('return m.reviving'), ids[0]);
        await shot('cover');
      } finally {
        await both((p) => p.release());
      }
      await b.page.key('KeyR', true);
      try {
        await a.until(
          `(peer().anim & ${ANIM.RELOAD}) && (peer().anim & ${ANIM.REVIVE}) &&
          peer().gesture.pose==='reload' && peer().gun.enabled`,
          'cover reload while helping',
        );
        assert(await b.call('return m.reviving && m.reloadT>0 && peer().rev>0.3'));
        await shot('cover-reload');
      } finally {
        await b.page.key('KeyR', false);
      }
    }
    if (stage === 'cover') {
      assert.deepEqual(presentations, ['realistic', 'realistic']);
      const rig = `g.app.root.findByName('viewmodel').findByName('rig')`;
      const held = await b.call<boolean>(`return ${rig}.enabled;`);
      assert.equal(held, false, 'first person hands occupied');
      await a.call(`const trace=g.fx.tracer.bind(g.fx);
       g.fx.tracer=(from,...args)=>{q.beam={x:from.x,y:from.y,z:from.z};trace(from,...args)};`);
      await both((p) => p.arm('shot'));
      let state;
      try {
        await b.call('m.pitch=.045;g.fire()');
        await both((p) => p.waitHeld());
        const [owner, other] = await Promise.all([
          b.call(
            `return {id:m.id,reviving:m.reviving,held:${rig}.enabled,progress:peer().rev,shot:q.events.find(e=>e[0]==='shot')};`,
          ),
          a.call(
            `const h=peer(),point=h.gun.getPosition().clone().set(...h.carried.muzzle);
          h.gun.getWorldTransform().transformPoint(point,point);
          return {drift:point.distance(q.beam),grip:h.chibi.motion.grip,id:h.id,task:h.act,held:h.gun.enabled,pulse:h.carried.light.enabled,knee:h.care.assist.knee,shin:h.chibi.motion.joints[${B.shinR}].getLocalPosition().y,shot:q.events.find(e=>e[0]==='shot')};`,
          ),
        ]);
        state = { owner, other };
        await shot('cover');
      } finally {
        await both((p) => p.release());
      }
      const owner = state.owner as {
        shot: unknown[];
        held: boolean;
        reviving: number;
        progress: number;
      };
      const other = state.other as {
        drift: number;
        grip: number;
        shot: unknown[];
        held: boolean;
        pulse: boolean;
        knee: number;
        shin: number;
      };
      console.log('Revive under pressure', state);
      assert.deepEqual(owner.shot, other.shot);
      assert.equal(owner.shot[1], ids[1]);
      assert.equal(owner.reviving, ids[0]);
      assert(owner.progress > 0.3 && owner.progress < 0.89);
      assert(owner.held && other.held && other.pulse, 'covering gesture hidden');
      assert(other.drift < 0.0001 && other.grip === 1, 'detached contact');
      assert(other.knee > 0.95 && other.shin < 0.105, 'knee popped during concurrent action');
      await both((p) => p.call('await frames(23)'));
      await a.until('peer().act>0&&!peer().gun.enabled&&m.rev>.5', 'resuming support');
      await b.until(`!${rig}.enabled&&m.reviving`, 'supporting hands');
      await b.call('m.pitch=-.46');
      await shot('resume');
    }
    await a.until('m.st===0&&m.hp>1', 'standing up');
  } finally {
    await b.page.key('KeyE', false);
  }
  await b.until('peer().st===0&&peer().hp>1', 'both standing');
  await both((p) => p.call('await frames(22)'));
  if (presentations[1] === 'realistic') {
    const wear = await b.call<number>('return Math.abs(peer().chibi.condition)%1');
    assert(wear > 0 && wear < 0.875, 'teammate clothing did not reflect healing');
  }
  await shot('recovery');
  const id = await a.call<number[]>('return q.events.find(ev=>ev[0]==="revived")');
  assert.deepEqual(id, ['revived', ids[0], ids[1]]);
  console.log('Cooperative revive', id);
  const audio = await both((p) =>
    p.call<{ running: number; trips: number }>('return g.app.stats.audio'),
  );
  for (const mix of audio) {
    assert.equal(mix.running, 1);
    assert.equal(mix.trips, 0);
  }
  console.log('Pair complete', audio);
  if (current) await (await import('./continuity')).restore(a, b, current, code, dir, capture);
}

// Real client-owned movement on two different surfaces. Teleport only
// to the level approach. Use keyboard input for the entire round trip.
async function traverse(a: Player, b: Player) {
  for (const [name, view, start, yaw, tx, tz] of [
    ['flight', '19.57,106.27', '16.23,103.37', -Math.PI / 2, 20.45, 103.37],
    ['rungs', '32.23,119.72', '35,121.79', 0, 35, 119.15],
  ] as const) {
    await Promise.all(
      [a, b].map(async (p) => {
        await p.call(`await t.god(true);await t.tp('${p === a ? view : start}');await frames(18);
       Object.assign(m, {yaw:${p === a ? 'Math.atan2(m.x-' + tx + ',m.z-' + tz + ')' : yaw}, pitch:${p === a ? 0.444 : 0.36}});
       q.travel=[];`);
      }),
    );
    await a.call('await frames(16)');
    for (const up of [true, false]) {
      const key = up ? 'KeyW' : 'KeyS';
      const mark = name + '-' + (up ? 'ascent' : 'descent');
      const snap = a.call(`for(let i=0;i<450;i++){
       await frames(1);
       const m=peer();q.travel.push([m.x,m.y,m.z,m.pace?.count]);
       if(${up ? 'm.y>1.07' : 'm.y<1.9'}){q.frozen=true;return m.y}
     }throw Error('Missed crossing')`);
      await b.page.key(key, true);
      try {
        const crossing = await snap;
        await a.shot(mark);
        console.log(name, key, crossing);
        await b.until(up ? 'm.gy>4.19' : 'm.gy<.01', 'far landing');
      } finally {
        await b.page.key(key, false);
        await a.release();
      }
      await a.until(up ? 'peer()?.y>4.17' : 'peer()?.y<.03', 'other client sees crossing');
      await b.call('await frames(14)');
      await b.shot(mark);
    }
    // Hold at mid-height to inspect the settled support and the hand
    // opposite the observer in the fast crossing.
    await b.page.key('KeyW', true);
    try {
      await b.until('m.gy>1.06', 'first storey approach');
    } finally {
      await b.page.key('KeyW', false);
    }
    await a.call('await frames(59)');
    const y = await a.call<number>('return peer().y');
    assert(y > 0.84 && y < 3.84, 'mid-flight y ' + y);
    await Promise.all([a.shot(name + '-stop'), b.shot(name + '-stop')]);
    const heights = await a.call<number[]>('return q.travel.map(v=>v[1])');
    assert(heights.some((y) => y > 0.93 && y < 3.28) && Math.max(...heights) < 4.25);
  }
}

// Approach, then stand clear of a teammate's line of sight. No pose or
// presentation hint is sent by the host. Inspect the guest's actual rig.
async function personalSpace(a: Player, b: Player) {
  const rifle = WEAPONS.findIndex((w) => w.id === 'rifle');
  const both = [a, b];
  await Promise.all(
    both.map((p) =>
      p.call(`await t.god(true);
   await t.tp('${p === a ? '29,29' : '31.28,28.83'}');
   await frames(16);
   Object.assign(m,{yaw:${p === a ? 0 : 1.43},pitch:${p === a ? -0.051 : -0.14}});
   g.give(${p === a ? rifle : 0});
 `),
    ),
  );
  await b.until('peer()?.gunW===' + rifle, 'shared equipment');
  const sample = async (key: string) => {
    await Promise.all(both.map((p) => p.call('await frames(38)')));
    await Promise.all(both.map((p) => p.shot(key)));
    const local = await a.call<number[]>('return g.pose?.()??[]');
    const other = await b.call<number[]>(
      'const g1=peer().gun.getLocalPosition();return [g1.x,g1.y,g1.z];',
    );
    return { local, other };
  };
  const free = await sample('open');
  await a.call("await t.spawn('walker','29.22,28.04',{frozen:true})");
  await b.until('g.zeds.size===1', 'incoming');
  const guard = await sample('crowd');
  await a.call('m.sighted=true');
  const aimed = await sample('line');
  await a.call("m.sighted=false;await t.clear('zombies')");
  await b.until('!g.zeds.size', 'cleared');
  const back = await sample('away');
  if ((await a.call('return g.presentation')) === 'realistic') {
    assert(guard.local[5] + 0.041 < free.local[5], JSON.stringify(guard.local));
    assert(Math.abs(back.local[5] - free.local[5]) < 0.016);
  }
  if ((await b.call('return g.presentation')) === 'realistic') {
    assert(guard.other[1] + 0.043 < free.other[1], JSON.stringify(guard.other));
    assert(Math.abs(back.other[1] - free.other[1]) < 0.001);
    assert(Math.abs(aimed.other[1] - free.other[1]) < 0.001);
  }
  console.log('Personal space', free, guard, aimed, back);
}

// Compare how the same skeletal constraint reads looking straight at
// the oncoming walker and from a teammate's side view. Only this shot
// sequence drives the state of the already spawned actor on the client.
async function contact(a: Player, b: Player) {
  const both = [a, b];
  await Promise.all(
    both.map((p) =>
      p.call(`await t.god(true);await t.tp('${p === a ? '29,29' : '30.98,28.65'}');
  await frames(18);
  Object.assign(m,{yaw:${p === a ? 0 : 1.56},pitch:${p === a ? -0.029 : -0.188}});g.give(0);`),
    ),
  );
  await a.call("await t.spawn('walker','29,28.53',{frozen:true})");
  await Promise.all(both.map((p) => p.until('g.zeds.size===1', 'close actor')));
  await Promise.all(both.map((p) => p.call('await frames(31);q.frozen=true;')));
  for (const [k, key] of ['reach', 'brush', 'recover'].entries()) {
    const distances = await Promise.all(
      both.map(async (p) => {
        const distance = await p.call<number>(`
       const z=[...g.zeds.values()][0],c=z.chibi;
       for(let i=0;i<${[8, 11, 24][k]};i++){
         z.st=${ZSTATE.ATTACK};z.ry=z.tr=Math.PI;q.step(1/60);
       }
       await frames(2);
       if(g.presentation==='classic')return -1;
       const pivot=c.root.getWorldTransform().transformPoint(c.head.getLocalPosition());
       const target=${p === a ? 'm' : 'peer()'};
       return Math.hypot(pivot.x-target.x,pivot.y-(target.gy??target.y)-${PLAYER.eye},pivot.z-target.z);
      `);
        await p.shot(key);
        return distance;
      }),
    );
    console.log(key, distances);
    for (const d of distances) assert(d === -1 || d > 0.31);
    if (distances.every((d) => d > 0))
      assert(Math.abs(distances[0] - distances[1]) < 0.036, 'contact posture diverged');
  }
}
