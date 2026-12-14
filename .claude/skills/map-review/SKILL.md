---
name: map-review
description: Use when reviewing a chapter map visually, after building or reworking one or before it ships, to sweep every prop, door, street and route segment and turn what is found into root-cause fixes.
---

# Map review

A map review is a **sweep**: the whole chapter seen from thousands of frames, every frame given a verdict against
`docs/map-defects.md`, every defect traced to its root cause. ch1 takes about 2,700 frames; one reviewer stays sharp
for about 90, so the sweep fans out to one reviewer per batch, and you own the plan, the merge and the triage.

## Steps

1. **Static first.** Run `npm run check:maps <index>` and `npm run check:look`, and read every `look` warning for the
   chapter: each becomes a `suspect` frame in the sweep. An ERROR line goes back to the map's owner before any capture.
   _Done when_ `check:maps` shows no ERROR line for the chapter.

2. **Capture.** With `npm run dev` running:
   `npx tsx scripts/review-sweep.ts <index> --out docs/reviews/<id>-sweep-r<N>`, where N is the review round. The
   defaults see every prop from two bearings, every door, every walkable tile, the route, and one overview per
   district; `--grid`, `--yaws` and `--angles` raise the density, and `--sectors` / `--kinds` narrow it for a re-sweep.
   _Done when_ the printed coverage line reads `n/n` for props, doors and walkable tiles, and `<out>/index.html` opens.

3. **Fan out.** Start one reviewer per `ledger-bNN.json` with the brief in [reviewer.md](reviewer.md), in waves of up
   to 8 started in one message. Reviewers read the frames from disk, so they never share a browser. Tell the user the
   batch count before a full sweep: each batch costs a reviewer about 50k tokens of images.
   _Done when_ every batch's reviewer has reported.

4. **Merge.** `npx tsx scripts/review-sweep.ts <index> --merge --out <dir>`. Send any batch it lists as UNREVIEWED or
   BAD back to a reviewer. A `blind` frame is a sweep bug: fix it in `client/tools/level-sweep.ts`, then re-capture
   those frames.
   _Done when_ the merge exits 0.

5. **Triage.** Read `<dir>/defects.json` by class, not by frame:
   - Merge duplicates (one defect seen from several frames) into one fix.
   - Find each group's **root cause**: the same `seam` at every Dual-Grid join is one builder bug, not twelve map
     edits. Fix it at the root, breaking changes included (AGENTS.md "Fix root causes").
   - A class that an earlier round also found is a **lesson** (`docs/map-defects.md` "Lessons"): its fix is a
     builder change plus a new `look` check.
   - Give every `other` defect a class in `docs/map-defects.md`.
     _Done when_ every defect sits in exactly one fix, and every fix has an owner (map-designer, renderer,
     art-director, story-writer, or you for a builder change) and a severity.

6. **Fix and re-sweep.** Owners fix. Re-run step 2 into the next round's folder: the whole chapter when a builder,
   prefab or blueprint changed, else `--sectors` for the sectors the fixes touched plus their neighbours. Then steps
   3–5 on it. Repeat.
   _Done when_ a round's merge shows zero P0 and zero P1 defects.

7. **Report.** To the user: rounds run, frames reviewed, defects found and fixed by class, lessons retired (builder
   fixes, new checks), the P2 defects left, and the board sections worth opening (`<dir>/index.html#bNN`). The human
   pass is that board plus Click-to-Pin in `/tools/level.html?ch=<index>`; a pin they file is a defect for step 5.

## Rules

- **Reviewers report; owners fix.** A reviewer edits only its ledger. The agent that built a district never reviews it.
- **The merge is the proof.** A batch is reviewed when its ledger has a verdict on every frame, not when a reviewer
  says so.
