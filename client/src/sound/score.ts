/** Original score. The simulation supplies cues, never time. Schedule
 * slightly ahead on the sound device and let each cue finish naturally. */
import type { Instrument } from './instruments';
import { randomStream } from './random';
import type { Listener } from '../audio';
type Play = (i: Instrument, at: number, gain: number, step: number, pan: number) => void;
export type Cue = 'down' | 'rescue' | 'goal' | 'pursuit' | 'win' | 'loss';

interface Book {
  key: number;
  bpm: number;
  figure: number[];
  roots: number[];
  solo: Instrument;
}
const chapters: Book[] = [
  // Downtown rain, a two-note call and a rest
  { key: 2, bpm: 107, figure: [7, 8, 2, 0, 12, 7, 3, 2], roots: [0, -5, -2, 0], solo: 'felt' },
  // Hospital and mall, alternating metal
  { key: -2, bpm: 103, figure: [12, 7, 13, 7, 8, 3, 0, 1], roots: [0, 1, 0, -5], solo: 'plate' },
  // Freight, displaced ostinato
  { key: 0, bpm: 116, figure: [0, 7, 6, 7, 2, 3, 7, 0], roots: [0, 0, -3, -2], solo: 'mute' },
  // School, broken chime
  { key: 5, bpm: 109, figure: [0, 3, 10, 7, 3, 8, 5, 2], roots: [0, -5, -4, -2], solo: 'wire' },
  // Viaduct
  { key: -1, bpm: 111, figure: [2, 7, 0, 5, 7, 10, 5, 0], roots: [0, 3, 0, -2], solo: 'mute' },
  // Coast road
  { key: 3, bpm: 118, figure: [7, 2, 14, 12, 3, 2, 10, 0], roots: [0, -2, 0, -5], solo: 'wire' },
  // Boardwalk, water
  { key: 1, bpm: 105, figure: [12, 2, 7, 10, 5, 8, 3, 0], roots: [0, -5, -2, 1], solo: 'plate' },
  // Park, fragments of a carousel
  { key: 4, bpm: 121, figure: [7, 10, 3, 0, 1, 5, 3, 0], roots: [0, -5, -3, -4], solo: 'felt' },
];
const shelter: Book = {
  key: 0,
  bpm: 95,
  figure: [7, 8, 2, 0, 3, 10, 7, 2],
  roots: [0, -5, -2, 0],
  solo: 'wire',
};
const bpmChange = [-0.19, -0.032, 0.099, 0.183];
const rise = [0.129, 0.384, 0.732];
const fall = [0.063, 0.269, 0.544];

/** Hysteresis keeps the string and rhythm layers from chattering when
 * a moving horde is straddling the listener's audible range. */
