# Testing Room

A sandbox map on the **real server game logic** for trying weapons, zombies, specials, bosses, traps and burst
doors before they go into a chapter. People, browser agents and headless scripts all use one command layer.

**Phase 2 agents:** add at least one scenario for each feature you build (see "Writing a scenario"), and keep
`npm run test:scenarios` passing.

| Piece                                           | File                                                                                                         |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Map, bays, spots                                | `shared/testroom.ts` (`TESTROOM_CH = 99`, not in `CHAPTERS`; `getLevel(99)` returns it)                      |
| Command list, line parser, debug-shape kinds    | `shared/testcmd.ts` (`COMMANDS`, `parseLine`, `DSHAPE`)                                                      |
| Command layer, clock, recording, overlay shapes | `server/sandbox.ts` (`Room.sandbox`)                                                                         |
| Bot teammates                                   | `server/testbots.ts`                                                                                         |
| Room hooks                                      | `server/room.ts`, grep `sandbox` (each one has a comment)                                                    |
| Panel, console line, `window.__test`            | `client/src/testroom.ts` (wired in `client/src/main.ts`)                                                     |
| Debug overlay                                   | `client/src/testoverlay.ts`                                                                                  |
| Headless runner and kit                         | `scripts/scenarios.ts`, `scripts/scenarios/kit.ts`, scenarios in `scripts/scenarios/*.ts`                    |
| zh-hant                                         | `client/src/locales/zh-hant/testroom.ts` (`npm run check:i18n` checks the map labels, bays and command help) |

## Opening it

- **Dev server:** `npm run dev`. In the lobby, press **TESTING ROOM**. The button shows on Vite dev builds or with
  `?debug`. You can also open `http://localhost:3000/?testroom`, or `?debug&testroom` to keep the mouse free.
- Each press makes a fresh room. A Testing Room is never listed (even when joined by a made-up code with chapter 99)
  and quick play never puts anyone in one. Others can join it by its code.
- **Production:** it cannot open. `Room` only gets a sandbox when the server allows the Testing Room: `!PROD` or
  `ALLOW_TESTROOM=1` (its own flag; `ALLOW_DEBUG=1` keeps only the older debug features: step jumps, `dbgz`,
  `dbgf`). Otherwise chapter 99 falls back to chapter 1, and every `'sbx'` command is refused with "Not a Testing
  Room".
- **Closing:** the room closes when its last real survivor leaves; bots (no socket) don't keep it open.
- **What it leaves out:** no director, no wanderers, no roaming Brute or Weeper, no objectives, no wipe. Every burst
  room is a dud until you arm it. What still runs on its own: queued hordes (from `horde`, traps, a Puffer's goo,
  an Alarm Clock) and a step's Brute or boss.

## Bays

All values are in metres; `y` is shown only for storey 1. Yaw 0 faces -z. `tp BAY` puts you on the stand spot.
`spawn TYPE BAY` uses the spawn spot. `cam BAY` (console) or `__test.camera(BAY)` uses the camera spot, looking
at the spawn spot. `scripts/scenarios/testroom.ts` checks that every spot is open floor.

