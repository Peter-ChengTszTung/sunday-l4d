// Static linter for the Room Furnishing / Interior Kit Builder (shared/rooms.ts).
// Furnishes a 4-door test room (N/S/E/W openings) with every registered RoomKit, plus narrow rooms,
// upper-storey rooms with incoming stairs + open-air balconies, and opts.skin overrides.
// Verifies:
//   - Brute-width (2x2) navigable paths across both W->E and N->S,
//   - zero doorway-buffer encroachment on all 4 walls,
//   - zero overlapping prop footprints, valid PROP_SIZE & rot-vs-mesh axis alignment,
//   - valid AreaStyle names and zero blueprint errors (incl. chapters).
// Usage: npm run check:rooms
import { CHAPTERS, getLevel } from '../shared/chapters';
import { TILE } from '../shared/constants';
import { ALL_OPEN, F, Level, LevelBuilder, WALL, propSizeFault } from '../shared/level';
import { MapLayout } from '../shared/layout';
import { ROOM_KITS } from '../shared/rooms';
import { validateChapter } from '../shared/validate';
import { AREA_STYLES } from '../client/src/areas';
import { BLUEPRINTS, evalBlueprint } from '../client/src/blueprints';

const VALID_AREAS = new Set(AREA_STYLES.map((s) => s.name));
const issues: string[] = [];
let totalProps = 0;

/** BFS over 2x2 walkable tile blocks on storey `lv` (guarantees >= 2-tile Brute-width lane). */
function bruteReachable2x2(
  L: Level,
  sx: number,
  sz: number,
  tx: number,
  tz: number,
  lv = 0,
): boolean {
  const { W, H } = L;
  const okCell = (x: number, z: number) =>
    L.inBounds(x, z) && !L.solidAt(x, z, ALL_OPEN, lv) && L.def.floor[L.node(x, z, lv)] !== F.NONE;
  const ok2x2 = (x: number, z: number) =>
    okCell(x, z) && okCell(x + 1, z) && okCell(x, z + 1) && okCell(x + 1, z + 1);
  let startX = -1,
    startZ = -1;
  for (const [dx, dz] of [
    [0, 0],
    [-1, 0],
    [0, -1],
    [-1, -1],
  ]) {
    if (ok2x2(sx + dx, sz + dz)) {
      startX = sx + dx;
      startZ = sz + dz;
      break;
    }
  }
  if (startX < 0) return false;
  const seen = new Uint8Array(W * H);
  const q: number[] = [startZ * W + startX];
  seen[startZ * W + startX] = 1;
  while (q.length) {
    const cur = q.shift()!;
    const cx = cur % W;
    const cz = (cur - cx) / W;
    if (tx >= cx && tx <= cx + 1 && tz >= cz && tz <= cz + 1) return true;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cx + dx,
        nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= W - 1 || nz >= H - 1) continue;
      const ni = nz * W + nx;
      if (seen[ni] || !ok2x2(nx, nz)) continue;
      seen[ni] = 1;
      q.push(ni);
    }
  }
  return false;
}

/** Verify rectangular prop rotation aligns visual long axis with w x d collision box. */
function checkPropRotAxis(
  tag: string,
  p: { type: string; w: number; d: number; look?: string; rot?: number },
) {
  if (p.w === p.d || p.rot === undefined) return;
  const isLocalZLong = p.type === 'bench' || p.type === 'barrier' || p.look === 'table';
  if (!isLocalZLong) return;
  const cos = Math.abs(Math.cos(p.rot));
  // For local-Z-long props: w > d needs |cos(rot)| ~ 0 (rot ~ ±PI/2); d > w needs |cos(rot)| ~ 1 (rot ~ 0/PI)
  if (p.w > p.d && cos > 0.2) {
    issues.push(
      `${tag}: ${p.type}(${p.look ?? 'plain'}) ${p.w}x${p.d} has misaligned rot=${p.rot.toFixed(2)}`,
    );
  } else if (p.d > p.w && cos < 0.8) {
    issues.push(
      `${tag}: ${p.type}(${p.look ?? 'plain'}) ${p.w}x${p.d} has misaligned rot=${p.rot.toFixed(2)}`,
    );
  }
}

