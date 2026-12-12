// Model-space pivots and interactive targets. The six signature costumes
// are built in realism/signatures.ts. Keep all weak points in sync with the
// server by deriving their local coordinates from the live hit spheres.
import * as pc from 'playcanvas';
import type { Geo } from './geo';
import { ZT, ZTYPES } from '../../shared/constants';
import { BACT, BFLAG, BPART, bossParts, packAux } from '../../shared/bosses';

export type BossKind = 'snacker' | 'nurse' | 'pillow' | 'bell' | 'snorer' | 'sheep';
export const isBossKind = (k: string | undefined): k is BossKind =>
  k === 'snacker' ||
  k === 'nurse' ||
  k === 'pillow' ||
  k === 'bell' ||
  k === 'snorer' ||
  k === 'sheep';
/** What chibi.ts needs to pose one: part pivots (model units) and the ring shadow's size. */
export interface BossRig {
  bodyY: number;
  headY: number;
  headS: number;
  armX: number;
  armY: number;
  legX: number;
  shadow: number;
}
export const BOSS_RIG: Record<BossKind, BossRig> = {
  snacker: {
    bodyY: 0.5,
    headY: 1.031,
    headS: 1.58,
    armX: 0.336,
    armY: 0.838,
    legX: 0.174,
    shadow: 1.9,
  },
  nurse: { bodyY: 0.58, headY: 1.08, headS: 0.9, armX: 0.23, armY: 0.74, legX: 0, shadow: 1.25 },
  pillow: { bodyY: 0, headY: 0.97, headS: 1, armX: 0, armY: 0, legX: 0, shadow: 1.9 },
  bell: { bodyY: 0.55, headY: 0, headS: 1, armX: 0.42, armY: 0.74, legX: 0.17, shadow: 1.8 },
  // The Snorer's parts are placed from `snorerLayout` (chibi.ts placeBoss); only the head's size and the shadow are read here.
  snorer: { bodyY: 0.42, headY: 0.5, headS: 1.56, armX: 0, armY: 0.7, legX: 0, shadow: 2.6 },
  sheep: { bodyY: 0.58, headY: 1.07, headS: 1, armX: 0.282, armY: 0.795, legX: 0.147, shadow: 1.3 },
};
/** Root-space box holding every boss pose (the bell overhead, the cart out front). */
export const BOSS_AABB = new pc.BoundingBox(new pc.Vec3(0, 1.05, -0.1), new pc.Vec3(1.2, 1.2, 1.3));
export function tube(seg: number, rTop: number, rBot: number): Geo {
  const g: Geo = { pos: [], nor: [], col: [], uv: [], idx: [] };
  const slope = rBot - rTop,
    nl = Math.hypot(1, slope);
  for (const [y, r] of [
    [0.5, rTop],
    [-0.5, rBot],
  ])
    for (let j = 0; j <= seg; j++) {
      const phi = (j / seg) * Math.PI * 2,
        cx = Math.cos(phi),
        cz = Math.sin(phi);
      g.pos.push(cx * r, y, cz * r);
      g.nor.push(cx / nl, slope / nl, cz / nl);
    }
  const w = seg + 1;
  for (let j = 0; j < seg; j++) g.idx.push(j, j + 1, j + w, j + w, j + 1, j + w + 1);
  return g;
}
export function partModel(
  type: number,
  aux: number,
  part: number,
): { x: number; y: number; z: number; r: number } {
  const s = ZTYPES[type].scale;
  for (const p of bossParts(type, aux))
    if (p.part === part) return { x: p.r / s, y: p.y / s, z: -p.f / s, r: p.rad / s };
  throw new Error(`boss part ${part} of type ${type} is not live at aux ${aux}`);
}
export const bellyModel = () =>
  partModel(ZT.SNACKER, packAux(BACT.snacker.CHEW, BFLAG.SNACKER_FULL), BPART.BELLY);
export const clapperModel = () => partModel(ZT.BELL, packAux(BACT.bell.RAISE, 0), BPART.CLAPPER);
export const bagModels = () =>
  [BPART.BAG0, BPART.BAG1, BPART.BAG2].map((p) => partModel(ZT.NURSE, 0, p));

/** Bell geometry: the crown is the part's origin, the mouth opens along -Y, BELL_H below it (where the clapper's ball hangs). */
export const BELL_H = 0.6;
/** How far below level the raised bell's mouth points (rad): tipped at the survivors, so they see the clapper. */
export const BELL_TIP = 0.56;
/** The bell part's transform when raised: position and pitch (rx) that put the clapper's ball on its hit sphere. */
export function bellRaised(): { x: number; y: number; z: number; rx: number } {
  const c = clapperModel();
  return {
    x: c.x,
    y: c.y + BELL_H * Math.sin(BELL_TIP),
    z: c.z + BELL_H * Math.cos(BELL_TIP),
    rx: Math.PI / 2 - BELL_TIP,
  };
}

// ------------------------------------------------------------------ Midnight Snacker
export interface SnorerLayout {
  /** The bubble at full size, and the tip of the nose it hangs from. */ bubble: {
    x: number;
    y: number;
    z: number;
    r: number;
  };
  nose: { x: number; y: number; z: number };
  head: { x: number; y: number; z: number };
  body: { x: number; y: number; z: number };
  arm: { x: number; y: number; z: number };
  hip: { x: number; y: number; z: number };
  /** The height and depth of the axis he rolls about (the middle of the belly). */ rollY: number;
  rollZ: number;
}
let snorerMemo: SnorerLayout | null = null;
export function snorerLayout(): SnorerLayout {
  if (snorerMemo) return snorerMemo;
  let b = { x: 0, y: 0.62, z: -0.45, r: 0.2 };
  try {
    b = partModel(ZT.SNORER, packAux(BACT.snorer.INHALE, 0), BPART.BUBBLE);
  } catch {
    /* no row: the default above */
  }
  // From the nose to the bubble's middle: up and toward the team.
  const nose = { x: b.x, y: b.y - b.r * 0.6, z: b.z + b.r * 0.8 },
    hs = BOSS_RIG.snorer.headS;
  // Quarter roll about Z takes the anatomical nose (0, .029, -.111)
  // towards the left in the mattress frame.
  const head = { x: nose.x + 0.029 * hs, y: nose.y, z: nose.z + 0.111 * hs };
  // Curled up round the root: the belly just behind and beside the head, the knees drawn up in front, so the whole of him
  // lies about the zombie's position (and its body hit sphere) while the nose stays on the bubble.
  const body = { x: head.x + 0.372, y: 0.44, z: head.z + 0.098 };
  return (snorerMemo = {
    bubble: b,
    nose,
    head,
    body,
    arm: { x: body.x - 0.2, y: body.y + 0.3, z: body.z - 0.12 },
    hip: { x: body.x + 0.332, y: 0.36, z: body.z },
    rollY: body.y,
    rollZ: body.z,
  });
}
export const SNORER_AABB = new pc.BoundingBox(
  new pc.Vec3(0.2, 0.6, 0),
  new pc.Vec3(2.3, 0.95, 1.4),
);
