import { STOREY } from '../../../shared/constants';
import { M } from './forge';
import { fogSource } from './lighting';

// Tank coordinates use X along the window, positive Z out into the
// gallery. Swimming bodies are authored facing X. Store the orbit phase,
// lane and optical depth of each instance in its standard paint slot.
export const seaVS = /* glsl */ `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec4 aColor;
attribute vec4 aI0;attribute vec4 aI1;attribute vec4 aI2;attribute vec4 aI3;attribute vec4 aITint;
varying vec3 nrm;
varying vec3 hue;
varying vec3 world;
varying vec3 local;
varying float distanceInWater;
varying float elevation;
flat varying float surface;
uniform float uTime;
uniform mat4 matrix_view; uniform mat4 matrix_projection;
void main(){
   mat4 m=mat4(aI0,aI1,aI2,aI3);
   surface=floor(aColor.a*255.+.5);
   local=aPosition;
   vec3 p=aPosition;
   vec3 n=aNormal;
   hue=aColor.rgb;
   float tilt=dot(aI3.xz,vec2(.362,.674));
   bool exhibit=aITint.r>.994;
   float phase=6.283185*aITint.r;
   float transit=aITint.g;
   float depth=aITint.b*7.;
   float time=uTime;
   if(surface==${M.weed}.){
      float k=p.y;
      float t=1.338*time+tilt-.174*p.x;
      vec2 current=vec2(.071,.052)*sin(t-k)+vec2(.021,-.014)*cos(3.1*t+3.762*k);
      p.xz+=k*current;
      p.y-=min(.047,k*.009)*sin(t+1.109*k);
      n.y-=dot(current,n.xz);
   }
   if(surface>=${M.shark}.&&surface<=${M.shoal}.){
      bool ray=surface==${M.ray}.;
      bool shoal=surface==${M.shoal}.;
      float k=dot(aPosition.xz,vec2(.133,.42));
      float tail=phase+(ray?2.216:shoal?13.337:4.372)*time;
      if(ray){
        // A wave travels from the anterior margin to the wing tips.
        float q=abs(p.z);
        float a=tail-1.14*q+p.x*1.91;
        float rise=pow(q,1.68);
        p.y+=.398*rise*sin(a);
        if(n.y<-.29&&q>.255)hue=mix(hue,vec3(.746,.753,.634),smoothstep(.26,.53,q));
        n.z-=sign(p.z)*n.y*(.669*pow(q,.68)*sin(a)-.454*rise*cos(a));
        n.x-=n.y*.76*rise*cos(a);
        p.z+=.116*pow(max(0.,-.324-p.x),2.)*sin(tail+p.x*3.);
      }else if(!shoal){
        // Recoil is small at the snout. The tail traces a larger arc.
        float d=max(.0,.733-p.x);
        float a=tail+1.936*p.x;
        float amp=.022+.072*d*d;
        p.z+=amp*sin(a);
        n.x-=(amp*1.936*cos(a)-.144*d*sin(a))*n.z;
        p.x+=.026*d*d*(1.-cos(a)*cos(a));
      }else{
        float a=tail+8.6*p.x+3.*p.y+2.*p.z;
        p.z+=.017*sin(a);
        p.y+=.028*cos(.24*tail+k*7.);
        n.x-=.146*n.z*cos(a);
      }
      if(!exhibit){
         float span=shoal?3.142:(3.338+transit*.673);
         float t=phase+time*(shoal?.312+transit*.119:.163+transit*.093);
         float ct=cos(t),st=sin(t);
         float r=shoal?.802:1.071;
         vec2 path=vec2(span*st,r*ct);
         vec2 heading=normalize(vec2(span*ct,-r*st));
         mat2 turn=mat2(heading,vec2(-heading.y,heading.x));
         p.xz=turn*p.xz+path;
         n.xz=turn*n.xz;
         p.y+=.219*sin(t*2.+phase)+.042*sin(1.09*time+phase+k*.161);
      }
   }
   if(surface==${M.bubble}.){
      float t=fract(aColor.r+.126*time+.172*transit);
      p.y+=.073+3.443*t;
      p.xz+=vec2(.119,.163)*sin(vec2(2.24,1.76)*t*6.28+aColor.r+tilt);
   }
   if(surface==${M.plankton}.){
      float t=time*(.493+.478*aColor.g)+6.283*aColor.r;
      p+=vec3(.163*cos(t),.118*sin(t*.71),.136*sin(t));
   }
   if(exhibit){distanceInWater=max(.0,1.-p.z*.2);elevation=clamp(p.y+.92,.3,3.53);}
   else {distanceInWater=max(.0,depth-p.z*length(aI2.xyz));elevation=(aI3.y-${STOREY})+p.y*length(aI1.xyz);}
   nrm=normalize(transpose(inverse(mat3(m)))*n);
   world=(m*vec4(p,1.)).xyz;
   gl_Position=matrix_projection * (matrix_view * vec4(world,1.));
}`;

