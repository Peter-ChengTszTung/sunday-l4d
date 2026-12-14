# Chibi Outbreak (`sunday-l4d`)

Browser co-op zombie survival shooter with Classic and Realism graphics (up to 8 players, tuned for 4-player squads). TypeScript end-to-end (`strict`, ESM, Node ≥ 26 via `tsx`), single-port Node + `ws` server (`server/index.ts`; Vite middleware in dev, `./dist` in prod), PlayCanvas v2 WebGL2 client (`client/`).

**Zero external assets.** Generate models, textures and animation data in TypeScript and synthesise audio in WebAudio. Keep PlayCanvas on WebGL2/GLSL. Classic's cel shading and ink live in `client/src/classic/gfx.ts`. Realism uses `client/src/gfx.ts` and `client/src/realism/`. Keep binary assets out of the game.

## Architecture & Authority Seams

- **`shared/`** stays dependency-free and is the single source of truth for gameplay constants (`constants.ts`), the compact JSON tuple wire protocol (`protocol.ts`), the multi-storey grid map with collision/LOS/BFS (`level.ts`), the static map validator (`validate.ts`), the map-authoring builders (`docs/builders.md`), chapters (`chapters/`), and domain contracts (bosses, specials, quests, wayfinding, Testing Room).
- **`server/`** (30 Hz sim, 15 Hz snapshots with delta/far-zombie omission): `room.ts` owns zombies, L4D-style AI director, health, pickups, quests, and win/lose. Clients own movement and hitscan/blast claims, loosely sanity-checked in `server/combat.ts` (`room.ts` clamps claimed `y` to `floor + MAX_LIFT`). Keep new mechanics out of `room.ts` behind host interfaces: signature bosses (`server/bosses/*` via `BossHost`), module specials (`server/specials/*` via `BossDef`/`HiderHost`), ch5 quests (`server/quests.ts` via `QuestHost`), booby traps (`server/traps.ts`), burst rooms (`server/bursts.ts`), Testing Room (`server/sandbox.ts`).
- **`client/src/`** shares input, simulation, interactions, event processing, HUD and networking through `main.ts`. Keep actor state in `remote-state.ts` and `actor-motion.ts`, and event routing in `view-events.ts`. `presentation.ts` imports the chosen `classic/entry.ts` or `realism/entry.ts` at startup and can replace the active presentation in the same session. Keep renderer imports, CSS, procedural art, animation playback, effects and sound inside the selected graph. Graphics settings are local. Preserve the same entity IDs, interaction points and visibility in both modes.
- Use `boss-cues.ts` for boss reactions and `hud-status.ts` for common HUD decisions. Keep presentation callbacks free of mutations to authoritative data. Test shared combat reactions with `npm run check:compatibility` and both languages with `npm run review:collect -- settings`.
- Keep local convoy collision samples, carry and switch state in `quest-state.ts`, dynamic loot and decoys in `field-state.ts`, and alarm timing and anchors in `trap-state.ts`. Resolve mission variants once via `mission-items.ts`. Run `npm run check:quest-views` and verify any new carried item in both clients, on the floor and in first and third person.
- Use `cue-anchor.ts` for the physical host of a step effect and `step-cues.ts` for the shared update and sound triggers. Use `wheel-clock.ts` for seat timing. Keep mesh construction in the two `setpieces.ts` adapters. Run `npm run check:wheel` and exercise both the ride and the Testing Room bay with four clients.
- **Shared surveys** such as `structure.ts`, `fixtures.ts`, `ground-plan.ts`, `door-plan.ts`, `crossing-plan.ts` and `shell-plan.ts` place the surfaces and mechanisms that both graphics modes represent. Put new semantic placement logic there. Keep decorative meshes out of collision and shared state. See [the integration guide](docs/realism-sync.md).
- **Live switching**. Keep session identity, input and the socket in `main.ts`. Share first-person action clocks in `hand-motion.ts` and time-dependent hazard volumes in `hazards.ts`. Preserve new persistent state in the handoff contract. Give render resources an explicit owner and release path via `graphics-device.ts`. Use `panel-life.ts` for UI callbacks that outlive a DOM node. Share the guarded audio output in `audio-output.ts`. After changing these boundaries, run `npm run check:compatibility`, `npm run check:presentation` and `npm run review:collect -- settings roundtrip-classic roundtrip-realism switch-battle switch-checkpoint switch-chapter`. See [the handoff procedure](docs/realism-sync.md#live-presentation-changes).
- **Display profiles**. Keep live display policy in `quality-levels.ts` and `render-options.ts`. Share the application and adapter in `graphics-device.ts`. Dispose camera listeners on teardown. Run `check:display`, `check:adaptive`, `check:reflections` and the browser `--live-quality` cycles after changing settings, the engine or render targets.
- **Rendering performance**. Compare production builds at the same physical size, camera, population and quality. Target native 1920 × 1080, Sharp filtering and 4× MSAA with SSR and adaptive resolution off on M1. Keep the 1440 × 810 High SSR comparison. Use `npm run review:performance -- <label> --1080p --query=ssr=off --runs=3` on an idle GPU and retain the raw intervals and actual attachment sizes. Benchmark fixed, adaptive and multi-browser stress separately. Preserve the projection and full-size foreground and HUD. Keep frame pacing in `client/src/realism/`, independent of gameplay clocks. Check changed opaque materials with `check:order` and compare matched stills before accepting a gain.
- **`client/tools/`**: dev-only browser tools served under `npm run dev` — `/tools/guide.html` (models, stats, top-down map viewer) and `/tools/level.html` (3D map/blueprint/prefab viewer with `window.__level` automation API and Click-to-Pin human review mode in `level-review.ts`).

## Campaigns & Map Model

- **Registry (`shared/chapters/index.ts`)**: Campaign 1 (`ch1`–`ch4`, indices 0–3, night) and Campaign 2 (daylight, two-part chapters: `ch5a`/`ch5b` indices 4–5 for Chapter 5, `ch6a`/`ch6b` indices 6–7 for Chapter 6). Chapter 99 (`TESTROOM_CH`) is the unlisted Testing Room.
- **Multi-storey grid**: `TILE = 2 m`, `STOREY = CEIL_H = 4.2 m`, up to 4 storeys. Node index is `k * W * H + z * W + x`. Positions carry absolute floor height `y`. Always pass `lv` to `Level.solidAt(tx, tz, open, lv)` when checking upper storeys (it defaults to `0`).
- **Wayfinding**: `b.waysign` at decision points and `b.trail` for story sleepwalker trails; the Tab wayfinder (`shared/wayfind.ts`, `client/src/wayview.ts`) runs client-side.

## Conventions & Gotchas

- **Re-bake PVS after map or world-builder edits**. When changing a Realism model, update the measured bounds with `npm run bake:stock` and `npm run check:stock` first. For shared geometry run `npm run bake:cull -- --both` (optionally include the chapter index). Realism uses `client/src/pvs/`, Classic uses `client/src/classic/pvs/`. Run `npm run check:cull` and `npm run check:cull -- --classic`. Check actor visibility with `npm run check:sight` in both modes too.
- **Mirror survivor actions to teammates**. Read the `mirror-to-teammates` skill before changing actions or equipment. Check both local viewmodels and both remote rigs (`remotes.ts`, `chibi.ts` and their `classic/` equivalents). Keep the semantic action and its timing shared.
- **English source, zh-Hant keyed by exact English string**: author all map, server, constant, and UI copy in English; add Traditional Chinese entries in `client/src/locales/zh-hant/*.ts` (server feed lines use `{placeholder}` templates matched by `tMsg`). Verify with `npm run check:i18n` (`npx tsx scripts/i18n.ts --dump <index+1>` dumps missing chapter strings).
- **Preserve indices and shared meshes**: append new `WEAPONS`/`ZTYPES`/`MEDS` rows rather than renumbering existing indices; gun and prop meshes are shared across entities, so transform entities instead of mutating meshes.
- **Author new content with the composable builders** — read `docs/builders.md` before map, prop, building, road or dressing work; it has every builder, its check and its preview:
  - Props → `PropBlueprint`s with skin slots in `client/src/blueprints/`, rather than new `switch` cases in `proplooks.ts`; `check:blueprints`.
  - Buildings and areas → `BuildingPrefab`s via `lay.stamp()` and `lay.zone()` on `MapLayout`, with explicit `b.areaStyle()`/`b.facadeStyle()` rather than new label regexes in `areas.ts`; `check:prefabs`.
  - Roads, sites, rooms → Dual-Grid for city districts and the road builders, `shared/sites.ts`, and `RoomKit`s via `lay.furnish()`; `check:roads`, `check:sites`, `check:rooms`.
  - Set dressing → `DressingKit`s named on zones, rather than new `HINTS`/`SIG_RULES` regexes in `dressing.ts`; `check:dressing`.
  - Straight roads → a hard per-chapter budget; new or reworked maps carry zero straight-road and `chicaneSpam` warnings in `check:maps`.
- **Fix root causes, breaking changes included**: when a defect comes from a builder, prefab, blueprint or a map's structure, fix it there — change the builder's API, move the road or building, re-lay the district or the route — and carry every caller in every chapter through it (their checks green, PVS re-baked). A root-cause fix retires the defect class everywhere; a local patch hides one instance until the next review.
- **Map labels coupled to dressing**: `client/src/areas.ts` and `client/src/dressing.ts` match specific label strings on legacy chapters — grep them before renaming or deleting labels in `ch1`–`ch6b`.
- **Draw-bucket ordering**: opaque materials use explicit `DRAW` buckets in `client/src/gfx.ts` for front-to-back early-Z. Verify material/layer edits with `npm run check:order`.
- **WebAudio NaN safety**: shared stateful audio nodes in `client/src/audio.ts` sit behind sanitizer worklets (a single NaN permanently latches an IIR filter/limiter). Route new audio through the existing sanitized buses.
- **Formatting**: `oxfmt` with `singleQuote: true` (`.oxfmtrc.json`); `npm run format:check`.

## Verification & Dev Flags

- **Baseline checks**: `npm run typecheck`, `npm test` (headless smoke + boss & ch5 contract checks), `npm run test:scenarios` (Testing Room headless scenarios — add one for new gameplay features).
- **Graphics compatibility**. Use `npm run check:compatibility` for both dispatch paths and the complete `npm run test:graphics-modes` for generated art and event contracts. For map review use the same camera in `/tools/classic.html?ch=N` and `/tools/level.html?ch=N`. Use a real mixed room for live interaction changes. Follow [the graphics workflow](docs/realism-sync.md) for production captures, stress tests and serial M1 trials.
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
