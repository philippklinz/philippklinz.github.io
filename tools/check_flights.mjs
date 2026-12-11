import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {flightFrame,flightChart,flights,clearance,diffuseExposure,posterTime,mercurySystem,marsSystem,neptuneSystem,uranusSystem} from '../assets/orbit-flight.mjs';
import {chartTrack,orbitalReadings} from '../assets/orbit-chart.mjs';
import {composeBasis,dragRotation,screenPose,relativeLook,uprightReference,seatedLook} from '../assets/orbit-look.mjs';
import {readCupola,cupolaLens} from '../assets/orbit-cupola.mjs';
import {jovianSatellites} from '../assets/orbit-jovian.mjs';
import {unpackStars} from '../assets/orbit-sky.mjs';
import {icrfBasis,icrfToScene} from '../assets/orbit-sky-frame.mjs';
import {solarIrradiance,relativeSun} from '../assets/orbit-light.mjs';

test('mean direct sunlight has one physical scale from Mercury to Neptune',()=>{
  const watts={mercury:9083,venus:2601,mars:586,jupiter:50.3,saturn:14.8,uranus:3.69,neptune:1.51};
  for(const [id,value] of Object.entries(watts)){
    const flux=solarIrradiance(flights[id].au);
    assert(Math.abs(flux-value)<.01*value);
    assert(Math.abs(relativeSun(flights[id].au)*50.333-flux)<.001*value);
  }
});

