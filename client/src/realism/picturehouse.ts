// Art direction for the two houses already carved in chapter two.
// Keep the aisle carpet and the emergency fitting layout in agreement.
export const movie = 'SNOOZLE 2: COUNTING SHEEP';
export const carpet = 11;
export function auditorium(chapter: string, level: number, x: number, z: number) {
  if (chapter !== 'ch2' || level !== 2) return 0;
  return x >= 186 && x <= 219 && z >= 4 && z <= 30
    ? 2
    : x >= 167 && x <= 184 && z >= 33 && z <= 48
      ? 1
      : 0;
}
export const pile = /*glsl*/ `
          // Worn broadloom. Narrow brass fans share the weave with
          // the wine ground and fade into it at oblique angles.
          vec2 run=plane*vec2(1.41,1.18);
          vec2 diamond=vec2(run.x+run.y,run.y-run.x);
          vec2 d=fract(diamond)-.5;
          vec2 fan=d*mat2(.707,.707,-.707,.707);
          float radius=length(fan+vec2(0.,.106));
          float dist=min(abs(radius-.293),abs(radius-.332));
          float angle=atan(fan.y+.106,fan.x);
          dist=min(dist,abs(sin(9.*angle))*radius*.137+max(0.,radius-.29));
          float aa=min(.24,.002+max(footprint.x,footprint.y)*.86);
          float leaf=(1.-smoothstep(.008-aa,.008+aa,dist))*smoothstep(-.09,.10,fan.y);
          float dotty=(1.-smoothstep(.049-aa,.049+aa,radius));
          float wornPile=1.-smoothstep(.48,.78,patina.r*.84+grit.b*.22);
          float trim=(.87*leaf+.81*dotty)*(.25+.649*wornPile)*(1.-smoothstep(.013,.096,aa));
          vec3 yarn=mix(vec3(.278,.109,.135),base*vec3(.597,.433,.579),.52);
          base=mix(yarn,vec3(.553,.338,.178),trim);
          base*=.822+.38*grit.b+.613*(stains.a-.5);
          vec4 nap=texture2D(uAggregate,plane*4.17);
          base+=.111*(nap.b-.5)+.053*patina.g;
          strength=.571;polish=.044;puddle=0.;finish.g=.013;
          slope+=.336*(nap.rg-.5);
`;
