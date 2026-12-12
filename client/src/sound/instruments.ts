/** Original performance samples for the Realistic score. Pitch reference
 * A at 55 / 110 / 220 Hz. Structural resonances are independent of pitch. */
import { Band, type Recipe, type Take, rate, tau, clip } from './pcm';
const { exp, sin, min, sqrt, floor } = Math;

/** Small fractional-delay string with transverse losses. A pick excites
 * both sides of the string with opposite polarities. The bow sustains
 * with noise and a soft speed-dependent friction nonlinearity. */
function string(t: Take, hertz: number, amount: number, stroke: 'pick' | 'bow' | 'mute', off = 0) {
  const n = t.pcm.length,
    offset = Math.round(off * rate);
  const bowed = stroke === 'bow',
    short = stroke === 'mute';
  const soft = short ? 0.478 : bowed ? 0.274 : 0.339;
  const period = rate / hertz - soft,
    whole = floor(period),
    portion = period - whole;
  const line = new Float32Array(whole + 1);
  const life = bowed ? 0.979 : exp(-6.91 / ((short ? 0.79 : 3.15) * hertz));
  const k = Math.round(t.range(0.147, 0.253) * whole);
  const rand = t.random;
  const wood = new Band().set(128, 3.4),
    body = new Band().set(258, 3.3),
    bridge = new Band().set(762, 2.65),
    table = new Band().set(1462, 2.38);
  const shake = t.range(3.473, 5.341),
    phase = t.range(0, tau);
  const limit = bowed ? n * 0.815 : whole;
  let head = 0,
    before = 0,
    last = 0,
    smoothed = 0,
    attack = 0,
    tremor = 0,
    angle = 0,
    speedRatio = 1,
    rub = 0;
  for (let i = 0; i + offset < n; i++) {
    if ((i & 31) === 0) {
      const sec = i / rate;
      const vibr = sin(phase + tau * shake * sec + 0.51 * sin(sec * 5.41));
      tremor = bowed ? 0.54 + 0.45 * vibr : 0;
      speedRatio = 1 + 0.0059 * vibr + 0.0017 * sin(sec * 9.545 + phase);
      attack = bowed ? min(1, sec / 0.818) ** 1.37 * clip((t.seconds - sec) / 1.617) ** 0.832 : 0;
      rub = attack * (0.81 + 0.169 * sin(4.163 * sec + 0.36 * vibr) + 0.05 * vibr);
    }
    const a = line[head];
    const b = line[head === whole ? 0 : head + 1];
    const r = portion * a + (1 - portion) * b;
    const stiffness = soft + 0.51 * soft * tremor;
    const filtered = (1 - stiffness) * r + stiffness * before;
    before = r;
    let force = 0;
    if (i < limit) {
      const grain = rand() + rand() - 1;
      smoothed += (grain - smoothed) * (short ? 0.26 : bowed ? 0.29 : 0.457);
      if (bowed) {
        // Longer stick, much shorter slip. Change the contact point as
        // the bow crosses the string, changing its harmonic fingerprint.
        angle += (speedRatio * hertz) / rate;
        if (angle >= 1) angle -= 1;
        const turn = 0.074 + 0.061 * tremor;
        const bend = angle < turn ? angle / turn : 1 - (angle - turn) / (1 - turn);
        const speed = 0.284 * (bend - 0.5) + smoothed * 0.112;
        const slip = speed - filtered;
        force = rub * ((0.287 * slip) / (1 + 14 * slip * slip) + 0.026 * smoothed);
      } else {
        const pulse = i < k ? i / k : 1 - (i - k) / (whole - k);
        force = (pulse - 0.5) * 1.133 + 0.367 * smoothed;
      }
    }
    const v = filtered * life + force;
    line[head] = v;
    if (++head > whole) head = 0;
    const diff = v - last;
    last = v;
    const core =
      0.538 * v +
      0.333 * wood.tick(v) +
      0.396 * body.tick(v) +
      0.628 * bridge.tick(v) +
      0.528 * table.tick(v) +
      0.24 * diff;
    t.pcm[i + offset] += amount * core * min(1, i / 41, (n - i - offset) / 882);
  }
}
export const timbres = {
  // duration s, variants, high pass
  bow: [3.811, 2, 34],
  wire: [3.386, 2, 52],
  tine: [1.826, 2, 117],
  mute: [0.872, 3, 51],
  plate: [3.961, 2, 57],
  felt: [1.736, 2, 48],
  bass: [1.126, 3, 28],
  strike: [0.673, 3, 42],
  rasp: [0.841, 2, 171],
  swell: [2.847, 2, 35],
  heart: [0.466, 4, 34],
  pipe: [0.527, 3, 79],
  piccolo: [0.527, 3, 147],
} as const;
export type Instrument = keyof typeof timbres;

/** Body modes of a large stretched skin, including sympathetic lateral
 * modes and a short, dry contact with the beater. */
