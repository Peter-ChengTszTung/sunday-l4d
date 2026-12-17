// Gun recoil as an aim offset: where the eye points is the player's look plus this (main.ts viewYaw /
// viewPitch), so shots, the crosshair and the camera all climb together and the player has to steer against it.
// Pure state and arithmetic: no rendering, no input, no clock of its own (scripts/check-recoil.ts).
import { RECOIL, WEAPONS } from '../../shared/constants';

export interface Recoil {
  /** The offset on top of the look, radians: `pitch` up, `yaw` the way `me.yaw` turns. */
  pitch: number;
  yaw: number;
  /** Shots into the current burst (the place in the weave) and seconds since the last one. */
  shots: number;
  rest: number;
  /** Seconds after a shot before the offset counts as settling rather than climbing (see recoilUpdate). */
  hold: number;
  /** How far the player has steered against each axis of the offset since it built up, radians. */
  heldPitch: number;
  heldYaw: number;
}

export const newRecoil = (): Recoil => ({
  pitch: 0,
  yaw: 0,
  shots: 0,
  rest: 99,
  hold: 0,
  heldPitch: 0,
  heldYaw: 0,
});

/**
 * Weapon `wi` fired: throw the aim up by its WeaponDef.recoil x `scale` and sideways along its weave. The weave is a
 * fixed function of the gun and the shot's place in the burst, so every burst climbs and wanders the same way.
 * Call it after the shot is cast: the round that kicks has already left along the old aim.
 */
export function recoilKick(r: Recoil, wi: number, scale = 1): void {
  const w = WEAPONS[wi],
    k = w.recoil * scale;
  if (!k) return;
  if (r.rest > RECOIL.reset) r.shots = 0;
  const i = r.shots++;
  const swing = Math.min(1, (i + 1) / RECOIL.settle) * Math.sin(i * RECOIL.weave + wi * 2.4);
  const yaw = r.yaw + k * RECOIL.side * swing;
  // Steering against the old side of a weave says nothing about the new one.
  if (yaw * r.yaw < 0) r.heldYaw = 0;
  r.pitch += k;
  r.yaw = yaw;
  r.rest = 0;
  // An automatic is still firing until its next round is overdue. A gun fired shot by shot is settling at once.
  r.hold = w.auto ? Math.min(RECOIL.reset, w.rate * 1.25) : 0;
}

/** The player turned their look by (`dPitch`, `dYaw`): whatever of that pulls against the offset is remembered. */
export function recoilSteer(r: Recoil, dPitch: number, dYaw: number): void {
  if (r.pitch * dPitch < 0) r.heldPitch += Math.abs(dPitch);
  if (r.yaw * dYaw < 0) r.heldYaw += Math.abs(dYaw);
}

/**
 * Ease the offset back over `dt` seconds. While an automatic is still firing the offset just sinks between shots,
 * which is what levels a held trigger off at a steady climb. Once it has stopped (`hold` after the last shot), the
 * part the player steered against is handed to `look` instead of being taken back: a spray they pulled down onto a
 * target stays on it, a kick they pulled back from stays pulled back, and one they let ride returns to where they
 * were aiming.
 */
export function recoilUpdate(r: Recoil, dt: number, look: { pitch: number; yaw: number }): void {
  r.rest += dt;
  if (!r.pitch && !r.yaw) return;
  const k = 1 - Math.exp(-RECOIL.recover * dt),
    settling = r.rest > r.hold;
  const dp = r.pitch * k,
    dy = r.yaw * k;
  if (settling) {
    const kp = Math.min(1, r.heldPitch / Math.abs(r.pitch || 1)),
      ky = Math.min(1, r.heldYaw / Math.abs(r.yaw || 1));
    look.pitch += dp * kp;
    look.yaw += dy * ky;
    r.heldPitch -= Math.abs(dp) * kp;
    r.heldYaw -= Math.abs(dy) * ky;
  }
  r.pitch -= dp;
  r.yaw -= dy;
  if (Math.abs(r.pitch) < 1e-5 && Math.abs(r.yaw) < 1e-5) {
    r.pitch = r.yaw = 0;
    r.heldPitch = r.heldYaw = 0;
  }
}
