// Wire protocol (JSON over WebSocket). Tuples keep snapshots compact.
import type { LootKind } from './level';

// [id, x, y, z, yaw, pitch, hp, state, weapon, meds (counts per kind, see constants.ts packMeds: a lone medkit is 1), reviveFrac, anim (the 'p' message's
// `a` echoed: constants.ts ANIM bits), respawnIn, armor, throwables (counts per kind, see constants.ts packThrowables), mount (ChapterDef.mounts index
// manned, -1 = none), status (constants.ts PSTATUS bits: knocked down, under a sheet, swallowed, rooted, buzzing, carrying),
// optional patient id for a revive accepted this tick (ANIM.REVIVE)]
export type PlayerSnap = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number?,
];
// Player y is the absolute height of their feet (floor height of their storey/stair + any jump).
// [id, type, x, z, yaw, state, y, aux] (y: absolute feet height in metres, including stairs and climbs).
// aux: bosses (shared/bosses.ts packAux: current act and flags), a sitting Weeper's anger, an Under-Bed's act
// (shared/specials.ts UBACT), or a dormant common's activity (constants.ts SLEEP_ACT); absent = 0.
export type ZombieSnap = [number, number, number, number, number, number, number, number?];
// On the wire a zombie is either its full ZombieSnap or just [id]: "still here, nothing new to show" (it has not
// changed since it was last sent, or it is far from everyone and skipped this snapshot, see SNAP_FAR). A survivor
// who joins gets every zombie in full on their first snapshot. ZombieTable turns the wire list back into full ones.
export type ZombieWire = ZombieSnap | [id: number];
// Optional cosmetic tail, generated at the same point as the server's damage
// callbacks. A miss remains six numbers/strings. One small integer per victim
// encodes id, BPART (three bits), armour and high contact. No new claims.
export type ShotEvent = [
  'shot',
  pid: number,
  weapon: number,
  ex: number,
  ey: number,
  ez: number,
  contacts?: number[],
];
export function recordContact(
  ev: ShotEvent | null,
  id: number,
  head: boolean,
  hard: boolean,
  part = 0,
) {
  if (!ev) return;
  const code = id * 32 + (part & 7) * 4 + (hard ? 2 : 0) + (head ? 1 : 0);
  const list = (ev[6] ??= []);
  for (let i = 0; i < list.length; i++) {
    if (Math.floor(list[i] / 32) !== id) continue;
    // Only one response if a spread covered both a weak spot and the body.
    if (hard || part || (head && !(list[i] & 30))) list[i] = code;
    return;
  }
  list.push(code);
}
export function readContact(code: number) {
  return {
    id: Math.floor(code / 32),
    head: !!(code & 1),
    hard: !!(code & 2),
    part: (code >> 2) & 7,
  };
}
// Every event position below carries a trailing y (metres, the floor height there) so effects and
// sounds land on the right storey.

