# One client, two presentations

## Ownership

A room receives the same join, movement, action and snapshot messages from every survivor. The graphics choice is local. Start with the domain change, then follow its identifier and events through these files. Paths below are relative to `client/src` unless otherwise indicated.

| Concern                                                             | Edit here                                                                                                                                 | Guard                                                                   |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Map, collision, line of sight, pickups, campaign order              | `shared/level.ts`, `shared/chapters/` and [the builders](builders.md)                                                                     | `check:maps`, `review:levels` and the relevant builder checks           |
| Rules, interactions, attacks, AI, objectives                        | `shared/` for contracts, `server/` for room authority, `main.ts` for shared client input and claims                                       | `npm test`, `test:scenarios`, boss and chapter checks                   |
| Network identity, event timing, actions and animation states        | `shared/protocol.ts`, `net.ts`, `main.ts`, `view-events.ts`, `remote-state.ts`, `cast.ts`, `actor-motion.ts`                              | `check:compatibility`, live mixed-room event assertions                 |
| Moving collision, carried items, dynamic loot, decoys, alarm mounts | `quest-state.ts`, `field-state.ts`, `mission-items.ts`, `trap-state.ts`                                                                   |
| Wall surfaces, ground markings and interactive placements           | `structure.ts`, `ground-plan.ts`, `fixtures.ts`, `infrastructure.ts`, `door-plan.ts`, `side-plan.ts`, `crossing-plan.ts`, `shell-plan.ts` | Both sight checks, both visibility checks, view and placement contracts |
| Classic meshes, materials, ink, first person and remote rigs        | `classic/entry.ts` and sibling modules                                                                                                    | Classic guide, level viewer and production client                       |
| Realism geometry, materials, lighting, first person and remote rigs | `realism/entry.ts`, `realism/`, `world.ts`, `gfx.ts`, `viewmodel.ts`, `chibi.ts`, `remotes.ts`                                            | Realism guide, level viewer and production client                       |

`presentation.ts` activates one view at a time on the shared device. An eager value import can pull in the unselected bundle, allocate textures or compile shaders. Use type imports at shared boundaries. The dev viewers select their own renderer explicitly. New screen effects, quality options and preparation workers belong on the selected side of that boundary. The DOM HUD and lobby share semantics and English keys. Include exact Traditional Chinese translations.

Each renderer maps the same world coordinates, held item, state transitions and events onto its own rig. Math used for input, collision, hits, revive range, action eligibility, objective locations and traversal belongs upstream of the view. Never derive a gameplay decision from a rendered mesh, its bounds, current LOD or an animation frame. In particular, actor occlusion (`sight.ts`) and scenery occlusion (`cull.ts`) are rendering optimisations. A cut corner or an open door can reveal a target. Use conservative occluders and prove visibility against both sets of triangles.

When a convoy moves, `QuestState` decodes `vh` and produces the exact track sample that the shared client uses for collision, the waypoint and each car root. Animate the shell and axles under that root. It also owns `cy` and `sw`, including whether a home pickup has moved. `FieldState` owns the dynamic drop list, the most recently taken kind through the pickup notification, duck interpolation and bubble attachment lifetimes. Both view pairs implement only the model and effect hooks. Run `npm run check:quest-views` to exercise bends, teleports, contacts, dropping and picking up cargo, repeated pickup IDs and resets.

For a new item group, start with `Pickup.look` and `Pickup.group`. Two jobs can use the same group with a different look, as with diesel cans and drums. When a chapter uses a generic spare part or key, register the variant in `mission-items.ts`. An intentional reuse names the existing model explicitly. Build Classic silhouettes with `classic/pickups.ts`, Realism variants with `realism/supplies.ts` and `realism/lost.ts`. Detailed battery, staff token and valve examples live in `realism/mission-supplies.ts`. Carryable objects must use the same identity at home, when dropped, on the carrier and in a teammate's hands. Preserve the map coordinates and vary only the local mesh offset. Check the actual active step in the viewer. Inactive mission items are hidden.

For revives, the room sets `ANIM.REVIVE` and appends the accepted patient ID at `PlayerSnap[17]` only for a helper on that tick. Everyone else keeps the 17-field tuple. Use `RemoteState.patient` for the rig and progress bar, including when this browser is the patient. A host without the optional field uses the nearest downed fallback. Never infer that a player moved or respawned from the visibility of a PlayCanvas entity. Run `npm run check:revival` for competing claims, floors and older snapshots.

### Status displays and boss feedback

When a timer, prompt, feed item, radio cue or ranking changes, implement the decision in `hud-status.ts`. Both adapters use the same DOM IDs for common fields. Provide a callback in each HUD for differences like an SVG check mark or a Classic glyph. Treat incoming arrays as read-only. Sorting a snapshot for display used to reorder the caller's player list.

