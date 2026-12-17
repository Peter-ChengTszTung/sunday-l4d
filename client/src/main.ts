import { objectiveSwitch } from './quest-target';
// Chibi Outbreak client: rendering, local player simulation, and reconciling
// the server's authoritative zombies / health with what you see.
import * as pc from 'playcanvas';
import {
  view,
  prepareView,
  publishView,
  type View,
  app,
  setTorch,
  setNearShrink,
  prewarmShaders,
  type Zed,
  type Mate,
  type Character,
} from './presentation';
import {
  TILE,
  CEIL_H,
  STOREY,
  STEP_UP,
  LADDER_SPEED,
  PLAYER,
  RECOIL,
  WEAPONS,
  ZTYPES,
  ZT,
  PSTATE,
  ALARM,
  ARMOR,
  THROW_MAX,
  THROWABLES,
  unpackThrowables,
  armoredFront,
  SURVIVOR_RULES,
  difficultyLabel,
  parseDifficulty,
  shoveFatigue,
  shoveCooldown,
  weaponIndex,
  type DifficultyId,
  type WeaponId,
  MEDS,
  medIndex,
  unpackMeds,
  medSelect,
  medNext,
  medUseful,
  healAmount,
  MOUNT,
  TRAP_ST,
  SNATCHER,
  shoveReaches,
  PSTATUS,
  ANIM,
  ANIM_MED,
  SHEET_MOVE,
  FEAT,
  isSignature,
  isPillow,
  isRooter,
  headMult,
  ESPRESSO,
} from '../../shared/constants';
import {
  BPART,
  BFX,
  BOSS_TYPE,
  bossIdOf,
  sheepNum,
  sheepLit,
  type BossId,
} from '../../shared/bosses';
import { isIndoor, cellOf, type Level, type LootKind } from '../../shared/level';
import { CHAPTERS, getLevel, chapterNo } from '../../shared/chapters';
import {
  ESCORT_ST,
  CARRY_ST,
  SPLIT_ST,
  ESCORT,
  CARRY,
  SPLIT,
  QUIET_ST,
  RIDE_ST,
  VEHICLES,
  pushOut,
  aheadOf,
  carPose,
} from '../../shared/quests';
import {
  ZombieTable,
  type GameEvent,
  type HitClaim,
  type PlayerSnap,
  type RosterEntry,
  type ServerMsg,
} from '../../shared/protocol';
import type { PickupView, NoteView } from './world';
import type { MountAim } from './mounts';
import { wayPath, WAYFIND } from '../../shared/wayfind';
import { quatYXZ } from './geo';
import { readLocal } from './preferences';
import { presentation, chooseMode, type Presentation } from './gfxsettings';
import { panelTemplate, showTransition } from './panel-life';
import type { MateView, HelpView, SwitchView } from './hud-status';
import { Net } from './net';
import { ShootingRange } from './range';
import { draft, lobbyDraft, initLobby, chapterParts, chapterName } from './lobby';
import { isBossCue } from './view-events';
import { castShot, spreadDir, type AimBasis, type V3 } from './shots';
import { newRecoil, recoilKick, recoilSteer, recoilUpdate } from './recoil';
import { rangePanelHtml } from './rangepanel';
import { rangeLevel } from '../../shared/range';
import { t, tMsg, translatePage } from './i18n';
import { initGraphicsUi } from './gfxui';
import { TouchControls } from './touch';
import { TestRoomUi, testApi, type TestRoomDeps } from './testroom';
import { TestOverlay } from './testoverlay';
import { TESTROOM_CH, isTestRoom } from '../../shared/testroom';

translatePage();
const resetPanels = panelTemplate();

const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const RAD = 180 / Math.PI;

// -------------------------------------------------------------------- scene
const canvas = $<HTMLCanvasElement>('game');
function createCamera() {
  const camera = new pc.Entity('camera');
  camera.addComponent('camera', {
    fov: 74,
    nearClip: 0.08,
    farClip: 600,
    clearColor: new pc.Color(0.1, 0.07, 0.15),
  });
  app.root.addChild(camera);
  return camera;
}
let camera = createCamera();
// 74° vertical FOV (about 105° horizontal at 16:9). On wider screens, hold the horizontal angle
// instead so ultrawide monitors don't get a fish-eye view.
const FOV_V = 74,
  FOV_H_MAX = 2 * Math.atan(Math.tan((FOV_V * Math.PI) / 360) * (16 / 9));
const IRON_SIGHTS = { move: 0.65, spread: 0.5, zoom: 1.25, raiseTime: 0.15 };
/** How far a handheld gun has moved from the hip (0) to the eye (1). */
let ironSightBlend = 0;
/** The vertical FOV for this window (see fitFov). */
let baseFov = FOV_V;
function fitFov(): void {
  const aspect = (canvas.clientWidth || 16) / (canvas.clientHeight || 9);
  baseFov =
    aspect > 16 / 9 ? (2 * Math.atan(Math.tan(FOV_H_MAX / 2) / aspect) * 180) / Math.PI : FOV_V;
  camera.camera!.fov = baseFov;
}
fitFov();
window.addEventListener('resize', fitFov);
let carriage = view.install(camera);
let wantsPointerLock = false;
/** The browser may refuse capture just after Esc. The next gameplay input can try again. */
function lockPointer(): void {
  wantsPointerLock = true;
  const p = canvas.requestPointerLock() as Promise<void> | undefined; // older browsers return nothing
  p?.catch((e: unknown) => console.debug('pointer lock refused:', e));
}
let { gunMuzzle, zombieHorde } = view;
const cam = { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: -1, rot: new pc.Quat() };

let chapter = Math.max(
  0,
  Math.min(
    CHAPTERS.length - 1,
    Number(draft?.chapter ?? params.get('ch') ?? readLocal('chibi.ch') ?? 0) || 0,
  ),
);
let L: Level = getLevel(chapter);
let stage = view.start(L, camera);
let { fx, sfx, hud, vm, way, marks } = stage;
// Keep the roster, equipment indexes and inventory nicknames common.
// Prompts use the name printed on this player's active slot.
const gear = (w: (typeof WEAPONS)[number]) => ('gear' in hud ? hud.gear[w.id] : t(w.name));
const touchHints = () => presentation === 'realistic' && touch.enabled;
let { world, pieces, mounts, traps, flash } = stage.scenery();
if ('painting' in view) await view.painting?.after();
/** Metres from (x, y, z) to the nearest booby trap (a car's footprint or a nightlight), Infinity if none. */
function trapNear(x: number, y: number, z: number): number {
  let best = Infinity;
  for (const tr of L.def.traps) {
    if (Math.abs(y - tr.y) > 3) continue;
    const d =
      tr.kind === 'car'
        ? Math.hypot(
            Math.max(tr.tx * TILE - x, 0, x - (tr.tx + tr.w) * TILE),
            Math.max(tr.tz * TILE - z, 0, z - (tr.tz + tr.d) * TILE),
          )
        : Math.hypot(x - tr.x, z - tr.z);
    if (d < best) best = d;
  }
  return best;
}
/** Swap the rendered world when the room moves to another chapter. */
function loadChapter(ch: number): void {
  if (ch === chapter && L === getLevel(ch)) return;
  useLevel(getLevel(ch));
  chapter = ch;
}
function useLevel(next: Level): void {
  world.dispose();
  pieces.dispose();
  mounts.dispose();
  traps.dispose();
  L = next;
  ({ world, pieces, mounts, traps, flash } = stage.scenery(L));
  prewarmShaders(); // the new chapter's own materials (water, weather...), before anyone sees them
  me.mount = -1;
  way.clear();
  step = 0;
  qc = 0;
  doors = 0;
  qx = null;
  ch5.level(L);
  ch6.clear();
}
/** performance.now() (ms) from which Tab works again (docs/wayfinding-and-story-props.md). */
let wayReadyAt = 0;
function bindEffects() {
  // The perf panel's Audio rows (gfxui.ts) read app.stats.audio: live voices, NaN trips, context running.
  Object.assign(app.stats, { audio: sfx.perf });
  fx.hazards.onSplat = (x, y, z) => sfx.at(y).splat(x, z);
  fx.hazards.onCrackle = (x, y, z) => sfx.at(y).fireCrackle(x, z);
  fx.hazards.onRattle = (x, y, z) => sfx.at(y).rattle(x, z);
  fx.groundAt = (x, y, z) => L.floorBelow(x, y, z);
  // Walls (and floors) between you and a sound muffle it. A sound with no known floor is taken to be on the
  // floor nearest your own height there.
  if ('probe' in sfx) sfx.probe = (dx, dy, dz) => L.ray(cam.x, cam.y, cam.z, dx, dy, dz, 28, doors);
  sfx.occluded = (x, z, y) =>
    !L.hasLOS(cam.x, cam.y, cam.z, x, (y ?? L.floorBelow(x, cam.y - 0.4, z)) + 1, z, doors);
  // Radio chatter: crackle under each subtitle line and a sign-off when it ends; the speaker picks the handset.
  hud.onRadioLine = (who, text, sec) =>
    sfx.radioLine(who === t('Voice') ? 'voice' : who === t('Dot') ? 'dot' : 'team', sec, text, who);
  hud.onRadioEnd = (cleared) => sfx.radioEnd(!cleared);
  hud.onMedPick = (k) => {
    if (active()) pickMed(k);
  };
  hud.onThrowCycle = () => {
    if (active()) cycleThrowable();
  };
}
bindEffects();
const net = new Net();

// --------------------------------------------------------------------- state
const freshSurvivor = () => ({
  /**
   * `gy`: the floor height you stand on (follows stairs and ladders through `L.moveSlide`); `jy`: how far a
   * jump or knockback has lifted your feet off it; `y` = gy + jy, your feet (sent to the server, and the
   * camera rises from there according to your stance).
   */
  id: 0,
  x: L.def.spawns[0].x,
  y: L.def.spawns[0].y ?? 0,
  z: L.def.spawns[0].z,
  gy: L.def.spawns[0].y ?? 0,
  jy: 0,
  vx: 0,
  vz: 0,
  vy: 0,
  kx: 0,
  kz: 0,
  yaw: Math.PI,
  pitch: 0,
  hp: PLAYER.hp as number,
  st: PSTATE.ALIVE as number,
  respawn: 0,
  rev: 0,
  /**
   * Medical items carried (per kind, MEDS order), the one Q uses (Z picks the next; -1 = none carried), and
   * whether you are on your last legs (one more down is the end: Hot Cocoa is worth drinking even at full health).
   */
  meds: MEDS.map(() => 0),
  medSel: -1,
  lastLegs: false,
  weapon: 0,
  sighted: false,
  primary: -1,
  sidearm: 0,
  mag: WEAPONS.map((w) => w.mag),
  reserve: WEAPONS.map((w) => w.reserve),
  /** Close-in weapon (slot 3): weapon index, -1 = none. Armour points left; seconds until you can throw again. */
  melee: -1,
  armor: 0,
  throwCd: 0,
  /**
   * Throwables carried, how many of each kind in THROWABLES order (THROW_MAX in all), and which kind G throws (T switches).
   * `thrAt[k]`: when you last threw kind k: until the server's count catches up (or 3 s pass) its higher count is ignored.
   */
  thr: THROWABLES.map(() => 0),
  thrSel: 0,
  thrAt: THROWABLES.map(() => -99),
  /** Left mouse held with a throwable in hand: the arm is back and the arc is showing; letting go throws. */
  aiming: false,
  /** Left mouse has to be let go before it can wind up a throw (a shove cancelled one, or it was held while switching to the throwable). */
  aimBlock: false,
  /** Snap to the server's position on the next snapshot (a hold just ended). */
  snapPos: false,
  fireCd: 0,
  reloadT: 0,
  /** Seconds since the last shove, and shove fatigue (PLAYER.shoveMax). */ shoveRest: 99,
  shoveFat: 0,
  healT: 0,
  healLatch: false,
  slowT: 0,
  /** The aim offset your gun's recoil adds on top of `yaw` and `pitch` (client/src/recoil.ts). */
  recoil: newRecoil(),
  bloom: 0,
  trauma: 0,
  reviving: 0,
  onGround: true,
  crouched: false,
  /**
   * Held by zombie `pinBy` of type `pinType` (Charger pin, Snatcher lasso, Piggyback ride) since `pinAt`
   * (client clock): no moving, shooting or healing until 'unpin', bar a lasso's self-clear (see selfClear).
   * The server owns your position meanwhile: (pinX, pinZ) follows your own snapshot.
   */
  pinned: false,
  pinX: 0,
  pinY: 0,
  pinZ: 0,
  pinType: 0,
  pinBy: 0,
  pinAt: 0,
  /** Mounted gun you man (ChapterDef.mounts index, -1 = none): you stand at its seat and fire its gun. */ mount:
    -1,
  /**
   * PSTATUS bits from your snapshot, and seconds left knocked flat / under a sheet (set by the 'kd' / 'sheet' events,
   * counted down here). Knocked: no moving or acting. Sheet: SHEET_MOVE x speed, view covered (client/src/bosses.ts).
   */
  status: 0,
  kdT: 0,
  sheetT: 0,
  /** Being dragged toward (pullX, pullZ) at pullV m/s for pullT more seconds (a 'pull' event: a Snacker's inhale). */
  pullX: 0,
  pullZ: 0,
  pullV: 0,
  pullT: 0,
  /**
   * `buzzT`: seconds of Espresso buzz left by your own clock (started by your 'heal'; `buzzLie`: seconds it has disagreed
   * with the snapshot's PSTATUS.BUZZ, which wins after half a second). `holdUse`: the split switch (a pickup id) you are
   * holding E on, -1 = none, and `holdUseT`: seconds until the server is told again. `carryFrom`: the weapon in hand
   * when you picked a carry item up (-1: not carrying), back in hand when it leaves your shoulder.
   */
  buzzT: 0,
  buzzLie: 0,
  holdUse: -1,
  holdUseT: 0,
  carryFrom: -1,
});
const me = {
  ...freshSurvivor(),
  get scoped(): boolean {
    return this.sighted && !!WEAPONS[this.weapon].scope;
  },
};
/** Eye-height offset that eases a sudden floor change (a step onto a ledge) out of the camera; 0 on smooth stairs. */
let camDip = 0;
let crouchPose = 0;
let floorRoll = 0,
  stride = 0;
/** Put yourself at (x, z) on the floor at height y, feet down (spawn, teleport, checkpoint). */
function placeMe(x: number, y: number, z: number): void {
  me.x = x;
  me.z = z;
  me.gy = y;
  me.jy = 0;
  me.y = y;
  me.vy = 0;
  me.onGround = true;
  me.crouched = false;
  crouchPose = 0;
  camDip = floorRoll = 0;
  carriage?.reset();
}
const _mv = { x: 0, y: 0, z: 0 };
/** Slide yourself by (dx, dz) with collision; your floor height follows stairs and ladders. */
function slideMe(dx: number, dz: number): void {
  _mv.x = me.x;
  _mv.y = me.gy;
  _mv.z = me.z;
  L.moveSlide(_mv, dx, dz, PLAYER.radius, doors);
  me.x = _mv.x;
  me.z = _mv.z;
  me.gy = _mv.y;
}
/**
 * Where the eye points: your look plus the gun's recoil (client/src/recoil.ts). The camera, shots, the torch and a
 * mounted gun follow these; walking and your body keep `me.yaw`.
 */
const viewYaw = (): number => me.yaw + me.recoil.yaw;
const viewPitch = (): number => Math.max(-1.55, Math.min(1.55, me.pitch + me.recoil.pitch));
/** Current spread before bloom. */
function baseSpread(): number {
  const w = WEAPONS[me.weapon];
  const base = me.sighted ? (w.scope?.spread ?? w.spread * IRON_SIGHTS.spread) : w.spread;
  return base * (me.crouched ? PLAYER.crouchSpread : 1);
}
/** Walk speed multiplier from the equipped weapon, sights and crouch. */
function weaponMove(): number {
  const w = WEAPONS[me.weapon];
  const aim = me.sighted ? (w.scope?.move ?? IRON_SIGHTS.move) : 1;
  return w.move * aim * (me.crouched ? PLAYER.crouchMove : 1);
}
/** Ankles held by an Under-Bed (a pin by an isRooter zombie, PSTATUS.ROOTED): no walking, jumping, using or healing; everything else still works. */
const rooted = (): boolean => me.pinned && isRooter(me.pinType);
/** A carry item is on your shoulder (PSTATUS.CARRY): slow, sidearm only, no scope, no mounted gun. */
const carrying = (): boolean => (me.status & PSTATUS.CARRY) !== 0 && me.st === PSTATE.ALIVE;
/** An Espresso is working (ESPRESSO): faster feet, faster hands. */
const buzzing = (): boolean => me.buzzT > 0;
/** Seated in a Dream Wheel gondola (`PSTATUS.RIDE`): locomotion frozen, 360° aim/weapons/meds free. */
const onRide = (): boolean => (me.status & PSTATUS.RIDE) !== 0 && me.st === PSTATE.ALIVE;
/** Raising a handheld gun uses its scope if it has one. Rooted survivors can still aim. */
function canSight(): boolean {
  const slot = WEAPONS[me.weapon].slot;
  return (
    (slot === 'primary' || slot === 'sidearm') &&
    active() &&
    me.st === PSTATE.ALIVE &&
    me.reloadT <= 0 &&
    me.healT <= 0 &&
    !carrying() &&
    !knocked() &&
    (!me.pinned || rooted()) &&
    me.mount < 0
  );
}
function setSighted(on: boolean): void {
  if (on === me.sighted || (on && !canSight())) return;
  me.sighted = on;
  if (WEAPONS[me.weapon].scope) {
    sfx.scope(on);
    ch5.scope(on);
  }
}
/** A magnified view turns more slowly for the same mouse or touch movement. */
function sightLookScale(): number {
  if (me.scoped) return WEAPONS[me.weapon].scope!.sens;
  return 1 / (1 + ironSightBlend * (IRON_SIGHTS.zoom - 1));
}
/** Spread added by moving (scaled by speed) and by being in the air (WeaponDef.moving). */
function moveSpread(): number {
  const run = Math.min(1, Math.hypot(me.vx, me.vz) / PLAYER.speed);
  return WEAPONS[me.weapon].moving * (run + (me.onGround ? 0 : 1.5));
}
/** Everything that decides where the next shot can go: base, bloom from firing, and movement. */
const shotSpread = (): number => baseSpread() + me.bloom + moveSpread();
const roster = new Map<number, RosterEntry>();
/** This room's difficulty (from the welcome), for the survivor rules in messages. */
let roomCode = '';
let roomDiff: DifficultyId = 'normal';
/** "rescue in 30s" / "rescue at the next safe room" for a respawn time (SURVIVOR_RULES). */
const rescueIn = (secs: number): string =>
  Number.isFinite(secs) ? t('rescue in {s}s', { s: secs }) : t('rescue at the next safe room');
/** Teammates and zombies as the server reports them (drawn, eased, voiced). */
let actors = stage.actors(me, () => range !== null);
let { remotes, bossView, ch5, ch6 } = actors;
/** Snapshot `qx`: the active quest step's live numbers (shared/protocol.ts: escort [state, progress], split [progress, left, by] x 2), or null. */
let qx: number[] | null = null;
/** Fills in the [id] stubs of each snapshot's zombie list (see ZombieWire). */
const zombieTable = new ZombieTable();
let mates = remotes.mates,
  zeds = remotes.zeds;
let inGame = false,
  locked = false,
  ended = false;
/** The HoldGate stopping the holdout timer (snapshot `gt`), or null. */
let gate: [number, number, number] | null = null;
let doors = 0,
  step = 0,
  qc = 0,
  holdout = -1,
  serverState: 'play' | 'won' | 'lost' = 'play',
  debugServer = false;
/** The offline shooting range, while you are in it (it stands in for the server). */
let range: ShootingRange | null = null;
/** Testing Room (dev servers, docs/testing-room.md): its panel, console line and `window.__test` (client/src/testroom.ts). */
const testDeps: TestRoomDeps = {
  net,
  feed: (text) => hud.feed(text),
  me: () => ({
    id: me.id,
    x: me.x,
    y: me.gy,
    z: me.z,
    yaw: me.yaw,
    pitch: me.pitch,
    hp: me.hp,
    st: me.st,
    pinned: me.pinned,
    status: me.status,
  }),
  look: (yaw, pitch) => {
    me.yaw = yaw;
    me.pitch = pitch;
  },
  overlay: (on) => (testOverlay.on = on),
  unlock: () => {
    // Let the Testing Room own keyboard focus while typing. Ignore
    // any pending capture and clear held buttons in both HUDs.
    wantsPointerLock = false;
    releaseInputs();
    document.exitPointerLock();
  },
};
const testUi = new TestRoomUi(testDeps);
/** Testing Room debug overlay (hit spheres, weak spots, server shapes); off until 'overlay on' (client/src/testoverlay.ts). */
const testOverlay = new TestOverlay(app);
/** Seconds a Space press stays buffered: a tap shorter than a frame (between two updates) still jumps, as does one just before landing. */
const JUMP_BUFFER = 0.15;
let jumpBuf = 0;
let torchOn = true,
  sendT = 0,
  lookDX = 0,
  lookDY = 0,
  time = 0;
const keys = new Set<string>();
const mouse = { left: false };

// --------------------------------------------------------------------- input
let paused = true;
const active = () => inGame && !paused && !ended;
/** Desktop play can resume before the browser grants pointer lock again. */
const awaitingPointerLock = () => active() && !locked && !touch.enabled && !DEBUG;
/** A mouse event the browser made up from a recent tap (ignored: touch has its own handlers). */
const fromTouch = () => performance.now() - touch.lastTouch < 800;
function releaseInputs(): void {
  setSighted(false);
  keys.clear();
  mouse.left = false;
  touch.release();
}
function setPaused(on: boolean): void {
  paused = on;
  if (on) {
    wantsPointerLock = false;
    releaseInputs();
  }
  hud.pause(inGame && on && !ended);
  touch.show(inGame && !on);
}
document.addEventListener('keydown', (e) => {
  if (!inGame || e.repeat) return;
  if (e.code === 'Escape') {
    // Under pointer lock the browser handles Esc. Some browsers also deliver that opening press to the page.
    if (locked || ended || (DEBUG && !touch.enabled) || (paused && e.timeStamp <= hud.pauseAt))
      return;
    e.preventDefault();
    setPaused(!paused);
    return;
  }
  if (e.target instanceof HTMLInputElement) return;
  if (testUi.active && (e.code === 'Backquote' || e.code === 'Slash')) {
    e.preventDefault();
    testUi.openConsole(e.code === 'Slash');
    return;
  } // Testing Room console
  keys.add(e.code);
  if (!active()) return;
  if (awaitingPointerLock() && !e.metaKey && !e.ctrlKey && !e.altKey) lockPointer();
  if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
  pressKey(e.code);
});
/** A key (or the touch button standing for it) went down while taking input. */
function pressKey(code: string): void {
  if (code === 'Space' && me.mount < 0 && !onRide()) jumpBuf = JUMP_BUFFER;
  // Range: X clears the numbers. Weapons come off the rack; the number keys are the same slots as in a room.
  if (range && code === 'KeyX') {
    range.resetStats();
    hud.feed(t('Stats cleared'));
    return;
  }
  // Manning a mounted gun: E or Space lets go; the gun overheats instead of reloading, and nothing else is in reach.
  if (me.mount >= 0) {
    if (code === 'KeyE' || code === 'Space') letGo();
    else if (code === 'KeyF') {
      torchOn = !torchOn;
      sfx.dryFire();
    } else if (code === 'KeyM') {
      sfx.setMuted(!sfx.muted);
      hud.feed(t(sfx.muted ? 'Sound off' : 'Sound on'));
      hud.setMuted(sfx.muted);
    }
    return;
  }
  switch (code) {
    case 'KeyR':
      startReload();
      break;
    case 'Digit1':
      if (me.primary >= 0) switchWeapon(me.primary);
      break;
    case 'Digit2':
      switchWeapon(me.sidearm);
      break;
    case 'Digit3':
      if (me.melee >= 0) switchWeapon(me.melee);
      break;
    // 4 / 5 / 6: take a throwable in hand (hold left mouse to aim, release to throw). G throws one straight away.
    case 'Digit4':
    case 'Digit5':
    case 'Digit6': {
      const k = Number(code.slice(5)) - 4;
      if (me.thr[k] > 0) {
        me.thrSel = k;
        switchWeapon(THROWABLES[k]);
      }
      break;
    }
    case 'KeyG':
      throwIt();
      break;
    case 'KeyT':
      cycleThrowable();
      break;
    case 'KeyZ':
      pickMed(medNext(me.meds, me.medSel));
      break; // next medical item for Q
    case 'KeyF':
      torchOn = !torchOn;
      sfx.dryFire();
      break;
    case 'KeyM':
      sfx.setMuted(!sfx.muted);
      hud.feed(t(sfx.muted ? 'Sound off' : 'Sound on'));
      hud.setMuted(sfx.muted);
      break;
    case 'KeyE':
      interact();
      break;
    case 'Tab':
      findWay();
      break;
    case 'KeyV':
      shove();
      break;
    case 'KeyC':
      if (WEAPONS[me.weapon].scope) setSighted(!me.sighted);
      break;
    case 'KeyX':
      if (carrying()) {
        ch5ui.dropAskT = time;
        net.send({ t: 'dr' });
      }
      break;
  }
}
/** Make medical item `k` the one Q (touch: HEAL) uses: Z steps to the next, a tap on its chip picks it (not while one is half used). */
function pickMed(k: number): void {
  if (k < 0 || k === me.medSel || !(me.meds[k] > 0) || me.healT > 0) return;
  me.medSel = k;
  sfx.dryFire();
  hud.feed(
    t(touch.enabled ? '{item} ready — hold HEAL' : '{item} ready — hold Q', {
      item: t(MEDS[k].name),
    }),
  );
}
document.addEventListener('keyup', (e) => {
  releaseKey(e.code);
  if (e.code === 'Escape' && awaitingPointerLock()) {
    // Let the browser finish processing its unlock gesture before asking for capture.
    requestAnimationFrame(() => {
      if (awaitingPointerLock() && navigator.userActivation?.isActive) lockPointer();
    });
  }
});
function releaseKey(code: string): void {
  keys.delete(code);
  if (code === 'KeyQ') me.healLatch = false;
}
window.addEventListener('blur', () => {
  wantsPointerLock = false;
  if (awaitingPointerLock()) setPaused(true);
  else releaseInputs();
});
document.addEventListener('mousemove', (e) => {
  if (!locked && !(awaitingPointerLock() && e.target === canvas)) return;
  if (me.st === PSTATE.DEAD) return;
  const sens = 0.0023 * sightLookScale();
  me.yaw -= e.movementX * sens;
  me.pitch = Math.max(-1.5, Math.min(1.5, me.pitch - e.movementY * sens));
  recoilSteer(me.recoil, -e.movementY * sens, -e.movementX * sens);
  lookDX += e.movementX;
  lookDY += e.movementY;
});
document.addEventListener('mousedown', (e) => {
  if (!inGame || fromTouch()) return;
  sfx.unlock();
  if (!locked && !DEBUG) {
    if (!ended) lockPointer();
    if (!awaitingPointerLock() || e.target !== canvas) return;
  }
  if (e.button === 1) {
    if (active()) {
      e.preventDefault(); // middle-click normally starts browser autoscroll
      setSighted(!me.sighted);
    }
    return;
  }
  if (e.button === 0) mouse.left = true;
  if (e.button === 2 && me.mount < 0) shove();
});
document.addEventListener('mouseup', (e) => {
  if (e.button === 0 && !fromTouch()) mouse.left = false;
});
document.addEventListener('contextmenu', (e) => {
  if (inGame) e.preventDefault();
});
document.addEventListener(
  'wheel',
  (e) => {
    if (active()) cycleWeapon(e.deltaY > 0 ? 1 : -1);
  },
  { passive: true },
);
/** Next (dir 1) or previous (-1) of what you carry: primary, sidearm, close-in, throwables. */
function cycleWeapon(dir: 1 | -1): void {
  if (me.mount >= 0) return;
  const have = [
      me.primary,
      me.sidearm,
      me.melee,
      ...THROWABLES.filter((_, k) => me.thr[k] > 0),
    ].filter((w) => w >= 0),
    i = have.indexOf(me.weapon);
  if (have.length > 1) switchWeapon(have[(i + (dir > 0 ? 1 : have.length - 1)) % have.length]);
}

