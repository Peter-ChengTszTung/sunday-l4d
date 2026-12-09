# Chapter 6 Visual Look Specification — "Daydream"

Visual specification for Chapter 6 (**"Daydream"** — Part 1: _Pillow Point Boardwalk_ `ch6a`, Part 2: _Snoozeland_ `ch6b`). Targets the existing WebGL2 cel-shaded pipeline (`client/src/gfx.ts`), atmosphere builder (`client/src/atmo.ts`), procedural geometry (`client/src/geo.ts`), and prop/character systems (`shared/level.ts`, `client/src/proplooks.ts`, `client/src/bossmodels.ts`, `client/src/chibi.ts`, `client/src/viewmodel.ts`, `client/src/mounts.ts`, `client/src/fx.ts`).

---

## 1. Atmosphere & Lighting (`client/src/atmo.ts`)

Chapter 6 is a two-part **daylight** chapter (`Theme.time: 'day'`) showing one afternoon's weather shift: crisp 1:30 p.m. coastal sun in `ch6a` giving way to cold grey-lavender sea fog rolling ashore across `ch6b`.

### Part 1 (`ch6a` — The Boardwalk, 1:30 p.m. Hard Coastal Sun)

- **Sun & key light (`LOOK['ch6a']`)**:
  - `day: true`, `sunEl: 60` (higher than `DAY_LOOK`'s `40°` morning sun — 1:30 p.m. near-overhead coastal glare; sharp contrast between sunlit roofs/boardwalk and deep awning/arcade shadows).
  - `torch: 0.18` (almost invisible outdoors; needed inside the Aquarium glass tunnel), `amb: 1.05`, `warm: 0.12`, `cool: 0.9`.
  - **Aquarium dark zone (`zones` / `shade`)**: Add a `zones` entry over the Seafront Aquarium glass tunnel (`k: 0.35`, cool blue ceiling/tank glows) and/or a `shade` rect (`k: 0.38`) so it reads as the darkest stretch of the chapter, lit chiefly by cyan-blue tank glow (`#2bb3c2` / `#4fd4f0`) and survivor flashlights.
- **Sky & offshore haze**:
  - `sky: [0xfff3b0, 0x8ad6eb, 0x2b8ac4]` — sun-bleached butter-cream horizon rising into bright coastal turquoise-sky blue.
  - `fog: 0xcfe8f2`, `fogNear: 75`, `fogFar: 220` — clear afternoon air across the boardwalk and beach; long sightlines down the shore.
  - **Offshore lavender bank**: `HUSH_BANK = 0xb9a6ee` remains active via `BANK_AT['ch6a']` aimed toward the open-sea edge (south/east depending on map coastline bearing, matching `skyline(..., seaAt)` so the distant horizon dips into open water and the lavender fog bank sits visibly offshore, waiting). Heat shimmer (`uBank.a > 0`) ripples the lowest sky band over hot sand and planks.

### Part 2 (`ch6b` — Snoozeland, Sea Fog Rolling Ashore)

- **Sun & key light (`LOOK['ch6b']`)**:
  - `day: true`, `sunEl: 30` (lower, softened afternoon sun filtered through advancing mist; softer lit/shade step contrast than `ch6a`).
  - `torch: 0.38` (beam reads softly through the mist and inside the Mirror House, Haunted House, and dim Nap Pavilion), `amb: 0.92`, `warm: 0.55` (higher than `DAY_LOOK`'s `0.12` so carnival string lights, neon waysigns, and carousel bulbs cut through the fog), `cool: 0.95`.
- **Sky & denser rolling fog**:
  - `sky: [0xcfd8e6, 0x9aaec9, 0x5c6e96]` — washed-out sea-mist horizon grading to muted slate-periwinkle zenith.
  - `fog: 0xcfd8e6`, `fogNear: 26`, `fogFar: 105` — noticeably tighter visibility than `ch6a` (`220 m` down to `105 m`), tightening further in subjective feel as players walk onto the open Freight Monorail Pier at the finale.
  - **Offshore bank (`BANK_AT['ch6b']`)**: Aimed toward the pier/sea edge (`Math.PI / 2` if sea is south, matching `ch5b`); `uBank` blends `HUSH_BANK` (`0xb9a6ee`) into `#cfd8e6` so the fog bank fuses with the encroaching mist.
- **Mist silhouette readability**:
  - Because `fog` is cool grey-lavender (`#cfd8e6`) and `fogFar` is `105 m`, Snoozeland's pastel buildings (`#ffd6e3`, `#fff3b0`, `#f08fb2`), neon signs (`makeGlow`), blinking Ferris wheel perimeter bulbs (`atmo.ts` `blinks`), and Tanker 13's fog plumes (`fogPuffs`) punch out as high-value warm/pastel silhouettes against cool mist before solid outlines resolve.

---

## 2. Palette Hex Codes

Core design-doc swatches plus gameplay-aligned ink, water, floor, and UI/FX accents (all authored in sRGB for `gfx.ts`).

### Core Chapter 6 Swatches (`docs/new-chapters.zh-hant.html`)

| Token           | Hex       | Role                                                                                         |
| --------------- | --------- | -------------------------------------------------------------------------------------------- |
| `PASTEL_PINK`   | `#ffd6e3` | Cotton-candy plaster, parade float shell, Snoozeland stucco, carousel/pavilion trim          |
| `SUN_CREAM`     | `#fff3b0` | 1:30 p.m. bleached boardwalk canopies, Ferris rims, Counting Sheep lit wool/trim, highlights |
| `COAST_TEAL`    | `#2bb3c2` | Boardwalk railings, lifeguard station, Aquarium facade, Bubble Blaster body, way signs       |
| `CARNIVAL_ROSE` | `#f08fb2` | Snoozeland marquee/neon, Tooth Fairy tutu, parade stripes, fog-piercing carnival accents     |
| `SEA_FOG`       | `#cfd8e6` | `ch6b` rolling sea fog, weathered pier concrete, overcast sky horizon, shaded timber         |

### Ink, Water, Floor & Accent Colours

| Token           | Hex                   | Where used                                                                                    |
| --------------- | --------------------- | --------------------------------------------------------------------------------------------- |
| `INK`           | `#1a1226`             | Shared inverted-hull cel outline (`gfx.ts` `INK`), deep eye/mouth cavities                    |
| `DARK_TRIM`     | `#2b2540`             | Structural iron, chassis, sign frames, gun grips (`DK`)                                       |
| `WATER_DAY`     | `#2e9ab8`             | `ch6a` sunlit coastal surf (`F.WATER` in `ground.ts`), bright cyan shore foam                 |
| `WATER_MIST`    | `#4c7e96`             | `ch6b` overcast pier water (`F.WATER`) reflecting `#cfd8e6` fog                               |
| `WATER_TANK`    | `#1b6da8` / `#4fd4f0` | Aquarium glass tunnel tank depth & additive blue caustic/lamp glow                            |
| `WOOD_SUN`      | `#c89d6c`             | `ch6a` sun-bleached boardwalk planks (`F.WOOD`)                                               |
| `WOOD_DAMP`     | `#8f7a6e`             | `ch6b` damp pier planks (`F.WOOD`)                                                            |
| `SAND`          | `#f2dfaa`             | `ch6a` bright beach sand (`F.DIRT`)                                                           |
| `ASPHALT_PARK`  | `#5d5c78`             | `ch6b` Midway/freight siding tarmac (`F.ASPHALT`)                                             |
| `TILES_AQ`      | `#cfe6ee`             | Aquarium & gift shop floors (`F.TILES`)                                                       |
| `CONCRETE_PIER` | `#aeb7c6`             | Pier deck, underpass, monorail platform (`F.CONCRETE`)                                        |
| `SAFE_FLOOR`    | `#f4dfb4`             | Safe rooms (`F.SAFE`)                                                                         |
| `HUSH_LAV`      | `#b9a6ee`             | Offshore `HUSH_BANK`, Tanker 13 hull (`#b79be0` fog plumes)                                   |
| `GOLD_ACCENT`   | `#ffd43b`             | Staff tokens, Tooth Fairy coin pouch, Strongman bell, Wind-Up Duck body                       |
| `ALARM_RED`     | `#ff5a5a`             | Day-mode security alarms (`TrapSkin: 'alarm'`), Lifeguard rescue buoy, Splash Cannon manifold |

### Building Facade Palettes (`Theme.buildings`)

- **`ch6a` (Boardwalk)**: `[0xfff3b0, 0xffd6e3, 0x2bb3c2, 0xf7caa8, 0xc7e8e4, 0xf08fb2, 0xe8e3f0]` — bright sun-washed seaside shops and pastel stalls.
- **`ch6b` (Snoozeland)**: `[0xffd6e3, 0xf08fb2, 0xfff3b0, 0x9cd8e4, 0xd8c6f0, 0xcfd8e6, 0xf7b8d0]` — faded candy-shop pastels softened against `#cfd8e6` sea mist.

---

## 3. Hero Prop & Set-Piece Briefs

All dimensions obey `TILE = 2 m` and `STOREY = CEIL_H = 4.2 m`. Footprint checks follow `PROP_SIZE`, `PROP_TOP`, and `PROP_OPAQUE` in `shared/level.ts` (`propSizeFault` waives size limits when `look` or `big` is set, while `PropLook` geometry stays inside its prop's footprint and near `PROP_TOP` unless marked `big`).

| Hero asset                          | Part   | Footprint (tiles)                                       | Dimensions (m: W × D × H)                                   | Palette                                               | Mapping recommendation                                                                                                                                                                               |
| ----------------------------------- | ------ | ------------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Parade float**                    | `ch6a` | `5 × 2` (`10 × 4 m`)                                    | `3.6 × 9.6 × 2.8` (arch `3.6 m`)                            | `#ffd6e3`, `#fff3b0`, `#f08fb2`, `#2bb3c2`            | `PropType: 'bus'` + **new `PropLook: 'float'`** (or `DoorLook: 'float'` if moved like a barricade) + `SetPiece` music/blink cue                                                                      |
| **Lifeguard tower**                 | `ch6a` | `4 × 3` (`8 × 6 m`) or `3 × 3` deck                     | `5.8 × 7.8 × 2.62` cabin on `4.2 m` storey-1 deck           | `#fff3b0`, `#2bb3c2`, `#ff5a5a`, `#c89d6c`            | Storey-1 walkable deck + stair/ladder + `PropType: 'cabin'` with **new `PropLook: 'lifeguard'`** (extends `beachhut` kit)                                                                            |
| **Aquarium glass tunnel**           | `ch6a` | `3–4 × 16` corridor                                     | `6–8 × 32 × 4.2`                                            | `#1b6da8`, `#4fd4f0`, `#2bb3c2`, `#cfe6ee`            | **New `AreaStyle: 'aquarium'`** (`areas.ts`) + existing `PropLook: 'glass'` on `'barrier'` + **new `DecoKind: 'vault'` (or arched `atrium` variant)**                                                |
| **Carousel**                        | `ch6b` | `6 × 6` (`12 × 12 m`)                                   | `11.4 × 11.4 × 5.6`                                         | `#ffd6e3`, `#fff3b0`, `#f08fb2`, `#ffd43b`            | `PropType: 'tank'` (`PROP_SIZE` `8×6`) + **new `PropLook: 'carousel'`** + **new `SetPiece` (`cue: 'carousel'`)** for rotating turntable & horses                                                     |
| **Mirror house facades**            | `ch6b` | `1 × 1` run (maze), `4–6` wide facade                   | Partitions `1.8 × 2.0n × 2.25`; facade `4.2+`               | `#f08fb2`, `#fff3b0`, `#cfe8ff`, `#2b2540`            | **New `AreaStyle: 'mirrorhouse'`** + `marquee`/`awning` `Deco` + **new `PropLook: 'mirror'`** on **`'shelf'`** (`fill: 'run'`, `PROP_TOP 2.25`, opaque!)                                             |
| **Ferris wheel**                    | `ch6b` | `6 × 4` (`12 × 8 m`) A-frame base                       | `12 × 8 × 19.5` (wheel `Ø 16 m`, hub `y = 10.5 m`)          | `#fff3b0`, `#2bb3c2`, `#ffd6e3`, `#f08fb2`            | `PropType: 'pillar'` (`big: true`) + **new `PropLook: 'ferris'`** (static A-frame) + **new `SetPiece` (`cue: 'ferris'`)** (rotating wheel + blinking rim + `ride` platform)                          |
| **Strength-tester bell tower**      | `ch6b` | `1 × 1` (`2 × 2 m`)                                     | `1.5 × 1.5 × 4.6` (base pad `0.6 m`)                        | `#f08fb2`, `#fff3b0`, `#ffd43b`, `#2b2540`            | `PropType: 'beacon'` (`PROP_TOP 0.6` base, thin upright rail) + **new `PropLook: 'highstriker'`**                                                                                                    |
| **Nap Pavilion bed rows**           | `ch6b` | `1 × 2` (`2 × 4 m`) per cot                             | `1.2 × 1.9 × 0.85`                                          | `#ffd6e3`, `#fff3b0`, `#cfd8e6`, `#b9a6ee`            | **Reuse** `PropType: 'bed'` + existing `look: 'sleeper'` / `'pod'` + `DecoKind: 'sleeper'` + **new `AreaStyle: 'pavilion'`**                                                                         |
| **Tanker 13 + fog cannon**          | `ch6b` | Tanker `6 × 2` (`12 × 4 m`); Cannon `2 × 2` (`4 × 4 m`) | Tanker `2.9 × 11.4 × 3.5`; Cannon `3.5 × 3.1 × 1.4`         | `#b9a6ee`, `#cdb8f5`, `#ffd6e3`, `#2b2540`            | Tanker: `PropType: 'tank'` + **new `PropLook: 'tanker13'`** (adds `"13"` badge, 3 valve manifolds, coupler). Cannon: **reuse `PropLook: 'fogmachine'`** on `'gen'` (`2×2`) + `'leak'` on `'valve'`   |
| **Freight monorail + pier station** | `ch6b` | Train `8 × 2` (`16 × 4 m`); Pier deck `10–14 × 30+`     | Train `2.5 × 15.6 × 2.8`; Beam `y = 0.6` / canopy `y = 4.2` | `#2bb3c2`, `#ffd6e3`, `#fff3b0`, `#cfd8e6`            | Train: `PropType: 'bus'` + **new `PropLook: 'monorail'`** + `SetPiece` (`cue: 'monorail'`) or `Shell`/`Vehicle` if driven on escape; Station: `canopy`/`truss` `Deco` + concrete pier (`F.CONCRETE`) |
| **Giant Snoozle statue**            | `ch6b` | `1 × 1` (`2 × 2 m`)                                     | `1.5 × 1.5 × 3.6` (plinth `0.9 m` + figure `2.7 m`)         | `#fff4d2`, `#c9b3f2`, `#ffd6e3`, `#f08fb2`, `#ffd43b` | `PropType: 'pillar'` (`PROP_SIZE` `3×2`, `PROP_TOP 4.2`) + **new `PropLook: 'snoozle'`**                                                                                                             |

### Detailed Notes per Hero Asset

1. **Parade Float (`ch6a`, beats 4–5)**
   - **Silhouette**: Low wheeled chassis (`0.55 m` skirted in `#ffd6e3`/`#f08fb2` bunting) carrying a giant reclining Snoozle sheep papier-mâché sculpture at the rear, tiered pastel star arches, and twin roof speakers that rattle with locked-on parade music.
   - **Footprint & height**: `5 × 2` tiles (`10 × 4 m`), `PROP_TOP.bus = 2.8 m` (decorative foam arch/sheep ears can reach `3.5 m` if non-occluding or `big: true`). Keep `min: 3` and `wid: 2` per `PROP_SIZE.bus`.
   - **Mapping**: New `PropLook: 'float'` on `'bus'` (or `'float'` `DoorLook` if the road-blocking float slides/opens on step completion, plus a `SetPiece` cue so speakers pulse and lights flash during the holdout).

2. **Lifeguard Tower (`ch6a`, beat 6)**
   - **Silhouette**: Elevated timber-framed beach lookout deck on 4–6 diagonal-braced stilts (`4.2 m` floor height = storey 1, matching `STOREY`) with a plank stair/ladder ramp, teal/cream striped clapboard cabin (`#fff3b0` body, `#2bb3c2` trim, pitched roof), and a red rescue buoy hung on the railing.
   - **Mapping**: Playable deck must be real storey-1 floor (`F.WOOD`, surrounded by `'rail'` deco) so survivors and zombies traverse it cleanly; place a `PropType: 'cabin'` (`3 × 2` or `4 × 3` tiles, `PROP_TOP = 2.62 m`) with **new `PropLook: 'lifeguard'`** on/beside the deck (or as decorative watchtowers down the sand).

3. **Aquarium Glass Tunnel (`ch6a`, beat 10)**
   - **Silhouette**: Subterranean/covered corridor (`3–4` tiles = `6–8 m` wide, `4.2 m` tall) lined with glowing cyan-blue viewing tanks (`#1b6da8` backing, `#4fd4f0` glass bands, simple geometric fish & kelp fins silhouetted inside) and arched steel ribs overhead.
   - **Mapping**: **New `AreaStyle: 'aquarium'`** in `areas.ts` (dark navy-teal `wallLo: 0x16324a`, `wallHi: 0x1e4d6b`, `ceil: 'dark'`, `floor: 0xb8dce8`, `strip: 0x4fd4f0`), paired with existing `PropLook: 'glass'` on `'barrier'` (`fill: 'run'`) along flanking display bays and blue glow strips (`glows`). Add `zones` entry in `LOOK['ch6a']` (`k: 0.35`) so the blue tank glow dominates.

4. **Carousel (`ch6b`, beat 16)**
   - **Silhouette**: Circular/12-sided raised tiered deck (`Ø 11.4 m`), striped conical circus canopy (`#ffd6e3` and `#fff3b0` alternating gores, scalloped `#f08fb2` valance with warm bulb halos), brass centre column (`#ffd43b`), and 8 pastel Snoozle-sheep / seahorse mounts on brass poles.
   - **Footprint & height**: `6 × 6` tiles (`12 × 12 m`) on `PropType: 'tank'` (`PROP_SIZE.tank = { len: 8, wid: 6 }`), height `~5.6 m` (`propTop` for `6×6` square tank outdoors is `min(9, 2 + 12) = 9 m`, or `5.6 m` with `big: true` / `PropLook: 'carousel'`).
   - **Mapping**: **New `PropLook: 'carousel'`** on `'tank'` for the static plinth/canopy + **new `SetPiece` (`cue: 'carousel'`)** spinning the brass pole ring and flashing canopy bulbs while the holdout runs.

5. **Mirror House Facades (`ch6b`, beats 17–18)**
   - **Silhouette**: Exterior boardwalk-carnival facade with a giant pastel clown/Snoozle archway (`#f08fb2` lips/cheeks, `#fff3b0` marquee bulbs, `#ffd6e3` striped pilasters). Inside: tight maze of framed silver-cyan mirror panels (`#cfe8ff` face, `#e8f6ff` diagonal cel-glint stripes, `#2b2540` dark carnival frame, `#f08fb2` trim studs).
   - **Mapping**: Exterior uses `marquee` / `awning` `Deco` + **new `AreaStyle: 'mirrorhouse'`**. Interior maze partitions MUST use **`PropType: 'shelf'` (`fill: 'run'`, `PROP_TOP: 2.25 m`, opaque!)** with **new `PropLook: 'mirror'`** instead of `'barrier'` (since `'barrier'` has `PROP_OPAQUE: false` in `shared/level.ts` and would allow bullets and zombie sightlines straight through mirrors).

6. **Ferris Wheel (`ch6b`, beat 21 `ride`)**
   - **Silhouette**: Twin flared steel A-frames (`#cfd8e6` / `#2b2540`) supporting a `16 m` diameter twin-rim wheel (`hub y = 10.5 m`, apex `~18.5 m`, clearing `y = 2.5 m` at bottom) with `#2bb3c2` spoke trusses, `#fff3b0` rim arcs studded with blinking carnival bulbs, and 10–12 pastel gondola buckets (`#ffd6e3`, `#f08fb2`, `#2bb3c2`, `#fff3b0`).
   - **Footprint**: `6 × 4` tiles (`12 × 8 m`) on `'pillar'` (`big: true` since `PROP_SIZE.pillar` is `3 × 2`).
   - **Mapping**: **New `PropLook: 'ferris'`** (`pillar`, `big: true`) for the static A-frames and loading gate + **new `SetPiece` (`cue: 'ferris'`)** for the rotating wheel, pendulous gondolas, and blinking rim bulbs (`atmo.ts` `blinks`). Playable `ride` elevation (storey 2/3 platform or gondola deck) aligns with `@game-designer`'s collision spec.

7. **Strength-Tester Bell Tower (`ch6b`, beat 24)**
   - **Silhouette**: Red-and-cream wooden strike pad (`0.6 m` high, `1.5 × 1.5 m`), vertical graduated scale tower (`#f08fb2` / `#fff3b0` striped column with `#2bb3c2` gauge ticks rising `4.6 m` high), sliding brass puck frozen near `"SNOOZE"`, topped by a gleaming brass carnival bell (`#ffd43b`) and `"RING FOR PRIZE"` headboard.
   - **Footprint & height**: `1 × 1` tile (`2 × 2 m`) on `PropType: 'beacon'` (`PROP_SIZE.beacon = { len: 1, wid: 1 }`, `PROP_TOP = 0.6` on the pad so the slender `4.6 m` tower pole stays see-through like `'siren'` and `'shipbell'`).
   - **Mapping**: **New `PropLook: 'highstriker'`** on `'beacon'`.

8. **Nap Pavilion Bed Rows (`ch6b`, beat 25 `quiet`)**
   - **Silhouette**: Tightly packed showroom grid of Dreamwell single cots (`1.2 × 1.9 m`, height `0.85 m`) in pastel blankets (`#ffd6e3`, `#fff3b0`, `#cfd8e6`, `#b9a6ee`), cream price tags hung on footboards, many occupied by curled sleeping visitors (`Deco: 'sleeper'` or `PropLook: 'sleeper'`).
   - **Footprint & height**: `1 × 2` tiles (`2 × 4 m`) per cot (`PROP_SIZE.bed = { len: 2, wid: 2 }`, `PROP_TOP.bed = 0.85 m`), leaving 1-tile (`2 m`) or 2-tile aisles between rows.
   - **Mapping**: **Reuse** `PropType: 'bed'` + existing `look: 'sleeper'` / `'pod'` + `DecoKind: 'sleeper'` + **new `AreaStyle: 'pavilion'`** (`areas.ts` — soft pink/cream showroom walls `wallHi: 0xffd6e3`, `wallLo: 0xd8b8c8`, `strip: 0xf08fb2`, pastel bunting/banners). No new `PropLook` required.

9. **Tanker 13 + Fog Cannon (`ch6b`, beats 22, 28, 29, 32)**
   - **Tanker 13**:
     - **Silhouette**: Horizontal cylindrical rail tank car (`R = 1.3 m`, length `11.4 m`, top `3.5 m` matching `propTop` for `'tank'`) painted Dreamwell lavender (`#b9a6ee`) with a `#fff3b0` waist stripe, big stencilled `"13"` plate on both flanks, top dome hatch, three red/gold handwheel valves (`'valve'`) along the catwalk/side, and a heavy brass-and-steel coupler pocket at the nose.
     - **Footprint**: `6 × 2` tiles (`12 × 4 m`) on `PropType: 'tank'` (`PROP_SIZE.tank = { len: 8, wid: 6 }`).
     - **Mapping**: **New `PropLook: 'tanker13'`** on `'tank'` (extends `world.ts` horizontal tanker with the `"13"` sign plate, side valve manifolds, and coupler details; `color: 0xb9a6ee`).
   - **Main Fog Cannon**:
     - **Silhouette**: Oversized heavy-duty Dreamwell fog unit (`2 × 2` tiles = `4 × 4 m`, `PROP_TOP.gen = 1.4 m`) on a dark steel skid with twin lavender supply cylinders, pressure dials, and wide flared bell nozzles breathing continuous `atmo.ts` `fogPuffs` until shut off.
     - **Mapping**: **Reuse existing `PropLook: 'fogmachine'`** on `'gen'` (`2 × 2` footprint — `proplooks.ts` already scales `fogmachine` across multi-tile footprints and registers `FogSource` plumes!), paired with existing `PropLook: 'leak'` on `'valve'` for the main shutoff.

10. **Freight Monorail + Pier Station (`ch6b`, beats 30–32)**
    - **Pier Station**: Concrete-and-timber pier deck (`F.CONCRETE` / `F.WOOD`) extending over `F.WATER`, flanked by open water (allowing the Splash Cannon to knock sleepers off the edges into `F.WATER`), with a small pastel-teal ticket booth safe room (`#2bb3c2` & `#fff3b0`), `DecoKind: 'canopy'` station roof, `DecoKind: 'truss'` overhead gantry, and a concrete guideway beam (`y = 0.6 m`) running out along the pier edge.
    - **Freight Monorail**:
      - **Silhouette**: Stubby, cheerful Snoozeland straddle-beam freight locomotive (`8 × 2` tiles = `16 × 4 m`, `2.5 m` wide, `2.8 m` high matching `PROP_TOP.bus`), rounded cloud-shaped cab nose (`#ffd6e3` upper, `#2bb3c2` lower body, `#fff3b0` lightning/cloud stripe), big warm twin headlamps, top pantograph/collector shoe, and rear tow frame ready to couple to Tanker 13.
      - **Mapping**: `PropType: 'bus'` (`PROP_SIZE.bus = { len: 12, wid: 2, min: 3 }`) + **new `PropLook: 'monorail'`** + **new `SetPiece` (`cue: 'monorail'`)** (headlamps, charge gauge/sparks during the Big Hold On), or `Shell`/`Vehicle` if animated along the escape beam.

11. **Giant Snoozle Statue (`ch6b`, beat 16 — Main Street median)**
    - **Silhouette**: Tiered pastel-pink and slate-cream pedestal (`0.9 m` high, `1.5 × 1.5 m` base with brass `#ffd43b` dedication plaque on the front face) supporting a `2.7 m` cheerful fibreglass Snoozle mascot sheep (`3.6 m` total height, fitting under `PROP_TOP.pillar = 4.2 m` so bullets and sightlines match the figure). Cloud-puffed `#fff4d2` wool body (`~1.2 m` wide, matching `SNOOZLE.wool` in `trapgfx.ts`), `#c9b3f2` lilac smiling face (`SNOOZLE.face`) with curved happy eyes and `#f08fb2` rosy cheeks, drooping candy-pink `#f08fb2` / `#ffd6e3` nightcap with cream pompom, floppy ears, one arm raised in a friendly wave and the other hugging a `#2bb3c2` teal star pillow, and sturdy `#2b2540` hooves.
    - **Footprint & mapping**: `1 × 1` tile (`2 × 2 m`) on `PropType: 'pillar'` (`PROP_SIZE.pillar = { len: 3, wid: 2 }`, no `min` so `1 × 1` is valid without `big: true`), using **new `PropLook: 'snoozle'`** (`color` tints the nightcap/plinth trim, defaulting to `0xffd6e3`). Replaces the `'terminal'` / `'mannequin'` stand-in at `(sx, 10, 1, 1)` in `shared/chapters/ch6b.ts`.

---

## 4. Way Signs & Trail Props

### Way Sign Style Picks (`WaySignLook` in `shared/level.ts`)

| Area                                  | Primary `WaySignLook`         | Color(s)                                               | Placement notes                                                                                       |
| ------------------------------------- | ----------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `ch6a` Boardwalk & shops              | `'board'`, `'neon'`           | `#2bb3c2` teal, `#f08fb2` pink, `#fff3b0` cream        | Sandwich `'board'`s outside souvenir shops; `'neon'` arrows on arcade walls                           |
| `ch6a` Arcade & back alley            | `'neon'`, `'spray'`           | `#f08fb2` pink, `#2bb3c2` teal                         | Glowing `'neon'` inside dim arcade; `'spray'` behind the jammed float                                 |
| `ch6a` Beach & Lifeguard tower        | `'post'`, `'board'`           | `#2bb3c2` teal / bleached timber                       | Timber `'post'`s on sand paths; `'board'` at pier drawbridge steps                                    |
| `ch6a` Seafront Aquarium & underpass  | `'hang'`, `'plate'`           | `#2bb3c2` teal, `#4fd4f0` cyan, `#cfd8e6` slate        | Ceiling `'hang'` blades in gift shop/tunnel; `'plate'` bolted to pump/underpass walls                 |
| `ch6b` Ticket hall & Main Street      | `'hang'`, `'board'`           | `#ffd6e3` pink, `#2bb3c2` teal, `#2b2540` ink          | `'hang'` in ticket hall; Snoozeland pastel `'board'`s along Main Street                               |
| `ch6b` Mirror / Haunted / Backstage   | `'neon'`, `'spray'`           | `#f08fb2` rose, `#fff3b0` yellow                       | High-contrast `'neon'` to read past mirror confusion; `'spray'` in staff corridor                     |
| `ch6b` Ferris, Flume & Nap Pavilion   | `'post'`, `'hang'`, `'plate'` | `#2bb3c2` teal, `#ffd6e3` pink, `#ffd43b` gold         | `'post'` fingerposts in park plazas; quiet `'hang'` signs in Nap Pavilion                             |
| `ch6b` Freight Siding & Monorail Pier | `'plate'`, `'road'`           | `#cfd8e6` slate, `#ffd43b` rail yellow, `#2bb3c2` teal | Industrial `'plate'` on siding fences/Tanker 13 area; `'road'` gantry/post signs along the foggy pier |

### Sleepwalker & Pell Trail Props (`DecoKind: 'trail'`)

- **General sleepwalker trails (`drawTrail` in `client/src/waysigns.ts`)**:
  - Extend or tint existing `SLIPPERS` (`#ffd6e3`, `#fff3b0`, `#8fd3ff`) and `GOWNS` (`#cfd8e6`, `#f08fb2`, `#9cd8e4`) for damp coastal/park trails:
    - **Beach & boardwalk (`ch6a`)**: damp slippers half-buried in sand, dropped seaside beach robes/towels, spilled Snoozeland souvenir tokens (`#ffd43b` small discs) and torn pastel ticket stubs (`#ffd6e3` / `#fff3b0` small slips).
    - **Snoozeland & Nap Pavilion (`ch6b`)**: rows of neatly kicked-off slippers beside pavilion cots, trailing dressing gowns over turnstiles and flume edges.
- **Pell's story trail (`drawStoryTrail` in `client/src/proplooks.ts`)**:
  - Continue Pell's `ch5b` plum-and-gold motif (`PLUM = 0x5a2a5e`, `GOLD = 0xffd43b`):
    - Reuse `prints` (one bare foot, one silk slipper) across `ch6a` beach sand and `ch6b` damp pier planks.
    - Reuse `slipper` (single plum-and-gold silk slipper) and `bottle` (lavender Pillow Mist bottle) near the Aquarium / Ticket Hall.
    - Recommend **2 optional `drawStoryTrail` `text` keys** for `ch6`:
      - `'ticket'`: a crumpled gold-trimmed VIP Snoozeland pass / monorail stub (`#fff3b0` + `#ffd43b` foil stripe) dropped by the VIP Suite / Freight Siding.
      - `'token'`: scattered brass Snoozeland arcade/park tokens (`#ffd43b` discs, one on edge) leading from the boardwalk stalls to the turnstiles.

---

## 5. New Enemy Silhouettes & Visual Tells

All built from `client/src/chibi.ts` / `client/src/bossmodels.ts` primitives with `INK = 0x1a1226` outlines.

### Counting Sheep (Signature Boss — `ch6b` Parade Plaza)

- **Role & scale**: 9 mascot-costumed sheep (5 in solo) circling a ring fence (`scale ~1.15–1.25` so each reads clearly larger than a walker without merging into a blob).
- **Silhouette**:
  - **Snoozle mascot suit**: Plump cloud-like wool torso (`6–8` overlapping `#fff8f4` / `#fff3b0` spheres so the silhouette is unmistakably scalloped/fluffy), lilac Snoozle face peeking out of a round hood opening (`#8a7fb0` snout, droopy mascot half-lids, big floppy horizontal ears), dark hoof-mitts on hands and feet, stubby pompom tail, and a visible back zipper seam (`#2b2540`) showing it's a park worker inside a costume.
  - **Fence-jump read**: Distinct bouncy leap pose (`legB` tucked, arms forward) as each sheep hops the low plaza fence in sequence.
- **Glowing back number (`1`–`9`) & Lit vs. Dim states**:
  - **Placement**: Large circular felt/neon patch sewn squarely across the upper back (`0.38 m` wide) PLUS a matching smaller collar-tag badge on the chest so the number is readable both when chasing and when charged head-on.
  - **Lit state (active target — `1.0×` damage)**: Bright unlit emissive `#ffd43b` (warm gold) or `#f08fb2` (hot rose) numeral on a glowing `#fff3b0` backing disc, surrounded by a pulsing additive halo (`bosses.ts` `halo`) and a bright gold/white rim ring so the squad can call out `"Shoot #3!"` across the foggy plaza.
  - **Dim state (shielded — `0.1×` damage)**: Muted slate-grey patch (`#54506e`) with dim `#8f93a8` numeral, zero glow/halo — immediately reads as "turned off / don't waste ammo".
  - **Enraged state (`<= 3` sheep left)**: Red-tinted snout steam puffs and hunched head-down ramming charge pose (`lean` forward, hoof-scraping).

### Tooth Fairy (Module Special — `ch6a`+)

- **Role & scale**: Fast item-stealing thief (`hp 110`, `speed 6.4 m/s`, `scale ~0.82` — compact, twitchy silhouette distinct from Leaper/Piggyback).
- **Silhouette**:
  - **Costume**: Frilly layered pastel-rose **tutu** (`#f08fb2` & `#ffd6e3` flared pleated ring/cones around the waist) over pale butter-yellow/sky striped pyjamas (`#fff3b0` / `#8fd8ff`), crooked cardboard-and-tinsel wings (`#fff8f4` framed in `#ffd43b` wire) askew on the shoulders, and a lopsided tooth/star headband.
  - **Glowing coin pouch (primary tell)**: Oversized plump drawstring pouch (`#ffd43b` gold-trimmed cream sack with a big `#2bb3c2` tooth emblem) slung prominently across the hip/back. When carrying loot or fleeing (`12 s` sprint), the pouch emits an unlit gold glow (`#ffd43b`), additive halo, and trailing coin-sparkle glints (`fx.ts`) while her arms wave triumphantly.
  - **Staggered tell**: When shoved before stealing (`2 s` knockdown), tumbles flat with wings splayed and stars circling (`bosses.ts` stars).

### Floatie (Uncommon Common — `ch6a`+)

- **Role & scale**: Beach/water walker (`scale ~1.02`, same footprint class as Hardhat/Tinpot, `common: true`).
- **Silhouette**:
  - **Inflatable swim ring**: Fat torus (`hoop`/segmented ring, `r ~0.34 m`, tube thickness `0.14 m`) clamped snugly around the waist/mid-torso in bold alternating beach stripes (`#ff5a5a` coral-red & `#fff3b0` sun-yellow, or `#2bb3c2` teal & `#ffd6e3` pink) with a protruding white plastic inflation valve plug on the front-left and a duck/shark nose bump optional.
  - **Beach details**: Sunburnt pink-tan skin (`#ffad99`), wet slicked hair or swim goggles pushed onto the forehead (`#2bb3c2` frames, `#9fe8ff` lenses), white zinc-sunscreen smudge on the nose (`#fff8f4`).
- **Gameplay & audio-visual tells**:
  - **Shove rebound**: Pushed survivor gets bumped back; rubber-ring squash/bounce (`bw`/`bh` wobble) on shove impact.
  - **Loud death pop**: On kill, the swim ring bursts into flying coral/yellow rubber shreds + a sharp comic starburst & expanding white shock ring (`fx.ts`) — warning players in `quiet` stealth sections not to pop Floaties carelessly.

### Brutes (Chapter 6 Themed Variants)

Base Brute rig (`chibi.ts` `ZT.BRUTE`: wide `1.45×` chest, `scale ~1.65`, scarred knuckles, shackles) with area-specific silhouette props (`chibi.ts` `ZombieKind` variants or chapter-themed `Brute` dressing):

- **Lifeguard Brute (`ch6a` beach)**:
  - **Look**: Sun-visor cap (`#fff3b0` with `#2bb3c2` band), brass whistle on a cord around the neck, torn red-and-cream striped lifeguard tank vest (`#ff5a5a` / `#fff3b0`), white zinc streak across nose & cheeks.
  - **Weapon/prop**: Grips or slings a bright **coral-red torpedo rescue buoy** (`#ff5a5a`, `~0.9 m` tapered cylinder with white cross-band and black tow strap across one shoulder), swinging it as his club.
- **Strongman Brute (`ch6b` strength-tester)**:
  - **Look**: Oversized curled handlebar moustache (`#2b2540`), diagonal-striped vintage circus singlet (`#f08fb2` & `#fff3b0` or `#e8413c` & `#fff3b0`) stretched over his gut, studded leather wrist bracers (`#5a4a3a` + `#ffd43b`).
  - **Weapon/prop**: Grips a **giant wooden carnival mallet** (`~1.25 m` ash handle with a heavy banded oak barrel head `#8a5a3c` + `#ffd43b` brass hoops) dragging beside his right arm.

---

## 6. New Weapon / Mount / Throwable Looks

Every weapon, throwable, and mount must maintain **1st-person (`client/src/viewmodel.ts`) + teammate/world parity (`worldGun` in `viewmodel.ts`, `remotes.ts`, `mounts.ts`)** per `mirror-to-teammates`.

### Bubble Blaster (Tier-2 Primary, `ch6a`+)

- **Theme**: Chunky seaside toy-grade soap cannon (`#2bb3c2` teal body, `#f08fb2` bubblegum-pink grip/cheek trim, `#fff3b0` accent stripes, `#ffd43b` brass pressure valves).
- **First-person (`viewmodel.ts` `gunParts`)**:
  - Wide teal receiver with pink side panels and a **clear pale-cyan soap reservoir bottle** (`#9fe8ff` core inside a framed `#cfd8e6` / `#2bb3c2` cage) mounted angled on the left/top so it reads clearly in the corner of the screen.
  - Brass pressure dial on the left side (`-X`) and a flared **triple-ring bubble-wand muzzle** (`#ffd6e3` outer ring, `#ffd43b` collar, `#9fe8ff` film disc inside the bore).
  - Fires with a snappy piston-kick and a ring of tiny iridescent bubbles around the muzzle instead of gunpowder fire.
- **Teammate & pickup view (`worldGun` + `remotes.ts`)**:
  - Uses the exact shared `worldGunMesh` in `toonInkMat`; the teal/pink body and bright `#9fe8ff` soap bottle make it unmistakable on teammates' shoulders and safe-room tables.
- **Bubble Orb (`fx.ts` / `bosses.ts`)**:
  - Glossy spherical shell (`radius ~0.75 m` for commons, `~0.95 m` for specials) in translucent/cel-styled `#bfe9ff` with a subtle `#ffd6e3` / `#fff3b0` soap-film highlight patch and thin `#2bb3c2` / `INK` rim (echoing the Snorer's `bubbleMat` + `bubbleInk` aesthetic so it reads crisply in both bright sun and grey sea fog).
  - Lifts the trapped zombie `0.6–0.9 m` off the ground with a gentle sinusoidal bob (`1.5 s` specials / `3.0 s` commons), then pops into a ring of soap droplets + white comic star.

### Wind-Up Duck (Throwable, `ch6a`+)

- **Theme**: Oversized canary-yellow rubber bath duck (`#ffd43b`) fitted with a heavy brass clockwork key (`#ffe066` / `#c3bdd8`).
- **Held view (`viewmodel.ts` & `remotes.ts`)**:
  - Plump rounded yellow body + head (`ball` primitives), bright orange-coral flat bill & webbed feet (`#ff7a1a`), glossy dark dot eyes with white specular pips, and a prominent **brass T-shaped wind-up key** sticking out of its back.
  - Uses the standard `thrown` upright-in-fist pose in `viewmodel.ts` (cocking back over the shoulder while aiming) and appears in teammates' right hands via `worldGun` + `remotes.ts`.
- **Waddling world entity (`fx.ts`)**:
  - `~0.36 m` tall inked mesh moving along the floor at `2 m/s` for `8 s`, rocking side-to-side (`roll ±14°`) in a brisk waddle while the dorsal wind-up key spins continuously.
  - Emits expanding pale-yellow/pink sound pulse rings (`fx.ts` ring + small `"♪"`/star pips) to telegraph its lure radius; in the final `1.2 s`, the key spins faster and the duck flashes orange-red before detonating in a comic starburst + flying yellow feathers (`120` dmg blast).

### Splash Cannon (Mounted Support Gun, `ch6b` Pier Finale)

- **Theme**: Coastal fire-brigade / water-park hydro-turret bolted onto the standard horseshoe sandbag nest (`mounts.ts`: `PIVOT_Y = 1.0 m`, `GUN_SCALE = 1.8`).
- **Mount & first-person geometry (`viewmodel.ts` + `mounts.ts`)**:
  - Bright fire-engine red (`#e8413c`) pressure manifold housing with `#2bb3c2` boardwalk-teal side shields and a coiled cream/white canvas feed hose (`#fff3b0`) dropping to the base post.
  - Heavy tapered steel-and-brass firehose nozzle (`#c3bdd8` barrel, `#ffd43b` brass collar & flared spray tip, `#9fe8ff` bore glint), top brass pressure gauge, twin red-and-gold handwheel valves on the flanks, and rear spade grips (`#2b2540`) with a red squeeze bar.
  - Sits square in the middle of the screen in `viewmodel.ts` (`mounted` pose), vibrating slightly under continuous hydraulic recoil and dipping downward when cooling/recharging pressure.
- **Water Jet (`fx.ts`)**:
  - Continuous high-pressure foaming cone (`~12–16 m` reach matching the cannon's push cone): layered bright `#2bb3c2` inner stream, `#9fe8ff` frothy outer droplets, and white `#ffffff` splash bursts / puddle rings wherever the jet hits zombies, surfaces, fire patches, or Drooler goo (visually washing away flames and green acid).

---

## 7. Implementation Checklist & New Assets Summary

| System                                                             | Existing assets reused                                                                                     | New additions recommended                                                                                                                                                                                                                    |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Atmosphere (`client/src/atmo.ts`)**                              | `DAY_LOOK`, `HUSH_BANK`, `fogPuffs`, `blinks`                                                              | `LOOK['ch6a']` (`sunEl: 60`, Aquarium `zones`/`shade`), `LOOK['ch6b']` (`sunEl: 30`, higher `warm`/`torch` for mist), `BANK_AT['ch6a'\|'ch6b']`                                                                                              |
| **Area styles (`client/src/areas.ts`)**                            | `Facade`, `canopy`, `truss`, `marquee`, `awning`, `atrium`                                                 | `AreaStyle`: `'aquarium'`, `'mirrorhouse'`, `'pavilion'`                                                                                                                                                                                     |
| **Prop looks (`shared/level.ts`, `client/src/proplooks.ts`)**      | `'fogmachine'` (`gen`), `'leak'` (`valve`), `'glass'` (`barrier`), `'bed'` / `'sleeper'` / `'pod'` (`bed`) | `PropLook`: `'float'` (`bus`), `'lifeguard'` (`cabin`), `'carousel'` (`tank`), `'mirror'` (`shelf` — opaque!), `'ferris'` (`pillar`, `big`), `'highstriker'` (`beacon`), `'tanker13'` (`tank`), `'monorail'` (`bus`), `'snoozle'` (`pillar`) |
| **Set pieces (`client/src/setpieces.ts`)**                         | `tram` / `lift` pattern                                                                                    | `StepCue`s: `'float'` (music pulse), `'carousel'` (spinning deck + lights), `'ferris'` (rotating wheel + blinking rim), `'monorail'` (charge lights/sparks)                                                                                  |
| **Story trails (`client/src/proplooks.ts`)**                       | `drawTrail`, `drawStoryTrail` (`prints`, `slipper`, `bottle`)                                              | Optional `drawStoryTrail` keys: `'ticket'`, `'token'`                                                                                                                                                                                        |
| **Enemies (`client/src/chibi.ts`, `bossmodels.ts`, `bosses.ts`)**  | `ZT.BRUTE` rig, `makeOutline` bubble shader                                                                | `Counting Sheep` boss model + glowing/dim number `1`–`9` (`aux`), `Tooth Fairy` special + glowing coin pouch, `Floatie` swim-ring common + pop FX, Lifeguard & Strongman `Brute` visual variants                                             |
| **Weapons & FX (`client/src/viewmodel.ts`, `mounts.ts`, `fx.ts`)** | `worldGun`, `thrown` rig, `mounted` sandbag nest, `rattle` lure ring                                       | `gunParts` + `fx` for `'bubble'` (Bubble Blaster + bubble orb), `'duck'` (Wind-Up Duck + waddle entity), `'splash'` (Splash Cannon + water jet cone)                                                                                         |
