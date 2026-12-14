---
name: mirror-to-teammates
description: Use when adding or changing anything a survivor does, holds or shows (a weapon, an attack, an action, an item, a light, an effect), so other players see it on that survivor's chibi; or when a teammate's action is missing or frozen on other players' screens.
---

# Mirror to teammates

Everything a survivor sees themselves do in first person has a **mirror**: the same action, readable on their chibi
on every other player's screen. A change is not finished when it works for the player doing it. It is finished
when a teammate watching them can tell what they are doing.

Earlier mirrors, each added after the fact because the first-person version shipped alone:

| Action | Channel to the other clients | How it is drawn (`client/src/remotes.ts` unless noted) |
| --- | --- | --- |
| Flashlight | `ANIM.TORCH` bit in `PlayerSnap[11]` | `mateTorches` feeds their beams to `setMateTorches` (`client/src/gfx.ts`), aimed with their eased look pitch |
| Gun aim angle | look pitch `rx`, `PlayerSnap[5]` | `gunPivot` tilts with `m.tilt`; `chibi.aimPitch` lifts arms and head; tracers start at the tilted muzzle |
| Bat and machete swings | `'shot'` event with a melee weapon | `remotes.swung` starts it; `MATE_SWINGS` keys sweep the weapon on `gunPivot`; `chibi.swingYaw` / `swingPitch` make the arms follow it |
| Gun recoil | `'shot'` event with a gun | `remotes.fired` kicks the gun back on `gunPivot` (the tracer and muzzle flash are in `main.ts`) |
| Aiming and throwing a throwable | `ANIM.LOB` bit while aiming; `'shot'` event with a throwable | `'lob'` pose cocks the arm with the item behind the head; `remotes.tossed` flings it (`'toss'` pose) and hides the item once it leaves the hand |
| Shove | `'shove'` event | `remotes.shoved`: `'shove'` pose thrusts both arms out, the gun pushed forward, the whoosh where they stand |

Read the matching code before building a new mirror: it is the pattern to copy.

## Steps

1. **List what the player sees.** Everything the change shows in first person (`client/src/viewmodel.ts`, effects,
   sounds, the HUD): the motion of the held item, the body's motion, lights, particles, sounds. Done when each
   visible part is on the list.
2. **Find the channel.** Ongoing state (held, on or off, an angle) rides the player snapshot: a `PlayerSnap` field
   or an `ANIM` bit. A one-off moment (a shot, a swing, a throw) rides an event. Check first whether the server
   already relays it: the swing mirror needed no protocol change, since the `'shot'` event already reached every
   client. Done when every listed part has a channel. If one needs a new field, bit or event, the change touches
   netcode: have the `netcode-reviewer` agent check it.
3. **Draw it on the `Mate`.** Body motion is a pose in `client/src/chibi.ts`; the held item is `m.gun` on
   `m.gunPivot`; effects come from `fx` at the item's world transform; sounds play through `sfx.at(m.y)` at their
   position. Drive the held item and the arms from **one source** (the item's key pose feeds the arm pose), so the
   hands stay on it. Timed motion (`sin(ph * …)`) drifts out of step with the item. Done when every item from step 1
   has a drawing on the `Mate` fed by its channel.
4. **Fit the existing gates.** `Remotes.update` works out the pivot and gun transforms in one place every frame
   (`pivotX`, `gunX`, `gunPush` and the rest): add the new motion there, so it returns to rest by itself when it
   ends. Respect what already hides or overrides a teammate: in the fog (`m.near`), downed, pinned, on a mount,
   swallowed, healing or reviving. Done when the new motion lives in `Remotes.update`, returns to rest on its own,
   and yields to every one of those states.
5. **Watch it from the other side.** `npm run dev`, two tabs in the same room, do the action in one and watch from
   the other (or hand that to the `playtester` agent). Done when every item from step 1 reads on the watching
   screen.

## Gotchas

- Gun meshes are shared per weapon (`worldGun`): move the entity, never the mesh.
- A teammate's snapshot can lag their events: just after a weapon swap, the weapon a `'shot'` event names may not
  be the model in their hands (`m.gunW`) yet. The swing mirror takes its length from the event and its arc from the
  held model, and only sweeps a held close-in weapon: keep a new mirror just as safe when the two disagree.
