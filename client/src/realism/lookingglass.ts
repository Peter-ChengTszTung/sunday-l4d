// Two silvered surfaces may be visible down a corridor. Their cameras
// receive cropped, obliquely clipped frusta. Only the player camera sees
// this laminate layer, so reflection draws cannot sample their own target.
import * as pc from 'playcanvas';
import type { ChapterDef } from '../../../shared/level';
import { app, device, WORLD, meshEntity, whiteTex, warmEffect } from '../gfx';
import { toMesh } from '../geo';
import {
  glazing,
  mirrorVolumes,
  planes,
  reflectedMatrix,
  reflectionProjection,
  remap,
  visibleGlass,
  type Crop,
  type Pane,
} from './reflection';
import { fogSource } from './lighting';
const silverVS = /*glsl*/ `
 attribute vec3 vertex_position;
 attribute vec3 vertex_normal;
 attribute vec4 vertex_color;
 uniform mat4 matrix_view; uniform mat4 matrix_projection;
 varying vec4 vScreen;
 varying vec3 vPos;
 varying vec3 vNormal;
 varying vec2 vSt;
 flat varying float vIndex;
 void main(){
   vPos=vertex_position;
   vNormal=vertex_normal;
   vSt=vertex_color.rg;
   vIndex=floor(vertex_color.b*255.+.5);
   gl_Position=vScreen=matrix_projection * (matrix_view * vec4(vPos,1.));
 }
`;
const silverFS = /*glsl*/ `
 ${fogSource}
 varying vec4 vScreen;
 varying vec3 vPos;
 varying vec3 vNormal;
 varying vec2 vSt;
 flat varying float vIndex;
 uniform sampler2D uPlate0;
 uniform sampler2D uPlate1;
 uniform vec4 uRect0;
 uniform vec4 uRect1;
 uniform vec2 uPanes;
 uniform sampler2D uAggregate;
 uniform sampler2D uWeather;
 uniform vec3 uTorchPos;
 uniform vec3 uTorchDir;
 uniform float uTorchOn;

 // A distant or edge-on partition reads as tarnished glass. Its bright
 // strip moves across the surface as the view tips up to the ceiling.
 vec3 dull(vec3 rd,float k){
   float floorSide=1.-smoothstep(-.143,.044,rd.y);
   vec3 c=mix(vec3(.074,.091,.108),vec3(.102,.121,.146),floorSide);
   float high=smoothstep(.093,.338,rd.y);
   vec2 lit=(vPos.xz+rd.xz*(8.238-vPos.y)/max(.08,rd.y))*.091;
   vec2 bulb=fract(lit)-.5;
   float skylight=exp(-dot(bulb,bulb)*35.);
   return c+vec3(.078,.096,.105)*high*(.336+skylight*1.72)+vec3(.026,.019,.012)*k;
 }
 float footprint(vec2 uv){
   vec2 edge=min(uv,1.-uv);
   return smoothstep(.002,.033,min(edge.x,edge.y));
 }
 void main(){
   vec3 n=normalize(vNormal),toEye=view_position-vPos;
   float distanceTo=length(toEye);
   vec3 viewDir=toEye/distanceTo,ray=reflect(-viewDir,n);
   vec2 coord=vec2(dot(vPos,vec3(n.z,0.,-n.x)),vPos.y);
   vec2 ndc=vScreen.xy/vScreen.w;
   vec4 grain=texture2D(uAggregate,coord*.42);
   vec4 scour=texture2D(uWeather,coord*.237+vec2(.31,.258));
   vec4 rub=texture2D(uWeather,coord*vec2(.933,.313));
   vec2 q=abs(vSt-.5)*2.;
   float e=1.-max(q.x,q.y);
   float patina=smoothstep(.45,.91,scour.r*.54+rub.r*.46+.058*grain.z);
   float edge=1.-smoothstep(.028,.141,e);
   float oxide=1.-smoothstep(-.01,.034,e-.047*(grain.b+scour.r-.94));
   vec2 bow=(vSt-.5)*sin(vSt.yx*3.14159)*.006;
   vec2 bend=bow+(rub.rg-.5)*(.002+.004*edge)+(grain.xy-.5)*(.002+.011*patina);
   vec2 st=ndc+bend;
   vec3 reflection=dull(ray,scour.g);
   if(abs(vIndex-uPanes.x)<.2){
     vec2 uv=st*uRect0.xy+uRect0.zw;
     reflection=mix(reflection,textureLod(uPlate0,uv,.15+.634*patina).rgb,footprint(uv));
   }else if(abs(vIndex-uPanes.y)<.2){
     vec2 uv=st*uRect1.xy+uRect1.zw;
     reflection=mix(reflection,textureLod(uPlate1,uv,.3+.736*patina).rgb,footprint(uv));
   }
   float grazing=pow(1.-max(0.,dot(n,viewDir)),4.);
   vec3 c=reflection*vec3(.864,.941,.922)*(.967+.131*grazing);
   c+=vec3(.014,.024,.023)*(.553+.31*rub.g);
   float mist=patina*.11+edge*.163+clamp(scour.a-.513,0.,.5)*.143;
   c=mix(c,vec3(.128,.147,.153),mist);
   float chips=smoothstep(.739,.99,grain.b*.771+edge*.296+scour.r*.191);
   c=mix(c,vec3(.121,.094,.081)*(.88+.41*grain.g),clamp(oxide*.926+chips*.797,0.,1.));
   // Wiped silver blooms around the reflected source. The opaque backing
   // occludes the torch in the real world just like the wall behind it.
   vec3 lamp=uTorchPos-vPos;
   float beam=smoothstep(.861,.983,-dot(uTorchDir,normalize(lamp)))*uTorchOn;
   float sparkle=exp(-514.*max(0.,1.-dot(normalize(lamp),ray)));
   float beamLight=beam*(.054+.177*mist+.067*(grain.b-.39)+.291*sparkle);
   c+=vec3(1.,.939,.762)*beamLight/(1.+.037*dot(lamp,lamp));
   c*=1.-.32*edge;
   gl_FragColor=vec4(mix(c,uFogCol,smoothstep(uFogRange.x,uFogRange.y,distanceTo)),1.);
 }
`;
function glassMaterial() {
  const m = new pc.ShaderMaterial({
    uniqueName: 'TarnishedSilver',
    attributes: {
      vertex_position: pc.SEMANTIC_POSITION,
      vertex_normal: pc.SEMANTIC_NORMAL,
      vertex_color: pc.SEMANTIC_COLOR,
    },
    vertexGLSL: silverVS,
    fragmentGLSL: silverFS,
  });
  m.update();
  return m;
}

