// Internal tool: the level viewer. Fly through any chapter as the game's own renderer draws it (buildWorld, the
// set pieces, mounted guns, traps, chapter 5's vehicles), with no server, no director and no zombies: to check a
// map after changing it without playing it. The frame loop mirrors main.ts's lobby backdrop.
// Dev server: http://localhost:3000/tools/level.html (?ch&step&x&y&z&yaw&pitch keep the view; angles in degrees).
// Scripts and agents: `window.__level` (bottom of this file). README.md "Level viewer" lists the controls.
import * as pc from 'playcanvas';
import { installLens } from '../src/realism/lens';
import { CHAPTERS, chapterNo, getLevel } from '../../shared/chapters';
import {
  ALL_OPEN,
  BEVEL,
  F,
  Level,
  LevelBuilder,
  PROP_SIZE,
  WALL,
  cellOf,
  vehicleAt,
  type PropLook,
  type PropType,
} from '../../shared/level';
import { PREFABS, rotatedSize, stampPrefab, type Rot90 } from '../../shared/prefabs';
import { MapLayout } from '../../shared/layout';
import { buildDualGridDemoChapter } from '../../shared/dual-grid';
import { ROOM_KITS } from '../../shared/rooms';
import { BLUEPRINTS } from '../src/blueprints';
import { DRESSING_KITS } from '../src/dressing/index';
import { PLAYER, STOREY, TILE } from '../../shared/constants';
import { TESTROOM_CH, isTestRoom } from '../../shared/testroom';
import { app, setTorch, prewarmShaders } from '../src/gfx';
import { quatYXZ } from '../src/geo';
import { buildWorld, type World } from '../src/world';
import { buildSetPieces } from '../src/setpieces';
import { buildMounts } from '../src/mounts';
import { previewRide } from './level-ride';
import { previewTrap } from './level-traps';
import { buildTraps } from '../src/traps';
import { Chibi, survivorLook } from '../src/chibi';
import { Ch5View } from '../src/ch5view';
import { FX } from '../src/fx';
import { Sfx } from '../src/audio';
import { t, lang, LANGS, setLang, translatePage, type Lang } from '../src/i18n';
import { FlyCam, typing, type Pose } from './level-cam';
import { Minimap, kindColor, stepStorey } from './level-map';
import { Marks } from './level-marks';
import { infoHtml, pickAt, pickRay, tl, type PickInfo } from './level-pick';
import { buildShots, type Shot } from './level-shots';
import { ReviewPins, type PinTag } from './level-review';

translatePage();

const params = new URLSearchParams(location.search);
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const DEG = Math.PI / 180;
const EYE = PLAYER.eye;
/** The cutaway cuts this far above the floor of the storey on show: under the ceiling and the slab above. */
const CUT_H = 3.55;

// -------------------------------------------------------------------- scene
// The game's camera (main.ts): 74° vertical, the horizontal angle held on screens wider than 16:9.
const canvas = $<HTMLCanvasElement>('game');
const camera = new pc.Entity('camera');
camera.addComponent('camera', {
  fov: 74,
  nearClip: 0.08,
  farClip: 600,
  clearColor: new pc.Color(0.1, 0.07, 0.15),
});
const FOV_V = 74,
  FOV_H_MAX = 2 * Math.atan(Math.tan((FOV_V * Math.PI) / 360) * (16 / 9));
function fitFov(): void {
  const aspect = (canvas.clientWidth || 16) / (canvas.clientHeight || 9);
  camera.camera!.fov =
    aspect > 16 / 9 ? (2 * Math.atan(Math.tan(FOV_H_MAX / 2) / aspect) * 180) / Math.PI : FOV_V;
}
fitFov();
window.addEventListener('resize', fitFov);
app.root.addChild(camera);
installLens(app, camera);

const fly = new FlyCam(canvas);
const map = new Minimap($<HTMLCanvasElement>('minimap'));
const marks = new Marks();
const fx = new FX();
// Never started (nothing here unlocks audio): the set pieces and traps ask for sounds, and get silence.
const sfx = new Sfx();

let ch = 0;
let L!: Level;
let world!: World;
let pieces!: ReturnType<typeof buildSetPieces>;
let mounts!: ReturnType<typeof buildMounts>;
let traps!: ReturnType<typeof buildTraps>;
let scaleChibi: Chibi | null = null;
const ch5 = new Ch5View({ fx, world: () => world, mates: new Map() });
let shots: Shot[] = [];
/** The quest step the map is shown at, and the shot last gone to (-1: none). */
let step = 0,
  shotAt = -1;
let picked: PickInfo | null = null;
/** Storey for the minimap and the cutaway: -1 follows the camera, else fixed. */
let storeyChoice = -1;
let time = 0;
let previewHandle: { id: number; position: number } | undefined;

// ------------------------------------------------------------------ toggles
/** A two-state button: the `on` class follows the value. */
function toggle(
  id: string,
  initial: boolean,
  apply: (on: boolean) => void,
): { get(): boolean; set(on: boolean): void; flip(): void } {
  const el = $<HTMLButtonElement>(id);
  let v = initial;
  const set = (on: boolean) => {
    v = on;
    el.classList.toggle('on', on);
    apply(on);
  };
  el.addEventListener('click', () => {
    set(!v);
    el.blur();
  });
  el.classList.toggle('on', v);
  return { get: () => v, set, flip: () => set(!v) };
}

type DoorMode = 'step' | 'open' | 'closed';
let doorMode: DoorMode = 'step';
const DOOR_MODES: DoorMode[] = ['step', 'open', 'closed'];
/** The door mask on show: as the doors stand when `step` begins (opened and closed by the steps before it), or all one way. */
const doorMask = (): number =>
  doorMode === 'open' ? ALL_OPEN : doorMode === 'closed' ? 0 : L.doorsAfter(step);
function setDoorMode(m: DoorMode, instant = false): void {
  doorMode = m;
  for (const b of $('doors').querySelectorAll<HTMLElement>('button'))
    b.classList.toggle('on', b.dataset.mode === m);
  if (world) world.setDoors(doorMask(), instant);
}
setDoorMode('step');
for (const b of $('doors').querySelectorAll<HTMLElement>('button'))
  b.addEventListener('click', () => {
    setDoorMode(b.dataset.mode as DoorMode);
    b.blur();
  });

const torch = toggle('t-torch', false, () => {});
const fog = toggle('t-fog', true, () => applyFog());
const cut = toggle('t-cut', false, () => {});
const pickups = toggle('t-pickups', true, () => applyPickups());
const showMarks = toggle('t-marks', true, () => applyMarks());
const culling = toggle('t-cull', true, () => {});
/** Left click picks under the cursor instead of taking the mouse. */
const clickPicks = toggle('t-pick', false, () => {});
/** Shots use their raised three-quarter pose. */
const highShots = toggle('t-high', false, () => {
  if (shotAt >= 0) gotoShot(shotAt, true);
});

function applyFog(): void {
  if (!world) return;
  const th = L.def.theme;
  // Off: pushed out past anything the camera can see (the far plane is 600 m).
  app.graphicsDevice.scope
    .resolve('uFogRange')
    .setValue(fog.get() ? [th.fogNear, th.fogFar] : [1e5, 2e5]);
}
function applyPickups(): void {
  if (!world) return;
  for (const p of world.pickups) world.setTaken(p.def.id, !pickups.get());
}
function applyMarks(): void {
  if (!world) return;
  const s = showMarks.get() ? L.def.steps[step] : null;
  marks.setStep(s ? L : null, s ?? null);
  marks.setTile(showMarks.get() && picked?.inBounds ? L : null, picked ? picked.node : -1);
}

