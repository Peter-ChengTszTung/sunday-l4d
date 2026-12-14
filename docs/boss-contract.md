# Signature bosses and module-driven specials

How signature bosses work and how to add one: the zombie types, the wire protocol they use, the server module
contract (`BossDef` / `BossHost`), how a chapter places one, the client side, and the checks. Module-driven specials
(the Under-Bed, the Tooth Fairy) use the same hooks; see the end of section 5. Chapter-specific additions are in
`docs/ch5-contract.md` (the Snorer, the Under-Bed) and `docs/ch6-contract.md` (Counting Sheep, the Tooth Fairy).
Original design: `docs/specials-review.zh-hant.html`, parts 2 and 3.

Where things live:

| What                                                 | File                                                                                   |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Ids, acts, flags, weak spots, `BFX`, per-boss tuning | `shared/bosses.ts` (`SNACKER`, `NURSE`, `PILLOW`, `BELL`, `SNORER`, `SHEEP` blocks)    |
| Stats (hp, speed, dmg, scale, radius, fat)           | `shared/constants.ts` `ZTYPES` rows 12-18 and 21                                       |
| Contract, registry, health, helpers                  | `server/bosses/types.ts`, `server/bosses/index.ts`, `server/bosses/kit.ts`             |
| One module per boss                                  | `server/bosses/{snacker,nurse,pillow,bell,snorer,sheep}.ts`                            |
| Module-driven specials                               | `server/specials/index.ts` (`underbed.ts`, `fairy.ts`; tuning in `shared/specials.ts`) |
| Rendering, models                                    | `client/src/bosses.ts` (`BossView`), `client/src/bossmodels.ts`, `client/src/chibi.ts` |
| Sound                                                | `client/src/audio.ts` (`bossArrive`, `bossFx`, `bossWindup`, ...)                      |

Run `npm run typecheck && npm test` (which includes `scripts/check-bosses.ts`) and `npm run test:scenarios`. After any
wire change, ask for a `netcode-reviewer` pass. Bosses never touch `server/room.ts` or `server/combat.ts`: everything
goes through `BossHost`; if a capability is missing, add it to `BossHost` (implemented by `Room`).

## 1. Zombie types

Stats live in `shared/constants.ts` `ZTYPES` (`hp` is for 4 survivors on Normal). Current values:

| ZT            | id        | Name             | Chapter | hp    | speed | dmg (attack)                        | scale / radius |
| ------------- | --------- | ---------------- | ------- | ----- | ----- | ----------------------------------- | -------------- |
| 12 `SNACKER`  | `snacker` | Midnight Snacker | ch1     | 7500  | 4.0   | 20 slap                             | 2.0 / 0.8      |
| 13 `NURSE`    | `nurse`   | Night Nurse      | ch2     | 5400  | 4.6   | 15 (30 enraged: `NURSE.enragedDmg`) | 1.9 / 0.7      |
| 14 `PILLOW_L` | `pillowL` | Pillow Pile      | ch3     | 4200  | 3.6   | 25 crush                            | 2.2 / 0.85     |
| 15 `PILLOW_M` | `pillowM` | Pillow Pile      |         | 2100  | 4.4   | 25                                  | 1.6 / 0.62     |
| 16 `PILLOW_S` | `pillowS` | Pillow Pile      |         | 1050  | 5.2   | 25                                  | 1.15 / 0.45    |
| 17 `BELL`     | `bell`    | Bell Ringer      | ch4     | 12000 | 4.4   | 30 sweep                            | 2.3 / 0.85     |
| 18 `SNORER`   | `snorer`  | Snorer           | ch5a    | 9000  | 0     | none (the gust)                     | 2.4 / 1.3      |
| 21 `SHEEP`    | `sheep`   | Counting Sheep   | ch6b    | 1050  | 5.0   | 15                                  | 1.15 / 0.48    |

- The Pillow Pile is three types, one per size; its module splits it (spawns two of the next size, removes itself).
- `ZombieDef.boss: true` on these and the Brute; `ZombieDef.fat` sets body hit-sphere girth; `noHead` (the Snorer)
  makes `headMult` 1.
