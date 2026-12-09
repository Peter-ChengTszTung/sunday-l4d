# Chapter 6 ("Daydream") — Contract & Phase 2 Split

Everything the Stage 4 ("Phase 2") agents build against, frozen by Stage 3. Design & story intent live in [campaign2.md](campaign2.md) (Chapter 6) and [ch6-look-spec.md](ch6-look-spec.md); mechanical rules, indices, wire format, and file ownership live here.

---

## 1. Chapters & Campaign Placement

- **Campaign 2, Chapter 6 ("Daydream")**, split into two parts (`campaign: 2`, daylight `theme.time: 'day'`):
  - Index **`6`** (`id: 'ch6a'`, `no: 6`, `part: 1`, `parts: 2`, subtitle `'The Boardwalk'`) — 1:30 p.m. high sun (`sunEl: 60`), clear coastal visibility, Aquarium dark zone, Parade Float barricade (`Door.look: 'float'`), Pierhead Bathhouse & Aquarium Gift Shop checkpoints, Snoozeland Ticket Hall end safe room.
  - Index **`7`** (`id: 'ch6b'`, `no: 6`, `part: 2`, `parts: 2`, subtitle `'Snoozeland'`) — 2:15 p.m. rolling sea fog (`sunEl: 30`), Haunted House `split`, Dream Wheel `ride`, Nap Pavilion `quiet`, Parade Plaza `sheep` (`bossOpens`), Tanker 13 `carry`, Freight Monorail Pier Big Hold On (`mounts` Splash Cannon + `F.WATER` drown lanes).
- **Transitions (`shared/chapters/index.ts`)**: `ch6a (6) -> ch6b (7)` carries weapons, ammo, meds, throwables, armor, and health (`keepGear`); `ch6b (7) -> ch5a (4)` starts fresh.
- **Map contract & budgets**: `docs/campaign2.md` Chapter 6 section (`ch6a`: 15 steps + safe exits; `ch6b`: 19 steps + safe exits). Both maps must pass `npm run check:maps`, `npm run check:traps`, `npm run check:bursts`, `npm run check:gates`, `npm run check:horde`, `npm run check:sight`, `npm run check:wayfind`, `npm run check:cull` (after `npm run bake:cull 6` / `7`), and `npm run check:ch6`.

---

## 2. Frozen Indices, Constants & Wire Protocol

Existing IDs are untouched; Chapter 6 rows are appended in `shared/constants.ts`:

- **`WEAPONS` (`shared/constants.ts`)**:
  - `16`: `id: 'bubble'` (`slot: 'primary'`, `tier: 2`, Bubble Blaster — suspends commons in `ZSTATE.BUBBLE`, pops/chills specials)
  - `17`: `id: 'duck'` (`slot: 'throw'`, `tier: 2`, `thrown: 'duck'`, Wind-Up Duck — waddling lure decoy that wakes, draws commons, and blasts)
  - `18`: `id: 'splash'` (`MountKind = ... | 'splash'`, `slot: 'mount'`, Splash Cannon — water-jet cone mount)
- **`ZTYPES` & `ZT` (`shared/constants.ts`)**:
  - `21`: `ZT.SHEEP` (`id: 'sheep'`, `boss: true`, `hp: 1050`, `speed: 5.0`, `dmg: 15`, `range: 1.5`, `cd: 1.0`, `scale: 1.15`, `radius: 0.48`, `fat: 1.1`)
  - `22`: `ZT.TOOTH_FAIRY` (`id: 'toothfairy'`, `hp: 110`, `speed: 6.4`, `dmg: 0`, `range: 1.45`, `scale: 0.85`, `radius: 0.35`, `SLOTTED` cap `1`)
  - `23`: `ZT.FLOATIE` (`id: 'floatie'`, `common: true`, uncommon share `0.08`)
  - **`INTRO`**: `INTRO.from[21..23] = 6`; `INTRO.at[22] = 6.05` (Tooth Fairy), `INTRO.at[23] = 6.2` (Floatie).
- **States & Status Bits (`shared/constants.ts`)**:
  - `ZSTATE.BUBBLE = 11`: bubbled zombie lifted by `BUBBLE.lift` (`+0.9` m) in `zedHitSpheres(type, st)` for both hitscan and rendering.
  - `PSTATUS.RIDE = 64`: survivor seated in a `ride` gondola (`Quests.riding(p)`), server-positioned along `ridePose` with free 360° aim/weapons and immunity to ground grabs.
