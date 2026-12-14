// Signature bosses and the new special/survivor effects on the client (docs/boss-contract.md). main.ts calls into
// one BossView: every boss/special event lands in a method here, and `update` runs once a frame after the remotes.
//
// The bosses' bodies are chibis like every other zombie (chibi.ts + bossmodels.ts: one mesh each, drawn by the
// horde). What is here is everything around them:
//   - dressing that follows a zombie and reads its aux: the Nurse's glowing IV bags (gone when popped), the Snacker's
//     belly glow, the raised bell's glow, a ringing Alarm Clock's silhouette through walls, a heaving Brute's slab;
//   - one-shot effects for every BFX and for 'heave' / 'debris' / 'crash' / 'kd' / 'sheet' / 'pull' / 'sizzle';
//   - what covers your own view: the belly's inside while swallowed, the sheet, the knocked-flat daze.
// Everything is built in code, pooled, and costs nothing while unused (entities are made on first use and parked).
// Positions: metres; y = floor height unless noted.
import type { BossCue } from '../view-events';
import * as pc from 'playcanvas';
import { BRUTE, DROOLER, PSTATUS, ZSTATE, ZT, ZTYPES, isPillow } from '../../../shared/constants';
import {
  BACT,
  BFLAG,
  BFX,
  BPART,
  SNACKER,
  BELL,
  SNORER,
  auxAct,
  auxFlags,
  bossParts,
  packAux,
  sheepNum,
  sheepLit,
} from '../../../shared/bosses';
import { TFACT, tfAct, tfStolen } from '../../../shared/specials';
import type { Level } from '../../../shared/level';
import {
  type Geo,
  box,
  sphere,
  cylinder,
  ring,
  quad,
  make,
  merge,
  toMesh,
  trs,
  insideOut,
} from '../geo';
import {
  app,
  device,
  draw,
  meshEntity,
  makeUnlit,
  makeGlow,
  makeOutline,
  canvasTexture,
  toonMat,
  outlineMat,
  rgb,
  WORLD,
} from './gfx';
import { tube, snorerLayout, BOSS_RIG } from './bossmodels';
import type { FX } from './fx';
import type { Hud } from './hud';
import type { Mate, Zed } from './remotes';
import type { V3 } from '../shots';

export interface BossViewDeps {
  fx: FX;
  hud: Hud;
  /** Zombies and teammates as shown (client/src/remotes.ts): read only. */
  zeds: Map<number, Zed>;
  mates: Map<number, Mate>;
}
/** What a frame needs: the camera, the level, open doors, and your own state. */
export interface BossFrame {
  cam: V3;
  level: Level;
  doors: number;
  time: number;
  /** You: id, position (y: feet), PSTATUS bits, seconds left knocked / under a sheet, and the zombie holding you (0 = none). */
  me: {
    id: number;
    x: number;
    y: number;
    z: number;
    status: number;
    kdT: number;
    sheetT: number;
    pinBy: number;
  };
}

const RAD = 180 / Math.PI,
  TAU = Math.PI * 2;
const HUSH = 0xc77dff,
  LILAC = 0xcdb8ff,
  GOLD = 0xffd84a,
  AMBER = 0xffb84a,
  WHITE = 0xfff8f4,
  GOO = 0x8cf07a;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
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
): Geo => make(g, color, trs(x, y, z, rx, ry, rz, sx, sy, sz));

// ------------------------------------------------------------------ materials (shared; per-draw values go on the mesh instance)
/** Additive, faded by alpha (per-instance `uAlpha`, per-vertex alpha): beams, rings, the cone on the floor. */
function glowUnlit(vertexAlpha: boolean, depthTest = true): pc.ShaderMaterial {
  const m = makeUnlit({ blend: 'add', fog: false, cull: 'none', vertexAlpha, depthTest });
  m.blendType = pc.BLEND_ADDITIVEALPHA;
  m.update();
  return m;
}
const haloMat = makeGlow(1);
const beamMat = glowUnlit(false);
const waveMat = glowUnlit(true);
/** Floor marks that must read on bright ground too: ordinary blending, opacity in the vertices. */
const markMat = makeUnlit({ blend: 'normal', vertexAlpha: true, cull: 'none' });
/** The IV bags: unlit, so they glow in the dark wards. */
const bagMat = makeUnlit({});
/** The belly from inside: drawn over the whole world (no depth test), under the first-person weapon. */
const insideMat = makeUnlit({ blend: 'normal', fog: false, depthTest: false });
/** The Snorer's nose bubble: flat pale blue inside an ink line, like the Sleep-Charger's (opaque: it has to read in daylight). */
const bubbleMat = makeUnlit({ color: 0xffffff });
const bubbleInk = makeOutline(0.075);
const shineMat = makeUnlit({ color: 0xffffff });
/** The flush over his face while he chokes: a red glaze, blended. */
const blushMat = makeUnlit({ color: 0xff2a1a, alpha: 0.4, blend: 'normal' });
const BUBBLE = 0xbfe9ff,
  GUST = 0xf4fbff,
  GUST_EDGE = 0xfff3a8;
/** A ringing Alarm Clock through walls: its own posed mesh again, a little fat, added faintly with no depth test. */
const xrayMat = makeOutline(0.03, false, true);
xrayMat.blendType = pc.BLEND_ADDITIVE;
xrayMat.depthTest = false;
xrayMat.depthWrite = false;
xrayMat.update();

// ------------------------------------------------------------------ meshes (built on first use)
const lazy = <T>(build: () => T): (() => T) => {
  let v: T | undefined;
  return () => (v ??= build());
};
/** Camera-facing halo quads for `haloMat` (see gfx.ts glowVS): [x, y, z, radius, colour] each. */
function haloMesh(spots: [number, number, number, number, number][]): pc.Mesh {
  const g: Geo = { pos: [], nor: [], col: [], uv: [], idx: [] };
  let reach = 0;
  for (const [x, y, z, size, color] of spots) {
    const b = g.pos.length / 3,
      c = rgb(color);
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      g.pos.push(x, y, z);
      g.nor.push(u, v, size);
      g.col.push(c[0], c[1], c[2]);
    }
    g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    reach = Math.max(reach, Math.hypot(x, y, z) + size);
  }
  const m = toMesh(device, g);
  m.aabb = new pc.BoundingBox(new pc.Vec3(0, 0, 0), new pc.Vec3(reach, reach, reach)); // the quads grow in view space: cull by their reach
  return m;
}
const haloMeshes = new Map<string, pc.Mesh>();
function halo(size: number, color: number): pc.Entity {
  const key = `${size}|${color}`;
  let m = haloMeshes.get(key);
  if (!m) haloMeshes.set(key, (m = haloMesh([[0, 0, 0, size, color]])));
  const e = meshEntity(m, haloMat);
  app.root.addChild(e);
  return e;
}
/** A decal mesh from [geometry, opacity] parts (opacity in the vertex alpha). */
function decal(parts: [Geo, number][]): pc.Mesh {
  const alpha: number[] = [];
  for (const [g, a] of parts)
    for (let i = 0; i < g.pos.length / 3; i++) alpha.push(Math.round(a * 255));
  return toMesh(device, merge(parts.map(([g]) => g)), true, alpha);
}
/** A flat sector on the floor about -Z (the way a model faces): `half` rad each side, from r0 to r1. */
function sector(half: number, r0: number, r1: number, seg = 10, a0 = -half, a1 = half): Geo {
  const g: Geo = { pos: [], nor: [], col: [], uv: [], idx: [] };
  for (let j = 0; j <= seg; j++) {
    const a = a0 + ((a1 - a0) * j) / seg,
      sx = Math.sin(a),
      cz = -Math.cos(a);
    g.pos.push(sx * r0, 0, cz * r0, sx * r1, 0, cz * r1);
    g.nor.push(0, 1, 0, 0, 1, 0);
  }
  for (let j = 0; j < seg; j++) {
    const a = j * 2;
    g.idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  return g;
}
const BEAM = lazy(() => toMesh(device, make(box(), undefined, trs(0, 0, -0.5))));
const BALL = lazy(() => toMesh(device, make(sphere(14, 10))));
const _sbPos = new pc.Vec3(),
  _sbQuat = new pc.Quat(),
  _sbRot = new pc.Mat4();
const SHEEP_BADGE = lazy(() =>
  toMesh(
    device,
    merge([
      // Body-local coordinates (scaled with zd.chibi.body's world transform, clearing ±0.40 fleece puffs).
      make(quad(), 0xffffff, trs(0, 0.14, 0.44, 0, 0, 0, 0.38, 0.38, 1)),
      make(quad(), 0xffffff, trs(0, 0.14, -0.44, 0, Math.PI, 0, 0.3, 0.3, 1)),
    ]),
  ),
);
const sheepBadges = new Map<string, pc.Material>();
function sheepBadgeMat(n: number, lit: boolean): pc.Material {
  const key = `${n}|${lit ? 1 : 0}`;
  let m = sheepBadges.get(key);
  if (!m) {
    const tex = canvasTexture(() => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d')!;
      g.clearRect(0, 0, 128, 128);
      g.beginPath();
      g.arc(64, 64, 56, 0, Math.PI * 2);
      g.fillStyle = lit ? '#fff3b0' : '#54506e';
      g.fill();
      g.lineWidth = lit ? 9 : 7;
      g.strokeStyle = lit ? '#ffd43b' : '#2b2540';
      g.stroke();
      if (lit) {
        g.beginPath();
        g.arc(64, 64, 46, 0, Math.PI * 2);
        g.lineWidth = 4;
        g.strokeStyle = '#f08fb2';
        g.stroke();
      }
      g.font = '900 72px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (lit) {
        g.lineWidth = 10;
        g.strokeStyle = '#1a1226';
        g.lineJoin = 'round';
        g.strokeText(String(n), 64, 67);
      }
      g.fillStyle = lit ? '#ffd43b' : '#8f93a8';
      g.fillText(String(n), 64, 67);
      return c;
    }, false);
    m = makeUnlit({ tex, blend: 'normal', cull: 'none' });
    sheepBadges.set(key, m);
  }
  return m;
}
/** Unit ring fading inward: sound waves, flashes on the floor. */
const PULSE = lazy(() => {
  const g = make(ring(0.8, 1, 40), 0xffffff),
    alpha: number[] = [];
  for (let i = 0; i < g.pos.length / 3; i++) alpha.push(i % 2 ? 255 : 0);
  return toMesh(device, g, true, alpha);
});
/** The inhale's cone on the floor at unit reach: a faint fill, bright edges and far arc, chevrons pointing back at the mouth. */
const CONE = lazy(() => {
  const h = SNACKER.inhaleHalf,
    w = 0.035,
    parts: [Geo, number][] = [
      [sector(h, 0.06, 1), 0.14],
      [sector(h, 0.97, 1), 0.8],
      [sector(h, 0.06, 1, 1, -h, -h + w), 0.8],
      [sector(h, 0.06, 1, 1, h - w, h), 0.8],
    ];
  for (const r of [0.32, 0.54, 0.76]) parts.push([sector(h * 0.8, r, r + 0.035), 0.45]);
  return decal(parts.map(([g, a]) => [make(g, 0xffffff), a]));
});
/** Where debris will land, at unit radius: a hard rim, a faint fill, four ticks. */
const MARK = lazy(() =>
  decal([
    [make(ring(0.88, 1, 32), 0xff5a3d), 0.95],
    [make(ring(0, 0.88, 32), 0xff8a3d), 0.2],
    ...[0, 1, 2, 3].map((i): [Geo, number] => [
      make(
        box(),
        0xff5a3d,
        trs(
          Math.sin((i * Math.PI) / 2) * 0.7,
          0.002,
          Math.cos((i * Math.PI) / 2) * 0.7,
          0,
          (i * Math.PI) / 2,
          0,
          0.07,
          0.001,
          0.36,
        ),
      ),
      0.95,
    ]),
  ]),
);
const MARK_FILL = lazy(() => decal([[make(ring(0, 1, 28), 0xff5a3d), 0.42]]));
/** A slab of street: concrete lumps, a strip of road paint, a twist of rebar. About 0.5 m in radius. */
const ROCK = lazy(() =>
  toMesh(
    device,
    merge([
      put(sphere(7, 5), 0x8f87a8, 0, 0, 0, 0.5, 0.36, 0.44, 0.2, 0.4),
      put(box(), 0x7d7694, 0.16, 0.1, -0.1, 0.5, 0.36, 0.42, 0.5, 0.3, 0.2),
      put(box(), 0x9a93b0, -0.2, -0.08, 0.14, 0.42, 0.3, 0.4, -0.3, 0.8, 0.4),
      put(sphere(6, 4), 0x6f6888, -0.1, 0.24, -0.2, 0.22),
      put(box(), 0xffd43b, 0.1, 0.3, 0.02, 0.36, 0.03, 0.1, 0.5, 0.3, 0.2),
      put(cylinder(6), 0x54506e, 0.36, 0.2, 0.2, 0.025, 0.5, 0.025, 0.6, 0, 1.0),
    ]),
  ),
);
/** The sheet in the air: a billowing square, hemmed in lilac. */
const SHEET_FLY = lazy(() =>
  toMesh(
    device,
    merge([
      put(sphere(12, 5, Math.PI / 2), WHITE, 0, 0, 0, 0.8, 0.34, 0.8),
      put(tube(12, 1, 1.04), LILAC, 0, 0.01, 0, 0.8, 0.05, 0.8),
      ...[0, 1, 2, 3].map((i) =>
        put(
          sphere(6, 4),
          WHITE,
          Math.sin((i * Math.PI) / 2 + 0.78) * 0.86,
          -0.04,
          Math.cos((i * Math.PI) / 2 + 0.78) * 0.86,
          0.13,
          0.09,
          0.13,
        ),
      ),
    ]),
  ),
);
/** The sheet over a survivor: draped from the head to the shins, hem scalloped. In the survivor's model space. */
const SHEET_ON = lazy(() => {
  const g: Geo[] = [
    put(sphere(14, 5, Math.PI / 2), WHITE, 0, 1.2, 0, 0.4, 0.3, 0.4),
    put(tube(14, 0.4, 0.56), WHITE, 0, 0.72, 0, 1, 0.96, 1),
    put(tube(14, 0.562, 0.585), LILAC, 0, 0.26, 0, 1, 0.06, 1),
  ];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    g.push(
      put(sphere(6, 4), WHITE, Math.sin(a) * 0.52, 0.24, Math.cos(a) * 0.52, 0.13, 0.07, 0.13),
    );
  }
  // Two dark holes where the eyes are not: it is a bedsheet ghost.
  for (const sx of [-1, 1])
    g.push(put(sphere(6, 4), 0x1a1226, sx * 0.13, 1.16, -0.385, 0.055, 0.075, 0.03));
  return toMesh(device, merge(g));
});
/** A patient tucked in on the floor: a quilt over a lump, a pillow, a green head on it. */
const TUCKED = lazy(() =>
  toMesh(
    device,
    merge([
      put(sphere(12, 5, Math.PI / 2), LILAC, 0, 0, 0.12, 0.42, 0.26, 0.62),
      put(tube(12, 1, 1.05), HUSH, 0, 0.02, 0.12, 0.42, 0.04, 0.62),
      put(sphere(10, 6), WHITE, 0, 0.06, -0.52, 0.3, 0.08, 0.17),
      put(sphere(8, 6), 0x9ccf7a, 0, 0.17, -0.5, 0.15, 0.13, 0.15),
      put(box(), WHITE, 0, 0.2, -0.24, 0.8, 0.03, 0.12, 0.25),
    ]),
  ),
);
/** The belly from the inside, at unit radius: ribbed walls, a pool of juice, and what it ate earlier. */
const INSIDE = lazy(() => {
  const wall = insideOut(make(sphere(28, 18)));
  wall.col = [];
  for (let i = 0; i < wall.pos.length; i += 3) {
    const y = wall.pos[i + 1],
      a = Math.atan2(wall.pos[i + 2], wall.pos[i]);
    // Under the surface of the juice: lime. Above: fleshy bands, darker toward the top, a paler rib every so often.
    const rib = Math.floor((a / TAU + 1) * 12) % 2,
      band = Math.floor((y + 1) * 7) % 2;
    const c =
      y < -0.42
        ? y < -0.5
          ? [0.62, 0.86, 0.36]
          : [0.84, 0.98, 0.56]
        : rib
          ? [1.0 - band * 0.06, 0.52 - (y + 0.4) * 0.14, 0.56 - (y + 0.4) * 0.1]
          : [0.9 - band * 0.06 - (y + 0.4) * 0.1, 0.36 - (y + 0.4) * 0.1, 0.46 - (y + 0.4) * 0.08];
    wall.col.push(c[0], c[1], c[2]);
  }
  const bits: Geo[] = [];
  const at = (a: number, y: number, r: number) => [Math.sin(a) * r, y, -Math.cos(a) * r] as const;
  // A pizza slice, a drumstick, peas, a slipper, a sock, a spoon: drawn after the wall (no depth test: mesh order).
  {
    const [x, y, z] = at(0.5, -0.3, 0.72);
    bits.push(
      put(cylinder(3), 0xffc46a, x, y, z, 0.13, 0.02, 0.13, 0.6, 0.4, 0.3),
      put(sphere(6, 4), 0xe8413c, x + 0.02, y + 0.02, z + 0.02, 0.035, 0.02, 0.035),
      put(sphere(6, 4), 0xe8413c, x - 0.04, y + 0.01, z - 0.02, 0.03, 0.02, 0.03),
    );
  }
  {
    const [x, y, z] = at(2.2, -0.36, 0.7);
    bits.push(
      put(sphere(8, 6), 0xa8632e, x, y, z, 0.09, 0.07, 0.07),
      put(cylinder(6), 0xfff3d6, x + 0.1, y + 0.03, z, 0.018, 0.14, 0.018, 0, 0, 1.2),
      put(sphere(6, 4), 0xfff3d6, x + 0.17, y + 0.05, z, 0.03),
    );
  }
  {
    const [x, y, z] = at(3.6, -0.34, 0.74);
    bits.push(
      put(sphere(8, 6), 0xff9bd0, x, y, z, 0.11, 0.055, 0.07, 0, 0.6),
      put(sphere(6, 4), 0xfff5f5, x - 0.08, y + 0.04, z + 0.03, 0.035),
    );
  }
  {
    const [x, y, z] = at(5.1, -0.38, 0.68);
    bits.push(
      put(box(), 0x8fb4ff, x, y, z, 0.07, 0.16, 0.05, 0.3, 0.5, 1.1),
      put(box(), 0xfff5f5, x + 0.07, y + 0.02, z + 0.03, 0.07, 0.04, 0.052, 0.3, 0.5, 1.1),
    );
  }
  for (const a of [1.2, 1.5, 2.9, 4.3, 5.8, 0.1]) {
    const [x, y, z] = at(a, -0.4 + (a % 0.3) * 0.2, 0.6 + (a % 0.7) * 0.2);
    bits.push(put(sphere(6, 4), 0x7ad65a, x, y, z, 0.03));
  }
  // Drips hanging from the roof.
  for (const a of [0.9, 2.6, 4.0, 5.5]) {
    const [x, , z] = at(a, 0, 0.45);
    bits.push(
      put(cylinder(6, 1, 0.2), 0xd8f7a0, x, 0.72, z, 0.03, 0.2, 0.03),
      put(sphere(6, 4), 0xd8f7a0, x, 0.6, z, 0.035, 0.05, 0.035),
    );
  }
  return toMesh(device, merge([wall, ...bits]));
});

