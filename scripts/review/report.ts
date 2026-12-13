import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import type { Sample } from '../live-benchmark';
import {
  href,
  raw,
  root,
  asset,
  table,
  escapeText as esc,
  type Recording,
  type TableRow,
} from './files';
import { races, takes } from './catalogue';
import { commands, invocation } from './plan';

type Match = {
  frames: number;
  exact: number;
  different: number;
  largerThanOne: number;
  peak: number;
  pixels: number;
  changedPresentation: number;
};
type Bench = {
  startup: {
    presentation: string;
    readyMs: number;
    playMs: number;
    requestedBytes: number;
    screen: number[];
    renderer: string;
  };
  samples: Sample[];
  final: { vram: { tex: number; vb: number; ib: number }; heap: number };
};
const count = (n: number) => n.toLocaleString('en-US');
export function report(movies: Map<string, Recording>, proof: string, preview: boolean) {
  const scope = raw<{ total: Match; chapters: Record<string, Match> }>(proof);
  const m = scope.total;

  const mb = (bytes: number) => (bytes / 1048576).toFixed(1);
  assert(m.changedPresentation === m.frames && m.frames === 206 && m.peak <= 2);
  let html = `<div><div class="caps">Desktop / WebGL2</div>
 <h1>Measurement notes</h1>
 <p>These are in-engine images and recorded browser sessions on one Apple M3 Pro. The chapter sweep uses a frozen camera. The paired films run against the simulation in real time. All review files are local.</p>
 <h2>Original presentation</h2>
 <p>All <strong>${m.frames} cameras</strong> matched in position, yaw, pitch, field of view, output size and quest step. Each repeated capture matched its first image. Sharp reproduced ${m.exact} PNGs byte for byte. Only ${count(m.different)} of ${count(m.pixels)} pixels changed. Of those, ${m.largerThanOne} differed by more than one code value. The largest difference was ${m.peak} out of 255 per channel. ${href('Comparison data', proof)}</p>
 ${table(
   ['Map', 'Cameras', 'Exact PNGs', 'Changed pixels', 'Max Δ'],
   Object.entries(scope.chapters).map(([id, r]) => [id, r.frames, r.exact, r.different, r.peak]),
 )}
 <p>All 49 Classic models in the guide matched the checkpoint. The original guide needed missing labels and base pose lists added to a temporary copy to display the later enemy types. The geometry, rendering and game in the checkpoint are unchanged. ${href('Model hashes', 'gallery-final/gallery.json')}</p>`;
  if (!preview) {
    const traffic: TableRow[] = [],
      times: TableRow[] = [],
      travel: TableRow[] = [];
    for (const [dir, width, opts] of races) {
      const path = dir + '/benchmark.json';
      const b = raw<Bench>(path),
        s = b.startup;
      const label =
        s.presentation === 'checkpoint'
          ? 'c2d169c'
          : s.presentation === 'classic'
            ? 'Sharp'
            : 'Realistic';
      assert.deepEqual(s.screen, [width, (width * 9) / 16]);
      const id = href(label + ' · ' + s.screen[1] + 'p', path);
      const road = opts.includes('--travel');
      if (!road) {
        const { vb, ib, tex } = b.final.vram;
        traffic.push([
          id,
          s.readyMs.toFixed(0),
          s.playMs.toFixed(0),
          mb(s.requestedBytes),
          mb(b.final.heap),
          mb(tex),
          mb(vb + ib),
        ]);
      }
      for (const r of b.samples) {
        const d = r.data;
        if (!road && r.name === 'surge') assert(d.bodies.peak >= 72);
        const dst = road ? travel : times;
        dst.push([
          id,
          r.name,
          r.frames,
          r.fps.toFixed(2),
          d.interval.p95.toFixed(1),
          r.over50,
          d.cpu.mean.toFixed(2),
          Math.round(d.draws.mean),
          d.bodies.peak,
          r.events.zdie ?? 0,
        ]);
      }
    }
    const columns = [
      'Run',
      'Phase',
      'Frames',
      'FPS',
      'p95 ms',
      '>50 ms',
      'CPU ms',
      'Draws',
      'Peak bodies',
      'Kills',
    ];
    html += `<h2>Coast Road</h2>
   <p>Release builds in Chromium on ANGLE Metal, one client at a time. The original build came from c2d169c. Local server with a calm director and player damage disabled. The driver jumps to the weighbridge step, walks, spawns a wave of 96 infected through the server and fires in the live room. Camera motions and individual kills vary between runs. The desktop presents at about 60 Hz.</p>
   ${table(columns, times)}
   <p>p95 is the 95th percentile frame interval. CPU is mean PlayCanvas update plus render time. Draws are mean calls per frame. Peak bodies counts the infected submitted to the horde renderer. The game’s GPU counters can sum overlapping passes. See the raw logs for those sums.</p>
   <h3>Loading and memory</h3>
   ${table(['Run', 'Menu ms', 'Enter ms', 'Traffic MiB', 'Heap MiB', 'Textures MiB', 'Buffers MiB'], traffic)}
   <p>Menu measures navigation to lobby readiness. Enter measures Play to the first gameplay frame. Traffic is the sum of same-origin Resource Timing transfer sizes at startup on loopback. The end-of-run JS heap fluctuates with garbage collection. Textures and vertex plus index buffers are PlayCanvas allocation estimates. These values do not represent the full process footprint.</p>
   <h3>Running to the tolls and back</h3>
   ${table(columns, travel)}
   <p>This separate test includes sustained movement, a zoom transition, a half-turn and retracing the route. It exercises scenery visibility and resource reuse.</p>`;
  }
  const mixes: TableRow[] = [];
  for (const { key, title } of takes) {
    const m = movies.get(key);
    if (!m) continue;
    for (const r of m.results) {
      const { held, ms95 } = r.stats;
      const { missing, checked } = r.summary;
      mixes.push([
        href(title, key + '/recording.json'),
        r.name === 'classic' ? 'Sharp' : 'Realistic',
        m.frames,
        held,
        ms95.toFixed(1),
        count(checked),
        missing,
        r.encoded?.integrated ?? '–',
        r.encoded?.truePeak ?? '–',
      ]);
    }
  }
  html += `<h2>Cooperative recordings</h2>
 <p>Two clients, two perspectives, one clock. Each 30 fps output frame takes the closest available browser frame. A hold repeats an image when a new one is unavailable. Δt is the 95th percentile distance in ms from the requested timestamp. Web Audio output is tapped directly into a stereo file and checked with an independent counter. Loudness and true peak refer to the encoded audio. The untrimmed WAVs include a short lead and tail.</p>
 ${table(['Take', 'Camera', 'Frames', 'Holds', 'Δt', 'Samples checked', 'Missing', 'LUFS', 'dBTP'], mixes)}
 <p>The opening uses the normal director. Revives, the fuel route, weighbridge and tunnel use development controls to isolate the events. These include step jumps, supplied gear, fixed starting positions, scripted input, spawning infected, selective invulnerability or a calm director. Combat, objectives and transitions still run through the local multiplayer server. The fuel route has four players and records two of them.</p>`;
  if (!preview) html += validation();
  return (
    html +
    `<h2>Where the difference shows</h2>
 <p>Faces, fingers and cloth hold up better at gameplay distances than in the portrait studio. Parts of the city still expose the original grid and repeated building shapes. Reflections depend on visible screen content, and shadow detail is finite. The game retains intentional fantasy encounters, character names, jokes and timings. The audio is entirely synthesised. Measurements cannot establish how convincing it sounds to a listener.</p>
 <p>Desktop only. The tests cover local clients on one machine. Internet conditions and other graphics cards can change the result.</p></div>`
  );
}
function validation() {
  let html = '<h2>Verification</h2>';
  const read = (s: string) => readFileSync(join(root, asset(s)), 'utf8');
  const logs: string[] = [];
  for (const section of ['check', 'visibility', 'settings', 'team', 'platforms', 'graphics']) {
    const dir = 'runs/' + section;
    for (const [name, entry] of commands(section)) {
      const run = raw<{ code: number | null; command: string; seconds: number; name: string }>(
        dir + '/' + name + '.json',
      );
      assert.equal(run.name, name);
      assert.equal(run.command, ['npm', ...invocation(entry)].join(' '));
      assert.equal(run.code, 0, run.command);
      logs.push(
        '<li>' + href(run.name, dir + '/' + run.name + '.txt') + ' · ' + run.seconds + 's</li>',
      );
    }
  }
  const rows: TableRow[] = [];
  for (const id of ['classic', 'realistic']) {
    const txt = read('runs/visibility/' + id + '.txt');
    const stats = [...txt.matchAll(/(\d+) eyes,.*? (\d+) rays .*?, (\d+) in sight/g)];
    assert.equal(stats.length, 8);
    const sum = (i: number) => stats.reduce((t, a) => t + Number(a[i]), 0);
    assert.equal(sum(3), 0);
    rows.push([id, stats.length, count(sum(1)), count(sum(2)), sum(3)]);
  }
  html += `<p>These visibility tests cast rays towards surfaces that the baked tables excluded. The measurements cover all eight maps and sample a finite set of positions.</p>${table(['Presentation', 'Maps', 'Eyes', 'Rays', 'Visible misses'], rows)}`;
  const records = [
    ['squad-check', 'Four presets', 'party'],
    ['nightfall', 'Campaign 1', 'party'],
    ['sunrise', 'Campaign 2', 'party'],
    ['diesel', 'Delivery', 'party'],
    ['choose', 'Graphics', 'quality'],
    ['choose-zh', '繁體中文', 'quality'],
    ['quota-zh', 'Storage full', 'quality'],
    ['denied', 'Storage denied', 'quality'],
    ['context-real', 'WebGL loss', 'restore'],
    ['context-classic', 'Classic context', 'restore'],
    ['context-blocked', 'Workers disabled', 'restore'],
    ['cycle-c', 'Sharp host', 'shots'],
    ['cycle-r', 'Realistic host', 'shots'],
    ['firefox-final', 'Firefox', 'browser'],
    ['webkit-final', 'WebKit', 'browser'],
    ['reader', 'Desktop sizes', 'shots'],
    ['reader-zh', 'Desktop 繁體', 'shots'],
  ];
  html += `<p>The campaign drivers advance to late steps in each chapter, then walk, wait for the last player, verify results and follow the room into the next map. The first chapter and selected objectives have additional coverage. These runs do not constitute uninterrupted full-length playthroughs.</p>
  <ul>${records.map(([dir, label, name]) => '<li>' + href(esc(label), dir + '/' + name + '.json') + '</li>').join('')}</ul>
  <h3>Command logs · ${logs.length} passed</h3><ul>${logs.join('')}</ul>`;
  if (existsSync(join(root, 'README.md')))
    html += '<p>' + href('Release notes', 'README.md') + '</p>';
  return html;
}