For a new boss signal, extend the exhaustive dispatch in `boss-cues.ts`. Pass the semantic reaction to both particle and rig implementations. The compatibility suite records calls with and without a live actor. Restore a matching event code to a saved replay when checking a visual change. The HUD cases in `scripts/status-review.ts` stage identical inputs during a live chapter, including the warning boundary, switch progress, results and input immutability. The production settings review compares all twelve states across both skins in both languages.

### Moving objects and timed cues

For a new timed step, use the objective's pickup or position to resolve its host in `cue-anchor.ts`. Match the physical role, floor and door ID where available. For example, a float follows the door the step opens. The closest bus can be a wreck. A ride can come directly from a step in the Testing Room.

`step-cues.ts` owns activation, clocks, resynchronisation and sound triggers. Bind each art style in its own `setpieces.ts`. Mount a moving light under the corresponding piece so that it follows position, rotation and visibility. Use the same seat transform from `wheel-clock.ts` for the player and the window. The Testing Room support in `wheel-stand.ts` leaves the open floor clear. Run `npm run check:wheel` after changing seat spacing or track timing.

## Live presentation changes

The same session owns the PlayCanvas app, WebGL2 device, connection, audio context, input handlers, local player and frame loop. Only the selected presentation loads initially. Changing modes can leave previously imported JavaScript modules and linked shader programs in the browser cache. Textures, meshes, layer instances, audio voices, DOM handlers, workers and render targets must have explicit lifetimes. A cached module must support more than one activation.

1. Load the requested entry with `prepareView`. Keep the current view running while the import or worker starts. Initialise shared uniforms in activation callbacks so loading a module cannot change the active camera.
2. Capture state once the transition has painted. Use `main.ts` for application bindings. Transfer numeric clocks, IDs and semantic data. The handoff includes peer interpolation, camera, active controls, door state, hazards, alarms, objectives, moving cars, pickups, projectiles, notes, the scoreboard, subtitles and selected audio settings. Preserve the distinction between the target and interpolated position of a convoy because player collision uses the latter.
3. Retire the scene between update ticks. Stop workers, effects and callbacks, destroy graph nodes, then release renderer resources. Unregister device listeners and detach borrowed mesh buffers before destroying a view. A shared shader or mesh must have one owner. Close `panel-life.ts` subscriptions and observers. Keep one guarded Web Audio output through the handoff.
4. Activate the candidate, rebuild from the same level and restore state. Mount the current objective's visuals once. Suppress one-shot sounds, injury bursts and pickup effects for events already seen. Incoming socket messages resume in order when JavaScript returns to the event loop. Time and threats in the room continue while the local loading panel is up.
5. Persist the mode only after successful installation. If preparation fails, retain the old presentation. If construction fails, dispose candidate resources and rebuild the previous presentation from the captured state. The review driver exercises this after the candidate has taken over the audio and cameras.

Extend `scripts/handoff-contract.ts` and `scripts/live-switch.ts` whenever a new event has a lifetime beyond its receipt. Shared first-person state belongs in `hand-motion.ts`. Fire, puddles, globs and lure clocks belong in `hazards.ts`. Their mesh handles and effects belong in the presentation. Keep event decisions, hit volumes and any callback with gameplay consequences independent of rendered animation.

After building the production client, run these from another terminal with a local server allowing debug and Testing Room access.

```sh
npm run review:collect -- settings roundtrip-classic roundtrip-realism switch-battle switch-hazards
npm run review:collect -- settings switch-rescue switch-freight switch-convoy switch-checkpoint switch-chapter
```

The two round-trip cases compare the same warmed camera after idle preparation, force collection outside timing samples and count both device objects and actual WebGL creates less deletes. Attach `--retained` to the individual `review:realism` command with `--switches=6` to collect optional local V8 profiles in `docs/reviews/sync/memory/`. The four-client cases check the state at both sides of the synchronous change, then require more snapshots on the same sockets. Retest the underlying multiplayer cases without switching as well.

## Adding content

