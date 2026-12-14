// Include only named, independently re-scored runs in the offline review.
// A half-finished experiment in runs/performance must never become evidence.
import assert from 'node:assert/strict';
import { escapeText as esc, href, raw, table, type TableRow } from './files';

type Display = { width?: number; height?: number; query?: string };
type Summary = Display & {
  tag: string;
  runs: number;
  classic: boolean;
  adaptive: boolean;
  rows: ({
    label: string;
  } & Record<
    | 'trials'
    | 'fps'
    | 'minFPS'
    | 'maxFPS'
    | 'low1'
    | 'median'
    | 'p95'
    | 'p99'
    | 'over50'
    | 'cpu'
    | 'cpu95'
    | 'draws'
    | 'triangles'
    | 'live'
    | 'drawn'
    | 'heapMB'
    | 'backingMB'
    | 'vramMB',
    number
  >)[];
};
type Frames = Display & {
  tag: string;
  runs: number;
  kind: string;
  rig: string;
  build: string;
  tracedFrames: number;
  rows: {
    name: string;
    label: string;
    trace: boolean;
    hostSamples?: {
      utc: string;
      device?: number;
      tiler?: number;
      renderer?: number;
      thermal?: string;
    }[];
    world?: Record<string, number>;
    sizes?: Record<string, number>;
  }[];
  sustained: {
    name: string;
    seconds: number;
    fps: number;
    low1: number;
    p95: number;
    p99: number;
    firstThird: number;
    lastThird: number;
    over50: number;
  }[];
};

