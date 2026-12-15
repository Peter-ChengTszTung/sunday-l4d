// Four or eight distinct browser profiles and WebSockets, one authoritative room.
// Exercise presentation boundaries and compare the *received* event tuples.
import assert from 'node:assert/strict';
import type { PeerCost } from './peer-work';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchChromium, type CdpPage } from './cdp';
import { Player } from './cooperative';
import { medicine, hazards, casualty } from './squad-events';
import { MAX_PLAYERS, PSTATE, WEAPONS, ZT } from '../shared/constants';
import { BFX } from '../shared/bosses';
import { TESTROOM_CH, TEST_QUESTS } from '../shared/testroom';
import { SPLIT_ST } from '../shared/quests';
import { getLevel } from '../shared/chapters';

type Capture = ConstructorParameters<typeof Player>[2];
type Style = 'classic' | 'realistic';
const quality = ['0.75', '2', '1', '1.25', '1', '1.25', '2', '2'],
  labels = ['Ivo', 'Mara', 'Ren', 'Nell', 'Alba', 'Joon', 'Sky', 'Leon'];
export class Party {
  readonly team: Player[] = [];
  ids: number[] = [];
  room = '';
  private report: Record<string, unknown> = {};
  constructor(
    readonly dir: string,
    readonly modes: Style[],
    readonly caps = quality,
  ) {}
  log(key: string, data: unknown) {
    this.report[key] = data;
    writeFileSync(join(this.dir, 'party.json'), JSON.stringify(this.report, null, 2) + '\n');
    console.log(key, JSON.stringify(data).slice(0, 300));
  }
  all<T>(fn: (p: Player, i: number) => Promise<T>) {
    return Promise.all(this.team.map(fn));
  }
  wait(cond: string, label: string, timeout = 16000) {
    return this.all((p) => p.until(cond, label, timeout));
  }
  frames(n: number) {
    return this.all((p) => p.call('await frames(' + n + ')'));
  }
  afterShot?: (name: string) => Promise<void>;
  async capture(name: string) {
    const photos = await this.all((p) => p.shot(name));
    await this.afterShot?.(name);
    return photos;
  }
  async event(name: string, action: () => Promise<unknown>, shot: string) {
    await this.all((p) => p.arm(name));
    try {
      await action();
      await this.all((p) => p.waitHeld());
      const events = await this.all((p) =>
        p.call<unknown[]>('return q.events.find(e=>e[0]===' + JSON.stringify(name) + ')'),
      );
      assert(events[0]?.length, name + ' missing');
      for (const other of events.slice(1))
        assert.deepEqual(other, events[0], shot + ' event drift');
      await this.capture(shot);
      this.log(shot, events[0]);
      return events[0];
    } finally {
      await this.all((p) => p.release());
    }
  }
  async teleport(positions: number[][]) {
    await this.all(async (p, i) => {
      const [x, z, yaw = 0, pitch = -0.12] = positions[i];
      await p.call(`await t.god(true);await t.tp('${x},${z}');await frames(6);
      m.yaw=${yaw};m.pitch=${pitch};`);
    });
    await this.frames(19);
  }
  async roster(key: string) {
    await this.wait(
      `g.mates.size===${this.team.length - 1}&&Array.from(g.mates.values()).every(v=>v.chibi.group.enabled)`,
      'visible squad',
    );
    await this.frames(15);
    const records = await this.all((p) =>
      p.call<{
        quality: string;
        selection: Style;
        cap: number;
        audioHealth: number[];
        style: string;
        screen: number[];
        name: string;
        id: number;
        room: string;
        prep?: { delivered: number };
        workers: string[];
        sockets: number;
        gl: number;
        audio: number;
        team: { id: number; name: string; points: number; joints: number }[];
        modules: string[];
      }>(`
   const d=engine.graphicsDevice;
   const team=Array.from(g.mates,([id,v])=>({id,name:v.name,points:v.chibi.mesh.vertexBuffer.numVertices,joints:v.chibi.motion?.joints.length||0})).sort((a,b)=>a.id-b.id);
   const modules=performance.getEntriesByType('resource').map(a=>new URL(a.name).pathname);
   return {selection:document.querySelector('#lobbygfx [name=gfxmode]').value,
     audioHealth:[engine.stats.audio.running,engine.stats.audio.trips],audioLog:observer.logs,
     quality:document.querySelector('#lobbygfx [name=gfxscale]').value,cap:d.maxPixelRatio,style:g.presentation,
     name:document.getElementById('name').value,id:m.id,room:location.hash.slice(1),team,
     screen:[d.width,d.height],prep:g.preparation,gl:observer.contexts.size,audio:observer.audio,
     workers:observer.workers,modules,sockets:observer.sockets.filter(s=>s.readyState===1).length};
   `),
    );
    this.log(key, records);
    this.ids = records.map((r) => r.id);
    assert.equal(new Set(this.ids).size, this.team.length);
    for (const [i, r] of records.entries()) {
      const real = this.modes[i] === 'realistic';
      assert.equal(r.room, this.room);
      assert.equal(r.style, real ? 'realistic' : 'classic');
      assert.equal(r.selection, this.modes[i]);
      assert.equal(r.cap, +this.caps[i]);
      assert.equal(r.quality, this.caps[i]);
      assert.equal(r.sockets, 1);
      assert.equal(r.gl, 1);
      assert.equal(r.audio, 1, labels[i] + ' duplicate AudioContext');
      assert.deepEqual(r.audioHealth, [1, 0], labels[i] + ' audio watchdog');
      assert.deepEqual(
        r.team.map((t) => t.id),
        this.ids.filter((x) => x !== r.id).sort((a, b) => a - b),
      );
      assert(
        r.team.every((t) => (real ? t.joints >= 16 : t.joints === 0)),
        'wrong rig on ' + labels[i],
      );
      assert.equal(r.prep !== undefined, real);
      if (this.afterShot) {
        // Resource Timing also lists deliberately unloaded entries.
        // Both styles must have been visited by this stage.
        assert.equal(key, 'exit');
        assert(r.workers.some((w) => w.includes('prepare-worker')));
        const entries = r.modules.filter(
          (k) => k.startsWith('/assets/entry-') && k.endsWith('.js'),
        );
        if (entries.length) assert.equal(new Set(entries).size, 2);
      } else if (!real)
        assert(
          ![...r.modules, ...r.workers].some((u) =>
            /realistic\.css|\/src\/(sound|realism)\/|prepare-worker|prewarm-/.test(u),
          ),
          'enhanced graph in Classic',
        );
      else {
        assert(!r.modules.some((u) => u.includes('/src/classic/')), 'Classic graph in Realism');
        assert(
          r.workers.some((u) => u.includes('prepare-worker')),
          'no mesh worker',
        );
      }
    }
    console.log(
      'Cap → framebuffer, teammate vertices',
      records.map((r) => [r.quality, r.screen, r.team.map((v) => v.points)]),
    );
  }
}

