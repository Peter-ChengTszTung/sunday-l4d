# Project Realism integration report

Classic and Realism now share the same running game. A player can change presentation or quality in a room without reconnecting. **Native 1080p60 remains unmet on the Apple M1.** The fixed four-player test reached 38.12 FPS with a 31.61 FPS 1% low. In the 15-second skirmish, frame times became more consistent. The median 1% low rose from 11.19 to 29.59 FPS. The [measurements](realism-measurements.md) include the range across trials, per-map performance, memory and separate results for adaptive resolution.

**What was verified.** Three four-player lineups, all 24 infected types in a mixed room, both campaign transition loops and 72 simultaneous or coordinated changes of presentation across seven four-player rooms passed their checks. A separate single-client test exercised another 24 changes and two recoveries. The latest review covers 193 successful commands in 14 groups, including reruns. It also includes a [one-minute paired recording](reviews/realism/one-minute.mp4), [the fixed native results](#final-native-results), [the original and final comparisons](#original-integrated-and-final-releases) and [the remaining work](#remaining-work).

Open `docs/reviews/realism/index.html` locally for the 838-view review. For a separate copy, extract `docs/reviews/Project-Realism.zip` and open its `index.html`. The package includes selected audio, recordings, logs and performance traces. The backup branch, bundle and working archives stay in the repository workspace.

## Scope and provenance

The local `graphics` history includes `peter/main`. The tracking branch remains `origin/graphics`. Both remotes advertise `main` as HEAD. At 00:23 UTC on 15 December 2026 a fresh fetch and remote HEAD check still identified `f7bcbe9` as the tip of Peter’s branch. Peter's branch contained 121 commits beyond `origin/main` and agreed with local `main` at the start. No upstream ref was updated by this integration. The [integration log](realism-integration-log.md) contains the register of all 54 incoming commits, experiments, rejected runs and repairs. [Maintenance and reproduction](realism-sync.md) covers ownership, verification commands and the next sync.

| Point                                                 | Git object                                 |
| ----------------------------------------------------- | ------------------------------------------ |
| Common ancestor                                       | `033808f7fffaab928ae5101cd4db3af36dbe1970` |
| Original graphics and backup                          | `0aeb7bd04fbc58c345df9e96054b13f2cc810af9` |
| Verified upstream                                     | `f7bcbe949f89702681fabe1ef3bb0e638245f857` |
| Classic placement control before separating rendering | `b52725f5ded8deb1d32f0562652fd79002ed30fc` |
| End of replay                                         | `21805fc35e7c5928333abc800e9d40898698be57` |
| Integrated 810p performance control                   | `f9b4840`                                  |
| Live handoff and regression driver                    | `d4a000c`, `3219f0f`                       |
| Native image control with the art repairs             | `3219f0f` (pinned by `2c117f0`)            |
| Final renderer and shared light filtering             | `687be46`                                  |
| Client with regenerated visibility tables             | `53a905986e432f3fc2557f3affa3da71a947da52` |
| Final review tooling                                  | `997ea8a15c8c19dc890dd55e7e2256bf001e6336` |
| Review checkpoint before the archive comparison       | `896ce1e2f24818ab559cb6ecc08e748dfffa82ad` |
| Final benchmark results                               | `70864ec59e9c64483d8e248bd30a68ff4a8a2104` |

The last game code is at `53a9059`. Commits after it cover review tooling and documentation. The original worktree was clean. The original tip remains available at `backup/realism-pre-sync-20261214` and in a verified, self-contained local bundle at `docs/reviews/sync/backup/realism-0aeb7bd.bundle`. The replay kept empty commits and disabled automatic branch updates. The 223 original graphics commits and two local integration commits account for the 225 commits from upstream to the end of replay. Further work is committed separately on the same branch.

## Changes that affected both views

- **Campaign and traversal.** Retained Peter's rebuilt Last Stop, port and road changes, truck and bus routes, terrain, storeys, angled walls, dual-grid corners, collision, line of sight and pathing. The baseline diff found unchanged generated definitions for Chapter 2, 6A and the Testing Room. Both views take their placements from the same builders. The independent level comparison covered 1,414,368 cells, 4,166 props and 180 steps including the Testing Room.
- **Classic.** Reconstructed the prior Classic finish on top of the new map builders before replaying Realism. Kept the authored palette, ink, cel lighting, models and sky. Corrected misoriented footprints, stretched vehicle bodies within their authored slots and aligned interactive signs and fixtures. The archive controls distinguish these intentional adjustments from changes introduced by renderer separation. Generated visibility masks were rebuilt from the resolved geometry.
- **Divergent files.** The namespace split produced 29 add/add conflicts. Compared them against the earlier overlay after renaming. Twenty-seven matched exactly and two differed in formatting. Kept the corrected Classic graph and brought the Realism graph forward with one application, board, wayfinder, roster and set of event listeners. The browser harness retains upstream GPU options and the older review invocations. Shared facade, opening, slab, rail, ground-marking, safe-room, weather and fixture plans keep both builders on the same coordinates.
- **Protocol.** No upstream gameplay change to weapons, AI, bosses, equipment indices or action timing was needed. The only changes under `shared/` and `server/` relative to upstream are in `protocol.ts`, `combat.ts` and `room.ts`. Optional trailing shot and shove contact data come from the existing accepted damage callbacks. A survivor snapshot can include the accepted revive target. These cosmetic fields drive both views. The server never receives a graphics selection, changes its simulation rate or decides a hit from a visual mesh.
- **Content.** Generated two levels of procedural detail for 49 additional blueprint families using the existing geometry pipeline, including shop, dispatch, transport, arcade, waterfront and rail equipment. Mapped the new dressing items and kits, physical glass, illumination, supports and fittings to the original skins and mounts. A small-footprint kitchen now fits its single tile and keeps its steam attachment. A deployed ladder uses flexible handholds on the existing traversal path. The stock audit on the repaired art covered 1,178 catalogue names and 5,826 geometry payloads. No external art, animation or sound was used.
- **Festival and shops.** The Realism festival fountain has a carved basin, water, four upper and eight lower streams and spray. Inactive basins stay dry. Eighteen decorative vending machines use stocked cabinets with lit fronts. The 13 matched Classic city views stayed byte-identical across this repair. See the local `city-compare` review and the pre-repair build at `695d8dc`.

## One live session

The room connection, input, campaign progression, positions, collision queries, inventory and HUD state stay in the common client. Remote pose decisions, hits, boss phase timing, quest and field state, traps, carried objects, hand actions and hazard cues survive scene replacement. Each view supplies the geometry, shaders, rig playback, lighting and effects. The compatibility checks instantiate both factories, validate semantic actions, exercise models and bounds and check positions against actual map definitions. The Testing Room uses the same code paths.

The settings panel and its Traditional Chinese translation expose Classic and Realism, independent quality profiles, advanced controls, reset, live display size, render size and frame rate. Changing the mode loads its presentation module, keeps the PlayCanvas device, retires the previous scene and reconstructs the current view from the shared state. The browser can cache imported code. Active GPU resources, frame handlers, HUD observers, audio paths and world models have explicit lifetimes. A failed activation rebuilds the previous view. The loading overlay can block local drawing and movement for seconds on a cold switch. The server and the other players continue during that time.

| Screen-Space Reflections (SSR) | March | Refine |
| ------------------------------ | ----: | -----: |
| Off                            |     0 |      0 |
| Low                            |     8 |      2 |
| Medium                         |    16 |      3 |
| High                           |    23 |      5 |
| Ultra                          |    32 |      8 |
| Custom                         |  4–32 |    1–8 |

High uses the original sampling sequence. Other nonzero settings adjust the step spacing to preserve reach. Off bypasses traversal and refinement and keeps environmental reflections, material highlights, water and the separate occlusion calculation. Optional adaptive resolution acts on the world image. The HUD, text and first-person composition stay at the selected display scale.

In connected rooms, the [English](reviews/realism/rays-en/controls-dawn.png) and [Traditional Chinese](reviews/realism/rays-zh-hant/controls-dawn.png) controls each passed 14 SSR changes, including 4 and 32 marching steps and 1 and 8 refinements. The full settings tests exercised 24 Classic and 27 Realism configurations per language. The test injected a failed resize after the device policy started changing. It checked that the prior profile, framebuffer, local preference and gameplay session survived.

### Visual and timing impact of SSR

These are [matched production captures](reviews/realism/wet-interior/benchmark.json) of the same Chapter 4 cabin at 1920 × 1080. The frame column measures the whole render synchronously over six blocks of nine frames per preset. The last column uses three independent live trials per preset. The image differences count raw RGB pixels relative to High before encoding.

| Frame                                                                    | March + refine | Frame ms | Changed pixels | Peak channel change | Live FPS |
| ------------------------------------------------------------------------ | -------------: | -------: | -------------: | ------------------: | -------: |
| [Off](reviews/realism/wet-interior/indoor-ssrOff-rain.png)               |          0 + 0 |   26.983 |        539,378 |                  25 |    38.65 |
| [Low](reviews/realism/wet-interior/indoor-ssrLow-rain.png)               |          8 + 2 |   27.344 |        359,984 |                  21 |    38.20 |
| [Medium](reviews/realism/wet-interior/indoor-ssrMedium-rain.png)         |         16 + 3 |   27.228 |        200,123 |                  13 |    38.10 |
| [High](reviews/realism/wet-interior/indoor-ssrHigh-rain.png)             |         23 + 5 |   27.239 |              0 |                   0 |    38.05 |
| [Ultra](reviews/realism/wet-interior/indoor-ssrUltra-rain.png)           |         32 + 8 |   27.244 |         92,519 |                   8 |    38.06 |
| [Custom example](reviews/realism/wet-interior/indoor-ssrCustom-rain.png) |         12 + 4 |   27.256 |        173,287 |                  12 |    38.16 |

High matched the [original 23 + 5 shader](reviews/realism/wet-interior/indoor-ssrOriginal-rain.png) exactly. At full size the principal difference with Off was in the reflected shading on the floor near the shutter. The light on the shutter, wall texture, contact shading, first-person detail and objective stayed readable. Off reduced the median by 0.256 ms compared with High. Among enabled presets the measured times did not increase consistently with the step count. This scene alone gives no reliable speed ranking among enabled choices.

## Verification of the integrated build

The [check logs](reviews/realism/runs/check/) contain 66 successful commands in one run, including typechecking, the smoke and boss contracts, **153 gameplay scenarios**, both sight checks, map and content validation, draw order, localisation and formatting. The production build passed. A fresh build in a second directory matched all 28 files of the timed release byte for byte. Vite still warns about the 2,555 kB minified `trapgfx` chunk exceeding the configured 2,500 kB threshold. The compiled entry page has SHA-256 `248fcc27e65bf7b77386396ff0823a7087c5451a8e374da3c291b659ec9678ce`. The bundle check found 421.3 KiB of common compressed JavaScript, 872.4 KiB for the Classic path and 1,511.0 KiB for the Realism path. These are module sizes, separate from runtime graphics allocations.

The [horde tests](reviews/realism/runs/check/check-horde.txt) also ran with glslang 16.7.0. The ordinary and multi-draw variants compiled and linked 53 of 53 and 61 of 61 GLSL ES 3.00 programs respectively. Each test compared 2,730 animated poses and 1,381,163 shadow vertices.

The unmodified upstream snapshot had seven formatting failures. Formatting passes here. The [complete map report](reviews/realism/runs/check/check-maps.txt) matches the upstream output from Chapter 1 onward. That includes all **326 map warnings** in order, including decorative equipment that resembles an objective and burst doors facing walls. They remain open for map design review.

| Check                                                                                                                                | Observations                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Compatibility](reviews/realism/runs/check/check-compatibility.txt)                                                                  | Nine maps including the Testing Room, 70 anchors, 1,946 drops, 30 poses, 54 alarm cars, 33 wall fixtures, 24 infected types, six bosses, eight survivors and 19 equipment entries.                                                          |
| [Placement](reviews/realism/runs/check/check-placements.txt) and [appearances](reviews/realism/runs/check/check-blueprint-views.txt) | 4,394 placed props, 620 models at both levels of detail, five moving barriers, 630 skin and type variants, 624 matching anchors and 101 dressing items with 282 palettes. Counts cover different registries and include repeated instances. |
| [Realism](reviews/realism/runs/check/check-sight.txt) and [Classic](reviews/realism/runs/check/classic-sight.txt) sight              | Each tested 155,826 pairs. Each rejected 96,063. No rejection hid a visible target or conflicted with level line of sight. Detailed scene occlusion differs between the views.                                                              |
| [Control and state tests](reviews/realism/runs/check/check-display.txt)                                                              | Presets, preference migration, denied storage, error recovery, live rollback, five frame budgets and negative controls for active four-player sampling.                                                                                     |

