# Chapter 5 systems reference

How chapter 5 ("Snooze Button") works, and where to change it. It covers two-part chapters, daylight, the quest step
kinds (`escort`, `carry`, `split`, plus `park`), the Snorer and boss doors, the Under-Bed and its hide spots, the
Hardhat, the Stargazer and the Espresso. Design: `docs/new-chapters.zh-hant.html`. Step brief, radio lines and lore:
`docs/campaign2.md`. `docs/boss-contract.md` covers `BossDef`, `BossHost`, `'bfx'` and weak spots; this file only adds
to it. Chapter 6's quest kinds (`quiet`, `ride`) are in `docs/ch6-contract.md`.

Checks: `npm run typecheck && npm test && npm run test:scenarios` (`npm test` includes `scripts/check-ch5.ts`, also
`npm run check:ch5`). Ask for a `netcode-reviewer` pass after any wire change.

## 1. Maps, chapters and parts

- Chapter 5 is two maps, registered after ch4 in `shared/chapters/index.ts`: index 4 `ch5a` and index 5 `ch5b`. The
  chapter index on the wire, in room lists, `?ch=` and `Room` is the map's index.
- `ChapterMeta` has optional `no` (chapter number shown to players), `part` (1 or 2) and `campaign`. ch5a is
  `{ no: 5, part: 1, campaign: 2 }`, ch5b `{ no: 5, part: 2, campaign: 2 }`. Absent, they default to `no = index + 1`,
  `part = 0`, `campaign = 1`.
- `CHAPTERS[i]` is `{ index, id, title, subtitle, no, part, campaign }`. `chapterNo(i)` is `"5-1"` / `"5-2"` (or `"3"`).
- `nextChapter(i)`: the next map of the same campaign, or that campaign's first after its last. `Room.win` sends it in
  `['end', ...]` and loads it.
- **Part end needs nothing special**: the last step of ch5a completing wins the map, the next map loads and the team
  stands in its start safe room. Going into a later part of the same chapter (`CHAPTERS[i].no` equal, `part` greater)
  each survivor keeps their kit (`'reset'` with keep gear 1, section 3); any other map change, and a room begun on part
  2, starts fresh.
- Starting a room on either map, at its start or at any checkpoint, works as for any chapter (`check:ch5` covers both).
- Checkpoints are still only `gather` steps with `checkpoint`. The quest step kinds are never checkpoints.
- **Daylight:** `Theme.time?: 'night' | 'day' | 'dusk'` (absent = night). Both maps set `time: 'day'`. The server reads
  nothing from it; `client/src/atmo.ts` uses `DAY_LOOK` when the theme says day and the chapter has no `LOOK` row.
- **Storeys:** ch5a storey 0 is Flats Road and the roadworks under the viaduct, 1 the deck and rest stop, 2 trailer
  roofs, the gantry and the crane cab. ch5b storey 0 is the ground, 1 the motel gallery and similar decks, 2 the sign
  catwalk and the scrapyard crane cab. A vehicle's track lies on one storey and is flat.
- **Cull bake:** `npm run bake:cull 4` (ch5a) or `npm run bake:cull 5` (ch5b) after any geometry or world-builder
  change, then `npm run check:cull`.
- The validator's "no Big Hold On step" warning fires for ch5a (a part that ends on a `gather`); it is only a warning.

## 2. Types and gear (`shared/constants.ts`)

| ZT               | id         | Kind                      | Notes                                                                    |
| ---------------- | ---------- | ------------------------- | ------------------------------------------------------------------------ |
| 18 `ZT.SNORER`   | `snorer`   | signature boss            | `boss`, `noHead`, speed 0 (never walks); hp 9000 at 4p Normal, 3600 solo |
| 19 `ZT.UNDERBED` | `underbed` | special (module-driven)   | `isRooter`; only from hide spots                                         |
| 20 `ZT.HARDHAT`  | `hardhat`  | common (uncommon variant) | `noHead`                                                                 |

Stats live in the `ZTYPES` rows; the table lists only what the rules depend on.

- `ZombieDef.noHead`: `headMult(type)` is 1. `shotDamage` (client and server) reads it, the server sends `['clang',
  zid]` for a head hit on a Hardhat and reports its kill with head = 0. The Snorer has it too (he is lying down).
