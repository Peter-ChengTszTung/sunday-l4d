// Static linter for all multi-storey BuildingPrefabs (shared/prefabs/).
// Stamps each prefab at all 4 rotations (0/90/180/270), mirrored variants, upper-storey baseLv,
// and single-opening-open internal connectivity tests; verifies reachability, gable roof height,
// AreaStyle/DressingKit/PropBlueprint skin validity, lighting, prop bounds, and validateChapter.
// Usage: npm run check:prefabs
import { STOREY, TILE } from '../shared/constants';
import { ALL_OPEN, F, Level, LevelBuilder, WALL } from '../shared/level';
import { BSKINS, PREFABS, rotatedSize, stampPrefab, type Rot90 } from '../shared/prefabs';
import { validateChapter } from '../shared/validate';
import { AREA_STYLES, buildings, type Grid } from '../client/src/areas';
import { BLUEPRINTS, evalBlueprint } from '../client/src/blueprints';
import { DRESSING_KITS } from '../client/src/dressing/index';

/** Headless equivalent of client/src/worldkit.ts storeysOf() without pulling in DOM/PlayCanvas. */
function buildWallGrid(L: Level): Grid {
  const def = L.def,
    { WH, levels, N } = L;
  const wall = new Uint8Array(N),
    base = new Float32Array(N),
    top = new Float32Array(N),
    look = Uint8Array.from(def.floor);
  const isWallNode = (n: number) => def.floor[n] === F.NONE && !def.air[n];
  for (let c = 0; c < WH; c++) {
    for (let k = 0; k < levels;) {
      const n = k * WH + c;
      if (!(isWallNode(n) && (k === 0 || def.wallH[n] > 0))) {
        k++;
        continue;
      }
      let j = k + 1;
      while (j < levels && isWallNode(j * WH + c) && def.wallH[j * WH + c] === 0) j++;
      const t = j < levels ? Math.min(def.wallH[n], j * STOREY) : def.wallH[n];
      for (let i = k; i < j; i++) {
        wall[i * WH + c] = 1;
        base[i * WH + c] = k * STOREY;
        top[i * WH + c] = t;
      }
      k = j;
    }
  }
  return { levels, WH, wall, base, top, look };
}

const ROTS: Rot90[] = [0, 90, 180, 270];
const PAD = 6;
const VALID_AREAS = new Set(AREA_STYLES.map((s) => s.name));

let checked = 0;
let failures = 0;

