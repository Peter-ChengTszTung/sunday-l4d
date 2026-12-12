// An authored lens and blocking for each actual map. Drawn in the same
// WebGL2 scene as play, with no second renderer, prerender or saved frame.
import type { Entity, Quat } from 'playcanvas';
import { Chibi, survivorLook, zombieLook } from '../../chibi';
import { quatYXZ } from '../../geo';
import { app, setTorch, setMateTorches } from '../../gfx';
import { focusTitle } from '../lens';
import { comfort } from '../../gfxsettings';
import type { FX } from '../../fx';
import type { Level } from '../../../../shared/level';

const { sin, cos, min, max, tan, atan, PI } = Math;
const deg = PI / 180;
interface Camera {
  x: number;
  y: number;
  z: number;
  fx: number;
  fy: number;
  fz: number;
  rot: Quat;
}
type Mark = readonly [side: number, depth: number, turn: number];
type Frame = readonly [
  x: number,
  ground: number,
  z: number,
  bearing: number,
  tilt: number,
  light: number,
  ...actors: Mark[],
];
const shots: Frame[] = [
  [23, 0, 103, 197, 2.1, 0xff822f, [0.347, 6.84, 173], [-0.246, 9.74, 201], [-1.5, 11.8, 80]],
  [79, 8.4, 39, 87, 0.2, 0x73dbf9, [0.552, 6.9, 207], [-1.52, 11.7, 106], [1.154, 14.7, 182]],
  [55, 0, 311, -100, 0.96, 0xff934d, [-0.463, 6.58, 161], [-2.17, 12.84, 209]],
  [237, 0, 63, -105, 2.86, 0xffb950, [0.12, 11.18, 141], [1.54, 13.16, 235], [3.39, 10.4, 151]],
  [77, 4.2, 91, 107, 1.09, 0xff6232, [0.64, 4.58, 182], [-2.71, 11.76, 198]],
  [111, 0, 263, -149, 0.32, 0xff9154, [1.04, 7.7, 196], [2.81, 10.45, 144], [-2.79, 14.42, 129]],
  [239, 4.2, 53, -95, 0.62, 0xa8e1f2, [0.73, 8.9, 141], [-2.18, 11.7, 185], [2.27, 14.6, 174]],
  [493, 4.2, 89, 150, 4.33, 0xff7036, [0.65, 8.12, 187], [2.32, 11.38, 136], [-2.81, 16.13, 91]],
];
export class TitleScene {
  private cast: Chibi[] = [];
  private anchor = { x: 0, y: 0, z: 0 };
  private clock = 0;
  private previous = -1;
  private enter() {
    setTorch(false, 0, 0, 0, 0, 0, -1);
    setMateTorches([]);
    for (let i = 0; i < 4; i++) {
      const role = new Chibi(i ? zombieLook(0, i) : survivorLook(0), false, i > 1);
      role.manner(i + 17);
      role.group.name = 'Title ' + i;
      this.cast.push(role);
      app.root.addChild(role.group);
    }
  }
  leave() {
    focusTitle(0);
    for (const actor of this.cast) actor.dispose();
    this.cast.length = 0;
    this.previous = -1;
  }
  // Absolute eye position, with a few centimetres of slow parallax.
  view(ch: number, level: Level, dt: number, camera: Entity, cam: Camera, fx: FX) {
    if (!this.cast.length) this.enter();
    if (ch !== this.previous) {
      this.previous = ch;
      this.clock = 0;
    }
    const [x, h, z, bearing, tilt, rim, ...actors] = shots[ch] ?? shots[0];
    const t = (this.clock += dt * comfort.motion);
    const aspect = app.graphicsDevice.width / app.graphicsDevice.height;
    const angle = bearing * deg;
    const sideX = cos(angle),
      sideZ = -sin(angle),
      frontX = sideZ,
      frontZ = -sideX;
    const mark = (side: number, d: number, ground: number) => {
      this.anchor.x = x + side * sideX + d * frontX;
      this.anchor.z = z + side * sideZ + d * frontZ;
      this.anchor.y = h + ground;
      return this.anchor;
    };
    const portrait = aspect < 0.94;
    const eye = mark(
      0.052 * sin(t * 0.21),
      0.045 * sin(t * 0.126),
      (portrait ? 1.058 : 1.124) + 0.009 * sin(t * 0.27),
    );
    cam.x = eye.x;
    cam.y = eye.y;
    cam.z = eye.z;
    const yaw = angle + 0.017 * sin(t * 0.214);
    const pitch = deg * tilt + 0.004 * sin(t * 0.136);
    const fov = min(42 * deg, 2 * atan(0.71 / max(0.01, aspect)));
    camera.camera!.fov = fov / deg;
    quatYXZ(pitch, yaw, 0, cam.rot);
    cam.fx = -sin(yaw) * cos(pitch);
    cam.fz = -cos(yaw) * cos(pitch);
    cam.fy = sin(pitch);
    const distance = ((portrait ? 1.123 : 0.952) * tan(21 * deg)) / tan(fov / 2);
    focusTitle(distance);
    const bias = portrait ? 0.763 : 0.512;
    const fore = bias * distance * tan(fov / 2) * aspect;
    const lead = this.cast[0];
    const focus = mark(fore, distance, 0);
    lead.group.setPosition(focus.x, focus.y, focus.z);
    lead.group.setEulerAngles(0, bearing + (portrait ? 49 : 24), 0);
    lead.animate('idle', t, dt);
    // A warm source off the left shoulder and an opposing broad sky fill.
    const key = fx.air.light;
    key.add(mark(fore - 0.847, distance + 0.68, 1.779), 4.13, 4.37, 0.331, rim, -1);
    key.add(mark(fore + 0.737, distance + 0.67, 1.97), 2.36, 3.17, 0.61, 0x63b4ff, -1);
    for (let i = 1; i < this.cast.length; i++) {
      const markInScene = actors[i - 1],
        body = this.cast[i];
      body.visible = !!markInScene;
      if (!markInScene) continue;
      const [side, depth, yaw] = markInScene;
      const p = mark(side, depth, 0);
      const ground = level.floorBelow(p.x, p.y + 0.57, p.z);
      body.group.setPosition(p.x, ground, p.z);
      body.group.setEulerAngles(0, bearing + yaw, 0);
      body.animate(i === 2 ? 'doze' : 'idle', 0.81 * t + i, dt);
    }
  }
}