- `zedHitSpheres`: the Snorer is one low body sphere, no head sphere; an Under-Bed in state `IDLE` or `PIN` (hiding,
  holding) is one small sphere at its slippers. The renderer draws to match.
- `INTRO.at[19] = INTRO.at[20] = 4` and `INTRO.from[19] = INTRO.from[20] = 4`: campaign position 4 is the start of
  ch5a, and `from` keeps them out of chapter 4 on every difficulty. Under-Beds are never rolled by the director; they
  come only from hide spots (section 5) and the dev spawn. Awake, one takes a special slot. Hardhats come through
  `DIRECTOR.uncommon[ZT.HARDHAT]` (`server/tuning.ts`) like the Tinpot, as a flat share of every common spawned.
- The Snorer is a signature boss in every sense of `docs/boss-contract.md` (`isBoss`, `isSignature`, `bossHp`, never
  rolled, `Step.boss`).
- `PSTATUS` (PlayerSnap[16]): `ROOTED = 8`, `BUZZ = 16`, `CARRY = 32`. `ANIM.SCOPE = 128` (client-set, echoed like
  `TORCH`).

**Stargazer** (`WEAPONS[15]`, `id: 'stargazer'`, primary, tier 2): a scoped heavy rifle (dmg 360, mag 6, pierce 3,
range 140, no falloff). `WeaponDef.scope = { fov, spread, move, sens }`: while scoped the client uses that field of
view, base spread, x `move` speed and x `sens` look speed. Scoping is the client's business; the server only echoes
`ANIM.SCOPE`. It is a pickup like any gun (`b.pick('stargazer', x, z)`) and counts toward a safe room's four guns.

**Espresso** (`MEDS[4]`, `id: 'espresso'`, one carried): no healing; `MedDef.boost` = seconds of buzz
(`PSTATUS.BUZZ`). `ESPRESSO = { move, use }`: the client moves at x `move` and uses medical items in 1 / `use` the
time; the server multiplies revive progress, a split switch's hold and a HoldGate crank by `use` (`Room.useMul`).
Drinking another restarts the clock; going down ends it. Pickup kind `'espresso'` (`SmallMed`); maps place it (never
scattered). `packMeds` carries it in PlayerSnap[9].

## 3. Wire protocol (`shared/protocol.ts`)

### Snapshot fields

- `PlayerSnap[16]` status: the `PSTATUS` bits above. `PlayerSnap[11]` anim: `ANIM.SCOPE`.
- `ZombieSnap[7]` aux: the Snorer's `packAux(BACT.snorer.*, 0)`; an Under-Bed's `UBACT` (`OUT 0`, `HIDE 1`, `GRAB 2`,
  `shared/specials.ts`).
- `SnapMsg.qc`: also counts a `carry` step's delivered items, and a holdout's when it has carry gates.
- `SnapMsg.qx?: number[]` (absent when the active step has none):
  - escort: `[state, progress]`: `ESCORT_ST` state; progress 0-1 along this step's leg.
  - split: `[progress0, left0, by0, progress1, left1, by1]`, per switch in `Step.pair` order: hold progress 0-1
    (1 = thrown), seconds left of its LIVE window (0 if not thrown), id of the survivor holding it now (0 = nobody).
- `SnapMsg.vh?: number[]` (absent on maps without vehicles; otherwise every snapshot): per `ChapterDef.vehicles`
  entry, metres its lead car is along its track. Poses: `carPose(v, s, car)` (`shared/quests.ts`).

### Client to server

- `{ t: 'hu', id }`: holding E on pickup `id` (a split's switch), or `-1` to let go. Sent when it changes and again
  every 0.5 s while held; the server treats a hold as let go 1 s after it last heard of it, and at once when the
  survivor is down, held or knocked.
- `{ t: 'dr' }`: put down the carry item on your shoulder.
- `'u'` with a carry item's pickup id picks it up, at home or where it was dropped (reach is checked against where it
  lies). `'u'` on a split's switch does nothing.
- `'h'` with `k = 4` drinks an Espresso. While `PSTATUS.CARRY` only the sidearm's `'f'` claims are taken.

