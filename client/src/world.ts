import { extractor, girder } from './realism/portal';
import { portal, consignment, dislodge } from './realism/cargo';
import { buildings } from './realism/buildings';
import { wagon } from './blueprints/well';
import { playhouses, facades, valance, fronts, hood, rim } from './blueprints/proscenium';
import { playbill } from './realism/playbill';
import { canopies } from './realism/canopy';
import { buildCanopy } from './blueprints/veranda';
import { desks, datum } from './blueprints/outpatients';
import { interiorFinishes } from './realism/venues';
import { indication, consoleDeck } from './blueprints/saloon';
import { board, destination } from './realism/wayboard';
import { poster } from './realism/campaign-print';
import { trials, trialRig, callHeight, callZ } from './blueprints/clinical';
import { showObjectives } from './quest-target';
import type { Point as ImpactPoint } from './realism/suspension';
import { Probe, type Contact } from './realism/contact';
import { Actuation } from './realism/actuation';
import { habitatFor } from './blueprints/shoal';
import { glazing } from './realism/partitions';
import { house } from './realism/lookingglass';
import { movie } from './realism/picturehouse';
// Turns a chapter's grid into weathered coastal scenery. Everything hangs off one
// root entity so a chapter change can tear the whole world down.
import * as pc from 'playcanvas';
import { TILE, CEIL_H, STOREY, ZT, ZTYPES } from '../../shared/constants';
import {
  F,
  hash2,
  isIndoor,
  propUnits,
  type Level,
  type Pickup,
  type Note,
  type Prop,
  type Deco,
} from '../../shared/level';
import { type Geo, box, sphere, cylinder, make, merge, trs, toMesh, inflateSmooth } from './geo';
import {
  app,
  device,
  Batch,
  DRAW,
  drawAs,
  toonMat,
  makeToon,
  makeUnlit,
  meshEntity,
  canvasTexture,
  freeTexture,
  setTint,
} from './gfx';
import { PVS } from './pvs';
import { buildCull, type CullStats, type WorldCull } from './cull';
import { supplies } from './realism/supplies';
import { archiveModel } from './realism/archive';
import { snorerAsleepGeo } from './chibi';
import { noteModel, signal } from './pickups';
import { motelLight } from './blueprints/marquee';
import { drawStoryTrail, type LookKit } from './proplooks';
import { drawShell } from './shells';
import { campaignPrint } from './realism/outdoor';
import { signAtlas } from './realism/sign-atlas';
import { SIGN_FONT, drawWaySign, drawTrail, type SignPaint } from './waysigns';
import { type Ctx, type Storeys, SLAB_T, CHUNK, nightOf, worldGrid, storeyOfY } from './worldkit';
import { t as tr } from './i18n';
import { buildStoreys } from './storeys';
import { buildArchitecture } from './arch';
import { electrics } from './realism/installation';
import { vehicle } from './realism/vehicles';
import { festivalLights } from './blueprints/strings';
import { roost } from './blueprints/roost';
import { webSpan, skylight } from './blueprints/girders';
import { markerLight, padArt } from './blueprints/landing';
import { clock, fish as marketClock, signalTower } from './blueprints/landmarks';
import { placementFor, surfaceModel } from './blueprints/surfaces';
import { shade } from './blueprints/awning';
import { mixPaint } from './realism/forge';
import { setPiece } from './blueprints/collection';
import { fixtures } from './fixtures';
import {
  deck,
  pivotArm,
  pivotStand,
  leaf,
  aperture,
  closureTone,
  type Closure,
} from './realism/closures';

import { stores, matRise, tarpaulin } from './blueprints/shelter';
import { Source } from './realism/gridlights';
import { Stock } from './realism/stock';
import { crossings } from './realism/crossings';
import { buildGround, floorColors } from './ground';
import { buildAtmosphere, type GlowSpot, type FogSource } from './atmo';
import { buildDressing, type DressStats, type ObserveDetail } from './dressing';
import { buildSideDoors } from './sidedoors';
import { AREA_STYLES } from './areas';

const T = TILE;
/** `c` with every channel scaled by `k` (clamped). */
const tone = (c: number, k: number): number => {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};
/** `c` mixed `k` of the way to white. */
const lift = (c: number, k: number): number => {
  const f = (v: number) => Math.round(v + (255 - v) * k);
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};
/**
 * What holds a 'lightbox' deco up. `backed`: there is a wall (or a tower deco) behind its middle at its height, so it
 * hangs on that. Otherwise it stands free, and `pole` says a plain 'beacon' prop's pole already carries it. `foot(lx, lz)`:
 * the height (m) a post at (lx, lz) of the sign's own frame stands on, or null where none belongs: inside a wall that
 * rises past the sign (it hangs between two piers), or over floor people walk on well below it (a deco has no collision,
 * so nothing solid-looking may come down among them: give such a sign a 'beacon' prop for its pole).
 */
export function lightboxMount(
  L: Level,
  S: Storeys,
  d: Deco,
): { backed: boolean; pole: boolean; foot(lx: number, lz: number): number | null } {
  const def = L.def,
    { W, H } = L,
    WH = W * H,
    yaw = d.rot ?? 0,
    fx = Math.sin(yaw),
    fz = Math.cos(yaw),
    ym = d.y + (d.h ?? 1) / 2;
  const cell = (x: number, z: number) => {
    const tx = Math.floor(x / T),
      tz = Math.floor(z / T);
    return tx < 0 || tz < 0 || tx >= W || tz >= H ? -1 : tz * W + tx;
  };
  const solidAt = (x: number, z: number, y: number) => {
    const c = cell(x, z);
    if (c < 0) return true;
    for (let k = 0; k < S.levels; k++) {
      const n = k * WH + c;
      if (S.wall[n] && y >= S.base[n] - 0.01 && y < S.top[n]) return true;
    }
    return false;
  };
  const bx = d.x - fx * 0.2,
    bz = d.z - fz * 0.2;
  const backed =
    solidAt(bx, bz, ym) ||
    solidAt(d.x - fx * 0.6, d.z - fz * 0.6, ym) ||
    def.decos.some((t) => {
      if (t.kind !== 'clocktower') return false;
      const r = (t.w ?? 2) / 2 + 0.6;
      return (
        Math.abs(bx - t.x) < r && Math.abs(bz - t.z) < r && ym > t.y && ym < t.y + (t.h ?? 1) + 1
      );
    });
  const cx = d.x + fx * 0.14,
    cz = d.z + fz * 0.14;
  const pole = def.props.some((p) => {
    if (p.type !== 'beacon' || p.look) return false;
    const y0 = (p.lv ?? 0) * STOREY;
    return (
      Math.hypot((p.x + p.w / 2) * T - cx, (p.z + p.d / 2) * T - cz) < 0.45 &&
      y0 <= d.y &&
      y0 + 3.2 >= d.y + 0.2
    );
  });
  return {
    backed,
    pole,
    foot(lx, lz) {
      // (The frame's +x is (cos, -sin) of its yaw, +z the way it faces.)
      const x = d.x + fz * lx + fx * lz,
        z = d.z - fx * lx + fz * lz,
        c = cell(x, z);
      if (c < 0 || solidAt(x, z, d.y + 0.05)) return null;
      let roof = -1,
        floor = -1;
      for (let k = 0; k < S.levels; k++) {
        const n = k * WH + c;
        if (S.wall[n]) {
          if (S.top[n] <= d.y + 0.05) roof = Math.max(roof, S.top[n]);
        } else if (def.floor[n] !== F.NONE && k * STOREY <= d.y + 0.05)
          floor = Math.max(floor, k * STOREY);
      }
      if (roof >= floor) return roof >= 0 && d.y - roof <= 10 ? roof : null;
      return d.y - floor <= 0.6 ? floor : null;
    },
  };
}
/** Unit ridge prism: 1 x 1 footprint, 1 tall, centred like `box()`, its ridge along z (tents, pitched roofs, a pediment). */
const prism: Geo = (() => {
  const g: Geo = { pos: [], nor: [], col: [], uv: [], idx: [] },
    k = Math.hypot(1, 0.5);
  const face = (n: number[], pts: number[][]) => {
    const b = g.pos.length / 3;
    for (const p of pts) {
      g.pos.push(p[0], p[1], p[2]);
      g.nor.push(n[0], n[1], n[2]);
      g.uv.push(0, 0);
    }
    for (let i = 1; i < pts.length - 1; i++) g.idx.push(b, b + i, b + i + 1);
  };
  face(
    [1 / k, 0.5 / k, 0],
    [
      [0.5, -0.5, 0.5],
      [0.5, -0.5, -0.5],
      [0, 0.5, -0.5],
      [0, 0.5, 0.5],
    ],
  );
  face(
    [-1 / k, 0.5 / k, 0],
    [
      [-0.5, -0.5, -0.5],
      [-0.5, -0.5, 0.5],
      [0, 0.5, 0.5],
      [0, 0.5, -0.5],
    ],
  );
  face(
    [0, 0, 1],
    [
      [-0.5, -0.5, 0.5],
      [0.5, -0.5, 0.5],
      [0, 0.5, 0.5],
    ],
  );
  face(
    [0, 0, -1],
    [
      [0.5, -0.5, -0.5],
      [-0.5, -0.5, -0.5],
      [0, 0.5, -0.5],
    ],
  );
  face(
    [0, -1, 0],
    [
      [-0.5, -0.5, -0.5],
      [0.5, -0.5, -0.5],
      [0.5, -0.5, 0.5],
      [-0.5, -0.5, 0.5],
    ],
  );
  return g;
})();
/** Lettered plates (billboards, logos, banners, lit box signs) share one atlas: pixels per metre, and the atlas width. */
const SIGN_PX = 128,
  SIGN_W = 1024;
const hex = (c: number): string => '#' + c.toString(16).padStart(6, '0');

