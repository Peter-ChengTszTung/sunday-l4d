# Chapter 5 contract (phase 1)

This is the shared contract for the phase 2 agents building chapter 5, "Snooze Button". Design:
`docs/new-chapters.zh-hant.html` (chapter 5, the Snorer, the Under-Bed, the Hardhat, the Stargazer, the Espresso, the
quest-type table, the security alarm). Step-by-step brief, radio lines and lore: `docs/campaign2.md` (the map and story
agents' source for every step's text). Phase 1 landed the types, the wire protocol, the builder API, the validator,
server hooks with plain working behaviour, client dispatch with placeholder looks and sounds, two small placeholder
maps and the checks. Read this before touching anything; change the contract only by agreement.

Run `npm run typecheck && npm test && npm run test:scenarios` (`npm test` is the smoke test, the boss contract check and
`scripts/check-ch5.ts`). After any wire change, ask for a `netcode-reviewer` pass. `docs/boss-contract.md` still holds for
everything it covers (BossDef, BossHost, 'bfx', weak spots); this file only adds to it.

## 1. File ownership

No two agents edit the same file. If you need a change in a file you don't own, ask its owner.

| Agent                         | Owns (may edit)                                                                                                                                                                                                                                                                                                                  | Must not edit                                                |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| quests                        | `server/quests.ts`; `shared/quests.ts` (its tuning block: `ESCORT`, `CARRY`, `SPLIT`); `scripts/check-ch5.ts`; `scripts/scenarios/ch5-quests.ts`                                                                                                                                                                                 | `server/room.ts`, client files, maps                         |
| boss                          | `server/bosses/snorer.ts`; `shared/bosses.ts` (the `SNORER` block and the `ZT.SNORER` row of `PARTS`); `scripts/scenarios/ch5-snorer.ts`                                                                                                                                                                                         | `server/room.ts`, other bosses' files, `shared/constants.ts` |
| specials (and kit, see below) | `server/specials/*`; `shared/specials.ts` (`UNDERBED`); `server/room.ts`, `server/combat.ts`, `server/traps.ts`, `server/tuning.ts`, `server/types.ts`, `server/sandbox.ts`, `server/testbots.ts`; `shared/constants.ts`; `shared/testroom.ts`, `shared/testcmd.ts`; `scripts/scenarios/ch5-specials.ts`; `docs/testing-room.md` | `server/quests.ts`, `server/bosses/*`, client files, maps    |
| map A                         | `shared/chapters/ch5a.ts`; `client/src/pvs/ch5a.ts` (generated: `npm run bake:cull 4`)                                                                                                                                                                                                                                           | everything else                                              |
| map B                         | `shared/chapters/ch5b.ts`; `client/src/pvs/ch5b.ts` (generated: `npm run bake:cull 5`)                                                                                                                                                                                                                                           | everything else                                              |
| renderer                      | `client/src/ch5view.ts`, `bosses.ts`, `bossmodels.ts`, `chibi.ts`, `remotes.ts`, `world.ts`, `worldkit.ts`, `arch.ts`, `ground.ts`, `dressing.ts`, `pickups.ts`, `viewmodel.ts`, `traps.ts`, `trapgfx.ts`, `atmo.ts`, `fx.ts`, `gfx.ts`, `geo.ts`, `horde.ts`, `shots.ts`, `cull.ts`, `setpieces.ts`                             | `main.ts`, `hud.ts`, `audio.ts`, server, shared              |
| sound                         | `client/src/audio.ts`                                                                                                                                                                                                                                                                                                            | everything else                                              |
| ui                            | `client/src/main.ts`, `hud.ts`, `lobby.ts`, `touch.ts`, `testroom.ts`, `testoverlay.ts`, `client/index.html`, `client/style.css`, `client/src/locales/zh-hant/ui.ts`                                                                                                                                                             | other client files, server, shared                           |
| story                         | `docs/campaign2.md`, `docs/campaign.md`; `client/src/locales/zh-hant/ch5a.ts`, `ch5b.ts`                                                                                                                                                                                                                                         | chapter files, server, client code                           |

- **kit is folded into the specials agent.** The Stargazer and the Espresso are one `WEAPONS` row, one `MEDS` row and
  the `ESPRESSO` block, all in `shared/constants.ts`, and their server rules are already complete in `room.ts` and
  `combat.ts` (section 7). That is too small for an agent of its own, and it would put a second writer in `constants.ts`.
- **`server/room.ts` has one owner: the specials agent.** Quests, the boss and the hide-spot director live in their own
  modules behind host interfaces (`QuestHost`, `BossHost`, `HiderHost`, section 6) and never need `room.ts`. A module
  that needs something the host lacks asks the specials agent to add it.
- **`shared/constants.ts` has one owner: the specials agent.** The boss agent asks it for changes to the `snorer` row of
  `ZTYPES` (scale, radius, fat); nobody else needs the file.
- **`client/src/main.ts` has one owner: the ui agent.** Every call the renderer and the sound agent need from it is
  already made (section 8); they fill in the functions on their side. A new call site is a request to the ui agent.
- **Contract files, frozen:** `shared/level.ts`, `shared/protocol.ts`, `shared/validate.ts`, `shared/chapters/index.ts`,
  `server/chapterdata.ts`, `server/bosses/types.ts`, `server/bosses/index.ts`, `server/specials/index.ts` (its registry
  list), the contract sections of `shared/quests.ts`, `shared/specials.ts` and `shared/bosses.ts`, `client/src/pvs/index.ts`.
  They change only by agreement; the specials agent makes the edit.
- **Append-only, shared by everyone:** `client/src/locales/zh-hant/shared.ts` (the zh-hant line for every English feed
  line a server module sends, `{name}` templated) and `client/src/locales/zh-hant/testroom.ts`. `npm run check:i18n`.
