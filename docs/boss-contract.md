# Boss and specials contract (phase 1)

This is the shared contract for the phase 2 agents building the specials rework and the four signature bosses
(spec: `docs/specials-review.zh-hant.html`, parts 2 and 3). Phase 1 landed the plumbing, placeholder behaviour
and visuals, and the checks. Read this before touching anything; change the contract only by agreement.

Run `npm run typecheck && npm test` (the test runs `scripts/smoke.ts` and `scripts/check-bosses.ts`). After any wire change, ask for a
`netcode-reviewer` pass.

## 1. File ownership

| Agent                   | Owns (may edit)                                                                                                                                                                            | Must not edit                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| specials                | `server/room.ts`, `server/combat.ts`, `server/tuning.ts`, the specials blocks in `shared/constants.ts` (CHARGER, DROOLER, ALARM, SNATCHER, PIGGY, WEEPER, LEAPER tuning, ZTYPES rows 0-11) | `server/bosses/*`, `shared/bosses.ts`, client files |
| boss A (Snacker, Nurse) | `server/bosses/snacker.ts`, `server/bosses/nurse.ts`; in `shared/bosses.ts` the `SNACKER` and `NURSE` blocks and their `PARTS` rows; ZTYPES rows `snacker`, `nurse` (stats only)           | `room.ts`, `combat.ts`, other bosses' files         |
| boss B (Pillow, Bell)   | `server/bosses/pillow.ts`, `server/bosses/bell.ts`; in `shared/bosses.ts` the `PILLOW` and `BELL` blocks and the bell `PARTS` row; ZTYPES rows `pillowL/M/S`, `bell` (stats only)          | same                                                |
| renderer                | `client/src/bosses.ts` (new), other client rendering files (`chibi.ts`, `fx.ts`, `hud.ts`, `remotes.ts`, `world.ts`...)                                                                    | `client/src/audio.ts`, server, shared               |
| sound                   | `client/src/audio.ts`                                                                                                                                                                      | everything else                                     |
| map/story               | `shared/chapters/*.ts` (place `boss:` steps), `docs/campaign.md`, radio lines                                                                                                              | server, client                                      |

Shared by everyone, append-only: `client/src/locales/zh-hant/*.ts` (add the zh-hant line for every English string
you introduce; `npm run check:i18n`). Contract files (`shared/protocol.ts`, the contract section of
`shared/bosses.ts`, `server/bosses/types.ts`, `server/bosses/index.ts`, `server/bosses/kit.ts`, `server/types.ts`)
change only by agreement with the agents that read them. `client/src/main.ts` is shared glue: keep edits small and
say what you changed.

Bosses never need `room.ts` or `combat.ts`: everything goes through `BossHost`. If a boss needs a host capability
that is missing, ask the specials agent (owner of `room.ts`) to add it to `BossHost`.

## 2. Zombie types

`shared/constants.ts`:

| ZT               | id        | Name (zh-hant)                | hp (4p Normal) | speed | dmg (attack)                        | scale / radius |
| ---------------- | --------- | ----------------------------- | -------------- | ----- | ----------------------------------- | -------------- |
| 12 `ZT.SNACKER`  | `snacker` | Midnight Snacker (宵夜大胃王) | 4200           | 4.0   | 20 slap                             | 2.0 / 0.8      |
| 13 `ZT.NURSE`    | `nurse`   | Night Nurse (夜班護士)        | 3000           | 4.6   | 15 (30 enraged: `NURSE.enragedDmg`) | 1.9 / 0.7      |
| 14 `ZT.PILLOW_L` | `pillowL` | Pillow Pile (枕頭山)          | 2400           | 3.6   | 25 crush                            | 2.2 / 0.85     |
| 15 `ZT.PILLOW_M` | `pillowM` | Pillow Pile                   | 1200           | 4.4   | 25                                  | 1.6 / 0.62     |
| 16 `ZT.PILLOW_S` | `pillowS` | Pillow Pile                   | 600            | 5.2   | 25                                  | 1.15 / 0.45    |
| 17 `ZT.BELL`     | `bell`    | Bell Ringer (敲鐘人)          | 7000           | 4.4   | 30 sweep                            | 2.3 / 0.85     |

