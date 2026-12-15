// Landmarks in the same millimetre space as the sculpt. Change the
// underlying scaffold before generating lids, hair, stubble and folds so
// the secondaries and both distance meshes inherit the same contours.
import { SURVIVORS } from '../../../shared/constants';
import { sampler, type Person } from './profile';

type Landmarks = [
  chinWidth: number,
  jawAngle: number,
  pad: number,
  malar: number,
  chinDepth: number,
  eyeWidth: number,
  cant: number,
  openness: number,
  fold: number,
  browLift: number,
  arch: number,
  alar: number,
  radix: number,
  tip: number,
  mouth: number,
  corner: number,
  skew: number,
];

const faces: Landmarks[] = [
  [
    0.48, 0.19, 0.54, 0.81, -0.6, 13.7, 2.78, 0.96, 0.26, -0.8, 1.1, 1.035, -0.69, -0.65, 24.7,
    -0.18, -0.54,
  ],
  [
    0.02, -0.43, 0.91, 0.39, 0.08, 14.1, 1.31, 0.971, 0.74, -0.6, 1.18, 0.91, 0.81, -0.26, 26.6,
    1.18, 0.62,
  ],
  [
    0.04, -0.26, 1.047, 1.07, -1.4, 14.4, 3.49, 1.02, 0.18, 1.4, 3.8, 0.96, -0.97, -0.81, 24.98,
    0.72, -0.41,
  ],
  [
    0.91, 0.74, 0.22, 0.34, 3.24, 13.9, -1.23, 0.79, 0.41, -1.6, 2.8, 1.14, 1.14, 1.42, 26.2, -1.73,
    -0.93,
  ],
  [
    -0.32, 0.03, 1.17, 0.62, 0.6, 14.9, 1.79, 1.12, 0.86, 1.3, 3.21, 1.28, -0.27, 0.11, 28.41, 0.63,
    0.76,
  ],
  [
    0.86, 0.99, 1.13, 0.11, -0.3, 14.6, 2.34, 0.943, 0.16, -1.8, 0.8, 1.26, -1.11, 0.33, 27.6,
    -1.57, 0.64,
  ],
  [
    0.93, 0.23, 0.21, 1.03, 0.96, 14.5, 0.09, 0.96, 0.79, -2, 1.3, 1.33, 0.22, 0.12, 28.2, -0.38,
    -0.68,
  ],
  [
    -0.26, -0.61, 0.26, 0.56, -1.3, 13.7, -0.96, 0.96, 0.89, 0.7, 3.6, 0.92, 0.73, 0.86, 24.6,
    -0.72, 0.98,
  ],
];
export function landmarks(p: Person) {
  // Sleeping civilians reuse cast looks with independent seeds for
  // hair and surface variations. Match the associated face by shirt.
  const r = sampler(p.seed ^ 0x8b747ad);
  const sick = (): Landmarks => [
    p.jaw * 1.34 - 0.965 + 0.65 * r(),
    2 * r() - 1,
    0.31 * r(),
    0.53 + 0.65 * r(),
    r() * 7 - 3.5,
    12.92 + 2.7 * r(),
    r() * 6 - 3,
    0.78 + 0.65 * r(),
    r(),
    r() * 5 - 4,
    0.94 + 2.72 * r(),
    0.83 + 0.53 * r(),
    2.3 * r() - 1.14,
    1.9 * r() - 0.95,
    24.8 + 6.4 * r(),
    -4.78 + 5.7 * r(),
    5.7 * r() - 2.85,
  ];
  const [
    chinWidth,
    jawAngle,
    pad,
    malar,
    chinDepth,
    eyeWidth,
    cant,
    openness,
    fold,
    browLift,
    arch,
    alar,
    radix,
    tip,
    mouth,
    corner,
    skew,
  ] = p.infected
    ? sick()
    : (faces[SURVIVORS.findIndex((row) => row.shirt === p.look.shirt)] ?? faces[0]);
  // Lower facial height, masseter fullness, and development of the
  // buccal fat pad. These are independent of scalp, hat and ear anchors.
  const [rise, cheek, angle, tipWidth, lowerLip] = p.infected
    ? [0, 0, 0, 0, 0]
    : ([
        [6.37, 0.771, 3.22, -0.11, 0.68],
        [3.46, 0.67, -0.83, 0.39, -0.244],
        [9.54, 0.913, 2.87, 0.37, 0.59],
        [0.5, 0.27, 0.5, 0.18, -0.274],
        [8.341, 0.993, 0.17, 0.28, 0.429],
        [3.5, 0.57, 3.46, 0.17, 0.279],
        [2.1, 0.438, 0.87, 0.16, 0.71],
        [6.55, 0.45, -0.48, 0.056, 0.24],
      ][SURVIVORS.findIndex((row) => row.shirt === p.look.shirt)] ?? [3, 0.45, 1, 0, 0]);
  // Six shared crowd meshes. Work in the same landmark space as the
  // survivor faces so that teeth, lash lines and follicles stay attached.
  const skull =
    p.look.zombie === 'walker' && p.look.extra
      ? {
          teddy: [3.9, 0.69, 2.1, -0.24, 0.12],
          bandage: [-0.73, -0.14, 1.6, 0.24, -0.23],
          bow: [6.11, 0.47, -3.3, -0.31, 0.28],
          badge: [0.4, 0.36, 3.9, 0.34, -0.04],
          phones: [4.9, -0.09, -1.6, -0.09, 0.14],
          specs: [2.16, 0.09, -3.67, -0.32, -0.31],
        }[p.look.extra]
      : undefined;
  const scarSide = r() > 0.5 ? 1 : -1;
  return {
    chinWidth,
    jawAngle,
    pad,
    malar,
    chinDepth,
    eyeWidth,
    cant,
    openness,
    fold,
    browLift,
    arch,
    alar,
    radix,
    tip,
    mouth,
    corner,
    skew,
    rise: skull?.[0] ?? rise,
    cheek: skull?.[1] ?? cheek,
    angle: skull?.[2] ?? angle,
    tipWidth: skull?.[3] ?? tipWidth,
    lowerLip: skull?.[4] ?? lowerLip,
    scarSide,
    drift: p.infected ? 0.45 + 2.34 * r() : 0.27 + r() * 0.38,
    swelling: p.infected ? 0.06 + 0.61 * r() : r() * 0.06,
  };
}
