// Shared lighting schedule, room exposure and weather shelter. The two
// views use different light accumulation, colour response and sky shaders.
import { TILE, STOREY, PLAYER } from '../../shared/constants';
import { F, isIndoor } from '../../shared/level';
import type { Ctx, Storeys } from './worldkit';
import { closedStoreys } from './closed-storeys';
import { AREA_STYLES, areaMap, enclosedStairCapMap, indoorAtriumMap, openSkyMap } from './areas';
const T = TILE;
export const LM = 4; // light map texels per tile
export const SKY_K = 1.7; // sky dome scale: the skyline ring must sit beyond the far side of the biggest map
/** Chapters with rain. (The level data has no weather flag; the campaign brief does.) */
export const RAINY: Record<string, boolean> = { ch1: true };
/**
 * Each chapter's trims on the shared light (the level data only carries colours and fog):
 *   torch  how much the flashlight adds (gfx.ts `uTorchK`): pale hospital walls and daylight want less of it;
 *   amb    scale on the hemisphere ambient; warm / cool: gains on the street lamps and the ceiling fixtures;
 *   warmR  reach of a street lamp's pool in metres (default 11; its bright middle band ends at 2/3 of that);
 *   zones  rectangles (metres, one storey) whose lamps are baked dimmer: `k` scales their light;
 *   sun    a low sun on the east horizon (+x), a dip in the skyline for it, and the light coming from that side;
 *   shade  one rectangle (metres) where all the world light but the flashlight drops to `k` (gfx.ts setShade): a room kept dark;
 *   day    full daylight (chapter 5 on): the sun `sunEl` degrees up, a warm key light against a sky-blue fill, no stars, the
 *          theme's fog colour as clear haze, a lavender fog bank low on one side of the horizon, heat shimmer over open ground.
 */
interface Look {
  day?: boolean;
  sunEl?: number;
  torch: number;
  amb?: number;
  warm?: number;
  cool?: number;
  warmR?: number;
  zones?: { x0: number; z0: number; x1: number; z1: number; lv: number; k: number }[];
  sun?: boolean;
  shade?: {
    x0: number;
    z0: number;
    x1: number;
    z1: number;
    k: number;
    yRange?: [number, number];
    indoorOnly?: boolean;
  };
}
const LOOK: Record<string, Look> = {
  // Last Stop: rainy 3:20 a.m. downtown with rich sodium street pools and dark underpasses where flashlights slice through.
  ch1: { torch: 0.92, warm: 1.08, warmR: 12 },
  // Visiting Hours: pastel walls, so a weaker beam. The Dreamwell Sleep Clinic (storey 2) keeps its lights low.
  ch2: { torch: 0.75, zones: [{ x0: 40, z0: 12, x1: 100, z1: 64, lv: 2, k: 0.6 }] },
  // Night Freight: darker dusk, wider and stronger sodium pools (bright band out to 9 m): islands of light in the fog.
  ch3: { torch: 0.8, amb: 0.85, warm: 1.2, warmR: 13.5 },
  // Morning Bell: daylight. The beam is a hint on the wall, and the sun is up.
  ch4: { torch: 0.35, sun: true },
  // Testing Room...
  testroom: { torch: 0.9, shade: { x0: 182, z0: 12, x1: 214, z1: 60, k: 0.28 } },
  ch6a: { day: true, sunEl: 60, torch: 0.18, amb: 1.05, warm: 0.12, cool: 0.9, sun: true },
  ch6b: {
    day: true,
    sunEl: 28,
    torch: 0.4,
    amb: 0.9,
    warm: 0.62,
    cool: 0.95,
    warmR: 12,
    sun: true,
  },
};
const DEFAULT_LOOK: Look = { torch: 0.85 };
/**
 * Daylight chapters (Theme.time 'day': chapter 5 on, docs/ch5-contract.md) with no row of their own: 9 a.m., clear. The
 * sun does the work, so street lamps add next to nothing, ceiling fixtures a little (rooms are lit through their windows
 * by the same sun at reduced strength), and the torch is a faint disc you only notice in a tunnel.
 */
