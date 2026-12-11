import {celestialLightGLSL} from './orbit-sky.mjs';

// A periodic field of bright convective cells separated by narrow cool lanes.
// Bake it once on entering the solar orbit so the GPU can mip-filter the lanes
// even as they become much smaller than a pixel at the limb.
export function granuleMap() {
  const count=32, size=512, sites=new Float32Array(count*count*5);
  let seed=17389;
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<sites.length;i+=5){
    sites[i]=.12+.76*random();sites[i+1]=.12+.76*random();sites[i+2]=.66+.34*random();
    const phase=2*Math.PI*random();sites[i+3]=Math.cos(phase);sites[i+4]=Math.sin(phase);
  }
  const pixels=new Uint8Array(3*size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const px=(x+.5)*count/size, py=(y+.5)*count/size, ix=Math.floor(px), iy=Math.floor(py);
    let near=4, next=4, site=0;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const sx=ix+i, sy=iy+j, k=5*((sx&(count-1))+count*(sy&(count-1)));
      const dx=sx+sites[k]-px, dy=sy+sites[k+1]-py, d=dx*dx+dy*dy;
      if(d<near){next=near;near=d;site=k;}else if(d<next)next=d;
    }
    const lane=Math.min(1,(Math.sqrt(next)-Math.sqrt(near))*4.5);
    const dome=lane*(2-lane)*Math.max(0,1-.56*near), k=3*(y*size+x);
    pixels[k]=255*(.13+.87*sites[site+2]*dome);
    // Encode the cell's own turnover phase, weighted down to zero in its
    // lanes. Filtering averages unresolved cells in both space and phase.
    pixels[k+1]=128+126*dome*sites[site+3];pixels[k+2]=128+126*dome*sites[site+4];
  }
  return {size,pixels};
}

