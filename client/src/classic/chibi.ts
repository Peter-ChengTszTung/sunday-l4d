// Chibi characters: huge head, bean body, stubby limbs. Built from primitives,
// vertex-coloured so every character shares one toon material, and animated
// procedurally (no skeletons). Models face -Z so yaw matches the camera.
// Each character is ONE merged mesh (toon pass + ink hull = 2 draws, plus its
// shadow): every vertex carries its part index in the colour alpha, and the
// vertex shader poses the parts from a small per-instance uniform array.
import * as pc from 'playcanvas';
import {
  type Geo,
  box,
  sphere,
  cylinder,
  capsule,
  ring,
  quad,
  make,
  merge as mergeGeo,
  trs,
  quatXYZ,
  toMesh,
} from '../geo';
import {
  device,
  draw,
  meshEntity,
  toonPartsMat,
  outlinePartsMat,
  makeUnlit,
  canvasTexture,
  freeTexture,
  setRot,
  rgb,
  WORLD,
  CHIBI_PARTS,
  SURVIVOR_PARTS,
} from './gfx';
import { SurvivorLegs, LEG_LINK, SOLE } from './survivor-legs';
import { SURVIVORS, type SurvivorLook } from '../../../shared/constants';
import { Horde, type HordeItem } from './horde';
import {
  type BossKind,
  type BossRig,
  BOSS_RIG,
  BOSS_AABB,
  SNORER_AABB,
  isBossKind,
  bossGeo,
  bellRaised,
  snorerLayout,
} from './bossmodels';
import { BACT, BFLAG, SNORER, auxAct, auxFlags } from '../../../shared/bosses';
import { TFACT, UBACT, tfAct } from '../../../shared/specials';

export type HairStyle = SurvivorLook['style'] | 'bald' | 'mess' | 'hood';
export type ZombieKind =
  | 'walker'
  | 'leaper'
  | 'puffer'
  | 'brute'
  | 'charger'
  | 'drooler'
  | 'alarm'
  | 'snatcher'
  | 'piggyback'
  | 'weeper'
  | 'tinpot'
  | 'raincoat'
  | 'underbed'
  | 'hardhat'
  | 'toothfairy'
  | 'floatie'
  | BossKind;
/** What sets one walker apart from the next (they all went to bed as somebody). */
export type WalkerExtra = 'teddy' | 'bandage' | 'bow' | 'badge' | 'phones' | 'specs';
export interface ChibiLook {
  skin: number;
  shirt: number;
  pants: number;
  hair: number;
  style: HairStyle;
  zombie?: ZombieKind;
  eye?: number;
  extra?: WalkerExtra;
  /** Pillow Pile: 0 large, 1 medium, 2 small (fewer pillows on top; the type's scale does the rest). */ size?: number;
}
export type Pose =
  | 'idle'
  | 'doze'
  | 'rubEyes'
  | 'shuffle'
  | 'climb'
  | 'alert'
  | 'run'
  | 'aim'
  | 'attack'
  | 'stagger'
  | 'windup'
  | 'leap'
  | 'down'
  | 'charge'
  | 'pin'
  | 'ring'
  | 'sit'
  | 'swing'
  | 'slash'
  | 'chop'
  /** Survivors with their hands busy (a teammate seen reloading, patching up or reviving someone). */
  | 'reload'
  /** Survivors: a throw drawn back (aiming it, or winding up), the throw flung, a shove. */
  | 'lob'
  | 'toss'
  | 'shove'
  | 'ride'
  | 'heal'
  | 'revive'
  /** Chapter 5 survivors: a drum on the left shoulder, an eye to the scope, an ankle held by an Under-Bed. */
  | 'carry'
  | 'scope'
  | 'rooted';

const HEAD_Y = 1.06;
// The primitives every look is built from. Lower-poly balls for detail, by size on screen: a horde draws every
// vertex of every zombie twice (toon + ink). `let`: a zombie's far mesh is built from the coarse set (see `coarse`).
const NEAR_PRIMS = {
  ball: sphere(18, 12),
  mid: sphere(12, 8),
  bit: sphere(8, 6),
  nub: sphere(6, 4),
  dome: sphere(18, 8, Math.PI / 2),
  hood: sphere(18, 10, Math.PI * 0.68),
  cone: cylinder(8, 0, 1),
  hoop: cylinder(12),
};
/**
 * The far set (horde.ts LOD_PX): past the switch a pixel covers 3 cm or more, so a 10-sided head reads as round as an
 * 18-sided one (its facets bulge under 2 cm, under a pixel), and `put` parts under FAR_DROP are dropped outright.
 * About 60% fewer triangles a zombie (`npm run check:horde` prints it).
 */
const FAR_PRIMS: typeof NEAR_PRIMS = {
  ball: sphere(10, 7),
  mid: sphere(7, 5),
  bit: sphere(5, 4),
  nub: sphere(4, 3),
  dome: sphere(10, 4, Math.PI / 2),
  hood: sphere(10, 6, Math.PI * 0.68),
  cone: cylinder(5, 0, 1),
  hoop: cylinder(7),
};
/** geo.ts `merge`, leaving out the empty pieces a far build makes of dropped details (an empty piece would cost the rest their normals). */
const merge = (list: Geo[]): Geo => mergeGeo(list.filter((g) => g.pos.length > 0));
/** In a far build, a `put` part whose largest scale is under this (m, model space: a ball's radius, a box's side) is left out: under two pixels across at LOD distance. */
const FAR_DROP = 0.025;
let { ball, mid, bit, nub, dome, hood, cone, hoop } = NEAR_PRIMS;
/** Building a far mesh (see `coarse`). */
let farBuild = false;
/** Segments for a primitive made on the spot: about half as many in a far build. */
const sg = (n: number): number => (farBuild ? Math.max(6, Math.round(n * 0.5)) : n);
/** `build` run with the far primitive set, tiny parts dropped: a zombie look's far mesh. */
function coarse<T>(build: () => T): T {
  ({ ball, mid, bit, nub, dome, hood, cone, hoop } = FAR_PRIMS);
  farBuild = true;
  try {
    return build();
  } finally {
    ({ ball, mid, bit, nub, dome, hood, cone, hoop } = NEAR_PRIMS);
    farBuild = false;
  }
}
const cube = box();
const shadowMesh = toMesh(device, make(ring(0, 0.36, 16)));
const SHADOW_ALPHA = 0.38;
const shadowMat = makeUnlit({ color: 0x0a0614, alpha: SHADOW_ALPHA, blend: 'normal' });
/** The instanced zombie draws (see horde.ts); built with the first zombie. */
let horde: Horde | null = null;
/** The horde, once there has been a zombie (its `stats`: what it drew last frame). For checks and `?debug`. */
export const zombieHorde = (): Horde | null => horde;
const LEAPER_TRIM = 0xffa13d,
  CLOCK_BRASS = 0xffd43b;
const DARK = 0x1a1226,
  STEEL = 0xaab0c4,
  IRON = 0x7d8399,
  SLATE = 0x54506e,
  CREAM = 0xfff3d6,
  GOO = 0xb8ff6a,
  TEAR = 0x8fd8ff;

/** `color` darkened (f < 1) or lightened (f > 1). */
function shade(color: number, f: number): number {
  const c = (v: number) => Math.min(255, Math.round(v * f));
  return (c((color >> 16) & 255) << 16) | (c((color >> 8) & 255) << 8) | c(color & 255);
}
/** A primitive placed, turned and scaled: centre, radii (or box size), then rotation. */
const put = (
  g: Geo,
  color: number,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy = sx,
  sz = sx,
  rx = 0,
  ry = 0,
  rz = 0,
): Geo =>
  farBuild && Math.max(sx, sy, sz) < FAR_DROP
    ? { pos: [], nor: [], col: [], uv: [], idx: [] }
    : make(g, color, trs(x, y, z, rx, ry, rz, sx, sy, sz));
/** An ellipsoid body section: radii and centre height. */
type Egg = [ex: number, ey: number, ez: number, cy: number];
/** A band round an egg at height `y` (belts, stripes, hems), `grow` times its girth there. */
function band(color: number, y: number, [ex, ey, ez, cy]: Egg, h = 0.03, grow = 1.04): Geo {
  const k = Math.sqrt(Math.max(0.04, 1 - ((y - cy) / ey) ** 2));
  return put(hoop, color, 0, y, 0, ex * k * grow, h, ez * k * grow);
}
/** Z of an egg's front surface at (x, y): where buttons, patches and badges sit. */
const front = (x: number, y: number, [ex, ey, ez, cy]: Egg): number =>
  -ez * Math.sqrt(Math.max(0.04, 1 - (x / ex) ** 2 - ((y - cy) / ey) ** 2));

// Part indices (vertex colour alpha / uParts slot).
const BODY = 0,
  HEAD = 1,
  ARM_L = 2,
  ARM_R = 3,
  LEG_L = 4,
  LEG_R = 5,
  SHIN_L = 6,
  SHIN_R = 7,
  SHOE_L = 8,
  SHOE_R = 9;
// Root-space box that holds every pose (down, leap, raised arms) of every type.
const POSE_AABB = new pc.BoundingBox(new pc.Vec3(0, 0.7, 0), new pc.Vec3(1.1, 1.05, 1.05));

const cache = new Map<string, pc.Mesh>();
/** One merged mesh for a look: [geometry, part index] pairs, each in its part's local space. */
function cachedChibi(key: string, build: () => [Geo, number][], aabb = POSE_AABB): pc.Mesh {
  let m = cache.get(key);
  if (!m) {
    const parts = build();
    const alpha: number[] = [];
    for (const [g, i] of parts) for (let v = 0; v < g.pos.length / 3; v++) alpha.push(i);
    m = toMesh(device, merge(parts.map(([g]) => g)), true, alpha);
    m.aabb = aabb;
    cache.set(key, m);
  }
  return m;
}

/** Eyebrows: 1 = scowling (inner ends down), -1 = woeful (inner ends up). */
function brows(skin: number, tilt: number): Geo[] {
  const c = shade(skin, 0.45);
  return [
    put(cube, c, -0.135, 0.135, -0.315, 0.15, 0.035, 0.05, 0, 0, -0.38 * tilt),
    put(cube, c, 0.14, 0.12, -0.32, 0.11, 0.03, 0.05, 0, 0, 0.38 * tilt),
  ];
}