const DAY_LOOK: Look = {
  day: true,
  sunEl: 40,
  torch: 0.22,
  amb: 1,
  warm: 0.12,
  cool: 0.9,
  sun: true,
};
/** The lavender fog bank on a day horizon (the Hush, a long way off): its colour and the bearing it lies thickest on (west: over the bay). */
export const HUSH_BANK = 0xb9a6ee,
  BANK_AZ = Math.PI;
/**
 * Where the bank lies, per chapter (radians from +x toward +z; x grows east, z south): over the water each map's radio
 * points at. ch5a: the sea beyond the tunnel's east mouth and the river along the south, so south-east. ch5b: the sea is
 * the whole south edge. Any other day chapter gets BANK_AZ until it has a row here.
 */
export const BANK_AT: Record<string, number> = {
  ch5a: Math.PI / 4,
  ch5b: Math.PI / 2,
  ch6a: Math.PI * 0.48,
  ch6b: 0,
};
export const lookOf = (ctx: Ctx): Look =>
  LOOK[ctx.def.id] ?? (ctx.theme.time === 'day' ? DAY_LOOK : DEFAULT_LOOK);
const AQUA_STYLE = AREA_STYLES.findIndex((s) => s.name === 'aquarium');
const UNDERPASS_STYLE = AREA_STYLES.findIndex((s) => s.name === 'underpass');
/** Auto-dim ch1 underpasses & tunnels (Towpath Arch, Mallow Junction) so player flashlights carve through the damp dark. */
function ch1UnderpassZones(
  ctx: Ctx,
): { x0: number; z0: number; x1: number; z1: number; lv: number; k: number }[] {
  if (ctx.def.id !== 'ch1' || UNDERPASS_STYLE <= 0) return [];
  const { W, H } = ctx,
    S = closedStoreys(ctx).S,
    areas = areaMap(ctx.def, S),
    out: { x0: number; z0: number; x1: number; z1: number; lv: number; k: number }[] = [];
  if (ctx.def.areaOverrides) {
    for (const o of ctx.def.areaOverrides) {
      if (o.style !== 'underpass') continue;
      out.push({
        x0: o.x0 * T,
        z0: o.z0 * T,
        x1: (o.x1 + 1) * T,
        z1: (o.z1 + 1) * T,
        lv: o.lv,
        k: 0.36,
      });
    }
  }
  if (!out.length) {
    for (let lv = 0; lv < S.levels; lv++) {
      let x0 = W,
        z0 = H,
        x1 = -1,
        z1 = -1;
      for (let z = 0; z < H; z++)
        for (let x = 0; x < W; x++) {
          if (areas[lv * S.WH + z * W + x] !== UNDERPASS_STYLE) continue;
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (z < z0) z0 = z;
          if (z > z1) z1 = z;
        }
      if (x1 >= x0)
        out.push({ x0: x0 * T, z0: z0 * T, x1: (x1 + 1) * T, z1: (z1 + 1) * T, lv, k: 0.38 });
    }
  }
  return out;
}
/** World-metre bounds of any Aquarium named area on storey 1 so ch6a keeps its glass hall dim and cyan-lit. */
function aquariumZones(
  ctx: Ctx,
): { x0: number; z0: number; x1: number; z1: number; lv: number; k: number }[] {
  if (ctx.def.id !== 'ch6a' || AQUA_STYLE <= 0) return [];
  const { W, H } = ctx,
    S = closedStoreys(ctx).S,
    areas = areaMap(ctx.def, S),
    out: { x0: number; z0: number; x1: number; z1: number; lv: number; k: number }[] = [];
  if (S.levels > 1) {
    const lv = 1;
    let x0 = W,
      z0 = H,
      x1 = -1,
      z1 = -1;
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) {
        if (areas[lv * S.WH + z * W + x] !== AQUA_STYLE) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (z < z0) z0 = z;
        if (z > z1) z1 = z;
      }
    if (x1 >= x0)
      out.push({ x0: x0 * T, z0: z0 * T, x1: (x1 + 1) * T, z1: (z1 + 1) * T, lv, k: 0.35 });
  }
  return out;
}
/** Dim interior zones for ch6b Snoozeland (Mirror House, Haunted House, Nap Pavilion). */
const snoozelandZones = (
  ctx: Ctx,
): { x0: number; z0: number; x1: number; z1: number; lv: number; k: number }[] =>
  ctx.def.id === 'ch6b'
    ? [
        { x0: 172 * T, z0: 66 * T, x1: 217 * T, z1: 103 * T, lv: 1, k: 0.72 },
        { x0: 174 * T, z0: 12 * T, x1: 225 * T, z1: 54 * T, lv: 1, k: 0.42 },
        { x0: 174 * T, z0: 12 * T, x1: 225 * T, z1: 54 * T, lv: 2, k: 0.42 },
        { x0: 270 * T, z0: 110 * T, x1: 348 * T, z1: 147 * T, lv: 1, k: 0.5 },
        { x0: 270 * T, z0: 110 * T, x1: 348 * T, z1: 147 * T, lv: 2, k: 0.5 },
      ]
    : [];
