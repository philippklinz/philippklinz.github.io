import {jupiterGravity,jovianPositions,jovianSatellites} from './orbit-jovian.mjs';
// Distances inside a shot are in equatorial planet radii. Camera paths and
// lighting are composed; the Jovian satellites share a dated Horizons epoch.
const rad = Math.PI / 180;
const AU = 149597870.7, sunRadius = 695700;
const unit = a => { const n=Math.hypot(...a); return a.map(x=>x/n); };
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const blend = (a,b,x,y) => a.map((v,i)=>v*x+b[i]*y);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const solarOrbit=1.42, encounter=30; // solar radii; seconds of composed flight
// The MESSENGER DEM uses a 2439.4 km sphere. This is a composed dawn pass
// near the northern peak-ring basin, not a reconstruction of MESSENGER's orbit.
export const mercurySystem={radius:2439.4,gm:22031.87,altitude:300,day:58.646*86400,
  dawn:53.7*rad,basin:[57.6*rad,27.6*rad],dawnScale:6,cruiseScale:13};
const mercuryDistance=1+mercurySystem.altitude/mercurySystem.radius;
const mercuryMotion=Math.sqrt(mercurySystem.gm/(mercurySystem.radius+mercurySystem.altitude)**3);
// Uranus: +Y is the spin axis; the main rings are in XZ. The camera climbs
// from a grazing view of that plane to a high-latitude view of the ring system.
export const uranusSystem={radius:25559, gm:5793950, orbit:3.9, day:17.24*3600,
  tilt:97.77*rad, startPhase:-80*rad, dawnScale:16, cruiseScale:256};
const uranusMotion=Math.sqrt(uranusSystem.gm/(uranusSystem.orbit*uranusSystem.radius)**3);
// Neptune: lengths in km, GM in km³/s², periods in physical seconds.
// The same exposure clock drives the spacecraft, rotation and zonal winds.
export const neptuneSystem={
  radius:24764, gm:6835100, orbit:1.62, day:16.11*3600, timeScale:5,
  iceHeight:50/24764, iceTip:[46.60*rad,.36*rad] // body-fixed lon/lat of a crest near dawn
};
const neptuneRate=neptuneSystem.timeScale*Math.sqrt(neptuneSystem.gm/(neptuneSystem.orbit*neptuneSystem.radius)**3);
export const marsSystem={radius:3396.19,gm:42828.4,day:88642.7,
  summit:[226.97*rad,17.34*rad], dawnMeridian:222.8*rad,
  departure:96, apoapsisAltitude:7500}; // flight seconds; km above the reference equator

// Model reference radii (km) and central-body GM (km³/s²), without moons.
// The Venus shader's unit sphere is its cloud deck, not the rocky surface.
export const flightBodies={
  sun:{radius:sunRadius,gm:132712440041.3}, mercury:mercurySystem,
  venus:{radius:6120,gm:324858.592}, mars:marsSystem, jupiter:jupiterGravity,
  saturn:{radius:60268,gm:37931206.23}, uranus:uranusSystem, neptune:neptuneSystem
};