| id         | For                                                                                                                                               | stand (x, z) | spawn (x, [y,] z) | camera                          |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ----------------- | ------------------------------- |
| `hub`      | Spawn hub (west end of the spine)                                                                                                                 | 11, 65       | 25, 65            | 7, 65, yaw -1.57, pitch 0       |
| `arena`    | Open floor: any zombie, hordes, bots                                                                                                              | 29, 49       | 29, 25            | 29, 55, yaw 0, pitch -0.15      |
| `corridor` | 42 m corridor ending in a wall bay: Charger rush and wall pin (stand has the wall 1 m behind)                                                     | 69, 7        | 69, 23            | 77, 15, yaw 2.55, pitch -0.2    |
| `pillars`  | 2x2 pillars that break line of sight: inhale, lasso                                                                                               | 107, 53      | 107, 21           | 125, 55, yaw 0.54, pitch -0.12  |
| `cover`    | 1.1 m knee walls, and a raised platform on storey 1 (stairs at x 168-171, z 24-31): shockwaves, cover                                             | 155, 53      | 155, 25           | 141, 57, yaw -0.41, pitch -0.12 |
| `dark`     | Indoors, no lamps, dog-leg entrance, a deep shade (`client/src/atmo.ts` LOOK.testroom; the torch is not dimmed): Weeper, torch                    | 197, 47      | 197, 21           | 197, 49, yaw 0, pitch -0.1      |
| `hazard`   | Goo and fire (`hazard`), Piggyback steering; GOO and FIRE marks on the floor                                                                      | 237, 41      | 237, 25           | 237, 57, yaw 0, pitch -0.2      |
| `stairs`   | Stairs (+x), a ladder (-z) and a deck on storey 1                                                                                                 | 13, 101      | 35, 4.2, 105      | 11, 81, yaw -2.45, pitch 0.05   |
| `traps`    | Alarm cars (traps 0-2) and nightlights on the south wall (traps 3-5)                                                                              | 75, 79       | 75, 105           | 75, 77, yaw 3.14, pitch -0.15   |
| `burst`    | Corridor going south past burst room 0 (fuse, west), 1 (behind, east), 2 (either + Charger, west)                                                 | 125, 75      | 125, 101          | 125, 75, yaw 3.14, pitch -0.12  |
| `guns`     | Mounts 0 minigun, 1 cannon, 2 rockets, facing south down lanes A, B, C                                                                            | 183, 75      | 183, 111          | 183, 75, yaw 3.14, pitch -0.1   |
| `weapons`  | A rack of every pickup on the north wall, a firing line, marks at 10, 20 and 40 m                                                                 | 237, 81      | 237, 91           | 237, 79, yaw 3.14, pitch -0.08  |
| `quest`    | Chapter 5's step kinds (`docs/ch5-contract.md`): a bus on a track (vehicle 0, z 25), two drums and a DELIVER square, switch A (west) and B (east) | 301, 53      | 301, 35           | 301, 57, yaw 0, pitch -0.15     |
| `hides`    | Under-Bed hide spots: 0 under a car, 1 under a bed; a security alarm on the south wall (trap 6)                                                   | 285, 79      | 285, 105          | 285, 77, yaw 3.14, pitch -0.15  |

The bench is a sealed closet at (3, 133) for bench bots. Ids are in `shared/testroom.ts`: `TEST_TRAPS`,
`TEST_BURSTS`, `TEST_MOUNTS`, `RACK`, and for chapter 5 `TEST_QUESTS`, `TEST_VEHICLE`, `TEST_HIDES`.

## Commands

The same commands work in all three front-ends. A console line is `name positional... key=value...`. Values can
be numbers, `x,z` or `x,y,z` lists, `on`/`off`/`true`/`false`, or words.

- **WHERE** is one of:
  - a bay id: its spawn spot (its stand spot for `tp` and `goto`)
  - `bay.stand`, `bay.at` or `bay.cam`
  - `ahead`: in front of you, with `ahead=M` metres (default 8)
  - a survivor's name or id
  - `x,z` or `x,y,z` in metres
- **WHO** is `me` (the default: the sender, or in scripts the first survivor who is not a bot), `all`, a name, or a
  player id.

