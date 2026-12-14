// Light and air: the baked world light map, per-theme light colours, the sky
// dome with its haze and skyline, additive glow sprites and weather particles.
import * as pc from 'playcanvas';
import { TILE, STOREY, PLAYER } from '../../../shared/constants';
import { F, WALL, isIndoor, hash2 } from '../../../shared/level';
import { type Geo, sphere, ring, make, merge } from '../geo';
import {
  app,
  device,
  DRAW,
  drawAs,
  meshEntity,
  makeUnlit,
  makeGlow,
  rgb,
  setFog,
  setAtmosphere,
  setLightMap,
  setShade,
  setTime,
  type V3,
} from './gfx';
import { type Ctx, newGeo, quad, mix3, mul, lampIndoor, storeyOfY } from '../worldkit';
import { surfaceAtlas } from './surfaces';
import { closedStoreys } from './sidedoors';
import { AREA_STYLES, areaMap, enclosedStairCapMap, indoorAtriumMap, openSkyMap } from '../areas';

const T = TILE;
const LM = 4; // light map texels per tile
const SKY_K = 1.7; // sky dome scale: the skyline ring must sit beyond the far side of the biggest map
/** Chapters with rain. (The level data has no weather flag; the campaign brief does.) */
const RAINY: Record<string, boolean> = { ch1: true };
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
const HUSH_BANK = 0xb9a6ee,
  BANK_AZ = Math.PI;
/**
 * Where the bank lies, per chapter (radians from +x toward +z; x grows east, z south): over the water each map's radio
 * points at. ch5a: the sea beyond the tunnel's east mouth and the river along the south, so south-east. ch5b: the sea is
 * the whole south edge. Any other day chapter gets BANK_AZ until it has a row here.
 */
const BANK_AT: Record<string, number> = {
  ch5a: Math.PI / 4,
  ch5b: Math.PI / 2,
  ch6a: Math.PI * 0.48,
  ch6b: 0,
};
const lookOf = (ctx: Ctx): Look =>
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
/** The low sun: 8 degrees up, a touch south of east (x grows east, z south). */
const SUN_EL = (8 * Math.PI) / 180,
  SUN_AZ = 0.12;

// --------------------------------------------------------------- light map
/**
 * One low-res top-down texture the toon shader samples by world XZ:
 * r = open sky (moonlight reaches), g = warm street lamps, b = cool ceiling
 * fixtures. Lamp light is ray-checked against walls, so it never leaks into
 * the next room, and every lamp on the map lights the scene at a fixed cost.
 */
function bakeLightMap(ctx: Ctx): pc.Texture {
  // Walls as they stand with every burst-room door shut (sidedoors.ts): a real one's tile is wall here, as a look-alike's
  // is, or the light on the two would differ. (Once it breaks open, its passage keeps the light of the wall it was.)
  const { W, H, def } = ctx,
    { S: closedS, door: sideDoor } = closedStoreys(ctx),
    { levels, WH, wall, look } = closedS,
    openSky = openSkyMap(def, closedS),
    atrium = indoorAtriumMap(def, closedS),
    stairCap = enclosedStairCapMap(def, closedS),
    w = W * LM,
    h = H * LM,
    n = w * h;
  const { warmR = 11, zones: baseZones = [] } = lookOf(ctx);
  const zones = [
    ...baseZones,
    ...ch1UnderpassZones(ctx),
    ...aquariumZones(ctx),
    ...snoozelandZones(ctx),
  ];
  const px = T / LM,
    data = new Uint8Array(n * levels * 4);
  // Maps with storeys bake one layer per storey, side by side along u (the shader picks by height).
  const layers: {
    sky: Float32Array;
    warm: Float32Array;
    cool: Float32Array;
    open: Uint8Array;
    down: Uint8Array;
  }[] = [];
  /** Something is built over this node (a floor slab, wall, atrium roof, or stairwell cap), so the sky does not reach it. */
  const covered = (nd: number): boolean => {
    for (let u = nd + WH; u < WH * levels; u += WH)
      if (def.floor[u] !== F.NONE || wall[u] || atrium[u] === 1 || stairCap[u] === 1) return true;
    return false;
  };
  for (let lv = 0; lv < levels; lv++) {
    const sky = new Float32Array(n),
      warm = new Float32Array(n),
      cool = new Float32Array(n),
      open = new Uint8Array(n),
      down = new Uint8Array(n);
    /** 1 = floor, 2 = open air (lit from the storey below). */
    const kind = new Uint8Array(WH);
    layers.push({ sky, warm, cool, open, down });
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) {
        const nd = lv * WH + z * W + x,
          f = look[nd];
        if (wall[nd]) continue;
        const pavilionWell =
          def.id === 'ch6b' && lv === 1 && x >= 277 && x <= 340 && z >= 116 && z <= 140;
        const indoorHere = (isIndoor(f) && !openSky[nd]) || atrium[nd] === 1 || stairCap[nd] === 1;
        const v = indoorHere || pavilionWell || (levels > 1 && covered(nd)) ? 0 : 1;
        kind[z * W + x] = f === F.NONE ? 2 : 1;
        for (let j = 0; j < LM; j++)
          for (let i = 0; i < LM; i++) {
            const k = (z * LM + j) * w + x * LM + i;
            sky[k] = v;
            open[k] = 1;
          }
      }
    const wallAt = (tx: number, tz: number) =>
      ctx.isWall(tx, tz, lv) ||
      (tx >= 0 && tz >= 0 && tx < W && tz < H && sideDoor[lv * WH + tz * W + tx] === 1);
    for (const l of def.lamps) {
      if (storeyOfY(l.y, levels) !== lv) continue;
      const lcx = Math.floor(l.x / T),
        lcz = Math.floor(l.z / T);
      const onOpenSky =
        lcx >= 0 && lcz >= 0 && lcx < W && lcz < H && openSky[lv * WH + lcz * W + lcx] === 1;
      const indoor = lampIndoor(ctx, l) && !onOpenSky,
        R = indoor ? 9.5 : warmR,
        ch = indoor ? cool : warm;
      let dim = 1;
      for (const zn of zones)
        if (zn.lv === lv && l.x >= zn.x0 && l.x <= zn.x1 && l.z >= zn.z0 && l.z <= zn.z1)
          dim = zn.k;
      const los = !wallAt(lcx, lcz);
      const x0 = Math.max(0, Math.floor((l.x - R) / px)),
        x1 = Math.min(w - 1, Math.ceil((l.x + R) / px));
      const z0 = Math.max(0, Math.floor((l.z - R) / px)),
        z1 = Math.min(h - 1, Math.ceil((l.z + R) / px));
      for (let tz = z0; tz <= z1; tz++)
        for (let tx = x0; tx <= x1; tx++) {
          const k = tz * w + tx;
          if (!open[k]) continue;
          const wx = (tx + 0.5) * px,
            wz = (tz + 0.5) * px,
            d = Math.hypot(wx - l.x, wz - l.z);
          if (d >= R) continue;
          if (los) {
            const steps = Math.ceil(d / (T * 0.4));
            let hit = false;
            for (let s = 1; s < steps && !hit; s++) {
              const q = s / steps;
              hit = wallAt(
                Math.floor((l.x + (wx - l.x) * q) / T),
                Math.floor((l.z + (wz - l.z) * q) / T),
              );
            }
            if (hit) continue;
          }
          // A bright core with a softer skirt. Keep multiple overlapping
          // fixtures from washing out the cel bands across an entire room.
          const falloff = 1 - d / R;
          const a = falloff * (0.38 + 0.62 * falloff) * dim;
          ch[k] = Math.max(ch[k], a) + 0.32 * Math.min(ch[k], a) * (1 - Math.max(ch[k], a));
        }
    }
    // Open air takes the lamp light of the outdoor floor below it (a street lamp lights the whole facade
    // above it), and remembers how far down that floor is so the light fades with height as on a flat map.
    if (lv > 0) {
      const below = layers[lv - 1];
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
    // 3x3 blur on the lamp channels softens the ray-check staircase before the shader bands it.
    const blur = (src: Float32Array, x: number, z: number) => {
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
        data[o + 1] = Math.round(blur(warm, x, z) * 255);
        data[o + 2] = Math.round(blur(cool, x, z) * 255);
        data[o + 3] = 255 - down[k] * 85;
      }
  }
  return new pc.Texture(device, {
    width: w * levels,
    height: h,
    format: pc.PIXELFORMAT_RGBA8,
    mipmaps: false,
    minFilter: pc.FILTER_LINEAR,
    magFilter: pc.FILTER_LINEAR,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE,
    addressV: pc.ADDRESS_CLAMP_TO_EDGE,
    levels: [data],
  });
}