/** The storey on the minimap and under the cutaway. */
const shownStorey = (): number =>
  storeyChoice >= 0 ? Math.min(storeyChoice, L.levels - 1) : L.storeyOf(fly.y - EYE);
/** Height the cutaway cuts at, or Infinity while it is off (or the camera is under it: then there is nothing to cut). */
function cutHeight(): number {
  if (!cut.get()) return Infinity;
  const y = shownStorey() * STOREY + CUT_H;
  return fly.y > y + 0.25 ? y : Infinity;
}
/**
 * The cutaway. The world is merged per storey and 32 m cell with no switch per storey, and its shaders have no
 * clip plane, so the cut is made by the camera alone: an oblique near plane (Lengyel) lying in the horizontal
 * plane at the cut height. Everything between the camera and that plane goes; what is under it is drawn as
 * usual. It needs the camera above the plane, and it costs depth precision far away.
 */
let cutY = Infinity;
camera.camera!.calculateProjection = (m: pc.Mat4) => {
  const c = camera.camera!;
  m.setPerspective(c.fov, c.aspectRatio, c.nearClip, c.farClip, c.horizontalFov);
  if (cutY === Infinity) return;
  // The plane "y <= cutY is kept" in camera space: the camera's world matrix, transposed, times (0, -1, 0, cutY).
  const w = camera.getWorldTransform().data,
    cx = -w[1],
    cy = -w[5],
    cz = -w[9],
    cw = cutY - w[13],
    d = m.data;
  const qx = (Math.sign(cx) + d[8]) / d[0],
    qy = (Math.sign(cy) + d[9]) / d[5],
    qw = (1 + d[10]) / d[14],
    s = 2 / (cx * qx + cy * qy - cz + cw * qw);
  d[2] = cx * s;
  d[6] = cy * s;
  d[10] = cz * s + 1;
  d[14] = cw * s;
};

// ----------------------------------------------------------------- chapters
const chapterSel = $<HTMLSelectElement>('chapter');
for (const c of CHAPTERS)
  chapterSel.add(new Option(`${chapterNo(c.index)} · ${t(c.title)}`, String(c.index)));
chapterSel.add(new Option(t('Testing Room'), String(TESTROOM_CH)));
chapterSel.addEventListener('change', () => {
  load(Number(chapterSel.value));
  chapterSel.blur();
});
const storeySel = $<HTMLSelectElement>('storey');
storeySel.addEventListener('change', () => {
  storeyChoice = Number(storeySel.value);
  storeySel.blur();
});

/** Build chapter `id` (dropping the one on show) at quest step `atStep`, the camera at its spawn, or at `pose` if given. */
function load(id: number, atStep = 0, pose?: Pose): void {
  ch = isTestRoom(id) || CHAPTERS[id] ? id : 0;
  chapterSel.value = String(ch);
  mountLevel(getLevel(ch), atStep, pose);
}

/** Mount any built `Level` (chapter, blueprint studio, or prefab studio) into the 3D viewer. */
function mountLevel(next: Level, atStep = 0, pose?: Pose): void {
  const t0 = performance.now();
  if (world) {
    world.dispose();
    pieces.dispose();
    mounts.dispose();
    traps.dispose();
  }
  if (scaleChibi) {
    scaleChibi.dispose();
    scaleChibi = null;
  }
  marks.dispose();
  L = next;
  world = buildWorld(L);
  fx.paper.setLevel(L);
  pieces = buildSetPieces(L, sfx, fx, world);
  mounts = buildMounts(L);
  traps = buildTraps(L, sfx);
  ch5.level(L);
  prewarmShaders(); // the new chapter's own materials, before they are seen

  const def = L.def;
  $('subtitle').textContent = `${t(def.title)} — ${t(def.subtitle)}`;
  document.title = `${t(def.title)} · ${t('Level Viewer')}`;
  $('mapsize').textContent = t('{w}×{h} tiles · {n} storeys · {s} steps', {
    w: L.W,
    h: L.H,
    n: L.levels,
    s: def.steps.length,
  });
  storeySel.innerHTML = '';
  storeySel.add(new Option(t('Follow the camera'), '-1'));
  for (let k = 0; k < L.levels; k++)
    storeySel.add(new Option(k === 0 ? t('Ground (0)') : t('Storey {k}', { k }), String(k)));
  storeyChoice = -1;
  storeySel.disabled = L.levels === 1;
  map.lv = 0;
  map.setLevel(L);
  shots = buildShots(L);
  shotAt = -1;
  picked = null;
  $('info').hidden = true;
  renderSteps();
  renderShots();
  reviewPins.setChapter(def.id);

  // Carry the toggles over to the new world.
  applyFog();
  applyPickups();
  setStep(atStep, true);
  if (pose) fly.goto(pose);
  else gotoShot(0);
  lastUrl = '';
  console.log(
    `level viewer: built ${def.id} in ${Math.round(performance.now() - t0)} ms`,
    world.dressing,
  );
}

/** Build a clean 12x12 studio courtyard showing one PropBlueprint + skin. */
function loadBlueprintStudio(bpId: string, skin?: string, type?: PropType, themeCh = 4): void {
  const bp = BLUEPRINTS.get(bpId);
  if (!bp) throw new Error(`Unknown blueprint '${bpId}'`);
  const propType = type ?? bp.types[0];
  const sz = PROP_SIZE[propType];
  const w = sz.min ?? sz.len;
  const d = sz.wid;
  const theme = getLevel(CHAPTERS[themeCh] ? themeCh : 0).def.theme;
  const b = new LevelBuilder(12, 12, 1);
  b.walls(0, 0, 11, 11, WALL.FENCE, 2.2);
  b.carve(1, 1, 10, 10, F.CONCRETE);
  const px = Math.floor((12 - w) / 2);
  const pz = Math.floor((12 - d) / 2);
  b.prop(propType, px, pz, w, d, {
    look: bpId as PropLook,
    ...(skin && skin !== 'default' ? { skin } : {}),
  });
  b.lamp(3, 3);
  b.lamp(9, 9);
  b.start([[2, 2]]);
  b.reach({ x0: 2, z0: 2, x1: 3, z1: 3 }, { objective: `Inspect ${bpId}` });
  mountLevel(
    new Level(
      b.done({
        id: `bp_${bpId}`,
        title: `Blueprint: ${bpId}`,
        subtitle: `${propType} · skin: ${skin ?? 'default'}`,
        intro: 'Prop blueprint review studio',
        theme,
      }),
    ),
  );
  // Stand a 1.45 m Mochi survivor beside the prop for instant scale reference
  scaleChibi = new Chibi(survivorLook(0));
  scaleChibi.group.setPosition((px - 0.65) * TILE, 0, (pz + d / 2) * TILE);
  scaleChibi.group.setEulerAngles(0, 22, 0);
  scaleChibi.animate('idle', 0, 0.016);
  app.root.addChild(scaleChibi.group);
}