export function danger(now: number, threshold: number, lock: number, pressure: number) {
  if (threshold < 3 && pressure >= rise[threshold]) return threshold + 1;
  if (threshold > 0 && now >= lock && pressure < fall[threshold - 1]) return threshold - 1;
  return threshold;
}
export class Score {
  private bar = 0;
  private division = 0;
  private lead = 0;
  private band = 0;
  private until = 0;
  private shotUntil = 0;
  private surgeUntil = 0;
  private end = false;
  private quiet = -1;
  private key = 0;
  private scene = -99;
  private next = 0;
  private ready = false;
  private missed = 0;
  private notes = 0;
  private random = randomStream(12);
  private book = shelter;
  constructor(private play: Play) {}
  reset() {
    this.ready = false;
    this.end = false;
    this.scene = -99;
    this.next = this.until = this.shotUntil = this.surgeUntil = 0;
    this.bar = this.band = this.lead = this.division = 0;
    this.quiet = -1;
  }
  status() {
    return {
      scene: this.scene,
      band: this.band,
      bar: this.bar,
      division: this.division,
      held: this.until,
      notes: this.notes,
      skips: this.missed,
      ended: this.end,
    };
  }
  combat(time: number) {
    this.shotUntil = time + 2.36;
  }
  cue(time: number, cue: Cue) {
    const t = time + 0.006;
    const key = this.key;
    const say = (i: Instrument, offset: number, gain: number, step: number, pan = 0) =>
      this.play(i, t + offset, gain, step + key, pan);
    if (cue === 'pursuit') {
      this.surgeUntil = t + 6.41;
      say('swell', 0, 0.197, -2, -0.16);
      say('strike', 0.163, 0.124, -4, 0.35);
      say('bow', 0.146, 0.097, 5, 0.28);
    } else if (cue === 'goal') {
      say('felt', 0, 0.139, 2, -0.17);
      say('wire', 0.164, 0.119, 7, 0.337);
    } else if (cue === 'rescue') {
      say('felt', 0, 0.14, 0, 0.22);
      say('wire', 0.156, 0.124, 7, -0.28);
      say('bow', 0.136, 0.069, 2, 0.081);
    } else if (cue === 'down') {
      this.surgeUntil = t + 3;
      say('bass', 0.003, 0.198, -3);
      say('plate', 0.049, 0.102, -6, -0.137);
      say('swell', 0.025, 0.109, -5, 0.214);
    } else {
      this.end = true;
      const won = cue === 'win';
      say('bass', 0, 0.188, 0);
      say('bow', 0.018, 0.16, 0, -0.42);
      say('swell', 0.097, 0.139, won ? 7 : 1, 0.34);
      const notes = won ? [0, 2, 7, 14, 10, 12] : [1, 0, 7, 6, -2, -5];
      for (let j = 0; j < notes.length; j++)
        say(
          j % 3 === 0 ? 'felt' : 'wire',
          0.044 + [0, 0.38, 0.49, 1.04, 1.22, 1.927][j],
          0.185 - j * 0.013,
          notes[j],
          0.35 * (j % 2 ? 1 : -1),
        );
      say('plate', 1.937, 0.083, won ? 7 : -5, 0.254);
      say('bow', 1.323, 0.112, won ? 3 : -5, 0.428);
    }
  }
  update(now: number, ch: number, l: Listener, tension: number, warm: boolean) {
    if (!Number.isFinite(now + tension) || this.end) return;
    const scene = l.menu ? -2 : ch;
    if (this.scene !== scene) {
      this.scene = scene;
      this.book = chapters[scene] ?? shelter;
      this.random = randomStream(0x6aa95e ^ ((scene + 28) * 0x2485));
      this.key = this.book.key;
      this.quiet = -1;
      this.bar = this.division = this.lead = 0;
      this.band = 0;
      this.next = now + (this.ready ? 0.586 : 1.414);
      this.ready = true;
    }
    const pressure = l.dead
      ? 0
      : Math.max(
          tension,
          l.holdout ? 0.582 : 0,
          l.down || l.pinned ? 0.806 : 0,
          l.quiet !== undefined && !l.quietTripped ? 0.17 + l.quiet * 0.449 : 0,
          now < this.surgeUntil ? 0.833 : now < this.shotUntil ? 0.248 : 0,
        );
    const band = danger(now, this.band, this.until, pressure);
    if (band !== this.band) {
      const grow = band > this.band;
      this.band = band;
      this.until = now + (grow ? 3.87 : 2.17);
      if (grow) this.quiet = -1;
    }
    if (!warm && this.next - now < 0.16 && now < 1.72) return;
    // A suspended or backgrounded tab never attempts to replay a backlog.
    if (this.next < now - 0.007) {
      this.next = now + 0.068;
      this.missed++;
    }
    while (this.next < now + 0.217) {
      const step = this.division,
        bar = this.bar;
      const beat = 30 / (this.book.bpm * (1 + bpmChange[band]));
      const moment = this.next;
      if (!l.dead || l.menu) this.beat(moment, bar, step, beat, pressure);
      this.next += beat;
      if (++this.division === 16) {
        this.division = 0;
        this.bar++;
      }
    }
  }
  private beat(t: number, bar: number, step: number, beat: number, pressure: number) {
    const r = this.random,
      b = this.band;
    const book = this.book;
    const root = this.key + book.roots[(bar >> 1) % book.roots.length];
    // Genuine silence between distant statements. Practice has no idle score.
    if (step === 0 && b === 0 && (bar === 0 || bar > this.quiet)) {
      this.quiet = bar + (bar === 0 ? 0 : r() > 0.55 ? 2 : 0);
    }
    if (b === 0 && (bar < this.quiet || this.scene === -1)) return;
    const say = (name: Instrument, amp: number, semi: number, pan: number, offset = 0) => {
      this.notes++;
      this.play(name, t + offset * beat, amp * (0.851 + 0.22 * r()), root + semi, pan);
    };
    const left = bar % 4 < 2 ? -0.392 : 0.392;
    const top = book.figure[this.lead];
    if (step === 0) {
      if (bar % 2 === 0 || b > 0) say('bow', 0.043 + 0.036 * pressure, 0, left * 0.619);
      if (b > 1 || (bar % 3 === 1 && r() > 0.361))
        say('swell', b > 1 ? 0.081 : 0.041, b === 3 ? 1 : 0, -left);
      if (b === 3 && r() > 0.49) say('plate', 0.052, 6, left, 0.146);
    }
    if (step === 8 && b > 0) {
      say('bow', b === 1 ? 0.049 : 0.065, b === 3 ? 1 : 7, -left, 0.083);
    }
    if (step === 2 || step === 11 || (step === 5 && b > 1)) {
      if (r() < (b === 0 ? 0.53 : b === 1 ? 0.61 : 0.76)) {
        say(
          book.solo,
          b === 0 ? 0.062 : 0.081,
          top,
          -left * (step === 5 ? 0.461 : 0.793),
          0.021 * r(),
        );
        this.lead = (this.lead + 1) % book.figure.length;
      }
    }
    if (b === 0) return;
    if (step === 0 || (step === 9 && b > 1) || (step === 14 && b === 3))
      say(
        'bass',
        b === 1 ? 0.066 : b === 2 ? 0.111 : 0.159,
        b === 3 && step === 14 ? -2 : 0,
        -0.052,
      );
    if (step === 7 && b >= 1 && r() > 0.286)
      say('rasp', b === 1 ? 0.019 : 0.036, b > 2 ? 2 : -4, -left, 0.03);
    if (b === 1) return;
    if ([0, 3, 6, 8, 11, 14].includes(step)) {
      const note = [0, 7, 0, 12, 0, 7, 0, 7, 0, 3, 1, 0, 0, 8, 0, 5][(step + bar * 3) % 16];
      say('mute', step % 2 ? 0.073 : 0.107, note, step % 2 ? -0.237 : 0.232);
    }
    if (step === 4 || step === 12 || (b === 3 && (step === 6 || step === 15))) {
      say(
        'strike',
        step === 4 || step === 12 ? 0.107 : 0.067,
        step === 15 ? 5 : 0,
        left * 0.462,
        0.022 * r(),
      );
    }
    if (b === 3 && step % 2 && r() > 0.47) say('rasp', 0.023, 3, -left, 0.032);
  }
}