// Touch: buttons stand for keys ('Fire' for the left mouse button), drags turn the view.
const touch = new TouchControls({
  down(code) {
    sfx.unlock();
    if (code === 'Pause') {
      if (inGame && !ended) setPaused(true);
      return;
    }
    if (!active()) return;
    if (code === 'Fire') {
      mouse.left = true;
      return;
    }
    if (code === 'Cycle') {
      cycleWeapon(1);
      return;
    }
    keys.add(code);
    pressKey(code);
  },
  up(code) {
    if (code === 'Fire') mouse.left = false;
    else releaseKey(code);
  },
  look(dx, dy) {
    if (!active() || me.st === PSTATE.DEAD) return;
    const k = sightLookScale();
    me.yaw -= dx * k;
    me.pitch = Math.max(-1.5, Math.min(1.5, me.pitch - dy * k));
    recoilSteer(me.recoil, -dy * k, -dx * k);
    lookDX += dx / 0.0023;
    lookDY += dy / 0.0023; // the view model sways as for the same turn by mouse
  },
});

document.addEventListener('pointerlockchange', () => {
  const captured = document.pointerLockElement === canvas;
  if (locked === captured) return;
  // A request can finish after another Esc, a blur, or leaving the game.
  if (captured && (!wantsPointerLock || !inGame || ended)) {
    document.exitPointerLock();
    return;
  }
  locked = captured;
  if (locked) setPaused(false);
  else if (testUi.active && $('testpanel').contains(document.activeElement)) releaseInputs();
  else if (!DEBUG && !touch.enabled) setPaused(true);
  else releaseInputs();
});

// ------------------------------------------------------------------- weapons
/** The weapon in hand when you went down (-1: not down): back in hand when you get up. */
let downFrom = -1;
/** Put weapon `i` in hand without the alive-only checks of `switchWeapon` (going down, getting up). */
function equip(i: number): void {
  setSighted(false);
  ironSightBlend = 0;
  me.weapon = i;
  me.reloadT = 0;
  me.fireCd = Math.max(me.fireCd, 0.3);
  me.bloom = 0;
  me.aiming = false;
  me.aimBlock = mouse.left;
  vm.setWeapon(i);
  sfx.cancelReload();
  sfx.draw(i);
}
/**
 * Lassoed by a Snatcher you can still fight back (server/combat.ts selfClear has the last word): fire or
 * shove for SNATCHER.selfClear s after the grab, and shove whenever it is within reach in front of you.
 * No throws, meds, reloads or use meanwhile.
 */
function selfClear(shove: boolean): boolean {
  if (!me.pinned || me.pinType !== ZT.SNATCHER || me.st !== PSTATE.ALIVE || !active()) return false;
  if (time - me.pinAt < SNATCHER.selfClear) return true;
  return shove && snatcherInReach();
}
/** Your Snatcher is within your shove's reach and cone. */
function snatcherInReach(): boolean {
  const z = zeds.get(me.pinBy);
  return (
    !!z &&
    Math.abs(z.y - me.gy) <= MELEE_DY &&
    shoveReaches(z.x - me.x, z.z - me.z, me.yaw, ZTYPES[z.type].radius)
  );
}
/** Swallowed (PSTATUS.SWALLOWED): you can still shoot, only into what swallowed you (server/combat.ts onFire). */
function gutShooter(): boolean {
  return me.pinned && (me.status & PSTATUS.SWALLOWED) !== 0 && me.st === PSTATE.ALIVE && active();
}
/** Knocked flat ('kd'): nothing but looking around until you are back up. */
const knocked = (): boolean => me.kdT > 0;
/** Down but still fighting: not held by anything, sidearm in hand (the server takes those shots too). */
function downShooter(): boolean {
  return me.st === PSTATE.DOWN && !me.pinned && me.weapon === me.sidearm && active();
}
function switchWeapon(i: number): void {
  // Held (pinned, lassoed, ridden, swallowed) or knocked flat: what is in your hand stays there. (Rooted by an Under-Bed you may switch.)
  if (i === me.weapon || me.st !== PSTATE.ALIVE || (me.pinned && !rooted()) || knocked()) return;
  // Carrying (a carry step's drum): one hand free, so the sidearm and nothing else.
  if (carrying() && i !== me.sidearm) {
    hud.feed(t('Hands full — sidearm only while you carry (X to put it down)'));
    return;
  }
  equip(i);
  range?.resetStats(); // each weapon's numbers start clean
}

/** The weapon in hand when you manned a mounted gun: back in hand when you let go. */
let mountFrom = 0;
/** Where you stand to man mount `id` (MOUNT.seat m behind its pivot), on its floor. */
function seatOf(id: number): { x: number; y: number; z: number } {
  const m = L.def.mounts[id];
  return { x: m.x + Math.sin(m.yaw) * MOUNT.seat, y: m.y, z: m.z + Math.cos(m.yaw) * MOUNT.seat };
}
/** You took mount `id` (the server said so): stand at its seat facing its way, its gun in hand. */
function manMount(id: number): void {
  const m = L.def.mounts[id];
  if (!m) return;
  if (me.mount < 0) mountFrom = me.weapon;
  me.mount = id;
  me.aiming = false;
  const s = seatOf(id);
  placeMe(s.x, s.y, s.z);
  me.vx = me.vz = me.kx = me.kz = 0;
  me.yaw = m.yaw;
  me.pitch = 0;
  const wi = weaponIndex(m.kind);
  me.mag[wi] = WEAPONS[wi].mag;
  equip(wi);
  range?.resetStats();
  hud.feed(
    t(touchHints() ? 'On the {w} — tap Use to leave' : 'Manning the {w} — E or Space to let go', {
      w: gear(WEAPONS[wi]),
    }),
  );
}
/** You let go (or were knocked off): your own weapon back in hand. */
function leftMount(): void {
  if (me.mount < 0) return;
  me.mount = -1;
  const back = mountFrom,
    tk = THROWABLES.indexOf(back);
  const owned =
    back === me.primary || back === me.sidearm || back === me.melee || (tk >= 0 && me.thr[tk] > 0);
  const own = owned ? back : me.primary >= 0 ? me.primary : me.sidearm;
  // Downed on the gun: the sidearm is out (applyPlayers), and getting up brings back what you had before the gun.
  if (downFrom >= 0 && WEAPONS[downFrom]?.slot === 'mount') downFrom = own;
  if (me.st === PSTATE.ALIVE || WEAPONS[me.weapon]?.slot === 'mount')
    equip(me.st === PSTATE.DOWN ? me.sidearm : own);
}
function letGo(): void {
  if (me.mount >= 0) net.send({ t: 'm', id: -1 });
}

function startReload(): void {
  const w = WEAPONS[me.weapon];
  if (
    me.reloadT > 0 ||
    me.mag[me.weapon] >= w.mag ||
    me.reserve[me.weapon] <= 0 ||
    !(me.st === PSTATE.ALIVE || downShooter())
  )
    return;
  // Held: no reloading (swallowed you may: you can still fire from inside; rooted too). Knocked flat: not either.
  if ((me.pinned && !gutShooter() && !rooted()) || knocked()) return;
  setSighted(false);
  me.reloadT = w.reload;
  sfx.reload(me.weapon);
}

const _d: V3 = { x: 0, y: 0, z: 0 },
  _end: V3 = { x: 0, y: 0, z: 0 },
  _muz: V3 = { x: 0, y: 0, z: 0 };
const _v3 = new pc.Vec3();

/** Camera basis for a shot: forward (cam.f*), right (rx, rz) and up (ux, uy, uz). */
function aimBasis(): AimBasis {
  const yaw = viewYaw();
  const fwx = cam.fx,
    fwy = cam.fy,
    fwz = cam.fz,
    rx = Math.cos(yaw),
    rz = -Math.sin(yaw);
  const ux = -rz * fwy,
    uy = rz * fwx - rx * fwz,
    uz = rx * fwy;
  return { fwx, fwy, fwz, rx, rz, ux, uy, uz };
}

/**
 * Own tracers ([end x, y, z, width] each) and the grenade launched this frame, waiting for their
 * muzzle point. Shots are cast from the eye, but drawn from the gun: that needs this frame's camera
 * and first-person rig pose, which are only final after `updateCamera` and `vm.update`.
 */
const ownTracers: number[] = [];
let ownTracerKind = '';
let ownNade: Nade | null = null;
/** Draw this frame's own shots from the first-person gun's muzzle to where the eye ray ended. */
function flushOwnShots(): void {
  if (!ownTracers.length && !ownNade) return;
  vm.muzzleWorld(camera, _muz);
  const mx = _muz.x - cam.x,
    my = _muz.y - cam.y,
    mz = _muz.z - cam.z;
  for (let i = 0; i < ownTracers.length; i += 4) {
    _end.x = ownTracers[i];
    _end.y = ownTracers[i + 1];
    _end.z = ownTracers[i + 2];
    // Point-blank hits end nearer than the muzzle: no streak rather than one flying backwards.
    const ex = _end.x - cam.x,
      ey = _end.y - cam.y,
      ez = _end.z - cam.z;
    if (ex * mx + ey * my + ez * mz > mx * mx + my * my + mz * mz) {
      if (ownTracerKind === 'bubble') fx.bubbleShot(_muz, _end);
      else if (ownTracerKind === 'splash') fx.waterJet(_muz, _end);
      else {
        fx.tracer(_muz, _end, ownTracers[i + 3]);
        if (!i) marks.vapor(_muz, _end, ownTracers.length > 4 ? 1.31 : 1, false);
      }
    }
  }
  ownTracers.length = 0;
  ownTracerKind = '';
  if (ownNade) {
    ownNade.mx = mx;
    ownNade.my = my;
    ownNade.mz = mz;
    placeNade(ownNade);
    ownNade = null;
  }
}

/** Close-in swings and shoves only reach zombies whose floor is within this height of yours (m). */
const MELEE_DY = 1.6;
/**
 * Close-in swing: everything in the weapon's cone and reach, nearest first, up to its cleave. Same
 * rule as the server's check (server/combat.ts meleeHits), from where you stand and face.
 */
function swing(wi: number): void {
  const w = WEAPONS[wi],
    M = w.melee!;
  me.fireCd = (me.fireCd < -w.rate ? 0 : me.fireCd) + w.rate;
  const fxd = -Math.sin(me.yaw),
    fzd = -Math.cos(me.yaw);
  const near: { z: Zed; d: number }[] = [];
  // Swallowed: the swing lands in whatever has you.
  const gut = gutShooter() ? zeds.get(me.pinBy) : undefined;
  if (gut) near.push({ z: gut, d: 0 });
  else
    for (const z of zeds.values()) {
      const dx = z.x - me.x,
        dz = z.z - me.z,
        d = Math.hypot(dx, dz);
      if (
        d > M.reach + ZTYPES[z.type].radius ||
        (d > 0.6 && (dx * fxd + dz * fzd) / d < M.arc) ||
        Math.abs(z.y - me.gy) > MELEE_DY
      )
        continue;
      if (L.hasLOS(me.x, me.gy + 1.2, me.z, z.x, z.y + 1.2, z.z, doors)) near.push({ z, d }); // eye to eye, as the server checks
    }
  near.sort((a, b) => a.d - b.d);
  near.length = Math.min(near.length, M.cleave);
  const swingDir = { x: fxd, y: 0, z: fzd };
  let unlitSheep = near.length > 0;
  for (const { z } of near) {
    actors.strike(z.id, swingDir, false, 1, time);
    const p = { x: z.x, y: z.y + 0.9 * ZTYPES[z.type].scale, z: z.z };
    if (z.type === ZT.SHEEP && !sheepLit(z.aux)) {
      marks.hard(p, swingDir, 0.67, true);
      tipUnlitSheep();
    } else {
      unlitSheep = false;
      marks.wound(p, swingDir, 1.06, { type: z.type, kind: 'melee' });
    }
  }
  sendPos(); // the server checks the swing against where it has you facing: make that now
  net.send({
    t: 'f',
    w: wi,
    h: near.map(({ z }): [number, number, number] => [z.id, 1, 0]),
    e: [cam.x + cam.fx * M.reach, cam.y + cam.fy * M.reach, cam.z + cam.fz * M.reach],
  });
  vm.fire();
  actors.mirror?.use(wi);
  sfx.shoot(wi);
  if (near.length) {
    hud.hitmark(false, false, unlitSheep);
    sfx.meleeHit(w.dmg > 120);
    me.trauma = Math.min(1, me.trauma + w.shake);
  }
}

/** How many throwables you carry in all. */
const throwCount = (): number => me.thr.reduce((a, b) => a + b, 0);
/** The kind G throws (index into THROWABLES): the selected one, or the next kind you still have; -1 with empty pockets. */
function throwSel(): number {
  for (let i = 0; i < me.thr.length; i++) {
    const k = (me.thrSel + i) % me.thr.length;
    if (me.thr[k] > 0) {
      me.thrSel = k;
      return k;
    }
  }
  return -1;
}
/** Cycle which carried throwable G / THROW throws (and switch if holding a throwable). */
function cycleThrowable(): void {
  const carried = THROWABLES.map((_, k) => k).filter((k) => me.thr[k] > 0);
  if (!carried.length) return;
  const next = carried.find((k) => k > me.thrSel) ?? carried[0];
  if (next === me.thrSel && carried.length === 1 && heldThrowable() < 0) return;
  me.thrSel = next;
  sfx.dryFire();
  if (heldThrowable() >= 0) switchWeapon(THROWABLES[next]);
  else
    hud.feed(
      t(touchHints() ? '{item} ready — tap Throw' : '{item} ready — press G to throw', {
        item: gear(WEAPONS[THROWABLES[next]]),
      }),
    );
}
/** Empty your pockets (a fresh start, a new room). */
function clearThrowables(): void {
  me.thr.fill(0);
  me.thrAt.fill(-99);
  me.thrSel = 0;
  me.aiming = false;
}
/** The kind of throwable in your hand (index into THROWABLES), or -1 if you are holding something else. */
const heldThrowable = (): number =>
  WEAPONS[me.weapon].thrown ? THROWABLES.indexOf(me.weapon) : -1;
/** The direction a throw leaves the hand, into `_d`: where you look, with a little loft so a level throw still carries. */
function throwDir(): void {
  spreadDir(aimBasis(), 0, _d);
  _d.y += 0.16;
  const dl = Math.hypot(_d.x, _d.y, _d.z);
  _d.x /= dl;
  _d.y /= dl;
  _d.z /= dl;
}
/** Throw one of kind `k`. It flies like a launcher shell and claims its landing with 'g'. */
function doThrow(k: number): void {
  const wi = THROWABLES[k];
  throwDir();
  const first = launchNade(wi);
  net.send({ t: 'f', w: wi, h: [], e: first, n: nadeSeq });
  me.thr[k]--;
  me.thrAt[k] = time;
  me.throwCd = 0.9;
  vm.toss();
  actors.mirror?.use(wi);
  sfx.shoot(wi);
}
/** G: quick throw, without taking it in hand first (the kind in your hand if there is one, else the last one selected). */
function throwIt(): void {
  const k = heldThrowable() >= 0 ? heldThrowable() : throwSel();
  if (
    k < 0 ||
    me.thr[k] <= 0 ||
    me.throwCd > 0 ||
    me.st !== PSTATE.ALIVE ||
    (me.pinned && !rooted()) ||
    carrying() ||
    knocked() ||
    me.healT > 0 ||
    !active()
  )
    return;
  setSighted(false);
  me.aiming = false;
  doThrow(k);
}
/** The last one in your hand is gone: take out the other kind if you have it, else go back to a gun. */
function holster(): void {
  const k = throwSel();
  switchWeapon(k >= 0 ? THROWABLES[k] : me.primary >= 0 ? me.primary : me.sidearm);
}
const _arc: number[] = [];
/** While aiming: the path the throw will take (walls and floor only), dashed, with a ring where it lands. */
function drawAimArc(k: number): void {
  const wi = THROWABLES[k],
    B = WEAPONS[wi].blast!;
  throwDir();
  const ghost = {
    x: cam.x,
    y: cam.y,
    z: cam.z,
    vx: _d.x * B.speed,
    vy: _d.y * B.speed,
    vz: _d.z * B.speed,
    t: 0,
    w: wi,
  } as Nade;
  _arc.length = 0;
  for (let i = 0; i < 160; i++) {
    const done = flyNade(ghost, 1 / 40, false);
    if (ghost.t > 0.12) _arc.push(ghost.x, ghost.y, ghost.z); // starts a little way out, about where the hand lets go
    if (done) break;
  }
  fx.aimArc(_arc);
}
/**
 * A throwable in hand: holding left mouse winds up and shows the arc, letting go throws it. Being
 * grabbed, downed or shoving while aiming just lowers the arm. Returns false if you hold something else.
 */
function updateThrowAim(on: boolean): boolean {
  const k = heldThrowable();
  if (k < 0) {
    me.aiming = false;
    vm.setAim(false, true);
    return false;
  }
  if (!mouse.left) me.aimBlock = false;
  const ready =
    on && !me.aimBlock && me.thr[k] > 0 && me.fireCd <= 0 && me.throwCd <= 0 && me.healT <= 0;
  const wasAim = me.aiming;
  if (ready && mouse.left) me.aiming = true;
  else if (me.aiming) {
    me.aiming = false;
    if (ready) doThrow(k);
  }
  if (!wasAim && me.aiming && WEAPONS[THROWABLES[k]]?.id === 'duck') sfx.duckWind();
  // Out of this kind (and the throw has left the hand): put the empty hand away.
  if (me.thr[k] <= 0 && me.throwCd <= 0.5 && me.st === PSTATE.ALIVE) holster();
  // The hand is empty for a moment after a throw.
  vm.setAim(me.aiming, me.thr[k] > 0 && me.throwCd <= 0.5);
  if (me.aiming) drawAimArc(k);
  return true;
}

function fire(): void {
  const wi = me.weapon,
    w = WEAPONS[wi];
  if (me.fireCd > 0 || me.reloadT > 0 || me.healT > 0) return;
  // Held (swallowed, or in a lasso's self-clear window): no launcher or throw, as server/combat.ts onFire refuses
  // them. A dry click, no ammo spent, no shell or belly hit faked.
  if (me.pinned && !rooted() && (w.blast || w.slot === 'throw')) {
    sfx.dryFire();
    me.fireCd = 0.3;
    return;
  }
  if (w.melee) {
    swing(wi);
    return;
  }
  if (me.mag[wi] <= 0) {
    if (me.reserve[wi] > 0 && (!me.pinned || rooted())) startReload();
    else {
      sfx.dryFire();
      me.fireCd = 0.3;
    }
    return;
  }
  me.mag[wi]--;
  // Scheduled shot clock: keep this frame's leftover so auto fire holds its rate at any FPS
  // (resetting to `rate` lost up to a frame per shot: the SMG ran at ~12 rounds/s at 60 FPS).
  me.fireCd = (me.fireCd < -w.rate ? 0 : me.fireCd) + w.rate;
  const b = aimBasis();
  const spread = shotSpread();
  let first: [number, number, number] = [0, 0, 0];
  const hits = new Map<number, HitClaim>();
  let anyHead = false,
    landed = false,
    onlyUnlitSheep = true;
  if (gutShooter()) {
    onlyUnlitSheep = false;
    // Inside a Snacker: every pellet lands in it (the server checks you are in there and multiplies, BossDef.damage).
    hits.set(me.pinBy, [me.pinBy, w.pellets, 0, BPART.BELLY]);
    first = [me.x, me.y + PLAYER.eye, me.z];
    landed = true;
    const zd = zeds.get(me.pinBy);
    if (zd) {
      zd.chibi.punch = 1;
      actors.localHit(zd.id, BPART.BELLY, { x: me.x, y: me.y + 1, z: me.z });
    }
  } else if (w.blast) {
    onlyUnlitSheep = false;
    spreadDir(b, spread, _d);
    first = launchNade(wi);
  } else {
    for (let i = 0; i < w.pellets; i++) {
      onlyUnlitSheep = false;
      spreadDir(b, spread, _d);
      const shot = castShot<Zed>(L, doors, zeds.values(), cam, _d, w.range, w.pierce);
      _end.x = cam.x + _d.x * shot.t;
      _end.y = cam.y + _d.y * shot.t;
      _end.z = cam.z + _d.z * shot.t;
      // The end point the server gets: pellet 0's, unless another pellet lands nearer a booby trap (that's the one that hit it).
      if (
        i === 0 ||
        (w.pellets > 1 && trapNear(_end.x, _end.y, _end.z) < trapNear(first[0], first[1], first[2]))
      )
        first = [_end.x, _end.y, _end.z];
      if (i < 4) {
        ownTracerKind = w.id;
        ownTracers.push(_end.x, _end.y, _end.z, w.pellets > 1 ? 0.02 : w.pierce > 2 ? 0.05 : 0.032);
      }
      for (const hit of shot.hits) {
        const p = { x: cam.x + _d.x * hit.t, y: cam.y + _d.y * hit.t, z: cam.z + _d.z * hit.t };
        // A Tinpot's front: sparks and a clang, a quarter of the damage (the server works it out), and the bullet stops there.
        const zd = hit.zed,
          front = armoredFront(zd.type, zd.st, zd.ry, zd.x, zd.z, me.x, me.z);
        landed = true;
        if (front) {
          marks.hard(p, _d, w.pellets > 1 ? 0.52 : 1);
          remotes.tinpotTip();
          const e: HitClaim = hits.get(zd.id) ?? [zd.id, 0, 0];
          if (hit.head) e[2]++;
          else e[1]++;
          hits.set(zd.id, e);
          actors.strike(zd.id, _d, hit.head, 0.5, time);
          break;
        }
        // A boss weak spot (shared/bosses.ts BPART) gets its own entry: [id, hits, 0, part], keyed apart from the body's.
        const key = hit.part ? -(hit.zed.id * 8 + hit.part) : hit.zed.id;
        const e = hits.get(key) ?? (hit.part ? [hit.zed.id, 0, 0, hit.part] : [hit.zed.id, 0, 0]);
        // A head hit that is worth no more than a body hit (a Hardhat's helmet: headMult 1) reads as a body hit here; the claim still says head.
        const bonus = hit.head && headMult(hit.zed.type) > 1;
        const unlitSheep = hit.zed.type === ZT.SHEEP && !sheepLit(hit.zed.aux);
        if (!unlitSheep) onlyUnlitSheep = false;
        if (hit.head) {
          e[2]++;
          if (bonus && !unlitSheep) anyHead = true;
        } else e[1]++;
        hits.set(key, e);
        actors.strike(
          zd.id,
          _d,
          hit.head,
          unlitSheep ? 0.45 : 1,
          time,
          w.id === 'bubble' || w.id === 'splash',
        );
        actors.localHit(hit.zed.id, hit.part, p);
        if (isPillow(hit.zed.type)) sfx.at(hit.zed.y).feathers(p.x, p.z); // sound: a feather puff on impact (throttled in audio.ts; the server BFX.FEATHERS skips your own bullet hits)
        if (unlitSheep) {
          marks.hard(p, _d, 0.67, true);
          tipUnlitSheep();
        } else {
          const k = w.pellets > 1 ? 0.54 : bonus ? 1.13 : 0.91;
          marks.wound(p, _d, k, {
            type: zd.type,
            bonus,
            kind:
              hit.head && zd.type === ZT.HARDHAT
                ? 'helmet'
                : w.id === 'bubble' || w.id === 'splash'
                  ? 'liquid'
                  : 'normal',
          });
        }
      }
      if (!shot.hits.length && shot.t < w.range)
        marks.surface(_end, _d, w.pellets > 1 ? 0.747 : 1, w.id === 'bubble' || w.id === 'splash');
    }
  }
  if (landed) {
    hud.hitmark(anyHead, false, onlyUnlitSheep);
    sfx.hit(anyHead);
  }
  net.send({ t: 'f', w: wi, h: [...hits.values()], e: first, ...(w.blast ? { n: nadeSeq } : {}) });
  vm.fire();
  actors.mirror?.use(wi);
  sfx.shoot(wi);
  recoilKick(
    me.recoil,
    wi,
    (me.crouched ? RECOIL.crouch : 1) * (me.sighted || me.scoped ? RECOIL.sighted : 1),
  );
  me.bloom = Math.min(w.bloom[1], me.bloom + w.bloom[0]);
  me.trauma = Math.min(1, me.trauma + w.shake);
  if (me.mag[wi] === 0 && me.reserve[wi] > 0) startReload();
}

