// Orthographic renderer. A terrain vertex, the ground under a model and the
// input overlay share x/y. Depth is the independent axis toward the camera.
const sprayUV = `
uniform float breeze, cropHeight;
uniform vec3 squall;
// The two odd corners are the free end of a spray. Roots stay on the limb.
vec3 sway(vec3 p,float code){
 bool grain=code>=35. && code<36.;
 float stem=grain?(code-35.)*16.:0.;
 if(grain) p.z-=stem*(1.-cropHeight);
 if(breeze>=0. && (stem>0. || (code>=16. && code<32. && mod(code,2.)>.5))){
   float phase=dot(p.xy,vec2(.022,.016));
   float gust=sin(1.35*breeze+phase)+.32*sin(2.34*breeze+2.*phase+.1*p.z);
   float age=(squall.x-p.x)*squall.y;
   float strength=smoothstep(0.,.18,age)*(1.-smoothstep(.8,1.,age));
   gust+=strength*squall.z*(1.2+.75*sin(2.1*breeze+phase)+.36*gust);
   float bend=grain ? .098*stem*cropHeight : .14+.68*smoothstep(0.,63.,p.z);
   p.xy+=vec2(1.,.28)*gust*bend;
   if(grain) p.z-=min(.32*stem*cropHeight,.14*gust*gust*bend);
 }
 return p;
}
vec2 branch(float code){
 float k=code-16.;
 vec2 cell=vec2(mod(floor(k/4.),2.),floor(k/8.));
 vec2 corner=vec2(mod(k,2.),mod(floor(k/2.),2.));
 return (vec2(520.5,8.5)+cell*256.+corner*239.)/1024.;
}`;
const vertexSource = `
${sprayUV}
attribute vec3 position,tint;
attribute float surface;
uniform vec4 camera;
uniform vec2 center;
uniform float pass;
varying vec3 pigment,worldPoint;
varying float material,damage,breach;
varying vec2 garment;
void main(){
 material=surface;vec3 p=sway(position,surface);worldPoint=position;pigment=tint;
 damage=pass==1. && tint.r<=-2.?floor(-tint.r*.5):0.;
 breach=0.;
 if(damage>0.){
   pigment.r=-tint.r-2.*damage;
   breach=floor(tint.g*.5)/16.;
   pigment.g=tint.g-breach*32.;
 }
 garment=vec2(0.);
 if(surface>=16. && surface<32.){
   material=16.;
   garment=branch(surface);
 }else if(surface>=11. && surface<15.){
   material=floor(surface);
   garment.y=fract(surface)*128.-8.;
 }else if(surface>4. && surface<4.5){
   garment.x=(surface-4.01)*2.5;
 }else if(surface<0.){
   material=-floor(-surface/4194304.);
   garment=vec2(mod(floor(-surface/2048.),2048.),mod(-surface,2048.))/360.;
 }
 vec2 surface=vec2(p.x,p.y-.79*p.z);
 gl_Position=vec4((surface-camera.xy)*camera.zw+center, -(p.y+.7*p.z)/16384.,1.);
 // Ignore small depth differences from the worker's own clothes and tools.
 if(pass==9.)gl_Position.z-=9./16384.;
}`;
const fragmentSource = `
precision highp float;
varying vec3 pigment,worldPoint;
varying float material,damage,breach;
varying vec2 garment;
uniform sampler2D soil,surfaces,workwear,meadow,earth,pebbles,variation,cover;
// Mirror sample within a quadrant and leave a gutter for linear filtering.
vec3 swatch(vec2 uv, vec2 quadrant){
 vec2 tile=abs(fract(uv*.5)*2.-1.);
 return texture2D(surfaces,quadrant*.5+.012+tile*.476).rgb;
}
uniform vec4 bounds;
// xy is reciprocal snapshot size, zw is the camera translation in UVs.
// A negative x marks a fresh capture. Zero bypasses the snapshot.
uniform vec4 groundCache;
// Leading edge, reciprocal signed width, rain and snow weights.
uniform vec4 storm;
uniform vec4 season;
// Staining and settled snow outlast falling precipitation by five seconds.
float stormAge(vec2 p){
 if(storm.y==0.) return 0.;
 float drift=31.*sin(.012*p.y+.002*storm.x)+14.*sin(.033*p.y-.005*storm.x);
 return (storm.x+drift-p.x)*storm.y;
}
float accumulation(float age){
 return smoothstep(0.,.34,age)*(1.-smoothstep(.86,1.2,age));
}
vec3 exposed(vec3 base,float hollows,float snowCover){
 if(storm.y==0.) return base;
 float age=stormAge(worldPoint.xy);
 float amount=accumulation(age);
 float wet=amount*storm.z;
 vec3 sheen=vec3(.19,.25,.31)*smoothstep(.62,.86,hollows);
 vec3 damp=base*(1.-.39*wet)+sheen*wet;
 float snow=smoothstep(.47,1.,hollows+.32*amount)*amount*storm.w*snowCover;
 return mix(damp,vec3(.53,.61,.68)+.44*base,snow);
}
uniform float modelScale,pass,clock,rainTime,lamplight,southGrade;
// xyz points toward the light in uncompressed world coordinates.
uniform vec4 keyLight;
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
// Cross-channel distance follows the same bends as river() in terrain.js.
// The two permanent decks supply their own signed grades. Frontier maps
// use a zero span so neither the channel nor its pilings appear on lakes.
uniform vec4 channel;
uniform vec4 skyWater,span;
float beachLine(float x){
 return 3.*sin(x/25.)+6.*cos(x/55.)+1.3*sin(x*.32);
}
vec3 waterSurface(vec2 p,vec3 base,vec3 mask,vec2 drift,vec3 local){
 bool river=channel.z>0.;
 bool ocean=!river && skyWater.w>0. && p.y<12.;
 float phase=river?(p.y-channel.y)*6.2831853/channel.z:0.;
 float across=river?p.x-channel.x-24.*sin(phase)-6.*sin(2.*phase):p.x;
 bool lake=!river && !ocean;
 float speed=river ? 1. : (ocean ? .72 : .17);
 vec2 q=vec2(across,p.y);
 vec2 uv=q*vec2(.009,lake ? .01 : .017);
 vec2 advect=vec2(.002,-.032)*clock*speed;
 // Analytic ripples keep the same wave height on either side of a
 // cached fragment, where implicit texture derivatives can be undefined.
 vec2 low=(uv+advect)*12.;
 vec3 swell=vec3(noise(low),noise(low+37.),noise(low+81.));
 vec2 bend=swell.gb-.5;
 vec2 high=(q*vec2(.029,.086)+advect*3.1)*8.+bend*1.18;
 high.y+=.16*sin(.72*q.x+.27*q.y);
 vec3 fine=vec3(noise(high),noise(high+24.),noise(high+53.));
 float crest=.53*swell.r+.47*fine.g;
 float shallow=river?mask.g:smoothstep(.25,.53,base.r);
 vec3 bed=texture2D(pebbles,(p*vec2(1.,1.61)+drift)/66.).rgb;
 vec3 water=base*vec3(.75,.84,.81)*(.83+.31*swell.g+.09*fine.r);
 water=mix(water,bed*vec3(.55,.74,.68),shallow*(river ? .70 : .22));
 // Broken reflections alternate between dark cloud undersides and open sky.
 float cloud=noise(p/62.+vec2(-clock*.038,0.));
 float facets=smoothstep(.43,.85,crest+.20*(cloud-.5));
 float glint=smoothstep(.78,.97,fine.r+.22*bend.y)*smoothstep(.55,.82,crest);
 float path=river?1.-smoothstep(1.,33.,abs(across+10.+14.*bend.x)):cloud;
 float shine=(lake ? .28 : .68)*(.34+1.12*path);
 vec3 reflected=skyWater.rgb*(.62+.58*cloud);
 water=mix(water,reflected,(.055+.33*facets*shine)*(1.-.67*shallow));
 water+=skyWater.rgb*glint*.66*shine*(1.-shallow);
 float foam=0.;
 if(river){
   float dx=p.x-channel.x;
   float south=step(channel.y+.5*channel.z,p.y);
   float deck=p.y-channel.y-south*channel.z-abs(dx)*mix(channel.w,southGrade,south);
   // Short, forked wakes start behind the supporting timbers.
   float tail=deck-19.;
   float shade=(1.-smoothstep(15.,34.,abs(deck-3.)))*(1.-smoothstep(65.,91.,abs(dx)));
   water*=1.-.56*shade;
   if(tail>0. && tail<44. && abs(dx)<56.){
     float post=dx-21.*clamp(floor(dx/21.+.5),-1.,1.);
     float trail=abs(post-.13*tail+3.4*bend.x+2.*(fine.g-.5));
     float ripple=abs(trail-.19*tail-1.);
     foam+=(1.-smoothstep(.1,3.,ripple))*(1.-smoothstep(3.,31.,tail))*.48;
     foam+=.17*(1.-smoothstep(1.,6.,trail))*(1.-smoothstep(4.,28.,tail));
   }
   foam+=smoothstep(.68,.95,shallow+.3*bend.x)*.66;
   if(span.w>0. && p.x>=span.x && p.x<=span.y){
     float downstream=p.y-span.z;
     float hull=abs(mod(p.x-channel.x+17.5,35.)-17.5);
     water*=.98-.42*(1.-smoothstep(9.,19.,abs(downstream)));
     float tip=downstream-20.;
     if(tip>0. && tip<26.){
       float wake=abs(hull-.31*tip-1.+2.*bend.x);
       foam+=.56*(1.-smoothstep(.1,3.,wake))*(1.-smoothstep(4.,25.,tip));
     }
   }
 }else if(ocean){
   float distanceToBeach=beachLine(p.x)-p.y;
   float breaker=sin(distanceToBeach*.39+clock*1.08+1.15*bend.y);
   foam=(1.-smoothstep(1.,29.,distanceToBeach))*(.18+.82*smoothstep(.47,.94,breaker));
 }else{
   foam=.29*smoothstep(.64,.98,shallow);
 }
 float gritWater=noise(q*vec2(.68,1.1)-vec2(0.,clock*speed*1.8));
 float lace=smoothstep(.42,.82,fine.b+.31*bend.x+.36*(local.g-.5)+.52*(gritWater-.5));
 return mix(water,vec3(.76,.86,.81),min(.83,foam*lace));
}

// World-space hazards are blended after the cached ground and paths, before
// bridges, contact shadows, vegetation and actors. xy = center, zw = extents.
uniform vec4 hazard;
uniform vec2 eventClock;

// The difference between the closest two seeds gives narrow fracture seams.
float fracture(vec2 q){
 vec2 f=fract(q), cell=floor(q);
 float first=8., second=8.;
 for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){
   vec2 n=vec2(float(x),float(y)), key=cell+n;
   vec2 d=n+.15+.7*vec2(hash(key),hash(key+31.))-f;
   float v=dot(d,d);
   second=min(second,max(first,v));
   first=min(first,v);
 }
 return sqrt(second)-sqrt(first);
}

vec4 eventGround(vec2 p){
 vec2 local=p-hazard.xy, margins=hazard.zw-abs(local);
 float kind=eventClock.x, age=eventClock.y;
 if(kind==3. ? margins.x < -120. : kind==2. ? (margins.y < -100. || margins.x < -14.) : min(margins.x,margins.y)<0.) discard;
 float t=rainTime<0.?0.:age;
 vec2 plane=p*vec2(1.,1.61);
 vec3 grain=texture2D(variation,plane/187.).rgb;
 vec2 q=plane+4.*(grain.gb-.5);
 float fine=noise(plane*1.13);
 float patchiness=noise(q*.026);
 if(kind==1.){
   vec2 d=local/hazard.z;
   float r=length(d), heat=exp(-age*.23);
   vec3 bed=texture2D(soil,(p-bounds.xy)/bounds.zw).rgb;
   if(bed.b>bed.r*1.07 && bed.b>bed.g*.81){
     float wave=sin(r*39.-t*9.+grain.b*3.);
     float foam=smoothstep(.39,.95,wave)*grain.g;
     return vec4(.74,.83,.82,foam*(1.-smoothstep(.2,1.,r))*(1.-smoothstep(0.,7.,age)));
   }
   float rubble=noise(q*.17);
   float radius=r+.087*(grain.g-.5)+.16*(patchiness-.5)+.061*(rubble-.5)+.022*(fine-.5);
   radius+=.032*sin(d.x*17.+d.y*6.);
   float rim=1.-smoothstep(.007,.08,abs(radius-.34));
   vec2 ray=d/max(r,.001);
   float streak=noise(ray*13.+r*3.+grain.gb*1.7);
   float ash=smoothstep(.15,.9,streak)*(.8+.4*grain.r);
   float cover=1.-smoothstep(.34,.53+.36*ash,radius);
   cover*=1.-smoothstep(.35,.77,r)*(.93-.58*rubble);
   vec3 soil=mix(vec3(.105,.079,.063),vec3(.29,.225,.169),grain.g);
   float light=dot(ray,vec2(-.77,-.63));
   soil+=vec3(.21,.17,.12)*rim*(.62+light*.54)*(.28+1.26*rubble);
   soil+=vec3(.17,.155,.13)*smoothstep(.67,.9,rubble)*fine;
   soil*=.57+.53*fine+.43*patchiness+.3*ash;
   float melt=1.-smoothstep(.04,.26,radius);
   float veins=1.-smoothstep(.015,.11,fracture((q+grain.gb*5.)/9.));
   soil+=vec3(1.,.32,.045)*heat*melt*(.32+veins*1.7+.65*fine);
   return vec4(soil,cover*(1.-smoothstep(26.,30.,age)));
 }
 float fade=smoothstep(0.,1.3,age)*(1.-smoothstep(27.,30.,age));
 if(kind==2.){
   float meander=17.*sin(p.x*.015)+9.*sin(p.x*.051);
   float edge=hazard.w-abs(local.y+meander)+38.*(noise(q*.013)-.5)+17.*(grain.g-.5);
   edge=min(edge,margins.x);
   vec2 flow=vec2(q.x-t*12.,q.y);
   float eddy=noise(flow*vec2(.022,.13));
   float chop=noise(flow*vec2(.067,.48)+eddy+vec2(t*1.3,0.));
   float crest=smoothstep(.69,.91,chop+.26*(eddy-.5));
   float foam=(1.-smoothstep(1.,15.,edge))*smoothstep(.35,.76,chop);
   vec3 pool=mix(vec3(.115,.214,.225),vec3(.36,.375,.28),patchiness);
   pool+=vec3(.14,.19,.22)*eddy+vec3(.42,.49,.49)*(crest*.72+foam);
   return vec4(pool,fade*smoothstep(-14.,19.,edge)*(.58+.25*grain.g));
 }
 if(kind==3.){
   // The front advances across fixed ground. Frost settles in pockets before
   // they join into a sheet, with darker wet ground along the thawing rim.
   float drift=24.*sin(p.y*.018+p.x*.003)+12.*sin(p.y*.042-p.x*.012);
   float bank=hazard.z-abs(local.x+drift);
   float edge=bank+45.*(noise(q*.011)-.5)+26.*(patchiness-.5)+13.*(grain.b-.5);
   float crust=smoothstep(-17.,27.,edge+12.*(fine-.5));
   float hoar=smoothstep(-40.,14.,edge)*smoothstep(.3,.77,grain.g*.57+patchiness*.43);
   vec2 buckle=vec2(noise(plane*.054),noise(plane*.072+17.))-.5;
   float crack=fracture((plane+grain.gb*3.1+4.5*buckle)/62.);
   float fissure=(1.-smoothstep(.004,.035,crack))*smoothstep(.22,.73,patchiness+.22*fine);
   float frost=smoothstep(.41,.87,grain.g*.44+patchiness*.42+.19*fine);
   vec3 ice=mix(vec3(.27,.445,.53),vec3(.79,.87,.89),frost);
   ice+=.17*(1.-smoothstep(.0,.085,crack))-.39*fissure;
   ice+=.095*noise(q*vec2(.061,.054))+.08*smoothstep(.71,.94,grain.r);
   ice+=.06*(fine-.5)+.05*noise(q*vec2(.12,1.6));
   ice=mix(vec3(.83,.88,.86),ice,smoothstep(-8.,44.,edge));
   return vec4(ice,fade*(crust*(.50+.34*frost)+.28*hoar*(1.-crust)));
 }
 // Parched ground retains road wear and leaves open water untouched.
 vec3 tex=texture2D(soil,(p-bounds.xy)/bounds.zw).rgb;
 if(tex.b>tex.r*1.07 && tex.b>tex.g*.81) discard;
 float dry=smoothstep(.24,.81,.6*patchiness+.62*grain.g);
 float crack=1.-smoothstep(.01,.064,fracture(q/12.));
 vec3 earthTone=mix(vec3(.53,.38,.19),vec3(.77,.61,.35),fine);
 earthTone*=.81+.24*grain.b-.63*crack*dry;
 return vec4(earthTone,fade*(.24+.34*dry));
}
void main(){
 vec2 p=worldPoint.xy;
 // A depth-tested, broken silhouette keeps the building readable through it.
 if(pass==9.){
   if(mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),3.)>1.)discard;
   gl_FragColor=vec4(.68,.84,.95,1.);
   return;
 }
 if(pass==7.){gl_FragColor=eventGround(p);return;}
 if((pass==5. || pass==6.) && material<.5){
   // Crosscut boards run across the road. Darken worn tracks while
   // preserving highlights along the raised edges and iron fasteners.
   float south=step(channel.y+.5*channel.z,p.y);
   float dx=p.x-channel.x;
   float along=p.y-channel.y-south*channel.z-abs(dx)*mix(channel.w,southGrade,south);
   if(pass==6.){
     along=(p.y-span.z)*1.6;
     dx*=6./7.;
   }
   vec2 timber=vec2(dx*1.35,along*.15);
   float checks=noise(vec2(dx*3.7,along*.25));
   float fibre=noise(timber+noise(timber*.23)*.8);
   float wear=1.-smoothstep(1.,4.,abs(abs(along)-7.)+fibre);
   float edge=smoothstep(.37,.49,abs(fract(dx/6.)-.5));
   float silver=noise(timber*.18);
   vec3 oak=mix(pigment,vec3(.51,.46,.39),.10+.22*silver);
   vec3 board=oak*(.69+.39*fibre+.19*noise(timber*2.4)-.18*wear+.07*edge);
   board*=.78+.22*(1.-smoothstep(15.,20.,abs(along)));
   board*=.87+.23*checks+.12*(hash(floor(p*3.))-.5);
   board*=1.-.31*smoothstep(.42,.49,abs(fract(dx/6.)-.5));
   gl_FragColor=vec4(exposed(board,.44*fibre+.13*wear,.68-.44*wear),1.);
   return;
 }
 // Lay down precipitation above cached terrain and below live paths and shadows.
 if(pass==4.){
   float age=stormAge(p);
   bool local=age>0. && age<1.2;
   if(!local && season.y<=0. && season.x<=0.) discard;
   float amount=accumulation(age);
   vec2 uv=(p-bounds.xy)/bounds.zw;
   vec3 mask=texture2D(cover,uv).rgb;
   vec3 soilTint=texture2D(soil,uv).rgb;
   bool water=soilTint.b>soilTint.r*1.07 && soilTint.b>soilTint.g*.81;
   vec2 plane=p*vec2(1.,1.61);
   vec3 fine=texture2D(variation,plane/92.).rgb;
   float field=texture2D(variation,plane.yx/413.).g;
   // Composite the front over the same seasonal base at both edges.
   float litter=hash(floor(plane/2.3));
   float fall=season.x*smoothstep(.31,.74,field+.23*fine.r)*(.18+.23*smoothstep(.81,.99,litter));
   float frost=season.y*smoothstep(.41,.72,.56*field+.44*fine.r-.23*mask.r);
   vec4 bed=vec4(mix(vec3(.54,.33,.12),vec3(.75,.81,.85),season.y),water?0.:fall+frost*.61);
   if(!local || storm.z+storm.w==0.){
     gl_FragColor=bed;
     return;
   }else if(storm.w>.5){
     if(water) discard;
     float drift=.56*field+.44*fine.r-.22*mask.r+.16*hash(floor(plane*1.5));
     float coverDepth=smoothstep(.45,1.,drift+.24*amount);
     gl_FragColor=vec4(vec3(.74,.82,.88)*(.72+.39*fine.b),amount*(.18+.72*coverDepth));
   }else{
     float pool=smoothstep(.53,.8,.67*fine.g+.33*field+.09*mask.r);
     vec3 sky=mix(vec3(.02,.05,.08),vec3(.48,.58,.66),pool);
     float impact=0.;
     if(age<1. && rainTime>=0. && (water || pool>.45)){
       vec2 cell=plane/7.;
       float seed=hash(floor(cell));
       float life=fract(seed*31.+rainTime*1.7);
       float radius=length(fract(cell)-.32-.36*vec2(seed,fract(seed*77.)));
       impact=(1.-smoothstep(.015,.055,abs(radius-.31*life)))*(1.-life);
     }
     float track=water?0.:smoothstep(.25,.81,mask.r);
     vec3 mud=mix(vec3(.14,.085,.05),vec3(.43,.49,.51),pool*pool);
     gl_FragColor=vec4(mix(sky,mud,track)+.6*impact,
       amount*((water?.08:.19+.24*pool+.26*track)+.37*impact));
   }
   float under=bed.a*(1.-gl_FragColor.a);
   float combined=gl_FragColor.a+under;
   gl_FragColor=vec4((bed.rgb*under+gl_FragColor.rgb*gl_FragColor.a)/max(.0001,combined),combined);
   return;
 }
 if(pass==3. || pass==8.){
   if(material<1.5){
     // Broad sky occlusion under the footprint and a tight contact core.
     float occlusion=.34*material*material+.27*smoothstep(.64,1.,material);
     gl_FragColor=vec4(.048,.061,.075,occlusion);
     return;
   }
   // Scuffed soil follows the building axes. Break up the perimeter and
   // taper a second patch outwards from the threshold.
   vec2 q=pigment.xy;
   vec2 plane=p*vec2(1.,1.61);
   vec3 grain=texture2D(variation,plane/47.).rgb;
   vec2 uv=(p-bounds.xy)/bounds.zw;
   vec3 ground=texture2D(soil,uv).rgb;
   if(texture2D(cover,uv).b>.48 || (ground.b>ground.r*1.07 && ground.b>ground.g*.81)) discard;
   if(material>11.5){
     // Scuffed earth under the logs and the ragged margins of a stump.
     float wear=length(q)+.39*(grain.g-.5)+.21*(noise(plane*.27)-.5);
     vec3 bed=texture2D(earth,plane/39.).rgb*vec3(1.33,1.19,1.03);
     bed*=.82+.43*grain.b;
     gl_FragColor=vec4(exposed(bed,grain.r,.86),pigment.z*(1.-smoothstep(.27,.98,wear)));
     return;
   }
   if(material>10.5){
     float edge=1.-smoothstep(.46,1.,abs(q.x));
     float ray=edge*(1.-smoothstep(.19,1.,q.y));
     float mullion=.64+.36*smoothstep(.025,.17+q.y*.33,abs(q.x));
     float wet=storm.z*accumulation(stormAge(p));
     float pool=lamplight*ray*mullion*pigment.z;
     gl_FragColor=vec4(vec3(1.,.67,.29),pool*(.72+.29*grain.g+.12*wet));
     return;
   }
   if(material>6.5){
     float amount=accumulation(stormAge(p));
     float mud=amount*storm.z, snow=amount*storm.w;
     float side=abs(q.y);
     float stamp;
     if(material<7.5){
       // Broad steel shoes with a gap between plates and a central guide.
       float bar=abs(q.x-.18*q.y);
       stamp=(1.-smoothstep(.66,.96,bar))*(1.-smoothstep(.79,1.,side));
       stamp*=.57+.43*smoothstep(.06,.21,side);
     }else if(material<8.5){
       float chevron=abs(q.x+.54*side-.24);
       stamp=(1.-smoothstep(.72,1.,side))*(.55+.45*smoothstep(.06,.25,chevron));
     }else if(material<9.5){
       float r=length(q);
       stamp=(1.-smoothstep(.68,1.,r))*(.45+.55*smoothstep(.27,.51,r))*
         smoothstep(-.89,-.38,q.x+side*.56);
     }else{
       float toe=length((q-vec2(.34,-.07))*vec2(1.55,1.14));
       float heel=length((q+vec2(.59,.04))*vec2(2.68,1.5));
       stamp=1.-smoothstep(.66,1.,min(toe,heel));
     }
     // Streaks of flattened blades catch light along the edge of a rut.
     float blade=smoothstep(.59,.81,noise(vec2(q.x*2.+p.x*.13,q.y*12.+p.y*.16)));
     float grass=smoothstep(.005,.06,ground.g-ground.r)*(1.-mud)*(1.-snow);
     vec3 printColor=mix(vec3(.17,.12,.078),vec3(.07,.052,.037),mud);
     printColor=mix(printColor,vec3(.32,.37,.22),grass*blade);
     printColor=mix(printColor,vec3(.26,.33,.38)+.33*side,snow);
     gl_FragColor=vec4(printColor,stamp*pigment.z*(.29+.25*grain.g+.21*mud+.32*snow));
     return;
   }
   if(material>5.5){
     float d=length(q)+.22*(noise(plane*.34)-.5)+.13*(grain.g-.5);
     float rim=smoothstep(.4,.61,d)*(1.-smoothstep(.61,.83,d));
     float light=clamp(.55-.58*q.x-.68*q.y,0.,1.);
     vec3 dirt=texture2D(earth,plane/24.).rgb;
     vec3 bed=dirt*(.36+.46*d+.45*light*d)+rim*(.05+.21*light);
     gl_FragColor=vec4(bed,pigment.z*(1.-smoothstep(.65,.98,d)));
     return;
   }
   if(material>4.5){
     float grit=texture2D(pebbles,plane/34.).r;
     float edge=length(q)+.36*(noise(plane*.105)-.5)+.14*(grit-.5);
     float ash=clamp(.18*grain.r+.55*grit+.27*noise(plane*.21),0.,1.);
     vec3 charred=mix(vec3(.075,.056,.046),vec3(.42,.39,.34),ash);
     gl_FragColor=vec4(charred,pigment.z*.86*(1.-smoothstep(.36,.97,edge)));
     return;
   }
   // Path strips interpolate signed distance across the tread and fade at joins.
   if(material>2.5 && material<3.5){
     bool mainRoad=material>3.2;
     float fade=clamp((material-(mainRoad?3.25:3.))*8.,0.,1.);
     float era=floor(pigment.z+.5);
     float edge=abs(q.x);
     float d=abs(q.x+(grain.g-.5)*1.65)+1.45*(grain.b-.5);
     vec3 soilColor=texture2D(earth,plane.yx/56.).rgb;
     vec3 gravel=texture2D(pebbles,plane/29.).rgb;
     float wear=1.-smoothstep(2.,7.,d);
     if(era<3. && !mainRoad)wear*=1.-smoothstep(1.,4.7,d);
     // Foot traffic comes first. A cart leaves two compacted beds with
     // lighter exposed lips and tufts of grass on the crown.
     float track=abs(d-2.7);
     float rut=era<2.?0.:1.-smoothstep(.17,1.04,track);
     float lip=era<2.?0.:1.-smoothstep(.05,.46,abs(track-.94));
     vec3 lane=mix(soilColor*1.45,gravel,.36*smoothstep(.38,.74,grain.g));
     lane*=1.+.17*lip-.31*rut;
     if(era>=2. && era<4.){
       float crown=(1.-smoothstep(.3,1.85,d))*smoothstep(.35,.68,grain.r);
       lane=mix(lane,vec3(.35,.37,.18),crown*.57);
     }
     float gutter=0.;
     if(era>=4.){
       // Courses turn with each street. Large slabs give way to setts,
       // compacted aggregate and finally a sealed surface.
       vec2 local=vec2(q.x*(mainRoad?3.8:1.),q.y);
       vec2 block=local/(era==4.?vec2(5.8,3.9):era<8.?vec2(3.8,2.8):vec2(2.8,2.2));
       block.x+=.5*mod(floor(block.y),2.);
       vec2 seam=abs(fract(block+.065*grain.rb)-.5);
       float joint=smoothstep(.32,.5,max(seam.x,seam.y));
       float tone=hash(floor(block));
       vec3 paving=mix(gravel,vec3(.49,.454,.39),.37)*(.87+.35*tone-.36*joint);
       if(era==5.)paving=mix(paving,soilColor*1.33,.3);
       if(era==7.)paving*=vec3(1.13,.91,.78);
       if(era==9.)paving=mix(paving,gravel*.82,.67);
       float curb=smoothstep(4.15,4.4,edge)*(1.-smoothstep(4.86,5.1,edge));
       gutter=smoothstep(3.58,3.85,edge)*(1.-smoothstep(4.1,4.35,edge));
       if(era>=10.){
         float polish=1.-smoothstep(.18,1.15,abs(edge-2.45));
         paving=mix(vec3(.225,.236,.235)*(.78+.43*grain.r),gravel,.16)*(1.-.15*polish);
         if(era>=13.){
           vec2 panel=abs(fract(local/vec2(8.6,13.))-.5);
           float seam=smoothstep(.463,.5,max(panel.x,panel.y));
           paving=mix(paving,vec3(.38,.415,.41)*(.87+.26*grain.b),.64)*(1.-.32*seam);
         }
         if(mainRoad && era>=11.){
           float stripe=(1.-smoothstep(.06,.13,edge))*step(.44,fract(q.y/21.));
           paving=mix(paving,vec3(.84,.77,.55),stripe*smoothstep(.17,.53,grain.b));
         }
         if(era>=12.){
           float grate=step(.84,fract(q.y/38.))*step(.48,fract(q.y*.91));
           paving*=1.-.5*gutter*grate;
           if(mainRoad){
             float stud=step(.91,fract(q.y/16.))*(1.-smoothstep(.06,.13,abs(edge-3.44)));
             paving=mix(paving,vec3(.8,.83,.73),stud);
           }
         }
       }
       float gap=step(.91,fract(q.y/5.4));
       paving=mix(paving,gravel*(1.26-.31*gap),curb);
       paving*=1.-.27*gutter;
       lane=mix(lane,paving,1.-smoothstep(4.95,5.8,edge+.28*(grain.g-.5)));
       wear=max(wear,1.-smoothstep(4.9,6.2,edge));
       rut=gutter;
     }
     float loose=era<4.?1.:smoothstep(4.9,5.9,d);
     float rain=storm.z*accumulation(stormAge(p));
     float pool=rut*smoothstep(.31,.68,grain.r+.23*grain.g);
     lane=mix(lane,soilColor*vec3(.81,.65,.51),rain*loose*(.46+.48*rut));
     lane=exposed(lane,grain.r+.23*pool,.83-.53*rut);
     lane=mix(lane,skyWater.rgb*.56,pool*rain*.62);
     lane=mix(lane,vec3(.65,.7,.72),season.y*(1.-rut)*smoothstep(.32,.8,grain.g)*.54);
     float shoulder=smoothstep(era<4.?3.7:5.,6.7,edge);
     float patch=smoothstep(.32,.7,grain.g+.3*(grain.r-.5));
     vec3 verge=mix(gravel*.88,vec3(.34,.38,.19)*(.64+.83*grain.r),patch);
     verge=mix(verge,vec3(.5,.42,.25),season.x*.47);
     lane=mix(lane,exposed(verge,grain.r,.92),shoulder*.74);
     wear=max(wear,shoulder*patch*(1.-smoothstep(5.,8.8,edge))*.69);
     gl_FragColor=vec4(lane,.94*wear*fade);
     return;
   }
   float era=mod(floor(material*32.+.5),32.);
   vec2 edge=abs(q)-vec2(pigment.z,16.);
   float yard=length(max(edge,0.));
   float start=material>3.5?2.:22.;
   float path=length(vec2(q.x,.46*(q.y-clamp(q.y,start,22.))));
   float wear=min(yard+.8,path-3.)+6.*(grain.g-.5)+2.*(grain.b-.5);
   vec3 dirt=texture2D(earth,plane.yx/56.).rgb;
   vec3 stone=texture2D(pebbles,plane/37.).rgb;
   vec3 bed=mix(dirt*1.2,stone,.32*smoothstep(.42,.75,grain.r));
   bed*=.68+.38*smoothstep(0.,6.,yard);
   // Feet polish a narrow line through loose grit at the threshold.
   float tread=1.-smoothstep(1.1,5.6,path+1.7*(grain.b-.5));
   bed=mix(bed,dirt*vec3(1.47,1.38,1.24),tread*.81);
   // Roof runoff cuts an uneven drip line. Later paved courts have
   // a gravel channel and a raised stone edge, interrupted at the door.
   float built=step(4.,era);
   float lip=yard-3.6+(grain.b-.5)*mix(2.7,.42,built);
   float sides=smoothstep(5.,10.,path)*smoothstep(-.2,1.6,yard);
   float drain=(1.-smoothstep(.29,1.36,abs(lip)))*sides;
   float border=(1.-smoothstep(.24,.78,abs(lip-1.32)))*sides*built;
   float damp=storm.z*accumulation(stormAge(p));
   bed=mix(bed,mix(dirt*.74,stone*.67,built),drain*(.58+.39*grain.g));
   bed=mix(bed,stone*(.97+.4*grain.r),border*.84);
   // Offset flagstones bedded into the soil outside the door.
   vec2 course=q/vec2(5.7,3.4);
   course.x+=.5*mod(floor(course.y),2.);
   vec2 joint=abs(fract(course+.09*grain.rg)-.5);
   float slab=(1.-smoothstep(.38,.5,max(joint.x,joint.y)))*
     (1.-smoothstep(4.,10.,path+3.*grain.b));
   float paving=era<2.?0.:era<4.?.34:.87;
   bed=mix(bed,stone*(.65+.32*hash(floor(course))),slab*paving);
   // A shadow at the foot of the wall gives way to the sloped skirt.
   // Leave the entrance open and cut drainage joints across the edging.
   float skirt=(1.-smoothstep(.1,2.7,yard))*smoothstep(3.,8.,path);
   bed*=1.-.28*skirt;
   float courseGap=smoothstep(.41,.5,abs(fract((edge.x>edge.y?q.y:q.x)/5.)-.5));
   bed*=1.-.36*courseGap*border;
   if(era>=8.){
     float apron=smoothstep(14.,18.,q.y)*(1.-smoothstep(27.,36.,q.y))*
       (1.-smoothstep(5.,7.,abs(q.x)));
     vec3 threshold=mix(stone,vec3(.44,.43,.40),.56);
     float grooves=step(.84,fract(q.x*.63))*smoothstep(20.,22.,q.y)*(1.-smoothstep(23.,24.,q.y));
     threshold*=.94-.38*grooves-.12*step(.94,fract(q.y/6.));
     bed=mix(bed,threshold,apron*.88);
   }
   // Eaves keep a dry strip against walls. The central court stays open.
   float shelter=material>3.5?min(q.y+1.,9.5-abs(q.x)):yard;
   float openSky=smoothstep(1.,6.,max(yard,shelter)+1.6*(grain.b-.5));
   bed=mix(bed,exposed(bed,grain.g,.75),openSky);
   float pools=drain*damp*smoothstep(.32,.69,grain.g+.23*grain.r);
   bed=mix(bed,skyWater.rgb*.48,pools*.78);
   float fringe=smoothstep(4.,10.,yard)*(1.-tread);
   float moss=smoothstep(.39,.7,grain.g+.24*(grain.r-.5))*fringe;
   bed=mix(bed,exposed(vec3(.31,.35,.17)*(.67+.71*grain.r),grain.g,.9),moss*.8);
   float opacity=max(1.-smoothstep(0.,10.,wear),.86*max(drain,border));
   gl_FragColor=vec4(bed,.91*opacity);
   return;
 }
 // Compute derivatives outside material branches so neighboring fragments
 // belong to the same primitive even at a silhouette or a damaged roof.
 vec3 normal=vec3(0.,0.,1.);
 const vec3 eye=vec3(0.,.7867,.6173);
 #ifdef FACE_LIGHT
 if(pass==1.){
   vec3 point=worldPoint*vec3(1.,1./.62,1.);
   vec3 n=cross(dFdx(point),dFdy(point));
   normal=n*inversesqrt(max(dot(n,n),1.e-15));
   if(dot(normal,eye)<0.) normal=-normal;
 }
 #endif
 float alpha=1.;
 vec3 col=pigment;
 float grit=hash(floor(p*2.+worldPoint.z));
 if(pass==0.){
  if(groundCache.x>0.){
    vec2 sampleUV=gl_FragCoord.xy*groundCache.xy+groundCache.zw;
    // Never stretch a clamped edge across newly exposed ground.
    vec2 inset=min(sampleUV,1.-sampleUV);
    if(all(greaterThanEqual(inset,.49*groundCache.xy))){
      vec4 baked=texture2D(workwear,sampleUV);
      if(baked.a>.999){gl_FragColor=baked;return;}
    }
  }
  vec2 plane=p*vec2(1.,1.61);
  // Warp the repeating meadow with a larger field at a different angle.
  vec3 climate=texture2D(variation,mat2(.8,.6,-.6,.8)*plane/1387.).rgb;
  vec3 patches=texture2D(variation,plane/483.+.57*(climate.gb-.5)).rgb;
  vec3 local=texture2D(variation,plane.yx/137.).rgb;
  vec2 drift=(patches.gb-.5)*10.+(local.gb-.5)*3.;
  vec2 uv=(p-bounds.xy)/bounds.zw;
  vec3 mask=texture2D(cover,uv).rgb;
  vec3 tex=texture2D(soil,uv+(local.gb-.5)*3./bounds.zw).rgb;
  float light=.48+.53*pigment.r;
  bool water=tex.b>tex.r*1.07 && tex.b>tex.g*.81;
  if(water){
    if(groundCache.x<0.) alpha=0.;
    col=waterSurface(p,tex,mask,drift,local);
  }else{
    float moisture=patches.r*.51+local.r*.23+patches.g*.10+climate.r*.16;
    vec4 turf=texture2D(meadow,(plane+.32*drift)/164.);
    vec3 leaves=turf.rgb;
    vec3 sward=texture2D(variation,(plane+drift*1.5)/54.).rgb;
    vec3 soilColor=texture2D(earth,(plane.yx+drift)/83.).rgb;
    vec3 stones=texture2D(pebbles,(plane+drift)/66.).rgb;
    float fleck=dot(leaves,vec3(.34,.55,.11))-.43;
    float broken=local.g-.48+.44*(patches.b-.5)-fleck;
    float wear=smoothstep(.32,.95,mask.r+broken*min(1.,mask.r*5.));
    float dry=smoothstep(.99,1.22,tex.r/(.001+tex.g));
    // Open ground carries pale seed heads. Sheltered roots stay olive.
    float lush=smoothstep(.06,.9,moisture);
    vec3 grass=mix(vec3(.655,.622,.407),vec3(.345,.446,.268),lush);
    grass+=vec3(.04,.032,.006)*(local.b-.5);
    float thatch=swatch((plane+drift)/161.,vec2(0.)).g;
    float blades=turf.a-.502;
    float clusters=smoothstep(.31,.68,sward.g+.18*(patches.b-.5));
    grass*=.99+fleck*1.27+.82*(leaves.g-leaves.r+.065)+.57*(thatch-.42);
    grass=mix(grass,tex*.83,.14);
    grass+=vec3(.46,.47,.36)*blades*(.57+clusters);
    // Keep clumps out of the strong domain warp used by the soil. Otherwise
    // a steep change in the moisture field stretches stems into furrows.
    float tussock=texture2D(variation,(plane+9.*climate.gb)/373.).a-.502;
    tussock*=smoothstep(.27,.57,patches.g+.24*(local.b-.5));
    grass+=vec3(.44,.53,.40)*tussock;
    grass-=vec3(.18,.093,.08)*abs(tussock);
    grass*=1.+.21*(sward.r-.5);
    // Erosion follows drier ground. Fine grass and grit break its perimeter.
    float bare=.45*patches.b+.33*local.g+.22*sward.b-.24*(moisture-.5);
    float scar=smoothstep(.603,.72,bare-.26*fleck-.063*blades+.042*(grit-.5));
    float litter=1.-smoothstep(.28,.46,tex.g+.04*(sward.g-.5));
    vec3 dirt=soilColor*vec3(1.16,1.18,1.22);
    float sand=dry*smoothstep(.61,.85,tex.r)*(1.-mask.r);
    float scuff=max(wear,dry*.52);
    dirt*=1.1+.14*local.b;
    vec3 loam=mix(dirt*1.23,vec3(.76,.68,.52)*(.85+.3*stones.r),.6);
    loam*=.95+.25*(stones.g-.45);
    grass=mix(grass,loam,scar*.95);
    grass=mix(grass,dirt*.71,litter*.83);
    col=mix(grass,mix(dirt,tex*.87,.37),scuff);
    // The blue vertex channel fades from scree through meadow to leaf litter.
    float fringe=pigment.b+.26*(sward.g-.5)+.21*(local.b-.5)+.2*blades;
    float stony=smoothstep(.10,.78,fringe);
    float duff=1.-smoothstep(-.87,-.13,fringe);
    float margin=(1.-wear)*(1.-sand);
    vec3 shale=mix(loam*.92,stones*vec3(1.02,.96,.84),smoothstep(.2,.63,fringe+.24*fleck));
    col=mix(col,shale,stony*margin*.86);
    vec3 humus=mix(grass*vec3(.63,.74,.71),dirt*.79,smoothstep(.3,.82,local.g+duff*.25));
    col=mix(col,humus,duff*margin*.86);
    float dune=sin(plane.y*.86+plane.x*.17+patches.g*42.+local.r*16.);
    col=mix(col,tex*vec3(.88,.89,.88)*(.82+.29*moisture+.39*fleck+.055*dune*local.g),sand);
    float shore=mask.g*(.8+.5*local.r);
    // Re-shade gravel and tracks under reeds and grass. A resolved ground sample
    // loses the subpixel coverage needed where thin blades cross stones.
    if(groundCache.x<0. && (mask.g>.01 || mask.r>.01)) alpha=0.;
    float sedge=smoothstep(.012,.19,shore)*(1.-smoothstep(.19,.55,shore));
    col=mix(col,grass*vec3(.63,.81,.78),sedge*(1.-wear)*.85);
    col=mix(col,stones*vec3(.86,.87,.84),smoothstep(.11,1.1,shore+.12*(sward.g-.5)));
    float wet=smoothstep(.43,.94,shore+.18*(local.b-.5));
    if(skyWater.w>0. && abs(p.y)<32.){
      float beach=abs(p.y-beachLine(p.x));
      wet=max(wet,1.-smoothstep(3.,19.,beach+6.*(local.g-.5)));
    }
    col*=1.-.33*wet;
    col+=vec3(.13,.17,.18)*wet*smoothstep(.57,.83,local.g+.18*grit);
    float zone=smoothstep(.04,.96,pigment.g+(patches.g-.5)*.42);
    vec3 deposit=tex*(.56+.62*stones+.28*local.r+.22*fleck);
    col=mix(col,deposit,zone*(1.-wear)*.83);
    col*=light*(.93+.14*grit);
  }
 }else if(material>39.5){
   // Exposed copper retains brown patches below the green patina.
   vec2 seam=vec2(p.x+.42*p.y,worldPoint.z);
   float streak=noise(seam*vec2(.73,.13));
   float oxide=smoothstep(.24,.64,.52*noise(p*.22)+.32*streak+.16*grit);
   vec3 bronze=vec3(.46,.26,.15)*(.6+.4*normal.z);
   col=mix(bronze,col*(.76+.3*streak+.19*grit),oxide);
   float gleam=max(0.,dot(normal,normalize(eye+keyLight.xyz)));
   col+=vec3(.33,.25,.16)*pow(min(1.,gleam),18.)*(1.-oxide)*keyLight.w;
   col=exposed(col,streak,.62);
 }else if(material>38.5){
   // Grain runs along each board, across the direction of travel.
   float knots=noise(p*.13);
   float grain=noise(vec2(p.x*1.52+knots,p.y*.16));
   col*=.64+.44*grain+.15*grit;
   col=mix(col,vec3(.31,.31,.27),.19+.28*knots);
   col=exposed(col,grain,.64);
 }else if(material>37.5){
   // Dark rafts of crust drift across the hot surface inside the rim.
   vec2 bed=p*vec2(.21,.34);
   float cracks=abs(noise(bed+vec2(.08,-.06)*clock)+.22*noise(3.*bed)-.62);
   float heat=(1.-smoothstep(.025,.15,cracks))*(.89+.11*sin(clock*1.7+p.x));
   col=mix(vec3(.19,.095,.068)*(.76+.56*grit),vec3(1.,.23+.41*heat,.048),heat);
 }else if(material>36.5){
   float furrow=noise(p*.36);
   col*=.71+.44*furrow;
   vec2 plane=p*vec2(1.,1.61);
   float drift=.56*texture2D(variation,plane.yx/413.).g+.44*texture2D(variation,plane/92.).r;
   col=mix(col,vec3(.75,.81,.85),season.y*smoothstep(.39,.73,drift+.1*(furrow-.5))*.67);
   col=exposed(col,furrow,.9);
 }else if(material>35.5){
   col*=mix(vec3(1.),vec3(1.38,.91,.71),season.x);
   col=mix(col,vec3(.72,.77,.79),season.y*.71);
   col=exposed(col,grit,.88);
 }else if(material>34.5){
   float tip=clamp((material-35.)*2.7,0.,1.);
   // The taller tips dry first. Broad patches ripen together across furrows.
   float patchNoise=texture2D(variation,p/83.).g-.5;
   float dry=smoothstep(.04,1.,season.w+.24*patchNoise+.16*(tip-.5));
   vec3 green=col*vec3(.56,1.15,.88);
   vec3 ripe=col*vec3(1.29,1.12,.86);
   col=mix(green,ripe,dry)*(.64+.4*tip);
   col+=vec3(.14,.12,.065)*season.w*smoothstep(.85,1.,tip);
   col=mix(col,vec3(.68,.64,.51),season.y*(.38+.41*tip));
   col=exposed(col,.27+.57*tip,.92);
 }else if(material>31.5){
   bool glass=material>32.5;
   vec3 reflection=reflect(-eye,normal);
   float sky=smoothstep(-.38,.42,reflection.z);
   float grazing=pow(1.-clamp(dot(normal,eye),0.,1.),4.);
   float grain=noise(vec2(p.x+.63*p.y,worldPoint.z)*vec2(.32,2.4));
   float rough=glass?.19:.38+.18*grain;
   float exposure=accumulation(stormAge(p));
   rough*=1.-.26*storm.z*exposure;
   float facing=max(dot(normal,keyLight.xyz),0.);
   float lobe=max(0.,dot(normal,normalize(eye+keyLight.xyz)));
   float spec=pow(min(1.,lobe),2./(rough*rough))*keyLight.w;
   vec3 environment=mix(vec3(.20,.18,.13),skyWater.rgb,sky);
   vec3 sheen=mix(vec3(.89,.93,1.),vec3(1.,.67,.35),season.z);
   if(glass){
     // A glazed face reflects the sky above the horizon and darker land below.
     col=mix(col,environment,.19+.31*sky+.29*grazing);
     col+=sheen*spec*.48;
   }else{
     col*=.63+.29*sky+.39*facing*keyLight.w+.08*(grain-.5);
     col+=environment*(.09+.22*grazing)+sheen*spec*(1.-rough)*.54;
   }
 }else if(material>15.5){
   vec3 leaf=texture2D(surfaces,garment).rgb;
   if(leaf.r<.41) discard;
   vec2 detail=leaf.gb/leaf.r;
   col=mix(col,vec3(.28,.20,.13),detail.y)*(.25+1.18*detail.x+.23*grit);
   float sun=smoothstep(4.,65.,worldPoint.z)*detail.x;
   col*=mix(vec3(.91,.97,1.12),vec3(1.18,1.08,.92),sun);
   col+=vec3(.018,.024,.035)*(1.-sun);
   // Broadleaf sprays occupy the lower left quadrant of the leaf atlas.
   if(garment.y>.25 && garment.x<.75){
     float patch=noise(p*.017);
     float amber=smoothstep(.06,.93,season.x*(.66+.64*patch))*(.42+.56*detail.x)*(1.-detail.y);
     vec3 copper=mix(vec3(2.34,.66,.36),vec3(1.94,1.36,.43),smoothstep(.27,.68,patch));
     col=mix(col,col*copper+vec3(.09,.015,.0),amber);
     col=mix(col,vec3(.24,.21,.17),season.y*.38*(1.-detail.y));
   }
   col=mix(col,vec3(.74,.8,.85),season.y*smoothstep(.48,.95,detail.x+.13*grit)*.61);
   if(storm.z+storm.w>.5) col=exposed(col,detail.x*.54+.19*grit,.81*(1.-detail.y));
 }else if(material<-.5){
   vec3 threads=texture2D(workwear,garment).rgb;
   float fiber=material> -1.5?threads.r:material> -2.5?threads.g:threads.b;
   col*=.65+.7*fiber;
 }else{
   float stone=noise((worldPoint.xy+worldPoint.z)*.33);
   col*=.9+.13*stone+.085*grit;
   float z=worldPoint.z;
   if(material>.1 && material<.5){
     float glow=smoothstep(.08,.43,material)*lamplight;
     col+=vec3(1.31,.78,.29)*glow*(.79+.22*stone+.1*grit);
   }
   if(material>.5){
     vec2 face=vec2(p.x+p.y*1.5,-z);
     if(material>14.5 || (material>5.5 && material<6.5) || (material>2.05 && material<2.45)){
       // Hip slopes use the perpendicular eave at the same building angle.
       vec2 axis=material>14.5?vec2(.505533,.862807):vec2(.862807,-.505533);
       float along=dot(vec2(p.x,p.y/.62),axis);
       vec3 tiles=swatch(vec2(along*.036,-z*.054),vec2(1.,1.));
       col*=clamp(.28+dot(tiles,vec3(.54,.99,.27)),.45,1.42);
       float damp=noise(vec2(along*.34,z*.14));
       col*=.82+.24*damp+.09*noise(vec2(along*1.2,z*.6));
       float moss=.42*damp+.38*noise(vec2(along,z)*.94)+.2*grit;
       col*=mix(vec3(1.),vec3(.91,.97,.76),smoothstep(.56,.82,moss));
       // Round before extracting the variant. Interpolation can turn 6
       // into 5.999999, which otherwise decodes as a turf roof.
       float finishType=mod(floor(material*8.+.5),8.);
       if(finishType<.5 && modelScale>1.45){
         // Irregular split slates. A pale leading edge sits over the dark
         // seam of the course below. Fade the joints before they alias.
         float row=z*.47+.034*(damp-.5);
         float unit=along*.243+.5*mod(floor(row),2.);
         vec2 tile=floor(vec2(unit,row));
         float q=hash(tile);
         float lip=fract(row+.021*(q-.5));
         float gap=1.-smoothstep(.012,.073,abs(fract(unit+.5)-.5));
         float edge=smoothstep(.76,.94,lip)*(1.-smoothstep(.94,1.,lip));
         float joint=1.-smoothstep(.0,.16,lip);
         float relief=.89+.19*q+.24*edge-.27*joint-.23*gap;
         col*=mix(1.,relief,smoothstep(1.45,4.,modelScale));
       }else if(finishType>2.5){
         // Matted grass, interrupted by irregular darker joints between sods.
         vec2 sod=vec2(along/6.,z/3.)+.42*vec2(damp,moss);
         float seam=smoothstep(.38,.5,max(abs(fract(sod.x)-.5),abs(fract(sod.y)-.5)));
         col=mix(col,vec3(.32,.34,.17)*(.68+.62*damp+.28*grit),.91)*(1.-.13*seam);
       }else if(finishType>.5){
         bool clay=finishType>1.5;
         vec2 course=vec2(along/(clay?2.2:4.2),z/(clay?1.85:2.4));
         course.x+=.5*mod(floor(course.y),2.);
         vec2 seam=abs(fract(course)-.5);
         float joint=smoothstep(.39,.5,max(seam.x,seam.y));
         float piece=hash(floor(course));
         col*=.86+.28*piece-.26*joint;
         if(clay) col*=vec3(.98,1.03,.95)*(1.08-.32*seam.x);
         else col=mix(col,vec3(dot(col,vec3(.3,.55,.15))),.67);
       }
       col=exposed(col,moss,1.);
     }else if(material>13.5){
       // Dressed steps and chimney caps have uninterrupted horizontal faces.
       col*=.68+.21*noise(p*.68)+.22*grit;
     }else if(material>10.5){
       float height=garment.y;
       vec2 wall=vec2(dot(vec2(p.x,p.y/.62),vec2(.862807,-.505533))+
                      dot(vec2(p.x,p.y/.62),vec2(.505533,.862807)),-height);
       float stain=noise(wall*vec2(.43,.13));
       if(material<11.5){
         float plaster=noise(wall*1.7);
         float lime=noise(wall*.21+.21*stain);
         col*=.67+.18*plaster+.17*grit+.24*lime;
         col=mix(col,col*vec3(.77,.71,.61),smoothstep(.59,.83,lime)*(.42+.48*stain));
         col*=.69+.31*smoothstep(3.,9.,height+3.*stain);
         col*=1.-.44*smoothstep(13.,20.,height+stain);
       }else{
         bool brick=material>12.5;
         vec2 course=wall/(brick?vec2(3.4,1.5):vec2(5.2,2.1));
         course.x+=.5*mod(floor(course.y),2.);
         course+=.085*(stain-.5);
         vec2 joint=abs(fract(course)-.5);
         float mortar=smoothstep(.38,.49,max(joint.x,joint.y));
         col*=.72+.36*hash(floor(course))+.2*grit;
         col=mix(col,vec3(.245,.214,.173),mortar*.67);
         col*=brick?1.-.42*smoothstep(36.,42.,height+stain):.53+.47*smoothstep(-1.,4.,height+stain);
       }
       // Damp mortar at the footing and narrow rain tracks beneath the eaves.
       float run=noise(wall*vec2(.94,.056));
       float foot=1.-smoothstep(.4,5.8,height+2.*stain);
       col*=mix(vec3(1.),vec3(.68,.72,.64),foot);
       col=mix(col,exposed(col,.38*run+.19*grit,0.),.22+.5*run+.28*foot);
     }else if(material>9.5){
       vec2 q=vec2(p.x+.62*p.y,p.y*.48-z);
       float fault=noise(q*.052);
       float strata=abs(fract(q.y*.13+.032*q.x+fault*1.82+.18*stone)-.5);
       col*=.67+.36*fault+.19*stone+.26*(grit-.5);
       col*=.73+.27*smoothstep(0.,.09,strata);
       float frost=smoothstep(65.,105.,z+27.*(fault-.5)+stone*9.);
       col=mix(col,col*vec3(1.56,1.61,1.73),frost);
       col=mix(col,vec3(.66,.73,.78),.14*smoothstep(26.,102.,z));
       col*=mix(vec3(.67,.71,.48),vec3(1.),smoothstep(0.,26.,z+fault*15.));
     }else if(material>6.5){
       // Bedding planes cross the chipped faces and break along mineral seams.
       vec2 q=vec2(p.x+.54*p.y,p.y*.42-z);
       float fault=noise(q*.21)+.27*noise(q*.86);
       float seam=abs(fract(q.y*.106+q.x*.036+fault*.47+noise(q*.054)*1.6)-.5);
       float fleck=noise(q*1.33);
       col*=.66+.44*fault+.19*fleck+.22*(grit-.5);
       col*=.76+.24*smoothstep(.005,.04,seam);
       if(material<7.5){
         float moss=smoothstep(.48,.81,noise(q*.13)+.24*fleck-.12);
         col=mix(col,col*vec3(.57,.76,.38),moss*.74);
       }else{
         float vein=(1.-smoothstep(.01,.14,seam))*smoothstep(.28,.67,fleck+.23*grit);
         vec3 ore=material>8.5?vec3(1.,.64,.11):vec3(.65,.29,.1);
         col+=ore*(.44*vein+.35*smoothstep(.68,.94,fleck)*fault);
       }
       col+=vec3(.12,.11,.085)*smoothstep(.73,.94,fleck+seam*.24);
       col*=.54+.46*smoothstep(-.4,5.,z);
     }else if(material<2.5){
       bool roof=material>1.5;
       vec2 uv=roof?vec2(p.x*.029,(p.y-z)*.027):face*vec2(.022,.034);
       vec3 sampleColor=swatch(uv,vec2(roof?1.:0.,1.));
       float value=dot(sampleColor,vec3(.3,.55,.15));
       col*=clamp(.18+value*(roof?2.12:1.48),.38,1.52);
       col*=.68+.32*smoothstep(-2.,9.,z);
       if(roof) col=exposed(col,.26+.63*value+.12*grit,.91);
     }else if(material>4.005 && material<4.5){
       float across=garment.x*112.;
       float reed=noise(vec2(across*1.5,z*.16));
       float straw=noise(vec2(across*.25,z*.08));
       col*=.56+.49*reed+.27*straw+.16*grit;
       col=exposed(col,.42*reed+.38*straw,.84);
     }else if(material<4.5){
       float grain=noise(vec2(face.x*1.74,z*.11));
       col*=.68+grain*.59+.1*grit;
     }else{
       col*=.37+1.12*noise(face*.74)+.21*grit;
     }
   }
 }
 if(pass==1.){
   // Keep the existing diffuse detail on rough surfaces. Shift the key
   // relative to the baked midday light, leaving windows and foliage alone.
   if(material<15.5 && (material<.1 || material>.5)){
     float noon=max(0.,dot(normal,vec3(-.55,-.32,.77)));
     float direct=max(0.,dot(normal,keyLight.xyz));
     float clouds=accumulation(stormAge(p));
     float strength=keyLight.w*(1.-.62*clouds);
     float fill=clamp(.5+.5*normal.z,0.,1.);
     col*=mix(vec3(.88,.89,.92),vec3(1.03,1.04,1.06),fill);
     col*=1.+.34*strength*(direct-noon);
     vec3 horizon=keyLight.x>0.?vec3(1.35,1.02,.72):vec3(1.19,1.07,.94);
     col*=mix(vec3(1.),horizon,season.z*direct*strength);
     col+=vec3(.014,.019,.026)*(1.-direct)*fill;
     // Break up wet reflections along the surface. Porous finishes retain
     // a darker edge while slate picks up the sky at grazing angles.
     if(material>.9 && material<6.5 && abs(material-5.)>.5){
       float rain=storm.z*clouds;
       float sky=clamp(normal.z*.78+.22,0.,1.);
       float film=rain*sky*smoothstep(.23,.78,grit+.19*direct);
       float slate=step(1.5,material)*step(material,2.5);
       col*=1.-rain*(.065+.075*(1.-sky));
       col+=vec3(.085,.116,.145)*film*(.35+.65*slate);
     }
     // Roll off bright surfaces without clipping the individual channels.
     float peak=max(col.r,max(col.g,col.b));
     float over=max(0.,peak-.74);
     col*=(peak-over+over/(1.+over*3.6))/max(peak,.0001);
   }
   // Tangent-space normals and roughness for stone, lime and split slate.
   // Orthographic eye and sun vectors use the same axes as the surface.
   if(modelScale>1.4 && ((material>10.5 && material<15.5) || abs(material-6.)<.5)){
     vec3 axis=material>14.5?vec3(.505533,.862807,0.):vec3(.862807,-.505533,0.);
     if(abs(dot(normal,axis))>.78) axis=vec3(-axis.y,axis.x,0.);
     vec3 tangent=normalize(axis-normal*dot(axis,normal));
     vec3 across=cross(normal,tangent);
     vec3 pos=vec3(p.x,p.y/.62,worldPoint.z);
     vec3 detailMap=texture2D(soil,vec2(dot(pos,tangent),dot(pos,across))/62.).rgb;
     float reliefWeight=smoothstep(1.4,4.,modelScale);
     vec2 slope=(detailMap.rg-.5)*reliefWeight;
     vec3 n=normalize(normal+.85*(tangent*slope.x+across*slope.y));
     float rain=storm.z*accumulation(stormAge(p));
     float rough=clamp(detailMap.b-.24*rain,.32,.95);
     vec3 sun=keyLight.xyz;
     float nl=max(0.,dot(n,sun)), nv=max(.05,dot(n,eye));
     vec3 halfDir=normalize(eye+sun);
     float nh=clamp(dot(n,halfDir),0.,1.);
     float a2=rough*rough*rough*rough;
     float den=1.+(a2-1.)*nh*nh;
     float distribution=a2/(3.14159*den*den);
     float k=(rough+1.)*(rough+1.)*.125;
     float visibility=.25/(mix(nl,1.,k)*mix(nv,1.,k));
     float fresnel=.04+.96*pow(1.-clamp(dot(eye,halfDir),0.,1.),5.);
     float light=keyLight.w*(1.-.65*rain);
     col*=1.+.63*light*(nl-max(0.,dot(normal,sun)));
     col+=vec3(.91,.96,1.)*min(.24,distribution*visibility*fresnel*nl)*light*reliefWeight;
   }
   // Warm grazing light on the sunward edge, cool reflected sky in
   // shadow. Exclude lamps, foliage, cloth and metallic highlights.
   if(material>.5 && material<15.5 && abs(material-5.)>.5){
     float rim=max(0.,dot(normal,keyLight.xyz));
     float evening=season.z*(1.-.76*accumulation(stormAge(p)));
     col*=mix(vec3(1.),mix(vec3(.81,.89,1.03),vec3(1.17,1.055,.88),rim),evening);
   }
   float haze=season.z*smoothstep(12.,95.,worldPoint.z);
   col=mix(col,vec3(.87,.74,.59),haze*.09);
   col+=vec3(.09,.052,.016)*haze*smoothstep(.2,.64,col.r);
 }
 if(damage>0.){
   vec2 q=vec2(p.x+.63*p.y,p.y*.52-worldPoint.z);
   float vein=noise(q*.073)+.13*noise(q*.33)+.045*grit;
   bool roof=abs(material-2.)<.5 || abs(material-4.)<.5 ||
       abs(material-6.)<.5 || abs(material-15.)<.5;
   if(roof && damage>=2.){
     float hole=breach+.43*vein+.08*grit+.09*damage;
     if(hole>1.34) discard;
     col*=1.-.63*smoothstep(1.09,1.34,hole);
   }
   float split=abs(vein-.57);
   float gap=.006*damage;
   col*=.29+.71*smoothstep(gap,gap+.009,split);
   col+=vec3(.11,.085,.06)*(1.-smoothstep(.0,.012,abs(split-gap-.01)));
   col*=.54+.46*smoothstep(.16,.35,vein);
 }
 gl_FragColor=vec4(col,alpha);
}`;
// The food year is independent of the 108-second weather forecast.
// Remember only stands observed beside a working cutter on the last tick.
// A fog reveal, replay seek or freshly loaded map must not invent a fall.
function updateFelling(falls,prior,next,visible,enabled){
  const tick=next.time*10+next.phase;
  const delta=prior?tick-prior.time*10-prior.phase:Infinity;
  if(!enabled || prior?.mapSeed!==next.mapSeed || delta<0 || delta>2){
    falls.clear();
    return;
  }
  if(!delta)return;
  const cutters=prior.workers.filter(w=>w.job==="Cutting timber" && !w.load && !w.route?.length && visible(w));
  if(!cutters.length)return;
  for(const old of prior.resources){
    if(!old.wood || !visible(old) || !cutters.some(w=>Math.hypot(w.x-old.x,w.y-old.y)<=40))continue;
    const current=next.resources.find(n=>n.id===old.id);
    if(current && (!current.wood || current.x!==old.x || current.y!==old.y))continue;
    const left=current?timberCrowns(current):0;
    for(let i=left;i<timberCrowns(old);i++)
      falls.set(old.id+"/"+i,{node:old,index:i,start:tick/10+.09*(i-left)});
  }
}