Two failures on the first integrated check pass were in the validation harness. The ray audit missed the dedicated Realism wall material. The Chapter 6 quest test queried a retired scene after switching on a shared application. `28a9a03` includes the missing surfaces and applies the renderer's ownership rules to the fixture. Both tests then passed their original behaviour checks.

### Classic and Realism campaign images

The programmable viewer checked 206 repeatable camera poses across eight maps at 1440 × 810. All 206 Realism views differ from their Classic counterparts. The [natural Classic comparison](reviews/realism/realistic-final/comparison.json) found 188 exact matches to the placement control. The largest difference is visible in the [previous](reviews/realism/before/ch6b-19.png), [Classic](reviews/realism/classic-final/ch6b-19.png) and [Realism](reviews/realism/realistic-final/ch6b-19.png) rail yard views. The pickup by the tanker now depicts the valve wheel required by the quest. With the [reviewed supplies art applied independently](reviews/realism/supplies-reference/comparison.json), 190 images matched exactly and 123 of 240,278,400 pixels changed by more than one channel value. The original control remains available.

A separate pass held the paint clock constant on both clients and compared [the resulting 206 exposures](reviews/realism/paint-sharp/comparison.json). It isolated a residual difference in `ch5b-4`. The other 205 images matched exactly. Of 509 differing pixels, two changed by two levels and the rest by one.