- **English text of steps lives in the chapter files, which the map agents own.** They copy objective, radio, note
  and label text verbatim from `docs/campaign2.md`; the story agent edits the brief and writes the zh-hant for exactly
  that English in `ch5a.ts` / `ch5b.ts` (`npx tsx scripts/i18n.ts --dump 5` lists ch5a's strings, `--dump 6` ch5b's: the map's index + 1).
- Each agent adds scenarios in its own file under `scripts/scenarios/` (map agents need none).

## 2. Maps, chapters and parts

- Chapter 5 is two maps, registered after ch4 in `shared/chapters/index.ts`: index 4 `ch5a` and index 5 `ch5b`. The
  chapter index on the wire, in room lists, `?ch=` and `Room` is the map's index, as before.
- `META` (per chapter file) gains optional `no` (chapter number shown to players), `part` (1 or 2) and `campaign`.
  ch5a: `{ no: 5, part: 1, campaign: 2 }`, ch5b: `{ no: 5, part: 2, campaign: 2 }`. Chapters 1-4 default to
  `no = index + 1`, `part = 0`, `campaign = 1`. Keep these fields when you replace a placeholder map.
- `CHAPTERS[i]` is `{ index, id, title, subtitle, no, part, campaign }`. `chapterNo(i)` is `"5-1"` / `"5-2"` (or `"3"`).
- `nextChapter(i)`: the next map of the same campaign, or that campaign's first after its last. So ch4 still leads to
  ch1 exactly as before, ch5a leads to ch5b and ch5b back to ch5a (until chapter 6 exists). `Room.win` sends it in
  `['end', ...]` and loads it.
- **`part end` in the brief needs nothing new**: the last step of ch5a completing wins the map, the next map loads and
  the team stands in its start safe room. Going into a later part of the same chapter (`CHAPTERS[i].no` equal, `part`
  greater: ch5a into ch5b) each survivor keeps their kit (section 4, `'reset'`); any other map change, and a room begun
  on part 2, starts fresh as between any two chapters. `chapter end` on ch5b's last step is the same thing. For the ui agent: the end screen and the lobby should say "Snooze Button, part 1 of 2"
  rather than a bare number, from `CHAPTERS[i].no` and `.part`; the stub shows `chapterNo(i)`.
- Starting a room on either map, at its start or at any of its checkpoints, works as for any chapter
  (`scripts/check-ch5.ts` checks both).
- Checkpoints are still only `gather` steps with `checkpoint` (followed by a "b" exit `use`). The new step kinds are
  never checkpoints. Plain holdouts (the `holdout` steps 5.5, 5.25 and 5.32, and 5.17's `use` with a hold, the tunnel
  fans) need nothing new.
- **Daylight:** `Theme.time?: 'night' | 'day' | 'dusk'` (absent = night). Both maps set `time: 'day'`. The server reads
  nothing from it. Client: `atmo.ts` uses `DAY_LOOK` when the theme says day and the chapter has no `LOOK` row.
- **Storeys** (brief): ch5a storey 0 the service road under the viaduct, 1 the deck, 2 trailer roofs, gantries and the
  crane cab; ch5b 0 ground, 1 the motel gallery, 2 the roof sign catwalk. A vehicle's track lies on one storey and is
  flat; nothing else here cares about storeys. The placeholders are flat (one storey).
- **Cull bake:** `client/src/pvs/index.ts` already lists `ch5a` and `ch5b`. The placeholder maps are flat, so their
  tables are empty and `npm run check:cull` reports them as missing; that goes away when each map agent runs
  `npm run bake:cull 4` (ch5a) or `npm run bake:cull 5` (ch5b) on its real multi-storey map. Re-bake after every
  geometry change, and after the renderer changes what the world builders draw.
- The validator's "no Big Hold On step" warning fires for ch5a (a part that ends on a `gather`); it is only a warning.

## 3. Types (`shared/constants.ts`)

| ZT               | id         | Name (zh-hant)     | hp                          | speed          | dmg    | scale / radius | Notes                                  |
| ---------------- | ---------- | ------------------ | --------------------------- | -------------- | ------ | -------------- | -------------------------------------- |
| 18 `ZT.SNORER`   | `snorer`   | Snorer (打呼大王)  | 9000 (4p Normal; 3600 solo) | 0              | 0      | 2.4 / 1.3      | `boss`, `noHead`, fat 1.5; never walks |
| 19 `ZT.UNDERBED` | `underbed` | Under-Bed (床底怪) | 150                         | 3.6 (once out) | 5 swat | 0.9 / 0.36     | special; `isRooter`                    |
| 20 `ZT.HARDHAT`  | `hardhat`  | Hardhat (安全帽怪) | 60                          | 4.6            | 6      | 1.02 / 0.38    | `common`, `noHead`                     |

- `ZombieDef.noHead`: `headMult(type)` is 1. This is the Hardhat's whole rule and it is done: `shotDamage` (client and
  server) reads it, the server sends the existing `['clang', zid]` for a head hit on one and reports its kill with
  head = 0, and the client's local hitmark reads `headMult`. The Snorer has it too (he is lying down).
- `isRooter(type)`: the Under-Bed. See section 5 for what a rooted survivor is.
- `zedHitSpheres`: the Snorer is one low body sphere (centre 0.4 x scale up, no head sphere); an Under-Bed in state
  `IDLE` or `PIN` (hiding, holding) is one sphere of radius 0.34 at 0.22 m (its slippers). The renderer draws to match;
  the server must keep those states while it hides or holds.
