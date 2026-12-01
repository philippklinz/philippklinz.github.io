// Offline: gdal_translate and ffmpeg on PATH, plus standard Node. Inputs
// and source hashes are in NOTICE.md. No runtime network cartography.
// node tools/mercury_atlas.mjs MSGR_DEM_USG_SC_J_V02.JP2 MDIS_LOI.png OUTPUT_DIR
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {deflateSync} from 'node:zlib';

const [dem,loi,out]=process.argv.slice(2);
if(!out)throw Error('Usage: mercury_atlas.mjs DEM.jp2 LOW_INCIDENCE.png OUTPUT_DIR');
const width=1024,atlasWidth=2048,atlasHeight=1536,worldRows=512,detailRows=1024;
const west=50,north=36,span=16,ppd=64,R=2439400,rad=Math.PI/180;
const tmp=mkdtempSync(join(tmpdir(),'mercury-atlas-')),pixels=Buffer.alloc(atlasWidth*atlasHeight*3);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
function resize(file,type,window,w,h,name){
  const dst=join(tmp,name);
  execFileSync('gdal_translate',['-q','-r','average','-srcwin',...window.map(String),
    '-outsize',String(w),String(h),'-of','ENVI','-ot',type,file,dst],
    {env:{...process.env,GDAL_NUM_THREADS:'2',OPJ_NUM_THREADS:'2'}});
  const buf=readFileSync(dst);
  if(type==='Byte' && buf.length===w*h)return buf;
  const a=new Float32Array(w*h),big=/byte order\s*=\s*1/i.test(readFileSync(dst+'.hdr','utf8'));
  if(buf.length!==a.length*2)throw Error(`Unexpected raster: ${file}`);
  for(let i=0;i<a.length;i++){
    // PDS label: signed words, scale 0.5 m/DN relative to the 2439.4 km sphere.
    const v=(big?buf.readInt16BE(i*2):buf.readInt16LE(i*2))*.5;
    a[i]=v< -5500 || v>4600?0:v;
  }
  return a;
}
const offset=(x,y)=>(atlasWidth*y+x)*3;
const wrap=x=>(x%width+width)%width;
function sampleWorld(x,y,at){
  y=clamp(y,0,worldRows-1);const j=Math.floor(y),i=Math.floor(x);
  const row=yy=>lerp(at(wrap(i),yy),at(wrap(i+1),yy),x-i);
  return lerp(row(j),row(Math.min(j+1,worldRows-1)),y-j);
}
try{
  const full=[0,0,23040,11520],local=[west*ppd,(90-north)*ppd,span*ppd,span*ppd];
  const world=resize(dem,'Int16',full,width,worldRows,'globe');
  const tile=resize(dem,'Int16',local,width,detailRows,'basin');
  const worldHeight=(x,y)=>world[y*width+x];
  // The LOI exposure is a separate, mip-filtered texture: do not blur
  // optical detail to the effective resolution of the stereo tie points.
  const photo=resize(loi,'Byte',full,2048,1024,'loi');
  const near=resize(loi,'Byte',[(42+180)*ppd,(90-36)*ppd,32*ppd,16*ppd],2048,1024,'basin-loi');
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','gray',
    '-s','2048x2048','-i','pipe:0','-frames:v','1','-c:v','libwebp','-quality','94',join(out,'mercury-loi.v1.webp')],
    {input:Buffer.concat([photo,near])});
  function bake(heights,rows,local){
    const dx=local?span/width:360/width,dy=dx;
    const steps=[];
    for(let k=1;k*dx<12;k+=Math.max(1,Math.floor(k*.13)))
      steps.push([k,Math.sin(k*dx*rad),Math.cos(k*dx*rad)]);
    for(let y=0;y<rows;y++){
      const lat=(local?north:90)-(y+.5)*dy,cs=Math.max(.008,Math.cos(lat*rad));
      const gy=(.5-lat/180)*worldRows-.5;
      const terrain=(x,row)=>{
        if(local && (x<0 || x>=width))
          return sampleWorld((west+(x+.5)*dx)*width/360-.5,gy,worldHeight);
        return heights[clamp(row,0,rows-1)*width+wrap(x)];
      };
      for(let x=0;x<width;x++){
        const height=heights[y*width+x];
        const de=(terrain(x+1,y)-terrain(x-1,y))/(2*R*cs*dx*rad);
        const dn=(terrain(x,y-1)-terrain(x,y+1))/(2*R*dy*rad);
        // The Sun is equatorial. Estimate the eastern and western skyline
        // in the plane through the point perpendicular to the rotation axis.
        // Planetary curvature ends long shadows; a smooth finite disk gives
        // crater rims a changing penumbra as the longitude rotates.
        const rho=(R+height)*cs;let east=-.15,westward=-.15;
        for(const [k,s,c] of steps){
          const rhoE=rho+(terrain(x+k,y)-height)/cs,rhoW=rho+(terrain(x-k,y)-height)/cs;
          east=Math.max(east,(rhoE*c-rho)/(rhoE*s));westward=Math.max(westward,(rhoW*c-rho)/(rhoW*s));
        }
        const i=offset(x,y+(local?worldRows:0)),level=offset(width,0);
        // Two opaque RGB panels: elevation in metres (RG), eastern skyline |
        // east slope, north slope, western skyline. Interpolating both bytes
        // linearly recovers the interpolated elevation, including at the limb.
        const byte=v=>Math.round(clamp(v,0,255));
        const pack=v=>{const m=Math.round(v);pixels[i]=m>>8;pixels[i+1]=m&255;};
        pack(height+6000);pixels[i+2]=byte((east+.15)*510);
        pixels[i+level]=byte((de+.5)*255);pixels[i+level+1]=byte((dn+.5)*255);pixels[i+level+2]=byte((westward+.15)*510);
        if(local){
          const edge=clamp(Math.min(x+.5,width-.5-x,y+.5,rows-.5-y)*dx/2,0,1);
          if(edge<1){
            const gx=(west+(x+.5)*dx)*width/360-.5,w=edge*edge*(3-2*edge);
            const ground=(x,y)=>{const a=offset(x,y);return 256*pixels[a]+pixels[a+1];};
            pack(lerp(sampleWorld(gx,gy,ground),height+6000,w));
            for(const band of [2,level,level+1,level+2])
              pixels[i+band]=Math.round(lerp(sampleWorld(gx,gy,(x,y)=>pixels[offset(x,y)+band]),pixels[i+band],w));
          }
        }
      }
    }
  }
  bake(world,worldRows,false);bake(tile,detailRows,true);
}finally{rmSync(tmp,{recursive:true,force:true});}
const stride=atlasWidth*3,scan=Buffer.alloc((stride+1)*atlasHeight);
for(let y=0;y<atlasHeight;y++){
  const i=y*(stride+1);scan[i]=1;
  for(let x=0;x<stride;x++)scan[i+x+1]=pixels[y*stride+x]-(x>=3?pixels[y*stride+x-3]:0);
}
function chunk(name,data){
  const b=Buffer.alloc(data.length+12);b.writeUInt32BE(data.length);b.write(name,4);data.copy(b,8);
  let crc=-1;for(const v of b.subarray(4,-4)){crc^=v;for(let i=0;i<8;i++)crc=(crc>>>1)^(-(crc&1)&0xedb88320);}
  b.writeUInt32BE((~crc)>>>0,b.length-4);return b;
}
const hdr=Buffer.alloc(13);hdr.writeUInt32BE(atlasWidth);hdr.writeUInt32BE(atlasHeight,4);hdr[8]=8;hdr[9]=2;
writeFileSync(join(out,'mercury-mdis.v1.png'),Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',hdr),chunk('IDAT',deflateSync(scan,{level:9})),chunk('IEND',Buffer.alloc(0))]));
