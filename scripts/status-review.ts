// Exercise both installed HUDs with identical inputs on top of an actual
// campaign session. Hold the local view to observe one frame per state.
import assert from 'node:assert/strict';
import zhHant from '../client/src/locales/zh-hant';
import { Player } from './cooperative';
import type { CdpPage } from './cdp';

type State = {
  label: string;
  count: string;
  progress: string;
  warn: boolean;
  urgent: boolean;
  kind: string;
  visible: boolean;
  pips: number;
  delivered: number;
  seconds: string;
  panels: string[];
};
export async function statusReview(
  page: CdpPage,
  url: string,
  capture: ConstructorParameters<typeof Player>[2],
  mode: string,
  lang: string,
) {
  assert(lang === 'en' || lang === 'zh-hant');
  const p = new Player(page, 'Robin', capture);
  await p.start(url, 'god&calm&lang=' + lang, '', 0);
  await p.until("g.state().serverState==='play'&&q.snaps>10", 'first snapshots');
  const setup = await p.call<{ presentation: string; lang: string }>(`
   q.frozen=true;
   const h=g.hud;
   q.old=g.net.onMessage;
   g.net.onMessage=msg=>{if(msg.t==='s')q.snaps++};
   h.setRoom('RIDE');
   h.radio([],true); h.introT=0; document.getElementById('intro').hidden=true;
   document.getElementById('banner').classList.remove('on');
   h.waypoint(null);h.ring(null);h.prompt(null);h.note(null);h.quest(null);
   return {presentation:g.presentation,lang:document.documentElement.lang.toLowerCase()};
  `);
  assert.deepEqual(setup, { presentation: mode, lang });
  const states: Record<string, State> = {};
  const label = (english: string) => JSON.stringify(lang === 'en' ? english : zhHant[english]);
  const show = async (label: string, cmd: string, kind: string, save = false) => {
    const s = await p.call<State>(`
      const h=g.hud,$=id=>document.getElementById(id);
      ${cmd}
      const e=$('quest');
      await frames(3);
      return {kind:e.dataset.kind,label:$('qtext').textContent,count:$('qnum').textContent,
       progress:e.style.getPropertyValue('--p'),warn:e.classList.contains('warn'),
       urgent:e.classList.contains('bad'),visible:!e.hidden,pips:$('qpips').children.length,
       delivered:$('qpips').querySelectorAll('.on').length,
       seconds:$('qwin').textContent, panels:['qsw0','qsw1'].map(id=>$(id).children[1].textContent)};
    `);
    states[label] = s;
    assert.equal(s.kind, kind, label);
    assert.equal(s.visible, kind !== '', label);
    if (kind) assert(s.label.trim().length > 0, label);
    if (save) await p.shot(label);
    return s;
  };
  for (const [value, tripped, pct] of [
    [-0.1, false, 0],
    [0.794, false, 79],
    [0.795, false, 80],
    [1.1, true, 100],
  ] as const) {
    const s = await show(
      'quiet-' + pct,
      'h.quiet(' + value + ',' + tripped + ');',
      'quiet',
      pct >= 80,
    );
    assert.equal(s.count, pct + '%');
    assert.equal(s.progress, s.count);
    assert.equal(s.warn, pct === 80);
    assert.equal(s.urgent, tripped);
  }
  const waiting = await show('call', 'h.ride(.83,false);', 'ride');
  assert.equal(waiting.progress, '0%');
  assert(!waiting.warn && waiting.urgent);
  const moving = await show('cabin', 'h.ride(.463,true,true);', 'ride', true);
  assert.equal(moving.progress, '46%');
  assert(!moving.urgent);
  const count = await show('count', 'h.sheep(2,7);', 'sheep', true);
  assert(count.label.includes('2') && count.count.includes('7'));
  const escort = await show(
    'braking',
    `h.escort(${label('BUS STOPPED — you are in its way!')},true,.71);`,
    'escort',
    true,
  );
  assert.equal(escort.count, '71%');
  assert(escort.urgent);
  const cargo = await show(
    'stock',
    `h.carry(${label('Carry it to the marker')},2,4);`,
    'carry',
    true,
  );
  assert.equal(cargo.pips, 4);
  assert.equal(cargo.delivered, 2);
  const split = await show(
    'switches',
    `h.split(${label('One switch is thrown — throw the other before it springs back!')},2.1,{name:'A',who:'Mara',p:1,done:true},{name:'B',who:'Ren',p:.42,done:false});`,
    'split',
    true,
  );
  assert.equal(split.seconds, '3');
  assert.equal(split.panels[1], 'Ren 42%');
  const reset = await show(
    'unassigned',
    `h.split(${label('Two switches, thrown together: split up')},0,{name:'A',who:'',p:0,done:false},{name:'B',who:'',p:0,done:false});`,
    'split',
  );
  assert(!reset.urgent && reset.seconds === '+' && reset.panels[0] === reset.panels[1]);
  await show('clear', 'h.quest(null);', '');
  const check = await p.call<{
    radio: (string | boolean | number)[][];
    order: string[];
    board: string[];
    duration: string;
    life: number;
    start: number;
  }>(`
   const h=g.hud,$=id=>document.getElementById(id),radio=[];
   h.onRadioLine=(who,text,seconds)=>radio.push([who,text,seconds]);
   h.onRadioEnd=reset=>radio.push([reset]);
   h.radio([['Ren','OK'],['Mara','10']]);
   h.update(0);h.update(2.69);if(radio.length!==1)throw Error('First caption ended early');
   h.update(.02);h.update(2.71);h.radio([['Ren','GO']]);h.update(.1);h.radio([],true);
   const board=[{name:'Ren',kills:4},{name:'Mara',kills:8},{name:'Ivo',kills:4}];
   h.showEnd(true,16,125,board,${label('Next chapter')});
   return {radio,order:board.map(r=>r.name),board:[...$('endboard').children].map(c=>c.children[0].textContent),duration:$('endstats').textContent,life:m.hp,start:q.snaps};
  `);
  assert.deepEqual(check.radio, [
    ['Ren', 'OK', 2.7],
    ['Mara', '10', 2.7],
    [false],
    ['Ren', 'GO', 2.7],
    [true],
  ]);
  assert.deepEqual(check.board, ['Mara', 'Ren', 'Ivo']);
  assert(check.duration.includes('2:05'));
  await p.shot('report');
  return { setup, states, check };
}
