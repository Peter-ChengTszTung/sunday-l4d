// Local articulated actors. One opaque draw per rig, or a shared horde draw
// with per-instance bone fetch. Model forward is -Z, positions in metres.
import * as pc from 'playcanvas';
import { type Geo, quad, make, merge as mergeGeo, trs, toMesh } from './geo';
import {
  device,
  draw,
  meshEntity,
  toonPartsMat,
  makeUnlit,
  canvasTexture,
  freeTexture,
  setRot,
  rgb,
  WORLD,
  CAST,
  CHIBI_PARTS,
  SURVIVOR_PARTS,
} from './gfx';
import { encode, type Segment } from './realism/skeleton';
import { Forge, tau } from './realism/forge';
import type { Collapse } from './realism/collapse';
import { Movement } from './realism/movement';
import { signature } from './realism/signatures';
import { citizen } from './realism/wardrobe';
import { type ChibiLook, SPECIAL_LOOKS } from './realism/cast';
import { Horde, type HordeItem } from './horde';
import {
  type BossKind,
  type BossRig,
  BOSS_RIG,
  BOSS_AABB,
  SNORER_AABB,
  isBossKind,
  bellRaised,
  snorerLayout,
} from './bossmodels';
import { BACT, BFLAG, SNORER, auxAct, auxFlags } from '../../shared/bosses';
import { TFACT, UBACT, tfAct } from '../../shared/specials';

export {
  survivorLook,
  zombieLook,
  type ChibiLook,
  type HairStyle,
  type ZombieKind,
  type WalkerExtra,
} from './realism/cast';
export type Pose =
  | 'idle'
  | 'doze'
  | 'rubEyes'
  | 'shuffle'
  | 'climb'
  | 'alert'
  | 'run'
  | 'aim'
  | 'attack'
  | 'stagger'
  | 'windup'
  | 'leap'
  | 'down'
  | 'charge'
  | 'pin'
  | 'ring'
  | 'sit'
  | 'swing'
  | 'slash'
  | 'chop'
  /** Survivors with their hands busy (a teammate seen reloading, patching up or reviving someone). */
  | 'reload'
  /** Survivors: a throw drawn back (aiming it, or winding up), the throw flung, a shove. */
  | 'lob'
  | 'toss'
  | 'shove'
  | 'ride'
  | 'heal'
  | 'revive'
  /** Chapter 5 survivors: a drum on the left shoulder, an eye to the scope, an ankle held by an Under-Bed. */
  | 'carry'
  | 'scope'
  | 'rooted';

function groundContact() {
  const f = new Forge();
  const levels = [0.001, 0.087, 0.183, 0.294, 0.425];
  f.surface(
    (_u, _v, _i, j) => [0xffffff, [237, 193, 97, 29, 0][j]],
    20,
    levels.length - 1,
    (u, v, i, j) => [levels[j] * Math.sin(u * tau), 0, levels[j] * Math.cos(u * tau) * 0.812],
    { loop: true },
  );
  return toMesh(device, f.g);
}
const shadowMesh = groundContact();
const SHADOW_ALPHA = 0.486;
const shadowMat = makeUnlit({
  color: 0x09080a,
  alpha: SHADOW_ALPHA,
  blend: 'normal',
  vertexAlpha: true,
});
/** The instanced zombie draws (see horde.ts); built with the first zombie. */
let horde: Horde | null = null;
/** The horde, once there has been a zombie (its `stats`: what it drew last frame). For checks and `?debug`. */
export const zombieHorde = (): Horde | null => horde;
// Part indices (vertex colour alpha / uParts slot).
const BODY = 0,
  HEAD = 1,
  ARM_L = 2,
  ARM_R = 3,
  LEG_L = 4,
  LEG_R = 5;
// Root-space box that holds every pose (down, leap, raised arms) of every type.
const POSE_AABB = new pc.BoundingBox(new pc.Vec3(0, 0.7, 0), new pc.Vec3(1.14, 1.23, 1.81));

const cache = new Map<string, pc.Mesh>();
/** One merged mesh for a look: [geometry, part index] pairs, each in its part's local space. */
function cachedChibi(key: string, build: () => Segment[], aabb = POSE_AABB): pc.Mesh {
  let m = cache.get(key);
  if (!m) {
    const parts = build();
    const { ids, skin } = encode(parts);
    m = toMesh(device, mergeGeo(parts.map(([g]) => g)), true, ids, skin);
    m.aabb = aabb;
    cache.set(key, m);
  }
  return m;
}

/** Everything a pose can set; `animate` eases the character toward it. Angles in radians, offsets in model units. */
const REST = {
  /** Legs: `leg` swings them opposite ways, `legB` both the same way, `limp` (0..1) shortens the right leg's swing, `legZ` splays them. */
  leg: 0,
  legB: 0,
  limp: 0,
  legZ: 0,
  /** Arms: swing forward/up (`aL`, `aR`) and out to the side (`aLz`, `aRz`; negative on the left is outward). */
  aL: 0,
  aR: 0,
  aLz: 0,
  aRz: 0,
  /** Head: nod (positive looks up), turn, tilt, and a size pulse. */
  headX: 0,
  headY: 0,
  headZ: 0,
  hs: 1,
  /** Torso: forward lean, shoulder twist, sideways roll, breadth and height pulses (breathing, jiggle). */
  lean: 0,
  twist: 0,
  bodyZ: 0,
  bw: 1,
  bh: 1,
  /** Whole character: pitch, lift, roll, vertical squash; `bob` is the step bounce (not eased). */
  rootX: 0,
  rootY: 0,
  rootZ: 0,
  squash: 1,
  bob: 0,
};
/** A pose target: REST's fields plus the two leg swings worked out from them (`legL`, `legR`). */
type Target = typeof REST & { legL: number; legR: number };
/**
 * Back to REST, field by field. Runs for every chibi every frame: a plain write per field on one fixed shape,
 * where `Object.assign` (and keyed `p[key]` stores) took a generic path that boxed each number afresh.
 */
function restTarget(T: Target): Target {
  T.leg = 0;
  T.legB = 0;
  T.limp = 0;
  T.legZ = 0;
  T.aL = 0;
  T.aR = 0;
  T.aLz = 0;
  T.aRz = 0;
  T.headX = 0;
  T.headY = 0;
  T.headZ = 0;
  T.hs = 1;
  T.lean = 0;
  T.twist = 0;
  T.bodyZ = 0;
  T.bw = 1;
  T.bh = 1;
  T.rootX = 0;
  T.rootY = 0;
  T.rootZ = 0;
  T.squash = 1;
  T.bob = 0;
  T.legL = 0;
  T.legR = 0;
  return T;
}
/** The eased values, in the order they are stepped. */
const EASED = [
  'legL',
  'legR',
  'legZ',
  'aL',
  'aR',
  'aLz',
  'aRz',
  'headX',
  'headY',
  'headZ',
  'hs',
  'lean',
  'twist',
  'bodyZ',
  'bw',
  'bh',
  'rootX',
  'rootY',
  'rootZ',
  'squash',
] as const;
/** The eased values at rest (a fresh chibi, and one reset for reuse). */
const EASED_REST = {
  legL: 0,
  legR: 0,
  legZ: 0,
  aL: 0,
  aR: 0,
  aLz: 0,
  aRz: 0,
  headX: 0,
  headY: 0,
  headZ: 0,
  hs: 1,
  lean: 0,
  twist: 0,
  bodyZ: 0,
  bw: 1,
  bh: 1,
  rootX: 0,
  rootY: 0,
  rootZ: 0,
  squash: 1,
};
const sin = Math.sin,
  cos = Math.cos,
  abs = Math.abs,
  pos = (v: number) => Math.max(0, v);
/** Now and then (about one second in seven) something in a zombie twitches: 0, briefly up to 1. */
const ticOf = (ph: number, phase: number): number => pos(sin(ph * 0.9 + phase) - 0.93) / 0.07;

export class Chibi implements HordeItem {
  readonly group = new pc.Entity('chibi');
  readonly root = new pc.Entity('root'); // tilts/squashes without touching the shadow; draws the merged mesh
  // Transform-only part nodes (not in the scene graph): their local transforms,
  // relative to root, are packed into `parts` for the vertex shader.
  readonly head = new pc.GraphNode();
  readonly body = new pc.GraphNode();
  readonly armL = new pc.GraphNode();
  readonly armR = new pc.GraphNode();
  readonly legL = new pc.GraphNode();
  readonly legR = new pc.GraphNode();
  private readonly nodes = [this.body, this.head, this.armL, this.armR, this.legL, this.legR];
  readonly parts: Float32Array;
  readonly motion: Movement | null;
  phase = 0;
  punch = 0; // hit squash, decays to 0
  /** A survivor's look pitch (radians, + up): with a gun up ('aim', 'run', 'scope') the arms and head follow it. */
  aimPitch = 0;
  /**
   * A survivor's close-in swing, where the weapon points (remotes.ts MATE_SWINGS): yaw (radians, + to their left) and
   * pitch (radians, + tips it up). The 'swing' and 'slash' poses' arms follow it. Null: the pose plays on its own.
   */
  swingYaw: number | null = null;
  swingPitch = 0;
  private readonly headBaseY: number;
  private readonly bodyBaseY: number;
  /** Shoulder half-width and the head's resting scale. */
  private readonly armX: number;
  private readonly armY: number;
  private readonly headS: number;
  /** A signature boss (bossmodels.ts): which, and its pivots. Its part slots hold other things (see `placeBoss`). */
  private readonly boss: BossKind | null;
  private readonly rig: BossRig | null;
  /** Boss act (shared/bosses.ts auxAct) last posed, and seconds in it. */
  private act = 0;
  private actT = 0;
  /** The Snorer: an extra turn about his long axis (radians), for the roll down the bank when he is done for (remotes.ts). */
  spin = 0;
  /** An Under-Bed holding an ankle: metres (at its own scale) from its spot to its victim, set by remotes.ts; it slides out far enough for its hands to get there. */
  reach = 1.6;
  /** The root's turn about Y and its slide along Z (an Under-Bed lying under its prop; chibi.ts animate). Not eased. */
  private rootYaw = 0;
  private rootOff = 0;
  /** Bell Ringer: seconds left of the slam (set by bosses.ts on BFX.BELL_SLAM): the bell is driven into the floor. */
  slamT = 0;
  /** Counting Sheep: seconds left of a hurdle hop arc (set by bosses.ts on BFX.SHEEP_HOP). */
  hopT = 0;
  /** Seated weight (0..1) when a survivor is riding the Dream Wheel. */
  private seatW = 0;
  /** Bell Ringer: where the bell is in root space (eased), and where the pose wants it. */
  private readonly bellAt = { x: 0, y: 1.17, z: 0.44, rx: -0.18, rz: 0 };
  private readonly bellTo = { x: 0, y: 1.17, z: 0.44, rx: -0.18, rz: 0, k: 12 };
  /** What makes this one move unlike the next: how it carries its arms (0 both out, 1 one hanging + a limp, 2 hunched and low) and which way its head lolls. */
  private style = 0;
  private loll = 0;
  /** Choose the same mannerisms for each actor on every client and pool reuse. */
  manner(id: number) {
    let v = (id ^ 0xa1be17) >>> 0;
    const unit = () => (v = (Math.imul(v, 1664525) + 1013904223) >>> 0) / 4294967296;
    unit();
    this.phase = unit() * 10;
    const k = unit();
    this.style = k < 0.4 ? 0 : k < 0.7 ? 1 : 2;
    this.loll = (unit() - 0.5) * 0.5;
  }
  private readonly tgt: Target = restTarget({ ...REST, legL: 0, legR: 0 });
  // Smoothed pose values (kept here so we never read rotations back from the engine).
  private p = { ...EASED_REST };
  /** The rigged draws (see `onScreen`); none when the horde draws it. */
  private readonly draws: pc.MeshInstance[] | null = null;
  readonly mesh: pc.Mesh;
  /** The coarse mesh the horde draws it with when far off (null: always `mesh`). */
  readonly far: pc.Mesh | null;
  /** Where the ring shadow lies (a transform only when the horde draws it). */
  private readonly shadowWidth: number;
  readonly shadowNode: pc.GraphNode;
  // Horde bookkeeping (see HordeItem).
  private _visible = true;
  drawn = false;
  hordeAt = -1;
  lod = 0;

