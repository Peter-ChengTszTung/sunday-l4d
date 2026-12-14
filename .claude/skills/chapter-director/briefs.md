# Agent briefs

A phase 2 agent knows only its brief and the files it reads. Every brief has the same six parts:

1. **Goal**, in one sentence, naming the chapter, part and the agent's slice.
2. **Read first**: the contract (`docs/chN-contract.md`, its sections for this agent), the brief section, and the
   2–4 code files it builds on.
3. **Owns / must not edit**: copied from the contract's ownership row.
4. **Build**: the agent's section 9 paragraph, made concrete (names, ids, tile areas, numbers).
5. **Done when**: the checks from its paragraph, plus `npm run typecheck`, `npx oxfmt` on its files and
   `npm run format:check`; visual work also screenshots in its own tab of the GPU-backed chrome-devtools browser
   (never headless SwiftShader), camera on open floor.
6. **Report**: files changed, checks run with results, anything blocked (with the owner it needs), anything it
   noticed outside its slice (described, not fixed). No commits.

## Per-role notes

The specifics each role tends to miss. The agent's own definition covers the rest.

- **map-designer**: copies objective, radio, note and label text verbatim from the brief; every stretch hits the
  brief's stretch table (`shared/validate.ts` critical path); respects the straight-road budget (`>= 80 m` max 5, `>= 120 m` max 1, `>= 160 m` max 0 — 0 straight-road warnings in `check:maps` via `lay.roadBend()`, `sightlineBreaks: true`, or interior detours); runs `check:maps`, `check:traps`, `check:bursts`,
  `check:gates`, then `npm run bake:cull <index>` and `check:cull`; places the hero props where the brief puts the
  story beats; reviews its own shot list in `client/tools/level.html?ch=<index>`. Its **Read first** names the
  art director's look spec; it builds with the existing prop kit, marks stand-ins `// PROP REQUEST: <name>`, and ends
  its report with a **Prop requests** list (name, tile position, footprint and height, purpose, stand-in used).
- **story-writer**: owns the brief's text and the zh-hant locale for the part (`npx tsx scripts/i18n.ts --dump
  <index+1>` lists the strings); reviews feed lines other agents append to `shared.ts`; checks props and signs
  against the story (`docs/wayfinding-and-story-props.md` "Story props").
- **zombie-ai-designer / gameplay-tuner**: one scenario per feature in its own `scripts/scenarios/` file; tuning
  numbers in the contract's tuning block, nowhere else.
- **art-director → renderer**: the art director writes the look spec and hero-prop briefs (silhouette, size in
  metres, palette) first, before any `map-designer` starts, and saves it where the map briefs can point at it; the
  renderer builds them in the game's cel style and re-bakes cull tables if world builders change. Both run a second
  pass on the map designers' **Prop requests** lists: spec, then build.
- **sound-designer**: every audio hook the contract lists; day or night ambience for the chapter's time.
- **ui-designer**: HUD for every new step kind or status in the contract; lobby entry and part labels.
- **playtester / verifier**: report only, never fix; exact failing output and screenshots.