1. Append stable identifiers and rows to the existing shared registries. Keep the chapter index, entity ID and tuple indices stable. Define behaviour once. For a special or boss implement its host contract, state machine, flags, shared auxiliary data and event mapping. For a pickup or weapon use the shared inventory, input and combat path. Record contact IDs on accepted actions. Optional cosmetic tails stay backwards compatible.
2. Give actors a cast entry and map the new state to a named pose in `actor-motion.ts`. Define how each rig samples that pose, including idle, recovery and interrupted actions. Inspect grips in first person, on a teammate and when downed. For equipment check the world pickup, the local model, both hands, the reticle and remote effects. Exercise combinations such as assisting another player while reloading. Test each form of a splitting boss.
3. For a prop, start with its physical units, facing and interaction anchor. Author skins and repeated parts with the existing blueprint and dressing registries. For a door, vehicle or crossing, survey travel, opening and supports once. Feed both builders that plan. Decorative panels, attachments and glows must clear the same threshold and leave signs, prompts and targets legible.
4. Build original geometry using the existing source generators. In Realism use `realism/forge.ts` and the applicable family builder, register the result with the existing placement dispatch and `realism/stock.ts`, and give each geometry variant a stable key. Include the visible silhouette, joints, moving-part envelope and near and far bounds. Avoid per-frame mesh creation. Keep procedural paint, GLSL, audio synthesis and geometry in the repository. The game requires no downloaded art or Blender export.
5. Add a negative test if a missing mapping, asset or animation could otherwise be silently replaced. The compatibility validator reads the declared IDs, iterates the registries, builds actual meshes, samples poses and checks shared interaction locations. Run the broader graphics checks for models, prop coverage, skins, controls and mechanisms. Add an authored scenario when the change has gameplay consequences.

## Regeneration and checks

Use Node 26 or later with the checked-in lockfile. Rebuild only affected generated data, in dependency order. Run `npm run bake:icons` when inventory silhouettes change. For model or static geometry edits a typical sequence is

```sh
npm run bake:stock
npm run check:stock
npm run bake:cull -- --both
npm run check:cull
npm run check:cull -- --classic
npm run check:sight
npm run check:sight -- --classic
npm run test:graphics-modes
npm run review:collect -- check
npm run build
```

For the longer release check, run `npm run check:cull -- -1 300 --classic` followed by `npm run check:cull -- -1 300`. The first argument selects all campaign maps. The second doubles the viewpoint count per map from 150 to 300. This deterministic test can revisit earlier viewpoints. Report the totals separately. If glslangValidator is available on PATH, `npm run check:horde` compiles and links both sets of GLSL programs. Confirm the shader counts in the log.

Use `CULL_JOBS=1 npm run bake:cull -- 0 --both` to limit worker memory and select Chapter 1. Each renderer has its own bounds and visibility tables. A stale hash makes the client compute visibility live. Investigate that fallback even when the image looks correct. Check the production build for mode-specific modules, the mesh worker and GL resource lifetimes. Never commit raw review captures or generated binary assets.

When optimising a procedural generator without a visual change, first save the actual vertex and index bytes as digests with `npm run check:stock -- --record=prior`. On the edited tree run `npm run check:stock -- --record=candidate --compare=prior`. The capture covers both levels of each instanced model on every chapter and in the Testing Room. A bounds check alone cannot detect a change in a normal, UV or colour. Continue with fixed-pose comparisons of the finished frames.

## Browser evidence

Run the server on loopback. The browser scripts use `PORT` (default 3000). The level tools need the development server. For release tests, build first and use the local test flags in an isolated environment. Do not enable these flags on a public server.

```sh
npm run dev
# In another terminal
npm run review:collect -- maps
npm run review:collect -- graphics
```

To run local production tests, stop the development server or use a different port in both terminals.

```sh
NODE_ENV=production ALLOW_DEBUG=1 ALLOW_TESTROOM=1 PORT=3191 node --import tsx server/index.ts
# In another terminal
export PORT=3191
npm run review:realism -- four --party=all --release --width=1024 --dpr=1
npm run review:realism -- freight --party=freight --release --width=1088 --dpr=1
npm run review:realism -- convoy --party=convoy --release --width=1008 --dpr=1
npm run review:realism -- ride --party=ride --release --width=1008 --dpr=1
npm run review:realism -- yard --party=yard --release --width=1008 --dpr=1
npm run review:realism -- cast-ai --party=enemies --release --width=944 --dpr=1
npm run review:realism -- four-c --party=all --lineup=classic --release --width=1024 --dpr=1
npm run review:realism -- four-r --party=all --lineup=realism --release --width=1024 --dpr=1
npm run review:collect -- team
npm run review:collect -- films
```

The default squad alternates Classic and Realism in join order. The tests inspect each client's received identifiers, render graph, sockets, audio, settings, visible teammates and actions. Use the same camera, objective, framebuffer, clock and build for comparable images. The team suite includes controlled setups, checkpoint recovery, casualty and final-objective crossings. The enemy sweep requests every type in the Testing Room and checks IDs returned by the server, animated rig matrices and live actions. It compares full and ID-only updates with the decoded state on every client, including summoned actors. The films record browser compositor frames and game audio. Inspect saved images and playback alongside assertions.

