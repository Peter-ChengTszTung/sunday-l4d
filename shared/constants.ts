// Shared between server and client. Keep this file dependency-free.

export const TILE = 2; // metres per map tile
export const TICK_HZ = 30;
export const SNAP_EVERY = 2; // send a snapshot every N ticks (15 Hz)
/** Zombies farther than this (metres) from every survivor are sent every SNAP_FAR_EVERY snapshots (half rate). */
export const SNAP_FAR = 40;
export const SNAP_FAR_EVERY = 2;
export const MAX_PLAYERS = 8;
export const CEIL_H = 4.2;
/**
 * Multi-storey maps (shared/level.ts): storey k's floor is at k * STOREY metres. Equal to CEIL_H, so an
 * indoor ceiling is the underside of the floor above. STEP_UP: the largest height change a walker
 * takes in stride (stairs and ladders are ramps, so every step along them is small).
 * LADDER_SPEED: horizontal speed multiplier while on a ladder cell (it climbs a whole storey in one tile).
 * ZOMBIE_LADDER: zombies climb at this fraction of LADDER_SPEED (server only: clients never move
 * zombies), and only a few at a time per ladder (server/room.ts DIFFICULTY `ladder`), so a ladder top
 * is a chokepoint a survivor can hold, never a wall.
 */
export const STOREY = 4.2;
export const STEP_UP = 0.6;
export const LADDER_SPEED = 0.32;
export const ZOMBIE_LADDER = 0.75;

export const PLAYER = {
  radius: 0.35,
  speed: 5.6,
  hp: 100,
  eye: 1.22,
  crouchEye: 0.84,
  crouchMove: 0.5,
  crouchSpread: 0.55, // multiplier on the weapon's base spread
  reviveTime: 3,
  healTime: 2.2,
  useRange: 2.7,
  bleedRate: 3.2, // hp per second while downed
  /** Downed: every hit, burn and blast does 1/downDefense of its damage (bleeding out is unchanged), so a teammate has time to get there. */
  downDefense: 10,
  shoveCd: 0.7,
  shoveRange: 2.4,
  /**
   * Shove fatigue: each shove adds 1, draining 1 per `shoveRecover` s. At `shoveMax` or more the
   * cooldown is `shoveTiredCd` (so a corner can't be held against commons by shove spam alone).
   */
  shoveMax: 4,
  shoveRecover: 1.5,
  shoveTiredCd: 2,
  /** Solo only: getting yourself up takes reviveTime x this, once per attempt (SURVIVOR_RULES.selfRevives). */
  selfReviveMul: 1.5,
};
/** Shove fatigue after `dt` s of rest: the shared rule for client prediction and the server check. */
export const shoveFatigue = (f: number, dt: number): number =>
  Math.max(0, f - dt / PLAYER.shoveRecover);
/** Cooldown that applies to the next shove at fatigue `f`. */
export const shoveCooldown = (f: number): number =>
  f >= PLAYER.shoveMax ? PLAYER.shoveTiredCd : PLAYER.shoveCd;

export type WeaponId =
  | 'pistol'
  | 'smg'
  | 'shotgun'
  | 'rifle'
  | 'autoshotgun'
  | 'launcher'
  | 'magnum'
  | 'bat'
  | 'machete'
  | 'firebomb'
  | 'rattle'
  | 'deagle'
  | MountKind
  | 'stargazer'
  | 'bubble'
  | 'duck';
/** Mounted support guns (MOUNT): never picked up, only manned where a map places one. */
export type MountKind = 'minigun' | 'cannon' | 'rockets' | 'splash';
/**
 * Close-in weapon: a swing hits up to `cleave` zombies within `reach` m (plus their radius) inside a
 * cone of half-angle acos(`arc`) around where you face. `stun`/`knock`: stagger seconds and shove-back
 * speed for what survives. Swings are silent (they wake nobody) and ignore a Tinpot's armour.
 */
export interface MeleeDef {
  reach: number;
  arc: number;
  cleave: number;
  stun: number;
  knock: number;
  /** x damage against the Brute and the other bosses (isBoss). */ brute: number;
}
/** Explosive projectile (client flies it and claims the impact; the server applies the blast). */
export interface BlastDef {
  dmg: number; // at the centre
  radius: number; // metres
  edge: number; // damage fraction at the rim (linear falloff)
  speed: number; // launch speed m/s
  grav: number; // m/s^2, a floaty lob
  fuse: number; // seconds of flight before an air burst
  arm: number; // impacts closer than this to the shooter only half-arm (weaker, smaller pop)
}
/**
 * A scope (docs/ch5-contract.md): while scoped (ANIM.SCOPE; the client's choice, the server only echoes it) the view
 * narrows to `fov` degrees, the gun's base spread is `spread` in place of WeaponDef.spread, the survivor walks at
 * `move` x and the mouse turns at `sens` x.
 */
export interface ScopeDef {
  fov: number;
  spread: number;
  move: number;
  sens: number;
}
export interface WeaponDef {
  id: WeaponId;
  name: string;
  dmg: number;
  rate: number;
  mag: number;
  reserve: number;
  spread: number;
  pellets: number;
  range: number;
  reload: number;
  auto: boolean;
  /**
   * Which slot it occupies: the sidearm slot keeps infinite reserve; `melee` (key 3) never runs out;
   * `throw` is a throwable (G): up to THROW_MAX carried in any mix, each gone once thrown.
   * `mount`: a mounted support gun (MOUNT), only fired while manning one; endless, it overheats
   * instead of reloading (`mag` shots, then `reload` seconds to cool).
   */
  slot: 'primary' | 'sidearm' | 'melee' | 'throw' | 'mount';
  /** 1 = basic loot, 2 = later, rarer finds. */ tier: 0 | 1 | 2;
  /** Zombies one bullet can pass through (stops at a Brute). */ pierce: number;
  /** How far one shot throws the aim up, radians (RECOIL has the rest: the sideways weave and the recovery). */ recoil: number;
  /** Camera trauma per shot. */ shake: number;
  /**
   * Damage falloff [near, far, floor]: full damage out to `near` m, easing linearly to `floor` x
   * damage at `far` m and staying there out to `range` (the hard limit: nothing past it hits).
   */
  falloff: readonly [number, number, number];
  /** Movement speed multiplier while this weapon is out (heavy guns slow you down). */ move: number;
  /**
   * Spread build-up (radians) [perShot, max, recover]: each shot adds `perShot` up to `max`, and it
   * recovers at `recover` per second. A gun only blooms if `perShot` beats `recover` x `rate`, so
   * fast spray builds up while paced or burst fire stays tight.
   */
  bloom: readonly [number, number, number];
  /** Extra spread (radians) at full running speed; jumping adds 1.5x this again. Scales with how fast you move. */
  moving: number;
  blast?: BlastDef;
  melee?: MeleeDef;
  /** Throwables (they fly like a launcher shell, see `blast`): what happens where it lands (FIRE / LURE / DUCK). */
  thrown?: 'fire' | 'lure' | 'duck';
  /** Scoped rifle (the Stargazer): see ScopeDef. */
  scope?: ScopeDef;
}
export interface ZombieDef {
  id:
    | 'walker'
    | 'leaper'
    | 'puffer'
    | 'brute'
    | 'charger'
    | 'drooler'
    | 'alarm'
    | 'snatcher'
    | 'piggyback'
    | 'weeper'
    | 'tinpot'
    | 'raincoat'
    | 'snacker'
    | 'nurse'
    | 'pillowL'
    | 'pillowM'
    | 'pillowS'
    | 'bell'
    | 'snorer'
    | 'underbed'
    | 'hardhat'
    | 'sheep'
    | 'toothfairy'
    | 'floatie';
  /** Display name (English; the client translates it). */ name: string;
  hp: number;
  speed: number;
  dmg: number;
  range: number;
  cd: number;
  scale: number;
  radius: number;
  leapDmg: number;
  boomDmg: number;
  boomRadius: number;
  /** A common (horde member, counted and paced like a walker) rather than a special. */ common?: boolean;
  /**
   * A boss (the Brute and the signature bosses, docs/boss-contract.md): never staggered by shoves or swings,
   * stops piercing rounds, takes `melee.brute` x swings and 1.25 x headshots, outside the special slots, never culled.
   */
  boss?: boolean;
  /** Body hit sphere girth multiplier (zedHitSpheres; default 1). */ fat?: number;
  /** A headshot is worth no more than a body hit (headMult 1): the Hardhat's helmet, the Snorer lying down. */ noHead?: boolean;
}
/**
 * Recoil (client/src/recoil.ts): each shot throws the aim up by WeaponDef.recoil and sideways along a fixed weave, on
 * top of where the player looks, and that offset eases back by itself. Held fire therefore climbs to a steady
 * `recoil / (1 - e^(-recover x rate))` above the aim and wanders about it; a single shot is back within half a second.
 * `npm run check:recoil` prints the climb per weapon.
 */
