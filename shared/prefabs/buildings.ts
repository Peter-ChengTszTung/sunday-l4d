// Pilot multi-storey BuildingPrefabs and swappable BuildingSkins.
import { F, WALL } from '../level';
import type { BuildingPrefab, BuildingSkin } from './schema';

export const BUILDING_SKINS: BuildingSkin[] = [
  // Corner shop skins
  {
    id: 'pizzeria',
    facade: { color: 0xe0886b, roof: 0x4a4662, roofKind: 'flat' },
    rooms: {
      main: { area: 'pizzeria', floor: F.TILES },
      back: { area: 'pizzeria', floor: F.CONCRETE },
    },
    propSkins: { kiosk: 'snacks', desk: 'reception' },
    sign: { text: "TONY'S PIZZA", color: 0xfff1e0, color2: 0xc9584a },
  },
  {
    id: 'diner',
    facade: { color: 0x5ff2e0, roof: 0x4a4662, roofKind: 'flat' },
    rooms: {
      main: { area: 'diner', floor: F.TILES },
      back: { area: 'diner', floor: F.CONCRETE },
    },
    propSkins: { kiosk: 'coffee', desk: 'office' },
    sign: { text: 'STARLIGHT DINER', color: 0xfff1e0, color2: 0x2fa89c },
  },
  {
    id: 'surf_shop',
    facade: { color: 0xffd6e3, roof: 0x2bb3c2, roofKind: 'flat' },
    rooms: {
      main: { area: 'boardwalk_shop', floor: F.WOOD },
      back: { area: 'boardwalk_shop', floor: F.WOOD },
    },
    propSkins: { kiosk: 'default', desk: 'reception' },
    sign: { text: 'SURF & SNOOZE', color: 0xfff3d6, color2: 0x2bb3c2 },
  },

  // Two-storey house skins
  {
    id: 'suburban',
    facade: { color: 0xf4c6c0, roof: 0x8a5a6a, roofKind: 'gable', plain: true },
    rooms: {
      living: { floor: F.WOOD },
      upstairs: { floor: F.WOOD },
    },
    propSkins: { desk: 'office' },
  },
  {
    id: 'cabin',
    facade: { color: 0x9a6a44, roof: 0x4a7a5a, roofKind: 'gable', logs: true },
    rooms: {
      living: { floor: F.WOOD },
      upstairs: { floor: F.WOOD },
    },
    propSkins: { desk: 'executive' },
  },

  // Two-storey office wing skins
  {
    id: 'dreamwell_hq',
    facade: { color: 0x6a2a86, roof: 0x2c2340, roofKind: 'flat' },
    rooms: {
      lobby: { area: 'tower_lobby', floor: F.TILES },
      office: { area: 'office', floor: F.INTERIOR },
    },
    propSkins: { desk: 'office', reception: 'reception', kiosk: 'meds' },
  },
  {
    id: 'rd_wing',
    facade: { color: 0x3f5560, roof: 0x2c2340, roofKind: 'flat' },
    rooms: {
      lobby: { area: 'rdlab', floor: F.TILES },
      office: { area: 'rdlab', floor: F.TILES },
    },
    propSkins: { desk: 'lab', reception: 'lab', kiosk: 'coffee' },
  },
];