function section(tag: string) {
  const dir = 'runs/performance/' + tag + '/';
  const stats = raw<Summary>(dir + 'summary.json');
  const frames = raw<Frames>(dir + 'frames.json');
  const { width = 1440, height = 810 } = stats;
  const native = width + '×' + height;
  assert(['1440×810', '1920×1080'].includes(native));
  assert.equal(frames.width ?? 1440, width);
  assert.equal(frames.height ?? 810, height);
  assert.equal(frames.query ?? '', stats.query ?? '');
  const host = new Map(frames.rows.flatMap((r) => r.hostSamples ?? []).map((v) => [v.utc, v]));
  const activity = [...host.values()].flatMap((v) =>
    typeof v.device === 'number' ? [v.device] : [],
  );
  const thermals = [...new Set([...host.values()].flatMap((v) => (v.thermal ? [v.thermal] : [])))];
  const occupancy = activity.length
    ? '<p>' +
      activity.length +
      ' in-window GPU readings, ' +
      Math.min(...activity) +
      '–' +
      Math.max(...activity) +
      '% utilisation. ' +
      (thermals.length ? 'Thermal states observed were ' + esc(thermals.join(', ')) + '.' : '') +
      '</p>'
    : '';
  assert.equal(stats.tag, tag);
  assert.equal(frames.tag, tag);
  assert.equal(
    frames.kind,
    stats.classic ? 'Classic' : stats.adaptive ? 'Realism adaptive' : 'Realism fixed',
  );
  assert.equal(stats.runs, frames.runs);
  assert(stats.runs > 0 && stats.rows.length > 0 && frames.build && frames.rig);
  assert.equal(frames.rows.length, stats.rows.length * stats.runs);
  assert.equal(new Set(stats.rows.map((r) => r.label)).size, stats.rows.length);
  const intervals: TableRow[] = [];
  const costs: TableRow[] = [];
  const runs = new Set<string>();
  for (const r of stats.rows) {
    const matches = frames.rows.filter((f) => f.label === r.label);
    assert.equal(r.trials, stats.runs, r.label);
    assert.equal(matches.length, stats.runs, r.label);
    const scene = r.label.split('/')[0];
    const sizes = new Set<string>();
    for (let i = 1; i <= stats.runs; i++) {
      const name = tag + '-' + scene + '-' + i;
      const f = matches.find((f) => f.name === name);
      assert(f, name);
      runs.add(name);
      for (const size of Object.keys((f.trace ? f.world : f.sizes) ?? {})) sizes.add(size);
    }
    assert(sizes.size, r.label);
    const world = [...sizes].sort((a, b) => parseInt(a) - parseInt(b));
    if (!stats.adaptive) assert.deepEqual(world, [native]);
    const span = world.length === 1 ? world[0] : world[0] + ' – ' + world.at(-1);
    intervals.push([
      esc(r.label),
      r.fps.toFixed(2),
      r.minFPS + ' – ' + r.maxFPS,
      r.low1.toFixed(2),
      r.median,
      r.p95,
      r.p99,
      r.over50,
      esc(span),
    ]);
    costs.push([
      esc(r.label),
      r.cpu.toFixed(2),
      r.cpu95,
      Math.round(r.draws),
      (r.triangles / 1e6).toFixed(2),
      r.live,
      r.drawn,
      Math.round(r.heapMB),
      Math.round(r.backingMB),
      Math.round(r.vramMB),
    ]);
  }
  const sources = [...runs].map((name) => {
    const run = raw<{ build: string; status: number }>(dir + name + '.json');
    assert.equal(run.build, frames.build, name);
    assert.equal(run.status, 0, name);
    return href(name, name + '/benchmark.json') + ' ' + href('Run', dir + name + '.json');
  });
  const sustained = frames.sustained.map((s) => [
    esc(s.name),
    s.seconds,
    s.fps,
    s.firstThird,
    s.lastThird,
    s.low1,
    s.p95,
    s.p99,
    s.over50,
  ]);
  return `<details><summary>${esc(tag)} · ${esc(frames.kind)} · ${native} · ${esc(stats.query || (stats.classic ? 'Classic' : 'build defaults'))} · ${stats.runs} run(s) per case</summary>
  <p>${esc(frames.rig)} · bundle ${esc(frames.build.slice(0, 12))} · ${frames.tracedFrames ? frames.tracedFrames.toLocaleString('en-US') + ' checked intervals' : 'archived summary only, no interval trace'}</p>
  ${occupancy}
  ${table(['Case', 'FPS', 'FPS range', '1% low', 'p50 ms', 'p95', 'p99', '>50 ms', 'World pixels'], intervals)}
  ${table(['Case', 'CPU ms', 'CPU p95', 'Draws', 'M tris', 'Live', 'Bodies', 'Heap MiB', 'Backing', 'GPU MiB'], costs)}
  ${sustained.length ? '<h4>Sustained sessions</h4>' + table(['Run', 'Seconds', 'FPS', 'First ⅓', 'Last ⅓', '1% low', 'p95 ms', 'p99', '>50 ms'], sustained) : ''}
  <p>${href('Per-trial statistics', dir + 'summary.json')} · ${href('Interval statistics, resolutions and host samples', dir + 'frames.json')}</p>
  <details><summary>Raw captures and settings</summary><p>${sources.join('<br>')}</p></details></details>`;
}

export function trialTables(list: string) {
  const tags = list.split(',');
  assert(
    tags.every((t) => /^[\w-]+$/.test(t)) && new Set(tags).size === tags.length,
    'Supply unique review:frames tags',
  );
  return `<h3>Production trials by resolution and settings</h3>
  <p>Each row gives the median across independent trials. FPS range spans all trials. The 1% low uses the average duration of the slowest 1% of frames. World pixels cover all measured resolutions, including brief adaptive changes. The HUD stays native.</p>
  <p>Party and skirmish measure one renderer with four connected players. Stress and Joint run four renderers on this computer. The other cases run one client. CPU combines PlayCanvas update and rendering. GPU MiB estimates the peak texture and buffer footprint. Live counts active infected and Bodies includes additional rendered rigs such as falls. Both counts are medians. In-window GPU utilisation covers the entire machine. Raw GPU query durations in the captures can include driver queueing. Use the paired measurements for individual pass costs.</p>
  ${tags.map(section).join('')}`;
}