export const RECOIL = {
  /** Share of the offset eased back per second. */ recover: 4.5,
  /** Sideways kick at the weave's full swing, as a share of the upward kick. */ side: 0.4,
  /** Shots until the weave is at full swing: a burst's first rounds go nearly straight up. */ settle: 3,
  /** Radians of weave per shot: left to right and back takes 2 pi / weave shots. */ weave: 0.8,
  /** Seconds without a shot before the next one starts the weave again. */ reset: 0.35,
  /** Multipliers on the kick while crouched and while sighted or scoped (they stack). */ crouch: 0.75,
  sighted: 0.85,
};

export interface SurvivorLook {
  name: string;
  shirt: number;
  hair: number;
  style: 'cap' | 'spiky' | 'buns' | 'bob';
}

// Index 0 is the starting sidearm with infinite reserve ammo. Indices go over the wire (shots,
// snapshots); client and server ship together, so a build may renumber them.
export const WEAPONS: WeaponDef[] = [
  {
    id: 'pistol',
    name: 'Pea Shooter',
    dmg: 26,
    rate: 0.17,
    mag: 15,
    reserve: Infinity,
    spread: 0.01,
    pellets: 1,
    range: 70,
    reload: 1.2,
    auto: false,
    slot: 'sidearm',
    tier: 0,
    pierce: 1,
    recoil: 0.025,
    shake: 0.07,
    falloff: [18, 45, 0.65],
    move: 1.05,
    bloom: [0.006, 0.02, 0.15],
    moving: 0.012,
  },
  {
    id: 'smg',
    name: 'Buzz Blaster',
    dmg: 20,
    rate: 0.068,
    mag: 50,
    reserve: 450,
    spread: 0.028,
    pellets: 1,
    range: 60,
    reload: 1.4,
    auto: true,
    slot: 'primary',
    tier: 1,
    pierce: 1,
    recoil: 0.02,
    shake: 0.07,
    falloff: [14, 35, 0.5],
    move: 1,
    bloom: [0.009, 0.02, 0.08],
    moving: 0.008,
  },
  {
    id: 'shotgun',
    name: 'Boomstick',
    dmg: 15,
    rate: 0.72,
    mag: 8,
    reserve: 72,
    spread: 0.055,
    pellets: 27,
    range: 26,
    reload: 2.3,
    auto: false,
    slot: 'primary',
    tier: 1,
    pierce: 1,
    recoil: 0.07,
    shake: 0.3,
    falloff: [10, 22, 0.25],
    move: 0.97,
    bloom: [0.01, 0.02, 0.1],
    moving: 0.01,
  },
  {
    id: 'rifle',
    name: 'Long Bonker',
    dmg: 36,
    rate: 0.105,
    mag: 30,
    reserve: 270,
    spread: 0.014,
    pellets: 1,
    range: 90,
    reload: 2.1,
    auto: true,
    slot: 'primary',
    tier: 1,
    pierce: 1,
    recoil: 0.03,
    shake: 0.07,
    falloff: [35, 70, 0.75],
    move: 0.95,
    bloom: [0.006, 0.03, 0.04],
    moving: 0.014,
  },
  // Tier 2: rarer, later finds with a clear job each.
  {
    id: 'autoshotgun',
    name: 'Rumble Drum',
    dmg: 14,
    rate: 0.26,
    mag: 10,
    reserve: 90,
    spread: 0.075,
    pellets: 27,
    range: 24,
    reload: 2.4,
    auto: true,
    slot: 'primary',
    tier: 2,
    pierce: 1,
    recoil: 0.05,
    shake: 0.22,
    falloff: [8, 19, 0.25],
    move: 0.93,
    bloom: [0.025, 0.03, 0.08],
    moving: 0.012,
  },
  {
    id: 'launcher',
    name: 'Bloop Tube',
    dmg: 0,
    rate: 0.75,
    mag: 3,
    reserve: 12,
    spread: 0.004,
    pellets: 1,
    range: 110,
    reload: 3.2,
    auto: false,
    slot: 'primary',
    tier: 2,
    pierce: 1,
    recoil: 0.1,
    shake: 0.35,
    falloff: [110, 110, 1],
    move: 0.88,
    bloom: [0, 0, 0.1],
    moving: 0.01,
    blast: { dmg: 240, radius: 4.5, edge: 0.35, speed: 38, grav: 6, fuse: 3, arm: 3 },
  },
  {
    id: 'magnum',
    name: 'Thunder Pea',
    dmg: 60,
    rate: 0.32,
    mag: 8,
    reserve: Infinity,
    spread: 0.006,
    pellets: 1,
    range: 80,
    reload: 1.6,
    auto: false,
    slot: 'sidearm',
    tier: 2,
    pierce: 2,
    recoil: 0.07,
    shake: 0.15,
    falloff: [30, 60, 0.7],
    move: 1.02,
    bloom: [0.012, 0.03, 0.12],
    moving: 0.015,
  },
  // Close-in weapons (slot 3). `range` is the reach; `pierce` mirrors `melee.cleave`.
  {
    id: 'bat',
    name: 'Bonk Bat',
    dmg: 55,
    rate: 0.5,
    mag: 1,
    reserve: Infinity,
    spread: 0,
    pellets: 1,
    range: 2.3,
    reload: 0,
    auto: true,
    slot: 'melee',
    tier: 1,
    pierce: 3,
    recoil: 0,
    shake: 0.12,
    falloff: [3, 3, 1],
    move: 1.05,
    bloom: [0, 0, 1],
    moving: 0,
    melee: { reach: 2.3, arc: 0.3, cleave: 3, stun: 1.1, knock: 8, brute: 0.5 },
  },
  {
    id: 'machete',
    name: 'Snip-Snap',
    dmg: 75,
    rate: 0.38,
    mag: 1,
    reserve: Infinity,
    spread: 0,
    pellets: 1,
    range: 2.4,
    reload: 0,
    auto: true,
    slot: 'melee',
    tier: 2,
    pierce: 4,
    recoil: 0,
    shake: 0.1,
    falloff: [3, 3, 1],
    move: 1.05,
    bloom: [0, 0, 1],
    moving: 0,
    melee: { reach: 2.4, arc: 0.35, cleave: 4, stun: 0.6, knock: 4, brute: 0.5 },
  },
  // Throwables (G). The blast def is the lob; `thrown` says what the landing does.
  {
    id: 'firebomb',
    name: 'Hot Sauce',
    dmg: 0,
    rate: 0.8,
    mag: 1,
    reserve: 0,
    spread: 0,
    pellets: 1,
    range: 24,
    reload: 0,
    auto: false,
    slot: 'throw',
    tier: 2,
    pierce: 1,
    recoil: 0,
    shake: 0.1,
    falloff: [24, 24, 1],
    move: 1,
    bloom: [0, 0, 1],
    moving: 0,
    thrown: 'fire',
    blast: { dmg: 0, radius: 0, edge: 1, speed: 17, grav: 14, fuse: 3, arm: 0 },
  },
  {
    id: 'rattle',
    name: 'Rattle Bomb',
    dmg: 0,
    rate: 0.8,
    mag: 1,
    reserve: 0,
    spread: 0,
    pellets: 1,
    range: 24,
    reload: 0,
    auto: false,
    slot: 'throw',
    tier: 2,
    pierce: 1,
    recoil: 0,
    shake: 0.1,
    falloff: [24, 24, 1],
    move: 1,
    bloom: [0, 0, 1],
    moving: 0,
    thrown: 'lure',
    blast: { dmg: 280, radius: 5.5, edge: 0.4, speed: 17, grav: 14, fuse: 3, arm: 0 },
  },
  // Desert Eagle: the heaviest sidearm. Slow, a big kick, and a round that drops a common anywhere and goes through three.
  {
    id: 'deagle',
    name: 'Desert Eagle',
    dmg: 85,
    rate: 0.42,
    mag: 7,
    reserve: Infinity,
    spread: 0.008,
    pellets: 1,
    range: 85,
    reload: 1.9,
    auto: false,
    slot: 'sidearm',
    tier: 2,
    pierce: 3,
    recoil: 0.11,
    shake: 0.22,
    falloff: [35, 70, 0.75],
    move: 1,
    bloom: [0.03, 0.05, 0.12],
    moving: 0.02,
  },
  // Mounted support guns (MOUNT), manned at a Big Hold On. They overheat rather than reload: `mag` shots, then `reload` s to cool.
  {
    id: 'minigun',
    name: 'Popcorn Gatling',
    dmg: 28,
    rate: 0.045,
    mag: 150,
    reserve: Infinity,
    spread: 0.026,
    pellets: 1,
    range: 85,
    reload: 3.2,
    auto: true,
    slot: 'mount',
    tier: 0,
    pierce: 2,
    recoil: 0.004,
    shake: 0.05,
    falloff: [30, 70, 0.6],
    move: 0,
    bloom: [0.002, 0.014, 0.12],
    moving: 0,
  },
  {
    id: 'cannon',
    name: 'Thump Cannon',
    dmg: 0,
    rate: 0.3,
    mag: 1,
    reserve: Infinity,
    spread: 0.002,
    pellets: 1,
    range: 140,
    reload: 1.6,
    auto: false,
    slot: 'mount',
    tier: 0,
    pierce: 1,
    recoil: 0.12,
    shake: 0.5,
    falloff: [140, 140, 1],
    move: 0,
    bloom: [0, 0, 1],
    moving: 0,
    blast: { dmg: 460, radius: 6.5, edge: 0.3, speed: 75, grav: 3, fuse: 4, arm: 6 },
  },
  {
    id: 'rockets',
    name: 'Fizzbang Pod',
    dmg: 0,
    rate: 0.17,
    mag: 8,
    reserve: Infinity,
    spread: 0.022,
    pellets: 1,
    range: 120,
    reload: 4,
    auto: true,
    slot: 'mount',
    tier: 0,
    pierce: 1,
    recoil: 0.03,
    shake: 0.18,
    falloff: [120, 120, 1],
    move: 0,
    bloom: [0, 0, 1],
    moving: 0,
    blast: { dmg: 200, radius: 4.2, edge: 0.35, speed: 44, grav: 1, fuse: 4, arm: 4 },
  },
  // Stargazer (chapter 5, docs/ch5-contract.md): a scoped single-shot rifle for weak spots and far specials. No falloff;
  // wild from the hip, dead straight through the scope (`scope`). One body round (360) drops any common and every
  // special but the Charger (420) and the Weeper (900). Pierce 3, not the draft's 4: even down a corridor with every round through three in a
  // line it clears at most 3 / (6 x 0.7 + 2.6) x 6 = 2.65 commons a second, under an auto rifle's 2.86 on body shots
  // alone (scripts/scenarios/ch5-specials.ts kit-stargazer-horde). Appended, so no index above moves.
  {
    id: 'stargazer',
    name: 'Stargazer',
    dmg: 360,
    rate: 0.7,
    mag: 6,
    reserve: 48,
    spread: 0.03,
    pellets: 1,
    range: 140,
    reload: 2.6,
    auto: false,
    slot: 'primary',
    tier: 2,
    pierce: 3,
    recoil: 0.09,
    shake: 0.25,
    falloff: [140, 140, 1],
    move: 0.9,
    bloom: [0.02, 0.04, 0.1],
    moving: 0.03,
    scope: { fov: 20, spread: 0.001, move: 0.6, sens: 0.4 },
  },
  // --- Chapter 6 (docs/ch6-contract.md). Appended, so no index above moves.
  // Bubble Blaster (16): tier-2 primary that floats non-boss zombies in a soap bubble (`BUBBLE`, ZSTATE.BUBBLE).
  {
    id: 'bubble',
    name: 'Bubble Blaster',
    dmg: 15,
    rate: 0.45,
    mag: 6,
    reserve: 30,
    spread: 0.012,
    pellets: 1,
    range: 42,
    reload: 2.2,
    auto: false,
    slot: 'primary',
    tier: 2,
    pierce: 1,
    recoil: 0.025,
    shake: 0.08,
    falloff: [20, 42, 0.8],
    move: 0.96,
    bloom: [0.008, 0.024, 0.12],
    moving: 0.012,
  },
  // Wind-Up Duck (17): throwable that waddles forward for DUCK.time s luring commons, then pops (`blast`).
  {
    id: 'duck',
    name: 'Wind-Up Duck',
    dmg: 0,
    rate: 0.8,
    mag: 1,
    reserve: 0,
    spread: 0,
    pellets: 1,
    range: 24,
    reload: 0,
    auto: false,
    slot: 'throw',
    tier: 2,
    pierce: 1,
    recoil: 0,
    shake: 0.1,
    falloff: [24, 24, 1],
    move: 1,
    bloom: [0, 0, 1],
    moving: 0,
    thrown: 'duck',
    blast: { dmg: 120, radius: 4.0, edge: 0.4, speed: 17, grav: 14, fuse: 3, arm: 0 },
  },
  // Splash Cannon (18): mounted high-pressure water turret (`SPLASH`); zero bullet dmg, shoves zombies into F.WATER and washes hazards.
  {
    id: 'splash',
    name: 'Splash Cannon',
    dmg: 0,
    rate: 0.12,
    mag: 80,
    reserve: Infinity,
    spread: 0.02,
    pellets: 1,
    range: 22,
    reload: 2.5,
    auto: true,
    slot: 'mount',
    tier: 0,
    pierce: 1,
    recoil: 0.015,
    shake: 0.08,
    falloff: [22, 22, 1],
    move: 0,
    bloom: [0, 0, 1],
    moving: 0,
  },
];
/**
 * Mounted support guns. A survivor mans one with E (and lets go with E or Space): they stand at its
 * seat, turn within `arc` radians either side of the way it faces, and fire its weapon (WEAPONS id
 * = the kind). Down, grabbed or dead, they let go. `seat`: metres behind the gun's pivot the gunner stands.
 */
