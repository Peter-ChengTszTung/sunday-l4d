import * as pc from 'playcanvas';
import { app, device, INST_FLOATS, INST_FORMAT, meshEntity } from '../gfx';
import { toMesh } from '../geo';
import { fogSource } from './lighting';
import { IGNITIONS, sources } from './ignition';
import { makeSoot, SOOT_SIZE } from './soot';

import { A } from './suspension';
const varyings = /* glsl */ `
  varying vec2 q;
  varying vec4 flow;
  varying vec4 shade;
  varying vec4 tint;
  varying vec4 spark;
`;
const vs = /* glsl */ `
  attribute vec3 aPosition;
  attribute vec4 aI0; // radius, rotation, material
  attribute vec4 aI1; // velocity / normal, seed
  attribute vec4 aI2; // time, life fraction, heat, emission
  attribute vec4 aI3; // centre and shutter duration
  attribute vec4 aITint;
  uniform mat4 matrix_view;
  uniform mat4 matrix_projection;
  uniform sampler2D uLightMap;
  uniform vec2 uLightScale;
  uniform vec3 uLightLv;
  uniform vec3 uAmbHi;
  uniform vec3 uLampCool;
  uniform vec3 uLampWarm;
  uniform vec3 uTorchPos;
  uniform vec3 uTorchDir;
  uniform float uTorchOn;
  uniform float uCapDust;
  ${sources}
  ${fogSource}
  ${varyings}
  void main(){
    vec3 w=aI3.xyz;
    float kind=aI0.w;
    vec3 dir=aI1.xyz;
    float angle=aI0.z;
    vec2 axis=vec2(cos(angle),sin(angle));
    mat2 turn=mat2(axis,vec2(-axis.y,axis.x));
    vec4 view=matrix_view*vec4(w,1.);
    float d=length(view.xyz),reach=max(d,.001);
    float opacity=aITint.a;
    vec2 r=aI0.xy;
    q=aPosition.xy;
    if(kind>=${A.ACID}.){
      // Surface mark in the actual tangent plane. Horizontal wet areas
      // deliberately have a stable orientation as the camera moves.
      vec3 tx=normalize(abs(dir.y)<.88?cross(vec3(0.,1.,0.),dir):cross(vec3(0.,0.,1.),dir));
      vec3 ty=cross(dir,tx);
      vec2 uv=turn*(q*r);
      view.xyz+=mat3(matrix_view)*(tx*uv.x+ty*uv.y);
    }else if(kind>=${A.SPARK}.){
      // A short shutter along the velocity vector. World-space traces
      // retain perspective, even when viewed nearly end on.
      vec3 v=mat3(matrix_view)*dir;
      vec2 segment=v.xy*max(.01,-view.z)+view.xy*v.z;
      vec2 f=dot(segment,segment)>.0000001?normalize(segment):vec2(0.,1.);
      vec2 side=vec2(f.y,-f.x);
      if(kind>=${A.TRACE}.){
        view.xyz+=v*(q.y*.5);
        view.xy+=side*(q.x*r.x);
      }else{
        float extent=length(segment)/reach*aI3.w;
        if(kind==${A.SPRAY}.){
          // A separate short exposure for spray. Keep fine beads visible
          // at distance but lose focus when they pass close to the eye.
          float width=clamp(r.x,.00191*reach,.0092*reach);
          float tail=min(extent+width*1.61,min(width*6.45,.028*reach));
          view.xy+=side*(q.x*width*1.64)+f*(q.y*tail);
          opacity*=smoothstep(.173,.564,d)*(.52+.48*smoothstep(.00051,.00197,r.x/reach));
        }else{
          float cap=mix(80.,.223*reach,uCapDust);
          view.xy+=side*(q.x*min(r.x,cap))+f*(q.y*min(cap,extent+r.y));
          opacity*=smoothstep(.09,.29,d);
        }
      }
    }else{
      float cap=mix(80.,.617*max(.0,-view.z),uCapDust);
      if(kind==${A.FLAME}.){
        // Keep the foot of a tongue in contact as the camera pitches.
        vec3 side=vec3(matrix_view[0].x,0.,matrix_view[2].x);
        side*=inversesqrt(max(.00001,dot(side,side)));
        view.xyz+=mat3(matrix_view)*(side*q.x*min(cap,r.x)+vec3(0.,(.5+.5*q.y)*2.*r.y,0.));
        opacity*=smoothstep(.125,.58,d);
      }else{
        view.xy+=turn*(q*min(r,vec2(cap)));
        opacity*=smoothstep(.074,max(.48,.85*r.y),d);
      }
    }
    gl_Position=matrix_projection*view;
    float lv=clamp(floor((w.y+.01)/uLightLv.y),0.,uLightLv.x-1.);
    vec2 uv=w.xz*uLightScale;
    uv.x=clamp(uv.x,uLightLv.z,1./uLightLv.x-uLightLv.z)+lv/uLightLv.x;
    vec3 lm=textureLod(uLightMap,uv,0.).rgb;
    vec3 light=.165+uAmbHi*(.52+.42*lm.r)+.51*(lm.g*uLampWarm+lm.b*uLampCool);
    vec3 ray=w-uTorchPos;
    float torch=uTorchOn*smoothstep(.90,.998,dot(uTorchDir,ray)/max(.001,length(ray)))/(1.+.027*dot(ray,ray));
    light+=vec3(.691,.642,.562)*torch;
    vec3 back=vec3(0.);
    for(int i=0;i<${IGNITIONS};i++){
      if(i>=uHeatCount)break;
      back+=hotLight(uHeat[i].xyz-w,i);
    }
    spark=vec4(min(vec3(2.6),sqrt(back)*.362),aI2.w);
    shade=vec4(light,kind);
    tint=vec4(aITint.rgb,opacity*(1.-air(w)));
    flow=vec4(aI2.xyz,aI1.w);
  }
`;
const fs = /* glsl */ `
  ${varyings}
  uniform sampler2D uSoot;
  uniform sampler2D uWeather;
  uniform sampler2D uAggregate;
  vec3 fire(float h){
    vec3 orange=mix(vec3(.232,.032,.006),vec3(1.,.321,.048),smoothstep(.02,.458,h));
    vec3 yellow=mix(vec3(1.21,.538,.096),vec3(1.278,1.077,.702),smoothstep(.611,1.03,h));
    return mix(orange,yellow,smoothstep(.378,.594,h));
  }
  float sq(float x){return x*x;}
  void main(){
    float kind=shade.a;
    float time=flow.x;
    float age=flow.y;
    float heat=flow.z;
    vec2 seed=fract(flow.w*vec2(1.01937,5.1731));
    vec3 light=shade.rgb;
    vec3 c=tint.rgb;
    float alpha=1.;
    float r2=dot(q,q);
    float edge=1.-smoothstep(.816,1.,r2);
    float add=0.;
    if(kind<=${A.DETONATION}.){
      vec2 cell=seed+q*(.173+.076*age);
      vec2 warp=texture2D(uWeather,cell+vec2(.103,-.151)*age).ag-.5;
      vec4 detail=texture2D(uWeather,cell*2.973+.287*warp-age*.203);
      vec2 p=q+(.181+.267*age)*warp+.104*(detail.rg-.5);
      vec2 tile=step(vec2(.5),seed);
      vec4 mass=texture2D(uSoot,tile*.5+.25+clamp(p,-1.,1.)*.231);
      float mixin=(detail.r-.5)*1.312+(detail.g-.5)*.682;
      float column=clamp(mass.r*(1.+mixin*(1.-mass.r*.76)),0.,1.);
      float relief=.497+1.136*mass.g-.22*mass.a+mixin*.364;
      vec3 opaque=light*c*max(.213,relief)+spark.rgb*(.192+.55*mass.b);
      alpha=column*edge;
      if(heat<-.5){
        // Pigment absorbs the warm flash instead of turning pale orange.
        opaque=c*(light+spark.rgb*.732)*max(.21,relief);
        alpha*=smoothstep(-1.12,.614,mixin+.291+mass.b*.39);
      }
      c=opaque;
      if(kind==${A.DETONATION}.){
        float h=heat+mass.b*.519+mixin*.53-.327*length(p)-.19*mass.g;
        c=mix(opaque,fire(h),smoothstep(.016,.257,h));
        add=.165*smoothstep(.11,.914,h);
      }
    }else if(kind==${A.GLOW}.){
      float r=length(q);
      c*=exp(-r*6.1)+.333*sq(max(0.,1.-r));
      alpha=edge;add=1.;
    }else if(kind==${A.FLAME}.){
      float y=q.y*.5+.5;
      vec2 cell=seed+vec2(.217*q.x,.383*y-time*.358);
      vec4 field=texture2D(uWeather,cell);
      vec2 curl=(field.ra-.5)*(.193+.542*y);
      vec4 fine=texture2D(uWeather,cell*2.6+curl-vec2(-.067,.186)*time);
      vec4 wisp=texture2D(uWeather,cell*6.3+.312*fine.ar+curl*1.33+vec2(.016,-.49)*time);
      float swirl=q.x+curl.x*1.63+(fine.g-.5)*(.43+.382*y)+.128*sin(time*5.+flow.w-y*8.)*y;
      float h=.94+.914*(field.g-.5)+1.41*(fine.r-.5)+.753*(wisp.a-.5)-y*1.184-abs(swirl)*(.92+.64*y);
      float ext=(1.-smoothstep(.641,1.,abs(q.x)))*(1.-smoothstep(.769,.98,y));
      float core=smoothstep(.021,.934,h);
      c=fire(h+.091*core);
      alpha=ext*smoothstep(-.108,.162,h)*smoothstep(-.011,.188,y+.057*(field.g-.5)+.087*(wisp.r-.5));
      add=.162+.35*core;
    }
    else if(kind==${A.FOAM}.||kind==${A.GLOB}.){
      vec4 field=texture2D(uWeather,q*.215+seed+age*.163);
      float r=length(q+(field.rg-.5)*.448);
      float film=smoothstep(.249,.842,r);
      float cap=1.-smoothstep(.623,.75,r);
      float spec=pow(max(0.,1.-length(q-vec2(-.31,.32))),14.);
      vec3 shine=vec3(.572,.762,.61)*film+vec3(1.,.962,.837)*spec*2.;
      c=c*(light+spark.rgb)*(.36+field.r)+shine;
      alpha=cap*(kind==${A.GLOB}.?1.:.23+.81*film+spec);
    }else if(kind<=${A.JET}.){
      float x=abs(q.x);
      float y=abs(q.y);
      if(kind==${A.JET}.){
        float dust=texture2D(uWeather,vec2(q.x*.143,q.y*1.33-time*1.1)+seed).r;
        alpha=(1.-smoothstep(.19,.69,abs(q.x+(dust-.5)*.775)))*(.13+dust*.94);
        c*=(light+.47+spark.rgb);
      }else if(kind==${A.SPRAY}.){
        // Thin ligaments detach into a leading bead and one or two
        // trailing satellites. Anti-alias the smallest subpixel droplets.
        vec2 p=vec2(q.x+.26*(seed.x-.5),q.y-.22);
        vec2 head=p*vec2(1.74,1.61);
        float bead=dot(head,head);
        float aa=clamp(.61*fwidth(bead),.15,.92);
        float core=1.-smoothstep(.781-aa,.781+aa,bead);
        vec2 tip=(q+vec2((seed.y-.5)*.894,.534))*vec2(3.38,4.18);
        vec2 mist=(q+vec2((.5-seed.y)*1.19,.803))*vec2(5.65,7.32);
        float jets=max(1.-smoothstep(.285,1.13,dot(tip,tip)),
             .825*(1.-smoothstep(.226,1.07,dot(mist,mist))));
        alpha=core*(.68+.319*smoothstep(-.71,.31,q.y))+jets*(.34+seed.x*.62);
        float glint=sq(max(0.,1.-length(head+vec2(.31,-.36))*2.39));
        c=c*(light+.156+spark.rgb*.7)*(.78+.28*bead)+
          glint*vec3(.61,.545,.442)*(.36+.64*light+spark.rgb);
      }else if(kind==${A.DRIP}.){
        alpha=1.-smoothstep(.18,1.,sq(q.x*(1.12-.374*q.y))+sq(q.y));
        c*=(light+.17+spark.rgb);
        c+=.393*pow(max(0.,1.-length(q+vec2(.314,-.413))),12.);
      }else{
        float narrow=sq(max(0.,1.-x*2.74));
        float shine=sq(1.-x);
        float tail=1.-smoothstep(.067,1.,abs(q.y-.195));
        if(kind==${A.TRACE}.)tail=smoothstep(-1.,-.526,q.y)*(1.-smoothstep(.821,1.,q.y));
        if(kind==${A.STREAK}.)tail=(1.-y);
        alpha=tail*(.671*shine+1.032*narrow);
        c=mix(c,vec3(1.,.931,.741),narrow*.63);
        add=kind==${A.STREAK}.?.07:.97;
      }
    }else{
      vec2 uv=seed+q*.413;
      vec4 field=texture2D(uWeather,uv);
      vec2 curl=field.ag-.5;
      vec4 fleck=texture2D(uWeather,uv*3.47+curl*.28);
      vec4 grain=texture2D(uAggregate,uv*2.87);
      float ridges=field.r-.5+.71*(fleck.g-.5)+.27*(grain.b-.5);
      float radius=length(q);
      float d=radius+ridges*.384;
      if(kind==${A.ACID}.){
        vec4 ripple=texture2D(uWeather,uv*1.34+curl*.17+vec2(.041,-.028)*time);
        float pools=ripple.a*.54+field.r*.423+.43*(ripple.r-.5);
        float rim=smoothstep(.65,.941,d);
        float foam=smoothstep(.541,.897,pools+rim*.195);
        float cells=smoothstep(.37,.695,fleck.b+.44*(ripple.r-.5));
        c=mix(vec3(.103,.126,.057),vec3(.624,.779,.132),foam+.38*rim+.246*cells);
        c+=vec3(.724,.896,.43)*sq(smoothstep(.39,.72,ripple.g))*smoothstep(.334,.812,grain.b);
        c*=.728+.422*light+spark.rgb;
        alpha=(1.-smoothstep(.847,.971,d+(ripple.r-.5)*.101))*edge*(.78+.22*foam);
      }else if(kind==${A.EMBER}.){
        vec4 close=texture2D(uWeather,uv*1.3+curl*.32-time*.083);
        float spots=close.r+fleck.r+ridges;
        float glaze=.38+.41*spots-.821*radius;
        alpha=(1.-smoothstep(.02,.96,d))*edge;
        c=fire(glaze*.821);
        add=.42;
      }else if(kind==${A.CINDERS}.){
        vec4 fresh=texture2D(uWeather,uv*3.2+curl*.32-time*.128);
        float glow=smoothstep(.53,.84,ridges*.6+.49*fleck.r+.53*fresh.r+smoothstep(.63,.891,d)*.146);
        c=vec3(.084,.068,.057)*(light+spark.rgb)+fire(glow)*glow;
        alpha=(1.-smoothstep(.774,.994,d))*edge;
      }else if(kind==${A.SHATTER}.){
        float a=atan(q.y,q.x);
        float radial=abs(sin(5.*a+.57*sin(a*7.+seed.x*3.)+ridges*.43));
        float trace=1.-smoothstep(.0,.102/(radius+.051),radial);
        float branches=(1.-smoothstep(.024,.1,abs(fract(4.*radius+ridges*.25)-.5)))*.372;
        float core=1.-smoothstep(.041,.179,d);
        c=mix(vec3(.642,.733,.769)*light+spark.rgb,vec3(.063),core);
        alpha=max(core,trace+branches)*(1.-smoothstep(.62,1.,radius));
      }else if(kind==${A.CRATER}.){
        // Pulverised edges, an exposed bevel and a recessed core.
        float chip=d+.062*(grain.b-.5);
        float lip=(1.-smoothstep(.294,.53,chip))*smoothstep(.171,.312,chip);
        vec3 debris=c*(light+spark.rgb)*(.594+.6*grain.b);
        c=mix(vec3(.034,.029,.026),debris,smoothstep(.173,.291,chip));
        c+=max(0.,lip*(.21+.87*q.y))*light;
        alpha=(1.-smoothstep(.314,.877,chip))*(1.-.56*smoothstep(.38,.534,grain.b))+.88*(1.-smoothstep(.16,.372,chip));
        alpha=clamp(alpha,0.,1.)*edge;
      }else if(kind==${A.STAIN}.){
        float film=1.-smoothstep(.185,.394,d+ridges*.523);
        float satellite=smoothstep(.528,.58,field.a-ridges*.38-.239*radius)*smoothstep(.52,.63,fleck.g);
        alpha=max(film,satellite)*edge;
        c*=.66+.32*light+spark.rgb;
        c+=.083*pow(smoothstep(.379,.782,grain.b),6.)*light;
      }else if(kind==${A.TREAD}.){
        // Lasting width, inset arch and separate heel. Mirror the sole
        // in its local frame. Keep heel blocks visible after the fine
        // grooves fall below a pixel.
        float broken=step(2.5,abs(heat));
        vec2 p=vec2(q.x*sign(heat),q.y);
        float toe=length(vec2((p.x-.049-.119*p.y)/.602,(p.y+.398)/.436));
        float heel=length(vec2((p.x-.061)/.487,(p.y-.548)/.301));
        float insole=max(abs(p.x+.186-.32*p.y)/.281,abs(p.y-.133)/.292);
        float grainEdge=(grain.b-.5)*.191+ridges*(.219+.231*broken);
        float outline=min(min(toe,heel),insole)+grainEdge;
        float cloud=1.-smoothstep(.17,1.198,outline);
        float track=1.-smoothstep(.89,1.032,outline);
        float bar=p.y*8.17+abs(p.x+.031)*1.26;
        float groove=smoothstep(.083,.224,abs(fract(bar)-.5));
        float cleat=1.-smoothstep(.192,.241,abs(abs(p.x)-.312));
        float detail=1.-smoothstep(.27,.96,fwidth(bar));
        float contact=track*(.659+.341*cleat)*mix(.71,groove,detail);
        float loss=smoothstep(.13,.56,.61*field.g+.41*grain.b-.111*broken);
        float ridge=(1.-smoothstep(.08,.241,abs(outline-1.097)))*(.57+.43*p.x);
        float hollow=step(1.5,abs(heat));
        alpha=edge*(.403*cloud+.84*contact+.39*ridge*hollow)*(.32+.68*loss);
        c=c*(.623+.73*light+.45*grain.b+spark.rgb);
        c*=1.-.197*contact;
        c+=vec3(.71,.615,.496)*hollow*ridge;
      }else if(kind==${A.WAVE}.){
        alpha=exp(-476.*sq(d-.749))*edge;
        c*=light+spark.rgb+.322;
      }else{
        float soot=1.-smoothstep(.017,.914,d);
        c*=light*(.617+.72*grain.b);
        alpha=edge*soot;
      }
    }
    float a=clamp(alpha*tint.a,0.,1.);
    gl_FragColor=vec4(c*a*spark.a,a*(1.-add));
  }
`;
export function makeAerosol(count: number) {
  const haze = new pc.ShaderMaterial({
    uniqueName: 'Suspension',
    attributes: {
      aPosition: pc.SEMANTIC_POSITION,
      aI0: pc.SEMANTIC_ATTR11,
      aI1: pc.SEMANTIC_ATTR12,
      aI2: pc.SEMANTIC_ATTR13,
      aI3: pc.SEMANTIC_ATTR14,
      aITint: pc.SEMANTIC_ATTR15,
    },
    vertexGLSL: vs,
    fragmentGLSL: fs,
  });
  haze.blendType = pc.BLEND_PREMULTIPLIED;
  haze.cull = pc.CULLFACE_NONE;
  haze.depthWrite = false;
  haze.setParameter('uFogOn', 1);
  const soot = new pc.Texture(device, {
    name: 'Soot',
    width: SOOT_SIZE,
    height: SOOT_SIZE,
    format: pc.PIXELFORMAT_RGBA8,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE,
    addressV: pc.ADDRESS_CLAMP_TO_EDGE,
    mipmaps: true,
    minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
    magFilter: pc.FILTER_LINEAR,
    levels: [makeSoot()],
  });
  haze.setParameter('uSoot', soot);
  haze.update();
  const sheet = toMesh(
    device,
    {
      pos: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0],
      nor: [],
      col: [],
      uv: [],
      idx: [0, 1, 2, 0, 2, 3],
    },
    false,
  );
  const ent = meshEntity(sheet, haze, undefined, 'airborne');
  const mi = ent.render!.meshInstances[0];
  const vb = new pc.VertexBuffer(device, INST_FORMAT, count, { usage: pc.BUFFER_DYNAMIC });
  mi.setInstancing(vb);
  mi.instancingCount = 0;
  ent.once('destroy', () => {
    vb.destroy();
    soot.destroy();
    haze.destroy();
  });
  app.root.addChild(ent);
  const data = new Float32Array(count * INST_FLOATS);
  return {
    data,
    upload(n: number) {
      if (n) vb.setData(data);
      mi.instancingCount = n;
    },
  };
}