At native 1920 × 1080 the [integrated Realism comparison](reviews/realism/native-classic/comparison.json) used fixed 4× MSAA with SSR off. The [reference](reviews/realism/native-reference/ch6b-4.png), [final Realism](reviews/realism/native-final/ch6b-4.png) and [Classic](reviews/realism/native-classic/ch6b-4.png) cameras use the same approach to each location. Of 206 Realism exposures, 100 were identical to the art control and 36,280 pixels differed across 427,161,600 pixels. Only 539 changed by more than one channel level, with a peak of three. One initial repeat at `ch6a-0` differed by one green level on a single pixel. The original failure was saved, and the full series passed a fresh repeat without changing tolerances or code.

The separate baked visibility tests cast [43,604,159 Classic rays](reviews/realism/runs/visibility/classic.txt) and [85,246,977 Realism rays](reviews/realism/runs/visibility/realistic.txt) at 1,200 viewpoints per mode. Neither found a visible part incorrectly culled. The viewer comparison uses live visibility. The production benchmarks require the committed baked tables.

| Detail               | Earlier Realism                                              | Integrated Realism                                                            | Classic                                                           |
| -------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Festival fountain    | [Old water jets](reviews/realism/city-old-realism/fest.png)  | [Open water and streams](reviews/realism/city-realism/fest.png)               | [Original tiered fountain](reviews/realism/city-classic/fest.png) |
| Mall vending machine | [Flat cabinet](reviews/realism/city-old-realism/vendor1.png) | [Stocked shelves and payment panel](reviews/realism/city-realism/vendor1.png) | [Original cabinet](reviews/realism/city-classic/vendor1.png)      |

### Expanded visibility check

A second check used the committed visibility tables with 300 viewpoints per map in each presentation. Both passed, with zero incorrectly hidden surfaces in 262,828,732 ray tests. The sampler includes positions near stairs, ladders and drops, during jumps and at downed eye height. The seed is deterministic, so these counts can overlap the first pass. The Realism run also verified the opaque backing of decorative doors with 2,052 additional probes. These tests complement the gameplay line-of-sight and collision checks.

| Chapter        | Classic rays | Realism rays | Incorrectly hidden in either view |
| -------------- | -----------: | -----------: | --------------------------------: |
| 1              |   13,387,778 |   18,539,882 |                                 0 |
| 2              |   17,054,168 |   32,909,228 |                                 0 |
| 3              |   10,200,428 |   13,298,287 |                                 0 |
| 4              |    9,683,328 |   36,955,215 |                                 0 |
| 5A             |    4,925,752 |   11,643,371 |                                 0 |
| 5B             |    7,000,068 |   22,961,738 |                                 0 |
| 6A             |   10,863,710 |   21,189,093 |                                 0 |
| 6B             |   13,400,878 |   18,815,808 |                                 0 |
| All eight maps |   86,516,110 |  176,312,622 |                                 0 |