/** An IV bag's solid (glowing pouch, fill line, label, drip) and halo meshes for the bags still up: `mask` = popped bits. */
const bagMeshes = new Map<number, [pc.Mesh, pc.Mesh] | null>();
function bagMesh(mask: number): [pc.Mesh, pc.Mesh] | null {
  let m = bagMeshes.get(mask);
  if (m !== undefined) return m;
  const solid: Geo[] = [],
    spots: [number, number, number, number, number][] = [];
  // Every bag is live at aux 0; the rows are in metres at the Nurse's scale, in her frame (model -Z = forward).
  for (const p of [...bossParts(ZT.NURSE, 0)].map((q) => ({ ...q }))) {
    if (mask & (1 << (p.part - BPART.BAG0))) continue;
    const x = p.r,
      y = p.y,
      z = -p.f,
      r = p.rad;
    solid.push(
      put(sphere(10, 8), HUSH, x, y, z, r * 0.74, r * 0.96, r * 0.42),
      put(sphere(8, 6), 0xf0d8ff, x, y - r * 0.2, z - r * 0.1, r * 0.6, r * 0.62, r * 0.4),
    );
    solid.push(
      put(box(), WHITE, x, y + r * 0.3, z - r * 0.4, r * 0.7, r * 0.34, r * 0.08),
      put(box(), 0x8a4fd0, x, y + r * 0.3, z - r * 0.44, r * 0.5, r * 0.08, r * 0.06),
    );
    solid.push(
      put(cylinder(6), 0xf0d8ff, x, y - r * 1.1, z, r * 0.1, r * 0.4, r * 0.1),
      put(sphere(6, 4), 0xf0d8ff, x, y - r * 1.4, z, r * 0.16, r * 0.22, r * 0.16),
    );
    spots.push([x, y, z, r * 3.2, HUSH]);
  }
  m = solid.length ? [toMesh(device, merge(solid)), haloMesh(spots)] : null;
  bagMeshes.set(mask, m);
  return m;
}

/** The shockwave's ring: a band on the floor behind the front and a low wall at it (jump it), rebuilt as it grows. */
class Wave {
  static readonly SEG = 72;
  readonly ent: pc.Entity;
  readonly mi: pc.MeshInstance;
  private readonly mesh = new pc.Mesh(device);
  private readonly pos = new Float32Array((Wave.SEG + 1) * 4 * 3);
  x = 0;
  y = 0;
  z = 0;
  r = 0;
  speed = 0;
  max = 0;
  live = false;
  dust = 0;
  constructor() {
    const n = Wave.SEG + 1,
      col = new Uint8Array(n * 4 * 4),
      idx: number[] = [];
    for (let j = 0; j < n; j++) {
      // Per spoke: floor inner (clear), floor outer, wall foot, wall top (clear).
      const c = [
        [255, 236, 170, 0],
        [255, 244, 200, 235],
        [255, 226, 130, 215],
        [255, 216, 74, 0],
      ];
      for (let k = 0; k < 4; k++) col.set(c[k], (j * 4 + k) * 4);
      if (j < Wave.SEG) {
        const a = j * 4,
          b = a + 4;
        idx.push(a, a + 1, b, b, a + 1, b + 1, a + 2, a + 3, b + 2, b + 2, a + 3, b + 3);
      }
    }
    this.mesh.setPositions(this.pos);
    this.mesh.setColors32(col);
    this.mesh.setIndices(new Uint16Array(idx));
    this.mesh.update(pc.PRIMITIVE_TRIANGLES);
    this.ent = meshEntity(this.mesh, waveMat);
    this.mi = this.ent.render!.meshInstances[0];
    this.ent.enabled = false;
    app.root.addChild(this.ent);
  }
  /** Lay the ring out at radius `r`: `w` m of band behind the front, a wall `h` m tall at it. */
  shape(r: number, w: number, h: number): void {
    const p = this.pos,
      r0 = Math.max(0, r - w);
    for (let j = 0; j <= Wave.SEG; j++) {
      const a = (j / Wave.SEG) * TAU,
        cx = Math.cos(a),
        cz = Math.sin(a),
        o = j * 12;
      p[o] = cx * r0;
      p[o + 1] = 0;
      p[o + 2] = cz * r0;
      p[o + 3] = cx * r;
      p[o + 4] = 0;
      p[o + 5] = cz * r;
      p[o + 6] = cx * r;
      p[o + 7] = 0;
      p[o + 8] = cz * r;
      p[o + 9] = cx * r;
      p[o + 10] = h;
      p[o + 11] = cz * r;
    }
    this.mesh.setPositions(p);
    this.mesh.update(pc.PRIMITIVE_TRIANGLES);
  }
}

// ------------------------------------------------------------------ what follows one zombie
interface Dress {
  type: number;
  /** Nurse: the bags' solid and halo entities, and the popped mask they were built for (-1: none yet). */
  bags?: pc.Entity;
  bagHalo?: pc.Entity;
  /** Counting Sheep: jersey number disc (chest + back). */
  badge?: pc.Entity;
  mask: number;
  /** Snacker: belly halo and shell. Bell: the mouth's glow. `flash` decays to 0; `ramp` 0..1 builds through a telegraph. */
  glow?: pc.Entity;
  shell?: pc.Entity;
  flash: number;
  ramp: number;
  /** Alarm Clock: the through-walls draw, and its tint (mutated in place). */
  xray?: pc.MeshInstance;
  tint?: Float32Array;
  /** Brute: the slab it is heaving, seconds into the heave, and the heave's length. */
  rock?: pc.Entity;
  heaveT: number;
  heave: number;
  /** Seconds to the next stray particle (steam, sparks, feathers, motes). */
  emit: number;
  /** The Snorer: a counter that alternates his between-breath particles. */ flash2?: number;
}
interface Pulse {
  ent: pc.Entity;
  t: number;
  dur: number;
  r0: number;
  r1: number;
  a: number;
  rise: number;
}
interface Cone {
  zid: number;
  ent: pc.Entity;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pulling: boolean;
  t: number;
  dur: number;
  acc: number;
}
interface Beam {
  zid: number;
  ent: pc.Entity;
  core: pc.Entity;
  bed: pc.Entity;
  x: number;
  y: number;
  z: number;
  t: number;
  dur: number;
}
interface Flight {
  ent: pc.Entity;
  rock: boolean;
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  t: number;
  dur: number;
  h: number;
  mark?: pc.Entity;
  fill?: pc.Entity;
}
interface Cloth {
  ent: pc.Entity;
  t: number;
  secs: number;
}
/** The Snorer's exhale: from (x, y, z) along `yaw` for `dur` s; `acc` and `edge` are streaks owed (the gust, the lines along its two sides). */
interface Gust {
  x: number;
  y: number;
  z: number;
  yaw: number;
  t: number;
  dur: number;
  acc: number;
  edge: number;
}
const _a: V3 = { x: 0, y: 0, z: 0 },
  _b: V3 = { x: 0, y: 0, z: 0 };
/** A point in a zombie's frame (`f` m ahead, `up` m above its floor), into `out`. */
function ahead(z: Zed, f: number, up: number, out: V3 = _a): V3 {
  out.x = z.x - Math.sin(z.ry) * f;
  out.y = z.y + up;
  out.z = z.z - Math.cos(z.ry) * f;
  return out;
}

