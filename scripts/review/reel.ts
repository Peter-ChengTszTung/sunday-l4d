// A portable one-minute cut of the six simultaneous recordings.
// No overlays or extra soundtrack. Both mixes follow the same frame edits.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { root, type Recording } from './files';
import { decode } from './decoded';

const plan: [string, string, number, number, string][] = [
  ['street-run', 'radio', 14, 12, 'First call'],
  ['help', 'down', 30, 11, 'Cover and revive'],
  ['returning', 'reach', 14, 6, 'Roles reversed'],
  ['diesel', 'drum', 14, 6, 'Handoff'],
  ['diesel', 'delivery', 10, 5, 'Last pump'],
  ['tunnel', 'bubble3', 80, 10, 'Tunnel'],
  ['weighbridge', 'contact', 66, 10, 'Weighbridge'],
];
const fps = 30,
  rate = 48000;
const args: string[] = [],
  filters: string[] = [],
  parts: string[] = [];
let seconds = 0,
  meta = ';FFMETADATA1\ntitle=Chibi Outbreak | Classic and Realism\n';
const cuts = plan.map(([dir, cue, lead, duration, label], i) => {
  const data = JSON.parse(readFileSync(join(root, dir, 'recording.json'), 'utf8')) as Recording;
  const moment = data.cues.find((c) => c.name === cue);
  assert(moment && data.fps === fps && data.frames >= duration * fps);
  const start = Math.min(Math.max(0, moment.at - lead), data.frames - duration * fps);
  const stop = start + duration * fps;
  assert(moment.at >= start && moment.at < stop);
  args.push('-threads', '2', '-i', join(root, dir, 'together.mp4'));
  // Keep every cut on the source video clock. 1600 audio samples per frame.
  filters.push(`[${i}:v]trim=start_frame=${start}:end_frame=${stop},setpts=PTS-STARTPTS[v${i}]`);
  for (const t of [0, 1]) {
    filters.push(
      `[${i}:a:${t}]atrim=start_sample=${(start * rate) / fps}:end_sample=${(stop * rate) / fps},asetpts=PTS-STARTPTS,afade=t=in:d=0.025,afade=t=out:st=${duration - 0.04}:d=0.04[a${i}_${t}]`,
    );
  }
  parts.push(`[v${i}][a${i}_0][a${i}_1]`);
  const time = seconds;
  seconds += duration;
  meta += `[CHAPTER]\nTIMEBASE=1/1000\nSTART=${time * 1000}\nEND=${seconds * 1000}\ntitle=${label}\n`;
  return { dir, cue, label, time, duration, start, stop };
});
export type Cuts = typeof cuts;
assert.equal(seconds, 60);
filters.push(parts.join('') + `concat=n=${cuts.length}:v=1:a=2[v][r][c]`);
const path = join(root, 'one-minute.mp4');
execFileSync(
  'ffmpeg',
  [
    '-hide_banner',
    '-loglevel',
    'error',
    '-xerror',
    '-y',
    ...args,
    '-f',
    'ffmetadata',
    '-i',
    'pipe:0',
    '-filter_complex_threads',
    '3',
    '-filter_complex',
    filters.join(';'),
    '-map',
    '[v]',
    '-map',
    '[r]',
    '-map',
    '[c]',
    '-map_metadata',
    String(cuts.length),
    '-map_chapters',
    String(cuts.length),
    '-r:v',
    String(fps),
    '-fps_mode:v',
    'cfr',
    '-c:v',
    'libx264',
    '-threads',
    '5',
    '-preset',
    'veryfast',
    '-crf',
    '20',
    '-pix_fmt',
    'yuv420p',
    '-g',
    '60',
    '-force_key_frames',
    cuts.map((c) => c.time).join(','),
    '-movflags',
    '+faststart',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-ar',
    String(rate),
    '-metadata:s:a:0',
    'handler_name=Realism',
    '-metadata:s:a:1',
    'handler_name=Classic',
    '-disposition:a:0',
    'default',
    '-disposition:a:1',
    '0',
    path,
  ],
  { input: meta },
);
const probe = JSON.parse(
  execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'stream=codec_type,codec_name,width,height,duration,nb_frames,channels,sample_rate:stream_tags=handler_name:stream_disposition=default',
      '-show_chapters',
      '-of',
      'json',
      path,
    ],
    { encoding: 'utf8' },
  ),
);
const [video, real, sharp] = probe.streams;
assert.equal(+video.duration, seconds);
assert.deepEqual(
  [video.codec_name, video.width, video.height, +video.nb_frames],
  ['h264', 2560, 720, 1800],
);
for (const s of [real, sharp])
  assert.deepEqual(
    [s.codec_name, s.channels, +s.sample_rate, +s.duration],
    ['aac', 2, rate, seconds],
  );