  /**
   * `instanced` (zombies): drawn by the horde, in a handful of draws for the whole crowd, rather than by
   * render components of its own. Such a chibi stays out of the scene graph: `group` and `root` only carry
   * its transforms, and `visible` (not `group.enabled`) shows and hides it.
   */
  constructor(
    readonly look: ChibiLook,
    readonly instanced = false,
    farOnly = false,
  ) {
    this.manner(look.skin ^ look.shirt);
    const k = [
      look.skin,
      look.shirt,
      look.pants,
      look.hair,
      look.style,
      look.zombie ?? 'p',
      look.eye ?? 0,
      look.extra ?? '',
      look.size ?? 0,
    ].join('|');
    const z = look.zombie,
      boss = isBossKind(z) ? z : null,
      rig = boss ? BOSS_RIG[boss] : null;
    this.boss = boss;
    this.rig = rig;
    this.parts = new Float32Array((instanced ? CHIBI_PARTS : SURVIVOR_PARTS) * 12);
    this.motion =
      boss && boss !== 'nurse' && boss !== 'bell' ? null : new Movement(look, this.nodes);
    if (this.motion && boss === 'bell') this.motion.bell = this.bellAt;
    const build = (): Segment[] => (boss ? signature(boss, look) : citizen(look, !farOnly));
    this.far = instanced && z && !boss ? cachedChibi(`${k}|far`, () => citizen(look, false)) : null;
    const mesh = cachedChibi(
      farOnly && !boss ? `${k}|far` : k,
      build,
      boss === 'snorer' ? SNORER_AABB : boss ? BOSS_AABB : POSE_AABB,
    );
    this.bodyBaseY = rig?.bodyY ?? 0;
    this.headBaseY = rig?.headY ?? 0;
    this.headS = rig?.headS ?? 1;
    this.armX = rig?.armX ?? 0;
    this.armY = rig?.armY ?? 0;
    const lx = rig?.legX ?? 0;
    const hipY = boss === 'snacker' ? 0.43 : 0.397;
    this.legL.setLocalPosition(-lx, hipY, 0);
    this.legR.setLocalPosition(lx, hipY, 0);
    this.mesh = mesh;
    if (!instanced) {
      const meshInstances = [draw(mesh, toonPartsMat)];
      for (const mi of meshInstances) mi.setParameter('uParts[0]', this.parts);
      this.draws = meshInstances;
      this.root.addComponent('render', {
        meshInstances,
        castShadows: false,
        receiveShadows: false,
        layers: [WORLD, CAST],
      });
    }
    this.place(0);
    const shadow = (this.shadowNode = instanced
      ? new pc.GraphNode('shadow')
      : meshEntity(shadowMesh, shadowMat));
    const ss = rig ? rig.shadow : z === 'brute' || z === 'puffer' ? 1.5 : z === 'charger' ? 1.3 : 1;
    this.shadowWidth = ss;
    shadow.setLocalPosition(0, 0.017, 0);
    shadow.setLocalScale(ss, 1, ss);
    this.group.addChild(this.root);
    this.group.addChild(shadow);
    if (instanced) (horde ??= new Horde(shadowMesh, SHADOW_ALPHA)).add(this);
  }

  /** Shown or hidden (a pooled spare, one out in the fog). The horde's zombies use this; others may too. */
  get visible(): boolean {
    return this._visible;
  }
  set visible(v: boolean) {
    this._visible = v;
    if (!this.instanced) this.group.enabled = v;
  }