/** Build a clean studio courtyard showing one BuildingPrefab + skin + rotation. */
function loadPrefabStudio(prefabId: string, skin?: string, rot: Rot90 = 0, themeCh = 4): void {
  const prefab = PREFABS.get(prefabId);
  if (!prefab) throw new Error(`Unknown prefab '${prefabId}'`);
  const PAD = 6;
  const { w: rw, d: rd } = rotatedSize(prefab.w, prefab.d, rot);
  const W = rw + PAD * 2;
  const H = rd + PAD * 2;
  const theme = getLevel(CHAPTERS[themeCh] ? themeCh : 0).def.theme;
  // Allocate +1 storey when < 4 so arch.ts emits flat roof slabs and parapets over the top storey
  const b = new LevelBuilder(W, H, Math.min(4, prefab.storeys + 1));
  b.walls(0, 0, W - 1, H - 1, WALL.FENCE, 2.2);
  b.carve(1, 1, W - 2, H - 2, F.ASPHALT);
  const res = stampPrefab(b, prefabId, { x: PAD, z: PAD, lv: 0, rot, skin });
  b.lamp(PAD - 2, PAD - 2);
  b.lamp(PAD + rw + 1, PAD + rd + 1);
  b.start([[2, 2]]);
  const firstRoom = Object.values(res.rooms)[0];
  b.reach(firstRoom, { objective: `Inspect ${prefabId}` });
  mountLevel(
    new Level(
      b.done({
        id: `prefab_${prefabId}`,
        title: `Prefab: ${prefabId}`,
        subtitle: `skin: ${skin ?? prefab.defaultSkin} · ${rot}°`,
        intro: 'Building prefab review studio',
        theme,
      }),
    ),
  );
}

/** Build a navigable 3D showcase of all 6 road-modeling systems (`?road=demo`). */
function loadRoadDemo(themeCh = 4): void {
  const theme = getLevel(CHAPTERS[themeCh] ? themeCh : 4).def.theme;
  const b = new LevelBuilder(140, 120, 2);
  b.walls(0, 0, 139, 119, WALL.BUILDING, 8.4);
  const lay = new MapLayout(b);

  // 1a. Terminated Street -> Vista Plaza (<= 30 tiles)
  const vista = lay.terminatedStreet({
    id: 'vista_st',
    axis: 'z',
    from: 6,
    to: 28,
    at: 18,
    preset: 'street',
    terminus: 'plaza',
    centerpiece: 'fountain',
    traffic: { density: 0.2, seed: 3 },
  });
  b.label('TERMINATED STREET', 18, 22);

  // 1b. Staggered Offset T-Junction (sightlines never align straight through)
  const stagger = lay.offsetJunction({
    id: 'stagger_jct',
    axis: 'x',
    from: 18,
    jogAt: 40,
    to: 62,
    atA: 14,
    atB: 26,
    preset: 'street',
    cornerPlazas: true,
    crosswalks: true,
    signals: true,
    traffic: { density: 0.2, seed: 7 },
  });
  lay.intersection(vista.road, stagger.roadA, { crosswalks: true, signals: true });
  b.label('OFFSET T-JUNCTION', 40, 20);

  // Corner shop overlooking the plaza/offset elbow for architectural scale
  lay.stamp('corner_shop', { x: 26, z: 24, rot: 180, skin: 'diner', as: 'diner' });

  // 2. Octagonal Roundabout with 45-degree chamfered walls + diagonal curb promenade
  const circle = lay.roundabout({
    id: 'central_circle',
    cx: 74,
    cz: 26,
    islandRadius: 3,
    ringWidth: 4,
    sidewalkWidth: 2,
    centerpiece: 'fountain',
    bevelCorners: true,
    arms: { west: 12, east: 10, south: 12, north: 8 },
  });
  b.label('45° ROUNDABOUT', 74, 26);

  // Explicit 45-degree chamfered diagonal corner promenade off the north arm
  b.carve(68, 4, 80, 10, F.SIDEWALK);
  b.bevel(67, 4, BEVEL.SE, 0);
  b.bevel(68, 3, BEVEL.SE, 0);
  b.bevel(81, 4, BEVEL.SW, 0);
  b.bevel(80, 3, BEVEL.SW, 0);
  b.bevel(67, 10, BEVEL.NE, 0);
  b.bevel(81, 10, BEVEL.NW, 0);
  b.label('45° CHAMFERED PLAZA', 74, 7);

  // 3. Smooth Canvas2D Curved Spline Highway hugging the east flank
  //    (smoothBuildingEdges prunes 1–2 tile slivers, auto-bevels 45° corners, and groups cohesive building facades)
  const spline = lay.splineRoad({
    id: 'coast_curve',
    preset: 'highway',
    median: 'double-yellow',
    guardrail: true,
    trees: true,
    points: [
      [86, 26],
      [104, 26],
      [118, 36],
      [124, 54],
      [118, 72],
      [104, 84],
      [86, 84],
    ],
  });
  b.label('SPLINE HIGHWAY', 118, 54);

  // 4a. Hill Crest (lv 0 -> lv 1 -> lv 0)
  const crest = lay.roadRamp({
    id: 'hill_crest',
    kind: 'crest',
    axis: 'x',
    from: 50,
    at: 58,
    lv: 0,
    dir: 1,
    width: 6,
    approachLen: 4,
    rampLen: 6,
    deckLen: 8,
  });
  // Connect roundabout south arm down to hill crest east approach
  b.carve(72, 47, 77, 55, F.ASPHALT);
  b.label('HILL CREST', 64, 58);

  // 4b. Sunken Underpass (lv 1 -> lv 0 trough -> lv 1 with overhead bridge deck)
  const underpass = lay.roadRamp({
    id: 'sunken_underpass',
    kind: 'underpass',
    axis: 'x',
    from: 52,
    at: 84,
    lv: 0,
    dir: 1,
    width: 6,
    approachLen: 4,
    rampLen: 6,
    deckLen: 8,
    bridgeSpan: 14,
    bridgeDepth: 4,
  });
  // Connect lv 0 spline highway east end to underpass lv 1 east approach via stairs
  b.carve(80, 81, 88, 86, F.ASPHALT);
  b.stairs(80, 82, 83, 85, '-x', F.ASPHALT);
  b.label('SUNKEN UNDERPASS', 66, 84);

  // 5. Anchor-First District & Block Planner (southwest quarter)
  const district = lay.planDistrict({
    id: 'old_town',
    bounds: { x0: 6, z0: 44, x1: 46, z1: 112 },
    maxStraightTiles: 20,
    preset: 'street',
    cornerPlazas: true,
    anchors: [
      { id: 'safe_hub', x: 8, z: 48, w: 10, d: 10, kind: 'saferoom' },
      { id: 'pocket_park', x: 28, z: 68, w: 12, d: 12, kind: 'park' },
      { id: 'civic_plaza', x: 10, z: 94, w: 14, d: 12, kind: 'plaza' },
    ],
  });
  // Connect vista plaza south to safe_hub, and old_town east to hill_crest west approach
  b.carve(14, 36, 17, 48, F.SIDEWALK);
  b.carve(40, 56, 50, 60, F.ASPHALT);
  b.label('ANCHOR-FIRST DISTRICT', 26, 74);

  // Cohesive per-building facade styles for the non-district blocks
  // (Old Town parcels are styled individually by lay.planDistrict; spline blocks by lay.splineRoad)
  b.facadeStyle(0, 0, 14, 43, { color: 0xe8d5b7, storeys: 2 }); // West block (warm cream)
  b.facadeStyle(22, 0, 56, 10, { color: 0xd9c2a8, storeys: 2 }); // North street block (sandstone)
  b.facadeStyle(44, 18, 62, 42, { color: 0xc9d6df, storeys: 2 }); // Offset elbow block (cool slate-blue)
  b.facadeStyle(58, 0, 68, 20, { color: 0xe5c3b5, storeys: 2 }); // Roundabout NW corner (terracotta)
  b.facadeStyle(67, 0, 81, 5, { color: 0xe2c7d5, storeys: 2 }); // North chamfered plaza facade (dusty rose)
  b.facadeStyle(80, 0, 94, 18, { color: 0xd5dfc8, storeys: 2 }); // Roundabout NE corner (sage)
  b.facadeStyle(56, 32, 68, 52, { color: 0xd8cce2, storeys: 2 }); // Roundabout SW corner (soft lavender)
  b.facadeStyle(80, 32, 96, 52, { color: 0xe6d2a2, storeys: 2 }); // Roundabout SE corner (ochre)
  b.facadeStyle(52, 64, 78, 80, { color: 0xdcc7b2, storeys: 2 }); // Viaduct north block (warm taupe)
  b.facadeStyle(52, 88, 80, 119, { color: 0xc9d6df, storeys: 2 }); // Underpass south block (slate blue)
  b.facadeStyle(81, 90, 110, 119, { color: 0xe5c3b5, storeys: 2 }); // SE ramp block (terracotta)

  // Step waypoints so the viewer can jump directly to each showcase feature
  b.start([[18, 10]]);
  b.reach(vista.terminus, { objective: 'Terminated Street & Vista Plaza' });
  b.reach(circle.bounds, { objective: 'Octagonal Roundabout & 45° Bevels' });
  b.reach(
    { x0: 118, z0: 50, x1: 126, z1: 58 },
    { objective: `Smooth Spline Highway (${spline.samples.length} samples)` },
  );
  b.reach(crest.upperDeck, { objective: 'Hill Crest Overpass' });
  b.reach(underpass.lowerDeck ?? underpass.bounds, { objective: 'Sunken Underpass & Bridge' });
  const civic = district.anchors.get('civic_plaza')!;
  b.reach(civic, {
    objective: `Anchor-First District (${district.parcels.length} parcels)`,
  });

  mountLevel(
    new Level(
      b.done({
        id: 'road_demo',
        title: 'Road Modeling Showcase',
        subtitle: 'Terminated · Offset · 45° Roundabout · Spline · Crest/Underpass · District',
        intro: 'All 6 structural road-modeling primitives in one navigable 3D studio',
        theme,
      }),
    ),
  );
}

