// A periodic field of bright convective cells separated by narrow cool lanes.
// Bake it once on entering the solar orbit so the GPU can mip-filter the lanes
// even as they become much smaller than a pixel at the limb.
export function granuleMap() {
  const count=32, size=512, sites=new Float32Array(count*count*3);
  let seed=17389;
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<sites.length;i+=3){
    sites[i]=.12+.76*random();sites[i+1]=.12+.76*random();sites[i+2]=.76+.24*random();
  }
  const pixels=new Uint8Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const px=(x+.5)*count/size, py=(y+.5)*count/size, ix=Math.floor(px), iy=Math.floor(py);
    let near=4, next=4, heat=0;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const sx=ix+i, sy=iy+j, k=3*((sx&(count-1))+count*(sy&(count-1)));
      const dx=sx+sites[k]-px, dy=sy+sites[k+1]-py, d=dx*dx+dy*dy;
      if(d<near){next=near;near=d;heat=sites[k+2];}else if(d<next)next=d;
    }
    const lane=Math.min(1,(Math.sqrt(next)-Math.sqrt(near))*4.5);
    pixels[y*size+x]=255*(.12+.88*heat*lane*(2-lane)*(1-.20*near));
  }
  return {size,pixels};
}

// A filtered solar-observatory composite: attenuated photosphere, optically
// thin emitting plasma. All distances, including sampling intervals, are in
// solar radii. There is no screen-space collision or timed flash.
export const sunFragment=`
precision highp float;
uniform vec2 viewport;
uniform vec3 eye;
uniform mat3 camera,field;
uniform vec4 eruption; // apex altitude, half span, rope radius, emission
uniform float lens,time,age;
uniform sampler2D grain,cells;
const float tau=6.2831853;
float noise(vec2 p){
  vec2 f=fract(p);f=f*f*(3.-2.*f);
  return texture2D(grain,(floor(p)+.5+f)/256.).r-.5;
}
float spot(vec2 p,vec2 radii,float disturbance){
  vec2 q=p/radii;
  float r=length(q)+disturbance, az=atan(q.y,q.x);
  float penumbra=1.-smoothstep(.70,1.24,r);
  float hairs=.5+.5*sin(az*47.+4.*sin(az*11.)+5.*r);
  return (.20+.06*hairs)*penumbra+.52*(1.-smoothstep(.32,.58,r));
}
vec3 photosphere(vec3 n,float mu){
  vec2 uv=vec2(atan(n.x,n.z),asin(clamp(n.y,-1.,1.)))/tau;
  vec2 terrain=n.xz*28.+n.y*vec2(19.,43.);
  vec2 curl=vec2(noise(terrain+time*.018),noise(terrain.yx*1.7-time*.021+71.));
  vec2 tile=uv*128.+.15*curl;
  float cell=texture2D(cells,tile).r, lace=texture2D(cells,2.*tile.yx+.31*curl).r;
  float network=noise(terrain*3.+2.*curl), warmth=noise(terrain*.53+.7*curl);
  float light=(.51+.35*cell+.12*lace+.14*network+.09*warmth)*(.54+.46*mu);
  vec3 region=n*field;
  if(region.z>.93){
    float folds=.13*noise(terrain*10.)+.07*noise(terrain*24.);
    light*=1.-max(spot(region.xy-vec2(-.047,.006),vec2(.021,.014),folds),
                  spot(region.xy-vec2(.052,-.003),vec2(.011,.016),folds));
  }
  return vec3(1.08,.78,.49)*light+vec3(.12,.067,.035)*light*light;
}

// Integrate the part of the expanding flux rope between the eye and the
// opaque photosphere. A finite ray interval also works with the eye inside.
vec3 plasma(vec3 background,vec3 ray,float surfaceDepth){
  float height=eruption.x, span=eruption.y, width=eruption.z, glow=eruption.w;
  if(glow<.001)return background;
  float base=-.5*span*span+.38*height*smoothstep(13.,24.,age);
  vec3 o=eye*field-vec3(0.,0.,1.), d=ray*field;
  vec3 pad=vec3(3.5*width);
  vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),d))/max(abs(d),vec3(.00001));
  vec3 a=(vec3(-span,0.,base)-pad-o)*inv, b=(vec3(span,0.,height)+pad-o)*inv;
  vec3 lo=min(a,b),hi=max(a,b);
  float enter=max(0.,max(lo.x,max(lo.y,lo.z))),leave=min(surfaceDepth,min(hi.x,min(hi.y,hi.z)));
  if(enter>=leave)return background;
  float ds=(leave-enter)/32., trans=1.;
  vec3 p=o+(enter+.5*ds)*d, sum=vec3(0.);
  for(int i=0;i<32;i++){
    vec2 axes=vec2(span,height-base), v=vec2(p.x,p.z-base)/axes;
    float r=max(.001,length(v)); vec2 normal=v/r;
    float dist=(r-1.)/max(.001,length(normal/axes));
    vec2 q=vec2(dist/width,p.y/width-.65*normal.x*normal.y);
    float rr=dot(q,q);
    if(rr<12. && v.y>-.15){
      float arc=atan(normal.y,normal.x), drift=age*.13;
      // Shear a bundle of thin emitting sheets around the main axis. They
      // widen with the ejection; their texture travels along the field.
      vec2 shear=vec2(noise(vec2(arc*5.-drift,.5*drift+13.)),noise(vec2(arc*9.+drift,9.)));
      q+=normal.x*(.78*shear+.26*sin(vec2(7.,5.)*arc+shear));
      float twist=3.8*arc+1.1*sin(2.4*arc-age*.06)+.7*shear.x-age*.044;
      vec2 spiral=vec2(cos(twist),sin(twist)), braid=vec2(dot(q,spiral),dot(q,vec2(-spiral.y,spiral.x)));
      float wave=noise(vec2(arc*8.-drift,braid.y*2.2));
      float fibre=noise(vec2(arc*14.-drift,braid.x*12.+4.*wave));
      vec2 s=(braid-vec2(.57+.46*wave,.18))*vec2(3.,1.1);
      vec2 t=(braid+vec2(.59-.38*wave,.22))*vec2(3.8,1.4);
      float strands=(exp(-dot(s,s))+.77*exp(-dot(t,t)))*smoothstep(-.46,.28,fibre+.32*wave);
      float shreds=noise(vec2(arc*24.+2.*q.y-drift,q.x*8.+4.*shear.y));
      float veil=exp(-.9*rr)*(.30+.38*shreds)
               +.26*exp(-4.*(q.x+1.7)*(q.x+1.7)-.72*q.y*q.y)*(.6+shreds);
      float taper=smoothstep(-.15,.23,v.y);
      float alpha=1.-exp(-ds/width*glow*taper*(.64*veil+2.15*strands));
      vec3 radiance=mix(vec3(.77,.24,.10),vec3(1.28,.86,.53),clamp(.24+strands+.7*fibre,0.,1.));
      sum+=trans*alpha*radiance;trans*=1.-alpha;
    }
    p+=ds*d;
  }
  return sum+trans*background;
}
void main(){
  vec2 screen=(2.*gl_FragCoord.xy-viewport)/viewport.y;
  vec3 ray=normalize(camera*vec3(screen*lens,1.));
  float along=-dot(eye,ray);vec3 tangent=eye+along*ray;
  float h=length(tangent)-1.,alt=max(0.,h),pixel=2.*lens/viewport.y;
  vec3 rim=normalize(tangent);
  vec2 limb=rim.xy*181.+rim.z*vec2(83.,-129.);
  float brush=noise(limb+2.*noise(limb*.24)+time*.024);
  float hair=exp(-alt/(.0023+.0028*(brush+.5)));
  float corona=.18*exp(-24.*alt)+.031*exp(-4.*alt);
  vec3 col=vec3(.009,.012,.017)+vec3(1.,.49,.25)*(corona+.56*hair);
  float depth=100.;
  if(along>0. && h<pixel*along){
    depth=along-sqrt(max(0.,-h*(2.+h)));
    vec3 n=normalize(eye+depth*ray);
    float mu=clamp(-dot(ray,n),0.,1.);
    col=mix(col,photosphere(n,mu),1.-smoothstep(-pixel*along,pixel*along,h));
  }
  col=plasma(col,ray,depth);
  float dither=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  gl_FragColor=vec4(col+dither/255.,1.);
}`;
