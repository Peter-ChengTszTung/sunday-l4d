// Chapter 5 and Chapter 6 quest kinds (docs/ch5-contract.md, docs/ch6-contract.md): `escort`, `carry`, `split`,
// `quiet` and `ride` (shared/level.ts StepKind), their wire states, escorted vehicle and Ferris wheel geometry, and tuning.
//
// File ownership (phase 2): the contract section (VEHICLES .. ridePose) changes only by agreement. The tuning blocks
// belong to the quests agent (`quests-ch6` for `QUIET` and `RIDE`). Keep this file dependency-free apart from shared/level types.
import type { RideDef, Vehicle, VehicleKind } from './level';

// ------------------------------------------------------------------ contract

/** Size of each vehicle kind in metres: length, width, height. The renderer draws them to fit; the server and the client keep things out of the box. */
export const VEHICLES: Record<VehicleKind, { len: number; wid: number; h: number }> = {
  bus: { len: 9, wid: 2.6, h: 3 },
  truck: { len: 7, wid: 2.5, h: 3 },
};

/**
 * An escort leg's state: SnapMsg.qx[0] while an `escort` step runs, and the 'esc' event when it changes.
 *  - MOVING: rolling. WAITING: nobody on their feet within ESCORT.near m. BLOCKED: an awake zombie in its way.
 *  - CROWDED: a survivor in its way (it never runs anyone over). ARRIVED: at the leg's end (the step is done).
 */
export const ESCORT_ST = { MOVING: 0, WAITING: 1, BLOCKED: 2, CROWDED: 3, ARRIVED: 4 } as const;
/**
 * A carry item's state ('cy' event). HOME: at its authored spot (its pickup shows). HELD: on survivor `pid`'s shoulder.
 * DROPPED: lying at the event's (x, z, y). DONE: delivered (it is then a taken pickup, like a collected item; the event's x
 * is the count delivered so far).
 */
export const CARRY_ST = { HOME: 0, HELD: 1, DROPPED: 2, DONE: 3 } as const;
/**
 * A split switch's state ('sw' event). IDLE: not thrown. LIVE: thrown, waiting for the other (SPLIT.window s).
 * BACK: it sprang back (the other did not follow in time). DONE: both thrown.
 */
export const SPLIT_ST = { IDLE: 0, LIVE: 1, BACK: 2, DONE: 3 } as const;
/**
 * A `quiet` step's state (`SnapMsg.qx[1]`): CALM (director paused) or TRIPPED (noise hit 100%, horde awake).
 */
export const QUIET_ST = { CALM: 0, TRIPPED: 1 } as const;
/**
 * A `ride` step's state (`SnapMsg.qx[0]`): IDLE (waiting at boarding deck), RUNNING (rotating), DONE (finished).
 */
export const RIDE_ST = { IDLE: 0, RUNNING: 1, DONE: 2 } as const;

/** Shared circular orbit calculation for a `ride` gondola at progress `p` (0..1, bottom -> apex -> bottom). */
export function ridePose(
  r: RideDef,
  p: number,
  out: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 },
): typeof out {
  const theta = -Math.PI / 2 + Math.max(0, Math.min(1, p)) * Math.PI * 2;
  const u = Math.cos(theta) * r.r;
  out.x = r.cx - Math.sin(r.yaw) * u;
  out.y = r.hubY + Math.sin(theta) * r.r;
  out.z = r.cz - Math.cos(r.yaw) * u;
  return out;
}

/** Where one car of a vehicle is: its middle (metres) and the yaw it faces (0 = -z, PI/2 = -x, as Mount.yaw). */
export interface CarPose {
  x: number;
  z: number;
  yaw: number;
}

/** Metres from the lead car's middle back to car `car`'s middle (0 for the lead car). */
export function carOffset(v: Vehicle, car: number): number {
  let d = 0;
  for (let i = 1; i <= car && i < v.cars.length; i++)
    d += VEHICLES[v.cars[i - 1]].len / 2 + ESCORT.gap + VEHICLES[v.cars[i]].len / 2;
  return d;
}
/**
 * Pose of car `car` (0 = the lead car) of vehicle `v` when the lead car's middle is `s` metres along the track. Cars
 * behind trail along the same line; before the track's first point (a convoy's tail at the start) and past its last they
 * carry on straight. Writes into `out` and returns it.
 */
