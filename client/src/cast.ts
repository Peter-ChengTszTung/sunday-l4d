// Shared wardrobe identifiers. Separating these from PlayCanvas allows geometry
// checks and gallery tools to exercise the exact same looks as the game.
import { SURVIVORS, type SurvivorLook } from '../../shared/constants';
import { BOSS_TYPE, type BossId } from '../../shared/bosses';

export type BossKind = BossId;
export const isBossKind = (k: string | undefined): k is BossKind =>
  k !== undefined && Object.hasOwn(BOSS_TYPE, k);

export const LEAPER_TRIM = 0xffa13d;
export type HairStyle = SurvivorLook['style'] | 'bald' | 'mess' | 'hood';
export type ZombieKind =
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
  | 'underbed'
  | 'hardhat'
  | 'toothfairy'
  | 'floatie'
  | BossKind;
/** What sets one walker apart from the next (they all went to bed as somebody). */
export type WalkerExtra = 'teddy' | 'bandage' | 'bow' | 'badge' | 'phones' | 'specs';
export interface ChibiLook {
  skin: number;
  shirt: number;
  pants: number;
  hair: number;
  style: HairStyle;
  zombie?: ZombieKind;
  eye?: number;
  extra?: WalkerExtra;
  /** Pillow Pile: 0 large, 1 medium, 2 small (fewer pillows on top; the type's scale does the rest). */ size?: number;
}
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

export function survivorLook(i: number): ChibiLook {
  const s = SURVIVORS[i % SURVIVORS.length];
  return { skin: 0xffdcc2, shirt: s.shirt, pants: 0x3d4a7a, hair: s.hair, style: s.style };
}