### Events (field order exactly as listed)

| Event | Fields                      | Sent by  | Meaning                                                                                                                                                                                                                 |
| ----- | --------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `esc` | `vehicle, state`            | `Quests` | vehicle (`ChapterDef.vehicles` index) entered `ESCORT_ST` `state`                                                                                                                                                       |
| `cy`  | `item, state, pid, x, z, y` | `Quests` | carry item (a pickup id) entered `CARRY_ST` `state`; `pid`: who picked it up, dropped it, delivered it (0 = nobody: put back); `(x, z, y)`: where it lies when DROPPED; when DONE, `x` = items delivered so far; else 0 |
| `sw`  | `index, state, pid`         | `Quests` | switch 0 or 1 of `Step.pair` entered `SPLIT_ST` `state`; `pid`: who threw it (0: it sprang back)                                                                                                                        |

State tables (`shared/quests.ts`): `ESCORT_ST` `MOVING 0, WAITING 1` (nobody near), `BLOCKED 2` (a zombie in its way),
`CROWDED 3` (a survivor in its way), `ARRIVED 4`. `CARRY_ST` `HOME 0, HELD 1, DROPPED 2, DONE 3`. `SPLIT_ST` `IDLE 0,
LIVE 1, BACK 2, DONE 3`.

Existing events reused:

- `'pin'` / `'unpin'` for the Under-Bed's grab (its type satisfies `isRooter`).
- `'pk'` with a delivered carry item's id (after its `'cy'` DONE), so it is a taken pickup everywhere.
- `'door'` for `Step.bossOpens` doors when the boss dies. `'boss'` for the Snorer's arrival.
- `'pull'` and `'kd'` for the Snorer's gust (a pull toward a point down the tunnel is a push).
- `'clang'` for a Hardhat's helmet. `'heal'` (`pid, 4`) for an Espresso. `'trap'` / `'traps'` for the alarm skin.
- `'step'` when a quest step completes. A split sends `'sw'` DONE for both switches, then `'step'`; no `'use'`.
- `'reset'` puts every vehicle where the checkpoint implies (clients read `vh`), every item not in its taken list at
  home, every switch idle. A late joiner gets one `'cy'` per item that is held or dropped, placed before their first
  snapshot's own events (as is the `'boss'` of a boss already about).
- `'reset'` with keep gear 1 and a chapter index the client was not on: the team walked into the next part of the same
  chapter. The server keeps each survivor's weapons, throwables, medical items and armour, and their health as a safe
  room leaves it (50 for one who was down or dead; downs cleared). The client keeps its guns and ammunition as they
  were (no refill) and shows the intro.
- `'bfx'` carries the Snorer's and the Under-Bed's effects (`shared/bosses.ts BFX`):

| fx           | id  | at (x, y, z)            | a                                    | b                                                                           |
| ------------ | --- | ----------------------- | ------------------------------------ | --------------------------------------------------------------------------- |
| SNORE_EXHALE | 40  | Snorer                  | gust seconds                         | yaw of the gust (the way he faces)                                          |
| SNORE_INHALE | 41  | Snorer                  | inhale seconds (the bubble is live)  | 0                                                                           |
| BUBBLE_HIT   | 42  | the bubble (y absolute) | shooter pid                          | 0..1 of `bubbleHp`                                                          |
| BUBBLE_POP   | 43  | the bubble (y absolute) | shooter pid                          | choke seconds                                                               |
| SNORE_ROLL   | 44  | where he rolls to       | roll seconds                         | rolls so far                                                                |
| SNORE_WAKE   | 45  | Snorer                  | sleepers woken                       | 0                                                                           |
| SNORE_BLOWN  | 46  | the survivor            | victim pid                           | 0                                                                           |
| SNORE_OFF    | 47  | Snorer                  | roll-off seconds                     | yaw he rolls off toward                                                     |
| UB_GIGGLE    | 50  | the hide spot           | seconds until it grabs (0: reminder) | 0                                                                           |
| UB_GRAB      | 51  | Under-Bed               | victim pid                           | 0                                                                           |
| UB_OUT       | 52  | where it crawls out     | its victim's pid or 0                | 1 = forced out (shove, its victim's fire), 0 = shot while hiding or time up |
| UB_HIT       | 53  | Under-Bed               | victim pid                           | 0..1 of `breakDmg`                                                          |

