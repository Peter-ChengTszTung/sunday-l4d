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
    slots: { rail: DK, cargo: 0xd9a877 },
    parts: [
      { kind: 'box', at: [0.58, 0.07, 0], size: [0.07, 0.12, 2.0], color: '$rail', mirrorX: true },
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
      { kind: 'glow', at: [0, 0.27, -0.032], size: [0.46, 0.24, 0.02], color: '$screen' },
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
];
