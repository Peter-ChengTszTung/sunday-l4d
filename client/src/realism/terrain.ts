// Blend soil, buried aggregate and organic litter in metre coordinates.
// The patch scale, grain scale and blade scale use different orientations
// so the eye can't follow a repeat from one end of an open field to another.
export const topsoil = /* glsl */ `
    if(lawn>.5){
      float sand=step(1.5,uTerrain)*step(5.,kind);
      float grass=float(kind==3.);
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
      vec3 drift=vec3(.632,.546,.421)+(.18*silt.a-.069);
      float ripple=sin(along.x*43.5+stains.g*9.2+patina.a*4.1+along.y*3.1);
      float wind=sand*smoothstep(.38,.62,stains.a)*(1.-smoothstep(.008,.074,length(footprint)));
      drift*=.953+.058*wind*ripple+.21*(grit.b-.48);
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
      base=mix(soil,base,.047)*(1.-mud*.42);
      strength=1.54-.74*sand;
      slope+=(clod.rg-.47)*.63+(straw.rg-.5)*.42*grass+vec2(.21,.087)*wind*ripple;
      puddle=max(puddle,mud);
      rough=mix(.87,.24,mud);
      ao*=.943-.28*hollow-.18*grass;
    }`;
