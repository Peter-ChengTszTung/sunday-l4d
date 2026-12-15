// DSP regressions independent of the device rate or audio backend.
// Use review:realism -- name --sound=play for the actual stereo mixer capture.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { diffuse, earPath, sourcePath, returnPath } from '../client/src/sound/acoustics';
import { levels } from '../client/src/sound/mixer';
import { synthesize, rate, type Recipe } from '../client/src/sound/pcm';
import { contact, sole, foley, footing, cadence } from '../client/src/sound/foley';
import { roles, voice, phrases, transmission, type Call } from '../client/src/sound/tract';
import {
  reports,
  gestures,
  report,
  gesture,
  type Gesture,
  type ReportID,
} from '../client/src/sound/pulse';
import { timbres, instrument, type Instrument } from '../client/src/sound/instruments';
import { Score, danger } from '../client/src/sound/score';
import { textures, weather, type Texture, Landmarks } from '../client/src/sound/scenery';
import { getLevel, CHAPTERS } from '../shared/chapters';
import { Bank } from '../client/src/sound/bank';
import { F, type Level } from '../shared/level';

import { VoiceTails } from '../client/src/voice-tails';

// One compound sound, two ear paths, and overlapping sources. Use the
// audio clock to exercise suspension and a new hold during the decay.
{
  const tails = new VoiceTails(),
    clock = { currentTime: 1 };
  let ends = 0,
    outs = 0,
    stops = 0,
    disconnected = 0;
  const edge = () => ({ disconnect: () => outs++ }) as unknown as AudioNode;
  const route = [edge(), edge()],
    g = edge();
  function add() {
    const source = {
      disconnect: () => disconnected++,
      stop: () => stops++,
      context: clock,
    } as unknown as AudioScheduledSourceNode;
    tails.track(source, g, route, () => ends++);
    return source;
  }
  const a = add(),
    b = add();
  a.onended!(new Event('ended'));
  clock.currentTime += 1;
  tails.tick(clock.currentTime);
  assert.equal(outs, 0);
  b.onended!(new Event('ended'));
  for (let i = 0; i < 300; i++) tails.tick(clock.currentTime);
  tails.tick(2.15);
  assert.equal(outs, 0);
  clock.currentTime = 2.15;
  const c = add();
  tails.tick(2.2);
  assert.equal(outs, 0);
  clock.currentTime = 2.25;
  c.onended!(new Event('ended'));
  tails.tick(2.4);
  assert.equal(outs, 0);
  tails.tick(2.42);
  assert.deepEqual([outs, ends, disconnected, stops], [3, 3, 3, 0]);
  const d = add();
  tails.clear();
  tails.clear();
  assert.equal(d.onended, null);
  assert.deepEqual([outs, ends, disconnected, stops], [6, 3, 4, 1]);
}
const { sqrt, abs, max } = Math;
const hashes = new Set<string>();
let seconds = 0;
function test(recipe: Recipe) {
  for (let i = 0; i < recipe.variants; i++) {
    const take = synthesize(recipe, i),
      desc = recipe.name + '@' + i;
    assert.equal(take.length, Math.ceil(rate * recipe.seconds), desc);
    assert.deepEqual(take, synthesize(recipe, i), desc + ' repeat');
    const h = createHash('sha256').update(take).digest('hex');
    assert(!hashes.has(h), desc + ' duplicate');
    hashes.add(h);
    seconds += recipe.seconds;
    let peak = 0,
      sum = 0,
      mean = 0;
    for (const k of take) {
      peak = max(peak, abs(k));
      sum += k * k;
      mean += k;
    }
    assert(peak > 0.91 && peak < 0.99, desc + ' peak ' + peak);
    const rms = sqrt(sum / take.length);
    assert(rms > 0.006 && rms < 0.57, desc + ' level ' + rms);
    assert(abs(mean / take.length) < 0.0045, desc + ' offset');
    assert(abs(take[0]) + abs(take.at(-1)!) < 1e-8, desc + ' ramp');
  }
}
for (const mat of [
  'tar',
  'concrete',
  'wood',
  'tile',
  'vinyl',
  'wet',
  'mat',
  'steel',
  'gravel',
  'lawn',
  'sand',
] as const)
  test(sole(mat));
