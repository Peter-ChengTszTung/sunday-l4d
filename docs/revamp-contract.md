# Chapters 2–5 revamp contract: way signs and story props

Shared contract for the agents giving chapters 2, 3, 4, 5-1 and 5-2 the two things chapter 1 got: **way signs in place
of floor arrows**, and **props that tell the story**. Chapter 1 is the worked example: `docs/ch1-contract.md`
(sections 2 "Way signs", 5 and 6), `docs/ch1-props-revamp.md`, and `shared/chapters/ch1.ts` as it is now.

## 1. What changes and what does not

Changes, per chapter:

1. **Wayfinding.** Every `b.arrow` and every `zZ` floor label leaves the chapter. In their place: way signs
   (`b.waysign`) at decision points only, and the sleepwalkers' slipper trail (`b.trail`) where the story has sleepers
   walking somewhere. The Tab wayfinder already works in every chapter (`npm run check:wayfind <index>`).
2. **Props.** Every prop, deco, sign, objective machine, quest item and door is checked against the story
   (`docs/chN-props-revamp.md`, written by the art director), then fixed: kit swaps and additions on the map, new models
   by the renderer.
3. **Prop sizes.** No `WARN prop size` line is left for the chapter in `npm run check:maps`.

Does not change:

- **The layout.** Unlike chapter 1, the maps are not rebuilt: walls, floors, storeys, doors, stairs, safe rooms and the
  critical path stay. A prop may move or change type; if that changes where anyone can walk, every map check must
  still pass.
- **The story.** `META`, `THEME`, `INTRO`, every step (kind, objective, radio, flags, order), every note, every pickup
  count and every tuning number.
- **Labels other code keys on.** `client/src/areas.ts` and `client/src/dressing.ts` match some label text exactly:
  grep them for your chapter's labels before renaming or removing any label.
- Wire protocol, server, HUD, audio.

## 2. Chapters and indexes

| Chapter | File                      | Index (`check:maps`, `bake:cull`, `level.html?ch=`) | Locale (`i18n.ts --dump`) | Brief                                  |
| ------- | ------------------------- | --------------------------------------------------- | ------------------------- | -------------------------------------- |
| 2       | `shared/chapters/ch2.ts`  | 1                                                   | 2                         | `docs/campaign.md` "Chapter 2"         |
| 3       | `shared/chapters/ch3.ts`  | 2                                                   | 3                         | `docs/campaign.md` "Chapter 3"         |
| 4       | `shared/chapters/ch4.ts`  | 3                                                   | 4                         | `docs/campaign.md` "Chapter 4"         |
| 5-1     | `shared/chapters/ch5a.ts` | 4                                                   | 5                         | `docs/campaign2.md`, `ch5-contract.md` |
| 5-2     | `shared/chapters/ch5b.ts` | 5                                                   | 6                         | `docs/campaign2.md`, `ch5-contract.md` |

## 3. File ownership