function fallingTimber(mesh,falls,seconds,visible,distant){
  for(const [key,{node,index,start}] of falls){
    const age=seconds-start;
    if(age>1.55 || age<-.25 || !visible(node)){
      falls.delete(key);
      continue;
    }
    const first=mesh.vertices.length;
    const height=timberStem(mesh,node,index,distant);
    // Pivot the complete tree about the cut. Keep the trunk rigid through
    // impact and lower the fallen crown into the litter after the bounce.
    const u=clamp(age/1.12,0,1), contact=Math.max(0,age-1.12);
    const angle=1.43*u*u-.085*Math.sin(Math.min(Math.PI,contact*17));
    const sin=Math.sin(angle),cos=Math.cos(angle);
    const v=mesh.vertices, side=mesh.x<node.x?-1:1, z=mesh.z+3.6;
    const settle=height*.62*clamp((age-1.31)/.24,0,1)**2;
    for(let i=first;i<v.length;i+=stride){
      const dx=v[i]-mesh.x, dz=v[i+2]-z;
      v[i]=mesh.x+dx*cos+side*dz*sin;
      v[i+2]=z+dz*cos-side*dx*sin-settle;
    }
    if(contact>0 && !distant){
      for(let j=0;j<9;j++){
        const x=side*(height*.68+j*1.2), y=(j-4)*contact*7;
        const h=contact*(24+j-78*contact);
        if(h>0)mesh.tri([x,y,h],[x+1,y+.6,h+.3],[x-.4,y+1.5,h],0x9d8858);
      }
    }
  }
}

