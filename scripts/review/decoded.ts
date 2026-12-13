// Validate the delivered encodes, independently of the compositor.
// Decode all frames, compare each side with the independent video using
// area-averaged luma, and require the corresponding decoded stereo output.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { takes } from './catalogue';
import { root, type Recording } from './files';

const w = 80,
  h = 45;
export const decode = (file: string, ...args: string[]) =>
  execFileSync(
    'ffmpeg',
    ['-nostdin', '-v', 'error', '-xerror', '-threads', '4', '-i', file, ...args, 'pipe:1'],
    { maxBuffer: 48 << 20 },
  );

function analyse(dir: string, name: string, frames: number) {
  const file = join(dir, name + '.mp4'),
    count = name === 'together' ? 2 : 1;
  const image = decode(
    file,
    '-map',
    '0:v:0',
    '-vf',
    `scale=${w * count}:${h}:flags=area,format=gray`,
    '-fps_mode',
    'passthrough',
    '-f',
    'rawvideo',
  );
  assert.equal(image.length, frames * w * h * count, file + ' decoded frames');
  const sums = decode(
    file,
    '-map',
    '0:a',
    '-c:a',
    'pcm_s16le',
    '-hash',
    'SHA256',
    '-f',
    'streamhash',
  ).toString();
  const stereo = Array.from(sums.matchAll(/SHA256=([0-9a-f]{64})/gi), (m) => m[1]);
  assert.equal(stereo.length, count, file + ' decoded audio tracks');
  return { image, stereo, sha: createHash('sha256').update(readFileSync(file)).digest('hex') };
}

export function decodeTakes(at: string) {
  return takes.map(({ key }) => {
    const dir = join(at, key);
    const { frames, fps } = JSON.parse(
      readFileSync(join(dir, 'recording.json'), 'utf8'),
    ) as Recording;
    assert.equal(fps, 30);
    const pair = analyse(dir, 'together', frames);
    const views = ['classic', 'realistic'].map((name, side) => {
      const { image, stereo, sha } = analyse(dir, name, frames);
      assert.equal(pair.stereo[1 - side], stereo[0], key + ' ' + name + ' audio');
      let worst = 0,
        worstFrame = 0,
        total = 0;
      for (let f = 0; f < frames; f++) {
        let diff = 0;
        for (let y = 0; y < h; y++) {
          const row = (f * h + y) * w;
          const index = 2 * row + side * w;
          for (let x = 0; x < w; x++) diff += Math.abs(image[row + x] - pair.image[index + x]);
        }
        total += diff;
        if (diff > worst) {
          worst = diff;
          worstFrame = f;
        }
      }
      const maxMean = worst / (w * h);
      assert(maxMean < 4, key + ' ' + name + ' mismatch at ' + worstFrame + ' (' + maxMean + ')');
      return { name, sha, stereo: stereo[0], mean: total / image.length, maxMean, worstFrame };
    });
    assert.notEqual(pair.stereo[0], pair.stereo[1]);
    console.log(
      key,
      frames,
      'decoded frames, both stereo streams match. Max mean difference',
      views.map((v) => v.maxMean.toFixed(3)),
    );
    return { key, frames, fps, width: w, height: h, sha: pair.sha, views };
  });
}

if (import.meta.main) {
  const dir = process.argv[2] || root;
  const rows = decodeTakes(dir);
  if (process.argv[2]) {
    assert.deepEqual(rows, JSON.parse(readFileSync(join(dir, 'decoded.json'), 'utf8')));
  } else writeFileSync(join(dir, 'decoded.json'), JSON.stringify(rows, null, 2) + '\n');
}