// ----------------------------------------------------------------- grenades
/**
 * Launcher grenades. Your own fly for real (walls, floor, ceilings, zombies) and claim their
 * impact with 'g' when they land; teammates' are a visual arc to the end point their 'shot'
 * predicted (the boom itself comes from the server's 'blast').
 */
interface Nade {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  w: number;
  mine: boolean;
  ox: number;
  oz: number;
  shell: pc.Entity;
  trail: number;
  /** Visual offset from the eye to the muzzle, eased out over the first moments of flight. */ mx: number;
  my: number;
  mz: number;
  /** Remote arcs: lifetime. */ life: number;
  /** Own grenades: sequence number sent with 'f' and echoed in the 'g' impact claim. */ seq: number;
}
let nadeSeq = 0;
const nades: Nade[] = [];
/** Launcher reserve an ammo pile tops up to. */
const LAUNCHER_PILE = 6;

/** Step a grenade by dt. Returns true when it hits something (position left on the near side). */
function flyNade(n: Nade, dt: number, hitZeds: boolean): boolean {
  const B = WEAPONS[n.w].blast!;
  const steps = Math.max(1, Math.ceil((Math.hypot(n.vx, n.vy, n.vz) * dt) / 0.35)),
    h = dt / steps;
  for (let i = 0; i < steps; i++) {
    n.vy -= B.grav * h;
    n.t += h;
    const mx = n.vx * h,
      my = n.vy * h,
      mz = n.vz * h,
      len = Math.hypot(mx, my, mz);
    // Walls, tall props, closed doors, the ground, floor slabs and ceilings along this step: stop just short of it.
    const hit = len > 1e-6 ? L.ray(n.x, n.y, n.z, mx / len, my / len, mz / len, len, doors) : len;
    if (hit < len) {
      const k = Math.max(0, hit - 0.04) / len;
      n.x += mx * k;
      n.y += my * k;
      n.z += mz * k;
      settleNade(n);
      return true;
    }
    const x = n.x + mx,
      y = n.y + my,
      z = n.z + mz;
    // Low props (barriers, benches, bushes) and water don't block sight, but a grenade under a metre up still hits them.
    const tx = cellOf(x),
      tz = cellOf(z);
    if (L.inBounds(tx, tz)) {
      const lv = L.storeyOf(y),
        nd = L.node(tx, tz, lv),
        base = lv * STOREY;
      if (
        L.def.solid[nd] &&
        !L.def.air[nd] &&
        L.def.doorCell[nd] < 0 &&
        y >= base - 0.05 &&
        y < base + 1
      )
        return true;
    }
    // Stair steps and ladders aren't in the ray's solid columns: dropping below a ramp's surface lands on it.
    if (L.levels > 1) {
      const nd = L.nodeAt(x, y, z),
        g = L.heightAt(nd, x, z);
      if (L.def.ramp[nd] && y < g && y > g - STEP_UP) {
        n.x = x;
        n.z = z;
        n.y = g + 0.06;
        return true;
      }
    }
    n.x = x;
    n.y = y;
    n.z = z;
    if (hitZeds)
      for (const zd of zeds.values()) {
        const T = ZTYPES[zd.type],
          r = T.radius * 1.2 + 0.2,
          dy = y - zd.y;
        if (
          dy > -0.3 &&
          dy < T.scale * 1.5 &&
          Math.abs(zd.x - x) < r &&
          Math.abs(zd.z - z) < r &&
          Math.hypot(zd.x - x, zd.z - z) < r
        )
          return true;
      }
    if (n.t >= B.fuse) return true;
  }
  return false;
}

/** A grenade that stopped just above a floor lies on it. */
function settleNade(n: Nade): void {
  const g = L.floorBelow(n.x, n.y + 0.1, n.z);
  if (n.y - g < 0.35 && n.y > g - 0.1) n.y = g + 0.06;
}

/** Fire a grenade along `_d` from the eye. Returns the predicted landing point (walls only) for teammates. */
function launchNade(wi: number): [number, number, number] {
  const B = WEAPONS[wi].blast!;
  const n: Nade = {
    x: cam.x,
    y: cam.y,
    z: cam.z,
    vx: _d.x * B.speed,
    vy: _d.y * B.speed,
    vz: _d.z * B.speed,
    t: 0,
    w: wi,
    mine: true,
    ox: me.x,
    oz: me.z,
    shell: fx.shell(WEAPONS[wi].id),
    trail: 0,
    mx: 0,
    my: 0,
    mz: 0,
    life: 0, // muzzle offset: flushOwnShots
    seq: ++nadeSeq,
  };
  const ghost = { ...n };
  for (let i = 0; i < 400 && !flyNade(ghost, 1 / 60, false); i++);
  nades.push(n);
  ownNade = n;
  placeNade(n);
  return [ghost.x, ghost.y, ghost.z];
}

function placeNade(n: Nade): void {
  const k = Math.max(0, 1 - n.t / 0.15);
  n.shell.setPosition(n.x + n.mx * k, n.y + n.my * k, n.z + n.mz * k);
  n.shell.lookAt(n.x + n.vx, n.y + n.vy, n.z + n.vz);
}

function boomFx(x: number, y: number, z: number, power: number): void {
  fx.blast({ x, y, z }, power);
  const d = Math.hypot(x - me.x, y - me.y, z - me.z);
  sfx.at(L.floorBelow(x, y, z)).blast(x, z, power);
  me.trauma = Math.min(1, me.trauma + (power < 1 ? 0.5 : 1) / (1 + d * 0.15));
}

function updateNades(dt: number): void {
  for (let i = nades.length - 1; i >= 0; i--) {
    const n = nades[i];
    let done: boolean;
    if (n.mine) done = flyNade(n, dt, true);
    else {
      n.vy -= WEAPONS[n.w].blast!.grav * dt;
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      n.z += n.vz * dt;
      n.t += dt;
      done = n.t >= n.life;
    }
    placeNade(n);
    n.trail -= dt;
    if (n.trail <= 0) {
      n.trail = 0.03;
      fx.trail(n.shell.getPosition());
    }
    if (!done) continue;
    fx.dropShell(n.shell);
    nades.splice(i, 1);
    if (!n.mine) continue;
    // Predict the boom locally; the server validates the claim and does the damage. A throwable
    // has no boom of its own: its fire or rattle comes back from the server.
    const B = WEAPONS[n.w].blast!;
    const power = Math.hypot(n.x - n.ox, n.z - n.oz) < B.arm ? 0.4 : 1;
    if (!WEAPONS[n.w].thrown) boomFx(n.x, n.y, n.z, power);
    net.send({ t: 'g', x: +n.x.toFixed(2), y: +n.y.toFixed(2), z: +n.z.toFixed(2), n: n.seq });
  }
}

/** Debug (`window.__game.give(i)`): hand yourself weapon `i` with full ammo. */
function debugGive(wi: number): void {
  const w = WEAPONS[wi];
  if (!w) return;
  if (w.slot === 'throw') {
    const k = THROWABLES.indexOf(wi);
    if (throwCount() < THROW_MAX) me.thr[k]++;
    me.thrSel = k;
    me.throwCd = 0;
    switchWeapon(wi);
    return;
  }
  if (w.slot === 'sidearm') me.sidearm = wi;
  else if (w.slot === 'melee') me.melee = wi;
  else me.primary = wi;
  me.mag[wi] = w.mag;
  me.reserve[wi] = w.reserve;
  switchWeapon(wi);
}

function clearNades(): void {
  for (const n of nades) fx.dropShell(n.shell);
  nades.length = 0;
  ownNade = null;
  ownTracers.length = 0;
}

function shove(): void {
  if (
    me.st !== PSTATE.ALIVE ||
    knocked() ||
    (me.pinned && !rooted() && !selfClear(true)) ||
    !active()
  )
    return;
  if (me.aiming) {
    me.aiming = false;
    me.aimBlock = true;
  } // a shove lowers a wound-up throw: let go and press again to aim
  // Same fatigue rule as the server (onShove), so a tired shove isn't shown and then ignored.
  const fat = shoveFatigue(me.shoveFat, me.shoveRest);
  if (me.shoveRest < shoveCooldown(fat)) return;
  setSighted(false);
  me.shoveFat = fat + 1;
  me.shoveRest = 0;
  if (fat < PLAYER.shoveMax && me.shoveFat >= PLAYER.shoveMax)
    hud.feed(t('Arms tired — shoves slow down for a moment'));
  if (me.pinned) sendPos(); // a self-clear shove is checked against where the server has you facing: make that now
  net.send({ t: 'v' });
  vm.shove();
  sfx.shove();
  // Predict the stagger squash locally so the shove feels instant.
  const fxd = -Math.sin(me.yaw),
    fzd = -Math.cos(me.yaw);
  for (const z of zeds.values()) {
    const dx = z.x - me.x,
      dz = z.z - me.z,
      d = Math.hypot(dx, dz);
    if (
      d < PLAYER.shoveRange + 0.4 &&
      d > 0.01 &&
      (dx * fxd + dz * fzd) / d > 0.3 &&
      Math.abs(z.y - me.gy) < MELEE_DY
    ) {
      z.chibi.punch = 1;
      if (z.type === ZT.FLOATIE) {
        ch6ui.floatieShoveAt = time;
        sfx.at(z.y).floatieBoing(z.x, z.z);
        marks.push?.({ x: z.x, y: z.y + 0.7, z: z.z }, true);
        if (time - ch6ui.floatieTipAt > 8) {
          ch6ui.floatieTipAt = time;
          hud.feed(t('Bounced off the Floatie! Shoot it instead of shoving'));
        }
      } else {
        marks.push?.({ x: z.x, y: z.y + 0.9, z: z.z }, false);
      }
    }
  }
}

// ------------------------------------------------------------- interactions
type Target =
  | { kind: 'revive'; mate: Mate }
  | { kind: 'pickup'; pv: PickupView; usable: boolean; text: string }
  | { kind: 'drop'; id: number; lootKind: LootKind; usable: boolean; text: string }
  | { kind: 'note'; nv: NoteView }
  | { kind: 'mount'; id: number; usable: boolean; text: string }
  /** A split step's switch (Step.pair[`index`], pickup `id`): thrown by holding E on it ('hu'). */
  | { kind: 'hold'; id: number; index: number; usable: boolean; text: string }
  | null;
let target: Target = null;

/** Supplies inside a burst room whose side door is still shut: no use prompt through its wall (the server refuses them anyway; the same for live rooms and duds). */
function shutInBurst(pickupId: number): boolean {
  for (const b of L.def.bursts)
    if (!(doors & (1 << b.door)) && b.supplies.includes(pickupId)) return true;
  return false;
}
function findTarget(): Target {
  if (me.st !== PSTATE.ALIVE || onRide()) return null;
  let best: Target = null,
    bestD = PLAYER.useRange;
  for (const m of mates.values()) {
    if (m.st !== PSTATE.DOWN) continue;
    const d = Math.hypot(m.x - me.x, m.y - me.gy, m.z - me.z);
    if (d < bestD) {
      bestD = d;
      best = { kind: 'revive', mate: m };
    }
  }
  if (best) return best;
  // The current step's own things (its machine, its items, a carry's drums, a split's switches) win the prompt over loot
  // and notes whenever they are in reach and roughly in view, however much nearer a plaster or an ammo pile lies.
  const sc0 = L.def.steps[step];
  let obj: Target = null,
    objD = PLAYER.useRange;
  const fwx = -Math.sin(me.yaw),
    fwz = -Math.cos(me.yaw);
  const inView = (x: number, z: number): boolean => {
    const dx = x - me.x,
      dz = z - me.z,
      d = Math.hypot(dx, dz);
    return d < 0.9 || (dx * fwx + dz * fwz) / d > 0.5;
  };
  const isObjective = (pk: { id: number; kind: string; group?: string }): boolean =>
    !!sc0 &&
    serverState === 'play' &&
    (pk.kind === 'obj'
      ? holdout < 0 && objectiveSwitch(sc0, pk.id)
      : pk.kind === 'item' &&
        pk.group === sc0.group &&
        (sc0.kind === 'collect' || sc0.kind === 'carry' || holdout >= 0));
  // Mounted guns: reach the pivot or the seat.
  for (const m of L.def.mounts) {
    if (Math.abs(m.y - me.gy) > 1.6) continue;
    const s = seatOf(m.id),
      d = Math.min(Math.hypot(m.x - me.x, m.z - me.z), Math.hypot(s.x - me.x, s.z - me.z) + 0.3);
    if (d >= Math.max(bestD, MOUNT.useRange)) continue;
    const name = gear(WEAPONS[weaponIndex(m.kind)]),
      taken = [...mates.values()].find((q) => q.mount === m.id && q.st === PSTATE.ALIVE);
    bestD = d;
    best = {
      kind: 'mount',
      id: m.id,
      usable: !taken && !carrying(),
      text: taken
        ? t('{who} is on the {w}', { who: taken.name, w: name })
        : carrying()
          ? t('Hands full — put down what you carry first (X)')
          : m.kind === 'splash'
            ? t('Man Splash Cannon')
            : t('Man the {w}', { w: name }),
    };
  }
  // Carry items lying where they were dropped (ch5view.ts): picked up like a pickup, where they lie.
  for (const [id, it] of ch5.carried) {
    const pv = world.pickups[id];
    if (!pv || it.state !== CARRY_ST.DROPPED) continue;
    const d = Math.hypot(it.x - me.x, it.y - me.gy, it.z - me.z),
      prime = d < objD && isObjective(pv.def) && inView(it.x, it.z);
    if (d >= bestD && !prime) continue;
    const item = t(pv.def.label ?? 'item'),
      fumble = time < ch5ui.fumbleT,
      free = !carrying() && !fumble;
    const cand: Target = {
      kind: 'pickup',
      pv,
      usable: free,
      text: fumble
        ? t('Knocked out of your hands — give it a second')
        : free
          ? t('Pick up {item}', { item })
          : t('Hands full — deliver the one you carry first'),
    };
    if (prime) {
      objD = d;
      obj = cand;
    }
    if (d < bestD) {
      bestD = d;
      best = cand;
    }
  }
  for (const dr of ch6.getDrops().values()) {
    const d = Math.hypot(dr.x - me.x, dr.y - me.gy, dr.z - me.z);
    if (d >= bestD) continue;
    const mk = medIndex(dr.kind);
    let usable = true,
      text = '';
    if (dr.kind === 'medkit') {
      usable = me.meds[0] < 1;
      text = t(usable ? 'Grab medkit' : 'Already carrying a medkit');
    } else if (mk > 0) {
      usable = me.meds[mk] < MEDS[mk].max;
      text = usable
        ? t('Take the {w}', { w: t(MEDS[mk].name) })
        : t('No room for more {w} ({n})', { w: t(MEDS[mk].name), n: MEDS[mk].max });
    } else if (dr.kind === 'armor') {
      usable = me.armor < ARMOR.max;
      text = t(usable ? 'Strap on a Pillow Vest' : 'Your Pillow Vest is still plump');
    } else if (dr.kind === 'ammo') {
      usable = me.primary >= 0;
      text = t(usable ? 'Refill ammo' : 'Ammo pile (pistol ammo is endless)');
    } else {
      const wi = weaponIndex(dr.kind as WeaponId),
        w = wi >= 0 ? WEAPONS[wi] : undefined;
      if (w?.slot === 'throw') {
        usable = throwCount() < THROW_MAX;
        text = usable
          ? t('Take the {w}', { w: gear(w) })
          : t('Pockets full ({n} throwables)', { n: THROW_MAX });
      } else if (w) {
        const cur = w.slot === 'sidearm' ? me.sidearm : w.slot === 'melee' ? me.melee : me.primary;
        if (cur === wi) {
          usable = w.slot === 'primary';
          text = t(usable ? 'Restock {w}' : 'Already carrying the {w}', { w: gear(w) });
        } else {
          text =
            cur >= 0
              ? t('Swap your {old} for the {w}', { old: gear(WEAPONS[cur]), w: gear(w) })
              : t('Take the {w}', { w: gear(w) });
        }
      } else {
        text = t('Pick up {item}', { item: t(dr.kind) });
      }
    }
    bestD = d;
    best = { kind: 'drop', id: dr.id, lootKind: dr.kind, usable, text };
  }
  for (const nv of world.notes) {
    const d = Math.hypot(nv.def.x - me.x, (nv.def.y ?? 0) - me.gy, nv.def.z - me.z);
    if (d < bestD) {
      bestD = d;
      best = { kind: 'note', nv };
    }
  }
  for (const pv of world.pickups) {
    if (pv.taken || !pv.shown || shutInBurst(pv.def.id)) continue;
    const d = Math.hypot(pv.def.x - me.x, (pv.def.y ?? 0) - me.gy, pv.def.z - me.z),
      prime = d < objD && isObjective(pv.def) && inView(pv.def.x, pv.def.z);
    if (d >= bestD && !prime) continue;
    const k = pv.def.kind;
    let usable = true,
      text = '';
    const mk = medIndex(k);
    if (k === 'medkit') {
      usable = me.meds[0] < 1;
      text = t(usable ? 'Grab medkit' : 'Already carrying a medkit');
    } else if (mk > 0) {
      usable = me.meds[mk] < MEDS[mk].max;
      text = usable
        ? t('Take the {w}', { w: t(MEDS[mk].name) })
        : t('No room for more {w} ({n})', { w: t(MEDS[mk].name), n: MEDS[mk].max });
    } else if (k === 'ammo') {
      usable = me.primary >= 0;
      text = t(usable ? 'Refill ammo' : 'Ammo pile (pistol ammo is endless)');
    } else if (k === 'obj') {
      if (holdout >= 0) continue;
      // A split step's switches are held, not pressed (Step.pair; snapshot qx has each one's progress).
      const sc = L.def.steps[step],
        index = sc?.kind === 'split' ? (sc.pair?.indexOf(pv.def.id) ?? -1) : -1;
      if (index >= 0) {
        const thrown = (qx?.[index * 3] ?? 0) >= 1,
          by = qx?.[index * 3 + 2] ?? 0,
          other = by && by !== me.id ? roster.get(by)?.name : undefined;
        // In a team, whoever threw the live switch can't work the other one (server/quests.ts; alone, they can).
        const barred =
          !thrown &&
          ch5ui.splitBy[1 - index] === me.id &&
          [...mates.values()].some((m) => m.st !== PSTATE.DEAD);
        const cand: Target = {
          kind: 'hold',
          id: pv.def.id,
          index,
          usable: !thrown && !other && !barred,
          text: thrown
            ? t('Thrown — now the other switch!')
            : other
              ? t('{who} is on this switch', { who: other })
              : barred
                ? t('You threw the other one — a teammate has to throw this')
                : t(pv.def.label ?? 'Throw the switch'),
        };
        if (prime) {
          objD = d;
          obj = cand;
        }
        if (d < bestD) {
          bestD = d;
          best = cand;
        }
        continue;
      }
      text =
        sc?.kind === 'ride' && sc.target === pv.def.id
          ? t('Board Dream Wheel')
          : t(pv.def.label ?? 'Use');
    } else if (k === 'item') {
      // A holdout's items only count once its timer is running. A carry step's (or a carry gate's) go on your shoulder, one at a time.
      const sc = L.def.steps[step],
        item = t(pv.def.label ?? 'item');
      const lug = sc?.kind === 'carry' || !!sc?.gates?.some((g) => g.carry !== undefined);
      usable = sc?.kind === 'collect' || sc?.kind === 'carry' || holdout >= 0;
      if (lug && usable && carrying()) {
        usable = false;
        text = t('Hands full — deliver the one you carry first');
      } else if (lug && usable && time < ch5ui.fumbleT) {
        usable = false;
        text = t('Knocked out of your hands — give it a second');
      }
      // A hold that already has every drum its gates want takes no more.
      else if (lug && usable && sc?.kind !== 'carry' && qc >= gateDrums(sc)) {
        usable = false;
        text = t('{item}: no more needed', { item });
      } else
        text = usable
          ? t('Pick up {item}', { item })
          : t('{item}: needed once the hold starts', { item });
    } else if (k === 'armor') {
      usable = me.armor < ARMOR.max;
      text = t(usable ? 'Strap on a Pillow Vest' : 'Your Pillow Vest is still plump');
    } else {
      const wi = weaponIndex(k as WeaponId),
        w = WEAPONS[wi],
        cur = w.slot === 'sidearm' ? me.sidearm : w.slot === 'melee' ? me.melee : me.primary;
      if (w.slot === 'throw') {
        usable = throwCount() < THROW_MAX;
        text = usable
          ? t('Take the {w}', { w: gear(w) })
          : t('Pockets full ({n} throwables)', { n: THROW_MAX });
      } else if (cur === wi) {
        usable = w.slot === 'primary';
        text = t(usable ? 'Restock {w}' : 'Already carrying the {w}', { w: gear(w) });
      } else
        text =
          cur >= 0
            ? t('Swap your {old} for the {w}', { old: gear(WEAPONS[cur]), w: gear(w) })
            : t('Take the {w}', { w: gear(w) });
    }
    const cand: Target = { kind: 'pickup', pv, usable, text };
    if (prime) {
      objD = d;
      obj = cand;
    }
    if (d < bestD) {
      bestD = d;
      best = cand;
    }
  }
  return obj ?? best;
}

function interact(): void {
  if (hud.noteOpen) {
    hud.note(null);
    return;
  }
  if (!target || knocked()) return;
  // (A split switch, kind 'hold', is held, not pressed: updateMe sends 'hu' while E is down on it.)
  // E on a split switch you may not work (you threw the other one, a teammate is on it): say why, since nothing else happens.
  if (target.kind === 'hold' && !target.usable) {
    hud.feed(target.text);
    sfx.dryFire();
  }
  if (target.kind === 'pickup' && target.usable) net.send({ t: 'u', id: target.pv.def.id });
  if (target.kind === 'drop') {
    if (target.usable) net.send({ t: 'u', id: target.id });
    else {
      hud.feed(target.text);
      sfx.dryFire();
    }
  }
  if (target.kind === 'mount' && target.usable) net.send({ t: 'm', id: target.id });
  if (target.kind === 'note') {
    hud.note(t(target.nv.def.title), t(target.nv.def.text));
    openNote = target.nv;
    world.setNoteRead(target.nv.def.id);
    sfx.pickup();
  }
}
let openNote: NoteView | null = null;

function onGot(pickupId: number): void {
  const pv = world.pickups[pickupId];
  const k = pv ? pv.def.kind : ch6.pickedKind(pickupId);
  if (!k) return;
  const mk = medIndex(k);
  if (mk >= 0) {
    // Count it now (the next snapshot confirms) so the tray and Q's pick are right at once.
    me.meds[mk] = Math.min(MEDS[mk].max, me.meds[mk] + 1);
    me.medSel = medSelect(me.meds, me.medSel);
    const others = me.meds.some((n, i) => i !== mk && n > 0);
    if (mk === 0)
      hud.feed(
        t(
          others
            ? 'Medkit grabbed — Z to pick it, hold Q to heal'
            : 'Medkit grabbed — hold Q to heal',
        ),
      );
    else
      hud.feed(
        t(others ? '{item}: {what} — Z picks, hold Q to use' : '{item}: {what} — hold Q to use', {
          item: t(MEDS[mk].name),
          what: t(MEDS[mk].blurb),
        }),
      );
    sfx.pickup();
    // On the range nothing bites: taking a healing item off the shelf leaves you hurt (and on your last legs) so there is something to treat.
    if (range && !MEDS[mk].boost && (me.hp > 40 || !me.lastLegs)) {
      me.hp = Math.min(me.hp, 40);
      me.lastLegs = true;
      rangeRegen.left = 0;
      hud.feed(t('Health set to 40 so you can try it'));
    }
  } else if (k === 'ammo') {
    if (me.primary >= 0) {
      // Launchers are a support tool: an ammo pile tops them up to 6 shells, not a full reserve.
      const w = WEAPONS[me.primary];
      me.reserve[me.primary] = w.blast
        ? Math.min(w.reserve, Math.max(me.reserve[me.primary], LAUNCHER_PILE))
        : w.reserve;
    }
    world.setTaken(pickupId, true); // spent for you; teammates can still use this pile
    hud.feed(t('Ammo topped up'));
  } else if (k === 'armor') {
    me.armor = ARMOR.max;
    hud.feed(t('Pillow Vest on — it soaks up half of every bite until it bursts'));
  } else if (k !== 'obj' && k !== 'item' && mk < 0) {
    const wi = weaponIndex(k as WeaponId),
      w = WEAPONS[wi];
    if (!range && L.stacks().has(pickupId)) world.setTaken(pickupId, true); // yours is taken; the rest of the stack is for teammates (the range rack never empties)
    if (w.slot === 'throw') {
      const tk = THROWABLES.indexOf(wi);
      if (throwCount() < THROW_MAX) me.thr[tk]++;
      if (throwCount() === 1) me.thrSel = tk;
      me.thrAt[tk] = -99;
      me.throwCd = 0;
      hud.feed(
        t(
          touchHints()
            ? 'Picked up the {w} — tap Throw'
            : 'Picked up the {w} — press {key} to hold it, hold left mouse to aim, release to throw',
          {
            w: gear(w),
            key: 4 + tk,
          },
        ),
      );
    } else {
      // A close-in weapon goes on your belt (3): it doesn't take your gun out of your hands.
      const had = w.slot === 'melee' && me.melee < 0 ? false : true;
      if (w.slot === 'sidearm') me.sidearm = wi;
      else if (w.slot === 'melee') me.melee = wi;
      else me.primary = wi;
      me.mag[wi] = w.mag;
      me.reserve[wi] = w.reserve;
      if (me.weapon === wi) me.reloadT = 0;
      else if (w.slot !== 'melee' || me.primary < 0) switchWeapon(wi);
      else if (!WEAPONS[me.weapon] || (me.weapon !== me.primary && me.weapon !== me.sidearm))
        switchWeapon(wi); // the one it replaced was in hand
      hud.feed(
        w.slot === 'melee'
          ? t(
              had
                ? 'Picked up the {w}'
                : 'Picked up the {w} — press 3 to swing it (quiet, never runs out)',
              { w: gear(w) },
            )
          : t('Picked up the {w}', { w: gear(w) }),
      );
    }
  }
  sfx.pickup();
}

// ------------------------------------------------------------------ entities
function syncRoster(list: RosterEntry[]): void {
  roster.clear();
  for (const r of list) roster.set(r.id, r);
  remotes.sync(list, me.id);
}