  /** Procedural pose. `t` is seconds, `dt` frame delta; `aux`: a boss's act and flags (ZombieSnap[7]), or for a survivor in a hands-busy pose 1 = walking. */
  animate(pose: Pose, t: number, dt: number, aux = 0): void {
    const ph = t + this.phase,
      kind = this.look.zombie,
      z = !!kind;
    const T = restTarget(this.tgt),
      style = this.style;
    const tic = ticOf(ph, this.phase);
    // An Under-Bed under its prop (aux: shared/specials.ts UBACT) lies flat, whatever its state says.
    let lying = false,
      offTo = 0;
    if (kind === 'underbed') {
      const mode = aux & 15,
        p = this.p;
      if (mode !== this.act) {
        // Hiding it lies on its back, feet out; grabbing, on its front, arms out. The turn between them is a snap
        // (bosses.ts covers it with a puff), and so is the turn onto its front before it gets up.
        if (mode === UBACT.HIDE) {
          p.rootX = Math.PI / 2;
          p.rootY = 0.2;
          this.rootYaw = Math.PI;
          this.rootOff = -0.24;
        } else {
          if (this.act === UBACT.HIDE || mode === UBACT.GRAB) {
            p.rootX = -Math.PI / 2;
            p.rootY = 0.2;
          }
          this.rootYaw = 0;
          if (mode === UBACT.GRAB) this.rootOff = 0.5;
        }
        this.act = mode;
      }
      lying = mode !== UBACT.OUT;
      if (mode === UBACT.HIDE) {
        // Only the slippers show: toes up, tapping, now and then a kick.
        offTo = -0.24;
        T.rootX = Math.PI / 2;
        T.rootY = 0.2;
        T.leg = sin(ph * 3.1) * 0.22 + tic * 0.5;
        T.legZ = 0.12;
        T.aL = T.aR = 0.2;
        T.headZ = sin(ph * 2) * 0.1;
      } else if (mode === UBACT.GRAB) {
        // Out to the shoulders, both hands round an ankle, hauling on it; the slippers drum on the floor behind.
        const tug = sin(ph * 9);
        offTo = Math.max(0.3, Math.min(1.15, this.reach - 1.32)) + tug * 0.05;
        T.rootX = -Math.PI / 2;
        T.rootY = 0.2;
        T.aL = T.aR = 2.95 + tug * 0.12;
        T.aLz = 0.16;
        T.aRz = -0.16;
        T.headX = 0.75;
        T.headZ = sin(ph * 13) * 0.12;
        T.leg = sin(ph * 12) * 0.5;
        T.hs = 1 + pos(tug) * 0.04;
      }
    }
    this.rootOff += (offTo - this.rootOff) * Math.min(1, dt * 10);
    if (this.boss) this.bossPose(this.boss, T, pose, ph, dt, aux);
    else if (lying) {
      /* posed above */
    } else if (kind === 'toothfairy' && tfAct(aux) === TFACT.TRIPPED) {
      // Tripped over her own tutu: sprawled sitting on the floor, legs splayed, arms flailing.
      T.rootY = -0.28;
      T.rootX = -0.78;
      T.lean = -0.35;
      T.legZ = 0.55;
      T.aL = 1.5 + sin(ph * 18) * 0.45;
      T.aR = 1.5 - sin(ph * 18) * 0.45;
      T.aLz = -0.5;
      T.aRz = 0.5;
      T.headZ = sin(ph * 12) * 0.26;
      T.headX = 0.35;
    } else
      switch (pose) {
        case 'idle': {
          const breath = sin(ph * 2.2);
          T.bob = breath * 0.012;
          T.aLz = -0.12;
          T.aRz = 0.12;
          if (!z) {
            T.headZ = sin(ph * 1.3) * 0.04;
            T.aL = T.aR = 0.05;
            T.bh = 1 + breath * 0.015;
            break;
          }
          T.bh = 1 + breath * 0.03;
          switch (kind) {
            case 'leaper':
              // Down on its haunches, hands on the floor, head snapping from side to side.
              T.squash = 0.86;
              T.lean = 0.55;
              T.rootY = -0.05;
              T.aL = T.aR = 0.95;
              T.aLz = -0.25;
              T.aRz = 0.25;
              T.legZ = 0.35;
              T.headX = 0.3;
              T.headY = sin(ph * 1.2) * 0.6;
              T.headZ = tic * 0.4;
              break;
            case 'puffer':
              // Swelling and sagging, arms shoved out by the belly, the odd hiccup.
              T.bw = 1 + sin(ph * 1.6) * 0.05;
              T.bh = 1 - sin(ph * 1.6) * 0.04;
              T.rootZ = sin(ph * 0.8) * 0.06;
              T.aL = T.aR = 0.15;
              T.aLz = -0.55;
              T.aRz = 0.55;
              T.headZ = sin(ph * 1.3) * 0.1;
              T.bob += tic * 0.05;
              T.squash = 1 + tic * 0.05;
              T.hs = 1 + tic * 0.06;
              break;
            case 'brute':
              // Knuckles hanging, shoulders heaving, the head swinging slowly round for something to hit.
              T.lean = 0.3;
              T.aL = T.aR = 0.45 + sin(ph * 1.5) * 0.06;
              T.aLz = -0.3;
              T.aRz = 0.3;
              T.bh = 1 + sin(ph * 1.5) * 0.05;
              T.bw = 1 + sin(ph * 1.5) * 0.03;
              T.headX = -0.15;
              T.headY = sin(ph * 0.5) * 0.3;
              T.headZ = sin(ph * 1.1) * 0.05;
              break;
            case 'charger': {
              // Asleep on its feet: the head sinks, sinks, and jerks back up.
              const n = (ph * 0.3) % 1,
                nod = n < 0.85 ? n / 0.85 : (1 - n) / 0.15;
              T.headX = -0.6 * nod;
              T.lean = 0.12 + nod * 0.25;
              T.aR = 0.15;
              T.aRz = 0.15;
              T.aL = 0.1;
              T.rootZ = -0.05 + sin(ph * 0.9) * 0.04;
              T.bh = 1 + sin(ph * 1.2) * 0.04;
              T.headZ = sin(ph * 0.9) * 0.08;
              break;
            }
            case 'drooler':
              // Swaying with the head lolled back, arms dangling.
              T.lean = -0.1;
              T.headX = 0.25;
              T.headZ = sin(ph * 0.9) * 0.3;
              T.bodyZ = sin(ph * 0.9) * 0.1;
              T.rootZ = sin(ph * 0.9) * 0.05;
              T.aL = sin(ph * 0.9 + 1) * 0.15;
              T.aR = -T.aL;
              break;
            case 'alarm':
              // Hugging the clock and looking over both shoulders, knees knocking.
              T.headY = sin(ph * 3.1) * 0.6;
              T.headZ = sin(ph * 2.3) * 0.06;
              T.aR = 1.15;
              T.aRz = -0.55;
              T.aL = 1.0;
              T.aLz = 0.5;
              T.lean = 0.25;
              T.leg = sin(ph * 14) * 0.08;
              T.squash = 0.97;
              break;
            case 'snatcher':
              // Standing tall, fiddling with the scarf, peering about.
              T.lean = -0.05;
              T.aR = 1.2 + sin(ph * 2) * 0.15;
              T.aRz = -0.6;
              T.aL = 0.05;
              T.headZ = sin(ph * 1.1) * 0.12;
              T.headY = sin(ph * 0.6) * 0.4;
              T.bodyZ = sin(ph * 1.1) * 0.05;
              break;
            case 'piggyback': {
              // Can't keep still: bouncing on the spot, arms waving.
              const hop = abs(sin(ph * 5));
              T.bob = hop * 0.06;
              T.squash = 0.93 + hop * 0.09;
              T.aL = 2.4 + sin(ph * 10) * 0.3;
              T.aR = 2.4 - sin(ph * 10) * 0.3;
              T.aLz = -0.5;
              T.aRz = 0.5;
              T.headZ = sin(ph * 5) * 0.2;
              T.legZ = 0.2;
              break;
            }
            default:
              // Commons: swaying on the spot, weight shifting, the head drifting round and now and then jerking up.
              T.lean = style === 2 ? 0.25 : 0.12;
              T.headZ = this.loll + sin(ph * 1.3) * 0.18;
              T.headY = sin(ph * 0.7 + this.phase) * 0.35;
              T.headX = -0.08 + tic * 0.3;
              T.aL = 0.25 + sin(ph * 1.7) * 0.1;
              T.aR = style === 1 ? 0.05 : 0.25 + sin(ph * 1.7 + 1) * 0.1;
              T.bodyZ = sin(ph * 1.1) * 0.06;
              T.rootZ = sin(ph * 1.1) * 0.03;
              T.leg = sin(ph * 1.1) * 0.05;
              if (kind === 'tinpot') {
                T.aL = 1.6 + sin(ph * 1.7) * 0.12;
                T.headY *= 0.4;
              } // spoon at the ready
          }
          break;
        }
        case 'doze': {
          // Chin sinks onto the chest, then lifts as the sleeper catches itself.
          const nod = (ph * 0.42) % 1;
          const dip = nod < 0.85 ? nod / 0.85 : (1 - nod) / 0.15;
          T.headX = -0.18 - dip * 0.48;
          T.headZ = this.loll + dip * 0.14;
          T.lean = 0.12 + dip * 0.22;
          T.aL = T.aR = 0.14;
          T.bh = 1 + sin(ph * 1.9) * 0.025;
          break;
        }
        case 'rubEyes':
          // One sleeve brushes the sleepy face while the other arm hangs loose.
          T.aR = 2.28 + cos(ph * 8) * 0.09;
          T.aRz = -0.22 + sin(ph * 8) * 0.16;
          T.aL = 0.12;
          T.headX = -0.72;
          T.headY = -0.28;
          T.headZ = -0.1;
          T.twist = 0.13;
          break;
        case 'shuffle': {
          const step = sin(ph * 5.4);
          T.leg = step * 0.44;
          T.aL = 0.28 - step * 0.16;
          T.aR = 0.18 + step * 0.16;
          T.lean = 0.18;
          T.headX = -0.22;
          T.headZ = this.loll;
          T.rootZ = step * 0.055;
          T.bob = abs(cos(ph * 5.4)) * 0.025;
          break;
        }
        case 'climb': {
          // Reach over the lip with one hand, pull the chest forward and tuck a knee.
          const pull = sin(ph * 7);
          T.aL = 1.85 + pull * 0.55;
          T.aR = 1.85 - pull * 0.55;
          T.aLz = -0.18;
          T.aRz = 0.18;
          T.lean = 0.42;
          T.headX = 0.25;
          T.leg = 0.72 * pull;
          T.squash = 0.9;
          break;
        }
        case 'alert': {
          // Chin up, one hand out, two short weight shifts before the first full stride.
          const step = sin(ph * 17);
          T.headX = 0.28;
          T.lean = -0.12;
          T.aL = 1.15;
          T.aR = 0.55;
          T.twist = 0.2;
          T.leg = step * 0.45;
          T.rootZ = step * 0.09;
          T.bob = abs(step) * 0.025;
          break;
        }
        case 'run': {
          if (!z) {
            const s = sin(ph * 13);
            T.leg = s * 0.95;
            T.bob = abs(cos(ph * 13)) * 0.05;
            T.lean = 0.12;
            T.aL = 1.25;
            T.aR = 1.4;
            T.aLz = 0.45;
            T.aRz = -0.1;
            break;
          } // survivors keep their gun up
          switch (kind) {
            case 'leaper': {
              // Loping low on all fours.
              const s = sin(ph * 16);
              T.leg = s * 1.1;
              T.bob = abs(cos(ph * 16)) * 0.07;
              T.lean = 0.75;
              T.squash = 0.9;
              T.rootY = -0.06;
              T.aL = 1.5 + s * 0.7;
              T.aR = 1.5 - s * 0.7;
              T.twist = s * 0.2;
              T.headX = 0.15;
              break;
            }
            case 'puffer': {
              // Waddling, the belly slopping from side to side.
              const s = sin(ph * 8.5),
                j = cos(ph * 17);
              T.leg = s * 0.55;
              T.rootZ = s * 0.16;
              T.bodyZ = -s * 0.08;
              T.bob = abs(cos(ph * 8.5)) * 0.04;
              T.bh = 1 + j * 0.05;
              T.bw = 1 - j * 0.03;
              T.aL = 0.3 - s * 0.3;
              T.aR = 0.3 + s * 0.3;
              T.aLz = -0.6;
              T.aRz = 0.6;
              T.lean = 0.1;
              T.headZ = -s * 0.12;
              break;
            }
            case 'brute': {
              // Stomping: every footfall lands with the whole weight, arms pumping like pistons.
              const s = sin(ph * 9.5),
                c = abs(cos(ph * 9.5));
              T.leg = s * 0.8;
              T.bob = c * 0.09;
              T.squash = 0.95 + c * 0.07;
              T.lean = 0.4;
              T.rootZ = s * 0.07;
              T.twist = s * 0.25;
              T.aL = 0.9 - s * 0.8;
              T.aR = 0.9 + s * 0.8;
              T.aLz = -0.35;
              T.aRz = 0.35;
              T.headX = -0.1;
              T.headZ = s * 0.06;
              break;
            }
            case 'charger': {
              // Lumbering, listing toward the big arm it drags along.
              const s = sin(ph * 11);
              T.leg = s * 0.85;
              T.bob = abs(cos(ph * 11)) * 0.05;
              T.lean = 0.35;
              T.aR = 0.25 + s * 0.15;
              T.aRz = 0.2;
              T.aL = 1.0 - s * 0.7;
              T.rootZ = -0.07 + s * 0.05;
              T.headZ = -0.1;
              T.twist = s * 0.12;
              break;
            }
            case 'drooler': {
              // Shuffling, arms swinging loose, head rolling.
              const s = sin(ph * 10);
              T.leg = s * 0.5;
              T.bob = abs(cos(ph * 10)) * 0.03;
              T.lean = 0.05;
              T.aL = 0.2 - s * 0.4;
              T.aR = 0.2 + s * 0.4;
              T.headX = 0.2;
              T.headZ = sin(ph * 5) * 0.3;
              T.bodyZ = s * 0.1;
              T.rootZ = s * 0.05;
              break;
            }
            case 'alarm': {
              // Scurrying on tiptoe with the clock clutched tight, glancing back.
              const s = sin(ph * 19);
              T.leg = s * 0.6;
              T.bob = abs(cos(ph * 19)) * 0.035;
              T.lean = 0.3;
              T.aR = 1.15;
              T.aRz = -0.55;
              T.aL = 1.0;
              T.aLz = 0.5;
              T.headY = sin(ph * 4) * 0.5;
              T.squash = 0.96;
              break;
            }
            case 'snatcher': {
              // Long loping strides, arms swinging wide against the legs.
              const s = sin(ph * 10.5);
              T.leg = s * 1.15;
              T.bob = abs(cos(ph * 10.5)) * 0.06;
              T.lean = 0.12;
              T.aL = 0.2 - s * 0.9;
              T.aR = 0.2 + s * 0.9;
              T.twist = s * 0.22;
              T.headZ = s * 0.1;
              T.bodyZ = s * 0.04;
              break;
            }
            case 'piggyback': {
              // Skipping, arms flailing overhead.
              const s = sin(ph * 17),
                c = abs(cos(ph * 17));
              T.leg = s;
              T.bob = c * 0.1;
              T.squash = 1 + c * 0.05;
              T.aL = 2.5 + s * 0.4;
              T.aR = 2.5 - s * 0.4;
              T.aLz = -0.4;
              T.aRz = 0.4;
              T.headZ = s * 0.25;
              T.lean = 0.2;
              break;
            }
            case 'weeper': {
              // Flat-out and furious: head thrashing, claws raking the air.
              const s = sin(ph * 20);
              T.leg = s * 1.2;
              T.bob = abs(cos(ph * 20)) * 0.06;
              T.lean = 0.7;
              T.aL = 1.7 + s * 0.9;
              T.aR = 1.7 - s * 0.9;
              T.aLz = -0.5;
              T.aRz = 0.5;
              T.headZ = sin(ph * 27) * 0.2;
              T.headX = 0.2;
              T.twist = s * 0.3;
              break;
            }
            case 'toothfairy': {
              // Frantic tiptoe sprinter clutching the coin pouch when fleeing; sneaky crouch while stalking.
              const flee = tfAct(aux) === TFACT.FLEE,
                freq = flee ? 22 : 14,
                s = sin(ph * freq);
              T.leg = s * (flee ? 1.05 : 0.75);
              T.bob = abs(cos(ph * freq)) * (flee ? 0.06 : 0.035);
              T.lean = flee ? 0.42 : 0.25;
              T.aR = flee ? 0.85 : 1.05 + s * 0.35;
              T.aRz = flee ? -0.45 : 0.1;
              T.aL = 0.9 - s * 0.55;
              T.headY = flee ? sin(ph * 6) * 0.45 : 0;
              T.headZ = s * 0.1;
              break;
            }
            case 'floatie': {
              // Rubbery bouncing waddle around the swim ring.
              const s = sin(ph * 11),
                c = cos(ph * 22);
              T.leg = s * 0.85;
              T.bob = abs(c) * 0.05;
              T.rootZ = s * 0.11;
              T.bw = 1 + c * 0.06;
              T.bh = 1 - c * 0.05;
              T.aL = 0.75 - s * 0.4;
              T.aR = 0.75 + s * 0.4;
              T.aLz = -0.45;
              T.aRz = 0.45;
              T.lean = 0.18;
              break;
            }
            default: {
              // Commons shamble, each in its own way (see `style`); the shoulders roll with every step.
              const s = sin(ph * 13);
              T.leg = s * 0.95;
              T.bob = abs(cos(ph * 13)) * 0.05;
              T.lean = 0.28;
              T.twist = s * 0.18;
              T.bodyZ = s * 0.06;
              T.headZ = this.loll + sin(ph * 6.5) * 0.16;
              T.headX = -0.05 + sin(ph * 26) * 0.04;
              T.headY = -T.twist * 0.5;
              T.aL = 1.35 + sin(ph * 9) * 0.22;
              T.aR = 1.45 + cos(ph * 8) * 0.22;
              if (style === 1) {
                T.aR = 0.2 + s * 0.3;
                T.aRz = 0.2;
                T.limp = 0.55;
                T.rootZ = s * 0.06;
              } // one arm hanging, dragging a foot
              else if (style === 2) {
                T.lean = 0.42;
                T.aL = 0.9 + s * 0.35;
                T.aR = 0.9 - s * 0.35;
                T.aLz = -0.25;
                T.aRz = 0.25;
                T.headZ += 0.2;
              } // hunched, reaching low
              if (kind === 'tinpot') {
                T.leg = s * 0.7;
                T.twist = 0;
                T.rootZ = s * 0.09;
                T.lean = 0.15;
                T.aL = 1.9 + s * 0.3;
                T.aR = 1.2;
                T.aRz = 0;
                T.limp = 0;
              } // a stiff, clanking march, spoon aloft
            }
          }
          break;
        }
        case 'aim':
          T.aL = 1.25;
          T.aR = 1.4;
          T.aLz = 0.45;
          T.aRz = -0.1;
          T.bob = sin(ph * 2.2) * 0.01;
          T.bh = 1 + sin(ph * 2.2) * 0.015;
          break;
        case 'attack': {
          const s = sin(ph * 16);
          switch (kind) {
            case 'brute': {
              // Both fists hauled overhead and brought down together.
              const b = sin(ph * 7.5),
                up = pos(b),
                dn = pos(-b);
              T.aL = T.aR = 1.3 + up * 1.6 - dn * 0.7;
              T.aLz = -0.2;
              T.aRz = 0.2;
              T.lean = -0.1 * up + 0.6 * dn;
              T.squash = 1 + up * 0.05 - dn * 0.1;
              T.bob = up * 0.04;
              T.headX = up * 0.3 - dn * 0.3;
              break;
            }
            case 'leaper': {
              // A blur of raking claws from a crouch.
              const r = sin(ph * 22);
              T.aL = 1.3 + r * 0.9;
              T.aR = 1.3 - r * 0.9;
              T.lean = 0.55;
              T.squash = 0.92;
              T.headZ = r * 0.15;
              T.twist = r * 0.3;
              T.legZ = 0.2;
              break;
            }
            case 'charger': {
              // A backhand swat with the big arm, the body turning into it.
              const b = sin(ph * 9);
              T.aR = 1.3 + b * 0.4;
              T.aRz = b * 1.1;
              T.twist = -b * 0.5;
              T.aL = 0.4;
              T.lean = 0.3;
              T.headZ = b * 0.1;
              break;
            }
            case 'drooler':
              // A feeble one-handed slap.
              T.aR = 1.2 + sin(ph * 10) * 0.7;
              T.aL = 0.2;
              T.headX = 0.2;
              T.lean = 0.1;
              T.headZ = sin(ph * 5) * 0.2;
              break;
            case 'piggyback': {
              // Hopping up to scratch and bite.
              const r = sin(ph * 24);
              T.aL = 1.6 + r * 0.8;
              T.aR = 1.6 - r * 0.8;
              T.bob = abs(sin(ph * 12)) * 0.07;
              T.lean = 0.3;
              T.headX = -abs(r) * 0.2;
              T.headZ = r * 0.15;
              break;
            }
            case 'weeper': {
              // Wide, wild slashes with the whole body behind them.
              const r = sin(ph * 18);
              T.aL = 1.6 + r * 1.1;
              T.aR = 1.6 - r * 1.1;
              T.aLz = -0.6;
              T.aRz = 0.6;
              T.twist = r * 0.5;
              T.lean = 0.5;
              T.headZ = sin(ph * 31) * 0.2;
              T.bob = abs(r) * 0.03;
              break;
            }
            case 'tinpot': {
              // Headbutts with the pot while the spoon comes down.
              const b = pos(sin(ph * 10));
              T.lean = 0.25 + b * 0.5;
              T.headX = -b * 0.4;
              T.aL = 1.9 - b * 1.2;
              T.aR = 0.6;
              T.bob = b * 0.03;
              T.squash = 1 - b * 0.05;
              break;
            }
            default:
              // Claws swiping left, right, left; the shoulders turn into each swipe and the head lunges to bite.
              T.aL = 1.2 + s * 0.9;
              T.aR = 1.2 - s * 0.9;
              T.lean = 0.35;
              T.headZ = s * 0.12;
              T.bob = abs(s) * 0.03;
              if (z) {
                T.twist = s * 0.3;
                T.headX = -0.1 + abs(s) * 0.15;
              }
          }
          break;
        }
        case 'stagger':
          T.lean = -0.55;
          T.aL = T.aR = -0.6;
          T.aLz = -0.9;
          T.aRz = 0.9;
          T.headZ = sin(ph * 20) * 0.2;
          T.leg = sin(ph * 18) * 0.4;
          // Reeling: head thrown back, shoulders wrenched round, knees buckling outward.
          if (z) {
            T.headX = 0.35;
            T.twist = sin(ph * 9) * 0.4;
            T.bodyZ = sin(ph * 20) * 0.1;
            T.legZ = 0.15;
          }
          break;
        case 'sit':
          // The Weeper: knees up, face in her hands, rocking, shoulders shaking with every sob.
          T.rootY = -0.2;
          T.lean = 0.75 + sin(ph * 1.4) * 0.08;
          T.aL = T.aR = 2.15 + sin(ph * 9) * 0.05;
          T.aLz = 0.45;
          T.aRz = -0.45;
          T.headZ = sin(ph * 2.1) * 0.07;
          T.headX = -0.2;
          T.bob = abs(sin(ph * 4.4)) * 0.018;
          T.squash = 0.9;
          T.bh = 1 + abs(sin(ph * 4.4)) * 0.04;
          T.legZ = 0.1;
          break;
        case 'swing': {
          // Bat: both hands on it, a flat sweep across the body with the shoulders turning (+1 wound up to the right, -1 swept left).
          const s =
            this.swingYaw === null ? sin(ph * 13) : Math.max(-1, Math.min(1, -this.swingYaw / 1.4));
          T.aR = 1.45;
          T.aL = 1.35;
          T.aRz = -0.2 + s * 0.95;
          T.aLz = 0.5 + s * 0.8;
          T.lean = 0.2;
          T.rootZ = -s * 0.1;
          T.headZ = s * 0.08;
          T.twist = -s * 0.35;
          break;
        }
        case 'slash': {
          // Shears: quick one-handed cuts, up to one side and down to the other. Following a swing, the arm goes where
          // the blade points: raised with it tipped up, out to the right with it turned right.
          const sy = this.swingYaw;
          if (sy === null) {
            const s = sin(ph * 21);
            T.aR = 1.5 + s * 1.0;
            T.aRz = -0.3 + cos(ph * 21) * 0.7;
          } else {
            T.aR = 1.5 + Math.max(-1, Math.min(1, (this.swingPitch - 0.52) / 0.96));
            T.aRz = -0.3 + Math.max(-1, Math.min(1, -sy / 0.9)) * 0.7;
            T.twist = sy * 0.25;
          }
          T.aL = 0.5;
          T.aLz = 0.35;
          T.lean = 0.3;
          break;
        }
        case 'chop': {
          // Axe: both arms hauled overhead, then slammed down with the whole body.
          const s = sin(ph * 9.5),
            up = pos(s),
            dn = pos(-s);
          T.aL = T.aR = 1.4 + up * 1.5 - dn * 0.6;
          T.aLz = 0.25;
          T.aRz = -0.25;
          T.lean = -0.15 * up + 0.6 * dn;
          T.squash = 1 + up * 0.06 - dn * 0.1;
          T.bob = up * 0.03;
          break;
        }
        case 'windup':
          if (kind === 'weeper') {
            // Stirring: half risen, hands off her face, trembling. Back away.
            T.rootY = -0.08;
            T.lean = 0.4;
            T.aL = T.aR = 0.9;
            T.aLz = -0.7;
            T.aRz = 0.7;
            T.headZ = sin(ph * 26) * 0.16;
            T.rootZ = sin(ph * 33) * 0.035;
            T.squash = 0.96;
            T.headX = 0.15;
            T.headY = sin(ph * 3) * 0.3;
            T.bh = 1 + sin(ph * 14) * 0.04;
          } else if (kind === 'snatcher') {
            // Whirling the scarf overhead.
            T.aR = 2.9;
            T.aRz = sin(ph * 20) * 0.7;
            T.aL = 0.4;
            T.aLz = -0.4;
            T.lean = -0.2;
            T.rootZ = sin(ph * 20) * 0.05;
            T.headZ = cos(ph * 20) * 0.1;
            T.twist = cos(ph * 20) * 0.2;
            T.headX = 0.2;
          } else if (kind === 'charger') {
            // Head down, big arm cocked back, one foot scraping the ground.
            T.lean = 0.95;
            T.squash = 0.86;
            T.aL = -0.4;
            T.aR = -1.1;
            T.aRz = 0.35;
            T.leg = sin(ph * 16) * 0.7;
            T.limp = 1;
            T.headZ = sin(ph * 9) * 0.08;
            T.rootX = 0.08;
            T.rootZ = sin(ph * 30) * 0.03;
            T.headX = -0.45;
            T.bh = 1 + sin(ph * 8) * 0.05;
          } else if (kind === 'brute') {
            // Heaving a slab of the street overhead (bosses.ts draws the slab over its hands): about to throw.
            T.aL = T.aR = 2.95 + sin(ph * 30) * 0.04;
            T.aLz = 0.2;
            T.aRz = -0.2;
            T.lean = -0.18;
            T.squash = 1.04;
            T.headX = 0.3;
            T.legZ = 0.2;
            T.rootZ = sin(ph * 28) * 0.02;
            T.bh = 1 + sin(ph * 9) * 0.04;
          } else if (kind === 'drooler') {
            // Rears back, cheeks swelling, arms flung out.
            T.lean = -0.45;
            T.squash = 1.1;
            T.aL = T.aR = 0.6;
            T.aLz = -1.1;
            T.aRz = 1.1;
            T.headZ = sin(ph * 12) * 0.06;
            T.headX = 0.45;
            T.hs = 1.1 + sin(ph * 12) * 0.03;
          } else {
            // Coiled to spring, hindquarters wiggling like a cat's.
            T.squash = 0.72;
            T.lean = 0.5;
            T.aL = T.aR = -0.9;
            T.aLz = -0.5;
            T.aRz = 0.5;
            T.rootZ = sin(ph * 24) * 0.05;
            T.twist = sin(ph * 24) * 0.15;
            T.legZ = 0.3;
            T.headX = 0.3;
          }
          break;
        case 'charge': {
          const s = sin(ph * 22);
          T.lean = 1.05;
          T.leg = s * 1.1;
          T.bob = abs(cos(ph * 22)) * 0.07;
          T.aL = -0.6 + s * 0.3;
          T.aR = 1.5;
          T.aRz = -0.3;
          T.rootX = 0.15;
          T.headX = -0.4;
          T.twist = s * 0.12;
          T.rootZ = s * 0.04;
          break;
        }
        case 'pin': {
          const s = sin(ph * 11);
          if (kind === 'snatcher') {
            // Hauling the scarf in hand over hand, leaning back against the weight.
            T.lean = -0.4;
            T.aL = 1.5 + s * 0.5;
            T.aR = 1.5 - s * 0.5;
            T.headZ = s * 0.06;
            T.legB = 0.25;
            T.twist = s * 0.25;
            T.legZ = 0.2;
          } else if (kind === 'piggyback') {
            // Clinging on: arms hugged down round the victim's head, legs splayed, bouncing with glee.
            T.lean = 0.5;
            T.aL = T.aR = 0.9;
            T.aLz = 0.5;
            T.aRz = -0.5;
            T.legB = 1.0 + s * 0.15;
            T.legZ = 0.55;
            T.headZ = sin(ph * 15) * 0.25;
            T.bob = abs(s) * 0.04;
          } else {
            // Pounding with the big arm, the whole body dropping into each blow.
            T.lean = 0.55;
            T.aR = 1.7 + s * 1.0;
            T.aL = 0.5;
            T.headZ = s * 0.1;
            T.bob = pos(-s) * 0.05;
            T.squash = 1 - pos(-s) * 0.08;
            T.twist = -s * 0.25;
            T.headX = -0.2;
          }
          break;
        }
        case 'ring':
          // Clock held high and rattling, the whole body wobbling with it, feet drumming.
          T.aR = 2.85 + sin(ph * 42) * 0.18;
          T.aRz = 0.15;
          T.aL = 1.3 + sin(ph * 17) * 0.4;
          T.aLz = -0.4;
          T.headZ = sin(ph * 31) * 0.28;
          T.rootZ = sin(ph * 24) * 0.13;
          T.bob = abs(sin(ph * 24)) * 0.05;
          T.squash = 1.04;
          T.leg = sin(ph * 24) * 0.3;
          T.hs = 1 + abs(sin(ph * 24)) * 0.05;
          T.headX = 0.2;
          break;
        case 'leap':
          T.lean = 1.15;
          T.aL = T.aR = 2.6;
          T.rootX = -0.9;
          T.rootY = 0.45;
          T.squash = 1.12;
          // In the air: a Piggyback spread-eagled, anything else arrow-straight with its claws out front.
          if (kind === 'piggyback') {
            T.aLz = -0.9;
            T.aRz = 0.9;
            T.legZ = 0.6;
            T.legB = -0.4;
            T.headX = 0.3;
          } else {
            T.aLz = -0.3;
            T.aRz = 0.3;
            T.legB = -0.7;
            T.headX = 0.4;
          }
          break;
        case 'down':
          if (this.motion?.braced) {
            T.aL = 1.51;
            T.aR = 1.47;
            T.twist = -0.13;
            T.headX = this.aimPitch * 0.84 - 0.076 + sin(ph * 3.32) * 0.051;
            T.headZ = 0.086;
            break;
          }
          T.rootX = -Math.PI / 2;
          T.rootY = 0.22;
          T.aL = 2.6 + sin(ph * 3) * 0.2;
          T.aR = 0.4;
          T.headZ = sin(ph * 2) * 0.1;
          break;
        // Hands-busy survivor poses. `aux` 1: on the move, so the legs keep running under them.
        case 'lob':
          // Throwing arm cocked up behind the head, the other pointing the way it will go, weight on the back foot.
          T.aR = 3.3;
          T.aRz = -0.3;
          T.aL = 1.4;
          T.aLz = 0.2;
          T.lean = -0.12;
          T.twist = -0.35;
          T.headX = 0.1;
          break;
        case 'toss':
          // Flung over the top: the arm whipped forward and down, the shoulders turned through, leaning into it.
          T.aR = 1.1;
          T.aRz = 0.15;
          T.aL = 0.6;
          T.aLz = 0.3;
          T.lean = 0.3;
          T.twist = 0.3;
          break;
        case 'shove':
          // Both arms thrust straight out at chest height, leaning in behind them.
          T.aL = T.aR = 1.55;
          T.aLz = 0.2;
          T.aRz = -0.2;
          T.lean = 0.35;
          T.headX = -0.1;
          break;
        case 'reload':
          // Gun lowered and tipped in the right hand, the left working the magazine (or feeding shells), eyes on it.
          T.aR = 1.0;
          T.aRz = -0.05;
          T.aL = 0.95 + sin(ph * 9) * 0.28;
          T.aLz = 0.65 + sin(ph * 9) * 0.08;
          T.headX = -0.3;
          T.lean = 0.08;
          T.bob = sin(ph * 2.2) * 0.01;
          break;
        case 'heal':
          // Hunched over, both hands at the chest winding a bandage round and round.
          T.aL = 1.05 + sin(ph * 10) * 0.22;
          T.aR = 1.05 + cos(ph * 10) * 0.22;
          T.aLz = 0.75;
          T.aRz = -0.75;
          T.headX = -0.4;
          T.lean = 0.18;
          T.squash = 0.97;
          T.bh = 1 + sin(ph * 2.5) * 0.02;
          break;
        case 'carry':
          // A drum on the left shoulder, that arm thrown up over it, leaning away from the weight; the sidearm in the other hand.
          T.aL = 2.75;
          T.aLz = -0.32;
          T.aR = 1.3;
          T.aRz = -0.1;
          T.bodyZ = 0.1;
          T.headZ = -0.2;
          T.lean = 0.1;
          T.squash = 0.97;
          T.bob = sin(ph * 2.2) * 0.01;
          break;
        case 'scope':
          // Both hands up to the eye, the head laid over on the stock, very still.
          T.aL = 1.5;
          T.aR = 1.55;
          T.aLz = 0.62;
          T.aRz = -0.2;
          T.headZ = -0.24;
          T.headX = -0.06;
          T.lean = 0.12;
          T.twist = -0.18;
          T.squash = 0.97;
          T.bh = 1 + sin(ph * 1.6) * 0.01;
          break;
        case 'rooted':
          // An ankle held: aiming still, but hauling at the caught leg and swaying over it.
          // Read from across a car park: head right down at the feet, both arms flung out wide for balance and windmilling,
          // the free leg hauling up hard and being yanked back, the whole body rocking over the caught ankle.
          const tug = sin(ph * 7),
            yank = pos(sin(ph * 7));
          T.aL = 0.5 + tug * 0.5;
          T.aR = 0.5 - tug * 0.5;
          T.aLz = -1.25 - yank * 0.3;
          T.aRz = 1.25 + yank * 0.3;
          T.limp = 1;
          T.leg = 0.35 + yank * 0.85;
          T.legZ = 0.2;
          T.headX = -0.75;
          T.headZ = tug * 0.15;
          T.rootZ = tug * 0.16;
          T.lean = 0.3 + yank * 0.15;
          T.twist = tug * 0.25;
          T.bob = yank * 0.07;
          T.squash = 1 - (1 - yank) * 0.06;
          break;
        case 'revive':
          // Crouched over the downed teammate, both hands down on them, pushing in rhythm.
          T.rootY = -0.12;
          T.squash = 0.9;
          T.lean = 0.55;
          T.legZ = 0.3;
          T.headX = -0.25;
          T.aL = T.aR = 1.0 + sin(ph * 6) * 0.12;
          T.aLz = 0.25;
          T.aRz = -0.25;
          T.bob = pos(sin(ph * 6)) * 0.02;
          break;
        case 'ride':
          // Seated upright in a Dream Wheel gondola, weapon ready in hands.
          T.aL = 1.25;
          T.aR = 1.4;
          T.aLz = 0.45;
          T.aRz = -0.1;
          T.bob = sin(ph * 1.8) * 0.008;
          T.bh = 1 + sin(ph * 1.8) * 0.015;
          break;
      }
    // Gun up: the arms (and the head, less) tilt to where they look, so teammates see the angle they aim at.
    if (
      !z &&
      this.aimPitch &&
      (pose === 'aim' || pose === 'run' || pose === 'scope' || pose === 'ride')
    ) {
      T.aL += this.aimPitch;
      T.aR += this.aimPitch;
      T.headX += this.aimPitch * 0.6;
    }
    if (!z && aux && (pose === 'reload' || pose === 'heal' || pose === 'carry')) {
      const s = sin(ph * 13);
      T.leg = s * 0.95;
      T.bob = abs(cos(ph * 13)) * 0.05;
    }
    const crouch = this.motion?.weight ?? 0;
    T.lean += 0.58 * crouch;
    T.bob *= 1 - 0.85 * crouch;
    const k = Math.min(1, dt * 14),
      p = this.p;
    T.legL = T.leg + T.legB;
    T.legR = -T.leg * (1 - T.limp) + T.legB;
    // Ease every value in EASED toward its target (written out: see restTarget).
    p.legL += (T.legL - p.legL) * k;
    p.legR += (T.legR - p.legR) * k;
    p.legZ += (T.legZ - p.legZ) * k;
    p.aL += (T.aL - p.aL) * k;
    p.aR += (T.aR - p.aR) * k;
    p.aLz += (T.aLz - p.aLz) * k;
    p.aRz += (T.aRz - p.aRz) * k;
    p.headX += (T.headX - p.headX) * k;
    p.headY += (T.headY - p.headY) * k;
    p.headZ += (T.headZ - p.headZ) * k;
    p.hs += (T.hs - p.hs) * k;
    p.lean += (T.lean - p.lean) * k;
    p.twist += (T.twist - p.twist) * k;
    p.bodyZ += (T.bodyZ - p.bodyZ) * k;
    p.bw += (T.bw - p.bw) * k;
    p.bh += (T.bh - p.bh) * k;
    p.rootX += (T.rootX - p.rootX) * k;
    p.rootY += (T.rootY - p.rootY) * k;
    p.rootZ += (T.rootZ - p.rootZ) * k;
    p.squash += (T.squash - p.squash) * k;
    this.punch = Math.max(0, this.punch - dt * 6);
    // Bosses flinch in the torso (see `place`), not the root: a root squash would carry their weak spots off the hit spheres.
    const pu = this.boss ? 0 : this.punch * 0.22;
    if (this.boss === 'bell') {
      const a = this.bellAt,
        b = this.bellTo,
        e = Math.min(1, dt * b.k);
      a.x += (b.x - a.x) * e;
      a.y += (b.y - a.y) * e;
      a.z += (b.z - a.z) * e;
      a.rx += (b.rx - a.rx) * e;
      a.rz += (b.rz - a.rz) * e;
      this.slamT = Math.max(0, this.slamT - dt);
    }
    if (this.hopT > 0) this.hopT = Math.max(0, this.hopT - dt);
    this.seatW += ((pose === 'ride' || (!z && aux === 2) ? 1 : 0) - this.seatW) * k;
    if (this.seatW < 0.001) this.seatW = 0;
    if (this.motion) {
      const flat = lying || (pose === 'down' && !this.motion.braced);
      this.motion.advance(pose, ph, dt, this.aimPitch, !z && aux === 1, this.seatW, flat);
      const tipping = flat || Math.abs(p.rootX) > 0.92 || pose === 'leap';
      setRot(this.root, tipping ? p.rootX : p.rootX * 0.37, this.rootYaw, p.rootZ * 0.24);
      this.root.setLocalPosition(0, tipping ? p.rootY : Math.max(0, p.rootY * 0.42), this.rootOff);
      this.root.setLocalScale(1, 1, 1);
    } else {
      setRot(this.root, p.rootX, this.rootYaw, p.rootZ);
      this.root.setLocalPosition(0, p.rootY, this.rootOff);
      this.root.setLocalScale(1 + pu, p.squash - pu * 0.5, 1 + pu);
    }
    this.place(T.bob);
  }

