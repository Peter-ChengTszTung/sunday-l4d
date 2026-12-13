// Old traffic that has worked its way into the floor. Four independent
// coverage fields in physical units. Project at different scales, angles
// and offsets in the shader. No baked-in colour, light or fresh prints.
import { seedStream } from './grain';
const { PI, sin, cos, max, min, abs, round, ceil, floor } = Math;
export const RESIDUE_SIZE = 1024;
export function residue(seed = 115358) {
  const n = RESIDUE_SIZE,
    mask = n - 1;
  const paint = new Uint8Array(n * n * 4);
  const r = seedStream(seed);
  // Midpoint rasterisation in texel space. Wrap at all four edges,
  // including the ends of sweeping marks and the satellite droplets.
  let lane = 0,
    size = 1;
  const dab = (
    x: number,
    z: number,
    a: number,
    b: number,
    angle: number,
    weight: number,
    feather = 0.31,
  ) => {
    const c = cos(angle),
      s = sin(angle);
    a *= size;
    b *= size;
    x *= size;
    z *= size;
    const w = ceil(abs(c * a) + abs(s * b)),
      h = ceil(abs(s * a) + abs(c * b));
    const gain = 255 * weight;
    for (let j = floor(z - h); j <= z + h; j++) {
      const dx = -c * x + s * (j - z),
        dz = s * x + c * (j - z);
      const start = (j & mask) * n * 4 + lane;
      for (let i = floor(x - w); i <= x + w; i++) {
        const u = (dx + c * i) / a,
          v = (dz - s * i) / b;
        const d = 1 - u * u - v * v;
        if (d <= 0) continue;
        const k = start + (i & mask) * 4;
        paint[k] = max(paint[k], round(gain * min(1, d / feather)));
      }
    }
  };
  // Tyres turn through a yard. Shoulder scum, fine ribs, and a broken
  // contact in the middle of the track as the suspension unloads.
  size = n / 13.9;
  for (let j = 0; j < 6; j++) {
    const dx = r() * 13.9,
      dz = r() * 13.9,
      phase = r() * PI;
    const turn = j % 2 ? 0.9 : 0.39,
      radius = 4.6 + r() * 4.6;
    const value = 0.63 + 0.32 * r();
    const span = ceil(turn * radius * 38);
    const width = 1.53 + r() * 0.38;
    for (let i = 0; i < span; i++) {
      const t = i / span,
        a = phase + t * turn;
      const k =
        value *
        min(1, t * 9, (1 - t) * 6) *
        (0.8 + 0.2 * sin(phase * 16 + t * 29)) *
        (0.54 + 0.46 * r());
      for (const side of [-1, 1]) {
        const rad = radius + width * 0.5 * side;
        const x = dx + rad * cos(a),
          z = dz + rad * sin(a);
        dab(x, z, 0.151, 0.056, a, k * 0.39, 0.83);
        for (const part of [-3, -1, 1, 3]) {
          const d = part * 0.031;
          dab(x + d * cos(a), z + d * sin(a), 0.025, 0.037, a + side * 0.13, k, 0.45);
        }
      }
    }
  }
  // Heel, arch, ball and toe lugs arranged in staggered strides. Stamp
  // faded pairs, scuffs and partial contacts, never a trail objective.
  lane = 1;
  size = n / 5.47;
  for (let j = 0; j < 18; j++) {
    const a = PI * r(),
      depth = 0.46 + 0.51 * r();
    let x = r() * 5.47,
      z = r() * 5.47;
    const step = 0.462 + r() * 0.298,
      count = 2 + floor(r() * 6);
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1;
      const t = a + side * (0.069 + 0.21 * r()) + 0.097 * sin(0.84 * i);
      const dx = x + 0.117 * side * cos(a),
        dz = z + 0.117 * side * sin(a);
      const k = depth * (1 - i / (count + 1)) * (0.6 + 0.4 * r());
      const pad = (u: number, v: number, w: number, h: number, bias: number, s: number) => {
        dab(dx + u * cos(t) - v * sin(t), dz + u * sin(t) + v * cos(t), w, h, t + bias, k * s);
      };
      pad(0, 0.012, 0.059, 0.145, 0, 0.21);
      pad(0, -0.091, 0.04, 0.061, 0.15 * side, 0.32);
      for (let p = -1; p <= 1; p++) {
        pad(0, p * 0.024 - 0.09, 0.038, 0.009, 0.076 * side, 0.46 + 0.51 * r());
      }
      for (let o = 0; o < 6; o++) {
        const reach = o === 5 ? 0.012 : 0.021;
        for (const g of [-1, 1])
          pad(g * reach, 0.009 + o * 0.024, reach + 0.008, 0.0096, g * 0.247, 0.51 + 0.49 * r());
      }
      pad(side * 0.032, -0.029, 0.011, 0.028, 0.109 * side, 0.67);
      if (r() < 0.29) pad(0, -0.191, 0.033, 0.083, 0.091, 0.357);
      x -= sin(a) * step;
      z += cos(a) * step;
    }
  }
  // Dry residue with a meniscus, thin runs and separate dots. An outer
  // high-density rim marks the last receding edge of each pool.
  lane = 2;
  size = n / 7.57;
  for (let j = 0; j < 19; j++) {
    const x0 = r() * 7.57,
      z0 = r() * 7.57,
      a = r() * PI * 2;
    const s = 0.071 + 0.528 * r() ** 2,
      w = 0.47 + 0.49 * r(),
      stretch = 0.54 + r();
    for (let l = 0; l < 31; l++) {
      const x = x0 + s * (r() - 0.46) * 1.47,
        z = z0 + s * (r() - 0.61) * 1.5;
      const q = s * (0.069 + 0.44 * r());
      dab(x, z, q * stretch, q, a + 0.36 * r(), w * (0.71 + 0.28 * r()), 0.14);
    }
    const d = 0.7 + r() * 1.4;
    for (let i = 0; i < 152; i++) {
      const t = r(),
        q = 0.004 + (0.011 + 0.043 * r() ** 3) * (1 - 0.56 * t);
      const along = t * d,
        off = (0.31 + s) * (0.51 - r()) * (0.24 + t * 0.9);
      dab(
        x0 + along * cos(a) - off * sin(a),
        z0 + along * sin(a) + off * cos(a),
        q * (1 + r()),
        q,
        a,
        w * (0.33 + 0.67 * r()),
      );
    }
  }
  // Store just the one channel that needs to sample its neighbours.
  const dry = new Uint8Array(n * n);
  for (let i = 0; i < dry.length; i++) dry[i] = paint[4 * i + 2];
  for (let i = 0; i < n * n; i++) {
    const k = i * 4 + 2,
      v = dry[i];
    if (!v) continue;
    const x = i & mask,
      z = floor(i / n);
    const avg =
      0.25 *
      (dry[((x + 3) & mask) + n * z] +
        dry[((x - 3) & mask) + n * z] +
        dry[(i + 3 * n) & (dry.length - 1)] +
        dry[(i - 3 * n) & (dry.length - 1)]);
    // Accumulate toward the dry edge without a halo outside the spill.
    if (avg < v * 0.65) paint[k] = min(255, round(v * 1.26));
  }
  lane = 3;
  size = n / 8.19;
  for (let j = 0; j < 24; j++) {
    const x = r() * 8.19,
      z = r() * 8.19,
      a = r() * PI;
    const w = 0.44 + 0.46 * r(),
      span = 0.14 + r() ** 2 * 2.31,
      bend = r() - 0.5;
    const width = 0.29 + 0.46 * r();
    const steps = ceil(span * 55);
    for (let i = 0; i < steps; i++) {
      const t = i / steps,
        yaw = a + t * bend;
      const dx = x + span * t * cos(yaw),
        dz = z + span * t * sin(yaw);
      const value = w * min(1, t * 7, (1 - t) * 11) * (0.62 + 0.38 * r());
      for (const offset of j % 2 ? [0, 0.034] : [-width * 0.5, width * 0.5]) {
        const x0 = dx - sin(a + 2 * t * bend) * offset,
          z0 = dz + cos(a + 2 * t * bend) * offset;
        dab(x0, z0, 0.044, 0.028, yaw, value * 0.42);
        dab(x0, z0, 0.024, 0.009, yaw, value);
      }
    }
  }
  return paint;
}