/** Studio mode (`?dual=demo`): mounts the Open-Ground 12 m Macro-Grid + Dual-Grid City prototype. */
function loadDualDemo(themeIdx = 4): void {
  const theme = getLevel(Math.max(0, Math.min(CHAPTERS.length - 1, themeIdx))).def.theme;
  mountLevel(new Level(buildDualGridDemoChapter(theme)));
}

/** Build a sample room + corridor dressed with a declarative DressingKit (`?dress=<kit>`). */
function loadDressingStudio(kitId: string, themeCh = 4): void {
  if (!DRESSING_KITS.has(kitId)) throw new Error(`Unknown DressingKit '${kitId}'`);
  const theme = getLevel(CHAPTERS[themeCh] ? themeCh : 4).def.theme;
  const b = new LevelBuilder(24, 20, 1);
  b.walls(0, 0, 23, 19, WALL.BUILDING, 4.2);
  const lay = new MapLayout(b);
  const dressId = kitId as import('../../shared/level').DressingKitId;
  const hall = lay.zone('main', {
    x: 3,
    z: 3,
    w: 14,
    d: 12,
    floor: F.TILES,
    area: kitId === 'diner' || kitId === 'garage' ? kitId : 'none',
    dressing: dressId,
  });
  const nook = lay.zone('nook', {
    eastOf: hall,
    w: 4,
    d: 8,
    align: 'center',
    floor: F.CONCRETE,
    dressing: dressId,
  });
  lay.connect(hall, nook, { width: 2, floor: F.TILES });
  b.lamp(7, 7);
  b.lamp(13, 11);
  b.start([[6, 9]]);
  b.reach(nook, { objective: `Inspect dressing: ${kitId}` });
  mountLevel(
    new Level(
      b.done({
        id: `dress_${kitId}`,
        title: `Dressing Kit: ${kitId}`,
        subtitle: 'Walls + Edges + Islands + Scatter',
        intro: 'Declarative dressing review studio',
        theme,
      }),
    ),
  );
}

/** Build a sample room furnished with a declarative RoomKit (`?room=<kit>`). */
function loadRoomStudio(kitId: string, skin?: string, themeCh = 4): void {
  const roomKitId = kitId as import('../../shared/rooms').RoomKitId;
  if (!ROOM_KITS.has(roomKitId)) throw new Error(`Unknown RoomKit '${kitId}'`);
  const theme = getLevel(CHAPTERS[themeCh] ? themeCh : 4).def.theme;
  const b = new LevelBuilder(24, 20, 1);
  b.walls(0, 0, 23, 19, WALL.BUILDING, 4.2);
  const lay = new MapLayout(b);
  const entry = lay.zone('entry', { x: 2, z: 7, w: 3, d: 6, floor: F.CONCRETE });
  const room = lay.zone('room', {
    eastOf: entry,
    gap: 1,
    w: 14,
    d: 12,
    align: 'center',
    floor: F.TILES,
  });
  lay.connect(entry, room, { width: 2, floor: F.TILES });
  lay.furnish(room, roomKitId, { skin });
  b.start([[3, 9]]);
  b.reach(room, { objective: `Inspect room: ${kitId}` });
  mountLevel(
    new Level(
      b.done({
        id: `room_${kitId}`,
        title: `Room Kit: ${kitId}`,
        subtitle: skin ? `skin: ${skin}` : 'Furnishing + Dressing',
        intro: 'Room furnishing review studio',
        theme,
      }),
    ),
  );
}

/** Build a demo outdoor district showcasing shared/sites.ts (plaza, park, alley, elevated deck). */
function loadSiteDemo(themeCh = 4): void {
  const theme = getLevel(CHAPTERS[themeCh] ? themeCh : 4).def.theme;
  const b = new LevelBuilder(56, 48, 2);
  b.walls(0, 0, 55, 47, WALL.BUILDING, 8.4);
  const lay = new MapLayout(b);
  const plaza = lay.plaza({
    id: 'civic_plaza',
    x0: 4,
    z0: 4,
    x1: 23,
    z1: 21,
    centerpiece: 'fountain',
    coverRing: true,
    exits: ['east', 'south'],
  });
  const park = lay.park({ id: 'east_park', x0: 28, z0: 4, x1: 51, z1: 23, foliage: 'mixed' });
  const alley = lay.alley({ id: 'south_alley', axis: 'x', from: 4, to: 51, at: 32, width: 4 });
  b.carve(24, 11, 27, 14, F.SIDEWALK); // plaza <-> park walkway
  b.carve(12, 22, 15, 30, F.SIDEWALK); // plaza <-> alley connector
  b.carve(38, 24, 41, 30, F.SIDEWALK); // park <-> alley connector
  b.carve(8, 34, 40, 44, F.CONCRETE); // ground approach & under-deck pad before elevatedDeck so pillars land cleanly
  const deck = lay.elevatedDeck({
    id: 'overlook_deck',
    x0: 14,
    z0: 36,
    x1: 38,
    z1: 43,
    lv: 1,
    floor: F.WOOD,
    openSides: ['west'],
  });
  b.stairs(10, 38, 13, 40, '+x');
  b.start([[10, 10]]);
  b.reach(park, { objective: 'Reach park' });
  b.reach(alley, { objective: 'Reach alley' });
  b.reach(deck, { objective: 'Reach overlook deck' });
  mountLevel(
    new Level(
      b.done({
        id: 'site_demo',
        title: 'Outdoor Site Demo',
        subtitle: 'Plaza + Park + Alley + Elevated Deck',
        intro: 'Outdoor site builder review studio',
        theme,
      }),
    ),
  );
}

