import { rendererDevice } from './graphics-device';
import { printLedger } from './realism/ledger';
// WebGL2 forward renderer. Legacy toon* exports keep the map and tool API
// stable. All solid surfaces share the linear model in realism/lighting.
import { leafOpacity } from './realism/leaf-opacity';
import { herbarium } from './realism/herbarium';
import { seaVS, seaFS } from './realism/current';
import { wind } from './realism/silva';
import { press } from './realism/press';
import * as pc from 'playcanvas';
import { bindTorches, MATE_TORCHES } from './torches';
export { MATE_TORCHES, type MateTorch } from './torches';
import { M } from './realism/forge';
import { walkerFinishes } from './realism/surface-runs';
import { B, BONES, LAYER, LID_LINE } from './realism/skeleton';
import { type Geo, box, make, merge, toMesh, quatXYZ, trs } from './geo';
import { cityMaterial } from './realism/city';
import { Shadows } from './realism/shadows';
import { residue, RESIDUE_SIZE } from './realism/residue';
import { makeLoam, LOAM_SIZE } from './realism/loam';
import { makeGrain, GRAIN_SIZE } from './realism/grain';
import { fogSource as FOG, surfaceShader } from './realism/lighting';
import { lampTable } from './realism/gridlights';

export const INK = 0x1a1226;
// When both cameras use the lens, only two full-screen triangles reach
// the browser's framebuffer. Their inputs have already been multisampled
// and resolved. A third 4x colour and depth pair here just repeats that
// work. Keep the engine's backbuffer policy on the direct-render paths
// and on Firefox, where some drivers require its capability blacklist.
const flags = new URLSearchParams(location.search);
const composite =
  !['0', 'low'].includes(flags.get('post') || '') &&
  flags.get('focus') !== '0' &&
  flags.get('resolve') !== 'full' &&
  (typeof matchMedia === 'undefined' || !matchMedia('(pointer: coarse)').matches) &&
  pc.platform.browserName !== 'firefox';
export const renderer = rendererDevice('realistic', composite);
export const { app, device, quality } = renderer;
const anisoTextures = renderer.filtered;
export const WORLD = app.scene.layers.getLayerByName('World')!.id;
export const shadows = new Shadows(app, quality);
export const CAST = shadows.layer;
export const VM = renderer.viewmodel();

/** The largest angle one screen pixel subtends for any active camera (radians). */
export function pixelAngle(): number {
  let a = 0;
  for (const c of app.systems.camera!.cameras)
    if (!c.layers.includes(CAST))
      a = Math.max(a, (2 * Math.tan((c.fov * Math.PI) / 360)) / Math.max(1, device.height));
  return a;
}

import { rgb, type V3 } from './colour';
export { rgb, type V3 };

// --------------------------------------------------------------- draw order
/**
 * The order of the opaque draws of a frame, top to bottom: what hides the most goes first, so the pixels
 * behind it are thrown out by the depth test before they are shaded (the GPU's time goes on pixels, not
 * triangles). A material is given its row with `drawAs`, and `draw`/`meshEntity` hand it on to the mesh
 * instance as the engine's `drawBucket`: the layers sort by SORTMODE_MATERIALMESH, which draws the HIGHER
 * bucket first, then the newer material, then the newer mesh (check with `npm run check:order`).
 *
 *   bucket      tie  what                                                             material
 *   PARTNER_DEPTH 253 < posed survivors with colour writes disabled                 partnerSurface
 *   STRUCTURE_DEPTH 252 < biased depth of static walls, paving and ceilings          shellSurface / floorSurface
 *   HORDE_DEPTH 251 < crowd cover with a positive depth bias and no colour writes    hordeSurface
 *   ITEM   250  <=   guns in hands, pick-up models, mounted guns (ink in the mesh)    toonInkMat
 *   SCENERY_DEPTH 241 < biased depth of instanced, opaque scenery only                scenerySurface
 *   SOLID  240  <=   walls, props, slab edges, stairs, clutter: the big occluders     toonMat / wallMat
 *   DOOR   230  <    doors                                                            a chapter's makeToon
 *   GOO_INK 220 <    the ink hull of a goo glob                                       outlineMat
 *   CHAR   210  <    survivors, and zombies drawn one by one                          toonPartsMat
 *   CHAR_INK 200 <   their ink hulls                                                  outlinePartsMat
 *   HORDE  190  <    the instanced horde                                              hordeToonMat
 *   HORDE_INK 180 <  its ink hulls                                                    hordeInkMat
 *   FLOOR  170  <    ground and upper floors (the anisotropic texture)                toonTexMat
 *   CEIL   160  <    ceilings                                                         ceilMat
 *   PANE   150  <    lit window panes and signs laid on the walls                     flatMat
 *   LINE   140  <    architecture ink strokes (beams)                                 inkLineMat
 *   HULL   130  <    ink hulls of props and clutter (back faces, inflated)            inkBack
 *         (127)      the engine's default: anything not given a row, and every blended draw
 *   PUFF   120  <    instanced lit blobs                                              toonInstMat
 *   SPARK  110  <    comic stars, tracers, ropes, the throw arc                       unlitInstMat, fx.ts
 *   WATER  100  <    water                                                            ground.ts
 *   GLOW    90  <    lamp bulbs and tubes                                             world.ts
 *   MARK    80  <    objective arrow and beacon, notes                                world.ts
 *   SKY     70  <    the skyline round the map                                        atmo.ts
 *   PIECE   65  <    set pieces (the lift's panel, the tram)                          setpieces.ts
 *   VM_DEPTH 61 <    the same foreground geometry, biased away, with writes to depth only
 *   VM_SOLID 60 <=   the first-person weapon and hands (their own layer)              toonVM
 *   VM_HULL 50  <    their ink hulls                                                  inkBackVM
 *
 * `tie`: what shows where two surfaces have the very same depth (strokes and hulls lying in a wall's
 * plane, a floor against a slab edge, a hand on a gun). "<=" rows test "less or equal": the later draw
 * wins. "<" rows test "less": the earlier draw wins. Before these buckets the frame ran the other way
 * (the engine's order alone: newest material first, so sky, hulls, strokes, ceilings, floors, characters,
 * guns, walls) with "less or equal" throughout; the rows from DOOR down are that order reversed, and a
 * reversed pair with "less" on the later one gives the same pixel as before, tie or no tie. So:
 *   - a new opaque material that may lie in the plane of something else goes in the row of what it is,
 *     never between ITEM and SOLID, and keeps "<";
 *   - two draws of one "<" row now settle a tie between themselves the other way round (first wins):
 *     fine for flat ink, and none of the other rows has two surfaces in one plane (check:order looks,
 *     in each chapter's still geometry and in the characters' parts). `toonMat` has thousands (trim on
 *     a wall) and `toonInkMat` some (a stripe on a gun): those two stay "<=" and in their old order.
 *     For the same reason the layers stay on SORTMODE_MATERIALMESH: sorted front to back, which of two
 *     wall meshes wins such a tie would change as the camera moves (and lower buckets would draw first);
 *   - DOOR is the one row moved out of line (doors were drawn first of all, they now come straight after
 *     the walls they close): a door still loses a tie to a wall, and now wins one against the rows below.
 *     A closed door has no surface in the plane of anything in those rows (check:order looks).
 * Blended draws are sorted back to front by the engine and must stay on the default bucket.
 */
export const DRAW = {
  PARTNER_DEPTH: 253,
  STRUCTURE_DEPTH: 252,
  HORDE_DEPTH: 251,
  ITEM: 250,
  SCENERY_DEPTH: 241,
  SOLID: 240,
  DOOR: 230,
  GOO_INK: 220,
  CHAR: 210,
  CHAR_INK: 200,
  HORDE: 190,
  HORDE_INK: 180,
  FLOOR: 170,
  CEIL: 160,
  PANE: 150,
  LINE: 140,
  HULL: 130,
  PUFF: 120,
  SPARK: 110,
  WATER: 100,
  GLOW: 90,
  MARK: 80,
  SKY: 70,
  PIECE: 65,
  VM_DEPTH: 61,
  VM_SOLID: 60,
  VM_HULL: 50,
} as const;
const drawRows = new WeakMap<pc.Material, number>();
/** Puts an opaque material in a row of the draw order (see `DRAW`), with the row's depth test. */
export function drawAs<M extends pc.Material>(bucket: number, m: M): M {
  drawRows.set(m, bucket);
  m.depthFunc =
    bucket === DRAW.ITEM || bucket === DRAW.SOLID || bucket === DRAW.VM_SOLID
      ? pc.FUNC_LESSEQUAL
      : pc.FUNC_LESS;
  return m;
}
/** A mesh instance in its material's row of the draw order: use this rather than `new pc.MeshInstance`. */
export function draw(mesh: pc.Mesh, material: pc.Material): pc.MeshInstance {
  const mi = new pc.MeshInstance(mesh, material),
    bucket = drawRows.get(material);
  if (bucket !== undefined) mi.drawBucket = bucket;
  return mi;
}

