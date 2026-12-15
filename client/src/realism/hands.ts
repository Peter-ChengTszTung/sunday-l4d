// Hand rest frame. Wrist at the origin, second metacarpal along -Y, palm
// facing -Z. Every digit has its own length, palm arch, resting splay, curl
// and tapered pads. The same hand can be posed on the local and remote rigs.
import {
  Forge,
  M,
  clamp,
  ease,
  mad,
  mixPaint,
  tint,
  unit,
  sub,
  cross,
  dot,
  samplePath,
  tau,
  type V,
  type Paint,
  type Section,
} from './forge';
import {
  gunmetal,
  tailor,
  fabric,
  patch,
  seam,
  canvas,
  leather,
  steel,
  weave,
  fold,
  wristWrap,
} from './garments';
import { fingertip } from './fingertips';
import { type Person } from './profile';
import { streetWear, streetSleeve } from './civilians';
import { fitted, shortSleeve, sleeveDye, finishSleeve } from './workwear';
import { B, SHOULDER, type Frame, type Segment, hinge } from './skeleton';

const { sin, cos, PI, max, exp } = Math;
export type Grip = 'open' | 'slack' | 'closed' | 'cradle' | 'brace' | 'point' | 'palm';
export interface HandOptions {
  s: number;
  near: boolean;
  skin: number;
  ill?: boolean;
  glove?: number;
  grip: Grip;
  scale?: number;
  macro?: boolean;
}
export function hand({
  s,
  near,
  skin,
  ill = false,
  glove,
  grip,
  scale = 1,
  macro = false,
}: HandOptions) {
  const f = new Forge();
  const cover = glove ?? skin;
  const nail = mixPaint(skin, ill ? 0x42332c : 0xf9dcc0, ill ? 0.66 : 0.45);
  const leatherTop = glove ? M.hide : ill ? M.infected : M.skin;
  const hide: Paint = [tint(cover, 0.96), leatherTop];
  const base: Paint = [skin, ill ? M.infected : M.skin];
  const welt = glove ? weave(tint(cover, 1.52)) : base;
  const closed = grip === 'closed' || grip === 'point',
    brace = grip === 'palm' || grip === 'brace' || grip === 'cradle';
  const palm = tailor(
    f,
    [
      [-0.088, 0.019, 0.009, 0, -0.005],
      [-0.081, 0.032, 0.013, 0, -0.004, 0.74],
      [-0.069, 0.038, 0.0145, 0, -0.003, 0.71],
      [-0.059, 0.0386, 0.0142, 0, -0.002, 0.695],
      [-0.038, 0.036, 0.0177, 0, -0.002, 0.72],
      [-0.027, 0.033, 0.02, -s * 0.003, -0.003, 0.8],
      [-0.013, 0.029, 0.021, -s * 0.002, -0.002, 0.86],
      [0, 0.026, 0.021, 0, 0, 0.94],
      [0.014, 0.025, 0.023],
      [0.024, 0.021, 0.018],
    ],
    near,
    macro ? 27 : 17,
    (a, y, w) => [tint(cover, 0.99 - 0.15 * Math.cos(5 * a) ** 2 + w * 19), leatherTop],
    (a, y) => 0.00088 * fold(a, y, 164, s),
    116,
    (q, a, y) => {
      q[2] -= 3.86 * q[0] ** 2;
      q[1] += 0.27 * s * q[0] * ease(-y * 19);
      return q;
    },
  );
  if (near && glove) {
    patch(f, weave(tint(cover, 0.69)), palm, -PI, PI, -0.013, 0.009, 0.00194, 18, 3);
    seam(f, welt, (t) => palm(t * tau, -0.012, 0.0026), 18, 0.00087);
    patch(
      f,
      leather(tint(cover, 0.69)),
      palm,
      PI - 0.94,
      PI + 0.94,
      -0.061,
      -0.024,
      0.00146,
      14,
      6,
    );
    for (const x of [-1, 1])
      seam(
        f,
        welt,
        (t) => palm(PI + x * (0.529 + 0.35 * t), -0.026 - 0.034 * t, 0.0024),
        9,
        0.00079,
      );
    if (macro) {
      f.oval(leather(tint(cover, 0.79)), [0, 0, 0], [0.0284, 0.029, 0.0245], 20, 11);
      for (const x of [-1, 1])
        seam(
          f,
          welt,
          (t) => palm(PI + x * (0.491 + 0.35 * t), -0.026 - 0.034 * t, 0.0024),
          9,
          0.00038,
        );
      for (let i = 0; i < 7; i++) {
        const y = -0.029 - i * 0.0038;
        seam(
          f,
          leather(tint(cover, 1.36)),
          (t) => palm(PI + 0.832 * (t - 0.5), y + 0.003 * sin(t * PI), 0.003),
          12,
          0.00071,
        );
      }
    }
  }
  function digit(k: number, path: V[], r: number, thumb = false) {
    const steps = near ? (macro ? 11 : 3) : 1;
    const line = samplePath(path, steps),
      last = line.length - 1;
    const joint = ill ? M.infected : M.skin;
    const radii = line.map((v, i) => {
      const a = i / last;
      if (macro) return r * (1.088 - 0.084 * a + 0.045 * cos((i * tau) / steps));
      return (
        r *
        (1.07 - 0.28 * a + 0.062 * cos((i * tau) / steps)) *
        (1 - 0.74 * ease((a - 0.851) * 6.72))
      );
    });
    const covered = glove ? steps + (macro && thumb ? 2 : 0) : 0;
    const colour = (t: number, y: number, j: number, i: number): Paint => {
      const coveredHere = covered > 0 && i <= covered;
      const shade = 0.96 + 0.066 * cos(t * tau) - 0.081 * cos(y * 6 * PI);
      const pigment = coveredHere ? cover : ill ? mixPaint(skin, 0x582a1d, y * y * 0.67) : skin;
      return [tint(pigment, shade), coveredHere ? leatherTop : ill ? M.infected : joint];
    };
    if (glove && macro) {
      f.tube(leather(cover), line.slice(0, covered + 1), radii.slice(0, covered + 1), 16, true);
      fingertip(f, line, covered - 1, steps, r, thumb, s, grip === 'palm');
    } else f.tube(colour, line, radii, near ? 8 : 5, true);
    if (!near) return;
    if (glove) {
      const collar = line.slice(covered - 1, covered + 1);
      f.tube(weave(tint(cover, 1.39)), collar, [r * 1.123, r * 1.16], macro ? 16 : 8, false);
      if (macro) {
        f.tube(
          leather(tint(cover, 0.724)),
          [mad(collar[0], sub(collar[1], collar[0]), 0.67), collar[1]],
          [r * 1.189, r * 1.16],
          16,
          true,
        );
      }
    }
    const knuckle = path[thumb ? 0 : 1];
    f.oval(hide, knuckle, [r * 1.12, r * 1.25, r * 1.18], macro ? 12 : 7, macro ? 7 : 4);
    if (!thumb) {
      const loc = path[0];
      if (glove)
        f.oval(
          leather(tint(cover, 0.69)),
          [loc[0], loc[1] + 0.007, loc[2] + 0.009],
          [r * 0.903, r * 1.09, r * 0.936],
          macro ? 12 : 8,
          6,
        );
      const end: V = [loc[0] * 0.47, -0.022, 0.015];
      f.tube(
        hide,
        samplePath([loc, [loc[0] * 0.83, loc[1] + 0.012, 0.012], end], 3),
        [0.0043, 0.005, 0.0054, 0.004, 0.0035, 0.003, 0.0016],
        5,
        false,
      );
    }
    if (macro) return;
    // Nail plate on the distal phalanx, tilted with the end of the digit.
    const dir = unit(sub(line[last], line[last - steps]));
    const back: V = [-s * 0.779, 0.437, -0.95];
    const n = thumb ? unit(mad(back, dir, -dot(dir, back))) : unit(cross(dir, [1, 0, 0]));
    const width = cross(n, dir);
    const begin = line[last - steps];
    const l = Math.hypot(...sub(line[last], begin));
    f.surface(
      [nail, M.tooth],
      5,
      3,
      (u, v) => {
        const x = u * 2 - 1;
        return mad(
          mad(mad(begin, dir, l * (0.206 + 0.538 * v)), width, x * r * (0.55 - 0.1 * x * x)),
          n,
          r * (0.96 - 0.171 * x * x - 0.142 * v),
        );
      },
      { reverse: true },
    );
  }
  for (let k = 0; k < 4; k++) {
    if (grip === 'point') {
      // The knuckles follow the taper of the palm. A uniform flexion
      // angle left the three near fingertips buried inside the prop.
      if (!k) {
        digit(
          k,
          [
            [-s * 0.027, -0.078, -0.005],
            [-s * 0.031, -0.11, -0.008],
            [-s * 0.031, -0.13, -0.029],
            [-s * 0.028, -0.126, -0.048],
          ],
          0.009,
        );
      } else {
        const dx = -s * (0.0015 - (k - 1) * 0.018);
        const skew = (k - 1) * 0.005;
        digit(
          k,
          [
            [dx, -0.078 + skew, -0.002],
            [dx + 0.002 * s, -0.109 + skew, -0.017],
            [dx + 0.003 * s, -0.11 + skew * 1.18, -0.048 + 0.16 * skew],
            [dx + 0.001 * s, -0.082 - skew * 0.332, -0.059 + 0.06 * skew],
          ],
          [0, 0.0095, 0.0091, 0.0081][k],
        );
      }
      continue;
    }
    const grasp = closed
      ? 1
      : grip === 'palm'
        ? [0.636, 0.67, 0.641, 0.563][k]
        : brace
          ? 0.89
          : grip === 'open'
            ? 0.07
            : 0.32;
    const bend =
      grasp * (0.92 + 0.04 * k) + (ill && grip === 'slack' ? 0.096 + 0.092 * cos(3 * k + s) : 0);
    const span = [0.068, 0.079, 0.074, 0.061][k];
    const loc: V = [
      s * (-0.026 + 0.0175 * k),
      -0.079 + 0.0025 * (k - 1) ** 2 - 0.0018 * (k === 0 ? 1 : 0),
      -0.003 - 0.0023 * (k - 1) ** 2,
    ];
    const path: V[] = [loc];
    const flare = (k - 1.53) * (0.046 + 0.099 * (1 - bend)) + (ill ? 0.062 * sin(k * 4 + s) : 0);
    let a = 0.08 + 0.87 * bend + (ill ? 0.088 * cos(k * 4) : 0);
    for (let j = 0; j < 3; j++) {
      const step = span * [0.446, 0.309, 0.245][j];
      const pt = path[j];
      path.push([pt[0] + step * s * flare, pt[1] - cos(a) * step, pt[2] - sin(a) * step]);
      a += (j === 0 ? 1.36 : 0.816) * bend;
    }
    digit(k, path, [0.0088, 0.0091, 0.0086, 0.0073][k]);
  }
  const thumb: V[] = [
    [-s * 0.019, -0.021, -0.004],
    [-s * 0.034, -0.038, -0.017],
    [-s * (closed ? 0.03 : 0.047), -0.055, closed ? -0.042 : -0.027],
    [-s * (closed ? 0.017 : 0.058), -0.069, closed ? -0.052 : -0.031],
  ];
  if (grip === 'point') {
    thumb[1] = [-s * 0.026, -0.024, -0.03];
    thumb[2] = [-s * 0.03, -0.043, -0.056];
    thumb[3] = [-s * 0.031, -0.079, -0.06];
  } else if (grip === 'cradle') {
    thumb[1] = [-s * 0.031, -0.039, -0.011];
    thumb[2] = [-s * 0.04, -0.061, -0.009];
    thumb[3] = [-s * 0.046, -0.095, -0.017];
  } else if (grip === 'brace') {
    thumb[1] = [-s * 0.032, -0.04, -0.016];
    thumb[2] = [-s * 0.037, -0.069, -0.026];
    thumb[3] = [-s * 0.036, -0.103, -0.035];
  }
  if (grip === 'palm') {
    thumb[1] = [-s * 0.036, -0.024, -0.023];
    thumb[2] = [-s * 0.057, -0.032, -0.043];
    thumb[3] = [-s * 0.081, -0.041, -0.055];
  } else if (macro && grip === 'point') {
    thumb[1] = [-s * 0.026, -0.024, -0.03];
    thumb[2] = [-s * 0.031, -0.048, -0.056];
    thumb[3] = [-s * 0.029, -0.076, -0.063];
  } else if (macro && grip === 'cradle') {
    thumb[2] = [-s * 0.037, -0.062, -0.009];
    thumb[3] = [-s * 0.038, -0.088, -0.024];
  } else if (macro && grip === 'brace') {
    thumb[2] = [-s * 0.038, -0.07, -0.023];
    thumb[3] = [-s * 0.032, -0.097, -0.04];
  }
  digit(4, thumb, macro ? 0.0107 : 0.0113, true);
  f.oval(hide, [-s * 0.02, -0.032, -0.009], [0.018, 0.027, 0.017], near ? 13 : 6, near ? 7 : 4);
  if (scale !== 1) for (let i = 0; i < f.g.pos.length; i++) f.g.pos[i] *= scale;
  return f.g;
}