- `INTRO.at[19] = 4.05`, `INTRO.at[20] = 4`: campaign position 4 is the start of ch5a. Under-Beds are never rolled by
  the director (`pickSpecial`); they come only from hide spots (section 6) and the dev spawn. Awake, one takes a special
  slot (`SLOTTED`). Hardhats come through `DIRECTOR.uncommon[ZT.HARDHAT] = 0.07` (`server/tuning.ts`) like the Tinpot.
- The Snorer is a signature boss in every sense of `docs/boss-contract.md` (`isBoss`, `isSignature`, `bossHp`, never
  rolled, `Step.boss`).
- `PSTATUS` (PlayerSnap[16]) adds `ROOTED = 8`, `BUZZ = 16`, `CARRY = 32`.
- `ANIM` adds `SCOPE = 128` (above the med bits). Client-set, echoed by the server like `TORCH`.

**Stargazer** (`WEAPONS` index 15, appended: no index before it moved; `id: 'stargazer'`, primary, tier 2):
dmg 360, rate 0.7, mag 6, reserve 48, pierce 4, range 140, no falloff, move 0.9, reload 2.6, spread 0.03 from the hip.
`WeaponDef.scope = { fov: 20, spread: 0.001, move: 0.6, sens: 0.4 }`: while scoped the client uses that field of view,
that base spread, x `move` speed and x `sens` look speed. Scoping is the client's business; the server only echoes
`ANIM.SCOPE`. It is a pickup kind like any gun (`b.pick('stargazer', x, z)`), and counts toward a safe room's four guns.

**Espresso** (`MEDS` index 4, `id: 'espresso'`, one carried): `time 0.8`, `heal 0`, `boost: 12`. `MedDef.boost` =
seconds of buzz (`PSTATUS.BUZZ`); `medUseful` is always true for it. `ESPRESSO = { move: 1.25, use: 1.5 }`: the client
moves itself at x `move` and uses medical items in 1 / `use` the time; the server multiplies revive progress, a `split`
switch's hold and a HoldGate crank by `use` (`Room.useMul`). Drinking another restarts the clock; going down ends it.
Pickup kind `'espresso'` (`SmallMed`). It is never scattered by `scatterMeds`: maps place it. `packMeds` carries it in
the next 3 bits of PlayerSnap[9].

## 4. Wire protocol (`shared/protocol.ts`)

### Snapshot fields

- `PlayerSnap[16]` status: the three new `PSTATUS` bits. `PlayerSnap[11]` anim: `ANIM.SCOPE`.
- `ZombieSnap[7]` aux: the Snorer's `packAux(BACT.snorer.*, 0)`; an Under-Bed's `UBACT` (`OUT 0`, `HIDE 1`, `GRAB 2`).
- `SnapMsg.qc`: also counts a `carry` step's delivered items, and a holdout's when it has carry gates.
- `SnapMsg.qx?: number[]` (absent when the active step has none):
  - escort: `[state, progress]`: `ESCORT_ST` state; progress 0-1 along this step's leg.
  - split: `[progress0, left0, by0, progress1, left1, by1]`, per switch in `Step.pair` order: hold progress 0-1
    (1 = thrown), seconds left of its LIVE window (0 if not thrown), id of the survivor holding it now (0 = nobody).
- `SnapMsg.vh?: number[]` (absent on maps without vehicles; otherwise every snapshot, whatever the step): per
  `ChapterDef.vehicles` entry, metres its lead car is along its track. Poses: `carPose(v, s, car)`.
- Values are rounded to 0.01.

### Client to server

- `{ t: 'hu', id }`: holding E on pickup `id` (a split's switch), or `-1` to let go. Sent when it changes and again
  every 0.5 s while held; the server treats a hold as let go 1 s after it last heard of it, and at once when the
  survivor is down, held or knocked.
- `{ t: 'dr' }`: put down the carry item on your shoulder.
- `'u'` with a carry item's pickup id picks it up, whether it is at home or lying where it was dropped (the server
  checks reach against where it lies). `'u'` on a split's switch does nothing.
- `'h'` with `k = 4` drinks an Espresso. `'f'` is unchanged; while `PSTATUS.CARRY` only the sidearm's claims are taken.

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

- `'pin'` / `'unpin'` for the Under-Bed's grab (the zombie's type satisfies `isRooter`).
- `'pk'` with a delivered carry item's id (after its `'cy'` DONE), so it is a taken pickup everywhere.
- `'door'` for `Step.bossOpens` doors when the boss dies. `'boss'` for the Snorer's arrival.
- `'pull'` and `'kd'` for the Snorer's gust (a pull toward a point down the tunnel is a push).
- `'clang'` for a Hardhat's helmet. `'heal'` (`pid, 4`) for an Espresso. `'trap'` / `'traps'` for the alarm skin.
- `'step'` when a quest step completes. A split sends `'sw'` DONE for both switches, then `'step'`; no `'use'`.
- `'reset'` puts every vehicle where the checkpoint implies (clients read `vh`), every item not in its taken list at
  home, every switch idle. A survivor who joins late gets one `'cy'` per item that is held or dropped, worked out when
  their first snapshot is sent and placed before that snapshot's own events (as is the `'boss'` of a boss already
  about); an item or boss those events already speak of gets no catch-up.
- `'reset'` with keep gear 1 and a chapter index the client was not on: the team walked into the next part of the same
  chapter (section 2). The server keeps each survivor's weapons, throwables, medical items and armour, and their health
  as a safe room leaves it (their own; 50 for one who was down or dead; downs cleared). The client should keep its
  guns and its ammunition as they were (today it tops ammunition up, as after a checkpoint restart) and show the intro.
- `'bfx'` carries the Snorer's and the Under-Bed's effects:

