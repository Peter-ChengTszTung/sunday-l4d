import { paving } from './realism/esplanade';
import { inlay, hospitalInlay } from './realism/inlay';
import { interiorFinishes } from './realism/venues';
// The ground: one painted texture per chunk (paving, grout, baked contact
// shadows, puddles, litter, floor signage), plus the geometry that sits on it:
// curbs, lane dashes, sunken animated water and its banks.
import type { Probe } from './realism/contact';
import * as pc from 'playcanvas';
import { TILE, STOREY } from '../../shared/constants';
import { F } from '../../shared/level';
import { type Geo } from './geo';
import {
  Batch,
  DRAW,
  drawAs,
  device,
  meshEntity,
  structureDepth,
  toonTexMat,
  makeDecal,
  canvasTexture,
  freeTexture,
  whiteTex,
  pixelAngle,
} from './gfx';
import { type Ctx, newGeo, storeyOfY } from './worldkit';
import type { Stock } from './realism/stock';
import { permanentWay, railPlan, turn } from './blueprints/track';
import { M as Finish } from './realism/forge';
import { waterFragment } from './realism/tide';
import { t } from './i18n';

import { PX, groundPlan } from './ground-plan';
export { floorColors } from './ground-plan';
const T = TILE;
/** Floor lettering and guide arrows are decals from their own atlas: pixels per tile (1.6 cm texels), and how high they lie over the floor (m). */
const DPX = 128,
  DECAL_Y = 0.01;
/** Widest a decal atlas gets (pixels); its sprites are packed in rows. */
const ATLAS_W = 1024;
const FONT =
  '"Arial Narrow", "Helvetica Neue", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif';
import { paper, type Page } from './realism/paper';
import { inlet } from './realism/foreshore';
import { waterLevelOf } from './water-level';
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
// A metre around the geometry, plus the old angular margin for mip choice.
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
  /** The distant ground sheet starts at mip one until approached. */
  distant?: boolean;
  /** Distance (m) the last `update` measured to the camera. */ d: number;
  /** The floors of the storeys above the ground (one atlas for the chunk): streamed by horizontal distance. */ upper?: boolean;
  /** A decal mesh (lettering, arrows): hidden while its atlas is not loaded. */ decal?: boolean;
}
export interface Ground {
  probe(query: Probe): void;
  /** Loads / frees chunk textures around the camera. Call every frame before rendering. */
  update(camX: number, camY: number, camZ: number): void;
  dispose(): void;
}

const waterVS = /* glsl */ `
  attribute vec3 aPosition; attribute vec4 aColor;
  uniform mat4 matrix_model; uniform mat4 matrix_view; uniform mat4 matrix_projection;
  varying vec3 vW; varying float vShore; varying float vShelf;
  uniform float uTime;
  void main(void) {
    vec4 w=matrix_model*vec4(aPosition,1.);
    vShore=aColor.r; vShelf=aColor.g;
    float swell=sin(dot(w.xz,vec2(.42,.29))+.91*uTime);
    float chop=sin(dot(w.xz,vec2(2.63,-1.35))+uTime*2.31);
    w.y+=smoothstep(.03,.66,vShelf)*(.055*swell+.018*chop);
    vW=w.xyz; gl_Position=matrix_projection * (matrix_view * w);
  }`;
