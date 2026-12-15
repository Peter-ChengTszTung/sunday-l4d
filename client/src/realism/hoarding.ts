import { M } from './forge';
// Opaque hoarding behind a fine diamond screen. The passage really is
// blocked here. Derivative filtering keeps the wires from flashing during
// a strafe without introducing alpha or extra depth submissions.
export const screen = /* glsl */ `
    if(tag==${M.hoarding}.) {
      float panel=floor(plane.x*.5);
      float key=hash21(vec2(panel,side));
      float u=fract(plane.x*.5);
      float edge=2.*min(u,1.-u);
      float tension=4.*u*(1.-u);
      float curl=plane.y+(.13+.26*key)*tension+.082*runoff.r+.22*key;
      float crease=sin(curl*(5.21+2.4*key)+5.*stains.r+.4*sin(plane.x*3.4));
      float roll=sin(plane.x*11.+grit.a+.46*sin(curl*4.62));
      float mould=smoothstep(.36,.87,.85*foot+.46*runoff.g+.21*spill);
      vec3 screen=raw*(.951+age*.835+.092*crease+.029*roll);
      screen*=.93+.097*key+.111*stains.g-.15*spill;
      screen=mix(screen,vec3(.223,.199,.137)+.052*roll,mould*.73);
      float wornEdge=abs(2.*u-.11);
      float stripe=1.-smoothstep(.025,.048+footprint.x,wornEdge);
      screen*=1.-.29*stripe;
      // Two wire directions with alternating knuckles. The gentle bulge
      // of the mesh does not follow the deeper folds in the backing.
      vec2 line=vec2(plane.x,plane.y+.038*tension*(.41+key)+.022*patina.g);
      vec2 net=(line.xx+vec2(line.y,-line.y))*9.;
      float blur=(footprint.x+footprint.y)*4.5;
      float gain=1.-smoothstep(.12,.39,blur);
      vec2 frac=fract(net+.5)-.5;
      vec2 wire=(1.-smoothstep(vec2(.026-blur),vec2(.029+blur),abs(frac)))*gain;
      float strand=max(wire.x,wire.y);
      vec2 glow=wire*clamp(-frac*32.,-1.,1.);
      float shine=dot(glow,vec2(.24,.29))+.83;
      vec3 zinc=mix(vec3(.44,.46,.432),vec3(.31,.204,.132),.64*spill+.35*mould);
      vec2 shade=fract(net+vec2(.344,.518))-.5;
      float occluder=1.-smoothstep(.022,.087+blur,min(abs(shade.x),abs(shade.y)));
      base=mix(screen*(1.-.29*gain*occluder),shine*zinc,strand);
      ao=(.611+.389*smoothstep(.024,.249,edge))*(.86+.127*tension)*(1.-.37*foot);
      metal=.51*strand;
      rough=.79-.34*strand+.055*grit.b;
      slope=vec2(.78*glow.x+.51*glow.y+.041*roll,.72*(glow.x-glow.y)+.062*crease);
      strength=.806;
    }
`;
