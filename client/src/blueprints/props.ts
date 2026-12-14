// Pilot composable prop blueprints demonstrating sub-model composition (`ref`),
// relative placement (`onTopOf`, `anchor`, `mirrorX`), `LookKit` hooks, and swappable skins.
import type { PropBlueprint } from './schema';
import { CH1_BLUEPRINTS } from './ch1';
import { CH1_V2_BLUEPRINTS } from './ch1_v2';
import { URBAN_BLUEPRINTS } from './urban';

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
            at: [0.848, 1.05, -0.45],
            size: [0.02, 0.34, 0.1],
            color: '$stripe',
            mirrorX: true,
          },
          {
            kind: 'box',
            at: [0.852, 1.05, -0.45],
            size: [0.02, 0.1, 0.34],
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
          // Crisp dual-pod lightbar fairing collar & rear blue/red traffic-advisor strobe bar
          {
            kind: 'box',
            anchor: 'roofFront',
            at: [0, 0.02, 0],
            size: [1.14, 0.04, 0.26],
            color: DK,
          },
          { kind: 'glow', at: [-0.36, 1.58, -1.72], size: [0.3, 0.07, 0.04], color: 0xe8413c },
          { kind: 'glow', at: [0.36, 1.58, -1.72], size: [0.3, 0.07, 0.04], color: 0x4fd4f0 },
          // Heavy front police push-bumper ram bars
          {
            kind: 'box',
            at: [0.36, 0.56, 1.91],
            size: [0.08, 0.44, 0.08],
            color: DK,
            outline: 'box',
            mirrorX: true,
          },
          { kind: 'box', at: [0, 0.72, 1.91], size: [0.84, 0.06, 0.08], color: DK },
          { kind: 'box', at: [0, 0.52, 1.91], size: [0.84, 0.06, 0.08], color: DK },
          // Crisp POLICE side flank signs
          {
            kind: 'sign',
            at: [0.87, 1.06, -0.35],
            rot: [0, 90, 0],
            size: [1.38, 0.28],
            text: '$signText',
            color: CREAM,
            color2: 0x2b3352,
          },
          {
            kind: 'sign',
            at: [-0.87, 1.06, -0.35],
            rot: [0, -90, 0],
            size: [1.38, 0.28],
            text: '$signText',
            color: CREAM,
            color2: 0x2b3352,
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
      // Windshield + frame A-pillars + brow visor + wipers + side cab windows & wing mirrors
      { kind: 'box', at: [0, 1.24, 1.43], size: [1.46, 0.42, 0.06], color: '$glass' },
      { kind: 'box', at: [0, 1.48, 1.46], size: [1.64, 0.07, 0.12], color: DK },
      {
        kind: 'box',
        at: [0.78, 1.24, 1.44],
        size: [0.09, 0.46, 0.08],
        color: DK,
        mirrorX: true,
      },
      {
        kind: 'box',
        at: [-0.32, 1.06, 1.47],
        rot: [0, 0, 18],
        size: [0.36, 0.03, 0.02],
        color: DK,
      },
      { kind: 'box', at: [0.28, 1.06, 1.47], rot: [0, 0, 18], size: [0.36, 0.03, 0.02], color: DK },
      {
        kind: 'box',
        at: [0.85, 1.24, 1.04],
        size: [0.04, 0.38, 0.62],
        color: '$glass',
        mirrorX: true,
      },
      {
        kind: 'box',
        at: [0.92, 1.18, 1.32],
        size: [0.14, 0.18, 0.08],
        color: DK,
        mirrorX: true,
      },
      // Rear cargo door windows & center seam
      {
        kind: 'box',
        at: [0.4, 1.24, -1.78],
        size: [0.62, 0.36, 0.04],
        color: '$glass',
        mirrorX: true,
      },
      { kind: 'box', at: [0, 1.02, -1.8], size: [0.04, 0.96, 0.03], color: DK },
      // Sculpted dark wheel-arch fender eyebrows hugging front & rear wheel wells
      {
        kind: 'box',
        at: [0.87, 0.66, 1.15],
        size: [0.06, 0.09, 0.78],
        color: DK,
        mirrorX: true,
      },
      {
        kind: 'box',
        at: [0.87, 0.45, 1.54],
        size: [0.06, 0.36, 0.08],
        color: DK,
        mirrorX: true,
      },
      {
        kind: 'box',
        at: [0.87, 0.45, 0.76],
        size: [0.06, 0.36, 0.08],
        color: DK,
        mirrorX: true,
      },
      {
        kind: 'box',
        at: [0.87, 0.66, -1.15],
        size: [0.06, 0.09, 0.78],
        color: DK,
        mirrorX: true,
      },
      {
        kind: 'box',
        at: [0.87, 0.45, -0.76],
        size: [0.06, 0.36, 0.08],
        color: DK,
        mirrorX: true,
      },
      {
        kind: 'box',
        at: [0.87, 0.45, -1.54],
        size: [0.06, 0.36, 0.08],
        color: DK,
        mirrorX: true,
      },
      // Recessed front radiator grille with crisp horizontal metallic slats
      { kind: 'box', at: [0, 0.62, 1.81], size: [0.84, 0.26, 0.04], color: DK },
      { kind: 'box', at: [0, 0.68, 1.835], size: [0.76, 0.035, 0.02], color: '$bumper' },
      { kind: 'box', at: [0, 0.6, 1.835], size: [0.76, 0.035, 0.02], color: '$bumper' },
      { kind: 'box', at: [0, 0.52, 1.835], size: [0.76, 0.035, 0.02], color: '$bumper' },
      // Front & rear bumpers with over-riders
      {
        kind: 'box',
        at: [0, 0.36, 1.82],
        size: [1.76, 0.18, 0.12],
        color: '$bumper',
        outline: 'box',
      },
      {
        kind: 'box',
        at: [0.48, 0.4, 1.88],
        size: [0.1, 0.2, 0.06],
        color: DK,
        mirrorX: true,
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

  // 3. Modular Workstation Desk ('desk' 2x1 or compact 1x1 via fitWidth, PROP_TOP = 0.8 m)
  {
    id: 'desk_kit',
    types: ['desk'],
    faceOpen: true,
    fitWidth: true,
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
      guard_field: {
        extends: 'guard',
        slots: { body: 0x5f6b3f, trim: DK, accent: 0x63e6be, metal: STEEL, signText: 'GUARD OPS' },
        attach: [
          {
            ref: 'kit_monitor',
            anchor: 'topLeft',
            slots: { frame: '$trim', screen: '$accent' },
          },
          {
            kind: 'box',
            anchor: 'topRight',
            at: [-0.25, 0.02, 0],
            size: [0.74, 0.03, 0.52],
            color: 0xe6dec8,
          },
          {
            ref: 'kit_desk_lamp',
            anchor: 'topRight',
            at: [0.22, 0, 0.1],
            slots: { metal: 0x5f6b3f, glow: 0xffe4a0 },
          },
        ],
      },
      diner_table: {
        slots: { body: CREAM, trim: STEEL, accent: 0xe8413c, metal: STEEL },
        attach: [
          {
            kind: 'box',
            anchor: 'topCenter',
            at: [0, 0.015, 0],
            size: [2.4, 0.03, 0.88],
            color: CREAM,
          },
          {
            kind: 'cyl',
            anchor: 'topCenter',
            at: [-0.36, 0.1, 0],
            size: [0.05, 0.2],
            color: 0xe8413c,
            outline: 'smooth',
          },
          {
            kind: 'cyl',
            anchor: 'topCenter',
            at: [-0.22, 0.09, 0.06],
            size: [0.045, 0.18],
            color: 0xffd43b,
            outline: 'smooth',
          },
          {
            kind: 'box',
            anchor: 'topCenter',
            at: [0.22, 0.08, -0.04],
            size: [0.18, 0.16, 0.12],
            color: STEEL,
            outline: 'box',
          },
        ],
      },
      library_table: {
        slots: { body: 0x6e4736, trim: 0x3b261d, accent: 0x2a8f63, metal: 0xd4a441 },
        attach: [
          {
            ref: 'kit_banker_lamp',
            anchor: 'topCenter',
            at: [0, 0, 0.04],
            slots: { brass: 0xd4a441, shade: 0x2a8f63, glow: 0xffe8a3 },
          },
          {
            kind: 'box',
            anchor: 'topLeft',
            at: [0.06, 0.04, -0.04],
            size: [0.34, 0.08, 0.26],
            color: 0xb5524f,
            outline: 'box',
          },
          {
            kind: 'box',
            anchor: 'topRight',
            at: [-0.08, 0.04, 0],
            rot: [0, 14, 0],
            size: [0.32, 0.08, 0.24],
            color: 0x3f7cc4,
            outline: 'box',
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

  // 4. Modular Car ('car' 2x1, PROP_TOP = 1.62 m)
  {
    id: 'car_kit',
    types: ['car'],
    slots: {
      body: 0x7fb3e6,
      trim: 0xfff1e0,
      glass: DK,
      bumper: STEEL,
      headlight: 0xffe9b8,
      taillight: 0xe8413c,
      signText: 'TAXI',
    },
    anchors: {
      roof: [0, 1.38, -0.08],
    },
    skins: {
      taxi: {
        slots: { body: 0xffd43b, trim: DK, signText: 'TAXI' },
        attach: [
          {
            kind: 'box',
            anchor: 'roof',
            at: [0, 0.08, 0],
            size: [0.58, 0.16, 0.22],
            color: 0xffd43b,
            outline: 'box',
          },
          {
            kind: 'glow',
            anchor: 'roof',
            at: [0, 0.08, 0.115],
            size: [0.48, 0.1, 0.02],
            color: 0xfff1e0,
          },
        ],
      },
      police: {
        slots: { body: 0x2b3352, trim: CREAM },
        attach: [
          {
            ref: 'kit_lightbar',
            anchor: 'roof',
            slots: { left: 0xe8413c, right: 0x4fd4f0, mid: CREAM },
          },
          { kind: 'box', at: [0, 0.64, -0.05], size: [1.66, 0.38, 1.35], color: '$trim' },
        ],
      },
      dreamwell: {
        extends: 'dreamwell',
        slots: { body: 0xf4eefc, trim: 0xd6457f, signText: 'DREAMWELL' },
        attach: [
          { kind: 'box', at: [0, 0.62, 0], size: [1.66, 0.1, 3.22], color: '$trim' },
          {
            kind: 'box',
            anchor: 'roof',
            at: [0, 0.08, 0],
            size: [0.7, 0.14, 0.22],
            color: 0x6a2a86,
            outline: 'box',
          },
        ],
      },
      rust: {
        slots: { body: 0x8a6a4c, trim: 0x5f6b3f, bumper: 0x4a4654 },
      },
    },
    parts: [
      {
        id: 'lower',
        kind: 'box',
        at: [0, 0.56, 0],
        size: [1.64, 0.48, 3.44],
        color: '$body',
        outline: 'box',
      },
      {
        id: 'cabin',
        kind: 'box',
        onTopOf: 'lower',
        at: [0, 0, -0.1],
        size: [1.5, 0.58, 1.76],
        color: '$body',
        tone: 0.96,
        outline: 'box',
      },
      // Windshield, rear glass, side windows
      { kind: 'box', at: [0, 1.08, 0.8], size: [1.34, 0.42, 0.06], color: '$glass' },
      { kind: 'box', at: [0, 1.08, -1.0], size: [1.34, 0.42, 0.06], color: '$glass' },
      {
        kind: 'box',
        at: [0.76, 1.08, -0.1],
        size: [0.04, 0.38, 1.48],
        color: '$glass',
        mirrorX: true,
      },
      // Bumpers & lights
      {
        kind: 'box',
        at: [0, 0.36, 1.76],
        size: [1.68, 0.16, 0.12],
        color: '$bumper',
        outline: 'box',
      },
      {
        kind: 'box',
        at: [0, 0.36, -1.76],
        size: [1.68, 0.16, 0.12],
        color: '$bumper',
        outline: 'box',
      },
      {
        kind: 'glow',
        at: [0.54, 0.62, 1.74],
        size: [0.24, 0.14, 0.05],
        color: '$headlight',
        mirrorX: true,
      },
      {
        kind: 'glow',
        at: [0.54, 0.62, -1.74],
        size: [0.24, 0.14, 0.05],
        color: '$taillight',
        mirrorX: true,
      },
      // Wheels (uniformly scaled so tires stay circular and flush on y = 0)
      { ref: 'kit_wheel_pair', at: [0, 0, 1.05], scale: 0.92 },
      { ref: 'kit_wheel_pair', at: [0, 0, -1.05], scale: 0.92 },
    ],
  },

  // 5. Skinnable Service Counter ('counter', faceOpen: true, PROP_TOP = 1.14 m)
  {
    id: 'counter_kit',
    types: ['counter'],
    faceOpen: true,
    tileStep: 2.0,
    slots: {
      body: 0xd9a877,
      top: CREAM,
      trim: DK,
      accent: 0xe8413c,
      signText: 'ORDER HERE',
    },
    anchors: {
      top: [0, 1.04, 0],
    },
    skins: {
      diner: {
        slots: { body: 0x5ff2e0, top: CREAM, trim: 0x2fa89c, accent: 0xe8413c, signText: 'DINER' },
        attach: [
          { kind: 'box', at: [0, 0.56, -0.44], size: [1.74, 0.1, 0.04], color: '$accent' },
          {
            kind: 'cyl',
            anchor: 'top',
            at: [-0.45, 0.08, 0],
            size: [0.08, 0.16],
            color: '$accent',
            outline: 'smooth',
          },
          {
            kind: 'cyl',
            anchor: 'top',
            at: [-0.25, 0.07, 0.06],
            size: [0.07, 0.14],
            color: 0xffd43b,
            outline: 'smooth',
          },
        ],
      },
      pharmacy: {
        extends: 'dreamwell',
        slots: {
          body: 0xf4eefc,
          top: 0xd8c6ff,
          trim: 0x6a2a86,
          accent: 0x63e6be,
          signText: 'PHARMACY',
        },
        attach: [
          {
            kind: 'sign',
            at: [0, 0.62, -0.44],
            rot: [0, 180, 0],
            size: [1.2, 0.24],
            text: '$signText',
            color: 0xf4eefc,
            color2: 0x6a2a86,
          },
        ],
      },
      industrial: {
        extends: 'industrial',
        slots: { body: 0x5f5c78, top: STEEL, trim: DK, accent: 0xf2c14e },
        attach: [{ kind: 'box', at: [0, 0.22, -0.44], size: [1.74, 0.12, 0.04], color: '$accent' }],
      },
    },
    parts: [
      { id: 'kick', kind: 'box', at: [0, 0.07, 0.04], size: [1.74, 0.14, 0.74], color: '$trim' },
      {
        id: 'base',
        kind: 'box',
        onTopOf: 'kick',
        at: [0, 0, -0.02],
        size: [1.76, 0.82, 0.82],
        color: '$body',
        outline: 'box',
      },
      {
        id: 'slab',
        kind: 'box',
        onTopOf: 'base',
        at: [0, 0, -0.04],
        size: [1.86, 0.08, 0.94],
        color: '$top',
        outline: 'box',
      },
      {
        kind: 'box',
        at: [0.84, 0.56, -0.42],
        size: [0.06, 0.8, 0.04],
        color: '$trim',
        mirrorX: true,
      },
    ],
  },

  // 6. Skinnable Tall Shelving Unit ('shelf', faceOpen: true, PROP_TOP = 2.25 m)
  {
    id: 'shelf_kit',
    types: ['shelf'],
    faceOpen: true,
    tileStep: 2.0,
    slots: {
      frame: DK,
      shelf: STEEL,
      stock1: 0xff8fa3,
      stock2: 0x74c0fc,
      stock3: 0xffd43b,
    },
    skins: {
      warehouse: {
        extends: 'industrial',
        slots: {
          frame: 0x3f5560,
          shelf: 0x8f93a8,
          stock1: 0xc89d6c,
          stock2: 0xb5894f,
          stock3: 0xf2c14e,
        },
      },
      library: {
        slots: {
          frame: 0x6e4736,
          shelf: 0x8a5f3f,
          stock1: 0xb5524f,
          stock2: 0x3f7cc4,
          stock3: 0x4fa36a,
        },
      },
      pharmacy: {
        extends: 'dreamwell',
        slots: {
          frame: 0x6a2a86,
          shelf: 0xf4eefc,
          stock1: 0x63e6be,
          stock2: 0xb9a6ee,
          stock3: 0xd6457f,
        },
      },
    },
    parts: [
      {
        kind: 'box',
        at: [0.82, 1.08, 0],
        size: [0.08, 2.16, 0.72],
        color: '$frame',
        outline: 'box',
        mirrorX: true,
      },
      { kind: 'box', at: [0, 1.08, 0.34], size: [1.68, 2.16, 0.05], color: '$frame' },
      { kind: 'box', at: [0, 0.14, 0], size: [1.64, 0.06, 0.68], color: '$shelf' },
      { kind: 'box', at: [0, 0.74, 0], size: [1.64, 0.06, 0.68], color: '$shelf' },
      { kind: 'box', at: [0, 1.34, 0], size: [1.64, 0.06, 0.68], color: '$shelf' },
      { kind: 'box', at: [0, 1.94, 0], size: [1.64, 0.06, 0.68], color: '$shelf' },
      { kind: 'box', at: [0, 2.16, 0], size: [1.72, 0.08, 0.74], color: '$frame', outline: 'box' },
      {
        kind: 'box',
        at: [-0.46, 0.42, -0.02],
        size: [0.46, 0.48, 0.48],
        color: '$stock1',
        outline: 'box',
      },
      {
        kind: 'box',
        at: [0.22, 0.38, -0.02],
        size: [0.62, 0.4, 0.48],
        color: '$stock2',
        outline: 'box',
      },
      {
        kind: 'box',
        at: [-0.36, 1.0, -0.02],
        size: [0.6, 0.44, 0.46],
        color: '$stock3',
        outline: 'box',
      },
      {
        kind: 'box',
        at: [0.42, 0.98, -0.02],
        size: [0.44, 0.4, 0.46],
        color: '$stock1',
        outline: 'box',
      },
      {
        kind: 'box',
        at: [-0.1, 1.6, -0.02],
        size: [0.84, 0.44, 0.46],
        color: '$stock2',
        outline: 'box',
      },
    ],
  },

  // 7. Skinnable Control / Telemetry Console ('terminal' or 'gen', faceOpen + fitHeight)
  {
    id: 'console_kit',
    types: ['terminal', 'gen'],
    faceOpen: true,
    fitHeight: true,
    slots: {
      body: 0x3b335c,
      trim: DK,
      accent: 0x4fd4f0,
      glow: 0x63e6be,
      signText: 'CONTROL',
    },
    skins: {
      reactor: {
        extends: 'dreamwell',
        slots: {
          body: 0x2c2340,
          trim: 0x6a2a86,
          accent: 0xf39a4d,
          glow: 0x5ff2e0,
          signText: 'HX-9 CORE',
        },
      },
      industrial: {
        extends: 'industrial',
        slots: { body: 0x5f6b3f, trim: DK, accent: 0xf2c14e, glow: 0xffd43b, signText: 'POWER' },
      },
      alert: {
        slots: {
          body: 0x2b2540,
          trim: 0x1a1226,
          accent: 0xff4d5e,
          glow: 0xff4d5e,
          signText: 'ALERT',
        },
        attach: [{ kind: 'blink', at: [0, 1.9, 0], size: 0.22, color: 0xff4d5e }],
      },
    },
    parts: [
      {
        id: 'plinth',
        kind: 'box',
        at: [0, 0.1, 0],
        size: [1.46, 0.2, 0.92],
        color: '$trim',
        outline: 'box',
      },
      {
        id: 'desk',
        kind: 'box',
        onTopOf: 'plinth',
        size: [1.4, 0.78, 0.86],
        color: '$body',
        outline: 'box',
      },
      {
        kind: 'box',
        at: [0, 1.02, -0.22],
        rot: [22, 0, 0],
        size: [1.32, 0.12, 0.42],
        color: '$trim',
        outline: 'box',
      },
      {
        kind: 'glow',
        at: [-0.36, 1.08, -0.24],
        rot: [22, 0, 0],
        size: [0.32, 0.04, 0.14],
        color: '$accent',
      },
      {
        kind: 'glow',
        at: [0.36, 1.08, -0.24],
        rot: [22, 0, 0],
        size: [0.22, 0.04, 0.14],
        color: '$glow',
      },
      {
        id: 'hood',
        kind: 'box',
        onTopOf: 'desk',
        at: [0, 0, 0.14],
        size: [1.38, 0.82, 0.56],
        color: '$body',
        tone: 0.92,
        outline: 'box',
      },
      { kind: 'box', at: [0, 1.42, -0.15], size: [1.2, 0.46, 0.04], color: '$trim' },
      { kind: 'glow', at: [-0.28, 1.42, -0.175], size: [0.5, 0.36, 0.02], color: '$glow' },
      { kind: 'glow', at: [0.3, 1.42, -0.175], size: [0.46, 0.36, 0.02], color: '$accent' },
      {
        kind: 'sign',
        at: [0, 1.72, -0.155],
        rot: [0, 180, 0],
        size: [1.1, 0.18],
        text: '$signText',
        color: '$accent',
        color2: '$trim',
      },
      { kind: 'halo', at: [0, 1.42, -0.42], size: 1.0, color: '$glow', nightK: 0.5 },
    ],
  },

  // 8. Roadside Traffic Signal & Street Sign ('beacon', PROP_TOP = 0.6 m base, thin pole above)
  {
    id: 'traffic_sign_kit',
    types: ['beacon'],
    tallDetail: true,
    slots: {
      pole: DK,
      base: STEEL,
      board: 0xffd43b,
      trim: DK,
      red: 0xff4d5e,
      amber: 0xffd43b,
      green: 0x63e6be,
      signText: 'STOP',
    },
    skins: {
      traffic_light: {
        slots: { pole: DK, base: STEEL, red: 0xff4d5e, amber: 0xffd43b, green: 0x63e6be },
        attach: [
          {
            id: 'head',
            kind: 'box',
            at: [0, 2.75, 0.08],
            size: [0.34, 0.86, 0.28],
            color: '$pole',
            outline: 'box',
          },
          { kind: 'glow', at: [0, 3.0, 0.23], size: [0.18, 0.18, 0.03], color: '$red' },
          { kind: 'glow', at: [0, 2.75, 0.23], size: [0.18, 0.18, 0.03], color: '$amber' },
          { kind: 'glow', at: [0, 2.5, 0.23], size: [0.18, 0.18, 0.03], color: '$green' },
          { kind: 'blink', at: [0, 3.0, 0.26], size: 0.18, color: '$red' },
          { kind: 'halo', at: [0, 2.8, 0.36], size: 1.1, color: '$red', nightK: 0.55 },
        ],
      },
      stop: {
        slots: { pole: STEEL, base: DK, board: 0xe8413c, trim: CREAM, signText: 'STOP' },
        attach: [
          {
            kind: 'box',
            at: [0, 2.55, 0.06],
            size: [0.76, 0.76, 0.05],
            color: '$board',
            outline: 'box',
          },
          {
            kind: 'sign',
            at: [0, 2.55, 0.09],
            size: [0.68, 0.32],
            text: '$signText',
            color: CREAM,
            color2: 0xe8413c,
          },
        ],
      },
      crosswalk: {
        slots: { pole: STEEL, base: DK, board: 0xffd43b, trim: DK, signText: 'XING' },
        attach: [
          {
            kind: 'box',
            at: [0, 2.55, 0.06],
            rot: [0, 0, 45],
            size: [0.62, 0.62, 0.05],
            color: '$board',
            outline: 'box',
          },
          {
            kind: 'sign',
            at: [0, 2.55, 0.09],
            size: [0.56, 0.24],
            text: '$signText',
            color: DK,
            color2: 0xffd43b,
          },
        ],
      },
      speed: {
        slots: { pole: STEEL, base: DK, board: CREAM, trim: DK, signText: '40 KM' },
        attach: [
          {
            kind: 'box',
            at: [0, 2.55, 0.06],
            size: [0.64, 0.76, 0.05],
            color: '$board',
            outline: 'box',
          },
          {
            kind: 'sign',
            at: [0, 2.55, 0.09],
            size: [0.58, 0.36],
            text: '$signText',
            color: DK,
            color2: CREAM,
          },
        ],
      },
    },
    parts: [
      {
        id: 'foot',
        kind: 'box',
        at: [0, 0.18, 0],
        size: [0.48, 0.36, 0.48],
        color: '$base',
        outline: 'box',
      },
      {
        id: 'post',
        kind: 'cyl',
        onTopOf: 'foot',
        size: [0.06, 2.8],
        color: '$pole',
        outline: 'smooth',
      },
    ],
  },
  ...URBAN_BLUEPRINTS,
  ...CH1_BLUEPRINTS,
  ...CH1_V2_BLUEPRINTS,
];