export const MOUNT = { arc: 1.4, pitchUp: 0.45, pitchDown: -0.55, seat: 0.9, useRange: 2.2 };
/** Most throwables a survivor carries at once, of any mix of kinds. */
export const THROW_MAX = 3;
/** Weapon indices of the throwables, in the order the wire and the HUD list them. */
export const THROWABLES: readonly number[] = WEAPONS.flatMap((w, i) =>
  w.slot === 'throw' ? [i] : [],
);
/** Carried throwables as one number for PlayerSnap: 3 bits per kind, in THROWABLES order. `count(wi)`: how many of weapon `wi`. */
export const packThrowables = (count: (wi: number) => number): number =>
  THROWABLES.reduce((v, wi, k) => v + Math.min(7, Math.max(0, count(wi) | 0)) * 8 ** k, 0);
/** The counts packed by packThrowables, in THROWABLES order. */
export const unpackThrowables = (v: number): number[] =>
  THROWABLES.map((_, k) => Math.floor((v || 0) / 8 ** k) % 8);
export const weaponIndex = (id: WeaponId): number => WEAPONS.findIndex((w) => w.id === id);
/** Headshot multiplier by zombie type: commons die to one solid headshot, specials and the Brute reward it less. */
export const headMult = (type: number): number =>
  ZTYPES[type]?.noHead ? 1 : isCommon(type) ? 3 : isBoss(type) ? 1.25 : 1.5;
/** Damage multiplier at `dist` m for weapon `w` (WeaponDef.falloff); 0 past its range. */
export const falloffAt = (w: WeaponDef, dist: number): number => {
  if (dist > w.range) return 0;
  const [near, far, floor] = w.falloff;
  return dist <= near ? 1 : dist >= far ? floor : 1 - (1 - floor) * ((dist - near) / (far - near));
};
/**
 * Damage one shot deals a zombie of `type` at `dist` m that it hit with `body` and `head`
 * bullets/pellets, after falloff (server and the offline range).
 */
export const shotDamage = (
  w: WeaponDef,
  type: number,
  body: number,
  head: number,
  dist: number,
): number =>
  w.melee ? meleeDamage(w, type) : w.dmg * (body + head * headMult(type)) * falloffAt(w, dist);
/** Damage one melee swing deals a zombie of `type` (no headshots, no falloff). */
export const meleeDamage = (w: WeaponDef, type: number): number =>
  w.dmg * (isBoss(type) ? (w.melee?.brute ?? 1) : 1);
/** Launcher blast power: a shell that landed within `arm` m of where it was fired only half-arms. */
export const blastPower = (B: BlastDef, flown: number): number => (flown < B.arm ? 0.4 : 1);
export const blastRadius = (B: BlastDef, power: number): number => B.radius * (power < 1 ? 0.6 : 1);
/** Blast damage to a zombie whose body edge is `d` m from the centre (0 outside the radius). */
export const blastDamage = (B: BlastDef, power: number, d: number): number => {
  const R = blastRadius(B, power);
  return d > R ? 0 : B.dmg * power * (1 - (1 - B.edge) * (d / R));
};

