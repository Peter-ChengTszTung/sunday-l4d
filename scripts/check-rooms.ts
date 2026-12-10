// Static linter for the Room Furnishing / Interior Kit Builder (shared/rooms.ts).
// Furnishes a synthetic test room with every registered RoomKit and verifies:
//   - at least one colliding prop placed,
//   - all doorways & opposite exits stay reachable (unobstructed Brute-width paths),
//   - zero doorway-buffer encroachment,
//   - zero overlapping prop footprints,
//   - clean PROP_SIZE and validateChapter structural checks.
// Usage: npm run check:rooms
import { ALL_OPEN, F, Level, LevelBuilder, WALL, propSizeFault } from '../shared/level';
import { MapLayout } from '../shared/layout';
import { ROOM_KITS } from '../shared/rooms';
import { validateChapter } from '../shared/validate';

const issues: string[] = [];
let totalProps = 0;

for (const [kitId] of ROOM_KITS) {
  const b = new LevelBuilder(26, 20, 1);
  b.walls(0, 0, 25, 19, WALL.BUILDING, 4.2);
  const lay = new MapLayout(b);

  const westHall = lay.zone('west_hall', { x: 2, z: 7, w: 3, d: 6, floor: F.CONCRETE });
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
  lay.connect(westHall, room, { width: 2, floor: F.TILES });
  lay.connect(room, eastHall, { width: 2, floor: F.TILES });

  const res = lay.furnish(room, kitId);
  if (res.placed === 0) issues.push(`kit '${kitId}' placed 0 props`);
  totalProps += res.placed;

  b.start([[3, 9]]);
  b.reach(eastHall, { objective: `Cross ${kitId}` });

  const L = new Level(
    b.done({
      id: `room_${kitId}`,
      title: `Room Check: ${kitId}`,
      subtitle: 'Synthetic Room',
      intro: 'Room linter harness',
    }),
  );

  // 1. Cross-room reachability (west hall -> east hall)
  const dist = L.distanceField([L.node(3, 9, 0)], ALL_OPEN);
  if (dist[L.node(eastHall.x0 + 1, Math.floor(eastHall.cz), 0)] >= 32767) {
    issues.push(`kit '${kitId}' blocked path from west_hall to east_hall`);
  }

  // 2. No overlapping prop footprints & valid PROP_SIZE
  const occ = new Set<string>();
  for (const p of L.def.props) {
    const fault = propSizeFault(p);
    if (fault) issues.push(`kit '${kitId}' prop '${p.type}' at (${p.x},${p.z}): ${fault}`);
    for (let z = p.z; z < p.z + p.d; z++) {
      for (let x = p.x; x < p.x + p.w; x++) {
        const key = `${x},${z}`;
        if (occ.has(key)) issues.push(`kit '${kitId}' overlapping prop at (${x},${z})`);
        occ.add(key);
      }
    }
  }

  // 3. Structural validation
  const report = validateChapter(L);
  for (const err of report.errors) {
    if (err.startsWith('start safe room')) continue;
    issues.push(`kit '${kitId}' validate: ${err}`);
  }
}

if (issues.length) {
  console.error(`FAIL check:rooms (${issues.length} issue(s)):`);
  for (const msg of issues) console.error(`  - ${msg}`);
  process.exit(1);
}

console.log(
  `OK   check:rooms (${ROOM_KITS.size} kits, ${totalProps} total props placed, 0 issues)`,
);
