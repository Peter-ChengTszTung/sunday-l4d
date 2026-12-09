# Chapter 1 revamp contract (phase 1)

Shared contract for the agents rebuilding chapter 1, "Last Stop". The story does not change: every step, objective,
radio line, note and the order of beats stay exactly as `docs/campaign.md` "Chapter 1: Last Stop" and today's
`shared/chapters/ch1.ts` have them. What changes:

1. **The map**, redesigned from scratch so its geography tells the story (section 2).
2. **Wayfinding.** The painted floor arrows (`b.arrow`) and the `zZ` floor labels leave chapter 1. In their place:
   **way signs** that belong in the city (spray paint, shop neon, sandwich boards) at decision points only, the
   **sleepwalkers' slipper trail** where the brief puts it, and the **Tab wayfinder**: press Tab and a trail of lavender
   "Zzz" floats for 5 s along the shortest walk to the current objective (8 s cooldown from the press).

Design background: `docs/guidance-revamp.zh-hant.html` (direction B + E). Phase 1 landed: the `waysign` and `trail`
deco kinds and builders, the validator rule, `shared/wayfind.ts` (path), `client/src/wayview.ts` (placeholder trail),
the Tab key in `main.ts`, the `sfx.wayfind()` stub, two zh-hant UI lines, placeholder drawing in `world.ts`.

Run `npm run typecheck && npm test && npm run test:scenarios`. No wire change: the wayfinder is client-only.

## 1. File ownership

| Agent    | Owns (may edit)                                                                                                                                                                                        | Must not edit                                   |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| map      | `shared/chapters/ch1.ts`; `client/src/pvs/ch1.ts` (generated: `npm run bake:cull 0`)                                                                                                                   | everything else                                 |
| renderer | `client/src/wayview.ts`, `world.ts`, `proplooks.ts`, `dressing.ts`, `ground.ts`, `areas.ts`, `atmo.ts`, `setpieces.ts`, `geo.ts`, `gfx.ts`, `fx.ts`; `client/tools/props.ts`, `client/tools/level*.ts` | `main.ts`, `hud.ts`, `audio.ts`, server, shared |
| ui       | `client/src/main.ts`, `hud.ts`, `touch.ts`, `lobby.ts`, `client/index.html`, `client/style.css`, `client/src/locales/zh-hant/ui.ts`                                                                    | other client files, server, shared              |
| sound    | `client/src/audio.ts`                                                                                                                                                                                  | everything else                                 |
| story    | `docs/campaign.md` (chapter 1 section only); `client/src/locales/zh-hant/ch1.ts`                                                                                                                       | chapter files, code                             |
| director | `shared/level.ts`, `shared/validate.ts`, `shared/wayfind.ts`, this file (frozen for everyone else)                                                                                                     |                                                 |

- English text lives in `ch1.ts`. The map agent copies step text verbatim from today's `ch1.ts` (it matches the brief)
  and writes new sign text in English; the story agent then writes the zh-hant for exactly that text.
- Append-only, shared: `client/src/locales/zh-hant/shared.ts`.
- A change you need in a file you don't own is a request to its owner (via the director).

## 2. The map (map agent)

### What must not change

- `META` (`id: 'ch1'`, title, subtitle), `THEME`, `INTRO`, the 24 steps in order with their kinds, objectives, radio
  lines, flags (horde, hold seconds, holdout script, `big`, boss `snacker`, brute, cue `tram`, checkpoints), the 11 lore
  notes and their text, and the Big Hold On's teaching rules (brief 1.19: three lanes, the Popcorn Gatling's arc and
  distances, the supply stand, the shuttle door ~4 tiles from the ignition).
- Storeys: 3 (street; level-2 / rooftops / fire escape / storeroom / footbridge / Wharf Halt and freight bridge; garage roof).
- Labels that other code keys on (keep the exact text; `client/src/areas.ts`): `TONY'S PIZZA`, `SUDS & BUBBLES`,
  `LATHER LAUNDRY`, `PELL PLAZA PARKING`, `LEVEL 2`, `RAMP UP: LEVEL 2`, `PAY STATION`, `RAMP UP: ROOF`, a label ending
  in `DINER`, one containing `UNDERPASS`, and `CITY HALL`. The City Hall facade is drawn at a fixed rect relative to the
  `CITY HALL` label (`areas.ts` FACADE_RULES `[-21, 11, 21, 17]`, in tiles from the label): keep that relation, or tell
  the director the new rect so the renderer changes it.
