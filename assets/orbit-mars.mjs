// Viking reflectance and MOLA geometry stay in the same rotating body frame.
// The atlas layout and the two equinoctial terrain skylines are baked by
// tools/mars_relief.mjs; the Sun, camera and terrain intersections remain live.
const marsTerrain=`
uniform sampler2D mola;
uniform vec2 spin; // cos,sin of the planet's advance since solar contact
const float metres=3396190.;
vec3 body(vec3 p){return vec3(spin.x*p.x-spin.y*p.z,p.y,spin.y*p.x+spin.x*p.z);}
vec2 lonLat(vec3 p){return vec2(atan(p.x,p.z),atan(p.y,length(p.xz)));}
vec2 atlas(vec2 ll){
  vec2 deg=ll*(180./pi);deg.x=mod(deg.x,360.);
  vec2 loc=(vec2(deg.x,35.-deg.y)-vec2(202.,0.))/vec2(44.,34.);
  if(all(greaterThanEqual(loc,vec2(0.))) && all(lessThanEqual(loc,vec2(1.))))
    return (vec2(0.,512.)+clamp(loc*1024.,.5,1023.5))/vec2(2048.,1536.);
  return clamp(vec2(deg.x/360.,.5-deg.y/180.)*vec2(1024.,512.),vec2(.5),vec2(1023.5,511.5))/vec2(2048.,1536.);
}
float elevation(vec3 p){
  vec2 rg=texture2D(mola,atlas(lonLat(p))).rg;
  return (dot(rg,vec2(65280.,255.))-10000.)/metres;
}
float halfChord(float h,float radius,float dd){
  return sqrt(max(0.,(radius-h)*(2.+radius+h)/dd));
}
float gapAt(vec3 p,vec3 scale){return (length(p*scale)-1.)-elevation(p);}
float dustDepth(float h,float mid){
  if(mid<=0.)return 0.;
  float alt=max(h,0.);
  return 2.6*exp(-alt/.0032)+.44*exp(-alt/.0066);
}
float directThrough(float tau){return exp(-.20*tau);}

// Intersect the actual height field, including terrain *above* the smooth
// limb. Only grazing rays need to search for a crest along a curved horizon.
float marsHit(vec3 o,vec3 d,vec3 scale,float h,float mid,float aa,out float hit){
  hit=mid;
  if(mid<=0. || h>.0066)return 0.;
  float dd=dot(d*scale,d*scale);
  if(h<-.065){
    hit=mid-halfChord(h,0.,dd);
    for(int i=0;i<3;i++)hit=mid-halfChord(h,elevation(o+hit*d),dd);
    return 1.;
  }
  float outer=halfChord(h,.0066,dd);
  float a=mid-outer,b=mid+(h>-.0026?outer:-halfChord(h,-.0026,dd));
  float count=clamp(ceil((b-a)/.004),4.,40.), stepT=(b-a)/count;
  float lo=a,hi=a,best=.1;
  bool crossed=false;
  for(int j=1;j<=40;j++){
    float t=a+float(j)*stepT,g=gapAt(o+t*d,scale);
    if(g<best){best=g;hit=t;}
    if(!crossed && g<=0.){lo=t-stepT;hi=t;crossed=true;}
    if(g< -aa || float(j)>=count)break;
  }
  if(crossed){
    for(int i=0;i<4;i++){
      float t=.5*(lo+hi);
      if(gapAt(o+t*d,scale)>0.)lo=t;else hi=t;
    }
    hit=.5*(lo+hi);
  }
  return 1.-smoothstep(-aa,aa,best);
}
`;
export const marsMeterFragment=marsTerrain+`
void main(){
  vec3 o=body(eye),s=body(sol),scale=vec3(1.,1./polar,1.);
  float t,h,mid;planetRay(o,s,t,h,mid);
  // R: fraction of the photosphere in sight. G: direct flux after dust.
  float margin=length(o*scale)*solarRadius;
  vec2 light=vec2(1.,directThrough(dustDepth(h,mid)));
  if(mid>0. && h<.0066+margin){
    light=vec2(0.);
    if(h>-.0026-margin){
      // Equal-area samples across the disk, fixed between frames. Filter
      // each small footprint at the ridge instead of counting hard hits.
      vec3 up=normalize((o+mid*s)*scale*scale),side=normalize(cross(s,up));
      const int samples=40;
      for(int i=0;i<samples;i++){
        float r=sqrt((float(i)+.5)/float(samples)),a=float(i)*2.39996323;
        vec3 dir=normalize(s+solarRadius*r*(cos(a)*up+sin(a)*side));
        float rh,rm,hit;planetRay(o,dir,t,rh,rm);
        float footprint=solarRadius*rm*min(inversesqrt(float(samples)),1.-r);
        float open=1.-marsHit(o,dir,scale,rh,rm,footprint,hit);
        light+=open*vec2(1.,directThrough(dustDepth(rh,rm)));
      }
      light/=float(samples);
    }
  }
  gl_FragColor=vec4(light,0.,1.);
}`;

