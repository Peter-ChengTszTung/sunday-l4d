# Story props audit: do the maps show the story?

An audit of every chapter's props, decorations, signs, objective machines, quest items and doors against its storyline (chapters 1–4 and 5 parts 1–2). For the team, the `map-designer` and the art agents.

**Sources:** `docs/campaign.md`, `docs/campaign2.md`, `docs/ch5-contract.md`, `docs/story-next-4-chapters.zh-hant.html` (used only to judge reuse value for chapters 6–8), the chapter files `shared/chapters/ch1.ts` … `ch5b.ts`, the types in `shared/level.ts`, and how things are drawn in `client/src/world.ts` (`drawProp`, `drawDeco`), `client/src/pickups.ts` and `client/src/dressing.ts`.

**How to read it.** File and line refer to the chapter file the row is in (as of commit `a709957`). "Stand-in" means an existing type that is closer than what's there now. "New model" means nothing in the code can stand in. Fixes are suggestions; nothing in the code has been changed.

---

## 0. Renderer facts behind many of the mismatches

A lot of the chapter code passes a `color` to say what a prop is ("vending machines", "the soup pot", "skylight glass"). Several prop types **ignore `color`**, so the hint never reaches the screen. Fix these once in `world.ts` and dozens of mismatches below get smaller, before any new model exists.