export function buildGround(
  ctx: Ctx,
  batchFor: (x: number, z: number) => Batch,
  stock: Stock,
): Ground {
  const { def, W, H, theme } = ctx,
    { levels, WH } = ctx.S;
  const WATER_Y = waterLevelOf(def.id);
  const schemes = interiorFinishes(def);
  const halls = [...new Set(schemes.values())];

  const { paintTiles, bevelAt, bevelHasFloor, streets, railBed } = groundPlan(ctx, {
    sites: schemes,
    markings: Finish.marking,
    *inlay(g, lv, cx0, cz0, cx1, cz1) {
      const o = lv * WH;
      for (const site of halls) {
        if (
          site.lv !== lv ||
          site.x > cx1 ||
          site.z > cz1 ||
          site.x + site.w < cx0 ||
          site.z + site.d < cz0
        )
          continue;
        inlay(g, site, PX, (x, z) => schemes.get(o + z * W + x) === site);
        yield;
      }
      hospitalInlay(g, def, PX, lv, cx0, cz0, cx1, cz1);
      paving(g, def, PX, lv, cx0, cz0, cx1, cz1);
    },
  });
  let hasWater = false;
  for (let i = 0; i < WH && !hasWater; i++) hasWater = def.floor[i] === F.WATER;

  const waterMat = ctx.mat(
    new pc.ShaderMaterial({
      uniqueName: 'Water',
      attributes: { aPosition: pc.SEMANTIC_POSITION, aColor: pc.SEMANTIC_COLOR },
      vertexGLSL: waterVS,
      fragmentGLSL: waterFragment,
    }),
  );
  waterMat.update();
  drawAs(DRAW.WATER, waterMat);

  /** Paints the ground of one chunk (tile rect; see `Plan`). Deterministic, so a chunk can be repainted at any time. */
  const mode = new URLSearchParams(location.search).get('paper');
  const trim = mode !== '0';
  const planChunk = (box: Page, rect: Page): Plan => {
    const cw = rect.x1 - rect.x0,
      chh = rect.z1 - rect.z0;
    const cv = document.createElement('canvas');
    cv.width = cw * PX;
    cv.height = chh * PX;
    const g = cv.getContext('2d')!;
    return {
      cv,
      steps: (function* () {
        g.fillStyle = '#1a1730';
        g.fillRect(0, 0, cv.width, cv.height);
        // Keep the original brush extent and absolute origin. Some
        // painted layouts cross the edge of the occupied rectangle.
        g.translate(-rect.x0 * PX, -rect.z0 * PX);
        yield* paintTiles(g, 0, box.x0, box.z0, box.x1, box.z1);
      })(),
    };
  };
  const floorOf = (x: number, z: number) => ctx.floorOf(x, z, 0);

  const chunks: Chunk[] = [];
  function floorMesh(geo: Geo) {
    const m = ctx.mesh(geo);
    const depth = structureDepth(toonTexMat);
    if (depth) ctx.add(meshEntity(m, depth));
    return ctx.add(meshEntity(m, toonTexMat)).render!.meshInstances[0];
  }
  const waterBodies: pc.Mesh[] = [];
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
            const beach = inlet(floorOf, x, z, WATER_Y);
            if (beach) beach(geo, water, (x + 0.5 - cx0) / cw, (z + 0.5 - cz0) / chh);
            else {
              const b = water.pos.length / 3;
              water.pos.push(ax, WATER_Y, az, ax, WATER_Y, bz, bx, WATER_Y, bz, bx, WATER_Y, az);
              for (const [cx, cz] of [
                [x, z],
                [x, z + 1],
                [x + 1, z + 1],
                [x + 1, z],
              ]) {
                const k = shore(cx, cz);
                water.col.push(k, 0, 0);
              }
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
                WATER_Y,
                p0[1],
                p1[0],
                WATER_Y,
                p1[1],
                p1[0] + ox * e,
                WATER_Y,
                p1[1] + oz * e,
                p0[0] + ox * e,
                WATER_Y,
                p0[1] + oz * e,
              );
              const k0 = ox ? shore(ox > 0 ? x + 1 : x, z) : shore(x, oz > 0 ? z + 1 : z),
                k1 = ox ? shore(ox > 0 ? x + 1 : x, z + 1) : shore(x + 1, oz > 0 ? z + 1 : z);
              water.col.push(k0, 0, 0, k1, 0, 0, 0, 0, 0, 0, 0, 0);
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
                WATER_Y,
                pz,
                px + sx * e,
                WATER_Y,
                pz,
                px + sx * e,
                WATER_Y,
                pz + sz * e,
                px,
                WATER_Y,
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
      const box = { x0: cx0, z0: cz0, x1: cx1, z1: cz1 };
      const rect = trim && hasWater ? paper(geo, box) : box;
      const mi = floorMesh(geo);
      mi.setParameter('uTex', whiteTex);
      chunks.push({
        mi,
        x0: rect.x0 * T,
        z0: rect.z0 * T,
        x1: rect.x1 * T,
        z1: rect.z1 * T,
        tex: null,
        d: Infinity,
        plan: () => planChunk(box, rect),
      });
    }
    if (water.idx.length) {
      const mesh = ctx.mesh(water);
      ctx.add(meshEntity(mesh, waterMat));
      waterBodies.push(mesh);
    }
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
      const mi = floorMesh(geo);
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

  // ------------------------------------------------- curbs, banks, lane dashes
  // Runs of edge cells are merged into long boxes; each goes to the prop batch of its chunk.
  streets(batchFor);
  // ------------------------------------------------- floor lettering and guide arrows
  // Painted in the ground texture (6 cm texels) these were a blur underfoot. Each is now a quad a centimetre over
  // the floor, cut from an atlas of its chunk at DPX pixels a tile: only the lettering is that sharp, and an atlas
  // is streamed with the ground around the camera. The decal material is the ground's own shader with the
  // texture's alpha let through, so paint takes the lamps, the torch and the fog exactly as the floor under it.
  {
    const decalMat = ctx.mat(makeDecal(true));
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
        if (
          inChunk(l.x, l.z) &&
          schemes.get((Math.round(l.y / STOREY) * H + Math.floor(l.z)) * W + Math.floor(l.x))
            ?.style !== 'carriage'
        ) {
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
                  g.font = `700 ${l.size * 0.72}px ${FONT}`;
                  g.textAlign = 'center';
                  g.textBaseline = 'middle';
                  const tw = g.measureText(text).width + 8;
                  g.scale(Math.min(0.9, w / tw), 1);
                  // White or amber site stencils, abraded by grit in the decal shader.
                  const emergency = /SAFE ROOM|EXIT|LADDER|UP:|DOWN:|CLEAR|DANGER/.test(l.text);
                  g.fillStyle = emergency ? '#e4b669' : '#ded8bd';
                  // A thin primer edge keeps the eroded strokes distinct on
                  // pale concrete. The atlas and its world footprint stay fixed.
                  g.globalAlpha = emergency ? 0.89 : 0.83;
                  g.lineWidth = l.size * 0.06;
                  g.lineJoin = 'round';
                  g.strokeStyle = '#211f1d';
                  g.strokeText(text, 0, 0);
                  if (emergency) {
                    g.fillRect(-tw * 0.5, -l.size * 0.53, tw, 0.76);
                    g.fillRect(-tw * 0.5, l.size * 0.53, tw, 0.76);
                  }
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
      const bounds = mi.mesh!.aabb;
      const min = bounds.getMin(),
        max = bounds.getMax();
      chunks.push({
        mi,
        x0: Math.min(min.x, cx0 * T),
        z0: Math.min(min.z, cz0 * T),
        x1: Math.max(max.x, cx1 * T),
        z1: Math.max(max.z, cz1 * T),
        tex: null,
        d: Infinity,
        plan,
        upper,
        decal: true,
      });
    });
  }

  // ------------------------------------------------- railway track
  // Three-tie units share instanced profiles along every rail deco.
  {
    const { painted, point } = railBed();
    for (const d of railPlan(def)) {
      if (d.bend) turn(stock, d.bend, d.y);
      const dx = d.x1 - d.x,
        dz = d.z1 - d.z,
        len = Math.hypot(dx, dz);
      if (len < 0.1) continue;
      const ux = dx / len,
        uz = dz / len,
        yaw = Math.atan2(ux, uz),
        lv = storeyOfY(d.y, levels);

      const { dry, isStreetcar } = point(lv);
      const fixed = (x: number, z: number) => {
        if (!dry(x, z)) return false;
        const id = def.doorCell[(lv * H + Math.floor(z / T)) * W + Math.floor(x / T)];
        return id < 0 || def.doors[id]?.kind !== 'bridge';
      };
      permanentWay(stock, d.x, d.y, d.z, len, yaw, fixed, painted, isStreetcar);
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
  const show = (c: Chunk, cv: HTMLCanvasElement, reduce: boolean): void => {
    const distant = reduce && !c.tex && !c.upper && !c.decal;
    if (c.tex) freeTexture(c.tex);
    c.distant = distant;
    let first: HTMLCanvasElement | null = cv;
    c.tex = canvasTexture(() => {
      const out = first ?? paintAll(c.plan());
      first = null;
      if (!distant) return out;
      const half = document.createElement('canvas');
      half.width = out.width / 2;
      half.height = out.height / 2;
      half.getContext('2d')!.drawImage(out, 0, 0, half.width, half.height);
      out.width = out.height = 0;
      return half;
    });
    c.tex.name = c.decal
      ? 'Floor inlays'
      : c.upper
        ? 'Upper floors'
        : distant
          ? 'Distant ground'
          : 'Ground';
    c.mi.setParameter('uTex', c.tex);
    if (c.decal) c.mi.visible = true;
  };
  return {
    probe(query) {
      for (const c of chunks) {
        const mesh = c.mi.mesh;
        if (!c.decal && mesh && query.box(mesh.aabb)) query.range(mesh, 0, mesh.primitive[0].count);
      }
      for (const mesh of waterBodies)
        if (query.box(mesh.aabb)) query.range(mesh, 0, mesh.primitive[0].count);
    },
    update(camX, camY, camZ) {
      // A centre sample at grazing incidence could extrapolate the world
      // position by hundreds of metres when knocked down. The floor and
      // inlay shaders now also fade to opaque haze at the covered point.
      // Horizontal distance bounds it at every height and sample count.
      const angle = pixelAngle();
      // Keep two texels across a pixel, plus margin for the edge of
      // the frustum. Read the current zoom on every frame. A promoted
      // sheet stays at full resolution until it passes the drop limit.
      const detail =
        mode === '0' || mode === '1' ? Infinity : Math.max(82, (3.2 * T) / (PX * angle));
      // Preserve the original, more generous detail band. Solve the
      // grazing ray once for its horizontal intercept at detail + LOAD.
      const h = Math.max(camY, 0.05);
      const slope = Math.asin(Math.min(1, h / (detail + LOAD))) - angle * SLACK_PX;
      const full = slope <= 0 ? Infinity : h / Math.tan(slope);
      let next: Chunk | null = null;
      for (const c of chunks) {
        const d = (c.d =
          Math.hypot(Math.max(c.x0 - camX, camX - c.x1, 0), Math.max(c.z0 - camZ, camZ - c.z1, 0)) -
          SLACK_M);
        if (c.tex) {
          if (d > far + DROP) {
            freeTexture(c.tex);
            c.tex = null;
            c.mi.setParameter('uTex', whiteTex);
            if (c.decal) c.mi.visible = false;
          } else if (c.distant && d < full && d < far && (!next || d < next.d)) next = c;
        } else if (d < far) {
          // It can show now: paint it here (or the rest of it, if it was under way).
          const p = job?.c === c ? job.p : c.plan();
          if (job?.c === c) job = null;
          show(c, paintAll(p), d > full);
        } else if (d < far + LOAD && (!next || d < next.d)) next = c;
      }
      // A chunk that went back out of reach is not worth finishing.
      if (job && job.c.d > far + DROP) drop();
      if (!job && next) job = { c: next, p: next.plan(), done: false };
      if (!job) return;
      if (job.done) {
        show(job.c, job.p.cv, job.c.d > full);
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