export interface PickupView {
  def: Pickup;
  light?: pc.Entity;
  indicator?: number;
  taken: boolean;
  shown: boolean;
}
export interface NoteView {
  def: Note;
  read: boolean;
}
export interface World {
  areaName(x: number, y: number, z: number): string;
  contact(at: ImpactPoint, dir: ImpactPoint, front?: number, back?: number): Contact | null;
  L: Level;
  readonly reflectionLayer?: number;
  /** Set-dressing counts for the debug overlay and tuning. */ dressing: DressStats;
  /** Debug: how much of the static scenery is being drawn (cull.ts). */ culled(): CullStats;
  obstacle(id: number): pc.Entity | undefined;
  stockStats(): ReturnType<Stock['stats']>;
  debugHiddenStock(): ReturnType<Stock['debugHidden']>;
  /** Dev scripts (bake-cull.ts, check-cull.ts). */ cull: WorldCull;
  pickups: PickupView[];
  notes: NoteView[];
  setDoors(mask: number, instant?: boolean): void;
  /**
   * Burst room `burstId`'s side door `doorId` comes off its frame (the 'burst' event). `setDoors` does the same when that
   * door's bit turns on, so the break plays once, whichever of the two comes first.
   */
  breakDoor(doorId: number, burstId: number): void;
  setTaken(id: number, taken: boolean): void;
  setControl(id: number, position: number, indicator?: number, instant?: boolean): void;
  /** Shows the active step's items / objective marker. */
  setStep(step: number): void;
  /** The step last given to `setStep` (-1 before the first): ch5view.ts reads it for a split's switches and a carry's delivery area. */
  readonly step: number;
  setNoteRead(id: number): void;
  update(
    t: number,
    dt: number,
    camX: number,
    camY: number,
    camZ: number,
    drawAll?: boolean,
    view?: pc.Entity,
  ): void;
  dispose(): void;
}