assert.deepEqual(
  [
    real.tags.handler_name,
    sharp.tags.handler_name,
    real.disposition.default,
    sharp.disposition.default,
  ],
  ['Realism', 'Classic', 1, 0],
);
assert.deepEqual(
  probe.chapters.map((c: { start_time: string; tags: { title: string } }) => [
    +c.start_time,
    c.tags.title,
  ]),
  cuts.map((c) => [c.time, c.label]),
);
// Re-read the compressed edit against the underlying pairs. Require
// frame correspondence and a high audio correlation at zero offset.
// Cue boundaries exclude the short intentional sound fades.
const width = 160,
  height = 45,
  stride = width * height;
function read(file: string) {
  const pixels = decode(
    file,
    '-map',
    '0:v:0',
    '-vf',
    `scale=${width}:${height}:flags=area,format=gray`,
    '-fps_mode',
    'passthrough',
    '-f',
    'rawvideo',
  );
  const mixes = [0, 1].map((i) =>
    decode(file, '-map', '0:a:' + i, '-ar', String(rate), '-f', 's16le'),
  );
  return { pixels, mixes };
}
const edited = read(path);
assert.equal(edited.pixels.length, seconds * fps * stride);
const checks = cuts.map(({ dir, start, duration, label, time }) => {
  const source = read(join(root, dir, 'together.mp4'));
  let maxMean = 0;
  for (let frame = 0; frame < duration * fps; frame++) {
    let diff = 0;
    const a = (start + frame) * stride,
      b = (time * fps + frame) * stride;
    for (let i = 0; i < stride; i++) diff += Math.abs(source.pixels[a + i] - edited.pixels[b + i]);
    maxMean = Math.max(maxMean, diff / stride);
  }
  assert(maxMean < 4, label + ' frame mismatch ' + maxMean);
  const correlation = source.mixes.map((samples, i) => {
    let energyA = 0,
      energyB = 0,
      dot = 0;
    const sourceOffset = ((start * rate) / fps) * 4,
      destOffset = time * rate * 4;
    for (let j = rate * 0.1 * 4; j < (duration - 0.1) * rate * 4; j += 2) {
      const a = samples.readInt16LE(sourceOffset + j),
        b = edited.mixes[i].readInt16LE(destOffset + j);
      dot += a * b;
      energyA += a * a;
      energyB += b * b;
    }
    const score = dot / Math.sqrt(energyA * energyB);
    assert(score > 0.93, label + ' stereo mismatch ' + i + ' ' + score);
    return score;
  });
  console.log(
    label,
    maxMean.toFixed(3),
    correlation.map((v) => v.toFixed(4)),
  );
  return { label, maxMean, correlation };
});
const sha = createHash('sha256').update(readFileSync(path)).digest('hex');
writeFileSync(
  join(root, 'one-minute.json'),
  JSON.stringify({ sha, cuts, probe, checks }, null, 2) + '\n',
);
console.log(
  'Verified',
  path,
  seconds,
  's',
  video.nb_frames,
  'frames',
  cuts.length,
  'chapters, two stereo tracks',
);