const observe = `
performance.setResourceTimingBufferSize(4096);
const observer=window.observer={contexts:new Set(),audio:0,logs:[],sockets:[],workers:[]};
const get=HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext=function(type,...args){
 const c=get.call(this,type,...args);
 if(this.id==='game'&&type==='webgl2'&&c)observer.contexts.add(c);
 return c;
};
window.Worker=class extends Worker {constructor(url,opts){super(url,opts);observer.workers.push(new URL(url,location.href).pathname)}};
window.AudioContext=class extends AudioContext {constructor(...args){super(...args);observer.audio++;observer.logs.push([performance.now(),this.state,(new Error()).stack.slice(0,360)])}};
window.WebSocket=class extends WebSocket {constructor(...args){super(...args);if(new URL(this.url).pathname==='/ws')observer.sockets.push(this);}};
`;

export async function party(
  host: CdpPage,
  url: string,
  dir: string,
  capture: Capture,
  inspect: string,
  width: number,
  height: number,
  stage: string,
  chapter: number,
  query: string,
  dpr: number,
  legs: number,
  lineup: string,
  hardware: boolean,
  profile = false,
  compare = '',
  isolate = false,
  peers: PeerCost = false,
) {
  const full = stage === 'capacity';
  const size = full ? MAX_PLAYERS : 4;
  assert(labels.length >= size);
  assert(
    ['mixed', 'classic', 'realism'].includes(lineup),
    'Expected --lineup=mixed, classic or realism',
  );
  // Alternate modes in join order in the four-person test. At capacity keep
  // the earlier two enhanced profiles and all four Classic quality tiers.
  const modes = Array.from({ length: size }, (_, i): Style => {
    const enhanced =
      lineup === 'realism' || (lineup === 'mixed' && (full ? i % 4 === 2 : i % 2 === 1));
    return enhanced ? 'realistic' : 'classic';
  });
  const timing =
    stage === 'performance' || stage === 'stress' || stage === 'skirmish' || stage === 'joint';
  assert(!(compare && isolate), 'Use separate runs for --pair-cost and --isolate');
  if (compare || isolate)
    assert(
      timing && stage !== 'stress' && stage !== 'joint' && modes[1] === 'realistic' && !profile,
      'Use a single measured Realism view for squad comparisons',
    );
  assert(
    !peers || (timing && !compare && !isolate && !profile),
    'Use --peer-costs alone with a squad benchmark',
  );
  assert(!profile || timing, 'A squad profile requires a benchmark stage');
  // Match the Sharp cap used in solo trials. Use a 1x device for
  // 1440x810 instead of changing filtering to hit the intended viewport.
  const group = new Party(dir, modes, timing ? modes.map(() => '2') : quality);
  group.log('lineup', modes);
  const opened: CdpPage[] = [];
  try {
    const clients = [host];
    // Make sure every successfully opened browser is closed on an assertion.
    for (let i = 1; i < size; i++) {
      const page = await launchChromium(width, height, hardware);
      opened.push(page);
      clients.push(page);
    }
    for (const [i, page] of clients.entries()) {
      const real = modes[i] === 'realistic';
      const capKey = real ? 'chibi.realism.scale' : 'chibi.scale';
      if (i) await page.init(inspect);
      if (profile && i === 1) await page.init((await import('./frame-probe')).transfers);
      await page.init(`localStorage.setItem('chibi.presentation','${real ? 'realistic' : 'classic'}');
     ${i === 1 && !timing ? "localStorage.removeItem('" + capKey + "')" : "localStorage.setItem('" + capKey + "','" + group.caps[i] + "')"};
     ${observe}`);
      await page.device(width, height, dpr);
      group.team.push(new Player(page, labels[i], capture));
    }
    const map =
      timing || stage === 'convoy' || stage === 'switch-convoy'
        ? 5
        : stage === 'checkpoint' || stage === 'switch-checkpoint'
          ? 0
          : stage === 'campaign' || stage === 'switch-chapter'
            ? chapter
            : stage === 'freight' || stage === 'switch-freight' || stage === 'ride'
              ? 7
              : stage === 'fuel' || stage === 'record-fuel'
                ? 4
                : undefined;
    const flags = (map !== undefined ? 'god&calm&' : '') + query;
    const leader = full ? 4 : 0;
    group.room = await group.team[leader].start(url, flags, '', map);
    assert.match(group.room, /^[A-Z0-9]+$/);
    // Eight independent Chromium GPU processes share one machine here.
    // Serialize cold starts and let already-joined players keep updating
    // without resubmitting the idle scene during the next shader compile.
    // Resume every camera and require real frames before the first check.
    const joined = async (i: number) => {
      if (!full) return;
      const p = group.team[i];
      await p.call('engine.autoRender=false');
      const memory = await p.page.heap(true);
      console.log('Joined', labels[i], modes[i], memory.usedSize, memory.backingStorageSize);
    };
    await joined(leader);
    for (const [i, p] of group.team.entries()) {
      if (i === leader) continue;
      const options = full && i >= 5 ? 'lang=zh-hant&' + flags : flags;
      if (full) console.log('Joining', labels[i], modes[i]);
      assert.equal(await p.start(url, options, group.room, map), group.room);
      await joined(i);
    }
    if (full) {
      await group.all((p) =>
        p.call(`q.capacityDraws=0;
        engine.on('postrender',()=>q.capacityDraws++);
        engine.autoRender=true;`),
      );
      await group.wait('q.capacityDraws>=3&&engine.autoRender', 'all eight cameras drawing');
    }
    await group.roster('entry');
    if (!full)
      assert.deepEqual(
        group.ids,
        [...group.ids].sort((a, b) => a - b),
        'join order',
      );
    if (timing)
      await (
        await import('./squad-benchmark')
      ).measureSquad(group, stage, profile, compare, isolate, peers);
    else if (stage.startsWith('switch-')) {
      const test = (await import('./live-switch')).withChanges(group);
      if (stage === 'switch-battle') {
        await exercise(group);
        await switches(group);
        await boss(group);
        await test.crowd();
      } else if (stage === 'switch-hazards') await hazards(group);
      else if (stage === 'switch-checkpoint') await (await import('./crossing')).checkpoint(group);
      else if (stage === 'switch-chapter')
        await (await import('./crossing')).crossing(group, chapter, legs);
      else if (stage === 'switch-pack') await test.crowd();
      else if (stage === 'switch-rescue') await casualty(group);
      else if (stage === 'switch-freight') await (await import('./freight')).freight(group);
      else if (stage === 'switch-convoy') await (await import('./convoy')).convoy(group);
      else throw Error('Unrecognised switch test ' + stage);
      await test.finish();
    } else if (stage === 'checkpoint') await (await import('./crossing')).checkpoint(group);
    else if (stage === 'yard') await (await import('./daydream')).daydream(group);
    else if (stage === 'convoy') await (await import('./convoy')).convoy(group);
    else if (stage === 'ride') await (await import('./ride')).dreamWheel(group);
    else if (stage === 'freight') await (await import('./freight')).freight(group);
    else if (stage === 'casualty') await casualty(group);
    else if (stage === 'campaign')
      await (await import('./crossing')).crossing(group, chapter, legs);
    else if (stage === 'fuel' || stage === 'record-fuel')
      await (await import('./diesel')).diesel(group, stage === 'record-fuel');
    else if (full) {
      await exercise(group);
      const panels = await group.all((p, i) =>
        p.call<{
          name: string;
          members: number;
          visible: number;
          style: string;
          health: number[];
          lang: string;
          snaps: number;
          draws: number;
        }>(`
        const team=Array.from(document.getElementById('team').children);
        const visible=team.filter(e=>{
          const r=e.getBoundingClientRect();
          return r.width&&r.height&&r.left>=-.5&&r.right<=innerWidth+.5&&r.top>=-.5&&r.bottom<=innerHeight+.5;
        });
        return {name:${JSON.stringify(labels[i])},members:team.length,visible:visible.length,
           style:g.presentation,lang:document.documentElement.lang,snaps:q.snaps,draws:q.capacityDraws,
           health:[engine.stats.audio.running,engine.stats.audio.trips],dpr:devicePixelRatio,frame:[engine.graphicsDevice.width,engine.graphicsDevice.height]};
      `),
      );
      group.log('panels', panels);
      for (const r of panels) {
        assert.deepEqual(r.health, [1, 0]);
        assert.equal(r.members, size - 1);
        assert.equal(r.visible, size - 1);
        assert.equal(r.lang, labels.indexOf(r.name) >= 5 ? 'zh-Hant' : 'en');
        assert(r.snaps > 15);
        assert(r.draws > 15, r.name + ' stopped rendering');
      }
    } else if (stage === 'room') await exercise(group);
    else if (stage === 'labels') await plates(group);
    else if (stage === 'enemies') await (await import('./enemy-cast')).enemyCast(group);
    else if (stage === 'hazards') await hazards(group);
    else if (stage === 'quests') await switches(group);
    else if (stage === 'boss') await boss(group);
    else if (stage === 'all') {
      await exercise(group);
      await switches(group);
      await boss(group);
      await hazards(group);
    } else throw Error('Unknown party test ' + stage);
    await group.roster('exit');
    group.log('conclusion', {
      room: group.room,
      ids: group.ids,
      snaps: await group.all((p) => p.call('return q.snaps')),
    });
  } finally {
    await Promise.all(opened.map((page) => page.close()));
  }
}