- The Pillow Pile is three types, one per size. The split is the module's job (spawn two of the next size, remove itself).
- `ZombieDef.boss: true` on these and the Brute; `ZombieDef.fat` sets body hit-sphere girth.
- Helpers: `isBoss(type)` (Brute and signature bosses), `isSignature(type)` (bosses other than the Brute),
  `isPillow(type)`.
- What `isBoss` does everywhere: no shove or swing stagger (shoves call `BossDef.shoved` instead and deal no damage),
  stops piercing rounds (client and server), `melee.brute` x swing damage, 1.25 x headshots, no director special
  slot (`SLOTTED`), never culled, anchored (not pushed by separation), follows the horde focus, darkens traps while up,
  pauses the mob timer while up.
- Health: `server/bosses/index.ts bossHp(type, fighting, diff, share)` = ZTYPES hp x `BRUTE_HP[n-1] / BRUTE_HP[3]` x
  difficulty `bruteHp` x share. Applied automatically at spawn; modules use `h.hp(type, share)`.
- Bosses never spawn at random: they are not in `pickSpecial`, burst rooms, `DIRECTOR.uncommon` or `INTRO`. They come
  only from `Step.boss` (section 6) or the dev spawn (section 9).

## 3. Wire protocol (`shared/protocol.ts`)

### Snapshot fields

- `PlayerSnap[16]` status: `PSTATUS` bits (`shared/constants.ts`):
  `KNOCKED = 1`, `SHEET = 2`, `SWALLOWED = 4`.
- `PlayerSnap[11]` anim: now echoes the `'p'` message's `a` bits (`ANIM.TORCH = 1`: torch on).
- `ZombieSnap[7]` aux (optional, absent = 0): a boss's act and flags, `packAux(act, flags) = (act & 15) + 16 * flags`
  (`shared/bosses.ts`; read with `auxAct`, `auxFlags`). Sent at once when it changes (like a state change).
  The server's `Zombie.aux` must be current every tick: client hitscan reads weak spots from it.

### Client to server

- `'p'`: `a` = `ANIM` bits (torch). New optional `mv: [x, z]`: while held (pinned), the way the movement keys push, in
  world space, each -1..1. The server stores it as `Player.mvx`, `Player.mvz` (0 when absent or not held).
- `'f'`: `h` is now `HitClaim[]`: `[zid, body, head]` or `[zid, hits, 0, part]` for a boss weak spot
  (`BPART`). One shot may name the same zombie twice (body and a part). The server drops a part that is not live
  (`partLive(type, aux, part)`) to plain body.
- `'dbgz'` (dev): unchanged; spawning a signature boss with it runs its module's `spawn` and sends `'boss'`.

### Events (field order exactly as listed)

| Event    | Fields                                | Sent by                     | Meaning                                                                      |
| -------- | ------------------------------------- | --------------------------- | ---------------------------------------------------------------------------- |
| `feat`   | `feat, pid, zid`                      | specials                    | kill-feed feat (`FEAT`: `DEADSTOP 0`, `SKEET 1`, `LEVELED 2`, `CROWN 3`)     |
| `kd`     | `pid, secs`                           | `Room.knockdown`            | knocked flat for secs (0 = up early)                                         |
| `sheet`  | `pid, secs, by`                       | `Room.sheet`, `clearSheet`  | sheet on for secs; 0 = off, `by` = teammate who shoved it off (0 = wore off) |
| `pull`   | `pid, x, z, speed, secs`              | `Room.pull`                 | client drags itself toward (x, z) at speed for secs; secs 0 = stop           |
| `heave`  | `zid, secs`                           | specials (Brute)            | Brute rips up debris, throws in secs                                         |
| `debris` | `zid, x0, y0, z0, x1, y1, z1, flight` | specials (Brute)            | debris arc; y0 absolute launch height, y1 floor height at landing            |
| `crash`  | `x, z, y, r`                          | specials (Brute)            | debris landed; r = hit radius                                                |
| `boss`   | `type, zid`                           | room (Step.boss, dev spawn) | a signature boss arrived                                                     |
| `bfx`    | `zid, fx, x, y, z, a, b`              | boss modules (`h.fx`)       | boss effect, `BFX` table below                                               |
| `sizzle` | `pid, dmg, ramp?`                     | specials (Drooler)          | `ramp` 0..1 = how far the puddle damage has ramped (new optional field)      |