export const BUILDING_PREFABS: BuildingPrefab[] = [
  // 1. Corner Shop (10x8, 1 storey): main retail floor + back stockroom + front & rear sockets
  {
    id: 'corner_shop',
    w: 10,
    d: 8,
    storeys: 1,
    wallKind: WALL.BUILDING,
    defaultSkin: 'pizzeria',
    skins: ['pizzeria', 'diner', 'surf_shop'],
    rooms: [
      { id: 'main', role: 'main', lv: 0, x0: 1, z0: 1, x1: 8, z1: 4, floor: F.TILES },
      { id: 'back', role: 'back', lv: 0, x0: 1, z0: 5, x1: 8, z1: 6, floor: F.CONCRETE },
    ],
    fills: [
      { lv: 0, x0: 1, z0: 4, x1: 3, z1: 4 },
      { lv: 0, x0: 7, z0: 4, x1: 8, z1: 4 },
    ],
    openings: [
      { socket: 'front', lv: 0, x0: 4, z0: 0, x1: 5, z1: 0, floor: F.TILES, kind: 'open' },
      {
        socket: 'back',
        lv: 0,
        x0: 4,
        z0: 7,
        x1: 5,
        z1: 7,
        floor: F.CONCRETE,
        kind: 'shutter',
        label: 'Back alley shutter',
      },
    ],
    props: [
      { role: 'kiosk', lv: 0, type: 'terminal', x: 1, z: 1, w: 1, d: 1, look: 'vending_kit' },
      { role: 'desk', lv: 0, type: 'desk', x: 6, z: 2, w: 2, d: 1, look: 'desk_kit' },
      { lv: 0, type: 'crate', x: 1, z: 6, w: 1, d: 1 },
    ],
    lamps: [
      { lv: 0, x: 5, z: 2.5 },
      { lv: 0, x: 5, z: 5.8 },
    ],
    anchors: {
      center: { lv: 0, x: 5, z: 2.5 },
      stockroom: { lv: 0, x: 7, z: 5.8 },
    },
  },

  // 2. Two-Storey House (10x10, 2 storeys): living floor + interior 3-tile stair + upper floor + gable roof
  {
    id: 'two_storey_house',
    w: 10,
    d: 10,
    storeys: 2,
    wallKind: WALL.BUILDING,
    defaultSkin: 'suburban',
    skins: ['suburban', 'cabin'],
    rooms: [
      { id: 'living', role: 'living', lv: 0, x0: 1, z0: 1, x1: 8, z1: 8, floor: F.WOOD },
      { id: 'upstairs', role: 'upstairs', lv: 1, x0: 1, z0: 1, x1: 8, z1: 8, floor: F.WOOD },
    ],
    stairs: [{ lv: 0, x0: 2, z0: 6, x1: 4, z1: 7, dir: '+x', floor: F.WOOD }],
    openings: [
      { socket: 'front', lv: 0, x0: 4, z0: 0, x1: 5, z1: 0, floor: F.WOOD, kind: 'open' },
      { socket: 'back', lv: 0, x0: 4, z0: 9, x1: 5, z1: 9, floor: F.WOOD, kind: 'open' },
    ],
    props: [
      { lv: 0, type: 'bench', x: 1, z: 2, w: 2, d: 1, look: 'sofa' },
      { role: 'desk', lv: 1, type: 'desk', x: 6, z: 2, w: 2, d: 1, look: 'desk_kit' },
      { lv: 1, type: 'bed', x: 1, z: 1, w: 2, d: 2 },
    ],
    lamps: [
      { lv: 0, x: 5, z: 4 },
      { lv: 1, x: 5, z: 4 },
    ],
    anchors: {
      living: { lv: 0, x: 5, z: 4 },
      bedroom: { lv: 1, x: 5, z: 3 },
    },
  },

  // 3. Two-Storey Office Wing (14x10, 2 storeys): lobby + wide stair core + upper open-plan workstations
  {
    id: 'office_wing',
    w: 14,
    d: 10,
    storeys: 2,
    wallKind: WALL.BUILDING,
    defaultSkin: 'dreamwell_hq',
    skins: ['dreamwell_hq', 'rd_wing'],
    rooms: [
      { id: 'lobby', role: 'lobby', lv: 0, x0: 1, z0: 1, x1: 12, z1: 8, floor: F.TILES },
      { id: 'office', role: 'office', lv: 1, x0: 1, z0: 1, x1: 12, z1: 8, floor: F.INTERIOR },
    ],
    stairs: [{ lv: 0, x0: 2, z0: 6, x1: 5, z1: 7, dir: '+x', floor: F.CONCRETE }],
    openings: [
      { socket: 'front', lv: 0, x0: 6, z0: 0, x1: 8, z1: 0, floor: F.TILES, kind: 'open' },
      {
        socket: 'east',
        lv: 0,
        x0: 13,
        z0: 3,
        x1: 13,
        z1: 5,
        floor: F.TILES,
        kind: 'shutter',
        label: 'East wing shutter',
      },
      {
        socket: 'upper_east',
        lv: 1,
        x0: 13,
        z0: 3,
        x1: 13,
        z1: 5,
        floor: F.INTERIOR,
        kind: 'open',
      },
    ],
    props: [
      { role: 'reception', lv: 0, type: 'desk', x: 6, z: 3, w: 2, d: 1, look: 'desk_kit' },
      { role: 'kiosk', lv: 0, type: 'terminal', x: 1, z: 1, w: 1, d: 1, look: 'vending_kit' },
      { role: 'desk', lv: 1, type: 'desk', x: 3, z: 2, w: 2, d: 1, look: 'desk_kit' },
      { role: 'desk', lv: 1, type: 'desk', x: 8, z: 2, w: 2, d: 1, look: 'desk_kit' },
    ],
    lamps: [
      { lv: 0, x: 4, z: 4 },
      { lv: 0, x: 10, z: 4 },
      { lv: 1, x: 4, z: 4 },
      { lv: 1, x: 10, z: 4 },
    ],
    anchors: {
      reception: { lv: 0, x: 7, z: 2 },
      workfloor: { lv: 1, x: 7, z: 4 },
    },
  },
];