| Command                                                                                  | What it does                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `help [cmd]`                                                                             | Lists commands. The console also explains each one in zh-hant.                                                                                                                                                                                                                                                                                                                                      |
| `bays`                                                                                   | Bays and spots, in metres.                                                                                                                                                                                                                                                                                                                                                                          |
| `spawn TYPE [WHERE] [N] [count=N] [asleep] [awake] [frozen] [target=WHO]`                | Spawns any `ZTYPES` id (`walker` ... `bell`; `pillow` = `pillowL`). <br>• Spawns go through `Room.spawn`, so boss modules run `spawn`, and a signature boss sends `'boss'`. <br>• Spawned zombies face you. <br>• `asleep`: dormant. <br>• A Weeper sits unless `awake`. <br>• `frozen`: no AI. <br>• `target`: it only goes for that survivor. <br>Returns `ids`.                                  |
| `clear [zombies\|hazards\|all]`                                                          | Removes zombies (unpinning survivors properly) and/or puddles, fires and lures. Hazards also re-arm traps.                                                                                                                                                                                                                                                                                          |
| `reset`                                                                                  | `Room.reset`: traps, burst rooms, doors and zombies; everyone goes to the hub (bench bots go back to the bench).                                                                                                                                                                                                                                                                                    |
| `god [on\|off] [WHO]`                                                                    | No damage, per survivor. Bench bots always have it.                                                                                                                                                                                                                                                                                                                                                 |
| `give WHAT [WHO]`                                                                        | A weapon id, `ammo`, `armor`, a med (`medkit`, `plaster`, `vitamins`, `cocoa`), a throwable, or `kit`. The server state is set, and a `'got'` for the rack pickup of that kind makes the client equip it.                                                                                                                                                                                           |
| `tp WHERE [WHO]`                                                                         | Teleport (`Room.teleport`: unpins, lets go of a mount, sends a `'tp'` event).                                                                                                                                                                                                                                                                                                                       |
| `hp N [WHO] [z=ID]`                                                                      | Sets health. A downed or dead survivor stands back up. `z=ID` sets a zombie's health instead.                                                                                                                                                                                                                                                                                                       |
| `difficulty easy\|normal\|hard\|nightmare`                                               | Takes effect at once; boss health is set when it spawns.                                                                                                                                                                                                                                                                                                                                            |
| `survivors N`                                                                            | Team size, made with idle bench bots. Everything that scales by team size (special slots, horde size, burst size, boss health through `fighting()`, solo rules) uses the real count. Zombies never target bench bots.                                                                                                                                                                               |
| `horde [SIZE] [WHERE]`                                                                   | No WHERE: a team horde (`Room.horde`, SIZE x a full one). With WHERE: a wave from there (`miniHorde`); SIZE of 3 or more is a walker count, below 3 a fraction of a full horde.                                                                                                                                                                                                                     |
| `trigger trap ID`                                                                        | Sets off a car, or makes a nightlight play (`Traps.devTrigger`).                                                                                                                                                                                                                                                                                                                                    |
| `trigger burst ID [mode=fuse\|behind\|dud\|auto]`                                        | Bursts the room now. With `mode`, it is instead armed to go by that trigger (so you can test the trigger itself).                                                                                                                                                                                                                                                                                   |
| `trigger step [boss=ID] [at=WHERE] [brute] [horde]`                                      | Begins the step again with those fields, exactly as a chapter's step would (`Room.runStep`).                                                                                                                                                                                                                                                                                                        |
| `trigger boss ID [WHERE]`                                                                | Shorthand for `step boss=ID at=WHERE`: the `Step.boss` path, `pendingBoss` then `spawnStepBoss`.                                                                                                                                                                                                                                                                                                    |
| `trigger hide ID`                                                                        | Puts an Under-Bed under hide spot ID (`Hiders.place`); it grabs whoever comes within reach. Returns `ids`.                                                                                                                                                                                                                                                                                          |
| `trigger hides`                                                                          | Rolls and fills every hide spot as the start of a real attempt does (`Hiders.reset`: `UNDERBED` pacing for this room's survivors and difficulty, the teaching spot Hide 0 always, none within `UNDERBED.clear` m of a survivor), after clearing out any Under-Bed still hiding. Returns `ids` and `hides`; `state` lists the filled spots as `hides`. The Testing Room never fills spots by itself. |
| `quest escort\|carry\|split\|off`                                                        | Begins the quest yard's step of that kind for real (`Room.runQuest`): `server/quests.ts` runs it and it completes back to step 0 ("no objective"). `off` abandons it. Items and switches are fresh each time; the bus stays where its last leg left it until `reset`.                                                                                                                               |
| `hazard goo\|fire [WHERE] [r=M] [life=S]`                                                | A goo puddle (default r 3, 30 s), or a fire patch thrown by you.                                                                                                                                                                                                                                                                                                                                    |
| `freeze [on\|off] [ZID...]`                                                              | Freezes all AI, or the listed zombies. Frozen zombies still take damage, and a boss still finishes what can't wait (`BossDef.frozen`: a Pillow Pile hit past its threshold splits; its pieces stay frozen). `freeze off` with no ids also lifts every per-zombie freeze (`frozen` spawns included).                                                                                                 |
| `time SCALE`                                                                             | 0.1 to 4. Steps stay fixed at 1/30 s; the scale changes how many run per real tick.                                                                                                                                                                                                                                                                                                                 |
| `pause` / `resume` / `tick N`                                                            | `tick N` runs N fixed steps and leaves the world paused.                                                                                                                                                                                                                                                                                                                                            |
| `events [TYPE] [since=S] [limit=N]` / `events clear`                                     | The recorded event log: every `GameEvent` with room time and step count (last 20 000).                                                                                                                                                                                                                                                                                                              |
| `state [zombies\|players\|pins\|traps\|bursts\|all]`                                     | See below.                                                                                                                                                                                                                                                                                                                                                                                          |
| `bot add [NAME] [MODE] [ARG] [weapon=ID]`, `bot NAME MODE [ARG]`, `bot remove NAME\|all` | Bot teammates (see "Bots").                                                                                                                                                                                                                                                                                                                                                                         |
| `overlay [on\|off]`                                                                      | Server debug shapes (pin links, each special's or boss's sight line to its target, and module shapes).                                                                                                                                                                                                                                                                                              |
| `cam BAY`                                                                                | Console and `__test` only: stand on a bay's camera spot and look.                                                                                                                                                                                                                                                                                                                                   |

`state` returns:

- `time`, `steps`, `scale`, `paused`, `aiFrozen`, `difficulty`, `doors`
- `zombies[]`: `id, type, x, y, z, ry, hp, st, aux, target, dormant, stun, pinT, sit, frozen, forced`
- `players[]`: `id, name, bot, x, y, z, ry, hp, st, pinned, kdT, sheetT, status (PSTATUS bits), god, w, primary,
  sidearm, melee, meds, armor, mount`
- `pins[]`: `{ pid, zid, type }`
- `traps`: `TRAP_ST` by id
- `bursts`: the live rooms, with trigger and state
- `quest`: `{ step, kind, qx, vh, delivered }` (the step in play, its `SnapMsg.qx`, each vehicle's place, items delivered);
  players also have `buzzT`, and `status` is the full `PSTATUS` (rooted, buzzing, carrying included)

## Front-ends

**People.** While in the room:

- The panel at the top left has:
  - a button per bay (goes to its camera spot)
  - toggles: God, Overlay, Pause, Freeze AI
  - buttons: Clear, Reset, State
  - a log
- Press <kbd>`</kbd> or <kbd>/</kbd> to let go of the mouse and type a command (`/spawn charger corridor`).
  <kbd>Enter</kbd> runs it, <kbd>↑</kbd>/<kbd>↓</kbd> go through history, <kbd>Esc</kbd> leaves the line.
- `help` lists the commands with zh-hant explanations.
- Command results are short English dev lines.
- The overlay draws, as lines over everything:
  - each zombie's body hit sphere (cyan) and head hit sphere (yellow)
  - live boss weak spots (magenta, from `shared/bosses.ts PARTS`)
  - server shapes

**Browser agents (`window.__test`, chrome-devtools `evaluate_script`).** It is set when you join a Testing Room.
Every call returns a Promise of the command's result; a refusal rejects.

```js
await __test.god(true);
await __test.overlay(true);
await __test.camera('corridor'); // stand on the camera spot, looking at the action
const { ids } = await __test.spawn('charger', 'corridor');
await __test.bot('add', 'Helper', 'shove');
const s = await __test.until((s) => s.pins.length > 0, 10); // poll state until true
await __test.events('pin'); // { events: [{ t, k, ev }] }
await __test.cmd('trigger boss bell arena'); // any console line
await __test.call('spawn', ['walker', 'arena'], { count: 5, frozen: true });
```

- Strings are read as console tokens: `__test.spawn('snacker', '107,40')`, `__test.tp('109,49')` and
  `__test.god('on')` work as the console lines do.
- Last argument as an object: every command (`spawn`, `clear`, `reset`, `god`, `give`, `tp`, `hp`, `difficulty`,
  `survivors`, `horde`, `trigger`, `hazard`, `freeze`, `time`, `pause`, `resume`, `tick`, `events`, `state`, `bot`,
  `bays`, `help`) takes positional arguments, and a final plain object becomes the named options.
- `overlayClient(on)`: the client overlay only.
- `me()`: your survivor as this client sees it.
- `look(yaw, pitch)`: turn your view.
- `bayList()`: the bays from shared data, no server needed.
- `wait(secs)`.

Check visuals only in the GPU-backed MCP Chromium, one browser at a time.

**Headless (`npm run test:scenarios`).** This runs every scenario, each in a fresh Testing Room driven in-process: no
network, `Math.random` seeded (mulberry32, `seed` per scenario, default 1), fixed 1/30 s steps. Runs are
repeatable.

```
npm run test:scenarios                        # all
npm run test:scenarios -- snatcher-self-clear # one by name
npm run test:scenarios -- 'step-boss-*'       # a prefix
SEED=7 npm run test:scenarios                 # every scenario at that Math.random seed instead of its own
npm run test:scenarios -- --list
```

`npm test` stays as it was (smoke + boss contract). The scenarios take about a second in all.

## Bots

A bot is a `Player` with no socket. It acts only through the messages a client sends (`'p'`, `'f'`, `'v'`, `'r'`), so
the server checks it like anyone else. What a client does to itself on the server's say-so the bot does too: a `'kb'`
hop and a `'pull'` move it (`testbots.ts` botPush, eased out as `main.ts` updateMe does), so bots can be bowled,
slapped, inhaled and swallowed. Dev rooms let it fire weapons it never picked up (rifle by default,
`weapon=ID`).

| Mode           | What it does                                                                                                                                                                                                                                                           |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stand`        | Nothing (the default).                                                                                                                                                                                                                                                 |
| `follow [WHO]` | Walks the walk graph to within 2.2 m of WHO (default: the sender).                                                                                                                                                                                                     |
| `goto WHERE`   | Walks there and stops.                                                                                                                                                                                                                                                 |
| `shove [WHO]`  | Goes to a held or sheeted teammate (WHO, or anyone who needs it). A pinning Charger is shoved itself, which counts toward `CHARGER.pinBreakDmg`. A lasso, a rider or a sheet is cleared by shoving the teammate. Shoves every 0.6 s; the server's fatigue rules apply. |
| `shoot [ZID]`  | Faces and fires at that zombie (or the nearest one in sight and range) at the weapon's rate, claiming body hits only when it has line of sight.                                                                                                                        |

Bots in every mode except `stand` help a downed teammate up when they are right beside them. `bot add` puts the
bot beside the sender. Bench bots (`survivors N`) never act.

## Writing a scenario

Add a file in `scripts/scenarios/` that default-exports one scenario or an array of them. The runner picks it up;
there is no list to edit.

```ts
// scripts/scenarios/bell.ts — what this file checks, in a line.
import { scenario } from './kit';
import { ZSTATE } from '../../shared/constants';

export default scenario({
  name: 'bell-slam-cover', // unique; `npm run test:scenarios -- bell-slam-cover`
  about: 'A survivor behind a knee wall is not knocked down by the slam ring',
  seed: 1, // optional
  run(t) {
    // Setup: commands, the same as the console.
    t.cmd('god on');
    t.cmd('tp cover');
    const [bell] = t.spawn('bell cover'); // returns the Zombie objects
    t.cmd('bot add Buddy stand');
    // Steps: drive time.
    t.until(() => t.events('bfx').some((e) => e[2] === 31 /* BELL_SLAM */), 15, 'the first slam');
    t.run(1.5);
    // Assertions.
    t.expect(!(t.state().players[0].status & 1), 'not knocked down behind cover');
    t.eq(bell.st, ZSTATE.RUN, 'bell state');
  },
});
```

The kit, `T` in `scripts/scenarios/kit.ts`:

| Group                                       | Members                                                                                                                                |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Fields                                      | `t.room`, `t.sb` (the `Sandbox`), `t.me` (the tester)                                                                                  |
| Commands                                    | `cmd(line, from?)`, `spawn(args)`                                                                                                      |
| Time                                        | `ticks(n)`, `run(secs)`, `until(pred, maxSecs, what)` (checked after every step; fails on timeout), `time`                             |
| Looking                                     | `state()`, `zombie(id)`, `zombies(typeId?)`, `player(name)`, `events(type?, since?)`, `spot('bay[.stand\|.cam]')`                      |
| Acting as a survivor (real client messages) | `face(p, x, z)`, `fire(p, z, { w, head, part, hits })`, `fireAt(p, x, y, z, w?)` (a claimed bullet end point, e.g. a trap), `shove(p)` |
| Asserting                                   | `expect(cond, msg)`, `eq(got, want, msg)`, `fail(msg)`, `log(msg)` (printed with the result)                                           |
| Boss and special hooks                      | Reach them directly: `t.room.knockdown(...)`, `t.room.sheet(...)`, `t.room.hp(type)`                                                   |

Tips:

- Put the tester (and bots) on a bay's stand spot. Spawn at the bay's spawn spot, or at `ahead ahead=M`.
- Turn `god on` unless the test is about damage.
- Add helpers after the event you are waiting for if they would otherwise draw the attack.
- Keep each scenario to a few game seconds.
- Assert on events (`t.events('pin')`) and state, not on timing to the tick.

Scenarios so far (all pass):

| Name                                                                   | What it checks                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `testroom-spots`                                                       | Every bay spot is open floor.                                                                                                                                                                                                                                       |
| `testroom-commands`                                                    | Spawn every type, freeze, pause/tick, difficulty, team size.                                                                                                                                                                                                        |
| `bot-goto-follow`                                                      | Bots walk.                                                                                                                                                                                                                                                          |
| `snatcher-self-clear`                                                  | Two rifle shots inside the window free you.                                                                                                                                                                                                                         |
| `snatcher-window-closed`                                               | Shots after the window do nothing.                                                                                                                                                                                                                                  |
| `snatcher-teammate-break`                                              | A bot shooting the Snatcher frees you.                                                                                                                                                                                                                              |
| `charger-pin-shove`                                                    | A real rush pins the tester to the wall bay; a bot's shoves free them before `pinMax`.                                                                                                                                                                              |
| `charger-close-backoff`, `charger-close-crowded`                       | A fresh Charger (spawn cooldown as rolled) with the tester inside `minRange`: it stops swatting, backs off past `minRange` and rushes with a full windup; with the tester staying on it, it winds up where it stands `CHARGER.backOff` s after the rush came ready. |
| `puffer-goo`                                                           | Burst, goo, and a goo wave.                                                                                                                                                                                                                                         |
| `goo-puddle`                                                           | A puddle sizzles.                                                                                                                                                                                                                                                   |
| `trap-car-shot`                                                        | Shooting a car rings it and brings a horde.                                                                                                                                                                                                                         |
| `trap-nightlight`                                                      | Chirp, then play.                                                                                                                                                                                                                                                   |
| `burst-fuse`                                                           | An armed fuse room bursts by its trigger.                                                                                                                                                                                                                           |
| `knockdown-gating`                                                     | No firing or shoving while flat.                                                                                                                                                                                                                                    |
| `step-boss-snacker`, `-nurse`, `-pillow`, `-bell`                      | `Step.boss` brings each boss at `bossAt` with scaled health and a `'boss'` event.                                                                                                                                                                                   |
| `bot-knockback`, `bot-inhaled-swallowed`                               | Bots are moved by `'kb'` and `'pull'`; a Snacker inhales and swallows one.                                                                                                                                                                                          |
| `bell-summon-count`                                                    | The third slam calls exactly `BELL.summonSize` commons.                                                                                                                                                                                                             |
| `piggyback-client-hands-off`, `piggyback-stale-keys`                   | A real leap and the client's 20 Hz `'p'` pattern ride at `PIGGY.steer`; keys not heard for 0.3 s count as hands off.                                                                                                                                                |
| `snacker-belly-from-behind`                                            | A belly claim from behind its body is a body hit; one feed line for a swallow.                                                                                                                                                                                      |
| `quest-escort`, `quest-carry`, `quest-split`                           | Chapter 5's step kinds in the quest yard: the bus waits, is blocked, rolls and arrives; a drum is carried (sidearm only), dropped, picked up where it lies, knocked off by a hit, delivered; a switch is held, drains, springs back, and the solo and team windows. |
| `snorer-bubble`                                                        | The Snorer's cycle, the bubble as a weak spot only while he inhales, the pop and the choke, his death.                                                                                                                                                              |
| `underbed-rooted-self-clear`, `underbed-teammate-shove`                | A hidden Under-Bed roots the tester, who can still shoot; their own fire or a bot's shove frees them.                                                                                                                                                               |
| `underbed-giggle-tell`, `underbed-flush-shot`                          | The giggle at `UNDERBED.notice`, its reminder, no grab outside `grabR`, the grab never sooner than `tell` after the giggle; one shot at a hiding one has it crawl clear of its prop and come on foot at 3.6 m/s, never grabbing again.                              |
| `underbed-solo-break`, `underbed-hold-max`, `underbed-team-pacing`     | Alone, let go after `soloBreak` s; with a teammate, `holdMax`; the victim's own shove does nothing, a teammate's shove on it frees them; two survivors: one held at a time and `again` s between holds.                                                             |
| `underbed-hiders-pacing`, `ch5-types-intro`                            | `trigger hides`: Hide 0 always, none by a survivor, fill growing with team and difficulty; no Under-Bed or Hardhat in chapters 1-4 on any difficulty, Hardhats as a share of ch5a's commons.                                                                        |
| `kit-stargazer-horde`, `kit-espresso-clock`, `host-stagger-openspot`   | The Stargazer through three in a column and a far Leaper in one round, but slower than the rifle at a horde; a second Espresso restarts the clock, a down ends it; `BossHost.stagger` and `openSpot`.                                                               |
| `hardhat-no-headshot`, `kit-stargazer-espresso`, `trap-security-alarm` | A Hardhat head hit is a body hit with a `'clang'`; the Stargazer and Espresso off the rack, the buzz and the faster revive; the alarm skin's rules and feed line.                                                                                                   |
| `review-*`                                                             | Bots don't keep a room open, Testing Rooms are unlisted, a grab ends a knockdown, per-player maps are pruned, late joiners hear the boss, `__test` strings, forced targets for every special, frozen pillow splits and `freeze off`.                                |

## Debug shapes from your code

```ts
import { debugShape } from '../sandbox'; // server/sandbox.ts
import { DSHAPE } from '../../shared/testcmd';
debugShape(
  h,
  `inhale${z.id}`,
  DSHAPE.CONE,
  [z.x, z.y + 0.1, z.z, z.ry, SNACKER.half, SNACKER.range],
  0xff7ac8,
  0.3,
);
```

- `h` is a `BossHost` or the `Room`. The call does nothing unless this is a Testing Room with `overlay on`, so you
  can leave calls in shipped code.
- A shape with the same key replaces the last one, and expires after `ttl` seconds.
- Kinds and data:
  - `SPHERE [x,y,z,r]`
  - `RING [x,y,z,r]` (flat)
  - `CONE [x,y,z,yaw,half,len]` (flat sector, `shared/geom.ts` yaw)
  - `SEG [x0,y0,z0,x1,y1,z1]`
  - `BOX [x0,y0,z0,x1,y1,z1]`
- Wire: `['dshape', key, kind, data, color, ttl]`.

## Notes and rough edges

- **Burst rooms:** set to duds once, when the room starts (`Bursts.setForce`, kept across resets). An `auto` mode
  only applies from the next `reset`.
- **Behind room:** solo survivors always use the fuse rule (that is the real game's rule). To test a behind room,
  add a bot first.
- **Snapshots** go out at the real-time cadence. At a slowed time scale the client sees steps arrive in bursts.
- **Timers under `time` and `pause`:** the server's timers (`pinT`, `kdT`, `sheetT`, pulls, cooldowns) run on room
  time, so `time 0.5` doubles them in real seconds and `pause` stops them. The client's own clocks run in real time:
  its knockdown daze, sheet and pull timers (`me.kdT`, `me.sheetT`, `me.pullT`), the Snatcher self-clear window it
  shows, reloads and fire rates. At a scale other than 1 the two disagree (the client lets you up, or stops the pull,
  before or after the server does); the server's `state` is the truth. Test timing at `time 1`.
- **Waves:** `horde` and trap waves come from hidden cells. In the Testing Room that is often another bay.
- **Bosses:** a dormant (`asleep`) boss still runs its module's `tick`; modules decide for themselves.
- **No cull bake** for the map: the client works visibility out live and logs a warning. `npm run bake:cull` does
  not cover it.
- **Shooting range:** `shared/range.ts` stays the place for weapon numbers. The Testing Room does not show the range
  panel's numbers.