function headGeo(l: ChibiLook): Geo {
  const parts: Geo[] = [make(ball, l.skin, trs(0, 0, 0, 0, 0, 0, 0.36, 0.335, 0.35))];
  const dark = DARK,
    z = l.zombie;
  if (z) {
    const glow = l.eye ?? 0xfff3a8,
      sunk = shade(l.skin, 0.62);
    // Mismatched goggly eyes in sunken sockets + a toothy grin.
    if (l.extra !== 'specs') {
      parts.push(put(mid, sunk, -0.135, -0.015, -0.283, 0.118, 0.128, 0.05));
      parts.push(put(bit, sunk, 0.14, 0.005, -0.288, 0.086, 0.092, 0.04));
    }
    parts.push(put(mid, glow, -0.135, 0.0, -0.3, 0.095, 0.105, 0.05));
    parts.push(put(mid, glow, 0.14, 0.02, -0.305, 0.065, 0.07, 0.04));
    parts.push(put(bit, dark, -0.125, -0.01, -0.345, 0.028, 0.028, 0.02));
    parts.push(put(nub, dark, 0.15, 0.03, -0.34, 0.022, 0.022, 0.02));
    parts.push(make(cube, 0x4a1630, trs(0, -0.16, -0.315, 0.1, 0, 0, 0.2, 0.07, 0.05)));
    parts.push(make(cube, 0xfff8ee, trs(-0.05, -0.135, -0.335, 0.1, 0, 0, 0.045, 0.04, 0.03)));
    parts.push(make(cube, 0xfff8ee, trs(0.045, -0.185, -0.33, 0.1, 0, 0, 0.045, 0.04, 0.03)));
    // A heavy lid drooping over the big eye (the wide-awake ones keep both eyes peeled), a nub of a nose, ears.
    if (z !== 'alarm' && z !== 'piggyback' && z !== 'weeper' && z !== 'underbed' && z !== 'snorer')
      parts.push(put(bit, shade(l.skin, 0.84), -0.135, 0.072, -0.305, 0.102, 0.052, 0.058, -0.2));
    if (z !== 'snatcher')
      parts.push(put(nub, shade(l.skin, 0.8), 0.01, -0.07, -0.345, 0.03, 0.024, 0.02));
    for (const sx of [-1, 1])
      parts.push(put(bit, l.skin, sx * 0.35, -0.02, 0.02, 0.05, 0.085, 0.06));
    parts.push(put(nub, shade(l.skin, 0.7), 0.365, -0.05, 0.02, 0.03, 0.04, 0.035)); // a bite out of one ear
  } else {
    for (const s of [-1, 1]) {
      parts.push(make(mid, dark, trs(s * 0.13, -0.02, -0.31, 0, 0, 0, 0.058, 0.082, 0.04)));
      parts.push(
        make(nub, 0xffffff, trs(s * 0.13 + 0.02, 0.015, -0.345, 0, 0, 0, 0.022, 0.026, 0.015)),
      );
      parts.push(
        make(bit, 0xff9bb0, trs(s * 0.22, -0.11, -0.27, 0, s * -0.6, 0, 0.05, 0.03, 0.012)),
      );
    }
    parts.push(make(bit, 0x8a3b4a, trs(0, -0.14, -0.325, 0, 0, 0, 0.03, 0.016, 0.012)));
  }
  // Small catchlights and sleepy cheek marks ride on the head mesh. Keep
  // them off masked specials and omit the sub-pixel parts in the far LOD.
  if (!farBuild && z === 'walker') {
    parts.push(
      put(nub, CREAM, -0.117, 0.001, -0.363, 0.009, 0.01, 0.006),
      put(nub, CREAM, 0.158, 0.038, -0.357, 0.007, 0.008, 0.005),
    );
    for (const side of [-1, 1]) {
      const dusk = shade(l.skin, 0.68);
      parts.push(
        put(
          bit,
          dusk,
          side * 0.19,
          -0.108,
          -0.278,
          0.051,
          0.017,
          0.011,
          0.28,
          -side * 0.64,
          0.12 * side,
        ),
        put(nub, dusk, side * 0.224, -0.139, -0.234, 0.012),
      );
    }
  }
  // Swept locks interrupt the straight edge of the hair dome. Each
  // ellipsoid follows the skull, with a lighter crest at the parting.
  if ((!z || z === 'walker') && ['mess', 'spiky', 'buns', 'bob'].includes(l.style)) {
    const fringe = l.style === 'bob' ? 0.023 : 0;
    parts.push(
      put(mid, l.hair, -0.119, 0.183 - fringe, -0.266, 0.157, 0.069, 0.074, 0.42, -0.24, 0.48),
      put(
        mid,
        shade(l.hair, 1.12),
        0.115,
        0.191 - fringe,
        -0.267,
        0.145,
        0.061,
        0.079,
        0.35,
        0.23,
        -0.52,
      ),
      put(bit, l.hair, 0.242, 0.118, -0.211, 0.063, 0.127, 0.061, 0.37, 0.12, 0.35),
    );
    if (!farBuild)
      parts.push(
        put(
          bit,
          shade(l.hair, 1.53),
          0.093,
          0.224 - fringe,
          -0.329,
          0.046,
          0.013,
          0.009,
          0.32,
          0.19,
          -0.52,
        ),
      );
  }
  const tilt = 0.32;
  switch (l.style) {
    case 'cap':
      parts.push(make(dome, l.hair, trs(0, 0.1, 0.02, tilt * 0.5, 0, 0, 0.375, 0.29, 0.37)));
      parts.push(make(cube, l.hair, trs(0, 0.2, -0.38, -0.12, 0, 0, 0.34, 0.035, 0.2)));
      break;
    case 'spiky':
      parts.push(make(dome, l.hair, trs(0, 0.01, 0.02, tilt, 0, 0, 0.38, 0.36, 0.37)));
      for (const [x, y, z, rz, rx] of [
        [0, 0.38, 0, 0, 0.2],
        [-0.17, 0.32, 0.02, 0.55, 0.2],
        [0.17, 0.32, 0.02, -0.55, 0.2],
        [-0.08, 0.3, 0.2, 0.2, 0.9],
        [0.1, 0.3, 0.2, -0.2, 0.9],
      ]) {
        parts.push(make(cone, l.hair, trs(x, y, z, rx, 0, rz, 0.09, 0.22, 0.09)));
      }
      break;
    case 'buns':
      parts.push(make(dome, l.hair, trs(0, 0.01, 0.02, tilt, 0, 0, 0.38, 0.36, 0.37)));
      for (const s of [-1, 1])
        parts.push(make(mid, l.hair, trs(s * 0.31, 0.27, 0.06, 0, 0, 0, 0.135)));
      break;
    case 'bob':
      parts.push(make(hood, l.hair, trs(0, 0.0, 0.03, tilt * 1.6, 0, 0, 0.39, 0.37, 0.38)));
      break;
    case 'hood':
      parts.push(make(hood, l.hair, trs(0, 0.0, 0.04, 0.62, 0, 0, 0.41, 0.4, 0.4)));
      break;
    case 'mess':
      parts.push(make(dome, l.hair, trs(0, 0.03, 0.03, tilt * 1.2, 0, 0.1, 0.375, 0.33, 0.36)));
      parts.push(make(cone, l.hair, trs(0.12, 0.34, 0.05, 0.2, 0, -0.7, 0.07, 0.2, 0.07)));
      parts.push(make(cone, l.hair, trs(-0.2, 0.28, 0.1, 0.4, 0, 0.9, 0.06, 0.16, 0.06)));
      if (z)
        parts.push(make(cone, l.hair, trs(-0.02, 0.33, -0.12, -0.5, 0, 0.15, 0.06, 0.15, 0.06))); // bed-head tuft
      break;
    case 'bald':
      break;
  }
  switch (l.extra) {
    case 'bandage':
      // Head wrapped in a bandage, a spot of red soaking through.
      parts.push(put(hoop, 0xf3efe6, 0, 0.15, 0, 0.365, 0.08, 0.355, 0.12, 0, 0.22));
      parts.push(put(hoop, 0xe3ddd0, 0, 0.19, 0, 0.345, 0.03, 0.335, 0.12, 0, 0.22));
      parts.push(put(nub, 0xe8413c, -0.2, 0.2, -0.27, 0.05, 0.04, 0.03));
      break;
    case 'bow':
      // A big bow, slipped sideways.
      for (const sx of [-1, 1])
        parts.push(
          put(bit, 0xff6b8a, 0.2 + sx * 0.085, 0.36, -0.02, 0.085, 0.065, 0.045, 0, 0, sx * -0.35),
        );
      parts.push(put(nub, 0xd94a6c, 0.2, 0.355, -0.03, 0.04));
      break;
    case 'phones':
      // Fell asleep with the headphones on.
      parts.push(put(hoop, SLATE, 0, 0.08, 0.02, 0.385, 0.05, 0.39, Math.PI / 2));
      for (const sx of [-1, 1]) {
        parts.push(
          put(hoop, 0xff6b6b, sx * 0.37, -0.02, 0.02, 0.115, 0.07, 0.115, 0, 0, Math.PI / 2),
        );
        parts.push(put(hoop, SLATE, sx * 0.405, -0.02, 0.02, 0.07, 0.02, 0.07, 0, 0, Math.PI / 2));
      }
      break;
    case 'specs':
      // Cracked glasses, and the toothbrush is still in.
      parts.push(put(hoop, dark, -0.135, 0.0, -0.3, 0.128, 0.03, 0.138, Math.PI / 2));
      parts.push(put(hoop, dark, 0.14, 0.02, -0.305, 0.098, 0.03, 0.104, Math.PI / 2));
      parts.push(put(cube, dark, 0.01, 0.015, -0.335, 0.09, 0.022, 0.02));
      for (const sx of [-1, 1])
        parts.push(put(cube, dark, sx * 0.325, 0.02, -0.14, 0.02, 0.022, 0.3));
      parts.push(put(cube, 0xffffff, -0.17, 0.05, -0.352, 0.012, 0.09, 0.008, 0, 0, 0.6));
      parts.push(put(cube, 0x4dd4c6, 0.13, -0.17, -0.4, 0.022, 0.022, 0.2, 0, -0.5, 0));
      parts.push(put(cube, 0xffffff, 0.085, -0.17, -0.325, 0.03, 0.04, 0.04, 0, -0.5, 0));
      break;
  }
  switch (z) {
    case 'snorer':
      // Fast asleep: both lids shut with a lash line under each, a walrus moustache over a mouth hanging open, stubble, a red nose.
      parts.push(
        put(mid, shade(l.skin, 0.9), -0.135, 0.0, -0.3, 0.112, 0.122, 0.07),
        put(mid, shade(l.skin, 0.9), 0.14, 0.02, -0.305, 0.082, 0.088, 0.06),
      );
      parts.push(
        put(cube, dark, -0.135, -0.03, -0.365, 0.15, 0.018, 0.02, 0, 0, 0.1),
        put(cube, dark, 0.14, -0.005, -0.36, 0.11, 0.018, 0.02, 0, 0, -0.1),
      );
      parts.push(
        put(bit, 0x4a1630, 0, -0.19, -0.3, 0.1, 0.085, 0.06),
        put(bit, 0xff8fab, 0.0, -0.225, -0.31, 0.06, 0.03, 0.04),
      );
      for (const sx of [-1, 1])
        parts.push(
          put(bit, 0x6a4a2a, sx * 0.085, -0.115, -0.33, 0.1, 0.045, 0.05, 0, 0, sx * -0.35),
        );
      parts.push(
        put(bit, 0xe8846a, 0.01, -0.07, -0.35, 0.05, 0.042, 0.04),
        put(bit, shade(l.skin, 0.8), 0, -0.26, -0.2, 0.2, 0.08, 0.14),
      );
      // The cap's front panel and its button: a trucker's foam cap, pushed back.
      parts.push(
        put(cube, CREAM, 0, 0.27, -0.3, 0.3, 0.17, 0.05, 0.35),
        put(nub, CREAM, 0, 0.4, 0.02, 0.035, 0.02, 0.035),
      );
      break;
    case 'hardhat': {
      // A yellow hard hat pulled down to the brows (the whole point of it), a ridge along the crown, a wide brim, a chin strap.
      const hat = 0xffd43b;
      parts.push(
        make(dome, hat, trs(0, 0.1, 0.0, 0, 0, 0, 0.395, 0.31, 0.385)),
        put(hoop, hat, 0, 0.11, -0.03, 0.44, 0.03, 0.46),
        put(cube, hat, 0, 0.14, -0.4, 0.4, 0.03, 0.14, -0.15),
      );
      parts.push(
        put(cube, shade(hat, 0.82), 0, 0.37, 0.0, 0.07, 0.1, 0.62),
        put(hoop, shade(hat, 0.82), 0, 0.14, -0.03, 0.4, 0.03, 0.39),
      );
      parts.push(put(cube, 0xfff5f5, 0, 0.23, -0.365, 0.11, 0.07, 0.03, 0.35)); // the site's sticker
      for (const sx of [-1, 1])
        parts.push(put(cube, SLATE, sx * 0.3, -0.12, -0.12, 0.02, 0.3, 0.035, 0, 0, sx * 0.25));
      parts.push(put(cube, SLATE, 0, -0.3, -0.2, 0.3, 0.03, 0.05), ...brows(l.skin, 0.6));
      break;
    }
    case 'underbed':
      // Wide awake and delighted: a grin from ear to ear, dust bunnies and a cobweb in the hair, a sock stuck to the hood.
      parts.push(put(cube, 0x4a1630, 0, -0.17, -0.31, 0.3, 0.1, 0.05, 0.1));
      for (const x of [-0.11, -0.04, 0.03, 0.1])
        parts.push(put(cube, 0xfff8ee, x, -0.14, -0.335, 0.05, 0.04, 0.03, 0.1));
      for (const [x, y, zz, r] of [
        [-0.22, 0.3, -0.12, 0.07],
        [0.18, 0.34, 0.02, 0.085],
        [0.02, 0.38, -0.16, 0.055],
        [0.3, 0.2, -0.1, 0.05],
      ]) {
        parts.push(
          put(bit, 0xcfc8d8, x, y, zz, r),
          put(nub, 0xe9e4f5, x + r * 0.5, y + r * 0.4, zz - r * 0.3, r * 0.5),
        );
      }
      parts.push(
        put(cube, 0xfff5f5, -0.3, 0.12, -0.16, 0.012, 0.22, 0.012, 0, 0, 0.5),
        put(cube, 0xfff5f5, -0.27, 0.16, -0.2, 0.012, 0.16, 0.012, 0, 0, -0.6),
      );
      parts.push(...brows(l.skin, -0.8));
      break;
    case 'leaper':
      // Scowl, fangs, a pointed hood with its drawstrings swinging.
      parts.push(...brows(l.skin, 1));
      for (const sx of [-1, 1]) {
        parts.push(put(cone, 0xfff8ee, sx * 0.075, -0.2, -0.33, 0.022, 0.07, 0.022, Math.PI));
        parts.push(
          put(cube, LEAPER_TRIM, sx * 0.1, -0.36, -0.23, 0.02, 0.17, 0.02, 0.15, 0, sx * 0.1),
        );
        parts.push(put(nub, 0xffd43b, sx * 0.11, -0.45, -0.245, 0.024));
      }
      parts.push(put(cone, l.hair, 0, 0.38, 0.2, 0.13, 0.26, 0.13, 0.95));
      // A 4 cm stripe round the hood's rim, in the hood's own tilted frame (see the 'hood' style above).
      parts.push(
        make(
          hoop,
          LEAPER_TRIM,
          new pc.Mat4().mul2(trs(0, 0, 0.04, 0.62), trs(0, -0.194, 0, 0, 0, 0, 0.366, 0.04, 0.357)),
        ),
      );
      break;
    case 'puffer':
      // Blown-out cheeks, a lolling tongue, boils on the scalp.
      for (const sx of [-1, 1])
        parts.push(put(bit, shade(l.skin, 1.08), sx * 0.24, -0.1, -0.2, 0.1, 0.09, 0.085));
      parts.push(put(bit, 0xff8fab, 0.03, -0.215, -0.34, 0.05, 0.03, 0.04));
      for (const [x, y, zz, r] of [
        [0.14, 0.29, -0.1, 0.05],
        [-0.2, 0.24, 0.05, 0.06],
        [0.02, 0.32, 0.12, 0.04],
      ]) {
        parts.push(put(nub, 0xe9f76a, x, y, zz, r));
        parts.push(put(nub, 0xffffff, x + 0.012, y + r * 0.6, zz - r * 0.5, r * 0.3));
      }
      break;
    case 'brute':
      // One heavy brow ridge, a jutting jaw with tusks, a scar through the small eye.
      parts.push(put(cube, shade(l.skin, 0.68), 0, 0.125, -0.285, 0.52, 0.085, 0.13, 0.22));
      parts.push(put(bit, shade(l.skin, 0.92), 0, -0.21, -0.2, 0.22, 0.1, 0.15));
      for (const sx of [-1, 1])
        parts.push(put(cone, 0xfff8ee, sx * 0.115, -0.115, -0.335, 0.032, 0.1, 0.032));
      parts.push(put(cube, shade(l.skin, 0.55), 0.21, 0.02, -0.285, 0.022, 0.24, 0.03, 0, 0, 0.35));
      break;
    case 'charger':
      // Sleep mask shoved up onto the forehead like a headband; still snoring, with a bubble on the nose.
      parts.push(
        make(cylinder(sg(18)), 0x2a1f4a, trs(0, 0.13, 0.0, -0.12, 0, 0, 0.375, 0.09, 0.365)),
      );
      for (const sx of [-1, 1]) {
        parts.push(
          make(bit, 0xff9bd0, trs(sx * 0.12, 0.15, -0.355, -0.1, 0, 0, 0.085, 0.05, 0.03)),
        );
        parts.push(put(cube, 0x2a1f4a, sx * 0.12, 0.14, -0.385, 0.09, 0.012, 0.01, -0.1)); // stitched-shut eyes on the mask
      }
      parts.push(put(bit, 0xbfe9ff, 0.07, -0.06, -0.41, 0.065));
      parts.push(put(nub, 0xffffff, 0.09, -0.03, -0.455, 0.018));
      parts.push(put(bit, shade(l.skin, 0.78), 0, -0.25, -0.2, 0.2, 0.08, 0.13)); // stubbly chin
      break;
    case 'drooler':
      // Hair curlers, puffed cheeks and a glowing rope of goo.
      for (const [x, zz, c] of [
        [-0.18, -0.05, 0xff8fb8],
        [0.0, 0.02, 0x8fd8ff],
        [0.18, -0.03, 0xff8fb8],
        [-0.09, 0.2, 0x8fd8ff],
        [0.11, 0.2, 0xff8fb8],
      ]) {
        const y = 0.4 - Math.abs(x) * 0.45;
        parts.push(
          make(cylinder(sg(10)), c, trs(x, y, zz - 0.02, 0, 0, Math.PI / 2, 0.075, 0.17, 0.075)),
        );
        parts.push(put(hoop, 0xfff5f5, x, y, zz - 0.02, 0.079, 0.03, 0.079, 0, 0, Math.PI / 2)); // the clip round each curler
      }
      for (const sx of [-1, 1])
        parts.push(make(bit, 0xb7e37a, trs(sx * 0.2, -0.12, -0.25, 0, 0, 0, 0.1, 0.085, 0.07)));
      parts.push(make(cone, GOO, trs(0.02, -0.3, -0.31, Math.PI, 0, 0, 0.05, 0.2, 0.05)));
      parts.push(make(bit, GOO, trs(0.02, -0.42, -0.31, 0, 0, 0, 0.055)));
      // More dribble at the corners of the mouth, and lashes over the big eye.
      parts.push(put(cone, GOO, -0.09, -0.24, -0.3, 0.03, 0.11, 0.03, Math.PI));
      parts.push(put(cone, GOO, 0.1, -0.22, -0.3, 0.025, 0.08, 0.025, Math.PI));
      for (const [x, rz] of [
        [-0.2, 0.5],
        [-0.135, 0],
        [-0.07, -0.5],
      ])
        parts.push(put(cube, dark, x, 0.135, -0.33, 0.014, 0.06, 0.014, 0, 0, rz));
      break;
    case 'toothfairy':
      // Lopsided gold headband with pearly tooth & teal star emblem, wide cheeky grin.
      parts.push(
        put(hoop, 0xffd43b, 0.02, 0.23, 0.01, 0.34, 0.045, 0.34, -0.15, 0, -0.22),
        put(cube, 0xfff8f4, 0.17, 0.34, -0.14, 0.06, 0.07, 0.035, 0, 0, -0.2),
        put(cube, 0x2bb3c2, 0.23, 0.38, -0.13, 0.05, 0.05, 0.035, 0, 0, 0.78),
        put(cube, 0x4a1630, 0, -0.18, -0.31, 0.22, 0.07, 0.04, 0.08),
        put(cube, 0xfff8f4, 0, -0.17, -0.325, 0.16, 0.025, 0.02, 0.08),
      );
      break;
    case 'floatie':
      // Swim goggles pushed onto the forehead + bright white zinc sunscreen across nose.
      parts.push(
        put(hoop, 0x2b2540, 0, 0.16, 0, 0.355, 0.042, 0.355, -0.14),
        put(cube, 0x2b2540, 0, 0.18, -0.355, 0.07, 0.024, 0.03),
        put(cube, 0xfff8f4, 0, -0.055, -0.35, 0.14, 0.042, 0.04),
      );
      for (const sx of [-1, 1])
        parts.push(
          put(
            cylinder(sg(12)),
            0x2b2540,
            sx * 0.125,
            0.19,
            -0.34,
            Math.PI / 2,
            0,
            0,
            0.085,
            0.042,
            0.085,
          ),
          put(
            cylinder(sg(12)),
            0x4fd4f0,
            sx * 0.125,
            0.19,
            -0.35,
            Math.PI / 2,
            0,
            0,
            0.068,
            0.044,
            0.068,
          ),
        );
      break;
    case 'alarm':
      // Floppy nightcap with a pompom and a fleecy trim; a bead of cold sweat.
      parts.push(make(cone, 0x5a7fe0, trs(0.08, 0.36, 0.08, -0.5, 0, -0.35, 0.3, 0.45, 0.3)));
      parts.push(make(mid, 0xfff3d6, trs(0.22, 0.5, 0.3, 0, 0, 0, 0.085)));
      parts.push(put(hoop, 0xfff3d6, 0.0, 0.2, 0.0, 0.33, 0.075, 0.325, -0.25, 0, -0.18));
      parts.push(put(hoop, 0x8fb4ff, 0.115, 0.4, 0.14, 0.2, 0.03, 0.2, -0.5, 0, -0.35));
      parts.push(put(nub, TEAR, 0.28, 0.1, -0.2, 0.03, 0.045, 0.03));
      break;
    case 'snatcher':
      // A long striped scarf wound round the neck, one end trailing: the lasso. A long nose poking over it.
      for (const [y, c, r] of [
        [-0.3, 0xff8fab, 0.3],
        [-0.24, 0xfff5f5, 0.31],
        [-0.18, 0xff8fab, 0.29],
      ] as const) {
        parts.push(make(cylinder(sg(16)), c, trs(0, y, 0.01, 0, 0, 0, r, 0.07, r)));
      }
      parts.push(make(cube, 0xff8fab, trs(0.2, -0.42, -0.2, 0.2, 0, -0.25, 0.1, 0.26, 0.04)));
      parts.push(make(cube, 0xfff5f5, trs(0.23, -0.57, -0.22, 0.2, 0, -0.25, 0.1, 0.06, 0.045)));
      parts.push(put(cube, 0xfff5f5, 0.195, -0.4, -0.2, 0.104, 0.05, 0.046, 0.2, 0, -0.25));
      for (const dx of [-0.035, 0, 0.035])
        parts.push(put(cube, 0xff8fab, 0.24 + dx, -0.625, -0.23, 0.02, 0.06, 0.02, 0.2, 0, -0.25));
      parts.push(put(cone, shade(l.skin, 0.85), 0, -0.07, -0.4, 0.04, 0.14, 0.04, -Math.PI / 2));
      parts.push(...brows(l.skin, -0.6));
      break;
    case 'piggyback':
      // Animal-onesie hood with round ears, a snout and button eyes; a wide open grin underneath.
      for (const sx of [-1, 1]) {
        parts.push(make(mid, 0xffb3d1, trs(sx * 0.24, 0.33, 0.02, 0, 0, 0, 0.11, 0.11, 0.06)));
        parts.push(make(bit, 0xff7fb0, trs(sx * 0.24, 0.33, -0.02, 0, 0, 0, 0.06, 0.06, 0.04)));
        parts.push(put(nub, dark, sx * 0.13, 0.275, -0.275, 0.026));
        parts.push(put(nub, 0x8a2f58, sx * 0.03, 0.34, -0.3, 0.014));
      }
      parts.push(put(hoop, 0xff7fb0, 0, 0.31, -0.27, 0.085, 0.06, 0.07, -0.71));
      parts.push(put(cube, 0x4a1630, 0, -0.175, -0.31, 0.25, 0.11, 0.05, 0.1));
      parts.push(put(bit, 0xff8fab, 0, -0.2, -0.33, 0.07, 0.03, 0.025));
      break;
    case 'weeper':
      // Long lank hair falling past the shoulders and over the eyes, tear streaks ending in fat drops.
      parts.push(make(cube, 0xe9e4f5, trs(-0.27, -0.28, 0.06, 0, 0, 0.08, 0.14, 0.5, 0.3)));
      parts.push(make(cube, 0xe9e4f5, trs(0.27, -0.28, 0.06, 0, 0, -0.08, 0.14, 0.5, 0.3)));
      parts.push(make(cube, 0xe9e4f5, trs(0, -0.26, 0.26, 0.1, 0, 0, 0.5, 0.56, 0.12)));
      for (const sx of [-1, 1]) {
        parts.push(make(cube, TEAR, trs(sx * 0.14, -0.13, -0.33, 0, 0, 0, 0.03, 0.13, 0.02)));
        parts.push(put(nub, TEAR, sx * 0.14, -0.21, -0.33, 0.032, 0.04, 0.025));
      }
      for (const [x, h, rz] of [
        [-0.22, 0.2, 0.12],
        [-0.02, 0.15, -0.05],
        [0.2, 0.24, -0.14],
      ])
        parts.push(put(cube, 0xe9e4f5, x, 0.27 - h / 2, -0.31, 0.15, h, 0.05, 0.3, 0, rz));
      break;
    case 'tinpot':
      // A saucepan jammed on as a helmet, handle sticking out the back, and a colander-grey visor rim.
      parts.push(make(cylinder(sg(16)), STEEL, trs(0, 0.2, 0.0, 0, 0, 0, 0.39, 0.3, 0.39)));
      parts.push(make(cylinder(sg(16)), IRON, trs(0, 0.06, 0.0, 0, 0, 0, 0.42, 0.045, 0.42)));
      parts.push(make(cube, SLATE, trs(0, 0.2, 0.52, 0, 0, 0, 0.07, 0.05, 0.34)));
      // A bright top rim, a row of dents across the front, the handle's rivets and hanging loop.
      parts.push(put(hoop, 0xc9cfe0, 0, 0.345, 0, 0.4, 0.022, 0.4));
      for (const a of [-0.75, -0.3, 0.2, 0.65])
        parts.push(
          put(
            nub,
            IRON,
            Math.sin(a) * 0.385,
            0.2 + Math.cos(a * 7) * 0.05,
            -Math.cos(a) * 0.385,
            0.035,
            0.03,
            0.02,
            0,
            -a,
          ),
        );
      for (const sx of [-1, 1]) parts.push(put(nub, 0xc9cfe0, sx * 0.02, 0.23, 0.4, 0.016));
      parts.push(put(hoop, 0xc9cfe0, 0, 0.2, 0.7, 0.045, 0.02, 0.045));
      parts.push(...brows(l.skin, 1));
      break;
    case 'raincoat':
      // Sou'wester brim over the hood, drawstring toggles, rain still dripping off it.
      parts.push(make(cylinder(sg(16)), 0xf2b90f, trs(0, 0.1, 0.04, 0.2, 0, 0, 0.47, 0.03, 0.47)));
      for (const sx of [-1, 1]) {
        parts.push(put(cube, SLATE, sx * 0.1, -0.34, -0.25, 0.016, 0.1, 0.016));
        parts.push(put(nub, SLATE, sx * 0.1, -0.4, -0.25, 0.024));
      }
      parts.push(put(cone, TEAR, 0.3, 0.0, -0.34, 0.022, 0.07, 0.022, Math.PI));
      parts.push(put(cone, TEAR, -0.38, 0.06, -0.2, 0.018, 0.05, 0.018, Math.PI));
      parts.push(put(nub, TEAR, 0.1, 0.19, -0.3, 0.03, 0.012, 0.03));
      break;
  }
  return merge(parts);
}

/** Twin-bell alarm clock held in the hand at the end of an arm of total length `len`. */
function clockGeo(len: number): Geo {
  const y = -len - 0.1,
    z = -0.04;
  const parts = [
    make(cylinder(sg(18)), CLOCK_BRASS, trs(0, y, z, Math.PI / 2, 0, 0, 0.17, 0.12, 0.17)),
    make(cylinder(sg(18)), 0xfff6dc, trs(0, y, z - 0.062, Math.PI / 2, 0, 0, 0.135, 0.01, 0.135)),
    make(cube, 0x1a1226, trs(0, y + 0.04, z - 0.07, 0, 0, 0, 0.018, 0.09, 0.01)),
    make(cube, 0x1a1226, trs(0.03, y, z - 0.07, 0, 0, 0, 0.065, 0.016, 0.01)),
    make(cube, 0xffd43b, trs(0, y + 0.19, z, 0, 0, 0, 0.02, 0.06, 0.02)),
    // Hour marks, the hub of the hands, a chrome bezel, the winding key on the back, the hammer between the bells.
    put(hoop, 0xfff0c2, 0, y, z - 0.05, 0.158, 0.03, 0.158, Math.PI / 2),
    put(hoop, 0xe8453c, 0, y, z + 0.035, 0.174, 0.03, 0.174, Math.PI / 2),
    put(nub, 0xe8453c, 0, y, z - 0.072, 0.016),
    put(cube, 0xffd43b, 0, y, z + 0.085, 0.09, 0.03, 0.014),
    put(cube, IRON, 0, y, z + 0.07, 0.02, 0.02, 0.03),
    put(nub, 0xffd43b, 0, y + 0.225, z, 0.03),
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2,
      big = i % 3 === 0;
    parts.push(
      put(
        cube,
        0x1a1226,
        Math.sin(a) * 0.108,
        y + Math.cos(a) * 0.108,
        z - 0.068,
        big ? 0.014 : 0.008,
        big ? 0.032 : 0.018,
        0.006,
        0,
        0,
        -a,
      ),
    );
  }
  for (const sx of [-1, 1]) {
    parts.push(
      make(dome, CLOCK_BRASS, trs(sx * 0.1, y + 0.15, z, 0, 0, sx * -0.5, 0.1, 0.095, 0.1)),
    );
    parts.push(
      make(cube, 0xb0303a, trs(sx * 0.1, y - 0.15, z, 0, 0, sx * 0.4, 0.025, 0.07, 0.025)),
    );
    parts.push(put(nub, 0xfff0c2, sx * 0.135, y + 0.215, z, 0.02));
    parts.push(put(nub, 0xb0303a, sx * 0.115, y - 0.19, z, 0.028, 0.016, 0.028));
  }
  // Blown up about its own centre: 0.41 across the face in model units, 0.37 m on the 0.9-scale Alarm Clock.
  const k = 1.2;
  return make(
    merge(parts),
    undefined,
    new pc.Mat4().mul2(trs(0, y, z, 0, 0, 0, k), trs(0, -y, -z)),
  );
}

function limbGeo(color: number, tip: number, r: number, len: number): Geo {
  // Hangs down from the pivot (origin) along -Y, with a contrasting hand/shoe.
  const total = len + 2 * r;
  return merge([
    make(capsule(r, len, sg(10), farBuild ? 3 : 4), color, trs(0, -total / 2, 0)),
    make(mid, tip, trs(0, -total + r * 0.6, 0, 0, 0, 0, r * 1.25, r * 1.1, r * 1.3)),
  ]);
}

/** Three claws on the end of an arm of radius `r` and total length `total`: `len` long, in `color`. */
function claws(r: number, total: number, len: number, color: number): Geo[] {
  return [-0.62, 0, 0.62].map((k) =>
    put(
      cone,
      color,
      k * r,
      -total - len * 0.3,
      -r * 0.5,
      r * 0.3,
      len,
      r * 0.3,
      Math.PI,
      0,
      k * 0.25,
    ),
  );
}

