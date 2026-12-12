// Boardwalk in metres. Rows come from the floor's existing grid, so end
// checks meet the actual seams. Each face is a cut through a different log.
export const boardwalk = /* glsl */ `
          if(wood>.5 && uTerrain>1.5 && lm.r>.09){
            float outside=smoothstep(.09,.55,lm.r);
            float visible=1.-smoothstep(.052,.282,length(footprint));
            vec2 pos=local/scale;
            float w=max(footprint.x,footprint.y);
            float row=hash21(floor(grid).yx+vec2(4.12,1.76));
            float bend=(row-.517)*.148;
            vec2 eyelet=(pos-vec2((bond-.5)*1.44,bend))*vec2(.439,1.);
            float ring=length(eyelet);
            float crotch=exp(-29.*ring)*smoothstep(.24,.365,row);
            float ageLine=pos.y+.056*crotch*sign(eyelet.y)+.0021*(stains.g-.36)
                    +.0052*sin(pos.x*(4.+row*3.7)+bond*17.)+.005*bend*(grit.r-.5);
            float rings=length(vec2(ageLine+bend+.091,.025+row*.16));
            float ringsDetail=1.-smoothstep(.0019,.016,footprint.y+.04*w);
            float stroke=sin(469.*rings+bond*17.+fibers.r*3.6);
            float late=pow(.5+.5*stroke,4.)*ringsDetail;
            vec2 grainUv=vec2(plane.x*.329+row,ageLine*6.76+bond*8.2);
            vec4 score=texture2D(uAggregate,grainUv);
            float wear=smoothstep(.402,.65,.32*stains.a+.36*patina.g+.28*score.b+.14*bond);
            float shear=smoothstep(.37,.633,.31*runoff.r+.22*stains.g+.319*score.a+.161*grit.g);
            float liveEdge=1.-smoothstep(.009,.077,mm.y);
            float endGrain=1.-smoothstep(.014,.233,mm.x+age*.107);
            float bruised=smoothstep(.32,.718,.422*stains.r+.3*runoff.a+.181*row+.24*coarse);
            float split=(1.-smoothstep(.00071,.0026+.34*w,abs(ageLine-bend*.61-.0028*score.b)))
                     *smoothstep(.061,.309,endGrain+.24*crotch)*(.72+.279*patina.r)*(1.-smoothstep(.004,.029,w));
            float tar=clamp(.18*liveEdge+.152*endGrain+.21*bruised+.143*shear,0.,.624);
            vec3 worn=mix(vec3(.422,.307,.211),vec3(.636,.539,.427),smoothstep(.091,.989,row));
            worn=mix(worn,vec3(.627,.609,.55),.19+.41*wear);
            worn*=1.08+.313*(score.a-.47)+.339*(fibers.r-.5)+.109*(bond-.5);
            worn*=1.-.479*tar-.146*late-.49*split-.72*crotch-.47*seam;
            worn*=1.-.129*endGrain*liveEdge+.071*abrasion;
            // Old hardware with iron leaching into the end grain.
            vec2 hole=mm-vec2(.035+row*.019,.029+.006*(bond-.5));
            float d=length(hole);
            float blot=length(hole*vec2(.63,1.22))+.012*(grit.r-.47);
            float stain=1.-smoothstep(.01,.053,blot);
            float distFade=1.-smoothstep(.019,.056,w);
            float plug=(1.-smoothstep(.005-w*.26,.007+w*.37,d))*distFade;
            float lip=(1.-smoothstep(.007,.013+.31*w,d))*distFade;
            worn=mix(worn,vec3(.186,.113,.067),stain*.61*distFade);
            worn*=1.-.65*lip;
            worn=mix(worn,vec3(.279,.268,.244)*(.73+.361*grit.a),plug);
            worn=mix(vec3(.518,.444,.344)*(1.+.416*(stains.g-.47)),worn,visible);
            metal+=plug*.62;
            slope+=outside*visible*(vec2(.076*(score.g-.5),.674*(score.g-.5)+.157*stroke*ringsDetail)
                  +.6*sign(local)*normalize(hole+vec2(1.e-6))*(lip-plug));
            strength+=.35*outside;
            // Wet boards at the low spots. Do not paint over contact
            // shadows or path markings in the streamed ground atlas.
            float low=smoothstep(.466,.679,.57*stains.g+.23*patina.r+.23*runoff.g+.127*bruised);
            float sheet=smoothstep(.56,.814,low+.088*grit.b)*(1.-.96*seam);
            puddle=max(puddle,.526*sheet*outside);
            polish=mix(polish,.428+.386*sheet-.224*tar,outside);
            float contact=clamp(value(base)*1.61,.41,1.09);
            base=mix(base,worn*contact*(1.-.117*low),outside*.79);
          }
`;

// Low broken ripples wind around one another. Filter by metres per
// pixel, not depth, especially at grazing angles across the cove.
export const dunes = /* glsl */ `
      if(sand>.5){
        vec2 windAxis=mat2(.661,-.751,.751,.661)*plane;
        vec2 band=windAxis*vec2(.042,.019)+.059*(silt.rb-.4);
        vec4 strata=texture2D(uWeather,band);
        float broad=windAxis.x*.911+1.31*sin(windAxis.y*.267+swale.r*1.73)+strata.g*3.6;
        float crest=sin(broad);
        float phase=windAxis.x*20.4+1.48*sin(windAxis.y*1.69+strata.a*6.)+2.76*sin(windAxis.y*.79+swale.a*3.2)
          +6.34*crest+patina.r*1.62+1.17*sin(plane.y*2.023+1.85*patina.g);
        float edge=smoothstep(.14,.99,sin(phase));
        float ridge=sin(phase)+.37*sin(2.*phase+1.341);
        float ridges=1.-smoothstep(.015,.164,length(footprint));
        float deposit=smoothstep(.254,.579,.5*strata.r+.24*silt.g+.27*swale.a+.064*crest);
        float trough=smoothstep(.263,.61,.47*strata.g+.31*patina.a+.248*silt.r+.18*crest);
        float loose=(1.-.853*damp)*(1.-.61*trough);
        float crab=loose*ridges*(.73+.43*deposit);
        float salt=smoothstep(.33,.78, .36*grit.b+.35*turf.r+.23*duff.g+.204*strata.r+.19*crest);
        vec3 beige=mix(vec3(.507,.445,.344),vec3(.678,.628,.522),deposit);
        beige=mix(beige,vec3(.446,.379,.286)*(.882+.217*straw.r),.54*trough);
        soil=mix(soil,beige*(.81+.39*clod.a-.14*salt),loose*.64);
        soil*=1.-.119*trough+.086*crab*ridge+.046*loose*crest-.173*salt*clip;
        float drag=(cos(phase)+.491*cos(2.*phase+1.341))*.391;
        slope+=vec2(.661,.751)*(drag*crab+.073*loose*cos(broad));
        slope+=.279*(duff.ab-.5)*loose;
        ao*=1.-.102*crab*edge-.108*trough;
      }
`;