Existing events reused: `'pin'`/`'unpin'` for the swallow (the Snacker is the pinner), `'kb'` for knockback,
`'msg'` for feed lines.

### `BFX` (shared/bosses.ts): `['bfx', zid, fx, x, y, z, a, b]`

| fx            | id  | at (x, y, z)               | a                  | b                                             |
| ------------- | --- | -------------------------- | ------------------ | --------------------------------------------- |
| INHALE_WINDUP | 1   | Snacker                    | windup s           | facing yaw (cone axis)                        |
| INHALE        | 2   | Snacker                    | pull s             | facing yaw                                    |
| SWALLOW       | 3   | Snacker                    | victim pid         | 0                                             |
| SPIT          | 4   | where they land            | victim pid         | 1 = broken out (Snacker stunned), 0 = time up |
| BELLY_HIT     | 5   | belly                      | shooter pid        | 0..1 progress to `bellyBreak`                 |
| SLAP          | 6   | Snacker                    | victim pid         | 0                                             |
| TUCK          | 10  | the corpse                 | s until it stands  | 0                                             |
| TUCK_RISE     | 11  | the corpse                 | new zombie id      | 0                                             |
| SHEET_THROW   | 12  | target's spot at the throw | target pid         | flight s                                      |
| BAG_POP       | 13  | the bag                    | bag index 0..2     | bags left                                     |
| ENRAGE        | 14  | Nurse                      | 0                  | 0                                             |
| SPLIT         | 20  | the pile                   | ZT type that split | how many pieces                               |
| CRUSH         | 21  | the pile                   | victim pid         | 0                                             |
| RELEASE       | 22  | the pile                   | commons released   | 0                                             |
| BELL_RAISE    | 30  | Ringer                     | telegraph s        | 0                                             |
| BELL_SLAM     | 31  | ring centre                | ring speed m/s     | ring max radius m                             |
| BELL_JAM      | 32  | Ringer                     | jam s              | 0                                             |
| BELL_UNJAM    | 33  | Ringer                     | 0                  | 0                                             |
| CLAPPER_HIT   | 34  | clapper                    | shooter pid        | 0..1 progress to `jamDmg`                     |
| SWEEP         | 35  | Ringer                     | victim pid         | 0                                             |
| SUMMON        | 36  | Ringer                     | walkers called     | 0                                             |

Values are rounded to 0.01 on the wire. The sound hook gets `mine = (a === your id)`.

## 4. Boss acts, flags and weak spots (`shared/bosses.ts`)

- `BACT.snacker`: `IDLE 0, INHALE_WINDUP 1, INHALE 2, CHEW 3`. `BACT.nurse`: `IDLE 0, TUCK 1, THROW_WINDUP 2`.
  `BACT.pillow`: `IDLE 0`. `BACT.bell`: `IDLE 0, RAISE 1, JAMMED 2`.
- `BFLAG`: `SNACKER_FULL 1` (someone inside), `NURSE_BAG0 1` (bag i popped = bit `1 << i`), `NURSE_ENRAGED 8`.
- `BPART`: `NONE 0, BELLY 1, BAG0 2, BAG1 3, BAG2 4, CLAPPER 5`.
- Live rules (`partOn`, used by both client and server):
  belly while `SNACKER_FULL`; bag i while its bit is clear (so all three are live at aux 0); clapper while act is `bell.RAISE`.
- Geometry: `PARTS` rows are spheres in the boss's frame (`f` forward, `r` right, `y` up, `rad`) in model units,
  multiplied by the type's scale at load. `bossParts(type, aux)` lists the live ones; `partWorld` places one.
  The renderer must draw the belly, bags and clapper where these spheres are, or ask the boss agent to move them.
- `z.st` keeps using `ZSTATE` for the body pose (RUN, ATTACK, WINDUP, STAGGER, PIN while swallowing...). The
  boss-specific part goes in aux. No new `ZSTATE` values were added.

