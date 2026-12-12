import { M } from './forge';

// The same local-space ray serves the unpowered coach, the flood of
// emergency light on startup and the fully lit carriage. No transparent
// layers over the uprights. Emit only inside the car nearest the switch.
export const cabin = /* glsl */ `
      if(tag==${M.shuttle}.||tag==${M.tram}.){
        bool tram = tag==${M.tram}.;
        float power=uDepot.z*float(distance(vW.xz,uDepot.xy)<13.);
        float span=tram?11.42:6.9;
        float width=tram?1.185:1.273;
        vec3 o=vBind, d=-normalize(vModelView);
        float crossX=(width-sign(d.x)*o.x)/max(.0001,abs(d.x));
        float crossZ=(span-sign(d.z)*o.z)/max(.0001,abs(d.z));
        float top=(d.y>0.?2.35-o.y:o.y-.697)/max(.0001,abs(d.y));
        float t=max(.05,min(top,min(crossX,crossZ)));
        vec3 q=o+d*t;
        float row=tram?1.237:1.163;
        float panel=abs(fract(q.z/row+.5)-.5);
        float sash=1.-smoothstep(.386,.462,panel);
        float through=sash*smoothstep(1.526,1.6,q.y)*(1.-smoothstep(2.131,2.192,q.y));
        through*=step(width-.05,abs(q.x));
        vec3 strip=tram?vec3(1.,.584,.244):vec3(.601,.851,1.);
        float bank=hash21(vec2(floor(q.z/2.3),13.));
        float lamp=1.-smoothstep(.052,.091,abs(abs(q.x)-.491));
        lamp*=step(2.328,q.y)*(1.-smoothstep(.438,.49,abs(fract(q.z/2.3)-.5)));
        float beam=1.-smoothstep(.031,.055,abs(fract(q.z/row+.13)-.5)*row);
        float cove=smoothstep(.56,1.18,abs(q.x))*(1.-smoothstep(2.22,2.37,q.y));
        float source=(.142+.265*smoothstep(1.673,2.365,q.y)+lamp*2.73)*(.49+.51*bank);
        source*=1.-.25*cove-.21*beam-.33*through;
        // The cab is partitioned off from the brighter passenger compartment.
        source*=1.-.397*smoothstep(span-1.78,span-.78,abs(o.z));
        vec3 interior=vec3(.004,.008,.011)+(.124*day+.024)*through*vec3(.591,.767,.885);
        interior+=power*strip*source*(.53+.47*smoothstep(.968,2.137,q.y));
        // Two seat backs, posts and a brass handrail at different depths.
        for(int j=0;j<2;j++){
          float side=j==0?-1.:1.;
          float at=(.784*side-o.x)*d.x/max(.0001,d.x*d.x);
          vec3 p=o+d*clamp(at,0.,t);
          vec2 cap=max(abs(vec2(p.y-1.207,(fract(p.z/row+.07)-.5)*row))-vec2(.282,.116),0.);
          float vinyl=1.-smoothstep(.077,.119,length(cap));
          vec2 back=vec2(p.y-1.558,(fract(p.z/row+.07)-.5)*row);
          vinyl=max(vinyl,1.-smoothstep(.87,1.,length(back/vec2(.169,.142))));
          float rail=1.-smoothstep(.011,.03,abs(p.y-2.105));
          float post=1.-smoothstep(.012,.025,abs(fract(p.z/(row*2.)+.17)-.5));
          interior*=1.-step(.0,at)*step(at,t)*max(max(.82*vinyl,.64*post),.58*rail);
        }
        float factor=.314+.601*fifth(1.-nv);
        c=mix(interior,c,factor)+.027*glassWash*(.31+day);
      }else `;
