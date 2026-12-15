// Re-score the original interval traces independently of the display's
// refresh cap. Detect mislabeled releases, missing legs and mixed renderers.
// No browser or running server needed. Keep unlike scenarios separate.
import assert from 'node:assert/strict';
import { commonWindow, continuousFight, squadScene } from './concurrent';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Sample } from '../live-benchmark';
import { checkExposure, type Exposure } from '../quality-contract';
import { reflections } from '../../client/src/reflections';
import { root } from './files';

type Host = {
  cpu: string;
  utc: string;
  gpu: Record<string, number>;
  times?: { active: number; idle: number };
  thermal: string;
  throttling?: { level: string; active: number };
  pressure: Record<string, number>;
};
type Manifest = {
  status: number;
  accepted?: boolean;
  build: string;
  flags: string[];
  initial: Host;
  final: Host;
  timeline?: Host[];
};
type Summary = {
  checkedExposures?: number;
  width?: number;
  height?: number;
  query?: string;
  tag: string;
  runs: number;
  scenes: string[];
  adaptive: boolean;
  classic: boolean;
  trials: Record<string, { fps: number; frames: number; snapshots: number }[]>;
};
type Screen = [number, number, string];
type Capture = {
  startup: {
    displays?: { exposure?: Exposure }[];
    screens?: Screen[];
    screen?: [number, number];
    renderer?: string;
    presentation?: string;
    lineup?: string[];
    concurrentRenderers?: number;
  };
  samples: Sample[];
};

const load = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8'));
const ms = (us: number) => +(us / 1000).toFixed(3);
const round = (n: number) => +n.toFixed(2);
const median = (v: number[]) => {
  const s = v.slice().sort((a, b) => a - b);
  return (s[Math.floor(s.length / 2)] + s[Math.floor((s.length - 1) / 2)]) / 2;
};
// Count completed frames in (t,t+1s] starting at each recorded frame
// boundary. Skip partial last windows and never bridge a scripted reset.
// At a 60 Hz cap, refresh jitter alone can move a frame across the boundary.
function worstSecond(intervals: number[]) {
  let last = 0,
    span = 0,
    worst = Infinity,
    remaining = intervals.reduce((n, t) => n + t, 0);
  for (let i = 0; remaining >= 1e6; i++) {
    while (last < intervals.length && span + intervals[last] <= 1e6) span += intervals[last++];
    worst = Math.min(worst, last - i);
    remaining -= intervals[i];
    if (last > i) span -= intervals[i];
    else last = i + 1; // a single frame took over a second
  }
  return Number.isFinite(worst) ? worst : undefined;
}
assert.equal(worstSecond([100000, 400000]), undefined);
assert.equal(worstSecond([1e6]), 1);
assert.equal(worstSecond([1e5, 2e6, 1e5]), 0);
assert.equal(worstSecond(Array(200).fill(12500)), 80);
assert.equal(worstSecond([...Array(25).fill(40000), 500000, 500000, ...Array(25).fill(40000)]), 2);
const describe = (intervals: number[]) => {
  const sorted = intervals.slice().sort((a, b) => a - b);
  const n = sorted.length;
  const total = sorted.reduce((a, b) => a + b, 0);
  const quantile = (q: number) => ms(sorted[Math.ceil(q * n) - 1]);
  const tail = sorted.slice(-Math.ceil(n * 0.01));
  return {
    frames: n,
    seconds: round(total / 1e6),
    fps: round((n * 1e6) / total),
    median: quantile(0.5),
    p95: quantile(0.95),
    p99: quantile(0.99),
    low1: round((tail.length * 1e6) / tail.reduce((a, b) => a + b, 0)),
    over50: sorted.filter((t) => t > 50000).length,
    longest: ms(sorted[n - 1]),
  };
};