// --------------------------------------------------------------------- sky
/** `wide` stretches it along the horizon (an ellipse). */
const disc = (dir: pc.Vec3, dist: number, size: number, wide = 1): Geo => {
  const n = dir.clone().normalize(),
    u = new pc.Vec3().cross(pc.Vec3.UP, n).normalize(),
    v = new pc.Vec3().cross(n, u);
  const g = make(ring(0, size, 28));
  for (let i = 0; i < g.pos.length; i += 3) {
    const x = g.pos[i] * wide,
      z = g.pos[i + 2];
    g.pos[i] = n.x * dist + u.x * x + v.x * z;
    g.pos[i + 1] = n.y * dist + u.y * x + v.y * z;
    g.pos[i + 2] = n.z * dist + u.z * x + v.z * z;
  }
  return g;
};

/**
 * Distant silhouettes on a ring that follows the camera: towers in town, rolling hills in the country.
 * `dipAt`: the skyline sinks to a fifth of its height round this bearing (radians from +x), so a low sun shows over it.
 */
function skyline(
  ctx: Ctx,
  near: V3,
  far: V3,
  lit: V3,
  dipAt?: number,
  seaAt?: number,
  fog?: V3,
): Geo {
  const g = newGeo(),
    R = 250 * SKY_K,
    Y = SKY_K;
  const dip = (a: number): number => {
    // Open sea (`seaAt`, a day chapter's fog-bank bearing): no land at all for 75 degrees either side of it, the ridges
    // running down into the water over the next 20, so the horizon there is sea and then the bank.
    if (seaAt !== undefined) {
      let ds = Math.abs(a - seaAt) % (Math.PI * 2);
      if (ds > Math.PI) ds = Math.PI * 2 - ds;
      const k = Math.min(1, Math.max(0, (ds - 1.3) / 0.35));
      return k * k * (3 - 2 * k);
    }
    if (dipAt === undefined) return 1;
    let da = Math.abs(a - dipAt) % (Math.PI * 2);
    if (da > Math.PI) da = Math.PI * 2 - da;
    const k = Math.max(0, 1 - da / 0.6);
    return 1 - 0.8 * k * k * (3 - 2 * k);
  };
  let rural = 0,
    total = 0;
  for (let i = 0; i < ctx.W * ctx.H; i++)
    if (ctx.def.floor[i] === F.NONE) {
      total++;
      if (ctx.def.wallKind[i] === WALL.ROCK || ctx.def.wallKind[i] === WALL.HEDGE)
        rural++; /* (scrap stacks are not countryside: they count toward a town skyline) */
    }
  const hills = rural > total * 0.5;
  const at = (a: number, r: number, y: number) => [Math.cos(a) * r, y, Math.sin(a) * r];
  const panel = (c: V3, a0: number, a1: number, r: number, y0: number, y1a: number, y1b = y1a) =>
    (seaAt !== undefined && y0 < 0 && dip(a0) <= 0 && dip(a1) <= 0) ||
    (seaAt !== undefined && y0 >= 0 && dip((a0 + a1) / 2) < 0.6)
      ? undefined
      : quad(g, c, null, [
          ...at(a0, r, y0 * Y),
          ...at(a1, r, y0 * Y),
          ...at(a1, r, y1b * Y),
          ...at(a0, r, y1a * Y),
        ]);
  const seed = ctx.W * 31 + ctx.H;
  // Far layer: a low wavy ridge (hills) in the lighter tone.
  const N = 120,
    ridge = (i: number, amp: number, base: number, s: number) =>
      base +
      amp * (0.5 + 0.5 * Math.sin(i * 0.21 + s)) +
      amp * 0.5 * (0.5 + 0.5 * Math.sin(i * 0.53 + s * 2.3)) +
      amp * 0.25 * Math.sin(i * 1.3 + s);
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2,
      a1 = ((i + 1) / N) * Math.PI * 2;
    panel(
      far,
      a0,
      a1,
      R + 20,
      -120,
      ridge(i, hills ? 34 : 16, hills ? 16 : 10, seed) * dip(a0),
      ridge((i + 1) % N, hills ? 34 : 16, hills ? 16 : 10, seed) * dip(a1),
    );
  }
  if (hills) {
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2,
        a1 = ((i + 1) / N) * Math.PI * 2;
      panel(
        near,
        a0,
        a1,
        R,
        -120,
        ridge(i, 16, 6, seed + 9) * dip(a0),
        ridge((i + 1) % N, 16, 6, seed + 9) * dip(a1),
      );
    }
  } else {
    // Near layer: blocky towers with a few lit windows and the odd roof detail.
    const B = 150;
    for (let i = 0; i < B;) {
      const wdt = 1 + Math.floor(hash2(i + seed, 5) * 3),
        r1 = hash2(i + seed, 11),
        r2 = hash2(i + seed, 23);
      const a0 = (i / B) * Math.PI * 2,
        a1 = (Math.min(B, i + wdt) / B) * Math.PI * 2;
      const hgt = r1 < 0.12 ? 0 : (14 + r1 * r1 * 62) * dip((a0 + a1) / 2);
      if (hgt) {
        panel(near, a0, a1, R, -120, hgt);
        if (r2 < 0.3) panel(near, a0 + (a1 - a0) * 0.3, a0 + (a1 - a0) * 0.7, R, hgt, hgt + 5); // rooftop block
        else if (r2 < 0.45)
          panel(near, a0 + (a1 - a0) * 0.48, a0 + (a1 - a0) * 0.52, R, hgt, hgt + 13); // antenna
        const cols = wdt * 2,
          rows = Math.floor(hgt / 7);
        for (let cy = 1; cy < rows; cy++)
          for (let cx = 0; cx < cols; cx++) {
            if (hash2(i * 13 + cx + seed, cy * 7) > 0.16) continue;
            const u0 = a0 + ((cx + 0.3) / cols) * (a1 - a0),
              u1 = a0 + ((cx + 0.7) / cols) * (a1 - a0);
            panel(lit, u0, u1, R - 2, cy * 7, cy * 7 + 3);
          }
      }
      i += wdt;
    }
  }
  // Chapter 6b: distant pink Nine-Tier Tower (Dreamwell HQ) rising dead-ahead over the eastern sea mist (+X).
  if (ctx.def.id === 'ch6b' && seaAt !== undefined && fog) {
    const towerCol = mix3(rgb(0xe89ab4), fog, 0.46);
    const tierTrim = mix3(rgb(0xb8749a), fog, 0.46);
    const beaconPink = mix3(rgb(0xffb8d4), fog, 0.28);
    const beaconLav = mix3(rgb(0xd8c6ff), fog, 0.28);
    const rT = R + 6;
    const rawPanel = (c: V3, a0: number, a1: number, r: number, y0: number, y1: number) =>
      quad(g, c, null, [
        ...at(a0, r, y0 * Y),
        ...at(a1, r, y0 * Y),
        ...at(a1, r, y1 * Y),
        ...at(a0, r, y1 * Y),
      ]);
    for (let t = 0; t < 9; t++) {
      const hw = 0.052 - t * 0.00475;
      const y0 = t === 0 ? -10 : 6 + t * 11.2;
      const y1 = 6 + (t + 1) * 11.2;
      rawPanel(towerCol, seaAt - hw, seaAt + hw, rT, y0, y1);
      rawPanel(tierTrim, seaAt - hw, seaAt + hw, rT - 1, y1 - 1.3, y1);
      rawPanel(
        t % 2 === 0 ? beaconPink : beaconLav,
        seaAt - hw * 0.82,
        seaAt + hw * 0.82,
        rT - 1.5,
        y1 - 4.1,
        y1 - 2.2,
      );
    }
    rawPanel(towerCol, seaAt - 0.011, seaAt + 0.011, rT, 106.8, 112);
    rawPanel(beaconPink, seaAt - 0.0022, seaAt + 0.0022, rT - 1, 112, 132);
    rawPanel(beaconLav, seaAt - 0.0045, seaAt + 0.0045, rT - 1.5, 130, 135);
  }
  return g;
}