async function exercise(g: Party) {
  const medic = g.team.length === 4 ? 1 : 2;
  const a = g.team[0],
    c = g.team[medic],
    d = g.team[3];
  await a.call("await t.clear('all');await t.freeze(true)");
  await g.teleport([
    [29, 35, 0],
    [26, 31, -0.67],
    [31.5, 29.85, 0.885],
    [30.5, 33, 0.28],
    [24.5, 27.25, -1.78, -0.085],
    [33.2, 32.5, 0.81, -0.08],
    [28.7, 33.1, -0.04, -0.066],
    [34.55, 27.75, 1.77, -0.08],
  ]);
  await a.page.key('KeyW', true);
  try {
    await a.until('m.z<29.75', 'walk down aisle');
  } finally {
    await a.page.key('KeyW', false);
  }
  await g.frames(30);
  const coords = await g.all((p) =>
    p.call<number[]>(`const v=m.id===${g.ids[0]}?m:g.mates.get(${g.ids[0]});return [v.x,v.y,v.z]`),
  );
  g.log('walk', coords);
  assert(
    coords.every((p) => p[2] < 30 && Math.hypot(p[0] - coords[0][0], p[2] - coords[0][2]) < 0.12),
    'position drift',
  );
  await a.call(`await t.tp('29,29');await frames(8);g.give(0);m.yaw=0;m.pitch=-.141;
   await t.spawn('walker','29,24.7',{frozen:true});`);
  await g.wait('g.zeds.size===1&&q.snaps>=4', 'walker');
  await g.frames(23);
  await g.capture('formation');
  const hit = await g.event('shot', () => a.call('g.fire()'), 'contact');
  assert(Array.isArray(hit[6]) && hit[6].length === 1);
  await g.wait(
    "g.zeds.size===1&&(g.presentation==='classic'?q.traced>0:g.fx.stats().injuries>=1&&[...g.zeds.values()][0].chibi.condition>2)",
    'visible hit',
  );
  await a.until('m.fireCd<0', 'follow-up');
  const die = await g.event('zdie', () => a.call('m.pitch=-.147;g.fire()'), 'fall');
  assert.equal(die[6], g.ids[0]);
  await g.wait('g.zeds.size===0', 'defeated');
  await g.frames(38);
  await g.event('shove', () => c.call('g.shove()'), 'push');
  await a.key('KeyR');
  await Promise.all(
    g.team.slice(1).map((p) => p.until(`g.mates.get(${g.ids[0]}).act>0`, 'replicated reload')),
  );
  await a.until('m.reloadT<=0', 'reload');
  // Permit a real AI attack. Set the survivor's starting health to one
  // so only one attack is needed. Restore god mode after incapacitation.
  await a.call(`await t.clear('zombies');await t.god(false);await t.hp(1);
    await t.freeze(false);await t.spawn('walker','29.05,28.09',{awake:true,target:m.id})`);
  await a.until(`m.st===${PSTATE.DOWN}`, 'AI downed player');
  await a.call(
    "await t.freeze(true);await t.clear('zombies');await t.god(true);m.yaw=-1.91;m.pitch=.24",
  );
  await c.call("await t.tp('30.46,29.64');await frames(14);m.yaw=1.16;m.pitch=-.49");
  await g.wait(`(m.id===${g.ids[0]}?m:g.mates.get(${g.ids[0]})).st===1`, 'visible casualty');
  await g.frames(15);
  await g.capture('down');
  await c.page.key('KeyE', true);
  try {
    await c.until(`g.mates.get(${g.ids[0]}).rev>.25`, 'helping');
    await g.wait(
      `(m.id===${g.ids[medic]}?m:g.mates.get(${g.ids[medic]})).reviving===${g.ids[0]}`,
      'correct patient on every client',
    );
    await g.capture('aid');
    await g.wait(
      `(m.id===${g.ids[0]}?m:g.mates.get(${g.ids[0]})).st===0&&q.events.some(e=>e[0]==='revived')`,
      'team revival',
    );
  } finally {
    await c.page.key('KeyE', false);
  }
  await g.frames(18);
  await g.wait(
    `(m.id===${g.ids[medic]}?m:g.mates.get(${g.ids[medic]})).reviving===0`,
    'revive target cleared',
  );
  const steps = await g.all((p) =>
    p.call<unknown[][]>("return q.events.filter(e=>['down','revived'].includes(e[0]))"),
  );
  const wanted = [
    ['down', g.ids[0]],
    ['revived', g.ids[0], g.ids[medic]],
  ];
  for (const actual of steps) assert.deepEqual(actual, wanted);
  const hp = await g.all((p) =>
    p.call<number>(`return (m.id===${g.ids[0]}?m:g.mates.get(${g.ids[0]})).hp`),
  );
  g.log('revive', { events: wanted, hp });
  assert(hp[0] > 1 && hp.every((v) => v === hp[0]));
  await g.capture('recovery');
  if (g.team.length === 4) await medicine(g);
  const rack = getLevel(TESTROOM_CH).def.pickups.find((v) => v.kind === 'rifle' && v.z === 73)!;
  await g.teleport([
    [225.8, 75.5, 1, -0.3],
    [221, 77, -0.25, -0.3],
    [226, 76, 0.88, -0.26],
    [rack.x, rack.z + 1.4, 0, -0.45],
    [224.2, 78, -0.56, -0.137],
    [220.5, 79.6, -0.79, -0.13],
    [228, 80, 0.51, -0.118],
    [226.7, 78.8, 0.6, -0.137],
  ]);
  const got = await g.event('got', () => d.key('KeyE'), 'pickup');
  assert.deepEqual(got, ['got', g.ids[3], rack.id]);
  const wi = WEAPONS.findIndex((w) => w.id === rack.kind);
  await g.wait(
    `(m.id===${g.ids[3]}?m.weapon:g.mates.get(${g.ids[3]}).gunW)===${wi}`,
    'equipment pickup',
  );
  await g.frames(20);
  await g.capture('equipped');
}

