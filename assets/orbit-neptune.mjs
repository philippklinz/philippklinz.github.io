// Eight different patches of wind-combed ice. Bake column density once so
// even the fine, foreshortened filaments can be mip-filtered at the limb.
// The stamp is mapped in planet coordinates, not pasted onto the screen.
const rows=8;
export function iceBankMap(){
  const size=1024, strip=size/rows, pixels=new Uint8Array(size*size);
  let state=19489;
  const random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
  const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  function variation(count){
    const values=Array.from({length:count+1},()=>random()-.5);
    return x=>{const t=x*count,i=Math.floor(t);return values[i]+(values[i+1]-values[i])*smooth(t-i);};
  }
  for(let bank=0;bank<rows;bank++){
    const sweep=variation(5), shear=variation(11), opening=variation(4);
    for(let j=0;j<12;j++){
      const start=j===0?.025:.03+.51*random(), end=j===0?.90:.55+.41*random();
      const offset=j===0?0:(random()-.5)*.51, width=.008+.017*random();
      const curl=variation(9), fray=variation(48), knots=variation(17), breaks=variation(6);
      for(let x=Math.floor(size*start);x<size*end;x++){
        const u=(x+.5)/size, tip=smooth((u-start)/.11)*smooth((end-u)/.09);
        const bend=.17*(sweep(u)-sweep(.78))+.062*(shear(u)-shear(.78));
        const y0=(.50+bend+offset*(1.+.92*opening(u))+.047*(curl(u)-curl(.78))+.013*fray(u))*strip;
        const w=strip*width*(.24+.76*tip)*(1.+.94*knots(u));
        let humidity=smooth((breaks(u)+.27)*2.8);
        if(j===0)humidity=Math.max(humidity,Math.exp(-((u-.78)**2)/.003));
        const gain=tip*(.12+.88*humidity)*(.71+.68*knots(u)+.41*fray(u));
        const lo=Math.max(0,Math.floor(y0-4*w)), hi=Math.min(strip-1,Math.ceil(y0+4*w));
        for(let y=lo;y<=hi;y++){
          const v=(y+.5-y0)/w;
          const density=Math.min(1,gain*(.78*Math.exp(-1.4*v*v)+.22*Math.exp(-.22*(v+.7)*(v+.7))));
          const k=(bank*strip+y)*size+x;pixels[k]+=(255-pixels[k])*density;
        }
      }
    }
  }
  return {size,pixels};
}