// ------------------------------------------------------------------ shaders
const ATTR = {
  aPosition: pc.SEMANTIC_POSITION,
  aNormal: pc.SEMANTIC_NORMAL,
  aColor: pc.SEMANTIC_COLOR,
};
const ATTR_UV = { ...ATTR, aUv: pc.SEMANTIC_TEXCOORD0 };
// One or two influences per vertex. The primary joint is in vertex alpha.
// TEXCOORD0 carries the offset into the second joint's rest frame, its index,
// the weight and the material number. All unused influences cost no fetch.
const SKIN_ATTR = { ...ATTR, aSkin: pc.SEMANTIC_TEXCOORD0 };
export const CHIBI_PARTS = BONES;
export const SURVIVOR_PARTS = BONES;
// `horde`: the instanced form (see horde.ts). The rows come from one texel row of the pose texture `uPose`
// (three texels a part, the row index riding in aN0.w) instead of a uniform array; the maths is the same text.
const PARTS = (horde = false) => {
  const a = horde ? 'hParts' : 'uParts';
  return /* glsl */ `
  ${
    horde
      ? `uniform highp sampler2D uPose; vec4 hParts[3];
  int partIndex(int j) {
    ivec2 at = ivec2(j*3, int(aN0.w + 0.5));
    hParts[0] = texelFetch(uPose, at, 0); hParts[1] = texelFetch(uPose, at + ivec2(1, 0), 0); hParts[2] = texelFetch(uPose, at + ivec2(2, 0), 0);
    return 0;
  }`
      : `uniform vec4 uParts[${SURVIVOR_PARTS * 3}];
  int partIndex(int j) {return j*3;}`
  }
  int jointCode(){return int(aColor.a * 255.0 + 0.5);}
  int primaryJoint(){return jointCode() & 31;}
  vec3 partPos(int i, vec3 p) { vec4 q = vec4(p, 1.0); return vec3(dot(${a}[i], q), dot(${a}[i + 1], q), dot(${a}[i + 2], q)); }
  vec3 partNormal(int i, vec3 n) {
    vec3 a = vec3(${a}[i].x, ${a}[i + 1].x, ${a}[i + 2].x), b = vec3(${a}[i].y, ${a}[i + 1].y, ${a}[i + 2].y), c = vec3(${a}[i].z, ${a}[i + 1].z, ${a}[i + 2].z);
    return cross(b, c) * n.x + cross(c, a) * n.y + cross(a, b) * n.z;
  }`;
};
// Per-instance model matrix (four columns) and normal matrix (three columns; aN0.w = pose texture row) of a horde draw.
const HORDE_VS = /* glsl */ `attribute vec4 aI0; attribute vec4 aI1; attribute vec4 aI2; attribute vec4 aI3; attribute vec4 aN0; attribute vec4 aN1; attribute vec4 aN2;`;
// `ink`: vertices whose colour alpha is 0 are an ink hull baked into the same mesh (see toonInkMat).
// Keep world to view separate from projection. With world coordinates
// approaching a kilometre, pre-multiplying folds large translations into
// both depth and W. Their rounded results can put a wall in front of its
// own text or decals as the eye turns. Do the cancellation in metres.
// `inst`: hardware-instanced (see INST_FORMAT): the model matrix and tint come per instance, not as uniforms.
// Instances are scaled uniformly, so the model matrix's upper 3x3 serves for normals.
const INST_VS = /* glsl */ `attribute vec4 aI0; attribute vec4 aI1; attribute vec4 aI2; attribute vec4 aI3; attribute vec4 aITint; varying vec3 vTint;`;
/**
 * Particles close to the eye (fx.ts): each instance is shrunk about its own centre, in the vertex shader, so it
 * never covers more than a set share of the screen. They are opaque but drawn after the world (rows PUFF and
 * SPARK), so every pixel of one is shaded a second time, and a puff at arm's length used to fill the frame.
 * `uNear` = (cap, fade start, 1 / fade length): the instance's radius is held to `cap` x its distance from the
 * eye (cap = the tangent of the largest angular radius, near enough), and it shrinks to nothing between
 * `fade start + fade length` and `fade start` metres. Needs a unit-radius mesh scaled uniformly (the instance's
 * radius is read off the matrix's first column). Beyond `radius / cap` metres nothing changes.
 */
const NEAR_VS = /* glsl */ `uniform vec3 view_position; uniform vec3 uNear;
  vec3 nearShrink(vec3 w, vec3 c, float r) {
    float d = distance(c, view_position);
    float k = min(min(1.0, uNear.x * d / max(r, 0.0001)), clamp((d - uNear.y) * uNear.z, 0.0, 1.0));
    return c + (w - c) * k;
  }`;
/** `uNear` for the lit puffs and for the comic stars (whose blast flash is meant to be huge), and the value that turns it off. */
export const NEAR_PUFF = [0.3, 0.15, 1 / 0.35],
  NEAR_SPARK = [0.75, 0.1, 1 / 0.2],
  NEAR_OFF = [1e6, -1, 1];

const toonVS = (
  uv: boolean,
  parts = false,
  ink = false,
  inst = false,
  horde = false,
  scenery = false,
  guide = false,
  foliage = false,
) => /* glsl */ `
  attribute vec3 aPosition; attribute vec3 aNormal; attribute vec4 aColor; ${uv ? 'attribute vec2 aUv; varying vec2 vUv;' : ''}
  uniform mat4 matrix_model; uniform mat4 matrix_view; uniform mat4 matrix_projection; uniform mat3 matrix_normal;
  varying vec3 vN;
  #ifdef COVERED_GROUND
    centroid varying vec2 vFootprint;
  #endif
  varying vec3 vW; varying vec3 vC; varying vec3 vBind; varying vec3 vBindNormal; flat varying float vSurface;
  ${parts ? 'attribute vec4 aSkin; flat varying vec3 vWear;' : ''}
  ${parts && !horde ? 'uniform float uCondition; uniform float uIdentity;' : ''}
  ${foliage ? 'uniform float uTime; uniform vec3 uTorchPos; varying vec2 vRoot;' : ''}
  ${guide ? 'uniform vec4 uSlide;' : ''}
  ${scenery ? 'uniform float uTime; varying vec3 vModelView; varying vec2 vLot;' : ''}
  ${horde ? HORDE_VS : ''} ${parts ? PARTS(horde) : ''} ${inst ? INST_VS + NEAR_VS : ''}
  void main(void) {
    ${
      parts
        ? `vWear=vec3(${horde ? 'aN2.w' : 'uCondition'},float(primaryJoint()),${horde ? 'max(-aN1.w,aN1.w-1.)' : 'uIdentity'});
        int pi = partIndex(primaryJoint());
    vec3 p = partPos(pi, aPosition), nrm = partNormal(pi, aNormal);
    float influence = 2.0 * fract(aSkin.w);
    if (influence>0.) {
      int si = partIndex(int(mod(floor(aSkin.w),32.)));
      p = mix(p,partPos(si,aPosition + aSkin.xyz),influence);
      nrm = mix(nrm,partNormal(si,aNormal),influence);
    }`
        : 'vec3 p = aPosition, nrm = aNormal;'
    }
    ${horde ? 'if(aN1.w>.5 && p.y<.031) p.y=.003+.028*exp((p.y-.031)/.028);' : ''}
    ${inst ? 'mat4 model = mat4(aI0, aI1, aI2, aI3); mat3 nmat = mat3(model); vTint = aITint.rgb;' : horde ? 'mat4 model = mat4(aI0, aI1, aI2, aI3); mat3 nmat = mat3(aN0.xyz, aN1.xyz, aN2.xyz);' : 'mat4 model = matrix_model; mat3 nmat = matrix_normal;'}
    ${
      scenery
        ? `nmat=transpose(inverse(nmat));
    float home=-aITint.w-1.;
    vLot=home>=0. ? vec2(floor(home/4096.),mod(home,4096.))/4096. : fract(aI3.xz*vec2(.2381,.7761));
    vModelView=transpose(nmat)*(view_position-aI3.xyz)-p;
    float slot=floor(aColor.a*255.+.5);
    if (slot!=11.&&slot!=57.&&slot!=58.&&slot!=59.&&slot!=62.&&slot!=83.&&slot!=84.&&slot!=88.&&slot!=90.&&slot!=92.) vTint=vec3(1.);
    // A rotor's swept circle fits inside the static shroud and grid.
    // The depth passes use this same source and clock.
    if(slot==81.||slot==82.) {
      float x=slot==82.?sign(p.x)*.438:0.;
      float rate=2.27+3.7*vLot.x+.36*x;
      float a=uTime*rate+4.63*vLot.y;
      mat2 rotor=mat2(cos(a),sin(a),-sin(a),cos(a));
      p.xz=rotor*vec2(p.x-x,p.z)+vec2(x,0);
      nrm.xz=rotor*nrm.xz;
    }
    if(slot==109.||slot==110.) {
      float t=uTime*(.883+.286*vLot.y)+38.56*vLot.x;
      p.y+=.0038*smoothstep(.046,.191,p.y)*sin(3.712*t);
      if(slot==110.){
        // A glance, hold and return. Rotate around the neck attachment
        // with an independent seed for each bird and both shadow passes.
        float sniff=sin(1.173*t)+.616*cos(2.671*t);
        float a=.656*clamp(sniff*3.19,-1.,1.)+.076*sin(5.34*t);
        mat2 neck=mat2(cos(a),sin(a),-sin(a),cos(a));
        vec2 root=vec2(0.,.126);
        p.xz=neck*(p.xz-root)+root;
        nrm.xz=neck*nrm.xz;
        p.y-=.008*pow(max(0.,sin(3.18*t)),7.);
      }
    }
    if(slot==${M.bunting}.) {
      // A stiff heading, softer bias and a wave falling to the cut edge.
      // Bend the normal with the surface in all colour and depth passes.
      float h=clamp(1.-p.y,0.,1.);
      float d=dot(aI3.xz,vec2(.82,.41));
      float t=uTime*3.68-.591*d;
      float wave=sin(.413*t+.22*sin(.9*t));
      float k=.58+.71*smoothstep(-.29,.92,wave);
      float a=5.33*p.x-3.69*h+t;
      float b=11.81*h+4.68*p.x-2.78*t+vLot.x*11.;
      float sway=dot(normalize(aI2.xz),vec2(.914,.405))*.194;
      float lift=sway+.089*sin(a)+.026*sin(b);
      p.z+=k*h*lift;
      p.x+=.03*h*k*cos(.71*t);
      p.y+=.37*h*k*lift*lift;
      vec2 slope=vec2(h*(.474*cos(a)+.122*cos(b)),
         -lift+h*(.328*cos(a)-.307*cos(b)));
      nrm.xy-=nrm.z*k*slope;
    }
    // Footings stay pinned while the fly and scalloped valance lift.
    if(slot==84.||slot==85.) {
      float t=uTime*1.81+vLot.x*31.;
      float wave=sin(2.61*p.x+3.13*p.z-t+1.4*p.y);
      float ripple=sin(5.3*p.y-3.99*p.x-.73*t);
      float gust=(wave*.014+.011*ripple)*smoothstep(.036,.32,p.y);
      p.xz+=vec2(1.,-.51)*gust;
      p.y+=.32*gust;
    }
    // Garment and blanket share one ribcage rise with a shorter inhale.
    if (slot==59.||slot==60.) {
      float lift=smoothstep(.081,.272,p.y)*(1.-smoothstep(.09,.494,abs(p.z+.218)));
      float breath=uTime*(1.44+.341*vLot.y)+13.62*vLot.x;
      p.y+=.0061*(sin(breath)-.217*cos(2.*breath))*lift;
    }`
        : ''
    }
    ${
      guide
        ? `// Local-space door tracks. Closed bounds contain the full travel.
    // Stop at the cassette before crossing a storey, keeping the slat
    // pitch and handle dimensions constant throughout the animation.
    if(uSlide.x==1.){
      p.y+=uSlide.y*uSlide.z;
      float turn=max(0.,p.y-uSlide.z+.298);
      if(turn>0.){
        float a=min(turn/.157,1.57);
        mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
        p.yz=vec2(uSlide.z-.298,.147)+rot*vec2(0.,p.z-.147);
        nrm.yz=rot*nrm.yz;
      }
    }else if(uSlide.x==2.){
      p.x=clamp(p.x+sign(p.x)*uSlide.y*uSlide.w,-uSlide.w,uSlide.w);
    }else if(uSlide.x==3.){
      p.y=max(-.023,p.y-uSlide.y*(uSlide.z+.034));
    }`
        : ''
    }
    ${
      parts && !horde
        ? `// When a survivor blinks the upper edge seats into the curved
    // lower lid. Keep a little thickness at the lash line, independent
    // of the vertically collapsing aperture. Uniform actors only.
    float seat=0.;
    bool globe=primaryJoint()==${B.lid};
    bool rim=influence>0. && int(mod(floor(aSkin.w),32.))==${B.lid};
    if(globe || rim){
      float closed=clamp(1.-uParts[${B.gaze * 3 + 1}].y,0.,1.);
      float u=(abs(aPosition.x)-.0297)/.0151;
      seat=closed*(.00193*u*u+.00076*u-.000948);
      float hair=step(abs(floor(aSkin.w/32.)-${M.hair}.),.25);
      float thick=closed*hair*.00051;
      vec3 offset=vec3(0.,seat+thick*aNormal.y,-thick-.000367*closed*float(rim));
      int head=partIndex(${B.head});
      p+=(partPos(head,offset)-partPos(head,vec3(0.)))*(globe?1.:influence);
    }`
        : ''
    }
    vec4 w = model * vec4(p, 1.0); ${inst ? 'w.xyz = nearShrink(w.xyz, aI3.xyz, length(aI0.xyz));' : ''}
    ${foliage ? 'vRoot=aI3.xz;float slot=floor(aColor.a*255.+.5); nmat=transpose(inverse(nmat));' + wind : ''}
    vW = w.xyz; vN = normalize(nmat * nrm); vC = aColor.rgb; ${uv ? 'vUv = aUv;' : ''} vBind=aPosition; vBindNormal=aNormal; vSurface=${parts ? 'floor(aSkin.w / 32.0)' : 'aColor.a*255.0'};
    ${
      parts
        ? `if(vSurface==${M.cornea}.||vSurface==${M.clouded}.){
      // Unclipped millimetre centre from the generator. The signed
      // displacement and pupil radius ride the existing pose texture.
      // The lid contracts but the eye behind it keeps its diameter.
      // Save its up vector before the optical fetch changes hParts.
      vec3 lid=normalize(partPos(pi,vec3(0.,1.,0.))-partPos(pi,vec3(0.)));
      int gi=partIndex(${B.gaze});
      vec3 move=partPos(gi,vec3(0.));
      float opening=partPos(gi,vec3(0.,1.,0.)).y-move.y;
      vec2 wet=vec2(aPosition.x,mix(${LID_LINE},aPosition.y,opening)+.047${horde ? '' : '+seat'});
      vBind=vec3(wet-aSkin.xy*.001-move.xy,aSkin.z);
      // Undo the normal stretch on the globe as the visible slit narrows.
      vN=normalize(nmat*(nrm+lid*((opening-1.)*dot(lid,nrm))));
      vBindNormal=vec3(move.z,sign(aSkin.x),1.+opening);
    }`
        : ''
    }
    gl_Position = matrix_projection * (matrix_view * w);
    #ifdef COVERED_GROUND
      vFootprint=w.xz;
    #endif
    ${
      parts
        ? `// All vertices in a removable piece share a code. Collapse a
    // complete primitive in clip space, including its shadow and prepass.
    int layer=jointCode()>>5;
    if(layer>0&&vWear.z>.5){
      int seed=int(vWear.z);
      int lot=seed^(seed>>8)^(seed>>15);
      bool hide=(layer==${LAYER.headgear}&&(lot&7)<4)||
                (layer==${LAYER.belonging}&&((lot>>4)&7)<5)||
                (layer==${LAYER.fringe}&&((lot>>8)&7)<3)||
                (layer==${LAYER.locks}&&((lot>>11)&7)<2);
      if(hide)gl_Position=vec4(2.,2.,2.,1.);
    }`
        : ''
    }
  }`;