// -------------------------------------------------------------------- steps
/** Show the map as it stands when quest step `i` begins: its items and objective marker, the doors, the vehicles. */
let previewWheel: ReturnType<typeof previewRide> | undefined;
function setStep(i: number, instant = true): void {
  previewWheel = undefined;
  previewHandle = undefined;
  const steps = L.def.steps;
  step = Math.max(0, Math.min(steps.length - 1, i | 0));
  world.setStep(step);
  world.setDoors(doorMask(), instant);
  // Escorted vehicles stand where the steps before this one left them.
  if (L.def.vehicles.length) ch5.vehicles(L.def.vehicles.map((v) => vehicleAt(steps, v.id, step)));
  ch5.step();
  applyMarks();
  for (const el of $('steps').querySelectorAll<HTMLElement>('.step'))
    el.classList.toggle('on', el.dataset.i === String(step));
}

/** Select a quest step and fly to a raised view of its waypoint. */
function gotoStep(i: number, glide = true): void {
  setStep(i, false);
  const s = L.def.steps[step];
  if (!s) return;
  // With the cutaway on, show the step's storey through it.
  if (L.levels > 1 && cut.get()) {
    storeyChoice = stepStorey(L, s);
    storeySel.value = String(storeyChoice);
  }
  const k = shots.findIndex((o) => o.kind === 'step' && o.step === step);
  if (k >= 0) {
    shotAt = k;
    markShot();
    fly.goto(shots[k].high, glide);
  }
}

function renderSteps(): void {
  const box = $('steps');
  box.innerHTML = '';
  L.def.steps.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'step';
    row.dataset.i = String(i);
    const bits: string[] = [t(`step: ${s.kind}`).replace(/^step: /, '')];
    if (L.levels > 1) bits.push(t('storey {k}', { k: stepStorey(L, s) }));
    if (s.hold) bits.push(t('hold {s}s', { s: s.hold }));
    if (s.count) bits.push(`×${s.count}`);
    if (s.opens.length) bits.push(t('opens {doors}', { doors: `D${s.opens.join(', D')}` }));
    if (s.closes.length) bits.push(t('closes {doors}', { doors: `D${s.closes.join(', D')}` }));
    if (s.checkpoint) bits.push(t('checkpoint'));
    if (s.horde) bits.push(t('horde'));
    if (s.brute) bits.push(t('BRUTE'));
    if (s.boss) bits.push(`${tl('boss')} ${s.boss}`);
    row.innerHTML =
      `<div class="n" style="background:${kindColor(s.kind)}">${i}</div>` +
      `<div><div class="t">${esc(t(s.objective))}</div><div class="m">${esc(bits.join(' · '))}</div></div>`;
    row.addEventListener('click', () => gotoStep(i));
    box.appendChild(row);
  });
  if (!L.def.steps.length)
    box.innerHTML = `<div class="sub">${esc(t('This map has no quest.'))}</div>`;
}

// -------------------------------------------------------------------- shots
/** Go to shot `i` (wrapping round): the map at its step, the camera at its pose (raised if `Raised shots` is on). */
function gotoShot(i: number, glide = false): Shot | null {
  if (!shots.length) return null;
  shotAt = ((i % shots.length) + shots.length) % shots.length;
  const s = shots[shotAt];
  setStep(s.step, !glide);
  fly.goto(highShots.get() ? s.high : s.eye, glide);
  markShot();
  return s;
}
function markShot(): void {
  for (const el of $('shots').querySelectorAll<HTMLElement>('.step'))
    el.classList.toggle('on', el.dataset.i === String(shotAt));
  const s = shots[shotAt];
  $('shotname').textContent = s
    ? `${shotAt + 1}/${shots.length} · ${s.name}`
    : t('{n} shots', { n: shots.length });
  if (s && !$('shots').hidden)
    $('shots').querySelector('.step.on')?.scrollIntoView({ block: 'nearest' });
}
function renderShots(): void {
  const box = $('shots');
  box.innerHTML = '';
  shots.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'step';
    row.dataset.i = String(i);
    const col =
      s.kind === 'spawn'
        ? '#7ddc6a'
        : s.kind === 'safe'
          ? '#e6b67a'
          : kindColor(L.def.steps[s.step]?.kind ?? '');
    row.innerHTML =
      `<div class="n" style="background:${col}">${i + 1}</div>` +
      `<div><div class="t">${esc(s.name)}</div>${s.raised ? `<div class="m">${esc(t('no open floor here: seen from overhead'))}</div>` : ''}</div>`;
    row.addEventListener('click', () => gotoShot(i, true));
    box.appendChild(row);
  });
  markShot();
}
$('shot-prev').addEventListener('click', () => gotoShot(shotAt - 1, true));
$('shot-next').addEventListener('click', () => gotoShot(shotAt + 1, true));
for (const b of $('tabs').querySelectorAll<HTMLElement>('button'))
  b.addEventListener('click', () => showTab(b.dataset.tab as 'steps' | 'shots' | 'pins'));
