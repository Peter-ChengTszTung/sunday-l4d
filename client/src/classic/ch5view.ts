// QuestState owns wire data, collision samples and animation timing.
// Draws: a car is its body (toon + ink, one merged mesh each), its lamps (one unlit mesh, only while it is stopped) and,
// on the bus, the stop arm (toon + ink). A carried load is one draw. A switch is five, and only during its split step.
import * as pc from 'playcanvas';
import { PLAYER, STOREY } from '../../../shared/constants';
import type { Level, Rect, VehicleKind } from '../../../shared/level';
import { VEHICLES, CARRY_ST, SPLIT_ST } from '../../../shared/quests';
import { type Geo, box, cylinder, sphere, star, make, merge, toMesh, trs } from '../geo';
import {
  app,
  device,
  Batch,
  inkBox,
  meshEntity,
  makeUnlit,
  toonMat,
  flatMat,
  rgb,
  setRot,
  WORLD,
} from './gfx';
import { carriedItem, type Load } from '../mission-items';
import { pickupGeo } from './pickups';
import type { FX } from './fx';
import type { World } from './world';
import type { Mate } from './remotes';
import { QuestState, type Ch5Frame, type CarMotion } from '../quest-state';

export interface Ch5Deps {
  fx: FX;
  /** The world being drawn (its pickups: a carry item away from home hides its pickup). */
  world: () => World;
  /** Teammates, by id (remotes.ts): the load a teammate carries is drawn on them. */
  mates: Map<number, Mate>;
}

const RAD = 180 / Math.PI,
  TAU = Math.PI * 2;
const cube = box(),
  wheelGeo = cylinder(14),
  orb = sphere(10, 8);
// Chapter 5's palette: warm yellow, cream, sky blue, asphalt grey.
const YELLOW = 0xffc533,
  CREAM = 0xfff3d6,
  GLASS = 0x4f7fa8,
  ASPHALT = 0x54506e,
  TYRE = 0x2b2540,
  CHROME = 0xc9cfe0,
  OLIVE = 0x7f8f5a,
  OLIVE_DK = 0x5f6e44,
  CANVAS = 0xb9b07c,
  RED = 0xe8413c,
  AMBER = 0xffa53a;

/** One car's lamps: brake red at the back, hazard amber at the four corners (unlit, vertex-coloured: they read at noon). */
function lampGeo(kind: VehicleKind): Geo {
  const { len, wid } = VEHICLES[kind],
    hz = len / 2,
    hx = wid / 2,
    parts: Geo[] = [];
  const lamp = (c: number, x: number, y: number, z: number, w: number, h: number, d: number) =>
    parts.push(make(cube, c, trs(x, y, z, 0, 0, 0, w, h, d)));
  for (const sx of [-1, 1]) {
    lamp(RED, sx * (hx - 0.3), 1.0, hz + 0.02, 0.34, 0.2, 0.06);
    lamp(AMBER, sx * (hx - 0.3), 1.26, hz + 0.02, 0.34, 0.16, 0.06);
    lamp(AMBER, sx * (hx - 0.28), 0.86, -hz - 0.02, 0.26, 0.16, 0.06);
    lamp(AMBER, sx * (hx + 0.02), 1.2, -hz + 0.6, 0.06, 0.14, 0.26);
    lamp(AMBER, sx * (hx + 0.02), 1.2, hz - 0.6, 0.06, 0.14, 0.26);
  }
  if (kind === 'bus')
    for (const sx of [-1, 1]) {
      lamp(RED, sx * 0.75, 2.72, hz + 0.02, 0.3, 0.16, 0.06);
      lamp(RED, sx * 0.75, 2.72, -hz - 0.02, 0.3, 0.16, 0.06);
    }
  return merge(parts);
}

/**
 * A vehicle's body, standing on y = 0 with its middle at the origin and its nose toward -Z (the yaw convention of
 * Mount.yaw and carPose), inside the VEHICLES box: nothing is wider, longer or taller than the size the sim keeps clear.
 */