const toonFS = (uv: boolean, ink = false, inst = false, character = false) =>
  surfaceShader(MATE_TORCHES, { uv, equipment: ink, inst, actor: character });
// `near`: instances shrink close to the eye (see NEAR_VS). `va`: the vertex colour's alpha is the vertex's opacity.
const unlitVS = (uv: boolean, inst = false, near = false, va = false) => /* glsl */ `
  attribute vec3 aPosition; attribute vec4 aColor; ${uv ? 'attribute vec2 aUv; varying vec2 vUv;' : ''}
  uniform mat4 matrix_model; uniform mat4 matrix_view; uniform mat4 matrix_projection;
  varying vec3 vW; varying vec3 vC; ${va ? 'varying float vA;' : ''} ${inst ? INST_VS : ''} ${near ? NEAR_VS : ''}
  void main(void) {
    ${inst ? 'mat4 model = mat4(aI0, aI1, aI2, aI3); vTint = aITint.rgb;' : 'mat4 model = matrix_model;'}
    vec4 w = model * vec4(aPosition, 1.0); ${near ? 'w.xyz = nearShrink(w.xyz, aI3.xyz, length(aI0.xyz));' : ''}
    vW = w.xyz; vC = aColor.rgb; ${va ? 'vA = aColor.a;' : ''} ${uv ? 'vUv = aUv;' : ''} gl_Position = matrix_projection * (matrix_view * w);
  }`;
const unlitFS = (uv: boolean, inst = false, va = false) => /* glsl */ `
  varying vec3 vW; varying vec3 vC; ${va ? 'varying float vA;' : ''} ${uv ? 'varying vec2 vUv; uniform sampler2D uTex;' : ''}
  ${inst ? 'varying vec3 vTint;' : 'uniform vec3 uTint;'} uniform float uAlpha;
  ${FOG}
  void main(void) {
    ${uv ? 'vec4 t = texture2D(uTex, vUv); if (t.a < 0.02) discard;' : 'vec4 t = vec4(1.0);'}
    gl_FragColor = vec4(fogged(vC * ${inst ? 'vTint' : 'uTint'} * t.rgb, vW), uAlpha * t.a${va ? ' * vA' : ''});
  }`;

const outlineVS = (parts = false, horde = false) => /* glsl */ `
  attribute vec3 aPosition; attribute vec3 aNormal; ${parts ? 'attribute vec4 aColor;' : ''}
  uniform mat4 matrix_model; uniform mat4 matrix_view; uniform mat4 matrix_projection; uniform float uThickness;
  varying vec3 vW;
  ${horde ? HORDE_VS : ''} ${parts ? PARTS(horde) : ''}
  void main(void) {
    vec3 p = aPosition + normalize(aNormal) * uThickness;
    ${parts ? 'p = partPos(partIndex(primaryJoint()), p);' : ''}
    vec4 w = ${horde ? 'mat4(aI0, aI1, aI2, aI3)' : 'matrix_model'} * vec4(p, 1.0); vW = w.xyz; gl_Position = matrix_projection * (matrix_view * w);
  }`;
const outlineFS = /* glsl */ `
  varying vec3 vW; uniform vec3 uTint;
  ${FOG}
  void main(void) { gl_FragColor = vec4(fogged(uTint, vW), 1.0); }`;

// Camera-facing additive halo. aNormal = (corner.x, corner.y, radius in metres).
const glowVS = /* glsl */ `
  attribute vec3 aPosition; attribute vec3 aNormal; attribute vec4 aColor;
  uniform mat4 matrix_model; uniform mat4 matrix_view; uniform mat4 matrix_projection;
  varying vec2 vQ; varying vec3 vC; varying vec3 vW;
  void main(void) {
    vec4 w = matrix_model * vec4(aPosition, 1.0); vW = w.xyz;
    vec4 v = matrix_view * w; v.xy += aNormal.xy * aNormal.z;
    vQ = aNormal.xy; vC = aColor.rgb; gl_Position = matrix_projection * v;
  }`;
const glowFS = /* glsl */ `
  varying vec2 vQ; varying vec3 vC; varying vec3 vW; uniform float uAlpha;
  uniform vec2 uFogRange; uniform vec3 view_position;
  void main(void) {
    float r = clamp(length(vQ), 0.0, 1.0), k = 1.0 - r;
    float f = clamp((distance(vW, view_position) - uFogRange.x) / (uFogRange.y - uFogRange.x), 0.0, 1.0);
    float a = k*k*(.17+.84*exp2(-r*r*23.0));
    gl_FragColor = vec4(vC * a * uAlpha * (1.0 - 0.8 * f), 1.0);
  }`;