export function carPose(
  v: Vehicle,
  s: number,
  car: number,
  out: CarPose = { x: 0, z: 0, yaw: 0 },
): CarPose {
  const d = s - carOffset(v, car),
    n = v.track.length;
  let i = 0;
  while (i < n - 2 && d > v.at[i + 1]) i++;
  const a = v.track[i],
    b = v.track[i + 1],
    len = v.at[i + 1] - v.at[i],
    t = (d - v.at[i]) / len;
  out.x = a.x + (b.x - a.x) * t;
  out.z = a.z + (b.z - a.z) * t;
  out.yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z));
  return out;
}
/** Total length of vehicle `v`'s track (metres). */
export const trackLen = (v: Vehicle): number => v.at[v.at.length - 1];

const scratch: CarPose = { x: 0, z: 0, yaw: 0 };
/**
 * Keep a body of radius `r` at (px, pz) out of vehicle `v` (lead car `s` metres along its track): if it overlaps a
 * car's box it is moved to the nearest point outside, through the side when that is no further than `side` x the way
 * out the front or back (so a rolling bus shoulders things aside rather than pushing them down the road). Writes the
 * corrected spot into `out` and returns true if it moved. The client runs this on its own survivor every frame; the
 * server runs it on zombies (server/quests.ts). Height is the caller's check (same storey as Vehicle.y).
 */
export function pushOut(
  v: Vehicle,
  s: number,
  px: number,
  pz: number,
  r: number,
  out: { x: number; z: number },
  side = 1.5,
): boolean {
  let moved = false;
  out.x = px;
  out.z = pz;
  for (let c = 0; c < v.cars.length; c++) {
    const p = carPose(v, s, c, scratch),
      dim = VEHICLES[v.cars[c]];
    const fx = -Math.sin(p.yaw),
      fz = -Math.cos(p.yaw),
      rx = -fz,
      rz = fx; // forward, right
    const dx = out.x - p.x,
      dz = out.z - p.z,
      f = dx * fx + dz * fz,
      w = dx * rx + dz * rz;
    const hf = dim.len / 2 + r,
      hw = dim.wid / 2 + r;
    if (Math.abs(f) >= hf || Math.abs(w) >= hw) continue;
    const outF = hf - Math.abs(f),
      outW = hw - Math.abs(w);
    let nf = f,
      nw = w;
    if (outW <= outF * side) nw = (w >= 0 ? 1 : -1) * hw;
    else nf = (f >= 0 ? 1 : -1) * hf;
    out.x = p.x + fx * nf + rx * nw;
    out.z = p.z + fz * nf + rz * nw;
    moved = true;
  }
  return moved;
}
/**
 * How far ahead of the lead car's front bumper (metres, negative = behind it) and how far off its centre line a point
 * is: the server's "something is in the way" test (ESCORT.block, ESCORT.lane).
 */
export function aheadOf(
  v: Vehicle,
  s: number,
  px: number,
  pz: number,
  out: { ahead: number; off: number } = { ahead: 0, off: 0 },
): typeof out {
  const p = carPose(v, s, 0, scratch),
    fx = -Math.sin(p.yaw),
    fz = -Math.cos(p.yaw);
  const dx = px - p.x,
    dz = pz - p.z;
  out.ahead = dx * fx + dz * fz - VEHICLES[v.cars[0]].len / 2;
  out.off = Math.abs(dx * -fz + dz * fx);
  return out;
}

// ------------------------------------------------------------------ tuning (owner: the quests agent)

/**
 * Escort. The vehicle rolls at `speed` m/s (Vehicle.speed overrides it) while a standing survivor walks with it and
 * nothing is in its way.
 *  - With it: within `near` m of the side of any of its cars (not of the lead car's middle: a convoy is 26 m long).
 *    Once rolling it only stops for want of company when the nearest is `leash` m further off than that, so a survivor
 *    drifting at the edge does not make it stutter.
 *  - In its way, zombies: an awake one within `lane` m of the line its nose will take over the next `block` m (the
 *    track, round corners; never past the end of the leg). Survivors (standing or down): one whose body any car would
 *    touch within the next `clear` m.
 *  - `accel`: seconds from standstill to full speed, and it eases into the end of a leg at the same rate. `brake`:
 *    seconds from full speed to a stop for anything in its way (0.5 m at full speed; `clear` leaves room for it).
 *  - `resume`: the way must have been clear this long before it sets off again (no lurching while they stream past).
 *  - `patience`: blocked by zombies for this many seconds in all (the count runs down again while the road is clear)
 *    it stops waiting and noses forward at `crawl` m/s, shouldering them aside, until the road has been clear for a
 *    few seconds (`calm`). A team that can't keep the road clear still gets there, slowly; it never waits for ever.
 *  - `crowd`: a survivor on their feet standing in its way for this many seconds in all (the count runs down again
 *    while nobody does; crossing the lane takes under a second) no longer stops it: it noses on at `crawl` and their
 *    own client's pushOut moves them out of its box. It never moves into a survivor who is down, held or knocked flat.
 *  - `gap`: metres between a convoy's cars. `shoulder`: zombies inside a car's box go out through its side unless the
 *    way out the front or back is this many times shorter; `slide`: the share of its speed a zombie pressing against a
 *    car is moved along it, toward the end nearer its target, so they flow round it and do not pile up against it.
 */
