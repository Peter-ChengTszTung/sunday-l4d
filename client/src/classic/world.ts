// Turns a chapter's grid into cel-shaded scenery. Everything hangs off one
// root entity so a chapter change can tear the whole world down.
import * as pc from 'playcanvas';
import { TILE, CEIL_H, STOREY, WEAPONS, ZT, ZTYPES } from '../../../shared/constants';
import {
  F,
  RAMP_DX,
  RAMP_DZ,
  hash2,
  isIndoor,
  normalizePoly,
  propUnits,
  type Level,
  type Pickup,
  type Note,
  type Prop,
  type Deco,
} from '../../../shared/level';
import {
  type Geo,
  box,
  sphere,
  cylinder,
  ring,
  make,
  merge,
  trs,
  toMesh,
  inflateSmooth,
} from '../geo';
import {
  app,
  device,
  Batch,
  DRAW,
  drawAs,
  toonMat,
  inkBack,
  makeToon,
  makeUnlit,
  meshEntity,
  canvasTexture,
  freeTexture,
  whiteTex,
  setTint,
} from './gfx';
import { buildCull, type CullStats, type WorldCull } from './cull';
import { worldGun } from './viewmodel';
import { snorerAsleepGeo } from './chibi';
import { inkGeo, pickupGeo, noteGeo, noteModel, noteStands } from './pickups';
import { drawMoonSign, drawPropLook, drawStoryTrail, maskNoteGeo, type LookKit } from './proplooks';
import { drawShell } from './shells';
import { SNOOZLE } from './trapgfx';
import { SIGN_FONT, drawWaySign, drawTrail, type SignPaint } from './waysigns';
import {
  type Ctx,
  type Storeys,
  CHUNK,
  SLAB_T,
  lampIndoor,
  nightOf,
  storeysOf,
  storeyOfY,
} from './worldkit';
import { t as tr } from '../i18n';
import { buildStoreys } from './storeys';
import { buildArchitecture, polyRoofTopY } from './arch';
import { buildGround, waterLevelOf } from './ground';
import { buildAtmosphere, type GlowSpot, type FogSource } from './atmo';
import { buildDressing, type DressStats } from './dressing';
import { buildSideDoors, closedStoreys } from './sidedoors';
import { AREA_STYLES, areaMap, wallCaps, ceilingUnder, buildings, indoorAtriumMap } from '../areas';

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
    return L.hasPolyAt(x, y, z);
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

/**
 * A billboard's face, `fw` x `fh` m: Snoozle the sheep asleep on a night-sky roundel (the nightlight's sheep head on:
 * a wool cloud, a lilac face with closed eyes, pink cheeks, drooping ears; trapgfx.ts `sheepGeo`), "zZ" drifting off
 * him, the slogan beside him in two lines and a pink band along the foot.
 */
function snoozlePaint(fw: number, fh: number): SignPaint {
  return (c, pw, ph) => {
    const INK = '#2b2540',
      wool = hex(SNOOZLE.wool),
      face = hex(SNOOZLE.face);
    c.fillStyle = '#fff1e0';
    c.fillRect(-1, -1, pw + 2, ph + 2);
    // (The picture in metres, the origin at the face's top left corner; the lettering after it in pixels again.)
    const px = pw / fw;
    c.save();
    c.scale(px, ph / fh);
    c.lineJoin = c.lineCap = 'round';
    const band = Math.min(0.6, fh * 0.22);
    c.fillStyle = '#ff8fc8';
    c.fillRect(-0.1, fh - band, fw + 0.2, band + 0.1);
    c.fillStyle = INK;
    c.fillRect(-0.1, fh - band - 0.02, fw + 0.2, 0.04);
    const R = Math.min(1.0, (fh - band) / 2 - 0.08, fw / 2 - 0.1),
      sx = Math.min(R + 0.2, fw / 2),
      sy = (fh - band) / 2,
      u = R / 1.0;
    const blob = (x: number, y: number, rx: number, ry: number, rot = 0) => {
      c.beginPath();
      c.ellipse(sx + x * u, sy + y * u, rx * u, ry * u, rot, 0, Math.PI * 2);
    };
    // The roundel: night sky, a few stars.
    blob(0, 0, 1, 1);
    c.fillStyle = '#6a4fa8';
    c.fill();
    c.lineWidth = 0.05 * u;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = '#ffe066';
    for (const [x, y, r] of [
      [-0.72, -0.5, 0.05],
      [0.62, -0.66, 0.04],
      [0.8, 0.3, 0.035],
      [-0.82, 0.22, 0.03],
      [0.2, -0.86, 0.03],
    ]) {
      blob(x, y, r, r);
      c.fill();
    }
    // Wool: one cloud (every disc's edge inked first, then every disc filled, so the ink is round the lot).
    const cloud: [number, number, number][] = [[0, 0, 0.52]];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
      cloud.push([Math.cos(a) * 0.46, Math.sin(a) * 0.4, 0.34]);
    }
    c.lineWidth = 0.09 * u;
    for (const [x, y, r] of cloud) {
      blob(x, y, r, r);
      c.stroke();
    }
    c.fillStyle = wool;
    for (const [x, y, r] of cloud) {
      blob(x, y, r, r);
      c.fill();
    }
    // Ears, the face, a tuft of wool over its brow.
    c.lineWidth = 0.045 * u;
    c.fillStyle = face;
    for (const s of [-1, 1]) {
      blob(s * 0.47, 0.14, 0.2, 0.09, s * 0.5);
      c.fill();
      c.stroke();
    }
    blob(0, 0.14, 0.37, 0.31);
    c.fill();
    c.stroke();
    c.fillStyle = wool;
    blob(0, -0.2, 0.2, 0.15);
    c.fill();
    c.stroke();
    // Closed eyes (a little smile-shaped arc each), cheeks.
    c.lineWidth = 0.04 * u;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.arc(sx + s * 0.16 * u, sy + 0.1 * u, 0.085 * u, 0.15 * Math.PI, 0.85 * Math.PI);
      c.stroke();
    }
    c.fillStyle = hex(SNOOZLE.pink);
    for (const s of [-1, 1]) {
      blob(s * 0.25, 0.27, 0.06, 0.045);
      c.fill();
    }
    c.restore();
    // "zZ", then the slogan (broken at its comma) in what is left of the board.
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const x0 = (sx + R + 0.15) * px,
      room = pw - x0 - 0.25 * px;
    if (room < 1.2 * px) return;
    c.fillStyle = '#8f61bd';
    c.font = `900 ${0.42 * u * px}px ${SIGN_FONT}`;
    c.save();
    c.translate(x0 + 0.3 * u * px, (sy - R * 0.72) * px);
    c.rotate(-0.16);
    c.fillText(tr('zZ'), 0, 0);
    c.restore();
    const lines = tr('SLEEP TIGHT, MALLOW BAY!')
      .split(/(?<=[,，])\s*/)
      .filter(Boolean)
      .slice(0, 2);
    let size = Math.min(0.5, (fh - band) * 0.2) * px;
    c.font = `900 ${size}px ${SIGN_FONT}`;
    const wide = Math.max(...lines.map((l) => c.measureText(l).width));
    if (wide > room) size *= room / wide;
    c.font = `900 ${size}px ${SIGN_FONT}`;
    c.fillStyle = '#e64980';
    const cy = (sy + R * 0.18) * px;
    lines.forEach((l, i) =>
      c.fillText(l, x0 + room / 2, cy + (i - (lines.length - 1) / 2) * size * 1.2),
    );
  };
}
/**
 * The Snoozle sheet after somebody got to it (the `wakeup` look): the same painting, then WAKE UP in dripping red spray
 * in two lines across its lower two thirds, a little off level, and the sheep's closed eyes painted over wide open.
 */
