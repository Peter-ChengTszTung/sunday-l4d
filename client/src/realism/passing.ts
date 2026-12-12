// Through the glass of the boarding rooms. All planes in a carriage
// share world coordinates, so posts travel across adjacent sashes as
// you move. The wall behind each one is still fully solid for LOS.
// 101 depot canopy, 102 causeway at sunrise, 103 upper coast platform.
export const passing = /* glsl */ `
vec3 throughPane(vec3 ray, vec3 axis, float dust, float roughSpot, float torch, vec4 grime){
  bool depot=vLayout<101.5;
  bool coast=vLayout>102.5;
  float floorY=coast?8.4:(depot?0.:4.2);
  float k=clamp(-dot(ray,vN),.108,1.);
  float y=vPos.y-floorY;
  float u=dot(vPos,axis);
  vec2 proj=vec2(dot(ray,axis),ray.y)/k;
  vec2 p=vec2(u,y);
  // Non-flat glass, a greasy, uneven patch of reflected cabin.
  vec2 offset=vec2(grime.g,roughSpot)-.5;
  proj+=offset*.016;
  float sky=smoothstep(-.12,.37,ray.y);
  vec3 world;
  if(depot) {
    world=across(ray,vPos,.04)*.191;
    vec2 row=p+proj*11.7;
    float bay=abs(fract(row.x*.125)-.5);
    float pillar=1.-smoothstep(.027,.04,bay);
    float lid=step(4.61,row.y);
    float fence=step(.1,row.y)*(1.-step(2.14,row.y));
    float mesh=1.-smoothstep(.028,.105,abs(fract(row.x*2.)-.5));
    world=mix(world,vec3(.004,.009,.012),max(pillar,lid*.83)+fence*mesh*.17);
    // Alternating roller shutters and depot vans at the low horizon.
    vec2 yard=p+proj*9.2;
    float x=fract(yard.x*.0937+.273)-.5;
    float truck=1.-smoothstep(.222,.228,abs(x));
    truck*=1.-smoothstep(2.437,2.481,yard.y);
    float grille=step(.6,yard.y)*(1.-step(.897,yard.y));
    float screen=step(1.379,yard.y)*(1.-step(2.183,yard.y));
    float spot=1.-smoothstep(.025,.046,abs(abs(x)-.157));
    world=mix(world,vec3(.033,.044,.047)*(.29+(.179+yard.y)*.5)*(1.-.841*screen)+vec3(.981,.322,.098)*spot*grille*.503,truck);
    float bulb=bay;
    world+=vec3(1.,.56,.21)*(.145/(.128+bulb*bulb*74.+pow(abs(row.y-3.61),2.)));
    world=mix(world,vec3(.012,.024,.037),smoothstep(4.15,5.99,y+proj.y*8.));
  }else{
    float sun=pow(max(dot(ray,normalize(vec3(.91,.27,.34))),0.),13.);
    world=coast?mix(vec3(.38,.43,.47),vec3(.154,.21,.276),sky)
         :mix(vec3(1.06,.54,.207),vec3(.18,.21,.241),sky)+sun*vec3(1.48,.88,.51);
    // A shared cylindrical panorama for every face. Intersect the
    // cylinder in world space. An integer number of trees per revolution
    // closes the seam even at the sunset directly ahead of the bus.
    vec2 centre=coast?vec2(983.,119.):vec2(333.,336.);
    vec2 eye=view_position.xz-centre;
    float side=max(.001,length(ray.xz));
    vec2 aim=ray.xz/side;
    float l=dot(eye,aim);
    vec2 cloud=vec2(ray.x+ray.z*.765,ray.y)*vec2(.316,.794);
    vec3 clouding=texture2D(uWeather,cloud+vec2(.193,.31)).rgb;
    float overcast=clamp(.5*clouding.r+1.3*clouding.g-.32,0.,1.);
    world*=1.471-.821*overcast;
    world+=sun*(.723+.42*overcast)*vec3(1.,.77,.48);
    for(int j=0;j<3;j++) {
      float radius=j==0?173.:j==1?91.:49.;
      float t=sqrt(radius*radius-dot(eye,eye)+l*l)-l;
      float altitude=view_position.y-floorY+ray.y*t/side;
      vec2 hit=eye+aim*t;
      float theta=atan(hit.y,hit.x);
      float cells=j==0?463.:j==1?231.:127.;
      float a=cells*(.5+theta*.159154943)+float(j)*.313;
      float trunk=mod(floor(a),cells);
      float variant=noiseAt(vec2(trunk,13.+float(j)));
      float crest=sin(5.*theta+float(j))+1.63*sin(9.*theta+.49)+.27*sin(25.*theta);
      float earth=(j==0?4.21:j==1?-4.82:-8.31)+crest*(1.42+.011*radius)-(coast?5.:0.);
      float tree=6.22+7.213*variant;
      float b=abs(fract(a)-.5+.053*sin(theta*103.));
      float fan=abs(fract((altitude-earth)/.73+variant)-.5);
      vec2 needle=vec2(a,altitude*.427);
      float fray=noiseAt(floor(needle*18.))*.73+.97*noiseAt(floor(needle*7.));
      float leaves=tree*(1.-1.647*b)+fan*1.713+fray*1.141;
      float limit=earth+leaves*(coast?.54:.906);
      float blur=.046+t*.00183;
      float land=1.-smoothstep(limit-blur,limit+blur,altitude);
      vec3 wood=coast?vec3(.068,.115,.126):(j==0?vec3(.262,.159,.092):j==1?vec3(.082,.051,.032):vec3(.029,.028,.021));
      wood*=.584+.483*variant+.32*fray;
      wood+=vec3(.46,.234,.119)*sun*.697;
      world=mix(world,wood,land*(coast?.612:(j==0?.844:.965)));
    }
    if(!coast){
      float water=1.-smoothstep(-.137,-.101,ray.y);
      float g=texture2D(uAggregate,ray.xz*.63+ray.yy*vec2(.31,9.)).r;
      world=mix(world,(vec3(.057,.074,.081)+sun*vec3(.814,.411,.117))*(.44+1.74*g),water);
    }
  }
  // The pitch of guard rails and the rhythm of columns are independent
  // of the width of an individual window.
  vec2 fg=p+proj*(coast?7.:depot?6.71:4.62);
  vec2 aa=clamp(fwidth(fg),vec2(.002),vec2(.24));
  float pole=abs(fract(fg.x/(depot?9.4:5.57))-.5)*(depot?9.4:5.57);
  float rail=abs(fg.y-1.097);
  rail=min(rail,abs(fg.y-.53));
  float fence=1.-smoothstep(.04-aa.y,.053+aa.y,rail);
  float post=1.-smoothstep(.076-aa.x,.094+aa.x,pole);
  if(!depot&&!coast){
    post*=(1.-smoothstep(1.1,1.17,fg.y))*abs(vN.z);
    fence*=abs(vN.z);
  }
  float ground=1.-smoothstep(-.05,.081,fg.y);
  vec3 steel=depot?vec3(.004,.009,.012):coast?vec3(.071,.101,.119):vec3(.139,.082,.038);
  world=mix(world,steel,max(post,max(ground,fence*(depot?.13:.973))));
  if(coast){
    // Truss above the boarding platform and a terminal across the rail.
    vec2 wharf=p+proj*15.291;
    float px=fract(wharf.x*.181);
    float block=1.-smoothstep(3.31,3.385,wharf.y);
    block*=step(0.,vN.z);
    float slot=step(.043,px)*(1.-step(.916,px))*step(.96,wharf.y)*(1.-step(2.285,wharf.y));
    world=mix(world,vec3(.041,.064,.069)*(1.-slot*.575)+.31*slot*step(1.97,wharf.y),block*.684);
    float web=min(abs(fg.y-3.53),abs(fg.y-3.898));
    world=mix(world,vec3(.065,.086,.093),1.-smoothstep(.023,.068,web));
  }
  if(!depot)world+=vec3(.316,.257,.195)*ground*(.663+.261*sin(fg.x));
  // Reflections are in carriage space. Sidelight, seat backs, and
  // fluorescent luminaires reflected over the transmitted image.
  vec2 back=p+proj*(coast?8.:4.8);
  vec2 lane=abs(fract(back*vec2(.5,1.))-.5);
  float shade=.009+.121*smoothstep(.471,2.5,back.y);
  shade*=.63+.37*smoothstep(.028,.054,lane.x);
  vec2 strip=p+proj*((coast?4.061:2.721)-y)/max(.085,proj.y);
  float tube=1.-smoothstep(.055,.141,abs(fract(strip.x*.5)-.5));
  float flash=exp(-abs(back.y-(coast?3.81:2.64))*7.1);
  vec3 reflected=vec3(.59,.841,.86)*(shade+tube*flash*.73);
  vec3 c=mix(world*vec3(.642,.841,.826),reflected,.134+.741*pow(1.-k,3.21));
  float film=texture2D(uAggregate,vec2(u,y)*vec2(.73,.27)).r;
  float sparkle=smoothstep(.516,.777,film)*(.09+grime.r*.2);
  c+=(sparkle+.117*pow(max(.0,grime.r),2.))*(.34+.37*uClimate.x);
  float streak=smoothstep(.127,.347,abs(grime.a-.5));
  vec2 uv=vec2(fract(vUV.x*.5)*2.,vUV.y);
  float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
  c=mix(c,vec3(.061,.076,.073),.164*dust+.096*streak+.212*(1.-smoothstep(.0,.071,edge)));
  c+=torch*vec3(.186,.195,.18)*(.418+dust+.51*streak);
  return pow(max(vec3(.0),c/(c+vec3(.793))),vec3(.4545));
}
`;
