// Reusable sub-model kits and shared palette skins for composable prop blueprints.
import type { PropBlueprint, SkinDef } from './schema';

const DK = 0x2b2540;
const STEEL = 0x8f93a8;
const CREAM = 0xfff1e0;

/** Global named palette skins that any blueprint or skin can inherit via `extends`. */
export const SKIN_PALETTES: Record<string, SkinDef> = {
  dreamwell: {
    slots: {
      body: 0xf4eefc,
      trim: 0x6a2a86,
      accent: 0xd6457f,
      metal: 0x8f93a8,
      glass: 0x2c2340,
      glow: 0x63e6be,
    },
  },
  emergency: {
    slots: {
      body: CREAM,
      trim: 0xe8413c,
      accent: 0x4fd4f0,
      metal: STEEL,
      glass: DK,
      glow: 0xff5a5a,
    },
  },
  industrial: {
    slots: {
      body: 0x6a6788,
      trim: 0xf2c14e,
      accent: 0xf08a24,
      metal: STEEL,
      glass: DK,
      glow: 0xffd43b,
    },
  },
  executive: {
    slots: {
      body: 0x6e4736,
      trim: 0x4e2666,
      accent: 0xe3b23a,
      metal: 0xe3b23a,
      glass: 0x2c2340,
      glow: 0xf39a4d,
    },
  },
  guard: {
    slots: {
      body: 0x5f6b3f,
      trim: DK,
      accent: 0xf2c14e,
      metal: 0x6a6e7c,
      glass: 0x2c2340,
      glow: 0xffe9a6,
    },
  },
};