function wakeUpPaint(fw: number, fh: number): SignPaint {
  const under = snoozlePaint(fw, fh);
  return (c, pw, ph) => {
    c.save();
    under(c, pw, ph);
    c.restore();
    const px = pw / fw,
      RED = '#e03131';
    c.save();
    c.scale(px, ph / fh);
    c.lineJoin = c.lineCap = 'round';
    // The eyes (where snoozlePaint puts the face: the roundel's middle, a little under it).
    const band = Math.min(0.6, fh * 0.22),
      R = Math.min(1.0, (fh - band) / 2 - 0.08, fw / 2 - 0.1),
      sx = Math.min(R + 0.2, fw / 2),
      sy = (fh - band) / 2;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(sx + s * 0.15 * R, sy + 0.12 * R, 0.12 * R, 0.13 * R, 0, 0, Math.PI * 2);
      c.fillStyle = '#ffffff';
      c.fill();
      c.lineWidth = 0.045 * R;
      c.strokeStyle = RED;
      c.stroke();
      c.beginPath();
      c.arc(sx + s * 0.15 * R, sy + 0.12 * R, 0.04 * R, 0, Math.PI * 2);
      c.fillStyle = '#2b2540';
      c.fill();
    }
    // The words: fat strokes with a soft edge, three drips.
    c.translate(fw / 2, fh * 0.62);
    c.rotate((-6 * Math.PI) / 180);
    const size = Math.min(fh * 0.34, fw * 0.2);
    c.font = `900 ${size}px ${SIGN_FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const [w, a] of [
      [0.09, 0.25],
      [0.03, 1],
    ]) {
      c.lineWidth = size * w;
      c.strokeStyle = `rgba(224,49,49,${a})`;
      c.fillStyle = `rgba(224,49,49,${a})`;
      c.strokeText('WAKE', 0, -size * 0.52);
      c.strokeText('UP', 0, size * 0.52);
      c.fillText('WAKE', 0, -size * 0.52);
      c.fillText('UP', 0, size * 0.52);
    }
    c.fillStyle = RED;
    for (const [x, y, l] of [
      [-size * 1.0, -size * 0.2, 0.42],
      [size * 0.9, -size * 0.2, 0.3],
      [size * 0.35, size * 0.85, 0.55],
    ]) {
      c.fillRect(x - 0.025, y, 0.05, l);
      c.beginPath();
      c.arc(x, y + l, 0.045, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  };
}

export interface PickupView {
  def: Pickup;
  group: pc.Entity;
  float: pc.Entity;
  taken: boolean;
  shown: boolean;
}
export interface NoteView {
  def: Note;
  group: pc.Entity;
  read: boolean;
}
export interface World {
  L: Level;
  /** Set-dressing counts for the debug overlay and tuning. */ dressing: DressStats;
  /** Debug: how much of the static scenery is being drawn (cull.ts). */ culled(): CullStats;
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
  /** Shows the active step's items / objective marker. */
  setStep(step: number): void;
  /** The step last given to `setStep` (-1 before the first): ch5view.ts reads it for a split's switches and a carry's delivery area. */
  readonly step: number;
  setNoteRead(id: number): void;
  update(t: number, dt: number, camX: number, camY: number, camZ: number): void;
  dispose(): void;
}

export function buildWorld(L: Level): World {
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
  const S = storeysOf(L),
    WH = W * H;
  const floorOf = (x: number, z: number, lv = 0) =>
    x < 0 || z < 0 || x >= W || z >= H ? F.NONE : def.floor[lv * WH + z * W + x];
  const isWall = (x: number, z: number, lv = 0) =>
    lv
      ? x < 0 || z < 0 || x >= W || z >= H || S.wall[lv * WH + z * W + x] === 1
      : floorOf(x, z) === F.NONE;
  const chunks = (fn: (cx0: number, cz0: number, cx1: number, cz1: number) => void) => {
    for (let cz = 0; cz < H; cz += CHUNK)
      for (let cx = 0; cx < W; cx += CHUNK)
        fn(cx, cz, Math.min(W, cx + CHUNK), Math.min(H, cz + CHUNK));
  };
  const cull = buildCull(L, S, theme.fogFar, (e) => add(e), mesh);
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

  buildArchitecture(ctx, glowSpots); // walls, door frames, ceilings
  const ground = buildGround(ctx, batchFor); // ground textures, curbs, lane paint, water
  if (S.levels > 1) buildStoreys(ctx, batchFor); // slab edges and undersides, railings, stairs, ladders
  const sideDoors = buildSideDoors(ctx, batchFor); // burst-room doors and their look-alikes

  // ------------------------------------------------------------------ props
  const cube = box(),
    cyl = cylinder(14),
    cone = cylinder(10, 0, 1),
    ball = sphere(10, 7),
    shade = cylinder(12, 0.4, 1);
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
    /** True for transparent-background painted decals (e.g. wall spray paint) so they render alpha-blended with zero black edge box. */
    alpha?: boolean;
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
    const pw = Math.min(SIGN_W - 6, Math.round(w * SIGN_PX)),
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
    const pw = Math.min(SIGN_W - 6, Math.round(w * SIGN_PX)),
      ph = Math.max(8, Math.round((pw * h) / w));
    const isAlpha = key.startsWith('spray|');
    key = `art|${key}|${pw}|${ph}`;
    let sp = signSprites.get(key);
    if (!sp)
      signSprites.set(
        key,
        (sp = { text: '', fg: 0, bg: 0, lit: k >= 1, pw, ph, px: 0, py: 0, paint, alpha: isAlpha }),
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
  // What the walls say about each room (areas.ts), read off the grid with every side door shut: a burst room's door and
  // its look-alikes are the same wall there, so nothing hung or coloured from these can tell them apart.
  const closedS = closedStoreys(ctx).S,
    areas = areaMap(def, closedS),
    caps = wallCaps(def, closedS),
    atriums = indoorAtriumMap(def, closedS);
  /** The named area's look at tile (x, z) on storey `lv` (`AREA_STYLES[0]`, all blank, outside any). */
  const areaAt = (x: number, z: number, lv: number) =>
    AREA_STYLES[x < 0 || z < 0 || x >= W || z >= H ? 0 : areas[lv * WH + z * W + x]];
  /**
   * Height above its floor of the ceiling a fixture at (x, z) metres on storey `lv` hangs from: the lowest over the
   * indoor tiles round the point (lamps sit on tile corners). CEIL_H in an ordinary room, less in a hut, a cab or a
   * bus, 0 where a room there is open to the sky (nothing to hang from).
   */
  const ceilingAt = (x: number, z: number, lv: number): number => {
    let h = CEIL_H;
    for (const [ox, oz] of [
      [-0.3, -0.3],
      [0.3, -0.3],
      [-0.3, 0.3],
      [0.3, 0.3],
    ]) {
      const cx = Math.floor((x + ox) / T),
        cz = Math.floor((z + oz) / T);
      if (cx < 0 || cz < 0 || cx >= W || cz >= H) continue;
      const n = lv * WH + cz * W + cx;
      if (!closedS.wall[n] && isIndoor(closedS.look[n]) && def.floor[n] !== F.NONE)
        h = Math.min(h, ceilingUnder(caps[n]));
    }
    return h;
  };
  /** Food-court style atria: lamps under their glazing hang from it as pendants. */
  const atria = def.decos.filter((d) => d.kind === 'atrium');
  /** What a prop's look may ask for besides its batch (proplooks.ts): a painted plate, a lamp that flashes. */
  const lookKit: LookKit = {
    sign: (text, m, w, h, fg, bg, lit) => sign(text, m, w, h, fg, bg, lit),
    blink: (x, y, z, size, color) => blinks.push({ x, y, z, size, color }),
    glow: (g, color, m) => glows.push(make(g, color, m)),
    halo: (x, y, z, size, color, k) =>
      glowSpots.push({ x, y, z, size, color, k: k * (0.35 + 0.65 * ctx.night) }),
    night: ctx.night,
    ceil: (tx, tz, lv) =>
      tx >= 0 && tz >= 0 && tx < W && tz < H && isIndoor(floorOf(tx, tz, lv))
        ? ceilingUnder(caps[lv * WH + tz * W + tx])
        : 0,
    skylight: (x, z, y) => {
      const a = atria.find(
        (a) =>
          Math.abs(a.y - y) < 0.5 &&
          x >= a.x &&
          x <= (a.x1 ?? a.x) &&
          z >= a.z &&
          z <= (a.z1 ?? a.z),
      );
      return a ? (a.h ?? 8) : 0;
    },
    water: (tx, tz) => tx < 0 || tz < 0 || tx >= W || tz >= H || def.floor[tz * W + tx] === F.WATER,
    waterY: waterLevelOf(def.id),
  };
  /** Billboards with the `moonsign` look: their tubes are two meshes of their own, lit and dead (built further down). */
  const moonTubes: { off: Geo[]; on: Geo[] }[] = [];
  // Props that a vehicle shell took as its nose (areas.ts: the No. 9's bonnet) are the shell's to draw.
  const built = buildings(def, closedS);
  for (const p of def.props)
    if (!built.noses.has(p)) drawProp(batchFor((p.x + p.w / 2) * T, (p.z + p.d / 2) * T), p);
  for (const d of def.decos) drawDeco(batchFor(d.x, d.z), d);
  // Automatic overhead lateral portal & sway-bracing frames linking paired parallel bridge trusses (e.g. Freight Bridge)
  {
    const trsList = def.decos.filter(
      (d) => d.kind === 'truss' && d.x1 !== undefined && d.z1 !== undefined,
    );
    for (let i = 0; i < trsList.length; i++) {
      const a = trsList[i];
      const adx = a.x1! - a.x,
        adz = a.z1! - a.z,
        aLen = Math.hypot(adx, adz);
      if (aLen < 4) continue;
      const aux = adx / aLen,
        auz = adz / aLen,
        ah = a.h ?? 4.2;
      for (let j = i + 1; j < trsList.length; j++) {
        const b2 = trsList[j];
        if (Math.abs(a.y - b2.y) > 0.5 || Math.abs(ah - (b2.h ?? 4.2)) > 0.8) continue;
        const bdx = b2.x1! - b2.x,
          bdz = b2.z1! - b2.z,
          bLen = Math.hypot(bdx, bdz);
        if (bLen < 4) continue;
        const bux = bdx / bLen,
          buz = bdz / bLen;
        if (Math.abs(aux * bux + auz * buz) < 0.98) continue; // not parallel
        // Perpendicular distance between truss lines
        const px = -auz,
          pz = aux;
        const sep = Math.abs((b2.x - a.x) * px + (b2.z - a.z) * pz);
        if (sep < 3.2 || sep > 15.5) continue;
        // Project b2 endpoints onto a's axis to find overlap span
        const tB0 = (b2.x - a.x) * aux + (b2.z - a.z) * auz;
        const tB1 = (b2.x1! - a.x) * aux + (b2.z1! - a.z) * auz;
        const s0 = Math.max(0, Math.min(tB0, tB1));
        const s1 = Math.min(aLen, Math.max(tB0, tB1));
        if (s1 - s0 < 3.5) continue;
        const signP = (b2.x - a.x) * px + (b2.z - a.z) * pz >= 0 ? 1 : -1;
        const col = a.color ?? 0x454a64;
        const sideY = a.y + ah;
        // Raise overhead cross-bracing portals +0.82 m with arched hip struts so Freight Bridge frames Depot Tower cleanly
        const portalY = sideY + 0.82;
        const hipIn = Math.min(0.95, sep * 0.18);
        const portals = Math.max(2, Math.round((s1 - s0) / 6));
        for (let pi = 0; pi <= portals; pi++) {
          const s = s0 + ((s1 - s0) * pi) / portals;
          const xA = a.x + aux * s,
            zA = a.z + auz * s;
          const xB = xA + px * signP * sep,
            zB = zA + pz * signP * sep;
          const hxA = xA + px * signP * hipIn,
            hzA = zA + pz * signP * hipIn;
          const hxB = xB - px * signP * hipIn,
            hzB = zB - pz * signP * hipIn;
          const bb = batchFor((xA + xB) / 2, (zA + zB) / 2);
          // Angled hip risers up from side truss chords + raised overhead portal tie-beam
          strut(bb, col, xA, sideY, zA, hxA, portalY, hzA, 0.15, 'box');
          strut(bb, col, xB, sideY, zB, hxB, portalY, hzB, 0.15, 'box');
          strut(bb, col, hxA, portalY, hzA, hxB, portalY, hzB, 0.15, 'box');
          // Overhead diagonal X wind-bracing between raised portal beams
          if (pi < portals) {
            const sNext = s0 + ((s1 - s0) * (pi + 1)) / portals;
            const nxA = a.x + aux * sNext + px * signP * hipIn,
              nzA = a.z + auz * sNext + pz * signP * hipIn;
            const nxB = a.x + aux * sNext + px * signP * (sep - hipIn),
              nzB = a.z + auz * sNext + pz * signP * (sep - hipIn);
            strut(bb, tone(col, 0.9), hxA, portalY, hzA, nxB, portalY, nzB, 0.075);
            strut(bb, tone(col, 0.9), hxB, portalY, hzB, nxA, portalY, nzA, 0.075);
          }
        }
      }
    }
  }
  // Illuminated rooftop neon crowns & steel-truss signs on PolyBuildings (`pb.rooftopSign`).
  const hexLuma = (hex: number): number =>
    (0.299 * ((hex >> 16) & 255) + 0.587 * ((hex >> 8) & 255) + 0.114 * (hex & 255)) / 255;
  for (const pb of def.polyBuildings ?? []) {
    const rs = pb.rooftopSign;
    if (!rs) continue;
    const norm = normalizePoly(pb.points);
    if (norm.length < 3) continue;
    const ptsM: [number, number][] = norm.map(([px, pz]) => [px * T, pz * T]);
    let cx = 0,
      cz = 0,
      minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (const [px, pz] of ptsM) {
      cx += px;
      cz += pz;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
    }
    cx /= ptsM.length;
    cz /= ptsM.length;
    const wM = maxX - minX,
      dM = maxZ - minZ;
    const minSide = Math.min(wM, dM);
    const aspect = Math.max(wM, dM) / Math.max(0.1, minSide);
    const hasSetback = pb.roofKind === 'art_deco' || pb.roofKind === 'stepped';
    const inset = pb.roofKind === 'art_deco' ? 0.55 : 0.7;

    type SignDir = 'n' | 's' | 'e' | 'w' | number | undefined;
    type MountSpec = { edgeIdx: number; sx: number; sz: number; yaw: number; len: number };
    const findMount = (dir: SignDir): MountSpec | null => {
      let wantNx = 0,
        wantNz = 0,
        hasDir = false;
      if (typeof dir === 'number') {
        wantNx = Math.sin(dir);
        wantNz = Math.cos(dir);
        hasDir = true;
      } else if (dir === 'n') {
        wantNz = -1;
        hasDir = true;
      } else if (dir === 's') {
        wantNz = 1;
        hasDir = true;
      } else if (dir === 'e') {
        wantNx = 1;
        hasDir = true;
      } else if (dir === 'w') {
        wantNx = -1;
        hasDir = true;
      }
      let bestScore = -Infinity;
      let best: MountSpec | null = null;
      for (let i = 0; i < ptsM.length; i++) {
        const [ax, az] = ptsM[i];
        const [bx, bz] = ptsM[(i + 1) % ptsM.length];
        const dx = bx - ax,
          dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len < 2.2) continue;
        const nx = dz / len,
          nz = -dx / len;
        const dot = hasDir ? nx * wantNx + nz * wantNz : 1;
        if (hasDir && dot < 0.55) continue;
        const score = hasDir ? dot * 20 + len : len;
        if (score > bestScore) {
          bestScore = score;
          best = {
            edgeIdx: i,
            sx: (ax + bx) * 0.5 - nx * inset,
            sz: (az + bz) * 0.5 - nz * inset,
            yaw: Math.atan2(nx, nz),
            len,
          };
        }
      }
      return best;
    };

    const wantDirs: SignDir[] = [];
    if (rs.faces && rs.faces.length) {
      for (const f of rs.faces) wantDirs.push(f);
    } else if (rs.doubleSided) {
      const isTower = aspect <= 1.65 && minSide >= 8.0;
      if (isTower) {
        wantDirs.push('n', 's', 'e', 'w');
      } else {
        let prim: 'n' | 's' | 'e' | 'w' = 's';
        if (rs.face === 'n' || rs.face === 's' || rs.face === 'e' || rs.face === 'w') {
          prim = rs.face;
        } else {
          const m0 = findMount(rs.face);
          if (m0) {
            const nx = Math.sin(m0.yaw),
              nz = Math.cos(m0.yaw);
            prim = Math.abs(nx) > Math.abs(nz) ? (nx > 0 ? 'e' : 'w') : nz > 0 ? 's' : 'n';
          }
        }
        const opp: Record<'n' | 's' | 'e' | 'w', 'n' | 's' | 'e' | 'w'> = {
          n: 's',
          s: 'n',
          e: 'w',
          w: 'e',
        };
        wantDirs.push(prim, opp[prim]);
      }
    } else {
      wantDirs.push(rs.face);
    }

    const mounts: MountSpec[] = [];
    const usedEdges = new Set<number>();
    for (const dir of wantDirs) {
      const m = findMount(dir);
      if (m && !usedEdges.has(m.edgeIdx)) {
        usedEdges.add(m.edgeIdx);
        mounts.push(m);
      }
    }
    if (!mounts.length) {
      mounts.push({
        edgeIdx: -1,
        sx: cx,
        sz: cz,
        yaw: typeof rs.face === 'number' ? rs.face : 0,
        len: 8,
      });
    }

    const baseY =
      (pb.roofKind === 'art_deco' ? (pb.lv ?? 0) * STOREY + pb.height : polyRoofTopY(pb)) + 0.02;
    const sh = rs.height ?? (rs.text ? 2.1 : 1.5);
    const legH = 1.05;
    const rawCol = rs.color ?? 0x5ff0e0;
    const rawAcc = rs.accent;
    // Guarantee razor-sharp neon contrast: if `accent` is a bright neon color (luma > 0.24),
    // keep deep midnight-navy backing behind glowing lettering and use `accent` for the outer neon frame!
    const brightAccent = rawAcc !== undefined && hexLuma(rawAcc) > 0.24;
    const bg = rawAcc !== undefined && !brightAccent ? rawAcc : 0x16122c;
    const fg = hexLuma(rawCol) < 0.35 ? 0xfff4d8 : rawCol;
    const rimCol = brightAccent ? rawAcc! : fg;
    const STEEL = 0x3b3852;
    const multiMount = mounts.length > 1;
    const spanFrac = mounts.length > 2 ? 0.66 : 0.76;
    const braceBack = hasSetback
      ? Math.min(1.15, Math.max(0.42, (pb.stepInset ?? 0.7) * T - inset - 0.18))
      : 1.25;

    for (const mSpec of mounts) {
      const { sx, sz, yaw } = mSpec;
      const span = Math.min(14, Math.max(3.6, mSpec.len * spanFrac));
      const rb = batchFor(sx, sz);
      const rf = (m: pc.Mat4) => trs(sx, baseY, sz, 0, yaw, 0).mul(m);
      const rpt = (lx: number, ly: number, lz: number): [number, number, number] => {
        const v = rf(trs(lx, ly, lz)).getTranslation();
        return [v.x, v.y, v.z];
      };
      const postCount = span > 8 ? 3 : 2;
      const halfW = span * 0.5;
      for (let i = 0; i < postCount; i++) {
        const px = -halfW + 0.45 + ((span - 0.9) * i) / (postCount - 1);
        rb.add(
          cube,
          STEEL,
          rf(trs(px, (legH + sh) * 0.5, -0.18, 0, 0, 0, 0.16, legH + sh, 0.16)),
          'box',
          0.015,
        );
        rb.add(cube, 0x2b2540, rf(trs(px, 0.05, -0.18, 0, 0, 0, 0.42, 0.1, 0.42)), 'none');
        // Rear raking A-frame brace grounded cleanly on the roof/terrace deck
        strut(rb, STEEL, ...rpt(px, legH + sh * 0.72, -0.22), ...rpt(px, 0.05, -braceBack), 0.1);
      }
      // Cross-bracing lattice struts between truss posts
      for (let i = 0; i < postCount - 1; i++) {
        const x0 = -halfW + 0.45 + ((span - 0.9) * i) / (postCount - 1);
        const x1 = -halfW + 0.45 + ((span - 0.9) * (i + 1)) / (postCount - 1);
        strut(rb, STEEL, ...rpt(x0, 0.2, -0.18), ...rpt(x1, legH + 0.1, -0.18), 0.07);
        strut(rb, STEEL, ...rpt(x1, 0.2, -0.18), ...rpt(x0, legH + 0.1, -0.18), 0.07);
      }
      if (rs.text) {
        // Opaque slate-steel cabinet housing + high-contrast illuminated sign face(s) + front-anchored neon rim.
        // Keep neon border bars strictly on lit side(s) so single-sided signs never look like hollow cyan frames from behind!
        const drawBack = !hasSetback || !multiMount;
        rb.add(
          cube,
          0x2c2842,
          rf(trs(0, legH + sh * 0.5, 0, 0, 0, 0, span + 0.24, sh + 0.24, 0.22)),
          'box',
          0.025,
        );
        sign(rs.text, rf(trs(0, legH + sh * 0.5, 0.125)), span, sh, fg, bg, true);
        if (drawBack) {
          sign(rs.text, rf(trs(0, legH + sh * 0.5, -0.125, 0, Math.PI, 0)), span, sh, fg, bg, true);
        } else {
          // Ribbed industrial steel back bracing on single-sided rooftop sign cabinets
          for (const fy of [0.24, 0.76])
            rb.add(
              cube,
              STEEL,
              rf(trs(0, legH + sh * fy, -0.13, 0, 0, 0, span + 0.1, 0.1, 0.06)),
              'none',
            );
        }
        // Neon border tubes placed strictly on the lit face(s), never protruding out an unlit back!
        const neonZs = drawBack ? [0.1, -0.1] : [0.1];
        for (const nz of neonZs) {
          for (const sy of [legH - 0.13, legH + sh + 0.13])
            glows.push(make(cube, rimCol, rf(trs(0, sy, nz, 0, 0, 0, span + 0.3, 0.09, 0.08))));
          for (const sx2 of [-halfW - 0.14, halfW + 0.14])
            glows.push(
              make(cube, rimCol, rf(trs(sx2, legH + sh * 0.5, nz, 0, 0, 0, 0.09, sh + 0.16, 0.07))),
            );
        }
        const haloSides = multiMount ? [1] : [-1, 1];
        for (const sd of haloSides) {
          const [gx, gy, gz] = rpt(0, legH + sh * 0.5, sd * 0.85);
          glowSpots.push({
            x: gx,
            y: gy,
            z: gz,
            size: Math.min(6.0, Math.max(2.6, span * 0.55)),
            color: fg,
            k: 0.62 * (0.35 + 0.65 * ctx.night),
          });
        }
      } else {
        // Illuminated Art-Deco neon crown frame (opaque dark steel fascia backing + front-mounted horizontal neon bars + finials)
        rb.add(
          cube,
          0x2c2842,
          rf(trs(0, legH + sh * 0.5, -0.02, 0, 0, 0, span + 0.14, sh * 0.88, 0.18)),
          'box',
          0.02,
        );
        const barYs = [legH + 0.16, legH + sh * 0.52, legH + sh - 0.12];
        for (let bi = 0; bi < barYs.length; bi++) {
          const bc = bi === 1 ? rimCol : fg;
          glows.push(make(cube, bc, rf(trs(0, barYs[bi], 0.1, 0, 0, 0, span + 0.18, 0.11, 0.07))));
        }
        for (const sx2 of [-halfW, 0, halfW])
          glows.push(
            make(
              cube,
              0xffe2a0,
              rf(trs(sx2, legH + sh + 0.18, 0.1, 0, 0, Math.PI / 4, 0.26, 0.26, 0.08)),
            ),
          );
        const [gx, gy, gz] = rpt(0, legH + sh * 0.5, 0.6);
        glowSpots.push({
          x: gx,
          y: gy,
          z: gz,
          size: Math.min(4.8, Math.max(2.2, span * 0.45)),
          color: fg,
          k: 0.55 * (0.35 + 0.65 * ctx.night),
        });
      }
    }
  }
  // Wall blocks that are vehicles and machines (areas.ts `Shell`: Shuttle No. 4, Bertha's cab), dressed on their own faces.
  for (const sh of built.shells)
    drawShell(
      batchFor(((sh.x0 + sh.x1 + 1) / 2) * T, ((sh.z0 + sh.z1 + 1) / 2) * T),
      sh,
      (x, z) => x >= 0 && z >= 0 && x < W && z < H && closedS.wall[sh.lv * WH + z * W + x] === 1,
      lookKit,
    );
  for (const l of def.lamps) {
    // `ly`: the floor the lamp stands on (or hangs over).
    const ly = l.y ?? 0,
      b = batchFor(l.x, l.z),
      at = (m: pc.Mat4) => trs(l.x, ly, l.z).mul(m);
    const llv = storeyOfY(ly, S.levels);
    // The ceiling it hangs from: lower in a hut, a cab, a bus. None in a room open to the sky (a flatcar, a pen):
    // such a lamp stands on a post like one in the street. Indoor lamps directly beneath a double-height atrium/chasm
    // void hang from the upper atrium ceiling rather than spawning a streetlamp post indoors!
    const ch = lampIndoor(ctx, l) ? ceilingAt(l.x, l.z, llv) : 0,
      low = ch < CEIL_H - 0.01;
    const ltx0 = Math.floor(l.x / T),
      ltz0 = Math.floor(l.z / T);
    const underAtrium =
      ch === 0 &&
      lampIndoor(ctx, l) &&
      llv + 1 < S.levels &&
      ltx0 >= 0 &&
      ltz0 >= 0 &&
      ltx0 < W &&
      ltz0 < H &&
      atriums[(llv + 1) * WH + ltz0 * W + ltx0] === 1;
    if (underAtrium) {
      let topLv = llv + 1;
      while (topLv + 1 < S.levels && atriums[(topLv + 1) * WH + ltz0 * W + ltx0] === 1) topLv++;
      const topH = (topLv - llv + 1) * STOREY - 0.04;
      if (floorOf(ltx0, ltz0, llv) === F.WOOD) {
        // Grand double-height brass library pendant suspended from the skylight ceiling
        const hangY = 4.65;
        b.add(
          cyl,
          0x2b2840,
          at(trs(0, (topH + hangY) / 2, 0, 0, 0, 0, 0.025, topH - hangY, 0.025)),
          'none',
        );
        b.add(
          cyl,
          0xc9a04a,
          at(trs(0, hangY + 0.12, 0, 0, 0, 0, 0.46, 0.14, 0.46)),
          'smooth',
          0.02,
        );
        b.add(
          shade,
          0xe8a44f,
          at(trs(0, hangY - 0.08, 0, 0, 0, 0, 0.56, 0.28, 0.56)),
          'smooth',
          0.02,
        );
        glows.push(make(ball, 0xffe9b0, trs(l.x, ly + hangY - 0.26, l.z, 0, 0, 0, 0.2)));
        glowSpots.push({
          x: l.x,
          y: ly + hangY - 0.26,
          z: l.z,
          size: 1.9,
          color: 0xffd9a0,
          k: 0.62,
        });
      } else {
        // High-bay industrial fluorescent fixture mounted flush under the upper chasm deck ceiling
        const ry = hash2(Math.round(l.x * 3) + 7, Math.round(l.z * 3) + 13) < 0.5 ? 0 : Math.PI / 2;
        b.add(cube, 0x3a3654, at(trs(0, topH - 0.06, 0, 0, ry, 0, 1.56, 0.09, 0.56)), 'box', 0.018);
        glows.push(make(cube, 0xf2fbff, trs(l.x, ly + topH - 0.12, l.z, 0, ry, 0, 1.4, 0.04, 0.4)));
        glowSpots.push({ x: l.x, y: ly + topH - 0.3, z: l.z, size: 1.6, color: 0xcfeaff, k: 0.42 });
      }
    } else if (ch > 0) {
      // Ceiling fixtures indoors: warm brass/amber pendants in wood-floored, timber-beamed & diner rooms; fluorescent panels elsewhere.
      const ltxC = Math.floor(l.x / T),
        ltzC = Math.floor(l.z / T);
      const lampArea = areaAt(ltxC, ltzC, llv);
      const warmPendant =
        floorOf(ltxC, ltzC, llv) === F.WOOD ||
        lampArea.ceil === 'timber' ||
        lampArea.name === 'diner';
      if (warmPendant) {
        // Under a low ceiling or on an upper mezzanine gallery (e.g. Library 2F), shorten the flex so shades stay clear of railings.
        const rod = low ? Math.max(0.15, Math.min(0.8, ch - 2.75)) : llv > 0 ? 0.34 : 0.72;
        b.add(cyl, 0x2b2840, at(trs(0, ch - rod / 2, 0, 0, 0, 0, 0.02, rod, 0.02)), 'none');
        b.add(
          shade,
          0xe8a44f,
          at(trs(0, ch - rod - 0.15, 0, 0, 0, 0, 0.42, 0.32, 0.42)),
          'smooth',
          0.02,
        );
        glows.push(make(ball, 0xffe9b0, trs(l.x, ly + ch - rod - 0.32, l.z, 0, 0, 0, 0.15)));
        glowSpots.push({
          x: l.x,
          y: ly + ch - rod - 0.35,
          z: l.z,
          size: 1.3,
          color: 0xffd9a0,
          k: 0.55,
        });
      } else {
        const ry = hash2(Math.round(l.x * 3) + 7, Math.round(l.z * 3) + 13) < 0.5 ? 0 : Math.PI / 2;
        // (With a floor right above, the panel hangs a hair lower so its ink outline stays out of that floor.
        // A lowered ceiling has its own roof over it, not a floor.)
        const drop = !low && S.levels > 1 ? 0.025 : 0;
        b.add(
          cube,
          0x3a3654,
          at(trs(0, ch - 0.045 - drop, 0, 0, ry, 0, 1.56, 0.09, 0.56)),
          'box',
          0.018,
        );
        glows.push(
          make(cube, 0xf2fbff, trs(l.x, ly + ch - 0.1 - drop, l.z, 0, ry, 0, 1.4, 0.04, 0.4)),
        ); // 3 cm under the panel either way
        glowSpots.push({ x: l.x, y: ly + ch - 0.3, z: l.z, size: 1.5, color: 0xcfeaff, k: 0.4 });
      }
    } else if (
      atria.some(
        (a) =>
          Math.abs(a.y - ly) < 0.5 &&
          l.x >= a.x &&
          l.x <= (a.x1 ?? a.x) &&
          l.z >= a.z &&
          l.z <= (a.z1 ?? a.z),
      )
    ) {
      // Under an atrium's glazing: a mall pendant on a long rod from the glazing bars, a drum shade, a warm globe.
      const top =
        atria.find(
          (a) =>
            Math.abs(a.y - ly) < 0.5 &&
            l.x >= a.x &&
            l.x <= (a.x1 ?? a.x) &&
            l.z >= a.z &&
            l.z <= (a.z1 ?? a.z),
        )!.h ?? 8;
      b.add(
        cyl,
        0x2b2840,
        at(trs(0, (top + 3.5) / 2, 0, 0, 0, 0, 0.025, top - 3.5, 0.025)),
        'none',
      );
      b.add(cyl, 0xff8fc8, at(trs(0, 3.25, 0, 0, 0, 0, 0.5, 0.5, 0.5)), 'smooth', 0.025);
      b.add(cyl, 0xfff1e0, at(trs(0, 3.25, 0, 0, 0, 0, 0.505, 0.12, 0.505)), 'none');
      glows.push(make(ball, 0xffe9b0, trs(l.x, ly + 2.92, l.z, 0, 0, 0, 0.24)));
      glowSpots.push({ x: l.x, y: ly + 2.95, z: l.z, size: 1.8, color: 0xffd9a0, k: 0.6 });
    } else {
      const ltx = Math.floor(l.x / T),
        ltz = Math.floor(l.z / T);
      // Never plant a 3.7 m streetlamp post stabbing into an overhanging bridge/deck slab or rock underpass ceiling directly above!
      const aboveNode =
        S.levels > llv + 1 && ltx >= 0 && ltz >= 0 && ltx < W && ltz < H
          ? (llv + 1) * WH + ltz * W + ltx
          : -1;
      const underDeck =
        aboveNode >= 0 && (def.floor[aboveNode] !== F.NONE || closedS.wall[aboveNode] === 1);
      if (underDeck) {
        // Under-bridge / underpass tunnel warm industrial cage bulkhead mounted flush beneath the overhead slab or rock arch
        const sy = STOREY - (def.floor[aboveNode] !== F.NONE ? SLAB_T : 0.02) - 0.08;
        b.add(cube, 0x2f3246, at(trs(0, sy, 0, 0, 0, 0, 0.56, 0.12, 0.56)), 'box', 0.016);
        b.add(cube, 0x1e2030, at(trs(0, sy - 0.09, 0, 0, 0, 0, 0.48, 0.04, 0.48)), 'none');
        glows.push(make(cube, 0xffe4a8, trs(l.x, ly + sy - 0.1, l.z, 0, 0, 0, 0.4, 0.08, 0.4)));
        glowSpots.push({ x: l.x, y: ly + sy - 0.18, z: l.z, size: 1.75, color: 0xffc46b, k: 0.6 });
      } else if (def.id === 'ch1') {
        // Zone-aware Ch1 downtown lamps: truss-hung bridge pendant, wall-bracket narrow-alley sconce, rooftop bulkhead bollard,
        // rail yard flood, canal/plaza globe, or avenue gooseneck.
        // Strictly require flanking bridge truss bars on BOTH sides of the lamp with ZERO end-overshoot
        // so passing-bay or rooftop lamps NEVER emit sky-floating pendant rods (`a4_16`, `a2_37`, `39`, `43`)!
        let trussLo = false,
          trussHi = false;
        for (const d of def.decos) {
          if (d.kind !== 'truss' || Math.abs(d.y - ly) > 1.0) continue;
          const x1 = d.x1 ?? d.x,
            z1 = d.z1 ?? d.z;
          const spanX = Math.abs(x1 - d.x),
            spanZ = Math.abs(z1 - d.z);
          if (spanX >= spanZ) {
            const loX = Math.min(d.x, x1) + 0.35,
              hiX = Math.max(d.x, x1) - 0.35;
            if (l.x < loX || l.x > hiX) continue;
            const dz = l.z - (d.z + z1) * 0.5;
            if (dz >= 0.3 && dz <= 4.4) trussLo = true;
            if (dz <= -0.3 && dz >= -4.4) trussHi = true;
          } else {
            const loZ = Math.min(d.z, z1) + 0.35,
              hiZ = Math.max(d.z, z1) - 0.35;
            if (l.z < loZ || l.z > hiZ) continue;
            const dx = l.x - (d.x + x1) * 0.5;
            if (dx >= 0.3 && dx <= 4.4) trussLo = true;
            if (dx <= -0.3 && dx >= -4.4) trussHi = true;
          }
        }
        const inTruss = trussLo && trussHi;
        // Detect narrow alleys (wall within 1-2 tiles on one side AND opposite wall within <= 3 tiles) so alley lamps mount on walls!
        const wallAtTile = (tx: number, tz: number) =>
          tx >= 0 && tz >= 0 && tx < W && tz < H && closedS.wall[llv * WH + tz * W + tx] === 1;
        let alleyWall: [number, number, number] | null = null; // [dx, dz, wallDistM] pointing FROM wall INTO alley
        const lFloor = floorOf(ltx, ltz, llv);
        if (!inTruss && (lFloor === F.CONCRETE || lFloor === F.SIDEWALK || lFloor === F.ASPHALT)) {
          const checkAxis = (ax: number, az: number): [number, number, number] | null => {
            let neg = 0,
              pos = 0;
            for (let d = 1; d <= 4; d++) {
              if (!neg && wallAtTile(ltx - ax * d, ltz - az * d)) neg = d;
              if (!pos && wallAtTile(ltx + ax * d, ltz + az * d)) pos = d;
            }
            if (neg > 0 && pos > 0 && neg + pos - 1 <= 4) {
              const useNeg = neg <= pos;
              const dist = useNeg ? neg : pos;
              if (dist <= 2) {
                const faceWorld = useNeg
                  ? ax
                    ? (ltx - dist + 1) * T
                    : (ltz - dist + 1) * T
                  : ax
                    ? (ltx + dist) * T
                    : (ltz + dist) * T;
                const curWorld = ax ? l.x : l.z;
                const dM = Math.abs(curWorld - faceWorld);
                if (dM <= 2.4) return [useNeg ? ax : -ax, useNeg ? az : -az, dM];
              }
            }
            return null;
          };
          alleyWall = checkAxis(1, 0) ?? checkAxis(0, 1);
        }
        let nearWater = false,
          nearGrass = false,
          asphDx = 0,
          asphDz = 0,
          hasAsph = false;
        for (const [ox, oz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [2, 0],
          [-2, 0],
          [0, 2],
          [0, -2],
        ]) {
          const nf = floorOf(ltx + ox, ltz + oz, llv);
          if (nf === F.WATER) nearWater = true;
          if (nf === F.GRASS) nearGrass = true;
          if (nf === F.ASPHALT) {
            hasAsph = true;
            asphDx += ox;
            asphDz += oz;
          }
        }
        const stName = areaAt(ltx, ltz, llv).name;
        const nearRail = def.decos.some(
          (d) =>
            d.kind === 'rail' &&
            Math.abs(d.y - ly) < 1.2 &&
            Math.hypot(l.x - (d.x + (d.x1 ?? d.x)) / 2, l.z - (d.z + (d.z1 ?? d.z)) / 2) <
              Math.hypot((d.x1 ?? d.x) - d.x, (d.z1 ?? d.z) - d.z) * 0.6 + 6,
        );
        if (inTruss) {
          // Truss-hung overhead caged industrial bridge pendant (never plants a tall pole inside bridge trusses!)
          b.add(cyl, 0x2b2840, at(trs(0, 4.18, 0, 0, 0, 0, 0.03, 0.72, 0.03)), 'none');
          b.add(cone, 0x35394d, at(trs(0, 3.74, 0, 0, 0, 0, 0.32, 0.24, 0.32)), 'smooth', 0.015);
          glows.push(make(ball, 0xffe9b0, trs(l.x, ly + 3.58, l.z, 0, 0, 0, 0.16)));
          glowSpots.push({ x: l.x, y: ly + 3.55, z: l.z, size: 2.2, color: 0xffcf7a, k: 0.65 });
        } else if (alleyWall) {
          // Wall-bracket alley sconce lantern mounted onto the nearest alley facade (zero center-lane poles!)
          const [wdx, wdz, dM] = alleyWall;
          const wx = l.x - wdx * dM;
          const wz = l.z - wdz * dM;
          const yaw = Math.atan2(wdx, wdz);
          const wat = (m: pc.Mat4) => trs(wx, ly, wz, 0, yaw, 0).mul(m);
          b.add(cube, 0x242138, wat(trs(0, 2.95, 0.04, 0, 0, 0, 0.24, 0.42, 0.08)), 'box', 0.014);
          b.add(cube, 0x2b2840, wat(trs(0, 3.06, 0.26, 0, 0, 0, 0.06, 0.06, 0.48)), 'none');
          b.add(cube, 0x2b2840, wat(trs(0, 2.9, 0.18, -0.58, 0, 0, 0.045, 0.045, 0.36)), 'none');
          b.add(
            cone,
            0x242138,
            wat(trs(0, 2.98, 0.46, 0, 0, 0, 0.24, 0.16, 0.24)),
            'smooth',
            0.014,
          );
          const gx = wx + wdx * 0.46,
            gz = wz + wdz * 0.46;
          glows.push(make(ball, 0xffe4a0, trs(gx, ly + 2.82, gz, 0, 0, 0, 0.14)));
          glowSpots.push({ x: gx, y: ly + 2.8, z: gz, size: 1.9, color: 0xffc068, k: 0.62 });
        } else if (llv >= 1 && lFloor !== F.ASPHALT && stName !== 'depot_bay') {
          // Grounded rooftop / balcony / open bridge passing-bay bulkhead bollard light (NEVER floats in sky or plants tall highway masts!)
          b.add(cube, 0x2f3246, at(trs(0, 0.12, 0, 0, 0, 0, 0.34, 0.24, 0.34)), 'box', 0.016);
          b.add(cyl, 0x3b3e54, at(trs(0, 0.68, 0, 0, 0, 0, 0.12, 0.92, 0.12)), 'smooth', 0.014);
          b.add(cyl, 0x242138, at(trs(0, 1.32, 0, 0, 0, 0, 0.17, 0.08, 0.17)), 'smooth', 0.012);
          glows.push(make(cyl, 0xffe8b0, trs(l.x, ly + 1.18, l.z, 0, 0, 0, 0.11, 0.22, 0.11)));
          glowSpots.push({ x: l.x, y: ly + 1.24, z: l.z, size: 2.0, color: 0xffcb78, k: 0.62 });
        } else if (nearRail || stName === 'depot_bay' || stName === 'industrial') {
          // Industrial steel yard floodlight mast
          b.add(cube, 0x3b3e52, at(trs(0, 0.22, 0, 0, 0, 0, 0.34, 0.44, 0.34)), 'box', 0.016);
          b.add(cyl, 0x62687e, at(trs(0, 2.15, 0, 0, 0, 0, 0.06, 3.8, 0.06)), 'smooth', 0.014);
          b.add(cube, 0x3b3e52, at(trs(0, 4.1, 0, 0, 0, 0, 0.72, 0.16, 0.44)), 'box', 0.018);
          glows.push(make(cube, 0xfff0c4, trs(l.x, ly + 3.98, l.z, 0, 0, 0, 0.6, 0.08, 0.32)));
          glowSpots.push({ x: l.x, y: ly + 3.94, z: l.z, size: 2.2, color: 0xffd27a, k: 0.65 });
        } else if (nearWater || nearGrass) {
          // Ornate cast-iron canal / plaza frosted globe streetlamp
          b.add(cyl, 0x242138, at(trs(0, 0.28, 0, 0, 0, 0, 0.18, 0.56, 0.18)), 'smooth', 0.018);
          b.add(cyl, 0x2b2840, at(trs(0, 1.82, 0, 0, 0, 0, 0.06, 2.75, 0.06)), 'smooth', 0.014);
          b.add(cyl, 0xc9a04a, at(trs(0, 3.16, 0, 0, 0, 0, 0.12, 0.1, 0.12)), 'none');
          glows.push(make(ball, 0xfff2cc, trs(l.x, ly + 3.44, l.z, 0, 0, 0, 0.24)));
          b.add(cone, 0x242138, at(trs(0, 3.74, 0, 0, 0, 0, 0.22, 0.22, 0.22)), 'smooth', 0.014);
          glowSpots.push({ x: l.x, y: ly + 3.44, z: l.z, size: 2.0, color: 0xffd180, k: 0.64 });
        } else if (hasAsph) {
          // Tall curved gooseneck urban avenue sodium streetlamp reaching gently toward the roadway
          const dirLen = Math.hypot(asphDx, asphDz) || 1;
          const yaw = Math.atan2(asphDx / dirLen, asphDz / dirLen);
          const arm = (m: pc.Mat4) => at(trs(0, 0, 0, 0, yaw, 0).mul(m));
          b.add(cyl, 0x2b2840, arm(trs(0, 0.26, 0, 0, 0, 0, 0.16, 0.52, 0.16)), 'smooth', 0.018);
          b.add(cyl, 0x35324c, arm(trs(0, 2.25, 0, 0, 0, 0, 0.058, 3.9, 0.058)), 'smooth', 0.014);
          // Graceful gooseneck arm + scrolled brace + teardrop cobra luminaire
          b.add(
            cube,
            0x35324c,
            arm(trs(0, 4.18, 0.38, -0.22, 0, 0, 0.07, 0.07, 0.82)),
            'box',
            0.014,
          );
          b.add(cube, 0x2b2840, arm(trs(0, 4.28, 0.78, 0, 0, 0, 0.34, 0.12, 0.48)), 'box', 0.016);
          const lx = l.x + (asphDx / dirLen) * 0.78;
          const lz = l.z + (asphDz / dirLen) * 0.78;
          glows.push(make(cube, 0xffe4a0, trs(lx, ly + 4.18, lz, 0, yaw, 0, 0.26, 0.07, 0.38)));
          glowSpots.push({ x: lx, y: ly + 4.1, z: lz, size: 2.2, color: 0xffbe5c, k: 0.64 });
        } else {
          // Alley / courtyard heritage bracket lantern
          b.add(cyl, 0x2b2840, at(trs(0, 0.22, 0, 0, 0, 0, 0.15, 0.44, 0.15)), 'smooth', 0.018);
          b.add(cyl, 0x2b2840, at(trs(0, 1.75, 0, 0, 0, 0, 0.055, 3.1, 0.055)), 'smooth', 0.014);
          b.add(cube, 0x2b2840, at(trs(0, 3.24, 0, 0, 0, 0, 0.34, 0.07, 0.34)), 'none');
          b.add(cone, 0x2b2840, at(trs(0, 3.74, 0, 0, 0, 0, 0.42, 0.24, 0.42)), 'smooth', 0.016);
          glows.push(make(cube, 0xffe9b0, trs(l.x, ly + 3.44, l.z, 0, 0, 0, 0.38, 0.34, 0.38)));
          glowSpots.push({ x: l.x, y: ly + 3.44, z: l.z, size: 1.9, color: 0xffc46b, k: 0.6 });
        }
      } else {
        // Street lamp: footing, post, a lantern under a flat cap.
        b.add(cyl, 0x2b2840, at(trs(0, 0.22, 0, 0, 0, 0, 0.15, 0.44, 0.15)), 'smooth', 0.018);
        b.add(cyl, 0x2b2840, at(trs(0, 1.75, 0, 0, 0, 0, 0.055, 3.1, 0.055)), 'smooth', 0.014);
        b.add(cube, 0x2b2840, at(trs(0, 3.24, 0, 0, 0, 0, 0.34, 0.07, 0.34)), 'none');
        b.add(cube, 0x2b2840, at(trs(0, 3.66, 0, 0, 0, 0, 0.62, 0.09, 0.62)), 'box', 0.018);
        glows.push(make(cube, 0xffe9b0, trs(l.x, ly + 3.44, l.z, 0, 0, 0, 0.42, 0.34, 0.42)));
        glowSpots.push({ x: l.x, y: ly + 3.44, z: l.z, size: 1.9, color: 0xffc46b, k: 0.6 });
      }
    }
  }
  // Decorative clutter goes into the same per-chunk batches (no extra draw calls).
  const dressing = buildDressing(ctx, batchFor, glows, glowSpots);
  for (const b of batches.values()) {
    // As Batch.build() would, but through the culling: the hulls are the solids a few centimetres bigger.
    const { solids, hulls } = b.take();
    if (solids.length) cull.put(merge(solids), toonMat);
    if (hulls.length) cull.put({ ...merge(hulls), nor: [] }, inkBack, true);
  }
  if (glows.length) cull.put(merge(glows), mat(drawAs(DRAW.GLOW, makeUnlit({ fog: true }))), true);
  // Crisp double-sided black-on-yellow `MAX 2.1M` clearance text on procedural `garage_ramp` overhead bars (`storeys.ts`).
  for (const r of def.ramps) {
    if (r.ladder || r.style !== 'garage_ramp') continue;
    const dx = RAMP_DX[r.dir],
      dz = RAMP_DZ[r.dir],
      alongX = dx !== 0,
      sgn = alongX ? dx : dz,
      yb = r.lv * STOREY;
    const low = (sgn > 0 ? (alongX ? r.x0 : r.z0) : (alongX ? r.x1 : r.z1) + 1) * T;
    const w0 = (alongX ? r.z0 : r.x0) * T,
      w1 = ((alongX ? r.z1 : r.x1) + 1) * T;
    const width = w1 - w0,
      wm = (w0 + w1) * 0.5;
    const gA = low + sgn * 0.4;
    const sw = Math.min(width - 0.6, 2.2),
      sh = 0.16;
    if (alongX) {
      sign(
        'MAX 2.1M',
        trs(gA + 0.075, yb + 2.55, wm, 0, Math.PI / 2, 0),
        sw,
        sh,
        0x1a1726,
        0xf2c14e,
      );
      sign(
        'MAX 2.1M',
        trs(gA - 0.075, yb + 2.55, wm, 0, -Math.PI / 2, 0),
        sw,
        sh,
        0x1a1726,
        0xf2c14e,
      );
    } else {
      sign('MAX 2.1M', trs(wm, yb + 2.55, gA + 0.075, 0, 0, 0), sw, sh, 0x1a1726, 0xf2c14e);
      sign('MAX 2.1M', trs(wm, yb + 2.55, gA - 0.075, 0, Math.PI, 0), sw, sh, 0x1a1726, 0xf2c14e);
    }
  }
  if (signQuads.length) {
    // Pack the plates in rows (tallest first) with generous 6 px padding so mipmaps never bleed opaque
    // neighbors into transparent-background spray sprites.
    const PAD = 3;
    const list = [...signSprites.values()].sort((a, b) => b.ph - a.ph);
    let x = 0,
      y = 0,
      row = 0;
    for (const sp of list) {
      if (x + sp.pw + PAD * 2 > SIGN_W) {
        x = 0;
        y += row;
        row = 0;
      }
      sp.px = x + PAD;
      sp.py = y + PAD;
      x += sp.pw + PAD * 2;
      row = Math.max(row, sp.ph + PAD * 2);
    }
    const ah = y + row,
      gOpaque: Geo = { pos: [], nor: [], col: [], uv: [], idx: [] },
      gAlpha: Geo = { pos: [], nor: [], col: [], uv: [], idx: [] };
    for (const q of signQuads) {
      const target = q.sp.alpha ? gAlpha : gOpaque;
      const b = target.pos.length / 3,
        { sp } = q,
        u0 = sp.px / SIGN_W,
        u1 = (sp.px + sp.pw) / SIGN_W,
        v0 = sp.py / ah,
        v1 = (sp.py + sp.ph) / ah;
      for (const v of q.p) target.pos.push(v);
      for (let i = 0; i < 4; i++) target.col.push(q.k, q.k, q.k);
      target.uv.push(u0, v1, u1, v1, u1, v0, u0, v0);
      target.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const tex = canvasTexture(() => {
      const cv = document.createElement('canvas');
      cv.width = SIGN_W;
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
        let size = sp.ph * 0.56;
        c.font = `900 ${size}px ${SIGN_FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const room = Math.min(sp.pw * 0.74, Math.max(sp.pw * 0.6, sp.pw - e * 16));
        const measureW = () => {
          const m = c.measureText(sp.text);
          const bbox = (m.actualBoundingBoxLeft ?? 0) + (m.actualBoundingBoxRight ?? 0);
          return Math.max(m.width, bbox);
        };
        const tw = measureW();
        if (tw > room) {
          size *= (room / tw) * 0.94;
          c.font = `900 ${size}px ${SIGN_FONT}`;
          const tw2 = measureW();
          if (tw2 > room) {
            size *= (room / tw2) * 0.88;
            c.font = `900 ${size}px ${SIGN_FONT}`;
          }
        }
        c.fillStyle = hex(sp.fg);
        c.fillText(sp.text, sp.pw / 2, sp.ph / 2 + size * 0.04, room);
        c.restore();
      }
      return cv;
    });
    textures.push(tex);
    if (gOpaque.idx.length) cull.put(gOpaque, mat(drawAs(DRAW.PIECE, makeUnlit({ tex }))), true);
    if (gAlpha.idx.length)
      cull.put(gAlpha, mat(makeUnlit({ tex, blend: 'normal', depthWrite: false })), true);
  }

  function drawProp(b: Batch, p: Prop): void {
    // A bench, crate, bin, barrel, bush or pallet on a footprint bigger than one of them (PROP_SIZE) is a row or a
    // grid of whole ones, not one stretched (or one small in a big block).
    const units = propUnits(p);
    if (units.length > 1) {
      for (const u of units) drawProp(b, u);
      return;
    }
    const cx = (p.x + p.w / 2) * T,
      cz = (p.z + p.d / 2) * T,
      r = hash2(p.x * 5 + 3, p.z * 7 + 1);
    const ry = p.rot ?? (p.w > p.d ? Math.PI / 2 : 0);
    const len = Math.max(p.w, p.d) * T,
      wid = Math.min(p.w, p.d) * T;
    const at = (m: pc.Mat4, rot = ry) => trs(cx, (p.lv ?? 0) * STOREY, cz, 0, rot, 0).mul(m);
    const col = p.color;
    // Standing in for something else (Prop.look): drawn by proplooks.ts, in this same batch.
    const fog0 = fogSources.length;
    if (
      p.look &&
      drawPropLook(b, p, def.props, fogSources, (x, z) => !isWall(x, z, p.lv ?? 0), lookKit)
    ) {
      // A fog machine's plume climbs well over the rooftops in the open; under a roof or a slab it stops short of that.
      const lv = p.lv ?? 0,
        tx = Math.floor(p.x + p.w / 2),
        tz = Math.floor(p.z + p.d / 2),
        roofed =
          isIndoor(floorOf(tx, tz, lv)) ||
          (lv + 1 < def.levels && floorOf(tx, tz, lv + 1) !== F.NONE);
      const isBlueprint = p.look.endsWith('_kit');
      for (let i = fog0; i < fogSources.length; i++) {
        const cap = roofed ? Math.max(0.6, lv * STOREY + CEIL_H - 0.7 - fogSources[i].y) : 6;
        fogSources[i].rise = isBlueprint
          ? Math.min(fogSources[i].rise, cap)
          : Math.min(p.look === 'leak' ? 1.8 : 99, cap);
      }
      return;
    }
    switch (p.type) {
      case 'car':
      case 'van': {
        // (An `ambulance` is the van as it is, white unless coloured, with a light bar, a stripe and a blue cross; on
        // a dark body it is a police van: a white stripe, an all-blue bar, no cross.)
        const amb = p.type === 'van' && p.look === 'ambulance',
          c = col ?? (amb ? 0xf4f4f4 : 0xff6b6b),
          van = p.type === 'van',
          l = Math.min(len - 0.3, 3.8);
        b.add(cube, c, at(trs(0, van ? 1.0 : 0.62, 0, 0, 0, 0, 1.7, van ? 1.5 : 0.7, l)));
        // Windows. The van's are its cab's side windows: a hair wider than the body and under its roof (level
        // with the roof, they only ever showed as a flickering patch on top).
        b.add(
          cube,
          0xbfe6ff,
          at(
            trs(
              0,
              van ? 1.44 : 1.25,
              van ? -l * 0.36 : 0.15,
              0,
              0,
              0,
              van ? 1.72 : 1.45,
              van ? 0.58 : 0.6,
              van ? 0.5 : 1.9,
            ),
          ),
        );
        if (!van) b.add(cube, c, at(trs(0, 1.58, 0.15, 0, 0, 0, 1.5, 0.08, 1.95)), 'none');
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            b.add(
              cyl,
              0x2b2540,
              at(trs(sx * 0.85, 0.34, sz * l * 0.32, 0, 0, Math.PI / 2, 0.34, 0.26, 0.34)),
              'smooth',
            );
        for (const sx of [-1, 1])
          b.add(
            cube,
            0xfff3a8,
            at(trs(sx * 0.55, 0.7, -l / 2 - 0.01, 0, 0, 0, 0.3, 0.18, 0.06)),
            'none',
          );
        // Bumpers, tail lights, hubcaps, a belt line and (on cars) window pillars.
        for (const sz of [-1, 1])
          b.add(
            cube,
            0x3a3554,
            at(trs(0, 0.38, sz * (l / 2 + 0.03), 0, 0, 0, 1.76, 0.2, 0.14)),
            'box',
            0.02,
          );
        for (const sx of [-1, 1])
          b.add(
            cube,
            0xff4d5e,
            at(trs(sx * 0.6, 0.72, l / 2 + 0.01, 0, 0, 0, 0.26, 0.14, 0.05)),
            'none',
          );
        b.add(cube, 0x2b2540, at(trs(0, 0.62, -l / 2 - 0.012, 0, 0, 0, 0.62, 0.16, 0.04)), 'none');
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            b.add(
              cyl,
              0xc9c6d6,
              at(trs(sx * 0.99, 0.34, sz * l * 0.32, 0, 0, Math.PI / 2, 0.16, 0.02, 0.16)),
              'none',
            );
        // (Not on an ambulance: its stripe runs there.)
        for (const sx of amb ? [] : [-1, 1])
          b.add(
            cube,
            0x2b2540,
            at(trs(sx * 0.856, van ? 0.9 : 0.66, 0, 0, 0, 0, 0.012, 0.03, l * 0.9)),
            'none',
          );
        if (!van) {
          for (const sx of [-1, 1])
            for (const sz of [-0.8, 0.15, 1.1])
              b.add(cube, c, at(trs(sx * 0.7, 1.26, sz, 0, 0, 0, 0.1, 0.62, 0.1)), 'none');
          b.add(cube, 0x2b2540, at(trs(0, 0.98, 0.15, 0, 0, 0, 1.72, 0.03, 1.96)), 'none');
        } else {
          b.add(cube, 0x2b2540, at(trs(0, 1.0, l * 0.5 + 0.012, 0, 0, 0, 0.03, 1.3, 0.02)), 'none');
          for (const sx of [-1, 1])
            b.add(
              cube,
              0xbfe6ff,
              at(trs(sx * 0.856, 1.42, -l * 0.3, 0, 0, 0, 0.02, 0.46, 0.6)),
              'none',
            );
          if (!amb)
            b.add(cube, 0xfff1e0, at(trs(0, 1.1, l * 0.12, 0, 0, 0, 1.72, 0.22, l * 0.5)), 'none');
        }
        if (amb) {
          const police =
              (((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) / 255 < 0.55,
            stripe = police ? 0xf4f4f4 : 0xe03131,
            BLUE = 0x5aa2ff;
          // The bar across the cab roof (thin, just over the van's PROP_TOP) on a dark base: one lens red and one blue,
          // or on a police van blue and blue-white. The lenses are lit (the glow mesh), so they show on any body colour.
          b.add(
            cube,
            0x2b2540,
            at(trs(0, 1.775, -l * 0.3, 0, 0, 0, 1.16, 0.05, 0.34)),
            'box',
            0.015,
          );
          for (const sx of [-1, 1])
            glows.push(
              make(
                cube,
                sx > 0 ? BLUE : police ? 0xdff0ff : 0xff3344,
                at(trs(sx * 0.26, 1.85, -l * 0.3, 0, 0, 0, 0.48, 0.1, 0.24)),
              ),
            );
          b.add(cube, 0xc9c6d6, at(trs(0, 1.85, -l * 0.3, 0, 0, 0, 0.05, 0.12, 0.27)), 'none');
          // A windscreen on the cab's front face.
          b.add(cube, 0xbfe6ff, at(trs(0, 1.42, -l / 2 - 0.004, 0, 0, 0, 1.46, 0.5, 0.03)), 'none');
          b.add(cube, 0x2b2540, at(trs(0, 1.42, -l / 2 - 0.012, 0, 0, 0, 0.04, 0.5, 0.03)), 'none');
          b.add(cube, stripe, at(trs(0, 0.95, 0.02, 0, 0, 0, 1.75, 0.22, l * 0.97)), 'none');
          b.add(cube, stripe, at(trs(0, 0.95, l / 2 + 0.006, 0, 0, 0, 1.6, 0.22, 0.012)), 'none');
          for (const sx of [-1, 1]) {
            if (!police) {
              b.add(
                cyl,
                0xffffff,
                at(trs(sx * 0.866, 1.4, l * 0.16, 0, 0, Math.PI / 2, 0.3, 0.02, 0.3)),
                'none',
              );
              b.add(
                cube,
                0x3f7cc4,
                at(trs(sx * 0.884, 1.4, l * 0.16, 0, 0, 0, 0.012, 0.4, 0.13)),
                'none',
              );
              b.add(
                cube,
                0x3f7cc4,
                at(trs(sx * 0.884, 1.4, l * 0.16, 0, 0, 0, 0.012, 0.13, 0.4)),
                'none',
              );
            }
            b.add(
              cube,
              0x2b2540,
              at(trs(sx * 0.1, 1.05, l / 2 + 0.02, 0, 0, 0, 0.05, 0.16, 0.03)),
              'none',
            );
          }
        }
        break;
      }
      case 'bus':
      case 'truck': {
        const c = col ?? (p.type === 'bus' ? 0xffc94a : 0xe8e3f0),
          w = Math.min(wid - 0.2, 2.5),
          l = len - 0.3;
        if (p.type === 'bus') {
          b.add(cube, c, at(trs(0, 1.55, 0, 0, 0, 0, w, 2.5, l)));
          b.add(cube, 0x3b3a66, at(trs(0, 2.0, 0, 0, 0, 0, w + 0.04, 0.8, l * 0.92)), 'none');
          b.add(
            cube,
            0xbfe6ff,
            at(trs(0, 2.0, -l / 2 - 0.01, 0, 0, 0, w * 0.85, 0.9, 0.06)),
            'none',
          );
        } else {
          b.add(cube, c, at(trs(0, 1.75, l * 0.12, 0, 0, 0, w, 2.7, l * 0.74)));
          // The cab takes the body's colour, a shade darker. Army olive: a darker cab, a canvas tilt over hoops, a white star plate.
          const army = c === 0x5a6b3a || c === 0x5f6b3f,
            cabW = w * 0.95;
          b.add(
            cube,
            army ? 0x4a5a30 : tone(c, 0.82),
            at(trs(0, 1.2, -l * 0.38, 0, 0, 0, cabW, 1.8, l * 0.22)),
          );
          b.add(cube, 0xbfe6ff, at(trs(0, 1.6, -l * 0.49, 0, 0, 0, w * 0.8, 0.6, 0.05)), 'none');
          for (const sx of [-1, 1])
            b.add(
              cube,
              0xfff3a8,
              at(trs(sx * w * 0.32, 0.72, -l * 0.49 - 0.012, 0, 0, 0, 0.3, 0.18, 0.05)),
              'none',
            );
          b.add(
            cube,
            0x3a3554,
            at(trs(0, 0.42, -l * 0.49 - 0.03, 0, 0, 0, cabW + 0.06, 0.22, 0.14)),
            'box',
            0.02,
          );
          if (army) {
            for (const k of [-0.3, 0, 0.3])
              b.add(
                cube,
                0x4a5530,
                at(trs(0, 1.79, l * 0.12 + k * l * 0.74, 0, 0, 0, w + 0.16, 2.78, 0.12)),
                'none',
              );
            b.add(
              cube,
              0x2b2540,
              at(trs(0, 1.3, l * 0.49 + 0.012, 0, 0, 0, w * 0.94, 0.05, 0.03)),
              'none',
            ); // tailgate line
            b.add(
              cube,
              0x4a5530,
              at(trs(0, 0.82, l * 0.49 + 0.02, 0, 0, 0, w * 0.96, 0.86, 0.05)),
              'none',
            ); // tailgate
            for (const sx of [-1, 1])
              b.add(
                cube,
                0xf4f4ff,
                at(trs(sx * (cabW / 2 + 0.012), 1.05, -l * 0.38, 0, 0, 0, 0.03, 0.5, 0.5)),
                'none',
              );
            for (const sx of [-1, 1])
              b.add(
                cube,
                0x4a5a30,
                at(
                  trs(sx * (cabW / 2 + 0.03), 1.05, -l * 0.38, Math.PI / 4, 0, 0, 0.02, 0.26, 0.26),
                ),
                'none',
              ); // the star, as a diamond
          }
        }
        for (const sx of [-1, 1])
          for (const sz of [-0.36, 0.36])
            b.add(
              cyl,
              0x2b2540,
              at(trs(sx * w * 0.45, 0.45, sz * l, 0, 0, Math.PI / 2, 0.45, 0.3, 0.45)),
              'smooth',
            );
        break;
      }
      case 'container': {
        const c = col ?? [0xd9534f, 0x3f7cc4, 0x4fa36a, 0xe39b3a][Math.floor(r * 4)];
        b.add(cube, c, at(trs(0, 1.3, 0, 0, 0, 0, wid - 0.15, 2.6, len - 0.1)));
        for (let i = -3; i <= 3; i++)
          b.add(cube, c, at(trs(0, 1.3, (i / 7) * len, 0, 0, 0, wid - 0.05, 2.45, 0.08)), 'none');
        // Dark base rail, corner posts and locking bars on the door end.
        b.add(cube, 0x2b2540, at(trs(0, 0.09, 0, 0, 0, 0, wid - 0.11, 0.18, len - 0.06)), 'none');
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            b.add(
              cube,
              0x3a3554,
              at(trs(sx * (wid / 2 - 0.1), 1.3, sz * (len / 2 - 0.07), 0, 0, 0, 0.14, 2.64, 0.14)),
              'none',
            );
        // (Two pairs about the door seam, at most 0.5 m apart: on a wide box they used to spread metres across the end.)
        const gap = Math.min(0.5, (wid - 0.4) * 0.3);
        for (const sx of [-1.5, -0.5, 0.5, 1.5])
          b.add(
            cube,
            tone(c, 1.35),
            at(trs(sx * gap, 1.3, -len / 2 + 0.03, 0, 0, 0, 0.05, 2.2, 0.05)),
            'none',
          );
        b.add(cube, 0x2b2540, at(trs(0, 1.3, -len / 2 + 0.042, 0, 0, 0, 0.03, 2.4, 0.02)), 'none');
        b.add(
          cube,
          0xfff1e0,
          at(trs(0, 1.9, len / 2 - 0.04, 0, 0, 0, Math.min(1.2, (wid - 0.4) * 0.5), 0.4, 0.02)),
          'none',
        );
        break;
      }
      case 'barrier':
        // (`color` paints the concrete, the foot a shade darker; the red stripe and its reflectors stay.)
        b.add(cube, col ?? 0xc9c6d6, at(trs(0, 0.45, 0, 0, 0, 0, wid * 0.4, 0.9, len - 0.1)));
        b.add(cube, 0xff6b6b, at(trs(0, 0.75, 0, 0, 0, 0, wid * 0.42, 0.12, len - 0.08)), 'none');
        // Splayed concrete foot, white reflector blocks along the stripe.
        b.add(
          cube,
          col !== undefined ? tone(col, 0.84) : 0xa9a6ba,
          at(trs(0, 0.12, 0, 0, 0, 0, wid * 0.62, 0.24, len - 0.06)),
          'box',
          0.02,
        );
        for (let i = 0, n = Math.max(2, Math.round(len / 1.0)); i < n; i++)
          b.add(
            cube,
            0xfff6e0,
            at(
              trs(
                0,
                0.75,
                -len / 2 + (i + 0.5) * (len / n),
                0,
                0,
                0,
                wid * 0.44,
                0.15,
                (len / n) * 0.34,
              ),
            ),
            'none',
          ); // 1.5 cm proud of the stripe (5 mm flickered)
        break;
      case 'pallet': {
        // Slatted wooden shipping pallet (runners + deck boards) loaded with strapped freight crates, cartons & cargo sacks
        // (eliminates the untextured beige/pink placeholder cube on an orange slab!)
        const pw = wid * 0.88,
          pl = len * 0.88;
        const woodDk = 0x8a5e32,
          woodLt = 0xb5854b;
        // 3 bottom stringer runners + 4 spaced top deck slats
        for (const sx of [-pw * 0.42, 0, pw * 0.42])
          b.add(cube, woodDk, at(trs(sx, 0.06, 0, 0, 0, 0, 0.1, 0.12, pl)), 'none');
        for (let si = 0; si < 4; si++) {
          const sz = -pl * 0.39 + (pl * 0.78 * si) / 3;
          b.add(cube, woodLt, at(trs(0, 0.145, sz, 0, 0, 0, pw, 0.05, pl * 0.18)), 'box', 0.014);
        }
        const cargoA = col ?? [0x9c6e44, 0x4b6a82, 0x7a5c4a, 0x5c7258][Math.floor(r * 4)];
        const cargoB = [0xc9a46c, 0x7f8fa6, 0xb8744a, 0x8e7c64][
          Math.floor(hash2(p.x + 5, p.z + 9) * 4)
        ];
        const cw1 = pw * 0.48,
          ch1 = 0.56 + (r % 0.25),
          cl1 = pl * 0.44;
        // Primary strapped freight crate + corner cleats + shipping stencil label
        b.add(
          cube,
          cargoA,
          at(trs(-pw * 0.16, 0.17 + ch1 / 2, -pl * 0.14, 0, (r - 0.5) * 0.14, 0, cw1, ch1, cl1)),
          'box',
          0.018,
        );
        b.add(
          cube,
          0x2d2a3d,
          at(
            trs(
              -pw * 0.16,
              0.17 + ch1 / 2,
              -pl * 0.14,
              0,
              (r - 0.5) * 0.14,
              0,
              cw1 + 0.02,
              0.05,
              cl1 + 0.02,
            ),
          ),
          'none',
        );
        b.add(
          cube,
          0xf2ead8,
          at(
            trs(
              -pw * 0.16,
              0.17 + ch1 * 0.68,
              -pl * 0.14 - cl1 * 0.505,
              0,
              (r - 0.5) * 0.14,
              0,
              cw1 * 0.44,
              ch1 * 0.28,
              0.015,
            ),
          ),
          'none',
        );
        // Secondary stacked carton + tucked burlap sack / cargo keg
        const ch2 = 0.42;
        b.add(
          cube,
          cargoB,
          at(
            trs(
              pw * 0.19,
              0.17 + ch2 / 2,
              pl * 0.16,
              0,
              -0.18 + r * 0.3,
              0,
              pw * 0.38,
              ch2,
              pl * 0.36,
            ),
          ),
          'box',
          0.016,
        );
        b.add(
          cube,
          tone(cargoB, 0.78),
          at(
            trs(
              pw * 0.19,
              0.17 + ch2 + 0.01,
              pl * 0.16,
              0,
              -0.18 + r * 0.3,
              0,
              pw * 0.39,
              0.02,
              0.05,
            ),
          ),
          'none',
        );
        b.add(
          cyl,
          0x3c526b,
          at(trs(pw * 0.22, 0.42, -pl * 0.2, 0, 0, 0, 0.2, 0.5, 0.2)),
          'smooth',
          0.014,
        );
        break;
      }
      case 'barrel': {
        // Pair of ribbed 55-gallon steel drums with rolled top/bottom chimes, twin rolling hoops, stripe & bung cap
        const drumAt = (dx: number, dz: number, dc: number, stripeC: number) => {
          b.add(cyl, dc, at(trs(dx, 0.58, dz, 0, 0, 0, 0.42, 1.14, 0.42)), 'smooth', 0.018);
          for (const hy of [0.04, 0.38, 0.78, 1.14]) {
            b.add(
              cyl,
              tone(dc, hy > 0.2 && hy < 1 ? 0.76 : 0.65),
              at(trs(dx, hy, dz, 0, 0, 0, 0.445, 0.055, 0.445)),
              'none',
            );
          }
          b.add(cyl, stripeC, at(trs(dx, 0.58, dz, 0, 0, 0, 0.432, 0.24, 0.432)), 'none');
          b.add(cyl, 0x262436, at(trs(dx, 1.16, dz, 0, 0, 0, 0.36, 0.02, 0.36)), 'none');
          b.add(
            cyl,
            0xcfd6e4,
            at(trs(dx + 0.14, 1.18, dz + 0.08, 0, 0, 0, 0.055, 0.04, 0.055)),
            'none',
          );
        };
        const c1 = col ?? (r < 0.5 ? 0x3568a8 : 0xc44842);
        const c2 = col ? tone(col, 0.82) : r < 0.5 ? 0xc44842 : 0x3568a8;
        drumAt(-0.35, -0.3, c1, 0xf2c14e);
        drumAt(0.4, 0.35, c2, 0xeae4d6);
        break;
      }
      case 'crate': {
        // (`color` paints the boards of both crates; rails, posts and battens are shades of it.)
        const rail = col !== undefined ? tone(col, 0.84) : 0xa9763a;
        b.add(cube, col ?? 0xc8924e, at(trs(0, 0.95, 0, 0, 0, 0, 1.9), (r - 0.5) * 0.12));
        b.add(cube, rail, at(trs(0, 0.95, 0, 0, 0, 0, 1.94, 0.22, 1.94), (r - 0.5) * 0.12), 'none');
        // Slatted sides: top/bottom rails and corner posts standing a little proud.
        for (const y of [0.12, 1.78])
          b.add(cube, rail, at(trs(0, y, 0, 0, 0, 0, 1.96, 0.2, 1.96), (r - 0.5) * 0.12), 'none');
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            b.add(
              cube,
              col !== undefined ? tone(col, 0.75) : 0x96652f,
              at(trs(sx * 0.9, 0.95, sz * 0.9, 0, 0, 0, 0.2, 1.92, 0.2), (r - 0.5) * 0.12),
              'none',
            );
        for (const y of [0.5, 1.4])
          b.add(
            cube,
            col !== undefined ? tone(col, 0.92) : 0xb9843f,
            at(trs(0, y, 0, 0, 0, 0, 1.915, 0.03, 1.915), (r - 0.5) * 0.12),
            'none',
          );
        b.add(
          cube,
          0xfff1c9,
          at(trs(0.3, 1.25, -0.96, 0, 0, 0, 0.5, 0.3, 0.02), (r - 0.5) * 0.12),
          'none',
        );
        b.add(
          cube,
          col !== undefined ? tone(col, r < 0.5 ? 1.06 : 0.92) : r < 0.5 ? 0xd9a55e : 0x7fa8c9,
          at(trs((r - 0.5) * 0.3, 2.55, (r - 0.5) * 0.2, 0, r * 2, 0, 1.3), 0),
        );
        break;
      }
      case 'dumpster':
        b.add(cube, 0x3f9f7b, at(trs(0, 0.85, 0, 0, 0, 0, 1.8, 1.7, 1.7)));
        b.add(cube, 0x2f7a5e, at(trs(0, 1.78, 0.1, 0.12, 0, 0, 1.9, 0.14, 1.85)));
        b.add(cube, 0xffe7a3, at(trs(0, 1.0, -0.86, 0, 0, 0, 0.9, 0.3, 0.03)), 'none');
        break;
      case 'tree': {
        // On paved urban streets/plazas/promenades, seat every tree in a dressed granite planter curb + dark soil grate!
        const tf = floorOf(Math.floor(cx / T), Math.floor(cz / T), p.lv ?? 0);
        if (tf === F.CONCRETE || tf === F.SIDEWALK || tf === F.ASPHALT || tf === F.TILES) {
          b.add(cyl, 0x8f8ca4, at(trs(0, 0.14, 0, 0, 0, 0, 0.78, 0.28, 0.78)), 'smooth', 0.02);
          b.add(cyl, 0xb8b4cc, at(trs(0, 0.29, 0, 0, 0, 0, 0.84, 0.06, 0.84)), 'smooth', 0.016);
          b.add(cyl, 0x352b26, at(trs(0, 0.24, 0, 0, 0, 0, 0.64, 0.08, 0.64)), 'none');
        }
        b.add(cyl, 0x8a5a3c, at(trs(0, 1.0, 0, 0, 0, 0, 0.3, 2.0, 0.3)), 'smooth');
        b.add(ball, 0x4fae6a, at(trs(0, 3.0, 0, 0, r * 6, 0, 1.45, 1.3, 1.45)), 'smooth', 0.06);
        b.add(ball, 0x6cc67a, at(trs(0.55, 3.95, 0.25, 0, r * 3, 0, 0.95), r * 6), 'smooth', 0.06);
        b.add(ball, 0x5fbb72, at(trs(-0.7, 3.5, -0.35, 0, 0, 0, 0.8), r * 6), 'smooth', 0.06);
        // Root flare, a low branch stub and a pale highlight clump on the moonlit side.
        b.add(cone, 0x7a4f35, at(trs(0, 0.25, 0, 0, 0, 0, 0.26, 0.5, 0.26)), 'smooth', 0.02);
        b.add(
          ball,
          0x449a5e,
          at(trs(0.2, 2.45, -0.75, 0, 0, 0, 0.75, 0.6, 0.75), r * 6),
          'smooth',
          0.05,
        );
        b.add(ball, 0x8fdc92, at(trs(-0.35, 4.05, 0.55, 0, 0, 0, 0.5, 0.36, 0.5), r * 6), 'none');
        break;
      }
      case 'pine':
        b.add(cyl, 0x7a4f35, at(trs(0, 0.8, 0, 0, 0, 0, 0.25, 1.6, 0.25)), 'smooth');
        for (let i = 0; i < 3; i++)
          b.add(
            cone,
            i === 1 ? 0x3f8f5f : 0x357f55,
            at(trs(0, 1.6 + i * 1.15, 0, 0, r * 4 + i, 0, 1.5 - i * 0.35, 1.9, 1.5 - i * 0.35)),
            'smooth',
            0.05,
          );
        break;
      case 'bush': {
        // Multi-cluster stylized botanical shrub; auto-seated inside a stone planter curb on paved urban floors!
        const bf = floorOf(Math.floor(cx / T), Math.floor(cz / T), p.lv ?? 0);
        const onPaving =
          bf === F.CONCRETE || bf === F.SIDEWALK || bf === F.ASPHALT || bf === F.TILES;
        const gA = 0x3f8f54,
          gB = 0x52a666,
          gC = 0x67ba78;
        if (onPaving) {
          b.add(cyl, 0x86839b, at(trs(0, 0.11, 0, 0, 0, 0, 0.72, 0.22, 0.72)), 'smooth', 0.018);
          b.add(cyl, 0xb2aec6, at(trs(0, 0.23, 0, 0, 0, 0, 0.77, 0.05, 0.77)), 'smooth', 0.014);
          b.add(cyl, 0x3b2d26, at(trs(0, 0.19, 0, 0, 0, 0, 0.6, 0.08, 0.6)), 'none');
        } else {
          b.add(cyl, 0x3b2d26, at(trs(0, 0.06, 0, 0, 0, 0, 0.62, 0.12, 0.62)), 'none');
        }
        const by = onPaving ? 0.14 : 0;
        b.add(ball, gA, at(trs(0, 0.44 + by, 0, 0, r * 6, 0, 0.68, 0.5, 0.68)), 'smooth', 0.036);
        b.add(
          ball,
          gB,
          at(trs(-0.36, 0.36 + by, 0.26, 0, r * 3, 0, 0.46, 0.38, 0.46)),
          'smooth',
          0.03,
        );
        b.add(
          ball,
          gB,
          at(trs(0.38, 0.34 + by, -0.22, 0, r * 4, 0, 0.44, 0.36, 0.44)),
          'smooth',
          0.03,
        );
        b.add(
          ball,
          gC,
          at(trs(0.14, 0.68 + by, 0.12, 0, r * 5, 0, 0.42, 0.34, 0.42)),
          'smooth',
          0.028,
        );
        if (r < 0.42) {
          const fl = r < 0.21 ? 0xffe4a0 : 0xffa6cb;
          b.add(ball, fl, at(trs(-0.22, 0.62 + by, 0.32, 0, 0, 0, 0.08)), 'none');
          b.add(ball, fl, at(trs(0.28, 0.58 + by, -0.14, 0, 0, 0, 0.075)), 'none');
          b.add(ball, fl, at(trs(0.06, 0.88 + by, 0.16, 0, 0, 0, 0.07)), 'none');
        }
        break;
      }
      case 'rock':
        b.add(
          ball,
          0x8a8197,
          at(trs(0, 0.55, 0, 0.2, r * 6, 0.1, wid * 0.55, 1.0, len * 0.55)),
          'smooth',
          0.05,
        );
        break;
      case 'fountain': {
        // Multi-tiered carved limestone civic fountain (dry stone variant when `color` is passed).
        const stone = col ?? 0xb8b3cc,
          stoneDk = tone(stone, 0.78),
          stoneLt = lift(stone, 0.24),
          dry = col !== undefined;
        // Stepped outer stone basin plinth + molded coping rim + recessed inner basin
        b.add(cyl, stoneDk, at(trs(0, 0.09, 0, 0, 0, 0, 1.98, 0.18, 1.98)), 'smooth', 0.024);
        b.add(cyl, stone, at(trs(0, 0.38, 0, 0, 0, 0, 1.88, 0.44, 1.88)), 'smooth', 0.026);
        b.add(cyl, stoneLt, at(trs(0, 0.63, 0, 0, 0, 0, 1.96, 0.12, 1.96)), 'smooth', 0.02);
        // Water pool (or dry recessed basin floor) + central foam ripple ring
        b.add(
          cyl,
          dry ? tone(stone, 0.68) : 0x52bcd6,
          at(trs(0, dry ? 0.34 : 0.58, 0, 0, 0, 0, 1.66, 0.1, 1.66)),
          'none',
        );
        if (!dry) {
          // Concentric frothy splash ripple rings on the main pool surface where the cascading jets land
          b.add(cyl, 0x9cecf5, at(trs(0, 0.638, 0, 0, 0, 0, 1.32, 0.02, 1.32)), 'none');
          b.add(cyl, 0x52bcd6, at(trs(0, 0.644, 0, 0, 0, 0, 1.18, 0.02, 1.18)), 'none');
          b.add(cyl, 0xbef6ff, at(trs(0, 0.648, 0, 0, 0, 0, 0.86, 0.018, 0.86)), 'none');
          b.add(cyl, 0x52bcd6, at(trs(0, 0.652, 0, 0, 0, 0, 0.74, 0.018, 0.74)), 'none');
        }
        // Stepped central pedestal + fluted shaft + wide mid-tier scalloped catch-basin bowl
        b.add(cube, stoneDk, at(trs(0, 0.72, 0, 0, Math.PI / 4, 0, 0.74, 0.34, 0.74)), 'box', 0.02);
        b.add(cyl, stone, at(trs(0, 1.1, 0, 0, 0, 0, 0.3, 0.68, 0.3)), 'smooth', 0.02);
        b.add(cyl, stoneLt, at(trs(0, 1.46, 0, 0, 0, 0, 0.96, 0.2, 0.96)), 'smooth', 0.024);
        b.add(cyl, stoneDk, at(trs(0, 1.35, 0, 0, 0, 0, 0.76, 0.12, 0.76)), 'none');
        if (!dry) {
          b.add(cyl, 0x76dcf0, at(trs(0, 1.56, 0, 0, 0, 0, 0.82, 0.05, 0.82)), 'none');
        }
        // Upper sculpted finial urn + multi-segment curved parabolic cascading water arcs & frothy mist crown
        b.add(cyl, stone, at(trs(0, 1.78, 0, 0, 0, 0, 0.22, 0.42, 0.22)), 'smooth', 0.018);
        b.add(cyl, stoneLt, at(trs(0, 2.02, 0, 0, 0, 0, 0.44, 0.14, 0.44)), 'smooth', 0.018);
        b.add(ball, stoneLt, at(trs(0, 2.16, 0, 0, 0, 0, 0.16, 0.2, 0.16)), 'smooth', 0.014);
        if (!dry) {
          // Soft tiered misty water crown + graceful multi-bead cascading parabolic arcs (zero stiff neon cylinder sticks!)
          b.add(ball, 0xc8f4ff, at(trs(0, 2.34, 0, 0, 0, 0, 0.09, 0.14, 0.09)), 'none');
          b.add(ball, 0xe4fbff, at(trs(0, 2.52, 0, 0, 0, 0, 0.16, 0.11, 0.16)), 'none');
          glows.push(make(ball, 0xd8fbff, at(trs(0, 2.56, 0, 0, 0, 0, 0.11, 0.08, 0.11))));
          // 4 upper beaded parabolic fountain arcs curving from finial nozzle into mid catch-basin
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2;
            const ca = Math.cos(a),
              sa = Math.sin(a);
            for (let s = 0; s < 6; s++) {
              const t = (s + 0.5) / 6;
              const rad = 0.08 + t * 0.62;
              const y = 2.48 + 0.3 * t - 1.22 * t * t;
              const rDrop = 0.044 - t * 0.012;
              b.add(
                ball,
                s >= 4 ? 0xd8fbff : 0x8ae2f4,
                at(trs(ca * rad, y, sa * rad, 0, 0, 0, rDrop, rDrop * 1.45, rDrop)),
                'none',
              );
            }
          }
          // 8 curved beaded spill cascades arcing from mid-basin rim down to frothy splash rings in main pool
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4 + Math.PI / 8;
            const ca = Math.cos(a),
              sa = Math.sin(a);
            for (let s = 0; s < 7; s++) {
              const t = (s + 0.5) / 7;
              const rad = 0.88 + t * 0.36;
              const y = 1.54 - 0.9 * t * t;
              const rDrop = 0.042 - t * 0.01;
              b.add(
                ball,
                s >= 5 ? 0xd8fbff : 0x7cdaf0,
                at(trs(ca * rad, y, sa * rad, 0, 0, 0, rDrop, rDrop * 1.6, rDrop)),
                'none',
              );
            }
            glows.push(
              make(cyl, 0xd8fbff, at(trs(ca * 1.24, 0.655, sa * 1.24, 0, 0, 0, 0.15, 0.025, 0.15))),
            );
          }
          glowSpots.push({
            x: cx,
            y: (p.lv ?? 0) * STOREY + 1.9,
            z: cz,
            size: 2.6,
            color: 0x74e4f8,
            k: 0.34 * (0.35 + 0.65 * ctx.night),
          });
        }
        break;
      }
      case 'bench': {
        const wood = col ?? 0xb5894f,
          slat = tone(wood, 0.8),
          iron = 0x2f2b42,
          seatL = Math.max(0.8, len - 0.36);
        // Seat & backrest planks
        b.add(cube, wood, at(trs(0, 0.45, 0, 0, 0, 0, 0.68, 0.1, seatL)));
        b.add(cube, wood, at(trs(0.28, 0.8, 0, 0, 0, 0, 0.09, 0.44, seatL)));
        // Subtle slat grooves (strictly proud by 8 mm, zero coplanar overlap)
        for (const sx of [-0.15, 0.15])
          b.add(cube, slat, at(trs(sx, 0.506, 0, 0, 0, 0, 0.03, 0.014, seatL - 0.06)), 'none');
        for (const by of [0.72, 0.88])
          b.add(cube, slat, at(trs(0.23, by, 0, 0, 0, 0, 0.014, 0.03, seatL - 0.06)), 'none');
        // Grounded cast-iron leg frames all the way to y = 0 + backrest stanchions & end armrests
        const legs = seatL > 2.6 ? [-seatL * 0.42, 0, seatL * 0.42] : [-seatL * 0.42, seatL * 0.42];
        for (const lz of legs) {
          b.add(cube, iron, at(trs(-0.24, 0.2, lz, 0, 0, 0, 0.07, 0.4, 0.07)), 'box', 0.014);
          b.add(cube, iron, at(trs(0.24, 0.2, lz, 0, 0, 0, 0.07, 0.4, 0.07)), 'box', 0.014);
          b.add(cube, iron, at(trs(0, 0.035, lz, 0, 0, 0, 0.58, 0.07, 0.09)), 'none');
          b.add(cube, iron, at(trs(0, 0.37, lz, 0, 0, 0, 0.54, 0.06, 0.06)), 'none');
          // Backrest support bracket behind the backrest (x = 0.355 > 0.28 + 0.045)
          b.add(cube, iron, at(trs(0.355, 0.66, lz, 0, 0, 0, 0.055, 0.56, 0.06)), 'none');
          if (lz !== 0) {
            b.add(cube, iron, at(trs(0.02, 0.6, lz, 0, 0, 0, 0.56, 0.055, 0.065)), 'none');
            b.add(cube, iron, at(trs(-0.24, 0.545, lz, 0, 0, 0, 0.06, 0.08, 0.06)), 'none');
          }
        }
        break;
      }
      case 'shelf': {
        // (`color` paints the carcass, its boards a paler and its end panels a darker shade; the products keep their own.)
        b.add(cube, col ?? 0x8f7aa8, at(trs(0, 1.1, 0, 0, 0, 0, wid * 0.7, 2.2, len - 0.15)));
        for (let y = 0.5; y < 2.1; y += 0.55)
          for (let i = 0; i < Math.round(len); i++) {
            const k = hash2(p.x * 3 + i, p.z + y * 10);
            b.add(
              cube,
              [0xff6b6b, 0xffd43b, 0x74c0fc, 0x8ce99a, 0xffa94d][Math.floor(k * 5)],
              at(trs(0, y + 0.18, -len / 2 + 0.36 + i, 0, 0, 0, wid * 0.74, 0.3, 0.46)),
              'none',
            );
            // A second, differently sized product beside it so rows are not uniform bricks.
            const k2 = hash2(p.x * 7 + i + 3, p.z * 3 + y * 20);
            if (k2 > 0.18)
              b.add(
                cube,
                [0xf783ac, 0xfff3bf, 0x66d9e8, 0xb197fc, 0xffc078][Math.floor(k2 * 5)],
                at(
                  trs(
                    0,
                    y + 0.1 + k2 * 0.1,
                    -len / 2 + 0.78 + i,
                    0,
                    0,
                    0,
                    wid * 0.74,
                    0.16 + k2 * 0.2,
                    0.26,
                  ),
                ),
                'none',
              );
          }
        // Shelf boards and end panels.
        for (let y = 0.44; y < 2.2; y += 0.55)
          b.add(
            cube,
            col !== undefined ? lift(col, 0.45) : 0xcfc3e0,
            at(trs(0, y, 0, 0, 0, 0, wid * 0.76, 0.05, len - 0.13)),
            'none',
          );
        for (const sz of [-1, 1])
          b.add(
            cube,
            col !== undefined ? tone(col, 0.85) : 0x7a6694,
            at(trs(0, 1.12, sz * (len / 2 - 0.09), 0, 0, 0, wid * 0.78, 2.26, 0.07)),
            'none',
          );
        break;
      }
      case 'desk':
        // (`color` paints the top; the carcass and drawer fronts are darker shades of it.)
        b.add(cube, col ?? 0xb5894f, at(trs(0, 0.75, 0, 0, 0, 0, wid * 0.8, 0.1, len * 0.8)));
        b.add(
          cube,
          col !== undefined ? tone(col, 0.76) : 0x8a6a40,
          at(trs(0, 0.37, 0, 0, 0, 0, wid * 0.7, 0.74, len * 0.7)),
        );
        b.add(cube, 0x2b2540, at(trs(0, 1.1, 0, 0, r, 0, 0.6, 0.45, 0.08)));
        // Screen glow, keyboard, a mug and drawer fronts.
        b.add(cube, 0x9fe8ff, at(trs(0, 1.1, 0, 0, r, 0, 0.5, 0.35, 0.09)), 'none');
        b.add(cube, 0x2b2540, at(trs(0, 0.86, 0, 0, r, 0, 0.1, 0.14, 0.06)), 'none');
        b.add(cube, 0xe8e6f2, at(trs(0.22, 0.815, 0.05, 0, r, 0, 0.16, 0.03, 0.46)), 'none');
        b.add(cyl, 0xff8fa3, at(trs(-0.2, 0.87, len * 0.26, 0, 0, 0, 0.055, 0.14, 0.055)), 'none');
        for (const sz of [-1, 1])
          for (const y of [0.24, 0.52])
            b.add(
              cube,
              col !== undefined ? tone(col, 0.88) : 0xa07a4a,
              at(trs(0, y, sz * (len * 0.35 + 0.006), 0, 0, 0, wid * 0.56, 0.2, 0.01)),
              'none',
            );
        break;
      case 'bed':
        b.add(cube, 0xe8e6f2, at(trs(0, 0.5, 0, 0, 0, 0, wid * 0.6, 0.35, len * 0.9)));
        // (`color` is the blanket, its folded edge a shade darker; mattress, pillow and steel frame stay.)
        b.add(
          cube,
          col ?? 0x74c0fc,
          at(trs(0, 0.72, 0.2, 0, 0, 0, wid * 0.62, 0.12, len * 0.6)),
          'none',
        );
        b.add(cube, 0xffffff, at(trs(0, 0.75, -len * 0.35, 0, 0, 0, wid * 0.5, 0.18, 0.4)), 'none');
        // Steel frame: legs, head and foot rails, and a folded blanket edge.
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            b.add(
              cube,
              0x8f93a8,
              at(trs(sx * wid * 0.28, 0.17, sz * len * 0.42, 0, 0, 0, 0.07, 0.34, 0.07)),
              'none',
            );
        b.add(
          cube,
          0x8f93a8,
          at(trs(0, 0.82, -len * 0.455, 0, 0, 0, wid * 0.62, 0.62, 0.06)),
          'box',
          0.02,
        );
        b.add(
          cube,
          0x8f93a8,
          at(trs(0, 0.66, len * 0.455, 0, 0, 0, wid * 0.62, 0.34, 0.06)),
          'box',
          0.02,
        );
        b.add(
          cube,
          col !== undefined ? tone(col, 0.86) : 0xa5d8ff,
          at(trs(0, 0.74, -len * 0.1, 0, 0, 0, wid * 0.63, 0.13, 0.14)),
          'none',
        );
        break;
      case 'counter':
        b.add(cube, col ?? 0xd9c7e8, at(trs(0, 0.55, 0, 0, 0, 0, wid * 0.8, 1.1, len - 0.1)));
        b.add(cube, 0x8f7aa8, at(trs(0, 1.12, 0, 0, 0, 0, wid * 0.86, 0.08, len - 0.05)), 'none');
        // Kick plate, panel seams and (sometimes) a till.
        b.add(cube, 0x3a3554, at(trs(0, 0.08, 0, 0, 0, 0, wid * 0.81, 0.16, len - 0.09)), 'none');
        for (let i = 1, n = Math.max(1, Math.round(len / 1.0)); i < n; i++)
          b.add(
            cube,
            0x3a3554,
            at(trs(0, 0.62, -len / 2 + i * (len / n), 0, 0, 0, wid * 0.81, 0.9, 0.02)),
            'none',
          );
        if (r < 0.45) {
          b.add(
            cube,
            0x54506e,
            at(trs(0, 1.3, (r - 0.2) * len * 0.5, 0, 0, 0, 0.36, 0.28, 0.4)),
            'box',
            0.018,
          );
          b.add(
            cube,
            0x9fe8ff,
            at(trs(0, 1.5, (r - 0.2) * len * 0.5, 0.4, 0, 0, 0.3, 0.16, 0.03)),
            'none',
          );
        }
        break;
      case 'pillar': {
        // Up to the ceiling. Under another storey that hangs 3 cm below the floor above (arch.ts): the top goes
        // between the two, since on the floor line itself it flickered with that floor.
        // (Under a lowered ceiling, a hut's or a cab's, it stops at that; in a room open to the sky it stands full height.)
        const lv = p.lv ?? 0,
          pcx = Math.floor(p.x + p.w / 2),
          pcz = Math.floor(p.z + p.d / 2);
        const pch = isIndoor(floorOf(pcx, pcz, lv))
          ? ceilingUnder(caps[lv * WH + pcz * W + pcx])
          : 0;
        const ph =
          pch > 0 && pch < CEIL_H - 0.01
            ? pch
            : lv + 1 < def.levels && floorOf(p.x, p.z, lv + 1) !== F.NONE
              ? CEIL_H - 0.015
              : CEIL_H;
        const st = areaAt(pcx, pcz, lv);
        if (p.look === 'stone_column') {
          // Classical fluted stone column with stepped plinth, torus base, necking collar & carved abacus capital
          const c = col ?? 0xe6dfd0,
            trim = tone(c, 0.86),
            rCol = Math.min(wid, len) * 0.34;
          b.add(
            cube,
            trim,
            at(trs(0, 0.17, 0, 0, 0, 0, rCol * 2.55, 0.34, rCol * 2.55)),
            'box',
            0.02,
          );
          b.add(cube, c, at(trs(0, 0.41, 0, 0, 0, 0, rCol * 2.2, 0.14, rCol * 2.2)), 'none');
          b.add(
            cyl,
            trim,
            at(trs(0, 0.54, 0, 0, 0, 0, rCol * 1.14, 0.12, rCol * 1.14)),
            'smooth',
            0.015,
          );
          const shY0 = 0.6,
            shY1 = Math.max(1.2, ph - 0.44);
          b.add(
            cyl,
            c,
            at(trs(0, (shY0 + shY1) * 0.5, 0, 0, 0, 0, rCol, shY1 - shY0, rCol)),
            'smooth',
            0.025,
          );
          for (let f = 0; f < 4; f++) {
            const a = (f * Math.PI) / 4;
            b.add(
              cube,
              tone(c, 0.92),
              at(trs(0, (shY0 + shY1) * 0.5, 0, 0, a, 0, rCol * 2.03, shY1 - shY0 - 0.1, 0.06)),
              'none',
            );
          }
          b.add(cyl, trim, at(trs(0, ph - 0.4, 0, 0, 0, 0, rCol * 1.12, 0.1, rCol * 1.12)), 'none');
          b.add(
            cylinder(14, 1.24, 0.96),
            c,
            at(trs(0, ph - 0.27, 0, 0, 0, 0, rCol, 0.18, rCol)),
            'smooth',
            0.018,
          );
          b.add(
            cube,
            trim,
            at(trs(0, ph - 0.09, 0, 0, 0, 0, rCol * 2.55, 0.18, rCol * 2.55)),
            'box',
            0.02,
          );
          break;
        }
        if (p.look === 'crimson_post') {
          // Ornate crimson lacquered column with dark stone pedestal, gilded brass collars & timber bracket capital
          const c = col ?? 0xc8324b,
            stone = 0x565268,
            gold = 0xf2c14e,
            dk = 0x2b2540,
            rCol = Math.min(wid, len) * 0.27;
          b.add(
            cube,
            stone,
            at(trs(0, 0.23, 0, 0, 0, 0, wid * 0.68, 0.46, len * 0.68)),
            'box',
            0.02,
          );
          b.add(
            cube,
            tone(stone, 0.8),
            at(trs(0, 0.51, 0, 0, 0, 0, wid * 0.56, 0.1, len * 0.56)),
            'none',
          );
          const shY0 = 0.56,
            shY1 = Math.max(1.2, ph - 0.36);
          b.add(
            cyl,
            c,
            at(trs(0, (shY0 + shY1) * 0.5, 0, 0, 0, 0, rCol, shY1 - shY0, rCol)),
            'smooth',
            0.024,
          );
          for (const gy of [0.68, 1.65, ph - 0.5]) {
            if (gy > shY0 && gy < shY1)
              b.add(cyl, gold, at(trs(0, gy, 0, 0, 0, 0, rCol + 0.03, 0.09, rCol + 0.03)), 'none');
          }
          b.add(cube, dk, at(trs(0, ph - 0.26, 0, 0, 0, 0, wid * 0.72, 0.14, 0.22)), 'box', 0.018);
          b.add(cube, dk, at(trs(0, ph - 0.26, 0, 0, 0, 0, 0.22, 0.14, len * 0.72)), 'box', 0.018);
          b.add(
            cube,
            gold,
            at(trs(0, ph - 0.16, 0, 0, 0, 0, wid * 0.62, 0.06, len * 0.62)),
            'none',
          );
          b.add(
            cube,
            dk,
            at(trs(0, ph - 0.065, 0, 0, 0, 0, wid * 0.74, 0.13, len * 0.74)),
            'box',
            0.018,
          );
          break;
        }
        if (p.look === 'steel_beam') {
          // Structural industrial steel H-beam column on concrete footing pad + bolted steel baseplate
          const c = col ?? 0x4a5064,
            flange = tone(c, 0.84),
            pad = 0x7c7b8e,
            dk = 0x2b2540;
          b.add(cube, pad, at(trs(0, 0.14, 0, 0, 0, 0, wid * 0.72, 0.28, len * 0.72)), 'box', 0.02);
          b.add(cube, dk, at(trs(0, 0.31, 0, 0, 0, 0, wid * 0.56, 0.06, len * 0.56)), 'none');
          const shY0 = 0.34,
            shY1 = Math.max(1.0, ph - 0.14),
            shH = shY1 - shY0,
            shMid = (shY0 + shY1) * 0.5;
          b.add(cube, c, at(trs(0, shMid, 0, 0, 0, 0, wid * 0.16, shH, len * 0.42)), 'box', 0.018);
          for (const sz of [-1, 1])
            b.add(
              cube,
              flange,
              at(trs(0, shMid, sz * len * 0.21, 0, 0, 0, wid * 0.48, shH, 0.11)),
              'box',
              0.018,
            );
          if (shH > 2.2)
            b.add(cube, dk, at(trs(0, shMid, 0, 0, 0, 0, wid * 0.51, 0.22, len * 0.51)), 'none');
          b.add(
            cube,
            dk,
            at(trs(0, ph - 0.07, 0, 0, 0, 0, wid * 0.64, 0.14, len * 0.64)),
            'box',
            0.018,
          );
          break;
        }
        if (p.look === 'brick_pier') {
          // Masonry brick pier / chimney stack with limestone plinth, stringcourses & coping cap
          const c = col ?? 0x9c4f44,
            cap = 0xc9c2b8;
          b.add(cube, cap, at(trs(0, 0.19, 0, 0, 0, 0, wid * 0.72, 0.38, len * 0.72)), 'box', 0.02);
          const shY0 = 0.38,
            shY1 = Math.max(1.0, ph - 0.22);
          b.add(
            cube,
            c,
            at(trs(0, (shY0 + shY1) * 0.5, 0, 0, 0, 0, wid * 0.6, shY1 - shY0, len * 0.6)),
          );
          for (const sy of [1.5, 2.8]) {
            if (sy < shY1 - 0.25)
              b.add(cube, cap, at(trs(0, sy, 0, 0, 0, 0, wid * 0.64, 0.1, len * 0.64)), 'none');
          }
          b.add(
            cube,
            cap,
            at(trs(0, ph - 0.11, 0, 0, 0, 0, wid * 0.74, 0.22, len * 0.74)),
            'box',
            0.02,
          );
          break;
        }
        // A named area paints its own pillars (a parking garage's lilac concrete: areas.ts `pillar`), plinth and capital a shade darker.
        const ac = col === undefined ? st.pillar : undefined,
          shaft = col ?? ac ?? 0xbdb5cc,
          trim = col !== undefined ? tone(col, 0.82) : ac !== undefined ? tone(ac, 0.8) : 0x8f88a6;
        // (The shaft stops a hair under the capital's top, or the two tops fight.)
        b.add(
          cube,
          shaft,
          at(trs(0, (ph - 0.02) / 2, 0, 0, 0, 0, wid * 0.6, ph - 0.02, len * 0.6)),
        );
        // Plinth & capital
        b.add(cube, trim, at(trs(0, 0.2, 0, 0, 0, 0, wid * 0.72, 0.4, len * 0.72)), 'box', 0.02);
        b.add(
          cube,
          trim,
          at(trs(0, ph - 0.18, 0, 0, 0, 0, wid * 0.74, 0.36, len * 0.74)),
          'box',
          0.02,
        );
        // Yellow-black hazard safety band ONLY in parking garages & chemical plants (never on civic colonnades or shops!)
        if (st.parking || st.hazard) {
          b.add(cube, 0xffd43b, at(trs(0, 1.25, 0, 0, 0, 0, wid * 0.61, 0.3, len * 0.61)), 'none');
          b.add(
            cube,
            0x2b2540,
            at(trs(0, 1.25, 0, 0, 0, 0, wid * 0.615, 0.08, len * 0.615)),
            'none',
          );
        } else {
          // Clean subtle architectural stone collar
          b.add(cube, trim, at(trs(0, 0.46, 0, 0, 0, 0, wid * 0.64, 0.1, len * 0.64)), 'none');
          b.add(cube, trim, at(trs(0, ph - 0.42, 0, 0, 0, 0, wid * 0.64, 0.1, len * 0.64)), 'none');
        }
        break;
      }
      case 'gen':
        b.add(cube, col ?? 0xf2c14e, at(trs(0, 0.7, 0, 0, 0, 0, 1.6, 1.4, 1.3)));
        b.add(cube, 0x2b2540, at(trs(0, 0.85, -0.66, 0, 0, 0, 1.0, 0.6, 0.04)), 'none');
        b.add(cyl, 0x5a5670, at(trs(0.5, 1.6, 0.3, 0, 0, 0, 0.12, 0.5, 0.12)), 'smooth');
        break;
      case 'radio':
        b.add(cube, 0xb5894f, at(trs(0, 0.5, 0, 0, 0, 0, 1.5, 1.0, 1.0)));
        b.add(cube, 0x5a7a5a, at(trs(0, 1.25, 0, 0, 0, 0, 1.0, 0.5, 0.6)));
        b.add(cube, 0xffd43b, at(trs(-0.25, 1.25, -0.31, 0, 0, 0, 0.3, 0.2, 0.02)), 'none');
        b.add(cyl, 0x2b2540, at(trs(0.35, 1.9, 0, 0, 0, 0.2, 0.03, 0.9, 0.03)), 'none');
        break;
      case 'lever':
        b.add(cube, 0x6f7f9a, at(trs(0, 0.7, 0, 0, 0, 0, 0.9, 1.4, 0.6)));
        b.add(cube, 0x3b3e52, at(trs(0, 1.43, -0.04, 0, 0, 0, 0.46, 0.08, 0.36)), 'none');
        b.add(cyl, 0xff6b6b, at(trs(0, 1.6, -0.1, -0.5, 0, 0, 0.07, 0.8, 0.07)), 'smooth', 0.014);
        b.add(ball, 0x2b2540, at(trs(0, 1.95, -0.292, 0, 0, 0, 0.14)), 'smooth', 0.016);
        b.add(cube, 0x5ff2a0, at(trs(0.24, 1.24, -0.31, 0, 0, 0, 0.14, 0.09, 0.03)), 'none');
        break;
      case 'terminal':
        // (`color` paints the casing; the screen stays dark with its green glow.)
        b.add(cube, col ?? 0x6f7f9a, at(trs(0, 0.6, 0, 0, 0, 0, 1.3, 1.2, 0.9)));
        b.add(cube, 0x2b2540, at(trs(0, 1.55, 0.15, -0.3, 0, 0, 1.1, 0.75, 0.12)));
        b.add(cube, 0x6cf0c2, at(trs(0, 1.55, 0.08, -0.3, 0, 0, 0.9, 0.58, 0.02)), 'none');
        break;
      case 'valve':
        b.add(cyl, 0x8f93a8, at(trs(0, 0.6, 0, Math.PI / 2, 0, 0, 0.35, 1.9, 0.35)), 'smooth');
        b.add(cyl, 0xff6b6b, at(trs(0, 1.25, 0, 0, 0, 0, 0.55, 0.08, 0.55)), 'none');
        b.add(cyl, 0x8f93a8, at(trs(0, 1.0, 0, 0, 0, 0, 0.08, 0.5, 0.08)), 'none');
        break;
      case 'battery':
        b.add(cube, 0x3b3a66, at(trs(0, 0.55, 0, 0, 0, 0, 1.4, 1.1, 1.0)));
        b.add(cyl, 0xff6b6b, at(trs(-0.35, 1.2, 0, 0, 0, 0, 0.12, 0.2, 0.12)), 'none');
        b.add(cyl, 0x2b2540, at(trs(0.35, 1.2, 0, 0, 0, 0, 0.12, 0.2, 0.12)), 'none');
        b.add(cube, 0xffd43b, at(trs(0, 0.7, -0.51, 0, 0, 0, 0.8, 0.25, 0.02)), 'none');
        break;
      case 'tank': {
        const c = col ?? 0xc9a8ff;
        if (p.w === p.d) {
          // Upright storage tank: body, a cream band, a shallow dome and a ladder.
          // Under a ceiling (an indoor floor, or a storey built over it) the tank stops below it, dome
          // included, or it pokes up through the slab into the room above (the Hush Works vats into the labs).
          const lv = p.lv ?? 0;
          let covered = false;
          for (let z = p.z; z < p.z + p.d && !covered; z++)
            for (let x = p.x; x < p.x + p.w && !covered; x++) {
              const f = floorOf(x, z, lv);
              if (f === F.NONE) continue; // off the map
              covered = isIndoor(f) || (lv + 1 < def.levels && !def.air[(lv + 1) * WH + z * W + x]);
            }
          const R = wid / 2 - 0.2,
            H = covered ? Math.min(9, 2 + wid, CEIL_H - 0.15 - R * 0.3) : Math.min(9, 2 + wid);
          b.add(cyl, c, at(trs(0, H / 2, 0, 0, 0, 0, R, H, R)), 'smooth');
          // Two welded seam bands, a shallow dome, and a ladder up the side in a safety cage.
          for (const k of [0.34, 0.68])
            b.add(
              cyl,
              tone(c, 0.8),
              at(trs(0, H * k, 0, 0, 0, 0, R + 0.04, 0.16, R + 0.04)),
              'none',
            );
          b.add(cyl, tone(c, 0.72), at(trs(0, 0.2, 0, 0, 0, 0, R + 0.06, 0.4, R + 0.06)), 'none');
          b.add(ball, c, at(trs(0, H, 0, 0, 0, 0, R, R * 0.3, R)), 'smooth');
          for (const sz of [-0.2, 0.2])
            b.add(cube, 0x2b2540, at(trs(R + 0.09, H / 2, sz, 0, 0, 0, 0.05, H, 0.05)), 'none');
          for (let y = 0.4; y < H - 0.1; y += 0.4)
            b.add(cube, 0x2b2540, at(trs(R + 0.09, y, 0, 0, 0, 0, 0.04, 0.04, 0.4)), 'none');
          if (H > 4)
            for (let y = 2.4; y < H - 0.2; y += 0.9) {
              b.add(cube, 0x54506e, at(trs(R + 0.82, y, 0, 0, 0, 0, 0.04, 0.05, 0.74)), 'none');
              for (const sz of [-0.35, 0.35])
                b.add(cube, 0x54506e, at(trs(R + 0.45, y, sz, 0, 0, 0, 0.74, 0.05, 0.04)), 'none');
            }
          if (H > 4)
            for (const [ox, oz] of [
              [0.82, -0.35],
              [0.82, 0.35],
              [0.82, 0],
            ])
              b.add(
                cube,
                0x54506e,
                at(trs(R + ox, (H + 2.2) / 2, oz, 0, 0, 0, 0.035, H - 2.4, 0.035)),
                'none',
              );
        } else {
          // Tanker car: a horizontal barrel on a low chassis.
          const R = Math.min(wid / 2 - 0.15, 1.3),
            l = len - 0.6,
            y = 0.75 + R;
          b.add(cube, 0x2b2540, at(trs(0, 0.6, 0, 0, 0, 0, wid * 0.7, 0.25, len - 0.3)));
          b.add(cyl, c, at(trs(0, y, 0, Math.PI / 2, 0, 0, R, l, R)), 'smooth');
          for (const s of [-1, 1])
            b.add(ball, c, at(trs(0, y, (s * l) / 2, 0, 0, 0, R, R, 0.35)), 'smooth');
          b.add(cyl, 0xfff1e6, at(trs(0, y + R, 0, 0, 0, 0, 0.35, 0.3, 0.35)), 'smooth');
          for (const sx of [-1, 1])
            for (const sz of [-0.35, 0.35])
              b.add(
                cyl,
                0x2b2540,
                at(trs(sx * wid * 0.3, 0.4, sz * len, 0, 0, Math.PI / 2, 0.4, 0.25, 0.4)),
                'smooth',
              );
        }
        break;
      }
      case 'beacon':
        b.add(cyl, 0x5a5670, at(trs(0, 1.6, 0, 0, 0, 0, 0.18, 3.2, 0.18)), 'smooth');
        b.add(cube, 0x6f7f9a, at(trs(0, 0.3, 0, 0, 0, 0, 1.2, 0.6, 1.2)));
        break;
      case 'billboard': {
        // A Snoozle hoarding: a 3 m board raised 2 m on two posts, its face looking along `rot` (0 = +z).
        const face = p.rot ?? (p.w > p.d ? 0 : Math.PI / 2),
          bw = len - 0.4,
          f = (m: pc.Mat4) => at(m, face);
        for (const sx of [-1, 1])
          b.add(
            cube,
            0x5a4a5e,
            f(trs(sx * (bw / 2 - 0.9), 1.6, -0.22, 0, 0, 0, 0.25, 3.2, 0.25)),
            'box',
            0.02,
          );
        if (p.look === 'moonsign') {
          // The Forty Winks sign: the legs are all that is solid; the open frame and its tubes are built with the doors.
          moonTubes.push(drawMoonSign(b, p));
          break;
        }
        b.add(cube, 0x5a4a5e, f(trs(0, 3.5, 0, 0, 0, 0, bw, 3, 0.2)));
        b.add(cube, 0xfff1e0, f(trs(0, 3.5, 0.105, 0, 0, 0, bw - 0.3, 2.7, 0.02)), 'none');
        // Its face is one painted sheet: Snoozle asleep (the nightlight's sheep, trapgfx.ts), "zZ", the slogan over a
        // pink band. Lit like a light box when the chapter is dark, with one pink halo, so it reads down the street.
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
          wake ? wakeUpPaint(fw, fh) : snoozlePaint(fw, fh),
          dark ? 1 : paintK,
        );
        if (dark) {
          const v = f(trs(0, 3.5, 0.9)).getTranslation();
          glowSpots.push({
            x: v.x,
            y: v.y,
            z: v.z,
            size: Math.max(2.6, fw * 0.55),
            color: 0xff8fc8,
            k: 0.5 * (0.35 + 0.65 * ctx.night),
          });
        }
        break;
      }
      case 'tent': {
        // Rib-framed emergency/evac shelter tent: heavy ground tarp skirt, ribbed roof seams, rolled-open entrance flaps,
        // medical/evac cross emblem, corner stakes with guy-line struts, and warm interior lantern glow!
        const c = col ?? 0x7fb7d9,
          tw = wid - 0.3,
          tl = len - 0.3,
          wallH = 1.15,
          ridgeH = 2.48;
        // Vertical lower canvas walls + pitched roof canopy + dark ground mud-skirt
        b.add(cube, tone(c, 0.9), at(trs(0, wallH / 2, 0, 0, 0, 0, tw, wallH, tl)), 'box', 0.03);
        b.add(
          prism,
          c,
          at(
            trs(0, wallH + (ridgeH - wallH) / 2, 0, 0, 0, 0, tw + 0.18, ridgeH - wallH, tl + 0.16),
          ),
          'box',
          0.035,
        );
        b.add(cube, 0x343248, at(trs(0, 0.07, 0, 0, 0, 0, tw + 0.12, 0.14, tl + 0.08)), 'none');
        // External aluminum pole ridge & transverse canvas frame ribs
        b.add(cube, 0x5c6078, at(trs(0, ridgeH + 0.02, 0, 0, 0, 0, 0.09, 0.09, tl + 0.38)), 'none');
        for (const sz of [-tl * 0.48, 0, tl * 0.48]) {
          b.add(
            cube,
            tone(c, 0.74),
            at(trs(0, wallH * 0.5, sz, 0, 0, 0, tw + 0.05, wallH, 0.07)),
            'none',
          );
        }
        // Dark interior entrance portal + rolled-back canvas tie flaps + glowing warm lantern inside entry
        const doorW = Math.min(1.15, tw * 0.42);
        b.add(
          cube,
          0x1e1c2e,
          at(trs(0, 0.85, -tl / 2 - 0.015, 0, 0, 0, doorW, 1.66, 0.04)),
          'none',
        );
        for (const sx of [-1, 1]) {
          b.add(
            cyl,
            tone(c, 0.72),
            at(trs(sx * (doorW / 2 + 0.09), 0.85, -tl / 2 - 0.04, 0, 0, 0, 0.09, 1.62, 0.09)),
            'smooth',
            0.014,
          );
          // Corner tent stakes & angled guy lines
          for (const sz of [-1, 1]) {
            const px = sx * (tw / 2 + 0.32),
              pz = sz * (tl / 2 - 0.18);
            b.add(cyl, 0x454258, at(trs(px, 0.12, pz, 0, 0, 0, 0.04, 0.24, 0.04)), 'none');
            b.add(
              cube,
              0xc9c4b8,
              at(trs(sx * (tw / 2 + 0.16), 0.62, pz, 0, 0, sx * 0.3, 0.025, 1.08, 0.025)),
              'none',
            );
          }
        }
        // Medical/Evac white badge + red cross on side flanks & front gable
        for (const sx of [-1, 1]) {
          b.add(
            cube,
            0xf2efe8,
            at(trs(sx * (tw / 2 + 0.018), 0.68, 0, 0, 0, 0, 0.02, 0.54, 0.54)),
            'none',
          );
          b.add(
            cube,
            0xd9383a,
            at(trs(sx * (tw / 2 + 0.032), 0.68, 0, 0, 0, 0, 0.015, 0.36, 0.12)),
            'none',
          );
          b.add(
            cube,
            0xd9383a,
            at(trs(sx * (tw / 2 + 0.032), 0.68, 0, 0, 0, 0, 0.015, 0.12, 0.36)),
            'none',
          );
        }
        // Warm interior hanging lantern visible at entrance mouth
        const lPos = at(trs(0, 1.48, -tl / 2 - 0.05)).getTranslation();
        glows.push(make(ball, 0xffe4a0, trs(lPos.x, lPos.y, lPos.z, 0, 0, 0, 0.11)));
        glowSpots.push({ x: lPos.x, y: lPos.y, z: lPos.z, size: 1.8, color: 0xffcf7a, k: 0.42 });
        break;
      }
      case 'cabin': {
        // A hut the size of a container: plank walls, a 0.6 m pitched roof, one window and a door.
        const c = col ?? 0xb5894f,
          cw = wid - 0.15,
          cl = len - 0.1;
        b.add(cube, c, at(trs(0, 1.0, 0, 0, 0, 0, cw, 2.0, cl)));
        for (const y of [0.55, 1.05, 1.55])
          b.add(
            cube,
            tone(c, 0.82),
            at(trs(0, y, 0, 0, 0, 0, cw + 0.024, 0.03, cl + 0.024)),
            'none',
          );
        b.add(cube, 0x3a3554, at(trs(0, 0.1, 0, 0, 0, 0, cw + 0.04, 0.2, cl + 0.04)), 'none');
        b.add(prism, 0x8a5a4a, at(trs(0, 2.3, 0, 0, 0, 0, cw + 0.4, 0.6, cl + 0.3)), 'box', 0.035);
        for (const sx of [-1, 1]) {
          b.add(
            cube,
            0xfff1e0,
            at(trs(sx * (cw / 2 + 0.012), 1.25, cl * 0.18, 0, 0, 0, 0.03, 0.86, 1.0)),
            'none',
          );
          b.add(
            cube,
            0xbfe6ff,
            at(trs(sx * (cw / 2 + 0.03), 1.25, cl * 0.18, 0, 0, 0, 0.02, 0.7, 0.84)),
            'none',
          );
          b.add(
            cube,
            0xfff1e0,
            at(trs(sx * (cw / 2 + 0.045), 1.25, cl * 0.18, 0, 0, 0, 0.02, 0.7, 0.05)),
            'none',
          );
        }
        b.add(
          cube,
          tone(c, 0.6),
          at(trs(0, 0.95, -cl / 2 - 0.012, 0, 0, 0, 0.8, 1.7, 0.03)),
          'none',
        );
        b.add(
          cube,
          0xffd43b,
          at(trs(0.26, 0.95, -cl / 2 - 0.035, 0, 0, 0, 0.07, 0.07, 0.03)),
          'none',
        );
        break;
      }
      case 'hopper': {
        // A coal wagon: ribbed steel sides on a low frame, heaped with coal.
        const c = col ?? 0x3a3542,
          hw = wid - 0.3,
          hl = len - 0.2;
        b.add(cube, c, at(trs(0, 1.38, 0, 0, 0, 0, hw, 1.75, hl)));
        b.add(cube, 0x2b2540, at(trs(0, 0.42, 0, 0, 0, 0, hw * 0.8, 0.2, hl - 0.2)), 'none');
        b.add(cube, tone(c, 1.3), at(trs(0, 2.2, 0, 0, 0, 0, hw + 0.08, 0.12, hl + 0.08)), 'none');
        for (let i = 0, n = Math.max(2, Math.round(hl / 2)); i <= n; i++)
          b.add(
            cube,
            tone(c, 0.78),
            at(trs(0, 1.36, -hl / 2 + 0.08 + (i * (hl - 0.16)) / n, 0, 0, 0, hw + 0.1, 1.7, 0.1)),
            'none',
          );
        for (let i = 0, n = Math.max(1, Math.round(hl / 1.7)); i < n; i++) {
          const k = hash2(p.x * 3 + i, p.z * 5 + 7);
          const rx = Math.min(hw * 0.36, 0.72);
          const rz = Math.min(0.68, (hl / n) * 0.42);
          const zSpan = Math.max(0.1, hl - Math.max(0.76, rz * 2 + 0.16));
          const pz = n === 1 ? 0 : -zSpan / 2 + (i * zSpan) / (n - 1);
          b.add(
            ball,
            0x1e1c24,
            at(
              trs(
                (k - 0.5) * Math.max(0, hw - rx * 2 - 0.24) * 0.5,
                2.18,
                pz,
                0,
                0,
                0,
                rx,
                0.26 + k * 0.12,
                rz,
              ),
            ),
            'none',
          );
        }
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            if (hl > 3)
              b.add(
                cyl,
                0x2b2540,
                at(
                  trs(
                    sx * hw * 0.42,
                    0.34,
                    sz * (hl / 2 - 0.8),
                    0,
                    0,
                    Math.PI / 2,
                    0.34,
                    0.2,
                    0.34,
                  ),
                ),
                'smooth',
                0.02,
              );
        break;
      }
      case 'barge': {
        // A moored barge: a low dark hull with a rust rub rail and a waterline stripe, hatch covers and deck cargo
        // along it and a wheelhouse aft, so it is a boat against the sky and not a slab.
        const bargePal = [0x3a3040, 0x5c3038, 0x2c3c52, 0x454e3c, 0x2b4b54];
        const bVar = Math.floor(hash2(p.x * 13 + 7, p.z * 17 + 3) * bargePal.length);
        const c = col ?? bargePal[bVar],
          rubCol = [0xa8503c, 0xc98a3a, 0x9c4840, 0x7c8a56, 0x3a7a88][bVar],
          bw = wid - 0.3,
          bl = len - 0.2;
        b.add(cube, c, at(trs(0, 0.38, 0, 0, 0, 0, bw, 1.86, bl)));
        b.add(cube, rubCol, at(trs(0, 1.15, 0, 0, 0, 0, bw + 0.12, 0.3, bl + 0.12)), 'box', 0.02);
        b.add(cube, 0x6a2f38, at(trs(0, -0.26, 0, 0, 0, 0, bw + 0.05, 0.44, bl + 0.05)), 'none');
        b.add(cube, tone(c, 1.25), at(trs(0, 1.33, 0, 0, 0, 0, bw - 0.5, 0.06, bl - 0.5)), 'none');
        // Wheelhouse at the stern (local +z), with a lit window band and a funnel.
        const wl = Math.min(3, bl * 0.2),
          wz = bl / 2 - wl / 2 - 0.5;
        b.add(cube, 0xe8e0d4, at(trs(0, 1.95, wz, 0, 0, 0, bw * 0.6, 1.2, wl)), 'box', 0.025);
        b.add(
          cube,
          0xffe9b0,
          at(trs(0, 2.15, wz, 0, 0, 0, bw * 0.6 + 0.03, 0.36, wl * 0.7)),
          'none',
        );
        b.add(cube, 0x6a2f38, at(trs(0, 2.58, wz, 0, 0, 0, bw * 0.66, 0.08, wl + 0.2)), 'none');
        b.add(
          cyl,
          0xa8503c,
          at(trs(0, 2.3, wz - wl / 2 - 0.4, 0, 0, 0, 0.22, 1.9, 0.22)),
          'smooth',
          0.02,
        );
        // Deck cargo forward of it: hatch covers, crates and drums of different heights.
        const run = bl - wl - 2.2;
        for (let i = 0, n = Math.max(1, Math.floor(run / 3.2)); i < n; i++) {
          const k = hash2(p.x * 7 + i * 3, p.z * 11 + 5),
            z = -bl / 2 + 0.9 + ((i + 0.5) * run) / n,
            h = 0.45 + Math.floor(k * 3) * 0.4;
          b.add(
            cube,
            [0x8a4a3a, 0x4a5466, 0x2f6f76, 0xc98a3a][Math.floor(k * 4)],
            at(
              trs(
                (k - 0.5) * bw * 0.16,
                1.33 + h / 2,
                z,
                0,
                0,
                0,
                bw * (0.5 + k * 0.22),
                h,
                Math.min(2.4, (run / n) * 0.72),
              ),
            ),
            'box',
            0.025,
          );
        }
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            b.add(
              cyl,
              0x2b2540,
              at(trs(sx * (bw / 2 - 0.3), 1.5, sz * (bl / 2 - 0.35), 0, 0, 0, 0.1, 0.4, 0.1)),
              'none',
            );
        break;
      }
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
          fl = floorOf(tx, tz, storeyOfY(d.y, S.levels));
        if (!text || !drawStoryTrail(b, d, fl === F.DIRT || fl === F.GRASS, lookKit, def.props))
          drawTrail(b, d);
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
      case 'critters': {
        // A few small birds, static: ducks dozing on the ground (two in three with the head tucked back along the
        // body, one awake), or pigeons roosting in a row along the piece's x (a ridge). How many and how they sit
        // come from the place.
        const pigeon = text === 'pigeon',
          hx = Math.round(d.x * 4),
          hz = Math.round(d.z * 4),
          n = 3 + Math.floor(hash2(hx * 3 + 1, hz * 7 + 5) * 3);
        const DKI = 0x2b2540;
        for (let i = 0; i < n; i++) {
          const k = hash2(hx + i * 13, hz * 3 + i * 7),
            k2 = hash2(hx * 5 + i * 3, hz + i * 11),
            // (Pigeons along the ridge, facing out one side or the other; ducks loosely together, any way round.)
            o = pigeon
              ? trs(
                  (i - (n - 1) / 2) * 0.42 + (k - 0.5) * 0.12,
                  0,
                  (k2 - 0.5) * 0.06,
                  0,
                  k2 < 0.3 ? Math.PI : 0,
                  0,
                )
              : trs(
                  Math.cos(i * 2.4) * (0.35 + k * 0.55),
                  0,
                  Math.sin(i * 2.4) * (0.35 + k2 * 0.55),
                  0,
                  k * Math.PI * 2,
                  0,
                ),
            at = (m: pc.Mat4) => f(o.clone().mul(m)),
            blob = (
              c: number,
              x: number,
              y: number,
              z: number,
              rx: number,
              ry: number,
              rz: number,
            ) => b.add(ball, c, at(trs(x, y, z, 0, 0, 0, rx, ry, rz)), 'smooth', 0.012);
          if (pigeon) {
            // (It faces local +z.)
            blob(0x9a98ac, 0, 0.11, 0, 0.12, 0.11, 0.18);
            blob(0xb197fc, 0, 0.2, 0.11, 0.065, 0.06, 0.065);
            blob(0x8a889c, 0, 0.27, 0.13, 0.07, 0.07, 0.07);
            b.add(
              cone,
              0x54506e,
              at(trs(0, 0.26, 0.215, Math.PI / 2, 0, 0, 0.022, 0.06, 0.022)),
              'none',
            );
            b.add(cube, 0x6f6d82, at(trs(0, 0.1, -0.2, 0.35, 0, 0, 0.12, 0.02, 0.16)), 'none');
            for (const s of [-1, 1])
              b.add(
                cube,
                DKI,
                at(trs(s * 0.045, 0.285, 0.185, 0, 0, 0, 0.012, 0.016, 0.012)),
                'none',
              );
            continue;
          }
          const c = k2 < 0.55 ? 0xfff6e0 : 0x8a5a3c,
            awake = i % 3 === 1;
          blob(c, 0, 0.16, 0, 0.22, 0.16, 0.3);
          b.add(ball, tone(c, 0.86), at(trs(0, 0.2, -0.27, -0.5, 0, 0, 0.1, 0.05, 0.1)), 'none');
          if (awake) {
            // Head up on its neck, bill forward (+z).
            blob(c, 0, 0.3, 0.2, 0.07, 0.1, 0.07);
            blob(c, 0, 0.42, 0.22, 0.1, 0.1, 0.1);
            b.add(
              cone,
              0xffa94d,
              at(trs(0, 0.4, 0.36, Math.PI / 2, 0, 0, 0.045, 0.12, 0.03)),
              'none',
            );
            for (const s of [-1, 1])
              b.add(
                cube,
                DKI,
                at(trs(s * 0.085, 0.45, 0.27, 0, 0, 0, 0.014, 0.024, 0.024)),
                'none',
              );
          } else {
            // Asleep the ordinary way: the head turned back and laid on its own back, the bill tucked in the feathers.
            blob(c, 0.05, 0.3, 0.02, 0.1, 0.095, 0.1);
            b.add(
              cone,
              0xffa94d,
              at(trs(0.07, 0.29, -0.1, -Math.PI / 2, 0, 0, 0.04, 0.1, 0.026)),
              'none',
            );
            for (const s of [-1, 1])
              b.add(
                cube,
                DKI,
                at(trs(0.05 + s * 0.09, 0.32, 0.0, 0, 0, 0, 0.012, 0.01, 0.05)),
                'none',
              );
          }
        }
        break;
      }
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
        // A lit box sign standing 0.3 m off the surface with a solid opaque steel rear cabinet.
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
        if (mt.backed) {
          // Solid metal rear backplate so any exposed overhang past a corner/canopy never appears hollow
          b.add(cube, 0x36324d, f(trs(0, h / 2, -0.02, 0, 0, 0, w + 0.12, h + 0.12, 0.05)), 'none');
          break;
        }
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
        // A poster light box: a dark frame, the lit sheet, and a simple picture on it (a moon over a band of colour).
        const c = d.color ?? 0x74c0fc;
        b.add(cube, 0x2b2540, f(trs(0, h / 2, 0.05, 0, 0, 0, w, h, 0.12)), 'box', 0.02);
        glow(cube, c, trs(0, h / 2, 0.115, 0, 0, 0, w - 0.2, h - 0.2, 0.02));
        glow(cube, tone(c, 0.55), trs(0, h * 0.24, 0.13, 0, 0, 0, w - 0.26, h * 0.3, 0.02));
        glow(
          cyl,
          0xfff1c9,
          trs(w * 0.12, h * 0.66, 0.13, Math.PI / 2, 0, 0, w * 0.2, 0.02, w * 0.2),
        );
        glow(cube, 0xfff1c9, trs(0, h * 0.14, 0.142, 0, 0, 0, w * 0.6, h * 0.05, 0.02));
        halo(0, h / 2, 0.5, 1.4, c, 0.35);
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
        b.raw(make(ring(R - 0.4, R, 48), 0xf4f4ff, f(trs(0, 0.02, 0))));
        for (const sx of [-1, 1])
          b.add(
            cube,
            0xf4f4ff,
            f(trs(sx * R * 0.26, 0.012, 0, 0, 0, 0, R * 0.13, 0.024, R * 0.9)),
            'none',
          );
        b.add(cube, 0xf4f4ff, f(trs(0, 0.011, 0, 0, 0, 0, R * 0.38, 0.022, R * 0.13)), 'none');
        for (let i = 0, n = 12; i < n; i++) {
          const a = (i / n) * Math.PI * 2,
            x = Math.sin(a) * (R + 0.6),
            z = Math.cos(a) * (R + 0.6),
            c = i % 2 ? 0xffd43b : 0x63e6be;
          b.add(cyl, 0x2b2540, f(trs(x, 0.06, z, 0, 0, 0, 0.14, 0.12, 0.14)), 'none');
          glow(ball, c, trs(x, 0.16, z, 0, 0, 0, 0.09));
          halo(x, 0.2, z, 0.9, c, 0.5);
        }
        break;
      }
      case 'atrium': {
        // Glazing bars over a court: 0.15 m beams on a 4 m grid at roof height `h`, from (x, z) to (x1, z1).
        const x1 = d.x1 ?? d.x,
          z1 = d.z1 ?? d.z,
          c = d.color ?? 0x54506e,
          y = d.y + h;
        const nx = Math.max(1, Math.round((x1 - d.x) / 4)),
          nz = Math.max(1, Math.round((z1 - d.z) / 4));
        for (let i = 0; i <= nx; i++) {
          const x = d.x + ((x1 - d.x) * i) / nx;
          for (let j = 0; j < nz; j++) {
            const za = d.z + ((z1 - d.z) * j) / nz,
              zb = d.z + ((z1 - d.z) * (j + 1)) / nz;
            batchFor(x, (za + zb) / 2).add(
              cube,
              c,
              trs(x, y, (za + zb) / 2, 0, 0, 0, 0.15, 0.15, zb - za - 0.15),
              'none',
            );
          }
        }
        for (let j = 0; j <= nz; j++) {
          const z = d.z + ((z1 - d.z) * j) / nz;
          for (let i = 0; i < nx; i++) {
            const xa = d.x + ((x1 - d.x) * i) / nx,
              xb = d.x + ((x1 - d.x) * (i + 1)) / nx;
            batchFor((xa + xb) / 2, z).add(
              cube,
              c,
              trs((xa + xb) / 2, y + 0.02, z, 0, 0, 0, xb - xa, 0.19, 0.15),
              'none',
            );
          }
        }
        break;
      }
      case 'lanterns': {
        // A string of paper lanterns from (x, z) to (x1, z1), `h` above the ground, sagging between wall brackets (when
        // anchored near a wall or indoors) or grounded wrought-iron poles in open outdoor space.
        const x1 = d.x1 ?? d.x,
          z1 = d.z1 ?? d.z,
          len = Math.hypot(x1 - d.x, z1 - d.z),
          n = Math.max(2, Math.round(len / 3)),
          top = d.y + (d.h ?? 4.4),
          dlv = storeyOfY(d.y, S.levels);
        const at = (k: number): [number, number, number] => [
          d.x + (x1 - d.x) * k,
          top - 0.7 * Math.sin(Math.PI * k),
          d.z + (z1 - d.z) * k,
        ];
        for (const [x, z] of [
          [d.x, d.z],
          [x1, z1],
        ]) {
          const eb = batchFor(x, z);
          let wallHit: [number, number] | null = null;
          for (const [ox, oz] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            if (isWall(Math.floor((x + ox * 1.15) / T), Math.floor((z + oz * 1.15) / T), dlv)) {
              wallHit = [ox, oz];
              break;
            }
          }
          const indoorEnd = isIndoor(floorOf(Math.floor(x / T), Math.floor(z / T), dlv));
          if (wallHit) {
            // Wrought-iron wall bracket reaching cleanly into the adjacent facade wall (no floor pole!)
            strut(
              eb,
              0x2b2840,
              x,
              top,
              z,
              x + wallHit[0] * 1.1,
              top + 0.14,
              z + wallHit[1] * 1.1,
              0.06,
            );
            strut(
              eb,
              0x2b2840,
              x + wallHit[0] * 0.4,
              top - 0.35,
              z + wallHit[1] * 0.4,
              x + wallHit[0] * 1.1,
              top - 0.1,
              z + wallHit[1] * 1.1,
              0.04,
            );
          } else if (indoorEnd) {
            // Indoor string anchored cleanly up to the ceiling instead of planting a pole in the middle of a room
            const cy = d.y + CEIL_H - 0.04;
            if (cy > top + 0.06) strut(eb, 0x2b2840, x, top, z, x, cy, z, 0.035);
          } else {
            eb.add(
              cyl,
              0x2b2840,
              trs(x, d.y + 0.22, z, 0, 0, 0, 0.13, 0.44, 0.13),
              'smooth',
              0.014,
            );
            eb.add(
              cube,
              0x2b2840,
              trs(x, (top + d.y) / 2, z, 0, 0, 0, 0.09, top - d.y, 0.09),
              'none',
            );
          }
        }
        for (let i = 0; i < n; i++) {
          const a = at(i / n),
            c = at((i + 1) / n);
          const sb = batchFor((a[0] + c[0]) / 2, (a[2] + c[2]) / 2);
          strut(sb, 0x2b2840, a[0], a[1], a[2], c[0], c[1], c[2], 0.04);
        }
        for (let i = 0; i < n; i++) {
          const [x, y, z] = at((i + 0.5) / n),
            c = (i + Math.round(d.x / 3)) % 2 ? 0xff7ac8 : 0xffb84a;
          const lb = batchFor(x, z);
          glows.push(make(ball, c, trs(x, y - 0.2, z, 0, 0, 0, 0.125, 0.15, 0.125)));
          lb.add(cube, 0x2b2840, trs(x, y - 0.06, z, 0, 0, 0, 0.035, 0.14, 0.035), 'none');
          lb.add(cube, 0x2b2840, trs(x, y - 0.03, z, 0, 0, 0, 0.08, 0.05, 0.08), 'none');
          if (i % 2 === 0)
            glowSpots.push({
              x,
              y: y - 0.2,
              z,
              size: 1.0,
              color: c,
              k: 0.45 * (0.35 + 0.65 * ctx.night),
            });
        }
        break;
      }
      case 'canopy': {
        // A free-standing roof from (x, z) to (x1, z1), underside at y:
        // - Automatically adds grounded steel perimeter support columns wherever no pillar prop or wall already holds it up!
        // - `style: 'truss' | 'depot'`: open-truss industrial steel transit depot shed roof with skylight ridge & high-bay pendants.
        // - Default (`'flat'`): classic pale slab with fascia band, pinstripe & recessed underside light panels, chunk-split on wide spans.
        const ax = Math.min(d.x, d.x1 ?? d.x),
          bx2 = Math.max(d.x, d.x1 ?? d.x),
          az = Math.min(d.z, d.z1 ?? d.z),
          bz2 = Math.max(d.z, d.z1 ?? d.z);
        const cw = Math.max(1, bx2 - ax),
          cd = Math.max(1, bz2 - az),
          mx = (ax + bx2) / 2,
          mz = (az + bz2) / 2,
          c = d.color ?? 0xffc94a;
        const startLv = storeyOfY(d.y - 0.1, S.levels);
        const STEEL = 0x3e4258;
        // Resolve the real supporting floor storey directly beneath each column by stepping down
        // from `storeyOfY(d.y - 0.1)` until a walkable floor cell (`!== F.NONE`) is reached, so
        // tall ground-yard depot roofs (e.g. y = 5.8 m under open-air lv 1) ground cleanly at y = 0.
        const floorLvAt = (wx: number, wz: number): number => {
          const tx = Math.floor(wx / T),
            tz = Math.floor(wz / T);
          for (let lv = startLv; lv >= 0; lv--) {
            if (floorOf(tx, tz, lv) !== F.NONE) return lv;
          }
          return 0;
        };
        const hasSupportNear = (wx: number, wz: number, colLv: number): boolean => {
          const tx = Math.floor(wx / T),
            tz = Math.floor(wz / T);
          for (let lv = colLv; lv <= startLv; lv++) {
            if (isWall(tx, tz, lv)) return true;
          }
          for (const pr of def.props) {
            if (pr.type !== 'pillar' || (pr.lv ?? 0) !== colLv) continue;
            const px = (pr.x + pr.w * 0.5) * T,
              pz = (pr.z + pr.d * 0.5) * T;
            if (Math.hypot(px - wx, pz - wz) < 2.6) return true;
          }
          return false;
        };
        const emitColumn = (wx: number, wz: number, topY: number) => {
          const colLv = floorLvAt(wx, wz);
          const colFloorY = colLv * STOREY;
          const colH = d.y - colFloorY;
          if (colH <= 0.4 || colH > 10.5 || hasSupportNear(wx, wz, colLv)) return;
          const cb = batchFor(wx, wz);
          const hCol = topY - colFloorY;
          const baseH = Math.min(0.28, hCol * 0.2);
          cb.add(
            cube,
            0x6f6e82,
            trs(wx, colFloorY + baseH * 0.5, wz, 0, 0, 0, 0.44, baseH, 0.44),
            'box',
            0.015,
          );
          cb.add(
            cube,
            STEEL,
            trs(
              wx,
              colFloorY + baseH + (hCol - baseH - 0.14) * 0.5,
              wz,
              0,
              0,
              0,
              0.24,
              Math.max(0.1, hCol - baseH - 0.14),
              0.24,
            ),
            'box',
            0.016,
          );
          cb.add(cube, 0x2b2540, trs(wx, topY - 0.07, wz, 0, 0, 0, 0.42, 0.14, 0.42), 'none');
        };
        const padX = Math.min(0.45, cw * 0.18),
          padZ = Math.min(0.45, cd * 0.18);
        const nxCol = Math.max(2, Math.ceil(cw / 12) + 1);
        const nzCol = Math.max(2, Math.ceil(cd / 12) + 1);
        for (let ix = 0; ix < nxCol; ix++) {
          const cx = ax + padX + ((cw - padX * 2) * ix) / (nxCol - 1);
          emitColumn(cx, az + padZ, d.y + 0.04);
          if (cd >= 2.2) emitColumn(cx, bz2 - padZ, d.y + 0.04);
        }
        for (let iz = 1; iz < nzCol - 1; iz++) {
          const cz = az + padZ + ((cd - padZ * 2) * iz) / (nzCol - 1);
          emitColumn(ax + padX, cz, d.y + 0.04);
          if (cw >= 2.2) emitColumn(bx2 - padX, cz, d.y + 0.04);
        }

        if (d.style === 'truss' || d.style === 'depot') {
          // Industrial open-truss steel transit depot roof bays (grounded columns + Warren trusses + skylight ridge)
          const alongX = cw >= cd;
          const longLen = alongX ? cw : cd;
          const spanLen = alongX ? cd : cw;
          const bays = Math.max(2, Math.round(longLen / 8));
          const peakH = Math.min(1.8, Math.max(0.95, spanLen * 0.09));
          const roofC = tone(c, 0.55);
          const toW = (l: number, s: number): [number, number] =>
            alongX ? [ax + l, az + s] : [ax + s, az + l];
          // Eaves steel tie girders along both perimeter sides
          for (const sideS of [padZ, spanLen - padZ]) {
            for (let i = 0; i < bays; i++) {
              const [x0, z0] = toW((longLen * i) / bays, sideS);
              const [x1, z1] = toW((longLen * (i + 1)) / bays, sideS);
              strut(
                batchFor((x0 + x1) * 0.5, (z0 + z1) * 0.5),
                STEEL,
                x0,
                d.y + 0.08,
                z0,
                x1,
                d.y + 0.08,
                z1,
                0.18,
                'box',
              );
            }
          }
          // Overhead Warren steel roof trusses spanning across the arena
          for (let i = 0; i <= bays; i++) {
            const l = (longLen * i) / bays;
            const segs = Math.max(4, Math.min(10, Math.round(spanLen / 3.2) * 2));
            const halfS = spanLen * 0.5;
            for (let j = 0; j < segs; j++) {
              const s0 = (spanLen * j) / segs,
                s1 = (spanLen * (j + 1)) / segs;
              const top0 = d.y + 0.3 + peakH * (1 - Math.abs(s0 - halfS) / halfS);
              const top1 = d.y + 0.3 + peakH * (1 - Math.abs(s1 - halfS) / halfS);
              const [wx0, wz0] = toW(l, s0),
                [wx1, wz1] = toW(l, s1);
              const tb = batchFor((wx0 + wx1) * 0.5, (wz0 + wz1) * 0.5);
              strut(tb, STEEL, wx0, d.y + 0.06, wz0, wx1, d.y + 0.06, wz1, 0.12);
              strut(tb, STEEL, wx0, top0, wz0, wx1, top1, wz1, 0.15, 'box');
              strut(
                tb,
                STEEL,
                wx0,
                j % 2 === 0 ? d.y + 0.06 : top0,
                wz0,
                wx1,
                j % 2 === 0 ? top1 : d.y + 0.06,
                wz1,
                0.08,
              );
            }
          }
          // Corrugated steel roof bays + glowing ridge clerestory + high-bay hanging pendant lamps
          for (let i = 0; i < bays; i++) {
            const lMid = (longLen * (i + 0.5)) / bays;
            const bayL = longLen / bays - 0.12;
            const [rx, rz] = toW(lMid, spanLen * 0.5);
            const rb = batchFor(rx, rz);
            for (const sgn of [-1, 1]) {
              const [px, pz] = toW(lMid, spanLen * (0.5 + sgn * 0.25));
              const pitch = Math.atan2(peakH, spanLen * 0.5);
              rb.add(
                cube,
                roofC,
                alongX
                  ? trs(
                      px,
                      d.y + 0.32 + peakH * 0.5,
                      pz,
                      sgn * pitch,
                      0,
                      0,
                      bayL,
                      0.1,
                      spanLen * 0.52,
                    )
                  : trs(
                      px,
                      d.y + 0.32 + peakH * 0.5,
                      pz,
                      0,
                      0,
                      -sgn * pitch,
                      spanLen * 0.52,
                      0.1,
                      bayL,
                    ),
                'none',
              );
            }
            // Bright ridge skylight strip + industrial high-bay pendant bulb
            rb.add(
              cube,
              c,
              alongX
                ? trs(rx, d.y + 0.4 + peakH, rz, 0, 0, 0, bayL, 0.14, Math.min(1.6, spanLen * 0.12))
                : trs(
                    rx,
                    d.y + 0.4 + peakH,
                    rz,
                    0,
                    0,
                    0,
                    Math.min(1.6, spanLen * 0.12),
                    0.14,
                    bayL,
                  ),
              'none',
            );
            rb.add(cyl, 0x2b2540, trs(rx, d.y - 0.16, rz, 0, 0, 0, 0.36, 0.16, 0.36), 'none');
            glows.push(make(ball, 0xffe9b0, trs(rx, d.y - 0.28, rz, 0, 0, 0, 0.22)));
            glowSpots.push({
              x: rx,
              y: d.y - 0.35,
              z: rz,
              size: Math.min(4.2, spanLen * 0.35),
              color: 0xffd9a0,
              k: 0.45 * (0.35 + 0.65 * ctx.night),
            });
          }
          break;
        }

        // Standard flat canopy (chunk-split on wide spans so large roofs stay properly culled and ribbed)
        const nx = cw > 16 ? Math.ceil(cw / 12) : 1;
        const nz = cd > 16 ? Math.ceil(cd / 12) : 1;
        for (let ix = 0; ix < nx; ix++) {
          for (let iz = 0; iz < nz; iz++) {
            const sx0 = ax + (cw * ix) / nx - (ix === 0 ? 0.25 : 0);
            const sx1 = ax + (cw * (ix + 1)) / nx + (ix === nx - 1 ? 0.25 : 0);
            const sz0 = az + (cd * iz) / nz - (iz === 0 ? 0.25 : 0);
            const sz1 = az + (cd * (iz + 1)) / nz + (iz === nz - 1 ? 0.25 : 0);
            const sw = sx1 - sx0,
              sd = sz1 - sz0,
              smx = (sx0 + sx1) * 0.5,
              smz = (sz0 + sz1) * 0.5;
            const sb = batchFor(smx, smz);
            sb.add(cube, 0xfff3d6, trs(smx, d.y + 0.32, smz, 0, 0, 0, sw, 0.48, sd), 'box', 0.035);
            sb.add(
              cube,
              0x6d6a82,
              trs(smx, d.y + 0.04, smz, 0, 0, 0, sw - 0.16, 0.06, sd - 0.16),
              'none',
            );
            // Ribbed steel soffit cross-rafters under flat canopies so undersides read as engineered roofs, not flat plates
            const ribCount = Math.max(2, Math.round(sw / 2.6));
            for (let ri = 0; ri < ribCount; ri++) {
              const rx = sx0 + ((ri + 0.5) * sw) / ribCount;
              sb.add(cube, STEEL, trs(rx, d.y - 0.02, smz, 0, 0, 0, 0.14, 0.1, sd - 0.24), 'none');
            }
            sb.add(
              cube,
              0x3b3e52,
              trs(smx, d.y - 0.025, smz, 0, 0, 0, sw - 0.24, 0.09, 0.16),
              'none',
            );
          }
        }
        for (const [sx, sz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const runW = sx ? cd + 0.52 : cw + 0.52;
          const segs = runW > 18 ? Math.ceil(runW / 12) : 1;
          for (let i = 0; i < segs; i++) {
            const segLen = runW / segs;
            const off = -runW * 0.5 + (i + 0.5) * segLen;
            const fx = sx ? mx + sx * (cw / 2 + 0.27) : mx + off;
            const fz = sz ? mz + sz * (cd / 2 + 0.27) : mz + off;
            const fb = batchFor(fx, fz);
            fb.add(
              cube,
              c,
              trs(fx, d.y + 0.32, fz, 0, 0, 0, sx ? 0.02 : segLen, 0.36, sz ? 0.02 : segLen),
              'none',
            );
            fb.add(
              cube,
              0xffffff,
              trs(
                fx + sx * 0.015,
                d.y + 0.18,
                fz + sz * 0.015,
                0,
                0,
                0,
                sx ? 0.02 : segLen,
                0.05,
                sz ? 0.02 : segLen,
              ),
              'none',
            );
          }
        }
        for (let i = 0, n = Math.max(1, Math.round(cw / 4)); i < n; i++) {
          const lx = ax + ((i + 0.5) * cw) / n;
          batchFor(lx, mz).add(
            cube,
            0xfffbe6,
            trs(lx, d.y - 0.004, mz, 0, 0, 0, 1.2, 0.018, Math.min(0.6, cd * 0.3)),
            'none',
          );
        }
        break;
      }
      case 'awning': {
        // A striped stall awning over a `w` x `d` counter: corner posts inside the counter's footprint, bulbs along both edges.
        const c = d.color ?? 0xff8fab,
          depth = dp + 1.3,
          n = Math.max(2, Math.round(w / 0.5)),
          sw = (w + 0.3) / n;
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            b.add(
              cube,
              0x54506e,
              f(trs(sx * (w / 2 - 0.12), 1.75, sz * (dp / 2 - 0.2), 0, 0, 0, 0.07, 1.3, 0.07)),
              'none',
            );
        for (const sgn of [-1, 1]) {
          // Two pitches meeting over the middle of the counter.
          for (let i = 0; i < n; i++)
            b.add(
              cube,
              i % 2 ? 0xfff1e0 : c,
              f(
                trs(
                  -(w + 0.3) / 2 + (i + 0.5) * sw,
                  2.42,
                  (sgn * depth) / 4,
                  sgn * 0.16,
                  0,
                  0,
                  sw,
                  0.05,
                  depth / 2 + 0.02,
                ),
              ),
              'none',
            );
          b.add(
            cube,
            0x54506e,
            f(trs(0, 2.375, (sgn * depth) / 4, sgn * 0.16, 0, 0, w + 0.26, 0.03, depth / 2 - 0.03)),
            'box',
            0.04,
          );
          b.add(
            cube,
            tone(c, 0.8),
            f(trs(0, 2.26, sgn * (depth / 2 + 0.005), 0, 0, 0, w + 0.3, 0.16, 0.03)),
            'none',
          );
          for (let i = 0, m = Math.max(2, Math.round(w / 1.6)); i < m; i++) {
            const x = -w / 2 + ((i + 0.5) * w) / m;
            b.add(
              cube,
              0x2b2840,
              f(trs(x, 2.12, sgn * (depth / 2 - 0.12), 0, 0, 0, 0.02, 0.18, 0.02)),
              'none',
            );
            glow(ball, 0xffe9b0, trs(x, 1.98, sgn * (depth / 2 - 0.12), 0, 0, 0, 0.07));
          }
        }
        halo(0, 2.0, 0, 1.5, 0xffd9a0, 0.4);
        break;
      }
      case 'portico': {
        // A civic portico `w` wide: four classical columns on stepped granite plinths, ornate capitals, dentil entablature,
        // sculptural pediment with oculus, and an optional festival banner hung between them.
        const c = d.color ?? 0xd6cde0;
        for (let i = 0; i < 4; i++) {
          const x = -w / 2 + (i * w) / 3;
          // Stepped granite plinth + torus base + column shaft + necking ring + capital abacus
          b.add(cube, tone(c, 0.78), f(trs(x, 0.22, 0, 0, 0, 0, 1.18, 0.44, 1.18)), 'box', 0.02);
          b.add(cyl, tone(c, 0.9), f(trs(x, 0.5, 0, 0, 0, 0, 0.52, 0.14, 0.52)), 'none');
          b.add(cyl, c, f(trs(x, h / 2, 0, 0, 0, 0, 0.4, h - 0.44, 0.4)), 'smooth', 0.025);
          b.add(cyl, tone(c, 0.92), f(trs(x, h - 0.36, 0, 0, 0, 0, 0.52, 0.12, 0.52)), 'none');
          b.add(
            cube,
            tone(c, 0.86),
            f(trs(x, h - 0.16, 0, 0, 0, 0, 1.16, 0.32, 1.16)),
            'box',
            0.02,
          );
        }
        b.add(cube, tone(c, 0.94), f(trs(0, h + 0.4, 0, 0, 0, 0, w + 1.8, 0.8, 1.7)), 'box', 0.035);
        b.add(cube, tone(c, 0.8), f(trs(0, h + 0.86, 0, 0, 0, 0, w + 2.15, 0.16, 1.95)), 'none');
        // Classical cornice dentil blocks along the front frieze
        for (let dx = -w / 2 - 0.7; dx <= w / 2 + 0.71; dx += 0.55) {
          b.add(cube, tone(c, 0.72), f(trs(dx, h + 0.72, 0.9, 0, 0, 0, 0.22, 0.16, 0.14)), 'none');
        }
        b.add(prism, c, f(trs(0, h + 0.94 + 1.2, 0, 0, 0, 0, w + 2.1, 2.4, 1.5)), 'box', 0.035);
        b.add(
          cyl,
          tone(c, 0.74),
          f(trs(0, h + 1.75, 0.76, Math.PI / 2, 0, 0, 0.64, 0.06, 0.64)),
          'none',
        );
        b.add(cyl, 0xffd98a, f(trs(0, h + 1.75, 0.8, Math.PI / 2, 0, 0, 0.42, 0.04, 0.42)), 'none');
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
      case 'dispatch_tower':
      case 'clocktower': {
        if (d.kind === 'dispatch_tower' || text) {
          // Maritime Dispatch / Signal Tower (Dot's Dispatch Tower across the Mallow River):
          // stepped concrete plinth, tapered pale shaft with maritime accent rings, 4-sided illuminated DISPATCH collar,
          // panoramic lit control cab wrapped by a steel observation catwalk railing, roof aerial mast & flashing red beacon.
          const label = text || 'DISPATCH';
          const c = d.color ?? 0xe8e3f0,
            acc = d.color2 ?? 0xe03131,
            R = w / 2,
            cabY = h - 2.3,
            cabR = R + 0.95,
            sc = w + 0.55,
            sy = cabY - 1.9;
          const round = (g: Geo, color: number, y0: number, y1: number, r: number, th = 0) =>
            b.add(
              g,
              color,
              f(trs(0, (y0 + y1) / 2, 0, 0, 0, 0, r, y1 - y0, r)),
              th ? 'smooth' : 'none',
              th,
            );
          // Stepped octagonal/square maritime plinth base
          b.add(
            cube,
            tone(c, 0.56),
            f(trs(0, 0.45, 0, 0, 0, 0, w + 1.0, 0.9, w + 1.0)),
            'box',
            0.04,
          );
          b.add(
            cube,
            tone(c, 0.72),
            f(trs(0, 1.12, 0, 0, 0, 0, w + 0.45, 0.45, w + 0.45)),
            'box',
            0.03,
          );
          round(cylinder(16, 0.84, 1), c, 0, cabY, R, 0.05);
          for (const k of [0.3, 0.52]) {
            const y = cabY * k;
            round(cyl, acc, y, y + 0.72, R * (1 - 0.16 * (k + 0.35 / cabY)) + 0.04);
          }
          // The collar and its lettering, the same on all four sides.
          b.add(cube, 0x2b2540, f(trs(0, sy, 0, 0, 0, 0, sc, 1.32, sc)), 'box', 0.035);
          for (let k = 0; k < 4; k++) {
            const side = (m: pc.Mat4) => f(trs(0, 0, 0, 0, (k * Math.PI) / 2, 0).mul(m));
            sign(label, side(trs(0, sy, sc / 2 + 0.015)), sc - 0.3, 1.04, 0xffffff, acc, true);
            const hp = side(trs(0, sy, sc / 2 + 0.5)).getTranslation();
            glowSpots.push({
              x: hp.x,
              y: hp.y,
              z: hp.z,
              size: sc * 0.58,
              color: acc,
              k: 0.45 * (0.35 + 0.65 * ctx.night),
            });
          }
          // The cab: flared support skirt, wider catwalk deck ring + perimeter safety railing, lit panoramic windows, roof
          round(cylinder(16, 1, 0.6), tone(c, 0.8), cabY - 0.9, cabY, cabR + 0.15, 0.04);
          const walkR = cabR + 0.55;
          round(cyl, 0x454962, cabY, cabY + 0.24, walkR, 0.035);
          // Wrap-around steel catwalk safety railing around the cab balcony
          for (let i = 0; i < 12; i++) {
            const a0 = (i / 12) * Math.PI * 2;
            const a1 = ((i + 1) / 12) * Math.PI * 2;
            const rx0 = Math.sin(a0) * (walkR - 0.06),
              rz0 = Math.cos(a0) * (walkR - 0.06);
            const rx1 = Math.sin(a1) * (walkR - 0.06),
              rz1 = Math.cos(a1) * (walkR - 0.06);
            b.add(
              cube,
              0x2b2840,
              f(trs(rx0, cabY + 0.72, rz0, 0, a0, 0, 0.07, 0.96, 0.07)),
              'none',
            );
            strut(b, 0xd8dce8, ...pt(rx0, cabY + 1.18, rz0), ...pt(rx1, cabY + 1.18, rz1), 0.055);
            strut(b, 0x8f93a8, ...pt(rx0, cabY + 0.7, rz0), ...pt(rx1, cabY + 0.7, rz1), 0.04);
          }
          round(cyl, c, cabY + 0.24, cabY + 0.84, cabR);
          glows.push(
            make(cyl, 0xffe9b0, f(trs(0, cabY + 1.35, 0, 0, 0, 0, cabR - 0.06, 1.04, cabR - 0.06))),
          );
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            b.add(
              cube,
              0x2b2540,
              f(
                trs(
                  Math.sin(a) * (cabR - 0.02),
                  cabY + 1.35,
                  Math.cos(a) * (cabR - 0.02),
                  0,
                  a,
                  0,
                  0.13,
                  1.04,
                  0.1,
                ),
              ),
              'none',
            );
            if (i % 5 === 0) {
              const [gx, gy, gz] = pt(
                Math.sin(a + 0.6) * (cabR + 0.6),
                cabY + 1.35,
                Math.cos(a + 0.6) * (cabR + 0.6),
              );
              glowSpots.push({
                x: gx,
                y: gy,
                z: gz,
                size: cabR * 1.6,
                color: 0xffd9a0,
                k: 0.45 * (0.35 + 0.65 * ctx.night),
              });
            }
          }
          round(cyl, tone(c, 0.72), h - 0.45, h, cabR + 0.34, 0.04);
          round(cone, tone(c, 0.6), h, h + 0.55, cabR * 0.82);
          // The mast: two radar/aerial crossbars, lamp cage, bright flashing red aviation beacon
          round(cyl, 0x54506e, h + 0.3, h + 2.75, 0.075);
          b.add(cube, 0x54506e, f(trs(0, h + 1.35, 0, 0, 0, 0, 1.65, 0.07, 0.07)), 'none');
          b.add(cube, 0x54506e, f(trs(0, h + 1.95, 0, 0, 0, 0, 0.07, 0.07, 1.1)), 'none');
          round(cyl, 0x2b2540, h + 2.68, h + 2.8, 0.22);
          const [lx, ly, lz] = pt(0, h + 2.95, 0);
          blinks.push({ x: lx, y: ly, z: lz, size: 3.8, color: 0xff3344 });
          break;
        }
        // Monumental square stone Clocktower: stepped base with recessed arches, corner quoins, belfry louvers,
        // glowing 3:00 clock faces on all 4 sides, stepped spire & golden finial.
        const c = d.color ?? 0x8a4a78,
          r = (d.d ?? 2.2) / 2,
          cy = h - 2.4;
        b.add(cube, c, f(trs(0, h / 2, 0, 0, 0, 0, w, h, w)), 'box', 0.04);
        b.add(cube, tone(c, 0.7), f(trs(0, 0.4, 0, 0, 0, 0, w + 0.5, 0.8, w + 0.5)), 'box', 0.03);
        // Stone corner quoin blocks rising up all 4 edges for architectural texture
        const quoinC = lift(c, 0.24);
        for (let qy = 1.4; qy < h - 0.8; qy += 1.1) {
          for (const sx of [-1, 1])
            for (const sz of [-1, 1]) {
              const alt = Math.round(qy) % 2 === 0;
              b.add(
                cube,
                quoinC,
                f(
                  trs(
                    sx * (w / 2 - 0.08),
                    qy,
                    sz * (w / 2 - 0.08),
                    0,
                    0,
                    0,
                    alt ? 0.36 : 0.24,
                    0.42,
                    alt ? 0.24 : 0.36,
                  ),
                ),
                'none',
              );
            }
        }
        for (const y of [h * 0.36, h - 4.35])
          b.add(
            cube,
            tone(c, 0.78),
            f(trs(0, y, 0, 0, 0, 0, w + 0.22, 0.24, w + 0.22)),
            'box',
            0.02,
          );
        b.add(
          cube,
          tone(c, 0.72),
          f(trs(0, h - 0.2, 0, 0, 0, 0, w + 0.58, 0.42, w + 0.58)),
          'box',
          0.03,
        );
        b.add(
          cone,
          tone(c, 0.58),
          f(trs(0, h + 1.45, 0, 0, 0, 0, w * 0.74, 2.9, w * 0.74)),
          'smooth',
          0.04,
        );
        b.add(cyl, 0xffd43b, f(trs(0, h + 3.25, 0, 0, 0, 0, 0.05, 0.8, 0.05)), 'none');
        b.add(ball, 0xffd43b, f(trs(0, h + 2.95, 0, 0, 0, 0, 0.2)), 'smooth', 0.02);
        for (let k = 0; k < 4; k++) {
          const side = (m: pc.Mat4) => f(trs(0, 0, 0, 0, (k * Math.PI) / 2, 0).mul(m)),
            z = w / 2;
          // Recessed dark base portal arch + limestone keystone
          const aw = Math.min(1.5, w * 0.44);
          b.add(cube, 0x241e36, side(trs(0, 1.55, z + 0.02, 0, 0, 0, aw, 2.3, 0.06)), 'none');
          b.add(cube, quoinC, side(trs(0, 2.75, z + 0.04, 0, 0, 0, aw + 0.3, 0.22, 0.1)), 'none');
          // Slatted belfry sound-louver window midway up shaft
          if (h > 9) {
            const by = h - 5.4;
            b.add(
              cube,
              0x262138,
              side(trs(0, by, z + 0.02, 0, 0, 0, aw * 0.85, 1.45, 0.06)),
              'none',
            );
            for (let ly2 = by - 0.45; ly2 <= by + 0.45; ly2 += 0.28)
              b.add(
                cube,
                quoinC,
                side(trs(0, ly2, z + 0.05, 0, 0, 0, aw * 0.75, 0.06, 0.04)),
                'none',
              );
          }
          b.add(
            cyl,
            0x2b2540,
            side(trs(0, cy, z + 0.02, Math.PI / 2, 0, 0, r + 0.14, 0.1, r + 0.14)),
            'none',
          );
          glows.push(
            make(cyl, 0xfff1c9, side(trs(0, cy, z + 0.06, Math.PI / 2, 0, 0, r, 0.06, r))),
          );
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            glows.push(
              make(
                cube,
                0x8a4a78,
                side(
                  trs(
                    Math.sin(a) * r * 0.84,
                    cy + Math.cos(a) * r * 0.84,
                    z + 0.095,
                    0,
                    0,
                    -a,
                    0.07,
                    i % 3 ? 0.14 : 0.24,
                    0.02,
                  ),
                ),
              ),
            );
          }
          // Three o'clock: the minute hand straight up, the hour hand to the right as you face it.
          glows.push(
            make(
              cube,
              0x2b2540,
              side(trs(0, cy + r * 0.36, z + 0.1, 0, 0, 0, 0.09, r * 0.78, 0.02)),
            ),
          );
          glows.push(
            make(cube, 0x2b2540, side(trs(r * 0.25, cy, z + 0.1, 0, 0, 0, r * 0.56, 0.12, 0.02))),
          );
          glows.push(
            make(cyl, 0x2b2540, side(trs(0, cy, z + 0.105, Math.PI / 2, 0, 0, 0.11, 0.03, 0.11))),
          );
          const hp = side(trs(0, cy, z + 0.6)).getTranslation();
          glowSpots.push({
            x: hp.x,
            y: hp.y,
            z: hp.z,
            size: r * 2.2,
            color: 0xffe9b0,
            k: 0.4 * (0.35 + 0.65 * ctx.night),
          });
        }
        break;
      }
      case 'flatdeck': {
        // A flat wagon's deck round a walled well from (x, z) to (x1, z1) (long axis x, open at the low-x end), its walls
        // `h` high and `w` thick: plank caps on the walls, a steel side sill, stake posts every 2 m, planks on the floor.
        const x1 = d.x1 ?? d.x,
          z1 = d.z1 ?? d.z,
          th = d.w ?? 2,
          PLANK = 0x8a5a3a,
          SILL = 0x3a3554,
          len = x1 - d.x,
          STAKE = 0.5;
        for (const [za, zb, out] of [
          [d.z, d.z + th, -1],
          [z1 - th, z1, 1],
        ] as const) {
          const zo = out < 0 ? za : zb;
          for (let i = 0, n = Math.max(1, Math.round(len / 0.5)); i < n; i++)
            b.add(
              cube,
              tone(PLANK, 0.92 + 0.16 * hash2(i, Math.round(za))),
              trs(
                d.x + ((i + 0.5) * len) / n,
                d.y + h + 0.035,
                (za + zb) / 2 + out * 0.04,
                0,
                0,
                0,
                len / n - 0.02,
                0.07,
                th + 0.08,
              ),
              'none',
            );
          b.add(
            cube,
            SILL,
            trs(d.x + len / 2, d.y + h - 0.2, zo + out * 0.04, 0, 0, 0, len + 0.1, 0.3, 0.1),
            'box',
            0.02,
          );
          b.add(
            cube,
            0x2b2540,
            trs(d.x + len / 2, d.y + 0.22, zo + out * 0.03, 0, 0, 0, len * 0.9, 0.44, 0.08),
            'none',
          );
          for (const k of [0.16, 0.84])
            for (const o of [-0.55, 0.55])
              b.add(
                cyl,
                0x2b2540,
                trs(
                  d.x + len * k + o,
                  d.y + 0.38,
                  zo + out * 0.09,
                  Math.PI / 2,
                  0,
                  0,
                  0.38,
                  0.1,
                  0.38,
                ),
                'smooth',
                0.02,
              );
          // Stakes: short steel posts in pockets on the sill, standing STAKE over the side (taller, they read as loose poles in the air).
          for (let x = d.x + 1; x < x1 - 0.2; x += 2) {
            b.add(
              cube,
              SILL,
              trs(x, d.y + h + (STAKE - 0.4) / 2, zo + out * 0.14, 0, 0, 0, 0.1, STAKE + 0.4, 0.1),
              'box',
              0.018,
            );
            b.add(
              cube,
              0x2b2540,
              trs(x, d.y + h - 0.2, zo + out * 0.14, 0, 0, 0, 0.18, 0.2, 0.14),
              'none',
            );
          }
        }
        const wz = z1 - d.z - 2 * th;
        for (let i = 0, n = Math.max(1, Math.round(wz / 0.5)); i < n; i++)
          b.add(
            cube,
            tone(PLANK, 0.92 + 0.16 * hash2(i, 77)),
            trs(
              x1 - th / 2 + 0.04,
              d.y + h + 0.033,
              d.z + th + ((i + 0.5) * wz) / n,
              0,
              0,
              0,
              th + 0.08,
              0.066,
              wz / n - 0.02,
            ),
            'none',
          );
        b.add(
          cube,
          SILL,
          trs(x1 + 0.04, d.y + h - 0.2, (d.z + z1) / 2, 0, 0, 0, 0.1, 0.28, z1 - d.z + 0.1),
          'box',
          0.02,
        );
        // Floor planks across the well.
        for (let i = 0, n = Math.max(1, Math.round((len - th) / 0.5)); i < n; i++)
          b.add(
            cube,
            tone(PLANK, 0.86 + 0.2 * hash2(i, 31)),
            trs(
              d.x + ((i + 0.5) * (len - th)) / n,
              d.y + 0.009,
              (d.z + z1) / 2,
              0,
              0,
              0,
              (len - th) / n - 0.02,
              0.014,
              z1 - d.z - 2 * th - 0.02,
            ),
            'none',
          );
        break;
      }
      case 'truss': {
        // Riveted steel bridge truss from (x, z) to (x1, z1), `h` high above `y`: heavy lower plate-girder chord,
        // vertical posts with steel gussets every 3 m, top chord, mid-rail safety guard & diagonal Warren bracing.
        const x1 = d.x1 ?? d.x,
          z1 = d.z1 ?? d.z,
          len = Math.hypot(x1 - d.x, z1 - d.z),
          n = Math.max(1, Math.round(len / 3)),
          c = d.color ?? 0x454a64,
          yaw = Math.atan2(x1 - d.x, z1 - d.z);
        const at = (k: number): [number, number] => [
          d.x + ((x1 - d.x) * k) / n,
          d.z + ((z1 - d.z) * k) / n,
        ];
        for (let i = 0; i <= n; i++) {
          const [x, z] = at(i);
          const pb = batchFor(x, z);
          pb.add(cube, c, trs(x, d.y + h / 2, z, 0, yaw, 0, 0.16, h, 0.16), 'box', 0.016);
          // Steel gusset plates at base & top chord joints
          pb.add(cube, tone(c, 0.8), trs(x, d.y + 0.24, z, 0, yaw, 0, 0.22, 0.36, 0.36), 'none');
          pb.add(cube, tone(c, 0.8), trs(x, d.y + h - 0.18, z, 0, yaw, 0, 0.22, 0.3, 0.36), 'none');
        }
        for (let i = 0; i < n; i++) {
          const [ax, az] = at(i),
            [bx, bz] = at(i + 1),
            bb = batchFor((ax + bx) / 2, (az + bz) / 2);
          // Lower riveted steel plate-girder sill + waist safety bar + heavy top chord + Warren diagonal
          strut(bb, tone(c, 0.82), ax, d.y + 0.14, az, bx, d.y + 0.14, bz, 0.22, 'box');
          strut(bb, lift(c, 0.14), ax, d.y + 1.05, az, bx, d.y + 1.05, bz, 0.08);
          strut(bb, c, ax, d.y + h, az, bx, d.y + h, bz, 0.18, 'box');
          strut(bb, c, ax, d.y + (i % 2 ? h : 0.16), az, bx, d.y + (i % 2 ? 0.16 : h), bz, 0.1);
        }
        break;
      }
      case 'rail': {
        // On Ch1 streetcar avenues (ground-level rails embedded in F.ASPHALT), suspend continuous dark steel
        // overhead trolley catenary wire (y = 4.74 m) + upper messenger wire + vertical droppers meeting the tram pantograph!
        if (def.id !== 'ch1' || d.y >= 1) break;
        const x1 = d.x1 ?? d.x,
          z1 = d.z1 ?? d.z,
          len = Math.hypot(x1 - d.x, z1 - d.z);
        if (len < 6) break;
        const midX = (d.x + x1) * 0.5,
          midZ = (d.z + z1) * 0.5;
        if (floorOf(Math.floor(midX / T), Math.floor(midZ / T), 0) !== F.ASPHALT) break;
        const wireY = 4.74,
          messY = 5.26;
        const segs = Math.max(4, Math.round(len / 4));
        const dx = (x1 - d.x) / len,
          dz = (z1 - d.z) / len;
        const tx = -dz,
          tz = dx;
        for (let i = 0; i < segs; i++) {
          const f0 = i / segs,
            f1 = (i + 1) / segs;
          const ax = d.x + (x1 - d.x) * f0,
            az = d.z + (z1 - d.z) * f0;
          const bx = d.x + (x1 - d.x) * f1,
            bz = d.z + (z1 - d.z) * f1;
          const mX = (ax + bx) * 0.5,
            mZ = (az + bz) * 0.5;
          // Skip catenary wire under bridge/underpass slabs so it never clips concrete undersides!
          const mTx = Math.floor(mX / T),
            mTz = Math.floor(mZ / T);
          if (
            S.levels > 1 &&
            mTx >= 0 &&
            mTz >= 0 &&
            mTx < W &&
            mTz < H &&
            (def.floor[WH + mTz * W + mTx] !== F.NONE || closedS.wall[WH + mTz * W + mTx] === 1)
          )
            continue;
          const bb = batchFor(mX, mZ);
          strut(bb, 0x1d1b2b, ax, wireY, az, bx, wireY, bz, 0.032);
          strut(bb, 0x262438, ax, messY, az, bx, messY, bz, 0.024);
          // Vertical catenary dropper hanger every segment
          strut(bb, 0x35324a, ax, wireY, az, ax, messY, az, 0.02);
          // Transverse steel cross-span support cable every 12 m anchored cleanly across street sides
          if (i > 0 && i % 3 === 0) {
            strut(
              bb,
              0x232134,
              ax - tx * 4.8,
              messY + 0.14,
              az - tz * 4.8,
              ax + tx * 4.8,
              messY + 0.14,
              az + tz * 4.8,
              0.026,
            );
          }
        }
        break;
      }
      case 'wire': {
        // Overhead catenary trolley / utility power wire from (x, z) to (x1, z1) at height d.y + (d.h ?? 5.4).
        const x1 = d.x1 ?? d.x,
          z1 = d.z1 ?? d.z,
          len = Math.hypot(x1 - d.x, z1 - d.z);
        if (len < 0.2) break;
        const n = Math.max(4, Math.min(12, Math.round(len / 2.5)));
        const top = d.y + (d.h ?? 5.4);
        const sag = Math.min(0.42, len * 0.025);
        const col = d.color ?? 0x1e1b2c;
        const ptW = (k: number): [number, number, number] => [
          d.x + (x1 - d.x) * k,
          top - sag * Math.sin(Math.PI * k),
          d.z + (z1 - d.z) * k,
        ];
        for (let i = 0; i < n; i++) {
          const a = ptW(i / n),
            c2 = ptW((i + 1) / n);
          strut(
            batchFor((a[0] + c2[0]) / 2, (a[2] + c2[2]) / 2),
            col,
            a[0],
            a[1],
            a[2],
            c2[0],
            c2[1],
            c2[2],
            0.028,
          );
        }
        // Ceramic insulator beads near both ends
        for (const k of [0.06, 0.94]) {
          const [ix, iy, iz] = ptW(k);
          batchFor(ix, iz).add(ball, 0x8ea4b8, trs(ix, iy, iz, 0, 0, 0, 0.055), 'none');
        }
        break;
      }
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
      case 'arch': {
        // Arched masonry railway viaduct / tunnel portal framing an opening:
        // dressed stone piers, impost capitals, curved voussoir arch ring, proud keystone, closed spandrels,
        // top coping cornice, optional vaulted interior ribs when `d > 2.2`, optional plaque & warm sconce lamps.
        const aw = Math.max(2.6, d.w ?? 6),
          ah = Math.max(3.2, d.h ?? CEIL_H),
          ad = Math.max(0.6, d.d ?? 1.2);
        const isBrick = d.style === 'brick';
        const c = d.color ?? (isBrick ? 0x8e4c44 : 0x7c748a);
        const trim = d.color2 ?? lift(c, 0.22);
        const dark = tone(c, 0.68);
        const pierW = Math.min(0.64, aw * 0.13);
        const innerR = Math.max(0.8, aw * 0.5 - pierW);
        const springY = Math.min(ah - 1.1, Math.max(2.25, ah * 0.54));
        const riseY = Math.max(0.65, ah - 0.5 - springY);
        const ringT = Math.min(0.42, riseY * 0.34);

        // 1. Left & right masonry pier jambs + stepped plinths + projecting impost capitals
        for (const sx of [-1, 1]) {
          const px = sx * (aw * 0.5 - pierW * 0.5);
          b.add(cube, dark, f(trs(px, 0.2, 0, 0, 0, 0, pierW + 0.14, 0.4, ad + 0.14)), 'box', 0.02);
          b.add(
            cube,
            c,
            f(
              trs(
                px,
                0.4 + (springY - 0.4) * 0.5,
                0,
                0,
                0,
                0,
                pierW,
                Math.max(0.2, springY - 0.4),
                ad,
              ),
            ),
            'box',
            0.025,
          );
          b.add(
            cube,
            trim,
            f(trs(px, springY + 0.09, 0, 0, 0, 0, pierW + 0.18, 0.18, ad + 0.2)),
            'box',
            0.02,
          );
          // Warm wrought-iron tunnel sconce lantern on impost capital
          if (d.style !== 'unlit') {
            const lx = sx * (aw * 0.5 - pierW * 0.5);
            const lz = ad * 0.5 + 0.18;
            b.add(
              cube,
              0x2b2540,
              f(trs(lx, springY + 0.06, lz - 0.06, 0, 0, 0, 0.08, 0.08, 0.2)),
              'none',
            );
            b.add(
              cube,
              0x2b2540,
              f(trs(lx, springY + 0.24, lz, 0, 0, 0, 0.24, 0.06, 0.24)),
              'none',
            );
            glow(cube, 0xffe49e, trs(lx, springY + 0.1, lz, 0, 0, 0, 0.16, 0.2, 0.16));
            halo(lx, springY + 0.1, lz + 0.22, 1.8, 0xffd078, 0.5);
          }
        }

        // 2. Curved stone voussoir arch ring (10 radial wedge blocks + proud central keystone)
        const nVous = 10;
        for (let i = 0; i < nVous; i++) {
          const a0 = (Math.PI * i) / nVous;
          const a1 = (Math.PI * (i + 1)) / nVous;
          const am = (a0 + a1) * 0.5;
          const rx = -Math.cos(am) * (innerR + ringT * 0.5);
          const ry = springY + Math.sin(am) * (riseY + ringT * 0.5);
          const tx = Math.sin(am) * (innerR + ringT * 0.5);
          const ty = Math.cos(am) * (riseY + ringT * 0.5);
          const ang = Math.atan2(ty, tx);
          const segW = Math.hypot(
            (Math.cos(a0) - Math.cos(a1)) * (innerR + ringT * 0.5),
            (Math.sin(a1) - Math.sin(a0)) * (riseY + ringT * 0.5),
          );
          const vCol = i % 2 === 0 ? trim : tone(c, 0.92);
          b.add(
            cube,
            vCol,
            f(trs(rx, ry, 0, 0, 0, ang, segW + 0.06, ringT, ad + 0.12)),
            'box',
            0.018,
          );
        }
        // Prominent proud central keystone at the crown
        b.add(
          cube,
          lift(trim, 0.15),
          f(trs(0, springY + riseY + ringT * 0.56, 0, 0, 0, 0, 0.44, ringT + 0.2, ad + 0.22)),
          'box',
          0.022,
        );

        // 3. Closed masonry spandrels filling upper corners cleanly up to the viaduct cornice
        const spTop = ah - 0.16;
        const slices = 10;
        const sliceW = aw / slices;
        for (let i = 0; i < slices; i++) {
          const sx = -aw * 0.5 + (i + 0.5) * sliceW;
          const nx = Math.abs(sx) / (innerR + ringT * 0.65);
          const archY =
            nx < 1 ? springY + Math.sqrt(1 - nx * nx) * (riseY + ringT * 0.65) : springY + 0.18;
          const sh = spTop - archY;
          if (sh > 0.08) {
            b.add(cube, c, f(trs(sx, archY + sh * 0.5, 0, 0, 0, 0, sliceW + 0.02, sh, ad)), 'none');
          }
        }

        // 4. Projecting top viaduct stone coping cornice
        b.add(
          cube,
          trim,
          f(trs(0, ah - 0.03, 0, 0, 0, 0, aw + 0.52, 0.26, ad + 0.28)),
          'box',
          0.025,
        );
        b.add(cube, dark, f(trs(0, ah - 0.19, 0, 0, 0, 0, aw + 0.26, 0.08, ad + 0.16)), 'none');

        // 5. Optional recessed interior tunnel arch ribs when `d > 2.2 m`
        if (ad > 2.2) {
          const ribs = Math.max(1, Math.floor(ad / 3.0));
          for (let ri = 1; ri <= ribs; ri++) {
            const rz = -ad * 0.5 + (ad * ri) / (ribs + 1);
            for (let i = 0; i < 8; i++) {
              const am = (Math.PI * (i + 0.5)) / 8;
              const rx = -Math.cos(am) * (innerR + 0.14);
              const ry = springY + Math.sin(am) * (riseY + 0.14);
              const ang = Math.atan2(Math.cos(am) * riseY, Math.sin(am) * innerR);
              b.add(cube, dark, f(trs(rx, ry, rz, 0, 0, ang, innerR * 0.48, 0.26, 0.28)), 'none');
            }
          }
        }

        // 6. Optional tunnel nameplate plaque above keystone
        if (text) {
          const pw = Math.min(aw * 0.62, Math.max(2.4, text.length * 0.26));
          const ph = 0.54;
          const py = Math.min(ah - 0.2, springY + riseY + ringT * 0.58);
          b.add(
            cube,
            0x241f36,
            f(trs(0, py, ad * 0.5 + 0.15, 0, 0, 0, pw + 0.16, ph + 0.14, 0.08)),
            'box',
            0.015,
          );
          sign(text, f(trs(0, py, ad * 0.5 + 0.2)), pw, ph, 0xfff1c9, 0x241f36, false);
        }
        break;
      }
    }
  }

  // ------------------------------------------------------------------ doors
  /** One 128 px texture per door kind, shared by every door of that kind. */
  const paintDoor = (kind: string): HTMLCanvasElement => {
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 128;
    const g = cv.getContext('2d')!;
    if (kind === 'shutter') {
      g.fillStyle = '#ffd43b';
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#1a1226';
      for (let i = -128; i < 256; i += 48) {
        g.beginPath();
        g.moveTo(i, 128);
        g.lineTo(i + 24, 128);
        g.lineTo(i + 152, 0);
        g.lineTo(i + 128, 0);
        g.fill();
      }
    } else if (kind === 'barricade') {
      g.fillStyle = '#7a5235';
      g.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 32) {
        g.fillStyle = y % 64 ? '#b5894f' : '#a0743f';
        g.fillRect(0, y + 3, 128, 26);
      }
      g.strokeStyle = '#1a1226';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(8, 8);
      g.lineTo(120, 120);
      g.moveTo(120, 8);
      g.lineTo(8, 120);
      g.stroke();
    } else if (kind === 'boom') {
      // Army checkpoint barrier: olive panel, a red-and-white striped arm across it, a stop disc.
      g.fillStyle = '#5f6b3f';
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#4a5530';
      for (let y = 8; y < 128; y += 24) g.fillRect(0, y, 128, 4);
      g.fillStyle = '#f4f4ff';
      g.fillRect(0, 44, 128, 26);
      g.fillStyle = '#e03131';
      for (let x = -26; x < 128; x += 32) {
        g.beginPath();
        g.moveTo(x, 70);
        g.lineTo(x + 16, 70);
        g.lineTo(x + 42, 44);
        g.lineTo(x + 26, 44);
        g.fill();
      }
      g.strokeStyle = '#1a1226';
      g.lineWidth = 3;
      g.strokeRect(0, 44, 128, 26);
      // No lettering: the one texture shows on both faces, so words read mirrored from one side.
      g.fillStyle = '#e03131';
      g.beginPath();
      g.arc(64, 98, 16, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#f4f4ff';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(64, 98, 11, 0, Math.PI * 2);
      g.stroke();
    } else if (kind === 'boomArm') {
      // A checkpoint boom arm: red and white bands.
      for (let x = 0; x < 128; x += 32) {
        g.fillStyle = '#f4f4ff';
        g.fillRect(x, 0, 16, 128);
        g.fillStyle = '#e03131';
        g.fillRect(x + 16, 0, 16, 128);
      }
    } else if (kind === 'lift') {
      // Brushed-steel elevator doors: two leaves, a centre seam, a dark sill and header.
      const grad = g.createLinearGradient(0, 0, 128, 0);
      grad.addColorStop(0, '#9aa3b4');
      grad.addColorStop(0.45, '#d6dbe6');
      grad.addColorStop(0.5, '#8c94a6');
      grad.addColorStop(0.55, '#d6dbe6');
      grad.addColorStop(1, '#9aa3b4');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#2a2f3d';
      g.fillRect(0, 0, 128, 10);
      g.fillRect(0, 120, 128, 8);
      g.fillRect(62, 10, 4, 110);
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 1;
      for (let x = 6; x < 128; x += 9) {
        if (x > 58 && x < 70) continue;
        g.beginPath();
        g.moveTo(x, 12);
        g.lineTo(x, 118);
        g.stroke();
      }
    } else if (kind === 'bridge') {
      // The underside of a raised drawbridge leaf: steel deck plates, rivet lines, hazard bands top and bottom.
      g.fillStyle = '#5a6074';
      g.fillRect(0, 0, 128, 128);
      g.strokeStyle = '#3a3f52';
      g.lineWidth = 3;
      for (let x = 0; x <= 128; x += 32) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, 128);
        g.stroke();
      }
      for (let y = 22; y <= 106; y += 28) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(128, y);
        g.stroke();
      }
      g.fillStyle = '#c9ccdc';
      for (let x = 8; x < 128; x += 16) for (let y = 30; y < 100; y += 28) g.fillRect(x, y, 3, 3);
      for (const y0 of [0, 112]) {
        g.fillStyle = '#f4f4ff';
        g.fillRect(0, y0, 128, 16);
        g.fillStyle = '#e03131';
        for (let x = 0; x < 128; x += 32) g.fillRect(x, y0, 16, 16);
      }
    } else {
      g.fillStyle = '#4a4e66';
      g.fillRect(0, 0, 128, 128);
      g.strokeStyle = '#c9ccdc';
      g.lineWidth = 3;
      for (let i = -128; i < 256; i += 16) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i + 128, 128);
        g.moveTo(i + 128, 0);
        g.lineTo(i, 128);
        g.stroke();
      }
    }
    return cv;
  };
  const doorTex = new Map<string, pc.Texture>();
  // One textured toon material for every door of the chapter; each door sets its own `uTex`. (Its own,
  // not the ground's: doors have their own row of the draw order, straight after the walls. See gfx.ts `DRAW`.)
  const doorMat = mat(drawAs(DRAW.DOOR, makeToon({ tex: whiteTex })));
  const texFor = (kind: string): pc.Texture => {
    let tex = doorTex.get(kind);
    if (!tex) {
      tex = canvasTexture(() => paintDoor(kind));
      doorTex.set(kind, tex);
      textures.push(tex);
    }
    return tex;
  };
  /** A box (in the parent's space) with a door texture. */
  const texBox = (parent: pc.Entity, kind: string, m: pc.Mat4): pc.Entity => {
    const e = add(meshEntity(mesh(make(box(), undefined, m)), doorMat), parent);
    e.render!.meshInstances[0].setParameter('uTex', texFor(kind));
    return e;
  };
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
        wid = alongX ? w : dd,
        th = 0.14;
      const pivot = add(new pc.Entity('leaf'), root);
      pivot.setPosition(d.x0 * T + (alongX ? w / 2 : 0), base, d.z0 * T + (alongX ? 0 : dd / 2));
      texBox(pivot, 'bridge', trs(0, th / 2 + 0.03, len / 2, 0, 0, 0, wid, th, len));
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
      texBox(root, 'boom', trs(px, base + armY / 2 + 0.1, pz, 0, 0, 0, 0.36, armY + 0.2, 0.36));
      const pivot = add(new pc.Entity('arm'), root);
      pivot.setPosition(px, base + armY, pz);
      const len = L / 2 - off - 0.05;
      texBox(pivot, 'boomArm', trs(0, 0, len / 2 + 0.18, 0, 0, 0, 0.16, 0.16, len));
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
      const sx = w >= dd ? w : 0.4,
        sz = w >= dd ? 0.4 : dd;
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
          fold: 0,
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
      const tex = texFor(d.kind);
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
      const short = dhh < CEIL_H - dh - 0.001;
      // (The box hangs from the entity so that a full-height door's centre is the entity: it spans 0 .. dhh over the floor when shut.)
      const e = add(
        meshEntity(
          mesh(
            make(
              box(),
              undefined,
              new pc.Mat4().setTRS(
                new pc.Vec3(0, (dhh - CEIL_H) / 2, 0),
                pc.Quat.IDENTITY,
                new pc.Vec3(sx, dhh, sz),
              ),
            ),
          ),
          doorMat,
        ),
      );
      e.render!.meshInstances[0].setParameter('uTex', tex);
      const x = ((d.x0 + d.x1 + 1) / 2) * T,
        z = ((d.z0 + d.z1 + 1) / 2) * T;
      // A flat map's door slides away whole: a shutter up into the wall above, the others down into the
      // ground. With storeys that would poke into the room above or below, so there it rolls up (or
      // folds down) in place: `fold` squashes it against the ceiling (1) or the floor (-1).
      let fold = 0;
      if (S.levels > 1) {
        const up = d.kind === 'shutter',
          k = up ? lv + 1 : lv - 1;
        let clear = k >= 0 && k < S.levels;
        for (let cz = d.z0; cz <= d.z1 && clear; cz++) {
          for (let cx = d.x0; cx <= d.x1 && clear; cx++) {
            if (!S.wall[k * WH + cz * W + cx]) {
              clear = false;
              break;
            }
            // For upward shutters on multi-storey maps, require ALL 4 neighbors above to also be solid wall mass
            // so the rising shutter NEVER bleeds onto an upper room face (e.g. Signal Box 2F) or exterior facade!
            if (up) {
              for (const [ox, oz] of [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
              ]) {
                const nx = cx + ox,
                  nz = cz + oz;
                if (nx < 0 || nz < 0 || nx >= W || nz >= H || !S.wall[k * WH + nz * W + nx]) {
                  clear = false;
                  break;
                }
              }
            }
          }
        }
        if (!clear && !(k < 0)) fold = up ? 1 : -1;
      }
      // A shutter in a low wall has nothing above it to slide into: it rolls up under its own top, on any map.
      if (short && d.kind === 'shutter') fold = 1;
      const v = {
        d,
        e,
        x,
        z,
        base,
        fold,
        h: dhh,
        y: CEIL_H / 2,
        open: false,
        hinges: [] as Hinge[],
        p: 0,
        secs: 0,
      };
      e.setPosition(x, base + v.y, z);
      return v;
    });
  // What stands in a 'boss' door's cells while it is shut (the Snorer's, docs/ch5-contract.md): the load off his lorry.
  // Mattresses on edge and in stacks right across the road, cream ticking with lavender and sky-blue stripes, pillows
  // jammed on top, to the height a door would be (the door stops shots and sight, so the heap must too). When he is done
  // for and the door opens, the heap goes down flat into the road in a cloud of feathers' worth of dust.
  const bossPiles = def.doors
    .filter((d) => d.kind === 'boss')
    .map((d) => {
      const b = new Batch(),
        lv = d.lv ?? 0,
        base = lv * STOREY;
      const alongX = d.x1 - d.x0 >= d.z1 - d.z0,
        len = (alongX ? d.x1 - d.x0 + 1 : d.z1 - d.z0 + 1) * T,
        deep = (alongX ? d.z1 - d.z0 + 1 : d.x1 - d.x0 + 1) * T;
      const cx = ((d.x0 + d.x1 + 1) / 2) * T,
        cz = ((d.z0 + d.z1 + 1) / 2) * T,
        top = CEIL_H - 0.25;
      const TICK = 0xfff3d6,
        STRIPES = [0xb9a6ee, 0x8fd0ff, 0xffc94a];
      /** A mattress: `l` long (along the doorway), `t` thick, `w` wide, lying flat at height y or stood on edge, turned `yaw` about its middle. */
      const mat = (
        u: number,
        y: number,
        v: number,
        l: number,
        t: number,
        w: number,
        yaw: number,
        edge: boolean,
        k: number,
      ): void => {
        const m = trs(
          alongX ? u : v,
          y,
          alongX ? v : u,
          edge ? Math.PI / 2 - 0.12 : 0,
          (alongX ? 0 : Math.PI / 2) + yaw,
          0,
        );
        b.add(cube, TICK, m.clone().mul(trs(0, 0, 0, 0, 0, 0, l, t, w)), 'box', 0.035);
        const c = STRIPES[k % STRIPES.length];
        for (let i = 0; i < 5; i++)
          b.add(
            cube,
            c,
            m
              .clone()
              .mul(trs(-l / 2 + ((i + 0.5) * l) / 5, 0, 0, 0, 0, 0, 0.07, t + 0.012, w + 0.012)),
            'none',
          );
      };
      const n = Math.max(1, Math.round(len / 2.1)),
        slot = len / n,
        w = Math.min(1.5, Math.max(0.9, deep - 0.3));
      for (let i = 0; i < n; i++) {
        const u = -len / 2 + (i + 0.5) * slot,
          r = hash2(d.id * 31 + i, 7),
          r2 = hash2(d.id * 17 + i, 11);
        if (i % 3 === 1) {
          // Two stood on edge, leaning on each other.
          mat(u, top / 2, -0.16, slot - 0.12, 0.3, top - 0.1, (r - 0.5) * 0.12, true, i);
          mat(
            u + 0.05,
            top / 2 - 0.05,
            0.2,
            slot - 0.2,
            0.3,
            top - 0.2,
            (r2 - 0.5) * 0.12,
            true,
            i + 1,
          );
        } else {
          // A stack, each one skewed a little on the one below, a pillow or two on top.
          const layers = Math.max(3, Math.floor(top / 0.34));
          for (let j = 0; j < layers; j++)
            mat(
              u + (hash2(i, j + d.id) - 0.5) * 0.14,
              0.17 + j * 0.34,
              (hash2(j, i + 3) - 0.5) * 0.16,
              slot - 0.1,
              0.3,
              w,
              (hash2(i * 7, j * 3) - 0.5) * 0.16,
              false,
              i + j,
            );
        }
      }
      const e = add(b.build(undefined, false, meshes));
      e.setPosition(cx, base, cz);
      return { d, e, base, open: false, p: 0 };
    });
  // The Forty Winks sign's tubes (proplooks.ts drawMoonSign): dead grey glass until the chapter's power is back, which
  // is when the door labelled ROAD BLOCKER opens; then the lit set, unshaded. With no such door they stay dead.
  const moonDoor = def.doors.find((d) => d.label === 'ROAD BLOCKER'),
    moonOff = moonTubes.length
      ? add(meshEntity(mesh(merge(moonTubes.flatMap((t) => t.off))), toonMat))
      : null,
    moonOn = moonTubes.length
      ? add(
          meshEntity(
            mesh(merge(moonTubes.flatMap((t) => t.on))),
            mat(drawAs(DRAW.GLOW, makeUnlit({ fog: true }))),
          ),
        )
      : null;
  if (moonOn) moonOn.enabled = false;
  // A barricade door with a `look` (Door.look, docs/ch5-contract.md) is a vehicle standing across the way, not a slab: a
  // tanker and its cab, a shipping container, a flatbed lorry with its load. When the door opens it rolls aside along
  // the doorway's long axis, toward whichever end has a wall or a rail beyond it; the container goes straight up (a crane has it).
  const rollers = def.doors
    .filter((d) => d.kind !== 'side' && d.kind !== 'boss' && !!d.look)
    .map((d) => {
      const b = new Batch(),
        lv = d.lv ?? 0,
        base = lv * STOREY,
        alongX = d.x1 - d.x0 >= d.z1 - d.z0;
      const len = (alongX ? d.x1 - d.x0 + 1 : d.z1 - d.z0 + 1) * T,
        deep = Math.min(2.5, (alongX ? d.z1 - d.z0 + 1 : d.x1 - d.x0 + 1) * T - 0.2),
        hl = len / 2 - 0.1;
      const bx = (
        c: number,
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        dd: number,
        t = 0.04,
      ) => b.add(cube, c, trs(x, y, z, 0, 0, 0, w, h, dd), t > 0 ? 'box' : 'none', t);
      const wheels = (xs: number[]) => {
        for (const x of xs)
          for (const sz of [-1, 1])
            b.add(
              cyl,
              0x2b2540,
              trs(x, 0.5, sz * (deep / 2 - 0.2), Math.PI / 2, 0, 0, 0.5, 0.34, 0.5),
              'smooth',
              0.035,
            );
      };
      const cabAt = (c: number): void => {
        bx(c, -hl + 1.0, 1.6, 0, 2.0, 1.9, deep);
        bx(0x4f7fa8, -hl + 0.02, 2.0, 0, 0.06, 0.7, deep - 0.3, 0);
        bx(0xc9cfe0, -hl + 0.02, 0.8, 0, 0.2, 0.3, deep + 0.06, 0.03);
        for (const sz of [-1, 1])
          bx(0x4f7fa8, -hl + 1.0, 2.0, sz * (deep / 2 + 0.005), 1.0, 0.6, 0.02, 0);
      };
      // A 'container' is craned aside on ch5a (the roadworks crane has it) and is a goods wagon on rails everywhere else
      // (ch5b's level crossing): the same box on a wagon frame with two bogies, which rolls clear along the track.
      const craned = d.look === 'container' && def.id === 'ch5a';
      if (d.look === 'container') {
        if (!craned) {
          bx(0x54506e, 0, 0.75, 0, len - 0.1, 0.25, deep - 0.3, 0.03);
          wheels([-hl + 0.9, -hl + 1.9, hl - 1.9, hl - 0.9]);
          for (const sx of [-1, 1]) bx(0x2b2540, sx * (hl + 0.05), 0.85, 0, 0.3, 0.2, 0.3, 0.02);
        }
        bx(0x3f7fd0, 0, 1.4, 0, len - 0.2, 2.6, deep);
        for (let i = 0, n = Math.round((len - 0.4) / 0.4); i < n; i++)
          for (const sz of [-1, 1])
            bx(0x2f5fa8, -hl + 0.3 + i * 0.4, 1.4, sz * (deep / 2 + 0.01), 0.12, 2.4, 0.03, 0);
        bx(0xfff3d6, 0, 2.0, deep / 2 + 0.03, Math.min(2.4, len * 0.4), 0.5, 0.02, 0);
        bx(0xfff3d6, 0, 2.0, -deep / 2 - 0.03, Math.min(2.4, len * 0.4), 0.5, 0.02, 0);
        for (const sx of [-1, 1]) {
          bx(0x2f5fa8, sx * hl, 1.4, 0, 0.06, 2.4, 0.08, 0);
          bx(0xc9cfe0, sx * (hl + 0.01), 1.4, 0.3, 0.04, 2.0, 0.05, 0);
          bx(0xc9cfe0, sx * (hl + 0.01), 1.4, -0.3, 0.04, 2.0, 0.05, 0);
        }
      } else if (d.look === 'tanker') {
        // The tanker's tractor unit only (its tank is a prop of the map's, and stays): cab, sleeper box, fifth-wheel frame, twin stacks.
        cabAt(0xe8413c);
        bx(0xe8413c, -hl + 2.6, 1.75, 0, Math.max(0.6, Math.min(1.4, len - 3)), 2.2, deep - 0.1);
        bx(0x54506e, 0.9, 0.85, 0, len - 2.4, 0.3, deep - 0.5, 0.03);
        bx(0xfff3d6, -hl + 1.0, 1.15, deep / 2 + 0.012, 1.5, 0.3, 0.02, 0);
        bx(0xfff3d6, -hl + 1.0, 1.15, -deep / 2 - 0.012, 1.5, 0.3, 0.02, 0);
        for (const sz of [-1, 1])
          bx(0xc9cfe0, -hl + 2.05, 2.3, sz * (deep / 2 - 0.12), 0.14, 2.4, 0.14, 0.02);
        wheels([-hl + 1.0, hl - 1.6, hl - 0.6]);
      } else if (d.look === 'float') {
        // Snoozle Parade Float barricade: pastel-pink/gold chassis, scalloped bunting, teal cab with headlamps &
        // roof loudspeaker rack, side starter box, star arch & giant sheep mascot.
        bx(0x2b2540, 0, 0.34, 0, len - 0.5, 0.24, deep - 0.45, 0.02);
        bx(0xffd6e3, 0, 0.82, 0, len - 0.15, 0.85, deep - 0.08);
        bx(0xfff3b0, 0, 1.28, 0, len, 0.12, deep);
        bx(0xffd43b, 0, 0.46, 0, len - 0.12, 0.08, deep - 0.04, 0);
        // Scalloped rose bunting along both flanks
        for (const sz of [-1, 1]) {
          const n = Math.max(4, Math.floor(len / 1.0));
          for (let i = 0; i < n; i++) {
            const xk = -hl + ((i + 0.5) / n) * (len - 0.2);
            bx(0xf08fb2, xk, 0.82, sz * (deep / 2 - 0.01), (len / n) * 0.68, 0.38, 0.06, 0);
            b.add(
              ball,
              0xf08fb2,
              trs(xk, 0.62, sz * (deep / 2 + 0.01), 0, 0, 0, (len / n) * 0.32, 0.16, 0.05),
              'none',
            );
          }
        }
        // Forward teal driver cab (-X nose leads the way it rolls) + windscreen + twin warm headlamps
        const cabX = -hl + 0.9;
        bx(0x2bb3c2, cabX, 1.72, 0, 1.6, 0.86, deep * 0.74);
        bx(0xfff3b0, cabX, 2.18, 0, 1.68, 0.08, deep * 0.78, 0.02);
        bx(0x1a1226, -hl + 0.08, 1.78, 0, 0.05, 0.46, deep * 0.58, 0);
        bx(0x7ec8e3, -hl + 0.06, 1.9, 0, 0.02, 0.16, deep * 0.52, 0);
        for (const sz of [-1, 1]) {
          bx(0xfff3a8, -hl - 0.01, 0.92, sz * (deep * 0.32), 0.08, 0.22, 0.26, 0);
          bx(0x1a1226, cabX, 1.78, sz * (deep * 0.375), 0.9, 0.4, 0.03, 0);
        }
        // Roof loudspeaker rack: steel crossbar + twin angled megaphone horns broadcasting parade jingle
        bx(0x3a3554, cabX, 2.28, 0, 0.14, 0.16, deep * 0.62, 0.015);
        for (const sz of [-1, 1]) {
          b.add(
            cone,
            0xfff3b0,
            trs(cabX - 0.12, 2.48, sz * (deep * 0.22), 0, 0, Math.PI / 2, 0.22, 0.46, 0.22),
            'smooth',
            0.02,
          );
          b.add(
            cyl,
            0x2b2540,
            trs(cabX - 0.34, 2.48, sz * (deep * 0.22), 0, 0, Math.PI / 2, 0.18, 0.04, 0.18),
            'none',
          );
        }
        // Rear/flank starter control box (+X tail end facing alley ignition alcove)
        bx(0x54506e, hl - 0.35, 1.48, 0, 0.5, 0.56, deep * 0.46, 0.02);
        bx(0xffd43b, hl - 0.08, 1.32, 0, 0.04, 0.1, deep * 0.38, 0);
        bx(0x4fd4f0, hl - 0.08, 1.56, 0, 0.04, 0.16, deep * 0.24, 0);
        // Star arch & gold star finials atop the float deck
        for (const sz of [-1, 1]) {
          bx(0xf08fb2, -0.1, 1.98, sz * (deep * 0.36), 0.14, 1.32, 0.14);
          b.add(
            ball,
            0xffd43b,
            trs(-0.1, 2.74, sz * (deep * 0.36), 0, 0, 0, 0.15, 0.15, 0.15),
            'smooth',
            0.015,
          );
        }
        bx(0xfff3b0, -0.1, 2.66, 0, 0.18, 0.16, deep * 0.82);
        // Giant reclining Snoozle sheep mascot sculpture on the rear deck (+X)
        b.add(ball, 0xf4f0ff, trs(0.85, 1.84, 0, 0, 0, 0, 0.82, 0.58, 0.72), 'smooth', 0.03);
        b.add(ball, 0xf4f0ff, trs(1.35, 1.88, -0.32, 0, 0, 0, 0.44, 0.4, 0.42), 'smooth', 0.025);
        b.add(ball, 0xf4f0ff, trs(1.35, 1.88, 0.32, 0, 0, 0, 0.44, 0.4, 0.42), 'smooth', 0.025);
        b.add(ball, 0xcdb8ff, trs(0.35, 2.38, 0, 0, 0, 0, 0.38, 0.36, 0.38), 'smooth', 0.025);
        b.add(ball, 0xf4f0ff, trs(0.5, 2.58, 0, 0, 0, 0, 0.4, 0.24, 0.38), 'smooth', 0.025);
        for (const sz of [-1, 1]) {
          b.add(
            ball,
            0xf7b2d9,
            trs(0.35, 2.38, sz * 0.44, 0, 0, 0, 0.12, 0.08, 0.22),
            'smooth',
            0.02,
          );
          b.add(ball, 0x8f61bd, trs(0.0, 2.42, sz * 0.14, 0, 0, 0, 0.04, 0.04, 0.09), 'none');
        }
        wheels([-hl + 1.1, hl - 1.1]);
      } else {
        cabAt(0x3fa56b);
        bx(0x8a5a3c, 1.05, 1.05, 0, len - 2.5, 0.22, deep, 0.03);
        bx(0x54506e, 1.05, 0.8, 0, len - 2.8, 0.2, deep - 0.6, 0);
        // The load: a stack of pipes under two straps, a crate.
        for (let i = 0; i < 3; i++)
          b.add(
            cyl,
            0xc9cfe0,
            trs(
              0.6,
              1.45 + (i === 2 ? 0.5 : 0),
              (i === 2 ? 0 : i - 0.5) * 0.62,
              0,
              0,
              Math.PI / 2,
              0.3,
              Math.max(1, len - 4.2),
              0.3,
            ),
            'smooth',
            0.03,
          );
        bx(0xffd43b, 0.2, 1.75, 0, 0.08, 1.2, deep * 0.62, 0);
        bx(0xb07f52, hl - 0.7, 1.6, 0, 1.0, 0.9, 1.1);
        wheels([-hl + 1.0, hl - 2.0, hl - 0.9]);
      }
      const e = add(b.build(undefined, false, meshes));
      const x = ((d.x0 + d.x1 + 1) / 2) * T,
        z = ((d.z0 + d.z1 + 1) / 2) * T;
      e.setPosition(x, base, z);
      e.setEulerAngles(0, alongX ? 0 : -90, 0);
      // Where it goes: one door length along the long axis, toward the end that has the map's landing props beyond it (low
      // solid props laid there for it to come to rest on); failing that, toward the end with a wall beyond; failing that, +.
      // A landing spot is LOW props only (barriers, pallets, a crate or a barrel): a parked wagon, a van or a tank beyond the
      // door's end is something to keep clear of, never something to come to rest in.
      const LOW = new Set(['barrier', 'pallet', 'crate', 'barrel']);
      const propAt = (cx: number, cz: number): boolean =>
        cx >= 0 &&
        cz >= 0 &&
        cx < W &&
        cz < H &&
        !!def.propCell[lv * WH + cz * W + cx] &&
        def.props.some(
          (q) =>
            (q.lv ?? 0) === lv &&
            LOW.has(q.type) &&
            cx >= q.x &&
            cx < q.x + q.w &&
            cz >= q.z &&
            cz < q.z + q.d,
        );
      const tallAt = (cx: number, cz: number): boolean =>
        cx >= 0 &&
        cz >= 0 &&
        cx < W &&
        cz < H &&
        !!def.propCell[lv * WH + cz * W + cx] &&
        !propAt(cx, cz);
      const lo: [number, number] = alongX ? [d.x0 - 1, d.z0] : [d.x0, d.z0 - 1],
        hi: [number, number] = alongX ? [d.x1 + 1, d.z0] : [d.x0, d.z1 + 1];
      const pl = propAt(lo[0], lo[1]),
        ph = propAt(hi[0], hi[1]);
      // (Neither end marked: away from an end that has something tall standing just past it, then toward a wall, then +.)
      const sgn =
        pl !== ph
          ? pl
            ? -1
            : 1
          : tallAt(hi[0], hi[1]) && !tallAt(lo[0], lo[1])
            ? -1
            : tallAt(lo[0], lo[1]) && !tallAt(hi[0], hi[1])
              ? 1
              : isWall(lo[0], lo[1], lv) && !isWall(hi[0], hi[1], lv)
                ? -1
                : 1;
      // The cab's nose leads the way it rolls (the model's nose is at -X of its own frame).
      if (d.look !== 'container') e.setEulerAngles(0, (alongX ? 0 : -90) + (sgn > 0 ? 180 : 0), 0);
      return {
        d,
        e,
        x,
        z,
        base,
        open: false,
        p: 0,
        dx: alongX ? sgn * len : 0,
        dz: alongX ? 0 : sgn * len,
        dy: craned ? 3.2 : 0,
      };
    });
  const placeRoller = (v: (typeof rollers)[number]): void => {
    // A slow start and a soft stop; on its wheels it rocks a little as it goes.
    const k = v.p * v.p * (3 - 2 * v.p);
    // (The container is lifted, carried and set down: `dy` is the top of its arc.)
    v.e.setPosition(
      v.x + v.dx * k,
      v.base +
        v.dy * Math.sin(Math.PI * v.p) ** 0.6 * (v.dy ? 1 : 0) +
        (v.dy ? 0 : Math.abs(Math.sin(v.p * 40)) * 0.012 * (v.p > 0 && v.p < 1 ? 1 : 0)),
      v.z + v.dz * k,
    );
  };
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
    if (!v.fold) {
      v.e.setPosition(v.x, v.base + v.y, v.z);
      return;
    }
    // How far it has travelled, as the fraction of itself that has rolled away.
    const k = Math.max(0.05, 1 - Math.abs(v.y - CEIL_H / 2) / (CEIL_H - 0.3));
    v.e.setLocalScale(1, k, 1);
    // (Rolled up, its top stays where it was shut, `h` over the floor; folded down, its foot stays on the floor.)
    v.e.setPosition(
      v.x,
      v.base + (v.fold > 0 ? v.h - k * (v.h - CEIL_H / 2) : (CEIL_H * k) / 2),
      v.z,
    );
  };

  // ---------------------------------------------------------------- pickups
  const RING: Record<string, number> = {
    medkit: 0xff6b8a,
    plaster: 0x63e6be,
    vitamins: 0x63e6be,
    cocoa: 0x63e6be,
    espresso: 0x63e6be,
    ammo: 0xa9e34b,
    item: 0xffd43b,
    armor: 0x74c0fc,
    firebomb: 0xff7a3a,
    rattle: 0xff7a3a,
    duck: 0xff7a3a,
  };
  /** Ground ring colour: fixed for supplies, by tier for weapons (blue = basic, orange-gold = tier 2). */
  const ringColor = (kind: string): number =>
    RING[kind] ?? ((WEAPONS.find((w) => w.id === kind)?.tier ?? 1) >= 2 ? 0xffa53a : 0x74c0fc);
  const arrowMesh = mesh(
    make(cylinder(4, 0, 1), undefined, trs(0, 0, 0, Math.PI, 0, 0, 0.28, 0.5, 0.28)),
  );
  const objMat = mat(drawAs(DRAW.MARK, makeUnlit({ color: 0xffd43b, fog: false })));
  // Pickup models (pickups.ts) are one mesh each, shared by every pickup of that kind.
  const floatCache = new Map<string, pc.Mesh>();
  const floatMesh = (key: string): pc.Mesh => {
    let m = floatCache.get(key);
    if (!m) {
      m = mesh(pickupGeo(key));
      floatCache.set(key, m);
    }
    return m;
  };
  // Floor rings and pedestals never move, so every one on the map shares two meshes (one draw each),
  // rebuilt whenever a pickup appears or is taken (see `rebuildBases`).
  // Low weathered field-supply footlocker tray (replaces bare dark charcoal debug cube under pickups!)
  const ringGeo = ring(0.42, 0.56, 24);
  const pedGeo = inkGeo([
      [0.56, 0.16, 0.42, 0x5c664e, 0, 0.08, 0],
      [0.58, 0.04, 0.44, 0x3b4234, 0, 0.17, 0],
      [0.06, 0.17, 0.45, 0x2c2b3c, -0.22, 0.09, 0],
      [0.06, 0.17, 0.45, 0x2c2b3c, 0.22, 0.09, 0],
      [0.12, 0.06, 0.04, 0xd4a846, 0, 0.14, 0.22],
    ]),
    notePedGeo = inkGeo([
      [0.52, 0.28, 0.44, 0x7c5d42, 0, 0.14, 0],
      [0.56, 0.05, 0.48, 0x5c422c, 0, 0.29, 0],
    ]);
  const ringsEnt = add(
    meshEntity(mesh(make(ringGeo)), mat(makeUnlit({ alpha: 0.85, blend: 'normal' }))),
  );
  const pedsEnt = add(meshEntity(mesh(pedGeo), toonMat));
  let basesDirty = true;

  function buildPickup(p: Pickup): PickupView {
    const group = new pc.Entity('pickup');
    group.setPosition(p.x, p.y ?? 0, p.z);
    const float = new pc.Entity('float');
    float.setLocalPosition(0, 0.62, 0);
    switch (p.kind) {
      case 'medkit':
      case 'ammo':
      case 'armor':
      case 'plaster':
      case 'vitamins':
      case 'cocoa':
      case 'espresso':
        float.addChild(meshEntity(floatMesh(p.kind), toonMat));
        break;
      case 'obj':
        float.addChild(meshEntity(arrowMesh, objMat));
        break;
      case 'item':
        float.addChild(meshEntity(floatMesh(p.look ?? 'part'), toonMat));
        break;
      default: {
        const gun = worldGun(p.kind);
        gun.setLocalScale(1.9, 1.9, 1.9);
        gun.setLocalEulerAngles(0, 90, 0);
        float.addChild(gun);
      }
    }
    group.addChild(float);
    add(group);
    const shown = p.kind !== 'obj' && p.kind !== 'item';
    group.enabled = shown;
    return { def: p, group, float, taken: false, shown };
  }
  const pickups = def.pickups.map(buildPickup);

  const noteMat = mat(drawAs(DRAW.MARK, makeUnlit({ color: 0xfff6e0 })));
  const paperMesh = mesh(make(box(), undefined, trs(0, 0, 0, 0, 0, 0, 0.42, 0.02, 0.55)));
  const noteMeshes = new Map<string, pc.Mesh>();
  const noteMesh = (key: string): pc.Mesh => {
    let m = noteMeshes.get(key);
    if (!m) {
      m = mesh(key === 'mask' ? maskNoteGeo() : noteGeo(key)!);
      noteMeshes.set(key, m);
    }
    return m;
  };
  const notes: NoteView[] = def.notes.map((n) => {
    const group = new pc.Entity('note');
    group.setPosition(n.x, n.y ?? 0, n.z);
    const model = n.look ? noteModel(n.look, n.title) : '';
    if (model && (model === 'mask' || noteGeo(model))) {
      // A look (pickups.ts noteGeo; proplooks.ts for the eye mask on its post): one lit mesh per model, shared by every
      // note of that look.
      const e = meshEntity(noteMesh(model), toonMat);
      e.setLocalEulerAngles(0, hash2(n.id, 3) * 360, 0);
      group.addChild(e);
    } else {
      const paper = meshEntity(paperMesh, noteMat);
      paper.setLocalPosition(0, 0.62, 0);
      paper.setLocalEulerAngles(-25, hash2(n.id, 3) * 360, 0);
      group.addChild(paper);
    }
    add(group);
    return { def: n, group, read: false };
  });

  function rebuildBases(): void {
    basesDirty = false;
    const rings: Geo[] = [],
      peds: Geo[] = [];
    for (const p of pickups) {
      if (!p.shown || p.taken || p.def.kind === 'obj') continue;
      const py = p.def.y ?? 0;
      rings.push(make(ringGeo, ringColor(p.def.kind), trs(p.def.x, py + 0.04, p.def.z)));
      if (p.def.kind !== 'item') peds.push(make(pedGeo, undefined, trs(p.def.x, py, p.def.z)));
    }
    for (const n of def.notes) {
      const ny = n.y ?? 0;
      rings.push(make(ringGeo, 0xfff6e0, trs(n.x, ny + 0.04, n.z)));
      // (A flyer's board and a whiteboard stand on the floor themselves.)
      if (!(n.look && (n.look === 'mask' || noteStands(noteModel(n.look, n.title)))))
        peds.push(make(notePedGeo, undefined, trs(n.x, ny, n.z)));
    }
    for (const [e, list] of [
      [ringsEnt, rings],
      [pedsEnt, peds],
    ] as const) {
      e.enabled = list.length > 0;
      if (!list.length) continue;
      // Unpinned: the mesh instance owns it. Swapping the mesh only drops the old one's reference,
      // so free it here (the first, pinned mesh stays for dispose()), and reset the cached bounds:
      // a fresh mesh has the same bounds version as the one it replaced, so they wouldn't recompute.
      const mi = e.render!.meshInstances[0],
        old = mi.mesh;
      mi.mesh = toMesh(device, merge(list), false);
      mi.setCustomAabb(null);
      if (old && old.refCount < 1) old.destroy();
    }
  }

  // Beacon light that blinks over the active objective machine.
  const beacon = add(
    meshEntity(mesh(make(ball)), mat(drawAs(DRAW.MARK, makeUnlit({ fog: false })))),
  );
  beacon.setLocalScale(0.16, 0.16, 0.16);
  beacon.enabled = false;
  let activeObj = -1;
  let shownStep = -1;

  const atmo = buildAtmosphere(ctx, glowSpots, { fog: fogSources, blinks }); // light map, sky, skyline, glows, weather

  const world: World = {
    L,
    dressing,
    pickups,
    notes,
    culled: cull.stats,
    cull,
    setDoors(mask, instant) {
      if (moonOn && moonOff && moonDoor) {
        moonOn.enabled = !!(mask & (1 << moonDoor.id));
        moonOff.enabled = !moonOn.enabled;
      }
      for (const d of def.doors)
        if (d.kind === 'side') sideDoors.set(d.id, !!(mask & (1 << d.id)), instant);
      for (const v of rollers) {
        v.open = !!(mask & (1 << v.d.id));
        if (instant) {
          v.p = v.open ? 1 : 0;
          placeRoller(v);
        }
      }
      for (const v of bossPiles) {
        v.open = !!(mask & (1 << v.d.id));
        if (instant) {
          v.p = v.open ? 1 : 0;
          v.e.enabled = !v.open;
          v.e.setLocalScale(1, 1, 1);
          v.e.setPosition(v.e.getPosition().x, v.base, v.e.getPosition().z);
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
    setTaken(id, taken) {
      const p = pickups[id];
      if (p) {
        if (p.taken !== taken) basesDirty = true;
        p.taken = taken;
        p.group.enabled = p.shown && !taken;
      }
    },
    get step() {
      return shownStep;
    },
    setStep(step) {
      shownStep = step;
      const s = def.steps[step];
      activeObj = s?.kind === 'use' && s.target !== undefined ? s.target : -1;
      for (const p of pickups) {
        // Items show in a collect or carry step, or in a holdout that waits on them (Step.gates items or carry).
        if (p.def.kind === 'item')
          p.shown =
            (s?.kind === 'collect' ||
              s?.kind === 'carry' ||
              !!s?.gates?.some((g) => g.items !== undefined || g.carry !== undefined)) &&
            s?.group === p.def.group;
        // A split step shows both of its switches (Step.pair); the beacon stays on a `use` step's one machine.
        else if (p.def.kind === 'obj')
          p.shown = p.def.id === activeObj || (s?.kind === 'split' && !!s.pair?.includes(p.def.id));
        p.group.enabled = p.shown && !p.taken;
      }
      basesDirty = true;
      const o = pickups[activeObj];
      beacon.enabled = !!o;
      if (o) beacon.setPosition(o.def.x, (o.def.y ?? 0) + 2.2, o.def.z);
    },
    setNoteRead(id) {
      const n = notes[id];
      if (n) n.read = true;
    },
    update(t, dt, camX, camY, camZ) {
      if (basesDirty) rebuildBases();
      sideDoors.update(dt);
      for (const v of rollers) {
        const goal = v.open ? 1 : 0;
        if (v.p !== goal) {
          v.p = goal > v.p ? Math.min(1, v.p + dt / 3.2) : Math.max(0, v.p - dt / 1.2);
          placeRoller(v);
        }
      }
      for (const v of bossPiles) {
        const goal = v.open ? 1 : 0;
        if (v.p === goal) continue;
        // Down flat into the road in under a second (and back up as fast if a restart shuts the door again).
        v.p = goal > v.p ? Math.min(1, v.p + dt * 1.4) : Math.max(0, v.p - dt * 3);
        const k = 1 - v.p * v.p;
        v.e.enabled = v.p < 1;
        v.e.setLocalScale(1 + v.p * 0.15, Math.max(0.02, k), 1 + v.p * 0.15);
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
      // Pickups are many small draw calls each: skip the ones the fog has already swallowed.
      const far = theme.fogFar + 12;
      for (const p of pickups) {
        p.group.enabled =
          p.shown &&
          !p.taken &&
          (p.def.kind === 'obj' ||
            (Math.abs(p.def.x - camX) < far && Math.abs(p.def.z - camZ) < far));
        if (!p.group.enabled) continue;
        p.float.setLocalEulerAngles(0, (t * 92 + p.def.id * 57) % 360, 0);
        p.float.setLocalPosition(
          0,
          (p.def.kind === 'obj' ? 2.9 : 0.78) + Math.sin(t * 2.4 + p.def.id) * 0.07,
          0,
        );
      }
      if (beacon.enabled) {
        const used = pickups[activeObj]?.taken;
        const blink = used ? Math.sin(t * 18) > 0 : Math.sin(t * 3) > 0.6;
        setTint(beacon, used ? (blink ? 0x7dff8a : 0x1f6a34) : blink ? 0xff4d5e : 0x6a1f2a);
      }
      for (const n of notes)
        n.group.enabled = Math.abs(n.def.x - camX) < far && Math.abs(n.def.z - camZ) < far;
      cull.update(camX, camY, camZ);
      ground.update(camX, camY, camZ);
      atmo.update(t, dt, camX, camY, camZ);
    },
    dispose() {
      atmo.dispose();
      sideDoors.dispose();
      ground.dispose();
      cull.dispose();
      root.destroy();
      for (const t of textures) freeTexture(t);
      for (const m of meshes) m.destroy();
      for (const m of materials) m.destroy();
    },
  };
  return world;
}