function buildSky(ctx: Ctx, fog: V3): pc.Entity {
  const lk = lookOf(ctx),
    night = ctx.night,
    sunUp = !!lk.sun,
    day = !!lk.day;
  const cols = ctx.theme.sky,
    sky = new pc.Entity('sky');
  const mat = ctx.mat(
    new pc.ShaderMaterial({
      uniqueName: 'Sky',
      attributes: { aPosition: pc.SEMANTIC_POSITION },
      vertexGLSL: /* glsl */ `attribute vec3 aPosition; uniform mat4 matrix_model; uniform mat4 matrix_viewProjection; varying vec3 vDir;
      void main(void) { vDir = normalize(aPosition); gl_Position = matrix_viewProjection * matrix_model * vec4(aPosition, 1.0); }`,
      fragmentGLSL: /* glsl */ `varying vec3 vDir; uniform vec3 uHorizon; uniform vec3 uMid; uniform vec3 uTop; uniform vec3 uHaze;
      uniform vec4 uBank; uniform vec2 uBankDir; uniform float uTime;
      uniform sampler2D uPaper; uniform vec3 uSunDir;
      void main(void) {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.1, 1.0);
        // Daylight (uBank.a > 0): the air over hot ground shivers, so the lowest bands ripple; higher up the sky is still.
        float az = atan(d.z, d.x);
        h += uBank.a * (1.0 - smoothstep(0.0, 0.16, h)) * 0.006 * (sin(az * 61.0 + uTime * 2.3) + sin(az * 23.0 - uTime * 1.7));
        // Hard bands keep the sky in the same cel language as everything else.
        // (By day, uBank.a > 0, the gradient is smooth: seven flat steps of bright blue read as posterised colour, not as style.)
        float bs = smoothstep(-0.02, 0.75, h), b = uBank.a > 0.0 ? bs : floor(bs * 7.0) / 7.0;
        vec3 c = b < 0.45 ? mix(uHorizon, uMid, b / 0.45) : mix(uMid, uTop, (b - 0.45) / 0.55);
        // Project a broken cloud deck onto two repeating octaves. The drift
        // wraps exactly when the world clock resets at 3600 seconds.
        vec2 plane = d.xz / max(0.12,h + 0.04);
        vec2 drift = vec2(1.0,2.0) * (uTime / 3600.0);
        float density = 0.75 * texture2D(uPaper,plane*0.126 + drift).r
                      + 0.25 * texture2D(uPaper,plane*0.39 + drift*3.0).r;
        float cloud = smoothstep(0.51,0.532,density);
        float lining = smoothstep(0.574,0.59,density);
        vec3 cloudCol = uBank.a > 0.0 ? vec3(0.84,0.92,1.0) : mix(uMid,uHorizon,0.43);
        vec3 rimCol = uBank.a > 0.0 ? vec3(1.0,0.98,0.92) : mix(uHorizon,vec3(1.0,0.72,0.83),0.22);
        c = mix(c, mix(cloudCol,rimCol,lining), cloud * 0.70 * smoothstep(0.08,0.24,h));
        float sun = smoothstep(0.75,1.0,dot(d,uSunDir));
        c += sun * sun * vec3(0.16,0.11,0.06);
        // The bottom of the sky is the fog colour, so fogged-out streets melt into it instead of ending in a dark edge.
        float hs = clamp(h / 0.2, 0.0, 1.0), hz = uBank.a > 0.0 ? hs * hs * (3.0 - 2.0 * hs) : floor(hs * 4.0) / 4.0;
        c = mix(uHaze, c, hz);
        // The fog bank: two flat lavender steps lying on the horizon, tallest and densest toward uBankDir, gone on the far side.
        float toward = smoothstep(-0.35, 0.85, dot(normalize(d.xz + vec2(1e-5)), uBankDir));
        float top = 0.035 + 0.075 * toward + 0.012 * sin(az * 9.0) * toward;
        float bank = (0.55 * step(h, top) + 0.45 * step(h, top * 0.55)) * step(0.0, h + 0.1) * toward;
        gl_FragColor = vec4(mix(c, uBank.rgb, bank * uBank.a), 1.0);
      }`,
    }),
  );
  mat.cull = pc.CULLFACE_NONE;
  mat.depthWrite = false;
  mat.setParameter('uHorizon', rgb(cols[0]));
  mat.setParameter('uMid', rgb(cols[1]));
  mat.setParameter('uTop', rgb(cols[2]));
  mat.setParameter('uHaze', fog);
  mat.setParameter(
    'uBank',
    ctx.def.id === 'ch6b'
      ? [...mix3(rgb(HUSH_BANK), fog, 0.45), 0.92]
      : [...mix3(rgb(HUSH_BANK), fog, 0.25), day ? 0.85 : 0],
  );
  {
    const az = BANK_AT[ctx.def.id] ?? BANK_AZ;
    mat.setParameter('uBankDir', [Math.cos(az), Math.sin(az)]);
  }
  mat.update();
  const parts: pc.Entity[] = [];
  // On the engine's Skybox layer, drawn after the world's opaques: early-z then skips every pixel a building covers.
  const skyLayer = app.scene.layers.getLayerByName('Skybox')!.id;
  parts.push(
    meshEntity(
      ctx.mesh(
        make(
          sphere(24, 16),
          undefined,
          new pc.Mat4().setScale(300 * SKY_K, 300 * SKY_K, 300 * SKY_K),
        ),
      ),
      mat,
      skyLayer,
    ),
  );
  const h0 = rgb(cols[0]);
  parts.push(
    meshEntity(
      ctx.mesh(
        skyline(
          ctx,
          mul(mix3(fog, rgb(cols[1]), 0.25), 0.8),
          mix3(fog, h0, 0.22),
          mix3(mul(mix3(fog, rgb(cols[1]), 0.25), 0.8), mix3(rgb(0xffd98a), h0, 0.2), night),
          sunUp && !day ? SUN_AZ : undefined,
          day ? BANK_AT[ctx.def.id] : undefined,
          fog,
        ),
      ),
      ctx.mat(drawAs(DRAW.SKY, makeUnlit({ fog: false, cull: 'none' }))),
    ),
  );

  const moonDir = new pc.Vec3(-90, 150, 230);
  const flatSky = (g: Geo, color: number, alpha = 1) =>
    parts.push(
      meshEntity(
        ctx.mesh(g),
        ctx.mat(makeUnlit({ color, fog: false, cull: 'none', alpha, blend: 'normal' })),
      ),
    );
  // Under rain cloud there are no stars, and the moon peeks cleanly through the overcast with a very soft warm glow (zero sharp grey ring).
  const overcast = !!RAINY[ctx.def.id];
  if (!day && overcast) {
    flatSky(disc(moonDir, 288 * SKY_K, 14.5 * SKY_K), 0xfff0d4, 0.055 * night);
    flatSky(disc(moonDir, 285 * SKY_K, 9.8 * SKY_K), 0xfff4dc, 0.72 * night);
  } else if (!day) {
    flatSky(disc(moonDir, 288 * SKY_K, 31 * SKY_K), 0xffd9c2, 0.25 * night);
    // By day the moon is a small faint ghost (it was a big pale disc that read as a second, wrong sun); at night it is unchanged.
    flatSky(disc(moonDir, 285 * SKY_K, (11 + 11 * night) * SKY_K), 0xfff6d6, 0.14 + 0.86 * night);
  }
  if (day) {
    // Mid-morning: a small hard white sun well up in the east, inside two flat rings of glare (the cel answer to bloom).
    const el = ((lk.sunEl ?? 40) * Math.PI) / 180,
      sunDir = new pc.Vec3(
        Math.cos(el) * Math.cos(SUN_AZ),
        Math.sin(el),
        Math.cos(el) * Math.sin(SUN_AZ),
      );
    const deg = (d: number, dist: number) => Math.tan((d * Math.PI) / 180) * dist * SKY_K;
    flatSky(disc(sunDir, 279 * SKY_K, deg(9, 279)), 0xfff6d6, 0.16);
    flatSky(disc(sunDir, 276 * SKY_K, deg(5, 276)), 0xfff6d6, 0.3);
    flatSky(disc(sunDir, 271.5 * SKY_K, deg(2.4, 271.5)), 0xfffdf0);
  } else if (sunUp) {
    // Sunrise: a 6 degree disc just clear of the hills, in two flat halo bands stretched along the horizon. All three
    // sit on one bearing just beyond the far ridge (270), the sun nearest, so the blended draws sort halo first, sun last.
    const sunDir = new pc.Vec3(
      Math.cos(SUN_EL) * Math.cos(SUN_AZ),
      Math.sin(SUN_EL),
      Math.cos(SUN_EL) * Math.sin(SUN_AZ),
    );
    const deg = (d: number, dist: number) => Math.tan((d * Math.PI) / 180) * dist * SKY_K;
    flatSky(disc(sunDir, 279 * SKY_K, deg(7, 279), 3), 0xffc98a, 0.26);
    flatSky(disc(sunDir, 276 * SKY_K, deg(4.6, 276), 1.5), 0xffc98a, 0.4);
    flatSky(disc(sunDir, 271.5 * SKY_K, deg(3, 271.5)), 0xfff1c9);
  }
  const stars: Geo[] = [];
  for (let i = 0; i < 260; i++) {
    const a = hash2(i, 7) * Math.PI * 2,
      e = 0.3 + hash2(i, 31) * 1.15;
    stars.push(
      disc(
        new pc.Vec3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)),
        290 * SKY_K,
        (0.35 + hash2(i, 3) * 0.4) * SKY_K,
      ),
    );
  }
  if (night > 0.05 && !overcast) flatSky(merge(stars), 0xfff6d6, night);
  for (const p of parts) {
    sky.addChild(p);
    for (const mi of p.render!.meshInstances) mi.cull = false;
  }
  return sky;
}