/** Indoor-only dark-ride shade over ch6b's 2-storey Haunted House so flashlights slice through velvet-plum halls. */
const hauntedShade = (ctx: Ctx): Look['shade'] =>
  ctx.def.id === 'ch6b'
    ? {
        x0: 174 * T,
        z0: 12 * T,
        x1: 225 * T,
        z1: 54 * T,
        k: 0.48,
        yRange: [4.0, 12.8],
        indoorOnly: true,
      }
    : undefined;

export const SUN_AZ = 0.12;
export const BLINK = 1.7,
  BLINK_ON = 0.55;
export function dimRoom(ctx: Ctx) {
  const lk = lookOf(ctx);
  const aquaShade =
    lk.shade ??
    hauntedShade(ctx) ??
    (() => {
      const zs = aquariumZones(ctx);
      if (!zs.length) return undefined;
      let x0 = Infinity,
        z0 = Infinity,
        x1 = -Infinity,
        z1 = -Infinity;
      for (const z of zs) {
        if (z.x0 < x0) x0 = z.x0;
        if (z.z0 < z0) z0 = z.z0;
        if (z.x1 > x1) x1 = z.x1;
        if (z.z1 > z1) z1 = z.z1;
      }
      return {
        x0,
        z0,
        x1,
        z1,
        k: 0.38,
        yRange: [STOREY - 0.1, 2 * STOREY - 0.05] as [number, number],
        indoorOnly: true,
      };
    })();

  return aquaShade;
}
export function exposure(ctx: Ctx) {
  // Walls as they stand with every burst-room door shut (sidedoors.ts): a real one's tile is wall here, as a look-alike's
  // is, or the light on the two would differ. (Once it breaks open, its passage keeps the light of the wall it was.)
  const { def } = ctx,
    { S: closedS, door: sideDoor } = closedStoreys(ctx),
    { levels, WH, wall, look } = closedS,
    openSky = openSkyMap(def, closedS),
    atrium = indoorAtriumMap(def, closedS),
    stairCap = enclosedStairCapMap(def, closedS),
    end = WH * levels;
  const { warmR = 11, zones: baseZones = [] } = lookOf(ctx);
  const zones = [
    ...baseZones,
    ...ch1UnderpassZones(ctx),
    ...aquariumZones(ctx),
    ...snoozelandZones(ctx),
  ];
  /** Something is built over this node (a floor slab, wall, atrium roof, or stairwell cap), so the sky does not reach it. */
  const covered = (nd: number): boolean => {
    for (let u = nd + WH; u < end; u += WH)
      if (def.floor[u] !== F.NONE || wall[u] || atrium[u] === 1 || stairCap[u] === 1) return true;
    return false;
  };

  const lightAt = (nd: number, lv: number, x: number, z: number) => {
    const f = look[nd];
    const pavilionWell =
      def.id === 'ch6b' && lv === 1 && x >= 277 && x <= 340 && z >= 116 && z <= 140;
    const indoorHere = (isIndoor(f) && !openSky[nd]) || atrium[nd] === 1 || stairCap[nd] === 1;
    const v = indoorHere || pavilionWell || (levels > 1 && covered(nd)) ? 0 : 1;

    return v;
  };
  const atCamera = (camX: number, camY: number, camZ: number) => {
    const nd =
      ctx.S.levels > 1
        ? ctx.L.nodeAt(camX, camY - PLAYER.eye, camZ)
        : Math.max(0, Math.min(ctx.H - 1, Math.floor(camZ / T))) * ctx.W +
          Math.max(0, Math.min(ctx.W - 1, Math.floor(camX / T)));
    const f =
      ctx.S.levels > 1 ? ctx.S.look[nd] : ctx.floorOf(Math.floor(camX / T), Math.floor(camZ / T));
    const sheltered = (isIndoor(f) && !openSky[nd]) || atrium[nd] === 1;

    return sheltered;
  };
  return { warmR, zones, sideDoor, openSky, lightAt, atCamera, closedS, atrium };
}
interface Plane {
  warm: Float32Array;
  cool: Float32Array;
  down: Uint8Array;
}
interface LightStack {
  closedS: Pick<Storeys, 'levels' | 'WH' | 'wall' | 'look'>;
  atrium: Uint8Array;
}
function spreadLight(
  W: number,
  H: number,
  lv: number,
  kind: Uint8Array,
  site: LightStack,
  plane: Plane & { sky: Float32Array; open: Uint8Array },
  below?: Plane,
) {
  const {
    closedS: { wall, look, WH, levels },
    atrium,
  } = site;
  const { warm, cool, down, sky, open } = plane;
  const w = W * LM,
    h = H * LM,
    n = w * h;
  // Open air takes the lamp light of the outdoor floor below it (a street lamp lights the whole facade
  // above it), and remembers how far down that floor is so the light fades with height as on a flat map.
  if (below) {
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) {
        if (kind[z * W + x] !== 2) continue;
        const nb = (lv - 1) * WH + z * W + x,
          inAtrium = atrium[lv * WH + z * W + x] === 1,
          lit = !wall[nb] && (!isIndoor(look[nb]) || inAtrium);
        for (let j = 0; j < LM; j++)
          for (let i = 0; i < LM; i++) {
            const k = (z * LM + j) * w + x * LM + i;
            warm[k] = lit ? below.warm[k] : 0;
            cool[k] = lit ? below.cool[k] : 0;
            down[k] = lit ? Math.min(3, below.down[k] + 1) : 0;
          }
      }
  }
  // Spread values into wall texels so bilinear sampling at a wall's foot does not pull in black.
  for (let pass = 0; pass < 3; pass++) {
    const set: number[] = [];
    for (let z = 0; z < h; z++)
      for (let x = 0; x < w; x++) {
        const k = z * w + x;
        if (open[k]) continue;
        let c = 0,
          s = 0,
          a = 0,
          b = 0,
          dn = 0;
        if (x > 0 && open[k - 1]) {
          c++;
          s += sky[k - 1];
          a += warm[k - 1];
          b += cool[k - 1];
          dn = Math.max(dn, down[k - 1]);
        }
        if (x < w - 1 && open[k + 1]) {
          c++;
          s += sky[k + 1];
          a += warm[k + 1];
          b += cool[k + 1];
          dn = Math.max(dn, down[k + 1]);
        }
        if (z > 0 && open[k - w]) {
          c++;
          s += sky[k - w];
          a += warm[k - w];
          b += cool[k - w];
          dn = Math.max(dn, down[k - w]);
        }
        if (z < h - 1 && open[k + w]) {
          c++;
          s += sky[k + w];
          a += warm[k + w];
          b += cool[k + w];
          dn = Math.max(dn, down[k + w]);
        }
        if (c) {
          sky[k] = s / c;
          warm[k] = a / c;
          cool[k] = b / c;
          down[k] = dn;
          set.push(k);
        }
      }
    for (const k of set) open[k] = 1;
  }
  // Wall tops you can look down on (maps with storeys) are under the open sky.
  if (levels > 1) for (let k = 0; k < n; k++) if (!open[k]) sky[k] = 1;
}