export function sleeves(p: Person, b: Frame, near: boolean): Segment[] {
  const parts: Segment[] = [];
  const z = p.look.zombie;
  const bare =
    z === 'brute' || z === 'floatie' || z === 'drooler' || z === 'weeper' || z === 'toothfairy';
  const short = z === 'hardhat' || z === 'tinpot' || shortSleeve(p);
  const street = streetWear(p);
  const cut = fitted(p);
  const shirt = z === 'hardhat' ? 0x555551 : sleeveDye(p);
  for (const s of [-1, 1]) {
    const right = s > 0;
    const f = new Forge(),
      arm = b.arms[+right],
      d = arm.upper,
      e = arm.lower,
      L = d + e;
    const charger = z === 'charger' && right;
    const build = arm.size,
      skin: Paint = [p.skin, p.infected ? M.infected : M.skin];
    const wrist = 0.0284 * arm.hand;
    const seamAt = street
      ? street.cuff + 0.013 * street.pull * s
      : bare || charger
        ? 0.087
        : short
          ? cut
            ? d + (cut.key === 'apron' ? -0.043 : 0.032)
            : d - 0.028
          : L - (cut && !right ? 0.058 : 0.031);
    const hem = -seamAt;
    const dress = z === 'weeper' || z === 'drooler' || z === 'toothfairy';
    const armRadius = (street ? 0.0488 : 0.0525) * build;
    const rows: Section[] = [
      [-L - 0.003, wrist * 0.86, wrist * 0.83],
      [-L + 0.019, wrist, wrist * 0.86],
      [-L + 0.027, wrist * 1.06, wrist * 0.87],
      [-L + 0.036, wrist * 1.16, wrist * 0.998],
      [-L + e * 0.22, 0.034 * build, 0.033 * build, 0, -0.0004],
      [-L + e * 0.46, 0.039 * build, 0.043 * build, 0, -0.0032],
      [-L + e * 0.69, 0.042 * build, 0.047 * build, 0, -0.0054],
      [-d - 0.035, 0.041 * build, 0.046 * build, 0, -0.004],
      [-d - 0.011, 0.038 * build, 0.038 * build, 0, 0.004],
      [-d, 0.037 * build, 0.042 * build, 0, 0.007],
      [-d + 0.028, 0.038 * build, 0.042 * build, 0, 0.002],
      [-d + 0.051, 0.04 * build, 0.047 * build, 0, -0.001],
      [-d * 0.668, 0.043 * build, 0.053 * build, 0, -0.002],
      [-d * 0.483, 0.047 * build, 0.054 * build, 0, 0.001],
      [-0.085, 0.052 * build, 0.057 * build],
      [-0.039, armRadius * 1.078, 0.067 * build],
      [-0.009, armRadius * 1.04, 0.064 * build],
      [0.011, armRadius * 0.986, 0.058 * build],
      [0.031, armRadius * 0.79, 0.048 * build],
      [0.046, armRadius * 0.56, 0.035 * build],
      [0.053, armRadius * 0.304, 0.022 * build],
      [0.057, armRadius * 0.138, 0.008 * build],
      [0.0585, armRadius * 0.028, 0.0016 * build],
    ];
    // Keep each face within a single finish. Flesh is exposed from the cuff
    // down, with a separate turned-back hem over the transition.
    const material = z === 'raincoat' || z === 'charger' ? M.hide : (cut?.finish ?? M.weave);
    const print = (a: number, y: number, w: number): Paint => {
      if (y < hem) {
        const tone = p.infected
          ? mixPaint(
              p.skin,
              0x5e2b23,
              clamp(0.24 - 0.27 * cos(a * 5.9 + y * 27) + 0.22 * sin(y * 44)),
            )
          : p.skin;
        return [tint(tone, 0.93 + w * 11 + 0.07 * sin(3 * a - y * 20)), skin[1]];
      }
      const inner = ease((-s * sin(a) + 0.3) * 0.77);
      const pinch = exp(-(((y + d + 0.003) / 0.054) ** 2));
      const cast =
        0.08 +
        0.13 * inner +
        0.16 * inner * exp(-(((y + 0.072) / 0.093) ** 2)) +
        0.1 * pinch * max(0, cos(a));
      const shell = street ? streetSleeve(p, s, a, y) : shirt;
      const lining = cut ? ease((y + 0.083) / 0.081) : 0;
      const dyed = cut
        ? mixPaint(shell, cut.yoke, lining * (cut.key === 'fleece' ? 0.54 : 0.326))
        : shell;
      return fabric(p, dyed, a, y, w, cast + 0.049 * ease((hem + 0.051 - y) * 27), material);
    };
    const crease = (a: number, y: number) => {
      const foldAt = exp(-(((y + d) / 0.047) ** 2));
      if (y < hem) return 0.00113 * sin(a * 3 + y * 28);
      // Fold fans converge on the inside of the elbow. The back of
      // the upper arm takes the tension, with a little ease at the hem.
      const phase = y + d - 0.037 * cos(a * s + 0.691);
      const front = 0.5 - 0.5 * cos(a);
      const pocket = exp(-((phase / 0.076) ** 2));
      const bias = 0.64 * sin(3 * a + y * 13) + 0.41 * cos(2 * a - 3 * y) + s;
      const pull = sin(phase * 131 + bias);
      const gathers = sin(136 * (y - hem) + 1.28 * sin(a * 3) + 0.47 * cos(4 * a));
      const hemRoll = exp(-(((y - hem - 0.039) / 0.042) ** 2));
      const wrinkle =
        (0.0031 + 0.00114 * sin(3 * a - y * 14)) * sin(5 * a + s + y * 6) +
        0.00168 * fold(a, y, 69, s) +
        (0.00229 + 0.00271 * front) * pocket * (pull - 0.522 * cos(phase * 258 + bias * 2)) +
        0.00124 * foldAt * sin(3 * a + y * 13) +
        0.00378 * gathers * hemRoll;
      return wrinkle * ease((y - hem) / 0.026) * (1 - ease((y - 0.023) / 0.033));
    };
    if (z === 'brute' || z === 'floatie') {
      const exposed = tailor(
        f,
        rows,
        near,
        near ? 24 : 16,
        (a, y, w) => print(a, Math.min(y, hem - 0.001), w),
        (a, y) => 0.0019 * cos(a * 3 + 11 * y) + 0.0016 * cos(23 * y - sin(a * 2)),
        76,
      );
      if (z === 'brute') {
        patch(f, leather(0x622f2b), exposed, -PI, PI, -0.203, -0.158, 0.003, near ? 27 : 10, 3);
        if (near)
          for (let i = 0; i < 4; i++)
            seam(
              f,
              [0x6a372d, M.scar],
              (t) => exposed(s * (1.31 + 0.51 * sin(i * 2.62 + 4 * t)), -0.39 + 0.21 * t, 0.001),
              12,
              0.0016,
            );
      }
    } else {
      // Two independent shells meet inside the rolled cuff.
      const cutAtHem = (q: Section) => {
        const out = q.slice() as number[];
        out[0] = hem;
        return out as unknown as Section;
      };
      let split = rows.findIndex((q) => q[0] >= hem);
      const border = cutAtHem(rows[split]);
      const n = near ? 23 : 17;
      const clothSize = (q: V, a: number, y: number) => {
        const cuff = ease((y - hem) / 0.067);
        const elbow = exp(-(((y + d) / 0.052) ** 2));
        const cap = ease((y + 0.068) / 0.122);
        const radius =
          (dress ? 0.006 : cut ? 0.0062 : street ? 0.0053 : 0.0078) +
          0.0022 * sin(4 * a + y * 12) +
          (cut || street
            ? ((cut ? 0.0018 : 0.003) + (cut?.ease ?? street!.space) * 0.31 + 0.0032 * elbow) * cuff
            : 0);
        const fill = 1 - ease((y - 0.032) / 0.025);
        q[0] += sin(a) * radius * fill;
        q[2] -= cos(a) * radius * fill;
        // Wrap the sleeve head over the acromion. The inboard edge
        // disappears under the yoke, the outside falls down the arm.
        q[0] -= s * cap * (cut || street ? 0.036 : 0.024) * Math.min(1.36, build);
        if (cut || street) {
          // Turn the sleeve head under the yoke on the medial side.
          const set = ease((y - 0.018) / 0.034);
          q[0] -= s * 0.0038 * set;
          q[1] -= set * 0.0049;
          q[2] *= 1 - 0.081 * set;
        }
        q[1] -=
          ((cut ? 0.017 : 0.014) + 0.009 * s * sin(a) * (1 - ease((y - 0.023) / 0.036))) * cap +
          0.009 * elbow * max(0, -cos(a));
        q[2] += cap * 0.006;
        return q;
      };
      tailor(
        f,
        [...rows.slice(0, split), [hem + 0.003, border[1], border[2], border[3], border[4]]],
        near,
        n,
        (a, y, w) => print(a, Math.min(y, hem - 0.0001), w),
        crease,
        63,
      );
      const top = tailor(
        f,
        [border, ...rows.slice(split).filter((q) => q[0] > hem + 0.00001)],
        near,
        n,
        print,
        crease,
        cut && near ? 138 : 94,
        clothSize,
      );
      const hemDye = street ? streetSleeve(p, s, 0, hem) : shirt;
      patch(
        f,
        (u, v) => canvas(tint(hemDye, 0.81 + 0.19 * cos(v * 12.4))),
        top,
        -PI,
        PI,
        hem + 0.001,
        hem + 0.026,
        0.0039,
        near ? 22 : 9,
        near ? 6 : 2,
      );
      if (near) {
        for (const v of [0.004, 0.023])
          seam(f, canvas(tint(hemDye, 1.29)), (t) => top(t * tau, hem + v, 0.0053), 23, 0.00104);
        if (cut) finishSleeve(f, cut, top, hem, s, shirt, d);
        if (street) {
          // The outer and inner seams share the sleeve deformation.
          const run = (v: number, off = 0) =>
            top(
              s * (1.92 + 0.19 * sin(v * 3.15) + off),
              0.018 + (hem + 0.01) * v,
              0.00169 - 0.006 * ease((0.22 - v) / 0.22),
            );
          seam(f, canvas(tint(hemDye, 0.713)), (v) => run(v), 32, 0.00174);
          seam(f, weave(tint(hemDye, 1.204)), (v) => run(v, 0.069), 32, 0.00091);
        }
        if (street && p.look.extra === 'phones') {
          for (const y of [hem + 0.029, hem + 0.043])
            patch(f, canvas(0x4a3647), top, -PI, PI, y, y + 0.009, 0.003, 24, 2);
        }
        if ((cut && ['courier', 'rescue', 'slicker'].includes(cut.key)) || z === 'hardhat') {
          patch(f, canvas(tint(shirt, 0.65)), top, s * 0.64, s * 2.38, -0.074, -0.026, 0.004, 9, 4);
          patch(
            f,
            canvas(!p.infected ? 0xccc0a0 : 0xcac8ab),
            top,
            s * 0.688,
            s * 2.33,
            -0.05,
            -0.041,
            0.006,
            10,
            1,
          );
        }
        if (cut && ['scrubs', 'apron', 'field'].includes(cut.key) && s === 1) {
          patch(
            f,
            canvas(tint(shirt, 0.731)),
            top,
            s * 0.98,
            s * 2.18,
            -0.156,
            -0.086,
            0.004,
            9,
            9,
          );
          patch(f, canvas(tint(shirt, 0.95)), top, s * 0.94, s * 2.21, -0.103, -0.081, 0.006, 9, 4);
          f.oval(gunmetal, top(1.62, -0.099, 0.007), [0.004, 0.004, 0.004], 8, 4);
        }
        if (!p.infected) {
          const wrap = new Forge();
          wristWrap(wrap, p.seed === 2 ? 0x414946 : 0x302b24);
          const k = arm.hand * 1.081;
          f.place(wrap.g, ([x, y, z]) => [x * k, y * k - L, z * k]);
        }
        if (!p.infected && s < 0) {
          const at = -L + 0.041;
          f.tube(
            leather(0x282727),
            [
              [0, at - 0.014, 0],
              [0, at + 0.014, 0],
            ],
            0.047 * build,
            16,
            false,
          );
          f.lathe(
            steel(0x7b776e),
            [-0.043 * build, at, 0],
            0,
            [
              [-0.009, 0.019],
              [0, 0.021],
              [0.007, 0.018],
            ],
            14,
          );
          f.lathe(
            [0x1e2524, M.glass],
            [-0.053 * build, at, 0],
            0,
            [
              [-0.002, 0.015],
              [0.001, 0.015],
            ],
            13,
          );
        }
      }
    }
    const joint = right ? B.foreR : B.foreL,
      root = right ? B.armR : B.armL,
      wristSlot = right ? B.handR : B.handL;
    const elbow = hinge(joint, d, 0.053);
    parts.push([
      f.g,
      root,
      (x, y, z, i, g) => {
        if (y > -0.091) {
          const medial = ease((0.047 - x * s) / 0.086);
          const w = street
            ? (0.726 + 0.266 * medial) * ease((y + 0.089 + 0.012 * medial) / 0.121)
            : (0.681 + 0.28 * medial) * ease((y + 0.072 + 0.019 * medial) / 0.119);
          return [B.spine, w, s * b.shoulder, SHOULDER, 0];
        }
        return elbow(x, y, z, i, g);
      },
    ]);
    const glove = p.infected
      ? z === 'hardhat' || z === 'tinpot'
        ? 0x593c22
        : undefined
      : p.seed === 2
        ? 0x414946
        : 0x302b24;
    const grip: Grip = p.infected
      ? z === 'alarm' ||
        z === 'tinpot' ||
        z === 'bell' ||
        z === 'nurse' ||
        charger ||
        (p.look.extra === 'teddy' && !right)
        ? 'closed'
        : z === 'leaper'
          ? 'open'
          : 'slack'
      : right
        ? 'point'
        : 'brace';
    parts.push([
      hand({
        s: p.infected ? s : -s,
        near,
        skin: p.skin,
        ill: p.infected,
        glove,
        grip,
        scale: arm.hand,
      }),
      wristSlot,
    ]);
  }
  return parts;
}
