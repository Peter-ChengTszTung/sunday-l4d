// PlayCanvas application + the cel-shading material set. PlayCanvas has no
// built-in toon material, so lighting, banding, fog and ink are done in a few
// small custom shaders (GLSL, WebGL2). Colours are authored and lit in sRGB.
import * as pc from 'playcanvas';
import {
  type Geo,
  box,
  make,
  merge,
  inflateBox,
  inflateSmooth,
  toMesh,
  quatXYZ,
  unionHull,
  trimHulls,
  trs,
} from '../geo';
import { characterFinish, floorFinish, paintSheet, SHEET_SIZE } from './surfaces';
import { antialias, anisotropyFor, renderScale } from '../gfxsettings';

export const INK = 0x1a1226;
const canvas = document.getElementById('game') as HTMLCanvasElement;
/** Anti-aliasing (4x MSAA) asked for at start-up: the sample count is fixed when the device is created, so a change needs a reload. */
export const AA_REQUESTED = antialias();
export const app = new pc.Application(canvas, {
  graphicsDeviceOptions: {
    antialias: AA_REQUESTED,
    alpha: false,
    powerPreference: 'high-performance',
  },
});
app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
app.setCanvasResolution(pc.RESOLUTION_AUTO);
// Render scale cap (see gfxsettings.ts): a player setting, applied live by setRenderScale. Never changed automatically.
app.graphicsDevice.maxPixelRatio = renderScale();
app.resizeCanvas(); // size the backbuffer to the cap now, so the settings readout is right from the start
/** Change the render scale cap now (the engine still takes min(cap, devicePixelRatio)) and resize the backbuffer to match, and the anisotropy that goes with it. */
export function setRenderScale(cap: number): void {
  app.graphicsDevice.maxPixelRatio = cap;
  app.resizeCanvas();
  aniso = Math.min(anisotropyFor(cap), app.graphicsDevice.maxAnisotropy);
  for (const t of anisoTextures) t.anisotropy = aniso;
}
/** Anisotropy for canvas textures (see `anisotropyFor`), and the textures that use it, to retune live. */
let aniso = Math.min(anisotropyFor(renderScale()), app.graphicsDevice.maxAnisotropy);
const anisoTextures = new Set<pc.Texture>();
window.addEventListener('resize', () => app.resizeCanvas());
// Longest step any update sees (after a hitch or a background tab), so nothing tunnels or overshoots.
app.maxDeltaTime = 0.05;
export const device = app.graphicsDevice;

export const WORLD = app.scene.layers.getLayerByName('World')!.id;
const vmLayer = new pc.Layer({ name: 'Viewmodel' });
app.scene.layers.push(vmLayer);
/** Layer for the first-person weapon, drawn by its own camera over the world. */
export const VM = vmLayer.id;

/** The largest angle one screen pixel subtends for any active camera (radians). */
export function pixelAngle(): number {
  let a = 0;
  for (const c of app.systems.camera!.cameras)
    a = Math.max(a, (2 * Math.tan((c.fov * Math.PI) / 360)) / Math.max(1, device.height));
  return a;
}

export const rgb = (c: number): [number, number, number] => [
  ((c >> 16) & 255) / 255,
  ((c >> 8) & 255) / 255,
  (c & 255) / 255,
];

// --------------------------------------------------------------- draw order
/**
 * The order of the opaque draws of a frame, top to bottom: what hides the most goes first, so the pixels
 * behind it are thrown out by the depth test before they are shaded (the GPU's time goes on pixels, not
 * triangles). A material is given its row with `drawAs`, and `draw`/`meshEntity` hand it on to the mesh
 * instance as the engine's `drawBucket`: the layers sort by SORTMODE_MATERIALMESH, which draws the HIGHER
 * bucket first, then the newer material, then the newer mesh (check with `npm run check:order`).
 *
 *   bucket      tie  what                                                             material
 *   ITEM   250  <=   guns in hands, pick-up models, mounted guns (ink in the mesh)    toonInkMat
 *   SOLID  240  <=   walls, props, slab edges, stairs, clutter: the big occluders     toonMat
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
  ITEM: 250,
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
const FOG = /* glsl */ `
  uniform vec3 uFogCol; uniform vec2 uFogRange; uniform float uFogOn; uniform vec3 view_position;
  vec3 fogged(vec3 c, vec3 w) { float f = clamp((distance(w, view_position) - uFogRange.x) / (uFogRange.y - uFogRange.x), 0.0, 1.0); return mix(c, uFogCol, f * uFogOn); }`;

