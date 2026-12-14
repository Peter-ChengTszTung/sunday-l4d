// Bind map cues once. Both presentations consume the same step, switch,
// orbit and holdout samples. The renderer owns the art and its lifetime.
import type * as pc from 'playcanvas';
import { TILE as T, CEIL_H, STOREY } from '../../shared/constants';
import type { ChapterDef, Step, RideDef, Pos3 } from '../../shared/level';
import { trs } from './geo';
import { WheelClock } from './wheel-clock';

export interface SetPieces {
  update(
    t: number,
    dt: number,
    step: number,
    hold: boolean,
    qx?: number[] | null,
    remaining?: number,
    rider?: Pos3,
  ): void;
  dispose(): void;
}
type Tick = SetPieces['update'];
interface Machinery {
  at(y: number): {
    ferris(moving: boolean, x: number, z: number): void;
    liftFault(x: number, z: number): void;
    liftDing(x: number, z: number): void;
  };
}
interface Indicator {
  root: pc.Entity;
  textures: pc.Texture[];
  canvasTexture: (src: () => HTMLCanvasElement, mipmaps: boolean) => pc.Texture;
  meshEntity: (mesh: pc.Mesh, material: pc.Material) => pc.Entity;
  boxMesh: (matrix: pc.Mat4) => pc.Mesh;
  unlit: (color: number, tex?: pc.Texture) => pc.Material;
  sfx: Machinery;
  fx: {
    burst(
      p: Pos3,
      color: number,
      n: number,
      speed: number,
      size: number,
      star: boolean,
      life: number,
      grav: number,
    ): void;
  };
}
interface Builders {
  tram: (id: number, x: number, z: number, look?: 'monorail') => Tick;
  float: (id: number, x: number, z: number) => Tick;
  carousel: (id: number, x: number, z: number) => Tick;
  ferris: (id: number, r: RideDef) => Tick;
}

export function bindCues(def: ChapterDef, kit: Indicator, build: Builders) {
  const { root, textures, canvasTexture, meshEntity, boxMesh, unlit, sfx, fx } = kit;
  const pieces: Tick[] = [];
  def.steps.forEach((s, i) => {
    if (!s.cue) return;
    const obj = s.target === undefined ? undefined : def.pickups[s.target];
    const x = obj?.x ?? s.at.x,
      z = obj?.z ?? s.at.z;
    switch (s.cue) {
      case 'lift':
        if (obj) pieces.push(liftPiece(i, s, x, z));
        break;
      case 'tram':
        if (obj) pieces.push(build.tram(i, x, z));
        break;
      case 'monorail':
        pieces.push(build.tram(i, x, z, 'monorail'));
        break;
      case 'float':
        pieces.push(build.float(i, x, z));
        break;
      case 'carousel':
        pieces.push(build.carousel(i, x, z));
        break;
      case 'ferris':
        pieces.push(build.ferris(i, s.ride ?? { cx: x, hubY: 14.5, cz: z, r: 8.5, yaw: 0 }));
        break;
      default:
        s.cue satisfies never;
    }
  });
  return pieces;

  /** Elevator floor indicator over the lift door nearest the call button. */
  function liftPiece(i: number, s: Step, bx: number, bz: number) {
    const lifts = def.doors.filter((d) => d.kind === 'lift');
    const centre = (d: (typeof lifts)[number]) =>
      [((d.x0 + d.x1 + 1) / 2) * T, ((d.z0 + d.z1 + 1) / 2) * T] as const;
    const d = lifts.sort(
      (a, b) =>
        Math.hypot(centre(a)[0] - bx, centre(a)[1] - bz) -
        Math.hypot(centre(b)[0] - bx, centre(b)[1] - bz),
    )[0];
    if (!d) return () => {};
    const [cx, cz] = centre(d),
      base = (d.lv ?? 0) * STOREY;
    const alongX = d.x1 - d.x0 >= d.z1 - d.z0;
    const side = alongX ? Math.sign(bz - cz) || 1 : Math.sign(bx - cx) || 1;
    const px = alongX ? cx : cx + side * 0.24,
      pz = alongX ? cz + side * 0.24 : cz;
    const faces: Record<string, pc.Texture> = {};
    for (const [k, c] of [
      ['3', '#ffb347'],
      ['2', '#ffb347'],
      ['1', '#ffb347'],
      ['G', '#ffd43b'],
      ['FAULT', '#ff4d5e'],
      ['', '#000'],
    ] as const) {
      const tex = canvasTexture(() => paintPanel(k, c), false);
      textures.push(tex);
      faces[k] = tex;
    }
    const panel = meshEntity(
      boxMesh(trs(0, 0, 0, 0, alongX ? 0 : Math.PI / 2, 0, 2.2, 0.82, 0.04)),
      unlit(0xffffff, faces['3']),
    );
    panel.setPosition(px, base + CEIL_H - 0.9, pz);
    root.addChild(panel);
    const show = (k: string) => panel.render!.meshInstances[0].setParameter('uTex', faces[k]);
    let shown = '3',
      holdT = -1,
      faulted = false,
      seen = -1;
    return (t: number, dt: number, step: number, hold: boolean) => {
      let want = '3';
      if (step === i && hold) {
        if (holdT < 0) holdT = 0;
        holdT += dt;
        const per = (s.hold ?? 60) / 4;
        want = ['3', '2', '1', 'G'][Math.min(3, Math.floor(holdT / per))];
      } else if (step > i) {
        if (!faulted && seen === i) {
          sfx.at(base).liftFault(cx, cz);
          for (let k = 0; k < 3; k++)
            fx.burst(
              { x: px, y: base + CEIL_H - 0.6 - k * 0.5, z: pz },
              0xfff1a8,
              12,
              5,
              0.13,
              true,
              0.6,
              9,
            );
        }
        faulted = true;
        want = Math.sin(t * 5) > -0.2 ? 'FAULT' : '';
      }
      if (step === i) seen = i;
      if (want !== shown) {
        if (step === i && hold && want !== '3') sfx.at(base).liftDing(cx, cz);
        show(want);
        shown = want;
      }
    };
  }
}
export function orbit(
  i: number,
  r: RideDef,
  wheel: pc.Entity,
  cars: pc.Entity[],
  sfx: Machinery,
  drive?: pc.Entity,
): Tick {
  const clock = new WheelClock(r);
  return (_t, dt, step, hold, qx, _remaining, rider) => {
    const angle = clock.sync(dt, step === i, step > i, hold, qx, rider) * 360;
    wheel.setLocalEulerAngles(angle, 0, 0);
    drive?.setLocalEulerAngles(angle, 0, 0);
    for (const e of cars) e.setLocalEulerAngles(-angle, 0, 0);
    sfx.at(r.hubY - r.r).ferris(clock.moving, r.cx, r.cz);
  };
}

/** Indicator faces: one small texture each (amber digits, a red FAULT). */
function paintPanel(text: string, color: string): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 48;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#14121e';
  g.fillRect(0, 0, 128, 48);
  g.strokeStyle = '#5a5f74';
  g.lineWidth = 4;
  g.strokeRect(2, 2, 124, 44);
  // The panel's front face maps the texture upside down: paint the text flipped so it reads upright.
  g.translate(0, 48);
  g.scale(1, -1);
  g.fillStyle = color;
  g.font = `bold ${text.length > 2 ? 26 : 34}px monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 64, 26);
  return cv;
}
