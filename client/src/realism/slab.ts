// A section torn from the carriageway. Build the fractured section
// around the same surveyed perimeter as its top and bottom caps.
// Dimensions in metres about the centre used by the flight event.
import { Forge, M, add, mix, spow, tint, samplePath, tau, type V, type Paint } from './forge';
import { seedStream } from './grain';
const { sin, cos } = Math;
const bar: Paint = [0x684932, M.rust];
export function slab() {
  const f = new Forge(),
    r = seedStream(195872);
  // The slab once had a planar, cambered wearing course. Only the top
  // face and the thermoplastic stripe still share that plane.
  const top = (x: number, z: number) => 0.176 - 0.071 * x - 0.039 * z;
  const nodes = 71;
  const layers: V[][] = [[], [], [], [], [], []];
  for (let i = 0; i < nodes; i++) {
    const a = ((i + 0.177 * (r() - 0.5)) * tau) / nodes;
    const rim =
      0.907 + 0.081 * cos(3 * a) + 0.049 * sin(9 * a) + 0.051 * sin(11 * a) + 0.109 * (r() - 0.5);
    const x = spow(cos(a), 0.658) * 0.494 * rim,
      z = spow(sin(a), 0.652) * 0.385 * rim;
    const y = top(x, z);
    const fracture = 0.89 + 0.137 * sin(4 * a - 0.262) + 0.17 * (r() - 0.5);
    const depth = 0.167 + 0.066 * cos(2 * a) + 0.043 * cos(5 * a + 1.1);
    layers[0].push([x, y, z]);
    layers[1].push([x * (1.007 + 0.061 * r()), y - 0.013 - 0.031 * r(), z * (1.007 + 0.061 * r())]);
    layers[2].push([x * (0.928 + 0.166 * r()), y - 0.051 - 0.024 * r(), z * (0.938 + 0.149 * r())]);
    layers[3].push([x * fracture, -0.016 + 0.076 * (r() - 0.5), z * fracture]);
    layers[4].push([
      x * (fracture + 0.147 * r()),
      -0.039 - 0.049 * r(),
      z * (fracture + 0.141 * r()),
    ]);
    layers[5].push([
      x * (fracture * 0.63 + 0.218 * r()),
      -depth - 0.041 * r(),
      z * (fracture * 0.61 + 0.219 * r()),
    ]);
  }
  const core: V = [-0.064, -0.257, 0.038],
    peak: V = [0, top(0, 0), 0];
  // A broken underside comes close to the camera on release. Keep
  // the edges irregular and set the coarse inclusions into short facets.
  const stone = seedStream(28255);
  const rock: V[][] = [layers[5]];
  for (const ratio of [0.748, 0.493, 0.254]) {
    rock.push(
      layers[5].map((p, i): V => {
        const [x, y, z] = mix(core, p, ratio + stone() * 0.143 - 0.07);
        return [x, y + 0.089 * (stone() - 0.492) + 0.012 * sin(0.43 * i + z * 8), z];
      }),
    );
  }
  for (let i = 0; i < nodes; i++) {
    const j = (i + 1) % nodes;
    const shade = (): Paint => [tint(0x574d42, 0.827 + 0.321 * stone()), M.stone];
    for (let k = 0; k < 3; k++) {
      const a = rock[k][i],
        b = rock[k][j],
        c = rock[k + 1][j],
        d = rock[k + 1][i];
      f.face(shade(), [a, b, c], [0, -1, 0]);
      f.face(shade(), [a, c, d], [0, -1, 0]);
    }
    f.face(shade(), [core, rock[3][i], rock[3][j]], [0, -1, 0]);
  }
  const colours = [0x685f54, 0x534d45, 0xa2947e, 0x84786d, 0x786a5b];
  for (let i = 0; i < nodes; i++) {
    const next = (i + 1) % nodes;
    f.face([0x46443f, M.stone], [peak, layers[0][i], layers[0][next]], [0, 1, 0]);
    r(); // preserve the sequence on the side walls
    for (let j = 0; j < 5; j++) {
      const a = layers[j][i],
        b = layers[j][next],
        c = layers[j + 1][next],
        d = layers[j + 1][i];
      const shade = () => [tint(colours[j], 0.71 + 0.53 * r()), M.stone] as const;
      const point: V = [a[0], 0, a[2]];
      if (r() < 0.5) {
        f.face(shade(), [a, b, c], point);
        f.face(shade(), [a, c, d], point);
      } else {
        f.face(shade(), [a, b, d], point);
        f.face(shade(), [d, b, c], point);
      }
    }
  }
  // Broken aggregate in the exposed edges. Seat each chip inside the
  // section so its outer facets break the silhouette.
  for (let i = 0; i < 159; i++) {
    const n = Math.floor(nodes * r());
    const p = layers[1 + Math.floor(r() * 5)][n];
    const w = 0.008 + 0.032 * r(),
      h = 0.003 + w * r();
    const c = [0x9e9889, 0x71665a, 0x4d4b47, 0xb9b2a2, 0x60544d][i % 5];
    const chip = Array.from({ length: 5 }, (_, j): V => {
      const a = (j * tau) / 5,
        t = w * (0.57 + 0.53 * r());
      return add(p, [cos(a) * t, (r() - 0.5) * h, sin(a) * t]);
    });
    for (const s of [-1, 1]) {
      const tip = add(p, [0.16 * w, h * s * 0.712, -w * 0.19]);
      for (let j = 0; j < 5; j++)
        f.face(
          [tint(c, 0.84 + 0.181 * r()), M.stone],
          [chip[j], chip[(j + 1) % 5], tip],
          [0, s, 0],
        );
    }
  }
  const edge = (u: number, v: number): V => {
    const x = -0.326 + 0.706 * u,
      z = 0.086 + 0.172 * x + 0.124 * v + 0.007 * cos(37 * u + 4 * v) + 0.004 * sin(81 * u);
    return [x, top(x, z) + 0.0021, z];
  };
  for (let i = 0; i < 46; i++)
    for (let j = 0; j < 6; j++) {
      if (r() < 0.031 || ((j === 0 || j === 5) && r() < 0.143) || (i > 44 && j > 2)) continue;
      const a = i / 46,
        b = (i + 1) / 46,
        c = j / 6,
        d = (j + 1) / 6;
      f.face(
        [tint(0xb79a60, 0.872 + 0.103 * r()), M.marking],
        [edge(a, c), edge(a, d), edge(b, d), edge(b, c)],
      );
    }
  // Hairline cracks through both paint and asphalt. Vary the width to
  // let them die away between the stones and splinter at the edges.
  const point = (x: number, z: number, d = 0.0031): V => [x, top(x, z) + d, z];
  const branch = (
    x: number,
    z: number,
    dx: number,
    dz: number,
    n: number,
    w: number,
    fork: boolean,
  ) => {
    let a = point(x - w, z),
      b = point(x + w, z);
    for (let i = 0; i < n; i++) {
      const k = w * (0.213 + 1.221 * r()) * (1 - (0.88 * i) / n);
      const xx = x + dx + 0.017 * (r() - 0.5),
        zz = z + dz + 0.012 * (r() - 0.5);
      const c = point(xx - k, zz),
        d = point(xx + k, zz);
      const dye: Paint = [tint(0x2b221d, 0.64 + 0.48 * r()), M.stone];
      f.face(dye, [a, c, d, b], [0, 1, 0]);
      if (fork && r() < 0.173)
        branch(xx, zz, r() > 0.5 ? 0.009 : -0.009, 0.007, 10, w * 0.51, false);
      a = c;
      b = d;
      x = xx;
      z = zz;
    }
  };
  branch(0.217, -0.282, -0.0028, 0.013, 40, 0.0045, true);
  branch(-0.138, -0.251, -0.0021, 0.0117, 45, 0.0031, true);
  const grit = seedStream(785);
  for (let i = 0; i < 396; i++) {
    const p = layers[0][Math.floor(grit() * nodes)];
    const [x, , z] = mix(peak, p, Math.sqrt(grit()) * 0.983),
      k = 0.00124 + 0.0031 * grit();
    const h = 0.00291 + grit() * 0.0002;
    f.face(
      [tint(0x46423e, 0.566 + grit() * 0.78), M.stone],
      [
        point(x - k, z + k * 0.2, h),
        point(x + k * 0.53, z + k * 0.9, h),
        point(x + k, z - k * 0.3, h),
        point(x - k * grit(), z - k, h),
      ],
    );
  }
  // Bent ribbed steel at the two ends of the break.
  const bars: V[][] = [
    [
      [0.27, 0.004, 0.063],
      [0.421, 0.005, 0.063],
      [0.513, 0.022, 0.062],
      [0.546, 0.089, 0.089],
      [0.547, 0.137, 0.116],
    ],
    [
      [0.171, -0.081, -0.131],
      [0.395, -0.08, -0.13],
      [0.524, -0.056, -0.113],
      [0.601, -0.037, -0.177],
    ],
    [
      [-0.159, -0.063, -0.108],
      [-0.201, -0.031, -0.342],
      [-0.257, 0.072, -0.395],
      [-0.269, 0.17, -0.398],
      [-0.257, 0.191, -0.391],
    ],
    [
      [-0.09, -0.088, 0.219],
      [-0.11, -0.057, 0.345],
      [-0.153, -0.012, 0.401],
      [-0.255, 0.013, 0.446],
    ],
    [
      [-0.224, -0.038, 0.099],
      [-0.427, -0.054, 0.089],
      [-0.49, -0.145, 0.076],
      [-0.442, -0.199, 0.103],
    ],
  ];
  for (const path of bars) {
    const route = samplePath(path, 5);
    f.tube(bar, route, 0.011, 8);
    for (let j = 1; j < route.length - 1; j++) {
      const p = route[j],
        q = route[j + 1];
      f.tube([tint(0x845b39, 0.72 + 0.46 * r()), M.rust], [p, mix(p, q, 0.249)], 0.0137, 8, false);
    }
  }
  return f.orient().g;
}