// ------------------------------------------------------------------- glows
export interface GlowSpot {
  x: number;
  y: number;
  z: number;
  size: number;
  color: number;
  k?: number;
}
function glowGeo(spots: GlowSpot[]): Geo {
  const g = newGeo();
  for (const s of spots) {
    const b = g.pos.length / 3,
      c = mul(rgb(s.color), s.k ?? 1);
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      g.pos.push(s.x, s.y, s.z);
      g.nor.push(u, v, s.size);
      g.col.push(c[0], c[1], c[2]);
    }
    g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return g;
}

// ----------------------------------------------------------------- weather
const weatherVS = /* glsl */ `
  attribute vec3 aPosition; attribute vec3 aNormal;
  uniform mat4 matrix_view; uniform mat4 matrix_projection; uniform vec3 view_position;
  uniform vec3 uBox; uniform vec3 uVel; uniform vec3 uSize; uniform float uTime;
  uniform sampler2D uLightMap; uniform vec2 uLightScale; uniform vec3 uLightLv; uniform float uCover;
  varying float vFade; varying vec2 vQ;
  void main(void) {
    // Particles live in a box that wraps around the camera, so a few hundred cover the whole map.
    vec3 p = aPosition * uBox + uVel * uTime;
    p.xz += sin(uTime * 0.7 + aNormal.z * 6.283) * uSize.z;
    vec3 rel = mod(p - view_position, uBox) - 0.5 * uBox;
    vFade = (1.0 - smoothstep(0.32, 0.5, length(rel.xz) / uBox.x)) * smoothstep(0.7, 2.2, length(rel));
    vQ = aNormal.xy;
    // Rain (uCover = 1) only falls where the sky is open: the light map's red channel is "open sky" per
    // storey, so a drop under a slab, a skybridge or a roof fades out, wherever the camera stands.
    vec3 wp = view_position + rel;
    float lv = floor(max(wp.y, 0.0) / uLightLv.y);
    vec2 lp = wp.xz * uLightScale;
    lp.x = clamp(lp.x, uLightLv.z, 1.0 / uLightLv.x - uLightLv.z) + min(lv, uLightLv.x - 1.0) / uLightLv.x;
    float sky = max(step(uLightLv.x, lv), smoothstep(0.3, 0.6, texture2D(uLightMap, lp).r));
    vFade *= mix(1.0, sky, uCover);
    vec4 v = matrix_view * vec4(wp, 1.0);
    vec3 up = uSize.y > uSize.x * 2.0 ? normalize((matrix_view * vec4(uVel, 0.0)).xyz) : vec3(0.0, 1.0, 0.0);
    v.xyz += vec3(up.y, -up.x, 0.0) * aNormal.x * uSize.x + up * aNormal.y * uSize.y;
    gl_Position = matrix_projection * v;
  }`;