- **Wire Events (`shared/protocol.ts` `GameEvent`)**:
  - `['drop', id, kind, x, y, z]`: dynamic world pickup spawned at runtime (`id >= 10000`, `x/y/z` on floor; caught up on late join in `Room.catchUp()`, cleared on `reset`).
  - `['pop', x, z, y?]`: Floatie death balloon-pop burst & noise cue.
  - `['splash', x, z, y?]`: zombie washed into `F.WATER` drown-kill burst & sound.
  - `['wash', kind, id]`: Splash Cannon extinguished a puddle (`kind = 0`) or fire (`kind = 1`) of `id`.
- **Snapshot Additions (`shared/protocol.ts` `SnapMsg`)**:
  - `dk?: number[]`: flat `[id, x, z, y, yaw, ...]` sent while any Wind-Up Duck is waddling.
  - `qx?: number[]`: reused for active `quiet` (`[noise01, tripped]`) and `ride` (`[RIDE_ST, progress01]`) steps.

---

## 3. Counting Sheep (`ZT.SHEEP`, `BossId = 'sheep'`)

- **Module**: `server/bosses/sheep.ts`, registered in `server/bosses/index.ts`.
- **Spawn & Solo Scaling**: Root spawn (`!parent`) spawns `total = h.players.size <= 1 ? SHEEP.soloCount (5) : SHEEP.count (9)` sheep numbered `1..total` sharing one flock state. Each sheep gets `h.hp(ZT.SHEEP, 1)`.
- **`aux` (`ZombieSnap[7]`) & `BFX` (`shared/bosses.ts`)**:
  - `BACT.sheep`: `PATROL = 0, WINDUP = 1, POUNCE = 2, CHARGE = 3, RECOVER = 4`.
  - Flags: `BFLAG.SHEEP_LIT = 16`; lower 4 bits carry ordinal number `1..15`. Helpers: `sheepNum(aux)`, `sheepLit(aux)`.
  - `BFX`: `SHEEP_COUNT = 60` (`a = litNum, b = left`), `SHEEP_WINDUP = 61`, `SHEEP_HIT = 62`, `SHEEP_HOP = 63`.
- **Lit Cycling & Damage Scaling**:
  - Starts at `#1`, cycles ascending through living sheep on kill or every `litTime` (`8.0 s`, or `6.0 s` when `<= 3` remain). Last living sheep stays lit.
  - Lit sheep take `SHEEP.litMul` (`1.0x`) damage; unlit sheep take `SHEEP.unlitMul` (`0.1x`) across all damage kinds (`bullet`, `melee`, `blast`, `fire`).
- **Movement & Attacks**:
  - Patrols `Step.bossSpots` loop (`> 3` left) with `hopDist` hurdle hops (`BFX.SHEEP_HOP`) and periodic pounces (`ZSTATE.LEAP` / `pounceDmg` + non-pin `knockdown`); `<= 3` left enrages into `enragedSpeed` pursuit + straight-line charges (`ZSTATE.CHARGE`).
  - Testing Room / dev spawn without `bossSpots` synthesizes a `SHEEP.ringR` ring around `openSpot`.
- **`bossOpens` (`shared/validate.ts`)**: Parade Plaza uses a visible locked exit gate (`'fence'` or `'shutter'`, or `'boss'`) that opens automatically via `bossDown` once all `ZT.SHEEP` die.

---

## 4. Tooth Fairy (`ZT.TOOTH_FAIRY`) & Pool Floatie (`ZT.FLOATIE`)

- **Tooth Fairy (`server/specials/fairy.ts`, `shared/specials.ts`)**:
  - `TFACT`: `STALK = 0, TRIPPED = 1, FLEE = 2`, packed with `packTfAux(act, stolen)`. `BFX`: `TF_STEAL = 70`, `TF_TRIP = 71`, `TF_ESCAPE = 72`.
  - Steals at `FAIRY.stealDist` (`1.45 m`) on the same storey: priority throwables (`duck -> rattle -> firebomb`), else small meds (`espresso -> cocoa -> vitamins -> plaster`, never `medkit`, guns, melee, armor, or `carry` items). If empty, harmless jostle (`0` dmg) + shorter `emptyFleeTime` (`6.0 s`).
  - Shoving during `STALK` (`BossDef.shovedSpecial`) deals `tripDmg`, trips for `tripStun` (`2.0 s`), knocks back `tripKnock`, and drops stolen item via `BossHost.dropLoot(kind, x, y, z)`.
  - Flees using `BossHost.flee(z, dt)` for `fleeTime` (`12.0 s`); surviving to escape removes it cleanly (`BFX.TF_ESCAPE`). Dying drops any held loot (`dropLoot`) plus bonus drop if desired.