function carBatch(kind: VehicleKind): Batch {
  const b = new Batch(),
    { len, wid } = VEHICLES[kind],
    hz = len / 2,
    hx = wid / 2;
  const bx = (
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    hh: number,
    d: number,
    t = 0.04,
  ) => b.add(cube, c, trs(x, y, z, 0, 0, 0, w, hh, d), t > 0 ? 'box' : 'none', t);
  // A wheel on side `sx`. Its outer face stands 0.04 proud of the body's side (never flush with it: coplanar faces
  // z-fight), and the hub cap 0.01 proud of the tyre; both stay inside the VEHICLES box. `arch` cuts a dark wheel arch
  // into a body panel that comes down over the wheel (the bus), a hair proud of the panel and behind the tyre.
  const wheel = (sx: number, z: number, r = 0.5, arch = false) => {
    const x = sx * (hx - 0.2);
    b.add(wheelGeo, TYRE, trs(x, r, z, 0, 0, Math.PI / 2, r, 0.36, r), 'smooth', 0.035);
    b.add(
      wheelGeo,
      CHROME,
      trs(x + sx * 0.16, r, z, 0, 0, Math.PI / 2, r * 0.5, 0.06, r * 0.5),
      'none',
    );
    if (arch) bx(TYRE, sx * (hx - 0.145), r + 0.285, z, 0.2, 2 * r - 0.33, 2 * r + 0.16, 0);
  };
  if (kind === 'bus') {
    // The No. 9: a warm yellow town bus, cream roof, a band of sky-blue glass, the route number over the windscreen.
    const W = wid - 0.12;
    bx(ASPHALT, 0, 0.55, 0, W - 0.2, 0.4, len - 0.5, 0.03);
    bx(YELLOW, 0, 1.08, 0, W, 0.95, len - 0.1);
    bx(GLASS, 0, 2.0, 0.1, W - 0.08, 0.9, len - 0.5, 0);
    bx(CREAM, 0, 2.62, 0, W, 0.36, len - 0.1);
    bx(CREAM, 0, 2.88, 0.6, W * 0.55, 0.18, len * 0.4, 0.03);
    bx(CREAM, 0, 1.5, 0, W + 0.03, 0.1, len - 0.12, 0);
    bx(0xe0a82e, 0, 0.66, 0, W + 0.02, 0.1, len - 0.14, 0);
    // Window pillars down both sides, the doors at the front right, the back panel.
    for (let i = 0; i <= 6; i++) {
      const z = -hz + 1.35 + (i * (len - 2.1)) / 6;
      for (const sx of [-1, 1]) bx(YELLOW, sx * (W / 2 - 0.035), 2.0, z, 0.1, 0.92, 0.16, 0);
    }
    bx(YELLOW, 0, 2.0, hz - 0.3, W, 0.92, 0.5, 0);
    bx(GLASS, 0, 2.05, hz - 0.04, W * 0.6, 0.6, 0.03, 0);
    for (const dz of [0, 0.5]) bx(0x3b5f80, hx - 0.075, 1.45, -hz + 1.0 + dz, 0.04, 1.75, 0.44, 0);
    bx(ASPHALT, hx - 0.07, 1.45, -hz + 1.25, 0.05, 1.8, 0.04, 0);
    // The front: windscreen, wipers, the destination box with a 9 in amber, grille, bumpers, headlamps, mirrors.
    bx(GLASS, 0, 1.92, -hz + 0.02, W - 0.3, 0.95, 0.12, 0);
    bx(YELLOW, 0, 1.92, -hz + 0.03, 0.07, 0.95, 0.13, 0);
    bx(TYRE, 0, 2.62, -hz - 0.0, 1.5, 0.3, 0.1, 0.02);
    for (const [x, y, w, hh] of [
      [0, 0.09, 0.14, 0.035],
      [0, 0, 0.14, 0.035],
      [0, -0.09, 0.14, 0.035],
      [0.055, 0.045, 0.035, 0.1],
      [-0.055, 0.045, 0.035, 0.1],
      [0.055, -0.045, 0.035, 0.1],
    ])
      bx(AMBER, x - 0.0, 2.62 + y, -hz - 0.06, w, hh, 0.02, 0);
    bx(AMBER, -0.45, 2.62, -hz - 0.06, 0.3, 0.05, 0.02, 0);
    bx(AMBER, 0.45, 2.62, -hz - 0.06, 0.3, 0.05, 0.02, 0);
    bx(TYRE, 0, 1.0, -hz - 0.0, 1.2, 0.3, 0.08, 0);
    bx(CHROME, 0, 0.5, -hz + 0.02, W + 0.06, 0.22, 0.2, 0.03);
    bx(CHROME, 0, 0.5, hz - 0.02, W + 0.06, 0.22, 0.2, 0.03);
    for (const sx of [-1, 1]) {
      bx(CREAM, sx * (W / 2 - 0.3), 1.0, -hz - 0.02, 0.3, 0.2, 0.06, 0);
      bx(TYRE, sx * (hx - 0.03), 2.2, -hz + 0.25, 0.06, 0.36, 0.2, 0.02);
      bx(TYRE, sx * 0.5, 1.56, -hz - 0.04, 0.5, 0.03, 0.02, 0);
    }
    for (const z of [-hz + 2.35, hz - 2.0]) for (const sx of [-1, 1]) wheel(sx, z, 0.5, true); // the front pair sits behind the doors
  } else {
    // The Guard truck: olive drab, a square cab over the engine, a canvas tilt on hoops over the load bed, a white star on each door.
    const W = wid - 0.12,
      cab = 2.1,
      bed0 = -hz + cab + 0.12;
    bx(ASPHALT, 0, 0.75, 0.2, W - 0.5, 0.3, len - 0.6, 0.03);
    bx(OLIVE, 0, 1.55, -hz + cab / 2 + 0.05, W, 1.5, cab);
    bx(OLIVE_DK, 0, 2.36, -hz + cab / 2 + 0.1, W - 0.1, 0.14, cab - 0.2, 0.03);
    bx(GLASS, 0, 1.92, -hz + 0.07, W - 0.3, 0.55, 0.1, 0);
    bx(OLIVE, 0, 1.92, -hz + 0.08, 0.08, 0.55, 0.11, 0);
    for (const sx of [-1, 1]) {
      bx(GLASS, sx * (W / 2 - 0.01), 1.9, -hz + cab / 2 + 0.1, 0.04, 0.5, cab * 0.5, 0);
      b.add(
        star(5, 0.3, 0.13),
        0xfff5f5,
        trs(sx * (W / 2 + 0.012), 1.25, -hz + cab / 2 + 0.1, 0, (sx * Math.PI) / 2, 0),
        'none',
      );
      bx(CREAM, sx * (W / 2 - 0.3), 1.1, -hz + 0.03, 0.26, 0.2, 0.06, 0);
      bx(TYRE, sx * (hx - 0.03), 2.0, -hz + 0.3, 0.06, 0.3, 0.18, 0.02);
    }
    bx(OLIVE_DK, 0, 1.05, -hz + 0.03, 1.1, 0.4, 0.07, 0);
    bx(OLIVE_DK, 0, 0.62, -hz + 0.05, W + 0.06, 0.26, 0.24, 0.03);
    // Load bed: drop sides with slats, the tilt above (three flat panels read as a canvas arch), hoops showing at the back.
    const bl = hz - bed0,
      bz = bed0 + bl / 2;
    bx(OLIVE, 0, 1.3, bz, W, 0.6, bl);
    for (let i = 0; i < 4; i++)
      for (const sx of [-1, 1])
        bx(
          OLIVE_DK,
          sx * (W / 2 + 0.005),
          1.3,
          bed0 + 0.4 + (i * (bl - 0.8)) / 3,
          0.04,
          0.6,
          0.1,
          0,
        );
    bx(CANVAS, 0, 2.15, bz, W - 0.04, 1.1, bl - 0.06);
    bx(CANVAS, 0, 2.8, bz, W - 0.7, 0.32, bl - 0.06, 0.03);
    for (let i = 0; i < 4; i++)
      bx(0x9a9264, 0, 2.2, bed0 + 0.2 + (i * (bl - 0.4)) / 3, W - 0.02, 1.16, 0.06, 0);
    bx(TYRE, 0, 2.1, hz - 0.02, W - 0.5, 0.95, 0.03, 0);
    bx(OLIVE_DK, 0, 0.75, hz - 0.04, W + 0.04, 0.2, 0.16, 0.03);
    for (const z of [-hz + 1.15, hz - 2.2, hz - 1.05]) for (const sx of [-1, 1]) wheel(sx, z, 0.52);
  }
  return b;
}

