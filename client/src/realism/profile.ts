// Character casting. Network ids and costume palettes stay with the original
// game. This layer translates each one into pigments and landmarks in mm.
import { SURVIVORS } from '../../../shared/constants';
import type { ChibiLook } from '../cast';
import { mixPaint, tint } from './forge';

export interface Person {
  look: ChibiLook;
  seed: number;
  skin: number;
  hair: number;
  iris: number;
  shirt: number;
  pants: number;
  age: number;
  jaw: number;
  width: number;
  nose: number;
  span: number;
  lip: number;
  gaunt: number;
  beard: number;
  muscle: number;
  stock: number;
  infected: boolean;
}

// Symmetric face parameters are deliberately independent. Spacing, bridge
// slope, chin, lip fullness and facial width vary within the cast.
const roster = [
  // skin, hair, iris, jacket, leg, age, jaw, width, bridge, eye span, lips, cheek hollow, stubble, shoulder, torso
  [
    0xbb8264, 0x362220, 0x533b2c, 0x9b3833, 0x37444e, 0.19, 0.44, 0.973, 0.99, 30.6, 1.09, 0.16,
    0.0, 0.97, 0.93,
  ],
  [
    0xd6a17d, 0x785e46, 0x587371, 0x33706d, 0x424449, 0.08, 0.5, 0.954, 1.08, 30, 0.92, 0.07, 0.0,
    0.94, 0.89,
  ],
  [
    0xc68b70, 0x1e191f, 0x352a24, 0x76667d, 0x3d4049, 0.29, 0.13, 0.977, 0.94, 31.2, 1.18, 0.31,
    0.0, 0.92, 0.88,
  ],
  [
    0xad735a, 0x7f7e77, 0x3c332b, 0x995526, 0x47403a, 0.92, 0.97, 1.069, 1.15, 32, 0.82, 0.54, 0.63,
    1.05, 1.13,
  ],
  [
    0x88503b, 0x231817, 0x413032, 0xbf8c3a, 0x4b514d, 0.32, 0.32, 1.015, 0.9, 32, 1.42, 0.15, 0.0,
    0.96, 0.99,
  ],
  [
    0xb27854, 0x201b18, 0x352618, 0x45617c, 0x2d353d, 0.5, 0.88, 1.085, 0.96, 33, 1.1, 0.33, 0.21,
    1.15, 1.19,
  ],
  [
    0x85513d, 0x1c1919, 0x38291c, 0xa69f90, 0x48423e, 0.39, 0.91, 1.03, 0.95, 31.5, 1.27, 0.38,
    0.88, 1.08, 1.03,
  ],
  [
    0xd5a082, 0x773a22, 0x5c6947, 0x52664d, 0x49423b, 0.38, 0.24, 1.022, 1.16, 30, 0.92, 0.23, 0.0,
    0.94, 0.9,
  ],
];
export function sampler(key: number) {
  let s = (key ^ 0x470df2fc) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export function casting(look: ChibiLook): Person {
  const { zombie: z } = look;
  let seed = SURVIVORS.findIndex((x) => x.shirt === look.shirt);
  if (!z) {
    if (seed < 0) seed = 0;
    const [
      skin,
      hair,
      iris,
      shirt,
      pants,
      age,
      jaw,
      width,
      nose,
      span,
      lip,
      gaunt,
      beard,
      muscle,
      stock,
    ] = roster[seed];
    return {
      look,
      seed,
      skin,
      hair,
      iris,
      shirt,
      pants,
      age,
      jaw,
      width,
      nose,
      span,
      lip,
      gaunt,
      beard,
      muscle,
      stock,
      infected: false,
    };
  }
  seed = (look.shirt ^ look.hair ^ look.skin ^ (look.eye ?? 0)) >>> 0;
  const rand = sampler(seed);
  const pallor = [0xb29c82, 0x938674, 0xa69582, 0x94897b, 0xa3a191, 0x82776a][
    Math.floor(rand() * 6)
  ];
  const skin = z === 'weeper' ? 0xc5b9af : mixPaint(pallor, look.skin, 0.116);
  const hair = look.style === 'hood' ? 0x342f29 : mixPaint(tint(look.hair, 0.72), 0x382c25, 0.36);
  const iris = mixPaint(look.eye ?? 0xebcb99, 0xe5dbbd, 0.31);
  const shirt = mixPaint(tint(look.shirt, 0.72), 0x413d39, 0.26);
  const pants =
    z === 'walker' && look.extra
      ? {
          teddy: 0x435164,
          bandage: 0x856b65,
          bow: 0x433631,
          badge: 0x354249,
          phones: 0x615d57,
          specs: 0x33343a,
        }[look.extra]
      : mixPaint(look.pants, 0x363836, 0.62);
  const large = z === 'brute' || z === 'charger' || z === 'bell';
  const heavy = z === 'puffer' || z === 'snacker' || z === 'snorer';
  const light = z === 'weeper' || z === 'drooler' || z === 'nurse' || z === 'toothfairy';
  return {
    look,
    seed,
    skin,
    hair,
    iris,
    shirt,
    pants,
    infected: true,
    age: 0.45 + rand() * 0.54,
    jaw: large ? 1.1 : light ? 0.13 : rand() * 0.9,
    width: 0.961 + rand() * 0.112,
    nose: 0.95 + rand() * 0.22,
    span: 29.8 + rand() * 2.9,
    lip: 0.69 + rand() * 0.22,
    gaunt: heavy ? 0.4 : 0.95 + rand() * 0.37,
    beard: light ? 0 : rand() * 0.45,
    muscle: large
      ? 1.38
      : heavy
        ? 1.19
        : light
          ? 0.89
          : z === 'walker'
            ? 0.86 + 0.279 * rand()
            : z === 'snatcher'
              ? 0.89
              : 1,
    stock: heavy
      ? 1.74
      : large
        ? 1.32
        : light
          ? 0.84
          : z === 'walker'
            ? 0.82 + 0.38 * rand()
            : z === 'snatcher'
              ? 0.79
              : 0.92,
  };
}
