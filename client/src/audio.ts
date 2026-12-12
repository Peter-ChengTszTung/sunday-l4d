// All sound is synthesised with WebAudio — no asset files to ship.
//
// The mix has separate effects, environmental, music, radio and UI trims.
// A positional event shares a filtered propagation delay, stereo head shadow
// and moving listener. Wet sends split before ear processing and after the
// category trim. Reflections and the world feed are sanitised independently.
// Radio and UI stay intelligible even when the world bus is muffled. The
// compressor is followed by a soft overload ceiling and the output analyser.
//
// NaN safety (players lost ALL sound mid-game: one NaN/Inf sample latches a shared IIR filter or the limiter at NaN
// forever). Every input to a SHARED stateful node passes a sanitizer worklet (non-finite → 0, clamp ±4) that reports
// what it replaced: `world` (into muffle), `verb` (into the convolvers), `amb` (into ambLP), `ui` and `master` (into the
// limiter). Analysers tap the master (pre) and limiter (post). A once-a-second watchdog heals: rebuild the whole graph
// on the same context, or a new AudioContext if that already failed recently, with backoff. `window.__audio` polls it.
//
// Chapter 5 (docs/ch5-contract.md) adds: a third reverb (a long tunnel with flutter echoes, only up inside Maple
// Tunnel), day beds for both maps, per-vehicle engine loops (`vehicle`), and three little loops driven by `update`:
// the Under-Bed's victim's struggle, the split switch's clock and the Espresso buzz.
// Chapter 6 (docs/ch6-contract.md) adds: Bubble Blaster + bubble pop, Wind-Up Duck ratchet/waddle/quack/pop, Splash Cannon
// water-jet loop + drown splash + steam wash, Pool Floatie boing/pop, Tooth Fairy jingle/giggle/trip/escape, Counting
// Sheep bleats/hop/windup/count/clink, `quiet` stealth tension drone + trip klaxon, Dream Wheel Ferris creak/hum, and
// Chapter 6 coastal boardwalk (`ch6a`) + foggy Snoozeland (`ch6b`) beds.
import {
  Soundfield,
  impulse,
  type PointSource,
  type RoomProbe,
  type Routing,
} from './sound/acoustics';
import { Bank } from './sound/bank';
import { type Recipe, clip } from './sound/pcm';
import {
  sole,
  cadence,
  contact,
  foley,
  type Ground,
  type ContactMaterial,
  type Step,
} from './sound/foley';
import { Mixer, ceiling } from './sound/mixer';
import { randomStream } from './sound/random';
import { WEAPONS, ZT, ZSTATE, FEAT, MEDS, TRAP, DUCK } from '../../shared/constants';
import { ESCORT_ST, CARRY_ST, SPLIT_ST, SPLIT, ESCORT } from '../../shared/quests';
import type { TrapSkin } from '../../shared/level';
import { BFX, SNORER } from '../../shared/bosses';
import { UNDERBED } from '../../shared/specials';

/** What the listener is doing; main.ts feeds this every frame through `update`. */
export interface Listener {
  speed?: number;
  crouch?: boolean;
  x: number;
  z: number;
  /** Floor height the listener is on (metres; multi-storey maps). Absent = 0. */ y?: number;
  /** Facing on the ground plane (unit vector). */ fx: number;
  fz: number;
  indoor: boolean;
  /** 0 healthy … 1 nearly dead. */ hurt: number;
  down: boolean;
  dead: boolean;
  pinned: boolean;
  /** Awake infected within ~22 m. */ threat: number;
  /** A holdout or crescendo is running. */ holdout: boolean;
  /** Inside a Midnight Snacker (PSTATUS.SWALLOWED): the world goes dark and wet, the belly bed plays. */ swallowed?: boolean;
  /** Your torch is on (a sitting Weeper in its beam gets agitated). */ torch?: boolean;
  /**
   * Inside a road tunnel: the long tunnel reverb, the sky bed shut out, the fans' roar. Absent: guessed from the
   * Snorer (in chapter 5-1, anywhere down the tube in front of him while he is snoring).
   */ tunnel?: boolean;
  /** Seconds of Espresso buzz left (PSTATUS.BUZZ). Absent: audio.ts keeps its own clock from `espresso()`. */ buzz?: number;
  /** Chapter 6 `quiet` step noise (0..1) while active; absent when not on a `quiet` step. */ quiet?: number;
  /** Chapter 6 `quiet` step tripped state. */ quietTripped?: boolean;
  /** Chapter 6 `ride` step progress (0..1) while the Dream Wheel is turning. */ ride?: number;
  /** Seated in a `ride` gondola (PSTATUS.RIDE). */ riding?: boolean;
}

interface Emit {
  /** Distance scale: 2 means it carries twice as far (`att(d / 2)`). */ reach?: number;
  /** Reverb send at close range (the send falls off slower than the dry signal). */ wet?: number;
  /** Random pitch spread (0.05 = ±5 %) so repeats never sound identical. */ jit?: number;
  /** Survives the voice cap (special-infected tells, your own gun). */ prio?: boolean;
  /** Walls muffle it (default true). */ occlude?: boolean;
}

/** Above this many live voices, quiet far sounds are dropped; at it, everything but `prio`. */
const MAX_VOICES = 90;
/** Vowel formant pairs (Hz): "ah", "oh", "oo", "uh". */
const VOWELS: readonly [number, number][] = [
  [650, 1080],
  [450, 800],
  [320, 900],
  [560, 1450],
];
/** Radio voice colour: Dot is a clean dispatcher, the squad are cheap walkie-talkies, the Voice is warbled and detuned. */
export type RadioVoice = 'dot' | 'team' | 'voice';
/** Per voice: carrier hiss level, crackle level, AM wobble depth, murmur pitch (Hz), syllable length range (s). */
const RADIO: Record<
  RadioVoice,
  { hiss: number; crack: number; am: number; mur: number; f0: number; syl: [number, number] }
> = {
  dot: { hiss: 0.09, crack: 0.035, am: 0.18, mur: 0.07, f0: 205, syl: [0.08, 0.17] },
  team: { hiss: 0.12, crack: 0.06, am: 0.28, mur: 0.06, f0: 290, syl: [0.07, 0.15] },
  voice: { hiss: 0.14, crack: 0.05, am: 0.45, mur: 0.05, f0: 175, syl: [0.16, 0.34] },
};
/**
 * Snoozle's lullaby (Brahms' "Wiegenlied" in C, the alarm car's register): [eighth note from the pickup, Hz, length
 * in eighths]. 50 eighths, so it loops every 25 car pulses; the nightlight plays the first 20 an octave up.
 */
const CAR_TUNE: readonly (readonly [number, number, number])[] = [
  [0, 659, 1],
  [1, 659, 1],
  [2, 784, 3],
  [5, 659, 1],
  [6, 659, 2],
  [8, 784, 4],
  [12, 659, 1],
  [13, 784, 1],
  [14, 1047, 2],
  [16, 988, 3],
  [19, 880, 1],
  [20, 880, 2],
  [22, 784, 2],
  [24, 587, 1],
  [25, 659, 1],
  [26, 698, 2],
  [28, 587, 2],
  [30, 587, 1],
  [31, 659, 1],
  [32, 698, 4],
  [36, 587, 1],
  [37, 698, 1],
  [38, 988, 1],
  [39, 880, 1],
  [40, 784, 2],
  [42, 988, 2],
  [44, 1047, 6],
];
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
const pick = <T>(xs: readonly T[]): T => xs[(Math.random() * xs.length) | 0];
const fin = Number.isFinite;
const noop = (): void => {
  /* ignore */
};
/** A duration off the wire: `v` if it is a sane number of seconds, else `def`. */
const dur = (v: number, def: number, max = 10): number =>
  fin(v) && v > 0.05 ? Math.min(max, v) : def;
/** A trap's or a switch's place as a map key (they never move). */
const spot = (x: number, z: number): string => `${Math.round(x * 4)},${Math.round(z * 4)}`;
/** The engine loop of one escorted vehicle (`Sfx.vehicle`): its own positional chain, steered from `update`. */
interface Engine {
  x: number;
  z: number;
  y: number | null;
  speed: number;
  /** Cars in the vehicle it was built for (a convoy adds the trucks' deeper engine). */ cars: number;
  /** ctx time of the last feed, and (fallback, no feed) the time it keeps idling until. */ seen: number;
  hold: number;
  out: GainNode;
  lp: BiquadFilterNode;
  pan: StereoPannerNode;
  dry: GainNode;
  send: GainNode;
  tone: BiquadFilterNode;
  fire: OscillatorNode[];
  knock: OscillatorNode;
  road: GainNode;
  srcs: AudioScheduledSourceNode[];
  occ: boolean;
  occT: number;
}

/**
 * The sanitizer worklet, loaded from a Blob URL (no extra file for Vite to bundle). Stereo in, stereo out: non-finite
 * samples become 0 (`v - v` is 0 only for finite v), the rest are clamped to ±4. It posts how many it replaced, at most
 * once a second. No allocation in `process` (the post is a number, once a second at most).
 */
const SANITIZE_SRC = `
class SfxSanitize extends AudioWorkletProcessor {
  constructor() { super(); this.bad = 0; this.sent = -1; }
  process(inputs, outputs) {
    const inp = inputs[0], out = outputs[0];
    if (inp && inp.length) {
      let bad = 0;
      for (let ch = 0; ch < out.length; ch++) {
        const i = inp[ch < inp.length ? ch : 0], o = out[ch];
        for (let n = 0; n < o.length; n++) {
          const v = i[n];
          if (v - v !== 0) { o[n] = 0; bad++; } else o[n] = v > 4 ? 4 : v < -4 ? -4 : v;
        }
      }
      this.bad += bad;
    } else for (let ch = 0; ch < out.length; ch++) out[ch].fill(0);
    if (this.bad > 0 && currentTime - this.sent >= 1) { this.port.postMessage(this.bad); this.bad = 0; this.sent = currentTime; }
    return true;
  }
}
registerProcessor('sfx-sanitize', SfxSanitize);
`;
/** Where a sanitizer sits (the shared node it protects), or `out`/`pre` (analyser taps) and `stall` (the clock stopped). */
type Bus = 'world' | 'verb' | 'amb' | 'ui' | 'master' | 'out' | 'pre' | 'stall';
/** A sanitizer slot: `from` feeds `to` directly until the worklet has loaded, then through `node`. */
interface Guard {
  bus: Bus;
  from: AudioNode;
  to: AudioNode;
  node: AudioWorkletNode | null;
}
/** One sound in the culprit ring: method, ctx time, arguments, and (for positional ones) distance and pitch jitter. */
interface Recent {
  t: number;
  name: string;
  args: unknown[];
  d?: number;
  pj?: number;
  bad?: string;
  err?: string;
}
interface Trip {
  bus: Bus;
  what: string;
  t: number;
  at: string;
  state: string;
  voices: number;
  healed: string;
}
const RING = 40;
/** Methods not wrapped for the culprit ring (cheap per-frame calls and the safety machinery itself). */
const QUIET = new Set([
  'constructor',
  'unlock',
  'setMuted',
  'setScene',
  'at',
  'att',
  'vehicle',
  'ducks',
  'ferris',
  'every',
  'gain',
  'track',
  'impulse',
  'wrap',
  'note',
  'fresh',
  'graph',
  'teardown',
  'guard',
  'splice',
  'loadWorklet',
  'report',
  'trip',
  'rebuild',
  'watch',
  'scan',
  'armGesture',
  'hook',
  'recent',
  'snapshot',
  'flag',
  'debugApi',
  'bedNoise',
  'bedTone',
  'lfo',
]);

export class Sfx {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  /** 4 s of decorrelated stereo noise for the looping beds (a 1 s loop is audible as a pattern). */
  private wide!: AudioBuffer;
  /** 2 s of sparse clicks and pops for radio crackle. */
  private crackle!: AudioBuffer;
  muted = false;
  /**
   * Set by main.ts: true when a wall (or a floor slab) stands between the listener and (x, z). `y` is the
   * floor height the sound was made on (see `at`), or null when the caller didn't say.
   */
  occluded: ((x: number, z: number, y: number | null) => boolean) | null = null;
  /** Floor height of the next positional sound (see `at`); read and cleared by the next `emit`. */
  private srcY: number | null = null;

  readonly mix = new Mixer();
  groundAt?: (x: number, y: number, z: number) => Ground;
  private bank!: Bank;
  private held?: Listener;
  private events = { contacts: 0, steps: 0, infected: 0, landings: 0, falls: 0, lastFloor: '' };
  /** The active level and its current doors supply the reflection distances. */
  probe: RoomProbe | null = null;
  private outputNode!: WaveShaperNode;
  private space!: Soundfield;
  private emitting?: PointSource;
  private environment!: Routing;
  private effects!: Routing;
  private inBed = false;
  private radio!: GainNode;
  private personal!: GainNode;
  private score!: GainNode;
  private world!: GainNode;
  private local!: GainNode;
  private ui!: GainNode;
  private muffle!: BiquadFilterNode;
  private verbIn!: GainNode;
  private verbOut!: GainNode;
  private verbRoom!: GainNode;
  /** The tunnel reverb's return (0 unless you are in a tunnel: `update`). */
  private verbTunnel!: GainNode;
  private duck!: GainNode;
  private talk!: GainNode;
  private ambLP!: BiquadFilterNode;
  private hordeG!: GainNode;
  private tensionG!: GainNode;
  private dissG!: GainNode;
  /** Where helper voices connect and a pitch multiplier; both are set for the duration of `emit`. */
  private out!: AudioNode;
  private pj = 1;
  private voices = 0;
  private lis: Listener = {
    x: 0,
    z: 0,
    fx: 0,
    fz: -1,
    indoor: false,
    hurt: 0,
    down: false,
    dead: false,
    pinned: false,
    threat: 0,
    holdout: false,
  };
  /** Chapter index whose ambience should play (-1 = the shooting range), and the one that is built. */
  private scene = -2;
  private built = -2;
  private bed: {
    srcs: AudioScheduledSourceNode[];
    out: GainNode;
    outdoor: GainNode;
    indoor: GainNode;
    /** In a tunnel (scene 4). */ tunnel?: GainNode;
  } | null = null;
  private ambT = 6;
  private dripT = 0;
  private beatT = 0;
  private ctlT = 0;
  private shell = 0;
  private tension = 0;
  /** Scheduled reload foley, cut short if the reload is cancelled. */
  private pending: AudioScheduledSourceNode[] = [];
  /** The radio line playing now: its output gain and every source to stop when it ends. */
  private line: { out: GainNode; srcs: AudioScheduledSourceNode[]; voice: RadioVoice } | null =
    null;

  // ------------------------------------------------------------------ NaN safety and diagnostics (see the top)
  /** Shared-filter fronts: everything bound for muffle / ambLP enters here, then the sanitizer. */
  private muffleIn!: GainNode;
  private ambIn!: GainNode;
  private lim!: DynamicsCompressorNode;
  /** Reverb impulses (street, room, tunnel), made with the context. */
  private irs!: [AudioBuffer, AudioBuffer, AudioBuffer];
  /** The horde murmur and tension drone sources (built with the graph, stopped when it is rebuilt). */
  private core: AudioScheduledSourceNode[] = [];
  private guards: Guard[] = [];
  /** The sanitizer module has loaded on this context. */
  private sanOk = false;
  private taps: { pre: AnalyserNode; post: AnalyserNode } | null = null;
  private tapBuf = new Float32Array(512);
  /** Bumped per AudioContext, so `onended` from a closed context's voices can't touch the count. */
  private epoch = 0;
  /** Samples the sanitizers replaced; trips (sanitizer reports, analyser hits, a stuck clock); graph rebuilds. */
  private nonFinite = 0;
  private trips = 0;
  private rebuilds = 0;
  private lastTrip: Trip | null = null;
  /** Per bus: when it last reported and how many reports in a row (they come about a second apart). */
  private streak = new Map<Bus, { at: number; n: number }>();
  private warned = new Set<Bus>();
  /** performance.now() of the last rebuild, the backoff before the next one may run, the last console warning. */
  private healAt = -1e9;
  private healGap = 2000;
  private warnAt = -1e9;
  private errAt = -1e9;
  /** Stuck-clock detector: wall and ctx clocks at the last check, checks in a row the ctx clock barely moved. */
  private wallAt = 0;
  private ctxAt = 0;
  private stalls = 0;
  private hooked = false;
  private armed = false;
  /** The culprit ring: the last RING sound calls. Only the outermost call is recorded; `rec` is the one running. */
  private log: Recent[] = [];
  private logI = 0;
  private depth = 0;
  private rec: Recent | null = null;
  /** For the perf panel: main.ts hangs this on app.stats.audio, gfxui.ts draws the rows. */
  readonly perf: { readonly voices: number; readonly trips: number; readonly running: number };

  constructor() {
    const s = this;
    this.perf = {
      get voices() {
        return s.voices;
      },
      get trips() {
        return s.trips;
      },
      get running() {
        return s.ctx?.state === 'running' ? 1 : 0;
      },
    };
    // Wrap every sound method so its outermost call lands in the culprit ring (name, ctx time, arguments).
    const me = this as unknown as Record<string, unknown>;
    for (const k of Object.getOwnPropertyNames(Sfx.prototype)) {
      const d = Object.getOwnPropertyDescriptor(Sfx.prototype, k);
      if (QUIET.has(k) || !d || typeof d.value !== 'function') continue;
      me[k] = this.wrap(k, d.value as (...a: unknown[]) => unknown);
    }
    // Harmless to leave on: playtest agents poll it (state, voices, nonFinite, trips, rebuilds, lastTrip, recent(), poison()).
    if (typeof window !== 'undefined')
      (window as unknown as { __audio: unknown }).__audio = this.debugApi();
  }

  private wrap(name: string, fn: (...a: unknown[]) => unknown): (...a: unknown[]) => unknown {
    const silent = name === 'update'; // every frame: holds the depth (its sounds aren't logged) but isn't logged itself
    return (...args: unknown[]): unknown => {
      if (this.depth > 0) return fn.apply(this, args);
      this.depth = 1;
      const r = silent ? null : this.note(name, args);
      this.rec = r;
      try {
        return fn.apply(this, args);
      } catch (e) {
        if (r) r.err = String(e);
        const now = performance.now();
        if (now - this.errAt > 5000) {
          this.errAt = now;
          console.warn(`[audio] sfx.${name} threw`, args, e);
        }
        throw e;
      } finally {
        this.depth = 0;
        this.rec = null;
      }
    };
  }
  private note(name: string, args: unknown[]): Recent {
    const r: Recent = {
      t: this.ctx ? Math.round(this.ctx.currentTime * 1000) / 1000 : 0,
      name,
      args: args.length > 8 ? args.slice(0, 8) : args,
    };
    this.log[this.logI] = r;
    this.logI = (this.logI + 1) % RING;
    return r;
  }
  /** Mark the sound being made as having refused bad input (`why`); the voice is skipped instead of throwing. */
  private flag(why: string): void {
    if (this.rec && !this.rec.bad) this.rec.bad = why;
  }
  /** The culprit ring, oldest first. */
  private recent(): Recent[] {
    return [...this.log.slice(this.logI), ...this.log.slice(0, this.logI)];
  }
  private snapshot(): Record<string, unknown> {
    return {
      state: this.ctx?.state ?? 'none',
      time: this.ctx?.currentTime ?? 0,
      voices: this.voices,
      nonFinite: this.nonFinite,
      trips: this.trips,
      rebuilds: this.rebuilds,
      sanitizer: this.guards.some((g) => g.node !== null),
      lastTrip: this.lastTrip,
      bank: this.bank?.stats(),
      routes: this.space?.live.size,
      events: { ...this.events },
    };
  }
  private debugApi(): object {
    const s = this;
    return {
      get state() {
        return s.ctx?.state ?? 'none';
      },
      get time() {
        return s.ctx?.currentTime ?? 0;
      },
      get voices() {
        return s.voices;
      },
      get nonFinite() {
        return s.nonFinite;
      },
      get trips() {
        return s.trips;
      },
      get rebuilds() {
        return s.rebuilds;
      },
      get lastTrip() {
        return s.lastTrip;
      },
      /** True once the sanitizer worklets are spliced in (false: no AudioWorklet, e.g. plain http on a LAN IP). */
      get sanitizer() {
        return s.guards.some((g) => g.node !== null);
      },
      recent: () => s.recent(),
      snapshot: () => s.snapshot(),
      /** `poison('voice' | 'ui' | 'muffle' | 'limiter')`: see `Sfx.poison`. */
      poison: (where?: string) => s.poison(where),
      /** Force a rebuild now (`true`: a whole new AudioContext), ignoring the backoff. */
      heal: (full = false) => {
        s.healAt = -1e9;
        return s.rebuild('requested from __audio.heal', full);
      },
      /** Run the once-a-second watchdog now and return a snapshot. */
      check: () => {
        s.watch();
        return s.snapshot();
      },
    };
  }

  /** Must be called from a user gesture. */
  unlock(): void {
    const c = this.ctx;
    if (c && c.state !== 'closed') {
      if (c.state !== 'running') void c.resume().catch(noop);
      return;
    }
    this.fresh();
  }

  /** (Re)create the AudioContext, its buffers and the whole graph. Sticky user activation lets a new one start. */
  private fresh(): void {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const old = this.ctx;
    if (old) {
      this.bank?.stop();
      this.teardown();
      this.ctx = null;
      void old.close().catch(noop);
    }
    let c: AudioContext;
    try {
      c = new Ctor();
    } catch (e) {
      console.warn('[audio] could not create an AudioContext', e);
      return;
    }
    this.ctx = c;
    this.epoch++;
    this.bank = new Bank(c);
    this.bank.prepare();
    // A new context's clock starts at 0: forget everything timed on the old one.
    this.voices = 0;
    this.gates.clear();
    this.clangAt = -1;
    this.sheetUntil = 0;
    this.buzzUntil = 0;
    this.rootUntil = 0;
    this.swLive.clear();
    this.snor.t = -1e9;
    this.snorBeat = -1e9;
    this.gustEnd = this.gustUntil = 0;
    this.rootAt = 0;
    this.ubPinAt = -1e9;
    this.escQ = null;
    this.relief = null;
    this.ch6Fresh();
    this.sanOk = false;
    this.stalls = 0;
    this.wallAt = performance.now();
    this.ctxAt = 0;
    c.onstatechange = () => {
      console.info(`[audio] context ${c.state} at ${c.currentTime.toFixed(1)} s`);
      if (c === this.ctx && c.state !== 'running' && c.state !== 'closed') this.armGesture();
    };
    const noise = randomStream(0x85ee0e26);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = noise() * 2 - 1;
    this.wide = c.createBuffer(2, c.sampleRate * 4, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const w = this.wide.getChannelData(ch);
      for (let i = 0; i < w.length; i++) w[i] = noise() * 2 - 1;
    }
    // Crackle: ~35 pops a second, some in little clusters, each a 0.3-3 ms decaying burst.
    this.crackle = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const k = this.crackle.getChannelData(0);
    for (let n = 0; n < 70; n++) {
      let at = Math.floor(noise() * k.length);
      for (
        let j = 0, m = noise() < 0.25 ? 2 + ((noise() * 4) | 0) : 1;
        j < m;
        j++, at += Math.floor((0.002 + noise() * 0.01) * c.sampleRate)
      ) {
        const len = Math.floor((0.0003 + noise() * 0.0027) * c.sampleRate),
          amp = (0.15 + 0.85 * noise()) * (noise() < 0.5 ? -1 : 1);
        for (let i = 0; i < len; i++)
          k[(at + i) % k.length] += amp * (noise() * 0.6 + 0.4) * (1 - i / len) ** 2;
      }
    }
    this.irs = [impulse(c, 'street'), impulse(c, 'room'), impulse(c, 'tunnel')];
    this.loadWorklet(c);
    this.graph();
    this.hook();
    if (c.state !== 'running') {
      void c.resume().catch(noop);
      this.armGesture();
    }
  }

  /** Build the mix graph on the current context (the diagram at the top). A rebuild replaces every shared node. */
  private graph(): void {
    const c = this.ctx!;
    this.teardown();
    this.streak.clear();
    this.master = this.mix.bind(c, 'master', undefined, 0.5);
    // A bus limiter, not a pumping compressor: single sounds pass untouched, pile-ups get caught.
    const lim = (this.lim = c.createDynamicsCompressor());
    lim.threshold.value = -8;
    lim.knee.value = 6;
    lim.ratio.value = 8;
    lim.attack.value = 0.003;
    lim.release.value = 0.25;
    this.guard('master', this.master, lim);
    this.outputNode = ceiling(c);
    lim.connect(this.outputNode).connect(c.destination);
    // Watchdog taps, read once a second: the master before the limiter, and the limiter's output.
    const pre = c.createAnalyser(),
      post = c.createAnalyser();
    pre.fftSize = post.fftSize = this.tapBuf.length;
    this.master.connect(pre);
    this.outputNode.connect(post);
    this.taps = { pre, post };
    this.muffle = c.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 20000;
    this.muffle.Q.value = 0.6;
    this.muffle.connect(this.master);
    this.muffleIn = this.gain(1);
    this.guard('world', this.muffleIn, this.muffle);
    this.world = this.mix.bind(c, 'effects', this.muffleIn);
    const direct = this.gain(1);
    this.guard('ui', direct, this.master);
    this.ui = this.mix.bind(c, 'interface', direct);
    this.personal = this.mix.bind(c, 'effects', direct);
    this.radio = this.mix.bind(c, 'radio', direct);
    const send = this.gain(1);
    this.verbIn = this.mix.bind(c, 'effects', send);
    this.effects = { dry: this.world, wet: this.verbIn };
    const verb = this.gain(1),
      street = c.createConvolver(),
      room = c.createConvolver();
    this.guard('verb', send, verb);
    this.space = new Soundfield(c, verb, this.muffleIn);
    room.normalize = street.normalize = false;
    street.buffer = this.irs[0];
    room.buffer = this.irs[1];
    this.verbOut = this.gain(0.31, this.muffleIn);
    this.verbRoom = this.gain(0, this.muffleIn);
    verb.connect(street).connect(this.verbOut);
    verb.connect(room).connect(this.verbRoom);
    const tube = c.createConvolver();
    tube.normalize = false;
    tube.buffer = this.irs[2];
    this.verbTunnel = this.gain(0, this.muffleIn);
    verb.connect(tube).connect(this.verbTunnel);
    this.local = this.gain(1, this.world);
    this.local.connect(this.gain(0.31, this.verbIn));
    this.out = this.local;
    this.talk = this.gain(1, this.muffleIn);
    this.duck = this.gain(1, this.talk);
    this.score = this.mix.bind(c, 'music', this.duck);
    this.environment = {
      dry: this.mix.bind(c, 'environment', this.duck),
      wet: this.mix.bind(c, 'environment', send),
    };
    this.ambLP = c.createBiquadFilter();
    this.ambLP.type = 'lowpass';
    this.ambLP.frequency.value = 18000;
    this.ambLP.connect(this.environment.dry);
    this.ambIn = this.gain(1);
    this.guard('amb', this.ambIn, this.ambLP);

    // Horde murmur: many throats through moving vowel filters, plus a detuned low moan. Silent until a crowd is near.
    const keep = this.core;
    this.hordeG = this.mix.bind(c, 'effects', this.duck);
    this.hordeG = this.gain(0, this.hordeG);
    const m1 = this.bedNoise('bandpass', 380, 1.4, 0.9, this.hordeG, keep),
      m2 = this.bedNoise('bandpass', 950, 3, 0.6, this.hordeG, keep);
    this.lfo(m1.f.frequency, 0.6, 150, keep);
    this.lfo(m2.f.frequency, 1.3, 320, keep);
    this.lfo(m2.g.gain, 2.7, 0.35, keep);
    const moanLP = c.createBiquadFilter();
    moanLP.type = 'lowpass';
    moanLP.frequency.value = 520;
    moanLP.connect(this.gain(0.14, this.hordeG));
    for (const f of [78, 91, 104, 123]) {
      const o = this.bedTone('sawtooth', f, 0.25, moanLP, keep);
      this.lfo(o.o.frequency, rnd(0.15, 0.4), f * 0.06, keep);
    }
    // Tension drone: a low open fifth that is barely there, and a minor-second rub that grows with the danger.
    this.tensionG = this.gain(0, this.score);
    const breath = this.gain(0.75, this.tensionG);
    this.lfo(breath.gain, 0.07, 0.25, keep);
    const droneLP = c.createBiquadFilter();
    droneLP.type = 'lowpass';
    droneLP.frequency.value = 420;
    droneLP.connect(breath);
    this.bedTone('sine', 55, 0.6, droneLP, keep);
    this.bedTone('triangle', 82.4, 0.3, droneLP, keep);
    this.dissG = this.gain(0, droneLP);
    this.bedTone('sine', 58.3, 0.5, this.dissG, keep);
    this.bedTone('triangle', 116.5, 0.25, this.dissG, keep);
  }

  /** Stop and drop the current graph's long-lived parts (beds, belly, radio, reload foley) and unhook it from the output. */
  private teardown(): void {
    if (!this.ctx) return;
    const stop = (s: AudioScheduledSourceNode): void => {
      try {
        s.stop();
      } catch {
        /* never started, or already stopped */
      }
    };
    this.mix.detach();
    this.space?.live.clear();
    this.outputNode?.disconnect();
    this.core.forEach(stop);
    this.core = [];
    for (const e of this.engines.values()) e.srcs.forEach(stop);
    this.engines.clear();
    if (this.buzzBed) {
      this.buzzBed.srcs.forEach(stop);
      this.buzzBed = null;
    }
    this.snoreQ = this.snoreIn = this.snoreChoke = null;
    this.escQ = null;
    this.relief = null;
    for (const k of this.alarms.keys()) this.alarms.set(k, null);
    this.ch6Teardown(stop);
    if (this.bed) {
      this.bed.srcs.forEach(stop);
      this.bed = null;
      this.built = -99;
    }
    if (this.belly) {
      this.belly.srcs.forEach(stop);
      this.belly = null;
    }
    if (this.line) {
      this.line.srcs.forEach(stop);
      this.line = null;
    }
    this.pending.forEach(stop);
    this.pending.length = 0;
    for (const g of this.guards)
      if (g.node) {
        g.node.port.onmessage = null;
        g.node.disconnect();
      }
    this.guards = [];
    if (this.lim) {
      try {
        this.lim.disconnect();
      } catch {
        /* not connected */
      }
    }
    this.taps = null;
  }

