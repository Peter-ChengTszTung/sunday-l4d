// Pilot composable prop blueprints demonstrating sub-model composition (`ref`),
// relative placement (`onTopOf`, `anchor`, `mirrorX`), `LookKit` hooks, and swappable skins.
import type { PropBlueprint } from './schema';

const DK = 0x2b2540;
const STEEL = 0x8f93a8;
const CREAM = 0xfff1e0;

export const PROP_BLUEPRINTS: PropBlueprint[] = [
  // 1. Modular Van ('van' 3x1 or 2x1, PROP_TOP = 1.75 m)
  // Skins swap paint, stripe, signage, AND optional roof attachments (lightbar / roof rack).
  {
    id: 'van_kit',
    types: ['van'],
    slots: {
      body: CREAM,
      stripe: 0x4f7fe0,
      glass: DK,
      bumper: STEEL,
      headlight: 0xffe9b8,
      taillight: 0xe8413c,
      signText: 'DELIVERY',
    },
    anchors: {
      roofFront: [0, 1.54, 0.72],
      roofMid: [0, 1.54, -0.2],
    },
    skins: {
      ambulance: {
        extends: 'emergency',
        slots: { body: CREAM, stripe: 0xe8413c, signText: 'AMBULANCE' },
        attach: [
          {
            ref: 'kit_lightbar',
            anchor: 'roofFront',
            slots: { left: 0xe8413c, right: 0xe8413c, mid: CREAM },
          },
          {
            kind: 'box',
            at: [0.87, 1.05, -0.45],
            size: [0.03, 0.34, 0.1],
            color: '$stripe',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.87, 1.05, -0.45],
            size: [0.03, 0.1, 0.34],
            color: '$stripe',
            mirrorX: true,
          },
        ],
      },
      police: {
        slots: { body: 0x2b3352, stripe: 0xfff1e0, signText: 'POLICE' },
        attach: [
          {
            ref: 'kit_lightbar',
            anchor: 'roofFront',
            slots: { left: 0xe8413c, right: 0x4fd4f0, mid: CREAM },
          },
        ],
      },
      dreamwell: {
        extends: 'dreamwell',
        slots: { body: 0xf4eefc, stripe: 0xd6457f, signText: 'DREAMWELL' },
        attach: [
          { ref: 'kit_roof_rack', anchor: 'roofMid', slots: { rail: 0x6a2a86 } },
          {
            kind: 'sign',
            at: [0.87, 1.06, -0.35],
            rot: [0, 90, 0],
            size: [1.5, 0.32],
            text: '$signText',
            color: 0xf4eefc,
            color2: 0x6a2a86,
          },
          {
            kind: 'sign',
            at: [-0.87, 1.06, -0.35],
            rot: [0, -90, 0],
            size: [1.5, 0.32],
            text: '$signText',
            color: 0xf4eefc,
            color2: 0x6a2a86,
          },
        ],
      },
      delivery: {
        slots: { body: 0xf2d06b, stripe: 0xd96b27, signText: 'FRESH' },
        attach: [{ ref: 'kit_roof_rack', anchor: 'roofMid' }],
      },
    },
    parts: [
      // Lower chassis & cargo body (3.6 m long x 1.72 m wide, stays inside 4x2 m minimum van box)
      {
        id: 'chassis',
        kind: 'box',
        at: [0, 0.56, 0],
        size: [1.72, 0.56, 3.6],
        color: '$body',
        outline: 'box',
      },
      {
        id: 'upper',
        kind: 'box',
        onTopOf: 'chassis',
        at: [0, 0, -0.18],
        size: [1.68, 0.7, 3.2],
        color: '$body',
        outline: 'box',
      },
      {
        id: 'hood',
        kind: 'box',
        onTopOf: 'chassis',
        at: [0, 0, 1.56],
        size: [1.66, 0.24, 0.44],
        color: '$body',
        tone: 0.94,
        outline: 'box',
      },
      // Accent stripe along both sides
      { kind: 'box', at: [0, 0.76, -0.15], size: [1.74, 0.14, 3.24], color: '$stripe' },
      // Windshield + side cab windows
      { kind: 'box', at: [0, 1.24, 1.43], size: [1.46, 0.42, 0.06], color: '$glass' },
      {
        kind: 'box',
        at: [0.85, 1.24, 1.04],
        size: [0.04, 0.38, 0.62],
        color: '$glass',
        mirrorX: true,
      },
      // Front & rear bumpers
      {
        kind: 'box',
        at: [0, 0.36, 1.82],
        size: [1.76, 0.18, 0.12],
        color: '$bumper',
        outline: 'box',
      },
      {
        kind: 'box',
        at: [0, 0.36, -1.82],
        size: [1.76, 0.18, 0.12],
        color: '$bumper',
        outline: 'box',
      },
      // Headlights & taillights
      {
        kind: 'glow',
        at: [0.58, 0.68, 1.82],
        size: [0.26, 0.14, 0.05],
        color: '$headlight',
        mirrorX: true,
      },
      {
        kind: 'glow',
        at: [0.62, 0.68, -1.82],
        size: [0.22, 0.18, 0.05],
        color: '$taillight',
        mirrorX: true,
      },
      // Front & rear axles composed from kit_wheel_pair
      { ref: 'kit_wheel_pair', at: [0, 0, 1.15] },
      { ref: 'kit_wheel_pair', at: [0, 0, -1.15] },
    ],
  },

  // 2. Skinnable Vending / Kiosk Machine ('terminal' or 'gen', auto-fits PROP_TOP)
  {
    id: 'vending_kit',
    types: ['terminal', 'gen'],
    faceOpen: true,
    fitHeight: true,
    slots: {
      body: 0xe8413c,
      trim: DK,
      glass: 0x3b4d6b,
      glow: 0xffe2a0,
      accent: 0xffd43b,
      signText: 'SNOOZLE',
    },
    skins: {
      coffee: {
        slots: {
          body: 0x6e4736,
          trim: 0x2b2540,
          glow: 0xf39a4d,
          accent: 0xfff1e0,
          signText: 'ROAST',
        },
      },
      snacks: {
        slots: {
          body: 0x4f7fe0,
          trim: 0x2b2540,
          glow: 0x9bf6ff,
          accent: 0xffd43b,
          signText: 'SNACKS',
        },
      },
      meds: {
        extends: 'dreamwell',
        slots: {
          body: 0xf4eefc,
          trim: 0x6a2a86,
          glow: 0x63e6be,
          accent: 0xd6457f,
          signText: 'PHARMA',
        },
      },
    },
    parts: [
      {
        id: 'plinth',
        kind: 'box',
        at: [0, 0.08, 0],
        size: [1.14, 0.16, 0.84],
        color: '$trim',
        outline: 'box',
      },
      {
        id: 'cabinet',
        kind: 'box',
        onTopOf: 'plinth',
        size: [1.1, 1.64, 0.8],
        color: '$body',
        outline: 'box',
      },
      // Illuminated front display bay (-z is front for faceOpen blueprints)
      { kind: 'box', at: [-0.12, 1.06, -0.41], size: [0.68, 0.92, 0.04], color: '$glass' },
      { kind: 'glow', at: [-0.12, 1.06, -0.425], size: [0.6, 0.82, 0.02], color: '$glow' },
      // Shelf rows inside window
      { kind: 'box', at: [-0.12, 1.24, -0.43], size: [0.58, 0.04, 0.03], color: '$trim' },
      { kind: 'box', at: [-0.12, 0.98, -0.43], size: [0.58, 0.04, 0.03], color: '$trim' },
      // Keypad & coin slot on right flank
      { kind: 'box', at: [0.38, 1.06, -0.41], size: [0.22, 0.42, 0.04], color: '$trim' },
      { kind: 'glow', at: [0.38, 1.18, -0.435], size: [0.14, 0.08, 0.02], color: '$accent' },
      // Dispenser chute near bottom
      { kind: 'box', at: [-0.04, 0.38, -0.41], size: [0.76, 0.24, 0.05], color: '$trim' },
      // Header sign & subtle night halo
      {
        kind: 'sign',
        at: [0, 1.66, -0.415],
        rot: [0, 180, 0],
        size: [0.96, 0.22],
        text: '$signText',
        color: '$accent',
        color2: '$trim',
      },
      { kind: 'halo', at: [0, 1.1, -0.58], size: 1.1, color: '$glow', nightK: 0.45 },
    ],
  },

  // 3. Modular Workstation Desk ('desk' 2x1, PROP_TOP = 0.8 m; small tabletop accessories sit inside thin sightlines)
  {
    id: 'desk_kit',
    types: ['desk'],
    faceOpen: true,
    slots: {
      body: 0xc89d6c,
      trim: DK,
      accent: 0x4fd4f0,
      metal: STEEL,
      signText: 'DESK',
    },
    anchors: {
      topCenter: [0, 0.78, 0],
      topLeft: [-0.75, 0.78, 0.05],
      topRight: [0.75, 0.78, 0.05],
    },
    skins: {
      office: {
        slots: { body: 0xd8cfc0, trim: 0x4b4566, accent: 0x4fd4f0 },
        attach: [
          { ref: 'kit_monitor', anchor: 'topCenter', slots: { frame: '$trim', screen: '$accent' } },
        ],
      },
      executive: {
        extends: 'executive',
        slots: { body: 0x6e4736, trim: 0x4e2666, accent: 0xe3b23a },
        attach: [
          {
            kind: 'box',
            anchor: 'topCenter',
            at: [0, 0.01, -0.1],
            size: [0.9, 0.02, 0.46],
            color: '$trim',
          },
          { ref: 'kit_desk_lamp', anchor: 'topRight', slots: { metal: '$accent', glow: 0xffe2a0 } },
        ],
      },
      reception: {
        extends: 'dreamwell',
        slots: { body: 0xf4eefc, trim: 0x6a2a86, accent: 0xd6457f, signText: 'CHECK IN' },
        attach: [
          {
            kind: 'box',
            anchor: 'topCenter',
            at: [0, 0.14, -0.32],
            size: [1.7, 0.28, 0.1],
            color: '$trim',
            outline: 'box',
          },
          {
            kind: 'sign',
            anchor: 'topCenter',
            at: [0, 0.15, -0.38],
            rot: [0, 180, 0],
            size: [1.1, 0.18],
            text: '$signText',
            color: 0xf4eefc,
            color2: 0x6a2a86,
          },
        ],
      },
      lab: {
        slots: { body: 0xd9e4ec, trim: 0x2b6e78, accent: 0x63e6be },
        attach: [
          { ref: 'kit_monitor', anchor: 'topLeft', slots: { frame: '$trim', screen: '$accent' } },
          {
            kind: 'box',
            anchor: 'topRight',
            at: [0, 0.12, 0],
            size: [0.46, 0.24, 0.36],
            color: '$trim',
            outline: 'box',
          },
          {
            kind: 'glow',
            anchor: 'topRight',
            at: [0, 0.16, -0.19],
            size: [0.34, 0.08, 0.02],
            color: '$accent',
          },
        ],
      },
    },
    parts: [
      // Legs & drawer pedestal
      {
        id: 'leg_l',
        kind: 'box',
        at: [-1.12, 0.36, 0],
        size: [0.1, 0.72, 0.84],
        color: '$trim',
        outline: 'box',
      },
      {
        id: 'pedestal',
        kind: 'box',
        at: [0.92, 0.36, 0],
        size: [0.54, 0.72, 0.84],
        color: '$body',
        tone: 0.88,
        outline: 'box',
      },
      { kind: 'box', at: [0.92, 0.52, -0.43], size: [0.44, 0.16, 0.02], color: '$trim' },
      { kind: 'box', at: [0.92, 0.24, -0.43], size: [0.44, 0.28, 0.02], color: '$trim' },
      // Modesty panel & desktop
      {
        kind: 'box',
        at: [-0.14, 0.42, 0.36],
        size: [1.74, 0.54, 0.06],
        color: '$body',
        tone: 0.84,
      },
      {
        id: 'top',
        kind: 'box',
        onTopOf: 'pedestal',
        at: [-0.04, 0, 0],
        size: [2.46, 0.06, 0.94],
        color: '$body',
        outline: 'box',
      },
    ],
  },
];