- **Pool Floatie (`ZT.FLOATIE`, `server/combat.ts` & `server/room.ts`)**:
  - Common variant (`isCommon(ZT.FLOATIE) === true`, `uncommon` weight `0.08`).
  - Shoving it rebounds the shover (`['kb', p.id, -fx * 7, -fz * 7]`) unless pinned, mounted, or riding.
  - Death pops loudly: `alertNear(..., 20)`, emits `['pop', x, z, y]`, and reports `QUIET.spikes.floatie` (`28`).

---

## 5. Weapons: Bubble Blaster, Wind-Up Duck & Splash Cannon

- **Bubble Blaster (`WEAPONS` `'bubble'`, `BUBBLE`, `server/combat.ts` & `room.ts`)**:
  - Hitscan shot fires `bubbleZombie(z, p)`: non-boss zombies enter `ZSTATE.BUBBLE` (`BUBBLE.commonSecs = 3.0 s`, specials `1.5 s` with `BUBBLE.grace = 1.5 s` re-bubble immunity), releasing pins cleanly; bosses and popped zombies receive temporary chill slow.
  - `zedHitSpheres` raises head/body spheres by `+BUBBLE.lift` (`0.9 m`) while `st === ZSTATE.BUBBLE`.
- **Wind-Up Duck (`WEAPONS` `'duck'`, `DUCK`, `server/room.ts` & `types.ts`)**:
  - Thrown (`wp.thrown === 'duck'`) -> `addDuck` creates a waddling `Duck` (`DUCK.speed = 2.0 m/s`, `DUCK.time = 8.0 s`, lure radius `DUCK.tiles = 14`, wake `DUCK.wake = 16 m`), updating its BFS distance field as it moves across tiles so `followLure` draws commons to it, then blasts at expiry (`DUCK.alert = 30 m`, `QUIET.spikes.duckBlast = 35`).
  - Active ducks replicate in `SnapMsg.dk`.
- **Splash Cannon (`WEAPONS` `'splash'`, `MountKind = 'splash'`, `SPLASH`)**:
  - Mounted gun firing `splashCone(p, wp, e)`: hits zombies within `wp.range` & `SPLASH.coneHalf` (`0.28 rad`) in sight; non-bosses stagger & slide (`SPLASH.push = 12 m/s`, `z.wetPush = time + SPLASH.wetPush`), bosses slow (`SPLASH.bossSlow = 0.5x`).
  - Extinguishes `fires` & `puddles` inside cone + LOS, emitting `['wash', 0|1, id]`, and clears `goo` off teammates.
  - **`F.WATER` Drown-Kill**: Staggered non-boss zombies (including module specials) with `wetPush > time` sliding against `F.WATER` (or `F.NONE` over ground `F.WATER`), with clear `hasLOS` and no prop/door on that tile, move onto water, emit `['splash', x, z, y]`, set `z.drowned = true` (no Puffer explosion), and die with gunner kill attribution.

---

## 6. Quests: `quiet` & `ride` (`server/quests.ts`, `shared/quests.ts`)

- **`quiet` (`StepKind = 'quiet'`, `QUIET`, `QUIET_ST`)**:
  - Completes when a standing survivor reaches `Step.area`. While `QUIET_ST.CALM` (`0`), the room director pauses ambient, roaming specials, `t.horde`, and `campT`.
  - Shared `0..100%` noise meter (`SnapMsg.qx = [noise01, tripped]`): crouching (`isCrouched`), melee swings, shoves, and quiet movement (`<= QUIET.moveSpeed`) generate `0`; upright speed `> QUIET.moveSpeed` (`1.5 m/s`) and flashlight ON scale by `1 / sqrt(standingCount)`; weapons/blasts add `QUIET.spikes[key]` via `server/combat.ts`, while `floatie`, `puffer`, `alarmRing`/`alarmOut`, non-gunfire `wakeSpike`, and `trap` spikes are owned by `specials-kit` in `server/room.ts` and `server/traps.ts`. Decays `QUIET.decayRate` (`8.0/s`) after `QUIET.decayDelay` (`1.5 s`).
  - Hitting `100%` sets `QUIET_ST.TRIPPED` (`1`), wakes sleepers within `QUIET.wakeRadius` (`40 m`), and calls `quietWave()` every `QUIET.waveEvery` (`22 s`) until `Step.area` is reached.