// Zombie archetypes. `scale` multiplies the base chibi model (≈1.45 m tall).
export const ZTYPES: ZombieDef[] = [
  {
    id: 'walker',
    name: 'Walker',
    hp: 50,
    speed: 4.7,
    dmg: 6,
    range: 1.15,
    cd: 0.9,
    scale: 1,
    radius: 0.38,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
  },
  {
    id: 'leaper',
    name: 'Leaper',
    hp: 120,
    speed: 5.6,
    dmg: 10,
    range: 1.2,
    cd: 0.8,
    scale: 1.05,
    radius: 0.38,
    leapDmg: 20,
    boomDmg: 0,
    boomRadius: 0,
  },
  {
    id: 'puffer',
    name: 'Puffer',
    hp: 70,
    speed: 3.3,
    dmg: 0,
    range: 1.7,
    cd: 1,
    scale: 1.3,
    radius: 0.55,
    leapDmg: 0,
    boomDmg: 14,
    boomRadius: 4.6,
  },
  {
    id: 'brute',
    name: 'Brute',
    hp: 3300,
    speed: 5.3,
    dmg: 26,
    range: 2.0,
    cd: 1.3,
    scale: 2.1,
    radius: 0.8,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
    boss: true,
    fat: 1.25,
  },
  // Sleep-Charger: winds up, then bull-rushes in a straight line (see CHARGER). `dmg` is its plain swat.
  {
    id: 'charger',
    name: 'Charger',
    hp: 420,
    speed: 4.3,
    dmg: 10,
    range: 1.35,
    cd: 1.1,
    scale: 1.3,
    radius: 0.5,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
  },
  // Drooler: hangs back and lobs goo that pools on the floor (see DROOLER). Fragile; a feeble slap up close.
  {
    id: 'drooler',
    name: 'Drooler',
    hp: 100,
    speed: 3.9,
    dmg: 4,
    range: 1.15,
    cd: 1.2,
    scale: 1.05,
    radius: 0.4,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
  },
  // Alarm Clock: keeps away; rings when it sees you and calls a mini-horde unless killed (see ALARM).
  {
    id: 'alarm',
    name: 'Alarm Clock',
    hp: 60,
    speed: 4.8,
    dmg: 0,
    range: 1,
    cd: 1,
    scale: 0.9,
    radius: 0.36,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
  },
  // Snatcher: lassoes a survivor from range with its scarf and reels them in (see SNATCHER). `dmg` is its slap.
  {
    id: 'snatcher',
    name: 'Snatcher',
    hp: 170,
    speed: 4.2,
    dmg: 5,
    range: 1.2,
    cd: 1.1,
    scale: 1.2,
    radius: 0.4,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
  },
  // Piggyback: small and quick; pounces onto a survivor's back and steers them away from the team (see PIGGY).
  {
    id: 'piggyback',
    name: 'Piggyback',
    hp: 130,
    speed: 6.1,
    dmg: 6,
    range: 1.1,
    cd: 0.8,
    scale: 0.8,
    radius: 0.34,
    leapDmg: 8,
    boomDmg: 0,
    boomRadius: 0,
  },
  // Weeper: sits sobbing and wants to be left alone. Wake her and she flattens whoever did it (see WEEPER).
  {
    id: 'weeper',
    name: 'Weeper',
    hp: 900,
    speed: 7.6,
    dmg: 70,
    range: 1.4,
    cd: 0.7,
    scale: 1.1,
    radius: 0.4,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
  },
  // Uncommon commons. Tinpot: pots and trays strapped on, bullets barely scratch it from the front (see armoredFront).
  {
    id: 'tinpot',
    name: 'Tinpot',
    hp: 60,
    speed: 4.4,
    dmg: 7,
    range: 1.15,
    cd: 0.9,
    scale: 1.05,
    radius: 0.4,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
    common: true,
  },
  // Raincoat: fireproof (FIRE does nothing to it), a little tougher.
  {
    id: 'raincoat',
    name: 'Raincoat',
    hp: 70,
    speed: 4.7,
    dmg: 6,
    range: 1.15,
    cd: 0.9,
    scale: 1,
    radius: 0.38,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
    common: true,
  },
  // --- Signature bosses (docs/boss-contract.md; behaviour in server/bosses/, tuning in shared/bosses.ts). One per chapter
  // at a fixed step (Step.boss), never rolled by the director. `hp` is for 4 survivors on Normal (server/bosses/index.ts bossHp).
  // Boss rows are free to tune (scale, radius, fat, dmg, range, cd); keep ids and order.
  // Midnight Snacker: inhales, swallows one survivor (a pin), slaps. `dmg` is the slap.
  {
    id: 'snacker',
    name: 'Midnight Snacker',
    hp: 7500,
    speed: 4.0,
    dmg: 20,
    range: 2.0,
    cd: 1.4,
    scale: 2.0,
    radius: 0.8,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
    boss: true,
    fat: 1.45,
  },
  // Night Nurse: tucks killed commons back up, throws sheets; IV bags on her cart. `dmg` is her slap (30 once enraged).
  {
    id: 'nurse',
    name: 'Night Nurse',
    hp: 5400,
    speed: 4.6,
    dmg: 15,
    range: 1.8,
    cd: 1.1,
    scale: 1.9,
    radius: 0.7,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
    boss: true,
    fat: 1.1,
  },
  // Pillow Pile: splits 1 -> 2 -> 4 at half health (pillowL -> 2 x pillowM -> 4 x pillowS). `dmg` is the crush.
  {
    id: 'pillowL',
    name: 'Pillow Pile',
    hp: 4200,
    speed: 3.6,
    dmg: 25,
    range: 2.2,
    cd: 1.4,
    scale: 2.2,
    radius: 0.85,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
    boss: true,
    fat: 1.6,
  },
  {
    id: 'pillowM',
    name: 'Pillow Pile',
    hp: 2100,
    speed: 4.4,
    dmg: 25,
    range: 1.7,
    cd: 1.3,
    scale: 1.6,
    radius: 0.62,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
    boss: true,
    fat: 1.6,
  },
  {
    id: 'pillowS',
    name: 'Pillow Pile',
    hp: 1050,
    speed: 5.2,
    dmg: 25,
    range: 1.3,
    cd: 1.2,
    scale: 1.15,
    radius: 0.45,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
    boss: true,
    fat: 1.6,
  },
  // Bell Ringer: raises its bell and slams a shockwave; every third slam calls a mini-horde. `dmg` is the bell sweep.
  {
    id: 'bell',
    name: 'Bell Ringer',
    hp: 12000,
    speed: 4.4,
    dmg: 30,
    range: 2.3,
    cd: 1.5,
    scale: 2.3,
    radius: 0.85,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
    boss: true,
    fat: 1.25,
  },
  // --- Chapter 5 (docs/ch5-contract.md). Each row's stats belong to the agent building that type; keep ids and order.
  // The Snorer (signature boss, server/bosses/snorer.ts, tuning shared/bosses.ts SNORER): lies across the Maple tunnel's
  // mouth and never walks (speed 0). No swing: his breath does the work. `hp` is for 4 survivors on Normal.
  {
    id: 'snorer',
    name: 'Snorer',
    hp: 9000,
    speed: 0,
    dmg: 0,
    range: 0,
    cd: 6,
    scale: 2.4,
    radius: 1.3,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
    boss: true,
    fat: 1.5,
    noHead: true,
  },
  // Under-Bed (special, server/specials/underbed.ts, tuning shared/specials.ts UNDERBED): hides under a car or a bed
  // (LevelBuilder.hide) and grabs ankles: its victim is rooted but still shoots. `speed` is once it has crawled out; `dmg` its swat then.
  {
    id: 'underbed',
    name: 'Under-Bed',
    hp: 150,
    speed: 3.6,
    dmg: 5,
    range: 1.15,
    cd: 1,
    scale: 0.9,
    radius: 0.36,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
  },
  // Hardhat (uncommon common, chapter 5 on: INTRO, DIRECTOR.uncommon): a road worker whose helmet makes a headshot worth no
  // more than a body hit (noHead). A shade tougher than a walker: three pistol rounds or two rifle rounds, head or body.
  {
    id: 'hardhat',
    name: 'Hardhat',
    hp: 60,
    speed: 4.6,
    dmg: 6,
    range: 1.15,
    cd: 0.9,
    scale: 1.02,
    radius: 0.38,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
    common: true,
    noHead: true,
  },
  // --- Chapter 6 (docs/ch6-contract.md). Keep ids and order.
  // Counting Sheep (21, signature boss, server/bosses/sheep.ts): 9 sheep (5 solo) circling Parade Plaza; only the lit number takes full damage.
  {
    id: 'sheep',
    name: 'Counting Sheep',
    hp: 1050,
    speed: 5.0,
    dmg: 15,
    range: 1.5,
    cd: 1.0,
    scale: 1.15,
    radius: 0.48,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
    boss: true,
    fat: 1.1,
  },
  // Tooth Fairy (22, special, server/specials/fairy.ts): fast thief that steals a throwable or small med and flees.
  {
    id: 'toothfairy',
    name: 'Tooth Fairy',
    hp: 110,
    speed: 6.4,
    dmg: 0,
    range: 1.45,
    cd: 1.0,
    scale: 0.85,
    radius: 0.35,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
  },
  // Floatie (23, uncommon common, chapter 6 on): beach sleeper in a swim ring; rebounds shoves and pops loudly on death.
  {
    id: 'floatie',
    name: 'Floatie',
    hp: 65,
    speed: 4.5,
    dmg: 6,
    range: 1.15,
    cd: 0.9,
    scale: 1.02,
    radius: 0.44,
    leapDmg: 0,
    boomDmg: 0,
    boomRadius: 0,
    common: true,
    fat: 1.25,
  },
];
ZTYPES[0].common = true;
export const ZT = {
  WALKER: 0,
  LEAPER: 1,
  PUFFER: 2,
  BRUTE: 3,
  CHARGER: 4,
  DROOLER: 5,
  ALARM: 6,
  SNATCHER: 7,
  PIGGYBACK: 8,
  WEEPER: 9,
  TINPOT: 10,
  RAINCOAT: 11,
  SNACKER: 12,
  NURSE: 13,
  PILLOW_L: 14,
  PILLOW_M: 15,
  PILLOW_S: 16,
  BELL: 17,
  SNORER: 18,
  UNDERBED: 19,
  HARDHAT: 20,
  SHEEP: 21,
  TOOTH_FAIRY: 22,
  FLOATIE: 23,
} as const;
/** Commons: walkers and their uncommon variants (hordes, ambient, wanderers). Everything else is a special or a boss. */
export function isCommon(type: number): boolean {
  return !!ZTYPES[type]?.common;
}
/** The Brute or a signature boss (ZombieDef.boss). */
export function isBoss(type: number): boolean {
  return !!ZTYPES[type]?.boss;
}
/** A signature boss (a boss other than the Brute): driven by its server/bosses module, spawned only by Step.boss or the dev spawn. */
export function isSignature(type: number): boolean {
  return type !== ZT.BRUTE && isBoss(type);
}
/**
 * A zombie that roots the survivor it holds (the Under-Bed, docs/ch5-contract.md): they are `pinned` to it and can't
 * walk, but may still fire, swing, shove, reload and switch (PSTATUS.ROOTED). A teammate's shove on them frees them.
 */