| Type                 | How it's drawn (world.ts)                                                                       | Ignores `color`? | What the chapters use it for                                                                                                                                      |
| -------------------- | ----------------------------------------------------------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shelf` (892)        | purple shop shelving stacked with bright products                                               | yes              | dryers, vending machines, whiteboards, a cinema screen, curtains, a signal-box lever frame                                                                        |
| `gen` (1055)         | yellow generator box with a small exhaust                                                       | yes              | fog machines, rooftop air-con, a soup pot, a popcorn machine, a wood stove, fuel pumps, the toll-plaza pump                                                       |
| `crate` (795)        | wooden slatted crate                                                                            | yes              | skylight glass, ice tubs                                                                                                                                           |
| `barrier` (746)      | grey jersey barrier with a red stripe                                                           | yes              | sandbag lines and nests (tan colour lost), one-way glass, railings, a flume, bike racks                                                                            |
| `bed` (955)          | hospital bed: steel frame, blue blanket                                                         | yes              | sleep pods, show beds, motel beds, bunks, army cots, bed frames, curled-up sleepers on a verge                                                                     |
| `terminal` (1071)    | grey console with a green screen                                                                | yes              | fuel pumps, a junction box, a TV                                                                                                                                   |
| `pillar` (1017)      | floor-to-ceiling column (4.2 m outdoors) with a yellow safety band                              | no               | a wall clock, mannequins, portaloos, crane legs, the Dispatch Tower, the transmitter mast, fuel pumps                                                              |
| `beacon` (1157)      | bare 3.2 m grey pole on a base                                                                  | n/a              | a ship's bell, a siren, swings, basketball hoops, a coin telescope                                                                                                 |
| `barrel` (781)       | **two** oil drums side by side                                                                  | no               | balloon bunches, laundry hampers, bollards, fire pits, a bin, Hush displays                                                                                        |
| `bench` (888)        | wooden park bench                                                                               | yes              | sofas, wheelchairs, cinema seats, sunbeds, pews                                                                                                                    |
| `truck` (627)        | box lorry; the army look (canvas tilt, star) only for colours `0x5a6b3a` / `0x5f6b3f` (world.ts:643) | no         | forklifts, a straddle carrier, a log loader; chapter 1's Guard trucks use `0x6b7f4a` and miss the army look                                                        |
| `billboard` (1161)   | Snoozle board on two posts, slogan hard-coded `SNOOZLE: SLEEP TIGHT!`                           | n/a              | chapter 4's boards are meant to be graffitied WAKE UP; chapter 5's rest stop sign is meant to be a tall pylon                                                      |
| labels (`b.label`)   | painted **on the ground** (ground.ts:1079)                                                      | n/a              | many story signs the briefs hang on walls (sound-wave charts, the child's drawing, NOW SERVING 303, DAYS SINCE INCIDENT, FOOD COURT, sheep murals)                  |

Two more renderer-side notes:

- **Clocks.** `dressing.ts:4808` hangs wall clocks stopped at 3:00 in every chapter, including chapter 5 (9 a.m. to 11 a.m., past the ridge, where the fog didn't arrive at 3 a.m.). See "Unsure" at the end.
- **Signature-room dressing.** `dressing.ts:2493` `SIG_RULES` has no chapter 5 rooms (the rest stop shop, the Drivers' Lounge, the motel, Sandy's Beach Shop all get the generic `K_SHOP` kit), and the `HINTS` regex (`dressing.ts:96`, `/TOYS|PLUSH/`) misses chapter 1's `SNOOZLE SLEEP SHOP`.

**Constraint for every replacement.** Collision stays on the grid. A prop's drawn height must match `PROP_TOP` in `shared/level.ts:598` (cars 1.62 m, beds 0.85 m, containers and their look-alikes 2.62 m) or both must change together, because the server uses it for shots and sight. Under-Bed hide props (beds, cars) need a visible gap underneath. Container-sized stand-ins (`billboard`, `tent`, `cabin`, `hopper`, `barge`) block exactly like a `container`, so swapping between them is free.

---

## Chapter 1: Last Stop (Downtown Mallow Bay)

**Story.** 3:00–3:20 a.m., rain, indigo and neon. The four wake up in the Suds & Bubbles laundromat and Dot talks them across downtown toward the Transit Depot: down Marshmallow Avenue under the Snoozle billboard, gear up at Tony's Pizza, through the alarmed Pell Plaza garage to a roof pier that looks down on City Hall's twelve fog machines puffing under a SWEET DREAMS NIGHT banner, the library safe room, a fuse hunt in the Library Row alleys for the cherry heritage tram, Clocktower Corner (stopped at 3:00), the diner, then the long way round a Guard roadblock: the night market (the Midnight Snacker), Lantern Canal, the Snoozle Sleep Shop, the river promenade (Dot's Dispatch Tower blinks across the water), the ferry terminal, the freight bridge, Mallow Junction and its signal box, Depot Square (Gerald), and a Big Hold On in the depot bay before escaping on Shuttle No. 4.

### Mismatches (14)

| #   | Where                           | What's there                                                                                         | Why it's wrong                                                                                                                                                   | Fix                                                                                                                                                                         |
| --- | ------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | ch1.ts:115–119                  | The "first landmark" Snoozle billboard is two pillars and a purple 1x8 `container`, with SNOOZLE painted on the road | Reads as a purple shipping box on the sidewalk. The brief's first landmark.                                                                                       | Swap to `b.prop('billboard', 16, 46, 1, 8, { rot: E })` (same blocking); drop the pillars; keep the road labels or move them onto the board.                                  |
| 2   | ch1.ts:419                      | City Hall's twelve fog machines are `gen`                                                            | Twelve yellow generators. The mystery's smoking gun looks like a power plant, and nothing emits fog (the brief: "keep emitting particles"; no client code does). | New `fogger` prop (see heroes) with a particle socket. Until then nothing in the code reads as a fog machine.                                                               |
| 3   | ch1.ts:81                       | "Row of dryers" is a `shelf` (colour ignored)                                                        | The start room, the first thing anyone sees, shows grocery shelving.                                                                                             | New `appliance` prop (front-loader face); stand-in: a `counter` row in white (`counter` honours colour).                                                                     |
| 4   | ch1.ts:1138–1140                | Moored canal barges are `container`s                                                                 | Containers floating in the canal. `barge` exists and blocks the same.                                                                                            | Swap all three to `barge`.                                                                                                                                                   |
| 5   | ch1.ts:1279                     | The Night Ferry is a white 2x10 `bus`                                                                | A bus parked in the river.                                                                                                                                       | Swap to `barge` with a white hull colour; later a `ferry` variant.                                                                                                          |
| 6   | ch1.ts:596                      | The pigeon loft is a white `container`                                                               | A shipping box on a roof.                                                                                                                                        | Swap to `cabin` (same blocking).                                                                                                                                             |
| 7   | ch1.ts:1240–1242                | Dot's Dispatch Tower is a 2x2 `pillar` (4.2 m) plus a 3.2 m `beacon` pole                            | The brief's "pale column with a red beacon" across the river is a stub you can't pick out from the promenade. Returns as chapter 8's finale location.             | A tall deco like `clocktower` (14–20 m, pale, blinking red top); later a hero model.                                                                                         |
| 8   | ch1.ts:860, 985                 | Guard trucks use colour `0x6b7f4a`                                                                   | Misses the army look (world.ts:643), so they read as civilian lorries; chapters 3–5 use `0x5a6b3a` / `0x5f6b3f`.                                                  | Change to `0x5f6b3f`.                                                                                                                                                        |
| 9   | ch1.ts:953–954, 993 (also 934)  | The finale's "low sandbag lines" are `barrier`s                                                      | Jersey barriers, not sandbags. Same in every finale (see cross-chapter).                                                                                         | New `sandbag` prop (0.9 m, see-through like `barrier`).                                                                                                                      |
| 10  | ch1.ts:922–930 vs 958           | Shuttle No. 4 is a 3.2 m building box with a shutter; the dead shuttle beside it is a teal `bus`     | The escape vehicle reads as a shed; the prop next to it is the only thing that looks like a shuttle.                                                              | Hero model (walk-in bus shell over the same block). Stand-in now: a `lightbox` windscreen and destination board on the east face.                                           |
| 11  | ch1.ts:566                      | The Wash Alley junction box is a `terminal`                                                          | A computer console in an alley; the fuse should come out of a grey wall box.                                                                                     | A wall `sign` deco in grey with JUNCTION BOX, the fuse on the floor under it; or new `junction` prop.                                                                       |
| 12  | ch1.ts:589–591                  | Rooftop air-con units are `gen`                                                                      | Yellow generators on the roofs.                                                                                                                                  | New `hvac` prop, or make `gen` honour `color`.                                                                                                                               |
| 13  | ch1.ts:1207–1208, 1219          | Snoozle Sleep Shop's pink plush shelves (colour ignored); the label doesn't trigger the toy dressing | The shop where the HX-9 tester memo sits looks like a corner store.                                                                                              | Add `PLUSH` to a label there (e.g. `SNOOZLE PLUSH`) so `HINT.TOYS` fires, or extend the regex in dressing.ts:96.                                                             |
| 14  | ch1.ts:1084                     | FOOD COURT is road paint                                                                             | The brief hangs a FOOD COURT sign on the north wall as the arena's landmark.                                                                                     | Add a `lightbox` on the north wall over the connector.                                                                                                                       |

### Missing story props (3)

| What                                                     | Story source                                     | Where                                                  | Stand-in or new                                                                                                     |
| -------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| The Guard's evacuation siren wired to the bay            | 1.19 radio, lore 9                               | Bay wall by the nest (~x 90, z 82)                     | New `siren` prop (pole, horn, red lamp). A `beacon` with a red `lightbox` reading SIREN is the closest stand-in.     |
| Slipper, pillow and dressing-gown trails                 | Campaign motif; map notes (laundromat to Tony's, along the canal) | Along 1.2 and 1.12                         | Only `zZ` road paint today (ch1.ts:75). New small `trail` deco (slipper pair, pillow, gown).                        |
| Fog actually coming out of City Hall                     | 1.5 brief, map notes                             | City Hall steps, seen from the pier                    | FX socket on the `fogger` (row 2).                                                                                  |

### Hero props

1. **City Hall fog machine** ("Sweet Dreams Night unit #12"). One tile (about 1.6 x 1.3 m), 1.4 m tall to match `gen`. A squat lavender drum on a wheeled cart, a fat chrome nozzle tipped up, a hose to a Hush canister, a closed-eye Snoozle decal and a stencilled unit number. Lavender `#b79be0`, cream, chrome `#8f93a8`, pink trim. A particle socket at the nozzle.
2. **Cherry Street heritage tram.** About 22 x 2.6 x 3.2 m in its 12x3-tile slot. Cream upper half, cherry `#c8324b` lower, rounded ends, clerestory roof, trolley pole, a brass bell on the front dash and a big headlamp. Interior emissive for the `tram` cue (setpieces.ts).
3. **Shuttle No. 4.** A walk-in bus shell over the 15x5-tile block, 3.2 m tall. Hospital mint-teal with ST. MARIGOLD and No. 4 on the destination board, door on the east end, seats inside. The same model, closed, is the dead shuttle and chapter 2's bus nose-first through the ambulance bay.

