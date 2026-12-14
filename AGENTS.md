# Chibi Outbreak (`sunday-l4d`)

Browser co-op cel-shaded zombie survival shooter (up to 8 players, tuned for 4-player squads). TypeScript end-to-end (`strict`, ESM, Node ≥ 26 via `tsx`), single-port Node + `ws` server (`server/index.ts`; Vite middleware in dev, `./dist` in prod), PlayCanvas v2 WebGL2 client (`client/`).

**Zero external assets.** Every 3D model is procedural geometry (`client/src/geo.ts`), all audio is WebAudio-synthesised (`client/src/audio.ts`), and custom 4-step toon lighting, fog, and inverted-hull ink outlines live in GLSL shaders (`client/src/gfx.ts`). Stay WebGL2/GLSL only (no WebGPU/WGSL paths or binary asset files).

## Architecture & Authority Seams

- **`shared/`** stays dependency-free and is the single source of truth for gameplay constants (`constants.ts`), the compact JSON tuple wire protocol (`protocol.ts`), the multi-storey grid map with collision/LOS/BFS (`level.ts`), the static map validator (`validate.ts`), the map-authoring builders (`docs/builders.md`), chapters (`chapters/`), and domain contracts (bosses, specials, quests, wayfinding, Testing Room).
- **`server/`** (30 Hz sim, 15 Hz snapshots with delta/far-zombie omission): `room.ts` owns zombies, L4D-style AI director, health, pickups, quests, and win/lose. Clients own movement and hitscan/blast claims, loosely sanity-checked in `server/combat.ts` (`room.ts` clamps claimed `y` to `floor + MAX_LIFT`). Keep new mechanics out of `room.ts` behind host interfaces: signature bosses (`server/bosses/*` via `BossHost`), module specials (`server/specials/*` via `BossDef`/`HiderHost`), ch5 quests (`server/quests.ts` via `QuestHost`), booby traps (`server/traps.ts`), burst rooms (`server/bursts.ts`), Testing Room (`server/sandbox.ts`).
- **`client/src/`**: PlayCanvas app with a custom toon/ink draw-bucket pipeline (`gfx.ts`), static world builders, baked PVS culling (generated `pvs/*.ts`), remote survivors (`remotes.ts`, `chibi.ts`), DOM HUD/lobby, synthesised audio.
- **`client/tools/`**: dev-only browser tools served under `npm run dev` — `/tools/guide.html` (models, stats, top-down map viewer) and `/tools/level.html` (3D map/blueprint/prefab viewer with `window.__level` automation API and Click-to-Pin human review mode in `level-review.ts`).

## Campaigns & Map Model

- **Registry (`shared/chapters/index.ts`)**: Campaign 1 (`ch1`–`ch4`, indices 0–3, night) and Campaign 2 (daylight, two-part chapters: `ch5a`/`ch5b` indices 4–5 for Chapter 5, `ch6a`/`ch6b` indices 6–7 for Chapter 6). Chapter 99 (`TESTROOM_CH`) is the unlisted Testing Room.
- **Multi-storey grid**: `TILE = 2 m`, `STOREY = CEIL_H = 4.2 m`, up to 4 storeys. Node index is `k * W * H + z * W + x`. Positions carry absolute floor height `y`. Always pass `lv` to `Level.solidAt(tx, tz, open, lv)` when checking upper storeys (it defaults to `0`).
- **Wayfinding**: `b.waysign` at decision points and `b.trail` for story sleepwalker trails; the Tab wayfinder (`shared/wayfind.ts`, `client/src/wayview.ts`) runs client-side.

## Conventions & Gotchas

- **Re-bake PVS after map or world-builder edits**: any change to `shared/chapters/*.ts` or static world geometry (`world.ts`, `arch.ts`, `ground.ts`, `storeys.ts`, `areas.ts`, `dressing.ts`, `proplooks.ts`, `waysigns.ts`) invalidates `client/src/pvs/*.ts`. Run `npm run bake:cull [index]` and `npm run check:cull`.
- **Mirror survivor actions to teammates**: every first-person survivor weapon, item, attack, light, or effect must also be visible on remote chibis (`client/src/remotes.ts`, `chibi.ts`). Read the `mirror-to-teammates` skill before implementing.
- **English source, zh-Hant keyed by exact English string**: author all map, server, constant, and UI copy in English; add Traditional Chinese entries in `client/src/locales/zh-hant/*.ts` (server feed lines use `{placeholder}` templates matched by `tMsg`). Verify with `npm run check:i18n` (`npx tsx scripts/i18n.ts --dump <index+1>` dumps missing chapter strings).
- **Preserve indices and shared meshes**: append new `WEAPONS`/`ZTYPES`/`MEDS` rows rather than renumbering existing indices; gun and prop meshes are shared across entities, so transform entities instead of mutating meshes.
- **Author new content with the composable builders** — read `docs/builders.md` before map, prop, building, road or dressing work; it has every builder, its check and its preview:
  - Props → `PropBlueprint`s with skin slots in `client/src/blueprints/`, rather than new `switch` cases in `proplooks.ts`; `check:blueprints`.
  - Buildings and areas → `BuildingPrefab`s via `lay.stamp()` and `lay.zone()` on `MapLayout`, with explicit `b.areaStyle()`/`b.facadeStyle()` rather than new label regexes in `areas.ts`; `check:prefabs`.
  - Roads, sites, rooms → the road builders (or the Dual-Grid/RoadKit/MapDSL layers), `shared/sites.ts`, and `RoomKit`s via `lay.furnish()`; `check:roads`, `check:sites`, `check:rooms`.
  - Set dressing → `DressingKit`s named on zones, rather than new `HINTS`/`SIG_RULES` regexes in `dressing.ts`; `check:dressing`.
  - Straight roads → a hard per-chapter budget; new or reworked maps carry zero straight-road and `chicaneSpam` warnings in `check:maps`.
