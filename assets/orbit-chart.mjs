import {flightChart} from './orbit-flight.mjs';

const tau=2*Math.PI,turn=a=>(a%tau+tau)%tau;
const xy=(x,y)=>`${x.toFixed(2)} ${y.toFixed(2)}`;

// A single projection for the entire shot. The route and the elapsed arc
// use eccentric anomaly, not a time fraction (important on the Mars ellipse).
export function chartTrack(chart,time,eye){
  const {r,start,transfer:t}=chart,transfer=t && time>=t.at;
  const {a,b,e}=transfer?t:{a:r,b:r,e:0};
  const [x,y]=chart.project(eye),begin=transfer?0:start;
  const phase=turn(Math.atan2(y/b,(x+a*e)/a)-begin);
  return {a,b,e,x,y,begin,phase,end:t&&!transfer?turn(-start):tau,transfer:!!transfer};
}

// Two-body elements of the active conic. Time-lapse, replay controls and
// camera motion do not enter vis-viva or Kepler's third law.
export function orbitalReadings(chart,track){
  const {radius,gm}=chart.body,{a,e,x,y}=track;
  const axis=a*radius,r=Math.hypot(x,y)*radius;
  return {i:chart.inclination,e,pe:axis*(1-e)-radius,ap:axis*(1+e)-radius,
    v:Math.sqrt(gm*(2/r-1/axis)),period:tau*Math.sqrt(axis**3/gm)};
}

export function createChart(section,id){
  const g=flightChart(id),t=g.transfer,scale=t?Math.min(116/(t.a*(1+t.e)),73/t.b):73/g.r;
  const q=attr=>section.querySelector(`[data-${attr}]`),svg=q('plot'),cx=140,cy=91;
  const ship=q('ship'),trail=q('trail'),future=q('future'),approach=q('approach'),apo=q('apo'),mode=q('signal'),angle=q('phase');
  const peri=q('peri'),marks=q('apsides');
  const cells=Object.fromEntries([...section.querySelectorAll('[data-reading]')].map(el=>[el.dataset.reading,el]));
  const formats=[0,1,2,3].map(d=>new Intl.NumberFormat(section.ownerDocument.documentElement.lang,
    {minimumFractionDigits:d,maximumFractionDigits:d}));
  function showReading(key,value){if(cells[key].textContent!==value)cells[key].textContent=value;}
  const pos=(x,y)=>xy(cx+scale*x,cy-scale*y),point=(a,b,e,u)=>pos(a*(Math.cos(u)-e),b*Math.sin(u));
  // Two arcs also describe a complete revolution (a single SVG arc cannot).
  function arc(a,b,e,from,to){
    if(to-from<.000001)return '';
    const cmd=` A ${xy(a*scale,b*scale)} 0 0 0 `;
    return 'M '+point(a,b,e,from)+cmd+point(a,b,e,(from+to)/2)+cmd+point(a,b,e,to);
  }
  q('globe').setAttribute('r',scale);
  if(g.sun){
    const [x,y,z]=g.sun,rot=Math.atan2(-y,x)*180/Math.PI;
    q('sun-arrow').setAttribute('transform',`translate(247 22) rotate(${rot})`);
    const night=q('night');
    night.setAttribute('transform',`translate(${cx} ${cy}) rotate(${rot}) scale(${scale})`);
    night.setAttribute('d',`M 0 -1 A 1 1 0 0 0 0 1 A ${Math.abs(z)} 1 0 0 ${z>=0?1:0} 0 -1 Z`);
  }
  if(t){
    apo.setAttribute('transform',`translate(${pos(-t.a*(1+t.e),0)})`);
    peri.setAttribute('transform',`translate(${pos(t.a*(1-t.e),0)})`);
  }
  let prevTime,prevMode,prevDeg,prevConic,prevSpeed;
  return (time,frame,state)=>{
    if(state!==prevMode){
      section.dataset.signal=state;
      mode.textContent=section.dataset[state];
      svg.style.visibility=frame?'visible':'hidden';
      if(!frame){
        prevDeg=null;angle.textContent='—';prevTime=prevConic=prevSpeed=undefined;
        for(const cell of Object.values(cells))cell.textContent='—';
      }
      prevMode=state;
    }
    if(!frame || time===prevTime)return;
    prevTime=time;
    const track=chartTrack(g,time,frame.eye);
    const {a,b,e,x,y,begin,phase,end,transfer}=track,values=orbitalReadings(g,track);
    if(prevConic!==transfer){
      showReading('i',formats[1].format(values.i)+'°');
      showReading('e',formats[3].format(e));
      for(const key of ['pe','ap'])showReading(key,formats[0].format(values[key])+' km');
      const minutes=Math.round(values.period/60);
      showReading('period',`${Math.floor(minutes/60)} h ${String(minutes%60).padStart(2,'0')} min`);
      if(t){
        approach.setAttribute('d',transfer?arc(g.r,g.r,0,g.start,g.start+turn(-g.start)):'');
        marks.style.visibility=transfer?'visible':'hidden';
      }
      prevConic=transfer;
    }
    const speed=Math.round(values.v*100);
    if(speed!==prevSpeed){showReading('v',formats[2].format(speed/100)+' km/s');prevSpeed=speed;}
    ship.setAttribute('transform',`translate(${pos(x,y)})`);
    const degrees=Math.floor(turn(Math.atan2(y,x)-begin)*360/tau);
    if(degrees!==prevDeg){angle.textContent=`Δθ ${String(degrees).padStart(3,'0')}°`;prevDeg=degrees;}
    trail.setAttribute('d',arc(a,b,e,begin,begin+phase));
    future.setAttribute('d',arc(a,b,e,begin+phase,begin+end));
  };
}