(Next in line: the Dispatch Tower, a far landmark here and the chapter 8 finale.)

---

## Chapter 2: Visiting Hours (St. Marigold Hospital and Bayside Galleria)

**Story.** 4:40 a.m., mint fluorescents and red emergency strips. Shuttle No. 4 is nose-first through the ambulance bay. The team crosses the ER and waiting room (NOW SERVING 303), collects staff keycards (Nori: "check the coffee machines"), rides a muzak elevator that faults, climbs past the soup to the Dreamwell Sleep Clinic (perfectly made pods, a 3:00 clock, the Night Nurse), finds Wren's lanyard, reaches an empty helipad and sees Larry's helicopter sunk in the Galleria skylight. Over the skybridge into the mall (ballroom chandelier, Dream Shop mannequins), the toy stockroom, the Snoozle-suit Brute in the food court, through Plumley's (perfume, show beds, Sweet Dreams Night Sale), the Cineplex, the car park roof (fog Unit 7) and down to the police evacuation dock for a four-power-cell Big Hold On at the freight lift.

### Mismatches (20)

| #   | Where                                   | What's there                                                                  | Why it's wrong                                                                                     | Fix                                                                                                                                              |
| --- | --------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | ch2.ts:1123                             | "The soup pot" is a `gen`                                                     | A yellow generator in the day room; the soup is a running joke from the intro on.                  | New `stove` prop (range and a big pot); stand-in: an orange `barrel` (honours colour) on the counter end.                                          |
| 2   | ch2.ts:1761                             | Candy bar popcorn machine is a `gen`                                          | Yellow generator.                                                                                  | `vending` variant (glass popcorn cart).                                                                                                          |
| 3   | ch2.ts:287, 493                         | Vending machines are `shelf`                                                  | Grocery shelving.                                                                                  | New `vending` prop (honours colour).                                                                                                             |
| 4   | ch2.ts:1500                             | Sleep Clinic whiteboard is a `shelf`                                          | Shelving full of products holds the HX-9 trial whiteboard note.                                    | Wall `sign` deco (white plate, dark text) with the note in front.                                                                                |
| 5   | ch2.ts:1821                             | Screen 2's cinema screen is a 1x18 `shelf`                                    | 36 m of grocery shelving across the front of the cinema.                                           | Wall `lightbox`/`sign` in white (SNOOZLE 2: COUNTING SHEEP on it) plus a low `counter` stage.                                                    |
| 6   | ch2.ts:894                              | Fitting-room curtains are `shelf`                                             | Shelving.                                                                                          | Leave the wall cells; add a pink `sign` deco as the curtain face.                                                                                |
| 7   | ch2.ts:1498–1499                        | The clinic's wall clock is a 2x1 `pillar` with 3:00 painted on the floor     | A floor-to-ceiling column; the clock motif is on the floor.                                        | A wall `sign` deco reading 3:00 (or a new `clock` deco); drop the pillar.                                                                        |
| 8   | ch2.ts:1496, 1600                       | Sleep pods are `bed`                                                          | Hospital beds with blue blankets, lavender lost; this is the Night Nurse's arena.                  | New `pod` prop, 0.85 m top (see heroes).                                                                                                         |
| 9   | ch2.ts:1345, 1360                       | Plumley's show beds (Bed 4) are `bed`                                         | Hospital beds in a bedding department, pastel lost.                                                | Domestic bed variant (headboard, duvet, honours colour), shared with the motel.                                                                  |
| 10  | ch2.ts:347, 864, 1239, 1367             | Balloon bunches, perfume displays, plush bins, Hush displays are `barrel`     | Pairs of oil drums in a gift shop, a perfume hall and a toy store.                                 | New `display` prop (round table with goods); a `balloons` deco for the gift shop.                                                                |
| 11  | ch2.ts:597–600                          | Larry's helicopter: a red `container` tail boom, a `pillar` fin, `crate`s as skylight glass | A box and a column; the "glass" draws as wooden crates. The landmark that pulls players to the food court. Larry is still asleep in it in the epilogue. | Hero model (see heroes).                                                                                                                         |
| 12  | ch2.ts:761                              | Triage tents are `container`s                                                 | `tent` exists and blocks the same.                                                                 | Swap to `tent` in white.                                                                                                                         |
| 13  | ch2.ts:769, 829–830                     | Police sandbags and the pod nest are `barrier` (tan lost)                     | Jersey barriers; the brief asks for "low broken sandbags".                                         | `sandbag`.                                                                                                                                       |
| 14  | ch2.ts:1548–1549                        | One-way glass is `barrier`                                                    | Jersey barriers indoors.                                                                           | A thin glass partition (new `glass` deco plus the solid cells), or `counter` in pale blue as a waist-high sill.                                  |
| 15  | ch2.ts:1730                             | Pyjama mannequins are full-height `pillar`s                                   | Columns with safety bands.                                                                         | New `mannequin` prop (chibi dummy in pyjamas).                                                                                                   |
| 16  | ch2.ts:1700–1702                        | The ballroom chandelier is nine ceiling lamps in a ring                      | Fluorescent panels; Taro's quiet beat ("I took my wife dancing here") needs the chandelier.        | New `chandelier` deco over the dance floor.                                                                                                      |
| 17  | ch2.ts:179–180, 1418                    | Ambulances are plain white `van`s                                             | "St. Marigold's ambulances jammed nose to tail" reads as white vans.                               | Van variant `ambulance` (red stripe, light bar, cross).                                                                                          |
| 18  | ch2.ts:1854–1855                        | Fog Unit 7 is two `gen`s                                                      | Yellow generators (lavender lost); Pip: "Is that a FOG MACHINE?"                                   | `fogger` trailer variant.                                                                                                                        |
| 19  | ch2.ts:1181–1204, 1631–1632, 1935–1937  | Roof HVAC units are `gen`                                                     | Yellow generators across every roof.                                                               | `hvac` (or `gen` honouring colour).                                                                                                              |
| 20  | docs/campaign.md:611 vs ch2.ts:2315     | Brief: rocket pod "bolted to a truck"; code: "in a sandbag nest"              | Doc drift; the code matches the map.                                                               | Update the brief's line.                                                                                                                         |

