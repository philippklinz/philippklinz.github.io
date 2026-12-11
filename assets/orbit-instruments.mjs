import {flightBodies,posterTime,flightFrame} from './orbit-flight.mjs';
import {createChart} from './orbit-chart.mjs';
import {setupAtlasPager} from './orbit-atlas.mjs';

// Two instruments share the HUD frame and a single flight-clock subscription.
export function setupInstruments(doc,settings){
  const panel=doc.querySelector('#flight-instruments'),s=panel.dataset;
  const toggles=settings.querySelectorAll('[data-instrument]'),gear=settings.querySelector('summary');
  const title=panel.querySelector('#instrument-title'),close=panel.querySelector('[data-close]');
  const navigation=panel.querySelector('[data-navigation]'),scroll=panel.querySelector('.atlas-content');
  const telemetry=panel.querySelector('[data-telemetry]'),format=new Intl.NumberFormat(doc.documentElement.lang);
  const pager=setupAtlasPager(panel,writeURL);
  let mode=null,scene,snapshot,stamp,chart,paused=false;

  function writeURL(){
    const url=new URL(location.href),p=url.searchParams;
    for(const k of ['data','trajectory','atlas','fact'])p.delete(k);
    p.set('hud','off');
    if(mode)p.set(mode,'on');
    if(mode==='data')pager.save(p);
    try{history.replaceState(history.state,'',url);}catch{}
    window.dispatchEvent(new Event('orbitviewchange'));
  }
  function drawChart(){
    if(!chart){
      navigation.replaceChildren(doc.getElementById('trajectory-'+scene).content.cloneNode(true));
      chart=createChart(navigation.firstElementChild,scene);
    }
    if(!snapshot){chart(0,null,'loading');return;}
    const view=snapshot.frame??(snapshot.posterFrame??=flightFrame(scene,1,snapshot.seconds));
    chart(snapshot.seconds,view,snapshot.frame?(paused?'paused':'live'):'still');
  }
  function showFlight(){
    if(!mode)return;
    if(mode==='trajectory')drawChart();
    if(!snapshot){telemetry.textContent=s.loading;return;}
    const {seconds,frame}=snapshot,whole=Math.floor(seconds);
    const status=!frame?s.still:scene==='sun'?(frame.flareContact>0?s.plasma:s.solarflight):
      frame.occultor?`${s.eclipse} · ${frame.occultor}`:frame.sunlight<=0?s.shadow:frame.sunlight>=1?s.sunlit:s.partial;
    const key=whole+'|'+status;
    if(stamp===key)return;
    stamp=key;
    const pad=n=>String(n).padStart(2,'0');
    const clock='T+'+pad(Math.floor(whole/60))+':'+pad(whole%60);
    if(!frame){telemetry.textContent=status+' · '+clock+(seconds%1?format.format(seconds%1).slice(1):'');return;}
    const [x,y,z]=frame.eye,r=Math.hypot(x,y,z),polar=frame.polar??1;
    const height=flightBodies[scene].radius*(r-r/Math.hypot(x,y/polar,z));
    telemetry.textContent=`${clock} · ${status}\n${s.altitude} ≈ ${format.format(Math.round(height))} km`;
  }
  function select(next){
    mode=next;panel.hidden=!mode;navigation.hidden=mode!=='trajectory';pager.show(mode==='data');
    if(mode){
      title.textContent=title.dataset[mode];close.setAttribute('aria-label',close.dataset[mode]);
      scroll.scrollTop=0;
    }
    for(const button of toggles){
      const on=button.dataset.instrument===mode;
      button.setAttribute('aria-checked',String(on));
      button.querySelector('.setting-value').textContent=button.dataset[on?'on':'off'];
    }
    stamp=null;showFlight();
  }
  function userSelect(next){
    if(next)window.dispatchEvent(new CustomEvent('orbitpanelopen',{detail:'instruments'}));
    select(next);writeURL();settings.open=false;
    (mode==='data'?panel.querySelector('[data-next]'):mode?scroll:gear).focus({preventScroll:true});
  }
  for(const button of toggles)button.addEventListener('click',()=>{
    userSelect(button.dataset.instrument===mode?null:button.dataset.instrument);
  });
  close.addEventListener('click',()=>userSelect(null));
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();userSelect(null);}});
  window.addEventListener('orbitpanelopen',e=>{if(e.detail==='content' && mode)select(null);});
  return {
    route(id,params){
      const record=doc.getElementById('atlas-'+id);
      if(scene!==id){
        scene=id;snapshot=null;chart=null;
        panel.querySelector('[data-object]').textContent=record.dataset.name;
        panel.querySelector('header [data-type]').textContent=record.dataset.type;
      }
      pager.route(record,params);
      select(params.get('trajectory')==='on'?'trajectory':params.get('data')==='on'?'data':null);
    },
    loading(){snapshot=null;stamp=null;showFlight();},
    pause(hold){paused=hold;showFlight();},
    still(){snapshot={seconds:posterTime(scene),frame:null};showFlight();},
    frame(seconds,frame){snapshot={seconds,frame};showFlight();}
  };
}
