import { checkpoint } from '../checkpoint';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import type { Sample } from '../live-benchmark';
import type { Visit } from '../revisit';
import type { statusReview } from '../status-review';
import type { ViewportReading } from '../viewport';
import type { decodeTakes } from './decoded';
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
import { passageData } from './live';
import { races, takes, spreads } from './catalogue';
import { commands, invocation, modes } from './plan';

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
    samples: number;
    screen: number[];
    renderer: string;
  };
  samples: Sample[];
  final: { vram: { tex: number; vb: number; ib: number }; heap: number };
};
const count = (n: number) => n.toLocaleString('en-US');
export function report(
  movies: Map<string, Recording>,
  proof: string,
  preview: boolean,
  startScreens: string,
  trials: string,
) {
  const scope = raw<{ total: Match; chapters: Record<string, Match> }>(proof);
  const m = scope.total;
  const historicProof = 'realistic-final/comparison.json';
  const old = raw<{ total: Match }>(historicProof).total;
  assert(old.frames === m.frames && old.pixels === m.pixels);
  const paint = preview ? undefined : raw<{ total: Match }>('paint-sharp/comparison.json').total;
  if (paint) assert(paint.frames === m.frames && paint.peak <= 2);

  const mb = (bytes: number) => (bytes / 1048576).toFixed(1);
  assert(m.changedPresentation === m.frames && m.frames === 206);
  const guide = raw<{
    entries: { key: string }[];
    original: Record<string, string>;
    classic: Record<string, string>;
  }>('gallery-final/gallery.json');
  assert(guide.entries.length >= 49);
  for (const entry of guide.entries)
    assert.equal(guide.original[entry.key], guide.classic[entry.key]);
  const renderer = preview
    ? ''
    : ' The production browser reported ' +
      esc(raw<Bench>('real1080/benchmark.json').startup.renderer) +
      '.';
  let html = `<div><div class="caps">Desktop / WebGL2</div>
 <h1>Measurement notes</h1>
 <p>The in-engine images and browser recordings come from local sessions.${renderer} The chapter sweep uses a frozen camera. The paired films run against the simulation in real time. All review files are local.</p>
 ${preview ? '' : `<p>${href('Integration report', 'realism-integration.md')} · ${href('M1 measurements', 'realism-measurements.md')} · ${href('Integration log', 'realism-integration-log.md')} · ${href('Development guide', 'realism-sync.md')}</p>`}
 <div class="contents" role="group" aria-label="Report sections">
  <a href="#report-match">Camera matches</a>
  ${preview ? '' : '<a href="#report-speed">Performance</a>'}
  <a href="#report-film">Recordings</a>
  ${preview ? '' : '<a href="#report-room">Verification</a><a href="#report-sound">Audio</a><a href="#report-tests">Run logs</a>'}
  <a href="#report-limits">Limitations</a>
 </div>
 <h2 id="report-match">Original presentation</h2>
 <p>The original Classic renderer is the local checkpoint with four independently applied geometry corrections. The ${href('first sweep', historicProof)} retains its old item models, including a battery in place of the coupling pin. In that comparison, ${old.exact} images matched Classic exactly, ${count(old.different)} pixels differed and the largest change was ${old.peak} per channel. Each changed reference image is available under Before supply art.</p>
 <p>The table uses a second sweep with the reviewed token, valve and pin applied separately to that renderer. All <strong>${m.frames} cameras</strong> matched in position, yaw, pitch, field of view, output size and quest step. Each repeated capture matched its first image. Classic reproduced ${m.exact} PNGs byte for byte. A total of ${count(m.different)} of ${count(m.pixels)} pixels changed. Of those, ${m.largerThanOne} differed by more than one code value. The largest difference was ${m.peak} out of 255 per channel. Each PNG link pairs one original view on the left with Realism on the right. ${href('Comparison data', proof)}</p>
 ${table(
   ['Map', 'Cameras', 'Exact PNGs', 'Changed pixels', 'Max Δ', 'Pair'],
   Object.entries(scope.chapters).map(([id, r]) => {
     const key = spreads.find((s) => s.startsWith(id + '-'));
     assert(key);
     return [
       `<a href="#${key}">${esc(id)}</a>`,
       r.frames,
       r.exact,
       r.different,
       r.peak,
       href('PNG', 'matched/' + key + '.png'),
     ];
   }),
 )}
 ${
   preview
     ? ''
     : `<h3>Paint timing control</h3>
 <p>The comparison uses a temporary copy of the Classic checkpoint with the same coach jamb, truss, lantern, bevel and item art corrections as the unified client. The original ground painter pauses after roughly 1.5 ms of work and resumes on a later frame. Browser rasterisation can vary at these boundaries. A separate sweep holds the clock steady within each animation frame in both level viewers. This leaves the canvas drawing commands, image dimensions and camera poses intact. The controlled sweep matched ${paint?.exact} of ${paint?.frames} PNGs byte for byte. ${count(paint?.different ?? 0)} pixels differed, by at most ${paint?.peak} out of 255 per channel. The table above keeps the observations from normal timing. No clock intervention was used for gameplay, timing or recordings.</p>
 <p>Compare the ${href('checkpoint hashes', 'paint-reference/shots.json')} and ${href('Classic hashes', 'paint-sharp/shots.json')}. The ${href('second pixel check', 'paint-sharp/comparison.json')} lists every view. Where the control differs from either normal capture, the campaign view links it under Paint control. Control A (checkpoint) and B (Classic) show any remaining difference.</p>`
 }
 <p>All ${guide.entries.length} Classic models in the guide matched the checkpoint. For the comparison we supplied fallback labels and base pose lists for missing entries in a temporary copy of the checkpoint guide. The geometry, rendering and game in the checkpoint are unchanged. ${href('Model hashes', 'gallery-final/gallery.json')}</p>`;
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
          ? checkpoint.slice(0, 7)
          : s.presentation === 'classic'
            ? 'Classic'
            : 'Realism';
      assert.deepEqual(s.screen, [width, (width * 9) / 16]);
      const aaOff = opts.includes('aa=0');
      if (aaOff) assert.equal(s.samples, 1);
      if (opts.includes('aa=1')) assert(s.samples > 1);
      const suffix = aaOff ? ' · AA off' : opts.includes('aa=1') ? ' · AA repeat' : '';
      const id = href(label + ' · ' + s.screen[1] + 'p' + suffix, path);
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
    const workload = ['original1080', 'sharp1080', 'real1080'].map((folder, i) => {
      const label = ['Checkpoint', 'Classic', 'Realism'][i];
      const trial = raw<Record<string, { sha: string }>>(folder + '/shots.json');
      const still = folder + '/contact-rain.png';
      asset(still, trial['contact-rain'].sha);
      return href(label, still);
    });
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
    html += `<h2 id="report-speed">Performance</h2>${trials}<h3>Coast Road performance</h3>
   <p>Release builds in Chromium on ANGLE Metal, one client at a time. The reference build came from ${checkpoint.slice(0, 7)}. Local server with a calm director and player damage disabled. The driver jumps to the weighbridge step, walks, spawns a wave of 96 infected through the server and fires in the live room. Camera motions and individual kills vary between runs. The desktop presents at about 60 Hz. Two additional 1440p runs compare disabling Smooth edges (AA off) with enabling it again (AA repeat).</p>
   <p>Combat at 1080p from separate live runs · ${workload.join(' · ')}</p>
   ${table(columns, times)}
   <p>p95 is the 95th percentile frame interval. CPU is mean PlayCanvas update plus render time. Draws are mean calls per frame. Peak bodies counts the infected submitted to the horde renderer. The game’s GPU counters can sum overlapping passes. See the raw logs for those sums.</p>
   <h3>Loading and memory</h3>
   ${table(['Run', 'Menu ms', 'Enter ms', 'Traffic MiB', 'Heap MiB', 'Textures MiB', 'Buffers MiB'], traffic)}
   <p>Menu measures navigation to lobby readiness. Enter measures Play to the first gameplay frame. Traffic is the sum of same-origin Resource Timing transfer sizes at startup on loopback. The end-of-run JS heap fluctuates with garbage collection. Textures and vertex plus index buffers are PlayCanvas allocation estimates. These values do not represent the full process footprint.</p>
   <h3>Running to the tolls and back</h3>
   ${table(columns, travel)}
   <p>This separate test includes sustained movement, a zoom transition, a half-turn and retracing the route. It exercises scenery visibility and resource reuse.</p>
   ${startScreens}`;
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
        r.name === 'classic' ? 'Classic' : 'Realism',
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
  html += `<h2 id="report-film">Cooperative recordings</h2>
 <p>Two clients, two perspectives, one clock. Each 30 fps output frame takes the closest available browser frame. A hold repeats an image when a new one is unavailable. Δt is the 95th percentile distance in ms from the requested timestamp. Web Audio output is tapped directly into a stereo file and checked with an independent counter. Loudness and true peak refer to the encoded audio. The untrimmed WAVs include a short lead and tail.</p>
 ${table(['Take', 'Camera', 'Frames', 'Holds', 'Δt', 'Samples checked', 'Missing', 'LUFS', 'dBTP'], mixes)}
 <p>The opening uses the normal director. Revives, the fuel route, weighbridge and tunnel use development controls to isolate the events. These include step jumps, supplied gear, fixed starting positions, scripted input, spawning infected, selective invulnerability or a calm director. Combat, objectives and transitions still run through the local multiplayer server. The fuel route has four players and records two of them.</p>`;
  if (!preview) {
    html += `<p><a href="#film-one-minute">Watch the one-minute cut</a> · ${href('Paired MP4', 'one-minute.mp4')} · ${href('Edit points', 'one-minute.json')}. Seven excerpts from the six takes, with short fades to prevent clicks at the audio edits. The paired file carries both stereo mixes.</p>`;
    const decoded = raw<ReturnType<typeof decodeTakes>>('decoded.json');
    assert.deepEqual(
      decoded.map((d) => d.key),
      takes.map((t) => t.key),
    );
    for (const d of decoded) {
      const take = movies.get(d.key);
      assert(take && take.frames === d.frames && take.fps === d.fps);
      asset(d.key + '/together.mp4', d.sha);
      assert.deepEqual(
        d.views.map((v) => v.name),
        ['classic', 'realistic'],
      );
      for (const v of d.views) {
        assert(v.maxMean < 4);
        asset(d.key + '/' + v.name + '.mp4', v.sha);
      }
    }
    const worst = Math.max(...decoded.flatMap((d) => d.views.map((v) => v.maxMean)));
    const total = decoded.reduce((sum, d) => sum + d.frames, 0);
    html += `<h3>Checking the final MP4 files</h3><p>FFmpeg decoded every frame from all ${decoded.length * 3} files. At each of ${count(total)} timestamps the verifier compared each side of the paired video with its individual encode, using an 80 × 45 brightness image. The largest mean absolute difference in any one comparison was ${worst.toFixed(3)} out of 255. This measures consistency through the second encode. It does not measure the delay of the original screen capture.</p>
    <p>The two stereo tracks in each paired video decoded to the same signed 16-bit samples as the corresponding individual tracks. The first track is Realism and the second is Classic. ${href('File hashes and frame comparisons', 'decoded.json')}</p>`;
    html += validation();
  }
  return (
    html +
    `<h2 id="report-limits">Remaining limitations</h2>
 <p>Faces, fingers and cloth hold up better at gameplay distances than in the portrait studio. Parts of the city still expose the original grid and repeated building shapes. Reflections depend on visible screen content, and shadow detail is finite. The game retains intentional fantasy encounters, character names, jokes and timings. The audio is entirely synthesised. Measurements cannot establish how convincing it sounds to a listener.</p>
 <p>Desktop only. The tests cover local clients on one machine. Internet conditions and other graphics cards can change the result.</p><a href="#report">↑ Report overview</a></div>`
  );
}
function validation() {
  let html = '<h2 id="report-room">Verification</h2>';
  const read = (s: string) => readFileSync(join(root, asset(s)), 'utf8');
  const groupNames: Record<string, string> = {
    check: 'Core regression tests',
    visibility: 'Visibility tables',
    maps: 'Campaign cameras',
    cast: 'Character and asset galleries',
    interface: 'Interface and accessibility',
    films: 'Gameplay recordings',
    masters: 'Audio capture',
    performance: 'Performance trials',
    team: 'Multiplayer sessions',
    passage: 'Last Stop from start to finish',
    compatibility: 'Checkpoint interoperability',
    settings: 'Settings and recovery',
    platforms: 'Other desktop engines',
    graphics: 'Graphics checks',
  };
  let total = 0;
  const logs: string[] = [];
  for (const section of modes) {
    const entries: string[] = [];
    const dir = 'runs/' + section;
    for (const [name, entry] of commands(section)) {
      const run = raw<{ code: number | null; command: string; seconds: number; name: string }>(
        dir + '/' + name + '.json',
      );
      assert.equal(run.name, name);
      assert.equal(run.command, ['npm', ...invocation(entry)].join(' '));
      assert.equal(run.code, 0, run.command);
      entries.push(
        '<li>' + href(run.name, dir + '/' + run.name + '.txt') + ' · ' + run.seconds + 's</li>',
      );
    }
    total += entries.length;
    logs.push(
      `<details data-suite="${esc(section)}"><summary>${esc(groupNames[section] ?? section)} <span>${entries.length} passed</span></summary><ul>${entries.join('')}</ul></details>`,
    );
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
  const levels = read('runs/maps/levels.txt');
  const maps = [
    ...levels.matchAll(
      /^(\w+) identical (\d+) cells (\d+) props (\d+) steps (\d+) doors next (\d+)$/gm,
    ),
  ];
  assert.equal(maps.length, 9);
  const totalOf = (index: number) => count(maps.reduce((sum, r) => sum + Number(r[index]), 0));
  html += `<h3>Simulation data against ${checkpoint.slice(0, 7)}</h3>
  <p>The test builds the original and current levels independently. Each instance matched its original definition, navigation graph, collision columns, doors, ramps and chapter transition. The eight maps and Testing Room together contain ${totalOf(2)} grid cells, ${totalOf(3)} props, ${totalOf(4)} objective steps and ${totalOf(5)} doors. This compares initial map data. The live room tests below exercise changing state. ${href('Map comparison', 'runs/maps/levels.txt')}</p>`;
  const { run, finish, steps } = passageData();
  const clients = raw<
    {
      critical: unknown[][];
      sound: string;
      shots: number;
      kills: number;
      sent: Record<string, number>;
    }[]
  >('last-stop/observations.json');
  assert.equal(clients.length, 2);
  for (const c of clients) {
    assert.deepEqual(c.critical, run.events);
    assert.equal(c.shots, run.shots);
    assert.equal(c.kills, run.kills);
    assert.equal(c.sound, 'running');
    assert(!Object.keys(c.sent).some((key) => key.startsWith('dbg') && key !== 'dbgf'));
  }
  html += `<h3>Last Stop from spawn to exit</h3>
  <p>Classic and Realism completed all ${steps.length} objectives together in ${Math.floor(run.seconds / 60)} min ${run.seconds % 60} s, through three checkpoints, four fuses and three timed holds. The run moves from the laundromat through the Midnight Snacker encounter into chapter two using ordinary movement and interaction controls. Both clients received the same ordered sequence of ${count(run.events.length)} tracked events including ${count(run.shots)} shots and ${count(run.kills)} defeats.</p>
  <p>For route coverage both players have protected health and random spawns are quiet on traversals. The AI director runs during holds. Stills show both views at each milestone and can be a few frames apart. Travel measures horizontal distance.</p>
  ${table(
    ['Player', 'View', 'Distance', 'Snapshots', 'Peak infected', 'Result'],
    finish.map((s, i) => [
      i ? 'Ren' : 'Mara',
      i ? 'Realism' : 'Classic',
      count(Math.round(s.distance)) + ' m',
      count(s.snaps),
      s.peak,
      esc(s.status),
    ]),
  )}
  <p><a href="#last-stop-leg-entry">View the journey</a> · ${href('Event log', 'last-stop/passage.json')} · ${href('Both client logs', 'last-stop/observations.json')} · ${href('Route samples', 'last-stop/travel.json')}</p>
  <h3>Compatibility with the original checkpoint</h3>
  <p>A production build from ${checkpoint.slice(0, 7)} hosted a guest using Realism in the same Testing Room. They shared combat, grouped shove, a down and a revive. The guest used the standard invitation and switched graphics six times. The host kept receiving snapshots and the guest kept one socket and player ID through each series of changes. Separate reloads tested whether the guest could still rejoin through the same invitation.</p>
  <p><a href="#previous-aid">View the revive</a> · <a href="#previous-to-sharp-live">View the live change</a> · ${href('Connection log', 'previous/continuity.json')}</p>`;
  const room = raw<{
    entry: {
      room: string;
      name: string;
      quality: string;
      style: string;
      screen: number[];
      team: { joints: number }[];
      sockets: number;
      gl: number;
      audio: number;
    }[];
    panels: { lang: string; visible: number; health: number[]; snaps: number }[];
    revive: { hp: number[] };
  }>('capacity/party.json');
  const grades: Record<string, string> = {
    '0.75': 'Fastest',
    '1': 'Fast',
    '1.25': 'Balanced',
    '2': 'Sharp',
  };
  html += `<h3>One full room</h3><p>The eight browser profiles below joined ${esc(room.entry[0].room)} from the same desktop. They joined one at a time. Already connected clients continued receiving updates while the next client loaded. All eight cameras resumed drawing before the first roster check. Each registered one game WebGL context, one audio context and one live socket. Each saw seven other survivors and reported the same ${room.revive.hp[0]} health after the revival. The table shows the internal render size at 1.5 device pixels per CSS pixel. The links open four shared moments from that player’s camera.</p>
  ${table(
    ['Player', 'Preset', 'Language', 'Picture', 'Remote rigs', 'Snapshots'],
    room.entry.map((r, i) => {
      const q = room.panels[i];
      assert.deepEqual([r.sockets, r.gl, r.audio, ...q.health], [1, 1, 1, 1, 0]);
      assert.equal(q.visible, 7);
      assert((r.style === 'classic' || r.style === 'realistic') && grades[r.quality]);
      assert(r.team.every((t) => (r.style === 'realistic' ? t.joints >= 16 : t.joints === 0)));
      return [
        `<a href="#capacity-${r.name.toLowerCase()}">${esc(r.name)}</a>`,
        (r.style === 'realistic' ? 'Realism · ' : 'Classic · ') + grades[r.quality],
        esc(q.lang),
        r.screen.join(' × '),
        r.team.length + ' × ' + (r.style === 'realistic' ? 'Realism' : 'Classic'),
        count(q.snaps),
      ];
    }),
  )}`;
  const records = [
    ['squad-check', 'Mixed squad', 'party'],
    ['squad-classic', 'Classic squad', 'party'],
    ['squad-realism', 'Realism squad', 'party'],
    ['squad-enemies-qa', 'Infected roster', 'party'],
    ['rescue', 'Player rescue', 'party'],
    ['wipe', 'Checkpoint restart', 'party'],
    ['capacity', 'Eight players', 'party'],
    ['nightfall', 'Campaign 1', 'party'],
    ['sunrise', 'Campaign 2', 'party'],
    ['diesel', 'Delivery', 'party'],
    ['quality-classic-en', 'Live Classic settings', 'live-quality'],
    ['quality-realism-en', 'Live Realism settings', 'live-quality'],
    ['quality-classic-zh-hant', '經典畫面設定', 'live-quality'],
    ['quality-realism-zh-hant', '寫實畫面設定', 'live-quality'],
    ['rays-en', 'SSR and custom steps', 'reflections'],
    ['rays-zh-hant', '螢幕空間反射', 'reflections'],
    ['wet-interior', 'Six SSR choices on one frame', 'benchmark'],
    ['floor-apron', 'Knockdown and ground texture uploads', 'ground'],
    ['roundtrip-classic', 'Repeated changes from Classic', 'switches'],
    ['roundtrip-realism', 'Repeated changes from Realism', 'switches'],
    ['switch-battle', 'Live changes in combat, revival, split switches and boss', 'party'],
    ['switch-hazards', 'Live changes during attacks', 'party'],
    ['switch-checkpoint', 'Live changes during a checkpoint restart', 'party'],
    ['switch-chapter', 'Live changes through a chapter boundary', 'party'],
    ['switch-rescue', 'Live changes during spectator mode and rescue', 'party'],
    ['switch-freight', 'Live changes during a delivery', 'party'],
    ['switch-convoy', 'Live changes during an escort', 'party'],
    ['choose', 'Graphics', 'quality'],
    ['choose-zh', '繁體中文', 'quality'],
    ['quota-zh', 'Storage full', 'quality'],
    ['denied', 'Storage denied', 'quality'],
    ['context-real', 'WebGL loss', 'restore'],
    ['context-classic', 'Classic context', 'restore'],
    ['context-blocked', 'Workers disabled', 'restore'],
    ['cycle-c', 'Classic host', 'shots'],
    ['cycle-r', 'Realism host', 'shots'],
    ['firefox-final', 'Firefox', 'browser'],
    ['webkit-final', 'WebKit', 'browser'],
    ['reader', 'Desktop sizes', 'shots'],
    ['reader-zh', 'Desktop 繁體', 'shots'],
  ];
  html += `<h3>Campaigns and browsers</h3><p>The four-client campaign drivers advance to late steps in each chapter, then walk, wait for the last player, verify results and follow the room into the next map. The first chapter and selected objectives have additional coverage. These runs do not constitute uninterrupted full-length playthroughs.</p>
  <ul>${records.map(([dir, label, name]) => '<li>' + href(esc(label), dir + '/' + name + '.json') + '</li>').join('')}</ul>
  `;
  const desktop: TableRow[] = [];
  for (const [dir, engine] of [
    ['firefox-final', 'Firefox'],
    ['webkit-final', 'WebKit'],
  ]) {
    const rows = raw<
      {
        mode: string;
        screen: number[];
        audio: string;
        linked: number;
        movement: number;
        shots: number;
        workers: string[];
        snaps: number;
        worlds: number;
        backgroundFrames?: number;
        styles: string[];
      }[]
    >(dir + '/browser.json');
    assert.deepEqual(
      rows.map((r) => r.mode),
      ['classic', 'realistic'],
    );
    for (const r of rows) {
      const classic = r.mode === 'classic';
      assert(
        r.audio === 'running' && r.worlds === 1 && r.shots > 0 && r.movement > 1 && r.linked > 0,
      );
      assert.deepEqual(r.styles, [r.mode]);
      if (classic) assert.equal(r.workers.length, 0);
      desktop.push([
        engine,
        r.backgroundFrames ? 'Hidden · ' + r.backgroundFrames + ' timed updates' : 'Browser',
        href(classic ? 'Classic' : 'Realism', dir + '/' + r.mode + '.png'),
        r.screen.join(' × '),
        r.linked,
        r.workers.length,
        r.snaps,
        r.movement.toFixed(2),
        r.shots,
        r.audio,
      ]);
    }
  }
  html += `<h3>Desktop engine checks</h3><p>Each client joined a private room, walked, encountered a walker and received its shot event. The PNGs show the WebGL canvas before firing. HTML overlays are absent. The counter in the corner is still warming up. When a hidden WebKit window receives no animation callbacks, a timer drives the normal PlayCanvas frame at wall time. Those rows check the canvas, network and audio only. These are compatibility checks. Use the separate performance section for frame times.</p>
   ${table(['Engine', 'Clock', 'Canvas', 'Size', 'GL programs', 'Workers', 'Snapshots', 'Walk m', 'Shots', 'Audio'], desktop)}`;
  const status: TableRow[] = [];
  for (const lang of ['en', 'zh-hant']) {
    const [classic, realism] = ['classic', 'realism'].map((mode) => {
      const dir = 'status-' + mode + '-' + lang;
      const sample = raw<Awaited<ReturnType<typeof statusReview>>>(dir + '/status.json');
      assert.deepEqual(sample.setup, {
        presentation: mode === 'classic' ? mode : 'realistic',
        lang,
      });
      assert.deepEqual(sample.check.order, ['Ren', 'Mara', 'Ivo']);
      assert.equal(Object.keys(sample.states).length, 12);
      status.push([
        href(mode === 'classic' ? 'Classic' : 'Realism', dir + '/status.json'),
        lang,
        ...['quiet-80', 'cabin', 'stock', 'switches', 'report'].map((id) =>
          href('View', dir + '/' + id + '-robin.png'),
        ),
      ]);
      // The Classic tick and open circle are text. Realism uses an SVG
      // mark or the empty state label. Compare the underlying words.
      for (const state of Object.values(sample.states))
        state.panels = state.panels.map((label) => label.replace(/^[✔○] /, ''));
      return { states: sample.states, board: sample.check.board, radio: sample.check.radio };
    });
    assert.deepEqual(classic, realism, 'Different signals for ' + lang);
  }
  html += `<h3>Objectives, radio and results</h3><p>Twelve controlled HUD states on a live room background, including the 80% noise warning and both switch positions. The runner checks labels, timers, radio playback and stable ranking with tied scores. See the four-player tests for the interactions themselves.</p>
  ${table(['Log', 'Language', 'Warning', 'Seated', 'Delivery', 'Switches', 'Results'], status)}`;
  const sizes: TableRow[] = [];
  for (const mode of ['classic', 'realism']) {
    const path = 'viewport-' + mode;
    const rows = raw<ViewportReading[]>(path + '/viewport.json');
    assert.equal(rows.length, 8);
    let peak = 0;
    for (const r of rows) {
      assert.equal(r.presentation, mode === 'classic' ? 'classic' : 'realistic');
      assert.deepEqual(r.world, r.canvas);
      assert.deepEqual(r.rect, r.view.slice(0, 2));
      assert.equal(r.player, rows[0].player);
      assert.equal(r.edge[2], 1);
      assert.equal(r.pin[2], 0);
      peak = Math.max(peak, Math.hypot(r.pin[0] - r.expected[0], r.pin[1] - r.expected[1]));
    }
    assert(peak < 0.51);
    sizes.push([
      href(mode === 'classic' ? 'Classic' : 'Realism', path + '/viewport.json'),
      rows.length,
      rows.at(-1)!.snaps - rows[0].snaps,
      peak.toFixed(3),
      ...[0, 2, 4, 5, 6, 7].map((i) =>
        href(rows[i].canvas.join(' × '), path + '/viewport-' + i + '-rain.png'),
      ),
    ]);
  }
  html += `<h3>Changing displays during play</h3><p>Each client stays in one room. The test changes the window, pixel density and scale cap, first aiming the waypoint off screen and then near the crosshair. Error is the largest distance from the camera projection in CSS pixels. Image links give the physical canvas size.</p>
  ${table(['Client log', 'Changes', 'Snapshots', 'Error px', 'Start', '1.5×', 'Wide', 'Portrait', '75%', 'Return'], sizes)}`;
  const trips: TableRow[] = [];
  for (const [dir, name] of [
    ['coast-sharp', 'Classic'],
    ['coast-real', 'Realism'],
    ['coast-whole', 'Realism · single material control'],
  ]) {
    const data = raw<Record<string, { pose: Visit; sha: string }>>(dir + '/shots.json');
    assert.equal(Object.keys(data).length, 5);
    for (let i = 1; i <= 5; i++) {
      const { pose: s, sha } = data['trip-' + i],
        r = s.resources;
      assert.equal(s.pass, i);
      assert(s.same && s.health[0] === 0 && s.health[1] === 1);
      assert.equal(s.presentation, dir === 'coast-sharp' ? 'classic' : 'realistic');
      assert.equal(s.horde.instances, s.horde.draws + s.horde.partitions);
      if (dir !== 'coast-real') assert.equal(s.horde.partitions, 0);
      const path = asset(dir + '/trip-' + i + '.png', sha);
      trips.push([
        href(name, dir + '/shots.json'),
        href('Trip ' + i, path),
        s.snaps,
        r.allocations.Texture,
        r.allocations.Buffer,
        s.horde.looks,
        s.horde.partitions,
        count(s.horde.resident),
        count(r.totals.resident - s.horde.resident),
      ]);
    }
  }
  html += `<h3>Repeated scenery and reconnects</h3>
  <p>Two tests disconnect and rejoin a guest five times with a Classic host and a Realism host. A separate test walks the same stretch of Coast Road five times in each presentation, turning around at each end. Two server walkers exercise the crowd shaders before the starting objective resets and clears their lane. Each return checks the player, graphics device, audio context and output bus. The snapshot count starts at join.</p>
  <p>The control repeats the Realism route without partitioning infected meshes by surface finish. Extra material passes share the original mesh and instancing buffer. Each pass covers a distinct range of triangles. Infected appearances can enter the mesh cache during ordinary play. The test counts unique buffers attached to those draws and tracks the remaining live buffers separately. The final columns show bytes in initialised vertex and index buffers. The measurements exclude internal driver memory.</p>
  ${table(['View', 'Image', 'Snapshots', 'Textures', 'GL buffers', 'Looks', 'Extra passes', 'Infected bytes', 'Other bytes'], trips)}`;
  // A normal checkout can build the reader without a separate source ZIP.
  // Include the clean-install exercise only when both traces are available.
  if (existsSync(join(root, 'locked/stability-sharp/shots.json'))) {
    const rows: TableRow[] = [];
    const range = (visits: Visit[], get: (v: Visit) => number) => {
      const counts = visits.map(get),
        lo = Math.min(...counts),
        hi = Math.max(...counts);
      return lo === hi ? count(lo) : count(lo) + '–' + count(hi);
    };
    for (const [mode, label] of [
      ['sharp', 'Classic'],
      ['real', 'Realism'],
    ]) {
      const dir = 'locked/stability-' + mode;
      const trip = raw<Record<string, { pose: Visit; sha: string }>>(dir + '/shots.json');
      const samples = Array.from({ length: 12 }, (_, i) => trip['trip-' + (i + 1)].pose);
      for (const [i, s] of samples.entries()) {
        assert.equal(s.pass, i + 1);
        assert.equal(s.presentation, mode === 'sharp' ? 'classic' : 'realistic');
        assert(s.same && s.health[0] === 0 && s.health[1] === 1);
      }
      const last = asset(dir + '/trip-12.png', trip['trip-12'].sha);
      rows.push([
        href(label, dir + '/shots.json'),
        href('Trip 12', last),
        count(samples[11].snaps),
        range(samples, (s) => s.resources.allocations.Texture),
        range(samples, (s) => s.resources.allocations.Program),
        range(samples, (s) => s.horde.looks),
        range(samples, (s) => s.resources.totals.resident - s.horde.resident),
      ]);
    }
    html += `<h3>Clean source extraction</h3>
     <p>In a separate installation using the committed lockfile, each client walked the route twelve times. Ranges cover all returns. Both sessions kept one running audio context and the same output, player and graphics device. These are additional local checks outside the main run log. ${href('Four-player room', 'locked/squad-check/party.json')} · ${href('Smoke and contracts', 'locked/runs/check/test.txt')} · ${href('Scenarios', 'locked/runs/check/test-scenarios.txt')}</p>
     ${table(['Build', 'Last return', 'Snapshots', 'Textures', 'GL programs', 'Looks', 'Other bytes'], rows)}`;
  }
  const inventory = raw<{ assets: unknown[] }>('asset-manifest.json');
  html +=
    '<p>' +
    href(
      'Procedural inventory · ' + count(inventory.assets.length) + ' entries',
      'asset-manifest.json',
    ) +
    '</p>';
  if (existsSync(join(root, 'sound-reference/master.json'))) {
    const sound: TableRow[] = [];
    for (const [name] of commands('masters')) {
      const { summary: s, takes } = raw<{
        summary: {
          duration: number;
          integrated: number;
          truePeak: number;
          checked: number;
          missing: number;
          clips: number;
        };
        takes: unknown[];
      }>(name + '/master.json');
      const id = name.slice(6);
      sound.push([
        `<a href="#listen-${id === 'original' ? 'reference' : id}">${id === 'original' ? 'Classic' : id === 'reference' ? 'Realism' : id}</a>`,
        takes.length,
        s.duration.toFixed(1),
        s.integrated,
        s.truePeak,
        count(s.checked),
        s.missing,
        s.clips,
      ]);
    }
    html += `<h2 id="report-sound">Controlled audio playback</h2>
    <p>The first two recordings present the same event sequence through each mixer. Other studies isolate layers or play pulses through a moving listener. The figures describe recorded output. L and R in the player give channel RMS for the current cue. The waveform columns show peak amplitude on a common −60 to 0 dBFS scale.</p>
    ${table(['Recording', 'Cues', 'Seconds', 'LUFS', 'dBTP', 'Samples checked', 'Missing', 'Clips'], sound)}`;
  }
  html += `<h2 id="report-tests">Run logs</h2>
    <p>All ${total} recorded commands passed across ${logs.length} groups, including regression tests, browser trials and media capture. Expand a group for the commands, timings and console output. Times here include browser launch and file output.</p>
    ${logs.join('')}`;
  if (existsSync(join(root, 'README.md')))
    html +=
      '<p>' +
      href('Reproduction guide', 'README.md') +
      ' · ' +
      href('Art direction', 'realism-art.md') +
      ' · ' +
      href('Research', 'realism-research.md') +
      ' · ' +
      href('Work log', 'realism-log.md') +
      '</p>';
  return html;
}
