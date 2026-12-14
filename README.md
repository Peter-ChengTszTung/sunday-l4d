# Chibi Outbreak

A desktop browser co-op zombie survival shooter for up to eight players, tuned for squads of four.
The default look pairs chibi characters and ink outlines with a server-driven horde. Built with
TypeScript and [PlayCanvas](https://playcanvas.com) on WebGL2.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000 — server + Vite middleware, reloads on change
```

Production:

```bash
npm run build      # bundles the client into dist/
npm start          # serves dist/ and the game WebSocket on $PORT (default 3000)
```

Or with Docker: `docker build -t chibi-outbreak . && docker run -p 3000:3000 chibi-outbreak`.

Everything (pages, assets, `/ws`) is on one port, so any host that supports WebSockets works.

## Playing together

Enter a name. The lobby lists open rooms (chapter, current objective, who's in): click **JOIN**,
or **QUICK PLAY** to drop into any room with a free seat. **New room** picks the chapter and
where to start: the chapter start or any of its checkpoint safe rooms. Tick _Private_ to keep
the room off the list. In game, the top-right button copies an invite link (the room code is
the URL hash), and opening it shows a one-click join.

Open **Graphics** in the lobby or pause menu to choose **Classic** or **Realism**.
Each player can change modes and quality in the same room. A brief loading panel
covers a mode change. The room keeps running, so choose a quiet moment to switch.
Use **Advanced graphics** to adjust filtering, anti-aliasing and individual effects.
The live readout shows the world and display resolutions and the frame rate.

| Key                 | Action                                                             |
| ------------------- | ------------------------------------------------------------------ |
| `WASD` / mouse      | move / aim                                                         |
| `Shift` (hold)      | crouch for slower movement and tighter aim                         |
| `LMB`               | shoot                                                              |
| `MMB`               | toggle aim down sights (opens the Stargazer's scope)               |
| `RMB`               | shove (staggers zombies around you)                                |
| `R`                 | reload                                                             |
| `E`                 | pick up / use, hold to help up a downed teammate                   |
| `Q` (hold)          | use medkit                                                         |
| `1` `2` `3` / wheel | primary / sidearm / close-in weapon (wheel also cycles throwables) |
| `4` `5`             | take a throwable in hand: hold `LMB` to aim, release to throw      |
| `G`                 | quick throw                                                        |
| `Space` `F` `M`     | jump / flashlight / mute                                           |

**The campaign:** four chapters (_The Long Lullaby_, briefed in `docs/campaign.md`), each a
30–60 minute run. A quest guides the squad: the objective at the top of the screen, a yellow
waypoint marker, and radio chatter. Steps are _reach_ a place, _gather_ everyone somewhere,
_use_ a machine (often followed by a holdout), _collect_ scattered items, or _hold out_.
Mid-chapter safe rooms are checkpoints: wipe after one and the squad restarts there. Every
chapter builds to a **Big Hold On**: a holdout with far bigger hordes, and a mounted support gun
at the stand (the _Popcorn Gatling_ minigun, the _Thump Cannon_ or the _Fizzbang Pod_ rockets).
Press **E** at one to man it (E or Space lets go). You turn within its arc, and it overheats or
reloads instead of running dry. Finish a chapter and the room moves on to the next. Pick the
starting chapter in the lobby.

**Weapons:** everyone starts with the _Pea Shooter_ (endless ammo). Primaries are found at
weapon stops: the _Buzz Blaster_ (SMG), _Boomstick_ (pump shotgun) and _Long Bonker_ (rifle),
then rarer finds later on: the _Rumble Drum_ (auto shotgun), the _Bloop Tube_ (grenade launcher;
lobbed shells, a big blast that only nicks the squad near its centre, half-armed closer than 3 m),
and two sidearms that replace the Pea Shooter and are still endless: the _Thunder Pea_ (magnum)
and the _Desert Eagle_ (slower and heavier: one round drops a common and goes through three). Each gun has a reach: full
damage out to a distance, then falling off to a floor (shotguns hit hard up close and barely
tickle at 20 m; rifle and magnum hold up far longer) and nothing past its maximum range. Heavy
guns slow you a little. Accuracy is per gun too: holding the trigger widens the spray (the SMG
settles fast; the rifle stays tight in bursts but drifts on long full-auto), and running or
jumping throws shots wide. Click the mouse wheel to steady your aim and walk more slowly.
Click it again to lower the gun. **V** shoves with any weapon. Guns are
single-use: the first survivor to grab one takes it, so share them out. Each ammo pile refills
every survivor once. Medkits (one carried, healing most of your missing health) are rolled each
attempt and scale with the squad's size. Loot comes back on a checkpoint restart.

**Close-in weapons** go on your belt (key `3`) beside your guns: the _Bonk Bat_ (wide swing,
one-hits commons) and the _Snip-Snap_ (fast). They
never run out and they are silent, so a swing wakes nobody. **Throwables** (up to three carried in any mix; `4` / `5` take one in hand, hold left mouse to aim along the
shown arc and release to throw; `G` throws one straight away): the
_Hot Sauce_ firebomb leaves a burning patch for 9 s (it burns you too) and the _Rattle Bomb_ draws
every common nearby for 5 s, then explodes. A **Pillow Vest** gives 50 armour that soaks up half of
each bite or hit until it is used up (goo and fire go straight through).

**The horde:** walkers, plus specials that the campaign introduces one at a time (chapter 1 opens
with walkers only): the _Leaper_ (pounces from range), the _Puffer_ (explodes into goo that calls
more walkers), the _Drooler_ (spits goo pools), the _Charger_ (bull-rushes and pins), the _Alarm
Clock_ (rings for a mini-horde), the _Snatcher_ (lassoes a survivor and reels them in: shoot it or
shove the victim free), the _Piggyback_ (rides a survivor away from the team: shove it off) and the
_Weeper_ (sits sobbing; linger near her or hurt her and she flattens whoever woke her). Two uncommon
commons join the hordes later: the _Tinpot_ (bullets do a quarter damage to its front until it is shoved) and the
_Raincoat_ (fireproof). The _Brute_ (one or two per run) hits like a truck. At 0 HP you go down and bleed out unless a teammate helps you up (solo, you can get
yourself up once per attempt). While down, every hit does a tenth of its damage, buying the team time to reach you, and you can still shoot: your sidearm comes out (and whatever you held goes back in hand once you are up). Going down again before a medkit or a safe room counts: the
third down (second on Nightmare) knocks you out. Knocked-out players are rescued next to a
teammate after 15/30/45 s (Easy/Normal/Hard; on Nightmare only at the next safe room), and every
safe room rescues them. Shoving tires you: spam it and it slows down. If nobody is left standing
the squad restarts at the last checkpoint.

## Layout

```
shared/   constants, wire protocol types, level.ts (chapter builder kit + collision/LOS/BFS),
          chapters/ (one file per chapter), validate.ts (static quest/reachability checks)
server/   index.ts (HTTP + WebSocket host), room.ts (authoritative simulation + director)
client/   index.html, style.css, src/ (PlayCanvas rendering, input, HUD, synthesised audio)
scripts/  smoke.ts — headless end-to-end test; check-chapters.ts — chapter validator
docs/     campaign.md — story bible and per-chapter quest briefs
```

- **Authority:** the server owns zombies, health, pickups and win/lose. Clients own their
  movement and do their own hitscan, sending hit claims the server sanity-checks
  (a scheduled fire-rate clock, range, pellet count; piercing rounds must lie in a lane along
  the shot and in sight; grenade impacts must pair with a shell actually fired and be in range
  and sight of where it was fired). Fine for co-op with friends; not cheat-proof.
- **AI:** the horde picks one survivor at a time (the one with the most commons on them; kept
  until they go down) and follows a breadth-first flow field toward them, swiping at anyone else
  who gets in the way. A zombie runs straight at its target whenever the straight line there is
  clear for its body. Specials keep their own targeting (nearest, or a lone wolf). The director spawns out of sight, a walk away, and
  paces itself like Left 4 Dead's: each survivor's intensity (hurt, downed, pinned, close kills)
  drives a BUILD_UP → SUSTAIN → FADE → RELAX cycle (a build-up that never peaks still ends after
  60-90 s, scaled by difficulty, so a careful team gets its breathers too); mobs come faster while the team pushes on,
  and a team that camps gets a horde from behind. Specials fill a few slots (per-type respawn
  cooldowns), lurk out of sight until the slots are full or ~20 s pass, then attack together; a
  survivor who strays far from the team draws them. Besides the scripted Brute, each attempt may
  roll a roaming one at a random point 30-70% along the chapter's route (clear of safe rooms,
  holdouts and the scripted one); it comes from ahead when the team passes that point, and timed
  mobs pause while a Brute is up. Holdouts are staged like L4D2 crescendos: waves with
  breathers between, a coordinated special push, sometimes a Brute, then a final rush from two
  sides (a default curve from the hold length; a step's `holdScript` can author its own). Sleeping wanderers are placed once per area per attempt
  (`shared/regions.ts`; `b.density(...)` in a chapter scales or zeroes an area), so a cleared
  street stays cleared. Run the server with `DIRECTOR_DEBUG=1` to log phase changes, ambush
  releases, lone-wolf picks, the rolled Brute point and wanderer placement.
- **Presentation** starts in Classic at Sharp on a new profile. Realism loads its
  procedural assets, interface and Web Audio mix on demand. The session owns one
  PlayCanvas application, connection, input loop and audio context.
  Everyone shares the same simulation, level, objectives, collision and rooms.
  See the [developer review and reproduction guide](docs/realism.md) for the layer
  boundaries, local benchmarks and evidence viewer.
- **Rendering** uses PlayCanvas with GLSL. Classic’s banded lighting, flashlight,
  fog and ink outlines live in `client/src/classic/gfx.ts`. The enhanced renderer
  starts at `client/src/gfx.ts`. Both generate the world and all models in code
  and synthesise their sound in the browser.

## Checks

```bash
npm run typecheck
npm test           # boots a server, joins two bots, plays join → combat → revive → chapter 1's whole quest
npm run check:maps # validates every chapter (reachability per door state, pacing estimate)
npm run check:cull # scenery culling: nothing hidden that is in sight, and draw/triangle counts (client/src/cull.ts)
npm run bake:cull  # after changing a map or the world builders: rebuilds the visibility tables in client/src/pvs/
```

**Guide:** with `npm run dev`, open <http://localhost:3000/tools/guide.html>. Three tabs, in English or
Traditional Chinese (picker in the header; the same saved choice as the game):

- _Infected_ and _Weapons & gear_: the model (drag to turn, pose buttons), stats read straight from
  `shared/constants.ts`, when each infected type first appears in the campaign, how to beat it and
  shots-to-kill tables.
- _Maps_ (`guide.html#maps`; the old `tools/maps.html` redirects there): it shows each
  chapter top-down (floors, props, loot, doors, lamps, quest areas and the routed critical path),
  the validator report and estimated play time, per-step radio lines and lore notes. Click a step
  to focus it (doors shown as at that step); "play from this step" opens the game jumped there.
  The `regions` layer shows the wanderer regions (tinted, bordered, labelled with id and expected
  sleepers at higher zoom) and any `b.density` overrides; hover a tile for its region.
  Dev servers accept the step jump (`?room=X&ch=N&step=K`); production does not unless `ALLOW_DEBUG=1`. The Testing Room
  (docs/testing-room.md) has its own flag: production opens it only with `ALLOW_TESTROOM=1`.

**Level viewer:** with `npm run dev`, open <http://localhost:3000/tools/level.html> (`client/tools/level.ts`).
It draws any chapter (or the Testing Room) with the game's own renderer (`buildWorld`, set pieces, mounted
guns, traps, chapter 5's vehicles) and nothing else: no server, no director, no zombies. Use it to check a
map after changing it instead of playing it.

- _Camera:_ click the view to take the mouse (Esc lets go); WASD, Space/E up, C/Q down, Shift ×4, wheel
  changes the speed. The view is kept in the URL (`?ch&step&x&y&z&yaw&pitch`, degrees); "Copy link" copies it.
- _Quest steps:_ click one to see the map as it stands when that step begins (its items and objective
  marker, the doors opened and closed by the steps before it, the bus or convoy where they left it), with
  its area outlined. Doors can also be forced all open or all closed (O).
- _Shots:_ a list of camera views per chapter for map reviews: the spawn, one per step (at its waypoint,
  looking along the route to the next) and one per safe room, each on open floor at eye height or, with
  "Raised shots" (H), from a three-quarter view above. `[` and `]` step through them.
- _Toggles:_ torch (F), fog (G), cutaway of the storeys above the one on show (X; from above only),
  pickups (L), markers (M), culling (U), panels (Tab or `?ui=0`). Right-click (or click while flying)
  for what the game has at that spot: tile, storey, node, floor, walkable, wall, door, prop, nearest
  pickup, step areas. The corner map teleports.
- _Scripts and agents:_ pointer lock does not work under automation, so drive it with `window.__level`:
  `load(ch)`, `shots()`, `shot(i, raised?)`, `goto(x, y, z, yaw, pitch)`, `step(i)`, `pick(x, z, lv)`,
  `stats()`, `set({ doors, torch, fog, cutaway, storey, pickups, markers, culling, ui })`. The moving
  ones return a promise that resolves once the new view is drawn, ready for a screenshot.
- The scenery culling is the game's (`cull.ts`), fed the free camera's position: an eye off the map, above
  its top storey or inside a wall is drawn everything; elsewhere the baked table or an on-the-spot answer
  is used. From above, buildings are open shells (the game never looks down on them).

`?debug` on the URL allows input without pointer lock and exposes `window.__game`.