## 4. How the quest kinds work

Tuning: `ESCORT`, `CARRY`, `SPLIT`, `VEHICLES` in `shared/quests.ts`; server: `server/quests.ts` (`Quests`).

**The escorted vehicle.** It is map data (`Vehicle`: its cars front to back, a polyline track on one storey) plus one
number per vehicle on the server, sent as `vh`. It is never in the walk grid, never blocks shots or sight, and can't be
hurt.

- _Players:_ the client owns its survivor's position, so the client keeps itself out: every frame, after its own
  movement, `main.ts` runs `pushOut(v, s, x, z, PLAYER.radius, out)` (`shared/quests.ts`) for each vehicle on its
  storey with the eased `s`, and applies the result through its normal collision. `pushOut` prefers the side, so a
  rolling bus shoulders you aside. The server never drives into a survivor: one (standing or down) within
  `ESCORT.clear` m ahead of its bumper in its lane stops it (`CROWDED`). Nobody can ride it or stand on its roof.
- _Zombies:_ they path on the grid as if it were not there. `Quests.update` runs the same `pushOut` on every non-boss
  zombie on its storey each tick (skipped when the pushed spot is blocked). An awake zombie within `ESCORT.block` m
  ahead of its bumper and `ESCORT.lane` m of its centre line stops it (`BLOCKED`). The validator requires every tile
  within one tile of the track to be open flat floor without props, from the parked tail to the track's end, with all
  doors open and again for each leg with that step's doors.
- _Spawns_ need nothing special: the team has to walk with the vehicle (`ESCORT.near`), so the fight moves with it.
- A vehicle keeps its place between steps and only ever moves forward.
- _Survivors in its way:_ nothing at or behind a car's back counts. A survivor on their feet who just stands in its way
  stops it for `ESCORT.crowd` s in all, then it noses on at `ESCORT.crawl` in state `MOVING` and their client's
  `pushOut` keeps them out of its box. It never moves into a survivor who is down, held or knocked flat. An Under-Bed
  holding somebody from under its prop is not a zombie on the road.

**Parking (`Step.park`).** Any step may carry `park: { vehicle, to }` (builder: `StepOpts.park: [vehicle,
trackPoint]`): when that step completes, the vehicle stands with its lead car `to` metres along its track. Nobody
escorts it and it is not seen driving: the next snapshot's `vh` carries it (no event); `Ch5View.vehicles` snaps any
move made while the vehicle is not `MOVING`. If a survivor stands where its cars will be, it appears the first tick
nobody does. `vehicleAt(steps, vehicle, done)` (`shared/level.ts`) is where a vehicle stands with steps `[0, done)`
complete: `Quests.reset` uses it, so checkpoint restarts, rooms begun at a checkpoint and dev jumps all have it parked
there. The validator rejects a `park` on step k with an escort of the same vehicle on step k + 1. The track it skips
over need not be a clear lane; where it stands must be.