/** A split's switch: a hazard-striped post with a control box on it. The lever and the lamp are separate (they move and change colour). */
function switchBatch(): Batch {
  const b = new Batch();
  const bx = (
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    t = 0.025,
  ) => b.add(cube, c, trs(x, y, z, 0, 0, 0, w, h, d), t > 0 ? 'box' : 'none', t);
  bx(ASPHALT, 0, 0.04, 0, 0.5, 0.08, 0.5);
  bx(ASPHALT, 0, 0.55, 0, 0.12, 1.0, 0.12);
  bx(YELLOW, 0, 1.22, 0, 0.46, 0.56, 0.22);
  for (let i = 0; i < 3; i++)
    for (const sz of [-1, 1])
      b.add(
        cube,
        TYRE,
        trs(-0.14 + i * 0.14, 0.99, sz * 0.112, 0, 0, 0.6, 0.05, 0.14, 0.01),
        'none',
      );
  for (const sz of [-1, 1]) {
    bx(TYRE, 0, 1.24, sz * 0.113, 0.1, 0.3, 0.01, 0);
    bx(CREAM, 0, 1.44, sz * 0.113, 0.3, 0.06, 0.01, 0);
  }
  bx(ASPHALT, 0, 1.56, 0, 0.12, 0.12, 0.12, 0.02);
  return b;
}
const LAMP = { idle: rgb(0xe8413c), live: rgb(0xffa53a), done: rgb(0x51cf66), dim: rgb(0x6a2a2a) };