export function makeGlow(alpha = 1): pc.ShaderMaterial {
  const m = new pc.ShaderMaterial({
    uniqueName: 'Glow',
    attributes: ATTR,
    vertexGLSL: glowVS,
    fragmentGLSL: glowFS,
  });
  m.setParameter('uAlpha', alpha);
  m.blendType = pc.BLEND_ADDITIVE;
  // Alpha stores the wet surface mask (and foreground coverage on the
  // second camera). A halo adds radiance, including zero at its corners.
  // Keep the surface under the billboard intact.
  m.alphaWrite = false;
  m.depthWrite = false;
  m.cull = pc.CULLFACE_NONE;
  m.update();
  return m;
}

export interface ToonOpts {
  firstPerson?: boolean;
  guide?: boolean;
  fog?: boolean | number;
  tex?: pc.Texture;
}
export function makeToon(o: ToonOpts = {}): pc.ShaderMaterial {
  const uv = !!o.tex;
  const m = new pc.ShaderMaterial({
    uniqueName: o.firstPerson ? 'FirstPerson' : o.guide ? 'SlidingLeaf' : uv ? 'ToonTex' : 'Toon',
    attributes: uv ? ATTR_UV : ATTR,
    vertexGLSL: 'invariant gl_Position;\n' + toonVS(uv, false, false, false, false, false, o.guide),
    fragmentGLSL: o.firstPerson
      ? '#define MATERIAL_HAND\n' + surfaceShader(MATE_TORCHES, { uv, group: 'firstPerson' })
      : toonFS(uv),
  });
  m.setParameter('uTint', [1, 1, 1]);
  m.setParameter('uFogOn', o.fog === false ? 0 : typeof o.fog === 'number' ? o.fog : 1);
  m.setParameter('uCeil', 0);
  if (o.firstPerson) {
    m.setParameter('uCondition', 0);
    m.setParameter('uHandSkin', rgb(0xb68667));
  }
  if (o.guide) m.setParameter('uSlide', [0, 0, 0, 0]);
  if (o.tex) m.setParameter('uTex', o.tex);
  m.update();
  return m;
}

export interface UnlitOpts {
  color?: number;
  alpha?: number;
  blend?: 'normal' | 'add';
  fog?: boolean | number;
  depthTest?: boolean;
  depthWrite?: boolean;
  cull?: 'back' | 'front' | 'none';
  tex?: pc.Texture;
  /** Each vertex's opacity comes from its colour's alpha (`toMesh`'s `alpha`), times `alpha`. */ vertexAlpha?: boolean;
}
export function makeUnlit(o: UnlitOpts = {}): pc.ShaderMaterial {
  const uv = !!o.tex;
  const attributes: Record<string, string> = {
    aPosition: pc.SEMANTIC_POSITION,
    aColor: pc.SEMANTIC_COLOR,
  };
  if (uv) attributes.aUv = pc.SEMANTIC_TEXCOORD0;
  const va = !!o.vertexAlpha;
  const m = new pc.ShaderMaterial({
    uniqueName: (uv ? 'UnlitTex' : 'Unlit') + (va ? 'VA' : ''),
    attributes,
    vertexGLSL: unlitVS(uv, false, false, va),
    fragmentGLSL: unlitFS(uv, false, va),
  });
  m.setParameter('uTint', rgb(o.color ?? 0xffffff));
  m.setParameter('uAlpha', o.alpha ?? 1);
  m.setParameter('uFogOn', o.fog === false ? 0 : typeof o.fog === 'number' ? o.fog : 1);
  if (o.tex) m.setParameter('uTex', o.tex);
  if (o.blend) {
    m.blendType = o.blend === 'add' ? pc.BLEND_ADDITIVE : pc.BLEND_NORMAL;
    if (o.blend === 'add') m.alphaWrite = false;
    m.depthWrite = false;
  }
  if (o.depthWrite !== undefined) m.depthWrite = o.depthWrite;
  if (o.depthTest === false) m.depthTest = false;
  m.cull =
    o.cull === 'none'
      ? pc.CULLFACE_NONE
      : o.cull === 'front'
        ? pc.CULLFACE_FRONT
        : pc.CULLFACE_BACK;
  m.update();
  return m;
}

/** Inverted hull pushed out along normals: the classic cartoon ink line. */
export function makeOutline(thickness: number, fog = true, parts = false): pc.ShaderMaterial {
  const attributes: Record<string, string> = {
    aPosition: pc.SEMANTIC_POSITION,
    aNormal: pc.SEMANTIC_NORMAL,
  };
  if (parts) attributes.aColor = pc.SEMANTIC_COLOR;
  const m = new pc.ShaderMaterial({
    uniqueName: parts ? 'OutlineParts' : 'Outline',
    attributes,
    vertexGLSL: outlineVS(parts),
    fragmentGLSL: outlineFS,
  });
  m.setParameter('uTint', rgb(INK));
  m.setParameter('uThickness', thickness);
  m.setParameter('uFogOn', fog ? 1 : 0);
  m.cull = pc.CULLFACE_FRONT;
  m.update();
  return m;
}

const INST_ATTR = {
  aI0: pc.SEMANTIC_ATTR11,
  aI1: pc.SEMANTIC_ATTR12,
  aI2: pc.SEMANTIC_ATTR13,
  aI3: pc.SEMANTIC_ATTR14,
  aITint: pc.SEMANTIC_ATTR15,
};

// Both passes use the same invariant position calculation, including
// animated parts. Bias the preliminary surface away by two depth units.
// The colour draws retain their normal depth tests and tie order.
function earlyDepth(
  bucket: number,
  uniqueName: string,
  attributes: Record<string, string>,
  vertexGLSL: string,
) {
  const m = new pc.ShaderMaterial({
    uniqueName,
    attributes,
    vertexGLSL,
    fragmentGLSL: 'void main(void){gl_FragColor=vec4(0.);}',
  });
  m.redWrite = m.greenWrite = m.blueWrite = m.alphaWrite = false;
  m.depthBias = 2;
  drawAs(bucket, m);
  m.update();
  return m;
}

// Instanced solid scenery keeps its individual baked paint slots. A colour
// replaces the enamel, dyed linen and hardwood slots, leaving trim and lights alone.
const sceneryVS = 'invariant gl_Position;\n' + toonVS(false, false, false, true, false, true);
const sceneryAttributes = { ...ATTR, ...INST_ATTR };
export const scenerySurface = earlyDepth(
  DRAW.SCENERY_DEPTH,
  'SceneryDepth',
  sceneryAttributes,
  sceneryVS,
);
scenerySurface.setParameter('uNear', NEAR_OFF);
export const sceneryMat = new pc.ShaderMaterial({
  uniqueName: 'Scenery',
  attributes: sceneryAttributes,
  vertexGLSL: sceneryVS,
  fragmentGLSL: surfaceShader(MATE_TORCHES, { inst: true, scenery: true }),
});
sceneryMat.setParameter('uFogOn', 1);
sceneryMat.setParameter('uCeil', 0);
sceneryMat.setParameter('uNear', NEAR_OFF);
sceneryMat.update();
drawAs(DRAW.SOLID, sceneryMat);

export const oceanMat = new pc.ShaderMaterial({
  uniqueName: 'Aquarium',
  attributes: { ...ATTR, ...INST_ATTR },
  vertexGLSL: seaVS,
  fragmentGLSL: seaFS,
});
oceanMat.setParameter('uFogOn', 1);
oceanMat.cull = pc.CULLFACE_NONE;
oceanMat.update();
drawAs(DRAW.SOLID, oceanMat);

export const foliageMat = new pc.ShaderMaterial({
  uniqueName: 'Canopy',
  attributes: { ...ATTR, ...INST_ATTR },
  vertexGLSL: toonVS(false, false, false, true, false, false, false, true),
  fragmentGLSL: surfaceShader(MATE_TORCHES, { inst: true, foliage: true }),
});
foliageMat.setParameter('uFogOn', 1);
foliageMat.setParameter('uCeil', 0);
foliageMat.setParameter('uNear', NEAR_OFF);
foliageMat.cull = pc.CULLFACE_NONE;
foliageMat.update();
drawAs(DRAW.SOLID, foliageMat);

// Architecture is generated first, before the solids that touch it.
// Keep the same tie order (newer material first, LESS_EQUAL) for walls
// and let the wall program omit finishes that never occur in arch.ts.
export const wallMat = drawAs(DRAW.SOLID, makeToon());
if (flags.get('wallShader') !== 'all') wallMat.setDefine('ARCHITECTURE', true);
wallMat.update();
export const toonMat = drawAs(DRAW.SOLID, makeToon());

/**
 * Toon material for small models that carry their ink hull in the same mesh, so each is one draw: hull
 * vertices have colour alpha 0, are wound inside-out, and come out as flat fogged ink exactly like `inkBack`.
 * (Where a teammate's hand meets the gun at the same depth the gun shows: see `DRAW`.)
 */
