// Ground-plane geometry shared by server and client. Plain numbers in, numbers out: no allocation
// (results that need two values go into a caller-owned `out`), so it's safe in per-zombie tick code.
//
// Conventions (match the rest of the game):
// - The ground is the x/z plane; y is height. Distances here ignore y unless the name says 3.
// - Yaw `ry` (radians): forward is (-sin ry, -cos ry). So yaw 0 faces -z, and something at
//   offset (dx, dz) from you is faced with yawTo(dx, dz) = atan2(-dx, -dz).
// - "Local" offsets (localToWorld): +right, +forward, in metres, relative to a yaw.

export const TAU = Math.PI * 2;

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** 0 at `a`, 1 at `b`, clamped (a smoothstep without the smoothing). */
export const invLerp = (a: number, b: number, v: number): number =>
  a === b ? 0 : clamp((v - a) / (b - a), 0, 1);

// ---------------------------------------------------------------- distance

export const dist = (ax: number, az: number, bx: number, bz: number): number =>
  Math.hypot(bx - ax, bz - az);
/** Squared ground distance: compare against r * r to skip the sqrt. */
export const dist2 = (ax: number, az: number, bx: number, bz: number): number => {
  const dx = bx - ax,
    dz = bz - az;
  return dx * dx + dz * dz;
};
export const dist3 = (
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): number => Math.hypot(bx - ax, by - ay, bz - az);
/** Within `r` m on the ground (no sqrt). */
export const within = (ax: number, az: number, bx: number, bz: number, r: number): boolean =>
  dist2(ax, az, bx, bz) <= r * r;

// ---------------------------------------------------------------- yaw and facing

/** Forward x / z of yaw `ry`. */
export const fwdX = (ry: number): number => -Math.sin(ry);
export const fwdZ = (ry: number): number => -Math.cos(ry);
/** Yaw that faces offset (dx, dz). */
export const yawTo = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
/** Yaw at (ax, az) that faces (bx, bz). */
export const yawFromTo = (ax: number, az: number, bx: number, bz: number): number =>
  Math.atan2(ax - bx, az - bz);
/** Signed shortest turn from yaw a to yaw b, in (-PI, PI]. */
export const angleDiff = (a: number, b: number): number => {
  let d = (b - a) % TAU;
  if (d <= -Math.PI) d += TAU;
  else if (d > Math.PI) d -= TAU;
  return d;
};
/** Turn yaw `from` toward `to` by at most `maxStep` radians. */
export const turnToward = (from: number, to: number, maxStep: number): number =>
  from + clamp(angleDiff(from, to), -maxStep, maxStep);
/**
 * Cosine between yaw `ry`'s forward and offset (dx, dz): 1 dead ahead, 0 beside, -1 behind.
 * Returns 1 for a zero offset (on top of you counts as in front).
 */
export const facingDot = (ry: number, dx: number, dz: number): number => {
  const d = Math.hypot(dx, dz);
  return d < 1e-6 ? 1 : (dx * -Math.sin(ry) + dz * -Math.cos(ry)) / d;
};
/** Offset (dx, dz) is in front of yaw `ry` within a half-angle whose cosine is `cosHalf` (0.5 = ±60°). */
export const inFront = (ry: number, dx: number, dz: number, cosHalf: number): boolean =>
  facingDot(ry, dx, dz) >= cosHalf;
/**
 * A cone from (ox, oz) facing `ry`: reach `range` m, half-angle cosine `cosHalf`. True if (px, pz)
 * is inside, padded by the target's radius `r` on reach (e.g. an inhale or a breath attack).
 */
export const inCone = (
  ox: number,
  oz: number,
  ry: number,
  range: number,
  cosHalf: number,
  px: number,
  pz: number,
  r = 0,
): boolean => {
  const dx = px - ox,
    dz = pz - oz,
    rr = range + r;
  return dx * dx + dz * dz <= rr * rr && facingDot(ry, dx, dz) >= cosHalf;
};
/** `who` at (wx, wz) facing `ry` is hit from behind by something at (sx, sz): outside its front `cosHalf` cone. */
export const fromBehind = (
  wx: number,
  wz: number,
  ry: number,
  sx: number,
  sz: number,
  cosHalf = 0,
): boolean => facingDot(ry, sx - wx, sz - wz) < cosHalf;

// ---------------------------------------------------------------- local offsets