for (const prefab of PREFABS.values()) {
  if (!BSKINS.has(prefab.defaultSkin)) {
    failures++;
    console.error(`FAIL ${prefab.id}: unknown defaultSkin '${prefab.defaultSkin}'`);
    continue;
  }
  const skinIds = prefab.skins?.length ? prefab.skins : [prefab.defaultSkin];
  for (const skinId of skinIds) {
    const sk = BSKINS.get(skinId);
    if (!sk) {
      failures++;
      console.error(`FAIL ${prefab.id}: unknown skin '${skinId}'`);
      continue;
    }

    // Validate semantic skin references against client registries
    for (const [role, rs] of Object.entries(sk.rooms)) {
      if (rs.area && !VALID_AREAS.has(rs.area)) {
        failures++;
        console.error(
          `FAIL ${prefab.id}[${skinId}]: room '${role}' uses unknown AreaStyle '${rs.area}'`,
        );
      }
      if (rs.dressing && !DRESSING_KITS.has(rs.dressing)) {
        failures++;
        console.error(
          `FAIL ${prefab.id}[${skinId}]: room '${role}' uses unknown DressingKit '${rs.dressing}'`,
        );
      }
    }

    // Test all 4 rotations + mirrored 0° & 90° (on default skin to stay fast)
    const variants: { rot: Rot90; mirrorX: boolean; baseLv: number }[] = ROTS.map((rot) => ({
      rot,
      mirrorX: false,
      baseLv: 0,
    }));
    if (skinId === prefab.defaultSkin) {
      variants.push({ rot: 0, mirrorX: true, baseLv: 0 });
      variants.push({ rot: 90, mirrorX: true, baseLv: 0 });
      if (prefab.storeys === 1) variants.push({ rot: 0, mirrorX: false, baseLv: 1 });
    }

    for (const { rot, mirrorX, baseLv } of variants) {
      checked++;
      const tag = `${prefab.id}[${skinId}@${rot}deg${mirrorX ? ':mir' : ''}${baseLv > 0 ? `:lv${baseLv}` : ''}]`;
      const issues: string[] = [];

      const { w: rw, d: rd } = rotatedSize(prefab.w, prefab.d, rot);
      const W = rw + PAD * 2;
      const H = rd + PAD * 2;
      const levels = Math.min(4, baseLv + prefab.storeys + 1);
      const b = new LevelBuilder(W, H, levels);
      b.walls(0, 0, W - 1, H - 1, WALL.BUILDING, levels * STOREY);
      b.carve(2, 2, W - 3, H - 3, F.ASPHALT);
      if (baseLv > 0) {
        b.level(baseLv);
        b.carve(2, 2, W - 3, H - 3, F.CONCRETE);
        b.level(0);
        b.stairs(3, 4, 5, 5, '+x');
      }

      const res = stampPrefab(b, prefab.id, {
        x: PAD,
        z: PAD,
        lv: baseLv,
        rot,
        mirrorX,
        skin: skinId,
      });

      b.start(baseLv > 0 ? [[2, 4]] : [[3, 3]]);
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

      // 1. Reachability from exterior to every room & anchor
      const startNode = L.node(3, 3, baseLv);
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

      // 2. Prop overlap, bounds, and blueprint skin checks
      const occ = new Set<string>();
      for (const p of L.def.props) {
        if (
          p.x < res.rect.x0 ||
          p.z < res.rect.z0 ||
          p.x + p.w - 1 > res.rect.x1 ||
          p.z + p.d - 1 > res.rect.z1
        ) {
          issues.push(`prop '${p.type}' at (${p.x},${p.z}) spills outside prefab rect`);
        }
        for (let pz = p.z; pz < p.z + p.d; pz++) {
          for (let px = p.x; px < p.x + p.w; px++) {
            const key = `${px},${pz},${p.lv ?? 0}`;
            if (occ.has(key)) issues.push(`overlapping props at (${px},${pz},lv${p.lv ?? 0})`);
            occ.add(key);
          }
        }
        if (p.look && BLUEPRINTS.has(p.look)) {
          const bp = BLUEPRINTS.get(p.look)!;
          const ev = evalBlueprint(bp, {
            skin: p.skin,
            color: p.color,
            propType: p.type,
            propLen: Math.max(p.w, p.d) * TILE,
          });
          for (const e of ev.errors) issues.push(`blueprint ${p.look}: ${e}`);
        }
      }

      // 3. Lamps must sit on walkable interior floor (never inside walls or props)
      for (const lm of L.def.lamps) {
        const lx = Math.floor(lm.x / TILE);
        const lz = Math.floor(lm.z / TILE);
        const llv = Math.round((lm.y ?? 0) / STOREY);
        const ni = L.node(lx, lz, llv);
        if (L.def.floor[ni] === F.NONE) {
          issues.push(`lamp at (${lx},${lz},lv${llv}) sits inside solid wall`);
        }
      }
      for (let k = 0; k < prefab.storeys; k++) {
        const hasLamp = (prefab.lamps ?? []).some((lm) => lm.lv === k);
        if (!hasLamp) issues.push(`storey ${k} has no lamp`);
      }

      // 4. Roof height check via real areas.ts buildings() pipeline (catches multi-storey gable roof bugs)
      if (sk.facade.roofKind === 'gable' && baseLv === 0) {
        const S = buildWallGrid(L);
        const { roofs } = buildings(L.def, S);
        const expectedTop = (prefab.wallH ?? prefab.storeys * STOREY) - 0.1;
        const hit = roofs.find((rf) => rf.x0 === PAD && rf.z0 === PAD);
        if (!hit) {
          issues.push(`expected gable roof at (${PAD},${PAD}) was not emitted`);
        } else if (hit.y < expectedTop) {
          issues.push(
            `gable roof sits at y=${hit.y.toFixed(2)} m (expected >= ${expectedTop.toFixed(2)} m)`,
          );
        }
      }

      // 5. validateChapter errors & warnings (ignore synthetic safe-room/holdout/path rules)
      const report = validateChapter(L);
      for (const msg of report.errors) {
        if (msg.startsWith('start safe room')) continue;
        issues.push(`validate error: ${msg}`);
      }
      for (const msg of report.warnings) {
        if (
          msg.includes('Big Hold On') ||
          msg.includes('start safe room') ||
          msg.includes('last step should be a gather') ||
          msg === `storey ${levels - 1} has no walkable floor`
        )
          continue;
        issues.push(`validate warn: ${msg}`);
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

  // 6. Single-opening internal connectivity test: with only ONE ground opening left open and all others walled,
  // every room and upper storey must still be reachable internally!
  const groundOpenings = prefab.openings.filter((o) => o.lv === 0);
  if (groundOpenings.length > 1) {
    for (const activeOp of groundOpenings) {
      checked++;
      const tag = `${prefab.id}[only:${activeOp.socket}]`;
      const W = prefab.w + PAD * 2;
      const H = prefab.d + PAD * 2;
      const b = new LevelBuilder(W, H, Math.min(4, prefab.storeys + 1));
      b.walls(0, 0, W - 1, H - 1, WALL.BUILDING, (prefab.storeys + 1) * STOREY);
      b.carve(2, 2, W - 3, H - 3, F.ASPHALT);
      const doors: Record<string, 'open' | 'walled'> = {};
      for (const op of prefab.openings) {
        doors[op.socket] = op.socket === activeOp.socket ? 'open' : 'walled';
      }
      const res = stampPrefab(b, prefab.id, { x: PAD, z: PAD, lv: 0, rot: 0, doors });
      b.start([[3, 3]]);
      b.reach(Object.values(res.rooms)[0], { objective: 'Reach room' });
      const L = new Level(
        b.done({
          id: `prefab_conn_${prefab.id}`,
          title: prefab.id,
          subtitle: activeOp.socket,
          intro: '',
        }),
      );
      const dist = L.distanceField([L.node(3, 3, 0)], ALL_OPEN);
      const issues: string[] = [];
      for (const [roomId, r] of Object.entries(res.rooms)) {
        let ok = false;
        for (let z = r.z0; z <= r.z1 && !ok; z++)
          for (let x = r.x0; x <= r.x1 && !ok; x++) if (dist[L.node(x, z, r.lv)] < 32767) ok = true;
        if (!ok) {
          issues.push(
            `room '${roomId}' (lv ${r.lv}) unreachable when only '${activeOp.socket}' is open`,
          );
        }
      }
      if (issues.length) {
        failures++;
        console.error(`FAIL ${tag}:`);
        for (const msg of issues) console.error(`  - ${msg}`);
      } else {
        console.log(
          `OK   ${tag} (all ${Object.keys(res.rooms).length} rooms reachable internally)`,
        );
      }
    }
  }
}

console.log(
  `\nChecked ${checked} prefab variants across ${PREFABS.size} prefabs: ${failures} failure(s).`,
);
if (failures > 0) process.exit(1);