/** A zombie's arm (`side` -1 = left, 1 = right), hanging from the shoulder along -Y, palm side -Z. */
function zombieArm(l: ChibiLook, side: number, r: number, len: number): Geo {
  const z = l.zombie!,
    total = len + 2 * r,
    right = side > 0;
  const sleeved =
    z === 'raincoat' ||
    z === 'snatcher' ||
    z === 'alarm' ||
    z === 'piggyback' ||
    z === 'toothfairy' ||
    (z === 'charger' && !right);
  /** A band round the arm at `y`. */
  const cuff = (color: number, y: number, h = 0.035, grow = 1.16) =>
    put(hoop, color, 0, y, 0, r * grow, h, r * grow);
  if (z === 'charger' && right) {
    // The battering arm: burst out of its sleeve, bandaged at the forearm, knuckles like cobblestones.
    const R = 0.14,
      T = 0.3 + 2 * R,
      parts = [
        limbGeo(l.skin, l.skin, R, 0.3),
        put(hoop, l.shirt, 0, -0.07, 0, R * 1.17, 0.09, R * 1.17),
        put(hoop, shade(l.shirt, 0.7), 0, -0.12, 0, R * 1.2, 0.025, R * 1.2),
      ];
    for (const y of [-0.3, -0.355])
      parts.push(put(hoop, 0xf0d9e8, 0, y, 0, R * 1.07, 0.04, R * 1.07, 0, 0, 0.12));
    for (const x of [-0.095, -0.032, 0.032, 0.095])
      parts.push(put(bit, shade(l.skin, 0.84), x, -T + 0.03, -0.11, 0.042, 0.042, 0.05));
    parts.push(put(bit, shade(l.skin, 0.9), 0.06, -0.2, -0.1, 0.05, 0.09, 0.05)); // a vein standing out
    return merge(parts);
  }
  const hand = z === 'piggyback' ? shade(l.shirt, 0.82) : l.skin;
  const parts = [limbGeo(sleeved ? l.shirt : l.skin, hand, r, len)];
  // Bare arms keep the stump of a short sleeve at the shoulder; long sleeves end in a cuff.
  if (sleeved)
    parts.push(
      cuff(
        z === 'raincoat'
          ? shade(l.shirt, 0.8)
          : z === 'alarm'
            ? 0xdbe7ff
            : z === 'piggyback'
              ? 0xffd0e4
              : z === 'toothfairy'
                ? 0xf08fb2
                : shade(l.shirt, 1.3),
        -total + r * 1.75,
      ),
    );
  else if (z !== 'puffer' && z !== 'brute')
    parts.push(
      put(mid, l.shirt, 0, -r * 0.75, 0, r * 1.32, r * 1.25, r * 1.32),
      cuff(shade(l.shirt, 0.78), -r * 1.7, 0.025, 1.3),
    );
  // Hands: claws for most (long and red-tipped on the Weeper, hooked on the Leaper), mitts on the onesie.
  const mitt = z === 'tinpot' && right;
  if (z === 'weeper') parts.push(...claws(r, total, r * 2.6, 0xff4d6d));
  else if (z === 'leaper') parts.push(...claws(r, total, r * 1.9, 0x2a2440));
  else if (z === 'snatcher') parts.push(...claws(r, total, r * 1.9, shade(l.skin, 0.8)));
  else if (z !== 'piggyback' && !mitt)
    parts.push(...claws(r, total, r * (z === 'puffer' ? 0.7 : 1.15), CREAM));
  switch (z) {
    case 'walker':
      if (l.extra === 'teddy' && !right) {
        // Dragging a teddy bear by one leg.
        const y = -total,
          fur = 0xb07a4a;
        parts.push(
          put(nub, fur, 0.0, y - 0.03, 0, 0.026, 0.05, 0.026),
          put(nub, fur, 0.055, y - 0.07, 0, 0.026, 0.045, 0.026, 0, 0, 0.9),
        );
        parts.push(
          put(bit, fur, 0.01, y - 0.13, 0, 0.062, 0.07, 0.052),
          put(bit, fur, 0.01, y - 0.225, 0, 0.058),
        );
        parts.push(
          put(nub, 0xe8c79a, 0.01, y - 0.14, -0.04, 0.035, 0.04, 0.02),
          put(nub, 0xe8c79a, 0.01, y - 0.235, -0.045, 0.028, 0.022, 0.022),
        );
        for (const sx of [-1, 1])
          parts.push(
            put(nub, fur, 0.01 + sx * 0.048, y - 0.275, 0, 0.024),
            put(nub, DARK, 0.01 + sx * 0.022, y - 0.215, -0.052, 0.009),
            put(nub, fur, 0.01 + sx * 0.07, y - 0.12, 0, 0.022, 0.04, 0.022, 0, 0, sx * 0.9),
          );
      }
      if (l.extra === 'badge' && right)
        parts.push(
          cuff(0x2b2540, -total + r * 1.9, 0.03, 1.12),
          put(cube, CREAM, 0, -total + r * 1.9, -r * 1.1, 0.045, 0.045, 0.02),
        ); // wristwatch
      break;
    case 'brute':
      // Broken shackles, with a couple of links still swinging, and scarred knuckles.
      parts.push(
        cuff(IRON, -total + r * 2.1, 0.07, 1.14),
        cuff(STEEL, -total + r * 2.1, 0.02, 1.2),
      );
      parts.push(
        put(hoop, IRON, side * r * 1.15, -total + r * 1.6, 0, 0.03, 0.05, 0.022),
        put(hoop, STEEL, side * r * 1.15, -total + r * 1.05, 0, 0.022, 0.05, 0.03),
      );
      for (const x of [-0.07, 0, 0.07])
        parts.push(put(bit, shade(l.skin, 0.82), x, -total + 0.02, -0.085, 0.036, 0.036, 0.045));
      parts.push(
        put(cube, shade(l.skin, 0.6), side * -0.02, -0.14, -r, 0.02, 0.12, 0.02, 0, 0, 0.5),
      );
      break;
    case 'leaper':
      parts.push(cuff(LEAPER_TRIM, -r * 2.3, 0.04, 1.24)); // hoodie sleeves shoved up past the elbow, orange cuffs
      break;
    case 'alarm':
      for (const y of [-r * 1.2, -r * 2.6]) parts.push(cuff(0xdbe7ff, y, 0.025, 1.06)); // pyjama stripes
      break;
    case 'toothfairy':
      for (const y of [-r * 1.1, -r * 2.4]) parts.push(cuff(0x8fd8ff, y, 0.025, 1.08));
      break;
    case 'snatcher':
      parts.push(put(bit, 0xc9a04a, 0, -total * 0.5, r * 0.75, r * 0.75, r * 1.1, r * 0.4)); // elbow patch
      break;
    case 'tinpot':
      if (mitt) {
        // An oven mitt.
        parts.push(
          put(mid, 0xff8fab, 0, -total + r * 0.2, 0, r * 1.75, r * 1.9, r * 1.6),
          put(bit, 0xff8fab, -r * 1.5, -total + r * 0.9, 0, r * 0.7, r * 0.9, r * 0.7),
        );
        parts.push(
          cuff(0xfff5f5, -total + r * 2.0, 0.045, 1.6),
          put(nub, 0xfff5f5, 0, -total + r * 0.1, -r * 1.5, r * 0.5),
        );
      } else {
        // A wooden spoon to bang the pot with.
        parts.push(
          put(hoop, 0xc9a04a, 0, -total - 0.15, -0.015, 0.018, 0.34, 0.018),
          put(bit, 0xdcb766, 0, -total - 0.36, -0.015, 0.055, 0.075, 0.028),
          put(bit, 0xa07c30, 0, -total - 0.36, -0.03, 0.038, 0.055, 0.016),
        );
      }
      break;
    case 'raincoat':
      parts.push(put(nub, SLATE, 0, -total + r * 1.75, -r * 1.2, 0.02)); // cuff stud
      break;
    case 'hardhat':
      // A reflective band round the sleeve stump, a work glove.
      parts.push(
        cuff(0xdfe6f0, -r * 1.25, 0.03, 1.36),
        put(mid, 0xc9a04a, 0, -total + r * 0.5, 0, r * 1.45, r * 1.3, r * 1.5),
        cuff(0x8a6a4a, -total + r * 1.7, 0.03, 1.35),
      );
      break;
    case 'underbed':
      parts.push(cuff(0xf2a6c8, -total + r * 1.9, 0.035, 1.25)); // a frayed pink cuff
      break;
  }
  return merge(parts);
}

/** A zombie's leg and whatever it went to bed (or out) wearing on that foot. */
function zombieLeg(l: ChibiLook, side: number): Geo {
  const z = l.zombie!,
    r = 0.085;
  /** A slipper pulled over the foot. */
  const slipper = (c: number) => put(bit, c, 0, -0.262, -0.04, 0.11, 0.072, 0.15);
  const toes = (c: number) =>
    [-0.055, 0, 0.055].map((x) => put(nub, c, x, -0.277, -0.105, 0.03, 0.028, 0.034));
  const cuff = (color: number, y: number, h = 0.03, grow = 1.14) =>
    put(hoop, color, 0, y, 0, r * grow, h, r * grow);
  const parts = [
    limbGeo(
      l.pants,
      z === 'raincoat'
        ? 0x2a3a4a
        : z === 'snatcher'
          ? 0x3a2f2f
          : z === 'piggyback'
            ? shade(l.pants, 0.82)
            : l.skin,
      r,
      0.13,
    ),
  ];
  switch (z) {
    case 'raincoat':
      // Wellies, turned down at the top, with a pale sole.
      parts.push(
        put(bit, 0x2a3a4a, 0, -0.262, -0.04, 0.108, 0.07, 0.145),
        cuff(0x2a3a4a, -0.15, 0.09, 1.16),
        cuff(0x4a6a8a, -0.11, 0.025, 1.24),
        put(hoop, 0xdfe6f0, 0, -0.325, -0.035, 0.105, 0.02, 0.14),
      );
      break;
    case 'snatcher':
      // Long scuffed loafers and one striped sock showing.
      parts.push(
        put(bit, 0x3a2f2f, 0, -0.268, -0.07, 0.095, 0.06, 0.185),
        cuff(side < 0 ? 0xff8fab : 0xfff5f5, -0.19, 0.03, 1.08),
        cuff(0xfff5f5, -0.16, 0.02, 1.08),
      );
      break;
    case 'drooler':
      // Fluffy slippers with a pompom.
      parts.push(
        slipper(0xff9bd0),
        put(bit, 0xfff5f5, 0, -0.215, -0.14, 0.048),
        cuff(0xfff5f5, -0.2, 0.035, 1.2),
      );
      break;
    case 'charger':
      // Tartan carpet slippers.
      parts.push(
        slipper(0x7a4a3a),
        cuff(0xf0d9e8, -0.215, 0.03, 1.2),
        put(cube, 0xc9a04a, 0, -0.215, -0.13, 0.13, 0.02, 0.02),
        put(cube, 0xc9a04a, 0, -0.225, -0.1, 0.02, 0.02, 0.14),
      );
      break;
    case 'alarm': {
      // Bunny slippers; pyjama stripes up the leg.
      parts.push(
        slipper(0xfff5f5),
        put(nub, 0xff8fab, 0, -0.255, -0.19, 0.02),
        cuff(0xdbe7ff, -0.12, 0.025, 1.06),
      );
      for (const sx of [-1, 1])
        parts.push(
          put(nub, 0xfff5f5, sx * 0.045, -0.17, -0.1, 0.026, 0.075, 0.02, -0.3, 0, sx * -0.3),
          put(nub, 0xff8fab, sx * 0.045, -0.17, -0.112, 0.012, 0.05, 0.01, -0.3, 0, sx * -0.3),
          put(nub, DARK, sx * 0.04, -0.235, -0.165, 0.012),
        );
      break;
    }
    case 'piggyback':
      parts.push(
        put(nub, 0x8a2f58, -0.03, -0.285, -0.1, 0.03, 0.02, 0.035),
        put(nub, 0x8a2f58, 0.03, -0.285, -0.1, 0.03, 0.02, 0.035),
      ); // trotters
      break;
    case 'brute':
      parts.push(
        ...toes(shade(l.skin, 0.85)),
        cuff(IRON, -0.17, 0.05, 1.18),
        cuff(shade(l.pants, 0.7), -0.11, 0.03, 1.2),
      );
      break;
    case 'leaper':
      // Clawed toes, a patched knee.
      for (const x of [-0.055, 0, 0.055])
        parts.push(put(cone, 0x2a2440, x, -0.285, -0.14, 0.022, 0.07, 0.022, -Math.PI / 2));
      parts.push(
        put(bit, shade(l.pants, 2.6), 0, -0.1, -0.075, 0.055, 0.06, 0.025),
        cuff(LEAPER_TRIM, -0.185, 0.035, 1.16),
      );
      break;
    case 'weeper':
    case 'puffer':
      parts.push(...toes(shade(l.skin, 0.9)));
      break;
    case 'toothfairy':
      // Striped pyjama leggings + pink ballet slippers with ankle ribbons.
      parts.push(
        cuff(0x8fd8ff, -0.1, 0.026, 1.08),
        cuff(0x8fd8ff, -0.18, 0.026, 1.08),
        cuff(0xffd6e3, -0.22, 0.022, 1.12),
        slipper(0xf08fb2),
      );
      break;
    case 'floatie':
      // Bare legs + teal flip-flops with coral straps.
      parts.push(
        put(cube, 0x2bb3c2, 0, -0.295, -0.045, 0.13, 0.032, 0.22),
        put(cube, 0xff5a5a, 0, -0.268, -0.075, 0.11, 0.022, 0.045),
      );
      break;
    case 'hardhat':
      // Steel-toed boots, laces, trousers tucked in.
      parts.push(
        put(bit, 0x4a3526, 0, -0.258, -0.045, 0.115, 0.08, 0.16),
        put(nub, 0x6a4a36, 0, -0.262, -0.15, 0.085, 0.06, 0.06),
        put(hoop, 0xe8dcc0, 0, -0.33, -0.04, 0.112, 0.02, 0.155),
        cuff(0x4a3526, -0.17, 0.06, 1.2),
        cuff(0xffd43b, -0.2, 0.014, 1.24),
      );
      break;
    case 'underbed':
      // The slippers that give it away: big, pink and fluffy, each with a pompom and a pair of button eyes. Half as big again as anyone else's.
      parts.push(
        put(mid, 0xff8fc4, 0, -0.25, -0.06, 0.15, 0.1, 0.2),
        put(bit, 0xfff5f5, 0, -0.17, -0.2, 0.065),
        cuff(0xfff5f5, -0.185, 0.045, 1.5),
        put(hoop, 0xd96a9c, 0, -0.335, -0.06, 0.14, 0.02, 0.19),
      );
      for (const sx of [-1, 1])
        parts.push(
          put(nub, DARK, sx * 0.05, -0.2, -0.235, 0.016),
          put(nub, 0xffb3d9, sx * 0.1, -0.19, -0.02, 0.05, 0.07, 0.03, 0, 0, sx * -0.4),
        );
      break;
    default:
      // Barefoot, pyjama legs frayed at the ankle. The walker with the teddy kept his slippers; the one with glasses, one sock.
      if (l.extra === 'teddy')
        parts.push(slipper(0x5a7fe0), put(bit, 0xfff5f5, 0, -0.22, -0.13, 0.04));
      else if (l.extra === 'specs' && side < 0)
        parts.push(
          put(bit, 0xfff5f5, 0, -0.255, -0.02, 0.112, 0.085, 0.14),
          cuff(0xff6b6b, -0.19, 0.025, 1.1),
        );
      else parts.push(...toes(shade(l.skin, 0.9)));
      parts.push(cuff(shade(l.pants, 0.75), -0.175, 0.03, 1.15));
  }
  return merge(parts);
}