| fx           | id  | at (x, y, z)            | a                                   | b                                                                           |
| ------------ | --- | ----------------------- | ----------------------------------- | --------------------------------------------------------------------------- |
| SNORE_EXHALE | 40  | Snorer                  | gust seconds                        | yaw of the gust (the way he faces)                                          |
| SNORE_INHALE | 41  | Snorer                  | inhale seconds (the bubble is live) | 0                                                                           |
| BUBBLE_HIT   | 42  | the bubble (y absolute) | shooter pid                         | 0..1 of `bubbleHp`                                                          |
| BUBBLE_POP   | 43  | the bubble (y absolute) | shooter pid                         | choke seconds                                                               |
| SNORE_ROLL   | 44  | where he rolls to       | roll seconds                        | rolls so far                                                                |
| SNORE_WAKE   | 45  | Snorer                  | sleepers woken                      | 0                                                                           |
| SNORE_BLOWN  | 46  | the survivor            | victim pid                          | 0                                                                           |
| SNORE_OFF    | 47  | Snorer                  | roll-off seconds                    | yaw he rolls off toward                                                     |
| UB_GIGGLE    | 50  | the hide spot           | seconds until it grabs              | 0                                                                           |
| UB_GRAB      | 51  | Under-Bed               | victim pid                          | 0                                                                           |
| UB_OUT       | 52  | where it crawls out     | its victim's pid or 0               | 1 = forced out (shove, its victim's fire), 0 = shot while hiding or time up |
| UB_HIT       | 53  | Under-Bed               | victim pid                          | 0..1 of `breakDmg`                                                          |

## 5. How things are represented

**The escorted vehicle.** It is map data (`Vehicle`: its cars front to back, a polyline track on one storey) plus one
number per vehicle on the server (`Quests`), sent as `vh`. It is never in the walk grid, never blocks shots or sight
(neither the server nor the client's hitscan tests it), and can't be hurt.

- _Players:_ the client owns its survivor's position, so the client keeps itself out: every frame, after its own
  movement, `main.ts` runs `pushOut(v, s, x, z, PLAYER.radius, out)` (`shared/quests.ts`) for each vehicle on its storey
  with the eased `s`, and applies the result through its normal collision (never into a wall). `pushOut` prefers the
  side, so a rolling bus shoulders you aside rather than carrying you down the road. The server does not correct
  survivors; instead the vehicle never drives into one: a survivor (standing or down) within `ESCORT.clear` m ahead of
  its bumper in its lane stops it (`CROWDED`). Nobody can ride it or stand on its roof.
- _Zombies:_ they path on the grid as if it were not there. `Quests.update` then runs the same `pushOut` on every
  non-boss zombie on its storey each tick (skipped when the pushed spot is blocked), so they flow round it. An awake
  zombie within `ESCORT.block` m ahead of its bumper and `ESCORT.lane` m of its centre line stops it (`BLOCKED`).
  For this to work the lane must be wide: the validator requires every tile within one tile of the track to be open
  flat floor without props, from the parked tail of a convoy to the track's end, with all doors open, and again for
  each leg with that step's doors.
- _Spawns_ need nothing new: the director spawns round the team, and the team has to walk with the vehicle
  (`ESCORT.near`), so the fight moves up the road with it.
- A vehicle keeps its place between steps (it is parked wherever its last leg ended) and only ever moves forward.
- _In its way, survivors:_ nothing at or behind a car's back counts (it only drives forward: a survivor leaning on the
  tail is left behind; one between two cars of a convoy is in the way of the car behind). A survivor on their feet who
  just stands in its way stops it for `ESCORT.crowd` s in all (4; crossing the lane takes under a second), then it
  noses on at `ESCORT.crawl` in state `MOVING` and their own client's `pushOut` keeps them out of its box. It never
  moves into a survivor who is down, held or knocked flat. An Under-Bed holding somebody from under its prop is not a
  zombie on the road.
- **Parking without an escort (`Step.park`).** A step of any kind may carry `park: { vehicle, to }` (builder:
  `StepOpts.park: [vehicle, trackPoint]`): when that step completes, the vehicle is simply standing with its lead car
  `to` metres along its track, further on than it was. Nobody escorts it and it is not seen driving: the server sets
  its place and the next snapshot's `vh` carries it (no event, no new wire field); `Ch5View.vehicles` snaps any move made while the
  vehicle is not `MOVING`, so a park of any length is a snap. If a survivor stands where its cars will be, it appears the
  first tick nobody does (nobody is ever inside one). `vehicleAt(steps, vehicle, done)` (`shared/level.ts`) is where a
  vehicle stands with steps `[0, done)` complete, the furthest of its completed legs and parks: `Quests.reset` uses it,
  so a checkpoint restart, a room begun at a checkpoint and a dev jump past the step all have it parked there, and a
  restart from before the step has it back where it was. Nothing is stored in `Checkpoint`. A later `escort` leg of
  that vehicle starts from the parked spot, but not the very next step: the validator rejects a `park` on step k with an
  escort of the same vehicle on step k + 1 (the park may still be waiting for its spot to clear). The track it skips over need not be a clear lane (it may cross props,
  doors, anything on its storey); where it stands must be.

