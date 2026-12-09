// Scripted moments on quest steps that carry a `cue` (shared/level.ts StepCue). Purely cosmetic and
// client-side: they read the step index, whether a holdout is running, and optional `qx` progress.
//   lift: floor indicator over the nearest lift door counts down and faults when complete.
//   tram / monorail: nearest carriage powers up headlamps, cabin lights and roof sparks.
//   float: parade float festoon lights blink and celebrate as it clears.
//   carousel: canopy marquee & ring spin during its cue.
//   ferris: full Dream Wheel (rims, spokes, 12 level pastel gondolas) rotates synced to `ridePose` / `qx[1]`.
import * as pc from 'playcanvas';
import { TILE, CEIL_H, STOREY } from '../../shared/constants';
import { type Level, type Step } from '../../shared/level';
import { RIDE_ST } from '../../shared/quests';
import { box, cylinder, make, merge, trs, toMesh } from './geo';
import {
  app,
  device,
  DRAW,
  drawAs,
  makeUnlit,
  meshEntity,
  canvasTexture,
  freeTexture,
  setTint,
  toonMat,
} from './gfx';
import type { Sfx } from './audio';
import type { FX } from './fx';

export interface SetPieces {
  /** `step`: the quest step on now; `hold`: a holdout is running; `qx`: optional SnapMsg.qx state ([st, p] for ride). */
  update(t: number, dt: number, step: number, hold: boolean, qx?: number[] | null): void;
  dispose(): void;
}

const T = TILE;
const RAD = 180 / Math.PI;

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