function bodyGeo(l: ChibiLook): Geo {
  const z = l.zombie;
  if (z === 'puffer') {
    const E: Egg = [0.36, 0.33, 0.34, 0];
    const parts = [make(ball, l.shirt, trs(0, 0, 0, 0, 0, 0, 0.36, 0.33, 0.34))];
    // Boils (each with a shine on it), big and small, all the way round.
    // The four on the belly are big (about 0.12 m at the Puffer's 1.3 scale) and dark, so the front reads as blotched green; the rest stay pus-yellow.
    for (const [x, y, zz, s, c = 0xe9f76a] of [
      [0.2, 0.12, -0.24, 0.095, 0x4f8a3a],
      [-0.16, -0.05, -0.29, 0.09, 0x4f8a3a],
      [0.0, 0.22, -0.25, 0.08, 0x4f8a3a],
      [-0.26, 0.14, -0.1, 0.08],
      [0.28, -0.08, 0.0, 0.07],
      [0.0, 0.1, 0.3, 0.09],
      [0.15, -0.14, -0.26, 0.085, 0x4f8a3a],
      [-0.27, -0.12, 0.12, 0.06],
      [0.2, 0.16, 0.2, 0.065],
      [-0.12, 0.24, 0.14, 0.05],
      [0.31, 0.1, -0.08, 0.045],
    ]) {
      parts.push(make(s > 0.065 ? bit : nub, c, trs(x, y, zz, 0, 0, 0, s)));
      parts.push(put(nub, 0xffffff, x * 1.12, y * 1.12 + s * 0.45, zz * 1.12, s * 0.28));
    }
    // What is left of the pyjamas: a waistband cutting in, one braces strap, a stitched seam about to give, a belly button.
    parts.push(
      band(l.pants, -0.19, E, 0.07, 1.02),
      band(shade(l.pants, 0.75), -0.15, E, 0.02, 1.03),
    );
    parts.push(put(hoop, shade(l.pants, 0.8), 0, 0.02, 0, 0.366, 0.055, 0.346, 0, 0, 0.72));
    parts.push(
      put(cube, shade(l.shirt, 0.55), -0.07, 0.0, front(-0.07, 0, E) - 0.004, 0.018, 0.22, 0.02),
    );
    for (const y of [-0.07, 0, 0.07])
      parts.push(
        put(cube, shade(l.shirt, 0.55), -0.07, y, front(-0.07, y, E) - 0.006, 0.07, 0.016, 0.02),
      );
    parts.push(
      put(nub, shade(l.shirt, 0.6), 0.05, -0.09, front(0.05, -0.09, E), 0.026, 0.03, 0.02),
    );
    return merge(parts);
  }
  if (z === 'charger') {
    // Hulking dressing gown with a lopsided shoulder hump over the big arm.
    const E: Egg = [0.3, 0.27, 0.25, 0.02],
      trim = 0xf0d9e8;
    const parts = [
      make(ball, l.shirt, trs(0, 0.02, 0, 0, 0, 0, 0.3, 0.27, 0.25)),
      make(mid, l.shirt, trs(0.16, 0.17, 0.04, 0, 0, -0.3, 0.2, 0.17, 0.2)),
      make(mid, l.pants, trs(0, -0.13, 0, 0, 0, 0, 0.25, 0.14, 0.22)),
      // Cord belt tied in front with the ends hanging, quilted lapels, a hanky in the pocket, the hem.
      band(trim, -0.03, E, 0.05, 1.03),
      put(bit, trim, 0.02, -0.03, front(0.02, -0.03, E) - 0.02, 0.045, 0.04, 0.03),
      put(cube, trim, -0.01, -0.12, front(0, -0.1, E) - 0.012, 0.028, 0.14, 0.02, 0, 0, 0.12),
      put(cube, trim, 0.05, -0.1, front(0.05, -0.1, E) - 0.012, 0.028, 0.1, 0.02, 0, 0, -0.2),
      put(nub, trim, -0.02, -0.2, front(0, -0.14, E) - 0.012, 0.024),
      put(
        cube,
        shade(l.shirt, 0.72),
        -0.17,
        -0.11,
        front(-0.17, -0.11, E) - 0.003,
        0.1,
        0.085,
        0.02,
      ),
      put(nub, 0xfff5f5, -0.17, -0.06, front(-0.17, -0.07, E) - 0.006, 0.035, 0.03, 0.015),
      band(shade(l.shirt, 0.72), -0.2, E, 0.03, 1.05),
    ];
    for (const sx of [-1, 1])
      parts.push(
        put(
          cube,
          trim,
          sx * 0.075,
          0.1,
          front(sx * 0.075, 0.1, E) - 0.005,
          0.06,
          0.23,
          0.03,
          0,
          0,
          sx * 0.42,
        ),
      );
    return merge(parts);
  }
  const wide =
    z === 'brute' ? 1.45 : z === 'leaper' || z === 'drooler' || z === 'snatcher' ? 0.85 : 1;
  const E: Egg = [0.23 * wide, 0.25, 0.2 * (wide > 1 ? 1.25 : wide), 0.02];
  /** On the chest at (x, y), `out` proud of the cloth. */
  const at = (x: number, y: number, out = 0) => front(x, y, E) - out;
  if (z === 'tinpot') {
    // A baking tray strapped across the chest and a pot lid on the belly: the bulletproof front.
    const parts = [
      make(ball, l.shirt, trs(0, 0.02, 0, 0, 0, 0, 0.23, 0.25, 0.2)),
      make(mid, l.pants, trs(0, -0.13, 0, 0, 0, 0, 0.2, 0.13, 0.18)),
      make(cube, STEEL, trs(0, 0.04, -0.21, 0, 0, 0, 0.36, 0.3, 0.035)),
      make(cylinder(sg(14)), IRON, trs(0, 0.0, -0.235, Math.PI / 2, 0, 0, 0.11, 0.03, 0.11)),
      make(bit, 0xffd43b, trs(0, 0.0, -0.26, 0, 0, 0, 0.03)),
      // The tray's rolled edge and a dent, the straps holding it on, an apron bow at the back, a ladle through the belt.
      put(cube, 0xc9cfe0, 0, 0.19, -0.222, 0.38, 0.025, 0.045),
      put(cube, 0xc9cfe0, 0, -0.11, -0.222, 0.38, 0.025, 0.045),
      put(nub, IRON, 0.11, 0.12, -0.228, 0.04, 0.032, 0.008),
      band(SLATE, 0.13, E, 0.035, 1.05),
      band(SLATE, -0.05, E, 0.035, 1.05),
      put(hoop, STEEL, 0.0, 0.0, -0.238, 0.118, 0.012, 0.118, Math.PI / 2),
      put(hoop, 0xc9a04a, -0.2, 0.0, 0.1, 0.014, 0.26, 0.014, 0.25, 0, 0.1),
      put(bit, IRON, -0.215, -0.14, 0.07, 0.045, 0.035, 0.045),
    ];
    for (const sx of [-1, 1]) {
      for (const y of [0.15, -0.07]) parts.push(put(nub, SLATE, sx * 0.15, y, -0.232, 0.018));
      parts.push(
        put(bit, 0xfff5f5, sx * 0.055, -0.05, 0.2, 0.055, 0.035, 0.02, 0, 0, sx * -0.4),
        put(cube, 0xfff5f5, sx * 0.03, -0.13, 0.19, 0.03, 0.12, 0.015, 0, 0, sx * 0.15),
      );
    }
    return merge(parts);
  }
  if (z === 'weeper') {
    // Long nightdress, flared at the hem.
    const parts = [
      make(ball, l.shirt, trs(0, 0.02, 0, 0, 0, 0, 0.2, 0.25, 0.18)),
      make(cylinder(sg(14), 0.55, 1), l.shirt, trs(0, -0.17, 0, 0, 0, 0, 0.27, 0.26, 0.25)),
      // Lace at the hem, a sash, a red ribbon at the throat, the front of the skirt gone grey with tears.
      put(hoop, 0xe9e4f5, 0, -0.295, 0, 0.285, 0.03, 0.265),
      put(hoop, 0xdcd4ee, 0, -0.262, 0, 0.268, 0.012, 0.249),
      put(hoop, 0xdcd4ee, 0, -0.05, 0, 0.19, 0.035, 0.175),
      put(nub, 0xff4d6d, 0, 0.16, -0.15, 0.022),
      put(bit, 0xc9c2dc, 0.03, -0.17, -0.2, 0.09, 0.09, 0.03),
      put(nub, 0xc9c2dc, -0.08, -0.22, -0.215, 0.05, 0.05, 0.02),
    ];
    for (const sx of [-1, 1]) {
      parts.push(
        put(nub, 0xff4d6d, sx * 0.04, 0.165, -0.145, 0.035, 0.022, 0.015, 0, 0, sx * 0.4),
        put(cube, 0xff4d6d, sx * 0.02, 0.1, -0.165, 0.016, 0.09, 0.012, 0, 0, sx * 0.2),
      );
      for (const a of [0.5, 1.4, 2.3])
        parts.push(
          put(
            nub,
            0xe9e4f5,
            Math.sin(a) * 0.285 * sx,
            -0.315,
            -Math.cos(a) * 0.265,
            0.045,
            0.03,
            0.045,
          ),
        ); // scalloped hem
    }
    return merge(parts);
  }
  const parts = [
    make(ball, l.shirt, trs(0, 0.02, 0, 0, 0, 0, E[0], 0.25, E[2])),
    make(mid, l.pants, trs(0, -0.13, 0, 0, 0, 0, 0.2 * wide, 0.13, 0.18 * (wide > 1 ? 1.2 : wide))),
  ];
  // Survivors: a cream collar, bright in any chapter's light, so a shirt near the wall colour (Nori's lavender) still reads as a teammate.
  if (!z) {
    parts.push(band(CREAM, 0.17, E, 0.04, 1.06));
    return merge(parts);
  }
  const buttons = (color: number, ys: number[], x = 0, r = 0.022) => {
    for (const y of ys) parts.push(put(nub, color, x, y, at(x, y, 0.004), r, r, r * 0.7));
  };
  switch (z) {
    case 'walker': {
      // Pyjamas: buttons, a waistband, something spilt down the front, a rip showing the belly.
      // Contrasting piping on the pyjama collar and little ivory snaps.
      parts.push(band(shade(l.shirt, 0.65), 0.187, E, 0.042, 1.08));
      parts.push(band(CREAM, 0.174, E, 0.012, 1.09));
      buttons(CREAM, [0.125, 0.05, -0.03]);
      parts.push(band(shade(l.pants, 1.35), -0.09, E, 0.03, 1.03));
      parts.push(
        put(bit, shade(l.shirt, 0.72), -0.1, 0.1, at(-0.1, 0.1) + 0.012, 0.065, 0.055, 0.02),
        put(nub, shade(l.shirt, 0.72), -0.13, 0.02, at(-0.13, 0.02) + 0.012, 0.03, 0.04, 0.02),
      );
      parts.push(
        put(bit, l.skin, 0.12, -0.02, at(0.12, -0.02) + 0.016, 0.06, 0.045, 0.022),
        put(cube, shade(l.shirt, 0.6), 0.12, 0.025, at(0.12, 0.025), 0.1, 0.012, 0.02, 0, 0, 0.15),
      );
      if (l.extra === 'badge') {
        // Night shift: a name badge and a satchel on a strap.
        parts.push(
          put(cube, 0xfff5f5, 0.1, 0.1, at(0.1, 0.1, 0.006), 0.075, 0.05, 0.02),
          put(cube, 0xff6b6b, 0.1, 0.115, at(0.1, 0.115, 0.01), 0.075, 0.016, 0.02),
        );
        parts.push(
          put(hoop, 0x3a2f2f, 0, 0.03, 0, 0.222, 0.04, 0.2, 0, 0, 0.75),
          put(cube, 0x5a4a3a, -0.215, -0.11, 0.0, 0.09, 0.15, 0.17),
          put(cube, 0x3a2f2f, -0.225, -0.07, 0.0, 0.085, 0.07, 0.175),
        );
      }
      if (l.extra === 'bow')
        for (const sx of [-1, 1])
          parts.push(
            put(
              nub,
              0xfff5f5,
              sx * 0.07,
              0.19,
              at(sx * 0.07, 0.19, 0.01),
              0.06,
              0.03,
              0.03,
              0,
              0,
              sx * 0.5,
            ),
          ); // frilly collar
      if (l.extra === 'phones')
        parts.push(
          put(hoop, SLATE, 0.05, 0.02, at(0.05, 0.02, 0.004), 0.008, 0.3, 0.008, 0, 0, 0.2),
          put(cube, SLATE, 0.085, -0.13, at(0.085, -0.1, 0.01), 0.05, 0.07, 0.02),
        ); // the player on its lead
      break;
    }
    case 'leaper':
      // Hoodie: zip, kangaroo pocket, ribbed hem.
      parts.push(
        put(cube, shade(l.shirt, 1.7), 0, 0.07, at(0, 0.07, 0.002), 0.014, 0.26, 0.02),
        put(nub, LEAPER_TRIM, 0, 0.16, at(0, 0.16, 0.012), 0.018, 0.028, 0.012),
      );
      parts.push(
        put(cube, shade(l.shirt, 1.45), 0, -0.04, at(0, -0.04, 0.004), 0.2, 0.085, 0.03),
        band(shade(l.shirt, 1.45), -0.1, E, 0.035, 1.05),
      );
      break;
    case 'brute': {
      // A vest long since outgrown: two stretched stripes, a rope belt, slabs of shoulder, a scar down the chest.
      parts.push(
        band(shade(l.shirt, 1.35), 0.11, E, 0.035, 1.02),
        band(shade(l.shirt, 1.35), 0.0, E, 0.035, 1.02),
      );
      parts.push(
        band(0xc9a04a, -0.1, E, 0.04, 1.04),
        put(bit, 0xc9a04a, 0.06, -0.1, at(0.06, -0.1, 0.02), 0.04, 0.035, 0.03),
        put(cube, 0xc9a04a, 0.08, -0.17, at(0.08, -0.12, 0.02), 0.025, 0.11, 0.02, 0, 0, -0.2),
      );
      for (const sx of [-1, 1]) parts.push(put(mid, l.skin, sx * 0.27, 0.19, 0.0, 0.13, 0.1, 0.13));
      parts.push(
        put(
          cube,
          shade(l.skin, 0.6),
          -0.1,
          0.19,
          at(-0.1, 0.19, 0.004),
          0.02,
          0.13,
          0.02,
          0,
          0,
          0.5,
        ),
      );
      for (const k of [-1, 0, 1])
        parts.push(
          put(
            cube,
            shade(l.skin, 0.6),
            -0.1 + k * 0.022,
            0.19 + k * 0.04,
            at(-0.1, 0.19, 0.008),
            0.05,
            0.012,
            0.02,
            0,
            0,
            0.5,
          ),
        );
      break;
    }
    case 'drooler':
      // Nightgown: a frill at the hem, a pink bow, goo down the front.
      parts.push(band(0xfff5f5, -0.2, [0.2 * wide, 0.13, 0.18 * wide, -0.13], 0.035, 1.3));
      for (const sx of [-1, 1])
        parts.push(
          put(
            nub,
            0xff8fb8,
            sx * 0.04,
            0.16,
            at(sx * 0.04, 0.16, 0.006),
            0.04,
            0.025,
            0.02,
            0,
            0,
            sx * 0.5,
          ),
        );
      parts.push(put(nub, 0xd96a94, 0, 0.16, at(0, 0.16, 0.012), 0.018));
      parts.push(
        put(bit, GOO, 0.03, 0.06, at(0.03, 0.06) + 0.01, 0.055, 0.07, 0.02),
        put(nub, GOO, -0.05, -0.04, at(-0.05, -0.04) + 0.008, 0.035, 0.05, 0.02),
        put(cone, GOO, 0.03, -0.04, at(0.03, -0.04) - 0.004, 0.02, 0.08, 0.02, Math.PI),
      );
      break;
    case 'alarm':
      // Striped pyjamas, buttoned up, with a breast pocket.
      for (const y of [0.15, 0.06, -0.03]) parts.push(band(0xdbe7ff, y, E, 0.022, 1.015));
      parts.push(
        band(0x8fb4ff, -0.15, [0.2, 0.13, 0.18, -0.13], 0.02, 1.02),
        band(shade(l.pants, 0.8), -0.09, E, 0.025, 1.03),
      );
      buttons(0xfff5f5, [0.105, 0.015], 0, 0.02);
      parts.push(put(cube, 0x5a7fe0, 0.11, 0.1, at(0.11, 0.1, 0.002), 0.07, 0.06, 0.02));
      break;
    case 'snatcher':
      // Cardigan: a darker placket with brass buttons, two sagging pockets, a ribbed hem.
      parts.push(put(cube, shade(l.shirt, 0.65), 0, 0.02, at(0, 0.02, 0.003), 0.035, 0.26, 0.02));
      buttons(0xffd43b, [0.09, 0.01, -0.07], 0, 0.018);
      for (const sx of [-1, 1])
        parts.push(
          put(
            cube,
            shade(l.shirt, 0.7),
            sx * 0.1,
            -0.05,
            at(sx * 0.1, -0.05, 0.002),
            0.07,
            0.06,
            0.02,
          ),
        );
      parts.push(band(shade(l.shirt, 0.7), -0.1, E, 0.035, 1.05));
      break;
    case 'piggyback':
      // Onesie: pale tummy patch, a zip, a curly tail.
      parts.push(
        put(mid, 0xffd0e4, 0, -0.02, -0.15, 0.13, 0.17, 0.062),
        put(cube, 0xff7fb0, 0, 0.06, at(0, 0.06, 0.012), 0.012, 0.2, 0.02),
        put(nub, 0xffd43b, 0, 0.15, at(0, 0.15, 0.016), 0.02, 0.03, 0.012),
      );
      parts.push(
        put(nub, 0xff7fb0, 0, -0.12, 0.19, 0.03),
        put(nub, 0xff7fb0, 0.035, -0.09, 0.225, 0.028),
        put(nub, 0xff7fb0, 0.0, -0.06, 0.25, 0.024),
      );
      break;
    case 'hardhat': {
      // Hi-vis vest: orange over a grey work shirt, two silver-yellow reflective bands round it and one over each shoulder,
      // a tool belt with a hammer and a radio. Readable from the far end of a traffic jam.
      const VEST = 0xff7a1a,
        REFL = 0xf4ff6a;
      parts.push(make(ball, VEST, trs(0, 0.03, 0, 0, 0, 0, E[0] * 1.06, 0.225, E[2] * 1.08)));
      parts.push(
        band(REFL, 0.1, E, 0.035, 1.1),
        band(REFL, -0.02, E, 0.035, 1.1),
        band(0xdfe6f0, 0.1, E, 0.012, 1.115),
        band(0xdfe6f0, -0.02, E, 0.012, 1.115),
      );
      for (const sx of [-1, 1])
        parts.push(
          put(cube, REFL, sx * 0.1, 0.15, at(sx * 0.1, 0.15, 0.022), 0.04, 0.16, 0.03, 0.25),
        );
      parts.push(put(cube, shade(l.shirt, 0.8), 0, 0.04, at(0, 0.04, 0.026), 0.016, 0.3, 0.02)); // the vest's open front
      parts.push(
        band(0x5a4a3a, -0.1, E, 0.045, 1.08),
        put(cube, 0xffd43b, 0.02, -0.1, at(0.02, -0.1, 0.03), 0.05, 0.05, 0.02),
      );
      parts.push(
        put(cube, 0x8a6a4a, 0.2, -0.14, -0.03, 0.03, 0.16, 0.03),
        put(cube, STEEL, 0.2, -0.22, -0.045, 0.045, 0.045, 0.1),
        put(cube, 0x2b2540, -0.2, -0.1, -0.05, 0.05, 0.11, 0.08),
        put(cube, 0x2b2540, -0.2, 0.0, -0.03, 0.012, 0.1, 0.012),
      );
      break;
    }
    case 'underbed':
      // Pyjamas grey with dust, a patch on the belly, a cobweb strung shoulder to hip, a lost sock tucked in the waistband.
      buttons(0xf2a6c8, [0.15, 0.06, -0.03]);
      parts.push(
        band(shade(l.pants, 0.8), -0.09, E, 0.03, 1.03),
        put(bit, 0xf2a6c8, 0.1, -0.02, at(0.1, -0.02) + 0.012, 0.07, 0.06, 0.022),
      );
      parts.push(
        put(cube, 0xfff5f5, -0.06, 0.06, at(-0.06, 0.06, 0.006), 0.012, 0.3, 0.012, 0, 0, 0.7),
        put(cube, 0xfff5f5, -0.1, 0.02, at(-0.1, 0.02, 0.006), 0.012, 0.14, 0.012, 0, 0, -0.5),
      );
      for (const [x, y] of [
        [-0.15, 0.12],
        [0.14, 0.1],
        [0.05, -0.15],
      ])
        parts.push(put(nub, 0xcfc8d8, x, y, at(x, y, 0.01), 0.04, 0.035, 0.025));
      parts.push(
        put(cube, 0xff6b6b, -0.17, -0.12, at(-0.17, -0.09, 0.01), 0.05, 0.1, 0.03, 0, 0, 0.2),
      );
      break;
    case 'raincoat':
      // Slicker: flared skirt, toggles, a reflective band, pocket flaps.
      parts.push(
        put(cylinder(sg(14), 0.72, 1), l.shirt, 0, -0.13, 0, 0.26, 0.2, 0.235),
        put(hoop, shade(l.shirt, 0.82), 0, -0.225, 0, 0.268, 0.022, 0.242),
      );
      parts.push(
        band(0xdfe6f0, 0.07, E, 0.035, 1.03),
        put(cube, shade(l.shirt, 0.82), 0, 0.02, at(0, 0.02, 0.003), 0.02, 0.3, 0.02),
      );
      for (const y of [0.15, 0.02, -0.1])
        parts.push(
          put(cube, SLATE, 0.03, y, y < -0.05 ? -0.225 : at(0.03, y, 0.008), 0.06, 0.022, 0.02),
        );
      for (const sx of [-1, 1])
        parts.push(
          put(cube, shade(l.shirt, 0.82), sx * 0.12, -0.1, -0.205, 0.085, 0.03, 0.03, 0.1),
        );
      break;
    case 'toothfairy': {
      // Striped butter/sky pyjama top, frilly layered rose tutu, crooked cardboard+tinsel wings, oversized gold coin pouch.
      for (const y of [0.15, 0.06, -0.03]) parts.push(band(0x8fd8ff, y, E, 0.024, 1.02));
      parts.push(
        put(cylinder(sg(16), 0.34, 0.22), 0xf08fb2, 0, -0.11, 0, 0.38, 0.13, 0.34),
        put(cylinder(sg(16), 0.42, 0.26), 0xffd6e3, 0, -0.15, 0, 0.41, 0.08, 0.36),
        // Waist bow
        put(bit, 0xf08fb2, -0.05, -0.06, -0.22, 0.06, 0.035, 0.025, 0, 0, 0.4),
        put(bit, 0xf08fb2, 0.05, -0.06, -0.22, 0.06, 0.035, 0.025, 0, 0, -0.4),
        // Crooked cardboard & tinsel wings on back (+Z)
        put(cube, 0xd8c6ff, -0.22, 0.16, 0.24, 0.34, 0.24, 0.022, 0.15, -0.25, 0.42),
        put(cube, 0xffd43b, -0.23, 0.17, 0.255, 0.36, 0.03, 0.026, 0.15, -0.25, 0.42),
        put(cube, 0xd8c6ff, 0.21, 0.08, 0.24, 0.31, 0.22, 0.022, 0.12, 0.28, -0.25),
        put(cube, 0x9bf6ff, 0.22, 0.09, 0.255, 0.33, 0.03, 0.026, 0.12, 0.28, -0.25),
        // Oversized drawstring coin pouch at right hip/back
        put(mid, 0xffd43b, 0.24, -0.06, 0.14, 0.13, 0.16, 0.12),
        put(hoop, 0x8a6220, 0.24, 0.07, 0.14, 0.08, 0.028, 0.08),
        put(cone, 0xffd43b, 0.24, 0.11, 0.14, 0.08, 0.07, 0.08),
        put(cube, 0x2bb3c2, 0.26, -0.07, 0.255, 0.065, 0.075, 0.025),
      );
      break;
    }
    case 'floatie': {
      // Beach tank top + bold striped coral/cream inflatable swim ring around torso + white valve plug.
      for (const sx of [-1, 1])
        parts.push(put(cube, l.skin, sx * 0.13, 0.22, 0, 0.08, 0.06, 0.2, 0, 0, 0));
      const N = 12,
        ringR = 0.295;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2,
          c = i % 2 === 0 ? 0xff5a5a : 0xfff3b0;
        parts.push(
          put(mid, c, Math.cos(a) * ringR, -0.06, Math.sin(a) * ringR, 0.125, 0.11, 0.125, 0, -a),
        );
      }
      // White plastic air valve plug on front-right of ring
      parts.push(
        put(cylinder(sg(8)), 0xfff8f4, 0.23, 0.04, -0.2, 0, 0, 0, 0.028, 0.055, 0.028),
        put(nub, 0xfff8f4, 0.23, 0.075, -0.2, 0.032, 0.015, 0.032),
      );
      break;
    }
  }
  return merge(parts);
}

/** Everything a pose can set; `animate` eases the character toward it. Angles in radians, offsets in model units. */
const REST = {
  /** Legs: `leg` swings them opposite ways, `legB` both the same way, `limp` (0..1) shortens the right leg's swing, `legZ` splays them. */
  leg: 0,
  legB: 0,
  limp: 0,
  legZ: 0,
  /** Arms: swing forward/up (`aL`, `aR`) and out to the side (`aLz`, `aRz`; negative on the left is outward). */
  aL: 0,
  aR: 0,
  aLz: 0,
  aRz: 0,
  /** Head: nod (positive looks up), turn, tilt, and a size pulse. */
  headX: 0,
  headY: 0,
  headZ: 0,
  hs: 1,
  /** Torso: forward lean, shoulder twist, sideways roll, breadth and height pulses (breathing, jiggle). */
  lean: 0,
  twist: 0,
  bodyZ: 0,
  bw: 1,
  bh: 1,
  /** Whole character: pitch, lift, roll, vertical squash; `bob` is the step bounce (not eased). */
  rootX: 0,
  rootY: 0,
  rootZ: 0,
  squash: 1,
  bob: 0,
};
/** A pose target: REST's fields plus the two leg swings worked out from them (`legL`, `legR`). */
type Target = typeof REST & { legL: number; legR: number };
/**
 * Back to REST, field by field. Runs for every chibi every frame: a plain write per field on one fixed shape,
 * where `Object.assign` (and keyed `p[key]` stores) took a generic path that boxed each number afresh.
 */
function restTarget(T: Target): Target {
  T.leg = 0;
  T.legB = 0;
  T.limp = 0;
  T.legZ = 0;
  T.aL = 0;
  T.aR = 0;
  T.aLz = 0;
  T.aRz = 0;
  T.headX = 0;
  T.headY = 0;
  T.headZ = 0;
  T.hs = 1;
  T.lean = 0;
  T.twist = 0;
  T.bodyZ = 0;
  T.bw = 1;
  T.bh = 1;
  T.rootX = 0;
  T.rootY = 0;
  T.rootZ = 0;
  T.squash = 1;
  T.bob = 0;
  T.legL = 0;
  T.legR = 0;
  return T;
}
/** The eased values, in the order they are stepped. */
const EASED = [
  'legL',
  'legR',
  'legZ',
  'aL',
  'aR',
  'aLz',
  'aRz',
  'headX',
  'headY',
  'headZ',
  'hs',
  'lean',
  'twist',
  'bodyZ',
  'bw',
  'bh',
  'rootX',
  'rootY',
  'rootZ',
  'squash',
] as const;
/** The eased values at rest (a fresh chibi, and one reset for reuse). */
const EASED_REST = {
  legL: 0,
  legR: 0,
  legZ: 0,
  aL: 0,
  aR: 0,
  aLz: 0,
  aRz: 0,
  headX: 0,
  headY: 0,
  headZ: 0,
  hs: 1,
  lean: 0,
  twist: 0,
  bodyZ: 0,
  bw: 1,
  bh: 1,
  rootX: 0,
  rootY: 0,
  rootZ: 0,
  squash: 1,
};
const sin = Math.sin,
  cos = Math.cos,
  abs = Math.abs,
  pos = (v: number) => Math.max(0, v);
/** Now and then (about one second in seven) something in a zombie twitches: 0, briefly up to 1. */
const ticOf = (ph: number, phase: number): number => pos(sin(ph * 0.9 + phase) - 0.93) / 0.07;

const _seatHip = new pc.Vec3(),
  _seatKnee = new pc.Vec3(),
  _seatAnkle = new pc.Vec3(),
  _seatV = new pc.Vec3(),
  _seatLink = new pc.Vec3(0, -LEG_LINK, 0),
  _seatQ = new pc.Quat(),
  _seatWant = new pc.Quat();

export class Chibi implements HordeItem {
  readonly group = new pc.Entity('chibi');
  readonly root = new pc.Entity('root'); // tilts/squashes without touching the shadow; draws the merged mesh
  // Transform-only part nodes (not in the scene graph): their local transforms,
  // relative to root, are packed into `parts` for the vertex shader.
  readonly head = new pc.GraphNode();
  readonly body = new pc.GraphNode();
  readonly armL = new pc.GraphNode();
  readonly armR = new pc.GraphNode();
  readonly legL = new pc.GraphNode();
  readonly legR = new pc.GraphNode();
  private readonly nodes = [this.body, this.head, this.armL, this.armR, this.legL, this.legR];
  readonly parts: Float32Array;
  readonly survivorLegs: SurvivorLegs | null;
  phase = Math.random() * 10;
  punch = 0; // hit squash, decays to 0
  /** A survivor's look pitch (radians, + up): with a gun up ('aim', 'run', 'scope') the arms and head follow it. */
  aimPitch = 0;
  /**
   * A survivor's close-in swing, where the weapon points (remotes.ts MATE_SWINGS): yaw (radians, + to their left) and
   * pitch (radians, + tips it up). The 'swing' and 'slash' poses' arms follow it. Null: the pose plays on its own.
   */
  swingYaw: number | null = null;
  swingPitch = 0;
  private readonly headBaseY: number;
  private readonly bodyBaseY: number;
  /** Shoulder half-width and the head's resting scale. */
  private readonly armX: number;
  private readonly armY: number;
  private readonly headS: number;
  /** A signature boss (bossmodels.ts): which, and its pivots. Its part slots hold other things (see `placeBoss`). */
  private readonly boss: BossKind | null;
  private readonly rig: BossRig | null;
  /** Boss act (shared/bosses.ts auxAct) last posed, and seconds in it. */
  private act = 0;
  private actT = 0;
  /** The Snorer: an extra turn about his long axis (radians), for the roll down the bank when he is done for (remotes.ts). */
  spin = 0;
  /** An Under-Bed holding an ankle: metres (at its own scale) from its spot to its victim, set by remotes.ts; it slides out far enough for its hands to get there. */
  reach = 1.6;
  /** The root's turn about Y and its slide along Z (an Under-Bed lying under its prop; chibi.ts animate). Not eased. */
  private rootYaw = 0;
  private rootOff = 0;
  /** Bell Ringer: seconds left of the slam (set by bosses.ts on BFX.BELL_SLAM): the bell is driven into the floor. */
  slamT = 0;
  /** Counting Sheep: seconds left of a hurdle hop arc (set by bosses.ts on BFX.SHEEP_HOP). */
  hopT = 0;
  /** Seated weight (0..1) when a survivor is riding the Dream Wheel. */
  private seatW = 0;
  /** Bell Ringer: where the bell is in root space (eased), and where the pose wants it. */
  private readonly bellAt = { x: 0, y: 1.17, z: 0.44, rx: -0.18, rz: 0 };
  private readonly bellTo = { x: 0, y: 1.17, z: 0.44, rx: -0.18, rz: 0, k: 12 };
  /** What makes this one move unlike the next: how it carries its arms (0 both out, 1 one hanging + a limp, 2 hunched and low) and which way its head lolls. */
  private readonly style = Math.random() < 0.4 ? 0 : Math.random() < 0.5 ? 1 : 2;
  private readonly loll = (Math.random() - 0.5) * 0.5;
  private readonly tgt: Target = restTarget({ ...REST, legL: 0, legR: 0 });
  // Smoothed pose values (kept here so we never read rotations back from the engine).
  private p = { ...EASED_REST };
  /** The toon and ink draws (see `onScreen`); none when the horde draws it. */
  private readonly draws: pc.MeshInstance[] | null = null;
  readonly mesh: pc.Mesh;
  /** The coarse mesh the horde draws it with when far off (null: always `mesh`). */
  readonly far: pc.Mesh | null;
  /** Where the ring shadow lies (a transform only when the horde draws it). */
  readonly shadowNode: pc.GraphNode;
  // Horde bookkeeping (see HordeItem).
  private _visible = true;
  drawn = false;
  hordeAt = -1;
  lod = 0;