function fieldSeason(seconds) {
  const day=seconds%120;
  const ramp=(start,end)=>{
    const t=clamp((day-start)/(end-start),0,1);
    return t*t*(3-2*t);
  };
  const fall=ramp(56,71)*(1-ramp(83,98));
  const frost=ramp(87,102)*(1-ramp(110,120));
  const ripe=ramp(33,61)*(1-ramp(108,120));
  const height=.28+.72*ramp(0,36)*(1-ramp(81,102));
  return {fall,frost,ripe,height};
}

// Store short grass and scattered tufts in spare texture alpha channels. Each repeats
// in world space and its mip levels average the fine strokes at a distance.
function meadowRelief(tile, clumps) {
  const size = tile.width, random = siteRandom(clumps ? 89 : 43, 71);
  const surface = document.createElement("canvas");
  surface.width = surface.height = size;
  const brush = surface.getContext("2d");
  brush.fillStyle = "#808080";
  brush.fillRect(0, 0, size, size);
  // Larger clumps leave stretches of uninterrupted short grass between them.
  for (let i = 0; i < (clumps ? 42 : 4400); i++) {
    const x = random() * size, y = random() * size;
    const lean = Math.sin(x * 6 * Math.PI / size) + random() - .5;
    const height = clumps ? 6 + random() * 7 : 2 + 6 * random() ** 3;
    const blades = clumps ? 21 + Math.floor(random() * 19) : 2 + Math.floor(random() * 5);
    const spread = clumps ? 8 + random() * 11 : 5;
    for (let j = 0; j < blades; j++) {
      const u = (size + x + spread * (random() - .5)) % size;
      const v = (y + spread * .6 * random()) % size;
      const h = height * (.4 + .6 * random());
      const dx = (lean * .3 + random() * 1.6 - .8) * h;
      const edge = 18;
      // Each stroke casts a short shadow to the right of the root.
      // Wrap the entire blade when its tip can cross an edge of the tile.
      for (let a = u > size-edge ? u-size : u; a < size+edge; a += size) {
        for (let b = v > size-edge ? v-size : v; b < size+edge; b += size) {
          brush.fillStyle = "#161616a6";
          brush.beginPath();
          brush.moveTo(a-1,b);
          brush.lineTo(a+2,b+.8);
          brush.lineTo(a+dx+1,b-h*.7);
          brush.fill();
          brush.fillStyle = "#fffefeee";
          brush.beginPath();
          brush.moveTo(a-.9,b-.4);
          brush.lineTo(a+.55,b-.6);
          brush.lineTo(a+dx,b-h);
          brush.fill();
        }
      }
    }
  }
  const detail = brush.getImageData(0, 0, size, size).data;
  const pixels = tile.getContext("2d").getImageData(0, 0, size, size);
  for (let i = 0; i < detail.length; i += 4) pixels.data[i+3] = detail[i];
  return pixels;
}

