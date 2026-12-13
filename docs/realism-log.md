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

## 04:27 UTC · Playable rigs

- Connected 20 joints, two-influence linear blend skinning and finish IDs to both character paths. `realism/{garments,hands,wardrobe,skeleton,movement}.ts` replace the original survivor and infected bodies, with fitted sleeves and trousers, finger chains, shoes, webbing, collars, outerwear, fitted packs and costume pigments. Keeping the original animation state input preserves all role-specific cues. Staff and signature monsters with special pivots are the next pass.
- Feet use travelled distance, a stance interval and a swing curve. A two-link solver drives knees and elbows. Aim and hand trajectories follow the existing item pivot. Ankle height, eye height, idle and active joint movement and fixed link lengths have an automated check. The neck, eyelids and jaw add breathing, blinking and facial movement. Characters still use the game's original collision shapes and eye position.
- Compared `rig-1`, `rig-1p`, `rig-1aim2` and `rig-1c`, then `rig-2`. Found the collar ending inside the chest, stiff shoulders, a clipping waistband and saturated ground discs. Re-cut the collar, shoulders and waist, softened ground contact and added a textile response. Remaining issues include similar silhouettes, generic clothing on several infected and placeholder items in the original first-person and remote views.
- Headless equivalence of 2,729 zombie poses passed. `check:rig` covered 36,720 simulated frames over 29 variants and `check:models` now validates 100 generated models including body meshes and skin weights. Extended the order check from repeated samples of the first dozen infected to every unique near/far body mesh. It caught two cuff intersections, corrected with radial fans. It also revealed 49 coplanar overlaps on three previously untested original bosses. Those models will be replaced next.

## 04:38 UTC · Signature poses

- Rebuilt the six signature adversaries (eight body variations). The clinic trolley and independent IV bags, bell, satchel and bed use generated cloth, metal and shell surfaces. The Bell Ringer and Nurse have full limb rigs. Weighted straps follow the bell. Custom poses retain the Snacker's swallow cue, the Snorer's rolling axis, four groups of shuffling feet in each Pillow Pile and the Sheep's hop. Fixed the numbered badge using its actual root transform. Material IDs now use flat interpolation on WebGL2, fixing bright lines between tissue and cloth.
- Inspected front, side and attack views in `masks-1` through `masks-4`. Reattached horn roots and the bell harness, corrected the apron, shortened the door, bent the sheets over the mattress and lowered the Nurse's hands. The IV bags light up by design. The chapter gimmicks, especially the ambulatory bedding and park ram, are intentionally surreal. The isolated mascot view omits the live boss number overlay.
- 107 generated models passed. Extended `check:rig` to 40,101 frames across 37 bodies, including 564 settled special-target samples in the boss model frame. Largest deviations were 0 for the IVs, 2.62e-8 for the raised clapper, 0.03693 for the Snacker and 0.01830 for the Snorer's nose. Torso and nose breathe inside the target radius. Zero coplanar pairs remain across 66 actor meshes in the character overlap test. Type checking and the 2,729-frame equivalence check passed. The standalone GLSL compiler is absent. The browser captures exercise the linked shaders.

## 04:44 UTC · The rest of the infected

- Fitted the remaining 21 designs in `realism/infection.ts`. Large cues are present at both levels of detail, including the hardhat, rain hood, sleep mask, raised clock, float, scarf, satchel, kitchen armour, clinic wrist wraps, slip-ons and sleepwear. Growths distort the base mesh. Skirts share the leg joints. The crowd's stride now varies with type and size. No network or gameplay changes.
- Compared actual actor views in `ward-1`–`ward-4` and `running-joints`. Reworked the first version's spherical growths, uniform grey shirts, trousers clipping through hems and folded wire wings. Some intersection in large gestures is still possible. The walker's teddy, the colourful park gear and the bedtime theme keep some visual whimsy.
- Added `--motion` to `review:realism`. Seven rendered actions passed the upload, joint-change and image-change assertions. All 107 model tests, 40,101 simulated poses, TypeScript and the 66-mesh overlap check passed. The horde equivalence run matched 2,729 frames, 14 instanced draws for 60 visible in the last sample, 70,314 average triangles near and 6,401 distant. Frame timing in populated rooms still to come.

## 05:05 UTC · Carried equipment and the first-person projection

- Generated all 19 equipment designs in `workshop.ts`, `carry.ts` and `relics.ts` with exterior detailing, material codes, moving sections, shared attachment points and simpler peer meshes. All are original game props. Unattended copies use a single draw. Fixed inward triangles in concave silhouettes by adding a contour triangulator to Forge.
- Added a near-camera resolve with depth-reconstructed contact shading, narrow focus falloff and premultiplied coverage. The low quality path bypasses it. A generated flare and brief warm highlights replace the local star. The equipment responds to movement, impacts, crouch, switching and recovery. A shared hand target function drives the foreground sleeves and teammate IK. Mounted stations use articulated shells, a bolted base, layered sandbags and the rendered transform for peer effects. No changes to shot claims or snapshots.
- Inspected the equipment lineup in `compact-2`, `transit-1` and `stations-1`. Compared `grip-1`, `grip-2`, `grip-aim`, `grip-aim2`, `focus-1`, `contact-1`, `gesture-2`, `peer-2`, `post-side` and `live-focus`. Corrected the opaque obstruction in one aiming view, thumb overlap, a backwards shove, reach and wrist rotations. The private opening room in `live-focus` averaged 60.06 FPS across 100 frames at 1440 × 810, 19.3 ms p95, 10.65 ms mean GPU. This is an idle sample. The screen HUD and pickups in that capture still use the old look.
- 143 models passed integrity checks, including the close-up arms, attachments and contact anchors. The 45,381-frame rig check includes eight survivors with each carried item. The largest settled wrist deviation measured 2.61 mm. TypeScript and all 66 actor overlap checks passed. Palms use authored grip shapes and IK, so fingertips can still intersect a surface. Some reload motion falls below the frame. Large camera turns on a fixed station may exceed the operator's reach.

## 05:14 UTC · Relief stores and storytelling

- The 1,971 authored pickup slots across the eight maps now use grounded stock, physical labels, reflective tape and caged status lights. Added the 16 supply and salvage looks, 15 portable equipment displays and nine note designs. Shared the generated assets with the campaign carry state and dynamic drops. Pickup visibility follows the existing taken and active step flags. Changes invalidate just the membership of the affected instance groups.
- Inspected the cards, folded vest, containers, notes and medical items in `supplies-1`, `supplies-2` and `paper-1`. Changed the repeated drink container and plaster supports, repaired a folded lanyard, kept the tags visible at a distance. `grounded-1` checked nine matching cameras, with `play-grounded` checking a private room. 183 models now pass. Empty floor space, repetitive overhead lights, plain walls and box-like appliances are conspicuous next to the clothing and new items. The labels are artwork. Localized interaction names and story text stay in their original panels.

## 05:16 UTC · Treatment and assistance

- `realism/care.ts` follows the existing local channel and remote action bits. All five healing items and the help-up motion drive the local forearms and the full-body wrist solver. The bottle cap, gauze and adhesive strip are separate moving pieces. The equipped item returns from below on interruption or completion.
- Rendered both camera rigs together for the six actions in `aid-1` and `aid-2`. Moved a cup away from the middle of the screen, added a rim and stain, corrected a pinching gesture, adjusted the gauze. TypeScript, 183 models and 45,747 pose frames pass, including 366 new channel samples. Settled medical wrist targets are within 1 mm. Revive reaches toward the downed actor with up to 26.5 mm of shortening from the IK solver, without locking to a specific body contact.

## 05:29 UTC · The laundromat, dispatch and provisions

- Added surface parts for skinnable PropBlueprints. A declarative part still owns its envelope and placement. Its local finish generator can build complex curves, textiles, moulded details and lettering. Stock shares two LODs of the resulting model. Added a curved, parallax porthole material, hems and drapes with a curved lip and separate underside, folded linens, carts, baskets, trestles, cartons, coffee and desk clutter.
- Both laundry banks, safe room washer clusters, the starting worktop, the 14 radio desks and 27 vending/coffee cabinets now use these parts. No simulation or map data changes. The existing status light moves to the side of the radio desk. The appearance of safe-room furniture comes from the explicit zone even where the wall style is neutral.
- Inspected all four washers and the provisioners, both tables, the field station and trolley (`wash-1`, `linens-1`, `dispatch-1`, `vendor-1`). Corrected a cloth/table intersection, sharp folded laundry, rail spacing, a floating receiver and an old desk showing through in `linens-scene`. `laundry-2` matched both opening views at ~59.9 FPS over 45 frames each on this machine. Typecheck, 44 baseline blueprint variants and 200 generated models including 17 new fixtures passed. Gaps left in this room include lighting, ceilings, decayed surfaces and bare wall space.

## 05:36 UTC · Electrical installation and volumetric lighting

- Replaced square halos with suspended fluorescent pairs and ballasts, recesses, industrial pendants, two outdoor lanterns and caged emergency lights. Added light from active cabinets, a work lamp above radio stations, faulty runs, off lamps and emergency lighting. Short roofs and piers retain appropriate clearance. The original 1,190 lamps and walkability are unchanged in level data.
- Packed up to four local lights and their corner visibility into one RGBA8 grid per world. Mix GGX incident directions, broaden specular reflections along a tube, retain the smoothed low-frequency bounce, drive the shadow camera from actual fixture height. A quarter-resolution depth-aware pass integrates the sunlight, local sources and flashlight along 19 jittered intervals. Reduced mode skips the atmospheric pass. Use `?lights=low` for two slots, `?lights=0` for the earlier single-source field or `?haze=0` to compare glare without scattering.
- Captures `cluster-1`, `fuses-1`, `haze-2` and `haze-active` on hardware. Renamed a reserved GLSL identifier after `haze-1` failed to link. Reduced blown daytime floors and fixed upper-storey spill. Warm desk pools are visible from the entrance and it is possible to distinguish the service bay from the far wall without a torch. Six matching 1440×810 day/night test cameras at 58.8–60.1 FPS and 6.48–9.06 ms GPU over 50 frames each, with a visible scattering cost around one millisecond in the laundromat. 211 generated models pass. `check:lights` checks rank, visibility through walls, partial coverage, ordering, texture dimensions and storey separation. Typecheck passes.

## 05:41 UTC · Instanced visibility

- Stock now shares the architecture's conservative visibility test. Four-metre regions contain the unions of both LODs in world space. Their visibility bits live in the same table as static draw ranges. The hardware stream then gets a tight second bound for culling by the main view and each shadow view independently. Force the earlier behaviour with `?stock=0`. The level viewer reports instance counts and honors Draw All.
- Corrected the headless estimate to count every instance. With the corrected counter the spawn survey at eight headings averaged 602k triangles before and 302k after. The old counter reported 456k and 249k. Added a ray test of surface points on hidden instances as well. Fixed an unavailable `matchMedia` call in the headless renderer.
- The six day/night pairs from `stock-1` and `haze-2` are byte-identical. After rebuilding chapter 1, all three `stock-baked` matches loaded the new table and reproduced the original pixels exactly. 40 headless eyes, 1,238,998 rays including 151,660 instanced probes, no misses. Table version changed. Full regeneration for all maps follows final static art.

## 05:43 UTC · Materials under local light

- The wall finish now varies its coordinate field across parallel walls. Added moisture and salt, an exposed undercoat, old plaster and stained mineral-fibre ceiling pads. New floor-field bits describe bordering walls without another texture. Grout and ceramic chips, edge dirt, old wax and replacement tiles modulate albedo, normals and roughness.
- `salt-1` had too many black patches and outlined joints. Reduced and localised the peeling, reduced the edge contrast, lowered the frequency of replacement tiles, and checked both night and day again in `salt-2`. Both test views ran above 59 FPS over 32 frames.

## 05:52 UTC · Washing, ventilation and printed matter

- Added ten sets of wall fittings and continuous services to the DressingKit language and the inspection stage. Each mounts in the closed-door wall frame, respects landing and shutter buffers and reserves occupied bays against secondary decor. Twenty-four additional generated notices and signs share the city atlas, including the laundromat masthead, bilingual rate card and machine diagrams. The language setting selects the type.
- The first service pass put an older sign through both of the new landmark boards. The second reserves a bay on each side. Lower shelters now accept compact pipe runs. Reviewed `facilities-1`, `facilities-2`, `services-1`, `services-2`, `services-south`, `services-north` and `services-north2`. Fixed folded cloth hems, meter cable and shirt sleeves, a clipped inspection floor, and missing cable terminations.
- Four 1440×810 chapter cameras, 40 frames each, 58.3–60.2 FPS and 5.94–7.70 ms average GPU per view. Typecheck, 221-model mesh check, dressing and content translations pass. The floor and supply rows still look too pristine and orderly. The old shutter treatment and wall-mounted furniture are conspicuous.

## 05:57 UTC · Shelter stocks

- Generated 274 field and medical ground sheets fitted to 519 supplies across the eight campaign maps. Keep the same XZ, interaction height and availability. The visual pivot sits 16 mm higher on the cloth. Low relief stores sit against closed walls. The added lanterns feed the local lighting system.
- Authored parameterised bedding, medicine tubs, pallets, logistics cases, sacks, printed cans and dentable bottles. Inspected `shelter-1` in Studio and `shelter-2` from the first indoor review pose on every map. 57.3–60.0 FPS and 6.16–7.96 ms GPU over 32 frames each. Ch4 overexposure and flat door panels remain.
- Typecheck, 235-model geometry check and dressing checks passed. Added layout coverage for duplicate, out-of-level or floating supply groups, door and ramp cells, missing supplies and unsupported backdrop placement.

## 05:58 UTC · Fluorescent exposure

- Rebalanced tube-light intensity, reduced broad diffuse spill and raised the threshold for veiling glare. Kept morning light warm. Checked the first two fixed shots in four maps (`stocklight-1`), including morning and daylight exteriors. In the bright ch4 radio view the fraction of pixels over 235/255 greyscale dropped from 27.22% to 0.24%, retaining ceiling and wall detail. In ch1 the fraction below 15/255 changed from 0.02% to 0.05%.

## 06:04 UTC · Travelling doors and bridges

- Replaced the repeating hazard square with two-sided, individually formed rolling shutters on tracks, metal lift doors, timber barricades, fabric-backed welded fences, checkpoint arms and bridge decks. Stopped stretching the panels when they open. The vertex stage rolls, parts or lowers the leaf inside closed bounds. The door still uses the original simulation state and time constants.
- New deterministic `--portal=ID --operate=0,.32,1,4` path in the review harness. Inspected `shutter-1/2`, `lift-1/2`, `swing-1/2/3` and `boom-1`. Fixed the lift backing sticking at zero, pink block arch, and mismatched rail on the moving deck. Checked the railway span from both ends. The first front checkpoint pose met an adjacent shutter, so recaptured from 5.8 m.
- 243 models verified. Draw-order test exposed 938 depth ties in ch1. Refit the base plates, guards and backing layers and moved the warning plaque clear of its rivets. The engine test passes in ch1. Ran its plane overlap test separately on the leaf and surround of four designs × five widths × four heights, no remaining ties.

## 06:11 UTC · Breakaway side openings

- Rebuilt service, freight, hospital and school assemblies in six paint schemes, with wired glass and hardware on both sides. Active and inert closed doors share the same instanced meshes, materials, PVS selection, lighting rules and LOD. Opening transfers a pair to a dynamic stream without changing the burst logic.
- Reviewed sequences at doors ch1/14, ch2/18, ch3/14 and ch4/12. The first capture exposed opaque balls of dust and a post in the falling panels. Replaced the former with advected, illuminated translucent plumes and tapered slivers and moved lamps in the swept area of either kind of opening onto the lintel. Re-inspected the schoolyard after the fix. The corridor in ch2 is still dark.
- Type checking, the eight-map burst test, 249-entry model audit including 48 side-door combinations and chapter-one draw order passed. Full visibility regeneration remains deferred until the static build is settled.

## 06:18 UTC · Shared printing and the intake desks

- Built a 2048-pixel canvas press sheet for medical traces, ward lists, power schematics, ticket and till displays, the fictional game, illustrated CCTV views and printed forms. UV and cell coordinates ride in the existing paint bytes. Surface shading adds a moving scan band and filters down the screen details before they alias. These displays are environmental graphics and the CCTV is an illustration.
- Replaced the two office desk families throughout the campaign with five two-detail assemblies. Screens, keyboard, phone with coiled lead, swivel chair, papers, cables, open filing drawers and housing stay within each physical footprint.
- Reviewed desk-1 through desk-4 in Studio, including close inserts and reduced geometry. Corrected the duplicated sticky notes, inaccurate key legends, abrupt cable ends, live content and seating framing. Type checks, localisation and 254-model verification pass. Chapter-one matched captures render with the press sheet.

## 06:22 UTC · Instrument bays and arcade

- Replaced the default terminal and console look throughout the maps. Added induction monitors, ticket dispensers, industrial control panels, analog dials and cut arcade sides. Kept console skin labels and preserved the authored face direction for paired cabinets.
- The controls-1 contact sheet caught a screen behind its own mounting plate. Moved the recess and created original displays and marquees for Night Shift, Tideline, Hot Rail and Orbit. Adjusted nearby emitters for warm and cool displays and left failed units unlit.
- Inspected controls-2 and the opposite ends of the pairs in arcade-2. That 1440×810 chamber sample with 50 frames averaged 60.03 FPS and 6.48 ms GPU time. TypeScript and the expanded 264-model verification pass.

## 06:26 UTC · Ward trolleys and sleeping quarters

- Added a parameterised folded and edged duvet, tailored mattresses, medical drip and tracing screens, bedside tables, cots, cases, steel and timber beds, transported frames and the oversized bedding load. Linen and hardwood have their own per-instance pigment slots.
- Measured reduced meshes and examined wardbeds-1 to wardbeds-3 plus the same ch2 ward in office-1 and office-2. Widened the fabric over the welts, inset the side rails, reattached the hem, shifted the size label and eased full-height folds below the existing 85 cm cover line. Thin rails, poles and displays remain above it and remain non-blocking. The tallest cot now measures 84.8 cm.
- Type checking and 275-model audit passed. Compact and full meshes agree on footprint. Empty aisles in larger treatment rooms still need more detail.

## 06:29 UTC · Dreamwell pods and framing

- Added four sleep capsule assemblies for the clinic and the showroom, each with an elliptical hood, fitted liner, drip and screen. Preserved the bed-scale hood for both footprints, putting a diagnostic cart, flexible lines and a raised step around the large variant. Active seals light nearby surfaces.
- Inspected the actual clinic in ch2 and both variants in Studio. Corrected a twice-applied hood offset and the instrument gauges floating over the mattress. A perspective solve now frames every instanced asset from its actual vertices unless a manual camera is requested. Reviewed the resulting six-model sheet in clinic-3.
- TypeScript and 279-model validation passed. In the clinic interior the 60-frame sample averaged 59.53 FPS at 1440×810 (6.41 ms GPU).

## 06:34 UTC · Sleeping hall

- Reused the articulated survivors' face, hair and hand construction to make four fully clothed resting adults with closed eyelids. A spatial mask and per-instance phases animate the torso, sleeves and quilt together. The 105 existing paired sites still occupy their original gameplay footprints.
- Reviewed rest-1 through rest-3 and the real hall in nap-1 and nap-2. Corrected pinched elbows, floating hands and corners, and blanket intersections. Sleeper meshes have 42–47k triangles nearby and 3.8–4.5k beyond the immediate rows. All eight LOD meshes pass geometry validation. The wider ch6b view ran at 60.02 fps over 90 frames (18.5 ms p95, 6.62 ms GPU). The repetitive bare roof and large open floor still need work.
- Typecheck, procedural model checks (283), 45,747 rig samples passed.

## 06:38 UTC · Places set before the evacuation

- Replaced café tables in four maps (48 props, 96 settings). Bent wood frames and vinyl seating sit at real heights. Personal belongings, spills and utensils use the existing surface pipeline. Generated four new print plates and Traditional Chinese copy.
- Inspected meal-1 in Studio, then the pizzeria at eye level in meal-floor. Corrected seat overhang and prevented duplicate settings within each pair. All six café models pass LOD checks. The wide and mostly empty restaurant still needs counter fittings and a pass on wall and ceiling detail.

## 06:46 UTC · Stalls, kitchens and street lighting

- Fitted modular counters with worktops at the existing 1.14 m hit height. Combined dishware, register, telephone, documents, coffee brewer, soft-serve kiosk, branded pizza packaging, crates of fruit and ice trays. Existing washer banks still use washers. Kept the lane and floor-claim checks around stanchions and stools and removed redundant overlaid furniture.
- Introduced tailored roof sections with wall brackets for elevated shop awnings and pole supports at stalls. Matched pools of amber light under the canopies, pendant lights in food areas and cool fluorescents in the fish hall. Light grids, dressing checks, 313 models, typecheck and i18n passed.
- Added named repeat cameras to scripts/realism.ts, e.g. --views=stall,0,101.4,1.62,101.88,-58,-10+pie,0,57.2,1.58,155.8,148,-11. Inspected stalls-1 and fare-pie, fare-stall, fare-fish, fare2 and fare3. Dimmed the first bright pools, changed the counter facing and fixed floating supports on the boardwalk. The five fare3 views ran 59.96–60.14 fps, 6.37–7.23 ms GPU over 60 frames. Some original painted signs and angular scatters remain.

## 06:48 UTC · Industrial hand props

- Replaced all 215 colliding barrel sites with one of four loads, plus the matching loose decorative drums. Fitted new work yard kits to the hose, pipes, cable reels, tyre stacks, cans, toolboxes and cylinder racks across chapters. Distinct subdued decorative cans keep pickup markings on gameplay objects.
- Inspected yard-1, yard-2 and yard-floor. Fixed disappearing grade bands on the paired cylinders by matching their tessellation. The near coil and market views logged 60.04 and 60.03 fps (7.17 / 7.96 ms GPU), up to 239 draws. Typecheck, models (326), dressing passed before the stripe adjustment.

## 06:52 UTC · Freight

- Added battered export cases with fitted diagonal bracing, transit boxes, corner clamps, pallets and pressure creases in the shrink film. All 373 crate and 80 ordinary pallet placements keep their original footprint logic and cover rules. Generated four new bilingual freight labels.
- Inspected shipping-1 and shipping-2, then dockyard-1 and dockyard-2 at quay, lane, fair and boxes. Moved labels to the open triangle beside diagonal braces. Reduced regular rippling and reflections in the wrap. One test camera initially sat inside the old low-poly vegetation. Moved it to a verified clear lane facing the load. That exposed an important weakness in the exterior views, including the solid cone trees, blocky rocky silhouettes and pale horizon. 337 models and typecheck passed.

## 06:55 UTC · Kerbside collection

- Added new dumpsters at all 35 sites and shared dressing for collection bins, rubbish, reusable bottle crates, shopping bags, folded card and cartons. Reviewed curb-1, curb-2 and curb-3. Adjusted liner dimensions, rim clearance and the pitch of the printed municipal label on the tapered side panel. All 351 procedural models, typecheck, i18n and dressing checks passed before those final placement tweaks.

## 07:06 UTC · Pines, sycamores and the forest edge

- Replaced solid cones and ellipsoids on pine, tree and bush cells and on the campaign forest perimeter. New dimensioned stand, verge and hedge blueprints carry bark, basal flares, clipped boughs, leaf sprays and distance crowns. The collision grid remains authoritative. The back plane traces trunk and forest floor layers in view space behind the near trees.
- Generated a 4×4 herbarium by drawing bent branches, folded and veined leaves, cones of needles, ivy and grass blades at startup. Wind and alpha cutoff also run in the shadow pass. Stock grows visibility bounds by the maximum wind displacement.
- Compared preforest, woodland-1, forest-1/2 and forest-3/4 in hardware. The first forest was repetitive with silvery horizontal bands. Adjusted the grazing reflection, broke up the upper boundary and moved additional trees to the boundary lip. Forest-4 lane, edge, under and shrub were 59.8–60.0 fps, GPU 6.57–7.45 ms (30 frames, 1440×810). Some tall stems still repeat up close. The fields and floor debris are next.
- Typecheck and the 365-model inspection pass. Static visibility needs another bake after world building.

## 07:14 UTC · Fields and shared camera visibility

- Added the seedable 1024² loam material, directional grass and aggregate relief, soil wetness and coastal sand. Cover plants have cutout fans, individual curved blades, local flattening, wind, fading and short stubble around item clearings. GPU options ?grass=low or 0. Stock camera rejection extrudes boxes along sunlight and protects local lamp and beam casters. ?frustum=0 disables this extra stage.
- Inspected field-1…5, including matched downward views. Adjusted width and blade height after spotting crossed roots and bare rectangles. Six sight1 frames were identical to sightall (frustum disabled) and clearing ch4-13 instance submission dropped from 2,444,038 to 907,784 triangles. A/B trials showed transient variability with unchanged shots (field-3 51–60 fps, full field-ab4 returned to 60). Final field-5 shots 2,7,9,13 are 59.68–60.02 fps on 60 frames at 1440×810, GPU timer 6.31–8.15 ms.
- Typecheck, dressing and 372 model checks passed. New check:vegetation covers texture reproduction, UV packing and 28,179 visible receiver samples, no lost casters. The far limit applies to fine grass, so tall shadows and trees remain. Short grass can still look patchy. The mountain silhouette and grey ball-shaped blockers in this run still need replacement.

## 07:24 UTC · Headlands, the hillside and closed wall coverage

- Added a fractured radial mesh generator, projected minerals, ledges and overlapping cliff faces, and fitted the hillside asphalt and markings to the simulation ramp. Reviewed talus-1, shore-1 and shore-2 including both ends and the top of the bend. Broke up the first regular cliff grid by overlapping outcrops. Some silhouette repetition and obvious old beach props still stand out. Hardware samples were 59–60 fps (5.7–7.23 ms GPU). Chapter 5B order, 382 models, slope and type checks passed.
- Traced a Chapter 4 check failure to the backing of a false door. The independent door instances weren't part of the static occluder mesh. Restored a continuous dark core on that wall, kept all breakable apertures open behind their movable leaves, and added 2,052 direct rays through every false entrance. Also check hidden city panes. 120 live-mode eyes across all eight maps, 7,200,705 rays, zero visible omissions. stone-back vs stone-front disabling culling from that eye changed 138 pixels by >8/255 along the left edge. The close-up was identical. Check directional shadow caster coverage before release. Full bake still pending.

## 07:28 UTC · Field and tideline details