## 5. Server hooks

### For boss modules: `server/bosses/types.ts`

A module exports a `BossDef` and is listed in `server/bosses/index.ts`:

```ts
interface BossDef {
  readonly types: readonly number[]; // ZT ids it drives
  readonly swallows?: boolean; // a survivor it holds may fire only at it (sets PSTATUS.SWALLOWED)
  spawn(z, h, parent: Zombie | null): void; // hp already set; set z.bs (your state) and z.aux
  tick(z, h, dt): void; // every tick unless stunned; owns movement, attacks, z.st, z.aux
  damage?(z, dmg, hit: HitInfo, by, h): number; // return the hp to remove (0 = none)
  died?(z, by, h): void; // after removal and 'zdie'
  shoved?(z, p, h): void; // a survivor's shove reached it
  reviveMul?(z): number; // revive speed x for everyone while alive (0 = no revives)
  released?(z, p, h): void; // it no longer holds p, for any reason
  frozen?(z, h): void; // Testing Room AI freeze: instead of tick (finish a pending split only)
}
```

`HitInfo` (`server/types.ts`): `{ kind: 'bullet' | 'melee' | 'shove' | 'blast' | 'fire' | 'other', part, sx, sz, inside, w }`.
`sx, sz` is the source (shooter, blast centre, fire patch); `inside` = shot from inside this zombie; `w` = weapon index.

Stun is generic: set `z.stun` (and `z.vx`, `z.vz` for a slide); the room counts it down, sets `z.st = STAGGER` and
skips `tick` meanwhile. A stun also drops any pin (`checkPins`).

`BossHost` (implemented by `Room`), summary; read the doc comments in `types.ts`:

| Group             | Members                                                                                                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| state             | `time, L, doors, players, zombies, events, difficulty`                                                                                                                                |
| who/where         | `standing()`, `fighting()`, `sight(ax,ay,az,bx,by,bz)` (eye to eye from floor heights), `los(...)` (absolute points), `pathTiles(a, b, max)` (bounded BFS, INF past max), `target(z)` |
| moving            | `chase(z, dt, mult?)` (the usual pursuit; returns the target), `moveBy(z, dx, dz)`, `face(z, x, z)`                                                                                   |
| spawning          | `spawn(type, x, y, z, parent?)`, `spawnCommons(n, x, y, z, parent?)`, `miniHorde(size, x, y, z)`, `remove(z)` (no death)                                                              |
| hurting survivors | `damagePlayer(p, dmg, sx, sz, quiet?)`, `knockdown(p, secs, sx, sz, push?)`, `knockback(p, vx, vz)`, `pull(p, x, z, speed, secs)`, `sheet(p, secs)`                                   |
| holding           | `grab(z, p)`, `unpin(p)`, `hold(p, x, y, z)`                                                                                                                                          |
| other             | `damageZombie(z, dmg, by, head, hit?)`, `bumpIntensity(p, v)`, `corpses()`, `takeCorpse(c)`, `fx(z, fx, x, y, z, a?, b?)`, `msg(text)`, `hp(type, share?)`                            |

`server/bosses/kit.ts`: `state<T>(z)` and `meleeTick(z, h, dt, dmg?, kb?)` (chase and swing, what the placeholders do).

Holding rules (swallow): `h.grab(z, p)` sets `p.pinned = z.id`, `z.st = PIN`, `z.target = p.id`, `z.pinT = 0`. Keep
`z.st === PIN` and `z.target` while holding, and call `h.hold(p, ...)` every tick. The room lets go (and calls
`released`) when z leaves PIN, changes target, is stunned, dies or is removed, or p goes down.

Corpses: the room records every common's death (`{ type, x, y, z, t }`, last 10 s, up to 32). `takeCorpse` claims one.

### For the specials agent (in `room.ts` / `combat.ts`, which you own)

- `damageZombie(z, dmg, by, head, hit?: Partial<HitInfo>)`: every survivor-caused call site now passes a hit:
  bullets (`kind: 'bullet'`, part, shooter position, weapon), swings (`'melee'`), shoves (`'shove'`), blasts (`'blast'`,
  centre). Fire ticks and the puffer pass none (`'other'`); add `'fire'` in `updateHazards` if you need it. Use
  `this.hitInfo(z, by, hit)` for the defaults. Leaper mid-leap x2, Leveled x3 melee, Brute back x1.75, Weeper sit x6/x8
  all hang off this.