**A rooted survivor** (the Under-Bed's victim) is a pinned survivor: `Player.pinned` = the Under-Bed's id, through
`BossHost.grab` / `unpin` and `'pin'` / `'unpin'`. Everything a pin does applies: position updates ignored, `'u'`,
`'h'`, `'r'`, `'m'` refused, a mounted gun let go, burst rooms wait, the director counts them as engaged, the hold
drops if they go down or the zombie is stunned or dies. Because the holder `isRooter`: `PSTATUS.ROOTED` is set;
`onFire` takes any weapon at any target (throws and launchers too); `onShove` works; a teammate's shove on _them_ frees
them. On the client every pin gate reads `me.pinned && !rooted()`: no walking or jumping, but free aim, fire, reload,
switch and shove.

**A carrying survivor**: `Quests.held` (survivor id to pickup id), shown as `PSTATUS.CARRY`. The client follows the
status bit: on it rising it forces the sidearm out and refuses other weapons, scoping and mounts, and walks at
`CARRY.move` (`CARRY.soloMove` alone); on it falling it restores the weapon. `'cy'` drives only looks, sounds and feed
lines. The item is dropped where they stand when they send `'dr'`, take a hit of `CARRY.dropDmg` or more (not when
alone, `CARRY.soloKeep`), go down, die, are grabbed, are knocked flat or leave; it is delivered the tick they stand in
the delivery area. When another step begins, whatever is held or dropped goes home.

**Solo fallbacks.** Split: the LIVE window is `SPLIT.soloWindow` instead of `SPLIT.window` when nobody else is alive
(a room of one, or the last survivor left), so one survivor can throw both. Carry: a survivor alone (room player
count 1) keeps the item through hits and walks at `CARRY.soloMove`. Under-Bed: its victim frees themselves with
`UNDERBED.breakDmg` of their own fire, and with no helper (`BossHost.helpers`) `UNDERBED.soloBreak` lets go sooner.
Testing Room bench bots count as players.

**Checkpoints and restarts.** Nothing new is stored in `Checkpoint`.

- `checkpointFor(step)` marks as taken the items of every `carry` step up to it, the items of every hold with carry
  gates up to it, and both switches of every `split` step up to it.
- `Quests.reset(done)` (from `Room.reset` and the dev jump) parks every vehicle at `vehicleAt(steps, id, done)`, sends
  every undelivered item home and idles the switches. A wipe mid-escort restarts the leg from where it began; mid-carry
  or mid-split, from nothing done.
- `Level.doorsAfter` includes `Step.bossOpens` of completed steps. A restart into a boss step brings the boss again
  with its door shut.

## 5. Server modules

### Quests: `server/quests.ts`

`Room` owns the step list and calls in; `Quests` owns the inside of an `escort`, `carry` or `split` step (and chapter
6's `quiet` and `ride`) and of a hold's carry gates. `QuestHost` (implemented by `Room`; read the doc comments in the
file) gives it the room state (`time, L, doors, players, zombies, events, activeStep, holding, difficulty`),
`standing()`, `benched(p)`, `isTaken(id)`, `take(id)`, `finishStep()`, `useMul(p)`, plus helpers chapter 6 added.
`Quests` exposes:

```ts
delivered: number; // items delivered this step (added to qc; HoldGate.carry reads it)
reset(done: number): void; // Room.reset, debugJump
begin(s: Step): void; // Room.beginStep, every step
done(s: Step): void; // Room.completeStep, every step: Step.park
update(dt: number): void; // every tick in play
use(p, id): boolean; // 'u': true if it was a carry item or a split switch (dealt with)
drop(p): void; // 'dr'; Room calls it on grab, knockdown, down, death, leaving
hurt(p, dmg): void; // Room.damagePlayer, non-quiet hits
carrying(p): boolean; // PSTATUS.CARRY; combat's sidearm rule
snap(): number[] | undefined; // SnapMsg.qx
vh(): number[] | undefined; // SnapMsg.vh
catchUp(): GameEvent[]; // a late joiner's 'cy' events
at(vehicle): number;
itemState(id): number; // for scripts and the Testing Room
```

`Player.using` / `useAt` hold the last `'hu'`. A hold with carry gates: `Room.gateHolds` passes a gate with `carry`
when `quests.delivered >= g.carry`; items can be carried from the moment the hold starts.

### The Snorer: `server/bosses/snorer.ts`

An ordinary `BossDef`; tuning and the full rules in `shared/bosses.ts SNORER` and the file's header comment. One snore
is `REST -> EXHALE -> INHALE`; a popped bubble (`BPART.BUBBLE`, live during `BACT.snorer.INHALE`) gives `CHOKE` (extra
damage taken), then `ROLL` to the next lane. The gust pushes survivors in its zone down the tube with `h.pull` and
knocks flat those with no cover at knee height (`SNORE_BLOWN` + `'kd'`); it also wakes sleepers (`SNORE_WAKE`). Only
survivors inside the gust zone can hurt him (`SNORER.farMul`). `BossHost` additions he uses:

- `arena(z): { at, yaw, spots } | null`: where the step put this boss (`Step.bossAt`, `bossYaw`, `bossSpots`, each
  settled on open floor), or null for a dev or Testing Room spawn (he then works lanes out from where he stands).
- `alert(x, y, z, radius)`: wake dormant zombies there, as gunfire does.

**Boss doors.** The map puts a door of kind `'boss'` across the tunnel mouth where he lies (`b.door(x0, z0, x1, z1,
'boss')`) and names it in the step's `bossOpens`. A shut door blocks like any other; the client draws nothing for it
(his body is the door). `Room.bossDown` opens every `bossOpens` door with a `'door'` event when the step's boss dies
(once none of its kind is left). The validator treats `bossOpens` doors as open when it checks that step's
reachability, and errors if one is not a `'boss'` door or is also in `opens`.

The fight ends with him dying: he kills himself at the end of his `SNORER.rolls`-th choke, or reaches 0 health in that
last choke. His health is gated by phase (`floorOf`): not below `1 - k / rolls` of what he came with until roll k has
begun, nor below `lastFloor` until the last bubble has popped, so every fight has `rolls` pops and `rolls - 1` rolls at
any team size. `BossDef.dying` (only the Snorer has one) runs just before `'zdie'`, so `SNORE_OFF` reaches clients
while they still have the zombie.

### Module-driven specials: `server/specials/`

`server/specials/index.ts` is a second registry of `BossDef` modules, for specials (`specialDef(type)`); `Room` looks a
zombie's module up as `bossDef(type) ?? specialDef(type)`. For a special's module: health is the `ZTYPES` row x the
difficulty's special health; `tick` replaces the whole state machine (dormancy, lures and targeting are the module's;
a dormant one still ticks); `damage`, `died`, `released` and `frozen` work as for a boss; a survivor's shove calls
`shovedSpecial(z, p, h): boolean` (true = dealt with). `Zombie.keep` exempts one from straggler culling. A hiding
Under-Bed is `dormant` and `keep`.

The Under-Bed (`server/specials/underbed.ts`, tuning `shared/specials.ts UNDERBED`; read the file header): hides at a
`Hide` spot with only its slippers showing, giggles (`UB_GIGGLE`) when someone comes near, then grabs whoever walks in
reach. A teammate's shove, `breakDmg` of fire, `holdMax` or the solo break makes it let go and crawl out; a shot while it
hides flushes it out early. Out, it fights on foot and never hides again. `hideAt(z, hide)` puts a spawned Under-Bed
under a spot.

`server/specials/hiders.ts` (`Hiders`, via `HiderHost`) decides which hide spots hold an Under-Bed each attempt:
`reset(fill)` rolls and fills them at the attempt's start (`fillChance`: `UNDERBED.fill` by team size x `fillDiff`, at
most `fillMax`; at most `UNDERBED.most`, never two within `UNDERBED.gap` m; only from `INTRO.from[ZT.UNDERBED]` on).
`Room.reset` and the dev jump call it (with `fill = false` in the Testing Room); `place(id)` is the Testing Room's
`trigger hide ID`, `filled()` lists the filled spots.