  /** Pose the parts from the eased values (`bob`: step bounce) and hand them to the shader. */
  private place(bob: number): void {
    if (this.motion) {
      this.motion.place(this.p, bob, this.punch);
      this.packParts();
      return;
    }
    const p = this.p,
      ct = Math.cos(p.twist),
      st = Math.sin(p.twist),
      ax = this.armX;
    setRot(this.legL, p.legL, 0, -p.legZ);
    setRot(this.legR, p.legR, 0, p.legZ);
    // The shoulders ride the torso: round with its twist, forward with its lean, up and down with the step.
    setRot(this.armL, p.aL, 0, p.aLz);
    setRot(this.armR, p.aR, 0, p.aRz);
    const shoulderY = this.armY + bob;
    const shoulderZ = -p.lean * 0.05;
    this.armL.setLocalPosition(-ax * ct, shoulderY, ax * st + shoulderZ);
    this.armR.setLocalPosition(ax * ct, shoulderY, -ax * st + shoulderZ);
    setRot(this.head, p.headX, p.headY, p.headZ);
    this.head.setLocalPosition(
      0,
      this.headBaseY + bob * 1.4,
      -p.lean * 0.16 - (this.boss === 'snacker' ? 0.062 : 0),
    );
    const hs = this.headS * p.hs;
    this.head.setLocalScale(hs, hs, hs);
    setRot(this.body, -p.lean * 0.6, p.twist, p.bodyZ);
    this.body.setLocalPosition(0, this.bodyBaseY + bob, 0);
    this.body.setLocalScale(p.bw, p.bh, p.bw);
    if (this.boss) this.placeBoss(this.boss, bob);
    this.packParts();
  }