  /**
   * `instanced` (zombies): drawn by the horde, in a handful of draws for the whole crowd, rather than by
   * render components of its own. Such a chibi stays out of the scene graph: `group` and `root` only carry
   * its transforms, and `visible` (not `group.enabled`) shows and hides it.
   */
  constructor(
    readonly look: ChibiLook,
    readonly instanced = false,
  ) {
    const k = [
      look.skin,
      look.shirt,
      look.pants,
      look.hair,
      look.style,
      look.zombie ?? 'p',
      look.eye ?? 0,
      look.extra ?? '',
      look.size ?? 0,
    ].join('|');
    const z = look.zombie,
      boss = isBossKind(z) ? z : null,
      rig = boss ? BOSS_RIG[boss] : null;
    this.boss = boss;
    this.rig = rig;
    this.parts = new Float32Array((instanced ? CHIBI_PARTS : SURVIVOR_PARTS) * 12);
    this.survivorLegs = z ? null : new SurvivorLegs();
    if (this.survivorLegs) {
      const { shinL, shinR, shoeL, shoeR } = this.survivorLegs;
      this.nodes.push(shinL, shinR, shoeL, shoeR);
    }
    const armR = z === 'brute' ? 0.11 : z === 'drooler' ? 0.055 : 0.065;
    const armLen =
      z === 'leaper' || z === 'drooler' || z === 'weeper'
        ? 0.24
        : z === 'snatcher'
          ? 0.3
          : z === 'brute'
            ? 0.22
            : 0.15;
    const build = (): [Geo, number][] => {
      // Signature bosses: their own geometry in the same six part slots (bossmodels.ts).
      if (boss)
        return bossGeo(
          boss,
          {
            skin: look.skin,
            shirt: look.shirt,
            pants: look.pants,
            hair: look.hair,
            eye: look.eye ?? 0xfff3a8,
          },
          boss === 'pillow' ? { pos: [], nor: [], col: [], uv: [], idx: [] } : headGeo(look),
          look.size ?? 0,
        );
      if (!z) {
        const arm = merge([
            limbGeo(look.shirt, look.skin, armR, armLen),
            put(
              hoop,
              CREAM,
              0,
              -(armLen + 2 * armR) + armR * 1.75,
              0,
              armR * 1.18,
              0.035,
              armR * 1.18,
            ),
          ]),
          thigh = put(mid, look.pants, 0, -LEG_LINK / 2, 0, 0.085, 0.129, 0.09),
          shin = put(mid, look.pants, 0, -LEG_LINK / 2, 0, 0.076, 0.116, 0.078),
          shoe = put(mid, 0x2b2540, 0, 0, -0.025, 0.098, SOLE, 0.12);
        return [
          [bodyGeo(look), BODY],
          [headGeo(look), HEAD],
          [arm, ARM_L],
          [arm, ARM_R],
          [thigh, LEG_L],
          [thigh, LEG_R],
          [shin, SHIN_L],
          [shin, SHIN_R],
          [shoe, SHOE_L],
          [shoe, SHOE_R],
        ];
      }
      // Per-type arms: the Charger's huge battering arm, the Alarm Clock's clock, the Tinpot's spoon and oven mitt...
      const right = zombieArm(look, 1, armR, armLen);
      return [
        [bodyGeo(look), BODY],
        [headGeo(look), HEAD],
        [zombieArm(look, -1, armR, armLen), ARM_L],
        [z === 'alarm' ? merge([right, clockGeo(armLen + 2 * armR)]) : right, ARM_R],
        [zombieLeg(look, -1), LEG_L],
        [zombieLeg(look, 1), LEG_R],
      ];
    };
    // The horde's far mesh: the same look from the coarse primitives (bosses have their own geometry and keep theirs).
    // Made before the near one: of two meshes in one row of the draw order the newer is drawn first (gfx.ts DRAW), and
    // the near zombies should fill the depth buffer before the far ones are shaded.
    this.far = instanced && z && !boss ? cachedChibi(`${k}|far`, () => coarse(build)) : null;
    const mesh = cachedChibi(
      k,
      build,
      boss === 'snorer' ? SNORER_AABB : boss ? BOSS_AABB : POSE_AABB,
    );
    this.bodyBaseY = rig ? rig.bodyY : z === 'puffer' ? 0.62 : 0.55;
    this.headBaseY = rig ? rig.headY : z === 'puffer' ? 1.16 : HEAD_Y;
    this.headS = rig ? rig.headS : z === 'brute' ? 0.82 : z === 'charger' ? 0.9 : 1;
    this.armX = rig
      ? rig.armX
      : z === 'brute'
        ? 0.4
        : z === 'puffer'
          ? 0.37
          : z === 'charger'
            ? 0.33
            : 0.25;
    this.armY = rig ? rig.armY : 0.72;
    const lx = rig ? rig.legX : z === 'brute' ? 0.17 : 0.11;
    const hipY = z ? 0.33 : 2 * LEG_LINK + SOLE;
    this.legL.setLocalPosition(-lx, hipY, 0);
    this.legR.setLocalPosition(lx, hipY, 0);
    this.mesh = mesh;
    if (!instanced) {
      const meshInstances = [draw(mesh, toonPartsMat), draw(mesh, outlinePartsMat)];
      for (const mi of meshInstances) mi.setParameter('uParts[0]', this.parts);
      this.draws = meshInstances;
      this.root.addComponent('render', {
        meshInstances,
        castShadows: false,
        receiveShadows: false,
        layers: [WORLD],
      });
    }
    this.place(0);
    const shadow = (this.shadowNode = instanced
      ? new pc.GraphNode('shadow')
      : meshEntity(shadowMesh, shadowMat));
    const ss = rig ? rig.shadow : z === 'brute' || z === 'puffer' ? 1.5 : z === 'charger' ? 1.3 : 1;
    shadow.setLocalPosition(0, 0.03, 0);
    shadow.setLocalScale(ss, 1, ss);
    this.group.addChild(this.root);
    this.group.addChild(shadow);
    if (instanced) (horde ??= new Horde(shadowMesh, SHADOW_ALPHA)).add(this);
  }

  /** Shown or hidden (a pooled spare, one out in the fog). The horde's zombies use this; others may too. */
  get visible(): boolean {
    return this._visible;
  }
  set visible(v: boolean) {
    this._visible = v;
    if (!this.instanced) this.group.enabled = v;
  }