interface CarView {
  root: pc.Entity;
  kind: VehicleKind;
  body: pc.Entity;
  lamps: pc.Entity;
  arm: pc.Entity | null;
  yaw: number;
}
interface SwitchView {
  id: number;
  root: pc.Entity;
  lever: pc.Entity;
  lamp: pc.Entity;
  tint: Float32Array;
  a: number;
  flash: number;
}

export class Ch5View extends QuestState<CarView> {
  private root: pc.Entity | null = null;
  private L: Level | null = null;
  private readonly meshes: pc.Mesh[] = [];
  /** One cargo model per carry item away from home (on the floor, or on its carrier). */
  private readonly loads = new Map<number, pc.Entity>();
  private readonly loadMeshes = new Map<Load, pc.Mesh>();
  private readonly left = new pc.Vec3();
  /** The switches of the split step in play (built when it begins, gone when it ends), and the step they were built for. */
  private swViews: SwitchView[] = [];
  /** The delivery area's floor marking, for a carry step or a hold with carry gates. */
  private area: pc.Entity | null = null;
  private readonly areaMat = makeUnlit({
    color: 0xffffff,
    alpha: 0.8,
    blend: 'normal',
    cull: 'none',
    vertexAlpha: true,
  });
  private readonly lampMat = makeUnlit({});
  /** The world camera (found on first need): the cargo you carry is fixed to its frame. */
  private cam: pc.Entity | null = null;

  constructor(private readonly d: Ch5Deps) {
    super(d.fx, (id, away) => d.world().setTaken(id, away));
  }