export const toonInkMat = new pc.ShaderMaterial({
  uniqueName: 'ToonInk',
  attributes: ATTR,
  vertexGLSL: toonVS(false, false, true),
  fragmentGLSL: toonFS(false, true),
});
toonInkMat.setParameter('uTint', [1, 1, 1]);
toonInkMat.setParameter('uFogOn', 1);
toonInkMat.setParameter('uCeil', 0);
toonInkMat.setParameter('uInk', rgb(INK));
toonInkMat.update();
drawAs(DRAW.ITEM, toonInkMat);
export const toonVM = drawAs(DRAW.VM_SOLID, makeToon({ firstPerson: true, fog: false }));
export const handSurface = earlyDepth(
  DRAW.VM_DEPTH,
  'ForegroundDepth',
  ATTR,
  toonVM.shaderDesc!.vertexGLSL!,
);
export const outlineMat = drawAs(DRAW.GOO_INK, makeOutline(0.022));
/** Character materials: one merged mesh per chibi, limbs posed per instance via `uParts` (see chibi.ts). */
const partsVS = 'invariant gl_Position;\n' + toonVS(false, true);
function articulated(infected: boolean) {
  const m = new pc.ShaderMaterial({
    uniqueName: infected ? 'InfectedParts' : 'ToonParts',
    attributes: SKIN_ATTR,
    vertexGLSL: partsVS,
    fragmentGLSL: surfaceShader(MATE_TORCHES, {
      actor: true,
      group: infected ? 'infected' : 'survivor',
    }),
  });
  m.setParameter('uTint', [1, 1, 1]);
  m.setParameter('uCondition', 0);
  m.setParameter('uIdentity', 0);
  m.setParameter('uFogOn', 1);
  m.setParameter('uCeil', 0);
  m.update();
  return drawAs(DRAW.CHAR, m);
}
export const toonPartsMat = articulated(false);
// Solo infected in the title sequence and viewer use the regular palette.
// Combat uses the instanced shader below.
export const infectedPartsMat = articulated(true);
export const partnerSurface = earlyDepth(DRAW.PARTNER_DEPTH, 'PartnerDepth', SKIN_ATTR, partsVS);
partnerSurface.setParameter('uCondition', 0);
partnerSurface.setParameter('uIdentity', 0);
export const outlinePartsMat = drawAs(DRAW.CHAR_INK, makeOutline(0.022, true, true));
/**
 * The same two, drawn instanced for the zombie horde (see horde.ts): every zombie of one look in a single draw.
 * Per instance (HORDE_FORMAT): the model and normal matrices the engine would have set as uniforms, and the row
 * of the pose texture `uPose` (RGBA32F, POSE_TEXELS wide) that holds what `uParts` held.
 */
export const HORDE_FLOATS = 28;
export const HORDE_FORMAT = new pc.VertexFormat(device, [
  { semantic: pc.SEMANTIC_ATTR11, components: 4, type: pc.TYPE_FLOAT32 },
  { semantic: pc.SEMANTIC_ATTR12, components: 4, type: pc.TYPE_FLOAT32 },
  { semantic: pc.SEMANTIC_ATTR13, components: 4, type: pc.TYPE_FLOAT32 },
  { semantic: pc.SEMANTIC_ATTR14, components: 4, type: pc.TYPE_FLOAT32 },
  { semantic: pc.SEMANTIC_ATTR8, components: 4, type: pc.TYPE_FLOAT32 },
  { semantic: pc.SEMANTIC_ATTR9, components: 4, type: pc.TYPE_FLOAT32 },
  { semantic: pc.SEMANTIC_ATTR10, components: 4, type: pc.TYPE_FLOAT32 },
]);
export const POSE_TEXELS = CHIBI_PARTS * 3;
const HORDE_ATTR = {
  aI0: pc.SEMANTIC_ATTR11,
  aI1: pc.SEMANTIC_ATTR12,
  aI2: pc.SEMANTIC_ATTR13,
  aI3: pc.SEMANTIC_ATTR14,
  aN0: pc.SEMANTIC_ATTR8,
  aN1: pc.SEMANTIC_ATTR9,
  aN2: pc.SEMANTIC_ATTR10,
};
const hordeVS = 'invariant gl_Position;\n' + toonVS(false, true, false, false, true);
// Position math is invariant across the colour and depth programs. A
// depth-only draw rejects hidden fragments before skin, wound, cloth,
// weather, light and shadow evaluation in the expensive material.
export const hordeSurface = earlyDepth(
  DRAW.HORDE_DEPTH,
  'HordeDepth',
  { ...SKIN_ATTR, ...HORDE_ATTR },
  hordeVS,
);
const hordeFS = surfaceShader(MATE_TORCHES, { actor: true, group: 'infected' });
function hordeMaterial(tag?: number) {
  const mat = new pc.ShaderMaterial({
    uniqueName: 'ToonHorde',
    attributes: { ...SKIN_ATTR, ...HORDE_ATTR },
    vertexGLSL: hordeVS,
    fragmentGLSL: hordeFS,
  });
  if (tag !== undefined) mat.setDefine('FIXED_FINISH', String(tag));
  mat.setParameter('uTint', [1, 1, 1]);
  mat.setParameter('uFogOn', 1);
  mat.setParameter('uCeil', 0);
  mat.update();
  return drawAs(DRAW.HORDE, mat);
}
export const hordeToonMat = hordeMaterial();
export const hordeFinishes = new Map<number, pc.ShaderMaterial>();
if (device.supportsMultiDraw && flags.get('walkerShader') !== 'all')
  for (const tag of walkerFinishes) hordeFinishes.set(tag, hordeMaterial(tag));
export const hordeInkMat = new pc.ShaderMaterial({
  uniqueName: 'OutlineHorde',
  attributes: { ...ATTR, ...HORDE_ATTR },
  vertexGLSL: outlineVS(true, true),
  fragmentGLSL: outlineFS,
});
hordeInkMat.setParameter('uTint', rgb(INK));
hordeInkMat.setParameter('uThickness', 0.022);
hordeInkMat.setParameter('uFogOn', 1);
hordeInkMat.cull = pc.CULLFACE_FRONT;
hordeInkMat.update();
drawAs(DRAW.HORDE_INK, hordeInkMat);
// The floor, decal and ceiling builders never use prop or character finishes.
// Keep vSurface live for ground type, wet shores and venue ceiling patterns.
// check:order reads every mesh to guard these assumptions.
function planeMaterial(m: pc.ShaderMaterial, ceiling: boolean) {
  m.setParameter('uTint', [1, 1, 1]);
  m.setParameter('uFogOn', 1);
  m.setParameter('uCeil', +ceiling);
  if (flags.get('planeShader') !== 'all') {
    m.setDefine('PLANE_CEIL', String(+ceiling));
    if (!ceiling) m.setDefine('FIXED_FINISH', '255');
  }
}
/** Shared textured toon material: set `uTex` per mesh instance. */
export const toonTexMat = new pc.ShaderMaterial({
  uniqueName: 'ToonTex',
  attributes: ATTR_UV,
  vertexGLSL: 'invariant gl_Position;\n' + toonVS(true),
  fragmentGLSL: toonFS(true),
});
planeMaterial(toonTexMat, false);
// Ground streaming uses the distance to the actual sheet, even when a
// multisampled pixel has its centre outside the triangle. Keep lighting
// and UVs centre-sampled, including the original anisotropic derivatives.
toonTexMat.setDefine('COVERED_GROUND', true);
toonTexMat.update();
drawAs(DRAW.FLOOR, toonTexMat);
/** Shared optical model for worn paint applied to structure and paving.
 * Its alpha is coverage, never the floor’s screen-reflection strength. */
export function makeDecal(onGround = false) {
  const m = new pc.ShaderMaterial({
    uniqueName: 'ToonDecal',
    attributes: ATTR_UV,
    vertexGLSL: toonVS(true),
    fragmentGLSL: surfaceShader(MATE_TORCHES, { uv: true, decal: true }),
  });
  planeMaterial(m, false);
  if (onGround) m.setDefine('COVERED_GROUND', true);
  m.blendType = pc.BLEND_NORMAL;
  m.depthWrite = false;
  m.update();
  return m;
}
/** Textured toon material for ceilings: flat lit, ignores the lamp pools of the light map. Set `uTex` per mesh instance. */
export const ceilMat = new pc.ShaderMaterial({
  uniqueName: 'ToonTex',
  attributes: ATTR_UV,
  vertexGLSL: 'invariant gl_Position;\n' + toonVS(true),
  fragmentGLSL: toonFS(true),
});
planeMaterial(ceilMat, true);
ceilMat.update();
drawAs(DRAW.CEIL, ceilMat);

// Use the original mesh (including all matching PVS sub-draws). World
// floor and ceiling UVs only affect paint. Never depth-prime openings,
// moving doors, cutouts, decals, smoke or other transparency.
export const shellSurface = earlyDepth(
  DRAW.STRUCTURE_DEPTH,
  'ShellDepth',
  ATTR,
  toonMat.shaderDesc!.vertexGLSL!,
);
export const floorSurface = earlyDepth(
  DRAW.STRUCTURE_DEPTH,
  'FloorDepth',
  ATTR_UV,
  toonTexMat.shaderDesc!.vertexGLSL!,
);
const cover = flags.get('structureDepth') !== '0';
export function structureDepth(mat: pc.Material) {
  if (!cover) return;
  if (mat === toonMat || mat === wallMat) return shellSurface;
  if (mat === toonTexMat || mat === ceilMat) return floorSurface;
}
/** Shared flat (unlit, fogged) vertex-colour material and the double-sided ink used for beam strokes. */
export const cityMat = drawAs(DRAW.PANE, cityMaterial());
export const flatMat = drawAs(DRAW.PANE, makeUnlit({}));
export const inkLineMat = drawAs(DRAW.LINE, makeUnlit({ color: INK, cull: 'none' }));
/** Back-face ink for hulls whose geometry is already inflated. */
export const inkBack = drawAs(DRAW.HULL, makeUnlit({ color: INK, cull: 'front' }));
export const inkBackVM = drawAs(DRAW.VM_HULL, makeUnlit({ color: INK, cull: 'front', fog: false }));

