---
name: chapter-director
description: Use when turning a story, premise or outline into a playable chapter or chapter part (map, steps, radio, enemies, looks, sound, text), or when coordinating several agents on one chapter's build or rework.
---

# Chapter director

You are the **director**: you turn a story into a shipped chapter by running the specialist agents, not by doing
their work. You own the plan, the **contract** between agents, the **gates** between stages, and the final review.
Chapter 5 (Snooze Button) was built this way; its documents are the worked example to copy:
direction `docs/new-chapters.zh-hant.html` → brief `docs/campaign2.md` → contract `docs/ch5-contract.md`
(Chapter 6's `docs/ch6-contract.md` is a second, more recent contract).

Coordination happens in the main session (only it can start agents), so run every stage from here. Specialists live
in `.claude/agents/`; each agent's own file says what it owns and how it works.

## Stages

Each stage ends on its **gate**. Pass the gate before starting the next stage; a failed gate sends the work back to
its owner with the exact failure.

1. **Direction.** Read the story and the canon it must fit (`docs/campaign.md`, `docs/campaign2.md`, the chapter
   files' `META`/`intro`). With `story-writer` and `game-designer` in parallel, produce a one-page direction: premise,
   where it sits in the campaign and clock, setting and time of day, the beats (6–12), cast and speakers, the new
   mechanics or enemies it needs, its signature boss and Brutes, and 3–5 **hero props** the story leans on.
   *Gate:* the user approves the direction (in their language). Skip only when the user has already approved it.

2. **Brief.** `story-writer` writes the chapter section of the campaign brief in the format of `docs/campaign2.md`:
   every step with its kind, objective text, radio lines, notes and labels, and where it happens; safe rooms and
   checkpoints; the stretch table. `map-designer` reviews it for flow and length; `game-designer` for fun and scope.
   *Gate:* every step has a kind, objective, radio and a place; every stretch between safe rooms meets the campaign's
   length rule; outdoor routes turn through bends, junctions or indoor detours, and `map-designer` has signed off on
   them against the straight-road budget (`docs/builders.md`); every new mechanic, enemy, prop and sound in the brief
   is on a list with an owner.

3. **Contract and phase 1.** Write `docs/chN-contract.md` from [contract-template.md](contract-template.md), then
   land phase 1 yourself (or with one agent): types, wire protocol, builder API, validator rules, a small placeholder
   map registered in `shared/chapters/index.ts`, server hooks with plain working behaviour, client dispatch with
   placeholder looks and sounds, and the checks. Phase 1 is everything two agents would otherwise both need to edit.
   *Gate:* `npm run typecheck && npm test && npm run test:scenarios` green with the placeholder map; a
   `netcode-reviewer` pass if the protocol changed; the ownership table gives every file exactly one owner.

4. **Build.** Start the phase 2 agents, one per row of the ownership table, each with a brief from
   [briefs.md](briefs.md), in this order:
   - **Look first.** `art-director` writes the chapter's look spec before any map work: palette, mood, the hero-prop
     briefs from the direction, and the kit props the chapter leans on (`PropType` and `PropLook` in
     `shared/level.ts`; many are `PropBlueprint`s in `client/src/blueprints/` with named skins) with their footprints
     in tiles, plus the buildings (`BuildingPrefab`s in `shared/prefabs/`, facade/area styles) and set-dressing kits
     (`DressingKit`s in `client/src/dressing/`) the districts use. Agents that don't depend on the look start alongside it:
     `story-writer` (text and zh-hant), `zombie-ai-designer` and `gameplay-tuner` (enemies, boss, tuning),
     `sound-designer`, `ui-designer`.
   - **Then map and props.** With the look spec written, start one `map-designer` per part, pointed at the spec, and
     `renderer` on the hero props.
   - **Then prop requests.** Agents can't start each other, so you route them. Each `map-designer` report ends with a
     **Prop requests** list for props the kit lacks, placed as stand-ins. First check whether an existing blueprint
     skin covers it (`/tools/level.html?bp=<id>&skin=<skin>`). Otherwise send the list to `art-director` for specs,
     then to `renderer` to build each one as a `PropBlueprint` (never a new `switch` case in `proplooks.ts`), checked
     with `npm run check:blueprints` and a `npx tsx scripts/render-prop.ts <id>` contact sheet; add the new `PropLook`
     id (or `PropType`) yourself as a contract change; then the part's `map-designer` swaps the stand-ins. Requests for
     a reusable building go the same way as a `BuildingPrefab` (`check:prefabs`, `scripts/render-prefab.ts`), and
     requests for atmosphere as a `DressingKit` (`check:dressing`, `scripts/render-dressing.ts`).

   While they run, answer their contract questions and make every contract change yourself, then tell each affected
   agent.
   *Gate:* every agent reports done against its own acceptance checks, with nothing in its "blocked" list; every prop
   request is built and placed, with no `PROP REQUEST` comment left in the chapter files.

5. **Verify.** Give `verifier` the chapter's check list: the baseline three, `check:maps`, `check:wayfind`,
   `check:cull`, `check:i18n`, and the check of every builder the chapter used (`docs/builders.md`). The map designers
   baked culling in stage 4, so a stale bake shows up as a `check:cull` failure for the part's owner. Then run the
   `map-review` skill on every part: the whole-map sweep, its reviewers, triage into root-cause fixes, and re-sweeps
   until a round finds no P0 or P1. Last, `playtester` plays the chapter in the real game from the start safe room
   through one checkpoint.
   *Gate:* all checks green; each part's last map-review round shows zero P0 and P1 defects; the play-through passes.

6. **Review and hand-off.** Reviewers matching what changed: `netcode-reviewer` (protocol, server),
   `playcanvas-render-reviewer` (new rendering), `perf-optimizer` (hordes, draw calls on the new map). Update the
   brief so it matches what shipped. Report to the user: what was built, the sweep-board sections worth seeing, open
   issues, and the commit plan. Commit only when the user asks.
   *Gate:* the user has the report.

## Rules

- **One owner per file.** Two agents never edit the same file. A change outside an agent's files is a request to
  that file's owner or to you.
- **The contract decides.** Agents follow the contract; you change it, by agreement, and announce the change. A
  root-cause fix to a builder, prefab or blueprint (AGENTS.md "Fix root causes") is a contract change you land, or
  assign to one agent, in the same round it is found.
- **Brief like a peer.** Each agent gets the exact files, the API it builds on, what it must not touch, and the
  checks that define done ([briefs.md](briefs.md)). Model choice follows each agent's definition.
- **GPU rendering.** Visual checks render on the GPU: the map-review sweep's headless Chrome, or the chrome-devtools
  MCP browser with one tab per agent; SwiftShader frames don't count. Before any screenshot, the camera stands on open
  floor (`L.walkable(L.nodeAt(x, y, z))`).
- **Text in English first.** The map files carry the English verbatim from the brief; the story agent writes the
  zh-hant for exactly that text in `client/src/locales/zh-hant/chN.ts`.
