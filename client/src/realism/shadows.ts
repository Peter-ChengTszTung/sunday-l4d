// A depth-only shader pass over the same bounded mesh instances as the
// scene. This reuses its pose textures, frame selection, streaming and PVS.
// The light cameras never enter the World layer or participate in aiming.
import * as pc from 'playcanvas';
import type { DisplayProfile } from '../render-options';
import { shadowSize } from '../quality-levels';
import type { Luminaire } from './gridlights';

export const shadowCode = /* glsl */ `
  uniform highp sampler2DShadow uKeyDepth;
  uniform highp sampler2DShadow uPoolDepth;
  uniform highp sampler2DShadow uBeamDepth;
  uniform mat4 uKeyClip;
  uniform mat4 uPoolClip;
  uniform mat4 uBeamClip;
  uniform vec4 uShadowStep;
  uniform vec3 uPoolOrigin;
  // The hardware compares four depths at each tap. Blend to the baked
  // visibility outside the region of fine shadows, including at far clip.
  float visibility(highp sampler2DShadow depth,mat4 proj,vec3 p,float pixel,float bias){
    vec4 ph=proj*vec4(p,1.);
    vec3 ndc=ph.xyz/max(.0001,ph.w);
    float edge=max(abs(ndc.x),abs(ndc.y));
    if(ph.w<=0.||edge>1.||abs(ndc.z)>=1.)return 1.;
    vec3 at=ndc*.5+.5;
    at.z-=bias;
    vec2 t=vec2(.89,.37)*pixel;
    vec3 a=vec3(t,0.);
    vec3 b=vec3(t.y,-t.x,0.);
    float result=.25*(texture(depth,at+a)+texture(depth,at-a)+texture(depth,at+b)+texture(depth,at-b));
    return mix(result,1.,smoothstep(.78,.99,edge));
  }`;

/** Each target lasts as long as the viewing camera. */
function caster(
  app: pc.Application,
  layer: number,
  name: string,
  size: number,
  ortho: boolean,
  priority: number,
) {
  const d = app.graphicsDevice,
    scope = d.scope;
  const ent = new pc.Entity(name + ' visibility');
  const map = new pc.Texture(d, {
    name: name + ' shadow',
    width: size,
    height: size,
    format: pc.PIXELFORMAT_DEPTH,
    compareOnRead: true,
    compareFunc: pc.FUNC_LESSEQUAL,
    minFilter: pc.FILTER_LINEAR,
    magFilter: pc.FILTER_LINEAR,
    mipmaps: false,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE,
    addressV: pc.ADDRESS_CLAMP_TO_EDGE,
  });
  const target = new pc.RenderTarget({ depthBuffer: map, depth: true, stencil: false });
  const pool = name === 'Pool';
  ent.addComponent('camera', {
    layers: [layer],
    priority,
    renderTarget: target,
    aspectRatioMode: pc.ASPECT_MANUAL,
    aspectRatio: 1,
    projection: ortho ? pc.PROJECTION_ORTHOGRAPHIC : pc.PROJECTION_PERSPECTIVE,
    orthoHeight: 29,
    nearClip: ortho ? 0.3 : pool ? 0.35 : 0.12,
    farClip: ortho ? 130 : pool ? 14 : 35,
    fov: pool ? 142 : 61,
    clearColorBuffer: false,
    clearDepthBuffer: true,
    clearStencilBuffer: false,
  });
  const camera = ent.camera!;
  camera.setShaderPass('occluder');
  ent.enabled = false;
  app.root.addChild(ent);
  const vp = new pc.Mat4(),
    inv = new pc.Mat4();
  const clip = scope.resolve('u' + name + 'Clip');
  clip.setValue(vp.data);
  scope.resolve('u' + name + 'Depth').setValue(map);
  return {
    ent,
    get size() {
      return map.width;
    },
    resize(n: number) {
      target.resize(n, n);
    },
    submit() {
      ent.enabled = true;
      inv.copy(ent.getWorldTransform()).invert();
      vp.mul2(camera.projectionMatrix, inv);
      clip.setValue(vp.data);
    },
    destroy() {
      ent.destroy();
      target.destroy();
      map.destroy();
    },
  };
}

