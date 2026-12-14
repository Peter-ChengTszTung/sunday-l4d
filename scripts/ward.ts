// Repeatable frame studies. Use two clients in a real Testing Room,
// its real server-spawned actor and a scripted playback of its view
// events. Server authority and damage are exercised in other tests.
import assert from 'node:assert/strict';
import { BFX, BACT, packAux, SNORER, bossParts, partWorld } from '../shared/bosses';
import { ANIM, ZT, WEAPONS, BRUTE, ZSTATE, DUCK } from '../shared/constants';
import type { Player } from './cooperative';
export async function ward(a: Player, b: Player, stage: string) {
  assert(
    ['suds', 'lure', 'sleep', 'all', 'nurse', 'brute'].includes(stage),
    'Unknown pair stage ' + stage,
  );
  const both = [a, b];
  await Promise.all(
    both.map((p) =>
      p.call(`await t.god(true);await t.tp('${p === a ? '29,29' : '28.18,31.09'}');
   await frames(19);
   Object.assign(m,{yaw:${p === a ? 3.086 : -0.373},pitch:${p === a ? 0.116 : -0.175}});
   g.give(0);await frames(27);
 `),
    ),
  );
  const paint = async (key: string, n: number, body = '') => {
    await b.call(`q.frozen=true;
    const fx=g.bossView,peer1=peer(),z=[...g.zeds.values()][0];
    ${body};
    for(let i=0;i<${n};i++){if(q.hold){z.st=${ZSTATE.WINDUP};z.ry=z.tr=3.14159;}if(q.floating)z.st=${ZSTATE.BUBBLE};if(q.breath){z.ry=z.tr=Math.PI;z.aux=q.breath;}q.step(1/60);}
    await frames(2);
  `);
    await b.shot(key);
  };
  const face = async (x: number, z: number, pitch: number) => {
    await b.call(`q.frozen=false;await t.tp('${x},${z}');await frames(14);
   Object.assign(m,{yaw:Math.atan2(m.x-29,m.z-29),pitch:${pitch}});await frames(24);`);
  };
  const spawn = async (kind: string, id: number) => {
    await b.release();
    await a.call(`await t.clear('zombies');await t.spawn('${kind}','30.73,24.74',{frozen:true})`);
    await b.until(`[...g.zeds.values()].some(z=>z.type===${id})`, kind);
    await b.call('await frames(24)');
  };
  if (stage === 'suds' || stage === 'lure' || stage === 'all') {
    await a.call("await t.tp('24,32')");
    await spawn('walker', ZT.WALKER);
    await face(30.73, 27.72, 0.091);
    await paint('held', 10, `m.yaw=0;q.floating=true;`);
    await paint('orb', 41);
    await paint('free', 7, `q.floating=false;z.st=${ZSTATE.IDLE};`);
    await face(29.49, 30.452, -0.594);
    await paint(
      'lure',
      18,
      `
     q.ducks=g.ch6.ducks.bind(g.ch6);g.ch6.ducks=()=>{};
     q.ducks([1,29,29,0,2.724]);
    `,
    );
    await paint('turn', 17, `q.ducks([1,29.216,29.12,0,1.907]);`);
    await paint(
      'urgent',
      15,
      `q.ducks([1,29.142,29.096,0,.495]);g.ch6.duckEnts.get(1).age=${DUCK.time}-.997;`,
    );
    await paint('burst', 7, `q.ducks(undefined);delete g.ch6.ducks;`);
    await paint('splash', 8, `g.ch6.splash(29,0,29);`);
    await paint('pop', 14, `g.ch6.pop(29,0,29);`);
  }
  if (stage === 'suds' || stage === 'sleep' || stage === 'all') {
    await spawn('snorer', ZT.SNORER);
    await face(30.73, 31.76, 0.085);
    const part = bossParts(ZT.SNORER, packAux(BACT.snorer.INHALE, 0))[0];
    const contact = { x: 0, y: 0, z: 0 };
    partWorld(part, 30.73, 0, 24.74, Math.PI, contact);
    const xyz = [contact.x, contact.y, contact.z].join(',');
    await paint('inhale', 12, `m.yaw=0;q.breath=${packAux(BACT.snorer.INHALE, 0)};`);
    await paint('inflate', Math.round(SNORER.inhale * 32));
    await paint('tremble', 5, `fx.fx(z.id,${BFX.BUBBLE_HIT},${xyz},2,0);`);
    await paint(
      'pop-off',
      6,
      `q.breath=${packAux(BACT.snorer.CHOKE, 0)};fx.fx(z.id,${BFX.BUBBLE_POP},${xyz},0,0)`,
    );
    await paint('choke', 25);
    await b.call('q.breath=0');
  }
  if (stage === 'nurse' || stage === 'all') {
    await spawn('nurse', ZT.NURSE);
    await paint('bare', 5);
    await paint('cover-fall', 6, 'fx.sheet(peer1.id,5,0)');
    await paint('cover', 29);
    const count = await b.call<number>('return g.bossView.cloths.size');
    assert.equal(count, 1);
    await paint('cured', 8, 'fx.sheet(peer1.id,0,m.id)');
    await face(31.47, 28.43, -0.166);
    await paint('side', 28, 'fx.sheet(peer1.id,4,0)');
    await paint('side-cured', 20, 'fx.sheet(peer1.id,0,m.id)');
    const rifle = WEAPONS.findIndex((w) => w.id === 'rifle');
    await a.call(`g.give(${rifle});m.pitch=-.12;`);
    await a.page.key('ShiftLeft', true);
    await face(30.31, 30.89, -0.29);
    await b.until(`peer().gunW===${rifle}&&(peer().anim&${ANIM.CROUCH})`, 'crouch');
    await paint('crouch', 32, 'fx.sheet(peer1.id,5,0)');
    await paint('crouch-cured', 18, 'fx.sheet(peer1.id,0,m.id)');
    await a.page.key('ShiftLeft', false);
    await a.call("await t.tp('24,32')");

    await face(28.52, 31.05, -0.417);
    await paint('cot', 28, `fx.fx(z.id,${BFX.TUCK},29,0,29,2.5,0)`);
    await paint('rise', 4, `fx.fx(z.id,${BFX.TUCK_RISE},29,0,29,0,0)`);
    await face(28.14, 31.22, 0.309);
    await paint('throw', 28, `fx.fx(z.id,${BFX.SHEET_THROW},29,0,29,0,1)`);
    await paint('land', 25, `m.pitch=.114`);
    await paint('end', 24);
    const idle = await b.call<number[]>(
      'const fx=g.bossView;return [fx.flights.length,fx.cloths.size,fx.spare.sheet.length]',
    );
    if (await b.call("return g.presentation==='realistic'")) assert.deepEqual(idle, [0, 0, 1]);
  }
  if (stage === 'brute' || stage === 'all') {
    await a.call("await t.tp('24,32')");
    await spawn('brute', ZT.BRUTE);
    await face(30.73, 29.95, 0.173);
    await b.call('m.yaw=0;await frames(9)');
    await paint('stoop', 13, `q.hold=true;z.ry=z.tr=3.14159;fx.heave(z.id,${BRUTE.heave})`);
    await paint('heft', 15);
    await paint('brute', 21);
    await paint('cast', 21);
    await face(29, 31.73, 0.196);
    await paint(
      'rock',
      23,
      `q.hold=false;m.pitch=.266;fx.debris(z.id,30.73,${BRUTE.handY},24.74,29,0,29,.685)`,
    );
    await paint('drop', 14, 'm.pitch=-.09');
    await paint('crash', 7, `m.pitch=-.211;fx.crash(29,29,0,${BRUTE.debrisR})`);
    await paint('dust', 22);
    await paint('scuff', 87);
    await face(35.12, 25.32, 0.124);
    await b.call('m.yaw=1.395;await frames(5);');
    await paint('dig', 15, `q.hold=true;z.ry=z.tr=3.14159;fx.heave(z.id,${BRUTE.heave})`);
    await paint('heave', 21);
    await paint('clearance', 11, 'm.pitch=.286');
    await paint('wind', 12);
    await paint('poised', 13);
    await paint(
      'launch',
      3,
      `q.hold=false;z.st=${ZSTATE.IDLE};fx.debris(z.id,30.73,${BRUTE.handY},24.74,30.73,0,39,.809)`,
    );
    await paint('recover', 10);
    await paint('landed', 40, `fx.crash(30.73,39,0,${BRUTE.debrisR})`);
    const free = await b.call<number[]>(
      'const fx=g.bossView;return [fx.flights.length,fx.spare.rock.length,fx.spare.mark.length,fx.spare.fill.length]',
    );
    assert.deepEqual(free, [0, 1, 1, 1]);
  }
  await b.release();
}
