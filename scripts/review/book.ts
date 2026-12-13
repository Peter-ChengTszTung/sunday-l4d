// Build an offline evidence viewer. Only files identified by the current
// manifests can enter the portable archive. Scratch experiments stay local.
import { execFileSync } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';
import { readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { CHAPTERS, getLevel, chapterNo } from '../../shared/chapters';
import { SURVIVORS } from '../../shared/constants';
import { buildShots } from '../../client/tools/level-shots';
import { takes, subjects, descriptions, panels, interfaceShots } from './catalogue';
import { root, asset, ref, files, raw, shot, type Recording } from './files';
import { report } from './report';
import type { Card } from './reader';

const preview = process.argv.includes('--preview');
const archive = process.argv.includes('--zip');
assert(!preview || !archive, 'Only package a verified review');
const cards: Card[] = [];
const pad = (n: number) => String(n).padStart(2, '0');
const matchDir = 'realistic-final';
const proof = matchDir + '/comparison.json';
type Match = { frame: string; different: number; exact: boolean };
const { rows } = raw<{ rows: Match[] }>(proof);
for (const { index, id, title, subtitle } of CHAPTERS) {
  const group = chapterNo(index) + ' · ' + title + (index >= 4 ? ' / ' + subtitle : '');
  for (const [i, s] of buildShots(getLevel(index)).entries()) {
    const key = id + '-' + i;
    const a = shot('before', key, 'Original', true),
      b = shot('classic-final', key, 'Sharp', true),
      c = shot(matchDir, key, 'Realistic', true);
    assert.deepEqual(a.pose, b.pose);
    assert.deepEqual(b.pose, c.pose);
    assert.equal(s.step, a.pose.step);
    const diff = rows.find((r) => r.frame === key);
    assert(diff, key);
    const { width, height } = a;
    const { x, y, z, fov, yaw, pitch } = c.pose;
    cards.push({
      key,
      section: 'Campaign',
      group,
      title: s.name.replace(/^Step \d+ · /, ''),
      number: 'View ' + pad(i + 1) + (s.kind === 'step' ? ' · Step ' + s.step : ''),
      note: `Original is the local c2d169c checkpoint. All three renders share a camera and quest state. ${diff.exact ? 'Sharp matches the original PNG byte for byte.' : diff.different + ' pixels differ in Sharp. No channel differs by more than 2 out of 255.'}`,
      caption: `${width} × ${height}  ·  ${fov}°  ·  ${[x, y, z].map((q) => q.toFixed(2)).join(' / ')} m  ·  ${yaw.toFixed(1)}° / ${pitch.toFixed(1)}°`,
      width,
      height,
      images: [a.source, b.source, c.source],
      evidence: [ref('Cameras', matchDir + '/shots.json'), ref('Pixel check', proof)],
    });
  }
}
assert.equal(cards.length, 206);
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
  const s = shot(dir, id, stable ? 'Realistic' : group, stable);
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
  for (const [i, s] of SURVIVORS.entries())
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
type Digest = Record<string, string>;
const gallery = 'gallery-final';
const g = raw<{
  entries: { label: string; key: string; tab: string }[];
  original: Digest;
  classic: Digest;
  realistic: Digest;
}>(gallery + '/gallery.json');
for (const [i, { key, label }] of g.entries.filter((e) => e.tab === 'zombies').entries()) {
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
    note: 'Posed in the in-engine guide. The checkpoint and Sharp use the same model and match byte for byte. The guide frames each model to fit.',
    caption: '1152 × 648',
    width: 1152,
    height: 648,
    images: [
      ref('Original', gallery + '/checkpoint/' + key + '.png', g.original[key]),
      ref('Sharp', gallery + '/classic/' + key + '.png', g.classic[key]),
      ref('Realistic', gallery + '/realistic/' + key + '.png', g.realistic[key]),
    ],
    evidence: [ref('Guide checks', gallery + '/gallery.json')],
  });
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
  cards.at(-1)!.evidence.push({ label: 'Studio', path: '#kit-' + key.slice(2) });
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
] as const) {
  const front = dir === 'perimeter';
  for (const [key, title] of Object.entries(set)) {
    const en = shot(dir, key, 'English'),
      zh = shot(dir + '-zh', key, '繁體中文');
    cards.push({
      section: 'Interface',
      group: front ? 'Menus' : 'In play',
      key: 'ui-' + key,
      title,
      number: front ? 'Navigation' : 'HUD',
      note: front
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
    ref('Sharp', dir + '/classic.mp4'),
    ref('Realistic', dir + '/realistic.mp4'),
  ];
  const moments = cues
    .filter((c) => c.at >= 0 && c.at < frames)
    .map(({ name, at }) => {
      const a = asset(dir + '/classic-' + name + '.jpg'),
        b = asset(dir + '/realistic-' + name + '.jpg');
      const twin = dir + '/pair-' + name + '.jpg';
      const dest = join(root, twin);
      if (
        !existsSync(dest) ||
        statSync(dest).mtimeMs <
          Math.max(statSync(join(root, a)).mtimeMs, statSync(join(root, b)).mtimeMs)
      ) {
        execFileSync(
          'ffmpeg',
          [
            '-v',
            'error',
            '-y',
            '-i',
            a,
            '-i',
            b,
            '-filter_complex',
            'hstack=inputs=2',
            '-q:v',
            '1',
            '-frames:v',
            '1',
            twin,
          ],
          { cwd: root },
        );
      }
      return { time: at / fps, label: name, link: asset(twin) };
    });
  const width = Number(movie.pair[0].width),
    height = Number(movie.pair[0].height);
  const images = [ref('Paired capture', moments[0].link)];
  const note =
    take.desc +
    ' Sharp is on the left. Listen to the Realistic mix in the paired view or choose a player to hear their output.';
  const evidence = [
    ref('Capture log', manifest),
    ref('Sharp WAV', dir + '/classic.wav'),
    ref('Realistic WAV', dir + '/realistic.wav'),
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
      note: 'Two players in the same room at the same time. Sharp on the left and Realistic on the right. Each player has their own position and equipment.',
      evidence: [
        ref('Sharp', dir + '/classic-' + m.label + '.jpg'),
        ref('Realistic', dir + '/realistic-' + m.label + '.jpg'),
        { label: 'Play clip', path: '#film-' + dir },
      ],
    });
  }
}
assert.equal(new Set(cards.map((c) => c.key)).size, cards.length);
const rendered = report(movies, proof, preview);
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
