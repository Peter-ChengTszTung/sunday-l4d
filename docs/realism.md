# Project Realism developer guide

Start with the [integration report](realism-integration.md) and [M1 results](realism-measurements.md) for the current build. The [shared graphics workflow](realism-sync.md) covers new content, visibility, regression testing and benchmark reproduction. The older production review below records the earlier implementation.

## Playing together

Use Node 26 or later. In a fresh checkout, install dependencies with `npm ci`. Start `npm run dev` and open <http://localhost:3000> in a desktop WebGL2 browser. For a local production run, use `npm run build` followed by `npm start`. Each server serves both the client and the room socket. Only one server needs to run.

The lobby and pause panel offer **Graphics mode** (Classic or Realism) independently of **Graphics quality**. New profiles start with Classic and a Sharp pixel density limit. Select Low, Medium, High or Ultra for a preset, or adjust individual settings to create a Custom profile. Each mode remembers its own settings. The separate density limits are Fastest at 0.75, Fast at 1, Balanced at 1.25 and Sharp at 2. The display's actual pixel ratio still limits rendering. Existing custom caps, anti-aliasing and performance panel preferences are preserved.

Open **Graphics** in the lobby or pause menu. Both quality and graphics mode apply immediately. The browser displays a transition while it rebuilds the scene. The same player stays in the room and the server keeps running, including enemies, timers and damage. If a scene cannot load, the client attempts to restore the previous view and shows a failure message. See [live presentation changes](realism-sync.md#live-presentation-changes).

In Realism, select **High**, then turn **Screen-Space Reflections (SSR)** off for the native performance profile. This produces a **Custom** profile. Check the physical rendering size in the panel. **Adaptive resolution** changes the world pixel budget only when enabled. The detailed settings and [M1 benchmark procedure](realism-sync.md) distinguish native, scaled and adaptive runs.

To compare views locally, use two separate browser profiles. Create a private room in one and open the invitation in the other. Profiles isolate saved choices. Tabs sharing the same origin share durable settings, but changing one tab does not change another running renderer. The game falls back to tab history when the browser denies or exhausts storage, and reports a failure if neither store works.

## What ships

- `client/src/gfxsettings.ts` reads `chibi.presentation`, `chibi.scale` and `chibi.realism.scale`. The stored value for Realism is still `realistic`. The panel in `gfxui.ts` uses separate mode and quality controls. `preferences.ts` and `lobby.ts` carry settings and the current lobby draft through a change of presentation.
- `client/src/presentation.ts` imports the selected graph on demand and activates it on the shared device. `classic/entry.ts` selects Classic shaders, CSS, actors, motion, effects, worlds, sound and visibility tables. `realism/entry.ts` starts Realism. Its mesh preparation worker is requested only by that presentation.
- `main.ts` owns the common input loop, player state, hit tests, interactions and message handling. `view-events.ts` passes game events to the local presenter. Every client uses the same chapter registry, collision, enemy IDs, pickups, quests and progression. Quality is never a matchmaking, room or simulation field.
- `shared/protocol.ts` and `server/combat.ts` extend two existing server events with optional contact details. The accepted shot and shove supply the same target IDs to different presenters. Older clients can ignore the tail and newer clients accept the shorter tuples. Movement, damage, gameplay timing and authority stay on their original sides of the connection.
- Realistic keeps the game’s low eye height, action durations, existing hit volumes and whimsical encounters. Character motion, fitted equipment, recoil, camera response, debris, lighting and sound are local presentation. Realistic has independent controls for camera movement, bright flashes, volume groups, caption and HUD size and contrast.

## Reproducing the assets

The game generates geometry, paint, texture channels, lighting data, lettering, poses, particles and sound from source. It needs no external model, texture, font pack, recorded sample, image service or hosted asset library. The browser and operating system supply ordinary text rendering. The review uses captured game output, which never becomes a runtime asset.

| Family                      | Entry points under `client/src`                                                                                                                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| People and infected         | `realism/profile.ts`, `features.ts`, `portrait.ts`, `groom.ts`, `skeleton.ts`, `wardrobe.ts`, `infection.ts` and `chibi.ts`                              |
| Motion and hands            | `realism/movement.ts`, `stride.ts`, `footing.ts`, `care.ts`, `jostle.ts`, `ends.ts`, `carriage.ts`, `hands.ts`, `grasp.ts` and `viewmodel.ts`            |
| Objects and surroundings    | `world.ts`, `arch.ts`, `ground.ts`, `realism/forge.ts`, `stock.ts`, `motor.ts`, `vehicles.ts`, `venues.ts`, `silva.ts`, `herbarium.ts` and `workshop.ts` |
| Materials and atmosphere    | `gfx.ts`, `surfaces.ts`, `realism/grain.ts`, `finishes.ts`, `lighting.ts`, `shadows.ts`, `lens.ts`, `sky.ts`, `reflection.ts` and `lookingglass.ts`      |
| Action and surface feedback | `fx.ts`, `realism/contact.ts`, `strike.ts`, `impacts.ts`, `tracks.ts`, `stains.ts`, `loose-paper.ts`, `distress.ts` and `collapse.ts`                    |
| Synthesised sound           | `audio.ts` and `sound/`, especially `bank.ts`, `tract.ts`, `foley.ts`, `acoustics.ts`, `atmosphere.ts`, `score.ts` and `mixer.ts`                        |
| Interface                   | `realistic.css`, `hud.ts`, `realism/ui/` and the English-keyed `locales/zh-hant/` dictionaries                                                           |

In each row, names following a subdirectory share that directory until the next path at the root. See [art direction](realism-art.md), [technical research](realism-research.md) and the [development log](realism-log.md) for implementation studies and rejected variants.

### Generated tables

The normal build uses checked-in TypeScript tables. Generate them again after changing their sources. No Blender export is required to play.

```sh
npm run bake:icons
npm run check:icons
npm run bake:stock
npm run check:stock
npm run bake:cull -- --both
npm run check:cull
npm run check:cull -- --classic
npm run test:graphics-modes
npm run build
```

`bake:icons` rebuilds inventory silhouettes. `bake:stock` records near and far mesh bounds for deferred construction. `bake:cull -- --both` builds both sets of visibility tables. Supply an index to rebuild only the affected map.

## Reproducing the review

Run from the project root. The browser drivers expect the local development server, including debug commands and the Testing Room, on port 3000 or the specified `PORT`. Use a separate terminal for `npm run dev`. Build `dist` before running the suite. Release tests serve that directory on ephemeral loopback ports and forward room traffic to the same server. The reference build extracts only client and shared source plus build configuration from the local `c2d169c` Git object. Both versions use the same installed dependencies.

The M1 integration review used Node 26.7.0, TypeScript 7.0.2, PlayCanvas 2.24.2, Vite 8.3.8 and ws 8.23.0. The installed package versions matched the committed lockfile. The historical M3 Pro measurements below used Node 26.13.1, PlayCanvas 2.24.4, Vite 8.4.2 and ws 8.23.2. That earlier review also tested the committed dependencies in a separate clean installation.

The complete review on macOS uses a local Chromium build with a working GPU, Firefox, Swift and WebKit, Blender, FFmpeg and FFprobe, Git, tar, zip and unzip. The browser drivers accept `CHROME_BIN` or `CHROMIUM_BIN` and `FIREFOX_BIN`. Blender is used in a separate graphics check that renders a temporary export of generated geometry. The application and the offline review run without Blender. The browser tests create disposable profiles. Keep unrelated GPU-heavy work stopped while timing or recording.

```sh
npm run build
npm run review:collect -- check
npm run review:collect -- visibility
npm run review:collect -- maps
npm run review:collect -- cast
npm run review:collect -- interface
npm run review:collect -- settings
npm run review:collect -- compatibility
npm run review:collect -- team
npm run review:collect -- passage
npm run review:collect -- platforms
npm run review:collect -- graphics
npm run review:collect -- masters
npm run review:collect -- films
npm run review:collect -- performance
npm run review:book -- --zip
```

Each group is sequential and can rerun named cases, for example `npm run review:collect -- performance sharp1080 real1080`. The command list lives in `scripts/review/plan.ts`. Logs and return codes land in `docs/reviews/realism/runs`. The `maps` group runs `npm run review:levels` against the original Git object and keeps an existing `before` series. To refresh the independent baseline, run `npm run review:collect -- maps before` before collecting the other views. The verification suite reruns the room, scenario, subsystem, formatting and import checks. Run `npm run review:book -- --preview --check` to inspect an interim gallery after collecting the required images and films.

The packaged review opens directly from `docs/reviews/realism/index.html` or from `index.html` inside the extracted `docs/reviews/Project-Realism.zip`. Keep the folders together. The ZIP contains a curated set of review media, metadata, reports and notes. The playable source and generators remain in Git. A source-only ZIP can run the game and regenerate its assets. Checkpoint comparisons require the original Git object and therefore a Git checkout. Raw scratch views and development experiments stay out of the ZIP.

### Reading the evidence

- **Campaign** compares the original Git build, Sharp and Realistic at the same pose, field of view, resolution and objective. The draggable divider works on registered images. The original and Sharp images are also compared pixel by pixel.
- **Survivors, Infected, Equipment and Objects** contain in-engine studio studies. **Interface** includes both languages and controlled stress cases. Some layout tests deliberately supply a crowded roster and inventory.
- **Films** offers simultaneous paired video and individual players with separate stereo audio. The paired MP4 defaults to Realistic audio. Choose a single player in the viewer to hear their perspective. In a media player with audio track selection, the paired MP4’s second track plays Sharp. **Stills** includes image pairs, the checkpoint compatibility test and the Last Stop route. Co-op players have independent cameras. A nearby teammate can fill a Classic view.
- **Audio** replays recorded output from the running game. Click a named cue or scrub its two-channel waveform. Switch presentations during the first track to keep the corresponding cue. The other tracks isolate the enhanced mixer. Quiet and muted sections are intentional. Headphones help with the stereo checks.
- **Report** links the raw data and command output. Follow the section links to jump directly to performance, validation, audio or grouped logs. Asset and camera generation are reproducible. Runtime events, audio scheduling, GPU timing and browser rasterisation can vary between runs.

## Historical measurements before the upstream rebase

This section and the following results describe the earlier M3 Pro build. The old UI called the Classic high-quality choice Sharp and the other renderer Realistic. See [the integration report](realism-integration.md) for the M1 trials and the current chapter versions.

The recorded desktop suite passed all 129 commands across 14 groups. The count includes 51 core regression commands plus browser sessions, visibility, image sweeps, performance trials, recording and verification. The core pass includes the room smoke test, boss contracts, campaign checks, 153 Testing Room scenarios, 877 model entries, translations and draw ordering. The sound generator test covered 578 repeatable PCM takes and 2,749 acoustic fixtures. The standalone `glslangValidator` is absent on this machine. Live WebGL2 clients checked shader link status in Chromium, Firefox and WebKit. Full command lines, durations and console output are under **Report → Run logs**.

The main runs used a single Apple M3 Pro desktop setup with 18 GB of unified memory. Chromium 151 used WebGL2 through ANGLE Metal. The display ran at about 60 Hz. The camera sweeps come from the development viewers. The multiplayer, video, compatibility and performance tests use the production client. The rooms run on the local server. This distinction matters for loading times and frame comparisons.

Firefox 162 and the macOS WebKit view also ran both production clients. Each walked more than a metre, encountered an infected, received a shot event and kept audio running. Each engine linked 23 programs and started zero workers on Sharp, then linked 46 programs and started two workers on Realistic. The report links their raw WebGL images. These short launch checks use a fresh Firefox profile with a browser input action on Play, and a separate nonpersistent WKWebView with a scripted click. They cover different engines on the same Mac. The on-screen FPS counter in these startup images has yet to complete its first averaging period.

Firefox warns about the engine’s use of `WEBGL_debug_renderer_info`, possible nearest filtering of shadow comparisons and lazy texture initialisation. The browser driver explicitly discards its scratch WebGL capability probe before measuring the game. That produces a separate context-loss message in stderr. The final checks verified that the game retained its own context, and the harness terminated each temporary browser after collecting its data.

### Classic fidelity

The reference is the pre-overhaul sweep from `c2d169c`. Each entry records chapter, step, XYZ, pitch, yaw, field of view, pixel dimensions and PNG hash. The final sweep covered 206 camera positions per presentation at 1440 × 810. Every immediate repeat was identical, and every Realistic frame differed from the checkpoint. The view counts for the eight maps in order were 28, 27, 26, 24, 25, 26, 23 and 27.

With normal streaming, 194 Sharp PNGs matched byte for byte. Across all 240,278,400 pixels, 24,162 changed (0.0101%). Of those, 2,277 differed by more than one channel level. The highest individual difference was 16/255 on the dock floor in `ch3-3`. A new render of `ch3-3` directly from the original checkpoint reproduced the Sharp PNG, including that pixel. The biggest per-frame RGB root mean square difference was 0.109 out of 255.

The original `ground.ts` spreads background painting over several frames using a 1.5 ms budget. The same drawing operations can reach the browser's canvas in different batches. The follow-up `--paint-clock` control uses the document animation timeline for `performance.now()` inside the two paused level viewers. This keeps the clock constant during a frame. It leaves the renderer, the original captures, live trials and benchmarks unchanged. The control reproduced 205 of 206 images byte for byte. The remaining difference at `ch1-2` affected 1,343 pixels by one code value each. Those two controlled images and both manifests are in the review. The control substantially reduces variation but cannot attribute every changed pixel to a single cause.

Every one of the 49 Classic field guide images matched its checkpoint hash. The comparison driver supplies missing labels and pose lists for later enemies to the temporary copy of the old guide. It uses the original models and rendering code.

### Generation and sound

- The inventory records 877 entries, including shared models and generated variations. The studio check repeats 132 views, including eight full-length figures, eight portraits, six walker variants, 24 enemy types, 19 equipment models, 19 first-person views and 48 environment studies.
- The two visibility passes sampled 1,200 viewpoints each across eight chapters. Of 41,908,035 Classic and 87,732,461 Realistic rays towards excluded geometry, none reached a visible surface. These are sampled tests. Unsampled positions or transient occluders can still show artifacts.
- Eight stereo recordings from the runtime mixer covered 14,707,200 sample frames. There were no missing frames, clipped samples or reported mixer trips. The matched sequence measured −27.8 LUFS and −3.7 dBTP in Sharp, and −25.4 LUFS and −5.6 dBTP in Realistic. These are objective signal checks. Voices, ambience, distance and gameplay balance still warrant listening on different speakers and headphones.

### Performance in a populated room

Each run uses one Chromium client with a fresh profile and a 16:9 drawing buffer. The driver starts on Coast Road, advances to the weighbridge, walks, requests 96 infected from the server and fires into the approaching crowd. It keeps the player alive and suppresses extra director waves. The camera still moves, enemies can react or die and the server sends real snapshots. The combat sample uses 165 frames and the close crowd sample uses 151. Individual kill counts, horde composition and frame times vary. These are short local trials.

| Build                            | Output | Street FPS | Surge FPS | Combat FPS | Combat p95 interval | Close crowd FPS |
| -------------------------------- | ------ | ---------: | --------: | ---------: | ------------------: | --------------: |
| `c2d169c`                        | 1080p  |      59.99 |     59.99 |      59.96 |             18.2 ms |           59.99 |
| Sharp                            | 1080p  |      60.01 |     60.00 |      59.96 |             17.9 ms |           60.00 |
| Realistic                        | 1080p  |      59.96 |     60.02 |      60.02 |             18.4 ms |           59.21 |
| `c2d169c`                        | 1440p  |      60.02 |     60.01 |      59.98 |             17.7 ms |           60.00 |
| Sharp                            | 1440p  |      59.98 |     60.05 |      59.99 |             18.1 ms |           59.95 |
| Realistic                        | 1440p  |      60.01 |     59.80 |      43.49 |             28.4 ms |           43.37 |
| Realistic, Smooth edges off      | 1440p  |      60.01 |     60.01 |      58.93 |             19.9 ms |           59.44 |
| Realistic, Smooth edges on again | 1440p  |      60.01 |     59.61 |      46.46 |             28.3 ms |           47.95 |

At 1080p, all three presentations reached 96 infected during combat. Mean draw calls were 156 for the checkpoint, 153 for Sharp and 416 for Realistic. Chromium ran the scene at four samples per pixel on this device, dropping to one for the Smooth edges off trial. The measurements use elapsed frame intervals. GPU pass counters may include overlapping intervals.

On this machine, turning off **Smooth edges** was the most effective tested way to recover performance at 1440p while keeping Realistic. This older build applied the option on reload. The current renderer changes AA live. The repeat trial indicates the size of the effect, though variations in enemy motion and kills also change the workload. On a separate 1080p run, both presentations averaged 60.03 FPS going about 33 m towards the tolls, followed by zooming, turning and running back. Sharp averaged 60.09 FPS on the return and Realistic 59.75 FPS, with a single 60.4 ms frame in Realistic.

| 1080p build |  To menu | Play to first frame | Startup transfer | End JS heap |  Textures | Vertex and index buffers |
| ----------- | -------: | ------------------: | ---------------: | ----------: | --------: | -----------------------: |
| `c2d169c`   | 1,190 ms |              232 ms |      1,360,418 B |   163.8 MiB | 216.0 MiB |                 50.3 MiB |
| Sharp       | 1,169 ms |              113 ms |      1,377,272 B |   161.2 MiB | 216.0 MiB |                 50.0 MiB |
| Realistic   | 1,640 ms |               21 ms |      2,287,316 B |   308.2 MiB | 357.5 MiB |                 79.6 MiB |

Transfer is the sum of same-origin resource transfer sizes on loopback. Menu timing includes initialisation and world preparation. The game can continue preparing resources after the first frame. Heap estimates depend on when garbage collection runs. Texture and buffer estimates come from PlayCanvas and exclude other process memory. Sharp transferred 16,854 bytes more than the checkpoint. The network trace and dependency graph both showed that the enhanced entry, worker and enhanced-only assets stayed out of the Classic load.

### Repeated visits

To check retention during movement, a driver enters Coast Road, briefly spawns two walkers, resets the objective to clear the lane, and walks about 33 m to the tolls and back five times in one connection. It inventories live buffers attached to the infected renderers and counts everything else separately. The test bounds the number of infected models and buffers per look. It also checks for a single running audio context and unchanged player, output bus and graphics device identities. The same checks on a host with five successive guest reconnects cover a different risk.

| Presentation | Textures on all five returns | Other vertex and index bytes on all returns | Infected bytes on first return | Infected bytes on last return |
| ------------ | ---------------------------: | ------------------------------------------: | -----------------------------: | ----------------------------: |
| Sharp        |                           80 |                                  50,353,992 |                      2,462,680 |                     2,912,016 |
| Realistic    |                           99 |                                  60,499,480 |                     27,312,396 |                    31,852,230 |

Both clients acquired two additional infected looks over the five trips. The growth above belongs to still-referenced mesh and instance buffers. Their total depends on which enemies the server introduces. These samples exclude native driver overhead, JS heap and browser caches. The review shows the five images and inventories for each client.

#### Longer check using the committed lockfile

In the extracted source directory, build with `npm ci` and `npm run build`, then use the running local development server for room traffic. The following additional runs use the production client from the extraction.

```sh
npm run review:collect -- check typecheck test test-scenarios check-presentation check-i18n check-controls check-bosses check-ch5 check-ch6 check-maps check-horde
npm run review:collect -- team squad-check
npm run review:realism -- stability-real --revisit=12 --release --width=1280
npm run review:realism -- stability-sharp --revisit=12 --release --width=1280 --classic
```

The locked build completed the four-client test and both twelve-trip checks. The two longer runs had 2,490 snapshots in Realistic and 2,469 in Sharp by their last returns. Each session retained four additional infected looks. The other live buffer bytes were unchanged across all 12 trips and matched the five-trip table above. Realistic held 43 programs and 99 textures. Sharp held 22 programs and 80 textures. These observations cover the measured trips, with one graphics device and one running audio context per client. Neither test tracks all browser or driver memory.

The review includes an optional `locked/` folder with results from this extraction. To reproduce it, copy the two `stability-*/shots.json` manifests and `trip-12.png` files, `squad-check/party.json` and `runs/check/{test,test-scenarios}.txt` from the extracted `docs/reviews/realism` tree into `locked/` under the main review, preserving the relative paths. Rebuild the review after copying.

### Multiplayer checks

The original and current chapter builders produced identical simulation data. The comparison checked all eight campaign levels and the Testing Room, totalling 1,414,368 cells over all storeys, 4,061 props and 180 steps. It compares the constructed chapter definitions, the adjacency graph and collision arrays, and each chapter’s next index. It also checks byte equality of the original level methods, geometry utilities, constants, boss and quest definitions, specials and wayfinding source. Runtime interactions require separate tests.

In the full-room run a Fast player hosted. Eight independent browser profiles joined one private room, including English and Traditional Chinese clients. Every client saw seven remote survivors. All eight agreed on the result of the revive at 30 health. Each client reported one game WebGL context, one audio context and one live socket. With an 896 × 504 viewport and device pixel ratio of 1.5, the internal resolutions matched the following table.

| Quality   | Clients | Drawing buffer | Teammates   |
| --------- | ------: | -------------: | ----------- |
| Fastest   |       1 |      672 × 378 | Chibi       |
| Fast      |       1 |      896 × 504 | Chibi       |
| Balanced  |       2 |     1120 × 630 | Chibi       |
| Sharp     |       2 |     1344 × 756 | Chibi       |
| Realistic |       2 |     1344 × 756 | Articulated |

A Sharp player and a Realistic player completed Last Stop without a step jump or a position reset. They moved approximately 2,940 m and 2,809 m, activated three checkpoints, collected the four fuses, defended three timed events, defeated the Midnight Snacker and boarded the shuttle. The last objective completed after 872 seconds of wall time. Both clients were playing in Visiting Hours after 890 seconds, still in the same room. The 13:57 on their victory screens measures simulated play. Both logs matched on the same 2,596 ordered events, including 1,985 shots and 551 infected deaths. The harness steers, aims and uses the interaction controls. Health is protected. The director runs for defences and stays quiet on the travel legs.

The four-client progression tests covered both campaign loops, waiting for the last teammate, advancing to the next map and returning to the first map of the correct campaign. These runs jump to selected steps. They do not establish an uninterrupted normal-difficulty playthrough of every map.

The four-client Testing Room exercises movement, combat, a down, revival, pickups, a paired switch and the splitting boss. Additional views show a rescue under pressure and a teammate moving up stairs and a ladder. The mixed fuel run uses four players to collect and hand off drums, fill the bus and activate both switches. The two camera films use one clock, recording the players' own output. A small number of video frames can repeat to match the nearest browser image at 30 fps. The recording log reports these holds separately for each side.

The production client built from the original checkpoint hosted a current Realistic guest. Both received the contact, shove and revive results. The guest then opened ordinary invitations, cancelled a pending change in each direction, explicitly left and manually rejoined. The host retained the same ID and room and kept receiving updates. Context recovery and the worker fallback were exercised independently.

One pre-existing issue affected real progression. The wheel’s single switch lacked a usable target in both views. The current client recognises it at the ride step, using the same range and server checks. Classic keeps the original appearance there. A second fix clears retained actors and overlays when a guest returns to the lobby.

### Checking the recordings

The six paired takes have 4,615 frames at 30 fps, about 2 min 34 s in total. Of the 9,230 individual camera slots, 12 held an earlier frame. Each take saves both stereo sources as well as the two tracks of the paired MP4. Across the twelve WAV captures a monitor checked 15,408,512 stereo sample frames. These include lead-in and tail around each clip. The delivered takes have no gaps, clipped samples or mixer trips. An earlier tunnel recording was rejected over a discontinuity of 128 frames.

The `films` group runs `npm run review:media` after capture. After replacing any individual film, use `npm run review:collect -- films decode reel` to refresh both the checks and the one-minute edit. This decodes all 18 MP4 files with FFmpeg. For every timestamp, the check compares the left and right halves of the pair with the corresponding original encodes at 80 × 45. The largest single-frame mean absolute brightness difference was 0.556 out of 255. The decoded signed 16-bit stereo samples from each track matched the individual recording. The stored `decoded.json` records the SHA-256 hashes of the videos and decoded stereo streams. This measures the consistency of the encodes. It cannot measure the perceptual realism of the sounds.

`npm run review:reel` uses the time of a gameplay cue to select each of seven excerpts from these six films. The edit lasts exactly 60 seconds at 30 fps, with Sharp on the left, Realistic on the right and two selectable stereo tracks. Each cut preserves the speed of play and uses a 25 ms fade in and 40 ms fade out for audio. The verifier decodes the edit, checks all 1,800 frames against the corresponding paired videos at 160 × 45 and compares both stereo streams at zero time offset outside the fades. In the delivered edit the lowest audio correlation was 0.960 and the highest mean absolute brightness difference in a frame was 0.537/255. All seven chapters and their source ranges are listed in `one-minute.json`.

### Viewing the results outside the game

For a quick look, play `docs/reviews/realism/one-minute.mp4` or open **Films** in the offline viewer. The chapters start with the radio at 0:00, a rescue at 0:12, a second rescue in Traditional Chinese at 0:23, the fuel handoff at 0:29, the switch at 0:35, the tunnel encounter at 0:40 and the weighbridge horde at 0:50.

Open the local review's `index.html`. **Campaign** starts on a split view of the laundromat. Drag the divider or choose one of the three source images. The PNG column in **Report** opens a 2880 × 810 pair from each map, checkpoint on the left and Realistic on the right. **Stills** also includes different players witnessing one event. The two views show how both players experience one event from different positions.

The archive contains the stereo takes, individual films, paired films, stereo reference mixes, comparison data, verification logs and generation notes. The source snapshot can be recreated from a committed tree with the following commands. The Git archive uses the versioned lockfile and excludes local dependencies, build output and the review captures.

```sh
mkdir -p docs/reviews
git archive --format=zip --prefix=chibi-outbreak/ --output=docs/reviews/Project-Realism-source.zip HEAD -- .nvmrc .oxfmtrc.json .gitignore client scripts server shared tsconfig.json vite.config.ts package.json package-lock.json README.md docs
unzip -tq docs/reviews/Project-Realism-source.zip
```

## Remaining limitations

- The game has a much more grounded appearance at its normal viewing distance. In close portraits, subjects still share a recognisable base anatomy. Hair, mouth movement, folds, fingertips and contacts with a teammate can look constructed. Poses are procedural. Occasional joint intersections and foot slip remain possible.
- The maps keep their grid, clear movement lanes and generous original collision envelopes. Wide roads, large interiors and flat-sided buildings can look sparse. Repeated facades and foliage are especially visible in daylight. The detailed visual silhouettes cannot exactly represent every original collision or hit volume.
- Reflections lose information at the edge of the screen. Moving shadows and small distant details have finite range. Changes in visibility or detail can pop into view. During crowded fights the foreground can fill with overlapping actors. Some Classic captions overlap the original HUD in short windows.
- The sounds are synthesised. Radio calls convey cadence and character through sound and present the words as text. The retained story, playful names, fantastical bosses and original action timing remain audible or visible even in Realistic.
- The tests use one local machine. They do not establish WAN behaviour, support for every desktop GPU or long-term memory stability over hours. A renderer change during a match requires a return to the lobby or an explicit departure. There is no automatic seat or inventory migration.
