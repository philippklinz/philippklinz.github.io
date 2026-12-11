import {jovianSatellites} from './orbit-jovian.mjs';

// Each sphere only shades its own screen rectangle. Satellites keep their
// physical radii even at phone resolution; a subpixel moon contributes light
// in proportion to its projected area. Coordinates are shared with Jupiter.
const fragment=`
uniform vec4 moon;
uniform vec3 tint, projected; // projected centre (pixels), equal-area radius
uniform float moonLight;
float phaseLaw(float mu){
  mu=clamp(mu,-1.,1.);
  return (sqrt(max(0.,1.-mu*mu))+(pi-acos(mu))*mu)/pi;
}
vec3 rayAt(vec2 xy){return normalize(camera*vec3((2.*xy-viewport)*lens/viewport.y,1.));}
bool hidden(vec3 ray,float distance){
  float t,h,mid;planetRay(eye,ray,t,h,mid);
  return mid>0. && h<0. && t<distance;
}
vec3 reflectLight(float sunIncidence,float planetIncidence,float planetLight){
  if(cinematicView>.5)return cinematicColour(pow(tint*(.0015+1.18*sunIncidence*moonLight+planetIncidence*planetLight),vec3(1./2.2)));
  return reflected(tint,sunIncidence*moonLight+planetIncidence*planetLight);
}
vec4 surfaceSample(vec2 xy,vec3 delta,vec3 toPlanet,float planetLight){
  vec3 ray=rayAt(xy);float along=dot(delta,ray);
  vec3 side=along*ray-delta;
  float chord2=moon.w*moon.w-dot(side,side);
  if(chord2<=0.)return vec4(0.);
  float z=sqrt(chord2);
  if(hidden(ray,along-z))return vec4(0.);
  vec3 normal=(side-ray*z)/moon.w;
  return vec4(reflectLight(max(0.,dot(normal,sol)),max(0.,dot(normal,toPlanet)),planetLight),1.);
}
void main(){
  vec3 delta=moon.xyz-eye,view=-normalize(delta),toPlanet=-normalize(moon.xyz);
  float planetLight=.53*phaseLaw(dot(-toPlanet,sol))/dot(moon.xyz,moon.xyz);
  float resolved=smoothstep(.30,.56,projected.z);
  vec4 light=vec4(0.);
  if(resolved<1.){
    // A unit-sum tent distributes the true disk area between pixel centres.
    vec2 weight=max(vec2(0.),1.-abs(gl_FragCoord.xy-projected.xy));
    float area=pi*projected.z*projected.z*weight.x*weight.y;
    if(area>0. && !hidden(-view,length(delta)-moon.w)){
      vec3 avg=reflectLight((2./3.)*phaseLaw(dot(view,sol)),(2./3.)*phaseLaw(dot(view,toPlanet)),planetLight);
      vec3 rgb=area*avg;
      // On clear sky, integrate the covered area in linear light *before*
      // encoding for display. Otherwise a well-lit subpixel moon can round
      // to black. Across clouds and the hazy limb retain foreground coverage.
      vec3 ray=rayAt(gl_FragCoord.xy);float t,h,mid;planetRay(eye,ray,t,h,mid);
      float clearSky=smoothstep(.03,.16,h)*smoothstep(solarRadius,2.*solarRadius,length(ray-sol));
      if(clearSky>0.){
        vec3 sky=clamp(exposedSky(directSun,dot(ray,sol)),0.,1.);
        vec3 combined=pow(mix(pow(sky,vec3(2.2)),pow(avg,vec3(2.2)),area),vec3(1./2.2));
        rgb=mix(rgb,combined-(1.-area)*sky,clearSky);
      }
      light=(1.-resolved)*vec4(rgb,area);
    }
  }
  if(resolved>0.){
    vec4 sum=vec4(0.);
    for(int y=0;y<4;y++)for(int x=0;x<4;x++){
      vec2 xy=gl_FragCoord.xy+(vec2(float(x),float(y))+0.5)*.25-.5;
      sum+=surfaceSample(xy,delta,toPlanet,planetLight);
    }
    light+=resolved*sum/16.;
  }
  if(light.a<=0.)discard;
  // The lens scatter already on the background also falls across a moon.
  float sd=length(rayAt(gl_FragCoord.xy)-sol);
  light.rgb+=light.a*vec3(1.,.814,.553)*directSun*(.64*exp(-sd*520.)+.23*exp(-sd*105.)+.052*exp(-sd*21.));
  gl_FragColor=light;
}`;

export function createJovianView(gl,program,space){
  const {prog,loc}=program(space+fragment,['sol','polar','moon','tint','projected','moonLight','directSun']);
  return function draw(f,w,h,deep,flux,cinematic){
    const b=f.basis,scale=h/(2*f.lens),queue=[];
    for(const [index,m] of f.moons.entries()){
      const x=m[0]-f.eye[0],y=m[1]-f.eye[1],z=m[2]-f.eye[2],r=m[3];
      const along=i=>b[i]*x+b[i+1]*y+b[i+2]*z,cz=along(6);
      if(cz<=r)continue;
      const px=along(0)/cz,py=along(3)/cz,cx=w/2+px*scale,cy=h/2+py*scale;
      const limit=r*scale/(cz-r),rx=limit*(1+Math.abs(px))+1,ry=limit*(1+Math.abs(py))+1;
      const left=Math.max(0,Math.floor(cx-rx)),right=Math.min(w,Math.ceil(cx+rx));
      const bottom=Math.max(0,Math.floor(cy-ry)),top=Math.min(h,Math.ceil(cy+ry));
      if(left>=right || bottom>=top)continue;
      // dΩ/dA_screen = cos³(theta)/focalLength². Match this off-axis
      // projected area in both the seated and the guided camera.
      const range=Math.hypot(x,y,z),radiusPx=r*scale/cz*Math.sqrt(range/cz);
      queue.push({index,m,cx,cy,radiusPx,range,left,bottom,w:right-left,h:top-bottom});
    }
    if(!queue.length)return;
    queue.sort((a,b)=>b.range-a.range); // nearby moons cover distant ones
    gl.useProgram(prog);
    gl.uniform1f(loc.solarFlux,flux);gl.uniform1f(loc.cinematicView,cinematic);
    gl.uniform3fv(loc.eye,f.eye);gl.uniform3fv(loc.sol,f.sun);gl.uniformMatrix3fv(loc.camera,false,b);
    gl.uniform2f(loc.viewport,w,h);gl.uniform1f(loc.lens,f.lens);gl.uniform1f(loc.polar,f.polar);
    gl.uniform1f(loc.directSun,f.sunlight);gl.uniform1i(loc.celestialMap,7);gl.uniform1f(loc.deepNight,deep);
    gl.enable(gl.SCISSOR_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    for(const q of queue){
      gl.scissor(q.left,q.bottom,q.w,q.h);gl.uniform4fv(loc.moon,q.m);
      gl.uniform3fv(loc.tint,jovianSatellites[q.index].tint);gl.uniform1f(loc.moonLight,f.moonLight[q.index]);
      gl.uniform3f(loc.projected,q.cx,q.cy,q.radiusPx);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);
  };
}
