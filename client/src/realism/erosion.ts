// Age is tied to the assembly. Water wicks through grout, paint flakes first
// at a slab edge and the cleaner has trouble reaching the corners.
// Uses the same original periodic weather and stone fields as the exterior.
export const tiles = /* glsl */ `
            // Upper four bits are bordering walls inside this two-metre
            // cell. A cut at a doorway also cuts the inlaid perimeter.
            int border=int(fixtures.a)>>4;
            vec2 along=mod(plane,2.);
            float seat=2.;
            if((border&1)!=0)seat=min(seat,along.x);
            if((border&2)!=0)seat=min(seat,2.-along.x);
            if((border&4)!=0)seat=min(seat,along.y);
            if((border&8)!=0)seat=min(seat,2.-along.y);
            float prec=max(.001,.5*(footprint.x+footprint.y));
            vec2 crisp=1.-smoothstep(vec2(.071),vec2(.264),footprint);
            float replacement=step(.968,bond);
            vec3 colour=kind==5.?vec3(.281,.384,.369):vec3(.386,.331,.261);
            float band=smoothstep(.251-prec,.251+prec,seat)*(1.-smoothstep(.499-prec,.499+prec,seat));
            float line=1.-smoothstep(.011-prec,.011+prec,abs(seat-.552));
            float dirt=smoothstep(.35,.714,.41*runoff.r+.32*stains.g+.2*grit.b+.18*patina.g);
            float chalk=smoothstep(.237,.61,patina.g*.51+fine.b*.3+.22*grit.b);
            float edge=1.-smoothstep(.067,1.179,seat+.26*(patina.g-.5));
            base=mix(base,colour*(.732+.28*bond),max(.74*line,band*.887)*(.63+.37*chalk));
            base=mix(base,vec3(.58,.473,.332)*(.86+.25*patina.g),.32*replacement);
            base*=.99-.43*edge*dirt-.117*abrasion;
            // Chipped corners and lime exposed at the edge of loose tiles.
            float jointDist=min(mm.x,mm.y);
            float corner=length(mm);
            float fractured=smoothstep(.847,.996,hash21(floor(grid)+vec2(32.,6.)));
            float loose=smoothstep(.08,.516,fractured*dirt*1.71);
            float pit=1.-smoothstep(.005-prec,.005+prec,jointDist-(.011+loose*.008)*(patina.a-.475)*2.);
            pit=max(pit,1.-smoothstep(.036-prec,.046+prec,corner+.034*(grit.b-.462)));
            pit*=.698*dirt*loose*min(crisp.x,crisp.y);
            vec3 bed=vec3(.265,.217,.154)*(.39+grit.a*.72);
            base=mix(base,bed,pit);
            float ledge=fractured*max(rim.x,rim.y);
            base*=1.-.139*ledge;
            slope+=.128*sign(local)*ledge;
            strength+=.352*pit;
            polish*=1.-(.79*pit+.231*edge);
`;
export const scuff = /* glsl */ `
        if(tile+wood>.5){
          // A rotary cleaner leaves cloudy arcs of old wax and two
          // long trolley scuffs. Warp their centres once per bay.
          vec2 bay=mat2(.864,.502,-.502,.864)*plane;
          vec2 cell=floor(bay*.441);
          vec2 spot=fract(bay*.441)-.5;
          float w=hash21(cell);
          vec2 centre=vec2(fract(31.13*w),fract(73.42*w))-.5;
          vec2 mark=spot+centre*.227;
          float shine=length(mark)+.0037*(patina.r-.5);
          float thin=max(.001,min(.11,footprint.x+footprint.y));
          float wax=sin(shine*517.)+.48*cos(shine*777.);
          float grip=(1.-smoothstep(.157,.353,shine))*(.8*patina.r+.2*grit.g);
          float wheel=abs(dot(mark,vec2(1.,centre.y)));
          float skid=(1.-smoothstep(.004,.017+thin*.15,abs(wheel-.067)))*grip;
          float scatter=smoothstep(.56,.72,.31*patina.a+.54*runoff.a+.19*grit.a+.156*stains.g);
          float grime=smoothstep(.35,.77,.48*finish.r+.62*patina.g+.21*(stains.g-.42)+.19*(grit.a-.5));
          float cut=smoothstep(.445,.684,grime+.59*scatter);
          float arc=wax*grip*(1.-smoothstep(.001,.017,thin));
          base*=1.-.263*skid-.113*cut+.037*arc;
          base=mix(base,vec3(.268,.201,.146),grime*(.19+.29*cut));
          rough=clamp(rough+.062*arc+.125*cut-.157*grip,.234,.918);
        }
`;
export const plaster = /* glsl */ `
          // Salt and old paint. Three distinct exposed strata, chalky
          // edges and a few open cracks in the underlying concrete.
          float moist=clamp(.35*crown+.637*foot+.22*spill+.48*(stains.r-.5)+.51*(runoff.r-.48),0.,1.);
          float flaky=.438*stains.g+.29*patina.a+.138*grit.b+.123*patina.g+.143*moist;
          float leak=smoothstep(.536,.688,.66*stains.a+.33*patina.r+.118*crown);
          flaky+=.084*(leak-.334);
          float lift=smoothstep(.596,.636,flaky);
          float peel=smoothstep(.629,.676,flaky);
          float under=smoothstep(.672,.732,flaky+.072*patina.b);
          float wash=moist*smoothstep(.41,.63,.42*runoff.g+.59*runoff.a);
          vec3 undercoat=vec3(.469,.429,.33)*(.798+.318*patina.g);
          vec3 masonry=vec3(.32,.292,.239)*(.581+.446*grit.b+.34*grit.a);
          base=mix(base,base*vec3(.796,.674,.58),wash);
          base=mix(base,undercoat,peel);
          base=mix(base,masonry,.719*under);
          base*=1.+.115*(lift-peel)-.132*(peel-under);
          float ridges=(lift-peel)+.763*(peel-under);
          slope+=(grit.rg-.5)*.944*ridges;
          strength=.367+.675*peel+.36*ridges+wash*.21;
          ao*=1.-.224*peel-.154*moist;
          rough=.706+.143*under-.264*wash;
`;
export const ceiling = /* glsl */ `
        // Perforations in mineral fibre ceiling pads. Water leaves a dark
        // tide mark around the stain and can rust out the T bars.
        vec2 pad=plane;
        vec2 mm=abs(fract(pad)-.5);
        float variation=hash21(floor(pad));
        float aa=clamp(max(footprint.x,footprint.y)*.78,.001,.11);
        float metalEdge=float(kind==4.||kind==5.||kind==8.)*smoothstep(.488-aa,.488+aa,max(mm.x,mm.y))*min(1.,.014/aa);
        float pock=smoothstep(.482,.673,grit.a*.72+grit.b*.42);
        float damage=.55*stains.a+.37*patina.r+.08*grit.b+.069*variation-.048;
        float border=smoothstep(.611,.646,damage);
        float blemish=smoothstep(.642,.731,damage);
        base*=.867+.083*variation+.435*(age-.066*pock)-pock*.126;
        base=mix(base,base*vec3(.54,.411,.306),.676*border-.39*blemish);
        base=mix(base,vec3(.274,.249,.203)+.131*grit.a,metalEdge*(.497+.27*border));
        ao*=1.-.196*border;
        strength=.46+.275*border;
`;