export type GameEvent =
  // Fresh start or checkpoint restart: chapter, active step, door mask, taken pickup ids, keep gear (1 = checkpoint restart:
  // same guns, ammo topped up; 1 with a chapter index the client was not on = the next part of the same chapter: the
  // survivor walked in with their kit, so guns, ammo as it was, throwables, meds and armour all stay).
  | ['reset', chapter: number, step: number, doors: number, taken: number[], keepGear: number]
  | ['tp', pid: number, x: number, z: number, yaw: number, y: number]
  | ['msg', text: string]
  // `pid` used medical item `med` (index into MEDS).
  | ['heal', pid: number, med: number]
  | ShotEvent
  // Optional, presentation only. A miss retains the old two-element tuple.
  | ['shove', pid: number, contacts?: number[]]
  | ['pk', pickupId: number]
  // `pid` picked up `pickupId`. Ammo piles send only this (no 'pk'): a pile is spent for that survivor alone.
  | ['got', pid: number, pickupId: number]
  // Loot held back by thinning comes back (a survivor joined): show these pickups again.
  | ['loot', pickupIds: number[]]
  | ['use', pid: number, pickupId: number]
  | ['door', doorId: number, open: number]
  // Burst room `id` (ChapterDef.bursts) just burst: its side door came off (a 'door' open event for that door comes with it).
  // Sent only at the burst: nothing before it tells a live room from a dud. (x, z, y): the door's middle; `special`: 1 if a special came out.
  | ['burst', id: number, x: number, z: number, y: number, special: number]
  | ['step', index: number]
  | ['item', pid: number, pickupId: number, have: number, need: number]
  | ['checkpoint']
  | [
      'zdie',
      zid: number,
      x: number,
      z: number,
      type: number,
      head: number,
      killer: number,
      y: number,
    ]
  | ['boom', x: number, z: number, y: number]
  | ['goo', pid: number]
  | ['hurt', pid: number, dmg: number, sx: number, sz: number]
  | ['down', pid: number]
  | ['dead', pid: number]
  | ['revived', pid: number, by: number]
  // `pid` is one down from death (SURVIVOR_RULES.downs) until a medkit, rescue or safe room.
  | ['last', pid: number]
  | ['kb', pid: number, vx: number, vz: number]
  // A horde is coming; (x, z): where its main body spawns from (absent if it trickles in from all over).
  | ['horde', x?: number, z?: number]
  // A Brute is coming; `n` = 2: a pair of them (server/tuning.ts BRUTE_PAIR).
  | ['brute', n?: number]
  | [
      'end',
      won: number,
      kills: number,
      seconds: number,
      board?: [number, number][],
      nextChapter?: number,
    ]
  // --- Charger / Drooler / Alarm Clock (zombie states CHARGE, PIN, RING travel in ZombieSnap).
  // A charging Charger hit a wall and stunned itself.
  | ['slam', zid: number, x: number, z: number, y: number]
  // Survivor `pid` is held at (x, z) by zombie `zid`: pinned to a wall by a Charger, lassoed by a Snatcher or ridden by a
  // Piggyback. Until 'unpin' the server owns their position (the victim follows their own PlayerSnap).
  | ['pin', pid: number, zid: number, x: number, z: number, y: number]
  | ['unpin', pid: number]
  // A goo glob in flight from (x0, z0) to (x1, z1), landing after `flight` seconds (the server simulates the same arc).
  | [
      'spit',
      zid: number,
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      flight: number,
      y0: number,
      y1: number,
    ]
  // A goo puddle of radius r appeared; it lasts `life` seconds.
  | ['puddle', id: number, x: number, z: number, r: number, life: number, y: number]
  // Puddle damage (a quiet 'hurt': no knock/slow on the client). `ramp`: 0..1, how far the Drooler's goo has ramped up on them (absent = 0).
  | ['sizzle', pid: number, dmg: number, ramp?: number]
  // An Alarm Clock started ringing (kill it within ALARM.ringTime)…
  | ['ring', zid: number]
  // …and this one rang out: a mini-horde is coming.
  | ['alarm', zid: number, x: number, z: number, y: number]
  // --- Weapons. A launcher grenade from survivor `pid` went off at (x, y, z); power 1 = armed, < 1 = half-armed close-range pop.
  // (pid 0: a Rattle Bomb going off; nobody predicted it, so every client shows it.)
  | ['blast', pid: number, x: number, y: number, z: number, power: number]
  // --- Throwables. A fire patch of radius r burns at (x, z) for `life` seconds.
  | ['fire', id: number, x: number, z: number, r: number, life: number, y: number]
  // A Rattle Bomb landed at (x, z): it rattles for `secs` seconds, then 'blast'.
  | ['lure', x: number, z: number, secs: number, y: number]
  // A bullet bounced off Tinpot `zid`'s front.
  | ['clang', zid: number]
  // Survivor `pid`'s armour soaked up part of a hit.
  | ['armor', pid: number]
  // The Weeper `zid` is stirring (stage 1) or awake and after survivor `pid` (stage 2).
  | ['weeper', zid: number, stage: number, pid: number]
  // Survivor `pid` manned mounted gun `mount` (ChapterDef.mounts index), or let go of it (-1). Manning, they stand at its seat.
  | ['mount', pid: number, mount: number]
  // --- Booby traps (ChapterDef.traps; docs/traps-and-bursts.html). Trap `id` is now in TRAP_ST `state`; `by`: the
  // survivor who set it off (or broke it), 0 = nobody, -1 = a charging Charger.
  | ['trap', id: number, state: number, by: number]
  // Armed traps are live (1) or dark (0: a holdout or a Brute fight is on and they can't go off).
  | ['traps', on: number]
  // --- Specials and bosses (docs/boss-contract.md).
  // A special stopped at its worst moment (constants.ts FEAT: deadstop, skeet, leveled, crown) by survivor `pid`.
  | ['feat', feat: number, pid: number, zid: number]
  // Survivor `pid` knocked flat for `secs` s (constants.ts PSTATUS.KNOCKED); secs 0 = back up early. The knock's push comes as a 'kb'.
  | ['kd', pid: number, secs: number]
  // A Night Nurse's sheet over survivor `pid` for `secs` s (PSTATUS.SHEET); secs 0 = off, `by`: the teammate whose shove cleared it (0 = it wore off).
  | ['sheet', pid: number, secs: number, by: number]
  // Survivor `pid` is dragged toward (x, z) at `speed` m/s for `secs` s (a Snacker's inhale); the client moves itself. secs 0 = stop.
  | ['pull', pid: number, x: number, z: number, speed: number, secs: number]
  // A Brute rips up debris to throw: it lets go in `secs` s.
  | ['heave', zid: number, secs: number]
  // Debris in flight from (x0, y0, z0) (y0: launch height, absolute) to the landing (x1, y1, z1) (y1: floor height), landing after
  // `flight` s. The client draws the arc and a marker on the landing spot for the whole flight.
  | [
      'debris',
      zid: number,
      x0: number,
      y0: number,
      z0: number,
      x1: number,
      y1: number,
      z1: number,
      flight: number,
    ]
  // Debris landed at (x, z) on the floor at height y; survivors within r m were hit.
  | ['crash', x: number, z: number, y: number, r: number]
  // A signature boss (ZT type `type`) has come: banner, music. (The Brute keeps its own 'brute' event.)
  | ['boss', type: number, zid: number]
  // A boss effect (shared/bosses.ts BFX `fx`): where, and two numbers whose meaning depends on the effect.
  | ['bfx', zid: number, fx: number, x: number, y: number, z: number, a: number, b: number]
  // --- Chapter 5 quests (docs/ch5-contract.md; shared/quests.ts has the state tables).
  // Escort: vehicle `vehicle` (ChapterDef.vehicles index) is now in ESCORT_ST `state` (it started, stopped and why, arrived).
  // Where it is comes in every snapshot (SnapMsg.vh).
  | ['esc', vehicle: number, state: number]
  // Carry: item `item` (a pickup id) is now in CARRY_ST `state`; `pid`: who picked it up, dropped it or delivered it (0 = nobody:
  // a reset put it back); (x, z, y): where it lies when DROPPED (y: floor height); when DONE, x is how many are delivered now; else 0.
  // A late joiner gets one per item that is held or lying dropped.
  | ['cy', item: number, state: number, pid: number, x: number, z: number, y: number]
  // Split: switch `index` (0 or 1 of Step.pair) is now in SPLIT_ST `state`; `pid`: who threw it (0: it sprang back by itself).
  | ['sw', index: number, state: number, pid: number]
  // --- Chapter 6 (docs/ch6-contract.md).
  // Dynamic loot drop (Tooth Fairy killed while fleeing, id >= 10000; cleared on reset, caught up on join).
  | ['drop', id: number, kind: LootKind, x: number, y: number, z: number]
  // Floatie death ring pop at (x, z, y).
  | ['pop', x: number, z: number, y: number]
  // Zombie washed off pier into F.WATER by Splash Cannon at (x, z, y).
  | ['splash', x: number, z: number, y: number]
  // Splash Cannon cleared a hazard: kind 0 = goo puddle, 1 = fire patch.
  | ['wash', kind: number, id: number]
  // --- Testing Room (dev only, docs/testing-room.md). A debug shape for the client overlay: `key` names it (a newer shape
  // with the same key replaces it), `kind` is shared/testcmd.ts DSHAPE (its `data` layout is listed there), `color` 0xRRGGBB,
  // shown for `ttl` s. Only sent while the room's overlay is on (server/sandbox.ts debugShape).
  | ['dshape', key: string, kind: number, data: number[], color: number, ttl: number];