export function isRooter(type: number): boolean {
  return type === ZT.UNDERBED;
}
/** The three Pillow Pile sizes, largest first. */
export function isPillow(type: number): boolean {
  return type === ZT.PILLOW_L || type === ZT.PILLOW_M || type === ZT.PILLOW_S;
}
/** Share of a bullet's damage that gets through a Tinpot's front armour (see armoredFront). */
export const TINPOT_FRONT = 0.25;
/**
 * A Tinpot's pots stop most of a bullet that hits its front (it deals TINPOT_FRONT of its damage and goes no further): true if a shot from (sx, sz) at a Tinpot at (zx, zz)
 * facing yaw `ry` in state `st` hits the armour. Staggered (shoved, blasted) it is open from every side;
 * melee, blasts and fire always get through.
 */
export function armoredFront(
  type: number,
  st: number,
  ry: number,
  zx: number,
  zz: number,
  sx: number,
  sz: number,
): boolean {
  if (type !== ZT.TINPOT || st === ZSTATE.STAGGER) return false;
  const dx = sx - zx,
    dz = sz - zz,
    d = Math.hypot(dx, dz) || 1;
  return (-Math.sin(ry) * dx - Math.cos(ry) * dz) / d > 0.25;
}

// WINDUP: leaper crouch / charger head-down scrape / drooler rearing back to spit.
// CHARGE: charger's straight-line rush. PIN: charger pounding a survivor it slammed into a wall, a Snatcher reeling one in,
// or a Piggyback riding one. RING: alarm clock going off.
export const ZSTATE = {
  IDLE: 0,
  RUN: 1,
  ATTACK: 2,
  STAGGER: 3,
  WINDUP: 4,
  LEAP: 5,
  CHARGE: 6,
  PIN: 7,
  RING: 8,
  /** A common notices a disturbance and gathers itself before chasing. */
  ALERT: 9,
  /** A chasing common is hauling itself over cover or onto a low landing. */
  CLIMB: 10,
  /** Wrapped in a Bubble Blaster soap bubble, floating off the floor (BUBBLE). */
  BUBBLE: 11,
} as const;

/** A dormant common's activity, sent in ZombieSnap[7] while its state is IDLE. */
export const SLEEP_ACT = { SWAY: 0, DOZE: 1, RUB_EYES: 2, ROAM: 3 } as const;

/** Sleep-Charger tuning (metres, seconds, hp). */
export const CHARGER = {
  minRange: 5,
  maxRange: 20,
  windup: 0.95,
  speed: 14,
  maxTime: 1.5,
  cooldown: 7,
  hitDmg: 15,
  knock: 15,
  wallStun: 2.2,
  skidStun: 0.6,
  /** A survivor hit with a wall this close behind them is pinned instead of knocked back. */
  pinWallDist: 3,
  pinDps: 8,
  pinMax: 6,
  soloPinBreak: 2.5,
  /** Damage teammates must deal to a pinning Charger to knock it off its victim. */ pinBreakDmg: 180,
  /** A teammate's shove counts this much toward pinBreakDmg (it no longer frees the victim outright). */ shovePin: 60,
  /**
   * Leveled (FEAT.LEVELED): a shove or a swing that reaches it mid-rush drops it for `levelStun` s (as long as a wall
   * slam), and the swing deals `levelMelee` x its damage.
   */
  levelStun: 2.2,
  levelMelee: 3,
  /** Bowling: other survivors within `bowlR` m of the rush's line when it hits someone take `bowlDmg` and a `bowlKnock` m/s shove aside. */
  bowlR: 1.2,
  bowlDmg: 6,
  bowlKnock: 9,
  /**
   * Lining up (Room.chargerRush). With its rush due within POS.ready s it waits up to `wait` m outside minRange rather
   * than walk inside it; with them inside minRange it stops swatting and backs off to a launch spot (Room.launch).
   * Still that close `backOff` s after the rush came ready, it winds up where it stands (the same windup and tell).
   */
  wait: 1,
  backOff: 2.5,
};
/**
 * Leaper tuning. It crouches `windup` s, then pounces at `speed` m/s for up to `leapTime` s; `cooldown` s between pounces.
 * A shove mid-pounce (FEAT.DEADSTOP) stuns it `deadstopStun` s; mid-pounce it takes `airMul` x damage (a kill there:
 * FEAT.SKEET). A pounce lands `leapDmg` and a `knock` shove, or, on a survivor with no standing teammate within `lonerR`
 * m, knocks them flat for `lonerKd` s (Room.knockdown; not a pin).
 */
export const LEAPER = {
  windup: 0.6,
  speed: 17,
  leapTime: 0.75,
  cooldown: 4.5,
  minRange: 4.5,
  maxRange: 12,
  knock: 9,
  deadstopStun: 1.6,
  airMul: 2,
  lonerR: 12,
  lonerKd: 1.5,
  lonerPush: 3,
};
/** Puffer tuning: no bursting on its own for `shoveGrace` s after a shove (so shove-and-back-off always works). */
export const PUFFER = { shoveGrace: 1 };
/**
 * Drooler tuning. A puddle starts to hurt `delay` s after it lands. Damage ramps per survivor: from `dps0` to `dps1`
 * over `ramp` s spent standing in goo (any puddle), dealt every `tick` s; `reset` s out of the goo starts the ramp over.
 */