export class Shadows {
  readonly layer: number;
  lamps: readonly Luminaire[] = [];
  constructor(
    private app: pc.Application,
    private profile: DisplayProfile,
  ) {
    const casters = new pc.Layer({ name: 'Occluders' });
    app.scene.layers.push(casters);
    this.layer = casters.id;
  }
  attach(view: pc.Entity, orbit?: () => number) {
    const app = this.app,
      d = app.graphicsDevice,
      scope = d.scope;
    const query = new URLSearchParams(location.search);
    const lite = matchMedia('(pointer: coarse)').matches || query.get('shadows') === 'low';
    const off = query.get('shadows') === '0';
    const size = Math.min(d.maxTextureSize, shadowSize[this.profile.value.shadows]);
    const key = caster(app, this.layer, 'Key', off ? 1 : lite ? 1024 : size, true, -5);
    const pool = caster(app, this.layer, 'Pool', off || lite ? 1 : size / 2, false, -4);
    const beam = caster(app, this.layer, 'Beam', off || lite ? 1 : size / 2, false, -3);
    // Preserve the light volumes, bias, caster policy and camera positions.
    // A texture resize only replaces the backing store, keeping all bindings.
    const stop = this.profile.onChange((q, prev) => {
      if (off || lite || q.shadows === prev.shadows) return;
      const n = Math.min(d.maxTextureSize, shadowSize[q.shadows]);
      key.resize(n);
      pool.resize(n / 2);
      beam.resize(n / 2);
    });
    const controls = new Float32Array(4),
      origin = new Float32Array(3);
    const params = scope.resolve('uShadowStep'),
      light = scope.resolve('uPoolOrigin');
    params.setValue(controls);
    light.setValue(origin);
    const sun = scope.resolve('uSunDir'),
      torch = scope.resolve('uTorchOn');
    const torchPos = scope.resolve('uTorchPos'),
      torchDir = scope.resolve('uTorchDir');
    const focus = new pc.Vec3(),
      position = new pc.Vec3(),
      target = new pc.Vec3(),
      dir = new pc.Vec3();
    const shift = new pc.Vec3();
    const snap = (axis: pc.Vec3) => {
      const spacing = (2 * key.ent.camera!.orthoHeight) / key.size,
        x = axis.dot(position);
      shift.addScaled(axis, Math.round(x / spacing) * spacing - x);
    };
    let last: Luminaire | null = null;
    const update = () => {
      if (off) return;
      const eye = view.getPosition(),
        forward = view.forward;
      const sd = sun.getValue();
      dir.set(sd[0], sd[1], sd[2]);
      // In Studio the target can be a handheld prop or a lighthouse.
      // Keep projection and receiver offset proportional to its orbit.
      const distance = orbit?.() ?? 10;
      const extent = orbit ? Math.max(0.461, Math.min(53, distance * 0.782)) : 29;
      if (orbit && key.ent.camera!.orthoHeight !== extent) key.ent.camera!.orthoHeight = extent;
      controls[3] = extent / 29;
      focus.copy(eye).addScaled(forward, distance);
      position.copy(focus).addScaled(dir, 65);
      key.ent.setPosition(position);
      key.ent.lookAt(focus);
      shift.set(0, 0, 0);
      snap(key.ent.right);
      snap(key.ent.up);
      key.ent.setPosition(position.add(shift));
      key.submit();
      controls[0] = 1 / key.size;
      if (!lite) {
        // Project the dominant fixture a few metres ahead. A retained lamp
        // wins near ties so its shadow remains still across a tiny head turn.
        let nearest: Luminaire | null = null;
        focus.copy(eye).addScaled(forward, 4.6);
        let best = 12 * 12;
        for (const lamp of this.lamps) {
          if (!lamp.pool) continue;
          const dy = eye.y - (lamp.y ?? 0);
          if (dy < -0.3 || dy > 4.9) continue;
          const dx = focus.x - lamp.x,
            dz = focus.z - lamp.z;
          const score = dx * dx + dz * dz - (lamp === last ? 4 : 0);
          if (score < best) {
            best = score;
            nearest = lamp;
          }
        }
        last = nearest;
        if (nearest) {
          origin[0] = nearest.x;
          origin[1] = (nearest.y ?? 0) + nearest.height;
          origin[2] = nearest.z;
          light.setValue(origin);
          pool.ent.setPosition(origin[0], origin[1], origin[2]);
          pool.ent.setEulerAngles(-90, 0, 0);
          pool.submit();
          controls[1] = 1 / pool.size;
        } else {
          pool.ent.enabled = false;
          controls[1] = 0;
        }
        if (torch.getValue()) {
          const o = torchPos.getValue(),
            a = torchDir.getValue();
          beam.ent.setPosition(o[0], o[1], o[2]);
          beam.ent.lookAt(target.set(o[0] + a[0], o[1] + a[1], o[2] + a[2]));
          beam.submit();
          controls[2] = 1 / beam.size;
        } else {
          beam.ent.enabled = false;
          controls[2] = 0;
        }
      }
      params.setValue(controls);
    };
    app.on('prerender', update);
    view.once('destroy', () => {
      stop();
      app.off('prerender', update);
      key.destroy();
      pool.destroy();
      beam.destroy();
    });
  }
}
