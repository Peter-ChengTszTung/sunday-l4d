/** Procedural outdoor and room tone. One stereo noise field per unlocked
 * context, independently clocked bands and a few placed acoustic events.
 * All fields fade before the first stateful bus shared between scenes. */
import { type ListenerPose } from './acoustics';
import { type Texture, type Landmarks, areaAir } from './scenery';
import { randomStream } from './random';
import { clip } from './pcm';
type Filter = 'lowpass' | 'bandpass' | 'highpass';
type Route = 'outdoor' | 'indoor' | 'tunnel';
type Layer = readonly [Route, Filter, number, number, number, number, number];
// Type, centre frequency, Q, gain, wander, rate of change
const outdoor: Route = 'outdoor',
  inside: Route = 'indoor',
  tube: Route = 'tunnel';
const lo: Filter = 'lowpass',
  band: Filter = 'bandpass',
  hi: Filter = 'highpass';
const layers: Layer[][] = [
  // Rain in the city and the softer taps carried through a roof
  [
    [outdoor, hi, 2317, 0.571, 0.031, 0.33, 0.2],
    [outdoor, band, 3901, 0.726, 0.044, 0.41, 0.35],
    [inside, band, 519, 1.042, 0.119, 0.14, 0.48],
    [inside, band, 1854, 1.301, 0.022, 0.449, 0.43],
  ],
  // Air conditioning, loose stairwell grille and high ballast
  [
    [inside, band, 173, 3.81, 0.217, 0.18, 0.25],
    [inside, band, 812, 2.14, 0.069, 0.13, 0.53],
    [inside, band, 2790, 9.94, 0.028, 0.45, 0.38],
    [outdoor, band, 851, 0.86, 0.044, 0.31, 0.53],
  ],
  // Roll of the rail yard, water and hard wind in cables
  [
    [outdoor, lo, 452, 0.493, 0.126, 0.32, 0.44],
    [outdoor, band, 1542, 2.1, 0.054, 0.47, 0.212],
    [outdoor, band, 797, 8.67, 0.096, 0.33, 0.271],
    [inside, band, 316, 1.352, 0.127, 0.36, 0.32],
  ],
  // Pre-dawn insects and trees in the schoolyard
  [
    [outdoor, band, 4354, 15.8, 0.047, 0.78, 0.544],
    [outdoor, band, 1775, 1, 0.028, 0.46, 0.37],
    [inside, band, 164, 2.77, 0.088, 0.37, 0.79],
    [inside, band, 1871, 2.418, 0.023, 0.41, 0.57],
  ],
  // Traffic at a standstill, then ventilation and low tyre wash
  [
    [outdoor, hi, 3784, 0.56, 0.012, 0.65, 0.28],
    [outdoor, band, 110, 3.82, 0.239, 0.19, 0.46],
    [tube, lo, 477, 0.796, 0.219, 0.296, 0.45],
    [tube, band, 1261, 2.752, 0.081, 0.36, 0.41],
    [tube, band, 105, 4.11, 0.197, 0.21, 0.39],
  ],
  // Salt air around the convoy
  [
    [outdoor, band, 439, 0.612, 0.084, 0.53, 0.19],
    [outdoor, band, 1987, 0.74, 0.043, 0.57, 0.173],
    [outdoor, hi, 3767, 0.832, 0.0074, 0.418, 0.38],
    [inside, band, 711, 1.459, 0.053, 0.41, 0.39],
  ],
  // Boardwalk surf and the aquarium's life support
  [
    [outdoor, lo, 656, 0.754, 0.102, 0.59, 0.234],
    [outdoor, band, 2931, 0.81, 0.041, 0.59, 0.223],
    [inside, band, 127, 0.924, 0.195, 0.22, 0.319],
    [inside, band, 615, 1.309, 0.088, 0.28, 0.29],
  ],
  // Fog, water at the foot of the pier and the wind in an empty pavilion
  [
    [outdoor, band, 277, 0.675, 0.143, 0.317, 0.26],
    [outdoor, band, 678, 1.809, 0.079, 0.451, 0.39],
    [outdoor, band, 917, 9.286, 0.082, 0.25, 0.26],
    [inside, band, 181, 1.42, 0.119, 0.28, 0.39],
  ],
];
const near = {
  drip: 0.139,
  shower: 0.097,
  drain: 0.111,
  leaves: 0.098,
  cover: 0.112,
  line: 0.105,
  timber: 0.131,
  steel: 0.127,
  turbine: 0.059,
  static: 0.099,
  lamp: 0.053,
  wave: 0.126,
  colony: 0.083,
  wing: 0.087,
  gull: 0.048,
  groan: 0.081,
} satisfies Record<Texture, number>;
const notes: Texture[][] = [
  ['shower', 'drip', 'line', 'shower'],
  ['lamp', 'line', 'wing', 'cover'],
  ['wave', 'line', 'steel', 'wing'],
  ['colony', 'leaves', 'colony', 'wing'],
  ['cover', 'line', 'turbine', 'steel'],
  ['wave', 'wing', 'cover', 'wave'],
  ['wave', 'wave', 'gull', 'timber'],
  ['wave', 'groan', 'cover', 'steel'],
];
const insidePalette: Texture[][] = [
  ['drip', 'shower'],
  ['turbine', 'static'],
  ['steel', 'drip'],
  ['timber', 'lamp'],
  ['turbine', 'drip'],
  ['static', 'cover'],
  ['drain', 'turbine'],
  ['timber', 'static'],
];
export interface Place {
  texture: Texture;
  x: number;
  y: number;
  z: number;
  volume: number;
  rate: number;
  kind: 'near' | 'drift';
}
export class Air {
  readonly out: GainNode;
  readonly srcs: AudioBufferSourceNode[] = [];
  readonly outdoor: GainNode;
  readonly indoor: GainNode;
  readonly tunnel: GainNode;
  private motion: ((time: number) => void)[] = [];
  private random: () => number;
  private next = 0;
  private near = 0;
  private bed = 0;
  private count = 0;
  private calls = 0;
  private start: number;
  private turn = 0;
  private place = '';
  private last = '';
  constructor(
    private scene: number,
    c: AudioContext,
    wide: AudioBuffer,
    to: AudioNode,
  ) {
    this.start = c.currentTime;
    const random = (this.random = randomStream((scene + 13) * 764931));
    const route = (dest: AudioNode, gain: number) => {
      const node = c.createGain();
      node.gain.value = gain;
      node.connect(dest);
      return node;
    };
    this.out = route(to, 0);
    this.out.gain.setTargetAtTime(1, this.start, 0.711);
    this.outdoor = route(this.out, 1);
    this.indoor = route(this.out, 0);
    this.tunnel = route(this.out, 0);
    const common: Layer[] = [
      [inside, lo, 176, 0.511, 0.093, 0.191, 0.321],
      [inside, band, 791, 1.618, 0.024, 0.479, 0.251],
      [outdoor, lo, 141, 0.535, 0.157, 0.412, 0.361],
      [outdoor, band, 471, 0.832, 0.052, 0.524, 0.299],
    ];
    const design = scene < 0 ? common.slice(0, 2) : [...common, ...layers[scene]];
    for (const [zone, type, hz, q, amplitude, spread, freq] of design) {
      const input = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        pan = c.createStereoPanner();
      input.buffer = wide;
      input.loop = true;
      const start = 0.79 + random() * 0.384;
      input.playbackRate.value = start;
      filter.type = type;
      filter.frequency.value = hz;
      filter.Q.value = q;
      const gain = route(this[zone], amplitude);
      input.connect(filter).connect(pan).connect(gain);
      input.start(c.currentTime, random() * wide.duration);
      this.srcs.push(input);
      const phase = random() * 6.28,
        skew = random() * 0.31 - 0.153;
      this.motion.push((now) => {
        const t = now - this.start;
        const x = t * freq + phase;
        const swell = 0.67 * Math.sin(x * 1.642) + 0.33 * Math.sin(0.527 * x - 1.17);
        const v = 0.448 * swell + 0.391 * Math.sin(x * 2.53) + 0.161 * (random() * 2 - 1);
        filter.frequency.setTargetAtTime(hz * (1 + v * spread * 0.767), now, 0.469);
        gain.gain.setTargetAtTime(amplitude * (1 + spread * swell), now, 0.411);
        input.playbackRate.setTargetAtTime(start * (1 + 0.174 * v), now, 0.851);
        pan.pan.setTargetAtTime(0.363 * Math.sin(x * 0.953) + skew, now, 0.517);
      });
    }
  }
  status() {
    return {
      scene: this.scene,
      zone: this.place,
      layers: this.srcs.length,
      sites: this.count,
      clouds: this.calls,
      last: this.last,
    };
  }
  tick(
    now: number,
    l: ListenerPose,
    tunnel: boolean,
    pressure: number,
    crowded: boolean,
    landmarks: Landmarks | undefined,
    send: (p: Place) => void,
  ) {
    if (now < this.next || !Number.isFinite(now + l.x + l.z + (l.y ?? 0))) return;
    this.next = now + 0.181;
    for (const move of this.motion) move(now);
    if (this.scene < 0) return;
    const r = this.random,
      y = l.y ?? 0;
    const age = now - this.start;
    const zone = (this.place = landmarks?.zone(l.x, y, l.z) ?? '');
    if (crowded || age < 0.67) return;
    const soft = 1 - 0.49 * clip(pressure);
    if (age >= this.near) {
      this.near = age + 1.51 + r() * 2.11;
      const site = landmarks?.nearest(l.x, y, l.z);
      if (site) {
        const { texture, x, y, z, drop, pitch } = site;
        this.count++;
        this.last = texture;
        send({ texture, x, y, z, volume: near[texture] * soft * drop, rate: pitch, kind: 'near' });
      }
    }
    if (age >= this.bed) {
      const room = l.indoor || tunnel;
      const dense = !room && [0, 5, 6, 7].includes(this.scene);
      this.bed = age + (dense ? 1.1 : 2.636) + r() * (dense ? 1.436 : 2.657);
      const palette = room ? insidePalette[this.scene] : notes[this.scene];
      const choose = palette[this.turn++ % palette.length];
      const texture = tunnel
        ? r() > 0.47
          ? 'drip'
          : 'turbine'
        : room && r() < 0.41 && areaAir[zone]
          ? areaAir[zone]
          : choose;
      const angle = r() * 6.283;
      const dist = room ? 2.41 + r() * 3.83 : 5.63 + r() * 5.41;
      const x = l.x + Math.sin(angle) * dist,
        z = l.z + Math.cos(angle) * dist;
      this.calls++;
      this.last = texture;
      send({
        x,
        y,
        z,
        texture,
        volume: near[texture] * soft * (room ? 0.692 : 1.03),
        rate: 0.842 + 0.293 * r(),
        kind: 'drift',
      });
    }
  }
}

export const sceneEvents = [
  ['siren', 'rain', 'distant', 'rain', 'door', 'cry'],
  ['light', 'warning', 'door', 'metal', 'cry', 'radio'],
  ['docks', 'freight', 'steel', 'cable', 'distant', 'sea'],
  ['tap', 'wing', 'wind', 'door', 'chime', 'cry'],
  ['engine', 'wing', 'door', 'distant', 'radio', 'cable'],
  ['gull', 'sea', 'wind', 'docks', 'engine', 'door'],
  ['sea', 'chime', 'gull', 'wind', 'wing', 'radio'],
  ['docks', 'chime', 'sea', 'cable', 'cry', 'steel'],
] as const;