for (const [kitId, kit] of ROOM_KITS) {
  if (kit.areaStyle && !VALID_AREAS.has(kit.areaStyle)) {
    issues.push(`kit '${kitId}' uses unknown AreaStyle '${kit.areaStyle}'`);
  }

  // 1. 4-door room (openings on W, E, N, S walls!) to test doorway buffers on every side
  const b = new LevelBuilder(28, 26, 1);
  b.walls(0, 0, 27, 25, WALL.BUILDING, 4.2);
  const lay = new MapLayout(b);

  const westHall = lay.zone('west_hall', { x: 2, z: 10, w: 3, d: 6, floor: F.CONCRETE });
  const room = lay.zone('room', {
    eastOf: westHall,
    gap: 1,
    w: 14,
    d: 12,
    align: 'center',
    floor: F.TILES,
  });
  const eastHall = lay.zone('east_hall', {
    eastOf: room,
    gap: 1,
    w: 3,
    d: 6,
    align: 'center',
    floor: F.CONCRETE,
  });
  const northHall = lay.zone('north_hall', {
    northOf: room,
    gap: 1,
    w: 6,
    d: 3,
    align: 'center',
    floor: F.CONCRETE,
  });
  const southHall = lay.zone('south_hall', {
    southOf: room,
    gap: 1,
    w: 6,
    d: 3,
    align: 'center',
    floor: F.CONCRETE,
  });
  const wConn = lay.connect(westHall, room, { width: 2, floor: F.TILES }).rect;
  const eConn = lay.connect(room, eastHall, { width: 2, floor: F.TILES }).rect;
  const nConn = lay.connect(northHall, room, { width: 2, floor: F.TILES }).rect;
  const sConn = lay.connect(room, southHall, { width: 2, floor: F.TILES }).rect;

  const res = lay.furnish(room, kitId);
  if (res.placed === 0) issues.push(`kit '${kitId}' placed 0 props`);
  totalProps += res.placed;

  b.start([[3, 12]]);
  b.reach(eastHall, { objective: `Cross ${kitId}` });

  const L = new Level(
    b.done({
      id: `room_${kitId}`,
      title: `Room Check: ${kitId}`,
      subtitle: 'Synthetic 4-Door Room',
      intro: 'Room linter harness',
    }),
  );

  // Brute-width (2x2) reachability W -> E and N -> S
  if (!bruteReachable2x2(L, 3, 12, eastHall.x0 + 1, Math.floor(eastHall.cz), 0)) {
    issues.push(`kit '${kitId}' blocked Brute (2x2) path from west_hall to east_hall`);
  }
  if (
    !bruteReachable2x2(
      L,
      Math.floor(northHall.cx),
      northHall.z0 + 1,
      Math.floor(southHall.cx),
      southHall.z0 + 1,
      0,
    )
  ) {
    issues.push(`kit '${kitId}' blocked Brute (2x2) path from north_hall to south_hall`);
  }

  // Doorway-buffer encroachment check: 2-tile entry vestibules inside room on all 4 doorways must be prop-free
  const vestibules = [
    { x0: room.x0, z0: wConn.z0, x1: room.x0 + 1, z1: wConn.z1 },
    { x0: room.x1 - 1, z0: eConn.z0, x1: room.x1, z1: eConn.z1 },
    { x0: nConn.x0, z0: room.z0, x1: nConn.x1, z1: room.z0 + 1 },
    { x0: sConn.x0, z0: room.z1 - 1, x1: sConn.x1, z1: room.z1 },
  ];

  // Prop overlaps, PROP_SIZE, rot-vs-axis, blueprint evaluation, doorway buffers
  const occ = new Set<string>();
  for (const p of L.def.props) {
    const fault = propSizeFault(p);
    if (fault) issues.push(`kit '${kitId}' prop '${p.type}' at (${p.x},${p.z}): ${fault}`);
    checkPropRotAxis(`kit '${kitId}'`, p);
    for (const v of vestibules) {
      if (p.x + p.w - 1 >= v.x0 && p.x <= v.x1 && p.z + p.d - 1 >= v.z0 && p.z <= v.z1) {
        issues.push(
          `kit '${kitId}' prop '${p.type}' at (${p.x},${p.z}) encroaches doorway vestibule`,
        );
      }
    }
    if (p.look && BLUEPRINTS.has(p.look)) {
      const ev = evalBlueprint(BLUEPRINTS.get(p.look)!, {
        skin: p.skin,
        propType: p.type,
        propLen: Math.max(p.w, p.d) * TILE,
      });
      for (const e of ev.errors) issues.push(`kit '${kitId}' blueprint ${p.look}: ${e}`);
    }
    for (let z = p.z; z < p.z + p.d; z++) {
      for (let x = p.x; x < p.x + p.w; x++) {
        const key = `${x},${z}`;
        if (occ.has(key)) issues.push(`kit '${kitId}' overlapping prop at (${x},${z})`);
        occ.add(key);
      }
    }
  }

  const report = validateChapter(L);
  for (const err of report.errors) {
    if (err.startsWith('start safe room')) continue;
    issues.push(`kit '${kitId}' validate error: ${err}`);
  }
}

