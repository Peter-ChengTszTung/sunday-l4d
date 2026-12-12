// Cut-glass wheels from the dark-ride mirror projectors. Their centres
// are in world rather than eye coordinates so the pattern crosses the
// floor, railing, figures and dropped gear as the players move.
export const spacing = [19, 13.5];
export const first = [360, 32];
// Skip four dead circuits and the unroofed corner in the crypt.
// Each row is stored in the shader as a 5-bit mask.
const floorRows = [0b11011, 0b10101, 0b01110, 0b11110, 0b10101, 0b01101];
const atticRows = [0b11011, 0b10101, 0b11110];
const rows = [...floorRows, ...atticRows];
export function projectors() {
  const a: { x: number; z: number; lv: number; row: number; column: number }[] = [];
  for (const [lv, deck] of [
    [1, floorRows],
    [2, atticRows],
  ] as const) {
    for (let row = 0; row < deck.length; row++)
      for (let column = 0; column < 5; column++) {
        if (deck[row] & (1 << column))
          a.push({
            x: first[0] + column * spacing[0],
            z: first[1] + row * spacing[1],
            lv,
            row,
            column,
          });
      }
  }
  return a;
}
// Hangers between the light bridges. Rows stop before the stairwells
// and the loading sign. Every module is suspended above eye height.
export const tabsPlan = [
  [1, 370, 82, 5],
  [1, 370, 64, 5],
  [1, 370, 42.5, 5],
  [1, 413, 74.5, 4],
  [1, 352, 66, 2],
  [1, 413, 48, 3],
  [2, 352, 49, 6],
  [2, 408, 49, 5],
  [2, 364, 29, 6],
].flatMap(([lv, start, z, count]) =>
  Array.from({ length: count }, (_, j) => ({
    lv,
    x: start + 8 * j + 4,
    z,
    lamp: j % 2 === 0,
  })),
);
export const stageLight = /* glsl */ `
    if(shadeArea>.001&&uTerrain>1.5){
      if(uTerrain>2.5){
        const int circuit[9]=int[9](${rows.join(',')});
        vec2 grid=vec2(${spacing.map((v) => v.toFixed(2)).join(',')});
        vec2 pos=samplePos.xz-vec2(${first[0]}.,${first[1]}.);
        ivec2 bay=ivec2(floor(pos/grid+.5));
        int j=bay.y+(lv>1.5?6:0);
        if(bay.x>=0&&bay.x<5&&bay.y>=0&&bay.y<(lv>1.5?3:6)&&(circuit[clamp(j,0,8)]&(1<<clamp(bay.x,0,4)))!=0){
          float h=3.219-ly;
          vec2 q=pos-grid*vec2(bay);
          float bleed=(1.-smoothstep(.24,4.761,length(q)))*smoothstep(2.43,3.86,ly);
          c+=albedo*shadeArea*bleed*vec3(.125,.192,.372)*ao;
          float gobo=hash21(vec2(bay)+lv);
          float t=uTime*(.042+gobo*.084)+gobo*26.;
          float w=.93+.26*gobo;
          vec2 lens=q/max(.28,h*w);
          float r=length(lens);
          if(r<1.688&&h>.12){
            vec3 l0=normalize(vec3(-q.x,h,-q.y));
            float aperture=(1.-smoothstep(1.024,1.681,r))*smoothstep(.11,.94,h);
            float a=atan(lens.y,lens.x+.0001);
            float k=cos((a+t)*7.);
            float arc=abs(r-.73-.286*k);
            float glass=(1.-smoothstep(.013,.051,arc))+.677*(1.-smoothstep(.017,.069,abs(r-1.206)));
            float bead=length(vec2(r-.87,sin((a-.61*t)*8.)*.25));
            float star=1.-smoothstep(.076,.198,bead);
            float cut=1.-smoothstep(.086,.279,abs(r-.411-.19*k));
            float penumbra=.673+.32*sin(2.*t+5.*lens.y);
            float glow=.094+penumbra*(glass+star+.287*cut);
            vec3 light=mix(vec3(.124,.338,.831),vec3(.491,.188,.584),gobo);
            vec3 lamp=(albedo*(.278+.802*sat(dot(n,l0)))+specular*.12)*light;
            c+=lamp*shadeArea*aperture*glow*(1.-.36*contact)*ao;
          }
        }
      }else{
        // The glass runs along both sides of the gallery. The tank's
        // moving surface focuses light onto the edges of the walkway.
        vec2 q=samplePos.xz;
        vec2 line=vec2(abs(q.x-884.)-8.,abs(q.y-103.)-9.);
        float crossA=step(114.,q.y)*step(q.y,184.)*step(abs(line.x+8.),10.);
        float crossB=step(732.,q.x)*step(q.x,866.)*step(abs(line.y+9.),11.);
        if(max(crossA,crossB)>.5) {
          vec2 axis=mix(vec2(0.,sign(q.y-103.)),vec2(sign(q.x-884.),0.),crossA);
          float wash=(1.-smoothstep(1.13,9.41,abs(mix(line.y,line.x,crossA))))*shadeArea;
          vec2 ends=mix(vec2(q.x-732.,866.-q.x),vec2(q.y-114.,184.-q.y),crossA);
          wash*=smoothstep(0.,3.2,min(ends.x,ends.y))*(1.-smoothstep(9.,10.,abs(dot(q-vec2(884.,103.),axis))));
          vec2 water=vec2(dot(q,axis.yx),dot(q,axis))+.46*ly;
          float t=uTime;
          vec4 s=texture2D(uWeather,water*.084+.006*t);
          vec2 uv=water+vec2(.24*sin(water.y*1.52+.92*t),.14*sin(water.x*1.62+.44*t))+.42*s.rg;
          vec2 flow=vec2(.69,.29)*t;
          vec2 a=uv*vec2(3.71,2.99)+flow;
          float caustic=abs(sin(a.x+cos(a.y))+sin(a.y+.66*cos(a.x-flow.x))+.84*cos(a.x+1.75*a.y+.92*t));
          float ripple=(1.-smoothstep(.006,.283,caustic))*(1.-smoothstep(6.,22.,length(samplePos-view_position)));
          vec3 light=vec3(.109,.714,.829)*(.427+.684*s.g)*wash;
          vec3 l0=normalize(vec3(axis.x,.76,axis.y));
          c+=light*(albedo*(.136+.293*ripple)+.077*specular)*(.27+.73*sat(dot(l0,n)))*ao;
        }
      }
    }
`;
