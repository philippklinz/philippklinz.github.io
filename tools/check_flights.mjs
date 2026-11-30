import test from 'node:test';
import assert from 'node:assert/strict';
import {flightFrame,flights,clearance,posterTime,neptuneSystem} from '../assets/orbit-flight.mjs';

const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function project(f,aspect,ray){
  const [right,up,forward]=[0,3,6].map(i=>f.basis.slice(i,i+3));
  const z=dot(ray,forward);
  return [dot(ray,right)/(z*f.lens*aspect),dot(ray,up)/(z*f.lens),z];
}
for(const [id,shot] of Object.entries(flights)){
  if(id==='sun')continue;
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
    const apparentDiameter={venus:.7367,jupiter:.102,saturn:.0556,neptune:.0177};
    assert(Math.abs(degrees-apparentDiameter[id])<.002);
  });
}
test('Sun: each orbit starts at bare footpoints; separate jets rise before the crown fills',()=>{
  const period=2*Math.PI/flights.sun.rate;
  for(const t of [0,1.5,2,period+.25]){
    const f=flightFrame('sun',1,t);
    assert.equal(f.eruption[0],0);assert.deepEqual(f.fronts,[0,0]);
  }
  const first=flightFrame('sun',1,3), still=flightFrame('sun',1,posterTime('sun')), arch=flightFrame('sun',1,16);
  assert(first.fronts[0]>0 && first.fronts[1]===0);
  assert(still.fronts.every(v=>v>0 && v<.8),'the poster shows two incomplete jets');
  assert.deepEqual(arch.fronts,[1,1]);
  assert(first.eruption[0]<still.eruption[0] && still.eruption[0]<arch.eruption[0]);
  assert.equal(first.eruption[1],arch.eruption[1],'feet must not slide apart as the crown rises');
});
test('Sun: the ejection lifts off a visible limb, crosses the orbit in 3D, and passes behind the camera',()=>{
  const {encounter,distance}=flights.sun;
  for(const aspect of [320/844,1080/1920,16/9,21/9]){
    const origin=flightFrame('sun',aspect,0), source=origin.field.slice(6);
    assert(Math.abs(dot(source,origin.eye)-1)<1e-9,'launch site must start on the horizon');
    let priorHeight=0;
    for(const t of [5,posterTime('sun'),18,encounter-3,encounter,encounter+3]){
      const f=flightFrame('sun',aspect,t),[height,,radius,emission]=f.eruption;
      assert(Math.abs(Math.hypot(...f.eye)-distance)<1e-9 && distance>1);
      assert.deepEqual(f.field,origin.field);
      assert(height>priorHeight && emission>0);priorHeight=height;
      const delta=source.map((v,i)=>(1+height)*v-f.eye[i]), gap=Math.hypot(...delta);
      if(t===encounter){assert(gap<radius*.01,'camera must be inside the expanding tube');continue;}
      assert(gap>2*radius);
      const ray=delta.map(v=>v/gap),[x,y,z]=project(f,aspect,ray);
      if(t<encounter){
        assert(z>0 && Math.abs(x)<1 && Math.abs(y)<1,'approaching ejecta must stay in frame');
        const near=Math.min(gap,Math.max(0,-dot(f.eye,ray)));
        assert(Math.hypot(...f.eye.map((v,i)=>v+near*ray[i]))>1,'photosphere must not hide the apex');
      }else assert(z<0,'crossed material must fall behind the camera');
    }
  }
});
test('Venus: a moonless cloud limb bisects the disk; the whole Sun fits in both posters',()=>{
  for(const aspect of [1080/1920,2560/1440]){
    const contact=flightFrame('venus',aspect,flights.venus.sunrise);
    assert.equal(contact.moons.length,0);
    assert(Math.abs(contact.sunlight-.5)<1e-6);
    const f=flightFrame('venus',aspect,posterTime('venus')), [x,y,z]=project(f,aspect,f.sun);
    const r=Math.tan(f.sunRad)/(z*f.lens);
    assert(z>0 && Math.abs(x)+r/aspect<1 && Math.abs(y)+r<1);
    assert.equal(f.sunlight,1);
  }
});
test('Neptune: the visible high ice clears the shadow before the observer sees the solar disk',()=>{
  const {iceHeight:height,iceTip:[lon,lat]}=neptuneSystem,{polar,sunrise}=flights.neptune;
  const iceAt=t=>{
    const [bulk,shear]=flightFrame('neptune',1,t).weather, l=lon+bulk+shear*Math.sin(lat)**2;
    return [Math.sin(l)*Math.cos(lat),Math.sin(lat)*polar,Math.cos(l)*Math.cos(lat)].map(v=>v*(1+height));
  };
  const t=sunrise-2, ice=iceAt(t);
  for(const aspect of [320/844,16/9]){
    const f=flightFrame('neptune',aspect,t), deck=ice.map(v=>v/(1+height));
    assert(clearance(iceAt(0),f.sun,polar).distance<0,'ice core starts in shadow');
    assert(clearance(ice,f.sun,polar).distance>0 && clearance(deck,f.sun,polar).distance<0,'only high ice sees direct sunlight');
    assert.equal(f.sunlight,0);
    const delta=ice.map((v,i)=>v-f.eye[i]), ray=delta.map(v=>v/Math.hypot(...delta));
    const seg=clearance(f.eye,ray,polar), [px,py,depth]=project(f,aspect,ray);
    assert(seg.t>Math.hypot(...delta) || seg.distance>0,'camera can see the ice');
    assert(depth>0 && Math.abs(px)<1 && Math.abs(py)<1);
  }
});
test('Neptune: star-locked sunrise while a prograde spacecraft overtakes the weather',()=>{
  const {timeScale,radius}=neptuneSystem,shot=flights.neptune;
  const start=flightFrame('neptune',16/9,0), t=18, after=flightFrame('neptune',16/9,t);
  assert.deepEqual(after.basis,start.basis,'attitude must be inertial during sunrise');
  assert(Math.abs((Math.hypot(...start.eye)-1)*radius-15354)<2);
  const swept=Math.acos(dot(start.eye,after.eye)/shot.distance**2);
  assert(Math.abs(2*Math.PI*t*timeScale/swept/3600-5.36)<.01,'physical orbital period in hours');
  assert(after.eye[0]>start.eye[0],'eastward from the initial meridian');
  assert(after.weather[0]>0 && after.weather[0]+after.weather[1]<swept);
  const saturn=flightFrame('saturn',16/9,t);
  assert.equal(after.lens,saturn.lens);
  assert(Math.abs(after.sunRad/saturn.sunRad-.319)<.002);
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