**A rooted survivor** (the Under-Bed's victim) is a pinned survivor: `Player.pinned` = the Under-Bed's id, through the
ordinary `BossHost.grab` / `unpin` and `'pin'` / `'unpin'`. Everything a pin already does applies: the server ignores
their position updates (they stay where they stand), `'u'`, `'h'`, `'r'`, `'m'` are refused, a mounted gun is let go,
burst rooms wait, the director counts them as engaged, the hold drops if they go down or the zombie is stunned or dies.
What differs, because the holder `isRooter`: `PSTATUS.ROOTED` is set; `onFire` takes any weapon at any target (throws
and launchers too); `onShove` works; a teammate's shove on _them_ frees them (as for a lasso). On the client every pin
gate reads `me.pinned && !rooted()`: no walking or jumping, but free aim, fire, reload, switch and shove. A rooted
survivor is not moved, so no catch-up grace is applied on release.

**A carrying survivor**: the server's `Quests.held` map (survivor id to pickup id), shown as `PSTATUS.CARRY`. The
client follows the status bit, not the events: on the bit rising it forces the sidearm out and refuses other weapons,
scoping and mounts, and walks at `CARRY.move` (`CARRY.soloMove` alone); on it falling it restores the weapon. `'cy'`
drives only looks, sounds and feed lines. The server refuses any `'f'` that is not the sidearm's while carrying. The
item is dropped where they stand when they send `'dr'`, take a hit of `CARRY.dropDmg` or more (not on a survivor who is
alone, `CARRY.soloKeep`), go down, die, are grabbed, are knocked flat or leave; it is delivered the tick they stand in
the delivery area. An item belongs to the step: when another step begins, whatever is held or dropped goes home.

**Solo fallbacks.** Split: the LIVE window is `SPLIT.soloWindow` (30 s) instead of `SPLIT.window` (6 s) when
`players.size === 1`, so one survivor throws one switch and runs to the other. Carry: a survivor alone keeps the item
through hits (they drop it only when downed, held or knocked) and walks faster with it (`CARRY.soloMove`); the count is
not reduced, and a Big Hold On's carry gate still wants its drum. Under-Bed: its victim frees themselves with
`UNDERBED.breakDmg` (80) of their own fire, alone or not; `UNDERBED.soloBreak` is there for the specials agent's
solo timeout. "Alone" is the room's player count, as everywhere else (bench bots in the Testing Room count).

**Checkpoints and restarts.** Nothing new is stored in `Checkpoint`.

- `checkpointFor(step)` marks as taken: the items of every `carry` step up to it, the items of every hold with carry
  gates up to it, and both switches of every `split` step up to it (besides what it already did for `use` and
  `collect`). `completeStep` keeps `obj` and `item` pickups taken across a checkpoint as before, which covers delivered
  items and thrown switches.
- `Quests.reset(done)` (called from `Room.reset` and the dev jump with the step the attempt resumes at) parks every
  vehicle at `vehicleAt(steps, id, done)` (the furthest end of its escort legs and parks before `done`, else 0), sends every undelivered item home and
  idles the switches. A wipe in the middle of an escort leg restarts the leg from where it began; in the middle of a
  carry or a split, from nothing done (delivered items of an unfinished carry step are not kept).
- `Level.doorsAfter` includes `Step.bossOpens` of completed steps. A restart into a boss step brings the boss again
  with its door shut.

## 6. Server hooks

### Quests: `server/quests.ts`

`Room` owns the step list and calls in; `Quests` owns the inside of an `escort`, `carry` or `split` step and of a
hold's carry gates.

```ts
interface QuestHost {
  // implemented by Room
  readonly time: number;
  readonly L: Level;
  readonly doors: number;
  readonly players: Map<number, Player>;
  readonly zombies: Map<number, Zombie>;
  readonly events: GameEvent[];
  readonly activeStep: Step | undefined; // the step in play
  readonly holding: boolean; // a holdout's timer is running
  standing(): Player[];
  benched(p): boolean;
  isTaken(id): boolean;
  take(id): void; // Room.taken
  finishStep(): void; // Room.completeStep: doors, checkpoint, next step
  useMul(p): number; // ESPRESSO.use while buzzing, else 1
}
class Quests {
  delivered: number; // items delivered this step (added to qc; HoldGate.carry reads it)
  reset(done: number): void; // Room.reset, debugJump
  begin(s: Step): void; // Room.beginStep, every step
  done(s: Step): void; // Room.completeStep, every step: Step.park
  update(dt: number): void; // every tick in play, before Room.updateQuest
  use(p, id): boolean; // 'u': true if it was a carry item or a split switch (dealt with)
  drop(p): void; // 'dr'; Room calls it on grab, knockdown, down, death, leaving
  hurt(p, dmg): void; // Room.damagePlayer, non-quiet hits, after armour
  carrying(p): boolean; // PSTATUS.CARRY; combat's sidearm rule
  snap(): number[] | undefined; // SnapMsg.qx
  vh(): number[] | undefined; // SnapMsg.vh
  catchUp(): GameEvent[]; // a late joiner's 'cy' events
  at(vehicle): number;
  itemState(id): number; // for scripts and the Testing Room
}
```

`Player.using` / `useAt` hold the last `'hu'`. A hold with carry gates: `Room.gateHolds` passes a gate with `carry`
when `quests.delivered >= g.carry`; items can be carried from the moment the hold starts, into any carry gate's area.

### The Snorer: `server/bosses/snorer.ts`

An ordinary `BossDef` (registered in `server/bosses/index.ts`). `BossHost` gains:

- `arena(z): { at, yaw, spots } | null`: where the step put this boss (`Step.bossAt`, `bossYaw`, `bossSpots`, each
  settled on open floor), or null if it came any other way (dev spawn, Testing Room `spawn`). Set before `spawn` runs.
- `alert(x, y, z, radius)`: wake dormant zombies there, as gunfire does.

How he blocks: the map puts a door of kind `'boss'` across the tunnel mouth where he lies (`b.door(x0, z0, x1, z1,
'boss')`) and names it in the step's `bossOpens`. A shut door blocks survivors, zombies, shots and sight like any
other; the client draws nothing for it (his body is the door). `Room.bossDown` opens every `bossOpens` door with a
`'door'` event the moment the step's boss dies (once none of its kind is left). The step itself is whatever the map
needs: in the brief it is the part's final `gather`, whose area lies behind him. The validator treats `bossOpens`
doors as open when it checks that step's reachability, errors if one is not a `'boss'` door or is also in `opens`.
The module ends the fight by dying: by killing itself at the end of his `SNORER.rolls`-th choke
(`h.damageZombie(z, z.hp, null, false)`), or at 0 health in that last choke. His health is gated by phase (`SNORER`,
`floorOf`): not below two thirds of what he came with until his first roll, one third until his second, `lastFloor`
until the third bubble has popped, so every fight has three pops and two rolls at any team size. `BossDef.dying`
(optional; only the Snorer has one) runs just before the room pushes `'zdie'`: his `SNORE_OFF` is sent there, so
clients still have the zombie when it arrives.

### Module-driven specials: `server/specials/`

`server/specials/index.ts` is a second registry of `BossDef` modules, for specials (`specialDef(type)`). `Room` looks a
zombie's module up as `bossDef(type) ?? specialDef(type)`. For a special's module: health stays the `ZTYPES` row x the
difficulty's special health; `tick` replaces the whole state machine (dormancy, lures and targeting are the module's
business; a dormant one still ticks); `damage`, `died`, `released` and `frozen` work as for a boss; a survivor's shove
calls `shovedSpecial(z, p, h): boolean` (true = dealt with, no stagger or shove damage). `Zombie.keep` exempts one from
straggler culling. A hiding Under-Bed is `dormant` (no special slot, not counted by the director) and `keep`.