  /** Procedural pose. `t` is seconds, `dt` frame delta; `aux`: a boss's act and flags (ZombieSnap[7]), or for a survivor in a hands-busy pose 1 = walking. */
  animate(pose: Pose, t: number, dt: number, aux = 0): void {
    const ph = t + this.phase,
      kind = this.look.zombie,
      z = !!kind;
    const T = restTarget(this.tgt),
      style = this.style;
    const tic = ticOf(ph, this.phase);
    // An Under-Bed under its prop (aux: shared/specials.ts UBACT) lies flat, whatever its state says.
    let lying = false,
      offTo = 0;
    if (kind === 'underbed') {
      const mode = aux & 15,
        p = this.p;
      if (mode !== this.act) {
        // Hiding it lies on its back, feet out; grabbing, on its front, arms out. The turn between them is a snap
        // (bosses.ts covers it with a puff), and so is the turn onto its front before it gets up.
        if (mode === UBACT.HIDE) {
          p.rootX = Math.PI / 2;
          p.rootY = 0.2;
          this.rootYaw = Math.PI;
          this.rootOff = -0.24;
        } else {
          if (this.act === UBACT.HIDE || mode === UBACT.GRAB) {
            p.rootX = -Math.PI / 2;
            p.rootY = 0.2;
          }
          this.rootYaw = 0;
          if (mode === UBACT.GRAB) this.rootOff = 0.5;
        }
        this.act = mode;
      }
      lying = mode !== UBACT.OUT;
      if (mode === UBACT.HIDE) {
        // Only the slippers show: toes up, tapping, now and then a kick.
        offTo = -0.24;
        T.rootX = Math.PI / 2;
        T.rootY = 0.2;
        T.leg = sin(ph * 3.1) * 0.22 + tic * 0.5;
        T.legZ = 0.12;
        T.aL = T.aR = 0.2;
        T.headZ = sin(ph * 2) * 0.1;
      } else if (mode === UBACT.GRAB) {
        // Out to the shoulders, both hands round an ankle, hauling on it; the slippers drum on the floor behind.
        const tug = sin(ph * 9);
        offTo = Math.max(0.3, Math.min(1.15, this.reach - 1.32)) + tug * 0.05;
        T.rootX = -Math.PI / 2;
        T.rootY = 0.2;
        T.aL = T.aR = 2.95 + tug * 0.12;
        T.aLz = 0.16;
        T.aRz = -0.16;
        T.headX = 0.75;
        T.headZ = sin(ph * 13) * 0.12;
        T.leg = sin(ph * 12) * 0.5;
        T.hs = 1 + pos(tug) * 0.04;
      }
    }
    this.rootOff += (offTo - this.rootOff) * Math.min(1, dt * 10);
    if (this.boss) this.bossPose(this.boss, T, pose, ph, dt, aux);
    else if (lying) {
      /* posed above */
    } else if (kind === 'toothfairy' && tfAct(aux) === TFACT.TRIPPED) {
      // Tripped over her own tutu: sprawled sitting on the floor, legs splayed, arms flailing.
      T.rootY = -0.28;
      T.rootX = -0.78;
      T.lean = -0.35;
      T.legZ = 0.55;
      T.aL = 1.5 + sin(ph * 18) * 0.45;
      T.aR = 1.5 - sin(ph * 18) * 0.45;
      T.aLz = -0.5;
      T.aRz = 0.5;
      T.headZ = sin(ph * 12) * 0.26;
      T.headX = 0.35;
    } else
      switch (pose) {
        case 'idle': {
          const breath = sin(ph * 2.2);
          T.bob = breath * 0.012;
          T.aLz = -0.12;
          T.aRz = 0.12;
          if (!z) {
            T.headZ = sin(ph * 1.3) * 0.04;
            T.aL = T.aR = 0.05;
            T.bh = 1 + breath * 0.015;
            break;
          }
          T.bh = 1 + breath * 0.03;
          switch (kind) {
            case 'leaper':
              // Down on its haunches, hands on the floor, head snapping from side to side.
              T.squash = 0.86;
              T.lean = 0.55;
              T.rootY = -0.05;
              T.aL = T.aR = 0.95;
              T.aLz = -0.25;
              T.aRz = 0.25;
              T.legZ = 0.35;
              T.headX = 0.3;
              T.headY = sin(ph * 1.2) * 0.6;
              T.headZ = tic * 0.4;
              break;
            case 'puffer':
              // Swelling and sagging, arms shoved out by the belly, the odd hiccup.
              T.bw = 1 + sin(ph * 1.6) * 0.05;
              T.bh = 1 - sin(ph * 1.6) * 0.04;
              T.rootZ = sin(ph * 0.8) * 0.06;
              T.aL = T.aR = 0.15;
              T.aLz = -0.55;
              T.aRz = 0.55;
              T.headZ = sin(ph * 1.3) * 0.1;
              T.bob += tic * 0.05;
              T.squash = 1 + tic * 0.05;
              T.hs = 1 + tic * 0.06;
              break;
            case 'brute':
              // Knuckles hanging, shoulders heaving, the head swinging slowly round for something to hit.
              T.lean = 0.3;
              T.aL = T.aR = 0.45 + sin(ph * 1.5) * 0.06;
              T.aLz = -0.3;
              T.aRz = 0.3;
              T.bh = 1 + sin(ph * 1.5) * 0.05;
              T.bw = 1 + sin(ph * 1.5) * 0.03;
              T.headX = -0.15;
              T.headY = sin(ph * 0.5) * 0.3;
              T.headZ = sin(ph * 1.1) * 0.05;
              break;
            case 'charger': {
              // Asleep on its feet: the head sinks, sinks, and jerks back up.
              const n = (ph * 0.3) % 1,
                nod = n < 0.85 ? n / 0.85 : (1 - n) / 0.15;
              T.headX = -0.6 * nod;
              T.lean = 0.12 + nod * 0.25;
              T.aR = 0.15;
              T.aRz = 0.15;
              T.aL = 0.1;
              T.rootZ = -0.05 + sin(ph * 0.9) * 0.04;
              T.bh = 1 + sin(ph * 1.2) * 0.04;
              T.headZ = sin(ph * 0.9) * 0.08;
              break;
            }
            case 'drooler':
              // Swaying with the head lolled back, arms dangling.
              T.lean = -0.1;
              T.headX = 0.25;
              T.headZ = sin(ph * 0.9) * 0.3;
              T.bodyZ = sin(ph * 0.9) * 0.1;
              T.rootZ = sin(ph * 0.9) * 0.05;
              T.aL = sin(ph * 0.9 + 1) * 0.15;
              T.aR = -T.aL;
              break;
            case 'alarm':
              // Hugging the clock and looking over both shoulders, knees knocking.
              T.headY = sin(ph * 3.1) * 0.6;
              T.headZ = sin(ph * 2.3) * 0.06;
              T.aR = 1.15;
              T.aRz = -0.55;
              T.aL = 1.0;
              T.aLz = 0.5;
              T.lean = 0.25;
              T.leg = sin(ph * 14) * 0.08;
              T.squash = 0.97;
              break;
            case 'snatcher':
              // Standing tall, fiddling with the scarf, peering about.
              T.lean = -0.05;
              T.aR = 1.2 + sin(ph * 2) * 0.15;
              T.aRz = -0.6;
              T.aL = 0.05;
              T.headZ = sin(ph * 1.1) * 0.12;
              T.headY = sin(ph * 0.6) * 0.4;
              T.bodyZ = sin(ph * 1.1) * 0.05;
              break;
            case 'piggyback': {
              // Can't keep still: bouncing on the spot, arms waving.
              const hop = abs(sin(ph * 5));
              T.bob = hop * 0.06;
              T.squash = 0.93 + hop * 0.09;
              T.aL = 2.4 + sin(ph * 10) * 0.3;
              T.aR = 2.4 - sin(ph * 10) * 0.3;
              T.aLz = -0.5;
              T.aRz = 0.5;
              T.headZ = sin(ph * 5) * 0.2;
              T.legZ = 0.2;
              break;
            }
            default:
              // Commons: swaying on the spot, weight shifting, the head drifting round and now and then jerking up.
              T.lean = style === 2 ? 0.25 : 0.12;
              T.headZ = this.loll + sin(ph * 1.3) * 0.18;
              T.headY = sin(ph * 0.7 + this.phase) * 0.35;
              T.headX = -0.08 + tic * 0.3;
              T.aL = 0.25 + sin(ph * 1.7) * 0.1;
              T.aR = style === 1 ? 0.05 : 0.25 + sin(ph * 1.7 + 1) * 0.1;
              T.bodyZ = sin(ph * 1.1) * 0.06;
              T.rootZ = sin(ph * 1.1) * 0.03;
              T.leg = sin(ph * 1.1) * 0.05;
              if (kind === 'tinpot') {
                T.aL = 1.6 + sin(ph * 1.7) * 0.12;
                T.headY *= 0.4;
              } // spoon at the ready
          }
          break;
        }
        case 'doze': {
          // Chin sinks onto the chest, then lifts as the sleeper catches itself.
          const nod = (ph * 0.42) % 1;
          const dip = nod < 0.85 ? nod / 0.85 : (1 - nod) / 0.15;
          T.headX = -0.18 - dip * 0.48;
          T.headZ = this.loll + dip * 0.14;
          T.lean = 0.12 + dip * 0.22;
          T.aL = T.aR = 0.14;
          T.bh = 1 + sin(ph * 1.9) * 0.025;
          break;
        }
        case 'rubEyes':
          // One sleeve brushes the sleepy face while the other arm hangs loose.
          T.aR = 2.28 + cos(ph * 8) * 0.09;
          T.aRz = -0.22 + sin(ph * 8) * 0.16;
          T.aL = 0.12;
          T.headX = -0.72;
          T.headY = -0.28;
          T.headZ = -0.1;
          T.twist = 0.13;
          break;
        case 'shuffle': {
          const step = sin(ph * 5.4);
          T.leg = step * 0.44;
          T.aL = 0.28 - step * 0.16;
          T.aR = 0.18 + step * 0.16;
          T.lean = 0.18;
          T.headX = -0.22;
          T.headZ = this.loll;
          T.rootZ = step * 0.055;
          T.bob = abs(cos(ph * 5.4)) * 0.025;
          break;
        }
        case 'climb': {
          // Reach over the lip with one hand, pull the chest forward and tuck a knee.
          const pull = sin(ph * 7);
          T.aL = 1.85 + pull * 0.55;
          T.aR = 1.85 - pull * 0.55;
          T.aLz = -0.18;
          T.aRz = 0.18;
          T.lean = 0.42;
          T.headX = 0.25;
          T.leg = 0.72 * pull;
          T.squash = 0.9;
          break;
        }
        case 'alert': {
          // Chin up, one hand out, two short weight shifts before the first full stride.
          const step = sin(ph * 17);
          T.headX = 0.28;
          T.lean = -0.12;
          T.aL = 1.15;
          T.aR = 0.55;
          T.twist = 0.2;
          T.leg = step * 0.45;
          T.rootZ = step * 0.09;
          T.bob = abs(step) * 0.025;
          break;
        }
        case 'run': {
          if (!z) {
            const s = sin(ph * 13);
            T.leg = s * 0.95;
            T.bob = abs(cos(ph * 13)) * 0.05;
            T.lean = 0.12;
            T.aL = 1.25;
            T.aR = 1.4;
            T.aLz = 0.45;
            T.aRz = -0.1;
            break;
          } // survivors keep their gun up
          switch (kind) {
            case 'leaper': {
              // Loping low on all fours.
              const s = sin(ph * 16);
              T.leg = s * 1.1;
              T.bob = abs(cos(ph * 16)) * 0.07;
              T.lean = 0.75;
              T.squash = 0.9;
              T.rootY = -0.06;
              T.aL = 1.5 + s * 0.7;
              T.aR = 1.5 - s * 0.7;
              T.twist = s * 0.2;
              T.headX = 0.15;
              break;
            }
            case 'puffer': {
              // Waddling, the belly slopping from side to side.
              const s = sin(ph * 8.5),
                j = cos(ph * 17);
              T.leg = s * 0.55;
              T.rootZ = s * 0.16;
              T.bodyZ = -s * 0.08;
              T.bob = abs(cos(ph * 8.5)) * 0.04;
              T.bh = 1 + j * 0.05;
              T.bw = 1 - j * 0.03;
              T.aL = 0.3 - s * 0.3;
              T.aR = 0.3 + s * 0.3;
              T.aLz = -0.6;
              T.aRz = 0.6;
              T.lean = 0.1;
              T.headZ = -s * 0.12;
              break;
            }
            case 'brute': {
              // Stomping: every footfall lands with the whole weight, arms pumping like pistons.
              const s = sin(ph * 9.5),
                c = abs(cos(ph * 9.5));
              T.leg = s * 0.8;
              T.bob = c * 0.09;
              T.squash = 0.95 + c * 0.07;
              T.lean = 0.4;
              T.rootZ = s * 0.07;
              T.twist = s * 0.25;
              T.aL = 0.9 - s * 0.8;
              T.aR = 0.9 + s * 0.8;
              T.aLz = -0.35;
              T.aRz = 0.35;
              T.headX = -0.1;
              T.headZ = s * 0.06;
              break;
            }
            case 'charger': {
              // Lumbering, listing toward the big arm it drags along.
              const s = sin(ph * 11);
              T.leg = s * 0.85;
              T.bob = abs(cos(ph * 11)) * 0.05;
              T.lean = 0.35;
              T.aR = 0.25 + s * 0.15;
              T.aRz = 0.2;
              T.aL = 1.0 - s * 0.7;
              T.rootZ = -0.07 + s * 0.05;
              T.headZ = -0.1;
              T.twist = s * 0.12;
              break;
            }
            case 'drooler': {
              // Shuffling, arms swinging loose, head rolling.
              const s = sin(ph * 10);
              T.leg = s * 0.5;
              T.bob = abs(cos(ph * 10)) * 0.03;
              T.lean = 0.05;
              T.aL = 0.2 - s * 0.4;
              T.aR = 0.2 + s * 0.4;
              T.headX = 0.2;
              T.headZ = sin(ph * 5) * 0.3;
              T.bodyZ = s * 0.1;
              T.rootZ = s * 0.05;
              break;
            }
            case 'alarm': {
              // Scurrying on tiptoe with the clock clutched tight, glancing back.
              const s = sin(ph * 19);
              T.leg = s * 0.6;
              T.bob = abs(cos(ph * 19)) * 0.035;
              T.lean = 0.3;
              T.aR = 1.15;
              T.aRz = -0.55;
              T.aL = 1.0;
              T.aLz = 0.5;
              T.headY = sin(ph * 4) * 0.5;
              T.squash = 0.96;
              break;
            }
            case 'snatcher': {
              // Long loping strides, arms swinging wide against the legs.
              const s = sin(ph * 10.5);
              T.leg = s * 1.15;
              T.bob = abs(cos(ph * 10.5)) * 0.06;
              T.lean = 0.12;
              T.aL = 0.2 - s * 0.9;
              T.aR = 0.2 + s * 0.9;
              T.twist = s * 0.22;
              T.headZ = s * 0.1;
              T.bodyZ = s * 0.04;
              break;
            }
            case 'piggyback': {
              // Skipping, arms flailing overhead.
              const s = sin(ph * 17),
                c = abs(cos(ph * 17));
              T.leg = s;
              T.bob = c * 0.1;
              T.squash = 1 + c * 0.05;
              T.aL = 2.5 + s * 0.4;
              T.aR = 2.5 - s * 0.4;
              T.aLz = -0.4;
              T.aRz = 0.4;
              T.headZ = s * 0.25;
              T.lean = 0.2;
              break;
            }
            case 'weeper': {
              // Flat-out and furious: head thrashing, claws raking the air.
              const s = sin(ph * 20);
              T.leg = s * 1.2;
              T.bob = abs(cos(ph * 20)) * 0.06;
              T.lean = 0.7;
              T.aL = 1.7 + s * 0.9;
              T.aR = 1.7 - s * 0.9;
              T.aLz = -0.5;
              T.aRz = 0.5;
              T.headZ = sin(ph * 27) * 0.2;
              T.headX = 0.2;
              T.twist = s * 0.3;
              break;
            }
            case 'toothfairy': {
              // Frantic tiptoe sprinter clutching the coin pouch when fleeing; sneaky crouch while stalking.
              const flee = tfAct(aux) === TFACT.FLEE,
                freq = flee ? 22 : 14,
                s = sin(ph * freq);
              T.leg = s * (flee ? 1.05 : 0.75);
              T.bob = abs(cos(ph * freq)) * (flee ? 0.06 : 0.035);
              T.lean = flee ? 0.42 : 0.25;
              T.aR = flee ? 0.85 : 1.05 + s * 0.35;
              T.aRz = flee ? -0.45 : 0.1;
              T.aL = 0.9 - s * 0.55;
              T.headY = flee ? sin(ph * 6) * 0.45 : 0;
              T.headZ = s * 0.1;
              break;
            }
            case 'floatie': {
              // Rubbery bouncing waddle around the swim ring.
              const s = sin(ph * 11),
                c = cos(ph * 22);
              T.leg = s * 0.85;
              T.bob = abs(c) * 0.05;
              T.rootZ = s * 0.11;
              T.bw = 1 + c * 0.06;
              T.bh = 1 - c * 0.05;
              T.aL = 0.75 - s * 0.4;
              T.aR = 0.75 + s * 0.4;
              T.aLz = -0.45;
              T.aRz = 0.45;
              T.lean = 0.18;
              break;
            }
            default: {
              // Commons shamble, each in its own way (see `style`); the shoulders roll with every step.
              const s = sin(ph * 13);
              T.leg = s * 0.95;
              T.bob = abs(cos(ph * 13)) * 0.05;
              T.lean = 0.28;
              T.twist = s * 0.18;
              T.bodyZ = s * 0.06;
              T.headZ = this.loll + sin(ph * 6.5) * 0.16;
              T.headX = -0.05 + sin(ph * 26) * 0.04;
              T.headY = -T.twist * 0.5;
              T.aL = 1.35 + sin(ph * 9) * 0.22;
              T.aR = 1.45 + cos(ph * 8) * 0.22;
              if (style === 1) {
                T.aR = 0.2 + s * 0.3;
                T.aRz = 0.2;
                T.limp = 0.55;
                T.rootZ = s * 0.06;
              } // one arm hanging, dragging a foot
              else if (style === 2) {
                T.lean = 0.42;
                T.aL = 0.9 + s * 0.35;
                T.aR = 0.9 - s * 0.35;
                T.aLz = -0.25;
                T.aRz = 0.25;
                T.headZ += 0.2;
              } // hunched, reaching low
              if (kind === 'tinpot') {
                T.leg = s * 0.7;
                T.twist = 0;
                T.rootZ = s * 0.09;
                T.lean = 0.15;
                T.aL = 1.9 + s * 0.3;
                T.aR = 1.2;
                T.aRz = 0;
                T.limp = 0;
              } // a stiff, clanking march, spoon aloft
            }
          }
          break;
        }
        case 'aim':
          T.aL = 1.25;
          T.aR = 1.4;
          T.aLz = 0.45;
          T.aRz = -0.1;
          T.bob = sin(ph * 2.2) * 0.01;
          T.bh = 1 + sin(ph * 2.2) * 0.015;
          break;
        case 'attack': {
          const s = sin(ph * 16);
          switch (kind) {
            case 'brute': {
              // Both fists hauled overhead and brought down together.
              const b = sin(ph * 7.5),
                up = pos(b),
                dn = pos(-b);
              T.aL = T.aR = 1.3 + up * 1.6 - dn * 0.7;
              T.aLz = -0.2;
              T.aRz = 0.2;
              T.lean = -0.1 * up + 0.6 * dn;
              T.squash = 1 + up * 0.05 - dn * 0.1;
              T.bob = up * 0.04;
              T.headX = up * 0.3 - dn * 0.3;
              break;
            }
            case 'leaper': {
              // A blur of raking claws from a crouch.
              const r = sin(ph * 22);
              T.aL = 1.3 + r * 0.9;
              T.aR = 1.3 - r * 0.9;
              T.lean = 0.55;
              T.squash = 0.92;
              T.headZ = r * 0.15;
              T.twist = r * 0.3;
              T.legZ = 0.2;
              break;
            }
            case 'charger': {
              // A backhand swat with the big arm, the body turning into it.
              const b = sin(ph * 9);
              T.aR = 1.3 + b * 0.4;
              T.aRz = b * 1.1;
              T.twist = -b * 0.5;
              T.aL = 0.4;
              T.lean = 0.3;
              T.headZ = b * 0.1;
              break;
            }
            case 'drooler':
              // A feeble one-handed slap.
              T.aR = 1.2 + sin(ph * 10) * 0.7;
              T.aL = 0.2;
              T.headX = 0.2;
              T.lean = 0.1;
              T.headZ = sin(ph * 5) * 0.2;
              break;
            case 'piggyback': {
              // Hopping up to scratch and bite.
              const r = sin(ph * 24);
              T.aL = 1.6 + r * 0.8;
              T.aR = 1.6 - r * 0.8;
              T.bob = abs(sin(ph * 12)) * 0.07;
              T.lean = 0.3;
              T.headX = -abs(r) * 0.2;
              T.headZ = r * 0.15;
              break;
            }
            case 'weeper': {
              // Wide, wild slashes with the whole body behind them.
              const r = sin(ph * 18);
              T.aL = 1.6 + r * 1.1;
              T.aR = 1.6 - r * 1.1;
              T.aLz = -0.6;
              T.aRz = 0.6;
              T.twist = r * 0.5;
              T.lean = 0.5;
              T.headZ = sin(ph * 31) * 0.2;
              T.bob = abs(r) * 0.03;
              break;
            }
            case 'tinpot': {
              // Headbutts with the pot while the spoon comes down.
              const b = pos(sin(ph * 10));
              T.lean = 0.25 + b * 0.5;
              T.headX = -b * 0.4;
              T.aL = 1.9 - b * 1.2;
              T.aR = 0.6;
              T.bob = b * 0.03;
              T.squash = 1 - b * 0.05;
              break;
            }
            default:
              // Claws swiping left, right, left; the shoulders turn into each swipe and the head lunges to bite.
              T.aL = 1.2 + s * 0.9;
              T.aR = 1.2 - s * 0.9;
              T.lean = 0.35;
              T.headZ = s * 0.12;
              T.bob = abs(s) * 0.03;
              if (z) {
                T.twist = s * 0.3;
                T.headX = -0.1 + abs(s) * 0.15;
              }
          }
          break;
        }
        case 'stagger':
          T.lean = -0.55;
          T.aL = T.aR = -0.6;
          T.aLz = -0.9;
          T.aRz = 0.9;
          T.headZ = sin(ph * 20) * 0.2;
          T.leg = sin(ph * 18) * 0.4;
          // Reeling: head thrown back, shoulders wrenched round, knees buckling outward.
          if (z) {
            T.headX = 0.35;
            T.twist = sin(ph * 9) * 0.4;
            T.bodyZ = sin(ph * 20) * 0.1;
            T.legZ = 0.15;
          }
          break;
        case 'sit':
          // The Weeper: knees up, face in her hands, rocking, shoulders shaking with every sob.
          T.rootY = -0.2;
          T.lean = 0.75 + sin(ph * 1.4) * 0.08;
          T.aL = T.aR = 2.15 + sin(ph * 9) * 0.05;
          T.aLz = 0.45;
          T.aRz = -0.45;
          T.headZ = sin(ph * 2.1) * 0.07;
          T.headX = -0.2;
          T.bob = abs(sin(ph * 4.4)) * 0.018;
          T.squash = 0.9;
          T.bh = 1 + abs(sin(ph * 4.4)) * 0.04;
          T.legZ = 0.1;
          break;
        case 'swing': {
          // Bat: both hands on it, a flat sweep across the body with the shoulders turning (+1 wound up to the right, -1 swept left).
          const s =
            this.swingYaw === null ? sin(ph * 13) : Math.max(-1, Math.min(1, -this.swingYaw / 1.4));
          T.aR = 1.45;
          T.aL = 1.35;
          T.aRz = -0.2 + s * 0.95;
          T.aLz = 0.5 + s * 0.8;
          T.lean = 0.2;
          T.rootZ = -s * 0.1;
          T.headZ = s * 0.08;
          T.twist = -s * 0.35;
          break;
        }
        case 'slash': {
          // Shears: quick one-handed cuts, up to one side and down to the other. Following a swing, the arm goes where
          // the blade points: raised with it tipped up, out to the right with it turned right.
          const sy = this.swingYaw;
          if (sy === null) {
            const s = sin(ph * 21);
            T.aR = 1.5 + s * 1.0;
            T.aRz = -0.3 + cos(ph * 21) * 0.7;
          } else {
            T.aR = 1.5 + Math.max(-1, Math.min(1, (this.swingPitch - 0.52) / 0.96));
            T.aRz = -0.3 + Math.max(-1, Math.min(1, -sy / 0.9)) * 0.7;
            T.twist = sy * 0.25;
          }
          T.aL = 0.5;
          T.aLz = 0.35;
          T.lean = 0.3;
          break;
        }
        case 'chop': {
          // Axe: both arms hauled overhead, then slammed down with the whole body.
          const s = sin(ph * 9.5),
            up = pos(s),
            dn = pos(-s);
          T.aL = T.aR = 1.4 + up * 1.5 - dn * 0.6;
          T.aLz = 0.25;
          T.aRz = -0.25;
          T.lean = -0.15 * up + 0.6 * dn;
          T.squash = 1 + up * 0.06 - dn * 0.1;
          T.bob = up * 0.03;
          break;
        }
        case 'windup':
          if (kind === 'weeper') {
            // Stirring: half risen, hands off her face, trembling. Back away.
            T.rootY = -0.08;
            T.lean = 0.4;
            T.aL = T.aR = 0.9;
            T.aLz = -0.7;
            T.aRz = 0.7;
            T.headZ = sin(ph * 26) * 0.16;
            T.rootZ = sin(ph * 33) * 0.035;
            T.squash = 0.96;
            T.headX = 0.15;
            T.headY = sin(ph * 3) * 0.3;
            T.bh = 1 + sin(ph * 14) * 0.04;
          } else if (kind === 'snatcher') {
            // Whirling the scarf overhead.
            T.aR = 2.9;
            T.aRz = sin(ph * 20) * 0.7;
            T.aL = 0.4;
            T.aLz = -0.4;
            T.lean = -0.2;
            T.rootZ = sin(ph * 20) * 0.05;
            T.headZ = cos(ph * 20) * 0.1;
            T.twist = cos(ph * 20) * 0.2;
            T.headX = 0.2;
          } else if (kind === 'charger') {
            // Head down, big arm cocked back, one foot scraping the ground.
            T.lean = 0.95;
            T.squash = 0.86;
            T.aL = -0.4;
            T.aR = -1.1;
            T.aRz = 0.35;
            T.leg = sin(ph * 16) * 0.7;
            T.limp = 1;
            T.headZ = sin(ph * 9) * 0.08;
            T.rootX = 0.08;
            T.rootZ = sin(ph * 30) * 0.03;
            T.headX = -0.45;
            T.bh = 1 + sin(ph * 8) * 0.05;
          } else if (kind === 'brute') {
            // Heaving a slab of the street overhead (bosses.ts draws the slab over its hands): about to throw.
            T.aL = T.aR = 2.95 + sin(ph * 30) * 0.04;
            T.aLz = 0.2;
            T.aRz = -0.2;
            T.lean = -0.18;
            T.squash = 1.04;
            T.headX = 0.3;
            T.legZ = 0.2;
            T.rootZ = sin(ph * 28) * 0.02;
            T.bh = 1 + sin(ph * 9) * 0.04;
          } else if (kind === 'drooler') {
            // Rears back, cheeks swelling, arms flung out.
            T.lean = -0.45;
            T.squash = 1.1;
            T.aL = T.aR = 0.6;
            T.aLz = -1.1;
            T.aRz = 1.1;
            T.headZ = sin(ph * 12) * 0.06;
            T.headX = 0.45;
            T.hs = 1.1 + sin(ph * 12) * 0.03;
          } else {
            // Coiled to spring, hindquarters wiggling like a cat's.
            T.squash = 0.72;
            T.lean = 0.5;
            T.aL = T.aR = -0.9;
            T.aLz = -0.5;
            T.aRz = 0.5;
            T.rootZ = sin(ph * 24) * 0.05;
            T.twist = sin(ph * 24) * 0.15;
            T.legZ = 0.3;
            T.headX = 0.3;
          }
          break;
        case 'charge': {
          const s = sin(ph * 22);
          T.lean = 1.05;
          T.leg = s * 1.1;
          T.bob = abs(cos(ph * 22)) * 0.07;
          T.aL = -0.6 + s * 0.3;
          T.aR = 1.5;
          T.aRz = -0.3;
          T.rootX = 0.15;
          T.headX = -0.4;
          T.twist = s * 0.12;
          T.rootZ = s * 0.04;
          break;
        }
        case 'pin': {
          const s = sin(ph * 11);
          if (kind === 'snatcher') {
            // Hauling the scarf in hand over hand, leaning back against the weight.
            T.lean = -0.4;
            T.aL = 1.5 + s * 0.5;
            T.aR = 1.5 - s * 0.5;
            T.headZ = s * 0.06;
            T.legB = 0.25;
            T.twist = s * 0.25;
            T.legZ = 0.2;
          } else if (kind === 'piggyback') {
            // Clinging on: arms hugged down round the victim's head, legs splayed, bouncing with glee.
            T.lean = 0.5;
            T.aL = T.aR = 0.9;
            T.aLz = 0.5;
            T.aRz = -0.5;
            T.legB = 1.0 + s * 0.15;
            T.legZ = 0.55;
            T.headZ = sin(ph * 15) * 0.25;
            T.bob = abs(s) * 0.04;
          } else {
            // Pounding with the big arm, the whole body dropping into each blow.
            T.lean = 0.55;
            T.aR = 1.7 + s * 1.0;
            T.aL = 0.5;
            T.headZ = s * 0.1;
            T.bob = pos(-s) * 0.05;
            T.squash = 1 - pos(-s) * 0.08;
            T.twist = -s * 0.25;
            T.headX = -0.2;
          }
          break;
        }
        case 'ring':
          // Clock held high and rattling, the whole body wobbling with it, feet drumming.
          T.aR = 2.85 + sin(ph * 42) * 0.18;
          T.aRz = 0.15;
          T.aL = 1.3 + sin(ph * 17) * 0.4;
          T.aLz = -0.4;
          T.headZ = sin(ph * 31) * 0.28;
          T.rootZ = sin(ph * 24) * 0.13;
          T.bob = abs(sin(ph * 24)) * 0.05;
          T.squash = 1.04;
          T.leg = sin(ph * 24) * 0.3;
          T.hs = 1 + abs(sin(ph * 24)) * 0.05;
          T.headX = 0.2;
          break;
        case 'leap':
          T.lean = 1.15;
          T.aL = T.aR = 2.6;
          T.rootX = -0.9;
          T.rootY = 0.45;
          T.squash = 1.12;
          // In the air: a Piggyback spread-eagled, anything else arrow-straight with its claws out front.
          if (kind === 'piggyback') {
            T.aLz = -0.9;
            T.aRz = 0.9;
            T.legZ = 0.6;
            T.legB = -0.4;
            T.headX = 0.3;
          } else {
            T.aLz = -0.3;
            T.aRz = 0.3;
            T.legB = -0.7;
            T.headX = 0.4;
          }
          break;
        case 'down':
          T.rootX = -Math.PI / 2;
          T.rootY = 0.22;
          T.aL = 2.6 + sin(ph * 3) * 0.2;
          T.aR = 0.4;
          T.headZ = sin(ph * 2) * 0.1;
          break;
        // Hands-busy survivor poses. `aux` 1: on the move, so the legs keep running under them.
        case 'lob':
          // Throwing arm cocked up behind the head, the other pointing the way it will go, weight on the back foot.
          T.aR = 3.3;
          T.aRz = -0.3;
          T.aL = 1.4;
          T.aLz = 0.2;
          T.lean = -0.12;
          T.twist = -0.35;
          T.headX = 0.1;
          break;
        case 'toss':
          // Flung over the top: the arm whipped forward and down, the shoulders turned through, leaning into it.
          T.aR = 1.1;
          T.aRz = 0.15;
          T.aL = 0.6;
          T.aLz = 0.3;
          T.lean = 0.3;
          T.twist = 0.3;
          break;
        case 'shove':
          // Both arms thrust straight out at chest height, leaning in behind them.
          T.aL = T.aR = 1.55;
          T.aLz = 0.2;
          T.aRz = -0.2;
          T.lean = 0.35;
          T.headX = -0.1;
          break;
        case 'reload':
          // Gun lowered and tipped in the right hand, the left working the magazine (or feeding shells), eyes on it.
          T.aR = 1.0;
          T.aRz = -0.05;
          T.aL = 0.95 + sin(ph * 9) * 0.28;
          T.aLz = 0.65 + sin(ph * 9) * 0.08;
          T.headX = -0.3;
          T.lean = 0.08;
          T.bob = sin(ph * 2.2) * 0.01;
          break;
        case 'heal':
          // Hunched over, both hands at the chest winding a bandage round and round.
          T.aL = 1.05 + sin(ph * 10) * 0.22;
          T.aR = 1.05 + cos(ph * 10) * 0.22;
          T.aLz = 0.75;
          T.aRz = -0.75;
          T.headX = -0.4;
          T.lean = 0.18;
          T.squash = 0.97;
          T.bh = 1 + sin(ph * 2.5) * 0.02;
          break;
        case 'carry':
          // A drum on the left shoulder, that arm thrown up over it, leaning away from the weight; the sidearm in the other hand.
          T.aL = 2.75;
          T.aLz = -0.32;
          T.aR = 1.3;
          T.aRz = -0.1;
          T.bodyZ = 0.1;
          T.headZ = -0.2;
          T.lean = 0.1;
          T.squash = 0.97;
          T.bob = sin(ph * 2.2) * 0.01;
          break;
        case 'scope':
          // Both hands up to the eye, the head laid over on the stock, very still.
          T.aL = 1.5;
          T.aR = 1.55;
          T.aLz = 0.62;
          T.aRz = -0.2;
          T.headZ = -0.24;
          T.headX = -0.06;
          T.lean = 0.12;
          T.twist = -0.18;
          T.squash = 0.97;
          T.bh = 1 + sin(ph * 1.6) * 0.01;
          break;
        case 'rooted':
          // An ankle held: aiming still, but hauling at the caught leg and swaying over it.
          // Read from across a car park: head right down at the feet, both arms flung out wide for balance and windmilling,
          // the free leg hauling up hard and being yanked back, the whole body rocking over the caught ankle.
          const tug = sin(ph * 7),
            yank = pos(sin(ph * 7));
          T.aL = 0.5 + tug * 0.5;
          T.aR = 0.5 - tug * 0.5;
          T.aLz = -1.25 - yank * 0.3;
          T.aRz = 1.25 + yank * 0.3;
          T.limp = 1;
          T.leg = 0.35 + yank * 0.85;
          T.legZ = 0.2;
          T.headX = -0.75;
          T.headZ = tug * 0.15;
          T.rootZ = tug * 0.16;
          T.lean = 0.3 + yank * 0.15;
          T.twist = tug * 0.25;
          T.bob = yank * 0.07;
          T.squash = 1 - (1 - yank) * 0.06;
          break;
        case 'revive':
          // Crouched over the downed teammate, both hands down on them, pushing in rhythm.
          T.rootY = -0.12;
          T.squash = 0.9;
          T.lean = 0.55;
          T.legZ = 0.3;
          T.headX = -0.25;
          T.aL = T.aR = 1.0 + sin(ph * 6) * 0.12;
          T.aLz = 0.25;
          T.aRz = -0.25;
          T.bob = pos(sin(ph * 6)) * 0.02;
          break;
        case 'ride':
          // Seated upright in a Dream Wheel gondola, weapon ready in hands.
          T.aL = 1.25;
          T.aR = 1.4;
          T.aLz = 0.45;
          T.aRz = -0.1;
          T.bob = sin(ph * 1.8) * 0.008;
          T.bh = 1 + sin(ph * 1.8) * 0.015;
          break;
      }
    // Gun up: the arms (and the head, less) tilt to where they look, so teammates see the angle they aim at.
    if (
      !z &&
      this.aimPitch &&
      (pose === 'aim' || pose === 'run' || pose === 'scope' || pose === 'ride')
    ) {
      T.aL += this.aimPitch;
      T.aR += this.aimPitch;
      T.headX += this.aimPitch * 0.6;
    }
    if (!z && aux && (pose === 'reload' || pose === 'heal' || pose === 'carry')) {
      const s = sin(ph * 13);
      T.leg = s * 0.95;
      T.bob = abs(cos(ph * 13)) * 0.05;
    }
    const crouch = this.survivorLegs?.weight ?? 0;
    T.lean += 0.58 * crouch;
    T.bob *= 1 - 0.85 * crouch;
    const k = Math.min(1, dt * 14),
      p = this.p;
    T.legL = T.leg + T.legB;
    T.legR = -T.leg * (1 - T.limp) + T.legB;
    // Ease every value in EASED toward its target (written out: see restTarget).
    p.legL += (T.legL - p.legL) * k;
    p.legR += (T.legR - p.legR) * k;
    p.legZ += (T.legZ - p.legZ) * k;
    p.aL += (T.aL - p.aL) * k;
    p.aR += (T.aR - p.aR) * k;
    p.aLz += (T.aLz - p.aLz) * k;
    p.aRz += (T.aRz - p.aRz) * k;
    p.headX += (T.headX - p.headX) * k;
    p.headY += (T.headY - p.headY) * k;
    p.headZ += (T.headZ - p.headZ) * k;
    p.hs += (T.hs - p.hs) * k;
    p.lean += (T.lean - p.lean) * k;
    p.twist += (T.twist - p.twist) * k;
    p.bodyZ += (T.bodyZ - p.bodyZ) * k;
    p.bw += (T.bw - p.bw) * k;
    p.bh += (T.bh - p.bh) * k;
    p.rootX += (T.rootX - p.rootX) * k;
    p.rootY += (T.rootY - p.rootY) * k;
    p.rootZ += (T.rootZ - p.rootZ) * k;
    p.squash += (T.squash - p.squash) * k;
    this.punch = Math.max(0, this.punch - dt * 6);
    // Bosses flinch in the torso (see `place`), not the root: a root squash would carry their weak spots off the hit spheres.
    const pu = this.boss ? 0 : this.punch * 0.22;
    if (this.boss === 'bell') {
      const a = this.bellAt,
        b = this.bellTo,
        e = Math.min(1, dt * b.k);
      a.x += (b.x - a.x) * e;
      a.y += (b.y - a.y) * e;
      a.z += (b.z - a.z) * e;
      a.rx += (b.rx - a.rx) * e;
      a.rz += (b.rz - a.rz) * e;
      this.slamT = Math.max(0, this.slamT - dt);
    }
    if (this.hopT > 0) this.hopT = Math.max(0, this.hopT - dt);
    this.seatW += ((pose === 'ride' || (!z && aux === 2) ? 1 : 0) - this.seatW) * k;
    if (this.seatW < 0.001) this.seatW = 0;
    setRot(this.root, p.rootX, this.rootYaw, p.rootZ);
    const hips = this.survivorLegs?.hips;
    this.root.setLocalPosition(
      hips?.x ?? 0,
      p.rootY * (1 - crouch) - 0.14 * this.seatW + (hips?.y ?? 0),
      this.rootOff + (hips?.z ?? 0),
    );
    this.root.setLocalScale(1 + pu, p.squash - pu * 0.5, 1 + pu);
    this.place(T.bob);
  }

