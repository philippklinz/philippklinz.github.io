// Offline: two VizieR I/239 TSVs and the celestial (not galactic) SVS 4851
// Milky Way EXR. See NOTICE.md for the queries and original file. Node + ffmpeg.
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const [hip,tycho,exr,out]=process.argv.slice(2);
if(!out)throw Error('Usage: celestial_atlas.mjs hip_main.tsv tyc_main.tsv milkyway_2020_4k.exr assets/sky');
mkdirSync(out,{recursive:true});
const stars=new Map(),rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
for(const file of [hip,tycho]){
  const rows=readFileSync(file,'utf8').split(/\r?\n/).filter(s=>s && s[0]!=='#');
  const keys=rows[0].split('\t');
  for(const key of ['HIP','Vmag','RAICRS','DEICRS','pmRA','pmDE','B-V'])if(!keys.includes(key))throw Error(`Missing ${key}`);
  for(const row of rows.slice(3)){
    const values=row.split('\t').map(s=>s.trim()),get=k=>values[keys.indexOf(k)]??'';
    const id=get('HIP')?'HIP '+get('HIP'):'TYC '+get('TYC');
    if(stars.has(id) || !get('RAICRS') || !get('DEICRS') || !get('Vmag') || +get('Vmag')>6.5)continue;
    // Both catalogues give ICRS at epoch J1991.25. Advance along the two
    // tangent vectors to J2000. pmRA already includes cos(declination).
    const a=+get('RAICRS')*rad,d=+get('DEICRS')*rad,years=8.75*rad/3600000;
    const east=+get('pmRA')*years,north=+get('pmDE')*years;
    const xy=Math.cos(d)-north*Math.sin(d),z=Math.sin(d)+north*Math.cos(d);
    const x=xy*Math.cos(a)-east*Math.sin(a),y=xy*Math.sin(a)+east*Math.cos(a);
    stars.set(id,[Math.atan2(y,x)/(2*Math.PI),Math.atan2(z,Math.hypot(x,y))/(Math.PI/2),+get('Vmag'),+(get('B-V')||.60)]);
  }
}
if(stars.size!==8926)throw Error(`Unexpected catalogue selection: ${stars.size}`);
const catalog=Buffer.alloc(8+8*stars.size);catalog.write('SKY1');catalog.writeUInt32LE(stars.size,4);
let offset=8;
for(const [ra,dec,v,bv] of stars.values()){
  catalog.writeUInt16LE(Math.round(ra*65536)&65535,offset);
  catalog.writeInt16LE(Math.round(dec*32767),offset+2);
  catalog.writeInt16LE(Math.round(v*1000),offset+4);
  catalog.writeInt16LE(Math.round(bv*1000),offset+6);offset+=8;
}
writeFileSync(join(out,'bright-stars.v1.bin'),catalog);

// Area-resample the linear EXR, then low-pass the unresolved light. Wrap
// the smoothing kernel at the RA seam; do not blur across the image's poles.
const w=2048,h=1024,n=w*h;
const raw=execFileSync('ffmpeg',['-v','error','-threads','2','-i',exr,'-vf',`scale=${w}:${h}:flags=area`,
  '-pix_fmt','gbrpf32le','-frames:v','1','-f','rawvideo','pipe:1'],{maxBuffer:32*1024*1024});
if(raw.length!==12*n)throw Error('Unexpected EXR layout');
const y=new Float32Array(n),horizontal=new Float32Array(n),image=Buffer.alloc(n);
for(let i=0;i<n;i++)y[i]=.7152*raw.readFloatLE(4*i)+.0722*raw.readFloatLE(4*(i+n))+.2126*raw.readFloatLE(4*(i+2*n));
const kernel=[1,4,6,4,1];
for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  for(let k=0;k<5;k++)horizontal[j*w+i]+=kernel[k]*y[j*w+((i+k-2+w)%w)]/16;
}
for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  let l=0;for(let k=0;k<5;k++)l+=kernel[k]*horizontal[clamp(j+k-2,0,h-1)*w+i]/16;
  image[j*w+i]=Math.round(255*clamp(Math.log1p(35*l)/Math.log1p(35*.65),0,1));
}
execFileSync('ffmpeg',['-v','error','-y','-f','rawvideo','-s',`${w}x${h}`,'-pix_fmt','gray','-i','pipe:0',
  '-frames:v','1','-c:v','libwebp','-quality','90','-compression_level','6',join(out,'milky-way.v1.webp')],{input:image});
console.log(`${stars.size} stars; ${catalog.length} catalogue bytes; ${readFileSync(join(out,'milky-way.v1.webp')).length} band bytes.`);
