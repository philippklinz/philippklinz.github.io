import { flightFrame, flights, neptuneSystem, diffuseExposure } from './orbit-flight.mjs';
import { composeBasis } from './orbit-look.mjs';
import { granuleMap, sunFragment, prominenceMesh, prominenceVertex, prominenceFragment } from './orbit-sun.mjs';
import { iceBankMap, neptuneFragment } from './orbit-neptune.mjs';
import { uranusFragment } from './orbit-uranus.mjs';
import { marsFragment, marsMeterFragment } from './orbit-mars.mjs';
import { mercuryFragment, mercuryMeterFragment } from './orbit-mercury.mjs';
import { createJovianView } from './orbit-jovian-view.mjs';
import { celestialLightGLSL, createCelestialSky } from './orbit-sky.mjs';
import { relativeSun } from './orbit-light.mjs';

// All bodies share one camera, one distant light, and distances in planet radii.
// Analytic ray intersections avoid polygon silhouettes even at very close range.
const vertex = `attribute vec2 point; void main(){ gl_Position=vec4(point,0.,1.); }`;
const planetSpace = `
precision highp float;
uniform vec2 viewport;
uniform vec3 eye, sol;
uniform mat3 camera;
uniform float lens, polar, solarRadius, directSun, time;
uniform sampler2D grain;
const float pi=3.14159265359;

float hash(vec2 p){
  vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z);
}
// Smooth interpolation between texels; the noise is attached to the cloud
// surface, not the display. Lower octaves bend the direction of the fine wisps.
float noise(vec2 p){
  vec2 f=fract(p); f=f*f*(3.-2.*f);
  return texture2D(grain,(floor(p)+.5+f)/256.).r-.5;
}
void planetRay(vec3 o,vec3 d,out float depth,out float altitude,out float tangent) {
  o.y/=polar; d.y/=polar;
  float dd=dot(d,d); tangent=-dot(o,d)/dd;
  // Atmospheres belong to the forward ray, not a second limb behind the eye.
  float impact=length(o+max(tangent,0.)*d);
  altitude=impact-1.;
  depth=tangent-sqrt(max(0.,(1.-impact)*(1.+impact))/dd);
}
${celestialLightGLSL}
`;
// Mercury measures the crescent behind its terrain; Venus has an analytic
// cloud limb. Both lenses take its equivalent radius and centre in disk units.
const crescentOptics = `
vec3 crescentGlare(vec3 ray,float radius,vec2 centre){
  float flux=radius*radius;
  if(radius==0. || length(ray-sol)>40.*solarRadius)return vec3(0.);
  vec3 source=sol;
  float vertical=0.;
  if(radius<1.){
    vec3 up=normalize(eye-dot(eye,sol)*sol);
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
`;
const fragment = planetSpace + crescentOptics + `
uniform vec4 moonA, moonB;
uniform float saturn,crescentOffset;
uniform bool venus;
uniform sampler2D photo;
const vec3 gold=vec3(1.,.709,.348);
vec2 curlUv(vec2 uv) {
  vec2 p=uv*vec2(1024.,2048.);
  float a=noise(p*.033), b=noise(p*.11+vec2(a*4.,13.));
  return p+vec2(5.*a+2.*b,6.*b+3.*a);
}
vec3 albedo(vec3 p){
  vec3 n=normalize(p);
  float lat=asin(clamp(n.y,-1.,1.)), lon=atan(n.x,n.z);
  vec2 uv=vec2(.5+lon/(2.*pi)-.24+time*.00010,.5+lat/pi);
  vec2 fil=curlUv(uv);
  float lace=.60*noise(fil*vec2(.83,2.6))+.28*noise(fil*vec2(2.3,5.)+9.)
             +.12*noise(fil*vec2(6.,11.)-5.);
  if(saturn<.5){
    // Cassini mosaic PIA07782; preserve geographical features and the GRS.
    vec3 c=texture2D(photo,uv).rgb;
    float grey=dot(c,vec3(.28,.57,.15));
    float crest=grey-dot(texture2D(photo,uv+vec2(.00055,-.00055)).rgb,vec3(.28,.57,.15));
    return clamp(mix(vec3(grey),c,1.22)*(1.+.23*lace)+.34*crest,0.,1.);
  }
  float jet=lat+.011*noise(fil*.021)+.003*noise(fil*.15);
  float bands=.45*sin(23.*jet+.6*sin(9.*jet))+.24*sin(52.*jet+1.2)
             +.16*sin(93.*jet-.7)+.08*sin(181.*jet);
  vec3 c=mix(vec3(.55,.435,.307),vec3(.93,.841,.665),.56+.44*bands);
  c=mix(c,vec3(.47,.56,.57),.50*smoothstep(.58,1.28,abs(lat)));
  return c*(1.+.053*lace);
}
float ringDensity(float r,float width) {
  float w=clamp(width,.0005,.014);
  float c=smoothstep(1.235-w,1.25+w,r)*(1.-smoothstep(1.515,1.535,r));
  float b=smoothstep(1.516,1.532,r)*(1.-smoothstep(1.943-w,1.951+w,r));
  float a=smoothstep(2.013-w,2.028+w,r)*(1.-smoothstep(2.263-w,2.271+w,r));
  float lanes=.72+.12*sin(92.*r+2.*sin(r*49.))+.08*sin(350.*r)*(1.-smoothstep(.003,.012,w))
    +.075*sin(1390.*r+3.*sin(131.*r))*(1.-smoothstep(.001,.004,w));
  float encke=smoothstep(.001,.005+w,abs(r-2.214));
  return max(0.,(.21*c+1.29*b+.75*a*encke)*lanes);
}
// Mean transmission along an optical path of depth x; the limit at x=0
// also covers equal solar and viewing elevations on opposite ring faces.
float meanTransmission(float x){
  return x<.01 ? 1.-.5*x : (1.-exp(-x))/x;
}
vec3 ringView(vec3 behind,vec3 ray,vec3 ring,float tau,float sunlight){
  float viewDepth=tau/max(.11,abs(ray.y)),sunDepth=tau/max(.001,abs(sol.y));
  float through=exp(-viewDepth),dense=smoothstep(.15,1.10,tau);
  vec3 ice=mix(vec3(.60,.55,.47),vec3(.86,.80,.69),dense);
  // Integrate single scattering through a particle layer. Reflected light
  // enters and leaves through the same face; transmitted light must cross it.
  float direct;
  if(-ray.y*sol.y>0.){
    direct=1.6*viewDepth*meanTransmission(viewDepth+sunDepth);
  }else{
    float forward=pow(max(0.,dot(ray,sol)),6.);
    direct=(.94+.55*(1.-dense)*forward)*viewDepth*exp(-min(viewDepth,sunDepth))
           *meanTransmission(abs(viewDepth-sunDepth));
  }
  // Weak fill from Saturn depends on the illuminated hemisphere seen by the
  // particles and the planet's apparent area. Gaps contribute no ring light.
  float planetPhase=.5+.5*dot(normalize(ring),sol);
  float opacity=1.-through;
  float fill=.18*planetPhase/dot(ring,ring);
  if(cinematicView>.5)return behind*through+cinematicColour(ice*(sunlight*direct+(.045+fill)*opacity));
  return behind*through+opacity*reflected(ice,sunlight*direct/max(.00001,opacity)+fill);
}
void satellite(vec4 body,vec3 tint,vec3 ray,float pixel,inout vec3 col,inout float depth){
  vec3 delta=body.xyz-eye;
  float t=dot(delta,ray);
  if(t<=0. || t>depth) return;
  vec3 side=ray*t-delta; float impact=length(side);
  float aa=t*pixel, mask=1.-smoothstep(body.w-aa*.55,body.w+aa*.55,impact);
  if(mask<=0.) return;
  float z=sqrt(max(0.,body.w*body.w-impact*impact)); vec3 n=normalize(side-ray*z);
  float hit,h,along; planetRay(body.xyz,sol,hit,h,along);
  float light=along>0. ? smoothstep(-.004,.004,h) : 1.;
  float bounce=.5*(.5+.5*dot(normalize(body.xyz),sol))*max(dot(n,normalize(-body.xyz)),0.)/dot(body.xyz,body.xyz);
  float direct=max(0.,dot(n,sol))*light;
  vec3 rock=cinematicView>.5?cinematicColour(tint*(.13+.21*max(dot(n,normalize(-body.xyz)),0.)+1.08*direct))
                              :reflected(tint,bounce+direct);
  col=mix(col,rock,mask); depth=t-z;
}
// In visible light Venus has a continuous ivory cloud deck. The stronger
// contrasts familiar from UV images are not features of this exposure.
vec3 venusClouds(vec3 n){
  float lon=atan(n.x,n.z)+time*.00008, lat=asin(clamp(n.y,-1.,1.));
  vec2 arc=vec2(cos(lon),sin(lon))*cos(lat);
  float shear=lat+.23*sin(lon+1.4*lat)+.08*noise(arc*8.+lat);
  vec2 flow=vec2(dot(arc,vec2(4.,2.)),shear*13.);
  flow.y+=1.8*noise(flow)+.38*noise(flow*2.7+19.);
  float vapour=.65*noise(flow*2.)+.24*noise(flow*5.+17.)+.11*noise(flow*14.);
  return mix(vec3(.84,.81,.74),vec3(.99,.98,.94),.5+vapour);
}
vec3 venusView(vec3 ray,float pixel,float t,float h,float ground,float sd,float disk){
  // h is tangent altitude in cloud-deck radii (~6120 km). Use a thin
  // exponential upper haze above the opaque clouds, not an orange sky dome.
  float alt=max(h,0.);
  float tau=3.*exp(-alt/.0011)+.09*exp(-alt/.0032);
  vec3 through=exp(-tau*vec3(.82,1.,1.27));
  float forwardScatter=exp(-3.7*sd);
  vec3 tangentPoint=eye-dot(eye,ray)*ray;
  float hazeLight=smoothstep(-.10,.045,dot(tangentPoint,sol));
  vec3 tint=mix(vec3(.37,.41,.46),vec3(1.,.91,.74),forwardScatter);
  vec3 pearl=cinematicView>.5?tint*(.06+.94*smoothstep(-.15,.045,dot(tangentPoint,sol))):reflected(tint,hazeLight);
  vec3 sky=exposedSky(directSun,dot(ray,sol));
  vec3 col=sky*through+pearl*(1.-exp(-tau));
  // A cloud-exposed camera clips the white photosphere. Only attenuation
  // along the grazing ray can reveal some of its natural limb darkening.
  float r=min(1.,sd/solarRadius), muSun=sqrt(1.-r*r);
  vec3 sun=vec3(1.,.99,.96)*(6.*(.4+.6*muSun))*through;
  col+=disk*min(sun,vec3(1.));
  if(ground>0.){
    vec3 n=normalize(eye+t*ray);
    float mu=dot(n,sol);
    vec3 clouds=venusClouds(n),deck;
    if(cinematicView>.5){
      float light=.004+.18*exp(-10.*max(-mu,0.))+.81*max(mu,0.);
      deck=cinematicColour(1.055*pow(clouds*light,vec3(1./2.4))-.055);
    }else deck=reflected(clouds,duskLight(mu)+.81*max(mu,0.));
    float rim=exp(360.*min(h,0.))*(.50+.48*forwardScatter);
    col=mix(col,mix(deck,pearl,rim),ground);
  }
  return col+crescentGlare(ray,sqrt(directSun),vec2(crescentOffset,0.));
}
float giantRimLight(vec3 ray){
  // In unit-sphere space each azimuth around the globe has one limb weight.
  // Keep it constant from the cloud edge out through the fading haze.
  vec3 scale=vec3(1.,1./polar,1.), o=eye*scale, axis=normalize(o), d=ray*scale;
  vec3 radial=d-axis*dot(d,axis);
  vec3 azimuth=radial/max(length(radial),1.e-6);
  float arc=smoothstep(0.,.20,dot(azimuth,normalize(sol*scale)));
  return arc*smoothstep(-.012,.04,tangentSun(eye,ray,sol,polar));
}
void main(){
  vec2 screen=(2.*gl_FragCoord.xy-viewport)/viewport.y;
  vec3 ray=normalize(camera*vec3(screen*lens,1.));
  float pixel=2.*lens/viewport.y;
  float t,h,tanDist; planetRay(eye,ray,t,h,tanDist);
  float aa=max(.00001,pixel*tanDist), ground=tanDist>0. ? 1.-smoothstep(-aa*.6,aa*.6,h) : 0.;
  float sd=length(ray-sol);
  // ~0.737° across at Venus, ~0.102° at Jupiter, ~0.056° at Saturn.
  float disk=1.-smoothstep(solarRadius-pixel*.48,solarRadius+pixel*.48,sd);
  if(venus){
    vec3 col=venusView(ray,pixel,t,h,ground,sd,disk);
    gl_FragColor=vec4(col+(hash(gl_FragCoord.xy)-.5)/255.,1.);
    return;
  }
  float key=exp(-sd*3.9);
  float air=exp(-max(0.,h)*120.)+.32*exp(-max(0.,h)*22.);
  float rimLight=giantRimLight(ray);
  // Both the lens glare and the star exposure see the light through the rings.
  float transmitted=directSun;
  if(saturn>.5 && abs(sol.y)>.001){
    float tr=-eye.y/sol.y;
    if(tr>0.)transmitted*=exp(-ringDensity(length(eye.xz+tr*sol.xz),.001)/abs(sol.y));
  }
  vec3 col=exposedSky(transmitted,dot(ray,sol));
  vec3 haze=(cinematicView>.5?gold*(.18+.31*key):reflected(gold,.18+.31*key))*rimLight;
  col+=haze*air;
  col=mix(col,vec3(1.,.988,.90),disk);
  float depth=1.e5;
  if(saturn>.5){
    satellite(moonA,vec3(.89,.78,.62),ray,pixel,col,depth);
    satellite(moonB,vec3(.66,.61,.57),ray,pixel,col,depth);
  }
  if(ground>0. && t<depth){
    vec3 p=eye+t*ray, n=normalize(p/vec3(1.,polar*polar,1.));
    float mu=dot(n,sol), shade=1.;
    if(saturn>.5 && abs(sol.y)>.001){
      float ringT=-p.y/sol.y;
      if(ringT>.001) shade=exp(-ringDensity(length(p.xz+ringT*sol.xz),.001)/max(.08,abs(sol.y)));
    }
    vec3 material=albedo(p)*vec3(1.,.96,.91),face;
    float inside=max(0.,-h);
    float faceRim=min(rimLight,smoothstep(-.012,.04,mu));
    vec3 rimColour=vec3(1.,.854,.584);
    float rimMix=(.43+.46*key)*exp(-inside*255.)*faceRim;
    if(cinematicView>.5){
      float twilight=saturn>.5 ? .060+.32*smoothstep(-.86,-.13,mu)+.23*smoothstep(-.37,.12,mu)
                               : .004+.606*smoothstep(-.018,.42,mu);
      // Soft fill across Jupiter's night clouds, tapering out at sunrise.
      if(saturn<.5)twilight+=(.080+.035*smoothstep(-1.,0.,mu))*(1.-smoothstep(-.04,.18,mu));
      face=material*(twilight+.96*sqrt(max(mu,0.))*shade);
      face+=gold*(.08+.12*key)*exp(-inside*33.)*faceRim;
      face=cinematicColour(mix(face,rimColour,rimMix));
    }else{
      face=reflected(material,duskLight(mu)+max(mu,0.)*shade);
      face+=reflected(gold,.08+.12*key)*exp(-inside*33.)*faceRim;
      face=mix(face,reflected(rimColour,1.),rimMix);
    }
    col=mix(col,face,ground);depth=t;
  }
  if(saturn>.5 && abs(ray.y)>.0001){
    float tr=-eye.y/ray.y;
    if(tr>0. && tr<depth){
      vec3 ring=eye+tr*ray; float r=length(ring.xz);
      float density=ringDensity(r,pixel*tr/max(.1,abs(ray.y)));
      if(density>.001){
        float hit,sh,lightT;planetRay(ring,sol,hit,sh,lightT);
        float shadow=lightT>0. ? smoothstep(-.013,.013,sh) : 1.;
        col=ringView(col,ray,ring,density,shadow);
      }
    }
  }
  col+=vec3(1.,.814,.553)*transmitted*(.64*exp(-sd*520.)+.23*exp(-sd*105.)+.052*exp(-sd*21.));
  col+=(hash(gl_FragCoord.xy)-.5)/255.;
  gl_FragColor=vec4(col,1.);
}`;

