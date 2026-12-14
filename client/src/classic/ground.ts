// The ground: one painted texture per chunk (paving, grout, baked contact
// shadows, puddles, litter, floor signage), plus the geometry that sits on it:
// curbs, lane dashes, sunken animated water and its banks.
import * as pc from 'playcanvas';
import { TILE, STOREY, CEIL_H } from '../../../shared/constants';
import {
  F,
  isIndoor,
  hash2,
  type DualCrosswalk,
  type DualRoadLayer,
  type PropType,
  type SurfaceTheme,
  type SurfaceZone,
} from '../../../shared/level';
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
  type V3,
} from './gfx';
import { type Ctx, CHUNK, newGeo, quad, aabb, mul, mix3, css, storeyOfY } from './worldkit';
import { t } from '../i18n';
import { closedStoreys } from './sidedoors';
import { AREA_STYLES, areaMap, ceilingUnder, openSkyMap, wallCaps } from '../areas';

const T = TILE;
const PX = 32; // ground texture pixels per tile (6 cm texels)
/** Floor lettering and guide arrows are decals from their own atlas: pixels per tile (1.6 cm texels), and how high they lie over the floor (m). */
const DPX = 128,
  DECAL_Y = 0.01;
/** Widest a decal atlas gets (pixels); its sprites are packed in rows. */
const ATLAS_W = 1024;
const FONT =
  'ui-rounded, "Arial Rounded MT Bold", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif';
const WATER_Y = -0.24;
/** Deeper canal & river embankments for Chapter 1 so quay seawalls read with real masonry height. */
export const waterLevelOf = (id: string): number => (id === 'ch1' ? -0.46 : WATER_Y);
/** How far (m) water that reaches the map edge carries on past it, out into the fog. */
const WATER_RUN = 260; // past any chapter's fog: water carved to a map's very edge is open sea to the horizon
const FLOOR_BASE: Record<number, number> = {
  [F.ASPHALT]: 0x5a5d84,
  [F.SIDEWALK]: 0x9a97bd,
  [F.GRASS]: 0x5aae7a,
  [F.INTERIOR]: 0x9d8fa5,
  [F.SAFE]: 0xe6b67a,
  [F.DIRT]: 0xa47e5e,
  [F.CONCRETE]: 0x8b8a9c,
  [F.TILES]: 0xc9d3dc,
  [F.WOOD]: 0xb07f52,
  [F.WATER]: 0x3f78b8,
};
const ROUND: Partial<Record<PropType, number>> = {
  tree: 0.3,
  pine: 0.3,
  bush: 0.5,
  rock: 0.55,
  barrel: 0.5,
  fountain: 1,
  tank: 0.5,
  valve: 0.3,
  beacon: 0.35,
};
const INKC = 'rgba(26,18,38,';
/** Local mirror of shared/level.ts `RoadSpline` until core-grid merges. */
interface RoadSpline {
  id: string;
  lv: number;
  samples: readonly [number, number][];
  asphaltHalfW: number;
  sidewalkHalfW: number;
  median: 'none' | 'double-yellow' | 'barrier';
  preset: 'alley' | 'street' | 'avenue' | 'highway';
}
/**
 * 45° bevel geometry in tile-local [0..1] coords (mirrors `BEVEL` in shared/level.ts: 1=NW, 2=NE, 3=SW, 4=SE).
 * `cut` is the cut-open corner, `a`/`b` are the diagonal hypotenuse endpoints, `solid` is the opposite corner,
 * `[nx, nz]` points from solid toward cut (unit normal), and `openN` lists neighbor offsets on the cut side.
 */