function showTab(tab: 'steps' | 'shots' | 'pins'): void {
  $('steps').hidden = tab !== 'steps';
  $('shots').hidden = tab !== 'shots';
  $('pins').hidden = tab !== 'pins';
  for (const b of $('tabs').querySelectorAll<HTMLElement>('button'))
    b.classList.toggle('on', b.dataset.tab === tab);
}
async function persistPins(silent = false): Promise<void> {
  try {
    const r = await fetch('/__dev/pins', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: reviewPins.exportBrief(step),
    });
    if (!r.ok) throw new Error(await r.text());
    if (!silent) {
      const out = (await r.json()) as { path: string };
      toast(`Saved ${out.path}`);
    }
  } catch {
    if (!silent) toast('Save failed (dev server only)');
  }
}
const reviewPins = new ReviewPins((mutated) => {
  renderPins();
  if (L && mutated) void persistPins(true);
});
function renderPins(): void {
  const box = $('pins');
  const pins = reviewPins.list();
  box.innerHTML = '';
  const bar = document.createElement('div');
  bar.className = 'row';
  bar.style.marginBottom = '6px';
  const saveBtn = document.createElement('button');
  saveBtn.textContent = `Save (${pins.length})`;
  saveBtn.title = 'Save pins to docs/reviews/<chapter>-pins.json (also auto-saves on every change)';
  saveBtn.onclick = () => void persistPins(false);
  const copyBtn = document.createElement('button');
  copyBtn.textContent = 'Copy';
  copyBtn.title = 'Copy pins JSON to clipboard';
  copyBtn.onclick = () => {
    void navigator.clipboard?.writeText(reviewPins.exportBrief(step));
    toast('Pins JSON copied');
  };
  const clearBtn = document.createElement('button');
  clearBtn.textContent = 'Clear';
  clearBtn.onclick = () => reviewPins.clear();
  bar.append(saveBtn, copyBtn, clearBtn);
  box.appendChild(bar);
  for (const pin of pins) {
    const row = document.createElement('div');
    row.className = 'step';
    row.innerHTML =
      `<div class="n" style="background:#ff5d8f">${pin.id}</div>` +
      `<div style="flex:1"><div class="t">[${esc(pin.tag)}] ${esc(pin.comment)}</div>` +
      `<div class="m">tile ${pin.tile[0]},${pin.tile[1]} · lv ${pin.storey}${pin.prop ? ` · ${esc(pin.prop.type)}` : ''}</div></div>`;
    const del = document.createElement('button');
    del.textContent = '✕';
    del.onclick = (e) => {
      e.stopPropagation();
      reviewPins.remove(pin.id);
    };
    row.appendChild(del);
    row.onclick = () =>
      fly.goto(
        {
          x: pin.camera.x,
          y: pin.camera.y,
          z: pin.camera.z,
          yaw: pin.camera.yaw * DEG,
          pitch: pin.camera.pitch * DEG,
        },
        true,
      );
    box.appendChild(row);
  }
}
$('info-pin').addEventListener('click', () => {
  if (!picked || !picked.inBounds) return;
  const comment = prompt(
    'Review note for agent (prefix with layout:/polish:/lighting:/bug: if desired):',
  );
  if (!comment || !comment.trim()) return;
  let tag: PinTag = 'polish';
  let text = comment.trim();
  const m = text.match(/^(layout|polish|lighting|bug):\s*(.+)$/i);
  if (m) {
    tag = m[1].toLowerCase() as PinTag;
    text = m[2];
  }
  reviewPins.add(
    picked,
    { x: fly.x, y: fly.y, z: fly.z, yaw: fly.yaw, pitch: fly.pitch },
    tag,
    text,
  );
  showTab('pins');
});
showTab('steps');

// ------------------------------------------------------------ moving about
/** Eye position standing on storey `lv` at (x, z): on the floor, or on top of the wall if that tile is one. */
function standAt(x: number, z: number, lv: number): Pose {
  const tx = Math.max(0, Math.min(L.W - 1, cellOf(x))),
    tz = Math.max(0, Math.min(L.H - 1, cellOf(z))),
    n = L.node(tx, tz, lv),
    wall = L.def.floor[n] === F.NONE && !L.def.air[n];
  const y = wall ? Math.max(L.def.wallH[n], lv * STOREY) : L.heightAt(n, x, z);
  return { x, y: y + EYE, z, yaw: fly.yaw, pitch: fly.pitch };
}
map.onTeleport = (x, z, lv) => fly.goto(standAt(x, z, lv));

// ------------------------------------------------------------------ picking
function setPicked(info: PickInfo | null): void {
  picked = info;
  $('info').hidden = !info;
  if (info) $('info-body').innerHTML = infoHtml(info);
  marks.setTile(showMarks.get() && info?.inBounds ? L : null, info ? info.node : -1);
}
/** The world ray through canvas pixel (px, py), CSS pixels: unit direction. */
function pixelRay(px: number, py: number): [number, number, number] {
  const w = canvas.clientWidth || 1,
    h = canvas.clientHeight || 1,
    tan = Math.tan((camera.camera!.fov * Math.PI) / 360),
    v = new pc.Vec3(((2 * px) / w - 1) * tan * (w / h), (1 - (2 * py) / h) * tan, -1);
  camera.getRotation().transformVector(v, v).normalize();
  return [v.x, v.y, v.z];
}
/** What the game has at canvas pixel (px, py). */
function pickPixel(px: number, py: number): PickInfo | null {
  const info = pickRay(L, [fly.x, fly.y, fly.z], pixelRay(px, py), doorMask(), cutY);
  setPicked(info);
  return info;
}
// Free pointer: right-click picks (or left, with "Click picks" on). Pointer held: a click picks at the crosshair.
canvas.addEventListener(
  'click',
  (e) => {
    if (fly.locked || !clickPicks.get()) return;
    e.stopImmediatePropagation(); // keep the fly camera from taking the pointer
    pickPixel(e.offsetX, e.offsetY);
  },
  { capture: true },
);
fly.onLockedClick = () => pickPixel(canvas.clientWidth / 2, canvas.clientHeight / 2);
fly.onLockChange = (locked) => document.body.classList.toggle('locked', locked);
canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (!fly.locked) pickPixel(e.offsetX, e.offsetY);
});
$('info-x').addEventListener('click', () => setPicked(null));
$('info-go').addEventListener('click', () => {
  if (picked) fly.goto(standAt(picked.point.x, picked.point.z, picked.storey), true);
});

// --------------------------------------------------------- keys and buttons
const HOTKEYS: Record<string, () => void> = {
  KeyO: () => setDoorMode(DOOR_MODES[(DOOR_MODES.indexOf(doorMode) + 1) % DOOR_MODES.length]),
  KeyF: torch.flip,
  KeyG: fog.flip,
  KeyX: cut.flip,
  KeyL: pickups.flip,
  KeyM: showMarks.flip,
  KeyU: culling.flip,
  KeyP: clickPicks.flip,
  KeyH: highShots.flip,
  BracketLeft: () => gotoShot(shotAt - 1, true),
  BracketRight: () => gotoShot(shotAt + 1, true),
  Tab: () => document.body.classList.toggle('bare'),
};
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || typing(e.target)) return;
  const fn = HOTKEYS[e.code];
  if (!fn) return;
  e.preventDefault();
  fn();
});
if (params.get('ui') === '0') document.body.classList.add('bare');

