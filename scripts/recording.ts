// Local review only. Sample the actual desktop compositor on each side of
// one room and the digital stereo output of *that client's* running mix.
// No in-game recorder, pausing the game, microphone or dubbed soundtrack.
import { spawn, execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { listenAtOutput, saveOutput, loudness } from './audio-probe';
import type { Player } from './cooperative';

const fps = 30;
const tick = (epoch: number) => Math.round((epoch * fps) / 1000);
const epoch = (index: number) => index * (1000 / fps);
function quantile(a: number[], p: number) {
  const s = a.slice().sort((a, b) => a - b);
  return s[Math.floor(p * (s.length - 1))];
}
async function encode(args: string[], frames?: Iterable<Buffer>) {
  const child = spawn('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', '-y', ...args], {
    stdio: ['pipe', 'ignore', 'inherit'],
  });
  const exit = new Promise<void>((resolve, reject) => {
    child.on('error', reject);
    child.on('exit', (code) => (code === 0 ? resolve() : reject(Error('ffmpeg exit ' + code))));
  });
  if (!frames) child.stdin.end();
  await Promise.all([exit, frames && pipeline(Readable.from(frames), child.stdin)]);
}
function inspect(output: string, count: number, tracks: number) {
  const probe = JSON.parse(
    execFileSync(
      'ffprobe',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-show_entries',
        'stream=codec_type,codec_name,width,height,duration,nb_frames,channels,sample_rate',
        '-of',
        'json',
        output,
      ],
      { encoding: 'utf-8' },
    ),
  );
  const [video, ...audio] = probe.streams;
  assert.equal(video.codec_name, 'h264');
  assert.equal(+video.nb_frames, count);
  assert.equal(audio.length, tracks);
  for (const mix of audio) {
    assert.equal(mix.codec_name, 'aac');
    assert.equal(mix.channels, 2);
    assert(Math.abs(+mix.duration - count / fps) < 0.04, 'audio duration');
  }
  return probe.streams;
}
const h264 = [
  '-c:v',
  'libx264',
  '-preset',
  'fast',
  '-crf',
  '16',
  '-pix_fmt',
  'yuv420p',
  '-colorspace',
  'bt709',
  '-color_primaries',
  'bt709',
  '-color_trc',
  'bt709',
  '-movflags',
  '+faststart',
];
interface Frame {
  ms: number;
  data: Buffer;
}
export type Cue = (label: string) => Promise<void>;
interface CuePoint {
  name: string;
  at: number;
}
async function record(player: Player, dir: string) {
  const name = await player.call<string>('return g.presentation');
  assert(['classic', 'realistic'].includes(name));
  const stem = join(dir, name);
  const frames: Frame[] = [];
  let received = 0;
  const { page } = player;
  await listenAtOutput(page);
  await player.call(`
   const ctx=g.sound.ctx;
   q.tape=[];
   q.eventOffset=q.events.length;
   let last=performance.now();
   q.slow=[];
   q.captureFrame=()=>{
     const now=performance.now(),dt=now-last;
     last=now;
     if(dt<28)return;
     const state=engine.stats.frame;
     q.slow.push({end:performance.timeOrigin+now,dt,update:state.updateTime,render:state.renderTime,
       shaders:programs.length,zeds:g.zeds.size,horde:g.horde?.bodies,draws:engine.stats.drawCalls.total,
       hp:m.hp,snap:q.snaps,events:q.events.length-q.eventOffset,x:m.x,z:m.z});
   };
   engine.on('frameend',q.captureFrame);
   const sync=()=>{
     const ts=ctx.getOutputTimestamp?.();
     q.tape.push([performance.timeOrigin+performance.now(),ctx.currentTime,
       ts?.performanceTime+performance.timeOrigin,ts?.contextTime,
       q.snaps,q.events.length-q.eventOffset,g.zeds.size,engine.stats.frame.fps,
       m.x,m.y,m.z,m.yaw,m.pitch,m.st,m.hp,m.weapon,m.mag[m.weapon]]);
   };
   sync();
   q.captureTimer=setInterval(sync,125);
 `);
  const stop = await page.record((data, ms) => {
    received++;
    const last = frames.at(-1);
    if (last && ms < last.ms) return;
    // Bound memory. A common 30 Hz grid lets us keep the closest
    // presentation timestamp from either a 60 Hz or a slower stream.
    if (last && tick(last.ms) === tick(ms)) {
      const t = epoch(tick(ms));
      if (Math.abs(last.ms - t) > Math.abs(ms - t)) frames[frames.length - 1] = { ms, data };
      return;
    }
    if (frames.length >= fps * 90) throw Error('Take exceeds 90 s');
    frames.push({ ms, data });
  });
  return async () => {
    await stop();
    const state = await player.call<{
      clock: number[][];
      slow: Record<string, number>[];
      viewport: number[];
      events: unknown[][];
      room: string;
      errors: string[];
    }>(`
    clearInterval(q.captureTimer);
    engine.off('frameend',q.captureFrame);
    return {slow:q.slow,viewport:[innerWidth,innerHeight],clock:q.tape,events:q.events.slice(q.eventOffset),room:location.hash,errors:window.errors};
   `);
    assert.deepEqual(state.errors, []);
    const { summary, first } = await saveOutput(page, stem);
    assert(summary.peak > -60, 'silent recording');
    assert(frames.length > 3, 'no compositor frames');
    const offset = state.clock.map(([wall, render]) => wall - render * 1000);
    const heard = state.clock
      .filter((row) => row[2] && row[3])
      .map(([, , when, audio]) => when - audio * 1000);
    // Use the DAC timestamp where available, falling back to the WebAudio
    // render clock for headless backends with no output timestamp.
    const useOutput =
      heard.length >= 4 && Math.abs(quantile(heard, 0.5) - quantile(offset, 0.5)) < 240;
    const values = useOutput ? heard : offset;
    const waveZero = quantile(values, 0.5) + (first * 1000) / summary.sampleRate;
    const span = quantile(values, 0.95) - quantile(values, 0.05);
    const sync = {
      source: useOutput ? 'output' : 'context',
      waveZero,
      span,
      renderOffset: quantile(offset, 0.5),
      speakerOffset: quantile(heard, 0.5),
    };
    console.log(name, received, 'compositor frames', frames.length, 'kept, audio clock', sync);
    return {
      name,
      state,
      async publish(start: number, end: number, cues: CuePoint[]) {
        const samples = Math.round(((epoch(start) - waveZero) * summary.sampleRate) / 1000);
        const count = end - start;
        const stopAt = samples + Math.round((count * summary.sampleRate) / fps);
        assert(
          samples >= 0 && stopAt <= summary.duration * summary.sampleRate,
          'audio does not cover recording',
        );
        const delta: number[] = [],
          images: Buffer[] = [];
        let j = 0,
          held = 0;
        for (let i = start; i < end; i++) {
          const t = epoch(i);
          while (j + 1 < frames.length && frames[j + 1].ms - t < t - frames[j].ms) j++;
          delta.push(frames[j].ms - t);
          const picture = frames[j].data;
          if (picture === images.at(-1)) held++;
          images.push(picture);
        }
        for (const { name, at } of cues) {
          if (at >= 0 && at < images.length) writeFileSync(stem + '-' + name + '.jpg', images[at]);
        }
        const drift = delta.map(Math.abs);
        const stats = {
          count,
          received,
          held,
          ms95: quantile(drift, 0.95),
          msMax: Math.max(...drift),
          sync,
        };
        console.log(name, 'timing', stats);
        await encode(
          [
            '-f',
            'image2pipe',
            '-framerate',
            String(fps),
            '-c:v',
            'mjpeg',
            '-i',
            'pipe:0',
            '-i',
            stem + '.wav',
            '-map',
            '0:v',
            '-map',
            '1:a',
            '-vf',
            'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
            '-af',
            `atrim=start_sample=${samples}:end_sample=${stopAt},asetpts=PTS-STARTPTS`,
            ...h264,
            '-c:a',
            'aac',
            '-b:a',
            '224k',
            stem + '.mp4',
          ],
          images,
        );
        const streams = inspect(stem + '.mp4', count, 1);
        assert.deepEqual([streams[0].width, streams[0].height], state.viewport);
        const encoded = loudness(stem + '.mp4');
        assert(encoded && Number.isFinite(encoded.integrated));
        images.length = frames.length = 0;
        return { name, streams, stats, encoded, summary, delta, ...state };
      },
    };
  };
}

