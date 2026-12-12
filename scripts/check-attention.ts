import assert from 'node:assert/strict';
import { Attention } from '../client/src/realism/attention';
import { envelope, Reading } from '../client/src/sound/reading';
import { rate, synthesize } from '../client/src/sound/pcm';
import { transmission } from '../client/src/sound/tract';
import { survivorLook, zombieLook } from '../client/src/realism/cast';
import { citizen } from '../client/src/realism/wardrobe';
import { B, encode } from '../client/src/realism/skeleton';
import { M } from '../client/src/realism/forge';

const take = transmission('team');
for (let i = 0; i < take.variants; i++) {
  const pcm = synthesize(take, i);
  const values = envelope(pcm, rate);
  assert(Math.max(...values) > 0.72 && Math.min(...values) === 0);
  assert(values.every((x) => x >= 0 && x <= 1));
  const mock = { sampleRate: rate, getChannelData: () => pcm };
  const line = new Reading('Mochi');
  line.cue(mock, 1, 0.849);
  line.cue(mock, 2.3, 1.257);
  const track = Array.from({ length: 361 }, (_, k) => line.at(k / 100));
  assert(track.every((x) => x >= 0 && x <= 1));
  assert(Math.max(...track.slice(0, 95)) === 0);
  assert(Math.max(...track.slice(95, 195)) > 0.668);
  assert(Math.max(...track.slice(195, 225)) === 0);
  assert(Math.max(...track.slice(225)) > 0.631);
  assert.equal(track.at(-1), 0);
}
assert(envelope(new Float32Array(rate), rate).every((n) => n === 0));
const a = new Attention(),
  here = { x: 1, y: 0, z: 3, id: 1 };
const target = { x: 0, y: 0, z: 1.74, id: 2 };
let frames = 0;
for (const fps of [24, 30, 60, 90, 120, 144]) {
  a.reset();
  let timer = 0;
  const play = (sec: number, wall = false) => {
    for (let m = 0; m < Math.ceil(sec * fps); m++) {
      a.begin();
      a.partner(here, 1.43, 0, target, 1.292, 0, { clear: () => !wall });
      a.advance('aim', timer, 1 / fps, 0, false, 0, 0, 0, false);
      timer += 1 / fps;
      frames++;
      assert(Math.abs(a.horizontal(a.yaw)) < 0.0045 && Math.abs(a.vertical(0, a.pitch)) < 0.0029);
      assert(a.jaw >= 0 && a.jaw < 0.19 && Math.abs(a.brow) < 0.006);
    }
  };
  target.x = 0;
  play(0.36, true);
  assert(Math.abs(a.yaw) < 0.05);
  play(0.37);
  assert(a.yaw > 0.314 && a.pitch < -0.011);
  target.x = 2;
  play(0.417);
  assert(a.yaw < -0.34, 'missed crossing at ' + fps);
  a.speech = 0.83;
  play(0.18);
  assert(a.jaw > 0.081 && a.brow > 0.002);
  a.speech = 0;
  play(0.26, true);
  assert(a.jaw < 0.014 && Math.abs(a.yaw) < 0.106);
  a.fire = 1;
  play(0.18);
  assert(a.squint > 0.22 && Math.abs(a.yaw) < 0.042);
  a.reset();
  assert.equal(a.yaw + a.jaw + a.speech + a.squint, 0);
}
// The two eye surfaces use complete lid transforms. A nonzero secondary
// weight would displace them by the iris coordinates stored in millimetres.
let vertices = 0;
for (let i = 0; i < 14; i++)
  for (const near of [true, false]) {
    const look = i < 8 ? survivorLook(i) : zombieLook(0, i - 8);
    const head = citizen(look, near).find((part) => part[1] === B.head)!;
    const { ids, skin } = encode([head]);
    let left = 0,
      right = 0;
    for (let k = 0; k < ids.length; k++) {
      const code = skin[k * 4 + 3],
        finish = Math.floor(code / 32);
      if (finish !== M.cornea && finish !== M.clouded) continue;
      assert.equal(code % 32, B.gaze);
      assert.equal(ids[k], B.lid);
      if (skin[k * 4] < 0) left++;
      else right++;
      assert(Math.abs(skin[k * 4]) > 20 && Math.abs(skin[k * 4]) < 40);
      assert(skin[k * 4 + 1] > 100 && skin[k * 4 + 1] < 109);
      vertices++;
    }
    assert(left === right && left > 16);
  }
console.log(
  take.variants,
  'vocal contours,',
  frames,
  'frames,',
  vertices,
  'corneal vertices verified',
);
