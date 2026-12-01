// Column-major camera bases: screen right, screen up, forward into the scene.
// The offset is always in cockpit coordinates, never a translation of the eye.
export function composeBasis(a,b){
  const c=[];
  for(let col=0;col<9;col+=3)for(let row=0;row<3;row++)
    c.push(a[row]*b[col]+a[row+3]*b[col+1]+a[row+6]*b[col+2]);
  return c;
}
const transpose=m=>[m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]];
const rad=Math.PI/180;
const rx=t=>{const c=Math.cos(t),s=Math.sin(t);return [1,0,0,0,c,s,0,-s,c];};
const ry=t=>{const c=Math.cos(t),s=Math.sin(t);return [c,0,-s,0,1,0,s,0,c];};
const rz=t=>{const c=Math.cos(t),s=Math.sin(t);return [c,s,0,-s,c,0,0,0,1];};
export const dragRotation=(yaw,pitch)=>composeBasis(ry(yaw),rx(-pitch));
const seatYaw=30*rad,seatPitch=20*rad;
const limit=(v,max)=>Math.max(-max,Math.min(max,v));
export function seatedLook(pose){
  // The viewed ray is the third column in cockpit space, including after
  // screen rotation. Keep the seat level and inside the modelled openings.
  const [x,y,z]=pose.slice(6);
  return dragRotation(limit(Math.atan2(x,z),seatYaw),limit(Math.atan2(y,Math.hypot(x,z)),seatPitch));
}
export function screenPose(alpha,beta,gamma,angle){
  // DeviceOrientation is an intrinsic Z-X'-Y'' rotation, relative or absolute.
  // Rotate CSS screen axes into the device's natural orientation. Its +Z points
  // OUT of the display; our viewing ray goes through the back of the phone.
  const device=composeBasis(composeBasis(rz(alpha*rad),rx(beta*rad)),ry(gamma*rad));
  const c=Math.cos(angle*rad),s=Math.sin(angle*rad);
  return composeBasis(device,[c,-s,0,s,c,0,0,0,-1]);
}
export const relativeLook=(neutral,pose)=>composeBasis(transpose(neutral),pose);
export function uprightReference(pose){
  // Level the back-camera ray against gravity (+Z is up in sensor space).
  // A phone lying flat has no viewing azimuth; its screen-right axis still
  // gives a usable temporary bearing while the user lifts it.
  let x=pose[6],y=pose[7];
  if(Math.hypot(x,y)<.1){x=-pose[1];y=pose[0];}
  const length=Math.hypot(x,y);x/=length;y/=length;
  return [y,-x,0, 0,0,1, x,y,0]; // level right, world up, horizontal forward
}

