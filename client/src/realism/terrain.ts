// Blend soil, buried aggregate and organic litter in metre coordinates.
// The patch scale, grain scale and blade scale use different orientations
// so the eye can't follow a repeat from one end of an open field to another.
export const topsoil = /* glsl */ `
    if(lawn>.5){
      float sand=step(1.5,uTerrain)*step(5.,kind);
      float grass=float(kind==3.);
      float wetShore=max(smoothstep(.02,.79,finish.g),smoothstep(.006,.046,-vW.y));
      vec2 bend=.061*(stains.ag-.51)+.017*(grit.rb-.49);
      vec2 along=mat2(.932,.368,-.368,.932)*(plane+bend);
      vec4 silt=texture2D(uWeather,plane*.038+.013*patina.bg);
      vec4 clod=texture2D(uAggregate,along*.29+.024*(silt.ga-.48));
      vec4 straw=texture2D(uAggregate,vec2(along.y*.77,along.x*5.1)+.056*stains.rg);
      vec4 reed=texture2D(uWeather,vec2(plane.x*3.6,plane.y*.49)+.053*grit.bg);
      vec4 turf=texture2D(uLoam,plane*.391+.011*stains.rg);
      vec4 duff=texture2D(uLoam,mat2(.427,-.907,.907,.427)*plane*.239+.017*patina.ag);
      float clip=1.-smoothstep(.008,.063,length(footprint));
      float elevation=.41*silt.g+.28*stains.a+.26*patina.r+.37*(clod.a-.462);
      float hollow=1.-smoothstep(.32,.54,elevation);
      vec3 clay=mix(vec3(.216,.159,.103),vec3(.438,.348,.241),smoothstep(.27,.59,elevation));
      vec3 earth=mix(clay,vec3(.303,.284,.246),.34+.36*hollow);
      vec3 dry=vec3(.446,.353,.217);
      float live=smoothstep(.414,.56,.47*silt.r+.36*patina.g+.17*clod.b);
      vec3 shoots=mix(dry,vec3(.19,.272,.082),live);
      float lawnMix=grass*smoothstep(.301,.487,elevation+.35*(grit.b-.5));
      float estuary=smoothstep(.04,.63,finish.g);
      vec4 swale=texture2D(uWeather,mat2(.841,.541,-.541,.841)*plane*.014+.031*silt.rg);
      float marbling=.42*(swale.r-.5)+.18*(silt.a-.49);
      vec3 drift=vec3(.619,.543,.431)+marbling;
      drift*=1.-.067*smoothstep(.31,.58,duff.r);
      float ripple=sin(along.x*41.3+stains.g*12.6+swale.g*26.4+patina.a*6.4+along.y*2.8+2.9*sin(plane.y*1.79+swale.r*3.2));
      float wind=sand*smoothstep(.37,.59,stains.a)*(.63+.29*swale.a)*(1.-smoothstep(.008,.074,length(footprint)));
      drift*=.953+.071*wind*ripple+.21*(grit.b-.48);
      vec3 soil=mix(mix(earth,shoots,lawnMix),drift,sand);
      float lightGrain=clamp(grit.b*.45+fine.a*.30+clod.b*.25,0.,1.);
      float flint=smoothstep(.638,.726,lightGrain);
      float humus=smoothstep(.515,.661,straw.b*.51+reed.a*.49);
      vec3 grain=mix(vec3(.5,.474,.437),vec3(.187,.158,.116),smoothstep(.39,.54,patina.a));
      soil=mix(soil,grain,flint*(1.-.61*grass));
      soil=mix(soil,vec3(.427,.351,.178)*(.71+.41*straw.g),humus*(1.-sand)*.71);
      soil*=.92+.41*(clod.a-.46)+.62*(silt.g-.41)+.62*(grit.b-.487)+.84*(fine.b-.482)+grass*.56*(straw.a-.48);
      float mown=grass*.83+.17*step(.5,uTerrain)*(1.-sand);
      float fragment=turf.g*.58+duff.g*.42;
      float needle=turf.r*.71+duff.r*.29;
      float strawHue=smoothstep(.46,.81,needle);
      soil=mix(soil,vec3(.521,.431,.247),clip*strawHue*.74*mown);
      float aggregate=smoothstep(.322,.615,fragment);
      soil=mix(soil,vec3(.516,.462,.37)*(.78+.51*patina.g),aggregate*(1.-grass)*(.94-.69*sand));
      soil*=1.+clip*clamp((needle-.418)*mown*2.41+(fragment-.305)*(.72-.42*sand),-.42,.56);
      soil+=grass*vec3(-.009,.011,.016);
      slope+=(turf.ab-.5)*.49*(1.-.62*sand);
      float mud=uClimate.z*(1.-grass)*(1.-sand)*smoothstep(.39,.84,hollow)*.62;
      soil=mix(soil,drift,.386*sand);
      float brink=finish.g+(.41*(swale.r-.5)+.34*(silt.a-.51)+.203*(stains.g-.51)+.14*(clod.r-.51))*estuary;
      brink+=.062*estuary*sin(plane.x*.431+plane.y*.216+2.47*swale.r);
      float wash=smoothstep(.712,.826,brink);
      float damp=.22*wetShore+.53*smoothstep(.366,.617,brink)+.25*wash;
      float strand=(1.-smoothstep(.012,.039,abs(brink-.604)))*smoothstep(.284,.662,patina.g);
      float shell=smoothstep(.417,.585,.51*clod.b+.49*fine.b);
      float spray=clamp(.53*strand+.31*shell,.0,1.);
      soil=mix(soil,soil*vec3(.53,.511,.464),damp*(.79+.25*silt.g));
      soil=mix(soil,soil*vec3(.38,.46,.47),spray*(.35+.45*damp)*strand);
      float film=smoothstep(.704,.859,brink+.116*(clod.g-.51))*.65+.22*wash;
      film=max(film,.72*smoothstep(.691,.854,finish.g));
      // The wave laps beyond its line of intersection with the sand.
      // Match the displaced water elevation, then dissipate it inland.
      float swell=sin(dot(plane,vec2(.42,.29))+.91*uTime);
      float rush=.24+vW.y+(.848-finish.g)*1.632;
      float wave=rush-.125*swell-.041*sin(dot(plane,vec2(2.63,-1.35))+uTime*2.31);
      float swash=1.-smoothstep(.013,.139,wave-.21*(patina.a-.38)-.21*(clod.b-.49)-.05*(.5+.5*sin(dot(plane,vec2(.22,.29))+1.75*uTime)));
      float white=smoothstep(.31,.61,.61*fine.r+.39*clod.b+.194*swash-.044);
      float flood=swash*white*mix(.126,.871,uClimate.x);
      soil=mix(soil,vec3(.758,.816,.817)*(.93+.27*patina.g),flood);
      film=max(film,.89*smoothstep(.015,.166,-vW.y))*(1.-.18*flood);
      mud=max(mud,film);
      base=mix(soil,base,.047)*(1.-mud*(.42-.34*damp));
      strength=(1.54-.47*sand)*(1.-.52*film);
      slope+=(clod.rg-.47)*.63+(straw.rg-.5)*.42*grass+vec2(.21,.087)*wind*ripple;
      puddle=max(puddle,mud);
      rough=mix(.87,.206,mud);
      ao*=.943-.28*hollow-.18*grass;
    }`;

