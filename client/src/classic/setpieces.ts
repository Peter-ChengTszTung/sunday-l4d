// Scripted moments on quest steps that carry a `cue` (shared/level.ts StepCue). Purely cosmetic and
// client-side: they read the step index, whether a holdout is running, and optional `qx` progress.
//   lift: floor indicator over the nearest lift door counts down and faults when complete.
//   tram / monorail: nearest carriage powers up headlamps, cabin lights and roof sparks.
//   float: parade float festoon lights blink and celebrate as it clears.
//   carousel: canopy marquee & ring spin during its cue.
//   ferris: full Dream Wheel (rims, spokes, 12 level pastel gondolas) rotates synced to `ridePose` / `qx[1]`.
import * as pc from 'playcanvas';
import { TILE, STOREY } from '../../../shared/constants';
import { type Level, type RideDef } from '../../../shared/level';
import { box, cylinder, ring, make, merge, trs, toMesh } from '../geo';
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

import { cabin } from '../wheel-clock';
import { bindCues, orbit, type SetPieces } from '../step-cues';
export type { SetPieces };
const T = TILE;
const RAD = 180 / Math.PI;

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
  const pieces = bindCues(
    def,
    { root, textures, canvasTexture, meshEntity, boxMesh, unlit, sfx, fx },
    { tram: tramPiece, float: floatPiece, carousel: carouselPiece, ferris: ferrisPiece },
  );

  /** Headlamps, cabin lights, pantograph sparks and the bell on the tram or monorail nearest the lever. */
  function tramPiece(i: number, lx: number, lz: number, look?: 'monorail') {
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

  /** Parade float festoon lights, speaker pulse rings & celebration sparkles on either a Door or Prop float. */
  function floatPiece(i: number, lx: number, lz: number) {
    const floatDoors = def.doors.filter((d) => d.look === 'float');
    const floatProps = def.props.filter((p) => p.look === 'float');
    const dMid = (d: (typeof floatDoors)[number]) =>
      [((d.x0 + d.x1 + 1) / 2) * T, ((d.z0 + d.z1 + 1) / 2) * T] as const;
    const pMid = (p: (typeof floatProps)[number]) =>
      [(p.x + p.w / 2) * T, (p.z + p.d / 2) * T] as const;
    const door = floatDoors.sort(
      (a, b) =>
        Math.hypot(dMid(a)[0] - lx, dMid(a)[1] - lz) - Math.hypot(dMid(b)[0] - lx, dMid(b)[1] - lz),
    )[0];
    const prop = floatProps.sort(
      (a, b) =>
        Math.hypot(pMid(a)[0] - lx, pMid(a)[1] - lz) - Math.hypot(pMid(b)[0] - lx, pMid(b)[1] - lz),
    )[0];
    if (!door && !prop) return () => {};

    let cx: number,
      cz: number,
      base: number,
      yawDeg: number,
      len: number,
      wid: number,
      dx = 0,
      dz = 0,
      isDoor = false;
    if (door) {
      isDoor = true;
      [cx, cz] = dMid(door);
      const lv = door.lv ?? 0;
      base = lv * STOREY;
      const alongX = door.x1 - door.x0 >= door.z1 - door.z0;
      len = (alongX ? door.x1 - door.x0 + 1 : door.z1 - door.z0 + 1) * T;
      wid = Math.min(2.5, (alongX ? door.z1 - door.z0 + 1 : door.x1 - door.x0 + 1) * T - 0.2);
      // Mirror world.ts rollers slide direction (toward low landing props -> away from tall props -> wall -> +)
      const LOW = new Set(['barrier', 'pallet', 'crate', 'barrel']);
      const W = def.W,
        H = def.H,
        WH = W * H;
      const propAt = (tx: number, tz: number): boolean =>
        tx >= 0 &&
        tz >= 0 &&
        tx < W &&
        tz < H &&
        !!def.propCell[lv * WH + tz * W + tx] &&
        def.props.some(
          (q) =>
            (q.lv ?? 0) === lv &&
            LOW.has(q.type) &&
            tx >= q.x &&
            tx < q.x + q.w &&
            tz >= q.z &&
            tz < q.z + q.d,
        );
      const tallAt = (tx: number, tz: number): boolean =>
        tx >= 0 &&
        tz >= 0 &&
        tx < W &&
        tz < H &&
        !!def.propCell[lv * WH + tz * W + tx] &&
        !propAt(tx, tz);
      const lo: [number, number] = alongX ? [door.x0 - 1, door.z0] : [door.x0, door.z0 - 1];
      const hi: [number, number] = alongX ? [door.x1 + 1, door.z0] : [door.x0, door.z1 + 1];
      const pl = propAt(lo[0], lo[1]),
        ph = propAt(hi[0], hi[1]);
      const sgn =
        pl !== ph
          ? pl
            ? -1
            : 1
          : tallAt(hi[0], hi[1]) && !tallAt(lo[0], lo[1])
            ? -1
            : tallAt(lo[0], lo[1]) && !tallAt(hi[0], hi[1])
              ? 1
              : 1;
      yawDeg = (alongX ? 0 : -90) + (sgn > 0 ? 180 : 0);
      dx = alongX ? sgn * len : 0;
      dz = alongX ? 0 : sgn * len;
    } else {
      const p = prop!;
      [cx, cz] = pMid(p);
      base = (p.lv ?? 0) * STOREY;
      yawDeg = (p.rot ?? (p.w > p.d ? Math.PI / 2 : 0)) * RAD;
      len = Math.max(p.w, p.d) * T;
      wid = Math.min(Math.min(p.w, p.d) * T - 0.15, 2.8);
    }

    const frame = new pc.Entity('float-cue');
    frame.setPosition(cx, base, cz);
    frame.setEulerAngles(0, yawDeg, 0);
    root.addChild(frame);

    const bulbs: pc.Entity[] = [];
    const bulbBox = boxMesh(trs(0, 0, 0, 0, 0, 0, 0.16, 0.16, 0.16));
    if (isDoor) {
      // Door float frame: +X/-X is along length (cab at -hl + 0.9, star arch at x = -0.1), Z across width.
      const hl = len / 2 - 0.1;
      for (let k = 0; k < 5; k++) {
        const bz = ((k - 2) / 2) * (wid * 0.36);
        const b = meshEntity(bulbBox, unlit(0x54506e));
        b.setLocalPosition(-0.1, 2.8, bz);
        frame.addChild(b);
        bulbs.push(b);
      }
      for (const sz of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
          const bx = -hl + 1.4 + (k / 3) * Math.max(1.5, len - 2.8);
          const b = meshEntity(bulbBox, unlit(0x54506e));
          b.setLocalPosition(bx, 1.34, sz * (wid / 2 + 0.05));
          frame.addChild(b);
          bulbs.push(b);
        }
      }
    } else {
      // Prop float frame: X across width, Z along length.
      for (let k = 0; k < 5; k++) {
        const bx = ((k - 2) / 2) * (wid * 0.42);
        const b = meshEntity(bulbBox, unlit(0x54506e));
        b.setLocalPosition(bx, 2.82, -0.2);
        frame.addChild(b);
        bulbs.push(b);
      }
    }

    // Expanding roof loudspeaker sound-wave pulse ring (active during parade jingle holdout)
    const ringMat = makeUnlit({
      color: 0xffd43b,
      alpha: 0.65,
      blend: 'add',
      fog: true,
      cull: 'none',
    });
    materials.push(ringMat);
    const ringM = toMesh(device, make(ring(0.84, 1.0, 24), 0xffffff));
    meshes.push(ringM);
    const wave = meshEntity(ringM, ringMat);
    wave.setLocalPosition(isDoor ? -(len / 2 - 1.0) : 0, 2.55, isDoor ? 0 : -len * 0.28);
    wave.enabled = false;
    frame.addChild(wave);

    let slideP = 0,
      sparkT = 0;
    return (t: number, dt: number, step: number, hold: boolean) => {
      const active = step === i && hold,
        litUp = active || step > i;
      if (isDoor) {
        const goal = step > i ? 1 : 0;
        if (slideP !== goal) {
          slideP = goal > slideP ? Math.min(1, slideP + dt / 3.2) : Math.max(0, slideP - dt / 1.2);
          const k = slideP * slideP * (3 - 2 * slideP);
          frame.setPosition(cx + dx * k, base, cz + dz * k);
        }
      }
      for (let k = 0; k < bulbs.length; k++) {
        const pulse = active
          ? Math.floor(t * 7 + k) % 2 === 0
            ? 0xffd43b
            : 0xf08fb2
          : litUp
            ? 0xfff3b0
            : 0x54506e;
        setTint(bulbs[k], pulse);
      }
      wave.enabled = active;
      if (active) {
        const beat = (t * 1.35) % 1;
        const rScale = 0.55 + beat * 3.4;
        wave.setLocalScale(rScale, 1, rScale);
        ringMat.setParameter('uAlpha', (1 - beat) * 0.72);
        ringMat.setParameter('uTint', beat < 0.5 ? [1, 0.83, 0.23] : [0.94, 0.56, 0.7]);
      }
      if (!active) return;
      if ((sparkT -= dt) <= 0) {
        sparkT = 0.55;
        const pos = frame.getPosition();
        fx.burst(
          {
            x: pos.x + (Math.random() - 0.5) * 2.2,
            y: base + 2.95,
            z: pos.z + (Math.random() - 0.5) * 2.2,
          },
          Math.random() < 0.5 ? 0xffd43b : 0xf08fb2,
          6,
          4.0,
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
  function ferrisPiece(i: number, r: RideDef) {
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
    const rotor = meshEntity(wheelMesh, toonMat);
    wheelFrame.addChild(rotor);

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
    // From the deck, retain the original miniature. At PLAYER.eye the
    // miniature's roof was below the camera and hid the whole lower deck.
    // Use full-height open cars and a matching high axle in first person.
    const metal = 0x54506e,
      cream = 0xfff3b0;
    const cab = [
      make(cb, cream, trs(0, cabin.roof + 0.106, 0, 0, 0, 0, 1.91, 0.212, 1.71)),
      make(cb, metal, trs(0, cabin.suspension, 0, 0, 0, 0, halfW * 2.06, 0.116, 0.116)),
      make(cb, metal, trs(0, -0.33, 0, 0, 0, 0, 1.67, 0.13, 1.48)),
    ];
    for (const sign of [-1, 1]) {
      cab.push(
        make(cb, metal, trs(sign * 0.65, 1.877, 0, 0, 0, 0, 0.12, 0.18, 0.19)),
        make(cb, metal, trs(0, cabin.handrail, sign * 0.73, 0, 0, 0, 1.74, 0.066, 0.066)),
        make(cb, cream, trs(sign * 0.84, cabin.handrail, 0, 0, 0, 0, 0.066, 0.066, 1.431)),
      );
      for (const side of [-1, 1]) {
        cab.push(
          make(cb, metal, trs(sign * 0.275, 0.516, side * 0.732, 0, 0, 0, 0.03, 0.279, 0.03)),
          make(cb, metal, trs(sign * 0.719, 0.999, side * 0.711, 0, 0, 0, 0.062, 1.35, 0.062)),
          make(cb, metal, trs(sign * 0.836, 0.51, side * 0.37, 0, 0, 0, 0.036, 0.28, 0.036)),
        );
      }
    }
    const cabins = PAL.map((color) => {
      const kit = [...cab];
      for (const side of [-1, 1])
        kit.push(
          make(cb, color, trs(0, 0.034, side * 0.74, 0, 0, 0, 1.7, 0.73, 0.089)),
          make(cb, color, trs(side * 0.832, 0.034, 0, 0, 0, 0, 0.089, 0.73, 1.41)),
          make(cb, cream, trs(0, 0.15, side * 0.785, 0, 0, 0, 1.695, 0.076, 0.009)),
          make(cb, cream, trs(side * 0.878, 0.15, 0, 0, 0, 0, 0.009, 0.076, 1.41)),
        );
      const mesh = toMesh(device, merge(kit));
      meshes.push(mesh);
      return mesh;
    });
    const gondolas: pc.Entity[] = [],
      seated: pc.Entity[] = [],
      frames: pc.Entity[] = [];
    for (let k = 0; k < N; k++) {
      // k = 0 sits at bottom (theta = -PI/2, local (0, -r.r, 0)), matching ridePose(r, 0).
      const theta = -Math.PI / 2 + (k / N) * Math.PI * 2;
      const g = meshEntity(basketMeshes[k % PAL.length], toonMat, undefined, 'gondola-' + k);
      const frame = meshEntity(frameMesh, toonMat);
      frames.push(frame);
      g.addChild(frame);
      const car = meshEntity(cabins[k % PAL.length], toonMat, undefined, 'passenger-' + k);
      car.enabled = false;
      seated.push(car);
      g.addChild(car);
      g.setLocalPosition(0, Math.sin(theta) * r.r, -Math.cos(theta) * r.r);
      wheelSpin.addChild(g);
      gondolas.push(g);
    }

    const tick = orbit(i, r, wheelSpin, gondolas, sfx, rotor);
    return ((t, dt, step, hold, qx, remaining, rider) => {
      const aboard = !!rider && step === i;
      if (aboard !== seated[0].enabled) {
        rotor.setLocalPosition(0, aboard ? cabin.suspension : 0, 0);
        for (let j = 0; j < N; j++) {
          gondolas[j].render!.enabled = !aboard;
          frames[j].enabled = !aboard;
          seated[j].enabled = aboard;
        }
      }
      tick(t, dt, step, hold, qx, remaining, rider);
    }) satisfies SetPieces['update'];
  }

  return {
    update(t, dt, step, hold, qx, remaining, rider) {
      for (const f of pieces) f(t, dt, step, hold, qx, remaining, rider);
    },
    dispose() {
      root.destroy();
      for (const m of meshes) m.destroy();
      for (const m of materials) m.destroy();
      for (const x of textures) freeTexture(x);
    },
  };
}