export async function film(dir: string, team: Player[], perform: (cue: Cue) => Promise<void>) {
  const recorders = await Promise.all(team.map((p) => record(p, dir)));
  await delay(630);
  const start = tick(Date.now());
  const cues: CuePoint[] = [];
  const cue = async (name: string) => {
    assert(/^[a-zA-Z0-9-]+$/.test(name));
    const at = tick(Date.now()) - start;
    cues.push({ name, at });
    console.log(name, 'at', at);
    await Promise.all(team.map((p) => p.call(`rec.mark(${JSON.stringify(name)})`)));
  };
  await cue('start');
  try {
    await perform(cue);
  } catch (e) {
    await Promise.allSettled(team.map((p) => p.shot('interrupted')));
    throw e;
  }
  const end = tick(Date.now());
  await delay(465);
  const raw = await Promise.all(recorders.map((stop) => stop()));
  assert(raw.every((c) => c.state.room === raw[0].state.room && c.state.room));
  const results = [];
  for (const source of raw) results.push(await source.publish(start, end, cues));
  let pair;
  if (team.length === 2) {
    assert.equal(new Set(results.map((s) => s.name)).size, 2);
    const file = join(dir, 'together.mp4');
    await encode([
      '-i',
      join(dir, 'classic.mp4'),
      '-i',
      join(dir, 'realistic.mp4'),
      '-filter_complex',
      '[0:v][1:v]hstack=inputs=2:shortest=1[pair]',
      '-map',
      '[pair]',
      '-map',
      '1:a',
      '-map',
      '0:a',
      ...h264,
      '-c:a',
      'copy',
      '-metadata:s:a:0',
      'handler_name=Realistic',
      '-metadata:s:a:1',
      'handler_name=Sharp',
      '-disposition:a:0',
      'default',
      '-disposition:a:1',
      '0',
      file,
    ]);
    pair = inspect(file, end - start, 2);
  }
  const data = { fps, start: epoch(start), frames: end - start, cues, results, pair };
  writeFileSync(join(dir, 'recording.json'), JSON.stringify(data, null, 2) + '\n');
  console.log(
    'Captured',
    data.frames,
    'frames at',
    fps,
    'fps with',
    results.length,
    'stereo mixes',
  );
  return data;
}
