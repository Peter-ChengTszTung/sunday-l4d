# Chibi Outbreak (`sunday-l4d`)

Browser co-op cel-shaded zombie survival shooter (up to 8 players, tuned for 4-player squads). TypeScript end-to-end (`strict`, ESM, Node ≥ 26 via `tsx`), single-port Node + `ws` server (`server/index.ts`; Vite middleware in dev, `./dist` in prod), PlayCanvas v2 WebGL2 client (`client/`).

**Zero external assets.** Every 3D model is procedural geometry (`client/src/geo.ts`), all audio is WebAudio-synthesised (`client/src/audio.ts`), and custom 4-step toon lighting, fog, and inverted-hull ink outlines live in GLSL shaders (`client/src/gfx.ts`). Stay WebGL2/GLSL only (no WebGPU/WGSL paths or binary asset files).

## Architecture & Authority Seams

- **`shared/`** (keep dependency-free): single source of truth for gameplay constants (`constants.ts`), compact JSON tuple wire protocol (`protocol.ts`), multi-storey grid maps + collision/LOS/BFS (`level.ts`, `layout.ts`, `roads.ts`, `prefabs/*`, `chapters/ch1.ts`–`ch7b.ts`, `chapters/index.ts`), static map validator (`validate.ts`), and domain contracts (`bosses.ts`, `specials.ts`, `quests.ts`, `wayfind.ts`, `testroom.ts`, `testcmd.ts`).
- **`server/`** (30 Hz sim, 15 Hz snapshots with delta/far-zombie omission): `room.ts` owns zombies, L4D-style AI director, health, pickups, quests, and win/lose. Clients own movement and hitscan/blast claims, loosely sanity-checked in `server/combat.ts` (`room.ts` clamps claimed `y` to `floor + MAX_LIFT`). Keep new mechanics out of `room.ts` behind host interfaces: signature bosses (`server/bosses/*` via `BossHost`), module specials (`server/specials/*` via `BossDef`/`HiderHost`), ch5 quests (`server/quests.ts` via `QuestHost`), booby traps (`server/traps.ts`), burst rooms (`server/bursts.ts`), Testing Room (`server/sandbox.ts`).
- **`client/src/`**: PlayCanvas app and custom toon/ink draw-bucket pipeline (`gfx.ts`), modular static world builders (`world.ts`, `arch.ts`, `ground.ts`, `storeys.ts`, `areas.ts`, `dressing.ts`, `proplooks.ts`, `blueprints/*`, `waysigns.ts`, `sidedoors.ts`), baked PVS culling (`cull.ts`, generated `pvs/*.ts`), remote survivor rendering (`remotes.ts`, `chibi.ts`), viewmodel (`viewmodel.ts`), DOM HUD/lobby (`hud.ts`, `lobby.ts`), synthesised audio (`audio.ts`).
- **`client/tools/`**: dev-only browser tools served under `npm run dev` — `/tools/guide.html` (models, stats, top-down map viewer) and `/tools/level.html` (3D map/blueprint/prefab viewer with `window.__level` automation API and Click-to-Pin human review mode in `level-review.ts`).

## Campaigns & Map Model

- **Registry (`shared/chapters/index.ts`)**: Campaign 1 (`ch1`–`ch4`, indices 0–3, night) and Campaign 2 (`ch5a`, `ch5b`, indices 4–5, daylight, two parts of Chapter 5). Chapter 99 (`TESTROOM_CH`) is the unlisted Testing Room.
- **Multi-storey grid**: `TILE = 2 m`, `STOREY = CEIL_H = 4.2 m`, up to 4 storeys. Node index is `k * W * H + z * W + x`. Positions carry absolute floor height `y`. Always pass `lv` to `Level.solidAt(tx, tz, open, lv)` when checking upper storeys (it defaults to `0`).
- **Wayfinding**: use `b.waysign` at decision points and `b.trail` for story sleepwalker trails; the Tab wayfinder (`shared/wayfind.ts`, `client/src/wayview.ts`) runs client-side. Floor arrows (`b.arrow`) and `zZ` floor labels are retired.

## Conventions & Gotchas