/** GET /api/rooms entry (listed rooms only). */
/** `diff`: DifficultyId (shared/constants.ts DIFFICULTIES); absent = 'normal'. */
export interface RoomInfo {
  code: string;
  ch: number;
  title: string;
  step: number;
  steps: number;
  objective: string;
  players: string[];
  max: number;
  state: string;
  diff?: string;
}

export interface RosterEntry {
  id: number;
  name: string;
  look: number;
}

export type ServerMsg =
  // diff: the room's DifficultyId (absent = 'normal').
  | {
      t: 'w';
      id: number;
      room: string;
      ch: number;
      step: number;
      taken: number[];
      doors: number;
      x: number;
      z: number;
      y: number;
      debug: number;
      diff?: string;
      /** Booby-trap states by trap id (TRAP_ST), and whether armed ones are live (1) or dark (0). */ tr?: number[];
      ton?: number;
    }
  | { t: 'ro'; players: RosterEntry[] }
  | { t: 'err'; msg: string }
  // Reply to a Testing Room command ('sbx'): `out` is the command's result (JSON), `err` why it was refused.
  | { t: 'sbx'; id: number; ok: boolean; out?: unknown; err?: string }
  // g = open door mask, ho = holdout seconds left (-1 none), q = active step, qc = collected items for a collect step.
  // gt = the HoldGate stopping the holdout timer right now (absent: none): [gate index into Step.gates, progress 0-1 for an
  // area gate, id of the survivor on its spot (0 = nobody)].
  // qc also counts a `carry` step's delivered items (and a holdout's, when it has HoldGate.carry gates).
  // qx (docs/ch5-contract.md, docs/ch6-contract.md; absent when the active step has none): the active quest step's live numbers.
  //   escort: [ESCORT_ST state, progress 0-1 along this leg]
  //   split:  [progress0, left0, by0, progress1, left1, by1] per switch of Step.pair: hold progress 0-1 (1 = thrown),
  //           seconds left of its LIVE window (0 if not thrown), id of the survivor holding it now (0 = nobody)
  //   quiet:  [noise01, tripped] (noise 0..1 of 100%, tripped 0 or 1)
  //   ride:   [RIDE_ST state, progress01] (state 0..2, revolution progress 0..1)
  // vh (absent on maps without vehicles): per ChapterDef.vehicles entry, metres its lead car is along its track.
  // dk (absent while no Wind-Up Ducks are waddling): flat [id, x, z, y, yaw, ...] for active ducks.
  | {
      t: 's';
      st: 'play' | 'won' | 'lost';
      g: number;
      ho: number;
      gt?: [number, number, number];
      q: number;
      qc: number;
      qx?: number[];
      vh?: number[];
      dk?: number[];
      p: PlayerSnap[];
      z: ZombieWire[];
      ev: GameEvent[];
    };