Also minor: NOW SERVING 303 (ch2.ts:289) and the clinic's SNOOZLE murals (ch2.ts:1521) are floor paint; the brief puts them on walls (`lightbox` / `poster` decos). The radiology scanner (ch2.ts:267) is a `pillar`.

### Missing story props (4)

| What                                         | Story source                               | Where                                        | Stand-in or new                                                       |
| -------------------------------------------- | ------------------------------------------ | -------------------------------------------- | --------------------------------------------------------------------- |
| Coffee machine at the nurses' station        | 2.3 radio ("Check the coffee machines")    | By the keycard, ch2.ts:462 (x 54, z 21)      | `vending` variant (countertop coffee machine); today a `terminal`.    |
| IV stands and wheelchairs as a trail         | Map notes (corridor A to the day room)     | Floor 2 corridor A                           | New small decos `ivstand`, `wheelchair`.                              |
| A Snoozle billboard                          | Motif: billboards in every chapter         | Car park roof (only a floor label at ch2.ts:1888) | `billboard` (exists).                                            |
| Sheep murals on the clinic walls             | 2.5 brief                                  | Pod ward walls                               | `poster` decos (exists).                                              |

### Hero props

1. **Larry's helicopter through the skylight.** The tail boom (about 14 m) and fin hang nose-down into the food court through broken glazing; on the roof, the cabin and a lazily turning rotor (5 blades, about 10 m). Red `#e86a5a` and white, a LARRY'S CHOPPER stencil, glass shards around the hole. Reused in the epilogue.
2. **Dreamwell sleep pod.** About 1.4 x 2.8 m in a 2x3 slot, top at 0.85 m (see-over cover in the Night Nurse fight). Rounded lavender shell, a canopy folded right back, perfectly made sheets with a closed-eye sheep pillow, a little drip hook. A "bed 20 left" variant with rumpled sheets.
3. **The freight lift.** The lift gate and car at the finale: a chunky cage gate in safety yellow, a chime bell on top, and a NEEDS 4 POWER CELLS panel with four sockets that light one by one. Seen up close for the whole Big Hold On.

---

## Chapter 3: Night Freight (Rail Yard and Docks)