function applyPlayers(list: PlayerSnap[]): void {
  for (const p of list) {
    const [id, x, y, z, , , hp, st, , medkits, rev, , respawn] = p;
    if (id !== me.id) continue;
    if (st !== me.st) {
      if (st === PSTATE.DOWN) {
        setSighted(false);
        ch5ui.fumbleT = 0;
        hud.banner(t('You are down!'), true);
        sfx.down();
        sfx.cancelReload();
        me.reloadT = 0;
        // Down, you can still shoot: the sidearm comes out (whatever was in hand goes back on getting up).
        downFrom = me.weapon;
        if (me.weapon !== me.sidearm) equip(me.sidearm);
      } else if (st === PSTATE.ALIVE && me.st === PSTATE.DOWN) {
        const back = downFrom;
        downFrom = -1;
        const tk = THROWABLES.indexOf(back),
          owned =
            back === me.primary ||
            back === me.melee ||
            back === me.sidearm ||
            (tk >= 0 && me.thr[tk] > 0);
        if (back >= 0 && back !== me.weapon && owned) equip(back);
      } else downFrom = -1;
      vm.visible = st === PSTATE.ALIVE || st === PSTATE.DOWN;
    }
    me.hp = hp;
    me.st = st;
    me.rev = rev;
    me.respawn = respawn;
    me.meds = unpackMeds(medkits);
    me.medSel = medSelect(me.meds, me.medSel);
    me.armor = p[13] ?? 0;
    // Status bits (PSTATUS): the 'kd' / 'sheet' events set the timers; a snapshot catches one that was missed (a reconnect).
    const wasCarry = (me.status & PSTATUS.CARRY) !== 0;
    const wasRide = (me.status & PSTATUS.RIDE) !== 0;
    me.status = p[16] ?? 0;
    const nowRide = (me.status & PSTATUS.RIDE) !== 0;
    if (wasRide !== nowRide) {
      sfx.ride(nowRide);
      if (!nowRide) me.snapPos = true;
    }
    // A carry item went onto or off your shoulder (PSTATUS.CARRY): the sidearm comes out for as long as it is there, and
    // what you held before comes back after (down, the sidearm stays out and that weapon waits for you to get up).
    const nowCarry = (me.status & PSTATUS.CARRY) !== 0;
    if (nowCarry && !wasCarry) {
      me.carryFrom = me.weapon;
      if (me.weapon !== me.sidearm && me.st === PSTATE.ALIVE) equip(me.sidearm);
    } else if (!nowCarry && wasCarry) {
      const back = me.carryFrom,
        tk = THROWABLES.indexOf(back),
        owned =
          back === me.primary ||
          back === me.melee ||
          back === me.sidearm ||
          (tk >= 0 && me.thr[tk] > 0);
      me.carryFrom = -1;
      if (back >= 0 && owned) {
        if (me.st === PSTATE.DOWN) downFrom = back;
        else if (me.st === PSTATE.ALIVE && back !== me.weapon) equip(back);
      }
    }
    if (me.status & PSTATUS.KNOCKED && me.kdT <= 0) me.kdT = 0.2;
    if (me.status & PSTATUS.SHEET && me.sheetT <= 0) me.sheetT = 0.2;
    // The server decides who mans what: follow it if an event was missed (a reconnect, a restart).
    const mt = p[15] ?? -1;
    if (mt !== me.mount) {
      if (mt >= 0) manMount(mt);
      else leftMount();
    }
    // Just after a throw the snapshot may still count it: per kind, keep your own lower count until the server
    // agrees (or, after a few seconds, accept that the throw never counted and it is still yours).
    const thr = unpackThrowables(p[14] ?? 0);
    for (let k = 0; k < thr.length; k++)
      if (!(time - me.thrAt[k] < 3 && thr[k] > me.thr[k])) {
        me.thr[k] = thr[k];
        me.thrAt[k] = -99;
      }
    if (me.pinned || nowRide) {
      me.pinX = x;
      me.pinY = y;
      me.pinZ = z;
    }
    // A hold just ended: stand exactly where the server dragged you to.
    if (me.snapPos) {
      me.snapPos = false;
      placeMe(x, L.groundY(x, y, z), z);
    }
  }
  remotes.applyMates(list, me.id);
}

// -------------------------------------------------------------------- events
function onEvent(ev: GameEvent): void {
  switch (ev[0]) {
    case 'reset': {
      const [, ch, st, dm, taken, keep] = ev;
      remotes.clear();
      sfx.reset(); // sound: no loop or scheduled cue outlives the attempt (split clock, drum slosh, alarm bell, the Snorer's tell)
      // `through`: the next part of a chapter (keepGear with a map you were not on): you arrive with what you had, so
      // no ammo refill and your vest as it was. A checkpoint restart tops ammo up; a fresh map starts from the pistol.
      const through = !!keep && ch !== chapter;
      fx.clearGoo();
      me.pinned = false;
      me.shoveFat = 0;
      if (!through) me.armor = 0;
      me.throwCd = 0;
      me.mount = -1;
      me.status = 0;
      me.kdT = me.sheetT = me.pullT = 0;
      bossView.clear();
      testOverlay.clear();
      me.lastLegs = false; // the server forgets your downs on every reset (a restart, a new map, the walk into part 2)
      me.buzzT = 0;
      me.holdUse = -1;
      me.carryFrom = -1;
      setSighted(false);
      ch5.clear();
      ch6.clear();
      qx = null;
      ch5ui.splitBy[0] = ch5ui.splitBy[1] = 0;
      ch5ui.fumbleT = 0;
      ch5ui.inhales = 0;
      ch5ui.escSt.length = 0;
      resetCh6Ui();
      const newChapter = ch !== chapter;
      clearNades();
      loadChapter(ch);
      if (keep) {
        // Checkpoint restart: keep your gun, top the ammo back up. (Not when walking on into the next part.)
        if (!through)
          for (let i = 0; i < WEAPONS.length; i++) {
            me.mag[i] = WEAPONS[i].mag;
            me.reserve[i] = WEAPONS[i].reserve;
          }
        Object.assign(me, { reloadT: 0, vy: 0, jy: 0, y: me.gy, onGround: true, kx: 0, kz: 0 });
        if (WEAPONS[me.weapon]?.slot === 'mount') equip(me.primary >= 0 ? me.primary : me.sidearm);
      } else {
        Object.assign(me, {
          weapon: 0,
          primary: -1,
          sidearm: 0,
          melee: -1,
          mag: WEAPONS.map((w) => w.mag),
          reserve: WEAPONS.map((w) => w.reserve),
          reloadT: 0,
          vy: 0,
          jy: 0,
          y: me.gy,
          onGround: true,
          kx: 0,
          kz: 0,
          pitch: 0,
        });
        clearThrowables();
        vm.setWeapon(0);
      }
      ended = false;
      doors = dm;
      world.setDoors(dm, true);
      traps.rearm();
      for (const pv of world.pickups) world.setTaken(pv.def.id, false);
      for (const id of taken) world.setTaken(id, true);
      enterStep(st, false);
      if (!keep || newChapter) showIntro();
      else {
        hud.banner(t('Back to the checkpoint!'));
        hud.radio([], true);
      }
      hud.hideEnd();
      hud.pause(inGame && paused);
      break;
    }
    case 'dshape':
      testOverlay.shape(ev[1], ev[2], ev[3], ev[4], ev[5]);
      break; // Testing Room debug shape
    case 'tp':
      if (ev[1] === me.id) {
        placeMe(ev[2], ev[5] ?? 0, ev[3]);
        me.yaw = ev[4];
        me.vx = me.vz = 0;
      }
      break;
    case 'mount': {
      if (ev[1] === me.id) {
        if (ev[2] >= 0) manMount(ev[2]);
        else leftMount();
      } else if (ev[2] >= 0) {
        const m = mates.get(ev[1]),
          mk = L.def.mounts[ev[2]];
        if (m && mk)
          hud.feed(
            t('{who} is on the {w}', { who: m.name, w: gear(WEAPONS[weaponIndex(mk.kind)]) }),
          );
      }
      sfx.gate();
      break;
    }
    case 'msg':
      hud.feed(tMsg(ev[1]));
      break;
    case 'trap': {
      const tr = L.def.traps[ev[1]];
      traps.set(ev[1], ev[2]);
      if (tr && ev[2] === TRAP_ST.RING)
        hud.banner(
          tr.kind === 'car'
            ? t('CAR ALARM!')
            : tr.skin === 'alarm'
              ? t('SECURITY ALARM!')
              : t('NIGHTLIGHT!'),
          true,
        );
      break;
    }
    case 'traps':
      traps.setLive(ev[1] === 1);
      break;
    case 'heal':
      if (ev[1] === me.id) {
        // An Espresso heals nothing: it starts the buzz (your own clock; the snapshot's PSTATUS.BUZZ has the last word).
        const boost = MEDS[ev[2]]?.boost;
        if (boost) {
          me.buzzT = boost;
          me.buzzLie = 0;
          sfx.espresso();
          hud.feed(t('Espresso! Fast feet and fast hands for {s} s', { s: boost }));
        } else sfx.heal();
        if (MEDS[ev[2]]?.steady) me.lastLegs = false;
        if (range) rangeHeal(ev[2]);
      } else remotes.healed(ev[1]);
      break;
    case 'shot': {
      if (ev[1] === me.id) break;
      const m = mates.get(ev[1]);
      if (!m) break;
      _end.x = ev[3];
      _end.y = ev[4];
      _end.z = ev[5];
      const w = WEAPONS[ev[2]];
      const mt = m.mount >= 0 ? L.def.mounts[m.mount] : undefined;
      if (mt && w && m.st === PSTATE.ALIVE) {
        flash(m.mount, _muz, ev[2], m.pitch, m.ry);
      } else if (
        m.gun &&
        WEAPONS[m.gunW] &&
        (carriage ? m.gun.enabled && m.st !== PSTATE.DEAD : m.st === PSTATE.ALIVE)
      ) {
        // From the muzzle of the gun the chibi is holding (as posed last frame).
        const [gx, gy, gz] = gunMuzzle(WEAPONS[m.gunW].id);
        m.gun.getWorldTransform().transformPoint(_v3.set(gx, gy, gz), _v3);
        _muz.x = _v3.x;
        _muz.y = _v3.y;
        _muz.z = _v3.z;
      } else {
        // no gun shown (downed, or not built yet): roughly the hands
        _muz.x = m.x - Math.sin(m.ry) * 0.5;
        _muz.y = m.y + (m.st === PSTATE.DOWN ? 0.3 : 0.78);
        _muz.z = m.z - Math.cos(m.ry) * 0.5;
      }
      if (w && !w.blast) actors.peerStrike?.(w, _muz, _end, ev[6], time, ev[1]);
      if (w?.melee) {
        // A swing: no tracer, just the pose and the whoosh.
        actors.action(m.id, 'swung', ev[2]);
        sfx.at(m.y).shoot(ev[2], m.x, m.z);
        break;
      }
      // For handheld effects an articulated player can change pose on the
      // very frame of the event. Keep the impact and defer only its trail.
      const deferred = w && !w.blast && !mt && 'queueTrail' in actors ? actors : null;
      if (deferred && w) deferred.queueTrail(m.id, w, _muz, _end);
      else if (w?.blast) {
        // A visual arc to the predicted landing point; the boom arrives as 'blast'.
        const B = w.blast,
          dist = Math.hypot(_end.x - _muz.x, _end.y - _muz.y, _end.z - _muz.z);
        const life = Math.min(B.fuse, Math.max(0.05, dist / B.speed));
        nades.push({
          seq: 0,
          x: _muz.x,
          y: _muz.y,
          z: _muz.z,
          vx: (_end.x - _muz.x) / life,
          vy: (_end.y - _muz.y + 0.5 * B.grav * life * life) / life,
          vz: (_end.z - _muz.z) / life,
          t: 0,
          w: ev[2],
          mine: false,
          ox: 0,
          oz: 0,
          shell: fx.shell(w.id),
          trail: 0,
          mx: 0,
          my: 0,
          mz: 0,
          life,
        });
      } else if (w?.id === 'bubble') fx.bubbleShot(_muz, _end);
      else if (w?.id === 'splash') fx.waterJet(_muz, _end);
      else fx.tracer(_muz, _end, w?.pierce > 2 ? 0.05 : 0.03);
      if (w?.thrown) actors.action(m.id, 'tossed');
      else {
        actors.action(m.id, 'fired');
        if (!deferred && w?.id !== 'bubble' && w?.id !== 'splash')
          marks.vapor(_muz, _end, w?.pellets > 1 ? 1.31 : 1, true);
      }
      sfx.at(m.y).shoot(ev[2], m.x, m.z);
      break;
    }
    case 'shove': {
      const m = ev[1] === me.id ? undefined : mates.get(ev[1]);
      if (m) actors.action(m.id, 'shoved');
      if (ev[2]) actors.pushContacts?.(ev[1], ev[2], time);
      break;
    }
    case 'pk':
      world.setTaken(ev[1], true);
      ch6.take(ev[1]);
      break;
    case 'drop':
      ch6.drop(ev[1], ev[2], ev[3], ev[4], ev[5]);
      hud.feed(t('Tooth Fairy dropped {item}!', { item: lootLabel(ev[2]) }));
      break;
    case 'pop':
      ch6.pop(ev[1], ev[3] ?? 0, ev[2]);
      sfx.at(ev[3] ?? 0).floatiePop(ev[1], ev[2]);
      if (L.def.steps[step]?.kind === 'quiet' && (qx?.[1] ?? 0) === QUIET_ST.CALM)
        hud.feed(t('Floatie popped loudly!'));
      break;
    case 'splash':
      ch6.splash(ev[1], ev[3] ?? 0, ev[2]);
      sfx.at(ev[3] ?? 0).splash(ev[1], ev[2]);
      break;
    case 'wash':
      ch6.wash(ev[1], ev[2]);
      sfx.wash();
      break;
    case 'got':
      if (ev[1] === me.id) onGot(ev[2]);
      break;
    case 'loot':
      for (const id of ev[1]) world.setTaken(id, false);
      break;
    case 'last':
      if (ev[1] === me.id) {
        me.lastLegs = true;
        hud.banner(t("Last legs! One more down and you're out — find a medkit"), true);
        sfx.down();
      }
      break;
    case 'use': {
      world.setTaken(ev[2], true);
      const s = L.def.steps[step];
      const who = ev[1] === me.id ? t('You') : (roster.get(ev[1])?.name ?? t('Someone'));
      hud.feed(
        t('{a}: {b}', {
          a: who,
          b: t(L.def.pickups[ev[2]]?.label ?? 'used it').replace(/\s*[(（].*[)）]$/, ''),
        }),
      );
      sfx.gate();
      if (s?.hold) {
        hud.banner(t(s.big ? 'THE BIG HOLD ON! Man the guns!' : 'HOLD OUT!'), true);
        if (!s.horde) sfx.horde();
      } // with `horde` the server's 'horde' event (just before) already roared
      break;
    }
    case 'door': {
      doors = ev[2] ? doors | (1 << ev[1]) : doors & ~(1 << ev[1]);
      world.setDoors(doors);
      // The bridge, barrier and tunnel each have a spatial response.
      const d = L.def.doors[ev[1]],
        dx = d ? ((d.x0 + d.x1 + 1) / 2) * TILE : 0,
        dz = d ? ((d.z0 + d.z1 + 1) / 2) * TILE : 0,
        dy = (d?.lv ?? 0) * STOREY;
      if (d?.kind === 'bridge' && ev[2]) sfx.at(dy).drawbridge(dx, dz);
      else if (d?.kind === 'boom' && ev[2]) sfx.at(dy).boomGate(dx, dz);
      else if (d?.kind === 'boss' && ev[2] && 'releaseLoad' in fx && 'freight' in sfx) {
        fx.releaseLoad(d);
        sfx.freight(dx, dy, dz, d.z1 > d.z0);
      } else if (d?.kind !== 'side') sfx.gate(); // a burst-room door is heard through its 'burst' event
      break;
    }
    // A burst room just burst (nothing before this tells a live room from a dud): the door comes off, the crowd spills out.
    case 'burst': {
      const [, id, x, z, y, special] = ev;
      sfx.at(y).doorBurst(x, z, special === 1);
      hud.banner(t('BURST ROOM!'), true);
      // world.ts's door-break visual; optional until the renderer lands it, so this stays safe without it.
      const door = L.def.bursts[id]?.door;
      if (door !== undefined) world.breakDoor(door, id);
      break;
    }
    case 'step':
      enterStep(ev[1], true);
      break;
    // --- Chapter 5 quests (docs/ch5-contract.md). Looks: client/src/ch5view.ts; sounds: audio.ts.
    case 'esc': {
      const [, vid, st] = ev,
        v = L.def.vehicles[vid];
      ch5.escort(vid, st);
      ch5ui.escSt[vid] = st;
      const p = ch5.lead(vid);
      if (v && p) sfx.at(v.y).escort(st, p.x, p.z);
      if (st === ESCORT_ST.ARRIVED)
        hud.feed(
          t(v && v.cars.length > 1 ? 'The convoy made it through!' : 'The bus made it through!'),
        );
      break;
    }
    case 'cy': {
      const [, item, st, pid, x, z, y] = ev,
        was = ch5.item(item),
        mine = pid === me.id;
      ch5.carry(item, st, pid, x, z, y);
      const name = t(L.def.pickups[item]?.label ?? 'item'),
        who = mine ? t('You') : (roster.get(pid)?.name ?? t('Someone'));
      const at =
        st === CARRY_ST.DROPPED
          ? { x, z, y }
          : mine
            ? { x: me.x, z: me.z, y: me.gy }
            : (mates.get(pid) ?? L.def.pickups[item] ?? { x: me.x, z: me.z, y: me.gy });
      sfx.at(at.y ?? 0).carry(st, mine, at.x, at.z, L.def.pickups[item]?.group);
      // Knocked off your shoulder by a hard hit (not put down by you): your hands are no good for CARRY.fumble s (the server
      // refuses E). A drop from going down, a grab or a knockdown is no fumble: those cancel it ('pin', 'kd', down).
      if (
        st === CARRY_ST.DROPPED &&
        mine &&
        time - ch5ui.dropAskT > 1 &&
        me.st === PSTATE.ALIVE &&
        !me.pinned &&
        !knocked()
      )
        ch5ui.fumbleT = time + CARRY.fumble;
      if (st === CARRY_ST.HELD)
        hud.feed(
          mine
            ? t(
                touch.enabled
                  ? 'Carrying {item} — sidearm only, DROP puts it down'
                  : 'Carrying {item} — sidearm only, X to put it down',
                { item: name },
              )
            : t('{who} picked up {item}', { who, item: name }),
        );
      else if (st === CARRY_ST.DROPPED)
        hud.feed(
          mine
            ? t('You dropped {item}!', { item: name })
            : t('{who} dropped {item}', { who, item: name }),
        );
      else if (st === CARRY_ST.DONE) {
        const s = L.def.steps[step];
        hud.feed(
          t('{who} delivered {item} ({have}/{need})', {
            who,
            item: name,
            have: ev[4],
            need: s?.count ?? (gateDrums(s) || '?'),
          }),
        );
      } else if (was && was.state !== CARRY_ST.HOME)
        hud.feed(t('{item} is back where it was', { item: name }));
      break;
    }
    case 'sw': {
      const [, index, st, pid] = ev,
        s = L.def.steps[step],
        pk = L.def.pickups[s?.pair?.[index] ?? -1],
        mine = pid === me.id;
      ch5.sw(index, st, pid);
      // The window is the server's (6 s, or 30 s for a survivor with nobody else alive): this snapshot's qx has it.
      const who = mine ? t('You') : (roster.get(pid)?.name ?? t('Someone')),
        secs = Math.ceil(
          qx?.[index * 3 + 1] || (roster.size <= 1 ? SPLIT.soloWindow : SPLIT.window),
        );
      ch5ui.splitBy[index] = st === SPLIT_ST.LIVE ? pid : 0;
      if (pk)
        sfx
          .at(pk.y ?? 0)
          .splitSwitch(st, mine, pk.x, pk.z, st === SPLIT_ST.LIVE ? secs : undefined);
      // (The banner is short enough for one line; the feed keeps who it was, and the quest panel counts the window down.)
      if (st === SPLIT_ST.LIVE) {
        hud.banner(t('OTHER SWITCH — {s} s!', { s: secs }), true);
        hud.feed(t('{who} threw a switch — throw the other one! {s} s', { who, s: secs }));
      } else if (st === SPLIT_ST.BACK) hud.banner(t('Too slow — the switch sprang back'), true);
      else if (st === SPLIT_ST.DONE && index === 0) hud.feed(t('Both switches thrown!')); // (DONE comes once per switch: say it once)
      break;
    }
    case 'item': {
      const who = ev[1] === me.id ? t('You') : (roster.get(ev[1])?.name ?? t('Someone'));
      hud.feed(
        t('{who} found a {item} ({have}/{need})', {
          who,
          item: t(L.def.pickups[ev[2]]?.label ?? 'item'),
          have: ev[3],
          need: ev[4],
        }),
      );
      sfx.pickup();
      break;
    }
    case 'checkpoint':
      me.lastLegs = false;
      hud.banner(t('Checkpoint saved'));
      sfx.heal();
      break;
    // The corpse falls where the zombie is shown (its own y); ev[7] is the floor it died on.
    case 'zdie':
      remotes.kill(ev[1], ev[5] === 1, ev[6], time, doors);
      if (ev[6] === me.id) hud.hitmark(ev[5] === 1, true);
      break;
    case 'boom': {
      const y = ev[3] ?? 0,
        p = { x: ev[1], y: y + 0.9, z: ev[2] };
      fx.burst(p, 0xc8f25a, 26, 8, 0.22);
      fx.poof(p, 0xe9f76a, 10, 0.5);
      const d = Math.hypot(ev[1] - me.x, y - me.gy, ev[2] - me.z);
      sfx.at(y).boom(ev[1], ev[2]);
      me.trauma = Math.min(1, me.trauma + 1 / (1 + d * 0.2));
      // Up close the cloud would fill the view: its particles shrink near the eye, so the gas is a screen wash.
      hud.gas(Math.min(0.9, (4.5 - d) / 3));
      break;
    }
    case 'goo':
      if (ev[1] === me.id) hud.goo();
      break;
    case 'hurt':
      if (ev[1] !== me.id) {
        const m = mates.get(ev[1]);
        if (m) {
          m.chibi.punch = 0.8;
          const x = m.x - ev[3],
            z = m.z - ev[4],
            co = Math.cos(m.ry),
            si = Math.sin(m.ry);
          const gain = Math.min(0.94, 0.36 + ev[2] * 0.023) / Math.max(0.05, Math.hypot(x, z));
          if ('motion' in m.chibi)
            m.chibi.motion?.impact((x * co - z * si) * gain, (x * si + z * co) * gain, false);
          sfx.at(m.y).oof(m.x, m.z, roster.get(ev[1])?.look);
        }
        break;
      }
      {
        const dx = ev[3] - me.x,
          dz = ev[4] - me.z;
        const angle = Math.atan2(
          dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw),
          -dx * Math.sin(me.yaw) - dz * Math.cos(me.yaw),
        );
        hud.hurt(angle, ev[2], me.yaw);
        carriage?.hurt(angle, ev[2]);
        sfx.hurt(ev[2], angle);
        me.slowT = 0.35;
        me.trauma = Math.min(1, me.trauma + 0.25 + ev[2] * 0.02);
      }
      break;
    case 'down':
      if (ev[1] !== me.id) {
        hud.feed(t('{who} is down!', { who: roster.get(ev[1])?.name ?? t('A teammate') }));
        sfx.down();
      }
      break;
    case 'dead':
      hud.feed(
        ev[1] === me.id
          ? t('You are out — {rescue}', { rescue: rescueIn(SURVIVOR_RULES[roomDiff].respawn) })
          : t('{who} is out — {rescue}', {
              who: roster.get(ev[1])?.name ?? t('A teammate'),
              rescue: rescueIn(SURVIVOR_RULES[roomDiff].respawn),
            }),
      );
      break;
    case 'revived':
      if (ev[1] === me.id) {
        hud.banner(t(ev[2] === me.id ? 'You got yourself up!' : 'Back on your feet!'));
        sfx.heal();
      } else
        hud.feed(t('{who} was helped up', { who: roster.get(ev[1])?.name ?? t('A teammate') }));
      break;
    case 'blast':
      if (ev[1] !== me.id || ev[1] === 0) boomFx(ev[2], ev[3], ev[4], ev[5]);
      break;
    case 'kb':
      if (ev[1] === me.id) {
        me.kx = ev[2];
        me.kz = ev[3];
        me.vy = 4;
        me.onGround = false;
        me.trauma = 1;
        if (time - ch6ui.floatieShoveAt >= 0.4) {
          for (const z of zeds.values()) {
            if (
              z.type === ZT.FLOATIE &&
              Math.abs(z.y - me.gy) <= MELEE_DY &&
              Math.hypot(z.x - me.x, z.z - me.z) <= PLAYER.shoveRange + 1.2
            ) {
              sfx.at(z.y).floatieBoing(z.x, z.z);
              break;
            }
          }
        }
      }
      break;
    case 'horde':
      hud.banner(t('HORDE INCOMING!'), true);
      sfx.horde();
      break;
    case 'brute':
      hud.banner(ev[1] === 2 ? t('Two BRUTES approach…') : t('A BRUTE approaches…'), true);
      sfx.brute();
      break;
    case 'slam': {
      const y = ev[4] ?? 0,
        d = Math.hypot(ev[2] - me.x, y - me.gy, ev[3] - me.z);
      fx.burst({ x: ev[2], y: y + 0.6, z: ev[3] }, 0xffffff, 6, 4, 0.14, true, 0.35, 4);
      fx.poof({ x: ev[2], y: y + 0.3, z: ev[3] }, 0xd8cfe8, 7, 0.35);
      sfx.at(y).thud(ev[2], ev[3]);
      me.trauma = Math.min(1, me.trauma + 0.8 / (1 + d * 0.25));
      break;
    }
    case 'pin': {
      remotes.pin(ev[1], ev[2]);
      const type = zeds.get(ev[2])?.type ?? ZT.CHARGER;
      // An Under-Bed's grab (isRooter): you are rooted, not carried off. Your hands stay free, so a reload carries on.
      if (isRooter(type)) {
        const who = roster.get(ev[1])?.name ?? t('A teammate');
        if (ev[1] === me.id) {
          ch5ui.fumbleT = 0;
          Object.assign(me, {
            pinned: true,
            pinType: type,
            pinBy: ev[2],
            pinAt: time,
            pinX: ev[3],
            pinY: ev[5] ?? me.gy,
            pinZ: ev[4],
            kx: 0,
            kz: 0,
            vx: 0,
            vz: 0,
            healT: 0,
            trauma: 0.6,
          });
          hud.banner(t('ANKLES GRABBED! Keep shooting!'), true);
          sfx.rooted(true);
        } else {
          hud.banner(t('An Under-Bed has {who} by the ankle — shove them free!', { who }), true);
          hud.feed(t('An Under-Bed grabbed {who}!', { who }));
        }
        break;
      }
      if (ev[1] === me.id) {
        setSighted(false);
        ch5ui.fumbleT = 0;
        Object.assign(me, {
          pinned: true,
          pinType: type,
          pinBy: ev[2],
          pinAt: time,
          pinX: ev[3],
          pinY: ev[5] ?? me.gy,
          pinZ: ev[4],
          kx: 0,
          kz: 0,
          vx: 0,
          vz: 0,
          reloadT: 0,
          healT: 0,
          trauma: 1,
        });
        if (type === ZT.CHARGER) placeMe(ev[3], ev[5] ?? me.gy, ev[4]);
        hud.banner(
          t(
            type === ZT.SNATCHER
              ? 'LASSOED! Hang on…'
              : type === ZT.PIGGYBACK
                ? 'Something is on your back!'
                : type === ZT.SNACKER
                  ? 'SWALLOWED! Shoot your way out!'
                  : 'PINNED! Hang on…',
          ),
          true,
        );
      } else {
        const who = roster.get(ev[1])?.name ?? t('A teammate');
        if (type === ZT.SNACKER) {
          hud.banner(t('{who} was SWALLOWED — shoot the glowing belly!', { who }), true);
          hud.feed(t('The Midnight Snacker swallowed {who}!', { who }));
        } else if (type === ZT.SNATCHER) {
          hud.banner(t('{who} is LASSOED — shoot the Snatcher or shove them free!', { who }), true);
          hud.feed(t('A Snatcher is reeling {who} in!', { who }));
        } else if (type === ZT.PIGGYBACK) {
          hud.banner(t('A Piggyback is riding {who} — shove it off!', { who }), true);
          hud.feed(t('A Piggyback jumped on {who}!', { who }));
        } else {
          hud.banner(t('{who} is PINNED — shoot the Charger!', { who }), true);
          hud.feed(t('A Charger slammed {who} into a wall!', { who }));
        }
      }
      if (type === ZT.SNATCHER) {
        const zd = zeds.get(ev[2]);
        sfx.at(zd?.y ?? ev[5] ?? 0).snatch(zd?.x ?? ev[3], zd?.z ?? ev[4]);
      } else sfx.down();
      break;
    }
    case 'unpin':
      remotes.unpin(ev[1]);
      if (ev[1] === me.id && me.pinned && isRooter(me.pinType)) {
        me.pinned = false;
        sfx.rooted(false);
        if (me.st === PSTATE.ALIVE) hud.feed(t('Your ankle is free!'));
        break;
      }
      if (ev[1] === me.id) {
        me.pinned = false;
        me.snapPos = me.pinType !== ZT.CHARGER;
        if (me.st === PSTATE.ALIVE)
          hud.feed(
            t(
              me.pinType === ZT.SNATCHER
                ? 'Free from the Snatcher!'
                : me.pinType === ZT.PIGGYBACK
                  ? 'The Piggyback is off you!'
                  : me.pinType === ZT.SNACKER
                    ? 'Spat out!'
                    : 'Free from the Charger!',
            ),
          );
      }
      break;
    case 'fire':
      fx.hazards.fire(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6] ?? 0);
      sfx.at(ev[6] ?? 0).fireStart(ev[2], ev[3]);
      break;
    case 'lure':
      fx.hazards.lure(ev[1], ev[2], ev[3], ev[4] ?? 0);
      break;
    case 'clang': {
      const zd = zeds.get(ev[1]);
      if (zd) {
        zd.chibi.punch = 0.5;
        sfx.at(zd.y).clang(zd.x, zd.z, zd.type);
        if (range === null && zd.type === ZT.TINPOT && Math.hypot(zd.x - me.x, zd.z - me.z) < 12)
          remotes.tinpotTip();
      }
      break;
    } // (a Hardhat's helmet pings the same way: no Tinpot tip for it)
    case 'armor':
      if (ev[1] === me.id) {
        sfx.armorHit();
        fx.burst(
          { x: cam.x + cam.fx * 0.8, y: cam.y - 0.35, z: cam.z + cam.fz * 0.8 },
          0xffffff,
          5,
          2,
          0.07,
          false,
          0.5,
          3,
        );
      } else {
        const m = mates.get(ev[1]);
        if (m) fx.burst({ x: m.x, y: m.y + 0.8, z: m.z }, 0xffffff, 5, 2.5, 0.07, false, 0.5, 3);
      }
      break;
    case 'weeper': {
      const zd = zeds.get(ev[1]);
      if (ev[2] === 1) {
        if (zd && Math.hypot(zd.x - me.x, zd.z - me.z) < 14)
          hud.banner(t('The Weeper is stirring — back away!'), true);
      } else {
        if (zd) {
          sfx.at(zd.y).weeperScream(zd.x, zd.z);
          me.trauma = Math.min(
            1,
            me.trauma + 0.6 / (1 + Math.hypot(zd.x - me.x, zd.z - me.z) * 0.1),
          );
        }
        hud.banner(
          ev[3] === me.id ? t('You woke the Weeper — RUN or shoot!') : t('The Weeper is awake!'),
          true,
        );
      }
      break;
    }
    case 'spit': {
      const [, , x0, z0, x1, z1, flight] = ev,
        y0 = ev[7] ?? 0,
        y1 = ev[8] ?? 0;
      fx.hazards.glob(x0, z0, x1, z1, flight, y0, y1);
      sfx.at(y0).spit(x0, z0);
      // Warn whoever is about to be gooed: the target spot is where they stand.
      if (
        Math.hypot(x1 - me.x, z1 - me.z) < 3.5 &&
        Math.abs(y1 - me.gy) < 2 &&
        me.st !== PSTATE.DEAD
      )
        hud.feed(t('Goo incoming — move!'));
      break;
    }
    case 'puddle':
      fx.hazards.puddle(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6] ?? 0);
      break;
    case 'sizzle':
      if (ev[1] === me.id) {
        sfx.sizzle(ev[3]);
        me.trauma = Math.min(1, me.trauma + 0.08);
      } else {
        const m = mates.get(ev[1]);
        if (m) m.chibi.punch = 0.4;
      }
      bossView.sizzle(ev[1], ev[3] ?? 0); // renderer: the puddle boils harder (and your view greens) as its damage ramps
      break;
    case 'ring': {
      const zd = zeds.get(ev[1]);
      const d = zd ? Math.hypot(zd.x - me.x, zd.z - me.z) : 20;
      hud.banner(t('ALARM CLOCK! Shoot it — {s} s!', { s: ALARM.ringTime }), true);
      hud.feed(t('An Alarm Clock is ringing {m} m away', { m: Math.round(d) }));
      break;
    }
    case 'alarm': {
      hud.banner(t('The alarm rang out — sleepers incoming!'), true);
      sfx.alarmOut();
      fx.burst({ x: ev[2], y: (ev[4] ?? 0) + 1.4, z: ev[3] }, 0xffd43b, 10, 5, 0.16, true, 0.5, 2);
      break;
    }
    // --- Specials and bosses (docs/boss-contract.md). Visuals: client/src/bosses.ts; sounds: audio.ts.
    case 'feat': {
      const [, kind, pid] = ev,
        mine = pid === me.id,
        who = mine ? t('You') : (roster.get(pid)?.name ?? t('A teammate'));
      const line =
        kind === FEAT.DEADSTOP
          ? '{who} DEADSTOPPED a Leaper!'
          : kind === FEAT.SKEET
            ? '{who} SKEETED a Leaper!'
            : kind === FEAT.LEVELED
              ? '{who} LEVELED a Charger!'
              : '{who} CROWNED the Weeper!';
      hud.feed(t(line, { who }));
      if (mine)
        hud.banner(
          t(
            kind === FEAT.DEADSTOP
              ? 'DEADSTOP!'
              : kind === FEAT.SKEET
                ? 'SKEET!'
                : kind === FEAT.LEVELED
                  ? 'LEVELED!'
                  : 'CROWNED!',
          ),
        );
      sfx.feat(kind, mine);
      break;
    }
    case 'kd': {
      const [, pid, secs] = ev;
      if (pid === me.id) {
        me.kdT = secs;
        if (secs > 0) {
          ch5ui.fumbleT = 0;
          setSighted(false);
          me.reloadT = 0;
          me.healT = 0;
          me.aiming = false;
          me.trauma = 1;
          sfx.cancelReload();
          sfx.knockdown();
          hud.banner(t('Knocked flat!'), true);
        }
      }
      bossView.knockdown(pid, secs);
      break;
    }
    case 'sheet': {
      const [, pid, secs, by] = ev;
      if (pid === me.id) {
        const was = me.sheetT > 0;
        me.sheetT = secs;
        if (secs > 0 && !was) {
          sfx.sheet(true);
          hud.banner(t('A sheet! Get a teammate to shove it off'), true);
        } else if (secs <= 0 && was) {
          sfx.sheet(false);
          if (by)
            hud.feed(
              t('{who} pulled the sheet off you', { who: roster.get(by)?.name ?? t('A teammate') }),
            );
        }
      }
      bossView.sheet(pid, secs, by);
      break;
    }
    case 'pull': {
      const [, pid, x, z, speed, secs] = ev;
      if (pid === me.id) {
        me.pullX = x;
        me.pullZ = z;
        me.pullV = speed;
        me.pullT = secs;
        if (secs > 0) sfx.pulled(secs);
      }
      bossView.pull(pid, x, z, speed, secs);
      break;
    }
    case 'heave': {
      const zd = zeds.get(ev[1]);
      if (zd) sfx.at(zd.y).heave(zd.x, zd.z);
      bossView.heave(ev[1], ev[2]);
      break;
    }
    case 'debris': {
      const [, zid, x0, y0, z0, x1, y1, z1, flight] = ev;
      bossView.debris(zid, x0, y0, z0, x1, y1, z1, flight);
      sfx.at(y1).debris(x1, z1, flight); // sound: the falling whistle, placed where it will land
      if (
        Math.hypot(x1 - me.x, z1 - me.z) < 3.5 &&
        Math.abs(y1 - me.gy) < 2 &&
        me.st !== PSTATE.DEAD
      )
        hud.feed(t('Incoming debris — move!'));
      break;
    }
    case 'crash': {
      const [, x, z, y, r] = ev;
      sfx.at(y).crash(x, z);
      me.trauma = Math.min(
        1,
        me.trauma + 0.7 / (1 + Math.hypot(x - me.x, y - me.gy, z - me.z) * 0.25),
      );
      bossView.crash(x, z, y, r);
      break;
    }
    case 'boss': {
      const id = bossIdOf(ev[1]);
      hud.banner(
        t(
          id === 'snacker'
            ? 'The MIDNIGHT SNACKER is hungry…'
            : id === 'nurse'
              ? 'The NIGHT NURSE is on her rounds…'
              : id === 'pillow'
                ? 'A PILLOW PILE shuffles closer…'
                : id === 'snorer'
                  ? 'The SNORER is blocking the tunnel…'
                  : id === 'sheep'
                    ? 'COUNTING SHEEP! Shoot the lit one!'
                    : 'The BELL RINGER wants quiet…',
        ),
        true,
      );
      sfx.bossArrive(ev[1]);
      bossView.arrive(ev[1], ev[2]);
      break;
    }
    case 'bfx': {
      const [, zid, kind, x, y, z, a, b] = ev,
        zd = zeds.get(zid);
      if (!isBossCue(kind)) break;
      sfx.at(y).bossFx(kind, zd?.type ?? -1, x, z, a === me.id, a, b);
      bossView.fx(zid, kind, x, y, z, a, b);
      // The Snorer's first inhales of an attempt: say what the bubble is for.
      if (kind === BFX.SNORE_INHALE && ch5ui.inhales < 2) {
        ch5ui.inhales++;
        hud.banner(t('Breathing in! Pop the bubble!'));
      }
      // Tooth Fairy (shared/bosses.ts BFX 70..72): steal/jostle, trip, and escape feedback.
      if (kind === BFX.TF_STEAL) {
        const mine = a === me.id,
          who = mine ? t('You') : (roster.get(a)?.name ?? t('A teammate'));
        if (b > 0) {
          if (mine) {
            hud.banner(t('Tooth Fairy stole your loot! Shove or drop her!'), true);
            hud.feed(t('A Tooth Fairy snatched your gear — catch her before she escapes!'));
          } else {
            hud.feed(t('A Tooth Fairy robbed {who} — drop her to recover the loot!', { who }));
          }
        } else {
          hud.feed(
            mine
              ? t('A Tooth Fairy bumped you (nothing to steal)')
              : t('A Tooth Fairy jostled {who}', { who }),
          );
        }
      } else if (kind === BFX.TF_TRIP) {
        const mine = a === me.id,
          who = mine ? t('You') : (roster.get(a)?.name ?? t('A teammate'));
        hud.feed(t('{who} tripped the Tooth Fairy!', { who }));
      } else if (kind === BFX.TF_ESCAPE) {
        hud.feed(t('The Tooth Fairy escaped with the loot!'));
      }
      break;
    }
    case 'end': {
      ended = true;
      const board = (ev[4] ?? []).map(([id, kills]) => ({
        name: id === me.id ? t('You') : (roster.get(id)?.name ?? '???'),
        kills,
      }));
      // The server's pick of what comes next (shared/chapters nextChapter): the next map of this campaign, or, after its
      // last, the campaign's first again (chapter 1 for chapters 1-4, chapter 5's first map for the second campaign).
      const ni = ev[5] ?? -1,
        next = CHAPTERS[ni],
        looped = !!next && ni <= chapter;
      // A map that is one part of a longer chapter (chapter 5: CHAPTERS[i].no and .part) says so: "Part 1 of 2 complete!",
      // "Next: Snooze Button, part 2 of 2"; chapters 1-4 read as they always have.
      const cur = CHAPTERS[chapter],
        parts = chapterParts(chapter),
        lastPart = !cur?.part || cur.part >= parts;
      hud.showEnd(
        ev[1] === 1,
        ev[2],
        ev[3],
        board,
        ev[1] === 1
          ? next
            ? looped
              ? ni === 0
                ? t('Campaign complete! Back to chapter 1…')
                : t('Chapter {n} complete! Back to {title}…', {
                    n: cur?.no ?? next.no,
                    title: chapterName(ni),
                  })
              : next.part
                ? t('Next: {title} — {sub}', { title: chapterName(ni), sub: t(next.subtitle) })
                : t('Next: Chapter {n} — {title}', { n: chapterNo(ni), title: t(next.title) })
            : ''
          : t('Back to the last checkpoint (or the chapter start)…'),
        cur?.part ? t('Chapter {n} · {title}', { n: cur.no, title: chapterName(chapter) }) : '',
        cur?.part && !lastPart ? t('Part {p} of {of} complete!', { p: cur.part, of: parts }) : '',
      );
      hud.pause(false);
      if (ev[1] === 1) sfx.win();
      else sfx.lose();
      break;
    }
    default:
      ev satisfies never;
  }
}