| Agent                   | Owns (may edit)                                                                                                                                                                                                                                                                               | Must not edit         |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| art (one per chapter)   | `docs/chN-props-revamp.md` for its chapter                                                                                                                                                                                                                                                    | everything else       |
| map (one per chapter)   | its `shared/chapters/chN.ts`                                                                                                                                                                                                                                                                  | everything else       |
| renderer (one)          | `client/src/world.ts`, `proplooks.ts`, `shells.ts`, `dressing.ts`, `areas.ts`, `waysigns.ts`, `setpieces.ts`, `trapgfx.ts`, `geo.ts`, `gfx.ts`; `client/tools/props.ts`; in `shared/level.ts` only `PROP_SIZE` / `PROP_TOP` rows for new looks (the look names themselves are the director's) | chapter files, server |
| story (one)             | `client/src/locales/zh-hant/ch2.ts` … `ch5b.ts`; the chapter sections of `docs/campaign.md` and `docs/campaign2.md`                                                                                                                                                                           | chapter files, code   |
| director (main session) | this file, `shared/validate.ts`, the rest of `shared/level.ts`, `client/src/pvs/*` (cull tables are baked once, at the end, for every chapter)                                                                                                                                                |                       |

A change you need in a file you don't own is a request in your report, not an edit.

## 4. Way signs on the map

The rules of `docs/ch1-contract.md` section 2 "Way signs on the map", section 5 "How things are represented" and
section 6 "Builder API" apply as written. In short:

- **No `b.arrow` and no `zZ` labels** left in the file.
- Signs **only where a player could go wrong**: forks, exits of large spaces, doors that are the way on, ladders and
  stairs that are the way up. A straight corridor or street needs none. Every step's route has at least one sign where
  it leaves the previous step's space. Chapter 1 has 43 signs for 24 steps: expect far fewer signs than the arrows
  they replace.
- **Pick the look by who would have put it there**, from the chapter's props spec (its "Way signs" section).
  `board` is a free-standing sandwich board; `spray` and `neon` go on a wall. Text is a destination from the story in at
  most 14 characters, or none.
- **Four new looks** (`WaySignLook` in `shared/level.ts`, landed; `waySignStands` says which stand free). Use them
  directly, with the same builder call:
  - `plate` (chapter 3): a stencilled steel plate wired to a fence, wall or container. On a wall, like `spray`
    (`wall` side needed). `color` its ground (rail yellow by default).
  - `road` (chapters 5-1, 5-2): a road-sign plate on two posts in the middle of a tile, its lower edge 2.0 m up, clear
    of car roofs. Free-standing, like `board`. `color` green `0x2f7d4f` for highways (default), yellow `0xffd43b` for
    roadworks.
  - `post` (chapter 4): a ranger's timber fingerpost with one green finger. Free-standing, like `board`.
  - `hang` (chapter 2): a two-sided blade hung from the ceiling of an interior, over the middle of a tile.
    Free-standing for the builder and the validator (no wall needed); only indoors, under a ceiling.
- Upstairs signs: call `b.level(k)` first.
- `shared/validate.ts` errors on a sign whose tile is not open floor, or a wall sign with open floor behind it.
- **Trails** (`b.trail`) only where the story has sleepers heading somewhere; along the critical path they guide, off
  it they are story.
- Wall signs must not sit behind glass shopfronts, props, lamps or awnings (chapter 1 had to move several).

## 5. Props

- The spec for a chapter is `docs/chN-props-revamp.md`, in the format of `docs/ch1-props-revamp.md`: renderer facts
  checked against today's code, what each area should say without text, the inventory with a verdict per row, kit swaps
  and additions (map), new-model requests with ids `N1…` and priorities P1–P3 (renderer), and a "Way signs" section
  naming the look for each district.
- `PROP_SIZE` in `shared/level.ts` gives every prop type's footprint; the map fixes every `WARN prop size` (change the
  footprint, change the type, split into several props, or `big: true` only where the story wants it oversized).
- A prop the kit lacks is placed as the closest stand-in at the right footprint, marked
  `// PROP REQUEST: <spec id> <name>`. The map agent swaps stand-ins once the renderer has built them.
- **Look names are landed** in `shared/level.ts` (`PropLook`, with the type each belongs on; `NoteLook` `mask`;
  `DecoKind` `chandelier`), ahead of their models: the map uses the final look now (it draws as the plain type until
  the renderer builds it), so there is no second swap pass. Each spec's N-id maps to: chapter 2 `chopper`, `pod`,
  `ambulance`, `souppot`, `glass`, `table`, `coffee`, `mannequin`, deco `chandelier`; chapter 3 `loco`, `boxcar`,
  `shipbell`, `crane`, `pillows`, `leak`, `redbutton`, `forklift`; chapter 4 `mast`, `sleeper`, `wakeup`, `logs`,
  `limo`, `climber`, `bell`, and `loco`; chapter 5 `bedframes`, `sofa`, `towtruck`, `moonsign`, `telescope`,
  `mattress`, `beachhut`, note look `mask`. Requests that are wall, facade or shell rules keyed on a label (Bertha's
  cab, container-stack walls, No. 9, Wren's window, the roadworks crane, the salt dome, jam vehicle shells) need no map
  change beyond keeping the label. A `PROP REQUEST` comment is only for something not on this list.
- New models are built in the game's cel style with ink outlines, as a `PropLook` on an existing `PropType` where one
  fits (free collision and footprint), a new `PropType` only when none does.

## 6. Checks

- map: `npm run check:maps <index>` (no errors, no `prop size` warnings, no new warnings), `check:traps`,
  `check:bursts`, `check:gates`, `check:sight`, `check:horde`, `npm run check:wayfind <index>`, `npm run typecheck`,
  `npm test`, `npm run test:scenarios`, `npx oxfmt` on the chapter file. Not `bake:cull`: the director bakes once at
  the end.
- renderer: `npm run typecheck`, `npx oxfmt` on its files, each new look in the guide's Props tab
  (`client/tools/props.ts`), screenshots in the GPU-backed chrome-devtools browser.
- story: `npm run check:i18n`.
- director, at the end: `bake:cull` for every chapter, `check:cull`, the whole suite, the shot lists.