async function switches(g: Party) {
  const [a, b, c, d] = g.team;
  await a.call("await t.clear('all');await t.freeze(true);await t.cmd('quest split');");
  await g.wait('g.state().step===' + TEST_QUESTS.split, 'switch objective');
  await g.teleport([
    [272, 57, 1, -0.22],
    [269, 56.6, 0, -0.32],
    [331, 56.6, 0, -0.32],
    [328, 57, -1, -0.22],
  ]);
  await g.all((p) => p.call('q.events.length=0'));
  await b.page.key('KeyE', true);
  try {
    await g.wait(
      `q.events.some(e=>e[0]==='sw'&&e[1]===0&&e[2]===${SPLIT_ST.LIVE})`,
      'first switch active',
    );
    await g.capture('switch-a');
    await c.page.key('KeyE', true);
    try {
      await g.wait(
        `g.state().step===0&&q.events.filter(e=>e[0]==='sw'&&e[2]===${SPLIT_ST.DONE}).length===2`,
        'joint completion',
      );
    } finally {
      await c.page.key('KeyE', false);
    }
  } finally {
    await b.page.key('KeyE', false);
  }
  const reports = await g.all((p) => p.call<number[][]>(`return q.events.filter(e=>e[0]==='sw')`));
  for (const r of reports) {
    assert.deepEqual(r, reports[0]);
    for (let i = 0; i < 2; i++)
      assert.equal(r.find((e) => e[1] === i && e[2] === SPLIT_ST.DONE)?.[3], g.ids[i + 1]);
  }
  g.log('switches', reports[0]);
  await g.capture('switch-b');
}