export type SnapMsg = Extract<ServerMsg, { t: 's' }>;
/** A snapshot with every zombie in full (ZombieTable.apply). */
export type Snapshot = Omit<SnapMsg, 'z'> & { z: ZombieSnap[] };

/** Client side of the [id] stubs: remembers each zombie's last full entry and fills the stubs in. */
export class ZombieTable {
  private readonly last = new Map<number, ZombieSnap>();
  /** Every zombie in `list` in full (a stub for one never seen in full is dropped); zombies not in it are forgotten. */
  apply(list: ZombieWire[]): ZombieSnap[] {
    const out: ZombieSnap[] = [];
    const seen = new Set<number>();
    for (const w of list) {
      const id = w[0];
      seen.add(id);
      if (w.length > 1) {
        this.last.set(id, w as ZombieSnap);
        out.push(w as ZombieSnap);
        continue;
      }
      const full = this.last.get(id);
      if (full) out.push(full);
    }
    for (const id of this.last.keys()) if (!seen.has(id)) this.last.delete(id);
    return out;
  }
  snapshot(m: SnapMsg): Snapshot {
    return { ...m, z: this.apply(m.z) };
  }
}

/** A shot's claim on one zombie: [id, body hits, head hits] or, on a boss weak spot, [id, hits, 0, part]. */
export type HitClaim = [number, number, number] | [number, number, number, number];