export const WALKER_LOOKS: ChibiLook[] = [
  {
    skin: 0x9ccf7a,
    shirt: 0x6d7fb3,
    pants: 0x4a4466,
    hair: 0x4a3b33,
    style: 'mess',
    zombie: 'walker',
    extra: 'teddy',
  },
  {
    skin: 0x86c79a,
    shirt: 0xc97b84,
    pants: 0x3e4a5c,
    hair: 0x2f2a3a,
    style: 'bald',
    zombie: 'walker',
    extra: 'bandage',
  },
  {
    skin: 0xb0cf78,
    shirt: 0xe0c070,
    pants: 0x5a4a52,
    hair: 0x7a4a3a,
    style: 'bob',
    zombie: 'walker',
    extra: 'bow',
  },
  {
    skin: 0x7fbf8f,
    shirt: 0xe8e4f0,
    pants: 0x394a6a,
    hair: 0x5a5a6a,
    style: 'cap',
    zombie: 'walker',
    extra: 'badge',
  },
  {
    skin: 0xa4d68a,
    shirt: 0x8f6fb5,
    pants: 0x4a3f5f,
    hair: 0xc9a25a,
    style: 'mess',
    zombie: 'walker',
    extra: 'phones',
  },
  {
    skin: 0x8fc4a8,
    shirt: 0x5fa8a0,
    pants: 0x4f4a4a,
    hair: 0x3a2f2f,
    style: 'bob',
    zombie: 'walker',
    extra: 'specs',
  },
];
/** Pillow Pile, by size (large, medium, small): a lavender quilt over a dozen slippered feet, fewer pillows on a smaller hill. */
const PILLOW_LOOKS: ChibiLook[] = [0, 1, 2].map((size) => ({
  skin: 0x9ccf7a,
  shirt: 0xb9a6ee,
  pants: 0x8f7fd0,
  hair: 0xffffff,
  style: 'bald',
  zombie: 'pillow',
  eye: 0xffe0a0,
  size,
}));
export const SPECIAL_LOOKS: ChibiLook[] = [
  WALKER_LOOKS[0],
  // Leaper: navy hoodie, darker than any chapter's ground or fog, trimmed in its eye orange (hood rim, cuffs, drawstrings).
  {
    skin: 0x9a8fd0,
    shirt: 0x1f2a4a,
    pants: 0x141b33,
    hair: 0x1f2a4a,
    style: 'hood',
    zombie: 'leaper',
    eye: LEAPER_TRIM,
  },
  // Puffer: a green balloon with dark boils (the Raincoat owns yellow).
  {
    skin: 0xa8d86a,
    shirt: 0x6fae4a,
    pants: 0x45703f,
    hair: 0x5a5a2a,
    style: 'bald',
    zombie: 'puffer',
    eye: 0xffffff,
  },
  {
    skin: 0xe07a6a,
    shirt: 0x7a3f4f,
    pants: 0x3a2a3a,
    hair: 0x2a1a22,
    style: 'mess',
    zombie: 'brute',
    eye: 0xfff06a,
  },
  // Sleep-Charger: mustard dressing gown (the Brute owns red; darker than the Raincoat's yellow and Taro's orange), sleep mask up, one enormous arm.
  {
    skin: 0xa9c486,
    shirt: 0xc8942e,
    pants: 0x3a2433,
    hair: 0x2a1a22,
    style: 'bald',
    zombie: 'charger',
    eye: 0xff5a4a,
  },
  // Drooler: pale nightgown, curlers in goo-lime hair, goo-green glow.
  {
    skin: 0xb7c9a0,
    shirt: 0xe8e2f8,
    pants: 0xe8e2f8,
    hair: 0x9fd65a,
    style: 'bob',
    zombie: 'drooler',
    eye: 0xb8ff6a,
  },
  // Alarm Clock: striped-blue pyjamas, nightcap, bedside clock in hand.
  {
    skin: 0xa8d8a0,
    shirt: 0x8fb4ff,
    pants: 0x5a7fe0,
    hair: 0x4a3b33,
    style: 'bald',
    zombie: 'alarm',
    eye: 0xffe14a,
  },
  // Snatcher: tall and thin in a teal cardigan, pink striped scarf, long arms.
  {
    skin: 0xa6c9c0,
    shirt: 0x2f7f8a,
    pants: 0x2a3a4a,
    hair: 0x2a3a4a,
    style: 'mess',
    zombie: 'snatcher',
    eye: 0xff8fab,
  },
  // Piggyback: a little one in an orchid-pink animal onesie (cooler than Mochi's coral shirt).
  {
    skin: 0xb6dc90,
    shirt: 0xf58fd6,
    pants: 0xf58fd6,
    hair: 0xf58fd6,
    style: 'hood',
    zombie: 'piggyback',
    eye: 0xffffff,
  },
  // Weeper: bone-white nightdress, long pale hair, red-rimmed eyes.
  {
    skin: 0xc9d6c4,
    shirt: 0xf6f2ff,
    pants: 0xf6f2ff,
    hair: 0xe9e4f5,
    style: 'bob',
    zombie: 'weeper',
    eye: 0xff4d6d,
  },
  // Tinpot: apron-brown clothes under kitchen armour.
  {
    skin: 0x9ccf7a,
    shirt: 0x8a6a4a,
    pants: 0x4a4466,
    hair: 0x4a3b33,
    style: 'bald',
    zombie: 'tinpot',
    eye: 0xfff3a8,
  },
  // Raincoat: yellow slicker with the hood up, red waterproof trousers.
  {
    skin: 0x8fc4a8,
    shirt: 0xffd43b,
    pants: 0xe8413c,
    hair: 0xffd43b,
    style: 'hood',
    zombie: 'raincoat',
    eye: 0xfff3a8,
  },
  // Signature bosses (geometry: bossmodels.ts; scaled by ZTYPES).
  // Midnight Snacker: sauce-stained cream pyjamas with a bib, amber eyes, the belly glowing.
  {
    skin: 0xe8b48a,
    shirt: 0xf2e6c8,
    pants: 0x8fa6d8,
    hair: 0x3a2a1a,
    style: 'bald',
    zombie: 'snacker',
    eye: 0xffb84a,
  },
  // Night Nurse: white uniform, pale-blue apron, Hush-purple eyes.
  {
    skin: 0xb9d0c0,
    shirt: 0xf4f6ff,
    pants: 0xcfe0ff,
    hair: 0x2a2a3a,
    style: 'bob',
    zombie: 'nurse',
    eye: 0xc77dff,
  },
  PILLOW_LOOKS[0],
  PILLOW_LOOKS[1],
  PILLOW_LOOKS[2],
  // Bell Ringer: brown sackcloth, a fringe of bronze hair, bell-gold eyes.
  {
    skin: 0x8fa0b0,
    shirt: 0x7a6248,
    pants: 0x3a3030,
    hair: 0xb08d3a,
    style: 'bald',
    zombie: 'bell',
    eye: 0xffd84a,
  },
  // Chapter 5 (docs/ch5-contract.md).
  // The Snorer (geometry: bossmodels.ts): a trucker in red flannel and denim under a teal foam cap, asleep on his mattress.
  {
    skin: 0xa9d48a,
    shirt: 0xd9534a,
    pants: 0x3f5f9a,
    hair: 0x2f9f96,
    style: 'cap',
    zombie: 'snorer',
    eye: 0xbfe6ff,
  },
  // Under-Bed: a small one in pyjamas gone grey with dust, pink fluffy slippers (all you see of it while it hides), wide yellow eyes.
  {
    skin: 0xa9c0b0,
    shirt: 0x8a86a0,
    pants: 0x77738f,
    hair: 0x6a6480,
    style: 'mess',
    zombie: 'underbed',
    eye: 0xfff06a,
  },
  // Hardhat: a road worker, grey work shirt under an orange hi-vis vest, yellow helmet (drawn by its kind, so the look is bald).
  {
    skin: 0x9ccf7a,
    shirt: 0x8c93a6,
    pants: 0x3e4a5c,
    hair: 0xffd43b,
    style: 'bald',
    zombie: 'hardhat',
    eye: 0xfff3a8,
  },
  // Chapter 6 (docs/ch6-contract.md).
  {
    skin: 0xd8f0d0,
    shirt: 0xf4f0ff,
    pants: 0x2b2540,
    hair: 0xffe066,
    style: 'mess',
    zombie: 'sheep',
    eye: 0xff6b8a,
  },
  {
    skin: 0xd9c2ff,
    shirt: 0xf7b2d9,
    pants: 0x8f61bd,
    hair: 0xfff3b0,
    style: 'buns',
    zombie: 'toothfairy',
    eye: 0x9bf6ff,
  },
  {
    skin: 0xf29f8d,
    shirt: 0xff5a5a,
    pants: 0x2bb3c2,
    hair: 0x3a2a1a,
    style: 'mess',
    zombie: 'floatie',
    eye: 0xfff3a8,
  },
];

export function zombieLook(type: number, id: number): ChibiLook {
  return type === 0 ? WALKER_LOOKS[id % WALKER_LOOKS.length] : SPECIAL_LOOKS[type];
}
