import {composeBasis} from './orbit-look.mjs';
import {icrfBasis} from './orbit-sky-frame.mjs';
import {lightingGLSL} from './orbit-light.mjs';

const starURL=new URL('./sky/bright-stars.v1.bin',import.meta.url);
const bandURL=new URL('./sky/milky-way.v1.webp',import.meta.url);

// RGB holds sharp stellar images; alpha holds only the unresolved SVS/Gaia
// background. The foreground shaders can expose them separately and transmit
// exactly as much sky as the planet, rings, dust or frosted veil allow.
export const celestialLightGLSL=`
${lightingGLSL}
uniform sampler2D celestialMap;
uniform float deepNight;
vec3 celestialLight(float starGain,float night){
  if(starGain<=0. && night<=0.)return vec3(0.);
  vec4 sky=texture2D(celestialMap,gl_FragCoord.xy/viewport);
  float band=pow(max(0.,(sky.a-.065)/.935),1.55);
  if(cinematicView>.5){
    // Lift faint catalogue points more than bright cores. One multiplier
    // for all three channels preserves stellar colour and leaves black at zero.
    float peak=max(sky.r,max(sky.g,sky.b));
    sky.rgb*=2.6/(1.+1.6*peak);
    band*=1.45;
  }
  return starGain*sky.rgb+vec3(.195,.204,.215)*band*(night*night*night)*deepNight;
}
vec3 exposedSky(float transmission,float viewSun){
  // Catalogue flux is unchanged by heliocentric distance. Model loss of
  // contrast from sunlight reaching the observer; strongest looking sunward.
  float glare=mix(.25,1.,smoothstep(-.15,.96,viewSun));
  float veil=solarFlux*clamp(transmission,0.,1.)*glare;
  float gain=1./(1.+75.*veil);
  float stars=mix(gain, .42+.58*sqrt(gain), cinematicView);
  return celestialLight(stars,1./(1.+110.*veil));
}`;

export function unpackStars(data){
  const d=new DataView(data);
  if(d.byteLength<8 || d.getUint32(0)!==0x534b5931)throw Error('Unknown sky catalogue');
  const count=d.getUint32(4,true);
  if(!count || count>16000 || d.byteLength!==8+8*count)throw Error('Incomplete sky catalogue');
  const points=new Float32Array(count*5);
  for(let i=0;i<count;i++){
    const k=8+8*i,a=d.getUint16(k,true)*2*Math.PI/65536,b=d.getInt16(k+2,true)*Math.PI/(2*32767);
    points.set([Math.cos(b)*Math.cos(a),Math.cos(b)*Math.sin(a),Math.sin(b),d.getInt16(k+4,true)/1000,d.getInt16(k+6,true)/1000],5*i);
  }
  return points;
}
const bandFragment=`
precision highp float;
uniform vec2 viewport;
uniform float lens;
uniform mat3 camera;
uniform sampler2D band;
void main(){
  vec3 dir=normalize(camera*vec3((2.*gl_FragCoord.xy-viewport)*lens/viewport.y,1.));
  // SVS celestial plate carrée: RA 0h in the middle, increasing LEFT;
  // north in the first source row (upload without a Y flip).
  vec2 uv=vec2(.5-atan(dir.y,dir.x)/6.28318530718,.5-asin(clamp(dir.z,-1.,1.))/3.14159265359);
  gl_FragColor=vec4(0.,0.,0.,texture2D(band,uv).r);
}`;
const pointVertex=`
attribute vec3 point;
attribute vec2 photometry; // Johnson V and B-V
uniform mat3 camera;
uniform vec2 viewport;
uniform float lens,scale;
varying highp vec2 centre;
varying highp vec3 colour;
varying highp float sigma;
void main(){
  vec3 p=point*camera;
  if(p.z<=0.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
  vec2 ndc=p.xy*viewport.y/(p.z*lens*viewport);
  centre=(ndc+1.)*.5*viewport;
  float mag=photometry.x,bv=photometry.y;
  // The linear flux ratio is 10^(-0.4 V). Compress it for an SDR eye
  // exposure and give the brightest few stars a slightly broader optical core.
  float signal=1.38*exp2(-.604*mag);
  sigma=scale*(.64+.50*(1.-smoothstep(-1.5,2.4,mag)));
  vec3 tint=mix(vec3(.78,.87,1.),vec3(1.,.98,.94),smoothstep(-.32,.55,bv));
  tint=mix(tint,vec3(1.,.69,.49),smoothstep(.55,1.8,bv));
  colour=min(signal,1.55)*tint;
  gl_PointSize=ceil(7.*sigma+2.);
  gl_Position=vec4(ndc,0.,1.);
}`;
const pointFragment=`
precision highp float;
varying vec2 centre;
varying vec3 colour;
varying float sigma;
void main(){
  vec2 delta=(gl_FragCoord.xy-centre)/sigma;
  gl_FragColor=vec4(colour*exp(-.5*dot(delta,delta)),0.);
}`;