`server/specials/hiders.ts` decides which `Hide` spots hold an Under-Bed each attempt and when one is put in:

```ts
interface HiderHost {
  readonly L: Level;
  readonly players: Map<number, Player>;
  standing(): Player[];
  readonly campaignPos: number;
  spawn(type, x, y, z): Zombie;
}
class Hiders {
  reset(): void;
  update(dt): void;
  place(id): Zombie | null;
}
```

`Room.reset` and the dev jump call `reset`; `update` runs every tick except in the Testing Room; `place` is the
Testing Room's `trigger hide`. `hideAt(z, hide)` (`underbed.ts`) puts a spawned Under-Bed under a spot.

### In `room.ts` / `combat.ts` (specials agent)

Everything above is wired. The hook sites, for reference: `reset`, `debugJump`, `beginStep`, `completeStep` (the
Testing Room returns to step 0), `onMessage` (`'hu'`, `'dr'`, Espresso in `'h'`), `onUse` (quests first, before the
reach check), `checkpointFor`, `gateHolds`, `damagePlayer`, `grab`, `knockdown`, `killPlayer`, `removePlayer`,
`addPlayer` (late events), `updatePlayers` (buzz timer, revive x `useMul`), `statusOf`, `spawnStepBoss` (arena, yaw),
`damageZombie` then `bossDown`, `cullStragglers`, `advance`, `snapshot`, `win`; in `combat.ts` `onFire` (rooted, carry,
helmet), `pierceHits` (helmet), `onShove` (rooted, `shoveSpecial`, a rooted teammate). `server/traps.ts` picks the feed
line by `Trap.skin`.