  /** A map was loaded (or swapped): build its vehicles, parked at the start of their tracks; forget every carry item and switch. */
  level(L: Level): void {
    this.dispose();
    this.L = L;
    const root = (this.root = new pc.Entity('ch5'));
    app.root.addChild(root);
    const vs = L.def.vehicles ?? [];
    const lampMesh: Partial<Record<VehicleKind, pc.Mesh>> = {};
    this.vehs = vs.map((v) =>
      this.track(
        v,
        v.cars.map((kind) => {
          const car = new pc.Entity(`car-${v.id}-${kind}`),
            body = carBatch(kind).build(undefined, false, this.meshes);
          car.addChild(body);
          const lm = (lampMesh[kind] ??= this.keep(toMesh(device, lampGeo(kind), false)));
          const lamps = meshEntity(lm, flatMat);
          lamps.enabled = false;
          car.addChild(lamps);
          // The bus's stop arm: a red paddle hinged on the left flank behind the cab, folded flat until the bus stops.
          let arm: pc.Entity | null = null;
          if (kind === 'bus') {
            arm = new pc.Entity('stop-arm');
            arm.setLocalPosition(-VEHICLES.bus.wid / 2 + 0.05, 1.75, -VEHICLES.bus.len / 2 + 1.7);
            const paddle = inkBox(0.05, 0.5, 0.5, RED, 0.025),
              bar = inkBox(0.06, 0.1, 0.36, 0xfff5f5, 0);
            paddle.setLocalPosition(0, 0, 0.3);
            bar.setLocalPosition(0, 0, 0.3);
            arm.addChild(paddle);
            arm.addChild(bar);
            car.addChild(arm);
          }
          root.addChild(car);
          return { root: car, kind, body, lamps, arm, yaw: NaN };
        }),
      ),
    );
    this.place(1);
  }

