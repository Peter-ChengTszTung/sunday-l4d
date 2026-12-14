# Wayfinding and story props

The living rules for how players find the way (way signs, sleepwalkers' trails, the Tab wayfinder) and for props
that tell the story, plus where each campaign chapter stands. It replaces the work-order series of the 2025 revamp:
`story-props-audit.md`, `ch1-contract.md`, `revamp-contract.md` and `ch1`/`ch2`/`ch3`/`ch4`/`ch5a`/`ch5b-props-revamp.md`
(deleted; read them in git history, last full versions at `86d7681`, if you need a line-by-line inventory or a
model's full primitive spec). Those docs' line numbers and per-row tables are stale and were not carried over.

Code this doc describes: `shared/level.ts` (`DecoKind` `waysign`/`trail`, `WaySignLook`, `waySignStands`,
`LevelBuilder.waysign`/`trail`, `PropLook`, `NoteLook`, `PROP_SIZE`, `PROP_TOP`), `shared/wayfind.ts`,
`shared/validate.ts` (way-sign and prop-size rules), `client/src/waysigns.ts` (sign and trail models),
`client/src/wayview.ts` (Zzz trail), `client/src/proplooks.ts` (looks, story trails), `client/src/areas.ts`
(facade and shell rules keyed on labels), `client/src/shells.ts`, `client/src/dressing.ts`, `scripts/check-wayfind.ts`.

## 1. The wayfinding model

Three layers, from least to most explicit:

1. **The map itself.** Geography, light and sightlines (section 5) should make most of the route obvious.
2. **Way signs and trails** placed in the world, at decision points only (sections 2 and 3).
3. **The Tab wayfinder** (on demand): press Tab and a trail of lavender "Zzz" floats along the shortest walk to the
   current objective. Client-only, no wire traffic: `shared/wayfind.ts` (`WAYFIND = { show: 5, cooldown: 8, maxSteps:
   4000, spacing: 1.4 }`, `wayPath`, `resample`, `pathLength`) and `client/src/wayview.ts` (glyphs every 1.4 m, at most
   `WAY_REACH` = 60 m from your feet, lavender `#b79be0` to `#e6d8ff`, unfogged, drawn over the floor, only for the
   player who pressed). `main.ts` `findWay()`: dead → nothing; cooling down → `hud.wayDenied()`; no path → feed
   `No way through yet`; else show, `sfx.wayfind()`, start the cooldown. `hud.wayfinder(readyIn)` draws the Tab chip;
   `touch.ts` has a button for it.

**Retired:** painted floor arrows (`b.arrow`) and `zZ` floor labels. No campaign chapter uses either any more.
`LevelBuilder.arrow()` still exists (and `ground.ts` still draws `def.arrows`), but do not use it in new work.

## 2. Way signs

### Where

- **Only where a player could go wrong**: forks, exits of large spaces, doors that are the way on, ladders and stairs
  that are the way up. A straight street or corridor needs none.
- Every step's route has at least one sign where it leaves the previous step's space.
- Expect far fewer signs than the arrows they replaced. Today's counts: ch1 48 (24 steps), ch2 44, ch3 39, ch4 34,
  ch5a 31, ch5b 25, ch6a 12, ch6b 17.
- Wall signs must not sit behind glass shopfronts, props, lamps or awnings. `dressing.ts` keeps clutter off a sign's
  tile, the wall it hangs on, the tiles beside a sandwich board, and a trail's spot.
- Upstairs: call `b.level(k)` first, as for anything on a storey.

### Which look: who would have put it there

Pick the look by who in the story would have put the sign up (city, shop, survivors, the Guard, rail, highways,
rangers, hospital), and keep that consistent per district. Each chapter file's header comment names its districts'
looks and colours (for example `ch2.ts` "Way-sign colours, by who put the sign up").

| Look    | Stands          | What it is                                                             | Default colour                                         | Used in          |
| ------- | --------------- | ---------------------------------------------------------------------- | ------------------------------------------------------ | ---------------- |
| `spray` | on a wall       | hand-sprayed arrow and stencil lettering (survivors, the Guard)        | pink, teal or Guard yellow by spot                     | everywhere       |
| `neon`  | on a wall       | glowing tubes on a dark backing rail, with a halo (shops, bars)        | pink or teal by spot                                   | ch1–ch5a, ch6a   |
| `plate` | on a wall/fence | stencilled steel plate on two bolts (rail yard, port, scrapyard)       | rail yellow                                            | ch3, ch5b        |
| `board` | free            | cream A-frame sandwich board, arrow on both leaves (city, shops)       | pink or teal accent                                    | everywhere       |
| `road`  | free            | road-sign plate on two posts, lower edge 2.0 m up (clear of car roofs) | highways green `0x2f7d4f`; roadworks yellow `0xffd43b` | ch5a, ch5b, ch6b |
| `post`  | free            | ranger's timber fingerpost; the finger is the arrow                    | ranger green                                           | ch4, ch6a, ch6b  |
| `hang`  | free (indoors)  | two-sided blade hung from the ceiling on two rods (hospital, mall)     | mint                                                   | ch2, ch6a, ch6b  |

`waySignStands(look)` is true for the free-standing looks. `color` overrides the default ground/accent of any look.

### Text

A destination from the story, in English, at most **14 characters** (`TONY'S PIZZA`, `FREIGHT STAIRS`, `EVAC`), or
none. It is translated at draw time: add the zh-Hant entry in `client/src/locales/zh-hant/chN.ts` (`npm run
check:i18n`). Not enforced by a check; ch6b's `MONORAIL STATION` (16) is the one over-length sign today.

### Builder API and representation

```ts
b.waysign('board', 17, 14, S, { text: "TONY'S PIZZA" }); // board on tile 17,14, arrow south, faces north (default face = to + PI)
b.waysign('spray', 40, 22, E, { wall: '-z', text: 'EVAC' }); // on the wall north of tile 40,22, arrow east
b.waysign('neon', 61, 30, N, { wall: '+x' }); // on the wall east of tile 61,30, facing west; arrow north reads "left"
b.waysign('board', 12, 9, E, { face: S }); // face overrides the default; arrow east
b.waysign('road', 30, 44, WEST, { color: 0xffd43b, text: 'DETOUR' }); // roadworks yellow
b.trail(18.5, 11.2, S); // slippers around tile point 18.5,11.2, lying south
```

- Yaw convention as everywhere: 0 = +z (south), PI/2 = +x (east), -PI/2 = west, PI = north.
- A `Deco` of kind `'waysign'`: `(x, z, y)` the centre of the face's base in metres, `rot` the yaw the face looks along
  (toward the reader), `to` the world yaw the arrow points, `look`, optional `text` and `color`.
- Wall looks (`spray`, `neon`, `plate`) need `wall` (the solid side of the tile); they sit 0.48 tile toward that wall,
  arrow centre at storey floor + 1.5 m (`y` overrides), facing into the tile. Free-standing looks stand in the middle
  of the tile at floor level; `face` defaults to `to + PI` (facing people walking toward it).
- The arrow on the face comes from `wayDir(to, rot)` in `waysigns.ts`: `to` pointing into the wall (away from the
  reader) reads "ahead" (arrow up), toward the reader "behind you" (down), in the face's plane left or right. A ladder
  or stair up is "ahead".
- No collision. Signs and trails are batched into the chunk batches; they add no draw calls.

### What the validator enforces

`shared/validate.ts` (`npm run check:maps`): every way sign's tile is open floor on its storey, and a wall sign has a
solid wall (or a poly building face) behind it. Errors, not warnings. `npm run check:wayfind [index]` checks that the
Tab wayfinder finds a walk from each step's place to the next step's target with the doors as they are at that step
(a boss step may wait for its boss door).

## 3. Trails

- **Sleepwalkers' slipper trail** (`b.trail(x, z, rot)`): a 1.5 x 1.5 m cluster of two or three slippers (pink, cream,
  sky blue), sometimes a pillow or dressing gown, lying along `rot`. Deterministic variety from the position. Place
  only where the story has sleepers walking somewhere. **Along the critical path a trail guides; off it, it is story**
  (ch1's Clocktower Corner trails heading north are story, not guidance).
- **Story trails** (`b.deco('trail', x, z, { rot, text })`, `proplooks.ts` `drawStoryTrail`): one character's trail
  pieces. Pell's: `prints`, `slipper`, `phone`, `bottle`, `belt` (draped over a barrier within 1.6 m, `y` up). Lou's:
  `furrow` (mattress drag marks; soft on sand/dirt), `cap`. Any other text falls back to the slippers. Used in ch5b
  (15) and ch6a/ch6b.

## 4. Story props

### The question to ask of every prop

For each prop, deco, sign, objective machine, quest item and door: does it say what the brief (`docs/campaign.md`,
`docs/campaign2.md`) says is there, without text? Typical failures: a stand-in type that reads as something else (a
generator as a soup pot, a jersey barrier as sandbags), a sign the brief hangs on a wall painted as a floor label, a
prop that contradicts the time of day or the story (a lit window where nobody was awake), a missing hero prop the
radio lines point at.

### How to fix, in order of preference

1. **Kit swap on the map**: a different existing `PropType`, a `look`, a `color`, a `lightbox`/`sign`/`poster` deco
   on a wall instead of a floor `b.label` (labels are ground decals; use them for floor paint only).
2. **A `PropLook` on an existing `PropType`** (collision, footprint and `PROP_TOP` come free; the server reads only the
   type, so a look never changes gameplay). Container-sized types (`container`, `billboard`, `tent`, `cabin`,
   `hopper`, `barge`) block alike, so swapping between them is free.
3. **A facade or shell rule** in `client/src/areas.ts` keyed on an exact label (a wall block dressed as a bus, a loco
   cab, a crane, a salt dome, a trailer, a rockslide, Wren's window, a siren on a roof; container-stack walls). The map
   only keeps the label. Grep `areas.ts` and `dressing.ts` before renaming or deleting any label.
4. **New work**: a `PropBlueprint` (`client/src/blueprints/`), a `DressingKit`, or a `RoomKit`, per `docs/builders.md`. A new
   `PropType` only when no type fits.

A prop the kit lacks is placed as the closest stand-in at the right footprint, marked
`// PROP REQUEST: <id> <name>`, and swapped once the model exists.

### Size and height conventions

- `PROP_SIZE` (`shared/level.ts`) gives each type's footprint; `check:maps` warns `prop size: ...` on a mismatch. Fix it
  by changing the footprint or type, splitting the prop, or `big: true` only where the story wants it oversized (a
  giant's bed, the sleep-pod bay). No chapter has a `prop size` warning today; keep it that way.
- `PROP_TOP` is the gameplay height the server uses for shots and sight (cars 1.62 m, beds 0.85 m, containers and
  look-alikes 2.62 m, `bus` 2.8 m, `terminal` 1.93 m). A look's solid part must match it; details above it are thin and
  see-through (a pole, a lattice). Change both together or neither.
- Under-Bed hide props (beds, cars) need a visible gap underneath.
- Collision stays on the grid; if a swap changes where anyone can walk, every map check must still pass.

### Sightline and light conventions

- **The goal in view.** Show the chapter's goal from the places the brief says players see it (ch1's Transit Depot from
  the garage roof, the diner back lot, the freight bridge), so the detour reads as a loop around it.
- **Callbacks.** From high points, let players recognise places they already crossed (signs, landmarks).
- **Light tells the way.** Exits of each space lit, dead ends dark; lit windows only where someone was awake.
- Sightline claims are worked out from tile coordinates (TILE 2 m, STOREY 4.2 m) against the fog distance, then
  confirmed in `/tools/level.html?ch=N`. Long straight outdoor runs are capped separately (`docs/builders.md` "Straight-road budget", `check:maps`).

## 5. Verify

- `npm run check:maps [index]`: way-sign placement errors, `prop size` warnings, reachability, stairs.
- `npm run check:wayfind [index]`: the Tab wayfinder from every step.
- `npm run check:i18n`: zh-Hant for every new sign and label text (`npx tsx scripts/i18n.ts --dump <index+1>`).
- `npm run check:sight`, `check:traps`, `check:bursts`, `check:gates`, `check:horde` after prop moves that change cover.
- `npm run bake:cull [index]` then `npm run check:cull` after any prop or map change.
- Look: `/tools/level.html?ch=N` in the GPU-backed browser (camera on open floor), every shot in
  `window.__level.shots()`: floating or sunken props, blocked routes, unreadable signs, signs on the wrong side of a
  wall, props that contradict the story. The guide's Props tab (`client/tools/props.ts`) shows every way-sign look in
  four arrow directions, the trail, and each `PropLook`.
- Play-through: press Tab at every step.

Chapter indexes: ch1 0, ch2 1, ch3 2, ch4 3, ch5a 4, ch5b 5, ch6a 6, ch6b 7.

## 6. Chapter status (checked 2026-12-14)

All six revamped chapters: no `b.arrow`, no `zZ` labels, way signs and trails in place, `check:wayfind` passes,
`check:maps` has no errors and no `prop size` warnings. Every look named for the revamp exists in `PropLook` and is
drawn by `proplooks.ts` or `world.ts` (`chopper`, `pod`, `ambulance`, `souppot`, `glass`, `table`, `coffee`,
`mannequin`, `loco`, `boxcar`, `shipbell`, `crane`, `pillows`, `leak`, `redbutton`, `forklift`, `mast`, `sleeper`,
`wakeup`, `logs`, `limo`, `climber`, `bell`, `bedframes`, `sofa`, `towtruck`, `moonsign`, `telescope`, `mattress`,
`beachhut`, `tram`, `siren`, `books`, `wire`; decos `chandelier`, `junctionbox`, `critters`, `sleeper`; note look
`mask`), and the label-keyed shells exist (Shuttle No. 4, Bertha, the command-post siren, ch3's container stacks,
Wren's window, No. 9, the rockslide, ch5a's crane, salt dome, coach and trailers). Sampled kit additions (lightboxes,
signs, billboards, critters) have landed in each chapter.

### ch1 Last Stop: done (superseded)

Rebuilt twice since the props spec (Dual-Grid revamp `253b6ec`, then the Round 1–3 polish to `86d7681`), so the old
inventory no longer maps to the file. The spec's intent is met: tram, Shuttle No. 4 shell, siren, junction box,
critters, wire, fog machines, ferry (`ferry_vessel_kit`), pigeon loft (`pigeon_loft_kit`), library (`library_furniture_kit`),
FOOD COURT and JUNCTION BOX signs; 48 signs (17 board, 7 neon, 24 spray). Outstanding:

- No `SNOOZLE PLUSH` label in the sleep shop (the old audit's ask; check whether the sleep shop's dressing kit
  already says it before adding).

### ch2 Visiting Hours: mostly done

All N1–N10 looks used (17 `hang` signs). Lightboxes and signs from the kit-addition list landed. Outstanding (all
small renderer tweaks from the spec, P2–P3):

- A spent fog machine (Fog Unit 7 on the parking roof) still draws its plume: no "spent" variant of `fogmachine`.
- `poster` with `text: 'snoozle'` does not draw Snoozle's face (`world.ts` `poster`).
- `helipad` deco has no skid-mark option.
- No signature-room rule for ch2's `GIFT SHOP` label that guarantees balloon bunches (`dressing.ts` only has
  `AQUARIUM GIFT SHOP`).

### ch3 Night Freight: done

All N1–N11 built and placed (`loco`, `boxcar`, Bertha's cab shell, container-stack walls, `shipbell`, `crane`,
`pillows`, `leak`, `redbutton`, `forklift`; 15 `plate` signs). Outstanding:

- Optional `mist` deco for the fog leaks (spec N8 "if agreed") was never added; the `leak` look stands alone.
- Only one slipper-trail call site (in a loop: 17 clusters); fine unless the brief wants more sleepers' flow.

### ch4 Morning Bell: done, one stand-in left

`mast`, `sleeper`, No. 9 shell, Wren's window, `wakeup`, `logs`, `limo`, `climber`, `bell`, `loco`, wall-colour
facade rules (control shed, sawmill, army field post, watchtower, dam); 12 `post` signs. Outstanding:

- `shared/chapters/ch4.ts` treehouse: `b.prop('tree', 96, 60); // PROP REQUEST: treehouse tree` (one trunk through
  the deck's corner, crown over its roof). Needs a blueprint or look, then swap.

### ch5a The Viaduct: mostly done

Crane shell, salt dome, coach and trailer shells, `bedframes`, `sofa`, `towtruck`, `mask`, 11 `road` signs; the rest
stop, tunnel and depot lightboxes landed. Outstanding:

- **Lou before the fight** (spec R1, P2): nothing draws Big Lou asleep at the Snorer step's `bossAt` before he spawns
  (the `sleeper` deco is used only in ch5b). The radio lines in 5.17 point at him; draw the `sleeper` model there until
  the boss exists (client only).
- **Power Nap Pods** (R2, P3): the `POWER NAP PODS` label has no pod dressing; `dressing.ts` `napPod` is only wired to
  ch2's `NAP POD SHOWROOM`. Add a signature rule for the label or use the `pod` look on the beds there.

### ch5b The Coast Road: mostly done

`moonsign`, story trails (Pell's and Lou's, 15 pieces), `telescope`, `mattress`, `beachhut`, the `bridge` road
blocker, the `AWNING DOWN` sign, 7 `road` and 7 `plate` signs. Outstanding:

- **The 61 aboard** (N5, P2): the Guard truck in `client/src/ch5view.ts` draws no evacuees in its bed.
- **Snore bubble on the `sleeper` deco**: Big Lou on the beach has no bubble, so the `z z Z` lightbox on posts
  (`ch5b.ts`, by the mattress) still stands in. Add the bubble, then delete the lightbox.
- **Canopy pillars**: a `pillar` under a `canopy` deco does not rise to meet it (toll plaza); either the pillar reaches
  the canopy's underside or the canopy draws its own columns.

### Cross-chapter open questions

- Wall clocks in `dressing.ts` are stopped at 3:00 in every chapter, including the daytime Campaign 2 chapters past
  the ridge; `campaign2.md` does not settle whether they should be.
- Gameplay-tied heights: models that replace a stand-in (forklifts that were lorries, log piles that were tank wagons)
  must keep the cover the fights were tuned with.