export const neptuneFragment=`
uniform sampler2D cirrus;
uniform vec2 weather, iceTip; // longitude advance at the equator + shear; crest lon/lat
uniform float iceHeight;      // relative to the opaque cloud deck

vec2 weatherUV(vec3 n){
  return vec2(atan(n.x,n.z)-weather.x-weather.y*n.y*n.y,asin(clamp(n.y,-1.,1.)));
}
vec3 cloudDeck(vec2 uv){
  vec2 arc=vec2(sin(uv.x),cos(uv.x))*cos(uv.y);
  float swell=noise(7.*arc+vec2(3.,9.)*uv.y);
  float belt=uv.y+.031*sin(3.*uv.x+uv.y)*cos(uv.y)+.043*swell;
  vec2 flow=vec2(dot(arc,vec2(12.,-8.)),33.*belt);
  float fold=noise(flow+vec2(2.*swell,0.));
  vec2 shear=vec2(flow.x+1.6*fold,flow.y+1.35*fold+.67*swell);
  float wisps=noise(shear*vec2(2.8,5.1)), lace=noise(shear*vec2(6.,14.)+2.5*wisps+12.);
  float bands=.24*sin(15.*belt+.8*sin(6.*belt))+.09*sin(39.*belt-1.8)+.53*fold;
  vec3 iceBlue=mix(vec3(.28,.44,.60),vec3(.64,.81,.84),clamp(.48+bands,0.,1.));
  return mix(iceBlue,vec3(.71,.81,.86),.27*smoothstep(.04,.44,.65*fold+.51*wisps+.21*lace));
}

// Patch centres follow latitude, with uneven spacing, waves, open lanes and
// staggered ends. Integral numbers of patches around each zone close the seam.
float bank(vec2 uv){
  float lon=uv.x-iceTip.x, lat=uv.y-iceTip.y;
  float bowed=lat-.012*sin(3.*lon+3.*lat)-.0037*sin(8.*lon-5.*lat);
  float zone=floor(bowed/.118+.5), seed=fract(zone*.618034);
  float across=bowed/.118-zone+.5+.12*sin(2.4*zone);
  float pieces=6.+floor(2.5*seed), along=lon*(pieces/(2.*pi))+.78+seed*1.7;
  float stamp=mod(mod(floor(along),pieces)+3.*zone,${rows}.);
  vec2 uv0=vec2(fract(along),clamp(across,0.,1.)), margins=min(uv0,1.-uv0);
  float cover=texture2D(cirrus,vec2(uv0.x,(stamp+uv0.y)/${rows}.)).r;
  return cover*smoothstep(0.,.023,min(margins.x,margins.y));
}

// Integrate *only* the thin ellipsoidal layer. In the foreground most rays
// cross its thickness almost normally. Near the limb sample the longer chord,
// including its far half if the opaque deck does not occult it.
void iceChord(vec3 o,vec3 d,vec3 light,float enter,float leave,float deckDepth,float ground,
             inout vec4 ice){
  float ds=(leave-enter)*.25;
  for(int i=0;i<4;i++){
    float t=enter+(float(i)+.5)*ds;
    vec3 p=o+t*d;
    float r=length(p);vec3 n=p/r;
    float cover=bank(weatherUV(n));
    float centre=.80+.25*cover;
    float level=(r-1.)/iceHeight, z=(level-centre)/.21;
    float edges=smoothstep(.58,.69,level)*(1.-smoothstep(1.10,1.30,level));
    float mass=ds/iceHeight*2.4*cover*exp(-z*z)*edges*(t>deckDepth?1.-ground:1.);
    // At altitude r the lower deck hides the Sun below this *local* horizon.
    float mu=dot(n,light), dip=sqrt(max(0.,1.-1./(r*r)));
    // At first light a grazing ray still crosses the haze above the main deck.
    float grazing=r*r*(1.-min(0.,mu)*min(0.,mu))-1.;
    float direct=smoothstep(-solarRadius,solarRadius,mu+dip)*(.27+.73*smoothstep(0.,1.6*iceHeight,grazing));
    // Keep first contact a faint glint. The white core emerges only in the
    // last quarter of the ice's height-dependent lead on the deck (mu = 0).
    direct*=mix(.10,1.,smoothstep(-.25*dip,0.,mu));
    // Clouds scatter daylight back towards the observer even when the Sun is
    // behind the camera. Their thin edges transmit the blue deck through ice.a.
    vec3 sunlit=mix(vec3(.89,.94,.98),vec3(.965,.978,.99),smoothstep(0.,.45,mu));
    float absorb=ice.a*(1.-exp(-mass));
    vec3 fill=mix(vec3(.092,.145,.206),vec3(.31,.39,.455),smoothstep(-.68,.04,mu));
    ice.rgb+=absorb*(cinematicView>.5?cinematicColour(mix(fill,sunlit,direct)):reflected(sunlit,duskLight(mu)+direct));ice.a-=absorb;
  }
}
vec3 methaneIce(vec3 col,vec3 o,vec3 d,vec3 light,float impact,float along,float t,float ground){
  float low=.58*iceHeight, high=1.30*iceHeight;
  if(impact>=high || along<=0.)return col;
  float dd=dot(d,d);
  float outer=sqrt((high-impact)*(2.+high+impact)/dd);
  float inner=sqrt(max(0.,(low-impact)*(2.+low+impact))/dd);
  vec4 ice=vec4(0.,0.,0.,1.);
  iceChord(o,d,light,along-outer,along-inner,t,ground,ice);
  if(ground<1.)iceChord(o,d,light,along+inner,along+outer,t,ground,ice);
  return ice.rgb+ice.a*col;
}
void main(){
  vec2 screen=(2.*gl_FragCoord.xy-viewport)/viewport.y;
  vec3 ray=normalize(camera*vec3(screen*lens,1.)), scale=vec3(1.,1./polar,1.);
  vec3 o=eye*scale,d=ray*scale,light=normalize(sol*scale);
  float t,h,along;planetRay(eye,ray,t,h,along);
  float pixel=2.*lens/viewport.y, aa=max(.00001,pixel*along);
  float ground=along>0.?1.-smoothstep(-.55*aa,.55*aa,h):0.;
  float sd=length(ray-sol), alt=max(h,0.);
  vec3 axis=normalize(o), radial=d-axis*dot(d,axis);
  float sunward=smoothstep(0.,.38,dot(radial,light)/max(.00001,length(radial)));
  float scatter=sunward*(.18+.82*exp(-5.5*sd));
  scatter*=smoothstep(-.06,.04,tangentSun(eye,ray,sol,polar));
  vec3 tint=vec3(.50,.77,.91),rim=cinematicView>.5?tint:reflected(tint,1.);
  vec3 col=exposedSky(directSun,dot(ray,sol))
          +rim*(.20*exp(-alt/.00135)+.033*exp(-alt/.005))*scatter;

  // Filter the measured, usually subpixel, disk over a pixel footprint.
  // The PSF carries flux proportional to disk *area*, even when unresolved.
  float px=pixel*pow(max(.1,dot(ray,camera[2])),1.5), r2=solarRadius*solarRadius;
  float var=.23*px*px+.25*r2;
  float core=.5*r2/var*exp(-.5*sd*sd/var);
  float wing=exp(-sd/(3.5*solarRadius));
  float point=1.-exp(-directSun*(9.5*core+.094*wing));
  col=mix(col,vec3(1.,.98,.94),point);
  if(ground>0.){
    vec3 n=normalize(o+t*d),normal=normalize(n*scale);
    float mu=dot(normal,sol), shadow=1.;
    if(mu>0.){
      // Cast from the deck towards the Sun: ice shadows follow the illumination.
      vec3 l=sol*scale;float b=dot(n,l);
      float s=iceHeight*(2.+iceHeight)/(b+sqrt(b*b+dot(l,l)*iceHeight*(2.+iceHeight)));
      shadow=exp(-.64*bank(weatherUV(normalize(n+s*l)))/max(.10,mu));
    }
    vec3 deck=cloudDeck(weatherUV(n)),face;
    if(cinematicView>.5){
      float dusk=smoothstep(-.84,.055,mu);
      face=cinematicColour(deck*(.090+.33*dusk+.20*dusk*dusk+.61*sqrt(max(mu,0.))*shadow)
                *mix(vec3(.53,.66,.85),vec3(.94,.985,1.),dusk));
    }else face=reflected(deck,duskLight(mu)+max(mu,0.)*shadow);
    col=mix(col,mix(face,rim,.29*scatter*exp(310.*min(h,0.))),ground);
  }
  col=methaneIce(col,o,d,light,h,along,t,ground);
  gl_FragColor=vec4(col+(hash(gl_FragCoord.xy)-.5)/255.,1.);
}`;