  /** A boss's pose for this frame, into `T` (bossmodels.ts says what each part slot holds). */
  private bossPose(
    kind: BossKind,
    T: Target,
    pose: Pose,
    ph: number,
    dt: number,
    aux: number,
  ): void {
    const act = auxAct(aux),
      fl = auxFlags(aux);
    if (act !== this.act) {
      this.act = act;
      this.actT = 0;
    } else this.actT += dt;
    const breath = sin(ph * 1.8);
    switch (kind) {
      case 'snacker': {
        const A = BACT.snacker;
        // The door hangs at its side; the free hand rubs the belly.
        T.aL = 0.12;
        T.aLz = -0.16;
        T.aR = 0.4 + sin(ph * 2.3) * 0.08;
        T.aRz = -0.35;
        T.bw = 1 + breath * 0.03;
        T.bh = 1 - breath * 0.02;
        if (act === A.INHALE_WINDUP) {
          // Rearing back, the belly ballooning: the cone is coming.
          const g = Math.min(1, this.actT / 1.1);
          T.lean = -0.3;
          T.headX = 0.45;
          T.hs = 1.04 + g * 0.1;
          T.bw = 1.03 + g * 0.15 + sin(ph * 30) * 0.012;
          T.bh = 1 + g * 0.08;
          T.aL = 0.35;
          T.aLz = -0.8;
          T.aR = 0.6;
          T.aRz = 1.1;
          T.rootZ = sin(ph * 26) * 0.015;
        } else if (act === A.INHALE) {
          // Hunched into it, mouth a great O, everything streaming in.
          T.lean = 0.38;
          T.headX = -0.12;
          T.hs = 1.2 + sin(ph * 22) * 0.03;
          T.bw = 1.1 + sin(ph * 18) * 0.03;
          T.aL = -0.25;
          T.aLz = -0.45;
          T.aR = -0.6;
          T.aRz = 0.7;
          T.legZ = 0.15;
        } else if (act === A.CHEW || (fl & BFLAG.SNACKER_FULL) !== 0 || pose === 'pin') {
          // Someone inside: chewing, patting the kicking belly. It stands square so the belly stays where it is shot at.
          T.bw = 1.09 + sin(ph * 9) * 0.035;
          T.bh = 1.04 - sin(ph * 9) * 0.02;
          T.hs = 1 + abs(sin(ph * 7)) * 0.07;
          T.headZ = sin(ph * 3.5) * 0.1;
          T.headX = 0.12;
          T.aR = 0.8 + sin(ph * 9) * 0.12;
          T.aRz = -0.6;
          T.lean = -0.04;
          T.leg = sin(ph * 4.5) * 0.12;
        } else if (pose === 'run') {
          // A rolling waddle, the belly slopping from foot to foot.
          const s = sin(ph * 7.5),
            j = cos(ph * 15);
          T.leg = s * 0.6;
          T.rootZ = s * 0.07;
          T.bodyZ = -s * 0.05;
          T.bob = abs(cos(ph * 7.5)) * 0.04;
          T.bh = 1 + j * 0.04;
          T.bw = 1 - j * 0.03;
          T.aR = 0.5 + s * 0.4;
          T.aRz = 0.35;
          T.aL = 0.15 - s * 0.12;
          T.lean = 0.12;
          T.headZ = -s * 0.1;
        } else if (pose === 'attack') {
          // An open-handed slap with the whole arm, the body turning into it.
          const b = sin(ph * 8);
          T.aR = 1.5 + b * 0.5;
          T.aRz = b * 1.2;
          T.twist = -b * 0.45;
          T.lean = 0.2;
          T.headZ = b * 0.1;
          T.bw = 1 + abs(b) * 0.04;
        } else if (pose === 'stagger') {
          // Winded: reeling back, cheeks blown out, the belly wobbling.
          T.lean = -0.4;
          T.aL = 0.5;
          T.aLz = -0.7;
          T.aR = -0.5;
          T.aRz = 1.0;
          T.headX = 0.4;
          T.headZ = sin(ph * 18) * 0.18;
          T.bw = 1 + sin(ph * 24) * 0.05;
          T.bh = 1 - sin(ph * 24) * 0.04;
          T.leg = sin(ph * 16) * 0.3;
        } else {
          T.headZ = sin(ph * 1.1) * 0.12;
          T.headY = sin(ph * 0.6) * 0.35;
          T.headX = ticOf(ph, this.phase) * 0.3;
        }
        break;
      }
      case 'nurse': {
        const A = BACT.nurse,
          mad = (fl & BFLAG.NURSE_ENRAGED) !== 0;
        // Both hands on the push bar, gliding behind the cart.
        T.aL = T.aR = 1.33;
        T.aLz = 0.1;
        T.aRz = -0.1;
        T.bh = 1 + breath * 0.02;
        T.headZ = sin(ph * 0.8) * 0.16;
        T.headY = sin(ph * 0.5) * 0.3;
        if (pose === 'run') {
          T.leg = sin(ph * (mad ? 15 : 9));
          T.bob = abs(cos(ph * 9)) * 0.012;
          T.lean = 0.14;
          T.headY = 0;
          T.headZ = sin(ph * 4.5) * 0.06;
        } else if (pose === 'attack') {
          const b = sin(ph * 12);
          T.aR = 1.7 + b * 0.9;
          T.aRz = 0.35;
          T.twist = -b * 0.25;
          T.lean = 0.25;
          T.headY = 0;
        } else if (pose === 'stagger') {
          T.lean = -0.4;
          T.aL = T.aR = 0.7;
          T.aLz = -0.8;
          T.aRz = 0.8;
          T.headX = 0.35;
          T.headZ = sin(ph * 20) * 0.2;
          T.headY = 0;
        }
        if (act === A.TUCK) {
          // One hand held out over the patient, head on one side: there, there.
          T.aL = 1.95 + sin(ph * 5) * 0.06;
          T.aLz = -0.28;
          T.headZ = 0.3;
          T.headX = -0.15;
          T.headY = 0.25;
          T.lean = 0.1;
          T.twist = -0.15;
        } else if (act === A.THROW_WINDUP) {
          // The sheet arm swung up and back, the body winding round after it.
          T.aL = 3.35;
          T.aLz = -0.3;
          T.lean = -0.25;
          T.twist = 0.4;
          T.headX = 0.2;
          T.headY = -0.2;
          T.headZ = 0;
        }
        if (mad) {
          // Bags gone: shaking with fury, hands off the cart and clawing.
          T.headZ += sin(ph * 28) * 0.14;
          T.hs = 1.08;
          T.lean += 0.15;
          if (pose !== 'stagger' && act === A.IDLE) {
            const s = sin(ph * 15);
            T.aL = 2.2 + s * 0.6;
            T.aR = 2.2 - s * 0.6;
            T.aLz = -0.4;
            T.aRz = 0.4;
          }
        }
        break;
      }
      case 'pillow': {
        // `leg` shuffles the feet (see placeBoss); the hill squashes and rolls like jelly, the pillows wobble after it.
        T.bw = 1 + sin(ph * 1.6) * 0.03;
        T.bh = 1 - sin(ph * 1.6) * 0.04;
        T.headZ = sin(ph * 1.1) * 0.12;
        T.leg = sin(ph * 2) * 0.15;
        if (pose === 'run') {
          T.leg = sin(ph * 11);
          T.bodyZ = sin(ph * 5.5) * 0.07;
          T.bh = 1 + cos(ph * 11) * 0.045;
          T.bw = 1 - cos(ph * 11) * 0.03;
          T.headZ = -sin(ph * 5.5 - 0.6) * 0.24;
          T.headX = sin(ph * 11) * 0.06;
          T.lean = 0.1;
        } else if (pose === 'attack' || pose === 'pin') {
          // Rears up tall, then flops flat on whoever is there.
          const b = sin(ph * 6),
            up = pos(b),
            dn = pos(-b);
          T.bh = 1 + up * 0.24 - dn * 0.32;
          T.bw = 1 - up * 0.08 + dn * 0.2;
          T.lean = -0.25 * up + 0.55 * dn;
          T.headZ = sin(ph * 12) * 0.2;
          T.leg = sin(ph * 12) * 0.4;
        } else if (pose === 'stagger' || pose === 'windup') {
          T.bh = 0.82 + sin(ph * 22) * 0.06;
          T.bw = 1.12 - sin(ph * 22) * 0.04;
          T.headZ = sin(ph * 18) * 0.4;
          T.bodyZ = sin(ph * 20) * 0.08;
          T.leg = sin(ph * 20) * 0.5;
        }
        break;
      }
      case 'snorer': {
        // Asleep on his side (placeBoss lays the parts out). `bh` / `bw` are the belly's rise and fall, `aL` the top arm's
        // twitch, `leg` the legs', `lean` is borrowed for the roll about his long axis (radians, eased like the rest).
        const A = BACT.snorer,
          slow = sin(ph * 1.3);
        T.bh = 1 + slow * 0.03;
        T.bw = 1 + slow * 0.02;
        T.headZ = slow * 0.03;
        T.aL = slow * 0.05;
        T.lean = 0;
        if (act === A.EXHALE) {
          // The gust: the belly driven flat, cheeks and lips flapping, the cap's brim rattling.
          const g = Math.min(1, this.actT / 0.25);
          T.bh = 1 - g * 0.16 + sin(ph * 31) * 0.012;
          T.bw = 1 - g * 0.1;
          T.hs = 1 + g * 0.1 + sin(ph * 37) * 0.025;
          T.headX = -0.12 * g;
          T.headZ = sin(ph * 29) * 0.03;
          T.aL = 0.1 + sin(ph * 23) * 0.05;
        } else if (act === A.INHALE) {
          // Breathing in: the belly swelling as the bubble does, the head tipping back.
          const g = Math.min(1, this.actT / SNORER.inhale);
          T.bh = 1 + g * 0.2;
          T.bw = 1 + g * 0.14;
          T.hs = 1 - g * 0.04;
          T.headX = 0.1 * g;
          T.aL = -0.12 * g;
        } else if (act === A.CHOKE) {
          // Spluttering awake: head thrashing, the arm flailing, heels drumming on the mattress.
          T.headZ = sin(ph * 17) * 0.22;
          T.headX = 0.2 + sin(ph * 11) * 0.15;
          T.hs = 1.08 + sin(ph * 23) * 0.04;
          T.bh = 1 + sin(ph * 19) * 0.08;
          T.bw = 1 - sin(ph * 19) * 0.04;
          T.aL = -0.9 + sin(ph * 13) * 0.9;
          T.aLz = sin(ph * 7) * 0.4;
          T.leg = sin(ph * 15) * 0.5;
        } else if (act === A.ROLL) {
          // Over he goes, once all the way round, as the server slides him to the next lane.
          const g = Math.min(1, this.actT / SNORER.roll),
            e = g * g * (3 - 2 * g);
          this.p.lean = T.lean = e * Math.PI * 2;
          T.aL = -0.6;
          T.leg = sin(ph * 9) * 0.3;
          T.bh = 1.05;
        } else {
          // Between breaths: the tell. The chest fills slowly and the head draws back for the blow that is coming
          // (the exhale starts SNORER.rest s into this), with a shiver in the last half second.
          const g = Math.min(1, this.actT / SNORER.rest),
            late = pos(g - 0.65) / 0.35;
          T.bh = 1 + g * 0.13 + sin(ph * 30) * 0.012 * late;
          T.bw = 1 + g * 0.09;
          T.headX = 0.16 * g;
          T.hs = 1 + late * 0.06;
          T.aL = -0.1 * g + ticOf(ph, this.phase) * 0.3;
        }
        if (act !== A.ROLL && this.p.lean > 0.01) this.p.lean = 0; // the turn is whole: no unwinding
        break;
      }
      case 'bell': {
        const A = BACT.bell,
          B = this.bellTo;
        // The bell rides on its back, mouth down, leaning into the hump.
        B.x = 0;
        B.y = 1.17;
        B.z = 0.44;
        B.rx = -0.18;
        B.rz = 0;
        B.k = 12;
        T.lean = 0.4;
        T.aL = T.aR = 0.3 + breath * 0.05;
        T.aLz = -0.2;
        T.aRz = 0.2;
        T.bh = 1 + breath * 0.04;
        T.bw = 1 + breath * 0.02;
        if (this.slamT > 0) {
          // The slam: the bell driven mouth-first into the floor in front of it, everything behind the blow.
          B.x = 0;
          B.y = 0.64;
          B.z = -0.72;
          B.rx = 0.06;
          B.k = 34;
          T.aL = T.aR = 1.2;
          T.aLz = 0.15;
          T.aRz = -0.15;
          T.lean = 0.8;
          T.legZ = 0.25;
          T.bh = 0.94;
        } else if (act === A.RAISE) {
          // Hauled overhead and tipped at the survivors: the clapper hangs out of the mouth, exactly on its hit sphere
          // (bossmodels.ts bellRaised), so the root must not tilt or squash here.
          const R = bellRaised();
          B.x = R.x;
          B.y = R.y;
          B.z = R.z;
          B.rx = R.rx;
          B.rz = 0;
          B.k = 14;
          T.aL = T.aR = 2.98;
          T.aLz = 0.14;
          T.aRz = -0.14;
          T.lean = -0.1;
          T.bw = 1 + sin(ph * 26) * 0.012;
          T.legZ = 0.2;
        } else if (act === A.JAMMED) {
          // Jammed: the bell stood on the floor in front, the Ringer heaving and shaking at it.
          const s = sin(ph * 7);
          B.x = 0.04;
          B.y = 0.68;
          B.z = -0.7;
          B.rx = 0.16 + pos(s) * 0.1;
          B.rz = sin(ph * 21) * 0.07;
          B.k = 16;
          T.aL = T.aR = 1.25 + s * 0.15;
          T.aLz = 0.15;
          T.aRz = -0.15;
          T.lean = 0.65 - pos(s) * 0.3;
          T.legZ = 0.2;
          T.bodyZ = sin(ph * 21) * 0.03;
        } else if (pose === 'attack') {
          // The sweep: the bell swung flat across the front at arm's length, mouth leading.
          const b = sin(ph * 6.5);
          B.x = b * 0.6;
          B.y = 0.8;
          B.z = -0.62 + abs(b) * 0.2;
          B.rx = 1.3;
          B.rz = -b * 0.6;
          B.k = 18;
          T.aL = T.aR = 1.5;
          T.aLz = 0.25 + b * 0.5;
          T.aRz = -0.25 + b * 0.5;
          T.twist = -b * 0.5;
          T.lean = 0.3;
        } else if (pose === 'run') {
          // Stomping under the weight, knuckles swinging, the bell rocking on its ropes.
          const s = sin(ph * 8.5),
            c = abs(cos(ph * 8.5));
          T.leg = s * 0.75;
          T.bob = c * 0.06;
          T.lean = 0.45;
          T.rootZ = s * 0.045;
          T.twist = s * 0.18;
          T.aL = 0.6 - s * 0.6;
          T.aR = 0.6 + s * 0.6;
          B.rz = s * 0.09;
          B.y = 1.17 + c * 0.04;
        } else if (pose === 'stagger') {
          T.lean = -0.3;
          T.aL = T.aR = 0.8;
          T.aLz = -0.9;
          T.aRz = 0.9;
          T.leg = sin(ph * 16) * 0.35;
          T.bodyZ = sin(ph * 18) * 0.08;
          B.rz = sin(ph * 18) * 0.2;
          B.z = 0.5;
        }
        break;
      }
      case 'sheep': {
        const A = BACT.sheep;
        // Hop vault arc on BFX.SHEEP_HOP layered on top of active gait.
        const arc = this.hopT > 0 ? Math.sin(Math.min(1, this.hopT / 0.45) * Math.PI) * 0.75 : 0;
        if (arc > 0) T.rootY += arc;
        if (act === A.WINDUP) {
          // Coiled low on spring-loaded legs, hooves pawing, fleece shivering.
          const g = Math.min(1, this.actT / 0.75);
          T.squash = 0.78;
          T.lean = 0.55;
          T.aL = T.aR = -0.45;
          T.aLz = -0.35;
          T.aRz = 0.35;
          T.headX = -0.2;
          T.rootZ = sin(ph * 28) * 0.02 * g;
          T.bw = 1 + g * 0.08;
        } else if (act === A.POUNCE || pose === 'leap') {
          // Airborne mascot pounce: fore-hooves stretched forward, hind legs tucked.
          T.rootY += 0.32;
          T.lean = 0.72;
          T.aL = T.aR = 1.95;
          T.aLz = -0.2;
          T.aRz = 0.2;
          T.legB = -0.55;
          T.bw = 0.92;
          T.bh = 1.08;
        } else if (act === A.CHARGE) {
          // Hunched ramming charge around the ring: fast stride, head down.
          const s = sin(ph * 18);
          T.lean = 0.68;
          T.leg = s * 0.95;
          T.bob = abs(cos(ph * 18)) * 0.06;
          T.aL = 0.9 - s * 0.55;
          T.aR = 0.9 + s * 0.55;
          T.headX = 0.32;
          T.bw = 1.05;
        } else if (act === A.RECOVER || pose === 'stagger') {
          // Dizzy recoil after missed charge/pounce.
          T.lean = -0.28;
          T.aL = T.aR = 0.7;
          T.aLz = -0.7;
          T.aRz = 0.7;
          T.headZ = sin(ph * 11) * 0.3;
          T.leg = sin(ph * 14) * 0.35;
        } else if (pose === 'attack') {
          const b = sin(ph * 10);
          T.lean = 0.45;
          T.aL = T.aR = 1.4 + b * 0.4;
          T.headX = -b * 0.25;
        } else if (pose === 'run') {
          // Jaunty mascot trot with bouncy wool squash.
          const s = sin(ph * 10),
            c = abs(cos(ph * 10));
          T.leg = s * 0.72;
          T.bob = c * 0.065;
          T.lean = 0.14;
          T.aL = 0.45 - s * 0.45;
          T.aR = 0.45 + s * 0.45;
          T.headZ = sin(ph * 5) * 0.1;
          T.bw = 1 + c * 0.035;
        } else {
          T.headZ = sin(ph * 1.4) * 0.14;
          T.aL = T.aR = 0.2;
          T.aLz = -0.18;
          T.aRz = 0.18;
          T.bh = 1 + breath * 0.04;
        }
        break;
      }
    }
  }