export const DROOLER = {
  minRange: 7,
  maxRange: 24,
  keepAway: 9,
  windup: 0.75,
  cooldown: 10,
  globSpeed: 12,
  puddleR: 3,
  puddleLife: 6,
  deathR: 1.8,
  deathLife: 3.5,
  delay: 0.5,
  dps0: 4,
  dps1: 20,
  ramp: 1.5,
  reset: 1,
  tick: 0.5,
  maxPuddles: 5,
};
/** Alarm Clock tuning. */
export const ALARM = {
  ringRange: 28,
  ringTime: 3,
  keepAway: 13,
  cooldown: 25,
  flee: 6,
  minChapterTime: 120,
};
/**
 * Snatcher tuning. The lasso needs line of sight for the whole `windup`; then the victim is reeled in.
 * It lets go when killed or stunned (a shove on it or on its victim), after `breakDmg` damage from
 * survivors (the victim's own counts), after `holdMax` s, or after `soloBreak` s with nobody left to help.
 */
export const SNATCHER = {
  minRange: 5,
  maxRange: 20,
  windup: 0.9,
  cooldown: 12,
  keepAway: 10,
  /** Reel speed (m/s), damage per `tick` s while reeling and once the victim is within `chokeDist` m. */
  pull: 3.4,
  tick: 0.5,
  dragDmg: 2,
  chokeDmg: 5,
  chokeDist: 2.2,
  holdMax: 9,
  soloBreak: 3.5,
  /** Damage it takes while holding someone before it lets go and reels back (about a third of its 170 hp: two pistol or rifle shots, one shotgun blast, magnum or bat swing). */
  breakDmg: 50,
  /**
   * Self-clear: for `selfClear` s after the grab the victim may still fire and shove. The server allows
   * `lag` s more: the 'pin' event's trip out plus the shot's trip back (about one round trip, so 0.35 s
   * covers pings up to ~300 ms with a tick of slack). Their shove frees them whenever it reaches the
   * Snatcher (shoveReaches; always true for one facing it once reeled within chokeDist).
   */
  selfClear: 0.35,
  lag: 0.35,
};
/**
 * A shove from someone facing yaw `ry` reaches a zombie of radius `r` that is (dx, dz) m from them
 * (server/combat.ts onShove's reach and cone; floor height is the caller's check).
 */
export const shoveReaches = (dx: number, dz: number, ry: number, r: number): boolean => {
  const d = Math.hypot(dx, dz);
  return (
    d <= PLAYER.shoveRange + r &&
    (d < 0.001 || (dx * -Math.sin(ry) + dz * -Math.cos(ry)) / d >= 0.3)
  );
};
/** Piggyback tuning. It leaps like a Leaper (`leapMin`..`leapMax` m); landing on a survivor it rides them. */
export const PIGGY = {
  leapMin: 3.5,
  leapMax: 10,
  leapCd: 6,
  windup: 0.5,
  /** Speed it steers its victim at (m/s), and damage per `tick` s while riding. */
  steer: 2.7,
  tick: 0.5,
  dmg: 3,
  holdMax: 10,
  soloBreak: 3.5,
  /** The rider's victim fights back with their movement keys ('p' mv): straight against its steer it only manages `against` m/s, pushing along `along` m/s. */
  against: 1.0,
  along: 3.5,
  /** It steers toward goo or fire within `lureR` m of its victim (weight `lureW` against "away from the team"). */
  lureR: 6,
  lureW: 2,
  /** Riding offset on its victim (shoulders lift and behind centre, m) and damage needed to knock it off while riding. */
  rideLift: 0.62,
  rideBack: 0.24,
  breakDmg: 65,
};
/**
 * Weeper tuning. She sits still; a standing survivor within `near` m in her sight raises her anger
 * (per second: 1 at `near` m up to `closeMul` right beside her), which settles at `calm`/s otherwise.
 * At `warn` she growls and starts to rise; at 1, or on any damage, she goes for whoever did it and
 * keeps at them until they drop, then runs off. One per attempt at most (server: DIRECTOR.weeper).
 */
export const WEEPER = {
  near: 6,
  closeMul: 2.5,
  warn: 0.35,
  wake: 3.5,
  calm: 0.5,
  fleeTime: 12,
  /**
   * Sitting, a bullet or swing from within `sitRange` m deals `sitMul` x (`sitHead` x with any headshot): a point-blank
   * shotgun headshot crowns her (FEAT.CROWN). From further away she takes normal damage, so a magnum can't crown her at range.
   */
  sitMul: 6,
  sitHead: 8,
  sitRange: 6,
  /** A torch (ANIM.TORCH) aimed at her within `torchCos` (the client beam's outer ring) and `torchRange` m, in sight, adds `torch` to her anger rate. */
  torch: 1,
  torchCos: 0.93,
  torchRange: 15,
};
/**
 * A sitting Weeper's anger (0..1) rides on ZombieSnap[7] aux (otherwise a boss field) as `WEEPER_ANGER_STEPS` steps,
 * so sound and visuals follow the server: aux = round(anger x 15) while she sits, 0 once awake. Read it with weeperAnger.
 */
export const WEEPER_ANGER_STEPS = 15;
export const weeperAnger = (aux: number): number => Math.min(1, (aux & 15) / WEEPER_ANGER_STEPS);
/**
 * Brute tuning (its health is BRUTE_HP in server/tuning.ts). Bullets from behind (outside the front cone of cosine `backCos`)
 * deal `backMul` x. Debris throw: at a survivor `throwMin`..`throwMax` m away in sight, every `throwCd` s; it heaves for
 * `heave` s ('heave'), then lobs at `debrisSpeed` m/s (ground speed) from `handY` m up at where they stand, led by at
 * most `lead` x their walk over the flight (capped at `leadMax` m). Landing ('crash'): `debrisDmg` and a `debrisKd` s
 * knockdown to survivors within `debrisR` m.
 */
export const BRUTE = {
  backMul: 1.75,
  backCos: 0,
  throwMin: 12,
  throwMax: 30,
  throwCd: 8,
  heave: 1.2,
  debrisSpeed: 18,
  handY: 2.6,
  lead: 0.25,
  leadMax: 2,
  debrisDmg: 20,
  debrisR: 1.5,
  debrisKd: 1.2,
  debrisPush: 4,
};
/** Fire patch from a firebomb: radius (m), seconds it burns, damage per second to zombies and (unscaled) to survivors, tick. */
export const FIRE = { r: 3.6, life: 9, dps: 90, ff: 9, tick: 0.25, max: 3 };
/**
 * Rattle Bomb: for `time` s after it lands every common within `tiles` path tiles drops what it is
 * doing and crowds the rattle (sleepers within `wake` m wake up to join in); then it goes off (its `blast`).
 */
export const LURE = { time: 5, tiles: 14, wake: 16 };
/** Bubble Blaster (docs/ch6-contract.md): duration (s) for commons vs specials, re-bubble grace on specials, visual/hitbox lift (m). */
export const BUBBLE = { commonSecs: 3.0, specialSecs: 1.5, grace: 1.5, lift: 0.9 };
/** Wind-Up Duck (docs/ch6-contract.md): waddle time (s), speed (m/s), collision radius (m), lure BFS tiles, wake radius (m), blast alert (m). */
export const DUCK = { time: 8.0, speed: 2.0, radius: 0.25, tiles: 14, wake: 16, alert: 30 };
/** Splash Cannon (docs/ch6-contract.md): cone half-angle (rad), push speed (m/s), stun (s), boss slow mult, height tolerance (m), water drown check window (s). */
export const SPLASH = {
  coneHalf: 0.28,
  push: 12,
  stun: 0.45,
  bossSlow: 0.5,
  dy: 3.0,
  wetPush: 0.6,
};
/**
 * Booby traps (docs/traps-and-bursts.html; shared/level.ts Trap). Car alarm: rings `ring` s, pulling commons
 * within `lureTiles` path tiles to the car and waking sleepers within `wake` m; a shot ending within `pad`
 * m of the car's body (0.2 to `top` m above its floor, so not the pavement beside it) or a blast reaching it sets it off, and so does fire burning
 * on it for `burn` s. Nightlight: a survivor inside its cone (`range` m, `half` rad either side, on its
 * storey and in sight) for `warn` s sets it off (it chirps first); it plays `ring` s and wakes sleepers within `wake` m.
 * A hit within `pad` m of it breaks it silently. Horde sizes per difficulty live in server/tuning.ts TRAP_HORDE.
 */
