# Project Realism

## 12 Dec 2026 · Start

- Local branch `project-realism`, upstream starting revision `033808f`. Checkpoint `c2d169c` preserves the existing uncommitted graphics work and capture tools as supplied. The unrelated lockfile diff stays outside this work. The existing local server on port 3000 is serving this checkout. The npm scripts resolve Node 26.13.1 from this project's installed tools.
- The authoritative campaign registry has eight maps, split into two campaigns. Preserve every gameplay and networking contract, including interaction positions, hit volumes, camera height, authored collision, step order, alternate routes and dynamic doors. All art lives in source. Review captures go under ignored `docs/reviews/`.
- Baseline `npm run check:graphics -- realism-start --game-only` passed on Chromium 151, ANGLE Metal on M3 Pro, PlayCanvas 2.24.4. At 1152 × 648, 120 frames after 20 warmup frames, the calm private game averaged 59.99 FPS, 18.5 ms p95 interval, 3.46 ms GPU. All seven paused level pairs repeated exactly. Inspected the actual HUD, character, wet intersection, diner and roadworks. The saturated violet ambient, uniform floors, hard key bands, ink-heavy outlines, unbroken walls, toy equipment and sticker-like HUD dominate the image.
- Added a second camera sweep to record the full campaign including step, field of view, size, sha256 and optional timings. `npm run review:realism -- before --repeat` records the original poses at 1440 × 810. Standalone tsx picked up system Node 21 and lacked WebSocket. The npm entry point selects the installed project runtime.

## Art direction and priorities

Aim for a worn coastal city under an emergency curfew. Indigo storm light, dirty sodium pools and uneven fluorescent ceilings give way to hazy morning sunlight. Use reflected shop light, streaked concrete, wet paving, salt corrosion, abandoned personal belongings, faded wayfinding and limited safety colours. Preserve the story's sleepwalking motifs as in-world details. The squad wears layered cloth, workwear and salvage gear. Show infection through gait, skin and damaged clothing. Keep the mission legible through light, silhouette, material contrast and restrained field-radio typography.

First evaluate the laundromat, intersection, diner and the daylight route at player height. Extend through shared renderer, mesh and dressing systems, then inspect each chapter separately. Review actual cooperative actions from both perspectives. Retain repeatable sources, matched views, live recordings, measurements and test logs.
