// Offline comparison for the full --compare --repeat campaign sweep.
// Check camera metadata and the original PNG digests before decoding
// any different frames. Uses the same local FFmpeg as recording.
// The separate --same mode compares two revisions of one presentation.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import assert from 'node:assert/strict';

interface Shot {
  approach?: number[];
  pose: { width: number; height: number; step: number; fov: number };
  info: { width: number; height: number };
  sha: string;
  identical: boolean;
}
const path = (dir: string, name: string) => {
  assert(/^[a-zA-Z0-9_-]+$/.test(dir));
  return join('docs/reviews/realism', dir, name);
};
const index = (d: string): Record<string, Shot> =>
  JSON.parse(readFileSync(path(d, 'shots.json'), 'utf8'));
const same = process.argv.includes('--same');
const paint = process.argv.includes('--paint-clock');
const supplies = process.argv.includes('--supplies-control');
const labels = process.argv
  .slice(2)
  .filter((arg) => !['--same', '--paint-clock', '--supplies-control'].includes(arg));
if (supplies) assert(!paint && !same && labels.length === 3);
if (same) assert(!paint && labels.length === 2, 'Use two camera sweeps with --same');
const [before = 'before', current = 'classic-final', after = 'realistic-final'] = labels;
const output = supplies ? before : paint || same ? current : after;
const a = index(before),
  b = index(current),
  c = same ? null : index(after);
// Older sweeps recorded the order as the object keys. New selective
// sweeps also name every visited pose before exposure, including skips.
function approach(shots: Record<string, Shot>, id: string) {
  if (shots[id].approach) return shots[id].approach;
  if (!/^ch[0-9]+[a-z]*-\d+$/.test(id)) return undefined;
  const prefix = id.slice(0, id.lastIndexOf('-') + 1),
    route: number[] = [];
  for (const k of Object.keys(shots)) {
    if (k.startsWith(prefix)) route.push(Number(k.slice(prefix.length)));
    if (k === id) return route;
  }
}
const keys = Object.keys(same ? b : a);
assert(keys.length > 0);
if (c) for (const m of [b, c]) assert.deepEqual(Object.keys(m).sort(), [...keys].sort());
function image(dir: string, k: string, shot: Shot) {
  assert(/^[a-zA-Z0-9_-]+$/.test(k));
  const file = path(dir, k + '.png');
  assert.equal(
    createHash('sha256').update(readFileSync(file)).digest('hex'),
    shot.sha,
    'capture changed ' + file,
  );
  assert.equal(shot.identical, true, 'unstable frame ' + file);
  assert.deepEqual(shot.pose, a[k].pose, 'camera drift at ' + file);
  assert.equal(shot.pose.width, shot.info.width, file);
  assert.equal(shot.pose.height, shot.info.height, file);
  return file;
}
function decode(file: string, bytes: number) {
  const rgb = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', file, '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'],
    { maxBuffer: bytes + 64000 },
  );
  assert.equal(rgb.length, bytes);
  return rgb;
}
const chapters: Record<string, ReturnType<typeof initial>> = {};
function initial() {
  return {
    frames: 0,
    exact: 0,
    pixels: 0,
    different: 0,
    largerThanOne: 0,
    peak: 0,
    changedPresentation: 0,
  };
}
const total = initial();
const rows = [];
for (const k of keys) {
  assert(a[k], 'Missing baseline frame ' + k);
  const old = image(before, k, a[k]),
    now = image(current, k, b[k]);
  if (c) image(after, k, c[k]);
  const chapter = k.split('-')[0];
  if (same)
    assert.deepEqual(
      approach(a, k),
      approach(b, k),
      'Different LOD approach at ' + k + ' — replay the preceding cameras',
    );
  const { width, height } = a[k].pose;
  const pixels = width * height;
  const exact = a[k].sha === b[k].sha,
    changedPresentation = !!c && a[k].sha !== c[k].sha;
  let different = 0,
    largerThanOne = 0,
    peak = 0,
    offset = 0,
    squared = 0;
  if (!exact) {
    const left = decode(old, pixels * 3),
      right = decode(now, pixels * 3);
    for (let i = 0; i < left.length; i += 3) {
      let d = 0;
      for (let j = i; j < i + 3; j++) {
        const v = Math.abs(left[j] - right[j]);
        d = Math.max(d, v);
        squared += v * v;
      }
      if (d > 0) different++;
      if (d > 1) largerThanOne++;
      if (d > peak) {
        peak = d;
        offset = i / 3;
      }
    }
  }
  rows.push({
    frame: k,
    chapter,
    pixels,
    exact,
    different,
    largerThanOne,
    peak,
    changedPresentation,
    at: peak ? [offset % width, Math.floor(offset / width)] : null,
    rms: Math.sqrt(squared / (pixels * 3)),
  });
  for (const group of [total, (chapters[chapter] ??= initial())]) {
    group.frames++;
    group.pixels += pixels;
    group.exact += Number(exact);
    group.changedPresentation += Number(changedPresentation);
    group.different += different;
    group.largerThanOne += largerThanOne;
    group.peak = Math.max(group.peak, peak);
  }
}
writeFileSync(
  path(output, same ? 'same-mode.json' : 'comparison.json'),
  JSON.stringify(
    { before, current, after: c ? after : undefined, total, chapters, rows },
    null,
    2,
  ) + '\n',
);
console.table(chapters);
console.log(total);
if (same) {
  // Subsets must be explicitly selected during capture. Catch isolated
  // missing detail as well as widespread contrast or material drift.
  console.table(
    rows
      .filter((r) => !r.exact)
      .sort((a, b) => b.rms - a.rms)
      .slice(0, 8),
  );
  for (const row of rows)
    assert(row.peak <= 2 && row.rms <= 0.05, 'Inspect rendering change at ' + row.frame);
} else {
  assert.equal(total.changedPresentation, total.frames, 'an enhanced frame matched the original');
}
if (paint) {
  assert.equal(total.frames, 206);
  assert(total.peak <= 2, 'Inspect large differences in the paint timing control');
}