export const TRAP = {
  car: { ring: 15, lureTiles: 15, wake: 24, pad: 0.15, top: 1.6, burn: 1 },
  light: { range: 6, half: Math.PI / 6, warn: 0.6, ring: 4, wake: 20, pad: 0.6, height: 1.0 },
} as const;
/** Trap states ('trap' event, 'w' tr). WARN: a nightlight's chirp before it plays. */
export const TRAP_ST = { ARMED: 0, WARN: 1, RING: 2, SPENT: 3 } as const;
/** Pillow Vest: armour points a vest gives, and the share of each bite/hit it soaks up while any is left (not goo, fire or bleeding). */
export const ARMOR = { max: 50, absorb: 0.5 };
/**
 * When each infected type joins the campaign, as a campaign position: chapter index + fraction of
 * that chapter's route walked (1.5 = halfway through chapter 2). Chapter 1 opens with walkers only
 * and meets one new threat at a time; a room that starts on a later chapter has everything before it.
 * `slots`: most specials alive at once before a position ([position, cap], first match wins).
 * `brute`: no roaming Brute before this.
 * `from`: the first chapter (map index) a type may appear in at all, whatever the difficulty: DIFFICULTY.intro shifts
 * the position (up to +0.1 on Nightmare), which must never bring chapter 5's types into the end of chapter 4.
 */
export const INTRO = {
  // Chapter 5's (owner: the specials agent): the Hardhat from the start of ch5a (campaign position 4; on Easy a little
  // later, as any type). The Under-Bed comes only from hide spots, from its first chapter on, on every difficulty
  // (server/specials/hiders.ts reads `from`, not `at`); its `at` is for the guide.
  at: {
    1: 0.15,
    2: 0.3,
    5: 0.5,
    4: 0.85,
    6: 1.1,
    10: 1.15,
    9: 1.2,
    7: 1.35,
    11: 1.6,
    8: 2,
    19: 4,
    20: 4,
    22: 6.05,
    23: 6.2,
  } as Record<number, number>,
  from: { 19: 4, 20: 4, 21: 6, 22: 6, 23: 6 } as Record<number, number>,
  slots: [
    [0.3, 1],
    [0.7, 2],
  ] as readonly (readonly [number, number])[],
  brute: 0.45,
};
/**
 * True once infected `type` is part of the campaign at position `pos` (types without an entry always are) in the room's
 * chapter `ch` (map index; INTRO.from).
 */
export const introduced = (type: number, pos: number, ch: number): boolean =>
  pos >= (INTRO.at[type] ?? 0) && ch >= (INTRO.from[type] ?? 0);
export const PSTATE = { ALIVE: 0, DOWN: 1, DEAD: 2 } as const;
/**
 * Survivor status bits (PlayerSnap[16], docs/boss-contract.md). Timers live on the server (Player.kdT, sheetT); the
 * matching events ('kd', 'sheet') carry the seconds so clients can count down without waiting for a snapshot.
 *  - KNOCKED: knocked flat (Leaper loner pounce, Pillow crush, Bell shockwave, Brute debris): no moving, firing, shoving,
 *    reloading, switching, healing, using or reviving until it wears off. Not a pin: nothing holds them.
 *  - SHEET: a Night Nurse's sheet over them: view covered, PLAYER.speed x SHEET_MOVE; a teammate's shove or SHEET_TIME s clears it.
 *  - SWALLOWED: inside a Midnight Snacker (a pin, `pinned` = its id): hidden from view; may still fire (only at it).
 *  - ROOTED (docs/ch5-contract.md): ankles held by an Under-Bed (a pin by an isRooter zombie): can't walk, jump, use, heal
 *    or revive; may still look, fire, swing, throw, shove, reload and switch.
 *  - BUZZ: an Espresso is working (ESPRESSO): faster on their feet, faster hands.
 *  - CARRY: carrying a quest item (a `carry` step's drum, shared/quests.ts CARRY): slow, sidearm only.
 */
export const PSTATUS = {
  KNOCKED: 1,
  SHEET: 2,
  SWALLOWED: 4,
  ROOTED: 8,
  BUZZ: 16,
  CARRY: 32,
  /** Seated in a `ride` step's Ferris wheel gondola (locked to the circular orbit, 360° free aim and fire). */
  RIDE: 64,
} as const;
/** Move speed multiplier under a Night Nurse's sheet. */
export const SHEET_MOVE = 0.6;
/**
 * The 'p' message's `a` field: bit flags of what the client is doing that the server can't see, echoed back in
 * PlayerSnap[11] so teammates see it too.
 *  - TORCH: torch on (the Weeper's anger reads it with the survivor's aim).
 *  - RELOAD: reloading the gun in hand (PlayerSnap[8]); its WEAPONS reload time is how long it takes.
 *  - HEAL: using a medical item, which one in the bits from ANIM_MED up (animMed); its MEDS time is how long it takes.
 *  - REVIVE: helping a downed teammate up. Set by the server (only it knows the revive is going), never by the client.
 *  - SCOPE: aiming down the gun's sights or through its scope. Above the ANIM_MED bits (16, 32, 64).
 *  - LOB: a throwable in hand, drawn back to aim (teammates see the arm cocked).
 *  - CROUCH: lowered stance, independent of what the hands are doing.
 */
export const ANIM = {
  TORCH: 1,
  RELOAD: 2,
  HEAL: 4,
  REVIVE: 8,
  SCOPE: 128,
  LOB: 256,
  CROUCH: 512,
} as const;
/** With ANIM.HEAL, the MEDS index times this is added to `a`. */
export const ANIM_MED = 16;
/** The MEDS index in ANIM bits `a` (meaningful with ANIM.HEAL). */
export const animMed = (a: number): number => Math.floor((a || 0) / ANIM_MED) % 8;
/** Kill-feed feats ('feat' event): a shove or kill that stopped a special at its most dangerous moment. */
export const FEAT = {
  /** Shoved a Leaper out of its pounce. */ DEADSTOP: 0,
  /** Killed a Leaper in mid-pounce. */ SKEET: 1,
  /** Shoved or swung into a charging Charger. */ LEVELED: 2,
  /** One-shot a sitting Weeper. */ CROWN: 3,
} as const;

// Hit volumes for a scale-1 zombie (client hitscan + server sanity).
export const ZHIT = { headY: 1.06, headR: 0.42, bodyY: 0.5, bodyR: 0.36 };
/** A zombie's hit spheres (heights above its floor, radii), filled into `out`: ZHIT at its type's scale, with each type's head and girth. */
export function zedHitSpheres(
  type: number,
  st: number,
  out = { headY: 0, headR: 0, bodyY: 0, bodyR: 0 },
): typeof out {
  const s = ZTYPES[type].scale,
    fat = type === ZT.PUFFER ? 1.35 : type === ZT.CHARGER ? 1.4 : (ZTYPES[type].fat ?? 1);
  // Chapter 5 shapes (docs/ch5-contract.md; the renderer draws them to match). The Snorer lies down: one long low body, no
  // head sphere. An Under-Bed under its car (IDLE hiding, PIN holding an ankle) is only a pair of slippers at floor level.
  if (type === ZT.SNORER) {
    out.headY = out.bodyY = 0.4 * s;
    out.headR = 0;
    out.bodyR = ZHIT.bodyR * s * fat;
    return out;
  }
  if (type === ZT.UNDERBED && (st === ZSTATE.IDLE || st === ZSTATE.PIN)) {
    out.headY = out.bodyY = 0.22;
    out.headR = 0;
    out.bodyR = 0.34;
    return out;
  }
  // Chargers duck their (smaller) head when winding up and rushing.
  const headY =
    type === ZT.PUFFER
      ? 1.16
      : type === ZT.CHARGER && (st === ZSTATE.WINDUP || st === ZSTATE.CHARGE)
        ? ZHIT.headY * 0.84
        : ZHIT.headY;
  out.headY = headY * s;
  out.headR = ZHIT.headR * s * (isBoss(type) ? 0.85 : type === ZT.CHARGER ? 0.9 : 1);
  out.bodyY = ZHIT.bodyY * s;
  out.bodyR = ZHIT.bodyR * s * fat;
  if (st === ZSTATE.BUBBLE) {
    out.headY += BUBBLE.lift;
    out.bodyY += BUBBLE.lift;
  } else if (type === ZT.PIGGYBACK && st === ZSTATE.PIN) {
    out.headY += PIGGY.rideLift;
    out.bodyY += PIGGY.rideLift;
  }
  return out;
}

