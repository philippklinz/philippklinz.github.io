// Offline art tool. The published site only needs the resulting local texture.
// node tools/bake-weather.mjs  (Node + FFmpeg's libwebp encoder)
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const W = 2048, H = 1024, tau = 2 * Math.PI;
let seed = 31709;
const lattice = Float32Array.from({ length: 64 ** 3 }, () => {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
});
const at = (x, y, z) => lattice[(x & 63) + ((y & 63) << 6) + ((z & 63) << 12)];
const mix = (a, b, t) => a + (b - a) * t;
const fade = t => t * t * (3 - 2 * t);
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const u = fade(x-i), v = fade(y-j), w = fade(z-k);
  return mix(
    mix(mix(at(i,j,k), at(i+1,j,k), u), mix(at(i,j+1,k), at(i+1,j+1,k), u), v),
    mix(mix(at(i,j,k+1), at(i+1,j,k+1), u), mix(at(i,j+1,k+1), at(i+1,j+1,k+1), u), v), w);
}
function field(x, y, z) {
  let value = 0, gain = .52;
  for (let i = 0; i < 5; i++) {
    value += gain * noise(x, y, z);
    [x, y, z] = [y*2.09+21, z*2.09-13, x*2.09+35];
    gain *= .49;
  }
  return value;
}

// A spherical field, including at the date line. Shear the cloud decks and
// wind filaments around local storm centres before sampling the finer weather.
function weather(lon, lat) {
  let x = Math.cos(lat)*Math.sin(lon), y = Math.sin(lat), z = Math.cos(lat)*Math.cos(lon);
  const high = field(x*66+1.4*noise(x*8,y*9,z*8), y*91, z*68);
  const sweep = .17 * Math.sin(7*y + 2*noise(x*2+19,y*2,z*2)) + .11*y;
  const co = Math.cos(sweep), si = Math.sin(sweep);
  [x,z] = [co*x+si*z, co*z-si*x];
  for (const [a,b,c,strength,width] of storms) {
    const dx=x-a, dy=y-b, dz=z-c;
    const turn = strength * Math.exp(-(dx*dx+dy*dy+dz*dz)*width);
    const s=Math.sin(turn), h=Math.cos(turn), d=(a*x+b*y+c*z)*(1-h);
    [x,y,z] = [h*x+s*(b*z-c*y)+a*d, h*y+s*(c*x-a*z)+b*d, h*z+s*(a*y-b*x)+c*d];
  }
  const wx = field(x*4+17, y*4, z*4);
  const wy = field(x*4, y*4+23, z*4);
  const flow = field(x*11+5*wx, y*19+5*wy, z*12+3*wx);
  const vapour = field(x*34+9*flow, y*43+10*flow, z*34+4*wy);
  const folds = Math.sin(42*flow + 9*wx + 4*vapour);
  return Math.max(0, Math.min(1, .49 + (flow-.49)*1.18 + (vapour-.49)*.88 + (high-.49)*.65 + .036*folds));
}
const storms = [[.90,.07,2.5,24], [1.29,-.24,-2.1,49], [.67,-.42,1.6,33],
  [1.48,.36,-2.4,28], [-1.4,.25,3.3,21], [2.9,-.15,2.7,32]].map(([lon,lat,s,w]) =>
  [Math.cos(lat)*Math.sin(lon), Math.sin(lat), Math.cos(lat)*Math.cos(lon), s, w]);
const pixels = Buffer.alloc(W*H);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  pixels[j*W+i] = Math.round(255*weather(((i+.5)/W-.5)*tau, (.5-(j+.5)/H)*Math.PI));
}
const target = fileURLToPath(new URL('../assets/orbit-weather.v1.webp', import.meta.url));
const encoded = spawnSync('ffmpeg', ['-v','error','-y','-f','rawvideo','-pixel_format','gray',
  '-video_size',`${W}x${H}`,'-i','pipe:0','-frames:v','1','-c:v','libwebp','-q:v','91',target], { input:pixels });
if (encoded.status !== 0) throw encoded.error ?? Error(encoded.stderr.toString());
console.log(target);