for (const action of [
  'jump',
  'crouch',
  'rush',
  'drag',
  'settle',
  'belt',
  'paper',
  'tape',
  'turn',
  'bag',
] as const)
  test(foley(action));
for (const mat of [
  'stone',
  'metal',
  'timber',
  'cloth',
  'glass',
  'water',
  'earth',
  'tile',
  'armour',
  'infected',
] as const)
  test(contact(mat));
for (const voice of ['dot', 'team', 'voice'] as const) {
  test(transmission(voice));
  for (const text of ['短暫。再見！', 'Hello, are you there? Anyone?', 'Go!', '']) {
    const spans = phrases(text, 3.86, voice);
    assert(spans.length >= 2 && spans.length <= 6);
    for (const span of spans)
      assert(span.start >= 0 && span.start < 3.86 && span.rate >= 0.85 && span.rate <= 1.22);
  }
}
for (const id of Object.keys(roles) as Call[]) test(voice(id));
for (const id of Object.keys(reports) as ReportID[]) test(report(id));
for (const id of Object.keys(gestures) as Gesture[]) test(gesture(id));
for (const id of Object.keys(timbres) as Instrument[]) test(instrument(id));
assert.equal(danger(3, 2, 4, 0.001), 2);
assert.equal(danger(4, 2, 4, 0.001), 1);
assert.equal(danger(8, 2, 4, 0.71), 2);
assert.equal(danger(8, 2, 4, 0.73), 2);
assert.equal(danger(8, 2, 4, 0.74), 3);
const listener = { x: 0, y: 0, z: 0, fx: 0, fz: -1, indoor: true };
const compositions = new Set<string>();
for (let ch = 0; ch < 8; ch++) {
  let expected = '';
  for (const fps of [30, 60, 144]) {
    const sequence: string[] = [];
    let now = 0;
    const music = new Score((instrument, t, v, pitch, pan) => {
      assert(t >= now - 0.007 && Number.isFinite(t + v + pitch + pan));
      assert(v < 0.45 && v > 0 && abs(pan) < 1);
      if (t < 36) sequence.push([instrument, t.toFixed(4), pitch].join('/'));
    });
    const l = {
      ...listener,
      dead: false,
      holdout: false,
      pinned: false,
      threat: 0,
      down: false,
      hurt: 0,
    };
    for (let frame = 0; frame < 38 * fps; frame++) {
      now = frame / fps;
      music.update(now, ch, l, 0.218, true);
    }
    assert.equal(music.status().skips, 0);
    assert(sequence.length > 36 && sequence.length < 143);
    if (expected) assert.equal(expected, sequence.join(','));
    else expected = sequence.join(',');
    // A stall spanning several bars must not reschedule the missed notes at once.
    now = 59;
    const last = music.status().notes;
    music.update(now, ch, l, 0.943, true);
    assert.equal(music.status().skips, 1);
    assert(music.status().notes - last <= 5);
    for (let frame = 1; frame <= fps * 12; frame++) {
      now = 59 + frame / fps;
      music.update(now, ch, l, frame <= fps ? 0.943 : 0, true);
      if (frame === fps * 2) assert.equal(music.status().band, 3);
    }
    assert.equal(music.status().band, 0);
    music.cue(now, 'win');
    assert(music.status().ended);
    music.reset();
    assert(!music.status().ended);
  }
  compositions.add(expected);
}
assert.equal(compositions.size, 8);
for (const id of Object.keys(textures) as Texture[]) test(weather(id));
let fixtures = 0;
for (let ch = 0; ch < CHAPTERS.length; ch++) {
  const level = getLevel(ch),
    sites = new Landmarks(level, () => ''),
    { lamps } = level.def;
  assert(sites.count >= lamps.length && sites.count > 50);
  for (let i = 0; i < lamps.length; i += 4) {
    const { x, y, z } = lamps[i];
    const f = sites.nearest(x, y ?? 0, z);
    assert(f && Math.hypot(f.x - x, f.y - (y ?? 0), f.z - z) < 11);
  }
  fixtures += sites.count;
}
console.log('Mapped ' + fixtures + ' acoustic fixtures across ' + CHAPTERS.length + ' chapters');
const ground = (f: number, style = '', id = 'ch1', ladder = false) =>
  footing(
    {
      def: { id },
      speedAt: () => (ladder ? 0.5 : 1),
      floorAt: () => f,
    } as unknown as Level,
    style,
    3,
    4.2,
    8,
  );