// A filtered observatory composite. The optically thick surface and limb use
// one ray/sphere pass; only the thin, emitting field lines need a second draw.
export const sunFragment=`
precision highp float;
uniform vec2 viewport;
uniform vec3 eye;
uniform mat3 camera,field;
uniform vec4 eruption; // apex altitude, foot half-separation, bundle width, activity
uniform float lens,time,age;
uniform sampler2D grain,cells;
${celestialLightGLSL}
const float tau=6.2831853;
float noise(vec2 p){
  vec2 f=fract(p);f=f*f*(3.-2.*f);
  return texture2D(grain,(floor(p)+.5+f)/256.).r-.5;
}
vec2 nearer(vec2 a,vec2 b){return dot(a,a)<dot(b,b)?a:b;}
float sunspot(vec2 q,float heat,float granule,float network,float flow){
  float r=length(q), az=atan(q.y,q.x);
  float irregular=r*(1.+.10*sin(3.*az+.5*r)+.067*sin(5.*az+1.8));
  float plage=(1.-smoothstep(1.1,3.1,r))*smoothstep(.72,1.3,r);
  heat+=plage*(.055+.28*network);
  if(irregular<1.55){
    // Sample a stretched, curling grain in polar coordinates: long radial
    // fibrils around the umbra, with bright heads where convection breaks in.
    float turn=az/tau+.049*r+.015*sin(3.*az+2.*r);
    float fibres=texture2D(cells,vec2(4.*turn,r*.19-time*.0016)).r;
    float pen=1.-smoothstep(.85,1.42,irregular+.23*(fibres-.5));
    heat=mix(heat,.20+.52*fibres+.11*granule,pen);
    float umbra=1.-smoothstep(.39,.64,irregular+.17*(fibres-.5));
    float bridge=1.-smoothstep(.032,.16,abs(q.x+.32*q.y+.32+.07*flow));
    heat=mix(heat,.068+.065*granule+.24*bridge,umbra);
  }
  return heat;
}
vec3 photosphere(vec3 n,float mu){
  vec2 uv=vec2(atan(n.x,n.z),asin(clamp(n.y,-1.,1.)))/tau;
  vec2 terrain=n.xz*36.+n.y*vec2(24.,53.);
  vec2 flow=vec2(noise(terrain+.048*time),noise(terrain.yx*1.3-.056*time+71.));
  vec2 eddy=vec2(noise(terrain*4.2+2.*flow+.11*time),noise(terrain.yx*3.7+flow-.095*time));
  vec3 cellsHere=texture2D(cells,uv*72.+.10*flow+.027*eddy).rgb;
  float phase=.60*time+5.*flow.y+1.2*eddy.x;
  float granule=cellsHere.r+.24*dot(2.*cellsHere.gb-1.,vec2(cos(phase),sin(phase)));
  float network=1.-texture2D(cells,uv*9.+.036*flow).r;
  float fine=texture2D(cells,uv*168.+.046*eddy).r;
  float heat=.25+.46*granule+.24*fine+.15*network+.28*flow.x+.18*eddy.y;
  vec3 region=n*field;
  if(region.z>.80 && abs(region.x)<.25 && region.y>-.15 && region.y<.58){
    // Both flare ribbons and the trailing group belong to this same piece
    // of surface as the camera travels overhead. Use the nearest umbra only.
    vec2 p=region.xy+.012*flow+.003*eddy;
    vec2 q=nearer((p-vec2(-.087,.009))/vec2(.038,.048),(p-vec2(.089,.014))/vec2(.029,.035));
    q=nearer(q,(p-vec2(.120,.063))/vec2(.012,.020));
    q=nearer(q,(p-vec2(-.068,.372))/vec2(.049,.046));
    q=nearer(q,(p-vec2(-.039,.405))/vec2(.024,.029));
    q=nearer(q,(p-vec2(.032,.434))/vec2(.019,.030));
    heat=sunspot(q,heat,granule,network,flow.x);
    vec2 foot=(region.xy-vec2(p.x<0.?-eruption.y:eruption.y,0.))/vec2(.016,.029);
    float ignition=p.x<0.?smoothstep(.3,3.5,age):smoothstep(2.,5.8,age);
    heat+=ignition*eruption.w*exp(-dot(foot,foot))*(.65+.43*granule);
  }else{
    // Scattered bipolar groups at low latitudes along the rest of the orbit.
    float longitude=7.*fract(uv.x+.5), sector=floor(longitude);
    vec2 p=vec2((fract(longitude)-.5-.14*sin(2.3*sector))*tau/7.,n.y-.22*sin(2.8*sector+.7));
    if(sector!=4. && dot(p,p)<.019){
      p+=.007*flow;p.x+=.36*p.y;
      vec2 q=nearer((p-vec2(.021,.010))/vec2(.026,.021),(p+vec2(.026,.006))/vec2(.016,.020));
      heat=sunspot(q,heat,granule,network,flow.x);
    }
  }
  heat*=.66+.34*sqrt(mu);
  vec3 copper=mix(vec3(.063,.016,.011),vec3(.83,.32,.054),smoothstep(.05,.63,heat));
  return mix(copper,vec3(1.,.91,.47),smoothstep(.48,1.13,heat));
}
void main(){
  vec2 screen=(2.*gl_FragCoord.xy-viewport)/viewport.y;
  vec3 ray=normalize(camera*vec3(screen*lens,1.));
  float along=-dot(eye,ray);vec3 tangent=eye+max(0.,along)*ray;
  float h=length(tangent)-1.,alt=max(0.,h),pixel=2.*lens/viewport.y;
  vec3 rim=tangent/max(length(tangent),1.e-6);
  vec2 limb=rim.xy*181.+rim.z*vec2(83.,-129.);
  float brush=noise(limb+2.*noise(limb*.24)+time*.024);
  float hair=exp(-alt/(.0020+.0045*(brush+.5)));
  float corona=.29*exp(-21.*alt)+.030*exp(-4.*alt);
  // The same inertial sky, seen through the solar exposure/filter.
  vec3 col=vec3(.014,.008,.011)+celestialLight(mix(.001,.15,cinematicView),0.)+vec3(.98,.24,.058)*corona+vec3(1.,.49,.105)*(.62*hair);
  vec3 siteOffset=rim-field[2];
  col+=vec3(.24,.029,.007)*exp(-13.*alt-14.*dot(siteOffset,siteOffset));
  if(along>0. && h<pixel*along){
    float depth=along-sqrt(max(0.,-h*(2.+h)));
    vec3 n=normalize(eye+depth*ray);
    float mu=clamp(-dot(ray,n),0.,1.);
    col=mix(col,photosphere(n,mu),1.-smoothstep(-pixel*along,pixel*along,h));
  }
  float dither=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  gl_FragColor=vec4(col+dither/255.,1.);
}`;

