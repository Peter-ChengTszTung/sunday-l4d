# Map defects

The checklist every chapter map is built against and reviewed against. Map designers build to it, reviewers apply
every class to every frame of a review sweep (skill `map-review`), and each defect filed in a sweep ledger names one
class from here (`DEFECT_CLASSES` in `client/tools/level-sweep.ts` holds the keys).

## The bar

A frame passes when it reads like a **postcard** of the chapter: one clear subject, foreground, middle and background
layered, the props telling this district's part of the story, nothing generic, nothing broken. "Nothing wrong" is the
floor; the postcard is the bar. A frame that is merely clean but could be from any chapter is `bland`.

## Classes

Each class: what it looks like in a frame, the static check that already catches part of it (`check:maps` prints its
findings as `look <kind>` warnings, and the sweep puts a `suspect` frame on each), and where the root-cause fix lives.

| Class     | Looks like                                                                                                                                                                           | Static check                                 | Root-cause fix                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- | -------------------------------------------------------------------------------- |
| `story`   | A prop or scene that contradicts the brief or ignores it: wrong place, era or time of day; a beat with no hero prop; a district that tells nothing                                   | —                                            | map-designer, against the brief and `docs/wayfinding-and-story-props.md`         |
| `dead`    | Looks usable or meaningful and isn't: a generator, terminal or radio nobody uses; a door that leads nowhere; a story prop with no step or note                                       | `look dead-prop`                             | map-designer: give it a step, a note or a pickup, or swap it for set dressing    |
| `scene`   | Props that don't relate: a crash with no debris or skid, a barricade holding nothing back, a stall with no stock, a camp with no one's things                                        | —                                            | map-designer: compose the scene; renderer for a missing kit piece                |
| `orient`  | Faces the wrong way: a bench, counter, stall or sign showing its back to the walkway; a car across the lanes; a billboard turned from the route                                      | `look orient`                                | map-designer (`rot`); the builder that placed it when a builder sets it          |
| `fit`     | Doesn't fit its spot: floats, sinks, clips a wall, blocks a door or stairs, stands in a driving lane, overlaps another prop                                                          | `look fit`                                   | map-designer; the room kit or site builder when one placed it                    |
| `detail`  | Reads as a blob: missing parts, flat colour, wrong scale against a 1.45 m chibi, a box standing in for a model                                                                       | —                                            | renderer (the `PropBlueprint`), art-director spec                                |
| `bland`   | Generic or empty: the same prop copy-pasted down a street, an empty plaza, a frame that could be from any chapter                                                                    | —                                            | map-designer, with dressing kits and the district's hero props                   |
| `overlap` | Two things in one place: a building or wall over a road or pavement, road markings under a wall, buildings interpenetrating, z-fighting                                              | `look road-overlap`                          | the builder that laid them (roads, Dual-Grid, prefab stamp), else the map lines  |
| `seam`    | A rough join: a road type change with a jump, a centreline that steps sideways, a pavement that ends in asphalt or a wall, markings that stop dead                                   | `look road-joint`                            | the road builder or Dual-Grid adapter; a local patch only hides one instance     |
| `door`    | A door that doesn't belong to its building: burst or side door in a fence, shopfront glass or a free-standing wall, a room behind it outside the building, wrong size for the facade | `look burst-door`                            | map-designer (where the burst room sits), renderer for `sidedoor-style.ts` looks |
| `path`    | The route reads wrong: zigzags without a reason, a dead end that looks like the way, a junction with no way sign, a long featureless run, a chokepoint with no purpose               | `check:maps` straight roads, `check:wayfind` | map-designer: re-lay the route, not just sign it                                 |
| `light`   | Wrong light: dark critical path, unlit landmark, lit windows where nobody is awake, the wrong time of day                                                                            | —                                            | map-designer (lamps), renderer (look)                                            |
| `sign`    | A way sign or text that is unreadable, hidden behind a pillar, pointing the wrong way, or saying the wrong thing                                                                     | `check:wayfind`                              | map-designer                                                                     |
| `hole`    | Missing geometry: a see-through wall, a gap at a corner, a floor missing upstairs, a void past the map edge visible from the route                                                   | —                                            | renderer (world builders) or map-designer                                        |
| `other`   | A defect no class fits                                                                                                                                                               | —                                            | file it, then add a class here                                                   |

## Severity

- **P0**: breaks play or the fiction on the critical path: a blocked route, a door into nothing, a hole, a misleading
  sign, a contradiction of the story beat being played.
- **P1**: visible from the route or a step's area: most `orient`, `fit`, `seam`, `overlap`, `door`, `detail`.
- **P2**: off the route, or polish.

## Lessons

A class that turns up in two review rounds is a **lesson**: retire it at the root, not instance by instance.

1. Fix the root cause (the builder, prefab, blueprint or district layout), even when that changes an API and every
   chapter that calls it.
2. Turn the class into a static check where the map data can show it (a new `look` kind in `shared/validate-look.ts`),
   so the next map never reaches review with it.
3. A defect filed as `other` gets a class here before the round ends.