// Rigid "part skinning" for characters merged into one mesh (see chibi.ts): the
// vertex colour alpha holds a part index, and uParts holds each part's affine
// transform as three row vec4s. Normals use the cofactor matrix (the inverse
// transpose up to scale), so squashed parts light exactly as separate entities did.
export const CHIBI_PARTS = 6;
export const SURVIVOR_PARTS = CHIBI_PARTS + 4; // articulated shins and shoes
// `horde`: the instanced form (see horde.ts). The rows come from one texel row of the pose texture `uPose`
// (three texels a part, the row index riding in aN0.w) instead of a uniform array; the maths is the same text.
const PARTS = (horde = false) => {
  const a = horde ? 'hParts' : 'uParts';
  return /* glsl */ `
  ${
    horde
      ? `uniform highp sampler2D uPose; vec4 hParts[3];
  int partIndex() {
    ivec2 at = ivec2(int(aColor.a * 255.0 + 0.5) * 3, int(aN0.w + 0.5));
    hParts[0] = texelFetch(uPose, at, 0); hParts[1] = texelFetch(uPose, at + ivec2(1, 0), 0); hParts[2] = texelFetch(uPose, at + ivec2(2, 0), 0);
    return 0;
  }`
      : `uniform vec4 uParts[${SURVIVOR_PARTS * 3}];
  int partIndex() { return int(aColor.a * 255.0 + 0.5) * 3; }`
  }
  vec3 partPos(int i, vec3 p) { vec4 q = vec4(p, 1.0); return vec3(dot(${a}[i], q), dot(${a}[i + 1], q), dot(${a}[i + 2], q)); }
  vec3 partNormal(int i, vec3 n) {
    vec3 a = vec3(${a}[i].x, ${a}[i + 1].x, ${a}[i + 2].x), b = vec3(${a}[i].y, ${a}[i + 1].y, ${a}[i + 2].y), c = vec3(${a}[i].z, ${a}[i + 1].z, ${a}[i + 2].z);
    return cross(b, c) * n.x + cross(c, a) * n.y + cross(a, b) * n.z;
  }`;
};
// Per-instance model matrix (four columns) and normal matrix (three columns; aN0.w = pose texture row) of a horde draw.
const HORDE_VS = /* glsl */ `attribute vec4 aI0; attribute vec4 aI1; attribute vec4 aI2; attribute vec4 aI3; attribute vec4 aN0; attribute vec4 aN1; attribute vec4 aN2;`;
// `ink`: vertices whose colour alpha is 0 are an ink hull baked into the same mesh (see toonInkMat).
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
/** Teammates' flashlight beams the toon shader lights besides your own (the nearest ones that are on, see setMateTorches). */
export const MATE_TORCHES = 3;
const toonVS = (
  uv: boolean,
  parts = false,
  ink = false,
  inst = false,
  horde = false,
) => /* glsl */ `
  attribute vec3 aPosition; attribute vec3 aNormal; attribute vec4 aColor; ${uv ? 'attribute vec2 aUv; varying vec2 vUv;' : ''}
  uniform mat4 matrix_model; uniform mat4 matrix_viewProjection; uniform mat3 matrix_normal;
  varying vec3 vN; varying vec3 vW; varying vec3 vC; ${ink ? 'varying float vInk;' : ''}
  ${horde ? HORDE_VS : ''} ${parts ? PARTS(horde) : ''} ${inst ? INST_VS + NEAR_VS : ''}
  void main(void) {
    ${parts ? 'int pi = partIndex(); vec3 p = partPos(pi, aPosition), nrm = partNormal(pi, aNormal);' : 'vec3 p = aPosition, nrm = aNormal;'}
    ${inst ? 'mat4 model = mat4(aI0, aI1, aI2, aI3); mat3 nmat = mat3(model); vTint = aITint.rgb;' : horde ? 'mat4 model = mat4(aI0, aI1, aI2, aI3); mat3 nmat = mat3(aN0.xyz, aN1.xyz, aN2.xyz);' : 'mat4 model = matrix_model; mat3 nmat = matrix_normal;'}
    vec4 w = model * vec4(p, 1.0); ${inst ? 'w.xyz = nearShrink(w.xyz, aI3.xyz, length(aI0.xyz));' : ''}
    vW = w.xyz; vN = normalize(nmat * nrm); vC = aColor.rgb; ${uv ? 'vUv = aUv;' : ''} ${ink ? 'vInk = 1.0 - aColor.a;' : ''}
    gl_Position = matrix_viewProjection * w;
  }`;