export const defaultFlight = 'saturn';
export const flights = {
  sun: { number:'00', posterVersion:6, distance:solarOrbit, latitude:8, lens:.36,
    rate:Math.acos(1/solarOrbit)/encounter, encounter },
  mercury: {number:'01', posterVersion:6, distance:mercuryDistance, polar:1, au:.38710, lens:.19,
    rate:mercuryMotion*mercurySystem.dawnScale, sunrise:11, moons:[]},
  // For Venus the visible radius is the opaque cloud deck, not the rocky surface.
  venus: { number:'02', posterVersion:6, distance:1.62, polar:1,
    au:.72333, latitude:9, lens:.235, rate:.0028, sunrise:6.5, roll:-.22,
    limbAngle:.20, edge:[.65,.72], pitch:[-.076,.035], moons:[] },
  mars: { number:'04', posterVersion:7, distance:1.17, polar:3376.2/marsSystem.radius, au:1.52368, lens:.151,
    rate:Math.sqrt(marsSystem.gm/(1.17*marsSystem.radius)**3), sunrise:10, moons:[] },
  jupiter: { number:'05', posterVersion:10, distance:1.94, polar:66854/71492,
    au:5.20, latitude:-12, lens:.235, rate:.0034, sunrise:5.5, roll:-.115,
    limbAngle:-.286741317, edge:[.52,.74], pitch:[-.305,-.085],
     moons:jovianSatellites },
  saturn: { number:'06', posterVersion:9, distance:3.25, polar:54364/60268,
    au:9.58, latitude:24, lens:.26, rate:.0029, sunrise:6.5, roll:.155,
    limbAngle:.25, edge:[.71,.665], pitch:[-.122,-.013],
    moons:[[20.27,.04273,160,15.945], [8.74,.01267,166,4.518]] }, // Titan, Rhea
  uranus: { number:'07', posterVersion:5, distance:uranusSystem.orbit, polar:24973/uranusSystem.radius,
    au:19.2, latitude:72, lens:.194, rate:uranusSystem.dawnScale*uranusMotion, sunrise:9,
    limbAngle:-1.13, phase0:uranusSystem.startPhase, moons:[] },
  neptune: { number:'08', posterVersion:8, distance:neptuneSystem.orbit, polar:24341/neptuneSystem.radius,
    au:30.07, latitude:-17, lens:.26, rate:neptuneRate, sunrise:11, roll:-1.17,
    limbAngle:.28, limbOffset:[.928,.64], pitch:[.110,.344], moons:[] }
};
export const posterFormats = {
  wide: {label:'Wide', width:2560, height:1440},
  tall: {label:'Tall', width:1080, height:1920}
};
export const solarAsset = (id,format,ext='webp') => `assets/solar/${id}-${format}.v${flights[id].posterVersion??1}.${ext}`;
// Catch the first jets, the sunlit Rachmaninoff rim, Olympus dawn or Uranus's open rings.
export const posterTime = id => id==='sun'?9:id==='mercury'?46:id==='mars'?10.5:id==='uranus'?126:18;

function axes(f,theta) {
  const l=f.latitude*rad, start=[0,Math.sin(l),Math.cos(l)], east=[1,0,0];
  return { radial:blend(start,east,Math.cos(theta),Math.sin(theta)),
    tangent:blend(start,east,-Math.sin(theta),Math.cos(theta)), north:cross(start,east) };
}
// Signed impact parameter of a ray against an oblate planet. A negative value
// means the planet blocks the ray; useful for both eclipses and the lens halo.
export function clearance(eye,dir,polar) {
  const o=[eye[0],eye[1]/polar,eye[2]], d=[dir[0],dir[1]/polar,dir[2]];
  const t=Math.max(0,-dot(o,d)/dot(d,d));
  return { distance:Math.hypot(...blend(o,d,1,t))-1, t };
}
// Fraction of a small solar disk above a straight edge, in units of disk radius.
function diskAbove(x){
  x=Math.max(-1,Math.min(1,x));
  return (Math.acos(-x)+x*Math.sqrt(1-x*x))/Math.PI;
}
function moonTransmission(eye,sun,sunRad,[x,y,z,r]){
  const delta=[x-eye[0],y-eye[1],z-eye[2]],along=dot(delta,sun);
  if(along<=0)return 1;
  const separation=Math.hypot(...blend(delta,sun,1,-along)),solar=along*Math.tan(sunRad);
  if(separation>=r+solar)return 1;
  const k=r/solar;
  if(separation<=Math.abs(r-solar))return 1-Math.min(1,k*k);
  // Partial overlap: subtract the two circular segments cut by the common chord.
  const b=separation/solar,edge=(b*b+1-k*k)/(2*b);
  return Math.max(0,diskAbove(edge)-k*k*diskAbove((edge-b)/k));
}
function sunriseDirection(f) {
  const {radial,tangent,north}=axes(f,f.sunrise*f.rate+(f.phase0??0)), eye=radial.map(x=>x*f.distance);
  const vertical=f.limbAngle;
  const az=blend(tangent,north,Math.cos(vertical),Math.sin(vertical));
  // The centre of the solar disk crosses the limb at f.sunrise. Its upper
  // edge appears earlier. The light direction stays fixed throughout the shot.
  let lo=0, hi=Math.PI/2;
  for (let i=0;i<40;i++) {
    const mid=(lo+hi)/2, ray=blend(radial,az,-Math.cos(mid),Math.sin(mid));
    if (clearance(eye,ray,f.polar).distance<0) lo=mid; else hi=mid;
  }
  return blend(radial,az,-Math.cos(hi),Math.sin(hi));
}
const suns=Object.fromEntries(Object.entries(flights).filter(([,f])=>f.limbAngle!=null).map(([id,f])=>[id,sunriseDirection(f)]));
// One spacecraft revolution corresponds to one physical circular orbital period.
const jovianClock=flights.jupiter.rate*Math.sqrt((flights.jupiter.distance*jupiterGravity.radius)**3/jupiterGravity.gm);