let toastTimer = 0;
function toast(text: string): void {
  const el = $('toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (el.hidden = true), 1400);
}
$('copy').addEventListener('click', async () => {
  syncUrl(true);
  try {
    await navigator.clipboard.writeText(location.href);
    toast(t('Link copied'));
  } catch {
    toast(t('Copy failed: the link is in the address bar'));
  }
});

// Language picker (the same saved choice as the game and the guide).
const langSel = $<HTMLSelectElement>('lang');
for (const l of LANGS) langSel.add(new Option(l.label, l.id));
langSel.value = lang;
langSel.onchange = () => setLang(langSel.value as Lang);

// ------------------------------------------------------------ shareable URL
let lastUrl = '',
  lastUrlAt = 0;
function syncUrl(force = false): void {
  const now = performance.now();
  if (!force && now - lastUrlAt < 500) return;
  lastUrlAt = now;
  const q = new URLSearchParams(location.search);
  q.set('ch', String(ch));
  q.set('step', String(step));
  q.set('x', fly.x.toFixed(2));
  q.set('y', fly.y.toFixed(2));
  q.set('z', fly.z.toFixed(2));
  q.set('yaw', (fly.yaw / DEG).toFixed(1));
  q.set('pitch', (fly.pitch / DEG).toFixed(1));
  // Bare flags (?debug) stay bare.
  const url = `${location.pathname}?${q.toString().replace(/=(?=&|$)/g, '')}`;
  if (url === lastUrl) return;
  lastUrl = url;
  history.replaceState(null, '', url);
}
/** The pose in the URL, if it has one (x, y and z all present). */
function urlPose(): Pose | undefined {
  const num = (k: string) => (params.has(k) ? Number(params.get(k)) : NaN);
  const x = num('x'),
    y = num('y'),
    z = num('z');
  if (![x, y, z].every(Number.isFinite)) return undefined;
  return { x, y, z, yaw: (num('yaw') || 0) * DEG, pitch: (num('pitch') || 0) * DEG };
}

// --------------------------------------------------------------- per frame
const rot = new pc.Quat();
/** What the HUD shows, kept for `__level.stats()`. */
let frames = 0,
  drawAll = false;
// `dt` is already capped by `app.maxDeltaTime` (gfx.ts). The order is main.ts's lobby backdrop.
app.on('update', (dt: number) => {
  time += dt;
  fly.update(dt);
  const { x, y, z } = fly,
    f = fly.forward();
  quatYXZ(fly.pitch, fly.yaw, 0, rot);
  camera.setPosition(x, y, z);
  camera.setRotation(rot);
  cutY = cutHeight();
  // An oblique near plane leaves the frustum's far plane askew: no frustum culling while it is in use.
  camera.camera!.frustumCulling = cutY === Infinity;
  setTorch(torch.get(), x, y - 0.1, z, f[0], f[1], f[2]);
  mounts.update(dt, () => null);
  ch5.update(dt, { myId: 0, x, y: y - EYE, z, yaw: fly.yaw });
  // The culling answers for an eye in the fog, under the ceilings: with either gone (or switched off here), draw
  // everything. An eye off the map's storeys is told the same by cull.ts itself.
  drawAll = !culling.get() || !fog.get() || cutY < Infinity;
  if (previewHandle) {
    const { id, position } = previewHandle;
    world.setControl(
      id,
      position,
      position === 1 ? 0x4dce90 : position === 0 ? 0xde4522 : 0xedab47,
      true,
    );
  }
  world.update(time, dt, x, y, z, drawAll, camera);
  traps.update(time, dt, x, y, z);
  pieces.update(time, dt, step, !!previewWheel, previewWheel?.qx, undefined, previewWheel?.seat);
  fx.update(dt, rot, camera.getPosition());

  const lv = shownStorey();
  map.lv = lv;
  map.draw({
    pose: fly,
    doorMask: doorMask(),
    step: showMarks.get() ? step : -1,
    picked: picked?.inBounds ? picked.node : -1,
    pickups: pickups.get(),
  });
  syncUrl();
});
let hudAt = 0;
app.on('frameend', () => {
  frames++;
  const now = performance.now();
  if (now - hudAt < 200) return;
  hudAt = now;
  $('hud').innerHTML = hudText();
});

function hudText(): string {
  const tx = cellOf(fly.x),
    tz = cellOf(fly.z),
    lv = L.storeyOf(fly.y - EYE),
    c = world.culled(),
    n = (v: number, w = 7) => v.toFixed(2).padStart(w),
    k = (v: number) => (v >= 1e4 ? `${(v / 1000).toFixed(0)}k` : String(v));
  const where = L.inBounds(tx, tz) ? `node ${L.node(tx, tz, lv)}` : tl('(off the map)');
  const mode = drawAll ? tl('everything drawn') : c.mode;
  return (
    `pos   <b>${n(fly.x)} ${n(fly.y, 6)} ${n(fly.z)}</b> m\n` +
    `tile  <b>${String(tx).padStart(4)}, ${String(tz).padStart(4)}</b>  ${esc(tl('storey'))} <b>${lv}</b>  ${esc(where)}\n` +
    `look  yaw ${(fly.yaw / DEG).toFixed(0)}°  pitch ${(fly.pitch / DEG).toFixed(0)}°  ${fly.speed.toFixed(0)} m/s\n` +
    `step  <b>${step}</b>/${Math.max(0, L.def.steps.length - 1)}  ${esc(tl('doors'))} ${doorMode} 0x${(doorMask() >>> 0).toString(16)}` +
    `${cutY < Infinity ? `  ${esc(tl('cut'))} ${cutY.toFixed(1)} m` : ''}\n` +
    `fps   <b>${Math.round(app.stats.frame.fps)}</b>  ${esc(tl('draw calls'))} <b>${app.stats.drawCalls.total}</b>\n` +
    `cull  <b>${esc(mode)}</b>  ${esc(tl('parts'))} <b>${c.shownParts}</b>/${c.parts}  ${esc(tl('meshes'))} ${c.shown}/${c.meshes}\n` +
    `tris  <b>${k(c.shownTris)}</b>/${k(c.tris)} ${esc(tl('static'))}\n` +
    `      ${esc(tl('on the spot'))} ${c.sweeps} (${c.losMs.toFixed(1)} ms)`
  );
}

// ----------------------------------------------------------------------- go
const bpParam = params.get('bp');
const prefabParam = params.get('prefab');
const roadParam = params.get('road');
const dressParam = params.get('dress');
const roomParam = params.get('room');
const siteParam = params.get('site');
const dualParam = params.get('dual');
if (bpParam) {
  loadBlueprintStudio(
    bpParam,
    params.get('skin') ?? undefined,
    (params.get('type') as PropType | null) ?? undefined,
    params.has('theme') ? Number(params.get('theme')) : 4,
  );
} else if (prefabParam) {
  loadPrefabStudio(
    prefabParam,
    params.get('skin') ?? undefined,
    (Number(params.get('rot') ?? 0) || 0) as Rot90,
    params.has('theme') ? Number(params.get('theme')) : 4,
  );
} else if (roadParam) {
  loadRoadDemo(params.has('theme') ? Number(params.get('theme')) : 4);
} else if (dressParam) {
  loadDressingStudio(dressParam, params.has('theme') ? Number(params.get('theme')) : 4);
} else if (roomParam) {
  loadRoomStudio(
    roomParam,
    params.get('skin') ?? undefined,
    params.has('theme') ? Number(params.get('theme')) : 4,
  );
} else if (siteParam) {
  loadSiteDemo(params.has('theme') ? Number(params.get('theme')) : 4);
} else if (dualParam) {
  loadDualDemo(params.has('theme') ? Number(params.get('theme')) : 4);
} else {
  load(Number(params.get('ch') ?? 0) || 0, Number(params.get('step') ?? 0) || 0, urlPose());
}
app.start();
prewarmShaders();

/** Resolves once `n` more frames have been drawn and the chapter's culling table is in (or known to be missing). */
async function settle(n = 3): Promise<void> {
  await world.cull.ready;
  const until = frames + n;
  await new Promise<void>((done) => {
    const tick = () => (frames >= until ? done() : requestAnimationFrame(tick));
    tick();
  });
}
const shotInfo = (s: Shot, i: number) => ({
  index: i,
  name: s.name,
  kind: s.kind,
  step: s.step,
  raised: s.raised,
  /** The tile stood on is open floor (false only for a raised shot). */
  onFloor: s.node >= 0 && L.walkable(s.node),
  eye: s.eye,
  high: s.high,
});

/**
 * For the console, scripts and agents (pointer lock does not work under automation: drive the camera from here).
 * Metres and degrees; yaw 0 looks down -z and positive yaw turns left, positive pitch looks up. `load`, `shot`,
 * `goto` and `step` resolve once the new view has been drawn, so a screenshot can follow straight away.
 */
const api = {
  /** Chapter index (0-based, as in CHAPTERS), or 99 for the Testing Room. */
  async load(id: number, atStep = 0) {
    load(id, atStep);
    await settle();
    return api.stats();
  },
  async ride(phase: number, pitch: number) {
    previewWheel = previewRide(L, step, fly, phase, pitch);
    await settle();
  },
  async signal(state: number) {
    const preview = previewTrap(L, traps, fly, state);
    time = preview.time;
    await settle();
    return preview;
  },
  /** Lock the nearest quest handle to a known point along its stroke. */
  async control(position?: number) {
    if (position == null) {
      if (previewHandle) world.setControl(previewHandle.id, 0, undefined, true);
      previewHandle = undefined;
      await settle();
      return;
    }
    const d = (p: { x: number; y: number; z: number }) =>
      Math.hypot(p.x - fly.x, p.y + 1.112 - fly.y, p.z - fly.z);
    const p = L.def.pickups.filter((p) => p.kind === 'obj').sort((a, b) => d(a) - d(b))[0];
    if (!p || d(p) > 9) throw Error('No machine within nine metres');
    const i = L.def.steps.findIndex((s) => s.target === p.id || s.pair?.includes(p.id));
    if (i >= 0 && step !== i) setStep(i);
    previewHandle = { id: p.id, position };
    await settle();
    return { target: p.id, label: p.label, step: i };
  },
  /** Set the animation clock for renders made with an externally paused app. */
  async atTime(t: number) {
    if (!Number.isFinite(t)) throw Error('Invalid scene time');
    time = t;
    await settle();
  },
  /** Load a PropBlueprint in the studio courtyard for contact-sheet capture. */
  async loadBlueprint(bpId: string, skin?: string, type?: PropType, themeCh = 4) {
    loadBlueprintStudio(bpId, skin, type, themeCh);
    await settle();
    return api.stats();
  },
  /** Load a BuildingPrefab in the studio courtyard for cutaway/skin capture. */
  async loadPrefab(prefabId: string, skin?: string, rot: Rot90 = 0, themeCh = 4) {
    loadPrefabStudio(prefabId, skin, rot, themeCh);
    await settle();
    return api.stats();
  },
  /** Load a declarative DressingKit in the sample room studio. */
  async loadDressing(kitId: string, themeCh = 4) {
    loadDressingStudio(kitId, themeCh);
    await settle();
    return api.stats();
  },
  /** Load a declarative RoomKit in the sample room studio. */
  async loadRoom(kitId: string, skin?: string, themeCh = 4) {
    loadRoomStudio(kitId, skin, themeCh);
    await settle();
    return api.stats();
  },
  /** Load the outdoor Site Builder demo (plaza, park, alley, elevated deck). */
  async loadSiteDemo(themeCh = 4) {
    loadSiteDemo(themeCh);
    await settle();
    return api.stats();
  },
  /** Export current chapter's Click-to-Pin human review brief as JSON. */
  pins: () => reviewPins.exportBrief(step),
  /** The chapter's shot list. */
  shots: () => shots.map(shotInfo),
  /** Go to shot `i` (its step's doors, items and vehicles; the camera at eye height, or the raised view with `high`). */
  async shot(i: number, high?: boolean) {
    if (high !== undefined) highShots.set(high);
    const s = gotoShot(i);
    await settle();
    return s ? shotInfo(s, shotAt) : null;
  },
  async goto(x: number, y: number, z: number, yaw?: number, pitch?: number) {
    fly.goto({
      x,
      y,
      z,
      yaw: yaw === undefined ? fly.yaw : yaw * DEG,
      pitch: pitch === undefined ? fly.pitch : pitch * DEG,
    });
    await settle();
    return api.pose();
  },
  /** Fixed, level camera normal to door id. Negative distance gives the reverse view. */
  async portal(id: number, distance?: number) {
    const d = L.def.doors.find((d) => d.id === id);
    if (!d) throw Error('Unknown door ' + id);
    const horizontal = d.x1 - d.x0 >= d.z1 - d.z0;
    const length = TILE * (1 + Math.max(d.x1 - d.x0, d.z1 - d.z0));
    const dist = distance || Math.max(4.38, 0.523 * length);
    const dx = horizontal ? 0 : dist,
      dz = horizontal ? dist : 0;
    const x = (d.x0 + d.x1 + 1) * TILE * 0.5,
      z = (d.z0 + d.z1 + 1) * TILE * 0.5;
    return api.goto(x + dx, 1.58 + d.lv * STOREY, z + dz, Math.atan2(dx, dz) / DEG, 3.1);
  },
  /** Inspect actual door travel through the normal world update at a fixed rate. */
  async operate(id: number, seconds: number) {
    setDoorMode('closed', true);
    if (seconds > 0) world.setDoors(1 << id);
    const ticks = Math.round(Math.min(10, Math.max(seconds, 0)) * 60);
    for (let j = 0; j < ticks; j++) world.update(j / 60, 1 / 60, fly.x, fly.y, fly.z, drawAll);
    await settle();
  },
  /** Show the map at quest step `i` (no camera move). */
  async step(i: number) {
    setStep(i);
    await settle();
    return { step, doors: doorMask() >>> 0 };
  },
  /** What the game has at metres (x, z) on storey `lv`. */
  pick: (x: number, z: number, lv = 0) => pickAt(L, x, z, lv, doorMask()),
  /** What the game has under canvas pixel (px, py), CSS pixels. */
  pickPixel,
  pose: () => ({
    x: fly.x,
    y: fly.y,
    z: fly.z,
    yaw: fly.yaw / DEG,
    pitch: fly.pitch / DEG,
  }),
  stats: () => ({
    chapter: ch,
    id: L.def.id,
    title: L.def.title,
    size: { w: L.W, h: L.H, levels: L.levels },
    step,
    steps: L.def.steps.length,
    doors: { mode: doorMode, mask: doorMask() >>> 0 },
    pose: api.pose(),
    fps: Math.round(app.stats.frame.fps),
    drawCalls: app.stats.drawCalls.total,
    cull: { ...world.culled(), everything: drawAll },
    stock: world.stockStats(),
    dressing: world.dressing,
    shots: shots.length,
  }),
  /** `set({ doors: 'step' | 'open' | 'closed', torch, fog, cutaway, pickups, markers, culling, raised, storey, ui })`. */
  async set(o: {
    doors?: DoorMode;
    torch?: boolean;
    fog?: boolean;
    cutaway?: boolean;
    pickups?: boolean;
    markers?: boolean;
    culling?: boolean;
    raised?: boolean;
    storey?: number;
    ui?: boolean;
  }) {
    if (o.doors) setDoorMode(o.doors, true);
    if (o.torch !== undefined) torch.set(o.torch);
    if (o.fog !== undefined) fog.set(o.fog);
    if (o.cutaway !== undefined) cut.set(o.cutaway);
    if (o.pickups !== undefined) pickups.set(o.pickups);
    if (o.markers !== undefined) showMarks.set(o.markers);
    if (o.culling !== undefined) culling.set(o.culling);
    if (o.raised !== undefined) highShots.set(o.raised);
    if (o.storey !== undefined) {
      storeyChoice = Math.max(-1, Math.min(L.levels - 1, o.storey | 0));
      storeySel.value = String(storeyChoice);
    }
    if (o.ui !== undefined) document.body.classList.toggle('bare', !o.ui);
    await settle();
  },
  settle,
  get world() {
    return world;
  },
  get level() {
    return L;
  },
  app,
  camera,
  fly,
  TILE,
};
Object.assign(window, { __level: api });