- `knockdown(p, secs, sx, sz, push)`: the shared knockdown (Leaper loner pounce, Brute debris). Fully implemented: server
  rejects fire, shove, use, heal, revive and manning while `p.kdT > 0`; position updates still count; going down or dying
  clears it.
- `pathTiles(a, b, max)`: for "helpers within 30 m path distance" (15 tiles).
- `Player.mvx`, `Player.mvz`: the Piggyback victim's push.
- `p.anim & ANIM.TORCH` plus `p.ry`, `p.rx`: the torch beam on the Weeper.
- `this.events.push(['feat', FEAT.SKEET, p.id, z.id])` etc.; `['heave', ...]`, `['debris', ...]`, `['crash', ...]` for the
  Brute throw; `['sizzle', pid, dmg, ramp]` for the Drooler ramp.
- Alarm Clock outline: client only (renderer), from `Zed.st === ZSTATE.RING`. No protocol change.
- Client pin gating (reload and switch blocked while pinned) is done in `main.ts`; swallowed survivors may still reload and fire.

## 6. Steps (`shared/level.ts`)

```ts
Step.boss?: BossId            // 'snacker' | 'nurse' | 'pillow' | 'bell'
Step.bossAt?: Vec2            // metres; y = floor height
StepOpts.boss?: BossId
StepOpts.bossAt?: [x, z] | [x, z, storey]   // tile coordinates, like `at`
```

When the step begins the room queues that boss and spawns it as soon as it fits: at `bossAt` (nearest open tile), else
hidden 12..24 path tiles ahead like the Brute. Once per attempt; skipped if one of that type is already up. Sends
`['boss', type, zid]`. The validator warns on `boss` with `brute` on the same step and on two boss steps in a chapter,
and errors if `bossAt` is not open floor. Chapters do not place any yet (map agent).

## 7. Client (`client/src`)

- `bosses.ts` `BossView` (renderer fills; keep signatures): `arrive(type, zid)`, `fx(zid, fx, x, y, z, a, b)`,
  `knockdown(pid, secs)`, `sheet(pid, secs, by)`, `pull(pid, x, z, speed, secs)`, `heave(zid, secs)`,
  `debris(zid, x0, y0, z0, x1, y1, z1, flight)`, `crash(x, z, y, r)`, `localHit(zed, part, point)` (your own shot landed;
  feathers, sparks), `update(dt, frame)` once a frame after the remotes (belly view, sheet overlay, knocked tint, Nurse
  beams, rings, debris markers, Alarm outlines), `clear()` on reset. Placeholders reuse FX bursts and the drooler glob arc.
- `audio.ts` (sound fills; placeholders reuse existing sounds): `bossArrive(type)`, `at(y).bossFx(fx, type, x, z, mine)`,
  `knockdown()`, `sheet(on)`, `feat(kind, mine)`, `at(y).heave(x, z)`, `at(y).crash(x, z)`, `pulled(secs)`. Boss windups
  that use `ZSTATE.WINDUP` currently fall through to the Leaper's tell in `remotes.ts`; key off `bossFx` instead.
- `main.ts` (done): dispatches every new event; `me.status`, `me.kdT`, `me.sheetT`, pull; knocked = no input, low camera;
  sheet = `SHEET_MOVE` (0.6) x speed; swallowed = fire and swing claim the captor as `[id, n, 0, BPART.BELLY]`;
  sends torch bit and `mv`; reload and weapon switch blocked while pinned (reload allowed while swallowed) or knocked.
- `remotes.ts`: `Zed.aux`, `Mate.status`, `Mate.anim`; swallowed teammates are not drawn, knocked ones pose `down`.
- `shots.ts`: `castShot` tests live weak spots (`ShotHit.part`); any boss stops a bullet.
- `chibi.ts`: placeholder looks (Brute body, tinted; the three pillow sizes share one look) at `SPECIAL_LOOKS[12..17]`.
- Banners (`main.ts`, translated): arrival per boss, swallow, knocked, sheet, debris warning, feats.

