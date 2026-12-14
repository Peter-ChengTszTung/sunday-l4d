# Chapter contract template

Copy into `docs/chN-contract.md` and fill in. `docs/ch5-contract.md` is the full worked example: copy its wording
where the chapter is similar.

```md
# Chapter N contract (phase 1)

Shared contract for the phase 2 agents building chapter N, "<title>". Design: <direction doc>. Step-by-step brief,
radio lines and lore: <brief doc and section>. Phase 1 landed: <list>. Read this before touching anything; change it
only by agreement with the director.

Run `npm run typecheck && npm test && npm run test:scenarios`. After any wire change, ask for a `netcode-reviewer` pass.

## 1. File ownership

No two agents edit the same file. If you need a change in a file you don't own, ask its owner.

| Agent | Owns (may edit) | Must not edit |
| ----- | --------------- | ------------- |
| map <part> | `shared/chapters/chN<x>.ts`; `client/src/pvs/chN<x>.ts` (generated: `npm run bake:cull <index>`) | everything else |
| story | brief doc; `client/src/locales/zh-hant/chN<x>.ts` | chapter files, code |
| <enemy/boss> | `server/bosses/<id>.ts` or `server/specials/<id>.ts`; its block in `shared/...` | `server/room.ts`, client |
| server owner | `server/room.ts`, `combat.ts`, `shared/constants.ts`, Testing Room files | client, maps |
| renderer | the `client/src` look files the chapter needs: new blueprints (`client/src/blueprints/<file>.ts`), dressing kits (`client/src/dressing/kits.ts`) | `main.ts`, `hud.ts`, `audio.ts`, server, shared |
| <prefabs> | new `BuildingPrefab`s in `shared/prefabs/buildings.ts`, `RoomKit`s in `shared/rooms.ts` (name one owner, often the director) | chapter files, client |
| sound | `client/src/audio.ts` | everything else |
| ui | `client/src/main.ts`, `hud.ts`, `lobby.ts`, `client/index.html`, `client/style.css`, zh-hant `ui.ts` | other client files |

- Single owners: `server/room.ts`, `shared/constants.ts`, `client/src/main.ts` (name each one's owner).
- Frozen contract files (change by agreement, director edits): `shared/level.ts` (incl. `PropType`/`PropLook`),
  `shared/protocol.ts`, `shared/validate.ts`, `shared/chapters/index.ts`, the map builders (`shared/layout.ts`,
  `roads.ts`, `spline-roads.ts`, `planner.ts`, `sites.ts`, `road-kit.ts`, `dual-grid.ts`, `dsl.ts`), registries
  (`client/src/blueprints/index.ts`, `client/src/dressing/index.ts`, `shared/prefabs/index.ts`), `client/src/pvs/index.ts`, <new contract files>.
- Append-only, shared: `client/src/locales/zh-hant/shared.ts`, `testroom.ts`.
- English step text lives in the chapter files (map agents copy it verbatim from the brief).

## 2. Maps, chapters and parts
Index in `MODULES`, `META` fields, part order, where each part starts and ends.

## 3. Types — new constants, enemy rows, weapons, tuning blocks, with their owners.
## 4. Wire protocol — new snapshot fields, client messages, events, field order exactly as listed.
## 5. How things are represented — new step kinds, props, doors, traps: data shape and meaning.
## 6. Server hooks — module interfaces (host APIs) and what each module must do.
## 7. Map data and the builder API — new `LevelBuilder` / `MapLayout` calls, prefabs, room and dressing kits, with examples.
## 8. Client — every dispatch call already made, and what each owner fills in.
## 9. What each phase 2 agent must build — one paragraph per agent, ending in its acceptance checks.
## 10. Testing — Testing Room bays and commands, one scenario file per owner, the chapter's play-through check,
##     the shot list review in `client/tools/level.html`.
```

Fill-in checks before the contract goes out:

- Every file a phase 2 agent touches is in exactly one row.
- Every new mechanic, enemy, prop, sound and HUD element from the brief appears in section 9 under one agent.
- Every agent's paragraph ends in checks it can run itself.