- **`ride` (`StepKind = 'ride'`, `RIDE`, `RIDE_ST`, `Step.ride: RideDef`)**:
  - Using `Step.target` starts `RIDE_ST.RUNNING` (`1`) for `RIDE.duration` (`50 s`), plus holdout horde (`s.hold`) if configured, and boards nearby survivors (`PSTATUS.RIDE`).
  - `ridePose(r, progress, out)` computes the shared circular orbit (`bottom -> apex -> bottom`). Server keeps seated survivors on `ridePose`; client renders the rotating wheel/gondolas from `qx = [state, progress01]`.
  - Completion (at `progress = 1` or end of holdout) unloads riders onto the boarding deck and advances the step (`finishStep`).

---

## 7. Maps, Looks, Audio, UI & Testing Room

- **Level & Style Additions (`shared/level.ts`, `shared/validate.ts`, `areas.ts`, `proplooks.ts`, `setpieces.ts`, `atmo.ts`, `world.ts`)**:
  - `AreaStyle`: `'aquarium'`, `'mirrorhouse'`, `'pavilion'`.
  - `PropLook`: `'float'`, `'lifeguard'`, `'carousel'`, `'mirror'`, `'ferris'`, `'highstriker'`, `'tanker13'`, `'monorail'`, `'snoozle'` (must keep `PROP_SIZE` clean).
  - `DoorLook`: `'float'` (barricade vehicle sliding clear on open).
  - `StepCue`: `'float' | 'carousel' | 'ferris' | 'monorail'`.
- **Testing Room (`shared/testroom.ts`, `shared/testcmd.ts`, `server/sandbox.ts`)**:
  - Bays: `daydream` (`quiet` & `ride` steps in `TEST_QUESTS.quiet = 4`, `TEST_QUESTS.ride = 5`) and `pier` (`TEST_MOUNTS.splash = 3` facing `F.WATER`).
  - Rack includes `'bubble'` and `'duck'`; `quest quiet|ride|off`, `spawn sheep|toothfairy|floatie`, `give bubble|duck`, `trigger boss sheep` work out of the box.

---

## 8. Phase 2 File Ownership (Strictly Disjoint)

One owner per file. Nobody edits outside their slice:

