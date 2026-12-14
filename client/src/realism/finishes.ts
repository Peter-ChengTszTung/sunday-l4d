import { cabin } from './transit-light';
import { lithology } from './terrain';
import { inkplate } from './imprint';
import { BLINK, BLINK_ON } from './gridlights';
import { nailbed } from './nailbed';
import { B } from './skeleton';
import { M } from './forge';
import type { FinishTest } from './finish-use';
// The same surface IDs serve skinned equipment, repeated furniture and the
// world batches. Material parameters are evaluated after the shared weather
// fields, before the lighting loop. Base colour is still in display space.
// CAST_ONLY omits material families that never occur on an articulated
// body. Keep the character whitelist in check-models in sync.
export const finishes = (is: FinishTest) => /* glsl */ `
    float coat=0.;
    float emit=0.;
    float film=0.;
    float glassWash=0.;
    float translucent=0.;
    // Projection of the across-lock coordinate, computed before divergent branches.
    vec2 across=vec2(dFdx(vC.r),dFdy(vC.r));
    #ifdef MATERIAL_HAND
    vec3 digitWidth=fwidth(vC)*vec3(2.,2.,4.);
    #endif
    vec3 strand=vec3(0.);
    float ribbon=0.;
    if(tag>=10.&&tag<255.){
      // Start from undirtied vertex paint. Wear includes dust below the belt,
      // salt streaks and exposed metal where the paint has flaked off.
      vec3 dye=raw;
      float dirt=clamp(.20*(.5-stains.g)+.16*spill+.095*abrasion+.31*foot*upright,0.,.57);
      float grime=clamp((.50-mottle)*2.2+.73*spill+abrasion*.4+.36*foot*upright-.36,0.,1.);
      float scrape=smoothstep(.47,.61,grit.b*.5+runoff.a*.3+.2*patina.g)*patina.b;
      float tarnish=smoothstep(.48,.78,grime+.17*age-.14*patina.r);
      metal=0.;strength=.29;rough=.57;
      ao=1.-.13*dirt;
      if(${is(M.steel, M.alloy, M.trim)}){
        float bright=float(${is(M.alloy)});
        metal=${is(M.trim)}?.52:.87;
        rough=.43-.18*bright+age*.18+dirt*.38;
        strength=.23-.14*bright;
        dye+=vec3(.092,.082,.064)*scrape;
        dye*=1.+age*.38;
      }else if(${is(M.enamel, M.dye, M.ceramic)}){
        float glaze=float(${is(M.ceramic)});
        metal=mix(.19,.0,glaze);
        dye*=1.+.26*age;
        float chip=clamp(.33*tarnish+.91*scrape,0.,.87)*(1.-glaze);
        #ifdef MATERIAL_SCENERY
          chip*=.29+vLot.x*.89;
          float salt=1.-smoothstep(.19,.43+runoff.r*.14,vBind.y+.25*(grit.b-.47)+.27*(stains.g-.53));
          dirt+=salt*(.23+.34*scum);
          dye=mix(dye,vec3(.29,.24,.183)*(.69+patina.r*.62),salt*.29);
        #endif
        dye=mix(dye,vec3(.275,.182,.103)+coarse*.35,chip);
        rough=.267+.36*chip+.17*dirt+.16*(scum-.5);
        strength=.08+chip*.69;
        coat=1.-chip;
      }else if(${is(M.rubber, M.plastic)}){
        float tyre=float(${is(M.rubber)});
        rough=.47+tyre*.31+.14*age;
        dye*=1.+age*.47;
        strength=.26+tyre*.28;
        dye+=.047*scrape;
      #ifndef CAST_ONLY
      }else if(${is(M.port)}){
        // Curved appliance glass, with a parallax drum in the recess.
        // The fill line is irregular because the cloth lies in a heap.
        film=.74;coat=.91;rough=.147+.064*dirt;strength=.04;metal=.24;
        #ifdef MATERIAL_SCENERY
          vec2 bowl=vBind.xy-vec2(0.,.524);
          vec3 dir=normalize(vModelView);
          vec2 uv=bowl-dir.xy*.091;
          vec4 load=texture2D(uWeather,uv*.83+vLot+.05*patina.gb);
          vec4 folds=texture2D(uAggregate,uv*1.37+.093*load.rg+vLot);
          float full=step(raw.b,raw.r);
          float pile=1.-smoothstep(-.026,.011,uv.y+.109-.14*full+(load.r-.47)*.27+(folds.b-.46)*.12);
          float cloth=clamp(.5+1.9*(folds.a-.5)+1.03*(load.r-.5),.01,1.);
          float radial=length(uv);
          float tape=1.-smoothstep(.0,.027,abs(radial-.177));
          dye*=.416+.87*radial+.43*tape;
          vec3 wet=mix(vec3(.065,.097,.111),vec3(.476,.43,.357),full*.58+load.a*.37);
          dye=mix(dye,wet*(.37+.99*cloth),pile);
          dye*=1.21-.56*smoothstep(.142,.24,length(bowl));
          dye+=.041*grit.b+.115*smoothstep(.612,.77,runoff.a+.16*(grit.b-.5));
        #endif
      }else if(${is(M.oil)}){
        float thickness=stains.r*.65+grit.a*.173+patina.g*.285;
        vec3 sheen=.5+.5*cos(vec3(1.,1.14,1.29)*thickness*28.);
        dye*=.715+thickness*.34;
        dye+=.092*sheen*smoothstep(.22,.56,thickness);
        strength=.039;
        rough=.113+.076*grime;
        metal=.34;
        film=.85;
        coat=.94;
        dirt*=.05;
      #endif
      }else if(${is(M.glass, M.sash, M.window, M.shuttle, M.tram, M.coach, M.lorry)}){
        metal=.27;
        rough=.193+.033*grime;
        coat=.79;strength=.033;
        dye*=1.+age*.42;
        film=${is(M.window)}?1.:.61;
        dye+=.045*spill;
        dirt*=.42;
        #ifdef MATERIAL_SCENERY
        if(tag!=${M.glass}.){
          // Condensation in the unswept wedges of the windscreen.
          vec2 sheet=vec2(abs(vBindNormal.x)>.6?vBind.z:vBind.x,vBind.y-.868);
          float a=length((sheet-vec2(-.18,-.087))*vec2(.79,1.));
          float b=length((sheet-vec2(.52,-.068))*vec2(.79,1.));
          float clean=1.-smoothstep(.48,.485,min(a,b));
          float swept=vBindNormal.z>.38?clean:0.;
          if(tag!=${M.window}.){
            vec2 pane=vec2(abs(vBind.x)-.517,vBind.y-(${is(M.coach)}?1.357:1.508));
            swept=vBindNormal.z<-.44?1.-smoothstep(.694,.713,length(pane*vec2(1.13,.95))):0.;
          }
          glassWash=(1.-.75*swept)*(.75*spill+.47*stains.g+.45*patina.r);
          float beads=texture2D(uAggregate,sheet*vec2(1.11,.89)+.191*vLot).a;
          float drops=smoothstep(.61,.83,beads+.052*(grit.b-.5))*uClimate.z;
          strength+=drops*.93;
          dye+=.052*glassWash+.117*drops;
          rough+=glassWash*.127+.15*drops;
          film*=.59;
        }
        #endif
      #ifndef CAST_ONLY
      }else if(${is(M.tube, M.spent, M.opal)}){
        float defect=float(${is(M.spent)});
        float cover=float(${is(M.opal)});
        rough=.239;strength=.036;coat=.53;dirt*=.162;
        float bands=.06*cos(plane.x*137.)+.05*sin(plane.y*234.);
        dye*=.942+cover*bands;
        emit=mix(5.77,2.48,cover)*(.74+.451*grit.a);
        emit*=1.-.931*lm.r*uClimate.x;
        if(defect>.0)emit*=.57*current(uTime);
      }else if(${is(M.feather, M.nape)}){
        rough=.685;
        strength=.34;
        emit=0.;
        dirt*=.112;
        coat=${is(M.nape)}?.272:.142;
        dye*=.893+.238*grit.a;
      }else if(${is(M.blinker)}){
        float on=1.-step(${BLINK_ON},mod(uTime,${BLINK}));
        float prism=.5+.5*cos(plane.x*413.)*cos(plane.y*349.);
        metal=.28;rough=.229;coat=.699;
        strength=.072;
        dye*=.41+.54*on+.181*prism;
        emit=on*(2.45+prism);
      #endif
      }else if(${is(M.lamp, M.headlight, M.brake, M.lit)}){
        rough=.203;metal=.22;
        strength=.068;
        coat=.64;
        float prism=.5+.5*cos(plane.x*273.)*cos(plane.y*209.);
        dye*=1.+prism*.11;
        emit=${is(M.lit)}?1.47:${is(M.lamp)}?.32:.16;
        #ifdef MATERIAL_SCENERY
        if(${is(M.headlight)}){
          float k=uDepot.z*float(distance(vW.xz,uDepot.xy)<13.);
          dye*=.43+.57*k;
          emit=.02+k*(4.8+1.1*prism);
        }
        #endif
        dirt*=.5;
      #ifndef CAST_ONLY
      }else if(${is(M.oxide, M.machined, M.knurl, M.wipe, M.cork)}){
        // Fine machined surfaces. The hatch frequency is in model metres
        // and is filtered once it is smaller than two screen pixels.
        vec4 grit2=texture2D(uAggregate,plane*7.1+vec2(.358,.471));
        vec2 brushed=axis.x>.5?plane:plane.yx;
        vec4 lines=texture2D(uWeather,brushed*vec2(.81,51.2)+vec2(.056,.138));
        vec4 scuffs=texture2D(uWeather,mat2(5.2,-4.7,4.7,5.2)*plane+vec2(.127,.327));
        float cut=smoothstep(.64,.805,scuffs.r*.54+.58*grit2.a);
        float chip=smoothstep(.52,.681,scuffs.a*.51+grit2.b*.71+lines.b*.28);
        float satin=float(${is(M.machined)});
        float pat=lines.g-.5;
        float wear=grit2.b-.5;
        float salt=stains.r-.5;
        dye*=1.+.29*pat+.14*wear+.21*salt+.074*(scuffs.r-.5);
        float nick=smoothstep(.64,.85,scuffs.g+grit2.a*.25)*scuffs.b;
        dye+=min(.048,.043*chip)+.044*cut+.212*nick;
        dye+=vec3(.037,.026,.016)*scuffs.b;
        rough=.403-.117*satin+.109*wear+.26*cut+.117*pat;
        metal=.653+.256*satin;
        slope=(grit2.rg-.5)*.316+(lines.ga-.5)*.26;
        strength=.24-.071*satin;
        coat=.28;
        dirt*=.31;
        if(${is(M.knurl, M.cork)}){
          vec2 pitch=vec2(plane.x+plane.y,plane.x-plane.y)*282.;
          float fade=1.-smoothstep(.00072,.0021,max(footprint.x,footprint.y));
          vec2 grid=cos(pitch*6.2832);
          float diamond=min(grid.x,grid.y);
          dye*=1.+.119*diamond*fade+.108*wear;
          slope+=vec2(grid.x-grid.y,grid.x+grid.y)*fade*.219;
          metal=0.;coat=.038;strength=.47;
          rough=.674+.064*diamond*fade+.217*wear;
        } else if(${is(M.wipe)}){
          vec4 grain=texture2D(uWeather,vec2(brushed.x*.69,brushed.y*14.1+patina.r*.091));
          float band=sin(28.*grain.g+grit2.b*.3);
          dye*=.911+.39*(grain.g-.5)+.111*band+.24*salt;
          slope+=vec2(0.,band*.261);
          metal=.0;coat=.61;rough=.38+.11*wear;
        }
      #ifdef MATERIAL_SCENERY
      }else if(${is(M.civic)}){
        float cell=floor(vC.b*255.+.5);
        vec2 coord=(vec2(256.*cell,1024.)+8.+vC.rg*240.)/vec2(2048.,1280.);
        vec2 limit=vec2(.0025,.004);
        dye=textureGrad(uLedger,coord,clamp(dFdx(coord),-limit,limit),clamp(dFdy(coord),-limit,limit)).rgb;
        float decay=.11*age+.13*(grit.b-.5)-.376*grime;
        dye*=.96+decay;
        rough=.424+.23*grime;
        strength=.156;coat=.532;dirt*=.57;
      }else if(${is(M.ledger)}){
        // English and Traditional Chinese labels share the same guard bands.
        // Shuffle only within one stock family so a clinic never sells cereal.
        float cell=floor(vC.b*255.+.5);
        float book=step(63.5,cell);
        float groupSize=mix(8.,64.,book);
        float col=mix(8.,16.,book);
        float shift=floor(fract(dot(vLot,vec2(4.917,7.551)))*groupSize);
        cell=mod(cell+shift,groupSize)+floor(cell/groupSize)*groupSize-64.*book;
        vec2 dims=mix(vec2(128.),vec2(64.,256.),book);
        vec2 page=vec2(mod(cell,col),floor(cell/col))*dims+vec2(book*1024.,0.);
        float gap=mix(8.,6.,book);
        vec2 coord=(page+gap+vC.rg*(dims-2.*gap))/vec2(2048.,1280.);
        vec2 limit=vec2(.0024,.00384);
        dye=textureGrad(uLedger,coord,clamp(dFdx(coord),-limit,limit),clamp(dFdy(coord),-limit,limit)).rgb;
        dye*=.939+.158*(grit.b-.5)+.067*stains.g;
        rough=.419+.251*book+.109*grime;
        coat=.09+.124*(1.-book);strength=.165+.13*book;dirt*=.48;
      }else if(${is(M.display, M.imprint)}){
        bool tube=${is(M.display)};
        float cell=floor(vC.b*255.+.5);
        vec2 band=vec2(mod(cell,8.),floor(cell/8.));
        float filmGate=float(cell==${inkplate.feature}.);
        bool beacon=cell==${inkplate.dispatch}.;
        vec2 scale=vec2(filmGate>.0?5.:(tube||beacon?2.:1.),1.);
        vec2 st=vC.rg;
        vec4 grainPrint=texture2D(uAggregate,st*.79+vLot);
        // The same instanced door carries a different address at each plot.
        if(cell==${inkplate.serial}.){
          float i=floor(fract(vLot.x*3.4+vLot.y*2.43)*8.);
          st.y=(i+.043+st.y*.914)*.125;
        }
        if(cell==${inkplate.address}.){
          float i=floor(fract(vLot.x+vLot.y*7.)*16.);
          st=(vec2(mod(i,4.),floor(i*.25))+.037+st*.926)*.25;
        }
        vec2 atlas=(band+.03125+st*(scale-.0625))*.125;
        // Clamp the filter footprint within the guard band to prevent a
        // neighbouring print bleeding across a package at grazing angles.
        vec2 gx=clamp(dFdx(atlas),vec2(-.0031),vec2(.0031));
        vec2 gy=clamp(dFdy(atlas),vec2(-.0031),vec2(.0031));
        dye=textureGrad(uImprints,atlas,gx,gy).rgb;
        if(tube){
          float t=uTime+.56*vLot.y;
          float row=st.y*112.;
          float lines=cos(6.2832*row)*(1.-smoothstep(.13,.46,fwidth(row)));
          float refresh=fract(.51*st.y-.27*t);
          float drift=(1.-smoothstep(.0,.094,abs(refresh-.5)));
          float edge=smoothstep(.07,.58,dot(st-.5,st-.5));
          dye*=1.+.073*lines+.089*drift-.26*edge+.26*(grainPrint.b-.5);
          metal=.19;coat=.422;strength=.073;rough=.236;emit=.877;dirt=0.;
          if(cell==4.)dye=mix(dye,vec3(grainPrint.b),.065+.033*sin(t*11.));
        }else{
          dye*=1.+.22*(grit.b-.5)+.068*(grainPrint.b-.5);
          rough=.594;strength=.23;dirt*=.57;
          if(filmGate>.5){
            float frame=floor(24.*uTime);
            float grain=hash21(floor(st*vec2(1280.,240.))+frame*.721)-.5;
            float vignette=1.-.47*smoothstep(.322,.637,length(st-.5));
            float flutter=1.-.231*exp(-pow(abs(11.*(fract(uTime*.334)-.54)),2.));
            dye=.85*dye+.060+.087*grain;
            emit=(1.22+.076*sin(87.*uTime))*vignette*flutter;
            strength=.067;rough=.93;dirt=0.;
          }
          if(beacon||(cell>=32.&&cell<=35.)){emit=.67;coat=.46;rough=.246;dirt*=.21;}
        }
      #endif
      }else if(${is(M.marker)}){
        // Return a legible patch of light at a distance. The pulse lives on
        // the strip, no change to the surrounding diffuse response.
        float glimmer=pow(max(0.,cos(2.071*uTime+dot(vW,vec3(.768,.113,.676)))),9.);
        float range=smoothstep(4.,14.,distance(view_position,vW));
        emit=.36+.59*range+.68*glimmer;rough=.27;coat=.54;dirt=0.;strength=.132;
      }else if(${is(M.phosphor)}){
        dye*=.931+.1*grit.b;emit=2.29;strength=.04;rough=.216;coat=.68;dirt=0.;
      }else if(${is(M.sawn)}){
        // Off-centre heartwood and annual rings compressed by the cut.
        vec2 disk=(vC.rg-.5)*2.;
        vec4 saw=texture2D(uAggregate,disk*.647+vC.b);
        vec4 checks=texture2D(uWeather,disk*.171+vec2(vC.b,.2));
        float r=length(disk+vec2(.029,-.024)+.037*(checks.ag-.5));
        float ageBand=6.2832*(r*(18.+9.*vC.b)+checks.a*.66);
        float annual=sin(ageBand)*(1.-smoothstep(.69,3.14,fwidth(ageBand)));
        float split=1.;
        float pixel=length(fwidth(disk));
        for(int i=0;i<3;i++){
          float seed=fract(float(i)*.392+vC.b*13.721);
          float a=2.19*float(i)+4.74*vC.b+checks.r*.27+seed*.819;
          vec2 d=vec2(cos(a),sin(a));
          float line=abs(dot(vec2(d.y,-d.x),disk))+.017*(saw.b-.46);
          float f=(1.-smoothstep(.001,.008+pixel*.622,line))*.036/(.036+pixel);
          float end=.197+seed*.543;
          split*=1.-f*smoothstep(end,end+.23,dot(d,disk))*(.177+.646*seed);
        }
        dye=mix(vec3(.528,.409,.312),vec3(.662,.536,.387),smoothstep(.301+.117*vC.b,.756,r));
        dye*=split*(.763+.157*annual+.41*(saw.b-.44)+.283*checks.a);
        dye*=1.-.383*smoothstep(.748,.962,r+.149*(checks.g-.5));
        // Partially rubbed off marking chalk from the lumber yard.
        vec2 mark=mat2(cos(vC.b*12.),sin(vC.b*12.),-sin(vC.b*12.),cos(vC.b*12.))*disk;
        float token=max(abs(mark.x)-.303,abs(mark.y+.224)-.076);
        float ink=1.-smoothstep(-.008,.022+pixel*.41,token+.08*(saw.b-.5));
        dye=mix(dye,vC.b>.725?vec3(.266,.371,.393):vec3(.538,.17,.123),
          ink*step(.591,vC.b)*(.417+.457*checks.r));
        slope+=.14*annual*disk+.41*(saw.rg-.5);
        rough=.867;strength=.53;
      }else if(${is(M.trunk)}){
        vec2 p=vec2(vBind.x,dot(vBind.yz,axis.zy));
        vec4 relief=texture2D(uWeather,p*vec2(.46,3.13)+stains.gb*.092);
        vec4 fissure=texture2D(uWeather,p*vec2(1.37,11.17)+relief.ra*.184);
        float growth=clamp(.9*(relief.a-.46)+2.44*(fissure.g-.453)+.813*(fissure.a-.5),-.71,.86);
        float flake=smoothstep(.638,.815,fissure.g*.68+.46*relief.a+.23*patina.b);
        dye*=.884+.441*growth+.497*flake+.85*age;
        dye=mix(dye,vec3(.322,.34,.196)*(.9+.17*grit.b),smoothstep(.62,.855,stains.g+.25*relief.g-.312*foot)*.61);
        slope+=.55*(fissure.ra-.5)+vec2(.29,1.13)*(relief.ar-.5);
        rough=.821;strength=1.74;
      }else if(${is(M.siding)}){
        // Worn exterior paint, across the grain on the end of a plank.
        vec2 board=face.y>.5?plane:plane.yx;
        vec4 splits=texture2D(uWeather,board*vec2(.94,13.73)+patina.ag*.19);
        vec4 grain=texture2D(uAggregate,board*vec2(2.03,36.7)+splits.ba*.07);
        float bleaching=smoothstep(.17,.63,runoff.a*.42+.53*stains.g);
        float edge=.63*splits.r+.38*grain.b+.34*stains.a-.19*grime-.52*stains.b-.22*splits.b;
        float chip=1.-smoothstep(.442,.567,edge);
        float loose=1.-smoothstep(.0,.074,abs(edge-.504));
        vec3 bare=vec3(.38,.281,.188)*(.67+.73*splits.a+.27*grain.g);
        dye=mix(dye*vec3(.93,.89,.837),vec3(.81,.786,.73),bleaching*.26);
        dye=mix(dye*(1.+.41*age+.27*(splits.a-.5)),bare,chip);
        slope+=(grain.rg-.5)*(.53+.93*loose)+(splits.ra-.5)*vec2(.15,.41);
        strength=.43+.85*loose+.38*chip;
        rough=.51+.23*chip+.161*grime;
      #endif
      }else if(${is(M.wood, M.hardwood, M.bark)}){
        float bark=float(${is(M.bark)});
        vec4 fiber=texture2D(uWeather,(face.y>.5?plane:plane.yx)*vec2(.72,11.1)+vec2(0.,stains.a*.16));
        dye*=.66+.32*age+.64*fiber.r+.12*(fiber.a-.5);
        slope+=vec2(.19,.68)*(fiber.ga-.5);
        strength=.57+1.05*bark;
        rough=.69+.19*bark;
      #ifndef CAST_ONLY
      }else if(${is(M.coke)}){
        vec4 shard=texture2D(uLoam,plane*.238+.011*grit.rg);
        vec4 gritstone=texture2D(uWeather,plane*vec2(1.37,3.32));
        float facet=dot(gritstone.ra,vec2(.71,.46));
        float cuts=smoothstep(.187,.73,shard.g);
        dye*=(.61+.66*facet+.42*cuts);
        dirt*=.45;coat=.24;metal=.53;
        rough=.452-.241*smoothstep(.36,.82,facet)+.18*gritstone.b;
        strength=1.136;slope+=.82*(shard.ab-.5)+.128*(gritstone.ga-.5);
      }else if(${is(M.ballast)}){
        // Continuous over the joints between three-tie sections.
        vec2 at=vW.xz*.166+vBind.y*.127;
        vec4 a=texture2D(uLoam,at);
        vec4 b=texture2D(uLoam,mat2(.976,-1.428,1.428,.976)*at);
        float raised=max(a.g,b.g*.83);
        float oil=1.-smoothstep(.031,.251,abs(abs(vBind.x)-.721));
        dye*=(.423+.937*raised+.67*(grit.a-.39))*(1.-.293*oil);
        slope+=(a.ab-.5)+.64*(b.ab-.5);
        rough=.841;strength=1.33;
      }else if(${is(M.rail, M.marine, M.bulk, M.container)}){
        // Stoved enamel. Filament corrosion grows under a moist topcoat.
        // Broader scabs expose the primer, then the dark core of each pit.
                #ifdef MATERIAL_SCENERY
        // Pigment printed on the formed steel follows every fold. Pick a
        // different company by lot without adding an alpha or decal draw.
        if(${is(M.container)}){
          float fleet=floor(fract(vLot.x*1.3+vLot.y*4.517)*5.);
          float k=min(3.,fleet);
          vec2 st=vC.rg*2.-1.;
          vec2 banner=st*vec2(.5+.97*vC.b,1.099)+vec2(.645,.589);
          vec2 origin=vec2(mod(${inkplate.shipping}.,8.),floor(${inkplate.shipping}./8.))*.125;
          vec2 q=origin+(.03125+.9375*vec2(banner.x,(k+banner.y)*.25))*.125;
          vec2 grid=vec2(1./2048.);
          float logo=textureGrad(uImprints,clamp(q,origin+grid,origin+.125-grid),dFdx(q),dFdy(q)).r;
          float clip=step(.005,min(min(banner.x,banner.y),min(1.-banner.x,1.-banner.y)))*step(fleet,3.);
          float paint=logo*clip;
          dye=mix(vTint,vec3(.896,.862,.729),paint*(.946-.24*grit.b));
        }
        #endif
        float ship=float(${is(M.bulk, M.container)});
        float lampblack=1.-smoothstep(.22,1.67,ly);
        float drip=texture2D(uWeather,plane*vec2(1.67,.083)+.018*grit.rg).r;
        float bleed=clamp((runoff.g-.4)*1.27+(drip-.48)*1.94,0.,1.)*upright;
        float wake=.26*scum+.16*grit.a+.13*patina.a+.23*runoff.r+.22*grit.b;
        float pits=wake+.024*bleed+.12*grime+.081*lampblack+.019*patina.b+.034*ship;
        float scale=smoothstep(.648,.679,pits);
        float exposed=smoothstep(.695,.731,pits+.03*(fine.a-.5));
        float haze=smoothstep(.555,.648,pits)*.65+bleed*.41;
        float edge=scale*(1.-exposed);
        vec3 ferrous=mix(vec3(.23,.167,.125),vec3(.54,.254,.116),grit.a);
        dye=mix(dye*(1.+.46*age),ferrous*.893,clamp(haze*.714,0.,.811));
        dye=mix(mix(dye,ferrous,scale),vec3(.197,.173,.158)*(.547+grit.b),exposed);
        dye*=1.-.168*lampblack-.207*bleed;
        slope+=(grit.gr-.51)*(.57+edge);
        metal=.218+.51*exposed;
        rough=.306+.206*haze+.276*scale+.075*grit.a-.114*exposed;
        strength=.143+.336*haze+scale*1.24;
        coat=max(0.,.802-.32*haze-scale);
      #endif
      }else if(${is(M.rust, M.stone)}){
        dye*=1.+.71*age-.18*crack;
        if(${is(M.rust)}){
          dye=mix(dye,vec3(.37,.169,.073)*(.76+.56*grit.b),clamp(grime+.26*patina.r,0.,1.));
          metal=.44*(1.-grime);
        }
        strength=1.11;rough=.87;
      #ifdef MATERIAL_HAND
      }else if(${is(M.digit)}){
        ${nailbed}
      #endif
      }else if(${is(M.skin, M.infected, M.wet, M.scar)}){
        float dead=float(${is(M.infected)});
        float damp=float(${is(M.wet)});
        float cut=float(${is(M.scar)});
        // Small pores, larger mottling and the warm term of the diffuse
        // scatter have different scales. Avoid city-sized weathering on skin.
        vec3 wt=face*face;
        wt/=max(dot(vec3(1.),wt),.0001);
        vec3 q=vBind*6.27;
        #ifdef MATERIAL_ACTOR
        // Shared characters still need individual mottling. Shift the
        // pigment field and keep the fine pores in bind space.
        vec3 phase=fract(floor(vWear.z/vec3(16.,32.,1024.))*vec3(.03125,.0078125,.015625));
        q+=phase*dead;
        #endif
        vec4 cap=texture2D(uWeather,q.zy)*wt.x+texture2D(uWeather,q.xz)*wt.y+texture2D(uWeather,q.xy)*wt.z;
        q=vBind*22.51;
        vec4 pores=texture2D(uAggregate,q.zy)*wt.x+texture2D(uAggregate,q.xz)*wt.y+texture2D(uAggregate,q.xy)*wt.z;
        float freckles=smoothstep(.799,.98,pores.b+.17*(cap.a-.5));
        float mottling=.58*(cap.g-.5)+.51*(cap.a-.5)+.15*(pores.b-.5);
        dye*=1.+mottling*(.34+.73*dead)-(.166+.19*dead)*freckles;
        dye+=vec3(.054,-.023,-.057)*mottling;
        float mark=clamp(dead*(smoothstep(.57,.73,cap.g+.11*cap.b)*.41+cap.b*.32),0.,.8);
        dye=mix(dye,vec3(.27,.069,.046),mark);
        dirt= .19*dead*mark;
        float region=clamp(.57*cap.a+.27*pores.b+.31*cap.g,0.,1.);
        slope=(pores.rg-.5)*.68+(cap.ag-.5)*.16;
        scatterSkin=mix(.81-.48*dead,.35,cut);
        dye=mix(dye,vec3(dot(dye,vec3(.27,.65,.08))),.046+.114*dead);
        strength=.259+.27*dead;
        rough=.592-.132*mark-.042*damp+.15*cut+.149*(region-.5);
        #ifdef MATERIAL_ACTOR
        // Skin has a second, tighter sheen over the bridge of the nose,
        // upper cheek and brow. Anchor it on the same moving rest surface.
        vec3 mm=vBind*1000.;
        if(dead>.5&&vWear.y==${B.head}.&&mm.z< -54.){
          float x=abs(mm.x),y=mm.y;
          float fall=1.-smoothstep(-87.,-54.,mm.z);
          float eyeR=sqr((x-30.3)/19.3)+sqr((y-57.3)/9.3);
          float socket=exp(-eyeR);
          float sickle=exp(-sqr((x-36.)/9.)-sqr((y-42.+.46*(x-36.))/5.));
          float brow=exp(-sqr((x-28.)/20.)-sqr((y-72.)/7.));
          float grimace=exp(-sqr((x-20.+.45*(y-11.))/5.4)-sqr((y-9.)/16.));
          float side=step(.5,phase.g)==step(0.,mm.x)?1.:.18;
          float cold=fall*(.17+.179*phase.b)*sickle*side;
          float stain=fall*side*(.083+.155*phase.r)*(grimace+.313*socket);
          dye*=1.+cold*vec3(-.53,-.73,-.127)+stain*vec3(.15,-.74,-.71);
          ao*=1.-fall*(.16*socket+.19*grimace);
          rough-=fall*min(.139,.063*brow+.11*socket+.153*sickle*side);
        }
        float mask=(1.-smoothstep(-81.,-51.,mm.z))*(1.-cut)*(1.-dead)*float(vWear.y==${B.head}.);
        float nose=exp(-sqr(mm.x/15.)-sqr((mm.y-38.)/32.));
        float brow=exp(-sqr(mm.x/36.)-sqr((mm.y-91.)/16.));
        float cheek=exp(-sqr((abs(mm.x)-36.)/16.)-sqr((mm.y-37.)/14.));
        float oil=mask*min(.132,.114*nose+.087*brow+.071*cheek);
        rough-=oil*(.957+.69*(pores.a-.5));
        float fineDetail=mask*(1.-smoothstep(.00046,.0023,length(footprint)));
        strength+=.114*fineDetail;
        dye*=1.+.146*fineDetail*(pores.b-.5);
        if(mask>0.){
          float x=abs(mm.x),y=mm.y;
          float orbit=exp(-sqr((x-30.5)/19.)-sqr((y-57.)/11.));
          float tear=exp(-sqr((x-17.)/6.8)-sqr((y-53.)/7.7));
          float jaw=exp(-sqr((x-51.)/12.)-sqr((y-9.)/22.));
          float wing=exp(-sqr((x-11.)/9.3)-sqr((y-20.)/3.6));
          float hollow=exp(-sqr(x/18.)-sqr((y+14.)/4.));
          float smile=exp(-sqr((x-21.+.38*(y-9.))/4.)-sqr((y-8.)/13.));
          float socket=mask*(.096*orbit+.079*tear+.103*jaw+.139*wing+.122*hollow+.062*smile);
          ao*=1.-socket;
          dye*=1.-socket*vec3(.69,.82,.84);
          float cold=exp(-sqr((x-29.)/23.)-sqr((y-48.)/5.4));
          dye*=1.-mask*cold*vec3(.085,.101,.046);
          float blood=mask*(cheek*.119+nose*.078+.126*tear)*(.86+1.55*mottling);
          dye*=1.+vec3(.18,-.516,-.67)*blood;
          float depth=exp(-sqr((x-21.)/17.)-sqr((y-22.)/25.));
          float grime=smoothstep(.641,.921,grit.b+pores.b*.071);
          float tiny=1.-smoothstep(.00066,.0017,length(footprint));
          float marks=mask*tiny*depth*grime;
          dye*=1.-vec3(.148,.175,.161)*marks;
          slope+=vec2(.127,.062)*marks;
          rough+=mask*(.073*orbit+.072*hollow)+.039*marks;
          if(damp>.5){
            // Vermilion and the dry lip border. Fine vertical furrows
            // soften to a single satin reflection beyond arm's length.
            float roll=exp(-sqr((y-1.)/5.8));
            float lines=sin(3.81*mm.x+.25*y+.8*pores.b);
            float show=mask*tiny*roll;
            dye*=vec3(.957,.921,.938)+.053*show*lines;
            slope.x+=.226*lines*show;
            rough+=.074-.092*show;
          }
        }
        #endif
        coat=damp*.09;
        translucent=.106-.065*dead;
      #ifdef MATERIAL_ACTOR
      }else if(${is(M.cornea, M.clouded)}){
        // The surface itself is the aperture. Everything outside the eye
        // disappears naturally behind the lash line as the lid descends.
        float sick=float(${is(M.clouded)});
        vec2 xy=vBind.xy*1000.;
        float aperture=clamp(vBind.z,0.,1.);
        float px=clamp(length(footprint)*475.,.061,4.);
        float rr=length(xy);
        float radius=5.73-.29*sick;
        float disc=1.-smoothstep(radius-px,radius+px,rr);
        float pupilSize=clamp(vBindNormal.x*1000.,1.31,3.62);
        float pupil=1.-smoothstep(pupilSize-px,pupilSize+px,rr);
        float limb=smoothstep(radius-1.08-px,radius-.42+px,rr);
        // Broken radial fibres around the collarette, with a warmer
        // interior and a cool limbal ring. Fade at camera pixel scale.
        float angle=atan(xy.y,xy.x+.0001);
        float ridge=rr-pupilSize-.69;
        float brk=sin(13.*angle+.53*rr)+.6*cos(7.*angle-.78*rr);
        float radial=angle+.014*brk;
        float spokes=(.097*sin(radial*29.+.42*rr)+.113*cos(radial*47.-.44*rr)
           +.081*sin(radial*17.-.79*rr))*(1.-smoothstep(.101,.391,px));
        float edge=smoothstep(4.6,14.,abs(xy.x));
        float water=exp(-sqr((aperture-.052)/.077));
        vec3 white=mix(vec3(.627,.581,.557),vec3(.613,.414,.369),sick);
        white=mix(white,vec3(.504,.237,.197),(.537+.185*sick)*edge);
        float lower=1.-smoothstep(-.78,3.,xy.y);
        vec3 colour=dye*(.97+spokes-.582*limb+.22*lower)+vec3(.061,.048,.035)*(1.-limb);
        float amber=exp(-1.81*sqr(ridge+.208*brk));
        colour=mix(colour,vec3(.498,.319,.119),(.247+.356*spokes)*amber);
        colour=mix(colour,mix(vec3(.038,.031,.027),vec3(.211,.183,.139),sick),pupil);
        // Shade from the upper lashes follows the contracting aperture,
        // while the pigment and highlights stay in corneal coordinates.
        float rim=.231*aperture+.233*smoothstep(.57,.989,aperture);
        dye=mix(white,colour,disc)*(1.-rim-.154*edge-.111*water);
        emit=.082*sick*disc;
        if(sick>.5&&vWear.z>.5){
          // A variable cloudy ring. Keep a readable pupil in the beam
          // while allowing a dull amber or blue veil on the other eye.
          float side=vBindNormal.y;
          float k=fract(floor(vWear.z/(side>0.?8.:2048.))*.015625);
          float age=fract(floor(vWear.z/4096.)*.03125);
          float opacity=smoothstep(.428,.94,k);
          vec3 haze=mix(vec3(.571,.356,.14),vec3(.59,.697,.718),age);
          float cloud=exp(-.053*sqr(rr-2.1+.25*spokes));
          float veil=disc*opacity*cloud*(.89-.49*aperture);
          dye*=1.-.18*disc*(1.-opacity);
          dye=mix(dye,haze,veil);
          emit*=.377+opacity*.574;
        }
        coat=.93;rough=.161;
        strength=.0;dirt=.0;ao=.984;
      #endif
      }else if(${is(M.eye, M.iris, M.tooth)}){
        emit=${is(M.iris)}?.113:.0;
        coat=.71;rough=${is(M.tooth)}?.42:.187;
        strength=.014;dirt=.0;
        ao=.96;
      }else if(${is(M.coverlet, M.sleepwear, M.linen, M.fly, M.sheet, M.bunting, M.cloth, M.canvas, M.weave, M.hide)}){
        float skin=float(${is(M.hide)});
        float clothSail=float(${is(M.fly, M.sheet, M.bunting)});
        float duck=max(clothSail,float(${is(M.canvas)}));
        translucent=.27*clothSail;
        #ifdef MATERIAL_ACTOR
        // Two oblique grain fields stay continuous as the normal turns
        // across a shoulder. A sleeve or trouser has a radial warp. Keep
        // the number of warp threads integral around the hidden seam.
        vec3 p=vBind;
        float cell=max(length(dpdx),length(dpdy));
        float lod=max(.0,log2(max(.00001,cell)*1840.));
        bool limb=vWear.y>=${B.armL}.&&vWear.y<=${B.shinR}.;
        float wrapAngle=atan(p.x+.00001,-p.z);
        vec2 ab=vec2(p.x*.73+p.z*.679,p.y+.27*p.z);
        vec2 cd=vec2(p.z*.73-p.x*.679,p.y-.21*p.x);
        vec4 pile=textureLod(uAggregate,ab*5.1,lod);
        vec4 fleck=textureLod(uWeather,cd*4.37,lod);
        vec4 grain=textureLod(uWeather,ab*1.91,lod*.72);
        float nap=.123*(pile.b-.5)+.134*(fleck.g-.5)+.144*(grain.r-.5);
        float weft=1.-smoothstep(.00057,.00183,cell);
        float acrossCloth=limb?wrapAngle*(93.+duck*12.):ab.x*1306.+cd.x*673.;
        float alongCloth=p.y*(1728.+duck*138.)+(limb?0.:p.z*316.);
        vec2 yarn=sin(vec2(acrossCloth,alongCloth)+fleck.gr*1.38);
        float diagonal=sin(acrossCloth*.33333-alongCloth*.52+3.*grain.b);
        float twill=diagonal*(1.-smoothstep(.00119,.00426,cell));
        float thread=twill*.23+(yarn.x*yarn.y+.47*(pile.b-.5))*weft;
        float darken=mix(.18,.093,skin);
        float exposure=limb?smoothstep(-.23,.012,p.y):smoothstep(.142,.426,p.y);
        exposure*=float(vWear.y<=${B.armR}.);
        float damp=lm.r*uClimate.z*(.328+.383*exposure+.289*smoothstep(.376,.59,grain.r));
        float fray=smoothstep(.492,.771,.64*fleck.a+.36*grain.r)*pile.b;
        float lint=(.037+.056*duck)*fray;
        dye*=.938+nap+.031*thread-.57*skin*nap-damp*darken;
        dye+=vec3(1.,.952,.836)*lint*(1.-.56*damp);
        if(vWear.z>.5){
          // Bleached yarn and an uneven capillary stain. Prefer the
          // shoulder that leads the walk. Hold the pigment in rest space.
          float seed=fract(floor(vWear.z/512.)*.0078125);
          float side=seed>.5?-1.:1.;
          float phase=fract(floor(vWear.z/8.)*.015625);
          vec2 local=limb?vec2(p.z+.316*p.x,p.y+.34):p.xy;
          float breadth=limb?.043:.083;
          float center=limb?-.014:.057+.073*phase;
          vec2 uv=local-vec2(side*center,.396-.207*fract(2.*seed));
          float flow=exp(-sqr((uv.x+.029*side*uv.y-.028*(fleck.a-.5))/breadth)-sqr(uv.y/.126));
          float pool=flow+.21*(grain.r-.5)+.259*(pile.b-.5)+.123*(fleck.g-.5);
          float edge=smoothstep(.426,.639,pool);
          float spot=smoothstep(.657,.86,pool);
          float fibre=smoothstep(.393,.814,fleck.b+.086*pile.b);
          float stain=(edge*.47+spot*.45)*(.26+.659*phase);
          float holes=smoothstep(.762,.908,pile.b+fleck.g*.174);
          dye*=1.+(fibre-.5)*.109;
          dye=mix(dye,vec3(.219,.062,.031),stain*(.911+.151*fibre));
          dye*=1.-.199*edge*holes;
          if(${is(M.linen)}){
            float courses=sin(1476.*p.y+1.57*grain.b+.42*fleck.g);
            dye*=vec3(1.,.971,.886)*(.976+.096*weft*courses+.164*(fibre-.5));
          }
        }
        dirt=.16*dirt+.062*fray;
        scrape*=.24;
        slope=(pile.rg-.5)*.36+(fleck.ga-.5)*.13+(yarn*weft*.067+vec2(twill,-twill)*.034)*(1.-skin);
        rough=.888-.258*skin+.21*nap-.134*damp;
        strength=.37+.26*duck+skin*.216;
        ao=1.-clamp(.32*dirt+.054*grime,0.,.18);
        #else
        vec4 nap=texture2D(uAggregate,plane*(6.+duck*1.9));
        vec4 flecks=texture2D(uWeather,plane*2.51);
        vec2 thread=plane*vec2(344.,378.);
        vec2 noise=sin(thread*6.283185+flecks.gr*1.38);
        float visible=1.-smoothstep(.0008,.0033,max(footprint.x,footprint.y));
        slope=(nap.rg-.5)*.44+(flecks.ga-.5)*.214+noise*visible*.21;
        float salt=.18*(nap.b-.5)+.42*(flecks.g-.5)+.19*(flecks.r-.5);
        dye*=1.+salt+.071*noise.x*noise.y*visible;
        dye+=vec3(.057,.053,.044)*patina.b;
        dye+=.044*scrape*skin;
        dirt*=.46+.27*duck;
        strength=.42+.27*duck+skin*.15;
        rough=.861-.343*skin+.19*salt;
        ao=1.-clamp(.26*dirt+.168*grime,0.,.4);
        #endif
      }else if(${is(M.lock)}){
        // Reconstruct the along-strand tangent directly on the posed
        // surface. Filter out bands finer than the screen footprint.
        vec3 t=across.x*dpdy-across.y*dpdx;
        strand=t*inversesqrt(max(dot(t,t),1.e-24));
        float key=dot(floor(vC.gb*255.+.5),vec2(256.,1.));
        vec3 pigment=vec3(floor(key/2048.),mod(floor(key/32.),64.),mod(key,32.))/vec3(31.,63.,31.);
        float off=fract(key*.3679);
        float phase=vC.r+.0073*sin(dot(vBind,vec3(47.,116.,51.))+off*63.);
        phase+=.0043*sin(dot(vBind,vec3(124.,54.,107.))+off*122.);
        float w=length(across);
        float bundle=(sin(phase*28.+off*61.)+.63*cos(phase*41.-off*13.))*(1.-smoothstep(.058,.143,w));
        float hairs=(sin(phase*123.7+off*27.)+.69*sin(phase*86.+off*117.))*(1.-smoothstep(.012,.048,w));
        float strands=sin(phase*271.-off*37.)*(1.-smoothstep(.002,.021,w));
        float edge=smoothstep(.28,.49,abs(vC.r-.5))*(1.-smoothstep(.12,.64,w));
        float variation=.107*bundle+.186*hairs+.16*strands-.231*edge;
        float wear=.91+.12*off+.043*sin(vBind.y*117.+off*47.);
        dye=pigment*(wear+variation);
        dirt=0.;rough=.762-.171*variation;
        ribbon=max(.0,.442+.81*variation);
        strength=.0;
        ao=.83+.15*ribbon;
      }else if(${is(M.hair)}){
        dye*=.92+.17*grit.b;
        rough=.673;
        strength=.286;
        dirt=.0;
      #ifndef CAST_ONLY
      }else if(${is(M.wrap)}){
        // Hairline corrugations under tension on a pallet of goods.
        vec2 p=plane*vec2(.471,11.4);
        float slant=stains.g*.39+.18*sin(vBind.y*4.17)+.132*cos(6.7*p.x);
        p.y+=plane.x*slant+.24*patina.g;
        vec4 pleat=texture2D(uWeather,p);
        float vis=1.-smoothstep(.009,.042,max(footprint.x,footprint.y));
        float ly=p.y*.354+.086*sin(plane.x*6.3+patina.a*.3)+pleat.g*.013;
        float lap=fract(ly);
        float ridge=(1.-smoothstep(.004,.014+.36*fwidth(ly),abs(lap-.56)))*vis;
        float twist=p.y+sin(plane.x*3.82+patina.g*.71)*.89;
        vec4 edge=texture2D(uAggregate,vec2(p.x*.78,twist)*vec2(.831,2.01));
        float gather=smoothstep(.547,.684,pleat.g*.44+edge.g*.56);
        float scuff=smoothstep(.43,.62,runoff.a+.337*patina.b);
        float fold=sin(31.*twist+cos(9.6*p.x)*3.04+edge.b*4.34);
        dye=mix(dye,vec3(.75,.761,.74),clamp(.047+.076*ridge+.196*gather+.168*scuff*lap+.071*pleat.r+.024*fold*vis,0.,1.));
        slope+=vec2(.31*(pleat.r-.5),(.671*(edge.g-.5)+.781*(pleat.g-.5)+fold*.117)*vis+.34*ridge);
        coat=.447;rough=.267+.197*(pleat.r-.5)+.17*edge.b-.051*ridge;
        strength=.64;dirt*=.471;
      }else if(${is(M.reflector)}){
        float soil=smoothstep(.51,.669,.42*grit.a+.31*stains.r+.27*runoff.b+.143*grime);
        dye*=.971+.16*(fine.a-.51)-.412*soil;
        coat=.63;rough=.428+.174*soil;strength=.24;dirt*=.521;
      }else if(${is(M.marking)}){
        // Aggregate breaks through old traffic paint under repeated wear.
        vec4 scar=texture2D(uWeather,plane*vec2(.127,.189)+patina.rb*.056);
        vec4 sand=texture2D(uAggregate,plane*1.838);
        float dragged=smoothstep(.38,.57,.39*scar.g+.27*stains.g+.2*grit.b+.14*sand.b);
        float tear=min(1.,patina.b*1.29+stains.b*1.27);
        float loss=smoothstep(.688,.895,.59*dragged+.28*sand.b+.46*tear+.27*(fine.b-.47));
        vec3 sub=vec3(.174,.162,.151)*(.62+.87*stains.a);
        dye=mix(dye*(.956+.24*age+.226*(sand.b-.5)),sub,.047+.776*loss);
        rough=.65+.23*loss;strength=1.071;dirt*=.58;
      }else if(${is(M.rock)}){
        ${lithology}
      #ifdef MATERIAL_SCENERY
      }else if(${is(M.surface)}){
        // The aquarium uses its own current shader. Here two advected
        // normal fields cross the pool and run down the curved jets.
        bool pool=abs(vBindNormal.y)>.72&&vBind.y<1.59;
        vec2 st=pool?vBind.xz:vec2(vBind.x-vBind.z,vBind.y);
        vec2 flow=pool?vec2(.075,.044):vec2(.013,1.24);
        vec4 wave=textureLod(uAggregate,st*vec2(1.74,.87)+flow*uTime,.83);
        vec4 swell=textureLod(uWeather,st*vec2(.82,.713)+vec2(-.046,flow.y*.78)*uTime,1.);
        slope=(wave.rg-.5)*.94+(swell.gr-.5)*.67;
        float crest=smoothstep(.37,.69,.61*wave.a+.39*swell.a);
        // The four and eight points of entry send counter-propagating
        // ripples across each bowl. Use the same phase as the mesh.
        float rim=fifth(1.-abs(dot(n,eye)));
        if(pool){
          bool upper=vBind.y>1.;
          vec2 q=abs(vBind.xz);
          q=vec2(max(q.x,q.y),min(q.x,q.y));
          q-=upper?vec2(.70,0.):vec2(1.14561,.474527);
          float dist=length(q);
          float ring=sin(116.*dist-9.7*uTime+1.41*wave.g)*exp(-5.5*dist);
          slope+=ring*q/(.03+dist);
          dye=raw*(.75+.61*swell.g+.2*ring)+vec3(.15,.18,.19)*crest;
          emit=.036+.116*crest+.13*max(0.,ring);
        }else{
          float streak=smoothstep(.42,.71,wave.r*.68+swell.g*.32);
          dye=mix(raw*.55,vec3(.82,.95,.98),.066+.52*streak+.32*rim);
          emit=.061+.31*streak+.58*rim+.135*crest;
        }
        ao=1.;rough=.151+.09*crest;strength=pool?.43:.56;
        film=.79;coat=.81;dirt=0.;scrape=0.;
      #endif
      }else if(${is(M.leaf)}){
        dye*=1.+age*.54;
        translucent=.47;rough=.51;strength=.31;
        dirt*=.12;
      #endif
      }else{
        rough=.65;
        dye*=1.+age*.47;
        strength=.46;
      }
      float stain=clamp(dirt*(.26+.31*grit.b)+.056*scrape,0.,.48);
      base=mix(dye,vec3(.32,.282,.21),stain);
    }
`;