**Story.** 5:20 a.m., sodium orange, rust and teal, lavender fog off the river. From the switchman's hut through the switching yard (hill-line lever under the water tower), the yardmaster's office (the 12-tanker shipping order), a diesel-can hunt in the container maze, past the twelve empty HX-9 tankers and the bare bay to the Hush Works (Hank, Wren's terminal four, the break room), the Pillow Pile in the loading yard, the pier and the drawbridge tower, then the detour: Bertha is padlocked by the Guard, so through the fish market to the Guard railhead for the key (the siren goes off), a run to the Seafarers' Mission (a ship's bell nobody rings), and a Big Hold On cranking Bertha on the dock siding with the Thump Cannon.

### Mismatches (14)

| #   | Where                                    | What's there                                                     | Why it's wrong                                                                                     | Fix                                                                                                           |
| --- | ---------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 1   | ch3.ts:1470, 1478–1479                   | Bertha is a 5x2 cherry `bus` plus a `flatdeck`                   | A bus body for "a stubby chibi diesel in cream and cherry, 1958"; the finale's centrepiece.        | Hero model (see heroes).                                                                                      |
| 2   | ch3.ts:185, 351–352, 1835–1837, 1870     | Freight loco, engine-house locos and the roundhouse steam locos are `bus` | Buses in an engine house and on turntable roads.                                          | New `loco` prop (diesel and steam variants, sharing Bertha's base).                                          |
| 3   | ch3.ts:1722                              | Railhead tents are khaki `container`s                            | `tent` exists and blocks the same.                                                                 | Swap to `tent`.                                                                                               |
| 4   | ch3.ts:1694–1695                         | Trawlers in the basin are `container`s                           | Shipping boxes in the water.                                                                       | Swap to `barge` (has a wheelhouse); later a `trawler` variant.                                                |
| 5   | ch3.ts:1099, 1617                        | Forklifts are `truck`s                                           | A full lorry where a forklift should be.                                                           | New `forklift` prop (keep the truck's height for cover, or drop it to car height and recheck the yard).       |
| 6   | ch3.ts:672–673                           | The fuel point's pumps are `gen`                                 | Yellow generators by DIESEL ONLY.                                                                  | `fuelpump`.                                                                                                   |
| 7   | ch3.ts:1925                              | The ship's bell is a `beacon`                                    | A bare pole; the bell is the chapter's quiet nod to the Morning Bell.                              | Hero model (small).                                                                                           |
| 8   | ch3.ts:1784, 1794                        | The command post's siren is a `beacon` with SIREN on the floor   | A pole; Pip leans on "the siren button" and it starts the horde run.                               | `siren`.                                                                                                      |
| 9   | ch3.ts:1768–1769, 1919–1921              | Command-post beds and mission bunks are `bed`                    | Hospital beds.                                                                                     | `cot` / bunk variant.                                                                                         |
| 10  | ch3.ts:1004–1007                         | Sound-wave charts and "TO WREN, FROM MUM ♥" are floor paint      | The brief pins them on the lab walls; the child's drawing is a story beat.                         | `poster` / `sign` decos on the lab walls.                                                                     |
| 11  | ch3.ts:640, 661                          | RTG and dock crane legs are 4.2 m `pillar`s                      | Stubby columns; "dock crane 2" doesn't read as a crane.                                            | New `crane` prop (shared with chapter 5).                                                                     |
| 12  | ch3.ts:389–390                           | Portaloos are full-height `pillar`s                              | Columns.                                                                                           | New small `portaloo`; stand-in: nothing good, remove them.                                                    |
| 13  | ch3.ts:1381, 1690                        | Bollards are dark `barrel`s                                      | Pairs of drums on the quay edge.                                                                   | New `bollard` deco (no collision) or remove.                                                                  |
| 14  | ch3.ts:740                               | DAYS SINCE INCIDENT: 0 is floor paint                            | The brief puts it on the Hush Works gate.                                                          | `sign` deco on the gate posts.                                                                                |

Also minor: ice tubs (ch3.ts:1613, 1673) draw as wooden crates; the switchgear (ch3.ts:1234–1235) as yellow generators.

### Missing story props (3)

| What                                       | Story source                                  | Where                                         | Stand-in or new                                                                           |
| ------------------------------------------ | --------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------- |
| PILLOWS FOR PLUMLEY'S on the pallets       | Map notes (ties to chapter 2's sale)          | Loading yard pallets, ch3.ts:1106             | A `label` or `sign` per stack; later a pillow-bale pallet variant.                        |
| Signal gantries over the tracks            | 3.2 brief                                     | Switching yard (today `beacon` poles, ch3.ts:126) | `truss` deco across the tracks with signal heads (exists).                            |
| A Snoozle billboard                        | Motif                                         | Dock Road (only a floor label at ch3.ts:722)  | `billboard`.                                                                              |

### Hero props

1. **Bertha (Loco No. 9, 1958).** About 10 x 3 m, 3.8 m tall at the cab. A stubby chibi diesel, cream over cherry `#c8324b`, one big round headlamp, a chunky cowcatcher, a hand crank on the nose (where the CRANK label sits), a cab door with a padlock and a REQUISITIONED: MALLOW BAY GUARD stencil. Reused at the start of chapter 4.
2. **HX-9 tank wagon.** About 8 x 4 m in a 4x2 slot. A lavender-white barrel on a short chassis, a valve dome, HX-9 and a closed-eye Snoozle decal. Two variants: empty (the twelve on the siding) and full, the thirteenth tanker chapters 5 and 6 are chasing.
3. **The Seafarers' Mission ship's bell.** A 0.6 m brass bell on a 1.6 m wooden frame with a rope pull and a hand-lettered tag: PLEASE DO NOT RING AFTER TEN. Small, cheap and seen up close in a safe room.

---

## Chapter 4: Morning Bell (Pinecone Hollow and Pinecone Hill)

**Story.** 6:05 a.m. to sunrise, peach and gold. Bertha stops at Pinecone Hollow against a fallen pine. Through the suburb (car batteries from garages, a golf cart, a camper), the Henderson basement, the schoolyard (the crossing-guard Brute), the creek flood gate, the pine trail to the ranger cabin where Wren and Dot are reunited on the radio, round a rockslide by the logging camp and the dam, up the switchbacks to the transmitter compound (the Bell Ringer), and the Morning Bell rung from the deck by the mast. Sleepers curl up along the downhill road; the river flats are still awake. Fuel cans for the army generator, the field post, and a Big Hold On at the boom gate with three guns while Dot's No. 9 waits on the far span. Pell's empty limo sits by the bridge.

### Mismatches (13)

| #   | Where                                                    | What's there                                                                 | Why it's wrong                                                                                                    | Fix                                                                                                             |
| --- | -------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 1   | ch4.ts:152–161                                           | Curled-up sleepers on the verges are `bed`s                                  | Hospital beds in the road, the chapter's emotional payoff ("Sleep well. We'll come back for you").               | Hero model: a generic curled sleeper; or generalise the `sleeper` deco (now Big Lou only) to small pyjama sleepers. |
| 2   | ch4.ts:164–183                                           | WAKE UP graffiti is painted on the road in front of a board that still says SNOOZLE: SLEEP TIGHT! | The brief has the boards themselves graffitied.                                                    | Billboard variant with the graffiti on its face (needs a text or variant field on the prop).                    |
| 3   | ch4.ts:1496                                              | The transmitter mast is a 2x2 `pillar`                                       | A 4.2 m column where the Bell's mast should tower over the compound and be seen from the trail.                   | Hero model.                                                                                                     |
| 4   | ch4.ts:1033                                              | The ranger cabin's wood stove is a `gen`                                     | A yellow generator in a log cabin's reunion scene.                                                                | `stove`.                                                                                                        |
| 5   | ch4.ts:1771–1772                                         | The camp store's fuel pumps are red `pillar`s                                | Columns with safety bands under GAS.                                                                              | `fuelpump`.                                                                                                     |
| 6   | ch4.ts:1174–1178, 1699, 1723–1725, 1738                  | Log piles are long `tank`s                                                   | A long `tank` draws a tank wagon on a chassis with wheels.                                                        | New `logs` prop (stacked logs, same heights).                                                                   |
| 7   | ch4.ts:1180                                              | The cookhouse tent is a `cabin`                                              | A plank hut; the comment says tent.                                                                               | Swap to `tent`.                                                                                                 |
| 8   | ch4.ts:1583                                              | Pell's white limo is a 3x1 `car`                                             | The car body is capped at 3.8 m, so it draws an ordinary white car in a 6 m slot. A campaign-2 clue.              | `limo` variant (long body, tinted glass, open rear door).                                                       |
| 9   | ch4.ts:317                                               | Bertha is an 8x2 `bus`                                                       | Same as chapter 3.                                                                                                | The Bertha model.                                                                                               |
| 10  | ch4.ts:842, 847–850                                      | Jungle gym, swings and hoops are `pillar`s and `beacon`s                     | Poles and columns in the Brute's arena; JUNGLE GYM (FLATTENED) only reads from its label.                         | Playground props (`swings`, `hoop`, a flattened climbing frame).                                                |
| 11  | ch4.ts:709–710, 1037, 1158, 1224, 1882                   | Basement bunks, cabin bed, bunkhouse, dam keeper's bed, army cots are `bed`  | Hospital beds.                                                                                                    | `cot` / bunk variant.                                                                                           |
| 12  | ch4.ts:2007–2013, 2087–2088                              | The nest and the midpoint sandbags are `barrier`s                            | Jersey barriers; the brief's gauntlet stop is sandbags.                                                           | `sandbag`.                                                                                                      |
| 13  | ch4.ts:345                                               | The Snoozle vending machine is a `shelf`                                     | Grocery shelving.                                                                                                 | `vending`.                                                                                                      |

Also minor: fire pits (ch4.ts:1823) are drum pairs; CLOCK: 3:00 (ch4.ts:362) is floor paint.

### Missing story props (4)

| What                                                  | Story source                                    | Where                                           | Stand-in or new                                                                                         |
| ----------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Wren behind the reinforced window                     | 4.10 brief ("Wren visible behind a reinforced window") | Control shed window, ch4.ts:1399        | New static NPC: chibi Wren in a lab coat at the glass, waving.                                          |
| Snoozle nightlights in every window                   | 4.2 radio (Pip)                                 | Maple Loop house windows                        | A small non-trap glow deco; only 7 traps exist chapter-wide.                                            |
| The Bell's gold chime rings                           | Map notes (vs the Bell Ringer's lavender rings) | From the mast during 4.11                       | VFX, not a prop.                                                                                        |
| The lost-slippers pile at the trail fork              | 4.7 brief                                       | Pine trail fork (today a `slippers` label, ch4.ts:990) | `trail` deco.                                                                                    |

### Hero props

1. **Pinecone Hill transmitter mast and the Morning Bell console.** A red-and-white lattice mast, 18–24 m, on a 4 m base on the shed roof, guy wires down to the existing collars, a blinking red top lamp, a small dish. The console: a chunky retro desk with one big gold BELL lever and four battery clamps where the car batteries go. Gold `#ffd43b`, cream, steel.
2. **Dot's No. 9 bus.** About 12 x 2.5 x 3.2 m. Warm yellow, cream roof, a band of sky-blue glass, a big 9 on the route board, Dot's handbag on the dash, MALLOW BAY TRANSIT on the side. In chapter 4 only its nose shows; it is the escorted vehicle all through chapter 5 (today drawn procedurally in ch5view.ts:141).
3. **Curled-up sleeper.** About 1.4 x 0.7 x 0.5 m: a chibi in pyjamas curled on a pillow, slippers kicked off, a socket for the Zzz particles. Three or four pyjama colourways. Reusable wherever the story needs harmless sleepers.

(Next in line: Pell's limo, which seeds the whole of campaign 2.)

---

## Chapter 5, part 1: The Viaduct

**Story.** 9:10 a.m., hard white sun on the Route 9 viaduct. Wren's news (HX-9 sets at 3 a.m.; a thirteenth tanker is missing) comes over the SOS refuge radio. The team clears the jam (the first Under-Bed, a silk G.P. eye mask), lets off a Meadow Fuels tanker's handbrake, escorts the No. 9 to Exit 11, holds while Dot winches a lorry of Dreamwell bed frames clear, goes under the viaduct for three crane keys, runs up the on-ramp to the Sweet Dreams Rest Stop, carries diesel drums to the bus, splits for Pump 4, fights the Foreman through the truck park to the Drivers' Lounge, escorts the bus up the Maple Cutting past Big Lou's abandoned lorry, finds coolant in the highways depot (salt dome, gritters), starts the tunnel fans and gets past the Snorer in Maple Tunnel.

### Mismatches (12)

| #   | Where                          | What's there                                                              | Why it's wrong                                                                                             | Fix                                                                                                         |
| --- | ------------------------------ | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 1   | ch5a.ts:388, 469               | Pump 4 (the split's button) and the forecourt pumps are `terminal`s       | Grey consoles with green screens; yellow lost. PUMP 4: HGV DIESEL needs a pump.                            | `fuelpump` (HGV variant with a big lit button), also as an `ObjLook`.                                       |
| 2   | ch5a.ts:384                    | The spilled "400 bed frames" are `bed`s                                   | Made-up hospital beds lying on the deck.                                                                   | Stand-in now: `pallet` (draws a wooden base with a load, see-through like a frame stack). Later a bed-frame bundle. |
| 3   | ch5a.ts:508–509                | Power Nap Pods are `bed`s                                                 | Hospital beds in a shop.                                                                                   | `pod` (shared with chapter 2).                                                                              |
| 4   | ch5a.ts:423, 960, 983          | Crane keys use item look `part`                                           | `part` is the car-battery model.                                                                           | Stand-in: `keycard`; better a new `ItemLook` `keys` (ring with a fob).                                      |
| 5   | ch5a.ts:775, 786, 1076         | Coolant jugs use item look `fuel`                                         | A red jerry can with an X reads as fuel; the whiteboard says coolant.                                     | New `ItemLook` `jug` (green coolant bottle).                                                                |
| 6   | ch5a.ts:471                    | The rest stop sign is a standard 3x1 `billboard` (2 m up)                 | The brief's "tall Snoozle-on-a-pillow sign" must read from the deck and from under the viaduct.            | Pylon billboard variant (8–10 m pole, Snoozle asleep on a pillow).                                          |
| 7   | ch5a.ts:923–928                | The crane is a 3x3 building block, 6 m, with a cab                        | No jib, no hook: the crescendo's machine doesn't read as a crane, and nothing lifts the container.         | `crane` hero model.                                                                                         |
| 8   | ch5a.ts:790–791                | The salt dome is a 7.5 m square block                                     | "A white salt dome" is a box; the brief makes it a landmark seen from the refuge.                          | A dome model over the same cells (or a dome wall style).                                                    |
| 9   | ch5a.ts:648–649                | The lounge sofas are `bench`es                                            | Park benches; "Mind the sofas, they swallow you" and NO SLEEPING ON THE SOFAS are running jokes.           | New `sofa` prop.                                                                                            |
| 10  | ch5a.ts:818 vs ch5b.ts:230     | The west portal's name is floor paint; the east portal has a `lightbox`   | Map notes want MAPLE TUNNEL over the portal, visible from the refuge door.                                 | Copy ch5b's portal `lightbox` to the west portal.                                                           |
| 11  | ch5a.ts:363                    | The tow truck is an orange box `truck`                                    | Dot hooks up "that winch" herself; there's no winch or boom.                                               | Tow-truck variant (boom, winch drum, amber light bar).                                                      |
| 12  | ch5a.ts:1017–1019              | DIVERSION is jersey barriers plus floor paint                             | The brief makes yellow DIVERSION signs the wordless arrows under the viaduct.                              | Yellow `sign` decos with an arrow on the barriers.                                                          |

Also minor: the weather mast (ch5a.ts:804) is a 4.2 m `pillar`; the TV (ch5a.ts:650) is a `terminal`.

### Missing story props (3)

| What                                       | Story source                         | Where                                               | Stand-in or new                                                       |
| ------------------------------------------ | ------------------------------------ | --------------------------------------------------- | --------------------------------------------------------------------- |
| EXIT 11 sign faces on the gantry           | 5.5 brief, map notes                 | The storey-2 gantry (only floor labels, ch5a.ts:1070) | Green `lightbox` panels hung on the gantry's face.                   |
| ROAD CLOSED, BRIDGE JOINT WORKS board      | 5.4 brief                            | ch5a.ts:403 (floor paint)                           | `sign` deco on the barriers.                                          |
| Pell's G.P. earplug case                   | Map notes (Pell's trail)             | Depot gate post, ch5a.ts:756 (only a floor label)   | A note pickup with a line of lore, or a tiny `trail` prop.            |

### Hero props

1. **Pump island 4 (HGV diesel pump).** A chunky pump about 0.9 x 0.6 x 2.1 m on a kerbed island: a big round lit PUMP button at hand height (the split's prompt), a hose holster, a number 4 plate, Sweet Dreams Rest Stop colours (sun yellow `#f4c95d`, cream). The first model of the fuel-pump family.
2. **Roadworks crane.** A lattice tower on a 6 x 6 m base, the cab at 4.2 m (storey 1), a 20 m jib over the on-ramp with a hook block, hazard beacons and a LOAD MOVING sign. Hi-vis yellow and black chevrons. Shared with chapter 3's docks and part 2's scrapyard.
3. **Big Lou's rig.** A long-haul cab (about 4 x 2.6 x 3.4 m) with LOU across the sun visor, a bent CB aerial, the door hanging open on a stripped bunk; the existing trailer stays. Cherry red. Players meet Lou three times before they see him; this is the first.

(Next in line: the salt dome and the Snoozle-on-a-pillow pylon.)

---

## Chapter 5, part 2: The Coast Road

**Story.** About 10:50 a.m., hot sun, salt air, a lavender fog bank sitting on the sea. From the east portal control room down three hairpins (Lou's furrow and cap), round a slewed Snoozeland coach by the beach (Big Lou snoring on his mattress, beach huts, Sandy's Beach Shop), round the back of the Forty Winks Motel (a keycard in room 24, a breaker-and-pool-pump split, a road blocker that sinks while the sleepy-moon sign lights and the jingle plays), the Valet in the car park, Driftwood Crossing (Pell's silk slipper and ringing phone), the signal box logbook that names the thirteenth tanker's destination, the scrapyard, the Guard roadblock at Junction 12 (the 61 in the trucks), the convoy escort, the weigh station, the dunes boardwalk and a carry-finale Big Hold On at the toll plaza's fuel island.

### Mismatches (9)

| #   | Where                         | What's there                                                         | Why it's wrong                                                                                             | Fix                                                                                                    |
| --- | ----------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 1   | ch5b.ts:1517                  | The finale's pump ("Fill up the convoy") is a `gen`                  | A yellow generator under LAST FUEL BEFORE PILLOW POINT; the brief: an old pump with an ad screen playing the jingle. | `fuelpump` (vintage variant), also as an `ObjLook`.                                           |
| 2   | ch5b.ts:310–333, 828          | The Forty Winks signs are text `lightbox`es                          | The sleepy-moon neon is a set piece: unlit until 5.25, then it lights up. A static lightbox can't do either. | Hero model with an off/on emissive state.                                                            |
| 3   | ch5b.ts:856                   | The road blocker is a `shutter` door                                 | A roller shutter standing in an open car-park exit; the brief's blocker is a steel plate that sinks into the tarmac. | Stand-in: `boom`. Better a new door kind `blocker` that sinks.                                |
| 4   | ch5b.ts:780, 812              | Motel beds are `bed`s (colours lost)                                 | Hospital beds in a motel; every one hides an Under-Bed.                                                    | Domestic bed variant (shared with Plumley's), keeping the 0.85 m top and a gap under it.              |
| 5   | ch5b.ts:685–686               | Laundry hampers in the linen room are `barrel`s                      | Oil drums in a linen room.                                                                                 | The `linenCart` item dressing.ts already draws, as a prop.                                             |
| 6   | ch5b.ts:503                   | The coin telescope is a `beacon`                                     | A bare pole holds the "PILLOW POINT, 6 MILES" plaque.                                                      | New `telescope` prop.                                                                                  |
| 7   | ch5b.ts:957                   | The signal box lever frame is a `shelf`                              | Grocery shelving where the thirteenth tanker is revealed. Chapter 1's (ch1.ts:1411) is a grey `counter`.   | Hero model (lever frame), shared with chapter 1.                                                       |
| 8   | ch5b.ts:1011                  | The crusher is a grey `container`                                    | A box under a CRUSHER label.                                                                               | Crusher model (low, later).                                                                            |
| 9   | ch5b.ts:1137                  | Roadblock sandbags are `barrier`s                                    | Jersey barriers.                                                                                           | `sandbag`.                                                                                             |

Also minor: sunbeds (ch5b.ts:731) are park benches. Done well: Big Lou on the beach (ch5b.ts:403–404, `bed` plus the `sleeper` deco), the beach huts as `cabin`s, the canopy, the booth cage.

### Missing story props (3)

| What                                                                     | Story source                                     | Where                                                              | Stand-in or new                                                                                         |
| ------------------------------------------------------------------------ | ------------------------------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| The 61 civilians in the convoy trucks (waving hands, thermos cups, a kid's drawing of the No. 9) | 5.30 brief, map notes                 | Junction 12 roadblock, the two olive trucks                        | Static NPC props (hands over a tailgate), or an army-truck variant with occupants.                      |
| Pell's trail: footprints in sand (one bare foot, one slipper), the HX-9 Pillow Mist bottle, the silk dressing-gown belt | Map notes                    | Rear lane drifts; scrapyard track (only HX-9 floor paint, ch5b.ts:1067); roadblock wire (only G.P., ch5b.ts:1126) | `trail` deco variants.                                                                         |
| Sleepers drifting on pool inflatables                                    | 5.22 brief                                       | Motel pool                                                         | Curled-sleeper model on an inflatable ring.                                                             |

(The weigh station's readout should count down; that's a set-piece FX, not a prop.)

### Hero props

1. **Forty Winks sleepy-moon neon sign.** About 12 x 2.2 m on the roof catwalk. A crescent moon in a nightcap with one closed eye, FORTY WINKS in looping script, little stars. Lavender `#6a4fb0` frame, cream and yellow neon tubes. Two states: off (daylight, dead tubes) and on (5.25).
2. **Signal-box lever frame.** A cast-iron frame about 4 m long with eight to ten 1.4 m levers, colour-coded handles (one big POINTS: LOOP SIDING), a brass logbook lectern at one end. Shared with chapter 1's signal box.
3. **The county-line pump.** An old round-shouldered pump, about 1.0 x 0.8 x 2.4 m, with an ad screen (Snoozle jingle, animated), a long hose, a dial face. The vintage member of the fuel-pump family.

---

## Cross-chapter

### New prop types worth adding to the code

Listed with where each would replace a stand-in today.

| New type                          | Kind               | Replaces                                                                                      | Chapters        |
| --------------------------------- | ------------------ | --------------------------------------------------------------------------------------------- | --------------- |
| `fuelpump` (+ `ObjLook`)          | prop, objective    | `gen`, `terminal`, `pillar` at ch3.ts:672, ch4.ts:1771, ch5a.ts:388/469, ch5b.ts:1517         | 3, 4, 5a, 5b    |
| `sandbag`                         | prop (see-through) | `barrier` in every finale nest and sandbag line                                               | 1, 2, 3, 4, 5b  |
| `vending` (coffee, popcorn)       | prop               | `shelf`, `gen`                                                                                | 2, 3, 4, 5a     |
| `pod`                             | prop (0.85 m)      | `bed` in the clinic and the rest stop                                                         | 2, 5a           |
| bed variants: domestic, `cot`     | prop (0.85 m)      | `bed` in Plumley's, the motel, bunks and army cots (or simply let `bed` honour `color`)        | 2, 3, 4, 5b     |
| `stove` (pot, urn, wood stove)    | prop               | `gen`, `counter`                                                                              | 2, 3, 4         |
| `crane`                           | prop               | `pillar` legs, a building block                                                               | 3, 5a, 5b       |
| `siren`                           | prop               | `beacon`, nothing                                                                             | 1, 3            |
| `fogger` (+ trailer)              | prop + FX socket   | `gen`                                                                                         | 1, 2            |
| `loco`                            | prop               | `bus`                                                                                         | 3, 4            |
| `logs`                            | prop               | long `tank`                                                                                   | 4               |
| `hvac`                            | prop               | `gen` (or let `gen` honour `color`)                                                           | 1, 2            |
| `forklift`                        | prop               | `truck`                                                                                       | 3               |
| `sofa`                            | prop               | `bench`                                                                                       | 5a              |
| `trail` (slippers, pillow, gown, Pell's kit) | deco    | `zZ` labels, G.P. labels                                                                      | all             |
| `chandelier`, `mannequin`, `telescope`, `leverframe`, `display` | deco/prop | lamps, `pillar`, `beacon`, `shelf`, `barrel`                           | 1, 2, 5b        |
| billboard variant (graffiti, pylon) | prop field      | today's hard-coded slogan (world.ts:1190)                                                     | 4, 5a           |
| door kind `blocker`               | door               | `shutter`                                                                                     | 5b              |
| item looks `keys`, `jug`          | `ItemLook`         | `part` (battery) for keys, `fuel` (jerry can) for coolant                                     | 5a              |

Cheapest wins before any model: make `shelf`, `gen`, `crate`, `barrier` and `bed` honour `color`; swap containers to the existing `barge`, `tent` and `cabin` where the table says so; fix chapter 1's truck colour; turn the story signs that are floor paint into wall `sign` / `lightbox` decos.

### Five hero models to build first

1. **Fuel pump family** (HGV Pump 4, forecourt pump, vintage county-line pump). It is an objective machine in a split step and in a Big Hold On, and stands in four maps.
2. **Snoozle billboard family** (clean board, WAKE UP graffiti, Snoozle-on-a-pillow pylon). The campaign's one motif that is meant to be in every chapter; chapters 2 and 3 have none yet.
3. **Bertha**, plus a shared loco base for the other engines. Chapter 3's finale centrepiece and the start of chapter 4.
4. **Dot's No. 9 bus.** On screen in chapter 4's finale and for the whole of chapter 5 (two escorts, the carry and the finale); chapters 6–8 continue with it.
5. **City Hall fog machine**, with the Unit 7 trailer variant. The mystery's first physical clue; today it's twelve yellow generators with no fog.

Next up: the transmitter mast and Bell console, Larry's helicopter (epilogue reuse), the Forty Winks neon, the sleep pod, the Dispatch Tower (chapter 8 finale).

**Pipeline note.** There is no glTF loading in the client yet (no `.glb` / `.gltf` anywhere under `client/`). Props are merged into per-chunk batches (world.ts:358), so hand-made models need a loader and an instancing path, and each model's height must still match `PROP_TOP`.

### Environmental storytelling notes for the `map-designer`

- Replace `zZ` road paint with real trails (slippers, pillows, gowns) on the critical path, pointing the way the sleepers went: toward the hills in chapter 1, west against the team in chapter 5 part 1, down to the sand in part 2.
- Pell's trail in chapter 5 should be objects, not G.P. labels: the eye mask (exists as a note), the earplug case on the depot gate post, the slipper and phone by the rails, the Pillow Mist bottle in the scrapyard, the belt on the roadblock wire.
- Hang the story's wall signs on walls: the sound-wave charts and "To Wren, from Mum" in Wren's lab, the clinic's 3:00 clock and sheep murals, NOW SERVING 303, DAYS SINCE INCIDENT: 0, FOOD COURT, EXIT 11, ROAD CLOSED, DIVERSION.
- Put a Snoozle billboard on chapter 2's car park roof and on chapter 3's Dock Road.
- Show Wren at the transmitter shed window in chapter 4.
- Show the 61 in the trucks at Junction 12.

---

## Unsure

- **Labels as signs.** Labels are ground decals. I treated them as acceptable wayfinding but flagged every case where the brief describes a sign on a wall or a structure. If floor paint is the intended house style, those rows drop to "nice to have".
- **Clocks stopped at 3:00 in chapter 5.** The dressing does it everywhere. Chapter 5 is past the ridge; whether its clocks also stopped at 3 a.m. isn't settled in `campaign2.md`.
- **Gameplay-tied heights.** Forklifts as lorries and log piles as tank wagons give cover the replacement models might not; changing their height changes the fights.
- **Scope.** I checked every story-named prop, sign, door, objective machine and quest item. I didn't audit each generic car, crate and barrel, the burst rooms, or chapters 6–8 (not built; `story-next-4-chapters.zh-hant.html` was used only to judge reuse).
- There is no `docs/story/bible.md` yet.