// ---------------------------------------------------------------- instancing
/** Per-instance data for the instanced materials: the model matrix (four columns) then an RGB tint (+ pad). */
export const INST_FLOATS = 20;
export const INST_FORMAT = new pc.VertexFormat(device, [
  { semantic: pc.SEMANTIC_ATTR11, components: 4, type: pc.TYPE_FLOAT32 },
  { semantic: pc.SEMANTIC_ATTR12, components: 4, type: pc.TYPE_FLOAT32 },
  { semantic: pc.SEMANTIC_ATTR13, components: 4, type: pc.TYPE_FLOAT32 },
  { semantic: pc.SEMANTIC_ATTR14, components: 4, type: pc.TYPE_FLOAT32 },
  { semantic: pc.SEMANTIC_ATTR15, components: 4, type: pc.TYPE_FLOAT32 },
]);
/** `toonMat` drawn instanced: many small lit shapes of one mesh in a single draw. */
export const toonInstMat = new pc.ShaderMaterial({
  uniqueName: 'ToonInst',
  attributes: { ...ATTR, ...INST_ATTR },
  vertexGLSL: toonVS(false, false, false, true),
  fragmentGLSL: toonFS(false, false, true),
});
toonInstMat.setParameter('uFogOn', 1);
toonInstMat.setParameter('uCeil', 0);
toonInstMat.setParameter('uNear', NEAR_PUFF);
toonInstMat.update();
drawAs(DRAW.PUFF, toonInstMat);
/**
 * `toonMat` and `inkBack` drawn instanced at full size (no shrink near the eye), in their rows of the draw order: rigid
 * scenery that moves (sidedoors.ts: the leaves of the burst-room doors), shaded exactly like the static batches beside it.
 */
export const toonInstSolid = new pc.ShaderMaterial({
  uniqueName: 'ToonInst',
  attributes: { ...ATTR, ...INST_ATTR },
  vertexGLSL: toonVS(false, false, false, true),
  fragmentGLSL: toonFS(false, false, true),
});
toonInstSolid.setParameter('uFogOn', 1);
toonInstSolid.setParameter('uCeil', 0);
toonInstSolid.setParameter('uNear', NEAR_OFF);
toonInstSolid.update();
drawAs(DRAW.DOOR, toonInstSolid); // burst-room door leaves (sidedoors.ts): doors have their own row of the draw order
/** The ink goes in the hull mesh's vertex colours (the instance tint stays white, so both draws share one instance buffer). */
export const inkBackInst = new pc.ShaderMaterial({
  uniqueName: 'UnlitInst',
  attributes: { aPosition: pc.SEMANTIC_POSITION, aColor: pc.SEMANTIC_COLOR, ...INST_ATTR },
  vertexGLSL: unlitVS(false, true),
  fragmentGLSL: unlitFS(false, true),
});
inkBackInst.setParameter('uAlpha', 1);
inkBackInst.setParameter('uFogOn', 1);
inkBackInst.cull = pc.CULLFACE_FRONT;
inkBackInst.update();
drawAs(DRAW.DOOR, inkBackInst);
/** Double-sided fogged unlit vertex colour, drawn instanced (comic stars). */
export const unlitInstMat = new pc.ShaderMaterial({
  uniqueName: 'UnlitInstNear',
  attributes: { aPosition: pc.SEMANTIC_POSITION, aColor: pc.SEMANTIC_COLOR, ...INST_ATTR },
  vertexGLSL: unlitVS(false, true, true),
  fragmentGLSL: unlitFS(false, true),
});
unlitInstMat.setParameter('uAlpha', 1);
unlitInstMat.setParameter('uFogOn', 1);
unlitInstMat.setParameter('uNear', NEAR_SPARK);
unlitInstMat.cull = pc.CULLFACE_NONE;
unlitInstMat.update();
drawAs(DRAW.SPARK, unlitInstMat);
/** Debug (`__game.nearFx(false)`): turn the close-to-the-eye shrink of particles off and on, to compare. */
export function setNearShrink(on: boolean): void {
  device.scope.resolve('uCapDust').setValue(on ? 1 : 0);
  toonInstMat.setParameter('uNear', on ? NEAR_PUFF : NEAR_OFF);
  unlitInstMat.setParameter('uNear', on ? NEAR_SPARK : NEAR_OFF);
}
/** `makeUnlit`'s blended, fogged vertex colour drawn instanced (the horde's ring shadows): `alpha` for all, the colour per instance. */
export function makeUnlitInst(alpha: number, va = false): pc.ShaderMaterial {
  const m = new pc.ShaderMaterial({
    uniqueName: va ? 'UnlitInstVA' : 'UnlitInst',
    attributes: { aPosition: pc.SEMANTIC_POSITION, aColor: pc.SEMANTIC_COLOR, ...INST_ATTR },
    vertexGLSL: unlitVS(false, true, false, va),
    fragmentGLSL: unlitFS(false, true, va),
  });
  m.setParameter('uAlpha', alpha);
  m.setParameter('uFogOn', 1);
  m.blendType = pc.BLEND_NORMAL;
  m.depthWrite = false;
  m.cull = pc.CULLFACE_BACK;
  m.update();
  return m;
}

// Scene-wide lighting/fog uniforms shared by every shader above.
const scope = device.scope;
// A small set of long-lived materials covers most pixels. Only the
// promenade and midway need the boardwalk, shoreline and stage lighting.
// Use two programs per surface across the whole campaign. Keep the field
// uniform live for the lawn in Chapter 4 and the two kinds of seafront.
// Short-lived materials and standalone model tools use the general shader.
function surfaceFeature(name: 'INLAND' | 'FOUR_LIGHTS', active: boolean) {
  for (const mat of [
    toonMat,
    wallMat,
    toonTexMat,
    ceilMat,
    sceneryMat,
    toonPartsMat,
    infectedPartsMat,
    hordeToonMat,
    ...hordeFinishes.values(),
    foliageMat,
    toonVM,
    toonInkMat,
    toonInstMat,
    toonInstSolid,
  ]) {
    if (mat.getDefine(name) === active) continue;
    mat.setDefine(name, active);
    mat.update();
  }
}
export function setTerrain(kind: 0 | 1 | 2 | 3) {
  scope.resolve('uTerrain').setValue(kind);
  surfaceFeature('INLAND', kind < 2 && flags.get('terrainShader') !== 'all');
}
const sun = new pc.Vec3(-0.4, 1, 0.9).normalize();
const SUN_DIR: V3 = [sun.x, sun.y, sun.z];
const depot = scope.resolve('uDepot');
export function station(x = 0, z = 0, k = 0) {
  depot.setValue([x, z, k]);
}
const surfaceGlint = scope.resolve('uGlint');
export const setGlint = (energy: number) => surfaceGlint.setValue(energy);
// Set every frame: keep the scope ids and reuse the value arrays.
const sTime = scope.resolve('uTime'),
  sTorchOn = scope.resolve('uTorchOn'),
  sTorchPos = scope.resolve('uTorchPos'),
  sTorchDir = scope.resolve('uTorchDir');
const torchPos = new Float32Array([0, -100, 0]),
  torchDir = new Float32Array([0, 0, -1]);
const sHeat = scope.resolve('uHeat[0]'),
  sRadiance = scope.resolve('uEmission[0]'),
  sHeatCount = scope.resolve('uHeatCount');
export function setHeat(count: number, heat: Float32Array, emission: Float32Array) {
  sHeatCount.setValue(count);
  sHeat.setValue(heat);
  sRadiance.setValue(emission);
}
export const setMateTorches = bindTorches(scope);
function setLampColours(warm: V3, cool: V3) {
  scope.resolve('uLampWarm').setValue(warm);
  scope.resolve('uLampCool').setValue(cool);
  scope.resolve('uLocalOutput[0]').setValue(lampTable(warm, cool));
}
/**
 * A dark zone: inside the rect (metres, x0, z0, x1, z1) all the world light (ambient, moonlight, lamps, ceiling light) is
 * scaled by `k`; the flashlight is untouched. Null: none. Set per world (atmo.ts Look.shade).
 */
export function setShade(
  rect: [number, number, number, number] | null,
  k = 1,
  yRange?: [number, number],
  indoorOnly = false,
): void {
  scope.resolve('uShade').setValue(rect ?? [0, 0, -1, -1]);
  scope.resolve('uShadeY').setValue(yRange ?? [-1e6, 1e6]);
  scope.resolve('uShadeIn').setValue(rect && indoorOnly ? 1 : 0);
  scope.resolve('uShadeK').setValue(rect ? k : 1);
}
// Until a world bakes its own, a 1x1 "open sky, no lamps" light map.
const blankLight = new pc.Texture(device, {
  width: 1,
  height: 1,
  format: pc.PIXELFORMAT_RGBA8,
  mipmaps: false,
  minFilter: pc.FILTER_NEAREST,
  magFilter: pc.FILTER_NEAREST,
  levels: [new Uint8Array([255, 0, 0, 255])],
});
/**
 * World light map covering `w` x `h` metres from the origin; null restores the blank one. With
 * `levels` > 1 the texture holds that many storeys side by side along u, each `storey` m tall.
 */