assert.equal(ground(F.INTERIOR, 'arcade'), 'mat');
assert.equal(ground(F.INTERIOR, 'garage'), 'concrete');
assert.equal(ground(F.INTERIOR, 'plant'), 'steel');
assert.equal(ground(F.ASPHALT), 'wet');
assert.equal(ground(F.ASPHALT, '', 'ch2'), 'tar');
assert.equal(ground(F.DIRT, '', 'ch6a'), 'sand');
assert.equal(footing(getLevel(6), '', 232, 4.2, 53), 'wood');
assert.equal(footing(getLevel(7), '', 919, 4.2, 125), 'wood');
assert.equal(ground(F.SIDEWALK, '', 'ch5b'), 'concrete');
assert.equal(ground(F.GRASS, '', 'ch5a', true), 'steel');
assert(cadence(5, true).gain < cadence(5, false).gain);
assert(cadence(1, true).gain < cadence(5, true).gain);

const side = { pos: [5, 0] as const, y: 0, reach: 1, wet: 0.34, occlude: true };
const direct = sourcePath(listener, side, false);
const wall = sourcePath(listener, side, true);
const ceiling = sourcePath(listener, { ...side, y: 4.2 }, true);
assert(direct.gain > wall.gain && wall.gain > ceiling.gain);
assert(direct.cutoff > wall.cutoff && wall.cutoff > ceiling.cutoff);
assert.equal(direct.lateral, 1);
assert.equal(sourcePath({ ...listener, fz: 1 }, side, false).lateral, -1);
const near = earPath(1, 1, 0),
  far = earPath(1, -1, 0);
assert(near.gain > far.gain);
assert(near.delay === 0 && far.delay < 0.0007 && far.delay > 0.0006);
assert.deepEqual(far, earPath(-1, 1, 0));
assert(returnPath([0, 1, 0], 4, listener).delay < returnPath([0, 1, 0], 6, listener).delay);
assert.equal(returnPath([1, 0, 0], 28, listener).gain, 0);
for (const rate of [32000, 44100, 48000, 96000])
  for (const name of ['street', 'room', 'tunnel'] as const) {
    const a = diffuse(name, rate, 0),
      b = diffuse(name, rate, 1);
    let correlation = 0,
      energy = 0,
      energyB = 0;
    for (let i = 0; i < a.length; i++) {
      correlation += a[i] * b[i];
      energy += a[i] * a[i];
      energyB += b[i] * b[i];
    }
    assert(abs(sqrt(energy) - 0.865) < 1e-6 && abs(energy - energyB) < 1e-6);
    assert(abs(correlation) < 0.064);
  }
assert.deepEqual(levels({ master: -1, interface: 2, radio: NaN, music: 0.51 }), {
  ...levels(),
  master: 0,
  music: 0.51,
});
const bank = new Bank(
  {
    createBuffer(_ch: number, length: number) {
      return { length, copyToChannel() {} };
    },
  } as unknown as BaseAudioContext,
  200000,
);
const r = sole('tar');
let prev = bank.get(r);
for (let i = 0; i < 24; i++) {
  const a = bank.get(r);
  assert.notEqual(prev, a);
  prev = a;
  assert(bank.stats().bytes <= 200000);
}
assert(bank.stats().evictions > 0);
assert.equal(bank.get(r, 0), bank.get(r, 0));
console.log(
  `${hashes.size} unique, repeatable PCM takes, ${seconds.toFixed(2)} s. Stereo fields at 32/44.1/48/96 kHz, direct paths, mix clamps, footing, variation and eviction passed.`,
);