const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const readingsAt=(id,t)=>{
  const chart=flightChart(id);
  return orbitalReadings(chart,chartTrack(chart,t,flightFrame(id,1,t).eye));
};
test('orbit instruments: circular reference heights, equatorial inclination and constant physical speed',()=>{
  for(const id of Object.keys(flights)){
    const a=readingsAt(id,1),b=readingsAt(id,40);
    assert.equal(a.e,0);
    assert(a.pe>0 && a.pe===a.ap && a.period>0 && a.v>0);
    assert(Math.abs(a.v-b.v)<1e-8);
    const size=flightChart(id).body.radius+a.pe;
    assert(Math.abs(a.v*a.period-2*Math.PI*size)<1e-7);
    if(flights[id].latitude!=null)assert(Math.abs(a.i-Math.abs(flights[id].latitude))<1e-7);
  }
  assert.equal(Math.round(readingsAt('mercury',0).pe),300);
});
test('Mars burn raises apoapsis, preserves periapsis and matches physical velocity on the outer arc',()=>{
  const start=readingsAt('mars',95.999),burn=readingsAt('mars',96),far=readingsAt('mars',272);
  assert(Math.abs(start.pe-burn.pe)<1e-7 && Math.abs(start.pe-577.35)<.01);
  assert(Math.abs(burn.ap-7500)<1e-7 && Math.abs(burn.e-.46555)<1e-5);
  assert(Math.abs(start.i-25.953)<.001 && start.i===far.i);
  assert(Math.abs(burn.v-start.v-.69)<.01 && Math.abs(far.v-1.45)<.01);
  assert.equal(Math.round(far.period/60),324);
  // At this point the flight clock advances 64 physical seconds per shot second.
  const dt=.001,lo=flightFrame('mars',1,272-dt).eye,hi=flightFrame('mars',1,272+dt).eye;
  assert(Math.abs(far.v-Math.hypot(...hi.map((x,i)=>x-lo[i]))*marsSystem.radius/(2*dt*64))<1e-6);
});
test('navigation chart: projected marker lies on its plotted path, including the Mars burn and repeated laps',()=>{
  for(const id of Object.keys(flights)){
    const chart=flightChart(id);
    for(const t of [0,posterTime(id),95.99,96,96.01,272,999,3600]){
      const {eye}=flightFrame(id,390/844,t);
      const p=chartTrack(chart,t,eye),u=p.begin+p.phase;
      assert(Math.abs(Math.hypot(p.x,p.y)-Math.hypot(...eye))<1e-8,id+' projection');
      assert(p.phase<=p.end+1e-9,id+' unflown arc');
      assert(Math.hypot(p.x-p.a*(Math.cos(u)-p.e),p.y-p.b*Math.sin(u))<1e-8,id+' orbit');
      assert.equal(p.transfer,id==='mars' && t>=marsSystem.departure);
    }
  }
});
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
    const apparentDiameter={mercury:1.3767,venus:.7367,mars:.3497,jupiter:.102,saturn:.0556,uranus:.0278,neptune:.0177};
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
test('Sun: the cockpit cue and a small change in attitude are confined to each crossing',()=>{
  const {rate,encounter}=flights.sun, period=2*Math.PI/rate;
  const at=t=>flightFrame('sun',16/9,t);
  // Pitch relative to the local horizon removes the steady motion of the orbit.
  const pitch=f=>Math.asin(dot(f.basis.slice(6),f.eye)/Math.hypot(...f.eye)),trim=pitch(at(0));
  for(const lap of [0,period]){
    const pass=offset=>at(lap+encounter+offset);
    for(const offset of [-3,3]){
      assert.equal(pass(offset).flareContact,0);
      assert(Math.abs(pitch(pass(offset))-trim)<1e-10);
    }
    assert.equal(pass(0).flareContact,1);
    const angles=Array.from({length:21},(_,i)=>pitch(pass((i-10)/10)));
    assert(Math.max(...angles)-Math.min(...angles)>.002,'visible buffet inside the crown');
    assert(angles.every(p=>Math.abs(p-trim)<Math.PI/180),'less than a degree of pitch');
  }
});
test('Free look: turn back towards the plasma crown from the same point on the orbit',()=>{
  const aspect=16/9,f=flightFrame('sun',aspect,flights.sun.encounter+3);
  const toCrown=f.field.slice(6).map((v,i)=>v*(1+f.eruption[0])-f.eye[i]);
  const [x,y,z]=[0,3,6].map(i=>dot(toCrown,f.basis.slice(i,i+3)));
  assert(z<0,'the crown has passed behind the guided camera');
  const look=dragRotation(Math.atan2(x,z),Math.atan2(y,Math.hypot(x,z)));
  const [u,v,depth]=project({...f,basis:composeBasis(f.basis,look)},aspect,toCrown);
  assert(depth>0 && Math.abs(u)<1e-10 && Math.abs(v)<1e-10);
});
test('Device look: upright at eye level matches Auto even after a flat or tilted start',()=>{
  const close=(a,b)=>a.forEach((v,i)=>assert(Math.abs(v-b[i])<1e-10));
  // Same physical heading in portrait and both landscape orientations.
  const portrait=tilt=>screenPose(35,tilt,0,0);
  const left=tilt=>screenPose(125,0,-tilt,90);
  const right=tilt=>screenPose(305,0,tilt,270);
  for(const hold of [portrait,left,right]){
    for(const start of [0,55,78,90]){
      const neutral=uprightReference(hold(start));
      close(relativeLook(neutral,hold(90)),[1,0,0,0,1,0,0,0,1]);
      close(relativeLook(neutral,hold(0)).slice(6),[0,-1,0]);
      close(relativeLook(neutral,hold(60)).slice(6),[0,-.5,Math.sqrt(.75)]);
      close(relativeLook(neutral,screenPose(35,120,0,0)).slice(6),[0,.5,Math.sqrt(.75)]);
      close(relativeLook(neutral,screenPose(305,90,0,0)).slice(6),[1,0,0]);
    }
  }
});
test('Cupola: the shipped mesh has an open centre and six separate open side windows from the seat',async()=>{
  const file=await readFile(new URL('../assets/cupola-proportionen-v3.glb',import.meta.url));
  const {parts,images}=readCupola(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
  assert(parts.some(p=>p.colours) && images.length===3,'authored trim colours and embedded relief');
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const faces=[];
  for(const p of parts){
    for(let i=0;i<p.indices.length;i+=3){
      const [a,b,c]=[0,1,2].map(k=>p.positions.subarray(p.indices[i+k]*3,p.indices[i+k]*3+3));
      // Edge planes through the origin bound the cone of rays that hit this
      // triangle. Negative determinants select CCW faces towards the seat.
      const bc=cross(b,c);
      if(dot(a,bc)<-1e-10)faces.push([bc,cross(c,a),cross(a,b)]);
    }
  }
  const rad=Math.PI/180;
  const obstructed=(angle,bearing)=>{
    const r=Math.sin(angle*rad),ray=[r*Math.cos(bearing*rad),r*Math.sin(bearing*rad),-Math.cos(angle*rad)];
    return faces.some(edges=>edges.every(edge=>dot(edge,ray)<1e-9));
  };
  assert(!obstructed(0,0),'no pane or cap across the seat axis');
  for(let az=0;az<360;az+=60){
    assert(!obstructed(30,az) && obstructed(35.5,az),'clear aperture bounded by the front rim');
    assert(!obstructed(48,az) && obstructed(48,az+30),'six side windows separated by opaque struts');
  }
});
test('Cupola: finite seat stops, with the same 72° short-edge field in portrait and landscape',()=>{
  const rad=Math.PI/180;
  for(const a of [390/844,1,16/9])assert(Math.abs(2*Math.atan(cupolaLens(a)*Math.min(1,a))/rad-72)<1e-9);
  for(const [yaw,pitch] of [[0,0],[12,-9],[56,43],[-66,-46]]){
    const [x,y,z]=seatedLook(dragRotation(yaw*rad,pitch*rad)).slice(6);
    assert(Math.abs(Math.atan2(x,z)/rad-Math.max(-30,Math.min(30,yaw)))<1e-8);
    assert(Math.abs(Math.asin(y)/rad-Math.max(-20,Math.min(20,pitch)))<1e-8);
  }
});
test('Mercury: the stable dawn view gives way to a low pass over Rachmaninoff',()=>{
  const {radius,altitude,basin}=mercurySystem,rad=Math.PI/180;
  for(const a of [320/844,1080/1920,1,16/9,21/9]){
    const at=t=>flightFrame('mercury',a,t),first=at(0),dawn=at(flights.mercury.sunrise);
    assert.deepEqual(first.basis,dawn.basis,'no pan across the rising disk');
    assert.equal(first.moons.length,0);
    const still=at(posterTime('mercury')),[sx,sy,sz]=project(still,a,still.sun),r=still.sunRad/(sz*still.lens);
    assert(sz>0 && Math.abs(sx)+r/a<1 && Math.abs(sy)+r<1,'entire photosphere in both wallpaper framings');
    for(const f of [still,at(60)]){
      assert(Math.abs((Math.hypot(...f.eye)-1)*radius-altitude)<1e-8);
      const lon=basin[0]+Math.atan2(f.spin[1],f.spin[0]),lat=basin[1];
      // Check the ~290 km enclosing rim, not just a label at its centre.
      for(let j=0;j<12;j++){
        const l=lon+3.45*rad*Math.cos(j*Math.PI/6)/Math.cos(lat),b=lat+3.45*rad*Math.sin(j*Math.PI/6);
        const n=[Math.cos(b)*Math.sin(l),Math.sin(b),Math.cos(b)*Math.cos(l)];
        const ray=n.map((v,i)=>v-f.eye[i]),[x,y,z]=project(f,a,ray);
        assert(dot(n,ray)<0 && z>0 && Math.max(Math.abs(x),Math.abs(y))<1,'basin in view above the geometric horizon');
      }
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
// Three landmarks sampled from the MOLA tile, elevations in km. At equinox
// the solar ray above the apron runs due east into the much higher scarp.
function marsSite(f,longitude,latitude,height){
  const lat=latitude*Math.PI/180,lon=longitude*Math.PI/180+Math.atan2(f.spin[1],f.spin[0]);
  const n=[Math.cos(lat)*Math.sin(lon),Math.sin(lat),Math.cos(lat)*Math.cos(lon)];
  const r=1/Math.hypot(n[0],n[1]/f.polar,n[2])+height/marsSystem.radius;
  return n.map(v=>r*v);
}
test('Mars: Olympus breaks the limb to the left of the rising disk; the camera then frames its shadow',()=>{
  for(const a of [320/844,1080/1920,16/9,21/9]){
    const opening=flightFrame('mars',a,0),contact=flightFrame('mars',a,flights.mars.sunrise);
    assert.deepEqual(opening.basis,contact.basis,'inertial pointing across first light');
    const ray=(f,p)=>p.map((v,i)=>v-f.eye[i]);
    for(const f of [opening,contact]){
      const top=ray(f,marsSite(f,226.97,17.34,21.17)),len=Math.hypot(...top);
      assert(clearance(f.eye,top.map(v=>v/len),f.polar).distance*marsSystem.radius>4,'visible relief in km');
      const [x,y,z]=project(f,a,top),[sx]=project(f,a,f.sun);
      assert(z>0 && Math.abs(x)<1 && Math.abs(y)<1 && x<sx);
    }
    const f=flightFrame('mars',a,88),apron=marsSite(f,220.6,17.34,-1.05),scarp=marsSite(f,221.4,17.34,5.2);
    for(const p of [apron,marsSite(f,226.97,17.34,21.17)]){
      const [x,y,z]=project(f,a,ray(f,p));
      assert(z>0 && Math.abs(x)<1 && Math.abs(y)<1,'shadow receiver and summit in frame');
    }
    const elevation=v=>Math.asin(dot(v,apron)/(Math.hypot(...v)*Math.hypot(...apron)));
    const alt=elevation(f.sun),horizon=elevation(scarp.map((v,i)=>v-apron[i]));
    assert(alt>f.sunRad && horizon>alt+f.sunRad,'a sunlit plain whose direct light is blocked by the western scarp');
  }
});
test('Mars: the prograde impulse joins the low pass to a bound ellipse',()=>{
  const {radius,gm,day,departure,apoapsisAltitude}=marsSystem;
  const at=t=>flightFrame('mars',1,t),rp=flights.mars.distance*radius,ra=radius+apoapsisAltitude;
  function velocity(t){
    const a=at(t),b=at(t+.01);
    // Measure physical seconds from the motion of the mapped ground, so the
    // energy check also catches a mismatch between the spin and flight clocks.
    const angle=Math.atan2(a.spin[0]*b.spin[1]-a.spin[1]*b.spin[0],dot(a.spin,b.spin));
    return b.eye.map((v,i)=>(v-a.eye[i])*radius/(angle*day/(2*Math.PI)));
  }
  const before=velocity(departure-.01),after=velocity(departure);
  assert(dot(before,after)/(Math.hypot(...before)*Math.hypot(...after))>.99999,'tangential burn');
  assert(Math.hypot(...after)>1.15*Math.hypot(...before),'speed gain at departure');
  assert(Math.abs(Math.hypot(...at(departure).eye)*radius-rp)<1e-6);
  assert(Math.abs(Math.hypot(...at(272).eye)*radius-ra)<3,'first apoapsis');
  for(const t of [departure,130,220,272,385,424,900,3600]){
    const r=Math.hypot(...at(t).eye)*radius,v=velocity(t);
    assert(r>=rp-1e-6 && r<=ra+1e-6);
    assert(Math.abs(dot(v,v)-gm*(2/r-2/(rp+ra)))<.003,'coasting orbital energy');
  }
});
test('Mars: the whole disk stays in frame as the Sun sets on the inbound leg',()=>{
  for(const aspect of [320/844,1080/1920,1,16/9,21/9]){
    const at=t=>flightFrame('mars',aspect,t),outer=at(272),crescent=at(370),night=at(380);
    assert(Math.hypot(...outer.eye)>Math.hypot(...crescent.eye) && Math.hypot(...crescent.eye)>Math.hypot(...night.eye));
    assert.equal(crescent.sunlight,1);assert.equal(night.sunlight,0);
    const [sx,sy,sz]=project(crescent,aspect,crescent.sun);
    assert(sz>0 && Math.max(Math.abs(sx),Math.abs(sy))<1,'approaching solar disk is visible');
    for(const f of [outer,crescent,night]){
      const [x,y,z]=project(f,aspect,f.eye.map(v=>-v)),w=aspect*f.lens,h=f.lens;
      // Distance from the planet centre to the nearest side of each pair of
      // frustum planes, in equatorial radii. Include even the unlit limb.
      assert(z>0 && (1-Math.abs(x))*z*w/Math.hypot(1,w)>1 && (1-Math.abs(y))*z*h/Math.hypot(1,h)>1);
    }
  }
});
test('Uranus: the opening holds on the Sun as it emerges through the rings',()=>{
  const at=t=>flightFrame('uranus',16/9,t);
  assert.deepEqual(at(0).basis,at(18).basis,'star-locked attitude at first light');
  // Where does the actual line of sight to the Sun pierce the equator?
  // At dawn it passes through the dusty zeta region; then it sweeps across
  // even the apse-to-apse radius range of the last dense ring, epsilon.
  const intercept=f=>{
    const t=-f.eye[1]/f.sun[1];
    assert(t>0);
    return Math.hypot(f.eye[0]+t*f.sun[0],f.eye[2]+t*f.sun[2])*uranusSystem.radius;
  };
  const dawn=intercept(at(flights.uranus.sunrise));
  assert(dawn>37500 && dawn<41400);
  assert(intercept(at(23))<50700 && intercept(at(25))>51600);
  for(const aspect of [320/844,16/9,21/9]){
    const f=flightFrame('uranus',aspect,24),[x,y,z]=project(f,aspect,f.sun);
    assert(f.sunlight===1 && z>0 && Math.max(Math.abs(x),Math.abs(y))<1,'planet clears the solar ray and the camera still sees it');
  }
});
test('Uranus: the steep orbit opens up the rings and later crosses their plane outside epsilon',()=>{
  const radius=f=>Math.hypot(...f.eye);
  const high=flightFrame('uranus',1,105);
  assert(high.eye[1]/radius(high)>.94,'more than 70° above the ring plane');
  const before=flightFrame('uranus',1,183),after=flightFrame('uranus',1,188);
  assert(before.eye[1]>0 && after.eye[1]<0);
  for(const f of [high,before,after])assert(Math.abs(radius(f)-flights.uranus.distance)<1e-10 && radius(f)>2.02);
  // The full main ring system must fit even in the portrait wallpaper.
  for(const aspect of [320/844,1080/1920,1,16/9,21/9]){
    const f=flightFrame('uranus',aspect,posterTime('uranus'));
    for(let i=0;i<64;i++){
      const a=i*Math.PI/32,p=[2.02*Math.cos(a),0,2.02*Math.sin(a)];
      const [x,y,z]=project(f,aspect,p.map((v,k)=>v-f.eye[k]));
      assert(z>0 && Math.max(Math.abs(x),Math.abs(y))<1,'outer edge of epsilon in frame');
    }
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
test('Jupiter: all eight moons reach their independent Horizons positions eight physical hours later',()=>{
  // 2026-Feb-20 20:24 TDB, JUP365, rotated into the fixed scene frame (km).
  const check=[[516,20772.9,-1.1,126395.8],[515,69550.7,-6.9,108586.7],
    [505,26972.7,1163.7,179531.5],[514,-176080.6,3818.9,139843.1],
    [501,129894.1,76.3,400124.5],[502,88584.4,1713.8,-659437.8],
    [503,382073.4,752.2,-999108.8],[504,-1717244.7,-7575.,-775189.0]];
  const flightTime=8*3600/15.602796877,far=flightFrame('jupiter',1,flightTime);
  assert.equal(far.moons.length,8);
  for(const [i,[id,x,y,z]] of check.entries()){
    const m=far.moons[i];assert.equal(jovianSatellites[i].id,id);
    assert(Math.hypot(m[0]*71492-x,m[1]*71492-y,m[2]*71492-z)<5,`position of ${id} off by over 5 km`);
  }
  flightFrame('jupiter',1,0); // Back/Forward, pause and 8× speed must not shift the phases.
  flightFrame('jupiter',1,942.7);
  assert.deepEqual(flightFrame('jupiter',390/844,flightTime).moons,far.moons);
});
test('Jupiter: Europa and Ganymede clear the limb together in the opening shot',()=>{
  for(const aspect of [320/844,390/844,16/9]){
    const f=flightFrame('jupiter',aspect,8);
    for(const id of [502,503]){
      const m=f.moons[jovianSatellites.findIndex(s=>s.id===id)];
      const delta=f.eye.map((v,i)=>m[i]-v), d=Math.hypot(...delta);
      const ray=delta.map(x=>x/d), [x,y,z]=project(f,aspect,ray);
      assert(z>0 && Math.abs(x)<1 && Math.abs(y)<1 && clearance(f.eye,ray,f.polar).distance>0);
    }
  }
});
test('Jupiter: the off-screen Sun passes behind Europa as seen from the camera',()=>{
  const a=16/9,at=t=>flightFrame('jupiter',a,t);
  const eclipse=at(173),[x,y,z]=project(eclipse,a,eclipse.sun);
  assert(z<=0 || Math.abs(x)>1 || Math.abs(y)>1,'Sun outside the shot');
  assert(clearance(eclipse.eye,eclipse.sun,eclipse.polar).distance>0,'planet itself clears the Sun');
  assert.equal(at(165).sunlight,1);
  assert(at(170).sunlight>0 && at(170).sunlight<1,'partial eclipse');
  assert.equal(eclipse.sunlight,0);
  assert.equal(at(180).sunlight,1);
});
test('Sky: the shipped catalogue locates Orion’s belt, retains photometry and advances high proper motion to J2000',async()=>{
  const file=await readFile(new URL('../assets/sky/bright-stars.v1.bin',import.meta.url));
  const points=unpackStars(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
  assert.equal(points.length/5,8926);
  const deg=Math.PI/180;
  for(const [name,ra,de,v,bv] of [
    ['Mintaka',83.00167,-.29909,2.25,-.175],['Alnilam',84.05339,-1.20192,1.69,-.184],
    ['Alnitak',85.18970,-1.94258,1.74,-.199],['Betelgeuse',88.79294,7.40706,.45,1.500],
    ['Rigel',78.63447,-8.20164,.18,-.030],['61 Cyg A',316.72476,38.74942,5.20,1.069]
  ]){
    const dir=[Math.cos(ra*deg)*Math.cos(de*deg),Math.sin(ra*deg)*Math.cos(de*deg),Math.sin(de*deg)];
    const hits=[];
    for(let i=0;i<points.length;i+=5){
      // Half a quantisation step is 9.9″ in RA, 4.9″ in declination.
      if(Math.hypot(...dir.map((n,j)=>points[i+j]-n))<12*deg/3600)hits.push(i);
    }
    assert.equal(hits.length,1,`${name} missing or drawn twice`);
    assert(Math.abs(points[hits[0]+3]-v)<.001 && Math.abs(points[hits[0]+4]-bv)<.001,name);
  }
});
test('Sky: all eight scene frames preserve handedness, and a head turn projects the same inertial direction',()=>{
  const ray=[0,1,0]; // RA 6h, declination 0
  for(const id of Object.keys(flights)){
    const b=icrfBasis(id),x=b.slice(0,3),y=b.slice(3,6),z=b.slice(6);
    const xy=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];
    assert(Math.abs(dot(xy,z)-1)<1e-12,id);
    const world=icrfToScene(id,ray),f=flightFrame(id,390/844,173);
    for(const look of [dragRotation(-.4,-.17),relativeLook(screenPose(30,90,0,0),screenPose(40,102,-10,0))]){
      const camera=composeBasis(f.basis,look),inertial=composeBasis(b,camera);
      for(const i of [0,3,6])assert(Math.abs(dot(world,camera.slice(i,i+3))-dot(ray,inertial.slice(i,i+3)))<1e-12,id);
    }
  }
});
test('Sky: a brief totality restores point sources; the diffuse band needs sustained planetary shadow',()=>{
  const at=(id,t,aspect=16/9)=>diffuseExposure(id,t,flightFrame(id,aspect,t));
  assert.equal(flightFrame('jupiter',1,173).sunlight,0);
  assert(at('jupiter',173)<.07 && at('jupiter',1584)>.9);
  assert.equal(at('sun',9),0);
  // Traverse Saturn's shadow edge; direct links and replay in portrait agree.
  const times=[1966,1975,1988,2008,2020],gains=times.map(t=>at('saturn',t));
  assert(gains[0]<.07 && gains[2]>.45 && gains[2]<.6 && gains[4]===1);
  assert(gains.every((v,i)=>!i || v>gains[i-1]));
  for(let i=times.length-1;i>=0;i--)assert.equal(at('saturn',times[i],390/844),gains[i]);
  // An 11 s Uranian umbra falls entirely between the ends of the lookback.
  const partial=at('uranus',362);
  assert(partial>.14 && partial<.25 && Math.abs(at('uranus',380)-partial)<.001);
  assert(at('uranus',401)<.07);
});