export const SURVIVORS: SurvivorLook[] = [
  { name: 'Mochi', shirt: 0xff5d73, hair: 0x4a2c2a, style: 'cap' },
  { name: 'Pip', shirt: 0x39c5bb, hair: 0xffd166, style: 'spiky' },
  { name: 'Nori', shirt: 0xb18cff, hair: 0x2b2d5b, style: 'buns' },
  { name: 'Taro', shirt: 0xffa94d, hair: 0xe8e8f0, style: 'bob' },
  // Looks 4-7: the second half of an 8-player squad. Shirts kept clear of the first four and of zombie skin.
  { name: 'Yuzu', shirt: 0xffd43b, hair: 0x6b3e26, style: 'buns' },
  { name: 'Bao', shirt: 0x4c8dff, hair: 0x1f1f2e, style: 'cap' },
  { name: 'Tofu', shirt: 0xf1f3f5, hair: 0x2b2b2b, style: 'spiky' },
  { name: 'Matcha', shirt: 0x2f9e44, hair: 0xe8590c, style: 'bob' },
];

/**
 * Room difficulty, picked when a room is created (quick play and code joins are always 'normal').
 * The wire carries the id ('j' create path, the 'w' welcome and GET /api/rooms); the director's
 * multipliers per id live server-side in server/tuning.ts DIFFICULTY.
 */
export const DIFFICULTIES = [
  { id: 'easy', label: 'Easy', hint: 'Smaller hordes, softer bites' },
  { id: 'normal', label: 'Normal', hint: 'The intended outbreak' },
  { id: 'hard', label: 'Hard', hint: 'Bigger hordes, harder bites' },
  { id: 'nightmare', label: 'Nightmare', hint: 'Every bite counts. Bring friends.' },
] as const;
export type DifficultyId = (typeof DIFFICULTIES)[number]['id'];
/**
 * Survivor-side rules per difficulty (shared so the client can word its messages). The director's
 * zombie-side multipliers live server-side in server/tuning.ts DIFFICULTY.
 *  - `respawn`: seconds until a dead survivor is rescued beside a teammate; Infinity = only when the team
 *    reaches the next safe room (any difficulty also rescues the dead there).
 *  - `downs`: the down that kills (3 = the third time you go down you die); Infinity = never.
 *    Using a medkit, a rescue or reaching a safe room clears the count.
 *  - `heal`: fraction of missing health a medkit restores (at least `healMin`).
 *  - `selfRevives`: solo only, times per attempt you can get back up on your own.
 */
export const SURVIVOR_RULES: Record<
  DifficultyId,
  { respawn: number; downs: number; heal: number; selfRevives: number }
> = {
  easy: { respawn: 15, downs: Infinity, heal: 0.9, selfRevives: 2 },
  normal: { respawn: 30, downs: 3, heal: 0.8, selfRevives: 1 },
  hard: { respawn: 45, downs: 3, heal: 0.7, selfRevives: 1 },
  nightmare: { respawn: Infinity, downs: 2, heal: 0.6, selfRevives: 1 },
};
export const HEAL_MIN = 20;

/**
 * Medical items, carried in their own pockets and used with one key: Q (hold) uses the selected item,
 * Z picks the next one carried. Index 0 is the medkit; the rest are the small ones, far commoner than
 * medkits (the level builder leaves one beside many ammo piles, see LevelBuilder.done).
 *  - `max`: most carried at once. `time`: seconds of holding Q. `move`: speed multiplier while using it.
 *  - `heal`: health restored at once. `regen`: health trickled back over `over` seconds on top.
 *  - `steady`: also clears the down count (off "last legs"), as a medkit does.
 * The medkit heals a share of missing health instead (SURVIVOR_RULES.heal, at least HEAL_MIN).
 *  - `boost`: seconds of ESPRESSO buzz it gives (PSTATUS.BUZZ); such an item heals nothing and is always worth using.
 */
export type MedId = 'medkit' | 'plaster' | 'vitamins' | 'cocoa' | 'espresso';
export interface MedDef {
  id: MedId;
  name: string;
  icon: string;
  max: number;
  time: number;
  move: number;
  heal: number;
  regen: number;
  over: number;
  steady: boolean;
  blurb: string;
  boost?: number;
}
export const MEDS: MedDef[] = [
  {
    id: 'medkit',
    name: 'Medkit',
    icon: '✚',
    max: 1,
    time: PLAYER.healTime,
    move: 0.35,
    heal: 0,
    regen: 0,
    over: 0,
    steady: true,
    blurb: 'heals most of what you have lost',
  },
  {
    id: 'plaster',
    name: 'Boo-Boo Plaster',
    icon: '🩹',
    max: 3,
    time: 0.9,
    move: 0.7,
    heal: 20,
    regen: 0,
    over: 0,
    steady: false,
    blurb: '+20 health, quick',
  },
  {
    id: 'vitamins',
    name: 'Gummy Vitamins',
    icon: '💊',
    max: 2,
    time: 0.5,
    move: 0.85,
    heal: 5,
    regen: 30,
    over: 8,
    steady: false,
    blurb: '+35 health over 8 s',
  },
  {
    id: 'cocoa',
    name: 'Hot Cocoa',
    icon: '☕',
    max: 1,
    time: 1.5,
    move: 0.5,
    heal: 15,
    regen: 0,
    over: 0,
    steady: true,
    blurb: '+15 health and steadies your legs',
  },
  // Espresso (chapter 5): no healing; a buzz (ESPRESSO: x1.25 move, x1.5 hands) for `boost` s. One carried.
  {
    id: 'espresso',
    name: 'Espresso',
    icon: '⚡',
    max: 1,
    time: 0.8,
    move: 0.85,
    heal: 0,
    regen: 0,
    over: 0,
    steady: false,
    blurb: 'no healing: fast feet and fast hands for 12 s',
    boost: 12,
  },
];
/**
 * Espresso buzz (PSTATUS.BUZZ) for MedDef.boost s: PLAYER.speed x `move` (the client moves itself), and `use` x the speed of
 * helping a teammate up, holding a `split` switch or a HoldGate crank (server) and of using a medical item (client).
 * Drinking another while buzzing starts the clock again.
 */
export const ESPRESSO = { move: 1.25, use: 1.5 };
export const medIndex = (id: string): number => MEDS.findIndex((m) => m.id === id);
/** Carried medical items as one number for PlayerSnap: 3 bits per kind, in MEDS order (so a lone medkit is still 1). */
export const packMeds = (counts: readonly number[]): number =>
  MEDS.reduce((v, _, k) => v + Math.min(7, Math.max(0, counts[k] | 0)) * 8 ** k, 0);
export const unpackMeds = (v: number): number[] =>
  MEDS.map((_, k) => Math.floor((v || 0) / 8 ** k) % 8);
/** Whether using med `k` would do anything for a survivor at `hp` with `downs` downs on the clock. */
export const medUseful = (k: number, hp: number, downs = 0): boolean =>
  !!MEDS[k] && (hp < PLAYER.hp || (MEDS[k].steady && k !== 0 && downs > 0) || !!MEDS[k].boost);
/** Health medical item `k` restores at once at `hp`: the medkit a `share` of what is missing (SURVIVOR_RULES.heal, at least HEAL_MIN), the small items a flat amount. */
export const healAmount = (k: number, hp: number, share: number): number =>
  k === 0 ? Math.max(HEAL_MIN, (PLAYER.hp - hp) * share) : (MEDS[k]?.heal ?? 0);
/**
 * Which item Q should use after the pockets changed: the current pick if still carried, else the first
 * small item carried, the medkit last (so a stray tap never burns the medkit on a scratch). -1 = none.
 */
export function medSelect(counts: readonly number[], cur: number): number {
  if (counts[cur] > 0) return cur;
  for (let k = 1; k < MEDS.length; k++) if (counts[k] > 0) return k;
  return counts[0] > 0 ? 0 : -1;
}
/** The next carried item after `cur` (Z). */
export function medNext(counts: readonly number[], cur: number): number {
  for (let i = 1; i <= MEDS.length; i++) {
    const k = (cur + i + MEDS.length) % MEDS.length;
    if (counts[k] > 0) return k;
  }
  return -1;
}
/** A client-supplied difficulty (an id, or its index in DIFFICULTIES) as an id; anything else is 'normal'. */
export function parseDifficulty(v: unknown): DifficultyId {
  if (typeof v === 'string') return DIFFICULTIES.find((d) => d.id === v)?.id ?? 'normal';
  if (Number.isInteger(v) && (v as number) >= 0 && (v as number) < DIFFICULTIES.length)
    return DIFFICULTIES[v as number].id;
  return 'normal';
}
/** Display label for a difficulty id (unknown or missing: Normal). */
export const difficultyLabel = (id: unknown): string =>
  DIFFICULTIES.find((d) => d.id === id)?.label ?? 'Normal';