## 8. What each phase 2 agent must build

**specials** (`room.ts`, `combat.ts`, `tuning.ts`, constants specials blocks): Leaper shove-stun 1.6 s, x2 damage
mid-leap, DEADSTOP/SKEET feats, loner pounce knockdown 1.5 s; Puffer hp 70, no detonation 1 s after a shove; Charger
leveled (2.2 s stagger, x3 melee, feat) and bowling survivors near the charge line (6 dmg, kb 9); Drooler per-player
ramp 4->20 dps over 1.5 s, reset after 1 s out, cooldown 10 s, `ramp` in `sizzle`; Piggyback resist from `mvx/mvz`
(1.0 m/s against, 3.5 with) and steer toward goo/fire within 6 m; Weeper sit x6 (head x8, crown feat) and torch +1/s
anger; Brute back x1.75 and debris throw (12-30 m, LOS, cd 8 s, 1.2 s `heave`, 18 m/s lob, `debris`, `crash`, 20 dmg +
knockdown within 1.5 m); pinner helpers within 30 m path on Easy/Normal only.

**boss A**: Snacker (inhale windup/cone/pull, swallow as a pin with `swallows: true`, digest 6 dps quiet, belly break 150
from teammates or from inside at x3, spit + 2 s stun, always out after 6 s, slap 20 + knockback) and Nurse (tuck corpses
every 5 s within 10 m with a 1.5 s beam, sheet throw within 15 m, bags 3 x 150 as parts with `reviveMul`, enrage).
Keep aux current; send the BFX listed; add feed lines to zh-hant.

**boss B**: Pillow Pile (split at half via `spawn(childType, ..., parent)` + `remove`, child hp from `h.hp(childType)`,
crush 25 + knockdown 1 s, fire/blast x1.5 from `hit.kind`, smallest release 4-6 commons) and Bell Ringer (6 s cycle:
1.5 s raise with clapper live, slam ring simulated server-side hitting survivors as the front passes unless airborne
(`p.y - p.gy` above about 0.3) or behind low cover (`h.los`), 20 + knockdown, every third slam `miniHorde`, sweep 30,
clapper x3 and jam after 300 for 5 s).

**renderer**: real models for the four bosses (replace the placeholder looks), every `BossView` method, the Alarm
outline, belly interior view, sheet overlay, feathers, shockwave ring, debris arc + marker, Nurse beams and bags,
knocked-flat camera dressing. Match the `PARTS` spheres.

**sound**: every hook in section 7, boss tells keyed off `bossFx`, boss voices in `special()`, death pops in `pop()`.

**map/story**: a `boss:` step per chapter (Snacker ch1, Nurse ch2, Pillow ch2 or 3, Bell ch4 on Pinecone Hill) with
`bossAt` where the arena needs it (pillars for the Snacker, low walls for the Bell), radio lines, `docs/campaign.md`.

## 9. Testing

- **Testing Room (`docs/testing-room.md`): add a scenario per feature you build** in `scripts/scenarios/` (one file,
  default export; `npm run test:scenarios` must pass), and test by hand there: lobby **TESTING ROOM** or `?testroom`
  on the dev server, console `/trigger boss bell cover`, bots for rescues, `window.__test` for browser agents. Push
  cones, rings and segments for the overlay with `debugShape(h, ...)` (`server/sandbox.ts`); it is a no-op outside a
  Testing Room with `overlay on`.
- Dev server (`npm run dev`), client with `?debug`: `?boss=snacker` (or `nurse`, `pillow`, `bell`) spawns that boss
  9 m in front of you after joining. Console: `__game.boss('bell')`, `__game.boss(ZT_ID, ahead)`, `__game.spawn(zt, x, z)`.
  `?god&calm` keeps you alive and clears director zombies (dev-spawned bosses and their children stay).
- `npm run check:bosses`: headless contract checks (spawn and health, weak-spot claims, knockdown, sheet, swallow and
  firing from inside, revive gating, Step.boss, pathTiles). Extend it when you add behaviour; it swaps hooks on the
  modules for some checks, so keep hooks as plain properties.