- **Re-bake PVS after map or world-builder edits**: any change to `shared/chapters/*.ts` or static world geometry (`world.ts`, `arch.ts`, `ground.ts`, `storeys.ts`, `areas.ts`, `dressing.ts`, `proplooks.ts`, `waysigns.ts`) invalidates `client/src/pvs/*.ts`. Run `npm run bake:cull [index]` and `npm run check:cull`.
- **Mirror survivor actions to teammates**: every first-person survivor weapon, item, attack, light, or effect must also be visible on remote chibis (`client/src/remotes.ts`, `chibi.ts`). Read the `mirror-to-teammates` skill before implementing.
- **English source, zh-Hant keyed by exact English string**: author all map, server, constant, and UI copy in English; add Traditional Chinese entries in `client/src/locales/zh-hant/*.ts` (server feed lines use `{placeholder}` templates matched by `tMsg`). Verify with `npm run check:i18n` (`npx tsx scripts/i18n.ts --dump <index+1>` dumps missing chapter strings).
- **Preserve indices and shared meshes**: append new `WEAPONS`/`ZTYPES`/`MEDS` rows rather than renumbering existing indices; gun and prop meshes are shared across entities, so transform entities instead of mutating meshes.
- **Prefer composable builders for new work**:
  - **Props**: author new/reusable props as declarative `PropBlueprint`s with semantic skin slots (`client/src/blueprints/`) and `Prop.skin` rather than adding monolithic `switch` cases to `proplooks.ts`. Verify with `npm run check:blueprints` and capture contact sheets with `npx tsx scripts/render-prop.ts <id>`.
  - **Buildings & Maps**: author reusable multi-storey buildings as `BuildingPrefab`s (`shared/prefabs/`) stamped via `MapLayout` (`shared/layout.ts`) with explicit `b.areaStyle()`/`b.facadeStyle()` instead of raw coordinate blocks and new label regexes in `areas.ts`. Verify with `npm run check:prefabs` and capture review boards with `scripts/render-prefab.ts` / `scripts/render-review.ts`.
  - **Roads & Parking**: author streets, 4-lane avenues, highways, bent/dogleg roads, signalized intersections, and parking decks via `shared/roads.ts` (`lay.road()`, `lay.roadBend()`, `lay.intersection()`, `lay.parkingDeck()`) so sidewalks, shoulders, lane markings, flat crosswalks, stop bars, traffic signals, guardrails, sightline-breaking chicanes (`sightlineBreaks: true`), and aligned parking bays are generated consistently. Verify with `npm run check:roads` and preview via `/tools/level.html?road=demo`.
  - **No multiple long straight roads**: cap unobstructed straight `F.ASPHALT` road runs per chapter at **`>= 80 m` (40 tiles): max 5**, **`>= 120 m` (60 tiles): max 1**, **`>= 160 m` (80 tiles): max 0**. Break longer corridors with 90° bends/doglegs (`lay.roadBend()`), staggered opaque pile-ups/chicanes (`sightlineBreaks: true`), or interior detours. Checked by `validateChapter()` (`findLongStraightRoads` in `shared/validate.ts`, reported by `npm run check:maps`).
  - **Set Dressing**: author reusable non-colliding interior/exterior atmosphere as declarative `DressingKit`s (`client/src/dressing/`) referenced via `AreaStyleZone.dressing` (`b.areaStyle(..., area, dressing)` or `lay.zone(..., { dressing })`) rather than adding new `HINTS`/`SIG_RULES` label regexes to `dressing.ts`. Verify with `npm run check:dressing`, preview via `/tools/level.html?dress=<kit>`, and capture contact sheets with `npx tsx scripts/render-dressing.ts <kit>`.
  - **Room Furnishing**: populate carved rooms/zones via `RoomKit`s in `shared/rooms.ts` (`lay.furnish(zone, kitId)`) for wall-aligned, corner, grid, and centerpiece colliding props with automatic door/stair clearance and Brute-width lanes. Verify with `npm run check:rooms` and preview via `/tools/level.html?room=<kit>`.
  - **Outdoor Sites & Cover**: author plazas, service alleys, parks, and elevated decks/piers/viaducts via `shared/sites.ts` (`lay.plaza()`, `lay.alley()`, `lay.park()`, `lay.elevatedDeck()`) with L4D tactical cover rings, clear walkways, automatic open-air railings, and under-deck pillars. Verify with `npm run check:sites` and preview via `/tools/level.html?site=demo`.