// The diffuse band needs longer darkness than a point source. Use the share
// of the previous 45 flight seconds spent in planetary umbra; this makes
// a direct link, a paused frame and slow motion agree. Short moon and ring
// occultations still bring back the bright stars via the live exposure meter.
const umbraCache=new Map();
export function diffuseExposure(id,seconds,frame){
  if(id==='sun')return 0;
  const window=45,block=window*Math.floor(seconds/window);
  let span=umbraCache.get(id);
  if(span?.block!==block){
    const f=flights[id],start=block-window,end=block+window;
    const dark=at=>{
      const t=Math.max(0,at); // the opening view starts dark-adapted
      const eye=f.limbAngle!=null && id!=='uranus' ? axes(f,t*f.rate).radial.map(x=>x*f.distance) : flightFrame(id,1,t).eye;
      const ray=clearance(eye,frame.sun,frame.polar);
      return ray.t>0 && ray.distance < -ray.t*frame.sunRad;
    };
    // At cruise the whole Uranian shadow lasts only 11 flight seconds.
    // Find both contacts even when both ends of the lookback are in sunlight.
    const intervals=[];let entered=dark(start)?start:null;
    for(let t=start+5;t<=end;t+=5){
      const inside=dark(t);
      if(inside===(entered!==null))continue;
      let lo=t-5,hi=t;
      for(let i=0;i<12;i++){
        const mid=(lo+hi)/2;if(dark(mid)===inside)hi=mid;else lo=mid;
      }
      const contact=(lo+hi)/2;
      if(inside)entered=contact;else{intervals.push([entered,contact]);entered=null;}
    }
    if(entered!==null)intervals.push([entered,end]);
    span={block,intervals};umbraCache.set(id,span);
  }
  let total=0;
  for(const [a,b] of span.intervals)total+=Math.max(0,Math.min(seconds,b)-Math.max(seconds-window,a));
  return .055+.945*smooth(0,window,total);
}

