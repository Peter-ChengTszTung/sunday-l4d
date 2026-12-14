// The ground: one painted texture per chunk (paving, grout, baked contact
// shadows, puddles, litter, floor signage), plus the geometry that sits on it:
// curbs, lane dashes, sunken animated water and its banks.
import * as pc from 'playcanvas';
import { TILE, STOREY } from '../../../shared/constants';
import { F } from '../../../shared/level';
import { type Geo, box, make, trs } from '../geo';
import {
  Batch,
  DRAW,
  drawAs,
  device,
  meshEntity,
  toonTexMat,
  canvasTexture,
  freeTexture,
  whiteTex,
  pixelAngle,
  rgb,
} from './gfx';
import { type Ctx, newGeo, mix3, storeyOfY } from '../worldkit';
import { t } from '../i18n';
import { PX, groundPlan, floorColors } from '../ground-plan';
export { floorColors } from '../ground-plan';
const T = TILE;
/** Floor lettering and guide arrows are decals from their own atlas: pixels per tile (1.6 cm texels), and how high they lie over the floor (m). */
const DPX = 128,
  DECAL_Y = 0.01;
/** Widest a decal atlas gets (pixels); its sprites are packed in rows. */
const ATLAS_W = 1024;
const FONT =
  'ui-rounded, "Arial Rounded MT Bold", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif';
import { waterLevelOf } from '../water-level';
/** How far (m) water that reaches the map edge carries on past it, out into the fog. */
const WATER_RUN = 260; // past any chapter's fog: water carved to a map's very edge is open sea to the horizon
// Chunk textures are streamed: painted when a chunk comes within the fog distance plus LOAD metres of the
// camera, and freed once it is DROP metres beyond it (the gap is hysteresis, so pacing a boundary is free).
// Each chunk texture is ~5 MB with mips, so DROP stays tight: a chunk behind the fog is only worth a repaint.
// LOAD is also the approach band in which a chunk is painted a little each frame (see `update`). If a chunk
// reached the fog edge before its paint was done, the rest would be painted at once. At twice running speed, at
// 20 fps, that never happened.
const LOAD = 12,
  DROP = 16;
// Slack on the camera-to-chunk distance: metres, and screen pixels (see `update`; half a pixel is the true bound).
const SLACK_M = 1,
  SLACK_PX = 0.75;
/** Milliseconds of painting a frame may spend on the approach band (a whole chunk took 4-7 ms in one go). */
const BUDGET_MS = 1.5;

/**
 * A texture's paint as a generator that pauses between rows of tiles. While the chunk streams in, it runs a few
 * rows a frame; when the chunk must show now, it runs to the end. Either way the canvas gets the same calls in
 * the same order, only spread over frames. (The browser can still rasterise a few anti-aliased edge pixels a
 * shade differently, depending on where it flushed the canvas between frames.)
 */
interface Plan {
  cv: HTMLCanvasElement;
  steps: Generator<void, void, void>;
}
const paintAll = (p: Plan): HTMLCanvasElement => {
  while (!p.steps.next().done);
  return p.cv;
};

interface Chunk {
  mi: pc.MeshInstance;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  tex: pc.Texture | null;
  plan: () => Plan;
  /** Distance (m) the last `update` measured to the camera. */ d: number;
  /** The floors of the storeys above the ground (one atlas for the chunk): streamed by horizontal distance. */ upper?: boolean;
  /** A decal mesh (lettering, arrows): hidden while its atlas is not loaded. */ decal?: boolean;
}
export interface Ground {
  /** Loads / frees chunk textures around the camera. Call every frame before rendering. */
  update(camX: number, camY: number, camZ: number): void;
  dispose(): void;
}

const waterVS = /* glsl */ `
  attribute vec3 aPosition; attribute vec4 aColor;
  uniform mat4 matrix_model; uniform mat4 matrix_viewProjection;
  varying vec3 vW; varying float vShore;
  void main(void) { vec4 w = matrix_model * vec4(aPosition, 1.0); vW = w.xyz; vShore = aColor.r; gl_Position = matrix_viewProjection * w; }`;