- Helpers (`shared/constants.ts`): `isBoss(type)` (Brute and signature bosses), `isSignature(type)` (bosses other than
  the Brute), `isPillow(type)`. `shared/bosses.ts`: `BossId`, `BOSS_TYPE`, `BOSS_IDS`, `bossIdOf(type)`.
- What `isBoss` means everywhere: no shove or swing stagger (shoves call `BossDef.shoved` instead and deal no damage),
  stops piercing rounds (client and server), `melee.brute` x swing damage, 1.25 x headshots, no director special slot
  (`SLOTTED` in `server/tuning.ts`), never culled, anchored (not pushed by separation), follows the horde focus,
  darkens traps while up, pauses the mob timer while up.
- Health: `server/bosses/index.ts` `bossHp(type, fighting, diff, share)` = ZTYPES hp x `BRUTE_HP[n-1] / BRUTE_HP[3]` x
  difficulty `bruteHp` x share. Applied automatically at spawn; modules use `h.hp(type, share)`.
- Bosses never spawn at random: they are not in `pickSpecial`, burst rooms, `DIRECTOR.uncommon` or `INTRO`. They come
  only from `Step.boss` (section 5), the dev spawn, or the Testing Room (section 7).

## 2. Wire protocol (`shared/protocol.ts`)

### Snapshot fields

- `PlayerSnap[16]` status: `PSTATUS` bits (`shared/constants.ts`); the boss-related ones are `KNOCKED 1`, `SHEET 2`,
  `SWALLOWED 4` (chapters 5 and 6 add `ROOTED 8`, `BUZZ 16`, `CARRY 32`, `RIDE 64`).
- `PlayerSnap[11]` anim: echoes the `'p'` message's `a` bits (`ANIM`; `TORCH = 1` is the one the Weeper reads).
- `ZombieSnap[7]` aux (optional, absent = 0): a boss's act and flags, `packAux(act, flags) = (act & 15) + 16 * flags`
  (read with `auxAct`, `auxFlags`). Sent at once when it changes (like a state change). The server's `Zombie.aux` must
  be current every tick: client hitscan reads weak spots from it. Module specials pack their own (`UBACT`,
  `packTfAux` in `shared/specials.ts`).

### Client to server

- `'p'`: `a` = `ANIM` bits. Optional `mv: [x, z]`: while held (pinned), the way the movement keys push, in world
  space, each -1..1. Stored as `Player.mvx`, `Player.mvz` (0 when absent, not held, or stale).
- `'f'`: `h` is `HitClaim[]`: `[zid, body, head]`, or `[zid, hits, 0, part]` for a boss weak spot (`BPART`). One shot
  may name the same zombie twice (body and a part). The server turns a part that is not live
  (`partLive(type, aux, part)`) into plain body.
- `'dbgz'` (dev servers): spawning a signature boss with it runs its module's `spawn` and sends `'boss'`.

### Events (field order exactly as listed)

| Event    | Fields                                | Sent by                     | Meaning                                                                      |
| -------- | ------------------------------------- | --------------------------- | ---------------------------------------------------------------------------- |
| `feat`   | `feat, pid, zid`                      | room / combat               | kill-feed feat (`FEAT`: `DEADSTOP 0`, `SKEET 1`, `LEVELED 2`, `CROWN 3`)     |
| `kd`     | `pid, secs`                           | `Room.knockdown`            | knocked flat for secs (0 = up early); the push comes as a `'kb'`             |
| `sheet`  | `pid, secs, by`                       | `Room.sheet`, `clearSheet`  | sheet on for secs; 0 = off, `by` = teammate who shoved it off (0 = wore off) |
| `pull`   | `pid, x, z, speed, secs`              | `Room.pull`                 | client drags itself toward (x, z) at speed for secs; secs 0 = stop           |
| `heave`  | `zid, secs`                           | room (Brute)                | Brute rips up debris, throws in secs                                         |
| `debris` | `zid, x0, y0, z0, x1, y1, z1, flight` | room (Brute)                | debris arc; y0 absolute launch height, y1 floor height at landing            |
| `crash`  | `x, z, y, r`                          | room (Brute)                | debris landed; r = hit radius                                                |
| `boss`   | `type, zid`                           | room (Step.boss, dev spawn) | a signature boss arrived (also replayed to late joiners)                     |
| `bfx`    | `zid, fx, x, y, z, a, b`              | modules (`h.fx`)            | boss / module-special effect, `BFX` table below                              |
| `sizzle` | `pid, dmg, ramp?`                     | room (Drooler)              | `ramp` 0..1 = how far the puddle damage has ramped                           |

