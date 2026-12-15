// Serial production trials. One fresh Chromium profile per run, no parallel
// builds / comparison work. Keep frame distributions and raw per-run samples
// alongside medians instead of pooling measurements from different scenes.
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { cpus, freemem, loadavg, platform, totalmem } from 'node:os';
import { join } from 'node:path';
import { reflections, reflectionPlan } from '../../client/src/reflections';
import { CHAPTERS } from '../../shared/chapters';
import type { Sample } from '../live-benchmark';
import { checkExposure } from '../quality-contract';
import { releasePath, root } from './files';
import { commonWindow, continuousFight, squadScene } from './concurrent';
import { thermalReader } from './thermal';

const [tag, ...flags] = process.argv.slice(2);
assert(tag && /^[\w-]+$/.test(tag), 'Name this set of trials');
const opt = (key: string, alt: string) =>
  flags.find((x) => x.startsWith('--' + key + '='))?.slice(key.length + 3) ?? alt;
for (const flag of flags)
  assert(
    /^--(classic|1080p|adaptive|resume|read|software|monitor|(?:cases|runs|seconds|query|bundle)=.+)$/.test(
      flag,
    ),
    flag,
  );
const classic = flags.includes('--classic'),
  adaptive = flags.includes('--adaptive');
const runs = Number(opt('runs', '3'));
const seconds = Number(opt('seconds', '10'));
const hd = flags.includes('--1080p');
const width = hd ? 1920 : 1440,
  height = hd ? 1080 : 810;
assert(Number.isInteger(runs) && runs >= 1 && runs <= 99);
assert(Number.isInteger(seconds) && seconds >= 6 && seconds <= 3600);
assert(!(classic && adaptive));
const query = opt('query', '');
const params = new URLSearchParams(query);
if (adaptive) params.set('adaptive', '60');
const requestedSSR = params.get('ssr');
const expectedSSR = reflections(
  requestedSSR,
  +(params.get('march') ?? 23),
  +(params.get('refine') ?? 5),
);
if (requestedSSR) {
  assert(!classic);
  assert.equal(requestedSSR, expectedSSR.preset, 'Invalid reflection preset');
}
const output = join(root, 'runs', 'performance', tag);
mkdirSync(output, { recursive: true });
const read = flags.includes('--read');
const monitor = flags.includes('--monitor');
const bundle = opt('bundle', '');
const options = new Map<string, string[]>([
  ['wave', ['--bench=5']],
  ['road', ['--bench=5', '--travel']],
  ['laps', ['--revisit=12']],
  ['close', ['--bench=5', '--soak=' + seconds]],
  ['party', ['--party=performance']],
  ['skirmish', ['--party=skirmish']],
  ['endurance', ['--party=skirmish', '--endurance']],
  ['joint', ['--party=joint']],
  ['stress', ['--party=stress']],
]);
for (const { id, index } of CHAPTERS) options.set(id, ['--bench=' + index, '--explore']);
const scenes = opt('cases', 'wave,maps,close,party,skirmish,stress')
  .split(',')
  .flatMap((k) => (k === 'maps' ? CHAPTERS.map((c) => c.id) : [k]));