  protected showCarry(
    item: number,
    state: number,
    pid: number,
    x: number,
    z: number,
    y: number,
    cue: boolean,
  ): void {
    if (state === CARRY_ST.HOME) {
      this.removeLoad(item);
      return;
    }
    if (state === CARRY_ST.DONE) {
      // Delivered: it goes in a puff and a ring of stars where it was set down.
      const e = this.loads.get(item);
      if (cue && e) {
        const p = e.getPosition();
        this.d.fx.poof({ x: p.x, y: p.y, z: p.z }, 0xfff3d6, 8, 0.4);
        this.d.fx.burst({ x: p.x, y: p.y + 0.3, z: p.z }, 0xffd43b, 8, 4, 0.16, true, 0.6, 2);
      }
      this.removeLoad(item);
      return;
    }
    const key = carriedItem(this.L?.def.pickups[item]);
    let e = this.loads.get(item);
    if (!e) {
      let mesh = this.loadMeshes.get(key);
      if (!mesh) this.loadMeshes.set(key, (mesh = toMesh(device, pickupGeo(key))));
      e = meshEntity(mesh, toonMat, undefined, 'load-' + key);
      (this.root ?? app.root).addChild(e);
      this.loads.set(item, e);
    }
    e.enabled = true;
    if (state === CARRY_ST.DROPPED) {
      // On its side where it fell, at whatever angle it rolled to.
      const pin = key === 'coupling';
      e.setPosition(x, y + (pin ? 0.109 : 0.215), z);
      e.setEulerAngles(pin ? 87.24 : 90, (item * 57) % 360, 0);
      e.setLocalScale(1, 1, 1);
      if (cue) this.d.fx.poof({ x, y: y + 0.2, z }, 0xd8cfe8, 5, 0.32);
    }
  }
  protected showSwitch(index: number, state: number): void {
    const v = this.swViews[index];
    if (!v) return;
    v.flash = 1;
    const p = v.root.getPosition(),
      at = { x: p.x, y: p.y + 1.45, z: p.z };
    if (state === SPLIT_ST.LIVE) this.d.fx.burst(at, 0xffa53a, 6, 3.5, 0.13, true, 0.4, 2);
    else if (state === SPLIT_ST.BACK) this.d.fx.burst(at, 0xe8413c, 5, 3, 0.1, false, 0.4, 9);
    else if (state === SPLIT_ST.DONE) this.d.fx.burst(at, 0x51cf66, 9, 4.5, 0.16, true, 0.6, 1);
  }
  protected animateCar(c: CarView, e: Readonly<CarMotion>): void {
    const { moving, lit } = e;
    c.lamps.enabled = lit;
    if (c.arm) {
      c.arm.enabled = e.arm > 0.02;
      setRot(c.arm, 0, (-e.arm * Math.PI) / 2, 0);
    }
    // The engine's shudder while it runs, the nose dipping as it brakes and lifting as it pulls away.
    setRot(c.body, e.dip * 0.022, 0, moving ? Math.sin(e.t * 31) * 0.0025 : 0);
    c.body.setLocalPosition(0, moving ? Math.abs(Math.sin(e.t * 17)) * 0.012 : 0, 0);
  }
  /** Once a frame, after the remotes: ease the vehicles along, keep held items on their carriers, work the switches and the delivery marking. */
  update(dt: number, f: Ch5Frame): void {
    const t = this.advance(dt);
    this.stepThings(dt, t);
    for (const [id, it] of this.items) {
      const e = this.loads.get(id);
      if (!e || it.state !== CARRY_ST.HELD) continue;
      if (it.pid === f.myId) {
        // Yours: on your left shoulder, a load at the edge of the view that sways as you walk. Not across a scope.
        // Fixed to the view (the world camera's own frame), so it sits at the left edge at any pitch: half size, its side
        // and yellow band toward you, well clear of the crosshair and the sidearm. Without a camera, where it was: by your shoulder.
        const sway = Math.sin(t * 6.5) * 0.008,
          cam = (this.cam ??=
            app.systems.camera!.cameras.find((q) => q.layers.includes(WORLD))?.entity ?? null);
        e.enabled = !this.scoped;
        e.setLocalScale(0.5, 0.5, 0.5);
        if (cam) {
          const p = cam.getPosition(),
            fw = cam.forward,
            rt = cam.right,
            up = cam.up,
            k = Math.tan((cam.camera!.fov * Math.PI) / 360) * cam.camera!.aspectRatio;
          // 0.7 m out; sideways to 88% of the half-width of the view at that depth (whatever the screen's shape), a little below the middle.
          const dz = 0.7,
            dx = -dz * k * 0.88,
            dy = -dz * 0.12 + sway;
          e.setPosition(
            p.x + fw.x * dz + rt.x * dx + up.x * dy,
            p.y + fw.y * dz + rt.y * dx + up.y * dy,
            p.z + fw.z * dz + rt.z * dx + up.z * dy,
          );
          e.setRotation(cam.getRotation());
          e.rotateLocal(-12, 0, 14);
        } else {
          const s = Math.sin(f.yaw),
            c = Math.cos(f.yaw);
          e.setPosition(
            f.x - s * 0.62 - c * 0.66,
            f.y + PLAYER.eye - 0.2 + sway,
            f.z - c * 0.62 + s * 0.66,
          );
          e.setEulerAngles(62, f.yaw * RAD + 25, 0);
        }
        continue;
      }
      // A teammate's: lying along their left shoulder under the raised arm (chibi.ts 'carry' pose).
      const m = this.d.mates.get(it.pid);
      e.enabled = !!m && m.chibi.root.enabled && m.chibi.group.enabled && m.near;
      e.setLocalScale(1, 1, 1);
      if (m && e.enabled) {
        if (carriedItem(this.L?.def.pickups[id]) === 'coupling') {
          // A pin is much narrower than a drum. Lay it along the shoulder
          // with the yellow eye forward, following the animated chibi.
          const root = m.chibi.root;
          root.getWorldTransform().transformPoint(m.chibi.couplingGrip(this.left), this.left);
          e.setPosition(this.left);
          e.setRotation(root.getRotation());
          e.rotateLocal(-82, 0, 0);
          continue;
        }
        // A wide drum rests across both shoulders behind the head.
        const s = Math.sin(m.ry),
          c = Math.cos(m.ry);
        e.setPosition(m.x + s * 0.2, m.y + 1.5, m.z + c * 0.2);
        e.setEulerAngles(0, m.ry * RAD, 90);
      }
    }
  }

  override clear(): void {
    for (const id of this.loads.keys()) this.removeLoad(id);
    super.clear();
  }
  dispose(): void {
    for (const e of this.loads.values()) e.destroy();
    this.loads.clear();
    this.swViews = [];
    this.area = null;
    this.root?.destroy();
    this.root = null;
    for (const m of this.meshes) m.destroy();
    this.meshes.length = 0;
    this.forgetLevel();
    this.L = null;
  }