Existing events reused: `'pin'` / `'unpin'` for the swallow (the Snacker is the pinner) and the Under-Bed's grab,
`'kb'` for knockback, `'msg'` for feed lines, `'door'` for `Step.bossOpens`.

### `BFX` (`shared/bosses.ts`): `['bfx', zid, fx, x, y, z, a, b]`

Values are rounded to 0.01 on the wire. Both `BossView.fx` and `audio.ts` `bossFx` get every one (`mine` = `a` is your
id). The doc comment on each `BFX` entry is the authority; summary:

| fx            | id    | at (x, y, z)               | a                          | b                                             |
| ------------- | ----- | -------------------------- | -------------------------- | --------------------------------------------- |
| INHALE_WINDUP | 1     | Snacker                    | windup s                   | facing yaw (cone axis)                        |
| INHALE        | 2     | Snacker                    | pull s                     | facing yaw                                    |
| SWALLOW       | 3     | Snacker                    | victim pid                 | 0                                             |
| SPIT          | 4     | where they land            | victim pid                 | 1 = broken out (Snacker stunned), 0 = time up |
| BELLY_HIT     | 5     | belly                      | shooter pid                | 0..1 progress to `bellyBreak`                 |
| SLAP          | 6     | Snacker                    | victim pid                 | 0                                             |
| TUCK          | 10    | the corpse                 | s until it stands          | 0                                             |
| TUCK_RISE     | 11    | the corpse                 | new zombie id              | 0                                             |
| SHEET_THROW   | 12    | target's spot at the throw | target pid                 | flight s                                      |
| BAG_POP       | 13    | the bag                    | bag index 0..2             | bags left                                     |
| ENRAGE        | 14    | Nurse                      | 0                          | 0                                             |
| SPLIT         | 20    | the pile                   | ZT type that split         | how many pieces                               |
| CRUSH         | 21    | the pile                   | victim pid                 | 0                                             |
| RELEASE       | 22    | the pile                   | commons released           | 0                                             |
| FEATHERS      | 23    | pile middle (y absolute)   | shooter pid                | 1 = fire/blast                                |
| BELL_RAISE    | 30    | Ringer                     | telegraph s                | 0                                             |
| BELL_SLAM     | 31    | ring centre                | ring speed m/s             | ring max radius m                             |
| BELL_JAM      | 32    | Ringer                     | jam s                      | 0                                             |
| BELL_UNJAM    | 33    | Ringer                     | 0                          | 0                                             |
| CLAPPER_HIT   | 34    | clapper                    | shooter pid                | 0..1 progress to `jamDmg`                     |
| SWEEP         | 35    | Ringer                     | victim pid                 | 0                                             |
| SUMMON        | 36    | Ringer                     | walkers called             | 0                                             |
| SNORE\_\*     | 40-47 | Snorer                     | see `docs/ch5-contract.md` |                                               |
| UB\_\*        | 50-53 | Under-Bed (special)        | see `docs/ch5-contract.md` |                                               |
| SHEEP\_\*     | 60-63 | Counting Sheep             | see `docs/ch6-contract.md` |                                               |
| TF\_\*        | 70-72 | Tooth Fairy (special)      | see `docs/ch6-contract.md` |                                               |

## 3. Acts, flags and weak spots (`shared/bosses.ts`)

- `BACT` per boss: `snacker` `IDLE 0, INHALE_WINDUP 1, INHALE 2, CHEW 3`; `nurse` `IDLE 0, TUCK 1, THROW_WINDUP 2`;
  `pillow` `IDLE 0`; `bell` `IDLE 0, RAISE 1, JAMMED 2`; `snorer` `REST 0, EXHALE 1, INHALE 2, CHOKE 3, ROLL 4`;
  `sheep` `PATROL 0, WINDUP 1, POUNCE 2, CHARGE 3, RECOVER 4`.