const weatherFS = /* glsl */ `
  varying float vFade; varying vec2 vQ; uniform vec3 uTint; uniform float uAlpha;
  void main(void) { gl_FragColor = vec4(uTint, uAlpha * vFade * (1.0 - smoothstep(0.55, 1.0, length(vQ)))); }`;

/** `cover`: 1 hides particles that are under something (rain); 0 leaves them alone (indoor dust). */
function particles(
  ctx: Ctx,
  count: number,
  box: V3,
  vel: V3,
  size: V3,
  color: number,
  cover = 0,
): pc.Entity {
  const g = newGeo();
  for (let i = 0; i < count; i++) {
    const b = g.pos.length / 3,
      x = hash2(i, 101),
      y = hash2(i, 211),
      z = hash2(i, 307),
      ph = hash2(i, 401);
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      g.pos.push(x, y, z);
      g.nor.push(u, v, ph);
    }
    g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const m = ctx.mat(
    new pc.ShaderMaterial({
      uniqueName: 'Weather',
      attributes: { aPosition: pc.SEMANTIC_POSITION, aNormal: pc.SEMANTIC_NORMAL },
      vertexGLSL: weatherVS,
      fragmentGLSL: weatherFS,
    }),
  );
  m.setParameter('uBox', box);
  m.setParameter('uVel', vel);
  m.setParameter('uSize', size);
  m.setParameter('uTint', rgb(color));
  m.setParameter('uAlpha', 0);
  m.setParameter('uCover', cover);
  m.blendType = pc.BLEND_NORMAL;
  m.depthWrite = false;
  m.cull = pc.CULLFACE_NONE;
  m.update();
  const e = meshEntity(ctx.mesh(g), m);
  for (const mi of e.render!.meshInstances) mi.cull = false;
  return e;
}

