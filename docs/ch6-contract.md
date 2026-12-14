# Chapter 6 ("Daydream"): reference

How chapter 6's mechanics, wire additions and look work, and where each lives. Story, step briefs and radio lines are in
[campaign2.md](campaign2.md) (Chapter 6). Floorplans: [ch6a-floorplan.html](ch6a-floorplan.html),
[ch6b-floorplan.html](ch6b-floorplan.html) (design boards; the chapter files are the source of truth).
`docs/boss-contract.md` (`BossDef`, `BossHost`, `'bfx'`, weak spots) and `docs/ch5-contract.md` (two-part chapters,
quests, module-driven specials) still hold; this file only adds to them.

## 1. Maps and campaign placement

- Campaign 2, chapter 6, two parts, both daylight (`theme.time: 'day'`). `META` (`shared/chapters/ch6a.ts`, `ch6b.ts`):
  - Index **6** `ch6a`: `{ title: 'Daydream', subtitle: 'The Boardwalk', no: 6, part: 1, campaign: 2 }`. 504 x 184
    tiles, 3 storeys, 19 steps (6.1 to 6.15 plus safe-room exits; checkpoints: Pierhead Bathhouse, Aquarium Gift Shop,
    pump control room). The Parade Float is a `'barricade'` door with `Door.look: 'float'`; the Aquarium is a dim
    `'aquarium'` area. Ends in the Snoozeland Ticket Hall.
  - Index **7** `ch6b`: `{ title: 'Daydream', subtitle: 'Snoozeland', no: 6, part: 2, campaign: 2 }`. 504 x 184 tiles,
    3 storeys, 23 steps: Haunted House `split`, Dream Wheel `ride`, Nap Pavilion `quiet`, Parade Plaza Counting Sheep
    (`boss: 'sheep'`, `bossOpens` the Freight Siding `'fence'` gate), Tanker 13 valves `collect` and coupling pin
    `carry`, and the Freight Monorail pier Big Hold On (150 s, `b.mount('splash', ...)` facing `F.WATER`).
    Checkpoints: staff breakroom, VIP suite, monorail ticket booth.
- Transitions (`shared/chapters/index.ts nextChapter`, `server/room.ts`): ch6a -> ch6b keeps gear (same `no`, higher
  `part`); ch6b is campaign 2's last map, so it loops back to ch5a (index 4) and starts fresh.
- Re-bake after map edits: `npm run bake:cull 6` / `7`, then `npm run check:cull`.

## 2. Indices, constants and wire protocol

Appended rows (no earlier index moved), `shared/constants.ts`:

- `WEAPONS` 16 `'bubble'` (Bubble Blaster, primary, tier 2), 17 `'duck'` (Wind-Up Duck, `slot: 'throw'`,
  `thrown: 'duck'`), 18 `'splash'` (Splash Cannon, `slot: 'mount'`; `MountKind` includes `'splash'`).
- `ZT.SHEEP = 21` (`'sheep'`, signature boss), `ZT.TOOTH_FAIRY = 22` (`'toothfairy'`, module special),
  `ZT.FLOATIE = 23` (`'floatie'`, `common`). Stats are their `ZTYPES` rows.
- `INTRO.from[21..23] = 6` (chapter index 6 on), `INTRO.at[22] = 6.05`, `INTRO.at[23] = 6.2`. The Floatie's uncommon
  share is `DIRECTOR.uncommon[ZT.FLOATIE] = 0.08` (`server/tuning.ts`); the Tooth Fairy is rolled by `pickSpecial` (not
  during holdouts).
- `ZSTATE.BUBBLE = 11`: `zedHitSpheres` lifts a bubbled zombie's spheres by `BUBBLE.lift` for client hitscan and server.
- `PSTATUS.RIDE = 64`: seated in a `ride` gondola (immune to ground grabs; `BossHost.riding(p)`).
- Tuning blocks: `BUBBLE`, `DUCK`, `SPLASH` (`shared/constants.ts`), `SHEEP` (`shared/bosses.ts`), `FAIRY`
  (`shared/specials.ts`), `QUIET`, `RIDE` (`shared/quests.ts`).

`shared/protocol.ts`:

| Event    | Fields              | Meaning                                                                                      |
| -------- | ------------------- | -------------------------------------------------------------------------------------------- |
| `drop`   | `id, kind, x, y, z` | a dynamic pickup (`id >= 10000`; Tooth Fairy loot); cleared on reset, caught up on late join |
| `pop`    | `x, z, y`           | a Floatie popped                                                                             |
| `splash` | `x, z, y`           | a zombie washed off into `F.WATER` by the Splash Cannon (drowned)                            |
| `wash`   | `kind, id`          | the Splash Cannon cleared a hazard: `kind` 0 = goo puddle, 1 = fire patch                    |

Snapshot: `SnapMsg.dk` (absent when no duck is out) is flat `[id, x, z, y, yaw, ...]` per waddling Wind-Up Duck.
`SnapMsg.qx` carries `quiet: [noise01, tripped]` and `ride: [RIDE_ST state, progress01]`.

## 3. Counting Sheep (`server/bosses/sheep.ts`, `BossId 'sheep'`)

- The step's spawn is the flock root; it spawns the rest through `h.spawn` (each child `spawn` with `parent` joins the
  root's flock). Flock size `SHEEP.count` (9), or `SHEEP.soloCount` (5) when `h.players.size <= 1`. Each sheep has its
  own `ZTYPES` health via `bossHp`.
- `aux`: act `BACT.sheep` (`PATROL 0, WINDUP 1, POUNCE 2, CHARGE 3, RECOVER 4`); flags low 4 bits = the sheep's number
  (`sheepNum(aux)`), `BFLAG.SHEEP_LIT` (16) = the lit one (`sheepLit(aux)`). No weak-spot `PARTS`.
- `BFX`: `SHEEP_COUNT 60` (`a` lit number, `b` sheep left), `SHEEP_WINDUP 61` (`a` windup s, `b` 1 charge / 0 pounce),
  `SHEEP_HIT 62` (`a` shooter, `b` 1 lit / 0 dim), `SHEEP_HOP 63` (hurdle hop).
- Lit number: starts at 1, moves up to the next living sheep when the lit one dies or after `litTime` (8 s;
  `enragedLitTime` 6 s once `enragedLeft` (3) or fewer remain). `damage` returns `dmg x litMul` (1.0) for the lit
  sheep, `x unlitMul` (0.1) for the rest, whatever the hit kind.
- Movement: patrols `Step.bossSpots` (a synthesized `SHEEP.ringR` ring round its spot when `arena()` is null: dev or
  Testing Room spawn), hopping over `hopDist` hurdles, pouncing (`ZSTATE.LEAP`, `pounceDmg` + `knockdown`). At
  `enragedLeft` or fewer it chases at `enragedSpeed` and charges (`ZSTATE.CHARGE`, `chargeDmg` + `knockdown`).
- `bossOpens` may name a `'boss'`, `'fence'` or `'shutter'` door (`shared/validate.ts`); `Room.bossDown` opens it when
  no sheep is left.

## 4. Tooth Fairy and Floatie

**Tooth Fairy** (`server/specials/fairy.ts`, `FAIRY`): `TFACT` `STALK 0, TRIPPED 1, FLEE 2`, packed with
`packTfAux(act, stolen)`. Within `FAIRY.stealDist` on the same storey she steals one throwable (duck, rattle, firebomb
in that order) or else one small med (espresso, cocoa, vitamins, plaster; never the medkit, guns, melee, armour or
carry items) and flees (`h.flee`) for `fleeTime`; empty-handed, a harmless jostle and `emptyFleeTime`. A shove while
stalking (`shovedSpecial`) deals `tripDmg`, stuns `tripStun` s, knocks her back and drops the loot (`h.dropLoot`).
Surviving the flee removes her (`TF_ESCAPE`, loot lost); killing her drops the stolen item plus a bonus small med.
`BFX`: `TF_STEAL 70`, `TF_TRIP 71`, `TF_ESCAPE 72`.

**Floatie** (`ZT.FLOATIE`, `server/combat.ts`, `server/room.ts`): a common. A shove on it bounces the shover back
(`'kb'`, unless pinned, mounted or riding). Its death alerts sleepers within 20 m, sends `'pop'` and adds
`QUIET.spikes.floatie` noise.

## 5. Bubble Blaster, Wind-Up Duck, Splash Cannon

- **Bubble Blaster** (`Room.bubbleZombie`): a hit puts a non-boss zombie in `ZSTATE.BUBBLE` for `BUBBLE.commonSecs`
  (commons) or `specialSecs` (specials; `grace` s before it can be re-bubbled), freeing anyone it held. Bosses (and a
  zombie the shot killed) get a 2 s slow instead.
