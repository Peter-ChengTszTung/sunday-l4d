// Chapter 1 Iteration 5 bespoke composable PropBlueprints (17 kits):
// pizzeria dining, convenience mart, clotheslines, scenic overlook, garage shoring,
// noodle bar, full festival stage, library furniture, safehouse refuge, harbor gazebo,
// taffy arcade, sleep showroom, retro diner booths, Midnight Snacker raid, rail rolling stock,
// railway signal interlocking, and depot workshop.
import type { PropBlueprint } from './schema';

const DK = 0x2b2540;
const IRON = 0x262238;
const STEEL = 0x8f93a8;
const CREAM = 0xfff1e0;
const GOLD = 0xe3b23a;
const CHERRY = 0xc8324b;
const TEAL = 0x2fa89c;
const GUARD = 0x5f6b3f;
const BRICK = 0xa84b3c;
const WOOD = 0x8f5b3a;
const WALNUT = 0x5e3b28;
const CEDAR = 0xa86c43;
const SLATE = 0x45495e;
const PLUM = 0x4e2666;
const LILAC = 0xb996f2;
const MINT = 0x5ff2e0;
const PINK = 0xff7ac8;
const TURQ = 0x3ec9bd;

export const CH1_V2_BLUEPRINTS: PropBlueprint[] = [
  // =========================================================================
  // 1. Pizzeria Dining Kit ('desk' | 'bench' | 'counter', faceOpen, tileStep 2.0)
  // Default renders the full checkered pizzeria table (used directly in `pizzeria_corner` prefab!);
  // Skins: 'table_checkered' (+ flanking bistro chairs), 'booth_set' (+ red vinyl booth), 'oven_prep_bar'
  // =========================================================================
  {
    id: 'pizzeria_dining_kit',
    types: ['desk', 'bench', 'counter'],
    faceOpen: true,
    tileStep: 2.0,
    tallDetail: true,
    slots: {
      floor: 0x5e3c2c,
      wood: WALNUT,
      clothA: CHERRY,
      clothB: CREAM,
      vinyl: 0xc92a3e,
      marble: 0xece6dc,
      brass: GOLD,
      glow: 0xffd97d,
      trim: IRON,
    },
    skins: {
      table_checkered: {
        slots: {
          floor: 0x4f3529,
          wood: WALNUT,
          clothA: CHERRY,
          clothB: CREAM,
          brass: GOLD,
          glow: 0xffd97d,
        },
        attach: [
          // Two facing walnut bistro chairs flanking left & right of the shared checkered table
          {
            kind: 'box',
            at: [0.74, 0.23, 0.02],
            size: [0.05, 0.44, 0.05],
            color: '$wood',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.74, 0.23, -0.3],
            size: [0.05, 0.44, 0.05],
            color: '$wood',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.68, 0.47, -0.14],
            size: [0.38, 0.06, 0.38],
            color: '$wood',
            outline: 'box',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.85, 0.72, -0.14],
            size: [0.06, 0.48, 0.38],
            color: '$wood',
            outline: 'box',
            mirrorX: true,
          },
        ],
      },
      booth_set: {
        slots: {
          floor: 0x45312a,
          wood: WALNUT,
          vinyl: 0xc92a3e,
          clothA: CHERRY,
          clothB: CREAM,
          glow: 0xffd97d,
        },
        attach: [
          // Red vinyl tufted pizzeria banquette booth backed along +Z facing the shared checkered table
          {
            kind: 'box',
            at: [0, 0.22, 0.48],
            size: [1.76, 0.4, 0.44],
            color: '$wood',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0, 0.46, 0.44],
            size: [1.78, 0.14, 0.48],
            color: '$vinyl',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0, 0.84, 0.62],
            size: [1.78, 0.64, 0.18],
            color: '$vinyl',
            tone: 0.92,
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0, 1.18, 0.62],
            size: [1.82, 0.07, 0.2],
            color: '$clothB',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.46, 0.84, 0.52],
            size: [0.03, 0.56, 0.03],
            color: '$clothB',
            mirrorX: true,
          },
        ],
      },
      oven_prep_bar: {
        slots: {
          floor: 0x4b4248,
          wood: BRICK,
          marble: 0xf2ece1,
          clothA: CHERRY,
          clothB: CREAM,
          trim: IRON,
        },
        attach: [
          // Brick-faced pizza prep counter cleanly enveloping lower table + white marble slab on top
          {
            kind: 'box',
            at: [0, 0.48, -0.06],
            size: [1.78, 0.9, 0.98],
            color: '$wood',
            outline: 'box',
          },
          { kind: 'box', at: [0, 0.48, -0.56], size: [1.62, 0.72, 0.03], color: 0x8f3a2e },
          {
            kind: 'box',
            at: [0, 0.97, -0.06],
            size: [1.86, 0.09, 1.06],
            color: '$marble',
            outline: 'box',
          },
          // Stainless refrigerated topping rail along rear (+Z) with red/cream/basil pans
          {
            kind: 'box',
            at: [0, 1.14, 0.28],
            size: [1.64, 0.26, 0.3],
            color: STEEL,
            outline: 'box',
          },
          { kind: 'box', at: [-0.52, 1.28, 0.28], size: [0.36, 0.04, 0.22], color: 0xd9383a },
          { kind: 'box', at: [-0.08, 1.28, 0.28], size: [0.36, 0.04, 0.22], color: CREAM },
          { kind: 'box', at: [0.36, 1.28, 0.28], size: [0.36, 0.04, 0.22], color: 0x3f9e5a },
          // Stack of fresh pizza delivery boxes on left + wooden pizza peel on right
          {
            kind: 'box',
            at: [-0.54, 1.12, -0.2],
            size: [0.46, 0.22, 0.44],
            color: 0xe6d4b8,
            outline: 'box',
          },
          { kind: 'box', at: [-0.54, 1.24, -0.2], size: [0.28, 0.02, 0.14], color: '$clothA' },
          {
            kind: 'box',
            at: [0.46, 1.05, -0.2],
            rot: [0, 18, 0],
            size: [0.36, 0.04, 0.38],
            color: 0xd9a86c,
          },
          {
            kind: 'box',
            at: [0.68, 1.05, -0.28],
            rot: [0, 18, 0],
            size: [0.32, 0.03, 0.07],
            color: WOOD,
          },
        ],
      },
    },
    parts: [
      // Grounded hardwood dining runner + FULL checkered pizzeria dining table (default look!)
      {
        kind: 'box',
        at: [0, 0.02, 0],
        size: [1.84, 0.04, 1.44],
        color: '$floor',
        outline: 'none',
      },
      {
        kind: 'box',
        at: [0.44, 0.37, 0.14],
        size: [0.07, 0.72, 0.07],
        color: '$wood',
        mirrorX: true,
      },
      {
        kind: 'box',
        at: [0.44, 0.37, -0.42],
        size: [0.07, 0.72, 0.07],
        color: '$wood',
        mirrorX: true,
      },
      {
        kind: 'box',
        at: [0, 0.74, -0.14],
        size: [1.06, 0.07, 0.72],
        color: '$clothB',
        outline: 'box',
      },
      // Draped red/white checkered tablecloth overhang skirts & check pattern squares
      { kind: 'box', at: [0, 0.67, -0.51], size: [1.06, 0.16, 0.03], color: '$clothA' },
      { kind: 'box', at: [0, 0.67, 0.23], size: [1.06, 0.16, 0.03], color: '$clothA' },
      { kind: 'box', at: [-0.34, 0.785, -0.32], size: [0.28, 0.014, 0.26], color: '$clothA' },
      { kind: 'box', at: [0.22, 0.785, -0.32], size: [0.28, 0.014, 0.26], color: '$clothA' },
      { kind: 'box', at: [-0.06, 0.785, 0.02], size: [0.28, 0.014, 0.26], color: '$clothA' },
      { kind: 'box', at: [0.38, 0.785, 0.02], size: [0.22, 0.014, 0.26], color: '$clothA' },
      // Chianti bottle candle with warm flame (sits proudly above 0.97m marble slab too!), pizza box & parmesan
      { kind: 'box', at: [-0.14, 0.87, -0.14], size: [0.09, 0.17, 0.09], color: 0x3b7a4a },
      { kind: 'box', at: [-0.14, 0.99, -0.14], size: [0.05, 0.09, 0.05], color: CREAM },
      { kind: 'glow', at: [-0.14, 1.07, -0.14], size: [0.05, 0.07, 0.05], color: '$glow' },
      {
        kind: 'box',
        at: [0.24, 0.82, -0.16],
        rot: [0, 12, 0],
        size: [0.34, 0.06, 0.34],
        color: 0xe6d4b8,
        outline: 'box',
      },
      { kind: 'box', at: [-0.34, 0.84, -0.28], size: [0.06, 0.11, 0.06], color: 0xffe066 },
      { kind: 'halo', at: [-0.14, 1.12, -0.14], size: 1.35, color: '$glow', nightK: 0.72 },
    ],
  },

  // =========================================================================
  // 2. Convenience Mart Kit ('counter' | 'shelf' | 'terminal', faceOpen, tileStep 2.0)
  // Default renders the full stocked checkout counter cabinet w/ candy display rack (`corner_shop` prefab!);
  // Skins: 'checkout' (+ register, plexiglass sneeze guard & basket), 'drink_cooler', 'snack_gondola'
  // =========================================================================
  {
    id: 'convenience_mart_kit',
    types: ['counter', 'shelf', 'terminal'],
    faceOpen: true,
    tileStep: 2.0,
    tallDetail: true,
    slots: {
      body: 0xf2f4f8,
      trim: 0x26324d,
      accent: TEAL,
      stripe: 0xff6b35,
      cold: 0x72f2ff,
      glow: 0x63e6be,
      signText: 'KWIK MART',
    },
    skins: {
      checkout: {
        slots: {
          body: 0xf2f4f8,
          trim: 0x26324d,
          accent: TEAL,
          stripe: 0xff6b35,
          glow: 0x63e6be,
          signText: 'CHECKOUT',
        },
        attach: [
          // Electronic cash register with glowing green price display
          {
            kind: 'box',
            at: [-0.36, 1.16, 0.06],
            size: [0.48, 0.32, 0.4],
            color: 0xd8dde8,
            outline: 'box',
          },
          { kind: 'glow', at: [-0.36, 1.24, -0.15], size: [0.32, 0.1, 0.02], color: '$glow' },
          // Clear-framed plexiglass sneeze guard & header bar
          {
            kind: 'box',
            at: [0.68, 1.38, -0.28],
            size: [0.06, 0.76, 0.06],
            color: STEEL,
            mirrorX: true,
          },
          { kind: 'box', at: [0, 1.76, -0.28], size: [1.44, 0.12, 0.07], color: '$accent' },
          { kind: 'box', at: [0, 1.38, -0.28], size: [1.3, 0.64, 0.02], color: 0x99d6e8 },
          // Shopping basket stack on right counter
          {
            kind: 'box',
            at: [0.48, 1.12, 0.02],
            size: [0.42, 0.24, 0.32],
            color: '$stripe',
            outline: 'box',
          },
          {
            kind: 'sign',
            at: [0, 1.76, -0.325],
            rot: [0, 180, 0],
            size: [1.26, 0.16],
            text: '$signText',
            color: CREAM,
            color2: '$trim',
          },
          { kind: 'halo', at: [-0.2, 1.4, -0.45], size: 1.5, color: '$glow', nightK: 0.65 },
        ],
      },
      drink_cooler: {
        slots: {
          body: 0xeaf0f6,
          trim: 0x26324d,
          accent: 0x2f74d0,
          cold: 0x72f2ff,
          signText: 'COLD DRINKS',
        },
        attach: [
          // Tall illuminated 2-door glass beverage cooler rising cleanly atop the lower cabinet!
          {
            kind: 'box',
            at: [0, 1.52, 0.2],
            size: [1.78, 1.12, 0.48],
            color: '$body',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.85, 1.52, -0.18],
            size: [0.09, 1.12, 0.46],
            color: '$body',
            outline: 'box',
            mirrorX: true,
          },
          // Glowing backlit cold interior wall + 2 rows of colorful bottles
          { kind: 'glow', at: [0, 1.52, -0.055], size: [1.56, 1.0, 0.03], color: '$cold' },
          { kind: 'box', at: [0, 1.32, -0.14], size: [1.58, 0.04, 0.34], color: STEEL },
          { kind: 'box', at: [0, 1.7, -0.14], size: [1.58, 0.04, 0.34], color: STEEL },
          { kind: 'box', at: [-0.54, 1.16, -0.18], size: [0.22, 0.22, 0.16], color: 0xe8413c },
          { kind: 'box', at: [-0.18, 1.16, -0.18], size: [0.22, 0.22, 0.16], color: 0xffd43b },
          { kind: 'box', at: [0.2, 1.16, -0.18], size: [0.22, 0.22, 0.16], color: 0x63e6be },
          { kind: 'box', at: [0.56, 1.16, -0.18], size: [0.22, 0.22, 0.16], color: LILAC },
          { kind: 'box', at: [-0.52, 1.48, -0.18], size: [0.24, 0.22, 0.16], color: 0x4dabf7 },
          { kind: 'box', at: [-0.12, 1.48, -0.18], size: [0.24, 0.22, 0.16], color: 0xff7ac8 },
          { kind: 'box', at: [0.3, 1.48, -0.18], size: [0.24, 0.22, 0.16], color: 0xff922b },
          { kind: 'box', at: [0.62, 1.48, -0.18], size: [0.2, 0.22, 0.16], color: 0x51cf66 },
          // Center door mullion + chrome pull handles + illuminated top marquee header
          { kind: 'box', at: [0, 1.52, -0.39], size: [0.08, 1.1, 0.06], color: STEEL },
          {
            kind: 'box',
            at: [0.12, 1.5, -0.43],
            size: [0.04, 0.4, 0.04],
            color: '$trim',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0, 2.18, 0.02],
            size: [1.84, 0.24, 0.88],
            color: '$accent',
            outline: 'box',
          },
          {
            kind: 'sign',
            at: [0, 2.18, -0.43],
            rot: [0, 180, 0],
            size: [1.56, 0.18],
            text: '$signText',
            color: CREAM,
            color2: '$accent',
          },
          { kind: 'halo', at: [0, 1.54, -0.68], size: 2.0, color: '$cold', nightK: 0.82 },
        ],
      },
      snack_gondola: {
        slots: {
          body: 0xf2f0eb,
          trim: 0x26324d,
          accent: 0xffd43b,
          stripe: 0xe8413c,
          signText: 'SNACKS',
        },
        attach: [
          // Double-sided stocked grocery aisle upper gondola rising atop base cabinet!
          {
            kind: 'box',
            at: [0, 1.44, 0],
            size: [1.8, 0.88, 0.08],
            color: '$body',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.86, 1.44, 0],
            size: [0.08, 0.88, 0.72],
            color: '$trim',
            outline: 'box',
            mirrorX: true,
          },
          { kind: 'box', at: [0, 1.38, 0], size: [1.74, 0.06, 0.66], color: STEEL },
          { kind: 'box', at: [0, 1.38, -0.34], size: [1.7, 0.04, 0.02], color: '$accent' },
          { kind: 'box', at: [0, 1.38, 0.34], size: [1.7, 0.04, 0.02], color: '$accent' },
          // Vibrant stocked chip bags & soda cartons on BOTH front (-Z) & back (+Z) shelves
          { kind: 'box', at: [-0.52, 1.16, -0.2], size: [0.46, 0.3, 0.22], color: 0xe8413c },
          { kind: 'box', at: [0.06, 1.14, -0.2], size: [0.5, 0.26, 0.22], color: 0x4dabf7 },
          { kind: 'box', at: [0.56, 1.16, -0.2], size: [0.36, 0.3, 0.22], color: 0xffd43b },
          { kind: 'box', at: [-0.46, 1.56, -0.18], size: [0.52, 0.28, 0.2], color: 0x63e6be },
          { kind: 'box', at: [0.22, 1.56, -0.18], size: [0.58, 0.28, 0.2], color: 0xff7ac8 },
          { kind: 'box', at: [-0.46, 1.16, 0.2], size: [0.52, 0.3, 0.22], color: 0xffd43b },
          { kind: 'box', at: [0.28, 1.16, 0.2], size: [0.62, 0.3, 0.22], color: 0x51cf66 },
          { kind: 'box', at: [0, 1.56, 0.18], size: [1.24, 0.26, 0.2], color: LILAC },
          // Top aisle header cap & sign
          {
            kind: 'box',
            at: [0, 1.92, 0],
            size: [1.84, 0.16, 0.34],
            color: '$stripe',
            outline: 'box',
          },
          {
            kind: 'sign',
            at: [0, 1.92, -0.18],
            rot: [0, 180, 0],
            size: [1.2, 0.14],
            text: '$signText',
            color: CREAM,
            color2: '$stripe',
          },
        ],
      },
    },
    parts: [
      // Grounded kick-plinth + FULL stocked convenience store counter base w/ front impulse candy rack (default look!)
      {
        kind: 'box',
        at: [0, 0.04, 0],
        size: [1.82, 0.08, 0.9],
        color: '$trim',
        outline: 'box',
      },
      {
        kind: 'box',
        at: [0, 0.48, 0.04],
        size: [1.8, 0.88, 0.78],
        color: '$body',
        outline: 'box',
      },
      { kind: 'box', at: [0, 0.74, -0.36], size: [1.74, 0.14, 0.04], color: '$accent' },
      { kind: 'box', at: [0, 0.38, -0.39], size: [1.58, 0.34, 0.12], color: '$trim' },
      { kind: 'box', at: [-0.46, 0.44, -0.45], size: [0.34, 0.14, 0.05], color: 0xffd43b },
      { kind: 'box', at: [0, 0.44, -0.45], size: [0.34, 0.14, 0.05], color: 0xe8413c },
      { kind: 'box', at: [0.46, 0.44, -0.45], size: [0.34, 0.14, 0.05], color: 0x74c0fc },
      {
        kind: 'box',
        at: [0, 0.96, 0.02],
        size: [1.86, 0.08, 0.88],
        color: '$trim',
        outline: 'box',
      },
    ],
  },

  // =========================================================================
  // 3. Clothesline & Laundromat Utility Kit ('beacon' | 'crate' | 'barrier', faceOpen, tileStep 2.0)
  // Skins: 'span', 'laundry_cart', 'detergent_pallet'
  // =========================================================================
  {
    id: 'clothesline_kit',
    types: ['beacon', 'crate', 'barrier'],
    faceOpen: true,
    tileStep: 2.0,
    tallDetail: true,
    slots: {
      base: SLATE,
      iron: IRON,
      chrome: STEEL,
      sheet: CREAM,
      pajamaA: LILAC,
      pajamaB: 0x74c0fc,
      accent: 0xff8fab,
      wood: WOOD,
    },
    skins: {
      span: {
        slots: {
          base: SLATE,
          iron: IRON,
          sheet: CREAM,
          pajamaA: LILAC,
          pajamaB: 0x74c0fc,
          accent: 0xff8fab,
        },
        attach: [
          // Twin grounded cast-iron T-posts (x = ±0.84, reaching y = 3.24 m)
          {
            kind: 'box',
            at: [0.84, 1.64, 0],
            size: [0.09, 3.2, 0.09],
            color: '$iron',
            outline: 'box',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.84, 3.16, 0],
            size: [0.08, 0.08, 0.72],
            color: '$iron',
            outline: 'box',
            mirrorX: true,
          },
          // Two high overhead taut clotheslines (front & back cross-span at y = 3.12 & 2.74 m)
          { kind: 'box', at: [0, 3.14, -0.26], size: [1.72, 0.03, 0.03], color: STEEL },
          { kind: 'box', at: [0, 3.14, 0.26], size: [1.72, 0.03, 0.03], color: STEEL },
          {
            kind: 'bar',
            from: [-0.84, 3.14, -0.26],
            to: [0.84, 2.76, 0.26],
            r: 0.015,
            color: STEEL,
          },
          // Colorful hanging pajamas, billowing bedsheet & socks clipped right onto the lines!
          {
            kind: 'box',
            at: [-0.42, 2.72, -0.26],
            rot: [6, 0, 0],
            size: [0.56, 0.82, 0.04],
            color: '$sheet',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.22, 2.8, -0.26],
            rot: [-5, 0, 2],
            size: [0.46, 0.64, 0.05],
            color: '$pajamaA',
            outline: 'box',
          },
          { kind: 'box', at: [0.22, 2.82, -0.29], size: [0.44, 0.08, 0.02], color: CREAM },
          {
            kind: 'box',
            at: [-0.18, 2.82, 0.26],
            rot: [7, 0, -3],
            size: [0.42, 0.6, 0.05],
            color: '$pajamaB',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.42, 2.94, 0.26],
            rot: [-6, 0, 4],
            size: [0.22, 0.36, 0.04],
            color: '$accent',
          },
          {
            kind: 'box',
            at: [0.62, 2.96, 0.26],
            size: [0.12, 0.26, 0.04],
            color: 0xffd43b,
          },
        ],
      },
      laundry_cart: {
        slots: {
          base: 0x3b4054,
          chrome: STEEL,
          sheet: CREAM,
          pajamaA: LILAC,
          pajamaB: 0x74c0fc,
          accent: 0xff8fab,
        },
        attach: [
          // Grounded 4-caster chrome wire rolling basket frame + push handle
          {
            kind: 'box',
            at: [0.68, 0.09, 0.3],
            size: [0.1, 0.14, 0.1],
            color: IRON,
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.68, 0.09, -0.3],
            size: [0.1, 0.14, 0.1],
            color: IRON,
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0, 0.2, 0],
            size: [1.56, 0.08, 0.74],
            color: '$chrome',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.74, 0.56, 0.33],
            size: [0.06, 0.72, 0.06],
            color: '$chrome',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.74, 0.56, -0.33],
            size: [0.06, 0.72, 0.06],
            color: '$chrome',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0, 0.88, -0.33],
            size: [1.54, 0.05, 0.05],
            color: '$chrome',
          },
          {
            kind: 'box',
            at: [0, 0.88, 0.33],
            size: [1.54, 0.05, 0.05],
            color: '$chrome',
          },
          {
            kind: 'box',
            at: [0, 0.54, -0.33],
            size: [1.54, 0.04, 0.04],
            color: '$chrome',
          },
          {
            kind: 'box',
            at: [0.74, 0.88, 0],
            size: [0.05, 0.05, 0.72],
            color: '$chrome',
            mirrorX: true,
          },
          // Heaped colorful folded pastel towels inside wire basket
          {
            kind: 'box',
            at: [-0.38, 0.54, 0],
            size: [0.58, 0.56, 0.56],
            color: '$pajamaB',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.22, 0.56, 0],
            size: [0.58, 0.6, 0.56],
            color: '$sheet',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [-0.26, 0.9, 0.02],
            rot: [0, 10, 0],
            size: [0.52, 0.2, 0.44],
            color: '$accent',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.3, 0.92, -0.02],
            rot: [0, -8, 0],
            size: [0.46, 0.18, 0.42],
            color: '$pajamaA',
            outline: 'box',
          },
        ],
      },
      detergent_pallet: {
        slots: {
          base: WOOD,
          pajamaB: 0x3b78d4,
          accent: 0xff7b29,
          sheet: CREAM,
          pajamaA: 0x63e6be,
        },
        attach: [
          // Slatted wooden shipping pallet top + 2 commercial detergent drums & stacked soap boxes
          {
            kind: 'box',
            at: [0, 0.12, 0],
            size: [1.74, 0.1, 0.84],
            color: '$base',
            lift: 0.08,
            outline: 'box',
          },
          {
            kind: 'cyl',
            at: [-0.46, 0.58, -0.02],
            size: [0.26, 0.82],
            color: '$pajamaB',
            outline: 'none',
          },
          { kind: 'cyl', at: [-0.46, 0.6, -0.02], size: [0.27, 0.18], color: '$sheet' },
          {
            kind: 'cyl',
            at: [0.1, 0.56, 0.04],
            size: [0.24, 0.78],
            color: '$accent',
            outline: 'none',
          },
          { kind: 'cyl', at: [0.1, 0.58, 0.04], size: [0.25, 0.16], color: 0xffd43b },
          // Stacked commercial soap powder cartons on right side
          {
            kind: 'box',
            at: [0.58, 0.36, -0.02],
            size: [0.44, 0.38, 0.44],
            color: '$pajamaA',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.56, 0.72, -0.02],
            rot: [0, 12, 0],
            size: [0.38, 0.34, 0.38],
            color: '$sheet',
            outline: 'box',
          },
          { kind: 'box', at: [0.56, 0.74, -0.22], size: [0.28, 0.12, 0.02], color: '$accent' },
        ],
      },
    },
    parts: [
      {
        kind: 'box',
        at: [0, 0.03, 0],
        size: [1.8, 0.06, 0.86],
        color: '$base',
        outline: 'box',
      },
    ],
  },

  // =========================================================================
  // 4. Scenic Overlook Kit ('beacon' | 'desk', faceOpen, fitWidth, tallDetail)
  // Skins: 'binoculars', 'skyline_plaque'
  // =========================================================================
  {
    id: 'scenic_overlook_kit',
    types: ['beacon', 'desk'],
    faceOpen: true,
    fitWidth: true,
    tallDetail: true,
    slots: {
      stone: 0x6c6e82,
      iron: IRON,
      brass: 0xd4a441,
      bronze: 0x8f6b3e,
      sky: 0x263459,
      glow: 0x9bf6ff,
      signText: 'MALLOW BAY SKYLINE',
    },
    skins: {
      binoculars: {
        slots: { stone: 0x6c6e82, iron: IRON, brass: 0xd4a441, bronze: 0x8f6b3e },
        attach: [
          // Stepped cast-iron tourist overlook pedestal + low flanking stone balustrade posts
          {
            kind: 'box',
            at: [0.68, 0.44, 0.18],
            size: [0.14, 0.76, 0.14],
            color: '$iron',
            mirrorX: true,
          },
          { kind: 'box', at: [0, 0.82, 0.18], size: [1.5, 0.07, 0.1], color: '$bronze' },
          {
            kind: 'cyl',
            at: [0, 0.14, -0.06],
            size: [0.28, 0.14],
            color: '$iron',
            outline: 'smooth',
          },
          {
            kind: 'cyl',
            at: [0, 0.72, -0.06],
            size: [0.09, 1.04],
            color: '$iron',
            outline: 'smooth',
          },
          // Coin-op quarter box mounted on column
          {
            kind: 'box',
            at: [0.14, 0.96, -0.06],
            size: [0.16, 0.24, 0.18],
            color: '$bronze',
            outline: 'box',
          },
          // Yoke cradle + twin gleaming BRASS tourist binoculars aimed cleanly along front (-Z)!
          {
            kind: 'box',
            at: [0, 1.28, -0.06],
            size: [0.34, 0.1, 0.12],
            color: '$brass',
            outline: 'box',
          },
          {
            kind: 'cyl',
            at: [0.11, 1.38, -0.14],
            rot: [90, 0, 0],
            size: [0.085, 0.46],
            color: '$brass',
            outline: 'smooth',
            mirrorX: true,
          },
          // Flared objective lens hoods at front (-Z) & rubber eyepieces at back (+Z)
          {
            kind: 'cyl',
            at: [0.11, 1.38, -0.38],
            rot: [90, 0, 0],
            size: [0.105, 0.1],
            color: '$brass',
            lift: 0.12,
            mirrorX: true,
          },
          {
            kind: 'cyl',
            at: [0.11, 1.38, 0.12],
            rot: [90, 0, 0],
            size: [0.055, 0.1],
            color: '$iron',
            mirrorX: true,
          },
          { kind: 'box', at: [0, 1.38, -0.14], size: [0.12, 0.08, 0.22], color: '$bronze' },
          { kind: 'cyl', at: [0, 1.46, -0.1], size: [0.045, 0.06], color: '$iron' },
        ],
      },
      skyline_plaque: {
        slots: {
          stone: 0x6c6e82,
          bronze: 0x8f6b3e,
          brass: 0xd4a441,
          sky: 0x162447,
          glow: 0x45e8ff,
          signText: 'MALLOW BAY SKYLINE',
        },
        attach: [
          // Twin grounded bronze lectern stanchions + horizontal tie bar + warm overhead map hood
          {
            kind: 'box',
            at: [0.58, 0.56, 0.04],
            size: [0.1, 1.0, 0.12],
            color: '$bronze',
            outline: 'box',
            mirrorX: true,
          },
          { kind: 'box', at: [0, 0.44, 0.04], size: [1.14, 0.08, 0.08], color: '$bronze' },
          // Lectern board tilted +32 deg around X so the front (-Z) face tilts UPWARD toward the viewer!
          // Front normal n = (0, +0.530, -0.848); board-up u = (0, +0.848, +0.530); P0 = (0, 1.16, 0.02)
          {
            kind: 'box',
            at: [0, 1.16, 0.02],
            rot: [32, 0, 0],
            size: [1.66, 0.84, 0.09],
            color: '$bronze',
            outline: 'box',
          },
          // Decorative rear brass backplate (for reverse-side harbor angle)
          {
            kind: 'box',
            at: [0, 1.132, 0.064],
            rot: [32, 0, 0],
            size: [1.48, 0.66, 0.02],
            color: '$brass',
            tone: 0.72,
          },
          // Rich backlit dark-navy Mallow Bay panoramic map panel (d_n = +0.054)
          {
            kind: 'glow',
            at: [0, 1.189, -0.026],
            rot: [32, 0, 0],
            size: [1.52, 0.72, 0.016],
            color: '$sky',
          },
          // Glowing cyan harbor waterline & lower bay shimmer bar (u = -0.19, -0.27; d_n = +0.066)
          {
            kind: 'glow',
            at: [0, 1.034, -0.137],
            rot: [32, 0, 0],
            size: [1.44, 0.09, 0.012],
            color: '$glow',
          },
          {
            kind: 'glow',
            at: [0, 0.966, -0.179],
            rot: [32, 0, 0],
            size: [1.3, 0.035, 0.01],
            color: 0x2692b8,
          },
          // Gold & cream Mallow Bay landmark tower silhouettes rising above the cyan bay (d_n = +0.072)
          // City Hall civic dome (viewer-left, +X)
          {
            kind: 'glow',
            at: [0.46, 1.181, -0.052],
            rot: [32, 0, 0],
            size: [0.24, 0.16, 0.016],
            color: 0xf5d061,
          },
          {
            kind: 'glow',
            at: [0.46, 1.266, 0.001],
            rot: [32, 0, 0],
            size: [0.14, 0.09, 0.016],
            color: CREAM,
          },
          // Clocktower spire (center-left)
          {
            kind: 'glow',
            at: [0.14, 1.215, -0.03],
            rot: [32, 0, 0],
            size: [0.1, 0.28, 0.016],
            color: CREAM,
          },
          {
            kind: 'glow',
            at: [0.14, 1.266, 0.001],
            rot: [32, 0, 0],
            size: [0.06, 0.06, 0.02],
            color: 0xffd43b,
          },
          // Freight Bridge truss span (center-right)
          {
            kind: 'glow',
            at: [-0.14, 1.139, -0.078],
            rot: [32, 0, 0],
            size: [0.34, 0.08, 0.016],
            color: 0xff9f43,
          },
          // Transit Depot Art-Deco tower + teal beacon spire (viewer-right, -X)
          {
            kind: 'glow',
            at: [-0.48, 1.215, -0.03],
            rot: [32, 0, 0],
            size: [0.16, 0.28, 0.016],
            color: 0xf5d061,
          },
          {
            kind: 'glow',
            at: [-0.48, 1.334, 0.044],
            rot: [32, 0, 0],
            size: [0.06, 0.1, 0.016],
            color: 0x5ff2e0,
          },
          // Crisp readable MALLOW BAY SKYLINE header sign facing viewer (-Z) right-side-up (u = +0.27, d_n = +0.076)
          {
            kind: 'sign',
            at: [0, 1.429, 0.099],
            rot: [32, 180, 0],
            size: [1.46, 0.17],
            text: '$signText',
            color: CREAM,
            color2: 0x162244,
          },
          // Brass top reading-lamp visor hood casting soft glow onto map
          {
            kind: 'box',
            at: [0, 1.54, 0.22],
            size: [0.64, 0.06, 0.16],
            color: '$brass',
            outline: 'box',
          },
          { kind: 'glow', at: [0, 1.5, 0.18], size: [0.52, 0.03, 0.08], color: 0xffe8a3 },
          { kind: 'halo', at: [0, 1.34, -0.34], size: 1.7, color: '$glow', nightK: 0.78 },
        ],
      },
    },
    parts: [
      {
        kind: 'box',
        at: [0, 0.04, 0],
        size: [1.62, 0.08, 0.88],
        color: '$stone',
        outline: 'box',
      },
    ],
  },

  // =========================================================================
  // 5. Garage Shoring & Collapse Kit ('pillar' | 'rock' | 'crate' | 'barrier', faceOpen, tileStep 2.0)
  // Skins: 'shoring_jack' (FULL 4.2m ceiling contact!), 'fallen_slab', 'clearance_gantry'
  // Keep <= 450 tris per 2m tile so pillar/rock (tileCount = 3) stays <= 1350 tris!
  // =========================================================================
  {
    id: 'garage_shoring_kit',
    types: ['pillar', 'rock', 'crate', 'barrier'],
    faceOpen: true,
    tileStep: 2.0,
    tallDetail: true,
    slots: {
      base: 0x3b3d4f,
      steel: 0xd9383a,
      hazard: 0xf2c14e,
      concrete: 0x7c7b8e,
      rebar: 0x7a4232,
      carHood: 0x3a7ca5,
      signText: 'MAX 2.1M',
    },
    skins: {
      shoring_jack: {
        slots: { base: 0x323445, steel: 0xd9383a, hazard: 0xf2c14e, signText: 'SHORING' },
        attach: [
          // Grounded heavy bolted steel base footplates under all 4 truss legs
          {
            kind: 'box',
            at: [0.56, 0.08, 0.44],
            size: [0.26, 0.08, 0.26],
            color: '$base',
            outline: 'none',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.56, 0.08, -0.44],
            size: [0.26, 0.08, 0.26],
            color: '$base',
            outline: 'none',
            mirrorX: true,
          },
          // 4 Heavy corner steel truss legs rising straight into the top ceiling bearing header (y = 0.08..4.08 m!)
          {
            kind: 'box',
            at: [0.56, 2.08, 0.44],
            size: [0.12, 4.0, 0.12],
            color: '$steel',
            outline: 'none',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.56, 2.08, -0.44],
            size: [0.12, 4.0, 0.12],
            color: '$steel',
            outline: 'none',
            mirrorX: true,
          },
          // Mid & upper horizontal ledger collars + yellow cross-braces (explicit left/right bars!)
          { kind: 'box', at: [0, 1.4, 0], size: [1.26, 0.09, 1.0], color: '$hazard' },
          { kind: 'box', at: [0, 2.8, 0], size: [1.26, 0.09, 1.0], color: '$hazard' },
          {
            kind: 'bar',
            from: [-0.56, 0.18, -0.44],
            to: [0.56, 1.38, -0.44],
            r: 0.035,
            color: '$hazard',
          },
          {
            kind: 'bar',
            from: [0.56, 0.18, -0.44],
            to: [-0.56, 1.38, -0.44],
            r: 0.035,
            color: '$hazard',
          },
          {
            kind: 'bar',
            from: [-0.56, 1.44, -0.44],
            to: [0.56, 2.76, -0.44],
            r: 0.035,
            color: '$hazard',
          },
          {
            kind: 'bar',
            from: [0.56, 1.44, -0.44],
            to: [-0.56, 2.76, -0.44],
            r: 0.035,
            color: '$hazard',
          },
          {
            kind: 'bar',
            from: [-0.56, 2.84, 0.44],
            to: [0.56, 3.96, 0.44],
            r: 0.035,
            color: '$hazard',
          },
          {
            kind: 'bar',
            from: [0.56, 2.84, 0.44],
            to: [-0.56, 3.96, 0.44],
            r: 0.035,
            color: '$hazard',
          },
          // Heavy hydraulic screw-jack columns & high-contrast steel ceiling I-beam bearing header embedded cleanly flush at y = 4.20 m!
          {
            kind: 'cyl',
            at: [0.46, 3.98, 0],
            size: [0.11, 0.36],
            color: STEEL,
            outline: 'none',
            mirrorX: true,
          },
          { kind: 'box', at: [0, 3.96, 0], size: [1.56, 0.14, 1.18], color: '$hazard' },
          {
            kind: 'box',
            at: [0, 4.11, 0],
            size: [1.94, 0.18, 1.42],
            color: 0x8f96ae,
            outline: 'box',
          },
          { kind: 'blink', at: [0.64, 1.54, -0.48], size: 0.16, color: 0xffb703 },
        ],
      },
      fallen_slab: {
        slots: {
          base: 0x454556,
          concrete: 0x7c7b8e,
          rebar: 0x7a4232,
          carHood: 0x3a7ca5,
          hazard: 0xf2c14e,
        },
        attach: [
          // Crushed car hood & chrome bumper pinned under fractured garage ceiling slab
          {
            kind: 'box',
            at: [-0.38, 0.28, -0.26],
            rot: [0, 16, -9],
            size: [0.94, 0.36, 0.82],
            color: '$carHood',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [-0.44, 0.17, -0.66],
            rot: [0, 16, 0],
            size: [0.96, 0.14, 0.12],
            color: STEEL,
          },
          // Hero fallen broken reinforced-concrete slab at dramatic diagonal tilt + snapped beam stub
          {
            kind: 'box',
            at: [0.08, 0.64, 0.04],
            rot: [18, -11, -15],
            size: [1.66, 0.34, 1.2],
            color: '$concrete',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.5, 0.32, 0.3],
            rot: [6, 28, -10],
            size: [0.64, 0.44, 0.56],
            color: '$concrete',
            tone: 0.84,
            outline: 'box',
          },
          {
            kind: 'box',
            at: [-0.52, 0.24, 0.36],
            rot: [12, -24, 16],
            size: [0.58, 0.36, 0.48],
            color: '$concrete',
            tone: 0.92,
          },
          {
            kind: 'box',
            at: [0.22, 0.22, -0.34],
            rot: [-10, 34, 14],
            size: [0.46, 0.28, 0.38],
            color: '$concrete',
            tone: 0.8,
          },
          // Jagged protruding bent steel rebar rods at varied asymmetric angles anchored into slab
          {
            kind: 'bar',
            from: [0.34, 0.74, -0.18],
            to: [0.86, 1.24, -0.46],
            r: 0.024,
            color: '$rebar',
          },
          {
            kind: 'bar',
            from: [0.08, 0.8, -0.22],
            to: [0.54, 1.38, -0.52],
            r: 0.022,
            color: '$rebar',
          },
          {
            kind: 'bar',
            from: [-0.22, 0.68, 0.16],
            to: [-0.74, 1.12, 0.48],
            r: 0.024,
            color: '$rebar',
          },
          {
            kind: 'bar',
            from: [0.42, 0.48, 0.32],
            to: [0.82, 0.94, 0.56],
            r: 0.022,
            color: '$rebar',
          },
          {
            kind: 'box',
            at: [0.22, 0.84, -0.1],
            rot: [18, -11, -15],
            size: [0.82, 0.04, 0.12],
            color: '$hazard',
          },
        ],
      },
      clearance_gantry: {
        slots: { base: 0x35374a, steel: 0xffd43b, hazard: IRON, signText: 'MAX 2.1M' },
        attach: [
          // Twin grounded yellow/black striped steel gantry uprights (x = ±0.84, height 3.36 m)
          {
            kind: 'box',
            at: [0.84, 1.72, 0],
            size: [0.14, 3.28, 0.16],
            color: '$steel',
            outline: 'box',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.84, 0.58, 0],
            size: [0.16, 0.24, 0.18],
            color: '$hazard',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.84, 1.18, 0],
            size: [0.16, 0.24, 0.18],
            color: '$hazard',
            mirrorX: true,
          },
          // Overhead box-girder top crossbeam + hanging steel chains down to clearance sign bar
          {
            kind: 'box',
            at: [0, 3.32, 0],
            size: [1.86, 0.18, 0.22],
            color: '$base',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.58, 3.0, 0],
            size: [0.05, 0.52, 0.05],
            color: STEEL,
            mirrorX: true,
          },
          // Suspended high-contrast striped MAX 2.1M clearance bar with proud double-sided signs (-Z & +Z)
          {
            kind: 'box',
            at: [0, 2.66, 0],
            size: [1.62, 0.32, 0.12],
            color: '$steel',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.76, 2.66, 0],
            size: [0.1, 0.33, 0.13],
            color: '$hazard',
            mirrorX: true,
          },
          {
            kind: 'sign',
            at: [0, 2.66, -0.085],
            rot: [0, 180, 0],
            size: [1.38, 0.25],
            text: '$signText',
            color: 0x161422,
            color2: '$steel',
          },
          {
            kind: 'sign',
            at: [0, 2.66, 0.085],
            size: [1.38, 0.25],
            text: '$signText',
            color: 0x161422,
            color2: '$steel',
          },
        ],
      },
    },
    parts: [
      {
        kind: 'box',
        at: [0, 0.04, 0],
        size: [1.74, 0.08, 1.38],
        color: '$base',
        outline: 'none',
      },
    ],
  },

  // =========================================================================
  // 6. Noodle Bar Kit ('counter' | 'bench' | 'beacon' | 'desk', faceOpen, tileStep 2.0)
  // Skins: 'ramen_counter', 'bar_stools', 'chochin_stand'
  // =========================================================================
  {
    id: 'noodle_bar_kit',
    types: ['counter', 'bench', 'beacon', 'desk'],
    faceOpen: true,
    tileStep: 2.0,
    tallDetail: true,
    slots: {
      floor: 0x3b2d28,
      cedar: CEDAR,
      darkWood: 0x3b2620,
      crimson: 0xb82534,
      cream: CREAM,
      glow: 0xffd275,
      signText: 'RAMEN',
    },
    skins: {
      ramen_counter: {
        slots: {
          floor: 0x3b2d28,
          cedar: CEDAR,
          darkWood: 0x3b2620,
          crimson: 0xb82534,
          cream: CREAM,
          glow: 0xffd275,
          signText: 'RAMEN',
        },
        attach: [
          // Warm slatted cedar counter body + overhanging polished cedar dining slab
          {
            kind: 'box',
            at: [0, 0.49, 0.04],
            size: [1.8, 0.9, 0.72],
            color: '$cedar',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.52, 0.49, -0.33],
            size: [0.06, 0.82, 0.03],
            color: '$darkWood',
            mirrorX: true,
          },
          { kind: 'box', at: [0, 0.49, -0.33], size: [0.06, 0.82, 0.03], color: '$darkWood' },
          {
            kind: 'box',
            at: [0, 0.98, -0.02],
            size: [1.88, 0.09, 0.86],
            color: 0xd9a870,
            outline: 'box',
          },
          // Steaming broth stockpot + stacked ceramic ramen bowls on counter
          {
            kind: 'cyl',
            at: [-0.46, 1.16, 0.08],
            size: [0.18, 0.28],
            color: STEEL,
            outline: 'none',
          },
          { kind: 'glow', at: [-0.46, 1.31, 0.08], size: [0.24, 0.02, 0.24], color: 0xffbe55 },
          { kind: 'box', at: [0.24, 1.08, -0.14], size: [0.2, 0.12, 0.2], color: '$crimson' },
          { kind: 'box', at: [0.54, 1.08, -0.14], size: [0.2, 0.12, 0.2], color: '$cream' },
          // Twin rear cedar canopy uprights + sloped wood eave + hanging split noren fabric curtains!
          {
            kind: 'box',
            at: [0.84, 1.72, 0.3],
            size: [0.09, 1.44, 0.09],
            color: '$darkWood',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0, 2.46, 0.02],
            rot: [-12, 0, 0],
            size: [1.92, 0.09, 0.98],
            color: '$darkWood',
            outline: 'box',
          },
          { kind: 'box', at: [-0.56, 2.1, -0.4], size: [0.46, 0.44, 0.03], color: '$crimson' },
          { kind: 'box', at: [0, 2.1, -0.4], size: [0.46, 0.44, 0.03], color: '$cream' },
          { kind: 'box', at: [0.56, 2.1, -0.4], size: [0.46, 0.44, 0.03], color: '$crimson' },
          // Menu wood plaques along back rail + generously padded canopy fascia RAMEN sign + warm under-eave glow
          { kind: 'box', at: [0, 1.66, 0.32], size: [1.54, 0.34, 0.05], color: 0xd9b37c },
          { kind: 'box', at: [0, 2.52, -0.47], size: [1.56, 0.24, 0.06], color: '$darkWood' },
          {
            kind: 'sign',
            at: [0, 2.52, -0.515],
            rot: [0, 180, 0],
            size: [1.32, 0.18],
            text: '$signText',
            color: '$cream',
            color2: '$crimson',
          },
          { kind: 'glow', at: [0, 2.34, -0.26], size: [1.46, 0.06, 0.06], color: '$glow' },
          { kind: 'halo', at: [0, 2.18, -0.52], size: 1.8, color: '$glow', nightK: 0.78 },
          { kind: 'fog', at: [-0.46, 1.4, 0.08], size: 0.42 },
        ],
      },
      bar_stools: {
        slots: { floor: 0x3b2d28, cedar: CEDAR, darkWood: IRON, crimson: 0xb82534 },
        attach: [
          // 3 Grounded round wooden noodle-bar stools with iron legs & footrest rings
          { kind: 'box', at: [-0.62, 0.34, 0], size: [0.08, 0.62, 0.08], color: '$darkWood' },
          { kind: 'box', at: [-0.62, 0.24, 0], size: [0.34, 0.04, 0.34], color: '$darkWood' },
          {
            kind: 'cyl',
            at: [-0.62, 0.68, 0],
            size: [0.21, 0.08],
            color: '$cedar',
            outline: 'none',
          },
          { kind: 'box', at: [0, 0.34, 0], size: [0.08, 0.62, 0.08], color: '$darkWood' },
          { kind: 'box', at: [0, 0.24, 0], size: [0.34, 0.04, 0.34], color: '$darkWood' },
          { kind: 'cyl', at: [0, 0.68, 0], size: [0.21, 0.08], color: '$crimson', outline: 'none' },
          { kind: 'box', at: [0.62, 0.34, 0], size: [0.08, 0.62, 0.08], color: '$darkWood' },
          { kind: 'box', at: [0.62, 0.24, 0], size: [0.34, 0.04, 0.34], color: '$darkWood' },
          {
            kind: 'cyl',
            at: [0.62, 0.68, 0],
            size: [0.21, 0.08],
            color: '$cedar',
            outline: 'none',
          },
        ],
      },
      chochin_stand: {
        slots: {
          floor: 0x3b2d28,
          darkWood: 0x2c2026,
          crimson: 0xc92a3e,
          cream: CREAM,
          glow: 0xffc864,
          signText: 'RAMEN',
        },
        attach: [
          // Traditional timber lantern frame + pitched shingle roof cap + 2 glowing chochin lanterns
          {
            kind: 'box',
            at: [0.62, 1.32, 0],
            size: [0.1, 2.54, 0.1],
            color: '$darkWood',
            outline: 'box',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0, 2.6, 0],
            size: [1.62, 0.24, 0.44],
            color: '$darkWood',
            outline: 'box',
          },
          {
            kind: 'prism',
            at: [0, 2.84, 0],
            rot: [0, 90, 0],
            size: [0.56, 0.24, 1.7],
            color: 0x363247,
            outline: 'box',
          },
          // Left crimson chochin & right warm cream chochin suspended cleanly from crossbar
          {
            kind: 'box',
            at: [0.3, 2.42, 0],
            size: [0.14, 0.14, 0.14],
            color: '$darkWood',
            mirrorX: true,
          },
          { kind: 'glow', at: [-0.3, 2.14, 0], size: [0.28, 0.46, 0.28], color: 0xff6b5a },
          { kind: 'glow', at: [0.3, 2.14, 0], size: [0.28, 0.46, 0.28], color: '$glow' },
          {
            kind: 'box',
            at: [0.3, 1.86, 0],
            size: [0.16, 0.08, 0.16],
            color: '$darkWood',
            mirrorX: true,
          },
          // Paired straw-wrapped sake barrels (komodaru) tucked at base
          {
            kind: 'cyl',
            at: [-0.34, 0.34, 0.04],
            size: [0.24, 0.6],
            color: 0xd9c296,
            outline: 'none',
          },
          { kind: 'cyl', at: [-0.34, 0.34, 0.04], size: [0.25, 0.16], color: '$crimson' },
          {
            kind: 'cyl',
            at: [0.34, 0.34, 0.04],
            size: [0.24, 0.6],
            color: 0xd9c296,
            outline: 'none',
          },
          { kind: 'cyl', at: [0.34, 0.34, 0.04], size: [0.25, 0.16], color: 0x2f5e5c },
          // Generously padded double-sided RAMEN signs inset comfortably inside the 1.62 x 0.24 beam!
          {
            kind: 'sign',
            at: [0, 2.6, -0.24],
            rot: [0, 180, 0],
            size: [1.36, 0.18],
            text: '$signText',
            color: '$cream',
            color2: '$crimson',
          },
          {
            kind: 'sign',
            at: [0, 2.6, 0.24],
            size: [1.36, 0.18],
            text: '$signText',
            color: '$cream',
            color2: '$crimson',
          },
          { kind: 'halo', at: [0, 2.16, -0.36], size: 2.1, color: '$glow', nightK: 0.85 },
        ],
      },
    },
    parts: [
      {
        kind: 'box',
        at: [0, 0.025, 0],
        size: [1.82, 0.05, 0.92],
        color: '$floor',
        outline: 'none',
      },
    ],
  },

  // =========================================================================
  // 7. Full Festival Stage Kit ('counter' | 'desk' | 'beacon' | 'barrier', faceOpen, tileStep 2.0)
  // Skins: 'stage_riser', 'speaker_stack', 'stage_truss'
  // =========================================================================
  {
    id: 'festival_stage_full_kit',
    types: ['counter', 'desk', 'beacon', 'barrier'],
    faceOpen: true,
    tileStep: 2.0,
    tallDetail: true,
    slots: {
      deck: 0x3b2254,
      trim: IRON,
      gold: GOLD,
      fabric: 0x6a2a86,
      steel: STEEL,
      glow: 0xc9a8ff,
      warm: 0xffe49e,
      signText: 'SWEET DREAMS NIGHT',
    },
    skins: {
      stage_riser: {
        slots: {
          deck: 0x4e2666,
          trim: IRON,
          gold: GOLD,
          fabric: 0x7b3aa3,
          warm: 0xffe49e,
          signText: 'MAYOR',
        },
        attach: [
          // Raised dark-trimmed festival stage platform + 2 approach steps on front (-Z)
          {
            kind: 'box',
            at: [0, 0.26, 0.1],
            size: [1.96, 0.44, 1.18],
            color: '$trim',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0, 0.51, 0.1],
            size: [1.98, 0.07, 1.22],
            color: '$deck',
            outline: 'box',
          },
          { kind: 'box', at: [0, 0.51, -0.52], size: [1.96, 0.06, 0.04], color: '$gold' },
          { kind: 'box', at: [0, 0.14, -0.6], size: [1.26, 0.2, 0.28], color: '$trim' },
          { kind: 'box', at: [0, 0.34, -0.52], size: [1.26, 0.18, 0.22], color: '$deck' },
          // Speech podium + twin microphones + gold municipal crest + glowing stage edge footlights
          {
            kind: 'box',
            at: [0, 1.0, 0.14],
            size: [0.84, 0.92, 0.54],
            color: WALNUT,
            outline: 'box',
          },
          { kind: 'box', at: [0, 1.0, -0.14], size: [0.72, 0.82, 0.04], color: '$fabric' },
          { kind: 'box', at: [0, 1.16, -0.17], size: [0.32, 0.22, 0.02], color: '$gold' },
          {
            kind: 'box',
            at: [0, 1.5, 0.12],
            rot: [12, 0, 0],
            size: [0.96, 0.08, 0.64],
            color: WALNUT,
            outline: 'box',
          },
          {
            kind: 'bar',
            from: [-0.18, 1.52, -0.02],
            to: [-0.1, 1.76, 0.14],
            r: 0.018,
            color: IRON,
          },
          { kind: 'bar', from: [0.18, 1.52, -0.02], to: [0.1, 1.76, 0.14], r: 0.018, color: IRON },
          {
            kind: 'glow',
            at: [0.68, 0.58, -0.44],
            size: [0.22, 0.06, 0.12],
            color: '$warm',
            mirrorX: true,
          },
          {
            kind: 'sign',
            at: [0, 0.36, -0.53],
            rot: [0, 180, 0],
            size: [0.82, 0.22],
            text: '$signText',
            color: '$gold',
            color2: '$deck',
          },
          { kind: 'halo', at: [0, 1.15, -0.56], size: 2.0, color: '$warm', nightK: 0.78 },
        ],
      },
      speaker_stack: {
        slots: { deck: 0x262436, trim: IRON, gold: GOLD, fabric: 0x6a2a86, glow: 0x63e6be },
        attach: [
          // Twin matte-black concert PA subwoofers + angled line-array tweeter horns
          {
            kind: 'box',
            at: [-0.46, 0.54, 0.04],
            size: [0.82, 0.96, 0.78],
            color: '$deck',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.46, 0.54, 0.04],
            size: [0.82, 0.96, 0.78],
            color: '$deck',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.46, 0.54, -0.37],
            size: [0.68, 0.78, 0.03],
            color: 0x3b3d54,
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0, 1.38, 0.08],
            size: [1.62, 0.72, 0.68],
            color: '$deck',
            outline: 'box',
          },
          { kind: 'box', at: [0, 1.38, -0.28], size: [1.44, 0.52, 0.04], color: 0x3b3d54 },
          { kind: 'box', at: [0, 1.78, 0.06], size: [1.46, 0.14, 0.62], color: '$fabric' },
          { kind: 'box', at: [0, 1.04, -0.36], size: [1.66, 0.08, 0.04], color: '$gold' },
          { kind: 'glow', at: [0.64, 1.66, -0.28], size: [0.08, 0.08, 0.02], color: '$glow' },
        ],
      },
      stage_truss: {
        slots: {
          deck: 0x2c283d,
          steel: STEEL,
          fabric: 0x6a2a86,
          gold: GOLD,
          glow: 0xc9a8ff,
          warm: 0xffe49e,
          signText: 'SWEET DREAMS NIGHT',
        },
        attach: [
          // Twin vertical steel concert lighting truss towers + diagonal cross-braces
          {
            kind: 'box',
            at: [0.8, 1.98, 0.12],
            size: [0.1, 3.84, 0.1],
            color: '$steel',
            outline: 'none',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.8, 1.98, -0.12],
            size: [0.1, 3.84, 0.1],
            color: '$steel',
            outline: 'none',
            mirrorX: true,
          },
          {
            kind: 'bar',
            from: [-0.8, 0.3, -0.12],
            to: [-0.8, 1.6, 0.12],
            r: 0.025,
            color: '$steel',
          },
          { kind: 'bar', from: [0.8, 0.3, -0.12], to: [0.8, 1.6, 0.12], r: 0.025, color: '$steel' },
          {
            kind: 'bar',
            from: [-0.8, 1.6, 0.12],
            to: [-0.8, 3.1, -0.12],
            r: 0.025,
            color: '$steel',
          },
          { kind: 'bar', from: [0.8, 1.6, 0.12], to: [0.8, 3.1, -0.12], r: 0.025, color: '$steel' },
          // Overhead horizontal lighting truss bridge at y = 3.74 m
          {
            kind: 'box',
            at: [0, 3.74, 0],
            size: [1.86, 0.26, 0.34],
            color: '$steel',
            outline: 'box',
          },
          // 3 Glowing concert spotlights mounted along overhead truss
          {
            kind: 'box',
            at: [0.54, 3.52, -0.12],
            size: [0.18, 0.18, 0.2],
            color: IRON,
            mirrorX: true,
          },
          {
            kind: 'glow',
            at: [0.54, 3.48, -0.23],
            size: [0.14, 0.12, 0.03],
            color: '$glow',
            mirrorX: true,
          },
          { kind: 'box', at: [0, 3.52, -0.12], size: [0.2, 0.18, 0.2], color: IRON },
          { kind: 'glow', at: [0, 3.48, -0.23], size: [0.16, 0.12, 0.03], color: '$warm' },
          // Double-sided SWEET DREAMS NIGHT festival banner hung neatly under truss
          {
            kind: 'box',
            at: [0, 3.18, 0.04],
            size: [1.46, 0.44, 0.06],
            color: '$fabric',
            outline: 'box',
          },
          { kind: 'box', at: [0, 3.42, 0.04], size: [1.5, 0.06, 0.08], color: '$gold' },
          {
            kind: 'sign',
            at: [0, 3.18, 0.0],
            rot: [0, 180, 0],
            size: [1.38, 0.3],
            text: '$signText',
            color: CREAM,
            color2: '$fabric',
          },
          {
            kind: 'sign',
            at: [0, 3.18, 0.08],
            size: [1.38, 0.3],
            text: '$signText',
            color: CREAM,
            color2: '$fabric',
          },
          { kind: 'halo', at: [0, 3.35, -0.38], size: 2.3, color: '$glow', nightK: 0.85 },
        ],
      },
    },
    parts: [
      {
        kind: 'box',
        at: [0, 0.04, 0],
        size: [1.86, 0.08, 1.38],
        color: '$deck',
        outline: 'none',
      },
    ],
  },

  // =========================================================================
  // 8. Library Furniture Kit ('shelf' | 'counter' | 'desk' | 'bench', faceOpen, tileStep 2.0)
  // Skins: 'double_stack', 'circulation_desk', 'book_cart', 'reading_armchair'
  // =========================================================================
  {
    id: 'library_furniture_kit',
    types: ['shelf', 'counter', 'desk', 'bench'],
    faceOpen: true,
    tileStep: 2.0,
    tallDetail: true,
    slots: {
      wood: WALNUT,
      trim: 0x3b261d,
      brass: 0xd4a441,
      leather: 0x7b2b34,
      rug: 0x5c2636,
      steel: STEEL,
      glow: 0xffe8a3,
      signText: 'CHECK OUT',
    },
    skins: {
      double_stack: {
        slots: { wood: WALNUT, trim: 0x3b261d, brass: 0xd4a441 },
        attach: [
          // Double-sided walnut municipal library bookcase (height 2.24 m)
          {
            kind: 'box',
            at: [0.85, 1.12, 0],
            size: [0.1, 2.12, 0.88],
            color: '$wood',
            outline: 'box',
            mirrorX: true,
          },
          { kind: 'box', at: [0, 1.12, 0], size: [1.66, 2.08, 0.08], color: '$trim' },
          {
            kind: 'box',
            at: [0, 2.2, 0],
            size: [1.86, 0.12, 0.94],
            color: '$wood',
            outline: 'box',
          },
          // 4 horizontal walnut shelves
          { kind: 'box', at: [0, 0.24, 0], size: [1.66, 0.05, 0.84], color: '$wood' },
          { kind: 'box', at: [0, 0.78, 0], size: [1.66, 0.05, 0.84], color: '$wood' },
          { kind: 'box', at: [0, 1.32, 0], size: [1.66, 0.05, 0.84], color: '$wood' },
          { kind: 'box', at: [0, 1.84, 0], size: [1.66, 0.05, 0.84], color: '$wood' },
          // Colorful packed hardbound book rows on BOTH front (-Z) & back (+Z) faces!
          { kind: 'box', at: [-0.46, 0.46, -0.22], size: [0.58, 0.36, 0.3], color: 0xb5524f },
          { kind: 'box', at: [0.16, 0.44, -0.22], size: [0.52, 0.32, 0.3], color: 0x3f7cc4 },
          { kind: 'box', at: [0.6, 0.48, -0.22], size: [0.32, 0.38, 0.3], color: 0x4fa36a },
          { kind: 'box', at: [-0.38, 1.02, -0.22], size: [0.7, 0.38, 0.3], color: 0xc9963b },
          { kind: 'box', at: [0.34, 1.0, -0.22], size: [0.66, 0.34, 0.3], color: 0x7b4a9c },
          { kind: 'box', at: [-0.42, 1.54, -0.22], size: [0.62, 0.34, 0.3], color: 0x2f7d6e },
          { kind: 'box', at: [0.28, 1.56, -0.22], size: [0.68, 0.38, 0.3], color: 0xb5524f },
          { kind: 'box', at: [-0.4, 0.46, 0.22], size: [0.68, 0.36, 0.3], color: 0x3f7cc4 },
          { kind: 'box', at: [0.34, 0.46, 0.22], size: [0.68, 0.36, 0.3], color: 0xc9963b },
          { kind: 'box', at: [-0.36, 1.02, 0.22], size: [0.72, 0.36, 0.3], color: 0x4fa36a },
          { kind: 'box', at: [0.38, 1.02, 0.22], size: [0.62, 0.36, 0.3], color: 0xb5524f },
          { kind: 'box', at: [0, 1.54, 0.22], size: [1.38, 0.34, 0.3], color: 0x5c6f9c },
          // Brass aisle index plates on end panels
          {
            kind: 'box',
            at: [0.91, 1.56, 0],
            size: [0.02, 0.22, 0.34],
            color: '$brass',
            mirrorX: true,
          },
        ],
      },
      circulation_desk: {
        slots: {
          wood: WALNUT,
          trim: 0x3b261d,
          brass: 0xd4a441,
          glow: 0xffe8a3,
          signText: 'CHECK OUT',
        },
        attach: [
          // Paneled mahogany librarian desk with coffered wainscot & raised transaction ledge
          {
            kind: 'box',
            at: [0, 0.5, 0.04],
            size: [1.8, 0.9, 0.82],
            color: '$wood',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.46, 0.5, -0.38],
            size: [0.66, 0.64, 0.04],
            color: '$trim',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0, 0.98, 0.02],
            size: [1.86, 0.08, 0.9],
            color: '$wood',
            lift: 0.08,
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0, 1.12, -0.28],
            size: [1.72, 0.2, 0.28],
            color: '$wood',
            outline: 'box',
          },
          // Classic emerald-shaded brass banker's lamp + returned book stacks
          {
            ref: 'kit_banker_lamp',
            at: [-0.46, 1.02, 0.1],
            slots: { brass: '$brass', shade: 0x2a8f63, glow: '$glow' },
          },
          { kind: 'box', at: [0.42, 1.1, 0.08], size: [0.32, 0.14, 0.24], color: 0xb5524f },
          {
            kind: 'box',
            at: [0.44, 1.21, 0.08],
            rot: [0, 14, 0],
            size: [0.28, 0.1, 0.22],
            color: 0x3f7cc4,
          },
          {
            kind: 'sign',
            at: [0, 1.12, -0.43],
            rot: [0, 180, 0],
            size: [1.02, 0.16],
            text: '$signText',
            color: '$brass',
            color2: '$trim',
          },
          { kind: 'halo', at: [-0.46, 1.32, 0.02], size: 1.5, color: '$glow', nightK: 0.72 },
        ],
      },
      book_cart: {
        slots: { wood: WALNUT, steel: STEEL, trim: IRON },
        attach: [
          // Rolling steel library book trolley on 4 casters with 2 sloped book trays
          {
            kind: 'box',
            at: [0.64, 0.09, 0.26],
            size: [0.09, 0.12, 0.09],
            color: '$trim',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.64, 0.09, -0.26],
            size: [0.09, 0.12, 0.09],
            color: '$trim',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.74, 0.62, 0],
            size: [0.07, 1.0, 0.64],
            color: '$steel',
            outline: 'box',
            mirrorX: true,
          },
          { kind: 'box', at: [0, 0.24, 0], size: [1.44, 0.06, 0.58], color: '$steel' },
          { kind: 'box', at: [0, 0.68, 0], size: [1.44, 0.06, 0.58], color: '$steel' },
          { kind: 'box', at: [0, 0.44, 0], size: [1.42, 0.34, 0.05], color: '$steel' },
          { kind: 'box', at: [0, 0.88, 0], size: [1.42, 0.34, 0.05], color: '$steel' },
          // Colorful sorted books on both shelves
          { kind: 'box', at: [-0.36, 0.44, -0.14], size: [0.56, 0.32, 0.22], color: 0xb5524f },
          { kind: 'box', at: [0.3, 0.44, -0.14], size: [0.58, 0.3, 0.22], color: 0x4fa36a },
          { kind: 'box', at: [-0.3, 0.88, -0.14], size: [0.62, 0.32, 0.22], color: 0x3f7cc4 },
          { kind: 'box', at: [0.34, 0.88, -0.14], size: [0.52, 0.3, 0.22], color: 0xc9963b },
          { kind: 'box', at: [0, 0.44, 0.14], size: [1.18, 0.3, 0.22], color: 0x7b4a9c },
          { kind: 'box', at: [0, 0.88, 0.14], size: [1.14, 0.3, 0.22], color: 0xb5524f },
        ],
      },
      reading_armchair: {
        slots: { wood: WALNUT, leather: 0x7b2b34, brass: 0xd4a441, rug: 0x5c2636, glow: 0xffe8a3 },
        attach: [
          // Plush leather reading armchair (left) + walnut side table with reading lamp (right)
          {
            kind: 'box',
            at: [-0.34, 0.28, 0.02],
            size: [0.94, 0.44, 0.84],
            color: '$leather',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [-0.34, 0.48, -0.02],
            size: [0.76, 0.16, 0.72],
            color: '$leather',
            lift: 0.08,
            outline: 'box',
          },
          {
            kind: 'box',
            at: [-0.76, 0.56, 0.02],
            size: [0.16, 0.42, 0.84],
            color: '$leather',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.08, 0.56, 0.02],
            size: [0.16, 0.42, 0.84],
            color: '$leather',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [-0.34, 0.86, 0.32],
            size: [0.94, 0.64, 0.22],
            color: '$leather',
            tone: 0.92,
            outline: 'box',
          },
          // Walnut side table + open book + brass reading lamp
          { kind: 'box', at: [0.58, 0.34, 0.04], size: [0.12, 0.58, 0.12], color: '$wood' },
          {
            kind: 'box',
            at: [0.58, 0.66, 0.04],
            size: [0.54, 0.07, 0.54],
            color: '$wood',
            outline: 'box',
          },
          { kind: 'box', at: [0.48, 0.72, -0.08], size: [0.22, 0.04, 0.18], color: CREAM },
          {
            ref: 'kit_banker_lamp',
            at: [0.64, 0.7, 0.1],
            slots: { brass: '$brass', shade: 0x2a8f63, glow: '$glow' },
          },
          { kind: 'halo', at: [0.64, 1.0, 0.06], size: 1.4, color: '$glow', nightK: 0.7 },
        ],
      },
    },
    parts: [
      {
        kind: 'box',
        at: [0, 0.03, 0],
        size: [1.82, 0.06, 0.96],
        color: '$rug',
        outline: 'none',
      },
    ],
  },

  // =========================================================================
  // 9. Safehouse Refuge Kit ('desk' | 'counter' | 'shelf' | 'bench', faceOpen, tileStep 2.0)
  // Skins: 'supply_table', 'gun_rack', 'evac_whiteboard', 'folding_cot'
  // =========================================================================
  {
    id: 'safehouse_refuge_kit',
    types: ['desk', 'counter', 'shelf', 'bench'],
    faceOpen: true,
    tileStep: 2.0,
    tallDetail: true,
    slots: {
      base: 0x3b3d4a,
      wood: 0x8f6241,
      olive: GUARD,
      steel: STEEL,
      cream: CREAM,
      red: 0xd9383a,
      glow: 0xffe49e,
      signText: 'EVAC PLAN',
    },
    skins: {
      supply_table: {
        slots: { base: 0x3b3d4a, wood: 0x8f6241, olive: GUARD, red: 0xd9383a, glow: 0xffe49e },
        attach: [
          // Sturdy folding military/refuge supply table with X-braced legs
          {
            kind: 'box',
            at: [0.76, 0.4, 0.34],
            size: [0.07, 0.74, 0.07],
            color: IRON,
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.76, 0.4, -0.34],
            size: [0.07, 0.74, 0.07],
            color: IRON,
            mirrorX: true,
          },
          { kind: 'box', at: [0, 0.32, 0.34], size: [1.5, 0.06, 0.05], color: IRON },
          {
            kind: 'box',
            at: [0, 0.78, 0],
            size: [1.82, 0.08, 0.88],
            color: '$wood',
            outline: 'box',
          },
          // Olive steel ammo crates + white/red first-aid trauma case + warm glowing camp lantern!
          {
            kind: 'box',
            at: [-0.52, 0.96, 0.04],
            size: [0.54, 0.28, 0.36],
            color: '$olive',
            outline: 'box',
          },
          { kind: 'box', at: [-0.52, 1.0, -0.15], size: [0.36, 0.06, 0.02], color: GOLD },
          {
            kind: 'box',
            at: [0.04, 0.92, -0.08],
            size: [0.38, 0.2, 0.3],
            color: CREAM,
            outline: 'box',
          },
          { kind: 'box', at: [0.04, 1.03, -0.08], size: [0.18, 0.02, 0.06], color: '$red' },
          { kind: 'box', at: [0.04, 1.03, -0.08], size: [0.06, 0.02, 0.18], color: '$red' },
          // Glowing refuge battery camp lantern & duct tape roll
          { kind: 'box', at: [0.54, 0.88, 0.06], size: [0.18, 0.12, 0.18], color: '$red' },
          { kind: 'glow', at: [0.54, 1.04, 0.06], size: [0.14, 0.2, 0.14], color: '$glow' },
          { kind: 'box', at: [0.54, 1.18, 0.06], size: [0.2, 0.08, 0.2], color: IRON },
          { kind: 'box', at: [0.34, 0.86, -0.22], size: [0.14, 0.08, 0.14], color: STEEL },
          { kind: 'halo', at: [0.54, 1.12, -0.14], size: 1.8, color: '$glow', nightK: 0.82 },
        ],
      },
      gun_rack: {
        slots: { base: 0x35374a, wood: 0x7d5138, olive: GUARD, steel: STEEL, glow: 0xffe49e },
        attach: [
          // Lower refuge ammo chest base + upright timber/steel wall weapon rack
          {
            kind: 'box',
            at: [0, 0.32, 0.06],
            size: [1.74, 0.56, 0.68],
            color: '$olive',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.8, 1.28, 0.22],
            size: [0.1, 1.48, 0.34],
            color: '$wood',
            outline: 'box',
            mirrorX: true,
          },
          { kind: 'box', at: [0, 1.28, 0.36], size: [1.62, 1.44, 0.08], color: '$wood' },
          {
            kind: 'box',
            at: [0, 2.02, 0.2],
            size: [1.76, 0.1, 0.42],
            color: '$base',
            outline: 'box',
          },
          { kind: 'box', at: [0, 1.46, 0.2], size: [1.56, 0.08, 0.12], color: '$wood' },
          // 4 Matte-steel rifle & shotgun silhouettes racked neatly upright
          { kind: 'box', at: [-0.52, 1.14, 0.18], size: [0.09, 1.06, 0.14], color: IRON },
          { kind: 'box', at: [-0.52, 0.82, 0.16], size: [0.1, 0.36, 0.18], color: WALNUT },
          { kind: 'box', at: [-0.18, 1.16, 0.18], size: [0.08, 1.1, 0.13], color: IRON },
          { kind: 'box', at: [0.18, 1.12, 0.18], size: [0.09, 1.02, 0.14], color: IRON },
          { kind: 'box', at: [0.18, 0.8, 0.16], size: [0.1, 0.34, 0.18], color: WALNUT },
          { kind: 'box', at: [0.52, 1.16, 0.18], size: [0.09, 1.1, 0.14], color: IRON },
          // Warm under-hood inspection light strip
          { kind: 'glow', at: [0, 1.95, 0.06], size: [1.34, 0.05, 0.06], color: '$glow' },
          { kind: 'halo', at: [0, 1.72, -0.18], size: 1.6, color: '$glow', nightK: 0.72 },
        ],
      },
      evac_whiteboard: {
        slots: {
          base: 0x35374a,
          steel: STEEL,
          cream: 0xf4f8fc,
          red: 0xe8413c,
          glow: 0xffe8a3,
          signText: 'EVAC PLAN',
        },
        attach: [
          // Rolling steel A-frame easel + wide tactical Mallow Bay evac map whiteboard
          {
            kind: 'box',
            at: [0.76, 1.02, 0],
            size: [0.09, 1.94, 0.1],
            color: '$steel',
            outline: 'box',
            mirrorX: true,
          },
          { kind: 'box', at: [0, 0.76, -0.06], size: [1.62, 0.08, 0.16], color: '$steel' },
          {
            kind: 'box',
            at: [0, 1.4, 0],
            size: [1.56, 1.18, 0.08],
            color: '$base',
            outline: 'box',
          },
          { kind: 'box', at: [0, 1.4, -0.05], size: [1.44, 1.06, 0.03], color: '$cream' },
          // Colored route map graphics, danger zone X, and pinned sticky notes
          { kind: 'box', at: [0.38, 1.38, -0.075], size: [0.44, 0.72, 0.02], color: 0x74c0fc },
          { kind: 'box', at: [-0.22, 1.46, -0.075], size: [0.68, 0.1, 0.02], color: 0x4fa36a },
          { kind: 'box', at: [-0.36, 1.18, -0.075], size: [0.24, 0.24, 0.02], color: 0xfff3bf },
          { kind: 'box', at: [-0.04, 1.16, -0.075], size: [0.22, 0.2, 0.02], color: '$red' },
          // Clipped top reading lamp + EVAC PLAN header
          { kind: 'box', at: [0, 2.04, -0.1], size: [0.56, 0.08, 0.22], color: '$base' },
          { kind: 'glow', at: [0, 1.98, -0.14], size: [0.46, 0.05, 0.08], color: '$glow' },
          {
            kind: 'sign',
            at: [0, 1.82, -0.075],
            rot: [0, 180, 0],
            size: [1.14, 0.18],
            text: '$signText',
            color: CREAM,
            color2: '$red',
          },
          { kind: 'halo', at: [0, 1.72, -0.34], size: 1.5, color: '$glow', nightK: 0.7 },
        ],
      },
      folding_cot: {
        slots: { base: 0x3b3d4a, olive: 0x5f6b3f, cream: CREAM, wood: 0x8f6241, glow: 0xffe49e },
        attach: [
          // Folding aluminum camp cot legs + olive canvas mattress + cream pillow & blanket
          {
            kind: 'box',
            at: [0.76, 0.24, 0.3],
            size: [0.06, 0.42, 0.06],
            color: STEEL,
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.76, 0.24, -0.3],
            size: [0.06, 0.42, 0.06],
            color: STEEL,
            mirrorX: true,
          },
          { kind: 'box', at: [0, 0.24, 0], size: [0.06, 0.42, 0.64], color: STEEL },
          {
            kind: 'box',
            at: [0, 0.48, 0],
            size: [1.76, 0.12, 0.78],
            color: '$olive',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [-0.62, 0.59, 0],
            size: [0.36, 0.14, 0.58],
            color: '$cream',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.22, 0.57, 0],
            size: [1.14, 0.1, 0.74],
            color: 0x6b3a44,
            outline: 'box',
          },
          // Tucked refuge backpack underneath cot
          {
            kind: 'box',
            at: [-0.36, 0.22, -0.06],
            size: [0.42, 0.32, 0.38],
            color: '$wood',
            outline: 'box',
          },
        ],
      },
    },
    parts: [
      {
        kind: 'box',
        at: [0, 0.03, 0],
        size: [1.82, 0.06, 0.92],
        color: '$base',
        outline: 'none',
      },
    ],
  },

  // =========================================================================
  // 10. Iconic Octagonal Timber Harbor Gazebo ('beacon' | 'desk' | 'counter' | 'pillar', tallDetail)
  // Skin: 'pavilion' — solid underside rafters & cedar ceiling deck, 8 chamfered posts, cupola,
  // hanging warm lantern & curved interior benches!
  // =========================================================================
  {
    id: 'harbor_gazebo_kit',
    types: ['beacon', 'desk', 'counter', 'pillar'],
    faceOpen: true,
    fitWidth: true,
    tallDetail: true,
    slots: {
      stone: 0x6c7085,
      timber: 0x8f5b3a,
      ceiling: 0xb37b50,
      shingle: 0x2a5c63,
      trim: CREAM,
      brass: GOLD,
      glow: 0xffd97d,
    },
    skins: {
      pavilion: {
        slots: {
          stone: 0x6c7085,
          timber: 0x8f5b3a,
          ceiling: 0xb37b50,
          shingle: 0x2a5c63,
          trim: CREAM,
          brass: GOLD,
          glow: 0xffd97d,
        },
      },
    },
    parts: [
      // Grounded octagonal stepped perimeter stone plinth (rotated AABB = 2.01 x 2.01 m <= 2.12 m)
      { kind: 'box', at: [0, 0.11, 0], size: [1.84, 0.22, 1.0], color: '$stone', outline: 'box' },
      { kind: 'box', at: [0, 0.11, 0], rot: [0, 45, 0], size: [1.84, 0.22, 1.0], color: '$stone' },
      { kind: 'box', at: [0, 0.11, 0], rot: [0, 90, 0], size: [1.84, 0.22, 1.0], color: '$stone' },
      { kind: 'box', at: [0, 0.11, 0], rot: [0, 135, 0], size: [1.84, 0.22, 1.0], color: '$stone' },
      // 8 Grounded chamfered octagonal perimeter timber posts (r = 0.84 m, y = 0.22..2.66 m)
      {
        kind: 'box',
        at: [0.84, 1.44, 0.34],
        size: [0.1, 2.44, 0.1],
        color: '$timber',
        outline: 'box',
        mirrorX: true,
      },
      {
        kind: 'box',
        at: [0.84, 1.44, -0.34],
        size: [0.1, 2.44, 0.1],
        color: '$timber',
        outline: 'box',
        mirrorX: true,
      },
      {
        kind: 'box',
        at: [0.34, 1.44, 0.84],
        size: [0.1, 2.44, 0.1],
        color: '$timber',
        outline: 'box',
        mirrorX: true,
      },
      {
        kind: 'box',
        at: [0.34, 1.44, -0.84],
        size: [0.1, 2.44, 0.1],
        color: '$timber',
        outline: 'box',
        mirrorX: true,
      },
      // Curved octagonal perimeter timber railings & interior benches (open welcoming entrance on -Z!)
      {
        kind: 'box',
        at: [0, 0.48, 0.78],
        size: [0.88, 0.08, 0.34],
        color: '$ceiling',
        outline: 'box',
      },
      { kind: 'box', at: [0, 0.84, 0.88], size: [0.78, 0.1, 0.08], color: '$trim' },
      {
        kind: 'box',
        at: [0.78, 0.48, 0],
        size: [0.34, 0.08, 0.88],
        color: '$ceiling',
        outline: 'box',
        mirrorX: true,
      },
      {
        kind: 'box',
        at: [0.88, 0.84, 0],
        size: [0.08, 0.1, 0.78],
        color: '$trim',
        mirrorX: true,
      },
      {
        kind: 'box',
        at: [0.58, 0.84, 0.58],
        rot: [0, 45, 0],
        size: [0.76, 0.1, 0.08],
        color: '$trim',
        mirrorX: true,
      },
      // SOLID VISIBLE UNDERSIDE CEILING DECK (thick crossed cedar soffit slabs at y = 2.66 m!)
      {
        kind: 'box',
        at: [0, 2.66, 0],
        size: [1.84, 0.1, 1.0],
        color: '$ceiling',
        outline: 'box',
      },
      {
        kind: 'box',
        at: [0, 2.66, 0],
        rot: [0, 45, 0],
        size: [1.84, 0.1, 1.0],
        color: '$ceiling',
      },
      {
        kind: 'box',
        at: [0, 2.66, 0],
        rot: [0, 90, 0],
        size: [1.84, 0.1, 1.0],
        color: '$ceiling',
      },
      {
        kind: 'box',
        at: [0, 2.66, 0],
        rot: [0, 135, 0],
        size: [1.84, 0.1, 1.0],
        color: '$ceiling',
      },
      // White decorative octagonal frieze band around eaves
      { kind: 'box', at: [0, 2.56, 0.86], size: [0.82, 0.12, 0.08], color: '$trim' },
      { kind: 'box', at: [0, 2.56, -0.86], size: [0.82, 0.12, 0.08], color: '$trim' },
      {
        kind: 'box',
        at: [0.86, 2.56, 0],
        size: [0.08, 0.12, 0.82],
        color: '$trim',
        mirrorX: true,
      },
      // 8 EXPOSED RADIAL UNDERSIDE RAFTERS meeting central king-post boss (100% solid from below!)
      { kind: 'bar', from: [0.82, 2.54, 0.34], to: [0, 2.62, 0], r: 0.04, color: '$timber' },
      { kind: 'bar', from: [-0.82, 2.54, 0.34], to: [0, 2.62, 0], r: 0.04, color: '$timber' },
      { kind: 'bar', from: [0.82, 2.54, -0.34], to: [0, 2.62, 0], r: 0.04, color: '$timber' },
      { kind: 'bar', from: [-0.82, 2.54, -0.34], to: [0, 2.62, 0], r: 0.04, color: '$timber' },
      { kind: 'bar', from: [0.34, 2.54, 0.82], to: [0, 2.62, 0], r: 0.04, color: '$timber' },
      { kind: 'bar', from: [-0.34, 2.54, 0.82], to: [0, 2.62, 0], r: 0.04, color: '$timber' },
      { kind: 'bar', from: [0.34, 2.54, -0.82], to: [0, 2.62, 0], r: 0.04, color: '$timber' },
      { kind: 'bar', from: [-0.34, 2.54, -0.82], to: [0, 2.62, 0], r: 0.04, color: '$timber' },
      // Pitched octagonal shingled pavilion roof + rooftop cupola + gleaming brass finial
      {
        kind: 'cone',
        at: [0, 3.16, 0],
        size: [0.99, 0.96],
        color: '$shingle',
        outline: 'smooth',
      },
      {
        kind: 'box',
        at: [0, 3.66, 0],
        size: [0.42, 0.28, 0.42],
        color: '$trim',
        outline: 'box',
      },
      {
        kind: 'cone',
        at: [0, 3.94, 0],
        size: [0.32, 0.3],
        color: '$shingle',
        outline: 'smooth',
      },
      { kind: 'box', at: [0, 4.14, 0], size: [0.1, 0.14, 0.1], color: '$brass' },
      // Warm glowing central hanging harbor lantern suspended from king-post boss
      { kind: 'box', at: [0, 2.52, 0], size: [0.06, 0.22, 0.06], color: '$brass' },
      { kind: 'box', at: [0, 2.38, 0], size: [0.22, 0.06, 0.22], color: '$brass' },
      { kind: 'glow', at: [0, 2.24, 0], size: [0.2, 0.24, 0.2], color: '$glow' },
      { kind: 'box', at: [0, 2.1, 0], size: [0.18, 0.05, 0.18], color: '$brass' },
      { kind: 'halo', at: [0, 2.24, 0], size: 2.5, color: '$glow', nightK: 0.88 },
    ],
  },

  // =========================================================================
  // 11. Taffy Arcade & Boardwalk Candy Kit ('terminal' | 'counter' | 'shelf' | 'crate', faceOpen, tileStep 2.0)
  // Skins: 'arcade_cab', 'claw_crane', 'taffy_puller', 'candy_counter'
  // =========================================================================
  {
    id: 'taffy_arcade_kit',
    types: ['terminal', 'counter', 'shelf', 'crate'],
    faceOpen: true,
    tileStep: 2.0,
    tallDetail: true,
    slots: {
      base: 0x2c2345,
      body: 0x5c2b8c,
      accent: PINK,
      neon: MINT,
      gold: GOLD,
      cream: CREAM,
      signText: 'TAFFY ARCADE',
    },
    skins: {
      arcade_cab: {
        slots: {
          base: 0x261e3d,
          body: 0x4b267a,
          accent: PINK,
          neon: MINT,
          gold: GOLD,
          signText: 'TAFFY BLAST',
        },
        attach: [
          // Paired retro CRT boardwalk arcade cabinets side-by-side!
          {
            kind: 'box',
            at: [0.46, 0.98, 0.06],
            size: [0.78, 1.84, 0.72],
            color: '$body',
            outline: 'box',
            mirrorX: true,
          },
          // Sloped joystick control decks + arcade joysticks & colorful buttons
          {
            kind: 'box',
            at: [0.46, 0.94, -0.34],
            rot: [16, 0, 0],
            size: [0.76, 0.14, 0.34],
            color: '$base',
            outline: 'box',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.34, 1.06, -0.34],
            size: [0.04, 0.12, 0.04],
            color: '$accent',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.56, 1.02, -0.36],
            size: [0.16, 0.04, 0.08],
            color: '$gold',
            mirrorX: true,
          },
          // Glowing tilted retro CRT screens (left cyan, right magenta) + glowing coin slots
          {
            kind: 'glow',
            at: [-0.46, 1.38, -0.31],
            rot: [-12, 0, 0],
            size: [0.6, 0.48, 0.04],
            color: '$neon',
          },
          {
            kind: 'glow',
            at: [0.46, 1.38, -0.31],
            rot: [-12, 0, 0],
            size: [0.6, 0.48, 0.04],
            color: '$accent',
          },
          {
            kind: 'glow',
            at: [0.46, 0.56, -0.32],
            size: [0.14, 0.12, 0.03],
            color: 0xff922b,
            mirrorX: true,
          },
          // Illuminated top marquee hoods
          {
            kind: 'box',
            at: [0.46, 1.84, -0.14],
            size: [0.8, 0.24, 0.52],
            color: '$accent',
            outline: 'box',
            mirrorX: true,
          },
          {
            kind: 'glow',
            at: [0.46, 1.84, -0.41],
            size: [0.68, 0.16, 0.03],
            color: '$gold',
            mirrorX: true,
          },
          {
            kind: 'sign',
            at: [0, 2.02, -0.26],
            rot: [0, 180, 0],
            size: [1.46, 0.2],
            text: '$signText',
            color: CREAM,
            color2: '$base',
          },
          { kind: 'halo', at: [0, 1.46, -0.62], size: 2.0, color: '$neon', nightK: 0.82 },
        ],
      },
      claw_crane: {
        slots: {
          base: 0x3b2254,
          body: 0xff8fab,
          accent: LILAC,
          neon: 0x9bf6ff,
          cream: CREAM,
          signText: 'CLAW CRANE',
        },
        attach: [
          // Pastel claw crane lower cabinet + prize chute + joystick deck
          {
            kind: 'box',
            at: [0, 0.46, 0.02],
            size: [1.58, 0.84, 0.82],
            color: '$body',
            outline: 'box',
          },
          { kind: 'box', at: [-0.36, 0.4, -0.41], size: [0.54, 0.44, 0.06], color: '$base' },
          { kind: 'box', at: [0.36, 0.78, -0.44], size: [0.52, 0.12, 0.18], color: '$accent' },
          // Glass showcase corner posts & glowing prize showcase interior
          {
            kind: 'box',
            at: [0.74, 1.4, 0.38],
            size: [0.09, 1.08, 0.09],
            color: '$body',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.74, 1.4, -0.34],
            size: [0.09, 1.08, 0.09],
            color: '$body',
            mirrorX: true,
          },
          { kind: 'glow', at: [0, 1.4, 0.36], size: [1.38, 0.98, 0.03], color: '$neon' },
          // Overhead gantry & dangling chrome 3-prong mechanical claw
          { kind: 'box', at: [0, 1.88, 0.02], size: [1.56, 0.08, 0.12], color: STEEL },
          { kind: 'box', at: [0.16, 1.66, 0.02], size: [0.05, 0.38, 0.05], color: STEEL },
          { kind: 'box', at: [0.16, 1.44, 0.02], size: [0.22, 0.1, 0.22], color: GOLD },
          // Heaped pastel Snoozle sheep plush prizes inside glass box!
          {
            kind: 'box',
            at: [-0.4, 1.02, 0.02],
            size: [0.34, 0.28, 0.3],
            color: CREAM,
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.04, 1.04, 0.06],
            size: [0.34, 0.3, 0.3],
            color: LILAC,
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.46, 1.02, 0],
            size: [0.32, 0.28, 0.3],
            color: MINT,
            outline: 'box',
          },
          // Illuminated top marquee hood
          {
            kind: 'box',
            at: [0, 2.04, 0.02],
            size: [1.64, 0.24, 0.88],
            color: '$accent',
            outline: 'box',
          },
          {
            kind: 'sign',
            at: [0, 2.04, -0.43],
            rot: [0, 180, 0],
            size: [1.38, 0.18],
            text: '$signText',
            color: CREAM,
            color2: '$base',
          },
          { kind: 'halo', at: [0, 1.42, -0.58], size: 2.0, color: '$neon', nightK: 0.8 },
        ],
      },
      taffy_puller: {
        slots: {
          base: 0x2b364d,
          body: MINT,
          accent: PINK,
          cream: CREAM,
          gold: GOLD,
          signText: 'SALT WATER TAFFY',
        },
        attach: [
          // Striped boardwalk pedestal + glass showcase housing + chrome pulling gears & taffy ribbons!
          {
            kind: 'box',
            at: [0, 0.44, 0.02],
            size: [1.62, 0.8, 0.8],
            color: '$cream',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.48, 0.44, -0.39],
            size: [0.22, 0.72, 0.03],
            color: '$body',
            mirrorX: true,
          },
          { kind: 'box', at: [0, 0.44, -0.39], size: [0.22, 0.72, 0.03], color: '$accent' },
          {
            kind: 'box',
            at: [0.74, 1.32, 0.36],
            size: [0.08, 0.96, 0.08],
            color: STEEL,
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.74, 1.32, -0.32],
            size: [0.08, 0.96, 0.08],
            color: STEEL,
            mirrorX: true,
          },
          { kind: 'box', at: [0, 1.32, 0.32], size: [1.44, 0.94, 0.08], color: '$cream' },
          // Twin chrome rotating pulling gear hubs + glossy stretched pink & mint taffy ribbons!
          {
            kind: 'cyl',
            at: [-0.36, 1.32, 0.16],
            rot: [90, 0, 0],
            size: [0.22, 0.24],
            color: STEEL,
          },
          {
            kind: 'cyl',
            at: [0.36, 1.32, 0.16],
            rot: [90, 0, 0],
            size: [0.22, 0.24],
            color: STEEL,
          },
          {
            kind: 'bar',
            from: [-0.42, 1.46, 0.02],
            to: [0.42, 1.18, 0.02],
            r: 0.06,
            color: '$accent',
          },
          {
            kind: 'bar',
            from: [-0.42, 1.18, -0.02],
            to: [0.42, 1.46, -0.02],
            r: 0.055,
            color: '$body',
          },
          {
            kind: 'box',
            at: [0, 1.88, 0.02],
            size: [1.68, 0.2, 0.86],
            color: '$accent',
            outline: 'box',
          },
          { kind: 'glow', at: [0, 1.76, -0.04], size: [1.34, 0.05, 0.12], color: 0xffe8a3 },
          {
            kind: 'sign',
            at: [0, 1.88, -0.42],
            rot: [0, 180, 0],
            size: [1.48, 0.16],
            text: '$signText',
            color: CREAM,
            color2: '$base',
          },
          { kind: 'halo', at: [0, 1.44, -0.52], size: 1.8, color: '$accent', nightK: 0.72 },
        ],
      },
      candy_counter: {
        slots: { base: 0x3b2c4a, body: PINK, accent: MINT, cream: CREAM, gold: GOLD },
        attach: [
          // Boardwalk pastel candy display counter + glowing taffy jars + flanking candy barrel
          {
            kind: 'box',
            at: [-0.26, 0.44, 0.02],
            size: [1.26, 0.8, 0.8],
            color: '$cream',
            outline: 'box',
          },
          { kind: 'box', at: [-0.26, 0.44, -0.39], size: [1.14, 0.14, 0.03], color: '$body' },
          { kind: 'box', at: [-0.26, 0.24, -0.39], size: [1.14, 0.14, 0.03], color: '$accent' },
          {
            kind: 'box',
            at: [-0.26, 0.88, 0.02],
            size: [1.32, 0.08, 0.86],
            color: '$body',
            outline: 'box',
          },
          // Glowing display jars of taffy & peppermint candy on showcase counter
          { kind: 'box', at: [-0.66, 1.06, -0.04], size: [0.22, 0.28, 0.22], color: '$accent' },
          { kind: 'box', at: [-0.34, 1.08, -0.04], size: [0.22, 0.32, 0.22], color: '$gold' },
          { kind: 'box', at: [-0.02, 1.06, -0.04], size: [0.22, 0.28, 0.22], color: '$body' },
          { kind: 'glow', at: [-0.34, 0.94, -0.32], size: [1.1, 0.04, 0.04], color: 0xffe8a3 },
          // Striped salt-water taffy wooden barrel beside counter
          { kind: 'cyl', at: [0.64, 0.38, 0.04], size: [0.24, 0.68], color: WOOD, outline: 'none' },
          { kind: 'cyl', at: [0.64, 0.4, 0.04], size: [0.25, 0.16], color: '$body' },
          { kind: 'box', at: [0.64, 0.76, 0.04], size: [0.34, 0.14, 0.34], color: '$accent' },
        ],
      },
    },
    parts: [
      {
        kind: 'box',
        at: [0, 0.03, 0],
        size: [1.8, 0.06, 0.92],
        color: '$base',
        outline: 'none',
      },
    ],
  },

  // =========================================================================
  // 12. Dreamwell Sleep Showroom Kit ('bench' | 'desk' | 'shelf' | 'beacon', faceOpen, tileStep 2.0)
  // Skins: 'display_bed', 'mattress_rack', 'pillow_bin', 'cloud_mobile'
  // =========================================================================
  {
    id: 'sleep_showroom_kit',
    types: ['bench', 'desk', 'shelf', 'beacon'],
    faceOpen: true,
    tileStep: 2.0,
    tallDetail: true,
    slots: {
      plinth: PLUM,
      duvet: LILAC,
      cream: CREAM,
      mint: MINT,
      gold: GOLD,
      glow: 0xffe49e,
      signText: 'CLOUD 9',
    },
    skins: {
      display_bed: {
        slots: { plinth: PLUM, duvet: LILAC, cream: CREAM, mint: MINT, gold: GOLD },
        attach: [
          // Showroom plush bed frame + tufted headboard + pastel duvet & plump pillows
          {
            kind: 'box',
            at: [0, 0.24, 0],
            size: [1.74, 0.34, 1.18],
            color: '$plinth',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [-0.82, 0.72, 0],
            size: [0.16, 1.12, 1.24],
            color: '$plinth',
            lift: 0.12,
            outline: 'box',
          },
          { kind: 'box', at: [-0.82, 1.3, 0], size: [0.18, 0.06, 1.26], color: '$gold' },
          {
            kind: 'box',
            at: [0.04, 0.5, 0],
            size: [1.62, 0.24, 1.12],
            color: '$cream',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.24, 0.54, 0],
            size: [1.24, 0.22, 1.16],
            color: '$duvet',
            outline: 'box',
          },
          { kind: 'box', at: [-0.28, 0.64, 0], size: [0.22, 0.06, 1.16], color: '$mint' },
          // Twin plump showroom pillows
          {
            kind: 'box',
            at: [-0.56, 0.68, -0.28],
            rot: [0, 0, -14],
            size: [0.34, 0.18, 0.44],
            color: '$cream',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [-0.56, 0.68, 0.28],
            rot: [0, 0, -14],
            size: [0.34, 0.18, 0.44],
            color: '$cream',
            outline: 'box',
          },
        ],
      },
      mattress_rack: {
        slots: {
          plinth: PLUM,
          cream: CREAM,
          duvet: LILAC,
          mint: MINT,
          gold: GOLD,
          signText: 'CLOUD 9',
        },
        attach: [
          // Steel showroom mattress gallery A-frame cradling 3 upright luxury quilted mattresses
          {
            kind: 'box',
            at: [0.8, 0.88, 0.24],
            size: [0.08, 1.64, 0.08],
            color: '$gold',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0, 1.7, 0.24],
            size: [1.72, 0.16, 0.14],
            color: '$plinth',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [-0.52, 0.82, 0],
            rot: [10, 0, 0],
            size: [0.46, 1.46, 0.26],
            color: '$cream',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0, 0.82, 0],
            rot: [10, 0, 0],
            size: [0.46, 1.46, 0.26],
            color: '$duvet',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.52, 0.82, 0],
            rot: [10, 0, 0],
            size: [0.46, 1.46, 0.26],
            color: '$mint',
            outline: 'box',
          },
          {
            kind: 'sign',
            at: [0, 1.7, 0.16],
            rot: [0, 180, 0],
            size: [1.2, 0.16],
            text: '$signText',
            color: '$gold',
            color2: '$plinth',
          },
        ],
      },
      pillow_bin: {
        slots: {
          plinth: 0x6a2a86,
          cream: CREAM,
          duvet: LILAC,
          mint: MINT,
          gold: GOLD,
          signText: 'SALE',
        },
        attach: [
          // Overflowing wicker/pastel Snoozle plush pillow dump bin
          {
            kind: 'box',
            at: [0, 0.44, 0],
            size: [1.92, 0.78, 0.96],
            color: 0xc29563,
            outline: 'box',
          },
          { kind: 'box', at: [0, 0.84, 0], size: [1.96, 0.08, 1.02], color: '$plinth' },
          // Overflowing mound of soft pastel pillows
          {
            kind: 'box',
            at: [-0.44, 0.96, -0.14],
            rot: [12, 16, -10],
            size: [0.52, 0.24, 0.42],
            color: '$cream',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.16, 1.0, 0.1],
            rot: [-10, -14, 8],
            size: [0.54, 0.26, 0.44],
            color: '$duvet',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.46, 0.94, -0.16],
            rot: [8, 22, 12],
            size: [0.48, 0.22, 0.4],
            color: PINK,
            outline: 'box',
          },
          {
            kind: 'box',
            at: [-0.14, 1.12, -0.02],
            rot: [-6, 8, -14],
            size: [0.48, 0.22, 0.38],
            color: '$mint',
            outline: 'box',
          },
          // SALE pennant sign mounted cleanly on front face of bin (touches seamlessly when tiled!)
          { kind: 'box', at: [0, 0.52, -0.49], size: [0.68, 0.28, 0.04], color: '$gold' },
          {
            kind: 'sign',
            at: [0, 0.52, -0.52],
            rot: [0, 180, 0],
            size: [0.62, 0.24],
            text: '$signText',
            color: CREAM,
            color2: 0xd6457f,
          },
        ],
      },
      cloud_mobile: {
        slots: { plinth: PLUM, cream: CREAM, duvet: LILAC, gold: GOLD, glow: 0xffe49e },
        attach: [
          // Showroom brass arch display stand suspending glowing crescent moon & fluffy clouds!
          {
            kind: 'box',
            at: [0.72, 1.38, 0],
            size: [0.08, 2.66, 0.08],
            color: '$gold',
            outline: 'box',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0, 2.72, 0],
            size: [1.56, 0.09, 0.1],
            color: '$gold',
            outline: 'box',
          },
          // Fine brass suspension rods down from arch bar so ZERO floating parts!
          { kind: 'box', at: [0, 2.38, 0], size: [0.03, 0.62, 0.03], color: '$gold' },
          { kind: 'box', at: [-0.46, 2.48, 0], size: [0.03, 0.42, 0.03], color: '$gold' },
          { kind: 'box', at: [0.46, 2.42, 0], size: [0.03, 0.54, 0.03], color: '$gold' },
          // Glowing golden crescent moon (overlapping arc blocks) & fluffy showroom clouds
          { kind: 'glow', at: [0, 1.96, 0], size: [0.34, 0.38, 0.08], color: '$glow' },
          { kind: 'glow', at: [-0.14, 2.12, 0], size: [0.18, 0.16, 0.08], color: '$glow' },
          { kind: 'glow', at: [-0.14, 1.8, 0], size: [0.18, 0.16, 0.08], color: '$glow' },
          {
            kind: 'box',
            at: [-0.46, 2.2, 0],
            size: [0.42, 0.22, 0.22],
            color: '$cream',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.46, 2.08, 0],
            size: [0.4, 0.2, 0.22],
            color: '$duvet',
            outline: 'box',
          },
          { kind: 'halo', at: [0, 1.98, -0.24], size: 2.0, color: '$glow', nightK: 0.85 },
        ],
      },
    },
    parts: [
      {
        kind: 'box',
        at: [0, 0.035, 0],
        size: [1.82, 0.07, 1.28],
        color: '$plinth',
        outline: 'none',
      },
    ],
  },

  // =========================================================================
  // 13. Retro Diner Booth & Pie Back-Bar Kit ('bench' | 'desk' | 'counter', faceOpen, tileStep 2.0)
  // Default renders the chrome-pedestal Formica diner table w/ condiments (used directly in `diner_retro` prefab!);
  // Skins: 'booth_pair' (+ double-sided red vinyl booths), 'formica_table' (+ 2 retro chrome chairs), 'pie_backbar'
  // =========================================================================
  {
    id: 'diner_booth_kit',
    types: ['bench', 'desk', 'counter'],
    faceOpen: true,
    tileStep: 2.0,
    tallDetail: true,
    slots: {
      floor: 0x3b364a,
      vinyl: 0xd63a49,
      turq: TURQ,
      cream: CREAM,
      chrome: STEEL,
      glow: 0xffe49e,
      signText: 'FRESH PIE',
    },
    skins: {
      booth_pair: {
        slots: { floor: 0x353247, vinyl: 0xd63a49, turq: TURQ, cream: CREAM, chrome: STEEL },
        attach: [
          // TRUE DOUBLE-SIDED diner booths grounded directly on y = 0 facing each other across the Formica table!
          { kind: 'box', at: [0, 0.2, 0.58], size: [1.78, 0.4, 0.44], color: '$chrome' },
          {
            kind: 'box',
            at: [0, 0.46, 0.54],
            size: [1.82, 0.14, 0.48],
            color: '$vinyl',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0, 0.82, 0.72],
            size: [1.82, 0.62, 0.16],
            color: '$vinyl',
            tone: 0.94,
            outline: 'box',
          },
          { kind: 'box', at: [0, 1.14, 0.72], size: [1.84, 0.07, 0.18], color: '$cream' },
          {
            kind: 'box',
            at: [0.46, 0.82, 0.63],
            size: [0.04, 0.52, 0.03],
            color: '$cream',
            mirrorX: true,
          },
          { kind: 'box', at: [0, 0.2, -0.58], size: [1.78, 0.4, 0.44], color: '$chrome' },
          {
            kind: 'box',
            at: [0, 0.46, -0.54],
            size: [1.82, 0.14, 0.48],
            color: '$vinyl',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0, 0.82, -0.72],
            size: [1.82, 0.62, 0.16],
            color: '$vinyl',
            tone: 0.94,
            outline: 'box',
          },
          { kind: 'box', at: [0, 1.14, -0.72], size: [1.84, 0.07, 0.18], color: '$cream' },
          {
            kind: 'box',
            at: [0.46, 0.82, -0.63],
            size: [0.04, 0.52, 0.03],
            color: '$cream',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.38, 0.92, 0],
            size: [0.18, 0.24, 0.14],
            color: '$turq',
            outline: 'box',
          },
        ],
      },
      formica_table: {
        slots: { floor: 0x353247, vinyl: 0xd63a49, turq: TURQ, cream: CREAM, chrome: STEEL },
        attach: [
          // 2 Retro tubular-chrome & turquoise vinyl chairs grounded cleanly on y = 0 (ZERO floor plate!)
          {
            kind: 'box',
            at: [0.88, 0.23, 0.15],
            size: [0.045, 0.46, 0.045],
            color: '$chrome',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.88, 0.23, -0.15],
            size: [0.045, 0.46, 0.045],
            color: '$chrome',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.64, 0.23, 0.15],
            size: [0.045, 0.46, 0.045],
            color: '$chrome',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.64, 0.23, -0.15],
            size: [0.045, 0.46, 0.045],
            color: '$chrome',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.76, 0.47, 0],
            size: [0.34, 0.09, 0.38],
            color: '$turq',
            outline: 'box',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.91, 0.72, 0],
            size: [0.08, 0.44, 0.38],
            color: '$turq',
            outline: 'box',
            mirrorX: true,
          },
        ],
      },
      pie_backbar: {
        slots: {
          floor: 0x353247,
          turq: TURQ,
          cream: CREAM,
          chrome: STEEL,
          glow: 0xffe49e,
          signText: 'FRESH PIE',
        },
        attach: [
          // Grounded stainless toe-kick + diner back-bar enclosing pedestal + glowing pie dome & coffee urns
          { kind: 'box', at: [0, 0.04, 0.02], size: [1.76, 0.08, 0.76], color: IRON },
          {
            kind: 'box',
            at: [0, 0.5, 0.02],
            size: [1.8, 0.86, 0.82],
            color: '$turq',
            outline: 'box',
          },
          { kind: 'box', at: [0, 0.5, -0.4], size: [1.68, 0.12, 0.03], color: '$cream' },
          {
            kind: 'box',
            at: [0, 0.96, 0.02],
            size: [1.86, 0.08, 0.9],
            color: '$chrome',
            outline: 'box',
          },
          { kind: 'box', at: [-0.48, 1.04, -0.04], size: [0.46, 0.08, 0.44], color: '$cream' },
          { kind: 'glow', at: [-0.48, 1.14, -0.04], size: [0.36, 0.14, 0.34], color: 0xe6a145 },
          { kind: 'box', at: [-0.48, 1.24, -0.04], size: [0.44, 0.24, 0.42], color: 0xd8f3ff },
          {
            kind: 'cyl',
            at: [0.16, 1.22, 0.08],
            size: [0.14, 0.44],
            color: '$chrome',
            outline: 'none',
          },
          {
            kind: 'cyl',
            at: [0.48, 1.22, 0.08],
            size: [0.14, 0.44],
            color: '$chrome',
            outline: 'none',
          },
          {
            kind: 'box',
            at: [0.74, 1.16, -0.04],
            size: [0.18, 0.34, 0.2],
            color: '$turq',
            outline: 'box',
          },
          { kind: 'box', at: [0, 1.32, 0.4], size: [1.8, 0.64, 0.08], color: '$chrome' },
          { kind: 'glow', at: [0, 1.56, 0.35], size: [1.56, 0.06, 0.04], color: '$glow' },
          {
            kind: 'sign',
            at: [0, 1.36, 0.35],
            rot: [0, 180, 0],
            size: [1.14, 0.2],
            text: '$signText',
            color: CREAM,
            color2: 0xd63a49,
          },
          { kind: 'halo', at: [-0.3, 1.32, -0.32], size: 1.7, color: '$glow', nightK: 0.74 },
        ],
      },
    },
    parts: [
      // Grounded chrome pedestal + generous cream Formica diner table directly on y = 0 (ZERO dark purple floor plate!)
      { kind: 'box', at: [0, 0.035, 0], size: [0.56, 0.07, 0.44], color: '$chrome' },
      { kind: 'box', at: [0, 0.4, 0], size: [0.1, 0.68, 0.1], color: '$chrome' },
      { kind: 'box', at: [0, 0.76, 0], size: [1.34, 0.07, 0.66], color: '$cream', outline: 'box' },
      { kind: 'box', at: [0, 0.76, 0], size: [1.38, 0.04, 0.7], color: '$chrome' },
      { kind: 'box', at: [-0.26, 0.88, 0.04], size: [0.07, 0.17, 0.07], color: 0xe8413c },
      { kind: 'box', at: [-0.14, 0.87, -0.06], size: [0.065, 0.15, 0.065], color: 0xffd43b },
      { kind: 'box', at: [0.12, 0.86, 0], size: [0.16, 0.14, 0.11], color: '$chrome' },
    ],
  },

  // =========================================================================
  // 14. Midnight Snacker Raid Kit ('terminal' | 'crate' | 'desk' | 'bench', faceOpen, fitWidth, tallDetail)
  // Skins: 'raided_fridge', 'snack_mountain', 'tipped_table'
  // =========================================================================
  {
    id: 'snacker_raid_kit',
    types: ['terminal', 'crate', 'desk', 'bench'],
    faceOpen: true,
    fitWidth: true,
    tallDetail: true,
    slots: {
      spill: 0x3b2f3d,
      body: 0xe6edf5,
      trim: 0x2e364f,
      cold: 0x72f2ff,
      crateA: 0xe8413c,
      crateB: 0x3b78d4,
      snack: 0xffd43b,
      signText: 'COLD SNACKS',
    },
    skins: {
      raided_fridge: {
        slots: {
          spill: 0x2d3247,
          body: 0xe6edf5,
          trim: 0x2e364f,
          cold: 0x72f2ff,
          crateA: 0xe8413c,
          crateB: 0x3b78d4,
          signText: 'COLD SNACKS',
        },
        attach: [
          // Busted-open industrial commercial fridge w/ crooked forced-open door & glowing cold interior
          {
            kind: 'box',
            at: [0, 1.04, 0.28],
            size: [1.56, 1.98, 0.56],
            color: '$body',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.74, 1.04, -0.04],
            size: [0.08, 1.98, 0.52],
            color: '$body',
            outline: 'box',
            mirrorX: true,
          },
          { kind: 'glow', at: [0, 1.18, -0.02], size: [1.34, 1.44, 0.03], color: '$cold' },
          // Tilted ransacked wire shelves + spilled bottles inside
          {
            kind: 'box',
            at: [0, 0.84, -0.08],
            rot: [0, 0, -6],
            size: [1.34, 0.04, 0.36],
            color: STEEL,
          },
          {
            kind: 'box',
            at: [0, 1.34, -0.08],
            rot: [0, 0, 5],
            size: [1.34, 0.04, 0.36],
            color: STEEL,
          },
          { kind: 'box', at: [-0.36, 1.46, -0.1], size: [0.22, 0.2, 0.18], color: 0xff8fab },
          {
            kind: 'box',
            at: [0.26, 0.96, -0.1],
            rot: [0, 0, 62],
            size: [0.16, 0.24, 0.16],
            color: 0xffd43b,
          },
          // Left closed glass frame + RIGHT door wrenched wide ajar & crooked!
          {
            kind: 'box',
            at: [-0.38, 1.14, -0.28],
            size: [0.68, 1.54, 0.05],
            color: STEEL,
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.58, 1.14, -0.54],
            rot: [0, -54, -4],
            size: [0.68, 1.54, 0.05],
            color: STEEL,
            outline: 'box',
          },
          // Top header cap + sign
          {
            kind: 'box',
            at: [0, 2.08, 0.14],
            size: [1.62, 0.22, 0.84],
            color: '$trim',
            outline: 'box',
          },
          {
            kind: 'sign',
            at: [0, 2.08, -0.29],
            rot: [0, 180, 0],
            size: [1.36, 0.16],
            text: '$signText',
            color: CREAM,
            color2: '$trim',
          },
          // Overturned soda crates & spilled snack bags piled around the open base!
          {
            kind: 'box',
            at: [-0.42, 0.29, -0.46],
            rot: [18, 24, 14],
            size: [0.44, 0.34, 0.38],
            color: '$crateA',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.12, 0.24, -0.5],
            rot: [-12, -18, 8],
            size: [0.4, 0.3, 0.36],
            color: '$crateB',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [-0.14, 0.1, -0.6],
            rot: [0, 32, 0],
            size: [0.24, 0.12, 0.18],
            color: 0xffd43b,
          },
          {
            kind: 'box',
            at: [0.46, 0.1, -0.54],
            rot: [0, -24, 0],
            size: [0.22, 0.12, 0.16],
            color: 0x63e6be,
          },
          { kind: 'halo', at: [0, 1.24, -0.72], size: 2.3, color: '$cold', nightK: 0.9 },
        ],
      },
      snack_mountain: {
        slots: { spill: 0x3b2c33, crateA: 0xe8413c, crateB: 0x3b78d4, snack: 0xffd43b },
        attach: [
          // Ransacked feast pile of overturned crates, burst cartons & heaped colorful snack bags
          {
            kind: 'box',
            at: [-0.46, 0.24, 0.12],
            rot: [0, 14, -12],
            size: [0.58, 0.42, 0.48],
            color: '$crateA',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.36, 0.24, 0.18],
            rot: [12, -22, 8],
            size: [0.56, 0.42, 0.46],
            color: '$crateB',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [-0.04, 0.28, -0.22],
            rot: [-8, 18, 6],
            size: [0.64, 0.46, 0.48],
            color: 0xc99a6b,
            outline: 'box',
          },
          {
            kind: 'box',
            at: [-0.18, 0.64, 0.08],
            rot: [14, -12, 18],
            size: [0.54, 0.36, 0.44],
            color: '$snack',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.28, 0.6, -0.14],
            rot: [-16, 26, -10],
            size: [0.44, 0.34, 0.4],
            color: 0xff7ac8,
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.02, 0.94, 0.04],
            rot: [22, 14, -16],
            size: [0.4, 0.3, 0.34],
            color: LILAC,
            outline: 'box',
          },
          // Scattered chip bags & soda cans around base
          {
            kind: 'box',
            at: [-0.66, 0.12, -0.34],
            rot: [0, 38, 0],
            size: [0.28, 0.14, 0.22],
            color: 0x63e6be,
          },
          {
            kind: 'box',
            at: [0.64, 0.14, -0.32],
            rot: [0, -28, 0],
            size: [0.3, 0.16, 0.24],
            color: '$crateA',
          },
          {
            kind: 'box',
            at: [0.08, 0.12, -0.52],
            rot: [0, 12, 0],
            size: [0.26, 0.14, 0.22],
            color: '$snack',
          },
        ],
      },
      tipped_table: {
        slots: { spill: 0x353245, body: CREAM, trim: STEEL, crateA: 0xe8413c, snack: 0xffd43b },
        attach: [
          // Overturned food-court table knocked onto its side with splayed chrome legs!
          {
            kind: 'box',
            at: [-0.12, 0.62, 0.08],
            rot: [0, 18, 78],
            size: [0.98, 0.09, 0.98],
            color: '$body',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.24, 0.54, 0.18],
            rot: [0, 18, 78],
            size: [0.1, 0.68, 0.1],
            color: '$trim',
          },
          {
            kind: 'box',
            at: [0.54, 0.48, 0.28],
            rot: [0, 18, 78],
            size: [0.46, 0.08, 0.46],
            color: '$trim',
            outline: 'box',
          },
          // Two toppled colorful food-court plastic stools & spilled cafeteria tray
          {
            kind: 'box',
            at: [-0.62, 0.29, -0.26],
            rot: [74, 24, 0],
            size: [0.38, 0.44, 0.38],
            color: '$crateA',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.56, 0.3, -0.3],
            rot: [-68, -18, 16],
            size: [0.38, 0.44, 0.38],
            color: '$snack',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [-0.14, 0.06, -0.44],
            rot: [0, 22, 0],
            size: [0.46, 0.04, 0.32],
            color: '$crateA',
          },
        ],
      },
    },
    parts: [
      {
        kind: 'box',
        at: [0, 0.02, 0],
        size: [1.74, 0.04, 1.32],
        color: '$spill',
        outline: 'none',
      },
    ],
  },

  // =========================================================================
  // 15. Rail Rolling Stock & Buffer Stop Kit ('container' | 'tank' | 'hopper' | 'barrier', tallDetail)
  // Dynamic length along local Z via `repeat: { axis: 'length', step: 2.0 }`!
  // Width 2.04 m fits barrier (2x2), container (12x4), hopper (16x4), tank (16x12) with <= 1350 tris!
  // Skins: 'freight_boxcar', 'open_boxcar', 'snoozle_tanker', 'coal_hopper', 'buffer_stop'
  // =========================================================================
  {
    id: 'rail_rolling_stock_kit',
    types: ['container', 'tank', 'hopper', 'barrier'],
    tallDetail: true,
    slots: {
      rail: 0x3b3d4f,
      body: 0x9e3f38,
      roof: 0x4b4c5e,
      trim: IRON,
      tank: 0xdfd8eb,
      accent: 0x6a2a86,
      coal: 0x22212b,
      glow: 0xff4d5e,
      warm: 0xffd475,
      signText: 'MALLOW FREIGHT',
    },
    skins: {
      freight_boxcar: {
        slots: { body: 0x9e3f38, roof: 0x4b4c5e, trim: IRON, signText: 'MALLOW FREIGHT' },
        attach: [
          // Bogies & iron wheel trucks (step 6.0 -> 2 bogies on 12-16m cars, 1 on 2m)
          {
            kind: 'box',
            at: [0, 0.32, 0],
            size: [1.62, 0.36, 1.56],
            color: '$trim',
            repeat: { axis: 'length', step: 6.0 },
          },
          {
            kind: 'cyl',
            id: 'wheel',
            at: [0.84, 0.32, 0],
            rot: [0, 0, 90],
            size: [0.32, 0.16],
            color: 0x323344,
            mirrorX: true,
            repeat: { axis: 'length', step: 6.0 },
          },
          // Steel underframe sill + corrugated freight body + vertical ribs + roofwalk (step 2.0)
          {
            kind: 'box',
            at: [0, 0.58, 0],
            size: [1.96, 0.16, 1.98],
            color: '$trim',
            repeat: { axis: 'length', step: 2.0 },
          },
          {
            kind: 'box',
            at: [0, 1.72, 0],
            size: [1.9, 2.12, 1.98],
            color: '$body',
            outline: 'none',
            repeat: { axis: 'length', step: 2.0 },
          },
          {
            kind: 'box',
            at: [0.95, 1.72, 0],
            size: [0.06, 2.02, 0.12],
            color: '$body',
            tone: 0.8,
            mirrorX: true,
            repeat: { axis: 'length', step: 2.0 },
          },
          {
            kind: 'box',
            at: [0, 2.86, 0],
            size: [1.98, 0.16, 1.98],
            color: '$roof',
            repeat: { axis: 'length', step: 2.0 },
          },
          {
            kind: 'box',
            at: [0, 2.98, 0],
            size: [0.58, 0.08, 1.98],
            color: STEEL,
            repeat: { axis: 'length', step: 2.0 },
          },
          // Center sliding cargo doors on BOTH sides + side ladder + crisp freight placards
          {
            kind: 'box',
            at: [0.97, 1.66, 0],
            size: [0.06, 1.84, 1.64],
            color: '$body',
            tone: 0.84,
            outline: 'box',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.98, 2.64, 0],
            size: [0.06, 0.07, 1.88],
            color: '$trim',
            mirrorX: true,
          },
          {
            kind: 'sign',
            at: [1.01, 2.02, 0],
            rot: [0, 90, 0],
            size: [1.44, 0.28],
            text: '$signText',
            color: CREAM,
            color2: '$body',
          },
          {
            kind: 'sign',
            at: [-1.01, 2.02, 0],
            rot: [0, -90, 0],
            size: [1.44, 0.28],
            text: '$signText',
            color: CREAM,
            color2: '$body',
          },
        ],
      },
      open_boxcar: {
        slots: {
          body: 0x3a6462,
          roof: 0x45495c,
          trim: IRON,
          warm: 0xffd475,
          signText: 'MALLOW FREIGHT',
        },
        attach: [
          // Heavy dark steel bogies & iron wheelsets (step 6.0 -> 2 bogies on 12-16m cars, 1 on 2m)
          {
            kind: 'box',
            at: [0, 0.34, 0],
            size: [1.66, 0.34, 1.62],
            color: '$trim',
            repeat: { axis: 'length', step: 6.0 },
          },
          {
            kind: 'cyl',
            id: 'wheel',
            at: [0.84, 0.32, 0],
            rot: [0, 0, 90],
            size: [0.32, 0.16],
            color: 0x2e3042,
            mirrorX: true,
            repeat: { axis: 'length', step: 6.0 },
          },
          // Heavy timber-topped steel underframe cargo deck (full length)
          {
            kind: 'box',
            at: [0, 0.58, 0],
            size: [1.94, 0.18, 1.98],
            color: WOOD,
            repeat: { axis: 'length', step: 2.0 },
          },
          // Solid corrugated steel END BULKHEAD walls + horizontal ribs + knuckle couplers at BOTH car ends!
          {
            kind: 'box',
            at: [0, 1.74, 0],
            size: [1.92, 2.1, 0.14],
            color: '$body',
            tone: 0.9,
            repeat: { axis: 'length', step: 11.8, margin: -5.8 },
          },
          {
            kind: 'box',
            at: [0, 1.38, 0],
            size: [1.86, 0.12, 0.18],
            color: '$body',
            tone: 0.72,
            repeat: { axis: 'length', step: 11.8, margin: -5.8 },
          },
          {
            kind: 'box',
            at: [0, 2.08, 0],
            size: [1.86, 0.12, 0.18],
            color: '$body',
            tone: 0.72,
            repeat: { axis: 'length', step: 11.8, margin: -5.8 },
          },
          {
            kind: 'box',
            at: [0, 0.56, 0],
            size: [0.42, 0.24, 0.26],
            color: '$trim',
            repeat: { axis: 'length', step: 11.8, margin: -5.8 },
          },
          // Flanking corrugated steel outer side walls (z in [-6,-4] & [+4,+6]) + interior cedar slats!
          {
            kind: 'box',
            at: [0.9, 1.74, 0],
            size: [0.12, 2.08, 1.98],
            color: '$body',
            outline: 'none',
            mirrorX: true,
            repeat: { axis: 'length', step: 10.0, margin: -4.0 },
          },
          {
            kind: 'box',
            at: [0.97, 1.74, 0],
            size: [0.04, 2.02, 0.12],
            color: '$body',
            tone: 0.74,
            mirrorX: true,
            repeat: { axis: 'length', step: 10.0, margin: -4.0 },
          },
          {
            kind: 'box',
            at: [0.82, 1.56, 0],
            size: [0.04, 1.66, 1.9],
            color: 0x7d5336,
            mirrorX: true,
            repeat: { axis: 'length', step: 10.0, margin: -4.0 },
          },
          // Inner flanking corrugated side walls (z in [-4,-2] & [+2,+4]) leaving a dramatic 4m open center doorway!
          {
            kind: 'box',
            at: [0.9, 1.74, 0],
            size: [0.12, 2.08, 1.98],
            color: '$body',
            outline: 'none',
            mirrorX: true,
            repeat: { axis: 'length', step: 6.0 },
          },
          {
            kind: 'box',
            at: [0.82, 1.56, 0],
            size: [0.04, 1.66, 1.9],
            color: 0x7d5336,
            mirrorX: true,
            repeat: { axis: 'length', step: 6.0 },
          },
          // ROLLED-BACK ribbed sliding steel boxcar doors mounted cleanly on outer tracks beside the open doorway!
          {
            kind: 'box',
            at: [0.98, 1.7, 0],
            size: [0.06, 1.94, 1.84],
            color: '$body',
            tone: 0.82,
            outline: 'none',
            mirrorX: true,
            repeat: { axis: 'length', step: 6.0 },
          },
          {
            kind: 'box',
            at: [1.02, 1.7, 0],
            size: [0.03, 0.14, 1.72],
            color: '$body',
            tone: 0.66,
            mirrorX: true,
            repeat: { axis: 'length', step: 6.0 },
          },
          // Heavy doorway steel jamb posts framing the open center bay cleanly (z = ±2.05)
          {
            kind: 'box',
            at: [0.9, 1.74, 0],
            size: [0.14, 2.1, 0.14],
            color: '$trim',
            mirrorX: true,
            repeat: { axis: 'length', step: 4.1, margin: 1.9 },
          },
          // Continuous upper steel sliding door track along full boxcar flanks
          {
            kind: 'box',
            at: [0.98, 2.74, 0],
            size: [0.07, 0.08, 1.98],
            color: '$trim',
            mirrorX: true,
            repeat: { axis: 'length', step: 2.0 },
          },
          // Solid corrugated steel roof canopy & raised steel roofwalk grating
          {
            kind: 'box',
            at: [0, 2.88, 0],
            size: [2.02, 0.18, 1.98],
            color: '$roof',
            repeat: { axis: 'length', step: 2.0 },
          },
          {
            kind: 'box',
            at: [0, 3.0, 0],
            size: [0.56, 0.07, 1.98],
            color: STEEL,
            repeat: { axis: 'length', step: 2.0 },
          },
          // Interior cargo crates tucked inside doorway + warm hanging brass cargo lantern + header freight stencil
          {
            kind: 'box',
            at: [-0.44, 0.98, 0.42],
            size: [0.64, 0.58, 0.62],
            color: 0xc29563,
            outline: 'box',
          },
          {
            kind: 'box',
            at: [0.46, 0.92, -0.44],
            size: [0.56, 0.46, 0.54],
            color: 0x9c6b45,
            outline: 'box',
          },
          { kind: 'box', at: [0, 2.66, 0], size: [0.06, 0.24, 0.06], color: '$trim' },
          { kind: 'glow', at: [0, 2.46, 0], size: [0.2, 0.22, 0.2], color: '$warm' },
          {
            kind: 'sign',
            at: [1.02, 2.86, 0],
            rot: [0, 90, 0],
            size: [1.62, 0.18],
            text: '$signText',
            color: CREAM,
            color2: '$body',
          },
          {
            kind: 'sign',
            at: [-1.02, 2.86, 0],
            rot: [0, -90, 0],
            size: [1.62, 0.18],
            text: '$signText',
            color: CREAM,
            color2: '$body',
          },
          { kind: 'halo', at: [0, 2.38, 0], size: 2.2, color: '$warm', nightK: 0.8 },
        ],
      },
      snoozle_tanker: {
        slots: { tank: 0xe6dff2, accent: 0x6a2a86, trim: IRON, signText: 'SNOOZLE FUEL' },
        attach: [
          // Bogies + wheel trucks + steel underframe sill + curved tank cradle bolsters/saddles
          {
            kind: 'box',
            at: [0, 0.32, 0],
            size: [1.62, 0.36, 1.56],
            color: '$trim',
            repeat: { axis: 'length', step: 6.0 },
          },
          {
            kind: 'cyl',
            id: 'wheel',
            at: [0.84, 0.32, 0],
            rot: [0, 0, 90],
            size: [0.32, 0.16],
            color: 0x323344,
            mirrorX: true,
            repeat: { axis: 'length', step: 6.0 },
          },
          {
            kind: 'box',
            at: [0, 0.6, 0],
            size: [1.86, 0.2, 1.98],
            color: '$trim',
            repeat: { axis: 'length', step: 2.0 },
          },
          // Heavy steel cradle bolsters cradling the lower curve of the barrel at bogies
          {
            kind: 'box',
            at: [0, 0.86, 0],
            size: [1.74, 0.34, 0.44],
            color: '$trim',
            repeat: { axis: 'length', step: 6.0 },
          },
          // Seamless horizontal cylindrical tanker barrel (spans z in [-5.03, +5.03] on 12-16m cars, 2m on 2m)
          {
            kind: 'cyl',
            at: [0, 1.66, 0],
            rot: [90, 0, 0],
            size: [0.955, 2.04],
            color: '$tank',
            outline: 'none',
          },
          {
            kind: 'cyl',
            at: [0, 1.66, 0],
            rot: [90, 0, 0],
            size: [0.955, 2.06],
            color: '$tank',
            outline: 'none',
            repeat: { axis: 'length', step: 4.1, margin: 1.9 },
          },
          {
            kind: 'cyl',
            at: [0, 1.66, 0],
            rot: [90, 0, 0],
            size: [0.955, 2.06],
            color: '$tank',
            outline: 'none',
            repeat: { axis: 'length', step: 8.0, margin: -2.0 },
          },
          // Smooth hemispherical rounded domed end-caps capping BOTH barrel ends cleanly (z = ±5.0 -> ±5.96)!
          {
            kind: 'sphere',
            at: [0, 1.66, 0],
            size: [0.955, 0.955, 0.96],
            color: '$tank',
            outline: 'none',
            repeat: { axis: 'length', step: 10.0, margin: -4.0 },
          },
          // Snoozle purple structural steel cradle band collars gripping barrel flanks cleanly
          {
            kind: 'box',
            at: [0.95, 1.24, 0],
            size: [0.06, 0.62, 0.16],
            color: '$accent',
            mirrorX: true,
            repeat: { axis: 'length', step: 8.0, margin: -2.0 },
          },
          // Top steel catwalk deck & safety rail running cleanly along barrel spine (z in [-5, +5])
          {
            kind: 'box',
            at: [0, 2.66, 0],
            size: [0.56, 0.07, 2.04],
            color: '$trim',
          },
          {
            kind: 'box',
            at: [0, 2.66, 0],
            size: [0.56, 0.07, 2.06],
            color: '$trim',
            repeat: { axis: 'length', step: 4.1, margin: 1.9 },
          },
          {
            kind: 'box',
            at: [0, 2.66, 0],
            size: [0.56, 0.07, 2.06],
            color: '$trim',
            repeat: { axis: 'length', step: 8.0, margin: -2.0 },
          },
          {
            kind: 'box',
            at: [0.28, 2.86, 0],
            size: [0.04, 0.05, 2.04],
            color: STEEL,
          },
          {
            kind: 'box',
            at: [0.28, 2.86, 0],
            size: [0.04, 0.05, 2.06],
            color: STEEL,
            repeat: { axis: 'length', step: 4.1, margin: 1.9 },
          },
          {
            kind: 'box',
            at: [0.28, 2.86, 0],
            size: [0.04, 0.05, 2.06],
            color: STEEL,
            repeat: { axis: 'length', step: 8.0, margin: -2.0 },
          },
          // Central bolted manway dome + pressure relief valve cleanly atop barrel spine
          { kind: 'box', at: [0, 2.82, 0], size: [0.6, 0.28, 0.6], color: '$accent' },
          { kind: 'box', at: [0, 2.99, 0], size: [0.46, 0.06, 0.46], color: '$trim' },
          // End platform brake wheel & end access ladder mounted cleanly OUTSIDE the domed barrel (x = ±0.66, z = ±5.92)!
          {
            kind: 'box',
            at: [0.64, 1.56, 0],
            size: [0.05, 1.88, 0.05],
            color: '$trim',
            repeat: { axis: 'length', step: 11.84, margin: -5.84 },
          },
          {
            kind: 'box',
            at: [0.84, 1.56, 0],
            size: [0.05, 1.88, 0.05],
            color: '$trim',
            repeat: { axis: 'length', step: 11.84, margin: -5.84 },
          },
          {
            kind: 'box',
            at: [0.74, 1.32, 0],
            size: [0.22, 0.04, 0.04],
            color: STEEL,
            repeat: { axis: 'length', step: 11.84, margin: -5.84 },
          },
          {
            kind: 'box',
            at: [0.74, 1.96, 0],
            size: [0.22, 0.04, 0.04],
            color: STEEL,
            repeat: { axis: 'length', step: 11.84, margin: -5.84 },
          },
          // Cast-iron hand brake wheel & stanchion cleanly outside opposite end corner (x = -0.68, z = ±5.92)
          {
            kind: 'box',
            at: [-0.68, 1.1, 0],
            size: [0.06, 0.94, 0.06],
            color: '$trim',
            repeat: { axis: 'length', step: 11.84, margin: -5.84 },
          },
          {
            kind: 'box',
            at: [-0.68, 1.52, 0],
            size: [0.36, 0.36, 0.06],
            color: '$accent',
            repeat: { axis: 'length', step: 11.84, margin: -5.84 },
          },
          // Flush side-mounted placard backing plates along left/right barrel flanks (ZERO vertical pole or box cutting through barrel!)
          {
            kind: 'box',
            at: [0.98, 1.66, 0],
            size: [0.04, 0.42, 1.76],
            color: '$accent',
            mirrorX: true,
          },
          {
            kind: 'sign',
            at: [1.015, 1.66, 0],
            rot: [0, 90, 0],
            size: [1.62, 0.32],
            text: '$signText',
            color: CREAM,
            color2: '$accent',
          },
          {
            kind: 'sign',
            at: [-1.015, 1.66, 0],
            rot: [0, -90, 0],
            size: [1.62, 0.32],
            text: '$signText',
            color: CREAM,
            color2: '$accent',
          },
        ],
      },
      coal_hopper: {
        slots: { body: 0x6e3b32, trim: IRON, coal: 0x201f29 },
        attach: [
          // Bogies + iron wheel trucks + angled discharge hopper base
          {
            kind: 'box',
            at: [0, 0.32, 0],
            size: [1.6, 0.36, 1.56],
            color: '$trim',
            repeat: { axis: 'length', step: 6.0 },
          },
          {
            kind: 'cyl',
            id: 'wheel',
            at: [0.84, 0.32, 0],
            rot: [0, 0, 90],
            size: [0.32, 0.16],
            color: 0x323344,
            mirrorX: true,
            repeat: { axis: 'length', step: 6.0 },
          },
          {
            kind: 'box',
            at: [0, 0.64, 0],
            size: [1.46, 0.34, 1.98],
            color: '$trim',
            repeat: { axis: 'length', step: 2.0 },
          },
          // Rusted iron-oxide ribbed hopper walls (x = ±0.92) + top flanged lip
          {
            kind: 'box',
            at: [0, 1.52, 0],
            size: [1.94, 1.48, 1.98],
            color: '$body',
            outline: 'none',
            repeat: { axis: 'length', step: 2.0 },
          },
          {
            kind: 'box',
            at: [0.97, 1.52, 0],
            size: [0.06, 1.44, 0.12],
            color: '$body',
            tone: 0.78,
            mirrorX: true,
            repeat: { axis: 'length', step: 2.0 },
          },
          {
            kind: 'box',
            at: [0, 2.28, 0],
            size: [2.04, 0.1, 1.98],
            color: '$trim',
            repeat: { axis: 'length', step: 2.0 },
          },
          // STRICTLY CLAMPED coal mound tucked neatly inside walls (width 1.54 m < 1.94 m walls!)
          {
            kind: 'prism',
            at: [0, 2.46, 0],
            size: [1.54, 0.32, 1.88],
            color: '$coal',
            outline: 'none',
            repeat: { axis: 'length', step: 2.0 },
          },
          // Cast-iron hand brake wheel mounted cleanly on side flank
          { kind: 'box', at: [1.0, 1.38, 0], size: [0.08, 0.44, 0.44], color: '$trim' },
          { kind: 'box', at: [1.02, 1.38, 0], size: [0.04, 0.36, 0.06], color: STEEL },
          { kind: 'box', at: [1.02, 1.38, 0], size: [0.04, 0.06, 0.36], color: STEEL },
        ],
      },
      buffer_stop: {
        slots: { rail: 0x3b3d4f, body: 0xd9383a, trim: IRON, glow: 0xff4d5e },
        attach: [
          // Twin bolted steel rail tracks along sleepers (fills 1x1 or 2x1 barrier cleanly!)
          {
            kind: 'box',
            at: [0.68, 0.11, 0],
            size: [0.1, 0.08, 1.94],
            color: STEEL,
            mirrorX: true,
            repeat: { axis: 'length', step: 2.0 },
          },
          // Heavy bolted steel A-frame trestle struts (explicit left & right bars!)
          {
            kind: 'bar',
            from: [-0.68, 0.14, -0.74],
            to: [-0.68, 1.06, 0.18],
            r: 0.065,
            color: '$trim',
          },
          {
            kind: 'bar',
            from: [0.68, 0.14, -0.74],
            to: [0.68, 1.06, 0.18],
            r: 0.065,
            color: '$trim',
          },
          {
            kind: 'bar',
            from: [-0.68, 0.14, 0.78],
            to: [-0.68, 1.06, 0.18],
            r: 0.065,
            color: '$trim',
          },
          {
            kind: 'bar',
            from: [0.68, 0.14, 0.78],
            to: [0.68, 1.06, 0.18],
            r: 0.065,
            color: '$trim',
          },
          // Red & cream striped timber/steel cross-beam + twin round hydraulic iron buffer pads
          {
            kind: 'box',
            at: [0, 1.04, 0.16],
            size: [1.96, 0.34, 0.24],
            color: '$body',
            outline: 'box',
          },
          { kind: 'box', at: [0, 1.04, 0.02], size: [0.62, 0.28, 0.04], color: CREAM },
          {
            kind: 'cyl',
            at: [0.64, 1.04, -0.06],
            rot: [90, 0, 0],
            size: [0.18, 0.22],
            color: '$trim',
            outline: 'smooth',
            mirrorX: true,
          },
          // Glowing red dead-end stop lantern & beacon strobe on top!
          { kind: 'box', at: [0, 1.32, 0.16], size: [0.18, 0.22, 0.18], color: '$trim' },
          { kind: 'glow', at: [0, 1.5, 0.16], size: [0.22, 0.22, 0.22], color: '$glow' },
          { kind: 'blink', at: [0, 1.66, 0.16], size: 0.18, color: '$glow' },
          { kind: 'halo', at: [0, 1.52, -0.14], size: 1.9, color: '$glow', nightK: 0.85 },
        ],
      },
    },
    parts: [
      // Grounded creosote rail sleeper bed repeated along length (width 1.94 m <= 2.12 m!)
      {
        kind: 'box',
        at: [0, 0.035, 0],
        size: [1.94, 0.07, 1.94],
        color: '$rail',
        outline: 'none',
        repeat: { axis: 'length', step: 2.0 },
      },
    ],
  },

  // =========================================================================
  // 16. Railway Signal Interlocking & Watch Kit ('terminal' | 'counter' | 'desk' | 'beacon', faceOpen, tileStep 2.0)
  // Default renders the steel interlocking control console base w/ glowing signal status LEDs (`signal_box_embankment` prefab!);
  // Skins: 'track_diagram' (+ tall backlit LED schematic board), 'watch_console', 'spotting_scope'
  // =========================================================================
  {
    id: 'signal_interlocking_kit',
    types: ['terminal', 'counter', 'desk', 'beacon'],
    faceOpen: true,
    tileStep: 2.0,
    tallDetail: true,
    slots: {
      base: 0x35374a,
      steel: 0x4b5066,
      wood: WALNUT,
      brass: 0xd4a441,
      green: 0x51cf66,
      red: 0xff4d5e,
      amber: 0xffb703,
      signText: 'MALLOW JCT',
    },
    skins: {
      track_diagram: {
        slots: {
          base: 0x2c2e40,
          steel: 0x454a5e,
          green: 0x51cf66,
          red: 0xff4d5e,
          amber: 0xffb703,
          signText: 'MALLOW JCT',
        },
        attach: [
          // Tall backlit railway interlocking schematic board rising cleanly atop the shared control console!
          {
            kind: 'box',
            at: [0, 1.62, 0.08],
            size: [1.74, 1.06, 0.24],
            color: '$base',
            outline: 'box',
          },
          // Schematic steel track lines + glowing RED/GREEN/AMBER route LEDs proud of board!
          { kind: 'box', at: [0, 1.72, -0.05], size: [1.5, 0.05, 0.02], color: STEEL },
          { kind: 'box', at: [0, 1.48, -0.05], size: [1.5, 0.05, 0.02], color: STEEL },
          {
            kind: 'bar',
            from: [-0.36, 1.48, -0.055],
            to: [0.22, 1.72, -0.055],
            r: 0.025,
            color: STEEL,
          },
          { kind: 'glow', at: [-0.58, 1.72, -0.065], size: [0.12, 0.12, 0.03], color: '$green' },
          { kind: 'glow', at: [-0.14, 1.72, -0.065], size: [0.12, 0.12, 0.03], color: '$green' },
          { kind: 'glow', at: [0.46, 1.72, -0.065], size: [0.12, 0.12, 0.03], color: '$red' },
          { kind: 'glow', at: [-0.46, 1.48, -0.065], size: [0.12, 0.12, 0.03], color: '$amber' },
          { kind: 'glow', at: [0.24, 1.48, -0.065], size: [0.12, 0.12, 0.03], color: '$red' },
          {
            kind: 'sign',
            at: [0, 2.02, -0.055],
            rot: [0, 180, 0],
            size: [1.26, 0.18],
            text: '$signText',
            color: CREAM,
            color2: '$steel',
          },
          { kind: 'halo', at: [0, 1.62, -0.34], size: 1.8, color: '$green', nightK: 0.78 },
        ],
      },
      watch_console: {
        slots: {
          base: 0x35374a,
          wood: WALNUT,
          steel: 0x4b5066,
          brass: 0xd4a441,
          green: 0x51cf66,
          amber: 0xffd475,
        },
        attach: [
          // Signalman oak dispatch top + brass telegraph key + vintage radio & emerald banker's lamp
          {
            kind: 'box',
            at: [0, 1.05, 0.02],
            size: [1.84, 0.08, 0.86],
            color: '$wood',
            outline: 'box',
          },
          {
            kind: 'box',
            at: [-0.28, 1.24, 0.16],
            rot: [-20, 0, 0],
            size: [0.96, 0.28, 0.34],
            color: '$steel',
            outline: 'box',
          },
          { kind: 'glow', at: [-0.54, 1.3, -0.02], size: [0.18, 0.1, 0.03], color: '$green' },
          { kind: 'glow', at: [-0.22, 1.3, -0.02], size: [0.22, 0.1, 0.03], color: '$amber' },
          { kind: 'box', at: [0.14, 1.13, -0.18], size: [0.24, 0.1, 0.16], color: '$brass' },
          {
            ref: 'kit_banker_lamp',
            at: [0.56, 1.09, 0.08],
            slots: { brass: '$brass', shade: 0x2a8f63, glow: '$amber' },
          },
          { kind: 'halo', at: [0.36, 1.38, -0.12], size: 1.6, color: '$amber', nightK: 0.75 },
        ],
      },
      spotting_scope: {
        slots: { base: 0x453b36, wood: WALNUT, brass: 0xd4a441, steel: STEEL },
        attach: [
          // Watch-tower pedestal-mounted gleaming brass spotting scope aiming out along front (-Z) + chart book!
          {
            kind: 'box',
            at: [-0.24, 1.24, 0],
            size: [0.12, 0.36, 0.12],
            color: '$brass',
            outline: 'box',
          },
          {
            kind: 'cyl',
            at: [-0.24, 1.48, -0.12],
            rot: [84, 0, 0],
            size: [0.075, 0.72],
            color: '$brass',
            outline: 'smooth',
          },
          {
            kind: 'cyl',
            at: [-0.24, 1.52, -0.46],
            rot: [84, 0, 0],
            size: [0.095, 0.12],
            color: '$brass',
            lift: 0.1,
          },
          { kind: 'box', at: [0.46, 1.12, -0.02], size: [0.38, 0.07, 0.28], color: CREAM },
        ],
      },
    },
    parts: [
      // Grounded base + FULL steel railway interlocking control console (default look!)
      {
        kind: 'box',
        at: [0, 0.03, 0],
        size: [1.8, 0.06, 0.92],
        color: '$base',
        outline: 'none',
      },
      {
        kind: 'box',
        at: [0.68, 0.52, 0.04],
        size: [0.16, 0.92, 0.44],
        color: '$steel',
        outline: 'box',
        mirrorX: true,
      },
      {
        kind: 'box',
        at: [0, 0.52, 0.12],
        size: [1.26, 0.88, 0.56],
        color: '$base',
        outline: 'box',
      },
      {
        kind: 'box',
        at: [0, 0.98, 0.02],
        size: [1.74, 0.18, 0.68],
        color: '$steel',
        outline: 'box',
      },
      // Front glowing interlocking status strip & brass lever switches (always visible!)
      { kind: 'glow', at: [-0.46, 0.98, -0.33], size: [0.22, 0.09, 0.02], color: '$green' },
      { kind: 'glow', at: [0, 0.98, -0.33], size: [0.22, 0.09, 0.02], color: '$amber' },
      { kind: 'glow', at: [0.46, 0.98, -0.33], size: [0.22, 0.09, 0.02], color: '$red' },
      { kind: 'box', at: [-0.36, 1.11, -0.14], size: [0.05, 0.12, 0.05], color: '$brass' },
      { kind: 'box', at: [0.36, 1.11, -0.14], size: [0.05, 0.12, 0.05], color: '$brass' },
    ],
  },

  // =========================================================================
  // 17. Depot Workshop & Guard Evac Kit ('pillar' | 'crate' | 'bench' | 'barrier', faceOpen, tileStep 2.0)
  // Skins: 'bus_lift', 'charger_cart', 'triage_cot', 'boom_barrier'
  // Keep <= 450 tris per 2m tile so pillar (tileCount = 3) stays <= 1350 tris!
  // =========================================================================
  {
    id: 'depot_workshop_kit',
    types: ['pillar', 'crate', 'bench', 'barrier'],
    faceOpen: true,
    tileStep: 2.0,
    tallDetail: true,
    slots: {
      base: 0x35394d,
      yellow: 0xf2c14e,
      steel: STEEL,
      blue: 0x3b6ea5,
      olive: GUARD,
      red: 0xe8413c,
      cream: CREAM,
      glow: 0x63e6be,
      signText: 'STOP',
    },
    skins: {
      bus_lift: {
        slots: {
          base: 0x323647,
          yellow: 0xf2c14e,
          steel: STEEL,
          red: 0xd9383a,
          glow: 0x51cf66,
          signText: 'SERVICE BAY',
        },
        attach: [
          // Bolted steel anchor footplates + tall twin-post hydraulic safety-yellow lift columns (3.34 m)
          {
            kind: 'box',
            at: [0.76, 0.08, 0],
            size: [0.34, 0.1, 0.42],
            color: '$base',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.76, 1.68, 0],
            size: [0.24, 3.24, 0.3],
            color: '$yellow',
            outline: 'box',
            mirrorX: true,
          },
          // Heavy overhead steel equalizer crossbeam + double-sided SERVICE BAY bay header signs
          {
            kind: 'box',
            at: [0, 3.28, 0],
            size: [1.84, 0.24, 0.28],
            color: '$base',
            outline: 'box',
          },
          {
            kind: 'sign',
            at: [0, 3.28, -0.155],
            rot: [0, 180, 0],
            size: [1.46, 0.2],
            text: '$signText',
            color: IRON,
            color2: '$yellow',
          },
          {
            kind: 'sign',
            at: [0, 3.28, 0.155],
            size: [1.46, 0.2],
            text: '$signText',
            color: IRON,
            color2: '$yellow',
          },
          // Hydraulic lift carriages & articulated swinging steel lift arms
          {
            kind: 'box',
            at: [0.6, 1.18, 0],
            size: [0.18, 0.48, 0.34],
            color: '$base',
            outline: 'box',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.58, 1.04, -0.24],
            rot: [0, 24, 0],
            size: [0.1, 0.09, 0.38],
            color: '$steel',
            mirrorX: true,
          },
          // Rolling red mechanics tool chest tucked inside left bay with gleaming chrome drawer pulls!
          {
            kind: 'box',
            at: [-0.26, 0.48, 0.12],
            size: [0.66, 0.84, 0.44],
            color: '$red',
            outline: 'box',
          },
          { kind: 'box', at: [-0.26, 0.92, 0.12], size: [0.68, 0.05, 0.46], color: IRON },
          { kind: 'box', at: [-0.26, 0.72, -0.11], size: [0.52, 0.04, 0.03], color: '$steel' },
          { kind: 'box', at: [-0.26, 0.52, -0.11], size: [0.52, 0.04, 0.03], color: '$steel' },
          { kind: 'box', at: [-0.26, 0.32, -0.11], size: [0.52, 0.04, 0.03], color: '$steel' },
          // Stacked heavy rubber bus tires on right bay steel rack + hydraulic control box
          {
            kind: 'cyl',
            at: [0.3, 0.19, 0.1],
            size: [0.26, 0.22],
            color: DK,
            outline: 'none',
          },
          {
            kind: 'cyl',
            at: [0.3, 0.41, 0.1],
            size: [0.26, 0.22],
            color: DK,
            outline: 'none',
          },
          { kind: 'box', at: [0.92, 1.44, -0.04], size: [0.12, 0.32, 0.2], color: '$base' },
          { kind: 'glow', at: [0.92, 1.52, -0.15], size: [0.06, 0.06, 0.02], color: '$glow' },
        ],
      },
      charger_cart: {
        slots: { base: 0x35394d, blue: 0x3b6ea5, yellow: 0xf2c14e, red: 0xe8413c, glow: 0xffe49e },
        attach: [
          // Heavy rolling industrial battery charger cart (Dot's moody battery!)
          { kind: 'box', at: [-0.52, 0.12, 0.26], size: [0.16, 0.2, 0.12], color: IRON },
          { kind: 'box', at: [-0.52, 0.12, -0.26], size: [0.16, 0.2, 0.12], color: IRON },
          { kind: 'box', at: [0.02, 0.12, 0.26], size: [0.16, 0.2, 0.12], color: IRON },
          { kind: 'box', at: [0.02, 0.12, -0.26], size: [0.16, 0.2, 0.12], color: IRON },
          {
            kind: 'box',
            at: [-0.26, 0.62, 0],
            size: [0.84, 0.88, 0.62],
            color: '$blue',
            outline: 'box',
          },
          { kind: 'box', at: [-0.26, 1.08, 0], size: [0.88, 0.08, 0.66], color: '$yellow' },
          // Glowing ammeter dial + tubular push handle
          { kind: 'glow', at: [-0.26, 0.88, -0.32], size: [0.38, 0.18, 0.03], color: '$glow' },
          { kind: 'box', at: [-0.74, 0.94, 0], size: [0.14, 0.06, 0.58], color: IRON },
          // Heavy bus battery box on right + RED (+) & BLACK (-) jumper cables draped across!
          {
            kind: 'box',
            at: [0.56, 0.28, 0],
            size: [0.54, 0.44, 0.48],
            color: IRON,
            outline: 'box',
          },
          { kind: 'box', at: [0.44, 0.54, -0.1], size: [0.08, 0.08, 0.08], color: '$red' },
          { kind: 'box', at: [0.68, 0.54, -0.1], size: [0.08, 0.08, 0.08], color: STEEL },
          {
            kind: 'bar',
            from: [0.16, 0.78, -0.14],
            to: [0.44, 0.54, -0.1],
            r: 0.026,
            color: '$red',
          },
          { kind: 'bar', from: [0.16, 0.72, 0.08], to: [0.68, 0.54, -0.1], r: 0.026, color: IRON },
        ],
      },
      triage_cot: {
        slots: {
          base: 0x35394d,
          olive: GUARD,
          cream: CREAM,
          red: 0xe8413c,
          steel: STEEL,
          glow: 0x9bf6ff,
        },
        attach: [
          // Guard evac field triage cot + pillow & blanket + IV drip stand + med supply crate!
          {
            kind: 'box',
            at: [0.64, 0.24, 0.28],
            size: [0.06, 0.42, 0.06],
            color: '$steel',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.64, 0.24, -0.28],
            size: [0.06, 0.42, 0.06],
            color: '$steel',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [-0.08, 0.48, 0],
            size: [1.56, 0.12, 0.76],
            color: '$olive',
            outline: 'box',
          },
          { kind: 'box', at: [-0.62, 0.58, 0], size: [0.34, 0.12, 0.54], color: '$cream' },
          { kind: 'box', at: [0.18, 0.56, 0], size: [0.92, 0.09, 0.72], color: 0x455e4a },
          // Stainless IV drip pole & glowing saline bag at head right
          { kind: 'box', at: [0.78, 1.02, 0.26], size: [0.05, 1.94, 0.05], color: '$steel' },
          { kind: 'box', at: [0.68, 1.96, 0.26], size: [0.24, 0.04, 0.04], color: '$steel' },
          { kind: 'glow', at: [0.6, 1.82, 0.26], size: [0.12, 0.22, 0.08], color: '$glow' },
          // White & red-cross steel medical crate tucked cleanly beneath cot
          {
            kind: 'box',
            at: [-0.14, 0.2, 0],
            size: [0.54, 0.28, 0.42],
            color: '$cream',
            outline: 'box',
          },
          { kind: 'box', at: [-0.14, 0.2, -0.22], size: [0.18, 0.06, 0.02], color: '$red' },
          { kind: 'box', at: [-0.14, 0.2, -0.22], size: [0.06, 0.18, 0.02], color: '$red' },
        ],
      },
      boom_barrier: {
        slots: {
          base: 0x3b3d4a,
          olive: GUARD,
          yellow: 0xf2c14e,
          red: 0xe8413c,
          cream: CREAM,
          signText: 'STOP',
        },
        attach: [
          // Guard checkpoint motorized boom gate stanchion (left) + catch fork (right)
          {
            kind: 'box',
            at: [-0.68, 0.62, 0],
            size: [0.42, 1.16, 0.46],
            color: '$yellow',
            outline: 'box',
          },
          { kind: 'box', at: [-0.68, 0.34, -0.24], size: [0.34, 0.42, 0.03], color: '$olive' },
          { kind: 'glow', at: [-0.68, 1.28, 0], size: [0.16, 0.16, 0.16], color: '$red' },
          { kind: 'blink', at: [-0.68, 1.4, 0], size: 0.16, color: '$red' },
          // Catch fork rest post on far right (+0.78)
          {
            kind: 'box',
            at: [0.78, 0.5, 0],
            size: [0.1, 0.92, 0.12],
            color: '$base',
            outline: 'box',
          },
          // Red & cream striped horizontal boom barrier arm spanning cleanly between stanchion & fork!
          {
            kind: 'box',
            at: [0.08, 0.94, 0],
            size: [1.66, 0.13, 0.1],
            color: '$cream',
            outline: 'box',
          },
          { kind: 'box', at: [-0.34, 0.94, 0], size: [0.24, 0.14, 0.11], color: '$red' },
          { kind: 'box', at: [0.12, 0.94, 0], size: [0.24, 0.14, 0.11], color: '$red' },
          { kind: 'box', at: [0.56, 0.94, 0], size: [0.24, 0.14, 0.11], color: '$red' },
          {
            kind: 'sign',
            at: [0.12, 0.94, -0.065],
            rot: [0, 180, 0],
            size: [0.34, 0.24],
            text: '$signText',
            color: CREAM,
            color2: '$red',
          },
        ],
      },
    },
    parts: [
      {
        kind: 'box',
        at: [0, 0.03, 0],
        size: [1.82, 0.06, 0.94],
        color: '$base',
        outline: 'none',
      },
    ],
  },
];