function shell(t: Take, base: number, life: number, noise: number) {
  const ratios = [1, 1.504, 2.017, 2.236, 2.837, 2.986, 3.407, 4.622, 5.597];
  for (const [i, x] of ratios.entries()) {
    const f = x * base * t.range(0.987, 1.012);
    t.ring(
      t.range(0, 0.0028),
      life / (1 + i * 0.21),
      0.74 / (1 + i * 0.71),
      f * (1.48 + 0.17 * i),
      f,
      0.002 + i * 0.0002,
      6.097,
      t.range(-1.16, 1.16),
    );
  }
  t.dust(0.001, life * 0.46, 0.476, base * 4, 0.68, 0.0015, base * 1.83);
  t.dust(0.001, 0.081, noise, 1138, 0.91, 0.0008, 683);
  t.dust(0.009, life * 0.66, 0.267, base * 2.213, 1.074, 0.036, base * 1.16);
}
export function instrument(id: Instrument): Recipe {
  const [seconds, variants, bass] = timbres[id];
  return {
    name: 'score/' + id,
    seconds,
    variants,
    bass,
    drive: 1.21,
    render(t, index) {
      switch (id) {
        case 'pipe':
        case 'piccolo': {
          // Air rises after the leather valve clicks. Unequal lengths
          // and leaky seals blur the tuning of the two ranks.
          const a = t.range(0.96, 1.04),
            f = (id === 'piccolo' ? 440 : 220) * t.range(0.9965, 1.0035);
          const jet = new Band().set(f * 4.2, 1.87);
          let phase = 0;
          for (let j = 0; j < t.pcm.length; j++) {
            const v = j / rate;
            const envelope =
              clip(v / 0.051) ** 0.66 * clip((0.483 - 0.027 * index - v) / 0.101) ** 1.4;
            const flutter = 0.00201 * sin(v * 28.1) + 0.00277 * sin(v * 19.67);
            phase +=
              (tau * f * (1 - 0.053 * exp(-v * 51) + flutter - 0.013 * (1 - envelope))) / rate;
            const reed =
              0.423 * sin(phase) +
              0.114 * sin(2 * phase + 0.3) * a +
              0.11 * sin(3 * phase + 0.5) +
              0.057 * sin(5 * phase) +
              0.026 * sin(8 * phase + 1.08);
            t.pcm[j] += envelope * (reed + 0.022 * jet.tick(t.random() - 0.5) * jet.scale());
          }
          t.dust(0.001, 0.153, 0.062, 2446, 2, 0.003, 1543);
          t.modes(0.002, 0.056, 0.059, [414, 721, 1649]);
          t.dust(0.318, 0.109, 0.027, 1269, 1, 0.002, 791);
          break;
        }
        case 'bow':
          string(t, 110, 1.719, 'bow');
          string(t, index ? 109.36 : 110.79, 1.086, 'bow', 0.122);
          t.dust(0.089, 3.372, 0.023, 2163, 1.331, 0.998, 777, 3.767);
          break;
        case 'tine': {
          // Plucked steel reed, a second slightly bent tang and the hollow
          // wood beneath it. Leave the spring and pin noises unpitched.
          for (const [i, r] of [1, 1.0037, 2.795, 5.397, 8.884, 12.86].entries()) {
            const h = 888 * r;
            t.ring(
              0.0013 * i,
              1.8 / (1 + 0.418 * i),
              0.71 / (1 + 0.576 * i),
              h * (1 + 0.0023 * i),
              h,
              0.001,
              5.49 + i * 0.51,
              t.range(0, tau),
            );
          }
          t.dust(0.002, 0.034, 0.235, 3521, 1.3, 0.00047, 1207);
          t.modes(0.002, 0.14, 0.129, [312, 653, 1115, 2284], 0.0007);
          t.dust(0.026, 0.029, 0.081, 1800, 1, 0.001, 1420);
          break;
        }
        case 'wire':
          string(t, 220, 0.609, 'pick');
          string(t, 220 + t.range(0.451, 0.908), 0.424, 'pick', 0.0026);
          t.dust(0.003, 0.088, 0.121, 639, 0.834, 0.002, 483);
          t.modes(0.002, 0.183, 0.064, [218, 631, 827, 1682, 3627]);
          break;
        case 'mute':
          string(t, 110, 0.59, 'mute');
          t.dust(0.002, 0.093, 0.18, 642, 0.913, 0.0021, 235);
          t.dust(0.039, 0.164, 0.121, 1663, 0.916, 0.041, 639);
          break;
        case 'plate': {
          const positions = [1, 1.0012, 1.5, 2.0061, 2.717, 3.015, 4.076, 4.85, 5.42, 6.197, 9.6];
          for (const [i, r] of positions.entries()) {
            const f = 220 * r * (i > 2 ? t.range(0.997, 1.003) : 1);
            t.ring(
              t.range(0, 0.0033),
              3.92 / (1 + i * 0.131),
              0.614 / (1 + i * 0.416),
              f,
              f,
              0.009,
              4.876,
              t.range(0, tau),
            );
          }
          t.dust(0.004, 0.188, 0.104, 1121, 1.325, 0.001, 878);
          break;
        }
        case 'felt':
          string(t, 220, 0.718, 'mute');
          for (let i = 1; i <= 12; i++) {
            const f = i * 220 * sqrt(1 + 0.000294 * i * i);
            t.ring(0.006, 1.733 / (1 + i * 0.08), 0.223 / i, f * 1.003, f, 0.013, 4.443);
          }
          t.dust(0.002, 0.157, 0.143, 229, 0.691, 0.004, 174);
          break;
        case 'bass':
          shell(t, 55, 1.109, 0.161);
          t.dust(0.012, 0.429, 0.181, 587, 1.339, 0.04, 227);
          break;
        case 'strike':
          shell(t, 110, 0.609, 0.474);
          t.modes(0.006, 0.217, 0.237, [641, 853, 1626, 2711, 4071]);
          t.dust(0.031, 0.277, 0.167, 5021, 0.87, 0.025, 1419, 4.19);
          break;
        case 'rasp': {
          for (let j = 0; j < 57; j++) {
            const u = t.random(),
              v = 1 - u;
            t.dust(
              0.009 + u * 0.453,
              0.044 + t.range(0, 0.117),
              t.range(0.029, 0.262) * v,
              1456 + t.range(0, 3535),
              1.236,
              0.004,
              6353,
            );
          }
          t.dust(0.021, 0.563, 0.207, 1534, 0.95, 0.131, 3175);
          t.dust(0.013, 0.742, 0.184, 394, 0.954, 0.079, 156);
          break;
        }
        case 'swell': {
          // Sympathetic beating in a very low, stressed plate.
          const f = [
            55, 55.31, 82.48, 109.21, 110.61, 119.47, 164.98, 219.24, 335.18, 437.21, 728.46,
          ];
          for (let i = 0; i < f.length; i++) {
            const hz = f[i];
            t.ring(
              0.01,
              2.81,
              0.538 / (1 + 0.416 * i),
              hz * t.range(0.93, 1.117),
              hz,
              t.range(0.46, 1.57),
              4.538,
              t.range(0, tau),
            );
          }
          t.dust(0.004, 2.832, 0.261, 113, 1.314, 1.089, 329, 3.77);
          t.dust(0.014, 2.813, 0.089, 672, 2.07, 1.436, 1014, 4.79);
          break;
        }
        case 'heart': {
          const gap = t.range(0.145, 0.189);
          for (const start of [0.003, gap]) {
            const gain = start === gap ? 0.674 : 1;
            const base = start === gap ? 74 : 58;
            t.ring(start, 0.19, 0.627 * gain, base * 1.661, base * 0.84, 0.01, 5.33);
            t.dust(start, 0.138, 0.493 * gain, 127, 1.374, 0.016, 82);
            t.dust(start + 0.009, 0.191, 0.238 * gain, 244, 0.917, 0.016, 116);
          }
          break;
        }
      }
    },
  };
}