/** World x of a point `right` / `fwd` m from (x, z) in the frame of yaw `ry` (attach hit spheres, props). */
export const localX = (x: number, ry: number, right: number, fwd: number): number =>
  x + Math.cos(ry) * right - Math.sin(ry) * fwd;
export const localZ = (z: number, ry: number, right: number, fwd: number): number =>
  z - Math.sin(ry) * right - Math.cos(ry) * fwd;

// ---------------------------------------------------------------- segments and lines

/**
 * Parameter t in [0, 1] of the point on segment a→b closest to p (0 at a, 1 at b).
 * The closest point is (lerp(ax, bx, t), lerp(az, bz, t)).
 */
export const segT = (
  ax: number,
  az: number,
  bx: number,
  bz: number,
  px: number,
  pz: number,
): number => {
  const vx = bx - ax,
    vz = bz - az,
    l2 = vx * vx + vz * vz;
  return l2 < 1e-12 ? 0 : clamp(((px - ax) * vx + (pz - az) * vz) / l2, 0, 1);
};
/** Ground distance from p to segment a→b (e.g. who stands in a charge's path). */
export const distToSeg = (
  ax: number,
  az: number,
  bx: number,
  bz: number,
  px: number,
  pz: number,
): number => {
  const t = segT(ax, az, bx, bz, px, pz);
  return Math.hypot(px - (ax + (bx - ax) * t), pz - (az + (bz - az) * t));
};
/** Signed side of p relative to the line a→b: > 0 on the left (looking from a to b), < 0 right. */
export const sideOf = (
  ax: number,
  az: number,
  bx: number,
  bz: number,
  px: number,
  pz: number,
): number => (bx - ax) * (pz - az) - (bz - az) * (px - ax);

// ---------------------------------------------------------------- rings (expanding shockwaves)

/**
 * An expanding ring from (cx, cz) whose radius grew from `r0` to `r1` this tick, with thickness
 * `w`: true if a target of radius `r` at (px, pz) was swept this tick. Checking the swept band,
 * not just the current radius, means a fast ring can't skip over someone between ticks.
 */
export const ringSwept = (
  cx: number,
  cz: number,
  r0: number,
  r1: number,
  w: number,
  px: number,
  pz: number,
  r = 0,
): boolean => {
  const d = Math.hypot(px - cx, pz - cz);
  return d + r >= Math.min(r0, r1) - w * 0.5 && d - r <= Math.max(r0, r1) + w * 0.5;
};

// ---------------------------------------------------------------- lobbed projectiles

/** Flight time (s) of a lob that covers ground distance `d` at horizontal speed `speed`. */
export const lobTime = (d: number, speed: number): number => (speed > 0 ? d / speed : 0);
/**
 * Height above the straight line from launch to landing at time t of a lob lasting `T` s whose
 * peak is `apex` m above that line (a parabola; 0 at t = 0 and t = T).
 */
export const lobArc = (t: number, T: number, apex: number): number =>
  T > 0 ? 4 * apex * (t / T) * (1 - t / T) : 0;
/**
 * Lead a moving target: where to aim so a projectile at `speed` m/s from (ox, oz) meets a target
 * at (px, pz) moving (vx, vz). Writes the aim point to out.x / out.z and returns the flight time,
 * or -1 (out = the target's current spot) when it can't catch up. Clamp the lead before using
 * it on players, who change direction: full leading feels unfair.
 */
export const lead = (
  ox: number,
  oz: number,
  px: number,
  pz: number,
  vx: number,
  vz: number,
  speed: number,
  out: { x: number; z: number },
): number => {
  const dx = px - ox,
    dz = pz - oz;
  const a = vx * vx + vz * vz - speed * speed,
    b = 2 * (dx * vx + dz * vz),
    c = dx * dx + dz * dz;
  let t = -1;
  if (Math.abs(a) < 1e-9) t = b < 0 ? -c / b : -1;
  else {
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const s = Math.sqrt(disc),
        t1 = (-b - s) / (2 * a),
        t2 = (-b + s) / (2 * a);
      t = t1 > 0 && t2 > 0 ? Math.min(t1, t2) : t1 > 0 ? t1 : t2 > 0 ? t2 : -1;
    }
  }
  if (t < 0) {
    out.x = px;
    out.z = pz;
    return -1;
  }
  out.x = px + vx * t;
  out.z = pz + vz * t;
  return t;
};