// The active region starts at the apparent limb. Its radial axis intersects
// the orbit ahead of the eye. Both the prominence and its ejecta use this one
// surface-fixed coordinate system, including while the eye is inside it.
const site=axes(flights.sun,flights.sun.rate*encounter);
const across=unit(blend(site.north,site.tangent,1,.28));
const field=[...across,...cross(site.radial,across),...site.radial];
const smooth=(low,high,x)=>{const t=Math.max(0,Math.min(1,(x-low)/(high-low)));return t*t*(3-2*t);};
const surface=(lon,lat)=>[Math.cos(lat)*Math.sin(lon),Math.sin(lat),Math.cos(lat)*Math.cos(lon)];
function marsEncounter(){
  const f=flights.mars,lon=marsSystem.dawnMeridian,sun=surface(lon+Math.PI/2,0);
  const n=surface(lon,14.7*rad),ground=n.map(v=>v/Math.hypot(n[0],n[1]/f.polar,n[2]));
  const away=Math.sqrt(f.distance*f.distance-dot(ground,ground));
  const radial=unit(blend(ground,sun,1,-away)),east=unit(cross([0,1,0],radial));
  const tangent=blend(east,cross(radial,east),Math.cos(.40),-Math.sin(.40));
  return {sun,n,radial,axis:unit(cross(radial,tangent))};
}
const olympus=marsEncounter();
const turn=(v,axis,a)=>blend(blend(v,cross(axis,v),Math.cos(a),Math.sin(a)),axis,1,dot(v,axis)*(1-Math.cos(a)));
// Integral of a smoothstep in speed: one physical clock for the orbit and
// the rotating terrain, including when seeking directly into the outer arc.
function speedRamp(t,duration){
  const s=Math.max(0,Math.min(1,t/duration));
  return duration*s*s*s*(1-.5*s)+Math.max(0,t-duration);
}
// The tangent point at contact, the spacecraft and the eastern Sun share
// one plane. Aim the ground track past (not through) the basin centre so
// the camera can follow the double rim on the approach and again in profile.
const mercuryPass=(()=>{
  const {dawn,basin}=mercurySystem,up=surface(dawn,basin[1]-1*rad),sun=surface(dawn+Math.PI/2,0);
  const radial=unit(blend(up,sun,1,-Math.sqrt(mercuryDistance**2-1)));
  const axis=unit(cross(radial,surface(basin[0],basin[1]+3.0*rad)));
  return {up,sun,radial,axis};
})();
function mercuryFrame(aspect,seconds){
  const f=flights.mercury,s=mercurySystem,{up:pole,sun,radial:start,axis}=mercuryPass;
  const clock=(seconds-f.sunrise)*s.dawnScale+(s.cruiseScale-s.dawnScale)*speedRamp(seconds-18,40);
  const radial=turn(start,axis,clock*mercuryMotion),eye=radial.map(v=>v*f.distance);
  const spin=clock*2*Math.PI/s.day,basin=surface(s.basin[0]+spin,s.basin[1]);
  // Hold a star-fixed horizon at sunrise. Pan down to the actual basin,
  // then ease back to a forward, low oblique survey for the rest of the orbit.
  const pan=smooth(17,52,seconds),release=smooth(59,83,seconds);
  const chase=unit(blend(cross(axis,radial),radial,.86,-.51));
  const towardBasin=unit(blend(basin,eye,1,-1));
  const look=unit(blend(sun,unit(blend(towardBasin,chase,1-release,release)),1-pan,pan));
  // Use the cross-track axis for a continuous roll reference even near nadir.
  const side0=unit(cross(sun,pole)),side=unit(blend(side0,axis,1-pan,-pan));
  const up0=unit(cross(side,look)),r0=cross(look,up0);
  const wide=smooth(.6,1.55,aspect),mix=(a,b,t)=>a+(b-a)*t;
  const roll=mix(mix(.27,.42,wide),.16,pan);
  const r=blend(r0,up0,Math.cos(roll),Math.sin(roll)),u=cross(r,look);
  const lens=mix(mix(.30,f.lens,wide),.52/Math.min(1,aspect),pan);
  const x=mix(mix(.71,.78,wide),mix(.50,.62,wide),pan),y=mix(mix(.14,.36,wide),.50,pan);
  const forward=unit(blend(blend(look,r,1,-(2*x-1)*lens*aspect),u,1,-(1-2*y)*lens));
  const right=unit(cross(forward,u)),up=cross(right,forward);
  const {distance,t}=clearance(eye,sun,1),sunRad=Math.asin(sunRadius/(AU*f.au));
  return {eye,basis:[...right,...up,...forward],sun,lens,sunRad,polar:1,moons:f.moons,
    spin:[Math.cos(spin),Math.sin(spin)],sunlight:diskAbove(distance/(Math.max(t,.001)*sunRad))};
}
// In the equatorial frame choose ecliptic north perpendicular to the distant
// Sun and 97.77° from the spin pole. Keeping that reference upright lets the
// ring plane really stand on its side, including when looking back at the disk.
const uranusUp=(()=>{
  const sun=suns.uranus, poleOnSky=unit(blend([0,1,0],sun,1,-sun[1]));
  const c=Math.cos(uranusSystem.tilt)/poleOnSky[1];
  return blend(poleOnSky,cross(sun,poleOnSky),c,-Math.sqrt(1-c*c));
})();
function uranusFrame(aspect,seconds){
  const f=flights.uranus, s=uranusSystem, sun=suns.uranus;
  const clock=s.dawnScale*seconds+(s.cruiseScale-s.dawnScale)*speedRamp(seconds-18,36);
  const {radial}=axes(f,f.phase0+uranusMotion*clock),eye=radial.map(v=>v*f.distance);
  const reveal=smooth(18,70,seconds), wide=smooth(.6,1.55,aspect);
  const mix=(a,b,t)=>a+(b-a)*t;
  // Hold on the star field through sunrise, then follow the planet as the
  // concentric near-edge-on arcs open into ellipses beneath the cockpit.
  const look=unit(blend(sun,radial,1-reveal,-reveal)),right0=unit(cross(look,uranusUp)),up0=cross(right0,look);
  const lens=mix(mix(.242,f.lens,wide),.68/Math.min(1,aspect),reveal);
  const x=mix(mix(.73,.79,wide),mix(.50,.61,smooth(1,1.65,aspect)),reveal);
  const y=mix(mix(.135,.43,wide),.50,reveal);
  const forward=unit(blend(blend(look,right0,1,-(2*x-1)*lens*aspect),up0,1,-(1-2*y)*lens));
  const right=unit(cross(forward,up0)),up=cross(right,forward);
  const {distance,t}=clearance(eye,sun,f.polar),sunRad=Math.asin(sunRadius/(AU*f.au));
  return {eye,basis:[...right,...up,...forward],sun,lens,polar:f.polar,moons:f.moons,sunRad,
    sunlight:diskAbove(distance/(Math.max(t,.001)*sunRad)),spin:clock*(2*Math.PI/s.day)};
}
function marsClock(seconds){
  // 2.8× at sunrise, 14× over Olympus, then up to 64× on the long outer arc.
  const delta=seconds-flights.mars.sunrise;
  return 2.8*delta+11.2*speedRamp(delta-3,25)+50*speedRamp(seconds-marsSystem.departure,60);
}
function marsTransfer(){
  const {distance:rp,rate}=flights.mars,ra=1+marsSystem.apoapsisAltitude/marsSystem.radius;
  const epoch=marsClock(marsSystem.departure),peri=turn(olympus.radial,olympus.axis,epoch*rate);
  const a=(rp+ra)/2;
  return {epoch,peri,prograde:cross(olympus.axis,peri),a,b:Math.sqrt(rp*ra),e:(ra-rp)/(ra+rp),
    meanMotion:Math.sqrt(marsSystem.gm/(a*marsSystem.radius)**3)};
}
const marsEllipse=marsTransfer();

