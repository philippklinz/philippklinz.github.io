import test from 'node:test';
import assert from 'node:assert/strict';
import {flightFrame,flights,clearance,posterTime} from '../assets/orbit-flight.mjs';

const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function project(f,aspect,ray){
  const [right,up,forward]=[0,3,6].map(i=>f.basis.slice(i,i+3));
  const z=dot(ray,forward);
  return [dot(ray,right)/(z*f.lens*aspect),dot(ray,up)/(z*f.lens),z];
}
for(const [id,shot] of Object.entries(flights)){
  test(`${id}: a fixed distant Sun rises across a real limb in the opening shot`,()=>{
    const first=flightFrame(id,1,0), after=flightFrame(id,1,shot.sunrise+4);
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
    const apparentDiameter={venus:.7367,jupiter:.102,saturn:.0556};
    assert(Math.abs(degrees-apparentDiameter[id])<.002);
  });
}
test('Venus: a moonless cloud limb bisects the disk; the whole Sun fits in both posters',()=>{
  for(const aspect of [1080/1920,2560/1440]){
    const contact=flightFrame('venus',aspect,flights.venus.sunrise);
    assert.equal(contact.moons.length,0);
    assert(Math.abs(contact.sunlight-.5)<1e-6);
    const f=flightFrame('venus',aspect,posterTime), [x,y,z]=project(f,aspect,f.sun);
    const r=Math.tan(f.sunRad)/(z*f.lens);
    assert(z>0 && Math.abs(x)+r/aspect<1 && Math.abs(y)+r<1);
    assert.equal(f.sunlight,1);
  }
});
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