- `BFLAG`: `SNACKER_FULL 1` (someone inside), `NURSE_BAG0 1` (bag i popped = bit `1 << i`), `NURSE_ENRAGED 8`,
  `SHEEP_LIT 16` (the sheep's number 1..9 is the low 4 flag bits: `sheepNum`, `sheepLit`).
- `BPART`: `NONE 0, BELLY 1, BAG0 2, BAG1 3, BAG2 4, CLAPPER 5, BUBBLE 6`.
- Live rules (`partOn`, used by client and server): belly while `SNACKER_FULL`; bag i while its bit is clear (all three
  live at aux 0); clapper while act is `bell.RAISE`; bubble while act is `snorer.INHALE`. Counting Sheep has no part:
  the lit sheep takes full damage, the others are scaled down in its module.
- Geometry: `PARTS` rows are spheres in the boss's frame (`f` forward, `r` right, `y` up, `rad`) in model units,
  multiplied by the type's scale at load. `bossParts(type, aux)` lists the live ones (a shared scratch list);
  `partWorld` places one. `client/src/bossmodels.ts` places the belly, bags, clapper and bubble from these spheres, so
  tuning a sphere moves the model with it.
- `z.st` keeps using `ZSTATE` for the body pose (RUN, ATTACK, WINDUP, STAGGER, PIN while swallowing...); the
  boss-specific part goes in aux.

## 4. Server modules (`server/bosses/types.ts`)

A module exports a `BossDef` and is listed in `server/bosses/index.ts` (`bossDef(type)`). Read the doc comments in
`types.ts`; in short:

```ts
interface BossDef {
  readonly types: readonly number[]; // ZT ids it drives
  readonly swallows?: boolean; // a survivor it holds may fire only at it (sets PSTATUS.SWALLOWED)
  shovedSpecial?(z, p, h): boolean; // module specials only: true = shove dealt with
  spawn(z, h, parent: Zombie | null): void; // hp already set; set z.bs (your state)
  tick(z, h, dt): void; // every tick unless stunned; owns movement, attacks, z.st, z.aux
  damage?(z, dmg, hit: HitInfo, by, h): number; // return the hp to remove (0 = none)
  dying?(z, by, h): void; // before 'zdie' (the Snorer's SNORE_OFF)
  died?(z, by, h): void; // after removal and 'zdie'
  shoved?(z, p, h): void; // a survivor's shove reached it
  reviveMul?(z): number; // revive speed x for everyone while alive (0 = no revives)
  released?(z, p, h): void; // it no longer holds p, for any reason
  frozen?(z, h): void; // Testing Room AI freeze: instead of tick (finish a pending split only)
}
```

`HitInfo` (`server/types.ts`): `{ kind: 'bullet' | 'melee' | 'shove' | 'blast' | 'fire' | 'other', part, sx, sz, inside, w }`.
`sx, sz` is the source (shooter, blast centre, fire patch); `inside` = shot from inside this zombie; `w` = weapon index
(-1 = none). `Room.hitInfo` fills defaults; every survivor-caused `damageZombie` call passes its kind.

Stun is generic: set `z.stun` (and `z.vx`, `z.vz` for a slide); the room counts it down, sets `z.st = STAGGER` and
skips `tick` meanwhile. A stun also drops any pin.

`BossHost` (implemented by `Room`):

| Group             | Members                                                                                                                                                                                                                            |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| state             | `time, L, doors, players, zombies, events, difficulty`                                                                                                                                                                             |
| who/where         | `standing()`, `fighting()`, `sight(ax,ay,az,bx,by,bz)` (eye to eye from floor heights), `los(...)` (absolute points), `pathTiles(a, b, max)` (bounded BFS, INF past max), `target(z)`, `candidates(z)`, `benched(p)`, `helpers(p)` |
| moving            | `chase(z, dt, mult?, target?)` (the usual pursuit; returns the target), `moveBy(z, dx, dz)`, `face(z, x, z)`, `flee(z, dt, mult?)`                                                                                                 |
| spawning          | `spawn(type, x, y, z, parent?)`, `spawnCommons(n, x, y, z, parent?)`, `miniHorde(size, x, y, z)`, `remove(z)` (no death), `alert(x, y, z, radius)`                                                                                 |
| hurting survivors | `damagePlayer(p, dmg, sx, sz, quiet?)`, `knockdown(p, secs, sx, sz, push?)`, `knockback(p, vx, vz)`, `pull(p, x, z, speed, secs)`, `sheet(p, secs)`, `riding(p)`                                                                   |
| holding           | `grab(z, p)`, `unpin(p)`, `hold(p, x, y, z)`                                                                                                                                                                                       |
| other zombies     | `damageZombie(z, dmg, by, head, hit?)`, `stagger(z, secs, vx, vz)`, `corpses()`, `takeCorpse(c)`                                                                                                                                   |
| other             | `bumpIntensity(p, v)`, `fx(z, fx, x, y, z, a?, b?)`, `msg(text)`, `hp(type, share?)`, `arena(z)`, `openSpot(x, y, z)`, `dropLoot(kind, x, y, z)`                                                                                   |

`server/bosses/kit.ts`: `state<T>(z)` (typed `z.bs`) and `meleeTick(z, h, dt, dmg?, kb?)` (chase and swing).

Holding rules (swallow): `h.grab(z, p)` sets `p.pinned = z.id`, `z.st = PIN`, `z.target = p.id`, `z.pinT = 0`. Keep
`z.st === PIN` and `z.target` while holding, and call `h.hold(p, ...)` every tick. The room lets go (and calls
`released`) when z leaves PIN, changes target, is stunned, dies or is removed, or p goes down.

Corpses: the room records recent common deaths (`{ type, x, y, z, t }`); `takeCorpse` claims one (the Nurse's tuck).

Feed lines sent with `h.msg` are English; add the zh-hant template to `client/src/locales/zh-hant/shared.ts`
(`npm run check:i18n`).

### Module-driven specials (`server/specials/`)

`server/specials/index.ts` is a second registry of `BossDef` modules (`specialDef(type)`); the room looks a zombie up
as `bossDef(type) ?? specialDef(type)`. Differences from a boss: health is the ZTYPES row x the difficulty's special
health, it takes a director special slot while awake, and shoves reach it as `shovedSpecial`. Today: `underbed.ts`
(with `hiders.ts`, `HiderHost`) and `fairy.ts`. Details in the chapter docs.

## 5. Placing a boss in a chapter (`shared/level.ts`)

```ts
Step.boss?: BossId            // 'snacker' | 'nurse' | 'pillow' | 'bell' | 'snorer' | 'sheep'
Step.bossAt?: Vec2            // metres; y = floor height
Step.bossYaw?, bossSpots?, bossOpens?   // arena (BossHost.arena) and doors its death opens
StepOpts.boss?: BossId
StepOpts.bossAt?: [x, z] | [x, z, storey]   // tile coordinates, like `at`
StepOpts.bossFace?, bossSpots?, bossOpens?
```

When the step begins the room queues the boss (`pendingBoss`) and spawns it as soon as it fits (`spawnStepBoss`): at
`bossAt` (nearest open tile), else hidden `DIRECTOR.boss.spawn` (12..24) path tiles ahead like the Brute. Once per
attempt; skipped if one of that type is already up. Sends `['boss', type, zid]`. The validator warns on `boss` with
`brute` on the same step and on two boss steps in a chapter, and errors if `bossAt` / `bossSpots` are not open floor,
if a `bossOpens` door is not a `'boss'`, `'fence'` or `'shutter'` door or is also in `opens`, or if
`bossFace` / `bossSpots` / `bossOpens` are given without `boss`.

Placed today: Snacker ch1, Nurse ch2, Pillow Pile ch3, Bell Ringer ch4, Snorer ch5a, Counting Sheep ch6b.

## 6. Client (`client/src`)

- `bosses.ts` `BossView`: `arrive(type, zid)`, `fx(zid, fx, x, y, z, a, b)`, `knockdown(pid, secs)`,
  `sheet(pid, secs, by)`, `pull(pid, x, z, speed, secs)`, `heave(zid, secs)`, `debris(...)`, `crash(x, z, y, r)`,
  `sizzle(pid, ramp)`, `localHit(zed, part, point)` (your own shot landed), `update(dt, frame)` once a frame after the
  remotes, `clear()` on reset.
- `bossmodels.ts`: each boss's geometry on the shared six-part chibi rig (one mesh each, instanced with the horde);
  `chibi.ts` `SPECIAL_LOOKS` picks it by type.
- `audio.ts`: `bossArrive(type)`, `at(y).bossFx(fx, type, x, z, mine, a, b)`, `at(y).bossWindup(type, x, z)` (from
  `remotes.ts` on `ZSTATE.WINDUP`), `knockdown()`, `sheet(on)`, `feat(kind, mine)`, `at(y).heave(x, z)`,
  `at(y).crash(x, z)`, `pulled(secs)`; boss voices in `special()`, death pops in `pop()`.
- `main.ts`: dispatches every event above; status bits (`me.status`, knocked = no input and low camera, sheet =
  `SHEET_MOVE` x speed, swallowed = fire and swing claim the captor as `[id, n, 0, BPART.BELLY]`); sends the torch bit
  and `mv`; reload and weapon switch blocked while pinned (reload allowed while swallowed) or knocked. Banners
  (translated) for arrival, swallow, knocked, sheet, debris warning, feats.
- `remotes.ts`: `Zed.aux`, `Mate.status`, `Mate.anim`; swallowed teammates are not drawn, knocked ones pose `down`.
- `shots.ts`: `castShot` tests live weak spots (`ShotHit.part`); any boss stops a bullet.

## 7. Adding a boss, and testing

1. Append a `ZTYPES` row (`boss: true`) and a `ZT` id in `shared/constants.ts` (never renumber).
2. In `shared/bosses.ts`: add it to `BossId` / `BOSS_TYPE` / `bossIdOf`, its `BACT` acts, any `BFLAG` bits, `PARTS`
   and a `partOn` case for weak spots, its `BFX` ids (next free block of ten) and a tuning block.
3. Write `server/bosses/<id>.ts` exporting a `BossDef`; register it in `server/bosses/index.ts`.
4. Client: model in `bossmodels.ts` / `chibi.ts`, `BossView.fx` cases, `audio.ts` `bossArrive` / `bossFx` cases,
   arrival banner and feed-line translations. Mirror anything it does to survivors on remote chibis.
5. Place it with `boss:` on a chapter step; add a scenario and extend `scripts/check-bosses.ts`.

Testing:

- **Testing Room** (`docs/testing-room.md`): lobby **TESTING ROOM** or `?testroom` on the dev server; console
  `/trigger boss bell cover`, `spawn <id> <bay>`, bots for rescues, `window.__test` for browser agents. Push cones,
  rings and segments for the overlay with `debugShape(h, ...)` (`server/sandbox.ts`; a no-op outside a Testing Room
  with `overlay on`). Add a scenario per behaviour in `scripts/scenarios/` (one file, default export;
  `npm run test:scenarios`). Existing: `bosses.ts` (`step-boss-<id>`), `chapter-bosses.ts`
  (`chapter-boss-<id>`), `bell.ts`, `nurse.ts`, `pillow.ts`, `snacker.ts`, `ch5-snorer.ts`, `ch6-sheep.ts`.
- Dev server (`npm run dev`), client with `?debug`: `?boss=snacker` (any `BossId`) spawns that boss 9 m in front of
  you after joining. Console: `__game.boss('bell')`, `__game.boss(ZT_ID, ahead)`, `__game.spawn(zt, x, z)`.
  `?god&calm` keeps you alive and clears director zombies (dev-spawned bosses and their children stay).
- `npm run check:bosses` (part of `npm test`): headless checks of spawn and health, weak-spot claims, knockdown, sheet,
  swallow and firing from inside, revive gating, `Step.boss`, `pathTiles`. It swaps hooks on the modules for some
  checks, so keep hooks as plain properties.
