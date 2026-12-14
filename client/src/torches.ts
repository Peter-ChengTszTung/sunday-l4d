// Shared origins, orientation, selection and WebGL uniform layout. Each renderer
// shades its own materials with the very same beams.
import type { ScopeSpace } from 'playcanvas';
import { ANIM, PLAYER, PSTATE, PSTATUS } from '../../shared/constants';
import type { V3 } from './shots';

export const MATE_TORCHES = 3;
interface Source extends V3 {
  received: boolean;
  st: number;
  anim: number;
  status: number;
  ry: number;
  aim: number;
}
/** A teammate's beam: where it starts and which way it points (unit length). */
export interface MateTorch {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
}
/** Teammates farther than this from the camera (m) do not light the world with their flashlight (the beam fades out by 30 m). */
const TORCH_SEE = 45;
/** Reused every frame: teammates' beams, and how far each starts from the camera, nearest first. */
const torchPool: (MateTorch & { d: number })[] = Array.from({ length: MATE_TORCHES }, () => ({
  x: 0,
  y: 0,
  z: 0,
  dx: 0,
  dy: 0,
  dz: 0,
  d: 0,
}));
const torches: (MateTorch & { d: number })[] = [];

/**
 * Teammates' flashlights light the world as yours does: the nearest MATE_TORCHES to the camera that are on.
 * Like your own (main.ts updateCamera) a beam is out while they are down, and with them inside a boss.
 */
export function nearestTorches(mates: Iterable<Source>, cam: V3): readonly MateTorch[] {
  torches.length = 0;
  for (const m of mates) {
    if (
      !m.received ||
      m.st !== PSTATE.ALIVE ||
      !(m.anim & ANIM.TORCH) ||
      m.status & PSTATUS.SWALLOWED
    )
      continue;
    // From just under their eye, the way they look (main.ts: your beam starts 0.1 m under the camera).
    const y = m.y + (m.anim & ANIM.CROUCH ? PLAYER.crouchEye : PLAYER.eye) - 0.1,
      d = Math.hypot(m.x - cam.x, y - cam.y, m.z - cam.z);
    if (d > TORCH_SEE) continue;
    let i = torches.length;
    if (i === MATE_TORCHES) {
      if (d >= torches[i - 1].d) continue;
      i--;
    } else torches.push(torchPool[i]);
    // Insertion into the short list, nearest first.
    const t = torches[i];
    for (; i > 0 && torches[i - 1].d > d; i--) torches[i] = torches[i - 1];
    torches[i] = t;
    const c = Math.cos(m.aim);
    t.x = m.x;
    t.y = y;
    t.z = m.z;
    t.d = d;
    t.dx = -Math.sin(m.ry) * c;
    t.dy = Math.sin(m.aim);
    t.dz = -Math.cos(m.ry) * c;
  }
  return torches;
}

export function bindTorches(scope: ScopeSpace) {
  const sMateTorch = scope.resolve('uMateTorch[0]'),
    sMateDir = scope.resolve('uMateDir[0]'),
    sMateCount = scope.resolve('uMateCount');
  const mateTorch = new Float32Array(MATE_TORCHES * 4),
    mateDir = new Float32Array(MATE_TORCHES * 3);
  sMateTorch.setValue(mateTorch);
  sMateDir.setValue(mateDir);
  sMateCount.setValue(0);
  /** Teammates' flashlights to light the world with (all of them on): the first MATE_TORCHES of `list`; the rest of the slots go dark. */
  return function setMateTorches(list: readonly MateTorch[]): void {
    sMateCount.setValue(Math.min(list.length, MATE_TORCHES));
    for (let i = 0; i < MATE_TORCHES; i++) {
      const t = list[i];
      mateTorch[i * 4 + 3] = t ? 1 : 0;
      if (!t) continue;
      mateTorch[i * 4] = t.x;
      mateTorch[i * 4 + 1] = t.y;
      mateTorch[i * 4 + 2] = t.z;
      mateDir[i * 3] = t.dx;
      mateDir[i * 3 + 1] = t.dy;
      mateDir[i * 3 + 2] = t.dz;
    }
    sMateTorch.setValue(mateTorch);
    sMateDir.setValue(mateDir);
  };
}