### Checking a revised route or renderer

- Run the two console cases in both the `settings` and `graphics` groups. The production client hides the Testing Room on ordinary visits. The release test checks that gate before opening a debug lobby. The development test also exercises pointer lock. The separate 3D studio check in `graphics` requires Blender on PATH.
- Run `npm run review:collect -- passage` after rebuilding Chapter 1. This drives two players through every step. The three opening clips in `scripts/takes.ts` also need clear lanes around the washer row, past the east shutter and on the approach to the downed survivor. Use the shared level’s movement and line-of-sight checks to diagnose a blocked camera. Keep the pickup order, combat, recovery and shared event assertions. Recreate the affected takes before decoding and cutting the reel.
- For a resource check, run `npm run review:collect -- team cycle-c cycle-r` and `npm run review:collect -- settings coast-sharp coast-real coast-whole`. Check the guest at the same location each time. Late joins separate overlapping survivors, so repeated joins can move the host. The coast control uses the same Realism mesh with the general material. If you add a pass for a surface finish, check that its triangles are disjoint from the others, that the colour passes cover the original mesh, and that the instance stream is shared. Keep counts for the actual passes as well as the underlying geometry.
- In the offline gallery, simultaneous clients can have different WebGL canvas sizes. Pair the uncropped screenshots at matching display dimensions. Use the native campaign and benchmark controls when comparing equal render targets.

### Trap signals

`trap-state.ts` owns transitions, quiet resynchronisation and audio timing. The two small `traps.ts` adapters bind their graphics graph and local art to `trapgfx.ts`. That shared driver looks up the colliding car on the correct floor, places the display, draws the same occlusion fan and owns the meshes until the chapter is released. Classic shapes live in `classic/trapgfx.ts`. Realism uses `realism/alarms.ts` and exactly the same window, projector and panel transforms as `realism/motor.ts`. Apply the final body deformation to the markers, lamps and halo origins. Additive effects must preserve the reflection mask in the colour attachment's alpha channel.

In both level inspectors, `await __level.signal(state)` previews the nearest fixture within eight metres without sending any commands to a room. The script holds the clock for the armed, warning, ringing and spent states. Check the marker from front and back, late sparks, interrupted alarms and the behaviour on reset. For example, use the following close views of a saloon, a hatchback and a wall light with the dev server.

```sh
npm run review:realism -- alarms --views=front,0,64.8,1.48,44.9,-59,-9+rear,0,61,1.56,78.4,65,-12+lamp,0,368.72,1.29,269.1,-85,-25 --signals=0,1,2,3 --repeat
npm run review:realism -- alarms-classic --classic --views=front,0,64.8,1.48,44.9,-59,-9+rear,0,61,1.56,78.4,65,-12+lamp,0,368.72,1.29,269.1,-85,-25 --signals=0,1,2,3 --repeat --compare=alarms
```

### Classic controls

`--reference` extracts the pinned, unsplit Classic source from Git into temporary storage. `--checkpoint` builds that unmodified production client. `--geometry-control` on the reference viewer independently applies the four explicit corrections in [the fixture](../scripts/review/classic-geometry.patch). This keeps the historic renderer isolated from current imports. The `before` sweep retains those original pickup models and the comparison under `realistic-final` records every difference. A second natural sweep, `supplies-reference`, adds `--supplies-control` to backport the [reviewed item art](../scripts/review/classic-supplies.patch) with an independent group lookup. Compare it to the exact same Classic and Realism PNGs with `review:compare supplies-reference classic-final realistic-final --supplies-control`. Its results stay in `supplies-reference/comparison.json`. Preserve both comparisons when art changes. The `--paint-clock` pair with the reviewed art holds the canvas paint clock constant inside each frame and uses live visibility on both sides. This isolates which paint or batch boundary produced a difference. Keep the raw evidence, repeat digests and strict pixel thresholds. Do not use a corrected viewer or a paint clock for performance.

### Native campaign and prop review

Use the development server with the programmable viewers. Both series use live visibility so that the comparison can run while a saved PVS awaits replacement. Check the baked tables separately. Use a full local Git history for these controls.

```sh
npm run review:collect -- maps city-old-classic city-old-realism city-classic city-realism city-compare
npm run review:collect -- maps native-reference native-final native-classic native-compare
```

The 13 named cameras in `scripts/review/catalogue.ts` cover all five fountains and examples of the decorative drink cabinets. Both old views come from the parent of the art repair. The Classic check reads both images twice, verifies camera metadata and rejects a material change. Look at the top of the dry basins and the exposed water, falling streams and ripple rings of the active ones. Shop cabinets must keep their original placement and stay decorative.