// Mips filtered from the unwarped projection. Independent frequencies
// keep a spill from leaving the same set of tracks in every room.
export const oldTraffic = /* glsl */ `
        if(lawn<.5 && kind<10.) {
          vec2 origin=plane+vec2(7.936*lv,-5.179*lv);
          vec2 bleed=.083*(patina.rg-.5)+.013*(grit.rg-.5);
          mat2 drift=mat2(.377,.926,-.926,.377)/7.57;
          mat2 axle=mat2(.889,-.458,.458,.889)/8.19;
          mat2 sole=mat2(.967,.254,-.254,.967)/5.47;
          float tide=textureGrad(uResidue,drift*(origin+2.2*bleed),drift*dx,drift*dy).b;
          float drag=textureGrad(uResidue,axle*(origin+.053*bleed),axle*dx,axle*dy).a;
          // Choose a different piece of the plate every five metres.
          // Fall off in a broad, uneven band before changing orientation.
          vec2 field=sole*origin;
          float stamp=hash21(floor(field)+vec2(.577,3.13));
          vec2 ends=abs(fract(field)-.5);
          float hide=1.-smoothstep(.351,.493,max(ends.x,ends.y)+.036*(stains.r-.5));
          vec2 mirror=step(vec2(.5),fract(stamp*vec2(13.,17.)))*2.-1.;
          float steps=hide*textureGrad(uResidue,field*mirror+vec2(29.,31.)*stamp,
                       (sole*dx)*mirror,(sole*dy)*mirror).g;
          float motors=0.;
          if(kind==1. || kind==7.) {
            motors=textureGrad(uResidue,(origin.yx+.19*bleed)/13.9,dx.yx/13.9,dy.yx/13.9).r;
          }
          // A gently warped, large-scale distribution of wet and dry
          // areas, independent of the aggregate and the grout pattern.
          mat2 seep=mat2(.654,-.757,.757,.654)*.02913;
          vec4 large=textureGrad(uWeather,seep*origin+.097*(stains.ag-.5),seep*dx,seep*dy);
          float grime=.52*large.g+.25*patina.a+.23*stains.r+.22*coarse;
          float gritMask=smoothstep(.37,.71,grime+.24*(grit.b-.44));
          float dry=1.-smoothstep(.317,.629,large.r+.241*(stains.g-.49));
          float track=(.717*steps+.58*drag+.61*motors)*(.29+.98*gritMask);
          float moisture=tide*smoothstep(.298,.577,grime+.13*(large.a-.5));
          float scoured=smoothstep(.287,.624,.38*patina.r+.50*grit.b+.159*stains.a);
          float residue=moisture*(.256+.236*gritMask+.438*scoured);
          float rings=smoothstep(.421,.774,residue+.47*coarse);
          vec3 grimeDye=mix(vec3(.57,.426,.292),vec3(.426,.274,.21),dry);
          float faded=1.-.64*road-.43*puddle;
          float k=smoothstep(.471,.728,grime+bleed.x+.203*finish.r);
          base*=1.-max(0.,faded)*k*(.146+.163*dry);
          base=mix(base,base*grimeDye+vec3(.053,.031,.018),sat((residue+.12*rings)*(.831-.339*road)));
          base*=1.-min(.51,track*(.78-.32*puddle));
          rough=mix(rough,.864,min(.75,.7*track+.34*residue*dry));
          rough=mix(rough,.291,.66*residue*(1.-dry));
          strength+=.49*rings+.117*track;
        }
`;