## 7. Map data and the builder API (`shared/level.ts`)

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
bossFace?: MountDir; bossSpots?: ([x, z] | [x, z, storey])[]; bossOpens?: number[]
door(x0, z0, x1, z1, 'boss'): number
// Daylight
theme: { time: 'day', ... }
```

- `vehicle`: `cars` front to back (`'bus'`, `'truck'`; a convoy is `['bus', 'truck', 'truck']`; sizes in
  `VEHICLES`), on the storey being authored. `track` in tile coordinates, fractions allowed (12.5 is a tile's middle),
  two or more points, any angles. It is parked with its lead car's middle on `track[0]`; a convoy's other cars stand
  behind that, on the line of the first segment (leave them room). `speed` defaults to `ESCORT.speed`. One vehicle, one
  track for the whole map.
- `escort(vehicle, to, o)`: a leg from where the vehicle is to track point `to` (an index into `track`; each escort
  step of a vehicle must go further than the last). `Step.vehicle`, `Step.from`, `Step.to` (metres). The waypoint
  follows the vehicle. ch5a has two legs of the bus on one track; ch5b one leg of the convoy.
- `park: [vehicle, to]` on any step (`Step.park = { vehicle, to: metres }`): see section 5. `to` is an index into the
  track, past where the vehicle is once that step is done (on an `escort` step: past its own leg's end), so the track
  must run on to the parking spot. The validator checks the lane only where the vehicle stands or drives: its parked
  spot at the start, each escort leg (tail to nose), and each park's footprint (with all doors open, and with the
  doors as that step leaves them); it errors on a park that is not further on or is past the track's end. ch5b: the
  convoy's track runs on from the weigh scale to the toll plaza, and `b.gather(tollOffice, { ..., park: [convoy, N] })`
  has it standing at the pumps when the team comes out, instead of a second static bus.
- `carry(group, deliver, o)`: every item of `group` (place them first; look `'drum'`) into `deliver`, a tile rect
  (`lv` = storey). `Step.area` is the delivery area, `Step.count` the number. The HUD count is appended by the client.
- `HoldGate.carry`: in place of `items` / `secs`: that many of the step's items delivered into the gate's `area` in
  all (so two gates are `carry: 1` then `carry: 2`). The step needs `group`.
- `split(a, b, o)`: `Step.pair`. The validator warns if the switches are fewer than `SPLIT_MIN_TILES` (17) path tiles
  apart: closer than that, one survivor can throw both inside the 6 s window.
- `hide(x, z, face)`: the prop on tile (x, z) must already be placed (a car, a van, a bed, a desk); the next tile
  toward `face` must be open flat floor. `Hide.x, z` is the spot just outside that side of the prop: where the slippers
  show, where the zombie stands (on open floor, so it can be seen, shot and reached). Not in a safe room. Author more
  spots than you want Under-Beds: about half are used each attempt (`UNDERBED.fill`), never two within `UNDERBED.gap` m.
- `securityAlarm`: placed and validated exactly as a nightlight (`Trap.kind` stays `'light'`, `Trap.skin = 'alarm'`).
  Every trap rule (`TRAP.light`, spacing, not in arenas or safe rooms) is unchanged.
- `bossFace` becomes `Step.bossYaw` (the boss is spawned facing it); `bossSpots` and `bossOpens` as in section 6.
- New data on `ChapterDef`: `vehicles: Vehicle[]`, `hides: Hide[]`. New `ItemLook` `'drum'`; new `Door` kind `'boss'`.
- `server/chapterdata.ts objectiveCells` (the director's "ahead" and the route): escort uses the leg's end, carry the
  delivery area, split the tiles round both switches.
- Looks only (the server ignores all three; chapters 1-4 use none): `WALL.SCRAP` (4), a wall kind for stacked car
  shells, set with `b.walls(x0, z0, x1, z1, WALL.SCRAP, height)` like any other kind (collision, sight and height as
  `WALL.ROCK`); `DecoKind` `'canopy'`, a free-standing roof, `b.deco('canopy', x, z, { x1, z1, y, color })` with (x, z)
  to (x1, z1) its footprint in tiles, `y` its underside in metres above the storey's floor, no collision; and
  `Door.look?: DoorLook` (`'tanker' | 'container' | 'flatbed'`) for a `'barricade'` door that stands for a vehicle,
  set with `b.door(x0, z0, x1, z1, 'barricade', label, { look: 'tanker' })` (the builder throws and the validator
  errors on any other door kind; absent = today's barricade).
- Not built (say if you need it): a per-area mix of commons (the brief's "Hardhats are thickest in the roadworks").
  Hardhats are a flat share of every common spawned in chapter 5.

## 8. Client (`client/src`)

- `ch5view.ts` `Ch5View` (renderer fills; keep signatures): `level(L)` (build the vehicles), `vehicles(vh)` (snapshot
  targets), `carS(id)` (eased metres along the track), `lead(id): CarPose | null`, `along(id)`, `escort(vehicle,
  state)`, `carry(item, state, pid, x, z, y)`, `heldBy(pid)`, `item(id)`, `carried`, `sw(index, state, pid)`,
  `swState(index)`, `step()`, `scope(on)`, `update(dt, frame)`, `clear()`, `dispose()`. Placeholders: tinted boxes of
  `VEHICLES` size, a jerry can for a drum.
- `bosses.ts` `BossView.fx`: placeholder bursts for BFX 40-47 and 50-53. `chibi.ts SPECIAL_LOOKS[18..20]`: the Snorer
  on the Brute's body, the Under-Bed on the Piggyback's (drawn sunk 0.95 m while its aux is not `OUT`), the Hardhat a
  walker. `shots.ts` and the Testing Room overlay already read `bossParts`, so the bubble (`BPART.BUBBLE`, live during
  `BACT.snorer.INHALE`) can be hit and seen.
- `world.ts`: `'boss'` doors are not drawn (they still get whatever `arch.ts` / `ground.ts` draw round a door cell);
  items show during a `carry` step and a hold with carry gates; both switches show during a `split`. `pickups.ts`:
  `espresso` uses the cocoa model, `drum` the jerry can. `viewmodel.ts`: the Stargazer uses the rifle. `traps.ts` /
  `trapgfx.ts`: the alarm skin is the nightlight tinted red. `atmo.ts`: `DAY_LOOK`.
- `audio.ts` (sound fills; placeholders reuse existing sounds): `at(y).escort(state, x, z)`, `at(y).carry(state, mine,
  x, z)`, `at(y).splitSwitch(state, mine, x, z)`, `espresso()`, `scope(on)`, `rooted(on)`, `nightChirp(x, z, skin?)`,
  `nightLullaby(x, z, skin?)`, `bossArrive(ZT.SNORER)`, `bossFx` cases for BFX 40-47 and 50-53; `setScene(ch)` gives any
  index above 3 chapter 4's bed.
- `hud.ts`: `quest(text | null, bad?, p?)` (a line under the objective, `p` fills a bar), `buzz(secs)`, `scope(on)`,
  `intro(chapterNo, ...)`; elements `#quest`, `#buzz`, `#scope`.
- `main.ts` (done): dispatches `'esc'`, `'cy'`, `'sw'`; reads `qx`, `vh` and the status bits; rooted, carry, espresso
  and scope rules; the `'hu'` hold (targets of kind `'hold'`) and `'dr'`; vehicle push-out; targets, waypoints
  (escort: the lead car; carry: the nearest undelivered item, or the area while carrying; split: the nearer switch not
  thrown) and the quest HUD line; `chapterNo` in the intro, lobby and end screen.
- Keys chosen for now: **right mouse** toggles the scope when the gun in hand has one (it still shoves otherwise; V
  always shoves), **C** also toggles; **X** puts down a carried item. No touch buttons yet.

## 9. What each phase 2 agent must build