  private keep(m: pc.Mesh): pc.Mesh {
    this.meshes.push(m);
    return m;
  }
  private removeLoad(item: number): void {
    const e = this.loads.get(item);
    if (e) {
      e.destroy();
      this.loads.delete(item);
    }
  }
  /** What the step in play puts in the world: a split's two switches, a carry's delivery area (rebuilt when the step changes). */
  private stepThings(dt: number, t: number): void {
    const L = this.L,
      root = this.root;
    if (!L || !root) return;
    const world = this.d.world(),
      si = world.L === L ? world.step : -1;
    if (this.changeStep(L, si)) {
      for (const v of this.swViews) v.root.destroy();
      this.swViews = [];
      this.area?.destroy();
      this.area = null;
      const s = L.def.steps[si];
      if (s?.kind === 'split' && s.pair) {
        s.pair.forEach((id, i) => {
          const p = L.def.pickups[id];
          if (!p) return;
          const e = new pc.Entity(`switch-${i}`),
            lever = new pc.Entity('lever');
          e.addChild(switchBatch().build(undefined, false, this.meshes));
          const handle = inkBox(0.07, 0.42, 0.07, 0xe8413c, 0.02),
            knob = inkBox(0.13, 0.13, 0.13, 0x2b2540, 0.02);
          handle.setLocalPosition(0, 0.21, 0);
          knob.setLocalPosition(0, 0.44, 0);
          lever.addChild(handle);
          lever.addChild(knob);
          lever.setLocalPosition(0.27, 1.2, 0);
          const lamp = meshEntity(this.lampMesh(), this.lampMat),
            tint = new Float32Array(LAMP.idle);
          lamp.setLocalPosition(0, 1.7, 0);
          lamp.setLocalScale(0.11, 0.11, 0.11);
          lamp.render!.meshInstances[0].setParameter('uTint', tint);
          e.addChild(lever);
          e.addChild(lamp);
          // Half a metre to one side of its pickup (whose arrow floats over the spot you hold E at), inside the same tile.
          const a = (id % 4) * (Math.PI / 2) + Math.PI / 4;
          e.setPosition(p.x + Math.cos(a) * 0.55, p.y, p.z + Math.sin(a) * 0.55);
          e.setEulerAngles(0, 90 - a * RAD, 0);
          root.addChild(e);
          this.swViews[i] = { id, root: e, lever, lamp, tint, a: -0.7, flash: 0 };
        });
      }
      const rects: Rect[] =
        s?.kind === 'carry' && s.area
          ? [s.area]
          : (s?.gates ?? []).filter((g) => g.carry !== undefined && g.area).map((g) => g.area!);
      areaAlpha = [];
      if (rects.length) {
        this.area = meshEntity(
          this.keep(toMesh(device, merge(rects.map((r) => areaGeo(L, r))), false, areaAlpha)),
          this.areaMat,
        );
        root.addChild(this.area);
      }
    }
    for (let i = 0; i < this.swViews.length; i++) {
      const v = this.swViews[i];
      if (!v) continue;
      const st = this.switches[i],
        down = st === SPLIT_ST.LIVE || st === SPLIT_ST.DONE;
      // The lever: up when idle, hauled down when thrown, and it springs back with a quiver.
      v.flash = Math.max(0, v.flash - dt * 3);
      v.a += ((down ? 0.9 : -0.7) - v.a) * Math.min(1, dt * 14);
      setRot(v.lever, 0, 0, -v.a + (st === SPLIT_ST.BACK ? Math.sin(t * 40) * 0.25 * v.flash : 0));
      // The lamp: red (waiting), amber and blinking faster as its time runs (live), green (both thrown).
      const c =
        st === SPLIT_ST.DONE
          ? LAMP.done
          : st === SPLIT_ST.LIVE
            ? (t * 5) % 1 < 0.6
              ? LAMP.live
              : LAMP.dim
            : (t * 1.2 + i * 0.5) % 1 < 0.75
              ? LAMP.idle
              : LAMP.dim;
      const w = v.flash * 0.7;
      v.tint[0] = c[0] + (1 - c[0]) * w;
      v.tint[1] = c[1] + (1 - c[1]) * w;
      v.tint[2] = c[2] + (1 - c[2]) * w;
    }
    if (this.area)
      this.area.render!.meshInstances[0].setParameter('uAlpha', 0.85 + Math.sin(t * 3) * 0.15);
  }
  private lampMeshMemo: pc.Mesh | null = null;
  private lampMesh(): pc.Mesh {
    return (this.lampMeshMemo ??= toMesh(device, make(orb)));
  }
}