// One screen-sized target, reused on every orbit. Slot 7 is used for the sky
// during exterior rendering and for the cabin's normal map during its pass.
export function createCelestialSky(gl,{program,buffer,texture,quad,limit}){
  let pending,controller,disposed=false,catalog,map,view,fb,background,stars,count,last,w=0,h=0;
  async function initialise(signal){
    const img=new Image();img.src=bandURL.href;
    const [data]=await Promise.all([fetch(starURL,{signal}).then(r=>{
      if(!r.ok)throw Error('Sky catalogue unavailable');return r.arrayBuffer();
    }),img.decode()]);
    if(disposed || signal.aborted || gl.isContextLost())throw Error('Sky load interrupted');
    const points=unpackStars(data);count=points.length/5;
    background=program(bandFragment,['band']);stars=program(pointFragment,['scale'],pointVertex,{point:0,photometry:1});
    catalog=buffer(gl.ARRAY_BUFFER,points);
    let input=img;
    if(img.width!==2048 || img.height!==1024)throw Error('Unexpected Milky Way map');
    if(img.width>limit){
      input=document.createElement('canvas');input.width=limit;input.height=limit/2;
      input.getContext('2d').drawImage(img,0,0,input.width,input.height);
    }
    map=texture(7);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
    try{gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,gl.LUMINANCE,gl.UNSIGNED_BYTE,input);}
    finally{gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.BROWSER_DEFAULT_WEBGL);}
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    view=texture(7);
    for(const dir of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,dir,gl.CLAMP_TO_EDGE);
    for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,filter,gl.NEAREST);
    fb=gl.createFramebuffer();if(!fb)throw Error('Sky target unavailable');
  }
  function load(){
    if(pending)return pending;
    controller=new AbortController();let timer;
    const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('Sky load timed out'));},8500);});
    pending=Promise.race([initialise(controller.signal),deadline]).catch(e=>{pending=null;throw e;}).finally(()=>clearTimeout(timer));
    return pending;
  }
  function draw(id,f,width,height){
    if(!fb)throw Error('Sky not ready');
    gl.activeTexture(gl.TEXTURE7);
    const camera=composeBasis(icrfBasis(id),f.basis);
    gl.bindTexture(gl.TEXTURE_2D,view);
    if(w===width && h===height && last?.lens===f.lens && camera.every((v,i)=>v===last.camera[i]))return false;
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    try{
      if(w!==width || h!==height){
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,view,0);
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Sky target incomplete');
        w=width;h=height;
      }
      gl.viewport(0,0,w,h);gl.bindTexture(gl.TEXTURE_2D,map);
      function cameraFor(p){gl.useProgram(p.prog);gl.uniformMatrix3fv(p.loc.camera,false,camera);gl.uniform2f(p.loc.viewport,w,h);gl.uniform1f(p.loc.lens,f.lens);}
      cameraFor(background);gl.uniform1i(background.loc.band,7);
      gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
      gl.drawArrays(gl.TRIANGLES,0,3);
      cameraFor(stars);gl.uniform1f(stars.loc.scale,Math.max(.82,Math.min(1.8,Math.sqrt(Math.min(w,h)/800))));
      gl.bindBuffer(gl.ARRAY_BUFFER,catalog);gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);
      gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
      gl.drawArrays(gl.POINTS,0,count);
      gl.disable(gl.BLEND);gl.disableVertexAttribArray(1);
      last={camera,lens:f.lens};
    }finally{
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,view);
    }
    return true;
  }
  return {load,draw,dispose(){disposed=true;controller?.abort();if(fb)gl.deleteFramebuffer(fb);}};
}
