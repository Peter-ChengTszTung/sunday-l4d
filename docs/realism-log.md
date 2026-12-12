# Project Realism

## 12 Dec 2026 · Start

- Local branch `project-realism`, upstream starting revision `033808f`. Checkpoint `c2d169c` preserves the existing uncommitted graphics work and capture tools as supplied. The unrelated lockfile diff stays outside this work. The existing local server on port 3000 is serving this checkout. The npm scripts resolve Node 26.13.1 from this project's installed tools.
- The authoritative campaign registry has eight maps, split into two campaigns. Preserve every gameplay and networking contract, including interaction positions, hit volumes, camera height, authored collision, step order, alternate routes and dynamic doors. All art lives in source. Review captures go under ignored `docs/reviews/`.
- Baseline `npm run check:graphics -- realism-start --game-only` passed on Chromium 151, ANGLE Metal on M3 Pro, PlayCanvas 2.24.4. At 1152 × 648, 120 frames after 20 warmup frames, the calm private game averaged 59.99 FPS, 18.5 ms p95 interval, 3.46 ms GPU. All seven paused level pairs repeated exactly. Inspected the actual HUD, character, wet intersection, diner and roadworks. The saturated violet ambient, uniform floors, hard key bands, ink-heavy outlines, unbroken walls, toy equipment and sticker-like HUD dominate the image.
- Added a second camera sweep to record the full campaign including step, field of view, size, sha256 and optional timings. `npm run review:realism -- before --repeat` records the original poses at 1440 × 810. Standalone tsx picked up system Node 21 and lacked WebSocket. The npm entry point selects the installed project runtime.

## Art direction and priorities

Aim for a worn coastal city under an emergency curfew. Indigo storm light, dirty sodium pools and uneven fluorescent ceilings give way to hazy morning sunlight. Use reflected shop light, streaked concrete, wet paving, salt corrosion, abandoned personal belongings, faded wayfinding and limited safety colours. Preserve the story's sleepwalking motifs as in-world details. The squad wears layered cloth, workwear and salvage gear. Show infection through gait, skin and damaged clothing. Keep the mission legible through light, silhouette, material contrast and restrained field-radio typography.

First evaluate the laundromat, intersection, diner and the daylight route at player height. Extend through shared renderer, mesh and dressing systems, then inspect each chapter separately. Review actual cooperative actions from both perspectives. Retain repeatable sources, matched views, live recordings, measurements and test logs.

## First material pass

- Sweep complete. All 206 paused open-floor, step and checkpoint views matched their second capture byte for byte at 1440 × 810. The seed is fixed for developer viewers only.
- Removed the second inverted hull draw from the crowd, scenery, pickups and view layer. Authored linear GGX lighting, seeded periodic weather and aggregate textures, brick courses, streaks, damp, visible-fixture directions per floor, variable roughness, continuous flashlight falloff, extinction and a layered moving cloud deck. Static material IDs share the spare vertex colour byte.
- `npm run typecheck` and `npm run check:horde` passed. The latter compared 2,640 visible zombie poses. The standalone GLSL validator is absent. Chromium compiled the application shaders on the hardware GPU and the capture script checked link status.
- Compared `light-1` with `before` in the laundromat, intersection, diner and on the daylight route. Storm lighting and scale of the brickwork improved. Remaining high priorities are flat bright windows, solid blue puddles, weak contact with the floor, obvious placeholders on vehicles and dated props. Continue using the live visibility fallback during geometry work and regenerate PVS for the final geometry.

## Shadows and camera response

- Added a stabilised key-light depth pass, local fixture shadow and torch shadow using the same opaque geometry, crowd poses and instance transforms as the main camera. The touch preset uses one smaller key map. The lamp selection currently follows the camera. Shadow casting shares the visible set so occluders outside its extent can drop out.
- Added multisample depth resolve, depth-based ambient occlusion, ray-marched screen reflections, bloom, vignette and fine grain. First experiment on a camera callback produced black despite successful shader links. Moving the chain into PlayCanvas camera render passes fixed it. Matched reconstructed rays to exact texel centres after finding banding on the floor. The capture tool now samples the engine frame to reject empty output.
- Inspected `shadow-1` against baseline for the laundromat, intersection, diner and daytime road. Short 30-frame tests across eight poses ran at about 57–60 FPS on the development GPU. Two paused views repeated exactly in `pass-check`. `live-1` confirmed the same lighting in a private game. Wall friezes, floating supplies, pink toy model and bright UI still need replacement.

## Streets, rooms and tidal water