**quests** (`server/quests.ts`, tuning in `shared/quests.ts`): make the three kinds good. Escort: acceleration and
stops that read well, sensible "near" and "in the way" tests for a convoy (today only the lead car is tested), what
happens when the way is blocked for a long time, zombies shouldered aside without piling up, the HUD's reason for a
stop per survivor if the ui agent asks for it. Carry: the drop rules (the design says a hit drops it, the brief only a
down; `CARRY.dropDmg` and `soloKeep` are yours to settle), where a dropped item may lie (not inside a prop or a
vehicle), delivery feedback, carry gates in the toll plaza hold. Split: the hold, the window, who may hold what, both
thrown by one survivor in a team. Keep the events and `qx` as listed, the solo fallbacks, and restarts
(`scripts/check-ch5.ts` must pass on the real maps).

**boss** (`server/bosses/snorer.ts`, `SNORER`): the gust (survivors within `gustRange` m and `gustWide` m of his line
pushed back at `push` m/s with `h.pull`, those with no cover at `knee` height knocked flat with `h.knockdown` and
`SNORE_BLOWN`), waking up to `wake` sleepers per exhale (`h.alert` or `h.spawnCommons`, `SNORE_WAKE`), the roll to the
next of `arena().spots` after each choke (`SNORE_ROLL`; move `z.x`, `z.z` yourself), rolling off after `rolls` rolls,
the dev-spawn fallback when `arena()` is null. Keep aux current; the bubble sphere (`PARTS`) must sit where the renderer
draws it. Ask the specials agent for `ZTYPES` row changes.

**specials (and kit)** (`server/specials/*`, `UNDERBED`, `room.ts`, `combat.ts`, `tuning.ts`, `constants.ts`): the
Under-Bed for real (the giggle tell `UB_GIGGLE`, `holdMax`, `soloBreak`, a first shot flushing it out, how it fights on
foot); `Hiders` pacing (by difficulty and team size, never placed in plain view, how many at once); Hardhat stats and
its share; `INTRO` positions; whether Under-Beds ever roam; the Stargazer's and the Espresso's numbers. You also own
`room.ts` for everyone: host additions other agents ask for, and the Testing Room.

**map A / map B** (`ch5a.ts`, `ch5b.ts`): the real maps from `docs/campaign2.md`, replacing the placeholders (keep
`META`'s fields). Each must pass `npm run check:maps`, `check:traps`, `check:bursts`, `check:gates`, `check:ch5` and,
after `npm run bake:cull 4` / `5`, `check:cull`. Lanes for vehicles three tiles wide and clear; switches far apart;
hide spots under props beside the route; `'boss'` door, `bossAt`, `bossFace`, `bossSpots` (the three lanes) and
`bossOpens` for the Snorer with cover cars staggered down the tunnel; security alarms where the brief has them; carry
gates on the toll plaza hold; Stargazer and Espresso pickups.

**renderer**: the bus and the truck (`Ch5View`, sized to `VEHICLES`), the drum at home, on a shoulder and dropped, the
switches' states, the Snorer lying down with his bubble on the `PARTS` sphere and the gust, the Under-Bed's slippers
under its prop (at `Hide.x, z`, matching `zedHitSpheres`) and its crawl out, the Hardhat, the Stargazer's model,
viewmodel and what the world looks like through the scope, the security alarm (a box with a blinking red lamp and a
sweeping red line over the same cone), the daylight look, teammates rooted, carrying, buzzing and scoped, what stands
in a `'boss'` door's cells. Re-bake the cull tables if the world builders change.

**sound**: every hook in section 8, the alarm skin's two beeps and its bell, the Snorer's snore keyed off `bossFx`,
the Under-Bed's giggle, day ambience for both maps (`setScene`).

**ui** (`main.ts`, `hud.ts`, `lobby.ts`, `touch.ts`): the escort line and its stop reasons (it says "bus" even for the
convoy today), the carrying state and drop prompt, the split's two switches and countdown, the rooted warning, the
Espresso timer, a real scope overlay, touch buttons for scope and drop, the lobby's chapter list with two parts and
"part 1 of 2" on the intro and end screens, carry-gate HUD in the toll plaza hold.

**story**: step text, radio lines, notes and labels for both maps in `docs/campaign2.md`; their zh-hant in `ch5a.ts`
and `ch5b.ts`; zh-hant for feed lines other agents add (they append to `shared.ts`; review them).

## 10. Testing

- **Testing Room** (`docs/testing-room.md`): two new bays. `quest`: a bus on a track, two drums and a delivery square,
  two switches; `quest escort|carry|split|off` begins that step for real (it ends back at "no objective").
  `hides`: a car and a bed with a hide spot each (`trigger hide 0|1` puts an Under-Bed under it) and a security alarm
  (trap 6). `spawn snorer|underbed|hardhat`, `trigger boss snorer corridor`, `give stargazer|espresso` work. `state`
  has `quest: { step, kind, qx, vh, delivered }` and each player's full `status`. Ids: `TEST_QUESTS`, `TEST_VEHICLE`,
  `TEST_HIDES`, `TEST_TRAPS.alarm` in `shared/testroom.ts`.
- **Scenarios** (`npm run test:scenarios`), one file per owner: `ch5-quests.ts` (`quest-escort`, `quest-carry`,
  `quest-split`), `ch5-snorer.ts` (`snorer-bubble`), `ch5-specials.ts` (`underbed-rooted-self-clear`,
  `underbed-teammate-shove`, `hardhat-no-headshot`, `kit-stargazer-espresso`, `trap-security-alarm`). Add one per
  feature you build; keep the existing ones passing or change them with the behaviour.
- **`npm run check:ch5`** (also part of `npm test`): one god-mode survivor plays ch5a and ch5b from start to win
  following whatever the map files say, then checks a restart from every checkpoint and a room begun at it, and the
  campaign order. It must keep passing as the maps are replaced.
- Dev server: `?debug&ch=4` / `?ch=5`, `__game.jump(n)` to a step, `?boss=snorer`, `?god&calm`.
