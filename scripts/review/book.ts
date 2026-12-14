import { checkpoint, civicControl, surfaceControl } from '../checkpoint';
// Build an offline evidence viewer. Only files identified by the current
// manifests can enter the portable archive. Scratch experiments stay local.
import { execFileSync } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';
import { mkdirSync, readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { CHAPTERS, getLevel, chapterNo } from '../../shared/chapters';
import { SURVIVORS } from '../../shared/constants';
import { buildShots } from '../../client/tools/level-shots';
import {
  takes,
  spreads,
  subjects,
  descriptions,
  panels,
  interfaceShots,
  cityViews,
} from './catalogue';
import { root, asset, ref, files, raw, shot, verifyFile, type Shot, type Recording } from './files';
import { listeningRoom } from './listen';
import { report } from './report';
import { trialTables } from './trials';
import { opening } from './opening';
import { live, sideBySide } from './live';
import { reflectionTrials } from '../reflect-probe';
import type { Card } from './reader';
import type { Cuts } from './reel';

const preview = process.argv.includes('--preview');
const archive = process.argv.includes('--zip');
assert(!preview || !archive, 'Only package a verified review');
const cards: Card[] = [];
mkdirSync(join(root, 'matched'), { recursive: true });
const pad = (n: number) => String(n).padStart(2, '0');
const matchDir = 'realistic-final';
const originalProof = matchDir + '/comparison.json';
const reference = 'supplies-reference';
const proof = reference + '/comparison.json';
type Match = { frame: string; different: number; exact: boolean; peak: number; rms: number };
const primary = raw<Record<string, Shot>>(reference + '/shots.json');
const initial = raw<Record<string, Shot>>('before/shots.json');
const original = raw<{ rows: Match[] }>(originalProof);
const controls = preview
  ? []
  : ['paint-reference', 'paint-sharp'].map((dir) => ({
      dir,
      frames: raw<Record<string, Shot>>(dir + '/shots.json'),
    }));
for (const c of controls) assert.equal(Object.keys(c.frames).length, 206);
const { rows } = raw<{ rows: Match[] }>(proof);
const controlled = preview ? undefined : raw<{ rows: Match[] }>('paint-sharp/comparison.json');
for (const { index, id, title, subtitle } of CHAPTERS) {
  const group = chapterNo(index) + ' · ' + title + (index >= 4 ? ' / ' + subtitle : '');
  for (const [i, s] of buildShots(getLevel(index)).entries()) {
    const key = id + '-' + i;
    const a = shot(reference, key, 'Control', true),
      b = shot('classic-final', key, 'Classic', true),
      c = shot(matchDir, key, 'Realism', true);
    assert.deepEqual(a.pose, b.pose);
    assert.deepEqual(b.pose, c.pose);
    assert.equal(s.step, a.pose.step);
    const diff = rows.find((r) => r.frame === key);
    assert(diff, key);
    const earlier = original.rows.find((r) => r.frame === key);
    assert(earlier && !initial[key].suppliesControl && primary[key].suppliesControl, key);
    assert.deepEqual(initial[key].pose, a.pose);
    assert(initial[key].identical);
    verifyFile('before/' + key + '.png', initial[key].sha);
    // Raw matches may vary at individual texels when the 1.5 ms paint
    // slice ends in different places. Require a second measured comparison
    // using a clock that stays constant within a frame on BOTH clients.
    const evidence = [ref('Cameras', matchDir + '/shots.json'), ref('Pixel check', proof)];
    if (primary[key].sha !== initial[key].sha)
      evidence.push(ref('Before supply art', 'before/' + key + '.png', initial[key].sha));
    const check = controlled?.rows.find((r) => r.frame === key);
    if (!preview) {
      assert(check && check.peak <= 2, 'Check the paint control at ' + key);
      assert(diff.rms < 1, 'Large raw comparison difference at ' + key);
      for (const { dir, frames } of controls) {
        const f = frames[key];
        assert.equal(!!f.suppliesControl, dir === 'paint-reference');
        assert.equal(f.geometryControl, primary[key].geometryControl);
        assert(f.paintClock && f.identical, 'Repeat the control at ' + key);
        assert.deepEqual(f.pose, a.pose, dir + '/' + key);
        assert.equal(f.info.width, a.width);
        assert.equal(f.info.height, a.height);
        assert.equal(check.exact, controls[1].frames[key].sha === controls[0].frames[key].sha);
        const path = dir + '/' + key + '.png';
        // Verify every PNG. Archive only one copy of an identical image.
        verifyFile(path, f.sha);
      }
      const sha = controls[0].frames[key].sha;
      if (!check.exact) {
        for (const { dir, frames } of controls)
          evidence.push(
            ref(
              dir === 'paint-reference' ? 'Control A' : 'Control B',
              dir + '/' + key + '.png',
              frames[key].sha,
            ),
          );
      } else if (!diff.exact || sha !== primary[key].sha)
        evidence.push(ref('Paint control', 'paint-reference/' + key + '.png', sha));
    }
    if (spreads.includes(key)) {
      const twin = sideBySide(a.source.path, c.source.path, 'matched/' + key + '.png');
      evidence.push({ label: 'Side by side', path: twin });
    }
    const { width, height } = a;
    const { x, y, z, fov, yaw, pitch } = c.pose;
    cards.push({
      key,
      section: 'Campaign',
      group,
      title: s.name.replace(/^Step \d+ · /, ''),
      number: 'View ' + pad(i + 1) + (s.kind === 'step' ? ' · Step ' + s.step : ''),
      note: `The Classic reference uses the local ${checkpoint.slice(0, 7)} checkpoint${primary[key].geometryControl ? ' with the coach, lantern, truss, bevel and supply corrections applied separately to its original renderer' : ''}. All three renders share a camera and quest state. ${diff.exact ? 'Classic matches the control PNG byte for byte.' : diff.different.toLocaleString('en-US') + ' pixels differ in Classic. The largest channel change is ' + diff.peak + ' out of 255.' + (check?.exact ? ' Both paint controls match exactly.' : '')}`,
      caption: `${width} × ${height}  ·  ${fov}°  ·  ${[x, y, z].map((q) => q.toFixed(2)).join(' / ')} m  ·  ${yaw.toFixed(1)}° / ${pitch.toFixed(1)}°`,
      width,
      height,
      images: [a.source, b.source, c.source],
      evidence,
    });
  }
}
assert.equal(cards.length, 206);
const nativeReport = 'native-classic/comparison.json';
if (!preview || existsSync(join(root, nativeReport))) {
  const diff = raw<{ before: string; current: string; after: string; rows: Match[] }>(nativeReport);
  assert.deepEqual(
    [diff.before, diff.current, diff.after],
    ['native-reference', 'native-final', 'native-classic'],
  );
  const rows = new Map(diff.rows.map((r) => [r.frame, r]));
  assert.equal(rows.size, cards.length);
  type Frame = Shot & {
    archive?: string;
    approach: number[];
    info: { target: number[]; rays: number[] };
  };
  const frameIndex = (dir: string) => raw<Record<string, Frame>>(dir + '/shots.json');
  const a = frameIndex(diff.before),
    b = frameIndex(diff.current),
    c = frameIndex(diff.after);
  for (const original of cards.slice()) {
    const id = original.key;
    const r = rows.get(id);
    assert(r, id);
    assert.equal(a[id].archive, surfaceControl);
    assert(!b[id].archive && !c[id].archive);
    for (const current of [a[id], b[id]]) {
      assert.deepEqual(current.info.target, [1920, 1080, 4]);
      assert.deepEqual(current.info.rays, [0, 0, 0, 0]);
    }
    for (const current of [b[id], c[id]]) {
      assert.deepEqual(current.approach, a[id].approach);
      assert.deepEqual(current.pose, a[id].pose);
    }
    const frames = [
      shot(diff.before, id, 'Earlier Realism', true),
      shot(diff.after, id, 'Classic', true),
      shot(diff.current, id, 'Realism', true),
    ];
    const key = 'native-' + id;
    original.evidence.push({ label: '1080p comparison', path: '#' + key });
    const result = r.exact
      ? 'Identical Realism PNGs.'
      : r.different.toLocaleString('en-US') +
        ' changed pixels. Largest channel change ' +
        r.peak +
        ' / 255. RMS ' +
        r.rms.toFixed(4) +
        ' / 255.';
    cards.push({
      key,
      section: 'Native 1080p',
      group: original.group,
      title: original.title,
      number: original.number,
      caption: '1920 × 1080 · 4× MSAA · Realism SSR off',
      note:
        'The left frame starts at ' +
        surfaceControl.slice(0, 7) +
        ', after the asset migration. Both use the same camera approach, quest step and live visibility. ' +
        result,
      images: frames.map((t) => t.source),
      width: 1920,
      height: 1080,
      evidence: [
        ref('Differences', nativeReport),
        { label: 'Classic control', path: '#' + id },
        ref('Previous cameras', diff.before + '/shots.json'),
        ref('Current cameras', diff.current + '/shots.json'),
      ],
    });
  }
}
function still(
  section: string,
  group: string,
  key: string,
  title: string,
  dir: string,
  id: string,
  number: string,
  note: string,
  stable = true,
) {
  const s = shot(dir, id, stable ? 'Realism' : group, stable);
  cards.push({
    section,
    group,
    key,
    title,
    number,
    note,
    caption: s.width + ' × ' + s.height,
    width: s.width,
    height: s.height,
    images: [s.source],
    evidence: [ref('Capture', dir + '/shots.json')],
  });
}
for (const [g, dir] of [
  ['Full figures', 'survivors'],
  ['Portraits', 'portraits'],
])
  for (const [i, s] of SURVIVORS.entries()) {
    still(
      'Survivors',
      g,
      dir + '-' + i,
      s.name,
      dir,
      'squad-' + i,
      'Player ' + pad(i + 1),
      'The playable survivor model in the developer studio. Fixed daylight and a neutral background make the materials, silhouette and seams easier to inspect.',
    );
    const portrait = dir === 'portraits';
    cards.at(-1)!.evidence.push({
      label: portrait ? 'Full figure' : 'Portrait',
      path: (portrait ? '#survivors-' : '#portraits-') + i,
    });
  }
type Digest = Record<string, string>;
const gallery = 'gallery-final';
const g = raw<{
  entries: { label: string; key: string; tab: string }[];
  original: Digest;
  classic: Digest;
  realistic: Digest;
}>(gallery + '/gallery.json');
const enemyStudio = new Map<string, string>();
for (const [i, { key, label }] of g.entries.filter((e) => e.tab === 'zombies').entries()) {
  enemyStudio.set(key, '#foe-' + i);
  const id = i ? 'infected-' + i : 'walker-0';
  still(
    'Infected',
    'Studio',
    'foe-' + i,
    label,
    'studio-cast',
    id,
    'Infected · ' + pad(i + 1),
    'A fixed daylight portrait of the enemy as generated for play. Choose Field guide for the three-way comparison.',
  );
  cards.at(-1)!.evidence.push({ label: 'Comparison', path: '#' + key });
}
for (const { key, label } of g.entries.filter((e) => e.key.startsWith('w-'))) {
  const id = 'kit-' + key.slice(2);
  still(
    'Equipment',
    'Studio',
    id,
    label,
    'studio-kit',
    id,
    'Equipment · ' + pad(cards.filter((c) => c.section === 'Equipment').length + 1),
    'The in-game model under daylight. The inventory profile, first-person view and teammate equipment come from the same source.',
  );
  cards
    .at(-1)!
    .evidence.push(
      { label: 'Comparison', path: '#' + key },
      { label: 'In hand', path: '#fp-' + key.slice(2) },
    );
}
for (const { key, label, tab } of g.entries) {
  const infected = tab === 'zombies';
  const section = infected ? 'Infected' : 'Equipment';
  const group = infected ? 'Field guide' : key.startsWith('g-') ? 'Supplies' : 'Loadout';
  const entry = key.slice(2);
  assert.equal(g.original[key], g.classic[key], key);
  assert.notEqual(g.classic[key], g.realistic[key], key);
  cards.push({
    section,
    group,
    key,
    title: label,
    number: 'Guide · ' + entry,
    note: 'Posed in the in-engine guide. The checkpoint and Classic use the same model and match byte for byte. The guide frames each model to fit.',
    caption: '1152 × 648',
    width: 1152,
    height: 648,
    images: [
      ref('Original', gallery + '/checkpoint/' + key + '.png', g.original[key]),
      ref('Classic', gallery + '/classic/' + key + '.png', g.classic[key]),
      ref('Realism', gallery + '/realistic/' + key + '.png', g.realistic[key]),
    ],
    evidence: [ref('Guide checks', gallery + '/gallery.json')],
  });
  const links = cards.at(-1)!.evidence;
  const enemy = enemyStudio.get(key);
  if (enemy) links.push({ label: 'Studio', path: enemy });
  if (key.startsWith('w-'))
    links.push(
      { label: 'Studio', path: '#kit-' + entry },
      { label: 'In hand', path: '#fp-' + entry },
    );
}
for (let i = 0; i < 6; i++)
  still(
    'Infected',
    'Walker variants',
    'walker-' + i,
    'Walker ' + pad(i + 1),
    'walkers',
    'walker-' + i,
    'Crowd · ' + pad(i + 1),
    'The same enemy type appears in several costumes. The variation changes the model and gait on this client. The server type stays the same.',
  );
for (const { key, label } of g.entries.filter((e) => e.key.startsWith('w-'))) {
  const id = 'fp-' + key.slice(2);
  still(
    'Equipment',
    'First person',
    id,
    label,
    'hands',
    id,
    'View model',
    'The player’s view in the studio with the same generated sleeves, gloves and equipment used during play.',
  );
  cards
    .at(-1)!
    .evidence.push(
      { label: 'Studio', path: '#kit-' + key.slice(2) },
      { label: 'Comparison', path: '#' + key },
    );
}
const retainedCity = 'city-classic/same-mode.json';
if (!preview || existsSync(join(root, retainedCity))) {
  const matches = raw<{ rows: Match[] }>(retainedCity).rows;
  assert.equal(matches.length, cityViews.length);
  const previous = raw<Record<string, Shot & { archive?: string }>>('city-old-realism/shots.json');
  const classic = raw<Record<string, Shot & { archive?: string }>>('city-old-classic/shots.json');
  for (const [id, title, chapter] of cityViews) {
    assert.equal(previous[id].archive, civicControl);
    assert.equal(classic[id].archive, civicControl);
    const a = shot('city-old-realism', id, 'Earlier Realism', true);
    const b = shot('city-realism', id, 'Realism', true);
    const c = shot('city-classic', id, 'Classic', true);
    const old = shot('city-old-classic', id, 'Earlier Classic', true);
    for (const s of [b, c, old]) assert.deepEqual(s.pose, a.pose, 'Different camera at ' + id);
    const match = matches.find((r) => r.frame === id);
    assert(match && match.peak <= 2 && match.rms <= 0.05, 'Check Classic at ' + id);
    const cabinet = id.startsWith('vendor');
    const note = cabinet
      ? 'Realism uses the stocked cabinet, scaled to the existing decorative placement. It stays outside the collision and pickup systems.'
      : id === 'marble' || id === 'pier'
        ? 'This basin stays dry. The stone slopes down from the rim and exposes the floor of the basin.'
        : 'The stone rim surrounds a recessed pool. Inspect the highlights on the exposed water and the two tiers of falling streams.';
    cards.push({
      section: 'Objects',
      group: cabinet ? 'Vending machines' : 'Fountains',
      key: 'city-' + id,
      title,
      number: chapterNo(chapter) + ' · ' + CHAPTERS[chapter].title,
      caption:
        a.width +
        ' × ' +
        a.height +
        ' · ' +
        (match.exact ? 'Classic unchanged' : 'Classic peak difference ' + match.peak + ' / 255'),
      note,
      width: a.width,
      height: a.height,
      images: [a.source, c.source, b.source],
      evidence: [
        old.source,
        ref('Classic pixel check', retainedCity),
        ref('Previous cameras', 'city-old-realism/shots.json'),
        ref('Current cameras', 'city-realism/shots.json'),
      ],
    });
  }
}
for (const [group, items] of Object.entries(subjects)) {
  for (const [i, id] of items.entries()) {
    assert(descriptions[id], id);
    still(
      'Objects',
      group,
      id,
      descriptions[id],
      'samples',
      id,
      'Studio · ' + pad(i + 1),
      'In-engine daylight study of a procedurally generated environment asset. Fixtures and structural pieces are shown without the rest of the building.',
    );
  }
}
for (const [dir, set] of [
  ['perimeter', panels],
  ['dispatch', interfaceShots],
  [
    'choose',
    {
      'desktop-default': 'New profile · Classic · Sharp',
      'desktop-enhanced': 'Realism · Sharp',
      'desktop-adaptive': 'Adaptive resolution · 60 FPS',
      'desktop-to-fastest-live': 'Live change to Classic · Fastest',
      'desktop-restored': 'Back to Classic · Balanced',
      'desktop-to-realistic-live': 'Live change to Realism',
    },
  ],
] as const) {
  const front = dir === 'perimeter';
  const graphics = dir === 'choose';
  for (const [key, title] of Object.entries(set)) {
    const en = shot(dir, key, 'English'),
      zh = shot(dir + '-zh', key, '繁體中文');
    cards.push({
      section: 'Interface',
      group: graphics ? 'Graphics quality' : front ? 'Menus' : 'In play',
      key: 'ui-' + key,
      title,
      number: graphics ? 'Quality' : front ? 'Navigation' : 'HUD',
      note: graphics
        ? 'Classic and Realism each remember a resolution cap. The switch preserves the active room, player and audio clock while the browser rebuilds the scene. The adaptive option adjusts the Realism world during play.'
        : front
          ? 'Live desktop menu navigation in English and Traditional Chinese. The gamepad selector uses a simulated standard controller.'
          : 'Layout study on a live game frame. The review tool supplies the party, inventory and objective values to exercise crowded states.',
      caption: en.width + ' × ' + en.height,
      width: en.width,
      height: en.height,
      images: [en.source, zh.source],
      evidence: [ref('English', dir + '/shots.json'), ref('繁體中文', dir + '-zh/shots.json')],
    });
  }
}
if (!preview) {
  // These are full display captures. The quality preset can change the
  // backing canvas while the DOM labels remain at the display resolution.
  for (const [dir, id, title] of [
    ['quality-classic', 'menu-nova', 'Classic display settings'],
    ['quality-classic', 'menu-filter-nova', 'Classic filtering and anti-aliasing'],
    ['quality-realism', 'menu-nova', 'Realism display settings'],
    ['quality-realism', 'menu-filter-nova', 'Realism filtering and anti-aliasing'],
    ['quality-realism', 'menu-occlusion-nova', 'Shadows, occlusion and fog'],
    ['rays', 'controls-dawn', 'Screen-Space Reflections (SSR)'],
  ]) {
    const en = shot(dir + '-en', id, 'English');
    const zh = shot(dir + '-zh-hant', id, '繁體中文');
    const test = dir === 'rays' ? 'reflections' : 'live-quality';
    cards.push({
      section: 'Interface',
      group: 'Live settings',
      key: dir + '-' + id,
      title,
      number: 'Pause menu',
      note: 'Two connected sessions with the same controls. Each change was checked against the live renderer and the stored preference.',
      caption: '1920 × 1080 display',
      width: 1920,
      height: 1080,
      images: [en.source, zh.source],
      evidence: [
        ref('English checks', dir + '-en/' + test + '.json'),
        ref('繁體中文', dir + '-zh-hant/' + test + '.json'),
      ],
    });
  }
  for (const [id, title] of [
    ['low-0', 'Low'],
    ['medium-0', 'Medium'],
    ['high-0', 'High'],
    ['ultra-0', 'Ultra'],
    ['aa-off', 'Anti-aliasing off'],
  ]) {
    const a = shot('quality-classic-en', id + '-nova', 'Classic');
    const b = shot('quality-realism-en', id + '-nova', 'Realism');
    assert.deepEqual([a.width, a.height], [b.width, b.height]);
    cards.push({
      section: 'Interface',
      group: 'Graphics presets',
      key: 'quality-' + id,
      title,
      number: 'Live change',
      note: 'Independent sessions at the same starting point. Compare the geometry, edge treatment and readable HUD. Animation and weather can differ.',
      caption: `${a.width} × ${a.height} rendering · 1920 × 1080 display`,
      width: 1920,
      height: 1080,
      sequence: true,
      images: [a.source, b.source],
      evidence: [
        ref('Classic settings', 'quality-classic-en/live-quality.json'),
        ref('Realism settings', 'quality-realism-en/live-quality.json'),
      ],
    });
  }
}
const room = 'wet-interior';
const lens = room + '/benchmark.json';
if (!preview || existsSync(join(root, lens))) {
  type IndirectStudy = {
    setup: { reflectionTrials: typeof reflectionTrials; reflection: number[]; msaa: number[][] };
    results: Record<string, { ms: number }>;
    images: Record<string, { pixels: number; peak: number }>;
  };
  const { setup, results, images } = raw<{ marginal: { indoor: IndirectStudy } }>(lens).marginal
    .indoor;
  assert.deepEqual(setup.reflectionTrials, reflectionTrials);
  assert.deepEqual(setup.reflection, reflectionTrials.ssrHigh);
  assert.equal(images.control.pixels, 0);
  assert.equal(images.ssrOriginal.pixels, 0);
  const still = (id: string, title: string) => shot(room, 'indoor-' + id + '-rain', title);
  const high = still('ssrOriginal', 'Original · 23 + 5');
  const { width, height } = high;
  assert.deepEqual([width, height], [1920, 1080]);
  for (const target of setup.msaa) assert.deepEqual(target, [width, height, 4]);
  for (const [id, [march, refine]] of Object.entries(reflectionTrials)) {
    const label = id.slice(3);
    const next = still(id, label + ' · ' + march + ' + ' + refine);
    assert.deepEqual([next.width, next.height], [width, height]);
    cards.push({
      section: 'Interface',
      group: 'Screen-Space Reflections (SSR)',
      key: 'ray-' + id,
      number: 'Chapter 4 · Interior',
      title: label + ' SSR',
      note:
        'Same depth, camera and animation time. ' +
        images[id].pixels.toLocaleString('en-US') +
        ' pixels differ from High before encoding. The median for this held frame was ' +
        results[id].ms.toFixed(2) +
        ' ms over six blocks of nine draws. See the performance tables for gameplay rates.',
      caption:
        width +
        ' × ' +
        height +
        ' · 4× MSAA · ' +
        march +
        ' marching steps · ' +
        refine +
        ' refinements',
      width,
      height,
      images: [high.source, next.source],
      evidence: [ref('Comparison samples', lens), ref('Camera', room + '/shots.json')],
    });
  }
}
const startScreens = preview ? '' : opening(cards);
const movies = new Map<string, Recording>();
for (const take of takes) {
  const dir = take.key;
  const manifest = dir + '/recording.json';
  if (preview && !existsSync(join(root, manifest))) continue;
  const movie = raw<Recording>(manifest);
  movies.set(dir, movie);
  const { frames, fps, cues, results } = movie;
  assert.equal(results.length, 2);
  assert.equal(results[0].room, results[1].room);
  assert(movie.pair);
  assert.equal(movie.pair.length, 3);
  assert.equal(Number(movie.pair[0].nb_frames), frames);
  const events = results.map((r) =>
    r.events.filter((e) =>
      [
        'got',
        'step',
        'shot',
        'shove',
        'zdie',
        'down',
        'revived',
        'door',
        'use',
        'cy',
        'sw',
      ].includes(String(e[0])),
    ),
  );
  assert.deepEqual(events[0], events[1], 'two clients disagree in ' + dir);
  for (const r of results) {
    assert.equal(r.stats.count, frames);
    assert.deepEqual(r.errors, []);
    assert.equal(r.summary.missing, 0);
    assert.equal(r.summary.clips, 0);
    assert.equal(
      r.summary.health?.reduce((s: number, n: number) => s + n, 0),
      0,
    );
    asset(dir + '/' + r.name + '.json');
  }
  const sources = [
    ref('Both cameras', dir + '/together.mp4'),
    ref('Classic', dir + '/classic.mp4'),
    ref('Realism', dir + '/realistic.mp4'),
  ];
  const moments = cues
    .filter((c) => c.at >= 0 && c.at < frames)
    .map(({ name, at }) => {
      const a = asset(dir + '/classic-' + name + '.jpg'),
        b = asset(dir + '/realistic-' + name + '.jpg');
      const twin = dir + '/pair-' + name + '.jpg';
      return { time: at / fps, label: name, link: sideBySide(a, b, twin) };
    });
  const width = Number(movie.pair[0].width),
    height = Number(movie.pair[0].height);
  const images = [ref('Paired capture', moments[0].link)];
  const note =
    take.desc +
    ' Classic is on the left. Listen to the Realism mix in the paired view or choose a player to hear their output.';
  const evidence = [
    ref('Capture log', manifest),
    ref('Classic WAV', dir + '/classic.wav'),
    ref('Realism WAV', dir + '/realistic.wav'),
  ];
  cards.push({
    section: 'Films',
    group: 'Live co-op',
    key: 'film-' + dir,
    title: take.title,
    number: (frames / fps).toFixed(1) + ' seconds',
    images,
    width,
    height,
    evidence,
    caption: `${frames} frames · ${fps} fps · ${width} × ${height} · stereo`,
    note,
    video: { sources, moments },
  });
  for (const [i, m] of moments.entries()) {
    cards.push({
      section: 'Stills',
      group: take.title,
      key: dir + '-' + m.label,
      title: m.label.charAt(0).toUpperCase() + m.label.slice(1),
      number: 'Frame ' + (cues[i].at + 1) + ' · ' + m.time.toFixed(2) + ' s',
      width,
      height,
      images: [ref('Both cameras', m.link)],
      caption: width + ' × ' + height + ' · ' + fps + ' fps',
      note: 'Two players in the same room at the same time. Classic on the left and Realism on the right. Each player has their own position and equipment.',
      evidence: [
        ref('Classic', dir + '/classic-' + m.label + '.jpg'),
        ref('Realism', dir + '/realistic-' + m.label + '.jpg'),
        { label: 'Play clip', path: '#film-' + dir },
      ],
    });
  }
}
if (!preview) {
  const { sha, cuts } = raw<{ sha: string; cuts: Cuts }>('one-minute.json');
  const moments = cuts.map(({ dir, cue, label, time }) => ({
    label,
    time,
    link: asset(dir + '/pair-' + cue + '.jpg'),
  }));
  const reel: Card = {
    section: 'Films',
    group: 'Live co-op',
    key: 'film-one-minute',
    title: 'One minute together',
    number: '60 seconds',
    images: [ref('Paired capture', 'street-run/pair-shutter.jpg')],
    note: 'Classic on the left, Realism on the right. Seven excerpts from six shared sessions. The opening, both rescues, the fuel run, tunnel and weighbridge appear here in short cuts. Choose a full take to switch players.',
    evidence: [
      ref('Edit points', 'one-minute.json'),
      { label: 'Recording notes', path: '#report-film' },
    ],
    width: 2560,
    height: 720,
    caption: '1800 frames · 30 fps · Realism and Classic stereo tracks',
    video: { sources: [ref('Both cameras', 'one-minute.mp4', sha)], moments },
  };
  cards.splice(
    cards.findIndex((c) => c.section === 'Films'),
    0,
    reel,
  );
}
live(cards, preview);
listeningRoom(cards, preview);
assert.equal(new Set(cards.map((c) => c.key)).size, cards.length);
if (!preview) {
  for (const name of [
    'realism',
    'realism-art',
    'realism-research',
    'realism-log',
    'realism-integration',
    'realism-measurements',
    'realism-integration-log',
    'realism-sync',
    'builders',
  ]) {
    const file = name === 'realism' ? 'README.md' : name + '.md';
    // The archive opens at the evidence root. Keep links to its measurements
    // relative and identify repository-only source paths as text.
    const markdown = readFileSync(join('docs', name + '.md'), 'utf8');
    // The reader can deduplicate identical art. A direct link from the
    // text still needs its own named file in the portable review.
    for (const [, path] of markdown.matchAll(/\]\(reviews\/realism\/([^#)\s]+)(?:#[^)]*)?\)/g)) {
      if (!path.endsWith('/') && !files.has(path)) asset(path);
    }
    const document = markdown
      .replaceAll('](reviews/realism/', '](')
      .replace(/\[([^\]\n]+)\]\(\.\.\/([\w./-]+)\)/g, '$1 (`$2`)');
    writeFileSync(join(root, file), document);
    asset(file);
  }
}
const trialSets = process.argv.find((arg) => arg.startsWith('--trials='))?.slice(9);
const rendered = report(
  movies,
  proof,
  preview,
  startScreens,
  trialSets === undefined ? '' : trialTables(trialSets),
);
const source = (id: string) => readFileSync(join('scripts/review', id), 'utf8');
const reader = stripTypeScriptTypes(source('reader.ts'));
const page = source('index.html')
  .replace('/* theme */', () => source('style.css'))
  .replace('<!-- report -->', () => rendered)
  .replace('<!-- data -->', () => JSON.stringify(cards).replaceAll('<', '\\u003c'))
  .replace('/* reader */', () => reader);
const output = preview ? 'preview.html' : 'index.html';
writeFileSync(join(root, output), page);
asset(output);
const bytes = [...files].reduce((n, f) => n + statSync(join(root, f)).size, 0);
console.log(
  'Review',
  resolve(root, output),
  cards.length,
  'views',
  files.size,
  'files',
  (bytes / 1048576).toFixed(1),
  'MiB',
);
if (!preview) writeFileSync(join(root, 'included.txt'), [...files].sort().join('\n') + '\n');
if (process.argv.includes('--check') || archive)
  await (await import('./verify')).verifyBook(resolve(root, output));
if (archive) {
  // Create a fresh zip so old runs can never survive a rebuild.
  const dir = resolve(root, '..');
  const target = join(dir, 'Project-Realism.zip');
  const { mkdtempSync, renameSync, rmdirSync } = await import('node:fs');
  const work = mkdtempSync(join(dir, '.book-'));
  const bundle = join(work, 'review.zip');
  execFileSync('zip', ['-0q', bundle, '-@'], {
    cwd: root,
    input: [...files].sort().join('\n') + '\n',
  });
  execFileSync('unzip', ['-tq', bundle]);
  renameSync(bundle, target);
  rmdirSync(work);
  console.log('Complete', target);
}