  /** Put a boss's part slots where its kind keeps them (after the stock placement, from the same eased values). */
  private placeBoss(kind: BossKind, bob: number): void {
    const p = this.p,
      pu = this.punch * 0.08;
    if (pu) this.body.setLocalScale(p.bw + pu, p.bh - pu * 0.5, p.bw + pu);
    if (kind === 'pillow') {
      // The pillows ride the top of the hill as it squashes, leans and rolls.
      const h = this.headBaseY * (p.bh - pu * 0.5),
        lx = -p.lean * 0.6;
      this.head.setLocalPosition(
        -Math.sin(p.bodyZ) * h,
        Math.cos(p.bodyZ) * Math.cos(lx) * h + bob,
        Math.sin(lx) * h,
      );
      setRot(this.head, p.headX + lx, p.headY, p.headZ + p.bodyZ);
      // Four groups of feet, two and two in step: the lifted ones reach forward, the planted ones slide back.
      const a = p.legL,
        b = p.legR,
        step = (n: pc.GraphNode, v: number, k: number) => {
          n.setLocalPosition(0, pos(v) * 0.05 * k, -v * 0.07 * k);
          setRot(n, 0, 0, 0);
        };
      step(this.legL, a, 1);
      step(this.legR, b, 1);
      step(this.armL, b, 0.85);
      step(this.armR, a, 0.85);
    } else if (kind === 'snorer') {
      const L = snorerLayout(),
        a = p.lean + this.spin,
        ca = Math.cos(a),
        sa = Math.sin(a);
      // The root turns about his long axis through the belly's middle (and stays put otherwise: the bubble's sphere is fixed in his frame).
      const ry = L.rollY - (L.rollY * ca - L.rollZ * sa),
        rz = L.rollZ - (L.rollY * sa + L.rollZ * ca);
      setRot(this.root, a, 0, 0);
      this.root.setLocalPosition(0, ry, rz);
      this.root.setLocalScale(1, 1, 1);
      this.body.setLocalPosition(L.body.x, L.body.y + bob, L.body.z);
      setRot(this.body, 0, 0, 0);
      this.body.setLocalScale(1, p.bh - pu * 0.5, p.bw + pu);
      const hs = this.headS * p.hs;
      this.head.setLocalPosition(L.head.x, L.head.y, L.head.z);
      setRot(this.head, p.headX, p.headY, Math.PI / 2 + p.headZ);
      this.head.setLocalScale(hs, hs, hs);
      // The top arm hangs from the shoulder over the front of the belly, riding it as it swells.
      this.armL.setLocalPosition(L.arm.x, L.arm.y + (p.bh - 1) * 0.3, L.arm.z - (p.bw - 1) * 0.3);
      setRot(this.armL, 0.95 + p.aL, 0, -0.35 + p.aLz);
      this.legL.setLocalPosition(L.hip.x, L.hip.y, L.hip.z);
      setRot(this.legL, 0, p.legL * 0.25, p.legL * 0.12);
      this.legR.setLocalPosition(0, 0, 0);
      setRot(this.legR, 0, 0, 0);
      // The mattress keeps to the floor: the root's turn and lift undone (y' = y cos + z sin, z' = -y sin + z cos).
      setRot(this.armR, -a, 0, 0);
      this.armR.setLocalPosition(0, -(ry * ca + rz * sa), ry * sa - rz * ca);
    }
  }