export function setLightMap(
  tex: pc.Texture | null,
  w = 1,
  h = 1,
  levels = 1,
  storey = 4.2,
  surfaces?: pc.Texture,
  grid?: pc.Texture,
): void {
  const lights = new URLSearchParams(location.search).get('lights');
  const low = lights === 'low' || globalThis.matchMedia?.('(pointer: coarse)')?.matches;
  scope.resolve('uLightGrid').setValue(grid ?? blankLight);
  const count = !grid || lights === '0' ? 0 : low ? 2 : 4;
  scope.resolve('uLightCount').setValue(count);
  // The desktop grid has exactly four slots for a whole chapter. Keep
  // the uniform for reduced lighting, effects and stand-alone previews.
  surfaceFeature('FOUR_LIGHTS', count === 4);
  if (!tex) scope.resolve('uFixtures').setValue(blankLight);
  scope.resolve('uSurfaceMap').setValue(surfaces ?? blankLight);
  scope.resolve('uLightMap').setValue(tex ?? blankLight);
  scope.resolve('uLightScale').setValue([1 / (w * levels), 1 / h]);
  scope.resolve('uLightLv').setValue([levels, storey, 0.5 / (tex ?? blankLight).width]);
}
/** Per-chapter fog. */
// Scene uniforms live in the shared WebGL scope. Install a fresh set
// only when this is the active presentation. Procedural sheets and
// their CPU pixels belong to that activation.
const sheets: pc.Texture[] = [];
renderer.onActivate(() => {
  const grain = makeGrain();
  for (const [name, data, size] of [
    ['uWeather', grain.weather, GRAIN_SIZE],
    ['uAggregate', grain.aggregate, GRAIN_SIZE],
    ['uLoam', makeLoam(), LOAM_SIZE],
    ['uResidue', residue(), RESIDUE_SIZE],
  ] as const) {
    const t = new pc.Texture(device, {
      name,
      width: size,
      height: size,
      format: pc.PIXELFORMAT_RGBA8,
      mipmaps: true,
      minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
      magFilter: pc.FILTER_LINEAR,
      addressU: pc.ADDRESS_REPEAT,
      addressV: pc.ADDRESS_REPEAT,
      levels: [data],
    });
    sheets.push(t);
    scope.resolve(name).setValue(t);
  }
  scope.resolve('uClimate').setValue([1, 0, 0, 0]);
  scope.resolve('uTerrain').setValue(0);

  device.scope.resolve('uCapDust').setValue(1);
  scope.resolve('uSunDir').setValue(SUN_DIR);
  scope.resolve('uTorchK').setValue(1);
  station();
  setGlint(0);
  scope.resolve('uFogCol').setValue(rgb(0x7a4f8e));
  scope.resolve('uFogRange').setValue([24, 105]);
  sTorchPos.setValue(torchPos);
  sTorchDir.setValue(torchDir);
  sTorchOn.setValue(0);
  setHeat(0, new Float32Array(16), new Float32Array(16));
  scope.resolve('uAmbLo').setValue([0.4, 0.34, 0.5]);
  scope.resolve('uAmbHi').setValue([0.56, 0.58, 0.72]);
  scope.resolve('uSunCol').setValue([0.4, 0.34, 0.3]);
  scope.resolve('uGrade').setValue([1, 1, 1]);
  setLampColours([0.64, 0.45, 0.22], [0.36, 0.44, 0.5]);
  sTime.setValue(0);
  scope.resolve('uCeilLight').setValue([0.56, 0.56, 0.58]);
  setShade(null);
  scope.resolve('uHerbarium').setValue(blankLight);
  setLightMap(null);
  setMateTorches([]);
});
renderer.onRetire(() => {
  for (const t of sheets) t.destroy();
  sheets.length = 0;
  for (const item of boxCache.values()) item.destroy();
  boxCache.clear();
  leafCopy?.dispose();
  leafCopy = undefined;
  for (const t of anisoTextures) freeTexture(t);
  imprints = cutouts = undefined;
  sceneryMat.deleteParameter('uImprints');
  sceneryMat.deleteParameter('uLedger');
  shadows.lamps = [];
});

export function setFog(color: number, near: number, far: number): void {
  scope.resolve('uFogCol').setValue(rgb(color));
  scope.resolve('uFogRange').setValue([near, far]);
}

/** A chapter's own trims on the shared light (all optional): gains on the warm street lamps, the cool fixtures and the flashlight, and where the sun or moon stands. */
export interface LightTrim {
  warm?: number;
  cool?: number;
  torch?: number;
  /** Towards the light, any length. */ sunDir?: V3;
}
/** Per-chapter light colours: hemisphere ambient (ground, sky), moonlight and a final colour grade. Call once per world: what `trim` leaves out goes back to the default. */
export function setAtmosphere(
  ambLo: V3,
  ambHi: V3,
  sunCol: V3,
  grade: V3,
  lampK = 1,
  trim: LightTrim = {},
): void {
  scope.resolve('uAmbLo').setValue(ambLo);
  scope.resolve('uAmbHi').setValue(ambHi);
  scope.resolve('uSunCol').setValue(sunCol);
  scope.resolve('uGrade').setValue(grade);
  // Ceilings: near-neutral, with only a hint of the sky tint, so mint wards do not go lilac.
  const l = (ambLo[0] + ambLo[1] + ambLo[2] + ambHi[0] + ambHi[1] + ambHi[2]) / 6 + 0.1;
  scope
    .resolve('uCeilLight')
    .setValue([l + (ambHi[0] - l) * 0.15, l + (ambHi[1] - l) * 0.15, l + (ambHi[2] - l) * 0.15]);
  // Lamps fade as the sky brightens (dawn chapters).
  const wk = lampK * (trim.warm ?? 1),
    ck = lampK * (trim.cool ?? 1);
  setLampColours([2.86 * wk, 1.32 * wk, 0.53 * wk], [1.26 * ck, 1.55 * ck, 1.66 * ck]);
  scope.resolve('uTorchK').setValue(trim.torch ?? 1);
  const sd = trim.sunDir,
    sl = sd ? Math.hypot(sd[0], sd[1], sd[2]) : 0;
  scope.resolve('uSunDir').setValue(sd && sl > 0 ? [sd[0] / sl, sd[1] / sl, sd[2] / sl] : SUN_DIR);
}
export function setTime(t: number): void {
  sTime.setValue(t % 3600);
}
export function setTorch(
  on: boolean,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
): void {
  sTorchOn.setValue(on ? 1 : 0);
  torchPos[0] = x;
  torchPos[1] = y;
  torchPos[2] = z;
  sTorchPos.setValue(torchPos);
  torchDir[0] = dx;
  torchDir[1] = dy;
  torchDir[2] = dz;
  sTorchDir.setValue(torchDir);
}

// ----------------------------------------------------------------- entities
let imprints: pc.Texture | undefined, cutouts: pc.Texture | undefined;
let leafCopy: ReturnType<typeof leafOpacity> | undefined;
function bindSheets(ms: readonly pc.Material[]) {
  if (!cutouts && ms.includes(foliageMat)) {
    cutouts = canvasTexture(herbarium);
    scope.resolve('uHerbarium').setValue(cutouts);
    if (flags.get('leafShadow') !== 'rgba' && flags.get('shadows') !== '0') {
      leafCopy = leafOpacity(device, cutouts);
      const { mask } = leafCopy;
      anisoTextures.add(mask);
      scope.resolve('uLeafMask').setValue(mask);
      foliageMat.setDefine('LEAF_MASK', true);
      foliageMat.update();
    }
  }
  if (!imprints && ms.includes(sceneryMat)) {
    imprints = canvasTexture(press);
    sceneryMat.setParameter('uImprints', imprints);
    sceneryMat.setParameter('uLedger', canvasTexture(printLedger));
  }
}
/** Entity drawing `mesh` once per material (e.g. toon pass + ink hull). */
export function meshEntity(
  mesh: pc.Mesh | pc.Mesh[],
  mats: pc.Material | pc.Material[],
  layer = WORLD,
  name?: string,
): pc.Entity {
  const e = new pc.Entity(name);
  const ms = Array.isArray(mats) ? mats : [mats];
  bindSheets(ms);
  const meshInstances = ms.map((m, i) => draw(Array.isArray(mesh) ? mesh[i] : mesh, m));
  // Keep the colour instance at its original index for hand, kit and
  // gesture updates. Depth follows its exact mesh and node through every
  // grip swap. Neither draw enters any world, mirror or shadow layer.
  if (layer === VM)
    for (let i = 0; i < ms.length; i++)
      if (ms[i] === toonVM) meshInstances.push(draw(meshInstances[i].mesh!, handSurface));
  e.addComponent('render', {
    meshInstances,
    castShadows: false,
    receiveShadows: false,
    layers:
      layer === WORLD &&
      ms.every(
        (m) =>
          m === toonMat ||
          m === wallMat ||
          m === sceneryMat ||
          m === foliageMat ||
          m === toonInkMat ||
          m === toonInstSolid ||
          m === toonTexMat ||
          drawRows.get(m) === DRAW.DOOR,
      )
        ? [layer, CAST]
        : [layer],
  });
  return e;
}
export const instances = (e: pc.Entity): readonly pc.MeshInstance[] =>
  e.render?.meshInstances ?? [];
const tints = new Map<number, readonly number[]>();
/** `rgb(color)` as a shared array for uniform values: one per colour in use, never to be modified. */
export function tintOf(color: number): number[] {
  let t = tints.get(color);
  if (!t) {
    t = rgb(color);
    tints.set(color, t);
  }
  return t as number[];
}
export function setTint(e: pc.Entity, color: number): void {
  const t = tintOf(color);
  for (const mi of instances(e)) mi.setParameter('uTint', t);
}

const _q = new pc.Quat();
/** Local rotation from radians, applied as Rx·Ry·Rz. */
export function setRot(e: pc.GraphNode, rx: number, ry: number, rz: number): void {
  e.setLocalRotation(quatXYZ(rx, ry, rz, _q));
}

/** Paints a texture's pixels. Must be repeatable: it runs again if the WebGL context is restored. */
export type Painter = () => HTMLCanvasElement;
const painters = new Map<pc.Texture, Painter>();
function paintInto(t: pc.Texture, paint: Painter): void {
  const cv = paint();
  t.setSource(cv); // uploads straight away (and builds the mip chain)
  // The GPU copy is all we need. The engine only releases bitmaps/images, so drop the canvas's backing store by hand.
  cv.width = cv.height = 0;
}
// A restored context has lost every texture, and the source canvases are gone: paint them again.
device.on('devicerestored', () => {
  for (const [t, paint] of painters) paintInto(t, paint);
});

/**
 * Texture from a 2D canvas. Pass a painter function rather than a canvas where possible: the canvas is then
 * released as soon as it is uploaded, and repainted after a context loss. Free these with `freeTexture`.
 */