### Hook sites in `room.ts` / `combat.ts`

`reset`, `debugJump`, `beginStep`, `completeStep`, `onMessage` (`'hu'`, `'dr'`, Espresso in `'h'`), `onUse` (quests
first), `checkpointFor`, `gateHolds`, `damagePlayer`, `grab`, `knockdown`, `killPlayer`, `removePlayer`, `addPlayer`
(late events), `updatePlayers` (buzz timer, revive x `useMul`), `statusOf`, `spawnStepBoss` (arena, yaw),
`damageZombie` then `bossDown`, `cullStragglers`, `snapshot`, `win`; in `combat.ts` `onFire` (rooted, carry, helmet),
`pierceHits` (helmet), `onShove` (rooted, `shoveSpecial`, a rooted teammate). `server/traps.ts` picks the feed line by
`Trap.skin`.

## 6. Map data and the builder API (`shared/level.ts`)

```ts
// Escort
vehicle(cars: VehicleKind | VehicleKind[], track: [x, z][], o?: { speed?: number }): number
escort(vehicle: number, to: number, o: StepOpts): number
// Carry
item('drum', group, x, z, label): number                    // as for collect
carry(group: string, deliver: Rect, o: StepOpts): number
// a Big Hold On that stops for drums: use(target, { hold, big, group, gates: [{ at, carry: n, area, msg, hud }], ... })
// Split
split(a: number, b: number, o: StepOpts): number            // two obj() ids
// Under-Bed
hide(x: number, z: number, face: RampDir): number
// Trap skin
securityAlarm(x, z, face): number                           // = nightlight(x, z, face, 'alarm')
// Park (StepOpts, any step kind): the vehicle is at track point `to` once the step completes
park?: [vehicle: number, to: number]
// Boss arena (StepOpts, with boss)
bossAt?: [x, z] | [x, z, storey]; bossFace?: MountDir; bossSpots?: ([x, z] | [x, z, storey])[]; bossOpens?: number[]
door(x0, z0, x1, z1, 'boss'): number
// Daylight
theme: { time: 'day', ... }
```

