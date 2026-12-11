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
  },
  {
    id: 'diner',
    facade: { color: 0x5ff2e0, roof: 0x4a4662, roofKind: 'flat' },
    rooms: {
      main: { area: 'diner', floor: F.TILES },
      back: { area: 'diner', floor: F.CONCRETE },
    },
    propSkins: { kiosk: 'coffee', desk: 'office' },
  },
  {
    id: 'surf_shop',
    facade: { color: 0xffd6e3, roof: 0x2bb3c2, roofKind: 'flat' },
    rooms: {
      main: { area: 'boardwalk_shop', floor: F.WOOD },
      back: { area: 'boardwalk_shop', floor: F.WOOD },
    },
    propSkins: { kiosk: 'default', desk: 'reception' },
  },
  {
    id: 'kwik_mart',
    facade: { color: 0x2a7470, roof: 0x4a4662, roofKind: 'flat' },
    rooms: {
      main: { area: 'boardwalk_shop', floor: F.INTERIOR },
      back: { area: 'boardwalk_shop', floor: F.CONCRETE },
    },
    propSkins: { kiosk: 'snacks', desk: 'reception' },
  },
  {
    id: 'beach_shop',
    facade: { color: 0xffd6e3, roof: 0x2bb3c2, roofKind: 'flat' },
    rooms: {
      main: { area: 'boardwalk_shop', floor: F.WOOD, dressing: 'boardwalk' },
      back: { area: 'boardwalk_shop', floor: F.WOOD, dressing: 'boardwalk' },
    },
    propSkins: { kiosk: 'snacks', desk: 'reception' },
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
      lobby: { area: 'sleep clinic', floor: F.TILES },
      office: { area: 'office', floor: F.INTERIOR },
    },
    propSkins: { desk: 'office', reception: 'reception', kiosk: 'meds' },
  },
  {
    id: 'rd_wing',
    facade: { color: 0x3f5560, roof: 0x2c2340, roofKind: 'flat' },
    rooms: {
      lobby: { area: 'lab', floor: F.TILES },
      office: { area: 'lab', floor: F.TILES },
    },
    propSkins: { desk: 'lab', reception: 'lab', kiosk: 'coffee' },
  },

  // Safe room skins
  {
    id: 'safe_default',
    facade: { color: 0xe0884f, roof: 0x4a4662, roofKind: 'flat' },
    rooms: { safe: { floor: F.SAFE } },
    propSkins: { shelf: 'default', console: 'default' },
  },
  {
    id: 'safe_bunker',
    facade: { color: 0x6a6788, roof: 0x3a3640, roofKind: 'flat', plain: true },
    rooms: { safe: { floor: F.SAFE } },
    propSkins: { shelf: 'warehouse', console: 'industrial' },
  },
  {
    id: 'safe_dreamwell',
    facade: { color: 0x6a2a86, roof: 0x2c2340, roofKind: 'flat' },
    rooms: { safe: { floor: F.SAFE } },
    propSkins: { shelf: 'pharmacy', console: 'reactor' },
  },

  // Warehouse skins
  {
    id: 'depot',
    facade: { color: 0x7d7a94, roof: 0x4a4662, roofKind: 'flat', plain: true },
    rooms: {
      floor: { area: 'industrial', floor: F.CONCRETE },
      catwalk: { area: 'industrial', floor: F.CONCRETE },
    },
    propSkins: { shelf: 'warehouse', counter: 'industrial', console: 'industrial' },
  },
  {
    id: 'fish_market',
    facade: { color: 0x6f9fc8, roof: 0x3f5560, roofKind: 'flat' },
    rooms: {
      floor: { area: 'fish market', floor: F.TILES },
      catwalk: { area: 'industrial', floor: F.CONCRETE },
    },
    propSkins: { shelf: 'warehouse', counter: 'diner', console: 'default' },
  },
  {
    id: 'hangar',
    facade: { color: 0x3f5560, roof: 0x2c2340, roofKind: 'flat', plain: true },
    rooms: {
      floor: { area: 'plant', floor: F.CONCRETE },
      catwalk: { area: 'plant', floor: F.CONCRETE },
    },
    propSkins: { shelf: 'warehouse', counter: 'industrial', console: 'reactor' },
  },

  // Motel / apartment wing skins
  {
    id: 'forty_winks',
    facade: { color: 0xf6d2b0, roof: 0x5ff2e0, roofKind: 'flat' },
    rooms: {
      room: { floor: F.WOOD },
      walkway: { floor: F.CONCRETE },
    },
    propSkins: { desk: 'office', kiosk: 'coffee' },
  },
  {
    id: 'boardwalk_inn',
    facade: { color: 0xffd6e3, roof: 0x2bb3c2, roofKind: 'flat' },
    rooms: {
      room: { area: 'pavilion', floor: F.WOOD },
      walkway: { floor: F.WOOD },
    },
    propSkins: { desk: 'reception', kiosk: 'snacks' },
  },
  {
    id: 'apartments',
    facade: { color: 0xc97a6a, roof: 0x4a4662, roofKind: 'flat' },
    rooms: {
      room: { floor: F.INTERIOR },
      walkway: { floor: F.CONCRETE },
    },
    propSkins: { desk: 'executive', kiosk: 'default' },
  },

  // Security kiosk skins
  {
    id: 'checkpoint',
    facade: { color: 0x8a87a6, roof: 0x4a4662, roofKind: 'flat', plain: true },
    rooms: { booth: { area: 'industrial', floor: F.CONCRETE } },
    propSkins: { console: 'industrial' },
  },
  {
    id: 'dreamwell_gate',
    facade: { color: 0x6a2a86, roof: 0x2c2340, roofKind: 'flat' },
    rooms: { booth: { area: 'sleep clinic', floor: F.TILES } },
    propSkins: { console: 'reactor' },
  },
  {
    id: 'ticket_booth',
    facade: { color: 0xf6e2a8, roof: 0xd6457f, roofKind: 'flat' },
    rooms: { booth: { area: 'boardwalk_shop', floor: F.WOOD } },
    propSkins: { console: 'default' },
  },
  {
    id: 'guard_post',
    facade: { color: 0x5f6b3f, roof: 0x3a3f2d, roofKind: 'flat', plain: true },
    rooms: { booth: { area: 'industrial', floor: F.CONCRETE, dressing: 'industrial' } },
    propSkins: { console: 'industrial' },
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
    skins: ['pizzeria', 'diner', 'surf_shop', 'kwik_mart', 'beach_shop'],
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
      { lv: 0, type: 'pallet', x: 1, z: 6, w: 1, d: 1 },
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
      { lv: 1, type: 'bed', x: 1, z: 1, w: 2, d: 2, rot: 0 },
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

  // 4. Sealed Safe Room (8x8, 1 storey): F.SAFE checkpoint/start room with entry & exit shutters
  {
    id: 'safe_room',
    w: 8,
    d: 8,
    storeys: 1,
    wallKind: WALL.BUILDING,
    defaultSkin: 'safe_default',
    skins: ['safe_default', 'safe_bunker', 'safe_dreamwell'],
    rooms: [{ id: 'safe', role: 'safe', lv: 0, x0: 1, z0: 1, x1: 6, z1: 6, floor: F.SAFE }],
    openings: [
      {
        socket: 'entry',
        lv: 0,
        x0: 3,
        z0: 0,
        x1: 4,
        z1: 0,
        floor: F.SAFE,
        kind: 'shutter',
        label: 'Safe room entry door',
      },
      {
        socket: 'exit',
        lv: 0,
        x0: 3,
        z0: 7,
        x1: 4,
        z1: 7,
        floor: F.SAFE,
        kind: 'shutter',
        label: 'Safe room exit door',
      },
    ],
    props: [
      { role: 'shelf', lv: 0, type: 'shelf', x: 1, z: 2, w: 1, d: 2, look: 'shelf_kit' },
      { role: 'console', lv: 0, type: 'terminal', x: 6, z: 5, w: 1, d: 1, look: 'console_kit' },
    ],
    lamps: [
      { lv: 0, x: 3.5, z: 2.5 },
      { lv: 0, x: 4.5, z: 5.5 },
    ],
    anchors: {
      spawn: { lv: 0, x: 4, z: 4 },
      supplies: { lv: 0, x: 2.5, z: 3 },
      exitSwitch: { lv: 0, x: 5.5, z: 5.5 },
    },
  },

  // 5. Two-Storey Warehouse with Mezzanine Catwalk (14x12, 2 storeys, double-height open bay)
  {
    id: 'warehouse',
    w: 14,
    d: 12,
    storeys: 2,
    wallKind: WALL.BUILDING,
    defaultSkin: 'depot',
    skins: ['depot', 'fish_market', 'hangar'],
    rooms: [
      { id: 'floor', role: 'floor', lv: 0, x0: 1, z0: 1, x1: 12, z1: 10, floor: F.CONCRETE },
      // U-shaped mezzanine catwalk on lv 1 overlooking the open loading bay
      { id: 'catwalk', role: 'catwalk', lv: 1, x0: 1, z0: 1, x1: 12, z1: 10, floor: F.CONCRETE },
    ],
    opens: [{ lv: 1, x0: 4, z0: 4, x1: 9, z1: 8 }],
    stairs: [{ lv: 0, x0: 2, z0: 8, x1: 5, z1: 9, dir: '-x', floor: F.CONCRETE }],
    openings: [
      { socket: 'front', lv: 0, x0: 6, z0: 0, x1: 8, z1: 0, floor: F.CONCRETE, kind: 'open' },
      {
        socket: 'loading',
        lv: 0,
        x0: 6,
        z0: 11,
        x1: 8,
        z1: 11,
        floor: F.CONCRETE,
        kind: 'shutter',
        label: 'Warehouse loading shutter',
      },
      {
        socket: 'catwalk_east',
        lv: 1,
        x0: 13,
        z0: 5,
        x1: 13,
        z1: 6,
        floor: F.CONCRETE,
        kind: 'open',
      },
    ],
    props: [
      { role: 'shelf', lv: 0, type: 'shelf', x: 1, z: 2, w: 1, d: 3, look: 'shelf_kit' },
      { role: 'shelf', lv: 0, type: 'shelf', x: 12, z: 2, w: 1, d: 3, look: 'shelf_kit' },
      { role: 'counter', lv: 0, type: 'counter', x: 10, z: 8, w: 2, d: 1, look: 'counter_kit' },
      { role: 'console', lv: 1, type: 'terminal', x: 11, z: 2, w: 1, d: 1, look: 'console_kit' },
    ],
    lamps: [
      { lv: 0, x: 4, z: 5 },
      { lv: 0, x: 10, z: 5 },
      { lv: 1, x: 7, z: 2 },
      { lv: 1, x: 11, z: 6 },
    ],
    anchors: {
      bay: { lv: 0, x: 7, z: 6 },
      mezzanine: { lv: 1, x: 7, z: 2 },
    },
  },

  // 6. Two-Storey Motel / Apartment Wing (14x9, 2 storeys): clear walkway + 2 rooms per floor + central stair core
  {
    id: 'motel_wing',
    w: 14,
    d: 9,
    storeys: 2,
    wallKind: WALL.BUILDING,
    defaultSkin: 'forty_winks',
    skins: ['forty_winks', 'boardwalk_inn', 'apartments'],
    rooms: [
      { id: 'walkway_g', role: 'walkway', lv: 0, x0: 1, z0: 1, x1: 12, z1: 2, floor: F.CONCRETE },
      { id: 'stair_hall_g', role: 'walkway', lv: 0, x0: 5, z0: 3, x1: 12, z1: 4, floor: F.CONCRETE },
      { id: 'room_g1', role: 'room', lv: 0, x0: 1, z0: 3, x1: 4, z1: 7, floor: F.WOOD },
      { id: 'room_g2', role: 'room', lv: 0, x0: 7, z0: 5, x1: 12, z1: 7, floor: F.WOOD },
      { id: 'walkway_u', role: 'walkway', lv: 1, x0: 1, z0: 1, x1: 12, z1: 2, floor: F.CONCRETE },
      {
        id: 'stair_landing_u',
        role: 'walkway',
        lv: 1,
        x0: 10,
        z0: 3,
        x1: 12,
        z1: 4,
        floor: F.CONCRETE,
      },
      { id: 'room_u1', role: 'room', lv: 1, x0: 1, z0: 3, x1: 5, z1: 7, floor: F.WOOD },
      { id: 'room_u2', role: 'room', lv: 1, x0: 7, z0: 5, x1: 12, z1: 7, floor: F.WOOD },
    ],
    fills: [
      { lv: 0, x0: 1, z0: 3, x1: 1, z1: 3 },
      { lv: 0, x0: 4, z0: 3, x1: 4, z1: 3 },
      { lv: 0, x0: 7, z0: 5, x1: 9, z1: 5 },
      { lv: 0, x0: 12, z0: 5, x1: 12, z1: 5 },
      { lv: 1, x0: 1, z0: 3, x1: 1, z1: 3 },
      { lv: 1, x0: 4, z0: 3, x1: 5, z1: 3 },
      { lv: 1, x0: 7, z0: 5, x1: 9, z1: 5 },
      { lv: 1, x0: 12, z0: 5, x1: 12, z1: 5 },
    ],
    stairs: [{ lv: 0, x0: 7, z0: 3, x1: 9, z1: 4, dir: '+x', floor: F.CONCRETE }],
    openings: [
      { socket: 'west', lv: 0, x0: 0, z0: 1, x1: 0, z1: 2, floor: F.CONCRETE, kind: 'open' },
      { socket: 'east', lv: 0, x0: 13, z0: 1, x1: 13, z1: 2, floor: F.CONCRETE, kind: 'open' },
    ],
    props: [
      { lv: 0, type: 'bed', x: 1, z: 6, w: 2, d: 2, rot: Math.PI },
      { role: 'desk', lv: 0, type: 'desk', x: 7, z: 6, w: 2, d: 1, look: 'desk_kit' },
      { lv: 1, type: 'bed', x: 1, z: 6, w: 2, d: 2, rot: Math.PI },
      { role: 'kiosk', lv: 1, type: 'terminal', x: 12, z: 6, w: 1, d: 1, look: 'vending_kit' },
    ],
    lamps: [
      { lv: 0, x: 3, z: 5.5 },
      { lv: 0, x: 10, z: 6.5 },
      { lv: 1, x: 3, z: 5.5 },
      { lv: 1, x: 10, z: 6.5 },
    ],
    anchors: {
      groundWest: { lv: 0, x: 3, z: 5.5 },
      upperEast: { lv: 1, x: 10, z: 6.5 },
    },
  },

  // 7. Compact Security Kiosk / Gatehouse (6x6, 1 storey)
  {
    id: 'security_kiosk',
    w: 6,
    d: 6,
    storeys: 1,
    wallKind: WALL.BUILDING,
    defaultSkin: 'checkpoint',
    skins: ['checkpoint', 'dreamwell_gate', 'ticket_booth', 'guard_post'],
    rooms: [{ id: 'booth', role: 'booth', lv: 0, x0: 1, z0: 1, x1: 4, z1: 4, floor: F.CONCRETE }],
    openings: [
      { socket: 'front', lv: 0, x0: 2, z0: 0, x1: 3, z1: 0, floor: F.CONCRETE, kind: 'open' },
      { socket: 'side', lv: 0, x0: 5, z0: 2, x1: 5, z1: 3, floor: F.CONCRETE, kind: 'open' },
    ],
    props: [
      { role: 'console', lv: 0, type: 'terminal', x: 1, z: 3, w: 1, d: 1, look: 'console_kit' },
    ],
    lamps: [{ lv: 0, x: 3, z: 3 }],
    anchors: {
      terminal: { lv: 0, x: 2.5, z: 3 },
    },
  },
];
