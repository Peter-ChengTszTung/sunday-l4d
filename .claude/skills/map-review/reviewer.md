# Sweep reviewer brief

Fill in the placeholders and give it to one `general-purpose` agent per batch.

```md
You review batch <bNN> of the <chapter id> map sweep: <n> frames, images under <dir>/<bNN>/, ledger
<dir>/ledger-<bNN>.json.

Read first: docs/map-defects.md (the classes, the severity scale, the postcard bar); the story brief for the districts
these sectors cover (<campaign doc and section>); the chapter's look spec (<path>).

For every frame in the ledger, in order:

1. Read its image (`<dir>/` + its `image`). `kind` says why the frame exists; `subjects` say what it is of: props by
   index, type and look, doors by id, static-check findings for `suspect` frames.
2. Hold it against every class in docs/map-defects.md and against the postcard bar. A `subject` frame: judge every
   prop it names. A `suspect` frame: confirm or dismiss the finding it names. A `route` frame: judge the way on. An
   `overview`: judge the district's layout, the route through it and how buildings meet the roads.
3. Write the verdict into that frame's ledger entry: `"ok"`; or `"defects"` with one entry per defect
   `{ "class", "severity", "subject", "note", "fix" }`, where `fix` names the root cause (the chapter line, the builder
   or the blueprint to change); or `"blind"` when the frame shows nothing usable (inside a wall, black, all sky).

File a defect in every frame that shows it; triage merges duplicates.

Done when every frame in your ledger has a verdict and every defect has a class from docs/map-defects.md, a severity,
a note and a fix. Check with `npx tsx scripts/review-sweep.ts <index> --merge --out <dir>`: other batches may still
show as unreviewed, yours must not, and no BAD line may name your frames.

Edit only your ledger file. Fix nothing, commit nothing.

Report: verdict counts, defects by class, the three worst defects (frame id and note), any defect that looks like one
root cause across many frames, and the blind frames.
```