const waterFS = /* glsl */ `
  varying vec3 vW; varying float vShore;
  uniform vec3 uTint; uniform vec3 uSkyTint; uniform vec3 uBandTint; uniform float uTime;
  uniform vec3 uAmbHi; uniform vec3 uSunCol; uniform vec3 uLampWarm; uniform vec3 uLampCool; uniform sampler2D uLightMap; uniform vec2 uLightScale;
  uniform vec3 uFogCol; uniform vec2 uFogRange; uniform vec3 view_position;
  void main(void) {
    vec2 p = vW.xz;
    // Three crossing swells, quantised into flat bands that drift.
    float w = sin(p.x * 0.9 + uTime * 0.7) + sin(p.y * 1.2 - uTime * 0.55) + sin((p.x + p.y) * 0.6 + uTime * 0.4);
    float b = floor((w / 6.0 + 0.5) * 4.0) / 3.0;
    vec3 c = mix(uTint * 0.72, uBandTint, clamp(b, 0.0, 1.0) * 0.55);
    // Broken organic glints combining two non-harmonic rotated wave domains (prevents gridded diagonal streaks on wide harbor channels).
    vec2 rp = vec2(p.x * 0.71 - p.y * 0.70, p.x * 0.70 + p.y * 0.71);
    float gl1 = sin(p.x * 2.1 - uTime * 0.85 + sin(p.y * 1.1 + uTime * 0.35) * 1.7) * sin(p.y * 0.67 + uTime * 0.2);
    float gl2 = sin(rp.x * 1.37 + uTime * 0.52 + cos(rp.y * 0.83 - uTime * 0.28) * 1.4) * cos(rp.y * 0.53 - uTime * 0.17);
    float gl = gl1 * 0.58 + gl2 * 0.52;
    c = mix(c, uSkyTint * 0.55 + 0.45, step(0.86, gl) * 0.68);
    // Foam line lapping at the banks (softly tinted and shoulder-clamped so lamps never clip corners to pure white).
    float foam = step(0.84 + 0.08 * sin(uTime * 1.3 + (p.x + p.y) * 1.7), vShore);
    c = mix(c, mix(uTint, vec3(0.82, 0.92, 0.97), 0.62), foam * 0.56);
    vec3 lm = texture2D(uLightMap, p * uLightScale).rgb;
    vec3 light = uAmbHi + uSunCol * 0.9 + uLampWarm * step(0.3, lm.g) * 0.95 + uLampCool * step(0.3, lm.b) * 0.85;
    c *= light;
    float mx = max(c.r, max(c.g, c.b));
    if (mx > 0.86) c *= (0.86 + 0.08 * (mx - 0.86) / (mx - 0.6)) / mx;
    float f = clamp((distance(vW, view_position) - uFogRange.x) / (uFogRange.y - uFogRange.x), 0.0, 1.0);
    gl_FragColor = vec4(mix(c, uFogCol, f), 1.0);
  }`;