export type ClientMsg =
  // room '' = quick play; create = open a new room on chapter `ch` starting at checkpoint step `cp` (-1 = chapter start).
  // diff (create only): a DifficultyId or its index in DIFFICULTIES; missing/unknown = 'normal'. Ignored when joining.
  | {
      t: 'j';
      name: string;
      room: string;
      ch?: number;
      create?: boolean;
      cp?: number;
      priv?: boolean;
      diff?: string | number;
    }
  // a: constants.ts ANIM bits (torch on). mv: while held (pinned), the way the movement keys push, world space, each -1..1
  // (a Piggyback's victim fights its steering); absent otherwise.
  | {
      t: 'p';
      x: number;
      y: number;
      z: number;
      ry: number;
      rx: number;
      w: number;
      a: number;
      mv?: [number, number];
    }
  // n: grenade sequence number (launcher only), echoed by the matching 'g' impact claim.
  // h: hits, [zombie id, body hits, head hits, part?]: `part` (shared/bosses.ts BPART) marks an entry whose `body` hits
  // landed on that boss weak spot (head hits must be 0 there); one shot may send a zombie twice, once per part.
  | { t: 'f'; w: number; h: HitClaim[]; e: [number, number, number]; n?: number }
  | { t: 'v' }
  | { t: 'u'; id: number }
  // Holding E on pickup `id` (a `split` step's switch; docs/ch5-contract.md), or letting go (-1). Sent when it changes, and
  // again every 0.5 s while held: the server counts a hold as let go 1 s after it last heard of it.
  | { t: 'hu'; id: number }
  // Put down the carry item on your shoulder (a `carry` step's drum).
  | { t: 'dr' }
  // Use a medical item: `k` = index into MEDS (absent = the medkit).
  | { t: 'h'; k?: number }
  | { t: 'r'; id: number }
  // Dev-server only: jump to a quest step (teleports the team there).
  | { t: 'dbg'; step: number }
  // Dev-server only: spawn a zombie of type `zt` (ZT) at (x, z) metres, awake.
  | { t: 'dbgz'; zt: number; x: number; z: number }
  // Dev-server only: test switches for the whole room. `god`: survivors take no damage. `calm`: every
  // zombie the director makes is removed at once (ones spawned with 'dbgz' stay). Omitted = unchanged.
  | { t: 'dbgf'; god?: 0 | 1; calm?: 0 | 1 }
  // Dev (debug rooms only): force burst room `id` live as 'fuse' / 'behind', a 'dud', or back to the run's own pick ('auto'); `go`: burst it now;
  // `all`: the same for every room. The server answers with the live list as a 'msg' event (server/room.ts debugBurst).
  | { t: 'dbgb'; id?: number; mode?: string; go?: number; all?: string }
  // Man mounted gun `id` (ChapterDef.mounts index; -1 = let go of the one you are on).
  | { t: 'm'; id: number }
  // Launcher grenade impact claim for the oldest grenade this player fired ('f' with a blast weapon).
  // The server checks range and line of sight from where it was fired, then applies the blast.
  | { t: 'g'; x: number; y: number; z: number; n?: number }
  // Testing Room command (dev servers only, server/sandbox.ts; docs/testing-room.md): a console `line`
  // ('spawn charger corridor'), or `cmd` with positional `pos` and named `opt` arguments. `id` is echoed in the reply.
  | {
      t: 'sbx';
      id?: number;
      line?: string;
      cmd?: string;
      pos?: unknown[];
      opt?: Record<string, unknown>;
    };