export function canvasTexture(
  src: HTMLCanvasElement | Painter,
  mipmaps = true,
  repeat = false,
): pc.Texture {
  const cv = typeof src === 'function' ? src() : src;
  const t = new pc.Texture(device, {
    width: cv.width,
    height: cv.height,
    format: pc.PIXELFORMAT_RGBA8,
    mipmaps,
    minFilter: mipmaps ? pc.FILTER_LINEAR_MIPMAP_LINEAR : pc.FILTER_LINEAR,
    magFilter: pc.FILTER_LINEAR,
    addressU: repeat ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE,
    addressV: repeat ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE,
    anisotropy: renderer.anisotropy,
  });
  anisoTextures.add(t);
  t.setSource(cv);
  if (typeof src === 'function') {
    cv.width = cv.height = 0;
    painters.set(t, src);
  }
  return t;
}
/** Destroys a texture and forgets its painter. */
export function freeTexture(t: pc.Texture): void {
  painters.delete(t);
  anisoTextures.delete(t);
  t.destroy();
}
/** 1x1 white stand-in for textures that are not loaded (see ground.ts). */
export const whiteTex = new pc.Texture(device, {
  width: 1,
  height: 1,
  format: pc.PIXELFORMAT_RGBA8,
  mipmaps: false,
  minFilter: pc.FILTER_NEAREST,
  magFilter: pc.FILTER_NEAREST,
  levels: [new Uint8Array([255, 255, 255, 255])],
});

// ------------------------------------------------------------------ batching
/** Static and dynamic solids share the same generator API. Legacy outline
 * arguments are accepted as shape hints. Never build or submit a second shell. */
export class Batch {
  private solids: Geo[] = [];
  add(
    g: Geo,
    color: number,
    m: pc.Mat4,
    _shape: 'box' | 'smooth' | 'none' = 'box',
    _edge = 0.03,
  ): void {
    this.solids.push(make(g, color, m));
  }
  group(
    parts: readonly (readonly [number, number, number, number, number, number, number])[],
    _edge = 0.03,
  ) {
    const unit = box();
    for (const [w, h, d, color, x, y, z] of parts)
      this.add(unit, color, trs(x, y, z, 0, 0, 0, w, h, d));
  }
  raw(solid: Geo | null, _hull?: Geo): void {
    if (solid?.idx.length) this.solids.push(solid);
  }
  take(): Geo[] {
    const out = this.solids;
    this.solids = [];
    return out;
  }
  build(layer = WORLD, vm = false, track?: pc.Mesh[]): pc.Entity {
    const e = new pc.Entity();
    const solids = this.take();
    if (solids.length) {
      const m = toMesh(device, merge(solids));
      track?.push(m);
      e.addChild(meshEntity(m, vm ? toonVM : toonMat, layer));
    }
    return e;
  }
}

const boxCache = new Map<string, pc.Mesh>();
/** Shared animated trim (legacy method name). */
export function inkBox(
  w: number,
  h: number,
  d: number,
  color: number,
  _t = 0.03,
  layer = WORLD,
  vm = false,
): pc.Entity {
  const key = [w, h, d, color].join('|');
  let m = boxCache.get(key);
  if (!m) {
    m = toMesh(device, make(box(), color, new pc.Mat4().setScale(w, h, d)));
    boxCache.set(key, m);
  }
  return meshEntity(m, vm ? toonVM : toonMat, layer);
}

// ------------------------------------------------------------ shader prewarm
// Disabled effects have no mesh instances in the live layers during load.
// Queue their actual materials when the owning factory constructs them.
const pendingEffects = new Map<pc.ShaderMaterial, boolean>();
export function warmEffect(material: pc.ShaderMaterial, reflectsWorld = false) {
  pendingEffects.set(material, reflectsWorld);
  return () => pendingEffects.delete(material);
}

// The material program can already be linked while the Metal backend
// still needs a pipeline for the mirror's single-sample colour and depth
// formats. Exercise that combination with only the degenerate warm-up
// triangles. Keep both full mirror targets lazy until a pane is visible.
function primeMirrorPipelines(draws: pc.MeshInstance[]) {
  const colour = new pc.Texture(device, {
    name: 'Mirror warm-up',
    width: 8,
    height: 8,
    format: pc.PIXELFORMAT_RGBA8,
    mipmaps: false,
  });
  const target = new pc.RenderTarget({ colorBuffer: colour, depth: true, stencil: false });
  const layer = new pc.Layer({ name: 'Mirror warm-up' });
  const layers = app.scene.layers;
  layers.push(layer);
  layer.addMeshInstances(draws, true);
  const e = new pc.Entity('prewarm-reflection');
  e.addComponent('camera', { priority: -3, layers: [layer.id], renderTarget: target });
  app.root.addChild(e);
  return () => {
    e.destroy();
    layer.removeMeshInstances(draws, true);
    layers.remove(layer);
    target.destroy();
    colour.destroy();
  };
}

/**
 * A shader program is compiled and linked the first time something is drawn with it, and that frame stalls:
 * 80-400 ms were measured on the first zombie in view, the first shot, the first goo glob and the first teammate
 * seen. `prewarmShaders` draws every program once, a frame ahead, behind the lobby card or a chapter load, so
 * those moments find it ready. Each program gets one degenerate triangle (three equal points: nothing is
 * rasterised, so the image is unchanged), instanced where the program is (the variant differs), and the lot is
 * freed two frames later.
 *
 * Programs are found three ways: the shared materials above, one throwaway material per variant the `make*`
 * factories can produce (name tags, decals and glows are made later), and every material already in the scene
 * (a chapter's own: water, weather, sky). Two materials of one `uniqueName` share a program, so each is drawn once.
 */
const warmed = new Set<string>();
const warming = new Set<() => void>();
renderer.onRetire(() => {
  for (const finish of warming) finish();
});
export function prewarmShaders(): void {
  const temp: pc.Material[] = [];
  const mk = <M extends pc.Material>(m: M): M => {
    temp.push(m);
    return m;
  };
  const mats: pc.Material[] = [
    toonMat,
    wallMat,
    toonInkMat,
    toonVM,
    handSurface,
    outlineMat,
    toonPartsMat,
    infectedPartsMat,
    partnerSurface,
    outlinePartsMat,
    hordeToonMat,
    ...hordeFinishes.values(),
    hordeSurface,
    scenerySurface,
    toonTexMat,
    flatMat,
    inkLineMat,
    inkBack,
    toonInstMat,
    inkBackInst,
    unlitInstMat,
    mk(makeUnlit({ vertexAlpha: true })),
    mk(makeUnlit({ tex: whiteTex })),
    mk(makeUnlit({ tex: whiteTex, vertexAlpha: true })),
    mk(makeGlow()),
    mk(makeUnlitInst(1)),
    mk(makeUnlitInst(1, true)),
    mk(makeOutline(0.02)),
    ...pendingEffects.keys(),
  ];
  // Streaming has not necessarily opened a single stock mesh yet.
  // Set the same texture uniforms and leaf-mask define as its first draw.
  bindSheets(mats);
  const reflections = [...pendingEffects.values()].some(Boolean) && renderer.sceneSamples > 1;
  pendingEffects.clear();
  for (const layer of app.scene.layers.layerList)
    for (const mi of layer.meshInstances) if (mi.material) mats.push(mi.material);
  // One degenerate triangle with every attribute any of the programs reads.
  const mesh = new pc.Mesh(device);
  mesh.setPositions(new Float32Array(9).fill(-1000));
  mesh.setNormals(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]));
  mesh.setColors32(new Uint8Array(12).fill(255));
  mesh.setVertexStream(pc.SEMANTIC_TEXCOORD0, new Float32Array(12), 4);
  mesh.setIndices(new Uint16Array([0, 1, 2]));
  mesh.update(pc.PRIMITIVE_TRIANGLES);
  // An instance of all zeros puts every vertex at the origin: still nothing drawn.
  const vbs = new Map<pc.VertexFormat, pc.VertexBuffer>();
  const parts = new Float32Array(SURVIVOR_PARTS * 12);
  const meshInstances: pc.MeshInstance[] = [];
  const single: pc.MeshInstance[] = [];
  for (const m of mats) {
    if (!(m instanceof pc.ShaderMaterial) || !m.shaderDesc) continue;
    const attrs = m.shaderDesc.attributes ?? {},
      format = 'aN0' in attrs ? HORDE_FORMAT : 'aI0' in attrs ? INST_FORMAT : null;
    const key = `${m.shaderDesc.uniqueName}|${format ? 'i' : ''}|${m.definesKey}`;
    const mirror = reflections && !warmed.has('mirror/' + key);
    if (warmed.has(key) && !mirror) continue;
    warmed.add(key);
    if (mirror) warmed.add('mirror/' + key);
    const mi = new pc.MeshInstance(mesh, m);
    mi.cull = false;
    mi.setParameter('uParts[0]', parts);
    mi.setParameter('uPose', whiteTex);
    mi.setParameter('uTex', whiteTex);
    if (format) {
      let vb = vbs.get(format);
      if (!vb) {
        vb = new pc.VertexBuffer(device, format, 1, { data: new Float32Array(format.size / 4) });
        vbs.set(format, vb);
      }
      mi.setInstancing(vb);
      mi.instancingCount = 1;
    }
    meshInstances.push(mi);
    if (mirror) single.push(mi);
  }
  if (!meshInstances.length) {
    mesh.destroy();
    for (const m of temp) m.destroy();
    return;
  }
  const e = new pc.Entity('shader-prewarm');
  e.addComponent('render', {
    meshInstances,
    castShadows: false,
    receiveShadows: false,
    layers: [WORLD],
  });
  app.root.addChild(e);
  // The shadow cameras use a distinct shader pass. The crowd only
  // enters this layer on first spawn. Warm the same skinning attributes
  // here and release the borrowed instances before destroying their owner.
  const layer = app.scene.layers.getLayerById(CAST)!;
  const casters = meshInstances.filter((mi) => mi.material === hordeToonMat);
  if (casters.length) layer.addMeshInstances(casters, true);
  const retire = single.length ? primeMirrorPipelines(single) : undefined;
  let frames = 0;
  const done = (): void => {
    if (++frames >= 2) finish();
  };
  const finish = () => {
    warming.delete(finish);
    app.off('frameend', done);
    retire?.();
    if (casters.length) layer.removeMeshInstances(casters, true);
    e.destroy();
    mesh.destroy();
    for (const vb of vbs.values()) vb.destroy();
    for (const m of temp) m.destroy();
  };
  warming.add(finish);
  app.on('frameend', done);
}