async function boss(g: Party) {
  const a = g.team[0];
  await a.call("await t.clear('all');await t.freeze(true)");
  const loc = [
    [25, 33],
    [27.6, 33.5],
    [30.4, 33.5],
    [33, 33],
  ];
  await g.teleport(loc.map(([x, z]) => [x, z, Math.atan2(x - 29, z - 24), -0.05]));
  const rifle = WEAPONS.findIndex((w) => w.id === 'rifle');
  await g.all((p) => p.call(`g.give(${rifle});q.events.length=0;`));
  await g.frames(18);
  // Frozen AI only. Players fire real client shots into the large target
  // until the authoritative damage threshold triggers its two children.
  await a.call("await t.spawn('pillow','29,24',{frozen:true})");
  await g.wait(
    `[...g.zeds.values()].some(z=>z.type===${ZT.PILLOW_L})&&q.events.some(e=>e[0]==='boss')`,
    'boss spawn',
  );
  await g.frames(19);
  await g.capture('whole');
  await g.all((p) => p.call('g.mouse.left=true'));
  try {
    await g.wait(`q.events.some(e=>e[0]==='bfx'&&e[2]===${BFX.SPLIT})`, 'Pillow split', 12000);
  } finally {
    await g.all((p) => p.call('g.mouse.left=false'));
  }
  await g.wait(
    `[...g.zeds.values()].filter(z=>z.type===${ZT.PILLOW_M}).length===2`,
    'two children',
  );
  await g.frames(9);
  await g.capture('split');
  const reports = await g.all((p) =>
    p.call<{ split: number[]; ids: number[]; shots: number; parents: number[] }>(`return {
    split:q.events.find(e=>e[0]==='bfx'&&e[2]===${BFX.SPLIT}),
    ids:[...g.zeds].filter(([,z])=>z.type===${ZT.PILLOW_M}).map(([id])=>id).sort(),
    shots:q.events.filter(e=>e[0]==='shot'&&e[6]?.length).length,
    parents:[...g.zeds].filter(([,z])=>z.type===${ZT.PILLOW_L}).map(([id])=>id)
   }`),
  );
  for (const r of reports) {
    assert.deepEqual(r.split, reports[0].split);
    assert.deepEqual(r.ids, reports[0].ids);
    assert.deepEqual(r.parents, []);
    assert.deepEqual(r.split.slice(6), [ZT.PILLOW_L, 2]);
    assert(r.shots > 0);
  }
  g.log('boss', reports);
}