net.onMessage = (m: ServerMsg) => {
  switch (m.t) {
    case 'w':
      loadChapter(m.ch);
      // Testing Room: panel, console and window.__test (dev servers only; the server refuses the commands elsewhere).
      testUi.show(isTestRoom(m.ch));
      if (isTestRoom(m.ch)) Object.assign(window, { __test: testApi(testUi, testDeps) });
      me.id = m.id;
      placeMe(m.x, m.y ?? 0, m.z);
      // A new room starts you with the pistol only, whatever you carried in the last one.
      Object.assign(me, {
        weapon: 0,
        primary: -1,
        sidearm: 0,
        melee: -1,
        armor: 0,
        pinned: false,
        mount: -1,
        sighted: false,
        buzzT: 0,
        holdUse: -1,
        carryFrom: -1,
      });
      ch5.clear();
      ch6.clear();
      qx = null;
      ch5ui.escSt.length = 0;
      ch5ui.splitBy[0] = ch5ui.splitBy[1] = 0;
      resetCh6Ui();
      clearThrowables();
      vm.setWeapon(0);
      for (const pv of world.pickups) world.setTaken(pv.def.id, false);
      for (const id of m.taken) world.setTaken(id, true);
      doors = m.doors;
      world.setDoors(doors, true);
      traps.rearm();
      (m.tr ?? []).forEach((s, i) => traps.set(i, s, true));
      traps.setLive(m.ton !== 0);
      debugServer = m.debug === 1;
      enterStep(m.step, false);
      showIntro();
      history.replaceState(history.state, '', `${location.pathname}${location.search}#${m.room}`);
      roomDiff = parseDifficulty(m.diff ?? 'normal');
      roomCode = m.room;
      hud.setRoom(m.room, difficultyLabel(roomDiff));
      enterGame();
      break;
    case 'ro':
      syncRoster(m.players);
      break;
    case 'err':
      lobby.message(tMsg(m.msg));
      break;
    case 'sbx':
      testUi.reply(m);
      break;
    case 's':
      serverState = m.st;
      holdout = m.ho;
      qc = m.qc;
      qx = m.qx ?? null;
      ch5.vehicles(m.vh);
      ch6.ducks(m.dk);
      sfx.ducks(m.dk);
      setGate(m.gt ?? null);
      if (m.g !== doors) {
        doors = m.g;
        world.setDoors(doors);
      }
      for (const ev of m.ev) onEvent(ev);
      syncQuestView();
      applyPlayers(m.p);
      remotes.applyZombies(zombieTable.apply(m.z), time);
      break;
    default:
      m satisfies never;
  }
};
net.onClose = () => {
  if (!inGame) {
    lobby.setButtons(true);
    return;
  }
  retireSession();
  $('lobby').hidden = false;
  lobby.message(t('Disconnected from the server.'));
  lobby.setButtons(true);
  void lobby.refreshRooms();
};

// --------------------------------------------------------------------- lobby
function mountMenus(form?: ReturnType<typeof lobbyDraft>) {
  const lobby = initLobby(
    {
      net,
      sfx,
      params,
      chapter: () => chapter,
      level: () => L,
      loadChapter,
      inGame: () => inGame,
    },
    form,
  );
  $('pause').addEventListener('mousedown', () => {
    if (!fromTouch()) lockPointer();
  });
  // Touch mode: a tap on the dimmed backdrop (not the card) resumes.
  $('pause').addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && e.target === $('pause')) setPaused(false);
  });
  // The × and Resume buttons: a mouse press already bubbles up to the card's lockPointer; taps and keyboard activation land here.
  for (const id of ['pauseclose', 'resume'])
    $(id).addEventListener('click', () => {
      if (touch.enabled && fromTouch()) setPaused(false);
      else if (!locked) lockPointer();
    });
  // Graphics settings: the same section on the lobby card and (open) on the pause card.
  const graphics = initGraphicsUi(
    [
      { host: $('lobbygfx'), open: form?.settings },
      { host: $('pausegfx'), open: true },
    ],
    switchMode,
  );

  if ('menus' in stage) stage.menus();
  $('range').addEventListener('click', enterRange);
  // Testing Room: a lobby button on dev builds (or with ?debug), and `?testroom` joins one straight away.
  if (import.meta.env.DEV || DEBUG) {
    $('testroom').hidden = false;
    $('testroom').addEventListener(
      'click',
      () => void lobby.join({ room: '', create: true, ch: TESTROOM_CH, priv: true }),
    );
  }
  // Inside the pause card: don't let the card's own mousedown re-grab the pointer.
  $('leaverange').addEventListener('mousedown', (e) => e.stopPropagation());
  $('leaverange').addEventListener('click', leaveRange);
  return { lobby, graphics };
}
let { lobby, graphics } = mountMenus(draft);
if ((import.meta.env.DEV || DEBUG) && !draft && params.has('testroom'))
  void lobby.join({ room: '', create: true, ch: TESTROOM_CH, priv: true });
// Graphics changes are local. The socket, player, input, quest counters,
// timers, projectile simulation and app update loop never leave this module.
// Load code with the old view running, then replace the presentation between
// frames. No message handler can observe a half-mounted graph.
function capturePresentation() {
  const host = inGame ? 'pause' : 'lobby';
  const focus = document.activeElement;
  return {
    // Both camera nodes are direct children of the same app root. Copy
    // the source transform. Converting the float world matrix back to a
    // quaternion can shift the aim on every presentation change.
    position: camera.getLocalPosition().clone(),
    rotation: camera.getLocalRotation().clone(),
    fov: camera.camera!.fov,
    aa: view.graphics.quality.value.antialias,
    actors: remotes.capture(),
    boss: bossView.capture(),
    quest: ch5.capture(),
    field: ch6.capture(),
    hazards: fx.hazards.capture(),
    hands: vm.capture(),
    traps: traps.capture(),
    way: way.capture(),
    taken: world.pickups.filter((p) => p.taken).map((p) => p.def.id),
    notes: world.notes.filter((p) => p.read).map((p) => p.def.id),
    openNote: openNote?.def.id,
    shownStep: world.step,
    hud: hud.capture(),
    draft: lobbyDraft(),
    menu: {
      host,
      focus: focus instanceof HTMLSelectElement && focus.name === 'gfxmode',
      advanced: !!document.querySelector('#' + host + 'gfx .display-advanced[open]'),
      open:
        !inGame &&
        (!!$('optionsbox')
          ? $<HTMLDialogElement>('optionsbox').open
          : !!document.querySelector('#lobbygfx details[open]')),
      message: $('lobbymsg').textContent,
      disabled: $<HTMLButtonElement>('range').disabled,
    },
    // Last, after all fallible reads have succeeded.
    audio: sfx.retireAudio(),
  };
}
type PresentationState = ReturnType<typeof capturePresentation>;

// A construction failure can occur before all the bindings have been
// replaced. Only release objects that belong to the candidate in that case.
function currentBindings() {
  return { graphics, lobby, actors, stage, world };
}
function releaseScene(previous?: ReturnType<typeof currentBindings>) {
  if (graphics !== previous?.graphics) graphics.destroy();
  if (lobby !== previous?.lobby) lobby.dispose();
  if (stage !== previous?.stage) {
    if (previous) sfx.retireAudio();
    if ('leaveTitle' in stage) stage.leaveTitle();
    fx.clearGoo();
    vm.dispose();
  }
  if (actors !== previous?.actors) {
    bossView.clear();
    ch5.dispose();
    ch6.clear();
    remotes.clear();
    remotes.sync([], me.id);
  }
  selfBody?.chibi.dispose();
  selfBody = null;
  if (world !== previous?.world) {
    world.dispose();
    pieces.dispose();
    mounts.dispose();
    traps.dispose();
  }
}
function retireRenderer(previous?: ReturnType<typeof currentBindings>) {
  // The app root owns the world, both cameras, pooled effect nodes and
  // per-level overlays. Destroy children first, then the shared GPU caches.
  try {
    releaseScene(previous);
  } finally {
    for (const node of app.root.children.slice()) node.destroy();
    view.graphics.renderer.retire();
    resetPanels();
  }
}

function installPresentation(next: View, state: PresentationState, fail = false) {
  publishView(next, state.aa);
  camera = createCamera();
  camera.setLocalPosition(state.position);
  camera.setLocalRotation(state.rotation);
  camera.camera!.fov = state.fov;
  carriage = view.install(camera);
  ({ gunMuzzle, zombieHorde } = view);
  stage = view.start(L, camera);
  ({ fx, sfx, hud, vm, way, marks } = stage);
  ({ world, pieces, mounts, traps, flash } = stage.scenery());
  actors = stage.actors(me, () => range !== null);
  ({ remotes, bossView, ch5, ch6 } = actors);
  ({ mates, zeds } = remotes);
  bindEffects();
  $('lobby').hidden = inGame;
  ({ lobby, graphics } = mountMenus(state.draft));
  if (inGame && 'leaveTitle' in stage) stage.leaveTitle();
  // No enterStep, spawn, snapshot replay or simulation tick.
  world.setDoors(doors, true);
  if (state.shownStep >= 0) world.setStep(state.shownStep);
  for (const id of state.taken) world.setTaken(id, true);
  for (const id of state.notes) world.setNoteRead(id);
  openNote = state.openNote === undefined ? null : (world.notes[state.openNote] ?? null);
  remotes.sync([...roster.values()], me.id);
  remotes.restore(state.actors);
  ch5.restore(state.quest);
  ch6.restore(state.field);
  bossView.restore(state.boss);
  traps.restore(state.traps);
  fx.hazards.restore(state.hazards);
  vm.restore(state.hands);
  if (state.way) {
    way.show(state.way.path);
    way.update(state.way.elapsed);
  }
  for (const n of nades) {
    n.shell = fx.shell(WEAPONS[n.w].id);
    placeNade(n);
  }
  hud.show(state.hud.visible);
  hud.restore(state.hud);
  if (inGame) {
    if (range) {
      $('room').textContent = t('Shooting range');
      $('rangepanel').hidden = $('leaverange').hidden = false;
      rangeHtml = '';
    } else if (roomCode) hud.setRoom(roomCode, difficultyLabel(roomDiff));
    target = findTarget();
  }
  const { menu } = state;
  if (menu.disabled) lobby.setButtons(false);
  if (menu.message) lobby.message(menu.message);
  if (menu.open) {
    const options = $<HTMLDialogElement>('optionsbox');
    if (options) options.showModal();
    else $('lobbygfx').querySelector('details')!.open = true;
  }
  const settings = $(menu.host + 'gfx');
  const advanced = settings.querySelector<HTMLDetailsElement>('.display-advanced');
  if (advanced) advanced.open = menu.advanced;
  if (menu.focus) settings.querySelector<HTMLSelectElement>('select[name=gfxmode]')?.focus();
  sfx.adoptAudio(state.audio);
  hud.setMuted(sfx.muted);
  prewarmShaders();
  if (fail) throw Error('Simulated presentation failure');
}

