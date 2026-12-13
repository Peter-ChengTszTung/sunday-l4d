// Index unprocessed stereo output from the game's own AudioContext.
// One waveform per channel. The short columns are peaks on a common
// -60 to 0 dBFS scale so quiet interiors retain their relative levels.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { CHAPTERS, chapterNo } from '../../shared/chapters';
import type { Card, Track } from './reader';
import { root, shot, ref, raw } from './files';

const catalogue = [
  [
    'reference',
    'Across the threshold',
    'ch1-1',
    'The same event sequence through each game mixer. Switch between Sharp and Realistic to follow the same cue. The steps, left and right calls, room transition, combat and recovery are triggered on a controlled listener.',
  ],
  [
    'foley',
    'Footsteps and impacts',
    'ch2-7',
    'Four steps on each of eleven surfaces, then a crouch, paired impacts to the right and left, a landing and a fall. Music and ambience are muted.',
  ],
  [
    'calls',
    'Breathing and infected calls',
    'ch1-12',
    'Single infected calls, a group response and four survivor voices. The final passage follows exertion, injury and recovery. Music and ambience are muted.',
  ],
  [
    'fields',
    'Air along the route',
    'ch5b-5',
    'The environmental layers for all eight maps in order. Each exterior gives way to a covered space, including the tunnel in chapter 5. Fixed sources and music are muted to isolate the ambience.',
  ],
  [
    'score',
    'Music under pressure',
    'ch4-5',
    'Music in isolation, from exploration through escalating danger, siege, rescue and departure. The last section restarts the score in the final map.',
  ],
  [
    'radio',
    'Radio traffic',
    'ch1-0',
    'Three synthesised radio signatures, an interruption and a muted call. The radio conveys cadence and speaker identity. The words appear in subtitles during play.',
  ],
  [
    'ears',
    'Space and direction',
    'ch5a-8',
    'Controlled broadband pulses test listener rotation, occlusion and reflections. The muted passages at the end are intentional. Start at low volume.',
  ],
] as const;
type Mark = { name: string; t: number; L: number; R: number; peak: number };
type Log = {
  summary: {
    duration: number;
    sampleRate: number;
    missing: number;
    health: number[];
    clips: number;
    truePeak: number;
    integrated: number;
    checked: number;
  };
  takes: Mark[];
};
function cueName(s: string) {
  if (s === 'room fire') return 'Indoors';
  if (s === 'near fire') return 'Close shot';
  if (s === 'distant fire') return 'Distant shot';
  const map = /^(open|roof)-(\d+)$/.exec(s);
  if (map)
    return (
      chapterNo(CHAPTERS[Number(map[2])].index) + ' ' + (map[1] === 'open' ? 'outside' : 'inside')
    );
  const name = s
    .replace('impact/', 'impact · ')
    .replace('turn1', 'turn away')
    .replace('turn2', 'turn back')
    .replace(/(survivor)(\d)/, (_, key: string, i: string) => key + ' ' + (Number(i) + 1));
  return name[0].toUpperCase() + name.slice(1);
}
function index(id: string, label: string, links: Card['evidence']): Track {
  const dir = 'sound-' + id;
  const { summary: s, takes } = raw<Log>(dir + '/master.json');
  assert.deepEqual(s.health, [0, 0, 0], dir);
  assert.equal(s.clips + s.missing, 0, dir);
  assert(Number.isFinite(s.integrated) && Number.isFinite(s.truePeak), dir);
  const source = ref(label, dir + '/master.wav');
  const buffer = readFileSync(join(root, source.path));
  assert.equal(buffer.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buffer.readUInt16LE(20), 3);
  assert.equal(buffer.readUInt16LE(22), 2);
  assert.equal(buffer.readUInt32LE(24), s.sampleRate);
  const frames = (buffer.length - 44) / 8;
  assert.equal(frames, Math.round(s.duration * s.sampleRate));
  assert(s.checked >= frames - 0.05 * s.sampleRate);
  const bins = 1200,
    wave = [Array<number>(bins), Array<number>(bins)];
  for (let k = 0; k < bins; k++) {
    const start = Math.floor((k * frames) / bins),
      end = Math.floor(((k + 1) * frames) / bins);
    for (let ch = 0; ch < 2; ch++) {
      let peak = 0;
      for (let f = start; f < end; f++)
        peak = Math.max(peak, Math.abs(buffer.readFloatLE(44 + (2 * f + ch) * 4)));
      assert(Number.isFinite(peak) && peak < 1);
      wave[ch][k] = Math.max(0, Math.round(100 + (100 / 3) * Math.log10(Math.max(0.001, peak))));
    }
  }
  const cues = takes.map((q, i) => {
    assert(q.t >= -0.1 && q.t < s.duration && (!i || q.t > takes[i - 1].t));
    return {
      label: cueName(q.name),
      time: Math.max(0, q.t),
      l: Math.round(q.L),
      r: Math.round(q.R),
    };
  });
  links.push(
    ref(label + ' levels', dir + '/master.json'),
    ref(label + ' mixer', dir + '/sound.json'),
  );
  return {
    ...source,
    wave,
    cues,
    duration: s.duration,
    rate: s.sampleRate,
    integrated: s.integrated,
    truePeak: s.truePeak,
  };
}
export function listeningRoom(cards: Card[], preview: boolean) {
  for (const [key, title, poster, note] of catalogue) {
    const mixers = key === 'reference' ? ['original', 'reference'] : [key];
    if (preview && mixers.some((m) => !existsSync(join(root, 'sound-' + m + '/master.json'))))
      continue;
    const evidence: Card['evidence'] = [];
    const audio = mixers.map((m) => index(m, m === 'original' ? 'Sharp' : 'Realistic', evidence));
    const selected = audio.at(-1)!;
    for (const m of audio)
      assert.deepEqual(
        m.cues.map((q) => q.label),
        selected.cues.map((q) => q.label),
      );
    const art = shot('realistic-final', poster, 'Scene');
    cards.push({
      section: 'Audio',
      group: 'Live mixer',
      key: 'listen-' + key,
      title,
      number: selected.duration.toFixed(1) + ' seconds',
      note,
      images: [art.source],
      caption: selected.rate / 1000 + ' kHz · stereo · 32-bit float',
      width: art.width,
      height: art.height,
      evidence,
      audio,
    });
  }
}