const CSS = `
#bossfx { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
#bossfx > div { position: absolute; inset: 0; opacity: 0; will-change: opacity, transform; }
#bossfx .belly { background: radial-gradient(ellipse at 50% 52%, transparent 30%, rgba(150, 30, 60, 0.5) 62%, rgba(70, 8, 30, 0.94) 100%); }
#bossfx .acid { background: radial-gradient(ellipse at 50% 108%, rgba(190, 250, 110, 0.85) 0%, rgba(140, 230, 80, 0.4) 34%, transparent 62%); }
#bossfx .kd { background: radial-gradient(ellipse at center, transparent 26%, rgba(26, 18, 38, 0.82) 100%); }
#bossfx .kd b { position: absolute; font-size: 44px; line-height: 0; color: #ffd43b; text-shadow: -2px -2px 0 #1a1226, 2px -2px 0 #1a1226, -2px 2px 0 #1a1226, 2px 2px 0 #1a1226; }
#bossfx .sheet { inset: -8%; opacity: 1; transform: translateY(-112%) rotate(-3deg); transition: transform 0.2s cubic-bezier(0.2, 0.9, 0.3, 1.12);
  background: repeating-linear-gradient(97deg, rgba(255, 255, 255, 0) 0 70px, rgba(176, 160, 220, 0.34) 110px, rgba(255, 255, 255, 0) 165px),
    repeating-linear-gradient(8deg, rgba(255, 255, 255, 0) 0 120px, rgba(176, 160, 220, 0.2) 170px, rgba(255, 255, 255, 0) 230px),
    radial-gradient(ellipse at 50% 42%, rgba(255, 253, 248, 0.9) 0%, rgba(240, 234, 250, 0.96) 55%, rgba(205, 190, 235, 1) 100%);
  box-shadow: inset 0 0 0 10px #cdb8ff, inset 0 0 0 14px #1a1226; }
#bossfx .sheet.on { transform: none; }
#bossfx .sheet.off { transform: translateY(-112%) rotate(5deg); transition: transform 0.28s ease-in; }`;

export class BossView {
  private readonly dress = new Map<number, Dress>();
  private readonly pulses: Pulse[] = [];
  private readonly sparePulses: pc.Entity[] = [];
  private readonly waves: Wave[] = [];
  private readonly cones: Cone[] = [];
  private readonly gusts: Gust[] = [];
  private readonly spareCones: pc.Entity[] = [];
  private readonly beams: Beam[] = [];
  private readonly spareBeams: Beam[] = [];
  private readonly flights: Flight[] = [];
  private readonly spare = {
    rock: [] as pc.Entity[],
    sheet: [] as pc.Entity[],
    mark: [] as pc.Entity[],
    fill: [] as pc.Entity[],
  };
  private readonly cloths = new Map<number, Cloth>();
  /** Survivors being dragged ('pull'): where to, and seconds left. Survivors seeing stars ('kd'): seconds left. */
  private readonly pulls = new Map<number, { x: number; z: number; t: number }>();
  private readonly dazed = new Map<number, number>();
  /** Bosses announced before their first snapshot: their entrance plays when they show up. */
  private readonly arriving = new Map<number, number>();
  private myId = 0;
  private t = 0;
  /** Your view: the zombie you are inside (0 = none), the belly's flash and how broken it is, the acid vignette. */
  private inside = 0;
  private gutFlash = 0;
  private gutBreak = 0;
  private acid = 0;
  /** The acid vignette's level for the last sizzle's ramp, and how long it holds there (a little over one sizzle tick). */
  private acidTo = 0;
  private acidHold = 0;
  private belly: pc.Entity | null = null;
  private readonly bellyTint = new Float32Array([1, 1, 1]);
  /** DOM overlays inside #hud, and the last values written to them (styles are only touched on change). */
  private readonly dom: {
    belly: HTMLElement;
    acid: HTMLElement;
    kd: HTMLElement;
    sheet: HTMLElement;
    stars: HTMLElement[];
  };
  private readonly shown = { belly: -1, acid: -1, kd: -1, sheet: 0 };