// --------------------------------------------------------------- fog puffs
/** Where a fog machine breathes out (proplooks.ts 'fogmachine'): the mouth of a nozzle, the unit way it points, how far the fog rises (m). */
export interface FogSource {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  rise: number;
}
/** Puffs per nozzle, and the seconds one lives: out of the bell, then slowly up, swelling and thinning. */
const PUFFS = 12,
  PUFF_LIFE = 7.5;
// All of it runs in the vertex shader off `uTime`: every puff is one quad of a single static mesh, looping for ever.
// aNormal = (corner.x, corner.y, seed); aUv = (rise in metres, phase); aColor.rgb = the nozzle's direction (packed).
const puffVS = /* glsl */ `
  attribute vec3 aPosition; attribute vec3 aNormal; attribute vec4 aColor; attribute vec2 aUv;
  uniform mat4 matrix_view; uniform mat4 matrix_projection; uniform vec3 view_position;
  uniform float uTime; uniform vec2 uFogRange;
  varying vec2 vQ; varying vec2 vA;
  void main(void) {
    float life = fract(uTime * ${(1 / PUFF_LIFE).toFixed(5)} + aUv.y), s = aNormal.z * 6.283, rise = aUv.x;
    vec3 dir = aColor.rgb * 2.0 - 1.0;
    // Blown out along the bell (it soon stalls), then up; a slow wander, and a lean down the wind as it climbs.
    vec3 p = aPosition + dir * (0.9 * (1.0 - exp(-life * 6.0)));
    p.y += rise * life * (0.6 + 0.4 * life);
    float w = life * life * min(1.0, rise * 0.25);
    p.xz += vec2(sin(uTime * 0.31 + s), cos(uTime * 0.23 + s * 1.7)) * (0.25 + 0.75 * life) * 0.45
          + vec2(1.5, 0.6) * w;
    float r = mix(0.26, 1.52, sqrt(life)) * (0.82 + 0.4 * aNormal.z) * min(1.0, 0.5 + rise * 0.11);
    float dist = distance(p, view_position);
    float f = clamp((dist - uFogRange.x) / (uFogRange.y - uFogRange.x), 0.0, 1.0);
    // In quickly, out slowly; fades 100% into far fog so distant plumes never float un-fogged in aerials; nothing in the camera's face.
    vA = vec2(smoothstep(0.0, 0.07, life) * (1.0 - smoothstep(0.45, 1.0, life)) * (1.0 - smoothstep(0.32, 0.95, f))
              * smoothstep(0.5, 2.5, dist), f);
    vQ = aNormal.xy;
    vec4 v = matrix_view * vec4(p, 1.0);
    v.xy += aNormal.xy * r;
    gl_Position = matrix_projection * v;
  }`;