function plate(index: number, width: number, height: number, bodyLayer: number) {
  const map = new pc.Texture(device, {
    name: 'Reflection ' + index,
    width,
    height,
    format: pc.PIXELFORMAT_RGBA8,
    mipmaps: true,
    minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
    magFilter: pc.FILTER_LINEAR,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE,
    addressV: pc.ADDRESS_CLAMP_TO_EDGE,
  });
  const target = new pc.RenderTarget({ colorBuffer: map, depth: true, stencil: false });
  const ent = new pc.Entity('LookingGlass ' + index);
  ent.addComponent('camera', {
    priority: -2 + index,
    layers: [WORLD, bodyLayer],
    renderTarget: target,
    aspectRatioMode: pc.ASPECT_MANUAL,
    aspectRatio: 16 / 9,
    fov: 74,
    nearClip: 0.058,
    farClip: 130,
    clearColor: new pc.Color(0.041, 0.052, 0.061),
  });
  const camera = ent.camera!;
  ent.enabled = false;
  app.root.addChild(ent);
  let active: Crop | undefined;
  const origin = new pc.Vec3(),
    matrix = new pc.Mat4(),
    rot = new pc.Quat(),
    rect = new Float32Array(4);
  camera.calculateProjection = (m) => {
    if (active)
      reflectionProjection(m, ent.getWorldTransform(), active, camera.fov, camera.aspectRatio);
  };
  return {
    map,
    rect,
    entity: ent,
    update(view: pc.Entity | undefined, crop?: Crop) {
      active = crop;
      if (!view || !crop || !view.camera) {
        ent.enabled = false;
        return;
      }
      reflectedMatrix(matrix, view.getWorldTransform(), crop.pane);
      matrix.getTranslation(origin);
      ent.setPosition(origin);
      ent.setRotation(rot.setFromMat4(matrix));
      camera.fov = view.camera.fov;
      camera.aspectRatio = view.camera.aspectRatio;
      remap(crop, rect);
      ent.enabled = true;
    },
    destroy() {
      ent.destroy();
      target.destroy();
      map.destroy();
    },
  };
}
function mirrors(view: pc.Entity, panes: Pane[], surface: pc.ShaderMaterial) {
  const query = new URLSearchParams(location.search);
  const quality = query.get('mirrors');
  const lite = quality === 'low' || (quality !== 'high' && matchMedia('(pointer: coarse)').matches);
  const back = new pc.Layer({ name: 'Reflection only' });
  const silver = new pc.Layer({ name: 'Silver glass' });
  const layers = app.scene.layers;
  const world = layers.getLayerById(WORLD)!;
  layers.insertOpaque(silver, layers.getOpaqueIndex(world) + 1);
  layers.push(back);
  const camera = view.camera!;
  camera.layers = [...camera.layers, silver.id];
  const geometry = toMesh(device, glazing(panes));
  const face = meshEntity(geometry, surface, silver.id, 'Silver glass');
  face.enabled = false;
  app.root.addChild(face);
  const first = plate(0, lite ? 480 : 854, lite ? 270 : 480, back.id);
  const second = lite ? null : plate(1, 480, 288, back.id);
  const keys = new Float32Array(2);
  const volumes = [new pc.Frustum(), new pc.Frustum()];
  const active: pc.Frustum[] = [];
  mirrorVolumes.set(camera, active);
  const vp = new pc.Mat4(),
    inv = new pc.Mat4(),
    proj = new pc.Mat4();
  surface.setParameter('uPlate0', first.map);
  surface.setParameter('uPlate1', second?.map ?? first.map);
  surface.setParameter('uRect0', first.rect);
  surface.setParameter('uRect1', second?.rect ?? first.rect);
  surface.setParameter('uPanes', keys);
  return {
    get layer() {
      return face.enabled ? back.id : undefined;
    },
    update(visible: Crop[]) {
      first.update(view, visible[0]);
      second?.update(view, visible[1]);
      keys[0] = visible[0]?.pane.id ?? -1;
      keys[1] = second ? (visible[1]?.pane.id ?? -1) : -1;
      face.enabled = !!visible[0];
      active.length = 0;
      for (let i = 0; i < (second ? 2 : 1) && i < visible.length; i++) {
        const world = (i === 0 ? first : second!).entity.getWorldTransform();
        reflectionProjection(proj, world, visible[i], camera.fov, camera.aspectRatio);
        vp.mul2(proj, inv.copy(world).invert());
        volumes[i].setFromMat4(vp);
        active.push(volumes[i]);
      }
    },
    destroy() {
      mirrorVolumes.delete(camera);
      first.destroy();
      second?.destroy();
      if (view.camera) camera.layers = camera.layers.filter((id) => id !== silver.id);
      face.destroy();
      geometry.destroy();
      layers.removeOpaque(silver);
      layers.remove(back);
    },
  };
}
export function house(def: ChapterDef, wall: (x: number, z: number, lv: number) => boolean) {
  const panes = planes(def);
  if (!panes.length) return;
  let live: ReturnType<typeof mirrors> | undefined,
    prior: number[] = [];
  const off =
    typeof location === 'undefined' || new URLSearchParams(location.search).get('mirrors') === '0';
  if (off) return;
  // First sight can be in the middle of a fight. Prime the laminate with
  // the other chapter programs, retaining lazy allocation of both cameras
  // and their colour buffers. Supply complete textures even for the
  // degenerate warm-up triangle on WebGL implementations that check them.
  const surface = glassMaterial();
  surface.setParameter('uPlate0', whiteTex);
  surface.setParameter('uPlate1', whiteTex);
  const cancelWarmup = warmEffect(surface, true);
  return {
    get layer() {
      return live?.layer;
    },
    update(view?: pc.Entity) {
      const c = view?.camera;
      if (!view || !c) {
        live?.update([]);
        return false;
      }
      const visible = visibleGlass(
        panes,
        view.getWorldTransform().data,
        c.fov,
        c.aspectRatio,
        prior,
        wall,
      );
      if (visible.length && !live) live = mirrors(view, panes, surface);
      live?.update(visible);
      prior = visible.slice(0, 2).map((v) => v.pane.id);
      return !!visible.length;
    },
    dispose() {
      cancelWarmup();
      live?.destroy();
      surface.destroy();
    },
  };
}