The second group starts from the integrated client after the art changes. Each 1080p Realism image checks the actual scene target, four samples and a disabled SSR ray plan. Both presentations visit the preceding cameras in the same order to hold LOD hysteresis constant. The report retains the two Realism PNGs, the Classic view and raw per-channel differences. Inspect changes before accepting an optimisation. The separate production trials use real rooms and baked visibility.

### Resolution and performance

Both modes call `fitWindow` in `viewport.ts`. PlayCanvas measures the CSS rectangle before the client updates. Reuse that rectangle for waypoint projection and resizing, especially after writing the HUD. A synchronous read of the canvas size during render can force layout once per frame. The device applies the chosen cap and device pixel ratio. The settings group exercises a DPI change at constant window size, a portrait monitor and a return to the original display without reconnecting.

### Display profiles and live targets

`graphics-device.ts` owns the one WebGL2 device, resize callback and viewmodel layer. `quality-levels.ts` holds the preset data. Both menus write through the active `DisplayProfile` in `render-options.ts`. New consumers register a synchronous listener and unregister it when their camera retires. Listeners must accept the previous value during rollback. Settings are recorded after successful application.

Preserve `chibi.scale`, `chibi.realism.scale`, `chibi.aa`, `chibi.stats`, `chibi.realism.adaptive` and `chibi.realism.ssr`. Read extra options from the per-mode `quality.v1` entry. Malformed fields use defaults. The browser history fallback remains local to the tab and does not change invite codes. Fixed profiles have these settings on desktop.

| Preset | Density cap | Scale | MSAA | Filtering | Key shadow | AO samples | Fog samples | Glare divisor |
| ------ | ----------: | ----: | ---- | --------: | ---------: | ---------: | ----------: | ------------: |
| Low    |          2× |   75% | Off  |        4× |       1024 |          6 |           8 |             8 |
| Medium |          2× |   90% | On   |        8× |       1536 |          8 |          13 |             6 |
| High   |          2× |  100% | On   |       16× |       2048 |         12 |          19 |             4 |
| Ultra  |          3× |  100% | On   |       16× |       3072 |         20 |          28 |             3 |

Realism uses the corresponding SSR preset. Players can turn SSR off independently. Classic uses the first four display options. Hardware limits still apply. The reset button preserves the existing automatic AA default for touch and high-density screens and follows the density cap for texture filtering. Render scale is relative to the lower of the device ratio and the cap. Resolution drags settle before expensive attachment changes. The onscreen meter shows actual world pixels, display pixels and FPS.

In PlayCanvas 2.24 WebGL2 the browser surface is single-sample. The engine creates a replaceable multisample backbuffer for direct rendering. Its resize adapter is confined to `graphics-device.ts`. The dual-camera Realism compositor can skip that extra resolve. `realism/lens.ts` retains colour and depth textures when swapping MSAA framebuffers. Switching a detail level reuses the shader programs and changes uniforms or target dimensions. Turning off bloom or volumetric fog skips those passes. Distance fog, hit feedback and the native browser HUD stay in place.

Run `npm run check:display` and `npm run check:adaptive` for policy, storage, rollback and budget tests. Run `npm run review:realism -- profile-test --release --live-quality --width=1920 --dpr=1` on a local debug-enabled production server. Repeat with `--classic` or `--lang=zh-hant`. Check the captured sampler values, render targets and GL allocation counts. Repeat this after engine upgrades.

### Adaptive resolution

Realism starts at fixed quality. **Adaptive resolution** is optional in Graphics. Choose 30, 45, 60, 90 or 120 FPS according to the display and device. The default target is 60. This controls the world pixel budget and leaves the simulation clock untouched. You can toggle it during play. Its local preference (`chibi.realism.adaptive`, `60` or `0`) survives a change of renderer. A browser without durable storage shows the tab-only notice. The settings panel shows the effective world and display dimensions. The existing pixel cap and edge smoothing controls still apply.

- `realism/world-scale.ts` measures intervals in the display loop. It ignores hidden-tab gaps and the worst interval of each window. Repeated misses reduce scale, while sustained recovery permits a one-step increase. A failed probe doubles the next wait up to 32 seconds. Exercise jitter, overload and recovery with `npm run check:adaptive`.
- `realism/adaptive.ts` binds only to the live world camera. The controller can scale the colour, depth and dependent post-processing targets from full size down to two thirds per axis (960 × 540 on a 1440 × 810 display). Smaller canvases have a floor based on their actual dimensions. Keep the original projection aspect and allow the device to render the first-person layer at the full selected display size. DOM text stays at browser resolution. A scale change never adjusts the field of view, world LOD cutoffs, entity population, inputs, network events or any room clock.
- The level and model viewers use fixed-size targets. The test-only `?adaptive=60` override selects the controller at startup. Disabling it restores full attachments immediately. Keep fixed and adaptive results in separate folders and read the actual per-frame target sequences. The final resolution alone can hide a resize in the middle of an encounter.

