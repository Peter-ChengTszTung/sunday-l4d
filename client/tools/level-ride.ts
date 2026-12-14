// Freeze the actual moving set piece and the first-person camera at the
// same sample. No server or alternate geometry in the level viewer.
import { PLAYER } from '../../shared/constants';
import type { Level } from '../../shared/level';
import { RIDE_ST, ridePose } from '../../shared/quests';
import type { FlyCam } from './level-cam';

export function previewRide(level: Level, step: number, fly: FlyCam, phase: number, pitch: number) {
  const r = level.def.steps[step]?.ride;
  if (!r || !(phase >= 0 && phase <= 1) || !Number.isFinite(pitch))
    throw Error('Invalid ride preview');
  const seat = ridePose(r, phase);
  fly.goto({ ...seat, y: seat.y + PLAYER.eye, yaw: r.yaw, pitch: (pitch * Math.PI) / 180 });
  return { seat, qx: [RIDE_ST.RUNNING, phase] };
}
