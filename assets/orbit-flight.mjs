// Distances inside a shot are in equatorial planet radii. Orbital phases are
// composed for this flight, not ephemerides for a particular date.
const rad = Math.PI / 180;
const AU = 149597870.7, sunRadius = 695700;
const unit = a => { const n=Math.hypot(...a); return a.map(x=>x/n); };
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const blend = (a,b,x,y) => a.map((v,i)=>v*x+b[i]*y);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const solarOrbit=1.42, encounter=30; // solar radii; seconds of composed flight
// Neptune: lengths in km, GM in km³/s², periods in physical seconds.
// The same exposure clock drives the spacecraft, rotation and zonal winds.
export const neptuneSystem={
  radius:24764, gm:6835100, orbit:1.62, day:16.11*3600, timeScale:5,
  iceHeight:50/24764, iceTip:[46.60*rad,.36*rad] // body-fixed lon/lat of a crest near dawn
};
const neptuneRate=neptuneSystem.timeScale*Math.sqrt(neptuneSystem.gm/(neptuneSystem.orbit*neptuneSystem.radius)**3);

export const defaultFlight = 'saturn';
export const flights = {
  sun: { number:'00', posterVersion:2, distance:solarOrbit, latitude:8, lens:.36,
    rate:Math.acos(1/solarOrbit)/encounter, encounter },
  // For Venus the visible radius is the opaque cloud deck, not the rocky surface.
  venus: { number:'02', distance:1.62, polar:1,
    au:.72333, latitude:9, lens:.235, rate:.0028, sunrise:6.5, roll:-.22,
    limbAngle:.20, edge:[.65,.72], pitch:[-.076,.035], moons:[] },
  jupiter: { number:'05', distance:1.94, polar:66854/71492,
    au:5.20, latitude:-12, lens:.235, rate:.0034, sunrise:5.5, roll:-.115,
    limbAngle:-.30, edge:[.82,.74], pitch:[-.305,-.085],
    // Planetocentric orbital radius, physical radius, phase, period in days.
    moons:[[9.39,.02183,139,3.551], [14.97,.03685,147.5,7.155]] }, // Europa, Ganymede
  saturn: { number:'06', posterVersion:3, distance:3.25, polar:54364/60268,
    au:9.58, latitude:24, lens:.26, rate:.0029, sunrise:6.5, roll:.155,
    limbAngle:.25, edge:[.71,.665], pitch:[-.122,-.013],
    moons:[[20.27,.04273,160,15.945], [8.74,.01267,166,4.518]] }, // Titan, Rhea
  neptune: { number:'08', posterVersion:2, distance:neptuneSystem.orbit, polar:24341/neptuneSystem.radius,
    au:30.07, latitude:-17, lens:.26, rate:neptuneRate, sunrise:11, roll:-1.17,
    limbAngle:.28, limbOffset:[.928,.64], pitch:[.110,.344], moons:[] }
};
export const posterFormats = {
  wide: {label:'Wide', width:2560, height:1440},
  tall: {label:'Tall', width:1080, height:1920}
};
export const solarAsset = (id,format,ext='webp') => `assets/solar/${id}-${format}.v${flights[id].posterVersion??1}.${ext}`;
// The static solar view catches the first two jets, before their crowns meet.
export const posterTime = id => id==='sun'?9:18;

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
function sunriseDirection(f) {
  const {radial,tangent,north}=axes(f,f.sunrise*f.rate), eye=radial.map(x=>x*f.distance);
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
const suns=Object.fromEntries(Object.entries(flights).filter(([,f])=>f.au).map(([id,f])=>[id,sunriseDirection(f)]));

// The active region starts at the apparent limb. Its radial axis intersects
// the orbit ahead of the eye. Both the prominence and its ejecta use this one
// surface-fixed coordinate system, including while the eye is inside it.
const site=axes(flights.sun,flights.sun.rate*encounter);
const across=unit(blend(site.north,site.tangent,1,.28));
const field=[...across,...cross(site.radial,across),...site.radial];
const smooth=(low,high,x)=>{const t=Math.max(0,Math.min(1,(x-low)/(high-low)));return t*t*(3-2*t);};
function sunFrame(aspect,seconds) {
  const f=flights.sun, {radial,tangent}=axes(f,seconds*f.rate);
  const wide=smooth(.60,1.55,aspect), dip=Math.acos(1/f.distance)+.15-.16*wide;
  const track=blend(tangent,radial,Math.cos(dip),-Math.sin(dip));
  const forward=unit(blend(track,unit(cross(track,radial)),1,-(.12+.39*wide)*aspect*f.lens));
  const right=unit(cross(forward,radial)), up=cross(right,forward), roll=-.16;
  const basis=[...blend(right,up,Math.cos(roll),Math.sin(roll)),
    ...blend(up,right,Math.cos(roll),-Math.sin(roll)),...forward];
  const age=seconds%(2*Math.PI/f.rate), u=Math.max(0,(age-2)/(encounter-2));
  // Start *on* the surface, with zero height and zero radial velocity. Material
  // advances separately from the two fixed feet; only later can it fill the crown.
  const lift=u<=1 ? u*u*(1+1.6*(1-u)**2) : 2*u-1;
  const height=(f.distance-1)*lift, span=.077, width=.012+.019*Math.min(u,1.6);
  const emission=1-smooth(36,49,age);
  return {eye:radial.map(v=>v*f.distance),basis,lens:f.lens,
    field,eruption:[height,span,width,emission],fronts:[smooth(2,13,age),smooth(3.6,16,age)],age};
}

export function flightFrame(id, aspect, seconds) {
  if(id==='sun')return sunFrame(aspect,seconds);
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
  // Fraction of the disk above a locally straight horizon, for lens glare.
  // The renderer occludes the disk itself ray by ray against the curved limb.
  const x=Math.max(-1,Math.min(1,distance/(Math.max(t,.001)*sunRad)));
  const moons=f.moons.map(([r,size,angle,period])=>{
    const phase=angle*rad+seconds*12*(2*Math.PI)/(period*86400);
    return [r*Math.sin(phase),0,r*Math.cos(phase),size];
  });
  const frame={eye,basis,sun,moons,lens:f.lens,polar:f.polar,sunRad,
    sunlight:(Math.acos(-x)+x*Math.sqrt(1-x*x))/Math.PI};
  if(neptune){
    const spin=seconds*neptuneSystem.timeScale*(2*Math.PI/neptuneSystem.day);
    // Schematic zonal drift relative to bulk rotation: westward at the
    // equator, turning eastward at high latitudes. Both layers move prograde.
    frame.weather=[.87*spin,.24*spin]; // longitude advance = a + b sin²(latitude)
  }
  return frame;
}
