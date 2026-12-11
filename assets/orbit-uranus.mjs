import { uranusSystem } from './orbit-flight.mjs';

// Visible-light composition: a quiet methane haze, a pale polar hood and
// narrow equatorial rings. Uses planetRay, noise and the sky of planetSpace.
export const uranusFragment=`
uniform float spin;
const float km=${uranusSystem.radius}.;

vec3 uranianClouds(vec3 n){
  float lat=asin(clamp(n.y,-1.,1.)), c=cos(spin),s=sin(spin);
  vec2 mer=mat2(c,s,-s,c)*n.xz;
  float flow=dot(mer,vec2(8.,-6.));
  float swell=noise(vec2(flow*.5,lat*11.));
  float zone=lat+.012*swell+.006*mer.x*mer.y;
  vec2 streak=vec2(flow+1.8*swell,zone*46.);
  float folds=noise(streak), wisps=noise(streak*vec2(2.4,3.8)+folds);
  float belt=.11*sin(16.*zone+.6*sin(8.*zone))+.046*sin(41.*zone)+.26*folds+.09*wisps;
  vec3 sea=mix(vec3(.46,.70,.72),vec3(.69,.85,.85),.5+belt);
  // The cap and its slightly brighter collar follow the rotating pole.
  float summer=sign(sol.y)*zone;
  float hood=smoothstep(.68,1.08,summer+.026*folds),collar=exp(-abs(summer-.73)*45.);
  return mix(sea,vec3(.81,.875,.84),.72*hood)+vec3(.036,.039,.037)*collar;
}

// Exact overlap of a narrow annulus with the projected pixel footprint in
// the radial direction. A one-kilometre ring must fade below pixel size,
// rather than become a solid one-pixel wire or blink as it crosses pixels.
float lane(float r,float w,float mid,float width,float tau,float elevation){
  float span=.5*(w+width)-abs(r-mid);
  return clamp(min(width,span)/w,0.,1.)*(1.-exp(-tau/elevation));
}
vec2 ringOpacity(vec3 p,vec3 ray,float beam){
  float r=length(p.xz);
  if(r<1.35 || r>2.08)return vec2(0.);
  vec2 dir=p.xz/r; r*=km;
  float elev=max(.00001,abs(ray.y)),slope=dot(ray.xz,dir)/elev;
  float w=max(.01,km*beam*sqrt(1.+slope*slope));
  // PDS Ring-Moon Systems Node: mean radii, widths and normal optical depths.
  // Epsilon's centreline is eccentric; it is widest at apoapsis.
  float a=dot(dir,vec2(.8,.6)), e=.00794;
  float solid=lane(r,w,41838.,1.53,.3,elev)+lane(r,w,42234.,2.28,.5,elev)
    +lane(r,w,42571.,2.33,.3,elev)+lane(r,w,44718.,8.46,.4,elev)
    +lane(r,w,45661.,9.49,.3,elev)+lane(r,w,47176.,1.6,.4,elev)
    +lane(r,w,47627.,2.15,.3,elev)+lane(r,w,48300.,4.6,.5,elev)
    +lane(r,w,50024.,2.3,.1,elev)+lane(r,w,51149.*(1.-e*e)/(1.+e*a),58.1-38.*a,1.3,elev);
  float zeta=(r-39600.)/1750.;
  float dust=.0045*exp(-zeta*zeta)+.0016*smoothstep(37400.,42400.,r)*(1.-smoothstep(47900.,51000.,r));
  return vec2(min(1.,solid),1.-exp(-dust/elev));
}
float transmission(vec2 opacity){return (1.-opacity.x)*(1.-opacity.y);}
float sunlightThroughRings(vec3 p,float footprint){
  // Direct light runs towards the same fixed Sun as the planet's terminator.
  if(abs(sol.y)<.00001)return 1.;
  float t=-p.y/sol.y;
  if(t<=0.)return 1.;
  return transmission(ringOpacity(p+t*sol,sol,footprint+2.*t*solarRadius));
}

void main(){
  vec2 screen=(2.*gl_FragCoord.xy-viewport)/viewport.y;
  vec3 ray=normalize(camera*vec3(screen*lens,1.));
  float pixel=2.*lens/viewport.y,sd=length(ray-sol);
  float t,h,along;planetRay(eye,ray,t,h,along);
  float aa=max(.00001,pixel*along),ground=along>0.?1.-smoothstep(-.5*aa,.5*aa,h):0.;
  float light=directSun*sunlightThroughRings(eye,0.);
  float px=pixel*pow(max(.1,dot(ray,camera[2])),1.5);
  vec3 col=exposedSky(light,dot(ray,sol));
  // A 0.0278-degree Sun: filter disk area into the optical spot, including
  // when the photosphere is smaller than one pixel in the wide ring reveal.
  float r2=solarRadius*solarRadius;
  float variance=.25*r2+.23*px*px,core=.5*r2/variance*exp(-.5*sd*sd/variance);
  vec3 scale=vec3(1.,1./polar,1.),axis=normalize(eye*scale),d=ray*scale;
  vec3 limb=d-axis*dot(d,axis);
  float litLimb=smoothstep(-.11,.41,dot(limb,normalize(sol*scale))/max(.00001,length(limb)));
  litLimb*=smoothstep(-.06,.04,tangentSun(eye,ray,sol,polar));
  vec3 tint=vec3(.50,.83,.85);
  vec3 mist=(cinematicView>.5?tint:reflected(tint,1.))*litLimb*(.50+.50*exp(-4.*sd));
  float alt=max(0.,h);
  col+=mist*(.42*exp(-alt/.0024)+.065*exp(-alt/.0075));
  if(ground>0.){
    vec3 p=eye+t*ray,n=normalize(p*scale),normal=normalize(n*scale);
    float mu=dot(normal,sol);
    float shadow=mu>0.?sunlightThroughRings(p,t*pixel):1.;
    vec3 deck=uranianClouds(n);
    vec3 face;
    if(cinematicView>.5){
      vec3 fill=mix(vec3(.049,.070,.095),vec3(.22,.32,.35),smoothstep(-.64,.06,mu));
      face=cinematicColour(deck*(fill+.79*sqrt(max(mu,0.))*smoothstep(-.04,.16,mu)*shadow));
    }else face=reflected(deck,duskLight(mu)+max(mu,0.)*shadow);
    face+=mist*(.25*exp(155.*min(h,0.))+.08*exp(27.*min(h,0.)));
    col=mix(col,face,ground);
  }
  if(abs(ray.y)>.00001){
    float tr=-eye.y/ray.y;
    if(tr>0. && (ground<1. || tr<t)){
      vec3 p=eye+tr*ray;
      vec2 layer=ringOpacity(p,ray,tr*pixel);
      if(layer.x+layer.y>.00001){
        float ht,hh,ha;planetRay(p,sol,ht,hh,ha);
        float penumbra=max(.0001,pixel*tr+solarRadius*max(0.,ha));
        float lit=ha>0.?smoothstep(-penumbra,penumbra,hh):1.;
        // Dark, neutral particles and forward-scattering fine dust. Composite
        // in linear light so the unoccupied part of each pixel stays clear.
        float forward=pow(max(0.,dot(ray,sol)),12.);
        float sameFace=step(0.,-ray.y*sol.y);
        float particles=lit*(mix(.16,.23,sameFace)+.11*forward);
        float scattered=lit*(.020+.54*forward);
        vec3 ringLight=cinematicView>.5?cinematicColour(sqrt(vec3(.94,.94,1.)*(particles+.004))):reflected(vec3(.94,.94,1.),particles);
        vec3 dust=cinematicView>.5?cinematicColour(sqrt(vec3(.86,.91,1.)*(scattered+.0007))):reflected(vec3(.86,.91,1.),scattered);
        vec3 rings=sqrt(col*col*transmission(layer)+ringLight*ringLight*layer.x
                         +dust*dust*layer.y*(1.-layer.x));
        col=mix(col,rings,tr<t?1.:1.-ground);
      }
    }
  }
  // The lens sees the *transmitted* flux. Filter it after both occultations
  // so an unresolved ring can dim the disk without attenuating it twice.
  col=mix(col,vec3(1.,.98,.93),1.-exp(-light*10.*core));
  col+=vec3(1.,.96,.86)*light*(.20*exp(-sd*610.)+.045*exp(-sd*80.));
  gl_FragColor=vec4(col+(hash(gl_FragCoord.xy)-.5)/255.,1.);
}`;