/** Reusable sub-models composed into larger props via `{ ref: '<id>' }`. */
export const SUB_KITS: PropBlueprint[] = [
  {
    id: 'kit_lightbar',
    types: ['van', 'car', 'truck'],
    slots: { base: DK, left: 0xe8413c, right: 0x4fd4f0, mid: CREAM },
    parts: [
      {
        id: 'bar',
        kind: 'box',
        at: [0, 0.04, 0],
        size: [0.96, 0.08, 0.2],
        color: '$base',
        outline: 'box',
      },
      { kind: 'glow', at: [-0.3, 0.11, 0], size: [0.3, 0.1, 0.18], color: '$left' },
      { kind: 'glow', at: [0.3, 0.11, 0], size: [0.3, 0.1, 0.18], color: '$right' },
      { kind: 'box', at: [0, 0.11, 0], size: [0.24, 0.1, 0.18], color: '$mid' },
      { kind: 'blink', at: [-0.3, 0.18, 0], size: 0.18, color: '$left' },
      { kind: 'blink', at: [0.3, 0.18, 0], size: 0.18, color: '$right' },
    ],
  },
  {
    id: 'kit_wheel_pair',
    types: ['van', 'car', 'truck', 'bus'],
    slots: { tire: DK, rim: STEEL },
    parts: [
      {
        kind: 'cyl',
        at: [0.78, 0.34, 0],
        rot: [0, 0, 90],
        size: [0.34, 0.22],
        color: '$tire',
        outline: 'smooth',
        mirrorX: true,
      },
      {
        kind: 'cyl',
        at: [0.8, 0.34, 0],
        rot: [0, 0, 90],
        size: [0.18, 0.24],
        color: '$rim',
        mirrorX: true,
      },
    ],
  },
  {
    id: 'kit_roof_rack',
    types: ['van', 'car'],
    slots: { rail: DK },
    parts: [
      { kind: 'box', at: [0.58, 0.06, 0], size: [0.07, 0.12, 2.0], color: '$rail', mirrorX: true },
      { kind: 'box', at: [0, 0.11, -0.85], size: [1.22, 0.06, 0.07], color: '$rail' },
      { kind: 'box', at: [0, 0.11, 0], size: [1.22, 0.06, 0.07], color: '$rail' },
      { kind: 'box', at: [0, 0.11, 0.85], size: [1.22, 0.06, 0.07], color: '$rail' },
    ],
  },
  {
    id: 'kit_monitor',
    types: ['desk', 'counter', 'terminal'],
    slots: { frame: DK, screen: 0x4fd4f0 },
    parts: [
      {
        id: 'stand_base',
        kind: 'box',
        at: [0, 0.02, 0],
        size: [0.24, 0.04, 0.18],
        color: '$frame',
      },
      {
        id: 'neck',
        kind: 'box',
        onTopOf: 'stand_base',
        at: [0, 0, 0.02],
        size: [0.06, 0.1, 0.05],
        color: '$frame',
      },
      {
        id: 'bezel',
        kind: 'box',
        onTopOf: 'neck',
        at: [0, -0.02, -0.02],
        size: [0.52, 0.3, 0.05],
        color: '$frame',
        outline: 'box',
      },
      { kind: 'glow', at: [0, 0.27, -0.042], size: [0.46, 0.24, 0.014], color: '$screen' },
    ],
  },
  {
    id: 'kit_desk_lamp',
    types: ['desk', 'counter'],
    slots: { metal: 0xe3b23a, glow: 0xffe2a0 },
    parts: [
      { id: 'base', kind: 'cyl', at: [0, 0.02, 0], size: [0.09, 0.04], color: '$metal' },
      { kind: 'rod', from: [0, 0.04, 0], to: [0, 0.34, -0.06], r: 0.018, color: '$metal' },
      {
        kind: 'cone',
        at: [0, 0.36, 0.02],
        rot: [20, 0, 0],
        size: [0.11, 0.12],
        color: '$metal',
        outline: 'smooth',
      },
      { kind: 'glow', at: [0, 0.31, 0.03], size: [0.07, 0.05, 0.07], color: '$glow' },
    ],
  },
  {
    id: 'kit_banker_lamp',
    types: ['desk', 'counter'],
    slots: { brass: 0xd4a441, shade: 0x2a8f63, glow: 0xffe8a3 },
    parts: [
      { id: 'base', kind: 'box', at: [0, 0.025, 0], size: [0.16, 0.05, 0.14], color: '$brass' },
      { id: 'stem', kind: 'box', onTopOf: 'base', size: [0.04, 0.24, 0.04], color: '$brass' },
      {
        id: 'hood',
        kind: 'box',
        onTopOf: 'stem',
        at: [0, -0.02, -0.03],
        rot: [-16, 0, 0],
        size: [0.28, 0.11, 0.14],
        color: '$shade',
        outline: 'box',
      },
      { kind: 'glow', at: [0, 0.25, -0.04], size: [0.22, 0.05, 0.08], color: '$glow' },
    ],
  },
  {
    id: 'kit_floodlight_head',
    types: ['beacon', 'gen', 'billboard'],
    slots: { housing: DK, trim: STEEL, glow: 0xfff2cc },
    parts: [
      { id: 'yoke', kind: 'box', at: [0, 0.04, 0], size: [0.34, 0.08, 0.12], color: '$trim' },
      {
        id: 'case',
        kind: 'box',
        onTopOf: 'yoke',
        rot: [-18, 0, 0],
        size: [0.42, 0.26, 0.2],
        color: '$housing',
        outline: 'box',
      },
      {
        kind: 'glow',
        at: [0, 0.21, -0.11],
        rot: [-18, 0, 0],
        size: [0.34, 0.19, 0.03],
        color: '$glow',
      },
    ],
  },
  {
    id: 'kit_crate_stack',
    types: ['counter', 'tent', 'cabin'],
    slots: { crateA: 0xc8935a, crateB: 0x9c6b45, trim: DK },
    parts: [
      {
        id: 'bot',
        kind: 'box',
        at: [0, 0.21, 0],
        size: [0.52, 0.42, 0.44],
        color: '$crateA',
        outline: 'box',
      },
      { kind: 'box', at: [0, 0.21, -0.225], size: [0.46, 0.06, 0.02], color: '$trim' },
      {
        id: 'top',
        kind: 'box',
        onTopOf: 'bot',
        at: [0.04, 0, 0.02],
        rot: [0, 12, 0],
        size: [0.38, 0.3, 0.34],
        color: '$crateB',
        outline: 'box',
      },
    ],
  },
  {
    id: 'kit_sandbag_stack',
    types: ['tent', 'barrier', 'cabin'],
    slots: { bagA: 0xa6936c, bagB: 0x8f7d58 },
    parts: [
      {
        kind: 'box',
        at: [-0.36, 0.11, 0],
        size: [0.68, 0.22, 0.34],
        color: '$bagA',
        outline: 'box',
      },
      {
        kind: 'box',
        at: [0.36, 0.11, 0.02],
        size: [0.68, 0.22, 0.34],
        color: '$bagB',
        outline: 'box',
      },
      {
        kind: 'box',
        at: [0, 0.32, 0],
        size: [0.76, 0.21, 0.32],
        color: '$bagA',
        tone: 0.94,
        outline: 'box',
      },
      {
        kind: 'box',
        at: [-0.52, 0.32, 0.02],
        size: [0.36, 0.21, 0.3],
        color: '$bagB',
        outline: 'box',
      },
      {
        kind: 'box',
        at: [0.52, 0.32, -0.02],
        size: [0.36, 0.21, 0.3],
        color: '$bagB',
        outline: 'box',
      },
      {
        kind: 'box',
        at: [-0.26, 0.52, 0],
        size: [0.64, 0.2, 0.28],
        color: '$bagB',
        lift: 0.08,
        outline: 'box',
      },
      {
        kind: 'box',
        at: [0.32, 0.52, 0.01],
        size: [0.56, 0.2, 0.28],
        color: '$bagA',
        outline: 'box',
      },
    ],
  },
];