export function setupLookControls(settings,surface,repaint){
  const group=settings.querySelector('#camera-controls'), radios=[...group.querySelectorAll('input')];
  const sensor=radios.find(el=>el.value==='sensor');
  const message=group.querySelector('[role="status"]'), Orientation=window.DeviceOrientationEvent;
  const touch=navigator.maxTouchPoints>0 || matchMedia('(any-pointer: coarse)').matches;
  const supported=window.isSecureContext && !!Orientation;
  const unavailable=window.isSecureContext?message.dataset.unsupported:message.dataset.https;
  sensor.parentElement.hidden=!touch;sensor.disabled=!touch || !supported;
  const events=['deviceorientation'];
  if('ondeviceorientationabsolute' in window)events.push('deviceorientationabsolute');
  let mode='auto',live=false,seated=false,offset=null,yaw=0,pitch=0,drag=null;
  let permitted=false,listening=false,request=0,deadline=0,angles=null,neutral=null,source=null;

  function endDrag(){
    if(drag && surface.hasPointerCapture(drag.id))surface.releasePointerCapture(drag.id);
    drag=null;surface.classList.remove('dragging');
  }
  function turn(dx,dy){
    yaw=seated?limit(yaw+dx,seatYaw):(yaw+dx)%(2*Math.PI);
    pitch=limit(pitch+dy,seated?seatPitch:89*rad);
    offset=dragRotation(yaw,pitch);repaint();
  }
  surface.addEventListener('pointerdown',e=>{
    if(surface.hidden || drag || !e.isPrimary || e.button!==0)return;
    surface.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};surface.classList.add('dragging');
    surface.focus({preventScroll:true});
  });
  surface.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    const scale=60*rad/Math.max(240,Math.min(surface.clientWidth,surface.clientHeight));
    turn((drag.x-e.clientX)*scale,(e.clientY-drag.y)*scale);
    drag.x=e.clientX;drag.y=e.clientY;
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])
    surface.addEventListener(name,e=>{if(drag?.id===e.pointerId)endDrag();});
  window.addEventListener('blur',endDrag);
  surface.addEventListener('keydown',e=>{
    if(e.altKey || e.ctrlKey || e.metaKey)return;
    const step=5*rad;
    switch(e.key){
      case 'ArrowLeft':turn(-step,0);break;
      case 'ArrowRight':turn(step,0);break;
      case 'ArrowUp':turn(0,step);break;
      case 'ArrowDown':turn(0,-step);break;
      case 'Home':recenter();break;
      default:return;
    }
    e.preventDefault();
  });

  function recenter(){
    yaw=0;pitch=0;offset=null;neutral=null;repaint();
  }
  function orient(){
    if(!angles)return;
    const pose=screenPose(...angles,screen.orientation?.angle??window.orientation??0);
    const level=neutral??uprightReference(pose);
    // Latch only the heading, once the viewing ray is within 30° of level.
    // Thereafter even a look straight up or down cannot reset straight ahead.
    if(!neutral && Math.abs(pose[8])<=.5){neutral=level;message.textContent='';}
    const view=relativeLook(level,pose);
    offset=seated?seatedLook(view):view;
    repaint();
  }
  function sample({type,alpha,beta,gamma}){
    if(!listening || ![alpha,beta,gamma].every(Number.isFinite))return;
    if(deadline){
      // Some browsers deliver only absolute readings. Calibrate to the first
      // complete stream; never mix a compass heading with a relative heading.
      if(type!==source)neutral=null;
      source=type;clearTimeout(deadline);deadline=0;
      if(neutral)message.textContent='';
    }
    if(type!==source)return;
    angles=[alpha,beta,gamma];orient();
  }
  const screenEvents=screen.orientation?.addEventListener?screen.orientation:window;
  const screenChange=screenEvents===window?'orientationchange':'change';
  function refresh(){
    const active=live && !document.hidden, canDrag=active && mode==='pointer';
    if(!canDrag)endDrag();
    surface.hidden=!canDrag;
    document.body.classList.toggle('look-drag',canDrag);
    const useSensor=active && mode==='sensor' && permitted;
    if(useSensor===listening)return;
    listening=useSensor;
    if(listening){
      for(const type of events)window.addEventListener(type,sample);
      screenEvents.addEventListener(screenChange,orient);
      message.textContent=message.dataset.wait;
      deadline=setTimeout(()=>sensorFallback(message.dataset.fallback),6000);
    }else{
      for(const type of events)window.removeEventListener(type,sample);
      screenEvents.removeEventListener(screenChange,orient);
      clearTimeout(deadline);deadline=0;angles=null;
    }
  }
  function sensorFallback(reason){
    const hadFocus=document.activeElement===sensor;
    setMode('pointer');
    message.textContent=reason;
    if(hadFocus)radios.find(el=>el.checked).focus();
  }
  async function setMode(next){
    const mine=++request;
    mode=next;angles=null;recenter();
    for(const input of radios)input.checked=input.value===mode;
    message.textContent=touch && !supported?unavailable:'';
    refresh();
    if(mode!=='sensor' || permitted)return;
    try {
      // On iOS this call must be inside the user's selection gesture.
      if(Orientation.requestPermission && await Orientation.requestPermission()!=='granted')throw Error();
      if(mine!==request)return;
      permitted=true;refresh();
    }catch{if(mine===request)sensorFallback(message.dataset.denied);}
  }
  for(const input of radios)input.addEventListener('change',()=>{if(input.checked)setMode(input.value);});
  document.addEventListener('visibilitychange',refresh);
  setMode('auto');
  return {
    get offset(){return offset;},
    setSeated(value){
      if(seated===value)return;
      seated=value;endDrag();recenter();
      if(listening)orient();
    },
    setLive(ready,available=ready){
      live=ready;group.disabled=!available;
      if(!available){setMode('auto');return;}
      if(!ready)recenter();
      refresh();
    }
  };
}