  /** Copy each part's local transform into the uniform array as three row vec4s. */
  private packParts(): void {
    const out = this.parts;
    for (let i = 0; i < this.nodes.length; i++) {
      const d = this.nodes[i].getLocalTransform().data,
        o = i * 12;
      out[o] = d[0];
      out[o + 1] = d[4];
      out[o + 2] = d[8];
      out[o + 3] = d[12];
      out[o + 4] = d[1];
      out[o + 5] = d[5];
      out[o + 6] = d[9];
      out[o + 7] = d[13];
      out[o + 8] = d[2];
      out[o + 9] = d[6];
      out[o + 10] = d[10];
      out[o + 11] = d[14];
    }
  }

  support = false;
  settle(fall: Collapse, dt: number) {
    if (fall.settled) return false;
    const contact = fall.advance(dt, this.shadowNode);
    this.support = fall.flat;
    this.packParts();
    return contact;
  }

  /**
   * Death tumble, driven directly by the corpse animation: pitched back by `rx` at height `y`, `k` = 0..1 through it.
   * The limbs fly out and the head snaps back, and it swells a little just before it pops. `dt`: frame delta.
   */
  tumble(rx: number, y: number, k = 0, dt = 1 / 60): void {
    const p = this.p,
      e = Math.min(1, dt * 18);
    const to = (key: (typeof EASED)[number], v: number) => {
      p[key] += (v - p[key]) * e;
    };
    to('aL', 2.7);
    to('aR', 2.2);
    to('aLz', -0.9);
    to('aRz', 0.9);
    to('legL', 0.7);
    to('legR', -0.4);
    to('legZ', 0.45);
    to('headX', 0.5);
    to('headY', 0);
    to('twist', 0);
    to('bodyZ', 0);
    to('lean', -0.3);
    to('bw', 1);
    to('bh', 1);
    to('hs', 1);
    p.rootX = rx;
    p.rootY = y;
    p.rootZ = 0;
    this.motion?.fall(k);
    const s = this.motion ? 1 : 1 + pos(k - 0.55) * 0.5;
    setRot(this.root, rx, 0, 0);
    this.root.setLocalPosition(0, y, 0);
    this.root.setLocalScale(s, s, s);
    this.place(0);
  }