const puffFS = /* glsl */ `
  varying vec2 vQ; varying vec2 vA; uniform vec3 uTint; uniform vec3 uFogCol; uniform float uAlpha;
  void main(void) {
    float r = length(vQ);
    if (r >= 1.0) discard;
    // Soft organic billowy mist (no hard-edged translucent disc ring) blending cleanly into distance fog.
    float wisp = 0.86 + 0.14 * sin(vQ.x * 4.2 + vQ.y * 3.1);
    float soft = pow(max(0.0, 1.0 - r), 1.85) * wisp;
    vec3 c = mix(uTint * (0.9 + 0.12 * soft), uFogCol, vA.y * 0.85);
    gl_FragColor = vec4(c, uAlpha * vA.x * soft);
  }`;
/** Every fog machine's plume as one mesh and one blended draw, animated on the GPU. */
function fogPuffs(ctx: Ctx, list: FogSource[]): pc.Entity {
  const g = newGeo();
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  list.forEach((s, k) => {
    for (let i = 0; i < PUFFS; i++) {
      const b = g.pos.length / 3,
        seed = hash2(k * 13 + i * 7, 911),
        ph = (i + hash2(k, 577) + 0.35 * hash2(i, k + 3)) / PUFFS;
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        g.pos.push(s.x, s.y, s.z);
        g.nor.push(u, v, seed);
        g.col.push(s.dx * 0.5 + 0.5, s.dy * 0.5 + 0.5, s.dz * 0.5 + 0.5);
        g.uv.push(s.rise, ph);
      }
      g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    // (The shader moves them: bounds by hand, out to the furthest a puff drifts and swells.)
    const p = [s.x, s.y, s.z];
    for (let a = 0; a < 3; a++) {
      lo[a] = Math.min(lo[a], p[a] - (a === 1 ? 1.5 : 5));
      hi[a] = Math.max(hi[a], p[a] + (a === 1 ? s.rise + 2.5 : 5));
    }
  });
  const m = ctx.mat(
    new pc.ShaderMaterial({
      uniqueName: 'FogPuff',
      attributes: {
        aPosition: pc.SEMANTIC_POSITION,
        aNormal: pc.SEMANTIC_NORMAL,
        aColor: pc.SEMANTIC_COLOR,
        aUv: pc.SEMANTIC_TEXCOORD0,
      },
      vertexGLSL: puffVS,
      fragmentGLSL: puffFS,
    }),
  );
  // Lavender mist, softened so clustered fog machines build dreamy depth without opaque stacked discs.
  m.setParameter('uTint', mul(rgb(0xc0a4ee), 1 - 0.12 * ctx.night));
  m.setParameter('uAlpha', 0.38);
  m.blendType = pc.BLEND_NORMAL;
  m.depthWrite = false;
  m.cull = pc.CULLFACE_NONE;
  m.update();
  const e = meshEntity(ctx.mesh(g), m, undefined, 'fog-puffs');
  e.render!.meshInstances[0].setCustomAabb(
    new pc.BoundingBox(
      new pc.Vec3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2),
      new pc.Vec3((hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2, (hi[2] - lo[2]) / 2),
    ),
  );
  return e;
}

/** What the world hands the atmosphere besides its halos: `fog` plumes (fog machines), `blinks` lamps that flash (a tower's beacon). */
export interface AtmoExtras {
  fog?: FogSource[];
  blinks?: GlowSpot[];
}
/** A beacon's flash: on for the first part of every `BLINK` seconds, a dull ember between (stepped, like the objective beacon). */
const BLINK = 1.7,
  BLINK_ON = 0.55;

// ------------------------------------------------------------------ public
export interface Atmo {
  update(t: number, dt: number, camX: number, camY: number, camZ: number): void;
  dispose(): void;
}

