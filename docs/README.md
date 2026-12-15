# Docs index

What each doc is for and how current it is. Reference docs are kept true to the code. Design and exploration pages
carry a status table at the top: ✅ shipped, 🟡 partial, ❌ not done, ⛔ dropped. Where a doc and the code disagree, the
code wins. Fix the doc.

## Reference (kept current)

| Doc                                                                                    | What it covers                                                                                     |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [realism-sync.md](realism-sync.md)                                                     | Unified client, renderer boundaries, procedural assets, cross-mode checks and upstream integration |
| [realism.md](realism.md)                                                               | Playing together, settings, asset entry points and historical M3 Pro measurements                  |
| [realism-integration.md](realism-integration.md)                                       | Local integration report, remaining limitations and M1 benchmarks                                  |
| [builders.md](builders.md)                                                             | Composable map/prop/building/road/dressing builders, their checks, the straight-road budget        |
| [map-defects.md](map-defects.md)                                                       | The postcard bar and every defect class a map review files, with severity and lessons              |
| [storeys.md](storeys.md)                                                               | Multi-storey grid, stairs, ramps, ladders, the `Level` node API                                    |
| [boss-contract.md](boss-contract.md)                                                   | Signature bosses and module specials: `BossDef`, `BossHost`, `BPART`, `BFX`, `aux`, adding a boss  |
| [ch5-contract.md](ch5-contract.md)                                                     | Chapter 5 systems: `escort`/`carry`/`split`, Under-Bed, Snorer, Hardhat, Stargazer, two-part maps  |
| [ch6-contract.md](ch6-contract.md)                                                     | Chapter 6 systems and look: `quiet`/`ride`, Tooth Fairy, Floatie, Counting Sheep, atmosphere       |
| [ch6a-floorplan.html](ch6a-floorplan.html), [ch6b-floorplan.html](ch6b-floorplan.html) | Interactive floorplans of ch6 (checked against the chapter files at 86d7681)                       |
| [testing-room.md](testing-room.md)                                                     | Testing Room bays, the command layer, writing scenarios                                            |
| [wayfinding-and-story-props.md](wayfinding-and-story-props.md)                         | Way signs, trails, story-prop rules, plus each chapter's outstanding prop work                     |
| [traps-and-bursts.html](traps-and-bursts.html)                                         | Booby traps (alarm cars, nightlights, security alarm) and burst rooms, with what's left undone     |

## Story briefs

| Doc                          | What it covers                                                                          |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| [campaign.md](campaign.md)   | Campaign 1 _The Long Lullaby_, ch1–ch4: lore, voices, step-by-step briefs               |
| [campaign2.md](campaign2.md) | Campaign 2 _Wake-Up Call_: ch5 (ch5a/ch5b) and ch6 (ch6a/ch6b) briefed; ch7–ch8 not yet |

## Design explorations (zh-Hant, status-marked)

| Doc                                                          | Status in short                                                                                                                                      |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| [new-chapters.zh-hant.html](new-chapters.zh-hant.html)       | Campaign 2 direction. ch5–ch6 and their bosses/specials/items shipped; ch7–ch8, their bosses and the ending are not                                  |
| [specials-review.zh-hant.html](specials-review.zh-hant.html) | Specials rework and Campaign 1 bosses shipped; the Executive boss and the Brute throwing cars/bins are not                                           |
| [guidance-revamp.zh-hant.html](guidance-revamp.zh-hant.html) | Way signs and the Tab wayfinder shipped; the floor arrows are retired; lost-player detection, the compass and a guide character are not done         |
| [city-modeling.zh-hant.html](city-modeling.zh-hant.html)     | Road/city modeling: Dual-Grid, splines, bevels, poly buildings and the road checks shipped; most builders are still unused outside ch1 and the demos |

## Generated output

`docs/reviews/` is gitignored output from `scripts/render-*.ts` and the level tool's pin export. Delete it freely.