/** Per-vertex opacity of the last `areaGeo` calls, in order (toMesh's `alpha`). */
let areaAlpha: number[] = [];
/**
 * The delivery area on the floor: a yellow-and-black hazard border, a pale fill, chevrons pointing in from each side.
 * Drawn 3 cm up, blended, so it reads on asphalt and on concrete alike.
 */
function areaGeo(L: Level, r: Rect): Geo {
  const T = 2,
    x0 = r.x0 * T,
    z0 = r.z0 * T,
    x1 = (r.x1 + 1) * T,
    z1 = (r.z1 + 1) * T,
    lv = r.lv ?? 0;
  const y = L.groundY((x0 + x1) / 2, lv * STOREY + 1, (z0 + z1) / 2) + 0.03;
  const parts: Geo[] = [];
  const quad = (
    ax: number,
    az: number,
    bx: number,
    bz: number,
    cx: number,
    cz: number,
    dx: number,
    dz: number,
    color: number,
    a: number,
  ) => {
    const c = rgb(color);
    parts.push({
      pos: [ax, y, az, bx, y, bz, cx, y, cz, dx, y, dz],
      nor: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      col: [...c, ...c, ...c, ...c],
      uv: [],
      idx: [0, 1, 2, 0, 2, 3],
    });
    for (let i = 0; i < 4; i++) areaAlpha.push(Math.round(a * 255));
  };
  quad(x0, z0, x1, z0, x1, z1, x0, z1, 0xff8a1a, 0.4);
  // The border: dashes of yellow and ink, 0.22 wide, all the way round.
  const W = 0.42,
    D = 0.6;
  const run = (ax: number, az: number, bx: number, bz: number, nx: number, nz: number) => {
    const len = Math.hypot(bx - ax, bz - az),
      n = Math.max(1, Math.round(len / D)),
      ux = (bx - ax) / len,
      uz = (bz - az) / len;
    for (let i = 0; i < n; i++) {
      const a = (i * len) / n,
        b = ((i + 1) * len) / n;
      quad(
        ax + ux * a,
        az + uz * a,
        ax + ux * b,
        az + uz * b,
        ax + ux * b + nx * W,
        az + uz * b + nz * W,
        ax + ux * a + nx * W,
        az + uz * a + nz * W,
        i % 2 ? 0x1a1226 : 0xffd43b,
        1,
      );
    }
  };
  run(x0, z0, x1, z0, 0, 1);
  run(x1, z0, x1, z1, -1, 0);
  run(x1, z1, x0, z1, 0, -1);
  run(x0, z1, x0, z0, 1, 0);
  // A drum-sized ring in the middle: put it here.
  const cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2,
    R = Math.min(0.8, (x1 - x0) / 4, (z1 - z0) / 4);
  for (let i = 0; i < 16; i++) {
    const a0 = (i / 16) * TAU,
      a1 = ((i + 1) / 16) * TAU;
    quad(
      cx + Math.cos(a0) * R,
      cz + Math.sin(a0) * R,
      cx + Math.cos(a1) * R,
      cz + Math.sin(a1) * R,
      cx + Math.cos(a1) * (R + 0.26),
      cz + Math.sin(a1) * (R + 0.26),
      cx + Math.cos(a0) * (R + 0.26),
      cz + Math.sin(a0) * (R + 0.26),
      i % 2 ? 0xffd43b : 0x1a1226,
      1,
    );
  }
  return merge(parts);
}