assert.equal(new Set(scenes).size, scenes.length);
for (const k of scenes) assert(options.has(k), 'Unknown scenario ' + k);
const build = read
  ? ''
  : createHash('sha256')
      .update(readFileSync(join(releasePath(bundle), 'index.html')))
      .digest('hex');
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const save = (path: string, value: unknown) =>
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
const readThermal = monitor && !read ? thermalReader() : undefined;
const host = () => {
  const mac = platform() === 'darwin';
  // Only aggregate counters. Do not save device identifiers or process lists.
  const gpu = mac
    ? (spawnSync('ioreg', ['-r', '-d', '1', '-c', 'AGXAccelerator'], { encoding: 'utf8' }).stdout ??
      '')
    : '';
  const snapshot = mac ? (spawnSync('vm_stat', [], { encoding: 'utf8' }).stdout ?? '') : '';
  const thermal = mac
    ? (spawnSync('pmset', ['-g', 'therm'], { encoding: 'utf8' }).stdout ?? '')
    : '';
  const processors = cpus();
  const times = processors.reduce(
    (sum, { times: t }) => ({
      idle: sum.idle + t.idle,
      active: sum.active + t.user + t.nice + t.sys + t.irq,
    }),
    { idle: 0, active: 0 },
  );
  return {
    utc: new Date().toISOString(),
    cpu: processors[0]?.model,
    times,
    ram: totalmem(),
    free: freemem(),
    load: loadavg(),
    gpu: Object.fromEntries(
      [
        ...gpu.matchAll(
          /"(Device Utilization %|Renderer Utilization %|Tiler Utilization %|In use system memory|Alloc system memory)"=(\d+)/g,
        ),
      ].map((m) => [m[1], +m[2]]),
    ),
    thermal: thermal.trim(),
    throttling: readThermal?.(),
    pressure: Object.fromEntries(
      [...snapshot.matchAll(/^(Swapins|Swapouts|Pages occupied by compressor):\s+(\d+)/gm)].map(
        (m) => [m[1], +m[2]],
      ),
    ),
  };
};
// Optional and deliberately sparse. Keep OS sampling outside the measured
// browser. The host GPU percentage is a machine-wide occupancy indicator,
// never a substitute for per-pass durations.
async function runClient(args: string[], fd: number) {
  const timeline: ReturnType<typeof host>[] = [];
  const client = spawn(process.execPath, ['--import', 'tsx', 'scripts/realism.ts', ...args], {
    stdio: ['ignore', fd, fd],
  });
  const interval = monitor ? setInterval(() => timeline.push(host()), 5000) : undefined;
  try {
    await once(client, 'exit');
    return { status: client.exitCode, signal: client.signalCode, timeline };
  } finally {
    clearInterval(interval);
    closeSync(fd);
  }
}
const commit = read ? '' : execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
type Row = Record<string, number>;
const groups = new Map<string, Row[]>();
let checkedExposures = 0;
const metric = (s: Sample): Row => {
  const d = s.data;
  const mb = 1024 ** 2;
  return {
    fps: s.fps,
    low1: s.low1,
    median: d.interval.median,
    p95: d.interval.p95,
    p99: d.interval.p99,
    cpu: d.cpu.mean,
    cpu95: d.cpu.p95,
    render: d.render.mean,
    update: d.update.mean,
    rawGpu: d.gpu?.mean ?? NaN,
    draws: d.draws.mean,
    triangles: d.primitives.mean,
    materials: d.materials?.mean || NaN,
    shaderChanges: d.shaderChanges?.mean || NaN,
    live: d.population.median,
    drawn: d.bodies.median,
    withinTen: d.withinTen?.median ?? NaN,
    peak: d.bodies.peak,
    heapMB: s.memory!.usedSize / mb,
    backingMB: s.memory!.backingStorageSize / mb,
    vramMB: d.vram.peak / mb,
    width: d.width.mean,
    height: d.height.mean,
    minWidth: s.effective.minimum[0],
    minHeight: s.effective.minimum[1],
    maxWidth: s.effective.maximum[0],
    maxHeight: s.effective.maximum[1],
    changes: (s.sizes?.length ?? 1) - 1,
    frames: s.frames,
    seconds: s.ms / 1000,
    over25: s.over25,
    over50: s.over50,
    snapshots: s.snapshots,
  };
};
const median = (values: number[]) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b),
    mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const aggregate = () => {
  const rows = [...groups].map(([label, items]) => {
    const summary = Object.fromEntries(
      Object.keys(items[0]).map((key) => [key, +median(items.map((row) => row[key])).toFixed(3)]),
    );
    return {
      label,
      trials: items.length,
      minFPS: +Math.min(...items.map((i) => i.fps)).toFixed(2),
      maxFPS: +Math.max(...items.map((i) => i.fps)).toFixed(2),
      ...summary,
    };
  });
  save(join(output, 'summary.json'), {
    tag,
    width,
    height,
    query: params.toString(),
    checkedExposures,
    classic,
    adaptive,
    runs,
    scenes,
    rows,
    trials: Object.fromEntries(groups),
  });
  writeFileSync(
    join(output, 'summary.csv'),
    [Object.keys(rows[0]), ...rows.map((r) => Object.values(r))]
      .map((row) => row.join(','))
      .join('\n') + '\n',
  );
};
for (let i = 1; i <= runs; i++)
  for (const scene of scenes) {
    const name = tag + '-' + scene + '-' + i;
    const dir = join(root, name);
    const file = join(dir, 'benchmark.json');
    const manifest = join(output, name + '.json');
    const party = squadScene(scene);
    const flagsForRun = [
      ...options.get(scene)!,
      '--release',
      '--width=' + width,
      '--height=' + height,
      '--dpr=1',
      '--memory',
      ...(bundle ? ['--bundle=' + bundle] : []),
      ...(flags.includes('--software') ? ['--software'] : []),
      ...(classic ? [party ? '--lineup=classic' : '--classic'] : []),
      ...(params.size ? ['--query=' + params] : []),
    ];
    // A successful browser exit can still fail the hardware, viewport or
    // active camera assertions. Resume only validated samples. A manual
    // --read may also revalidate an older capture without changing it.
    const previous = existsSync(manifest) ? json(manifest) : undefined;
    const cached =
      flags.includes('--resume') && previous?.status === 0 && previous.accepted !== false;
    if (previous) assert.equal(previous.monitor ?? false, monitor, name + ' monitoring differs');
    if (previous && !read) {
      assert(flags.includes('--resume'), 'Choose a new tag or use --read / --resume');
      assert.deepEqual(previous.flags, flagsForRun, name + ' flags differ');
      assert.equal(previous.build, build, 'Resume only on the same build');
    }
    if (read || cached) {
      assert.equal(previous?.status, 0, name);
      assert.deepEqual(previous.flags, flagsForRun, name + ' flags differ');
    } else {
      // Keep a rejected run, including its partial screenshots and any
      // browser diagnostics. Never overwrite a directory without a manifest.
      const log = join(output, name + '.log');
      if (previous) {
        const rejected = join(output, 'rejected', name + '-' + Date.now());
        mkdirSync(rejected, { recursive: true });
        if (existsSync(dir)) renameSync(dir, join(rejected, 'client'));
        if (existsSync(log)) renameSync(log, join(rejected, 'run.log'));
        renameSync(manifest, join(rejected, 'manifest.json'));
      } else assert(!existsSync(dir) && !existsSync(log), 'Use a fresh tag for ' + name);
      const initial = host();
      console.log(initial.utc, 'running', name);
      const started = {
        flags: flagsForRun,
        build,
        commit,
        initial,
        monitor,
        status: null,
        accepted: false,
      };
      save(manifest, started);
      const fd = openSync(log, 'w');
      const run = await runClient([name, ...flagsForRun], fd);
      save(manifest, { ...started, ...run, final: host() });
      assert.equal(run.status, 0, 'Inspect ' + join(output, name + '.log'));
    }
    const { startup, samples } = json(file);
    assert(!startup.diagnostic, 'Do not score diagnostic peer runs: ' + name);
    assert(samples.length, 'No measured samples in ' + name);
    const displays = party ? startup.screens : [[...startup.screen, startup.renderer]];
    assert.equal(displays.length, party ? 4 : 1, name + ' client count');
    for (const [w, h, gpu] of displays) {
      assert(w === width && h === height && gpu, 'Wrong viewport or missing GPU');
      assert.equal(
        /swiftshader|llvmpipe|software/i.test(gpu),
        flags.includes('--software'),
        'Check renderer ' + gpu,
      );
    }
    if (startup.displays) {
      assert.equal(startup.displays.length, displays.length);
      for (const [i, d] of startup.displays.entries()) {
        const style = party ? startup.lineup[i] : startup.presentation;
        // Older archived builds predate adjustable post-processing.
        // New Sharp samples must prove both MSAA attachments and every
        // expensive lens stage, independently of the selected SSR plan.
        if (
          style === 'realistic' &&
          (d.exposure || (!read && !cached && (!bundle || requestedSSR || d.lens?.length)))
        ) {
          assert(d.exposure, name + ' missing optical controls');
          checkedExposures++;
          checkExposure(
            name + ' seat ' + (i + 1),
            d.exposure,
            expectedSSR,
            width,
            height,
            adaptive,
            !flags.includes('--software'),
          );
        }
        if (requestedSSR || d.ssr?.length) {
          assert.deepEqual(
            d.ssr,
            style === 'classic' ? [] : [...reflectionPlan(expectedSSR)],
            name + ' SSR drift, client ' + (i + 1),
          );
        }
        assert.equal(d.cap, 2, name + ' requires Sharp');
        assert.equal(d.dpr, 1, name + ' device scale drift');
        if (!flags.includes('--software')) assert.equal(d.samples, 4, name + ' MSAA drift');
        if (d.ground) {
          if (d.leafSize?.[0] === 1 && d.leafSize[1] === 1)
            assert(d.ground.length, name + ' no ground or leaf filtering evidence');
          for (const value of d.ground)
            assert.equal(value, Math.min(16, d.maxAnisotropy), name + ' ground filtering drift');
        }
        if (d.foliage !== null)
          assert.equal(d.foliage, Math.min(16, d.maxAnisotropy), name + ' texture filtering drift');
      }
    } else assert(read, name + ' missing graphics settings');
    const who = party ? startup.lineup[1] : startup.presentation;
    assert.equal(who, classic ? 'classic' : 'realistic');
    if (party)
      assert.equal(startup.concurrentRenderers, scene === 'stress' || scene === 'joint' ? 4 : 1);
    if (scene === 'joint') commonWindow(startup.lineup, samples);
    if (scene === 'endurance') continuousFight(samples);
    const scores = [];
    for (const [seat, s] of (samples as Sample[]).entries()) {
      assert(
        s.snapshots > 0 && s.cull === 'baked' && s.frames > 0 && Number.isFinite(s.fps),
        name + ' invalid ' + s.name,
      );
      if (!adaptive || (scene === 'joint' && startup.lineup[seat] === 'classic')) {
        assert(!s.settings?.target, 'Unexpected adaptive control during fixed trial');
        assert.deepEqual(s.effective.minimum, [width, height]);
        assert.deepEqual(s.effective.maximum, [width, height]);
      } else {
        assert.equal(s.settings?.target, 60, 'Adaptive controller missing or disabled');
        assert.deepEqual(s.canvas, [width, height], 'Display canvas shrank');
        assert.deepEqual(s.foreground, [width, height], 'First-person resolution drift');
        assert.equal(
          s.sizes?.reduce((n, row) => n + row[2], 0),
          s.frames,
        );
        assert(s.effective.maximum[0] <= width && s.effective.maximum[1] <= height);
        assert(
          s.effective.minimum[0] >= (width * 2) / 3 && s.effective.minimum[1] >= (height * 2) / 3,
        );
      }
      const key = scene + '/' + s.name;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(metric(s));
      scores.push(s.name + ' ' + s.fps.toFixed(2));
    }
    if (!read && !cached) save(manifest, { ...json(manifest), accepted: true });
    console.log(name, scores.join(', '));
    aggregate();
  }
for (const [name, list] of groups)
  assert.equal(list.length, runs, 'Missing measurements for ' + name);
console.log('Saved', output);
