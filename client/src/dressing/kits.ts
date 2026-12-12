// Reusable declarative set-dressing items and starter DressingKits.
// Floor/scatter items sit cleanly on y = 0; wall items mount flush against z = 0 extending into +Z.
import type { DressItemDef, DressingKit } from './schema';

const DARK = 0x262138;
const STEEL = 0x8f93a8;
const CREAM = 0xfff1e0;
const WOOD = 0x9c6b45;
const LEAF = 0x4b9e62;

const DRESS_ITEM_LIST: DressItemDef[] = [
  // ------------------------------------------------------------- wall items (mount at z = 0, facing +Z)
  {
    id: 'poster_frame',
    mount: 'wall',
    slots: { frame: DARK, paper: CREAM, accent: 0xe85d75 },
    parts: [
      { kind: 'box', at: [0, 1.55, 0.025], size: [0.68, 0.88, 0.04], color: '$frame' },
      { kind: 'sheet', at: [0, 1.55, 0.05], size: [0.58, 0.78], color: '$paper' },
      { kind: 'sheet', at: [0, 1.66, 0.058], size: [0.44, 0.32], color: '$accent' },
    ],
  },
  {
    id: 'menu_board',
    mount: 'wall',
    slots: { frame: WOOD, board: 0x242632, accent: 0xffd43b, text: CREAM },
    parts: [
      { kind: 'box', at: [0, 1.8, 0.03], size: [1.24, 0.72, 0.05], color: '$frame' },
      { kind: 'sheet', at: [0, 1.8, 0.06], size: [1.12, 0.6], color: '$board' },
      { kind: 'sheet', at: [0, 1.97, 0.068], size: [0.9, 0.12], color: '$accent' },
      { kind: 'sheet', at: [-0.26, 1.72, 0.068], size: [0.42, 0.24], color: '$text' },
      { kind: 'sheet', at: [0.26, 1.72, 0.068], size: [0.42, 0.24], color: '$text' },
    ],
  },
  {
    id: 'whiteboard',
    mount: 'wall',
    slots: { frame: STEEL, board: 0xf4f8fc, accent: 0x4dabf7, marker: 0xe8413c },
    parts: [
      { kind: 'box', at: [0, 1.55, 0.025], size: [1.3, 0.82, 0.04], color: '$frame' },
      { kind: 'sheet', at: [0, 1.55, 0.05], size: [1.2, 0.72], color: '$board' },
      { kind: 'box', at: [0, 1.13, 0.06], size: [1.16, 0.04, 0.08], color: '$frame' },
      { kind: 'sheet', at: [-0.25, 1.68, 0.058], size: [0.5, 0.14], color: '$accent' },
      { kind: 'box', at: [0.25, 1.16, 0.07], size: [0.14, 0.03, 0.03], color: '$marker' },
    ],
  },
  {
    id: 'bulletin_board',
    mount: 'wall',
    slots: { frame: WOOD, cork: 0xc28b5a, noteA: 0xfff3bf, noteB: 0xa5d8ff },
    parts: [
      { kind: 'box', at: [0, 1.55, 0.025], size: [1.06, 0.74, 0.04], color: '$frame' },
      { kind: 'sheet', at: [0, 1.55, 0.05], size: [0.96, 0.64], color: '$cork' },
      { kind: 'sheet', at: [-0.24, 1.64, 0.058], size: [0.24, 0.26], color: '$noteA' },
      { kind: 'sheet', at: [0.18, 1.56, 0.058], size: [0.26, 0.22], color: '$noteB' },
      { kind: 'sheet', at: [-0.08, 1.38, 0.058], size: [0.2, 0.18], color: '$noteA' },
    ],
  },
  {
    id: 'wall_pipes',
    mount: 'wall',
    slots: { metal: STEEL, trim: 0xf2c14e },
    parts: [
      { kind: 'cyl', at: [-0.14, 1.17, 0.07], size: [0.045, 2.34], color: '$metal' },
      { kind: 'cyl', at: [0.14, 1.17, 0.07], size: [0.035, 2.34], color: '$metal' },
      { kind: 'box', at: [0, 0.7, 0.06], size: [0.42, 0.07, 0.1], color: '$trim' },
      { kind: 'box', at: [0, 1.85, 0.06], size: [0.42, 0.07, 0.1], color: '$trim' },
    ],
  },
  {
    id: 'wall_sconce',
    mount: 'wall',
    slots: { metal: DARK, glow: 0xffe08a },
    parts: [
      { kind: 'box', at: [0, 2.15, 0.04], size: [0.14, 0.24, 0.06], color: '$metal' },
      { kind: 'glow', at: [0, 2.26, 0.11], size: [0.16, 0.18, 0.12], color: '$glow' },
    ],
  },
  {
    id: 'caution_sign',
    mount: 'wall',
    slots: { signBg: 0xf2c14e, signStripe: DARK },
    parts: [
      { kind: 'box', at: [0, 1.65, 0.02], size: [0.56, 0.36, 0.03], color: '$signBg' },
      { kind: 'sheet', at: [0, 1.75, 0.04], size: [0.48, 0.08], color: '$signStripe' },
      { kind: 'sheet', at: [0, 1.55, 0.04], size: [0.48, 0.08], color: '$signStripe' },
    ],
  },
  {
    id: 'neon_bar',
    mount: 'wall',
    slots: { base: DARK, glow: 0x63e6be },
    parts: [
      { kind: 'box', at: [0, 2.35, 0.04], size: [1.1, 0.08, 0.06], color: '$base' },
      { kind: 'glow', at: [0, 2.35, 0.09], size: [1.02, 0.06, 0.05], color: '$glow' },
    ],
  },

  // ------------------------------------------------------------- edge items (floor-mounted at y = 0)
  {
    id: 'trash_bin',
    mount: 'floor',
    slots: { body: 0x5c6478, rim: DARK },
    parts: [
      { kind: 'cyl', at: [0, 0.28, 0], size: [0.22, 0.56], color: '$body' },
      { kind: 'cyl', at: [0, 0.57, 0], size: [0.24, 0.05], color: '$rim' },
    ],
  },
  {
    id: 'potted_plant',
    mount: 'floor',
    slots: { pot: 0xc96f4a, soil: 0x4b382a, leaf: LEAF },
    parts: [
      { kind: 'cyl', at: [0, 0.2, 0], size: [0.22, 0.4], color: '$pot' },
      { kind: 'cyl', at: [0, 0.41, 0], size: [0.2, 0.04], color: '$soil', outline: 'none' },
      { kind: 'ball', at: [0, 0.64, 0], size: [0.26, 0.28, 0.26], color: '$leaf' },
      {
        kind: 'ball',
        at: [0.14, 0.78, 0.06],
        size: [0.16],
        color: '$leaf',
        outline: 'none',
        mirrorX: true,
      },
    ],
  },
  {
    id: 'cardboard_stack',
    mount: 'floor',
    slots: { boxA: 0xc99a6b, boxB: 0xb58456, tape: 0xe6d3b3 },
    parts: [
      { kind: 'box', at: [0, 0.2, 0], size: [0.54, 0.4, 0.44], color: '$boxA' },
      { kind: 'box', at: [0, 0.405, 0], size: [0.54, 0.02, 0.08], color: '$tape', outline: 'none' },
      {
        kind: 'box',
        at: [0.05, 0.54, -0.02],
        size: [0.38, 0.28, 0.34],
        rot: [0, 14, 0],
        color: '$boxB',
      },
    ],
  },
  {
    id: 'fire_extinguisher',
    mount: 'floor',
    slots: { body: 0xe8413c, metal: DARK },
    parts: [
      { kind: 'cyl', at: [0, 0.26, 0], size: [0.1, 0.52], color: '$body' },
      { kind: 'dome', at: [0, 0.52, 0], size: [0.1], color: '$body' },
      { kind: 'box', at: [0, 0.62, 0], size: [0.08, 0.08, 0.08], color: '$metal' },
      { kind: 'box', at: [0.08, 0.56, 0], size: [0.1, 0.04, 0.04], color: '$metal' },
    ],
  },
  {
    id: 'mop_bucket',
    mount: 'floor',
    slots: { bucket: 0xf2c14e, metal: STEEL, handle: WOOD },
    parts: [
      { kind: 'box', at: [0, 0.18, 0], size: [0.42, 0.36, 0.34], color: '$bucket' },
      { kind: 'box', at: [-0.14, 0.4, 0], size: [0.16, 0.14, 0.3], color: '$metal' },
      { kind: 'cyl', at: [0.06, 0.63, 0], rot: [0, 0, -14], size: [0.025, 1.1], color: '$handle' },
    ],
  },
  {
    id: 'coat_rack',
    mount: 'floor',
    slots: { wood: WOOD, accent: 0x5c7cfa },
    parts: [
      { kind: 'cyl', at: [0, 0.04, 0], size: [0.24, 0.08], color: '$wood' },
      { kind: 'cyl', at: [0, 0.86, 0], size: [0.04, 1.64], color: '$wood' },
      {
        kind: 'box',
        at: [0.14, 1.56, 0],
        rot: [0, 0, 28],
        size: [0.22, 0.04, 0.04],
        color: '$wood',
        mirrorX: true,
      },
      { kind: 'box', at: [0.16, 1.3, 0.06], size: [0.24, 0.52, 0.14], color: '$accent' },
    ],
  },
  {
    id: 'arcade_stool',
    mount: 'floor',
    slots: { metal: STEEL, seat: 0xe85d75 },
    parts: [
      { kind: 'cyl', at: [0, 0.03, 0], size: [0.2, 0.06], color: '$metal' },
      { kind: 'cyl', at: [0, 0.32, 0], size: [0.045, 0.54], color: '$metal' },
      { kind: 'cyl', at: [0, 0.62, 0], size: [0.22, 0.1], color: '$seat' },
    ],
  },

  // ------------------------------------------------------------- island items (flat / low non-blocking)
  {
    id: 'floor_rug',
    mount: 'floor',
    slots: { base: 0x6a4fa8, trim: 0xf08fb2 },
    parts: [
      { kind: 'box', at: [0, 0.015, 0], size: [1.5, 0.03, 1.05], color: '$base', outline: 'none' },
      { kind: 'box', at: [0, 0.02, 0], size: [1.26, 0.03, 0.82], color: '$trim', outline: 'none' },
    ],
  },
  {
    id: 'floor_grate',
    mount: 'floor',
    slots: { frame: DARK, bar: STEEL },
    parts: [
      {
        kind: 'box',
        at: [0, 0.015, 0],
        size: [0.92, 0.03, 0.92],
        color: '$frame',
        outline: 'none',
      },
      {
        kind: 'box',
        at: [-0.26, 0.025, 0],
        size: [0.08, 0.02, 0.8],
        color: '$bar',
        outline: 'none',
      },
      { kind: 'box', at: [0, 0.025, 0], size: [0.08, 0.02, 0.8], color: '$bar', outline: 'none' },
      {
        kind: 'box',
        at: [0.26, 0.025, 0],
        size: [0.08, 0.02, 0.8],
        color: '$bar',
        outline: 'none',
      },
    ],
  },
  {
    id: 'wet_puddle',
    mount: 'floor',
    slots: { liquid: 0x4c9ec4 },
    parts: [
      {
        kind: 'cyl',
        at: [0, 0.01, 0],
        size: [0.55, 0.02, 0.42],
        color: '$liquid',
        outline: 'none',
      },
      {
        kind: 'cyl',
        at: [0.35, 0.01, 0.18],
        size: [0.24, 0.02, 0.2],
        color: '$liquid',
        outline: 'none',
      },
    ],
  },

  // ------------------------------------------------------------- scatter items (tiny floor detail)
  {
    id: 'paper_sheet',
    mount: 'scatter',
    slots: { primary: 0xf7f4eb },
    parts: [
      {
        kind: 'box',
        at: [0, 0.01, 0],
        size: [0.28, 0.016, 0.22],
        color: '$primary',
        outline: 'none',
      },
      {
        kind: 'box',
        at: [0.16, 0.014, 0.1],
        rot: [0, 28, 0],
        size: [0.24, 0.016, 0.18],
        color: '$primary',
        outline: 'none',
      },
    ],
  },
  {
    id: 'fallen_leaf',
    mount: 'scatter',
    slots: { primary: 0xd9822b },
    parts: [
      {
        kind: 'box',
        at: [0, 0.012, 0],
        rot: [0, 22, 0],
        size: [0.16, 0.02, 0.1],
        color: '$primary',
        outline: 'none',
      },
      {
        kind: 'box',
        at: [0.2, 0.012, -0.12],
        rot: [0, -35, 0],
        size: [0.14, 0.02, 0.09],
        color: '$primary',
        outline: 'none',
      },
    ],
  },
  {
    id: 'pebble_cluster',
    mount: 'scatter',
    slots: { primary: 0x828499 },
    parts: [
      {
        kind: 'ball',
        at: [0, 0.035, 0],
        size: [0.06, 0.04, 0.05],
        color: '$primary',
        outline: 'none',
      },
      {
        kind: 'ball',
        at: [0.14, 0.03, 0.09],
        size: [0.045, 0.035, 0.04],
        color: '$primary',
        outline: 'none',
      },
      {
        kind: 'ball',
        at: [-0.1, 0.025, 0.11],
        size: [0.04, 0.03, 0.04],
        color: '$primary',
        outline: 'none',
      },
    ],
  },
  {
    id: 'wrapper_bit',
    mount: 'scatter',
    slots: { primary: 0xff6b8b },
    parts: [
      {
        kind: 'box',
        at: [0, 0.014, 0],
        rot: [0, 18, 0],
        size: [0.15, 0.024, 0.09],
        color: '$primary',
        outline: 'none',
      },
      {
        kind: 'box',
        at: [0.18, 0.014, 0.08],
        rot: [0, -40, 0],
        size: [0.12, 0.02, 0.08],
        color: '$primary',
        outline: 'none',
      },
    ],
  },
];