/** Band-limited exciter colours. For the short pitched motifs and continuous
 * motors that still follow a live rate, use control variables (register and
 * load) to choose a spectral envelope, leaving Web Audio to cull harmonics
 * above Nyquist on each device. Context-owned, never built for Classic. */
const waves = new WeakMap<BaseAudioContext, Map<string, PeriodicWave>>();
export function exciter(o: OscillatorNode, kind: OscillatorType, hz: number) {
  if (kind === 'sine') return;
  const c = o.context;
  let set = waves.get(c);
  if (!set) waves.set(c, (set = new Map()));
  const machinery = hz < 157;
  const key = kind + (machinery ? '/motor' : '/small');
  let wave = set.get(key);
  if (!wave) {
    const a = new Float32Array(49),
      b = new Float32Array(49);
    const piezo = kind === 'square',
      strut = kind === 'triangle';
    for (let n = 1; n < a.length; n++) {
      const top = strut ? 7.8 : machinery ? 21.2 : piezo ? 6.5 : 10.7;
      // Uneven resonances in the transducer, less even energy in the
      // diaphragm and a soft high end on small relays.
      const shoulder = machinery ? 1 + 0.42 * Math.exp(-((n - 6.23) ** 2) / 5.7) : 1;
      const tilt = strut ? 2.44 : piezo ? 1.339 : 1.125;
      const gain =
        ((shoulder * (0.86 + 0.177 * Math.sin(n * 1.37)) * Math.exp(-(n - 1) / top)) / n ** tilt) *
        (n & 1 || !piezo ? 1 : 0.239);
      const phase = 0.911 * Math.sin(0.77 * n) + 0.492 * Math.cos(n * 2.431);
      a[n] = gain * Math.sin(phase);
      b[n] = gain * Math.cos(phase);
    }
    wave = c.createPeriodicWave(a, b);
    set.set(key, wave);
  }
  o.setPeriodicWave(wave);
}