### Reflection quality

Screen-Space Reflections (SSR) appears in both Realism settings panels. Open Advanced graphics to adjust the marching and refinement sliders independently. High preserves the original 23 marching and 5 refinement steps. Off uses the surface shader’s sky, sun and local fixture response, including moving water normals. The contact pass returns after the ambient occlusion calculation. It skips the wet mask, ripple lookup and both ray loops.

| Preset | March | Refine |
| ------ | ----: | -----: |
| Off    |     0 |      0 |
| Low    |     8 |      2 |
| Medium |    16 |      3 |
| High   |    23 |      5 |
| Ultra  |    32 |      8 |
| Custom |  4–32 |    1–8 |

`reflections.ts` produces a four-float plan. For _N_ intervals, the growth ratio is 1.145 raised to the power 23/_N_. Scale the first interval by the ratio’s increment divided by 0.145. The total march distance and starting offset then match High, even for the jittered rays. Reducing the samples can miss thin objects. Refinement bisects a candidate crossing without changing ray length.

Run `npm run check:reflections` for all step pairs. Use a fixed camera to compare the actual framebuffer, then benchmark moving gameplay independently. The live control test verifies numeric values, descriptions, storage and socket continuity. The original control uses the same shader with the original literal loop bounds. Screenshots include the HUD, while pixel equality is measured on the WebGL canvas.

### Frame measurements

Use the same production setup as the team suite. Close any other test browsers and let builds, bakes and other GPU work finish first. Give each set a fresh label. Check the true rendering device, recorded attachments, visible counts and incoming snapshots before interpreting FPS.

The first block repeats the eleven final series in the [M1 measurements](realism-measurements.md) under new labels. Run them sequentially. The first command measures a single client, a squad with one renderer and the separate four-renderer stress cases. Use `--cases=ch4` when comparing only reflections. The 810p commands omit `--1080p`.

```sh
npm run review:performance -- native --1080p --runs=3 --cases=wave,maps,close,party,skirmish,stress,joint --monitor --query=ssr=off
npm run review:performance -- reflected --1080p --runs=3 --cases=wave,ch1,ch4,close,party,skirmish --monitor --query=ssr=high
npm run review:performance -- reflected-low --1080p --runs=3 --cases=ch4 --monitor --query=ssr=low
npm run review:performance -- reflected-medium --1080p --runs=3 --cases=ch4 --monitor --query=ssr=medium
npm run review:performance -- reflected-ultra --1080p --runs=3 --cases=ch4 --monitor --query=ssr=ultra
npm run review:performance -- twelve --1080p --runs=3 --cases=ch4 --monitor '--query=ssr=custom&march=12&refine=4'
npm run review:performance -- paced --1080p --runs=3 --cases=wave,maps,close,party,skirmish --monitor --query=ssr=off --adaptive
npm run review:performance -- classic-native --1080p --runs=3 --cases=wave,maps,close,party,skirmish --monitor --classic
npm run review:performance -- landing --runs=3 --cases=wave,maps,close,party,skirmish --monitor --query=ssr=high
npm run review:performance -- endurance --1080p --runs=3 --cases=endurance,close --monitor --query=ssr=off --seconds=180
npm run review:performance -- classic-810 --runs=3 --cases=wave,maps,close --monitor --classic
npm run review:frames -- native reflected reflected-low reflected-medium reflected-ultra twelve paced classic-native landing endurance classic-810
```

Collect diagnostic timings and images separately. The indoor reflection comparison below uses the Chapter 4 camera and order of passes used by the settings suite.