// Both renderers supply their own light sources and surface colours.
// Accumulate only one floor at a time and put the filtered layers side
// by side for the shader's height lookup. No GPU resources are retained.
export function bakeLayers(
  W: number,
  H: number,
  site: LightStack,
  fill: (
    lv: number,
    layer: Omit<Plane, 'down'> & { kind: Uint8Array; open: Uint8Array; sky: Float32Array },
  ) => void,
) {
  const { levels, WH } = site.closedS;
  const w = W * LM,
    h = H * LM,
    n = w * h;
  const data = new Uint8Array(n * levels * 4);
  // Only the previous floor contributes to an open shaft. Reuse both banks
  // on taller maps instead of retaining a complete set of all five planes.
  const bank = () => ({
    warm: new Float32Array(n),
    cool: new Float32Array(n),
    down: new Uint8Array(n),
  });
  const planes = [bank()];
  if (levels > 1) planes.push(bank());
  const sky = new Float32Array(n),
    open = new Uint8Array(n);
  for (let lv = 0; lv < levels; lv++) {
    const { warm, cool, down } = planes[lv & 1];
    if (lv > 0) {
      sky.fill(0);
      open.fill(0);
    }
    if (lv > 1) {
      warm.fill(0);
      cool.fill(0);
      down.fill(0);
    }
    /** 1 = floor, 2 = open air (lit from the storey below). */
    const kind = new Uint8Array(WH);

    fill(lv, { warm, cool, sky, open, kind });
    spreadLight(
      W,
      H,
      lv,
      kind,
      site,
      { warm, cool, down, sky, open },
      lv > 0 ? planes[(lv - 1) & 1] : undefined,
    );
    // Soften steps in the visibility of the indirect component.
    // Keep the exact filter (including summation order at rounding
    // boundaries). Only the outermost texels need a clipped kernel.
    const blur = (src: Float32Array, x: number, z: number, k: number) => {
      if (x > 0 && x + 1 < w && z > 0 && z + 1 < h) {
        return (
          (src[k - w - 1] +
            src[k - w] +
            src[k - w + 1] +
            src[k - 1] +
            src[k] * 2 +
            src[k + 1] +
            src[k + w - 1] +
            src[k + w] +
            src[k + w + 1]) /
          10
        );
      }
      let s = 0,
        c = 0;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const xx = x + i,
            zz = z + j;
          if (xx < 0 || zz < 0 || xx >= w || zz >= h) continue;
          const wt = i === 0 && j === 0 ? 2 : 1;
          s += src[zz * w + xx] * wt;
          c += wt;
        }
      return s / c;
    };
    const tw = w * levels;
    for (let z = 0; z < h; z++)
      for (let x = 0; x < w; x++) {
        const k = z * w + x,
          o = (z * tw + lv * w + x) * 4;
        data[o] = Math.round(sky[k] * 255);
        data[o + 1] = Math.round(blur(warm, x, z, k) * 255);
        data[o + 2] = Math.round(blur(cool, x, z, k) * 255);
        data[o + 3] = 255 - down[k] * 85;
      }
  }
  return data;
}