export const DRESS_ITEMS: ReadonlyMap<string, DressItemDef> = new Map(
  DRESS_ITEM_LIST.map((d) => [d.id, d]),
);

const DRESSING_KIT_LIST: DressingKit[] = [
  {
    id: 'refuge',
    services: {
      runs: ['supply', null, 'duct', 'steam'],
      fittings: ['reel', 'clock', 'meter', 'exhaust'],
      signs: ['lost', 'noticeboard', 'incident', 'aid', 'radio', 'shelter'],
      density: 0.584,
    },
  },
  {
    id: 'office',
    services: {
      runs: [null, null, 'duct', null],
      fittings: ['clock', 'reel'],
      signs: ['shift', 'clockIn', 'noticeboard', 'quiet'],
      density: 0.235,
    },
    slots: { accent: 0x4dabf7, paper: 0xf7f4eb },
    walls: [
      { item: 'whiteboard', chance: 0.22, spacing: 4 },
      { item: 'bulletin_board', chance: 0.2, spacing: 3 },
      { item: 'poster_frame', chance: 0.18, spacing: 3 },
    ],
    edges: [
      { item: 'potted_plant', chance: 0.16, spacing: 3 },
      { item: 'trash_bin', chance: 0.18, spacing: 3 },
      { item: 'cardboard_stack', chance: 0.14, spacing: 3 },
      { item: 'coat_rack', chance: 0.08, spacing: 5 },
    ],
    islands: [{ item: 'floor_rug', count: 2, minWallDist: 1 }],
    scatter: [{ item: 'paper_sheet', chance: 0.18, tints: [0xf7f4eb, 0xfff3bf, 0xd0ebff] }],
  },
  {
    id: 'diner',
    services: {
      runs: ['duct', 'supply', null, null],
      fittings: ['clock', 'exhaust'],
      signs: ['menu', 'treats', 'quiet'],
      focus: ['menu', 'treats'],
      density: 0.371,
    },
    slots: { accent: 0xff6b6b, glow: 0xffe08a },
    walls: [
      { item: 'menu_board', chance: 0.28, spacing: 3 },
      { item: 'wall_sconce', chance: 0.24, spacing: 3 },
      { item: 'poster_frame', chance: 0.18, spacing: 3 },
    ],
    edges: [
      { item: 'potted_plant', chance: 0.14, spacing: 4 },
      { item: 'trash_bin', chance: 0.16, spacing: 3 },
      { item: 'mop_bucket', chance: 0.1, spacing: 5 },
    ],
    islands: [{ item: 'wet_puddle', count: 1, minWallDist: 1 }],
    scatter: [{ item: 'wrapper_bit', chance: 0.16, tints: [0xff6b8b, 0xffd43b, 0xfff1e0] }],
  },
  {
    id: 'clinic',
    services: {
      runs: [null, null, 'duct', null],
      fittings: ['clock', 'meter', 'reel'],
      signs: ['shift', 'noticeboard', 'triage', 'aid'],
      focus: ['triage', 'aid'],
      density: 0.346,
    },
    slots: { accent: 0x63e6be, paper: 0xf4f8fc },
    walls: [
      { item: 'whiteboard', chance: 0.22, spacing: 4 },
      { item: 'poster_frame', chance: 0.24, spacing: 3 },
      { item: 'caution_sign', chance: 0.12, spacing: 4 },
    ],
    edges: [
      { item: 'trash_bin', chance: 0.18, spacing: 3 },
      { item: 'fire_extinguisher', chance: 0.14, spacing: 4 },
      { item: 'potted_plant', chance: 0.12, spacing: 4 },
      { item: 'mop_bucket', chance: 0.1, spacing: 5 },
    ],
    islands: [{ item: 'floor_rug', count: 1, minWallDist: 1 }],
    scatter: [{ item: 'paper_sheet', chance: 0.14, tints: [0xf4f8fc, 0xc3fae8] }],
  },
  {
    id: 'retail',
    services: {
      runs: [null, null, 'duct', null],
      fittings: ['clock'],
      signs: ['clockIn', 'noticeboard', 'treats'],
      density: 0.247,
    },
    slots: { accent: 0xf08fb2, glow: 0xffd43b },
    walls: [
      { item: 'poster_frame', chance: 0.3, spacing: 2 },
      { item: 'menu_board', chance: 0.18, spacing: 4 },
      { item: 'neon_bar', chance: 0.2, spacing: 4 },
    ],
    edges: [
      { item: 'cardboard_stack', chance: 0.22, spacing: 3 },
      { item: 'potted_plant', chance: 0.14, spacing: 4 },
      { item: 'trash_bin', chance: 0.14, spacing: 4 },
    ],
    islands: [{ item: 'floor_rug', count: 2, minWallDist: 1 }],
    scatter: [
      { item: 'wrapper_bit', chance: 0.14, tints: [0xf08fb2, 0xffd43b, 0x74c0fc] },
      { item: 'paper_sheet', chance: 0.1, tints: [0xfff3bf, 0xf7f4eb] },
    ],
  },
  {
    id: 'garage',
    services: {
      runs: ['supply', 'steam', 'duct', null],
      fittings: ['reel', 'exhaust', 'meter'],
      signs: ['garage', 'inspection', 'clockIn', 'safety'],
      focus: ['garage', 'safety'],
      density: 0.45,
    },
    slots: { trim: 0xf2c14e, metal: STEEL, liquid: 0x2d2a3d },
    walls: [
      { item: 'wall_pipes', chance: 0.28, spacing: 3 },
      { item: 'caution_sign', chance: 0.22, spacing: 3 },
    ],
    edges: [
      { item: 'fire_extinguisher', chance: 0.18, spacing: 4 },
      { item: 'cardboard_stack', chance: 0.16, spacing: 4 },
      { item: 'trash_bin', chance: 0.14, spacing: 4 },
    ],
    islands: [
      { item: 'floor_grate', count: 3, minWallDist: 1 },
      { item: 'wet_puddle', count: 2, minWallDist: 1 },
    ],
    scatter: [{ item: 'pebble_cluster', chance: 0.14, tints: [0x6a6788, 0x828499] }],
  },
  {
    id: 'alley',
    slots: { metal: 0x6f7388, trim: 0xe85d3f, liquid: 0x3b4d5e },
    walls: [
      { item: 'wall_pipes', chance: 0.3, spacing: 3 },
      { item: 'caution_sign', chance: 0.16, spacing: 4 },
      { item: 'poster_frame', chance: 0.14, spacing: 4 },
    ],
    edges: [
      { item: 'trash_bin', chance: 0.26, spacing: 2 },
      { item: 'cardboard_stack', chance: 0.22, spacing: 3 },
    ],
    islands: [
      { item: 'wet_puddle', count: 2, minWallDist: 1 },
      { item: 'floor_grate', count: 2, minWallDist: 1 },
    ],
    scatter: [
      { item: 'paper_sheet', chance: 0.16, tints: [0xdad4c8, 0xc2b8a3] },
      { item: 'pebble_cluster', chance: 0.14, tints: [0x757288, 0x5c596e] },
    ],
  },
  {
    id: 'park',
    slots: { leaf: 0x4b9e62, pot: 0x9c7b5c },
    walls: [{ item: 'bulletin_board', chance: 0.14, spacing: 5 }],
    edges: [
      { item: 'potted_plant', chance: 0.18, spacing: 3 },
      { item: 'trash_bin', chance: 0.12, spacing: 5 },
    ],
    islands: [{ item: 'wet_puddle', count: 1, minWallDist: 2 }],
    scatter: [
      { item: 'fallen_leaf', chance: 0.26, tints: [0x4b9e62, 0xd9822b, 0xf2c14e, 0xc9584a] },
      { item: 'pebble_cluster', chance: 0.14, tints: [0x8b8d9e, 0xa39f93] },
    ],
  },
  {
    id: 'arcade',
    services: {
      runs: [null, null, null, 'supply'],
      fittings: ['meter', 'clock'],
      signs: ['treats', 'quiet'],
      density: 0.201,
    },
    extends: 'retail',
    slots: { accent: 0xc77dff, glow: 0x63e6be, seat: 0xff6b8b, base: 0x3b2866, trim: 0x63e6be },
    walls: [
      { item: 'neon_bar', chance: 0.34, spacing: 2 },
      { item: 'poster_frame', chance: 0.26, spacing: 3 },
    ],
    edges: [
      { item: 'arcade_stool', chance: 0.26, spacing: 2 },
      { item: 'trash_bin', chance: 0.14, spacing: 4 },
    ],
  },
  {
    id: 'library',
    services: {
      runs: [null, null, null, null],
      fittings: ['clock'],
      signs: ['quiet', 'noticeboard'],
      density: 0.221,
    },
    slots: { frame: WOOD, accent: 0x4fa36a, glow: 0xffe08a, base: 0x7b3f4f, trim: 0xd9b36c },
    walls: [
      { item: 'poster_frame', chance: 0.2, spacing: 3 },
      { item: 'wall_sconce', chance: 0.24, spacing: 3 },
      { item: 'bulletin_board', chance: 0.16, spacing: 4 },
    ],
    edges: [
      { item: 'potted_plant', chance: 0.16, spacing: 3 },
      { item: 'coat_rack', chance: 0.1, spacing: 5 },
      { item: 'trash_bin', chance: 0.14, spacing: 4 },
    ],
    islands: [{ item: 'floor_rug', count: 2, minWallDist: 1 }],
    scatter: [{ item: 'paper_sheet', chance: 0.16, tints: [0xf7f4eb, 0xfff3bf, 0xe8dcc4] }],
  },
  {
    id: 'laundry',
    services: {
      runs: ['supply', 'steam', 'duct', 'supply'],
      fittings: ['shirt', 'towels', 'exhaust', 'meter', 'reel', 'clock'],
      signs: ['washFee', 'washGuide', 'linen', 'lost', 'noticeboard'],
      focus: ['wash', 'shirt'],
      bays: [
        {},
        { [-2]: 'clock', 0: 'radio', 2: 'reel' },
        { [-2]: 'washFee', 2: 'washGuide', 4: 'exhaust' },
        { 1: 'towels', [-2]: 'linen', 3: 'meter' },
      ],
      density: 0.219,
    },
    slots: { metal: STEEL, trim: 0x74c0fc, liquid: 0x6ec6e8, bucket: 0xf2c14e },
    walls: [
      { item: 'wall_pipes', chance: 0.26, spacing: 3 },
      { item: 'bulletin_board', chance: 0.18, spacing: 4 },
      { item: 'caution_sign', chance: 0.16, spacing: 4 },
    ],
    edges: [
      { item: 'mop_bucket', chance: 0.18, spacing: 3 },
      { item: 'trash_bin', chance: 0.18, spacing: 3 },
      { item: 'cardboard_stack', chance: 0.14, spacing: 4 },
    ],
    islands: [
      { item: 'wet_puddle', count: 2, minWallDist: 1 },
      { item: 'floor_grate', count: 2, minWallDist: 1 },
    ],
    scatter: [{ item: 'wrapper_bit', chance: 0.12, tints: [0x74c0fc, 0xfff1e0, 0xf08fb2] }],
  },
  {
    id: 'transit',
    services: {
      runs: ['supply', null, 'duct', null],
      fittings: ['reel', 'exhaust', 'clock'],
      signs: ['station', 'departures', 'lost', 'incident'],
      focus: ['station', 'departures'],
      density: 0.422,
    },
    slots: { glow: 0x63e6be, liquid: 0x3b4d5e },
    walls: [
      { item: 'caution_sign', chance: 0.22, spacing: 3 },
      { item: 'bulletin_board', chance: 0.18, spacing: 4 },
      { item: 'neon_bar', chance: 0.2, spacing: 4 },
    ],
    edges: [
      { item: 'trash_bin', chance: 0.2, spacing: 3 },
      { item: 'fire_extinguisher', chance: 0.16, spacing: 4 },
    ],
    islands: [
      { item: 'floor_grate', count: 2, minWallDist: 1 },
      { item: 'wet_puddle', count: 2, minWallDist: 1 },
    ],
    scatter: [
      { item: 'paper_sheet', chance: 0.14, tints: [0xf7f4eb, 0xdad4c8] },
      { item: 'wrapper_bit', chance: 0.12, tints: [0xffd43b, 0x74c0fc, 0xff6b8b] },
    ],
  },
  {
    id: 'hospital',
    services: {
      runs: [null, 'supply', 'duct', null],
      fittings: ['clock', 'meter', 'reel'],
      signs: ['aid', 'triage', 'department', 'quiet', 'shift', 'inspection'],
      focus: ['department', 'aid'],
      density: 0.37,
    },
    extends: 'clinic',
    slots: { accent: 0x63e6be, paper: 0xf4f8fc, base: 0xc3fae8, trim: 0x63e6be },
    walls: [
      { item: 'whiteboard', chance: 0.24, spacing: 4 },
      { item: 'caution_sign', chance: 0.16, spacing: 4 },
      { item: 'poster_frame', chance: 0.18, spacing: 4 },
    ],
    edges: [
      { item: 'fire_extinguisher', chance: 0.16, spacing: 4 },
      { item: 'mop_bucket', chance: 0.14, spacing: 4 },
      { item: 'trash_bin', chance: 0.16, spacing: 3 },
    ],
    scatter: [{ item: 'paper_sheet', chance: 0.14, tints: [0xf4f8fc, 0xc3fae8, 0xd8f3ff] }],
  },
  {
    id: 'industrial',
    services: {
      runs: ['steam', 'supply', 'duct', null],
      fittings: ['meter', 'exhaust', 'reel'],
      signs: ['inspection', 'safety', 'incident', 'clockIn', 'fleet'],
      focus: ['safety', 'fleet'],
      density: 0.355,
    },
    extends: 'garage',
    slots: { metal: STEEL, trim: 0xf2c14e, liquid: 0x3b4d5e },
    walls: [
      { item: 'wall_pipes', chance: 0.3, spacing: 3 },
      { item: 'caution_sign', chance: 0.24, spacing: 3 },
    ],
    edges: [
      { item: 'fire_extinguisher', chance: 0.2, spacing: 4 },
      { item: 'trash_bin', chance: 0.14, spacing: 4 },
    ],
    islands: [
      { item: 'floor_grate', count: 3, minWallDist: 1 },
      { item: 'wet_puddle', count: 2, minWallDist: 1 },
    ],
  },
  {
    id: 'cabin',
    services: {
      runs: [null, null, null, null],
      fittings: ['clock', 'towels'],
      signs: ['lost', 'noticeboard'],
      density: 0.155,
    },
    slots: { frame: WOOD, wood: WOOD, glow: 0xffe08a, base: 0x8a5a44, trim: 0xd9b36c, leaf: LEAF },
    walls: [
      { item: 'bulletin_board', chance: 0.18, spacing: 4 },
      { item: 'wall_sconce', chance: 0.24, spacing: 3 },
    ],
    edges: [
      { item: 'coat_rack', chance: 0.14, spacing: 4 },
      { item: 'potted_plant', chance: 0.16, spacing: 4 },
    ],
    islands: [{ item: 'floor_rug', count: 2, minWallDist: 1 }],
    scatter: [{ item: 'fallen_leaf', chance: 0.16, tints: [0xd9822b, 0x9c6b45, 0x4b9e62] }],
  },
  {
    id: 'boardwalk',
    services: {
      runs: [null, null, null, null],
      fittings: ['exhaust'],
      signs: ['treats', 'lost'],
      density: 0.234,
    },
    slots: { accent: 0xff8fab, glow: 0x5ff2e0, leaf: 0x4b9e62, pot: 0x2bb3c2 },
    walls: [
      { item: 'poster_frame', chance: 0.26, spacing: 3 },
      { item: 'neon_bar', chance: 0.24, spacing: 3 },
      { item: 'menu_board', chance: 0.2, spacing: 4 },
    ],
    edges: [
      { item: 'trash_bin', chance: 0.18, spacing: 3 },
      { item: 'potted_plant', chance: 0.16, spacing: 4 },
    ],
    scatter: [{ item: 'wrapper_bit', chance: 0.16, tints: [0xff8fab, 0xffd43b, 0x5ff2e0] }],
  },
];

export const DRESSING_KITS: ReadonlyMap<string, DressingKit> = new Map(
  DRESSING_KIT_LIST.map((k) => [k.id, k]),
);
