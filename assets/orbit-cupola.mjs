import {lightingGLSL} from './orbit-light.mjs';

// Optional foreground pass for the owner's baked Blender export. Metres in
// glTF cabin space: eye at the origin, +X right, +Y up, -Z through the round
// window. No external glTF resources, scene graph library or second canvas.
const modelURL=new URL('./cupola-proportionen-v3.glb',import.meta.url);
const identity=[1,0,0,0,1,0,0,0,1];
export const cupolaLens=aspect=>Math.tan(36*Math.PI/180)/Math.min(aspect,1);

export function readCupola(raw){
  const dv=new DataView(raw),word=i=>dv.getUint32(i,true);
  if(raw.byteLength<28 || word(0)!==0x46546c67 || word(4)!==2 || word(8)!==raw.byteLength || word(16)!==0x4e4f534a)throw Error('Invalid cupola GLB');
  const end=20+word(12),start=end+8;
  if(start>raw.byteLength || word(end+4)!==0x004e4942 || word(end)!==raw.byteLength-start)throw Error('Missing cupola geometry');
  const g=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,20,end-20)));
  function view(i){
    const v=g.bufferViews[i],offset=v.byteOffset??0;
    if(v.buffer!==0 || offset<0 || offset+v.byteLength>word(end) || v.byteStride)throw Error('Expected packed cupola mesh');
    return new Uint8Array(raw,start+offset,v.byteLength);
  }
  function attribute(i,type){
    const a=g.accessors[i],data=view(a.bufferView),offset=a.byteOffset??0;
    const indices=type==='SCALAR',T=indices?Uint16Array:Float32Array;
    const length=a.count*({SCALAR:1,VEC2:2,VEC3:3}[type]);
    if(a.type!==type || a.componentType!==(indices?5123:5126) || a.sparse || offset<0 ||
       offset+length*T.BYTES_PER_ELEMENT>data.byteLength)throw Error('Unsupported cupola attribute');
    return new T(raw,data.byteOffset+offset,length);
  }
  const parts=[];
  function visit(i){
    const n=g.nodes[i];
    if(n.matrix || n.translation || n.rotation || n.scale)throw Error('Bake cupola transforms before export');
    if(n.mesh!=null)for(const p of g.meshes[n.mesh].primitives){
      if((p.mode??4)!==4)throw Error('Expected cupola triangles');
      const a=p.attributes,m=g.materials[p.material],pbr=m.pbrMetallicRoughness??{};
      parts.push({positions:attribute(a.POSITION,'VEC3'),normals:attribute(a.NORMAL,'VEC3'),
        uv:a.TEXCOORD_0==null?null:attribute(a.TEXCOORD_0,'VEC2'),
        colours:a.COLOR_0==null?null:attribute(a.COLOR_0,'VEC3'),indices:attribute(p.indices,'SCALAR'),
        base:(pbr.baseColorFactor??[1,1,1,1]).slice(0,3),metal:pbr.metallicFactor??1,rough:pbr.roughnessFactor??1,
        image:m.normalTexture?g.textures[m.normalTexture.index].source:null,scale:m.normalTexture?.scale??1});
    }
    for(const child of n.children??[])visit(child);
  }
  for(const root of g.scenes[g.scene??0].nodes)visit(root);
  const images=(g.images??[]).map(im=>{
    if(im.mimeType!=='image/png' || im.bufferView==null)throw Error('Expected embedded cupola PNG');
    return view(im.bufferView);
  });
  return {parts,images};
}

// The export supplies UVs but no tangents. Recover the local texture frame
// once per vertex so the enamel, brushed alloy and cable relief rotate with
// their actual surfaces, including mirrored UV islands.
function makeTangents({positions:p,normals:n,uv,indices}){
  const out=new Float32Array(p.length/3*4),bit=new Float32Array(p.length);
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    const u=uv[2*b]-uv[2*a],v=uv[2*b+1]-uv[2*a+1],s=uv[2*c]-uv[2*a],t=uv[2*c+1]-uv[2*a+1];
    const det=u*t-s*v;if(Math.abs(det)<1e-12)continue;
    for(let k=0;k<3;k++){
      const e=p[3*b+k]-p[3*a+k],f=p[3*c+k]-p[3*a+k],T=(e*t-f*v)/det,B=(f*u-e*s)/det;
      out[4*a+k]+=T;out[4*b+k]+=T;out[4*c+k]+=T;bit[3*a+k]+=B;bit[3*b+k]+=B;bit[3*c+k]+=B;
    }
  }
  for(let i=0,j=0;i<n.length;i+=3,j+=4){
    const x=n[i],y=n[i+1],z=n[i+2],d=x*out[j]+y*out[j+1]+z*out[j+2];
    let a=out[j]-x*d,b=out[j+1]-y*d,c=out[j+2]-z*d;
    if(Math.hypot(a,b,c)<1e-8){[a,b,c]=Math.abs(z)<.9?[-y,x,0]:[z,0,-x];}
    const len=Math.hypot(a,b,c)||1;
    out[j]=a/len;out[j+1]=b/len;out[j+2]=c/len;
    out[j+3]=(y*c-z*b)*bit[i]+(z*a-x*c)*bit[i+1]+(x*b-y*a)*bit[i+2]<0?-1:1;
  }
  return out;
}