  /** Pose the parts from the eased values (`bob`: step bounce) and hand them to the shader. */
  private place(bob: number): void {
    const p = this.p,
      ct = Math.cos(p.twist),
      st = Math.sin(p.twist),
      ax = this.armX;
    setRot(this.legL, p.legL, 0, -p.legZ);
    setRot(this.legR, p.legR, 0, p.legZ);
    const legs = this.survivorLegs;
    const crouch = legs?.weight ?? 0;
    if (legs) {
      legs.pose(this.legL, legs.shinL, legs.shoeL, -1);
      legs.pose(this.legR, legs.shinR, legs.shoeR, 1);
      if (this.seatW > 0.001) {
        const sw = this.seatW;
        const sitLeg = (
          thigh: pc.GraphNode,
          shin: pc.GraphNode,
          shoe: pc.GraphNode,
          side: number,
        ) => {
          _seatHip.copy(thigh.getLocalPosition());
          _seatQ.copy(thigh.getLocalRotation());
          quatXYZ(Math.PI / 2, 0, side * 0.14, _seatWant);
          thigh.setLocalRotation(_seatQ.slerp(_seatQ, _seatWant, sw));
          _seatWant.transformVector(_seatLink, _seatKnee).add(_seatHip);
          _seatV.copy(shin.getLocalPosition());
          shin.setLocalPosition(_seatV.lerp(_seatV, _seatKnee, sw));
          _seatQ.copy(shin.getLocalRotation());
          shin.setLocalRotation(_seatQ.slerp(_seatQ, pc.Quat.IDENTITY, sw));
          _seatAnkle.copy(_seatKnee).add(_seatLink);
          _seatV.copy(shoe.getLocalPosition());
          shoe.setLocalPosition(_seatV.lerp(_seatV, _seatAnkle, sw));
          _seatQ.copy(shoe.getLocalRotation());
          shoe.setLocalRotation(_seatQ.slerp(_seatQ, pc.Quat.IDENTITY, sw));
        };
        sitLeg(this.legL, legs.shinL, legs.shoeL, -1);
        sitLeg(this.legR, legs.shinR, legs.shoeR, 1);
      }
    }
    // The shoulders ride the torso: round with its twist, forward with its lean, up and down with the step.
    setRot(this.armL, p.aL, 0, p.aLz);
    setRot(this.armR, p.aR, 0, p.aRz);
    const shoulderY = this.armY + bob - 0.04 * crouch;
    const shoulderZ = -p.lean * 0.05 - 0.06 * crouch;
    this.armL.setLocalPosition(-ax * ct, shoulderY, ax * st + shoulderZ);
    this.armR.setLocalPosition(ax * ct, shoulderY, -ax * st + shoulderZ);
    setRot(this.head, p.headX, p.headY, p.headZ);
    this.head.setLocalPosition(
      0,
      this.headBaseY + bob * 1.4 - 0.09 * crouch,
      -p.lean * 0.16 - 0.08 * crouch,
    );
    const hs = this.headS * p.hs;
    this.head.setLocalScale(hs, hs, hs);
    setRot(this.body, -p.lean * 0.6, p.twist, p.bodyZ);
    this.body.setLocalPosition(0, this.bodyBaseY + bob, 0);
    this.body.setLocalScale(p.bw, p.bh, p.bw);
    if (this.boss) this.placeBoss(this.boss, bob);
    this.packParts();
  }

  /** A boss's pose for this frame, into `T` (bossmodels.ts says what each part slot holds). */
  private bossPose(
    kind: BossKind,
    T: Target,
    pose: Pose,
    ph: number,
    dt: number,
    aux: number,
  ): void {
    const act = auxAct(aux),
      fl = auxFlags(aux);
    if (act !== this.act) {
      this.act = act;
      this.actT = 0;
    } else this.actT += dt;
    const breath = sin(ph * 1.8);
    switch (kind) {
      case 'snacker': {
        const A = BACT.snacker;
        // The door hangs at its side; the free hand rubs the belly.
        T.aL = 0.12;
        T.aLz = -0.16;
        T.aR = 0.4 + sin(ph * 2.3) * 0.08;
        T.aRz = -0.35;
        T.bw = 1 + breath * 0.03;
        T.bh = 1 - breath * 0.02;
        if (act === A.INHALE_WINDUP) {
          // Rearing back, the belly ballooning: the cone is coming.
          const g = Math.min(1, this.actT / 1.1);
          T.lean = -0.3;
          T.headX = 0.45;
          T.hs = 1.04 + g * 0.1;
          T.bw = 1.03 + g * 0.15 + sin(ph * 30) * 0.012;
          T.bh = 1 + g * 0.08;
          T.aL = 0.35;
          T.aLz = -0.8;
          T.aR = 0.6;
          T.aRz = 1.1;
          T.rootZ = sin(ph * 26) * 0.015;
        } else if (act === A.INHALE) {
          // Hunched into it, mouth a great O, everything streaming in.
          T.lean = 0.38;
          T.headX = -0.12;
          T.hs = 1.2 + sin(ph * 22) * 0.03;
          T.bw = 1.1 + sin(ph * 18) * 0.03;
          T.aL = -0.25;
          T.aLz = -0.45;
          T.aR = -0.6;
          T.aRz = 0.7;
          T.legZ = 0.15;
        } else if (act === A.CHEW || (fl & BFLAG.SNACKER_FULL) !== 0 || pose === 'pin') {
          // Someone inside: chewing, patting the kicking belly. It stands square so the belly stays where it is shot at.
          T.bw = 1.09 + sin(ph * 9) * 0.035;
          T.bh = 1.04 - sin(ph * 9) * 0.02;
          T.hs = 1 + abs(sin(ph * 7)) * 0.07;
          T.headZ = sin(ph * 3.5) * 0.1;
          T.headX = 0.12;
          T.aR = 0.8 + sin(ph * 9) * 0.12;
          T.aRz = -0.6;
          T.lean = -0.04;
          T.leg = sin(ph * 4.5) * 0.12;
        } else if (pose === 'run') {
          // A rolling waddle, the belly slopping from foot to foot.
          const s = sin(ph * 7.5),
            j = cos(ph * 15);
          T.leg = s * 0.6;
          T.rootZ = s * 0.07;
          T.bodyZ = -s * 0.05;
          T.bob = abs(cos(ph * 7.5)) * 0.04;
          T.bh = 1 + j * 0.04;
          T.bw = 1 - j * 0.03;
          T.aR = 0.5 + s * 0.4;
          T.aRz = 0.35;
          T.aL = 0.15 - s * 0.12;
          T.lean = 0.12;
          T.headZ = -s * 0.1;
        } else if (pose === 'attack') {
          // An open-handed slap with the whole arm, the body turning into it.
          const b = sin(ph * 8);
          T.aR = 1.5 + b * 0.5;
          T.aRz = b * 1.2;
          T.twist = -b * 0.45;
          T.lean = 0.2;
          T.headZ = b * 0.1;
          T.bw = 1 + abs(b) * 0.04;
        } else if (pose === 'stagger') {
          // Winded: reeling back, cheeks blown out, the belly wobbling.
          T.lean = -0.4;
          T.aL = 0.5;
          T.aLz = -0.7;
          T.aR = -0.5;
          T.aRz = 1.0;
          T.headX = 0.4;
          T.headZ = sin(ph * 18) * 0.18;
          T.bw = 1 + sin(ph * 24) * 0.05;
          T.bh = 1 - sin(ph * 24) * 0.04;
          T.leg = sin(ph * 16) * 0.3;
        } else {
          T.headZ = sin(ph * 1.1) * 0.12;
          T.headY = sin(ph * 0.6) * 0.35;
          T.headX = ticOf(ph, this.phase) * 0.3;
        }
        break;
      }
      case 'nurse': {
        const A = BACT.nurse,
          mad = (fl & BFLAG.NURSE_ENRAGED) !== 0;
        // Both hands on the push bar, gliding behind the cart.
        T.aL = T.aR = 1.33;
        T.aLz = 0.1;
        T.aRz = -0.1;
        T.bh = 1 + breath * 0.02;
        T.headZ = sin(ph * 0.8) * 0.16;
        T.headY = sin(ph * 0.5) * 0.3;
        if (pose === 'run') {
          T.leg = sin(ph * (mad ? 15 : 9));
          T.bob = abs(cos(ph * 9)) * 0.012;
          T.lean = 0.14;
          T.headY = 0;
          T.headZ = sin(ph * 4.5) * 0.06;
        } else if (pose === 'attack') {
          const b = sin(ph * 12);
          T.aR = 1.7 + b * 0.9;
          T.aRz = 0.35;
          T.twist = -b * 0.25;
          T.lean = 0.25;
          T.headY = 0;
        } else if (pose === 'stagger') {
          T.lean = -0.4;
          T.aL = T.aR = 0.7;
          T.aLz = -0.8;
          T.aRz = 0.8;
          T.headX = 0.35;
          T.headZ = sin(ph * 20) * 0.2;
          T.headY = 0;
        }
        if (act === A.TUCK) {
          // One hand held out over the patient, head on one side: there, there.
          T.aL = 1.95 + sin(ph * 5) * 0.06;
          T.aLz = -0.28;
          T.headZ = 0.3;
          T.headX = -0.15;
          T.headY = 0.25;
          T.lean = 0.1;
          T.twist = -0.15;
        } else if (act === A.THROW_WINDUP) {
          // The sheet arm swung up and back, the body winding round after it.
          T.aL = 3.35;
          T.aLz = -0.3;
          T.lean = -0.25;
          T.twist = 0.4;
          T.headX = 0.2;
          T.headY = -0.2;
          T.headZ = 0;
        }
        if (mad) {
          // Bags gone: shaking with fury, hands off the cart and clawing.
          T.headZ += sin(ph * 28) * 0.14;
          T.hs = 1.08;
          T.lean += 0.15;
          if (pose !== 'stagger' && act === A.IDLE) {
            const s = sin(ph * 15);
            T.aL = 2.2 + s * 0.6;
            T.aR = 2.2 - s * 0.6;
            T.aLz = -0.4;
            T.aRz = 0.4;
          }
        }
        break;
      }
      case 'pillow': {
        // `leg` shuffles the feet (see placeBoss); the hill squashes and rolls like jelly, the pillows wobble after it.
        T.bw = 1 + sin(ph * 1.6) * 0.03;
        T.bh = 1 - sin(ph * 1.6) * 0.04;
        T.headZ = sin(ph * 1.1) * 0.12;
        T.leg = sin(ph * 2) * 0.15;
        if (pose === 'run') {
          T.leg = sin(ph * 11);
          T.bodyZ = sin(ph * 5.5) * 0.07;
          T.bh = 1 + cos(ph * 11) * 0.045;
          T.bw = 1 - cos(ph * 11) * 0.03;
          T.headZ = -sin(ph * 5.5 - 0.6) * 0.24;
          T.headX = sin(ph * 11) * 0.06;
          T.lean = 0.1;
        } else if (pose === 'attack' || pose === 'pin') {
          // Rears up tall, then flops flat on whoever is there.
          const b = sin(ph * 6),
            up = pos(b),
            dn = pos(-b);
          T.bh = 1 + up * 0.24 - dn * 0.32;
          T.bw = 1 - up * 0.08 + dn * 0.2;
          T.lean = -0.25 * up + 0.55 * dn;
          T.headZ = sin(ph * 12) * 0.2;
          T.leg = sin(ph * 12) * 0.4;
        } else if (pose === 'stagger' || pose === 'windup') {
          T.bh = 0.82 + sin(ph * 22) * 0.06;
          T.bw = 1.12 - sin(ph * 22) * 0.04;
          T.headZ = sin(ph * 18) * 0.4;
          T.bodyZ = sin(ph * 20) * 0.08;
          T.leg = sin(ph * 20) * 0.5;
        }
        break;
      }
      case 'snorer': {
        // Asleep on his side (placeBoss lays the parts out). `bh` / `bw` are the belly's rise and fall, `aL` the top arm's
        // twitch, `leg` the legs', `lean` is borrowed for the roll about his long axis (radians, eased like the rest).
        const A = BACT.snorer,
          slow = sin(ph * 1.3);
        T.bh = 1 + slow * 0.03;
        T.bw = 1 + slow * 0.02;
        T.headZ = slow * 0.03;
        T.aL = slow * 0.05;
        T.lean = 0;
        if (act === A.EXHALE) {
          // The gust: the belly driven flat, cheeks and lips flapping, the cap's brim rattling.
          const g = Math.min(1, this.actT / 0.25);
          T.bh = 1 - g * 0.16 + sin(ph * 31) * 0.012;
          T.bw = 1 - g * 0.1;
          T.hs = 1 + g * 0.1 + sin(ph * 37) * 0.025;
          T.headX = -0.12 * g;
          T.headZ = sin(ph * 29) * 0.03;
          T.aL = 0.1 + sin(ph * 23) * 0.05;
        } else if (act === A.INHALE) {
          // Breathing in: the belly swelling as the bubble does, the head tipping back.
          const g = Math.min(1, this.actT / SNORER.inhale);
          T.bh = 1 + g * 0.2;
          T.bw = 1 + g * 0.14;
          T.hs = 1 - g * 0.04;
          T.headX = 0.1 * g;
          T.aL = -0.12 * g;
        } else if (act === A.CHOKE) {
          // Spluttering awake: head thrashing, the arm flailing, heels drumming on the mattress.
          T.headZ = sin(ph * 17) * 0.22;
          T.headX = 0.2 + sin(ph * 11) * 0.15;
          T.hs = 1.08 + sin(ph * 23) * 0.04;
          T.bh = 1 + sin(ph * 19) * 0.08;
          T.bw = 1 - sin(ph * 19) * 0.04;
          T.aL = -0.9 + sin(ph * 13) * 0.9;
          T.aLz = sin(ph * 7) * 0.4;
          T.leg = sin(ph * 15) * 0.5;
        } else if (act === A.ROLL) {
          // Over he goes, once all the way round, as the server slides him to the next lane.
          const g = Math.min(1, this.actT / SNORER.roll),
            e = g * g * (3 - 2 * g);
          this.p.lean = T.lean = e * Math.PI * 2;
          T.aL = -0.6;
          T.leg = sin(ph * 9) * 0.3;
          T.bh = 1.05;
        } else {
          // Between breaths: the tell. The chest fills slowly and the head draws back for the blow that is coming
          // (the exhale starts SNORER.rest s into this), with a shiver in the last half second.
          const g = Math.min(1, this.actT / SNORER.rest),
            late = pos(g - 0.65) / 0.35;
          T.bh = 1 + g * 0.13 + sin(ph * 30) * 0.012 * late;
          T.bw = 1 + g * 0.09;
          T.headX = 0.16 * g;
          T.hs = 1 + late * 0.06;
          T.aL = -0.1 * g + ticOf(ph, this.phase) * 0.3;
        }
        if (act !== A.ROLL && this.p.lean > 0.01) this.p.lean = 0; // the turn is whole: no unwinding
        break;
      }
      case 'bell': {
        const A = BACT.bell,
          B = this.bellTo;
        // The bell rides on its back, mouth down, leaning into the hump.
        B.x = 0;
        B.y = 1.17;
        B.z = 0.44;
        B.rx = -0.18;
        B.rz = 0;
        B.k = 12;
        T.lean = 0.4;
        T.aL = T.aR = 0.3 + breath * 0.05;
        T.aLz = -0.2;
        T.aRz = 0.2;
        T.bh = 1 + breath * 0.04;
        T.bw = 1 + breath * 0.02;
        if (this.slamT > 0) {
          // The slam: the bell driven mouth-first into the floor in front of it, everything behind the blow.
          B.x = 0;
          B.y = 0.64;
          B.z = -0.72;
          B.rx = 0.06;
          B.k = 34;
          T.aL = T.aR = 1.2;
          T.aLz = 0.15;
          T.aRz = -0.15;
          T.lean = 0.8;
          T.legZ = 0.25;
          T.bh = 0.94;
        } else if (act === A.RAISE) {
          // Hauled overhead and tipped at the survivors: the clapper hangs out of the mouth, exactly on its hit sphere
          // (bossmodels.ts bellRaised), so the root must not tilt or squash here.
          const R = bellRaised();
          B.x = R.x;
          B.y = R.y;
          B.z = R.z;
          B.rx = R.rx;
          B.rz = 0;
          B.k = 14;
          T.aL = T.aR = 2.98;
          T.aLz = 0.14;
          T.aRz = -0.14;
          T.lean = -0.1;
          T.bw = 1 + sin(ph * 26) * 0.012;
          T.legZ = 0.2;
        } else if (act === A.JAMMED) {
          // Jammed: the bell stood on the floor in front, the Ringer heaving and shaking at it.
          const s = sin(ph * 7);
          B.x = 0.04;
          B.y = 0.68;
          B.z = -0.7;
          B.rx = 0.16 + pos(s) * 0.1;
          B.rz = sin(ph * 21) * 0.07;
          B.k = 16;
          T.aL = T.aR = 1.25 + s * 0.15;
          T.aLz = 0.15;
          T.aRz = -0.15;
          T.lean = 0.65 - pos(s) * 0.3;
          T.legZ = 0.2;
          T.bodyZ = sin(ph * 21) * 0.03;
        } else if (pose === 'attack') {
          // The sweep: the bell swung flat across the front at arm's length, mouth leading.
          const b = sin(ph * 6.5);
          B.x = b * 0.6;
          B.y = 0.8;
          B.z = -0.62 + abs(b) * 0.2;
          B.rx = 1.3;
          B.rz = -b * 0.6;
          B.k = 18;
          T.aL = T.aR = 1.5;
          T.aLz = 0.25 + b * 0.5;
          T.aRz = -0.25 + b * 0.5;
          T.twist = -b * 0.5;
          T.lean = 0.3;
        } else if (pose === 'run') {
          // Stomping under the weight, knuckles swinging, the bell rocking on its ropes.
          const s = sin(ph * 8.5),
            c = abs(cos(ph * 8.5));
          T.leg = s * 0.75;
          T.bob = c * 0.06;
          T.lean = 0.45;
          T.rootZ = s * 0.045;
          T.twist = s * 0.18;
          T.aL = 0.6 - s * 0.6;
          T.aR = 0.6 + s * 0.6;
          B.rz = s * 0.09;
          B.y = 1.17 + c * 0.04;
        } else if (pose === 'stagger') {
          T.lean = -0.3;
          T.aL = T.aR = 0.8;
          T.aLz = -0.9;
          T.aRz = 0.9;
          T.leg = sin(ph * 16) * 0.35;
          T.bodyZ = sin(ph * 18) * 0.08;
          B.rz = sin(ph * 18) * 0.2;
          B.z = 0.5;
        }
        break;
      }
      case 'sheep': {
        const A = BACT.sheep;
        // Hop vault arc on BFX.SHEEP_HOP layered on top of active gait.
        const arc = this.hopT > 0 ? Math.sin(Math.min(1, this.hopT / 0.45) * Math.PI) * 0.75 : 0;
        if (arc > 0) T.rootY += arc;
        if (act === A.WINDUP) {
          // Coiled low on spring-loaded legs, hooves pawing, fleece shivering.
          const g = Math.min(1, this.actT / 0.75);
          T.squash = 0.78;
          T.lean = 0.55;
          T.aL = T.aR = -0.45;
          T.aLz = -0.35;
          T.aRz = 0.35;
          T.headX = -0.2;
          T.rootZ = sin(ph * 28) * 0.02 * g;
          T.bw = 1 + g * 0.08;
        } else if (act === A.POUNCE || pose === 'leap') {
          // Airborne mascot pounce: fore-hooves stretched forward, hind legs tucked.
          T.rootY += 0.32;
          T.lean = 0.72;
          T.aL = T.aR = 1.95;
          T.aLz = -0.2;
          T.aRz = 0.2;
          T.legB = -0.55;
          T.bw = 0.92;
          T.bh = 1.08;
        } else if (act === A.CHARGE) {
          // Hunched ramming charge around the ring: fast stride, head down.
          const s = sin(ph * 18);
          T.lean = 0.68;
          T.leg = s * 0.95;
          T.bob = abs(cos(ph * 18)) * 0.06;
          T.aL = 0.9 - s * 0.55;
          T.aR = 0.9 + s * 0.55;
          T.headX = 0.32;
          T.bw = 1.05;
        } else if (act === A.RECOVER || pose === 'stagger') {
          // Dizzy recoil after missed charge/pounce.
          T.lean = -0.28;
          T.aL = T.aR = 0.7;
          T.aLz = -0.7;
          T.aRz = 0.7;
          T.headZ = sin(ph * 11) * 0.3;
          T.leg = sin(ph * 14) * 0.35;
        } else if (pose === 'attack') {
          const b = sin(ph * 10);
          T.lean = 0.45;
          T.aL = T.aR = 1.4 + b * 0.4;
          T.headX = -b * 0.25;
        } else if (pose === 'run') {
          // Jaunty mascot trot with bouncy wool squash.
          const s = sin(ph * 10),
            c = abs(cos(ph * 10));
          T.leg = s * 0.72;
          T.bob = c * 0.065;
          T.lean = 0.14;
          T.aL = 0.45 - s * 0.45;
          T.aR = 0.45 + s * 0.45;
          T.headZ = sin(ph * 5) * 0.1;
          T.bw = 1 + c * 0.035;
        } else {
          T.headZ = sin(ph * 1.4) * 0.14;
          T.aL = T.aR = 0.2;
          T.aLz = -0.18;
          T.aRz = 0.18;
          T.bh = 1 + breath * 0.04;
        }
        break;
      }
    }
  }