- **Map labels coupled to dressing**: `client/src/areas.ts` and `client/src/dressing.ts` match specific label strings on legacy chapters — grep them before renaming or deleting labels in `ch1`–`ch7b`.
- **Draw-bucket ordering**: opaque materials use explicit `DRAW` buckets in `client/src/gfx.ts` for front-to-back early-Z. Verify material/layer edits with `npm run check:order`.
- **WebAudio NaN safety**: shared stateful audio nodes in `client/src/audio.ts` sit behind sanitizer worklets (a single NaN permanently latches an IIR filter/limiter). Route new audio through the existing sanitized buses.
- **Formatting**: `oxfmt` (`singleQuote: true`; `.oxfmtrc.json`). Keep edits formatted (`npm run format:check`).

## Verification & Dev Flags

- **Baseline checks**: `npm run typecheck`, `npm test` (headless smoke + boss & ch5 contract checks), `npm run test:scenarios` (Testing Room headless scenarios — add one for new gameplay features).
- **Subsystem checks**: `check:maps` (reachability, safe rooms, stair/Brute clearance, `PROP_SIZE`), `check:blueprints` (schema, grounding, floating parts, `PROP_SIZE`/`PROP_TOP`, tri budget), `check:prefabs` (4-rotation × skin reachability, stairs, lamps), `check:roads` (road/intersection/parking reachability, traffic sign clearance, bay/pillar alignment), `check:dressing` (kit schema, item grounding, tri budget, mount matching), `check:rooms` (room kit reachability, doorway clearance, zero prop overlap), `check:sites` (plaza/park/alley/deck reachability, path clearance, open-air railings), `check:cull`, `check:i18n`, `check:order`, `check:traps`, `check:gates`, `check:bursts`, `check:horde`, `check:sight`, `check:wayfind`.
- **Browser inspection & human review**: `npm run dev` on `:3000`. Use `?debug` (no pointer lock, exposes `window.__game`), `?testroom` (Testing Room, `window.__test`), `/tools/level.html?ch=N` (`window.__level`, Click-to-Pin `Pins` tab exports JSON briefs for agents), `/tools/level.html?bp=<id>&skin=<skin>`, or `/tools/level.html?prefab=<id>&skin=<skin>`. Headless review boards: `scripts/render-prop.ts`, `scripts/render-prefab.ts`, `scripts/render-review.ts` (output under `docs/reviews/`). In production, debug step-jumps require `ALLOW_DEBUG=1` and the Testing Room requires `ALLOW_TESTROOM=1`.

## Where to Look Next

- Multi-storey geometry, stairs, ladders, and `Level` API → `docs/storeys.md`
- Campaign lore, survivor voices, and chapter step briefs → `docs/campaign.md` (ch 1–4), `docs/campaign2.md` (ch 5+)
- Signature bosses (`BossDef`, `BossHost`, `BPART`, `BFX`, `ZombieSnap[7] aux`) → `docs/boss-contract.md`
- Chapter 5 quests (`escort`/`carry`/`split`), Under-Bed, Snorer, Hardhat, Stargazer, Espresso, two-part chapters → `docs/ch5-contract.md`
- Way signs and story-prop placement rules → `docs/revamp-contract.md`, `docs/ch1-contract.md`
- Testing Room bays, commands, and scenario authoring → `docs/testing-room.md`
- Coordinating a multi-agent chapter build or rework → skill `chapter-director`
- Adding or changing survivor first-person actions/gear → skill `mirror-to-teammates`
- PlayCanvas engine/rendering changes → PlayCanvas skills (`apply-conventions`, `override-shader-chunks`, `light-scene`, `reduce-draw-calls`, `add-effects`, `build-app`, `assemble-scene`, `verify-pixels`) and `playcanvas-app-reviewer` / `playcanvas-render-reviewer`
- Wire protocol or server simulation changes → `netcode-reviewer`; full check pass → `verifier`; live GPU browser checks → `playtester`