export const polish = (is: FinishTest) => /* glsl */ `
    if(coat+film>.0){
      vec3 clear=.05+.86*fifth(1.-nv)*vec3(1.);
      float skyWeight=.31+.69*lm.r;
      vec3 refl=env*mix(.21,1.22,smoothstep(-.12,.7,r.y));
      // A reflected run of dark facades against moving cloud. Projected
      // from world position so the reflection slides as the viewer moves.
      if(film>.01||lm.r>.23){
        vec3 at=vW+r*26.;
        vec2 city=vec2(dot(at.xz,vec2(1.,.736)),at.y);
        float skyline=2.4+9.8*hash21(vec2(floor(city.x*.13),7.));
        float sky=smoothstep(skyline-.7,skyline+.7,city.y);
        vec2 fen=city*vec2(.438,.367);
        float lit=step(.8,hash21(floor(fen)))*float(abs(fract(fen.x)-.5)<.21&&abs(fract(fen.y)-.5)<.26);
        float cloud=texture2D(uWeather,at.xz*.019+.0005*uTime).r;
        refl*=.21+sky*(.52+.58*cloud);
        refl+=lit*(1.-sky)*vec3(.21,.128,.064)*(1.-.76*day);
      }
      vec3 shadeLight=mix(refl,glow*.081,1.-skyWeight);
      float streak=pow(sat(dot(r,l)),24.)*max(lm.g,lm.b);
      shadeLight+=.29*streak*glow;
      c+=shadeLight*(clear*coat*.63+film*(.086+clear*.84));
    }
    #ifdef MATERIAL_SCENERY
      ${cabin}if(${is(M.coach, M.lorry)}){
        // Look through the cabin to the first opposite window or bulkhead.
        // All distances are in the moving coach's frame. The dark passengers
        // shift independently of the paint and the reflection on the glass.
        bool coach=${is(M.coach)};
        vec3 d=-normalize(vModelView);
        vec3 o=vBind;
        float nose=coach?-4.277:-3.264;
        float back=coach?4.318:-1.014;
        float exitX=(1.13-o.x*sign(d.x))/max(.001,abs(d.x));
        float exitZ=(d.z>0.?back-o.z:o.z-nose)/max(.001,abs(d.z));
        vec3 exitAt=o+d*max(.0,min(exitX,exitZ));
        float isle=smoothstep(1.46,1.66,exitAt.y)*(1.-smoothstep(2.24,2.34,exitAt.y));
        float post=1.-smoothstep(.022,.09,abs(fract((exitAt.z-nose)*.838)-.49));
        isle*=exitX<exitZ?1.-.73*post:coach?.76:.08;
        vec3 inCab=vec3(.005,.008,.009)+isle*vec3(.073,.094,.108);
        float passenger=0.;
        for(int j=0;j<2;j++){
          float side=j==0?1.:-1.;
          // Choose the nearest row on this side, clipping the test
          // ray to the width of the cabin even at grazing angles.
          float depth=max(.0,min(exitX,exitZ));
          float at=clamp((side*.636-o.x)*d.x/max(.00012,d.x*d.x),0.,depth);
          float hitZ=o.z+d.z*at;
          float station=coach?clamp(floor((hitZ-nose-.6)/.924),0.,7.):0.;
          bool driver=station<.5;
          if(driver&&j==1)continue;
          vec2 seed=vec2(station+7.,side+vLot.y);
          float shift=hash21(seed);
          float style=hash21(seed.yx+vec2(5.36,1.05));
          float slump=(driver?.5:style);
          float pulse=.012*sin(shift*32.+uTime*.718);
          vec3 shoulder=vec3(side*(.655+.106*shift),(coach?1.658:1.856)+.153*shift,nose+1.08+station*.924);
          if(shoulder.z>back)continue;
          vec3 crown=shoulder+vec3(-side*(.013+.088*slump)+pulse,.184-.041*slump,-.152*slump);
          vec3 delta=o-crown;
          vec3 q=delta+d*clamp(-dot(delta,d),0.,depth);
          vec3 headQ=q/vec3(.103+.018*style,.127,.117);
          float head=length(headQ);
          // Jaw, bridge of nose, tied hair and neck break up the contour.
          float jaw=length((q+vec3(.0,.074,.033))/vec3(.079,.071,.076));
          float face=length((q+vec3(.0,.031,.105))/vec3(.056,.037,.035));
          float hair=length((q-vec3(.0,.061,.088))/vec3(.068,.072,.078));
          float profile=min(head,min(jaw,face));
          if(style>.58||driver)profile=min(profile,hair);
          float neck=length((q+vec3(.0,.131,-.011))/vec3(.066,.097,.062));
          float skull=1.-smoothstep(.93,1.08,min(neck,profile));
          delta=o-shoulder+vec3(0.,.121,0.);
          q=delta+d*clamp(-dot(delta,d),0.,depth);
          float coat=1.-smoothstep(.93,1.07,length(q/vec3(.251-.061*style,.22,.137)));
          // Plane of the backrest, with rounded vinyl shoulders.
          vec3 rest=o+d*clamp((side*.687-o.x)*d.x/max(.0001,d.x*d.x),0.,depth);
          vec2 cap=max(abs(rest.yz-shoulder.yz-vec2(-.192,.202))-vec2(.252,.035),0.);
          float seat=(1.-smoothstep(.043,.063,length(cap)))*float(abs(rest.x-side*.687)<.28);
          passenger=max(passenger,max(skull,max(coat,seat*.845)));
        }
        inCab*=.77-.671*passenger;
        vec3 outside=vec3(.036,.058,.069)*smoothstep(.09,.23,r.y);
        c=mix(inCab*(.27+day*.68),c+outside*(.3+.7*day),.39+.59*pow(1.-sat(dot(eye,n)),2.));
        c+=glassWash*vec3(.018,.021,.023)*(.25+.75*day);
      }else if(${is(M.sash)}){
        // Encapsulate a row in panel-local coordinates. A continuing
        // period along X keeps the reflected lining behind the mullions.
        vec3 d=-normalize(vModelView);
        vec2 ray=d.xy/max(.052,-d.z);
        vec2 bay=vBind.xy+ray*4.33;
        float u=abs(fract(bay.x*.5+.5)-.5);
        float sill=smoothstep(1.06,1.129,bay.y)*(1.-smoothstep(2.11,2.26,bay.y));
        float band=sill*(1.-smoothstep(.413,.461,u));
        float strip=1.-smoothstep(.041,.083,abs(bay.y-2.51));
        float inside=(.046+.096*band+.81*strip)*(1.-.532*smoothstep(.312,.496,u));
        vec2 row=vBind.xy+ray*.749;
        float z=abs(fract(row.x-.186)-.5);
        float seat=(1.-smoothstep(.234,.312,z))*(1.-smoothstep(1.228,1.271,row.y+.64*z*z));
        float rod=1.-smoothstep(.014,.027,abs(fract(row.x*.5+.37)-.5)*2.);
        float a=1.-.82*max(seat,rod);
        vec3 proxy=inside*vec3(.471,.657,.663)*a*(.381+.41*day);
        c=mix(proxy,c,.348+.512*pow(1.-nv,3.))+.024*glassWash;
      }else if(${is(M.window)}){
        // Through tinted glass the cabin reads in silhouette. Intersect a
        // headrest plane in local space so it stays behind the pane in motion.
        bool side=abs(vBindNormal.x)>.6;
        vec3 dir=-normalize(vModelView);
        float deep=(side?abs(vBind.x)-.37:abs(vBind.z)+sign(vBind.z)*.087);
        vec3 hit=vBind+dir*(deep/max(.04,side?abs(dir.x):abs(dir.z)));
        float u=side?min(abs(hit.z+.16),abs(hit.z+.891)):abs(abs(hit.x)-.352);
        vec2 cap=vec2(u,hit.y-1.088)/vec2(.149,.135);
        float head=1.-smoothstep(.88,1.06,length(cap*cap));
        float seat=1.-smoothstep(.211,.241,u+.21*max(0.,hit.y-.79));
        float mask=max(head,seat*(1.-smoothstep(.93,.979,hit.y)));
        float opposite=smoothstep(.782,.966,hit.y)*(1.-smoothstep(1.21,1.37,hit.y));
        vec3 inside=mix(vec3(.003,.005,.004),vec3(.022,.031,.037),opposite)*(1.-mask*.92);
        float angle=.64+.31*pow(1.-sat(dot(eye,n)),2.);
        c=mix(inside*(.37+.78*day),c,angle);
        c+=glassWash*vec3(.011,.016,.015)*(.25+.75*day);
      }
    #endif
    if(${is(M.coverlet, M.sleepwear, M.linen, M.fly, M.sheet, M.bunting, M.cloth, M.weave, M.canvas)}){
       if(${is(M.bunting)}) c+=.439*sun*sat(-dot(n,uSunDir))*base*ao;
       // Retro-reflection from short fibres along grazing folds.
       c+=(ambient+.41*sun*sat(dot(n,uSunDir)))*(.04+.11*base)*pow(1.-nv,2.5)*ao;
    }
    if(${is(M.lock)}){
      // Two broad anisotropic highlights at slightly different angles to
      // the fibre. Use illuminance at this position to avoid a flat rim.
      float lit=sat(dot(keyDir,n)*.77+.29);
      float direct=dot(normalize(keyDir+eye),strand);
      float band=exp(-62.*sqr(abs(direct)-.063))+.32*exp(-24.*sqr(abs(direct)-.216));
      float strip=exp(-47.*sqr(dot(normalize(l+eye),strand)));
      float whiteEdge=fifth(1.-nv);
      vec3 fibre=(sun*lit*band+.27*strip*glow+ambient*(.43+.39*whiteEdge));
      c+=fibre*(.043+.21*base)*ribbon*min(1.,dot(strand,strand));
    }
    if(${is(M.eye, M.iris, M.cornea, M.clouded)}){
      // Sky opening and a soft rectangular highlight from the fixture.
      float sky=pow(sat(r.y*.85+.25),4.);
      float gleam=pow(sat(dot(r,normalize(vec3(-.61,.59,.41)))),151.);
      c+=(.057*sky+.397*gleam)*env+.21*pow(sat(dot(l,r)),74.)*glow;
      #ifdef MATERIAL_ACTOR
      if(${is(M.cornea, M.clouded)}){
        vec2 point=vBind.xy*1000.;
        // A small catch light under the lash rim and a warm return.
        // Keep it below a pixel at normal play distances.
        float pin=exp(-sqr(length(point-vec2(-1.75,1.2))/.578))+
            .33*exp(-sqr(length(point-vec2(1.93,-1.46))/.389));
        float wet=exp(-sqr((vBind.z-.042)/.046));
        float slit=smoothstep(.086,.367,vBindNormal.z-1.);
        float glint=pow(sat(.57+r.y*.53),3.);
        float trim=(.024+.055*glint)*wet*(.73+.27*cos(point.x*.72));
        vec3 skyPin=min(vec3(.654),.033+1.27*env+.121*sun+.102*glow);
        c=(c+pin*skyPin+trim*min(vec3(.77),env+.136*sun+.193*glow))
          *(.17+.83*slit);

      }
      #endif
    }
    c+=emit*base;
    if(translucent>.01){
      vec3 soft=${is(M.leaf)}?vec3(1.):vec3(1.18,.81,.67);
      c+=soft*translucent*base*(ambient*.49+sun*sat(.31+dot(-n,uSunDir))*.56);
    }
`;