- Added an instance library for salt-split timber, stumps, conical scales, fungi, fallen leaves, shell valves, twigs and curled pier scraps. After inspecting strand-1, reduced the trunk corrugation, smoothed the growth rings on sawn ends and broke up the bark with curling scales. Changed a woven cap texture, then reduced its gloss after strand-2. Checked the beach, cliff, strand and hillside in shore-3 (59.9–60.2 fps, 5.75–6.60 ms GPU, 40 frames each). Type check and 394 geometry checks passed before the final finish revisions.
- The residual threshold pixel difference disappears if shadows are switched off, and persists without the camera frustum stage. Track static PVS vs shadow casting independently.

## 07:33 UTC · Foreshore and run-up

- Kept the original dry ground heights and all water collision. On wet cells adjacent to natural banks only, added a graded substrate with no changes above water to quays. Generated dampness in the unused polish channel for dirt and grass within 5 m of the water, and matched the lap of the wave to vertex displacement. Initial foreshore-1 inspection showed a bright line where the atlas was filtered against an empty water tile. Continued the field across the boundary. foreshore-2 captures of the matched eight views show a broken foam front, no bright line, 59.71–60.13 fps and 5.05–6.73 ms GPU (30 frames). Then reduced foam on inland water and regularity in sand ripples.
- Vegetation checks now compare edge heights across chunk boundaries including a concave cove, the wetness ramp, grass, dirt and a control quay. Typecheck and Chapter 6A check-order passed. The overall rectilinear coastline layout and invisible barrier at the water are gameplay constraints.

## 07:40 UTC · A terrain horizon and the distant city

- Replaced 120 straight mountain segments with four eroded terrain strips rasterised onto a cylindrical 4,096 × 288 relief map in roughly 100 ms in Node. The map supplies normals, coverage and distance, relit in the sky material alongside the weather layers. Added three rings of city geometry and filtered windows on the night route. Nine lantern bands, returns, communication mast and the secondary towers preserve the narrative bearing of the pink headquarters in the mist. Two cloud layers drift over the sun and moon. Sky follows the viewer, so there is no long-range parallax on these buildings.
- Inspected beyond-0 to 6. Reduced the fine terrain gradient after an icy first pass. Rebalanced distance haze on the slopes. Ground and rooftop views showed the skyline through the rain. The high overview shows Nine-Tier Tower, the ferry camera showed a very bare last shelter interior, and the mooring shot hit the shutter. Latter two are unsuitable for a tower gallery. Beyond-5 12-shot inspection was 59.42–60.16 fps, GPU 5.01–9.77 ms. Typecheck, dressing and the expanded vegetation tests passed, including atlas seam, projection and nine-tier checks.

## 07:43 UTC · Landing pad

- Added gasketed rooftop marker lights, bolted plinths, connecting cable, mooring eyes and aged paint. Reused the aggregate wear response on the long straight asphalt dashes. Compared airside-1 and airside-2. Moved the rooftop decoration mask clear of all twelve lights after an equipment cabinet appeared inside the ring. Reduced the erosion on the H and perimeter lines so they remain readable from above and the entrance. Airside-2 59.88–60.13 fps on 30-frame samples.

## 07:45 UTC · Rooftop equipment

- Condensers, control cabinets, two rain caps and curved vents for the existing roof dressing. Rotors spin in local space within the stationary housing in camera and depth passes. Visually checked plant-1…4, including a top view of both rotors at 0.05 and 0.17 seconds. Corrected a locally folded hose bend. Typecheck, 403 models and dressing passed.

## 07:58 UTC · Beach furniture and staging

- Replaced beach cover and independent beach dressing with hinged timber slings, faded striped fabric, coolers, water bottles, draped towels, sandals, sewn beach balls and two collapsed umbrellas. Applied to 20 existing footprints on the two beaches. No changes to chapter definitions or solid/opaque flags.
- Reviewed the game from both sides and overhead in boardwalk-0/1/2 and checked the props individually on pier-1. The initial third seat protruded at the rear. Re-spaced all layouts and projected every near and distant vertex through the actual transforms. All 20 groups sit on the ground and inside their cover with at least 16 mm clearance. Boardwalk-2 sampled seven views at 59.9–60.3 fps with 5.3–9.5 ms GPU time.

## 08:03 UTC · Timber siding, public facilities and rescue station

- Rebuilt all 16 cabin props with seven building patterns. Fitted louvres, opening trim, raised bases, sloped metal seams, stepped decks, drainpipes, firewood, reflective buoy bands and cage fronts to each job. The bathing chalet has open stilts beneath its middle for the chapter 5 hiding place. The two public toilets have moulded walls and vented roof caps. Instance-based address plates vary on adjacent cabins with one atlas cell.
- Compared sheds-0/1/2 from the campaign and jetty-1/2 from Studio. First shader pass misread the sparse crack channel, leaving brown siding everywhere. Restored the original tints beneath split paint, lifted low bracing, moved the tower plate to the rail face and checked rendered results. All 16 placements fit their collision envelope (≤2.619 m), and no triangle folds. Typecheck and check-models pass with 417 models.

## 08:10 UTC · Flexible shelters and midway trades

- Replaced all 41 solid tents with seven shelter and stall designs at two detail levels. Added bowed flies, tension seams, clear stakes, netting, new corner gussets, medical markers, octagonal striped cabanas, ring-toss and milk-can stalls. Generated prize animals and price boards are visible from the lane. The lights use the room light grid, canvas movement runs in colour and depth, and shared gameplay code is unchanged.
- Inspected canvas-0 through canvas-4 in play space and pitch-1 through pitch-4 on stage. Turned triage doors to face the walkable side, repaired an invisible underside and leaking edge under the canopy, fitted opaque cabana liners, lowered the festoon and restored prize heads and ears in the far view. Nine canvas-2 views sampled 59.6–60.5 fps, 6.1–6.8 ms GPU. Checked the transformed bounds at both levels. Typecheck and light-grid checks passed, and the model checks reached 424 entries.

## 08:12 UTC · Logging road, sawmill and the fallen pine

- Built timber racks at 6, 10 and 12 m and a fallen tree with root ball, ragged branches and cut trunk at Pinecone Hollow. Added a radial growth-ring finish, variable end checks, faded marks, oriented patchy bark and tensioning belts. Fixed folded centre caps with a regular heartwood boundary and eased the bends on the little roots. Reduced the tree yaw inside the one-tile collision width.
- Reviewed timber-0/1/2 in the chapter 4 sunset and wet underpass and yardwood-1 on stage. Toned down the bright cut faces and filtered receding cracks. Six shots in the revised shader pass measured 59.9–60.1 fps and 6.0–8.7 ms GPU time. Geometry checks cover 429 entries.

## 08:16 UTC · Boat rentals and stranded log ride

- Reinterpreted the seven racks on the sand as the chapter’s kayaks, with cut-out cockpits, grab loops, elastic rigging, upside-down craft, deck covers and paddles. The four boats in the drained flume have ribbed fibreglass hulls, passenger wells, padded seats, metal handles, ride rollers and number plaques. Story props retain their tank/logs identifiers and positions.
- Compared rafts-1/2 and lagoon-1/2. Rounded carry loops, adjusted water staining, corrected cap normals and reduced hull subdivisions on the five-boat rack to 8,156 distant triangles. All 24 original logs placements checked in both detail levels. Lagoon-2 sampled 59.9–60.1 fps and 5.5–6.6 ms GPU.

## 08:26 UTC · Cineplex, waiting room and shuttle seating

- Built linked coach seats, hospital and station chairs and 101 two-level cinema row segments with folding seats, cup holders and scattered popcorn. Replaced a generic 36-metre retail counter in Screen 2 with a stage, scalloped velvet wings, speakers and the original translated film title on a curved projection. The second auditorium has a dead screen. Added worn fan-pattern broadloom, acoustic fabric, sconces and aisle lights. No changes to the map, signs needed to navigate or director logic.
- Compared cinema-0 to cinema-1, then removed hall fluorescents, adjusted dark seat fill with reflected screen light, fixed mall banner and queue placement, and inspected cinema-2/3/4 and film-chinese. Clear screen from the aisle and at the stage. Cinema-4 at 1440 × 810 over 15 views of 44 frames sampled 59.87–60.20 fps and 6.28–10.4 ms GPU. Passed geometry (447), zh-Hant, typecheck, light-grid and chapter 2 depth-order checks. Wide row spacing remains inherent to the original map.

## 08:31 UTC · Chapel, promenade and driver’s lounge

- Replaced the remaining benches with slatted, cast and tubular designs, pews with hymn racks, a hospital transit chair, changing room benches and upholstered high backs. Modelled the drivers’ triple-underlined notice in both languages. Kept one notice after the first comparison showed four identical messages and gave the remaining seats different signs of use.
- Inspected chairs-1 and hall-1/2, including the wheelchair at the sky bridge, and hall-zh. Corrected wall-side review cameras at the bus stop and the pier. Typecheck, 457-model audit and translation checks passed. The bus interior is too dark and parts of the pier store are still generic.

## 08:40 UTC · Mallow Bay Rail

- Rebuilt all five locomotives as varnished sheet metal, fitted end plates and bent grab rails, lowered polished wheels onto the 1.44 m track centres and added sprung bogies, access doors, vents, hoses, brass crests and cab windows. The cherry No. 9 points into the fallen pine at the station. MBR 4471 now carries its own board. Added peeling enamel and rust runoff for rail and marine stock.
- Kept the unusual walkable 12 × 8 m room behind Bertha’s hood at the dock. Built a Guard conversion with the story signage, both original openings, radiator shutters, the front connection and a fitted interior bank of twelve instruments. It remains wider than the mountain locomotive because of the gameplay footprint.
- Reviewed train-1/2, rail-0/1/2 and wide-0, including the cab interior and both flanks. Corrected four folded cable faces and reduced the carriage at distance to 8,448 triangles. Rail-2 sampled 59.68–60.18 fps at 1440 × 810, 5.4–7.1 ms GPU across fifteen views. Typecheck, 463 procedural entries and chapter 3 depth ordering passed.

## 08:46 UTC · Ballast, curves and switch points

- Routed all rail decos through instanced track stock with a bright extruded rail head, oxidised I web, clips, spikes, darkened sleeper fractures, an irregular verge and a granular bed. The first near mesh spent 19,542 triangles per three sleepers. A five-face angular stone generator brought that down to 2,445, with 60 at distance plus the rails.
- Compared permanent-1/2 at grade, above the city and at the level crossing. The original switching yard fanned four independent straight pairs out of the same point. Solved a common approach and swept four connections to the authored sidings. Connected the dark ride’s right angles with tangent arcs. Reviewed permanent-3 and haul-0, corrected the last metre into shutter 35. Junction checks sampled 59.92–60.47 fps, 5.5–6.3 ms GPU. One camera landed inside Tanker 13 and is excluded. Typecheck and 470 model entries passed.

## 08:51 UTC · Through the container terminal

- Added six sizes of folded and ribbed marine freight, weathered brand masks in both languages, eight variable serials, door cams, locking bars, vents and corner fittings. Kept all 232 placements within the original footprint at both detail levels and below the 2.62 m top. Corrected feet and inspected boxes-1 and terminal-1/2. Discarded one camera inside a solid. Model audit (476), translations and tsc passed.
- Terminal-2/3 showed inconsistent GPU elapsed readings (one average of 21.40 ms alongside 59.97 fps). Reproduced slow readings without a torch (tbench-0, 57.07 fps at dockend). Runs without fog, shadows or post all sustained 59.8–60.1. Kept the effects on, tracked distinct render versions, added query distribution, 25/50 ms frame counts and configurable warmup. With 98 frames of warmup and 163 samples per camera, tbench-5 and tbench-6 were stable with and without a torch. Dockend averaged 6.33 and 6.13 ms GPU respectively with no frame over 25 ms. The earlier spikes remain unexplained and should not be inferred from the steady-state numbers.

## 08:56 UTC · Coal stage and freight wagons

- Fit all 29 boxcars, 12 coal wagons and four tubs. Retained the authored distribution of slide-open doors. Adapted the bogies for a short two-axle frame and moved all free axles onto matching rail centres. Added spur supports from the prop layout for parked vehicles and kept the same level, height and door data.
- Compared haul-0 with rolling-1 and hauls-1. The folded sheet stayed shut even with the door frame open. Attached it to the door and recessed the timber inside, then checked rolling-2 and hauls-2 under torchlight. Reviewed angular coal loads and wheel contact in coal-1 and stack-1 across three levels. The moving crossing still has the old barrier model. Both LODs remain inside the 45 footprints, and typecheck and the 492-model audit passed.

## 09:02 UTC · Street and freight clearance

- Extracted the live placement context so that `npm run check:placements` exercises each storey, blueprint and repeated unit with the actual client choices on every campaign and sandbox. Recorded both level-of-detail envelopes, rail supports and other rendering paths in placements.json. Kept the full canopy extent in the report and separately check rigid vertices within 1.94 m of grade, with 2 mm tolerance.
- Resolved inconsistent heading conventions, clearance at the mirrors, a misplaced narrow counter, a radio, two tree varieties' lower limbs and uneven pallet subdivisions. Fixed the 2.977 m excursion of the relief truck at the ch3 depot. No changes to map data.
- Typecheck, 492 asset checks, 28,179 vegetation samples and 3,374 prop units of 208 designs passed. Visually confirmed the turning space and pavement in roll0/dispatchend and fendercam. Legacy rollers, roadside debris and service hardware still visibly clash.

## 09:13 UTC · Roadworks, level crossing and parade choreography

- Replaced the five legacy moving barriers. Used the coal line bogie and rolling stock, the freight container kit, a new Meadow Fuels tractor with turning axles, a crashed Pinecone lorry carrying the chapter’s bed frames, and a marshalling float with its own worn fibreglass park mascot mould. Attached two chase-light circuits to the actual vehicle, removing a second simulation of its progress.
- Kept the original 3.2 s / 1.2 s travel, direction, trigger and authoritative mask. Tied the receiving surfaces to the same route. Landed the freight wagon beside sleepers and the vehicles on steel plates. Replaced the original vertical path through the bridge with a travelling overhead trolley, spreader and tensioned falls. Painted parts carry a packed two-coordinate ID so signs and material weathering stay fixed on moving surfaces.
- Compared roll0 and roll1, exit-1 through exit-4 (initial underside lacked detail), mascot-1, prom-1/2, r1-cars/rail/float and r2-cars/back/rail. Caught the changing company on the moving container and the bridge clipping in r1 and visually verified both fixes in r2. 1,248 × 702 roll1 reported 60 FPS, 5.74–6.79 ms GPU over 30 samples. The bare cylindrical tanker and floating lever still detract from Meadow Fuels.
- Typecheck passed. 501 models and 3,389 placements passed. New regression exercises five live rigs for 267 poses each, reads back packed matrices and paint identity, checks spins against distance, overhead clearance, restores and instant seeks. These headless pose checks complement the visual review.

## 09:17 UTC · Cycles and measured dressing priorities

- Replaced the bicycle, tricycle and kick scooter, used 194 times. Studied the torch on the street in bikes3, the close assets in bikes1 and the light mesh in bikes2. Adjusted the termination of the brake cables, rim segmentation and the luggage carrier in bikes4/5.
- Added `npm run survey:dressing`. This captures the true results of the chapter’s furniture and street-clutter callbacks, with transforms for revisiting the spots. Linked models are reported separately from static material batches. Typecheck passed. The initial nine-world survey recorded 6,948 item calls over 120 designs and 4,710 linked to the new models. Of the 2,238 others, cones (587), planters (166) and road barricades (155) are conspicuous priorities. These counts cover the item scatter system, not all geometry.

## 09:21 UTC · Roadworks and retroreflection

- Added two postures for the hollow safety cones, an A-frame barrier with chased tape and lens, fluted metal bollard, and a hydrant with cap chains. The projector and remote torch contribution includes a narrow return lobe for the beaded tape.
- Inspected cones1 through cones5. A barrier taller than the intended furniture clearance got substituted, so I shortened the folding legs to fit and recovered the same slot at sitebar. Tuned the return so orange and pale strips stay distinguishable. The same 134 × 116 crop on the ch2 barrier averaged intensity 73 / 255 with the torch off and 108 on, under 0.5% near-white at full beam. Five assets passed the two-distance geometry checks. Typecheck and check:dressing passed.

## 09:24 UTC · Urban and indoor planting

- Replaced four solid placeholder silhouettes with curved fronds, flower stems, broad blades, lipped concrete/wood beds, ceramic pots and mulched earth. Separated rooted leaf instances from their rigid planters. Typecheck, dual geometry checks and the 28,179-sample vegetation check passed.
- Looked at raised0, raised1 and raised2. The same night bed, daylight hedge, indoor corner and clinic palm now read as individual planting in their own containers. The indoor pot is still dark without a torch. Traced the conspicuous floating sleep letters across the road to the old wall graffiti strokes.

## 09:33 UTC · Handwriting and rain damage

- Removed the floating bright sleep glyphs on the street. Seeded pressure variation, overspray, runs, pigment losses, handprints and chalk are generated in a compact level sheet and rendered through the same light and erosion path as the floor. Added a wall mode to the placement survey and translated the inscriptions by phrase.
- Inspected scrawl1–5 including all eight street designs, English and Traditional Chinese with the light on, raised1 vs scrawl1 at boxbed, and six repeated positions in shelters. The close views revealed writing over two curfew bills and nearly white chalk on pale plaster. Claimed those notice panels in the room builder, limited repeated words, darkened the chalk, and saw the bills clear in scrawl5. Corrected the repeated choice of secondary curfew notice seen there as well.
- The six scrawl5 views ran 59.95–60.19 fps, 6.08–6.68 ms GPU over 27 frames each on the reference system. Type checking, locale, dressing and Chapter 1 draw order passed during this iteration. Full occlusion bake remains pending.

## 09:46 UTC · Postings, fixtures and the second floor

- Made a run of municipal posters, art prints, clinic notices, portrait and landscape signs, name plates and direction arrows. The flyers are triangulated on a pressure-warped sheet with curled and torn edges. Their text and illustrations come from the shared label press. Mounted the fixtures on actual wall faces and reused the utility clock. Matched the WARD 3 and ER direction test to the existing nearest label search.
- Counted 1,042 overhead sections in the first wall survey. The close views exposed a pipe across an exhaust, a switch under a dispenser and a cabinet through the crash rail. Added a per-face height limit and offsets around existing switches. This left 728 sections with 163 paired returns and 170 self-contained spans, the rest continuous. Checked the corrected joints and clearances in reserved and gather1–3. The placement survey covers all eight maps plus the testing room.
- The older opening rule did not select any curtain positions. Installed 30 floor-supported privacy frames beside hospital beds, kept inside their existing collision boxes (25 mm minimum clearance), with two hanging arrangements. Folded-screen, bed-bank, hallway and side views in bedgallery and gather1–3. The old cart is still conspicuous in divider.
- Type check, locale, model, placement, dressing and Chapter 2 order checks passed during development. The last Dreamwell print change is visible in gather3/reach. Short torch repeat at three positions measured 60.0–60.2 fps with 5.47–6.79 ms GPU.

## 09:53 UTC · Triage, records and cleaning carts

- Rebuilt the treatment cart, mobile ECG unit, files, linens, clinical waste and supplies, infusion stand, medical cylinder, mop station, caution sign, counter boards and cooler. Reused the new wheelchair, gurney and clinic bank models for the narrower corridor items and the slatted bench in the mall.
- rounds0 vs rounds1 show the same carts and seats, with rounds2 and rounds3 for the smaller pieces. Studio crops in carts1/2 prompted a switch from puffy cushions to sewn towels on the trolley (18,584 to 13,180 close triangles). Fixed the label error spotted in cleaners/form-sterile in dispatch3. 584 models, type and dressing checks passed before the last label adjustment, then checked that mesh at both distances again.
- The 25-frame o2 sample dipped to 55.95 fps, so I repeated three live map cameras with torch, 106 warmup frames and 187 measured frames each. rounds-perf gave 59.52–59.82 fps, CPU p95 2.1–3.0 ms, GPU mean 6.10–6.90 ms and frame p95 19.2–19.7 ms. Four of 561 frames exceeded 25 ms, none exceeded 50.

## 10:04 UTC · Library, pharmacy and retail runs

- Built a 2048×1024 press for 64 shop labels and 64 spine designs with bilingual titles, price tickets and file strips. One textured finish handles all of them. A deterministic edition shift keeps adjacent cases distinct. Nine inventory families with three stock layouts each share instanced near and far models. A tilted book reserves a taller upright neighbour. Each shelf uses the original collider and mounting location.
- Inspected stock0, stock0b, stock1, racks1, aisles-zh and books2. In the longer torch test at 1440×810 (73 warmup, 164 observed frames) the five EN/zh-Hant matched locations rendered at 59.81–60.00 FPS with 7.04–8.19 ms mean GPU time for the zh-Hant run. Captured the 48 m library sightline, desk-height details in the ER and an upper concourse.
- Type checking, translation coverage, 611 models, placement checks (3,571 prop sites) and the chapter 1 draw-order audit passed. The rerender after testing fixed repeat titles on one shelf. Merchandise still shares pack shapes and the fairly orderly runs reflect a recent evacuation.

## 10:11 UTC · Walkable displays and Dream Shop

- Added library wall cases and loose volumes, rail-mounted shirts, sleepy stitched rabbits, toy trains and blocks, helium balloons, preserves and pies. Reused the original wall and obstruction tests. Tucked the sleeves to bring the rail depth from 849 to 455 mm.
- Built a calico tailor's form and two poses of the Dream Shop display with resin head, separate fingers and pinstriped nightwear. Reviewed runners0/1, wallparts1, showroom0–3 and waxworks1. Changed the angle at the wrist and replaced broken piping after comparing the cuffs at arm's length.
- Confirmed an intermediate build with 624 models and both detail levels, 3,577 placed props, dressing, type checking and draw order for chapter 2. Checked the corrected seams again in close crops of tagcheck. The alignment and labels on the Dream Shop podium are decorative.

## 10:23 UTC · Live silver in the Mirror House

- Replaced 14 painted bulkheads with 326 individual silvered panes, warm and failed bulbs, joinery, bevels, a dark glass back and shared gilt frames. A masked screen-area test selects up to two planes, mirrors the eye, crops the projection and clips to the polished surface. A weak map shares reflection frusta with the instance and crowd renderers. A separate render layer uses the same animated figure, equipment and stance logic for your own reflection as teammates see. No extra player entry or duplicate sounds.
- Reviewed glasses0b, leaves1, glass1, glass2 and self1/2. Thinned the oxide, excluded faces through walls and retained mirrored bodies outside the main camera. The dev-only --mirror sequence joined a private chapter 6b room. The body stayed on its private layer. An active walker behind the eye was visible both in the silver and in the direct view after turning around.
- mirror-on/off/low at 1440×810 over 131 measured frames after 70 warmup. Four inside views measured 59.20–59.69 FPS with 11.43–13.45 ms mean GPU for two reflection slots, 10.22–12.12 ms on low (one slot) and 6.50–7.17 ms off. Outside the solid north wall all three have the same pixels and 179 draws. No infinite recursion. The far and secondary surfaces in a reflection use the dark backing.
- Type check, 627 models, 3,591 placements, 2,729 horde animation comparisons and the new projection/clipping checks passed. The chapter draw audit found 96 skyline overlaps at 30.8 m, investigated next.

## 10:25 UTC · Nine-floor skyline

- Isolated the 96 chapter 6b coplanar pairs to bottom faces wholly inside the larger tier beneath each of Dreamwell's stepped floors. Suppressed those hidden polygons. Individual mesh and chapter 6b draw checks now pass. Compared sky-fix/nine against the identical saved camera in beyond-5. Only 180 pixels changed and maximum channel delta was 6/255.

## 10:33 UTC · Material and structural variation across the districts

- Replaced 132 plain columns and piles with tile and handrail assemblies, enamel and chrome, fluted stone, masonry, bolted timber, Mirror House sconces, gothic arches, jointed concrete, parking crash guards and reflective numbers. Consolidated garage numbering into the two shared LODs. The bounds and rendering paths use the same roof and canopy lookup. The highway pump island had a gap of about 1.2 m above the posts.
- Inspected 20 fixed torch-lit views in column0 and column1, isolated pieces in piers1 and the second parking level from 14.3 m in towers0/level2. All were readable. The old clock tower covers the support in the middle of the plaza. Next pass will address that tower.
- TypeScript, 641 generated model entries, 3,723 placement checks, dressing, light grids and chapter 2 ordering passed. The timing samples during art iteration are short and unsuitable for final benchmarks.

## 10:38 UTC · The plaza and fish market clocks, Dispatch Tower

- Modelled dated clock faces stopped at three with a concentric minute track, Roman dial, tapered hands, standing-seam roofs, fanlights, louvres and masonry. The plaza base serves as the solid pillar and a four-sided public noticeboard. The roof piece at the fish market uses the short version. The offshore signal tower has inclined glazing, balconies, aerials and a backlit localised name. Kept the flashing mast at the original world position.
- Reviewed towers0 vs towers1 from street level and above, plus close captures in port1 and portZh. Both clocks and the flashing beacon read from the route. The camera behind Dispatch is outside playable bounds and sees the underside of the distant city. The large studio subjects disappear into the turntable's short fog range. The game cameras look correct. Follow up on the studio.
- 645 models, 3,723 placements, type checking, first map draw order and both languages passed. All changes remain client-side.

## 10:40 UTC · Match the inspection stage to the subject

- Studio camera orbit now controls backdrop, far clip, near clip, ground range, shadow target and receiver bias. Casts use the game's real materials and depth pass. The studio can back up for an 18.8 m tower without the model disappearing into fog. The narrower crop recovers fine self shadowing on figures and equipment. Gameplay retains its original 29 m orthographic radius, 10 m lead and full bias.
- Compared port1, studioRange and studioLit across six subjects. TypeScript passed. Compared towers1 and towers2 in the map camera. towerstreet and oldfish were byte-identical. Of 1,166,400 pixels in island4, two changed with peak channel difference 5/255.

## 10:47 UTC · Cast dividers and public works

- Replaced 220 plain, wire and cotton sack barrier placements. Recovered map intent where identical striped blocks stood for the roller conveyor, flume, vat railings, auction ring, bike stands, ploughs, queue and horse-jump wings. Moving landings still go through the existing berth modules. Removed the superseded fallback builds.
- Reviewed fourteen matched field angles across all maps and the standalone set in blocks1. First captures (barrels1) showed a straight gap between stacked bags, a false opening in the auction ring and grain running across planks. The next set (barrels2) closes the joins, aligns the grain and preserves the central entrances. TypeScript, 660 models and 3,943 placements passed.

## 10:50 UTC · Pressure glazing and observation windows