export function buildGround(ctx: Ctx, batchFor: (x: number, z: number) => Batch): Ground {
  const { def, W, H, theme } = ctx,
    { levels, WH } = ctx.S;

  const { paintTiles, bevelAt, bevelHasFloor, streets, railBed } = groundPlan(ctx);
  let hasWater = false;
  for (let i = 0; i < WH && !hasWater; i++) hasWater = def.floor[i] === F.WATER;
  const floorBase = floorColors(theme);
  const skyTint = rgb(theme.sky[0]);

  const waterMat = ctx.mat(
    new pc.ShaderMaterial({
      uniqueName: 'Water',
      attributes: { aPosition: pc.SEMANTIC_POSITION, aColor: pc.SEMANTIC_COLOR },
      vertexGLSL: waterVS,
      fragmentGLSL: waterFS,
    }),
  );
  waterMat.setParameter('uTint', floorBase(F.WATER));
  waterMat.setParameter('uSkyTint', skyTint);
  waterMat.setParameter(
    'uBandTint',
    mix3(floorBase(F.WATER), mix3(rgb(theme.sky[1]), rgb(theme.fog), 0.5), 0.5),
  );
  waterMat.update();
  drawAs(DRAW.WATER, waterMat);

  /** Paints the ground of one chunk (tile rect; see `Plan`). Deterministic, so a chunk can be repainted at any time. */
  const planChunk = (cx0: number, cz0: number, cx1: number, cz1: number): Plan => {
    const cw = cx1 - cx0,
      chh = cz1 - cz0;
    const cv = document.createElement('canvas');
    cv.width = cw * PX;
    cv.height = chh * PX;
    const g = cv.getContext('2d')!;
    return {
      cv,
      steps: (function* () {
        g.fillStyle = '#1a1730';
        g.fillRect(0, 0, cv.width, cv.height);
        g.translate(-cx0 * PX, -cz0 * PX);
        yield* paintTiles(g, 0, cx0, cz0, cx1, cz1);
      })(),
    };
  };
  const floorOf = (x: number, z: number) => ctx.floorOf(x, z, 0);

  const chunks: Chunk[] = [];
  const waterY = waterLevelOf(def.id);
  ctx.chunks((cx0, cz0, cx1, cz1) => {
    let any = false;
    for (let z = cz0; z < cz1 && !any; z++)
      for (let x = cx0; x < cx1; x++)
        if (floorOf(x, z) !== F.NONE) {
          any = true;
          break;
        }
    if (!any) return;
    const cw = cx1 - cx0,
      chh = cz1 - cz0;

    // Ground mesh. Maps with water use one quad per dry cell so the water can sit below the banks.
    const geo: Geo = newGeo(),
      water = newGeo();
    const x0 = cx0 * T,
      x1 = cx1 * T,
      z0 = cz0 * T,
      z1 = cz1 * T;
    if (!hasWater) {
      geo.pos.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x1, 0, z0);
      geo.nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      geo.uv.push(0, 0, 0, 1, 1, 1, 1, 0);
      geo.idx.push(0, 1, 2, 0, 2, 3);
    } else {
      const shore = (x: number, z: number) => {
        // 1 when this grid corner touches dry land or a wall (past the map edge counts as more water)
        for (const [ox, oz] of [
          [-1, -1],
          [0, -1],
          [-1, 0],
          [0, 0],
        ]) {
          const tx = x + ox,
            tz = z + oz;
          if (tx >= 0 && tz >= 0 && tx < W && tz < H && floorOf(tx, tz) !== F.WATER) return 1;
        }
        return 0;
      };
      for (let z = cz0; z < cz1; z++)
        for (let x = cx0; x < cx1; x++) {
          const f = floorOf(x, z);
          if (f === F.NONE && !bevelAt(x, z, 0)) continue;
          const ax = x * T,
            az = z * T,
            bx = ax + T,
            bz = az + T;
          if (f === F.WATER) {
            const k00 = shore(x, z),
              k01 = shore(x, z + 1),
              k11 = shore(x + 1, z + 1),
              k10 = shore(x + 1, z);
            const b = water.pos.length / 3;
            if (k00 && k01 && k11 && k10) {
              // Narrow canal corners where all 4 corners touch land: insert a center vertex (vShore = 0)
              // so shoreline foam forms a crisp ribbon hugging the seawall instead of flooding the whole corner white.
              const mx = (ax + bx) * 0.5,
                mz = (az + bz) * 0.5;
              water.pos.push(
                ax,
                waterY,
                az,
                ax,
                waterY,
                bz,
                bx,
                waterY,
                bz,
                bx,
                waterY,
                az,
                mx,
                waterY,
                mz,
              );
              water.col.push(k00, k00, k00, k01, k01, k01, k11, k11, k11, k10, k10, k10, 0, 0, 0);
              water.idx.push(
                b,
                b + 1,
                b + 4,
                b + 1,
                b + 2,
                b + 4,
                b + 2,
                b + 3,
                b + 4,
                b + 3,
                b,
                b + 4,
              );
            } else {
              water.pos.push(ax, waterY, az, ax, waterY, bz, bx, waterY, bz, bx, waterY, az);
              water.col.push(k00, k00, k00, k01, k01, k01, k11, k11, k11, k10, k10, k10);
              water.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
            }
            // At the map edge the water runs on out into the fog (a river or quay does not just stop).
            for (const [ox, oz] of [
              [-1, 0],
              [1, 0],
              [0, -1],
              [0, 1],
            ]) {
              const nx = x + ox,
                nz = z + oz;
              if (nx >= 0 && nz >= 0 && nx < W && nz < H) continue;
              const e = WATER_RUN,
                b2 = water.pos.length / 3;
              // The edge's two corners, then the same pushed `e` metres outward.
              const [p0, p1] = ox
                ? [
                    [ox > 0 ? bx : ax, az],
                    [ox > 0 ? bx : ax, bz],
                  ]
                : [
                    [ax, oz > 0 ? bz : az],
                    [bx, oz > 0 ? bz : az],
                  ];
              water.pos.push(
                p0[0],
                waterY,
                p0[1],
                p1[0],
                waterY,
                p1[1],
                p1[0] + ox * e,
                waterY,
                p1[1] + oz * e,
                p0[0] + ox * e,
                waterY,
                p0[1] + oz * e,
              );
              const k0 = ox ? shore(ox > 0 ? x + 1 : x, z) : shore(x, oz > 0 ? z + 1 : z),
                k1 = ox ? shore(ox > 0 ? x + 1 : x, z + 1) : shore(x + 1, oz > 0 ? z + 1 : z);
              water.col.push(k0, k0, k0, k1, k1, k1, k1, k1, k1, k0, k0, k0);
              // Wind both ways round: which face is up depends on the side.
              water.idx.push(
                b2,
                b2 + 1,
                b2 + 2,
                b2,
                b2 + 2,
                b2 + 3,
                b2,
                b2 + 2,
                b2 + 1,
                b2,
                b2 + 3,
                b2 + 2,
              );
            }
            // A water tile in the map's very corner: the square of open water diagonally beyond it, between the two runs above.
            if ((x === 0 || x === W - 1) && (z === 0 || z === H - 1)) {
              const sx = x === 0 ? -1 : 1,
                sz = z === 0 ? -1 : 1,
                px = sx > 0 ? bx : ax,
                pz = sz > 0 ? bz : az,
                e = WATER_RUN,
                b3 = water.pos.length / 3;
              water.pos.push(
                px,
                waterY,
                pz,
                px + sx * e,
                waterY,
                pz,
                px + sx * e,
                waterY,
                pz + sz * e,
                px,
                waterY,
                pz + sz * e,
              );
              for (let i = 0; i < 4; i++) water.col.push(0, 0, 0);
              water.idx.push(
                b3,
                b3 + 1,
                b3 + 2,
                b3,
                b3 + 2,
                b3 + 3,
                b3,
                b3 + 2,
                b3 + 1,
                b3,
                b3 + 3,
                b3 + 2,
              );
            }
            continue;
          }
          const b = geo.pos.length / 3,
            u0 = (x - cx0) / cw,
            u1 = (x + 1 - cx0) / cw,
            v0 = (z - cz0) / chh,
            v1 = (z + 1 - cz0) / chh;
          geo.pos.push(ax, 0, az, ax, 0, bz, bx, 0, bz, bx, 0, az);
          geo.nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
          geo.uv.push(u0, v0, u0, v1, u1, v1, u1, v0);
          geo.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
        }
    }
    if (geo.idx.length) {
      const mi = ctx.add(meshEntity(ctx.mesh(geo), toonTexMat)).render!.meshInstances[0];
      mi.setParameter('uTex', whiteTex);
      chunks.push({
        mi,
        x0,
        z0,
        x1,
        z1,
        tex: null,
        d: Infinity,
        plan: () => planChunk(cx0, cz0, cx1, cz1),
      });
    }
    if (water.idx.length) ctx.add(meshEntity(ctx.mesh(water), waterMat));
  });

  // -------------------------------------------------------------- upper floors
  // Every floor above the ground in a chunk shares one mesh and one texture: each storey's floor
  // cells get a box in an atlas (their bounding rect plus half a tile of painted gutter all round).
  // (cull.ts counts on a quad under every floor cell: it is what stops a sight line from above.)
  if (levels > 1)
    ctx.chunks((cx0, cz0, cx1, cz1) => {
      const boxes: { lv: number; x0: number; z0: number; x1: number; z1: number; oy: number }[] =
        [];
      let aw = 0,
        ah = 0;
      for (let lv = 1; lv < levels; lv++) {
        let bx0 = 1e9,
          bz0 = 1e9,
          bx1 = -1,
          bz1 = -1;
        for (let z = cz0; z < cz1; z++)
          for (let x = cx0; x < cx1; x++)
            if (ctx.floorOf(x, z, lv) !== F.NONE || bevelHasFloor(x, z, lv)) {
              bx0 = Math.min(bx0, x);
              bz0 = Math.min(bz0, z);
              bx1 = Math.max(bx1, x + 1);
              bz1 = Math.max(bz1, z + 1);
            }
        if (bx1 < 0) continue;
        boxes.push({ lv, x0: bx0, z0: bz0, x1: bx1, z1: bz1, oy: ah });
        aw = Math.max(aw, bx1 - bx0 + 1);
        ah += bz1 - bz0 + 1;
      }
      if (!boxes.length) return;
      const geo: Geo = newGeo();
      for (const b of boxes) {
        const y = b.lv * STOREY;
        for (let z = b.z0; z < b.z1; z++)
          for (let x = b.x0; x < b.x1; x++) {
            if (ctx.floorOf(x, z, b.lv) === F.NONE && !bevelHasFloor(x, z, b.lv)) continue;
            const ax = x * T,
              az = z * T,
              bx = ax + T,
              bz = az + T,
              i = geo.pos.length / 3;
            const u0 = (x - b.x0 + 0.5) / aw,
              u1 = (x + 1 - b.x0 + 0.5) / aw,
              v0 = (z - b.z0 + 0.5 + b.oy) / ah,
              v1 = (z + 1 - b.z0 + 0.5 + b.oy) / ah;
            geo.pos.push(ax, y, az, ax, y, bz, bx, y, bz, bx, y, az);
            geo.nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
            geo.uv.push(u0, v0, u0, v1, u1, v1, u1, v0);
            geo.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
          }
      }
      const plan = (): Plan => {
        const cv = document.createElement('canvas');
        // Storeys stack down the atlas: on a tall building it could outgrow the GPU's texture limit, so shrink it to fit.
        const k = Math.min(1, device.maxTextureSize / (aw * PX), device.maxTextureSize / (ah * PX));
        cv.width = Math.floor(aw * PX * k);
        cv.height = Math.floor(ah * PX * k);
        const g = cv.getContext('2d')!;
        return {
          cv,
          steps: (function* () {
            g.scale(k, k);
            g.fillStyle = '#1a1730';
            g.fillRect(0, 0, aw * PX, ah * PX);
            for (const b of boxes) {
              g.save();
              g.beginPath();
              g.rect(0, b.oy * PX, (b.x1 - b.x0 + 1) * PX, (b.z1 - b.z0 + 1) * PX);
              g.clip();
              g.translate((0.5 - b.x0) * PX, (0.5 + b.oy - b.z0) * PX);
              yield* paintTiles(g, b.lv, b.x0, b.z0, b.x1, b.z1);
              g.restore();
            }
          })(),
        };
      };
      const mi = ctx.add(meshEntity(ctx.mesh(geo), toonTexMat)).render!.meshInstances[0];
      mi.setParameter('uTex', whiteTex);
      chunks.push({
        mi,
        x0: cx0 * T,
        z0: cz0 * T,
        x1: cx1 * T,
        z1: cz1 * T,
        tex: null,
        d: Infinity,
        plan,
        upper: true,
      });
    });

  streets(batchFor);
  // ------------------------------------------------- floor lettering and guide arrows
  // Painted in the ground texture (6 cm texels) these were a blur underfoot. Each is now a quad a centimetre over
  // the floor, cut from an atlas of its chunk at DPX pixels a tile: only the lettering is that sharp, and an atlas
  // is streamed with the ground around the camera. The decal material is the ground's own shader with the
  // texture's alpha let through, so paint takes the lamps, the torch and the fog exactly as the floor under it.
  {
    const desc = (
      toonTexMat as unknown as {
        shaderDesc: {
          vertexGLSL: string;
          fragmentGLSL: string;
          attributes: Record<string, string>;
        };
      }
    ).shaderDesc;
    const OUT = 'gl_FragColor = vec4(fogged(c, vW), 1.0);';
    if (!desc.fragmentGLSL.includes(OUT))
      throw new Error(
        'ground: the toon fragment shader no longer ends as the decal patch expects (gfx.ts toonFS)',
      );
    const decalMat = ctx.mat(
      new pc.ShaderMaterial({
        uniqueName: 'ToonDecal',
        attributes: desc.attributes,
        vertexGLSL: desc.vertexGLSL,
        fragmentGLSL: desc.fragmentGLSL.replace(
          OUT,
          'gl_FragColor = vec4(fogged(c, vW), texture2D(uTex, vUv).a);',
        ),
      }),
    );
    decalMat.setParameter('uTint', [1, 1, 1]);
    decalMat.setParameter('uFogOn', 1);
    decalMat.setParameter('uTorchUse', 1);
    decalMat.setParameter('uCeil', 0);
    decalMat.blendType = pc.BLEND_NORMAL;
    decalMat.depthWrite = false;
    decalMat.update();
    /** A sprite of the atlas: `w` x `h` in authoring units (40 to a tile), at pixel (px, py). */
    interface Sprite {
      w: number;
      h: number;
      px: number;
      py: number;
      k: number;
      draw: (g: CanvasRenderingContext2D) => void;
    }
    /** Rough advance of `text` in ems (the atlas box is cut to this; the painter shrinks text that overruns it). */
    const ems = (text: string): number => {
      let n = 0;
      for (const ch of text) {
        const c = ch.codePointAt(0)!;
        n += c > 0x2e7f ? 1.02 : ch === ' ' ? 0.36 : c > 0x2000 ? 1 : 0.76;
      }
      return n;
    };
    const drawArrow = (g: CanvasRenderingContext2D): void => {
      g.fillStyle = 'rgba(255,231,163,0.9)';
      g.strokeStyle = '#1a1226';
      g.lineWidth = 3;
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(0, 32);
      g.lineTo(-22, 2);
      g.lineTo(-9, 2);
      g.lineTo(-9, -30);
      g.lineTo(9, -30);
      g.lineTo(9, 2);
      g.lineTo(22, 2);
      g.closePath();
      g.stroke();
      g.fill();
    };
    ctx.chunks((cx0, cz0, cx1, cz1) => {
      const inChunk = (x: number, z: number) => x >= cx0 && x < cx1 && z >= cz0 && z < cz1;
      const sprites = new Map<string, Sprite>(),
        geo: Geo = newGeo();
      const quads: { sp: Sprite; x: number; y: number; z: number; rot: number }[] = [];
      let upper = false;
      for (const a of def.arrows)
        if (inChunk(a.x, a.z)) {
          let sp = sprites.get('>');
          if (!sp) sprites.set('>', (sp = { w: 50, h: 68, px: 0, py: 0, k: 1, draw: drawArrow }));
          // Arrow rot is a yaw (tip at (sin rot, cos rot), so PI/2 points +X); the quad turns the other way.
          quads.push({ sp, x: a.x, y: a.y, z: a.z, rot: -a.rot });
          upper ||= a.y > 0.5;
        }
      for (const l of def.labels)
        if (inChunk(l.x, l.z)) {
          const text = t(l.text),
            key = `${text}|${l.size}|${l.color}`;
          let sp = sprites.get(key);
          if (!sp) {
            const w = ems(text) * l.size + 12,
              h = l.size * 1.3 + 8;
            sprites.set(
              key,
              (sp = {
                w,
                h,
                px: 0,
                py: 0,
                k: 1,
                draw: (g) => {
                  g.font = `900 ${l.size}px ${FONT}`;
                  g.textAlign = 'center';
                  g.textBaseline = 'middle';
                  const tw = g.measureText(text).width + 8;
                  if (tw > w) g.scale(w / tw, w / tw);
                  g.lineWidth = 5;
                  g.strokeStyle = '#1a1226';
                  g.lineJoin = 'round';
                  g.strokeText(text, 0, 0);
                  g.fillStyle = l.color;
                  g.fillText(text, 0, 0);
                },
              }),
            );
          }
          quads.push({ sp, x: l.x, y: l.y, z: l.z, rot: l.rot });
          upper ||= l.y > 0.5;
        }
      if (!quads.length) return;
      // Pack: tallest first, in rows across the atlas. A sprite wider than the atlas is drawn smaller.
      const K = DPX / 40,
        limit = Math.min(device.maxTextureSize, ATLAS_W * 2);
      const list = [...sprites.values()].sort((a, b) => b.h - a.h);
      let aw = ATLAS_W;
      for (const sp of list) {
        const pw = sp.w * K + 2;
        if (pw > limit) sp.k = (limit - 2) / (sp.w * K);
        aw = Math.max(aw, Math.min(limit, Math.ceil(pw)));
      }
      let x = 0,
        y = 0,
        row = 0;
      for (const sp of list) {
        const pw = Math.ceil(sp.w * K * sp.k) + 2,
          ph = Math.ceil(sp.h * K * sp.k) + 2;
        if (x + pw > aw) {
          x = 0;
          y += row;
          row = 0;
        }
        sp.px = x;
        sp.py = y;
        x += pw;
        row = Math.max(row, ph);
      }
      const ah = Math.min(device.maxTextureSize, y + row);
      for (const q of quads) {
        const { sp } = q,
          hw = sp.w / 80,
          hh = sp.h / 80,
          c = Math.cos(q.rot),
          sn = Math.sin(q.rot),
          b = geo.pos.length / 3;
        const u0 = (sp.px + 1) / aw,
          u1 = (sp.px + 1 + sp.w * K * sp.k) / aw,
          v0 = (sp.py + 1) / ah,
          v1 = (sp.py + 1 + sp.h * K * sp.k) / ah;
        for (const [lx, lz, u, v] of [
          [-hw, -hh, u0, v0],
          [-hw, hh, u0, v1],
          [hw, hh, u1, v1],
          [hw, -hh, u1, v0],
        ]) {
          geo.pos.push((q.x + lx * c - lz * sn) * T, q.y + DECAL_Y, (q.z + lx * sn + lz * c) * T);
          geo.nor.push(0, 1, 0);
          geo.col.push(1, 1, 1);
          geo.uv.push(u, v);
        }
        geo.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      // Pauses after each sprite.
      const plan = (): Plan => {
        const cv = document.createElement('canvas');
        cv.width = aw;
        cv.height = ah;
        const g = cv.getContext('2d')!;
        return {
          cv,
          steps: (function* () {
            for (const sp of list) {
              g.save();
              g.beginPath();
              g.rect(sp.px, sp.py, Math.ceil(sp.w * K * sp.k) + 2, Math.ceil(sp.h * K * sp.k) + 2);
              g.clip();
              g.translate(sp.px + 1 + (sp.w * K * sp.k) / 2, sp.py + 1 + (sp.h * K * sp.k) / 2);
              g.scale(K * sp.k, K * sp.k);
              sp.draw(g);
              g.restore();
              yield;
            }
          })(),
        };
      };
      const mi = ctx.add(meshEntity(ctx.mesh(geo), decalMat)).render!.meshInstances[0];
      mi.setParameter('uTex', whiteTex);
      mi.visible = false;
      // Blended draws go back to front: paint on the floor is behind everything else that blends, so it goes first.
      mi.calculateSortDistance = () => 4e8;
      chunks.push({
        mi,
        x0: cx0 * T,
        z0: cz0 * T,
        x1: cx1 * T,
        z1: cz1 * T,
        tex: null,
        d: Infinity,
        plan,
        upper,
        decal: true,
      });
    });
  }

  // ------------------------------------------------- railway track
  // Two rails on sleepers along every 'rail' deco, in the prop batches of the chunks it crosses.
  {
    const unit = box(),
      GAUGE = 1.44,
      STEP = 0.7;
    const { painted, point } = railBed();
    for (const d of def.decos) {
      if (d.kind !== 'rail' || d.x1 === undefined || d.z1 === undefined) continue;
      const dx = d.x1 - d.x,
        dz = d.z1 - d.z,
        len = Math.hypot(dx, dz);
      if (len < 0.1) continue;
      const ux = dx / len,
        uz = dz / len,
        yaw = Math.atan2(ux, uz),
        lv = storeyOfY(d.y, levels);
      const { dry, isStreetcar } = point(lv);
      for (let i = 0, n = Math.floor(len / STEP); i <= n; i++) {
        const x = d.x + ux * (i + 0.5) * (len / (n + 1)),
          z = d.z + uz * (i + 0.5) * (len / (n + 1));
        if (dry(x, z) && !isStreetcar(x, z) && !painted(x, z, d.y))
          batchFor(x, z).raw(
            make(unit, 0x3b2d2a, trs(x, d.y + 0.04, z, 0, yaw, 0, 2.4, 0.08, 0.25)),
          );
      }
      // Rails: flush grooved streetcar tracks on paved asphalt roads (zero tie/dash z-fighting!), full proud steel rails on freight/timber beds.
      for (let i = 0, n = Math.max(1, Math.ceil(len / 2)); i < n; i++) {
        const sl = len / n,
          x = d.x + ux * (i + 0.5) * sl,
          z = d.z + uz * (i + 0.5) * sl;
        if (!dry(x, z)) continue;
        const flush = isStreetcar(x, z);
        for (const s of [-GAUGE / 2, GAUGE / 2]) {
          const rx = x + uz * s,
            rz = z - ux * s,
            b = batchFor(x, z);
          if (flush) {
            b.raw(make(unit, 0x262438, trs(rx, d.y + 0.012, rz, 0, yaw, 0, 0.14, 0.024, sl)));
            b.raw(make(unit, 0xc8d2e8, trs(rx, d.y + 0.025, rz, 0, yaw, 0, 0.064, 0.012, sl)));
          } else {
            b.raw(make(unit, 0x454258, trs(rx, d.y + 0.14, rz, 0, yaw, 0, 0.1, 0.14, sl)));
            b.raw(make(unit, 0xd0d6ea, trs(rx, d.y + 0.215, rz, 0, yaw, 0, 0.068, 0.018, sl)));
          }
        }
      }
    }
  }

  // A fragment at or beyond the fog distance comes out as flat fog colour whatever its texture holds, so
  // only the chunks around the camera need one. Anything that can show is painted at once (a chunk takes a
  // few milliseconds: on arrival, or after a jump); the nearest chunk in the approach band is painted a few
  // rows a frame (BUDGET_MS), and uploaded on a frame of its own once it is done.
  const far = theme.fogFar;
  /** The chunk being painted bit by bit, its plan, and whether the paint is finished. */
  let job: { c: Chunk; p: Plan; done: boolean } | null = null;
  const drop = (): void => {
    if (job) {
      job.p.cv.width = job.p.cv.height = 0;
      job = null;
    }
  };
  /** Hand a finished canvas to the GPU. A lost context repaints it all at once from a fresh plan. */
  const show = (c: Chunk, cv: HTMLCanvasElement): void => {
    let first: HTMLCanvasElement | null = cv;
    c.tex = canvasTexture(() => {
      const out = first ?? paintAll(c.plan());
      first = null;
      return out;
    });
    c.mi.setParameter('uTex', c.tex);
    if (c.decal) c.mi.visible = true;
  };
  return {
    update(camX, camY, camZ) {
      // With MSAA, a pixel the chunk only partly covers is shaded at the pixel centre, which can lie just
      // off the chunk: on the ground up to half a pixel nearer the camera, and at a grazing angle a pixel
      // spans metres. So measure to where a ray SLACK_PX pixels below the chunk's nearest point lands.
      const h = Math.max(camY, 0.05),
        px = pixelAngle() * SLACK_PX;
      let next: Chunk | null = null;
      for (const c of chunks) {
        const rho =
          Math.hypot(Math.max(c.x0 - camX, camX - c.x1, 0), Math.max(c.z0 - camZ, camZ - c.z1, 0)) -
          SLACK_M;
        const a = Math.atan2(h, Math.max(rho, 0)) + px;
        const d = (c.d = rho <= 0 || a >= 1.5 ? 0 : c.upper ? rho : Math.hypot(h / Math.tan(a), h));
        if (c.tex) {
          if (d > far + DROP) {
            freeTexture(c.tex);
            c.tex = null;
            c.mi.setParameter('uTex', whiteTex);
            if (c.decal) c.mi.visible = false;
          }
        } else if (d < far) {
          // It can show now: paint it here (or the rest of it, if it was under way).
          const p = job?.c === c ? job.p : c.plan();
          if (job?.c === c) job = null;
          show(c, paintAll(p));
        } else if (d < far + LOAD && (!next || d < next.d)) next = c;
      }
      // A chunk that went back out of reach is not worth finishing.
      if (job && job.c.d > far + DROP) drop();
      if (!job && next) job = { c: next, p: next.plan(), done: false };
      if (!job) return;
      if (job.done) {
        show(job.c, job.p.cv);
        job = null;
        return;
      }
      const t0 = performance.now();
      while (!(job.done = !!job.p.steps.next().done) && performance.now() - t0 < BUDGET_MS);
    },
    dispose() {
      drop();
      for (const c of chunks) if (c.tex) freeTexture(c.tex);
      chunks.length = 0;
    },
  };
}
