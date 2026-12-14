# Composable builders

How new maps, props, buildings and atmosphere are authored. Each builder compiles down to `LevelBuilder` (`b`,
`shared/level.ts`); most hang off `const lay = new MapLayout(b)` (`shared/layout.ts`). New work uses these; legacy
chapters still carry raw coordinate blocks, `switch` cases in `client/src/proplooks.ts` and label regexes in
`client/src/areas.ts` / `client/src/dressing.ts`, which stay only for what already depends on them.

Every builder has its own check and a preview in the level viewer (`npm run dev`, then `/tools/level.html?...`).
Headless review boards from `scripts/render-*.ts` land in `docs/reviews/` (gitignored).

## Props

Declarative `PropBlueprint`s with semantic skin slots in `client/src/blueprints/` (schema `schema.ts`, shared parts
and palette skins in `kits.ts`, registry `index.ts`). Register the id in `PropLook` (`shared/level.ts`) and place it
with `b.prop(type, x, z, w, h, { look: '<id>', skin: '<skin>' })`. A new skin on an existing blueprint beats a new
prop. Footprints come from `PROP_SIZE` / `PROP_TOP` in `shared/level.ts`.

- Check: `npm run check:blueprints` (schema, grounding, floating parts, `PROP_SIZE`/`PROP_TOP`, tri budget).
- Review: `npx tsx scripts/render-prop.ts <id>`; preview `/tools/level.html?bp=<id>&skin=<skin>`.

## Buildings and zones

Reusable multi-storey buildings are `BuildingPrefab`s (`shared/prefabs/`) stamped with `lay.stamp(prefabId, opts)`;
street fronts with `lay.townhouseRow()`. Carve named areas with `lay.zone()` and set their look explicitly with
`b.areaStyle()` / `b.facadeStyle()`.

- Check: `npm run check:prefabs` (4 rotations × every skin: reachability, stairs, lamps).
- Review: `scripts/render-prefab.ts`, `scripts/render-review.ts`; preview `/tools/level.html?prefab=<id>&skin=<skin>`.

## Roads and parking

`shared/roads.ts`, `shared/spline-roads.ts`, `shared/planner.ts`: `lay.road()`, `lay.roadBend()` (90° bends,
doglegs, S-bends), `lay.splineRoad()`, `lay.terminatedStreet()`, `lay.offsetJunction()` (staggered T-junctions),
`lay.roundabout()` (octagonal), `lay.roadRamp()` (crests, grade-separated underpasses), `lay.planDistrict()`
(anchor-first districts), `lay.intersection()`, `lay.parkingDeck()`, `lay.garageRamp()`, `lay.parkingGarage()`, plus
45° chamfered corners with `b.bevel()`.

- Check: `npm run check:roads` (road/intersection/parking reachability, traffic sign clearance, bay/pillar alignment).
- Preview: `/tools/level.html?road=demo`.

### Higher-level city layers

Optional layers that compile down to the road builders:

- **Dual-Grid city** (`shared/dual-grid.ts`, `compileDualCity(b, spec)`): open-ground 12 m macro-grid with
  C1-continuous street/avenue/plaza shapes and Tier 1–3 corner buildings (`b.bevel()`, round towers and street-hugging
  parcels via `b.polyBuilding()`). Used in ch1. `npm run check:dual`; `/tools/level.html?dual=demo`.
- **RoadKit** (`shared/road-kit.ts`, `RoadKit`, `KIT_PIECES`, `registerKitPiece()`): finite modular pieces with typed
  `alley`/`street`/`avenue` sockets, explicit A→B adapters and build-time socket checks. `npm run check:kit`;
  `/tools/level.html?kit=demo`.
- **MapDSL** (`shared/dsl.ts`, `MapDSL`, `stampAscii()`): coordinate-free named nodes with ports joined by parametric
  edges (street/spline/offset/ramp, straight edges capped at 30 tiles), with props, lamps and steps attached along an
  edge. `npm run check:dsl`; `/tools/level.html?dsl=demo`.

## Straight-road budget

A hard per-chapter cap on unobstructed straight outdoor runs:

| Run length            | Max per chapter |
| --------------------- | --------------- |
| `>= 80 m` (40 tiles)  | 5               |
| `>= 120 m` (60 tiles) | 1               |
| `>= 160 m` (80 tiles) | 0               |

Every outdoor road and path floor counts as one surface (`isRoadFloor`: `F.ASPHALT`, `F.SIDEWALK`, `F.CONCRETE`,
`F.DIRT`), and the check is prop-blind: a run stays a run whatever stands on it or however its surface is painted,
and obstacle rows along it raise a `chicaneSpam` warning. Break runs with geometry: Dual-Grid curves, splines, bends
and doglegs, offset junctions, roundabouts, terminated vistas, crests and underpasses, district plans, chamfers,
polygon buildings, grass parks (`F.GRASS`) or an interior detour.

- Check: `npm run check:maps` (`findLongStraightRoads()` / `findChicaneSpam()` in `shared/validate.ts`). New or
  reworked maps carry zero straight-road and `chicaneSpam` warnings.

## Outdoor sites and cover

`shared/sites.ts`: `lay.plaza()`, `lay.alley()`, `lay.park()`, `lay.elevatedDeck()`, `lay.railEmbankment()`,
`lay.underpassTunnel()`, `lay.viaductBridge()`, `lay.canalQuay()`. L4D cover rings, clear walkways, open-air railings
and under-deck pillars come built in.

- Check: `npm run check:sites` (reachability, path clearance, open-air railings). Preview `/tools/level.html?site=demo`.

## Room furnishing

`RoomKit`s in `shared/rooms.ts`, applied with `lay.furnish(zone, kitId)`: wall-aligned, corner, grid and centerpiece
colliding props with automatic door/stair clearance and Brute-width lanes.

- Check: `npm run check:rooms` (reachability, doorway clearance, zero prop overlap). Preview `/tools/level.html?room=<kit>`.

## Set dressing

Non-colliding atmosphere is declarative `DressingKit`s in `client/src/dressing/`, named on a zone through
`AreaStyleZone.dressing` (`b.areaStyle(..., area, dressing)` or `lay.zone(..., { dressing })`).

- Check: `npm run check:dressing` (kit schema, item grounding, tri budget, mount matching).
- Review: `npx tsx scripts/render-dressing.ts <kit>`; preview `/tools/level.html?dress=<kit>`.

## Whole map

`npm run check:maps [index]`: quest reachability per door state, loot/note reachability, safe rooms, stair/Brute
clearance, `PROP_SIZE`, straight roads, stretch lengths, estimated play time, and the `look` warnings (prop
orientation and fit, props that look usable but aren't, buildings over roads, rough road joins, burst doors that don't
match their building: `shared/validate-look.ts`). No ERROR lines; new or reworked districts carry zero `look`
warnings. Then re-bake culling (`npm run bake:cull <index>`, `npm run check:cull`). The visual pass is the
`map-review` skill's whole-map sweep, held against `docs/map-defects.md`.
