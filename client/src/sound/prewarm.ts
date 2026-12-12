// No audio graph, network requests or sound files. The startup bank is
// generated at this renderer's first audio unlock. Back-pressure keeps
// the browser from spending a whole frame copying a backlog of buffers.
import { type Recipe, synthesize } from './pcm';
import { voice, roles, type Call } from './tract';
import { contact, sole, foley } from './foley';
const queue: Recipe[] = [
  voice('sleep'),
  voice('moan'),
  voice('lunge'),
  voice('last'),
  voice('pack'),
  sole('tile'),
  sole('concrete'),
  foley('belt'),
  foley('settle'),
  contact('infected'),
  contact('stone'),
  contact('metal'),
  foley('drag'),
  sole('wet'),
  sole('tar'),
  sole('vinyl'),
  foley('rush'),
  foley('jump'),
  foley('turn'),
  foley('crouch'),
  foley('bag'),
  contact('armour'),
  contact('tile'),
  sole('gravel'),
  sole('wood'),
  sole('lawn'),
  sole('mat'),
  sole('steel'),
  sole('sand'),
  contact('glass'),
  contact('timber'),
  contact('water'),
  contact('cloth'),
  contact('earth'),
  foley('tape'),
];
for (const call of Object.keys(roles) as Call[]) {
  const recipe = voice(call);
  if (!queue.some((q) => q.name === recipe.name)) queue.push(recipe);
}
const todo: { recipe: Recipe; index: number }[] = [];
for (let index = 0; index < Math.max(...queue.map((r) => r.variants)); index++) {
  for (const recipe of queue) if (index < recipe.variants) todo.push({ recipe, index });
}
let i = 0;
globalThis.onmessage = () => {
  const batch: { key: string; pcm: Float32Array<ArrayBuffer> }[] = [];
  for (let n = 0; n < 3 && i < todo.length; n++, i++) {
    const { recipe, index } = todo[i];
    batch.push({ key: recipe.name + '@' + index, pcm: synthesize(recipe, index) });
  }
  globalThis.postMessage(batch, { transfer: batch.map((a) => a.pcm.buffer) });
};