- Added procedural interior mapping for the city windows, independent reflections across the street, weathered AC housings and blinds. The print atlas draws original local shop lettering, public notices, transit diagrams and shelter boards in English or Traditional Chinese. Reworked the wall profiles and lower surfaces, service trunking and ashlar joints.
- Moved high-frequency work out of the coarse ground canvas. Ceramic, timber and paving use metre-based joints, road paint breaks over exposed aggregate, and indoor spills from DressingKits project into the floor's polish atlas. Floor lettering remains in its authored location, aged like site paint. Removed the discarded hull calculation from the dressing emitter.
- Compared `city-1` and `grade-1`. Increased the warm lamp contribution of the window interiors. All eight fixed pairs in the latter repeated exactly. The new tilework makes the oversized bare rooms especially obvious. They will need equipment, secondary lights and signs of recent use within existing footprints.
- Replaced the water bands with coherent swell, wind chop, foam, highlights and a shared animated slope for the reflection pass. Inspected 17 matched capture results for repeatability in `tide-1` and moved the camera to the pier rail in `tide-2`. The horizon mountains, skyline and existing railings still read as simple silhouettes.
- Type checking and translation checks passed. Chapter 1 draw ordering initially reported that creating the storefront material per scene would change depth ties against moving effects. Sharing it in the pane bucket resolved that. Reused the engine's standard texture binding for the warmup draw after a live GPU check caught a missing sampler there.

## Surface construction and first vehicles

- Added the working brief in `docs/realism-art.md`, the device-independent Forge geometry generator, an industrial stroke alphabet, tagged shader responses and a two-level instance pool. Surface sampling, contour lofts, tangent fillets, lathes and transported tubes are the source art. There are no imported model files.
- Car and car_kit placements use shared close and distant meshes with individual paint. The six designs include taxis, response cars and a damaged hatchback. Body panels meet the arched wings and swept glass. Wheels have separate tyres, discs and spokes. The viewer and game both use the same models and surfaces. `/tools/studio.html` and `npm run review:realism -- garage --studio=all --repeat` render the assets in a controlled environment.
- Inspected the wet street (`traffic-1`), taxi in the beam (`traffic-2`, `traffic-3`) and front, side and rear angles in `garage-1` through `garage-5`. Removed protruding mirrors and a long deck seam. Rolled the grille and lights into the body, closed a gap at the corner, replaced bars on the plates, changed wear by placement and added cabin silhouettes and condensation. Replaced a final unwanted triangular lens fragment with a small side repeater.
- Type checking and Chapter 1 draw order passed. The new `check:models` measures real geometry including bounds, surface normals, orientation, grounding, topology, deterministic hashes and LOD budgets. It emits the generated asset inventory. The initial six traffic poses ran at 58.85–60.07 FPS and 4.00–6.36 ms mean GPU in short, still-camera tests. These are development samples, not the final cooperative measurements.

## Fleet

- Extended the instanced builder to commercial vans, emergency responders, transit buses, box trucks and relief convoys at their authored lengths. The standard car, bus, truck and van boxes are retired. Existing special story vehicles such as the heritage tram and parade float keep their unique looks for now.
- Reviewed `fleet-1` and `fleet-2`. Corrected a step through a wheel, the canvas bows, windscreen edges and a residual side-lens fragment on the taxi. Native output in `fleet-play` covered twelve poses across Chapters 1, 5a and 5b. The model test now verifies 37 designs and lengths with both LODs. The 44 existing blueprint variants and type checking passed.

## 04:14 UTC · Cast and facial surfaces

- Separated the existing wardrobe identifiers and survivor / infected lookup from the renderer. Added a parameterised skull, sculpted face, lids and cropped iris caps, mouth and damaged teeth, concha, hair guides, weathered skin and dress-specific treatments. All lengths in the head generator are millimetres, converted at the occipital hinge. Palettes and source in `client/src/realism/{cast,profile,portrait,groom,finishes}.ts`. They are on the inspection stage first. Body attachment follows.
- Compared actual WebGL turntables `anatomy-2`, `anatomy-2p`, `anatomy-3`, `groom-1`, `groom-1b`, `groom-2`, `groom-3`, `groom-far`. Removed gaps below the visor, hair through hat, overstated freckles and angular lips. Replaced a trial cluster of individual curls that looked like beads. Corrected elongated pore projection after the last comparison. Faces at half a metre still have stylised features, especially fringe edges, ears and gaze.
- `npm run typecheck` passed. `check-models` now runs 71 models including 34 face / hair combinations in two detail levels. Found and fixed a nonfinite normal on a stray eyebrow hair. The skin shader and animation still require evaluation under live gameplay lighting.