const legacy = process.argv[2] === '--legacy';
const tags = process.argv.slice(legacy ? 3 : 2);
assert(tags.length, 'Supply one or more completed review:performance labels');
for (const tag of tags) {
  assert(/^[\w-]+$/.test(tag));
  const dir = join(root, 'runs', 'performance', tag);
  const summary = load<Summary>(join(dir, 'summary.json'));
  assert.equal(summary.tag, tag);
  const { width = 1440, height = 810 } = summary;
  assert(
    (width === 1440 && height === 810) || (width === 1920 && height === 1080),
    tag + ' unsupported dimensions',
  );
  const builds = new Set<string>();
  const rigs = new Set<string>();
  const complete = new Set<string>();
  const rows = [];
  const hosts = [];
  const adaptive = summary.adaptive;
  const query = new URLSearchParams(summary.query ?? '');
  const rays = reflections(
    query.get('ssr'),
    +(query.get('march') ?? 23),
    +(query.get('refine') ?? 5),
  );
  let checkedExposures = 0;
  const kind = summary.classic ? 'Classic' : adaptive ? 'Realism adaptive' : 'Realism fixed';
  const combined = new Map<string, number[]>();
  let count = 0;
  for (let i = 1; i <= summary.runs; i++)
    for (const scene of summary.scenes) {
      const name = tag + '-' + scene + '-' + i;
      const file = load<Manifest>(join(dir, name + '.json'));
      assert(
        file.status === 0 &&
          (file.accepted === true || (legacy && file.accepted == null)) &&
          file.build,
        name,
      );
      builds.add(file.build);
      const { startup, samples } = load<Capture>(join(root, name, 'benchmark.json'));
      const { screens, screen, renderer } = startup;
      const party = squadScene(scene);
      const displays = screens ?? [[...screen!, renderer!] as Screen];
      assert.equal(displays.length, party ? 4 : 1, name);
      if (summary.checkedExposures) {
        assert.equal(startup.displays?.length, displays.length, name + ' missing settings');
        for (const [seat, d] of startup.displays!.entries()) {
          const style = startup.lineup?.[seat] ?? startup.presentation;
          if (style === 'classic') continue;
          assert.equal(style, 'realistic');
          assert(d.exposure, name + ' missing framebuffers');
          checkExposure(
            name + ' seat ' + (seat + 1),
            d.exposure,
            rays,
            width,
            height,
            adaptive,
            !file.flags.includes('--software'),
          );
          checkedExposures++;
        }
      }
      if (party)
        assert.equal(startup.concurrentRenderers, scene === 'stress' || scene === 'joint' ? 4 : 1);
      if (scene === 'joint') commonWindow(startup.lineup!, samples);
      if (scene === 'endurance') continuousFight(samples);
      assert.equal(
        startup.lineup?.[1] ?? startup.presentation,
        summary.classic ? 'classic' : 'realistic',
      );
      for (const [w, h, id] of displays) {
        assert(w === width && h === height && id, name);
        rigs.add(file.initial.cpu + ' · ' + id);
      }
      assert(samples.length > 0, name);
      const totals = [file.initial, ...(file.timeline ?? []), file.final];
      const times = totals.slice(1).map((host, j) => {
        const before = totals[j];
        let cpuPercent;
        if (host.times && before.times) {
          const active = host.times.active - before.times.active;
          const idle = host.times.idle - before.times.idle;
          if (active + idle > 0) cpuPercent = round((100 * active) / (active + idle));
        }
        return {
          utc: host.utc,
          cpuPercent,
          gpuPercent: host.gpu['Device Utilization %'],
          swapouts: host.pressure.Swapouts - before.pressure.Swapouts,
          thermal: host.thermal,
          throttling: host.throttling,
        };
      });
      hosts.push({ name, times });
      const legs: number[] = [];
      for (const [seat, s] of samples.entries()) {
        const scales = adaptive && (scene !== 'joint' || startup.lineup![seat] === 'realistic');
        const label = scene + '/' + s.name;
        const hit = name + '/' + s.name;
        assert(!complete.has(hit), hit);
        complete.add(hit);
        const trial = summary.trials[label][i - 1];
        assert(s.cull === 'baked' && trial.snapshots === s.snapshots && s.snapshots > 0, hit);
        assert(trial.frames === s.frames && Math.abs(trial.fps - s.fps) < 0.001, hit);
        assert.equal(s.settings?.target ?? 0, scales ? 60 : 0);
        const sizes = new Map<string, number>();
        if (!s.sizes) {
          assert(!scales && !s.intervalUs, 'Missing resolution history ' + hit);
          assert.deepEqual(s.effective.minimum, [width, height]);
          assert.deepEqual(s.effective.maximum, [width, height]);
          sizes.set(width + '×' + height, s.frames);
        }
        for (const [w, h, n] of s.sizes ?? []) {
          assert(
            w <= width && h <= height && w >= (width * 2) / 3 && h >= (height * 2) / 3 && n > 0,
          );
          if (!scales) assert(w === width && h === height);
          const size = w + '×' + h;
          sizes.set(size, (sizes.get(size) ?? 0) + n);
        }
        assert.equal(
          [...sizes.values()].reduce((a, b) => a + b, 0),
          s.frames,
          hit,
        );
        const ordered = s.intervalUs;
        if (!ordered) {
          assert(legacy, 'Missing ordered intervals (use --legacy for archived summaries) ' + hit);
          // Earlier measurements only recorded already-reduced statistics.
          // Do not fabricate intervals or pool them with a later recording.
          rows.push({
            name,
            label,
            frames: s.frames,
            fps: round(s.fps),
            trace: false,
            sizes: Object.fromEntries(sizes),
          });
          continue;
        }
        assert(
          ordered.length === s.frames && ordered.every((v) => v >= 0 && Number.isInteger(v)),
          hit,
        );
        assert(
          Math.abs(ordered.reduce((a, b) => a + b, 0) - 1000 * s.ms) <= s.frames * 0.5 + 0.01,
          hit,
        );
        const metrics = describe(ordered);
        // Pair sparse OS measurements with actual client timestamps.
        // Exclude loading, teardown, screenshot readbacks and warmup.
        // The GPU counters cover the entire host, never an individual pass.
        const hostSamples = (file.timeline ?? [])
          .filter((v) => {
            const stamp = Date.parse(v.utc);
            return stamp >= s.startEpochMs && stamp < s.startEpochMs + s.ms;
          })
          .map((v) => ({
            utc: v.utc,
            device: v.gpu['Device Utilization %'],
            tiler: v.gpu['Tiler Utilization %'],
            renderer: v.gpu['Renderer Utilization %'],
            gpuResident: v.gpu['In use system memory'],
            thermal: v.throttling?.level,
          }));
        for (const k of ['median', 'p95', 'p99'] as const)
          assert(Math.abs(metrics[k] - s.data.interval[k]) < 0.001, hit + ' ' + k);
        assert(Math.abs(metrics.low1 - s.low1) < 0.02, hit + ' tail');
        const keys = [...sizes.keys()];
        const world = Object.fromEntries(
          keys.map((k) => [k, round((100 * sizes.get(k)!) / s.frames)]),
        );
        rows.push({
          name,
          label,
          ...metrics,
          hostSamples,
          cpuMs: {
            median: round(s.data.cpu.median),
            p95: round(s.data.cpu.p95),
            p99: round(s.data.cpu.p99),
          },
          gpuQueryMs: s.data.gpu
            ? { median: round(s.data.gpu.median), p95: round(s.data.gpu.p95) }
            : null,
          worstSecond: worstSecond(ordered),
          trace: true,
          world,
          changes: s.sizes!.length - 1,
          start: new Date(s.startEpochMs).toISOString(),
          live: s.data.population.median,
          drawn: s.data.bodies.median,
          heapMiB: round(s.memory!.usedSize / 2 ** 20),
          gpuMiB: round(s.data.vram.peak / 2 ** 20),
        });
        count += s.frames;
        if (scene === 'laps' || (scene === 'close' && s.name.startsWith('close96'))) {
          for (const interval of ordered) legs.push(interval);
        }
      }
      if (legs.length) combined.set(name, legs);
    }
  assert.equal(builds.size, 1, 'Multiple production builds under ' + tag);
  assert.equal(
    checkedExposures,
    summary.checkedExposures ?? 0,
    'Changed framebuffer validation count',
  );
  assert.equal(rigs.size, 1, 'Multiple CPU/renderer pairs under ' + tag);
  assert.equal(complete.size, Object.keys(summary.trials).length * summary.runs);
  const sustained = Array.from(combined, ([name, v]) => {
    const n = Math.floor(v.length / 3);
    return {
      name,
      ...describe(v),
      firstThird: describe(v.slice(0, n)).fps,
      lastThird: describe(v.slice(-n)).fps,
    };
  });
  const report = {
    tag,
    kind,
    rig: [...rigs][0],
    width,
    height,
    query: summary.query ?? '',
    build: [...builds][0],
    runs: summary.runs,
    tracedFrames: count,
    checkedExposures,
    rows,
    sustained,
    hosts,
  };
  writeFileSync(join(dir, 'frames.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(
    tag,
    kind,
    summary.runs + ' trial(s)',
    rows.length + ' samples',
    count + ' verified frame intervals',
  );
  for (const s of sustained)
    console.log(
      s.name,
      s.fps + ' FPS',
      s.firstThird + ' → ' + s.lastThird,
      'p99 ' + s.p99 + ' ms',
      s.over50 + ' over 50 ms',
    );
  if (sustained.length > 1 && summary.scenes.length === 1)
    console.log('Median sustained', median(sustained.map((s) => s.fps)));
}