// Blend by the fourth power of the world normal so that a fissure crosses
// the boundary between sampling faces without a change of texture space.
export const lithology = /* glsl */ `
      #ifdef MATERIAL_SCENERY
      vec3 w=n*n;
      w*=w;w/=dot(w,vec3(1.));
      vec3 p=vW+vec3(.032*sin(vW.z*2.17),.042*sin(.81*vW.x+1.48*vW.z),.029*sin(vW.x*1.72));
      vec4 stone=texture2D(uWeather,p.zy*.224)*w.x+texture2D(uWeather,p.xz*.224)*w.y+texture2D(uWeather,p.xy*.224)*w.z;
      vec3 buried=p*vec3(.677,.419,.743)+.048*stone.arg;
      vec4 faults=texture2D(uWeather,buried.zy)*w.x+texture2D(uWeather,buried.xz)*w.y+texture2D(uWeather,buried.xy)*w.z;
      vec3 g=p*.94+stone.gra*.023;
      vec4 a=texture2D(uAggregate,g.zy),b=texture2D(uAggregate,g.xz),c=texture2D(uAggregate,g.xy);
      vec4 crust=a*w.x+b*w.y+c*w.z;
      float veins=stone.a*.647+.16*crust.b+.193*faults.r;
      float bright=1.-smoothstep(.006,.019,abs(veins-.61));
      float moss=smoothstep(.503,.659,.56*stone.g+.22*faults.a+.22*crust.b+.12*(n.y-.5));
      float shore=step(1.5,uTerrain);
      float mist=1.-smoothstep(.019,.61+.26*shore,vW.y-.38*stone.g-.22*crust.r);
      float wet=max(shore,uClimate.z)*mist;
      float quartz=clamp(1.4*faults.b*stone.a+stone.b*.92,.0,1.);
      float seam=smoothstep(.0,.71,quartz)*(.82+.18*faults.g);
      float ridge=pow(sat(1.-abs(faults.g-.6)*4.),2.);
      float layer=(p.y+.153*p.x-.239*p.z+.283*stone.r+.13*faults.g)*89.;
      float band=sin(layer)*sin(layer*.213)*(1.-smoothstep(.41,2.6,fwidth(layer)));
      dye*=.814+.754*(stone.r-.44)+.84*(faults.g-.45)+.88*(crust.b-.46)+.32*(crust.a-.37)-.473*seam+.12*ridge+.103*band;
      dye+=vec3(.147,.138,.109)*bright*sat(.5+1.7*(crust.b-.58));
      vec3 lichen=mix(vec3(.253,.294,.094),vec3(.637,.617,.416),smoothstep(.39,.62,crust.g));
      dye=mix(dye,lichen,(.81-.64*shore)*moss);
      dye*=1.-mist*.204-.26*wet;
      rough=.829-.471*wet-.207*bright;
      vec3 relief=vec3(w.y*b.r+w.z*c.r,w.x*a.g+w.z*c.g,w.x*a.r+w.y*b.g)-.5*(1.-w);
      vec3 chips=(stone.gra-.5)*.317+vec3(.38,.72,-.41)*(.391*seam+.129*band);
      vec3 normal=relief*.539+chips;
      n=normalize(n+normal-n*dot(n,normal));
      ao=.94-.42*seam-.163*mist;
      strength=.149;dirt=.0;
      #endif
`;