| Agent              | Exclusive Phase 2 Files                                                                                                                                                                                                                                                                                       | Owns                                                                                                                                                                                                                                                                                                                                                                    |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`boss-sheep`**   | `server/bosses/sheep.ts`, `SHEEP` block & `PARTS`/`ZTYPES` note in `shared/bosses.ts`, `scripts/scenarios/ch6-sheep.ts`                                                                                                                                                                                       | Full Counting Sheep flock AI, ascending lit-number rotation, hop hurdles, pounce/charge tuning, arena/openSpot fallback, sheep scenario.                                                                                                                                                                                                                                |
| **`specials-kit`** | `server/specials/fairy.ts`, `FAIRY` in `shared/specials.ts`, `server/room.ts`, `server/combat.ts`, `server/traps.ts`, `server/tuning.ts`, `server/sandbox.ts`, `server/types.ts`, `shared/constants.ts` (Ch6 weapon/zombie stats & `BUBBLE`/`DUCK`/`SPLASH` tuning only), `scripts/scenarios/ch6-specials.ts` | Full Tooth Fairy steal/trip/flee/drop AI (throwable+med priority, bonus loot), Floatie rebound/pop, Bubble/Duck/Splash polish, `QUIET.spikes` calls in `room.ts` (`puffer`/`alarmRing`/`alarmOut`/`wakeSpike`) and `traps.ts` (`trap`), `Room` host hooks requested by peers, specials/kit scenarios.                                                                   |
| **`quests-ch6`**   | `server/quests.ts`, `shared/quests.ts` (`QUIET` & `RIDE` tuning blocks), `scripts/check-ch6.ts`, `scripts/scenarios/ch6-quests.ts`                                                                                                                                                                            | Full `quiet` meter (including `ANIM.TORCH` noise & decay delay), `ride` boarding/dismount/cue/fallback polish, `check-ch6.ts`, quest scenarios.                                                                                                                                                                                                                         |
| **`map-6a`**       | `shared/chapters/ch6a.ts`, `client/src/pvs/ch6a.ts`                                                                                                                                                                                                                                                           | Full Part 1 "The Boardwalk" map from `campaign2.md` & `ch6-look-spec.md`; bake PVS (`bake:cull 6`).                                                                                                                                                                                                                                                                     |
| **`map-6b`**       | `shared/chapters/ch6b.ts`, `client/src/pvs/ch6b.ts`                                                                                                                                                                                                                                                           | Full Part 2 "Snoozeland" map from `campaign2.md` & `ch6-look-spec.md`; bake PVS (`bake:cull 7`).                                                                                                                                                                                                                                                                        |
| **`renderer`**     | `client/src/ch6view.ts`, `bosses.ts`, `bossmodels.ts`, `chibi.ts`, `remotes.ts`, `viewmodel.ts`, `mounts.ts`, `world.ts`, `worldkit.ts`, `arch.ts`, `areas.ts`, `dressing.ts`, `proplooks.ts`, `setpieces.ts`, `atmo.ts`, `fx.ts`, `pickups.ts`, `geo.ts`, `gfx.ts`, `shots.ts`, `cull.ts`                    | Ch6 visuals per `ch6-look-spec.md`: Counting Sheep numbered jerseys & lit glow, Tooth Fairy & Floatie models, Lifeguard/Strongman Brute variants, Bubble/Duck/Splash models & FX (1st-person + 3rd-person parity), `PropLook`s, `SetPiece`s (`float`, `carousel`, `ferris`, `monorail`), `DoorLook 'float'`, `atmo.ts` day/fog trims, `ch6view.ts` ducks/drops/bubbles. |
| **`sound`**        | `client/src/audio.ts`                                                                                                                                                                                                                                                                                         | WebAudio synthesis for Bubble Blaster, Wind-Up Duck, Splash Cannon, Floatie pop/boing, Tooth Fairy giggle/steal/trip, Counting Sheep bleats/hop/count, `quiet` trip sting, Ferris wheel hum, Ch6 daylight coastal ambience (`setScene`).                                                                                                                                |
| **`ui`**           | `client/src/main.ts`, `hud.ts`, `lobby.ts`, `touch.ts`, `testroom.ts`, `testoverlay.ts`, `client/index.html`, `client/style.css`                                                                                                                                                                              | Quiet noise meter bar (`0..100%`, `quiet`), Dream Wheel ride prompt/progress (`ride`), `"Counting: N"` sheep HUD/banner (in `hud.ts`/`main.ts` reading `sheepNum`/`sheepLit` from `zeds`), Tooth Fairy/Floatie/dynamic drop prompts, splash/bubble HUD cues, lobby Chapter 6 entries & part display, touch bindings.                                                    |
| **`story`**        | `client/src/locales/zh-hant/ch6a.ts`, `ch6b.ts`, `shared.ts`, `ui.ts`, `testroom.ts`, `tools.ts`, `index.ts`                                                                                                                                                                                                  | **Sole owner of all `zh-hant` locale files in Phase 2.** Other Phase 2 workers MUST NOT edit `zh-hant` files; instead report new English strings in their `[done]` post for `story` to translate and verify with `check:i18n`.                                                                                                                                          |

### Frozen Contract Files (Change Only by Coordinator Agreement After Stage 3)

- `shared/level.ts`, `shared/protocol.ts`, `shared/validate.ts`, `shared/chapters/index.ts`, `shared/testroom.ts`, `shared/testcmd.ts`
- `server/bosses/index.ts`, `server/specials/index.ts`, `client/src/pvs/index.ts`
- Contract sections (above the tuning divider) of `shared/bosses.ts`, `shared/specials.ts`, `shared/quests.ts`

---

## 9. Verification Commands

- Typecheck & tests: `npm run typecheck`, `npm test`, `npm run test:scenarios`, `npm run check:ch6`
- Map & asset checks: `npm run check:maps`, `npm run check:cull`, `npm run check:order`, `npm run check:i18n`, `npm run format:check`
- Dev browser flags: `?debug&ch=6` / `?debug&ch=7`, `?testroom` (`bay daydream`, `bay pier`, `quest quiet`, `quest ride`)
