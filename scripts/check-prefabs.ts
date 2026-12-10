// Static linter for all multi-storey BuildingPrefabs (shared/prefabs/).
// Stamps each prefab at all 4 rotations (0/90/180/270) and every declared skin onto a synthetic courtyard,
// then verifies reachability to every room & anchor (including upper storeys), lighting, and chapter validation.
// Usage: npm run check:prefabs
import { ALL_OPEN, F, Level, LevelBuilder, WALL } from '../shared/level';
import { BSKINS, PREFABS, rotatedSize, stampPrefab, type Rot90 } from '../shared/prefabs';
import { validateChapter } from '../shared/validate';

const ROTS: Rot90[] = [0, 90, 180, 270];
const PAD = 6;

let checked = 0;
let failures = 0;

for (const prefab of PREFABS.values()) {
  const skinIds = prefab.skins?.length ? prefab.skins : [prefab.defaultSkin];
  for (const skinId of skinIds) {
    if (!BSKINS.has(skinId)) {
      failures++;
      console.error(`FAIL ${prefab.id}: unknown skin '${skinId}'`);
      continue;
    }
    for (const rot of ROTS) {
      checked++;
      const tag = `${prefab.id}[${skinId}@${rot}deg]`;
      const issues: string[] = [];

      const { w: rw, d: rd } = rotatedSize(prefab.w, prefab.d, rot);
      const W = rw + PAD * 2;
      const H = rd + PAD * 2;
      const b = new LevelBuilder(W, H, prefab.storeys);
      b.walls(0, 0, W - 1, H - 1, WALL.BUILDING, prefab.storeys * 4.2);
      b.carve(2, 2, W - 3, H - 3, F.ASPHALT);

      // Stamp prefab in the middle of the courtyard
      const res = stampPrefab(b, prefab.id, { x: PAD, z: PAD, lv: 0, rot, skin: skinId });

      // Add minimal start + steps (opening any prefab doors) so Level & validateChapter can run
      b.start([[3, 3]]);
      const doorIds = Object.values(res.doors);
      if (doorIds.length) {
        b.reach({ x0: 2, z0: 2, x1: 4, z1: 4 }, { objective: 'Open prefab doors', opens: doorIds });
      }
      const firstRoom = Object.values(res.rooms)[0];
      b.reach(firstRoom, { objective: 'Reach room' });

      let L: Level;
      try {
        L = new Level(
          b.done({
            id: `prefab_${prefab.id}`,
            title: prefab.id,
            subtitle: skinId,
            intro: 'Prefab lint harness',
          }),
        );
      } catch (err) {
        failures++;
        console.error(
          `FAIL ${tag}: build error: ${err instanceof Error ? err.message : String(err)}`,
        );
        continue;
      }

      // 1. Reachability from courtyard (3,3,lv0) with all doors open to every room & anchor
      const startNode = L.node(3, 3, 0);
      const dist = L.distanceField([startNode], ALL_OPEN);
      for (const [roomId, r] of Object.entries(res.rooms)) {
        let reachable = false;
        for (let z = r.z0; z <= r.z1 && !reachable; z++) {
          for (let x = r.x0; x <= r.x1 && !reachable; x++) {
            if (dist[L.node(x, z, r.lv)] < 32767) reachable = true;
          }
        }
        if (!reachable) issues.push(`room '${roomId}' (lv ${r.lv}) is unreachable from exterior`);
      }

      for (const [anchorId, a] of Object.entries(res.anchors)) {
        const tx = Math.floor(a.x);
        const tz = Math.floor(a.z);
        if (!L.inBounds(tx, tz) || dist[L.node(tx, tz, a.lv)] >= 32767) {
          issues.push(`anchor '${anchorId}' (${tx},${tz}, lv ${a.lv}) is unreachable or blocked`);
        }
      }

      // 2. Lighting check: at least one lamp per storey of the prefab
      for (let k = 0; k < prefab.storeys; k++) {
        const hasLamp = (prefab.lamps ?? []).some((lm) => lm.lv === k);
        if (!hasLamp) issues.push(`storey ${k} has no lamp`);
      }

      // 3. Run validateChapter for structural errors (stairs, prop sizes, wall/ramp issues; ignore synthetic start safe-room rules)
      const report = validateChapter(L);
      for (const msg of report.errors) {
        if (msg.startsWith('start safe room')) continue;
        issues.push(`validate: ${msg}`);
      }

      if (issues.length) {
        failures++;
        console.error(`FAIL ${tag}:`);
        for (const msg of issues) console.error(`  - ${msg}`);
      } else {
        console.log(
          `OK   ${tag} (${rw}x${rd}x${prefab.storeys}, ${Object.keys(res.rooms).length} rooms, ${Object.keys(res.doors).length} doors)`,
        );
      }
    }
  }
}

console.log(
  `\nChecked ${checked} prefab variants across ${PREFABS.size} prefabs: ${failures} failure(s).`,
);
if (failures > 0) process.exit(1);
