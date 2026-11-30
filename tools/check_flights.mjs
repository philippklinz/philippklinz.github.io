import test from 'node:test';
import assert from 'node:assert/strict';
import {flightFrame,flights,clearance} from '../assets/orbit-flight.mjs';

const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function project(f,aspect,ray){
  const [right,up,forward]=[0,3,6].map(i=>f.basis.slice(i,i+3));
  const z=dot(ray,forward);
  return [dot(ray,right)/(z*f.lens*aspect),dot(ray,up)/(z*f.lens),z];
}
for(const [id,shot] of Object.entries(flights)){
  test(`${id}: a fixed distant Sun rises across a real limb in the opening shot`,()=>{
    const first=flightFrame(id,1,0), after=flightFrame(id,1,shot.sunrise+2);
    assert.equal(first.sunlight,0);assert.equal(after.sunlight,1);
    assert.deepEqual(first.sun,after.sun);assert.notDeepEqual(first.eye,after.eye);
    for(const aspect of [320/844,390/844,16/9,21/9]){
      const f=flightFrame(id,aspect,shot.sunrise);
      const [x,y,z]=project(f,aspect,f.sun);
      assert(z>0 && Math.abs(x)<1 && Math.abs(y)<1,'sunrise must be on screen');
      if(aspect<.6) assert((1-y)/2<.20,'portrait sunrise above the open dossier');
      assert(Math.abs(clearance(f.eye,f.sun,f.polar).distance)<1e-8);
    }
    const degrees=2*first.sunRad*180/Math.PI;
    assert(Math.abs(degrees-(id==='jupiter'?.102:.0556))<.002);
  });
}
test('at least one Galilean moon clears Jupiter and the image edge during sunrise',()=>{
  for(const aspect of [390/844,16/9]){
    const f=flightFrame('jupiter',aspect,8);
    assert(f.moons.some(m=>{
      const delta=f.eye.map((v,i)=>m[i]-v), d=Math.hypot(...delta);
      const ray=delta.map(x=>x/d), [x,y,z]=project(f,aspect,ray);
      return z>0 && Math.abs(x)<1 && Math.abs(y)<1 && clearance(f.eye,ray,f.polar).distance>0;
    }));
  }
});