// Paint each habitat into the shared grid once. Only visit cells reached by
// its apron so the cost stays local even on maps with many groves.
function groundMargins(map, cols, rows) {
  const weights = new Float32Array((cols+1)*(rows+1));
  const dx = W/cols, dy = H/rows;
  function spread([x,y], radius, sign) {
    const u = (x-leftEdge)/dx, v = (y-topEdge)/dy;
    const phase = siteRandom(x,y)()*Math.PI*2;
    for (let j=Math.max(0,Math.floor(v-radius/dy)); j<=Math.min(rows,v+radius/dy); j++) {
      for (let i=Math.max(0,Math.floor(u-radius/dx)); i<=Math.min(cols,u+radius/dx); i++) {
        const a=(i-u)*dx, b=(j-v)*dy/.68;
        const angle=Math.atan2(b,a);
        const edge=.88+.12*Math.sin(angle*3+phase)+.09*Math.cos(angle*7-phase);
        const value=clamp((edge-Math.hypot(a,b)/radius)*2.25,0,1);
        const key=j*(cols+1)+i;
        if (value>Math.abs(weights[key])) weights[key]=sign*value;
      }
    }
  }
  for (const p of map.groves) spread(p,108,-1);
  for (const p of map.mountains) spread(p,172,1);
  return weights;
}