let changingGraphics = false;
async function switchMode(mode: Presentation, fail = false) {
  if (changingGraphics || mode === presentation) return;
  changingGraphics = true;
  const original = view;
  const cover = showTransition();
  try {
    const next = await prepareView(mode);
    await cover.painted;
    const before = currentBindings();
    const state = capturePresentation();
    try {
      retireRenderer();
      installPresentation(next, state, DEBUG && fail);
    } catch (error) {
      console.warn('Reverting failed graphics change', error);
      if (view === next) retireRenderer(before);
      installPresentation(original, state);
      graphics.apply('failed');
      return;
    }
    graphics.apply(chooseMode(mode) ? 'ok' : 'unsaved');
  } catch (error) {
    console.warn('Could not change graphics', error);
    graphics.apply('failed');
  } finally {
    cover.close();
    changingGraphics = false;
  }
}

function enterGame(): void {
  if ('leaveTitle' in stage) stage.leaveTitle();
  inGame = true;
  ended = false;
  vm.visible = me.st === PSTATE.ALIVE || me.st === PSTATE.DOWN;
  $('lobby').hidden = true;
  hud.show(true);
  setPaused(!locked && !DEBUG && !touch.enabled);
  if (!DEBUG && !(touch.enabled && fromTouch())) lockPointer();
}
// ------------------------------------------------------------- shooting range
/** Shooting range: health still trickling back from Gummy Vitamins, and the rate (per second). The range has no server to do it. */
const rangeRegen = {
  left: 0,
  rate: 0,
  /** Fraction of a health point not yet handed over. */ frac: 0,
};
/** Shooting range: apply medical item `k` to yourself, by the same rules as a room on Normal. */
function rangeHeal(k: number): void {
  const med = MEDS[k];
  if (!med) return;
  me.hp = Math.min(PLAYER.hp, Math.ceil(me.hp + healAmount(k, me.hp, SURVIVOR_RULES.normal.heal)));
  if (med.regen > 0) {
    rangeRegen.left = Math.max(rangeRegen.left, med.regen);
    rangeRegen.rate = med.regen / med.over;
  }
}
/** Drop every zombie and corpse on screen (leaving or entering the range). */
function clearZeds(): void {
  remotes.clear();
  clearNades();
  fx.clearGoo();
}

/** An ended connection cannot own actors, audio loops or input in the
 * next session. Called only after closure or leaving offline practice.
 * Checkpoint changes use the separate server-driven reset with keepGear. */
function retireSession() {
  inGame = false;
  roomCode = '';
  setPaused(true);
  document.exitPointerLock();
  if (testUi.active) {
    testUi.show(false);
    Reflect.deleteProperty(window, '__test');
  }
  testOverlay.clear();
  bossView.clear();
  ch5.clear();
  ch6.clear();
  clearZeds();
  zombieTable.apply([]);
  syncRoster([]);
  selfBody?.chibi.dispose();
  selfBody = null;
  Object.assign(me, freshSurvivor());
  rangeRegen.left = rangeRegen.frac = 0;
  jumpBuf = lookDX = lookDY = ironSightBlend = 0;
  downFrom = -1;
  ownNade = null;
  ownTracers.length = 0;
  way.clear();
  wayReadyAt = 0;
  sfx.reset();
  openNote = null;
  target = null;
  hud.note(null);
  hud.hideEnd();
  hud.scope(false);
  hud.show(false);
  hud.pause(false);
  touch.show(false);
  loadChapter(lobby.pickedChapter());
}

/** Offline practice: no room or server; ShootingRange answers our messages locally. */
function enterRange(): void {
  sfx.unlock();
  const RANGE_PID = 1;
  clearZeds();
  syncRoster([]);
  useLevel(rangeLevel());
  const s = L.def.spawns[0];
  Object.assign(me, {
    id: RANGE_PID,
    vx: 0,
    vz: 0,
    kx: 0,
    kz: 0,
    yaw: Math.PI,
    pitch: 0,
    hp: PLAYER.hp,
    st: PSTATE.ALIVE,
    meds: MEDS.map(() => 0),
    medSel: -1,
    lastLegs: false,
    status: 0,
    buzzT: 0,
    buzzLie: 0,
    weapon: 0,
    primary: -1,
    sidearm: 0,
    melee: -1,
    armor: 0,
    mag: WEAPONS.map((w) => w.mag),
    reserve: WEAPONS.map((w) => w.reserve),
    reloadT: 0,
    pinned: false,
    shoveFat: 0,
  });
  placeMe(s.x, s.y ?? 0, s.z);
  clearThrowables();
  vm.setWeapon(0);
  range = new ShootingRange(L, RANGE_PID, (m) => net.onMessage(m));
  net.local = (m) => range?.handle(m);
  serverState = 'play';
  holdout = -1;
  gate = null;
  world.setDoors(0, true);
  enterStep(0, false);
  hud.radio([], true);
  const room = $<HTMLButtonElement>('room');
  room.textContent = t('Shooting range');
  room.onclick = null;
  $('rangepanel').hidden = false;
  $('leaverange').hidden = false;
  if (touchHints()) {
    hud.feed(t('Tap Use at the rack behind you. Pause to review your results.'));
  } else {
    hud.banner(t('Shooting range'));
    hud.feed(t('Take anything off the rack behind you (E): it never runs out'));
    hud.feed(
      t('1 2 3: gun / sidearm / close-in · 4 5 6: throwables · X: clear stats · Esc: leave'),
    );
  }
  enterGame();
}

function leaveRange(): void {
  if (!range) return;
  range = null;
  net.local = null;
  retireSession();
  $('rangepanel').hidden = true;
  $('leaverange').hidden = true;
  $('lobby').hidden = false;
  lobby.setButtons(true);
  void lobby.refreshRooms();
}

/** The range's numbers panel, rewritten only when it changes. */
function updateRangePanel(): void {
  if (!range) return;
  const html = rangePanelHtml(
    WEAPONS[me.weapon],
    range.stats,
    {
      move: weaponMove(),
      baseSpread: baseSpread(),
      shotSpread: shotSpread(),
    },
    gear(WEAPONS[me.weapon]),
  );
  if (html !== rangeHtml) {
    rangeHtml = html;
    $('rangepanel').innerHTML = html;
  }
}
let rangeHtml = '';

// `?room=X&step=N` (from the map viewer) joins straight away and jumps to that quest step on a dev server.
if (!draft && (DEBUG || params.has('step')) && params.has('room'))
  void lobby.join({ room: lobby.inviteCode, ch: chapter });

function showIntro(): void {
  if (isTestRoom(chapter)) return; // the Testing Room has no chapter card
  const d = L.def;
  const c = CHAPTERS[chapter];
  hud.intro(
    c?.no ?? chapterNo(chapter),
    t(d.title),
    t(d.subtitle),
    t(d.intro),
    c?.part ?? 0,
    chapterParts(chapter),
  );
}

/** A new quest step became active: update markers, play its radio lines. */
function enterStep(i: number, announce: boolean): void {
  step = i;
  qc = 0;
  qx = null;
  ch5.step();
  ch5ui.splitBy[0] = ch5ui.splitBy[1] = 0;
  resetCh6Ui();
  world.setStep(i);
  const s = L.def.steps[i];
  if (!s) return;
  hud.radio(
    s.radio.map(([who, line]): [string, string] => [t(who), t(line)]),
    true,
  );
  if (announce) {
    hud.flashObjective();
    sfx.pickup();
  }
  if (announce && s.kind === 'holdout' && s.big)
    hud.banner(t('THE BIG HOLD ON! Man the guns!'), true);
}

/** The HoldGate stopping the timer, if one is: its def. */
function stalledGate() {
  return gate ? (L.def.steps[step]?.gates?.[gate[0]] ?? null) : null;
}
/** Where a stalled HoldGate is dealt with: the middle of its area. (An item gate: the nearest item, see waypointTarget.) */
function gateSpot(): { x: number; z: number; y: number } | null {
  const a = stalledGate()?.area;
  return a
    ? {
        x: ((a.x0 + a.x1 + 1) / 2) * TILE,
        z: ((a.z0 + a.z1 + 1) / 2) * TILE,
        y: (a.lv ?? 0) * STOREY,
      }
    : null;
}
/** Snapshot `gt`: a HoldGate started or stopped holding the timer. Sound it, and say it big once. */
function setGate(g: [number, number, number] | null): void {
  const was = gate;
  gate = g;
  if (!!was === !!g) return;
  const at = gateSpot() ?? L.def.steps[step]?.at;
  if (g) {
    const def = stalledGate();
    hud.banner(t(def?.hud ?? 'TIMER STOPPED!'), true);
    if (at) sfx.at(at.y ?? 0).liftFault(at.x, at.z);
  } else if (holdout > 0 && at) sfx.at(at.y ?? 0).tramPower(at.x, at.z);
}

/** Where the quest marker should point right now (world metres; `y` = the floor height there). */
function waypointTarget(): { x: number; z: number; y?: number } | null {
  const s = L.def.steps[step];
  if (!s || serverState !== 'play') return null;
  const sg = stalledGate();
  // Chapter 5 kinds (docs/ch5-contract.md). Carry (a carry step, or a hold stalled on a carry gate): the delivery area
  // while you carry one, else the nearest item still to fetch (at home, or lying where it was dropped).
  // (With a drum on your shoulder during a hold whose timer is still running, the next carry gate's area: drums may be brought early.)
  const cg =
    sg?.carry !== undefined
      ? sg
      : holdout >= 0 && carrying()
        ? s.gates?.find((g) => g.carry !== undefined)
        : undefined;
  if (s.kind === 'carry' || cg) {
    const a = cg ? cg.area : s.area;
    if (carrying())
      return a
        ? {
            x: ((a.x0 + a.x1 + 1) / 2) * TILE,
            z: ((a.z0 + a.z1 + 1) / 2) * TILE,
            y: (a.lv ?? 0) * STOREY,
          }
        : s.at;
    let best: { x: number; z: number; y?: number } | null = null,
      bd = Infinity;
    for (const pv of world.pickups) {
      if (pv.def.kind !== 'item' || pv.def.group !== s.group) continue;
      const it = ch5.item(pv.def.id);
      if (it ? it.state !== CARRY_ST.DROPPED : pv.taken) continue; // delivered, or on someone's shoulder
      const at = it ?? pv.def,
        d = Math.hypot(at.x - me.x, (at.y ?? 0) - me.gy, at.z - me.z);
      if (d < bd) {
        bd = d;
        best = at;
      }
    }
    return best;
  }
  // Escort: the lead car, wherever it has got to.
  if (s.kind === 'escort' && s.vehicle !== undefined) {
    const p = ch5.lead(s.vehicle),
      v = L.def.vehicles[s.vehicle];
    return p && v ? { x: p.x, z: p.z, y: v.y } : s.at;
  }
  // Split: the nearer switch that still needs throwing (snapshot qx: progress 1 = thrown).
  if (s.kind === 'split' && s.pair) {
    let best: { x: number; z: number; y?: number } | null = null,
      bd = Infinity;
    s.pair.forEach((id, i) => {
      const pk = L.def.pickups[id];
      if (!pk || (qx?.[i * 3] ?? 0) >= 1) return;
      const d = Math.hypot(pk.x - me.x, (pk.y ?? 0) - me.gy, pk.z - me.z);
      if (d < bd) {
        bd = d;
        best = pk;
      }
    });
    return best;
  }
  if (sg?.area) return gateSpot();
  if (s.kind === 'collect' || sg?.items !== undefined) {
    let best: { x: number; z: number; y?: number } | null = null,
      bd = Infinity;
    for (const pv of world.pickups) {
      if (pv.def.kind !== 'item' || pv.def.group !== s.group || pv.taken) continue;
      const d = Math.hypot(pv.def.x - me.x, (pv.def.y ?? 0) - me.gy, pv.def.z - me.z);
      if (d < bd) {
        bd = d;
        best = pv.def;
      }
    }
    return best;
  }
  if (s.kind === 'ride') {
    if (onRide()) return null;
    if ((qx?.[0] ?? RIDE_ST.IDLE) === RIDE_ST.IDLE && s.target !== undefined)
      return L.def.pickups[s.target] ?? s.at;
    if (s.area && L.inRect(me.x, me.gy, me.z, s.area)) return null;
    return s.at;
  }
  if ((s.kind === 'reach' || s.kind === 'gather') && s.area && L.inRect(me.x, me.gy, me.z, s.area))
    return null;
  if (holdout >= 0 && s.kind !== 'holdout') return null;
  return s.at;
}

const _wp = new pc.Vec3(),
  _scr = new pc.Vec3(),
  _pin = { x: 0, y: 0, edge: false };
/** How far in from the top and bottom of the screen an edge-clamped marker stays (CSS px), clear of the HUD panels there. */
const PIN_TOP = 64,
  PIN_BOTTOM = 232;
/**
 * Where world point (x, y, z) lands on screen (CSS px), or pushed in to `m` px from the edge (`edge`) when it is
 * off-screen or behind you. Reuses one object: read it before the next call.
 */
function screenPin(x: number, y: number, z: number, m = 36): typeof _pin {
  _wp.set(x, y, z);
  // Use the same CSS rectangle as CameraComponent.worldToScreen.
  const { width: w, height: h } = app.graphicsDevice.clientRect;
  const ahead = (x - cam.x) * cam.fx + (y - cam.y) * cam.fy + (z - cam.z) * cam.fz;
  camera.camera!.worldToScreen(_wp, _scr);
  let sx = _scr.x,
    sy = _scr.y,
    edge = false;
  if (ahead <= 0.1) {
    sx = w - sx;
    sy = h - sy;
    edge = true;
  } // behind: mirror, then push to the edge
  // Clamped markers keep clear of the HUD panels: the objective and room chip along the top, health, medical items and
  // ammo along the bottom (PIN_TOP / PIN_BOTTOM px; less on a short screen so there is still a band to clamp to).
  const mt = Math.max(m, Math.min(PIN_TOP, h * 0.16)),
    mb = Math.max(m, Math.min(PIN_BOTTOM, h * 0.4));
  if (edge || sx < m || sx > w - m || sy < mt || sy > h - mb) {
    const cx = w / 2,
      cy = (mt + h - mb) / 2;
    let dx = sx - cx,
      dy = sy - cy;
    if (ahead <= 0.1 && Math.abs(dy) > Math.abs(dx) * 0.2) dy = Math.abs(dy); // behind → bottom edge reads better
    const k = Math.min(
      (w / 2 - m) / Math.max(1e-3, Math.abs(dx)),
      (h - mt - mb) / 2 / Math.max(1e-3, Math.abs(dy)),
    );
    sx = cx + dx * k;
    sy = cy + dy * k;
    edge = true;
  }
  _pin.x = sx;
  _pin.y = sy;
  _pin.edge = edge;
  return _pin;
}
/** A storey or more above (1) or below (-1) you at floor height `y`, else 0. */
const vertOf = (y: number): number => {
  const dy = y - me.gy;
  return dy > STOREY / 2 ? 1 : dy < -STOREY / 2 ? -1 : 0;
};
function updateWaypoint(): void {
  const t = me.st === PSTATE.DEAD ? null : waypointTarget();
  // The wayfinder's key hint: there whenever Tab would do something (not on a mounted gun, which takes no other keys).
  hud.wayfinder(t && me.mount < 0 ? Math.max(0, (wayReadyAt - performance.now()) / 1000) : null);
  if (!t) {
    hud.waypoint(null);
    return;
  }
  const p = screenPin(t.x, (t.y ?? 0) + 1.6, t.z);
  hud.waypoint(p.x, p.y, Math.hypot(t.x - me.x, t.z - me.z), p.edge, vertOf(t.y ?? 0));
}

/**
 * Tab: a trail along the shortest walk to the objective the waypoint marks (shared/wayfind.ts), for WAYFIND.show
 * seconds, then WAYFIND.cooldown seconds (from the press) before it works again. Client-side only.
 */
function findWay(): void {
  const now = performance.now();
  if (me.st === PSTATE.DEAD) return;
  if (now < wayReadyAt) {
    hud.wayDenied(); // the chip under the objective is counting down: it shakes rather than add a feed line
    return;
  }
  const target = waypointTarget();
  if (!target) return;
  const path = wayPath(L, doors, { x: me.x, y: me.gy, z: me.z }, target);
  if (!path) {
    hud.feed(t('No way through yet'));
    return;
  }
  wayReadyAt = now + WAYFIND.cooldown * 1000;
  way.show(path);
  sfx.wayfind();
}

/** Reused every frame by `updateHelp`. */
const help: HelpView[] = [];
/**
 * A marker on every teammate who needs you: down, or held (pinned, lassoed, ridden, swallowed, under a sheet).
 * Over them when in view, on the screen edge pointing their way when not; green while someone is helping them up.
 */
function updateHelp(): void {
  let n = 0;
  if (me.st !== PSTATE.DEAD && serverState === 'play')
    for (const m of mates.values()) {
      const down = m.st === PSTATE.DOWN;
      const held =
        m.st === PSTATE.ALIVE &&
        (remotes.pinned.has(m.id) || !!(m.status & (PSTATUS.SHEET | PSTATUS.SWALLOWED)));
      if (!down && !held) continue;
      // Above their name tag (and the action tag over it).
      const p = screenPin(m.x, m.y + 2.6, m.z, 44);
      const v =
        help[n] ??
        (help[n] = {
          id: 0,
          name: '',
          color: '',
          x: 0,
          y: 0,
          dist: 0,
          edge: false,
          vert: 0,
          held: false,
          helped: false,
          tip: '',
        });
      v.id = m.id;
      v.name = m.name;
      v.color = m.color;
      v.x = p.x;
      v.y = p.y;
      v.edge = p.edge;
      v.dist = Math.hypot(m.x - me.x, m.z - me.z);
      v.vert = vertOf(m.y);
      v.held = held;
      v.helped = down && m.rev > 0;
      v.tip = held && m.status & PSTATUS.ROOTED ? t('SHOVE') : ''; // an Under-Bed's victim: a shove frees them
      n++;
    }
  help.length = n;
  hud.help(help, me.healT > 0 ? 0 : me.reviving);
}

// ---------------------------------------------------------------- simulation
function stepInfo() {
  return {
    x: me.x,
    y: me.gy,
    z: me.z,
    speed: carriage?.pace.speed ?? 0,
    foot: carriage?.pace.count ?? 0,
    crouch: me.crouched,
  };
}
function updateMe(dt: number): void {
  if (me.pinned && me.st !== PSTATE.ALIVE) me.pinned = false;
  if (me.st !== PSTATE.ALIVE) me.kdT = me.sheetT = me.pullT = 0;
  me.kdT = Math.max(0, me.kdT - dt);
  me.sheetT = Math.max(0, me.sheetT - dt);
  me.pullT = Math.max(0, me.pullT - dt);
  // Rooted (an Under-Bed has your ankle): held where you stand, but your hands are your own, so `on` stays true and only
  // walking, jumping, healing and using are off (`root`).
  const root = rooted();
  const alive = me.st === PSTATE.ALIVE,
    on = active() && alive && (!me.pinned || root) && !knocked();
  if (!on || root) jumpBuf = 0;
  // Espresso buzz: your own clock, corrected by the snapshot's PSTATUS.BUZZ once the two have disagreed for half a second.
  me.buzzT = alive ? Math.max(0, me.buzzT - dt) : 0;
  if (!range) {
    const bit = (me.status & PSTATUS.BUZZ) !== 0;
    me.buzzLie = bit === buzzing() ? 0 : me.buzzLie + dt;
    if (me.buzzLie > 0.5) {
      me.buzzT = bit ? Math.max(me.buzzT, 1) : 0;
      me.buzzLie = 0;
    }
  }
  if (me.sighted && !canSight()) setSighted(false);
  me.fireCd -= dt;
  me.shoveRest += dt;
  me.slowT -= dt;
  me.throwCd -= dt;
  me.bloom = Math.max(0, me.bloom - dt * WEAPONS[me.weapon].bloom[2]);
  recoilUpdate(me.recoil, dt, me);
  me.pitch = Math.max(-1.5, Math.min(1.5, me.pitch));

  // Movement.
  let f = 0,
    s = 0;
  const manned = me.mount >= 0 && !!L.def.mounts[me.mount];
  const seated = onRide();
  if (!on || root || seated) jumpBuf = 0;
  const canMove = on && !manned && !root && !seated;
  const jump = canMove && me.onGround && (keys.has('Space') || jumpBuf > 0);
  me.crouched =
    canMove && me.onGround && !jump && (keys.has('ShiftLeft') || keys.has('ShiftRight'));
  if (canMove) {
    f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0) + touch.moveY;
    s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + touch.moveX;
  }
  if (manned) {
    // At a mounted gun you turn within its arc and tilt within its limits.
    const m = L.def.mounts[me.mount];
    let rel = me.yaw - m.yaw;
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    me.yaw = m.yaw + Math.max(-MOUNT.arc, Math.min(MOUNT.arc, rel));
    me.pitch = Math.max(MOUNT.pitchDown, Math.min(MOUNT.pitchUp, me.pitch));
  }
  const len = Math.max(1, Math.hypot(f, s)); // the touch stick can ask for less than full speed
  // Slow on a ladder: the one you're on, or the one this frame's step would put you on.
  const ladder = Math.min(
    L.speedAt(me.x, me.gy, me.z, LADDER_SPEED),
    L.speedAt(me.x + me.vx * dt, me.gy, me.z + me.vz * dt, LADDER_SPEED),
  );
  const speed =
    PLAYER.speed *
    weaponMove() *
    (me.hp < 40 ? 0.82 : 1) *
    (me.slowT > 0 ? 0.55 : 1) *
    (me.healT > 0 ? (MEDS[me.medSel]?.move ?? 0.35) : 1) *
    (me.sheetT > 0 ? SHEET_MOVE : 1) *
    ladder *
    // An Espresso buzz and a drum on your shoulder (lighter going alone).
    (buzzing() ? ESPRESSO.move : 1) *
    (carrying() ? (roster.size <= 1 ? CARRY.soloMove : CARRY.move) : 1);
  const sin = Math.sin(me.yaw),
    cos = Math.cos(me.yaw);
  const wx = ((-sin * f + cos * s) / len) * speed,
    wz = ((-cos * f - sin * s) / len) * speed;
  const k = Math.min(1, dt * (me.onGround ? 14 : 4));
  me.vx += (wx - me.vx) * k;
  me.vz += (wz - me.vz) * k;
  // On a ladder the limit is hard from the first frame: the run speed you arrive with doesn't ease down onto it.
  if (ladder < 1) {
    const v = Math.hypot(me.vx, me.vz);
    if (v > speed) {
      me.vx *= speed / v;
      me.vz *= speed / v;
    }
  }
  const gy0 = me.gy,
    x0 = me.x,
    z0 = me.z;
  if (alive) {
    // Held: the server moves you (dragged by a Snatcher, steered by a Piggyback, or seated on Dream Wheel); ease toward where it has you.
    if (me.pinned || (me.status & PSTATUS.RIDE) !== 0) {
      const pk = Math.min(1, dt * 14);
      me.x += (me.pinX - me.x) * pk;
      me.z += (me.pinZ - me.z) * pk;
      me.gy += (me.pinY - me.gy) * pk;
      me.y = me.gy;
      me.vx = me.vz = me.kx = me.kz = 0;
    } else if (manned) {
      const st = seatOf(me.mount);
      me.x = st.x;
      me.z = st.z;
      me.gy = st.y;
      me.vx = me.vz = me.kx = me.kz = 0;
    } else {
      // A Snacker's inhale ('pull') drags you toward its mouth on top of your own walk (and knocked flat too).
      let px = 0,
        pz = 0;
      if (me.pullT > 0) {
        const dx = me.pullX - me.x,
          dz = me.pullZ - me.z,
          d = Math.hypot(dx, dz);
        if (d > 0.3) {
          px = (dx / d) * me.pullV;
          pz = (dz / d) * me.pullV;
        }
      }
      slideMe((me.vx + me.kx + px) * dt, (me.vz + me.kz + pz) * dt);
    }
    me.kx *= Math.max(0, 1 - dt * 5);
    me.kz *= Math.max(0, 1 - dt * 5);
    // Jumps (and knockback) lift you off whatever floor you are on; you land back on it.
    // Held Space keeps hopping; a buffered press (jumpBuf) catches taps that came and went between two frames.
    if (seated) {
      me.jy = 0;
      me.vy = 0;
      me.onGround = true;
    } else {
      if (jump) {
        carriage?.takeoff();
        if ('takeoff' in sfx) sfx.takeoff();
        me.vy = 6.4;
        me.onGround = false;
        jumpBuf = 0;
      }
      jumpBuf = Math.max(0, jumpBuf - dt);
      me.vy -= 19 * dt;
      me.jy += me.vy * dt;
      if (me.jy <= 0) {
        if (!me.onGround) {
          carriage?.land(-me.vy);
          sfx.land(-me.vy, indoorAt(me.x, me.gy, me.z), carriage ? stepInfo() : undefined);
        }
        me.jy = 0;
        me.vy = 0;
        me.onGround = true;
      }
      if (!carriage && me.onGround) {
        stride += Math.hypot(me.vx, me.vz) * dt;
        if (stride > 1.8) {
          stride = 0;
          sfx.step(indoorAt(me.x, me.gy, me.z));
        }
      }
    }
    // Count only distance made by the player's own movement, before
    // resolving crowd pressure. A wall, ride or pull cannot drive a gait.
    if (
      carriage &&
      carriage.pace.advance(
        dt,
        me.x - x0,
        me.z - z0,
        me.yaw,
        me.crouched,
        canMove && me.onGround,
        Math.hypot(me.vx, me.vz),
      )
    ) {
      carriage.plant();
      const plant = stepInfo();
      if ('tracks' in fx) fx.tracks.plant(L, me.id, me.yaw, plant, carriage.pace);
      sfx.step(indoorAt(me.x, me.gy, me.z), undefined, undefined, plant);
    }
    // Zombies are solid: get shouldered out of them (not while one has hold of you or seated; only on your floor).
    // In a crowd the pushes add up: move by their sum, but never further than the deepest single overlap
    // (summed in full, a pack of 70 shoved you 15 m in a second).
    if (!me.pinned && !manned && !seated) {
      let px = 0,
        pz = 0,
        deepest = 0;
      for (const z of zeds.values()) {
        const min = PLAYER.radius + ZTYPES[z.type].radius * 0.85,
          dx = me.x - z.x,
          dz = me.z - z.z;
        if (Math.abs(dx) > min || Math.abs(dz) > min || Math.abs(z.y - me.gy) > 1.2) continue;
        const d = Math.hypot(dx, dz);
        if (d >= min || d <= 0.001) continue;
        px += (dx / d) * (min - d);
        pz += (dz / d) * (min - d);
        deepest = Math.max(deepest, min - d);
      }
      const len = Math.hypot(px, pz);
      if (len > 0.0001) {
        const k = Math.min(1, deepest / len);
        slideMe(px * k, pz * k);
      }
    }
    // Escorted vehicles are solid and not in the walk grid (docs/ch5-contract.md): step out of every car's box, where it is
    // drawn now (shared/quests.ts pushOut), through your own collision so a rolling bus never puts you into a wall.
    if (!me.pinned && !manned && !seated)
      for (const v of L.def.vehicles) {
        if (Math.abs(v.y - me.gy) > 1.6) continue;
        const s = ch5.carS(v.id);
        clearVehicle(v, s);
        // A vehicle that is moving (rolling, or nosing through after waiting on you) shoulders whoever is at the nose of any
        // of its cars out of the lane, toward their nearer side, instead of carrying them down the road: at the lead car's
        // bumper, and in the gap between two cars of a convoy (pushOut alone sends you forward there, and the convoy crawls).
        if (ch5ui.escSt[v.id] === ESCORT_ST.MOVING)
          for (let c = 0; c < v.cars.length; c++) {
            const cp = carPose(v, s, c, _cp),
              dim = VEHICLES[v.cars[c]],
              fx = -Math.sin(cp.yaw),
              fz = -Math.cos(cp.yaw),
              rx = -fz,
              rz = fx;
            const f = (me.x - cp.x) * fx + (me.z - cp.z) * fz,
              w = (me.x - cp.x) * rx + (me.z - cp.z) * rz;
            if (
              f < dim.len / 2 - 0.6 ||
              f > dim.len / 2 + 1 ||
              Math.abs(w) >= dim.wid / 2 + PLAYER.radius
            )
              continue;
            const k = (w >= 0 ? 1 : -1) * 2.4 * dt;
            slideMe(rx * k, rz * k);
            break;
          }
      }
    // Teammates are soft: ease apart from one you stand inside (each client pushes itself, so the two of
    // you part halfway each). Standing in one put your eye inside their model and the screen went black.
    // Not off a downed one (you crouch over them to help them up) or while held.
    if (!me.pinned && !manned && !seated)
      for (const m of mates.values()) {
        if (m.st !== PSTATE.ALIVE || !m.received || Math.abs(m.y - me.gy) > 1.2) continue;
        const min = PLAYER.radius * 2,
          dx = me.x - m.x,
          dz = me.z - m.z;
        if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
        const d = Math.hypot(dx, dz);
        if (d >= min) continue;
        // Exactly on top of each other: split along a fixed axis, the lower id one way, the higher the other.
        const ux = d > 0.001 ? dx / d : me.id < m.id ? 1 : -1,
          uz = d > 0.001 ? dz / d : 0;
        // A gentle nudge (at most 2 m/s): each of you sees the other a little late, and a hard shove on that
        // stale position can make the pair chase each other across the floor.
        const push = Math.min((min - d) * Math.min(1, dt * 10), 2 * dt);
        slideMe(ux * push, uz * push);
      }
  } else {
    carriage?.pace.reset();
    me.vx = me.vz = 0;
    me.jy = 0;
    me.vy = 0;
    me.onGround = true;
  }
  // Stairs and ladders are smooth slopes and the camera rides them as they are; a sudden floor change
  // (stepping up onto a ledge) is eased out of the camera instead of snapping it.
  const dg = me.gy - gy0;
  if (
    !seated &&
    Math.abs(dg) > 2.2 * Math.hypot(me.x - x0, me.z - z0) + 0.05 &&
    Math.abs(dg) < STOREY / 2
  )
    camDip -= dg;
  if (seated) camDip = 0;
  camDip *= Math.exp(-dt * 14);
  me.y = me.gy + me.jy;

  // Weapons. The range never runs dry: reserves stay full.
  if (range) for (let i = 0; i < WEAPONS.length; i++) me.reserve[i] = WEAPONS[i].reserve;
  if (me.reloadT > 0) {
    const w = WEAPONS[me.weapon];
    me.reloadT -= dt;
    vm.setReload(1 - me.reloadT / w.reload);
    if (me.reloadT <= 0) {
      const take = Math.min(w.mag - me.mag[me.weapon], me.reserve[me.weapon]);
      me.mag[me.weapon] += take;
      me.reserve[me.weapon] -= take;
      vm.setReload(0);
      sfx.reloadDone(me.weapon);
    }
  }
  if (
    !updateThrowAim(on) &&
    (on || downShooter() || selfClear(false) || gutShooter()) &&
    mouse.left
  )
    fire();
  updateNades(dt);

  if (range && rangeRegen.left > 0) {
    const give = Math.min(rangeRegen.left, rangeRegen.rate * dt);
    rangeRegen.left -= give;
    rangeRegen.frac += give;
    // Whole points as they build up; the last sliver rounds off when the trickle ends.
    const whole =
      rangeRegen.left > 1e-6 ? Math.floor(rangeRegen.frac) : Math.round(rangeRegen.frac);
    if (whole > 0) {
      rangeRegen.frac -= whole;
      me.hp = Math.min(PLAYER.hp, me.hp + whole);
    }
  }
  // Medical item channel: hold Q to use the selected one (small items are quick; the medkit takes its time).
  const mk = me.medSel,
    med = MEDS[mk];
  const healing =
    on &&
    !manned &&
    !root &&
    keys.has('KeyQ') &&
    !me.healLatch &&
    !!med &&
    me.meds[mk] > 0 &&
    medUseful(mk, me.hp, me.lastLegs ? 1 : 0);
  if (healing) {
    if (me.healT === 0) {
      sfx.bandage();
      setSighted(false);
    }
    me.healT += dt;
    if (me.healT >= medTime(mk)) {
      net.send({ t: 'h', k: mk });
      me.healT = 0;
      me.healLatch = true;
      // Spent (the snapshot will agree): Q moves on to whatever is left.
      me.meds[mk]--;
      me.medSel = medSelect(me.meds, mk);
    }
  } else {
    // Q with nothing it could do: say why, once per press.
    if (on && keys.has('KeyQ') && !me.healLatch && me.healT === 0) {
      me.healLatch = true;
      if (root) hud.feed(t('Not with something on your ankle!'));
      else if (!med || me.meds[mk] <= 0) hud.feed(t('No medical items — look beside ammo piles'));
      else if (me.hp >= PLAYER.hp) hud.feed(t('Already at full health'));
    }
    me.healT = 0;
  }

  // Revive channel.
  target = on && !manned && !root && !seated ? findTarget() : null;
  const wantRevive = target?.kind === 'revive' && keys.has('KeyE') ? target.mate.id : 0;
  if (wantRevive !== me.reviving) {
    me.reviving = wantRevive;
    net.send({ t: 'r', id: wantRevive });
  }
  // Split switch channel ('hu'): said when the hold starts or ends, and again every 0.5 s while it lasts (the server
  // counts a hold it has not heard of for a second as let go).
  const wantHold = target?.kind === 'hold' && target.usable && keys.has('KeyE') ? target.id : -1;
  me.holdUseT -= dt;
  if (wantHold !== me.holdUse || (wantHold >= 0 && me.holdUseT <= 0)) {
    me.holdUse = wantHold;
    me.holdUseT = 0.5;
    net.send({ t: 'hu', id: wantHold });
  }

  sendT -= dt;
  if (sendT <= 0) sendPos();
}
const _cp = { x: 0, z: 0, yaw: 0 },
  _po2 = { x: 0, z: 0 };