  /** Put a boss's part slots where its kind keeps them (after the stock placement, from the same eased values). */
  private placeBoss(kind: BossKind, bob: number): void {
    const p = this.p,
      pu = this.punch * 0.08;
    if (pu) this.body.setLocalScale(p.bw + pu, p.bh - pu * 0.5, p.bw + pu);
    if (kind === 'nurse') {
      // LEG_L: both feet under the hem, shuffling about the spine. LEG_R: the cart, rigid in the root (the IV bags'
      // hit spheres are fixed in her frame), with just a rattle of the wheels' worth of nothing.
      this.legL.setLocalPosition(0, 0, 0);
      setRot(this.legL, 0, p.legL * 0.3, 0);
      this.legR.setLocalPosition(0, 0, 0);
      setRot(this.legR, 0, 0, 0);
    } else if (kind === 'pillow') {
      // The pillows ride the top of the hill as it squashes, leans and rolls.
      const h = this.headBaseY * (p.bh - pu * 0.5),
        lx = -p.lean * 0.6;
      this.head.setLocalPosition(
        -Math.sin(p.bodyZ) * h,
        Math.cos(p.bodyZ) * Math.cos(lx) * h + bob,
        Math.sin(lx) * h,
      );
      setRot(this.head, p.headX + lx, p.headY, p.headZ + p.bodyZ);
      // Four groups of feet, two and two in step: the lifted ones reach forward, the planted ones slide back.
      const a = p.legL,
        b = p.legR,
        step = (n: pc.GraphNode, v: number, k: number) => {
          n.setLocalPosition(0, pos(v) * 0.05 * k, -v * 0.07 * k);
          setRot(n, 0, 0, 0);
        };
      step(this.legL, a, 1);
      step(this.legR, b, 1);
      step(this.armL, b, 0.85);
      step(this.armR, a, 0.85);
    } else if (kind === 'snorer') {
      const L = snorerLayout(),
        a = p.lean + this.spin,
        ca = Math.cos(a),
        sa = Math.sin(a);
      // The root turns about his long axis through the belly's middle (and stays put otherwise: the bubble's sphere is fixed in his frame).
      const ry = L.rollY - (L.rollY * ca - L.rollZ * sa),
        rz = L.rollZ - (L.rollY * sa + L.rollZ * ca);
      setRot(this.root, a, 0, 0);
      this.root.setLocalPosition(0, ry, rz);
      this.root.setLocalScale(1, 1, 1);
      this.body.setLocalPosition(L.body.x, L.body.y + bob, L.body.z);
      setRot(this.body, 0, 0, 0);
      this.body.setLocalScale(1, p.bh - pu * 0.5, p.bw + pu);
      const hs = this.headS * p.hs;
      this.head.setLocalPosition(L.head.x, L.head.y, L.head.z);
      setRot(this.head, p.headX, p.headY, Math.PI / 2 + p.headZ);
      this.head.setLocalScale(hs, hs, hs);
      // The top arm hangs from the shoulder over the front of the belly, riding it as it swells.
      this.armL.setLocalPosition(L.arm.x, L.arm.y + (p.bh - 1) * 0.3, L.arm.z - (p.bw - 1) * 0.3);
      setRot(this.armL, 0.95 + p.aL, 0, -0.35 + p.aLz);
      this.legL.setLocalPosition(L.hip.x, L.hip.y, L.hip.z);
      setRot(this.legL, 0, p.legL * 0.25, p.legL * 0.12);
      this.legR.setLocalPosition(0, 0, 0);
      setRot(this.legR, 0, 0, 0);
      // The mattress keeps to the floor: the root's turn and lift undone (y' = y cos + z sin, z' = -y sin + z cos).
      setRot(this.armR, -a, 0, 0);
      this.armR.setLocalPosition(0, -(ry * ca + rz * sa), ry * sa - rz * ca);
    } else if (kind === 'bell') {
      const b = this.bellAt;
      this.head.setLocalPosition(b.x, b.y, b.z);
      setRot(this.head, b.rx, 0, b.rz);
      this.head.setLocalScale(1, 1, 1);
    }
  }

  /** Copy each part's local transform into the uniform array as three row vec4s. */
  private packParts(): void {
    const out = this.parts;
    for (let i = 0; i < this.nodes.length; i++) {
      const d = this.nodes[i].getLocalTransform().data,
        o = i * 12;
      out[o] = d[0];
      out[o + 1] = d[4];
      out[o + 2] = d[8];
      out[o + 3] = d[12];
      out[o + 4] = d[1];
      out[o + 5] = d[5];
      out[o + 6] = d[9];
      out[o + 7] = d[13];
      out[o + 8] = d[2];
      out[o + 9] = d[6];
      out[o + 10] = d[10];
      out[o + 11] = d[14];
    }
  }

  /**
   * Death tumble, driven directly by the corpse animation: pitched back by `rx` at height `y`, `k` = 0..1 through it.
   * The limbs fly out and the head snaps back, and it swells a little just before it pops. `dt`: frame delta.
   */
  tumble(rx: number, y: number, k = 0, dt = 1 / 60): void {
    const p = this.p,
      e = Math.min(1, dt * 18);
    const to = (key: (typeof EASED)[number], v: number) => {
      p[key] += (v - p[key]) * e;
    };
    to('aL', 2.7);
    to('aR', 2.2);
    to('aLz', -0.9);
    to('aRz', 0.9);
    to('legL', 0.7);
    to('legR', -0.4);
    to('legZ', 0.45);
    to('headX', 0.5);
    to('headY', 0);
    to('twist', 0);
    to('bodyZ', 0);
    to('lean', -0.3);
    to('bw', 1);
    to('bh', 1);
    to('hs', 1);
    p.rootX = rx;
    p.rootY = y;
    p.rootZ = 0;
    const s = 1 + pos(k - 0.55) * 0.5;
    setRot(this.root, rx, 0, 0);
    this.root.setLocalPosition(0, y, 0);
    this.root.setLocalScale(s, s, s);
    this.place(0);
  }

  /**
   * Whether the camera drew this one last frame (frustum culling sets it; for the horde's, its own copy of
   * that test). A part-hidden or disabled chibi keeps a stale value, so callers only trust it while the
   * chibi stays shown.
   */
  get onScreen(): boolean {
    return this.draws ? this.draws[0].visibleThisFrame : this.drawn;
  }

  /** Back to a fresh standing pose, for reuse from a pool after a death tumble. */
  reset(): void {
    Object.assign(this.p, EASED_REST);
    this.punch = 0;
    this.act = 0;
    this.actT = 0;
    this.spin = 0;
    this.rootYaw = 0;
    this.rootOff = 0;
    this.root.setLocalEulerAngles(0, 0, 0);
    this.root.setLocalPosition(0, 0, 0);
    this.root.setLocalScale(1, 1, 1);
    this.place(0);
  }

  dispose(): void {
    horde?.remove(this);
    this.group.destroy();
  }
}

export function survivorLook(i: number): ChibiLook {
  const s = SURVIVORS[i % SURVIVORS.length];
  return { skin: 0xffdcc2, shirt: s.shirt, pants: 0x3d4a7a, hair: s.hair, style: s.style };
}

const WALKER_LOOKS: ChibiLook[] = [
  {
    skin: 0x9ccf7a,
    shirt: 0x6d7fb3,
    pants: 0x4a4466,
    hair: 0x4a3b33,
    style: 'mess',
    zombie: 'walker',
    extra: 'teddy',
  },
  {
    skin: 0x86c79a,
    shirt: 0xc97b84,
    pants: 0x3e4a5c,
    hair: 0x2f2a3a,
    style: 'bald',
    zombie: 'walker',
    extra: 'bandage',
  },
  {
    skin: 0xb0cf78,
    shirt: 0xe0c070,
    pants: 0x5a4a52,
    hair: 0x7a4a3a,
    style: 'bob',
    zombie: 'walker',
    extra: 'bow',
  },
  {
    skin: 0x7fbf8f,
    shirt: 0xe8e4f0,
    pants: 0x394a6a,
    hair: 0x5a5a6a,
    style: 'cap',
    zombie: 'walker',
    extra: 'badge',
  },
  {
    skin: 0xa4d68a,
    shirt: 0x8f6fb5,
    pants: 0x4a3f5f,
    hair: 0xc9a25a,
    style: 'mess',
    zombie: 'walker',
    extra: 'phones',
  },
  {
    skin: 0x8fc4a8,
    shirt: 0x5fa8a0,
    pants: 0x4f4a4a,
    hair: 0x3a2f2f,
    style: 'bob',
    zombie: 'walker',
    extra: 'specs',
  },
];
/** Pillow Pile, by size (large, medium, small): a lavender quilt over a dozen slippered feet, fewer pillows on a smaller hill. */
const PILLOW_LOOKS: ChibiLook[] = [0, 1, 2].map((size) => ({
  skin: 0x9ccf7a,
  shirt: 0xb9a6ee,
  pants: 0x8f7fd0,
  hair: 0xffffff,
  style: 'bald',
  zombie: 'pillow',
  eye: 0xffe0a0,
  size,
}));
const SPECIAL_LOOKS: ChibiLook[] = [
  WALKER_LOOKS[0],
  // Leaper: navy hoodie, darker than any chapter's ground or fog, trimmed in its eye orange (hood rim, cuffs, drawstrings).
  {
    skin: 0x9a8fd0,
    shirt: 0x1f2a4a,
    pants: 0x141b33,
    hair: 0x1f2a4a,
    style: 'hood',
    zombie: 'leaper',
    eye: LEAPER_TRIM,
  },
  // Puffer: a green balloon with dark boils (the Raincoat owns yellow).
  {
    skin: 0xa8d86a,
    shirt: 0x6fae4a,
    pants: 0x45703f,
    hair: 0x5a5a2a,
    style: 'bald',
    zombie: 'puffer',
    eye: 0xffffff,
  },
  {
    skin: 0xe07a6a,
    shirt: 0x7a3f4f,
    pants: 0x3a2a3a,
    hair: 0x2a1a22,
    style: 'mess',
    zombie: 'brute',
    eye: 0xfff06a,
  },
  // Sleep-Charger: mustard dressing gown (the Brute owns red; darker than the Raincoat's yellow and Taro's orange), sleep mask up, one enormous arm.
  {
    skin: 0xa9c486,
    shirt: 0xc8942e,
    pants: 0x3a2433,
    hair: 0x2a1a22,
    style: 'bald',
    zombie: 'charger',
    eye: 0xff5a4a,
  },
  // Drooler: pale nightgown, curlers in goo-lime hair, goo-green glow.
  {
    skin: 0xb7c9a0,
    shirt: 0xe8e2f8,
    pants: 0xe8e2f8,
    hair: 0x9fd65a,
    style: 'bob',
    zombie: 'drooler',
    eye: 0xb8ff6a,
  },
  // Alarm Clock: striped-blue pyjamas, nightcap, bedside clock in hand.
  {
    skin: 0xa8d8a0,
    shirt: 0x8fb4ff,
    pants: 0x5a7fe0,
    hair: 0x4a3b33,
    style: 'bald',
    zombie: 'alarm',
    eye: 0xffe14a,
  },
  // Snatcher: tall and thin in a teal cardigan, pink striped scarf, long arms.
  {
    skin: 0xa6c9c0,
    shirt: 0x2f7f8a,
    pants: 0x2a3a4a,
    hair: 0x2a3a4a,
    style: 'mess',
    zombie: 'snatcher',
    eye: 0xff8fab,
  },
  // Piggyback: a little one in an orchid-pink animal onesie (cooler than Mochi's coral shirt).
  {
    skin: 0xb6dc90,
    shirt: 0xf58fd6,
    pants: 0xf58fd6,
    hair: 0xf58fd6,
    style: 'hood',
    zombie: 'piggyback',
    eye: 0xffffff,
  },
  // Weeper: bone-white nightdress, long pale hair, red-rimmed eyes.
  {
    skin: 0xc9d6c4,
    shirt: 0xf6f2ff,
    pants: 0xf6f2ff,
    hair: 0xe9e4f5,
    style: 'bob',
    zombie: 'weeper',
    eye: 0xff4d6d,
  },
  // Tinpot: apron-brown clothes under kitchen armour.
  {
    skin: 0x9ccf7a,
    shirt: 0x8a6a4a,
    pants: 0x4a4466,
    hair: 0x4a3b33,
    style: 'bald',
    zombie: 'tinpot',
    eye: 0xfff3a8,
  },
  // Raincoat: yellow slicker with the hood up, red waterproof trousers.
  {
    skin: 0x8fc4a8,
    shirt: 0xffd43b,
    pants: 0xe8413c,
    hair: 0xffd43b,
    style: 'hood',
    zombie: 'raincoat',
    eye: 0xfff3a8,
  },
  // Signature bosses (geometry: bossmodels.ts; scaled by ZTYPES).
  // Midnight Snacker: sauce-stained cream pyjamas with a bib, amber eyes, the belly glowing.
  {
    skin: 0xe8b48a,
    shirt: 0xf2e6c8,
    pants: 0x8fa6d8,
    hair: 0x3a2a1a,
    style: 'bald',
    zombie: 'snacker',
    eye: 0xffb84a,
  },
  // Night Nurse: white uniform, pale-blue apron, Hush-purple eyes.
  {
    skin: 0xb9d0c0,
    shirt: 0xf4f6ff,
    pants: 0xcfe0ff,
    hair: 0x2a2a3a,
    style: 'bob',
    zombie: 'nurse',
    eye: 0xc77dff,
  },
  PILLOW_LOOKS[0],
  PILLOW_LOOKS[1],
  PILLOW_LOOKS[2],
  // Bell Ringer: brown sackcloth, a fringe of bronze hair, bell-gold eyes.
  {
    skin: 0x8fa0b0,
    shirt: 0x7a6248,
    pants: 0x3a3030,
    hair: 0xb08d3a,
    style: 'bald',
    zombie: 'bell',
    eye: 0xffd84a,
  },
  // Chapter 5 (docs/ch5-contract.md).
  // The Snorer (geometry: bossmodels.ts): a trucker in red flannel and denim under a teal foam cap, asleep on his mattress.
  {
    skin: 0xa9d48a,
    shirt: 0xd9534a,
    pants: 0x3f5f9a,
    hair: 0x2f9f96,
    style: 'cap',
    zombie: 'snorer',
    eye: 0xbfe6ff,
  },
  // Under-Bed: a small one in pyjamas gone grey with dust, pink fluffy slippers (all you see of it while it hides), wide yellow eyes.
  {
    skin: 0xa9c0b0,
    shirt: 0x8a86a0,
    pants: 0x77738f,
    hair: 0x6a6480,
    style: 'mess',
    zombie: 'underbed',
    eye: 0xfff06a,
  },
  // Hardhat: a road worker, grey work shirt under an orange hi-vis vest, yellow helmet (drawn by its kind, so the look is bald).
  {
    skin: 0x9ccf7a,
    shirt: 0x8c93a6,
    pants: 0x3e4a5c,
    hair: 0xffd43b,
    style: 'bald',
    zombie: 'hardhat',
    eye: 0xfff3a8,
  },
  // Chapter 6 (docs/ch6-contract.md).
  {
    skin: 0xd8f0d0,
    shirt: 0xf4f0ff,
    pants: 0x2b2540,
    hair: 0xffe066,
    style: 'mess',
    zombie: 'sheep',
    eye: 0xff6b8a,
  },
  {
    skin: 0xd9c2ff,
    shirt: 0xf7b2d9,
    pants: 0x8f61bd,
    hair: 0xfff3b0,
    style: 'buns',
    zombie: 'toothfairy',
    eye: 0x9bf6ff,
  },
  {
    skin: 0xf29f8d,
    shirt: 0xff5a5a,
    pants: 0x2bb3c2,
    hair: 0x3a2a1a,
    style: 'mess',
    zombie: 'floatie',
    eye: 0xfff3a8,
  },
];

/**
 * Big Lou asleep after his fight (a 'sleeper' Deco, world.ts): the Snorer's parts laid out as `placeBoss` lays them at
 * rest, merged into one static Geo in his own frame and model units (he faces -Z and lies along +X; scale by the
 * type's `scale`). His mattress (the ARM_R slot) is left out: he lies on whatever the map put under him, sunk 0.12 into it.
 */
export function snorerAsleepGeo(): Geo {
  const look = SPECIAL_LOOKS.find((l) => l.zombie === 'snorer')!,
    L = snorerLayout(),
    hs = BOSS_RIG.snorer.headS;
  const at: Record<number, pc.Mat4> = {
    [BODY]: trs(L.body.x, L.body.y, L.body.z),
    [HEAD]: trs(L.head.x, L.head.y, L.head.z, 0, 0, Math.PI / 2, hs),
    [ARM_L]: trs(L.arm.x, L.arm.y, L.arm.z, 0.95, 0, -0.35),
    [LEG_L]: trs(L.hip.x, L.hip.y, L.hip.z),
  };
  const colors = {
    skin: look.skin,
    shirt: look.shirt,
    pants: look.pants,
    hair: look.hair,
    eye: look.eye ?? 0xfff3a8,
  };
  return make(
    mergeGeo(
      bossGeo('snorer', colors, headGeo(look))
        .filter(([, part]) => at[part])
        .map(([g, part]) => make(g, undefined, at[part])),
    ),
    undefined,
    trs(0, -0.12, 0),
  );
}

export function zombieLook(type: number, id: number): ChibiLook {
  return type === 0 ? WALKER_LOOKS[id % WALKER_LOOKS.length] : SPECIAL_LOOKS[type];
}

const tagMesh = toMesh(device, make(quad(), undefined, new pc.Mat4().setScale(1.5, 0.375, 1)));
/** Floating name tag: a camera-facing quad with the name drawn on a canvas. Its texture and material are freed when the entity is destroyed. */
export function nameTag(text: string, color: string): pc.Entity {
  const tex = canvasTexture(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const g = c.getContext('2d')!;
    g.font =
      '800 34px ui-rounded, "Arial Rounded MT Bold", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 8;
    g.strokeStyle = '#1a1226';
    g.lineJoin = 'round';
    g.strokeText(text, 128, 34);
    g.fillStyle = color;
    g.fillText(text, 128, 34);
    return c;
  }, false);
  const mat = makeUnlit({ tex, blend: 'normal', depthTest: false, fog: false, cull: 'none' });
  const e = meshEntity(tagMesh, mat);
  e.once('destroy', () => {
    mat.destroy();
    freeTexture(tex);
  });
  return e;
}

const actMesh = toMesh(device, make(quad(), undefined, new pc.Mat4().setScale(1.2, 0.3, 1)));
const BAR_W = 0.8,
  BAR_H = 0.07;
const barBgMesh = toMesh(
  device,
  make(quad(), undefined, new pc.Mat4().setScale(BAR_W + 0.06, BAR_H + 0.05, 1)),
);
// Fill: spans x 0..1 from its left edge, so scaling x by the progress grows it rightward.
const barFillMesh = toMesh(
  device,
  make(
    quad(),
    undefined,
    new pc.Mat4().setTranslate(0.5, 0, 0).mul(new pc.Mat4().setScale(1, BAR_H, 1)),
  ),
);
/** Action label textures by text: a handful of strings ("Reloading", each med's name…), shared by every teammate's tag. */
const actTex = new Map<string, pc.Texture>();
function actLabel(text: string): pc.Texture {
  let tex = actTex.get(text);
  if (!tex) {
    tex = canvasTexture(() => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 64;
      const g = c.getContext('2d')!;
      // Shrunk to fit: "💊 Gummy Vitamins" at full size is wider than the canvas.
      const font = (px: number) =>
        `800 ${px}px ui-rounded, "Arial Rounded MT Bold", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif`;
      let px = 30;
      g.font = font(px);
      const w = g.measureText(text).width + 8;
      if (w > 244) {
        px = Math.max(16, Math.floor((px * 244) / w));
        g.font = font(px);
      }
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 7;
      g.strokeStyle = '#1a1226';
      g.lineJoin = 'round';
      g.strokeText(text, 128, 34);
      g.fillStyle = '#ffffff';
      g.fillText(text, 128, 34);
      return c;
    }, false);
    actTex.set(text, tex);
  }
  return tex;
}

/**
 * What a teammate is busy doing, over their name tag: a label ("Reloading", "Medkit", "Reviving") and a
 * progress bar. Face it at the camera like the name tag; hidden while idle.
 */
export class ActionTag {
  readonly entity = new pc.Entity('action');
  private readonly labelMat: pc.ShaderMaterial;
  private readonly fillMat: pc.ShaderMaterial;
  private readonly fill: pc.Entity;
  private text = '';
  private color = -1;

  constructor() {
    this.labelMat = makeUnlit({
      tex: actLabel(' '),
      blend: 'normal',
      depthTest: false,
      fog: false,
      cull: 'none',
    });
    const bgMat = makeUnlit({
      color: 0x1a1226,
      alpha: 0.85,
      blend: 'normal',
      depthTest: false,
      fog: false,
      cull: 'none',
    });
    this.fillMat = makeUnlit({
      color: 0xffffff,
      blend: 'normal',
      depthTest: false,
      fog: false,
      cull: 'none',
    });
    const label = meshEntity(actMesh, this.labelMat);
    label.setLocalPosition(0, 0.17, 0);
    const bg = meshEntity(barBgMesh, bgMat);
    // A hair toward the camera (the tag faces it), so the transparent sort draws the fill over its backing.
    this.fill = meshEntity(barFillMesh, this.fillMat);
    this.fill.setLocalPosition(-BAR_W / 2, 0, 0.02);
    this.entity.addChild(label);
    this.entity.addChild(bg);
    this.entity.addChild(this.fill);
    this.entity.enabled = false;
    this.entity.once('destroy', () => {
      this.labelMat.destroy();
      bgMat.destroy();
      this.fillMat.destroy();
    });
  }

  /** Show `text` with the bar `progress` (0..1) full in `color`; null text hides it. */
  set(text: string | null, progress = 0, color = 0xffffff): void {
    this.entity.enabled = text !== null;
    if (text === null) return;
    if (text !== this.text) {
      this.text = text;
      this.labelMat.setParameter('uTex', actLabel(text));
    }
    if (color !== this.color) {
      this.color = color;
      this.fillMat.setParameter('uTint', rgb(color));
    }
    this.fill.setLocalScale(Math.max(0.001, Math.min(1, progress)) * BAR_W, 1, 1);
  }
}