function groundMesh(map) {
  const grid=new Mesh(), {cols,rows}=groundGrid();
  const rows3d = Array.from({ length: rows + 1 }, (_, j) =>
    Array.from({ length: cols + 1 }, (_, i) => {
      const x = leftEdge + (W * i) / cols,
        y = topEdge + (H * j) / rows;
      return [x, y, relief(x, y)];
    }),
  );
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = rows3d[j],
        b = rows3d[j + 1];
      grid.face(a[i], a[i + 1], b[i], 0xf3f3f3);
      grid.face(a[i + 1], b[i + 1], b[i], 0xf3f3f3);
    }
  // Ground lighting uses red only. Interpolate the regional surface weight
  // across the same relief triangles, independent of the terrain cache.
  const v=grid.vertices, margins=groundMargins(map,cols,rows);
  for(let i=0;i<v.length;i+=stride){
    let weight=0;
    for(const r of map.info.regions || [])
      weight=Math.max(weight,clamp((1.1-regionDistance(r,v[i],v[i+1]))*2.8,0,1));
    v[i+4]=weight;
    const col=Math.round((v[i]-leftEdge)*cols/W), row=Math.round((v[i+1]-topEdge)*rows/H);
    v[i+5]=margins[row*(cols+1)+col];
  }
  return grid;
}
// Broken ridges on a shared grid. Sink the skirt below the ground so the
// relief mesh clips the foothills instead of exposing square tile borders.
function ridge(model, x, y, distant) {
  const random = siteRandom(x, y);
  const turn = random() * Math.PI, phase = random() * 6.28;
  const crests = [[-23, -9, 121, 1.42], [34, 4, 93, 1.51], [3, 38, 63, 1.24]];
  const summit = (a, b) => {
    const u = a * Math.cos(turn) + b * Math.sin(turn);
    const v = b * Math.cos(turn) - a * Math.sin(turn);
    const ledge = Math.sin(.081 * u + .045 * v + phase) * 8 + Math.cos(.18 * v - .04 * u) * 5;
    let height = -10;
    for (const [cx, cy, top, grade] of crests) {
      const dx = u - cx, dy = v - cy;
      const r = Math.hypot(dx * .92, dy * 1.14);
      const ribs = Math.sin(5 * Math.atan2(dy, dx) + r * .027 + phase);
      height = Math.max(height, top - r * (grade + .19 * ribs));
    }
    return Math.max(-9, Math.min(height + ledge + 12 * (random() - .5),
      (1 - Math.hypot(a / 109, b / 105)) * 260 - 8));
  };
  model.place(x, y, 0, 1, relief(x, y));
  const rows = Array.from({ length: 25 }, (_, j) =>
    Array.from({ length: 25 }, (_, i) => {
      const a = (i - 12) * 9 + random() * 5 - 2.5;
      const b = (j - 12) * 9 + random() * 5 - 2.5;
      return [a, b, summit(a, b)];
    }),
  );
  for (let j = 0; j < 24; j++)
    for (let i = 0; i < 24; i++) {
      const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i + 1], d = rows[j + 1][i];
      if (Math.max(a[2], b[2], c[2], d[2]) < -5) continue;
      const tint = finish.cliff + (random() < .66 ? 0x847f74 : 0x8e887c);
      if (Math.abs(a[2] - c[2]) < Math.abs(b[2] - d[2])) model.quad(a, b, c, d, tint);
      else model.quad(b, c, d, a, tint);
    }
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4, radius = 67 + random() * 33;
    const dx = radius * Math.cos(a), dy = radius * Math.sin(a);
    const z = relief(x + dx, y + dy * .62) - model.z;
    boulder(model, dx, dy, z, 4 + random() * 10, 0x726d60);
    if (i % 3 === 0) {
      const a = dx * 1.08, b = dy * 1.08;
      understory(model, a, b, relief(x + a, y + b * .62) - model.z, 12, distant);
    }
  }
}
// Low sprays and broken stone mark the sheltered side of a slope. They
// stay below unit height and never depend on the location of a hidden army.
function fringePlants(model, map, distant) {
  const ground=fieldGround();
  function patch(x,y,kind) {
    const random=siteRandom(x,y);
    for(let i=0;i<5;i++) {
      const u=x+random()*18-9, v=y+random()*10-5;
      const size=3+random()*5;
      if(u<leftEdge || u>leftEdge+W || v<topEdge || v>topEdge+H) continue;
      if(!map.size && (!openBank(v) && Math.abs(u-river(v))<107 ||
        Math.abs(u-river(v))<64)) continue;
      if(map.terrain?.ocean && v<18) continue;
      if(map.lakes?.some(([a,b])=>Math.hypot((a-u)/131,(b-v)/97)<1)) continue;
      if(distant && i>1) continue;
      model.place(u,v,0,1,ground(u,v));
      if(kind==="rock" && i!==1) boulder(model,0,0,-.5,size*.51,0x978773);
      else understory(model,0,0,-.25,size,distant);
    }
  }
  for(const [points,kind,radius] of [[map.groves,"wood",55],[map.mountains,"rock",89]]) {
    for(const [x,y] of points) {
      const random=siteRandom(y,x);
      for(let i=0;i<6;i++) {
        const angle=i*2.4+random(), r=radius*(1+random()*.31);
        patch(x+r*Math.cos(angle),y+r*.68*Math.sin(angle),kind);
      }
    }
  }
  if(!map.size) for(const side of [-1,1]) {
    const random=siteRandom(side,59);
    for(let y=topEdge+12;y<topEdge+H;y+=37+random()*53) {
      if(openBank(y-15) && openBank(y+15)) patch(bankEdge(y,side)+side*23,y,"river");
    }
  }
}

function scenery(map, distant) {
  const model = new Mesh();
  let n = map.mapSeed || 49;
  function random() {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  }
  for (const [x,y] of map.lakes || []) lakeMargin(model,x,y,distant);
  for (const [x, y] of map.mountains) ridge(model, x, y, distant);
  for (const [x, y] of map.groves) {
    model.place(x, y);
    const remnant=groveRemnant(x,y);
    // Fans of leaf litter, moss and broken twigs around the canopy drip line.
    const rand = siteRandom(x, y);
    for (let i=0;i<11;i++) {
      const a=i*2.4+rand(), radius=36+rand()*19;
      const u=radius*Math.cos(a), v=radius*Math.sin(a);
      const floor=(dx,dy)=>relief(x+dx,y+dy*.62)+.26;
      const z=floor(u,v);
      model.round(u,v,z-.6,4+rand()*5,.9,i%3?0x515338:0x604d35,.58,6);
      if (distant) continue;
      const tip=[u+8,v+5,floor(u+8,v+5)+.52];
      model.joint([u-5,v-3,z+.65],tip,.92,0x534131,.39);
      model.joint([u,v,z+.67],[u+2,v+6,floor(u+2,v+6)],.49,0x68503a,.16);
      understory(model,u-3,v,z,5+i%5,false);
    }
    // Uneven sapling clusters soften the boundary of the mature stand.
    for(let j=0;j<6;j++){
      const a=rand()*6.28, r=46+rand()*23;
      const u=r*Math.cos(a), v=r*Math.sin(a);
      const z=relief(x+u,y+v*.62);
      if(j%2===0) woodlandTree(model,u,v,z,14+rand()*10,0x536039,true,true);
      else understory(model,u,v,z,10+rand()*8,distant);
    }
    for (let j = 0; j < 12; j++) {
      const dx = random() * 82 - 41, offset = random() * 110 - 55;
      const dy=remnant && Math.abs(dx)<32 && offset>8 ? -offset : offset;
      const z = relief(x + dx, y + dy * .62);
      woodlandTree(model, dx, dy, z, 31 + random() * 35, j % 2 ? 0x344735 : 0x475739, distant, j%4===1 ? true : j%5===0 ? "birch" : false);
      if (j % 2) {
        const floor = relief(x + dx + 7, y + (dy + 5) * .62);
        understory(model, dx + 7, dy + 5, floor, 11, distant);
      }
    }
    if(remnant) abandonedCamp(model,x,y,remnant,distant);
  }
  for (const {
    kind,
    pos: [x, y],
  } of map.info.regions || []) {
    regionalCover(model,kind,x,y,distant);
    landmark(model,kind,x,y,distant);
  }
  if (!map.size) bankPlants(model, random);
  fringePlants(model,map,distant);
  return model;
}
// Group adjacent static triangles once. Bounds include both the isometric
// projection and the shadow cast onto the ground, even for negative relief.
function projectedChunks(vertices) {
  const chunks = [];
  const step = stride * 3 * 48;
  for (let first = 0; first < vertices.length; first += step) {
    const end = Math.min(first + step, vertices.length);
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (let i = first; i < end; i += stride) {
      const x = vertices[i], y = vertices[i + 1], z = vertices[i + 2];
      left = Math.min(left, x - .91 * Math.max(0, z));
      right = Math.max(right, x + 1.54 * Math.max(0, z));
      top = Math.min(top, y, y - 0.79 * z);
      bottom = Math.max(bottom, y + .63 * Math.max(0, z), y - 0.79 * z);
    }
    chunks.push({ left, right, top, bottom, first: first / stride, end: end / stride });
  }
  return chunks;
}

// The opening camp and both Feudal courtyard wings exceed one page.
const buildingPageTriangles=1280;
function buildingPages(b,age){
  // The upgraded prehistoric settlement has 2,642 triangles.
  if(age===0 && b.kind==="v" && (b.improved || b.level>0)) return 3;
  return b.kind==="v" || (age===5 && b.kind==="h" && b.level===1) ? 2 : 1;
}

// Match the assignment before considering distance. Rival orders do not
// expose a resource ID, so use proximity only for those visible hunters.
function visibleHunt(n,workers){
  const approaching=workers.filter(w=>{
    if(w.load || w.job!=="Hunting")return false;
    // The simulation uses map pixels. Only model headings undo the projection.
    const distance=Math.hypot(w.x-n.x,w.y-n.y);
    if(w.destination?.resource!=null)return w.destination.resource===n.id && distance<=90;
    if(w.workPoint)return w.workPoint[0]===n.x && w.workPoint[1]===n.y;
    return distance<=41;
  });
  const hunters=approaching.filter(w=>w.huntProgress!=null)
    .sort((a,b)=>b.huntProgress-a.huntProgress || a.id-b.id);
  return {alert:approaching.length>0,hunters:hunters.slice(0,harvestStage(n.remaining,n.max))};
}