// Line up the other players in front of a Realistic observer and turn
// the camera to put the same heads under the opening chapter briefing.
async function plates(group: Party) {
  const [host, observer] = group.team;
  assert.equal(
    await observer.call('return g.presentation'),
    'realistic',
    'Nameplate test requires Realism',
  );
  await host.call("await t.clear('all');await t.freeze(true)");
  await group.teleport([
    [29.1, 29, Math.PI],
    [29, 33, 0, -0.03],
    [29.1, 26, Math.PI],
    [29.1, 23, Math.PI],
  ]);
  async function check(key: string, briefing: boolean) {
    await group.frames(26);
    const result = await observer.call<{ tags: string[]; overlaps: string[]; briefing: boolean }>(`
    const rects=[];
    const tags=[],overlaps=[];
    const add=(label,r,test=false)=>{
      if(r.width===0||r.height===0)return;
      if(test)for(const [name,b] of rects)
       if(b.left<r.right && r.left<b.right && b.top<r.bottom && r.top<b.bottom)
         overlaps.push(label+' overlaps '+name);
      rects.push([label,r]);
    };
    for(const b of document.querySelectorAll('#intro:not(.leaving),#top,#room,#team,#status,#prompt,#radio')){
       add(b.id,b.getBoundingClientRect());
    }
    add('reticle',new DOMRect(innerWidth/2-16,innerHeight/2-16,32,32));
    for(const el of document.querySelectorAll('.nameplate')){
      if(el.hidden||getComputedStyle(el).visibility!=='visible')continue;
      const r=el.getBoundingClientRect();
      add(el.textContent,r,true);
      tags.push([el.textContent,Math.round(r.left),Math.round(r.top)].join(' '));
    }
    return {tags,overlaps,briefing:!!document.querySelector('#intro:not([hidden],.leaving)')};`);
    group.log(key, result);
    await observer.shot(key);
    assert.equal(result.briefing, briefing);
    assert.deepEqual(result.overlaps, []);
    if (!briefing) assert.equal(result.tags.length, 3);
  }
  await check('stack', false);
  const d = getLevel(4).def;
  await observer.call(
    `m.yaw=-0.53;g.hud.intro(...${JSON.stringify([5, d.title, d.subtitle, d.intro, 1, 2])})`,
  );
  await check('brief', true);
  await observer.page.key('KeyW', true);
  await observer.page.key('KeyW', false);
  await check('returned', false);
}
