// Camera, distant Sun, oblate-ray intersections and filtered noise come from
// the same planet space as the other flybys. This pass needs no surface map.
export const neptuneFragment=`
uniform mat3 iceFrame;
uniform vec2 iceLayer; // height above the deck, signed offset from the sunrise tangent
uniform vec2 wind;     // rotation of the weather relative to the fixed sunlight

vec3 weatherFrame(vec3 n){
  return vec3(wind.x*n.x-wind.y*n.z,n.y,wind.y*n.x+wind.x*n.z);
}

vec3 cloudDeck(vec3 n,float mu){
  vec3 fixedN=weatherFrame(n);
  float lat=asin(clamp(n.y,-1.,1.)), lon=atan(fixedN.x,fixedN.z);
  vec2 arc=fixedN.xz;
  float swell=noise(7.*arc+vec2(3.,9.)*lat);
  float belt=lat+.036*sin(3.*lon+lat)*cos(lat)+.050*swell;
  vec2 flow=vec2(dot(arc,vec2(12.,-8.)),33.*belt);
  float fold=noise(flow+vec2(2.*swell,0.));
  vec2 shear=vec2(flow.x+1.9*fold,flow.y+1.6*fold+.67*swell);
  float wisps=noise(shear*vec2(2.8,5.1));
  float lace=noise(shear*vec2(5.9,14.)+vec2(3.1*wisps,2.*wisps+12.));
  float grainlet=noise(shear*vec2(15.,36.)+3.*lace);
  float filaments=.52*wisps+.30*lace+.18*grainlet;
  float bands=.24*sin(15.*belt+.8*sin(6.*belt))+.09*sin(39.*belt-1.8)+.58*fold;
  float pearl=smoothstep(.08,.42,.65*fold+.75*filaments);
  vec3 iceBlue=mix(vec3(.25,.40,.59),vec3(.64,.81,.84),clamp(.49+bands,0.,1.));
  float threads=smoothstep(.04,.38,.60*lace+.40*grainlet);
  iceBlue=mix(iceBlue,vec3(.73,.83,.88),pearl*(.30+.48*threads));
  float dusk=smoothstep(-.84,.055,mu);
  return iceBlue*(.090+.33*dusk+.20*dusk*dusk+.61*sqrt(max(mu,0.)))
       *mix(vec3(.53,.66,.85),vec3(.94,.985,1.),dusk)*(1.+.16*filaments);
}

// Intersect a small, moving cloud volume rather than outlining a second
// planet-sized shell. Both its trailing fibres and its vertical edges taper.
vec3 methaneVeil(vec3 col,vec3 ray,vec3 scale,float deckDepth,float ground){
  vec3 o=weatherFrame(eye*scale)*iceFrame, d=weatherFrame(ray*scale)*iceFrame;
  vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),d))/max(abs(d),vec3(.00001));
  vec3 a=(vec3(-.14,iceLayer.y-.07,.972)-o)*inv, b=(vec3(.13,iceLayer.y+.07,1.008)-o)*inv;
  vec3 lo=min(a,b),hi=max(a,b);
  float enter=max(0.,max(lo.x,max(lo.y,lo.z))), leave=min(hi.x,min(hi.y,hi.z));
  if(ground>=1.)leave=min(leave,deckDepth);
  if(leave<=enter)return col;
  vec3 light=normalize(weatherFrame(sol*scale)*iceFrame);
  float ds=(leave-enter)/12., depth=enter+.5*ds, tau=0., litTau=0.;
  vec3 q=o+depth*d;
  for(int i=0;i<12;i++){
    float r=length(q), x=q.x;
    float envelope=1.-smoothstep(.016,.104,abs(x+.006));
    float spine=iceLayer.y+.10*x+.005*sin(48.*x)-.60*x*x;
    float v=(q.y-spine)/(.008+.014*envelope);
    float wave=noise(vec2(72.*x-time*.012,v*1.8+12.));
    float fibre=noise(vec2(153.*x,4.*v+wave));
    float crest=.00125*sin(42.*x)+.00048*wave;
    float z=(r-1.-iceLayer.x-crest-.00072*v)/(.00042+.00072*envelope);
    float core=v-.8*wave, tail=v+1.32+.7*sin(31.*x)+.8*wave;
    float ice=envelope*(exp(-1.7*core*core)+.72*exp(-4.*tail*tail))*
              exp(-z*z)*(.76+.48*wave+.42*fibre);
    // Distance of the light ray to the opaque deck, in unit-sphere space.
    // High ice can see the Sun while both the lower deck and the eye cannot.
    float mu=min(0.,dot(q,light));
    float lit=smoothstep(-.00065,.00065,dot(q,q)-mu*mu-1.);
    float density=ds*89.*ice*(depth>deckDepth?1.-ground:1.);
    tau+=density;litTau+=lit*density;
    q+=ds*d;depth+=ds;
  }
  vec3 ice=mix(vec3(.056,.097,.14),vec3(.88,.94,.98)*(.54+.49*exp(-3.5*length(ray-sol))),litTau/max(.00001,tau));
  return mix(col,ice,1.-exp(-tau));
}
void main(){
  vec2 screen=(2.*gl_FragCoord.xy-viewport)/viewport.y;
  vec3 ray=normalize(camera*vec3(screen*lens,1.)), scale=vec3(1.,1./polar,1.);
  float t,h,along;planetRay(eye,ray,t,h,along);
  float pixel=2.*lens/viewport.y, aa=max(.00001,pixel*along);
  float ground=along>0. ? 1.-smoothstep(-.55*aa,.55*aa,h) : 0.;
  float sd=length(ray-sol), alt=max(h,0.);
  vec3 axis=normalize(eye*scale), d=ray*scale, radial=d-axis*dot(d,axis);
  float sunward=smoothstep(0.,.38,dot(radial,normalize(sol*scale))/max(.00001,length(radial)));
  float scatter=sunward*(.18+.82*exp(-5.5*sd));
  float air=.20*exp(-alt/.00135)+.033*exp(-alt/.005);
  vec3 rim=vec3(.50,.77,.91);
  vec3 col=vec3(.009,.015,.025)+vec3(.68,.81,.96)*.71*starlight(ray,pixel)+rim*air*scatter;
  float disk=1.-smoothstep(solarRadius-.5*pixel,solarRadius+.5*pixel,sd);
  col=mix(col,vec3(1.,.972,.925),disk);
  if(ground>0.){
    vec3 n=normalize((eye+t*ray)*scale), normal=normalize(n*scale);
    vec3 face=cloudDeck(n,dot(normal,sol));
    col=mix(col,mix(face,rim,.29*scatter*exp(310.*min(h,0.))),ground);
  }
  if(along>0. && h<.009)col=methaneVeil(col,ray,scale,t,ground);
  // At 30 AU the solar disk is often subpixel. The small optical point spread
  // only appears when the Sun clears the deck; it never enlarges the disk.
  float edge=max(0.,sd-solarRadius), focus=edge/max(.00062,.70*pixel);
  col+=vec3(1.,.95,.83)*directSun*(.78*exp(-focus*focus)+.24*exp(-590.*edge)+.042*exp(-71.*edge));
  gl_FragColor=vec4(col+(hash(gl_FragCoord.xy)-.5)/255.,1.);
}`;