- **Fix root causes, breaking changes included**: when a defect comes from a builder, prefab, blueprint or a map's structure, fix it there — change the builder's API, move the road or building, re-lay the district or the route — and carry every caller in every chapter through it (their checks green, PVS re-baked). A root-cause fix retires the defect class everywhere; a local patch hides one instance until the next review.
- **Map labels coupled to dressing**: `client/src/areas.ts` and `client/src/dressing.ts` match specific label strings on legacy chapters — grep them before renaming or deleting labels in `ch1`–`ch6b`.
- **Draw-bucket ordering**: opaque materials use explicit `DRAW` buckets in `client/src/gfx.ts` for front-to-back early-Z. Verify material/layer edits with `npm run check:order`.
- **WebAudio NaN safety**: shared stateful audio nodes in `client/src/audio.ts` sit behind sanitizer worklets (a single NaN permanently latches an IIR filter/limiter). Route new audio through the existing sanitized buses.
- **Formatting**: `oxfmt` with `singleQuote: true` (`.oxfmtrc.json`); `npm run format:check`.

## Verification & Dev Flags

- **Baseline checks**: `npm run typecheck`, `npm test` (headless smoke + boss & ch5 contract checks), `npm run test:scenarios` (Testing Room headless scenarios — add one for new gameplay features).
- **Subsystem checks**: the `check:*` scripts in `package.json`. Each convention above names the one its edits need; `docs/builders.md` describes the map and builder checks.
- **Browser inspection & human review**: `npm run dev` on `:3000`. Use `?debug` (no pointer lock, exposes `window.__game`), `?testroom` (Testing Room, `window.__test`), or `/tools/level.html?ch=N` (`window.__level`, Click-to-Pin `Pins` tab exports JSON briefs for agents). In production, debug step-jumps require `ALLOW_DEBUG=1` and the Testing Room requires `ALLOW_TESTROOM=1`.

## Where to Look Next

- Builders for maps, props, buildings, roads, sites, rooms and dressing; the straight-road budget → `docs/builders.md`
- What a good map frame looks like and every defect class reviews file → `docs/map-defects.md`
- Multi-storey geometry, stairs, ladders, and `Level` API → `docs/storeys.md`
- Campaign lore, survivor voices, and chapter step briefs → `docs/campaign.md` (ch 1–4), `docs/campaign2.md` (ch 5+)
- Signature bosses (`BossDef`, `BossHost`, `BPART`, `BFX`, `ZombieSnap[7] aux`) → `docs/boss-contract.md`
- Chapter 5 quests (`escort`/`carry`/`split`), Under-Bed, Snorer, Hardhat, Stargazer, Espresso, two-part chapters → `docs/ch5-contract.md`
- Chapter 6 quests (`quiet`/`ride`), Tooth Fairy, Floatie, ch6 look → `docs/ch6-contract.md` (floorplans: `docs/ch6a-floorplan.html`, `docs/ch6b-floorplan.html`)
- Way signs, trails, and story-prop placement rules (plus per-chapter outstanding props) → `docs/wayfinding-and-story-props.md`
- Booby traps and burst rooms → `docs/traps-and-bursts.html`
- Road/city modeling decisions, what's built, and the backlog → `docs/city-modeling.zh-hant.html`
- Index of every doc and its status → `docs/README.md`
- Testing Room bays, commands, and scenario authoring → `docs/testing-room.md`
- Coordinating a multi-agent chapter build or rework → skill `chapter-director`
- PlayCanvas engine/rendering changes → the PlayCanvas skills, then `playcanvas-app-reviewer` / `playcanvas-render-reviewer`
- Wire protocol or server simulation changes → `netcode-reviewer`; check pass → `verifier`; live GPU browser checks → `playtester`
