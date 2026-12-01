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
export function screenPose(alpha,beta,gamma,angle){
  // DeviceOrientation is an intrinsic Z-X'-Y'' rotation, relative or absolute.
  // Rotate CSS screen axes into the device's natural orientation. Its +Z points
  // OUT of the display; our viewing ray goes through the back of the phone.
  const device=composeBasis(composeBasis(rz(alpha*rad),rx(beta*rad)),ry(gamma*rad));
  const c=Math.cos(angle*rad),s=Math.sin(angle*rad);
  return composeBasis(device,[c,-s,0,s,c,0,0,0,-1]);
}
export const relativeLook=(neutral,pose)=>composeBasis(transpose(neutral),pose);

export function setupLookControls(settings,surface,repaint){
  const group=settings.querySelector('#camera-controls'), radios=[...group.querySelectorAll('input')];
  const sensor=radios.find(el=>el.value==='sensor'), center=group.querySelector('#camera-center');
  const message=group.querySelector('[role="status"]'), Orientation=window.DeviceOrientationEvent;
  const supported=window.isSecureContext && !!Orientation &&
    (navigator.maxTouchPoints>0 || matchMedia('(any-pointer: coarse)').matches);
  sensor.disabled=!supported;sensor.parentElement.hidden=!supported;
  let mode='auto',live=false,offset=null,yaw=0,pitch=0,drag=null;
  let permitted=false,listening=false,request=0,deadline=0,angles=null,neutral=null,pose=null;

  function endDrag(){
    if(drag && surface.hasPointerCapture(drag.id))surface.releasePointerCapture(drag.id);
    drag=null;surface.classList.remove('dragging');
  }
  function turn(dx,dy){
    yaw=(yaw+dx)%(2*Math.PI);
    pitch=Math.max(-89*rad,Math.min(89*rad,pitch+dy));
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
    const scale=Math.PI/Math.max(240,Math.min(surface.clientWidth,surface.clientHeight));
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
    yaw=0;pitch=0;offset=null;neutral=pose;repaint();
  }
  center.addEventListener('click',recenter);
  function orient(){
    if(!angles)return;
    pose=screenPose(...angles,screen.orientation?.angle??window.orientation??0);
    if(neutral)offset=relativeLook(neutral,pose);
    else {neutral=pose;offset=null;}
    repaint();
  }
  function sample({alpha,beta,gamma}){
    if(![alpha,beta,gamma].every(Number.isFinite))return;
    if(deadline){clearTimeout(deadline);deadline=0;message.textContent='';}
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
      window.addEventListener('deviceorientation',sample);
      screenEvents.addEventListener(screenChange,orient);
      message.textContent=message.dataset.wait;
      deadline=setTimeout(sensorFallback,3000);
    }else{
      window.removeEventListener('deviceorientation',sample);
      screenEvents.removeEventListener(screenChange,orient);
      clearTimeout(deadline);deadline=0;angles=null;
    }
  }
  function sensorFallback(){
    const hadFocus=document.activeElement===sensor;
    setMode('pointer');
    sensor.disabled=true;sensor.parentElement.hidden=true;
    message.textContent=message.dataset.fallback;
    if(hadFocus)radios.find(el=>el.checked).focus();
  }
  async function setMode(next){
    const mine=++request;
    mode=next;angles=null;pose=null;recenter();
    for(const input of radios)input.checked=input.value===mode;
    center.hidden=mode==='auto';message.textContent='';
    refresh();
    if(mode!=='sensor' || permitted)return;
    try {
      // On iOS this call must be inside the user's selection gesture.
      if(Orientation.requestPermission && await Orientation.requestPermission()!=='granted')throw Error();
      if(mine!==request)return;
      permitted=true;refresh();
    }catch{if(mine===request)sensorFallback();}
  }
  for(const input of radios)input.addEventListener('change',()=>{if(input.checked)setMode(input.value);});
  document.addEventListener('visibilitychange',refresh);
  setMode('auto');
  return {
    get offset(){return offset;},
    setLive(ready,available=ready){
      live=ready;group.disabled=!available;
      if(!available){setMode('auto');return;}
      if(!ready){pose=null;recenter();}
      refresh();
    }
  };
}
