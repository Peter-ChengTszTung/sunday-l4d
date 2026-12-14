// Deterministic checks for local profile migration, live edits and rollback.
// The browser companion (realism.ts --live-quality) verifies actual targets.
import assert from 'node:assert/strict';
import { reflections, reflectionPlan } from '../client/src/reflections';
import { WorldScale } from '../client/src/realism/world-scale';

const memory = new Map<string, string>();
let blocked = false;
Object.defineProperties(globalThis, {
  localStorage: {
    value: {
      getItem(key: string) {
        if (blocked) throw Error('storage denied');
        return memory.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        if (blocked) throw Error('storage denied');
        memory.set(key, value);
      },
    },
  },
  history: {
    value: {
      state: { unrelated: 1 },
      replaceState(value: { unrelated: number }) {
        this.state = value;
      },
    },
  },
  location: { value: { search: '' } },
  devicePixelRatio: { value: 1, writable: true },
});

// Selection reads the persisted mode at module evaluation, as it does on
// first paint. Let it see the fixture and leave Node's local store alone.
const { DisplayProfile, defaults } = await import('../client/src/render-options');
const { detectedPreset, levels, preset, targets, normalise } =
  await import('../client/src/quality-levels');

for (const mode of ['classic', 'realistic'] as const) {
  const profile = new DisplayProfile(mode);
  assert.deepEqual(profile.value, defaults(mode));
  assert.equal(detectedPreset(mode, profile.value), 'high');
  for (const detail of levels) {
    const expected = preset(mode, detail);
    assert.equal(profile.set(expected), 'ok');
    assert.equal(detectedPreset(mode, profile.value), detail);
    assert.deepEqual(new DisplayProfile(mode).value, expected);
    assert.deepEqual(profile.rayPlan, reflectionPlan(expected.ssr));
    assert.equal(profile.set({ resolution: 85 }), 'ok');
    assert.equal(detectedPreset(mode, profile.value), 'custom');
  }
  memory.clear();
}
memory.set('chibi.scale', '0.75');
memory.set('chibi.aa', '0');
memory.set('chibi.realism.scale', '1.25');
memory.set('chibi.realism.adaptive', '60');
memory.set('chibi.realism.ssr', '{"preset":"custom","steps":17,"refine":7}');
memory.set('chibi.stats', '1');
const before = Array.from(memory.entries());
const classic = new DisplayProfile('classic');
const real = new DisplayProfile('realistic');
assert.deepEqual(before, Array.from(memory.entries()), 'read-only load');
assert.equal(classic.value.cap, 0.75);
assert.equal(classic.value.adaptive, false);
assert.equal(classic.value.antialias, false);
assert.equal(real.value.cap, 1.25);
assert.equal(real.value.adaptive, true);
assert.equal(real.value.target, 60);
assert.deepEqual(real.value.ssr, reflections('custom', 17, 7));
assert.equal(real.value.antialias, false);

const saved = real.value,
  ray = real.rayPlan;
const log: number[] = [];
const remove = real.onChange((value) => {
  log.push(value.cap);
});
const restore = real.onChange((value) => {
  if (value.cap === 2) throw Error('injected target failure');
});
const warn = console.warn;
let warnings = 0;
console.warn = () => {
  warnings++;
};
try {
  assert.equal(real.set(preset('realistic', 'high')), 'failed');
} finally {
  console.warn = warn;
}
assert.equal(warnings, 1);
assert.deepEqual(log, [2, 1.25]);
assert.equal(real.value, saved);
assert.deepEqual(ray, reflectionPlan(saved.ssr));
assert.deepEqual(before, Array.from(memory.entries()));
restore();
remove();
assert.equal(real.set({ cap: 1, antialias: true, adaptive: false, ssr: reflections('off') }), 'ok');
assert.equal(real.rayPlan, ray);
assert.deepEqual(real.value, new DisplayProfile('realistic').value);
assert.equal(new DisplayProfile('classic').value.cap, 0.75);
assert.equal(memory.get('chibi.aa'), '1');
assert.equal(memory.get('chibi.stats'), '1');
assert.equal(log.length, 2);