// 2. Narrow room (d = 5) Brute-width check (regression for lounge north+south benches + center table pinch)
{
  const b = new LevelBuilder(20, 12, 1);
  b.walls(0, 0, 19, 11, WALL.BUILDING, 4.2);
  const lay = new MapLayout(b);
  const rm = lay.zone('narrow', { x: 3, z: 3, w: 14, d: 5, floor: F.WOOD });
  lay.furnish(rm, 'lounge');
  b.start([[4, 5]]);
  b.reach({ x0: 14, z0: 4, x1: 16, z1: 6 }, { objective: 'Cross narrow lounge' });
  const L = new Level(b.done({ id: 'room_narrow', title: 'Narrow', subtitle: '', intro: '' }));
  if (!bruteReachable2x2(L, 4, 5, 15, 5, 0)) {
    issues.push(`narrow d=5 lounge room pinched Brute (2x2) lane`);
  }
}

// 3. Upper-storey room with incoming lv=0 stair + open-air balcony edge + opts.skin precedence
{
  const b = new LevelBuilder(22, 18, 2);
  b.walls(0, 0, 21, 17, WALL.BUILDING, 8.4);
  const lay = new MapLayout(b);
  lay.zone('ground', { lv: 0, x: 2, z: 2, w: 16, d: 14, floor: F.CONCRETE });
  const upper = lay.zone('upper', { lv: 1, x: 4, z: 6, w: 12, d: 8, floor: F.TILES });
  b.level(1);
  b.open(4, 5, 15, 5); // open-air balcony along north edge of upper room
  b.level(0);
  b.stairs(8, 3, 9, 5, '+z'); // rises north->south into upper room at (8..9, 6)
  lay.furnish(upper, 'office', { skin: 'coffee' });
  b.start([[8, 2]]);
  b.reach(upper, { objective: 'Climb to upper office' });
  const L = new Level(b.done({ id: 'room_upper', title: 'Upper', subtitle: '', intro: '' }));
  // Stair top landing (8..9, 6) must be unobstructed and reachable!
  const dist = L.distanceField([L.node(8, 2, 0)], ALL_OPEN);
  if (dist[L.node(8, 6, 1)] >= 32767 || dist[L.node(9, 6, 1)] >= 32767) {
    issues.push(`upper-storey furnishRoom blocked incoming stair top landing`);
  }
  // No wall props may back against the open-air balcony at z = 5
  for (const p of L.def.props) {
    if ((p.lv ?? 0) === 1 && p.z === 6 && p.type === 'shelf') {
      issues.push(`upper-storey furnishRoom placed shelf at (${p.x},${p.z}) backed by open air`);
    }
    if (p.look && BLUEPRINTS.has(p.look)) {
      const ev = evalBlueprint(BLUEPRINTS.get(p.look)!, {
        skin: p.skin,
        propType: p.type,
        propLen: Math.max(p.w, p.d) * TILE,
      });
      for (const e of ev.errors) issues.push(`opts.skin test (${p.look}): ${e}`);
    }
  }
}

// 4. Scan real CHAPTERS for invalid AreaStyle names in areaOverrides
for (let i = 0; i < CHAPTERS.length; i++) {
  const CL = getLevel(i);
  for (const o of CL.def.areaOverrides ?? []) {
    if (!VALID_AREAS.has(o.style)) {
      issues.push(`chapter ${CL.def.id}: areaStyle uses unknown AreaStyle '${o.style}'`);
    }
  }
}

if (issues.length) {
  console.error(`FAIL check:rooms (${issues.length} issue(s)):`);
  for (const msg of issues) console.error(`  - ${msg}`);
  process.exit(1);
}

console.log(
  `OK   check:rooms (${ROOM_KITS.size} kits, ${totalProps} props placed, 4-door Brute + upper-storey + ${CHAPTERS.length} chapters verified, 0 issues)`,
);