// Static topology: each mesh sample bounds a short, soft volume of plasma.
// Neighbours overlap along the field line, not across a screen-aligned arc.
export function prominenceMesh(){
  const vertices=[], indices=[], samples=64;
  const bands=[-.86,-.49,-.19,.16,.53,.88];
  let state=89211;
  const random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
  function line(lane,depth,phase,strength){
    for(const foot of [-1,1]){
      for(let i=0;i<samples;i++){
        const j=vertices.length/7, u=foot*(1+(i+.5)/samples);
        for(const along of [-1,1])for(const side of [-1,1])vertices.push(u,along,side,lane,depth,phase,strength);
        indices.push(j,j+1,j+2,j+2,j+1,j+3);
      }
    }
  }
  line(0,0,0,1); // the central thread reaches the camera at the encounter
  for(const band of bands){
    const depth=random()-.5;
    line(band,depth,random(),-.8);
    for(let i=0;i<5;i++)line(band+.21*(random()-.5),depth+.65*(random()-.5),random(),.46+.54*random());
  }
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices),spacing:1/samples};
}

export const prominenceVertex=`
precision highp float;
attribute vec3 point; // signed distance from the foot, axial and transverse edges
attribute vec4 strand; // magnetic sheet, depth, phase, emissivity (negative = sheath)
uniform vec2 viewport,fronts;
uniform vec3 eye;
uniform mat3 camera,field;
uniform vec4 eruption;
uniform float lens,age,spacing;
varying vec3 sight;
varying vec3 coreLight;
varying float sheathLight;
varying vec2 kernel;
const float pi=3.14159265;
float seed(float n){return fract(437.19*fract(n*.1031)*fract(n*.1193+.17));}
float flowNoise(float x,float channel){
  float k=floor(x)+floor(channel*1793.);
  return mix(seed(k),seed(k+1.),smoothstep(0.,1.,fract(x)));
}
vec3 fieldLine(float s){
  float a=pi*s, bow=sin(a), across=-cos(a), lane=strand.x, depth=strand.y;
  float h=eruption.x, span=eruption.y, w=eruption.z;
  float phase=strand.z, fray=smoothstep(.68,1.,phase);
  float curl=sin(3.4*a+2.*lane+.094*age)+.48*sin(7.*a+3.*depth-.16*age);
  float kink=.65*sin(8.6*a+8.*phase-.31*age)+.35*sin(13.*a+5.*lane+.19*age);
  vec2 xy=vec2(span*(across*(1.+.16*lane)+.075*depth),.022*(depth+.6*lane*across));
  xy+=bow*vec2((.27*h+.21*span)*(across+.78*lane)+w*(.77*lane*curl+.56*depth*kink+.63*across*across)
                 +fray*across*(.12*h+span),
               (.090*h+.019)*lane+.021*across+w*(1.05*depth+.69*lane*curl));
  float peak=h*(1.+lane*(lane<0.?.57:.24)+.11*depth-.37*fray);
  float altitude=peak*bow*(1.+.18*across+.083*lane*curl+.058*phase*kink);
  return field*vec3(xy,sqrt(max(.1,1.-dot(xy,xy)))+altitude);
}
void main(){
  float fromRight=step(0.,point.x), u=abs(point.x)-1., phase=strand.z;
  float front=mix(fronts.x,fronts.y,fromRight);
  float lag=.14*phase;
  float reach=clamp((front-lag)/(1.-lag-.12*phase),0.,1.);
  // The fronts overlap like brushes. Short sprays spill out of the feet and
  // stop part-way; every advancing end thins to a point, even after it stalls.
  float join=.51+.12*strand.y, fray=smoothstep(.68,1.,phase);
  float end=mix(join+.15*(1.-2.*fromRight),mix(.22,.78,fromRight),fray);
  float s=mix(fromRight,end,u*reach);
  vec3 centre=fieldLine(s), ray=centre-eye, view=ray*camera;
  if(view.z<=.001){gl_Position=vec4(0.,0.,2.,1.);return;}
  vec3 stepAlong=fieldLine(s+(end-fromRight)*reach*spacing)-centre;
  vec3 stepView=stepAlong*camera;
  vec2 tangent=stepView.xy-view.xy*stepView.z/view.z;
  float projected=length(tangent);
  vec2 axis=projected>1.e-7?tangent/projected:vec2(1.,0.);
  float veil=step(strand.w,0.), knot=sin(25.*s-.31*age+8.*phase);
  float tip=1.-smoothstep(.63,1.,u);
  float w=eruption.z*mix(.18+.22*phase,1.82,veil)*(.77+.23*knot)*(.20+.80*tip);
  w=min(w,.32*eruption.x); // a newborn strand cannot protrude above its rising tip
  float radius=min(.34*view.z,max(w,2.8*lens*length(ray)/viewport.y));
  float major=min(.48*view.z,max(radius,1.8*projected));
  // Each kernel is round end-on and elongated along a projected field line.
  // This remains a soft volume even where the camera actually enters the bundle.
  vec2 offset=point.y*major*axis+point.z*radius*vec2(-axis.y,axis.x);
  sight=ray+camera*vec3(offset,0.);
  view.xy+=offset;
  gl_Position=vec4(view.xy*vec2(viewport.y/viewport.x,1.)/lens,view.z-.0008,view.z);
  float density=tip*eruption.w*min(1.,w/radius)*smoothstep(.002,.035,view.z)*min(1.8,1.6*length(stepAlong)/major);
  // Temperature and travelling knots belong to the material sample. Evaluate
  // them here, not millions of times in overlapping fragments on approach.
  float flow=min(s,1.-s)-age*(.022+.009*phase);
  float knots=flowNoise(21.*flow,phase), wisps=flowNoise(49.*flow+.42*knots,phase+.37);
  float feet=abs(2.*s-1.);
  float heat=clamp(.31+.63*knots-.28*strand.x+.32*feet*feet,0.,1.);
  float light=1.23*density*abs(strand.w)*(.15+1.33*knots*(.50+.93*wisps));
  coreLight=light*(1.-veil)*mix(vec3(1.12,.17,.021),vec3(1.58,.98,.32),heat);
  sheathLight=light*mix(.70,.60,veil);
  kernel=point.yz;
}`;

export const prominenceFragment=`
precision highp float;
uniform vec3 eye;
varying vec3 sight;
varying vec3 coreLight;
varying float sheathLight;
varying vec2 kernel;
void main(){
  float rr=dot(kernel,kernel);
  if(rr>=1.)discard;
  // Exact segment/sphere occlusion, including roots just beyond the horizon.
  vec3 nearest=eye+sight*clamp(-dot(eye,sight)/max(dot(sight,sight),1.e-10),0.,1.);
  if(dot(nearest,nearest)<1.)discard;
  float halo=1.-rr, axial=1.-kernel.x*kernel.x, core=max(0.,1.-8.*kernel.y*kernel.y);
  vec3 light=vec3(.70,.065,.012)*sheathLight*halo*halo*halo
            +coreLight*core*core*core*axial*axial*axial;
  gl_FragColor=vec4(light/(1.+light),1.);
}`;