export function buildWorld(L: Level, observeDetail?: ObserveDetail): World {
  const def = L.def,
    { W, H } = L,
    theme = def.theme;
  const root = new pc.Entity('world');
  app.root.addChild(root);
  const textures: pc.Texture[] = [],
    meshes: pc.Mesh[] = [],
    materials: pc.Material[] = [];
  /** Materials made for this chapter; destroyed in dispose(). */
  const mat = <M extends pc.Material>(m: M): M => {
    materials.push(m);
    return m;
  };
  /** Upload world-owned geometry; freed in dispose(). */
  const mesh = (g: Geo) => {
    const m = toMesh(device, g);
    meshes.push(m);
    return m;
  };
  const add = (e: pc.Entity, parent: pc.Entity = root) => {
    parent.addChild(e);
    return e;
  };
  const { S, WH, floorOf, isWall, chunks } = worldGrid(L);
  const mirrorHouse = house(def, isWall);
  const cull = buildCull(L, S, theme.fogFar, (e) => add(e), mesh, { device, meshEntity, PVS });
  const ctx: Ctx = {
    L,
    def,
    W,
    H,
    theme,
    night: nightOf(theme),
    root,
    textures,
    mesh,
    mat,
    add: (e) => add(e),
    floorOf,
    isWall,
    chunks,
    S,
    put: cull.put,
  };
  /** Additive halos (lamps, neon, shop windows), drawn as one mesh by the atmosphere. */
  const glowSpots: GlowSpot[] = [];

  // Static props, curbs and lane paint are merged per chunk.
  const batches = new Map<number, Batch>();
  const batchFor = (x: number, z: number) => {
    const k = Math.floor(z / (CHUNK * T)) * 1000 + Math.floor(x / (CHUNK * T));
    let b = batches.get(k);
    if (!b) {
      b = new Batch();
      batches.set(k, b);
    }
    return b;
  };

  const stock = new Stock();
  const { runs, suspended, racks } = buildArchitecture(ctx, glowSpots, stock); // walls, door frames, ceilings
  const ground = buildGround(ctx, batchFor, stock); // ground textures, curbs, lane paint, water
  if (S.levels > 1) buildStoreys(ctx, batchFor, floorColors(ctx.theme)); // slab edges and undersides, railings, stairs, ladders
  const sideDoors = buildSideDoors(ctx, stock); // burst-room doors and their look-alikes

  // ------------------------------------------------------------------ props
  const cube = box(),
    cyl = cylinder(14),
    cone = cylinder(10, 0, 1),
    ball = sphere(10, 7);
  const glows: Geo[] = [];
  /** Fog machines' nozzles (their plumes) and lamps that flash (a signal tower's beacon): the atmosphere animates both. */
  const fogSources: FogSource[] = [],
    blinks: GlowSpot[] = [];
  // Lettered plates: a quad each, cut from one atlas for the chapter (unlit, so painted ones are dimmed by hand at night).
  interface SignSprite {
    text: string;
    fg: number;
    bg: number;
    lit: boolean;
    pw: number;
    ph: number;
    px: number;
    py: number;
    /** A picture of its own instead of a lettered plate (way signs, waysigns.ts): transparent where it paints nothing. */
    paint?: SignPaint;
  }
  const signSprites = new Map<string, SignSprite>(),
    signQuads: { sp: SignSprite; p: number[]; k: number }[] = [];
  const paintK = 1 - 0.42 * ctx.night;
  const _sv = new pc.Vec3();
  /** A plate of `text`, `w` x `h` m, centred on `m`'s origin in its xy plane, read from the +z side. `lit`: a light box. */
  const sign = (
    text: string,
    m: pc.Mat4,
    w: number,
    h: number,
    fg: number,
    bg: number,
    lit = false,
  ): void => {
    const pw = Math.min(SIGN_W - 2, Math.round(w * SIGN_PX)),
      ph = Math.max(8, Math.round((pw * h) / w));
    const key = [text, pw, ph, fg, bg, lit].join('|');
    let sp = signSprites.get(key);
    if (!sp) signSprites.set(key, (sp = { text: tr(text), fg, bg, lit, pw, ph, px: 0, py: 0 }));
    const p: number[] = [];
    for (const [x, y] of [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ]) {
      m.transformPoint(_sv.set(x, y, 0), _sv);
      p.push(_sv.x, _sv.y, _sv.z);
    }
    signQuads.push({ sp, p, k: lit ? 1 : paintK });
  };
  /** A picture `w` x `h` m painted by `paint` (the same for every use of `key`), placed like `sign`; `k` its brightness. */
  const signArt = (
    key: string,
    m: pc.Mat4,
    w: number,
    h: number,
    paint: SignPaint,
    k: number,
  ): void => {
    const pw = Math.min(SIGN_W - 2, Math.round(w * SIGN_PX)),
      ph = Math.max(8, Math.round((pw * h) / w));
    key = `art|${key}|${pw}|${ph}`;
    let sp = signSprites.get(key);
    if (!sp)
      signSprites.set(
        key,
        (sp = { text: '', fg: 0, bg: 0, lit: k >= 1, pw, ph, px: 0, py: 0, paint }),
      );
    const p: number[] = [];
    for (const [x, y] of [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ]) {
      m.transformPoint(_sv.set(x, y, 0), _sv);
      p.push(_sv.x, _sv.y, _sv.z);
    }
    signQuads.push({ sp, p, k });
  };
  /** A thin square bar from a to b (any direction), `t` thick. */
  const strut = (
    b: Batch,
    color: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    t = 0.1,
    outline: 'box' | 'none' = 'none',
  ): void => {
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az,
      run = Math.hypot(dx, dz),
      len = Math.hypot(run, dy);
    if (len < 1e-3) return;
    // Along local x: tipped up about z, then turned about y (geo.ts `trs` applies Rx Ry Rz).
    b.add(
      cube,
      color,
      trs(
        (ax + bx) / 2,
        (ay + by) / 2,
        (az + bz) / 2,
        0,
        run < 1e-4 ? 0 : Math.atan2(-dz, dx),
        Math.atan2(dy, run),
        len,
        t,
        t,
      ),
      outline,
      0.02,
    );
  };
  const plan = fixtures(ctx);
  const { closedS, caps, areaAt, areas } = plan;
  /** What a prop's look may ask for besides its batch (proplooks.ts): a painted plate, a lamp that flashes. */
  const lookKit: LookKit = {
    sign,
    blink: (x, y, z, size, color) => blinks.push({ x, y, z, size, color }),
    glow: (g, color, m) => glows.push(make(g, color, m)),
    halo: (x, y, z, size, color, k) =>
      glowSpots.push({ x, y, z, size, color, k: k * (0.35 + 0.65 * ctx.night) }),
    night: ctx.night,
    ...plan.location,
  };
  /** Billboards with the `moonsign` look: their tubes are two meshes of their own, lit and dead (built further down). */
  const moonTubes: { off: Geo[]; on: Geo[] }[] = [];
  // Props that a vehicle shell took as its nose (areas.ts: the No. 9's bonnet) are the shell's to draw.
  const built = buildings(def, closedS);
  const installation = electrics(ctx, stock, glowSpots, plan, sideDoors.openings, suspended, racks);
  if (def.id === 'ch6b') {
    const crest = surfaceModel(valance);
    const eave = surfaceModel(hood),
      signboard = surfaceModel(rim);
    for (const { x, z, a, title, n, h, ink } of fronts) {
      const m = trs(x, STOREY, z, 0, a, 0);
      const local = (x: number, y: number, z: number) => m.clone().mul(trs(x, y, z));
      for (let j = -n; j < n; j++) {
        const u = 8 * (j + 0.5);
        const seed = hash2(x + 3 * j, z);
        const col = seed > 0.78 ? 0x355657 : seed < 0.184 ? 0x84734b : ink;
        if (seed < 0.109) continue;
        stock.place(eave, local(u, 2.57, 0), col);
        if (seed < 0.82) {
          const p = local(u + 1.273, 2.941, 1.353).getTranslation();
          installation.source(p.x, STOREY, p.z, 2.91, Source.shop, 0.42, 3, false);
        }
      }
      if (title) {
        stock.place(signboard, local(0, h - 0.081, -0.318), ink);
        signArt(
          'rooftop/' + title + ink,
          local(0, h + 1.538, -0.158),
          10.496,
          1.738,
          playbill(title, ink, false),
          0.911,
        );
      }
    }
    for (const { x, z, yaw, ink, title, night, span } of facades) {
      const model = surfaceModel(playhouses[night ? 0 : 1]);
      const m = trs(x, STOREY, z, 0, yaw, 0);
      const local = (a: number, h: number, b: number) => m.clone().mul(trs(a, h, b));
      stock.place(model, m, ink);
      signArt(
        'theatre/' + title,
        local(0, 5.049, 0.854),
        7.891,
        1.384,
        playbill(title, ink, night),
        0.976,
      );
      for (const sign of [-1, 1]) {
        for (let k = 0; k < span; k++)
          stock.place(crest, local(sign * (10.38 + k * 8), 3.739, 0), ink);
        const p = local(sign * 2.951, 3.473, 0.911).getTranslation();
        installation.source(
          p.x,
          STOREY,
          p.z,
          3.439,
          night ? Source.guard : Source.shop,
          0.841,
          3,
          false,
        );
        glowSpots.push({ x: p.x, y: p.y, z: p.z, size: 1.036, color: 0xffc075, k: 0.189 });
      }
    }
  }
  const glass = glazing();
  const placement = placementFor(stock, ctx, areaAt, caps);
  const actions = new Actuation();
  const lightFoot = new Map<number, [number, number]>();
  const tileID = (x: number, y: number, z: number) =>
    storeyOfY(y, S.levels) * WH + Math.floor(z / T) * W + Math.floor(x / T);
  const objectIds = new Map<number, number>();
  for (const p of def.pickups) if (p.kind === 'obj') objectIds.set(tileID(p.x, p.y, p.z), p.id);
  for (const p of def.props) if (!built.noses.has(p) && !vehicle(stock, p)) drawProp(p);
  for (const d of def.decos) drawDeco(batchFor(d.x, d.z), d);
  // Wall blocks that are vehicles and machines (areas.ts `Shell`: Shuttle No. 4, Bertha's cab), dressed on their own faces.
  for (const sh of built.shells)
    drawShell(
      batchFor(((sh.x0 + sh.x1 + 1) / 2) * T, ((sh.z0 + sh.z1 + 1) / 2) * T),
      sh,
      (x, z) => x >= 0 && z >= 0 && x < W && z < H && closedS.wall[sh.lv * WH + z * W + x] === 1,
      stock,
      lookKit,
    );
  for (const v of new Set(interiorFinishes(def).values())) {
    if (v.style !== 'carriage') continue;
    const x = (v.x + v.w) * T,
      z = (v.z + v.d * 0.5) * T,
      y = v.lv * STOREY,
      rx = -Math.PI / 2;
    const panel = trs(x - 0.36, y + (v.lv === 2 ? 2.818 : 2.374), z, 0, rx, 0);
    stock.place(indication, panel, v.dado);
    const n = ['04', '09', '13'][v.lv],
      name = v.lv === 1 ? 'MALLOW BAY TRANSIT' : v.name;
    signArt(
      'saloon/' + n,
      panel.clone().mul(trs(0, 0, 0.121)),
      2.533,
      0.318,
      destination(n, name),
      0.931,
    );
    if (v.lv !== 2) stock.place(consoleDeck, trs(x, y, z + (v.lv === 1 ? 1 : 2), 0, rx, 0), v.dado);
  }
  for (const b of desks(def)) {
    const { x, y, z, angle, width, index } = b;
    for (const k of [-1, 1]) {
      const mat = trs(x, y + datum, z, 0, angle, 0).mul(
        trs(0, 0, k * 0.264, 0, k > 0 ? 0 : Math.PI, 0),
      );
      signArt('department/' + index, mat, width * 0.948, 0.657, board(b), 0.831);
    }
  }
  for (const bay of trials(def)) {
    const { x, y, z, state, id } = bay;
    stock.place(
      trialRig(state),
      trs(x, y, z),
      state === 'vacant' ? 0xa16843 : state === 'working' ? 0x577973 : 0x6e6e6a,
    );
    for (const s of [-1, 1])
      sign(
        String(id).padStart(2, '0'),
        trs(x, y + callHeight, z + callZ + 0.071 * s, 0, s > 0 ? 0 : Math.PI, 0),
        0.611,
        0.399,
        state === 'vacant' ? 0xf3ad68 : 0xc2d7cd,
        0x24363e,
        state === 'working',
      );
  }
  // Decorative clutter goes into the same per-chunk batches (no extra draw calls).
  const dressing = buildDressing(ctx, batchFor, glows, glowSpots, stock, observeDetail);
  for (const b of batches.values()) {
    // As Batch.build() would, but through the culling: the hulls are the solids a few centimetres bigger.
    const solids = b.take();
    if (solids.length) cull.put(merge(solids), toonMat);
  }
  if (glows.length)
    add(meshEntity(mesh(merge(glows)), mat(drawAs(DRAW.GLOW, makeUnlit({ fog: false })))));
  if (signQuads.length) {
    const list = [...signSprites.values()];
    const { width: aw, height: ah } = signAtlas(list, device.maxTextureSize);
    const g: Geo = { pos: [], nor: [], col: [], uv: [], idx: [] };
    for (const q of signQuads) {
      const b = g.pos.length / 3,
        { sp } = q,
        u0 = sp.px / aw,
        u1 = (sp.px + sp.pw) / aw,
        v0 = sp.py / ah,
        v1 = (sp.py + sp.ph) / ah;
      for (const v of q.p) g.pos.push(v);
      for (let i = 0; i < 4; i++) g.col.push(q.k, q.k, q.k);
      g.uv.push(u0, v1, u1, v1, u1, v0, u0, v0);
      g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const tex = canvasTexture(() => {
      const cv = document.createElement('canvas');
      cv.width = aw;
      cv.height = ah;
      const c = cv.getContext('2d')!;
      for (const sp of list) {
        c.save();
        c.translate(sp.px, sp.py);
        if (sp.paint) {
          c.beginPath();
          c.rect(0, 0, sp.pw, sp.ph);
          c.clip();
          sp.paint(c, sp.pw, sp.ph);
          c.restore();
          continue;
        }
        // (A pixel of the plate's own colour all round, so the quad's edge never filters in a neighbour.)
        c.fillStyle = hex(sp.bg);
        c.fillRect(-1, -1, sp.pw + 2, sp.ph + 2);
        const e = Math.max(2, Math.round(sp.ph * 0.05));
        c.strokeStyle = sp.lit ? 'rgba(255,255,255,0.55)' : 'rgba(26,18,38,0.7)';
        c.lineWidth = e;
        c.strokeRect(e * 1.5, e * 1.5, sp.pw - e * 3, sp.ph - e * 3);
        let size = sp.ph * 0.62;
        c.font = `900 ${size}px ${SIGN_FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const tw = c.measureText(sp.text).width,
          room = sp.pw - e * 7;
        if (tw > room) {
          size *= room / tw;
          c.font = `900 ${size}px ${SIGN_FONT}`;
        }
        c.fillStyle = hex(sp.fg);
        c.fillText(sp.text, sp.pw / 2, sp.ph / 2 + size * 0.04);
        c.restore();
      }
      return cv;
    });
    textures.push(tex);
    cull.put(g, mat(drawAs(DRAW.PIECE, makeUnlit({ tex }))), true);
  }

  function drawProp(p: Prop): void {
    const units = propUnits(p);
    if (units.length > 1) {
      for (const u of units) drawProp(u);
      return;
    }
    const place = placement(p);
    const { x: cx, z: cz, len } = place;
    place.kit = lookKit;
    place.fog = fogSources;
    installation.accent(place);
    if (p.look === 'glass') {
      glass.pane(place);
      habitatFor(place);
    }
    if (p.type === 'radio') {
      const a = place.yaw + (place.area === 'laundry' ? -0.306 : 0);
      lightFoot.set(tileID(cx, place.y, cz), [
        cx + 0.81 * Math.cos(a) - 0.464 * Math.sin(a),
        cz - 0.81 * Math.sin(a) - 0.464 * Math.cos(a),
      ]);
    }
    const address = tileID(cx, place.y, cz);
    const control = objectIds.get(address);
    if (control !== undefined) place.link = (v) => actions.attach(control, v);
    const fog0 = fogSources.length;
    if (!setPiece(place))
      throw Error(
        'Unmodelled prop in ' + def.id + ' at ' + p.x + '/' + p.z + ' ' + (p.look ?? p.type),
      );

    if (place.spans) stock.place(place.spans.model, trs(place.x, place.y, place.z));
    if (p.type === 'billboard' && p.look !== 'rooftop_billboard_kit') {
      const bw = len - 0.4,
        f = (m: pc.Mat4) => trs(cx, place.y, cz, 0, place.yaw, 0).mul(m);
      if (p.look === 'moonsign') {
        moonTubes.push(motelLight(f(trs(0, 0, 0))));
        return;
      }
      // The sleep campaign and its defaced counterpart share the same plate.
      const fw = bw - 0.3,
        fh = 2.7,
        dark = ctx.night >= 0.5;
      // (`wakeup`: the same sheet with WAKE UP sprayed across it in red and the sheep's eyes painted open.)
      const wake = p.look === 'wakeup';
      signArt(
        wake ? 'snoozle-wakeup' : 'snoozle',
        f(trs(0, 3.5, 0.118)),
        fw,
        fh,
        campaignPrint(wake),
        dark ? 0.935 : paintK,
      );
      if (dark) {
        const v = f(trs(0, 3.5, 0.9)).getTranslation();
        glowSpots.push({
          x: v.x,
          y: v.y,
          z: v.z,
          size: Math.max(2.6, fw * 0.55),
          color: 0xffdcac,
          k: 0.17 * (0.35 + 0.65 * ctx.night),
        });
      }
      return;
    }

    if (place.jets || place.fixtures || place.lamp) {
      const a = place.yaw,
        sn = Math.sin(a),
        cs = Math.cos(a);
      const point = ([x, y, z]: [number, number, number]) =>
        new pc.Vec3(cx + x * cs + z * sn, place.y + y, cz + z * cs - x * sn);
      if (place.jets)
        for (const [from, to, rise = 6, steam] of place.jets) {
          const m = point(from),
            v = point(to).sub(m).normalize();
          fogSources.push({ x: m.x, y: m.y, z: m.z, dx: v.x, dy: v.y, dz: v.z, rise, steam });
        }
      if (place.fixtures)
        for (const [at, d, rgb, intensity] of place.fixtures) {
          const { x, y, z } = point(at);
          if (intensity === undefined) lookKit.blink(x, y, z, d, rgb);
          else lookKit.halo?.(x, y, z, d, rgb, intensity);
        }
      if (place.lamp) {
        const v = point([place.lamp[0], 0, place.lamp[1]]);
        lightFoot.set(address, [v.x, v.z]);
      }
    }
    if (fog0 === fogSources.length) return;
    // A fog machine's plume climbs well over the rooftops in the open; under a roof or a slab it stops short of that.
    const lv = p.lv ?? 0,
      tx = Math.floor(p.x + p.w / 2),
      tz = Math.floor(p.z + p.d / 2),
      roofed =
        isIndoor(floorOf(tx, tz, lv)) ||
        (lv + 1 < def.levels && floorOf(tx, tz, lv + 1) !== F.NONE);
    for (let i = fog0; i < fogSources.length; i++) {
      const cap = roofed ? Math.max(0.6, lv * STOREY + CEIL_H - 0.7 - fogSources[i].y) : 6;
      fogSources[i].rise = Math.min(fogSources[i].rise, cap);
    }
  }

  /** Scenery without collision (shared/level.ts Deco). 'rail' is the ground's (ground.ts). */
  function drawDeco(b: Batch, d: Deco): void {
    const yaw = d.rot ?? 0,
      w = d.w ?? 2,
      dp = d.d ?? 2,
      h = d.h ?? 1,
      text = d.text ?? '';
    /** In the piece's frame: origin (x, y, z), +z the way it faces. */
    const f = (m: pc.Mat4) => trs(d.x, d.y, d.z, 0, yaw, 0).mul(m);
    /** A point of that frame in the world. */
    const pt = (x: number, y: number, z: number): [number, number, number] => {
      const v = f(trs(x, y, z)).getTranslation();
      return [v.x, v.y, v.z];
    };
    const glow = (g: Geo, color: number, m: pc.Mat4) => glows.push(make(g, color, f(m)));
    const halo = (x: number, y: number, z: number, size: number, color: number, k: number) => {
      const [gx, gy, gz] = pt(x, y, z);
      glowSpots.push({ x: gx, y: gy, z: gz, size, color, k: k * (0.35 + 0.65 * ctx.night) });
    };
    switch (d.kind) {
      case 'waysign':
        // Spray paint, neon or a sandwich board, with its arrow (waysigns.ts).
        drawWaySign(d, { b, night: ctx.night, f, art: signArt, glow, halo });
        break;
      case 'trail': {
        // Slippers, a pillow, a gown; with a `text`, one piece of Pell's or Lou's own trail (proplooks.ts).
        const tx = Math.floor(d.x / T),
          tz = Math.floor(d.z / T),
          trailLevel = storeyOfY(d.y, S.levels),
          fl = floorOf(tx, tz, trailLevel);
        if (!text || !drawStoryTrail(b, d, fl === F.DIRT || fl === F.GRASS, lookKit, def.props))
          drawTrail(b, d, L, trailLevel);
        break;
      }
      case 'chandelier': {
        // Two brass rings of candle bulbs on a chain from the ceiling: `y` its underside, `w` its width (metres here:
        // LevelBuilder.deco turns the map's tiles into metres).
        const R = (d.w ?? 4.6) / 2,
          r2 = R * 0.6,
          BRASS = 0xc9a04a,
          // (The ceiling of the storey it hangs in, whatever the map's own storeys: the guide shows it over open ground.)
          hub = 1.1,
          top = Math.max(hub + 0.4, Math.floor(d.y / STOREY) * STOREY + CEIL_H - d.y);
        const ringOf = (rr: number, y: number, n: number, bulbs: number, k0: number) => {
          for (let i = 0; i < n; i++) {
            const a0 = (i / n) * Math.PI * 2,
              a1 = ((i + 1) / n) * Math.PI * 2,
              [ax, ay, az] = pt(Math.sin(a0) * rr, y, Math.cos(a0) * rr),
              [bx, by, bz] = pt(Math.sin(a1) * rr, y, Math.cos(a1) * rr);
            strut(b, BRASS, ax, ay, az, bx, by, bz, 0.09);
          }
          for (let i = 0; i < bulbs; i++) {
            const a = ((i + 0.5) / bulbs) * Math.PI * 2,
              x = Math.sin(a) * rr,
              z = Math.cos(a) * rr,
              dead = (i * 5 + k0) % 7 === 3; // three of the twenty are out
            b.add(cyl, BRASS, f(trs(x, y + 0.08, z, 0, 0, 0, 0.07, 0.06, 0.07)), 'none');
            b.add(cyl, 0xfff6e0, f(trs(x, y + 0.19, z, 0, 0, 0, 0.03, 0.16, 0.03)), 'none');
            if (dead)
              b.add(ball, 0x8a7a5a, f(trs(x, y + 0.32, z, 0, 0, 0, 0.06, 0.08, 0.06)), 'none');
            else glow(ball, 0xffe9b0, trs(x, y + 0.32, z, 0, 0, 0, 0.06, 0.08, 0.06));
          }
        };
        ringOf(R, 0.6, 12, 12, 0);
        ringOf(r2, 0.2, 12, 8, 2);
        b.add(cyl, 0x2b2540, f(trs(0, (hub + top) / 2, 0, 0, 0, 0, 0.03, top - hub, 0.03)), 'none');
        b.add(ball, BRASS, f(trs(0, hub, 0, 0, 0, 0, 0.2, 0.24, 0.2)), 'smooth', 0.02);
        b.add(ball, BRASS, f(trs(0, 0.2, 0, 0, 0, 0, 0.14, 0.2, 0.14)), 'smooth', 0.015);
        b.add(cyl, BRASS, f(trs(0, (hub + 0.2) / 2, 0, 0, 0, 0, 0.04, hub - 0.2, 0.04)), 'none');
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 12,
            sx = Math.sin(a),
            sz = Math.cos(a),
            [hx, hy, hz] = pt(0, hub, 0),
            [ox, oy, oz] = pt(sx * R, 0.6, sz * R),
            [ix, iy, iz] = pt(sx * r2, 0.2, sz * r2),
            [cx2, cy2, cz2] = pt(0, 0.25, 0);
          strut(b, BRASS, hx, hy, hz, ox, oy, oz, 0.07);
          strut(b, BRASS, cx2, cy2, cz2, ix, iy, iz, 0.06);
          strut(b, BRASS, ix, iy, iz, ox, oy, oz, 0.05);
          // A pale drop under each arm.
          b.add(
            cone,
            0xe6d8ff,
            f(trs(sx * R * 0.8, 0.26, sz * R * 0.8, Math.PI, 0, 0, 0.07, 0.24, 0.07)),
            'none',
          );
        }
        halo(0, 0.5, 0, Math.max(2.4, R * 1.4), 0xffd9a0, 0.5);
        break;
      }
      case 'sign': {
        // The curved screen and its translated title card belong to
        // the stage below it. Suppress the original flat sign here.
        if (text === movie && def.id === 'ch2') break;
        if (text === 'MBR 4471' && def.id === 'ch3') break; // fixed to the frame in hillline.ts
        // A painted plate against a surface: `color` the lettering, `color2` the plate.
        const bg = d.color2 ?? 0x2b2540;
        b.add(
          cube,
          tone(bg, 0.7),
          f(trs(0, h / 2, -0.03, 0, 0, 0, w + 0.14, h + 0.14, 0.08)),
          'box',
          0.02,
        );
        sign(text, f(trs(0, h / 2, 0.026)), w, h, d.color ?? 0xfff1c9, bg);
        break;
      }
      case 'junctionbox': {
        // A wall cabinet over the floor at `y`, its base 0.8 m up: the door hanging open on its left edge, four fuse
        // sockets inside (three brass fuses in, the fourth empty with a red ring), a conduit up the wall, a nameplate under it.
        const GREY = 0x9a98ac,
          DK = 0x2b2540,
          BRASS = 0xc9a04a,
          on = (c: number, x: number, y: number, z: number, r: number, t: number) =>
            b.add(cyl, c, f(trs(x, y, z, Math.PI / 2, 0, 0, r, t, r)), 'none');
        b.add(cube, GREY, f(trs(0, 1.4, 0.15, 0, 0, 0, 0.9, 1.2, 0.3)), 'box', 0.02);
        b.add(cube, DK, f(trs(0, 1.4, 0.3, 0, 0, 0, 0.8, 1.1, 0.012)), 'none');
        [-0.27, -0.09, 0.09, 0.27].forEach((x, i) => {
          if (i === 2) {
            on(0xff4d5e, x, 1.62, 0.31, 0.085, 0.012);
            on(0x14101f, x, 1.62, 0.315, 0.058, 0.012);
          } else {
            on(0x54506e, x, 1.62, 0.31, 0.08, 0.012);
            on(BRASS, x, 1.62, 0.33, 0.058, 0.05);
          }
        });
        // (A bus bar under the sockets, and cables down from it into the cabinet's floor.)
        b.add(cube, 0x8f93a8, f(trs(0, 1.4, 0.31, 0, 0, 0, 0.66, 0.05, 0.012)), 'none');
        for (const [x, c] of [
          [-0.22, 0xff4d5e],
          [-0.02, 0xffd43b],
          [0.2, 0x4f7fe0],
        ])
          b.add(cube, c, f(trs(x, 1.13, 0.31, 0, 0, 0, 0.035, 0.5, 0.012)), 'none');
        // The door, swung back on its hinges (reader's left), a yellow warning plate on both of its sides.
        const hinge = f(trs(-0.45, 1.4, 0.3, 0, -(135 * Math.PI) / 180, 0));
        b.add(
          cube,
          GREY,
          hinge.clone().mul(trs(0.43, 0, 0, 0, 0, 0, 0.86, 1.16, 0.04)),
          'box',
          0.015,
        );
        for (const s of [-1, 1]) {
          b.add(
            cube,
            0xffd43b,
            hinge.clone().mul(trs(0.43, 0.2, s * 0.024, 0, 0, 0, 0.2, 0.2, 0.012)),
            'none',
          );
          b.add(
            cube,
            DK,
            hinge.clone().mul(trs(0.43, 0.2, s * 0.03, 0, 0, 0.5, 0.03, 0.13, 0.008)),
            'none',
          );
        }
        b.add(cube, DK, hinge.clone().mul(trs(0.78, 0, 0.03, 0, 0, 0, 0.04, 0.16, 0.03)), 'none');
        // Conduit to 3.6 m, on two saddles.
        b.add(cyl, 0x6f7388, f(trs(0.22, 2.8, 0.05, 0, 0, 0, 0.03, 1.6, 0.03)), 'smooth', 0.012);
        for (const y of [2.5, 3.3])
          b.add(cube, 0x54506e, f(trs(0.22, y, 0.045, 0, 0, 0, 0.14, 0.05, 0.09)), 'none');
        b.add(cube, tone(DK, 0.7), f(trs(0, 0.64, 0.02, 0, 0, 0, 0.96, 0.26, 0.04)), 'box', 0.012);
        sign(
          text || 'JUNCTION BOX',
          f(trs(0, 0.64, 0.046)),
          0.9,
          0.2,
          d.color ?? 0xfff1c9,
          d.color2 ?? DK,
        );
        break;
      }
      case 'critters':
        roost(stock, d, def.id);
        break;
      case 'sleeper': {
        // Big Lou, fast asleep: the Snorer at his own scale, static, with a smooth ink hull like the other round props.
        // (The model faces -Z; a Deco's `rot` 0 faces +z.)
        const g = make(
          snorerAsleepGeo(),
          undefined,
          f(trs(0, 0, 0, 0, Math.PI, 0, ZTYPES[ZT.SNORER].scale)),
        );
        b.raw(g, inflateSmooth(make(g), 0.035));
        break;
      }
      case 'lightbox': {
        // A lit box sign standing 0.3 m off the surface.
        const bg = d.color2 ?? 0xe03131;
        b.add(
          cube,
          0x2b2540,
          f(trs(0, h / 2, 0.14, 0, 0, 0, w + 0.18, h + 0.18, 0.3)),
          'box',
          0.025,
        );
        sign(text, f(trs(0, h / 2, 0.306)), w, h, d.color ?? 0xffffff, bg, true);
        halo(0, h / 2, 0.7, Math.max(1.6, w * 0.5), bg, 0.5);
        // Not on a wall (a rooftop sign, a sign on a pole): a ribbed service back, and posts down to what it stands on.
        const mt = lightboxMount(L, S, d);
        if (mt.backed) break;
        // (Standing free, it is read from behind too: the same lit face on its back, between the posts' rails.)
        const STEEL = 0x4a4660;
        sign(text, f(trs(0, h / 2, -0.026, 0, Math.PI, 0)), w, h, d.color ?? 0xffffff, bg, true);
        halo(0, h / 2, -0.42, Math.max(1.6, w * 0.5), bg, 0.5);
        for (const k of [0.02, 0.98])
          b.add(cube, 0x54506e, f(trs(0, h * k, -0.06, 0, 0, 0, w + 0.08, 0.07, 0.05)), 'none');
        if (mt.pole) break; // on a beacon's pole already
        const n = w < 1.6 ? 1 : w > 5 ? 3 : 2,
          t = w < 1.6 ? 0.1 : w * h > 6 ? 0.2 : 0.14,
          a = w / 2 - 0.25 - t / 2,
          zp = -0.08 - t / 2,
          ink = t >= 0.14 ? 'box' : 'none';
        let low = Infinity,
          stood = 0;
        for (let i = 0; i < n; i++) {
          const x = n === 1 ? 0 : -a + (2 * a * i) / (n - 1),
            fy = mt.foot(x, zp);
          if (fy === null) continue;
          const drop = d.y - fy;
          low = Math.min(low, drop);
          stood++;
          b.add(cube, STEEL, f(trs(x, (h - drop) / 2, zp, 0, 0, 0, t, h + drop, t)), ink, 0.015);
          if (drop > 0.1)
            b.add(
              cube,
              0x2b2540,
              f(trs(x, 0.04 - drop, zp, 0, 0, 0, t + 0.22, 0.08, t + 0.22)),
              'none',
            );
          // A raking stay behind each post of a big sign, where the same roof carries on for its foot.
          const run = Math.min(1.8, (drop + h * 0.7) * 0.45),
            gy = n > 1 && drop + h >= 2.5 ? mt.foot(x, zp - run) : null;
          if (gy !== null && Math.abs(gy - fy) < 0.3) {
            const [ax, ay, az] = pt(x, h * 0.7, zp),
              [gx, , gz] = pt(x, 0, zp - run);
            strut(b, STEEL, ax, ay, az, gx, fy + 0.04, gz, t * 0.6);
          }
        }
        if (stood === n && n > 1 && low > 1.2)
          b.add(cube, STEEL, f(trs(0, -low * 0.45, zp, 0, 0, 0, 2 * a, t * 0.6, t * 0.6)), 'none');
        break;
      }
      case 'marquee': {
        // A cinema marquee: a box out from the wall, a lit title panel on its front and a row of bulbs under its edges.
        const c = d.color ?? 0xc8324b;
        b.add(cube, c, f(trs(0, h / 2, dp / 2, 0, 0, 0, w, h, dp)));
        b.add(
          cube,
          tone(c, 0.7),
          f(trs(0, h + 0.06, dp / 2, 0, 0, 0, w + 0.16, 0.12, dp + 0.1)),
          'box',
          0.02,
        );
        b.add(
          cube,
          tone(c, 0.7),
          f(trs(0, 0.02, dp / 2, 0, 0, 0, w + 0.16, 0.12, dp + 0.1)),
          'box',
          0.02,
        );
        if (text)
          sign(
            text,
            f(trs(0, h / 2 + 0.03, dp + 0.012)),
            w - 0.6,
            h - 0.5,
            0xc8324b,
            0xfff1e0,
            true,
          );
        for (let i = 0, n = Math.max(2, Math.round(w / 0.5)); i <= n; i++)
          glow(ball, 0xffe066, trs(-w / 2 + (i * w) / n, -0.1, dp + 0.02, 0, 0, 0, 0.075));
        for (let i = 1, n = Math.max(1, Math.round(dp / 0.5)); i < n; i++)
          for (const sx of [-1, 1])
            glow(ball, 0xffe066, trs(sx * (w / 2 + 0.02), -0.1, (i * dp) / n, 0, 0, 0, 0.075));
        for (let x = -w / 2 + 1.5; x < w / 2; x += 3) halo(x, -0.1, dp + 0.3, 1.5, 0xffe066, 0.45);
        break;
      }
      case 'poster': {
        const { key, paint, lit, colour } = poster(def.id, d);
        const lip = lit ? 0.064 : 0.013;
        b.add(
          cube,
          lit ? 0x343b3b : 0xb8b097,
          f(trs(0, h / 2, 0.056, 0, 0, 0, w, h, 0.116)),
          'box',
          0.01,
        );
        if (lit)
          for (const s of [-1, 1]) {
            b.add(
              cube,
              0x847e68,
              f(trs((w - lip) * 0.5 * s, h / 2, 0.118, 0, 0, 0, 0.022, h - 0.035, 0.031)),
              'none',
            );
            b.add(
              cube,
              0x53504a,
              f(trs(0, h / 2 + s * (h - lip) * 0.5, 0.124, 0, 0, 0, w - 0.022, 0.028, 0.045)),
              'none',
            );
          }
        signArt(
          key,
          f(trs(0, h / 2, 0.123)),
          w - lip * 1.71,
          h - lip * 1.71,
          paint,
          lit ? 0.964 : paintK,
        );
        if (lit) {
          halo(0, h / 2, 0.35, 1.47, colour, 0.192);
          const [wx, y, wz] = pt(0, h / 2, 0.341);
          const floor = Math.floor((d.y + 0.03) / STOREY) * STOREY;
          installation.source(
            wx,
            floor,
            wz,
            y - floor,
            colour === 0xabbedd ? Source.aqua : Source.shop,
            0.192,
            0,
            false,
          );
        }
        break;
      }
      case 'facade': {
        // A taller block of a building behind a frontage: rows of windows (a few lit), a parapet, a roof-top plant box.
        const c = d.color ?? 0x7f6f9a;
        b.add(cube, c, f(trs(0, h / 2, 0, 0, 0, 0, w, h, dp)), 'box', 0.04);
        b.add(
          cube,
          tone(c, 0.78),
          f(trs(0, h + 0.15, 0, 0, 0, 0, w + 0.3, 0.3, dp + 0.3)),
          'box',
          0.03,
        );
        if (dp >= 3)
          b.add(
            cube,
            tone(c, 0.7),
            f(trs(w * 0.2, h + 0.9, 0, 0, 0, 0, w * 0.25, 1.2, dp * 0.4)),
            'box',
            0.03,
          );
        const cols = Math.max(2, Math.floor(w / 2.6)),
          rows = Math.max(1, Math.floor((h - 1.5) / 2.6));
        for (let r = 0; r < rows; r++)
          for (let i = 0; i < cols; i++) {
            const x = -w / 2 + ((i + 0.5) * w) / cols,
              y = h - 1.6 - r * 2.6,
              lit = hash2(Math.round(d.x) + i * 7, Math.round(d.z) + r * 13) < 0.3 * ctx.night;
            b.add(
              cube,
              tone(c, 0.72),
              f(trs(x, y, dp / 2 + 0.012, 0, 0, 0, 1.5, 1.6, 0.03)),
              'none',
            );
            if (lit) glow(cube, 0xffe9b0, trs(x, y, dp / 2 + 0.035, 0, 0, 0, 1.3, 1.4, 0.02));
            else
              b.add(cube, 0x3b3a66, f(trs(x, y, dp / 2 + 0.03, 0, 0, 0, 1.3, 1.4, 0.02)), 'none');
          }
        break;
      }
      case 'helipad': {
        // A painted landing circle `w` across with a block H, and perimeter lights alternating green and amber.
        const R = w / 2;
        stock.place(surfaceModel(padArt()), f(trs(0, 0, 0, 0, 0, 0, w / 10, 1, w / 10)));
        for (let i = 0, n = 12; i < n; i++) {
          const a = (i / n) * Math.PI * 2,
            x = Math.sin(a) * (R + 0.6),
            z = Math.cos(a) * (R + 0.6),
            c = i % 2 ? 0xffd43b : 0x63e6be;
          stock.place(surfaceModel(markerLight(i % 2 === 0)), f(trs(x, 0, z, 0, a, 0)));
          halo(x, 0.2, z, 0.9, c, 0.5);
        }
        break;
      }
      case 'atrium':
        skylight(stock, glass, d, def.id);
        break;
      case 'lanterns':
        festivalLights(stock, d, def.id, glowSpots, ctx.night);
        break;
      case 'canopy': {
        const roof = canopies(def).get(d);
        if (!roof) break;
        const { x, z, x1, z1, y, kind } = roof;
        if (kind === 'station') {
          buildCanopy(stock, roof);
          break;
        }
        const pier = kind === 'pier' || kind === 'band';
        const thickness = pier ? 0.179 : kind === 'stop' ? 0.261 : 0.428;
        b.add(
          cube,
          pier ? 0x584537 : 0x6e716c,
          trs(
            (x + x1) * 0.5,
            y + thickness * 0.5,
            (z + z1) * 0.5,
            0,
            0,
            0,
            x1 - x + 0.297,
            thickness,
            z1 - z + 0.297,
          ),
          'none',
        );
        buildCanopy(stock, roof);
        break;
      }
      case 'awning': {
        // Shop anchors are at the lintel. A low roof over a free-standing
        // stall has posts and is supported at ground level.
        const y = Math.floor((d.y + 0.01) / STOREY) * STOREY;
        const attached = d.y - y > 2.42,
          colour = mixPaint(0x433b34, d.color ?? 0x7d3431, 0.538);
        if (attached) {
          const n = Math.max(1, Math.round(w / 2)),
            span = w / n;
          const canvas = surfaceModel(shade('apron'));
          for (let j = 0; j < n; j++)
            stock.place(
              canvas,
              f(trs((j + 0.5) * span - w / 2, -0.822, -0.152, 0, 0, 0, span * 0.5, 1, dp / 2.8)),
              colour,
            );
        } else {
          const depth = dp + 1.3;
          stock.place(
            surfaceModel(shade('stall')),
            trs(d.x, y, d.z, 0, yaw, 0, w / 6, 1, depth / 3.41),
            colour,
          );
          for (const side of [-1, 1]) {
            for (const sx of [-1, 1]) {
              const [x, , z] = pt(sx * w * 0.279, 0, depth * 0.373 * side);
              installation.source(x, y, z, 2.107, Source.shop, 0.391, 0, false);
              glowSpots.push({ x, y: y + 2.103, z, size: 0.826, color: 0xffbe73, k: 0.197 });
            }
          }
        }
        break;
      }
      case 'portico': {
        // A civic portico `w` wide: four 0.8 m columns `h` tall, an entablature and a pediment, and a banner hung between them.
        const c = d.color ?? 0xd6cde0;
        for (let i = 0; i < 4; i++) {
          const x = -w / 2 + (i * w) / 3;
          b.add(cyl, c, f(trs(x, h / 2, 0, 0, 0, 0, 0.4, h, 0.4)), 'smooth', 0.025);
          b.add(cube, tone(c, 0.86), f(trs(x, h - 0.16, 0, 0, 0, 0, 1.1, 0.32, 1.1)), 'box', 0.02);
        }
        b.add(cube, tone(c, 0.94), f(trs(0, h + 0.4, 0, 0, 0, 0, w + 1.8, 0.8, 1.7)), 'box', 0.035);
        b.add(cube, tone(c, 0.8), f(trs(0, h + 0.86, 0, 0, 0, 0, w + 2.1, 0.14, 1.9)), 'none');
        b.add(prism, c, f(trs(0, h + 0.93 + 1.2, 0, 0, 0, 0, w + 2.1, 2.4, 1.5)), 'box', 0.035);
        b.add(
          cyl,
          tone(c, 0.8),
          f(trs(0, h + 1.75, 0.76, Math.PI / 2, 0, 0, 0.6, 0.03, 0.6)),
          'none',
        );
        if (text) {
          const bw = w * 0.82,
            bh = 1.5,
            by = h - 2.6;
          // (0.9 m out from the columns' line: clear of the plinths' capitals it hangs past.)
          b.add(
            cube,
            d.color2 ?? 0xff7ac8,
            f(trs(0, by, 0.9, 0, 0, 0, bw + 0.3, bh + 0.24, 0.05)),
            'box',
            0.025,
          );
          sign(text, f(trs(0, by, 0.94)), bw, bh, 0xfff6e0, d.color2 ?? 0xff7ac8, true);
          for (const sx of [-1, 1])
            strut(
              b,
              0x2b2840,
              ...pt(sx * (bw / 2 + 0.1), by + bh / 2 + 0.1, 0.9),
              ...pt(sx * (bw / 2 + 0.5), h + 0.1, 0.8),
              0.04,
            );
          halo(0, by, 1.6, 4.5, d.color2 ?? 0xff7ac8, 0.3);
        }
        break;
      }
      case 'clocktower': {
        if (text) {
          stock.place(surfaceModel(signalTower), f(trs(0, 0, 0)), d.color ?? 0xe3ddc4);
          const [x, y, z] = pt(0, h + 2.75, 0);
          blinks.push({ x, y, z, size: 3.4, color: 0xff3344 });
          for (let i = 0; i < 4; i++) {
            const a = i * Math.PI * 0.5;
            halo(2.796 * Math.sin(a), 11.848, 2.796 * Math.cos(a), 2.074, 0xee4021, 0.312);
            halo(
              3.102 * Math.sin(a + 0.28),
              14.827,
              3.102 * Math.cos(a + 0.28),
              2.87,
              0xffce7e,
              0.237,
            );
          }
        } else {
          // The island's masonry base belongs to the solid support. The
          // fish market turret is a single, non-colliding roof ornament.
          const market = h < 7;
          stock.place(
            surfaceModel(market ? marketClock : clock),
            f(trs(0, market ? 0 : h - 7.844, 0)),
          );
          for (let i = 0; i < 4; i++) {
            const a = i * Math.PI * 0.5;
            halo(
              (w * 0.5 + 0.414) * Math.sin(a),
              h - 2.213,
              (w * 0.5 + 0.414) * Math.cos(a),
              market ? 2.04 : 2.64,
              0xffcf81,
              0.231,
            );
          }
        }
        break;
      }
      case 'flatdeck': {
        wagon(stock, d, (x, y, z) => {
          installation.source(x, y, z, 0.812, Source.shop, 0.558, 0, false);
          glowSpots.push({ x, y: y + 0.791, z, size: 1.118, color: 0xffb45f, k: 0.218 });
        });
        break;
      }
      case 'truss':
        webSpan(stock, d, def.id);
        break;
      case 'hurdle': {
        // Non-colliding Snoozeland equestrian / counting-sheep jumping fence (ch6b Parade Plaza):
        // supports centered (x, z, w, rot) or end-to-end (x, z) -> (x1, z1). Zero collision so sheep leap cleanly over.
        const hasEnd = d.x1 !== undefined || d.z1 !== undefined;
        const x1 = d.x1 ?? d.x,
          z1 = d.z1 ?? d.z;
        const mx = hasEnd ? (d.x + x1) / 2 : d.x,
          mz = hasEnd ? (d.z + z1) / 2 : d.z;
        const span = hasEnd ? Math.hypot(x1 - d.x, z1 - d.z) : Math.max(2, d.w ?? 6);
        const ang = hasEnd ? Math.atan2(-(z1 - d.z), x1 - d.x) : (d.rot ?? 0);
        const topH = d.h ?? 0.55,
          stripeC = d.color ?? 0xf08fb2,
          cream = 0xfff3d6,
          gold = 0xffd43b;
        const hf = (m: pc.Mat4) => trs(mx, d.y, mz, 0, ang, 0).mul(m);
        const ca = Math.cos(ang),
          sa = Math.sin(ang);
        const hbAt = (lx: number) => batchFor(mx + lx * ca, mz - lx * sa);
        // Jump standards at both ends (+ intermediate support if wide)
        const posts = span > 8 ? [-span / 2, 0, span / 2] : [-span / 2, span / 2];
        for (const px of posts) {
          const hb = hbAt(px);
          hb.add(cube, cream, hf(trs(px, 0.06, 0, 0, 0, 0, 0.28, 0.12, 0.56)), 'box', 0.015);
          hb.add(cube, cream, hf(trs(px, 0.42, 0, 0, 0, 0, 0.16, 0.72, 0.18)), 'box', 0.015);
          hb.add(cube, stripeC, hf(trs(px, 0.42, 0, 0, 0, 0, 0.18, 0.14, 0.2)), 'none');
          hb.add(ball, gold, hf(trs(px, 0.84, 0, 0, 0, 0, 0.11, 0.11, 0.11)), 'smooth', 0.012);
        }
        // Twin horizontal striped equestrian jump poles (lower & topH = 0.55 m)
        const nSeg = Math.max(4, Math.round(span / 0.85)),
          segL = span / nSeg;
        for (const py of [topH * 0.5, topH]) {
          for (let i = 0; i < nSeg; i++) {
            const sx = -span / 2 + (i + 0.5) * segL;
            hbAt(sx).add(
              cyl,
              i % 2 === 0 ? 0xffffff : stripeC,
              hf(trs(sx, py, 0, 0, 0, Math.PI / 2, 0.055, segL + 0.01, 0.055)),
              'smooth',
              0.01,
            );
          }
        }
        // Centre Snoozle gold star crest plaque on top rail
        hbAt(0).add(
          cube,
          gold,
          hf(trs(0, topH + 0.02, 0, 0, 0, Math.PI / 4, 0.22, 0.22, 0.14)),
          'box',
          0.012,
        );
        break;
      }
    }
  }

  // ------------------------------------------------------------------ doors
  const leafMat = mat(drawAs(DRAW.DOOR, makeToon({ guide: true })));
  const moving = (parent: pc.Entity, g: Geo) => add(meshEntity(mesh(g), leafMat), parent);
  /**
   * Hinged doors swing instead of sliding. Each hinge is a pivot whose local +z is the moving part's
   * length; `closed` and `open` are its two rotations, blended by the view's progress.
   */
  interface Hinge {
    pivot: pc.Entity;
    closed: pc.Quat;
    open: pc.Quat;
  }
  const yawed = (yaw: number, pitch: number): pc.Quat =>
    new pc.Quat().mul2(
      new pc.Quat().setFromEulerAngles(0, yaw, 0),
      new pc.Quat().setFromEulerAngles(pitch, 0, 0),
    );
  const hingesFor = (d: (typeof def.doors)[number], root: pc.Entity, base: number): Hinge[] => {
    const alongX = d.x1 - d.x0 >= d.z1 - d.z0;
    const w = (d.x1 - d.x0 + 1) * T,
      dd = (d.z1 - d.z0 + 1) * T;
    if (d.kind === 'bridge') {
      // A bascule leaf hinged on the gap's near edge: raised it stands upright, lowered it lies on the deck
      // across the gap (a hair proud of it, so the two never share a plane).
      const len = alongX ? dd : w,
        wid = alongX ? w : dd;
      const pivot = add(new pc.Entity('leaf'), root);
      pivot.setPosition(d.x0 * T + (alongX ? w / 2 : 0), base, d.z0 * T + (alongX ? 0 : dd / 2));
      const cx = (d.x0 + d.x1 + 1) * T * 0.5,
        cz = (d.z0 + d.z1 + 1) * T * 0.5;
      const rail = def.decos.some(
        (a) =>
          a.kind === 'rail' &&
          a.z1 !== undefined &&
          a.x1 !== undefined &&
          Math.abs(a.y - base) < 0.01 &&
          Math.min(a.x, a.x1) <= cx &&
          Math.max(a.x, a.x1) >= cx &&
          Math.min(a.z, a.z1) <= cz &&
          Math.max(a.z, a.z1) >= cz,
      );
      moving(pivot, deck(wid, len, rail));
      const yaw = alongX ? 0 : 90;
      return [{ pivot, closed: yawed(yaw, -90), open: yawed(yaw, 0) }];
    }
    // Boom gate: a post at each end of the opening, an arm from each meeting in the middle; they swing up.
    const L = alongX ? w : dd,
      out: Hinge[] = [],
      armY = 1.05;
    for (const end of [0, 1]) {
      const sgn = end ? -1 : 1,
        off = 0.3;
      const px = alongX ? d.x0 * T + (end ? w - off : off) : d.x0 * T + w / 2;
      const pz = alongX ? d.z0 * T + dd / 2 : d.z0 * T + (end ? dd - off : off);
      const stand = moving(root, pivotStand(armY));
      stand.setPosition(px, base, pz);
      if (alongX) stand.setEulerAngles(0, 90, 0);
      const pivot = add(new pc.Entity('arm'), root);
      pivot.setPosition(px, base + armY, pz);
      const len = L / 2 - off - 0.05;
      moving(pivot, pivotArm(len));
      const yaw = alongX ? (sgn > 0 ? 90 : -90) : sgn > 0 ? 0 : 180;
      out.push({ pivot, closed: yawed(yaw, 0), open: yawed(yaw, -82) });
    }
    return out;
  };
  // (Burst-room side doors are not here: sidedoors.ts draws them, with their look-alikes.)
  // A 'boss' door is no door: the bulk of a boss lying in the way (the Snorer, docs/ch5-contract.md). Nothing is drawn for it.
  const doorViews = def.doors
    .filter((d) => d.kind !== 'side' && d.kind !== 'boss' && !d.look)
    .map((d) => {
      const w = (d.x1 - d.x0 + 1) * T,
        dd = (d.z1 - d.z0 + 1) * T;

      if (d.kind === 'bridge' || d.kind === 'boom') {
        const e = add(new pc.Entity(d.kind));
        const base = (d.lv ?? 0) * STOREY;
        const hinges = hingesFor(d, e, base);
        // Seconds for a full swing: the drawbridge takes its time, the boom flicks up.
        const secs = d.kind === 'bridge' ? 7 : 1.8;
        const v = {
          d,
          e,
          x: 0,
          z: 0,
          base,
          slide: new Float32Array(4),
          h: CEIL_H,
          y: CEIL_H / 2,
          open: false,
          hinges,
          p: 0,
          secs,
        };
        for (const h of hinges) h.pivot.setLocalRotation(h.closed);
        return v;
      }
      // With storeys the door stops 3 cm under the floor above (at the hung ceiling): its top on that floor flickered.
      const dh = S.levels > 1 ? 0.03 : 0;
      const lv = d.lv ?? 0,
        base = lv * STOREY;
      // Its height: a storey, or in a wall lower than that (a bus, a hut, a locomotive cab, a fence) the wall's own, so it
      // does not stand up over the roof. Read off the walls at the two ends of the doorway.
      let dhh = CEIL_H - dh;
      {
        const alongX = d.x1 - d.x0 >= d.z1 - d.z0;
        const jamb = (cx: number, cz: number): void => {
          if (cx < 0 || cz < 0 || cx >= W || cz >= H) return;
          const n = lv * WH + cz * W + cx,
            top = closedS.top[n] - base;
          if (closedS.wall[n] === 1 && top < CEIL_H - 0.01)
            dhh = Math.min(dhh, Math.max(2, top - 0.02));
        };
        if (alongX)
          for (let cz = d.z0; cz <= d.z1; cz++) {
            jamb(d.x0 - 1, cz);
            jamb(d.x1 + 1, cz);
          }
        else
          for (let cx = d.x0; cx <= d.x1; cx++) {
            jamb(cx, d.z0 - 1);
            jamb(cx, d.z1 + 1);
          }
      }
      const x = ((d.x0 + d.x1 + 1) / 2) * T,
        z = ((d.z0 + d.z1 + 1) / 2) * T;
      const kind = d.kind as Closure;
      const len = Math.max(w, dd),
        tone = closureTone(kind, d.id + Math.floor(x * 2) + Math.floor(z));
      const frame = add(
        meshEntity(mesh(aperture(kind, len, dhh, tone)), leafMat, undefined, 'door-surround'),
      );
      const route =
        kind === 'shutter'
          ? built.shells.find(
              (s) =>
                (s.kind === 'bus' || s.kind === 'saloon') &&
                s.lv === (d.lv ?? 0) &&
                d.x0 >= s.x0 &&
                d.x1 <= s.x1 &&
                d.z0 >= s.z0 &&
                d.z1 <= s.z1,
            )?.route
          : undefined;
      const e = add(
        meshEntity(
          mesh(leaf(kind, len, dhh, tone, true, route)),
          leafMat,
          undefined,
          kind + '-leaf',
        ),
      );
      for (const part of [frame, e]) {
        part.setPosition(x, base, z);
        if (w < dd) part.setEulerAngles(0, 90, 0);
      }
      const slide = new Float32Array([
        kind === 'shutter' ? 1 : kind === 'lift' ? 2 : 3,
        0,
        dhh,
        len * 0.5,
      ]);
      e.render!.meshInstances[0].setParameter('uSlide', slide);
      const v = {
        d,
        e,
        x,
        z,
        base,
        slide,
        h: dhh,
        y: CEIL_H / 2,
        open: false,
        hinges: [] as Hinge[],
        p: 0,
        secs: 0,
      };
      return v;
    });
  // A closed boss gate stops sight as well as travel. Keep the bundles
  // together in the same local doorway frame until the room releases it.
  const bossPiles = def.doors
    .filter((d) => d.kind === 'boss')
    .map((d) => {
      const frame = portal(d);
      // The east mouth is roofed for seven tiles. Leave the middle
      // open for the fan-gallery view of the encounter and the high
      // frames of the parked vehicles. Lamps feed the clustered pass.
      const yaw = (frame.yaw * Math.PI) / 180,
        high = CEIL_H - SLAB_T;
      const location = (u: number, z: number) => [
        frame.x + u * Math.cos(yaw) + z * Math.sin(yaw),
        frame.z - u * Math.sin(yaw) + z * Math.cos(yaw),
      ];
      for (const depth of [2.312, 6.312, 10.312]) {
        for (const u of [-6, 0, 6]) {
          const [x, z] = location(u, depth);
          stock.place(girder, trs(x, frame.y + high, z, 0, yaw, 0));
        }
        for (const u of [-4.269, -1.448, 1.448, 4.269]) {
          const [x, z] = location(u, depth + 1.947);
          const dead =
            (u > 4 && depth > 5) ||
            (u < -4 && depth < 4) ||
            (u < 0 && u > -3 && depth > 5 && depth < 7);
          const fault = u < -4 && depth > 5 && depth < 7;
          installation.overhead(
            x,
            z,
            d.lv ?? 0,
            high,
            dead ? 'dead' : fault ? 'fault' : 'recess',
            depth < 4 ? 0.352 : 0.212,
            yaw + Math.PI * 0.5,
          );
        }
      }
      for (const u of [-7.279, 7.279])
        for (const depth of [4.413, 11.69]) {
          const [x, z] = location(u, depth);
          stock.place(
            extractor,
            trs(x, frame.y + high - 0.542, z, 0, yaw, 0).mul(trs(0, 0, 0, Math.PI * 0.5)),
            0x95968e,
          );
        }
      const root = add(new pc.Entity('cargo'));
      root.setPosition(frame.x, frame.y, frame.z);
      root.setEulerAngles(0, frame.yaw, 0);
      const pieces = Array.from({ length: frame.count }, (_, i) => {
        const load = add(
          meshEntity(mesh(consignment(frame, i)), toonMat, undefined, 'mattresses'),
          root,
        );
        return { load, x: (i + 0.5) * frame.slot - frame.span * 0.5 };
      });
      const pose = (p: number) => {
        root.enabled = p < 1;
        if (!root.enabled) return;
        for (let i = 0; i < pieces.length; i++) {
          const { load, x } = pieces[i],
            s = dislodge(i, p);
          load.setLocalPosition(x + s.drift, s.up, s.back);
          load.setLocalEulerAngles(s.tip, s.turn, s.roll);
        }
      };
      pose(0);
      return { d, pose, open: false, p: 0 };
    });
  // The Forty Winks sign's tubes (marquee.ts motelLight): dead grey glass until the chapter's power is back, which
  // is when the door labelled ROAD BLOCKER opens; then the lit set, unshaded. With no such door they stay dead.
  const moonDoor = def.doors.find((d) => d.label === 'ROAD BLOCKER'),
    moonOff = moonTubes.length
      ? add(meshEntity(mesh(merge(moonTubes.flatMap((t) => t.off))), toonMat))
      : null,
    moonOn = moonTubes.length
      ? add(
          meshEntity(
            mesh(merge(moonTubes.flatMap((t) => t.on))),
            mat(drawAs(DRAW.GLOW, makeUnlit({ fog: false }))),
          ),
        )
      : null;
  if (moonOn) moonOn.enabled = false;
  const rollers = crossings(ctx);
  const _q = new pc.Quat();
  /** Hinged doors: pose every hinge at progress `p` (0 closed, 1 open), eased in and out. */
  const swingDoor = (v: DoorView): void => {
    const k = v.p * v.p * (3 - 2 * v.p);
    for (const h of v.hinges) h.pivot.setLocalRotation(_q.slerp(h.closed, h.open, k));
  };
  type DoorView = (typeof doorViews)[number];
  /** `y` is the door's centre above its own floor, as if it slid: closed at CEIL_H / 2. */
  const doorTarget = (v: DoorView) =>
    CEIL_H / 2 + (v.open ? (v.d.kind === 'shutter' ? CEIL_H - 0.3 : -CEIL_H - 0.1) : 0);
  const placeDoor = (v: DoorView): void => {
    const extent = v.d.kind === 'shutter' ? CEIL_H - 0.3 : CEIL_H + 0.1;
    const travel = Math.min(1, Math.abs(v.y - CEIL_H / 2) / extent);
    v.slide[1] = travel;
    v.e.enabled = travel < 0.998;
  };

  // ---------------------------------------------------------------- pickups
  // Supplies rest on their authored floor. Only the active instances are
  // uploaded. Retaking or respawning a pickup changes the list, never the mesh.
  const assembly = signal(),
    postMesh = mesh(assembly.post),
    lampMesh = mesh(assembly.lamp);
  const matYaws = new Map<number, number>();
  for (const run of runs) {
    const { items, aid, x, y, z, dx, dz, yaw } = run;
    stock.place(surfaceModel(tarpaulin(items.length, aid)), trs(x, y, z, 0, yaw, 0));
    for (const { p, yaw: angle, goods } of items) {
      matYaws.set(p.id, angle);
      if (!goods) continue;
      const bx = p.x - dx * 0.707,
        bz = p.z - dz * 0.707;
      stock.place(surfaceModel(stores(goods)), trs(bx, y, bz, 0, yaw, 0, 1, 1, 0.889));
      if (goods === 'lamp') {
        const lx = bx + 0.181 * dz,
          lz = bz - 0.181 * dx;
        installation.source(lx, y, lz, 0.461, Source.shop, 0.143, 0, false);
        glowSpots.push({ x: lx, y: y + 0.461, z: lz, size: 0.649, color: 0xffbc68, k: 0.29 });
      }
    }
  }
  const pickups: PickupView[] = def.pickups.map((p) => {
    const pv: PickupView = { def: p, taken: false, shown: p.kind !== 'obj' && p.kind !== 'item' };
    if (p.kind === 'obj') {
      const lamp = meshEntity(lampMesh, toonMat, undefined, 'status-light');
      lamp.addChild(meshEntity(postMesh, toonMat));
      const [x, z] = lightFoot.get(tileID(p.x, p.y, p.z)) ?? [p.x + 0.284, p.z + 0.112];
      lamp.setLocalPosition(x, p.y, z);
      pv.light = add(lamp);
      lamp.enabled = false;
    } else {
      const id =
        p.kind === 'item' ? (p.group === 'coupling' ? 'coupling' : (p.look ?? 'part')) : p.kind;
      const yaw =
        matYaws.get(p.id) ??
        (hash2(p.id, 17) - 0.5) * 1.52 + (hash2(p.id, 16) < 0.49 ? 0 : Math.PI);
      stock.place(
        supplies(id),
        trs(p.x, p.y + (matYaws.has(p.id) ? matRise : 0), p.z, 0, yaw, 0),
        0xffffff,
        () => pv.shown && !pv.taken,
      );
    }
    return pv;
  });
  const notes: NoteView[] = def.notes.map((n) => {
    const key = noteModel(n.look ?? 'paper', n.title);
    const yaw = hash2(n.id, 3) * Math.PI * 2;
    stock.place(archiveModel(key), trs(n.x, n.y ?? 0, n.z, 0, yaw, 0));
    return { def: n, read: false };
  });
  glass.build(ctx);
  stock.load(ctx, cull);
  let shownStep = -1;

  const atmo = buildAtmosphere(ctx, glowSpots, {
    fog: fogSources,
    blinks,
    lights: installation.lights,
  }); // light map, sky, skyline, glows, weather

  const probe = new Probe();
  const world: World = {
    areaName(x, y, z) {
      return AREA_STYLES[areas[L.nodeAt(x, y, z)]]?.name ?? '';
    },
    contact(at, dir, front, back) {
      probe.begin(at, dir, front, back);
      ground.probe(probe);
      cull.probe(probe);
      stock.probe(probe);
      return probe.result(L);
    },
    L,
    get reflectionLayer() {
      return mirrorHouse?.layer;
    },
    dressing,
    pickups,
    notes,
    culled: cull.stats,
    obstacle: (id) => rollers.find((v) => v.d.id === id)?.frame,
    stockStats: () => stock.stats(),
    debugHiddenStock: () => stock.debugHidden(),
    cull,
    setDoors(mask, instant) {
      if (moonOn && moonOff && moonDoor) {
        moonOn.enabled = !!(mask & (1 << moonDoor.id));
        moonOff.enabled = !moonOn.enabled;
      }
      for (const d of def.doors)
        if (d.kind === 'side') sideDoors.set(d.id, !!(mask & (1 << d.id)), instant);
      for (const v of rollers) v.set(mask, instant);
      for (const v of bossPiles) {
        v.open = !!(mask & (1 << v.d.id));
        if (instant) {
          v.p = v.open ? 1 : 0;
          v.pose(v.p);
        }
      }
      for (const v of doorViews) {
        v.open = !!(mask & (1 << v.d.id));
        if (instant) {
          if (v.hinges.length) {
            v.p = v.open ? 1 : 0;
            swingDoor(v);
          } else {
            v.y = doorTarget(v);
            placeDoor(v);
          }
        }
      }
    },
    breakDoor(doorId) {
      sideDoors.set(doorId, true);
    },
    setControl(id, position, indicator, instant) {
      const p = pickups[id];
      if (!p || p.def.kind !== 'obj') return;
      actions.set(id, position, instant);
      p.indicator = indicator;
    },
    setTaken(id, taken) {
      const p = pickups[id];
      if (p) {
        if (p.taken !== taken) stock.invalidate();
        p.taken = taken;
        if (p.def.kind === 'obj') actions.set(id, Number(taken));
      }
    },
    get step() {
      return shownStep;
    },
    setStep(step) {
      for (let i = 0; i < def.steps.length; i++) {
        const q = def.steps[i];
        if (q.kind !== 'split' || !q.pair) continue;
        for (const id of q.pair) {
          actions.set(id, i < step ? 1 : 0, shownStep < 0);
          if (pickups[id]) pickups[id].indicator = undefined;
        }
      }
      shownStep = step;
      const s = def.steps[step];
      for (const p of pickups) {
        showObjectives(s, p);
        if (p.light) p.light.enabled = p.shown;
      }
      stock.invalidate();
    },
    setNoteRead(id) {
      const n = notes[id];
      if (n) n.read = true;
    },
    update(t, dt, camX, camY, camZ, drawAll = false, view) {
      actions.update(dt);
      sideDoors.update(dt);
      for (const v of rollers) v.update(dt);
      for (const v of bossPiles) {
        const goal = v.open ? 1 : 0;
        if (v.p === goal) continue;
        v.p = goal > v.p ? Math.min(1, v.p + dt * 1.4) : Math.max(0, v.p - dt * 3);
        v.pose(v.p);
      }
      for (const v of doorViews) {
        if (v.hinges.length) {
          const goal = v.open ? 1 : 0;
          if (v.p !== goal) {
            v.p =
              goal > v.p ? Math.min(goal, v.p + dt / v.secs) : Math.max(goal, v.p - dt / v.secs);
            swingDoor(v);
          }
          continue;
        }
        const target = doorTarget(v);
        if (Math.abs(target - v.y) > 0.001) {
          v.y += (target - v.y) * Math.min(1, dt * 1.8);
          placeDoor(v);
        }
      }
      for (const p of pickups) {
        if (!p.light?.enabled) continue;
        const flash = Math.sin(t * (p.taken ? 14 : 4.62)) > 0.24;
        setTint(
          p.light,
          p.indicator ?? (p.taken ? (flash ? 0x6fe19d : 0x326048) : flash ? 0xff7940 : 0x8b341c),
        );
      }
      cull.update(camX, drawAll ? 1e6 : camY, camZ);
      mirrorHouse?.update(view);
      stock.update(
        camX,
        camY,
        camZ,
        drawAll ? Infinity : theme.fogFar,
        cull.regions(),
        drawAll ? undefined : view,
      );
      ground.update(camX, camY, camZ);
      atmo.update(t, dt, camX, camY, camZ);
    },
    dispose() {
      mirrorHouse?.dispose();
      atmo.dispose();
      sideDoors.dispose();
      ground.dispose();
      cull.dispose();
      for (const v of rollers) v.dispose();
      stock.dispose();
      root.destroy();
      for (const t of textures) freeTexture(t);
      for (const m of meshes) m.destroy();
      for (const m of materials) m.destroy();
    },
  };
  return world;
}