blocked = true;
real.set(preset('realistic', 'ultra'));
assert.ok(real.temporary);
assert.equal(history.state.unrelated, 1);
assert.deepEqual(real.value, new DisplayProfile('realistic').value);
blocked = false;
real.set(preset('realistic', 'low'));
assert(!real.temporary);
memory.clear();
devicePixelRatio = 2;
assert(!new DisplayProfile('realistic').value.antialias);
memory.set('chibi.realism.ssr', 'bad');
memory.set(
  'chibi.realism.quality.v1',
  '{"fog":"rubbish","resolution":999,"target":[],"filter":"automatic"}',
);
const fallback = new DisplayProfile('realistic');
assert.deepEqual(fallback.value, defaults('realistic'));
assert.equal(normalise({ resolution: Number.NaN }, defaults('classic')).resolution, 100);
location.search = '?aa=1&adaptive=60&ssr=custom&march=3&refine=55&scale=1.5';
const overridden = new DisplayProfile('realistic');
assert.equal(overridden.value.cap, 1.5);
assert(overridden.value.antialias && overridden.value.adaptive);
assert.deepEqual(overridden.value.ssr, reflections('custom', 4, 8));
for (const target of targets) {
  const clock = new WorldScale();
  const tick = (ms: number, n = 120) => {
    for (let i = 0; i < n; i++) clock.advance(ms, target);
  };
  tick(1000 / target);
  assert.equal(clock.changes, 0);
  tick(1400 / target);
  assert(clock.ratio < 1);
  tick(1000 / target, 3500);
  assert.equal(clock.ratio, 1);
}
// The benchmark must reject an accidentally cheaper pass even if its
// menu and world dimensions appear correct. Exercise the actual scorer.
const { checkExposure } = await import('./quality-contract');
const native = {
  world: [1920, 1080],
  hands: [1920, 1080],
  buffers: [
    [4, 4],
    [4, 4],
  ],
  rays: [0, 0, 0, 0],
  taps: [12, 16, 19, 1],
  shadow: [2048, 1024, 1024],
  passes: {
    Indirect: [1, 960, 540],
    Fog: [1, 480, 270],
    Highlights: [1, 480, 270],
    Diffusion: [1, 240, 135],
    Develop: [1],
  },
};
const score = (patch: Partial<typeof native>) =>
  checkExposure('test', { ...native, ...patch }, reflections('off'), 1920, 1080, false, true);
score({});
for (const change of [
  { world: [1440, 810] },
  { hands: [1440, 810] },
  {
    buffers: [
      [4, 4],
      [4, 2],
    ],
  },
  { taps: [6, 8, 19, 1] },
  { rays: [23, 5, 1, 1.145] },
  { shadow: [1024, 1024, 1024] },
  ...Object.keys(native.passes).map((key) => ({ passes: { ...native.passes, [key]: [0] } })),
])
  assert.throws(() => score(change), assert.AssertionError);
console.log(
  'Display presets, migration, denied storage, recovery, live rollback and 5 frame budgets passed',
);

// The endurance runner must reject a quiet, disconnected or sampled-in-parts
// tail even if the first fight and the average FPS look plausible.
const { continuousFight, enduranceWindows, intervalName, jointMs } =
  await import('./review/concurrent');
const fight = Array.from({ length: enduranceWindows }, (_, i) => ({
  name: intervalName(i),
  ms: jointMs,
  startEpochMs: 10000 + i * (jointMs + 20),
  events: { shot: 300, zdie: 150 },
  snapshots: 220,
  data: { population: { median: 20 } },
}));
assert(continuousFight(fight).coverage >= 0.99);
assert.throws(() => continuousFight(fight.slice(1)), /incomplete/);
for (const change of [
  { name: intervalName(0) },
  { events: { shot: 0, zdie: 0 } },
  { snapshots: 10 },
  { data: { population: { median: 3 } } },
  { ms: jointMs - 50 },
  { startEpochMs: fight.at(-1)!.startEpochMs + 2000 },
]) {
  assert.throws(
    () => continuousFight([...fight.slice(0, -1), { ...fight.at(-1)!, ...change }]),
    assert.AssertionError,
  );
}
assert.throws(
  () => continuousFight(fight.map((v, i) => ({ ...v, startEpochMs: v.startEpochMs + 500 * i }))),
  /99%/,
);
console.log('Continuous four-player sample coverage and negative controls passed');