export const marsFragment=marsTerrain+`
uniform sampler2D viking,starMeter;
void main(){
  vec2 screen=(2.*gl_FragCoord.xy-viewport)/viewport.y;
  vec3 ray=normalize(camera*vec3(screen*lens,1.));
  vec3 o=body(eye),d=body(ray),light=body(sol),scale=vec3(1.,1./polar,1.);
  float base,h,mid;planetRay(o,d,base,h,mid);
  float pixel=2.*lens/viewport.y,sd=length(ray-sol),hit;
  float land=marsHit(o,d,scale,h,mid,max(.000006,.56*pixel*mid),hit);
  vec3 tangent=normalize(o+mid*d);
  float sunward=smoothstep(-.18,.08,dot(tangent,light)),tau=dustDepth(h,mid);
  float haze=(1.-exp(-tau))*sunward;
  // Dust catches ochre light along the tangent. Forward scattering gives
  // the immediate neighbourhood of the Sun a cooler, almost pearl core.
  vec3 dustTint=mix(vec3(.86,.47,.222),vec3(.72,.79,.86),.83*exp(-17.*sd));
  vec3 air=cinematicView>.5?dustTint:reflected(dustTint,.20);
  vec2 meter=texture2D(starMeter,vec2(.5)).rg;
  vec3 sky=exposedSky(meter.g,dot(ray,sol));
  vec3 col=mix(sky,air,haze);
  float disk=1.-smoothstep(solarRadius-.5*pixel,solarRadius+.5*pixel,sd);
  col+=disk*vec3(1.,.992,.96)*directThrough(tau);
  float edge=max(0.,sd/solarRadius-1.); // apparent solar radii outside the disk
  // A cool forward-scattering aureole in the dusty limb; a tighter pearl
  // bloom around the disk from light that actually reaches the optics.
  col+=vec3(.44,.69,1.)*(.36*haze*meter.r*exp(-edge/6.));
  col+=vec3(.79,.90,1.)*meter.g*(.46*exp(-edge/.95)+.14*exp(-edge/3.8)+.035*exp(-edge/10.));
  if(land>0.){
    vec3 p=o+hit*d,n=normalize(p*scale*scale);
    vec2 ll=lonLat(p),uv=atlas(ll);
    vec3 terrain=texture2D(mola,uv+vec2(.5,0.)).rgb;
    vec3 east=normalize(vec3(p.z,0.,-p.x)),north=cross(n,east);
    vec3 normal=normalize(n-east*(terrain.r-.5)-north*(terrain.g-.5));
    float along=dot(east,light),horizontal=dot(normalize(p.xz),light.xz);
    float skyline=(along>=0.?texture2D(mola,uv).b:terrain.b)*.50-.12;
    float clearance=horizontal-abs(along)*skyline;
    float lit=smoothstep(-solarRadius,solarRadius,clearance);
    float incidence=max(dot(normal,light),0.),emission=max(dot(normal,-d),0.),mu=dot(n,light);
    vec2 region=(vec2(mod(ll.x*180./pi,360.),ll.y*180./pi)-vec2(202.,1.))/vec2(44.,34.);
    vec2 margin=min(region,1.-region);
    vec3 photo=texture2D(viking,vec2(.5+ll.x/(2.*pi),.75+.5*ll.y/pi)).rgb;
    if(min(margin.x,margin.y)>0.)
      photo=mix(photo,texture2D(viking,vec2(region.x,.5*region.y)).rgb,smoothstep(0.,.04,min(margin.x,margin.y)));
    float value=dot(photo,vec3(.38,.47,.15));
    vec3 dust=mix(vec3(.29,.194,.151),vec3(.99,.756,.50),smoothstep(.10,.60,value));
    vec3 soil=mix(dust,photo*vec3(1.22,1.30,1.23),.30);
    // Particulate soil stays legible at grazing incidence and emission.
    // Equatorial terrain skylines attenuate only the direct solar term.
    float reflectance=.74*sqrt(incidence)/(1.+.65*incidence)+.55*incidence/(.07+incidence+emission);
    float skyGrade=clamp(1.+1.9*dot(normal-n,light)-1.4*max(0.,skyline),.50,1.30);
    vec3 face;
    if(cinematicView>.5){
      vec3 fill=mix(vec3(.068,.086,.117),vec3(.29,.30,.34),smoothstep(-.48,.065,mu));
      face=cinematicColour(soil*(fill*skyGrade+vec3(1.72,1.52,1.26)*reflectance*lit));
    }else face=reflected(soil,vec3(.95,.70,.53)*duskLight(mu)*skyGrade+vec3(1.,.90,.80)*reflectance*lit);
    // Only the foreground column of dust veils the terrain. Its density
    // falls with elevation: the high, dark shield breaks the low bright band.
    float level=length(p*scale)-1.,v=dot(n,-d);
    float column=.077*exp(-max(-.0025,level)/.0028)/max(.046,.4*v+sqrt(.36*v*v+.0032));
    float airlight=smoothstep(-.13,.055,mu)*(.48+.52*exp(-3.7*sd));
    col=mix(col,mix(face,air*airlight,1.-exp(-column)),land);
  }
  gl_FragColor=vec4(col+(hash(gl_FragCoord.xy)-.5)/255.,1.);
}`;
