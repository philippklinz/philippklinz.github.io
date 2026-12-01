// MESSENGER/MDIS stereo relief and low-incidence reflectance, in the same
// body-fixed coordinates. tools/mercury_atlas.mjs lays out the numeric map.
const mercuryTerrain=`
uniform sampler2D mdis;
uniform vec2 spin;
const float metres=2439400.,low=-.0024,high=.0020;
vec3 body(vec3 p){return vec3(spin.x*p.x-spin.y*p.z,p.y,spin.y*p.x+spin.x*p.z);}
vec2 lonLat(vec3 p){return vec2(atan(p.x,p.z),atan(p.y,length(p.xz)))*(180./pi);}
vec2 atlas(vec2 ll){
  float lon=mod(ll.x,360.),lat=ll.y;
  vec2 local=vec2(lon-50.,36.-lat)/16.;
  if(all(greaterThanEqual(local,vec2(0.))) && all(lessThanEqual(local,vec2(1.))))
    return (vec2(0.,512.)+clamp(local*1024.,.5,1023.5))/vec2(2048.,1536.);
  return clamp(vec2(lon/360.,.5-lat/180.)*vec2(1024.,512.),vec2(.5),vec2(1023.5,511.5))/vec2(2048.,1536.);
}
float heightAt(vec3 p){return (dot(texture2D(mdis,atlas(lonLat(p))).rg,vec2(65280.,255.))-6000.)/metres;}
float chord(float h,float level){return sqrt(max(0.,(level-h)*(2.+level+h)));}
// Search only the narrow topographic shell. Near the limb the first raised
// rim along the ray, not a circle or a painted normal, masks the photosphere.
float surfaceHit(vec3 o,vec3 d,float px,out float hit){
  float base,h,mid;planetRay(o,d,base,h,mid);hit=base;
  if(mid<=0. || h>high)return 0.;
  if(h<-.02){
    for(int i=0;i<2;i++)hit=mid-chord(h,heightAt(o+hit*d));
    return 1.;
  }
  float outer=chord(h,high),a=mid-outer,b=mid+(h>low?outer:-chord(h,low));
  float steps=clamp(ceil((b-a)/.0028),5.,36.),ds=(b-a)/steps;
  float best=1.,lo=a,hi=a,aa=max(.000003,px*mid);
  bool crossed=false;
  for(int j=1;j<=36;j++){
    float t=a+float(j)*ds;vec3 p=o+t*d;
    float gap=length(p)-1.-heightAt(p);
    if(gap<best){best=gap;hit=t;}
    if(!crossed && gap<=0.){lo=t-ds;hi=t;crossed=true;}
    if(gap< -aa || float(j)>=steps)break;
  }
  if(crossed){
    for(int j=0;j<4;j++){
      float t=.5*(lo+hi);vec3 p=o+t*d;
      if(length(p)-1.>heightAt(p))lo=t;else hi=t;
    }
    hit=.5*(lo+hi);
    // Opaque once inside the true minimum-radius sphere.
    if(h<low)return 1.;
  }
  return 1.-smoothstep(-aa,aa,best);
}
`;
export const mercuryMeterFragment=mercuryTerrain+`
float covered(vec3 o,vec3 dir,float footprint){
  float t;return surfaceHit(o,normalize(dir),footprint,t);
}
// Integrate vertical chords of the photosphere against the rendered skyline.
// A few isolated point samples can miss a thin sliver, then jump in brightness.
// The open length of each chord also gives its centre of light.
vec3 visibleDisk(vec3 o,vec3 s,vec3 up){
  vec3 side=cross(s,up),vertical=solarRadius*up;
  const int strips=15;
  vec3 sum=vec3(0.);
  for(int j=0;j<strips;j++){
    float angle=(float(j)+.5)*pi/float(strips),x=cos(angle),top=sin(angle);
    vec3 column=s+solarRadius*x*side;
    float fine=solarRadius*.003,cut=-top;
    if(covered(o,column+top*vertical,fine)>=.5)continue;
    if(covered(o,column-top*vertical,fine)>=.5){
      float lo=-top,hi=top;
      for(int k=0;k<6;k++){
        float y=.5*(lo+hi);
        if(covered(o,column+y*vertical,fine)>=.5)lo=y;else hi=y;
      }
      cut=mix(lo,hi,covered(o,column+.5*(lo+hi)*vertical,.5*(hi-lo)*solarRadius));
    }
    // dx = sin(angle) d(angle); divide by pi for fractions of disk area.
    float area=(top-cut)*top/float(strips);
    sum+=area*vec3(1.,.5*(top+cut),x);
  }
  return sum;
}
void main(){
  vec3 o=body(eye),s=body(sol);float t,h,mid;
  planetRay(o,s,t,h,mid);
  float margin=length(o)*solarRadius;
  vec3 disk=vec3(1.,0.,0.);
  if(mid>0. && h<high+margin){
    disk=vec3(0.);
    if(h>low-margin)disk=visibleDisk(o,s,normalize(o+mid*s));
  }
  // Full sunlight at 0.3871 AU is ~6.7 times as strong as at 1 AU.
  // The stars fade out at 0.20 of full 1-AU sunlight (~3% of this disk).
  float flux=clamp(disk.x,0.,1.),radiusRatio=solarRadius/.00465;
  float stars=1.-sqrt(smoothstep(0.,.20,flux*radiusRatio*radiusRatio));
  // RGBA8: compand the small slivers, then store the night-sky gain and the
  // visible photocentre in solar radii (up, sideways; 128 is exactly zero).
  vec2 centre=disk.yz/max(flux,1.e-8);
  gl_FragColor=vec4(sqrt(flux),stars,(128.+127.*centre)/255.);
}`;
export const mercuryFragment=mercuryTerrain+`
uniform sampler2D loi,starMeter;
float reflectance(vec2 ll){
  float v=texture2D(loi,vec2(.5+ll.x/360.,clamp(.75+ll.y/360.,.50025,.99975))).r;
  vec2 tile=(ll-vec2(42.,20.))/vec2(32.,16.),edge=min(tile,1.-tile);
  if(min(edge.x,edge.y)>0.)
    v=mix(v,texture2D(loi,vec2(tile.x,.5*tile.y)).r,smoothstep(0.,.045,min(edge.x,edge.y)));
  return v;
}
vec3 lensGlare(vec3 ray,vec4 meter){
  float radius=meter.r,flux=radius*radius;
  if(radius==0. || length(ray-sol)>40.*solarRadius)return vec3(0.);
  vec3 source=sol;
  float vertical=0.;
  if(radius<1.){
    vec3 up=normalize(eye-dot(eye,sol)*sol);
    vec2 centre=(255.*meter.ba-128.)/127.;
    source=normalize(sol+solarRadius*(centre.x*up+centre.y*cross(sol,up)));
    vertical=dot(ray-source,up)/solarRadius;
  }
  float d=length(ray-source)/solarRadius;
  // The first sliver reaches a camera exposed for the stars. Let its bright
  // core spread along the rim, then settle as the crescent grows. No history:
  // pausing or seeking gives the same exposure as flying through this point.
  float glint=(1.-exp(-80.*flux))*exp(-5.*flux);
  float wide=.20+.80*sqrt(radius),high=.16+.84*radius;
  float core=exp(-.90*(d*d/(wide*wide)+vertical*vertical*(1./(high*high)-1./(wide*wide))));
  float inner=exp(-1.10*d),wing=exp(-.28*d);
  return (.84*flux+1.36*glint)*(vec3(1.,.99,.96)*(1.02*core+.23*inner)
                                   +vec3(1.,.86,.66)*(.28*inner+.077*wing));
}
void main(){
  vec2 screen=(2.*gl_FragCoord.xy-viewport)/viewport.y;
  vec3 ray=normalize(camera*vec3(screen*lens,1.)),o=body(eye),d=body(ray),light=body(sol);
  float pixel=2.*lens/viewport.y*pow(max(.1,dot(ray,camera[2])),1.5),sd=length(ray-sol);
  vec4 meter=texture2D(starMeter,vec2(.5));
  float hit;
  float land=surfaceHit(o,d,.55*pixel,hit);
  vec3 col=vec3(.004,.005,.008)+meter.g*exposedStars(ray,pixel,0.,vec3(0.));
  float disk=1.-smoothstep(solarRadius-.5*pixel,solarRadius+.5*pixel,sd);
  float r=min(1.,sd/solarRadius),photosphere=.91+.09*sqrt(1.-r*r);
  col=mix(col,vec3(1.,.992,.959)*photosphere,disk);
  if(land>0.){
    vec3 p=o+hit*d,n=normalize(p);vec2 ll=lonLat(p),uv=atlas(ll);
    vec3 data=texture2D(mdis,uv).rgb,slopes=texture2D(mdis,uv+vec2(.5,0.)).rgb;
    vec3 east=normalize(vec3(p.z,0.,-p.x)+vec3(1.e-9,0.,0.)),north=cross(n,east);
    vec3 normal=normalize(n-east*(slopes.r-.5)-north*(slopes.g-.5));
    float along=dot(east,light),outward=dot(normalize(p.xz+vec2(1.e-9,0.)),light.xz);
    float skyline=.5*(along>0.?data.b:slopes.b)-.15;
    float lit=smoothstep(-solarRadius,solarRadius,outward-abs(along)*skyline);
    float i=max(0.,dot(normal,light)),e=max(.015,dot(normal,-d));
    float direct=.44*i+.95*i/(.035+i+e);
    vec2 grit=n.xz*2300.+n.y*vec2(1599.,-2141.);
    float graininess=.07*noise(grit)+.035*noise(grit*4.3);
    float regolith=(.073+.74*pow(reflectance(ll),1.25))*(1.+graininess);
    // A little photographic lift keeps the night ground legible. The large
    // soft-edged ground shadows come from the finite Sun and terrain skyline.
    float fill=(.004+.028*smoothstep(-.55,.09,dot(n,light)))*clamp(1.+2.8*dot(normal-n,light)-.8*max(0.,skyline),.48,1.42);
    vec3 rock=pow(vec3(1.,.945,.879)*regolith*(fill+1.44*lit*direct),vec3(1./2.2));
    col=mix(col,rock,land);
  }
  // Scattering happens in the optics, so it can spill across the foreground rim.
  col+=lensGlare(ray,meter);
  gl_FragColor=vec4(col+(hash(gl_FragCoord.xy)-.5)/255.,1.);
}`;
