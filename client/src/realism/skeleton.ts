// Common rest space for the mesh generator and the animation solver. These
// indices are local to the renderer. No skeleton data goes over the network.
import type { Geo } from '../geo';
import { M, ease, type Point } from './forge';
import type { Person } from './profile';

export const B = {
  spine: 0,
  head: 1,
  armL: 2,
  armR: 3,
  legL: 4,
  legR: 5,
  shinL: 6,
  shinR: 7,
  bootL: 8,
  bootR: 9,
  foreL: 10,
  foreR: 11,
  handL: 12,
  handR: 13,
  pelvis: 14,
  neck: 15,
  lid: 16,
  jaw: 17,
  pack: 18,
  loose: 19,
  brow: 20,
  gaze: 21,
  ends: 22,
} as const;
export const BONES = 23;
export const HIP_H = 0.744;
export const THIGH = 0.35;
export const SHIN = 0.334;
export const ANKLE = 0.07;
export const NECK = 0.454;
export const PIVOT = 0.517;
export const SHOULDER = 0.4;
export const HEAD_SCALE = 0.931;
// Local height at which the upper and lower lash lines meet. The eye
// shader reconstructs the visible part of the iris about this same line.
export const LID_LINE = 0.0555;
export const THROAT = 0.019;

export function frame(p: Person) {
  const z = p.look.zombie;
  const big = z === 'brute',
    heavy = z === 'puffer' || z === 'snacker' || z === 'snorer';
  const arm = (s: number) => {
    const reach =
      z === 'snatcher'
        ? 1.44
        : z === 'weeper' || z === 'leaper' || z === 'drooler'
          ? 1.135
          : big
            ? 1.11
            : z === 'charger' && s === 1
              ? 1.31
              : 1;
    const size = z === 'charger' && s === 1 ? 2.14 : big ? 1.44 : heavy ? 1.31 : p.muscle;
    return {
      upper: 0.253 * reach,
      lower: 0.227 * reach,
      size,
      hand: Math.min(1.56, 0.64 + 0.36 * size),
    };
  };
  return {
    hip: 0.083 + 0.024 * (p.stock - 1),
    shoulder: (z === 'walker' ? 0.156 : 0.164) * p.muscle + (heavy ? 0.023 : 0),
    arms: [arm(-1), arm(1)],
    thighWidth: 0.062 + 0.014 * p.stock,
    bulk: heavy ? 1.39 : p.stock,
    head: HEAD_SCALE * (big ? 0.964 : z === 'weeper' ? 1.051 : 1),
  };
}
export type Frame = ReturnType<typeof frame>;
export type Weight = readonly [
  secondary: number,
  amount: number,
  dx: number,
  dy: number,
  dz: number,
];
export type Weights = (x: number, y: number, z: number, i: number, g: Geo) => Weight | null;
/** Whole connected pieces only. The three high bits of the joint byte
 * mark costume pieces that can vary within a single instanced draw. */
export const LAYER = { headgear: 1, belonging: 2, fringe: 3, locks: 4 } as const;
export type Layer = [first: number, end: number, kind: (typeof LAYER)[keyof typeof LAYER]];
export type Segment = [geo: Geo, joint: number, weight?: Weights, layers?: Layer[]];
/** Blend the vertices of a sleeve or trouser from a parent joint toward its
 * child in a band centred on the joint. Offset maps between bind spaces. */
export const hinge =
  (child: number, d: number, radius: number): Weights =>
  (_x, y) => {
    const w = ease((radius - y - d) / (radius * 2));
    return w > 0 ? [child, w, 0, d, 0] : null;
  };
export function encode(segments: Segment[]) {
  const count = segments.reduce((n, [g]) => n + g.pos.length / 3, 0);
  const skin = new Float32Array(count * 4);
  const ids = new Uint8Array(count);
  let id = 0;
  for (const [g, joint, weight, layers] of segments) {
    const start = id;
    const pos = g.pos;
    for (let v = 0, k = 0; k < pos.length; v++, k += 3, id++) {
      const w = weight?.(pos[k], pos[k + 1], pos[k + 2], v, g);
      // Corneas follow the lid entirely. Their other bind vector stores
      // the centre in the socket and the distance along the aperture.
      ids[id] = w && w[0] === B.gaze ? B.lid : joint;
      const i = id * 4;
      let code = (g.finish?.[v] ?? M.bare) * 32;
      if (w) {
        skin[i] = w[2];
        skin[i + 1] = w[3];
        skin[i + 2] = w[4];
        code += w[0] + w[1] * 0.5;
      }
      skin[i + 3] = code;
    }
    if (layers)
      for (const [a, b, kind] of layers) {
        for (let i = start + a; i < start + b; i++) ids[i] |= kind << 5;
      }
  }
  return { ids, skin };
}
/** Rest-frame offsets for skinning a shirt into the shoulder or collar. */
export function blendTo(slot: number, weight: number, origin: Point): Weight | null {
  return weight > 0 ? [slot, weight, -origin[0], -origin[1], -origin[2]] : null;
}