const vertex=`
attribute vec3 point,normal,colour;
attribute vec4 tangent;
attribute vec2 uv;
uniform mat3 head;
uniform float aspect,lens;
varying vec3 pos,N,paint;
varying vec4 T;
varying vec2 tex;
void main(){
  pos=point;N=normal;paint=colour;T=tangent;tex=uv;
  // Ray shader: guide * head * (screen*lens,1). Project the window with
  // the inverse of precisely that head rotation, never the orbital eye offset.
  vec3 v=(point*vec3(1.,1.,-1.))*head;
  const float near=.03,far=5.;
  gl_Position=vec4(v.x/(lens*aspect),v.y/lens,((far+near)*v.z-2.*far*near)/(far-near),v.z);
}`;
const fragment=`
precision highp float;
${lightingGLSL}
varying vec3 pos,N,paint;
varying vec4 T;
varying vec2 tex;
uniform vec3 base,lightDir;
uniform vec2 finish;
uniform float illumination,relief;
uniform sampler2D detail;
void main(){
  vec3 n=normalize(N);
  if(relief>0.){
    vec3 t=normalize(T.xyz-n*dot(n,T.xyz)),b=cross(n,t)*T.w;
    vec3 nm=texture2D(detail,tex).xyz*2.-1.;
    n=normalize(mat3(t,b,n)*vec3(nm.xy*relief,nm.z));
  }
  vec3 v=normalize(-pos), cabin=normalize(vec3(-.45,.64,.78));
  vec3 albedo=paint*base;
  float metal=finish.x,gloss=mix(120.,8.,finish.y);
  vec3 f0=mix(vec3(.045),albedo,metal);
  float wrap=.34+.66*max(dot(n,cabin),0.),sun=max(dot(n,lightDir),0.)*illumination*mix(solarFlux,1.,cinematicView);
  vec3 colour=albedo*(1.-.52*metal)*(vec3(.25,.28,.31)+vec3(.53,.46,.38)*wrap+vec3(.90,.82,.71)*sun);
  colour+=f0*(.13*wrap+.50*pow(max(dot(n,normalize(v+cabin)),0.),gloss)*wrap
               +1.4*pow(max(dot(n,normalize(v+lightDir)),0.),gloss)*sun);
  colour=max(colour,vec3(0.));
  gl_FragColor=vec4(cinematicView>.5?cinematicColour(pow(colour,vec3(1./2.2))):displayLight(colour),1.);
}`;

async function decodeNormal(bytes){
  const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'})),img=new Image();
  try{img.src=url;await img.decode();return img;}finally{URL.revokeObjectURL(url);}
}
export async function loadCupola(gl,{program,buffer,texture,filter},signal){
  const response=await fetch(modelURL,{signal});
  if(!response.ok)throw Error('Cupola model unavailable');
  const model=readCupola(await response.arrayBuffer()),images=await Promise.all(model.images.map(decodeNormal));
  if(signal.aborted || gl.isContextLost())throw Error('Cupola load interrupted');
  // Slot 7 holds cabin detail during this pass. The exterior rebinds its
  // celestial image on the next draw; the other flight maps stay bound.
  const pass=program(fragment,['head','aspect','base','finish','detail','relief','lightDir','illumination'],vertex,
    {point:0,normal:1,uv:2,colour:3,tangent:4});
  let maps;
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  try{
    maps=images.map(img=>{
      const tex=texture(7);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);filter();return tex;
    });
  }finally{gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.BROWSER_DEFAULT_WEBGL);}
  const parts=model.parts.map(p=>({
    attrs:[p.positions,p.normals,p.uv,p.colours,p.uv?makeTangents(p):null].map(a=>a&&buffer(gl.ARRAY_BUFFER,a)),
    index:buffer(gl.ELEMENT_ARRAY_BUFFER,p.indices),count:p.indices.length,
    map:maps[p.image]??maps[0],relief:p.image==null?0:p.scale,base:p.base,metal:p.metal,rough:p.rough
  }));
  const sizes=[3,3,2,3,4],l=pass.loc;
  return {lens:cupolaLens,draw(f,guide,head,aspect,flux,cinematic){
    const worldSun=f.sun??f.eye.map(v=>-v/Math.hypot(...f.eye));
    const project=i=>guide[i]*worldSun[0]+guide[i+1]*worldSun[1]+guide[i+2]*worldSun[2];
    gl.useProgram(pass.prog);gl.uniformMatrix3fv(l.head,false,head??identity);
    gl.uniform1f(l.solarFlux,flux);gl.uniform1f(l.cinematicView,cinematic);
    gl.uniform1f(l.aspect,aspect);gl.uniform1f(l.lens,f.lens);
    gl.uniform3f(l.lightDir,project(0),project(3),-project(6));
    gl.uniform1f(l.illumination,f.sunlight??1);gl.uniform1i(l.detail,7);gl.activeTexture(gl.TEXTURE7);
    gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.CULL_FACE);
    for(const p of parts){
      for(let i=0;i<sizes.length;i++){
        if(p.attrs[i]){
          gl.bindBuffer(gl.ARRAY_BUFFER,p.attrs[i]);gl.enableVertexAttribArray(i);
          gl.vertexAttribPointer(i,sizes[i],gl.FLOAT,false,0,0);
        }else{
          gl.disableVertexAttribArray(i);
          if(i===3)gl.vertexAttrib3f(i,1,1,1);else gl.vertexAttrib4f(i,1,0,0,1);
        }
      }
      gl.bindTexture(gl.TEXTURE_2D,p.map);gl.uniform1f(l.relief,p.relief);
      gl.uniform3fv(l.base,p.base);gl.uniform2f(l.finish,p.metal,p.rough);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.index);gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_SHORT,0);
    }
    gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);
    for(let i=1;i<sizes.length;i++)gl.disableVertexAttribArray(i);
  }};
}
