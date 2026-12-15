# Graphics review and reproduction

For the game's two graphics modes, use [the shared graphics workflow](realism-sync.md). The Blender exercise below is a separate development example. Neither game mode needs its output.

## Environment assessment, 12 December 2026

The first end-to-end run preceded the game changes. The local `before` run preserved the original renderer at seven camera poses. Each later run used a fresh browser profile. The comparison reads the earlier poses and screenshots from disk and checks that the camera positions and angles match.

| Capability                | Evidence                                                                                                                                                                                                                                                                                                                                  |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Generate a model          | Blender 5.3.1 runs headlessly from `/opt/homebrew/bin/blender`. The [generator](../scripts/build-courier.py) builds Courier from rounded solids, joins the geometry and assigns rigid vertex weights.                                                                                                                                     |
| Create PBR materials      | Six original materials. Seeded enamel wear controls the colour, normal, roughness and metallic response. Three 256 × 256 textures include a packed roughness (green) and metallic (blue) map.                                                                                                                                             |
| Rig, animate and transfer | A four-joint skin drives a two-second wave. Blender writes a temporary GLB. The [studio](../client/tools/courier.ts) imports it as a PlayCanvas container, checks the actual material channels and plays the Hello clip.                                                                                                                  |
| Verify motion             | The runner measures the head and arm bones during playback, fails on frozen joints and captures distinct frames at 0, 0.25 and 0.5 seconds. It opens the saved HTML replay from disk and exercises pause and resume.                                                                                                                      |
| Launch and inspect        | Chromium 151, PlayCanvas 2.24.4, WebGL2 via ANGLE Metal, Apple M3 Pro. A private game, the Walker viewer and night and daylight levels were captured and visually reviewed.                                                                                                                                                               |
| Measure and retain        | The [runner](../scripts/check-graphics.ts) writes PNGs and incremental JSON for each named run. The [review builder](../scripts/graphics-review.ts) creates an offline replay and a comparison page. The source and these notes stay in the project. Generated reports stay in the local, Git-ignored `docs/reviews/graphics/` directory. |

## Reproduce

Use Node 26 or newer, the project's installed dependencies, Blender on PATH and a WebGL2-capable Chromium build. On this Mac the launcher finds Chrome for Testing in Playwright's browser cache. Set `CHROME_BIN` to select a different executable.

Start `npm run dev` if needed. In another terminal, use different names to keep experiments separate. The comparison uses a prior run in this workspace.

```sh
npm run check:graphics -- trial
npm run check:graphics -- revision --compare=trial
```

Open `docs/reviews/graphics/revision/index.html`. Select a frame for its native resolution. In `courier.html`, drag the canvas to orbit and use the button to pause or resume. The replay embeds the engine and the generated mesh and textures. It works without the server.

- Set `PORT` if the dev server uses a port other than 3000.
- Append `--game-only` to skip Blender and the studio. Append `--software` to use SwiftShader. Check the recorded renderer before comparing timings.
- To inspect the interchange file manually, run the following command and select the result in [the local studio](http://127.0.0.1:3000/tools/courier.html).

```sh
blender --background --factory-startup --python-exit-code 1 --python scripts/build-courier.py -- /tmp/courier.glb
```

## Game rendering

The game keeps the four-step cel shading, ink silhouettes and procedural meshes. The Blender PBR example is a development tool. The game ships no GLB or external texture files.

- [Surface generation](../client/src/surfaces.ts) produces a reusable mipmapped sheet of colour variation, grain, surface relief and halftone dots. A second two-channel map stores occlusion and polish for each storey. A small regression test covers repeatability, shadow direction, storey isolation, indoor shading and wet asphalt.
- [Atmosphere](../client/src/atmo.ts) derives cast shadows from wall and prop footprints and adds cloud layers and tighter lamp falloff. The [toon shaders](../client/src/gfx.ts) add bounced lighting, reflected lamp colour, cool rims and highlights. Static shadows and the reflected light field are approximations. They do not trace moving objects.
- [Architecture](../client/src/arch.ts) gives safe rooms a blue and gold diamond border and inset panels. [Character meshes](../client/src/chibi.ts) add swept hair, eye glints and pyjama details. The visibility data was regenerated and checked for all eight maps.

## Measurements

The [local comparison](reviews/graphics/verified/index.html) pairs the original `before` run with `verified`. The [JSON](reviews/graphics/verified/results.json) contains the actual renderer, resolution, timings and draw counts. Each view used 20 warmup frames followed by 120 samples at 1152 × 648. Frame time measures the interval between PlayCanvas frame-end events. GPU time comes from the PlayCanvas GPU profiler.

| Capture                  |   FPS | Mean frame (ms) | 95th percentile (ms) | Mean GPU (ms) |
| ------------------------ | ----: | --------------: | -------------------: | ------------: |
| Courier in PlayCanvas    | 60.08 |           16.65 |                 18.2 |          1.72 |
| Live private room before | 59.88 |           16.70 |                 18.5 |          2.63 |
| Live private room after  | 59.98 |           16.67 |                 18.5 |          2.47 |

The final game session linked 23 WebGL2 programs. The imported arm and head moved 101.2° and 8.12° from their first sampled rotations. Each of the three poses had the same PNG hash across the last two runs. The animated replay runs from a separate HTML document with the captured model embedded.

For each of seven paused cameras, two consecutive captures were byte-identical within the final run. The camera positions and orientations matched the original run. Starting the pause earlier in the final run changed the animation phase and reduced the draw count by one in the four night captures. No view needed more draw calls than its original.

The seven-view average GPU time was 2.09 ms before the changes. Three subsequent runs averaged 2.38, 3.23 and 1.90 ms. The live room had a single player with spawns suppressed. Frame pacing stayed near 60 FPS on this Mac. These short captures cannot establish a speedup or predict performance during a multiplayer horde or on mobile devices.