```sh
npm run review:realism -- cabin-ssr --bench=3 --explore --hold=indoor --release --width=1920 --height=1080 --dpr=1 --memory --query=ssr=high --pair-cost=ssrOff,ssrLow,ssrMedium,ssrHigh,ssrUltra,ssrCustom,ssrOriginal
npm run review:realism -- reflected-controls --release --reflections --lang=zh-hant --width=1440 --height=810 --dpr=1
npm run review:realism -- cost --bench=5 --release --memory --width=1440 --costs
npm run review:realism -- play --bench=5 --release --memory --width=1440 --play-costs
npm run review:realism -- hud --status --lang=en --release --width=1440 --height=810 --dpr=1
npm run review:realism -- hud-c --status --classic --lang=zh-hant --release --width=1440 --height=810 --dpr=1
npm run review:realism -- window --viewport --release --width=1440 --height=810 --dpr=1
npm run review:realism -- window-c --viewport --classic --release --width=1440 --height=810 --dpr=1
npm run review:realism -- size --bench=5 --release --memory --width=1440 --height=810 --dpr=1 --resize=check
npm run review:realism -- pressure --bench=5 --release --memory --width=1920 --height=1080 --dpr=1 --resize=exercise
npm run review:realism -- held --bench=5 --release --memory --width=1440 --isolate
npm run review:realism -- ranks --encounter=formation --release --width=1440
npm run review:realism -- cabin --bench=3 --explore --hold=indoor --pair-cost=depth,world,resolve --release --memory
npm run review:realism -- dense --bench=5 --soak=6 --isolate --release --memory
npm run review:realism -- cabin-light --bench=3 --explore --hold=indoor --pair-cost=noGrid,noTorch,noShadowReads --release --width=1440 --memory
npm run review:realism -- fabric --party=skirmish --pair-cost=localAll,localActor,localPartner --release --width=1440 --memory
npm run review:realism -- peers --party=skirmish --peer-costs --release --width=1440 --dpr=1
npm run review:realism -- trace-squad --party=skirmish --play-costs --release --memory --dpr=1
npm run review:realism -- held-boss --party=performance --width=1440 --release --memory --isolate
npm run review:realism -- held-squad --party=skirmish --width=1440 --release --memory --pair-cost=partners,beam
npm run review:realism -- tiles --bench=3 --explore --hold=indoor --pair-cost=fullPlanes --release --memory --width=1440
```

- `wave` follows the original 5B arrival, walk, 96-infected surge, contact and crowd. `maps` loads each listed chapter and pans inside and outside. A chapter ID selects just that route. `road` traverses and turns. `laps` revisits both ends twelve times, verifying the resource census after warm-up.
- `close` follows and replenishes 96 live infected while firing. Report living, visible and nearby counts separately. Drawn bodies include falling actors. A long run resets the start of each leg to stay in the same clear lane.
- `party` uses four Chromium profiles in one room against a wave and a boss. Peers continue to send input and receive snapshots. Only the monitored browser draws during each measured interval. `skirmish` keeps replenishing a group of twenty opponents for 15 seconds. `stress` keeps all four drawing on one GPU. Its frame rates describe a shared machine.
- The primary M1 baseline is native 1920 × 1080 with Sharp filtering, 4× MSAA, default lighting, materials, fog, shadows and AO, adaptive off and SSR off. Use `--1080p --query=ssr=off`. The 1440 × 810 series remains the historical comparison. Keep adaptive and software-rendered results separate. The scoring script checks every size bin and the active march plan for configured SSR runs.
- `--peer-costs=audio` adds Chromium audio trace timings by thread and event. Durations include child events. Compare thread CPU time to elapsed time and avoid adding nested events together.
- `--peer-costs` records per-client process counters, simulation updates, rendered frames, audio node creation and snapshot cadence. Keep these diagnostic trials separate from scored runs.
- `--pair-cost=noGrid,noTorch,noShadowReads` bounds lighting costs by rendering incomplete controls. `localAll` measures specialisation for the exact surface tags visible in a frozen frame. Neither diagnostic is suitable for normal gameplay. Recheck each candidate with complete lighting, moving actors, the full material catalogue and no instrumentation.
- `--costs` instruments uploads, compiles, passes and CPU samples. `--play-costs` starts sampling after the first warm-up. `--isolate` alternates full renders with one omitted draw group on a held pose. Its drained blocks help distinguish GPU costs from queue latency. ANGLE on M1 has reported elapsed queries longer than the entire synchronised block. Check them against wall time and keep suspect readings labelled as raw driver data. Never add marginal differences or pool these diagnostics with normal gameplay.
- Use `formation` to inspect silhouettes, shading and crowd overlap. `--resize=exercise` tests attachment lifetimes and projection, with repeated fixed and adaptive frames from a single pose. It requires a scene heavy enough to cause an actual resize.
- A squad diagnostic holds the measured view after combat while the peers keep receiving snapshots. Compare against the matching renderer on the same device. Record the number of nearby teammates in view. `fullPlanes` restores the full material shader. `partners` toggles a teammate depth pass and `beam` toggles skipping the unlit part of a flashlight cone.
- `--pair-cost` toggles rendering paths in the review browser for one held pose and verifies the restored control against the raw WebGL pixels. The result records the starting camera shader, MSAA and depth configuration. Read the baseline flags before interpreting the sign of any improvement. `--hold=indoor` or `--hold=outdoor` selects one exposure to avoid delays changing the next encounter. Pairing with `--soak=6` verifies a dense live crowd before the hold. These diagnostics do not change the production game.
- Use `--cases=endurance` for twelve consecutive 15-second samples in the same four-player room. This extends the single-renderer Skirmish. The debug driver maintains a wave of 20 and replenishes empty reserves. Each client still reloads, updates and sends actions normally. Every window requires shots from all four IDs, kills, at least eight snapshots per second and a median of at least 15 active enemies. The runner and the independent frame review reject a gap of one second or more or coverage below 99%. Compare the opening and closing intervals alongside the host samples. Keep this separate from the 96-infected `--cases=close --seconds=180` run.
- Use `--cases=joint` to compare all four cameras under contention. All participants start measuring on the first frame after a common wall-clock time, following two seconds of live aiming and fire. Each measures 15 seconds with replenished opponents. The collector and frame reviewer require at least 95% overlap, combat, server snapshots and a median of at least 15 live infected on each client. The four seat labels retain the mode of each camera. In an adaptive room the Classic cameras still render at native size. The separate `stress` case captures 120 frames per seat of the initial wave and boss. Its frame windows have different real durations.
- `review:frames` checks each sample against its accepted trial, release fingerprint, CPU, renderer, room updates, observed world sizes and ordered microsecond trace. It recalculates the interval percentiles and 1% low (reciprocal of the mean of the slowest 1% of frames). The resulting `frames.json` in each run directory lists frame shares at each effective resolution. Each trace also reports its slowest continuous one-second window to expose short drops. Sustained figures concatenate measured legs within the same browser and compare the first and last third of frames. Setup, checkpoint resets and screenshots fall outside those intervals. `--legacy` accepts older summaries without ordered intervals and flags the missing traces.
- `--monitor` records host CPU, memory and, on macOS, aggregate GPU utilisation, pressure and thermal status every five seconds for sustained runs. It adds sampling overhead. Allow the machine to return to idle between multi-client and single-client measurements.