- **Wind-Up Duck** (`Room.addDuck`): waddles at `DUCK.speed` for `DUCK.time` s, luring commons within `DUCK.tiles`
  path tiles and waking sleepers within `DUCK.wake` m, then blasts (`DUCK.alert` m alert, `QUIET.spikes.duckBlast`).
  Sent in `SnapMsg.dk`.
- **Splash Cannon** (`Room.splashCone`): a cone (`SPLASH.coneHalf`, the weapon's range, in sight) staggers and slides
  non-bosses (`SPLASH.push`, marks `z.wetPush`), slows bosses (`SPLASH.bossSlow`), washes puddles and fires (`'wash'`)
  and goo off teammates. A wet-pushed non-boss sliding onto clear `F.WATER` drowns (`'splash'`, `z.drowned`, no Puffer
  blast, kill credited to the gunner).

## 6. Quests: `quiet` and `ride` (`server/quests.ts`)

- **`quiet`** (`QUIET`, `QUIET_ST CALM 0 / TRIPPED 1`): completes when a standing survivor reaches `Step.area`. While
  calm the director holds back ambient spawns, roaming specials and hordes (`Quests.quietCalm`). A shared 0..100 noise
  meter: moving faster than `QUIET.moveSpeed` upright adds `moveRate`/s, a torch on adds `torchRate`/s (both scaled by
  `1 / sqrt(standing)`; crouching is silent); gunfire and blasts add `QUIET.spikes[weapon]` (`server/combat.ts`), and
  the room and traps add `floatie`, `puffer`, `alarmRing`, `alarmOut`, `trap` and `wakeSpike` spikes. It decays at
  `decayRate` after `decayDelay` s of quiet. At 100 it trips: sleepers within `wakeRadius` m wake and `quietWave()`
  runs every `waveEvery` s until the area is reached.
- **`ride`** (`RIDE`, `RIDE_ST IDLE 0 / RUNNING 1 / DONE 2`, `Step.ride: RideDef`): using `Step.target` starts the
  wheel for `RIDE.duration` s (and the step's holdout, if any), seating survivors within `boardRadius` (`PSTATUS.RIDE`).
  `ridePose(r, progress, out)` is the shared orbit: the server places riders on it; the client draws the wheel from
  `qx`. At the end riders are set down on the deck and the step completes.

## 7. Map data and Testing Room

- `shared/level.ts`: `AreaStyleName` `'aquarium'`, `'mirrorhouse'`, `'pavilion'`; `PropLook` `'float'`, `'lifeguard'`,
  `'carousel'`, `'mirror'`, `'ferris'`, `'highstriker'`, `'tanker13'`, `'monorail'`, `'snoozle'`; `DoorLook 'float'`;
  `StepCue 'float' | 'carousel' | 'ferris' | 'monorail'` (`client/src/setpieces.ts`). Mirror House partitions are
  `'shelf'` props with `look: 'mirror'` (opaque; a `'barrier'` would let shots and sight through).
- Testing Room (`shared/testroom.ts`, `docs/testing-room.md`): bays `daydream` (`TEST_QUESTS.quiet = 4`,
  `TEST_QUESTS.ride = 5`) and `pier` (`TEST_MOUNTS.splash = 3` facing `F.WATER`). `quest quiet|ride|off`,
  `spawn sheep|toothfairy|floatie`, `give bubble|duck`, `trigger boss sheep`.

## 8. Checks

- `npm run check:ch6` (also in `npm test`): a god-mode tester plays every step of ch6a and ch6b, restarts from
  checkpoints, checks kit carry-over, plus unit checks for the Bubble Blaster, Duck, Splash Cannon drown, Floatie and
  Tooth Fairy.
- Scenarios (`npm run test:scenarios`): `scripts/scenarios/ch6-sheep.ts`, `ch6-specials.ts`, `ch6-quests.ts`.
- Maps: `check:maps`, `check:traps`, `check:bursts`, `check:gates`, `check:horde`, `check:sight`, `check:wayfind`,
  `check:cull`.
- Dev: `?debug&ch=6` / `?debug&ch=7`, `?testroom` (`bay daydream`, `bay pier`).

## 9. Look

The chapter's look as built. Palettes and atmosphere numbers live in the code (`LOOK`/`BANK_AT` in
`client/src/atmo.ts`, `theme` in each chapter file); this section records intent and what is not built.

**Atmosphere** (implemented). One afternoon's weather turning: ch6a is hard 1:30 p.m. coastal sun (high `sunEl`,
faint torch, long fog distance, the lavender Hush bank offshore via `BANK_AT`), with the Aquarium glass hall dimmed and
cyan-lit (`aquariumZones`). ch6b is sea fog rolling ashore: lower sun, tight grey-lavender fog, stronger torch and warm
lamps so carnival bulbs and neon punch through, dim zones over the Mirror House, Haunted House and Nap Pavilion
(`snoozelandZones`, `hauntedShade`).