- Replaced painted bars and white glints with three frame assemblies and a depth-tested two-sided film that responds to incidence, environment, torch beam and condensation. All panes share a translucent draw. Glass placement reads the existing prop geometry and takes no part in sight checks.
- Inspected panels1 in the ward from both sides, plaza stair, beach and two aquarium halls. Toned down cyan speckles on the first tank film. The submerged area still uses old scenery and needs rebuilding. The mall stairs are unusually bare. TypeScript, chapter 2 ordering and 3,962 placement checks passed.

## 11:07 UTC · Water behind the glass

- Filled the four recessed aquarium walls in chapter 6A with 52 sand, rock, kelp and coral beds, 18 mapped reefs and 61 groups of swimming animals. The shark tail, ray wings, fish, suspended matter, bubble streams and kelp move with the shader clock. Warm light attenuates at depth. The water-to-air reflection samples a procedural pool, not a second render. Added frozen-time sequences to the review tool.
- Inspected panels1, marine1, shark1–4, reef1–6 and sweep1/2. Lowered the water plane under the slab, buried exposed stems, varied the foreground and replaced the flat bright surface with moving waves. The matched tankRoom, reefHall and tunnelA runs (seaLong, seaLate, 1440×810, 180 frames each with hardware timing) gave 59.1–59.5 fps initially, 59.7–59.8 fps in the torch-lit rerun. GPU means 6.49–7.11 ms in the latter.
- Added `npm run check:aquarium`. Sweeping the placed models through 144 headings with full tail or wing excursions found a ray extending 12 cm past its visibility box. Expanded the bounds and verified all 31,961,952 point samples including both levels of detail. At least 83 cm from the glass and 32 cm from the waterline. Fixed a 3.5 mm offset on the low glass rail discovered during model validation. Typecheck, 674 models, 3,980 prop placements, 1,190 light sources and chapter 6A draw order passed.

## 11:11 UTC · Grounded storage and process vessels

- Replaced 30 upright storage props with six plate, jacket, ladder, service and manifold assemblies. Sampled the full footprint for slab clearance. The low versions stop at 3.778 m beneath the lab or service ceiling. The original story plates attach to welded standoffs.
- Reviewed tanks0 vs silos1 and silos2–4 in both torch and area light. Added a return bend and rotated tall ladder cages into the unused corners, reducing their maximum high overhang from 645 mm to zero. Typecheck passed and the two-level placement sweep now covers 4,010 props, with no vessel overhang at any height.

## 11:16 UTC · Freight siding, Tanker 13 and Meadow Fuels

- Seven new profile and livery combinations place 20 rail tankers and one road trailer. Welded heads, ladders, hazard panels, suspension, dome walks, underframe and landing legs distinguish the rigs. The hero car carries its number even at distance. Kept the translated nameplates. Inspected tanks0–2 and kettle1/2, compressed road bogie and head detail in tanks-far. The trailer is 39,634/8,012 triangles.
- Inspected chapter 5A handbrake travel at multiple times from two sides. hitch1 exposed a nose-first approach. Reversed the tractor's facing and signed wheel rotation, leaving the actual route, landing components and timing intact. hitch2 and hitch-close show it backing up to the trailer. Extended the five-gate regression to test wheel spin against world motion and enforce the tractor's direction. Placement tests passed with 4,031 props, typecheck and all 687 registered models passed.

## 11:20 UTC · Roundhouse and depot line

- The four mapped dead steam engines now have individual road numbers, cast fronts, cab and superstructure, pipework, spoked drivers, counterweights and side rods. The chimney clears the slab and the wheel flanges sit at the same rail datum as the adjacent wagons.
- tanks0 vs shed1/2 and iron1–4 showed the open ends of the curved cab roof. Capped the ends, added ventilation louvers and enclosed the underside. Brought the distance variant down from 12,154 to 8,190 triangles. Typecheck and 4,035 prop placements passed. The three torch-lit yardperf runs reported 59.89–60.02 fps, 5.71–6.92 ms mean GPU and no frames over 25 ms (120 samples each).

## 11:39 UTC · Working controls and vapour

- Connected Stock pivots to existing objective IDs and paired quest state. Thirteen control designs cover 58 placed mechanisms including every split switch, with sampled partial travel, reset, a grounded illuminated signal and translated plaques. The big wheel, cap chain, slotted interlocks and fuel-counter rollers are generated geometry. The pump marquee now has rear brackets.
- Replaced flat lavender fog discs with a lit, advected spray using the same procedural turbulence and light sampler as the other plumes, retaining nozzle anchors and per-room lift bounds. Added a wet film with an irregular edge for the leaking flanges.
- Inspected switch0 / switch1, switchstage, throw1, pump0 / pump1, fuels, hydroThrow, plates-zh, power0 / vaporA, vaporSeq and runoff. In the last three lamp-on views the 90-frame samples yielded 59.74–60.00 fps and 5.77–5.99 ms GPU. Frame captures of the full throw use a stepped viewer preview. Runtime still takes states from the existing game.
- Typecheck, translations, 704 models, 4,097 placement checks, light grids, ch3 draw order and chapter 5 progression passed. New check:controls covered 3,686 positions and 6.38 million transformed vertex samples including both levels of detail and return to rest.

## 11:43 UTC · Interlocking rooms

- Framed the shuttle and float ignition key, Morning Bell lever and stand, ship's bell, and six numbered five-lever banks. Stations are assembled in 2 m bays to fit four, eight or twelve metres. Switched the first chapter starter to the side where players approach the shuttle. No collision or objective edits.
- Viewed box0, box1, keys1, box3 and tenders, including the back of the shuttle and contrast in two signal rooms. The shuttle shell's dashboard and glass still need a pass. Fixed a generator name clash before recapturing. Typecheck, 713 models, 61 control sweeps, 4,106 real placements passed.

## 11:50 UTC · Emergency supply and rooftop plant

- Replaced 15 block generators, the battery racks and the tunnel pump. Wired the cap and drain wheel to the actual objective state, retaining the amber beacon. Local fixtures and nozzle positions transform with the full placement yaw. Rebuilt 17 roof units in four sizes using the animated rotor, guard cage, disconnect box and formed return duct.
- Inspected power0, standby1, cabinets, duct1 and ductMotion at three fixed times. Typecheck, 5,014 stepped control poses, 720 models, 4,143 placement checks. Level-view sequences keep the camera fixed to separate blade motion from movement.

## 11:57 UTC · Fog banks and field kitchen

- Replaced the three sizes of Sweet Dreams installations with dispensers and optional rows of reserve receivers. Generated nozzle positions and plume axes in the same frame. Check:controls covers all 27 active jets including the five-outlet roof array, the five damaged flanges and one warm, slower-drifting steam source.
- Built an enamel stockpot and ladle, range and serving trolley for the mall. The first view was too dark to see the contents. Added a physical lamp above the counter, gave the light grid a downward shade mode and reduced distant dish interiors. The lever test also asserts all current control types actually have a renderer. No server, collision or map edits.
- Inspected vent1/2, fogStage, pots1–5 and rangeA–D. Last four 60-frame samples without the flashlight produced 59.76–60.01 fps and 6.51–7.84 ms GPU. The far model is now 8,256 triangles under the 8,500 ceiling. Typecheck, 723 models, grid lights, nozzle and 4,159 placement checks passed.

## 12:15 UTC · Road signage, beacons and public optics

- Rebuilt road signs and signals with eight localized weathered enamel plates, trimmed retroreflection, visors and a synchronized amber flash. Map placements now have individual civic, railway, radio, platform, airfield and weather station assemblies. Added bolted bases and articulated coin viewer geometry.
- Studied posts0, lightpost1, cycle1 (three phases), streetzh, posts1, posts-zh, pole-stage and girders0. Adjusted the east promenade viewer toward the coast using an eye-height reverse view. Verified the pedestal and beach/sea composition again in viewfix.
- Passed typecheck, i18n, both mesh levels (735 models) and the 4,206 prop placement checks. No simulation changes.

## 12:20 UTC · Steelwork and weathered skylights

- Surveyed all 17 truss spans. Replaced open-ended diagonals with six families of instanced structural bays. Added lapped timber, plate connections, twin flanges, cable droop and explicit height limits at fascia and canopy joins.
- Added framed glazing with salt, lip grime and specular response to all three atria. Reused the transparent architectural pass, included a raised clerestory at the Nap Pavilion and broken panes over the food court. The plant wing's upper walk is kept open.
- Compared girders0, girders1, skylights1 in Chromium. Eight glass roof cameras ranged from 58 to 60 fps in short 20-frame samples. Type checking, module geometry and ch2 draw-order check passed. The chopper still crosses the mall grid. Next cut out that bay, rebuild Larry’s crash and inspect the joins.

## 12:24 UTC · Larry and the food court

- Paired a cut-out in the actual broken roof grid with a compound curved rescue-news helicopter. Added a buckled carrier, a painted tail group, drooping rotor, wraparound windows, snapped skid, camera pod and blink on the same world-space timer. An air handler, glazing and a torn door now occupy the original blocked cells.
- Compared the same eight below, side and overhead cameras in news0/news1 and checked larry in the studio. Added folded purlins at the points where the hull rests on the torn opening. Added crumpled ducting and checked again in news2 with the player flashlight (58.7–60.6 fps in 24-frame samples).
- TypeScript, 745 model checks and 4,207 cross-map prop placements passed. The overhead shards reach into the second broken bay. The rigid geometry below 1.94 m stays inside the collision footprint.

## 12:30 UTC · The final sleep campaign

- Replaced the sticker-like Snoozle roundel with a deterministic landscape poster. Paired a moonlit hillside and layered fleece with printing seams, edge runoff and bilingual graffiti. Fitted all 11 signs with working-light and service frames. Rebuilt Forty Winks with a double crescent and swept phosphor strokes. Power still comes from ROAD BLOCKER.
- Added --step to the named-camera runner for matching positions on opposite sides of a quest. Compared posts0, nightlight0, hoarding1/2, sleepzh, sleep2zh/3zh and winks1/2. Opened counters in the Traditional Chinese warning after the first spray pass obscured them. Corrected foreshortening at sharp bends on the motel text. Confirmed power transition in the day scene from the same camera.
- 4,218 metered placements passed. Typecheck and i18n passed. Reused the script translation 夢泉 to align new decals with established Dreamwell copy.

## 12:35 UTC · Working waterfront

- Replaced a single slab-like watercraft look with three trawler lengths, a low passenger ferry and two loaded barges. Built waterlines, swept hulls, rigging, cabin variants, deck gear, nets on winches, rails, worn fenders and hatches. The studio and dock shots revealed obscured markings and overly blank passenger windows. Moved numbers to the gaps and added seats, blinds and hatch details.
- The original ground test caught the keel below grade. Kept the dry floor check and added water-only coverage of the entire footprint, exact 407 mm draft and clearance for both extremes of the animated sea. 4,230 placements at two resolutions, all 12 wetted hulls and TypeScript pass.
- Inspected harbor0/1/2 and boats1. The eight short harbor2 samples were 56.95–60.05 fps with 5.28–6.43 ms GPU averages. All vessels remain tied to the original map positions.

## 12:41 UTC · Night birds and festival lights

- Rebuilt the seven flock placements with sleeping and awake ducks, pigeons and coastal terns. Combined layered plumage, a continuous throat and breast profile and independently timed glances. Aligned the pigeons with the ridge cap instead of the sloping roof. Shared vertex motion in the shadow and world passes.
- Replaced the round dots with copper-capped ribbed paper shades, catenary approximations and paired cords. Fixed floating poles by accounting for the elevated carnival placement convention. Water piles pass below the trough.
- Inspected seabirds0, bird1, birdstage, bird2 at three times, birdstage2 and 12 lantern1 camera angles from the canal to Main Street. Typecheck and both resolutions of 767 models passed.

## 12:45 UTC · Dock lifting machinery and phase review

- Resolved four complete rectangles from 16 individually colliding pillars and the nearest water survey. The original 32×16 m container trolley and three boom positions now have box trackways, caged ladders, pulleys, cabins and hoists. Coordinated the flash with the original warning lights. Inspected harbor0 and crane1/2/3 from the pier, stack yard and overhead. Replaced a blocked inspection camera to confirm that the trolley, winch and hanging frame meet. Typecheck and all 4,246 placement checks passed.
- Mid-development review requested by the user. Keep all completed work and close this environmental pass. Baselines and research are in place. World materials, daylight and night lighting, characters, equipment, procedural models and campaign coverage are playable and will receive a gameplay-focused pass in Phase 9. Phase 6 combat, reactions, motion and camera feedback now take priority, followed by audio in Phase 7 and interface in Phase 8. Full visibility bake and populated profiling in Phase 10, multiplayer and regression audit in Phase 11 and final matched media with sound in Phase 12. Evidence already collected is developmental until repeated against the final build. Smaller props including loader0 and transit equipment return only after the major systems.
- No remote git, merge, publish or deploy actions.

## 12:56 UTC · Phase 6 · atmospheric combat effects

- Added `review:realism -- fx0 --encounter=all` for 18 actual game frames from the private Testing Room with fixed update stepping, including two incoming server hazards. Saved the legacy effects (`fx0`) before replacing them. The scene still uses the old HUD, first-person motion and stars on direct hits.
- `realism/soot.ts` traces optical depth through four turbulent volumes at startup. New premultiplied WebGL2 instancing in `aerosol.ts` and a bounded simulation in `suspension.ts` integrate hot gas, self-shaded plumes, pressure dust, sparks with shutter trails, burning pools and acid with the level light map. Four transient emitters at most can illuminate PBR materials.
- Inspected `fx1` and `fx2` (blast,fire). Pulled back the overexposed initial gas and moved the flame bases up into irregular glowing embers after seeing a flat clip line. Typecheck and `check:effects` passed. The latter forced 14,573 particles through a capped pool while keeping all 3 fires and 5 acid patches legible in the instance stream. M3 Pro Node baked soot in ~48 ms. Final browser performance measurements still pending.
- Light spill is local and height-limited but these extra sources have no shadow maps. Smoke uses advancing projections and cannot represent arbitrary volumetric intersections.

## 13:00 UTC · Phase 6 · surface contact

- Read PlayCanvas's CPU backing stores without retaining a second copy of the world. A cosmetic projection checks a short span around the existing endpoint against the culling bins, static prop transforms and ground, and resolves a surface finish and normal. No targeting or collision changes. The ground lives outside the culler, so the first attempt missed it. Added an explicit test against both floor streams.
- `check:effects` covers the Testing Room wall, bare floor, elevated wood, the irregular face of a rubber tyre and an empty-space negative. Two headless Chapter 5B samples averaged 0.24 ms for a covered vehicle and 0.08 ms for the deck (48 repetitions each in Node). Restored the headless dev fixture for campaign worlds whose posters require Path2D. Browser painting remains native. Typecheck passed.

## 13:04 UTC · Phase 6 · impacts, sparks and fragments

- Replaced the old star and sphere pools with an instanced shard and feather pass, tapered streaks, surface-specific marks, splashes, light returns, knocked-off material and vapor. Special encounters keep their authored effect lifetimes and hues through adapters. Airborne novelty items use the carried models. Removed the exported star mesh.
- Captured `fx3` (all 18 views). The initial hit smoke hid the victim, flecks were too large, and the flash still looked like an asterisk. Reduced these, generated a turbulent flash, and inspected `fx4` (hit and wall). The wall retains a ragged crater under the torch. Reactions still have the old arm fling and instantaneous disappearance. Typecheck and effect regressions passed.
- Contact effects are client-side. At this point peers see the same travel and muzzle cues but lack an authoritative list of victims in the shot event.

## 13:08 UTC · Phase 6 · accepted contacts and directional flinch

- Kept all existing hit testing and authority. Extended the optional end of `shot` with one packed integer per distinct accepted zombie. A miss keeps its previous length. The server adds the information at the damage call sites after normal, armour, piercing and swing checks. Shot remains before death, with no extra messages per tick, new client claims or sandbox commands. Old clients still read their original tuple indices. Peers reconstruct impacts from current body poses, with a fallback for interpolated weak spots. Multiple pellets on one victim group into one peer reaction.
- Gave the body, neck, eyes and hands a damped impulse in the target's frame. Inspected the `react0` sequence showing one survivable hit and one lethal shot. Still needs a weight-bearing collapse and treatment of corpses.
- `check:contacts` used a real local server Room with two fake socket receivers. Confirmed the optional payload and rejection checks including the shot clock's intended jitter tolerance. `check:rig`, `check:horde`, typecheck passed. Live browser pair verification pending.

## 13:17 UTC · Phase 6 · contact-driven collapse

- Replaced the disappearing tumble for humanoids with a local 90 Hz constrained skeleton, projected back through the animation rig. Takes the actual displayed pose and the recent directional contact, checks world obstructions and floor heights, settles the shadow, and pools up to 18 bodies. Actor IDs seed gait and loll for each peer. This is cosmetic, with no new collision or hit areas. The Snorer roll and nonhumanoid poses have their own paths.
- Inspected the 19-frame `react1`, `react2`, `react3` Testing Room runs against `react0`. Adjusted knee flexion, wrist and boot contact, skull constraint and soft cloth contact. The 76-trial test's fraction of vertices more than 3 cm low before cloth compression fell from 1.72% to 0.47%. Some accessories still flatten, and a radial collision envelope cannot match every stair or nearby piece of furniture. Differences in interpolated starting poses and nearby obstacles can still change a fall across clients.
- `check:collapse` measured 3,107,396 posed vertices, 19,165 frames and identical final transforms at 30/60/144 Hz, with exactly one contact per trial. Typecheck, horde, contacts and rig passed. Verified the shader in the actual game using Chrome.

## 13:22 UTC · Phase 6 · first-person motion and comfort

- Replaced independent run oscillation and random camera shake with a distance clock, planted weight, analytically damped springs, lag on lateral turns, crouch, takeoff, landing, exertion and directional injury. Preserved collision, shot origin, aim basis, gameplay recoil and FOV. Teammates use the same distance clock for steps and play a torso reaction when hurt.
- Added full, reduced and steady motion (respecting the initial OS preference) and independent flash reduction in both settings panels, with zh-Hant localisation. Reduced the pulse footprint, especially at the front of the close view.
- Captured actual Testing Room play at a fixed update rate. In `gait0`, `gait1` and `gaitStill` all 19 sampled movement positions agree within 0.01 mm. Inspected the change of direction, fall, recovery and contact frames. The old jump barely affected the hands, the new landing deflects shoulder and camera separately. Steady camera shows zero extra roll and dip.
- `check:carriage` passed at six rates, 30 to 243 Hz with 12 steps and worst matched displacement below .003 metres or radians. Typecheck, rig and i18n passed. The UI treatment of injury is still the old pink wash at this checkpoint.

## 13:29 UTC · Phase 6 · directional injury, contamination and sight picture

- Reworked impact, low-health and chemical feedback. The short directional arc follows the source as the player turns. Chrome recorded 0.385 then 1.075 radians following a 0.69 turn. Peripheral contrast and detail fall under stress while the reticle stays clear. Thinner sights and a differently weighted lethal marker replace the heavy outlined cross.
- Inspected a real walker hit and real Puffer detonation in `hurt1` and `hurtLow`. The poison looked like printed leaves. Replaced the repeated stamps with a continuous liquid field. Its colour and normals drive both foreground residue and world refraction, with settling runoff. Checked `hurt2`, `hurtLow2` and `hurt3`. Both full post and `?post=0&dim=1` show the status in the same four-second window. Reduced motion limits the pulse and runoff.
- Typecheck and effects tests passed. Generated coverage was 64.23% with the centre clear. Occlusion is an artistic approximation to the previous wash, with the same gameplay duration.

## 13:36 UTC · Phase 6 · two-client combat and rescue

- Extended the local Chromium tool with browser input and isolated peer captures. `npm run review:realism -- pair3 --pair` uses two clean profiles, real button clicks, two WebSockets, frozen targets and a live attacker. It holds selected displayed frames for inspection. The server stays live. This is a functional check, not a concurrency benchmark.
- `pair0` showed world light without the teammate's burst. Fixed the short-lived effect on visible carried and mounted equipment and shared the recoil and recovery curves. `pair1` caught the downed avatar face down with invisible equipment while its own movement and shots were intact. Added a supported seated posture with foot and hand targets, reduced the severe camera roll, and kept equipment and actions present.
- `pair2` and `pair3` passed, including the matching accepted contact, removal, shove, reload, incapacitation, cover from the ground, partner revive, return to 30 HP and live audio with zero guard trips. Inspected both views including a close view of the helper. Hands follow the aid gesture but stop short when the target is at the edge of interaction range. Further pose, face and HUD work is due in phases 8 and 9. Typecheck, horde and expanded rig tests passed (48,387 rig frames).
- Priorities reassessed. Broad effects, camera and peer goals have live coverage. The sound inventory already has substantial event coverage and a NaN watchdog. Keep the event contracts, replace the flat tones and beds, and measure the output at the listener before moving to the interface.

## 13:41 UTC · Phase 7 · stereo recording and mix baseline

- A parallel AudioWorklet captures the game's stereo output into float PCM. Checked continuity against the context's frame indices and observed compressor activity, peak level, channel energy and guard health. `npm run review:realism -- sound0 --sound=reference --width=898` and `stage0 --sound=play --width=960` produced 34.47 and 15.61 seconds at 48 kHz. Neither dropped a sample. The reference uses a controlled sequence. The second recording uses real gameplay on a live server. No mic, desktop capture or sound files are inputs.
- Original mix measured −27.9 and −24.7 LUFS integrated, −3.6 and −3.0 dBTP respectively. Reviewed a spectrogram and the individual segments. In the reference the pavement steps were just 1 dB above the empty bed. Local fire and movement had left-right correlations close to +1 and the post-blast bed was dominated by sustained bass. Acoustic and synthesis references added. The tool now distinguishes sample and true peaks in JSON.

## 13:46 UTC · Phase 7 · first spatial pass and new presentation request

- Added a separate persisted mix for effects, ambience, music, radio and interface below master. Added procedural energy-matched stereo late fields, six reflection probes against the real map and door mask, and stereo direction, delay, occlusion and distance per event. Long sounds follow the listener. Soft overload ceiling and established sanitizers stay in circuit.
- `sound1` measured −26.0 LUFS, −4.2 dBTP. `ears1` sent matching broadband pulses. The left/right lead changed by ±15.6 dB, the wall reduced front energy by 18.7 dB, the sustained source changed sides on turning, global mute went to digital zero. No capture gaps, guard trips or leaked point paths. Typecheck passed.
- New priority at 13:45 UTC. Preserve c2d169c as the four ordinary presets. Establish a lazy presentation boundary on the existing game loop before continuing the new audio content or interface. Keep room rules and all gameplay common.

## 13:57 UTC · Optional Realistic quality · lazy presentation graphs

- Recovered the original renderers, models, uniforms, voices, foley, visual effects, UI, world builders, and eight visibility tables from `c2d169c`. Source under `client/src/classic` imports existing shared utilities. One `main.ts`, lobby, settings control, network client, hit tests, state, progression and server. The dynamic entry points import their own CSS and all presentation-specific dependency graphs. No preset on the wire.
- The existing quality select now runs Fastest, Fast, Balanced, Sharp, Realistic with the last option described as “slightly more detail”. Sharp for new players on all devices. Retain the numeric caps, custom scale and previous saved values. Store the presentation independently. Live resolution changes in Classic. Switching graphs uses a page reload to retire the whole WebGL context, entity pools, audio processing and listeners. Preserve the unsubmitted lobby form in this tab only. Pending or active games stay connected while the player decides, until an explicit reload-and-leave action or return to lobby. Reselect the current class of preset to cancel.
- Typecheck and translations passed. `quality0` desktop and `qualityzh0` emulated touch 409×862 at DPR 2.625 passed bidirectional reload, in-room warnings, cancellation, continuing snapshots, form restore, resolution and saved-settings checks. One WebGL game context, no AudioContext until joining and one thereafter. No requests for enhanced modules in Classic. Found the old lobby's new-room section overflows narrow screens, to address without changing its design.
- Inspected `classic01` and `enhanced01` in private gameplay. `mixed01` and `mixed03` passed live two-client holds, contacts, kills, shove, teammate reload, infected attack, downed cover and revive with each presentation hosting in turn. `mixed02` was interrupted by a development page reload during test work. Inspected the two perspectives in mixed01.
- `npm run review:realism -- classic-all --classic --compare=before --repeat` exercised the original map builders. All 206 cameras matched the starting transforms. 195 PNGs were byte identical. Ten had a maximum channel difference of 1/255. The remaining camera (ch6a-9) had 45 pixels above a difference of 3, maximum 5/255. Checking the camera harness for the source of those tiny differences.

## 14:02 UTC · Preset isolation · shared snapshot state and production check

- Moved both presentations' roster, player and infected packet handling, held-state tracking, interpolation, action transitions and event lookup into common TypeScript. Gameplay reads these positions and uses identical abilities and hit tests. Actor creation, animation, audio and camera responses stay in their respective modules.
- Added `npm run check:presentation`. It builds production in memory and rejects eager presentation or cross-presentation dependencies, including scenery generators. The first audit reported 377.6 KiB gzip in the initial JS and 759.0 or 1,143.3 KiB on the respective dynamic paths including common deferred dependencies. Visibility tables are deferred separately.
- Fixed layout of the room form at narrow widths and verified in `qualityzh1`. Checked `classic-pair`, `mixed04` and `mixed05` in Chromium, plus typecheck, contacts and horde. Classic camera checks now use the viewer's own explicit perspective and fog setup. In a separate, reordered sample the tiny differences changed position and magnitude. No camera drift or scene differences visible. The original complete, sequential comparison is the baseline for reporting.
- Continuing the remaining Phase 7 work in the enhanced graph. Mixed-room boss, quest, pickup and transition exercises plus production load, memory, performance and recordings remain in Phases 10–12.

## 14:16 UTC · Phase 7 · Foot plants, cloth and struck surfaces

- Built a 32 kHz deterministic transient synthesizer, damped resonances, moving bands, procedural sole pressure and grit, two-stage landings, bag and tape, gear sway, impact and collapse. Real map floor/style at the actor's storey, 11 sole materials and 10 contact classes. Player, ally and nearby infected footfalls, including offscreen rig phase, with crowd limits. Classic keeps the checkpoint audio.
- Bounded LRU and a temporary module worker with three-buffer backpressure. In stage3, 147 buffers / 9.72 MB prepared, 0 synchronous renders, 20 infected and 3 local steps, 28 contacts, 16 falls, routes drained to zero. Live attack -22.4 LUFS / -2.6 dBTP. Worker fallback observed in stage2. Bootstrapping and cold rare actions still need scrutiny.
- check:sound exercises 182 distinct takes (100.52 s), clamp, eviction, repeats, spatial paths and room impulses at 32 to 96 kHz. Typecheck and 48,387 rig frames passed. ears2 measured left/right direct contrast 17.5 dB, behind -4.3 dB vs front and wall -18.7 dB after rebalancing sends.
- boots and boots2 detected stale worklet currentFrame reads. Added an isolated sample counter at a second input of the review sink. boots3 reproduced three stale/corrected pairs while the counter verified 1,602,048 contiguous frames (33.376 s), no gaps or clips. Kept both observations in report. Crouching -45 vs running -35 dB RMS on sand. Quality conclusions here are based on rendered signal analysis.