export function buildSetPieces(L: Level, sfx: Sfx, fx: FX): SetPieces {
  const def = L.def;
  const root = new pc.Entity('setpieces');
  app.root.addChild(root);
  const meshes: pc.Mesh[] = [],
    materials: pc.Material[] = [],
    textures: pc.Texture[] = [];
  const boxMesh = (m: pc.Mat4) => {
    const me = toMesh(device, make(box(), undefined, m));
    meshes.push(me);
    return me;
  };
  const unlit = (color: number, tex?: pc.Texture) => {
    const m = drawAs(DRAW.PIECE, makeUnlit({ color, fog: true, tex }));
    materials.push(m);
    return m;
  };
  const pieces: ((
    t: number,
    dt: number,
    step: number,
    hold: boolean,
    qx?: number[] | null,
  ) => void)[] = [];

  def.steps.forEach((s, i) => {
    if (!s.cue) return;
    const obj = s.target !== undefined ? def.pickups[s.target] : undefined;
    const ox = obj?.x ?? s.at.x;
    const oz = obj?.z ?? s.at.z;
    if (s.cue === 'lift' && obj) pieces.push(liftPiece(i, s, obj.x, obj.z));
    else if (s.cue === 'tram' && obj) pieces.push(tramPiece(i, s, obj.x, obj.z));
    else if (s.cue === 'monorail') pieces.push(tramPiece(i, s, ox, oz, 'monorail'));
    else if (s.cue === 'float') pieces.push(floatPiece(i, ox, oz));
    else if (s.cue === 'carousel') pieces.push(carouselPiece(i, ox, oz));
    else if (s.cue === 'ferris') pieces.push(ferrisPiece(i, s, ox, oz));
  });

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

  /** Headlamps, cabin lights, pantograph sparks and the bell on the tram or monorail nearest the lever. */
  function tramPiece(i: number, _s: Step, lx: number, lz: number, look?: 'monorail') {
    const all = def.props.filter((p) => p.type === 'bus');
    const pool = look ? all.filter((p) => p.look === look) : all;
    const trams = pool.length ? pool : all;
    const mid = (p: (typeof trams)[number]) => [(p.x + p.w / 2) * T, (p.z + p.d / 2) * T] as const;
    const p = trams.sort(
      (a, b) =>
        Math.hypot(mid(a)[0] - lx, mid(a)[1] - lz) - Math.hypot(mid(b)[0] - lx, mid(b)[1] - lz),
    )[0];
    if (!p) return () => {};
    const [cx, cz] = mid(p),
      base = (p.lv ?? 0) * STOREY;
    const ry = p.rot ?? (p.w > p.d ? Math.PI / 2 : 0);
    const len = Math.max(p.w, p.d) * T,
      wid = Math.min(p.w, p.d) * T,
      w = Math.min(wid - 0.2, 2.5),
      l = len - 0.3;
    const frame = new pc.Entity(look ?? 'tram');
    frame.setPosition(cx, base, cz);
    frame.setEulerAngles(0, ry * RAD, 0);
    root.addChild(frame);
    const lampMat = unlit(0x3a3a46),
      cabinMat = unlit(look === 'monorail' ? 0xcff8ff : 0xfff1b0);
    const lamps: pc.Entity[] = [];
    for (const sx of [-1, 1]) {
      const e = meshEntity(
        boxMesh(trs(sx * w * 0.28, 0.95, -l / 2 - 0.05, 0, 0, 0, 0.36, 0.24, 0.06)),
        lampMat,
      );
      frame.addChild(e);
      lamps.push(e);
    }
    const cabin = meshEntity(
      boxMesh(trs(0, look === 'monorail' ? 1.85 : 2.0, 0, 0, 0, 0, w + 0.09, 0.64, l * 0.8)),
      cabinMat,
    );
    cabin.enabled = false;
    frame.addChild(cabin);
    const roof = (): { x: number; y: number; z: number } => ({
      x: cx + (Math.random() - 0.5) * 2,
      y: base + 2.85,
      z: cz + (Math.random() - 0.5) * 2,
    });
    let on = false,
      bellT = 0,
      sparkT = 0;
    const powerUp = (live: boolean) => {
      on = true;
      cabin.enabled = true;
      for (const e of lamps) setTint(e, look === 'monorail' ? 0xe0fcff : 0xfff6d0);
      if (live) {
        sfx.tramPower(cx, cz);
        for (let k = 0; k < 2; k++) fx.burst(roof(), 0x9bf6ff, 10, 4, 0.07, true, 0.4, 6);
      }
    };
    return (_t: number, dt: number, step: number, hold: boolean) => {
      if (!on && (step > i || (step === i && hold))) powerUp(step === i);
      if (!(step === i && hold)) return;
      bellT -= dt;
      sparkT -= dt;
      if (bellT <= 0) {
        bellT = 2.4;
        sfx.tramBell(cx, cz);
      }
      if (sparkT <= 0) {
        sparkT = 1.4 + Math.random() * 2.2;
        fx.burst(roof(), 0x9bf6ff, 6, 3.5, 0.06, true, 0.35, 6);
      }
    };
  }

  /** Parade float festoon lights & celebration sparkles during the boardwalk float holdout. */
  function floatPiece(i: number, lx: number, lz: number) {
    const floats = def.props.filter((p) => p.look === 'float');
    const mid = (p: (typeof floats)[number]) => [(p.x + p.w / 2) * T, (p.z + p.d / 2) * T] as const;
    const p = floats.sort(
      (a, b) =>
        Math.hypot(mid(a)[0] - lx, mid(a)[1] - lz) - Math.hypot(mid(b)[0] - lx, mid(b)[1] - lz),
    )[0];
    if (!p) return () => {};
    const [cx, cz] = mid(p),
      base = (p.lv ?? 0) * STOREY;
    const ry = p.rot ?? (p.w > p.d ? Math.PI / 2 : 0),
      wid = Math.min(p.w, p.d) * T,
      w = Math.min(wid - 0.15, 2.8);
    const frame = new pc.Entity('float-cue');
    frame.setPosition(cx, base, cz);
    frame.setEulerAngles(0, ry * RAD, 0);
    root.addChild(frame);
    const bulbs: pc.Entity[] = [];
    for (let k = 0; k < 5; k++) {
      const bx = ((k - 2) / 2) * (w * 0.42);
      const b = meshEntity(
        boxMesh(trs(bx, 2.82, -0.2, 0, 0, 0, 0.16, 0.16, 0.16)),
        unlit(0x54506e),
      );
      frame.addChild(b);
      bulbs.push(b);
    }
    let sparkT = 0;
    return (t: number, dt: number, step: number, hold: boolean) => {
      const active = step === i && hold,
        litUp = active || step > i;
      for (let k = 0; k < bulbs.length; k++) {
        const pulse = active
          ? Math.floor(t * 6 + k) % 2 === 0
            ? 0xffd43b
            : 0xf08fb2
          : litUp
            ? 0xfff3b0
            : 0x54506e;
        setTint(bulbs[k], pulse);
      }
      if (!active) return;
      if ((sparkT -= dt) <= 0) {
        sparkT = 0.65;
        fx.burst(
          {
            x: cx + (Math.random() - 0.5) * 1.8,
            y: base + 2.9,
            z: cz + (Math.random() - 0.5) * 1.8,
          },
          Math.random() < 0.5 ? 0xffd43b : 0xf08fb2,
          5,
          3.8,
          0.12,
          true,
          0.35,
          3,
        );
      }
    };
  }

  /** Carousel spinning marquee lights & pastel sparkles while active. */
  function carouselPiece(i: number, lx: number, lz: number) {
    const props = def.props.filter((p) => p.look === 'carousel');
    const mid = (p: (typeof props)[number]) => [(p.x + p.w / 2) * T, (p.z + p.d / 2) * T] as const;
    const p = props.sort(
      (a, b) =>
        Math.hypot(mid(a)[0] - lx, mid(a)[1] - lz) - Math.hypot(mid(b)[0] - lx, mid(b)[1] - lz),
    )[0];
    if (!p) return () => {};
    const [cx, cz] = mid(p),
      base = (p.lv ?? 0) * STOREY,
      R = Math.min(p.w, p.d) * T * 0.48;
    const ringPivot = new pc.Entity('carousel-cue');
    ringPivot.setPosition(cx, base + 3.45, cz);
    root.addChild(ringPivot);
    const flags: pc.Entity[] = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const e = meshEntity(
        boxMesh(trs(Math.cos(a) * R * 0.98, 0, Math.sin(a) * R * 0.98, 0, -a, 0, 0.24, 0.24, 0.1)),
        unlit(k % 2 ? 0xffd43b : 0xf08fb2),
      );
      ringPivot.addChild(e);
      flags.push(e);
    }
    let ang = 0,
      moteT = 0;
    return (t: number, dt: number, step: number, hold: boolean) => {
      const active = step === i && hold;
      if (active) ang = (ang + dt * 52) % 360;
      else if (step > i) ang = (ang + dt * 16) % 360;
      ringPivot.setLocalEulerAngles(0, ang, 0);
      for (let k = 0; k < flags.length; k++)
        setTint(
          flags[k],
          active && Math.floor(t * 8 + k) % 2 === 0 ? 0xffffff : k % 2 ? 0xffd43b : 0xf08fb2,
        );
      if (!active) return;
      if ((moteT -= dt) <= 0) {
        moteT = 0.55;
        const a = Math.random() * Math.PI * 2;
        fx.burst(
          { x: cx + Math.cos(a) * R * 0.7, y: base + 1.8, z: cz + Math.sin(a) * R * 0.7 },
          0xffd6e3,
          4,
          2.6,
          0.11,
          true,
          0.35,
          1,
        );
      }
    };
  }

  /**
   * Dream Wheel Ferris wheel (StepKind 'ride'): rotating twin steel/teal rims, 12 spokes & 12 pastel gondolas
   * hanging level while the wheel spins around (r.cx, r.hubY, r.cz) synced directly to `ridePose` / `qx[1]`.
   */
  function ferrisPiece(i: number, s: Step, ox: number, oz: number) {
    const r = s.ride ?? { cx: ox, hubY: 14.5, cz: oz, r: 8.5, yaw: 0 };
    const wheelFrame = new pc.Entity('ferris-frame');
    wheelFrame.setPosition(r.cx, r.hubY, r.cz);
    wheelFrame.setLocalEulerAngles(0, r.yaw * RAD, 0);
    root.addChild(wheelFrame);
    const wheelSpin = new pc.Entity('ferris-spin');
    wheelFrame.addChild(wheelSpin);

    // Build twin wheel rims + 12 pairs of spokes + hub lights in one static wheel mesh.
    const cyl = cylinder(12),
      cb = box(),
      wheelParts = [];
    const N = 12,
      halfW = 1.15;
    for (const sx of [-1, 1]) {
      const rx = sx * halfW;
      wheelParts.push(make(cyl, 0xf08fb2, trs(rx, 0, 0, 0, 0, Math.PI / 2, 0.75, 0.24, 0.75)));
      for (let k = 0; k < N; k++) {
        const a0 = (k / N) * Math.PI * 2,
          a1 = ((k + 1) / N) * Math.PI * 2,
          am = (a0 + a1) / 2;
        const ym = Math.sin(am) * r.r,
          zm = -Math.cos(am) * r.r,
          segLen = 2 * r.r * Math.sin(Math.PI / N) + 0.08;
        // Rim segment tangent to wheel at angle am (along rotated Y)
        wheelParts.push(make(cb, 0x2bb3c2, trs(rx, ym, zm, am, 0, 0, 0.2, segLen, 0.24)));
        // Radial spoke along rotated Z + inner brace tangent along rotated Y
        wheelParts.push(
          make(
            cb,
            0xfff3b0,
            trs(rx, Math.sin(a0) * r.r * 0.5, -Math.cos(a0) * r.r * 0.5, a0, 0, 0, 0.11, 0.11, r.r),
          ),
        );
        wheelParts.push(
          make(
            cb,
            0xf08fb2,
            trs(
              rx,
              Math.sin(am) * r.r * 0.62,
              -Math.cos(am) * r.r * 0.62,
              am,
              0,
              0,
              0.1,
              2 * r.r * 0.62 * Math.sin(Math.PI / N) + 0.05,
              0.1,
            ),
          ),
        );
      }
    }
    const wheelMesh = toMesh(device, merge(wheelParts));
    meshes.push(wheelMesh);
    wheelSpin.addChild(meshEntity(wheelMesh, toonMat));

    // Gondola meshes: 6 pastel basket meshes sharing `toonMat` + shared cream canopy & slate hangers.
    const PAL = [0xff5a5a, 0xffd43b, 0x2bb3c2, 0xf08fb2, 0xd8c6ff, 0xfff3b0];
    const basketMeshes = PAL.map((c) => {
      const m = toMesh(device, make(cb, c, trs(0, -0.35, 0, 0, 0, 0, 1.35, 0.65, 1.35)));
      meshes.push(m);
      return m;
    });
    const frameMesh = toMesh(
      device,
      merge([
        make(cb, 0xfff3b0, trs(0, 0.82, 0, 0, 0, 0, 1.48, 0.18, 1.48)),
        make(cb, 0x54506e, trs(-halfW, 0.35, 0, 0, 0, 0, 0.1, 0.95, 0.1)),
        make(cb, 0x54506e, trs(halfW, 0.35, 0, 0, 0, 0, 0.1, 0.95, 0.1)),
        make(cb, 0x54506e, trs(0, 0.02, 0, 0, 0, Math.PI / 2, 0.12, halfW * 2.05, 0.12)),
      ]),
    );
    meshes.push(frameMesh);
    const gondolas: pc.Entity[] = [];
    for (let k = 0; k < N; k++) {
      // k = 0 sits at bottom (theta = -PI/2, local (0, -r.r, 0)), matching ridePose(r, 0).
      const theta = -Math.PI / 2 + (k / N) * Math.PI * 2;
      const g = meshEntity(basketMeshes[k % PAL.length], toonMat);
      g.addChild(meshEntity(frameMesh, toonMat));
      g.setLocalPosition(0, Math.sin(theta) * r.r, -Math.cos(theta) * r.r);
      wheelSpin.addChild(g);
      gondolas.push(g);
    }

    let localP = 0;
    const base = r.hubY - r.r;
    return (_t: number, dt: number, step: number, hold: boolean, qx?: number[] | null) => {
      const hasQx = !!qx && qx.length >= 2 && (qx[0] === RIDE_ST.RUNNING || qx[0] === RIDE_ST.DONE);
      const running = hasQx ? qx![0] === RIDE_ST.RUNNING : step === i && hold;
      if (hasQx) localP = qx![1];
      else if (step === i && hold) localP = Math.min(1, localP + dt / (s.hold ?? 50));
      else if (step > i) localP = 1;
      else localP = 0;
      const deg = localP * 360;
      wheelSpin.setLocalEulerAngles(deg, 0, 0);
      for (const g of gondolas) g.setLocalEulerAngles(-deg, 0, 0);
      sfx.at(base).ferris(running, r.cx, r.cz);
    };
  }

  return {
    update(t, dt, step, hold, qx) {
      for (const f of pieces) f(t, dt, step, hold, qx);
    },
    dispose() {
      root.destroy();
      for (const m of meshes) m.destroy();
      for (const m of materials) m.destroy();
      for (const x of textures) freeTexture(x);
    },
  };
}