The additional logs are local to `docs/reviews/realism/extended-visibility/`. See [regeneration and checks](realism-sync.md#regeneration-and-checks) for the exact commands.

## Browser evidence during integration

Each label identifies an actual browser run in the local review directory. Local testing enables the developer and Testing Room flags. Fixtures can position a squad at a particular objective or control spawns. Server simulation and client rendering then run with the normal protocol.

| Case                    | Evidence                                                                                                                                                                                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Four connected browsers | XT2Y used Ivo Classic, Mara Realism, Ren Classic and Nell Realism. FFGG was all Classic and RK3M all Realism. The opening tests checked movement, shared IDs, impacts, shove, reload, down, revive, pickup and a split terminal.                              |
| Rebuilt Last Stop       | `stop-pilot`, DCT9, followed both views for 770 s through Chapter 1 with real movement and use, three checkpoints and the 150 s shuttle hold. No step jumps. God mode and a calm director between holds were enabled.                                         |
| Vehicles                | `convoy-lane`, UFSW, sent all four players along the bus and two trucks. Walking into the bumper stopped the bus at 0.350 m. The largest car position error over 4,623 checks was below 0.016 mm. The seated offset on `deck-cue`, KMST, stayed below 5.5 mm. |
| Signals                 | `yard-tower`, 7MJS, delivered the same noise trigger, alarm and horde to four clients. Two riders and two observers saw activation and completion.                                                                                                            |
| Live changes            | TCCQ exercised 24 changes including down, rescue, treatment, equipment, both switches, the Pillow split and a 96-infected encounter. XYVA covered hazards, LMSX a wipe and restart, JGDB a rescue and T9YZ a chapter change.                                  |
| Retirement              | `slate-steady` switched 36 times and forced a failed activation. All 37 observed retired scenes were collectable. Repeated late buffer counts stabilised per view. This finite test cannot exclude longer-term leaks.                                         |

### Final squad results

Four independent production browsers joined each room. The alternating room assigned Ivo and Ren to Classic and Mara and Nell to Realism. All participants in all three lineups observed the same 30 HP after revival, 86 HP after treatment, player 4 receiving pickup 13 and the boss splitting into entity IDs 4 and 5. In every case the starting and ending rosters kept one open socket, one WebGL context and one running audio context per client with no safety trip.

| Four-player room                                                                       | Snapshots received per client | Other actions exercised                                                                                                               |
| -------------------------------------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| [3DVK · Classic / Realism / Classic / Realism](reviews/realism/squad-check/party.json) | 929–1,146                     | Movement, hits, push, reload, down, revive, treatment, pickup, split switches, boss split, pins, releases, acid, light and burst door |
| [XSWZ · all Classic](reviews/realism/squad-classic/party.json)                         | 705–861                       | Same exercise                                                                                                                         |
| [VVCD · all Realism](reviews/realism/squad-realism/party.json)                         | 1,366–1,643                   | Same exercise                                                                                                                         |

[QTVE](reviews/realism/squad-enemies-qa/party.json) exercised all 24 infected types in both views, with 96 active rig checks across four clients. It compared 8,564 decoded entity records, including 4,472 compact ID-only updates and 15 additional entities summoned in play. The sampled streams agreed on IDs, state and changes. [ECHX](reviews/realism/rescue/party.json) covered bleed-out, spectator and rescue. [8HFY](reviews/realism/wipe/party.json) covered a safe room, wipe and restart.

The production convoy in room [WYLS](reviews/realism/convoy/party.json) checked 4,179 vehicle positions. The four players travelled 466.7–474.7 m. Maximum position error stayed below 0.016 mm and the vehicle stopped 0.35 m from the blocking player. [HMKT](reviews/realism/yard/party.json) delivered the same noise and horde trigger to all four players. [7EKF](reviews/realism/ride/party.json) carried the two riders around the wheel while two clients watched. [3CLN](reviews/realism/freight/party.json) checked the manifolds, winch, loading and siding.

[6RLC](reviews/realism/nightfall/party.json) followed 1 → 2 → 3 → 4 → 1, and [PJN8](reviews/realism/sunrise/party.json) followed 5A → 5B → 6A → 6B → 5A. At each boundary all four clients agreed on the destination and the complete reset message, including the new map state. IDs 1–4 stayed in the room. The campaign drivers jump to late objectives, play through the exit and wait for the last survivor. These runs verify the eight transitions. They do not constitute two uninterrupted campaign playthroughs.

### Eight simultaneous clients

[BU4R](reviews/realism/capacity/party.json) held six Classic and two Realism clients across both languages. All eight had seven visible teammates, one active socket, one WebGL device and one audio context. They agreed on the pickup, down and revival with 30 HP. Each client rendered 725–4,554 frames by the team-panel check. Snapshot totals at exit ranged from 958 to 1,489.

The first attempt to start three profiles at once timed out. A second attempt with sequential joins and every idle client drawing also exceeded a browser timeout. In the passing run, clients joined sequentially and stayed connected and updating while the next client warmed up. The driver paused idle scene submissions and collected temporary memory only during this setup. Every camera then had to render before the first roster check. The full multiplayer exercise ran with all eight views active. Eight concurrent cold launches on one M1 remain unverified.

### Repeated room visits

The [Classic guest](reviews/realism/cycle-r/shots.json) in 53ZJ returned five times with 36,069,862 bytes of initialised buffer data, 592 engine buffers and 23 live GL programs on every visit. The [Realism guest](reviews/realism/cycle-c/shots.json) in ABPA had 47,022,702 bytes, 532 buffers and 62 programs each time. In an earlier run, separation between players shifted the host by 2.76 m and the fifth visit used 110,608 additional bytes. Returning the host to its mark after each departure made the camera locations comparable. The resource thresholds are unchanged. These counts cover tracked engine resources and exclude internal driver memory.

The five Coast Road visits measured the geometry still owned by the infected cache separately. The [normal Realism route](reviews/realism/coast-real/shots.json) added 24 material passes, each sharing the original buffers. The [single-material control](reviews/realism/coast-whole/shots.json) added none. In both, all five returns measured 57,565,570 other resident bytes, 1,523 other GL buffers and 89 textures. The [Classic route](reviews/realism/coast-sharp/shots.json) held 56,139,372 other resident bytes, 990 other GL buffers and 80 textures. These tests retain the geometry and buffer limits and now require exact triangle coverage, shared stream ownership and no orphaned draws.

All 38 release settings cases passed. The console tests verify that the ordinary production lobby hides the Testing Room and the explicit debug path opens it. Separate development runs exercised regular pointer lock in both presentations.

### Compatibility and audio

The archived Classic [host in CHAT](reviews/realism/runs/compatibility/previous.txt) ran the production build of `b52725f` against the current server. The guest completed six live graphics changes. Separate deliberate reconnects assigned new guest IDs while host 1 stayed in the same room. This checks a specific compatible checkpoint. The original graphics archive used a different campaign layout and was tested with its own server.

All eight runtime mix checks verified **14,731,520 stereo frames** at 48 kHz. No frames were missing or clipped. The audio contexts reported no non-finite values, mixer trips or rebuilds. The highest true peak was −3.2 dBTP and the largest measured clock drift was 5.34 ms or less. Compare the [Classic](reviews/realism/sound-original/master.wav) and [Realism](reviews/realism/sound-reference/master.wav) versions of the same sequence, or inspect the [radio](reviews/realism/sound-radio/master.json) and [spatial tests](reviews/realism/sound-ears/master.json).

### Other browser engines

[Firefox 162](reviews/realism/firefox-final/browser.json) passed Classic and Realism with trusted browser input, baked culling, active audio, 4× sampling, over a metre of movement, a shot event and 23 / 57 linked programs. Firefox diagnostics include a deprecated renderer-info extension and a deliberately discarded capability probe. The game contexts remained active.

The [macOS WebKit view](reviews/realism/webkit-final/browser.json) passed the same movement, culling, shader, socket and audio checks. It linked 23 / 56 programs. The operating system marked this window hidden. The first two attempts connected but received no animation frames. The final compatibility driver called the real PlayCanvas tick on wall time while hidden, 17 times in each view. The system limited its timer to about once per second. The [Classic](reviews/realism/webkit-final/classic.png) and [Realism](reviews/realism/webkit-final/realistic.png) screenshots show successful GPU rendering. A normal visible-window run on Safari remains unverified. No WebKit or Firefox samples count toward M1 performance.

### Complete Chapter 1 route

In [UZBW](reviews/realism/last-stop/passage.json) Mara used Classic and Ren used Realism. Both cleared all 24 objectives and reached Chapter 2 after 13 min 5 s. The [two event streams](reviews/realism/last-stop/observations.json) matched in order across 2,660 events, including four fuses, three checkpoints, 19 door events, 2,050 shots and 549 defeats. Both audio contexts remained active. Player IDs 1 and 2 were unchanged in the winning state and in the next map. The [travel log](reviews/realism/last-stop/travel.json) covers 2,335 and 2,353 metres and 32 paired observations. Neither client reported a warning at those stops.

This route uses ordinary movement and interaction controls, with protected health and reduced random traffic between defences. There were no teleports or step jumps. The director ran during the three timed holds. The route checks traversal and agreement. The separate squad tests cover damage, death, rescue and checkpoint recovery.

At the garage gate, [Mara](reviews/realism/last-stop/leg-03-defence-mara.png) and [Ren](reviews/realism/last-stop/leg-03-defence-ren.png) both saw 51 seconds remaining and a nearby refill prompt. Their [Classic](reviews/realism/last-stop/leg-onward-mara.png) and [Realism](reviews/realism/last-stop/leg-onward-ren.png) views after the shuttle show the next chapter.

### Gameplay recordings

The [one-minute film](reviews/realism/one-minute.mp4) combines seven excerpts from the six rooms below. Both camera feeds use the same clock. Classic appears on the left and Realism on the right. The two stereo tracks carry the original game mixes. The [reel check](reviews/realism/one-minute.json) verified 1,800 output frames. [Independent decoding](reviews/realism/decoded.json) checked all 4,994 frames of the longer paired recordings against the single-camera encodes. The decoded audio tracks matched. Maximum mean absolute luma difference on a single downsampled frame was below 0.52 out of 255.

| Recording                                                                     | Room | Output frames | Repeated frames in Classic / Realism |
| ----------------------------------------------------------------------------- | ---- | ------------: | -----------------------------------: |
| [Laundromat to Marshmallow Avenue](reviews/realism/street-run/together.mp4)   | JE8K |         1,104 |                                4 / 8 |
| [Cover and revive](reviews/realism/help/together.mp4)                         | 252C |           554 |                                0 / 0 |
| [Roles reversed, Traditional Chinese](reviews/realism/returning/together.mp4) | 93P2 |           547 |                               0 / 21 |
| [Four-player fuel handoff](reviews/realism/diesel/together.mp4)               | X5TP |         1,225 |                            245 / 357 |
| [Weighbridge](reviews/realism/weighbridge/together.mp4)                       | XT54 |           519 |                                3 / 1 |
| [Tunnel boss](reviews/realism/tunnel/together.mp4)                            | KHVK |         1,045 |                                9 / 1 |

The opening used the ordinary director. Both players saw two pickups, the radio use, the shutter, 291 shots and 42 defeats. Other recordings use controlled setups for the encounters. The two rescues each contained a single down and revival. The measured rise took 334 ms at the remote pelvis and 219 ms at the local camera. The clips use the nearest compositor image at each 30 FPS output time. Four local renderers plus capture caused visible holds in the fuel sequence. These recordings document actions and appearance. Refer to the separate hardware trials for frame rates.

### Switching under load

The moving convoy exposed a small camera error. Reconstructing orientation from the world matrix could change the last decimal place of the quaternion. Both camera nodes attach to the same app root, so `9a83e48` transfers the local transform directly. The browser now compares the unrounded local and world positions, rotations, field of view and world matrix. After this change, rooms DPL7 and 9EZE passed eight switches each while escorting vehicles and transferring cargo. In 77J3 all four players changed their view while connected through combat, recovery, equipment changes, a split boss and a group of 96. The four clients completed 6, 8, 6 and 4 changes and returned to their original views.

A single browser reconstructs one presentation at a time. Other clients and the server continue moving during that interval. Simultaneous switches on this Mac while the visibility tables were baking took as long as 6.24 s. The convoy driver had to follow the shoulder when catching up to avoid steering into the rear truck. Only the automated driver changed its steering.

The CPU profile showed 146 ms in Classic's light filter during one replacement. In `687be46`, both modes use the same interior and edge kernels and two reusable floor buffers. Each retains its authored lamp placement, colours and materials. On all eight maps and the Testing Room, all 36 texture hashes matched the earlier build across 299,846,016 bytes. Identical 1080p ground views in both modes confirmed all eight image pairs. The repeated change test checks the live bindings as well as resource counts and old scene collection.

The final production client completed six round trips per room at 1280 × 720, plus one induced activation failure per room. The 24 successful changes and two recoveries kept the same local state, player and connection. Each handoff observed at least 21 subsequent snapshots. Both final collections found zero retained scene roots. Garbage collection was forced for this lifetime audit only. The time columns show the median of six successful replacements into each view. Resource counts cover the last four visits per view.

| Start and room                                                   | To Classic | To Realism | Classic buffers / textures | Realism buffers / textures | Heap range across both |
| ---------------------------------------------------------------- | ---------: | ---------: | -------------------------: | -------------------------: | ---------------------: |
| [Classic, YVNG](reviews/realism/roundtrip-classic/switches.json) |     1.37 s |     1.96 s |                   935 / 31 |                 1,068 / 50 |          54.1–58.8 MiB |
| [Realism, D359](reviews/realism/roundtrip-realism/switches.json) |     1.05 s |     1.78 s |                   778 / 53 |                 1,004 / 72 |          48.8–56.2 MiB |

### Final four-player handoff checks

All seven rooms entered with Classic, Realism, Classic and Realism in seat order. Across **72 changes** each player retained a single identity. The tests checked 17 groups of values at the instant of replacement, including local position and health, inventory, both camera transforms, teammates, enemies, hazards, quests, traps, input, sound and HUD state. The server could continue to change the game before and after that instant. Each room ended with all four original IDs and all four original selections. Every client reported a running audio context and zero safety trips.

| Room                                                                                            | Changes | Median handoff | Longest | Minimum snapshots per client over the session |
| ----------------------------------------------------------------------------------------------- | ------: | -------------: | ------: | --------------------------------------------: |
| [ZYRU · combat, recovery, split boss and 96 infected](reviews/realism/switch-battle/party.json) |      24 |         2.11 s |  4.30 s |                                         1,041 |
| [FWVW · hazards](reviews/realism/switch-hazards/party.json)                                     |       8 |         2.21 s |  3.21 s |                                           613 |
| [5HHB · wipe and checkpoint restart](reviews/realism/switch-checkpoint/party.json)              |       8 |         4.69 s |  7.68 s |                                           870 |
| [F2AQ · chapter transition](reviews/realism/switch-chapter/party.json)                          |       8 |         4.16 s |  5.81 s |                                           635 |
| [SL39 · spectator and rescue](reviews/realism/switch-rescue/party.json)                         |       8 |         2.94 s |  3.83 s |                                         1,025 |
| [TKWZ · freight](reviews/realism/switch-freight/party.json)                                     |       8 |         4.04 s |  5.46 s |                                         1,656 |
| [E8C2 · moving convoy](reviews/realism/switch-convoy/party.json)                                |       8 |         3.35 s |  4.59 s |                                         2,841 |

The measured interval runs from initiating a change to the end of scene replacement. The longest delay, 7.68 s during simultaneous checkpoint changes on one machine, is a reason to switch in cover when possible. The game continues during the loading overlay.

The same 96 infected were present when [Ivo used Classic](reviews/realism/switch-battle/pack-ivo.png) and [Mara used Realism](reviews/realism/switch-battle/pack-mara.png), then when [Ivo used Realism](reviews/realism/switch-battle/pack-after-ivo.png) and [Mara used Classic](reviews/realism/switch-battle/pack-after-mara.png). Ivo retained 86 HP and Mara retained 100. Both kept 14 rounds loaded and 270 in reserve. Each view kept its own objective distance. These captures are a continuity check. Use the timed trials for FPS.

## M1 performance investigation

### Final native results

The table uses one active renderer in production Chromium. In the three multiplayer rows all four clients were connected and playing. The gap in milliseconds is the reduction in mean frame time needed to reach the lower bound of each target. The street and initial surge reached their target on average. Their 1% lows were lower. The 24 exploration cameras across all eight chapters ranged from 38.65 to 60.00 FPS.

| Scenario                   | Goal FPS |   FPS | 1% low | p95 ms | p99 ms | CPU ms | Gap FPS | Gap ms |
| -------------------------- | -------: | ----: | -----: | -----: | -----: | -----: | ------: | -----: |
| Arrival in 5B              |       60 | 51.08 |  46.51 |   20.8 |   21.3 |   1.65 |    8.92 |   2.91 |
| Street walk                |       60 | 60.03 |  50.76 |   18.7 |   19.6 |   1.98 |       0 |      0 |
| Chapter 4 interior         |       60 | 38.65 |  29.59 |   32.5 |   33.8 |   3.49 |   21.35 |   9.21 |
| Four-player squad          |       60 | 38.12 |  31.61 |   29.6 |   30.8 |   4.23 |   21.88 |   9.57 |
| Four-player skirmish, 15 s |       60 | 36.33 |  29.59 |   30.9 |   32.8 |   4.95 |   23.67 |  10.86 |
| Four-player Bell boss      |       55 | 38.05 |  28.12 |   30.6 |   32.7 |   3.79 |   16.95 |   8.10 |
| 96-infected surge          |       45 | 49.52 |  42.28 |   22.6 |   23.5 |   3.42 |       0 |      0 |
| First contact              |       45 | 37.41 |  27.78 |   33.6 |   35.5 |   4.20 |    7.59 |   4.51 |
| 96 infected held close     |       45 | 36.08 |  27.88 |   31.9 |   33.2 |   4.53 |    8.92 |   5.50 |

Relative to the earlier SSR-off native control, skirmish frame time at p99 fell from 67.3 to 32.8 ms and mean CPU time from 8.49 to 4.95 ms. The 96-enemy close-up rose from 34.12 to 36.08 FPS. The Chapter 4 interior rose from 37.96 to 38.65 FPS. The fixed baseline still needs about 9–11 ms per frame in the most demanding ordinary scenes.

The fixed native series accepted 42 launches with 120 sampling windows and 22,975 independently checked frame intervals. All 54 Realism camera checks in the suite passed, including the sample counts of both the world and foreground, SSR plan, shadows, AO, fog and post-processing. The 86 machine-wide GPU readings inside those windows ranged from 92% to 100% with nominal thermal state.

With all four clients rendering at native resolution on this one M1, a simultaneous measurement gave **33.25, 7.62, 33.22 and 8.85 FPS** in Classic, Realism, Classic and Realism seat order. In the separate 120-frame stress windows the measured Realism client achieved 7.87 FPS in the opening fight and 8.06 FPS at the boss. One stress run in room 2W7F failed the enemy-count gate. It remains in the local rejected folder. The same-build retry passed without a threshold change. These results describe contention on one GPU and do not predict four separate computers.

### Original, integrated and final releases

The first row below preserves the historical M1 numbers provided with the task. I also ran the original production client and matching server from the backup using the current benchmark driver. That replay gives a fresh three-trial control. The integrated 810p control at `f9b4840` includes the new maps and predates the subsequent rendering work. The native trials began later. At 1080p, `native-start` is the first integrated control with the original reflections and `native-sharp` is the first SSR-off control. A dash means no comparable run.

| Realism configuration       | Arrival | Street | 96 surge | Contact | Crowd | Chapter 4 indoors | 96 close |
| --------------------------- | ------: | -----: | -------: | ------: | ----: | ----------------: | -------: |
| 810p historical reference   |   45.58 |  56.13 |    44.88 |   31.81 | 37.69 |                 — |        — |
| 810p original replay, High  |   47.52 |  59.23 |    47.63 |   34.14 | 37.06 |             37.63 |    35.53 |
| 810p integrated, High       |   44.67 |  56.26 |    45.47 |   34.54 | 36.62 |             35.30 |    37.07 |
| 810p final, High            |   60.04 |  60.01 |    60.03 |   57.59 | 52.58 |             54.73 |    53.14 |
| 1080p original replay, High |   31.51 |  40.06 |    31.35 |   25.95 | 28.86 |             26.06 |    24.25 |
| 1080p integrated, High      |   47.98 |  57.48 |    46.26 |   35.27 | 37.99 |             36.41 |    33.95 |
| 1080p integrated, Off       |   50.09 |  57.95 |    47.09 |   34.62 | 36.55 |             37.96 |    34.12 |
| 1080p final, High           |   50.16 |  60.01 |    48.89 |   37.29 | 41.44 |             38.05 |    35.66 |
| 1080p final, Off            |   51.08 |  60.03 |    49.52 |   37.41 | 40.98 |             38.65 |    36.08 |

Values are FPS. The same Chapter 5B route, inputs and wave size can leave different numbers of survivors and falling bodies in the camera at a given sample. The close test keeps the pressure near 96 active infected. At 1080p the original and final map tests share a starting location and two camera poses on seven maps. The original Chapter 1 route no longer corresponds to the rebuilt chapter. The [all-map comparison](realism-measurements.md#all-campaigns) therefore leaves its original cells empty. These comparisons measure the whole release, including changes to content, browser work and rendering.

Classic averaged close to the refresh ceiling in both releases. The 21 matching map camera medians at 1080p ranged from 59.98 to 60.05 FPS originally and 59.97 to 60.03 in the final version. The 96-close median changed from 60.00 to 60.01 FPS and its 1% low from 52.20 to 52.12. In the final four-player Bell test Classic averaged 59.78 FPS with a 30.21 FPS 1% low. The frame cap can conceal differences in cost below the display budget.

### Adaptive resolution and 810p

The 60 FPS adaptive controller kept foreground rendering at 1920 × 1080 and the DOM HUD at browser resolution. The table uses the actual range of world sizes observed over three runs. Fixed 810p here means a 1440 × 810 display with High SSR. These comparisons change more than one setting. Use the separate reflection samples above to isolate SSR.

| Scene              | Native Off | Adaptive Off | Adaptive world           | Fixed 810p High |
| ------------------ | ---------: | -----------: | ------------------------ | --------------: |
| Chapter 1 indoors  |      44.21 |        58.69 | 1280 × 720 to 1493 × 840 |           59.97 |
| Chapter 4 indoors  |      38.65 |        55.22 | 1280 × 720               |           54.73 |
| Squad              |      38.12 |        51.41 | 1280 × 720               |           53.44 |
| 15-second skirmish |      36.33 |        49.11 | 1280 × 720               |           50.92 |
| Bell               |      38.05 |        52.36 | 1280 × 720               |           55.15 |
| 96 close           |      36.08 |        46.47 | 1280 × 720 to 1387 × 780 |           53.14 |

The adaptive 1% low in the skirmish was 37.37 FPS. In the 96-close test it was 35.66. Adaptive mode reached the lower bound of its resolution range in both. None of its results count toward the fixed 1080p target.

### Three-minute combat checks

Each row combines three independent launches of the same production release. Each reported number is the median of the three per-launch values, except for the longest interval and the total number over 50 ms. The [individual runs](realism-measurements.md#whole-session-frame-distributions) give the first and last minute, snapshot counts and memory ranges.

| Fixed native scene                    |   FPS | 1% low | p50 ms | p95 ms | p99 ms | CPU ms | Longest ms |  Over 50 ms |
| ------------------------------------- | ----: | -----: | -----: | -----: | -----: | -----: | ---------: | ----------: |
| Four players, replenished group of 20 | 36.07 |  26.41 |   27.6 |   31.2 |   33.2 |   4.63 |      185.4 | 7 of 19,471 |
| 96 infected at close range            | 36.00 |  28.91 |   27.8 |   31.7 |   33.1 |   4.37 |       67.5 | 1 of 19,311 |

The skirmish ran continuously with four clients firing and reloading. The driver replenished reserves and opponents. The first and last minute measured 36.61 and 35.62 FPS. During the third fight (`final-steady-endurance-3`), the seventh window contained both a 134 ms interval and a 185.4 ms interval. The shorter one included 35.7 ms of update work. The trace does not establish the cause of the entire pause. The close-range test reformed the wave between fifteen 12-second legs. Its timings exclude setup. Both tests exclude the initial arrival.

In each squad run the estimated GPU allocation stayed level at 431, 433 or 435 MiB. Sampled heap use was 65–113 MiB and backing storage 248–256 MiB. In close combat estimated graphics usage spanned 422–444 MiB. No forced collections ran in the timed windows. All 216 in-window host readings showed 99–100% GPU activity and a nominal thermal state. This is a short stability test. It does not rule out leaks or throttling over a full evening of play.

### Reading the measurements

The primary comparison is the production browser game at **1920 × 1080, Sharp, 4× MSAA, fixed resolution, SSR Off**. Realism keeps the original authored geometry, material detail, draw distances, lights, shadows, fog, ambient occlusion and bloom. High SSR and the 1440 × 810 history have separate results. A native target counts only if every measured world frame has that size. World pixels in adaptive trials can differ from the display and foreground.

The [trial inventory](realism-measurements.md#trial-inventory) covers 22 series and 438 accepted launches. Eleven series use the final client across 216 launches, 687 sampling windows and 153,127 checked intervals. All final measurements use the release hash above. Recomputing the eleven final series and the four pre-rebase comparisons from 288 isolated launch records reproduced their JSON summaries, CSV tables and ordered frame statistics byte for byte. The two earliest 810p controls retained summary distributions only.

Runs used Chromium WebGL2 through ANGLE Metal on the 16 GB Apple M1. Unless labelled otherwise, each figure is the median of three independent browser runs after warm-up. Each trial's FPS is frames divided by wall time. Interval p50, p95 and p99 are in milliseconds. The 1% low is the reciprocal of the mean duration of the slowest 1% of frames. CPU measures PlayCanvas update and render submission. Heap, backing stores and estimated graphics allocations can overlap on unified memory. They are not additive.

Four-player measurements use four independent Chromium clients connected to one authoritative room. The single-renderer experiment keeps the other three clients participating with drawing suspended during sampling. Shared-GPU stress and simultaneous four-view captures are distinct cases. A single M1 cannot stand in for four physical machines. Debug controls set up reproducible encounters. The separate campaign runs exercise normal progression.

ANGLE's elapsed-time queries sometimes exceeded the wall time of a whole synchronised render. The archive retains the raw counters. For GPU cost comparisons the browser alternates two versions of the same frozen frame, drains the queue before each block, submits nine draws of the frame, then reads a pixel to wait for completion. Six paired blocks in both orders give a wall-time estimate including submission and synchronisation. These deltas are diagnostic bounds. They can overlap and should not be added. macOS utilisation samples are machine-wide.

### Findings and changes before the final baseline

- **First encounters.** The Chapter 6B mirror pan was blocking on programme finalisation. Compiling a shader alone left the single-sample layout cold. Preparing both sample layouts on a small target with the chapter's actual materials changed median worst-frame time at the same cold turn from 2,016 ms to 554 ms and finally 24.1 ms. The 1% low went from 0.89 to 3.42 and then 35.40 FPS. This is a first-use improvement.
- **Multiplayer CPU.** Concurrent audio paths kept processing after their sources ended. Retire the route after the last source plus a flight and decay margin. Keep positional delay, mixing, synth voices and the safety worklets. In the untraced, replenished 20-opponent fight the audio-only build moved from 31.99 to 35.37 FPS, 1% low from 11.19 to 25.63, p95 from 41.4 to 32.2 ms and p99 from 67.3 to 35.1 ms. Active light counts and skipping empty cells brought it to 36.31 FPS and a 27.77 FPS 1% low.
- **Knockdowns.** A 69.1 ms boss frame included 33.9 ms of world work. A grazing-angle streaming bound requested unnecessary floor pages as the camera fell. Bound visibility by the actual sheet and preserve the original mip threshold and centred lighting samples. In the controlled 5B sequence this removed 15 uploads totalling 12,195,312 bytes. Peak ground allocation fell by 26.66 MiB. At native resolution 100 of 206 camera frames matched the earlier control byte for byte. Across 427,161,600 pixels only 539 changed by more than one channel level, with a maximum change of three. Full-size views of the pumps and Maple Tunnel retained distant signage, fencing and pavement detail.
- **Steady GPU cost.** In the earlier fixed-4× Chapter 4 interior, the same draw and triangle counts took about 18.85 ms at 810p and 27.46 ms at 1080p. Removing SSR saved only about 0.23 ms in a controlled interior. A held-frame experiment with 2× instead of 4× saved 2.75 ms there and 3.81 ms at close contact. Disabling MSAA saved 5.96 and 7.99 ms respectively. These diagnostic settings change edge quality. The baseline keeps four samples on both cameras.
- **Renderer efficiency.** Early depth rejection for opaque scenery, walls, paving, crowds, teammates and hands uses the same transforms and poses as the colour draw. Specialised programs cover verified material sets. Unknown or mixed finishes retain the full path. The renderer resolves colour and depth together, keeps a single-sample composite, skips lighting work only outside its contribution and prewarms chapter-specific layouts. Experiments that altered imagery or produced invalid WebGL calls were rejected.

### What limits native frame rate

The table gives the **time saved per frame in isolated probes**, in milliseconds. A larger saving identifies a more expensive operation in that scene. Each value is the median of six differences from the mean of the two complete frames bracketing each block. None of these exclusions is enabled in the fixed baseline. They cannot be combined into an FPS projection.

| Diagnostic change               | Chapter 4 interior | 96 infected close | Four-player skirmish |
| ------------------------------- | -----------------: | ----------------: | -------------------: |
| Use two samples instead of four |               2.75 |              3.81 |                 3.05 |
| Disable MSAA                    |               5.96 |              7.99 |                 7.20 |
| Omit the local light grid       |                  — |              5.13 |                 3.01 |
| Omit flashlight shading         |                  — |              2.48 |                 3.01 |
| Omit transient heat sources     |                  — |              1.22 |                 1.13 |
| Omit the direct sun term        |                  — |              2.24 |                 2.14 |
| Hold the shadow maps fixed      |               2.27 |                 — |                    — |
| Omit foreground rendering       |               3.34 |                 — |                    — |
| Disable ambient occlusion       |               0.45 |                 — |                    — |
| Disable volumetric lighting     |               0.85 |                 — |                    — |
| Disable bloom                   |               0.31 |                 — |                    — |

The probes used the earlier production builds recorded under `drain-4indoor`, `seal-close96`, `seal-skirmish`, `copper-4indoor`, `copper-close96`, `copper-skirmish` and `lens-4indoor`. The Chapter 4 SSR experiment `isolated-ray-4indoor` measured 28.35 ms with SSR and 28.12 ms without it across the blocks. Comparing within the six blocks instead gives a 0.43 ms median saving. Both results are small relative to the gap to 16.67 ms. Changing to two samples changed 536,836 pixels indoors and 562,131 in the close-up. Omitting the light grid changed 360,369 pixels in the close-up. Those changes would compromise the requested quality.

The evidence points to the cost of processing and resolving visible fragments at 4× MSAA, including local lighting on the infected. It does not establish a hard limit on the M1. There is also a separate CPU cost from coordinating, mixing audio and sending updates for four clients on one host. The next round should test reductions in redundant shading at unchanged visual quality against the same frozen images and live rooms. The shadow caster experiment remains outside the shipped renderer. It reduced submitted geometry on held views, but its live timing and full visibility coverage are unverified.

## Recommended settings

- **M1, fixed Realism.** For a balance of detail and frame rate, start at 1440 × 810 with 16× Sharp filtering, 4× MSAA and High lighting, shadows and effects. High SSR retains the original reflections. On this configuration the squad reached 53.44 FPS, the Bell fight 55.15 and the 15-second skirmish 50.92. The historical arrival, street and surge averaged about 60. Use Classic for the closest measured match to 60 FPS in demanding fights.
- **M1, 1080p display.** To retain native UI and first-person rendering while trading world sharpness for frame rate, enable adaptive resolution with target 60 and disable SSR. To keep every world frame native, disable adaptive resolution, select 100% scale, 16× Sharp filtering, Smooth edges (4× MSAA) and SSR Off. Expect the fixed scores above. Check the effective world and display dimensions in the live panel, particularly on high-density displays.
- **Faster hardware.** Start with fixed native High, Sharp, 4× MSAA and High SSR. Try Ultra with the statistics panel open if there is frame-time headroom. This is a suggested starting point. Only the M1 was timed in this review.

## Remaining work

1. Revisit the native 9–11 ms gap in a separate optimisation session. Profile the cost of visible lighting and multisample resolves with complete images. Retest the 185.4 ms multiplayer pause with correlated CPU, audio and compositor traces. Use separate hosts to isolate local contention and repeat the fixed trials before considering changes to defaults.
2. Run a longer thermal and resource test with repeated cold chapter loads and mode changes. Cold switches can leave a player exposed for seconds. Test concurrent joins on separate devices and a remote server with network latency and packet loss.
3. Verify visible Safari scheduling and input. Play both complete campaigns with the normal director and damage enabled. The targeted tests cover all maps and transitions, the full guided Chapter 1 route and individual encounter contracts. They cannot prove every interaction sequence or unrestricted multiplayer campaign.
4. Review the 326 inherited map warnings with the map author. Keep the current controls and the [synchronisation guide](realism-sync.md) for the next upstream update. No branch has been published, merged into upstream or deployed.