export const ESCORT = {
  speed: 3,
  near: 7,
  leash: 3,
  block: 5,
  lane: 2.2,
  clear: 2.5,
  gap: 1.5,
  accel: 1.2,
  brake: 0.35,
  resume: 0.6,
  patience: 8,
  calm: 3,
  crawl: 0.5,
  crowd: 4,
  shoulder: 4,
  slide: 0.8,
};
/**
 * Carry. A carrier walks at PLAYER.speed x `move` (`soloMove` when alone) and may fire only a sidearm.
 *  - Going down, being grabbed or knocked flat always drops it. So does one hard hit: `dropDmg` or more, measured
 *    before the difficulty's damage multiplier (so the same zombies knock it off on Easy and on Nightmare) and after a
 *    Pillow Vest. 9 sits between a common's scratch (Walker 6, Hardhat 6, Tinpot 7) and everything a special or a boss
 *    does (Leaper and Charger 10, a Puffer's burst 14, a Brute's swing 26). A survivor on their own keeps hold through
 *    hits (`soloKeep`).
 *  - A survivor it was knocked off (not one who put it down) can't pick anything up for `fumble` s: the drop has to
 *    cost something, and it is the escort's moment.
 *  - It lies where its carrier stood, or the nearest clear floor within `settle` m if that spot is inside a prop, a
 *    wall or a vehicle (`size`: its radius). It is picked up within `pick` m, as a pickup is.
 *  - Lying for `lost` s with no survivor within `watch` m it goes back where it came from (nothing can be stranded).
 */
export const CARRY = {
  move: 0.6,
  soloMove: 0.75,
  dropDmg: 9,
  soloKeep: true,
  pick: 3.7,
  fumble: 1.2,
  size: 0.3,
  settle: 2.8,
  lost: 90,
  watch: 20,
};
/**
 * Split. Each switch is thrown by holding E on it for `hold` s (progress drains at `drain` x when let go). Once thrown it
 * stays LIVE for `window` s (`soloWindow` for a survivor with nobody else alive); if the other is not thrown by then it
 * springs back, except that it waits for a hand already on the other switch to finish (never longer than `hold` s).
 * With a teammate alive, whoever threw the live one can't work the other: `nag` s between reminders of that.
 */
export const SPLIT = { hold: 1.5, drain: 2, window: 6, soloWindow: 30, nag: 8 };

/**
 * Quiet (Chapter 6 Nap Pavilion, server/quests.ts; owner: quests-ch6).
 * Shared team noise meter 0..100%. Continuous upright movement (> `moveSpeed` m/s) and torch ON scale by
 * 1 / sqrt(standingCount). Decays at `decayRate`/s after `decayDelay` s without discrete spikes.
 * Reaching 100% trips the pavilion (`QUIET_ST.TRIPPED`), wakes sleepers within `wakeRadius` m and spawns
 * escalation waves every `waveEvery` s until the team reaches `Step.area`.
 */
export const QUIET = {
  moveSpeed: 1.5,
  moveRate: 3.5,
  torchRate: 2.0,
  decayRate: 8.0,
  decayDelay: 1.5,
  wakeRadius: 40,
  waveEvery: 22,
  wakeSpike: 5,
  wakeCd: 0.5,
  spikes: {
    pistol: 10,
    smg: 6,
    bubble: 8,
    rifle: 14,
    stargazer: 14,
    magnum: 14,
    deagle: 14,
    shotgun: 18,
    autoshotgun: 18,
    launcher: 25,
    launcherBlast: 35,
    firebomb: 20,
    rattle: 18,
    rattleBlast: 35,
    duck: 18,
    duckBlast: 35,
    floatie: 28,
    puffer: 30,
    alarmRing: 25,
    alarmOut: 50,
    trap: 60,
  } as Record<string, number>,
};

/**
 * Ride (Chapter 6 Dream Wheel, server/quests.ts; owner: quests-ch6).
 * `duration`: revolution seconds; `boardMaxProgress`: progress window near bottom to board;
 * `cueRange`: apex progress window where Tanker 13 radio cue fires.
 */
export const RIDE = {
  duration: 50,
  boardMaxProgress: 0.08,
  cueRange: [0.4, 0.6] as readonly [number, number],
  boardRadius: 8,
  defaultR: 8.5,
  defaultHubOffset: 10.5,
};