  constructor(private readonly d: BossViewDeps) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    const root = document.createElement('div');
    root.id = 'bossfx';
    const div = (cls: string) => {
      const e = document.createElement('div');
      e.className = cls;
      root.appendChild(e);
      return e;
    };
    this.dom = {
      belly: div('belly'),
      acid: div('acid'),
      kd: div('kd'),
      sheet: div('sheet'),
      stars: [],
    };
    for (let i = 0; i < 3; i++) {
      const s = document.createElement('b');
      s.textContent = '★';
      this.dom.kd.appendChild(s);
      this.dom.stars.push(s);
    }
    // Over the world and the damage vignettes, under the crosshair and every readout.
    const hud = document.getElementById('hud'),
      before = document.getElementById('dmgdir');
    if (hud && before && before.parentNode === hud) hud.insertBefore(root, before);
    else hud?.appendChild(root);
  }

  // ---------------------------------------------------------------- events
  /** A signature boss (ZT `type`) arrived ('boss' event). main.ts already shows the banner and plays sfx.bossArrive. */
  arrive(type: number, zid: number): void {
    this.arriving.set(zid, type);
  }

  /** A boss effect ('bfx', shared/bosses.ts BFX): see BFX for what (x, y, z), `a` and `b` mean per effect. */
  fx(zid: number, fx: BossCue, x: number, y: number, z: number, a: number, b: number): void {
    const F = this.d.fx,
      zd = this.d.zeds.get(zid),
      s = zd ? ZTYPES[zd.type].scale : 2;
    const at = (dy: number): V3 => {
      _a.x = x;
      _a.y = y + dy;
      _a.z = z;
      return _a;
    };
    switch (fx) {
      // ----- Midnight Snacker
      case BFX.INHALE_WINDUP:
        this.cone(zid, x, y, z, b, false, a);
        break;
      case BFX.INHALE:
        this.cone(zid, x, y, z, b, true, a);
        break;
      case BFX.SWALLOW: {
        this.endCone(zid);
        // Gulp: everything left in the air goes down with them.
        F.burst(at((1.9 * s) / 2 + 0.6), WHITE, 10, 4, 0.14, true, 0.35, 2);
        F.poof(at(1.6), 0xffe0c0, 6, 0.4);
        const dr = this.dressOf(zid);
        if (dr) dr.flash = 1;
        if (a === this.myId) {
          this.inside = zid;
          this.gutBreak = 0;
          this.gutFlash = 1;
        }
        break;
      }
      case BFX.SPIT: {
        // Spat out where (x, y, z) is: a rope of drool from the mouth, a splat where they land.
        if (zd) {
          const m = ahead(zd, 0.5 * s, 1.0 * s, _b);
          for (let i = 0; i < 10; i++) {
            const k = i / 10;
            F.puff(
              m.x + (x - m.x) * k,
              m.y + (y + 0.4 - m.y) * k + Math.sin(k * Math.PI) * 0.5,
              m.z + (z - m.z) * k,
              rnd(-0.5, 0.5),
              rnd(0.5, 1.5),
              rnd(-0.5, 0.5),
              0xd8f7ff,
              0.14,
              0.5,
              6,
            );
          }
        }
        F.burst(at(0.3), 0xd8f7ff, 12, 4, 0.13);
        F.poof(at(0.1), 0xe8ffd0, 6, 0.3);
        if (b) {
          F.burst(at(1), GOLD, 14, 6, 0.18, true, 0.5, 3);
          this.pulse(x, y + 0.08, z, 0.4, 3, 0.4, AMBER);
        }
        if (a === this.myId) {
          this.inside = 0;
          this.gutFlash = 0;
        }
        const dr = this.dressOf(zid);
        if (dr) dr.flash = b ? 1.4 : 0.5;
        break;
      }
      case BFX.BELLY_HIT: {
        F.burst(at(0), AMBER, 4, 3.5, 0.11, true, 0.3, 4);
        F.burst(at(0), 0xffe0a0, 2, 2.5, 0.1);
        const dr = this.dressOf(zid);
        if (dr) {
          dr.flash = Math.max(dr.flash, 0.7 + b * 0.5);
          dr.ramp = b;
        }
        if (zid === this.inside) {
          this.gutFlash = Math.max(this.gutFlash, 0.6 + b * 0.4);
          this.gutBreak = b;
        }
        break;
      }
      case BFX.SLAP: {
        const p = zd ? ahead(zd, 1.0 * s, 0.9 * s) : at(1.2);
        F.burst(p, 0xffffff, 6, 5, 0.2, true, 0.3, 2);
        F.poof(p, 0xffe0c0, 4, 0.28);
        break;
      }
      // ----- Night Nurse
      case BFX.TUCK:
        this.tuck(zid, x, y, z, a);
        break;
      case BFX.TUCK_RISE: {
        this.untuck(x, z);
        F.poof(at(0.3), LILAC, 8, 0.36);
        F.burst(at(0.5), HUSH, 6, 3, 0.14, true, 0.5, -1);
        F.featherPuff(at(0.7), 5, 2, 1.4);
        this.pulse(x, y + 0.08, z, 0.3, 1.6, 0.45, HUSH);
        break;
      }
      case BFX.SHEET_THROW: {
        const from = zd ? ahead(zd, 0.3 * s, 1.25 * s, _b) : { x, y: y + 2, z };
        this.fly(false, from.x, from.y, from.z, x, y + 1.1, z, Math.max(0.15, b), 1.1);
        // Where it comes down: step out of the ring.
        this.pulse(x, y + 0.07, z, 1.6, 0.5, Math.max(0.15, b), LILAC);
        break;
      }
      case BFX.BAG_POP: {
        F.burst(at(0), HUSH, 14, 5, 0.13);
        F.burst(at(0), 0xf0d8ff, 6, 4, 0.16, true, 0.4, 3);
        F.poof(at(-0.1), LILAC, 5, 0.3);
        for (let i = 0; i < 6; i++)
          F.puff(
            x + rnd(-0.1, 0.1),
            y - 0.1,
            z + rnd(-0.1, 0.1),
            0,
            -rnd(1, 3),
            0,
            HUSH,
            0.1,
            0.6,
            9,
          ); // it pours out
        break;
      }
      case BFX.ENRAGE: {
        F.burst(at((1.9 * s) / 2 + 0.4), 0xff4d6d, 16, 6, 0.2, true, 0.6, 2);
        F.poof(at(1.6), 0xffd0d8, 10, 0.5);
        this.pulse(x, y + 0.08, z, 0.5, 4, 0.5, 0xff4d6d);
        this.pulse(x, y + 1.6, z, 0.3, 2.4, 0.4, 0xff4d6d);
        break;
      }
      // ----- Pillow Pile
      case BFX.SPLIT: {
        const k = ZTYPES[a]?.scale ?? s;
        F.featherPuff(at(0.9 * k), Math.round(22 * k), 5, 3);
        F.featherPuff(at(0.4 * k), Math.round(10 * k), 3, 2.2);
        F.poof(at(0.4 * k), 0xe4dcf8, 12, 0.45 * k);
        F.burst(at(0.8 * k), WHITE, 10, 5, 0.26);
        F.burst(at(1.0 * k), 0xffe0ec, 6, 4, 0.2, true, 0.5, 3);
        this.pulse(x, y + 0.08, z, 0.5, 2.2 * k, 0.4, LILAC);
        break;
      }
      case BFX.CRUSH: {
        F.poof(at(0.15), 0xe4dcf8, 9, 0.4, 0);
        F.burst(at(0.5), 0xffffff, 6, 4, 0.2, true, 0.35, 2);
        F.featherPuff(at(0.6), 8, 3.5, 1.8);
        this.pulse(x, y + 0.08, z, 0.6, 2.4, 0.3, WHITE);
        break;
      }
      case BFX.RELEASE: {
        F.featherPuff(at(0.7), 26, 5, 2.8);
        F.poof(at(0.3), 0xe4dcf8, 12, 0.5);
        F.burst(at(0.6), WHITE, 12, 5, 0.24);
        break;
      }
      case BFX.FEATHERS:
        F.featherPuff(at(0), b ? 9 : 4, b ? 4 : 2.6, b ? 2.6 : 1.8, b ? 0xffd9b0 : WHITE);
        if (b) F.burst(at(0), 0xff922b, 3, 3, 0.12);
        break;
      // ----- Bell Ringer
      case BFX.BELL_RAISE: {
        const dr = this.dressOf(zid);
        if (dr) dr.ramp = 0;
        break;
      }
      case BFX.BELL_SLAM: {
        if (zd) zd.chibi.slamT = 0.45;
        this.wave(x, y, z, a || BELL.ringSpeed, b || BELL.ringMax);
        F.poof(at(0.15), 0xe8dcc0, 12, 0.6);
        F.burst(at(0.4), GOLD, 14, 8, 0.24, true, 0.45, 3);
        F.burst(at(0.3), 0x8f87a8, 10, 6, 0.16);
        this.pulse(x, y + 0.1, z, 0.5, 4.5, 0.25, 0xffffff);
        const dr = this.dressOf(zid);
        if (dr) dr.ramp = 0;
        break;
      }
      case BFX.BELL_JAM: {
        const p = zd ? ahead(zd, 0.7 * s, 0.9 * s) : at(1.5);
        F.burst(p, 0xffffff, 12, 6, 0.24, true, 0.5, 2);
        F.burst(p, GOLD, 10, 5, 0.14);
        F.poof(p, 0xe8dcc0, 6, 0.4);
        this.pulse(x, y + 0.08, z, 0.4, 2.6, 0.35, GOLD);
        break;
      }
      case BFX.BELL_UNJAM: {
        const p = zd ? ahead(zd, 0.7 * s, 0.9 * s) : at(1.5);
        F.burst(p, GOLD, 8, 4, 0.16, true, 0.4, 2);
        break;
      }
      case BFX.CLAPPER_HIT: {
        F.burst(at(0), GOLD, 5, 5, 0.14, true, 0.3, 5);
        F.burst(at(0), 0xffffff, 2, 3, 0.1, true, 0.2, 0);
        const dr = this.dressOf(zid);
        if (dr) dr.flash = Math.max(dr.flash, 0.7 + b * 0.6);
        break;
      }
      case BFX.SWEEP: {
        const p = zd ? ahead(zd, 1.1 * s, 0.75 * s) : at(1.5);
        F.burst(p, 0xffffff, 8, 6, 0.22, true, 0.3, 2);
        F.poof(p, 0xe8dcc0, 5, 0.35);
        if (zd)
          for (let i = -3; i <= 3; i++) {
            const q = zd.ry + i * 0.3;
            F.streak(
              zd.x - Math.sin(q) * 1.6 * s * 0.6,
              zd.y + 0.8 * s,
              zd.z - Math.cos(q) * 1.6 * s * 0.6,
              Math.cos(q) * 9,
              0,
              -Math.sin(q) * 9,
              GOLD,
              0.9,
              0.05,
              0.22,
            );
          }
        break;
      }
      case BFX.SUMMON: {
        // The bell calls: rings of sound climbing off it, the note hanging in the air.
        const h = zd ? 1.2 * s : 2.6;
        for (let i = 0; i < 3; i++) this.pulse(x, y + h, z, 0.5, 9, 0.9, HUSH, i * 0.22, 1.2);
        F.burst(at(h), HUSH, 10, 5, 0.2, true, 0.9, -1.5);
        break;
      }
      // ----- The Snorer (docs/ch5-contract.md). His bubble is dressing (see `snorer`); the gust runs in `update`.
      case BFX.SNORE_EXHALE: {
        // One gust at a time per Snorer: a new exhale replaces what is left of the last.
        for (let i = this.gusts.length - 1; i >= 0; i--)
          if (Math.hypot(this.gusts[i].x - x, this.gusts[i].z - z) < 2) this.gusts.splice(i, 1);
        this.gusts.push({ x, y, z, yaw: b, t: 0, dur: Math.max(0.2, a), acc: 12, edge: 6 });
        // The first puff out of his mouth, and a ring rolling off down the road.
        const ux = -Math.sin(b),
          uz = -Math.cos(b);
        F.poof(
          { x: x + ux * 1.4 * s * 0.5, y: y + 0.55 * s, z: z + uz * 1.4 * s * 0.5 },
          WHITE,
          9,
          0.5,
        );
        this.pulse(x + ux * 2, y + 0.08, z + uz * 2, 0.6, 5, 0.5, GUST);
        break;
      }
      case BFX.SNORE_INHALE: {
        const dr = this.dressOf(zid);
        if (dr) {
          dr.ramp = 0;
          dr.flash = 0;
        }
        break;
      }
      case BFX.SHEEP_COUNT:
        F.burst(at(1.0), GOLD, 16, 6, 0.22);
        this.pulse(x, y + 0.08, z, 0.4, 2.8, 0.55, GOLD);
        break;
      case BFX.SHEEP_WINDUP:
        F.burst(at(0.9), b ? 0xf08fb2 : 0xffd43b, 10, 4.5, 0.16);
        this.pulse(x, y + 0.08, z, 0.3, b ? 2.4 : 1.6, 0.45, b ? 0xf08fb2 : GOLD);
        break;
      case BFX.SHEEP_HIT:
        if (b) F.burst(at(0.8), 0xf08fb2, 10, 5, 0.16);
        else F.burst(at(0.8), 0x8f93a8, 7, 5, 0.12, true, 0.25, 4);
        break;
      case BFX.SHEEP_HOP:
        if (zd) zd.chibi.hopT = 0.45;
        F.poof(at(0.2), 0xf4f0ff, 8, 0.4);
        break;
      case BFX.TF_STEAL:
        F.burst(at(1.0), GOLD, 12, 5.5, 0.16);
        F.burst(at(1.0), 0x9bf6ff, 6, 4.5, 0.14);
        this.pulse(x, y + 0.1, z, 0.3, 1.8, 0.4, GOLD);
        break;
      case BFX.TF_TRIP:
        F.burst(at(0.7), 0xffe066, 12, 5, 0.16);
        F.poof(at(0.2), 0xffd6e3, 6, 0.35);
        break;
      case BFX.TF_ESCAPE:
        F.poof(at(0.9), 0xd9c2ff, 12, 0.5);
        F.burst(at(0.9), GOLD, 8, 4, 0.14);
        this.pulse(x, y + 0.1, z, 0.2, 2.0, 0.45, 0xd9c2ff);
        break;
      case BFX.BUBBLE_HIT: {
        const dr = this.dressOf(zid);
        if (dr) dr.flash = 1;
        F.burst(at(0), BUBBLE, 4, 3.5, 0.07, false, 0.3, 6);
        F.burst(at(0), 0xffffff, 2, 3, 0.1, true, 0.25, 1);
        break;
      }
      case BFX.BUBBLE_POP: {
        const dr = this.dressOf(zid);
        if (dr) {
          dr.ramp = 0;
          dr.flash = 0;
        }
        // Pop: a white star, a spray of drops falling, a ring where it was.
        F.burst(at(0), 0xffffff, 1, 0, 0.9, true, 0.14, 0);
        F.burst(at(0), BUBBLE, 22, 8, 0.1, false, 0.7, 12);
        F.burst(at(0), 0xffffff, 8, 6, 0.16, true, 0.5, 2);
        this.pulse(x, y - 0.1, z, 0.3, 2.2, 0.35, BUBBLE);
        break;
      }
      case BFX.SNORE_ROLL: {
        // Dust all along the way from where he lies to where he will: the lane he is coming to is marked before he gets there.
        const fx0 = zd ? zd.x : x,
          fz0 = zd ? zd.z : z,
          n = Math.max(3, Math.ceil(Math.hypot(x - fx0, z - fz0) / 1.2));
        for (let i = 0; i <= n; i++)
          F.poof(
            {
              x: fx0 + ((x - fx0) * i) / n + rnd(-0.6, 0.6),
              y: y + 0.2,
              z: fz0 + ((z - fz0) * i) / n + rnd(-0.6, 0.6),
            },
            0xe8dcc0,
            4,
            0.5,
          );
        this.pulse(x, y + 0.08, z, 0.6, 1.3 * s, Math.max(0.3, a), GUST_EDGE);
        this.pulse(x, y + 0.08, z, 0.6, 1.3 * s, Math.max(0.3, a), GUST_EDGE, 0.25);
        break;
      }
      case BFX.SNORE_OFF: {
        // remotes.ts rolls his body away when the kill comes (it reads this off the Zed); here, the dust he raises going.
        if (zd) zd.rollOff = [b, a];
        F.poof(at(0.4), 0xe8dcc0, 16, 0.8);
        F.burst(at(1.2), GOLD, 10, 6, 0.18, true, 0.7, 2);
        for (let i = 1; i <= 4; i++)
          F.poof(
            { x: x - Math.sin(b) * i * 1.3, y: y + 0.2, z: z - Math.cos(b) * i * 1.3 },
            0xe8dcc0,
            4,
            0.45,
          );
        break;
      }
      case BFX.SNORE_WAKE: {
        // Car doors down the tunnel: a star and a "!" of dust over each of a few spots either side of his line.
        F.burst(at(1.6 * s * 0.5), GOLD, 6, 4, 0.14, true, 0.5, 2);
        break;
      }
      case BFX.SNORE_BLOWN:
        F.poof(at(0.5), WHITE, 7, 0.4);
        F.burst(at(1.2), GOLD, 5, 4, 0.16, true, 0.5, 1);
        break;
      // ----- The Under-Bed. (Its body, the slippers and the grab are its pose: chibi.ts.)
      case BFX.UB_GIGGLE: {
        // The tell: pink stars hopping out from under the prop, dust shaken loose.
        for (let i = 0; i < 5; i++)
          F.puff(
            x + rnd(-0.3, 0.3),
            y + 0.25,
            z + rnd(-0.3, 0.3),
            rnd(-1, 1),
            rnd(1.5, 3),
            rnd(-1, 1),
            i % 2 ? 0xff8fc4 : 0xfff06a,
            0.11,
            Math.max(0.3, a),
            4,
            0,
            true,
          );
        F.poof(at(0.12), 0xcfc8d8, 3, 0.22);
        break;
      }
      case BFX.UB_GRAB:
        F.poof(at(0.2), 0xcfc8d8, 8, 0.4);
        F.burst(at(0.3), 0xffffff, 8, 4, 0.12, true, 0.3, 2);
        break;
      case BFX.UB_OUT:
        F.poof(at(0.25), 0xcfc8d8, 10, 0.45);
        if (b) F.burst(at(0.5), GOLD, 5, 4, 0.14, true, 0.4, 2);
        break;
      case BFX.UB_HIT:
        F.burst(at(0.3), 0xb4f05a, 3, 3, 0.08);
        F.burst(at(0.3), 0xff8fc4, 2, 2.5, 0.08, true, 0.3, 2);
        break;
      default:
        fx satisfies never;
    }
  }

  /** Survivor `pid` knocked flat for `secs` (0: back up early). Yours: main.ts already lowers the camera and blocks input. */
  knockdown(pid: number, secs: number): void {
    if (secs <= 0) {
      this.dazed.delete(pid);
      return;
    }
    this.dazed.set(pid, secs);
    const m = this.d.mates.get(pid);
    if (m) {
      this.d.fx.poof({ x: m.x, y: m.y + 0.1, z: m.z }, 0xd8cfe8, 6, 0.3);
      this.d.fx.burst({ x: m.x, y: m.y + 0.6, z: m.z }, 0xffd43b, 5, 3, 0.16, true, 0.4, 2);
    }
  }

  /** A sheet over survivor `pid` for `secs` (0: off; `by`: who shoved it off). Yours: cover the view while it lasts (see update). */
  sheet(pid: number, secs: number, by: number): void {
    const m = this.d.mates.get(pid);
    if (secs > 0) {
      if (!m) return; // yours: the overlay follows BossFrame.me.sheetT
      let c = this.cloths.get(pid);
      if (!c) {
        const ent = meshEntity(SHEET_ON(), [toonMat, outlineMat]); // not pooled: it dies with the teammate's chibi if they leave
        m.chibi.group.addChild(ent);
        this.cloths.set(pid, (c = { ent, t: 0, secs }));
        this.d.fx.poof({ x: m.x, y: m.y + 1.2, z: m.z }, WHITE, 5, 0.3);
      }
      c.t = 0;
      c.secs = secs;
      return;
    }
    const c = this.cloths.get(pid);
    if (c) this.dropCloth(pid, c);
    if (m) {
      // Whipped off (`by`) or slid off: a flap of white going up, a few feathers of lint.
      const p = { x: m.x, y: m.y + 1.3, z: m.z };
      this.d.fx.burst(p, WHITE, by ? 9 : 4, by ? 5 : 2.5, 0.22);
      this.d.fx.featherPuff(p, by ? 6 : 3, 3, 1.4);
    }
  }

  /** You (or a teammate) are being dragged toward (x, z): air streaks. main.ts moves you. */
  pull(pid: number, x: number, z: number, _speed: number, secs: number): void {
    if (secs <= 0) this.pulls.delete(pid);
    else this.pulls.set(pid, { x, z, t: secs });
  }

  /** A Brute is heaving debris (throws in `secs`): a slab of street comes up over its head. */
  heave(zid: number, secs: number): void {
    const zd = this.d.zeds.get(zid);
    if (!zd) return;
    const dr = this.dressFor(zd);
    if (!dr.rock) {
      dr.rock = this.spare.rock.pop() ?? this.newEnt(ROCK(), [toonMat, outlineMat]);
    }
    dr.rock.enabled = true;
    dr.heaveT = 0;
    dr.heave = Math.max(0.2, secs);
    this.d.fx.poof({ x: zd.x, y: zd.y + 0.15, z: zd.z }, 0xd8cfe8, 7, 0.4);
    this.d.fx.burst(ahead(zd, 0.8, 0.3), 0x8f87a8, 8, 4, 0.14);
  }

  /** Debris in flight from (x0, y0 absolute, z0) to (x1, y1 floor, z1) over `flight` s: arc and a landing marker for the whole flight. */
  debris(
    zid: number,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    flight: number,
  ): void {
    const dr = this.dress.get(zid);
    if (dr?.rock) {
      this.spare.rock.push(dr.rock);
      dr.rock.enabled = false;
      dr.rock = undefined;
    }
    // A real lob's height for its time in the air (g = 9.8), kept under a ceiling's worth indoors.
    this.fly(
      true,
      x0,
      y0,
      z0,
      x1,
      y1 + 0.3,
      z1,
      Math.max(0.1, flight),
      Math.min(2.6, (9.8 * flight * flight) / 8),
    );
  }

  /** Debris landed at (x, y, z); survivors within r m were hit. */
  crash(x: number, z: number, y: number, r: number): void {
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const f = this.flights[i];
      if (f.rock && Math.hypot(f.x1 - x, f.z1 - z) < 1) this.endFlight(i, false);
    }
    const F = this.d.fx,
      p = { x, y: y + 0.3, z };
    F.burst(p, 0x8f87a8, 16, 7, 0.22);
    F.burst(p, 0x6f6888, 8, 5, 0.3);
    F.burst(p, 0xffd43b, 8, 6, 0.2, true, 0.4, 3);
    F.poof({ x, y: y + 0.15, z }, 0xd8cfe8, 12, 0.34 * r);
    this.pulse(x, y + 0.08, z, 0.3, r * 1.25, 0.3, 0xffb38a);
  }

  /** A Drooler's puddle is burning survivor `pid`: `ramp` 0..1 = how far its damage has built up (the 'sizzle' event). */
  sizzle(pid: number, ramp: number): void {
    const m = this.d.mates.get(pid),
      F = this.d.fx;
    // Yours: the vignette eases up to the ramp's level and holds there until the next sizzle (update), so it builds
    // over a long stand in the goo instead of flashing once a tick.
    if (pid === this.myId) {
      this.acidTo = 0.25 + ramp * 0.75;
      this.acidHold = DROOLER.tick + 0.25;
      return;
    }
    if (!m) return;
    // The longer they stand in it the harder it boils: more bubbles, then steam.
    for (let i = 0, n = 1 + Math.round(ramp * 4); i < n; i++)
      F.puff(
        m.x + rnd(-0.3, 0.3),
        m.y + 0.1,
        m.z + rnd(-0.3, 0.3),
        0,
        rnd(1, 2 + ramp * 2),
        0,
        Math.random() < 0.5 ? GOO : 0xd8ffc0,
        0.09 + ramp * 0.06,
        0.45,
        -0.4,
        1.2,
      );
    if (ramp > 0.5) F.puff(m.x, m.y + 0.5, m.z, 0, 1.4, 0, 0xf0ffe0, 0.2, 0.7, -0.3, 1.5);
  }

  /** Your own shot landed on zombie `zed` at `p` (`part`: BPART weak spot, 0 = head/body): feathers off a pillow, sparks off a bag. */
  localHit(zed: Zed, part: number, p: V3): void {
    const F = this.d.fx,
      dr = this.dress.get(zed.id);
    if (part === BPART.NONE) {
      if (isPillow(zed.type)) F.featherPuff(p, 3, 2.4, 1.6);
      else if (zed.type === ZT.SHEEP && !sheepLit(zed.aux ?? 0)) {
        F.burst(p, 0x8f93a8, 4, 4, 0.08, true, 0.22, 4);
        F.burst(p, 0xfff1a8, 2, 3, 0.06, true, 0.18, 2);
      }
      return;
    }
    if (part === BPART.CLAPPER) {
      F.burst(p, GOLD, 5, 4, 0.12, true, 0.3, 4);
      if (dr) dr.flash = Math.max(dr.flash, 0.8);
    } else if (part === BPART.BELLY) {
      F.burst(p, AMBER, 4, 3, 0.12, true, 0.3, 4);
      if (dr) dr.flash = Math.max(dr.flash, 0.8);
      if (zed.id === this.inside) this.gutFlash = Math.max(this.gutFlash, 0.7);
    } else {
      F.burst(p, HUSH, 4, 3, 0.1, true, 0.3, 4);
      F.puff(p.x, p.y, p.z, 0, -1.5, 0, HUSH, 0.08, 0.4, 9);
    }
  }

  // ---------------------------------------------------------------- pooled pieces
  private newEnt(mesh: pc.Mesh, mats: pc.Material | pc.Material[]): pc.Entity {
    const e = meshEntity(mesh, mats);
    app.root.addChild(e);
    return e;
  }
  private dressFor(zd: Zed): Dress {
    let dr = this.dress.get(zd.id);
    if (!dr)
      this.dress.set(
        zd.id,
        (dr = { type: zd.type, mask: -1, flash: 0, ramp: 0, heaveT: 0, heave: 0, emit: 0 }),
      );
    return dr;
  }
  private dressOf(zid: number): Dress | undefined {
    const zd = this.d.zeds.get(zid);
    return zd ? this.dressFor(zd) : undefined;
  }
  private undress(dr: Dress): void {
    dr.bags?.destroy();
    dr.bagHalo?.destroy();
    dr.badge?.destroy();
    dr.glow?.destroy();
    dr.shell?.destroy();
    if (dr.rock) {
      dr.rock.enabled = false;
      this.spare.rock.push(dr.rock);
    }
    if (dr.xray) {
      app.scene.layers.getLayerById(WORLD)?.removeMeshInstances([dr.xray]);
      dr.xray.destroy();
    }
    dr.bags = dr.bagHalo = dr.badge = dr.glow = dr.shell = dr.rock = undefined;
    dr.xray = undefined;
  }

  /** An expanding ring at (x, y, z), from r0 to r1 m over `dur` s (after `delay`), climbing `rise` m. */
  private pulse(
    x: number,
    y: number,
    z: number,
    r0: number,
    r1: number,
    dur: number,
    color: number,
    delay = 0,
    rise = 0,
  ): void {
    if (this.pulses.length > 24) return;
    const ent = this.sparePulses.pop() ?? this.newEnt(PULSE(), waveMat);
    ent.enabled = false;
    ent.setPosition(x, y, z);
    ent.render!.meshInstances[0].setParameter('uTint', rgb(color));
    this.pulses.push({ ent, t: -delay, dur, r0, r1, a: 1, rise });
  }
  private wave(x: number, y: number, z: number, speed: number, max: number): void {
    let w = this.waves.find((q) => !q.live);
    if (!w) {
      if (this.waves.length >= 3) return;
      this.waves.push((w = new Wave()));
    }
    w.x = x;
    w.y = y;
    w.z = z;
    w.r = 0.3;
    w.speed = speed;
    w.max = max;
    w.live = true;
    w.dust = 0;
    w.ent.setPosition(x, y + 0.06, z);
    w.ent.enabled = true;
  }
  /** The inhale's cone on the floor: `pulling` false = the telegraph (`dur` s), true = the pull. */
  private cone(
    zid: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pulling: boolean,
    dur: number,
  ): void {
    let c = this.cones.find((q) => q.zid === zid);
    if (!c) {
      const ent = this.spareCones.pop() ?? this.newEnt(CONE(), waveMat);
      this.cones.push((c = { zid, ent, x, y, z, yaw, pulling, t: 0, dur, acc: 0 }));
    }
    Object.assign(c, {
      x,
      y,
      z,
      yaw,
      pulling,
      t: 0,
      dur: Math.max(0.1, dur) + (pulling ? 0 : 0.25),
    });
    c.ent.enabled = true;
    c.ent.setPosition(x, y + 0.07, z);
    c.ent.setLocalEulerAngles(0, yaw * RAD, 0);
    c.ent.setLocalScale(SNACKER.inhaleRange, 1, SNACKER.inhaleRange);
    c.ent.render!.meshInstances[0].setParameter('uTint', rgb(pulling ? 0xf0e8ff : 0xffc46a));
  }
  private endCone(zid: number): void {
    const i = this.cones.findIndex((q) => q.zid === zid);
    if (i < 0) return;
    this.cones[i].ent.enabled = false;
    this.spareCones.push(this.cones[i].ent);
    this.cones.splice(i, 1);
  }
  /** The Nurse's beam onto a corpse at (x, y, z) for `dur` s, and the patient tucked in under it. */
  private tuck(zid: number, x: number, y: number, z: number, dur: number): void {
    if (this.beams.length >= 4) return;
    const b = this.spareBeams.pop() ?? {
      zid,
      ent: this.newEnt(BEAM(), beamMat),
      core: this.newEnt(BEAM(), beamMat),
      bed: this.newEnt(TUCKED(), [toonMat, outlineMat]),
      x,
      y,
      z,
      t: 0,
      dur,
    };
    Object.assign(b, { zid, x, y, z, t: 0, dur: Math.max(0.2, dur) });
    b.ent.render!.meshInstances[0].setParameter('uTint', rgb(HUSH));
    b.core.render!.meshInstances[0].setParameter('uTint', rgb(0xfff0ff));
    b.ent.enabled = b.core.enabled = b.bed.enabled = true;
    b.bed.setPosition(x, y + 0.02, z);
    b.bed.setLocalEulerAngles(0, (x * 53 + z * 31) % 360, 0);
    b.bed.setLocalScale(0.01, 0.01, 0.01);
    this.beams.push(b);
  }
  /** The patient at (x, z) got up (or the beam ran out): put the bed away. */
  private untuck(x: number, z: number): void {
    let best = -1,
      bd = 2.5;
    for (let i = 0; i < this.beams.length; i++) {
      const d = Math.hypot(this.beams[i].x - x, this.beams[i].z - z);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    if (best >= 0) this.endBeam(best);
  }
  private endBeam(i: number): void {
    const b = this.beams[i];
    b.ent.enabled = b.core.enabled = b.bed.enabled = false;
    this.spareBeams.push(b);
    this.beams.splice(i, 1);
  }
  /** Something lobbed from (x0, y0, z0) to (x1, y1, z1) in `dur` s, `h` m above the straight line at its top: a slab (`rock`) or a sheet. */
  private fly(
    rock: boolean,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    dur: number,
    h: number,
  ): void {
    if (this.flights.length >= 8) return;
    const ent =
      (rock ? this.spare.rock : this.spare.sheet).pop() ??
      this.newEnt(rock ? ROCK() : SHEET_FLY(), [toonMat, outlineMat]);
    ent.enabled = true;
    ent.setPosition(x0, y0, z0);
    ent.setLocalScale(1, 1, 1);
    const f: Flight = { ent, rock, x0, y0, z0, x1, y1, z1, t: 0, dur, h };
    if (rock) {
      f.mark = this.spare.mark.pop() ?? this.newEnt(MARK(), markMat);
      f.fill = this.spare.fill.pop() ?? this.newEnt(MARK_FILL(), markMat);
      const fl = y1 - 0.3;
      f.mark.enabled = f.fill.enabled = true;
      f.mark.setPosition(x1, fl + 0.06, z1);
      f.mark.setLocalScale(BRUTE.debrisR, 1, BRUTE.debrisR);
      f.fill.setPosition(x1, fl + 0.065, z1);
      f.fill.setLocalScale(0.01, 1, 0.01);
    }
    this.flights.push(f);
  }
  private endFlight(i: number, landed: boolean): void {
    const f = this.flights[i],
      F = this.d.fx;
    f.ent.enabled = false;
    (f.rock ? this.spare.rock : this.spare.sheet).push(f.ent);
    if (f.mark) {
      f.mark.enabled = false;
      this.spare.mark.push(f.mark);
    }
    if (f.fill) {
      f.fill.enabled = false;
      this.spare.fill.push(f.fill);
    }
    if (landed && !f.rock) {
      _a.x = f.x1;
      _a.y = f.y1;
      _a.z = f.z1;
      F.poof(_a, WHITE, 6, 0.36);
      F.featherPuff(_a, 4, 2.5, 1.4);
    }
    this.flights.splice(i, 1);
  }
  private dropCloth(pid: number, c: Cloth): void {
    if (this.d.mates.has(pid)) c.ent.destroy();
    this.cloths.delete(pid);
  }

  // ---------------------------------------------------------------- frame
  /**
   * Once a frame, after the remotes. Overlays for you (belly interior while PSTATUS.SWALLOWED, the sheet while
   * sheetT > 0, a knocked-flat daze), per-zombie dressing read from Zed.aux (glowing belly, IV bags, raised bell),
   * Nurse beams, shockwave rings in flight, debris markers, and the Alarm Clock's silhouette through walls while it
   * rings (Zed.type === ZT.ALARM && Zed.st === ZSTATE.RING).
   */
  update(dt: number, f: BossFrame): void {
    const { zeds, mates, fx: F } = this.d,
      t = (this.t += dt);
    this.myId = f.me.id;

    // ----- per-zombie dressing
    for (const [zid, type] of this.arriving) {
      const zd = zeds.get(zid);
      if (!zd) continue;
      this.arriving.delete(zid);
      const s = ZTYPES[type].scale,
        c =
          type === ZT.NURSE ? HUSH : type === ZT.BELL ? GOLD : type === ZT.SNACKER ? AMBER : LILAC;
      F.poof({ x: zd.x, y: zd.y + 0.2, z: zd.z }, 0xf3f0ff, 12, 0.5 * s);
      F.burst({ x: zd.x, y: zd.y + s, z: zd.z }, c, 14, 6, 0.2, true, 0.7, 1);
      this.pulse(zd.x, zd.y + 0.08, zd.z, 0.5, 3 * s, 0.6, c);
      this.pulse(zd.x, zd.y + 0.08, zd.z, 0.5, 3 * s, 0.6, c, 0.2);
    }
    for (const zd of zeds.values()) {
      const type = zd.type;
      if (type === ZT.NURSE) this.nurse(zd, this.dressFor(zd), dt, t);
      else if (type === ZT.SNACKER) this.snacker(zd, this.dressFor(zd), dt, t);
      else if (type === ZT.BELL) this.bell(zd, this.dressFor(zd), dt, t);
      else if (type === ZT.SNORER) this.snorer(zd, this.dressFor(zd), dt, t, f.cam);
      else if (type === ZT.SHEEP) this.sheep(zd, this.dressFor(zd), dt, t);
      else if (type === ZT.TOOTH_FAIRY) this.fairy(zd, this.dressFor(zd), dt, t);
      else if (type === ZT.ALARM) {
        if (zd.st === ZSTATE.RING || this.dress.has(zd.id)) this.alarm(zd, this.dressFor(zd), t);
      } else if (type === ZT.BRUTE) {
        const dr = this.dress.get(zd.id);
        if (dr?.rock) this.slab(zd, dr, dt);
      } else if (isPillow(type) && zd.shown && zd.st !== ZSTATE.IDLE) {
        // It moults as it goes.
        const dr = this.dressFor(zd);
        if ((dr.emit -= dt) <= 0) {
          dr.emit = rnd(0.35, 0.8);
          const s = ZTYPES[type].scale;
          F.featherPuff(
            {
              x: zd.x + rnd(-0.4, 0.4) * s,
              y: zd.y + rnd(0.5, 1) * s,
              z: zd.z + rnd(-0.4, 0.4) * s,
            },
            1,
            0.8,
            1.6,
          );
        }
      }
    }
    for (const [zid, dr] of this.dress)
      if (!zeds.has(zid)) {
        this.undress(dr);
        this.dress.delete(zid);
      }

    // ----- the Snorer's gust: streaks down the tunnel over its whole reach and width, so both can be read at a glance
    for (let i = this.gusts.length - 1; i >= 0; i--) {
      const g = this.gusts[i];
      g.t += dt;
      if (g.t >= g.dur) {
        this.gusts.splice(i, 1);
        continue;
      }
      // The zone is wide (the tunnel's walls bound it): the streaks keep to the 8 m either side of his line that a road can be.
      const ux = -Math.sin(g.yaw),
        uz = -Math.cos(g.yaw),
        R = SNORER.gustRange,
        W = Math.min(SNORER.gustWide, 8),
        v = 20;
      // It runs out as the breath does.
      const k = Math.min(1, (g.dur - g.t) / 0.4);
      g.acc += dt * 90 * k;
      g.edge += dt * 22 * k;
      for (; g.acc >= 1; g.acc--) {
        const d = rnd(1.2, R - 1),
          w = rnd(-W, W) * 0.94,
          len = rnd(1.1, 2.4),
          life = Math.min(0.32, (R - d) / v);
        if (life > 0.05)
          F.streak(
            g.x + ux * d - uz * w,
            g.y + rnd(0.15, 2.3),
            g.z + uz * d + ux * w,
            ux * v,
            0,
            uz * v,
            Math.random() < 0.25 ? LILAC : GUST,
            len,
            rnd(0.03, 0.055),
            life,
          );
      }
      // Its two sides, hard along the floor: where the wind stops.
      for (; SNORER.gustWide <= 8 && g.edge >= 1; g.edge--) {
        const d = rnd(0.5, R - 3),
          side = Math.random() < 0.5 ? -W : W;
        F.streak(
          g.x + ux * d - uz * side,
          g.y + 0.07,
          g.z + uz * d + ux * side,
          ux * v * 0.7,
          0,
          uz * v * 0.7,
          GUST_EDGE,
          2.6,
          0.09,
          0.22,
        );
      }
      // Grit curling up where it dies, at the far end of its reach.
      if (Math.random() < dt * 9 * k)
        F.poof(
          { x: g.x + ux * R - uz * rnd(-W, W), y: g.y + 0.15, z: g.z + uz * R + ux * rnd(-W, W) },
          0xe8dcc0,
          2,
          0.3,
        );
    }

    // ----- rings
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      p.t += dt;
      if (p.t < 0) continue;
      const k = p.t / p.dur;
      if (k >= 1) {
        p.ent.enabled = false;
        this.sparePulses.push(p.ent);
        this.pulses.splice(i, 1);
        continue;
      }
      const e = 1 - (1 - k) * (1 - k),
        r = p.r0 + (p.r1 - p.r0) * e;
      p.ent.enabled = true;
      p.ent.setLocalScale(r, 1, r);
      if (p.rise) p.ent.translate(0, (p.rise / p.dur) * dt, 0);
      p.ent.render!.meshInstances[0].setParameter('uAlpha', p.a * (1 - k) * (1 - k * 0.3));
    }
    for (const w of this.waves) {
      if (!w.live) continue;
      w.r += w.speed * dt;
      if (w.r >= w.max) {
        w.live = false;
        w.ent.enabled = false;
        continue;
      }
      const left = w.max - w.r;
      w.shape(w.r, BELL.ringWidth, 0.42);
      w.mi.setParameter('uAlpha', Math.min(1, left / 3) * (0.8 + Math.sin(t * 40) * 0.1));
      // Grit kicked up along the front, where you can see it.
      if ((w.dust -= dt) <= 0) {
        w.dust = 0.03;
        const a = Math.atan2(f.cam.z - w.z, f.cam.x - w.x) + rnd(-1.2, 1.2);
        F.puff(
          w.x + Math.cos(a) * w.r,
          w.y + 0.1,
          w.z + Math.sin(a) * w.r,
          Math.cos(a) * 2,
          rnd(1.5, 3),
          Math.sin(a) * 2,
          Math.random() < 0.5 ? GOLD : 0xe8dcc0,
          0.12,
          0.3,
          9,
        );
      }
    }

    // ----- the Snacker's cone
    for (let i = this.cones.length - 1; i >= 0; i--) {
      const c = this.cones[i],
        zd = zeds.get(c.zid);
      c.t += dt;
      const act = zd ? auxAct(zd.aux) : 0,
        on =
          !!zd && (c.t < 0.3 || act === BACT.snacker.INHALE_WINDUP || act === BACT.snacker.INHALE);
      if (c.t >= c.dur || !on) {
        this.endCone(c.zid);
        continue;
      }
      const mi = c.ent.render!.meshInstances[0],
        R = SNACKER.inhaleRange,
        half = SNACKER.inhaleHalf;
      // Telegraph: it blinks faster as the breath comes. Pull: steady, shivering.
      mi.setParameter(
        'uAlpha',
        c.pulling
          ? 0.75 + Math.sin(t * 30) * 0.12
          : Math.min(1, c.t / 0.15) *
              (0.45 + 0.4 * Math.abs(Math.sin(c.t * (5 + (c.t / c.dur) * 9)))),
      );
      const my = c.y + 1.0 * (zd ? ZTYPES[zd.type].scale : 2);
      c.acc += dt * (c.pulling ? 46 : 9);
      while (c.acc >= 1) {
        c.acc--;
        // Airflow lines: born anywhere in the cone, flying at the mouth.
        const a = c.yaw + rnd(-half, half) * 0.95,
          r = rnd(1.6, R),
          px = c.x - Math.sin(a) * r,
          pz = c.z - Math.cos(a) * r,
          py = c.y + rnd(0.15, 2.4);
        const dx = c.x - px,
          dy = my - py,
          dz = c.z - pz,
          dl = Math.hypot(dx, dy, dz) || 1,
          v = c.pulling ? rnd(11, 16) : rnd(2.5, 4);
        F.streak(
          px,
          py,
          pz,
          (dx / dl) * v,
          (dy / dl) * v,
          (dz / dl) * v,
          Math.random() < 0.3 ? LILAC : 0xffffff,
          c.pulling ? rnd(0.7, 1.3) : 0.35,
          c.pulling ? 0.035 : 0.025,
          Math.min(c.pulling ? 0.45 : 0.5, (dl - 0.8) / v),
        );
        if (c.pulling && Math.random() < 0.3)
          F.puff(
            px,
            c.y + 0.1,
            pz,
            (dx / dl) * v * 0.5,
            0.6,
            (dz / dl) * v * 0.5,
            0xe4dcf8,
            0.12,
            0.4,
            0,
            1.2,
          );
      }
    }

    // ----- the Nurse's beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i],
        zd = zeds.get(b.zid);
      b.t += dt;
      if (b.t > b.dur + 0.4) {
        this.endBeam(i);
        continue;
      }
      const grow = Math.min(1, b.t / 0.3),
        bs = grow * (1 + Math.sin(t * 5) * 0.03);
      b.bed.setLocalScale(bs, bs, bs);
      const lit = !!zd && b.t < b.dur;
      b.ent.enabled = b.core.enabled = lit;
      if (!lit || !zd) continue;
      // From the top of her drip stand to the patient: you can see who she is saving, and where she is.
      const s = ZTYPES[zd.type].scale,
        from = ahead(zd, 0.62 * s, 1.22 * s, _b),
        tx = b.x,
        ty = b.y + 0.3,
        tz = b.z;
      const len = Math.hypot(tx - from.x, ty - from.y, tz - from.z),
        w = 0.13 + Math.sin(t * 22) * 0.035;
      for (const [e, k, al] of [
        [b.ent, 1, 0.5],
        [b.core, 0.33, 0.95],
      ] as const) {
        e.setPosition(from.x, from.y, from.z);
        e.lookAt(tx, ty, tz);
        e.setLocalScale(w * k, w * k, Math.max(0.05, len));
        e.render!.meshInstances[0].setParameter('uAlpha', al * Math.min(1, b.t / 0.12));
      }
      if (Math.random() < dt * 22) {
        const k = Math.random();
        F.puff(
          from.x + (tx - from.x) * k,
          from.y + (ty - from.y) * k,
          from.z + (tz - from.z) * k,
          rnd(-0.4, 0.4),
          rnd(0.2, 0.9),
          rnd(-0.4, 0.4),
          Math.random() < 0.5 ? HUSH : 0xf0d8ff,
          0.1,
          0.45,
          -0.5,
          0,
          true,
        );
      }
      if (Math.random() < dt * 5)
        F.puff(
          tx + rnd(-0.3, 0.3),
          b.y + 0.5,
          tz + rnd(-0.3, 0.3),
          0,
          0.7,
          0,
          LILAC,
          0.1,
          0.8,
          -0.2,
          1.3,
        );
    }

    // ----- things in the air
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const q = this.flights[i];
      q.t += dt;
      const s = Math.min(1, q.t / q.dur);
      const x = q.x0 + (q.x1 - q.x0) * s,
        z = q.z0 + (q.z1 - q.z0) * s,
        y = q.y0 + (q.y1 - q.y0) * s + 4 * q.h * s * (1 - s);
      q.ent.setPosition(x, y, z);
      if (q.rock) {
        q.ent.setLocalEulerAngles(q.t * 300, q.t * 170, 0);
        // The marker fills as the slab comes down: full = now.
        const r = BRUTE.debrisR * s;
        q.fill!.setLocalScale(Math.max(0.01, r), 1, Math.max(0.01, r));
        q.mark!.render!.meshInstances[0].setParameter(
          'uAlpha',
          0.6 + 0.4 * Math.abs(Math.sin(q.t * (8 + s * 14))),
        );
        if (Math.random() < dt * 30)
          F.puff(x, y, z, rnd(-0.4, 0.4), rnd(-0.2, 0.5), rnd(-0.4, 0.4), 0xb8b0cc, 0.12, 0.35, 2);
      } else {
        const fl = 1 + Math.sin(q.t * 26) * 0.12;
        q.ent.setLocalEulerAngles(Math.sin(q.t * 9) * 14, q.t * 420, Math.cos(q.t * 11) * 14);
        q.ent.setLocalScale(fl, 2 - fl, fl);
      }
      // A slab waits for 'crash' (the server's clock) a moment past its time, so the two never disagree visibly.
      if (q.t >= q.dur + (q.rock ? 0.25 : 0)) this.endFlight(i, true);
    }

    // ----- survivors: sheets, drags, stars
    for (const [pid, c] of this.cloths) {
      const m = mates.get(pid);
      c.t += dt;
      if (!m || c.t > c.secs + 0.3 || (c.t > 0.7 && !(m.status & PSTATUS.SHEET))) {
        this.dropCloth(pid, c);
        continue;
      }
      // It settles on them, then flaps as they blunder about.
      const k = Math.min(1, c.t / 0.18),
        w = 1 + Math.sin(t * 9 + pid) * 0.03;
      c.ent.setLocalScale(w * (1.25 - 0.25 * k), 0.4 + 0.6 * k, (2 - w) * (1.25 - 0.25 * k));
    }
    for (const [pid, p] of this.pulls) {
      if ((p.t -= dt) <= 0) {
        this.pulls.delete(pid);
        continue;
      }
      const mine = pid === f.me.id,
        m = mine ? f.me : mates.get(pid);
      if (!m) continue;
      const dx = p.x - m.x,
        dz = p.z - m.z,
        dl = Math.hypot(dx, dz) || 1,
        ux = dx / dl,
        uz = dz / dl;
      // Speed lines streaming past whoever is being dragged, the way they are going.
      for (let n = Math.random() < dt * (mine ? 50 : 16) ? (mine ? 2 : 1) : 0; n > 0; n--) {
        const side = rnd(-1.6, 1.6),
          back = rnd(-1.5, 2.5);
        F.streak(
          m.x + ux * back - uz * side,
          m.y + rnd(0.2, 1.9),
          m.z + uz * back + ux * side,
          ux * 13,
          0,
          uz * 13,
          0xffffff,
          rnd(0.6, 1.1),
          0.03,
          0.22,
        );
      }
    }
    for (const [pid, left] of this.dazed) {
      const m = mates.get(pid);
      if (left - dt <= 0 || (pid !== f.me.id && !m)) {
        this.dazed.delete(pid);
        continue;
      }
      this.dazed.set(pid, left - dt);
      // Stars going round over a flattened teammate (yours are on the overlay).
      if (m && Math.random() < dt * 9) {
        const a = t * 6 + Math.random();
        F.puff(
          m.x + Math.cos(a) * 0.4,
          m.y + 0.75,
          m.z + Math.sin(a) * 0.4,
          -Math.sin(a) * 1.2,
          0.3,
          Math.cos(a) * 1.2,
          0xffd43b,
          0.14,
          0.4,
          0,
          0,
          true,
        );
      }
    }

    this.overlay(dt, f, t);
  }

  /** The Nurse's IV bags: glowing on the pole until popped (aux flags), exactly on their hit spheres. */
  private nurse(zd: Zed, dr: Dress, dt: number, t: number): void {
    const fl = auxFlags(zd.aux),
      mask = fl & 7;
    if (mask !== dr.mask) {
      dr.bags?.destroy();
      dr.bagHalo?.destroy();
      dr.bags = dr.bagHalo = undefined;
      const m = bagMesh(mask);
      if (m) {
        dr.bags = this.newEnt(m[0], [bagMat, outlineMat]);
        dr.bagHalo = this.newEnt(m[1], haloMat);
      }
      dr.mask = mask;
    }
    for (const e of [dr.bags, dr.bagHalo]) {
      if (!e) continue;
      e.enabled = zd.shown;
      e.setPosition(zd.x, zd.y, zd.z);
      e.setLocalEulerAngles(0, zd.ry * RAD, 0);
    }
    dr.bagHalo?.render!.meshInstances[0].setParameter('uAlpha', 0.5 + Math.sin(t * 3.1) * 0.12);
    if (!zd.shown) return;
    // Enraged: steaming, and the odd cross little star.
    if (fl & BFLAG.NURSE_ENRAGED && (dr.emit -= dt) <= 0) {
      dr.emit = 0.16;
      const s = ZTYPES[zd.type].scale;
      this.d.fx.puff(
        zd.x + rnd(-0.3, 0.3),
        zd.y + 1.35 * s,
        zd.z + rnd(-0.3, 0.3),
        0,
        1.8,
        0,
        0xffd0d8,
        0.22,
        0.6,
        -0.4,
        1.4,
      );
      if (Math.random() < 0.3)
        this.d.fx.puff(
          zd.x + rnd(-0.4, 0.4),
          zd.y + 1.3 * s,
          zd.z + rnd(-0.4, 0.4),
          rnd(-1, 1),
          2,
          rnd(-1, 1),
          0xff4d6d,
          0.16,
          0.4,
          0,
          0,
          true,
        );
    }
  }

  /** The Snacker's belly: a faint glow always, swelling through the telegraph, bright and hit-flashing while someone is inside. */
  private snacker(zd: Zed, dr: Dress, dt: number, t: number): void {
    const act = auxAct(zd.aux),
      full = (auxFlags(zd.aux) & BFLAG.SNACKER_FULL) !== 0;
    const p = bossParts(zd.type, packAux(BACT.snacker.CHEW, BFLAG.SNACKER_FULL))[0];
    if (!p) return;
    const bx = zd.x - Math.sin(zd.ry) * p.f,
      by = zd.y + p.y,
      bz = zd.z - Math.cos(zd.ry) * p.f,
      rad = p.rad;
    dr.glow ??= halo(rad * 2.1, AMBER);
    if (!dr.shell) {
      dr.shell = this.newEnt(BALL(), beamMat);
      dr.shell.render!.meshInstances[0].setParameter('uTint', rgb(0xffc46a));
    }
    dr.flash = Math.max(0, dr.flash - dt * 3.5);
    if (!full)
      dr.ramp =
        act === BACT.snacker.INHALE_WINDUP
          ? Math.min(1, dr.ramp + dt / SNACKER.inhaleWindup)
          : Math.max(0, dr.ramp - dt * 2);
    // You, inside it: its body is not drawn (the belly's inside is: see `overlay`), nor its glow.
    const hidden = !zd.shown || zd.id === this.inside;
    if (zd.id === this.inside) zd.chibi.visible = false;
    dr.glow.enabled = !hidden;
    dr.shell.enabled = !hidden && (full || dr.flash > 0.02);
    dr.glow.setPosition(bx, by, bz);
    dr.glow.render!.meshInstances[0].setParameter(
      'uAlpha',
      Math.min(
        1.6,
        (full
          ? 0.7 + Math.sin(t * 7) * 0.18 + dr.ramp * 0.3
          : 0.2 + Math.sin(t * 2) * 0.05 + dr.ramp * 0.5) +
          dr.flash * 0.7,
      ),
    );
    const k = rad * (1.04 + Math.sin(t * 9) * 0.025 + dr.flash * 0.08);
    dr.shell.setPosition(bx, by, bz);
    dr.shell.setLocalScale(k, k, k);
    dr.shell.render!.meshInstances[0].setParameter(
      'uAlpha',
      Math.min(0.9, (full ? 0.16 + dr.ramp * 0.2 : 0) + dr.flash * 0.5),
    );
  }

  /**
   * The Snorer's nose bubble: it swells from the tip of his nose to exactly the BPART.BUBBLE hit sphere (the same sphere
   * shots.ts tests and the Testing Room overlay draws) through the first half of an inhale and trembles there. Between
   * breaths, Zs drift up off him; choking, sweat flies.
   */
  private snorer(zd: Zed, dr: Dress, dt: number, t: number, cam: V3): void {
    const A = BACT.snorer,
      act = auxAct(zd.aux),
      p = bossParts(zd.type, packAux(A.INHALE, 0))[0];
    if (!p) return;
    if (!dr.glow) {
      dr.glow = this.newEnt(BALL(), [bubbleMat, bubbleInk]);
      dr.glow.render!.meshInstances[0].setParameter(
        'uTint',
        (dr.tint = new Float32Array(rgb(BUBBLE))),
      );
      dr.shell = this.newEnt(BALL(), shineMat);
    }
    // The line his breath reaches (and beyond which shots at him do nothing): dashes right across the road SNORER.gustRange m
    // in front of him, which go with him when he rolls. And the flush that comes up his face when he chokes.
    const ux = -Math.sin(zd.ry),
      uz = -Math.cos(zd.ry),
      sc = ZTYPES[zd.type].scale;
    if (!dr.bags) {
      const parts: Geo[] = [],
        alpha: number[] = [],
        W = Math.min(SNORER.gustWide, 16);
      for (let i = 0; i < Math.ceil((2 * W) / 1.2); i++) {
        const g = put(box(), i % 2 ? WHITE : GOLD, -W + 0.6 + i * 1.2, 0, 0, 0.8, 0.01, 0.22);
        parts.push(
          g,
          put(
            box(),
            i % 2 ? WHITE : GOLD,
            -W + 0.6 + i * 1.2,
            0,
            -0.45,
            0.3,
            0.01,
            0.3,
            0,
            Math.PI / 4,
          ),
        );
      }
      const g = merge(parts);
      for (let i = 0; i < g.pos.length / 3; i++) alpha.push(235);
      dr.bags = this.newEnt(toMesh(device, g, false, alpha), markMat);
      dr.bagHalo = this.newEnt(BALL(), blushMat);
    }
    dr.bags.enabled = zd.shown;
    dr.bags.setPosition(zd.x + ux * SNORER.gustRange, zd.y + 0.05, zd.z + uz * SNORER.gustRange);
    dr.bags.setEulerAngles(0, zd.ry * RAD, 0);
    dr.bags.render!.meshInstances[0].setParameter('uAlpha', 0.7 + Math.sin(t * 3) * 0.2);
    const L = snorerLayout(),
      choke = act === A.CHOKE;
    dr.heave += ((choke ? 1 : 0) - dr.heave) * Math.min(1, dt * 5);
    dr.bagHalo!.enabled = zd.shown && dr.heave > 0.03;
    if (dr.bagHalo!.enabled) {
      const hr = 0.37 * BOSS_RIG.snorer.headS * sc * (1.06 + Math.sin(t * 23) * 0.03);
      dr.bagHalo!.setPosition(
        zd.x - uz * L.head.x * sc - ux * L.head.z * sc,
        zd.y + L.head.y * sc,
        zd.z + ux * L.head.x * sc - uz * L.head.z * sc,
      );
      dr.bagHalo!.setLocalScale(hr, hr, hr);
      dr.bagHalo!.render!.meshInstances[0].setParameter(
        'uAlpha',
        dr.heave * (0.42 + Math.sin(t * 9) * 0.1),
      );
    }
    const live = act === A.INHALE;
    dr.ramp = live
      ? Math.min(1, dr.ramp + dt / (SNORER.inhale * 0.5))
      : Math.max(0, dr.ramp - dt * 9);
    dr.flash = Math.max(0, dr.flash - dt * 5);
    const on = zd.shown && dr.ramp > 0.02;
    dr.glow.enabled = dr.shell!.enabled = on;
    if (on) {
      const fx = -Math.sin(zd.ry),
        fz = -Math.cos(zd.ry),
        rad = p.rad;
      const cx = zd.x + fx * p.f - fz * p.r,
        cy = zd.y + p.y,
        cz = zd.z + fz * p.f + fx * p.r;
      // The nose it hangs from (bossmodels.ts snorerLayout): below the sphere's middle and back toward his face.
      const nx = cx - fx * rad * 0.8,
        ny = cy - rad * 0.6,
        nz = cz - fz * rad * 0.8;
      const e = 1 - (1 - dr.ramp) * (1 - dr.ramp),
        k = 0.22 + 0.78 * e;
      const r =
        rad *
        k *
        (1 + (dr.ramp >= 1 ? Math.sin(t * 11) * 0.02 : Math.sin(t * 23) * 0.035) + dr.flash * 0.09);
      const bx = nx + (cx - nx) * k,
        by = ny + (cy - ny) * k,
        bz = nz + (cz - nz) * k;
      dr.glow.setPosition(bx, by, bz);
      dr.glow.setLocalScale(r, r, r);
      // Hit: it blinks white.
      const c = rgb(BUBBLE),
        w = dr.flash,
        tint = dr.tint!;
      tint[0] = c[0] + (1 - c[0]) * w;
      tint[1] = c[1] + (1 - c[1]) * w;
      tint[2] = c[2] + (1 - c[2]) * w;
      // The shine sits on the side you look from, up and to one side.
      let dx = cam.x - bx,
        dy = cam.y - by + 0.9 * r,
        dz = cam.z - bz;
      const dl = Math.hypot(dx, dy, dz) || 1;
      dx /= dl;
      dy /= dl;
      dz /= dl;
      const sx = dx - dz * 0.45,
        sy = dy + 0.5,
        sz = dz + dx * 0.45,
        sl = Math.hypot(sx, sy, sz) || 1;
      dr.shell!.setPosition(
        bx + (sx / sl) * r * 0.86,
        by + (sy / sl) * r * 0.86,
        bz + (sz / sl) * r * 0.86,
      );
      dr.shell!.setLocalScale(r * 0.2, r * 0.2, r * 0.2);
    }
    if (!zd.shown || (dr.emit -= dt) > 0) return;
    const s = ZTYPES[zd.type].scale,
      hx = zd.x - Math.sin(zd.ry) * 0.2 * s,
      hz = zd.z - Math.cos(zd.ry) * 0.2 * s;
    if (act === A.CHOKE) {
      // Awake and choking (he takes double now): red in the face, sweat and steam flying, stars round his head.
      dr.emit = 0.09;
      this.d.fx.puff(
        hx + rnd(-0.6, 0.6),
        zd.y + 1.0 * s,
        hz + rnd(-0.6, 0.6),
        rnd(-1, 1),
        rnd(2.5, 4),
        rnd(-1, 1),
        0xff6b5a,
        0.14,
        0.45,
        -1,
        1.2,
      );
      this.d.fx.puff(
        hx + rnd(-0.5, 0.5),
        zd.y + 0.8 * s,
        hz + rnd(-0.5, 0.5),
        rnd(-3, 3),
        rnd(2, 5),
        rnd(-3, 3),
        0x8fd8ff,
        0.09,
        0.5,
        12,
      );
      if (Math.random() < 0.3)
        this.d.fx.puff(
          hx,
          zd.y + 0.95 * s,
          hz,
          rnd(-2, 2),
          3,
          rnd(-2, 2),
          GOLD,
          0.2,
          0.4,
          2,
          0,
          true,
        );
    } else if (act === A.REST && dr.ramp <= 0 && (dr.flash2 = (dr.flash2 ?? 0) + 1) % 2 === 0) {
      // Drawing breath for the next blow: air streaming in to his face from down the road.
      dr.emit = 0.2;
      for (let i = 0; i < 3; i++) {
        const d = rnd(3, 7),
          w = rnd(-2, 2);
        this.d.fx.streak(
          zd.x + ux * d - uz * w,
          zd.y + rnd(0.4, 2),
          zd.z + uz * d + ux * w,
          -ux * 9,
          0,
          -uz * 9,
          GUST,
          0.6,
          0.03,
          0.3,
        );
      }
    } else if (act === A.REST) {
      // Zs: three stars, each bigger than the last, drifting up and off to one side.
      dr.emit = 0.42;
      const n = (dr.mask = (dr.mask + 1) % 3);
      this.d.fx.puff(
        hx + n * 0.25,
        zd.y + 0.9 * s + n * 0.3,
        hz,
        0.5,
        1.1,
        0.2,
        LILAC,
        0.12 + n * 0.07,
        1.1,
        -0.3,
        0,
        true,
      );
    } else dr.emit = 0.2;
  }

  /** The raised bell: the mouth glows brighter through the telegraph (the clapper is in there), flashes when hit, sparks while jammed. */
  private bell(zd: Zed, dr: Dress, dt: number, t: number): void {
    const s = ZTYPES[zd.type].scale,
      act = auxAct(zd.aux),
      up = act === BACT.bell.RAISE;
    const p = bossParts(zd.type, packAux(BACT.bell.RAISE, 0))[0];
    if (!p) return;
    const cx = zd.x - Math.sin(zd.ry) * p.f,
      cy = zd.y + p.y,
      cz = zd.z - Math.cos(zd.ry) * p.f;
    dr.glow ??= halo(p.rad * 4.2, GOLD);
    dr.flash = Math.max(0, dr.flash - dt * 4);
    dr.ramp = up ? Math.min(1, dr.ramp + dt / BELL.raise) : 0;
    dr.glow.enabled = zd.shown && up;
    dr.glow.setPosition(cx, cy, cz);
    dr.glow.render!.meshInstances[0].setParameter(
      'uAlpha',
      Math.min(
        1.8,
        0.25 + dr.ramp * dr.ramp * 0.9 + Math.sin(t * (8 + dr.ramp * 20)) * 0.1 + dr.flash,
      ),
    );
    if (!zd.shown || (dr.emit -= dt) > 0) return;
    if (up) {
      // Motes drawn up into the mouth as it charges.
      dr.emit = 0.07;
      const a = Math.random() * TAU,
        r = rnd(0.8, 1.8);
      this.d.fx.streak(
        cx + Math.cos(a) * r,
        cy - rnd(0.2, 1.4),
        cz + Math.sin(a) * r,
        -Math.cos(a) * r * 3,
        rnd(1.5, 3),
        -Math.sin(a) * r * 3,
        GOLD,
        0.3,
        0.03,
        0.3,
      );
    } else if (act === BACT.bell.JAMMED) {
      dr.emit = 0.22;
      const q = ahead(zd, 0.7 * s, 0.85 * s);
      this.d.fx.burst(q, Math.random() < 0.5 ? GOLD : 0xffffff, 2, 3.5, 0.13, true, 0.35, 3);
    }
  }

  /** Counting Sheep: chest & back jersey number (1..9), pulsing golden halo when lit, charge sparks/steam. */
  private sheep(zd: Zed, dr: Dress, dt: number, t: number): void {
    const n = sheepNum(zd.aux) || 1,
      lit = sheepLit(zd.aux),
      act = auxAct(zd.aux),
      key = (lit ? 16 : 0) | n;
    if (!dr.badge) dr.badge = this.newEnt(SHEEP_BADGE(), sheepBadgeMat(n, lit));
    else if (key !== dr.mask) dr.badge.render!.meshInstances[0].material = sheepBadgeMat(n, lit);
    dr.mask = key;
    const bm = zd.chibi.body.getWorldTransform();
    const d = bm.data;
    const sx = Math.hypot(d[0], d[1], d[2]) || 1,
      sy = Math.hypot(d[4], d[5], d[6]) || 1,
      sz = Math.hypot(d[8], d[9], d[10]) || 1;
    const rd = _sbRot.data;
    rd[0] = d[0] / sx;
    rd[1] = d[1] / sx;
    rd[2] = d[2] / sx;
    rd[3] = 0;
    rd[4] = d[4] / sy;
    rd[5] = d[5] / sy;
    rd[6] = d[6] / sy;
    rd[7] = 0;
    rd[8] = d[8] / sz;
    rd[9] = d[9] / sz;
    rd[10] = d[10] / sz;
    rd[11] = 0;
    rd[12] = 0;
    rd[13] = 0;
    rd[14] = 0;
    rd[15] = 1;
    bm.getTranslation(_sbPos);
    _sbQuat.setFromMat4(_sbRot);
    dr.badge.enabled = zd.shown;
    dr.badge.setPosition(_sbPos);
    dr.badge.setRotation(_sbQuat);
    dr.badge.setLocalScale(sx, sy, sz);
    dr.glow ??= halo(1.75, GOLD);
    dr.glow.enabled = zd.shown && lit;
    if (dr.glow.enabled) {
      dr.glow.setPosition(_sbPos.x, _sbPos.y + 0.1, _sbPos.z);
      dr.glow.render!.meshInstances[0].setParameter('uAlpha', 0.55 + Math.sin(t * 5.2) * 0.2);
    }
    if (!zd.shown || (dr.emit -= dt) > 0) return;
    if (act === BACT.sheep.CHARGE || act === BACT.sheep.WINDUP) {
      dr.emit = 0.12;
      this.d.fx.puff(
        zd.x + rnd(-0.35, 0.35),
        zd.y + 0.9,
        zd.z + rnd(-0.35, 0.35),
        rnd(-0.8, 0.8),
        1.5,
        rnd(-0.8, 0.8),
        act === BACT.sheep.CHARGE ? 0xf08fb2 : 0xfff3b0,
        0.16,
        0.45,
        -0.3,
        1.2,
      );
    }
  }

  /** Tooth Fairy: glowing coin pouch when carrying loot, sparkle trail while fleeing, dizzy stars when tripped. */
  private fairy(zd: Zed, dr: Dress, dt: number, t: number): void {
    const act = tfAct(zd.aux),
      stolen = tfStolen(zd.aux);
    dr.glow ??= halo(0.95, GOLD);
    dr.glow.enabled = zd.shown && (stolen || act === TFACT.FLEE);
    if (dr.glow.enabled) {
      const px = zd.x + Math.cos(zd.ry) * 0.22 + Math.sin(zd.ry) * 0.12,
        pz = zd.z - Math.sin(zd.ry) * 0.22 + Math.cos(zd.ry) * 0.12;
      dr.glow.setPosition(px, zd.y + 0.45, pz);
      dr.glow.render!.meshInstances[0].setParameter('uAlpha', 0.55 + Math.sin(t * 7.5) * 0.2);
    }
    if (!zd.shown || (dr.emit -= dt) > 0) return;
    if (act === TFACT.FLEE) {
      dr.emit = 0.14;
      this.d.fx.burst(
        { x: zd.x + rnd(-0.2, 0.2), y: zd.y + 0.55, z: zd.z + rnd(-0.2, 0.2) },
        GOLD,
        2,
        2.5,
        0.1,
        true,
        0.35,
        2,
      );
    } else if (act === TFACT.TRIPPED) {
      dr.emit = 0.18;
      const a = t * 6;
      this.d.fx.puff(
        zd.x + Math.cos(a) * 0.32,
        zd.y + 0.72,
        zd.z + Math.sin(a) * 0.32,
        -Math.sin(a) * 1.1,
        0.2,
        Math.cos(a) * 1.1,
        GOLD,
        0.13,
        0.35,
        0,
        0,
        true,
      );
    }
  }

  /** A ringing Alarm Clock, seen through walls: its posed mesh drawn again with no depth test, pulsing with the ring. */
  private alarm(zd: Zed, dr: Dress, t: number): void {
    const ringing = zd.st === ZSTATE.RING;
    if (!ringing) {
      if (dr.xray) {
        app.scene.layers.getLayerById(WORLD)?.removeMeshInstances([dr.xray]);
        dr.xray.destroy();
        dr.xray = undefined;
      }
      this.dress.delete(zd.id);
      return;
    }
    if (!dr.xray || dr.xray.mesh !== zd.chibi.mesh) {
      if (dr.xray) {
        app.scene.layers.getLayerById(WORLD)?.removeMeshInstances([dr.xray]);
        dr.xray.destroy();
      }
      const mi = (dr.xray = draw(zd.chibi.mesh, xrayMat));
      mi.node = zd.chibi.root; // its transforms are kept up by remotes.ts whether or not the horde draws it
      mi.setParameter('uParts[0]', zd.chibi.parts);
      mi.setParameter('uTint', (dr.tint = new Float32Array(3)));
      app.scene.layers.getLayerById(WORLD)?.addMeshInstances([mi]);
    }
    // Two beats a second, like the bell on it.
    const k = 0.2 + 0.2 * Math.abs(Math.sin(t * 6.3));
    dr.tint![0] = k;
    dr.tint![1] = k * 0.78;
    dr.tint![2] = k * 0.16;
  }

  /** The slab a Brute is heaving: out of the ground and up over its head, shaking, until 'debris' takes it. */
  private slab(zd: Zed, dr: Dress, dt: number): void {
    const rock = dr.rock!,
      s = ZTYPES[zd.type].scale;
    dr.heaveT += dt;
    if (dr.heaveT > dr.heave + 0.6 || (dr.heaveT > 0.3 && zd.st !== ZSTATE.WINDUP)) {
      rock.enabled = false;
      this.spare.rock.push(rock);
      dr.rock = undefined;
      return;
    }
    const k = Math.min(1, dr.heaveT / (dr.heave * 0.55)),
      e = k * k * (3 - 2 * k),
      sh = Math.sin(dr.heaveT * 60) * 0.02;
    rock.enabled = zd.shown;
    // From the floor in front of it to BRUTE.handY, where the lob starts.
    const f = (1 - e) * 0.7 * s;
    rock.setPosition(
      zd.x - Math.sin(zd.ry) * f + sh,
      zd.y + 0.2 + (BRUTE.handY + 0.25 - 0.2) * e,
      zd.z - Math.cos(zd.ry) * f,
    );
    rock.setLocalEulerAngles(e * 40, zd.ry * RAD + e * 30, sh * 200);
    const sc = 0.5 + 0.5 * e;
    rock.setLocalScale(sc, sc, sc);
    if (k < 1 && Math.random() < dt * 20)
      this.d.fx.puff(
        zd.x - Math.sin(zd.ry) * 0.7 * s + rnd(-0.3, 0.3),
        zd.y + 0.1,
        zd.z - Math.cos(zd.ry) * 0.7 * s + rnd(-0.3, 0.3),
        rnd(-1, 1),
        rnd(1, 3),
        rnd(-1, 1),
        0x8f87a8,
        0.1,
        0.4,
        9,
      );
  }

  /** What covers your own view: the belly's inside, the sheet, the daze, the acid at your feet. */
  private overlay(dt: number, f: BossFrame, t: number): void {
    const me = f.me,
      D = this.dom,
      S = this.shown;
    // Swallowed: from the 'bfx' SWALLOW until SPIT, or by the snapshot's status bit (a missed event).
    const gut = (me.status & PSTATUS.SWALLOWED) !== 0 && me.pinBy !== 0;
    if (gut) this.inside = me.pinBy;
    else if (this.inside && !this.d.zeds.has(this.inside)) this.inside = 0;
    else if (this.inside && me.pinBy === 0 && (this.gutFlash -= dt * 2) <= 0) this.inside = 0; // spat out without the event
    this.gutFlash = Math.max(0, this.gutFlash - dt * 2.5);
    const inside = this.inside !== 0;
    if (inside) {
      const e = (this.belly ??= (() => {
        const b = this.newEnt(INSIDE(), insideMat);
        b.render!.meshInstances[0].setParameter('uTint', this.bellyTint);
        return b;
      })());
      e.enabled = true;
      // Round the camera, far enough to clear the weapon; it heaves with every chew and turns slowly, so the supper drifts by.
      const sq = Math.sin(t * 5.5) * 0.05,
        r = 2.3;
      e.setPosition(f.cam.x, f.cam.y - 0.25, f.cam.z);
      e.setLocalScale(r * (1 + sq), r * (0.86 - sq), r * (1 + sq));
      e.setLocalEulerAngles(Math.sin(t * 1.3) * 3, t * 7, Math.cos(t * 1.7) * 3);
      // Lit from outside by every hit on it, and brighter the nearer it is to bursting.
      const k = 0.82 + Math.sin(t * 5.5) * 0.06 + this.gutBreak * 0.35 + this.gutFlash * 0.9;
      this.bellyTint[0] = k;
      this.bellyTint[1] = k * (0.94 + this.gutFlash * 0.06);
      this.bellyTint[2] = k * (0.9 + this.gutFlash * 0.1);
    } else if (this.belly) this.belly.enabled = false;
    const bellyA = inside ? 0.75 + Math.sin(t * 5.5) * 0.2 - this.gutFlash * 0.4 : 0;
    if (Math.abs(bellyA - S.belly) > 0.01) {
      S.belly = bellyA;
      D.belly.style.opacity = bellyA.toFixed(2);
    }

    if (this.acidHold > 0) {
      this.acidHold -= dt;
      this.acid += (this.acidTo - this.acid) * Math.min(1, dt * 5);
    } else this.acid = Math.max(0, this.acid - dt * 0.9); // out of it: fades over about a second
    const acidA = Math.min(1, this.acid);
    if (Math.abs(acidA - S.acid) > 0.01) {
      S.acid = acidA;
      D.acid.style.opacity = acidA.toFixed(2);
    }

    // Knocked flat: the edges go dark and three stars go round.
    const kd = me.kdT > 0 ? Math.min(1, me.kdT / 0.25) : 0;
    if (Math.abs(kd - S.kd) > 0.01) {
      S.kd = kd;
      D.kd.style.opacity = kd.toFixed(2);
    }
    if (kd > 0)
      for (let i = 0; i < D.stars.length; i++) {
        const a = t * 3.2 + (i * TAU) / 3,
          st = D.stars[i].style;
        st.left = `${(50 + Math.cos(a) * 16).toFixed(1)}%`;
        st.top = `${(30 + Math.sin(a) * 7).toFixed(1)}%`;
        st.transform = `scale(${(0.75 + Math.sin(a) * 0.3).toFixed(2)}) rotate(${Math.round(t * 200 + i * 40)}deg)`;
      }

    // The sheet: dropped over the whole view, whipped away when it comes off.
    const sheet = me.sheetT > 0 ? 1 : 0;
    if (sheet !== S.sheet) {
      S.sheet = sheet;
      D.sheet.className = sheet ? 'sheet on' : 'sheet off';
    }
  }

  /** A reset or a new chapter: drop every overlay, ring, beam and marker. */
  clear(): void {
    for (const dr of this.dress.values()) this.undress(dr);
    this.dress.clear();
    for (const p of this.pulses) {
      p.ent.enabled = false;
      this.sparePulses.push(p.ent);
    }
    this.pulses.length = 0;
    for (const w of this.waves) {
      w.live = false;
      w.ent.enabled = false;
    }
    while (this.cones.length) this.endCone(this.cones[0].zid);
    while (this.beams.length) this.endBeam(0);
    while (this.flights.length) this.endFlight(0, false);
    for (const [pid, c] of [...this.cloths]) this.dropCloth(pid, c);
    this.pulls.clear();
    this.dazed.clear();
    this.arriving.clear();
    this.inside = 0;
    this.gutFlash = this.gutBreak = this.acid = this.acidTo = this.acidHold = 0;
    if (this.belly) this.belly.enabled = false;
    const D = this.dom,
      S = this.shown;
    D.belly.style.opacity = D.acid.style.opacity = D.kd.style.opacity = '0';
    D.sheet.className = 'sheet';
    S.belly = S.acid = S.kd = 0;
    S.sheet = 0;
  }
}