const BEVEL_2D: ReadonlyArray<{
  cut: [number, number];
  a: [number, number];
  b: [number, number];
  solid: [number, number];
  nx: number;
  nz: number;
  openN: readonly [number, number][];
  /** Neighbor directions (0:+x, 1:-x, 2:+z, 3:-z) that are cut open on this bevel cell. */
  cutMask: number;
} | null> = [
  null,
  {
    cut: [0, 0],
    a: [0, 1],
    b: [1, 0],
    solid: [1, 1],
    nx: -Math.SQRT1_2,
    nz: -Math.SQRT1_2,
    openN: [
      [-1, 0],
      [0, -1],
      [-1, -1],
    ],
    cutMask: (1 << 1) | (1 << 3),
  },
  {
    cut: [1, 0],
    a: [0, 0],
    b: [1, 1],
    solid: [0, 1],
    nx: Math.SQRT1_2,
    nz: -Math.SQRT1_2,
    openN: [
      [1, 0],
      [0, -1],
      [1, -1],
    ],
    cutMask: (1 << 0) | (1 << 3),
  },
  {
    cut: [0, 1],
    a: [1, 1],
    b: [0, 0],
    solid: [1, 0],
    nx: -Math.SQRT1_2,
    nz: Math.SQRT1_2,
    openN: [
      [-1, 0],
      [0, 1],
      [-1, 1],
    ],
    cutMask: (1 << 1) | (1 << 2),
  },
  {
    cut: [1, 1],
    a: [1, 0],
    b: [0, 1],
    solid: [0, 0],
    nx: Math.SQRT1_2,
    nz: Math.SQRT1_2,
    openN: [
      [1, 0],
      [0, 1],
      [1, 1],
    ],
    cutMask: (1 << 0) | (1 << 2),
  },
];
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
/** Base colour of each floor type under a chapter's theme. */
export const floorColors =
  (theme: { floors?: Partial<Record<number, number>> }) =>
  (f: number): V3 =>
    rgb(theme.floors?.[f] ?? FLOOR_BASE[f] ?? 0x9d8fa5);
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
  const floorBase = floorColors(theme);
  const curbC = (f: number) => mul(mix3(floorBase(f), [1, 1, 1], 0.28), 1.02);
  const sideDoor = closedStoreys(ctx).door;
  const bevelArr = (def as { bevel?: Uint8Array }).bevel;
  const roadSplines = (def as { roadSplines?: readonly RoadSpline[] }).roadSplines;
  const dualRoads = (def as { dualRoads?: readonly DualRoadLayer[] }).dualRoads;
  const bevelAt = (x: number, z: number, lv: number): number =>
    bevelArr && x >= 0 && z >= 0 && x < W && z < H ? bevelArr[lv * WH + z * W + x] : 0;
  // Precompute per-spline AABBs (tile coords) and a per-storey tile mask so chunks without splines pay zero cost,
  // and spline-covered tiles skip rectangular shoulder lines, 3D staircase curbs, and axis-aligned 3D lane dashes.
  interface PreparedSpline {
    s: RoadSpline;
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    normals: [number, number][];
  }
  const splinesByLv: PreparedSpline[][] = Array.from({ length: levels }, () => []);
  const splineMaskByLv: (Uint8Array | null)[] = Array.from({ length: levels }, () => null);
  if (roadSplines && roadSplines.length) {
    for (const s of roadSplines) {
      if (s.lv < 0 || s.lv >= levels || s.samples.length < 2) continue;
      let minX = Infinity,
        maxX = -Infinity,
        minZ = Infinity,
        maxZ = -Infinity;
      const pts = s.samples;
      const normals: [number, number][] = [];
      for (let i = 0; i < pts.length; i++) {
        const [tx, tz] = pts[i];
        if (tx < minX) minX = tx;
        if (tx > maxX) maxX = tx;
        if (tz < minZ) minZ = tz;
        if (tz > maxZ) maxZ = tz;
        let dx = 0,
          dz = 0;
        if (i > 0) {
          const ax = tx - pts[i - 1][0],
            az = tz - pts[i - 1][1],
            al = Math.hypot(ax, az);
          if (al > 1e-6) {
            dx += ax / al;
            dz += az / al;
          }
        }
        if (i + 1 < pts.length) {
          const bx = pts[i + 1][0] - tx,
            bz = pts[i + 1][1] - tz,
            bl = Math.hypot(bx, bz);
          if (bl > 1e-6) {
            dx += bx / bl;
            dz += bz / bl;
          }
        }
        const len = Math.hypot(dx, dz) || 1;
        normals.push([-dz / len, dx / len]);
      }
      const pad = Math.max(s.sidewalkHalfW, s.asphaltHalfW) + 1.5;
      splinesByLv[s.lv].push({
        s,
        minX: minX - pad,
        maxX: maxX + pad,
        minZ: minZ - pad,
        maxZ: maxZ + pad,
        normals,
      });
      let mask = splineMaskByLv[s.lv];
      if (!mask) mask = splineMaskByLv[s.lv] = new Uint8Array(WH);
      const r = Math.max(s.sidewalkHalfW, s.asphaltHalfW) + 0.65;
      const r2 = r * r;
      const ir = Math.ceil(r);
      for (let i = 0; i < pts.length; i++) {
        const [sx, sz] = pts[i];
        const x0 = Math.max(0, Math.floor(sx - ir)),
          x1 = Math.min(W - 1, Math.ceil(sx + ir));
        const z0 = Math.max(0, Math.floor(sz - ir)),
          z1 = Math.min(H - 1, Math.ceil(sz + ir));
        for (let tz = z0; tz <= z1; tz++)
          for (let tx = x0; tx <= x1; tx++) {
            const dx = tx + 0.5 - sx,
              dz = tz + 0.5 - sz;
            if (dx * dx + dz * dz <= r2) mask[tz * W + tx] = 1;
          }
      }
    }
  }
  const dualByLv: DualRoadLayer[][] = Array.from({ length: levels }, () => []);
  if (dualRoads && dualRoads.length) {
    for (const dr of dualRoads) {
      if (dr.lv < 0 || dr.lv >= levels) continue;
      dualByLv[dr.lv].push(dr);
      let mask = splineMaskByLv[dr.lv];
      if (!mask) mask = splineMaskByLv[dr.lv] = new Uint8Array(WH);
      const S = dr.cellSize;
      for (let r = 0; r < dr.rows; r++) {
        for (let c = 0; c < dr.cols; c++) {
          if (!dr.cells[r * dr.cols + c]) continue;
          const x0 = Math.max(0, dr.ox + c * S);
          const x1 = Math.min(W - 1, dr.ox + (c + 1) * S - 1);
          const z0 = Math.max(0, dr.oz + r * S);
          const z1 = Math.min(H - 1, dr.oz + (r + 1) * S - 1);
          for (let tz = z0; tz <= z1; tz++) for (let tx = x0; tx <= x1; tx++) mask[tz * W + tx] = 1;
        }
      }
    }
  }
  const surfaceZonesByLv: SurfaceZone[][] = Array.from({ length: levels }, () => []);
  if (def.surfaceZones && def.surfaceZones.length) {
    for (const sz of def.surfaceZones) {
      if (sz.lv < 0 || sz.lv >= levels) continue;
      surfaceZonesByLv[sz.lv].push(sz);
    }
  }
  const inSpline = (x: number, z: number, lv: number): boolean => {
    const mask = splineMaskByLv[lv];
    return !!mask && x >= 0 && z >= 0 && x < W && z < H && mask[z * W + x] === 1;
  };
  const inSurfZone = (x: number, z: number, lv: number): boolean => {
    const list = surfaceZonesByLv[lv];
    if (!list.length) return false;
    for (let i = 0; i < list.length; i++) {
      const sz = list[i];
      if (x >= sz.x0 && x <= sz.x1 && z >= sz.z0 && z <= sz.z1) return true;
    }
    return false;
  };
  // Named areas (a parking garage, a fish market, a sleep clinic: areas.ts) paint their own floor. Read with every side
  // door shut, as arch.ts reads it for their walls: a burst room behind its door is no part of the area outside it.
  const area = areaMap(def, closedStoreys(ctx).S);
  const rainy = (theme.floors?.[F.ASPHALT] ?? 0x5a5d84) < 0x404060; // dark wet asphalt: more puddles
  let hasWater = false;
  for (let i = 0; i < WH && !hasWater; i++) hasWater = def.floor[i] === F.WATER;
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
  /**
   * Paints the floor of storey `lv` over a tile rect into `g`, whose transform maps tile (x, z) to
   * pixel (x * PX, z * PX). Also paints one tile of margin around the rect. Pauses after each row of
   * tiles of each pass (see `Plan`).
   */
  const paintTiles = function* (
    g: CanvasRenderingContext2D,
    lv: number,
    cx0: number,
    cz0: number,
    cx1: number,
    cz1: number,
  ): Generator<void, void, void> {
    const floorOf = (x: number, z: number) => ctx.floorOf(x, z, lv),
      o = lv * WH;
    // What casts a contact shadow: walls (upstairs, open air does not).
    // (A shut burst-room door's tile too: it has to look like the wall its look-alikes are.)
    // A bevelled wall cell only casts an axis-aligned shadow across its non-cut sides.
    const wallish = (x: number, z: number, fromDir = -1) => {
      if (fromDir >= 0 && bevelArr) {
        const bk = bevelAt(x, z, lv);
        if (bk > 0 && BEVEL_2D[bk] && (BEVEL_2D[bk]!.cutMask & (1 << fromDir)) !== 0) return false;
      }
      return (
        (lv ? ctx.isWall(x, z, lv) : floorOf(x, z) === F.NONE) ||
        (x >= 0 && z >= 0 && x < W && z < H && sideDoor[o + z * W + x] === 1)
      );
    };
    const bevelOpenFloor = (x: number, z: number, bk: number): number => {
      const bg = BEVEL_2D[bk];
      if (!bg) return F.SIDEWALK;
      for (const [ox, oz] of bg.openN) {
        const nf = floorOf(x + ox, z + oz);
        if (nf !== F.NONE && nf !== F.WATER) return nf;
      }
      return F.SIDEWALK;
    };
    const s = PX / 40; // decal strokes were authored for 40 px tiles
    const hl = (x0: number, y: number, x1: number) => g.fillRect(x0, y, x1 - x0, 1);
    const vl = (x: number, y0: number, y1: number) => g.fillRect(x, y0, 1, y1 - y0);
    // Draw a margin of neighbouring tiles too, so decals and shadows that straddle a chunk edge match up.
    for (let z = cz0 - 1; z <= cz1; z++, yield)
      for (let x = cx0 - 1; x <= cx1; x++) {
        let f = floorOf(x, z);
        const bk = bevelAt(x, z, lv);
        if (f === F.NONE) {
          // Bevelled wall cell: its cut-open half-triangle is walkable and gets the adjacent floor tone.
          if (bk > 0 && BEVEL_2D[bk]) {
            const bg = BEVEL_2D[bk]!;
            const of = bevelOpenFloor(x, z, bk);
            const px = x * PX,
              pz = z * PX;
            g.save();
            g.beginPath();
            g.moveTo(px + bg.cut[0] * PX, pz + bg.cut[1] * PX);
            g.lineTo(px + bg.a[0] * PX, pz + bg.a[1] * PX);
            g.lineTo(px + bg.b[0] * PX, pz + bg.b[1] * PX);
            g.closePath();
            g.fillStyle = css(mul(floorBase(of), 0.985 + hash2(x, z) * 0.03));
            g.fill();
            g.restore();
          }
          continue;
        }
        const st = AREA_STYLES[area[o + z * W + x]];
        const ch6bPier =
          def.id === 'ch6b' &&
          lv === 1 &&
          f === F.SIDEWALK &&
          x >= 0 &&
          z >= 0 &&
          x < W &&
          z < H &&
          def.floor[z * W + x] === F.WATER;
        const ch6bPavWell =
          def.id === 'ch6b' &&
          lv === 1 &&
          f === F.CONCRETE &&
          x >= 277 &&
          x <= 340 &&
          z >= 116 &&
          z <= 140;
        const r = hash2(x, z),
          px = x * PX,
          pz = z * PX,
          base = ch6bPier
            ? rgb(0x8f7a6e)
            : ch6bPavWell
              ? rgb(0xd4c2d8)
              : st.floor !== undefined
                ? rgb(st.floor)
                : floorBase(f);
        // (An area of bare concrete with a painted floor is poured, not lino: a garage deck gets slab joints.)
        if (st.floor !== undefined && st.ceil === 'concrete' && f === F.INTERIOR) f = F.CONCRETE;
        const flatTone = f === F.ASPHALT || f === F.GRASS || f === F.DIRT || f === F.WATER;
        g.fillStyle = css(mul(base, flatTone ? 0.985 + r * 0.03 : 0.96 + r * 0.08));
        g.fillRect(px, pz, PX, PX);
        const H2 = PX / 2,
          Q = PX / 4;
        const fp = st.floorPattern;
        if (fp === 'checker' && isIndoor(f)) {
          // Retro diner black/charcoal & cream 0.5 m checkerboard tiles with glossy sheen & ink grout
          const alt = mul(base, 0.24);
          for (let j = 0; j < 4; j++)
            for (let i = 0; i < 4; i++) {
              const dark = (x * 4 + i + z * 4 + j) % 2 === 0;
              g.fillStyle = css(dark ? alt : mul(base, 1.02));
              g.fillRect(px + i * Q, pz + j * Q, Q, Q);
              if (!dark && hash2(x * 4 + i, z * 4 + j) < 0.14) {
                g.fillStyle = 'rgba(255,255,255,0.22)';
                g.fillRect(px + i * Q + 1, pz + j * Q + 1, Q - 3, 2);
              }
            }
          g.fillStyle = INKC + '0.24)';
          for (let i = 0; i < 4; i++) {
            hl(px, pz + i * Q, px + PX);
            vl(px + i * Q, pz, pz + PX);
          }
        } else if (fp === 'terracotta' && isIndoor(f)) {
          // Warm Tuscan terracotta quarry tiles (0.5 m) with burnt-sienna variation & pale sandy mortar
          for (let j = 0; j < 4; j++)
            for (let i = 0; i < 4; i++) {
              const k = hash2(x * 7 + i * 3 + j * 13, z * 11 + j * 5 + i);
              g.fillStyle = css(mul(base, 0.86 + k * 0.28));
              g.fillRect(px + i * Q, pz + j * Q, Q, Q);
              g.fillStyle = 'rgba(255,236,204,0.18)';
              g.fillRect(px + i * Q + 1, pz + j * Q + 1, Q - 2, 1);
            }
          g.fillStyle = 'rgba(232,208,176,0.45)';
          for (let i = 0; i < 4; i++) {
            hl(px, pz + i * Q, px + PX);
            vl(px + i * Q, pz, pz + PX);
          }
          g.fillStyle = INKC + '0.18)';
          hl(px, pz, px + PX);
          vl(px, pz, pz + PX);
        } else if (fp === 'terrazzo' && isIndoor(f)) {
          // Polished civic/concourse terrazzo with quartz flecks and brass expansion joints every 2 tiles
          for (let i = 0; i < 14; i++) {
            const a = hash2(x * 9 + i * 3, z * 5 + i),
              b = hash2(x + i * 7, z * 13 + i * 2);
            g.fillStyle =
              i % 3 === 0
                ? 'rgba(255,248,232,0.28)'
                : i % 3 === 1
                  ? 'rgba(216,178,108,0.22)'
                  : INKC + '0.16)';
            g.fillRect(px + a * (PX - 2), pz + b * (PX - 2), 2, 2);
          }
          g.fillStyle = INKC + '0.14)';
          hl(px, pz, px + PX);
          vl(px, pz, pz + PX);
          if (z % 2 === 0) {
            g.fillStyle = 'rgba(218,180,96,0.58)';
            g.fillRect(px, pz, PX, 1.5);
          }
          if (x % 2 === 0) {
            g.fillStyle = 'rgba(218,180,96,0.58)';
            g.fillRect(px, pz, 1.5, PX);
          }
        } else if (fp === 'epoxy_garage' && isIndoor(f)) {
          // Poured cool-slate garage epoxy concrete with control joints, aggregate & faint tire tracks
          for (let i = 0; i < 8; i++) {
            const a = hash2(x * 7 + i, z * 3 + i),
              b = hash2(x + i * 5, z * 11 + i);
            g.fillStyle = i % 2 ? 'rgba(210,220,245,0.10)' : INKC + '0.14)';
            g.fillRect(px + a * (PX - 2), pz + b * (PX - 2), 2, 1);
          }
          g.fillStyle = INKC + '0.26)';
          if (z % 2 === 0) hl(px, pz, px + PX);
          if (x % 2 === 0) vl(px, pz, pz + PX);
          if ((x + z) % 3 === 0) {
            g.fillStyle = 'rgba(18,16,32,0.08)';
            g.fillRect(px + 4, pz, 4, PX);
            g.fillRect(px + PX - 8, pz, 4, PX);
          }
        } else if (fp === 'platform_tactile' && isIndoor(f)) {
          // Industrial transit depot concrete with subtle oil scuffs + bright yellow safety edge along openings/drains
          for (let i = 0; i < 8; i++) {
            const a = hash2(x * 7 + i, z * 3 + i),
              b = hash2(x + i * 5, z * 11 + i);
            g.fillStyle = i % 2 ? 'rgba(255,255,255,0.08)' : INKC + '0.16)';
            g.fillRect(px + a * (PX - 2), pz + b * (PX - 2), 2, 1.5);
          }
          g.fillStyle = INKC + '0.24)';
          if (z % 2 === 0) hl(px, pz, px + PX);
          if (x % 2 === 0) vl(px, pz, pz + PX);
          // Yellow tactile safety strip along bay edges bordering outdoor ground or drains
          const outN = !isIndoor(floorOf(x, z - 1)) && !ctx.isWall(x, z - 1, lv);
          const outS = !isIndoor(floorOf(x, z + 1)) && !ctx.isWall(x, z + 1, lv);
          const outW = !isIndoor(floorOf(x - 1, z)) && !ctx.isWall(x - 1, z, lv);
          const outE = !isIndoor(floorOf(x + 1, z)) && !ctx.isWall(x + 1, z, lv);
          g.fillStyle = 'rgba(255,204,61,0.78)';
          if (outN) g.fillRect(px, pz + 2, PX, 4);
          if (outS) g.fillRect(px, pz + PX - 6, PX, 4);
          if (outW) g.fillRect(px + 2, pz, 4, PX);
          if (outE) g.fillRect(px + PX - 6, pz, 4, PX);
        } else if (fp === 'roof_membrane') {
          // Rolled commercial roof membrane strips with welded seams & gravel ballast specks
          g.fillStyle = css(mul(base, 0.94));
          g.fillRect(px, pz, PX, PX);
          for (let i = 0; i < 10; i++) {
            const a = hash2(x * 11 + i, z * 7 + i),
              b = hash2(x * 3 + i, z * 13 + i);
            g.fillStyle = i % 2 ? 'rgba(220,224,240,0.09)' : INKC + '0.16)';
            g.fillRect(px + a * (PX - 2), pz + b * (PX - 2), 1.5, 1.5);
          }
          g.fillStyle = INKC + '0.28)';
          hl(px, pz, px + PX);
          hl(px, pz + H2, px + PX);
          g.fillStyle = 'rgba(255,255,255,0.08)';
          hl(px, pz + 1, px + PX);
          hl(px, pz + H2 + 1, px + PX);
        } else if (f === F.SIDEWALK && (def.id === 'ch6a' || ch6bPier)) {
          // Chapter 6 timber boardwalk & damp pier planks (4 planks/tile; ch6b land sidewalks stay carnival pavers).
          for (let j = 0; j < 4; j++) {
            const k = hash2(x * 3 + (j % 2), z * 4 + j);
            g.fillStyle = css(mul(base, 0.93 + hash2(x >> 1, z * 4 + j) * 0.15));
            g.fillRect(px, pz + j * 8, PX, 8);
            g.fillStyle = INKC + '0.24)';
            hl(px, pz + j * 8, px + PX);
            if ((x + j) % 2 === 0) vl(px + Math.floor(k * (PX - 2)), pz + j * 8, pz + j * 8 + 8);
            g.fillStyle = INKC + '0.07)';
            hl(px + k * 10, pz + j * 8 + 4, px + k * 10 + 12);
          }
        } else if (f === F.SIDEWALK) {
          // Running-bond pavers, 1 m x 0.5 m, with hairline joints.
          for (let j = 0; j < 4; j++)
            for (let i = 0; i < 2; i++) {
              const k = hash2(x * 2 + i + j * 31, z * 4 + j);
              if (k < 0.3) {
                g.fillStyle = css(mul(base, k < 0.15 ? 1.07 : 0.93));
                g.fillRect(px + ((i * H2 + (j % 2) * Q) % PX), pz + j * 8, H2, 8);
                if (j % 2 && i === 1) g.fillRect(px, pz + j * 8, Q, 8);
              }
            }
          g.fillStyle = INKC + '0.24)';
          for (let j = 0; j < 4; j++) {
            hl(px, pz + j * 8, px + PX);
            vl(px + (j % 2 ? Q : 0), pz + j * 8, pz + j * 8 + 8);
            vl(px + (j % 2 ? Q : 0) + H2, pz + j * 8, pz + j * 8 + 8);
          }
        } else if (f === F.TILES) {
          // 1 m tiles: pale grout, faint checker, the odd chipped one.
          for (let j = 0; j < 2; j++)
            for (let i = 0; i < 2; i++) {
              const k = hash2(x * 2 + i, z * 2 + j);
              g.fillStyle = css(mul(base, (x * 2 + i + z * 2 + j) % 2 ? 1.035 : 0.975));
              g.fillRect(px + i * H2, pz + j * H2, H2, H2);
              if (k < 0.06) {
                g.fillStyle = css(mul(base, 0.86));
                g.fillRect(px + i * H2 + 1, pz + j * H2 + 1, H2 - 1, H2 - 1);
              }
            }
          g.fillStyle = INKC + '0.2)';
          hl(px, pz, px + PX);
          hl(px, pz + H2, px + PX);
          vl(px, pz, pz + PX);
          vl(px + H2, pz, pz + PX);
          g.fillStyle = 'rgba(255,255,255,0.3)';
          hl(px + 1, pz + 1, px + PX);
          hl(px + 1, pz + H2 + 1, px + PX);
        } else if (f === F.GRASS) {
          g.fillStyle = css(mul(base, 0.96 + hash2(x >> 1, z >> 1) * 0.1));
          g.fillRect(px, pz, PX, PX);
          for (let i = 0; i < 7; i++) {
            const a = hash2(x * 3 + i, z * 5 + i),
              b = hash2(x + i * 7, z * 2 + i);
            g.fillStyle = css(mul(base, i % 3 ? 1.22 : 0.8));
            g.fillRect(px + a * (PX - 2), pz + b * (PX - 5), 1.5, 3 + (i % 3) * 1.5);
          }
          if (r < 0.1) {
            g.fillStyle = r < 0.05 ? '#fff1c9' : '#ffb3d1';
            g.fillRect(px + r * 200, pz + 9 + r * 90, 2, 2);
          }
        } else if (f === F.DIRT) {
          for (let i = 0; i < 5; i++) {
            const a = hash2(x * 5 + i, z * 3 + i),
              b = hash2(x + i * 3, z * 7 + i);
            g.fillStyle = css(mul(base, i % 2 ? 0.82 : 1.12));
            g.beginPath();
            g.ellipse(px + a * PX, pz + b * PX, 1 + (i % 3), 1 + (i % 2), a * 6, 0, 7);
            g.fill();
          }
        } else if (f === F.WOOD) {
          // Four planks per tile with staggered butt joints.
          for (let j = 0; j < 4; j++) {
            const k = hash2(x * 3 + (j % 2), z * 4 + j);
            g.fillStyle = css(mul(base, 0.92 + hash2(x >> 1, z * 4 + j) * 0.16));
            g.fillRect(px, pz + j * 8, PX, 8);
            g.fillStyle = INKC + '0.26)';
            hl(px, pz + j * 8, px + PX);
            if ((x + j) % 2 === 0) vl(px + Math.floor(k * (PX - 2)), pz + j * 8, pz + j * 8 + 8);
            g.fillStyle = INKC + '0.08)';
            hl(px + k * 10, pz + j * 8 + 4, px + k * 10 + 12);
          }
        } else if (f === F.INTERIOR) {
          // Lino: fine fleck and one seam per tile.
          for (let i = 0; i < 9; i++) {
            const a = hash2(x * 7 + i, z * 3 + i),
              b = hash2(x + i * 5, z * 11 + i);
            g.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : INKC + '0.10)';
            g.fillRect(px + a * (PX - 2), pz + b * (PX - 2), 2, 2);
          }
          g.fillStyle = INKC + '0.14)';
          hl(px, pz, px + PX);
          vl(px, pz, pz + PX);
        } else if (f === F.CONCRETE && ch6bPavWell) {
          // Nap Pavilion atrium well (ch6b): soft lavender-cream terrazzo matching the surrounding 'pavilion' aisles.
          for (let i = 0; i < 8; i++) {
            const a = hash2(x * 7 + i, z * 3 + i),
              b = hash2(x + i * 5, z * 11 + i);
            g.fillStyle = i % 2 ? 'rgba(255,255,255,0.16)' : INKC + '0.09)';
            g.fillRect(px + a * (PX - 2), pz + b * (PX - 2), 2, 2);
          }
          g.fillStyle = INKC + '0.13)';
          hl(px, pz, px + PX);
          vl(px, pz, pz + PX);
        } else if (f === F.CONCRETE && def.id === 'ch1' && lv >= 1 && !st.parking) {
          // Elevated urban steel footbridge / viaduct treadplate grating panels with riveted seams & diamond anti-slip crossbars
          g.fillStyle = css(mul(base, 0.92));
          g.fillRect(px, pz, PX, PX);
          g.fillStyle = INKC + '0.24)';
          for (let r2 = 4; r2 < PX; r2 += 6) {
            hl(px + 1, pz + r2, px + PX - 1);
          }
          g.fillStyle = 'rgba(220,226,244,0.11)';
          for (let r2 = 5; r2 < PX; r2 += 6) {
            hl(px + 2, pz + r2, px + PX - 2);
          }
          g.fillStyle = INKC + '0.32)';
          hl(px, pz, px + PX);
          vl(px, pz, pz + PX);
          // Corner bolt rivets on each 2 m deck plate
          g.fillStyle = 'rgba(20,16,36,0.34)';
          g.fillRect(px + 2, pz + 2, 2, 2);
          g.fillRect(px + PX - 4, pz + 2, 2, 2);
          g.fillRect(px + 2, pz + PX - 4, 2, 2);
          g.fillRect(px + PX - 4, pz + PX - 4, 2, 2);
        } else if (f === F.CONCRETE) {
          for (let i = 0; i < 6; i++) {
            const a = hash2(x * 7 + i, z * 3 + i),
              b = hash2(x + i * 5, z * 11 + i);
            g.fillStyle = i % 2 ? 'rgba(255,255,255,0.08)' : INKC + '0.10)';
            g.fillRect(px + a * (PX - 2), pz + b * (PX - 2), 2, 1);
          }
          g.fillStyle = INKC + '0.22)';
          if (z % 2 === 0) hl(px, pz, px + PX);
          if (x % 2 === 0) vl(px, pz, pz + PX);
          if (r < 0.1) {
            g.fillStyle = INKC + '0.10)';
            g.beginPath();
            g.ellipse(px + H2, pz + H2, 11 * s, 7 * s, r * 60, 0, 7);
            g.fill();
          }
        } else if (f === F.SAFE) {
          g.fillStyle = INKC + '0.2)';
          hl(px, pz, px + PX);
          hl(px, pz + H2, px + PX);
          vl(px + (z % 2 ? Q : Q * 3), pz, pz + H2);
          vl(px + (z % 2 ? Q * 3 : Q), pz + H2, pz + PX);
        } else if (f === F.ASPHALT) {
          for (let i = 0; i < 6; i++) {
            const a = hash2(x * 7 + i, z * 3 + i),
              b = hash2(x + i * 5, z * 11 + i);
            g.fillStyle = i % 2 ? 'rgba(255,255,255,0.07)' : INKC + '0.16)';
            g.fillRect(px + a * (PX - 1), pz + b * (PX - 1), 1, 1);
          }
          if (r < 0.07) {
            g.strokeStyle = INKC + '0.4)';
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(px + 5 * s, pz + 7 * s);
            g.lineTo(px + 17 * s, pz + 16 * s);
            g.lineTo(px + 13 * s, pz + 27 * s);
            g.lineTo(px + 24 * s, pz + 38 * s);
            g.moveTo(px + 17 * s, pz + 16 * s);
            g.lineTo(px + 30 * s, pz + 12 * s);
            g.stroke();
          } else if (r > 0.985) {
            // Manhole cover.
            g.fillStyle = INKC + '0.5)';
            g.beginPath();
            g.arc(px + H2, pz + H2, 8, 0, 7);
            g.fill();
            g.fillStyle = css(mul(base, 1.25));
            g.beginPath();
            g.arc(px + H2, pz + H2, 6.5, 0, 7);
            g.fill();
            g.fillStyle = INKC + '0.4)';
            hl(px + H2 - 5, pz + H2 - 2, px + H2 + 5);
            hl(px + H2 - 5, pz + H2 + 2, px + H2 + 5);
          } else if (r > 0.93 && r < 0.95) {
            g.fillStyle = css(mul(base, 0.84));
            g.fillRect(px + 4, pz + 6, 20, 14);
          } // tar patch
          // Rain-slick downtown street gutters: periodic cast-iron storm grates beside sidewalks + subtle rain sheen
          if (def.id === 'ch1' && lv === 0) {
            if (r > 0.72 && r < 0.82) {
              g.fillStyle = 'rgba(182,202,248,0.09)';
              g.beginPath();
              g.ellipse(px + H2, pz + H2, 11, 5.5, r * 3.1, 0, 7);
              g.fill();
            }
            if ((x + z) % 8 === 0) {
              const gN = floorOf(x, z - 1) === F.SIDEWALK;
              const gS = floorOf(x, z + 1) === F.SIDEWALK;
              const gW = floorOf(x - 1, z) === F.SIDEWALK;
              const gE = floorOf(x + 1, z) === F.SIDEWALK;
              if (gN || gS) {
                const gy = gN ? pz + 2 : pz + PX - 8;
                g.fillStyle = INKC + '0.72)';
                g.fillRect(px + 9, gy, 14, 6);
                g.fillStyle = 'rgba(164,174,200,0.42)';
                for (let k = 11; k < 22; k += 3) g.fillRect(px + k, gy + 1, 1.5, 4);
              } else if (gW || gE) {
                const gx = gW ? px + 2 : px + PX - 8;
                g.fillStyle = INKC + '0.72)';
                g.fillRect(gx, pz + 9, 6, 14);
                g.fillStyle = 'rgba(164,174,200,0.42)';
                for (let k = 11; k < 22; k += 3) g.fillRect(gx + 1, pz + k, 4, 1.5);
              }
            }
          }
        } else if (f === F.WATER) {
          g.fillStyle = css(mul(base, 0.5));
          g.fillRect(px, pz, PX, PX);
        }
        if (st.drains && z % 4 === 1) {
          // A wet market's drain: a grated channel across the hall every 8 m, the floor darker where it falls to it,
          // a square gully every 12 m along it.
          const cy = pz + H2;
          g.fillStyle = 'rgba(30,70,90,0.13)';
          g.fillRect(px, cy - 8, PX, 16);
          g.fillStyle = INKC + '0.62)';
          g.fillRect(px, cy - 3, PX, 6);
          g.fillStyle = css(mul(base, 0.6));
          for (let i = 1; i < PX; i += 4) g.fillRect(px + i, cy - 2, 2, 4);
          g.fillStyle = 'rgba(255,255,255,0.4)';
          hl(px, cy + 3, px + PX);
          if (x % 6 === 3) {
            g.fillStyle = INKC + '0.7)';
            g.fillRect(px + H2 - 6, cy - 6, 12, 12);
            g.fillStyle = css(mul(base, 0.6));
            for (let j = 0; j < 3; j++) g.fillRect(px + H2 - 4, cy - 4 + j * 3, 8, 2);
          }
        }
        if (f === F.ASPHALT && !def.ramp[o + z * W + x] && !inSpline(x, z, lv)) {
          // Road shoulder white edge lines along sidewalks/grass, plus multi-lane dividers on wide avenues.
          const isEdge = (tx: number, tz: number) => {
            const nf = floorOf(tx, tz);
            return nf === F.SIDEWALK || nf === F.GRASS;
          };
          g.fillStyle = 'rgba(244,240,228,0.68)';
          if (isEdge(x - 1, z)) g.fillRect(px + 2, pz, 2, PX);
          if (isEdge(x + 1, z)) g.fillRect(px + PX - 4, pz, 2, PX);
          if (isEdge(x, z - 1)) g.fillRect(px, pz + 2, PX, 2);
          if (isEdge(x, z + 1)) g.fillRect(px, pz + PX - 4, PX, 2);

          // Measure contiguous asphalt width across X and Z (up to 16 tiles) to paint lanes on 4-lane avenues.
          // Skip tiles covered by an explicit crosswalk or median marking so explicit road markings stay clean.
          const hasExplicitMarking = def.roadMarkings?.some((m) => {
            if (m.lv !== lv) return false;
            if (m.kind === 'crosswalk') {
              return x >= m.x0 && x <= m.x1 && z >= m.z0 && z <= m.z1;
            }
            if (m.kind === 'median') {
              // Skip legacy auto-median across the entire carriageway when an explicit median exists
              return m.axis === 'z'
                ? z >= m.z0 && z <= m.z1 && Math.abs(x - (m.x0 + m.x1) / 2) <= 7
                : x >= m.x0 && x <= m.x1 && Math.abs(z - (m.z0 + m.z1) / 2) <= 7;
            }
            return false;
          });
          const nearUnderpass = (ux: number, uz: number) => {
            for (let dz = -1; dz <= 1; dz++)
              for (let dx = -1; dx <= 1; dx++) {
                const tx = ux + dx,
                  tz = uz + dz;
                if (tx < 0 || tz < 0 || tx >= W || tz >= H) continue;
                if (AREA_STYLES[area[o + tz * W + tx]].name === 'underpass') return true;
              }
            return false;
          };
          if (!hasExplicitMarking && !nearUnderpass(x, z)) {
            let wl = 0,
              wr = 0,
              wu = 0,
              wd = 0;
            while (wl < 16 && floorOf(x - wl - 1, z) === F.ASPHALT) wl++;
            while (wr < 16 && floorOf(x + wr + 1, z) === F.ASPHALT) wr++;
            while (wu < 16 && floorOf(x, z - wu - 1) === F.ASPHALT) wu++;
            while (wd < 16 && floorOf(x, z + wd + 1) === F.ASPHALT) wd++;
            const spanX = wl + wr + 1;
            const spanZ = wu + wd + 1;
            if (spanX >= 8 && spanX <= 15 && spanZ >= 12) {
              // N-S wide avenue (e.g. Marshmallow Ave): double yellow centre line + dashed white lane dividers
              if (wl === wr) {
                g.fillStyle = 'rgba(244,201,93,0.82)';
                g.fillRect(px + H2 - 3, pz, 2, PX);
                g.fillRect(px + H2 + 1, pz, 2, PX);
              } else if ((wl === 2 || wr === 2) && z % 2 === 0) {
                g.fillStyle = 'rgba(244,240,228,0.68)';
                g.fillRect(px + H2 - 1, pz + 4, 2, PX - 8);
              }
            } else if (spanZ >= 8 && spanZ <= 15 && spanX >= 12) {
              // E-W wide avenue
              if (wu === wd) {
                g.fillStyle = 'rgba(244,201,93,0.82)';
                g.fillRect(px, pz + H2 - 3, PX, 2);
                g.fillRect(px, pz + H2 + 1, PX, 2);
              } else if ((wu === 2 || wd === 2) && x % 2 === 0) {
                g.fillStyle = 'rgba(244,240,228,0.68)';
                g.fillRect(px + 4, pz + H2 - 1, PX - 8, 2);
              }
            }
          }
        }
        // 45° diagonal curb/sidewalk edge transition on bevelled floor cells (zero staircase look).
        if (bk > 0 && BEVEL_2D[bk]) {
          const bg = BEVEL_2D[bk]!;
          const of = bevelOpenFloor(x, z, bk);
          if (of !== f) {
            const ax = px + bg.a[0] * PX,
              az = pz + bg.a[1] * PX;
            const bx = px + bg.b[0] * PX,
              bz = pz + bg.b[1] * PX;
            g.save();
            g.beginPath();
            g.moveTo(px + bg.cut[0] * PX, pz + bg.cut[1] * PX);
            g.lineTo(ax, az);
            g.lineTo(bx, bz);
            g.closePath();
            g.fillStyle = css(mul(floorBase(of), 0.985 + r * 0.03));
            g.fill();
            g.restore();

            // Crisp 45° diagonal curb stone, dark ink edge, and shoulder stripe.
            const isCurb =
              (f === F.SIDEWALK && of === F.ASPHALT) ||
              (f === F.ASPHALT && of === F.SIDEWALK) ||
              (f === F.GRASS && of === F.ASPHALT);
            g.save();
            g.lineCap = 'butt';
            if (isCurb) {
              const sgn = f === F.ASPHALT ? 1 : -1; // points toward sidewalk/grass side
              const ox = bg.nx * sgn * 2.5,
                oz = bg.nz * sgn * 2.5;
              g.strokeStyle = css(curbC(F.SIDEWALK));
              g.lineWidth = 4.5;
              g.beginPath();
              g.moveTo(ax + ox, az + oz);
              g.lineTo(bx + ox, bz + oz);
              g.stroke();
              g.strokeStyle = INKC + '0.72)';
              g.lineWidth = 2;
              g.beginPath();
              g.moveTo(ax, az);
              g.lineTo(bx, bz);
              g.stroke();
              // White shoulder line just inside the asphalt side.
              const wx = -bg.nx * sgn * 3.5,
                wz = -bg.nz * sgn * 3.5;
              g.strokeStyle = 'rgba(244,240,228,0.68)';
              g.lineWidth = 2;
              g.beginPath();
              g.moveTo(ax + wx, az + wz);
              g.lineTo(bx + wx, bz + wz);
              g.stroke();
            } else {
              g.strokeStyle = INKC + '0.45)';
              g.lineWidth = 1.5;
              g.beginPath();
              g.moveTo(ax, az);
              g.lineTo(bx, bz);
              g.stroke();
            }
            g.restore();
          }
        }
      }
    /** Clip Canvas2D road paint to exclude water, indoor shop floors, and upper-storey open-air voids. */
    const clipRoadSurface = () => {
      const ex0 = Math.max(0, cx0 - 1),
        ex1 = Math.min(W - 1, cx1);
      const ez0 = Math.max(0, cz0 - 1),
        ez1 = Math.min(H - 1, cz1);
      const lvOff = lv * WH;
      const roundZones = surfaceZonesByLv[lv].filter((z) => z.round);
      const canPaint = (tx: number, tz: number): boolean => {
        const f = def.floor[lvOff + tz * W + tx];
        if (f === F.WATER || isIndoor(f)) return false;
        if (lv > 0 && f === F.NONE && bevelAt(tx, tz, lv) === 0) return false;
        // Never paint curved dual-road / spline asphalt or double-stripes over a circular plaza's raised F.SIDEWALK island!
        if (f === F.SIDEWALK && roundZones.length) {
          for (const rz of roundZones) {
            if (tx >= rz.x0 && tx <= rz.x1 && tz >= rz.z0 && tz <= rz.z1) return false;
          }
        }
        return true;
      };
      let hasExcluded = false;
      for (let tz = ez0; tz <= ez1 && !hasExcluded; tz++) {
        for (let tx = ex0; tx <= ex1; tx++) {
          if (!canPaint(tx, tz)) {
            hasExcluded = true;
            break;
          }
        }
      }
      if (!hasExcluded) return;
      g.beginPath();
      for (let tz = ez0; tz <= ez1; tz++) {
        let tx = ex0;
        while (tx <= ex1) {
          while (tx <= ex1 && !canPaint(tx, tz)) tx++;
          if (tx > ex1) break;
          const start = tx;
          while (tx <= ex1 && canPaint(tx, tz)) tx++;
          g.rect(start * PX, tz * PX, (tx - start) * PX, PX);
        }
      }
      g.clip();
    };
    // Smooth Canvas2D curved spline roads (Idea 3): sidewalk band -> dark curb ink -> asphalt -> lane markings.
    const lvSplines = splinesByLv[lv];
    if (lvSplines.length) {
      const traceSpline = (pts: readonly [number, number][]) => {
        g.beginPath();
        g.moveTo(pts[0][0] * PX, pts[0][1] * PX);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0] * PX, pts[i][1] * PX);
      };
      const traceOffset = (
        pts: readonly [number, number][],
        nrms: readonly [number, number][],
        off: number,
      ) => {
        g.beginPath();
        let lastX = (pts[0][0] + nrms[0][0] * off) * PX;
        let lastZ = (pts[0][1] + nrms[0][1] * off) * PX;
        g.moveTo(lastX, lastZ);
        for (let i = 1; i < pts.length; i++) {
          const ox = (pts[i][0] + nrms[i][0] * off) * PX;
          const oz = (pts[i][1] + nrms[i][1] * off) * PX;
          const tx = pts[i][0] - pts[i - 1][0];
          const tz = pts[i][1] - pts[i - 1][1];
          // Prevent self-intersecting bowtie cusps when inner curve radius < |off|
          if ((ox - lastX) * tx + (oz - lastZ) * tz <= 0) continue;
          g.lineTo(ox, oz);
          lastX = ox;
          lastZ = oz;
        }
      };
      for (const ps of lvSplines) {
        if (ps.maxX < cx0 - 1 || ps.minX > cx1 + 1 || ps.maxZ < cz0 - 1 || ps.minZ > cz1 + 1)
          continue;
        const { s: sp, normals: nrms } = ps;
        const pts = sp.samples;
        const swW = sp.sidewalkHalfW * 2 * PX;
        const asW = sp.asphaltHalfW * 2 * PX;
        g.save();
        g.lineCap = 'butt';
        g.lineJoin = 'round';
        g.setLineDash([]);
        clipRoadSurface();
        // 1) Sidewalk outer band
        if (sp.sidewalkHalfW > sp.asphaltHalfW) {
          traceSpline(pts);
          g.strokeStyle = INKC + '0.35)';
          g.lineWidth = swW + 3;
          g.stroke();
          g.strokeStyle = css(floorBase(F.SIDEWALK));
          g.lineWidth = swW;
          g.stroke();
          if (swW > 12) {
            g.strokeStyle = css(mul(floorBase(F.SIDEWALK), 1.04));
            g.lineWidth = swW - 8;
            g.stroke();
          }
        }
        // 2) Raised curb stone lip + dark curb ink edge
        traceSpline(pts);
        g.strokeStyle = css(curbC(F.SIDEWALK));
        g.lineWidth = asW + 10;
        g.stroke();
        g.strokeStyle = INKC + '0.72)';
        g.lineWidth = asW + 4;
        g.stroke();
        // 3) Smooth asphalt roadbed
        g.strokeStyle = css(floorBase(F.ASPHALT));
        g.lineWidth = asW;
        g.stroke();
        // 4) Crisp lane markings following the spline curve
        // Shoulder edge lines on streets/avenues/highways
        if (sp.preset !== 'alley' && sp.asphaltHalfW >= 2.0) {
          const shOff = sp.asphaltHalfW - 0.18;
          g.strokeStyle = 'rgba(244,240,228,0.68)';
          g.lineWidth = 2;
          traceOffset(pts, nrms, -shOff);
          g.stroke();
          traceOffset(pts, nrms, shOff);
          g.stroke();
        }
        // Median / centerline (break cleanly across underpass tunnel mouths `a2_54` so perpendicular stripes NEVER slash tunnel entries!)
        const traceOffsetSkipUnderpass = (
          ptsIn: readonly [number, number][],
          nrmsIn: readonly [number, number][],
          offT: number,
        ) => {
          g.beginPath();
          let penDown = false;
          for (let i = 0; i < ptsIn.length; i++) {
            const wx = ptsIn[i][0] + nrmsIn[i][0] * offT;
            const wz = ptsIn[i][1] + nrmsIn[i][1] * offT;
            const tx = Math.floor(wx),
              tz = Math.floor(wz);
            let inMouth = false;
            for (let dz = -2; dz <= 2 && !inMouth; dz++)
              for (let dx = -2; dx <= 2 && !inMouth; dx++) {
                const nx = tx + dx,
                  nz = tz + dz;
                if (nx >= 0 && nz >= 0 && nx < W && nz < H) {
                  if (AREA_STYLES[area[o + nz * W + nx]].name === 'underpass') inMouth = true;
                }
              }
            const sx = wx * PX,
              sz2 = wz * PX;
            if (inMouth) {
              penDown = false;
            } else if (!penDown) {
              g.moveTo(sx, sz2);
              penDown = true;
            } else {
              g.lineTo(sx, sz2);
            }
          }
        };
        if (sp.median === 'double-yellow') {
          g.strokeStyle = 'rgba(244,201,93,0.88)';
          g.lineWidth = 2.2;
          traceOffsetSkipUnderpass(pts, nrms, -0.08);
          g.stroke();
          traceOffsetSkipUnderpass(pts, nrms, 0.08);
          g.stroke();
        } else if (sp.median === 'barrier') {
          traceOffsetSkipUnderpass(pts, nrms, 0);
          g.strokeStyle = INKC + '0.68)';
          g.lineWidth = 12;
          g.stroke();
          g.strokeStyle = css(mul(floorBase(F.CONCRETE), 1.08));
          g.lineWidth = 8;
          g.stroke();
          g.strokeStyle = 'rgba(244,201,93,0.86)';
          g.lineWidth = 2;
          traceOffsetSkipUnderpass(pts, nrms, -0.24);
          g.stroke();
          traceOffsetSkipUnderpass(pts, nrms, 0.24);
          g.stroke();
        } else if (sp.preset !== 'alley' && sp.asphaltHalfW >= 2.0) {
          g.strokeStyle = 'rgba(244,240,228,0.75)';
          g.lineWidth = 2.2;
          g.setLineDash([PX * 0.85, PX * 0.85]);
          traceSpline(pts);
          g.stroke();
          g.setLineDash([]);
        }
        // Multi-lane dashed white dividers on avenues & highways
        if (sp.preset === 'avenue' || sp.preset === 'highway' || sp.asphaltHalfW >= 3.5) {
          const laneOff = sp.asphaltHalfW * 0.5;
          g.strokeStyle = 'rgba(244,240,228,0.72)';
          g.lineWidth = 2;
          g.setLineDash([PX * 0.8, PX * 0.8]);
          traceOffset(pts, nrms, -laneOff);
          g.stroke();
          traceOffset(pts, nrms, laneOff);
          g.stroke();
          g.setLineDash([]);
        }
        g.restore();
        yield;
      }
    }
    // Reusable surface-theme painters for DualRoadLayer.surfaceTheme and ChapterDef.surfaceZones:
    // 'wet_cobble' (wet dark granite setts), 'tram_avenue' (street setts + embedded twin steel tram rails),
    // 'canal_quay' (dressed stone quay coping + cast-iron curb lip along water), 'market_flagstone' (warm wet slabs + drain grates).
    const paintSurfaceThemeTile = (
      tx: number,
      tz: number,
      themeName: SurfaceTheme,
      colorOpt?: number,
      axis: 'x' | 'z' = 'z',
    ) => {
      const px = tx * PX;
      const pz = tz * PX;
      if (themeName === 'wet_cobble') {
        const base = rgb(colorOpt ?? 0x45445f);
        // Dark wet mortar bed
        g.fillStyle = css(mul(base, 0.52));
        g.fillRect(px, pz, PX, PX);
        const rows = 4;
        const cols = 4;
        const rh = PX / rows;
        const cw = PX / cols;
        for (let row = 0; row < rows; row++) {
          const shift = (row & 1) * (cw * 0.5);
          const ry = pz + row * rh;
          for (let col = -1; col <= cols; col++) {
            const sx0 = px + col * cw + shift;
            const sx1 = sx0 + cw;
            const x0 = Math.max(px, sx0 + 1);
            const x1 = Math.min(px + PX, sx1);
            if (x1 <= x0) continue;
            const worldCol = tx * cols + col;
            const k = hash2(worldCol * 7 + row * 13, tz * rows + row);
            const k2 = hash2(worldCol * 19 + 5, (tz * rows + row) * 11 + 3);
            const tone = 0.84 + k * 0.3;
            const tint =
              k2 < 0.2
                ? mix3(base, [0.34, 0.38, 0.54], 0.25)
                : k2 > 0.85
                  ? mix3(base, [0.46, 0.41, 0.5], 0.2)
                  : base;
            g.fillStyle = css(mul(tint, tone));
            g.fillRect(x0, ry + 1, x1 - x0, rh - 1);
            // Wet moonlit/streetlamp specular sheen on upper-left edge of selected cobble setts
            if (k2 > 0.52 && x1 - x0 >= 3) {
              g.fillStyle = k2 > 0.86 ? 'rgba(222,235,255,0.34)' : 'rgba(210,224,252,0.19)';
              g.fillRect(x0 + 0.5, ry + 1.2, Math.min(3.5, x1 - x0 - 1), 1.2);
            }
          }
        }
        return;
      }
      if (themeName === 'tram_avenue') {
        const base = rgb(colorOpt ?? 0x4b4a64);
        g.fillStyle = css(mul(base, 0.58));
        g.fillRect(px, pz, PX, PX);
        const alongZ = axis === 'z';
        const rows = alongZ ? 4 : 8;
        const cols = alongZ ? 8 : 4;
        const rh = PX / rows;
        const cw = PX / cols;
        for (let r = 0; r < rows; r++) {
          const shift = alongZ ? (r & 1) * (cw * 0.5) : 0;
          const ry = pz + r * rh;
          for (let c = -1; c <= cols; c++) {
            const sx0 = px + c * cw + shift;
            const sx1 = sx0 + cw;
            const x0 = Math.max(px, sx0 + 0.8);
            const x1 = Math.min(px + PX, sx1);
            if (x1 <= x0) continue;
            const k = hash2((tx * cols + c) * 5 + r, (tz * rows + r) * 7 + c);
            g.fillStyle = css(mul(base, 0.88 + k * 0.22));
            g.fillRect(x0, ry + 0.8, x1 - x0, rh - 0.8);
            if (k > 0.78 && x1 - x0 >= 2) {
              g.fillStyle = 'rgba(215,228,252,0.16)';
              g.fillRect(x0, ry + 1, Math.min(2.5, x1 - x0), 1);
            }
          }
        }
        return;
      }
      if (themeName === 'canal_quay') {
        const base = rgb(colorOpt ?? 0x76748f);
        const r = hash2(tx, tz);
        g.fillStyle = css(mul(base, 0.94 + r * 0.1));
        g.fillRect(px, pz, PX, PX);
        // Dressed ashlar stone quay blocks (coursed 16x16 & 16x8 limestone slabs)
        const H2 = PX / 2;
        for (let j = 0; j < 2; j++) {
          const offX = j & 1 ? 8 : 0;
          for (let i = -1; i <= 2; i++) {
            const bx0 = Math.max(px, px + i * H2 + offX);
            const bx1 = Math.min(px + PX, px + (i + 1) * H2 + offX);
            if (bx1 <= bx0) continue;
            const k = hash2((tx * 2 + i) * 11 + j, tz * 2 + j);
            g.fillStyle = css(mul(base, 0.9 + k * 0.19));
            g.fillRect(bx0, pz + j * H2, bx1 - bx0, H2);
          }
        }
        g.fillStyle = INKC + '0.32)';
        hl(px, pz, px + PX);
        hl(px, pz + H2, px + PX);
        vl(px, pz, pz + H2);
        vl(px + H2, pz, pz + H2);
        vl(px + 8, pz + H2, pz + PX);
        vl(px + 24, pz + H2, pz + PX);
        // Automatic dressed coping stones + cast-iron curb edging + mooring ring plates along water edges
        const wN = floorOf(tx, tz - 1) === F.WATER;
        const wS = floorOf(tx, tz + 1) === F.WATER;
        const wW = floorOf(tx - 1, tz) === F.WATER;
        const wE = floorOf(tx + 1, tz) === F.WATER;
        const coping = css(mul(base, 1.24));
        const copingHi = 'rgba(232,235,248,0.38)';
        const iron = '#242138';
        const rivet = 'rgba(182,190,214,0.58)';
        const drawCopingH = (edgeY: number, dir: 1 | -1) => {
          const cy = dir > 0 ? edgeY : edgeY - 7;
          g.fillStyle = coping;
          g.fillRect(px, cy, PX, 7);
          g.fillStyle = copingHi;
          g.fillRect(px, dir > 0 ? cy + 2.5 : cy + 3.5, PX, 1);
          g.fillStyle = INKC + '0.48)';
          hl(px, dir > 0 ? cy + 7 : cy, px + PX);
          vl(px + 16, cy, cy + 7);
          // Cast-iron curb edging lip right at the canal brink
          const iy = dir > 0 ? edgeY : edgeY - 2.5;
          g.fillStyle = iron;
          g.fillRect(px, iy, PX, 2.5);
          g.fillStyle = rivet;
          for (let rx = 4; rx < PX; rx += 8) g.fillRect(px + rx, iy + 0.8, 1.2, 1);
          // Iron mooring ring plate every 3rd tile along the quay
          if ((tx + 999) % 3 === 0) {
            const my = dir > 0 ? edgeY + 8 : edgeY - 13;
            g.fillStyle = iron;
            g.fillRect(px + 13, my, 6, 5);
            g.strokeStyle = 'rgba(188,196,216,0.75)';
            g.lineWidth = 1.1;
            g.beginPath();
            g.arc(px + 16, my + 2.5, 1.8, 0, Math.PI * 2);
            g.stroke();
          }
        };
        const drawCopingV = (edgeX: number, dir: 1 | -1) => {
          const cx = dir > 0 ? edgeX : edgeX - 7;
          g.fillStyle = coping;
          g.fillRect(cx, pz, 7, PX);
          g.fillStyle = copingHi;
          g.fillRect(dir > 0 ? cx + 2.5 : cx + 3.5, pz, 1, PX);
          g.fillStyle = INKC + '0.48)';
          vl(dir > 0 ? cx + 7 : cx, pz, pz + PX);
          hl(cx, pz + 16, cx + 7);
          const ix = dir > 0 ? edgeX : edgeX - 2.5;
          g.fillStyle = iron;
          g.fillRect(ix, pz, 2.5, PX);
          g.fillStyle = rivet;
          for (let rz = 4; rz < PX; rz += 8) g.fillRect(ix + 0.8, pz + rz, 1, 1.2);
          if ((tz + 999) % 3 === 0) {
            const mx = dir > 0 ? edgeX + 8 : edgeX - 13;
            g.fillStyle = iron;
            g.fillRect(mx, pz + 13, 5, 6);
            g.strokeStyle = 'rgba(188,196,216,0.75)';
            g.lineWidth = 1.1;
            g.beginPath();
            g.arc(mx + 2.5, pz + 16, 1.8, 0, Math.PI * 2);
            g.stroke();
          }
        };
        if (wN) drawCopingH(pz, 1);
        if (wS) drawCopingH(pz + PX, -1);
        if (wW) drawCopingV(px, 1);
        if (wE) drawCopingV(px + PX, -1);
        return;
      }
      // 'market_flagstone': warm wet irregular flagstones + cast-iron drainage grates
      const base = rgb(colorOpt ?? 0x6f617a);
      g.fillStyle = css(mul(base, 0.56));
      g.fillRect(px, pz, PX, PX);
      const pat = (tx * 3 + tz * 5) & 3;
      const slabs: readonly [number, number, number, number][] =
        pat === 0
          ? [
              [0, 0, 18, 16],
              [18, 0, 14, 10],
              [18, 10, 14, 22],
              [0, 16, 10, 16],
              [10, 16, 8, 16],
            ]
          : pat === 1
            ? [
                [0, 0, 12, 18],
                [12, 0, 20, 12],
                [12, 12, 20, 20],
                [0, 18, 12, 14],
              ]
            : pat === 2
              ? [
                  [0, 0, 16, 10],
                  [16, 0, 16, 16],
                  [0, 10, 16, 22],
                  [16, 16, 16, 16],
                ]
              : [
                  [0, 0, 20, 14],
                  [20, 0, 12, 20],
                  [0, 14, 12, 18],
                  [12, 14, 8, 18],
                  [20, 20, 12, 12],
                ];
      for (let i = 0; i < slabs.length; i++) {
        const [sx, sy, sw, sh] = slabs[i];
        const k = hash2(tx * 13 + i * 7, tz * 17 + i * 3);
        const warmTint =
          k > 0.65
            ? mix3(base, [0.56, 0.45, 0.42], 0.24)
            : k < 0.25
              ? mix3(base, [0.38, 0.36, 0.48], 0.22)
              : base;
        g.fillStyle = css(mul(warmTint, 0.87 + k * 0.26));
        g.fillRect(px + sx + 1, pz + sy + 1, sw - 1, sh - 1);
        // Subtle warm lantern-reflection wet highlight along slab edge
        if (k > 0.48) {
          g.fillStyle = 'rgba(255,216,164,0.16)';
          g.fillRect(px + sx + 1.5, pz + sy + 1.5, Math.max(2, sw - 4), 1.2);
        }
      }
      // Periodic cast-iron drainage grate set flush into the market paving
      if (
        ((tx + 999) % 4 === 2 && (tz + 999) % 3 === 1) ||
        ((tx + 999) % 6 === 0 && (tz + 999) % 6 === 3)
      ) {
        const gx = px + 10;
        const gz = pz + 11;
        g.fillStyle = 'rgba(18,14,32,0.34)';
        g.fillRect(gx - 2, gz - 2, 16, 14);
        g.fillStyle = '#1e1b2f';
        g.fillRect(gx, gz, 12, 10);
        g.fillStyle = '#5c5a74';
        for (let sx = 1; sx < 11; sx += 2.5) g.fillRect(gx + sx, gz + 1, 1.2, 8);
        g.strokeStyle = 'rgba(148,146,174,0.45)';
        g.lineWidth = 0.8;
        g.strokeRect(gx + 0.4, gz + 0.4, 11.2, 9.2);
      }
    };

    const strokeTramTrack = (traceOffsetPath: (offPx: number) => void) => {
      g.save();
      g.lineCap = 'butt';
      // Subtle iron cross-tie plates between the twin steel rails
      g.strokeStyle = 'rgba(24,22,40,0.28)';
      g.lineWidth = 22;
      g.setLineDash([2.5, PX * 3 - 2.5]);
      traceOffsetPath(0);
      g.stroke();
      g.setLineDash([]);
      // Flush twin steel rails (1.44 m standard gauge = ±11.5 px)
      for (const side of [-11.5, 11.5] as const) {
        const outer = side < 0 ? -0.7 : 0.7;
        // Embedded flangeway shadow groove
        g.strokeStyle = 'rgba(18,16,32,0.88)';
        g.lineWidth = 3.2;
        traceOffsetPath(side);
        g.stroke();
        // Brushed steel rail head
        g.strokeStyle = 'rgba(204,216,236,0.92)';
        g.lineWidth = 1.6;
        traceOffsetPath(side + outer);
        g.stroke();
        // Bright wet specular glint on rail crown
        g.strokeStyle = 'rgba(246,250,255,0.68)';
        g.lineWidth = 0.7;
        traceOffsetPath(side + outer * 1.3);
        g.stroke();
      }
      g.restore();
    };

    const drawDualCrosswalk = (cw: DualCrosswalk) => {
      const wTiles = cw.width ?? 4.0;
      const dTiles = cw.depth ?? 1.5;
      const reach = Math.hypot(wTiles, dTiles) * 0.5 + 1;
      if (
        cw.x + reach < cx0 - 1 ||
        cw.x - reach > cx1 + 1 ||
        cw.z + reach < cz0 - 1 ||
        cw.z - reach > cz1 + 1
      )
        return;
      const wPx = wTiles * PX;
      const dPx = dTiles * PX;
      const stride = 14;
      const barW = 8;
      const count = Math.max(2, Math.floor((wPx - 8) / stride));
      const span = (count - 1) * stride + barW;
      const xStart = -span * 0.5;
      g.save();
      g.translate(cw.x * PX, cw.z * PX);
      g.rotate(cw.angle);
      g.fillStyle = 'rgba(24,18,44,0.34)';
      for (let i = 0; i < count; i++) {
        g.fillRect(xStart + i * stride - 1, -dPx * 0.5 - 1, barW + 2, dPx + 2);
      }
      g.fillStyle = 'rgba(244,240,228,0.88)';
      for (let i = 0; i < count; i++) {
        g.fillRect(xStart + i * stride, -dPx * 0.5, barW, dPx);
      }
      g.restore();
    };

    // Smooth Dual-Grid macro-road layers (5 C1-continuous tile shapes, 0 width adapters).
    // Contour at pad = 0 sits flush on the macro-cell edge (sidewalk); pad = -sidewalkMargin insets to smooth asphalt!
    const lvDuals = dualByLv[lv];
    const appendDualSubpath = (x: number, z: number, sz: number, mask: number, pad: number) => {
      if (mask === 0) return;
      const ra = Math.max(1, Math.min(sz - 1, sz * 0.5 + pad));
      const rb = Math.max(1, Math.min(sz - 1, sz * 0.5 - pad));
      if (mask === 15) {
        g.rect(x, z, sz, sz);
        return;
      }
      if (mask === 1) {
        g.moveTo(x, z);
        g.arc(x, z, ra, 0, Math.PI * 0.5);
        g.closePath();
        return;
      }
      if (mask === 2) {
        g.moveTo(x + sz, z);
        g.arc(x + sz, z, ra, Math.PI * 0.5, Math.PI);
        g.closePath();
        return;
      }
      if (mask === 4) {
        g.moveTo(x + sz, z + sz);
        g.arc(x + sz, z + sz, ra, Math.PI, Math.PI * 1.5);
        g.closePath();
        return;
      }
      if (mask === 8) {
        g.moveTo(x, z + sz);
        g.arc(x, z + sz, ra, Math.PI * 1.5, Math.PI * 2);
        g.closePath();
        return;
      }
      if (mask === 3) {
        g.rect(x, z, sz, ra);
        return;
      }
      if (mask === 6) {
        g.rect(x + sz - ra, z, ra, sz);
        return;
      }
      if (mask === 12) {
        g.rect(x, z + sz - ra, sz, ra);
        return;
      }
      if (mask === 9) {
        g.rect(x, z, ra, sz);
        return;
      }
      if (mask === 5) {
        g.moveTo(x, z);
        g.arc(x, z, ra, 0, Math.PI * 0.5);
        g.closePath();
        g.moveTo(x + sz, z + sz);
        g.arc(x + sz, z + sz, ra, Math.PI, Math.PI * 1.5);
        g.closePath();
        return;
      }
      if (mask === 10) {
        g.moveTo(x + sz, z);
        g.arc(x + sz, z, ra, Math.PI * 0.5, Math.PI);
        g.closePath();
        g.moveTo(x, z + sz);
        g.arc(x, z + sz, ra, Math.PI * 1.5, Math.PI * 2);
        g.closePath();
        return;
      }
      if (mask === 14) {
        g.moveTo(x + rb, z);
        g.lineTo(x + sz, z);
        g.lineTo(x + sz, z + sz);
        g.lineTo(x, z + sz);
        g.lineTo(x, z + rb);
        g.arc(x, z, rb, Math.PI * 0.5, 0, true);
        g.closePath();
      } else if (mask === 13) {
        g.moveTo(x, z);
        g.lineTo(x + sz - rb, z);
        g.arc(x + sz, z, rb, Math.PI, Math.PI * 0.5, true);
        g.lineTo(x + sz, z + sz);
        g.lineTo(x, z + sz);
        g.closePath();
      } else if (mask === 11) {
        g.moveTo(x, z);
        g.lineTo(x + sz, z);
        g.lineTo(x + sz, z + sz - rb);
        g.arc(x + sz, z + sz, rb, Math.PI * 1.5, Math.PI, true);
        g.lineTo(x, z + sz);
        g.closePath();
      } else if (mask === 7) {
        g.moveTo(x, z);
        g.lineTo(x + sz, z);
        g.lineTo(x + sz, z + sz);
        g.lineTo(x + rb, z + sz);
        g.arc(x, z + sz, rb, 0, Math.PI * 1.5, true);
        g.closePath();
      }
    };
    const dualClipData: {
      dr: DualRoadLayer;
      tiles: [number, number, number][];
      sz: number;
      swPad: number;
      dc0: number;
      dc1: number;
      dr0: number;
      dr1: number;
    }[] = [];
    if (lvDuals.length) {
      const fillDual = (
        x: number,
        z: number,
        sz: number,
        mask: number,
        pad: number,
        col: string,
      ) => {
        if (mask === 0) return;
        g.fillStyle = col;
        g.beginPath();
        appendDualSubpath(x, z, sz, mask, pad);
        g.fill();
      };

      const strokeDual = (
        x: number,
        z: number,
        sz: number,
        mask: number,
        pad: number,
        col: string,
        lw: number,
      ) => {
        if (mask === 0 || mask === 15) return;
        const ra = Math.max(1, Math.min(sz - 1, sz * 0.5 + pad));
        const rb = Math.max(1, Math.min(sz - 1, sz * 0.5 - pad));
        g.strokeStyle = col;
        g.lineWidth = lw;
        g.beginPath();
        if (mask === 1) g.arc(x, z, ra, 0, Math.PI * 0.5);
        else if (mask === 2) g.arc(x + sz, z, ra, Math.PI * 0.5, Math.PI);
        else if (mask === 4) g.arc(x + sz, z + sz, ra, Math.PI, Math.PI * 1.5);
        else if (mask === 8) g.arc(x, z + sz, ra, Math.PI * 1.5, Math.PI * 2);
        else if (mask === 3) {
          g.moveTo(x, z + ra);
          g.lineTo(x + sz, z + ra);
        } else if (mask === 6) {
          g.moveTo(x + sz - ra, z);
          g.lineTo(x + sz - ra, z + sz);
        } else if (mask === 12) {
          g.moveTo(x, z + sz - ra);
          g.lineTo(x + sz, z + sz - ra);
        } else if (mask === 9) {
          g.moveTo(x + ra, z);
          g.lineTo(x + ra, z + sz);
        } else if (mask === 5) {
          g.arc(x, z, ra, 0, Math.PI * 0.5);
          g.moveTo(x + sz, z + sz - ra);
          g.arc(x + sz, z + sz, ra, Math.PI, Math.PI * 1.5);
        } else if (mask === 10) {
          g.arc(x + sz, z, ra, Math.PI * 0.5, Math.PI);
          g.moveTo(x, z + sz - ra);
          g.arc(x, z + sz, ra, Math.PI * 1.5, Math.PI * 2);
        } else if (mask === 14) g.arc(x, z, rb, 0, Math.PI * 0.5);
        else if (mask === 13) g.arc(x + sz, z, rb, Math.PI * 0.5, Math.PI);
        else if (mask === 11) g.arc(x + sz, z + sz, rb, Math.PI, Math.PI * 1.5);
        else if (mask === 7) g.arc(x, z + sz, rb, Math.PI * 1.5, Math.PI * 2);
        g.stroke();
      };

      for (const dr of lvDuals) {
        const S = dr.cellSize;
        const sz = S * PX;
        const swPad = -Math.min(S * 0.35, Math.max(0.5, dr.sidewalkMargin)) * PX;
        const cellAt = (r: number, c: number) =>
          r >= 0 && r < dr.rows && c >= 0 && c < dr.cols && dr.cells[r * dr.cols + c] === 1 ? 1 : 0;
        const dc0 = Math.max(-1, Math.floor((cx0 - dr.ox) / S - 1.5));
        const dc1 = Math.min(dr.cols - 1, Math.ceil((cx1 - dr.ox) / S + 0.5));
        const dr0 = Math.max(-1, Math.floor((cz0 - dr.oz) / S - 1.5));
        const dr1 = Math.min(dr.rows - 1, Math.ceil((cz1 - dr.oz) / S + 0.5));
        if (dc0 > dc1 || dr0 > dr1) continue;

        g.save();
        g.lineCap = 'butt';
        g.lineJoin = 'round';
        g.setLineDash([]);
        clipRoadSurface();

        const tiles: [number, number, number][] = [];
        for (let r = dr0; r <= dr1; r++) {
          for (let c = dc0; c <= dc1; c++) {
            const mask =
              (cellAt(r, c) ? 1 : 0) |
              (cellAt(r, c + 1) ? 2 : 0) |
              (cellAt(r + 1, c + 1) ? 4 : 0) |
              (cellAt(r + 1, c) ? 8 : 0);
            if (!mask) continue;
            tiles.push([(dr.ox + (c + 0.5) * S) * PX, (dr.oz + (r + 0.5) * S) * PX, mask]);
          }
        }

        const swCol = css(floorBase(F.SIDEWALK));
        const curbCol = css(curbC(F.SIDEWALK));
        const asCol = css(floorBase(F.ASPHALT));
        // 1) Smooth Dual-Grid sidewalk band flush on macro-cell edge (pad = 0)
        for (const [x, z, mask] of tiles) fillDual(x, z, sz, mask, 0, swCol);
        for (const [x, z, mask] of tiles) strokeDual(x, z, sz, mask, 0, INKC + '0.32)', 2.2);
        // 2) Raised curb lip slightly outside asphalt edge
        for (const [x, z, mask] of tiles) fillDual(x, z, sz, mask, swPad + 5, curbCol);
        // 3) Smooth curved asphalt roadbed + optional surfaceTheme + dark curb ink outline
        for (const [x, z, mask] of tiles) fillDual(x, z, sz, mask, swPad, asCol);
        if (dr.surfaceTheme && tiles.length) {
          g.save();
          g.beginPath();
          for (const [x, z, mask] of tiles) appendDualSubpath(x, z, sz, mask, swPad);
          g.clip();
          const tx0 = Math.max(0, cx0 - 1, dr.ox);
          const tx1 = Math.min(W - 1, cx1, dr.ox + dr.cols * S - 1);
          const tz0 = Math.max(0, cz0 - 1, dr.oz);
          const tz1 = Math.min(H - 1, cz1, dr.oz + dr.rows * S - 1);
          for (let tz = tz0; tz <= tz1; tz++) {
            for (let tx = tx0; tx <= tx1; tx++) {
              paintSurfaceThemeTile(tx, tz, dr.surfaceTheme);
            }
          }
          // Embedded flush twin steel tram rails along curved + straight Dual-Grid tracks
          if (dr.surfaceTheme === 'tram_avenue') {
            const halfSz = sz * 0.5;
            for (let r = Math.max(0, dr0); r <= Math.min(dr.rows - 1, dr1 + 1); r++) {
              for (let c = Math.max(0, dc0); c <= Math.min(dr.cols - 1, dc1 + 1); c++) {
                if (!cellAt(r, c)) continue;
                const cx = (dr.ox + (c + 0.5) * S) * PX;
                const cz = (dr.oz + (r + 0.5) * S) * PX;
                const n = cellAt(r - 1, c);
                const s = cellAt(r + 1, c);
                const wN = cellAt(r, c - 1);
                const eN = cellAt(r, c + 1);
                const deg = n + s + wN + eN;
                // Skip interior cells of 2x2 avenues (handled as twin double-tracks below)
                const in2x2 =
                  (cellAt(r - 1, c) && cellAt(r, c - 1) && cellAt(r - 1, c - 1)) ||
                  (cellAt(r - 1, c) && cellAt(r, c + 1) && cellAt(r - 1, c + 1)) ||
                  (cellAt(r + 1, c) && cellAt(r, c - 1) && cellAt(r + 1, c - 1)) ||
                  (cellAt(r + 1, c) && cellAt(r, c + 1) && cellAt(r + 1, c + 1));
                if (in2x2) continue;
                if (deg === 2 && n && s) {
                  strokeTramTrack((off) => {
                    g.beginPath();
                    g.moveTo(cx + off, cz - halfSz);
                    g.lineTo(cx + off, cz + halfSz);
                  });
                } else if (deg === 2 && eN && wN) {
                  strokeTramTrack((off) => {
                    g.beginPath();
                    g.moveTo(cx - halfSz, cz + off);
                    g.lineTo(cx + halfSz, cz + off);
                  });
                } else if (deg === 2 && n && eN) {
                  strokeTramTrack((off) => {
                    g.beginPath();
                    g.arc(cx + halfSz, cz - halfSz, halfSz + off, Math.PI * 0.5, Math.PI);
                  });
                } else if (deg === 2 && eN && s) {
                  strokeTramTrack((off) => {
                    g.beginPath();
                    g.arc(cx + halfSz, cz + halfSz, halfSz + off, Math.PI, Math.PI * 1.5);
                  });
                } else if (deg === 2 && s && wN) {
                  strokeTramTrack((off) => {
                    g.beginPath();
                    g.arc(cx - halfSz, cz + halfSz, halfSz + off, Math.PI * 1.5, Math.PI * 2);
                  });
                } else if (deg === 2 && wN && n) {
                  strokeTramTrack((off) => {
                    g.beginPath();
                    g.arc(cx - halfSz, cz - halfSz, halfSz + off, 0, Math.PI * 0.5);
                  });
                } else if (deg >= 3) {
                  if (n && s) {
                    strokeTramTrack((off) => {
                      g.beginPath();
                      g.moveTo(cx + off, cz - halfSz);
                      g.lineTo(cx + off, cz + halfSz);
                    });
                  }
                  if (eN && wN) {
                    strokeTramTrack((off) => {
                      g.beginPath();
                      g.moveTo(cx - halfSz, cz + off);
                      g.lineTo(cx + halfSz, cz + off);
                    });
                  }
                  if (n && eN && (!s || !wN)) {
                    strokeTramTrack((off) => {
                      g.beginPath();
                      g.arc(cx + halfSz, cz - halfSz, halfSz + off, Math.PI * 0.5, Math.PI);
                    });
                  }
                  if (s && wN && (!n || !eN)) {
                    strokeTramTrack((off) => {
                      g.beginPath();
                      g.arc(cx - halfSz, cz + halfSz, halfSz + off, Math.PI * 1.5, Math.PI * 2);
                    });
                  }
                }
              }
            }
            // Double-track tram lines on 2-cell avenues
            const aveOff = 1.5 * PX;
            for (let r = Math.max(0, dr0); r <= Math.min(dr.rows - 2, dr1); r++) {
              for (let c = Math.max(0, dc0); c <= Math.min(dr.cols - 2, dc1); c++) {
                if (cellAt(r, c) && cellAt(r, c + 1) && cellAt(r + 1, c) && cellAt(r + 1, c + 1)) {
                  const hAve =
                    !cellAt(r - 1, c) &&
                    !cellAt(r - 1, c + 1) &&
                    !cellAt(r + 2, c) &&
                    !cellAt(r + 2, c + 1);
                  const vAve =
                    !cellAt(r, c - 1) &&
                    !cellAt(r + 1, c - 1) &&
                    !cellAt(r, c + 2) &&
                    !cellAt(r + 1, c + 2);
                  const x0 = (dr.ox + (c + 0.5) * S) * PX;
                  const z0 = (dr.oz + (r + 0.5) * S) * PX;
                  if (hAve && !vAve) {
                    for (const track of [-aveOff, aveOff]) {
                      strokeTramTrack((off) => {
                        g.beginPath();
                        g.moveTo(x0, z0 + sz * 0.5 + track + off);
                        g.lineTo(x0 + sz, z0 + sz * 0.5 + track + off);
                      });
                    }
                  } else if (vAve && !hAve) {
                    for (const track of [-aveOff, aveOff]) {
                      strokeTramTrack((off) => {
                        g.beginPath();
                        g.moveTo(x0 + sz * 0.5 + track + off, z0);
                        g.lineTo(x0 + sz * 0.5 + track + off, z0 + sz);
                      });
                    }
                  }
                }
              }
            }
          }
          g.restore();
        }
        for (const [x, z, mask] of tiles) strokeDual(x, z, sz, mask, swPad, INKC + '0.76)', 3.2);
        // 4) Crisp white shoulder line inset from curb (softened on cobble/quay/flagstone themes)
        if (dr.surfaceTheme !== 'canal_quay' && dr.surfaceTheme !== 'market_flagstone') {
          const shCol =
            dr.surfaceTheme === 'wet_cobble' ? 'rgba(232,228,220,0.34)' : 'rgba(244,240,228,0.62)';
          for (const [x, z, mask] of tiles) strokeDual(x, z, sz, mask, swPad - 6, shCol, 2);
        }
        // 5) Subtle dashed centerline along 1-cell corridors & double-yellow along 2-cell avenues
        // (Skip dashed centerline on tram_avenue / wet_cobble / canal_quay / market_flagstone where paving/rails lead the eye.)
        if (!dr.surfaceTheme) {
          g.setLineDash([PX * 0.75, PX * 0.75]);
          g.strokeStyle = 'rgba(244,240,228,0.68)';
          g.lineWidth = 2;
          for (let r = Math.max(0, dr0); r <= Math.min(dr.rows - 1, dr1 + 1); r++) {
            for (let c = Math.max(0, dc0); c <= Math.min(dr.cols - 1, dc1 + 1); c++) {
              if (!cellAt(r, c)) continue;
              const cx = (dr.ox + (c + 0.5) * S) * PX;
              const cz = (dr.oz + (r + 0.5) * S) * PX;
              const n = cellAt(r - 1, c),
                s = cellAt(r + 1, c),
                wN = cellAt(r, c - 1),
                eN = cellAt(r, c + 1);
              if (eN && !n && !s && !cellAt(r - 1, c + 1) && !cellAt(r + 1, c + 1)) {
                g.beginPath();
                g.moveTo(cx, cz);
                g.lineTo(cx + sz, cz);
                g.stroke();
              }
              if (s && !wN && !eN && !cellAt(r + 1, c - 1) && !cellAt(r + 1, c + 1)) {
                g.beginPath();
                g.moveTo(cx, cz);
                g.lineTo(cx, cz + sz);
                g.stroke();
              }
            }
          }
          g.setLineDash([]);
          g.strokeStyle = 'rgba(244,201,93,0.85)';
          g.lineWidth = 2.2;
          const isHAve = (rr: number, cc: number): boolean =>
            Boolean(
              rr >= 0 &&
              cc >= 0 &&
              rr <= dr.rows - 2 &&
              cc <= dr.cols - 2 &&
              cellAt(rr, cc) &&
              cellAt(rr, cc + 1) &&
              cellAt(rr + 1, cc) &&
              cellAt(rr + 1, cc + 1) &&
              !cellAt(rr - 1, cc) &&
              !cellAt(rr - 1, cc + 1) &&
              !cellAt(rr + 2, cc) &&
              !cellAt(rr + 2, cc + 1),
            );
          const isVAve = (rr: number, cc: number): boolean =>
            Boolean(
              rr >= 0 &&
              cc >= 0 &&
              rr <= dr.rows - 2 &&
              cc <= dr.cols - 2 &&
              cellAt(rr, cc) &&
              cellAt(rr, cc + 1) &&
              cellAt(rr + 1, cc) &&
              cellAt(rr + 1, cc + 1) &&
              !cellAt(rr, cc - 1) &&
              !cellAt(rr + 1, cc - 1) &&
              !cellAt(rr, cc + 2) &&
              !cellAt(rr + 1, cc + 2),
            );
          for (let r = Math.max(0, dr0); r <= Math.min(dr.rows - 2, dr1); r++) {
            for (let c = Math.max(0, dc0); c <= Math.min(dr.cols - 2, dc1); c++) {
              const hAve = isHAve(r, c);
              const vAve = isVAve(r, c);
              if (!hAve && !vAve) continue;
              // Skip Dual-Grid double-yellow lines where a perpendicular underpass tunnel mouth enters (`a2_54`)
              const dTx = Math.round(dr.ox + (c + 1) * S),
                dTz = Math.round(dr.oz + (r + 1) * S);
              let dgUnderpass = false;
              for (let dz2 = -2; dz2 <= 2 && !dgUnderpass; dz2++)
                for (let dx2 = -2; dx2 <= 2 && !dgUnderpass; dx2++) {
                  const nx = dTx + dx2,
                    nz = dTz + dz2;
                  if (nx >= 0 && nz >= 0 && nx < W && nz < H) {
                    if (AREA_STYLES[area[o + nz * W + nx]].name === 'underpass') dgUnderpass = true;
                  }
                }
              if (dgUnderpass) continue;
              const x0 = (dr.ox + (c + 0.5) * S) * PX;
              const z0 = (dr.oz + (r + 0.5) * S) * PX;
              if (hAve && !vAve) {
                const contL = isHAve(r, c - 1);
                const contR = isHAve(r, c + 1);
                if (!contL && !contR) continue; // suppress isolated 1-cell floating stubs in S-bend transitions!
                g.beginPath();
                g.moveTo(x0, z0 + sz * 0.5 - 3);
                g.lineTo(x0 + sz, z0 + sz * 0.5 - 3);
                g.moveTo(x0, z0 + sz * 0.5 + 3);
                g.lineTo(x0 + sz, z0 + sz * 0.5 + 3);
                g.stroke();
              } else if (vAve && !hAve) {
                const contN = isVAve(r - 1, c);
                const contS = isVAve(r + 1, c);
                // Connect smoothly across 1-cell diagonal S-bend jogs (e.g. Marshmallow Ave!)
                const jogS = !contS
                  ? isVAve(r + 2, c + 1)
                    ? 1
                    : isVAve(r + 2, c - 1)
                      ? -1
                      : 0
                  : 0;
                const jogN = !contN
                  ? isVAve(r - 2, c + 1)
                    ? 1
                    : isVAve(r - 2, c - 1)
                      ? -1
                      : 0
                  : 0;
                if (!contN && !contS && !jogS && !jogN) continue;
                g.beginPath();
                g.moveTo(x0 + sz * 0.5 - 3, z0);
                g.lineTo(x0 + sz * 0.5 - 3, z0 + sz);
                g.moveTo(x0 + sz * 0.5 + 3, z0);
                g.lineTo(x0 + sz * 0.5 + 3, z0 + sz);
                if (jogS !== 0) {
                  const nx0 = x0 + jogS * sz;
                  g.moveTo(x0 + sz * 0.5 - 3, z0 + sz);
                  g.lineTo(nx0 + sz * 0.5 - 3, z0 + sz * 2);
                  g.moveTo(x0 + sz * 0.5 + 3, z0 + sz);
                  g.lineTo(nx0 + sz * 0.5 + 3, z0 + sz * 2);
                }
                g.stroke();
              }
            }
          }
        }
        g.restore();
        if (dr.autoCrosswalks || (dr.crosswalks && dr.crosswalks.length)) {
          dualClipData.push({ dr, tiles, sz, swPad, dc0, dc1, dr0, dr1 });
        }
        yield;
      }
    }
    // Declarative ground surface themes (`ChapterDef.surfaceZones`: wet_cobble, tram_avenue, canal_quay, market_flagstone).
    const lvSurfaceZones = surfaceZonesByLv[lv];
    if (lvSurfaceZones.length) {
      for (const zone of lvSurfaceZones) {
        if (zone.x1 < cx0 - 1 || zone.x0 > cx1 + 1 || zone.z1 < cz0 - 1 || zone.z0 > cz1 + 1)
          continue;
        const zx0 = Math.max(0, zone.x0, cx0 - 1);
        const zx1 = Math.min(W - 1, zone.x1, cx1);
        const zz0 = Math.max(0, zone.z0, cz0 - 1);
        const zz1 = Math.min(H - 1, zone.z1, cz1);
        if (zx0 > zx1 || zz0 > zz1) continue;
        const axis: 'x' | 'z' = zone.axis ?? (zone.z1 - zone.z0 >= zone.x1 - zone.x0 ? 'z' : 'x');
        const canPaintZoneTile = (tx: number, tz: number) => {
          const f = floorOf(tx, tz);
          if (f === F.WATER || f === F.GRASS || isIndoor(f)) return false;
          // Preserve raised F.SIDEWALK fountain/plaza islands inside circular wet_cobble roundabouts
          if (zone.round && zone.theme === 'wet_cobble' && f === F.SIDEWALK) return false;
          if (f === F.NONE && bevelAt(tx, tz, lv) === 0) return false;
          return true;
        };
        g.save();
        // Clip to walkable outdoor non-grass floor tiles inside the chunk overlap
        let hasExcluded = false;
        for (let tz = zz0; tz <= zz1 && !hasExcluded; tz++) {
          for (let tx = zx0; tx <= zx1; tx++) {
            if (!canPaintZoneTile(tx, tz)) {
              hasExcluded = true;
              break;
            }
          }
        }
        if (hasExcluded) {
          g.beginPath();
          for (let tz = zz0; tz <= zz1; tz++) {
            let tx = zx0;
            while (tx <= zx1) {
              while (tx <= zx1 && !canPaintZoneTile(tx, tz)) tx++;
              if (tx > zx1) break;
              const start = tx;
              while (tx <= zx1 && canPaintZoneTile(tx, tz)) tx++;
              g.rect(start * PX, tz * PX, (tx - start) * PX, PX);
            }
          }
          g.clip();
        }
        // Optional circular footprint inscribed in the rect (e.g. Marshmallow Circle cobblestone roundabout)
        const rcx = (zone.x0 + zone.x1 + 1) * 0.5 * PX;
        const rcz = (zone.z0 + zone.z1 + 1) * 0.5 * PX;
        const rrx = (zone.x1 - zone.x0 + 1) * 0.5 * PX;
        const rrz = (zone.z1 - zone.z0 + 1) * 0.5 * PX;
        if (zone.round) {
          g.beginPath();
          g.ellipse(rcx, rcz, rrx, rrz, 0, 0, Math.PI * 2);
          g.clip();
        }
        for (let tz = zz0; tz <= zz1; tz++) {
          for (let tx = zx0; tx <= zx1; tx++) {
            if (!canPaintZoneTile(tx, tz)) continue;
            paintSurfaceThemeTile(tx, tz, zone.theme, zone.color, axis);
          }
        }
        // Continuous embedded twin steel tram rails along 'tram_avenue' zones
        if (zone.theme === 'tram_avenue') {
          const spanW = axis === 'z' ? zone.x1 - zone.x0 + 1 : zone.z1 - zone.z0 + 1;
          const trackOffsets = spanW >= 7 ? [-1.6 * PX, 1.6 * PX] : [0];
          const midX = (zone.x0 + zone.x1 + 1) * 0.5 * PX;
          const midZ = (zone.z0 + zone.z1 + 1) * 0.5 * PX;
          const xMin = zone.x0 * PX;
          const xMax = (zone.x1 + 1) * PX;
          const zMin = zone.z0 * PX;
          const zMax = (zone.z1 + 1) * PX;
          for (const tOff of trackOffsets) {
            if (axis === 'z') {
              strokeTramTrack((off) => {
                g.beginPath();
                g.moveTo(midX + tOff + off, zMin);
                g.lineTo(midX + tOff + off, zMax);
              });
            } else {
              strokeTramTrack((off) => {
                g.beginPath();
                g.moveTo(xMin, midZ + tOff + off);
                g.lineTo(xMax, midZ + tOff + off);
              });
            }
          }
        }
        // Dressed granite perimeter header ring on circular cobblestone plazas / roundabouts
        if (zone.round && rrx > 12 && rrz > 12) {
          g.strokeStyle = css(mul(rgb(zone.color ?? 0x62607d), 1.32));
          g.lineWidth = 6;
          g.beginPath();
          g.ellipse(rcx, rcz, rrx - 3, rrz - 3, 0, 0, Math.PI * 2);
          g.stroke();
          g.strokeStyle = INKC + '0.58)';
          g.lineWidth = 2;
          g.beginPath();
          g.ellipse(rcx, rcz, rrx - 6, rrz - 6, 0, 0, Math.PI * 2);
          g.stroke();
          g.beginPath();
          g.ellipse(rcx, rcz, rrx - 0.5, rrz - 0.5, 0, 0, Math.PI * 2);
          g.stroke();
        }
        g.restore();
        yield;
      }
    }
    // Dual-Grid crosswalk zebras (explicit angled/curved `dr.crosswalks` + `dr.autoCrosswalks` at junction throats),
    // painted AFTER surfaceZones so crisp zebra bars always sit cleanly atop wet cobble or tram avenues.
    if (dualClipData.length) {
      for (const { dr, tiles, sz, swPad, dc0, dc1, dr0, dr1 } of dualClipData) {
        if (!tiles.length) continue;
        const S = dr.cellSize;
        const cellAt = (r: number, c: number) =>
          r >= 0 && r < dr.rows && c >= 0 && c < dr.cols && dr.cells[r * dr.cols + c] === 1 ? 1 : 0;
        g.save();
        clipRoadSurface();
        g.beginPath();
        for (const [x, z, mask] of tiles) appendDualSubpath(x, z, sz, mask, swPad);
        g.clip();
        if (dr.autoCrosswalks) {
          const cwWidth = Math.max(2.5, S - dr.sidewalkMargin * 2 + 0.6);
          for (let r = Math.max(0, dr0 - 1); r <= Math.min(dr.rows - 1, dr1 + 1); r++) {
            for (let c = Math.max(0, dc0 - 1); c <= Math.min(dr.cols - 1, dc1 + 1); c++) {
              if (!cellAt(r, c)) continue;
              const n = cellAt(r - 1, c);
              const s = cellAt(r + 1, c);
              const wN = cellAt(r, c - 1);
              const eN = cellAt(r, c + 1);
              const cx = dr.ox + (c + 0.5) * S;
              const cz = dr.oz + (r + 0.5) * S;
              // N-S 1-cell stem entering a junction/avenue to the North or South
              if (!wN && !eN) {
                if (n && (cellAt(r - 1, c - 1) || cellAt(r - 1, c + 1))) {
                  drawDualCrosswalk({
                    x: cx,
                    z: cz - S * 0.28,
                    angle: 0,
                    width: cwWidth,
                    depth: 1.35,
                  });
                }
                if (s && (cellAt(r + 1, c - 1) || cellAt(r + 1, c + 1))) {
                  drawDualCrosswalk({
                    x: cx,
                    z: cz + S * 0.28,
                    angle: 0,
                    width: cwWidth,
                    depth: 1.35,
                  });
                }
              }
              // E-W 1-cell stem entering a junction/avenue to the West or East
              if (!n && !s) {
                if (wN && (cellAt(r - 1, c - 1) || cellAt(r + 1, c - 1))) {
                  drawDualCrosswalk({
                    x: cx - S * 0.28,
                    z: cz,
                    angle: Math.PI * 0.5,
                    width: cwWidth,
                    depth: 1.35,
                  });
                }
                if (eN && (cellAt(r - 1, c + 1) || cellAt(r + 1, c + 1))) {
                  drawDualCrosswalk({
                    x: cx + S * 0.28,
                    z: cz,
                    angle: Math.PI * 0.5,
                    width: cwWidth,
                    depth: 1.35,
                  });
                }
              }
            }
          }
        }
        if (dr.crosswalks) {
          for (const cw of dr.crosswalks) drawDualCrosswalk(cw);
        }
        g.restore();
      }
    }
    // Parking garage markings (st.parking): driven by actual parked-car rows so bays align 100% with cars,
    // empty stalls fill the rest of each bay row, drive aisles get yellow centre dashes, and pillars stay clear.
    // Skip tiles already covered by explicit `parking_bay` roadMarkings (shared/roads.ts buildParkingDeck) so lines never double-draw.
    {
      const explicitBayCells = new Set<number>();
      for (const m of def.roadMarkings ?? []) {
        if (m.lv !== lv || m.kind !== 'parking_bay') continue;
        for (let mz = m.z0; mz <= m.z1; mz++)
          for (let mx = m.x0; mx <= m.x1; mx++) explicitBayCells.add(mz * W + mx);
      }
      const garageCars =
        explicitBayCells.size > 0
          ? []
          : def.props.filter((p) => {
              if ((p.lv ?? 0) !== lv || (p.type !== 'car' && p.type !== 'van')) return false;
              const mx = Math.min(W - 1, Math.max(0, p.x));
              const mz = Math.min(H - 1, Math.max(0, p.z));
              if (explicitBayCells.has(mz * W + mx)) return false;
              return Boolean(AREA_STYLES[area[o + mz * W + mx]].parking);
            });
      if (garageCars.length) {
        const pillarCells = new Set<number>();
        const pillarRows = new Set<number>();
        for (const p of def.props) {
          if ((p.lv ?? 0) !== lv || p.type !== 'pillar') continue;
          for (let pz = p.z; pz < p.z + p.d; pz++) {
            pillarRows.add(pz);
            for (let px = p.x; px < p.x + p.w; px++) pillarCells.add(pz * W + px);
          }
        }
        const isGarageFloor = (tx: number, tz: number) =>
          tx >= 0 &&
          tz >= 0 &&
          tx < W &&
          tz < H &&
          floorOf(tx, tz) !== F.NONE &&
          !def.ramp[o + tz * W + tx] &&
          Boolean(AREA_STYLES[area[o + tz * W + tx]].parking);
        const nearPillar = (tx: number, tz: number) => {
          for (let dz = -1; dz <= 1; dz++)
            for (let dx = -1; dx <= 1; dx++)
              if (pillarCells.has((tz + dz) * W + (tx + dx))) return true;
          return false;
        };

        // 1. Identify N-S parking bay rows from parked cars (d >= w)
        const bayRows = new Map<string, { z0: number; z1: number; cars: typeof garageCars }>();
        const bayZ = new Set<number>();
        for (const p of garageCars) {
          if (p.d < p.w) continue;
          const key = `${p.z}:${p.z + p.d - 1}`;
          let row = bayRows.get(key);
          if (!row) {
            row = { z0: p.z, z1: p.z + p.d - 1, cars: [] };
            bayRows.set(key, row);
          }
          row.cars.push(p);
          for (let rz = p.z; rz < p.z + p.d; rz++) bayZ.add(rz);
        }

        const PAD = 5; // ~0.3 m door-opening clearance on each side of a 2 m car tile
        g.fillStyle = 'rgba(244,240,228,0.8)';
        for (const row of bayRows.values()) {
          if (row.z1 < cz0 - 1 || row.z0 > cz1 + 1) continue;
          const bz0 = row.z0 * PX;
          const bz1 = (row.z1 + 1) * PX;
          const bh = bz1 - bz0;
          // Track which x tiles are covered by a car stall so empty stalls don't collide with them
          const usedX = new Set<number>();
          for (const p of row.cars) {
            for (let tx = p.x; tx < p.x + p.w; tx++) usedX.add(tx);
            if (p.x + p.w < cx0 - 1 || p.x > cx1 + 1) continue;
            const bx0 = p.x * PX - PAD;
            const bx1 = (p.x + p.w) * PX + PAD;
            // Left & right stall lines with generous clearance around the car
            g.fillRect(bx0, bz0 + 2, 2, bh - 4);
            g.fillRect(bx1 - 2, bz0 + 2, 2, bh - 4);
            // Back wheel-stop line on the wall side (within 2 tiles of wall), leaving the drive-aisle side open
            const wallN =
              !isGarageFloor(p.x, row.z0 - 1) ||
              !isGarageFloor(p.x, row.z0 - 2) ||
              pillarRows.has(row.z0 - 1);
            const wallS =
              !isGarageFloor(p.x, row.z1 + 1) ||
              !isGarageFloor(p.x, row.z1 + 2) ||
              pillarRows.has(row.z1 + 1);
            if (wallN) g.fillRect(bx0, bz0 + 2, bx1 - bx0, 2);
            else if (wallS) g.fillRect(bx0, bz1 - 4, bx1 - bx0, 2);
            else g.fillRect(bx0, bz0 + 2, bx1 - bx0, 2);
          }
          // Fill empty bays in the same row (skipping cars and pillars)
          for (let tx = Math.max(0, cx0 - 1); tx <= Math.min(W - 1, cx1 + 1); tx += 2) {
            if (usedX.has(tx) || usedX.has(tx - 1) || usedX.has(tx + 1)) continue;
            if (
              !isGarageFloor(tx, row.z0) ||
              !isGarageFloor(tx, row.z1) ||
              nearPillar(tx, row.z0) ||
              nearPillar(tx, row.z1)
            )
              continue;
            const bx0 = tx * PX - PAD;
            const bx1 = (tx + 1) * PX + PAD;
            g.fillRect(bx0, bz0 + 2, 2, bh - 4);
            g.fillRect(bx1 - 2, bz0 + 2, 2, bh - 4);
            const wallN =
              !isGarageFloor(tx, row.z0 - 1) ||
              !isGarageFloor(tx, row.z0 - 2) ||
              pillarRows.has(row.z0 - 1);
            const wallS =
              !isGarageFloor(tx, row.z1 + 1) ||
              !isGarageFloor(tx, row.z1 + 2) ||
              pillarRows.has(row.z1 + 1);
            if (wallN) g.fillRect(bx0, bz0 + 2, bx1 - bx0, 2);
            else if (wallS) g.fillRect(bx0, bz1 - 4, bx1 - bx0, 2);
            else g.fillRect(bx0, bz0 + 2, bx1 - bx0, 2);
          }
        }

        // 2. Drive-aisle amber centre dashes on open lanes between parking rows (never on bay/pillar rows)
        g.fillStyle = 'rgba(244,201,93,0.75)';
        for (let z = Math.max(0, cz0); z <= Math.min(H - 1, cz1); z++) {
          if (bayZ.has(z) || pillarRows.has(z)) continue;
          // Draw centre dash on the middle row of a multi-tile open aisle
          const openN = !bayZ.has(z - 1) && !pillarRows.has(z - 1) && isGarageFloor(cx0 + 2, z - 1);
          const openS = !bayZ.has(z + 1) && !pillarRows.has(z + 1) && isGarageFloor(cx0 + 2, z + 1);
          if (!openN && !openS) continue;
          if (openN && !openS) continue; // pick the northernmost middle tile of a 2-3 tile lane so only 1 line draws per lane
          for (let x = Math.max(0, cx0); x <= Math.min(W - 1, cx1); x++) {
            if (x % 2 !== 0) continue;
            if (!isGarageFloor(x, z) || nearPillar(x, z)) continue;
            // Keep clear of cross-aisle walls/ramps
            if (!isGarageFloor(x - 1, z) || !isGarageFloor(x + 1, z)) continue;
            g.fillRect(x * PX + 4, z * PX + PX / 2 - 1, PX - 8, 3);
          }
        }
      }
    }
    // Explicit RoadMarking entries (shared/roads.ts): crosswalk zebra bars, stop bars, medians, lane arrows, parking bays.
    // Clip drawing to walkable non-water floor tiles so markings never bleed onto walls/air gaps.
    if (def.roadMarkings) {
      const hasWalkableTile = (tx: number, tz: number) => {
        const f = floorOf(tx, tz);
        return f !== F.NONE && f !== F.WATER;
      };
      for (const m of def.roadMarkings) {
        if (m.lv !== lv) continue;
        if (m.kind === 'lane_arrow') {
          if (m.x < cx0 - 1 || m.x > cx1 + 1 || m.z < cz0 - 1 || m.z > cz1 + 1) continue;
          if (!hasWalkableTile(m.x, m.z)) continue;
          const ax = (m.x + 0.5) * PX;
          const az = (m.z + 0.5) * PX;
          g.save();
          g.translate(ax, az);
          const ang =
            m.dir === '+x'
              ? Math.PI / 2
              : m.dir === '-x'
                ? -Math.PI / 2
                : m.dir === '+z'
                  ? Math.PI
                  : 0;
          g.rotate(ang);
          g.fillStyle = 'rgba(244,240,228,0.78)';
          g.fillRect(-2, -2, 4, 12);
          g.beginPath();
          g.moveTo(0, -11);
          g.lineTo(-7, -1);
          g.lineTo(7, -1);
          g.closePath();
          g.fill();
          g.restore();
          continue;
        }
        if (m.x1 < cx0 - 1 || m.x0 > cx1 + 1 || m.z1 < cz0 - 1 || m.z0 > cz1 + 1) continue;
        const rx0 = m.x0 * PX,
          rz0 = m.z0 * PX,
          rw = (m.x1 - m.x0 + 1) * PX,
          rh = (m.z1 - m.z0 + 1) * PX;
        if (m.kind === 'crosswalk') {
          g.fillStyle = 'rgba(244,240,228,0.85)';
          if (m.axis === 'z') {
            for (let tx = Math.max(m.x0, cx0 - 1); tx <= Math.min(m.x1, cx1 + 1); tx++) {
              if (!hasWalkableTile(tx, m.z0)) continue;
              const tx0 = tx * PX;
              for (let x = tx0 + 4; x < tx0 + PX - 4; x += 14) g.fillRect(x, rz0 + 4, 8, rh - 8);
            }
          } else {
            for (let tz = Math.max(m.z0, cz0 - 1); tz <= Math.min(m.z1, cz1 + 1); tz++) {
              if (!hasWalkableTile(m.x0, tz)) continue;
              const tz0 = tz * PX;
              for (let z = tz0 + 4; z < tz0 + PX - 4; z += 14) g.fillRect(rx0 + 4, z, rw - 8, 8);
            }
          }
        } else if (m.kind === 'stopbar') {
          g.fillStyle = 'rgba(244,240,228,0.88)';
          if (m.side === '-z' || m.side === '+z') {
            const sy = m.side === '-z' ? rz0 + 2 : rz0 + rh - 6;
            for (let tx = Math.max(m.x0, cx0 - 1); tx <= Math.min(m.x1, cx1 + 1); tx++) {
              if (!hasWalkableTile(tx, m.z0)) continue;
              g.fillRect(tx * PX + 2, sy, PX - 4, 4);
            }
          } else {
            const sx = m.side === '-x' ? rx0 + 2 : rx0 + rw - 6;
            for (let tz = Math.max(m.z0, cz0 - 1); tz <= Math.min(m.z1, cz1 + 1); tz++) {
              if (!hasWalkableTile(m.x0, tz)) continue;
              g.fillRect(sx, tz * PX + 2, 4, PX - 4);
            }
          }
        } else if (m.kind === 'median') {
          g.fillStyle = 'rgba(244,201,93,0.88)';
          const nearTunnelMouth = (tx: number, tz: number) => {
            for (let dz = -1; dz <= 1; dz++)
              for (let dx = -1; dx <= 1; dx++) {
                const nx = tx + dx,
                  nz = tz + dz;
                if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
                if (AREA_STYLES[area[o + nz * W + nx]].name === 'underpass') return true;
              }
            return false;
          };
          if (m.axis === 'z') {
            const cx = rx0 + rw / 2;
            for (let tz = Math.max(m.z0, cz0 - 1); tz <= Math.min(m.z1, cz1 + 1); tz++) {
              if (!hasWalkableTile(m.x0, tz) || nearTunnelMouth(m.x0, tz)) continue;
              g.fillRect(cx - 3, tz * PX, 2, PX);
              g.fillRect(cx + 1, tz * PX, 2, PX);
            }
          } else {
            const cz = rz0 + rh / 2;
            for (let tx = Math.max(m.x0, cx0 - 1); tx <= Math.min(m.x1, cx1 + 1); tx++) {
              if (!hasWalkableTile(tx, m.z0) || nearTunnelMouth(tx, m.z0)) continue;
              g.fillRect(tx * PX, cz - 3, PX, 2);
              g.fillRect(tx * PX, cz + 1, PX, 2);
            }
          }
        } else if (m.kind === 'parking_bay') {
          let bayBlocked = false;
          for (let bz = m.z0; bz <= m.z1 && !bayBlocked; bz++)
            for (let bx = m.x0; bx <= m.x1 && !bayBlocked; bx++)
              if (!hasWalkableTile(bx, bz) || def.ramp[o + bz * W + bx]) bayBlocked = true;
          if (bayBlocked) continue;
          g.fillStyle = 'rgba(244,240,228,0.82)';
          if (m.open !== '-x') g.fillRect(rx0 + 1, rz0 + 1, 2, rh - 2);
          if (m.open !== '+x') g.fillRect(rx0 + rw - 3, rz0 + 1, 2, rh - 2);
          if (m.open !== '-z') g.fillRect(rx0 + 1, rz0 + 1, rw - 2, 2);
          if (m.open !== '+z') g.fillRect(rx0 + 1, rz0 + rh - 3, rw - 2, 2);
        }
      }
    }
    // Baked contact shadow: two flat steps of darkening along walls (and water banks from the wet side).
    for (let z = cz0 - 1; z <= cz1; z++, yield)
      for (let x = cx0 - 1; x <= cx1; x++) {
        const f = floorOf(x, z);
        const bk = bevelAt(x, z, lv);
        const px = x * PX,
          pz = z * PX,
          a = Math.round(PX * 0.11),
          b = Math.round(PX * 0.27);
        if (f === F.NONE) {
          // 45° diagonal contact shadow inside the walkable cut-open triangle of a bevelled wall cell.
          if (bk > 0 && BEVEL_2D[bk]) {
            const bg = BEVEL_2D[bk]!;
            const ax = px + bg.a[0] * PX,
              az = pz + bg.a[1] * PX;
            const bx = px + bg.b[0] * PX,
              bz = pz + bg.b[1] * PX;
            g.save();
            g.beginPath();
            g.moveTo(px + bg.cut[0] * PX, pz + bg.cut[1] * PX);
            g.lineTo(ax, az);
            g.lineTo(bx, bz);
            g.closePath();
            g.clip();
            g.lineCap = 'square';
            for (const [w, alpha] of [
              [b * 2, 0.13],
              [a * 2, 0.17],
            ] as const) {
              g.strokeStyle = `rgba(20,12,44,${alpha})`;
              g.lineWidth = w;
              g.beginPath();
              g.moveTo(ax, az);
              g.lineTo(bx, bz);
              g.stroke();
            }
            g.restore();
          }
          continue;
        }
        if (f === F.WATER) continue;
        for (const [w, alpha] of [
          [b, 0.13],
          [a, 0.17],
        ] as const) {
          g.fillStyle = `rgba(20,12,44,${alpha})`;
          const l = wallish(x - 1, z, 0),
            rr = wallish(x + 1, z, 1),
            u = wallish(x, z - 1, 2),
            d = wallish(x, z + 1, 3);
          if (l) g.fillRect(px, pz, w, PX);
          if (rr) g.fillRect(px + PX - w, pz, w, PX);
          if (u) g.fillRect(px + (l ? w : 0), pz, PX - (l ? w : 0) - (rr ? w : 0), w);
          if (d) g.fillRect(px + (l ? w : 0), pz + PX - w, PX - (l ? w : 0) - (rr ? w : 0), w);
          // Outer corners: a wall touching only diagonally still leaves a small shadow.
          for (const [ox, oz] of [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ]) {
            if (!wallish(x + ox, z + oz) || wallish(x + ox, z) || wallish(x, z + oz)) continue;
            g.fillRect(ox < 0 ? px : px + PX - w, oz < 0 ? pz : pz + PX - w, w, w);
          }
        }
      }
    for (const p of def.props) {
      if ((p.lv ?? 0) !== lv) continue;
      if (p.x + p.w < cx0 - 1 || p.z + p.d < cz0 - 1 || p.x > cx1 + 1 || p.z > cz1 + 1) continue;
      const round = ROUND[p.type];
      for (const [grow, alpha] of [
        [0.16, 0.12],
        [0.05, 0.18],
      ] as const) {
        g.fillStyle = `rgba(20,12,44,${alpha})`;
        if (round !== undefined) {
          g.beginPath();
          g.ellipse(
            (p.x + p.w / 2) * PX,
            (p.z + p.d / 2) * PX,
            ((p.w / 2) * round + grow + 0.1) * PX,
            ((p.d / 2) * round + grow + 0.1) * PX,
            0,
            0,
            7,
          );
          g.fill();
        } else {
          const inset = p.type === 'bench' || p.type === 'desk' || p.type === 'bed' ? 0.12 : 0.02;
          g.fillRect(
            (p.x + inset - grow) * PX,
            (p.z + inset - grow) * PX,
            (p.w - inset * 2 + grow * 2) * PX,
            (p.d - inset * 2 + grow * 2) * PX,
          );
        }
      }
    }
    yield;
    // Decals: puddles, scattered paper, drain stains. Deterministic per tile.
    for (let z = cz0 - 1; z <= cz1; z++, yield)
      for (let x = cx0 - 1; x <= cx1; x++) {
        const f = floorOf(x, z);
        if (
          f === F.NONE ||
          f === F.WATER ||
          def.propCell[o + z * W + x] ||
          def.doorCell[o + z * W + x] >= 0 ||
          def.ramp[o + z * W + x]
        )
          continue;
        const r = hash2(x * 13 + 5, z * 17 + 3),
          q = hash2(x * 3 + 11, z * 5 + 29),
          px = x * PX,
          pz = z * PX;
        const outdoor = !isIndoor(f);
        if (
          outdoor &&
          (f === F.ASPHALT || f === F.CONCRETE || f === F.DIRT || f === F.SIDEWALK) &&
          r < (rainy ? 0.048 : 0.022) * (f === F.SIDEWALK ? 0.25 : 1)
        ) {
          // A dark glossy shallow rain puddle: damp dark-indigo rim, deep wet mirror core & crisp cool silver specular arc
          // (never tinted bright bubblegum pink by lavender sky tints!).
          const cx = px + PX * (0.35 + q * 0.3),
            cz = pz + PX * (0.35 + ((r * 4) % 0.3)),
            rx = PX * (0.24 + q * 0.18),
            rz = PX * (0.14 + q * 0.1),
            rot = q * 6;
          const blob = (k: number) => {
            g.beginPath();
            g.ellipse(cx, cz, rx * k, rz * k, rot, 0, 7);
            g.ellipse(cx + rx * 0.46, cz + rz * 0.42, rx * 0.52 * k, rz * 0.62 * k, rot + 1, 0, 7);
            g.fill();
          };
          const darkWet = mul(floorBase(f), 0.54);
          const coolRefl: V3 = [0.34, 0.42, 0.58];
          g.fillStyle = 'rgba(10,12,24,0.38)';
          blob(1.08);
          g.fillStyle = css(darkWet);
          blob(1);
          g.fillStyle = css(mix3(darkWet, coolRefl, 0.32));
          blob(0.68);
          g.fillStyle = css(mix3(darkWet, coolRefl, 0.54));
          g.beginPath();
          g.ellipse(cx - rx * 0.1, cz - rz * 0.1, rx * 0.32, rz * 0.26, rot, 0, 7);
          g.fill();
          g.strokeStyle = 'rgba(214,230,252,0.48)';
          g.lineWidth = 1;
          g.beginPath();
          g.ellipse(cx, cz, rx * 0.48, rz * 0.42, rot, 3.5, 4.6);
          g.stroke();
        } else if (f !== F.GRASS && f !== F.DIRT && q < (outdoor ? 0.024 : 0.018)) {
          // A single weathered crumpled newsprint sheet (never overlapping chevron V-shapes that read like floor arrows!).
          g.save();
          g.translate(
            px + PX * (0.28 + hash2(x + 7, z * 3) * 0.44),
            pz + PX * (0.28 + hash2(x * 3, z + 7) * 0.44),
          );
          g.rotate(r * 6);
          g.fillStyle = INKC + '0.42)';
          g.fillRect(-3, -3.5, 6, 7);
          g.fillStyle = r < 0.5 ? '#d4cec0' : '#c8c4b8';
          g.fillRect(-2.4, -2.9, 4.8, 5.8);
          g.fillStyle = INKC + '0.3)';
          g.fillRect(-1.4, -1.6, 2.8, 0.6);
          g.fillRect(-1.4, 0.2, 2.2, 0.6);
          g.restore();
        } else if (isIndoor(f) && f !== F.SAFE && r > 0.975) {
          g.fillStyle = INKC + '0.08)';
          g.beginPath();
          g.ellipse(px + PX / 2, pz + PX / 2, PX * 0.42, PX * 0.28, q * 6, 0, 7);
          g.fill(); // scuffed patch
        }
      }
    // Hazard stripes under every door that a step opens (a burst-room door is no way forward, and has none; nor has a
    // 'boss' door, which is no door but the Snorer's spilled load: world.ts).
    for (const d of def.doors)
      if ((d.lv ?? 0) === lv && d.kind !== 'side' && d.kind !== 'boss')
        for (let z = d.z0; z <= d.z1; z++)
          for (let x = d.x0; x <= d.x1; x++)
            for (let i = 0; i < 4; i++) {
              g.fillStyle = i % 2 ? '#1a1226' : '#ffd43b';
              g.fillRect(x * PX + (i * PX) / 4, z * PX, PX / 4, PX);
            }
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
      const bevelHasFloor = (x: number, z: number, lv: number): boolean => {
        const bk = bevelAt(x, z, lv);
        if (!bk) return false;
        const dx = bk === 1 || bk === 3 ? -1 : 1;
        const dz = bk === 1 || bk === 2 ? -1 : 1;
        return (
          ctx.floorOf(x + dx, z, lv) !== F.NONE ||
          ctx.floorOf(x, z + dz, lv) !== F.NONE ||
          ctx.floorOf(x + dx, z + dz, lv) !== F.NONE
        );
      };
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

  // ------------------------------------------------- curbs, banks, lane dashes
  // Runs of edge cells are merged into long boxes; each goes to the prop batch of its chunk.
  /** `y`: floor height of the storey the strip sits on. */
  let y = 0;
  const strip = (
    c: V3,
    xa: number,
    ya: number,
    za: number,
    xb: number,
    yb: number,
    zb: number,
    hull: boolean,
  ) => {
    const solid = newGeo();
    aabb(solid, c, xa, y + ya, za, xb, y + yb, zb);
    let h: Geo | undefined;
    if (hull) {
      h = newGeo();
      const t = 0.02;
      aabb(
        h,
        [1, 1, 1],
        Math.min(xa, xb) - t,
        y + (ya === 0 ? 0.015 : ya),
        Math.min(za, zb) - t,
        Math.max(xa, xb) + t,
        y + yb + t,
        Math.max(za, zb) + t,
        true,
      );
    }
    batchFor((xa + xb) / 2, (za + zb) / 2).raw(solid, h);
  };
  const CW = 0.2,
    CH = 0.11;
  const urbanCurbs = def.id === 'ch1';
  /** kind of edge between cell `a` (this side) and `b` (other side): 1 = sidewalk curb, 2 = water bank, 3 = urban grass planter curb */
  const edgeKind = (a: number, b: number) =>
    a === F.SIDEWALK && b === F.ASPHALT
      ? 1
      : a !== F.WATER && a !== F.NONE && b === F.WATER
        ? 2
        : urbanCurbs && a === F.GRASS && (b === F.SIDEWALK || b === F.ASPHALT || b === F.CONCRETE)
          ? 3
          : 0;
  for (let lv = 0; lv < levels; lv++)
    for (const horiz of [true, false]) {
      const N = horiz ? H : W,
        M = horiz ? W : H;
      const floorOf = (x: number, z: number) => ctx.floorOf(x, z, lv);
      y = lv * STOREY;
      for (let j = 0; j < N; j++)
        for (const side of [-1, 1]) {
          let start = -1,
            kind = 0;
          for (let i = 0; i <= M; i++) {
            const ax = horiz ? i : j,
              az = horiz ? j : i;
            const bx = horiz ? i : j + side,
              bz = horiz ? j + side : i;
            const a = i < M ? floorOf(ax, az) : F.NONE,
              b = i < M ? floorOf(bx, bz) : F.NONE;
            let k = i < M ? edgeKind(a, b) : 0;
            // Skip 3D staircase curb boxes on spline/dual-road curves and bevelled curb tiles (Canvas2D draws smooth edges),
            // EXCEPT for pedestrian islands/planters wholly inside a SurfaceZone (e.g. Marshmallow Circle fountain island on wet_cobble).
            const insideSurfZone = inSurfZone(ax, az, lv) && inSurfZone(bx, bz, lv);
            if (
              (k === 1 || k === 3) &&
              ((!insideSurfZone && (inSpline(ax, az, lv) || inSpline(bx, bz, lv))) ||
                bevelAt(ax, az, lv) > 0 ||
                bevelAt(bx, bz, lv) > 0)
            )
              k = 0;
            const brk = i % CHUNK === 0;
            if (start >= 0 && (k !== kind || brk)) {
              const e = (side > 0 ? j + 1 : j) * T,
                lo = start * T,
                hi = i * T;
              if (kind === 1) {
                const cw = urbanCurbs ? 0.26 : CW,
                  ch = urbanCurbs ? 0.16 : CH;
                const n0 = side > 0 ? e - cw : e,
                  n1 = side > 0 ? e : e + cw;
                const cc = urbanCurbs ? rgb(0xc8c4de) : curbC(F.SIDEWALK);
                if (horiz) strip(cc, lo, 0, n0, hi, ch, n1, true);
                else strip(cc, n0, 0, lo, n1, ch, hi, true);
              } else if (kind === 3) {
                // Dressed limestone raised planter coping around urban grass lawns & fountain beds
                const pw = 0.18,
                  ph = 0.14;
                const n0 = side > 0 ? e - pw : e,
                  n1 = side > 0 ? e : e + pw;
                const stone = rgb(0xb0aac4);
                if (horiz) strip(stone, lo, 0, n0, hi, ph, n1, true);
                else strip(stone, n0, 0, lo, n1, ph, hi, true);
              } else if (urbanCurbs) {
                // Two-tier dressed masonry canal/river seawall that leaves 2D canal_quay coping & mooring rings visible:
                // 1) Low coping lip just at the brink (-0.06..+0.025)
                const c0 = side > 0 ? e - 0.06 : e - 0.05,
                  c1 = side > 0 ? e + 0.05 : e + 0.06;
                const capCol = rgb(0x9b9ab4);
                if (horiz) strip(capCol, lo, -0.06, c0, hi, 0.025, c1, true);
                else strip(capCol, c0, -0.06, lo, c1, 0.025, hi, true);
                // 2) Lower wet masonry embankment wall down below waterline
                const w0 = side > 0 ? e - 0.04 : e - 0.03,
                  w1 = side > 0 ? e + 0.03 : e + 0.04;
                const wallCol = rgb(0x686a82);
                if (horiz) strip(wallCol, lo, waterY - 0.14, w0, hi, -0.06, w1, false);
                else strip(wallCol, w0, waterY - 0.14, lo, w1, -0.06, hi, false);
                // 3) Dark mossy waterline tide band slightly proud on the water face
                const t0 = side > 0 ? e + 0.03 : e - 0.045,
                  t1 = side > 0 ? e + 0.045 : e - 0.03;
                const tideCol = rgb(0x3a485a);
                if (horiz) strip(tideCol, lo, waterY - 0.04, t0, hi, waterY + 0.15, t1, false);
                else strip(tideCol, t0, waterY - 0.04, lo, t1, waterY + 0.15, hi, false);
                // 4) Periodic masonry quay buttress pilasters projecting subtly over the water every 8 m
                for (let pi = Math.ceil(start / 4) * 4; pi < i; pi += 4) {
                  const pc = (pi + 0.5) * T,
                    p0 = side > 0 ? e + 0.03 : e - 0.12,
                    p1 = side > 0 ? e + 0.12 : e - 0.03;
                  if (horiz) strip(capCol, pc - 0.16, waterY - 0.1, p0, pc + 0.16, -0.04, p1, true);
                  else strip(capCol, p0, waterY - 0.1, pc - 0.16, p1, -0.04, pc + 0.16, true);
                }
              } else {
                // Bank: a stone lip on the dry side and a wall down to the water.
                const n0 = side > 0 ? e - 0.16 : e - 0.03,
                  n1 = side > 0 ? e + 0.03 : e + 0.16,
                  c: V3 = mul(rgb(0x8f8aa6), 0.9);
                if (horiz) strip(c, lo, waterY - 0.1, n0, hi, 0.07, n1, true);
                else strip(c, n0, waterY - 0.1, lo, n1, 0.07, hi, true);
              }
              start = -1;
            }
            if (k && start < 0) {
              start = i;
              kind = k;
            }
          }
        }
    }
  // 3D raised granite curbs following curved `splineRoad` segments on urban chapters (e.g. Gumdrop St),
  // seamlessly matching rectangular street curb height (0.16 m) while skipping intersections, water & indoor tiles.
  if (urbanCurbs) {
    const unitCurb = box();
    const curbColor = 0xc8c4de;
    for (let lv = 0; lv < levels; lv++) {
      const lvSplines = splinesByLv[lv];
      if (!lvSplines.length) continue;
      const cy = lv * STOREY;
      for (const { s: sp, normals: nrms } of lvSplines) {
        if (sp.sidewalkHalfW <= sp.asphaltHalfW + 0.05) continue;
        const pts = sp.samples;
        const curbOff = sp.asphaltHalfW + 0.07;
        for (const side of [-1, 1]) {
          for (let i = 0; i < pts.length - 1; i++) {
            const ax = (pts[i][0] + nrms[i][0] * curbOff * side) * T;
            const az = (pts[i][1] + nrms[i][1] * curbOff * side) * T;
            const bx = (pts[i + 1][0] + nrms[i + 1][0] * curbOff * side) * T;
            const bz = (pts[i + 1][1] + nrms[i + 1][1] * curbOff * side) * T;
            const dx = bx - ax,
              dz = bz - az,
              segLen = Math.hypot(dx, dz);
            if (segLen < 0.08 || segLen > 6) continue;
            const mx = (ax + bx) * 0.5,
              mz = (az + bz) * 0.5;
            const mtx = Math.floor(mx / T),
              mtz = Math.floor(mz / T);
            const mf = ctx.floorOf(mtx, mtz, lv);
            // Only emit curb on dry sidewalk/asphalt outside water, indoor rooms & circular plazas
            if (mf !== F.SIDEWALK && mf !== F.ASPHALT) continue;
            if (inSurfZone(mtx, mtz, lv)) continue;
            // Skip curb segments crossing an intersecting street's asphalt apron (verify outer sidewalk exists!)
            const ox = Math.floor((mx + nrms[i][0] * side * 0.65) / T);
            const oz = Math.floor((mz + nrms[i][1] * side * 0.65) / T);
            if (ctx.floorOf(ox, oz, lv) !== F.SIDEWALK) continue;
            const yaw = Math.atan2(dx, dz);
            const b = batchFor(mx, mz);
            b.add(
              unitCurb,
              curbColor,
              trs(mx, cy + 0.075, mz, 0, yaw, 0, 0.24, 0.15, segLen + 0.06),
              'box',
              0.014,
            );
          }
        }
      }
    }
  }
  // Lane dashes down the middle of long, narrow asphalt runs.
  const run = (x: number, z: number, dx: number, dz: number) => {
    let n = 0;
    while (n < 40 && floorOf(x + dx * (n + 1), z + dz * (n + 1)) === F.ASPHALT) n++;
    return n;
  };
  const paint = rgb(0xe9e2c4);
  for (let z = 0; z < H; z++)
    for (let x = 0; x < W; x++) {
      if (floorOf(x, z) !== F.ASPHALT || inSpline(x, z, 0)) continue;
      const u = run(x, z, 0, -1),
        d = run(x, z, 0, 1),
        l = run(x, z, -1, 0),
        r = run(x, z, 1, 0),
        wV = u + d + 1,
        wH = l + r + 1;
      if (!(wH >= wV * 3 && x % 2 === 0) && !(wV >= wH * 3 && z % 2 === 0)) continue;
      const g = newGeo();
      if (
        wV >= 2 &&
        wV <= 7 &&
        wH >= wV * 3 &&
        wH >= 10 &&
        u === Math.floor(wV / 2) &&
        x % 2 === 0 &&
        l >= 1 &&
        r >= 1
      ) {
        const zc = (z - u + wV / 2) * T,
          xa = x * T + 0.2;
        quad(
          g,
          paint,
          [0, 1, 0],
          [
            xa,
            0.014,
            zc - 0.07,
            xa,
            0.014,
            zc + 0.07,
            xa + 1.6,
            0.014,
            zc + 0.07,
            xa + 1.6,
            0.014,
            zc - 0.07,
          ],
        );
      } else if (
        wH >= 2 &&
        wH <= 7 &&
        wV >= wH * 3 &&
        wV >= 10 &&
        l === Math.floor(wH / 2) &&
        z % 2 === 0 &&
        u >= 1 &&
        d >= 1
      ) {
        const xc = (x - l + wH / 2) * T,
          za = z * T + 0.2;
        quad(
          g,
          paint,
          [0, 1, 0],
          [
            xc - 0.07,
            0.014,
            za,
            xc - 0.07,
            0.014,
            za + 1.6,
            xc + 0.07,
            0.014,
            za + 1.6,
            xc + 0.07,
            0.014,
            za,
          ],
        );
      }
      if (g.idx.length) batchFor((x + 0.5) * T, (z + 0.5) * T).raw(g);
    }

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
    const waterY = waterLevelOf(def.id);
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
    // No sleeper lies over floor lettering or an arrow (they are paint on the ballast between the rails): [x, z, cos, sin, half width, half height] in metres.
    const paint: number[][] = [];
    for (const a of def.arrows) paint.push([a.x * T, a.z * T, 1, 0, 1.5 * T, 1.5 * T, a.y]);
    for (const l of def.labels) {
      const tx = t(l.text);
      paint.push([
        l.x * T,
        l.z * T,
        Math.cos(l.rot),
        Math.sin(l.rot),
        ((tx.length * l.size * 0.8) / 80) * T + 1.3,
        ((l.size * 1.3) / 80) * T + 1.3,
        l.y,
      ]);
    }
    const painted = (x: number, z: number, y: number) =>
      paint.some(([px, pz, c, sn, hw, hh, py]) => {
        const dx = x - px,
          dz = z - pz;
        return (
          Math.abs(py - y) < 1 && Math.abs(dx * c + dz * sn) < hw && Math.abs(dz * c - dx * sn) < hh
        );
      });
    const hasRails = def.decos.some((d) => d.kind === 'rail');
    const railS = hasRails ? closedStoreys(ctx).S : null;
    const railCaps = railS ? wallCaps(def, railS) : new Float32Array(0);
    const railOpenSky = railS ? openSkyMap(def, railS) : new Uint8Array(0);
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
      // (No track on water, nor through the floor of a vehicle that stands on it: a room open to the sky or under a
      // lowered ceiling is a flatcar's deck or a cab, and the rails are under it. Open-sky wooden bridges keep tracks!)
      const dry = (x: number, z: number) => {
        const tx = Math.floor(x / T),
          tz = Math.floor(z / T),
          f = ctx.floorOf(tx, tz, lv);
        if (f === F.NONE || f === F.WATER) return false;
        if (!isIndoor(f) || tx < 0 || tz < 0 || tx >= def.W || tz >= def.H) return true;
        const idx = lv * WH + tz * def.W + tx;
        if (railOpenSky[idx]) return true;
        return ceilingUnder(railCaps[idx]) >= CEIL_H - 0.01;
      };
      // Sleepers: 2.4 m x 0.25 m, every 0.7 m on freight ballast/timber bridges; omitted on paved asphalt tram streets!
      const isStreetcar = (x: number, z: number): boolean => {
        const tx = Math.floor(x / T),
          tz = Math.floor(z / T);
        return ctx.floorOf(tx, tz, lv) === F.ASPHALT || inSurfZone(tx, tz, lv);
      };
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