  /** `from` feeds the shared node `to` through a sanitizer once the worklet is loaded; directly until then (or without one). */
  private guard(bus: Bus, from: AudioNode, to: AudioNode): void {
    const g: Guard = { bus, from, to, node: null };
    this.guards.push(g);
    if (this.sanOk) this.splice(g, false);
    else from.connect(to);
  }
  private splice(g: Guard, direct: boolean): void {
    let n: AudioWorkletNode;
    try {
      n = new AudioWorkletNode(this.ctx!, 'sfx-sanitize', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2],
        channelCount: 2,
        channelCountMode: 'explicit',
        channelInterpretation: 'speakers',
      });
    } catch (e) {
      if (!direct) g.from.connect(g.to);
      console.warn(`[audio] sanitizer node failed on ${g.bus}; left unguarded`, e);
      return;
    }
    n.port.onmessage = (e: MessageEvent) => this.report(g.bus, Number(e.data) || 0);
    if (direct) {
      try {
        g.from.disconnect(g.to);
      } catch {
        /* wasn't connected */
      }
    }
    g.from.connect(n).connect(g.to);
    g.node = n;
  }
  /** Load the sanitizer module (a Blob URL), then splice it into every guard already built on this context. */
  private loadWorklet(c: AudioContext): void {
    if (!c.audioWorklet || typeof AudioWorkletNode === 'undefined') {
      console.info(
        '[audio] AudioWorklet unavailable (needs https or localhost): no sanitizer, the watchdog still runs',
      );
      return;
    }
    const url = URL.createObjectURL(new Blob([SANITIZE_SRC], { type: 'application/javascript' }));
    c.audioWorklet
      .addModule(url)
      .then(
        () => {
          if (c !== this.ctx) return;
          this.sanOk = true;
          for (const g of this.guards) if (!g.node) this.splice(g, true);
        },
        (e: unknown) =>
          console.warn('[audio] sanitizer worklet failed to load; running without it', e),
      )
      .finally(() => URL.revokeObjectURL(url));
  }

  /** A sanitizer replaced `n` non-finite samples on `bus` in the last second. */
  private report(bus: Bus, n: number): void {
    this.nonFinite += n;
    const now = performance.now(),
      s = this.streak.get(bus) ?? { at: -1e9, n: 0 };
    s.n = now - s.at < 1600 ? s.n + 1 : 1;
    s.at = now;
    this.streak.set(bus, s);
    // The master's only stateful input is muffle: NaN there means it latched, rebuild now. Elsewhere a voice is the
    // usual culprit and the sanitizer already contained it; only rebuild if it keeps coming (a shared bed latched).
    this.trip(bus, `${n} non-finite samples replaced`, bus === 'master' || s.n >= 3);
  }
  /** Something went wrong on `bus`: remember it, warn (with the culprit ring), and heal if asked. */
  private trip(bus: Bus, what: string, heal: boolean): void {
    this.trips++;
    const state = this.ctx?.state ?? 'none',
      voices = this.voices,
      t = this.ctx?.currentTime ?? 0;
    const healed = heal ? this.rebuild(`${bus}: ${what}`, bus === 'stall') : 'contained';
    this.lastTrip = { bus, what, t, at: new Date().toISOString(), state, voices, healed };
    const now = performance.now();
    if (
      (!this.warned.has(bus) || healed === 'graph' || healed === 'context') &&
      now - this.warnAt > 3000
    ) {
      this.warned.add(bus);
      this.warnAt = now;
      console.warn(
        `[audio] ${what} on bus "${bus}" (ctx ${state}, ${voices} voices, ${this.nonFinite} samples replaced so far; ${healed}). Last sounds, oldest first:`,
        this.recent(),
      );
    }
  }
  /**
   * Rebuild after a trip: the graph on the same context first; a new AudioContext if that already happened recently (or
   * `full`). Never thrashes: rebuilds closer together than the backoff (2 s, doubling to 60 s) are skipped.
   */
  private rebuild(why: string, full: boolean): string {
    const now = performance.now(),
      since = now - this.healAt;
    if (since < this.healGap) return 'backoff';
    const again = since < Math.max(20000, this.healGap * 3);
    this.healGap = again ? Math.min(60000, this.healGap * 2) : 2000;
    this.healAt = now;
    this.rebuilds++;
    const ctx = full || again || !this.ctx || this.ctx.state === 'closed';
    console.warn(
      `[audio] rebuilding the ${ctx ? 'AudioContext' : 'mix graph'} (${why}); rebuild #${this.rebuilds}, next allowed after ${this.healGap / 1000} s`,
    );
    if (ctx) this.fresh();
    else this.graph();
    return ctx ? 'context' : 'graph';
  }
  /** Once a second: keep the context running, catch a stuck clock, and look for NaN at the analyser taps. */
  private watch(): void {
    const c = this.ctx;
    if (!c) return;
    const st = c.state as string,
      now = performance.now();
    if (st === 'closed') {
      this.trip('stall', 'the AudioContext was closed', true);
      return;
    }
    if (st !== 'running') {
      // 'suspended' or Safari's 'interrupted'
      if (!document.hidden) void c.resume().catch(noop);
      this.armGesture();
      this.wallAt = now;
      this.ctxAt = c.currentTime;
      this.stalls = 0;
      return;
    }
    // Running, yet the clock barely moves (the output device went away): resume, then a new context if it stays stuck.
    const wall = (now - this.wallAt) / 1000,
      adv = c.currentTime - this.ctxAt;
    this.wallAt = now;
    this.ctxAt = c.currentTime;
    if (wall > 0.5 && wall < 5 && adv < wall * 0.25) {
      if (++this.stalls === 2) void c.resume().catch(noop);
      if (this.stalls >= 4) {
        this.stalls = 0;
        this.trip('stall', `clock stuck at ${c.currentTime.toFixed(2)} s while running`, true);
        return;
      }
    } else this.stalls = 0;
    if (!this.taps) return;
    if (this.scan(this.taps.post))
      this.trip('out', 'non-finite samples at the limiter output', true);
    else if (this.scan(this.taps.pre))
      this.trip('pre', 'non-finite samples before the limiter', true);
  }
  private scan(a: AnalyserNode): boolean {
    const b = this.tapBuf;
    a.getFloatTimeDomainData(b);
    for (let i = 0; i < b.length; i++) if (b[i] - b[i] !== 0) return true;
    return false;
  }
  /** Resume (or recreate) on the next gesture anywhere on the page. */
  private armGesture(): void {
    if (this.armed) return;
    this.armed = true;
    const evs = ['pointerdown', 'keydown', 'touchend'] as const;
    const go = (): void => {
      this.armed = false;
      for (const e of evs) window.removeEventListener(e, go, true);
      this.unlock();
    };
    for (const e of evs) window.addEventListener(e, go, true);
  }
  /** Once per page: resume when the tab comes back, and start the watchdog. */
  private hook(): void {
    if (this.hooked) return;
    this.hooked = true;
    const wake = (): void => {
      const c = this.ctx;
      if (c && !document.hidden && (c.state as string) !== 'running' && c.state !== 'closed')
        void c.resume().catch(noop);
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    setInterval(() => this.watch(), 1000);
  }

  /**
   * Testing: push 256 NaN samples into the mix. `voice` (default): a positional voice next to you, through its own
   * filter into world/verb (contained: `nonFinite` climbs, nothing else changes). `ui`: onto the ui bus (contained).
   * `muffle`: past the sanitizer into the shared muffle filter, which latches at NaN (the reported bug): the master
   * sanitizer (or the pre tap) trips and the graph is rebuilt. `limiter`: into the limiter, caught by the output tap.
   */
  poison(where = 'voice'): string {
    const c = this.ctx;
    if (!c) return 'no AudioContext yet (click in the game first)';
    const b = c.createBuffer(1, 256, c.sampleRate);
    b.getChannelData(0).fill(NaN);
    const s = c.createBufferSource();
    s.buffer = b;
    const to =
      where === 'ui'
        ? this.ui
        : where === 'muffle'
          ? this.muffle
          : where === 'limiter'
            ? this.lim
            : null;
    if (to) s.connect(to);
    else
      this.emit([this.lis.x + 1, this.lis.z], { prio: true, occlude: false }, () => {
        const f = c.createBiquadFilter();
        f.frequency.value = 900;
        s.connect(f).connect(this.out);
      });
    s.start();
    this.track(s);
    return `poisoned ${to ? where : 'voice'}; poll __audio.snapshot()`;
  }

  /**
   * Tab wayfinder (docs/wayfinding-and-story-props.md): the Zzz trail just appeared. A soft, dreamy rising chime (four sine notes of
   * a major-9 arpeggio, each sliding up a hair, the top one doubled a few cents sharp so it shimmers) over a breathy
   * "zzz" (high bandpassed noise fluttered at a buzz rate, its filter drifting up). Quiet and round-edged so it can be
   * pressed mid-fight without reading as an alarm; about 1.05 s, on the UI bus. Each press shifts the key and the
   * note spacing slightly. Seven short-lived sources, none while muted.
   */
  wayfind(): void {
    if (this.muted || !this.every('wayfind', 0.5)) return;
    const root = 587 * 2 ** (pick([-2, 0, 0, 2]) / 12) * rnd(0.995, 1.005),
      gap = rnd(0.085, 0.11);
    this.flat(() => {
      // Root, fifth, major seventh, ninth: open and unresolved, nothing like the pickup's square blips.
      [1, 1.5, 1.888, 2.245].forEach((r, i) => {
        const f = root * r,
          w = i * gap + rnd(0, 0.012);
        this.tone('sine', f, f * 1.012, 0.055 - i * 0.006, 0.018, 0.6 + i * 0.03, w);
        if (i === 3) this.tone('sine', f * 1.004, f * 1.016, 0.018, 0.02, 0.66, w);
      });
      // The "zzz": a breath of air up high, fluttered at a buzz rate so it hums like a snore's z.
      this.wind(
        'bandpass',
        rnd(4200, 4800),
        rnd(6200, 7000),
        2.2,
        0.03,
        0.14,
        0.18,
        0.6,
        0.04,
        rnd(24, 30),
        0.35,
      );
    });
  }

  setMuted(m: boolean): void {
    this.muted = m;
    this.mix.mute(m);
  }

  /**
   * The room was reset (a checkpoint restart, a wipe, a dev jump, the walk into a chapter's next part) or left: cut
   * every chapter 5 sound that is still to come or still looping and that no event will end now (the Snorer's breath
   * and his pre-exhale cue, your struggle against an Under-Bed, the split clock, your drum's slosh, a ringing alarm,
   * the Espresso buzz). main.ts calls it on 'reset' and when it leaves a room; `update` also calls it on a map change.
   */
  reset(): void {
    if (!this.ctx) return;
    this.held = undefined;
    this.snorerGone();
    this.tubeFresh = true;
    this.rootUntil = 0;
    this.relief = null;
    this.swLive.clear();
    this.tickT = 0;
    this.carrying = false;
    this.buzzUntil = 0;
    if (this.buzzBed) this.buzzOff(0.05);
    for (const [k, g] of this.alarms) {
      this.hush(g, 0.02);
      this.alarms.set(k, null);
    }
    if (this.escQ) {
      this.hush(this.escQ.g, 0.05);
      this.escQ = null;
    }
    this.ch6Reset();
  }
  /** Last scene `update` saw (a change is a new map: `reset`, and every engine and known alarm belongs to the old one). */
  private mapScene = -99;
  private mapChanged(): void {
    this.reset();
    const now = this.ctx!.currentTime;
    for (const [id, e] of this.engines) this.engineOff(id, e, now);
    this.alarms.clear();
    this.ridePos = null;
  }

  // ------------------------------------------------------------------ helpers
  private gain(v: number, to?: AudioNode): GainNode {
    const g = this.ctx!.createGain();
    g.gain.value = v;
    if (to) g.connect(to);
    return g;
  }

  private track(s: AudioScheduledSourceNode): void {
    const e = this.epoch,
      point = this.emitting;
    point?.hold();
    this.voices++;
    s.onended = () => {
      point?.release();
      if (e === this.epoch && this.voices > 0) this.voices--;
    };
  }

  /** Emit a generated take through the current event and its guard chain. */
  private sample(
    recipe: Recipe,
    gain: number,
    when = 0,
    pitch = 1,
    pan?: number,
    variant?: number,
  ) {
    const c = this.ctx;
    if (!c || gain <= 0.0001 || !fin(gain + pitch + when + (pan ?? 0))) return;
    const b = this.bank.get(recipe, variant);
    const s = c.createBufferSource(),
      level = c.createGain();
    s.buffer = b;
    s.playbackRate.value = clip(pitch * this.pj, 0.318, 2.7);
    level.gain.value = gain;
    s.connect(level);
    if (pan !== undefined && !this.emitting) {
      const p = c.createStereoPanner();
      p.pan.value = clip(pan, -1, 1);
      level.connect(p).connect(this.out);
    } else level.connect(this.out);
    s.start(c.currentTime + Math.max(0, when));
    this.track(s);
    return s;
  }

  private env(vol: number, attack: number, decay: number, when = 0): GainNode | null {
    if (!this.ctx) return null;
    if (!fin(vol + attack + decay + when)) {
      this.flag(`env(${vol}, ${attack}, ${decay}, ${when})`);
      return null;
    }
    const g = this.ctx.createGain(),
      t = this.ctx.currentTime + when;
    g.gain.setValueAtTime(0.0001, t);
    if (this.lin) g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    else g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(this.out);
    return g;
  }

  private tone(
    type: OscillatorType,
    f0: number,
    f1: number,
    vol: number,
    attack: number,
    decay: number,
    when = 0,
  ): OscillatorNode | null {
    if (!fin(f0 + f1)) {
      this.flag(`tone f ${f0} → ${f1}`);
      return null;
    }
    const g = this.env(vol, attack, decay, when);
    if (!g || !this.ctx) return null;
    const o = this.ctx.createOscillator(),
      t = this.ctx.currentTime + when;
    o.type = type;
    o.frequency.setValueAtTime(f0 * this.pj, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1 * this.pj), t + attack + decay);
    o.connect(g);
    o.start(t);
    o.stop(t + attack + decay + 0.05);
    this.track(o);
    return o;
  }

  private hiss(
    filter: BiquadFilterType,
    f0: number,
    f1: number,
    q: number,
    vol: number,
    attack: number,
    decay: number,
    when = 0,
  ): AudioBufferSourceNode | null {
    if (!fin(f0 + f1 + q) || f0 <= 0) {
      this.flag(`hiss f ${f0} → ${f1} q ${q}`);
      return null;
    }
    const g = this.env(vol, attack, decay, when);
    if (!g || !this.ctx) return null;
    const s = this.ctx.createBufferSource(),
      f = this.ctx.createBiquadFilter(),
      t = this.ctx.currentTime + when;
    s.buffer = this.noise;
    s.loop = true;
    f.type = filter;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0 * this.pj, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * this.pj), t + attack + decay);
    s.connect(f).connect(g);
    s.start(t, Math.random() * 0.5);
    s.stop(t + attack + decay + 0.05);
    this.track(s);
    return s;
  }

  /** A throat: a buzzy source through two vowel formants with a wobble, plus a little chest. */
  private vocal(
    f0: number,
    f1: number,
    fa: number,
    fb: number,
    vol: number,
    attack: number,
    decay: number,
    when = 0,
  ): void {
    if (!fin(f0 + f1 + fa + fb) || f0 <= 0) {
      this.flag(`vocal f ${f0} → ${f1} formants ${fa}/${fb}`);
      return;
    }
    const g = this.env(vol, attack, decay, when);
    if (!g || !this.ctx) return;
    const c = this.ctx,
      t = c.currentTime + when,
      end = t + attack + decay,
      p = this.pj;
    const o = c.createOscillator(),
      vib = c.createOscillator(),
      vd = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * p, t);
    o.frequency.linearRampToValueAtTime(f0 * p * rnd(1.04, 1.18), t + (end - t) * rnd(0.2, 0.45));
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1 * p), end);
    vib.frequency.value = rnd(4, 8);
    vd.gain.value = f0 * p * rnd(0.02, 0.05);
    vib.connect(vd).connect(o.frequency);
    const a = c.createBiquadFilter(),
      b = c.createBiquadFilter(),
      chest = c.createBiquadFilter(),
      mk = this.gain(2.6, g);
    a.type = 'bandpass';
    a.frequency.value = fa * p;
    a.Q.value = 4;
    b.type = 'bandpass';
    b.frequency.value = fb * p;
    b.Q.value = 6;
    chest.type = 'lowpass';
    chest.frequency.value = f0 * p * 3;
    o.connect(a).connect(mk);
    o.connect(b).connect(mk);
    o.connect(chest).connect(this.gain(0.35, g));
    o.start(t);
    vib.start(t);
    o.stop(end + 0.05);
    vib.stop(end + 0.05);
    this.track(o);
  }

  /** Struck metal (a pot, a tray, a blade): three inharmonic partials, the higher ones dying first. */
  private ping(f: number, vol: number, decay: number, when = 0): void {
    for (const [r, k] of [
      [1, 1],
      [2.76, 0.5],
      [5.4, 0.22],
    ] as const)
      this.tone('triangle', f * r, f * r * 0.995, vol * k, 0.001, decay / Math.sqrt(r), when);
  }

  /** A rough growl: a low buzz through a dark filter, its level fluttered fast so it rattles in the throat. */
  private growl(
    f0: number,
    f1: number,
    vol: number,
    attack: number,
    decay: number,
    when = 0,
  ): void {
    if (!fin(f0 + f1) || f0 <= 0) {
      this.flag(`growl f ${f0} → ${f1}`);
      return;
    }
    const g = this.env(vol, attack, decay, when);
    if (!g || !this.ctx) return;
    const c = this.ctx,
      t = c.currentTime + when,
      end = t + attack + decay;
    const o = c.createOscillator(),
      flut = c.createOscillator(),
      lp = c.createBiquadFilter(),
      am = this.gain(0.6, g);
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * this.pj, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1 * this.pj), end);
    lp.type = 'lowpass';
    lp.frequency.value = f0 * this.pj * 9;
    lp.Q.value = 1.5;
    flut.frequency.value = rnd(22, 32);
    flut.connect(this.gain(0.4)).connect(am.gain);
    o.connect(lp).connect(am);
    o.start(t);
    flut.start(t);
    o.stop(end + 0.05);
    flut.stop(end + 0.05);
    this.track(o);
  }

  /** A short run of radio crackle (the shared pop buffer through a highpass). */
  private pops(vol: number, hp: number, dur: number, when = 0): void {
    if (!fin(hp)) {
      this.flag(`pops hp ${hp}`);
      return;
    }
    const g = this.env(vol, 0.005, dur, when);
    if (!g || !this.ctx) return;
    const s = this.ctx.createBufferSource(),
      f = this.ctx.createBiquadFilter(),
      t = this.ctx.currentTime + when;
    s.buffer = this.crackle;
    s.loop = true;
    s.playbackRate.value = rnd(0.7, 1.3) * this.pj;
    f.type = 'highpass';
    f.frequency.value = hp;
    s.connect(f).connect(g);
    s.start(t, Math.random() * 2);
    s.stop(t + dur + 0.05);
    this.track(s);
  }

  /** A gain that rises over `attack`, holds for `hold` s, then dies over `release` (`env` with a sustain). */
  private swell(
    vol: number,
    attack: number,
    hold: number,
    release: number,
    when = 0,
  ): GainNode | null {
    if (!this.ctx) return null;
    if (!fin(vol + attack + hold + release + when)) {
      this.flag(`swell(${vol}, ${attack}, ${hold}, ${release}, ${when})`);
      return null;
    }
    const g = this.ctx.createGain(),
      t = this.ctx.currentTime + when,
      v = Math.max(0.0002, vol);
    g.gain.setValueAtTime(0.0001, t);
    if (this.lin) g.gain.linearRampToValueAtTime(v, t + attack);
    else g.gain.exponentialRampToValueAtTime(v, t + attack);
    g.gain.setValueAtTime(v, t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
    g.connect(this.out);
    return g;
  }

  /**
   * Moving air with a sustain: filtered noise swept f0 → f1 over the whole sound, and an optional tremolo
   * (`rate` Hz, `depth` 0..0.5) so it flutters, flaps or tumbles.
   */
  private wind(
    filter: BiquadFilterType,
    f0: number,
    f1: number,
    q: number,
    vol: number,
    attack: number,
    hold: number,
    release: number,
    when = 0,
    rate = 0,
    depth = 0,
  ): void {
    if (!fin(f0 + f1 + q + rate + depth) || f0 <= 0) {
      this.flag(`wind f ${f0} → ${f1} q ${q} lfo ${rate}/${depth}`);
      return;
    }
    const g = this.swell(vol, attack, hold, release, when);
    if (!g || !this.ctx) return;
    const c = this.ctx,
      t = c.currentTime + when,
      end = t + attack + hold + release;
    const s = c.createBufferSource(),
      f = c.createBiquadFilter();
    s.buffer = this.noise;
    s.loop = true;
    f.type = filter;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0 * this.pj, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * this.pj), end);
    s.connect(f);
    if (rate > 0 && depth > 0) {
      const am = this.gain(1 - depth, g),
        lfo = c.createOscillator();
      lfo.frequency.value = rate;
      lfo.connect(this.gain(depth)).connect(am.gain);
      f.connect(am);
      lfo.start(t);
      lfo.stop(end + 0.05);
    } else f.connect(g);
    s.start(t, Math.random() * 0.5);
    s.stop(end + 0.05);
    this.track(s);
  }

  /**
   * A big cast bell struck at `f` (its prime): hum (an octave down), prime, minor-third tierce, quint and nominal
   * partials, the low ones ringing longest, and a short metallic strike transient. About 3.5 x `vol` at peak.
   */
  private bell(f: number, vol: number, decay: number, when = 0): void {
    for (const [r, k, d] of [
      [0.5, 0.6, 1],
      [1, 1, 0.8],
      [1.19, 0.45, 0.55],
      [1.5, 0.3, 0.45],
      [2, 0.5, 0.4],
      [2.52, 0.2, 0.25],
      [3.01, 0.15, 0.18],
    ] as const) {
      this.tone('sine', f * r, f * r * 0.998, vol * k, 0.002, decay * d, when);
    }
    this.hiss('bandpass', f * 6, f * 3, 1.5, vol * 0.35, 0.001, 0.04, when);
  }

  /** A closed-mouth "mm" hum: a soft triangle through a dark filter with a slow vibrato. */
  private hum(f: number, vol: number, attack: number, decay: number, when = 0): void {
    if (!fin(f) || f <= 0) {
      this.flag(`hum f ${f}`);
      return;
    }
    const g = this.env(vol, attack, decay, when);
    if (!g || !this.ctx) return;
    const c = this.ctx,
      t = c.currentTime + when,
      end = t + attack + decay;
    const o = c.createOscillator(),
      vib = c.createOscillator(),
      lp = c.createBiquadFilter();
    o.type = 'triangle';
    o.frequency.value = f * this.pj;
    vib.frequency.value = rnd(4.5, 5.5);
    vib.connect(this.gain(f * this.pj * 0.012)).connect(o.frequency);
    lp.type = 'lowpass';
    lp.frequency.value = f * this.pj * 3;
    lp.Q.value = 0.7;
    o.connect(lp).connect(g);
    o.start(t);
    vib.start(t);
    o.stop(end + 0.05);
    vib.stop(end + 0.05);
    this.track(o);
  }

  /** Wood or rope under load: a slow stick-slip buzz (f0 → f1 pulses a second) through a narrow resonance at `fc`. */
  private creak(
    f0: number,
    f1: number,
    fc: number,
    vol: number,
    attack: number,
    decay: number,
    when = 0,
  ): void {
    if (!fin(f0 + f1 + fc)) {
      this.flag(`creak f ${f0} → ${f1} at ${fc}`);
      return;
    }
    const g = this.env(vol, attack, decay, when);
    if (!g || !this.ctx) return;
    const c = this.ctx,
      t = c.currentTime + when,
      end = t + attack + decay;
    const o = c.createOscillator(),
      bp = c.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * this.pj, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1 * this.pj), end);
    bp.type = 'bandpass';
    bp.frequency.value = fc * this.pj;
    bp.Q.value = 5;
    o.connect(bp).connect(this.gain(3, g));
    o.start(t);
    o.stop(end + 0.05);
    this.track(o);
  }

  // ------------------------------------------------------------------ chapter 5 helpers
  /** While set, `env` and `swell` rise in a straight line (audible from the start) instead of exponentially. */
  private lin = false;
  /** Run `body` with linear attacks: long rises (a breath drawn in) that should be heard all the way up. */
  private linear(body: () => void): void {
    this.lin = true;
    try {
      body();
    } finally {
      this.lin = false;
    }
  }
  /** Inside an emit: route what `body` makes through one gain, so a later event can cut it short (`hush`). */
  private gated(body: () => void): GainNode | null {
    if (!this.ctx) return null;
    const prev = this.out,
      g = this.gain(1, prev);
    this.out = g;
    try {
      body();
    } finally {
      this.out = prev;
    }
    return g;
  }
  /** Fade out a `gated` sound now (its voices run out their own time, silent). */
  private hush(g: GainNode | null | undefined, tc = 0.03): void {
    if (!g || !this.ctx) return;
    const t = this.ctx.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.setTargetAtTime(0, t, tc);
  }
  /** Inside an emit: run `body` through one extra filter (a giggle muffled under a car). */
  private via(type: BiquadFilterType, f: number, q: number, body: () => void): void {
    if (!this.ctx) return;
    if (!fin(f + q) || f <= 0) {
      this.flag(`via ${type} ${f} q ${q}`);
      return;
    }
    const prev = this.out,
      fl = this.ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    fl.connect(prev);
    this.out = fl;
    try {
      body();
    } finally {
      this.out = prev;
    }
  }
  /** Something rubbery stretching (a bubble's skin, a bed spring): a sine slide with a fast, shallow wobble. */
  private squeak(
    f0: number,
    f1: number,
    vol: number,
    attack: number,
    decay: number,
    when = 0,
  ): void {
    if (!fin(f0 + f1) || f0 <= 0) {
      this.flag(`squeak f ${f0} → ${f1}`);
      return;
    }
    const o = this.tone('sine', f0, f1, vol, attack, decay, when);
    if (!o || !this.ctx) return;
    const t = this.ctx.currentTime + when,
      v = this.ctx.createOscillator();
    v.frequency.value = rnd(18, 26);
    v.connect(this.gain(f0 * this.pj * 0.03)).connect(o.frequency);
    v.start(t);
    v.stop(t + attack + decay + 0.05);
  }
  /** An electronic beep with a flat top, `len` s long (piezo sounders, relays). */
  private beep(
    f: number,
    vol: number,
    len: number,
    when = 0,
    type: OscillatorType = 'square',
  ): void {
    if (!fin(f + len) || f <= 0) {
      this.flag(`beep f ${f} len ${len}`);
      return;
    }
    const g = this.swell(vol, 0.003, Math.max(0, len - 0.02), 0.02, when);
    if (!g || !this.ctx) return;
    const o = this.ctx.createOscillator(),
      t = this.ctx.currentTime + when;
    o.type = type;
    o.frequency.value = f * this.pj;
    o.connect(g);
    o.start(t);
    o.stop(t + len + 0.05);
    this.track(o);
  }
  /**
   * An electric alarm bell held `hold` s: a small gong at `f` (inharmonic partials) hammered `rate` times a second,
   * each stroke a sharp hit that decays into the next. About 2 x `vol` at peak.
   */
  private elecBell(f: number, vol: number, hold: number, rate: number, when = 0): void {
    if (!fin(f + hold + rate) || f <= 0) {
      this.flag(`elecBell f ${f} hold ${hold} rate ${rate}`);
      return;
    }
    const g = this.swell(vol, 0.008, Math.max(0, hold), 0.25, when);
    if (!g || !this.ctx) return;
    const c = this.ctx,
      t = c.currentTime + when,
      end = t + hold + 0.35;
    // The hammer: a falling sawtooth on the level (1 on the stroke, 0.1 just before the next).
    const am = this.gain(0.55, g),
      ham = c.createOscillator();
    ham.type = 'sawtooth';
    ham.frequency.value = rate;
    ham.connect(this.gain(-0.45)).connect(am.gain);
    ham.start(t);
    ham.stop(end);
    for (const [r, k] of [
      [1, 1],
      [2.32, 0.5],
      [3.86, 0.3],
      [5.1, 0.15],
    ] as const) {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * r * this.pj;
      o.connect(this.gain(k, am));
      o.start(t);
      o.stop(end);
      this.track(o);
    }
  }
  /** A siren whooping `f0` → `f1` `rate` times a second for `hold` s. */
  private whoop(f0: number, f1: number, rate: number, vol: number, hold: number, when = 0): void {
    if (!fin(f0 + f1 + rate) || f0 <= 0) {
      this.flag(`whoop f ${f0} → ${f1} rate ${rate}`);
      return;
    }
    const g = this.swell(vol, 0.05, Math.max(0, hold), 0.2, when);
    if (!g || !this.ctx) return;
    const c = this.ctx,
      t = c.currentTime + when,
      end = t + hold + 0.3,
      o = c.createOscillator(),
      lfo = c.createOscillator();
    o.type = 'triangle';
    o.frequency.value = ((f0 + f1) / 2) * this.pj;
    lfo.type = 'sawtooth';
    lfo.frequency.value = rate;
    lfo.connect(this.gain(((f1 - f0) / 2) * this.pj)).connect(o.frequency);
    o.connect(g);
    o.start(t);
    lfo.start(t);
    o.stop(end);
    lfo.stop(end);
    this.track(o);
  }
  /** A steel fuel drum knocked: a low hollow body (about 110 Hz) and two ringing panels. */
  private drumKnock(vol: number, when = 0): void {
    this.tone('sine', 112, 96, vol, 0.002, 0.3, when);
    this.tone('triangle', 236, 222, vol * 0.4, 0.002, 0.22, when);
    this.tone('sine', 410, 396, vol * 0.22, 0.002, 0.35, when);
  }
  /** Air brakes letting go: a bright "tch" and a long "PSSSHHH". */
  private airBrake(vol: number, len: number, when = 0): void {
    this.hiss('bandpass', 7000, 4500, 1, vol * 0.35, 0.002, 0.04, when);
    this.hiss('highpass', 5200, 2400, 0.6, vol, 0.006, len, when);
  }
  /** A gull's "kee-ow", or a laughing run of `n` getting shorter and lower. Call inside an emit. */
  private gull(n: number, when = 0): void {
    for (let i = 0, w = when; i < n; i++, w += rnd(0.2, 0.3)) {
      const f = rnd(1100, 1400) * (1 - i * 0.03);
      this.vocal(f, f * 0.62, 2300, 3400, 0.1, 0.02, i === 0 ? 0.42 : 0.2, w);
    }
  }
  /**
   * The Under-Bed's snicker: `n` quick nasal "hn"s through the nose (a tight "ee" throat and a puff of breath each),
   * each a touch lower. `muffled`: under a car or a bed, dull, with the hollow of the body over it. Call inside an emit.
   */
  private ubGiggle(n: number, gap: number, vol: number, muffled: boolean, when = 0): void {
    const body = (): void => {
      for (let i = 0; i < n; i++) {
        const w = when + i * gap * rnd(0.9, 1.1),
          f = rnd(600, 680) * (1 - i * 0.05);
        this.vocal(f, f * 0.84, 320, 2300, vol, 0.006, 0.055, w);
        this.hiss('bandpass', 2600, 2000, 2, vol * 0.45, 0.004, 0.04, w);
      }
    };
    if (!muffled) {
      body();
      return;
    }
    this.via('lowpass', 1400, 0.9, body);
    for (let i = 0; i < n; i++)
      this.tone('sine', 160, 130, vol * 0.35, 0.004, 0.08, when + i * gap);
  }

  /** Last time each throttled cue played (ctx seconds). */
  private gates = new Map<string, number>();
  /** True (and starts the clock) if `key` hasn't played in the last `sec` s: stops hit-rate and crowd events stacking. */
  private every(key: string, sec: number): boolean {
    if (!this.ctx) return false;
    const now = this.ctx.currentTime;
    if (now - (this.gates.get(key) ?? -1e9) < sec) return false;
    this.gates.set(key, now);
    return true;
  }

  /** Distance falloff, `1/(1+(d/9)^2)`. */
  private att(dist: number): number {
    return 1 / (1 + (dist / 9) ** 2);
  }

  /**
   * Run `body` with its voices routed through a fresh positional chain at `pos` (or the local bus for
   * null): distance gain, air absorption, stereo pan from the listener's facing, wall occlusion and a
   * reverb send that falls off slower than the dry signal (far sounds are wetter). Culls when the mix is full.
   */
  private emit(pos: readonly [number, number] | null, o: Emit, body: () => void): void {
    const sy = this.srcY !== null && fin(this.srcY) ? this.srcY : null;
    this.srcY = null;
    if (!this.ctx) return;
    const prio = o.prio ?? false;
    if (this.voices >= MAX_VOICES && !prio) return;
    let to: AudioNode = this.local,
      point: PointSource | undefined;
    const prev = this.emitting,
      old = this.out,
      pitch = this.pj;
    if (pos) {
      // Multi-storey maps: a sound on another floor is that much further away (flat maps: dy = 0).
      const l = this.lis,
        dx = pos[0] - l.x,
        dz = pos[1] - l.z,
        dy = sy === null ? 0 : sy - (l.y ?? 0),
        d = Math.hypot(dx, dy, dz);
      const reach = o.reach !== undefined && o.reach > 0 ? o.reach : 1;
      if (this.rec) this.rec.d = Math.round(d * 100) / 100;
      // A NaN position (or listener) would throw at the filter below: skip the sound and leave a note for the ring.
      if (!fin(d)) {
        this.flag(`emit at (${pos[0]}, ${pos[1]}) y ${sy} from (${l.x}, ${l.z}) y ${l.y}`);
        return;
      }
      const a = this.att(d / reach);
      if (a < 0.012 || (!prio && this.voices > MAX_VOICES * 0.6 && a < 0.25)) return;
      point = this.space.voice(
        l,
        {
          pos,
          y: sy,
          reach,
          wet: o.wet ?? 0.36,
          occlude: o.occlude !== false,
        },
        d,
        this.occluded,
        this.inBed ? this.environment : this.effects,
        prio,
      );
      to = point.input;
    }
    this.emitting = point;
    const pj = 1 + (Math.random() * 2 - 1) * (o.jit ?? 0);
    this.out = to;
    this.pj = pj > 0.25 && pj < 4 ? pj : 1;
    if (this.rec) this.rec.pj = Math.round(this.pj * 1000) / 1000;
    try {
      body();
    } finally {
      this.emitting = prev;
      this.out = old;
      this.pj = pitch;
    }
  }
  /** Straight to the master: UI and stingers (not muffled, no reverb). */
  private flat(body: () => void, dest: AudioNode = this.ui): void {
    if (!this.ctx) return;
    const old = this.out;
    this.out = dest;
    try {
      body();
    } finally {
      this.out = old;
    }
  }
  /** A point at `d` metres in a random direction from the listener (for distant ambience). */
  private around(d: number): [number, number] {
    const a = Math.random() * Math.PI * 2;
    return [this.lis.x + Math.cos(a) * d, this.lis.z + Math.sin(a) * d];
  }

  /** Dip ambience and the horde/tension beds under a big event. */
  private dip(depth: number, hold: number): void {
    if (!this.ctx) return;
    const g = this.duck.gain,
      t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.setTargetAtTime(1 - depth, t, 0.02);
    g.setTargetAtTime(1, t + hold, 0.7);
  }
  /** Close blasts muffle the world for a moment and leave the ears ringing. */
  private shellshock(dist: number, radius: number): void {
    if (!(dist < radius && radius > 0)) return; // also refuses NaN, which would stick in `shell` and the muffle cutoff
    const s = 1 - Math.max(0, dist) / radius;
    this.shell = Math.max(this.shell, s);
    this.flat(() => this.tone('sine', 3700, 3620, 0.05 * s, 0.06, 0.6 + 2 * s));
  }

  // ------------------------------------------------------------------ beds
  private bedNoise(
    type: BiquadFilterType,
    f: number,
    q: number,
    vol: number,
    to: AudioNode,
    list: AudioScheduledSourceNode[],
  ): { f: BiquadFilterNode; g: GainNode } {
    const c = this.ctx!,
      s = c.createBufferSource(),
      fl = c.createBiquadFilter(),
      g = this.gain(vol, to);
    s.buffer = this.wide;
    s.loop = true;
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    s.connect(fl).connect(g);
    s.start(c.currentTime, Math.random() * 4);
    list.push(s);
    return { f: fl, g };
  }
  private bedTone(
    type: OscillatorType,
    f: number,
    vol: number,
    to: AudioNode,
    list: AudioScheduledSourceNode[],
  ): { o: OscillatorNode; g: GainNode } {
    const c = this.ctx!,
      o = c.createOscillator(),
      g = this.gain(vol, to);
    o.type = type;
    o.frequency.value = f;
    o.connect(g);
    o.start();
    list.push(o);
    return { o, g };
  }
  /** Slow modulation of `param` around its set value. */
  private lfo(
    param: AudioParam,
    rate: number,
    depth: number,
    list: AudioScheduledSourceNode[],
  ): void {
    const c = this.ctx!,
      o = c.createOscillator();
    o.frequency.value = rate;
    o.connect(this.gain(depth)).connect(param);
    o.start();
    list.push(o);
  }

  /** Pick the ambience for a chapter (index into CHAPTERS; -1 for the shooting range). Cheap to call every frame. */
  setScene(ch: number): void {
    this.scene = ch > 7 ? 3 : ch;
  } // 4, 5: chapter 5's daylight maps; 6, 7: chapter 6's boardwalk & Snoozeland; later maps fall back to 3

  private buildScene(): void {
    const c = this.ctx!,
      t = c.currentTime;
    if (this.bed) {
      const old = this.bed;
      old.out.gain.setTargetAtTime(0, t, 0.6);
      for (const s of old.srcs) s.stop(t + 3);
    }
    this.built = this.scene;
    const srcs: AudioScheduledSourceNode[] = [];
    const out = this.gain(0, this.ambIn),
      outdoor = this.gain(1, out),
      indoor = this.gain(0, out);
    out.gain.setTargetAtTime(1, t, 1.5);
    this.bed = { srcs, out, outdoor, indoor };
    // Every room hums a little; fluorescent buzz in the hospital.
    this.bedNoise('lowpass', 160, 0.7, 0.05, indoor, srcs);
    this.bedTone('sine', 100, 0.006, indoor, srcs);
    if (this.scene < 0) return;
    // Wind and a far-off city/sea rumble.
    const wind = this.bedNoise('bandpass', 420, 0.7, this.scene === 2 ? 0.09 : 0.05, outdoor, srcs);
    this.lfo(wind.f.frequency, 0.06, 220, srcs);
    this.lfo(wind.g.gain, 0.11, 0.03, srcs);
    this.bedNoise('lowpass', 110, 0.5, 0.12, out, srcs);
    switch (this.scene) {
      case 0: {
        // rain on a downtown street
        const rain = this.bedNoise('highpass', 1300, 0.5, 0.05, outdoor, srcs);
        this.lfo(rain.g.gain, 0.09, 0.012, srcs);
        this.bedNoise('bandpass', 5200, 0.7, 0.03, outdoor, srcs);
        this.bedNoise('lowpass', 500, 0.7, 0.05, indoor, srcs); // rain on the roof
        break;
      }
      case 1: {
        // hospital/mall: ballast buzz indoors
        const buzz = c.createBiquadFilter();
        buzz.type = 'bandpass';
        buzz.frequency.value = 2400;
        buzz.Q.value = 6;
        buzz.connect(indoor);
        this.bedTone('sawtooth', 120, 0.025, buzz, srcs);
        break;
      }
      case 2: {
        // docks: water slapping the pilings
        const water = this.bedNoise('lowpass', 450, 0.8, 0.06, outdoor, srcs);
        this.lfo(water.g.gain, 0.32, 0.045, srcs);
        this.lfo(water.f.frequency, 0.21, 150, srcs);
        break;
      }
      case 3: {
        // pre-dawn suburb: crickets
        const cr = this.bedNoise('bandpass', 4600, 18, 0.12, outdoor, srcs);
        this.lfo(cr.g.gain, 28, 0.12, srcs);
        const gate = this.gain(0.5, outdoor);
        cr.g.disconnect();
        cr.g.connect(gate);
        this.lfo(gate.gain, 0.55, 0.5, srcs);
        break;
      }
      // Daylight (chapter 5): no crickets, no drones. Open bright air, a heat-shimmer hush that drifts in and out.
      case 4: {
        // 9:10 a.m. on the Route 9 viaduct: hot still air, engines left idling somewhere in the jam
        const air = this.bedNoise('highpass', 2600, 0.5, 0.014, outdoor, srcs);
        this.lfo(air.g.gain, 0.05, 0.006, srcs);
        const shim = this.bedNoise('bandpass', 6800, 1.2, 0.012, outdoor, srcs);
        this.lfo(shim.f.frequency, 0.13, 1800, srcs);
        this.lfo(shim.g.gain, 0.21, 0.007, srcs);
        // Far-off idling diesels: two slightly apart, so they throb lazily against each other.
        const idle = c.createBiquadFilter();
        idle.type = 'lowpass';
        idle.frequency.value = 150;
        idle.Q.value = 0.7;
        idle.connect(this.gain(0.045, outdoor));
        const e1 = this.bedTone('sawtooth', 29, 0.3, idle, srcs);
        this.bedTone('sawtooth', 31.3, 0.25, idle, srcs);
        this.lfo(e1.o.frequency, 0.05, 0.6, srcs);
        // Maple Tunnel (faded in by `update` while you are in it): the ventilation fans' slow roar and a lamp hum.
        const tunnel = this.gain(0, out);
        this.bed.tunnel = tunnel;
        const fan = this.bedNoise('lowpass', 240, 0.8, 0.11, tunnel, srcs);
        this.lfo(fan.g.gain, 0.09, 0.035, srcs);
        const blade = c.createBiquadFilter();
        blade.type = 'bandpass';
        blade.frequency.value = 100;
        blade.Q.value = 3;
        blade.connect(tunnel);
        this.bedTone('sawtooth', 50, 0.06, blade, srcs);
        this.bedTone('sine', 120, 0.004, tunnel, srcs);
        break;
      }
      case 5: {
        // late morning on the coast road: surf rolling in under a salt breeze
        const surf = this.bedNoise('lowpass', 520, 0.6, 0.05, outdoor, srcs);
        this.lfo(surf.g.gain, 0.085, 0.037, srcs);
        this.lfo(surf.f.frequency, 0.085, 180, srcs);
        const foam = this.bedNoise('bandpass', 2400, 0.6, 0.022, outdoor, srcs);
        this.lfo(foam.g.gain, 0.085, 0.017, srcs);
        const air = this.bedNoise('highpass', 3200, 0.5, 0.011, outdoor, srcs);
        this.lfo(air.g.gain, 0.06, 0.005, srcs);
        break;
      }
      case 6: {
        // ch6a (1:30 p.m. Pillow Point Boardwalk): warm coastal surf, bright shore foam, salt breeze and boardwalk awning flutter;
        // indoors (Aquarium / gift shop): cool deep tank filter hum.
        const surf = this.bedNoise('lowpass', 560, 0.65, 0.058, outdoor, srcs);
        this.lfo(surf.g.gain, 0.095, 0.04, srcs);
        this.lfo(surf.f.frequency, 0.095, 210, srcs);
        const foam = this.bedNoise('bandpass', 2600, 0.65, 0.025, outdoor, srcs);
        this.lfo(foam.g.gain, 0.095, 0.018, srcs);
        const breeze = this.bedNoise('highpass', 3000, 0.5, 0.014, outdoor, srcs);
        this.lfo(breeze.g.gain, 0.07, 0.006, srcs);
        const banner = this.bedNoise('bandpass', 820, 1.1, 0.012, outdoor, srcs);
        this.lfo(banner.g.gain, 0.24, 0.008, srcs);
        const tank = this.bedNoise('lowpass', 140, 0.9, 0.055, indoor, srcs);
        this.lfo(tank.g.gain, 0.14, 0.015, srcs);
        this.bedNoise('bandpass', 320, 2.2, 0.018, indoor, srcs);
        break;
      }
      case 7: {
        // ch6b (2:15 p.m. Snoozeland rolling sea fog): cool damp mist wind, pier water slapping pilings, and a faint ghostly
        // carnival organ resonance drifting through the fog.
        const mist = this.bedNoise('bandpass', 340, 0.85, 0.05, outdoor, srcs);
        this.lfo(mist.f.frequency, 0.08, 120, srcs);
        this.lfo(mist.g.gain, 0.12, 0.022, srcs);
        const pierWater = this.bedNoise('lowpass', 390, 0.75, 0.05, outdoor, srcs);
        this.lfo(pierWater.g.gain, 0.26, 0.036, srcs);
        this.lfo(pierWater.f.frequency, 0.17, 130, srcs);
        const damp = this.bedNoise('highpass', 2300, 0.5, 0.01, outdoor, srcs);
        this.lfo(damp.g.gain, 0.05, 0.004, srcs);
        const ghostBP = c.createBiquadFilter();
        ghostBP.type = 'bandpass';
        ghostBP.frequency.value = 380;
        ghostBP.Q.value = 2.4;
        const ghostG = this.gain(0.006, outdoor);
        ghostBP.connect(ghostG);
        this.lfo(ghostG.gain, 0.07, 0.004, srcs);
        const g1 = this.bedTone('sine', 261.6, 0.6, ghostBP, srcs);
        this.bedTone('sine', 329.6, 0.4, ghostBP, srcs);
        this.lfo(g1.o.frequency, 0.19, 3.2, srcs);
        break;
      }
    }
  }

  /** Call every frame with the listener; drives the beds, ducking, muffling and heartbeat. */
  /**
   * The next positional sound is on the floor at height y (multi-storey maps): it counts the height
   * difference in its distance and checks walls and floor slabs at that height. `sfx.at(y).groan(x, z)`.
   */
  at(y: number): this {
    this.srcY = y;
    return this;
  }

  update(dt: number, l: Listener): void {
    this.srcY = null; // an `at` whose sound never emitted must not leak into a later one
    this.lis = l;
    if (!this.ctx) return;
    if (this.mapScene !== this.scene) {
      if (this.mapScene !== -99) this.mapChanged();
      this.mapScene = this.scene;
    }
    if (this.built !== this.scene) this.buildScene();
    this.space.update(l, this.occluded, this.probe);
    if (!(dt >= 0 && dt < 10)) dt = 0;
    this.handling(dt, l);
    this.shell = Math.max(0, this.shell - dt * 0.45);
    const want = Math.min(
      1,
      l.threat / 14 + (l.holdout ? 0.45 : 0) + (l.down ? 0.5 : l.hurt * 0.25),
    );
    // A NaN threat or hurt from the game would stick in `tension` forever and throw below every tick.
    if (fin(want))
      this.tension += (want - this.tension) * Math.min(1, dt * (want > this.tension ? 0.8 : 0.1));
    if (!fin(this.tension)) this.tension = 0;

    // Heartbeat when badly hurt or down: faster as health drops.
    if (!l.dead && (l.down || l.hurt > 0.62)) {
      this.beatT -= dt;
      if (this.beatT <= 0) {
        const u = l.down ? 0.4 : (l.hurt - 0.62) / 0.38;
        this.beatT = l.down ? 1.1 : 0.95 - 0.4 * u;
        this.flat(() => {
          this.tone('sine', 62, 42, 0.3 + 0.25 * u, 0.008, 0.13);
          this.tone('triangle', 110, 70, 0.08, 0.008, 0.08);
          this.tone('sine', 55, 40, 0.2 + 0.15 * u, 0.008, 0.12, 0.17);
        }, this.personal);
      }
    } else this.beatT = 0;

    // Inside a Midnight Snacker: its belly bed, a slow wet double heartbeat and gurgles, all in your ear.
    if (l.swallowed && !l.dead) {
      if (!this.belly) this.bellyOn();
      this.bellyBeatT -= dt;
      if (this.bellyBeatT <= 0) {
        this.bellyBeatT = rnd(1.15, 1.3);
        this.flat(() => {
          this.tone('sine', 46, 30, 0.42, 0.012, 0.2);
          this.hiss('lowpass', 260, 90, 1, 0.12, 0.01, 0.16);
          this.tone('sine', 40, 28, 0.3, 0.012, 0.2, 0.24);
        }, this.personal);
      }
      this.bellyGurgT -= dt;
      if (this.bellyGurgT <= 0) {
        this.bellyGurgT = rnd(0.5, 1.4);
        this.flat(() => {
          for (
            let i = 0, w = 0, n = 2 + ((Math.random() * 3) | 0);
            i < n;
            i++, w += rnd(0.05, 0.14)
          )
            this.tone('sine', rnd(80, 150), rnd(200, 280), 0.07, 0.006, 0.07, w);
        });
      }
    } else if (this.belly) this.bellyOff();

    // Distant life of the dead city, and rain plinking nearby.
    this.inBed = true;
    try {
      this.ambT -= dt;
      if (this.ambT <= 0) {
        this.ambT = rnd(7, 18);
        if (this.voices < 40) this.distant();
      }
      if (this.scene === 0 && !l.indoor) {
        this.dripT -= dt;
        if (this.dripT <= 0) {
          this.dripT = rnd(0.07, 0.4);
          if (this.voices < 40)
            this.emit(this.around(rnd(1.5, 6)), { occlude: false, wet: 0.1, jit: 0.3 }, () =>
              this.tone('sine', 2600, 1500, rnd(0.015, 0.045), 0.001, 0.035),
            );
        }
      }
    } finally {
      this.inBed = false;
    }
    this.ch5Tick(dt, l);
    this.ch6Tick(dt, l);

    // AudioParam targets at 10 Hz is plenty and keeps the automation timelines short.
    this.ctlT -= dt;
    if (this.ctlT > 0) return;
    this.ctlT = 0.1;
    const now = this.ctx.currentTime,
      k = (p: AudioParam, v: number, tc: number) => {
        if (fin(v)) p.setTargetAtTime(v, now, tc);
      };
    // A road tunnel is roofed (its floor counts as indoor) but is not a room: its own reverb and bed, the road air kept.
    const tun = this.inTunnel(l),
      ind = l.indoor && !tun;
    k(this.verbOut.gain, ind ? 0.04 : tun ? 0.075 : 0.298, 0.4);
    k(this.verbRoom.gain, ind ? 0.493 : 0, 0.24);
    k(this.verbTunnel.gain, tun ? 0.57 : 0, 0.36);
    if (this.bed) {
      k(this.bed.outdoor.gain, ind ? 0.35 : tun ? 0.18 : 1, 0.5);
      k(this.bed.indoor.gain, ind ? 1 : 0, 0.5);
      if (this.bed.tunnel) k(this.bed.tunnel.gain, tun ? 1 : 0, 0.8);
    }
    k(this.ambLP.frequency, ind ? 650 : 18000, 0.5);
    const crowd = Math.min(1, Math.max(0, (l.threat - 3) / 20)) || 0;
    k(this.hordeG.gain, crowd * crowd * 0.32 + (l.holdout ? 0.03 : 0), 0.8);
    k(this.tensionG.gain, 0.012 + this.tension * 0.07, 0.6);
    k(this.dissG.gain, this.tension * this.tension, 0.6);
    let cut = l.dead
      ? 20000
      : l.swallowed
        ? 360
        : l.down
          ? 750
          : l.pinned
            ? 1300
            : l.hurt > 0.75
              ? 3200
              : 20000;
    if (this.shell > 0) cut = Math.min(cut, 400 + 20000 * (1 - this.shell) ** 3);
    if (now < this.sheetUntil) cut = Math.min(cut, 2000); // a sheet over your head dulls the world
    k(this.muffle.frequency, cut, 0.06);
    this.enginesTick(now);
    this.ch6Tick10Hz(now, l);
  }

  /** The Snacker's belly bed (only while swallowed): a slow sloshing rumble and a churning mid gurgle, on the UI bus so the muffle doesn't touch it. */
  private belly: { out: GainNode; srcs: AudioScheduledSourceNode[] } | null = null;
  private bellyBeatT = 0;
  private bellyGurgT = 0.4;
  private bellyOn(): void {
    const c = this.ctx!,
      srcs: AudioScheduledSourceNode[] = [],
      out = this.gain(0, this.personal);
    out.gain.setTargetAtTime(1, c.currentTime, 0.15);
    const rumble = this.bedNoise('lowpass', 130, 1.2, 0.55, out, srcs);
    this.lfo(rumble.g.gain, 0.35, 0.25, srcs);
    const slosh = this.bedNoise('bandpass', 360, 3, 0.1, out, srcs);
    this.lfo(slosh.f.frequency, 0.5, 160, srcs);
    this.lfo(slosh.g.gain, 0.8, 0.06, srcs);
    for (const s of srcs) this.track(s);
    this.belly = { out, srcs };
    this.bellyBeatT = 0.3;
  }
  private bellyOff(): void {
    const b = this.belly,
      c = this.ctx;
    this.belly = null;
    if (!b || !c) return;
    const t = c.currentTime;
    b.out.gain.cancelScheduledValues(t);
    b.out.gain.setValueAtTime(b.out.gain.value, t);
    b.out.gain.setTargetAtTime(0, t, 0.08);
    for (const s of b.srcs) {
      try {
        s.stop(t + 0.6);
      } catch {
        /* already stopped */
      }
    }
  }

  /** One far-off event from the chapter's palette, somewhere 35-90 m away. */
  private distant(): void {
    const at = this.around(rnd(35, 90)),
      o: Emit = { reach: 6, wet: 0.8, occlude: false, jit: 0.06 };
    const howl = () =>
      this.emit(at, o, () => {
        const [a, b] = pick(VOWELS);
        this.vocal(rnd(170, 260), rnd(90, 130), a, b, 0.35, 0.2, rnd(0.9, 1.6));
      });
    const gunfire = () =>
      this.emit(at, o, () => {
        let w = 0;
        for (let i = 0, n = 2 + ((Math.random() * 5) | 0); i < n; i++) {
          w += rnd(0.08, 0.35);
          this.hiss('bandpass', 1500, 500, 0.8, 0.35, 0.002, 0.08, w);
          this.tone('sine', 120, 50, 0.25, 0.002, 0.1, w);
        }
      });
    const list: (() => void)[] = [howl, howl, gunfire];
    switch (this.scene) {
      case 0:
        list.push(
          () =>
            this.emit(at, { ...o, reach: 10 }, () => {
              this.hiss('lowpass', 320, 60, 0.6, 0.55, 0.35, 3.8);
              this.tone('sine', 48, 30, 0.35, 0.4, 3);
            }), // thunder
          () =>
            this.emit(at, { ...o, reach: 9 }, () => {
              for (let i = 0; i < 4; i++) {
                this.tone('triangle', 640, 920, 0.07, 0.05, 0.75, i * 0.85);
                this.tone('triangle', 920, 640, 0.07, 0.05, 0.75, i * 0.85 + 0.42);
              }
            }),
        ); // siren
        break;
      case 1:
        list.push(
          () =>
            this.emit(at, { ...o, reach: 7 }, () => {
              this.tone('triangle', 784, 784, 0.12, 0.01, 1.1);
              this.tone('triangle', 622, 622, 0.12, 0.01, 1.4, 0.45);
            }), // PA chime
          () =>
            this.emit(at, o, () => {
              this.hiss('bandpass', 2400, 900, 1, 0.3, 0.003, 0.5);
              this.tone('triangle', 1250, 1210, 0.08, 0.002, 0.9);
            }),
        ); // something falls over
        break;
      case 2:
        list.push(
          () =>
            this.emit(at, { ...o, reach: 12 }, () => {
              this.tone('sawtooth', 82, 80, 0.3, 0.4, 3);
              this.tone('square', 41, 40, 0.15, 0.4, 3);
            }), // foghorn
          () =>
            this.emit(at, { ...o, reach: 10 }, () => {
              for (const f of [311, 370, 466]) this.tone('sawtooth', f, f * 0.98, 0.07, 0.15, 2.2);
            }), // train horn
          () =>
            this.emit(at, o, () => {
              this.tone('triangle', 1300, 1260, 0.12, 0.002, 1.2);
              this.tone('triangle', 2140, 2100, 0.06, 0.002, 0.9);
            }),
        ); // clank
        break;
      case 3:
        list.push(
          () =>
            this.emit(this.around(rnd(12, 30)), { wet: 0.4, occlude: false, jit: 0.15 }, () => {
              for (let i = 0, n = 3 + ((Math.random() * 4) | 0); i < n; i++)
                this.tone('sine', 2900, 4300, 0.05, 0.01, 0.06, i * 0.13);
            }), // bird
          () =>
            this.emit(at, { ...o, reach: 12 }, () => {
              for (const r of [1, 2, 2.4, 3, 4.2])
                this.tone('sine', 392 * r, 392 * r, 0.12 / r, 0.003, 3 / Math.sqrt(r));
            }),
        ); // a far bell
        break;
      case 4:
        list.push(
          () =>
            this.emit(at, { ...o, reach: 7 }, () => {
              for (let i = 0, n = 2 + ((Math.random() * 2) | 0); i < n; i++)
                this.vocal(
                  rnd(560, 640),
                  rnd(470, 520),
                  1300,
                  2600,
                  0.15,
                  0.01,
                  0.16,
                  i * rnd(0.3, 0.42),
                );
            }), // a crow
          () =>
            this.emit(this.around(rnd(14, 30)), { wet: 0.3, occlude: false, jit: 0.12 }, () => {
              for (let i = 0, n = 4 + ((Math.random() * 4) | 0); i < n; i++)
                this.tone(
                  'sine',
                  rnd(3500, 4200),
                  rnd(4300, 5000),
                  0.04,
                  0.004,
                  0.04,
                  i * rnd(0.08, 0.14),
                );
            }), // sparrows on the guardrail
          () =>
            this.emit(at, { ...o, reach: 6 }, () => {
              this.tone('triangle', 240, 170, 0.18, 0.002, 0.1);
              this.hiss('lowpass', 1100, 200, 0.7, 0.25, 0.003, 0.12);
            }), // a car door blowing shut
          () =>
            this.emit(at, { ...o, reach: 5 }, () =>
              this.wind('bandpass', 900, 700, 1, 0.12, 0.1, 0.8, 0.4, 0, 9, 0.45),
            ), // a loose tarp flapping
          () =>
            this.emit(at, { ...o, reach: 6, jit: 0.01 }, () =>
              this.via('bandpass', 1500, 2.5, () =>
                [523, 659, 784, 659, 880].forEach((f, i) =>
                  this.tone('square', f, f, 0.05, 0.004, 0.16, i * 0.19),
                ),
              ),
            ),
        ); // a car radio left on
        break;
      case 5:
        list.push(
          () => this.emit(at, { ...o, reach: 7 }, () => this.gull(1 + ((Math.random() * 4) | 0))), // gulls
          () => this.emit(at, { ...o, reach: 7 }, () => this.gull(1)),
          () =>
            this.emit(at, { ...o, reach: 9 }, () =>
              this.wind('lowpass', 1500, 300, 0.6, 0.25, 0.6, 0.4, 1.6),
            ), // a wave breaking on the sea wall
          () =>
            this.emit(at, { ...o, reach: 12 }, () => {
              this.bell(330, 0.04, 2.2);
              this.bell(330, 0.035, 2, rnd(1.4, 2));
            }),
        ); // a bell buoy offshore
        break;
      case 6:
        list.push(
          () => this.emit(at, { ...o, reach: 7 }, () => this.gull(1 + ((Math.random() * 4) | 0))),
          () => this.emit(at, { ...o, reach: 7 }, () => this.gull(1)),
          () =>
            this.emit(at, { ...o, reach: 9 }, () =>
              this.wind('lowpass', 1600, 320, 0.6, 0.28, 0.55, 0.45, 1.5),
            ), // surf breaking on the sand
          () =>
            this.emit(at, { ...o, reach: 12 }, () => {
              this.bell(349, 0.04, 2.2);
              this.bell(349, 0.035, 2, rnd(1.4, 2));
            }), // offshore bell buoy
          () =>
            this.emit(at, { ...o, reach: 6, jit: 0.015 }, () =>
              this.via('bandpass', 1650, 2.2, () =>
                [523, 659, 784, 1047].forEach((f, i) =>
                  this.tone('triangle', f, f, 0.06, 0.004, 0.14, i * 0.14),
                ),
              ),
            ), // distant boardwalk arcade jingle
          () =>
            this.emit(at, { ...o, reach: 5 }, () =>
              this.wind('bandpass', 850, 680, 1, 0.11, 0.08, 0.7, 0.35, 0, 8, 0.42),
            ), // loose beach canopy flapping
        );
        break;
      case 7:
        list.push(
          () =>
            this.emit(at, { ...o, reach: 13 }, () => {
              this.tone('sawtooth', 73, 71, 0.3, 0.45, 3.2);
              this.tone('square', 36.5, 35.5, 0.14, 0.45, 3.2);
            }), // harbour foghorn
          () =>
            this.emit(at, { ...o, reach: 11 }, () => {
              this.bell(294, 0.045, 2.4);
              this.bell(294, 0.035, 2.1, rnd(1.5, 2.2));
            }), // harbour bell buoy in the mist
          () =>
            this.emit(at, { ...o, reach: 7, jit: 0.01 }, () =>
              this.via('bandpass', 1200, 2.4, () =>
                [587, 740, 880, 740, 659].forEach((f, i) =>
                  this.tine(f * rnd(0.985, 1.015), 0.055, 0.4, i * 0.24, 0.96),
                ),
              ),
            ), // warped carnival calliope/music-box fragment in the fog
          () =>
            this.emit(at, { ...o, reach: 7 }, () =>
              this.creak(rnd(26, 34), 20, rnd(600, 850), 0.09, 0.08, 0.7),
            ), // distant park ride creak
          () => this.emit(at, { ...o, reach: 6 }, () => this.gull(1 + ((Math.random() * 2) | 0))),
        );
        break;
    }
    pick(list)();
  }

  // ------------------------------------------------------------------ weapons
  /** A gunshot: yours when `x`/`z` are omitted, else a teammate's at that position. */
  shoot(weapon: number, x?: number, z?: number): void {
    const remote = x !== undefined && z !== undefined,
      w = WEAPONS[weapon],
      id = w?.id;
    if (w?.melee || w?.thrown) {
      this.swing(w.id, remote ? [x, z] : null);
      return;
    }
    const v = (remote ? 0.7 : 1) * rnd(0.9, 1.05);
    this.emit(
      remote ? [x, z] : null,
      { reach: 2.5, wet: 0.4, jit: id === 'smg' || id === 'rifle' ? 0.06 : 0.04, prio: !remote },
      () => {
        const crack = (vol: number) =>
          this.hiss('highpass', 5200, 2600, 0.7, vol * v, 0.0008, 0.014);
        switch (id) {
          case 'pistol':
            crack(0.3);
            this.hiss('bandpass', 2600, 700, 0.8, 0.45 * v, 0.002, 0.09);
            this.tone('square', 520, 140, 0.2 * v, 0.002, 0.07);
            break;
          case 'smg':
            crack(0.22);
            this.hiss('bandpass', 3200, 900, 0.9, 0.34 * v, 0.001, 0.06);
            this.tone('square', 380, 120, 0.16 * v, 0.001, 0.05);
            break;
          // A rounder bark than the SMG with some chest under it.
          case 'rifle':
            crack(0.32);
            this.hiss('bandpass', 2200, 520, 0.8, 0.48 * v, 0.001, 0.1);
            this.tone('sawtooth', 260, 70, 0.22 * v, 0.001, 0.09);
            this.tone('sine', 120, 48, 0.32 * v, 0.002, 0.13);
            break;
          // Boom, then the pump: chk-chk.
          case 'shotgun':
            crack(0.35);
            this.hiss('lowpass', 2400, 180, 0.4, 0.85 * v, 0.002, 0.3);
            this.tone('sine', 150, 40, 0.7 * v, 0.002, 0.22);
            this.hiss('bandpass', 1900, 900, 1, 0.14 * v, 0.004, 0.05, 0.34);
            this.tone('square', 320, 240, 0.07 * v, 0.002, 0.04, 0.34);
            this.hiss('bandpass', 2300, 1300, 1, 0.16 * v, 0.004, 0.05, 0.47);
            this.tone('square', 420, 330, 0.08 * v, 0.002, 0.04, 0.47);
            break;
          // Shorter, punchier boom with a mechanical clack as the drum turns.
          case 'autoshotgun':
            crack(0.3);
            this.hiss('lowpass', 2900, 220, 0.5, 0.75 * v, 0.002, 0.2);
            this.tone('sine', 135, 45, 0.6 * v, 0.002, 0.16);
            this.tone('square', 950, 620, 0.1 * v, 0.002, 0.03, 0.06);
            break;
          // Desert Eagle: a hand cannon. A hard slap of a crack, a deep boom under it and a long rolling tail.
          case 'deagle':
            crack(0.45);
            this.hiss('bandpass', 1800, 300, 0.6, 0.75 * v, 0.001, 0.2);
            this.tone('sawtooth', 260, 45, 0.34 * v, 0.001, 0.2);
            this.tone('sine', 80, 32, 0.7 * v, 0.002, 0.3);
            this.hiss('lowpass', 700, 110, 0.5, 0.3 * v, 0.02, 0.45);
            break;
          // Popcorn Gatling: a short dry pop per round over a low motor buzz (fired ~22 times a second, so each one is tiny).
          case 'minigun':
            crack(0.16);
            this.hiss('bandpass', 2400, 900, 1.1, 0.24 * v, 0.001, 0.035);
            this.tone('sawtooth', 120, 90, 0.14 * v, 0.001, 0.05);
            break;
          // Thump Cannon: a huge chesty boom and the barrel ringing after it.
          case 'cannon':
            crack(0.5);
            this.hiss('lowpass', 1600, 90, 0.4, 1.0 * v, 0.003, 0.7);
            this.tone('sine', 70, 26, 0.95 * v, 0.003, 0.6);
            this.tone('triangle', 420, 380, 0.05 * v, 0.01, 0.5, 0.05);
            break;
          // Fizzbang Pod: a fizzing whoosh as each rocket leaves its tube.
          case 'rockets':
            this.hiss('bandpass', 1400, 3600, 1.4, 0.45 * v, 0.004, 0.32);
            this.tone('sawtooth', 180, 420, 0.12 * v, 0.004, 0.22);
            this.tone('sine', 110, 60, 0.25 * v, 0.002, 0.12);
            break;
          // A hollow "bloop" and a breathy puff.
          case 'launcher':
            this.tone('sine', 280, 85, 0.65 * v, 0.004, 0.2);
            this.hiss('lowpass', 1100, 200, 0.6, 0.35 * v, 0.003, 0.14);
            this.tone('triangle', 620, 300, 0.12 * v, 0.002, 0.1);
            break;
          // Bubble Blaster: pneumatic soap-cannon pop, rising wet bloop, and iridescent shimmer tail.
          case 'bubble':
            this.hiss('bandpass', 720, 1950, 1.3, 0.16 * v, 0.002, 0.055);
            this.tone('triangle', 330, 175, 0.18 * v, 0.001, 0.035);
            this.tone('sine', 380, 940, 0.24 * v, 0.003, 0.085);
            this.squeak(620, 1180, 0.09 * v, 0.003, 0.07);
            this.hiss('highpass', 3800, 5600, 0.7, 0.055 * v, 0.01, 0.13, 0.02);
            for (let i = 0; i < 3; i++)
              this.tone(
                'sine',
                rnd(1550, 2100) + i * 280,
                rnd(2200, 3000) + i * 320,
                0.032 * v,
                0.003,
                0.06,
                0.025 + i * 0.028,
              );
            break;
          // Splash Cannon: pressurized water-jet pulse layered over the continuous nozzle spray loop.
          case 'splash':
            this.feedSplashJet(remote ? [x, z] : null);
            this.hiss('bandpass', 1100, 2600, 0.9, 0.16 * v, 0.004, 0.12);
            this.tone('sine', 240, 145, 0.1 * v, 0.002, 0.07);
            break;
          // Pistol with a chest: low thump under a bright bark.
          case 'magnum':
            crack(0.38);
            this.hiss('bandpass', 2100, 380, 0.7, 0.65 * v, 0.001, 0.15);
            this.tone('square', 330, 60, 0.3 * v, 0.001, 0.15);
            this.tone('sine', 95, 38, 0.55 * v, 0.002, 0.22);
            break;
          // Stargazer: one heavy bolt-action round. A hard supersonic snap on top of the crack, a deep boom, a long tail
          // rolling away down the road (nothing like the rifle's short bark), then the bolt worked ready for the next.
          case 'stargazer':
            crack(0.6);
            this.hiss('highpass', 7500, 4000, 0.7, 0.3 * v, 0.0005, 0.008);
            this.hiss('bandpass', 1700, 260, 0.7, 0.72 * v, 0.001, 0.24);
            this.tone('sawtooth', 240, 42, 0.3 * v, 0.001, 0.22);
            this.tone('sine', 88, 30, 0.8 * v, 0.002, 0.42);
            this.hiss('lowpass', 1100, 140, 0.5, 0.26 * v, 0.03, 1.1, 0.02);
            this.boltBody(0.34, remote ? 0.6 : 1);
            if (!remote) {
              this.tone('triangle', 3600, 3500, 0.03, 0.001, 0.05, 0.62);
              this.tone('triangle', 4700, 4600, 0.016, 0.001, 0.04, 0.71);
            } // the big case on the floor
            break;
          default:
            crack(0.3);
            this.hiss('bandpass', 1900, 500, 0.7, 0.5 * v, 0.001, 0.11);
            this.tone('sawtooth', 300, 70, 0.28 * v, 0.001, 0.09);
        }
        // Your own brass tinkling on the floor (not every shot, so rapid fire doesn't turn into a wind chime).
        if (
          !remote &&
          (id === 'pistol' ||
            id === 'magnum' ||
            id === 'deagle' ||
            id === 'rifle' ||
            (id === 'smg' && Math.random() < 0.4) ||
            (id === 'minigun' && Math.random() < 0.15))
        ) {
          const w = rnd(0.28, 0.45);
          this.tone('triangle', 4300, 4150, 0.022, 0.001, 0.04, w);
          this.tone('triangle', 5300, 5200, 0.012, 0.001, 0.03, w + rnd(0.07, 0.12));
        }
      },
    );
  }
  /** A bolt worked (`when` s from now): lifted and drawn back, "clack", then pushed home and turned down, "clunk". */
  private boltBody(when: number, v: number): void {
    this.hiss('bandpass', 2400, 1400, 1.2, 0.1 * v, 0.003, 0.04, when);
    this.tone('square', 720, 560, 0.08 * v, 0.002, 0.03, when);
    this.hiss('bandpass', 1800, 1100, 1.2, 0.08 * v, 0.004, 0.05, when + 0.08);
    this.hiss('bandpass', 2000, 2800, 1.2, 0.09 * v, 0.004, 0.04, when + 0.17);
    this.tone('square', 900, 1150, 0.1 * v, 0.002, 0.035, when + 0.19);
    this.tone('triangle', 380, 290, 0.08 * v, 0.002, 0.05, when + 0.22);
  }
  /** A melee swing or a throw (`shoot` with a close-in or throwable index): a whoosh shaped by the weapon. */
  private swing(id: string, pos: [number, number] | null): void {
    const v = (pos ? 0.7 : 1) * rnd(0.85, 1.05);
    this.emit(pos, { reach: 1.2, wet: 0.15, jit: 0.08, prio: !pos }, () => {
      switch (id) {
        // A fat, woody whoosh with a little air thump under it.
        case 'bat':
          this.hiss('bandpass', 320, 900, 1.1, 0.32 * v, 0.07, 0.11);
          this.tone('sine', 110, 80, 0.08 * v, 0.05, 0.08);
          break;
        // Quick, bright and thin: "tsip".
        case 'machete':
          this.hiss('bandpass', 1800, 5200, 2.2, 0.24 * v, 0.03, 0.06);
          this.hiss('highpass', 6000, 8000, 0.7, 0.05 * v, 0.02, 0.05);
          break;
        // Throwables: a cute "hup!" and an arcing whoosh; the bottle sloshes, the rattle chatters as it leaves the hand.
        default:
          this.vocal(rnd(340, 420), rnd(420, 480), 650 * 1.25, 1080 * 1.25, 0.16 * v, 0.01, 0.09);
          this.hiss('bandpass', 600, 2200, 1.2, 0.2 * v, 0.05, 0.16, 0.04);
          if (id === 'firebomb')
            for (let i = 0; i < 3; i++)
              this.tone(
                'sine',
                rnd(260, 380),
                rnd(500, 700),
                0.05 * v,
                0.004,
                0.04,
                0.02 + i * 0.05,
              );
          else if (id === 'rattle')
            for (let i = 0; i < 4; i++)
              this.tone('triangle', rnd(2800, 4000), 2600, 0.04 * v, 0.001, 0.015, i * 0.03);
          else if (id === 'duck') {
            for (let i = 0; i < 4; i++)
              this.tone(
                'triangle',
                1500 + i * 160,
                1300 + i * 140,
                0.045 * v,
                0.001,
                0.016,
                i * 0.026,
              );
            this.duckVoice(v * 0.65, 0.03, false);
          }
      }
    });
  }
  /** Your swing connected: a hollow toy "bonk" over a smack, or (`heavy`, the axe) a deep chunky thwack. */
  meleeHit(heavy: boolean): void {
    this.emit(null, { jit: 0.1, wet: 0.2, prio: true }, () => {
      if (heavy) {
        this.tone('sine', 170, 50, 0.55, 0.002, 0.2);
        this.hiss('bandpass', 1500, 300, 0.9, 0.45, 0.002, 0.12);
        this.hiss('lowpass', 900, 120, 0.7, 0.3, 0.004, 0.18, 0.02);
        this.tone('triangle', 330, 240, 0.1, 0.002, 0.06);
      } else {
        this.tone('triangle', rnd(560, 640), 260, 0.3, 0.001, 0.09);
        this.tone('sine', 220, 120, 0.28, 0.002, 0.1);
        this.hiss('bandpass', 2200, 700, 1, 0.25, 0.001, 0.05);
      }
    });
  }
  /** Last `clang` time: an SMG spraying a Tinpot rings it at most ~9 times a second. */
  private clangAt = -1;
  /**
   * A bullet bouncing off a Tinpot's pot: a bright ping, the pot's hollow clonk, now and then a ricochet "pyew".
   * `type` ZT.HARDHAT: a hard hat instead, a dull plastic "TOK" over a hollow shell, a short ring and the odd whine.
   */
  clang(x: number, z: number, type?: number): void {
    if (!this.ctx) {
      this.srcY = null;
      return;
    }
    const now = this.ctx.currentTime;
    if (now - this.clangAt < 0.11) {
      this.srcY = null;
      return;
    }
    this.clangAt = now;
    this.emit([x, z], { reach: 1.5, wet: 0.35, jit: 0.08 }, () => {
      if (type === ZT.HARDHAT) {
        this.hiss('highpass', 3000, 1800, 0.7, 0.28, 0.001, 0.015);
        this.tone('triangle', rnd(760, 860), 620, 0.3, 0.001, 0.05);
        this.tone('sine', rnd(330, 380), 300, 0.28, 0.001, 0.1);
        this.hiss('bandpass', 1200, 700, 2.5, 0.17, 0.001, 0.06);
        this.ping(rnd(950, 1100), 0.04, 0.16, 0.005);
        if (Math.random() < 0.35)
          this.tone('sine', rnd(2600, 3200), rnd(1100, 1500), 0.045, 0.005, 0.22, 0.02);
        return;
      }
      this.hiss('highpass', 4000, 2500, 0.7, 0.18, 0.001, 0.02);
      this.ping(rnd(1150, 1700), 0.2, 0.35);
      this.tone('sine', 520, 470, 0.12, 0.001, 0.07);
      if (Math.random() < 0.3)
        this.tone('sine', rnd(2800, 3400), rnd(1500, 1900), 0.04, 0.005, 0.2, 0.02);
    });
  }
  /** Your Pillow Vest soaked up part of a hit: a soft "pomf", a feathery rustle and a tiny reassuring blip. */
  armorHit(): void {
    this.emit(null, { jit: 0.1 }, () => {
      this.hiss('lowpass', 1100, 220, 0.6, 0.32, 0.008, 0.14);
      this.tone('sine', 160, 90, 0.2, 0.006, 0.1);
      this.hiss('highpass', 4500, 3000, 0.6, 0.05, 0.03, 0.3, 0.03);
      this.tone('triangle', 620, 820, 0.05, 0.004, 0.07, 0.02);
    });
  }
  /** A Hot Sauce bottle smashing: glass crash and tinkling shards, then a "fwoomp" that opens into a roar. */
  fireStart(x: number, z: number): void {
    this.emit([x, z], { reach: 2, wet: 0.45, prio: true, jit: 0.05 }, () => {
      this.hiss('highpass', 3500, 6000, 0.6, 0.35, 0.001, 0.12);
      for (let i = 0; i < 5; i++)
        this.tone(
          'triangle',
          rnd(2600, 5200),
          rnd(2400, 5000),
          0.06,
          0.001,
          rnd(0.05, 0.12),
          rnd(0, 0.18),
        );
      this.hiss('bandpass', 300, 1800, 0.8, 0.5, 0.2, 0.15, 0.04);
      this.tone('sine', 60, 110, 0.3, 0.2, 0.4, 0.04);
      this.hiss('lowpass', 1800, 500, 0.6, 0.35, 0.05, 0.6, 0.24);
      this.pops(0.18, 700, 0.8, 0.2);
    });
    this.dip(0.2, 0.3);
  }
  /** One burst from a burning patch: a soft roar (overlapping into a bed), crackle and the odd snap. Returns seconds until the next. */
  fireCrackle(x: number, z: number): number {
    this.emit([x, z], { reach: 0.9, wet: 0.2, jit: 0.15 }, () => {
      this.hiss('lowpass', rnd(500, 750), 350, 0.6, 0.07, 0.15, rnd(0.35, 0.6));
      this.pops(rnd(0.1, 0.18), rnd(500, 900), rnd(0.15, 0.35));
      if (Math.random() < 0.25)
        this.hiss('bandpass', rnd(1500, 2500), 900, 1.5, 0.12, 0.001, 0.03, rnd(0, 0.2));
    });
    return rnd(0.3, 0.5);
  }
  /**
   * One shake of the Rattle Bomb (called ~5 times a second): a there-and-back of plastic beads, a hollow
   * body knock that survives walls, and now and then a toy bell. Loud on purpose: readable at 25 m.
   */
  rattle(x: number, z: number): void {
    this.emit([x, z], { reach: 3, wet: 0.35, prio: true, jit: 0.05 }, () => {
      for (let s = 0; s < 2; s++) {
        const w = s * rnd(0.08, 0.1);
        this.hiss('bandpass', rnd(3800, 4800), 3500, 1.6, 0.22, 0.003, 0.05, w);
        for (let i = 0; i < 4; i++)
          this.tone(
            'triangle',
            rnd(2600, 4200),
            2400,
            0.1,
            0.001,
            0.014,
            w + i * rnd(0.008, 0.016),
          );
        this.tone('triangle', rnd(760, 860), 680, 0.1, 0.002, 0.04, w);
      }
      if (Math.random() < 0.35) {
        const f = pick([1568, 1760, 2093, 2349]);
        this.tone('sine', f, f, 0.06, 0.002, 0.25);
      }
    });
  }
  /** Launcher grenade going off: bigger and boomier than the puffer pop, with a crackle (or duck pop if a duck just blew there). */
  blast(x: number, z: number, power = 1): void {
    if (this.isDuckBlast(x, z)) {
      this.duckPop(x, z);
      return;
    }
    const d = Math.hypot(x - this.lis.x, z - this.lis.z),
      v = power < 1 ? 0.6 : 1;
    this.emit([x, z], { reach: 2.5, wet: 0.6, jit: 0.05, prio: true }, () => {
      this.hiss('lowpass', 2600, 70, 0.4, v, 0.003, 0.85);
      this.tone('sine', 95, 24, v, 0.003, 0.6);
      this.hiss('highpass', 3200, 1600, 0.5, 0.3 * v, 0.004, 0.25, 0.05);
      for (let i = 0; i < 4; i++)
        this.hiss('bandpass', rnd(2000, 4000), 800, 2, 0.06 * v, 0.002, 0.05, rnd(0.15, 0.6)); // debris
    });
    this.dip(0.6 * v, 0.5);
    this.shellshock(d, 6 * power);
  }
  dryFire(): void {
    this.emit(null, { jit: 0.05 }, () => this.tone('square', 900, 700, 0.12, 0.001, 0.03));
  }

  /**
   * Reload foley spread over the reload time: mag out/in, shell by shell, or break-open. `at`: a teammate's
   * reload, heard where they stand (quieter, and left to play out: your own cancelReload does not stop it).
   */
  reload(weapon = 0, at?: readonly [number, number]): void {
    const w = WEAPONS[weapon],
      T = w?.reload ?? 1.5,
      keep = (s: AudioScheduledSourceNode | null) => {
        if (s && !at) this.pending.push(s);
      };
    if (!at) this.cancelReload();
    if (w?.melee || w?.thrown) {
      this.srcY = null;
      return;
    } // nothing to reload
    this.emit(at ?? null, { jit: 0.04, reach: 0.7 }, () => {
      switch (w?.id) {
        case 'shotgun':
        case 'autoshotgun': {
          const n = Math.max(2, Math.min(7, Math.floor((T - 0.5) / 0.3)));
          for (let i = 0; i < n; i++) {
            const at = 0.3 + (i * (T - 0.6)) / n + rnd(-0.03, 0.03);
            keep(this.hiss('bandpass', 2200, 1200, 1.2, 0.07, 0.004, 0.05, at));
            keep(this.tone('square', 880, 720, 0.07, 0.002, 0.03, at + 0.03));
          }
          break;
        }
        // A mounted gun overheats: a sizzle and a falling whine while it cools (minigun), or the breech clanks open for the next shell.
        case 'minigun':
          keep(this.tone('sawtooth', 900, 160, 0.08, 0.01, Math.min(1.2, T * 0.4)));
          keep(this.hiss('highpass', 4200, 2600, 0.5, 0.1, 0.05, T * 0.8));
          break;
        case 'cannon':
        case 'rockets':
          keep(this.tone('square', 260, 200, 0.12, 0.003, 0.06));
          keep(this.hiss('bandpass', 700, 400, 1, 0.1, 0.02, 0.14, T * 0.45));
          keep(this.tone('sine', 150, 90, 0.25, 0.003, 0.1, T * 0.7));
          break;
        // Stargazer: the bolt up and back, a stripper clip seated, five rounds thumbed down, the clip flicked away
        // (the bolt closes in reloadDone).
        case 'stargazer':
          keep(this.hiss('bandpass', 2400, 1400, 1.2, 0.1, 0.003, 0.04, 0.05));
          keep(this.tone('square', 720, 560, 0.08, 0.002, 0.03, 0.05));
          keep(this.hiss('bandpass', 1800, 1100, 1.2, 0.08, 0.004, 0.05, 0.14));
          keep(this.hiss('bandpass', 1500, 800, 1, 0.1, 0.01, 0.08, T * 0.32));
          keep(this.tone('square', 640, 520, 0.11, 0.002, 0.04, T * 0.34));
          for (let i = 0; i < 5; i++)
            keep(this.tone('square', 1300 - i * 40, 1100, 0.05, 0.001, 0.02, T * 0.42 + i * 0.07));
          keep(this.tone('triangle', 3300, 3200, 0.035, 0.001, 0.2, T * 0.68));
          break;
        case 'launcher':
          keep(this.tone('sine', 210, 120, 0.2, 0.003, 0.08));
          keep(this.tone('square', 1100, 900, 0.06, 0.002, 0.03, 0.05));
          keep(this.hiss('bandpass', 900, 500, 1, 0.1, 0.02, 0.15, T * 0.5));
          keep(this.tone('sine', 170, 100, 0.22, 0.003, 0.08, T * 0.62));
          break;
        case 'bubble':
          keep(this.tone('square', 680, 520, 0.07, 0.002, 0.03));
          keep(this.hiss('bandpass', 1200, 700, 1.4, 0.08, 0.004, 0.06, 0.03));
          for (let i = 0; i < 3; i++)
            keep(
              this.tone('sine', 280 + i * 90, 520 + i * 110, 0.1, 0.004, 0.07, T * 0.22 + i * 0.11),
            );
          keep(this.hiss('bandpass', 900, 2400, 1.2, 0.09, 0.04, 0.25, T * 0.55));
          keep(this.tone('square', 820, 1040, 0.08, 0.002, 0.035, T * 0.78));
          break;
        case 'splash':
          keep(this.hiss('highpass', 3400, 1600, 0.6, 0.12, 0.01, 0.35));
          keep(this.tone('sawtooth', 420, 140, 0.07, 0.01, Math.min(1.0, T * 0.4)));
          keep(this.hiss('lowpass', 600, 1400, 0.9, 0.1, 0.1, T * 0.5, T * 0.3));
          break;
        default:
          keep(this.tone('square', 500, 300, 0.1, 0.002, 0.04));
          keep(this.hiss('bandpass', 1300, 600, 1, 0.1, 0.01, 0.08, 0.04)); // mag out
          keep(this.hiss('bandpass', 1500, 900, 1, 0.08, 0.02, 0.1, T * 0.5));
          keep(this.tone('square', 760, 900, 0.13, 0.002, 0.05, T * 0.58)); // mag in
      }
    });
  }
  /** Stop reload foley still to come (weapon switched, went down). */
  cancelReload(): void {
    for (const s of this.pending) {
      try {
        s.stop();
      } catch {
        /* already stopped */
      }
    }
    this.pending.length = 0;
  }
  /** The reload finished: the bolt or pump racked. `at`: a teammate's, where they stand. */
  reloadDone(weapon = 0, at?: readonly [number, number]): void {
    if (!at) this.pending.length = 0;
    const w = WEAPONS[weapon],
      id = w?.id;
    if (w?.melee || w?.thrown) {
      this.srcY = null;
      return;
    }
    this.emit(at ?? null, { jit: 0.04, reach: 0.8 }, () => {
      if (id === 'shotgun') {
        this.hiss('bandpass', 1900, 900, 1, 0.14, 0.004, 0.05);
        this.hiss('bandpass', 2300, 1300, 1, 0.16, 0.004, 0.05, 0.12);
        this.tone('square', 420, 330, 0.08, 0.002, 0.04, 0.12);
      } else if (id === 'stargazer') {
        // the bolt pushed home and turned down on a full clip: "clack-clunk"
        this.hiss('bandpass', 2000, 2800, 1.2, 0.1, 0.004, 0.04);
        this.tone('square', 900, 1150, 0.11, 0.002, 0.035, 0.02);
        this.tone('triangle', 380, 290, 0.09, 0.002, 0.05, 0.05);
      } else if (id === 'bubble') {
        this.hiss('highpass', 3200, 5200, 0.7, 0.1, 0.003, 0.07);
        this.tone('sine', 420, 780, 0.12, 0.003, 0.08, 0.02);
        this.tone('square', 960, 1180, 0.08, 0.002, 0.03, 0.04);
      }
      // A mounted gun cooled down: a hiss of steam and a heavy clack as it is ready again.
      else if (w?.slot === 'mount') {
        this.hiss('highpass', 3000, 5000, 0.6, 0.12, 0.01, 0.25);
        this.tone(
          'square',
          id === 'splash' ? 380 : 300,
          id === 'splash' ? 280 : 240,
          0.12,
          0.002,
          0.06,
          0.22,
        );
      } else {
        this.hiss('bandpass', 2600, 1300, 1, 0.1, 0.004, 0.05);
        this.tone('square', 640, 1100, 0.15, 0.002, 0.06, 0.03);
      }
    });
  }
  /**
   * Weapon swap: a cloth swish and a click as it seats. Close-in weapons: a hand squeezing the taped grip and
   * a palm slap (a wooden knock for the bat, a soft blade ring for the machete and axe). Throwables slosh or rattle.
   */
  draw(weapon = 0): void {
    const w = WEAPONS[weapon],
      big = w?.slot === 'primary';
    this.emit(null, { jit: 0.06 }, () => {
      if (w?.melee) {
        this.hiss('bandpass', 1400, 700, 1.4, 0.07, 0.015, 0.08);
        this.tone('sine', 190, 110, 0.12, 0.003, 0.05, 0.09);
        if (w.id === 'bat') this.tone('triangle', 420, 330, 0.05, 0.002, 0.04, 0.1);
        else {
          this.hiss('highpass', 4500, 7500, 0.7, 0.045, 0.06, 0.12, 0.02);
          this.ping(2600, 0.03, 0.3, 0.1);
        }
        return;
      }
      if (w?.thrown === 'fire')
        for (let i = 0; i < 3; i++)
          this.tone('sine', rnd(240, 340), rnd(480, 640), 0.05, 0.004, 0.04, 0.06 + i * 0.06);
      else if (w?.thrown === 'lure')
        for (let i = 0; i < 5; i++)
          this.tone('triangle', rnd(2800, 4000), 2600, 0.035, 0.001, 0.015, 0.05 + i * 0.025);
      else if (w?.thrown === 'duck') {
        this.tone('triangle', 1750, 1400, 0.045, 0.001, 0.015, 0.04);
        this.tone('triangle', 1950, 1550, 0.045, 0.001, 0.015, 0.09);
        this.squeak(600, 760, 0.055, 0.004, 0.05, 0.06);
      } else if (w?.id === 'bubble') {
        this.tone('sine', 420, 640, 0.06, 0.003, 0.045, 0.05);
        this.tone('sine', 540, 820, 0.05, 0.003, 0.045, 0.11);
      }
      this.hiss('bandpass', 800, 1800, 0.8, 0.07, 0.03, 0.1);
      this.tone('square', 1300, 1100, 0.05, 0.001, 0.02, 0.12);
      if (big) this.tone('square', 850, 760, 0.06, 0.001, 0.03, 0.19);
    });
  }
  /** Hit confirmation: a UI tick plus a fleshy smack (a crack for headshots). */
  hit(head: boolean): void {
    this.flat(() => this.tone('triangle', head ? 1500 : 880, head ? 2100 : 620, 0.16, 0.001, 0.05));
    this.emit(null, { jit: 0.12 }, () => {
      this.hiss('lowpass', head ? 2400 : 1300, 250, 0.8, 0.2, 0.002, 0.06);
      this.tone('sine', head ? 260 : 180, 90, 0.18, 0.002, 0.06);
    });
  }
  /** A shove: yours when `x`/`z` are omitted, else a teammate's at that position. */
  shove(x?: number, z?: number): void {
    this.emit(x !== undefined && z !== undefined ? [x, z] : null, { jit: 0.08 }, () => {
      this.hiss('bandpass', 500, 1600, 0.7, 0.4, 0.02, 0.13);
      this.tone('sine', 140, 80, 0.2, 0.005, 0.08, 0.06);
    });
  }

  // ------------------------------------------------------------------ player
  hurt(): void {
    this.emit(null, { jit: 0.1 }, () => {
      this.tone('sawtooth', 210, 70, 0.3, 0.004, 0.2);
      this.hiss('lowpass', 900, 200, 0.5, 0.3, 0.003, 0.12);
      this.vocal(rnd(300, 380), 240, 560 * 1.2, 1450 * 1.2, 0.3, 0.01, 0.16);
    });
  }
  /** A teammate getting bitten (a short "oof" where they are). */
  oof(x: number, z: number): void {
    this.emit([x, z], { jit: 0.12, wet: 0.25 }, () =>
      this.vocal(rnd(320, 420), 260, 560 * 1.2, 1450 * 1.2, 0.35, 0.01, 0.16),
    );
  }
  /** Material feedback follows the same actual surface hit as the visible
   * chips, droplets and grit. Limit one spray of pellets per material. */
  impact(at: { x: number; y: number; z: number }, kind: ContactMaterial, weight: number): void {
    const y = this.srcY ?? at.y;
    this.srcY = null;
    if (!this.ctx || !fin(at.x + at.y + at.z + weight) || !this.every('hit/' + kind, 0.046)) return;
    this.events.contacts++;
    const force =
      (kind === 'infected' ? 0.291 : kind === 'armour' ? 0.237 : kind === 'glass' ? 0.348 : 0.304) *
      clip(weight, 0.31, 1.38);
    this.at(y).emit(
      [at.x, at.z],
      { wet: kind === 'cloth' ? 0.18 : 0.42, jit: 0.085, reach: 0.904 },
      () => {
        this.sample(contact(kind), force);
      },
    );
  }

  /** Material is resolved at the foot, not at the listener. A missing
   * step descriptor is supported for the controlled sound check. */
  step(indoor: boolean, x?: number, z?: number, event?: Step): void {
    const pos = x !== undefined && z !== undefined ? ([x, z] as const) : null;
    const monster = !!event?.infected;
    const ground = event ? this.groundAt?.(event.x, event.y, event.z) : undefined;
    const floor = ground ?? (indoor ? 'tile' : this.scene === 0 ? 'wet' : 'tar');
    const { pitch, gain } = cadence(event?.speed ?? 4.53, !!event?.crouch);
    const side = (event?.foot ?? this.events.steps) & 1 ? 1 : -1;
    const mass = clip(event?.mass ?? 1, 0.49, 2.19);
    const amp = gain * (monster ? 0.825 : pos ? 0.92 : 0.96) * Math.sqrt(mass);
    const pace = (pitch * (monster ? 0.927 : 1)) / Math.sqrt(mass);
    this.emit(
      pos,
      { wet: monster ? 0.29 : 0.25, jit: 0.065, prio: !pos, reach: monster ? 0.676 : 0.78 },
      () => {
        this.events.steps++;
        this.events.lastFloor = floor;
        if (monster) this.events.infected++;
        this.sample(sole(floor), amp, 0, pace, pos ? undefined : side * 0.174);
        if (monster) {
          if (side < 0 && this.voices < 38) this.sample(foley('drag'), amp * 0.37, 0.072, pace);
          return;
        }
        if (!pos || this.voices < 42) {
          const layer = side > 0 ? 'belt' : 'rush';
          this.sample(
            foley(layer),
            amp * (layer === 'belt' ? 0.217 : 0.143),
            0.036,
            pace,
            pos ? undefined : -side * 0.318,
          );
        }
        if (!pos && this.carrying)
          this.wind('lowpass', 650, 380, 1, 0.057, 0.03, 0.05, 0.22, 0.03, 5, 0.4);
      },
    );
  }
  takeoff() {
    this.emit(null, { jit: 0.07 }, () => this.sample(foley('jump'), 0.168, 0, 1, -0.114));
  }
  /** Landing combines a short double plant with the weight settling. */
  land(speed: number, indoor: boolean, event?: Step): void {
    const g = event ? this.groundAt?.(event.x, event.y, event.z) : undefined;
    const floor = g ?? (indoor ? 'tile' : 'tar');
    const v = clip(speed / 7, 0.12, 1.328);
    this.emit(null, { prio: true, jit: 0.04 }, () => {
      this.sample(sole(floor), v * 0.317, 0, 0.924, -0.19);
      this.sample(sole(floor), v * 0.265, 0.035, 0.984, 0.175);
      this.sample(foley('settle'), v * 0.38, 0.008, 1.21);
      this.sample(foley('belt'), v * 0.11, 0.089, 0.94, 0.25);
      this.events.landings++;
    });
  }
  fallAt(p: { x: number; y: number; z: number }, mass: number) {
    if (!this.ctx || !this.every('settling', 0.059)) return;
    const g = this.groundAt?.(p.x, p.y, p.z) ?? 'concrete';
    this.at(p.y).emit([p.x, p.z], { wet: 0.36, jit: 0.1 }, () => {
      const v = clip(mass, 0.81, 1.78);
      this.sample(foley('settle'), 0.375 * v, 0, 1 / Math.sqrt(v));
      this.sample(sole(g), 0.148 * v, 0.022, 0.814);
      this.events.falls++;
    });
  }
  /** Cloth motion independent of footfalls, e.g. turning in place, standing
   * from a crouch or changing direction on a planted foot. */
  private handling(dt: number, l: Listener) {
    const v = l.speed ?? 0;
    if (!l.dead && this.held && dt > 0.0001 && dt < 0.15) {
      const turn = (l.fx * this.held.fz - l.fz * this.held.fx) / dt;
      const stop = ((this.held.speed ?? 0) - v) / dt;
      const posture = !!l.crouch !== !!this.held.crouch;
      if (posture || stop > 20 || Math.abs(turn) > 2.25) {
        if (this.every('fabric', posture ? 0.23 : 0.385))
          this.emit(null, { jit: 0.11 }, () => {
            this.sample(
              foley(posture ? 'crouch' : stop > 20 ? 'rush' : 'turn'),
              posture ? 0.078 : stop > 20 ? 0.065 : 0.043,
              0,
              1,
              clip(turn * 0.075, -0.52, 0.52),
            );
          });
      }
    }
    this.held = l;
  }
  bandage(at?: readonly [number, number]): void {
    this.emit(at ?? null, { jit: 0.029, reach: 0.81, wet: 0.18 }, () => {
      this.sample(foley('bag'), 0.107, 0, 0.97, at ? undefined : -0.23);
      this.sample(foley('tape'), 0.183, 0.18, 1, at ? undefined : 0.153);
    });
  }
  pickup(): void {
    this.flat(() => this.sample(foley('bag'), 0.192, 0, 1.06, 0.161));
  }
  heal(): void {
    this.flat(() =>
      [523, 659, 784, 1046].forEach((f, i) =>
        this.tone('triangle', f, f, 0.18, 0.004, 0.14, i * 0.09),
      ),
    );
  }
  down(): void {
    // An Under-Bed lets go of you because you went down ('unpin' comes just before): no "foot pops free, hah" over this.
    if (this.relief && this.ctx && this.ctx.currentTime - this.relief.t < 0.25) {
      this.hush(this.relief.g, 0.01);
      this.relief = null;
    }
    this.flat(() =>
      [440, 330, 220, 147].forEach((f, i) =>
        this.tone('sawtooth', f, f * 0.94, 0.2, 0.004, 0.2, i * 0.15),
      ),
    );
  }
  win(): void {
    this.flat(() =>
      [523, 659, 784, 1046, 1318].forEach((f, i) =>
        this.tone('square', f, f, 0.16, 0.004, 0.22, i * 0.12),
      ),
    );
  }
  lose(): void {
    this.flat(() =>
      [392, 370, 349, 262].forEach((f, i) =>
        this.tone('sawtooth', f, f * 0.97, 0.2, 0.01, 0.4, i * 0.3),
      ),
    );
  }
  gate(): void {
    this.emit(null, {}, () => {
      this.hiss('lowpass', 300, 900, 1, 0.45, 0.2, 1.6);
      this.tone('square', 660, 660, 0.12, 0.01, 0.2);
      this.tone('square', 880, 880, 0.12, 0.01, 0.3, 0.25);
    });
  }

  // ------------------------------------------------------------------ set pieces (client/src/setpieces.ts, world doors)
  /** Drawbridge lowering (about 7 s): warning bells, a deep motor grind, a big clank as the leaf lands. */
  drawbridge(x: number, z: number): void {
    this.emit([x, z], { reach: 3, wet: 0.5, occlude: false, prio: true }, () => {
      for (let i = 0; i < 9; i++) {
        this.tone('triangle', 1180, 1170, 0.1, 0.002, 0.35, i * 0.7);
        this.tone('triangle', 2360, 2340, 0.03, 0.002, 0.25, i * 0.7);
      }
      this.tone('sawtooth', 48, 52, 0.16, 0.6, 6.4);
      this.tone('square', 96, 92, 0.05, 0.6, 6.4);
      this.hiss('lowpass', 220, 160, 1, 0.22, 0.8, 6.2);
      this.tone('sine', 70, 38, 0.5, 0.004, 0.9, 6.9);
      this.hiss('lowpass', 900, 200, 1, 0.5, 0.004, 0.6, 6.9);
      this.tone('triangle', 640, 610, 0.12, 0.002, 1.4, 6.95);
    });
  }
  /** Boom gate arm swinging up: a short motor whir and a stop click. */
  boomGate(x: number, z: number): void {
    this.emit([x, z], { reach: 2, occlude: false }, () => {
      this.tone('sawtooth', 140, 260, 0.08, 0.05, 1.6);
      this.hiss('bandpass', 900, 1600, 2, 0.08, 0.05, 1.6);
      this.tone('square', 1400, 1300, 0.08, 0.001, 0.05, 1.75);
      this.hiss('highpass', 3000, 2500, 1, 0.12, 0.001, 0.06, 1.75);
    });
  }
  /** Elevator floor chime: a soft two-note ding. */
  liftDing(x: number, z: number): void {
    this.emit([x, z], { reach: 2.5, wet: 0.4 }, () => {
      this.tone('sine', 1319, 1319, 0.14, 0.004, 0.9);
      this.tone('sine', 1047, 1047, 0.14, 0.004, 1.2, 0.32);
    });
  }
  /** The car arrives and faults: a thud, a crackle of sparks and a long ugly buzzer. */
  liftFault(x: number, z: number): void {
    this.emit([x, z], { reach: 3, wet: 0.4, prio: true }, () => {
      this.tone('sine', 90, 40, 0.5, 0.003, 0.5);
      this.hiss('lowpass', 700, 150, 1, 0.35, 0.003, 0.4);
      for (let i = 0; i < 7; i++)
        this.hiss(
          'highpass',
          4500,
          3000,
          1,
          0.16,
          0.001,
          0.05,
          0.15 + i * 0.09 + Math.random() * 0.05,
        );
      this.tone('square', 118, 118, 0.09, 0.01, 1.4, 0.35);
      this.tone('square', 236, 236, 0.04, 0.01, 1.4, 0.35);
    });
  }
  /** Heritage tram bell: a bright double clang. */
  tramBell(x: number, z: number): void {
    this.emit([x, z], { reach: 3.5, wet: 0.5, occlude: false, jit: 0.02 }, () => {
      for (const w of [0, 0.22])
        for (const r of [1, 2.76, 5.4])
          this.tone('triangle', 1020 * r, 1010 * r, 0.16 / r, 0.002, 0.9 / Math.sqrt(r), w);
    });
  }
  /** Power coming up on the tram line: a rising electric hum and a crackle at the pantograph. */
  tramPower(x: number, z: number): void {
    this.emit([x, z], { reach: 3, occlude: false }, () => {
      this.tone('sawtooth', 50, 100, 0.1, 1.2, 1.4);
      this.tone('sine', 100, 200, 0.08, 1.2, 1.4);
      for (let i = 0; i < 5; i++)
        this.hiss('highpass', 5000, 3500, 1, 0.12, 0.001, 0.04, 0.4 + i * 0.25);
    });
  }

  // ------------------------------------------------------------------ common infected
  /** An awake zombie moaning at (x, z); `big` for a Brute. */
  groan(x: number, z: number, big = false): void {
    this.emit([x, z], { jit: 0.12, wet: 0.35, reach: big ? 1.6 : 1 }, () => {
      const [a, b] = pick(VOWELS),
        s = big ? 0.7 : 1,
        f = big ? rnd(48, 62) : rnd(85, 140),
        len = rnd(0.45, 1.1);
      this.vocal(f, f * rnd(0.6, 0.95), a * s, b * s, big ? 0.8 : 0.5, rnd(0.08, 0.2), len);
      if (Math.random() < 0.4) this.hiss('bandpass', rnd(350, 650), 250, 3, 0.12, 0.1, len * 0.8);
    });
  }
  /** A sleepwalker still dozing: a soft snore (in, then a rattly out). */
  snore(x: number, z: number): void {
    this.emit([x, z], { jit: 0.15, wet: 0.25, reach: 0.8 }, () => {
      this.hiss('bandpass', 500, 950, 2, 0.06, 0.5, 0.3);
      this.vocal(rnd(55, 70), 50, 450, 800, 0.22, 0.05, 0.45, 0.6);
    });
  }
  /** A swipe/bite: a whoosh and a snarl. */
  swipe(x: number, z: number): void {
    this.emit([x, z], { jit: 0.12, wet: 0.2, reach: 0.9 }, () => {
      this.hiss('bandpass', 700, 2600, 1.2, 0.2, 0.04, 0.1);
      this.vocal(rnd(140, 185), 110, 650, 1080, 0.4, 0.02, 0.22);
    });
  }
  /** A zombie popping on death; size follows the type, Brutes fall like a wardrobe. */
  pop(x: number, z: number, type = 0): void {
    if (type >= ZT.SNACKER && type <= ZT.BELL) {
      this.bossPop(type, x, z);
      return;
    }
    if (type === ZT.SNORER) {
      this.srcY = null;
      return;
    } // his end is BFX.SNORE_OFF (he rolls away, still snoring)
    const big = type === ZT.BRUTE,
      voiced = type === ZT.WEEPER || type === ZT.PIGGYBACK;
    const s = big
      ? 2.1
      : type === ZT.CHARGER || type === ZT.PUFFER
        ? 1.3
        : type === ZT.SNATCHER || type === ZT.WEEPER
          ? 1.15
          : type === ZT.PIGGYBACK
            ? 0.8
            : 1;
    this.emit([x, z], { jit: 0.1, wet: 0.3, prio: big }, () => {
      this.tone('sine', 520 / s, 90 / s, 0.32, 0.002, 0.14 * s);
      this.hiss('highpass', 1400, 3000, 0.5, 0.18, 0.002, 0.08);
      this.hiss('lowpass', 1600, 200, 0.7, 0.22, 0.002, 0.1 * s);
      if (big) {
        this.vocal(55, 30, 315, 560, 0.8, 0.05, 1.3);
        this.tone('sine', 70, 28, 0.8, 0.004, 0.5, 0.3);
        this.hiss('lowpass', 900, 60, 0.5, 0.55, 0.004, 0.5, 0.3);
      } else if (!voiced && Math.random() < 0.35) {
        const [a, b] = pick(VOWELS);
        this.vocal(rnd(110, 150), rnd(60, 80), a, b, 0.3, 0.02, 0.35);
      }
      switch (type) {
        // Pots and trays clattering to the ground.
        case ZT.TINPOT:
          for (let i = 0, w = 0.03; i < 4; i++, w += rnd(0.05, 0.13))
            this.ping(rnd(700, 1900), 0.12 - i * 0.02, 0.25, w);
          this.hiss('highpass', 3000, 2000, 0.6, 0.08, 0.002, 0.15, 0.03);
          break;
        case ZT.RAINCOAT:
          this.hiss('highpass', 2500, 4000, 0.8, 0.07, 0.01, 0.12, 0.02);
          break; // plastic crinkle
        case ZT.SNATCHER:
          this.hiss('bandpass', 1600, 900, 3, 0.1, 0.05, 0.35, 0.05);
          break; // a last wheeze
        case ZT.WEEPER:
          this.vocal(300, 180, 450 * 1.15, 800 * 1.15, 0.25, 0.03, 0.6, 0.1);
          break; // a final whimper
        case ZT.PIGGYBACK:
          this.vocal(560, 380, 800, 2000, 0.18, 0.01, 0.12, 0.05);
          break; // "hee-"
        case ZT.UNDERBED:
          this.vocal(700, 420, 320, 2300, 0.2, 0.01, 0.3, 0.04);
          this.hiss('lowpass', 700, 200, 0.7, 0.1, 0.004, 0.08, 0.3);
          break; // a thin nasal "eeee" and a slipper flopping down
        case ZT.HARDHAT:
          for (let i = 0, w = 0.12; i < 3; i++, w += 0.16 - i * 0.04) {
            this.tone('triangle', 800, 640, 0.1 - i * 0.025, 0.001, 0.04, w);
            this.tone('sine', 360, 320, 0.08 - i * 0.02, 0.001, 0.07, w);
          }
          break; // the hard hat bouncing away
        case ZT.TOOTH_FAIRY:
          for (let i = 0; i < 4; i++)
            this.ping(rnd(2200, 3800), 0.08 - i * 0.015, 0.25, i * rnd(0.03, 0.06));
          this.vocal(740, 380, 900, 2200, 0.16, 0.01, 0.18);
          this.hiss('bandpass', 2400, 1200, 1.4, 0.1, 0.004, 0.12);
          break;
        case ZT.FLOATIE:
          // The loud latex balloon POP comes from ['pop'] -> floatiePop(); keep a soft vinyl flap here for fallback/local deaths.
          this.hiss('bandpass', 1400, 500, 1.2, 0.14, 0.002, 0.07);
          this.squeak(340, 180, 0.09, 0.003, 0.08);
          break;
      }
    });
  }
  /**
   * A signature boss going down. Snacker: a long deflating raspberry, a burp and a floor-shaking flop. Nurse: the
   * monitor flatlines over her cart tipping, bottles everywhere. Pillow: a soft poof of feathers (bigger piles thump
   * too). Bell Ringer: one last cracked strike, two bells beating against each other, and the bell hitting the ground.
   */
  private bossPop(type: number, x: number, z: number): void {
    const d = Math.hypot(x - this.lis.x, z - this.lis.z);
    this.emit(
      [x, z],
      { reach: type === ZT.PILLOW_S ? 1.5 : 2.5, wet: 0.5, prio: true, jit: 0.03 },
      () => {
        switch (type) {
          case ZT.SNACKER:
            this.growl(120, 50, 0.5, 0.02, 1.2);
            this.wind('lowpass', 900, 250, 0.7, 0.25, 0.02, 0.6, 0.5);
            this.vocal(75, 55, 450, 800, 0.45, 0.03, 0.5, 1.25);
            this.tone('sine', 70, 26, 0.95, 0.004, 0.55, 1.6);
            this.hiss('lowpass', 900, 60, 0.5, 0.55, 0.004, 0.5, 1.6);
            break;
          case ZT.NURSE:
            this.horn([988], 0.09, 1.6, 0.4, 0.05, 1, 2600);
            this.tone('sine', 90, 35, 0.75, 0.004, 0.4);
            this.hiss('lowpass', 1400, 120, 0.6, 0.5, 0.003, 0.35);
            for (let i = 0, w = 0.08; i < 5; i++, w += rnd(0.05, 0.14))
              this.ping(rnd(1800, 3200), 0.09, 0.3, w);
            this.vocal(420, 220, 1000, 2500, 0.3, 0.03, 0.7, 0.1);
            break;
          case ZT.PILLOW_L:
          case ZT.PILLOW_M:
          case ZT.PILLOW_S: {
            const k = type === ZT.PILLOW_L ? 1 : type === ZT.PILLOW_M ? 1.3 : 1.7;
            this.hiss('bandpass', 1400 * k, 300, 0.7, 0.45 / k, 0.004, 0.3);
            this.tone('sine', 130 * k, 55, 0.5 / k, 0.004, 0.25);
            this.feathersBody(1.2);
            break;
          }
          case ZT.BELL:
            this.bell(110, 0.2, 3.5);
            this.bell(113.5, 0.13, 2.4, 0.004);
            this.vocal(52, 34, 315, 560, 0.55, 0.06, 1.2, 0.2);
            this.tone('sine', 55, 22, 1, 0.004, 0.9, 0.9);
            this.hiss('lowpass', 700, 50, 0.5, 0.6, 0.004, 0.8, 0.9);
            this.ping(330, 0.15, 1.4, 0.92);
            break;
          case ZT.SHEEP:
            this.vocal(280, 115, 580, 1300, 0.36, 0.02, 0.55);
            this.tone('sine', 150, 52, 0.42, 0.004, 0.3);
            this.hiss('lowpass', 1200, 180, 0.7, 0.3, 0.004, 0.28);
            this.ping(1319, 0.09, 0.45, 0.08);
            break;
        }
      },
    );
    if (type === ZT.SNACKER) this.snackFull = 0;
    if (type === ZT.NURSE) this.nurseMad = false;
    if (type === ZT.SNACKER || type === ZT.BELL) {
      this.dip(0.45, 0.6);
      this.shellshock(d, 3);
    }
  }

  /** The horde call: screams from all around, over a rising siren-like swell. */
  horde(): void {
    for (let i = 0; i < 6; i++) {
      this.emit(
        this.around(rnd(22, 45)),
        { reach: 4, wet: 0.6, occlude: false, jit: 0.1, prio: true },
        () =>
          this.vocal(
            rnd(170, 260),
            rnd(100, 140),
            650,
            1080,
            0.5,
            0.15,
            rnd(0.8, 1.4),
            i * rnd(0.12, 0.25),
          ),
      );
    }
    this.emit(null, {}, () => {
      for (let i = 0; i < 4; i++)
        this.tone('sawtooth', 190 + i * 37, 420 + i * 61, 0.07, 0.5, 1.7, i * 0.08);
      this.hiss('bandpass', 500, 1500, 2, 0.2, 0.7, 1.6);
    });
  }

  // ------------------------------------------------------------------ specials
  /**
   * A special's idle presence cue, so you hear it before it acts. Each has its own register and rhythm:
   * Leaper high fast chitter, Charger low slow snorts, Drooler mid irregular bubbles, Puffer a wheezy
   * breath, Brute a deep growl and heavy footfalls, Alarm Clock a tick-tock. Returns seconds until the next cue.
   */
  special(type: number, x: number, z: number, st: number): number {
    const at: [number, number] = [x, z],
      o: Emit = { jit: 0.08, wet: 0.3, prio: true, reach: 1.3 };
    switch (type) {
      case ZT.LEAPER:
        this.emit(at, o, () => {
          for (let i = 0, w = 0; i < 4; i++, w += rnd(0.04, 0.08))
            this.tone('square', rnd(1100, 1700), 950, 0.07, 0.002, 0.025, w);
          this.hiss('highpass', 3000, 4000, 0.7, 0.05, 0.01, 0.15);
        });
        return rnd(2.2, 4);
      case ZT.CHARGER:
        this.emit(at, o, () => {
          this.hiss('bandpass', 700, 400, 1.6, 0.3, 0.01, 0.12);
          this.hiss('bandpass', 650, 380, 1.6, 0.26, 0.01, 0.12, 0.28);
          this.vocal(70, 58, 315, 560, 0.45, 0.1, 0.5, 0.5);
        });
        return rnd(3, 5);
      case ZT.DROOLER:
        this.emit(at, o, () => {
          for (
            let i = 0, w = 0, n = 3 + ((Math.random() * 3) | 0);
            i < n;
            i++, w += rnd(0.05, 0.16)
          )
            this.tone('sine', rnd(180, 320), 520, 0.13, 0.003, 0.05, w);
        });
        return rnd(2.5, 4.5);
      case ZT.PUFFER:
        this.emit(at, o, () => {
          this.hiss('bandpass', 700, 1700, 2.5, 0.11, 0.6, 0.2);
          this.vocal(100, 78, 450, 800, 0.3, 0.05, 0.5, 0.8);
          this.hiss('lowpass', 900, 300, 0.7, 0.05, 0.05, 0.5, 0.8);
        });
        return rnd(2.8, 4);
      case ZT.BRUTE:
        if (st === ZSTATE.RUN) {
          this.emit(at, { ...o, reach: 2.2 }, () => {
            this.tone('sine', 65, 32, 0.55, 0.004, 0.22);
            this.hiss('lowpass', 500, 80, 0.6, 0.3, 0.004, 0.18);
          });
          if (Math.random() < 0.12) this.groan(x, z, true);
          return rnd(0.4, 0.46);
        }
        this.groan(x, z, true);
        return rnd(3, 5);
      case ZT.ALARM:
        this.emit(at, { ...o, reach: 1 }, () => {
          this.tone('triangle', 2000, 1980, 0.06, 0.001, 0.025);
          this.tone('triangle', 1600, 1580, 0.06, 0.001, 0.025, 0.5);
        });
        return 1;
      case ZT.SNATCHER:
        this.emit(at, o, () => {
          // Either a dry two-part cough or a wheezy hum through a scarf.
          if (Math.random() < 0.5) {
            for (let i = 0; i < 2; i++) {
              const w = i * rnd(0.15, 0.22);
              this.hiss('bandpass', 1100, 550, 1.3, 0.22, 0.004, 0.09, w);
              this.vocal(rnd(130, 160), 110, 560, 1450, 0.16, 0.004, 0.08, w);
            }
          } else {
            this.hiss('bandpass', 1700, 2300, 5, 0.07, 0.25, 0.35);
            this.vocal(rnd(105, 120), 98, 320, 900, 0.22, 0.15, 0.6);
          }
        });
        return rnd(2.6, 4.2);
      case ZT.UNDERBED:
        // Out and about: fuzzy slippers scuttling (quick soft scuffs), a squeak and a snicker now and then. Holding
        // someone: its muffled snicker from under the car, so the team can find who is caught. Hiding: silent (its
        // tell is BFX.UB_GIGGLE); fighting: remotes.ts plays the swipes.
        if (st === ZSTATE.RUN) {
          this.emit(at, { ...o, reach: 1.1, jit: 0.1, prio: false }, () => {
            for (let i = 0, w = 0; i < 3; i++, w += rnd(0.07, 0.09))
              this.hiss('bandpass', rnd(1600, 2600), 1200, 1.3, 0.07, 0.004, 0.04, w);
            if (Math.random() < 0.15) this.squeak(rnd(1400, 1800), 1300, 0.03, 0.004, 0.05, 0.1);
            if (Math.random() < 0.12) this.ubGiggle(2, 0.08, 0.1, false, 0.05);
          });
          return rnd(0.26, 0.32);
        }
        if (st === ZSTATE.PIN) {
          // Holding an ankle right where you stand: it is yours, and still there (`ch5Tick` ends your struggle without this).
          if (Math.hypot(x - this.lis.x, z - this.lis.z) < 4 && this.ctx)
            this.ubPinAt = this.ctx.currentTime;
          this.emit(at, { ...o, reach: 1.4 }, () => this.ubGiggle(3, 0.1, 0.13, true));
          return rnd(1.3, 1.9);
        }
        this.srcY = null;
        return 0.5;
      case ZT.SNORER:
        // No idle cue (his breaths are BFX); this is only a heartbeat: he is still lying there (`ch5Tick`).
        this.srcY = null;
        if (this.ctx) this.snorBeat = this.ctx.currentTime;
        return 0.5;
      case ZT.TOOTH_FAIRY:
        // Coin-pouch jingle and fluttering tinsel wings as she stalks or bolts.
        this.emit(at, { ...o, reach: 1.4, jit: 0.08 }, () => {
          for (let i = 0; i < 3; i++) this.ping(rnd(2600, 4200), 0.045, 0.16, i * rnd(0.05, 0.09));
          this.wind('bandpass', 2400, 3200, 1.6, 0.05, 0.02, 0.08, 0.1, 0, 18, 0.45);
          if (Math.random() < 0.4)
            this.vocal(rnd(700, 820), rnd(620, 720), 900, 2400, 0.11, 0.008, 0.08, 0.06);
        });
        return st === ZSTATE.RUN ? rnd(1.0, 1.7) : rnd(2.0, 3.4);
      case ZT.SHEEP:
        this.emit(at, { ...o, reach: 1.5, jit: 0.08 }, () => {
          if (st === ZSTATE.RUN || st === ZSTATE.CHARGE) {
            for (let i = 0; i < 2; i++) {
              const w = i * rnd(0.16, 0.22);
              this.tone('triangle', 260, 155, 0.14, 0.002, 0.045, w);
              this.hiss('lowpass', 650, 200, 0.8, 0.09, 0.002, 0.045, w);
            }
            if (Math.random() < 0.3) this.sheepBleat(0.18, 0.2, 0.04);
            if (Math.random() < 0.4) this.ping(1568, 0.03, 0.2, 0.03);
          } else {
            this.sheepBleat(0.16, 0.26, 0);
            this.ping(1568, 0.028, 0.24, 0.05);
          }
        });
        return st === ZSTATE.RUN || st === ZSTATE.CHARGE ? rnd(0.45, 0.7) : rnd(2.5, 4.2);
      case ZT.PIGGYBACK:
        // A little "hee-hee-hee" cackle, each giggle a touch lower.
        this.emit(at, o, () => {
          for (let i = 0, n = 3 + ((Math.random() * 3) | 0); i < n; i++)
            this.vocal(
              rnd(430, 520) * (1 - i * 0.04),
              rnd(360, 420),
              800,
              2000,
              0.2,
              0.008,
              0.06,
              i * rnd(0.09, 0.12),
            );
        });
        return rnd(2, 3.5);
      case ZT.WEEPER:
        // Only while she sits: hitching breaths in, a wavering wail out, sometimes a sniffle. Carries ~30 m.
        if (st !== ZSTATE.IDLE && st !== ZSTATE.WINDUP) return 0.5;
        if (this.torchOn(x, z)) {
          // Your torch is on her: the sobs come quicker, the wail climbs and frays, and a growl grows under it the
          // longer the beam stays (her anger builds about 1/s server-side). Turn it off and she settles back.
          const k = Math.min(1, (this.weeperLit += 1) / 4);
          this.emit(at, { ...o, reach: 2.2, wet: 0.45, jit: 0.04 }, () => {
            for (let i = 0; i < 5; i++)
              this.hiss('bandpass', 1200 + i * 180, 1800, 2.5, 0.1, 0.006, 0.04, i * 0.07);
            this.vocal(
              rnd(390, 430) + 60 * k,
              rnd(470, 520) + 80 * k,
              450 * 1.25,
              800 * 1.3,
              0.32,
              0.05,
              0.55,
              0.36,
            );
            this.growl(82, 70, 0.08 + 0.25 * k, 0.2, 0.7, 0.3);
            this.tone('sine', 110, 108, 0.04 + 0.08 * k, 0.2, 0.6, 0.3);
            this.tone('sine', 116.5, 114, 0.04 + 0.08 * k, 0.2, 0.6, 0.3);
          });
          return rnd(0.95, 1.25);
        }
        this.weeperLit = Math.max(0, this.weeperLit - 1);
        if (st !== ZSTATE.IDLE) return 0.5;
        this.emit(at, { ...o, reach: 2.2, wet: 0.45, jit: 0.06 }, () => {
          for (let i = 0; i < 3; i++)
            this.hiss('bandpass', 1000 + i * 150, 1500, 2.5, 0.08, 0.01, 0.05, i * 0.11);
          this.vocal(
            rnd(330, 380),
            rnd(230, 260),
            450 * 1.15,
            800 * 1.15,
            0.3,
            0.08,
            rnd(0.6, 0.9),
            0.38,
          );
          if (Math.random() < 0.5)
            this.hiss('bandpass', 2400, 3200, 3, 0.05, 0.03, 0.1, rnd(1.2, 1.4));
        });
        return rnd(1.8, 2.8);
      // --- Signature bosses. Each walks to its own rhythm so you can place it unseen: the Snacker's slow squelchy
      // plod, the Nurse's squeaky cart wheel, the piles' soft slipper patter (smaller = quicker), the Ringer's
      // heavy tread with the bell on its back knocking every other step.
      case ZT.SNACKER: {
        if (this.snackFull > 0) {
          // Someone is inside: muffled thumping from within, and a contented "mm-hm".
          this.emit(at, { ...o, reach: 1.6 }, () => {
            for (let i = 0, w = 0; i < 3; i++, w += rnd(0.13, 0.2)) {
              this.tone('sine', rnd(75, 95), 45, 0.32, 0.004, 0.12, w);
              this.hiss('lowpass', 300, 100, 0.8, 0.12, 0.004, 0.08, w);
            }
            this.hum(rnd(105, 120), 0.2, 0.08, 0.35, 0.6);
            this.hum(rnd(140, 150), 0.16, 0.05, 0.3, 0.95);
          });
          return rnd(1, 1.4);
        }
        if (st === ZSTATE.RUN) {
          this.emit(at, { ...o, reach: 1.8, jit: 0.1 }, () => {
            this.tone('sine', 72, 34, 0.45, 0.005, 0.2);
            this.hiss('lowpass', 700, 160, 0.8, 0.2, 0.004, 0.14);
            this.hiss('bandpass', 520, 260, 2, 0.07, 0.01, 0.1, 0.03); // a squelch as the slipper peels up
          });
          if (Math.random() < 0.15) this.snackVoice(at, o);
          return rnd(0.58, 0.66);
        }
        this.snackVoice(at, o);
        return rnd(2.4, 3.8);
      }
      case ZT.NURSE: {
        if (st === ZSTATE.RUN) {
          // The linen cart's wobbly wheel, "eek-ork" in a steady two-step; enraged she pushes it faster and it shrieks higher.
          const n = this.squeakN++,
            mad = this.nurseMad;
          this.emit(at, { ...o, reach: 1.5, jit: 0.03 }, () => {
            const f = (n % 2 ? 2300 : 2750) * (mad ? 1.15 : 1);
            this.tone('sine', f, f * 1.12, 0.08, 0.015, 0.07);
            this.tone('triangle', f * 0.5, f * 0.56, 0.04, 0.015, 0.06);
            this.hiss('lowpass', 380, 200, 0.7, 0.05, 0.005, 0.07);
            if (n % 6 === 0)
              for (let i = 0; i < 3; i++)
                this.tone(
                  'triangle',
                  rnd(2900, 3600),
                  2800,
                  0.03,
                  0.001,
                  0.05,
                  0.08 + i * rnd(0.03, 0.06),
                ); // IV bottles clink
          });
          return mad ? rnd(0.19, 0.23) : rnd(0.3, 0.36);
        }
        if (this.nurseMad) {
          // Enraged and standing: a sharp "tsk-tsk" and a hiss through her teeth.
          this.emit(at, { ...o, reach: 1.4 }, () => {
            for (let i = 0; i < 2; i++)
              this.hiss('bandpass', 3800, 3000, 3, 0.18, 0.001, 0.02, i * 0.16);
            this.wind('bandpass', 2800, 3600, 1, 0.12, 0.05, 0.25, 0.2, 0.4);
          });
          return rnd(1.6, 2.4);
        }
        // Standing: she hums the lullaby's opening, soft and a touch flat ("Lul-la-by...").
        this.emit(at, { ...o, reach: 1.4, jit: 0.015 }, () => {
          for (const [w, f, len] of [
            [0, 330, 1],
            [1, 330, 1],
            [2, 392, 3],
            [5, 330, 1],
            [6, 330, 2],
          ] as const)
            this.hum(f * 0.985, 0.16, 0.04, 0.2 * len, w * 0.26);
        });
        return rnd(3.2, 4.6);
      }
      case ZT.PILLOW_L:
      case ZT.PILLOW_M:
      case ZT.PILLOW_S: {
        const k = type === ZT.PILLOW_L ? 1 : type === ZT.PILLOW_M ? 1.3 : 1.7; // smaller piles: higher and quicker
        if (st === ZSTATE.RUN) {
          this.emit(at, { ...o, reach: 1.3 / Math.sqrt(k), jit: 0.1 }, () => {
            for (let i = 0, n = 2 + ((Math.random() * 2) | 0); i < n; i++) {
              const w = i * rnd(0.05, 0.09);
              this.tone('sine', 95 * k, 50 * k, 0.24 / k, 0.008, 0.08, w);
              this.hiss('lowpass', 500 * k, 180, 0.6, 0.12 / k, 0.006, 0.07, w);
            }
            if (Math.random() < 0.12)
              this.vocal(rnd(420, 500), 380, 600, 1100, 0.08, 0.01, 0.07, 0.2); // a stifled giggle under the covers
          });
          return rnd(0.5, 0.58) / k;
        }
        // Still: a muffled sleepover under the blanket, a snore and a mumble.
        this.emit(at, { ...o, reach: 1 }, () => {
          this.hiss('bandpass', 450 * k, 800 * k, 2, 0.05, 0.45, 0.3);
          this.vocal(rnd(60, 75) * k, 50 * k, 450, 800, 0.18, 0.05, 0.45, 0.55);
        });
        return rnd(2.5, 4);
      }
      case ZT.BELL: {
        if (st === ZSTATE.RUN) {
          const n = this.bellStep++;
          this.emit(at, { ...o, reach: 2.2, jit: 0.04 }, () => {
            this.tone('sine', 60, 30, 0.55, 0.004, 0.25);
            this.hiss('lowpass', 450, 70, 0.6, 0.3, 0.004, 0.2);
            if (n % 2 === 0) {
              this.bell(220, 0.03, 1.1, 0.05);
              this.creak(40, 30, 700, 0.06, 0.03, 0.25, 0.02);
            }
          });
          if (n % 9 === 4) this.shush(at, o);
          return rnd(0.68, 0.74);
        }
        this.shush(at, o);
        return rnd(3, 4.5);
      }
    }
    return 4;
  }
  /** The Snacker between meals: a stomach growl with gurgles, or a "nom-nom-nom" mumble and a lip smack. */
  private snackVoice(at: [number, number], o: Emit): void {
    this.emit(at, { ...o, reach: 1.6 }, () => {
      if (Math.random() < 0.5) {
        this.growl(rnd(40, 46), 34, 0.32, 0.15, 0.8);
        for (let i = 0, w = 0.3; i < 3; i++, w += rnd(0.08, 0.15))
          this.tone('sine', rnd(90, 160), rnd(220, 300), 0.08, 0.005, 0.06, w);
      } else {
        for (let i = 0; i < 3; i++)
          this.vocal(rnd(115, 130), 100, 450, 800, 0.24, 0.01, 0.12, i * rnd(0.18, 0.22));
        this.hiss('bandpass', 2600, 1600, 2, 0.08, 0.001, 0.02, 0.7);
      }
    });
  }
  /** The Bell Ringer wants quiet: a long breathy "shhhh" over a low hum. */
  private shush(at: [number, number], o: Emit): void {
    this.emit(at, { ...o, reach: 1.8, jit: 0.05 }, () => {
      this.wind('bandpass', 2600, 3300, 0.8, 0.14, 0.25, 0.6, 0.5);
      this.hum(73, 0.16, 0.3, 1.3);
    });
  }
  /** True if your torch is on and pointing at (x, z) within 18 m (horizontal facing, about a 17° cone). */
  private torchOn(x: number, z: number): boolean {
    const l = this.lis,
      dx = x - l.x,
      dz = z - l.z,
      d = Math.hypot(dx, dz);
    return !!l.torch && d < 18 && d > 0.1 && (dx * l.fx + dz * l.fz) / d > 0.955;
  }
  /** Snatcher tell (~0.9 s): the scarf whirling overhead, whooshes coming faster and brighter over a rising whistle. */
  lasso(x: number, z: number): void {
    this.emit([x, z], { reach: 1.6, wet: 0.3, prio: true, jit: 0.04 }, () => {
      for (let i = 0, w = 0; i < 7; i++) {
        const k = i / 6;
        this.hiss('bandpass', 400 + 1400 * k, 700 + 2000 * k, 2, 0.12 + 0.12 * k, 0.04, 0.07, w);
        w += 0.2 - 0.12 * k;
      }
      this.tone('sine', 520, 1400, 0.06, 0.75, 0.12);
      this.tone('triangle', 260, 700, 0.05, 0.75, 0.12);
      this.hiss('bandpass', 900, 1700, 3, 0.07, 0.6, 0.15, 0.1); // a wheezy inhale
    });
  }
  /** The lasso catches someone: a whip crack, a taut twang and a startled "eep!". */
  snatch(x: number, z: number): void {
    this.emit([x, z], { reach: 1.6, wet: 0.3, prio: true, jit: 0.05 }, () => {
      this.hiss('highpass', 3200, 1600, 0.8, 0.5, 0.001, 0.03);
      this.tone('triangle', 190, 170, 0.25, 0.002, 0.3);
      this.tone('sawtooth', 95, 88, 0.08, 0.002, 0.25);
      this.hiss('bandpass', 1200, 500, 1.2, 0.2, 0.005, 0.15, 0.01);
      this.vocal(rnd(440, 520), rnd(700, 800), 650 * 1.25, 1080 * 1.25, 0.35, 0.01, 0.2, 0.06);
    });
  }
  /** The Weeper stirs: the sob catches, then a low rattling growl with a slow beating underneath. Back off. */
  weeperWarn(x: number, z: number): void {
    this.emit([x, z], { reach: 2, wet: 0.3, prio: true, jit: 0.04 }, () => {
      this.hiss('bandpass', 1300, 700, 2, 0.12, 0.004, 0.18);
      this.growl(78, 62, 0.4, 0.35, 0.9, 0.12);
      this.vocal(rnd(72, 82), 60, 450, 800, 0.35, 0.3, 0.9, 0.15);
      this.tone('sine', 110, 104, 0.12, 0.4, 0.7, 0.1);
      this.tone('sine', 116.5, 110, 0.1, 0.4, 0.7, 0.1);
    });
  }
  /**
   * She is awake (~1 s): a gasp, then a two-throated shriek that beats against itself, a rasp and a growl
   * underneath. Ducks the beds; when close, a quiet dissonant stab in your ear.
   */
  weeperScream(x: number, z: number): void {
    const d = Math.hypot(x - this.lis.x, z - this.lis.z);
    this.emit([x, z], { reach: 2.6, wet: 0.5, prio: true, jit: 0.03 }, () => {
      this.hiss('bandpass', 1500, 3200, 1.5, 0.25, 0.03, 0.12);
      this.vocal(rnd(760, 820), 480, 1000, 2500, 0.55, 0.05, 0.9, 0.08);
      this.vocal(rnd(830, 880), 530, 1150, 2900, 0.35, 0.07, 0.85, 0.1);
      this.hiss('bandpass', 2600, 1800, 2, 0.15, 0.06, 0.8, 0.08);
      this.growl(90, 55, 0.3, 0.1, 0.8, 0.1);
    });
    this.dip(0.45, 0.7);
    if (d < 25) {
      const s = 1 - d / 25;
      this.flat(() => {
        this.tone('sine', 233, 225, 0.06 * s, 0.05, 1.1);
        this.tone('sine', 247, 236, 0.06 * s, 0.05, 1.1);
      });
    }
  }
  /** Leaper tell: a stuttering rise that breaks into a shriek (high register, fast rhythm). */
  leap(x: number, z: number): void {
    this.emit([x, z], { jit: 0.05, wet: 0.3, prio: true, reach: 1.4 }, () => {
      for (let i = 0; i < 5; i++)
        this.tone('sawtooth', 450 * 1.25 ** i, 500 * 1.25 ** i, 0.18, 0.003, 0.04, i * 0.055);
      this.tone('sawtooth', 1300, 1750, 0.28, 0.01, 0.25, 0.3);
      this.hiss('bandpass', 3000, 3600, 2, 0.18, 0.01, 0.3, 0.28);
    });
  }
  /** Charger tell: a snorting bull huff and hooves-on-asphalt scraping (low register, slow rhythm). */
  chargeTell(x: number, z: number): void {
    this.emit([x, z], { wet: 0.3, prio: true, reach: 1.67, jit: 0.04 }, () => {
      this.hiss('bandpass', 900, 300, 1.2, 0.5, 0.02, 0.35);
      this.tone('sawtooth', 90, 60, 0.45, 0.06, 0.5);
      for (let i = 0; i < 3; i++)
        this.hiss('highpass', 2600, 1200, 0.7, 0.3, 0.01, 0.12, 0.25 + i * 0.2);
    });
  }
  /** The rush itself: a rising bellow. */
  chargeGo(x: number, z: number): void {
    this.emit([x, z], { wet: 0.3, prio: true, reach: 1.67 }, () => {
      this.tone('sawtooth', 70, 160, 0.5, 0.05, 0.6);
      this.hiss('lowpass', 700, 1800, 0.6, 0.35, 0.05, 0.5);
    });
  }
  /** Charger meets wall (or survivor): a heavy cartoon thud. */
  thud(x: number, z: number): void {
    const d = Math.hypot(x - this.lis.x, z - this.lis.z);
    this.emit([x, z], { reach: 2, wet: 0.5, prio: true }, () => {
      this.tone('sine', 85, 28, 0.9, 0.003, 0.4);
      this.hiss('lowpass', 1200, 80, 0.5, 0.7, 0.003, 0.35);
    });
    this.dip(0.4, 0.3);
    this.shellshock(d, 3);
  }
  /** Drooler tell: a gargle of rising bubbles that speeds up (mid register, irregular rhythm). */
  gurgle(x: number, z: number): void {
    this.emit([x, z], { wet: 0.3, prio: true, reach: 1.43, jit: 0.05 }, () => {
      for (let i = 0, w = 0; i < 7; i++, w += 0.16 - i * 0.015)
        this.tone('sine', rnd(170, 260), rnd(380, 520), 0.22, 0.004, 0.06, w);
      this.vocal(140, 110, 450, 800, 0.3, 0.1, 0.5);
      this.hiss('bandpass', 400, 900, 4, 0.18, 0.05, 0.5);
    });
  }
  spit(x: number, z: number): void {
    this.emit([x, z], { reach: 1.43, wet: 0.3, prio: true }, () => {
      this.hiss('bandpass', 1400, 400, 1.5, 0.45, 0.005, 0.18);
      this.tone('sine', 420, 160, 0.3, 0.005, 0.15);
    });
  }
  splat(x: number, z: number): void {
    this.emit([x, z], { wet: 0.3, jit: 0.08 }, () => {
      this.hiss('lowpass', 900, 150, 0.8, 0.55, 0.004, 0.3);
      this.tone('sine', 140, 50, 0.4, 0.004, 0.25);
    });
  }
  /**
   * A quiet damage tick on you. Standing in Drooler goo: `ramp` 0..1 is how far its damage has climbed (4 → 20 dps
   * over 1.5 s). At 0 a gentle fizz; as it climbs the fizz gets louder and brighter, crackles, and a thin rising
   * sting whines over it: "get out NOW". Inside a Snacker the same tick is a wet digestive gurgle instead.
   */
  sizzle(ramp?: number): void {
    // Held by an Under-Bed (its hold's damage arrives as these ticks): not goo. Its fuzzy grip squeezing your ankle, a
    // pinch and a sharp little breath through your teeth.
    if (this.rootUntil > 0 && !this.lis.swallowed) {
      this.emit(null, { jit: 0.1 }, () => {
        this.hiss('bandpass', 900, 500, 2, 0.08, 0.01, 0.1);
        this.tone('sine', 140, 95, 0.12, 0.004, 0.07);
        this.hiss('bandpass', 2400, 3200, 3, 0.05, 0.01, 0.06, 0.04);
      });
      return;
    }
    if (this.lis.swallowed) {
      this.flat(() => {
        this.tone('sine', rnd(70, 110), 45, 0.14, 0.01, 0.18);
        this.hiss('lowpass', 420, 140, 1.5, 0.08, 0.01, 0.2);
      });
      return;
    }
    const r = Math.max(0, Math.min(1, ramp ?? 0.4)) || 0;
    this.emit(null, { jit: 0.1 }, () => {
      this.hiss(
        'highpass',
        2600 + 1400 * r,
        5000 + 2000 * r,
        0.5,
        0.08 + 0.16 * r,
        0.01,
        0.18 + 0.12 * r,
      );
      this.tone('sine', 300 + Math.random() * 200, 120, 0.06 + 0.05 * r, 0.01, 0.15);
      if (r > 0.35) this.pops(0.05 + 0.12 * r, 2500, 0.15 + 0.15 * r);
      if (r > 0.6)
        this.tone('triangle', 1300 + 900 * r, 1600 + 1100 * r, 0.03 + 0.05 * r, 0.04, 0.16);
    });
  }
  /** Puffer bursting. */
  boom(x: number, z: number): void {
    const d = Math.hypot(x - this.lis.x, z - this.lis.z);
    this.emit([x, z], { reach: 2, wet: 0.5, prio: true, jit: 0.05 }, () => {
      this.hiss('lowpass', 1800, 90, 0.4, 1, 0.004, 0.6);
      this.tone('sine', 110, 30, 0.9, 0.004, 0.45);
    });
    this.dip(0.5, 0.4);
    this.shellshock(d, 4);
  }
  /**
   * A burst-room door coming off (call `at(y)` first). A low body thump and a dark crash, two dry wood cracks,
   * splinters ticking out, planks clonking on the floor, then the room's crowd spills out moaning, a couple of
   * them yelling. `special`: a heavier hit with a throaty roar under the crowd. Played only on the server's 'burst' event.
   */
  doorBurst(x: number, z: number, special: boolean): void {
    const l = this.lis,
      d = Math.hypot(x - l.x, (this.srcY ?? 0) - (l.y ?? 0), z - l.z),
      k = special ? 1.2 : 1;
    this.emit([x, z], { reach: 2, wet: 0.45, prio: true, jit: 0.04 }, () => {
      // The hit: chest-deep thump plus a crash of noise closing down fast.
      this.tone('sine', 95, 32, 0.75 * k, 0.003, 0.35);
      this.hiss('lowpass', 2400, 120, 0.6, 0.55 * k, 0.003, 0.32);
      // Wood giving way: two dry midrange cracks and the door's hollow knock.
      this.hiss('bandpass', 1900, 900, 1.3, 0.45, 0.001, 0.05);
      this.hiss('bandpass', 1300, 700, 1.6, 0.35, 0.001, 0.06, rnd(0.03, 0.06));
      this.tone('triangle', 210, 165, 0.3, 0.002, 0.12);
      // Splinters flying and planks hitting the floor.
      for (let i = 0, w = 0.02; i < 6; i++, w += rnd(0.02, 0.06))
        this.hiss(
          'highpass',
          rnd(2600, 5000),
          2200,
          0.9,
          0.12 * (1 - i * 0.12),
          0.001,
          rnd(0.015, 0.04),
          w,
        );
      for (let i = 0, w = rnd(0.22, 0.3); i < 3; i++, w += rnd(0.08, 0.16)) {
        this.tone('triangle', rnd(240, 420), rnd(200, 300), 0.16 - i * 0.04, 0.002, 0.08, w);
        this.hiss('bandpass', rnd(900, 1600), 600, 2, 0.08, 0.001, 0.05, w);
      }
      // The crowd: two yells, then ragged moans overlapping behind them.
      for (let i = 0; i < 2; i++) {
        const [a, b] = pick(VOWELS);
        this.vocal(
          rnd(165, 240),
          rnd(100, 135),
          a,
          b,
          0.35,
          0.06,
          rnd(0.5, 0.8),
          rnd(0.12, 0.3) + i * 0.15,
        );
      }
      for (let i = 0; i < 3; i++) {
        const [a, b] = pick(VOWELS);
        this.vocal(
          rnd(85, 140),
          rnd(60, 95),
          a,
          b,
          0.3,
          rnd(0.08, 0.2),
          rnd(0.6, 1.1),
          0.45 + i * rnd(0.18, 0.32),
        );
      }
      if (special) {
        this.growl(80, 46, 0.5, 0.08, 0.9, 0.18);
        this.vocal(62, 40, 315, 560, 0.45, 0.1, 0.9, 0.2);
      }
    });
    this.dip(special ? 0.45 : 0.35, 0.35);
    this.shellshock(d, special ? 3.2 : 2.6);
  }
  /** One burst of a twin-bell alarm clock (call every ~0.3 s while it rings). */
  ring(x: number, z: number): void {
    this.emit([x, z], { reach: 2.9, wet: 0.4, prio: true }, () => {
      for (let i = 0; i < 8; i++)
        this.tone('square', i % 2 ? 2350 : 1980, i % 2 ? 2300 : 1950, 0.32, 0.002, 0.03, i * 0.036);
    });
  }
  // --- Booby traps (client/src/traps.ts). Both play Snoozle's lullaby (Brahms' "Wiegenlied", C major) on a
  // music box: the sleepers come to it. The car plays it low and slow over a two-tone horn; the nightlight
  // plays the opening an octave up and quicker. Neither shares a pitch range or rhythm with the Alarm Clock's
  // `ring` (a 2 kHz square trill in 36 ms blips).
  /** A music-box tine: a pure tone and a bright "ting" partial (4.02x, a hair sharp) that dies first. `bend` sags the pitch. */
  private tine(f: number, vol: number, decay: number, when = 0, bend = 1): void {
    this.tone('sine', f, f * bend, vol, 0.002, decay, when);
    this.tone('sine', f * 4.02, f * 4.02 * bend, vol * 0.22, 0.001, decay * 0.18, when);
  }
  /** A car horn: square waves at `fs` through one lowpass, held flat for `hold` s then released; `bend` droops the pitch (a dying battery). */
  private horn(
    fs: readonly number[],
    vol: number,
    hold: number,
    rel: number,
    when = 0,
    bend = 1,
    cut = 1500,
  ): void {
    if (!this.ctx) return;
    if (!fin(vol + hold + rel + when + bend + cut) || bend <= 0 || !fs.every(fin)) {
      this.flag(`horn ${fs.join('/')} vol ${vol} bend ${bend}`);
      return;
    }
    vol = Math.max(0.0002, vol);
    const c = this.ctx,
      t = c.currentTime + when,
      g = c.createGain(),
      lp = c.createBiquadFilter();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.setValueAtTime(vol, t + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + hold + rel);
    lp.type = 'lowpass';
    lp.frequency.value = cut * this.pj;
    lp.Q.value = 0.9;
    lp.connect(g).connect(this.out);
    for (const f of fs) {
      const o = c.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(f * this.pj, t);
      o.frequency.exponentialRampToValueAtTime(f * this.pj * bend, t + hold + rel);
      o.connect(lp);
      o.start(t);
      o.stop(t + hold + rel + 0.05);
      this.track(o);
    }
  }
  /**
   * One 0.5 s pulse of a ringing alarm car (`n` counts pulses from 0). A two-tone horn honks on every pulse,
   * alternating high and low ("HONK-honk", the headlights flash with it), under the lullaby on a low music box
   * at a slow waltz (an eighth note is 0.25 s, so each pulse plays the next two eighths of a 25-pulse loop).
   * The box sags flat over the ring (about 0.8 of a semitone by pulse 30) like a spring running down.
   */
  carAlarm(x: number, z: number, n: number): void {
    if (!fin(n)) n = 0;
    const k = n % 25,
      sag = 1 - Math.min(n, 40) * 0.0015;
    this.emit([x, z], { reach: 3.6, wet: 0.45, prio: true, jit: 0.008 }, () => {
      this.horn(n % 2 ? [330, 392] : [392, 494], n % 2 ? 0.11 : 0.14, 0.17, 0.06);
      for (const [at, f, len] of CAR_TUNE)
        if (at >> 1 === k) this.tine(f * sag, 0.3, 0.25 + len * 0.22, (at & 1) * 0.25);
    });
  }
  /** A nightlight's warning (it plays 0.6 s later unless you step out of its light): a soft tine "uh-oh", the second note sagging, and a lamp click. */
  nightChirp(x: number, z: number, skin?: TrapSkin): void {
    if (skin === 'alarm') {
      this.alarmChirp(x, z);
      return;
    }
    this.emit([x, z], { reach: 1.4, wet: 0.2, prio: true, jit: 0.02 }, () => {
      this.hiss('highpass', 5000, 4000, 0.7, 0.05, 0.001, 0.012);
      this.tine(1568, 0.13, 0.16, 0.02);
      this.tine(1245, 0.14, 0.32, 0.17, 0.94);
    });
  }
  /** A nightlight plays its lullaby (about TRAP.light.ring s): the car's tune an octave up and quicker, with three soft low tines under it. */
  nightLullaby(x: number, z: number, skin?: TrapSkin): void {
    if (skin === 'alarm') {
      this.alarmBell(x, z);
      return;
    }
    const e = 0.18;
    this.emit([x, z], { reach: 2.4, wet: 0.35, prio: true, jit: 0.01 }, () => {
      for (const [at, f, len] of CAR_TUNE)
        if (at < 20) this.tine(f * 2, 0.2, 0.2 + len * e * 1.2 + (at === 19 ? 0.6 : 0), at * e);
      for (const [at, f] of [
        [2, 523],
        [8, 523],
        [14, 698],
      ] as const)
        this.tine(f, 0.09, 1.1, at * e);
    });
  }
  /**
   * A trap stops ringing: the music box runs out of spring, five falling tines spreading apart and going flat,
   * then the mechanism's clunk. The car's is an octave lower, carries further and its horn droops off like a flat battery.
   */
  trapWindDown(kind: 'car' | 'light', x: number, z: number, skin?: TrapSkin): void {
    if (kind === 'light' && this.isAlarm(x, z, skin)) {
      this.alarmDown(x, z);
      return;
    }
    const car = kind === 'car',
      o = car ? 1 : 2;
    this.emit([x, z], { reach: car ? 3 : 1.6, wet: 0.4, jit: 0.01 }, () => {
      if (car) this.horn([392, 494], 0.1, 0.05, 0.6, 0, 0.7, 900);
      let w = car ? 0.2 : 0.05;
      [1047, 988, 880, 784, 659].forEach((f, i) => {
        this.tine(f * o * (1 - i * 0.035), car ? 0.26 : 0.16, 0.5 + i * 0.15, w);
        w += 0.17 + i * 0.09;
      });
      this.hiss('bandpass', 900, 600, 2, car ? 0.12 : 0.07, 0.002, 0.05, w + 0.1);
      this.tone('triangle', 180, 150, car ? 0.1 : 0.06, 0.002, 0.06, w + 0.1);
    });
  }
  /**
   * A trap broken before it went off (a nightlight shot out): a small plastic crack, a few sputters of electric
   * fizzle over a dying mains hum, and the music box's one strangled note sliding away. Kept quiet: it's the good outcome.
   * A car (not sent today) cracks lower and chokes its horn off in a blip.
   */
  trapBreak(kind: 'car' | 'light', x: number, z: number, skin?: TrapSkin): void {
    if (kind === 'light' && this.isAlarm(x, z, skin)) {
      this.alarmBreak(x, z);
      return;
    }
    const car = kind === 'car';
    this.emit([x, z], { reach: car ? 1.5 : 0.9, wet: 0.2, jit: 0.06 }, () => {
      this.hiss('bandpass', car ? 1400 : 3200, car ? 700 : 1800, 1.2, 0.3, 0.001, 0.04);
      this.hiss('bandpass', car ? 2200 : 4500, 2000, 1.5, 0.14, 0.001, 0.03, 0.035);
      for (let i = 0, w = 0.05; i < 4; i++, w += rnd(0.03, 0.09))
        this.hiss(
          'highpass',
          rnd(4000, 6500),
          2500,
          0.8,
          0.07 * (1 - i * 0.2),
          0.002,
          rnd(0.015, 0.04),
          w,
        );
      this.tone('sawtooth', 100, 60, 0.035, 0.005, 0.3, 0.04);
      if (car) this.horn([392, 494], 0.08, 0.04, 0.05, 0.03, 0.85, 900);
      else this.tone('sine', 1319, 330, 0.05, 0.002, 0.22, 0.06);
    });
  }
  // --- The security alarm (Trap.skin 'alarm': the nightlight's daylight skin, same rules, TRAP.light). Electronic,
  // not musical, so it can't be taken for the nightlight's tines and lullaby or the car's horn and music box; and low
  // and steady, not the Alarm Clock's 2 kHz trill in bursts. Warning: two sharp piezo beeps. Ring: an electric bell
  // hammering at about 1.2 kHz for TRAP.light.ring s over a soft siren whoop.
  /** Alarm traps heard so far (by place) and the gate on each one's ringing bell, so a stop or a break can cut it. */
  private alarms = new Map<string, GainNode | null>();
  /**
   * Is the 'light' trap at (x, z) a security alarm? The skin when the caller passed it; else one we heard warn or ring
   * as an alarm; else by the chapter (chapter 5's daylight maps only place alarms).
   */
  private isAlarm(x: number, z: number, skin?: TrapSkin): boolean {
    if (skin !== undefined) return skin === 'alarm';
    return this.alarms.has(spot(x, z)) || this.scene >= 4;
  }
  /** The alarm's warning (it rings 0.6 s later unless you get out of its line): a relay tick and two piezo beeps, "beep-beep". */
  private alarmChirp(x: number, z: number): void {
    const k = spot(x, z);
    if (!this.alarms.has(k)) this.alarms.set(k, null);
    this.emit([x, z], { reach: 1.6, wet: 0.2, prio: true, jit: 0.01 }, () => {
      this.hiss('highpass', 4500, 3500, 0.7, 0.06, 0.001, 0.01);
      for (const w of [0.02, 0.26]) {
        this.beep(3150, 0.09, 0.09, w, 'triangle');
        this.beep(3150, 0.025, 0.09, w, 'square');
      }
    });
  }
  /**
   * The alarm rings (TRAP.light.ring s): the relay snaps in, the bell hammers away over a soft whooping siren. Held a
   * little past the ring so the 'trap' SPENT (its wind-down cuts it) always takes over from a live bell, not a gap.
   */
  private alarmBell(x: number, z: number): void {
    const k = spot(x, z),
      hold = Math.max(0.5, TRAP.light.ring + 0.2);
    this.hush(this.alarms.get(k));
    this.emit([x, z], { reach: 2.8, wet: 0.4, prio: true, jit: 0.01 }, () => {
      const g = this.gated(() => {
        this.hiss('highpass', 3000, 2000, 0.7, 0.12, 0.001, 0.02);
        this.tone('square', 200, 160, 0.06, 0.002, 0.03);
        this.elecBell(1180, 0.085, hold, 21, 0.02);
        this.whoop(700, 1250, 1.6, 0.035, hold, 0.05);
      });
      this.alarms.set(k, g);
    });
  }
  /** The alarm rang out: the hammer slows and stops (strokes spreading apart, each ringing longer), then the relay drops. */
  private alarmDown(x: number, z: number): void {
    const k = spot(x, z);
    this.hush(this.alarms.get(k), 0.05);
    this.alarms.set(k, null);
    this.emit([x, z], { reach: 2, wet: 0.4, jit: 0.01 }, () => {
      let w = 0;
      for (let i = 0; i < 9; i++) {
        const v = 0.07 * (1 - i / 10);
        for (const [r, m] of [
          [1, 1],
          [2.32, 0.5],
          [3.86, 0.25],
        ] as const)
          this.tone('sine', 1180 * r, 1180 * r * 0.998, v * m, 0.001, 0.12 + i * 0.03, w);
        w += 0.05 + i * i * 0.012;
      }
      this.tone('square', 180, 140, 0.06, 0.002, 0.05, w + 0.05);
      this.hiss('bandpass', 1500, 900, 2, 0.06, 0.002, 0.04, w + 0.05);
    });
  }
  /** The alarm shot: a plastic crack, a short electric fizz, the beeper choking off in a falling blip. Quiet: the good outcome. */
  private alarmBreak(x: number, z: number): void {
    const k = spot(x, z);
    this.hush(this.alarms.get(k), 0.01);
    this.alarms.set(k, null);
    this.emit([x, z], { reach: 0.9, wet: 0.2, jit: 0.06 }, () => {
      this.hiss('bandpass', 3000, 1700, 1.2, 0.3, 0.001, 0.04);
      this.hiss('bandpass', 4500, 2000, 1.5, 0.14, 0.001, 0.03, 0.035);
      this.pops(0.1, 2500, 0.2, 0.04);
      this.tone('triangle', 3150, 500, 0.05, 0.002, 0.18, 0.05);
    });
  }
  /** It rang out. */
  alarmOut(): void {
    this.emit(null, {}, () => {
      for (let i = 0; i < 3; i++) this.tone('square', 2100, 1400, 0.16, 0.005, 0.25, i * 0.18);
    });
    this.horde();
  }
  /** A Brute is coming (no position: a growl that fills the street). */
  brute(): void {
    this.emit(null, {}, () => {
      this.tone('sawtooth', 70, 38, 0.55, 0.25, 1.5);
      this.tone('square', 52, 30, 0.3, 0.3, 1.4);
      this.hiss('lowpass', 500, 100, 1, 0.45, 0.3, 1.3);
      this.vocal(50, 36, 315, 560, 0.7, 0.2, 1.4);
    });
    this.dip(0.35, 1.2);
  }

  // ------------------------------------------------ specials and bosses (docs/boss-contract.md)
  // Positional ones take (x, z): call through at(y). Tells, by register and rhythm, so none can be mistaken:
  //   Leaper     high (450-1750 Hz), fast stutter          Charger   low snort + three scrapes, 0.2 s apart
  //   Drooler    mid bubbles, irregular, speeding up       Snatcher  7 accelerating whooshes + a rising whistle
  //   Weeper     sob catch + low beating growl             Brute     (heave) strained rising growl + grinding, 1.2 s
  //   Snacker    one smooth rising suction from 55 Hz, no pulses (INHALE_WINDUP)
  //   Nurse      two sheet snaps, "fwap-FWAP" (ZSTATE.WINDUP via bossWindup)
  //   Ringer     two slow rope creaks over a rising tonal bell hum, ~100-200 Hz (BELL_RAISE)
  //   Snorer     inhale: a nasal draw and palate rattle climbing for 2.5 s, the bubble squeaking up with it, "hnk";
  //              then "mmbbrr" (lips buzzing) 0.5 s before the exhale: "PFF" and a flapping roar, the gale on you
  //   Under-Bed  a muffled nasal snicker from under a car, with bright slipper scuffs to place it (UB_GIGGLE, 0.5 s)
  /** Snacker bellies with someone inside (SWALLOW minus SPIT), the Nurse's enraged flag, footfall counters, how long your torch has been on a Weeper. */
  private snackFull = 0;
  private nurseMad = false;
  private squeakN = 0;
  private bellStep = 0;
  private weeperLit = 0;
  /** Until when (ctx s) a sheet is over your head: dulls the mix; 6 s safety if the 'off' event is lost. */
  private sheetUntil = 0;

  /**
   * A signature boss (ZT type) has come: its arrival sting, no position, ducking the beds like the Brute's.
   * Snacker: a huge stomach growl and a hungry groan. Nurse: a hospital PA chime gone sour (a minor-second rub) and
   * her cart squeaking in. Pillow Pile: a soft "fwumf", muffled giggling and a patter of many slippers. Bell Ringer:
   * one enormous far-off toll and a long "shhhh".
   */
  bossArrive(type: number): void {
    if (type === ZT.SNACKER) this.snackFull = 0;
    if (type === ZT.NURSE) this.nurseMad = false;
    this.emit(null, {}, () => {
      switch (type) {
        case ZT.SNACKER:
          this.growl(44, 32, 0.5, 0.4, 1.6);
          this.hiss('lowpass', 400, 90, 1, 0.35, 0.3, 1.4);
          this.vocal(60, 42, 450, 800, 0.6, 0.3, 1.3, 0.5);
          for (let i = 0, w = 1.3; i < 5; i++, w += rnd(0.07, 0.15))
            this.tone('sine', rnd(70, 130), rnd(200, 260), 0.12, 0.006, 0.08, w);
          break;
        case ZT.NURSE:
          [988, 932, 622].forEach((f, i) => {
            this.tone('sine', f, f * 0.995, 0.13, 0.006, 1.1, i * 0.42);
            this.tone('sine', f * 2, f * 2, 0.025, 0.006, 0.5, i * 0.42);
          });
          for (let i = 0; i < 6; i++)
            this.tone(
              'sine',
              i % 2 ? 2300 : 2750,
              (i % 2 ? 2300 : 2750) * 1.12,
              0.05,
              0.015,
              0.07,
              1.4 + i * 0.33,
            );
          break;
        case ZT.PILLOW_L:
        case ZT.PILLOW_M:
        case ZT.PILLOW_S:
          this.hiss('lowpass', 900, 120, 0.6, 0.5, 0.01, 0.5);
          this.tone('sine', 110, 45, 0.45, 0.01, 0.4);
          for (let i = 0; i < 4; i++)
            this.vocal(rnd(430, 520), 380, 600, 1100, 0.1, 0.008, 0.07, 0.4 + i * rnd(0.09, 0.12));
          for (let i = 0, w = 0.9; i < 10; i++, w += rnd(0.06, 0.12))
            this.tone('sine', rnd(90, 150), 50, 0.12, 0.008, 0.08, w);
          break;
        case ZT.BELL:
          this.bell(73.4, 0.22, 5.5);
          this.wind('bandpass', 2400, 3200, 0.8, 0.12, 0.4, 1.2, 0.8, 1.4);
          break;
        // The Snorer: his mattress springs creaking as he settles, one huge rattling breath drawn in rolling out of the
        // tunnel, then the exhale cue (his first exhale is SNORER.first s after he arrives; that one is positional).
        case ZT.SNORER:
          this.snorerGone(); // a restart into his step brings him again: nothing of the last attempt's may still play
          this.tubeFresh = true;
          this.snorBeat = (this.ctx?.currentTime ?? 0) + 2; // remotes.ts's first `special` for him can take 3 s
          this.creak(24, 20, 900, 0.08, 0.05, 0.6);
          this.linear(() => {
            this.wind('bandpass', 260, 1300, 1.4, 0.22, 1.7, 0, 0.12, 0.3);
            this.growl(30, 50, 0.38, 1.6, 0.2, 0.3);
          });
          this.snoreQ = this.gated(() => this.exhaleTell(SNORER.first));
          break;
        case ZT.SHEEP:
          [523, 659, 784].forEach((f, i) => this.tine(f, 0.11, 0.6, i * 0.16));
          for (let i = 0; i < 3; i++) {
            this.sheepBleat(0.24 - i * 0.03, 0.32, 0.45 + i * 0.26);
            this.tone('sine', 110, 55, 0.22, 0.003, 0.12, 0.5 + i * 0.22);
          }
          this.ping(1047, 0.08, 0.5, 0.55);
          break;
      }
    });
    this.dip(0.4, 1.4);
  }

  /** A signature boss's own wind-up (its snapshot went to ZSTATE.WINDUP; remotes.ts). Only the Nurse uses it today. */
  bossWindup(type: number, x: number, z: number): void {
    // The Snacker and the Bell Ringer tell through 'bfx' (INHALE_WINDUP, BELL_RAISE); piles and the Brute have no windup tell.
    if (type !== ZT.NURSE) return;
    this.emit([x, z], { reach: 1.6, wet: 0.3, prio: true, jit: 0.04 }, () => {
      // Two crisp sheet snaps, the second higher and louder, then a short intake: "fwap - FWAP - hup".
      for (let i = 0; i < 2; i++) {
        const w = i * 0.26;
        this.hiss('bandpass', 1200 + 600 * i, 2400 + 900 * i, 1.4, 0.3 + 0.1 * i, 0.004, 0.06, w);
        this.hiss('lowpass', 700, 250, 0.7, 0.15, 0.003, 0.08, w);
      }
      this.hiss('bandpass', 1400, 2600, 3, 0.06, 0.15, 0.06, 0.42);
    });
  }

  /**
   * A boss effect (shared/bosses.ts BFX `fx`, with its `a` and `b`) by a boss of ZT `type` at (x, z); `mine`: it is
   * about you (you were swallowed, slapped, crushed...). Hit-rate effects are throttled.
   */
  bossFx(fx: number, _type: number, x: number, z: number, mine: boolean, a = 0, b = 0): void {
    const sy = this.srcY,
      l = this.lis,
      d = Math.hypot(x - l.x, sy === null ? 0 : sy - (l.y ?? 0), z - l.z);
    this.srcY = null;
    const at = (o: Emit, body: () => void): void => {
      this.srcY = sy;
      this.emit([x, z], { wet: 0.35, prio: true, ...o }, body);
    };
    switch (fx) {
      // ---- Midnight Snacker
      // Deep inhale wind-up: one long smooth rising suction (noise climbing 180 → 1300 Hz, a chest tone rising
      // from 55 Hz, a rubbery belly stretch), louder all the way to the pull. No pulses: unlike every other tell.
      case BFX.INHALE_WINDUP: {
        const w = Math.max(0.4, a || 1.2);
        at({ reach: 1.9, jit: 0.03 }, () => {
          this.wind('bandpass', 180, 1300, 1.2, 0.5, w, 0, 0.12);
          this.tone('sine', 55, 100, 0.4, w, 0.1);
          this.tone('triangle', 140, 240, 0.08, w, 0.1);
          this.hiss('lowpass', 300, 900, 0.7, 0.2, w * 0.8, 0.2, w * 0.2);
        });
        break;
      }
      // The pull: a fluttering vacuum roar for the whole inhale (its lips flapping at ~7 Hz).
      case BFX.INHALE: {
        const s = Math.max(0.5, a || 2.2);
        at({ reach: 1.9, jit: 0.03 }, () => {
          this.wind('bandpass', 650, 900, 0.8, 0.45, 0.06, s - 0.4, 0.35, 0, 7, 0.35);
          this.wind('lowpass', 280, 220, 0.8, 0.3, 0.06, s - 0.4, 0.35, 0, 17, 0.45);
          this.tone('sine', 85, 75, 0.25, 0.1, s);
        });
        break;
      }
      // Gulp: a cartoon "GLK" dropping fast, then a deep "gloomp" and a pleased "mm". Yours lands right in your ear.
      case BFX.SWALLOW:
        this.snackFull++;
        at({ reach: mine ? 4 : 1.6, jit: 0.04 }, () => {
          this.tone('sine', 420, 110, 0.6, 0.005, 0.12);
          this.hiss('bandpass', 900, 300, 3, 0.3, 0.003, 0.08);
          this.tone('sine', 90, 38, 0.8, 0.01, 0.35, 0.12);
          this.hiss('lowpass', 400, 80, 0.8, 0.4, 0.01, 0.3, 0.12);
          this.hum(110, 0.2, 0.06, 0.45, 0.5);
        });
        break;
      // Spit: a wet "PTOO" (a pressure pop and a rising tone), the landing splat. Broken out (b = 1): the Snacker's pained belch.
      case BFX.SPIT:
        this.snackFull = Math.max(0, this.snackFull - 1);
        at({ reach: 1.6, jit: 0.05 }, () => {
          this.hiss('lowpass', 1800, 200, 0.6, 0.55, 0.002, 0.18);
          this.tone('sine', 160, 480, 0.35, 0.004, 0.12);
          this.tone('sine', 120, 50, 0.45, 0.004, 0.2, 0.28);
          this.hiss('lowpass', 900, 150, 0.8, 0.4, 0.004, 0.25, 0.28);
          for (let i = 0; i < 3; i++)
            this.hiss(
              'bandpass',
              rnd(600, 1400),
              300,
              1.5,
              0.12,
              0.003,
              0.06,
              0.3 + i * rnd(0.04, 0.08),
            );
          if (b === 1) {
            this.vocal(72, 50, 450, 800, 0.5, 0.03, 0.55, 0.05);
            this.growl(60, 40, 0.25, 0.05, 0.5, 0.1);
          }
        });
        break;
      // Belly hit while full: a squelch whose wobble climbs with progress (b) towards the break, a creak near the end.
      case BFX.BELLY_HIT:
        if (!this.every('belly', 0.07)) break;
        at({ reach: 1.2, jit: 0.12 }, () => {
          this.hiss('lowpass', 1200, 250, 1, 0.25, 0.002, 0.07);
          this.tone('sine', 190 + 320 * b, 90, 0.22, 0.003, 0.08);
          if (b > 0.7) this.creak(60, 90, 900, 0.05, 0.01, 0.12, 0.02);
        });
        break;
      // Slap: a big open-hand smack, crack + wet thwack + body thump. Close to 1.0 when it is you.
      case BFX.SLAP:
        at({ reach: 1.5, jit: 0.06 }, () => {
          this.hiss('bandpass', 2200, 900, 0.9, mine ? 0.6 : 0.45, 0.0008, 0.04);
          this.hiss('lowpass', 1500, 200, 0.7, 0.5, 0.002, 0.12);
          this.tone('sine', 150, 60, 0.5, 0.003, 0.15);
        });
        if (mine) this.dip(0.3, 0.2);
        break;

      // ---- Night Nurse
      // Tuck-in: she hums three falling lullaby notes while a soft shimmer twinkles over the corpse until it stands
      // (a s), then the blanket settles. Throttled: never two shimmers at once.
      case BFX.TUCK: {
        if (!this.every('tuck', 0.6)) break;
        const s = Math.max(0.5, a || 1.5);
        at({ reach: 1.6, wet: 0.45, jit: 0.02 }, () => {
          [392, 330, 262].forEach((f, i) => this.hum(f, 0.15, 0.04, 0.3 + i * 0.15, i * 0.3));
          for (let i = 0, n = 7; i < n; i++) {
            const f = pick([2093, 2349, 2637, 3136, 3520]);
            this.tone('sine', f, f, 0.05, 0.01, 0.35, (i * s) / n);
          }
          this.wind('highpass', 4000, 6500, 0.7, 0.04, s * 0.5, 0, s * 0.5);
          this.hiss('lowpass', 600, 150, 0.7, 0.18, 0.02, 0.15, s - 0.1);
        });
        break;
      }
      // The tucked corpse stands: a sleepy rising groan, a cloth rustle and an upward chirp. "It's back."
      case BFX.TUCK_RISE:
        if (!this.every('rise', 0.3)) break;
        at({ reach: 1.3, jit: 0.08, prio: false }, () => {
          const [fa, fb] = pick(VOWELS);
          this.vocal(rnd(85, 100), rnd(130, 150), fa, fb, 0.3, 0.1, 0.5);
          this.hiss('bandpass', 1800, 900, 1, 0.1, 0.02, 0.2);
          this.tone('sine', 600, 1800, 0.06, 0.15, 0.05);
        });
        break;
      // Sheet whoosh: a snap off her arm and a flapping flight (13 Hz flutter) for b s, landing with a soft "fff".
      case BFX.SHEET_THROW: {
        const f = Math.max(0.2, b || 0.7);
        at({ reach: 1.5, jit: 0.05 }, () => {
          this.hiss('bandpass', 2000, 1200, 1.4, 0.3, 0.002, 0.05);
          this.wind('bandpass', 700, 1600, 1, 0.3, 0.05, f, 0.15, 0, 13, 0.4);
          this.hiss('lowpass', 900, 250, 0.7, 0.15, 0.01, 0.2, f);
        });
        break;
      }
      // An IV bag pops: a glassy crack and ping, a liquid "bloop" and a splash spilling; lower and bigger as fewer are left.
      case BFX.BAG_POP: {
        if (!this.every('bag', 0.08)) break;
        const k = 1 + 0.25 * (Math.max(0, 2 - b) || 0);
        at({ reach: 1.8, jit: 0.04 }, () => {
          this.hiss('highpass', 5000, 3000, 0.7, 0.3, 0.001, 0.03);
          this.ping(rnd(2300, 2600) / k, 0.16 * k, 0.6);
          this.tone('sine', 900 / k, 250 / k, 0.25, 0.004, 0.1, 0.02);
          this.hiss('bandpass', 1500, 500, 1, 0.18 * k, 0.01, 0.45, 0.04);
          for (let i = 0; i < 4; i++)
            this.tone(
              'triangle',
              rnd(3000, 5200),
              2800,
              0.04,
              0.001,
              rnd(0.04, 0.09),
              rnd(0.03, 0.2),
            );
        });
        break;
      }
      // Enrage: the monitor flatlines, a "shhhh" curdles into a rising two-throat shriek (the Weeper's falls), a cart rattle.
      case BFX.ENRAGE:
        this.nurseMad = true;
        at({ reach: 2.6, wet: 0.5, jit: 0.02 }, () => {
          this.horn([988], 0.1, 1.2, 0.2, 0, 1, 2600);
          this.wind('bandpass', 2500, 4200, 2, 0.25, 0.05, 0.25, 0.15, 0.15);
          this.vocal(500, 1000, 900, 2400, 0.55, 0.06, 0.9, 0.45);
          this.vocal(530, 1060, 1000, 2700, 0.35, 0.08, 0.85, 0.47);
          for (let i = 0; i < 4; i++)
            this.ping(rnd(1600, 2600), 0.06, 0.25, 0.5 + i * rnd(0.04, 0.08));
        });
        this.dip(0.4, 0.8);
        break;

      // ---- Pillow Pile
      // Split: a soft "POMF" (lower for a bigger pile) and a puff of air, then feathers drifting for a second.
      case BFX.SPLIT: {
        if (!this.every('split', 0.2)) break;
        const k = a === ZT.PILLOW_L ? 1 : 1.3;
        at({ reach: 1.8, jit: 0.05 }, () => {
          this.hiss('bandpass', 1500 * k, 300, 0.7, 0.55, 0.004, 0.3);
          this.tone('sine', 140 * k, 55, 0.55, 0.004, 0.28);
          this.wind('lowpass', 1200, 300, 0.7, 0.2, 0.01, 0.05, 0.3);
          this.feathersBody(1.1);
        });
        break;
      }
      // Crush: a huge soft "WHUMPF" with no crack in it, a puff of air squeezed out and a pillow squeak.
      case BFX.CRUSH:
        if (!this.every('crush', 0.15)) break;
        at({ reach: 1.8, jit: 0.05 }, () => {
          this.hiss('lowpass', 900, 70, 0.5, 0.85, 0.006, 0.4);
          this.tone('sine', 85, 32, 0.85, 0.006, 0.4);
          this.hiss('bandpass', 600, 200, 0.6, 0.35, 0.01, 0.25);
          this.tone('triangle', 700, 900, 0.04, 0.02, 0.08, 0.1);
        });
        if (mine) {
          this.dip(0.35, 0.3);
          this.shellshock(0, 2);
        }
        break;
      // The last little pile bursts: a pomf, feathers everywhere and a few sleepers mumbling awake under it.
      case BFX.RELEASE:
        if (!this.every('release', 0.4)) break;
        at({ reach: 1.8, jit: 0.05 }, () => {
          this.hiss('bandpass', 1800, 300, 0.7, 0.5, 0.004, 0.3);
          this.tone('sine', 160, 60, 0.45, 0.004, 0.25);
          this.feathersBody(1.4);
          for (let i = 0, n = Math.min(4, Math.max(1, a)); i < n; i++) {
            const [fa, fb] = pick(VOWELS);
            this.vocal(
              rnd(85, 130),
              rnd(60, 90),
              fa,
              fb,
              0.25,
              0.1,
              rnd(0.5, 0.8),
              0.25 + i * rnd(0.15, 0.25),
            );
          }
        });
        break;

      // Feathers off a hit pile (server, any shooter; crackly when b = 1, fire/blast). Your own bullet hits already
      // played locally on impact (main.ts), so skip those here; your fire/blast hits are server-only, so keep them.
      case BFX.FEATHERS:
        if (mine && !b) break;
        this.srcY = sy;
        this.feathers(x, z, b === 1);
        break;

      // ---- Bell Ringer
      // Raise (the jump/cover cue): two slow rope creaks while a tonal bell hum rises an octave (98 → 196 Hz, a minor third
      // above riding with it) and a faint shimmer at the glowing mouth, all swelling to the slam. Slow, low, tonal.
      case BFX.BELL_RAISE: {
        const s = Math.max(0.5, a || 1.5);
        at({ reach: 2.6, wet: 0.45, jit: 0.02 }, () => {
          this.creak(34, 24, 650, 0.2, 0.05, s * 0.4);
          this.creak(30, 22, 520, 0.24, 0.05, s * 0.4, s * 0.45);
          this.tone('sine', 98, 196, 0.3, s, 0.08);
          this.tone('sine', 117, 233, 0.14, s, 0.08);
          this.tone('sine', 1568, 3136, 0.035, s, 0.06);
        });
        break;
      }
      // Slam: one enormous bell strike over a low ground boom, beds ducked, ears ringing when close. Then the shockwave
      // rushes past you at the moment its front reaches you (d / a s later), if it reaches that far (b m).
      case BFX.BELL_SLAM: {
        at({ reach: 3.5, wet: 0.7, jit: 0.01 }, () => {
          this.bell(110, 0.28, 4.5);
          this.tone('sine', 55, 22, 0.9, 0.004, 1.0);
          this.hiss('lowpass', 600, 50, 0.4, 0.7, 0.004, 0.8);
        });
        this.dip(0.6, 1);
        this.shellshock(d, 5);
        const speed = a || 10,
          max = b || 18;
        if (d <= max + 1.5 && this.every('ring', 0.8)) {
          const w = d / speed,
            k = 0.35 + 0.65 * (1 - Math.min(1, d / (max + 1.5)));
          this.emit(null, { jit: 0.03 }, () => {
            this.wind('bandpass', 160, 900, 0.8, 0.45 * k, 0.12, 0, 0.35, Math.max(0, w - 0.12));
            this.tone('sine', 70, 40, 0.3 * k, 0.01, 0.25, w);
            this.hiss('highpass', 2500, 5000, 0.6, 0.08 * k, 0.01, 0.2, w);
          });
        }
        break;
      }
      // Jammed: a choked, dull bell (it can't ring), a metal-on-wood clunk and a ratchet catching. Good news, so it reads as "stuck".
      case BFX.BELL_JAM:
        at({ reach: 2, jit: 0.03 }, () => {
          this.bell(110, 0.1, 0.35);
          this.tone('square', 180, 120, 0.18, 0.002, 0.08);
          this.hiss('bandpass', 900, 400, 1, 0.35, 0.002, 0.1);
          for (let i = 0; i < 5; i++)
            this.tone('square', 1100, 900, 0.05, 0.001, 0.015, 0.12 + i * 0.05);
          this.tone('sine', 220, 165, 0.12, 0.01, 0.3, 0.38);
        });
        break;
      // Unjammed: a creak and a clear free ring. It is back.
      case BFX.BELL_UNJAM:
        at({ reach: 2, jit: 0.02 }, () => {
          this.creak(38, 30, 600, 0.15, 0.03, 0.35);
          this.bell(165, 0.07, 1.4, 0.3);
        });
        break;
      // Clapper hit: a bright metal tick whose pitch climbs with jam progress (b), so the team hears it getting close.
      case BFX.CLAPPER_HIT:
        if (!this.every('clapper', 0.08)) break;
        at({ reach: 1.4, jit: 0.05, prio: false }, () => {
          this.hiss('highpass', 4500, 3000, 0.7, 0.15, 0.001, 0.02);
          this.ping(1500 + 1100 * b, 0.12, 0.25);
        });
        break;
      // Sweep: the bell swung low, a big whoosh, a dull "BONG" off a body and a thump.
      case BFX.SWEEP:
        at({ reach: 1.8, jit: 0.04 }, () => {
          this.wind('bandpass', 300, 1200, 0.9, 0.4, 0.06, 0, 0.18);
          this.bell(147, 0.1, 0.8, 0.14);
          this.tone('sine', 120, 45, 0.55, 0.003, 0.2, 0.14);
          this.hiss('lowpass', 1400, 150, 0.6, 0.4, 0.003, 0.15, 0.14);
        });
        if (mine) this.dip(0.3, 0.3);
        break;
      // Summon toll: three slow, deep strokes (73 Hz, 1.1 s apart, each a touch flatter) under a breathy "shhh-oo", and
      // sleepers answering from the distance. The Alarm Clock is a fast 2 kHz trill; this is low, slow and sparse.
      case BFX.SUMMON:
        at({ reach: 5, wet: 0.8, occlude: false, jit: 0 }, () => {
          for (let i = 0; i < 3; i++) this.bell(73.4 * (1 - i * 0.006), 0.2, 3.5, i * 1.1);
          this.wind('bandpass', 2400, 1200, 0.8, 0.08, 0.6, 1.4, 1);
          this.vocal(147, 140, 320, 900, 0.12, 0.8, 2, 0.3);
        });
        for (let i = 0; i < 3; i++) {
          this.emit(
            this.around(rnd(25, 40)),
            { reach: 4, wet: 0.6, occlude: false, jit: 0.1 },
            () => {
              const [fa, fb] = pick(VOWELS);
              this.vocal(
                rnd(150, 230),
                rnd(100, 130),
                fa,
                fb,
                0.35,
                0.15,
                rnd(0.8, 1.2),
                2.4 + i * rnd(0.2, 0.4),
              );
            },
          );
        }
        this.dip(0.3, 1.5);
        break;
      // ---- The Snorer (BACT.snorer: rest, exhale, inhale; the snore is the fight's clock). Both breaths are long, loud,
      // carry the length of the tunnel and sit where he lies; the exhale is brighter and louder in front of his face.
      // Inhale (SNORER.inhale s, the bubble is live): a nasal draw and palate rattle climbing all the way, the bubble's
      // wet squeak rising with it, a "hnk" at the top. Then, just before the next exhale, his lips purse and buzz.
      case BFX.SNORE_INHALE: {
        const s = dur(a, SNORER.inhale);
        this.snorAt(x, z, this.snor.yaw);
        this.hush(this.snoreQ);
        this.hush(this.snoreIn);
        at({ reach: 3.5, wet: 0.55, jit: 0.015 }, () => {
          // Gated: a pop cuts the breath off (it would otherwise keep climbing over the pop and the choke).
          this.snoreIn = this.gated(() => this.inhaleBody(s));
          // The exhale comes SNORER.rest s after the top of the breath (cut if the bubble pops).
          this.snoreQ = this.gated(() => this.exhaleTell(s + SNORER.rest));
        });
        break;
      }
      // Exhale (a s along yaw b): "PFF", then a huge rattling, lip-flapping roar sweeping down, the gale leaving him.
      // Anyone in the gust's path (SNORER.gustRange x gustWide, give or take) also gets the wind hitting them, from his
      // side, almost at once: the server pushes everyone in the open from the exhale's first tick and knocks them flat
      // SNORER.grace s later, so the wind must already be on them by then.
      case BFX.SNORE_EXHALE: {
        const s = dur(a, SNORER.exhale),
          yaw = fin(b) ? b : this.snor.yaw;
        this.snorAt(x, z, yaw);
        if ((this.tubeFresh || this.tube.scene !== this.scene) && fin(x + z + yaw)) {
          this.tube = { x, z, yaw, scene: this.scene };
          this.tubeFresh = false;
        }
        this.snoreQ = null;
        this.snoreIn = null;
        this.gustEnd = (this.ctx?.currentTime ?? 0) + s;
        this.gustUntil = 0;
        const fx = -Math.sin(yaw),
          fz = -Math.cos(yaw),
          dx = l.x - x,
          dz = l.z - z,
          dh = Math.hypot(dx, dz);
        const along = dx * fx + dz * fz,
          side = Math.abs(dx * -fz + dz * fx),
          front = dh > 0.5 ? along / dh : 1;
        at({ reach: 4 + 1.5 * Math.max(0, front), wet: 0.55, jit: 0.015 }, () =>
          this.exhaleBody(s, front),
        );
        if (
          dh > 0.3 &&
          along > -1 &&
          along < SNORER.gustRange + 4 &&
          side < SNORER.gustWide + 2.5 &&
          !l.dead
        ) {
          this.gustOn(
            Math.max(0.3, 1 - Math.max(0, along) / (SNORER.gustRange + 4)),
            Math.min(0.1, Math.max(0, along) / 150),
            s,
            -dx / dh,
            -dz / dh,
          );
        }
        this.dip(0.25, s);
        break;
      }
      // A shot in the bubble: a rubbery "squik" whose pitch climbs with how close it is to bursting (b), and past two
      // thirds a thin high squeal of the skin stretched to its limit.
      case BFX.BUBBLE_HIT: {
        if (!this.every('bubble', 0.07)) break;
        const k = Math.min(1, Math.max(0, b)) || 0;
        at({ reach: 1.6, wet: 0.35, jit: 0.06, prio: false }, () => {
          this.squeak(520 + 900 * k, 640 + 1100 * k, 0.1, 0.004, 0.06);
          this.hiss('bandpass', 1500 + 1500 * k, 900, 2, 0.08, 0.002, 0.04);
          if (k > 0.65)
            this.tone('sine', 2600 + 1200 * k, 3100 + 1400 * k, 0.025 + 0.03 * k, 0.02, 0.12);
        });
        break;
      }
      // POP: a bright wet crack and spray, then he chokes awake for b s (he takes double damage): a snort and a gasp,
      // a splutter of coughs thinning out, a groggy grumble. Cuts the coming-exhale cue.
      case BFX.BUBBLE_POP: {
        const s = dur(b, SNORER.choke);
        this.hush(this.snoreQ);
        this.snoreQ = null;
        this.hush(this.snoreIn, 0.015);
        this.snoreIn = null; // the breath stops dead with the pop
        this.hush(this.snoreChoke);
        this.snor.t = this.ctx?.currentTime ?? this.snor.t;
        at({ reach: 3, wet: 0.5, jit: 0.03 }, () => {
          this.hiss('highpass', 3200, 6500, 0.7, 0.55, 0.0008, 0.05);
          this.tone('sine', 1500, 160, 0.45, 0.002, 0.1);
          this.hiss('bandpass', 1300, 350, 1, 0.3, 0.003, 0.16, 0.015);
          for (let i = 0; i < 6; i++)
            this.tone(
              'sine',
              rnd(1500, 3200),
              rnd(2400, 4200),
              0.035,
              0.002,
              0.02,
              rnd(0.05, 0.35),
            );
          // Gated: a choke cut short (his health hit the phase's floor: he rolls at once) stops coughing when he rolls.
          this.snoreChoke = this.gated(() => this.chokeBody(s));
        });
        this.dip(0.3, 0.5);
        break;
      }
      // He rolls into another lane (a s, heard where he ends up): a grunt, the mattress dragging, three heavy thumps with
      // the springs boinging, then a contented "mm".
      case BFX.SNORE_ROLL: {
        const s = dur(a, SNORER.roll);
        this.hush(this.snoreQ);
        this.snoreQ = null;
        this.hush(this.snoreChoke, 0.08);
        this.snoreChoke = null;
        this.snorAt(x, z, this.snor.yaw);
        at({ reach: 3, wet: 0.55, jit: 0.04 }, () => {
          this.rollBody(s, 1);
          // He lies still for SNORER.rest + afterRoll s, then blows again from the new lane.
          this.snoreQ = this.gated(() => this.exhaleTell(s + SNORER.rest + SNORER.afterRoll));
        });
        this.dip(0.3, s * 0.6);
        break;
      }
      // Sleepers in the cars round him woken by the blast (a of them, at most four heard): doors creaking open and
      // clunking, groans. Placed round him, since the event has no car positions.
      case BFX.SNORE_WAKE: {
        const n = Math.min(4, Math.max(1, Math.round(a) || 1));
        for (let i = 0; i < n; i++) {
          const ang = Math.random() * Math.PI * 2,
            r = rnd(3, SNORER.wakeR * 0.6),
            w = 0.3 + i * rnd(0.25, 0.45);
          this.srcY = sy;
          this.emit(
            [x + Math.cos(ang) * r, z + Math.sin(ang) * r],
            { reach: 1.6, wet: 0.5, jit: 0.1 },
            () => {
              this.creak(rnd(30, 40), 24, rnd(1400, 1900), 0.08, 0.02, 0.3, w);
              this.tone('triangle', 260, 190, 0.14, 0.002, 0.08, w + 0.32);
              this.hiss('lowpass', 900, 200, 0.7, 0.12, 0.003, 0.08, w + 0.32);
              const [fa, fb] = pick(VOWELS);
              this.vocal(rnd(120, 180), rnd(80, 110), fa, fb, 0.3, 0.1, rnd(0.6, 0.9), w + 0.15);
            },
          );
        }
        break;
      }
      // The gale caught someone in the open (the 'kd' with it makes your own thump and birdies): a whoosh off their feet
      // and a "whoa!". A teammate's lands with a thump where they are.
      case BFX.SNORE_BLOWN:
        if (mine) {
          this.emit(null, { jit: 0.05 }, () => {
            this.wind('bandpass', 700, 1800, 0.7, 0.3, 0.02, 0.15, 0.25);
            this.vocal(rnd(330, 380), rnd(460, 520), 650 * 1.2, 1080 * 1.2, 0.2, 0.02, 0.25, 0.05);
          });
          this.dip(0.3, 0.4);
        } else {
          at({ reach: 1.5, wet: 0.35, jit: 0.08 }, () => {
            this.wind('bandpass', 700, 1800, 0.7, 0.25, 0.02, 0.15, 0.25);
            this.vocal(rnd(330, 400), rnd(460, 540), 650 * 1.2, 1080 * 1.2, 0.3, 0.02, 0.25, 0.05);
            this.tone('sine', 110, 45, 0.4, 0.003, 0.2, 0.35);
            this.hiss('lowpass', 900, 150, 0.6, 0.25, 0.003, 0.15, 0.35);
          });
        }
        break;
      // Done for (a = SNORER.off s): a startled snort, he heaves over, then the tumble goes off down the bank the way he
      // rolls (b), each thump further, quieter and duller, one last lazy snore from the bottom (he never woke up), and
      // air sighing through the cleared mouth.
      case BFX.SNORE_OFF: {
        const s = Math.max(0.8, dur(a, SNORER.off)),
          yaw = fin(b) ? b : this.snor.yaw,
          fx = -Math.sin(yaw),
          fz = -Math.cos(yaw);
        this.hush(this.snoreQ);
        this.snoreQ = null;
        this.hush(this.snoreIn);
        this.snoreIn = null;
        this.hush(this.snoreChoke, 0.08);
        this.snoreChoke = null;
        this.snor.t = this.ctx?.currentTime ?? this.snor.t;
        at({ reach: 3, wet: 0.6, jit: 0.02 }, () => {
          this.vocal(90, 130, 450, 800, 0.45, 0.01, 0.2);
          this.hiss('bandpass', 900, 2000, 2, 0.2, 0.02, 0.15, 0.02);
          this.rollBody(s * 0.6, 1, 0.25);
        });
        let w = 0.25 + s * 0.6;
        for (let i = 1; i <= 4; i++, w += 0.3 + i * 0.04) {
          const m = i * 2.4,
            k = 1 - i * 0.15,
            at2 = w;
          this.srcY = sy;
          this.emit(
            [x + fx * m, z + fz * m],
            { reach: 2.5, wet: 0.6, prio: true, jit: 0.05 },
            () => {
              this.tone('sine', 75, 30, 0.5 * k, 0.004, 0.25, at2);
              this.hiss('lowpass', 800 * k, 120, 0.6, 0.3 * k, 0.004, 0.18, at2);
              this.squeak(rnd(240, 320), rnd(160, 200), 0.04 * k, 0.005, 0.16, at2 + 0.03);
              this.hiss('bandpass', 2600, 1800, 1, 0.08 * k, 0.01, 0.15, at2 + 0.02); // grass and gravel
            },
          );
        }
        this.srcY = sy;
        this.emit(
          [x + fx * 11, z + fz * 11],
          { reach: 2.5, wet: 0.6, prio: true, jit: 0.02 },
          () => {
            this.tone('sine', 70, 28, 0.45, 0.006, 0.35, w);
            this.hiss('lowpass', 600, 100, 0.6, 0.3, 0.006, 0.3, w); // the mattress flops down after him
            this.linear(() => {
              this.wind('bandpass', 300, 950, 1.4, 0.12, 1, 0, 0.1, w + 0.9);
              this.growl(34, 46, 0.18, 1, 0.1, w + 0.9);
            });
            this.wind('lowpass', 900, 260, 0.8, 0.2, 0.05, 0.6, 0.6, w + 2.1, 15, 0.42);
          },
        );
        // The mouth is clear: daylight air sighing through the tube where he lay.
        this.srcY = sy;
        this.emit([x, z], { reach: 2.5, wet: 0.7, occlude: false, jit: 0.02 }, () =>
          this.wind('bandpass', 400, 900, 0.7, 0.12, 0.8, 0.6, 1.2, w + 0.4),
        );
        this.dip(0.35, 1);
        break;
      }

      // ---- The Under-Bed (shared/specials.ts). Its tell is a snicker you can place: muffled under the car (dull, with
      // the car's hollow over it), but with bright slipper scuffs and a tap on the underbody so you can tell which car.
      // Giggle: it can grab in a s; the snicker fits in that time and ends on a quick breath in. a = 0: a reminder while
      // someone lingers near (every few seconds): a shorter, quieter "hn-hn" and one scuff, still placeable.
      case BFX.UB_GIGGLE: {
        if (!(a > 0.05)) {
          at({ reach: 1.5, wet: 0.25, jit: 0.08, prio: false }, () => {
            this.ubGiggle(2, 0.1, 0.2, true);
            this.hiss('bandpass', 3000, 2100, 1.2, 0.16, 0.003, 0.05, 0.05);
          });
          break;
        }
        const s = dur(a, UNDERBED.tell, 3),
          gap = Math.max(0.05, Math.min(0.11, (s - 0.06) / 4));
        at({ reach: 1.9, wet: 0.25, jit: 0.06 }, () => {
          this.ubGiggle(4, gap, 0.45, true);
          // The slippers' scuffs and the tap on the underbody carry it over a crowd (the snicker itself is muffled low).
          this.hiss('bandpass', 3200, 2200, 1.2, 0.32, 0.003, 0.05, 0.02);
          this.hiss('bandpass', 2800, 2000, 1.2, 0.28, 0.003, 0.05, gap * 2.2);
          this.tone('triangle', 1900, 1850, 0.1, 0.001, 0.05, gap * 1.1);
          this.hiss(
            'bandpass',
            1800,
            3200,
            3,
            0.1,
            Math.min(0.12, s * 0.3),
            0.03,
            Math.max(0.05, s - 0.14),
          );
        });
        break;
      }
      // The grab: a fuzzy hand shooting out ("fwip"), the clamp on the ankle, a smug muffled "hn-hn". A teammate's
      // "eep!" where they stand; yours is `rooted(true)`, from the 'pin'.
      case BFX.UB_GRAB:
        at({ reach: 1.8, wet: 0.2, jit: 0.05 }, () => {
          this.hiss('bandpass', 900, 2600, 1, 0.3, 0.008, 0.07);
          this.tone('sine', 190, 70, 0.45, 0.003, 0.14, 0.05);
          this.hiss('lowpass', 1000, 200, 0.7, 0.25, 0.003, 0.1, 0.05);
          this.ubGiggle(2, 0.09, 0.16, true, 0.2);
          if (!mine)
            this.vocal(
              rnd(440, 520),
              rnd(700, 800),
              650 * 1.25,
              1080 * 1.25,
              0.3,
              0.01,
              0.18,
              0.08,
            );
        });
        if (mine) this.dip(0.3, 0.3);
        break;
      // Flushed out: scrabbling out over the ground, its head bonking the underbody, then a cross "hmph!" (b = 1:
      // shoved or shot loose by its victim) or a stung "ow-ow!" (b = 0: shot while hiding, or it gave up).
      case BFX.UB_OUT:
        at({ reach: 1.7, wet: 0.25, jit: 0.06 }, () => {
          this.wind('bandpass', 700, 1300, 1.2, 0.2, 0.03, 0.25, 0.1, 0, 9, 0.45);
          this.ping(rnd(240, 300), 0.08, 0.25, 0.05);
          this.tone('sine', 140, 90, 0.2, 0.003, 0.08, 0.05);
          if (b === 1) this.vocal(400, 300, 320, 2000, 0.28, 0.01, 0.22, 0.32);
          else {
            this.vocal(600, 820, 800, 2000, 0.3, 0.01, 0.12, 0.3);
            this.vocal(640, 860, 800, 2000, 0.26, 0.01, 0.12, 0.46);
          }
        });
        break;
      // Its victim's own fire hurting it: a muffled "eek" that climbs as they get close to breaking free (b).
      case BFX.UB_HIT: {
        if (!this.every('ubhit', 0.1)) break;
        const k = Math.min(1, Math.max(0, b)) || 0;
        at({ reach: 1.3, wet: 0.2, jit: 0.08, prio: false }, () =>
          this.via('lowpass', 2200, 0.8, () =>
            this.vocal(520 + 420 * k, 440 + 300 * k, 900, 2200, 0.14 + 0.08 * k, 0.005, 0.07),
          ),
        );
        break;
      }
      // ---- Counting Sheep (docs/ch6-contract.md)
      // Ascending count chime: lit number 1..9 climbs a bright carnival scale, echoed lightly in the ear.
      case BFX.SHEEP_COUNT: {
        const idx = Math.max(0, Math.min(8, Math.round(a) - 1)) || 0;
        const f = [523, 587, 659, 698, 784, 880, 988, 1047, 1175][idx];
        at({ reach: 3.0, wet: 0.4, jit: 0.01 }, () => {
          this.tine(f, 0.24, 0.7);
          this.tone('triangle', f * 1.5, f * 1.5, 0.08, 0.002, 0.35, 0.035);
          this.ping(f * 2, 0.05, 0.3, 0.02);
        });
        this.flat(() => this.tine(f, 0.07, 0.45));
        break;
      }
      // Windup bell/ding: crisp cowbell strike + spring coil tension (+ aggressive snort on charge).
      case BFX.SHEEP_WINDUP: {
        const charge = b === 1;
        at({ reach: 2.0, wet: 0.35, jit: 0.03 }, () => {
          this.bell(charge ? 880 : 1047, 0.12, 0.55);
          this.ping(charge ? 1760 : 2093, 0.1, 0.28);
          this.hiss('bandpass', 1400, 2800, 1.4, 0.16, 0.02, 0.32);
          this.squeak(340, charge ? 920 : 720, 0.14, 0.32, 0.1, 0.05);
          if (charge) this.growl(95, 72, 0.26, 0.05, 0.38);
        });
        break;
      }
      // Sheep hit: b = 0 armored dull clink on unlit sheep (0.1x dmg); b = 1 soft wool thump & bleat on lit sheep.
      case BFX.SHEEP_HIT:
        if (!this.every('sheepHit', 0.08)) break;
        at({ reach: 1.6, wet: 0.25, jit: 0.08, prio: false }, () => {
          if (b === 0) {
            this.tone('triangle', rnd(430, 510), 330, 0.25, 0.001, 0.06);
            this.tone('sine', 240, 185, 0.22, 0.001, 0.08);
            this.ping(rnd(720, 860), 0.075, 0.14);
            this.hiss('lowpass', 950, 280, 1.2, 0.16, 0.001, 0.05);
          } else {
            this.hiss('lowpass', 1400, 320, 0.8, 0.2, 0.002, 0.08);
            this.sheepBleat(0.16, 0.12, 0);
          }
        });
        break;
      // Fence hop: springy boing + sheep bleat + landing hoof thump.
      case BFX.SHEEP_HOP:
        if (!this.every('sheepHop', 0.12)) break;
        at({ reach: 1.8, wet: 0.3, jit: 0.08 }, () => {
          this.squeak(220, 560, 0.22, 0.005, 0.18);
          this.tone('triangle', 180, 380, 0.14, 0.004, 0.14);
          this.sheepBleat(0.24, 0.22, 0.02);
          this.tone('sine', 120, 55, 0.2, 0.003, 0.1, 0.19);
        });
        break;
      // ---- The Tooth Fairy (docs/ch6-contract.md)
      // Steal (b = 1) or empty-handed jostle (b = 0): metallic coin-pouch jingle + mischievous giggle.
      case BFX.TF_STEAL:
        at({ reach: 2.0, wet: 0.35, jit: 0.04 }, () => {
          const coins = b === 1 ? 6 : 3;
          for (let i = 0; i < coins; i++)
            this.ping(rnd(2400, 4600), 0.095 - i * 0.01, 0.24, i * rnd(0.025, 0.045));
          this.hiss('bandpass', 2200, 3600, 1.2, 0.15, 0.003, 0.09);
          if (b === 1) {
            for (let i = 0; i < 4; i++)
              this.vocal(
                rnd(680, 780) * (1 - i * 0.04),
                rnd(580, 660),
                900,
                2400,
                0.22,
                0.006,
                0.065,
                0.04 + i * 0.075,
              );
          } else {
            this.tone('sine', 160, 90, 0.2, 0.003, 0.08);
            this.vocal(540, 380, 750, 1900, 0.18, 0.008, 0.1, 0.03);
          }
        });
        break;
      // Tripped: comical slide-whistle stumble, floor flop, and spilling coins clattering across the ground.
      case BFX.TF_TRIP:
        at({ reach: 2.0, wet: 0.35, jit: 0.05 }, () => {
          this.vocal(820, 1180, 900, 2500, 0.2, 0.006, 0.11, 0.01);
          this.tone('sine', 960, 260, 0.22, 0.005, 0.24);
          this.tone('sine', 130, 52, 0.34, 0.003, 0.14, 0.15);
          this.hiss('lowpass', 1100, 220, 0.7, 0.22, 0.003, 0.12, 0.15);
          for (let i = 0; i < 6; i++)
            this.ping(rnd(1900, 3900), 0.085 - i * 0.01, 0.28, 0.13 + i * rnd(0.04, 0.075));
        });
        break;
      // Escaped: sparkling ascending escape chime + tinsel wing flutter.
      case BFX.TF_ESCAPE:
        at({ reach: 2.6, wet: 0.5, jit: 0.02 }, () => {
          [1319, 1568, 1976, 2637].forEach((f, i) => {
            this.tine(f, 0.14, 0.45, i * 0.08);
            this.ping(f * 1.5, 0.045, 0.25, i * 0.08);
          });
          this.wind('highpass', 4600, 7000, 0.8, 0.08, 0.03, 0.1, 0.3, 0.05);
          this.vocal(780, 940, 950, 2400, 0.15, 0.01, 0.12, 0.24);
        });
        break;
    }
  }

  // ------------------------------------------------- chapter 5 (docs/ch5-contract.md)
  // ---- The Snorer's breath, in pieces (bossFx plays them where he lies; see the SNORE_* cases).
  /** His last known place and facing (from his 'bfx') and when he last made a sound (ctx s): for the tunnel guess. */
  private snor = { x: 0, z: 0, yaw: 0, t: -1e9 };
  /**
   * The tube he blocks, for the tunnel guess: where he lay and faced at his first exhale after arriving (his arena's
   * middle lane; rolls move him a lane aside), and the scene (map) it was heard on (-99: not yet).
   */
  private tube = { x: 0, z: 0, yaw: 0, scene: -99 };
  private tubeFresh = true;
  /** ctx time `special` last ran for him (remotes.ts calls it while he is within 40 m): he is still there. Seconds you have been near him. */
  private snorBeat = -1e9;
  private snorNear = 0;
  /** The scheduled "about to blow" cue of the breath in progress, cut when the cycle breaks (pop, roll, roll-off). */
  private snoreQ: GainNode | null = null;
  /** The inhale in progress (cut by a pop) and the choke in progress (cut by a roll or the roll-off). */
  private snoreIn: GainNode | null = null;
  private snoreChoke: GainNode | null = null;
  /** ctx time the exhale in progress ends; until when its gust cue is already playing on you (`pulled` stays quiet). */
  private gustEnd = 0;
  private gustUntil = 0;
  private snorAt(x: number, z: number, yaw: number): void {
    if (!fin(x + z + yaw)) return;
    this.snor = { x, z, yaw, t: this.ctx?.currentTime ?? 0 };
    this.snorBeat = this.snor.t;
  }
  /**
   * The exhale's gale hitting you (`k` 0.3..1 how hard, from `lag` s, for the rest of a `s` s exhale), from his side
   * (ux, uz: toward him). Call outside an emit.
   */
  private gustOn(k: number, lag: number, s: number, ux: number, uz: number): void {
    const l = this.lis;
    this.gustUntil = (this.ctx?.currentTime ?? 0) + lag + s;
    this.emit(
      [l.x + ux * 1.5, l.z + uz * 1.5],
      { reach: 1, wet: 0.08, occlude: false, jit: 0.03, prio: true },
      () => {
        this.tone('sine', 70, 34, 0.35 * k, 0.01, 0.25, lag); // the pressure front
        this.wind(
          'bandpass',
          500,
          1300,
          0.6,
          0.42 * k,
          0.08,
          Math.max(0.2, s - 0.45),
          0.4,
          lag,
          11,
          0.3,
        ); // the gale, clothes flapping
        this.wind('highpass', 3200, 5200, 0.6, 0.09 * k, 0.1, Math.max(0.2, s - 0.5), 0.35, lag); // whistling past your ears
      },
    );
  }
  /** The Snorer is gone without rolling off (a reset, a wipe, the Testing Room's clear): cut whatever of his is still to come. */
  private snorerGone(): void {
    this.hush(this.snoreQ);
    this.hush(this.snoreIn);
    this.hush(this.snoreChoke, 0.08);
    this.snoreQ = this.snoreIn = this.snoreChoke = null;
    this.gustEnd = this.gustUntil = 0;
  }
  /** The inhale over `s` s: a nasal draw and the palate rattle (the snore) climbing, a whistle, the bubble's wet squeak inflating, "hnk" at the top. */
  private inhaleBody(s: number): void {
    this.linear(() => {
      this.wind('bandpass', 280, 1450, 1.6, 0.3, s * 0.9, 0, s * 0.1 + 0.08);
      this.wind('bandpass', 1300, 2900, 3, 0.16, s * 0.9, 0, s * 0.1 + 0.08); // the nostrils' whistle, above a crowd
      this.growl(32, 56, 0.45, s * 0.88, s * 0.12 + 0.06);
      this.tone('sine', 900, 1500, 0.06, s * 0.6, s * 0.1 + 0.05, s * 0.35);
      this.squeak(300, 1200, 0.12, s * 0.9, s * 0.1 + 0.06, 0.15);
    });
    for (let i = 0; i < 5; i++)
      this.tone(
        'sine',
        rnd(1700, 2600),
        rnd(2600, 3200),
        0.03,
        0.002,
        0.025,
        Math.max(0, s * (0.2 + i * 0.15) + rnd(-0.05, 0.05)),
      );
    this.vocal(72, 60, 450, 800, 0.3, 0.01, 0.12, s - 0.03);
    this.hiss('bandpass', 1400, 800, 2, 0.12, 0.003, 0.05, s - 0.03);
  }
  /**
   * The exhale is coming at `w` s from now: a short sharp sniff in ("hnk!") half a second before, then his lips purse
   * and buzz ("mmbbrr") swelling right into the blow. Call inside an emit (and `gated`, so a pop or a roll can cut it).
   */
  private exhaleTell(w: number): void {
    const t0 = Math.max(0, w - 0.5);
    this.hiss('bandpass', 1200, 3200, 2.5, 0.55, 0.04, 0.1, t0);
    this.vocal(80, 110, 450, 800, 0.4, 0.01, 0.1, t0 + 0.06);
    this.linear(() => {
      this.wind('lowpass', 320, 760, 0.9, 0.3, 0.34, 0, 0.05, t0 + 0.13, 14, 0.45);
      this.hum(62, 0.16, 0.34, 0.1, t0 + 0.13);
      // The buzz's rasp up where a crowd's moans and swipes are thin (1.2-2.4 kHz), so the cue survives a fight round him.
      this.wind('bandpass', 1200, 2400, 2, 0.3, 0.34, 0, 0.05, t0 + 0.13, 14, 0.5);
    });
  }
  /** The exhale over `s` s; `front` (-1 behind him .. 1 in his face) opens it up: in front it is brighter. */
  private exhaleBody(s: number, front: number): void {
    const open = 1 + 0.6 * Math.max(0, front);
    this.hiss('lowpass', 2400 * open, 380, 0.7, 0.5, 0.004, 0.13);
    this.tone('sine', 95, 42, 0.45, 0.004, 0.16); // "PFF"
    this.wind('lowpass', 1500 * open, 280, 0.8, 0.55, 0.05, s * 0.55, s * 0.45, 0.03, 15, 0.42); // the blow, lips flapping
    this.growl(54, 33, 0.5, 0.06, s, 0.02); // the throat rattle, falling
    this.vocal(64, 44, 450, 800, 0.32, 0.12, s * 0.85, 0.05);
    this.wind('bandpass', 1100 * open, 450, 0.6, 0.3, 0.2, s * 0.5, s * 0.45, 0.05, 3.5, 0.25); // the gale going down the tube
    this.wind('lowpass', 500, 300, 0.8, 0.12, 0.05, 0.1, 0.25, s * 0.95, 22, 0.45); // the lips settling: "blbl"
  }
  /** Choking awake for `s` s: a snort and a gasp, coughs close together then spreading out, a groggy grumble and a sniff. */
  private chokeBody(s: number): void {
    this.vocal(95, 140, 450, 800, 0.45, 0.01, 0.18, 0.1);
    this.hiss('bandpass', 900, 2300, 2, 0.25, 0.04, 0.2, 0.12);
    let w = 0.45;
    for (let i = 0; w < s - 0.8; i++) {
      const v = 1 - (w / s) * 0.6;
      this.hiss('bandpass', rnd(650, 850), 350, 1.2, 0.42 * v, 0.004, 0.11, w);
      this.vocal(rnd(85, 115), 70, 560, 1450, 0.32 * v, 0.004, 0.12, w);
      this.growl(60, 45, 0.18 * v, 0.004, 0.14, w);
      w += i % 3 === 2 ? rnd(0.55, 0.8) : rnd(0.16, 0.24); // "kaff-kaff-KAFF ... "
    }
    this.vocal(78, 58, 450, 800, 0.3, 0.1, 0.7, Math.max(0.6, s - 0.9));
    this.hiss('bandpass', 1600, 2600, 3, 0.08, 0.05, 0.12, Math.max(0.8, s - 0.15));
  }
  /** A big man and his mattress rolling over for `s` s: a grunt, the mattress dragging, three thumps with springs boinging, "mm". */
  private rollBody(s: number, k: number, when = 0): void {
    this.vocal(70, 52, 450, 800, 0.35 * k, 0.05, 0.4, when);
    this.hiss('lowpass', 380, 160, 0.7, 0.35 * k, 0.1, s, when);
    for (let i = 0; i < 3; i++) {
      const w = when + 0.1 + (i * s) / 3 + rnd(0, 0.06);
      this.tone('sine', 78, 30, 0.55 * k, 0.004, 0.25, w);
      this.hiss('lowpass', 900, 120, 0.6, 0.35 * k, 0.004, 0.18, w);
      this.squeak(rnd(260, 340), rnd(170, 210), 0.05 * k, 0.005, 0.18, w + 0.03);
    }
    this.creak(26, 20, 900, 0.12 * k, 0.05, s * 0.8, when + 0.1);
    this.hum(rnd(95, 110), 0.14 * k, 0.08, 0.5, when + s + 0.1);
  }
  /**
   * Are you in a tunnel? `Listener.tunnel` if main.ts says. Else a guess for chapter 5-1's Maple Tunnel: under a roof
   * (`indoor`: the tube's floor is tiles) and down the tube in front of the Snorer (up to 60 m, within 10 m of his line),
   * once he has been heard anywhere on this map (his arena never moves; it holds after he has rolled off, and through a
   * restart). Without the roof test the guess was false all along the tube and true on the open road past its far portal.
   */
  private inTunnel(l: Listener): boolean {
    if (l.tunnel !== undefined) return l.tunnel;
    const s = this.tube;
    if (this.scene !== 4 || s.scene !== 4 || !l.indoor) return false;
    const dx = l.x - s.x,
      dz = l.z - s.z,
      fx = -Math.sin(s.yaw),
      fz = -Math.cos(s.yaw),
      along = dx * fx + dz * fz;
    return along > -2 && along < 60 && Math.abs(dx * -fz + dz * fx) < 10;
  }

  // ---- Little loops `update` drives every frame: the rooted struggle, the split clock, the buzz, and gulls.
  /** Rooted: until when (ctx s; 0 = not), seconds to the next tug, tugs so far. */
  private rootUntil = 0;
  private rootT = 0;
  private rootN = 0;
  /** ctx time you were grabbed, and the last heartbeat of an Under-Bed holding an ankle where you stand (`special`). */
  private rootAt = 0;
  private ubPinAt = -1e9;
  /** Your "foot pops free" cue, cut if the release was you going down (`down`). */
  private relief: { g: GainNode | null; t: number } | null = null;
  /** Thrown split switches (by place) and when their LIVE window ends (ctx s); whether that end is known (`secs` given). */
  private swLive = new Map<string, number>();
  private swKnown = false;
  private tickT = 0;
  /** Your Espresso: when it wears off (ctx s) and its bed. */
  private buzzUntil = 0;
  private buzzBed: {
    out: GainNode;
    srcs: AudioScheduledSourceNode[];
    hum: OscillatorNode;
    ending: boolean;
  } | null = null;
  /** You are carrying a drum (your footsteps slosh). */
  private carrying = false;
  /** Where the listener was last frame (a teleport is a reset: `ch5Tick`). */
  private lisAt: [number, number] = [0, 0];
  private gullT = 4;

  private ch5Tick(dt: number, l: Listener): void {
    const now = this.ctx!.currentTime;
    // Moved more than 25 m in one frame while alive (a spectator's camera may hop between teammates): only a room reset,
    // a checkpoint restart or a dev teleport does that, and none of them tells us, so act as `reset` does.
    const hop = Math.hypot(l.x - this.lisAt[0], l.z - this.lisAt[1]);
    this.lisAt[0] = l.x;
    this.lisAt[1] = l.z;
    if (hop > 25 && !l.dead && fin(hop)) this.reset();
    if (this.rootUntil > 0) {
      // No 'unpin' comes when the room resets under you: the Under-Bed's own presence cue (every 1.3-1.9 s while it
      // holds an ankle) is the heartbeat, so the struggle stops within 2.6 s of it being gone.
      if (
        l.dead ||
        l.down ||
        now > this.rootUntil ||
        now - Math.max(this.rootAt, this.ubPinAt) > 2.6
      )
        this.rootUntil = 0;
      else if ((this.rootT -= dt) <= 0) {
        this.rootT = rnd(0.6, 0.8);
        this.rootedTug(this.rootN++);
      }
    }
    // The Snorer vanished without his roll-off (a reset, a wipe): nothing more of his breath may play. remotes.ts gives
    // him a heartbeat through `special` while he is within 40 m of the camera, so only judge from within 32 m.
    // (Near for 1.2 s first: the camera may have just been put there, before his first heartbeat.)
    this.snorNear = Math.hypot(l.x - this.snor.x, l.z - this.snor.z) < 32 ? this.snorNear + dt : 0;
    if (
      (this.snoreQ || this.snoreIn || this.snoreChoke) &&
      this.snorNear > 1.2 &&
      now - Math.max(this.snorBeat, this.snor.t) > 1.6
    )
      this.snorerGone();
    if (l.dead || l.down) this.carrying = false;
    // The split clock: a soft pip twice a second while a switch is live, four times a second in its last 2 s if known.
    if (this.swLive.size) {
      let until = Infinity;
      for (const [k, u] of this.swLive) {
        if (now > u) this.swLive.delete(k);
        else until = Math.min(until, u);
      }
      const left = until - now,
        hurry = this.swKnown && left < 2.2;
      if (this.swLive.size && (this.tickT -= dt) <= 0) {
        this.tickT = hurry ? 0.25 : 0.5;
        this.flat(() => {
          this.tone(
            'sine',
            hurry ? 1397 : 1175,
            hurry ? 1397 : 1175,
            hurry ? 0.08 : 0.06,
            0.002,
            0.05,
          );
          this.tone('triangle', 587, 587, 0.03, 0.002, 0.04);
        });
      }
    } else this.tickT = 0;
    // The Espresso buzz: on while it lasts, sagging away over its last 1.5 s.
    const left =
      l.dead || l.down ? 0 : l.buzz !== undefined && fin(l.buzz) ? l.buzz : this.buzzUntil - now;
    if (left > 0.1 && !this.buzzBed) this.buzzOn();
    const bb = this.buzzBed;
    if (bb) {
      if (left <= 0.1) this.buzzOff(0.12);
      else if (left < 1.5 && !bb.ending) {
        bb.ending = true;
        bb.hum.frequency.setTargetAtTime(62, now, 0.5);
        bb.out.gain.setTargetAtTime(0, now, 0.45);
      } else if (left >= 1.5 && bb.ending) this.buzzOff(0.05); // a second cup as the first wore off: start afresh next frame
    }
    // Gulls along the coast (chapter 5-2 and chapter 6-1, outdoors), on top of the distant palette.
    if ((this.scene === 5 || this.scene === 6) && !l.indoor) {
      if ((this.gullT -= dt) <= 0) {
        this.gullT = this.scene === 6 ? rnd(5, 12) : rnd(6, 14);
        if (this.voices < 40)
          this.emit(
            this.around(rnd(20, 50)),
            { reach: 6, wet: 0.5, occlude: false, jit: 0.08 },
            () => this.gull(1 + ((Math.random() * 3) | 0)),
          );
      }
    }
  }
  /** One beat of being held by the ankle: your shoe scraping as you pull, a strained breath every other, and its snicker under you every third. */
  private rootedTug(n: number): void {
    this.emit(null, { jit: 0.08 }, () => {
      this.hiss('bandpass', rnd(1100, 1500), 700, 1.4, 0.08, 0.01, 0.12);
      this.tone('sine', 120, 90, 0.09, 0.005, 0.08);
      if (n % 2 === 1)
        this.vocal(rnd(240, 280), 220, 560 * 1.2, 1450 * 1.2, 0.08, 0.04, 0.16, 0.05);
    });
    const l = this.lis;
    if (n % 3 === 2)
      this.emit([l.x + l.fx * 0.6, l.z + l.fz * 0.6], { reach: 1, occlude: false, jit: 0.06 }, () =>
        this.ubGiggle(2, 0.09, 0.1, true),
      );
  }
  /** The buzz: a faint jittery electric hum and fizz in your ear, trembling about 7 times a second. Under everything. */
  private buzzOn(): void {
    const c = this.ctx!,
      now = c.currentTime,
      srcs: AudioScheduledSourceNode[] = [],
      out = this.gain(0, this.personal);
    out.gain.setValueAtTime(0, now);
    out.gain.setTargetAtTime(1, now + 0.7, 0.4); // after the gulp
    const trem = this.gain(0.65, out);
    this.lfo(trem.gain, 7.3, 0.3, srcs);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2300;
    bp.Q.value = 2.5;
    bp.connect(this.gain(0.1, trem));
    const hum = this.bedTone('sawtooth', 117, 1, bp, srcs);
    this.lfo(hum.o.frequency, 0.4, 2.5, srcs);
    const fizz = this.bedNoise('bandpass', 5400, 2, 0.0025, trem, srcs);
    this.lfo(fizz.g.gain, 13, 0.0017, srcs);
    for (const s of srcs) this.track(s);
    this.buzzBed = { out, srcs, hum: hum.o, ending: false };
  }
  private buzzOff(tc: number): void {
    const b = this.buzzBed,
      c = this.ctx;
    this.buzzBed = null;
    if (!b || !c) return;
    const t = c.currentTime;
    b.out.gain.cancelScheduledValues(t);
    b.out.gain.setValueAtTime(b.out.gain.value, t);
    b.out.gain.setTargetAtTime(0, t, tc);
    for (const s of b.srcs) {
      try {
        s.stop(t + 0.8);
      } catch {
        /* already stopped */
      }
    }
  }

  // ---- Escorted vehicles. Every frame main.ts may feed `vehicle` (an engine loop that follows the lead car); the
  // state changes (`escort`) are one-shots on top. Without the feed, a stopped vehicle idles where it stopped.
  private engines = new Map<number, Engine>();
  /** `vehicle` has been called at least once (then `escort` never starts its own idle). */
  private vehFed = false;
  /**
   * An escorted vehicle's engine, every frame (call through `at(y)`): its lead car at (x, z), moving at `speed` m/s
   * (0: idling), `cars` long (a convoy adds the trucks' deeper engines). A diesel chugging at idle; moving, it revs,
   * its filter opens and the tyres roar. Fades out when not fed for half a second.
   */
  vehicle(id: number, x: number, z: number, speed = 0, cars = 1): void {
    const y = this.srcY !== null && fin(this.srcY) ? this.srcY : null;
    this.srcY = null;
    if (!this.ctx || !fin(x + z)) return;
    this.vehFed = true;
    let e = this.engines.get(id);
    // A different vehicle under the same id (chapter 5-1's bus, then 5-2's convoy after the walk into part 2): a new engine.
    if (e && e.cars !== cars) {
      this.engineOff(id, e, this.ctx.currentTime);
      e = undefined;
    }
    e ??= this.engineOn(id, cars) ?? undefined;
    if (!e) return;
    // A step that parks it further on (or a restart) moves it in one frame: the drawn speed then is the jump, not a drive.
    const v = fin(speed) ? Math.max(0, speed) : 0;
    e.x = x;
    e.z = z;
    e.y = y;
    e.speed = v > ESCORT.speed * 4 ? e.speed : v;
    e.seen = this.ctx.currentTime;
  }
  private engineOn(id: number, cars: number): Engine | null {
    if (this.voices >= MAX_VOICES) return null;
    const c = this.ctx!,
      now = c.currentTime,
      srcs: AudioScheduledSourceNode[] = [];
    const lp = c.createBiquadFilter(),
      pan = c.createStereoPanner(),
      dry = this.gain(0, this.world),
      send = this.gain(0, this.verbIn);
    lp.type = 'lowpass';
    lp.frequency.value = 4000;
    lp.Q.value = 0.5;
    lp.connect(pan);
    pan.connect(dry);
    pan.connect(send);
    const out = this.gain(0, lp);
    out.gain.setTargetAtTime(1, now, 0.5);
    // The block: a sawtooth at the firing rate and a detuned octave through a dark filter that opens with the revs.
    const tone = c.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 220;
    tone.Q.value = 2;
    tone.connect(this.gain(0.5, out));
    const fire = [
      this.bedTone('sawtooth', 30, 1, tone, srcs).o,
      this.bedTone('square', 60.5, 0.3, tone, srcs).o,
    ];
    if (cars > 1) fire.push(this.bedTone('sawtooth', 23, 0.8, tone, srcs).o); // the trucks behind: a deeper, slower engine
    // Diesel clatter: the injectors' knock, mid noise chopped at half the firing rate.
    const clat = this.bedNoise('bandpass', 1700, 1.6, 0.04, out, srcs),
      knock = c.createOscillator();
    knock.type = 'square';
    knock.frequency.value = 15;
    knock.connect(this.gain(0.04)).connect(clat.g.gain);
    knock.start();
    srcs.push(knock);
    // Tyres on the road, only while it rolls.
    const road = this.bedNoise('lowpass', 420, 0.7, 0, out, srcs).g;
    for (const s of srcs) this.track(s);
    const e: Engine = {
      x: 0,
      z: 0,
      y: null,
      speed: 0,
      cars,
      seen: now,
      hold: 0,
      out,
      lp,
      pan,
      dry,
      send,
      tone,
      fire,
      knock,
      road,
      srcs,
      occ: false,
      occT: 0,
    };
    this.engines.set(id, e);
    return e;
  }
  private engineOff(id: number, e: Engine, now: number): void {
    this.engines.delete(id);
    e.out.gain.cancelScheduledValues(now);
    e.out.gain.setValueAtTime(e.out.gain.value, now);
    e.out.gain.setTargetAtTime(0, now, 0.3);
    for (const s of e.srcs) {
      try {
        s.stop(now + 1.6);
      } catch {
        /* already stopped */
      }
    }
  }
  /** At 10 Hz from `update`: place each engine like `emit` places a voice, and set its revs. */
  private enginesTick(now: number): void {
    const l = this.lis;
    for (const [id, e] of this.engines) {
      if (now - e.seen > 0.5 && now > e.hold) {
        this.engineOff(id, e, now);
        continue;
      }
      const dx = e.x - l.x,
        dz = e.z - l.z,
        dy = e.y === null ? 0 : e.y - (l.y ?? 0),
        d = Math.hypot(dx, dy, dz);
      if (!fin(d)) continue;
      const a = this.att(d / 1.8);
      let cut = Math.max(900, 16000 * Math.exp(-d / 38)),
        dry = a * 0.045,
        pan = 0;
      if (d > 0.5) {
        const ux = dx / d,
          uz = dz / d,
          front = ux * l.fx + uz * l.fz;
        if (front < 0) cut *= 1 + 0.4 * front;
        pan = (ux * -l.fz + uz * l.fx) * 0.85 * Math.min(1, d / 3);
      }
      if ((e.occT -= 0.1) <= 0) {
        e.occT = 0.3;
        e.occ = d > 3 && !!this.occluded?.(e.x, e.z, e.y);
      }
      if (e.occ) {
        cut = Math.min(cut, 650);
        dry *= 0.5;
      }
      const m = Math.min(1, e.speed / ESCORT.speed),
        k = (p: AudioParam, v: number, tc: number) => {
          if (fin(v)) p.setTargetAtTime(v, now, tc);
        };
      k(e.lp.frequency, cut, 0.15);
      k(e.pan.pan, fin(pan) ? pan : 0, 0.1);
      k(e.dry.gain, dry, 0.15);
      k(e.send.gain, Math.sqrt(a) * 0.03, 0.3);
      k(e.fire[0].frequency, 30 + 14 * m, 0.4);
      k(e.fire[1].frequency, 60.5 + 28 * m, 0.4);
      if (e.fire[2]) k(e.fire[2].frequency, 23 + 10 * m, 0.5);
      k(e.tone.frequency, 220 + 380 * m, 0.4);
      k(e.knock.frequency, 15 + 7 * m, 0.4);
      k(e.road.gain, 0.2 * m, 0.4);
    }
  }

  // ---- Quest hooks (main.ts dispatches 'esc', 'cy', 'sw'). Signatures are the contract.
  /**
   * An escorted vehicle changed state (shared/quests.ts ESCORT_ST); call through `at(y)` at its lead car. Pulling away:
   * brakes off, a gear clunk and the diesel revving up. Stopping: the air brakes' hiss; blocked by a sleeper, two quick
   * horn taps (Dot won't run anyone over); a survivor in the way, one polite tap. Arrived: a long hiss, the handbrake
   * ratchet and the doors. The bus's horn is a low two-note; chapter 5-2's convoy has the trucks' deeper air horn. Both
   * stay clear of the car alarm's horn notes.
   */
  escort(state: number, x: number, z: number): void {
    const sy = this.srcY;
    this.srcY = null;
    if (!this.ctx) return;
    const now = this.ctx.currentTime,
      convoy = this.scene === 5,
      horn = convoy ? [175, 220, 277] : [233, 294],
      cut = convoy ? 1200 : 1600;
    if (!this.vehFed && fin(x + z)) {
      const e = this.engines.get(-1) ?? this.engineOn(-1, convoy ? 3 : 1);
      if (e) {
        e.x = x;
        e.z = z;
        e.y = sy !== null && fin(sy) ? sy : null;
        e.speed = 0;
        e.seen = now;
        e.hold = state === ESCORT_ST.MOVING ? 0 : now + (state === ESCORT_ST.ARRIVED ? 8 : 90);
      }
    }
    // Two states in one snapshot (a leg begins WAITING and is MOVING the same tick): only the last one is heard.
    if (this.escQ && now - this.escQ.t < 0.25) this.hush(this.escQ.g, 0.015);
    this.escQ = null;
    this.srcY = sy;
    this.emit([x, z], { reach: 3, wet: 0.35, jit: 0.03, prio: true }, () => {
      this.escQ = { g: this.gated(() => this.escortBody(state, horn, cut)), t: now };
    });
  }
  /** The last escort cue and when it began (`escort` cuts it if another state follows at once). */
  private escQ: { g: GainNode | null; t: number } | null = null;
  private escortBody(state: number, horn: number[], cut: number): void {
    switch (state) {
      case ESCORT_ST.MOVING:
        this.hiss('highpass', 4200, 2600, 0.7, 0.16, 0.002, 0.14);
        this.tone('square', 130, 95, 0.1, 0.002, 0.05, 0.12);
        this.hiss('lowpass', 600, 150, 0.7, 0.14, 0.003, 0.06, 0.12);
        this.linear(() => {
          this.tone('sawtooth', 30, 46, 0.22, 0.5, 0.8, 0.2);
          this.tone('sine', 60, 88, 0.2, 0.5, 0.8, 0.2);
          this.hiss('bandpass', 1500, 2100, 1.4, 0.07, 0.5, 0.8, 0.2);
        });
        break;
      case ESCORT_ST.WAITING:
        this.airBrake(0.22, 0.55);
        break;
      case ESCORT_ST.BLOCKED:
        this.airBrake(0.2, 0.4);
        this.horn(horn, 0.11, 0.08, 0.05, 0.45, 1, cut);
        this.horn(horn, 0.11, 0.08, 0.05, 0.62, 1, cut);
        break;
      case ESCORT_ST.CROWDED:
        this.airBrake(0.18, 0.35);
        this.horn(horn, 0.08, 0.06, 0.05, 0.45, 1, cut);
        break;
      case ESCORT_ST.ARRIVED:
        this.airBrake(0.28, 0.9);
        for (let i = 0; i < 5; i++)
          this.tone('square', 1400, 1200, 0.035, 0.001, 0.012, 0.9 + i * 0.045);
        this.airBrake(0.12, 0.35, 1.3);
        this.tone('sine', 120, 80, 0.15, 0.003, 0.1, 1.55);
        this.hiss('lowpass', 700, 200, 0.7, 0.12, 0.003, 0.08, 1.55);
        break;
    }
  }
  /**
   * A carry item (a diesel drum) changed state (shared/quests.ts CARRY_ST); `mine`: it was you. Call through `at(y)`
   * where it is. Picked up: "hup!", a scrape and a slosh (and your footsteps slosh while you carry it). Dropped: a
   * hollow steel BONNG, a slosh, a short roll. Delivered: a thunk aboard and fuel glugging in, and a two-note ping
   * for the whole team. Put back: a soft "fwip".
   */
  carry(state: number, mine: boolean, x: number, z: number): void {
    if (mine) this.carrying = state === CARRY_ST.HELD;
    else if (state === CARRY_ST.HOME) this.carrying = false;
    const body = (): void => {
      switch (state) {
        case CARRY_ST.HELD:
          this.vocal(rnd(300, 360), rnd(380, 420), 650 * 1.2, 1080 * 1.2, 0.16, 0.01, 0.1);
          this.hiss('bandpass', 1300, 600, 1.4, 0.1, 0.01, 0.1, 0.02);
          this.drumKnock(0.12, 0.08);
          this.wind('lowpass', 750, 380, 1, 0.12, 0.05, 0.15, 0.35, 0.1, 4.5, 0.45);
          break;
        case CARRY_ST.DROPPED:
          this.drumKnock(0.42);
          this.hiss('lowpass', 1000, 150, 0.6, 0.3, 0.003, 0.2);
          this.wind('lowpass', 800, 380, 1, 0.16, 0.04, 0.25, 0.5, 0.05, 4, 0.45);
          for (let i = 0, w = 0.35; i < 3; i++, w += 0.16 + i * 0.05)
            this.drumKnock(0.08 - i * 0.02, w);
          break;
        case CARRY_ST.DONE:
          this.drumKnock(0.25);
          this.hiss('lowpass', 900, 160, 0.7, 0.2, 0.003, 0.12);
          for (let i = 0; i < 4; i++)
            this.tone(
              'sine',
              rnd(160, 210),
              rnd(90, 120),
              0.14,
              0.006,
              0.07,
              0.25 + i * rnd(0.1, 0.14),
            );
          break;
        case CARRY_ST.HOME:
          this.hiss('bandpass', 900, 2600, 1, 0.08, 0.02, 0.1);
          this.tone('sine', 1320, 1760, 0.04, 0.003, 0.12, 0.08);
          break;
      }
    };
    if (mine) {
      this.srcY = null;
      this.emit(null, { jit: 0.04 }, body);
    } else this.emit([x, z], { reach: 1.8, wet: 0.25, jit: 0.05 }, body);
    if (state === CARRY_ST.DONE)
      this.flat(() => {
        this.tone('triangle', 784, 784, mine ? 0.12 : 0.08, 0.004, 0.12, 0.3);
        this.tone('triangle', 1175, 1175, mine ? 0.12 : 0.08, 0.004, 0.25, 0.42);
      });
  }
  /**
   * A split switch changed state (shared/quests.ts SPLIT_ST); `mine`: you threw it. Call through `at(y)` at the switch.
   * Thrown: a knife switch's "KA-CHUNK", a relay and the line humming live, then a clock pips in everyone's ear until
   * the other is thrown or it springs back (`secs`: the LIVE window, when main.ts knows it; the pips hurry in the last
   * 2 s). Sprang back: a twang, a clunk and the hum dying. Both thrown: the power surging up and a two-note chime.
   */
  splitSwitch(state: number, mine: boolean, x: number, z: number, secs?: number): void {
    if (this.ctx && fin(x + z)) {
      const k = spot(x, z),
        now = this.ctx.currentTime;
      if (state === SPLIT_ST.LIVE) {
        const known = secs !== undefined && fin(secs) && secs > 0;
        this.swLive.set(k, now + (known ? Math.min(60, secs) : SPLIT.soloWindow + 0.5));
        this.swKnown = known;
        this.tickT = 0.5;
      } else if (state === SPLIT_ST.DONE || state === SPLIT_ST.IDLE) this.swLive.clear();
      else this.swLive.delete(k);
    }
    this.emit([x, z], { reach: mine ? 1 : 2.4, wet: 0.25, jit: 0.02, prio: true }, () => {
      switch (state) {
        case SPLIT_ST.LIVE:
          this.hiss('bandpass', 2200, 900, 1.2, 0.2, 0.002, 0.05);
          this.tone('square', 210, 120, 0.16, 0.002, 0.07);
          this.tone('sine', 110, 60, 0.3, 0.003, 0.12, 0.06);
          this.hiss('lowpass', 900, 200, 0.7, 0.2, 0.003, 0.08, 0.06);
          this.tone('square', 1500, 1400, 0.05, 0.001, 0.015, 0.16);
          this.linear(() => this.tone('sawtooth', 100, 100, 0.035, 0.25, 0.8, 0.18));
          break;
        case SPLIT_ST.BACK:
          this.squeak(520, 200, 0.1, 0.004, 0.22);
          this.tone('square', 180, 110, 0.14, 0.002, 0.07, 0.08);
          this.hiss('lowpass', 800, 180, 0.7, 0.18, 0.003, 0.08, 0.08);
          this.tone('sawtooth', 100, 40, 0.06, 0.01, 0.5, 0.1);
          break;
        case SPLIT_ST.DONE:
          if (!this.every('swdone', 0.4)) return;
          this.linear(() => this.tone('sawtooth', 50, 100, 0.08, 0.6, 0.6));
          this.hiss('bandpass', 1500, 3000, 1, 0.05, 0.5, 0.1);
          for (let i = 0; i < 3; i++)
            this.tone('square', 1500, 1400, 0.04, 0.001, 0.015, 0.4 + i * 0.07);
          break;
      }
    });
    if (state === SPLIT_ST.DONE && this.every('swchime', 0.4))
      this.flat(() =>
        [880, 1320].forEach((f, i) => this.tone('triangle', f, f, 0.1, 0.004, 0.2, 0.5 + i * 0.11)),
      );
  }

  // ---- Kit
  /**
   * You drank an Espresso: a cup clink, a slurp, two gulps, a satisfied "ahh" and a rising zing; then a faint jittery
   * buzz in your ear for its `secs` (MEDS espresso `boost`), sagging away at the end. Another cup restarts it.
   */
  espresso(secs?: number): void {
    if (!this.ctx) return;
    const s =
      secs !== undefined && fin(secs) && secs > 0
        ? Math.min(60, secs)
        : (MEDS.find((m) => m.id === 'espresso')?.boost ?? 12);
    this.buzzUntil = this.ctx.currentTime + s;
    this.emit(null, { jit: 0.04 }, () => {
      this.ping(2400, 0.04, 0.25);
      this.hiss('bandpass', 900, 2600, 3, 0.12, 0.02, 0.18, 0.05);
      for (const w of [0.28, 0.45]) {
        this.tone('sine', 320, 120, 0.3, 0.004, 0.08, w);
        this.hiss('lowpass', 500, 150, 0.8, 0.12, 0.004, 0.06, w);
      }
      this.vocal(330, 290, 650 * 1.2, 1080 * 1.2, 0.16, 0.03, 0.3, 0.62);
      this.tone('triangle', 880, 1760, 0.06, 0.004, 0.2, 0.85);
      for (let i = 0; i < 3; i++)
        this.tone(
          'sine',
          2093 * (1 + i * 0.25),
          2093 * (1 + i * 0.25),
          0.025,
          0.003,
          0.12,
          0.95 + i * 0.05,
        );
    });
  }
  // ------------------------------------------------------------------ chapter 6 (docs/ch6-contract.md)
  /** Active Wind-Up Ducks from `ducks()`, and recently vanished ducks for detecting duck end blasts in `blast()`. */
  private ducksLive = new Map<
    number,
    { x: number; y: number; z: number; start: number; seen: number; tickT: number; step: number }
  >();
  private ducksGone: { x: number; z: number; at: number }[] = [];
  /** Continuous Splash Cannon jet loops keyed by `'me'` or gunner spot. */
  private splashJets = new Map<
    string,
    {
      x: number;
      z: number;
      y: number | null;
      local: boolean;
      seen: number;
      out: GainNode;
      lp: BiquadFilterNode;
      pan: StereoPannerNode;
      dry: GainNode;
      send: GainNode;
      srcs: AudioScheduledSourceNode[];
    }
  >();
  /** Continuous `quiet` stealth tension drone routed into `this.duck` (sanitized via `muffleIn`). */
  private quietDrone: {
    out: GainNode;
    lp: BiquadFilterNode;
    pulse: OscillatorNode;
    shimmer: GainNode;
    srcs: AudioScheduledSourceNode[];
  } | null = null;
  private quietWasTripped = false;
  /** Dream Wheel Ferris creak & carnival hum loop + boarding state. */
  private rideOn = false;
  private ridePos: { x: number; y: number; z: number } | null = null;
  private ferrisCreakT = 1.2;
  private ferrisLoop: {
    out: GainNode;
    lp: BiquadFilterNode;
    pan: StereoPannerNode;
    dry: GainNode;
    send: GainNode;
    srcs: AudioScheduledSourceNode[];
    seen: number;
    x: number;
    y: number | null;
    z: number;
    local: boolean;
  } | null = null;

  private ch6Fresh(): void {
    this.ducksLive.clear();
    this.ducksGone.length = 0;
    this.splashJets.clear();
    this.quietDrone = null;
    this.quietWasTripped = false;
    this.rideOn = false;
    this.ridePos = null;
    this.ferrisLoop = null;
    this.ferrisCreakT = 1.2;
  }
  private ch6Teardown(stop: (s: AudioScheduledSourceNode) => void): void {
    for (const j of this.splashJets.values()) j.srcs.forEach(stop);
    this.splashJets.clear();
    if (this.quietDrone) {
      this.quietDrone.srcs.forEach(stop);
      this.quietDrone = null;
    }
    if (this.ferrisLoop) {
      this.ferrisLoop.srcs.forEach(stop);
      this.ferrisLoop = null;
    }
    this.ducksLive.clear();
    this.ducksGone.length = 0;
  }
  private ch6Reset(): void {
    const now = this.ctx?.currentTime ?? 0;
    for (const [k, j] of this.splashJets) this.splashJetOff(k, j, now);
    this.quietDroneOff(0.08);
    this.quietWasTripped = false;
    this.rideOn = false;
    this.ferrisOff(now);
    this.ducksLive.clear();
    this.ducksGone.length = 0;
  }

  /** Sheep mascot bleat with vibrato wobble. Call inside an emit. */
  private sheepBleat(vol: number, len: number, when = 0): void {
    if (!this.ctx) return;
    const f = rnd(215, 275);
    this.vocal(f, f * rnd(0.8, 0.9), 580, 1320, vol, 0.015, len, when);
    this.growl(f * 0.5, f * 0.44, vol * 0.28, 0.015, len, when);
  }
  /** Cartoon rubber duck "quack!" inside an emit. */
  private duckVoice(vol: number, when = 0, hurry = false): void {
    const p = hurry ? 1.24 : 1;
    this.vocal(380 * p, 275 * p, 820 * p, 1680 * p, vol, 0.008, 0.11, when);
    this.hiss('bandpass', 1500 * p, 950 * p, 2.2, vol * 0.35, 0.005, 0.08, when);
  }

  /** Soap-bubble pop SFX when a zombie is released from `ZSTATE.BUBBLE` or killed while bubbled. */
  bubblePop(x: number, z: number): void {
    if (!this.every(`bpop_${spot(x, z)}`, 0.04)) {
      this.srcY = null;
      return;
    }
    this.emit([x, z], { reach: 1.6, wet: 0.3, jit: 0.12 }, () => {
      this.hiss('highpass', 3400, 6800, 0.5, 0.36, 0.0008, 0.035);
      this.tone('sine', 1150, 230, 0.32, 0.001, 0.08);
      for (let i = 0; i < 3; i++)
        this.tone('sine', rnd(1800, 3100), rnd(2600, 3900), 0.045, 0.002, 0.025, 0.015 + i * 0.02);
    });
  }

  /** Wind-Up Duck ratchet clicks when winding/aiming to throw. */
  duckWind(): void {
    if (!this.every('duckWind', 0.25)) return;
    this.emit(null, { jit: 0.04 }, () => {
      for (let i = 0; i < 5; i++) {
        const w = i * 0.055;
        this.tone('square', 1350 + i * 70, 1050 + i * 50, 0.06, 0.001, 0.014, w);
        this.tone('triangle', 2500 + i * 110, 2100 + i * 90, 0.05, 0.001, 0.012, w);
        this.hiss('bandpass', 3200, 2400, 2, 0.05, 0.001, 0.015, w);
      }
      this.squeak(580, 740, 0.05, 0.005, 0.06, 0.04);
    });
  }

  /** Wind-Up Duck rhythmic quack + plastic waddle tick while active. */
  duckQuack(x: number, z: number, hurry = false, withQuack = true): void {
    this.emit([x, z], { reach: 2.2, wet: 0.3, prio: true, jit: 0.06 }, () => {
      const p = hurry ? 1.18 : 1;
      this.tone('triangle', 950 * p, 620 * p, 0.09, 0.001, 0.02);
      this.hiss('bandpass', 2400 * p, 1600, 2.2, 0.07, 0.001, 0.02);
      this.tone('triangle', 2800 * p, 2400 * p, 0.04, 0.001, 0.012, 0.025);
      if (withQuack) this.duckVoice(hurry ? 0.32 : 0.26, 0.01, hurry);
    });
  }

  /** Wind-Up Duck playful blast pop at end of fuse. */
  duckPop(x: number, z: number): void {
    const d = Math.hypot(x - this.lis.x, z - this.lis.z);
    this.emit([x, z], { reach: 2.6, wet: 0.45, prio: true, jit: 0.04 }, () => {
      this.squeak(420, 1450, 0.24, 0.005, 0.085);
      this.tone('sine', 240, 36, 0.75, 0.002, 0.34, 0.02);
      this.hiss('lowpass', 2200, 140, 0.5, 0.68, 0.002, 0.42, 0.02);
      this.pops(0.18, 2200, 0.28, 0.04);
      for (let i = 0; i < 4; i++)
        this.ping(rnd(1400, 2600), 0.06, 0.18, 0.05 + i * rnd(0.03, 0.06));
      this.vocal(520, 230, 820, 1650, 0.25, 0.01, 0.22, 0.04);
    });
    this.dip(0.35, 0.3);
    this.shellshock(d, 4);
  }

  /** Feed active Wind-Up Ducks from `SnapMsg.dk` (`[id, x, z, y, yaw, ...]`). */
  ducks(dk: number[] | undefined): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const seen = new Set<number>();
    if (dk) {
      for (let i = 0; i + 4 < dk.length; i += 5) {
        const id = dk[i],
          x = dk[i + 1],
          z = dk[i + 2],
          y = dk[i + 3];
        if (!fin(id + x + z + y)) continue;
        seen.add(id);
        const cur = this.ducksLive.get(id);
        if (cur) {
          cur.x = x;
          cur.y = y;
          cur.z = z;
          cur.seen = now;
        } else {
          this.ducksLive.set(id, { x, y, z, start: now, seen: now, tickT: 0.05, step: 0 });
        }
      }
    }
    for (const [id, d] of this.ducksLive) {
      if (!seen.has(id)) {
        this.ducksGone.push({ x: d.x, z: d.z, at: now });
        this.ducksLive.delete(id);
      }
    }
  }

  private isDuckBlast(x: number, z: number): boolean {
    if (!this.ctx || !fin(x + z)) return false;
    const now = this.ctx.currentTime;
    for (let i = this.ducksGone.length - 1; i >= 0; i--) {
      const g = this.ducksGone[i];
      if (now - g.at > 0.5) {
        this.ducksGone.splice(i, 1);
        continue;
      }
      if (Math.hypot(x - g.x, z - g.z) < 3.0) {
        this.ducksGone.splice(i, 1);
        return true;
      }
    }
    for (const [id, d] of this.ducksLive) {
      if (Math.hypot(x - d.x, z - d.z) < 3.0) {
        this.ducksLive.delete(id);
        return true;
      }
    }
    return false;
  }

  private feedSplashJet(pos: [number, number] | null): void {
    if (!this.ctx || this.voices >= MAX_VOICES) return;
    const y = this.srcY !== null && fin(this.srcY) ? this.srcY : null;
    const local = pos === null;
    const key = local ? 'me' : spot(pos[0], pos[1]);
    let j = this.splashJets.get(key);
    if (!j) {
      const c = this.ctx,
        now = c.currentTime,
        srcs: AudioScheduledSourceNode[] = [];
      const lp = c.createBiquadFilter(),
        pan = c.createStereoPanner(),
        dry = this.gain(local ? 0.55 : 0, this.world),
        send = this.gain(local ? 0.14 : 0, this.verbIn);
      lp.type = 'lowpass';
      lp.frequency.value = 18000;
      lp.Q.value = 0.5;
      lp.connect(pan);
      pan.connect(dry);
      pan.connect(send);
      const out = this.gain(0, lp);
      out.gain.setTargetAtTime(1, now, 0.03);
      const jet = this.bedNoise('bandpass', 1450, 0.7, 0.3, out, srcs);
      this.lfo(jet.f.frequency, 11, 360, srcs);
      const froth = this.bedNoise('highpass', 3200, 0.5, 0.16, out, srcs);
      this.lfo(froth.g.gain, 17, 0.055, srcs);
      const pumpLP = c.createBiquadFilter();
      pumpLP.type = 'lowpass';
      pumpLP.frequency.value = 260;
      pumpLP.connect(this.gain(0.08, out));
      this.bedTone('sawtooth', 92, 1, pumpLP, srcs);
      for (const s of srcs) this.track(s);
      j = {
        x: pos?.[0] ?? this.lis.x,
        z: pos?.[1] ?? this.lis.z,
        y,
        local,
        seen: now,
        out,
        lp,
        pan,
        dry,
        send,
        srcs,
      };
      this.splashJets.set(key, j);
    }
    j.seen = this.ctx.currentTime;
    if (pos && fin(pos[0] + pos[1])) {
      j.x = pos[0];
      j.z = pos[1];
      j.y = y;
    }
  }
  private splashJetOff(
    key: string,
    j: NonNullable<ReturnType<Sfx['splashJets']['get']>>,
    now: number,
  ): void {
    this.splashJets.delete(key);
    j.out.gain.cancelScheduledValues(now);
    j.out.gain.setValueAtTime(j.out.gain.value, now);
    j.out.gain.setTargetAtTime(0, now, 0.06);
    for (const s of j.srcs) {
      try {
        s.stop(now + 0.35);
      } catch {
        /* already stopped */
      }
    }
  }

  /** Pool Floatie rubbery boing on shove rebound. */
  floatieBoing(x?: number, z?: number): void {
    if (!this.every('fboing', 0.12)) {
      this.srcY = null;
      return;
    }
    const pos: [number, number] | null =
      x !== undefined && z !== undefined && fin(x + z) ? [x, z] : null;
    this.emit(pos, { reach: 1.5, wet: 0.25, prio: true, jit: 0.08 }, () => {
      this.squeak(190, 480, 0.36, 0.004, 0.24);
      this.tone('triangle', 140, 290, 0.28, 0.003, 0.18);
      this.squeak(260, 410, 0.15, 0.004, 0.14, 0.12);
      this.hiss('bandpass', 900, 1600, 2.2, 0.18, 0.001, 0.04);
    });
  }

  /** Pool Floatie loud latex balloon POP on death (`['pop', x, z, y]`). */
  floatiePop(x: number, z: number): void {
    if (!this.every(`fpop_${spot(x, z)}`, 0.08)) {
      this.srcY = null;
      return;
    }
    this.emit([x, z], { reach: 2.6, wet: 0.45, prio: true, jit: 0.05 }, () => {
      this.hiss('highpass', 2400, 6200, 0.4, 0.72, 0.0005, 0.035);
      this.tone('sine', 380, 62, 0.75, 0.001, 0.16);
      this.hiss('bandpass', 1600, 420, 0.7, 0.55, 0.001, 0.22);
      this.tone('sawtooth', 520, 130, 0.22, 0.001, 0.11);
      for (let i = 0; i < 2; i++)
        this.hiss('highpass', rnd(3200, 4800), 2200, 1, 0.12, 0.001, 0.025, 0.05 + i * 0.05);
    });
    this.dip(0.25, 0.2);
  }

  /** Splash Cannon water drown-kill splash (`['splash', x, z, y]`). */
  splash(x: number, z: number): void {
    if (!this.every(`splash_${spot(x, z)}`, 0.06)) {
      this.srcY = null;
      return;
    }
    this.emit([x, z], { reach: 2.0, wet: 0.4, jit: 0.06 }, () => {
      this.tone('sine', 210, 65, 0.38, 0.003, 0.22);
      this.hiss('bandpass', 600, 2600, 0.6, 0.45, 0.005, 0.35);
      this.hiss('highpass', 3000, 1800, 0.5, 0.22, 0.01, 0.3, 0.03);
      for (let i = 0; i < 4; i++)
        this.tone('sine', rnd(180, 320), rnd(480, 760), 0.09, 0.004, 0.05, 0.08 + i * 0.07);
    });
  }

  /** Splash Cannon sizzle extinguish (`['wash', kind, id]`). */
  wash(_kind?: number, x?: number, z?: number): void {
    if (!this.every('wash', 0.07)) {
      this.srcY = null;
      return;
    }
    const pos: [number, number] | null =
      x !== undefined && z !== undefined && fin(x + z) ? [x, z] : null;
    this.emit(pos, { reach: 1.5, wet: 0.25, jit: 0.05 }, () => {
      this.hiss('highpass', 3400, 6200, 0.5, 0.22, 0.004, 0.24);
      this.hiss('bandpass', 1800, 900, 1.1, 0.18, 0.006, 0.2);
      this.pops(0.12, 2600, 0.22);
      this.tone('sine', 520, 220, 0.08, 0.005, 0.14);
    });
  }

  /** Nap Pavilion `quiet` quest tripped: loud alarm-horn + horde sting. */
  quietTrip(): void {
    if (!this.every('quietTrip', 1.2)) return;
    this.quietDroneOff(0.08);
    this.emit(null, { prio: true, jit: 0.03 }, () => {
      this.horn([440, 554], 0.22, 0.38, 0.22, 0, 0.98, 2600);
      this.horn([440, 554], 0.22, 0.55, 0.35, 0.48, 0.95, 2600);
      this.elecBell(1320, 0.09, 1.1, 18, 0.02);
    });
    for (let i = 0; i < 2; i++) {
      this.emit(
        this.around(rnd(18, 34)),
        { reach: 4, wet: 0.6, occlude: false, jit: 0.1, prio: true },
        () => {
          const [a, b] = pick(VOWELS);
          this.vocal(rnd(160, 230), rnd(95, 130), a, b, 0.42, 0.12, rnd(0.8, 1.2), 0.15 + i * 0.22);
        },
      );
    }
    this.dip(0.45, 0.9);
  }

  /** Dream Wheel `ride` boarding / dismount chime and active state toggle. */
  ride(on: boolean, x?: number, z?: number): void {
    this.rideOn = on;
    if (x !== undefined && z !== undefined && fin(x + z)) {
      this.ridePos = { x, y: this.srcY !== null && fin(this.srcY) ? this.srcY : 0, z };
    }
    this.srcY = null;
    this.emit(null, { jit: 0.03 }, () => {
      this.tone('square', on ? 220 : 260, on ? 140 : 180, 0.11, 0.002, 0.06);
      this.hiss('lowpass', 700, 200, 0.8, 0.13, 0.003, 0.08);
      const notes = on ? [523, 659, 784] : [784, 523];
      notes.forEach((f, i) => this.tine(f, 0.1, 0.28, 0.04 + i * 0.09));
    });
  }

  /** Positional Dream Wheel Ferris creak & carnival hum driven while `active` is true. */
  ferris(active: boolean, x: number, z: number): void {
    const y = this.srcY !== null && fin(this.srcY) ? this.srcY : 0;
    this.srcY = null;
    if (!this.ctx || !fin(x + z)) return;
    this.ridePos = { x, y, z };
    if (!active) {
      if (this.ferrisLoop) this.ferrisOff(this.ctx.currentTime);
      return;
    }
    if (!this.ferrisLoop) this.ferrisOn(x, y, z, false);
    else {
      this.ferrisLoop.x = x;
      this.ferrisLoop.y = y;
      this.ferrisLoop.z = z;
      this.ferrisLoop.local = false;
      this.ferrisLoop.seen = this.ctx.currentTime;
    }
  }

  private ferrisOn(x: number, y: number | null, z: number, local: boolean): void {
    if (!this.ctx || this.voices >= MAX_VOICES) return;
    const c = this.ctx,
      now = c.currentTime,
      srcs: AudioScheduledSourceNode[] = [];
    const lp = c.createBiquadFilter(),
      pan = c.createStereoPanner(),
      dry = this.gain(local ? 0.18 : 0, this.world),
      send = this.gain(local ? 0.08 : 0, this.verbIn);
    lp.type = 'lowpass';
    lp.frequency.value = 4000;
    lp.Q.value = 0.5;
    lp.connect(pan);
    pan.connect(dry);
    pan.connect(send);
    const out = this.gain(0, lp);
    out.gain.setTargetAtTime(1, now, 0.6);
    const humLP = c.createBiquadFilter();
    humLP.type = 'lowpass';
    humLP.frequency.value = 380;
    humLP.Q.value = 0.8;
    humLP.connect(this.gain(0.28, out));
    const motor = this.bedTone('sawtooth', 65.4, 0.35, humLP, srcs);
    this.lfo(motor.o.frequency, 0.28, 1.4, srcs);
    this.bedTone('triangle', 130.8, 0.28, humLP, srcs);
    this.bedTone('sine', 196, 0.2, humLP, srcs);
    this.bedTone('sine', 261.6, 0.14, humLP, srcs);
    const spokes = this.bedNoise('bandpass', 160, 1.5, 0.08, out, srcs);
    this.lfo(spokes.g.gain, 0.45, 0.035, srcs);
    for (const s of srcs) this.track(s);
    this.ferrisLoop = { out, lp, pan, dry, send, srcs, seen: now, x, y, z, local };
    this.ferrisCreakT = 0.4;
  }
  private ferrisOff(now: number): void {
    const f = this.ferrisLoop;
    this.ferrisLoop = null;
    if (!f) return;
    f.out.gain.cancelScheduledValues(now);
    f.out.gain.setValueAtTime(f.out.gain.value, now);
    f.out.gain.setTargetAtTime(0, now, 0.35);
    for (const s of f.srcs) {
      try {
        s.stop(now + 1.5);
      } catch {
        /* already stopped */
      }
    }
  }

  private quietDroneOn(): void {
    if (!this.ctx || this.quietDrone) return;
    const c = this.ctx,
      now = c.currentTime,
      srcs: AudioScheduledSourceNode[] = [];
    const out = this.gain(0, this.score);
    out.gain.setTargetAtTime(0.08, now, 0.3);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 200;
    lp.Q.value = 1.2;
    lp.connect(out);
    const pulseG = this.gain(0.55, lp);
    const pulse = c.createOscillator();
    pulse.frequency.value = 1.3;
    pulse.connect(this.gain(0.35)).connect(pulseG.gain);
    pulse.start();
    srcs.push(pulse);
    this.bedTone('sine', 55, 0.55, pulseG, srcs);
    this.bedTone('triangle', 110, 0.22, pulseG, srcs);
    this.bedTone('sine', 58.3, 0.32, pulseG, srcs);
    const shimmer = this.gain(0, out);
    const sh = this.bedTone('triangle', 880, 0.03, shimmer, srcs);
    this.lfo(sh.o.frequency, 4.2, 12, srcs);
    for (const s of srcs) this.track(s);
    this.quietDrone = { out, lp, pulse, shimmer, srcs };
  }
  private quietDroneOff(tc = 0.2): void {
    const q = this.quietDrone,
      c = this.ctx;
    this.quietDrone = null;
    if (!q || !c) return;
    const t = c.currentTime;
    q.out.gain.cancelScheduledValues(t);
    q.out.gain.setValueAtTime(q.out.gain.value, t);
    q.out.gain.setTargetAtTime(0, t, tc);
    for (const s of q.srcs) {
      try {
        s.stop(t + 1.0);
      } catch {
        /* already stopped */
      }
    }
  }

  private ch6Tick(dt: number, l: Listener): void {
    const now = this.ctx!.currentTime;
    // Active Wind-Up Ducks: waddle ticks and rhythmic quacks (faster & higher in the last 1.5 s).
    for (const [id, d] of this.ducksLive) {
      if (now - d.seen > 0.6) {
        this.ducksGone.push({ x: d.x, z: d.z, at: now });
        this.ducksLive.delete(id);
        continue;
      }
      const age = now - d.start;
      const hurry = age > DUCK.time - 1.5;
      if ((d.tickT -= dt) <= 0) {
        d.tickT = hurry ? 0.14 : 0.22;
        const withQuack = hurry || d.step % 2 === 0;
        d.step++;
        this.srcY = d.y;
        this.duckQuack(d.x, d.z, hurry, withQuack);
      }
    }
    // `quiet` stealth trip transition & tension drone.
    const quietActive = l.quiet !== undefined && fin(l.quiet) && !l.dead;
    if (quietActive && l.quietTripped && !this.quietWasTripped) this.quietTrip();
    this.quietWasTripped = !!l.quietTripped;
    if (quietActive && !l.quietTripped) {
      if (!this.quietDrone) this.quietDroneOn();
    } else if (this.quietDrone) {
      this.quietDroneOff(0.18);
    }
    // Dream Wheel Ferris creak & carnival hum fallback if driven via Listener (`ride` / `riding`) or `ride()`.
    const rideRunning =
      !l.dead && ((l.ride !== undefined && fin(l.ride)) || !!l.riding || this.rideOn);
    if (rideRunning && !this.ferrisLoop) {
      const rp = this.ridePos;
      if (rp) this.ferrisOn(rp.x, rp.y, rp.z, false);
      else this.ferrisOn(l.x, l.y ?? 0, l.z, true);
    }
    if (this.ferrisLoop) {
      if (rideRunning) this.ferrisLoop.seen = now;
      if ((this.ferrisCreakT -= dt) <= 0) {
        this.ferrisCreakT = rnd(1.8, 3.2);
        const f = this.ferrisLoop;
        if (this.voices < MAX_VOICES * 0.8) {
          this.srcY = f.y;
          this.emit(f.local ? null : [f.x, f.z], { reach: 2.8, wet: 0.4, jit: 0.08 }, () =>
            this.creak(rnd(26, 36), rnd(18, 24), rnd(580, 920), 0.13, 0.08, rnd(0.45, 0.85)),
          );
        }
      }
    }
  }

  private ch6Tick10Hz(now: number, l: Listener): void {
    const k = (p: AudioParam, v: number, tc: number) => {
      if (fin(v)) p.setTargetAtTime(v, now, tc);
    };
    // Splash Cannon jet loops: update 3D panning/attenuation or fade out when firing stops.
    for (const [key, j] of this.splashJets) {
      if (now - j.seen > 0.22) {
        this.splashJetOff(key, j, now);
        continue;
      }
      if (j.local) continue;
      const dx = j.x - l.x,
        dz = j.z - l.z,
        dy = j.y === null ? 0 : j.y - (l.y ?? 0),
        d = Math.hypot(dx, dy, dz);
      if (!fin(d)) continue;
      const a = this.att(d / 1.8);
      let cut = Math.max(1000, 16000 * Math.exp(-d / 30)),
        dry = a * 0.42,
        pan = 0;
      if (d > 0.5) {
        const ux = dx / d,
          uz = dz / d,
          front = ux * l.fx + uz * l.fz;
        if (front < 0) cut *= 1 + 0.4 * front;
        pan = (ux * -l.fz + uz * l.fx) * 0.85 * Math.min(1, d / 3);
      }
      if (d > 2 && this.occluded?.(j.x, j.z, j.y)) {
        cut = Math.min(cut, 650);
        dry *= 0.5;
      }
      k(j.lp.frequency, cut, 0.08);
      k(j.pan.pan, fin(pan) ? pan : 0, 0.08);
      k(j.dry.gain, dry, 0.08);
      k(j.send.gain, Math.sqrt(a) * 0.24, 0.15);
    }
    // `quiet` stealth tension drone scaling with noise 0..1.
    if (this.quietDrone && l.quiet !== undefined && fin(l.quiet)) {
      const n = Math.max(0, Math.min(1, l.quiet));
      k(this.quietDrone.out.gain, 0.04 + n * 0.1, 0.15);
      k(this.quietDrone.lp.frequency, 180 + n * 580, 0.15);
      k(this.quietDrone.pulse.frequency, 1.2 + n * 2.6, 0.2);
      k(this.quietDrone.shimmer.gain, n > 0.6 ? (n - 0.6) * 2.5 : 0, 0.2);
    }
    // Ferris loop positioning & timeout.
    const f = this.ferrisLoop;
    if (f) {
      if (now - f.seen > 0.6 && !this.rideOn && l.ride === undefined && !l.riding) {
        this.ferrisOff(now);
      } else if (!f.local) {
        const dx = f.x - l.x,
          dz = f.z - l.z,
          dy = f.y === null ? 0 : f.y - (l.y ?? 0),
          d = Math.hypot(dx, dy, dz);
        if (fin(d)) {
          const a = this.att(d / 2.6);
          let cut = Math.max(900, 14000 * Math.exp(-d / 36)),
            dry = a * 0.24,
            pan = 0;
          if (d > 0.5) {
            const ux = dx / d,
              uz = dz / d,
              front = ux * l.fx + uz * l.fz;
            if (front < 0) cut *= 1 + 0.4 * front;
            pan = (ux * -l.fz + uz * l.fx) * 0.85 * Math.min(1, d / 3);
          }
          k(f.lp.frequency, cut, 0.2);
          k(f.pan.pan, fin(pan) ? pan : 0, 0.15);
          k(f.dry.gain, dry, 0.2);
          k(f.send.gain, Math.sqrt(a) * 0.12, 0.3);
        }
      }
    }
  }
  /** You looked into (on) or out of a scope: cheek to the stock (or away), the eyepiece ring's two ticks, a held breath going in. */
  scope(on: boolean): void {
    this.emit(null, { jit: 0.04 }, () => {
      this.hiss('bandpass', on ? 700 : 1400, on ? 1400 : 700, 1, 0.07, 0.015, 0.09);
      this.tone(
        'triangle',
        on ? 2900 : 2500,
        on ? 2800 : 2400,
        0.035,
        0.001,
        0.015,
        on ? 0.07 : 0.03,
      );
      this.tone(
        'triangle',
        on ? 3300 : 2200,
        on ? 3200 : 2100,
        0.03,
        0.001,
        0.015,
        on ? 0.11 : 0.06,
      );
      if (on) this.hiss('lowpass', 500, 300, 0.7, 0.05, 0.08, 0.2, 0.05);
    });
  }
  /**
   * Something has your ankle (on: an Under-Bed's grab took hold): the yank, fuzzy fingers squeezing, your "hup?!", and
   * then, until you are free, a tug every 0.7 s (`update`). Off: your foot pops free and a "hah" of relief.
   */
  rooted(on: boolean): void {
    if (!this.ctx) return;
    if (on) {
      this.rootUntil = this.ctx.currentTime + UNDERBED.holdMax + 3;
      this.rootT = 0.7;
      this.rootN = 0;
      this.rootAt = this.ctx.currentTime;
      this.emit(null, { jit: 0.05 }, () => {
        this.tone('sine', 150, 55, 0.5, 0.003, 0.2);
        this.hiss('lowpass', 900, 200, 0.7, 0.3, 0.004, 0.15);
        this.hiss('bandpass', 1200, 600, 2, 0.12, 0.01, 0.12, 0.02);
        this.vocal(rnd(380, 440), rnd(520, 580), 650 * 1.2, 1080 * 1.2, 0.22, 0.01, 0.14, 0.05);
      });
      return;
    }
    this.rootUntil = 0;
    let g: GainNode | null = null;
    this.emit(null, { jit: 0.05 }, () => {
      g = this.gated(() => {
        this.tone('sine', 260, 620, 0.2, 0.003, 0.06);
        this.hiss('bandpass', 700, 2200, 1, 0.18, 0.01, 0.08);
        this.hiss('bandpass', 1000, 700, 1.5, 0.1, 0.02, 0.25, 0.12);
      });
    });
    this.relief = { g, t: this.ctx.currentTime };
  }

  /** Feathers drifting down for about `sec` s: soft high rustle and tiny scattered ticks. Call inside an emit. */
  private feathersBody(sec: number): void {
    this.wind('highpass', 5000, 3500, 0.6, 0.05, 0.05, sec * 0.3, sec * 0.6);
    for (let i = 0; i < 6; i++)
      this.hiss('bandpass', rnd(3500, 6000), 3000, 2, 0.04, 0.005, 0.03, rnd(0.05, sec));
  }
  /**
   * A shot landed in a Pillow Pile: a soft pomf and a puff of feathers (throttled to ~8 a second). `hot` (fire or
   * blast): a brighter, tighter pomf with a few dry crackles of singed feathers scattered over a quarter second.
   */
  feathers(x: number, z: number, hot = false): void {
    if (!this.every(hot ? 'feathersHot' : 'feathers', 0.12)) {
      this.srcY = null;
      return;
    }
    this.emit([x, z], { reach: 1, wet: 0.2, jit: 0.15 }, () => {
      this.hiss('lowpass', hot ? 1400 : 600, 180, 0.7, 0.14, 0.003, hot ? 0.05 : 0.06);
      this.tone('sine', 150, 90, 0.08, 0.003, 0.05);
      this.wind('highpass', hot ? 6500 : 5000, 3800, 0.6, 0.04, 0.02, 0.05, 0.3);
      if (hot)
        for (let i = 0; i < 5; i++)
          this.hiss(
            'highpass',
            rnd(2500, 4500),
            1800,
            1,
            0.06,
            0.001,
            rnd(0.008, 0.02),
            rnd(0.02, 0.25),
          );
    });
  }

  /**
   * You were knocked flat: a heavy thump, the wind knocked out of you ("hhuh"), then a little ring of cartoon
   * birdies over your head. Different from going down (that falling sawtooth line).
   */
  knockdown(): void {
    this.emit(null, { jit: 0.05 }, () => {
      this.tone('sine', 110, 40, 0.7, 0.003, 0.25);
      this.hiss('lowpass', 900, 120, 0.6, 0.5, 0.003, 0.2);
      this.vocal(300, 200, 560 * 1.2, 1450 * 1.2, 0.25, 0.01, 0.15, 0.03);
    });
    this.flat(() => {
      for (let i = 0; i < 4; i++)
        this.tone(
          'sine',
          i % 2 ? 3100 : 2600,
          i % 2 ? 3300 : 2800,
          0.05,
          0.005,
          0.07,
          0.35 + i * 0.18,
        );
    });
  }
  /** A sheet landed over you (on): a cloth "flump" and a rustle, and the world goes dull. Off: a quick "fwip" as it is pulled away. */
  sheet(on: boolean): void {
    if (!this.ctx) return;
    this.sheetUntil = on ? this.ctx.currentTime + 6 : 0;
    this.emit(null, { jit: 0.06 }, () => {
      if (on) {
        this.hiss('lowpass', 1400, 300, 0.7, 0.35, 0.02, 0.2);
        this.hiss('bandpass', 2500, 1200, 1, 0.1, 0.03, 0.25, 0.05);
      } else {
        this.hiss('bandpass', 800, 3500, 1.2, 0.3, 0.02, 0.1);
        this.hiss('highpass', 4000, 6000, 0.6, 0.06, 0.01, 0.12, 0.04);
      }
    });
  }
  /**
   * A kill-feed feat (constants.ts FEAT): a small stinger in your ear, full size when it was yours, half when a
   * teammate's. Deadstop: "bonk-ding!". Skeet: a clay pigeon shattering and a quick rising arpeggio. Leveled: a
   * bowling strike, wooden clatter under a bright major chord. Crown: a little three-note fanfare.
   */
  feat(kind: number, mine: boolean): void {
    const k = mine ? 1 : 0.5;
    this.flat(() => {
      switch (kind) {
        case FEAT.DEADSTOP:
          this.tone('triangle', 330, 220, 0.15 * k, 0.002, 0.06);
          this.tone('sine', 160, 90, 0.12 * k, 0.002, 0.06);
          this.tone('square', 784, 784, 0.08 * k, 0.003, 0.08, 0.06);
          this.tone('square', 1175, 1175, 0.09 * k, 0.003, 0.2, 0.13);
          break;
        case FEAT.SKEET:
          this.hiss('highpass', 3000, 6000, 0.6, 0.14 * k, 0.001, 0.08);
          for (let i = 0; i < 4; i++)
            this.tone('triangle', rnd(2500, 4500), 2200, 0.03 * k, 0.001, 0.04, 0.02 + i * 0.03);
          [1047, 1319, 1568].forEach((f, i) =>
            this.tone('square', f, f, 0.08 * k, 0.003, 0.08, 0.06 + i * 0.05),
          );
          this.tone('sine', 3136, 3136, 0.05 * k, 0.003, 0.3, 0.21);
          break;
        case FEAT.LEVELED:
          this.tone('sine', 150, 70, 0.2 * k, 0.002, 0.12);
          for (let i = 0; i < 5; i++)
            this.tone(
              'triangle',
              rnd(380, 720),
              300,
              0.06 * k,
              0.001,
              0.05,
              0.03 + i * rnd(0.02, 0.05),
            );
          for (const f of [523, 659, 784]) this.tone('triangle', f, f, 0.08 * k, 0.004, 0.35, 0.14);
          break;
        case FEAT.CROWN:
          this.tone('square', 523, 523, 0.09 * k, 0.003, 0.08);
          this.tone('square', 659, 659, 0.09 * k, 0.003, 0.08, 0.1);
          this.tone('triangle', 1047, 1047, 0.13 * k, 0.004, 0.45, 0.2);
          this.tone('triangle', 1568, 1568, 0.05 * k, 0.004, 0.4, 0.2);
          this.tone('sine', 3136, 3136, 0.04 * k, 0.003, 0.3, 0.3);
          break;
      }
    });
  }
  /**
   * A Brute rips up debris to throw at (x, z) (about 1.2 s before it flies): a long strained growl rising as it lifts,
   * concrete tearing and grinding, then a big "HUP" on the throw. Longer and more sustained than the Charger's snort.
   */
  heave(x: number, z: number): void {
    this.emit([x, z], { reach: 2.2, wet: 0.4, prio: true, jit: 0.04 }, () => {
      this.growl(52, 78, 0.5, 0.6, 0.55);
      this.vocal(46, 62, 315, 560, 0.55, 0.45, 0.6);
      this.pops(0.28, 300, 0.9);
      this.hiss('lowpass', 800, 200, 0.6, 0.35, 0.3, 0.6);
      this.vocal(72, 50, 650, 1080, 0.6, 0.02, 0.25, 1.0);
    });
  }
  /** Debris in the air towards (x, z), landing in `flight` s: a falling cartoon-bomb whistle that grows as it comes, and a tumbling whoosh. */
  debris(x: number, z: number, flight: number): void {
    const f = fin(flight) ? Math.max(0.3, flight) : 1;
    this.emit([x, z], { reach: 2.2, wet: 0.3, prio: true, occlude: false, jit: 0.03 }, () => {
      this.tone('sine', 1900, 650, 0.12, f * 0.9, Math.max(0.05, f * 0.1));
      this.wind('bandpass', 500, 900, 1, 0.12, f * 0.8, 0, f * 0.2, 0, 6, 0.4);
    });
  }
  /** Debris landed at (x, z): a heavy thud, rubble scattering and a metal clank. */
  crash(x: number, z: number): void {
    const d = Math.hypot(x - this.lis.x, z - this.lis.z);
    this.emit([x, z], { reach: 2.2, wet: 0.5, prio: true, jit: 0.05 }, () => {
      this.tone('sine', 80, 28, 0.9, 0.003, 0.45);
      this.hiss('lowpass', 1600, 80, 0.5, 0.7, 0.003, 0.4);
      for (let i = 0; i < 6; i++)
        this.hiss(
          'bandpass',
          rnd(800, 2500),
          500,
          1.5,
          0.12,
          0.002,
          rnd(0.03, 0.07),
          rnd(0.05, 0.5),
        );
      this.ping(rnd(500, 800), 0.12, 0.4, 0.03);
    });
    this.dip(0.45, 0.35);
    this.shellshock(d, 3.5);
  }
  /** You are being dragged towards a Snacker's mouth for `secs`: wind rushing past your ears, fluttering. */
  pulled(secs: number): void {
    // The Snorer's gust is sent as pulls refreshed every 0.2 s (a pull toward a point down the tube is a push): its own
    // gale cue is the sound. If you stepped into the gust after it began, you get that cue for the rest of it, once.
    const now = this.ctx?.currentTime ?? 0;
    if (now < this.gustEnd) {
      if (now >= this.gustUntil && !this.lis.dead) {
        const s = this.snor,
          dx = s.x - this.lis.x,
          dz = s.z - this.lis.z,
          d = Math.hypot(dx, dz) || 1;
        this.gustOn(0.6, 0, Math.max(0.3, this.gustEnd - now), dx / d, dz / d);
      }
      return;
    }
    if (!this.every('pull', 0.6)) return;
    const s = fin(secs) ? Math.min(3, Math.max(0.3, secs)) : 1;
    this.emit(null, { jit: 0.05 }, () => {
      this.wind('bandpass', 600, 1400, 0.7, 0.28, 0.1, Math.max(0, s - 0.35), 0.25, 0, 9, 0.4);
      this.wind('highpass', 3000, 4500, 0.6, 0.06, 0.1, Math.max(0, s - 0.35), 0.25);
    });
  }

  // ------------------------------------------------------------------ radio
  /**
   * A radio line comes in (call as its subtitle appears; `sec` is how long it shows). A PTT click and a
   * burst of open-squelch static, then, until `radioEnd`, a bed of band-limited hiss and crackle whose
   * level wobbles like a weak carrier, with a faint formant murmur in syllables to suggest talking.
   * If a line is already up it unkeys first, so back-and-forth chatter sounds like two handsets.
   * Plays on the UI bus (in your ear: not occluded or muffled) and dips the ambience a little.
   */
  radioLine(voice: RadioVoice, sec: number): void {
    if (!this.ctx) return;
    if (!fin(sec) || sec <= 0) {
      this.flag(`radioLine sec ${sec}`);
      sec = 2;
    }
    sec = Math.min(sec, 30);
    const handover = this.line !== null;
    if (handover) this.radioEnd();
    const c = this.ctx,
      v = RADIO[voice],
      now = c.currentTime,
      w0 = handover ? rnd(0.18, 0.3) : 0.02,
      t0 = now + w0,
      end = t0 + sec;
    const srcs: AudioScheduledSourceNode[] = [];
    this.flat(() => {
      this.tone('square', rnd(2200, 2800), 1700, 0.07, 0.001, 0.012, w0);
      this.hiss(
        'bandpass',
        rnd(1800, 2600),
        rnd(1100, 1500),
        1.2,
        0.15,
        0.003,
        rnd(0.07, 0.15),
        w0 + 0.005,
      );
      this.hiss('highpass', 4000, 2500, 0.7, 0.06, 0.002, 0.05, w0 + 0.005);
    }, this.radio);
    const out = this.gain(0, this.radio);
    out.gain.setValueAtTime(0, now);
    out.gain.setTargetAtTime(1, t0 + 0.05, 0.05);
    // The carrier breathes: AM wobble, much slower and deeper for the Voice.
    const am = this.gain(1 - v.am * 0.5, out);
    this.lfo(am.gain, voice === 'voice' ? rnd(0.5, 0.9) : rnd(3.5, 8), v.am * 0.5, srcs);
    const hiss = this.bedNoise('bandpass', rnd(1500, 2300), rnd(1.2, 2), v.hiss, am, srcs);
    if (voice === 'voice') {
      this.lfo(hiss.f.frequency, rnd(0.2, 0.4), 500, srcs);
      this.lfo(am.gain, 6.5, 0.08, srcs);
    }
    const cs = c.createBufferSource(),
      chp = c.createBiquadFilter();
    cs.buffer = this.crackle;
    cs.loop = true;
    cs.playbackRate.value = rnd(0.7, 1.3);
    chp.type = 'highpass';
    chp.frequency.value = rnd(900, 1600);
    cs.connect(chp).connect(this.gain(v.crack, am));
    cs.start(t0, Math.random() * 2);
    srcs.push(cs);

    // Garbled voice: a buzz through two moving vowel formants, squeezed into the 350-2700 Hz radio band,
    // gated in syllables and words. The Voice gets a detuned second throat, vibrato and a pitch drift.
    const fa = c.createBiquadFilter(),
      fb = c.createBiquadFilter(),
      hp = c.createBiquadFilter(),
      lp = c.createBiquadFilter(),
      syl = this.gain(0, am);
    fa.type = 'bandpass';
    fa.Q.value = 4;
    fb.type = 'bandpass';
    fb.Q.value = 6;
    hp.type = 'highpass';
    hp.frequency.value = 350;
    lp.type = 'lowpass';
    lp.frequency.value = 2700;
    const mk = this.gain(1.6, hp);
    fa.connect(mk);
    fb.connect(mk);
    hp.connect(lp).connect(syl);
    const throats: OscillatorNode[] = [];
    for (let i = 0, n = voice === 'voice' ? 2 : 1; i < n; i++) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = v.f0;
      o.detune.value = i * rnd(18, 30);
      o.connect(fa);
      o.connect(fb);
      o.start(t0);
      srcs.push(o);
      throats.push(o);
      if (voice === 'voice') {
        this.lfo(o.frequency, rnd(4.5, 5.5), v.f0 * 0.05, srcs);
        this.lfo(o.frequency, rnd(0.2, 0.35), v.f0 * 0.07, srcs);
      }
    }
    const f0 = v.f0 * rnd(0.92, 1.08),
      soft = voice === 'voice' ? 0.04 : 0.012;
    let s = t0 + rnd(0.15, 0.3),
      inWord = 0;
    while (s < end - 0.3) {
      const len = rnd(v.syl[0], v.syl[1]),
        [a, b] = pick(VOWELS),
        last = Math.random() < 0.3 || inWord > 3;
      const p = f0 * rnd(0.9, 1.12) * (last ? 0.88 : 1);
      for (const o of throats) o.frequency.setTargetAtTime(p, s, 0.02);
      fa.frequency.setTargetAtTime(a, s, 0.015);
      fb.frequency.setTargetAtTime(b, s, 0.015);
      syl.gain.setTargetAtTime(v.mur * rnd(0.5, 1), s, soft);
      syl.gain.setTargetAtTime(0, s + len * 0.7, 0.03);
      s += len;
      inWord++;
      if (last) {
        inWord = 0;
        s += Math.random() < 0.1 ? rnd(0.3, 0.5) : rnd(0.06, 0.2);
      }
    }
    syl.gain.setTargetAtTime(0, end - 0.3, 0.03);
    // Safety: never outlive the line by long, even if the HUD stalls.
    for (const src of srcs) src.stop(end + 1.5);
    for (const src of srcs) this.track(src);
    this.line = { out, srcs, voice };
    const g = this.talk.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.setTargetAtTime(0.7, now, 0.15);
  }

  /**
   * The line is over: unkey. `tail` plays the sign-off (Dot: a two-tone roger beep; the squad: a click and a
   * "kssh"; the Voice: a long tail with a falling, beating whistle). `false` cuts it dead (queue cleared).
   */
  radioEnd(tail = true): void {
    const l = this.line;
    if (!l || !this.ctx) return;
    this.line = null;
    const t = this.ctx.currentTime,
      g = l.out.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.setTargetAtTime(0, t, tail ? 0.015 : 0.01);
    for (const s of l.srcs) {
      try {
        s.stop(t + 0.15);
      } catch {
        /* already stopped */
      }
    }
    const tg = this.talk.gain;
    tg.cancelScheduledValues(t);
    tg.setValueAtTime(tg.value, t);
    tg.setTargetAtTime(1, t + (tail ? 0.3 : 0), 0.4);
    if (!tail) return;
    this.flat(() => {
      switch (l.voice) {
        case 'dot': {
          const j = rnd(0.97, 1.03);
          this.tone('triangle', 1200 * j, 1200 * j, 0.09, 0.002, 0.06);
          this.tone('triangle', 900 * j, 900 * j, 0.09, 0.002, 0.08, 0.075);
          this.hiss('bandpass', 2400, 1300, 1.2, 0.12, 0.002, rnd(0.1, 0.16), 0.17);
          break;
        }
        case 'team':
          this.tone('square', 1900, 1500, 0.05, 0.001, 0.01);
          this.hiss('bandpass', rnd(2200, 2800), 1200, 1.1, 0.14, 0.002, rnd(0.12, 0.22), 0.01);
          break;
        case 'voice':
          this.hiss('lowpass', 3000, 600, 0.8, 0.12, 0.004, rnd(0.3, 0.45));
          this.tone('sine', 1100, 700, 0.035, 0.02, 0.55, 0.05);
          this.tone('sine', 1132, 688, 0.035, 0.02, 0.55, 0.05);
          break;
      }
    }, this.radio);
  }

  /** A radio set sitting in the level, crackling to itself. Returns seconds until its next burst. */
  radioProp(x: number, z: number): number {
    this.emit([x, z], { reach: 0.7, wet: 0.2, jit: 0.1 }, () => {
      const len = rnd(0.15, 0.5);
      this.hiss('bandpass', rnd(1500, 2500), rnd(1100, 1800), 1.8, rnd(0.07, 0.12), 0.01, len);
      this.pops(rnd(0.08, 0.14), 1200, len + rnd(0.1, 0.4));
      // Now and then a ghost of a voice, or a heterodyne whistle drifting.
      if (Math.random() < 0.3) {
        const [a, b] = pick(VOWELS);
        this.vocal(rnd(190, 260), rnd(170, 230), a, b, 0.05, 0.02, rnd(0.12, 0.2), len * 0.4);
      }
      if (Math.random() < 0.2) {
        const f = rnd(1800, 2600);
        this.tone('sine', f, f * rnd(0.96, 1.04), 0.012, 0.15, rnd(0.6, 1.1));
      }
    });
    return rnd(1.2, 3.2);
  }
}
