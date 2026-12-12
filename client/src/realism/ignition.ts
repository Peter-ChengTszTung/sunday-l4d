// Small local, transient light budget shared by all material variants.
// Rank by apparent power. Dense pellets can fill a single slot, while large
// sustained fires keep their light even during a burst of automatic fire.
export const IGNITIONS = 4;
export const sources = /* glsl */ `
  uniform int uHeatCount;
  uniform vec4 uHeat[${IGNITIONS}];
  uniform vec4 uEmission[${IGNITIONS}];
  vec3 hotLight(vec3 delta,int index){
    // Use the luminous area to keep radiance finite near the bulb. Suppress
    // spill onto other building storeys even for a flash wider than a room.
    float d2=dot(delta,delta);
    float t=max(0.,1.-d2*uEmission[index].w);
    t*=1.-smoothstep(2.6,4.1,abs(delta.y));
    return uEmission[index].rgb*(t*t/(uHeat[index].w+d2));
  }
`;
export const localRadiance = /* glsl */ `
    for(int i=0;i<${IGNITIONS};i++){
      if(i>=uHeatCount)break;
      vec3 path=uHeat[i].xyz-vW;
      if(dot(path,path)*uEmission[i].w<1.){
        vec3 lit=directLight(n,eye,path*inversesqrt(max(.00001,dot(path,path))),
                     albedo,specular,max(rough,.374));
        c+=(lit+albedo*.052)*hotLight(path,i)*(1.-contact*.38);
      }
    }
`;
interface Point {
  x: number;
  y: number;
  z: number;
}
class Source {
  x = 0;
  y = 0;
  z = 0;
  energy = 0;
  radius = 0;
  area = 0;
  colour = 0;
  life = 0;
  age = 0;
  rank = 0;
  gain = 0;
}
const rank = (a: Source, b: Source) => b.rank - a.rank;
export class LightBank {
  readonly heat = new Float32Array(IGNITIONS * 4);
  readonly emission = new Float32Array(IGNITIONS * 4);
  readonly entries = Array.from({ length: 32 }, () => new Source());
  count = 0;
  reset() {
    for (const l of this.entries) l.life = 0;
    this.count = 0;
  }
  // life < 0 means continuous. Renew each frame (e.g. burning fuel).
  add(
    p: Point,
    energy: number,
    radius: number,
    area: number,
    colour: number,
    life: number,
    dy = 0,
  ) {
    let l = this.entries[this.entries.length - 1];
    for (const e of this.entries) {
      if (!e.life) {
        l = e;
        break;
      }
      if (
        e.life > 0 &&
        life > 0 &&
        e.colour === colour &&
        Math.abs(e.x - p.x) + Math.abs(e.y - p.y - dy) + Math.abs(e.z - p.z) < 0.21
      ) {
        energy = Math.max(e.energy, energy) + Math.min(energy * 0.18, e.energy * 0.12);
        l = e;
        break;
      }
    }
    l.x = p.x;
    l.y = p.y + dy;
    l.z = p.z;
    l.area = area * area;
    l.radius = radius;
    l.colour = colour;
    l.age = 0;
    l.life = life;
    l.energy = energy;
  }
  pick(dt: number, eye: Point, reduction = 1) {
    let live = 0;
    for (const l of this.entries) {
      l.rank = 0;
      if (!l.life) continue;
      const d2 = (l.x - eye.x) ** 2 + (l.y - eye.y) ** 2 + (l.z - eye.z) ** 2;
      const fade = l.life < 0 ? 1 : Math.max(0, 1 - l.age / l.life);
      l.gain = l.energy * fade * fade * (l.life < 0 ? 1 : reduction);
      l.rank = l.gain / (d2 + 2.6);
      if (l.rank > 0.00042) live++;
      else l.rank = 0;
      l.age += dt;
      if (l.age >= l.life) l.life = 0;
    }
    this.count = Math.min(IGNITIONS, live);
    if (!live) return;
    this.entries.sort(rank);
    const h = this.heat,
      e = this.emission;
    for (let i = 0; i < this.count; i++) {
      const l = this.entries[i],
        j = i * 4;
      h[j] = l.x;
      h[j + 1] = l.y;
      h[j + 2] = l.z;
      h[j + 3] = l.area;
      const k = l.gain / 255;
      e[j] = (l.colour >> 16) * k;
      e[j + 1] = ((l.colour >> 8) & 255) * k;
      e[j + 2] = (l.colour & 255) * k;
      e[j + 3] = 1 / (l.radius * l.radius);
    }
  }
}