## 14:23 UTC · Phase 7 · Infected calls and exertion

- Added 25 nonverbal performances in sound/tract.ts. Variable fold shape, irregular and alternating closures, airflow noise, five moving mouth bands, chest and nasal resonance with independent contours for jaw, tone, tremor, pressure and aspiration. No recordings used. Replaced old sawtooth voice and growl helpers, common enemy voices and major special tells, including Weeper escalation on torch exposure, horde layers, survivor registers, pain direction and exertion breathing.
- The signal suite caught post-saturation DC offsets. Added a 19 Hz blocker and rechecked 287 distinct takes (206.71 s). TypeScript and production import isolation passed.
- stage4, sound4, calls1 and voices1 are actual final-bus recordings, no counter gaps or clipped samples. All 287 takes prepared in the worker (26,458,752 bytes) for stage4. The calls1 solo has snore -41, groan -30, scream -24 dB RMS. The 24-type sweep includes the quiet types and bosses with dedicated event-driven voices. Controlled -25.3 LUFS / -2.9 dBTP, live horde -20.1 / -3.1. Reduced close vocal levels after this test. Next rebalance combat and make the Alarm presence more legible.

## 14:28 UTC · Phase 7 · Shared combat, equipment and fire

- Replaced oscillator stacks for the inventory with per-event pressure, material, friction, modal and debris synthesis. Synchronized handling to the rig's existing feed curves. Isolated action queues track each actual peer and cancel independently on changes and disconnects. Spent material reacts to the local ground. Reworked flame attack, ongoing combustion, shattering, lures, blast layers and special armour cues.
- 466 seeded takes, 312.84 s of signals, typecheck and production split passed. equipment1 swept all 19 items, sustained and spatial playback, fire, interruptions, reload and release. 2,118,144 reference frames, 0 gaps, -22.2 LUFS / -4.9 dBTP, routes and action queues empty. sound5 -23.1 LUFS / -3.4 dBTP, single-shot body now -31 dB RMS from -41 without raising its peak. stage5 live horde at -19.4 / -3.2 still hot. 459 prewarmed buffers / 39.56 MB, 0 main-thread renders. Plan final balance against an extended play sample.
- pair5 mixed Chromium room compared synchronized impact screenshots and exercised remote reload + recovery with 1 running context on each client and no sanitizer trips. Original HUD still visible in both at this stage.

## 14:36 UTC · Phase 7 · Adaptive acoustic score

- Added original bowed, plucked and muted delay-line strings, beating wires and plates, pulsing drum skins, filtered percussion, injury pulse and sympathetic swells. Bow test music0 produced an almost pure fundamental. A changing stick/slip curve (music1) moved H2 from -38 dB to -7 dB relative to the fundamental.
- Eight chapter motifs plus a title phrase, gaps between statements, four intensity layers with hysteresis, 217 ms audio-clock lookahead, independent threat and exercise cues, down/rescue/goal/results. Replaced the old continuous tension and crowd oscillators. All eight distinct note and timing sequences matched at 30, 60 and 144 fps. A simulated 21 s frame stall resumed without replaying stale events. Typecheck and 491-take regression passed.
- orchestra exposed >1 stale timestamp quantum despite a continuous reference ramp. Report the clock deviation separately from the independent per-sample integrity assertion. orchestra2 isolated music -31.3 LUFS / -16.5 dBTP, 2,561,280 consecutive frames and no lingering music nodes. Rebalanced the quiet opening after noticing a persistent pan. sound6 full controlled -25.1 / -4.9 after rebalancing. stage6 intense horde -20.5 / -6.0.

## 14:43 UTC · Phase 7 · Environmental perspective

- Built eight chapter palettes with outdoor, enclosed and tunnel perspectives, time-varying air, rain, water, wood strain, shutters, grit and machinery. 2,749 actual fixtures and surface regions indexed across eight maps, with floor and door-aware spatial responses. Deferred memory-heavy stereo layers to the worker and capped caching on coarse pointers. Typecheck, 531 takes, fixture audit and production import isolation passed.
- fields1 tested changing the acoustic probes and crossing all 8 atmospheres, then the practice room and muting. 3,393,024 continuous stereo frames, -34.4 LUFS, -15.8 dBTP, ambience mute down to digital silence. stageM running touch emulation with 17 attackers registered 22 steps, 28 contacts, 19 calls, 13 falls. 180 samples at 21,695,616 bytes, all generated off thread. -20.7 LUFS / -5.1 dBTP. No gaps, clips or trips. This measures Chromium emulation on the Mac, not an actual phone. Touch UI clearly overlaps at the right edge in this build. Prioritise in Phase 8.

## 14:46 UTC · Phase 7 · Radio and recovery

- New nonlexical radio under English or Traditional Chinese captions. Phrase breaks from punctuation, one continuous vocal tract over each breath, carrier, dropouts, push-to-talk, interference, source retirement and subtitle-led handover. Chatter conveys urgency. The words are in the captions. 18 new dispatch takes, 549 total, all pass. Typecheck and production split passed.
- dispatch1 showed too much dialogue level and Dot 4 dB above the Voice. dispatch2, 21 s of final stereo, -27.4 LUFS and -13.8 dBTP with Dot/Team/Voice RMS within 0.7 dB, clean abort/replacement and digital silence on the radio mute. orchestra3 centre L/R within 0.52 dB integrated.
- protect1 deliberately sent non-finite samples through four paths. A brief bad compressor output escaped the slow watchdog after the soft ceiling. Moved the tap, guarded the raw output and added a shutdown message to the retired worklets. protect2 contained the two upstream faults, rebuilt after both downstream faults then passed two manual replacements (old AudioContext closed, bank worker retired, mixer trim persisted, 6 guards/10 bindings, output present each time).

## 14:53 UTC · Phase 7 · Event mix and handoff

- Authored an irregular five-beat music box motif, bent steel-reed excitation and register-dependent wavetables for pitched cues, varying engine idle, heavy motor/relay sounds for drawbridge, tram and lift, layered debris and brute warnings, tactile score responses and separate carry, switch and escort details. Same timing and events. Classic untouched.
- event1 55.58 s real output measured -23.6 LUFS / -4.3 dBTP and zero retained positional routes after the sequence. The Brute entrance stood out at -18 dB RMS. Trimmed it and car alarms, prewarmed lift and latch sounds. protect3 passed the fault-injection scenario on touch emulation. sound7 -25.3 / -4.8 and stage7 -20.4 / -4.9 both free of missing, clipped or non-finite samples. Typecheck, trap scenarios, 551-take DSP suite and production split passed.
- Remaining listening review is subjective. Measurements and spectrograms are available, the execution environment didn't deliver audible playback to the reviewer. Retain all generated voice, score, ambience and action sources. Extended campaign capture, volume sliders, cross-mode mix comparison and player UI to follow.

- event2 after trim -25.4 LUFS / -5.9 dBTP. Brute -22 dB RMS, one 2.1 ms synchronous render, 338 made in worker. 2,667,136 frames with 0 gaps, clips or trips.

## 14:57 UTC · Phase 8 · Lobby photography and visual audit

- postcard0 review of 206 current scenes (896x504). Readability is strongest at downtown crosswalk, lamp-lit tracks and first light in the valley. The hospital floor, mall, daylight plazas, bare road horizons and repeated checkpoint rooms need more work under Phase 9. Also noted health and ammo fighting touch controls in StageM.
- Choreographed a title image on each actual map with poses from the same cast, selected camera marks, slow movement and rim lighting. Reuses one renderer and current level, actors removed on join. cinema0 revealed occluded subjects and a very low cap. Lower camera, slight push, corrected angles on several chapters, depth-gated lens disc and a custom title grade in cinema1. Reduced blur and moved the walkers after comparison. Noted collar/neck, hairline and sleeve seams in this close view for the character pass. Typecheck and production isolation passed. Added --front=clean and --front=home to review:realism.

## 15:16 UTC · Realistic title, controls and settings · phase 8

- Rebuilt the title screen over the living scene. Generated an eroded canvas wordmark and SVG marks. A location selector changes the live scene with the actual chapter. The same form, difficulty, checkpoints, room polling, invitations, private play, quick play, language selector and practice controls retain their existing event owners.
- Added a room browser, controls sheet, graphics, six mix levels, readability (HUD and subtitle sizing, contrast), keyboard focus handling and standard gamepad menu navigation. A controller previews choices and requires activation before changing a setting. The two-column pause screen includes the room invite action while the pointer is free. Lobby and pause share the same audio graph and preferences. Fixed an HTML wrap preventing a zh-Hant control hint matching the dictionary.
- Chromium runs panel1, panel1P, panel1L, panel2L, panel2W, panel3S, panel3M cover 320×568 to 2560×1080 in both languages. Inspected the actual chapter, settings, controls, mixer, virtual pad, pause and resume views. Click tests also check focus containment, mirrored levels, chapter transitions and zero / four title actors in practice / after return. Controller coverage uses a synthetic standard pad, no physical controller. quality1 / quality1P passed the two-way Classic/Realistic reload, warning and cancellation checks with both desktop and mobile layouts. TypeScript and content translation checks passed. In-play overlays still pending.

## 15:29 UTC · Inventory, vital signs, squad and touch · phase 8

- Added npm run bake:icons / check:icons. Two-tone software projection of the original procedural shells with silhouette tracing and polyline simplification regenerates all 19 profiles as 17,547 bytes of vector data. The shared wire indices and object names remain in place. Pause inventory pairs the role with the nickname a Classic player sees and displays medical item descriptions.
- Rebuilt health, damage lag, armor, medical tray, selection and cycling, timer, carried and active equipment, ammunition, heat, crew actions and squad states. Kept the existing movement zone, pointer capture and button codes. Replaced the finger controls, stick and touch layout in both orientations.
- field1 / field1X actual campaign and impact frames passed after fixing a detached DOM lookup. kit0 / board0–2 exercise scripted 7-teammate, wounded, overfull and magnified layouts on an actual chapter background. Inspected the inventory, every generated silhouette, 1440×810, 1016×572 and four phone dimensions. Remaining marker, caption and objective overlays need replacement. These controlled states are layout tests only.
- New CDP touch input verifies simultaneous movement, looking and firing, release, pause and resume, context targets and medical slot selection. Tested 390×844, 852×393, 667×375, 568×320 and 320×568. For the medical test, apply the test counts during the synchronous selection callback and restore the live server quantities. Found and fixed a real narrow-screen bug where a physical touch on pause clicked through onto the close control (press0/1, press3 passed on repeat). TypeScript, translation and profile regeneration checks pass.

## 15:43 UTC · Mission UI and adaptive dialogue · phase 8

- Reworked objectives, key prompts, route cooldown, carry restrictions, heating, stalled gates, escort / split / delivery, noise, wheel, sheep, root, damage recovery, rescue markers, event log, dialogue, notes, briefing and results. Kept existing timings, actions and story. Pause holds the full chapter briefing. Very short touch screens get an abbreviated card, and moving dismisses the visible introduction.
- New caption placement measures occupied areas on layout changes. It uses available space around the reticle and controls at the chosen subtitle size. Long lines paginate by word or CJK break under the same audio clock. Replaced interpolated HTML in the enhanced interaction prompt with text and a limited key label.
- Inspected board4 / 4B / 4P / 4L states in English and zh-Hant. Fixed high-contrast full roster overlap, enlarged subtitles crossing the reticle and buttons, clipped small-screen chapter text, and small landscape rescue badge placement. board5 suite (six viewports), board6S/T and board7S/T at 320×568 and 568×320 passed including complete text and timing of the long-caption stress case. In the layout fixtures the final caption rectangles clear both the controls and aim. panel4 repeated lobby/practice navigation successfully after adding inventory and briefing. TypeScript and content i18n passed. Moving world markers can still cross over other cues.

## 15:49 UTC · Partner identification and distress · phase 8

- Replaced the enhanced billboard canvases, text textures, plate meshes and progress bars with one screen-space label per active partner. Project its head joint and show actions and progress, including through a wall. A rescue cue takes its place while down or caught.
- tags0 showed that the pose palette is outside the entity graph. Corrected the local-to-world transform, validated reload and revive placement from both cameras in tags1. Folded the duplicate name into the new help cue in tags2 with Classic host and Realistic guest. Checked held, assisted and injured layouts at 667×375 zh-Hant (tags2L). Typecheck and wayfinding contracts passed.

## 15:52 UTC · Route display · phase 8

- Replaced the enhanced route glyphs with a broken line of amber light just above the walking surface, sparks along its course and an outward pulse. One instanced draw with depth tests. The shared path, sampling, active window, cooldown and input are unchanged.
- The real keyboard and touch tests in overlay.ts check action, cooldown after a second press and instance retirement. Inspected path0 (desktop) and path0L (Chinese touch) in front of the ch1 radio and path0C for the original floating lavender glyphs. path0D exercised the dimmed/motion preferences in ch5a but this camera looks away from its target. Typecheck passed.

## 15:59 UTC · Practice and Testing Room · phase 8