export const mapURL = new URL('./solar/jupiter-cassini.v1.webp',import.meta.url).href;
const maps={
  mercury:['mercury-loi.v1.webp','mercury-mdis.v1.png'].map(file=>new URL(`./solar/${file}`,import.meta.url).href),
  jupiter:[mapURL],
  mars:['mars-viking.v1.webp','mars-mola.v1.png'].map(file=>new URL(`./solar/${file}`,import.meta.url).href)
};
export function createSolarRenderer(canvas) {
  const gl=canvas.getContext('webgl',{alpha:false,depth:true,antialias:false,stencil:false,powerPreference:'low-power'});
  if(!gl) throw Error('WebGL unavailable');
  const programs=[], textures=[], buffers=[];
  let quad, planets, neptune, uranus, mars, marsMeter, mercury, mercuryMeter, meterTarget, star, threads, strands, elements, indexCount, spacing, active;
  const rockyMaps={};
  let sky,jovianView,cupola,cupolaLoad,abortCupola,disposed=false;
  function dispose(){
    disposed=true;abortCupola?.abort();sky?.dispose();
    if(meterTarget)gl.deleteFramebuffer(meterTarget);
    textures.forEach(t=>gl.deleteTexture(t));buffers.forEach(b=>gl.deleteBuffer(b));programs.forEach(p=>gl.deleteProgram(p));
  }
  function program(fragmentSource,names,vertexSource=vertex,attrs={point:0,strand:1}){
    const prog=gl.createProgram();
    try{
      for(const [type,src] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]){
        const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){
          const log=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(log);
        }
        gl.attachShader(prog,s);gl.deleteShader(s);
      }
      for(const [name,index] of Object.entries(attrs))gl.bindAttribLocation(prog,index,name);
      gl.linkProgram(prog);
      if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
    }catch(e){gl.deleteProgram(prog);throw e;}
    programs.push(prog);
    return {prog,loc:Object.fromEntries(['viewport','eye','camera','lens','time','grain','celestialMap','deepNight','solarFlux','cinematicView',...names].map(k=>[k,gl.getUniformLocation(prog,k)]))};
  }
  try {
    function buffer(target,data){
      const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b;
    }
    quad=buffer(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]));
    gl.enableVertexAttribArray(0);
    function texture(slot){
      gl.activeTexture(gl.TEXTURE0+slot);const t=gl.createTexture();textures.push(t);gl.bindTexture(gl.TEXTURE_2D,t);return t;
    }
    const photo=texture(0);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,1,1,0,gl.RGB,gl.UNSIGNED_BYTE,new Uint8Array([180,166,140]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    texture(1);let seed=3193;
    const noise=Uint8Array.from({length:256*256},()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed>>>24;});
    gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,256,256,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,noise);
    const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
    function filter(){
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    }
    filter();
    function ensureMeter(){
      if(meterTarget)return;
      const tex=texture(6);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      const target=gl.createFramebuffer();if(!target)throw Error('Exposure meter unavailable');
      gl.bindFramebuffer(gl.FRAMEBUFFER,target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
      const complete=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      if(!complete){gl.deleteFramebuffer(target);throw Error('Exposure meter unavailable');}
      meterTarget=target;
    }
    function prepare(id){
      if(id==='sun' && !star){
        const pass=program(sunFragment,['cells','field','eruption','age']);
        threads=program(prominenceFragment,['field','eruption','age','fronts','spacing'],prominenceVertex);
        const mesh=prominenceMesh();strands=buffer(gl.ARRAY_BUFFER,mesh.vertices);
        elements=buffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices);indexCount=mesh.indices.length;spacing=mesh.spacing;
        const {size,pixels}=granuleMap();texture(2);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,size,size,0,gl.RGB,gl.UNSIGNED_BYTE,pixels);filter();
        star=pass;
      }else if(id==='neptune' && !neptune){
        neptune=program(planetSpace+neptuneFragment,['sol','polar','solarRadius','directSun','weather','iceTip','iceHeight','cirrus']);
        const {size,pixels}=iceBankMap();texture(3);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,size,size,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,pixels);filter();
      }else if(id==='uranus' && !uranus){
        uranus=program(planetSpace+uranusFragment,['sol','polar','solarRadius','directSun','spin']);
      }else if(id==='mercury' && !mercury){
        ensureMeter();
        mercuryMeter=program(planetSpace+mercuryMeterFragment,['sol','polar','solarRadius','mdis','spin']);
        mercury=program(planetSpace+crescentOptics+mercuryFragment,['sol','polar','solarRadius','loi','mdis','spin','starMeter']);
      }else if(id==='mars' && !mars){
        ensureMeter();
        marsMeter=program(planetSpace+marsMeterFragment,['sol','polar','solarRadius','mola','spin']);
        mars=program(planetSpace+marsFragment,['sol','polar','solarRadius','viking','mola','spin','starMeter']);
      }else if((id==='saturn' || id==='venus' || id==='jupiter') && !planets){
        planets=program(fragment,['sol','moonA','moonB','polar','solarRadius','directSun','saturn','venus','crescentOffset','photo']);
      }
      if(id==='jupiter' && !jovianView)jovianView=createJovianView(gl,program,planetSpace);
      const pass=id==='sun'?star:id==='neptune'?neptune:id==='uranus'?uranus:id==='mars'?mars:id==='mercury'?mercury:planets;
      if(active!==pass){
        active=pass;gl.useProgram(pass.prog);gl.uniform1i(pass.loc.grain,1);gl.uniform1i(pass.loc.celestialMap,7);
        gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
        if(pass===star)gl.uniform1i(pass.loc.cells,2);
        else if(pass===neptune){
          gl.uniform1i(pass.loc.cirrus,3);
          gl.uniform2fv(pass.loc.iceTip,neptuneSystem.iceTip);
          gl.uniform1f(pass.loc.iceHeight,neptuneSystem.iceHeight);
        }else if(pass===mercury || pass===mars){
          // Both rocky worlds reuse the same units. The sky and the optional
          // cabin take turns using slot 7, even on an eight-unit device.
          if(rockyMaps[id]){
            gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,rockyMaps[id].colour);
            gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,rockyMaps[id].height);
          }
          gl.uniform1i(pass===mars?pass.loc.viking:pass.loc.loi,4);
          gl.uniform1i(pass===mars?pass.loc.mola:pass.loc.mdis,5);gl.uniform1i(pass.loc.starMeter,6);
        }else if(pass===planets)gl.uniform1i(pass.loc.photo,0);
      }
      return pass.loc;
    }
    function cameraUniforms(loc,f,width,height){
      gl.uniform2f(loc.viewport,width,height);gl.uniform1f(loc.lens,f.lens);
      gl.uniform3fv(loc.eye,f.eye);gl.uniformMatrix3fv(loc.camera,false,f.basis);
    }
    // One texel measures the finite solar disk above each rocky skyline.
    function meterTerrain(f,id){
      const pass=id==='mars'?marsMeter:mercuryMeter,l=pass.loc;gl.useProgram(pass.prog);
      gl.bindFramebuffer(gl.FRAMEBUFFER,meterTarget);gl.viewport(0,0,1,1);
      gl.uniform3fv(l.eye,f.eye);gl.uniform3fv(l.sol,f.sun);gl.uniform2fv(l.spin,f.spin);
      gl.uniform1f(l.polar,f.polar);gl.uniform1f(l.solarRadius,f.sunRad);
      gl.uniform1i(id==='mars'?l.mola:l.mdis,5);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(active.prog);
    }
    function activeRegionUniforms(loc,f){
      gl.uniformMatrix3fv(loc.field,false,f.field);gl.uniform4fv(loc.eruption,f.eruption);gl.uniform1f(loc.age,f.age);
    }
    const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const maxSide=Math.min(4096,limit,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
    sky=createCelestialSky(gl,{program,buffer,texture,quad,limit});
    function colourMap(image){
      let input=image;
      if(image.width>limit){
        input=document.createElement('canvas');input.width=limit;input.height=limit/2;
        input.getContext('2d').drawImage(image,0,0,input.width,input.height);
      }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,input);}
      finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);}
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);filter();
    }
    const loading=new Map();
    function terrainAtlas(image,slot){
      if(image.width!==2048 || image.height!==1536 || limit<image.width)throw Error('Unsupported terrain atlas');
      const tex=texture(slot);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
      try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);}
      finally{gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.BROWSER_DEFAULT_WEBGL);}
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      return tex;
    }
    function loadBodyMaps(id){
      if(!maps[id])return;
      if(!loading.has(id)){
        let timer;
        const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Map timed out')),8500);});
        const images=maps[id].map(async src=>{const img=new Image();img.src=src;await img.decode();return img;});
        const ready=Promise.race([Promise.all(images),deadline]).then(([image,relief])=>{
          if(disposed)throw Error('Flight renderer disposed');
          active=null; // a late upload can change a shared texture binding
          if(id==='jupiter'){
            gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,photo);colourMap(image);
          }else{
            const colour=texture(4);colourMap(image);
            rockyMaps[id]={colour,height:terrainAtlas(relief,5)};
          }
        }).catch(e=>{loading.delete(id);throw e;}).finally(()=>clearTimeout(timer));
        loading.set(id,ready);
      }
      return loading.get(id);
    }
    const loadMaps=id=>Promise.all([sky.load(),loadBodyMaps(id)]);
    function prepareCupola(){
      if(!cupolaLoad){
        const controller=abortCupola=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
        cupolaLoad=import('./orbit-cupola.mjs').then(module=>module.loadCupola(gl,{program,buffer,texture,filter},controller.signal))
          .then(pass=>{cupola=pass;}).catch(err=>{cupolaLoad=null;throw err;}).finally(()=>clearTimeout(timer));
      }
      return cupolaLoad;
    }
    return {dispose,maxSide,prepare,loadMaps,prepareCupola,get hasCupola(){return !!cupola;},draw(id,width,height,seconds,look=null,seated=false,mode='cinematic'){
      if(!Object.hasOwn(flights,id))throw Error('Unknown flight');
      if(canvas.width!==width || canvas.height!==height){canvas.width=width;canvas.height=height;}
      const aspect=width/height,f=flightFrame(id,aspect,seconds),guide=f.basis;
      if(seated && cupola)f.lens=cupola.lens(aspect);
      if(look)f.basis=composeBasis(f.basis,look);
      if(sky.draw(id,f,width,height))active=null;
      const loc=prepare(id),deep=diffuseExposure(id,seconds,f);
      const flux=id==='sun'?0:relativeSun(flights[id].au),cinematic=Number(mode!=='real');
      gl.uniform1f(loc.solarFlux,flux);gl.uniform1f(loc.cinematicView,cinematic);
      gl.uniform1f(loc.deepNight,deep);
      const rocky=id==='mercury' || id==='mars';
      if(rocky)meterTerrain(f,id);
      gl.viewport(0,0,width,height);cameraUniforms(loc,f,width,height);gl.uniform1f(loc.time,seconds);
      if(id==='sun'){
        activeRegionUniforms(loc,f);
      }else{
        gl.uniform3fv(loc.sol,f.sun);
        gl.uniform1f(loc.polar,f.polar);gl.uniform1f(loc.solarRadius,f.sunRad);
        if(!rocky)gl.uniform1f(loc.directSun,f.sunlight);
        if(rocky){
          gl.uniform2fv(loc.spin,f.spin);
        }else if(id==='neptune'){
          gl.uniform2fv(loc.weather,f.weather);
        }else if(id==='uranus'){
          gl.uniform1f(loc.spin,f.spin);
        }else{
          if(id==='saturn'){gl.uniform4fv(loc.moonA,f.moons[0]);gl.uniform4fv(loc.moonB,f.moons[1]);}
          if(id==='venus')gl.uniform1f(loc.crescentOffset,f.crescentOffset);
          gl.uniform1i(loc.venus,id==='venus'?1:0);gl.uniform1f(loc.saturn,id==='saturn'?1:0);
        }
      }
      gl.drawArrays(gl.TRIANGLES,0,3);
      if(id==='jupiter'){jovianView(f,width,height,deep,flux,cinematic);gl.useProgram(active.prog);}
      if(id==='sun' && f.eruption[0]>0 && f.eruption[3]>0){
        active=threads;gl.useProgram(threads.prog);
        const l=threads.loc;cameraUniforms(l,f,width,height);activeRegionUniforms(l,f);
        gl.uniform2fv(l.fronts,f.fronts);gl.uniform1f(l.spacing,spacing);
        gl.bindBuffer(gl.ARRAY_BUFFER,strands);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
        gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0);
        gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,28,12);
        // Accumulate the light of overlapping threads without sorting them or
        // blowing out every intersection to white. No off-screen render target.
        gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_COLOR);
        gl.drawElements(gl.TRIANGLES,indexCount,gl.UNSIGNED_SHORT,0);
        gl.disable(gl.BLEND);gl.disableVertexAttribArray(1);
      }
      if(seated && cupola){
        cupola.draw(f,guide,look,aspect,id==='sun'?1:flux,cinematic);
        active=null; // next flight pass rebinds the full-screen triangle
      }
      return f;
    }};
  }catch(e){dispose();throw e;}
}
