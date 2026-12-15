// Observe a real teammate in one room on both presentations. Trigger two
// existing chapter lines through the local caption queue, including an
// interruption. No injected facial values, audio buffer or protocol data.
import assert from 'node:assert/strict';
import { SURVIVORS } from '../shared/constants';
import zh from '../client/src/locales/zh-hant';
import type { Player } from './cooperative';

export async function radio(a: Player, b: Player) {
  const both = <T>(f: (p: Player) => Promise<T>) => Promise.all([a, b].map(f));
  const modes = await both((p) => p.call<string>('return g.presentation'));
  const observer = modes[0] === 'realistic' ? a : b;
  const talker = observer === a ? b : a;
  const shot = (id: string) => both((p) => p.shot(id));
  const index = await observer.call<number>('return peer().look');
  const actor = SURVIVORS[index].name;
  const source =
    index === 0
      ? 'Mochi here! Four of us. All awake. Mostly caffeinated.'
      : "Cranky? Dot, they're ZOMBIES.";
  const start = async (p: Player, who: string, txt: string) => {
    const lang = await p.call<string>('return document.documentElement.lang.toLowerCase()');
    const line = [who, txt].map((key) => (lang === 'zh-hant' ? (zh[key] ?? key) : key));
    await p.call(`g.hud.radio([${JSON.stringify(line)}],true)`);
  };
  const place = async (p: Player, x: number, z: number, yaw: number, pitch: number) => {
    await p.call(
      `await t.god(true);g.give(0);await t.tp('${x},${z}');await frames(9);Object.assign(m,{yaw:${yaw},pitch:${pitch}});await frames(13)`,
    );
  };
  await Promise.all([
    place(observer, 29.82, 28.11, -0.028, -0.018),
    place(talker, 29, 26.51, Math.PI, -0.012),
  ]);
  await shot('poised');
  await observer.call(`
 const f=peer().chibi.motion.expression;
 q.peaks=[];q.trace=()=>{q.peaks.push([f.speech,f.jaw,f.brow,f.yaw,f.pitch,peer().ry,g.sound.ctx.currentTime]);};
 g.app.on('frameend',q.trace);
 `);
  await both((p) => start(p, actor, source));
  await observer.until('peer().chibi.motion.expression.jaw>.033', 'opening jaw', 5500);
  await shot('reply');
  await observer.call('await wait(1304)');
  await both((p) =>
    start(p, 'Dot', 'Hello? Anybody awake out there? Dot at Transit Dispatch. Pick up, sweet pea.'),
  );
  await observer.call('await frames(25)');
  await shot('listen');
  const take = await observer.call<number[][]>('g.app.off("frameend",q.trace);return q.peaks');
  const max = (i: number) => Math.max(...take.map((x) => Math.abs(x[i])));
  assert(take.length > 14 && take.every((row) => row.every(Number.isFinite)));
  assert(max(0) > 0.3 && max(1) > 0.037 && max(2) > 0.0008, 'lost vocal envelope');
  assert(take.at(-1)![0] === 0 && take.at(-1)![1] < 0.017, 'did not release jaw on interruption');
  assert(max(5) - Math.min(...take.map((x) => Math.abs(x[5]))) < 0.008, 'changed network aim');
  console.log('Dispatch test', actor, take.length, 'samples, peaks', [0, 1, 2, 3].map(max));
  await both((p) => p.call('g.hud.radio([],true)'));
  await observer.call(`const f=peer().chibi.motion.expression;
    q.peakLeft=0;
    q.note=()=>{q.peakLeft=Math.min(q.peakLeft,f.yaw)};
    g.app.on('frameend',q.note);`);
  await place(observer, 28.393, 26.987, -0.878, -0.114);
  await observer.call('g.app.off("frameend",q.note)');
  await shot('pass');
  const gaze = await observer.call<number[]>(
    'const f=peer().chibi.motion.expression;return [f.yaw,f.targetX,f.fixation]',
  );
  console.log('Near face angle, desired, engagement', gaze);
  assert(await observer.call<boolean>('return q.peakLeft<-.17'), 'missed partner stepping past');
}