- Restyled the offline range, added the full breakdown to pause, used consistent equipment names for prompts, and changed the dev bench into a collapsible console with the same commands. Made Slash work during desktop pointer lock without pause taking focus. Cleared stale feeds and banners on return to the lobby.
- practice0L/P and practice1L/P identified an old practice banner that followed you into a room. Cleared it. User subsequently removed mobile gameplay from the target. Preserving compatibility already implemented, no more mobile-specific design or testing.
- Desktop Esc is deliberately ignored with debug on. Normal Chromium headless initially refused capture (WrongDocumentError, practice2). Bringing the CDP page to the front and enabling focus emulation succeeded. practice3 and practice4 (English and zh-Hant) used the actual mouse button, checked pause results against the HUD, entered a new local room, toggled god and focused the console. practice4 records pointerLockElement = game in play and released at pause and console. Typecheck and i18n checks passed. See [MDN on pointer lock](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestPointerLock) and the [Chromium test issue](https://github.com/microsoft/playwright/issues/20956).

## 16:05 UTC · Boss status effects · phase 8

- Captured the two original branches side by side before replacing the Realistic overlays. cover0 revealed that world depth showed the laundry room through the Snacker. Restored occlusion by skipping room-space reconstruction while captured. A continuous folded surface on an interior sphere responds to pulses, escape progress and light. Independent foreground draw and no dependency on the post chain.
- Wove and lit a stained shroud procedurally on arrival or first use. Replaced cartoon stun stars with peripheral loss of focus and acid glare near the feet. Kept the instructions, cover timing, shared movement penalties and damage. cover1 showed the stain pattern repeating and a bright flash. Applied independent noise bands and reduced light transmission. Inspected cover2 and cover2B, including a dimmed/low motion test in zh-Hant and release. These are event presentation fixtures over actual game frames. Live boss behaviour is still covered separately. Typecheck passed.

## 16:08 UTC · Session turnover and phase review

- Added --pair --turnover=N. A disposable guest closes its own local WebSocket with a controlled capture overlay up, then rejoins without page navigation. The host stays in the room. turn0 failed with one walker, one former partner, one plate and capture still active on return.
- Retire actors, actions, status overlays, inputs and the guest's per-session state on close or leaving practice. Preserved the existing object that callbacks read. No server or checkpoint change. Adjusted shallow desktop invite spacing to leave the disconnect text on screen.
- turn1 (three Realistic rejoins to a Sharp host) and turn1C (two Sharp rejoins to Realistic) passed. Context identity, title actor counts, labels, capture release, roster, room and host identity checked every cycle. practice5 passed as well. PlayCanvas vertex counters increased by 887,040 bytes between Realistic room loads. Need a buffer census before calling memory stable.
- Phases 1–8 have substantial implementations, including the recovered Classic graph, both sound graphs, combat, presentation settings and accessible menus. Next major quality gaps are actor finish and rescue animation, visible primitives, map-specific review, final baking and frame pacing, broader co-op and progression coverage, and delivery evidence.

## 16:14 UTC · Allocation census and instance uploads

- The WebGL probe counts paired creates/deletes with weak sets. PlayCanvas 2.24.4 charges vertex bytes in the constructor and credits only initialized buffers on destroy. mem0 and mem0C showed stable live buffers on warm rejoin despite rising counters. In Classic the 30,720 byte delta is the two dormant side-door VBs per world × two loads. Left Classic untouched.
- Deferred Realistic instance streams until something is in view, including the dust and shards from a door. Only upload the occupied prefix for subsequent updates. mem1 first lobby uses 2,015 engine buffers (112,112 bytes uninitialized), down from 2,526 (846,752 bytes uninitialized). Vertex byte counter matches actual registered buffer size every load. Room GL buffers 748–749, 65 textures, 12 framebuffers, 45 programs. Sharp mem1C has 561 GL buffers, 45 textures, 1 framebuffer, 23 programs in the same room.
- mem2 (4 round trips) and mem2C (3) passed new resource growth assertions. This checks live GL objects and PlayCanvas backing stores over controlled repeat visits. It cannot exclude JS or driver leaks outside that sample. Typecheck, ch1 draw order and production dependency checks passed.

## 16:22 UTC · Cast differentiation and eye motion · phase 9

- Inspected the same 14 front views and seven side and three-quarter studies. tailor0 through tailor3 use the actual head generator. Added individual landmark sets for the eight survivors and deterministic asymmetric infection. Resculpted the mandibles, zygomatic arch, soft tissue, bridge and alae. Replaced the stamped lips, redrew the orbital creases, lashes and brow and gave the ears a folded shell. More restrained eyes with reflected light. Added longer red light transport at grazing angles and softened small-scale shadow transitions.
- Reviewed posed heads in tailor2A-live. Reweighted the eyelids to leave the outer rim attached. tailor3B down showed only the actor's feet, so sampled a real blink at t=.456 in tailor3C. Adjusted the ear silhouette from the front in 3D/E. The captured eyes and jaws still have limited expression.
- Rig 48,387 frames passed. Model test found that sleeping civilians use arbitrary dressing seeds. Switched to the original roster look for the facial landmarks and reran. 774 models, typecheck and ch1 order passed. The new civilian extents will be included in the final visibility bake.

## 16:26 UTC · Headgear fit in motion

- tailor3E-live revealed a broken wrap, detached cable and glasses bridge. Wind bandage and straps on the actual wearer, with layered fibre edges and a stain embedded in the fabric. Added a folded ribbon and fitted the spectacles. Checked in 4 and 4A. Replaced the Charger's eye pads with one padded sleep mask.
- 4B showed bare skull through the Alarm's cap. Compared two versions through a three-angle turn in 5 and 6. Selected one continuous bent surface for the full cloth. Extended the nape under the skull and blended the upper rings into the head joint so it follows a sideways lurch. Typecheck, 774 models passed. Inspected front, side and rear renders of the new geometry.

## 16:31 UTC · Hair, facial hair and wardrobe survey

- The ribbon material stores the across-strand coordinate and RGB565 pigment in the existing vertex colour bytes. It reconstructs strand direction in the animated frame and filters fine bands before they become subpixel. No additional draw calls. Retapered the fringe, added short fine roots, reworked cropped and swept cuts and varied the length and density of stubble.
- Inspected 7 and 8 live rig closeups, angled and head-on. Chose the less abrupt hairline in 8. Thin locks can still alias and some silhouettes remain pointed. The 774 models, 48,387 frames and TypeScript checks pass. tailor8-shape, cover and sleeve revealed rigid shoulder silhouettes and a test-only item on the floor by the infected when previewing a survivor action. tags1 from both clients revealed the standing revive problem.

## 16:39 UTC · Partner recovery in first and third person

- The helper turns toward the nearest downed survivor in render space, bends both legs, plants a knee, extends a hand and braces for two lifts. Use the shared action fraction to drive both views. Restores the standing or low stance on cancellation. Removed an unrelated survivor prop in infected-only studio previews.
- Inspected fieldaid1, fieldaid2 and five side angles through the motion. Rerolled the trailing boot over its toe box, adjusted the wrists and corrected a crouched-start jump. 63,395 rig frames pass including interrupted and sloped revives across all eight survivors. Deepest measured support penetration reduced from 17.9 mm to 0.8 mm. The solve does not teleport the helper across the full interaction range, so the hands can stop short at longer distances.
- fieldaid3 and fieldaid3C passed in Chromium with real teammates in each order of Sharp and Realistic. Checked the actual knee and head positions at mid-channel in the Realistic patient's client, the original poses in Sharp, and recovery to 30 HP. Typecheck, horde parity and chapter 1 draw order passed.

## 16:51 UTC · Work clothes, movement and multiplayer silhouette

- tailor9 revealed almost identical silhouettes in side, front and reverse views. Changed the shoulders to slope across the sleeve head and reduced the angular lapels. Built eight cuts in workwear.ts, including a courier jacket with reflective piping, marled fleece, pharmacy scrubs with a staff pass and a watch coat with quilted panels. Mapped the first-person cuffs to the same cloth. No change to roster or collision dimensions.
- Compared 10–14 at player height and in a tight collar/arm study. Addressed a shadowed local name producing NaN vertices and an omitted material import, retested. Reduced the bright circular end caps, moved yoke straps outside the cloth, anchored the loose hood cords, ran webbing under the arms and built distinct packs on the existing load joint. Small intersections remain in extreme arm poses. The most detailed survivor is now roughly 107k triangles near and the largest distant version is 8.2k.
- Typecheck, 774 models, 63,395 rig frames, 2,730 horde frames and chapter 1 order passed. wear13 two-client contact and revive passed in Chromium. Inspected first and third person in the same room. The facing teammate still looks rather upright when aiming. Next measure stance and locomotion.

## 17:00 UTC · Heel strike, support, recovery and audio sync

- Added optional studio travel direction, frame counts, exposure spacing and captures of individual GPU poses. Compared stride0 through stride4, including aiming, crouching, running, walking, climbing and lateral travel. The old phase brought both shoes off the floor while walking, overextended lateral legs and put footstep sounds between contacts. A forward 5.6 m/s six-second trace had mean sole slip 1.127 m/s at contact, 10 of 20 sounds coincident with at least one planted boot.
- Shared the partner's footstep clock, weighted the support interval by stride distance, rolled over physical points on the welt, drove pelvic compression through heel strike and toe-off, lowered the lateral follow-through and used a stronger weight shift in a ready stance. Changed neither gameplay speed nor the position snapshot. Smooth the step spacing independently from distance to handle the uneven velocity after a snapshot. In the 15 Hz snapshot playback at 60 FPS this reduced forward slip from 0.378 m/s in the first revision to 0.037. At constant velocity it is 0.017 forward and 0.028 sideways.
- Added check:stride. 453 footfall events within 6 mm under the correct boot in 23 flat-ground conditions, including 15 Hz snapshot interpolation, 30–144 FPS, crouch, retreat, strafing, shuffling and three infected. A weighted measure across the visible sole during steady motion, not a guarantee through sudden corrections. Also passed 63,395 rig frames, horde, typecheck, carriage at 30–243 Hz and the stride4-pair mixed client encounter. Climbs and sloping terrain still need attention.

## 17:09 UTC · Stairs, ladders and road grades

- Observed in stairs0 that teammates walked through treads, both hands fixed in front of them on ladders. Derive the individual supports from the same flight geometry as the renderer. Bend the knees and spine and locate the boot anchors relative to the continuous collision surface. Alternate the reaching arm with the supporting leg on a ladder. Keep the held item on the other hand.
- The first sweep through the actual skinned soles found 178 stationary intersections as deep as 127 mm. Snap the resting boot to one tread, blend during recovery. check:footing now covers all 127 authored flights including the Testing Room. The 1,078 stationary samples end within 2–12 mm of the surface and 350 forward ladder samples pass the wrist offset check. Fast traversal, facing across the steps and ledge transitions remain approximate.
- Typecheck, stride, rig, horde, chapter 1 order passed. Inspected stairs1–3 and stairs3C using real keyboard movement through both landings with opposite mixed client roles. Their rendered appearances stay independent. The client-side footing doesn't change any inputs, collision or networking. The last PVS bake is still due after the architecture passes.

## 17:15 UTC · Common infected costumes across detail levels

- Examined identical field of view in tailor15–18. The six accessories survived the first overhaul, but every person in the street still had the same silhouette and stains. Added different patterns for a frayed overshirt, torn patient's top, service apron, port uniform, varsity jacket and open cardigan. Fit their colours, wrap, sleeves and seams to the shoulders and hips at both detail levels, and vary trouser cut, dirt and shoes.
- Fixed a zero-area fold in a torn panel caught by check:models, reduced the wide neck bands in tailor16, fixed a reversed back print and brought the apron closer. Some small seams intersect during extreme bends. Rechecked the 774 models, typecheck and horde, which still uses one draw per look. Next address repeated upper-body motion.

## 17:19 UTC · Walker pursuit and contact frames

- The six exposures in tailor15-reach swung the same hand across each face. Give each pursuer a leading side, lag, asymmetrical stance and weight transfer. The free hand and shoulder balance the reach, and keep the teddy in a trailing hand. Trigger the visible attack from the attack pose and estimate the repeat if the short run in between is missed. Existing events, cadence, hit rules and HP stay server-owned.
- Inspected attack19, faces19, incident19, attack20, tailor20 and mixed incident20 in Chromium. Revised the palm orientation and finger curl. check:pursuit simulates 240 swings including two back to back, five identity seeds per outfit and 30–144 Hz. The wrist is within 12 mm of its peak extension at 300 ms. The measurements are relative to pose onset, not a latency guarantee. Typecheck, models, rig, horde, stride passed during this iteration. The next issue visible in incident19 is equipment obscuring the attacker's face in close quarters.

## 17:24 UTC · Close quarters in both cameras

- In incident19 the first-person rig covered the head of the attacker. Introduced shoulder clearance from the near field of the shared level, actual door bits and the nearest infected in front. A spring eases the held prop aside and back. Iron sights and deliberate actions take priority. Respect the player's reduced motion setting.
- tight0–1, tight1H and tight1P in Chromium showed more of the incoming infected and left the aimed camera, eye and ten pose values identical in the fixed test. Added --pair --press and ran close1 (Sharp host, Realistic observer) and close1R across the same encounter. The observer also sees the partner lower the item for the adjacent infected and return when aiming and after clearing the area. Hero and reflected models share the teammate positioning code. Some close-contact mesh overlap is still possible.
- Typecheck and production presentation graph checks passed. check:carriage now also checks approaches from other floors, near walls, turning away and release times from 30–243 Hz. No changes to what controls accept, where the game aims or how it calculates hits.

## 17:35 UTC · Ward linen in flight and on teammates

- Replaced the Realistic Night Nurse's rigid dome and eye holes with a continuous two-sided cotton surface, dyed hems and stains, pressure from posed head, gloves and equipment, damped hem waves, flight billow, delayed fall and floor gathering. One reusable dynamic mesh per simultaneous effect. Original status, targeting, duration, removal and Classic rendering are unchanged.
- Compared ward0 through ward4 using a live two-browser Testing Room plus controlled view event replay. Reviewed both sides of the throw, standing, moving into a crouch and release. Fixed a visible tip piercing the sheet in the front view, a 35 mm hem penetration and a sharp snap on a raised hand. Final Sharp host / Realistic observer passed the mesh reuse assertion. This is a visual fixture, separate from the authoritative boss test.
- check:bedsheet checks 529 frames at 30, 60 and 144 Hz including a throw, 3,842 vertices, matching lining and normals, mesh area, continuity and floor height. Min draped vertex 18.7 mm above the floor, largest coordinate change 251 mm during 30 Hz landing. Typecheck passed. Cloth is a fitted approximation. Extreme poses and nearby walls can still intersect.

## 17:39 UTC · Nurse revival at player height

- Rebuilt the TUCK patient in the Realistic view from the posed infected head, a wristband and slack hand, shaped gown, indented pillow and a pieced and stained blanket following hips, knees and feet. Each resurrection shares the generated solid. Replaced whole-body inflation and box beam with short breaths, a fine core and a soft violet falloff. No changes to when an infected stands up, beam cancellation, targeting, snapshots or Classic.
- Compared ward0 with ward5 (Sharp and Realistic clients) in the real room with controlled view events. Reviewed patient0–3 from above and both sides, filled a gap under the collar, fixed the neck stretch and moved below-ground fingertips onto the floor. Final patient3 repeated exactly. Added strict normal, area, grounding, 52k triangle budget and repeatability checks to check:models. 775 models and typecheck passed before the last fit correction. Include the revised mesh again on the next run.

## 17:43 UTC · Broken pavement and landing feedback

- Replaced the Brute's throw with a generated pavement section, fractured courses, split road stripe and bent steel. Routed the dig and impact into positional seeded fragments, dust, brief metal flecks and a lasting scar in the bounded particle pools. The graduated outer warning still uses BRUTE.debrisR. The inner front reaches it at the original flight time.
- Inspected slab0, slab1 and the nine phases of ward6 with a Sharp host, Realistic observer and controlled view playback. Switched the cracks from raised lines to flat tapered forks. The old lift starts with the hands up and crosses the face, which calls for a separate pose correction next. 776 generated models including the revised patient, slab and all prior assets passed check:models. Typecheck passed.

## 17:48 UTC · Brute hand contact and head alignment

- Added a phase curve driven by the existing heave duration, with leg bracing, two wrist constraints, wrist rotation, torso extension, follow-through and a transition from the last rendered hand position onto the server's arc. Offscreen progression uses the same clock. No change to the shared hit spheres, state machine, release, flight time or damaged area.
- The front and side views in ward7–9 showed the original hands-up offset was gone. Broke up the underside after its radial mesh read like a fan during release. Measured a 1.243 m head centre offset during the first deep crouch against the unchanged 0.7497 m head radius. Changed the grip to roll the slab out of the ground with a shallower bend. Maximum head offset is now 0.598 m. The slab clearance check covers the principal section and excludes chips and bent bar ends.
- check:hoist passes 12 throws, including recovery and pool reset, at 30/60/90/144 Hz. Worst wrist midpoint error 9 mm. check:rig passed 37 variants across 63,395 frames. All 776 generated models and typecheck passed. ward9 replayed the windup, release, recovery and impact in a real mixed Testing Room. Both throw cycles returned a single slab, boundary and advancing front to their pools.

## 17:54 UTC · Soap film, buoyancy and spray

- One lazy WebGL2 film shared by the Snorer and the floating infected. Replaced opaque blue sphere, ink and fixed shine geometry with moving thin-film colour, analytic reflections, flash response, sunlight and flashlight glints. Sources and approximation are described in realism-research.md. Held infected now trail their feet and struggle in suspension. Original boss target, hit events and BUBBLE lift stay intact.
- Compared ward10, 12 and 13 with mixed clients on the local server and controlled poses. PlayCanvas rejected grouped shader uniforms in ward11. Split declarations and reran all cases. Reduced distracting strip reflections, checked the bright weak spot and hit blink, then centred the breakup on the real partWorld position. Foam and falling spray leave an expanding wet ripple. Drenched and extinguished areas now use that same splash vocabulary. Reduced the largest drop size after the close-up.
- Typecheck and check:rig passed. Analytic facade and strip highlights move with the camera but cannot reflect an arbitrary moving actor.

## 18:00 UTC · One clockwork lure across all Realistic views

- Designed the split pressed casing, formed wings, slotted pivots, beak, winding key, crank shoes and bearing in clockwork.ts. The same source supplies the player, teammate, ground case, walking lure and regenerated HUD silhouette. Deployed pieces build lazily. A soft pulse replaces the broad disc. The warning tint respects flash comfort. Compared duck0, duck1 and duck1f in the studio, then ward10 and ward14 in the mixed room.
- Added seeded resonant foot ticks, bellows reed and droplet recipes. Key rotation, feet, warning and tick event cadence use one phase curve. Phase is local to first sight, since the original server sends no start time. The existing voice limits, safety worklets and sound paths remain in place.
- Soundstage decoy passes a live moving source at 15 Hz through the Web Audio graph. The connected room's empty dk snapshots reset the first scripted crossing so spring0 is excluded. Isolated that input during the repeat. spring1 recorded 41 ticks including 11 urgent, 13.035 s stereo at 48 kHz, −26.9 LUFS, −7 dBTP, zero clipping, missing samples or sanitizer strikes. Inspected the spectrogram, left/right measurements and trigger times. No subjective listening claim.
- check:sound passed 563 distinct reproducible PCM takes, 441.11 seconds. 776 model checks, 19 icon profiles, typecheck and check-ch6 passed.

## 18:09 UTC · Moving No. 9 and guard convoy

- Kept the shared escort track, hit boxes, local interpolation and blocking states. Rebuilt Realistic mobile actors from the parked traffic generators with their own warning and brake arrays, folded STOP paddle, EVAC route board, differentiated tilts and paint, tail pipe, spring travel, foot shadows and separate axles turning by travelled distance. The two lorries share meshes. Release instance buffers before retiring the chapter.
- Reviewed actual campaign frames via `npm run review:realism -- drive3-4 --route=4 --width=1232` (repeat with 5). These are controlled client beats after debug step entry. The stock chapter layouts and WebGL2 camera are live. These specific poses do not prove server quest completion. Compared drive0, drive1 (tinted but empty cabins), drive2 (repetitive figures), drive3 (parallax seat backs and varied occupied silhouettes in the moving glass). The passengers are analytic silhouettes rather than network actors. At glancing angles, rows can change discontinuously.
- Typecheck and model verification passed with 778 models including deterministic body, light, shadow, paddle, axle bounds and tread contact. 8,946 coachwork triangles on the bus and 7,986 per truck before rolling parts. No shared rules or Classic assets changed.

## 18:17 UTC · Cooperative carrying, handoff and material sound

- Realistic carry events now drive a first-person load with a lift, gait, left brace hand and independent right arm. Teammates attach the same item to the torso, including pitch, walking and crouching. Pin, drum and dropped models have a shared centre. The Heavy steel coupling pin in 6B was a generic crate followed by an orange drum and water sloshing. Replaced it with a procedural turned pin, lifting eye, matching HUD mark and steel/strap sounds on the mixer. The shared presentation event now supplies the existing pickup group as an optional sound argument. No network or rule changes.
- Inspected staged `--route=4` and `--route=7` (drive0, drive4, drive5), then two real mixed rooms. `npm run review:realism -- relay1 --pair --stage=carry --mixed --classic --width=1248`, reversed in relay2 without --classic, use private test commands to position cameras and start a real quest. E picked up item 32, X dropped it, the other player collected the same item. Item 33 was taken too. W walked both into the zone, both delivery events were received on both clients and both advanced to idle. Wrist assertion <9 mm at the intended grip for the Realistic observer, including crouch. The first review exposed an oversized drum obscuring the face and inverted end label, corrected in the later runs. Classic preserved, including the head occasionally hiding a teammate's drum.
- `--sound=portage` clasp rendered 18.176 s of real stereo output at 48 kHz, −27.6 LUFS, −10.7 dBTP, no missing samples, trips or clips, left drum 7.09 dB / right pin 7.29 dB stronger on the expected side. Typecheck, chapter 5/6 contracts, all 779 model builds and check-sound passed. Static manifest and visibility rebake remain queued for the full map pass.

## 18:20 UTC · Carry zones on the authored surface

- Replaced the flat fill with edge paint, corner castings, inset reflectors, optical wash, inward-facing arrows and numbered markings inside the authored rectangles. Deduplicate the coincident toll gates. Mesh ownership ends with the quest entity. No collision or Area changes.
- Inspected drive6-4, drive6-7 and the relay3 mixed-preset test. Verified 4, 5, 7 and 99 in Node, including equality of single and double toll footprints. Corrected the initial chevron direction after review.

## 18:32 UTC · Dream Wheel at play height and a blocked campaign switch

- Boarding at the actual Chapter 6b console in wheel1 produced an ammo prompt. Both world builders only enabled single-target pickups for use steps. A shared client visibility/target rule now includes ride steps. This fixes the preexisting prompt in both presentations and the Testing Room. No changes to server authority, step definitions, ranges, hit tests or network data.
- Rebuilt the Realistic drive, tower, bearings, axle, rim lights, benches and 12 numbered cabins. Their suspension is above eye height. The open car follows the existing position around the wheel, using a continuous approach to the coarse 1% wire values for bystanders. Widened the two hoops slightly for canopy clearance. Compared fair0 / fair1 and actual seated views. In wheel4 the line of sight to the lavender tanker and tower is open when the radio calls it out and through the opposite cabin at the crest.
- Real Chromium pair, private chapter with calm/god and step jump to the switch. E started an unaccelerated 50-second ride, the second client covered the deck and both advanced to the fog cannon. wheel2 Realistic rider / Sharp spectator measured at most 5.1 mm seat displacement across 2,995 settled frames. wheel3 reversed the clients and also completed. Existing Classic rider view still looks over the yellow canopy. check:wheel sampled 24–144 Hz, both ride definitions, discontinuities, stalls and resets. 781 geometry entries, typecheck, check:ch6 and production presentation split passed. No PVS rebake for the small interaction rule. A combined scenery bake follows the map reviews.

## 18:38 UTC · Cherry Street and Cloud Line electric stock

- Replaced the Realistic single-block rail vehicles with rounded coupled coaches, ribbed vestibules, insulators, an overhead collector, track running gear, framed windows and end cabs. Both detail levels use common floor geometry. Extended the platform rails through the connecting tile beneath the elevated shuttle and tanker, keeping the authored open passage. Removed the superseded box models from the Realistic path.
- Used the existing hold/step signal for a reversible startup. Cabin lighting is solved along the glass view ray to the opposing windows, rails, seats and ceiling strips. The same circuit controls the embedded lamps and tells the existing bell and contact sounds which floor to play from. The freight shuttle in the yard stays dark when its distant platform counterpart starts.
- Compared rail0 to rail1, including the original powered windows. terminal1B revealed excessively white cabs and the end of the missing track. Toned down spill, separated the front compartment and fitted the track. Inspected the eight terminal2B and rail2B sight lines, including the approach, controls, axle line and platform. Typecheck, 783 models and 4,250 prop placements at both detail levels passed.

## 18:48 UTC · The organ, wooden gallopers and mixed-preset timed holds

- Replaced the Realistic park’s stationary primitive figures with ten original carved gallopers, opposing lifting yokes, fluted shafts, a scalloped canvas pavilion and organ loft. Reviewed saddle0 / saddle1 and the closer view from the deck. All movement remains cosmetic. Unchanged snapshots provide the integer hold seconds. The control code follows the server's whole-second boundaries and interpolates the fractional motion.
- Added an original 40-bar paper roll and procedurally voiced pipes to the guarded spatial event path. A rate test caught an upper register being clamped flat. A second rank an octave higher keeps all 375 pitches within the mixer's range. New model, note, clearance, phase, coast, and reset assertions passed. 785 model entries and 4,251 placements. 569 unique PCM takes, 444.27 seconds, including six organ variants.
- scripts/live-ride.ts uses the dev jump and god mode to place two real human clients at the hold. Their E input then runs the unmodified simulation. carousel1 with calm, Sharp host and Realistic spectator saw the bridge open after 60 s, 240 slots, −24.8 LUFS and −10.7 dBTP before the pitch correction. carousel2 swapped the clients with director running and the new rank, 79 infected at peak, 240 distinct slots, −22.2 LUFS and −9.4 dBTP in the 15.72 s opening sample. The independent continuity channel found zero missing samples. The worklet's reported clock shifted 256 frames. No clips or sanitizer trips. tram1 passed the full 90 s hold on both clients, 74 infected, −23.9 LUFS and −9.2 dBTP in the start segment. These are controlled live quest trials, not an unassisted campaign playthrough.

## 18:55 UTC · Eight-map review and checkpoint materials

- Reviewed all 206 fixed poses (postcard0 at 896 × 504). The strongest repeated visual problem was the number of nearly identical white safe rooms. In the first four maps the library, hospital, office, dark passenger deck, fish market, boarding point, and unbroken corners stood out. The two-part highway and coast maps exposed very broad road, sand and boardwalk spans, along with repetitive portals. The park's open plazas and floating pavilion edges, baths and monorail interior need attention.
- Separated F.SAFE gameplay from the local finish. 39 tagged locations on eight maps, 30 architectural palettes and ten floor finishes. New filtered mosaic, terrazzo and steel plate shaders. Lighting, ceiling, wear, foot contacts, debris material and wall treatment read the same client map. No additional surface texture or draw. scripts/check-venues.ts checks every one of the 3,778 safe tiles at its actual height, the preserved source data and lower storeys.
- Re-rendered one built-in pose per occupied camera area in venue1 (38, no inside pose assigned to the small No. 9 in chapter 4). Inspected new views at the same positions as postcard0. Tiled bathhouse, timber ranger station and corrugated roof of the parking office are distinct. Some interiors still look too empty and the static shuttle windows read as flat polygons. Typecheck, contact, audio and light-grid checks passed.

## 18:56 UTC · Monorail holdout at the normal simulation rate

- monorail1 timed out at the CDP transport limit of 120 seconds. Split the wait at 75 seconds remaining, keeping the in-game timer untouched. monorail2 (Sharp host, Realistic guest, jump and god) passed the whole 150 seconds. Both clients peaked at 105 infected and entered step 22 with identical mask 122747, opening door 16. Both displayed the same boarding dialogue. Opening 15.73 s recorded at −23.7 LUFS, −8.0 dBTP with no sanitizer trips, clips or missing samples. Sharp host camera was occluded by the horde at the end.

## 19:00 UTC · Checkpoint navigation, trade floors and supplies

- A room-indexed enamel print run uses the original 2048² street atlas with a tighter pitch. Both languages follow the map text. 61 two-sided equipment or first-aid trays, each with vertical supports and local downlight, use the same longest free rows that determine the positions of supply sheets. Replaced the duplicate First Aid plate behind the one in the laundry. The reserve area checks wall seams, height, lighting clearance, room membership, doors, ramps and props.
- Inlaid timber, chipped lane paint, castor and heel wear, mosaic borders and patterned retail floors generated into the existing streamed floor canvas. Compared venue2 and venue3 for all 38 cameras, then venue4 with the working downlights, and venue4Zh. The hospital markings sit beneath original labels. The floor is still unbroken and a wide field of view makes some of these rooms look very sparse.
- check:venues including localisation and placement, check:dressing, check:i18n, typecheck passed. Chapter 1 order passed before the last placement tweaks. Additional full checks scheduled after the structural work.

## 19:07 UTC · Dreamwell sleep trials

- 23 numbered overhead stations match the existing controller lights, with suspended tubing, folding arms, compressors and examination lights. Bed 12 is below the correct patient chart. The stair at 11 is left open. Number 20 casts amber onto the missing pod's discarded effects with torn ends above the walkable tile. Kept all added low lines on the occupied footprint. No change to the collision array.
- Reviewed clinic1, triage1 and clinic2 against the near-empty ward in postcard0. Split the arm at its bearing after the mesh test flagged folded triangles at the sharp bend. 788 procedural models pass both distance checks, including the empty bay's minimum clearance and both working states. check:venues verifies panel numbers and lamp clearances against actual maps.
- Replaced the ten legacy glowing moon blocks with procedural clinic, marathon and shift calendar prints in the original shared sign sheet. bills1 showed a meter covering a wall print and the lithograph threshold bleeding down the calendar. Reserved both sides of a tile seam across the full sign width and clipped the mountain print to its frame. Inspected all five bills2 views in Traditional Chinese including the cleared advertisement. Typecheck, check:dressing and check:i18n passed.

## 19:18 UTC · Overhead services and the hospital concourse

- Added linked ducting, return risers, catenary cable and different ceiling fittings in large interiors on all maps. Reduced the initial 2,691 sections to 1,138 across 105 continuous runs, reserving doors, lamps, the clinic and cabinets. Inspected 33 fixed poses in overhead1. The signal box and library gained overhead structure without the first layout's density.
- Gave 12 existing counters bilingual hanging boards and different working surfaces. outpatients2 showed equipment disappearing at game distance. Compared outpatients3 then outpatients4, ten campaign angles in triage4 and the four bedtest1 views including the vacant bay and main lobby. A worn vinyl line now wraps the two joined counters. Extended the streamed region for their full depth after the render, and corrected the clinic crescent curve.
- Strict typecheck, 803 model checks, 4,251 placed props, check:venues including all services and desk anchors, check:dressing, translations and chapter 2 draw order passed. Realistic only. Static cull data awaits the final world bake.

## 19:26 UTC · Boarding interiors

- Replaced the old blue rectangles on Shuttle 4 and the safe-room finish on the bridge bus and Cloud Monorail. Coached window surrounds, grab loops, cabin luminaires, controls, bilingual destination matrices and rubber flooring share the original wall, shutter and seat cells. The 90 panel centres are checked against the ceiling and door grid at three heights. Sharp keeps its original bus.
- Compared coach0, coach1, coach2 and saloon3. The platform truss and canopy showed through the early ceiling and the rear seats in the shuttle were over-lit. Moved the suspended rail car lining below the truss and lowered the lamps there and in the rain. Six lateral camera positions exposed an angular jump in the sunrise scene. Switched to world-space concentric horizons. Reviewed saloonShift2 including two Traditional Chinese approaches. These are parallax views and reflections generated at an opaque wall. The player cannot look through to other actors, matching the original collision rules.
- 813 generated models, typecheck, dressing, venues and chapter 4 draw order verified. The original scale of the 10 m wide end room remains very apparent and the exterior is still visibly a building.

## 19:32 UTC · Boarding exteriors and shutters

- coach0 and coach3 cover all five shells. Replaced the original wall paint, discs, flat glass and eaves with lapped body panels, rounded returns, shaded cabin inserts, wheel wells, folding door seals and route lighting. Left the ignition niche and shutter cells open and kept the roof ladder clear. No change to pickups, progress or collision.
- Inspected boarding0 with the three shutters closed. The unrelated bay numbers were confusing beside destination boards. Gave these the existing route from the same bounding shell. Checked boarding1 (04, 09, 13) and two approaches to the ignition. A suspected unconnected car part was the rubber base of a toppled cone from a different angle. The five ground-level or over-deck vehicles are still limited to the original rectangular footprint.
- 828 models, 4,251 prop placements, venue checks, typecheck and translations passed. Chapter 1 draw order checked before the numbering change. Flat canopies on these and several other maps admit rain and some have no visible supports.

## 19:39 UTC · Weather cover and visible structural support

- Rendered cover0/1 around all seven canopy footprints. The pier roof floated, street lamp posts protruded through shelter ceilings and rain in the depot appeared under cover. Replaced flat undersides with steel trusses and timber framing, aged pitched roofs and perimeter supports. The same dimensions determine sky attenuation, rain clipping and 34 downlights. Existing pump-island pillars carry the two pump roofs. No additional solids. The current weather shader can clip four separate canopies on a map. The largest current count is two.
- 21 roof posts land on occupied footprint cells or perimeter edges. check:lights checks supporting cells, door and ramp clearance, upper levels, all lamps and the sky boundary. spandrel1 confirms roof slopes and lantern. gazebo1 from the plaza showed the deck itself hanging above a traversable space. Extended steel trusses to the north wall and the east fence, six lower bearings clear of the lane. Inspected all four gazebo2 images. Some very wide walkable spaces and the imprecise ground contact of thin edging remain.
- Typecheck, 838 deterministic models, 4,251 placements, clustered lights passed. Checked park draw order before the lower bearings. Returned to playable characters and camera motion.

## 19:49 UTC · Voiced teammate, focus and expression

- Measured the old and new moving faces with identical eyes and cameras in attention0 and attention1. Added iris projection on the moving wet eye, a weighted brow, separately bound lips, interior wall and teeth, saccades, exertion, pain and a glance followed by a head turn. The same pose stream feeds survivor draws and the instanced crowd. The static sleeping faces stay closed.
- Each team radio cue derives an 80 Hz jaw track once per synthesized take, with the same source start time and actual playback rate. Interruptions, muted phrases, different caption lengths and pauses need no extra voice nodes or server fields. Articulation follows voiced energy, not a phoneme transcript. The spoken radio remains deliberately indistinct.
- Inspected speech1 (Realistic host, Sharp partner) and speech2 (Sharp host, Realistic partner, zh-Hant). Real WebSockets, actual rendered teammates. Replayed two campaign lines through the local caption queues in the Testing Room. Both showed the correct speaking actor. Interrupting with Dot released the jaw. The first run missed a passing glance when the same player changed sides. After anchoring dwell to bearing as well as ID, the second sampled a -0.596 rad glance toward a -0.903 rad target while aim remained fixed.
- Passed typecheck, check:attention (six contours, 847 frames, 5,740 eye vertices), 63,395 rig frames, 19,212 fall frames, model generation, horde comparison and the production dependency split. Browser compilation exercised both character paths. glslangValidator absent in the optional headless horde check.

## 19:54 UTC · Close-ups at oblique light

- Compared attention1 through attention4 and features3 / features4 (0.441 m camera, three directions). Retained the different lower facial heights, reduced the swollen cheeks seen on the second attempt, varied jawline and lip profile per actor, blended the nose wing and added local sheen and eye catchlights.
- The very close camera showed a bright border around the lips. Feathered colour and normals of each inset into the underlying mesh by sampling the original grid. This removed the bright upper lip seam in the open-mouth review. Minor borders at the eye corners and a stylised hair line remain at extreme close range. Checked the attack close-ups and all eight resting faces.
- Typecheck, 838 generated models, contacts and the expression checks passed. Rebuild visibility after completing static edits, since sleeping civilians also use this face generator.

## 20:02 UTC · Wear during combat and aid

- Survivors' clothes, skin and first-person sleeves and gloves now reflect replicated health, incapacitation and recovery. Contacts on the infected leave an attached mark on the appropriate side of the moving body. Reused one padding float in the crowd data, with independent upper and lower contacts and a per-actor seed. Damage is visual, with no mesh mutation, collision edits or network fields. Compared stain0–2 and revised the repeated cheek pattern, excessive sleeve coverage and wetness.
- injured1 exposed a timing assumption in the test. The original owner's tracer can time out after 70 ms before an echo is captured. Track actual visible frames during the transaction. No changes to Classic lifetimes. Inspected both sides of injured2 and injured3, including contact, fall, defence, incapacitation, the helping hand and recovery to 30 HP.
- injured4 exposed adjacent sectors on the two Realistic clients due to the posed item offset on the observing peer. Use the last replicated actor locations for the mark and keep the animation vectors for transient effects. injured5 observed exactly the same 3.015625 on both, as did the two Realistic peers in the opposite mixed configurations injured6 and injured7. All three completed the revive and audio checks. Moving actors can still vary slightly between client snapshot times.
- Typecheck, check:stains (262,144 round trips, eight health ranges, blocked and liquid hits, pooling), contacts, effect bounds, horde and first campaign chapter draw order passed.

## 20:12 UTC · Gesture and contact in both cameras

- Built a studio timeline with normalized samples for the first person rig and its actual counterpart on a survivor. Use `--studio=fp-pistol,fp-bubble --timeline=0.09,0.19,0.287,0.386,0.5,0.631,0.715,0.816,0.932,1` or `--studio=squad-2 --query='weapon=pistol&action=reload'` with the same times.
- reel0 exposed the lost supporting hand. Overlapped arcs and finger accents for the existing audio schedule, including a separate high path for the fictional bubble bottle. Derive the moving contact from the animated part's transform. Clear an abandoned gesture if the inventory or state changes. No simulation, timing, Classic, or protocol changes.
- reel1 exposed buried fingertips. reel2/2a, reel3d–5d covered all ten items, the insert silhouette, knuckle curves, rounded pads and nail beds. observer2 exposed the partner's wrist entering the torso. observer3 and 3b confirm the new reach in the third person view. check:handling exposed an extra 6.84 mm of extension on one crouched pose, fixed with the contact offset. 10,112 frames across all survivors pass for reach, forward clearance, continuity of the endpoints, speed and grip slip. Also passed typecheck, 63,395 rig frames, carriage and 838 model tests.
- gesture1 Realistic host and gesture2 Sharp host passed mixed combat, assistance and sound checks. Inspected normal gameplay frames from both directions including the teammate's action. A final close-up adjustment reduced the highlights on nails and creases.

## 20:17 UTC · Salt air and cloud cover

- strand0 with normal lighting and strand0no without shadows showed that the low contrast on the pier persisted even in direct sun. At ch6a-2, only 3,934 pixels varied by more than eight channel steps when shadows were removed, versus 72,231 at ch6a-16.
- Replaced uniform exterior timber with grain that follows individual board joints, darkened end grain, splits, worn crowns and salt-stained fixings. Added a single directional ripple field to the beach. strand1 showed distant board noise and crossing waves. Filtered detail by footprint and replaced the competing waves. Shared the low cloud coordinates and coverage with the sunlight projection on the world, characters and hands. No new texture or render targets.
- Verified strand2 across 13 fixed cameras (four chapters) and coastweather at 0, 17, 42, 91, 187 s on two cameras, each byte-stable on immediate repeat. Static silhouettes still need work, especially the long open sightlines. One of the supplemental coast0 camera probes started inside the back of a hut and is excluded from visual assessment. Typecheck passed. Skipped loading unrelated chapter zero in the selective capture path.

## 20:20 UTC · Sheltered coves and the high-water line

- Added seeded raised bands of driftwood, twisted weed and shingle. A placement pass follows the shore inward, keeps the tideline clear and groups pale sea oats against rock. It runs after existing clearance masks and uses the ordinary wind and hardware instance paths.
- coast1 showed pale disconnected patches beneath the grass. Aligned the shader with world-space beach coordinates, varied the offsets and thinned the bands. Reviewed coast2 including wall and kelp at eye level. Three short 992×558 probes ran at 57.6–60.1 fps, 6.3–7.3 ms GPU. Corrected the supplemental beach camera. Typecheck, check:dressing and 840 model builds passed.

## 20:27 UTC · Tread and foley

- Linked the ground, contact effects and foley on the boardwalk to the same timber test, including the raised freight pier above water. Hikers leave material transfer for four grit or six soaked steps. The local gait and the replicated actors' stride clocks stamp mirrored sole shapes on soft ground. Camera-local wear expires without sending packets or damaging the combat-mark pool.
- First sand traces looked orange. Adjusted the furrow and raised rim and corrected the test's mistaken assumption about near-to-far blending. Inspected trace1, trace2 and trace4. In private ch6a with debug approaches, both players witnessed two 8 m keyboard walks in each of trace2 (Realistic hosting), trace3 (both Realistic) and trace4 (Sharp hosting). Both sides of each walk checked simulated travel, contacts, audio material and sanitizer trips where applicable. Sharp had no track resources.
- Passed typecheck, check:effects (including 2,000 extra footsteps, 128 simultaneous combat marks and expiry), check:sound, check:stride and check:controls.

## 20:32 UTC · Shore wind and park perimeter

- Inspected fete1 at twelve earlier camera positions and wind2 at six additional eye-level views over three clock samples. The new standards follow existing lamp positions in the actual build, with drooping spans, missing bulbs and a stitched edge kept stationary as the cloth ripples below it. Added the same deformation to the shadow path.
- Repaired a hanging bracket origin 10 mm below its advertised bounds and four inverted normals at a torn hem. Kept the runs clear of indoor lamps and upper decks. check:lights now verifies 76 existing mounting positions and samples 44 spans through open air. All 849 generated models passed the deterministic rebuild and geometry checks. Immediate repeats were byte-stable in Chromium.

## 20:36 UTC · Aprons, power feeds and task light

- Inspected control0 and control1 on thirteen common views and fete2 on the approach. The two breakers received shielded drop lights without raising the ambient light in the rest of the haunted house. Connected the carousel bulbs to the existing clustered light grid. Added clipped surveys, enamel and inlaid compass faces to the streamed textures for both seaside maps.
- Service plates and cut-in chevrons under the existing switches stop inside their tiles. Routed paired leads to the two ride motors and junction boxes in the dark ride. The first close-up in control2 showed a lead ending beside the plinth. Converged both curves into the housing and inspected the new termination in control3. Shapes passed the 854-model rebuild. Typecheck and the 77-object control audit passed.

## 20:42 UTC · Snoozeland skyline

- In entry0 the north and south openings off the courtyard looked identical at player height. In entry1 a crescent and tall copper spires mark the haunted house and a fan and blue trim mark the mirror house. Preserved the existing eight-metre openings. Columns are set outside the jamb. The shutters, bridge, barriers and routes still use the existing level data.
- Inspected the revised silhouettes and localized signs across 17 views in entry2 (Traditional Chinese), plus entry2en. One eye position on the Midway lines up exactly with the lamp in front of Nap Pavilion. Kept the original lamp. Verified the rooftop supports from seven extra elevated and rear views in entryRoof1. Reduced distant entrance meshes from 8,088/8,254 to 5,592/5,670 triangles. Five short 1088×612 runs at 58.8–60.2 fps and 5.24–6.33 ms GPU. Typecheck and 859 model builds passed.

## 20:53 UTC · Projectors, interior haze and reflections

- Compared limelight0–2 on 18 aquarium and ghost train views. The steel ceiling striped under motion. Separate runs without the lens, shadows and haze all retained it. Isolating the shading terms showed an aliased sine in the perturbed normal. Matched rib direction to the texture and filtered against the pixel footprint. Softer varnish ripples, one more reflection bisection, less ray jitter and a distant fade remove much of the sparkle from tile. Darken the far haze progressively as the eye enters the two interiors.
- Light now refracts across the aquarium floor. Thirty-one mounted moving projectors share one small circuit plan with the shader. Inspected 17 views in limelightT1 and T2. Moved a curtain clear of an open stair, then hung all 41 valances below the actual height of the steel girders. No collision, navigation or shared light data was changed.
- Typecheck, 862 generated models, lights, reflection and chapter 6b draw order passed. Inspected limelightT3 at three times in each of three views. Short 48-frame runs at 1152×648 ranged from 59.41 to 60.14 fps and 5.80 to 6.94 ms GPU. Full visibility bake still pending.

## 20:58 UTC · Depth precision away from the origin

- In asphalt0 ch5b-20 the sign at x=581 m showed only the bottom strip of the artwork. Eight poses approaching it in toll0–3 reproduced the same problem at both step 17 and 0, with or without the compositor or the culler. The same camera in tollC reproduces the original issue. Left the Classic game shaders alone. Added the missing direct step setter to the developer Classic viewer.
- Keep the view transform separate from projection in the enhanced world and overlay passes to avoid cancelling two large numbers in projected depth. Repeated toll4 at the same positions. The lettering holds through the approach, until one walks under it. In the final close pose the top is already offscreen. New browser regression `npm run review:realism -- depth1 --projection --repeat` measures actual white pixels inside the border in each of six unobstructed views (22.0–23.9%). Typecheck, mirror and aquarium checks passed.

## 21:00 UTC · Perimeter screens

- Across seven maps, the half-metre diamonds on opaque perimeter walls were especially conspicuous on the toll road and viaduct. Gave the existing solid barriers a galvanized frame and scrim, filtered the twisted wires in the static wall shader and kept the full blocking faces. No extra transparent pass.
- Compared 17 views in screen0 and screen1. The wraps still looked inflated at a distance down the toll road. Varied the tension and reduced the normal amplitude, then checked eight near and long views in screen2. Typecheck and chapter 5b draw order passed. The geometry change will be included in the all-map bake.

## 21:03 UTC · Boarding the night freight

- The final boarding view of Bertha (asphalt0 ch3-25) was nearly black. Compared eleven views in bertha0, bertha1 and bertha2. Replaced the old unlit steps and solid discs with a low-walled wagon, protected deck lights, wet scuffed paint, timber, cleats and wheel trucks. Staggered the lamps and softened the first very uniform amber pools. Checked bertha3 with the beam on. 59.7–60.3 fps in three short 1152×648 runs.
- Kept the original well, safe area, boarding trigger and clearance. Added the timber finish to footsteps and contact feedback on those 22 safe tiles, leaving the cab in steel. All 3,778 safe cells, 569 source audio takes and 866 model builds checked. The first odd-sided wheel missed the floor by 1.009 mm. Both detail levels now put a tread vertex directly on the floor.

## 21:12 UTC · Classic facade isolation and the original boarding lever

- The first all-map Classic culling audit detected ch6b falling back to live sweeps. A shared facade rule had changed the station and the ch1 shuttle number. Each presentation now owns its facade rules and a separate weak memo, even if queried against the same wall data. No change to shared map data, the original eight Classic visibility tables or the enhanced models.
- The first 55-view comparison against c2d169c revealed one gameplay-driven change of 1,026 pixels at ch6b-10. Kept the usable ride target shared with Realistic while restoring Classic's single static lever without a blinking duplicate. Second comparison `isolate2` at 1440×810 across ch1 and ch6b had 51 identical PNGs and only 52 pixels in total with at most 1/255 difference on the other four.
- Classic culling passed on all eight original tables, 1,200 eyes, 41,908,035 rays and zero visible misses. TypeScript, horde and placement checks passed. The placement audit now tests the declared span of each of four floor cable runs and verifies both mesh variants over floor tiles outside ramps and doorways. All 4,251 placements checked.

## 21:15 UTC · Profile live horde rendering and reuse pose streams for shadows

- Added `review:realism -- <label> --bench=5 --width=1920 --memory`. It times startup, entry, motion on a public campaign map in a private room, a 96-infected approach, contact and close crowding. Uses ordinary snapshots, motion, damage and deaths with a controlled start, developer invulnerability and no automatic director. Reports display intervals, primitives over all passes, per-pass horde cost, draw counts, visibility, CPU, GL, long tasks and engine GPU queries. GPU query sums may exceed wall frame times. The benchmark asserts real snapshots, walking distance, visible wave size, combat and absence of the other presentation.
- Close infected now submit their existing articulated distance mesh to depth cameras with the same pose row, floor support, joints and instance stream as the screen mesh. No additional uploads. Checks compare actual assigned meshes, layers, buffer identity and instance counts besides the existing 2,730 pose comparisons. Typecheck and check:horde passed.
- On M3 Pro at 1920×1080, crowd primitives across passes fell from 21.7M to 9.62M on average in paceT1080 vs paceT2hd, live rates 41.2 → 44.0 fps. At 1152×648 paceT1 vs paceT2, 16.7M → 7.99M and 54.1 → 59.2 fps. Live waves vary with frame cadence. One close-up (paceT2hd) showed a walker leaning through the near plane. Need better close contact posture and further optimisation before final measurements.

## 21:19 UTC · Bake and verify both visibility paths

- Rebuilt Realistic visibility for all eight campaign maps (105,534 tiles). The baker bounds simultaneous chapter builds by physical memory and logical processors with an optional CULL_JOBS limit. Three workers on this machine. The largest reported child peak was 1,010 MiB.
- `npm run check:cull` validated every enhanced table at 150 eyes per map, including instanced parts, architectural panels and 2,052 extra rays aimed through fake doors. 83,402,273 rays in the general sweep (49,840,233 instanced), no hidden surfaces in sight. All eight lobby starts and spawns used baked data. As in Classic, off-route jumps can require a local sweep.
- `npm run check:cull -- --classic` runs the same camera audit against the original Classic world including its ink geometry. The check now specifically reports Classic geometry drift instead of advising regeneration of unrelated files.

## 21:20 UTC · Keep close infected outside the eye

- Found the inside of a walker's head visible in an actual crowd capture. Added torso deflection around the hip pivot, preserved neck length and guided grasp contact toward the near shoulder using the nearest visible survivor or teammate position. The inputs affect presentation joints only. No change to root motion, floor contact, damage, hit volumes, camera, server or Classic.
- `check:jostle` compared 33,696 animated pairs over six walkers, six approach angles and 30/60/144 Hz. Minimum eye-to-head pivot separation 0.154 → 0.366 m. The feet, knees, pelvis and root agreed exactly and the complete pose was identical outside contact range. Rig, pursuit, carriage, footing and TypeScript passed.
- In `contact1` the first camera check incorrectly used the original teleport position. The game naturally separated the player and walker by 0.203 m. Rechecked using actual positions (`contact2`, `contact3`, `contact3C`). A staged attack on a real server actor measured 0.382 m from each perspective. Inspected both. Live high-density benchmark `paceT3hd` had no frames within 0.227 m of a walker head pivot. A pivot test is a proxy, not a proof of every vertex clearing the camera.

## 21:30 UTC · Keep close-up detail and avoid shading the hidden crowd

- Three attempts at a middle walker representation. Unconstrained spatial clustering joined hair with different RGB565 pigments (bright specks in ranks1). Preserving locks separately fixed that, but sleeves and straps still broke up. The chosen method traces the original parametric grids during walker construction, samples each surface independently, keeps closed loops and ribbon boundaries, and uploads only another index buffer. Final ranks3 on all six walkers, 21,953–23,553 triangles vs 68,259–81,322 in full. At 3.8 m, RMS per channel on a 180×218 crop was 3.32–4.12/255 relative to full vs 5.22–7.03 for the distant representation. Full detail remains on closest bodies.
- Depth-only pass for near and middle groups reuses the skin, vertex buffers and instance stream. A first version matched 91 bodies exactly with and without the pass (crowd4, 57.8/44.1/58.0 fps), but the order test caught a changed equal-depth policy. Biased the preliminary depth away two device units to preserve strict LESS in the colour pass. check:order 0 passes without modifying its requirements. TypeScript and check:horde passed including all three bands, depth streams and 2,730 exact pose checks.
- Revised crowd5: private ch5b at 1920×1080. Live contact 59.4 fps, close crowd 55.9. With camera and 87 displayed poses held, 59.7 fps with depth, 38.5 without it, 59.6 with it restored. The two depth captures were identical. Six of 2,073,600 pixels differed from single pass, maximum channel deviation 25, mean maximum per pixel 0.0001/255.
- Added `--study` to the live benchmark for this fixed-pose comparison. Added `--profile=CH` for local CPU samples (DevTools format), per-site inclusive and exclusive time, long tasks and texture inventory. first0 and first5 show 1,169/746 ms under Stock.load respectively, vs 2,168/1,818 ms total world construction. This is a CPU sample separate from performance trials.

## 21:35 UTC · Stage procedural scenery when a camera can see it

- Added bake:stock and check:stock. Measured 740 unique near/far unions over eight maps and the Testing Room without a name collision. An unknown or uncatalogued model always builds eagerly. PVS and order verification, offline measurements and the development flag stream=0 can still build everything. Each game world keeps its own generated meshes and disposal list.
- At 1280×720, first0 vs roll0 cold startup traces fell from 3,393 to 2,559 ms through eight frames. Lobby ready 2,866 → 1,762 ms with first render stall 412 → 706 ms. Only 89 of 669 detailed and distant variants constructed, vertex plus index allocations 158 → 64 MiB. first5 vs roll5 3,074 → 2,723 ms with 44 of 474 variants constructed, 91 → 42 MiB. CPU profiles include instrumentation.
- cullEarly and cullLazy compared six fixed views on every campaign map at 896×504. 47 of 48 PNGs identical, one pixel differed by 4/255. Typecheck and catalogue regeneration passed. In retire7 the Realistic guest left and rejoined a Sharp host four times. From the second return the same 461 buffers and 67 textures were allocated on entry. The moving menu camera between joins had 57–59 textures. Each change left 46 programs and four queries.

## 21:37 UTC · Preserve the lighting bake while reducing its cost

- Reused sky and openness fields plus a pair of alternating lower-floor banks. Classified each tile once. Expanded the inner 3×3 kernel in the same summation order and retained clipped kernels on borders. Computed SHA-256 over 24 actual source textures (light fields, fixture/floor records and ground contact) from eight headless chapter builds before and after, byte-identical. check:lights and typecheck passed.
- roll0 → blur0 and roll5 → blur5 CPU traces at 1280×720. Time under bakeLightMap dropped 206 → 155 ms in ch1 and 248 → 169 ms in ch5b. Before this change, dashBefore and dashStage confirmed 59–60 fps on the 144-frame approach with eager and on-demand models respectively. Both still had a large task when the first wave of 96 walkers arrived.

## 21:44 UTC · Prepare common actors and foliage away from the renderer

- A single short-lived Realistic worker starts before the renderer loads. It returns one cutout sheet, plus 16,715,904 bytes of transferable rest geometry, skin and three levels of indices for six common infected appearances. Upload once on use. No second mesh when an actor enters early. Both waits have timeouts and the worker can be blocked completely. The 866-model check now independently regenerates the older merged streams, transfers each new payload, checks array detachment and compares bytes. Rig (63,395 frames), horde (2,730 visible poses), typecheck and production dependency tests passed.
- First attempt started late and repeated the leaf painter on the main thread. A CPU-only offscreen context was independent of GPU startup but differed visibly in aggregate colour after a lost context (recovery4). Restored hardware rasterisation and gave each source the same restore path. Added review:realism -- <label> --restore=0 [--blocked] [--release]. Reads the resident 2048² RGBA8 contents via a framebuffer and exercises WEBGL_lose_context. recovery6 (bundle), recovery7 (development), recovery8 (bundle, no workers) each retained its own exact SHA-256 after restore, 42 programmes and 250 draws. recovery2 Classic retained 23 programmes and 137 draws without enhanced art. Canvas edge rasterisation can differ between main and worker painters. Late workers still fall back.
- The new --release flag serves the built client on loopback and connects to the same local game server. primeT profiled ch5b at 1280×720 with 1.4 ms waiting and 2,096 ms to eight engine frames. dashPrimeR ready at 1,521 ms, a 407 ms first rendering task, a later 84 ms task on wave entry and 59.6–60.0 fps across running, contact and crowd. 40 shots, 26 deaths. Release PlayCanvas omits the debug total primitive count.

## 21:50 UTC · Compress chapter visibility and audit the on-demand renderer

- Compared a short-history match coder, deflate and byte-wise rANS. Chose the latter with seven groups based on the preceding delta byte and a packed lookup for decoding. This is synchronous, no network request for a library or separate browser feature dependency. The eight Realistic tables went from 9,175,388 → 4,946,800 Base64 bytes (gzip 4,330,073 → 3,720,733). The largest, ch4, now uses 1,462 KiB vs 3,011 KiB. Node decoding 3.4–26 ms per chapter over five iterations. Invalid data invokes the existing live visibility fallback.
- Repacked and compared every output with the uncompressed table at c53b44a. All original bytes preserved. The full cull check also runs synthetic streams, corrupt checksums, truncated input and a re-encode of every table. Those tests passed separately. The baker checks every new table before writing. Classic data and its original loader remain untouched.
- Full streamPvs ran against the packed tables and deferred scenery, 1,200 eyes, 83,402,273 rays (49,840,233 instances) on eight chapters, zero hidden surfaces in sight. bridge1 loaded the bundled ch4 with baked visibility and ran at 59.75 fps, 18 ms p95 interval at 1280×720. Production build now passes without a large chunk warning. Typecheck and client dependency check passed.

## 21:52 UTC · Reduce ground texture allocations while travelling

- Cropped the 32-tile base canvases around their actual receiving geometry and shore patches, keeping gutters and absolute brush extents. At long range a newly streamed sheet can start from its second mip. Full detail comes in via the existing spare-time paint budget and stays until unload. No changes to dry vertices, upper-floor textures, text, gameplay or Classic. check:ground (236 pages, 588,486 addresses) measured maximum Float32 UV error 0.000029 texels and 167,772/230,512 cells needed. Typecheck passed.
- Compared cullLazy, paperViews and folioViews at 48 cameras on eight maps. Cropping changed 337 pixels by at most 2/255. Distance sampling changed a further 58 pixels on one camera, at most 1/255. Inspected the beach, pier, toll lanes, warehouse and the zoomed and unzoomed road.
- New --bench=5 --travel --release performs a 33 m run along the coast road, zoom, turn and 31 m walk back. travel1 (paper=0), travel2 (paper=1) and travel3 (both changes), 1280×720. On the return, engine-reported texture memory 388 → 345 → 322 MiB. No distant low mip remained after zooming. Travel3 p95 intervals 19–20.3 ms, maximum 26.4 ms after warmup. Live movement and page boundaries vary. Fresh all-chapter bake started after the edits.

## 21:56 UTC · Four graphics choices and one live room

- releaseQ and releaseZH repeated all five selections, Sharp first launch, saved Balanced, form restoration, both cross-presentation warnings and cancellation during active play on the production client. One graphics context per client, one audio context while in play, snapshots continuing behind both warnings. Confirmed disjoint production entries and styles and the absence of enhanced worker requests in Classic. Inspected screenshots in both languages.
- company1 and company2 used four independent Chromium profiles, one private Testing Room. In company2 the Fastest host ran 768×432, Sharp (default) 1536×864, Realistic 1536×864 and Balanced 1280×720. All saw the other three players. Classic used 2,617–3,187 vertices per teammate, Realistic 49,205–52,353. One game socket, audio context and GL device each. No Realistic worker in Classic. This test stages encounters via the Testing Room control API, then uses the regular motion, interaction, damage, healing and inventory paths.
- Shared movement settled within 4 mm in company2. Compared received shot, defeat, shove, AI down, revive and pickup events across all four clients. Realistic revived Fastest and all reported 30 HP. Balanced picked up item 13 from the rack with E. Sharp and Realistic held separate switches to completion, both credited with identical DONE events. Then all four fired at a frozen large Pillow Pile through the real damage threshold. All saw 60 accepted shots with contacts, one split, the same two child IDs and no parent. Inspected the four perspectives and both presentations during the split and switch hold. Reproduce with review:realism -- LABEL --party=all --release --width=1024 after npm run build.

## 22:05 UTC · Quality changes while entering and leaving a private room

- Extended the browser selector check to change the presentation on the form submit frame. Chromium reported WebSocket.CONNECTING at the moment of selection. The game still entered and received more than twenty snapshots. After the test closed its own socket, a fresh lobby applied the queued setting. Tested the reverse from the running game, including live changes through all four scale caps on the same connection. No new socket or sound context at either return. Added assertions on production entry chunks, CSS isolation and preparation worker requests.
- queueEn and queueZh passed the complete --quality --width=1280 --release workflow in English and Traditional Chinese. The reload-and-leave buttons, cancellation and deferred changes used the public controls. Only the disposable test client simulated connection loss.

## 22:10 UTC · Both campaign loops with four independent graphics choices

- line1 and line6 used the production bundle in four independent Chromium profiles and the local development server. Reproduce with --party=campaign --chapter=0 --legs=4 --width=944 --release or --chapter=4 for the second campaign. Fastest hosted the first, Realistic the second. Each test jumps to each map's last objective under developer invulnerability, then walks using the live inputs, collision and stairs. Three clients enter first. Checked that no early win fires, that the fourth starts the real end sequence and that the scores, next-map index and reset tuple match. Both loops returned to their own first map in the same room, same IDs, one AudioContext per client. Both two-part transitions preserved the supplied SMG and 47 rounds. Other transitions reset primary and inventory. This covers all eight exits, not a start-to-finish playthrough of every objective.
- Maple Tunnel required defeating the Snorer before seeking a path. Quiet mode retains step bosses and their children. With all director activity enabled the party descended from storey 2, moved up the lane, and used normal aim and fire handling in three inhale windows. Verified three bubble pops, two lane changes, roll off, then door 14 opening in order on all four clients. Cleared eight remaining contacts through regular client input before the final walk. Two previous runs hit obstructing companions after the gate opened. Debug calm only removes non-scripted enemies. Updated the driver to handle them, with no changes to Room, hit detection, collision or player speeds. Inspected the tunnel, team scoreboards, part transition, train and campaign restart. line3 separately repeated the three exits from ch5b onward.
- Re-baked all eight PVS files after the ground atlas edits. Byte-identical to the compressed tables. Full culling check underway.

## 22:12 UTC · Distinct ordinary infected within shared draw groups

- Mapped a walker id deterministically to the shirt and trouser dyes, skin and hair, age, temple discolouration, build, facial proportions, handedness, posture and pace. Reused the sign and spare integer range of the ground-contact channel, leaving the pose texture size and instance layout alone. These changes are local to Realistic. Player and target coordinates, collision, attack timing and the six base wardrobes are unchanged. The old appearance is available in the studio with no identity parameter. Added --query=identity=NUMBER to fit one.
- Inspected walkingA and running samples, walk1–4, wardrobe0/5/8/17/20 and actual 96-person play in multitude1 and multitude2. The first run saw the crowd pin the camera against a crate. The second showed distinct infected at arm's length. Avoid these runs for timings due to concurrent testing. A shader build caught a reserved variable name and was fixed. The updated check-horde verifies 2,730 visible pairs including reuse and contact data. check-rig passed 63,395 frames. The head gear and haircuts still repeat frequently.

## 22:17 UTC · Crowd silhouettes and the final visibility audit

- The top three bits of the actor joint attribute now mark connected accessories. Per-id headwear, carried mementos, bangs and hanging locks vary on the same six ordinary meshes. The prepass, shadow, far and middle draws all use the same selection. New check-models assertions catch any triangle straddling attachment groups in the full or reduced mesh. Retained the original triangle budgets, including the Nurse patient, which uses the same hair as one infected.
- Inspected locks1/3/7/13, collar1/13, collarRun, collarSide and neckline1/13/Side. Filled a cropped scalp that was exposed when a cap was absent. Added a separate skin surface inside the neckline and reshaped the shoulder line. Corrected the remaining rim of dyed cloth at the neck. Type, pose and geometry checks passed (866 models). multitude3 on the 1440×810 coast road showed the mixed crowd and 24 kills with 59.8 FPS during contact, then 59.4 with the camera in the crowd. This run also exposed conspicuously large particle streaks near the camera.
- finalPvs completed all eight tables. 1,200 eyes, 83,402,273 rays including 49,840,233 instanced, none of the tested culled parts visible.

## 22:21 UTC · Clear the line of sight for squad labels

- The Chapter 6B handoff image showed a name superimposed on the briefing. Realistic mode now projects action-first, near-to-far labels into free space above the player's head. It keeps the aiming point, text, and roster clear and hides a tag when the alternative is detaching it from its owner. Layout dimensions come from resize observers outside the frame loop.
- Added a four-profile test with three teammates in a line. First pass lost the third name to the displacement limit. In `stack1 --party=labels --width=944` all three fit above the reticle, yield to the chapter card, and reappear on input with no overlap. Inspected all three frames. Both roster probes saw one WebSocket, game WebGL context and audio context per client. Typecheck and the eight-map draw-order suite passed.

## 22:23 UTC · Read the flinch at arm's length

- Added a reproducible close-contact sequence (`--encounter=near,react`). Inspected the same frames at 1280 × 720 in `spatter0` and `spatter1`. The long opaque red spikes across the face were the old water-splash shutter. Realistic impacts now have their own short exposures, lead droplets and satellites, depth-dependent footprint, size-dependent drag, and transient mist which absorbs the flash. The shared particle draw and hazard slots stay bounded.
- Typecheck, contact packet/validation tests and effects stress passed, including new checks for wet and dry impacts, shutter, distance and lifetime. Inspected the new reaction in actual 96-walker combat on the weighbridge road (`multitude4`). At 1440 × 810 on this Mac, 59.1 FPS contact with 29 kills and 59.7 FPS surrounded, versus 59.8/59.4 in the previous run. These are live runs, so the poses and counts vary.

## 22:32 UTC · Paired desktop recordings with the two live stereo outputs

- `company3 --release --party=all --width=1024` reconfirmed movement, co-op help, pickup, joint switches and Pillow Pile splitting. All four received identical recorded events. Walking endpoints differed by less than 3 mm and all four reported 30 HP after the revive.
- Extended the local capture tools. The compositor timestamps include the actual WebGL game and DOM HUD. The two AudioWorklets tap the final local mixes and check a silent side-channel counter for missing or repeated samples. Anchor the WAVs to the output clock. Select the nearest real frame from each client on one shared 30 Hz timeline. FFmpeg encodes each client plus a paired H.264 file with both AAC stereo tracks. FFprobe checks dimensions, duration, channels and frame counts. Dev controls only. No production recorder, imported media, microphone or server changes.
- Two initial issues were specific to recording. The guest driver waited for a Testing Room object in a campaign. Headless Chrome cropped 143 pixels of the emulated view. Supplied the chapter to both clients and sized the native view after two frames. Inspected `take4` (synchronisation), `take5` (16.6 seconds on the toll road) and `take6` (23 seconds at the start of Chapter 1). Run with `--release --pair --mixed --classic --stage=record-sync`, `record-apron` or `record-opening`. All present live play with no forced stops. The toll road uses a debug jump, invulnerability, staged supplies and a server wave. Its 112 shots, 56 kills and 2 shoves matched. The opening uses normal pickups, radio, door, movement, director and damage. The last frames of take6 exposed an intermittent delay, being investigated. All WAVs verified continuous and unclipped. Only objective audio measures available in this session.

## 22:37 UTC · Avenue rescue and first-contact stalls

- Added `--stage=record-aid`. Both directions worked in the rain on Chapter 1 (`take7` and `take8` with Traditional Chinese). Staged eight server walkers and the initial positions. Normal health, crowd collision, pistol, shove, incapacitation, clear, movement and E-hold brought Mara back on 30 HP. Inspected Ren's aid pose, the matching view from the ground and the change of state.
- `take6` and `take7` showed long waits at a first impact while recording. The latter had 165/229 ms frame gaps with under 2 ms game update and about 1 ms render submission. Separate 1152 × 648 first-hit, stacked overlay and actual damage tests (`--bench=0 --injury --release`, with and without post) had no frames over 50 ms. Avoided accelerated small-canvas interleaving by requesting software backing for the stamp sheets. Only a changed film needs to reach the compositor.
- Inspected the same rescue in `take9` and the unassisted opening in `take10`. Both browsers delivered distinct frames at all 558 and 693 sampling points, worst offset under 14 ms in each. `injury2` stayed at 59.3–60.1 FPS. This improvement is evidence from the repeats, not a universal guarantee. The recording tap uses an independent sample counter. All these mixes stayed continuous, including an occasional 128-sample worklet timestamp wobble. Typecheck passed.

## 22:46 UTC · Close hand anatomy and shared support pose

- Compared seven first-person items at 1920 × 1080 plus the changing hand position during reloads. In `gloves0` and `gloves0b`, separate rods left black lines across the joints. Skin protruded through the wrist when the arm rotated. Wrapped the nail bed, subtle cuticle, fingertip ridges, folds and mottling around a continuous shaped surface. Anchored the chart to each digit with axial distance and parallel transport. A single uniform supplies the survivor complexion. The new path only executes in Realistic first-person shading and takes no new textures or draws.
- Inspected `gloves1`–`gloves4`, including day, low health, shove and timed reloads. Reduced an over-dark nail edge, shortened the exposed skin inside the cuff and corrected the wrist orientation under larger items in both views. An early version put one remote wrist 46 mm beyond reach. Corrected the target and verified all 10,112 samples under 1 mm. Inspected remote views from both sides in `gloves3c`, `gloves3d` and `gloves4d`. Poses still approximate contact and fingers can intersect during transfers.
- Typecheck, 63,395 pose samples, equipment motion tests and 866 generated models passed. Added geometry checks for all five continuous finger charts and material boundaries, now including the seventh pose, across eight looks and both hands.

## 22:54 UTC · Keep faces readable in the beam

- Reproduced the chalk-white flashlight response from the rescue clip on each of the eight skinned cast members at a fixed distance. Matched comparisons in `lamp0/1/2/4`, `sitter0–4` and `rim0–4`. The beam now reflects in a small point on the visible cornea. Changed return from skin, preserved the warm diffuse lobe and added socket, cheek and lip variation in moving rest space.
- Adjusted cheek folds, eyelids, corners, lip seal and chin relief. Inspected all eight open mouths at the same speech level (`voice3`) and four hurt responses (`weary3`). Kept the original expression controller, teeth and joints. Cut the first continuous ear surface back to 30×14 after the patient exceeded 52,000 triangles. All 866 models and 5,740 corneal vertices pass. Corrected sideburn gaps, the back hairline and the exposed round core of the hair ties using curved overlapping locks (`back4/5`, `bun5`). Fine strands can still alias and some lip shapes are stylised at close range.
- Two live 1512×851 visits with the Sharp and Realistic clients swapped (`radioHouse`, `radioCall`). Inspected the actual opposite views, speech, recoil to an interrupted radio line and gaze following the other player. Observed peak mouth angles 0.106/0.105 radians over 135/136 samples with unchanged network aim. Typecheck and expression tests passed.

## 23:01 UTC · Desktop load at 1080p and 1440p

- Measured 96 server-spawned walkers in a private live room on the coast road. Fresh production tabs, one at a time, default AA at DPR 1. `fleet1080C` and `fleet1440C` (Sharp) held 59.8/60.0 fps through contact and 59.8/60.1 in the crowd. `fleet1080R` and `fleet1440R` (Realistic) gave 59.5/41.9 during contact and 54.1/40.3 in the crowd. At 1440p the latter submitted a mean 4.17M actor triangles in the colour pass alone. Release strips the engine total primitive counter, so use the explicit pass counts in these production runs.
- Five departures and re-entries on each presentation (`returnR5` and `returnC5`) with the other preset holding the room. The guest retained the same context, output and renderer throughout. Realistic stayed at 67 textures, 46 programs and five cameras on entry, Classic at 47/23/two. The original host and invitation stayed intact.
- Added a GL renderbuffer storage audit. With both cameras feeding resolved textures, only full-screen passes reach the final canvas. Omitted another multisampled backbuffer in this case while keeping the direct paths and Firefox on the engine's policy. `spare1` vs `spare2` at 2560×1440 verified two retained pairs of 4× RGBA8 / depth32f, one removed pair of 4× RGB8 / depth24-stencil8 (about 98 MiB of nominal payload before alignment). At 1736×977 on three maps, all nine `spare4` and `spare5` shots matched byte-for-byte. On the live road the approach improved from 58.4 to 60.0 fps and contact from 41.5 to 48.3, with different live opponents near the eye. Close crowd was 37.9 fps in both.
- Tested prepass order using `--depth` with the same posed meshes, camera, room and device. `spare1` at 1440p showed 41.7/41.8 fps after the main solids and 45.8/45.9 before them. All screenshots identical. At 1080p `spare3` was refresh-limited either way. Three pixels changed by at most 4/255 across the two orders. Inspected the approach and both close-up reloads. The order validator initially reported a changed colour tie between a survivor and a depth-only draw. It now validates strictly positive bias, matched shader and disabled colour writes for that pass and keeps every comparison between colour rows.

## 23:07 UTC · Conservative articulated visibility in the crowd

- Kept the original all-pose frustum test for animation, lighting and shadow membership. Each ordinary walker now has a compact bind-space box for each joint, including both ends of every blend. A second check can skip full or intermediate colour and prepass instances only if an entire pose lies outside one plane. The same instance buffer retains the excluded poses in a tail used by the cast layer. Reflections, floor compression, special actors and unknown geometry retain their conservative path.
- `check:horde` passed all prior 2,730 twin-pose and 2,426 shadow ring comparisons with the original boxes. Reran each frame through the new path, verified the streams and independently skinned 1,311,609 vertices belonging to 28 omitted draws. A common plane excluded every vertex of each such mesh. Typecheck passed. Chromium linked the shaders on the M3 Pro.
- Browser `--tight` reverses the decision on a held crowd. `fringe1` 1440p kept all 69 casters and submitted only 35 colour instances (44.1 → 47.1 fps). `fringe2` 1080p had just one outside the view, still 59.9 fps in live play. `fringe3` 2880×1620 with AA off showed an extra actor arriving during one of the held windows. Updated the harness to count packets but stop consuming them after the live sections. `fringe4` at 1440p had 78 casters, 50 visible submissions, 45.2/45.3 vs 47.7/48.2 fps. The four PNGs within each of those four runs matched exactly. Large visible crowds can still exceed 16.7 ms at 1440p.

## 23:13 UTC · Specialise the skinned material

- Measured the pigments and material numbers of every near and far costume, including the heavy encounters. Compiled out branches for building cladding, timber tools, pallet wrap, marine panels and other unused finishes from the actor pass. The moving hands and every world material keep their own branches. The cast in the world always samples world-space exposure. Added an explicit check to the 866-model audit to reject future unreviewed materials.
- `--tailor` changes one shader define while the room and all actor poses are held. A first pair of probes stopped at that switch due to a duplicate local name in the test expression. Corrected it. `narrow3` at 1440p on identical content averaged 47.6 / 47.6 fps with all branches and 50.8 / 51.0 with only the cast finishes. All PNGs matched exactly. `narrow4` with MSAA off at 3840 × 2160 gave 39.7 / 39.7 vs 43.4 / 43.3. Only one of 8,294,400 pixels changed by 1/255. During the actual moving crowd, prior to the controlled comparison, contact at 4K averaged 34.9 fps and the close crowd 40.6. This is still expensive on a laptop GPU.

## 23:15 UTC · Run the same developer guide on the checkpoint and both presentations

- Updated the 1152 × 648 graphics audit to choose one presentation consistently for private play, the guide and each map view. `--realistic` opts into the new presentation. Both `probeClassic` and `probeReal` matched all seven stored camera poses and repeated each frame exactly. The checkpoint guide itself sets a random idle phase on construction, so subsequent audit visits seed model creation.
- Added `npm run check:gallery -- <label>`. It reads `c2d169c` through Git into a temporary, loopback-only client directory with the installed dependencies. Realpath resolution fixed a Vite allow-list mismatch. The checkpoint's guide crashed at the first of twelve new infected entries. Supplied only missing text and idle-pose lists to that temporary guide so its original code could display all its original models. The current dev guide now has matching English and Traditional Chinese encounter descriptions. This does not alter the player-facing Classic interface.
- All 24 infected and 25 equipment captures (1152 × 648, same model seeds and orientations, raw canvas without text) matched the checkpoint byte for byte in Classic. All 49 reassigned appearances differ in Realistic. Inspected the contact sheets from `compare2`, where small supplies were tiny and one long prop clipped the frame. Sized enhanced equipment by its swept radius and centred it on the turntable, then inspected again in `compare3`. Both audits matched all 49. Typecheck and translation checks passed. Updated the art brief for desktop play.
- Added an offline comparison of pose, file, repeat and per-pixel differences for the forthcoming complete campaign capture.

## 23:18 UTC · Desktop browser coverage outside Chromium

- Added `review:browser` for a private Firefox profile and an isolated macOS WebKit view built with Swift. Both run the production dist on loopback, request a private room from the ordinary server, walk, approach a walker, capture an engine frame without DOM and verify a shot in an incoming snapshot. Assert a single world canvas, baked PVS, shader links, separate code, CSS and PVS files and no preparation modules or workers on Classic. The first WebKit run was occluded. Bringing the test view forward restored frames. Firefox on this Mac also needed a visible window.
- `firefox2` (1152 × 675) and `webKit3` (1152 × 648) passed and were visually inspected. Both linked 23 and 45 programs respectively in Sharp and Realistic. Classic launched zero workers. Realistic started separate preparation and prewarming workers. WebKit had active audio in both. Firefox kept AudioContext suspended with this synthetic DOM click. Its subprocess log includes a platform texture diagnostic and channel closure on SIGTERM. No JS errors or failed program links appeared in either mode. These are brief compatibility tests, not performance measurements. Typecheck passed.

## 23:23 UTC · Matched desktop cameras on eight maps

- Captured `classic-final` and `after` sequentially. Both sets contain 206 fixed poses and a second independent screenshot of every frame. Ran `review:compare` against `before` from c2d169c, checking 618 image hashes, 618 repeat flags and the camera transforms, step, projection and framebuffer sizes. All Sharp poses matched, 194 frames byte-for-byte. In the other 12, 257 pixels changed by at most 1/255 and three by 2/255, out of 240,278,400. All 206 Realistic frames differed from the checkpoint. The Classic lever view on the amusement park map is exact.
- Inspected the full Realistic set at contact-sheet size and checked individual details. The opening crossroads has a bright flat fog cutoff at distant rooflines. Tiled ground in the diner and hospital is too evenly clear. The freight depot, forest clearing and weighbridge leave very large spans exposed. The highway canopy has a dark unmodulated underside. The coast shop, aquarium, boardwalk and park attractions have more identifiable silhouettes. Next pass targets evidence of use that can respond during play across all eight maps.

## 23:25 UTC · Keep graphics usable under disabled or exhausted browser storage

- Reproduced two production failures with the actual quality menu. `privacyFail` threw during lobby boot when the storage property was inaccessible. `quotaFail` reverted Balanced to Sharp although the control had accepted it. Protected the lobby reads, verify numeric writes as well as the presentation, and keep only display preferences in the current history entry when durable storage fails. Label that scope in English and Traditional Chinese. Do not attach it to a link or copy names into history. When session storage itself is disabled, form drafts cannot survive reload.
- Built and ran the ordinary flow in `quality1`, blocked local and session access in `privacy1/2` and full quota in `quota1/2`. Verified settings in screenshots. Every run changed presentations both ways, cancelled in play, explicitly reloaded after a warning and queued a change while connecting and playing. The last two also changed language in each direction on Realistic, retaining the selection and opening no socket. Typecheck, i18n and presentation graph checks passed.

## 23:31 UTC · A passing foot, loose paper and the shock front

- Added an interactive Realistic-only layer fed by the same stride events as local, remote and infected contacts. Walkers can scatter examination sheets. Fire, surface strikes and explosions throw a small fan outward. Leaves gather outside. The sixteen generated cutouts include local news, transit routes, ward forms and tickets in the selected language. Deterministic home positions, a bounded moving neighbourhood, support checks, damped spin and lift, local shadow and wind. One transparent draw, no changes to the static geometry, PVS or simulation. Only the visual flights are integrated locally. Five new paper foley takes through the spatial bus with a crowd limiter.
- Checked 27 repeated camera views across all chapters in `wind0` and `wind1`. Close views in `blot0` revealed that the ink and paper lacked the scene's brightness response. Shared the filmic response and checked `blot1`. In the Testing Room `sheetwake0`, walking with W threw two papers and triggered the sound cue. A staged cosmetic blast then lifted three. All landed. Inspected the seven frames. The headless test sampled 192 homes on eight maps, 1,890 landings and a long frame. Peak 330 of 368 instances. Typecheck, i18n, effects and sound passed. 574 synthesized takes, 447.02 s before reuse and looping.
- `ledgerCost --bench=5 --release --width=2560 --memory --paper-cost` recorded 52.23 fps live contact, 48.61 fps surrounded. With the same final pose and lighting, 63 sheets added one draw. Two 127-frame intervals with paper averaged 57.95 and 58.42 fps, the two without averaged 58.22 and 58.17. The difference was below run-to-run variance.

## 23:38 UTC · Height, weather and rooftop silhouettes

- Added angular night and morning extinction to the enhanced surface fog. Keep the sunward band around dawn. Under the cloud ceiling, terrain and roofs recede into a cooler ridge. The existing volumetric pass now also carries low outdoor mist through the illuminated streets.
- Inspected rendered ridgelines, the château approach and rain on the avenue across ceilingFog1–3 and the 23.37 s two-browser drizzle recording. In that normal-director start, Sharp and Realistic left the laundromat and reached the street. All 701 compositor samples on both sides, both sound mixes and shared events were captured. The recording also exposed the old bright rounded slippers in the path. Typecheck passed.

## 23:44 UTC · Follow the sleepwalkers through the rain

- Inspected two angles of the recorded pink object on the avenue. It was a sleepwalker clue. Replaced the generic enhanced trail geometry with lined open slippers, a stuffed pillow and an asymmetrically folded gown with piping and waist tie. Kept the seeded layout and direction. Found one out of 117 plain trail anchors inside a crash barrier. Drop its visual group on the closest open cell of the same storey. No collision or chapter edits.
- Compared trail0–3 and trailTC3 in Chromium. The arrow, new street type, wear and fasteners read in English and Traditional Chinese. Enlarged the small pavement insert in the existing atlas. A size survey turned up tall chapter sheets, up to 6148 texels with the old row packing.
- Inspected crane0–2 around the Exit 11 objective. The flat black overhead was the roof of the crane. Added an underside, lighting strips, rotary gland, conduit, corner gussets and weathered steelwork, and moved the counterweight outside the cab diagonal. Matched poses repeat. Typecheck and chapter 5A depth ordering passed.

## 23:45 UTC · Bound the sign sheets on all eight routes

- A first-fit shelf packer compares sheet widths before committing the atlas. The maximum side in eight headless world builds went from 6148 to 3209 px, retaining every insert's resolution. Total area fell 7.33% against the enlarged boards under the previous row strategy. Maps load one at a time. The smaller-device fallback shrinks inserts together.
- New check:ground cases fit 137 mixed plates into 4096 and 2048 bounds with disjoint gutters and repeatable output. The existing 588,486-address test passed. Inspected trail4, trailTC4 and eight views from the 32-view atlases run. No repeat mismatches. Started the complete visibility rebuild.

## 23:52 UTC · Tailor the squad at co-op distance

- Needle, gusset, button and clasp studies revealed projected stains jumping across the shoulders, a swollen elbow and visible skin crossing the glove closure. Compared the same poses under side light and a teammate torch. Filtered the twill, wrapped yarn around the limbs and used two continuous grain fields for the nap. Rain absorbs into exposed fabric. Restricted that material path to skinned actors.
- Added directed folds, elastic, seams, a doubled elbow and a sewn harbour emblem. Kept one body draw. Reused the first-person compression wrap on the remote forearm. The model audit caught a degenerate pole in the embroidery. Changed to a square-to-disc mapping and passed all 866 models. Inspected reload keyframes and a live Sharp/Realistic pair (tailor5). The join can still intersect at extreme wrist angles.

## 23:58 UTC · The neck, nape and loose hair

- Side-lit turns and rear views caught bright scalp through ears, a pinched lip and a dark join on the undercut. Recessed the temples, varied the edge locks, reworked the bridge from jaw through nape and compared sideLit0–3, backs0–2, flight1 and the torch studies. The hair still reads as bundles at close range.
- The 23rd pose joint lets loose ends settle on a turn. Keeps the roots attached, costs 48 bytes in a full pose, handles frame hitches and resets with the actor. Measured 19 mm peak travel across 30/60/90/144 Hz, at most 0.12 mm divergence against the fastest sample. Checked 63,395 pose frames, 19,764 fall frames, 2,730 instanced crowd poses and all 866 catalogued models. Typecheck passed.
- All eight Realistic visibility tables rebuilt. Both full culling checks underway. Stock survey found 740 stable names. No authored collision or motion changes.

## 00:01 UTC · 13 Dec 2026 · First contact in a live opening

- Replayed the original campaign start at normal difficulty, without developer spawns or invulnerability. In drizzle the two clients acquired their equipment, answered Dispatch and opened the shutter but walked past the first wave. Updated only the recording driver to face what the respective client sees and follow them through the junction.
- Inspected the full-resolution contact and frame strips from flanks1. Both clients received the same two pickups, use, door, step, shove, 111 shots and 18 kills. Captured 883 frames at 30 Hz per presentation and both stereo outputs. One held frame on the Realistic side under concurrent checks. Found a bright burst of white lines on the local Realistic shove. Follow up on the hand contact and review the reaction on the second screen.
- The full order check found one depth tie on Nori. Lifted the gathered hair clear of the nape. Repeated the 66-mesh inspection and the complete eight-map order suite with zero errors.

## 00:05 UTC · Debris and sound at the hand

- Preserved the two-field shove for a miss. The server can now append ids it already accepted for the ordinary response. Uses no extra client input or validation path. Unchanged knockback, damage, timing, stagger, boss overrides, revives and Classic burst.
- Realistic reads its own and peers’ contact ids before removal. The shoulder impulse travels to hands and neck and ejects a fine fan of rain and lint. Added a synthesised cloth compression and low thud at the nearest body once per group. The first reproducibility assertion found the general plume emitter’s rotation depended on previous effects. Give this puff its own repeatable orientation.
- Contact check covers rejected, empty, accepted and grouped shoves for two receivers. check:effects and typecheck passed. 578 distinct procedural takes passed check:sound. Tested jolt1–5 with both mixed assignments and a pair of Realistic clients. Inspected shoulder, hand, side and reverse shots. Verified two reactions with one contact sound, lethal shot, defence and recovery, no audio trips. The hand can still fall short of the visual centre at the edge of the original reach.

## 00:05 UTC · Complete the visibility rebuild

- Rebuilt Realistic on the eight shipped maps. Verified 85,864,989 visibility rays from 1,200 viewpoints against its geometry and 41,908,035 rays from 1,200 viewpoints against the unchanged original Classic tables. No sampled visible surface was culled. Peak resident memory of the offline bake was 921 MiB for chapter 6A. Full world drawing order passed on all maps.

## 00:09 UTC · Different faces at contact distance

- The same light, eye and id over the six meshes (patients0–1) exposed a fringe spanning the forehead as a straight blade. Wrapped it around the underlying head contour, adjusted jaw, cheeks, lip and lid shape per base and fitted jaw and eyelid motion per walker. Compared under soft light, off-axis, and in a torchlit run through patients7. The scar pattern and clouding now also depend on the replicated id. Keep the dark pupil readable through the veil.
- Replayed the in-game approach, hit, flinch, collapse, sight and movement tests in reeling. Inspected near contacts and the floor. Hordes, depth ties and tsc passed, including 2,730 pose comparisons, 1,336,727 shadow-only vertices and 13 crowd draws for the last 60 visible infected. The ragged and long cuts still have a solid silhouette at arm’s length.

## 00:15 UTC · The shoulder seam under load

- Reviewed all six walker variations under daylight and moving torchlight before and after changing the upper sleeve angle and seam, overlapping the torn hems and conforming the breast patch to the moving shoulder (`overcoat0–5`). Anchored the undyed fibres of the exposed gauze independently of the cloth dye. Wove the stained parts of the binding into the cloth response. Inspected `wardrobe-new` during a close approach, a hit and the next attack.
- Type checking, 866-model audit and horde pose tests passed. The latter checked the 2,730 matching poses and 1,379,315 individual vertices of excluded draws. Inspected `wardrobe1080` at gameplay distance as the wave arrived, during contact and reloading in the crowd. Production contact / close crowd results were 60.0 / 59.9 fps at 1080p, 51.6 / 48.7 fps at 1440p. No frame over 50 ms in either test. This is a live room, so the number and position of survivors in the wave vary.

## 00:16 UTC · Rebuild the untouched checkpoint on loopback

- Shared an isolated git archive helper between the gallery and the release workload. `--bench=5 --release --checkpoint` runs Vite from the original client, package, shared sources and configuration with the installed dependencies. Its private room runs on the same local server as today's clients. Rejects a checkpoint with a presentation selector. Cleanup handles failed builds and completed trials. No game client edits in this step.
- `original1080` was playable with the appended event fields. At 1920 × 1080, the original client's 96-infected wave, contact and close crowd ran at 60.0, 60.0 and 60.0 fps. `check:gallery -- gallery-final` passed all 147 views, 49 Classic identical to original, 49 enhanced distinct. As before, the guide fills the missing labels and idle lists for older enemy entries only in its temporary gallery directory. Type checking passed.

## 00:22 UTC · Film the Maple Tunnel with a partner

- Added `--pair --mixed --stage=record-tunnel --classic --release`. Use the same stair navigation as the four-client campaign test. Two browsers arrive after the checkpoint jump on chapter index 4 and descend 75.3 and 72.4 m under movement input before the recording starts. God, calm and gear grants isolate the fight. The encounter's own spawn, knockdown, cover test, health and gate are live.
- `rehearsal` couldn't hit the last bubble. Reviewed both interrupted views and the shared shot stops at the side of the red car. Moved both test players around it on the last roll. No edits to collision. In `rehearsal2`, both clients observed three pops, two rolls, the defeat and door 14 opening. 17 shots, 7 deaths, one door event on both sides over 1,049 frames, two stereo mixes and typecheck passed. Inspection showed the barricade still used a stack of very regular striped cuboids next to the new Snorer.
- Separately measured a depth-only index subset on a held 1440p crowd in `occlusion1`. Preserving 2.13 / 1.39 / 0.91 million of the 3.20 million triangles according to bind-space area increased material overdraw. Saw 48.6 / 44.9 / 41.2 fps compared to 50.8 / 50.9 for the full pass. The smallest set differed on three pixels. Discarded the temporary experiment, left the complete pass in place.

## 00:30 UTC · Close the false openings at the end of the tunnel

- In `obstacle0` the loaded gate prevented movement and fire, yet there were three broad daylight gaps. Built irregular bundled mattresses with tufted faces, ticking, welts, handles, numbering and tensioners in the footprint of the existing Realistic gate. The bundles tip and fall at staggered times in the original 0.714 s opening. No change to the shared door mask, room or Classic mesh.
- `obstacle1` read as closed but lost the backlight. Added a cabled ceiling, four high extractors and a mix of live, faulty and dead fixtures. Inspected from the gallery, road, below the fan, three positions of cover and the centre of the lane. `obstacle2` exposed loose spinning blades and straps buried in fabric. Turned the rotor axis into the shader's XZ plane before hanging the casing horizontally, moved the straps out of the quilting, constrained loose material to the cell and reduced the rather flat ceiling wash. Rechecked `obstacle3`. The test now rejects a blade that escapes its casing and any rolled edge outside the portal.
- Typecheck and all 877 models passed. The updated catalogue holds 742 stable variants. Rebuilt the affected visibility data for chapter index 4, 7,322 squares, 2,895 classes and 2,923 parts. `check:cull 4` passed 4,448,472 test rays at 150 viewpoints with no visible misses. Other chapters' static geometry was untouched.

## 00:32 UTC · Carry the boss encounter through the air and audio mix

- Replaced the screen-spaced streaks with a seeded 36 Hz front of condensation, grit and road dust. Nearby papers tumble when the gust reaches them and stay down behind cover or on other floors. At the actual door event, a spatial sequence of ratchets, drags, falls and settling debris traverses the cargo. Paper, feathers and dust survive the fall. Clearing a chapter now clears any active gust.
- Inspected the first two knockdowns, flanking shots, defeat and opening on the new paired 34.83 s production take `maple`. Both clients saw the 3 pops, 2 rolls, 16 shots, 7 enemy deaths and the open gate. Each recorded 1,045 shared output frames and an independent stereo mix. The passage reads clear after the cloud thins. The boss's oversized boots and curled sleeping pose are still stylised.
- Type checking, draw order on chapter index 4 and the effects suite passed. Tests at 30, 60, 90 and 144 Hz found 17 moving pages, 7 protected, and exactly 382 emitted particles in each gust.

## 00:39 UTC · Follow old traffic across the playing surface

- Added an original 1024² linear coverage texture with four channels for old vehicle tracks, boot soles, dried spills and trolley marks. Local gradients, staggered reflected offsets, weathering, roughness and independent projections mix them into the existing wet and dry materials. Broke the repeated cross-joints along wooden floors, wore the tongues of older boards and chipped concrete alongside expansion cuts. Shader and texture changes only, no added draw, mesh, simulation or PVS edits.
- Compared 18 repeatable matched views across eight maps in `residue1`. The tile in the laundromat had overly regular dark splotches, and long floors showed the same clusters of bootprints. Reduced the wash, changed its edges and hid stamp changes in a variable falloff. Rechecked eight cameras in `residue2`, including the hospital, diner and ballroom. Kept the transitions legible.
- Generation took about 22–27 ms in Node during development. One shared 5.33 MiB mipmapped image in Realistic only. Determinism, variant coverage and four seam checks in check:ground, typecheck, horde and release build passed. Browser shaders compiled on device. The optional standalone glslangValidator isn't installed. `yard1080` and `yard1440` with 96 infected on contact ran at 59.96 and 50.30 fps, then 59.77 and 48.64 in the close crowd. Neither run recorded a frame over 50 ms.
- Independently finished `allies`, `first` and `second` on the preceding production build with identical map geometry. The four distinct clients held their room and identities through both four-map loops. The final group checks, server scoreboards and map changes ran normally after skips to each chapter's final objective. The tunnel party reached the exit after three pops and both lane changes.

## 00:41 UTC · A full carry, handoff and split in the campaign

- Added `--party=fuel` and `--party=record-fuel` to the real four-client driver. Jump once to step 10 in ch5a with god and calm. The four profiles then walk through the shop to the yard, collect the three drums, hand one off via X and E, take the alley and service gate, fill the bus and operate both switches. No simulated switch or item messages, no position edits. The recording option samples the Sharp and Realistic clients' continuous view and mixes.
- `depot1` passed. Fastest deposited item 57 for Sharp and walked 70.8 m to the office. Sharp, Realistic and Balanced walked 64.3, 70.9 and 67.6 m with a load, respectively. The four observers agreed on every drum action, step, switch and barrier. Realistic held pump 4 and Fastest held the master switch to open door 6 and reach step 12. Typecheck passed. The four yard captures showed an uninterrupted, straight edge on the tall embankment in the north of the map.

## 00:53 UTC · Weathered highway cuttings

- In the four-player fuel run, long exposed banks still ended in a straight line. Added strata and staggered silhouettes to the tall cuttings on ch5a and ch5b. The first revision missed the top of the road portal. The second tested support at the correct storey. The third broke the uniform step heights. Inspected the yard, portal, road and grade in the eight views in cut3. Collision and authored routes are unchanged.
- check:vegetation covered 400 crests, 124 trees and 7,299 beds. Typecheck passed. Baked both changed visibility tables, respectively 3,074 classes for 3,121 parts and 4,269 classes for 5,146 parts. The two check:cull runs checked 150 eyes on each map. All 4,614,521 and 11,489,582 test rays passed. At the coast road the slowest observed update after a discontinuous camera move was 19.12 ms.

## 00:55 UTC · The last half-second of a revive

- Watched both sides of the rescue. The downed player returned to full height too fast and the free hand snapped back as soon as the status changed. Followed the 15 Hz progress through thigh rotation, heel pull, weight on one knee and a staggered rise. Release the wrist with the leg. Interruptions unload it. An instant recovery without assistance never braces in midair.
- The recovering player sees a shorter ease from the low eye. Aim, fire, movement transitions, mounts and reduced motion take priority. Hit origins, input, network state, revival time and Classic poses are untouched.
- The first rig run found a sole 11 mm below the floor. Recalculated heel height as the foot draws back. Checked all eight survivors and 12,456 new poses at 30, 60 and 144 Hz, including interruption. Lowest sole is now at floor level within rounding. Peak support wrist speed 2.50 m/s. Tested the visual eye through 243 Hz. Typecheck, rig, carriage and build passed.
- The first live observer test used a threshold above the resting hip. Calibrated the test inside the measured seated-to-standing range. In the production captures help and returning the middle of the lift took 350 ms in the helper's view and 216 ms for the patient, with a largest step of 25 and 54 mm respectively. Checked frame strips and shared down, assist, fire and kill events in both directions, including the Traditional Chinese view.

## 00:59 UTC · Clear the briefing, supplies and reticle at large text sizes

- Reviewing the co-op intro exposed a distance badge behind the first paragraph. The waypoint now checks the measured card bounds in the same cached layout as teammate labels. It returns as soon as the player dismisses the briefing.
- In the full-kit, full-team fixture at 150% and high contrast, the belt could obscure medicine and armour. Limited the belt to the column available beside the status display. Preserve every keycap and shrink only the silhouettes. The first prototype resized a sibling during ResizeObserver delivery. Deferred that width update. A small desktop window exposed another issue, with the enlarged roster covering the reticle. Trimmed excess space around the consumables and the crowded roster.
- New browser coverage runs a real viewport resize loop at nine desktop sizes from 800 × 600 through 2560 × 1080, three HUD settings and 200% captions with full inventory, armour, all treatments, a stimulant timer, eight squad members and dialogue. All 54 English and Traditional Chinese layouts passed the bounding box and aiming checks in reader and reader-zh. Inspected the most constrained layouts. Very long player names still use an ellipsis.

## 01:13 UTC · A local review you can open directly

- Captured the final 206 level views again after the highway and tunnel revisions. Inspected the entire route in order. All poses, sizes, steps and repeat captures agreed. Sharp reproduced 194 PNGs byte for byte. Of 240,278,400 pixels, 260 differed, 257 by a single channel level at most and three by two levels. All 206 changed in Realistic. Added an option to recreate the original sweep from the local checkpoint in a temporary Vite root.
- Added larger studio views for 24 enemy types and 19 pieces of equipment. Adjusted the framing of the raised hands, cart, bell and bed after checking the originals. The manta's moving wing tips needed a lower studio ground plane. Repeated and checked those renders.
- Built the offline gallery, adjustable split, model comparisons, two-language interface review, timed paired film stills, stereo sources and evidence report. The local preview has 481 entries. Opened it in Chromium over file URLs, tested split, next, expand, cross-links, language, scrubbing, sound source selection and report, and inspected the results. Added a sequential collection plan with logged commands and a packaging check for missing, interrupted or failed verification tasks. Typecheck passed.

## 01:15 UTC · Load camera preferences with their renderer

- Classic never showed the motion and flash controls, but retained two detached pairs and their handlers. Moved their construction, preferences and operating-system motion query into the Realistic graph. The effects compositor reads the flash preference directly, including in the menu. The camera takes the cosmetic amount from the installed view.
- Typecheck, camera, effects, localisation and the production dependency audit passed. The common client and Classic dependency walks contain no Realistic modules. The audit reports 381.2 KiB common, 759.3 KiB in the Classic entry graph and 1350.5 KiB in the Realistic entry graph under gzip. The latter two include shared blueprint data.

## 01:23 UTC · Keep the pupil behind the moving lids

- A magnified 14-frame blink exposed a visibly squashed pupil and an artificial bright lower rim. The gaze joint now carries the opening in addition to the iris coordinates. Sample the iris in the covered globe's space, undo the normal stretch and seat a quick blink on a curved lower lid for survivors. Add a slower recovery, warm inner iris, darker shadow under the lashes and a soft return from the waterline. Removed the bright lower tube.
- Kept the eyebrow roots in the moving skin with individual tapered fibres. Inspected four sets of eyelid, daylight and oblique renders. Compared blink0 with blink1, blink2 and blink3. The iris now disappears progressively and the eyebrows no longer have a solid backing strip. The upper lid's join, angular brows and separate locks are still visible at extreme magnification.
- The pose test checks the relative aperture against the actual affine rows. Passed typecheck, horde, draw order, collapse, attention, 63,395 rig frames and the 877-model audit. A separate clean audit covered 1,200 eye positions in each presentation. All eight maps used their baked sets. Classic cast 41,908,035 rays and Realistic cast 86,187,083 with zero visible misses in either sample.

## 01:25 UTC · Exercise browser audio and the preset boundary

- In all four settings runs, hooked control names before startup so detached nodes count. All 112 observations show exactly zero enhanced controls on Classic and two pairs on Realistic. Changed motion and flashes in the lobby, checked the pause copy, changed renderers twice and confirmed the modified values survived. Repeated with Traditional Chinese, storage denied and quota full. The release picked one graph, kept one WebGL game context, used at most one AudioContext and opened no unexpected sockets. All three context-loss tests passed.
- A scripted DOM click leaves Firefox audio suspended. Used a [WebDriver BiDi pointer action](https://w3c.github.io/webdriver-bidi/#command-input-performActions) on the real Play control in a disposable local profile. The first run identified a stale port after shutdown. Scoped output to each profile. Both Firefox sessions now report a trusted click. Audio ran in Firefox and WKWebView for both presentations and the Web Audio clocks advanced. Inspected the four combat frames. The WebKit harness still uses a DOM click. Native Firefox diagnostics include the intentionally discarded scratch context, a deprecated renderer query and implementation-dependent depth filtering. The game contexts linked their shaders and remained active.
- The all-preset room, the four-client late-step transition drivers on both campaigns and five room changes from either host presentation also passed against the preceding build. Re-run these on the final build after visual edits.

## 01:34 UTC · Continuous two-client driver for Last Stop

- Added `npm run review:collect -- passage`. It runs a Sharp and a Realistic client in one private production session. They navigate the shared level using first-person controls, split up for the fuses and enable the director during each defence. The test protects players from death and suppresses random encounters on traversals. No level jumps, teleports or scripted damage.
- First live run in progress. Both players collected supplies, defended the garage, reached the library and activated all four fuses. The driver saves progress, partner states and both live views at each milestone, then checks shared events and entry to chapter two.

## 01:37 UTC · Original host, current guest

- `npm run review:collect -- compatibility` builds the supplied Git checkpoint in a scratch directory and places it in the same Testing Room as today's production bundle. Accepted hits, fall, grouped shove, teammate reload, down, defence and revive agreed. Each mix reported one running audio context and no sanitizer trips.
- Then followed the original invitation in the current guest without debug input. Verified the English warning, uninterrupted snapshots after choosing and cancelling twice, explicit departure, no automatic reconnect and the same invitation on each fresh document. Realistic → Sharp → Realistic in room UNR7 kept the checkpoint host on ID 1 and assigned expected fresh IDs to returning guests. Inspected both views of impact, aid and both warnings, the two lobbies and the active settings.

## 01:40 UTC · Restore a clean formatting check

- The full run flagged 15 pre-existing TypeScript files plus this growing log. Applied the repository formatter separately to those 15 files. Compared their parsed TypeScript syntax trees and transpiled JavaScript with the originals via Rolldown. All 15 pairs were identical after removing positions and literal formatting from the trees, with byte-identical JavaScript. No game data or rules changed.

## 01:45 UTC · The shuttle bay and unusable supplies

- At 694 seconds the first traversal stopped one button short of the finale. Walking to the navigation point then turning towards that point from the far side put an ammo refill ahead of the ignition. The driver now walks into range of the actual interaction, takes its bearing and uses E. No change to targeting, collision, range or priority.
- Reproduced the gate, ignition and exit with `--stage=depot`, an explicit late-step jump in a scratch run. Both clients completed the 150-second hold, saw 261 kills, agreed on 849 tracked events and entered chapter two with baked visibility. Started the fresh end-to-end run.
- The depot still showed a non-actionable ammo hint across a target during combat. In Realistic, secondary notices for unusable supplies now defer while aiming or firing. Kept usable controls, mission objects and hazard checks. Tested reading, firing, returning and active refill against the same Testing Room rack on Sharp and Realistic, with screenshots at every stage. Typecheck passed.

## 01:56 UTC · Seal shallow coastal steps and validate both visibility sets

- The full sight run found a grazing view through the face of a shallow coastal step in 5B, from (168.51, 1.22, 295.46) to (70.78, 2.44, 212.73). The old builder omitted fronts up to 5 cm high. Close real risers in Realistic, ignoring whole-storey Float32 rounding under 0.1 mm. Classic keeps its original geometry and treats an apparent first blocker at such a seam conservatively when deciding whether to draw an actor. Neither path changes collision or multiplayer visibility rules.
- Rebuilt all eight visibility tables and repeated affected bakes after resolving precision at whole storeys. Only Realistic 5B and 6B differ in the resulting tables. Both sight checks passed including 599,782 extra samples on the coast. Full culling validation found zero hidden but visible samples across 1,200 eyes per presentation and 41,908,035 Classic plus 87,732,461 Realistic rays.
- The prior contact regression compared a free spring tip as if it were a kinematic joint. Keep exact equality for all kinematic rows beyond 1.16 m and bound residual motion at the hair tip to 10 micrometres. The largest observed discrepancy in the new check was 1.64 micrometres in 33,696 comparisons.

## 01:56 UTC · Hold settled poses through glances

- The end of the weighbridge film shows the team walking past the closest fallen figures. Stepping through it at half-second intervals ruled out an immediate disappearance there. A separate timed test reproduced the weakness of the previous unconditional 16-second lifetime and single off-camera frame after a turn.
- Realistic now keeps nearby fallen figures in view and across short turns, skips settled root and palette updates, and reclaims old poses away from the camera or in full fog. Under pressure the same 18 slots prefer to reclaim unseen and distant settled figures. The Snorer still gets the scripted departure. Classic and the simulation are unchanged.
- Inspected all four new browser checkpoints after a real Testing Room hit. The same instance and every palette entry survived the turn and a further 1,250 frames on screen. Body and shadow counts reached zero after a later look away. Typecheck and the fall check passed including slot pressure, 76 falls, 19,764 frames and 3,333,756 evaluated vertices. 0.39% of the measured vertices dipped more than 3 cm below the floor.

## 02:01 UTC · Last Stop and the eight-player roster

- Reran Last Stop on the production client with one Sharp and one Realistic player. Watched the full 24-objective route, inspected 32 pairs of milestone frames, and compared the received event streams. Both clients reached the shuttle after 850 seconds and appeared together in chapter two at 868 seconds. They covered 2,916.9 m and 2,788.0 m, stayed connected with IDs 1 and 2 and reported running audio with no sanitizer trips.
- Both saw exactly 2,484 tracked events, comprising 1,866 firing events, 558 defeats (including the Midnight Snacker), 23 step changes, 18 doors, nine uses, four fuses, three checkpoints, two starting pickups and the same victory. The run used protected health and a quiet director between the timed defences. Movement and interaction went through the normal controls with no step jumps or position edits. Boss and defence logic remained active. The 60, 90 and 150 second holds all ran to completion.
- This long run used the build before the final visibility refresh and extended fallen-body lifetimes. Those later rendering changes have separate validation. The offline review pairs the independent cameras at each shared milestone. Prior failing captures in this scratch folder are excluded from the archive.
- Started eight Chromium profiles at 896 by 504 CSS pixels and DPR 1.5. A Fast player hosted room YPQB. Fastest, Fast, Balanced, Sharp and Realistic rendered at widths 672, 896, 1,120, 1,344 and 1,344 respectively. Seven teammate indicators per client were visible in the five English and three Traditional Chinese windows. Each Realistic client rendered seven 23-joint teammates, each Classic client used the original models. One live gameplay socket, audio context and game WebGL context each.
- Exercised movement, impact, fall, shove, reload, AI down, revival and equipment pickup. All eight reported the same revived health of 30. Inspected the player views at contact and during the revive. The original compact HUD can overlap a notification on a crowded, short display. Realistic uses two columns here. Confirmed the old build fails the separate rapid-turn body test.

## 02:01 UTC · Offline stereo and multiplayer inspection

- Eight production mixer captures at 48 kHz, stereo float. A total of 14,707,200 verified frames, zero missing blocks, clipping events or health trips. Measured -27.8 LUFS and -3.7 dBTP for the Classic reference and -25.4 LUFS and -5.6 dBTP for the Realistic reference. The isolated stationary right and left cues each favoured the expected side by about 17.5 dB. The front was centred, behind measured 4.3 dB lower, a wall another 14.4 dB lower and global mute at the analysis floor. These are signal checks. There has been no human listening panel.
- Added local two-channel overview waveforms, cue names, levels and accessible playback. Switching references keeps the corresponding cue. Opening a film stops the audio track. The other six tracks cover vocalisations, footfalls, indoor and outdoor scenes across the campaign, tension, positioning and radio treatment.
- Checked the expanded preview with 545 entries from file URLs. Switched the active moment and camera across the full room, tested the Last Stop pairs and checkpoint invitation, changed references during playback, inspected the waveforms, exercised cue navigation, and verified playback stops when leaving a track. Reviewed the captured reader screens at desktop sizes. The archive is rebuilt separately after final measurements.

## 02:09 UTC · Cover and revive on the same frame

- Simultaneous actions are legal in the shared simulation. On the previous release the helper saw an item in their hands while the person being helped saw empty hands and a detached trail. A new two-client overlap test failed on that build. Keeping the protected knee pose while allowing independent arm actions exposed a first-frame blend problem in the next capture. Constrained contact on the first displayed frame and resolved the remote trail after the pose in Realistic. Hit events, time, movement and the Classic presentation stay unchanged.
- Moved the progress indicator below the reticle so it no longer covers the helper's face, paired the label and progress arc, and removed the redundant in-view patient pin for the person actively assisting. Inspected both camera feeds, the first impulse at full size, the return to the supporting pose and the large-text treatment.
- The release overlap test passed with a shared event, full contact, zero measured trail drift, knee weight 1, shin joint 79 mm off the ground, normal revival and two healthy audio contexts. Typecheck, the stacked four-player label test, and the two-client stair and ladder round trips also passed. These are reproducible cases in the team suite.

## 02:16 UTC · A final portrait check in four conditions

- Rendered the eight survivors at rest, mid-speech, in profile and in close flashlight light. The second trial produced conspicuous streaks of pigment in raking light. Kept the third trial with quieter, irregular pigmentation and individual variation in the nose, eyelids, cheeks and jaw. Existing topology, animation and collision stay shared.
- TypeScript, draw ordering, rig and model checks all passed. Regenerating the final release galleries and measured routes from this build.

## 02:31 UTC · Release measurements and independent rendering controls

- Repeated the 132 studio poses, 49 Classic comparisons and both sets of desktop interface shots. Looked through representative images from each map and the four Realistic level images that changed from the preceding sweep. The 206 primary camera pairs match state and pose. With ordinary loading, 194 Sharp images matched the checkpoint byte for byte. The remaining 24,162 changed pixels out of 240,278,400 had peak channel difference 16. The original checkpoint itself reproduced the largest difference in a separate rendering of ch3-3.
- Kept those results and added a second independent control. The original ground painter has a 1.5 ms time slice. Giving both paused level viewers a constant clock within each frame produced 205 exact matches out of 206. In ch1-2 only, 1,343 pixels differed by 1/255. No timing changes to game clients. All 206 Realistic renders differed. Two unrelated trailing spaces inside GLSL strings were removed before rebuilding for the films.
- Compared 1080p and 1440p release builds against the original checkpoint on the same workstation. Sharp and Realistic averaged 59.96 and 60.02 FPS in the 1080p contact phase with 96 infected. At 1440p Realistic averaged 43.49 FPS, 58.93 with Smooth edges disabled, then 46.46 with it re-enabled. The Realistic 1080p return trip had one 60.4 ms interval. See the reproduction guide for the full comparison and memory caveats.
- Verified a clean temporary extraction with the committed versions, including the Vite build, typecheck, dependency isolation and a mixed four-browser room. Installed dependencies in the working directory predate this work and are slightly newer. Kept the original working lockfile change outside every commit.

## 02:37 UTC · Repeatability, cache attribution and the final films

- Isolated ground painting in both level viewers. The new control still leaves a 1/255 difference at 1,343 pixels on ch1-2. The book now records per-view differences and checks the controlled comparison independently, including both original PNGs when a residual exists. All camera, pose, exposure, hash and size checks stayed enabled.
- Recorded stereo gameplay during the opening, rescue and reverse rescue in Traditional Chinese, three fuel deliveries and the weighbridge horde. Visually checked both views. The two-camera tunnel attempt got through three bubbles and two rolls but failed its audio check by 128 frames. Keep the fail condition and retake it separately.
- A new check walks the same section of Coast Road five times in each presentation. It initially treated new enemy appearances as scenery growth. In a diagnostic six-pass run the additional vertex buffers on trips three and four were attached to the horde renderers. Their recorded vertex counts were 4,475 and 39,158, then 3,927 and 33,059. Inventory each distinct draw buffer, compare the remaining allocation counts and bytes separately and enforce bounds per enemy look. A buffer whose owner disappears remains subject to the check.

## 02:48 UTC · Holding a room and revisiting a scene

- The new Coast Road run primes two walkers in a real room and lets the server reset the objective before five out-and-back trips. Keeping those walkers in the lane had blocked movement in a preliminary test. All five measured returns kept the same player, audio, output and graphics device identity. Each client retained ten infected looks at first, then twelve. Other live vertex and index storage stayed at 50,353,992 bytes in Sharp and 60,499,480 in Realistic. Texture counts stayed at 80 and 99.
- Inspected the Sharp and Realistic views at the safe room, fuse search, tram, defence and tunnel approaches. Both four-player progression runs completed across eight maps, including the tunnel encounter. The eight-client room used all five settings concurrently. The single-switch wheel run completed.
- Added the graphics menu and pending-change screens in English and Traditional Chinese to the offline viewer. Its report groups command results and includes direct PNG pairs for all eight maps, the paint comparison and repeated-trip results. Typechecking and whitespace checks passed.

## 02:53 UTC · Map equality, menus and desktop engines

- Added `npm run review:levels` to build the current maps and an isolated copy of c2d169c. Checked definitions, transitions and typed collision and adjacency arrays, including every storey. All 1,414,368 grid cells, 4,061 prop records and 180 steps across eight maps and the Testing Room matched. The seven checked gameplay source files were identical. This supplements the live tests.
- The original checkpoint host and a production guest shared combat, shove, revival and both settings changes. The host remained in LLFL. Both five-guest turnover cases passed. Both normal and storage-restricted menus in both languages, production context loss in each view, worker fallback, prior-action cleanup and focus checks passed. Inspection of the wheel, carousel and room panels showed the same objectives, including a crowded carousel hold in which nearby heads filled the original view.
- Firefox passed each live room. The first WebKit rerun was hidden by another window and never delivered a game frame. Raised only the disposable test window without taking focus and verified both again. Inspected all four images. The browser records show a single active game context with audio running, movement and a shot event. Both engines linked 23 programs on Sharp and 46 in Realistic. Firefox warns that depth comparison filtering can vary.
- Added the opening HUD and walker comparisons and raw desktop canvas links to the reader. Its browser check now walks the references in every card and the report to catch missing targets. Typecheck, formatting and whitespace checks passed.

## 03:00 UTC · Last Stop and six decoded films

- Room 9HQ9 finished Last Stop without a jump, teleport, reset or room change. It used protected health, a quiet director between holds and automated steering and aim. After 872 seconds both views showed victory with 551 defeats. The same IDs arrived in Visiting Hours at 890 seconds. All 2,596 tracked events, including 1,985 shot events and all 23 step changes, matched between the two logs. The archive now keeps both raw observations. I checked the market, rail crossing, freight stairs, shuttle and hospital images as well as both result screens.
- The new tunnel recording passed with both clients and no missing samples. I checked the first bubble, second roll and gate visually. Across all six paired films the recorder held 12 of 9,230 requested camera frames. The 12 audio taps checked 15,408,512 stereo sample frames with zero clips or missing frames.
- Added `review:media`. It decoded all 18 MP4s. Per track, the decoded stereo matched the individual film. Per side, all 4,615 paired frames matched their respective camera encodes within 0.556/255 mean absolute brightness difference at 80 × 45. Maintained all original captures and measurements.
- Both graphics runs passed. The opening took 133.8 draws at 60 FPS in Sharp and 251.9 at 60 FPS in Realistic, on the same hardware at 1152 × 648. Inspected the HUD, walker and eight chapter pairs. The interim desktop reader passed an offline browser check. Added return links between portraits, studio assets, held views and comparisons.
- Clean source archive build from 2148415 passed offline install, production compilation, typechecking, the full set of 153 Testing Room scenarios, interface silhouettes and isolated renderer dependency checks.

## 03:06 UTC · A minute of co-op and the complete review

- Added an edited introduction using seven cue-relative excerpts from the six source takes. Sharp stays on the left. Realistic is on the right. Both stereo mixes, seven chapter markers and the source frame ranges travel with the presentation. Only the audio has short fades at cuts. There is no overdub, speed change or HUD replacement.
- The first encode had 1,800 frames but its video track omitted the duration of the last frame. Specified the output cadence and verified all three timed tracks at exactly 60 seconds. Compared every frame with its paired source. The worst frame-mean delta was 0.537/255. The minimum aligned correlation of the 14 stereo excerpts outside their fades was 0.960. Checked sampled frames visually and exercised seeking in the player.
- All 129 review commands in 14 groups passed, including all 51 regression commands. Room smoke, boss and campaign contracts, 153 scenarios, control checks, context loss, model generation, draw order, sight, translations and both visibility sweeps passed. The optional offline glslangValidator executable is unavailable. Browser tests exercised actual WebGL2 link status on three engines.
- Inspected the 571-view offline review and confirmed 1,685 distinct link targets locally. The second clean extraction also ran headless smoke, scenario, horde, map, language, control, presentation and campaign checks, followed by a successful four-browser room using the locked client build against the existing local server.

## 03:08 UTC · Repeat the route with locked dependencies

- Both fresh sessions reached all twelve returns on the road. Realistic went from 10 to 14 cached looks, Sharp from 9 to 13. Live vertex and index storage outside those renderers held steady at 60,499,480 and 50,353,992 bytes. The two players received 2,490 and 2,469 snapshots. All returns kept the same device, audio output and player ID with one running context and zero trips. These are finite, instrumented sessions.
- Added both allocation traces and final captures, the additional room record and the clean-install smoke and scenario logs to the review. Visually checked the road from both clients. The main 129-command suite uses the existing installed toolchain, while the supplemental source archive tests use the exact committed dependency versions.