After collecting the other review groups, add selected measurements to the offline viewer with `npm run review:book -- --zip --trials=native,reflected,paced,classic-native,landing,endurance`. Each label needs a successful `review:frames` result. The archive includes the raw browser statistics and run settings, separates single and concurrent rendering loads by case and shows the range of observed world sizes. Sustained rows span timed segments only. Scripted resets are excluded.

For a repeatable comparison, save a copy of a clean `dist` as `docs/reviews/realism/releases/<label>`. Pass `--bundle=<label>` to either production command to retest it with the current driver and local server. Use this only with protocol-compatible releases. The manifest records the hash of the selected entry page and the review driver commit. The server still serves the current rules. Use `npm run review:compare -- <earlier> <later> --same` for two stable `--repeat` level captures from one mode. It checks every pose in the later set against its matching baseline, including the file digests, approach and changed pixels. Use `--select=ch1-0,ch5a-15,ch5b-17` to save a subset of a sweep. The driver visits preceding cameras in each selected chapter. The order matters because an object stays at its current level of detail within a narrow transition band. Jumping directly to a pose can produce a false visual regression.

Raw frames and per-run distributions live in `docs/reviews/realism/<label>-<case>-<trial>`. See `runs/performance/<label>` under the same review root for the command arguments, build identity, host counters, logs, independent trial data and medians. The 1% low is the reciprocal of the average interval of the slowest 1% of frames. Reuse the exact command with `--read` for offline aggregation or `--resume` for a same-build interruption. Keep software rendering under a separate label with `--software`.

## Future synchronisation

1. Inspect status, worktrees, remotes, symbolic HEADs and histories. Fetch explicitly. Verify the active development ref with the colleague's history. Record both tips and their merge base. Back up local commits with a branch and verified bundle, and separately save any working changes and untracked work.
2. Run baseline checks and matching camera paths on both archived trees with their own lockfiles. Inventory new identifiers, generated map definitions, placement counts, action states and server messages. Keep before images and the failed runs.
3. Rebase locally and review each conflict by behaviour. Preserve the upstream simulation and map, and port visual consequences to the appropriate shared survey or renderer. Recheck `git diff <upstream> -- shared server`, asset coverage, glyphs, HUD, sounds and debug tools. Rebuild derived tables. Use small reviewable commits.
4. Repeat both kinds of camera control and run a real mixed room. Review intentional changes independently. If the checkpoint changes, retain its prior evidence and pin the new independent control, camera set and necessary backports together. Re-run the checks after any correction. Report the base, final implementation reference, benchmark environment, measured deltas and unverified cases. Publishing, merging and deployment require separate approval.