// Stagger whole boards in runs. The offset is constant along the grain.
// A worn tongue exposes softer fibres before its neighbours fail.
export const wornBoards = /* glsl */ `
            float t=hash21(floor(grid)+vec2(19.1,7.)),
                  grain=hash21(floor(grid)+vec2(4.,.81));
            float split=smoothstep(.687,.936,t)*smoothstep(.438,.582,stains.g+.23*(grit.b-.461));
            float width=clamp(footprint.y,.0003,.076);
            float tongue=1.-smoothstep(.0041-width,.009+width,
                mm.y-.024*split*(fibers.r+fibers.a-.733));
            tongue*=split*min(.991,.019/width);
            float bare=smoothstep(.654,.769,.29*grit.a+.43*stains.r+.29*fibers.g+.19*t);
            float warp=(.76+.45*grain)*(.947+.38*(fibers.r-.5));
            base=mix(base,vec3(.431,.316,.223),.32);
            base*=.953+.629*(fibers.r-.49)+.27*(fibers.a-.52);
            base*=vec3(.933+.093*bond,.958+.119*grain,.981+.128*grain);
            base=mix(base,vec3(.527,.413,.313)*warp,.44*bare);
            base*=1.-.47*tongue;
            slope.y+=(fibers.g-.52)*.51+.27*sign(local.y)*tongue;
            polish=mix(polish,.62+.19*bond,.517)*(1.-.69*bare-.23*tongue);
`;

export const slabEdges = /* glsl */ `
          if(kind==7.) {
            float age=smoothstep(.462,.723,.52*patina.g+.29*stains.a+.178*grit.a+.143*bond);
            float nearJoint=min(mm.x,mm.y);
            float chipped=smoothstep(.531,.711,.46*stains.g+.41*grit.b+.29*age);
            float hole=nearJoint-.063*chipped-.117*crack;
            float fadeEdge=1.-smoothstep(.036,.128,length(footprint));
            float spall=(1.-smoothstep(-.003,.018,hole))*fadeEdge*chipped;
            float lip=(1.-smoothstep(.013,.137,abs(nearJoint-.06)+.039*(grit.b-.5)))*age;
            float remnant=step(.938,bond);
            float spot=smoothstep(.463,.69,.46*grit.a+.12*patina.a+.489*stains.r);
            base=mix(base,base*vec3(.791,.757,.691),.83*lip+.12*age);
            base*=1.-.162*remnant-.31*spall;
            base+=vec3(.047,.042,.036)*spot*lip;
            base=mix(base,vec3(.143,.129,.11)+.059*grit.b,.83*seam);
            strength+=.684*spall+.32*age;
            slope+=sign(local)*.234*spall;
            polish+=.087*spot;
          }
`;