export const seaFS = /* glsl */ `
uniform sampler2D uWeather;
uniform sampler2D uAggregate;
uniform vec3 uTorchPos;
uniform vec3 uTorchDir;
uniform float uTorchOn;
uniform float uTime;
varying vec3 nrm;
varying vec3 hue;
varying vec3 world;
varying vec3 local;
varying float distanceInWater;
varying float elevation;
flat varying float surface;
${fogSource}
float ridge(vec2 c,vec2 v) {
 vec4 a=texture2D(uWeather,c+v);
 vec4 b=texture2D(uWeather,c*.88-v*1.57);
 float d=abs(a.a+a.r*.31-b.a-b.g*.362);
 float line=1.-smoothstep(.0,.041+min(.089,.221*fwidth(d)),d);
 return .391*line*line;
}
void main(){
 vec3 view=normalize(view_position-world);
 vec3 n=normalize(nrm);
 if(!gl_FrontFacing)n=-n;
 float t=uTime;
 float h=clamp(elevation/3.58,0.,1.);
 float deep=distanceInWater;
 vec3 key=normalize(vec3(.24,1.,.37));
 vec2 p=world.xz-key.xz*elevation;
 vec2 flow=vec2(.024,.014)*t;
 vec4 a=texture2D(uWeather,.152*p+flow*.57);
 vec4 grit=texture2D(uAggregate,(local.xz+local.y*vec2(.356,.931))*2.163);
 float veil=smoothstep(.206,.821,a.a+.091*grit.a);
 vec2 crest=vec2(p.x*.076+p.y*.087,p.x*.053-p.y*.073);
 float sheen=texture2D(uWeather,crest+flow*.415).g;
 float bands=ridge(p*.192+.063*a.ag,flow)+.71*ridge(p.yx*.284-.126*a.rr,flow.yx*.711);
 vec2 shaftUV=vec2(p.x-.73*p.y,p.x+p.y)*vec2(.293,.031)+vec2(.016,.003)*t;
 float rays=smoothstep(.388,.679,texture2D(uWeather,shaftUV).a);
 vec3 top=vec3(.201,.696,.71);
 vec3 bottom=vec3(.027,.147,.201);
 vec3 water=mix(bottom,top,h*h)*(.647+.164*veil+.062*rays+.096*sheen);
 vec3 light=mix(vec3(.237,.561,.655),vec3(.561,.938,1.048),h);
 float facing=max(.0,dot(n,key));
 vec3 fill=mix(vec3(.063,.217,.243),vec3(.254,.497,.522),h);
 float glint=pow(max(0.,dot(n,normalize(view+key))),51.);
 float edge=pow(max(.0,1.-abs(dot(n,view))),3.);
 float y=1.+.534*(grit.a-.445);
 vec3 colour=hue*(light*(.24+facing*.84)*(.581+veil*.727)+fill)*y;
 colour+=light*hue*(1.324*bands*(.178+.963*facing));
 if(surface==${M.deep}.){
    vec2 q=vec2(local.x,local.y)*vec2(.123,.097);
    float shift=texture2D(uWeather,q+vec2(flow.x,0.)).r;
    colour=water*(.482+.178*shift)+vec3(.017,.072,.091)*rays*h;
 }else if(surface==${M.surface}.){
    // Snell's window, seen from the wet side. Two waves move in
    // different directions. Sample the seabed colour where the ray
    // turns down again, breaking up the light at the critical angle.
    vec2 s=world.xz;
    vec4 ripple=texture2D(uWeather,s*vec2(.256,.118)+flow*1.461);
    vec4 crossflow=texture2D(uWeather,s.yx*vec2(.244,.356)-flow.yx*1.126+ripple.ag*.071);
    vec2 slope=.793*(ripple.ag-.5)+.461*(crossflow.rg-.5);
    slope+=vec2(.084,.067)*cos(vec2(s.x*4.267-s.y*1.583,s.y*7.141+s.x*2.753)+t*vec2(1.624,-1.187));
    vec3 norm=normalize(vec3(slope.x,-1.,slope.y));
    float ct=clamp(dot(view,norm),.0,1.);
    float tw=clamp(fwidth(ct)*.49,.019,.118);
    float above=smoothstep(.661-tw,.661+tw,ct);
    vec3 r=reflect(-view,norm);
    vec2 bed=world.xz+r.xz*3.24/max(.4,-r.y);
    float shadow=texture2D(uWeather,bed*.14).r;
    float bank=smoothstep(.15,.808,shadow+.129*r.y);
    vec3 bent=mix(bottom,top,.168+.463*bank+.187*sheen);
    vec3 lights=vec3(.575,1.,1.)*(.26+.97*pow(max(.0,dot(key,-norm)),17.));
    lights+=vec3(.85,1.,.92)*(.921*bands+pow(max(.0,dot(view,-key)),28.));
    colour=mix(bent,lights,above);
 }else if(surface==${M.weed}.){
    colour+=.521*edge*vec3(.164,.425,.269);
 }else if(surface==${M.polyp}.){
    colour+=hue*(.311+.41*glint+.22*edge);
 }else if(surface>=${M.shark}.&&surface<=${M.shoal}.){
    colour+=light*(.393*glint+.189*edge);
    if(surface==${M.ray}.&&n.y>.4){
      float side=abs(local.z)-.273-.093*cos(local.x*7.);
      float shoulder=(1.-smoothstep(.012,.091,abs(side)))*smoothstep(.011,.277,local.x);
      colour+=.43*shoulder*light;
    }
    float belly=smoothstep(.413,.767,hue.g);
    colour+=hue*vec3(.069,.051,.04)+belly*vec3(.248,.214,.172);
    colour+=.036*(grit.r-.5)*light;
 }else if(surface==${M.bubble}.){
    colour=water+.174*light+.412*light*edge+light*glint;
 }else if(surface==${M.plankton}.){
    colour=water+light*(.047+.29*hue.g)*(.57+.384*sin(6.28*hue.r+t*.418));
 }
 if(uTorchOn>.5){
    vec3 delta=uTorchPos-world;
    vec3 L=normalize(delta);
    float beam=smoothstep(.914,.996,-dot(L,uTorchDir))/(1.+.036*dot(delta,delta));
    colour+=vec3(.764,.979,1.)*(.091+hue*max(0.,dot(L,n)))*beam*.628;
 }
 // Longer paths attenuate warm wavelengths first.
 vec3 trans=exp(-vec3(.287,.146,.115)*deep);
 float shaft=.221*veil+.364*rays+.214*sheen+.062*bands;
 colour=mix(water,colour,trans)+vec3(.058,.254,.29)*(.177+h*h)*shaft*min(.83,deep*.213);
 gl_FragColor=vec4(fogged(colour,world),1.);
}`;