export function buildAtmosphere(ctx: Ctx, glows: GlowSpot[], extras: AtmoExtras = {}): Atmo {
  const { theme } = ctx,
    fog = rgb(theme.fog),
    s0 = rgb(theme.sky[0]),
    s1 = rgb(theme.sky[1]);
  // Tint the hemisphere light with the sky and the bounce light with the fog, keeping overall brightness.
  const tint = (base: V3, c: V3, k: number): V3 => {
    const mx = Math.max(c[0], c[1], c[2], 0.001),
      m: V3 = [1 + (c[0] / mx - 1) * k, 1 + (c[1] / mx - 1) * k, 1 + (c[2] / mx - 1) * k],
      avg = (m[0] + m[1] + m[2]) / 3;
    return [(base[0] * m[0]) / avg, (base[1] * m[1]) / avg, (base[2] * m[2]) / avg];
  };
  setFog(theme.fog, theme.fogNear, theme.fogFar);
  const lk = lookOf(ctx),
    amb = lk.amb ?? 1;
  const day = 1 - ctx.night,
    up = (c: V3, k: number): V3 => [
      c[0] * (1 + k * day) * amb,
      c[1] * (1 + k * day) * amb,
      c[2] * (1 + k * day) * amb,
    ];
  const el = ((lk.sunEl ?? 40) * Math.PI) / 180;
  const sunDir: V3 = lk.day
    ? [Math.cos(el) * Math.cos(SUN_AZ), Math.sin(el), Math.cos(el) * Math.sin(SUN_AZ)]
    : lk.sun
      ? [0.75, 1, 0.3]
      : [-0.4, 1, 0.9];
  if (lk.day) {
    // Daylight is set outright, not trimmed from the night values: a sky-blue fill from above, warm bounce off the road
    // from below, and a sun strong enough that the four shading bands read as lit side and shade side on every wall,
    // car and zombie. On open ground the two add up to about 1.15 (the shader's soft shoulder keeps pale paint off white);
    // a face turned from the sun gets about 0.7, which is the "shadow" of this look.
    setAtmosphere(
      mul(tint([0.5, 0.47, 0.46], s0, 0.2), amb),
      mul(tint([0.56, 0.6, 0.7], s1, 0.35), amb),
      [0.64, 0.57, 0.43],
      [1.02, 1.0, 0.97],
      0.25,
      {
        warm: lk.warm,
        cool: lk.cool,
        torch: lk.torch,
        sunDir,
      },
    );
  } else
    setAtmosphere(
      up(tint([0.4, 0.34, 0.5], fog, 0.4), 0.15),
      up(tint([0.56, 0.58, 0.72], mix3(s1, s0, 0.35), 0.4), 0.12),
      mul(up(tint([0.4, 0.34, 0.3], s0, 0.25), 0.45), 1 / amb),
      tint([1, 1, 1], mix3(fog, s0, 0.5), 0.1),
      0.25 + 0.75 * ctx.night,
      // With the sun up the light comes from the east, as high as the moon's did (floors keep their band).
      {
        warm: lk.warm,
        cool: lk.cool,
        torch: lk.torch,
        sunDir,
      },
    );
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
  setShade(
    aquaShade ? [aquaShade.x0, aquaShade.z0, aquaShade.x1, aquaShade.z1] : null,
    aquaShade?.k,
    aquaShade?.yRange,
    aquaShade?.indoorOnly,
  );

  const light = bakeLightMap(ctx);
  const surfaces = new pc.Texture(device, {
    name: 'Ground shadow and polish',
    width: light.width,
    height: light.height,
    format: pc.PIXELFORMAT_RG8,
    mipmaps: false,
    minFilter: pc.FILTER_LINEAR,
    magFilter: pc.FILTER_LINEAR,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE,
    addressV: pc.ADDRESS_CLAMP_TO_EDGE,
    levels: [
      surfaceAtlas(
        ctx.W,
        ctx.H,
        LM,
        closedStoreys(ctx).S,
        ctx.def.props,
        ctx.def.lamps,
        sunDir,
        !!RAINY[ctx.def.id],
      ),
    ],
  });
  ctx.textures.push(light, surfaces);
  setLightMap(light, ctx.W * T, ctx.H * T, ctx.S.levels, STOREY, surfaces);

  const sky = buildSky(ctx, fog);
  ctx.root.addChild(sky);
  if (glows.length) {
    const e = ctx.add(
      meshEntity(ctx.mesh(glowGeo(glows)), ctx.mat(makeGlow(0.55 * (0.2 + 0.8 * ctx.night)))),
    );
    for (const mi of e.render!.meshInstances) mi.cull = false;
  }
  if (extras.fog?.length) ctx.add(fogPuffs(ctx, extras.fog));
  // Flashing lamps: each a hot core and a wide halo, all in one additive mesh whose strength is stepped below.
  let blink: pc.MeshInstance | null = null;
  if (extras.blinks?.length) {
    const spots = extras.blinks.flatMap((s) => [
      { ...s, size: s.size * 0.16, k: (s.k ?? 1) * 4 },
      { ...s, size: s.size * 0.42, k: (s.k ?? 1) * 1.5 },
      s,
    ]);
    blink = ctx.add(meshEntity(ctx.mesh(glowGeo(spots)), ctx.mat(makeGlow(1)))).render!
      .meshInstances[0];
    blink.cull = false;
  }
  const rain = RAINY[ctx.def.id]
    ? ctx.add(particles(ctx, 700, [26, 16, 26], [1.2, -19, 0.6], [0.011, 0.3, 0], 0xcfc8ff, 1))
    : null;
  const dust = ctx.add(
    particles(ctx, 110, [11, 5, 11], [0.04, 0.05, 0.03], [0.011, 0.011, 0.35], 0xfff3d6),
  );
  // (Heat haze is the ripple in the sky's lowest bands only, buildSky: threads of it over the ground read as rain.)
  const closedSUp = closedStoreys(ctx).S;
  const openSkyUp = openSkyMap(ctx.def, closedSUp);
  const atriumUp = indoorAtriumMap(ctx.def, closedSUp);
  let inside = 0;
  return {
    update(t, dt, camX, camY, camZ) {
      setTime(t);
      sky.setPosition(camX, camY, camZ);
      blink?.setParameter('uAlpha', t % BLINK < BLINK_ON ? 1 : 0.1);
      // The storey the camera's owner stands on decides indoors or out (rain stops, dust motes show).
      const nd =
        ctx.S.levels > 1
          ? ctx.L.nodeAt(camX, camY - PLAYER.eye, camZ)
          : Math.max(0, Math.min(ctx.H - 1, Math.floor(camZ / T))) * ctx.W +
            Math.max(0, Math.min(ctx.W - 1, Math.floor(camX / T)));
      const f =
        ctx.S.levels > 1 ? ctx.S.look[nd] : ctx.floorOf(Math.floor(camX / T), Math.floor(camZ / T));
      const sheltered = (isIndoor(f) && !openSkyUp[nd]) || atriumUp[nd] === 1;
      inside += ((sheltered ? 1 : 0) - inside) * Math.min(1, dt * 4);
      if (rain) {
        rain.enabled = inside < 0.98;
        rain.render!.meshInstances[0].setParameter('uAlpha', 0.34 * (1 - inside));
      }
      dust.enabled = inside > 0.02;
      dust.render!.meshInstances[0].setParameter('uAlpha', 0.34 * inside);
    },
    dispose() {
      setLightMap(null);
    },
  };
}