const toonFS = (uv: boolean, ink = false, inst = false, character = false) => /* glsl */ `
  varying vec3 vN; varying vec3 vW; varying vec3 vC; ${uv ? 'varying vec2 vUv; uniform sampler2D uTex;' : ''} ${ink ? 'varying float vInk; uniform vec3 uInk;' : ''}
  ${inst ? 'varying vec3 vTint;' : 'uniform vec3 uTint;'} uniform vec3 uSunDir; uniform vec3 uTorchPos; uniform vec3 uTorchDir; uniform float uTorchOn; uniform float uTorchUse; uniform float uTorchK;
  // Teammates' torches (setMateTorches): xyz where the beam starts, w 1 while it is on; and which way it points.
  // The ones that are on fill the first uMateCount slots, so the loop stops there (solo: no beam maths at all).
  uniform vec4 uMateTorch[${MATE_TORCHES}]; uniform vec3 uMateDir[${MATE_TORCHES}]; uniform int uMateCount;
  uniform vec3 uAmbLo; uniform vec3 uAmbHi; uniform vec3 uSunCol; uniform vec3 uGrade; uniform vec3 uLampWarm; uniform vec3 uLampCool;
  // World light map (see atmo.ts): r = open sky, g = warm street lamps, b = cool ceiling fixtures.
  // With storeys the map holds one copy per storey side by side along u (uLightLv: storeys, storey
  // height, half a texel in u); alpha says how many storeys down the lit floor is (1 = this one).
  uniform sampler2D uLightMap; uniform vec2 uLightScale; uniform vec3 uLightLv;
  uniform float uCeil; uniform vec3 uCeilLight;
  uniform sampler2D uPaper; uniform sampler2D uSurfaceMap;
  // A dark zone (setShade): metres x0, z0, x1, z1, y0..y1, indoor-only flag, and what the world light (not the torch) is scaled by inside it.
  uniform vec4 uShade; uniform vec2 uShadeY; uniform float uShadeIn; uniform float uShadeK;
  ${FOG}
  // Four hard steps: the whole "cel" look lives in this function.
  float band(float x) { return x < 0.25 ? 0.37 : x < 0.5 ? 0.65 : x < 0.75 ? 0.9 : 1.0; }
  // A step with a sliver of anti-aliasing, for light edges that cross big flat surfaces.
  float edge(float e, float w, float x) { return smoothstep(e - w, e + w, x); }
  float lampBand(float x) { return 0.32 * x + 0.15 * edge(0.12, 0.035, x) + 0.24 * edge(0.42, 0.035, x) + 0.29 * edge(0.71, 0.04, x); }
  // One flashlight beam from \`at\` along \`dir\` on a surface facing \`n\`: a tight cone of three flat rings with slightly softened edges.
  vec3 beam(vec3 at, vec3 dir, vec3 n) {
    vec3 toFrag = vW - at; float d = length(toFrag); toFrag /= max(d, 0.001);
    float cone = dot(toFrag, dir);
    // On a wall at arm's length the three rings were a bullseye with a hot orange core: inside 3 m the two inner
    // rings give most of their step away, every edge is three times as soft, and the tint goes near neutral.
    float tfar = smoothstep(1.0, 3.0, d), soft = mix(3.0, 1.0, tfar);
    float ringv = 0.2 * edge(0.930, 0.004 * soft, cone) + 0.32 * mix(0.75, 1.0, tfar) * edge(0.957, 0.003 * soft, cone) + 0.48 * mix(0.3, 1.0, tfar) * edge(0.978, 0.002 * soft, cone);
    float reach = 1.0 - 0.3 * smoothstep(8.0, 10.0, d) - 0.35 * smoothstep(16.0, 19.0, d) - 0.35 * smoothstep(25.0, 30.0, d);
    return mix(vec3(0.31, 0.30, 0.26), vec3(0.36, 0.33, 0.22), tfar) * ringv * reach * step(0.05, dot(n, -toFrag));
  }
  void main(void) {
    ${ink ? 'if (vInk > 0.5) { gl_FragColor = vec4(fogged(vC * uInk, vW), 1.0); return; }' : ''}
    vec3 n = normalize(vN);
    vec3 base = vC * ${inst ? 'vTint' : 'uTint'}${uv ? ' * texture2D(uTex, vUv).rgb' : ''};
    vec3 eye = normalize(view_position - vW);
    // A floor reads its own storey, a ceiling the storey it hangs over.
    float lv = min(floor(max(vW.y + n.y * 0.1 + 0.01, 0.0) / uLightLv.y), uLightLv.x - 1.0);
    vec2 lp = (vW.xz + n.xz * 0.3) * uLightScale;
    lp.x = clamp(lp.x, uLightLv.z, 1.0 / uLightLv.x - uLightLv.z) + lv / uLightLv.x;
    vec4 lt = texture2D(uLightMap, lp);
    vec3 lm = mix(vec3(1.0, 0.0, 0.0), lt.rgb, uTorchUse);
    // Height above the floor the lamps stand on (street lamps fade up a facade, whatever storey that is).
    float ly = vW.y - (lv - (1.0 - lt.a) * 3.0) * uLightLv.y;
    vec3 light = mix(uAmbLo, uAmbHi, n.y * 0.5 + 0.5);
    // Moonlight only reaches where the sky does; indoors it is a weak fill so shapes still read.
    float key = band(dot(n, uSunDir) * 0.5 + 0.5);
    light += uSunCol * key * mix(0.4, 1.0, lm.r);
    // Cool the shadow bands, retaining the local paint colour under the fill.
    light *= mix(vec3(0.76,0.82,1.02),vec3(1.035,1.01,1.0),key);
    float facing = 0.8 + 0.2 * n.y;
    vec3 lamps = uLampWarm * lampBand(lm.g * (1.0 - smoothstep(3.4, 6.5, ly))) + uLampCool * lampBand(lm.b);
    lamps *= 1.0 - uCeil;
    light += lamps * facing;
    // Keep the pools under the lamps readable on pale ceilings too.
    light = mix(light, uCeilLight * (0.67 + 0.28 * lm.b)
                       + uLampCool * (0.43 * lm.b * lm.b + 0.35 * edge(0.86, 0.025, lm.b)), uCeil);
    vec3 accent = vec3(0.0);
    ${
      character
        ? characterFinish
        : ink
          ? ''
          : `    // Wrap a sheet of stipple round orthogonal architecture. Fade it off
    // curved faces and leave the camera-layer models clean.
    vec2 paperUv = abs(n.y) > 0.7 ? vW.xz : vec2(vW.x + vW.z, vW.y);
    paperUv *= 0.36;
    vec4 paint = texture2D(uPaper,paperUv);
    float face = smoothstep(0.92,0.999,max(abs(n.x),max(abs(n.y),abs(n.z)))) * uTorchUse;
    float foot = 1.0 - smoothstep(0.0,0.78,ly);
    float crown = (1.0-lm.r) * smoothstep(3.23,4.16,ly);
    float upright = face * (1.0 - abs(n.y));
    float occlusion = max(foot,crown) * upright;
    float tone = (paint.r - 0.52)*0.088 + (paint.g-0.5)*0.054 + (paint.b-0.49)*0.073;
    float dots = paint.a * (0.018 + 0.096 * occlusion + 0.053 * (1.0-key));
    base *= 1.0 + (tone - dots) * face;
    light *= vec3(1.0) - vec3(0.34,0.32,0.23) * occlusion;
    // A thin band of bounced light under the fixtures, cooler in shadow.
    float spill = lm.b * (1.0-lm.r) * smoothstep(1.2,3.5,ly);
    accent += upright * (uLampCool * spill * 0.28 + uLampWarm * lm.g * 0.14);
    ${uv ? floorFinish : ''}`
    }

    // Inside the dark zone everything but the flashlight dims (an empty zone, the default, touches nothing).
    vec2 inZone = step(uShade.xy, vW.xz) * step(vW.xz, uShade.zw);
    float inY = step(uShadeY.x, vW.y) * step(vW.y, uShadeY.y);
    float inShade = inZone.x * inZone.y * inY * mix(1.0, 1.0 - smoothstep(0.15, 0.45, lm.r), uShadeIn) * uTorchUse;
    float visibility = mix(1.0, uShadeK, inShade);
    light *= visibility;
    // Flashlights: yours, then any teammates' beams that are on (shared code above, so they look the same).
    // Each beam is only worked out when it is on (uTorchOn is 0 or 1, so the sum is the same as weighting by it).
    vec3 torch = vec3(0.0);
    if (uTorchOn > 0.5) torch = beam(uTorchPos, uTorchDir, n);
    for (int i = 0; i < ${MATE_TORCHES}; i++) { if (i >= uMateCount) break; torch += beam(uMateTorch[i].xyz, uMateDir[i], n); }
    // uTorchK: how much the beam counts in this chapter's light (atmo.ts): next to nothing in daylight, boosted inside a dark zone.
    float effTorch = mix(uTorchK, max(uTorchK, 0.82), inShade);
    torch *= uTorchUse * effTorch;
    // The beam lights a surface as if it were no paler than 0.92 (hue kept), so white paint and glass do not burn out.
    float bm = max(base.r, max(base.g, base.b));
    // A little of the lamp colour is added outright so warm pools still show on dark, cool asphalt.
    vec3 c = (base * light + base * min(1.0, 0.92 / max(bm, 0.001)) * torch + (lamps * 0.09 + accent) * visibility) * uGrade;
    // Soft shoulder instead of a hard clip, so pastel floors keep their hue under several lights: it starts at
    // 0.92 with the slope it always had (about 0.3) and flattens out just short of 1, so nothing clips to white.
    float m = max(c.r, max(c.g, c.b));
    c *= m > 0.92 ? (0.92 + 0.08 * (m - 0.92) / (m - 0.67)) / m : 1.0;
    gl_FragColor = vec4(fogged(c, vW), 1.0);
  }`;