/**
 * Step out of vehicle `v`'s cars (lead car `s` m along its track) through your own collision. The nearest way out
 * (shared/quests.ts pushOut) may be shut by a wall, a prop or the next truck (a convoy cutting a corner): then try the
 * other ways out of that car, nearest first (its other side, its front, its back), and take the first that leaves you
 * clear of the whole vehicle, so you are never left standing inside a body with a tarp for a view.
 */
function clearVehicle(v: Level['def']['vehicles'][number], s: number): boolean {
  if (!pushOut(v, s, me.x, me.z, PLAYER.radius, _po)) return false;
  const x0 = me.x,
    z0 = me.z,
    gy0 = me.gy;
  slideMe(_po.x - x0, _po.z - z0);
  if (!pushOut(v, s, me.x, me.z, PLAYER.radius - 0.06, _po2)) return true;
  const x1 = me.x,
    z1 = me.z,
    gy1 = me.gy;
  for (let c = 0; c < v.cars.length; c++) {
    const cp = carPose(v, s, c, _cp),
      dim = VEHICLES[v.cars[c]],
      fx = -Math.sin(cp.yaw),
      fz = -Math.cos(cp.yaw),
      rx = -fz,
      rz = fx;
    const f = (x0 - cp.x) * fx + (z0 - cp.z) * fz,
      w = (x0 - cp.x) * rx + (z0 - cp.z) * rz,
      hf = dim.len / 2 + PLAYER.radius + 0.02,
      hw = dim.wid / 2 + PLAYER.radius + 0.02;
    if (Math.abs(f) >= hf || Math.abs(w) >= hw) continue;
    // Ways out in this car's frame (along, across), nearest first.
    const outs: [number, number][] = [
      [f, hw],
      [f, -hw],
      [hf, w],
      [-hf, w],
    ];
    outs.sort((a, b) => Math.hypot(a[0] - f, a[1] - w) - Math.hypot(b[0] - f, b[1] - w));
    for (const [of, ow] of outs) {
      me.x = x0;
      me.z = z0;
      me.gy = gy0;
      slideMe(cp.x + fx * of + rx * ow - x0, cp.z + fz * of + rz * ow - z0);
      if (!pushOut(v, s, me.x, me.z, PLAYER.radius - 0.06, _po2)) return true;
    }
  }
  me.x = x1;
  me.z = z1;
  me.gy = gy1; // boxed in on every side: the nearest way out is still the best there is
  return true;
}
/** Seconds of holding Q that medical item `k` takes now: its MEDS time, shorter on an Espresso buzz (ESPRESSO.use). */
const medTime = (k: number): number =>
  (MEDS[k]?.time ?? PLAYER.healTime) / (buzzing() ? ESPRESSO.use : 1);
const _po = { x: 0, z: 0 };
function poseBits() {
  // What teammates should see you doing (ANIM): a mounted gun cooling down is not a reload.
  return (
    (torchOn ? ANIM.TORCH : 0) |
    (me.reloadT > 0 && WEAPONS[me.weapon].slot !== 'mount' ? ANIM.RELOAD : 0) |
    (me.healT > 0 ? ANIM.HEAL + me.medSel * ANIM_MED : 0) |
    (me.sighted ? ANIM.SCOPE : 0) |
    (me.crouched ? ANIM.CROUCH : 0) |
    (me.aiming ? ANIM.LOB : 0)
  );
}
function sendPos(): void {
  sendT = 0.05;
  // y: your feet (floor height plus any jump).
  // Held: which way your keys push, in world space (a Piggyback's victim fights its steering).
  let mv: [number, number] | undefined;
  if (me.pinned && me.st === PSTATE.ALIVE && active()) {
    const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0) + touch.moveY,
      s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + touch.moveX;
    const sin = Math.sin(me.yaw),
      cos = Math.cos(me.yaw),
      k = Math.max(1, Math.hypot(f, s));
    mv = [+((-sin * f + cos * s) / k).toFixed(2), +((-cos * f - sin * s) / k).toFixed(2)];
  }
  const a = poseBits();
  net.send({
    t: 'p',
    x: +me.x.toFixed(2),
    y: +me.y.toFixed(2),
    z: +me.z.toFixed(2),
    ry: +me.yaw.toFixed(3),
    // The pitch teammates see your gun at: recoil included, so it climbs in your hands as it does in your view.
    rx: +viewPitch().toFixed(3),
    w: me.weapon,
    a,
    ...(mv ? { mv } : {}),
  });
}

/**
 * Ridden by a Piggyback you can't see what has you from your own eyes, so the camera pulls out behind
 * you for as long as it is on (`rideCam`: 0 = first person, 1 = fully out) and your own survivor is drawn,
 * reeling under it. The mouse still looks around; you still can't act until it is knocked off.
 */
let rideCam = 0;
const RIDE_CAM = { dist: 3.6, lift: 0.55, secs: 0.28 };
/** Your own survivor, built the first time the camera leaves your head (`look`: roster look it was built for). */
let selfBody: { chibi: Character; look: number } | null = null;
/** Draw (or hide) your own survivor at your position. */
function updateSelfBody(dt: number, show: boolean): void {
  if (!show) {
    if (selfBody) selfBody.chibi.group.enabled = false;
    return;
  }
  const look = roster.get(me.id)?.look ?? 0;
  if (!selfBody || selfBody.look !== look) {
    selfBody?.chibi.dispose();
    selfBody = { chibi: view.survivor(look), look };
    app.root.addChild(selfBody.chibi.group);
  }
  // Facing the way you look, as teammates see you: the camera is then always behind your back, and the rider on it.
  const g = selfBody.chibi.group;
  g.enabled = true;
  g.setPosition(me.x, me.y, me.z);
  g.setLocalEulerAngles(0, me.yaw * RAD, 0);
  selfBody.chibi.animate('stagger', time, dt);
}

function updateCamera(dt: number): void {
  const scope = WEAPONS[me.weapon].scope;
  const step = dt / IRON_SIGHTS.raiseTime;
  ironSightBlend =
    me.sighted && !scope ? Math.min(1, ironSightBlend + step) : Math.max(0, ironSightBlend - step);
  camera.camera!.fov =
    me.sighted && scope
      ? Math.min(baseFov, scope.fov)
      : ironSightBlend > 0
        ? 2 * RAD * Math.atan(Math.tan(baseFov / (2 * RAD)) * sightLookScale())
        : baseFov;
  me.trauma = Math.max(0, me.trauma - dt * 2.2);
  if (me.st === PSTATE.DEAD) {
    // Watch the first teammate still standing, else the first one who is only down.
    let m: Mate | undefined, alt: Mate | undefined;
    for (const q of mates.values()) {
      if (q.st === PSTATE.ALIVE) {
        m = q;
        break;
      }
      if (!alt && q.st !== PSTATE.DEAD) alt = q;
    }
    m ??= alt;
    if (m) {
      cam.x = m.x + Math.sin(m.ry) * 3.2;
      cam.y = m.y + 2.6;
      cam.z = m.z + Math.cos(m.ry) * 3.2;
      camera.setPosition(cam.x, cam.y, cam.z);
      camera.lookAt(m.x, m.y + 1.0, m.z);
    } else {
      cam.x = me.x;
      cam.y = me.y + 6;
      cam.z = me.z + 4;
      camera.setPosition(cam.x, cam.y, cam.z);
      camera.lookAt(me.x, me.y, me.z);
    }
    cam.rot.copy(camera.getRotation());
    setTorch(false, 0, 0, 0, 0, 0, -1);
    rideCam = 0;
    updateSelfBody(dt, false);
    return;
  }
  const down = me.st === PSTATE.DOWN,
    flat = !down && knocked();
  const pitch = viewPitch(),
    yaw = viewYaw();
  crouchPose += ((me.crouched ? 1 : 0) - crouchPose) * (1 - Math.exp(-16 * dt));
  const eyeHeight = PLAYER.eye + (PLAYER.crouchEye - PLAYER.eye) * crouchPose;
  // Knocked flat: eye near the floor (client/src/bosses.ts may dress it up).
  cam.x = me.x;
  cam.y = me.y + camDip + (down ? 0.42 : flat ? 0.5 : eyeHeight);
  cam.z = me.z;
  cam.fx = -Math.sin(yaw) * Math.cos(pitch);
  cam.fy = Math.sin(pitch);
  cam.fz = -Math.cos(yaw) * Math.cos(pitch);
  // Piggyback ride: ease out behind your own shoulders (not through a wall), and back in when it is off.
  const riding = me.pinned && me.pinType === ZT.PIGGYBACK && !down;
  rideCam = Math.max(0, Math.min(1, rideCam + (riding ? dt : -dt) / RIDE_CAM.secs));
  if (rideCam > 0) {
    // Back along the view and up a little, stopped short of walls, floors and ceilings (always at least
    // 0.6 m back, behind your own head).
    const e = rideCam * rideCam * (3 - 2 * rideCam),
      want = RIDE_CAM.dist * e;
    const ox = -cam.fx * want,
      oy = -cam.fy * want + RIDE_CAM.lift * e,
      oz = -cam.fz * want,
      len = Math.hypot(ox, oy, oz) || 1;
    const room = L.ray(cam.x, cam.y, cam.z, ox / len, oy / len, oz / len, len + 0.35, doors) - 0.35;
    const k = Math.max(Math.min(1, (0.6 * e) / len), Math.min(1, room / len));
    cam.x += ox * k;
    cam.z += oz * k;
    cam.y = Math.max(me.gy + 0.45, Math.min(me.gy + CEIL_H - 0.35, cam.y + oy * k));
  }
  // Never look out from inside an escorted vehicle's body (held where you stand by an Under-Bed, or boxed in against a
  // wall while a truck passes): the eye alone steps out of the car's box, with room for the near plane.
  for (const v of L.def.vehicles)
    if (Math.abs(v.y - me.gy) < 1.6 && pushOut(v, ch5.carS(v.id), cam.x, cam.z, 0.3, _po)) {
      cam.x = _po.x;
      cam.z = _po.z;
    }
  updateSelfBody(dt, rideCam > 0.2);
  if (carriage) {
    const motion = carriage.motion;
    const move = down || flat || rideCam > 0 || onRide() ? 0 : motion;
    carriage.step(
      dt,
      crouchPose,
      me.scoped || me.mount >= 0 ? 1 : ironSightBlend,
      me.vy,
      me.trauma,
      Math.max(0, 1 - me.hp / 41),
      move,
    );
    carriage.standUp(
      dt,
      down,
      eyeHeight,
      motion,
      flat ||
        mouse.left ||
        me.aiming ||
        me.pinned ||
        keys.has('KeyV') ||
        me.sighted ||
        me.scoped ||
        me.mount >= 0 ||
        rideCam > 0 ||
        !me.onGround ||
        onRide(),
    );
    // A brief cant, with a usable horizon for players covering a revive.
    floorRoll += ((down ? 0.095 : flat ? -0.214 : 0) - floorRoll) * (1 - Math.exp(-dt * 12.25));
    quatYXZ(
      pitch + carriage.pitch,
      yaw + carriage.pan,
      floorRoll * motion + carriage.roll,
      cam.rot,
    );
    camera.setPosition(
      cam.x + Math.cos(me.yaw) * carriage.x,
      cam.y + carriage.y,
      cam.z - Math.sin(me.yaw) * carriage.x,
    );
  } else {
    const shake = me.trauma * me.trauma * 0.05;
    quatYXZ(
      pitch + (Math.random() - 0.5) * shake,
      yaw + (Math.random() - 0.5) * shake,
      down ? 0.35 : flat ? -0.3 : (Math.random() - 0.5) * shake,
      cam.rot,
    );
    camera.setPosition(cam.x, cam.y, cam.z);
  }
  camera.setRotation(cam.rot);
  setTorch(torchOn && !down, cam.x, cam.y - 0.1, cam.z, cam.fx, cam.fy, cam.fz);
}

/** Radio sets in the current level, each with its own timer until it next crackles. */
let radioSets: { x: number; y: number; z: number; t: number }[] = [],
  radioLevel: Level | null = null;
/** The nearest radio set within earshot hisses and crackles to itself, so it draws you over. */
function radioAudio(dt: number): void {
  if (radioLevel !== L) {
    radioLevel = L;
    radioSets = L.def.props
      .filter((p) => p.type === 'radio')
      .map((p) => ({
        x: (p.x + p.w / 2) * TILE,
        y: (p.lv ?? 0) * STOREY,
        z: (p.z + p.d / 2) * TILE,
        t: Math.random() * 2,
      }));
  }
  let near: (typeof radioSets)[number] | null = null,
    best = 18;
  for (const r of radioSets) {
    const d = Math.hypot(r.x - cam.x, r.y - listenY, r.z - cam.z);
    if (d < best) {
      best = d;
      near = r;
    }
  }
  if (near && (near.t -= dt) <= 0) near.t = sfx.at(near.y).radioProp(near.x, near.z);
}

/** Indoors at (x, z) on the floor at about height y (footsteps, landings, the listener's room). */
const indoorAt = (x: number, y: number, z: number): boolean => isIndoor(L.floorAt(x, y, z));
const _fwd = new pc.Vec3();
/** Floor height under the listener (the camera), updated every frame by `listen`. */
let listenY = 0;
/** Feed the audio listener: where you hear from (the camera, so spectating works), and how you are. */
/** Sound: inside the road tunnel a Snorer step blocks (the roofed tube in front of where he lies), known from the map so it holds before his first snore. */
let _tunFor: Level | null = null,
  _tunStep: Level['def']['steps'][number] | undefined;
function inTunnel(): boolean {
  if (_tunFor !== L) {
    _tunFor = L;
    _tunStep = L.def.steps.find(
      (s) => s.boss === 'snorer' && !!s.bossAt && s.bossYaw !== undefined,
    );
  }
  const sn = _tunStep;
  if (!sn || !indoorAt(cam.x, listenY, cam.z)) return false;
  const fx = -Math.sin(sn.bossYaw!),
    fz = -Math.cos(sn.bossYaw!),
    dx = cam.x - sn.bossAt!.x,
    dz = cam.z - sn.bossAt!.z,
    along = dx * fx + dz * fz;
  return along > -2 && along < 60 && Math.abs(dz * fx - dx * fz) < 10;
}
function listen(dt: number): void {
  listenY = L.floorBelow(cam.x, cam.y - 0.4, cam.z); // eye height less a little: also right while down (eye 0.42 up)
  _fwd.copy(camera.forward);
  const h = Math.hypot(_fwd.x, _fwd.z) || 1;
  sfx.setScene(range || isTestRoom(chapter) ? -1 : chapter);
  if (inGame && !range) radioAudio(dt);
  const actStep = inGame && !range ? L.def.steps[step] : undefined;
  const qNoise = actStep?.kind === 'quiet' && qx ? Math.max(0, Math.min(1, qx[0] ?? 0)) : undefined;
  const qTrip = actStep?.kind === 'quiet' && qx ? (qx[1] ?? 0) === QUIET_ST.TRIPPED : undefined;
  const rProg =
    actStep?.kind === 'ride' && qx && (qx[0] ?? 0) === RIDE_ST.RUNNING
      ? Math.max(0, Math.min(1, qx[1] ?? 0))
      : undefined;
  sfx.update(dt, {
    menu: !inGame,
    look: roster.get(me.id)?.look ?? 0,
    speed: inGame ? Math.hypot(me.vx, me.vz) : 0,
    crouch: me.crouched,
    x: cam.x,
    z: cam.z,
    y: listenY,
    fx: _fwd.x / h,
    fz: _fwd.z / h,
    indoor: indoorAt(cam.x, listenY, cam.z),
    hurt: inGame && me.st === PSTATE.ALIVE ? 1 - me.hp / PLAYER.hp : 0,
    down: inGame && me.st === PSTATE.DOWN,
    dead: !inGame || me.st === PSTATE.DEAD,
    pinned: inGame && me.pinned && !rooted(),
    threat: inGame ? remotes.threat : 0,
    holdout: inGame && holdout >= 0,
    // Sound: the Snacker's belly bed and muffle, and a sitting Weeper reacting to your beam.
    swallowed: inGame && me.st === PSTATE.ALIVE && (me.status & PSTATUS.SWALLOWED) !== 0,
    torch: inGame && torchOn && me.st === PSTATE.ALIVE,
    buzz: inGame && me.st === PSTATE.ALIVE ? me.buzzT : 0, // sound: the Espresso hum (seconds left)
    tunnel: inGame && !range && inTunnel(),
    ...(qNoise !== undefined ? { quiet: qNoise, quietTripped: qTrip } : {}),
    ...(rProg !== undefined ? { ride: rProg } : {}),
    riding: inGame && onRide(),
  });
}

