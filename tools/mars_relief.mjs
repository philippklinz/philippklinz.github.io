// Offline only. Inputs: PDS MOLA MEGDR v2 topography, MEGT90N000EB.IMG
// (global 16 px/deg) and MEGT44N180HB.IMG (Tharsis 128 px/deg), in metres.
// node tools/mars_relief.mjs GLOBAL.IMG THARSIS.IMG assets/solar/mars-mola.v1.png
import {readFileSync,writeFileSync} from 'node:fs';
import {deflateSync} from 'node:zlib';

const [world,tile,dest]=process.argv.slice(2);
const rad=Math.PI/180, A=3396190, C=3376200, size=1024, rows=1536;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const radius=lat=>1/Math.hypot(Math.cos(lat*rad)/A,Math.sin(lat*rad)/C);
function raster(path,w,h){
  const file=readFileSync(path);
  if(file.length!==w*h*2)throw Error(`Unexpected raster dimensions: ${path}`);
  const values=new Int16Array(w*h);
  for(let i=0;i<values.length;i++)values[i]=file.readInt16BE(i*2);
  return (x,y)=>{
    x=(x%w+w)%w;y=clamp(y,0,h-1);
    const i=Math.floor(x),j=Math.floor(y),k=(i+1)%w,l=Math.min(j+1,h-1);
    const u=x-i,v=y-j;
    return (1-v)*((1-u)*values[j*w+i]+u*values[j*w+k])+v*((1-u)*values[l*w+i]+u*values[l*w+k]);
  };
}
const globe=raster(world,5760,2880),detail=raster(tile,11520,5632);
const pixels=Buffer.alloc(2*size*rows*3);
function bake(west,east,south,north,height,offset,local){
  const dx=(east-west)/size, dy=(north-south)/height, heights=new Float32Array(size*height);
  function sample(lon,lat){
    const base=globe(lon*16-.5,(90-lat)*16-.5);
    if(!local)return base;
    const weight=clamp(Math.min(lon-west,east-lon,lat-south,north-lat),0,1);
    return base+weight*(detail((lon-180)*128-.5,(44-lat)*128-.5)-base);
  }
  for(let y=0;y<height;y++)for(let x=0;x<size;x++){
    const lon=west+(x+.5)*dx,lat=north-(y+.5)*dy;
    let h=0;for(const i of [-.25,.25])for(const j of [-.25,.25])h+=sample(lon+dx*i,lat+dy*j);
    heights[y*size+x]=h*.25;
  }
  const steps=[];
  // Dense neighbours resolve crater rims. Even the summit cannot occult
  // horizontal sunlight half a planet away; the longer steps span its shadow.
  for(let k=1;k*dx<18;k+=Math.max(1,Math.floor(k*.085)))
    steps.push([k,Math.sin(k*dx*rad),Math.cos(k*dx*rad)]);
  const terrain=(x,y)=>{
    if(local && (x<0 || x>=size || y<0 || y>=height))
      return globe((west+(x+.5)*dx)*16-.5,(90-north+(y+.5)*dy)*16-.5);
    return heights[clamp(y,0,height-1)*size+((x+size)%size)];
  };
  const byte=v=>Math.round(255*clamp(v,0,1));
  for(let y=0;y<height;y++){
    const lat=north-(y+.5)*dy,cs=Math.max(.025,Math.cos(lat*rad)),sn=Math.sin(lat*rad),r=radius(lat);
    for(let x=0;x<size;x++){
      const h=terrain(x,y),rho=(r+h)*cs;
      const slopeE=(terrain(x+1,y)-terrain(x-1,y))/(2*r*cs*dx*rad);
      const slopeN=(terrain(x,y-1)-terrain(x,y+1))/(2*r*dy*rad);
      const idx=((y+offset)*size*2+x)*3, norm=idx+size*3;
      const m=Math.round(h)+10000;
      pixels[idx]=m>>8;pixels[idx+1]=m&255;
      pixels[norm]=byte(.5+slopeE);pixels[norm+1]=byte(.5+slopeN);
      // At equinox a sunlight ray stays in a plane perpendicular to the spin
      // axis. Find the skyline angle in its east and west half-planes, including
      // the curvature of this latitude ring and the relief on the opposite rim.
      for(const sign of [-1,1]){
        let slope=-.12;
        for(const [k,s,c] of steps){
          const xx=x+sign*k, hn=terrain(xx,y);
          const yy=y+(hn-h)*sn/(cs*r*dy*rad),j=Math.floor(yy);
          const hz=terrain(xx,j)+(terrain(xx,j+1)-terrain(xx,j))*(yy-j);
          const other=rho+(hz-h)/cs;
          slope=Math.max(slope,(other*c-rho)/(other*s));
        }
        pixels[(sign===1?idx:norm)+2]=byte((slope+.12)/.5);
      }
    }
  }
}
bake(0,360,-90,90,512,0,false);
bake(202,246,1,35,1024,512,true);

// Feather the regional slopes and skylines as well as the elevations into
// the *resampled* globe. A change of texel size must not draw a line on Mars.
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const lon=202+44*(x+.5)/size,lat=35-34*(y+.5)/size;
  const w=clamp(Math.min(lon-202,246-lon,lat-1,35-lat)/1.6,0,1);
  if(w===1)continue;
  const t=w*w*(3-2*w),gx=size*lon/360-.5,gy=512*(.5-lat/180)-.5;
  const first=(Math.floor(gy)*size*2+Math.floor(gx))*3;
  const i=((512+y)*size*2+x)*3;
  for(const k of [0,2,size*3,size*3+1,size*3+2]){
    const read=n=>k===0?pixels[n]*256+pixels[n+1]:pixels[n+k];
    const blend=(a,b,u)=>a+(b-a)*u;
    const row=n=>blend(read(n),read(n+3),gx%1);
    const v=Math.round(blend(blend(row(first),row(first+size*6),gy%1),read(i),t));
    if(k===0){pixels[i]=v>>8;pixels[i+1]=v&255;}else pixels[i+k]=v;
  }
}

// Opaque RGB prevents alpha premultiplication from corrupting numeric data.
const width=2*size,stride=3*width,scan=Buffer.alloc((stride+1)*rows);
for(let y=0;y<rows;y++){
  const i=y*(stride+1);scan[i]=1;
  for(let x=0;x<stride;x++)scan[i+x+1]=pixels[y*stride+x]-(x>=3?pixels[y*stride+x-3]:0);
}
function chunk(name,data){
  const b=Buffer.alloc(data.length+12);b.writeUInt32BE(data.length);b.write(name,4);data.copy(b,8);
  let crc=-1;for(const v of b.subarray(4,-4)){crc^=v;for(let i=0;i<8;i++)crc=(crc>>>1)^(-(crc&1)&0xedb88320);}
  b.writeUInt32BE((~crc)>>>0,b.length-4);return b;
}
const hdr=Buffer.alloc(13);hdr.writeUInt32BE(width);hdr.writeUInt32BE(rows,4);hdr[8]=8;hdr[9]=2;
writeFileSync(dest,Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',hdr),chunk('IDAT',deflateSync(scan,{level:9})),chunk('IEND',Buffer.alloc(0))]));
