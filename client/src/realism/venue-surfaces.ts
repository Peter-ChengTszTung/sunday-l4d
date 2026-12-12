import { mosaic, diamond, terrazzo } from './venues';

// Ground finishes share the existing projection and chip fields, with
// derivative filtering on sub-pixel metal relief and mortar.
export const venueFloor = /*glsl*/ `
        else if(kind==${mosaic}.){
          vec2 u=plane*6.173;
          vec2 pitch=vec2(1.,1.7320508);
          vec2 a=mod(u,pitch)-.5*pitch;
          vec2 b=mod(u-.5*pitch,pitch)-.5*pitch;
          vec2 loc=dot(a,a)<dot(b,b)?a:b;
          vec2 cell=floor(2.*(u-loc)+.5);
          float variation=hash21(cell);
          float dark=step(.89,variation);
          float edge=max(abs(loc.x),dot(abs(loc),vec2(.5,.8660254)));
          float blur=clamp(3.1*max(footprint.x,footprint.y),.002,.38);
          float joint=smoothstep(.479-blur,.479+blur,edge)*min(1.,.037/blur);
          float seat=1.-smoothstep(.062,.244,max(footprint.x,footprint.y));
          base*=.97+.25*(variation-.5)*seat;
          base=mix(base,vec3(.14,.234,.239),.713*dark*seat);
          base=mix(base,vec3(.212,.217,.193),joint*.762);
          slope-=loc*joint*seat;
          polish*=1.-.81*joint;
          strength=.571;
        }
        else if(kind==${diamond}.){
          vec2 q=plane*vec2(19.,21.);
          vec2 a=fract(q)-.5;
          vec2 b=fract(q+.5)-.5;
          float ridge=min(length(a*vec2(2.61,6.42)),length(b*vec2(6.42,2.61)));
          float filt=min(1.33,13.5*max(footprint.x,footprint.y));
          float cut=1.-smoothstep(.8-filt,.94+filt,ridge);
          float sharp=1.-smoothstep(.17,.91,filt);
          float relief=cut*sharp;
          vec2 recess=.5-abs(fract(plane*.5)-.5);
          float seam=1.-smoothstep(.003,.007+.17*filt*.07,min(recess.x,recess.y));
          base*=.693+.35*relief-.38*seam+.21*grit.a;
          slope+=.28*sign(dot(a,a)-dot(b,b))*sign(a)*relief;
          metal=.68;strength=.931;polish=.36+.38*relief;
        }
        else if(kind==${terrazzo}.){
          // Mineral chips in coloured concrete, with inset brass dividers.
          vec2 along=fract(plane*vec2(.623,.417))-.5;
          vec2 toEdge=(.5-abs(along))*vec2(1.605,2.398);
          float blur=clamp(.54*max(footprint.x,footprint.y),.0007,.09);
          float edge=1.-smoothstep(.006-blur,.006+blur,min(toEdge.x,toEdge.y));
          edge*=min(1.,.009/blur);
          float fleck=smoothstep(.593,.672,fine.b+.41*(grit.a-.5));
          float chip=smoothstep(.617,.671,fine.a+.33*(grit.g-.5));
          base=base*(.98-.32*fleck)+chip*vec3(.122,.093,.071);
          base=mix(base,vec3(.62,.488,.308),edge);
          metal=.57*edge;polish=.765-.287*abrasion;strength=.238;
        }
`;

// Ceiling atlas columns distinguish the existing joists, corrugated
// steel, cast concrete and acoustic tile without another texture read.
export const venueCeiling = /*glsl*/ `
        if(tag==2.){
          vec2 rib=plane*vec2(.36,6.58);
          float line=.5-abs(fract(rib.y)-.5);
          float keep=1.-smoothstep(.041,.22,footprint.y);
          float groove=1.-smoothstep(.003,.033,line);
          float plank=hash21(floor(rib));
          base*=1.+(.146*plank-.07+.66*(fibers.r-.5)-groove*.32)*keep;
          slope.y+=.34*(fibers.g-.48);
          strength=.41;
        }else if(tag==5.){
          // Eight standing seams per 2 m tile. Match the steel atlas
          // (incl. its half-pixel border) and integrate the facet slope
          // across the logical pixel on grazing views.
          float cycles=plane.x*4.;
          float width=4.*footprint.x;
          float blend=1.-smoothstep(.073,.61,width);
          vec2 slopeDir=vec2(sin(6.2831853*cycles),0.);
          float bead=cos(6.2831853*cycles);
          base*=.935+.24*age-.117*bead*blend;
          slope=slope*.401+slopeDir*blend*.214;
          rough=.639-.132*blend;
          strength=.82;metal=.374;
        }else if(tag==1.){
          vec2 grid=fract(plane*vec2(.83333,.20833));
          float groove=1.-smoothstep(.002,.006+.39*footprint.x,min(grid.x,1.-grid.x));
          base*=.986+.81*age-.31*groove;
          strength=1.008;
        }else `;