- Critical path within ±15 % of today's 3.4 km, every stretch inside `shared/validate.ts`'s rules, estimated play time
  near today's 49–85 min.

### Direction: a city you can read

The route is a spiral round a goal you can see but can't reach. Build the geography so players feel that:

1. **One spine.** The railway embankment runs through the map. Everything the story does with it happens on it: the
   Cherry Street underpass (1.9), the canal towpath arch (1.12), the freight line over Library Row (1.15), Mallow
   Junction and the signal box built into it (1.16), the passage through it to Depot Square (1.16b). The river is the
   map's east edge (promenade, ferry terminal, Wharf Halt); Dot's Dispatch Tower stands on the far bank.
2. **The goal in view.** The Transit Depot (lit, with a tall `TRANSIT DEPOT` sign or lightbox and the shuttle bay roof)
   is seen from the garage roof pier (1.5), the diner back lot (1.11, through the Guard fence: "so close"), and the
   freight bridge (1.15). The detour must read as a loop round it.
3. **A shape per beat.** Wide straight avenue with cars all facing north (1.2); a corner shop (1.3); a vertical climb
   (garage, 1.4–1.5); an open square with fog pouring from City Hall seen from above (1.5–1.6); a tight three-alley
   maze with ladders up (1.7); a junction arena with a footbridge perch (1.8); a small, quiet square with the 3:00 clock
   (1.9); a cosy diner (1.10); a serpentine market of stalls left stocked and lit under lanterns into the wide food court boss
   arena (1.11–1.11a); a long straight lantern-lit canal and a dark three-wide arch (1.12); a shop you walk through
   (1.13); the open river edge with the tower across the water (1.13); a terminal (1.14); an elevated bridge looking
   back over the alleys you swept (1.15); a dark yard split by a stalled train (1.16); an open square and a bay (1.17–1.20).
4. **Callbacks.** From the freight bridge, players should recognise the Library Row alleys below: the LATHER LAUNDRY
   sign, the junction box, the pigeon loft on the rooftops. From the garage roof: City Hall's fog, the library, the
   tram's footbridge, the depot's lights.
5. **Sleepers' flow.** The slipper trail (`b.trail`) runs from the laundromat toward Tony's and along Lantern Canal
   (brief map notes), lying along the critical path. At Clocktower Corner (1.9, "all shuffling the same way, north")
   put trails heading north, off the critical path: story, not guidance.
6. **Light tells the way.** Lit windows only where someone was awake (a gamer bedroom, the diner). The garage dark but
   for lamps at the ramps. Exits of each space lit; dead ends dark. Towpath arch and Mallow Junction are flashlight
   stretches.
7. **Fix the props audit.** `docs/story-props-audit.md` "Chapter 1": every map-side fix (billboard prop at the 1.2
   crosswalk, barges in the canal, the ferry as a white `barge`, the pigeon loft as a `cabin`, Guard trucks `0x5f6b3f`,
   sandbag `look`s, `fogmachine` looks on City Hall's twelve machines, a `JUNCTION BOX` wall sign, a `SNOOZLE PLUSH`
   label in the sleep shop, a FOOD COURT `lightbox` on the north wall, a SIREN stand-in by the nest, the shuttle's
   windscreen/destination `lightbox`). Use existing prop types and looks only; anything new is a request.

### Way signs (section 5) on the map

- **No `b.arrow` and no `zZ` labels** anywhere in chapter 1.
- 30–50 way signs, **only where a player could go wrong**: forks, exits of large spaces, doors that are the way on,
  ladders and stairs that are the way up. A straight street needs none. Every step's route must have at least one sign
  where it leaves the previous step's space.
- Pick the look by who would have put it there: city and shop boards (`board`) on sidewalks, plazas and markets;
  shop and bar `neon` on building walls along the streets, the night market and the promenade; survivors' and the
  Guard's `spray` on alley walls, the garage, the underpass, the arch, the rail yard. Text is a destination from the
  story in at most 14 characters (`TONY'S PIZZA`, `PARKING`, `LIBRARY`, `CHERRY ST TRAM`, `DINER`, `NIGHT MARKET`,
  `FOOD COURT`, `TOWPATH`, `RIVER`, `FERRY`, `FREIGHT STAIRS`, `JUNCTION`, `DEPOT`, `EVAC`), or none.