/** Reused every frame by `updateHud`. */
const team: MateView[] = [];
function updateHud(dt: number): void {
  const w = WEAPONS[me.weapon];
  // In hand: a gun shows its magazine, a close-in weapon nothing, a throwable how many you have left.
  const held = heldThrowable();
  const tk = held >= 0 ? held : throwSel();
  const throwChip =
    tk >= 0 && me.thr[tk] > 0 ? `${t(WEAPONS[THROWABLES[tk]].name)} ×${me.thr[tk]}` : '';
  const throwKinds = me.thr.filter((n) => n > 0).length;
  hud.setHealth(me.hp, me.st, me.armor, ARMOR.max, throwChip, throwKinds > 1 ? 'G · T' : 'G');
  hud.setMeds(me.meds, me.medSel);
  if (w.slot === 'mount') {
    const heat = me.reloadT > 0 ? me.reloadT / w.reload : (w.mag - me.mag[me.weapon]) / w.mag;
    hud.setAmmo(
      me.reloadT > 0 ? `${t(w.name)} · ${t('cooling…')}` : t(w.name),
      me.mag[me.weapon],
      -1,
      w.mag,
      false,
      me.primary >= 0 ? t(WEAPONS[me.primary].name) : '',
      0,
      t(WEAPONS[me.sidearm].name),
      me.melee >= 0 ? t(WEAPONS[me.melee].name) : '',
      [],
      w.id,
      heat,
    );
  } else {
    hud.setAmmo(
      w.scope && !me.scoped && !touch.enabled ? `${t(w.name)} · ${t('MMB: scope')}` : t(w.name),
      w.melee ? Infinity : held >= 0 ? me.thr[held] : me.mag[me.weapon],
      held >= 0 ? -1 : me.reserve[me.weapon],
      w.mag,
      me.reloadT > 0,
      me.primary >= 0 ? t(WEAPONS[me.primary].name) : '',
      held >= 0 ? 4 + held : me.weapon === me.primary ? 1 : me.weapon === me.melee ? 3 : 2,
      t(WEAPONS[me.sidearm].name),
      me.melee >= 0 ? t(WEAPONS[me.melee].name) : '',
      me.thr.map((n, k) => (n > 0 ? `${t(WEAPONS[THROWABLES[k]].name)} ×${n}` : '')),
      w.id,
      -1,
    );
  }
  let n = 0;
  for (const m of mates.values()) {
    const v =
      team[n] ?? (team[n] = { id: 0, name: '', color: '', hp: 0, st: 0, respawn: 0, act: '' });
    v.id = m.id;
    v.name = m.name;
    v.color = m.color;
    v.hp = m.hp;
    v.st = m.st;
    v.respawn = m.respawn;
    v.act = actors.actText(m.id);
    n++;
  }
  team.length = n;
  hud.setTeam(team);
  const sg = stalledGate();
  // A carry gate (the toll plaza's fuel drums) says what the timer waits for and how many are in: "TIMER STOPPED — bring a fuel drum 0/1".
  hud.setHoldout(
    holdout,
    gate && sg
      ? {
          text:
            sg.carry !== undefined
              ? `${t(sg.hud ?? 'TIMER STOPPED — carry one over!')} ${Math.min(qc, sg.carry)}/${sg.carry}`
              : t(sg.hud ?? 'TIMER STOPPED!'),
          p: sg.carry !== undefined ? 0 : gate[1],
          who: gate[2] ? (gate[2] === me.id ? 'me' : (roster.get(gate[2])?.name ?? '')) : '',
        }
      : null,
  );
  hud.day(L.def.theme.time === 'day');
  const s = L.def.steps[step];
  hud.setObjective(
    serverState !== 'play' || !s
      ? '—'
      : s.kind === 'collect' || s.count
        ? `${t(s.objective)} ${qc}/${s.count}`
        : t(s.objective),
  );
  updateWaypoint();
  updateHelp();
  if (
    openNote &&
    Math.hypot(openNote.def.x - me.x, (openNote.def.y ?? 0) - me.gy, openNote.def.z - me.z) >
      PLAYER.useRange + 1
  ) {
    hud.note(null);
    openNote = null;
  }
  hud.crosshair(me.st === PSTATE.ALIVE || downShooter(), me.sighted, w.id);
  hud.riding(onRide());
  hud.spread((me.crouched ? 3 : 6) + shotSpread() * 260);
  const solo = roster.size <= 1;
  hud.spectate(
    me.st === PSTATE.DEAD
      ? me.respawn < 0
        ? t('Knocked out — your team can rescue you at the next safe room')
        : t('Knocked out — a teammate will rescue you in {s}s', { s: me.respawn })
      : me.st === PSTATE.DOWN
        ? t(
            solo
              ? me.rev > 0
                ? 'You are down! Getting yourself up…'
                : 'You are down — and alone.'
              : 'You are down! Wait for a teammate to help you up',
          )
        : me.pinned && me.pinType === ZT.SNACKER
          ? t('Swallowed! Shoot your way out — teammates can shoot the belly')
          : knocked()
            ? t('Knocked flat!')
            : rooted()
              ? null // its own card (hud.rooted, below)
              : me.pinned
                ? t(
                    me.pinType === ZT.SNATCHER
                      ? snatcherInReach()
                        ? 'The Snatcher is right there — shove it off!'
                        : 'Lassoed by a Snatcher! Teammates can shoot it or shove you free'
                      : me.pinType === ZT.PIGGYBACK
                        ? 'A Piggyback is steering you! Teammates can shove or shoot it off'
                        : 'Pinned by a Charger! Teammates can shoot or shove it off you',
                  )
                : null,
  );

  if (me.st === PSTATE.DOWN && me.rev > 0) {
    hud.ring(me.rev, t(solo ? 'Getting up…' : 'Being helped up…'));
    hud.prompt(null);
  } else if (me.healT > 0) {
    hud.ring(
      me.healT / medTime(me.medSel),
      me.medSel > 0 ? t(MEDS[me.medSel].name) : t('Patching up…'),
      'var(--pink)',
    );
    hud.prompt(null);
  } else if (target?.kind === 'revive') {
    if (me.reviving) {
      hud.ring(target.mate.rev, t('Helping {who}…', { who: target.mate.name }));
      hud.prompt(null);
    } else {
      hud.ring(null);
      hud.prompt(`<kbd>${t('Hold E')}</kbd> ${t('Help {who} up', { who: target.mate.name })}`);
    }
  } else if (target?.kind === 'hold') {
    // A split switch: hold E, with the server's progress on the ring (snapshot qx).
    const p = qx?.[target.index * 3] ?? 0;
    if (me.holdUse === target.id && p < 1) {
      hud.ring(p, t('Throwing the switch…'), 'var(--yellow)');
      hud.prompt(null);
    } else {
      hud.ring(null);
      hud.prompt(target.usable ? `<kbd>${t('Hold E')}</kbd> ${target.text}` : target.text);
    }
  } else {
    hud.ring(null);
    // With a sight raised or a burst under way the centre of the image
    // needs to stay legible. Only defer notices about unusable supplies.
    // Keep every available interaction, mission message and hazard.
    const quietSupply =
      presentation === 'realistic' &&
      (me.scoped || ironSightBlend > 0.38 || me.aiming || me.fireCd > -0.36) &&
      (target?.kind === 'drop' ||
        (target?.kind === 'pickup' &&
          target.pv.def.kind !== 'obj' &&
          target.pv.def.kind !== 'item')) &&
      !target.usable;
    hud.prompt(
      me.mount >= 0 && me.st === PSTATE.ALIVE
        ? `<kbd>E</kbd> ${t('Let go')}`
        : !quietSupply &&
            (target?.kind === 'pickup' || target?.kind === 'mount' || target?.kind === 'drop')
          ? target.usable
            ? `<kbd>E</kbd> ${target.text}`
            : target.text
          : target?.kind === 'note' && !hud.noteOpen
            ? `<kbd>E</kbd> ${t('Read: {title}', { title: t(target.nv.def.title) })}`
            : me.st !== PSTATE.DEAD && fx.hazards.inFire(me.x, me.z, me.gy)
              ? t('You are standing in the fire!')
              : me.st !== PSTATE.DEAD && fx.hazards.inGoo(me.x, me.z, me.gy)
                ? t('Get out of the goo!')
                : null,
    );
  }
  updateQuestHud();
  hud.rooted(rooted() && me.st === PSTATE.ALIVE, solo);
  hud.buzz(me.st === PSTATE.ALIVE ? me.buzzT : 0, MEDS[medIndex('espresso')]?.boost ?? 12);
  hud.scope(me.scoped && me.st === PSTATE.ALIVE);
  hud.canScope(!!w.scope && me.st === PSTATE.ALIVE && !carrying());
  hud.update(dt, me.yaw);
}

/**
 * Chapter 5 bookkeeping for prompts and banners. `splitBy[i]`: who threw switch i of the split while it is live (0: nobody);
 * `fumbleT`: the game time until which you can't pick a carry item up again after it was knocked off you (CARRY.fumble);
 * `dropAskT`: when you last asked to put one down yourself (no fumble then); `inhales`: Snorer inhales announced this attempt.
 */
const ch5ui = {
  splitBy: [0, 0],
  fumbleT: 0,
  dropAskT: -9,
  inhales: 0,
  /** The ESCORT_ST each vehicle's view was last given (ch5.escort), -1: none yet. */ escSt:
    [] as number[],
};
/** Chapter 6 UI bookkeeping: quiet trip edge, throttled tips, Floatie shove timing. */
const ch6ui = {
  quietSeen: false,
  quietTripped: false,
  sheepUnlitTipAt: -99,
  floatieTipAt: -99,
  floatieShoveAt: -99,
};
function resetCh6Ui(): void {
  ch6ui.quietSeen = false;
  ch6ui.quietTripped = false;
}
function lootLabel(kind: LootKind): string {
  const mk = medIndex(kind);
  if (mk >= 0) return t(MEDS[mk].name);
  if (kind === 'armor') return t('Pillow Vest');
  if (kind === 'ammo') return t('Ammo');
  const wi = weaponIndex(kind as WeaponId);
  return wi >= 0 ? gear(WEAPONS[wi]) : t(kind);
}
function activeLitSheep(): number {
  for (const z of zeds.values()) {
    if (z.type === ZT.SHEEP && sheepLit(z.aux)) return sheepNum(z.aux);
  }
  return 0;
}
function tipUnlitSheep(): void {
  if (time - ch6ui.sheepUnlitTipAt < 6) return;
  ch6ui.sheepUnlitTipAt = time;
  const lit = activeLitSheep();
  hud.feed(
    lit > 0
      ? t('Unlit sheep resists damage — shoot #{n}!', { n: lit })
      : t('Unlit sheep resists damage — shoot the lit one!'),
  );
}
/** How many drums a hold's carry gates want in all (0: this step has none). */
const gateDrums = (s: { gates?: { carry?: number }[] } | undefined): number =>
  Math.max(0, ...(s?.gates ?? []).map((g) => g.carry ?? 0));
/** Where each vehicle was drawn last frame (metres along its track), for the engine sound's speed. */
const _vehS: number[] = [];
/**
 * After each snapshot's events: bring the quest view (ch5view.ts) in line with the snapshot's `qx`. 'esc' and 'sw' only
 * say when something changes, and the server sends no catch-up, so a late joiner or a restart would otherwise keep
 * showing a parked bus and idle switches. Looks only: no sound, no banner.
 */
function syncQuestView(): void {
  const s = L.def.steps[step];
  if (!qx || !s || serverState !== 'play') return;
  if (s.kind === 'escort' && s.vehicle !== undefined && qx.length >= 1) {
    const st = qx[0];
    if (ch5ui.escSt[s.vehicle] !== st) {
      ch5ui.escSt[s.vehicle] = st;
      ch5.escort(s.vehicle, st);
    }
  } else if (s.kind === 'split' && s.pair && qx.length >= 6) {
    for (let i = 0; i < 2; i++) {
      // Thrown with its window still running is LIVE; anything else (not thrown yet, or sprung back) rests at IDLE.
      const live = qx[i * 3] >= 1 && qx[i * 3 + 1] > 0,
        has = ch5.swState(i);
      if (live && has !== SPLIT_ST.LIVE && has !== SPLIT_ST.DONE) ch5.sw(i, SPLIT_ST.LIVE, 0);
      else if (!live && has === SPLIT_ST.LIVE && qx[i * 3] < 1) ch5.sw(i, SPLIT_ST.IDLE, 0);
    }
  }
}
/** Reused every frame by `updateQuestHud` (hud.split). */
const _sw: [SwitchView, SwitchView] = [
  { name: '', who: '', p: 0, done: false },
  { name: '', who: '', p: 0, done: false },
];
const _ah = { ahead: 0, off: 0 };
/**
 * The quest panel under the objective (hud.ts; docs/ch5-contract.md): how an escort leg is going and why the vehicle has
 * stopped, how many drums are in and what to do about the next, a split's two switches and its countdown; and the
 * "you are carrying" card.
 */
function updateQuestHud(): void {
  const s = L.def.steps[step];
  if (serverState !== 'play' || !s || me.st === PSTATE.DEAD) {
    hud.quest(null);
    hud.carrying(null);
    return;
  }
  const lug = carrying();
  hud.carrying(lug ? t(L.def.pickups[ch5.heldBy(me.id)]?.label ?? 'item') : null);
  // Carry: a carry step, or a hold with carry gates (the count there is the gate's while it stops the timer).
  const sg = stalledGate(),
    gates = holdout >= 0 && !!s.gates?.some((g) => g.carry !== undefined);
  if (s.kind === 'carry' || gates) {
    const need = sg?.carry ?? (gates ? gateDrums(s) : (s.count ?? 0)),
      urgent = sg?.carry !== undefined;
    let who = '';
    for (const it of ch5.carried.values())
      if (it.state === CARRY_ST.HELD && it.pid !== me.id) {
        who = roster.get(it.pid)?.name ?? '';
        break;
      }
    const item = t(
      L.def.pickups.find((p) => p.kind === 'item' && p.group === s.group)?.label ?? 'item',
    );
    if (qc >= need && !lug && !who) {
      hud.quest(null);
      return;
    } // a hold between its drum stops: nothing to fetch yet
    hud.carry(
      lug
        ? t('Carry it to the marker')
        : who
          ? t('{who} is carrying one — cover them', { who })
          : gates && !urgent
            ? t('The timer will stop for: {item}', { item })
            : t('Fetch: {item} — follow the marker', { item }),
      Math.min(qc, need),
      need,
      urgent && !lug && !who,
    );
    return;
  }
  if (s.kind === 'escort' && qx && s.vehicle !== undefined) {
    const st = qx[0],
      p = qx[1] ?? 0,
      v = L.def.vehicles[s.vehicle],
      convoy = (v?.cars.length ?? 1) > 1;
    // Who is in its way, by the server's own test (shared/quests.ts aheadOf) on where each client sees everyone: you, or a
    // teammate by name, so every survivor's panel tells the same story. CROWDED: it waits for them. MOVING with someone
    // still within its clear distance: it has waited long enough and is nosing through ("coming through", for everyone).
    let who = '',
      mine = false;
    if ((st === ESCORT_ST.CROWDED || st === ESCORT_ST.MOVING) && v) {
      const sAt = ch5.carS(v.id),
        reach = st === ESCORT_ST.CROWDED ? ESCORT.clear + 1 : ESCORT.clear + 0.5,
        wide =
          st === ESCORT_ST.CROWDED
            ? ESCORT.lane
            : VEHICLES[v.cars[0]].wid / 2 + PLAYER.radius - 0.05;
      const inWay = (x: number, y: number, z: number): boolean => {
        if (Math.abs(v.y - y) > 1.6) return false;
        const a = aheadOf(v, sAt, x, z, _ah);
        return a.ahead > -1 && a.ahead < reach && a.off < wide;
      };
      if (inWay(me.x, me.gy, me.z)) mine = true;
      else
        for (const m of mates.values())
          if (m.st !== PSTATE.DEAD && inWay(m.x, m.y, m.z)) {
            who = m.name;
            break;
          }
    }
    const pushed = st === ESCORT_ST.MOVING && (mine || !!who),
      veh = t(convoy ? 'CONVOY' : 'BUS');
    const text =
      st === ESCORT_ST.WAITING
        ? t(convoy ? 'CONVOY STOPPED — nobody is near it' : 'BUS STOPPED — nobody is near it')
        : st === ESCORT_ST.BLOCKED
          ? t(
              convoy
                ? 'CONVOY STOPPED — sleepers in the road'
                : 'BUS STOPPED — sleepers in the road',
            )
          : st === ESCORT_ST.CROWDED
            ? mine
              ? t(
                  convoy
                    ? 'CONVOY STOPPED — you are in its way!'
                    : 'BUS STOPPED — you are in its way!',
                )
              : who
                ? t('{veh} STOPPED — {who} is in its way', { veh, who })
                : t(
                    convoy
                      ? 'CONVOY STOPPED — a survivor is in its way'
                      : 'BUS STOPPED — a survivor is in its way',
                  )
            : st === ESCORT_ST.ARRIVED
              ? t(convoy ? 'The convoy has arrived' : 'The bus has arrived')
              : pushed
                ? mine
                  ? t(
                      convoy
                        ? 'CONVOY COMING THROUGH — you are in its way!'
                        : 'BUS COMING THROUGH — you are in its way!',
                    )
                  : t('{veh} COMING THROUGH — {who} is in its way', { veh, who })
                : t(convoy ? 'Convoy rolling — stay with it' : 'Bus rolling — stay with it');
    hud.escort(
      text,
      st === ESCORT_ST.WAITING || st === ESCORT_ST.BLOCKED || st === ESCORT_ST.CROWDED || pushed,
      p,
      st === ESCORT_ST.ARRIVED,
    );
    return;
  }
  if (s.kind === 'split' && s.pair && qx) {
    let live = 0;
    s.pair.forEach((id, i) => {
      const v = _sw[i],
        by = qx![i * 3 + 2] ?? 0;
      v.name = t(L.def.pickups[id]?.label ?? 'Switch').replace(/\s*[(（].*[)）]$/, '');
      v.p = qx![i * 3] ?? 0;
      v.done = v.p >= 1;
      v.who = v.done || !by ? '' : by === me.id ? t('You') : (roster.get(by)?.name ?? t('Someone'));
      if (v.done) live = Math.max(live, qx![i * 3 + 1] ?? 0);
    });
    const both = _sw[0].done && _sw[1].done;
    hud.split(
      live > 0 && !both
        ? t('One switch is thrown — throw the other before it springs back!')
        : t('Two switches, thrown together: split up'),
      both ? 0 : live,
      _sw[0],
      _sw[1],
    );
    return;
  }
  if (s.kind === 'quiet' && qx) {
    const noise01 = Math.max(0, Math.min(1, qx[0] ?? 0));
    const tripped = (qx[1] ?? 0) === QUIET_ST.TRIPPED;
    if (ch6ui.quietSeen && tripped && !ch6ui.quietTripped) sfx.quietTrip();
    ch6ui.quietSeen = true;
    ch6ui.quietTripped = tripped;
    hud.quiet(noise01, tripped);
    return;
  }
  if (s.kind === 'ride' && qx) {
    hud.ride(qx[1] ?? 0, (qx[0] ?? 0) === RIDE_ST.RUNNING, onRide());
    return;
  }
  let sheepLeft = 0;
  let sheepLitNum = 0;
  for (const z of zeds.values()) {
    if (z.type !== ZT.SHEEP) continue;
    sheepLeft++;
    if (sheepLit(z.aux)) sheepLitNum = sheepNum(z.aux);
  }
  if (sheepLeft > 0) {
    hud.sheep(sheepLitNum, sheepLeft);
    return;
  }
  hud.quest(null);
}

/** Who is aiming mount `id` right now (you, or a teammate on it), for mounts.ts. */
function mountAim(id: number): MountAim | null {
  if (me.mount === id && me.st === PSTATE.ALIVE)
    return { yaw: viewYaw(), pitch: viewPitch(), mine: true };
  for (const m of mates.values())
    if (m.mount === id && m.st === PSTATE.ALIVE) return { yaw: m.ry, pitch: m.pitch, mine: false };
  return null;
}

// ---------------------------------------------------------------------- loop
let orbit = 0;
// `dt` is already capped by `app.maxDeltaTime` (gfx.ts).
app.on('update', (dt: number) => {
  time += dt;
  if (inGame) {
    range?.tick(dt);
    if (range) updateRangePanel();
    updateMe(dt);
    updateCamera(dt);
    mounts.update(dt, mountAim);
    actors.update(dt, time, cam, listenY, doors);
    testOverlay.update(dt, zeds.values(), cam);
    bossView.update(dt, {
      cam,
      level: L,
      doors,
      time,
      me: {
        id: me.id,
        x: me.x,
        y: me.y,
        z: me.z,
        status: me.status,
        kdT: me.kdT,
        sheetT: me.sheetT,
        pinBy: me.pinned ? me.pinBy : 0,
      },
    });
    ch5.update(dt, { myId: me.id, x: me.x, y: me.y, z: me.z, yaw: me.yaw, quest: qx });
    ch6.update(dt);
    // Sound: each vehicle's engine, where its lead car is drawn, at the speed it is drawn moving (audio.ts vehicle).
    for (const v of L.def.vehicles) {
      const p = ch5.lead(v.id),
        at = ch5.carS(v.id),
        was = _vehS[v.id] ?? at;
      _vehS[v.id] = at;
      if (p)
        sfx.at(v.y).vehicle(v.id, p.x, p.z, dt > 0 ? Math.max(0, at - was) / dt : 0, v.cars.length);
    }
    updateHud(dt);
    const moving = Math.min(1, Math.hypot(me.vx, me.vz) / PLAYER.speed) * (me.onGround ? 1 : 0.2);
    vm.visible = (me.st === PSTATE.ALIVE || downShooter()) && rideCam < 0.05 && !me.scoped; // none in the ride camera, or through a scope
    if ('setLook' in vm) {
      // A status or inventory update can interrupt the local gesture between frames.
      if (me.reloadT <= 0) vm.setReload(0);
      vm.setLook(roster.get(me.id)?.look ?? 0, me.hp, me.st === PSTATE.DOWN);
      if (me.healT > 0) vm.setCare(MEDS[me.medSel].id, me.healT / medTime(me.medSel));
      else if (me.reviving && target?.kind === 'revive') vm.setCare('revive', target.mate.rev);
      else vm.setCare(null);
    }
    vm.update(dt, moving, lookDX, lookDY, crouchPose, ironSightBlend, carriage);
    flushOwnShots();
    lookDX = lookDY = 0;
  } else {
    if ('preview' in stage) stage.preview(chapter, dt, camera, cam);
    else {
      // Lobby backdrop: a slow drift down the main street.
      orbit += dt * 0.12;
      const cpSel = lobby.startAt();
      const look = (cpSel >= 0 ? L.def.steps[cpSel]?.at : L.def.steps[0]?.at) ?? L.def.spawns[0];
      cam.x = look.x + Math.sin(orbit) * 4;
      cam.y = (look.y ?? 0) + 3.2;
      cam.z = look.z + Math.cos(orbit * 0.7) * 4;
      quatYXZ(-0.05, Math.PI + Math.sin(orbit * 0.5) * 0.5, 0, cam.rot);
      camera.camera!.fov = baseFov;
    }
    camera.setPosition(cam.x, cam.y, cam.z);
    camera.setRotation(cam.rot);
    vm.visible = false;
    vm.update(dt, 0, 0, 0);
    mounts.update(dt, () => null);
  }
  world.update(time, dt, cam.x, cam.y, cam.z, false, camera);
  actors.mirror?.render(
    inGame && !selfBody?.chibi.group.enabled,
    me,
    roster.get(me.id)?.look ?? 0,
    poseBits() | (me.reviving ? ANIM.REVIVE : 0),
    time,
    dt,
  );
  traps.update(time, dt, cam.x, cam.y, cam.z);
  pieces.update(time, dt, step, inGame && holdout >= 0, qx, holdout, onRide() ? me : undefined);
  listen(dt);
  fx.update(dt, cam.rot, cam);
  way.update(dt);
});
app.start();
// Compile every shader program behind the lobby card, not on the first zombie, shot or teammate (see gfx.ts).
prewarmShaders();
// The stats panel (frame time, CPU/GPU, draw calls) is a Graphics setting, always on under `?debug`: see gfxui.ts.

// Debug: `?debug&step=N` jumps the room to quest step N after joining (dev server only).
const jump = (n: number) => {
  if (debugServer) net.send({ t: 'dbg', step: n });
};
if (params.has('step')) {
  const n = Number(params.get('step'));
  const timer = setInterval(() => {
    if (me.id && debugServer) {
      jump(n);
      clearInterval(timer);
    }
  }, 200);
}
// Debug test switches (dev server only): `?god` survivors take no damage, `?calm` no director zombies.
const cheat = (o: { god?: boolean; calm?: boolean }) => {
  if (debugServer)
    net.send({
      t: 'dbgf',
      ...(o.god !== undefined ? { god: o.god ? 1 : 0 } : {}),
      ...(o.calm !== undefined ? { calm: o.calm ? 1 : 0 } : {}),
    } as const);
};
// Debug boss spawn (dev server only): `?boss=snacker` (or nurse, pillow, bell) after joining, or `__game.boss('bell')` from the console.
// It comes `ahead` m in front of you, awake (docs/boss-contract.md).
const spawnBoss = (id: BossId | number, ahead = 9) => {
  const zt = typeof id === 'number' ? id : BOSS_TYPE[id];
  if (!debugServer || zt === undefined || !isSignature(zt)) return;
  net.send({
    t: 'dbgz',
    zt,
    x: me.x - Math.sin(me.yaw) * ahead,
    z: me.z - Math.cos(me.yaw) * ahead,
  });
};
if (params.has('boss')) {
  const id = params.get('boss') as BossId;
  const timer = setInterval(() => {
    if (me.id && debugServer && inGame) {
      spawnBoss(id);
      clearInterval(timer);
    }
  }, 500);
}
if (params.has('god') || params.has('calm')) {
  const timer = setInterval(() => {
    if (me.id && debugServer) {
      cheat({
        ...(params.has('god') ? { god: true } : {}),
        ...(params.has('calm') ? { calm: true } : {}),
      });
      clearInterval(timer);
    }
  }, 200);
}
if (DEBUG)
  Object.assign(window, {
    __game: {
      me,
      get zeds() {
        return zeds;
      },
      get mates() {
        return mates;
      },
      keys,
      mouse,
      net,
      get camera() {
        return camera;
      },
      get sound() {
        return sfx;
      },
      get hud() {
        return hud;
      },
      get presentation() {
        return presentation;
      },
      get preparation() {
        return 'preparation' in view ? view.preparation : undefined;
      },
      get performanceSettings() {
        return 'adaptive' in view ? view.adaptive.stats.bind(view.adaptive) : undefined;
      },
      pose: () =>
        carriage && 'placement' in vm
          ? [carriage.pace.count, carriage.pace.speed, carriage.y, carriage.roll, ...vm.placement()]
          : [],
      app,
      get fx() {
        return fx;
      },
      get hordeView() {
        return zombieHorde;
      },
      switchMode,
      get changingGraphics() {
        return changingGraphics;
      },
      get traps() {
        return traps;
      },
      get hands() {
        return vm;
      },
      /** What the instanced zombie draws did last frame: { bodies, shadows, draws }. */ get horde() {
        return zombieHorde()?.stats ?? null;
      },
      get world() {
        return world;
      },
      get level() {
        return L;
      },
      fire,
      shove,
      interact,
      jump,
      give: debugGive,
      /** `nearFx(false)`: particles close to the eye at full size again (gfx.ts NEAR_VS), to compare. */ get nearFx() {
        return setNearShrink;
      },
      /** Dev server: `cheat({ god, calm })` test switches. */ cheat,
      /** Dev server: spawn zombie type `zt` at (x, z). */ spawn: (
        zt: number,
        x: number,
        z: number,
      ) => {
        if (debugServer) net.send({ t: 'dbgz', zt, x, z });
      },
      /** Dev server: a signature boss ('snacker' | 'nurse' | 'pillow' | 'bell', or its ZT id) `ahead` m in front of you. */ boss: spawnBoss,
      /** Event response and obstruction layer used by the overlay review. */ get bossView() {
        return bossView;
      },
      /** Chapter 5's quest view (vehicles, carry items, switches). */ get ch5() {
        return ch5;
      },
      /** Chapter 6's runtime view (drops, ducks, bubbles). */ get ch6() {
        return ch6;
      },
      state: () => ({ inGame, locked, ended, chapter, step, qc, qx, doors, holdout, serverState }),
    },
  });