function createRenderer() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;
  function link(vertex, fragment) {
    const program = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, "position");
    gl.bindAttribLocation(program, 2, "surface");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    return program;
  }
  // Only branches need a texture lookup in the projected shadow pass.
  const projected = (point) => `
${sprayUV}
attribute vec3 position;
attribute float surface;
varying vec2 sprayCoord;
uniform vec4 camera;
uniform vec2 center;
uniform vec4 crossing;
uniform float slope;
uniform vec4 span;
uniform vec2 castAxis;
uniform vec3 uplands[6];
uniform int uplandCount;
// Match the elevated part of relief() for both static and moving casters.
float elevatedFloor(vec2 p){
 for(int i=0;i<6;i++){
   if(i>=uplandCount) break;
   vec2 delta=(p-uplands[i].xy)/vec2(150.,105.);
   if(abs(delta.x)>1. || abs(delta.y)>1.) continue;
   float d=length(delta);
   if(d>=1.) continue;
   float rise=uplands[i].z>0. ? 25.*min(1.,(1.-d)*3.) :
     48.*max(0.,1.-1.7*d)-max(0.,12.-100.*d);
   return rise+2.4*sin(p.x*.026+p.y*.009)+2.*cos(.037*p.y)+1.25*sin(.071*p.x-.05*p.y);
 }
 return 0.;
}
void main(){
 sprayCoord=surface>=16. && surface<32.?branch(surface):vec2(0.);
 vec3 displaced=${point};
 vec2 p=displaced.xy;
 float floorZ=elevatedFloor(p);
 if(crossing.z>0. && abs(p.x-crossing.x)<96.){
   float dx=abs(p.x-crossing.x);
   float side=step(crossing.y+.5*crossing.z,p.y);
   float offset=p.y-crossing.y-side*crossing.z-dx*mix(crossing.w,slope,side);
   if(abs(offset)<23.) floorZ=8.*min(1.,(96.-dx)/36.);
 }
 if(span.w>0. && p.x>=span.x && p.x<=span.y && abs(p.y-span.z)<14.)
   floorZ=7.*clamp((span.w-abs(p.x-crossing.x))/35.,0.,1.);
 p+=castAxis*max(0.,displaced.z-floorZ)-vec2(0.,.79*floorZ);
 gl_Position=vec4((p-camera.xy)*camera.zw+center,-p.y/16384.,1.);
}`;
  // Keep the indexed crowds on a position-only shadow program. The linker
  // removes the unused branch UV calculation along with its attribute.
  const solidShadow = link(projected("position"), `
precision highp float;
void main(){ gl_FragColor=vec4(1.); }`);
  const shadow = link(projected("sway(position,surface)"), `
precision highp float;
uniform sampler2D surfaces;
varying vec2 sprayCoord;
void main(){
 if(sprayCoord.x>.5 && texture2D(surfaces,sprayCoord).r<.41) discard;
 gl_FragColor=vec4(1.);
}`);
  gl.useProgram(shadow);
  gl.uniform1i(gl.getUniformLocation(shadow, "surfaces"), 1);
  function setCrossings(channel, slope) {
    const [north, south] = atlas.river.decks;
    const [x, y] = north[1];
    gl.uniform4f(channel, x, y, state.size ? 0 : south[1][1] - y, deckGrade(north));
    gl.uniform1f(slope, deckGrade(south));
  }
  // Each of the three generation rounds can place a plateau and a volcano.
  const uplands=new Float32Array(18);
  let uplandCount=0;
  function shadowPass(shader) {
    const camera = gl.getUniformLocation(shader, "camera");
    const center = gl.getUniformLocation(shader, "center");
    const wind = gl.getUniformLocation(shader, "breeze");
    const squall = gl.getUniformLocation(shader, "squall");
    const crossing = gl.getUniformLocation(shader, "crossing");
    const slope = gl.getUniformLocation(shader, "slope");
    const temporary = gl.getUniformLocation(shader, "span");
    const crop = gl.getUniformLocation(shader,"cropHeight");
    const axis = gl.getUniformLocation(shader, "castAxis");
    const terrainRegions=gl.getUniformLocation(shader,"uplands[0]");
    const regionCount=gl.getUniformLocation(shader,"uplandCount");
    return (time, front, direction, height) => {
      gl.useProgram(shader);
      if(crop) gl.uniform1f(crop,height);
      gl.uniform1i(regionCount,uplandCount);
      if(uplandCount) gl.uniform3fv(terrainRegions,uplands);
      gl.uniform2fv(axis, direction);
      setCrossings(crossing, slope);
      gl.uniform4fv(temporary, span);
      if (squall) setWind(squall, front, time);
      if (wind) gl.uniform1f(wind, time);
      gl.uniform4f(camera, cx, cy, (2 * scale) / innerWidth, (-2 * scale) / innerHeight);
      gl.uniform2f(center, 0, 74 / innerHeight);
    };
  }
  function setWind(location, front, time) {
    if (!front || time < 0) return gl.uniform3f(location, 0, 0, 0);
    gl.uniform3f(location, front.edge + front.velocity * elapsed,
      1 / (front.duration * front.velocity), front.wind / 25);
  }
  const cast = shadowPass(shadow), castBodies = shadowPass(solidShadow);
  const derivatives=gl.getExtension("OES_standard_derivatives");
  const lighting=derivatives ? "#extension GL_OES_standard_derivatives : enable\n#define FACE_LIGHT\n" : "";
  const program = link(vertexSource, lighting + fragmentSource);
  gl.useProgram(program);
  const uniforms = {};
  for (const name of ["camera", "center", "bounds", "modelScale", "pass", "clock", "breeze", "groundCache", "storm", "season", "cropHeight", "squall", "rainTime", "lamplight", "channel", "southGrade", "keyLight", "skyWater", "span", "hazard", "eventClock"])
    uniforms[name] = gl.getUniformLocation(program, name);
  const attributes = ["position", "tint", "surface"].map((name) => gl.getAttribLocation(program, name));
  for (const a of attributes) gl.enableVertexAttribArray(a);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const mode of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, mode, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const sheet = document.getElementById("materials");
  gl.uniform1i(gl.getUniformLocation(program, "surfaces"), 1);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  // Power-of-two backing allows filtered minification even in WebGL 1.
  const tiles = document.createElement("canvas");
  tiles.width = tiles.height = 1024;
  const brush = tiles.getContext("2d");
  brush.fillStyle = "#878475";
  brush.fillRect(0, 0, 1024, 1024);
  let dirty = true;
  function uploadSheet() {
    if (sheet.naturalWidth) brush.drawImage(sheet, 0, 0, 1024, 1024);
    paintSprays(brush);
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tiles);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.activeTexture(gl.TEXTURE0);
    dirty = true;
  }
  uploadSheet();
  if (!sheet.complete) sheet.addEventListener("load", uploadSheet, { once: true });
  // Texture zero is terrain during the ground pass and surface detail
  // during the opaque mesh pass. Restore the terrain before the next frame.
  const detailMap=gl.createTexture(), masonryImage=document.getElementById("masonryMap");
  function uploadMasonry(){
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,detailMap);
    if(masonryImage.naturalWidth)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,masonryImage);
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,1,1,0,gl.RGB,gl.UNSIGNED_BYTE,new Uint8Array([128,128,196]));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    dirty=true;
  }
  uploadMasonry();
  if(!masonryImage.complete) masonryImage.addEventListener("load",uploadMasonry,{once:true});
  const clothing = document.getElementById("workwear");
  gl.uniform1i(gl.getUniformLocation(program, "workwear"), 2);
  // While drawing the ground the clothing sampler is free for a color
  // snapshot. Reuse this slot to stay within eight WebGL 1 texture units.
  const cloth = gl.createTexture(), land = gl.createTexture();
  const maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  let anchor, lastProjection;
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, land);
  for (const mode of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, mode, gl.CLAMP_TO_EDGE);
  for (const mode of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, mode, gl.LINEAR);
  gl.bindTexture(gl.TEXTURE_2D, cloth);
  function uploadWorkwear() {
    gl.activeTexture(gl.TEXTURE2);
    if (clothing.naturalWidth) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, clothing);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
        new Uint8Array([128, 128, 128, 255]));
    }
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.activeTexture(gl.TEXTURE0);
    dirty = true;
  }
  uploadWorkwear();
  if (!clothing.complete) clothing.addEventListener("load", uploadWorkwear, { once: true });
  // Each power-of-two tile repeats with independent mipmaps. This avoids
  // mirrored blades and sampling the neighboring material at distance.
  const groundTiles = document.getElementById("groundTiles");
  const layers = ["meadow", "earth", "pebbles", "variation"].map((name, i) => {
    gl.uniform1i(gl.getUniformLocation(program, name), i + 3);
    return gl.createTexture();
  });
  function uploadGround() {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 512;
    const brush = tile.getContext("2d");
    brush.fillStyle = "#807658";
    brush.fillRect(0, 0, 512, 512);
    layers.forEach((layer, i) => {
      if (groundTiles.naturalWidth) brush.drawImage(groundTiles, -(i % 2) * 512, -Math.floor(i / 2) * 512);
      gl.activeTexture(gl.TEXTURE3 + i);
      gl.bindTexture(gl.TEXTURE_2D, layer);
      if (i === 0 || i === 3)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, meadowRelief(tile, i === 3));
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, tile);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    });
    gl.activeTexture(gl.TEXTURE0);
    dirty = true;
  }
  uploadGround();
  if (!groundTiles.complete) groundTiles.addEventListener("load", uploadGround, { once: true });
  gl.uniform1i(gl.getUniformLocation(program, "cover"), 7);
  gl.activeTexture(gl.TEXTURE7);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const mode of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, mode, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.activeTexture(gl.TEXTURE0);
  function bindVertices(offset = 0) {
    for (let i = 0; i < attributes.length; i++)
      gl.vertexAttribPointer(attributes[i], i === 2 ? 1 : 3, gl.FLOAT, false, stride * 4, offset + 12 * i);
  }
  // Overlapping casters write identical coverage. Filter their union once,
  // keeping the full-resolution terrain depth for the opaque pass.
  const resolve = link(`
attribute vec3 position;
varying vec2 uv;
void main(){uv=position.xy*.5+.5; gl_Position=vec4(position,1.);}`, `
precision highp float;
varying vec2 uv;
uniform sampler2D mask;
uniform vec2 delta;
uniform vec4 weatherLight;
void main(){
 float age=weatherLight.x-uv.x*weatherLight.y;
 float overcast=smoothstep(0.,.2,age)*(1.-smoothstep(.78,1.,age));
 vec2 radius=delta*(1.+1.35*overcast+.4*weatherLight.z);
 vec2 other=vec2(radius.x,-radius.y);
 float shade=texture2D(mask,uv+radius).r+texture2D(mask,uv-radius).r
            +texture2D(mask,uv+other).r+texture2D(mask,uv-other).r;
 // Preserve the tight contact edge under the wider overcast penumbra.
 float center=texture2D(mask,uv).r;
 shade=mix(shade,4.*center,.18+.13*overcast);
 float twilight=4.*weatherLight.z*(1.-weatherLight.z);
 float direct=1.-.46*weatherLight.z-.22*twilight;
 vec3 tint=mix(vec3(.055,.079,.112),vec3(.106,.099,.162),weatherLight.z);
 gl_FragColor=vec4(tint,.098*shade*direct*(1.-overcast*weatherLight.w));
}`);
  const delta = gl.getUniformLocation(resolve, "delta");
  const light = gl.getUniformLocation(resolve, "weatherLight");
  const screen = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, screen);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,0, 3,-1,0, -1,3,0]), gl.STATIC_DRAW);
  const mask = gl.createTexture(), frame = gl.createFramebuffer();
  let width, height;
  function beginShadows() {
    const w = Math.min(maxTexture, Math.ceil(innerWidth * .65));
    const h = Math.min(maxTexture, Math.ceil(innerHeight * .65));
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    if (width !== w || height !== h) {
      gl.bindTexture(gl.TEXTURE_2D, mask);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const mode of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, mode, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mask, 0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
        throw Error("Shadow framebuffer unavailable");
      width = w;
      height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  function finishShadows(front, reduced) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(resolve);
    gl.bindTexture(gl.TEXTURE_2D, mask);
    gl.bindBuffer(gl.ARRAY_BUFFER, screen);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.uniform2f(delta, .46 / width, .46 / height);
    if (front && !reduced) {
      const span = front.duration * front.velocity;
      const edge = front.edge + front.velocity * elapsed;
      gl.uniform4f(light, (edge - cx + innerWidth / (2 * scale)) / span,
        innerWidth / (scale * span), (1 - sunlight(state.time + state.phase / 10 + elapsed)) / 2,
        front.kind === "Wind" ? .23 : .56);
    } else gl.uniform4f(light, 0, 0, 0, 0);
    gl.enable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, tex);
  }
  const multi = gl.getExtension("WEBGL_multi_draw");
  function batch(spatial = false) {
    const buffer = gl.createBuffer();
    let count = 0, chunks = [], starts, counts, length, cameraKey;
    return {
      upload(mesh, stream = false) {
        const vertices = new Float32Array(mesh.vertices);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, stream ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
        count = vertices.length / stride;
        if (spatial) {
          chunks = projectedChunks(vertices);
          starts = new Int32Array(chunks.length);
          counts = new Int32Array(chunks.length);
          cameraKey = null;
        }
      },
      draw(pass) {
        if (!count) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        bindVertices();
        if (pass !== 2) gl.uniform1f(uniforms.pass, pass);
        if (!spatial) return gl.drawArrays(gl.TRIANGLES, 0, count);
        if (cameraKey !== lastCamera) {
          const w = (innerWidth / 2 + 4) / scale + 2, h = (innerHeight / 2 + 4) / scale + 2;
          const y = cy + 37 / scale;
          length = 0;
          for (const part of chunks) {
            if (part.left > cx + w || part.right < cx - w || part.top > y + h || part.bottom < y - h) continue;
            if (!length || starts[length - 1] + counts[length - 1] !== part.first)
              starts[length++] = part.first;
            counts[length - 1] = part.end - starts[length - 1];
          }
          cameraKey = lastCamera;
        }
        if (multi && length > 1)
          multi.multiDrawArraysWEBGL(gl.TRIANGLES, starts, 0, counts, 0, length);
        else for (let i = 0; i < length; i++) gl.drawArrays(gl.TRIANGLES, starts[i], counts[i]);
      },
    };
  }
  // Fixed slots let a single upgrade replace its geometry without moving
  // adjacent buildings. Allocate on demand and cap GPU storage at 6.6 MiB.
  const structures = gl.createBuffer(), retained = new Map();
  const limit = 64, floats = buildingPageTriangles * 3 * stride;
  const starts = new Int32Array(limit), counts = new Int32Array(limit);
  const vents = [], steps = [], emitters=new Map();
  let capacity = 0, visible = 0;
  function buildings(mesh, shade, onScreen, t) {
    const sites = state.sites.filter(b => onScreen(b) && !(b.hp<=0 && battleMarks.get(b.id)?.dead)).map(b => {
      const hit = battleMarks.get(b.id);
      return hit && battleAge(hit) < 0 && !quietFire() && !reduceWeather() ? hit.u : b;
    });
    const eligible = b => !classicBuildings && !damageStage(b) && b.work === 100 && ((state.ages[b.side] === 0 && (b.kind === "v" ||
      (b.kind === "h" && !b.level && !b.improved))) ||
      (state.ages[b.side] === 5 && (b.kind === "v" || (b.kind === "h" && b.level <= 1) ||
        (b.kind === "w" && !b.improved && !b.level))));
    const active=new Map();
    let needed=0;
    for(const b of sites) if(eligible(b)){
      const pages=buildingPages(b,state.ages[b.side]);
      if(needed+pages>limit) continue;
      active.set(b.id,pages);
      needed+=pages;
    }
    if (capacity < needed) {
      capacity = Math.max(4, 2 ** Math.ceil(Math.log2(needed)));
      gl.bindBuffer(gl.ARRAY_BUFFER, structures);
      gl.bufferData(gl.ARRAY_BUFFER, capacity * floats * 4, gl.DYNAMIC_DRAW);
      retained.clear();
    }
    const free = [];
    const used = new Set();
    for (const [id, entry] of retained) {
      if (active.get(id)===entry.pages) entry.slots.forEach(slot=>used.add(slot));
      else retained.delete(id);
    }
    for (let i = capacity - 1; i >= 0; i--) if (!used.has(i)) free.push(i);
    visible = 0;
    for (const b of sites) {
      const stage = damageStage(b);
      if (b.goats && stage < 4) goatPen(mesh,b,mesh.stillBanners || quietFire() ? 0 : t,state.ages[b.side]);
      if (b.repairing && b.work===100 && b.hp>0 && b.hp<b.max && !b.offline)
        buildingWorks(mesh,b,state.ages[b.side],t,true);
      if (stage) {
        brokenStructure(mesh, b, state.ages[b.side], t, shade, stage, stage === 4 ? 1 : 0);
        continue;
      }
      if (!state.ages[b.side] && b.work === 100 && "vZYAl".includes(b.kind)) {
        placeBuilding(mesh,b);
        const clock=mesh.stillBanners ? 0 : t;
        if (b.kind === "v") {
          if (!b.level) campFire(mesh,b,3,16,clock);
          if (!b.side) campStores(mesh,b,state.stocks,clock);
        } else if (b.kind !== "l") campFire(mesh,b,8,10,clock);
        if (b.preserving) dryingRack(mesh,b,clock);
        if (b.baskets) wovenStores(mesh);
      }
      if(b.work===100 && b.kind==="l" && state.ages[b.side]>=5 && scale>=1.25)
        receivingBay(mesh,b,state.ages[b.side],mesh.stillBanners?0:t,deliveryApproach(b,state.workers));
      if(scale>=1.25 && b.work===100 && (b.offline || b.reviewing) && "bwDE".includes(b.kind))
        yardBarrier(mesh,b,state.ages[b.side]);
      if(scale>=1.55 && (b.kind==="b" || b.kind==="D") && b.producing) musterDrill(mesh,b,state.ages[b.side],t);
      if (b.work===100 && b.kind==="w" && state.ages[b.side]>=5 && scale>=1.25)
        workshopBay(mesh,b,state.ages[b.side],mesh.stillBanners ? 0 : t);
      if(scale>=1.55 && b.kind==="I") wardCare(mesh,b,state.ages[b.side],t);
      if(scale>=1.55 && "wmZ¶I".includes(b.kind)) researchDesk(mesh,b,state.ages[b.side],t);
      if(scale>=1.55 && (b.kind==="y" || b.kind==="v")) squareLife(mesh,b,state.ages[b.side],t);
      if (b.work === 100 && "hyf".includes(b.kind) && scale >= 1.25)
        household(mesh,b,state.ages[b.side],mesh.stillBanners ? 0 : t);
      if (!active.has(b.id)) {
        edifice(mesh, b, state.ages[b.side], t, shade);
        continue;
      }
      const age = state.ages[b.side];
      const key = [age, b.kind, b.hall, b.x, b.y, b.side, b.level, b.improved, b.offline, b.producing, localMaterial(b.x,b.y)].join("/");
      let entry = retained.get(b.id);
      if (entry?.key !== key) {
        const model = new Mesh(), yard = new Mesh(), flags = [];
        model.vents = [];
        yard.spill=new Mesh();
        edifice(model, b, age, 0, yard, flags);
        const pages=active.get(b.id);
        if (model.vertices.length > pages*floats) {
          edifice(mesh, b, age, t, shade);
          continue;
        }
        const slots=entry?.slots ?? Array.from({length:pages},()=>free.pop());
        gl.bindBuffer(gl.ARRAY_BUFFER, structures);
        const data=new Float32Array(model.vertices);
        slots.forEach((slot,i)=>{
          if(i*floats<data.length)
            gl.bufferSubData(gl.ARRAY_BUFFER,slot*floats*4,data.subarray(i*floats,(i+1)*floats));
        });
        entry = { key, slots, pages, count: model.vertices.length / stride, yard: yard.vertices, spill:yard.spill.vertices, flags, vents: model.vents };
        retained.set(b.id, entry);
      }
      for(let i=0;i<entry.pages;i++){
        const count=entry.count-i*floats/stride;
        if(count<=0) break;
        starts[visible]=entry.slots[i]*floats/stride;
        counts[visible++]=Math.min(floats/stride,count);
      }
      shade.vertices.push(...entry.yard);
      if(shade.spill) shade.spill.vertices.push(...entry.spill);
      vents.push(...entry.vents);
      placeBuilding(mesh, b);
      for (const [a, d, h] of entry.flags) bannerCloth(mesh, a, d, h, pigment(teams[b.side]), t);
    }
  }
  function drawBuildings(pass) {
    if (!visible) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, structures);
    bindVertices();
    if (pass !== 2) gl.uniform1f(uniforms.pass, pass);
    if (multi && visible > 1) multi.multiDrawArraysWEBGL(gl.TRIANGLES, starts, 0, counts, 0, visible);
    else for (let i = 0; i < visible; i++) gl.drawArrays(gl.TRIANGLES, starts[i], counts[i]);
  }
  const bodies = gl.createBuffer(), silhouettes = gl.createBuffer();
  const streams = new Map();
  let stream;
  function selectRig(rig) {
    stream = streams.get(rig);
    if (!rig) return;
    if (!stream) {
      stream = citizenStream(rig);
      streams.set(rig, stream);
      stream.triangles = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, stream.triangles);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, stream.elements, gl.STATIC_DRAW);
    }
    stream.count = stream.shadow.length = stream.offsets.length = 0;
    return stream;
  }
  // Indices are local to a single rig. Offset the attributes, so this
  // also works when a crowd spans several 16-bit element batches.
  const screened=[];
  function drawScreenedWorkers(){
    if(!screened.length)return;
    gl.bindBuffer(gl.ARRAY_BUFFER,bodies);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,stream.triangles);
    gl.uniform1f(uniforms.pass,9);
    gl.depthMask(false);
    gl.depthFunc(gl.GREATER);
    for(const index of screened){
      bindVertices(index*stream.size*stride*4);
      gl.drawElements(gl.TRIANGLES,stream.faces.length,gl.UNSIGNED_SHORT,0);
    }
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
  }
  function drawBodies(pass) {
    if (!stream?.count) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, bodies);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pass === 2 ? silhouettes : stream.triangles);
    if (pass === 2) {
      stream.offsets.push(stream.shadow.length);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(stream.shadow), gl.DYNAMIC_DRAW);
    } else gl.uniform1f(uniforms.pass, pass);
    for (let i = 0; i < stream.count; i += stream.limit) {
      bindVertices(i * stream.size * stride * 4);
      const count = Math.min(stream.limit, stream.count - i);
      const group = i / stream.limit;
      const start = pass === 2 ? stream.offsets[group] : 0;
      const end = pass === 2 ? stream.offsets[group + 1] : count * stream.faces.length;
      gl.drawElements(gl.TRIANGLES, end - start, gl.UNSIGNED_SHORT, start * 2);
    }
  }
  const ground = batch(true),
    planks = batch(true), rails = batch(true),
    sceneryLevels = [batch(true), batch(true)],
    deposits = batch(true), clearings = batch(true),
    paths = batch(true),
    verges = batch(true),
    contacts = batch(),
    pools = batch(),
    dynamic = batch();
  const gateway = batch();
  let gatewayKey;
  // Only the visibility-filtered view can create or extend a bridge.
  // Work advances in ticks. Keep the finished mesh through closing traffic.
  const pontoonBase = batch(true), ropes = batch(true);
  const span = new Float32Array(4);
  let lastProject, withdrawal, spanKey;
  function updatePontoon(seconds, reduced) {
    const project = state.pontoon?.project;
    if (project || simulation !== sim || texture !== terrain || reduced) withdrawal = null;
    else if (lastProject && (!vision || !lastProject.side)) {
      withdrawal = { project: lastProject, time: seconds };
    }
    lastProject = project;
    const age = withdrawal ? seconds - withdrawal.time : 0;
    if (age < 0 || age >= 1.4 || (vision && withdrawal?.project.side)) withdrawal = null;
    const p = project ?? withdrawal?.project;
    if (!p) {
      spanKey = null;
      span.fill(0);
      return;
    }
    const [[west, y], , [east]] = atlas.river.decks[p.lane];
    const extent = (east - west) * (1 - p.work / state.pontoon.build);
    const length = withdrawal ? Math.max(0, extent - 7 * Math.ceil(age * 30)) : extent;
    if (withdrawal && !length) {
      withdrawal = null;
      spanKey = null;
      span.fill(0);
      return;
    }
    const key = [p.lane, p.bank, p.side, length, !!withdrawal].join("/");
    if (spanKey === key && texture === terrain) return;
    spanKey = key;
    const { base, lines } = pontoonMeshes(p, length, !!withdrawal);
    pontoonBase.upload(base);
    ropes.upload(lines);
    span.set([p.bank ? east - length : west, p.bank ? east : west + length, y, (east-west)/2]);
  }
  let wild, depositKey, distant, pathKey,
    texture,
    lastCamera,
    lastTime = -1,
    lastDraw = -1;
  // Blend the last two visible samples over one simulation tick. Never
  // extrapolate a unit beyond sight or interpolate a spawn across the map.
  const tracks = new Map(), falls = new Map(), wolves=new Map();
  let impressions=[], grass, bendGrass;
  let sample, simulation,
    previous = new Map(),
    current = new Map();
  function render(t) {
    const resolution = Math.min(devicePixelRatio || 1, 1.5);
    const wind = reduceWeather() ? -1 : t;
    const projection = [scale, innerWidth, innerHeight, resolution].join("/");
    const key = [wind < 0, cx, cy, projection].join("/");
    const compatible = !dirty && texture === terrain && lastProjection === projection;
    if (!compatible) anchor = undefined;
    // Orthographic translation is independent of relief. Use the original
    // snapshot throughout the pan, never a resampled copy of a copy.
    const dx = anchor ? (cx - anchor.x) * scale / innerWidth : 0;
    const dy = anchor ? (anchor.y - cy) * scale / innerHeight : 0;
    const settle = lastCamera === key && (dx !== 0 || dy !== 0);
    if (compatible && !settle && simulation === sim &&
        lastCamera === key && lastTime === t && lastDraw === state)
      return canvas;
    const seconds = state.time + state.phase / 10 + (wind < 0 ? 0 : elapsed);
    updatePontoon(seconds, wind < 0);
    gl.uniform4fv(uniforms.span, span);
    lastProjection = projection;
    dirty = false;
    const far = scale * resolution < 1.75;
    if (texture !== terrain || far !== distant) {
      distant = far;
      if (texture !== terrain) for (const level of sceneryLevels) level.ready = false;
      wild = sceneryLevels[Number(far)];
      if (!wild.ready) {
        wild.upload(scenery(state, distant));
        wild.ready = true;
      }
      depositKey = undefined;
    }
    if (texture !== terrain) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, terrain);
      gl.activeTexture(gl.TEXTURE7);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, terrain.cover);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform4f(uniforms.bounds, leftEdge, topEdge, W, H);
      const { boards, frame } = timberCrossings(state);
      planks.upload(boards);
      rails.upload(frame);
      setCrossings(uniforms.channel, uniforms.southGrade);
      uplandCount=0;
      for(const {kind,pos} of state.info.regions || []){
        if(kind!=="Plateau" && kind!=="Volcano") continue;
        if(uplandCount*3>=uplands.length) break;
        uplands.set([pos[0],pos[1],kind==="Plateau"?1:-1],uplandCount++*3);
      }
      ground.upload(groundMesh(state));
      texture = terrain;
      sample = undefined;
      pathKey = undefined;
      retained.clear();
    }
    if (
      canvas.width !== Math.round(innerWidth * resolution) ||
      canvas.height !== Math.round(innerHeight * resolution)
    ) {
      canvas.width = Math.round(innerWidth * resolution);
      canvas.height = Math.round(innerHeight * resolution);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    lastCamera = key;
    const newSnapshot = lastDraw !== state;
    lastDraw = state;
    lastTime = t;
    gl.uniform1f(uniforms.modelScale,scale*resolution);
    gl.uniform4f(uniforms.camera, cx, cy, (2 * scale) / innerWidth, (-2 * scale) / innerHeight);
    gl.uniform2f(uniforms.center, 0, 74 / innerHeight);
    gl.uniform1f(uniforms.clock, wind < 0 ? 0 : t);
    gl.uniform1f(uniforms.breeze, wind);
    const front = state.info.weather?.[0];
    setWind(uniforms.squall, front, wind);
    gl.uniform1f(uniforms.rainTime, wind < 0 ? -1 : seconds);
    const sun = front ? sunlight(seconds) : 1;
    const dusk = 1 - sun * sun;
    const phase = front && wind >= 0 ? Math.sin(solarAngle(seconds)) : 0;
    const shadowAxis = [.63 * Math.sqrt(Math.max(0, 1 - phase * phase)) - 1.34 * phase, .25 + .42 * phase * phase];
    const lx=-shadowAxis[0], ly=-shadowAxis[1]/.62, length=Math.hypot(lx,ly,1);
    gl.uniform4f(uniforms.keyLight,lx/length,ly/length,1/length,.32+.68*clamp(.58+sun,0,1));
    gl.uniform4f(uniforms.skyWater, .36 + .19 * sun + .57 * dusk,
      .48 + .28 * sun + .10 * dusk, .62 + .26 * sun - .26 * dusk, Number(!!state.terrain.ocean));
    gl.uniform1f(uniforms.lamplight, front ? clamp(.45 - sun, 0, 1) : 0);
    const {fall,frost,ripe,height}=fieldSeason(seconds);
    gl.uniform1f(uniforms.cropHeight,height);
    gl.uniform4f(uniforms.season,fall,frost,front ? dusk : 0,ripe);
    const precipitation = front && (front.kind === "Rain" || front.kind === "Snow");
    if (precipitation) {
      const edge = front.edge + front.velocity * (wind < 0 ? 0 : elapsed);
      gl.uniform4f(uniforms.storm, edge, 1 / (front.duration * front.velocity),
        Number(front.kind === "Rain"), Number(front.kind === "Snow"));
    } else gl.uniform4f(uniforms.storm, 0, 0, 0, 0);
    const mesh = new Mesh();
    const onScreen = (u) =>
      Math.abs(u.x - cx) < innerWidth / (2 * scale) + 160 &&
      Math.abs(u.y - cy) < innerHeight / (2 * scale) + 160;
    if(wind>=0) habitatMotion(mesh,state,seconds,onScreen);
    // Only rebuild visible deposits when a harvest crosses a quarter.
    for(const [x,y] of state.shoals || [])
      if(onScreen({x,y}) && inSight(x,y)) fishSchool(mesh,x,y,wind<0?0:t);
    const visibleNodes = state.resources.filter(onScreen);
    const nodes = visibleNodes.filter(n => !n.herd);
    if (newSnapshot) {
      if (simulation !== sim || sample?.time > state.time || state.time-sample?.time>1 || wind < 0) tracks.clear();
      if (simulation === sim && sample?.time + 1 === state.time && wind >= 0) {
        const prior=new Map(tracks);
        tracks.clear();
        for (const n of visibleNodes) if (n.herd) {
          const old = sample.resources.find(r => r.id === n.id && r.herd);
          if(!old || !inSight(old.x,old.y) || !inSight(n.x,n.y) || old.y!==n.y) continue;
          const step=n.x-old.x, previousStep=prior.get(n.id)?.step??0;
          if(Math.abs(step)===12 || (!step && previousStep)) tracks.set(n.id,{step,previousStep});
        }
      }
    }
    if(simulation!==sim || wind<0 || sample?.mapSeed!==state.mapSeed)wolves.clear();
    for(const id of wolves.keys())
      if(!visibleNodes.some(n=>n.id===id && n.wolves && n.remaining))wolves.delete(id);
    const targets=new Set(), deerPrints=[], guardedHerds=[];
    const hunting=state.workers.filter(w=>w.job==="Hunting" && !w.load && inSight(w.x,w.y));
    for (const n of visibleNodes) if (n.herd) {
      const {alert,hunters}=visibleHunt(n,hunting);
      for(const w of hunters)targets.add(w.id);
      if(n.wolves && n.escort && n.remaining && hunters.some(w=>!w.side))guardedHerds.push(n);
      const track=wind<0?null:tracks.get(n.id);
      const step=track?.step??0;
      const progress=clamp(seconds-state.time,0,1);
      const pos=step?{...n,x:n.x-step*(1-progress)}:n;
      const time=wind<0?0:seconds;
      const wolf=wolfEncounter(pos,hunters,time,wolves.get(n.id));
      if(wolf && wind>=0)wolves.set(n.id,wolf);
      deerHerd(mesh,pos,time,alert,distant,step,citizenRig?hunters:[],progress,track?.previousStep,deerPrints,wolf);
    }
    const visibleWood=n=>onScreen(n) && inSight(n.x,n.y);
    if(wind<0 || quietFire()) falls.clear();
    else{
      if(newSnapshot)updateFelling(falls,sample,state,visibleWood,simulation===sim);
      fallingTimber(mesh,falls,seconds,visibleWood,distant);
    }
    const signature = nodes.map((n) => [n.kind, n.x, n.y, n.berries, harvestStage(n.remaining, n.max)]).join("/");
    if (depositKey !== signature) {
      const cluster = new Mesh();
      const floor=new Mesh();
      for (const node of nodes){
        deposit(cluster,node,distant);
        if(node.wood && timberCrowns(node)){
          const soil=(x,y,r)=>groundPatch(floor,node.x+x,node.y+.62*y,r,.91,12);
          soil(...cuttingBlock,19);
          soil(0,25,23);
          for(let i=timberCrowns(node);i<timberStems.length;i++){
            const [x,y]=timberPlot(node,i);
            soil(x,y,12);
          }
        }
      }
      clearings.upload(floor);
      deposits.upload(cluster);
      depositKey = signature;
    }
    if (newSnapshot || pathKey === undefined) {
      const layout = pathLayout(state, !!vision);
      if (pathKey !== layout) {
        const roads=layout ? settlementPaths(state, !!vision) : [];
        const streets=layout?cartStreets(state,!!vision):[];
        paths.upload(pathMesh([...streets,...roads]));
        grass=vergeMesh(roads,state,!!vision);
        bendGrass=vergeResponse(grass);
        verges.upload(grass);
        pathKey = layout;
      }
    }
    const shade = new Mesh();
    if(front && sun<.45) shade.spill=new Mesh();
    // Only the depth-buffered pass can resolve the overlapping roof and frame.
    if (front && wind >= 0) {
      mesh.front = front;
      mesh.edge = front.edge + front.velocity * elapsed;
    }
    vents.length = 0;
    mesh.vents = vents;
    mesh.stillBanners = wind < 0;
    if (lastProject) {
      const deck = atlas.river.decks[lastProject.lane];
      const [x, y] = deck[lastProject.bank * 2];
      mesh.place(x, y, 0, 1, pontoonHeight(deck, x));
      bannerCloth(mesh, 0, -24, 30, pigment(teams[lastProject.side]), t);
    }
    buildings(mesh, shade, onScreen, t);
    const gates=visibleRuins(state.info).filter(r=>!restoredFortress(r) && onScreen({x:r.pos[0],y:r.pos[1]}));
    const showGate=gates.length>0;
    if(showGate) {
      const key=terrainSeed+gates.map(r=>"/"+r.pos+"/"+r.kind+"/"+!!r.claimed).join("");
      if(gatewayKey!==key){
        const all=new Mesh();
        for(const gate of gates) for(const v of ruinMesh(gate).vertices) all.vertices.push(v);
        gateway.upload(all);
        gatewayKey=key;
      }
    }
    const tick = state.time * 10 + state.phase;
    if (sample !== state || simulation !== sim) {
      const lastTick = sample ? sample.time * 10 + sample.phase : -2;
      const sameMap = simulation === sim && sample?.mapSeed === state.mapSeed;
      simulation = sim;
      const history = sameMap && tick >= lastTick && tick - lastTick <= 2 ? current : new Map();
      // A command can refresh the snapshot between simulation steps.
      const refresh = sameMap && tick === lastTick;
      if(!sameMap || tick<lastTick || tick-lastTick>2){
        impressions=[];
        if(bendGrass([],Infinity)) verges.upload(grass);
      }
      else impressions=impressions.filter(p=>tick-p.tick<140 && inSight(p.x,p.y));
      if(!refresh && lastTick+1===tick && sameMap && wind>=0 && !quietFire()){
        for(const print of deerPrints){
          const {x,y}=print;
          if(inSight(x,y) && walkingHeight(x,y)<=relief(x,y)+.1)
            impressions.push({...print,tick,type:9});
        }
      }
      if (!refresh) previous = lastTick + 1 === tick ? history : new Map();
      current = new Map(
        people()
          .filter((u) => !u.inside)
          .map((u) => {
            const old = history.get(u.id);
            // A same-tick reveal has no continuous path from the prior tick.
            if (refresh && !old) previous.delete(u.id);
            const unit=u.kind==="d" ? {...u,watchAngle:scoutWatch(u,guardedHerds)} : u;
            const pose = siegeForm(u.kind) ? siegePose(u, old) : citizenPose(unit, old, tick);
            if(refresh && old && old.traveled!==undefined) pose.traveled=old.traveled;
            else if(tick===lastTick+1) travelMarks(impressions,old,pose,tick);
            if (old?.launchPoint && sample.time === state.time && old.kind === pose.kind)
              pose.launchPoint = old.launchPoint;
            if (refresh && old && pose.advance !== undefined && old.clip === pose.clip && old.x === u.x && old.y === u.y) {
              pose.advance = old.advance;
              pose.gait = old.gait;
              pose.bank = old.bank;
            }
            return [u.id, pose];
          }),
      );
      if(impressions.length>960) impressions=impressions.slice(-960);
      if(grass.vertices.length && bendGrass(wind<0?[]:impressions,wind<0?Infinity:tick))
        verges.upload(grass,true);
      sample = state;
    }
    // Interpolate a soft occlusion falloff across each footprint.
    function contact(u, r, walking = false, depth=r, angle=0) {
      if (!onScreen(u)) return;
      const center = [u.x, u.y, walking ? walkingHeight(u.x, u.y) : relief(u.x, u.y)];
      const co=Math.cos(angle), si=Math.sin(angle);
      const rim=i=>{
        const x=r*Math.cos(i*Math.PI/6), y=depth*Math.sin(i*Math.PI/6);
        const px=u.x+x*co-y*si, py=u.y+.64*(x*si+y*co);
        return [px,py,angle?relief(px,py):center[2]];
      };
      for (let i = 0; i < 12; i++) {
        // This pass uses the material attribute as opacity, 1 at the center.
        shade.vertices.push(...center, 0, 0, 0, 1, ...rim(i), 0, 0, 0, 0, ...rim(i + 1), 0, 0, 0, 0);
      }
    }
    const pixels = scale * resolution;
    const citizen = selectRig(pixels >= 3.7 ? citizenRig?.close :
      pixels >= 2.5 ? citizenRig?.medium : citizenRig?.field);
    emitters.clear();
    screened.length=0;
    steps.length=0;
    for (const u of current.values()) {
      if (!onScreen(u)) continue;
      const old = previous.get(u.id),
        blend = active() ? Math.max(0, 1 - elapsed * 10) : 0;
      const pose = { ...u, kind: u.engineer ? "9" : u.kind };
      if(u.huntProgress!=null && !targets.has(u.id)){
        // The other members of a party stand guard when the last deer is taken.
        Object.assign(pose,{clip:"idle",tool:null,huntProgress:null,transition:null});
      }
      if (u.clip) {
        pose.tick = tick + (active() ? elapsed * 10 : 0);
        if (pose.huntProgress != null) pose.huntProgress += pose.tick - tick;
        if (u.clip === "chop") pose.swing = workStroke("chop", pose.tick - u.since);
      }
      // Work clips already turn across a change of action in drawCitizen.
      // Within a clip, blend the heading with the same clock as the stride.
      if (old && u.advance && (siegeForm(u.kind) ||
          (old.clip && old.clip===u.clip && !u.transition && u.motionTick===undefined))) {
        const turn=old.heading-u.heading;
        pose.heading+=Math.atan2(Math.sin(turn),Math.cos(turn))*blend;
      }
      if (old?.motionTick !== undefined && u.motionTick !== undefined) {
        const turn=old.heading-u.heading;
        pose.heading+=Math.atan2(Math.sin(turn),Math.cos(turn))*blend;
        if(u.gait!==undefined)pose.gait += ((old.gait??0)-u.gait)*blend;
        if(u.watch!==undefined) pose.watch+=((old.watch??0)-u.watch)*blend;
        if (u.trot!==undefined) pose.trot += (old.trot-u.trot)*blend;
        if(u.altitude!==undefined) pose.altitude+=((old.altitude??u.altitude)-u.altitude)*blend;
        if(u.curvature!==undefined) pose.curvature+=((old.curvature??0)-u.curvature)*blend;
        if (u.bank!==undefined) pose.bank += ((old.bank ?? 0)-u.bank)*blend;
      }
      // A worker can reach the destination and lose the last waypoint in
      // the same tick. The observed step still belongs to this frame.
      if (old && (u.advance || u.stepping || u.route?.length || u.motionTick!==undefined || u.gait !== undefined) && Math.hypot(old.x - u.x, old.y - u.y) < 18) {
        if (u.advance) pose.cycle -= u.advance * blend;
        pose.x += (old.x - u.x) * blend;
        pose.y += (old.y - u.y) * blend;
      }
      const bodyIndex=citizen?.count;
      const mark = battleMarks.get(u.id);
      if (mark && !mark.dead && !quietFire() && !reduceWeather() && battleAge(mark) < .32)
        battlePose(mesh, citizen, pose, t, mark);
      else actor(mesh, pose, t, false, citizen);
      if(citizen && citizen.count>bodyIndex && u.kind==="c" && !u.side && scale>=.55 &&
        state.sites.some(b=>b.hp>0 && Math.abs(b.x-pose.x)<55 && b.y>pose.y-8 && b.y<pose.y+98))
        screened.push(bodyIndex);
      if (pose.emitter) {
        // Freeze a projectile at release. The pose history is discarded on
        // lost sight, a new match or a discontinuity in the simulation clock.
        const shot=shotFor(pose.id);
        if (shot && volleyTime() >= weaponRelease(pose.kind)-1e-9) {
          const [x,y]=shot[0];
          // A camera arriving mid-flight can first see a withdrawing gun.
          u.launchPoint ??= [pose.emitter[0]+x-pose.x,pose.emitter[1]+y-pose.y,
            pose.emitter[2]+walkingHeight(x,y)-walkingHeight(pose.x,pose.y)];
        }
        emitters.set(pose.id,u.launchPoint ?? pose.emitter);
      }
      if (wind>=0 && scale>=1.25 && !quietFire()) hoofContacts(pose,steps);
      contact(pose, 12, true);
    }
    for (const mark of battleMarks.values()) {
      const {u, site, dead, age} = mark;
      if (dead && !site) mark.heading ??= previous.get(u.id)?.heading;
      if (!dead || !onScreen(u) || !inSight(u.x,u.y)) continue;
      const a = battleAge(mark), still = quietFire() || reduceWeather();
      if (a > mark.life) continue;
      if (site) {
        if (a < 0 && !still && !damageStage(u)) edifice(mesh,u,age,t,shade);
        else {
          const remaining=still?1:clamp((mark.life-a)/8,0,1);
          brokenStructure(mesh,u,age,t,shade,Math.max(1,damageStage(u)),still?1:clamp(a/.79,0,1)**2,remaining);
        }
        contact(u,36*(still?1:clamp((mark.life-a)/8,0,1)));
      } else if (!still) {
        // Preserve facing on the frame a unit leaves the live roster.
        const pose = citizenPose({...u,heading:mark.heading ?? u.heading,route:[]},null,tick);
        battlePose(mesh,citizen,pose,t,mark);
        contact(u,13,true);
      }
    }
    for (const w of state.info.wardens || []) if(onScreen(w)){
      animateWarden(mesh,w);
      contact(w,w.beast==="Colossus"?22:14,true);
    }
    dynamic.upload(mesh, true);
    if (stream?.count) {
      gl.bindBuffer(gl.ARRAY_BUFFER, bodies);
      gl.bufferData(gl.ARRAY_BUFFER, stream.data.subarray(0, stream.count * stream.size * stride), gl.DYNAMIC_DRAW);
    }
    for (const b of state.sites) if (b.hp>0 && onScreen(b)){
      const plan=entranceYard(b,state.ages[b.side]);
      if(plan){
        const size=b.kind==="v"?1.28:1;
        contact(b,(plan[2]*.72+11)*size,false,(plan[3]*.72+11)*size,-.53);
      }else contact(b,"123t".includes(b.kind)?31:60);
    }
    for(const ruin of gates) contact({x:ruin.pos[0], y:ruin.pos[1]}, 59, false, 39, -.39);
    for (const n of visibleNodes) contact(n, 20 + 6 * harvestStage(n.remaining, n.max));
    for (const [x, y] of state.groves) contact({ x, y }, 62);
    if(scale>=.85) drawTravelMarks(shade,impressions,steps,tick+(active()?elapsed*10:0),onScreen,wind>=0 && !quietFire());
    for(const mark of shellMarks){
      const a=battleAge(mark);
      if(a<0 || a>=mark.life || !onScreen(mark) || !inSight(mark.x,mark.y)) continue;
      groundPatch(shade,mark.x,mark.y,mark.radius,Math.min(1,(mark.life-a)/5),6);
    }
    if(shade.spill?.vertices.length) pools.upload(shade.spill,true);
    contacts.upload(shade, true);
    gl.clearColor(0.14, 0.16, 0.128, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    // Refresh from full shading after a long pan or on the first stationary
    // frame. Depth and water always come from the current view.
    const reuse = anchor && !settle && Math.max(Math.abs(dx), Math.abs(dy)) <= .25;
    const capture = compatible && !reuse && Math.max(canvas.width, canvas.height) <= maxTexture &&
      canvas.width * canvas.height <= 3840 * 2160;
    if (capture) gl.uniform4f(uniforms.groundCache, -1, 0, 0, 0);
    if (reuse) {
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, land);
      gl.uniform4f(uniforms.groundCache, 1 / canvas.width, 1 / canvas.height, dx, dy);
    }
    ground.draw(0);
    if (reuse) {
      gl.uniform4f(uniforms.groundCache, 0, 0, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, cloth);
      gl.activeTexture(gl.TEXTURE0);
    } else if (capture) {
      gl.uniform4f(uniforms.groundCache, 0, 0, 0, 0);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, land);
      gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, canvas.width, canvas.height, 0);
      gl.bindTexture(gl.TEXTURE_2D, cloth);
      gl.activeTexture(gl.TEXTURE0);
      // Water and gravel use zero alpha only in the snapshot. Restore
      // the opaque ground before blending any contact or projected shadows.
      gl.colorMask(false, false, false, true);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.colorMask(true, true, true, true);
      anchor = { x: cx, y: cy };
    }
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (precipitation || fall || frost) ground.draw(4);
    clearings.draw(3);
    paths.draw(3);
    const event = state.info.outlook;
    if (event?.phase === "Active") {
      const kind = ["Meteorite", "Flood", "Ice", "Drought"].indexOf(event.event) + 1;
      if (kind) {
        gl.uniform4f(uniforms.hazard, ...(event.zone || [leftEdge + W/2, topEdge + H/2, W/2, H/2]));
        gl.uniform2f(uniforms.eventClock, kind, eventAge(event));
        ground.draw(7);
      }
    }
    // Keep elevated planks out of the ground snapshot. They receive
    // character and rail shadows and write depth before the actors.
    if (!state.size) {
      gl.enable(gl.DEPTH_TEST);
      planks.draw(5);
      if (spanKey) pontoonBase.draw(6);
      gl.disable(gl.DEPTH_TEST);
    }
    contacts.draw(3);
    beginShadows();
    // Both shadow programs use the same solar angle, even for still crowds.
    cast(wind, front, shadowAxis, height);
    rails.draw(2);
    if (spanKey) ropes.draw(2);
    wild.draw(2);
    deposits.draw(2);
    if (showGate) gateway.draw(2);
    drawBuildings(2);
    dynamic.draw(2);
    if (stream?.count) castBodies(wind, null, shadowAxis);
    drawBodies(2);
    finishShadows(front, wind < 0);
    gl.useProgram(program);
    if(shade.spill?.vertices.length){
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ZERO,gl.ONE);
      pools.draw(8);
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    rails.draw(1);
    if (spanKey) ropes.draw(1);
    wild.draw(1);
    deposits.draw(1);
    if (showGate) gateway.draw(1);
    if (!far) verges.draw(1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,detailMap);
    drawBuildings(1);
    dynamic.draw(1);
    drawScreenedWorkers();
    drawBodies(1);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    return canvas;
  }
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    renderer = null;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    renderer = tryRenderer();
  });
  return { render, vents, steps, emitters };
}
function tryRenderer() {
  try {
    return createRenderer();
  } catch (error) {
    console.warn("Using flat terrain", error);
    return null;
  }
}
let renderer = tryRenderer();
