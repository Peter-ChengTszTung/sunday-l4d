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

- **map-designer**: its **Read first** names the art director's look spec; copies objective, radio, note and label
  text verbatim from the brief; hits every stretch in the brief's stretch table (`shared/validate.ts` critical path);
  places the hero props where the brief puts the story beats; adds `check:traps`, `check:bursts` and `check:gates` to
  its checks when the part has traps, burst rooms or gates. Its agent file covers builders, the road budget, culling
  and the **Prop requests** list.
- **story-writer**: owns the brief's text and the zh-hant locale for the part (`npx tsx scripts/i18n.ts --dump
  <index+1>` lists the strings); reviews feed lines other agents append to `shared.ts`; checks props and signs
  against the story (`docs/wayfinding-and-story-props.md` "Story props").
- **zombie-ai-designer / gameplay-tuner**: one scenario per feature in its own `scripts/scenarios/` file; tuning
  numbers in the contract's tuning block, nowhere else.
- **art-director → renderer**: the art director's look spec and hero-prop briefs (silhouette, size in metres,
  palette) land before any `map-designer` starts, saved where the map briefs can point at them; the renderer builds
  them as its agent file describes. Both run a second pass on the map designers' **Prop requests** lists, routed as
  in SKILL.md stage 4.
- **sound-designer**: every audio hook the contract lists; day or night ambience for the chapter's time.
- **ui-designer**: HUD for every new step kind or status in the contract; lobby entry and part labels.
- **playtester / verifier**: report only, never fix; exact failing output and screenshots.