// Fixed in the orbital plane, independent of camera attitude, aspect or
// playback rate. Mars keeps its periapsis direction before and after the burn.
export function flightChart(id){
  const f=flights[id],initial=flightFrame(id,1,0),mars=id==='mars';
  const x=mars?marsEllipse.peri:unit(initial.eye);
  const normal=mars?olympus.axis:id==='mercury'?mercuryPass.axis:axes(f,0).north;
  const y=unit(cross(normal,x));
  const project=v=>[dot(v,x),dot(v,y)];
  const start=project(initial.eye);
  return {project,r:f.distance,start:Math.atan2(start[1],start[0]),body:flightBodies[id],
    inclination:Math.acos(Math.max(-1,Math.min(1,normal[1])))/rad,
    sun:initial.sun?[...project(initial.sun),dot(normal,initial.sun)]:null,
    transfer:mars?{at:marsSystem.departure,a:marsEllipse.a,b:marsEllipse.b,e:marsEllipse.e}:null};
}
function marsEye(physical){
  const {epoch,peri,prograde,a,b,e,meanMotion}=marsEllipse;
  if(physical<=epoch)return turn(olympus.radial,olympus.axis,physical*flights.mars.rate).map(v=>v*flights.mars.distance);
  // The prograde impulse makes the last point of the circular pass the
  // periapsis of a bound ellipse. Solve Kepler's equation, with Mars at a focus.
  const M=(meanMotion*(physical-epoch))%(2*Math.PI);
  let E=M;
  for(let i=0;i<5;i++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
  return blend(peri,prograde,a*(Math.cos(E)-e),b*Math.sin(E));
}
function marsFrame(aspect,seconds){
  const f=flights.mars, {axis,sun}=olympus, delta=seconds-f.sunrise;
  const physical=marsClock(seconds),eye=marsEye(physical),radial=unit(eye);
  const spin=physical*(2*Math.PI/marsSystem.day);
  const wide=smooth(.6,1.55,aspect),mix=(p,q)=>p+(q-p)*wide;
  const focus=smooth(4,30,delta),reveal=smooth(0,60,seconds-marsSystem.departure);
  const pullBack=(near,far)=>near+(far-near)*reveal;
  // At first the camera is fixed against the stars. Track the western apron
  // for the shadow pass, then let that point recede into the centre of Mars.
  const apron=surface(marsSystem.summit[0]-.084+spin,marsSystem.summit[1]);
  let look=unit(blend(apron,eye,1-reveal,-1));
  let vertical=blend(radial,cross(radial,axis),1-reveal,reveal);
  if(focus<1){
    const phase=physical*f.rate,slew=phase*smooth(.06,.45,Math.abs(phase));
    look=unit(blend(turn(sun,axis,slew),look,1-focus,focus));
    vertical=unit(blend(turn(olympus.n,axis,slew),vertical,1-focus,focus));
  }
  // Frame the globe on the shorter screen axis. Widen on descent and bring
  // the disk to the optical centre so the eclipse has stars on every side.
  const apparent=1/Math.sqrt(dot(eye,eye)-1); // tangent of Mars's angular radius
  const lens=pullBack(mix(.31,f.lens)+focus*mix(.10,.092),(.46+.32*apparent)/Math.min(aspect,1));
  const night=smooth(.30,.85,-dot(radial,sun));
  const anchorX=pullBack(mix(.80,.79)-focus*mix(.29,.14),.50+.15*wide*(1-night));
  const anchorY=pullBack(mix(.155,.49)+focus*mix(.32,-.04),.50-mix(.16,.04)*(1-night));
  const roll=pullBack(mix(.47,1.00)+focus*mix(.44,.07),.20);
  const along=unit(cross(look,vertical)),normal=cross(along,look);
  const r=blend(along,normal,Math.cos(roll),Math.sin(roll)),u=cross(r,look);
  const forward=unit(blend(blend(look,r,1,-(2*anchorX-1)*aspect*lens),u,1,-(1-2*anchorY)*lens));
  const right=unit(cross(forward,u)),up=cross(right,forward);
  const {distance,t}=clearance(eye,sun,f.polar),sunRad=Math.asin(sunRadius/(AU*f.au));
  return {eye,basis:[...right,...up,...forward],sun,lens,sunRad,polar:f.polar,moons:f.moons,
    spin:[Math.cos(spin),Math.sin(spin)],sunlight:diskAbove(distance/(Math.max(t,.001)*sunRad))};
}
function sunFrame(aspect,seconds) {
  const f=flights.sun, {radial,tangent}=axes(f,seconds*f.rate);
  const eye=radial.map(v=>v*f.distance);
  const age=seconds%(2*Math.PI/f.rate), u=Math.max(0,(age-2)/(encounter-2));
  // Start *on* the surface, with zero height and zero radial velocity. Material
  // advances separately from the two fixed feet; only later can it fill the crown.
  const lift=u<=1 ? u*u*(1+1.6*(1-u)**2) : 2*u-1;
  const height=(f.distance-1)*lift, span=.077, width=.012+.019*Math.min(u,1.6);
  const emission=1-smooth(36,49,age);
  // The rendered central strand crests at (1 + height) along the site's radial.
  // Cross its surrounding sheath before the core; use one contact for motion and sound.
  const gap=Math.hypot(...blend(eye,site.radial,1,-(1+height)));
  const flareContact=emission*(1-smooth(.4*width,2.4*width,gap));

  const wide=smooth(.60,1.55,aspect), dip=Math.acos(1/f.distance)+.15-.16*wide;
  const track=blend(tangent,radial,Math.cos(dip),-Math.sin(dip));
  let forward=unit(blend(track,unit(cross(track,radial)),1,-(.12+.39*wide)*aspect*f.lens));
  let right=unit(cross(forward,radial)),up=cross(right,forward),roll=-.16;
  if(flareContact>0){
    // A low buffet with a finer vibration. Sampling flight time makes a paused
    // or revisited frame identical, regardless of render rate.
    const t=age-encounter;
    const yaw=flareContact*(.007*Math.sin(12*t+.8)+.0025*Math.sin(29*t+1.3));
    const pitch=flareContact*(.0058*Math.sin(16.1*t-1)+.0026*Math.sin(27.4*t-.4));
    roll+=flareContact*(.0095*Math.sin(8*t+.75)+.0032*Math.sin(20*t+.5));
    forward=unit(blend(blend(forward,right,1,yaw),up,1,pitch));
    right=unit(cross(forward,up));up=cross(right,forward);
  }
  const basis=[...blend(right,up,Math.cos(roll),Math.sin(roll)),
    ...blend(up,right,Math.cos(roll),-Math.sin(roll)),...forward];
  return {eye,basis,lens:f.lens,flareContact,
    field,eruption:[height,span,width,emission],fronts:[smooth(2,13,age),smooth(3.6,16,age)],age};
}

export function flightFrame(id, aspect, seconds) {
  if(id==='sun')return sunFrame(aspect,seconds);
  if(id==='mercury')return mercuryFrame(aspect,seconds);
  if(id==='mars')return marsFrame(aspect,seconds);
  if(id==='uranus')return uranusFrame(aspect,seconds);
  const f=flights[id], phase=seconds*f.rate, orbit=axes(f,phase);
  const eye=orbit.radial.map(x=>x*f.distance), sun=suns[id];
  const neptune=id==='neptune';
  let pointing=orbit;
  if(neptune){
    // Star lock for the opening, including both sides of solar contact. Later
    // slew gently back to the limb to keep the planet in shot on the long orbit.
    const contact=f.sunrise*f.rate, delta=Math.atan2(Math.sin(phase-contact),Math.cos(phase-contact));
    pointing=axes(f,contact+delta*smooth(.048,.36,Math.abs(delta)));
  }
  const {radial,tangent,north}=pointing;
  const wide=Math.max(0,Math.min(1,(aspect-.60)/.95));
  const frameValue=([portrait,landscape])=>portrait+(landscape-portrait)*wide;
  // In Neptune's horizon-level shot the offset is measured in frame heights;
  // the more upright planetary limbs are placed across the width instead.
  const offset=f.limbOffset ? frameValue(f.limbOffset) : (frameValue(f.edge)*2-1)*aspect;
  // Track the limb with a gently banking camera, rather than panning a sky image.
  const yaw=Math.asin(1/f.distance)-Math.atan(offset*f.lens)
    + (neptune?0:.012*Math.sin(seconds*.039));
  // On a portrait screen the dossier sits below the open sky: frame the
  // sunrise above it rather than hiding the event behind the reading panel.
  const pitch=frameValue(f.pitch);
  const forward=unit(blend(blend(radial,tangent,-Math.cos(yaw),Math.sin(yaw)),north,1,pitch));
  const right=unit(cross(forward,north)), up=cross(right,forward);
  const roll=f.roll+(neptune?0:.018*Math.sin(seconds*.031));
  const basis=[...blend(right,up,Math.cos(roll),Math.sin(roll)),
    ...blend(up,right,Math.cos(roll),-Math.sin(roll)),...forward];
  const {distance,t}=clearance(eye,sun,f.polar);
  const sunRad=Math.asin(sunRadius/(AU*f.au));
  const moons=id==='jupiter'?jovianPositions(seconds*jovianClock):f.moons.map(([r,size,angle,period])=>{
    const phase=angle*rad+seconds*12*(2*Math.PI)/(period*86400);
    return [r*Math.sin(phase),0,r*Math.cos(phase),size];
  });
  const limbHeight=distance/(Math.max(t,.001)*sunRad);
  let sunlight=diskAbove(limbHeight);
  let occultor;
  for(const [i,moon] of moons.entries())if(sunlight>0){
    const through=moonTransmission(eye,sun,sunRad,moon);
    sunlight*=through;
    if(id==='jupiter' && through<1)occultor=jovianSatellites[i].name;
  }
  const frame={eye,basis,sun,moons,lens:f.lens,polar:f.polar,sunRad,sunlight,occultor};
  if(id==='jupiter'){
    // The light reaching a moon is independent of the light at the cockpit.
    frame.moonLight=moons.map((m,i)=>{
      const {distance,t}=clearance(m,sun,f.polar);
      let light=diskAbove(distance/(Math.max(t,.001)*sunRad));
      for(let j=0;j<moons.length && light>0;j++)if(j!==i)light*=moonTransmission(m,sun,sunRad,moons[j]);
      return light;
    });
  }
  if(id==='venus'){
    // Centroid of the solar segment above the smooth cloud limb, in solar
    // radii: its first moment divided by its area. A thin sliver tends to 1.
    frame.crescentOffset=sunlight>0 && sunlight<1
      ? Math.min(1,2*(1-limbHeight*limbHeight)**1.5/(3*Math.PI*sunlight)):0;
  }
  if(neptune){
    const spin=seconds*neptuneSystem.timeScale*(2*Math.PI/neptuneSystem.day);
    // Schematic zonal drift relative to bulk rotation: westward at the
    // equator, turning eastward at high latitudes. Both layers move prograde.
    frame.weather=[.87*spin,.24*spin]; // longitude advance = a + b sin²(latitude)
  }
  return frame;
}