- `vehicle`: `cars` front to back (`'bus'`, `'truck'`; a convoy is `['bus', 'truck', 'truck']`; sizes in
  `VEHICLES`), on the storey being authored. `track` in tile coordinates, fractions allowed, two or more points, any
  angles. It is parked with its lead car's middle on `track[0]`; a convoy's other cars stand behind on the line of the
  first segment. `speed` defaults to `ESCORT.speed`. One track per vehicle.
- `escort(vehicle, to, o)`: a leg from where the vehicle is to track point `to` (an index into `track`; each escort
  step of a vehicle must go further). Sets `Step.vehicle`, `from`, `to` (metres). The waypoint follows the vehicle.
  ch5a has two bus legs on one track and a `park`; ch5b one convoy leg, then a `park` at the pumps.
- `park: [vehicle, to]` (`Step.park = { vehicle, to: metres }`): see section 4. `to` is a track index past where the
  vehicle is once that step is done. The validator checks the lane only where the vehicle stands or drives, and errors
  on a park that is not further on or is past the track's end.
- `carry(group, deliver, o)`: every item of `group` (look `'drum'`) into `deliver`, a tile rect (`lv` = storey).
  `Step.area` is the delivery area, `Step.count` the number.
- `HoldGate.carry`: instead of `items` / `secs`, that many of the step's items delivered into the gate's `area` in all
  (two gates are `carry: 1` then `carry: 2`, as on ch5b's toll plaza hold). The step needs `group`.
- `split(a, b, o)`: `Step.pair`. The validator warns if the switches are fewer than `SPLIT_MIN_TILES`
  (`shared/validate.ts`, from `SPLIT.window` and walking speed) path tiles apart.
- `hide(x, z, face)`: the prop on tile (x, z) must already be placed (a car, a van, a bed, a desk); the next tile toward
  `face` must be open flat floor. `Hide.x, z` is that spot: where the slippers show and the zombie stands. Not in a
  safe room. Author more spots than you want Under-Beds.
- `securityAlarm`: placed and validated as a nightlight (`Trap.kind` stays `'light'`, `Trap.skin = 'alarm'`).
- `bossFace` becomes `Step.bossYaw` (the boss is spawned facing it); `bossSpots` and `bossOpens` as in section 5.
- `ChapterDef` carries `vehicles: Vehicle[]` and `hides: Hide[]`. `ItemLook` `'drum'`; `Door` kind `'boss'`.
- `server/chapterdata.ts objectiveCells` (the director's "ahead" and the route): escort uses the leg's end, carry the
  delivery area, split the tiles round both switches.
- Looks only (the server ignores them): `WALL.SCRAP` (stacked car shells, set with `b.walls(..., WALL.SCRAP, height)`,
  collision as `WALL.ROCK`); `DecoKind` `'canopy'` (a free-standing roof, `b.deco('canopy', x, z, { x1, z1, y, color
  })`, no collision); `Door.look?: DoorLook` for a `'barricade'` door that stands for a vehicle
  (`b.door(..., 'barricade', label, { look: 'tanker' })`; the builder throws and the validator errors on any other
  door kind).

## 7. Client (`client/src`)

- `ch5view.ts` `Ch5View`: `level(L)` (build the vehicles), `vehicles(vh)` (snapshot targets), `carS(id)` (eased
  metres along the track), `lead(id): CarPose | null`, `along(id)`, `escort(vehicle, state)`, `carry(item, state, pid,
  x, z, y)`, `heldBy(pid)`, `item(id)`, `carried`, `sw(index, state, pid)`, `swState(index)`, `step()`, `scope(on)`,
  `update(dt, frame)`, `clear()`, `dispose()`.
- `bosses.ts` `BossView.fx` handles BFX 40-47 and 50-53. `chibi.ts` draws the Snorer lying down, the Under-Bed lying
  under its prop while its aux is not `UBACT.OUT`, and the Hardhat. `shots.ts` and the Testing Room overlay read
  `bossParts`, so the bubble can be hit and seen.
- `world.ts`: `'boss'` doors are not drawn; items show during a `carry` step and a hold with carry gates; both switches
  show during a `split`. `atmo.ts`: `DAY_LOOK`.
- `audio.ts`: `at(y).escort(state, x, z)`, `at(y).carry(state, mine, x, z)`, `at(y).splitSwitch(state, mine, x, z,
  secs?)`, `espresso(secs?)`, `scope(on)`, `rooted(on)`, `nightChirp(x, z, skin?)`, `nightLullaby(x, z, skin?)`,
  `bossArrive(ZT.SNORER)`, `bossFx` cases for BFX 40-47 and 50-53. `setScene(ch)`: indices 4 and 5 are chapter 5's
  daylight beds.
- `hud.ts`: `quest(text | null, bad?, p?)` (a line under the objective, `p` fills a bar), `buzz(secs, total?)`,
  `scope(on)`, `intro(...)`; elements `#quest`, `#buzz`, `#scope`.
- `main.ts`: dispatches `'esc'`, `'cy'`, `'sw'`; reads `qx`, `vh` and the status bits; rooted, carry, espresso and
  scope rules; the `'hu'` hold and `'dr'`; vehicle push-out; waypoints (escort: the lead car; carry: the nearest
  undelivered item, or the area while carrying; split: the nearer switch not thrown) and the quest HUD line;
  `chapterNo` in the intro, lobby and end screen.
- Keys: **middle mouse** or **C** toggles sights / the Stargazer's scope; **right mouse** or **V** shoves; **X** puts
  down a carried item.

## 8. Testing

- **Testing Room** (`docs/testing-room.md`): bay `quest` has a bus on a track, two drums and a delivery square, two
  switches; `quest escort|carry|split|quiet|ride|off` begins that step for real (it ends back at "no objective"). Bay
  `hides` has a car and a bed with a hide spot each (`trigger hide 0|1` puts an Under-Bed under one, `trigger hides`
  rolls them all) and a security alarm (trap 6). `spawn snorer|underbed|hardhat`, `trigger boss snorer corridor`,
  `give stargazer|espresso` work. `state` has `quest: { step, kind, qx, vh, delivered }`, `hides` and each player's
  full `status`. Ids: `TEST_QUESTS`, `TEST_VEHICLE`, `TEST_HIDES`, `TEST_TRAPS.alarm` in `shared/testroom.ts`.
- **Scenarios** (`npm run test:scenarios`): `scripts/scenarios/ch5-quests.ts` (`quest-escort*`, `quest-carry*`,
  `quest-split*`, `quest-late-join`), `ch5-snorer.ts` (`snorer-*`), `ch5-specials.ts` (`underbed-*`, `hardhat-no-headshot`,
  `kit-stargazer-*`, `kit-espresso-clock`, `trap-security-alarm`, `ch5-types-intro`, `dev-boss-spawn`, ...). Add one per
  feature; change existing ones with the behaviour.
- **`npm run check:ch5`** (also part of `npm test`): one god-mode survivor plays ch5a and ch5b from start to win
  following the map files, then checks a restart from every checkpoint and a room begun at it, and the campaign order.
- Map checks after editing `ch5a.ts` / `ch5b.ts`: `npm run check:maps`, `check:traps`, `check:bursts`, `check:gates`,
  `check:ch5`, then `bake:cull 4` / `5` and `check:cull`.
- Dev server: `?debug&ch=4` / `?debug&ch=5`, `__game.jump(n)` to a step, `?boss=snorer`, `?god&calm`.