// `near`: instances shrink close to the eye (see NEAR_VS). `va`: the vertex colour's alpha is the vertex's opacity.
const unlitVS = (uv: boolean, inst = false, near = false, va = false) => /* glsl */ `
  attribute vec3 aPosition; attribute vec4 aColor; ${uv ? 'attribute vec2 aUv; varying vec2 vUv;' : ''}
  uniform mat4 matrix_model; uniform mat4 matrix_viewProjection;
  varying vec3 vW; varying vec3 vC; ${va ? 'varying float vA;' : ''} ${inst ? INST_VS : ''} ${near ? NEAR_VS : ''}
  void main(void) {
    ${inst ? 'mat4 model = mat4(aI0, aI1, aI2, aI3); vTint = aITint.rgb;' : 'mat4 model = matrix_model;'}
    vec4 w = model * vec4(aPosition, 1.0); ${near ? 'w.xyz = nearShrink(w.xyz, aI3.xyz, length(aI0.xyz));' : ''}
    vW = w.xyz; vC = aColor.rgb; ${va ? 'vA = aColor.a;' : ''} ${uv ? 'vUv = aUv;' : ''} gl_Position = matrix_viewProjection * w;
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
  uniform mat4 matrix_model; uniform mat4 matrix_viewProjection; uniform float uThickness;
  varying vec3 vW;
  ${horde ? HORDE_VS : ''} ${parts ? PARTS(horde) : ''}
  void main(void) {
    vec3 p = aPosition + normalize(aNormal) * uThickness;
    ${parts ? 'p = partPos(partIndex(), p);' : ''}
    vec4 w = ${horde ? 'mat4(aI0, aI1, aI2, aI3)' : 'matrix_model'} * vec4(p, 1.0); vW = w.xyz; gl_Position = matrix_viewProjection * w;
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
    // Soft falloff plus one faint flat ring, so it still reads as drawn rather than blurred; reaches 0 smoothly in distance fog.
    float a = k * k * 0.6 + 0.1 * step(r, 0.45);
    gl_FragColor = vec4(vC * a * uAlpha * (1.0 - smoothstep(0.15, 0.95, f)), 1.0);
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
  m.depthWrite = false;
  m.cull = pc.CULLFACE_NONE;
  m.update();
  return m;
}

export interface ToonOpts {
  fog?: boolean | number;
  torch?: boolean;
  tex?: pc.Texture;
}
export function makeToon(o: ToonOpts = {}): pc.ShaderMaterial {
  const uv = !!o.tex;
  const m = new pc.ShaderMaterial({
    uniqueName: uv ? 'ToonTex' : 'Toon',
    attributes: uv ? ATTR_UV : ATTR,
    vertexGLSL: toonVS(uv),
    fragmentGLSL: toonFS(uv),
  });
  m.setParameter('uTint', [1, 1, 1]);
  m.setParameter('uFogOn', o.fog === false ? 0 : typeof o.fog === 'number' ? o.fog : 1);
  m.setParameter('uTorchUse', o.torch === false ? 0 : 1);
  m.setParameter('uCeil', 0);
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
toonInkMat.setParameter('uTorchUse', 1);
toonInkMat.setParameter('uCeil', 0);
toonInkMat.setParameter('uInk', rgb(INK));
toonInkMat.update();
drawAs(DRAW.ITEM, toonInkMat);
export const toonVM = drawAs(DRAW.VM_SOLID, makeToon({ fog: false, torch: false }));
export const outlineMat = drawAs(DRAW.GOO_INK, makeOutline(0.022));
/** Character materials: one merged mesh per chibi, limbs posed per instance via `uParts` (see chibi.ts). */
export const toonPartsMat = new pc.ShaderMaterial({
  uniqueName: 'ToonParts',
  attributes: ATTR,
  vertexGLSL: toonVS(false, true),
  fragmentGLSL: toonFS(false, false, false, true),
});
toonPartsMat.setParameter('uTint', [1, 1, 1]);
toonPartsMat.setParameter('uFogOn', 1);
toonPartsMat.setParameter('uTorchUse', 1);
toonPartsMat.setParameter('uCeil', 0);
toonPartsMat.update();
drawAs(DRAW.CHAR, toonPartsMat);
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
export const hordeToonMat = new pc.ShaderMaterial({
  uniqueName: 'ToonHorde',
  attributes: { ...ATTR, ...HORDE_ATTR },
  vertexGLSL: toonVS(false, true, false, false, true),
  fragmentGLSL: toonFS(false, false, false, true),
});
hordeToonMat.setParameter('uTint', [1, 1, 1]);
hordeToonMat.setParameter('uFogOn', 1);
hordeToonMat.setParameter('uTorchUse', 1);
hordeToonMat.setParameter('uCeil', 0);
hordeToonMat.update();
drawAs(DRAW.HORDE, hordeToonMat);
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
/** Shared textured toon material: set `uTex` per mesh instance. */
export const toonTexMat = new pc.ShaderMaterial({
  uniqueName: 'ToonTex',
  attributes: ATTR_UV,
  vertexGLSL: toonVS(true),
  fragmentGLSL: toonFS(true),
});
toonTexMat.setParameter('uTint', [1, 1, 1]);
toonTexMat.setParameter('uFogOn', 1);
toonTexMat.setParameter('uTorchUse', 1);
toonTexMat.setParameter('uCeil', 0);
toonTexMat.update();
drawAs(DRAW.FLOOR, toonTexMat);
/** Textured toon material for ceilings: flat lit, ignores the lamp pools of the light map. Set `uTex` per mesh instance. */
export const ceilMat = new pc.ShaderMaterial({
  uniqueName: 'ToonTex',
  attributes: ATTR_UV,
  vertexGLSL: toonVS(true),
  fragmentGLSL: toonFS(true),
});
ceilMat.setParameter('uTint', [1, 1, 1]);
ceilMat.setParameter('uFogOn', 1);
ceilMat.setParameter('uTorchUse', 1);
ceilMat.setParameter('uCeil', 1);
ceilMat.update();
drawAs(DRAW.CEIL, ceilMat);
/** Shared flat (unlit, fogged) vertex-colour material and the double-sided ink used for beam strokes. */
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
const INST_ATTR = {
  aI0: pc.SEMANTIC_ATTR11,
  aI1: pc.SEMANTIC_ATTR12,
  aI2: pc.SEMANTIC_ATTR13,
  aI3: pc.SEMANTIC_ATTR14,
  aITint: pc.SEMANTIC_ATTR15,
};
/** `toonMat` drawn instanced: many small lit shapes of one mesh in a single draw. */
export const toonInstMat = new pc.ShaderMaterial({
  uniqueName: 'ToonInst',
  attributes: { ...ATTR, ...INST_ATTR },
  vertexGLSL: toonVS(false, false, false, true),
  fragmentGLSL: toonFS(false, false, true),
});
toonInstMat.setParameter('uFogOn', 1);
toonInstMat.setParameter('uTorchUse', 1);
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
toonInstSolid.setParameter('uTorchUse', 1);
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
  toonInstMat.setParameter('uNear', on ? NEAR_PUFF : NEAR_OFF);
  unlitInstMat.setParameter('uNear', on ? NEAR_SPARK : NEAR_OFF);
}
/** `makeUnlit`'s blended, fogged vertex colour drawn instanced (the horde's ring shadows): `alpha` for all, the colour per instance. */
export function makeUnlitInst(alpha: number): pc.ShaderMaterial {
  const m = new pc.ShaderMaterial({
    uniqueName: 'UnlitInst',
    attributes: { aPosition: pc.SEMANTIC_POSITION, aColor: pc.SEMANTIC_COLOR, ...INST_ATTR },
    vertexGLSL: unlitVS(false, true),
    fragmentGLSL: unlitFS(false, true),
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
scope.resolve('uPaper').setValue(
  new pc.Texture(device, {
    name: 'Ink and grain',
    width: SHEET_SIZE,
    height: SHEET_SIZE,
    format: pc.PIXELFORMAT_RGBA8,
    mipmaps: true,
    minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
    magFilter: pc.FILTER_LINEAR,
    addressU: pc.ADDRESS_REPEAT,
    addressV: pc.ADDRESS_REPEAT,
    levels: [paintSheet()],
  }),
);
const sun = new pc.Vec3(-0.4, 1, 0.9).normalize();
const SUN_DIR: V3 = [sun.x, sun.y, sun.z];
scope.resolve('uSunDir').setValue(SUN_DIR);
scope.resolve('uTorchK').setValue(1);
scope.resolve('uFogCol').setValue(rgb(0x7a4f8e));
scope.resolve('uFogRange').setValue([24, 105]);
// Set every frame: keep the scope ids and reuse the value arrays.
const sTime = scope.resolve('uTime'),
  sTorchOn = scope.resolve('uTorchOn'),
  sTorchPos = scope.resolve('uTorchPos'),
  sTorchDir = scope.resolve('uTorchDir');
const torchPos = new Float32Array([0, -100, 0]),
  torchDir = new Float32Array([0, 0, -1]);
sTorchPos.setValue(torchPos);
sTorchDir.setValue(torchDir);
sTorchOn.setValue(0);
const sMateTorch = scope.resolve('uMateTorch[0]'),
  sMateDir = scope.resolve('uMateDir[0]'),
  sMateCount = scope.resolve('uMateCount');
const mateTorch = new Float32Array(MATE_TORCHES * 4),
  mateDir = new Float32Array(MATE_TORCHES * 3);
sMateTorch.setValue(mateTorch);
sMateDir.setValue(mateDir);
sMateCount.setValue(0);
scope.resolve('uAmbLo').setValue([0.4, 0.34, 0.5]);
scope.resolve('uAmbHi').setValue([0.56, 0.58, 0.72]);
scope.resolve('uSunCol').setValue([0.4, 0.34, 0.3]);
scope.resolve('uGrade').setValue([1, 1, 1]);
scope.resolve('uLampWarm').setValue([0.64, 0.45, 0.22]);
scope.resolve('uLampCool').setValue([0.36, 0.44, 0.5]);
sTime.setValue(0);
scope.resolve('uCeilLight').setValue([0.56, 0.56, 0.58]);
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
setShade(null);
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
): void {
  scope.resolve('uSurfaceMap').setValue(surfaces ?? blankLight);
  scope.resolve('uLightMap').setValue(tex ?? blankLight);
  scope.resolve('uLightScale').setValue([1 / (w * levels), 1 / h]);
  scope.resolve('uLightLv').setValue([levels, storey, 0.5 / (tex ?? blankLight).width]);
}
setLightMap(null);
/** Per-chapter fog. */
export function setFog(color: number, near: number, far: number): void {
  scope.resolve('uFogCol').setValue(rgb(color));
  scope.resolve('uFogRange').setValue([near, far]);
}
export type V3 = [number, number, number];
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
  scope.resolve('uLampWarm').setValue([0.64 * wk, 0.45 * wk, 0.22 * wk]);
  scope.resolve('uLampCool').setValue([0.36 * ck, 0.44 * ck, 0.5 * ck]);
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
/** A teammate's beam: where it starts and which way it points (unit length). */
export interface MateTorch {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
}
/** Teammates' flashlights to light the world with (all of them on): the first MATE_TORCHES of `list`; the rest of the slots go dark. */
export function setMateTorches(list: readonly MateTorch[]): void {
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
}

// ----------------------------------------------------------------- entities
/** Entity drawing `mesh` once per material (e.g. toon pass + ink hull). */
export function meshEntity(
  mesh: pc.Mesh | pc.Mesh[],
  mats: pc.Material | pc.Material[],
  layer = WORLD,
  name?: string,
): pc.Entity {
  const e = new pc.Entity(name);
  const ms = Array.isArray(mats) ? mats : [mats];
  const meshInstances = ms.map((m, i) => draw(Array.isArray(mesh) ? mesh[i] : mesh, m));
  e.addComponent('render', {
    meshInstances,
    castShadows: false,
    receiveShadows: false,
    layers: [layer],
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
    anisotropy: aniso,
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
/** Collects static coloured primitives and bakes them into one toon mesh + one ink hull. */
export class Batch {
  private solids: Geo[] = [];
  private hulls: Geo[] = [];
  /** Per hull: the index of the solid it outlines (-1: a group's or a pre-built one). For `trimHulls`. */
  private owners: number[] = [];

  add(
    g: Geo,
    color: number,
    m: pc.Mat4,
    outline: 'box' | 'smooth' | 'none' = 'box',
    thickness = 0.03,
  ): void {
    this.solids.push(make(g, color, m));
    if (outline === 'box') {
      const s = m.getScale();
      this.hulls.push(
        make(inflateBox(g, thickness / s.x, thickness / s.y, thickness / s.z), undefined, m),
      );
      this.owners.push(this.solids.length - 1);
    } else if (outline === 'smooth') {
      this.hulls.push(inflateSmooth(make(g, undefined, m), thickness));
      this.owners.push(this.solids.length - 1);
    }
  }

  /**
   * Item models (guns, close-in weapons, throwables): trim each part's outline where the part ends inside
   * another (geo.ts `trimHulls`), so it no longer pokes a dark sliver out through that part's sides. Call
   * before `build`/`take`. Not for the world batches: it compares every part with every other.
   */
  trimHulls(): void {
    const parts = this.solids.map((solid) => ({ solid, hull: null as Geo | null }));
    this.owners.forEach((o, k) => {
      if (o >= 0) parts[o].hull = this.hulls[k];
    });
    trimHulls(parts);
    this.owners.forEach((o, k) => {
      if (o >= 0) this.hulls[k] = parts[o].hull!;
    });
  }

  /**
   * Axis-aligned boxes [w, h, d, color, x, y, z] that read as one shape (a trigger guard, a finger loop):
   * each drawn without its own outline, and one `unionHull` outline `thickness` thick round them all.
   */
  group(
    parts: readonly (readonly [number, number, number, number, number, number, number])[],
    thickness = 0.03,
  ): void {
    const unit = box();
    for (const [w, h, d, color, x, y, z] of parts)
      this.solids.push(make(unit, color, trs(x, y, z, 0, 0, 0, w, h, d)));
    this.hulls.push(
      unionHull(
        parts.map(([w, h, d, , x, y, z]) => ({
          lo: [x - w / 2, y - h / 2, z - d / 2],
          hi: [x + w / 2, y + h / 2, z + d / 2],
        })),
        thickness,
      ),
    );
    this.owners.push(-1);
  }

  /** Pre-built world-space geometry: `solid` is toon shaded, `hull` (already inflated, outward winding) is drawn as ink. */
  raw(solid: Geo | null, hull?: Geo): void {
    if (solid && solid.idx.length) this.solids.push(solid);
    if (hull && hull.idx.length) {
      this.hulls.push(hull);
      this.owners.push(-1);
    }
  }

  /** Hands over the collected geometry (toon solids, ink hulls) and empties the batch. */
  take(): { solids: Geo[]; hulls: Geo[] } {
    const out = { solids: this.solids, hulls: this.hulls };
    this.solids = [];
    this.hulls = [];
    this.owners = [];
    return out;
  }

  /** `vm` = first-person materials (no fog, no flashlight). Meshes are appended to `track` so the owner can free them. */
  build(layer = WORLD, vm = false, track?: pc.Mesh[]): pc.Entity {
    const e = new pc.Entity();
    const { solids, hulls } = this.take();
    const mk = (g: Geo) => {
      const m = toMesh(device, g);
      track?.push(m);
      return m;
    };
    if (solids.length) e.addChild(meshEntity(mk(merge(solids)), vm ? toonVM : toonMat, layer));
    // The ink materials are unlit, so hull meshes are uploaded without normals (12 bytes a vertex saved).
    if (hulls.length)
      e.addChild(meshEntity(mk({ ...merge(hulls), nor: [] }), vm ? inkBackVM : inkBack, layer));
    return e;
  }
}

const boxCache = new Map<string, [pc.Mesh, pc.Mesh]>();
/** A single outlined toon box, for the handful of animated props. */
export function inkBox(
  w: number,
  h: number,
  d: number,
  color: number,
  t = 0.03,
  layer = WORLD,
  vm = false,
): pc.Entity {
  const key = [w, h, d, color, t].join('|');
  let pair = boxCache.get(key);
  if (!pair) {
    const g = make(box(), color, new pc.Mat4().setScale(w, h, d));
    pair = [toMesh(device, g), toMesh(device, { ...inflateBox(g, t, t, t), nor: [] })];
    boxCache.set(key, pair);
  }
  return meshEntity(pair, vm ? [toonVM, inkBackVM] : [toonMat, inkBack], layer);
}

// ------------------------------------------------------------ shader prewarm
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
export function prewarmShaders(): void {
  const temp: pc.Material[] = [];
  const mk = <M extends pc.Material>(m: M): M => {
    temp.push(m);
    return m;
  };
  const mats: pc.Material[] = [
    toonMat,
    toonInkMat,
    toonVM,
    outlineMat,
    toonPartsMat,
    outlinePartsMat,
    hordeToonMat,
    hordeInkMat,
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
    mk(makeOutline(0.02)),
  ];
  for (const layer of app.scene.layers.layerList)
    for (const mi of layer.meshInstances) if (mi.material) mats.push(mi.material);
  // One degenerate triangle with every attribute any of the programs reads.
  const mesh = new pc.Mesh(device);
  mesh.setPositions(new Float32Array(9).fill(-1000));
  mesh.setNormals(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]));
  mesh.setColors32(new Uint8Array(12).fill(255));
  mesh.setUvs(0, new Float32Array(6));
  mesh.setIndices(new Uint16Array([0, 1, 2]));
  mesh.update(pc.PRIMITIVE_TRIANGLES);
  // An instance of all zeros puts every vertex at the origin: still nothing drawn.
  const vbs = new Map<pc.VertexFormat, pc.VertexBuffer>();
  const parts = new Float32Array(SURVIVOR_PARTS * 12);
  const meshInstances: pc.MeshInstance[] = [];
  for (const m of mats) {
    if (!(m instanceof pc.ShaderMaterial) || !m.shaderDesc) continue;
    const attrs = m.shaderDesc.attributes ?? {},
      format = 'aN0' in attrs ? HORDE_FORMAT : 'aI0' in attrs ? INST_FORMAT : null;
    const key = `${m.shaderDesc.uniqueName}|${format ? 'i' : ''}`;
    if (warmed.has(key)) continue;
    warmed.add(key);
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
  let frames = 0;
  const done = (): void => {
    if (++frames < 2) return;
    app.off('frameend', done);
    e.destroy();
    mesh.destroy();
    for (const vb of vbs.values()) vb.destroy();
    for (const m of temp) m.destroy();
  };
  app.on('frameend', done);
}