  /**
   * Whether the camera drew this one last frame (frustum culling sets it; for the horde's, its own copy of
   * that test). A part-hidden or disabled chibi keeps a stale value, so callers only trust it while the
   * chibi stays shown.
   */
  get onScreen(): boolean {
    return this.draws ? this.draws[0].visibleThisFrame : this.drawn;
  }

  /** Back to a fresh standing pose, for reuse from a pool after a death tumble. */
  reset(): void {
    this.support = false;
    this.motion?.reset();
    this.shadowNode.setLocalPosition(0, 0.017, 0);
    this.shadowNode.setLocalEulerAngles(0, 0, 0);
    this.shadowNode.setLocalScale(this.shadowWidth, 1, this.shadowWidth);
    Object.assign(this.p, EASED_REST);
    this.punch = 0;
    this.act = 0;
    this.actT = 0;
    this.spin = 0;
    this.rootYaw = 0;
    this.rootOff = 0;
    this.root.setLocalEulerAngles(0, 0, 0);
    this.root.setLocalPosition(0, 0, 0);
    this.root.setLocalScale(1, 1, 1);
    this.place(0);
  }

  dispose(): void {
    horde?.remove(this);
    this.group.destroy();
  }
}

/**
 * Big Lou asleep after his fight (a 'sleeper' Deco, world.ts): the Snorer's parts laid out as `placeBoss` lays them at
 * rest, merged into one static Geo in his own frame and model units (he faces -Z and lies along +X; scale by the
 * type's `scale`). His mattress (the ARM_R slot) is left out: he lies on whatever the map put under him, sunk 0.12 into it.
 */
export function snorerAsleepGeo(): Geo {
  const look = SPECIAL_LOOKS.find((l) => l.zombie === 'snorer')!,
    L = snorerLayout(),
    hs = BOSS_RIG.snorer.headS;
  const at: Record<number, pc.Mat4> = {
    [BODY]: trs(L.body.x, L.body.y, L.body.z),
    [HEAD]: trs(L.head.x, L.head.y, L.head.z, 0, 0, Math.PI / 2, hs),
    [ARM_L]: trs(L.arm.x, L.arm.y, L.arm.z, 0.95, 0, -0.35),
    [LEG_L]: trs(L.hip.x, L.hip.y, L.hip.z),
  };
  return make(
    mergeGeo(
      signature('snorer', look)
        .filter(([, part]) => at[part])
        .map(([g, part]) => make(g, undefined, at[part])),
    ),
    undefined,
    trs(0, -0.12, 0),
  );
}

const tagMesh = toMesh(device, make(quad(), undefined, new pc.Mat4().setScale(1.5, 0.375, 1)));
/** Floating name tag: a camera-facing quad with the name drawn on a canvas. Its texture and material are freed when the entity is destroyed. */
export function nameTag(text: string, color: string): pc.Entity {
  const tex = canvasTexture(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const g = c.getContext('2d')!;
    g.font =
      '800 34px ui-rounded, "Arial Rounded MT Bold", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 8;
    g.strokeStyle = '#1a1226';
    g.lineJoin = 'round';
    g.strokeText(text, 128, 34);
    g.fillStyle = color;
    g.fillText(text, 128, 34);
    return c;
  }, false);
  const mat = makeUnlit({ tex, blend: 'normal', depthTest: false, fog: false, cull: 'none' });
  const e = meshEntity(tagMesh, mat);
  e.once('destroy', () => {
    mat.destroy();
    freeTexture(tex);
  });
  return e;
}

const actMesh = toMesh(device, make(quad(), undefined, new pc.Mat4().setScale(1.2, 0.3, 1)));
const BAR_W = 0.8,
  BAR_H = 0.07;
const barBgMesh = toMesh(
  device,
  make(quad(), undefined, new pc.Mat4().setScale(BAR_W + 0.06, BAR_H + 0.05, 1)),
);
// Fill: spans x 0..1 from its left edge, so scaling x by the progress grows it rightward.
const barFillMesh = toMesh(
  device,
  make(
    quad(),
    undefined,
    new pc.Mat4().setTranslate(0.5, 0, 0).mul(new pc.Mat4().setScale(1, BAR_H, 1)),
  ),
);
/** Action label textures by text: a handful of strings ("Reloading", each med's name…), shared by every teammate's tag. */
const actTex = new Map<string, pc.Texture>();
function actLabel(text: string): pc.Texture {
  let tex = actTex.get(text);
  if (!tex) {
    tex = canvasTexture(() => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 64;
      const g = c.getContext('2d')!;
      // Shrunk to fit: "💊 Gummy Vitamins" at full size is wider than the canvas.
      const font = (px: number) =>
        `800 ${px}px ui-rounded, "Arial Rounded MT Bold", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif`;
      let px = 30;
      g.font = font(px);
      const w = g.measureText(text).width + 8;
      if (w > 244) {
        px = Math.max(16, Math.floor((px * 244) / w));
        g.font = font(px);
      }
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 7;
      g.strokeStyle = '#1a1226';
      g.lineJoin = 'round';
      g.strokeText(text, 128, 34);
      g.fillStyle = '#ffffff';
      g.fillText(text, 128, 34);
      return c;
    }, false);
    actTex.set(text, tex);
  }
  return tex;
}

/**
 * What a teammate is busy doing, over their name tag: a label ("Reloading", "Medkit", "Reviving") and a
 * progress bar. Face it at the camera like the name tag; hidden while idle.
 */
export class ActionTag {
  readonly entity = new pc.Entity('action');
  private readonly labelMat: pc.ShaderMaterial;
  private readonly fillMat: pc.ShaderMaterial;
  private readonly fill: pc.Entity;
  private text = '';
  private color = -1;

  constructor() {
    this.labelMat = makeUnlit({
      tex: actLabel(' '),
      blend: 'normal',
      depthTest: false,
      fog: false,
      cull: 'none',
    });
    const bgMat = makeUnlit({
      color: 0x1a1226,
      alpha: 0.85,
      blend: 'normal',
      depthTest: false,
      fog: false,
      cull: 'none',
    });
    this.fillMat = makeUnlit({
      color: 0xffffff,
      blend: 'normal',
      depthTest: false,
      fog: false,
      cull: 'none',
    });
    const label = meshEntity(actMesh, this.labelMat);
    label.setLocalPosition(0, 0.17, 0);
    const bg = meshEntity(barBgMesh, bgMat);
    // A hair toward the camera (the tag faces it), so the transparent sort draws the fill over its backing.
    this.fill = meshEntity(barFillMesh, this.fillMat);
    this.fill.setLocalPosition(-BAR_W / 2, 0, 0.02);
    this.entity.addChild(label);
    this.entity.addChild(bg);
    this.entity.addChild(this.fill);
    this.entity.enabled = false;
    this.entity.once('destroy', () => {
      this.labelMat.destroy();
      bgMat.destroy();
      this.fillMat.destroy();
    });
  }

  /** Show `text` with the bar `progress` (0..1) full in `color`; null text hides it. */
  set(text: string | null, progress = 0, color = 0xffffff): void {
    this.entity.enabled = text !== null;
    if (text === null) return;
    if (text !== this.text) {
      this.text = text;
      this.labelMat.setParameter('uTex', actLabel(text));
    }
    if (color !== this.color) {
      this.color = color;
      this.fillMat.setParameter('uTint', rgb(color));
    }
    this.fill.setLocalScale(Math.max(0.001, Math.min(1, progress)) * BAR_W, 1, 1);
  }
}
