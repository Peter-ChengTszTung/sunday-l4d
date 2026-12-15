// Bind map cues once. Both presentations consume the same step, switch,
// orbit and holdout samples. The renderer owns the art and its lifetime.
import type * as pc from 'playcanvas';
import { CEIL_H } from '../../shared/constants';
import type { ChapterDef, Step, RideDef, Pos3, Prop, Door } from '../../shared/level';
import { trs } from './geo';
import { cueAnchor, anchor } from './cue-anchor';
import { FairClock } from './fair-clock';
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
    tramPower(x: number, z: number): void;
    tramBell(x: number, z: number): void;
    organ(x: number, z: number, beat: number): void;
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
  tram(
    id: number,
    p: Prop,
  ): {
    roof(): Pos3;
    power(lit: boolean, charge: number): void;
  };
  float(id: number, host: Door | Prop): Tick;
  carousel(id: number, p: Prop): (clock: FairClock, t: number, dt: number, active: boolean) => void;
  ferris(id: number, r: RideDef): Tick;
}

export function bindCues(def: ChapterDef, kit: Indicator, build: Builders) {
  const { root, textures, canvasTexture, meshEntity, boxMesh, unlit, sfx, fx } = kit;
  const pieces: Tick[] = [];
  def.steps.forEach((s, i) => {
    const match = cueAnchor(def, s);
    if (!match) return;
    switch (match.cue) {
      case 'lift':
        pieces.push(liftPiece(i, s, match.door, match.at.x, match.at.z));
        break;
      case 'tram':
      case 'monorail':
        pieces.push(tramPiece(i, match.prop));
        break;
      case 'float':
        pieces.push(build.float(i, match.host));
        break;
      case 'carousel':
        pieces.push(carouselPiece(i, match.prop));
        break;
      case 'ferris':
        pieces.push(build.ferris(i, match.ride));
        break;
      default:
        match satisfies never;
    }
  });
  return pieces;

  function tramPiece(i: number, p: Prop): Tick {
    const { x, z, base } = anchor(p);
    const { roof, power } = build.tram(i, p);
    let on = false,
      bellT = 0,
      sparkT = 0,
      charge = 0;
    return (_t, dt, step, hold) => {
      const live = step === i && hold,
        lit = step > i || live;
      if (lit !== on) {
        on = lit;
        bellT = sparkT = 0;
        charge = lit && !live ? 1 : 0;
        power(lit, charge);
        if (live) {
          sfx.at(base).tramPower(x, z);
          for (let k = 0; k < 2; k++) fx.burst(roof(), 0x9bf6ff, 10, 4, 0.07, true, 0.4, 6);
        }
      }
      if (!on) return;
      if (charge < 1) {
        charge = Math.min(1, charge + dt * 1.817);
        power(true, charge * (1 - (0.05 + 0.05 * Math.cos(28 * charge)) * (1 - charge)));
      }
      if (!live) return;
      bellT -= dt;
      sparkT -= dt;
      if (bellT <= 0) {
        bellT = 2.4;
        sfx.at(base).tramBell(x, z);
      }
      if (sparkT <= 0) {
        sparkT = 1.4 + Math.random() * 2.2;
        fx.burst(roof(), 0x9bf6ff, 6, 3.5, 0.06, true, 0.35, 6);
      }
    };
  }

  function carouselPiece(i: number, p: Prop): Tick {
    const { x, z, base } = anchor(p),
      clock = new FairClock(def.steps[i].hold ?? 60);
    const play = build.carousel(i, p);
    return (t, dt, step, hold, _qx, remaining) => {
      const active = step === i && hold;
      clock.advance(dt, active, step > i, remaining);
      play(clock, t, dt, active);
      if (clock.beat >= 0) sfx.at(base + 1.86).organ(x, z, clock.beat);
    };
  }

  /** Elevator floor indicator over the lift door nearest the call button. */
  function liftPiece(i: number, s: Step, d: Door, bx: number, bz: number): Tick {
    const { x: cx, z: cz, base } = anchor(d);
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
      elapsed = 0,
      holding = false;
    return (t, dt, step, hold, _qx, remaining) => {
      const active = step === i && hold;
      let want = '3';
      if (active) {
        const duration = s.hold ?? 60;
        // Whole seconds remaining also anchor the panel for late joins.
        elapsed =
          remaining !== undefined && remaining >= 0
            ? Math.max(0, duration - remaining)
            : elapsed + dt;
        want = ['3', '2', '1', 'G'][Math.min(3, Math.floor((elapsed * 4) / duration))];
      } else if (step > i) {
        if (holding) {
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

        want = Math.sin(t * 5) > -0.2 ? 'FAULT' : '';
      }
      if (!active) elapsed = 0;
      if (want !== shown) {
        if (active && holding && want !== '3') sfx.at(base).liftDing(cx, cz);
        show(want);
        shown = want;
      }
      holding = active;
    };
  }
}
export function orbit(
  i: number,
  r: RideDef,
  wheel: pc.Entity,
  cars: pc.Entity[],
  sfx: Machinery,
  drive: pc.Entity,
  training: boolean,
): Tick {
  const clock = new WheelClock(r);
  const rig = wheel.parent!;
  if (training) rig.enabled = false;
  return (_t, dt, step, hold, qx, _remaining, rider) => {
    if (training) rig.enabled = step === i;
    const angle = clock.sync(dt, step === i, step > i, hold, qx, rider) * 360;
    wheel.setLocalEulerAngles(angle, 0, 0);
    drive.setLocalEulerAngles(angle, 0, 0);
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