**Palette** (implemented in the chapter themes and builders). Core swatches: pastel pink `#ffd6e3`, sun cream
`#fff3b0`, coast teal `#2bb3c2`, carnival rose `#f08fb2`, sea fog `#cfd8e6`; gold accent `#ffd43b`, alarm red
`#ff5a5a`, Hush lavender `#b9a6ee`.

**Hero props and set pieces** (all implemented as `PropLook`s in `client/src/proplooks.ts`, placed in the chapter
files):

| Asset                    | Part | Built as                                                                      |
| ------------------------ | ---- | ----------------------------------------------------------------------------- |
| Parade float             | ch6a | `'bus'` + `look: 'float'`, `DoorLook 'float'`, `cue: 'float'`                 |
| Lifeguard tower          | ch6a | storey-1 deck + `'cabin'` + `look: 'lifeguard'`                               |
| Aquarium glass tunnel    | ch6a | `AreaStyle 'aquarium'` + `'glass'` barriers + `'tankreef'` tanks              |
| Carousel                 | ch6b | `'tank'` + `look: 'carousel'`, `cue: 'carousel'`                              |
| Mirror House             | ch6b | `AreaStyle 'mirrorhouse'` + `'shelf'` + `look: 'mirror'`                      |
| Dream Wheel (Ferris)     | ch6b | `'pillar'` (`big`) + `look: 'ferris'`, `cue: 'ferris'`                        |
| Strength tester          | ch6b | `'beacon'` + `look: 'highstriker'`                                            |
| Nap Pavilion cots        | ch6b | `AreaStyle 'pavilion'` + `'bed'` props with sleeper looks                     |
| Tanker 13 and fog cannon | ch6b | `'tank'` + `look: 'tanker13'`; `'gen'` + `'fogmachine'`, `'valve'` + `'leak'` |
| Freight monorail         | ch6b | `'bus'` + `look: 'monorail'`, `cue: 'monorail'`                               |
| Giant Snoozle statues    | ch6b | `'pillar'` + `look: 'snoozle'`                                                |

**Story trail** (implemented): Pell's plum-and-gold trail continues; `drawStoryTrail` gained `'ticket'` (VIP pass /
monorail stub) and `'token'` (brass park tokens).

**Enemies**:

- Counting Sheep (implemented, `client/src/bosses.ts`, `chibi.ts`): fluffy mascot suits, a numbered badge per sheep;
  the lit number glows (gold), the rest are dim slate, so "shoot #3" reads across the fog. Hop arc on `SHEEP_HOP`.
- Tooth Fairy (implemented, `chibi.ts`): rose tutu over striped pyjamas, crooked cardboard wings, oversized gold coin
  pouch.
- Floatie (implemented, `chibi.ts`): beach tank top and a striped swim ring round the torso; pop burst on `'pop'`.
- **Not built:** chapter-themed Brute variants (a Lifeguard Brute with a rescue buoy in ch6a, a Strongman Brute with
  a carnival mallet in ch6b). Both maps use the ordinary Brute (`brute: true` on 6.8 and 6.25).

**Weapons** (implemented, first person in `client/src/viewmodel.ts`, effects in `fx.ts` / `client/src/ch6view.ts`;
teammates see them per `mirror-to-teammates`): Bubble Blaster (teal and pink soap cannon with a side tank and wand
muzzle; soap orb round a bubbled zombie), Wind-Up Duck (yellow rubber duck with a brass key; waddling entity with lure
rings and a flash before it blasts), Splash Cannon (red manifold, teal shields, brass nozzle on the sandbag mount;
foaming water jet).