- Upstairs signs: call `b.level(k)` first, as for any other thing on a storey.

## 3. Types (landed, frozen)

`shared/level.ts`:

- `DecoKind` gains `'waysign'` and `'trail'`. `Deco` gains `to?: number` (the arrow's world yaw) and
  `look?: WaySignLook`, with `type WaySignLook = 'spray' | 'neon' | 'board'`.
- Yaw convention as everywhere: 0 = +z (south), PI/2 = +x (east), -PI/2 = west, PI = north.

`shared/wayfind.ts`: `WAYFIND = { show: 5, cooldown: 8, maxSteps: 4000, spacing: 1.4 }`, `wayPath(L, open, from, to)`,
`resample(pts, spacing)`, `pathLength(pts)`.

## 4. Wire protocol

None. The wayfinder runs on the client from data it already has (the map, the `doors` mask, `waypointTarget()`).

## 5. How things are represented

- **Way sign** (`Deco` kind `'waysign'`), metres: `(x, z, y)` the centre of its face's base; `rot` the yaw its face
  looks along (toward the reader); `to` the world yaw its arrow points; `look`; `text` (English, optional).
  - `spray`, `neon`: on a wall. `x, z` sit 0.48 tile from the open tile's centre toward the wall, `y` = storey floor +
    1.5 m (the arrow's centre height, override with `y`). `rot` faces into the open tile.
  - `board`: a free-standing sandwich board in the middle of an open tile, `y` = the floor, about 1.1 m tall. No collision.
  - The arrow on the face: the renderer turns `to` into an arrow drawn on the face. With `rel` = `to` - `rot` wrapped to
    (-PI, PI]: |rel| near PI is "ahead" (up), rel near +PI/2 is "right", near -PI/2 "left", near 0 "behind" (down). `to` in the face's plane reads as
    left or right; `to` pointing into the wall (away from the reader) reads as "straight ahead" (arrow up); `to` toward
    the reader reads as "behind you" (arrow down). A ladder or stair up is "ahead".
- **Trail** (`Deco` kind `'trail'`): a cluster about 1.5 x 1.5 m flat on the floor around `(x, z)`: two or three
  slippers (pink, cream, sky blue), sometimes a pillow or a dressing gown, pointing along `rot`. Deterministic variety
  from the position. No collision.
- **Zzz trail** (`client/src/wayview.ts`): points every 1.4 m along the path, at most `WAY_REACH` = 60 m from your
  feet. Shows for 5 s: a wave runs out from your feet in about 1 s, glyphs bob gently, everything fades over the last
  second. Lavender `#b79be0` to pale `#e6d8ff`, not fogged, readable at night and by day, drawn over the floor (not
  hidden by props at knee height). Only the player who pressed sees it.

## 6. Builder API (landed)

```ts
b.waysign('board', 17, 14, S, { text: "TONY'S PIZZA" }); // board on tile 17,14, arrow south, faces north (default face = to + PI)
b.waysign('spray', 40, 22, E, { wall: '-z', text: 'EVAC' }); // on the wall north of tile 40,22, arrow east
b.waysign('neon', 61, 30, N, { wall: '+x' }); // neon on the wall east of tile 61,30, facing west; arrow north reads "left" (a reader facing east has north on their left)
b.waysign('board', 12, 9, E, { face: S }); // board on tile 12,9 facing south (face overrides the default), arrow east
b.trail(18.5, 11.2, S); // slippers on the floor around tile point 18.5,11.2, lying south
```

`shared/validate.ts` errors when a way sign's tile is not open floor, or when a wall sign has open floor behind it.
`npm run check:maps` runs it.

## 7. Client (landed calls, placeholders to replace)

- `main.ts`: `pressKey('Tab')` → `findWay()`: dead → nothing; within cooldown → the HUD chip shakes (`hud.wayDenied()`); no
  waypoint → nothing; no path → feed `No way through yet`; else `way.show(path)`, `sfx.wayfind()`, cooldown starts.
  `hud.wayfinder(readyIn | null)` every frame from `updateWaypoint()` (the Tab chip under the objective pill, lavender, with a cooldown ring); a 💤 touch button. `way.update(dt)` every frame after `fx.update`; `way.clear()` on a level change.
- `wayview.ts`: `createWayView(): { show(pts), update(dt), clear() }`. Placeholder: lavender balls.
- `world.ts` `drawDeco`: `'waysign'` placeholder pink plate with an arrow glyph; `'trail'` draws nothing.
- `audio.ts`: `wayfind()` stub.

## 8. What each phase 2 agent must build

**map.** Rebuild `shared/chapters/ch1.ts` from scratch to section 2, keeping section 2's fixed list. Write a short zone
plan as the file's header comment first (zones, where each step happens, storeys, sightlines). Then build, place the
way signs and trails, run `npm run check:maps` (no ch1 errors, no new warnings you can avoid), `check:traps`,
`check:bursts`, `check:gates`, `check:sight`, `check:horde`, `npm test`, `npm run test:scenarios`, then
`npm run bake:cull 0` and `npm run check:cull`. Check the wayfinder from every step: `npm run check:wayfind 0` passes. Review your shot list in `client/tools/level.html?ch=0` in the GPU-backed chrome-devtools browser
(one tab, camera on open floor). Report the zone plan, the stretch table, and sign count by look.

**renderer.** Replace the placeholders: (1) `waysign` in its three looks, in the game's cel style with ink outlines:
`spray` a hand-sprayed arrow and stencil-ish lettering straight on the wall (pink `#ff5ca8`, teal `#5ff2e0` or Guard
yellow `#ffd43b`, picked from position), no plate; `neon` a glowing tube arrow and lettering on a dark backing rail with a
halo (`glowSpots`), pink or teal; `board` an A-frame sandwich board (cream face, dark frame, ~0.7 x 1.1 m) with the arrow
and text on both faces. Arrow direction per section 5. Text translated (`tr`). Readable from 15 m at night. (2) `trail`
per section 5, merged into the chunk batches like other decos. (3) The Zzz trail in `wayview.ts` per section 5: "Z"
glyph billboards (one instanced draw or a small pool), sizes varying, wave, bob, fade; keep the API. (4) Make sure
`dressing.ts` keeps clutter off way-sign tiles and trail spots, and `ground.ts` paints nothing for chapter 1 arrows (it
has none). (5) Add `waysign` (all three looks, four arrow directions) and `trail` to the guide's Props tab
(`client/tools/props.ts`). Done: typecheck, `npx oxfmt` on your files, screenshots of each look and the Zzz trail in the
GPU-backed chrome-devtools browser (never headless SwiftShader), draw calls not up by more than a handful.

**ui.** (1) A small key hint chip near the objective pill: `Tab` + `Find the way`, greyed with a countdown ring while
cooling down (`main.ts` knows `wayReadyAt`; add a `hud.wayfinder(readyIn: number)` call). (2) Tab in the controls /
help list and the pause screen's key list. (3) A touch button for it (`touch.ts`), sending `pressKey('Tab')`. (4) zh-hant
for every new UI string in `ui.ts` (`Find the way` → `找路`). Done: typecheck, format, screenshots in the GPU-backed
browser, `npm run check:i18n`.

**sound.** `wayfind()`: a soft, dreamy rising chime with a breathy "zzz" shimmer, under 1.2 s, quiet enough to press
in a fight, not alarm-like, synthesised like the rest of `audio.ts`. Done: typecheck, format.

**story** (after the map lands). Update the chapter 1 section of `docs/campaign.md` so every "Where" and the map
designer notes match the new map (not the story: beats, radio and notes stay). Write zh-hant for every new English
string in `ch1.ts` (sign text, labels) in `client/src/locales/zh-hant/ch1.ts` (`npx tsx scripts/i18n.ts --dump 1`).
Check signs and props against the story (`docs/story-props-audit.md` questions). Done: `npm run check:i18n`.

## 9. Testing

- `npm run typecheck && npm test && npm run test:scenarios`, `npm run check:maps`, the map agent's check list, and
  `check:cull` after `bake:cull 0`.
- Shot list: `client/tools/level.html?ch=0`, every shot in `window.__level.shots()`; look for floating or sunken props,
  holes, blocked routes, unreadable signs, signs on the wrong side of a wall, props that contradict the story.
- Play-through: the real game from the laundromat through the library checkpoint, pressing Tab at every step.
