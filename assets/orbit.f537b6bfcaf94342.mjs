import { flights, solarAsset } from './orbit-flight.1ee87585eb99c450.mjs';
import { createSolarRenderer, mapURL } from './orbit-render.6b816acc44dad07c.mjs';

function enterObservatory(canvas) {
  const doc=document, root=doc.body, reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const menu=doc.querySelector('#orbit-picker'), trigger=menu.querySelector('summary');
  const choices=[...menu.querySelectorAll('[data-flight]')], dialog=doc.querySelector('#orbit-loader');
  const phase=dialog.querySelector('[role=status]'), meter=dialog.querySelector('progress');
  const picture=doc.querySelector('.orbit-scene picture');
  const image=picture.querySelector('img'), source=picture.querySelector('source');
  const paths=new Map(choices.map(link=>[link.dataset.flight,new URL(link.href).pathname]));
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  let current=root.dataset.orbit, ticket=0, renderer, mapPromise, mapped=false, lost=false;
  let raf=0, timer=0, elapsed=0, since=null, playing=false;
  const wantsLive=()=>!reduced.matches && !navigator.connection?.saveData && !lost;
  dialog.dataset.managed='';

  function updateLabel(id) {
    const entry=choices.find(a=>a.dataset.flight===id);
    const name=entry.querySelector('.readout-value').textContent;
    const code=flights[id].number;
    trigger.querySelector('b').textContent=code;
    trigger.querySelector('.readout-value').textContent=name;
    trigger.setAttribute('aria-label',`${trigger.dataset.label}: ${name}`);
    dialog.querySelector('.load-target').textContent=`${code} / ${name}`;
    for(const a of choices){
      if(a===entry) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
    }
    root.dataset.orbit=id;root.dataset.orbitFile=flights[id].page;
    window.dispatchEvent(new Event('orbitviewchange'));
  }
  function stage(step,key) {
    meter.value=step;phase.textContent=dialog.dataset[key];
  }
  function setPoster(id) {
    const asset=format=>new URL(`../${solarAsset(id,format)}`,import.meta.url).href;
    const wide=asset('wide'), tall=asset('tall');
    if(new URL(source.srcset,location.href).href!==tall)source.srcset=tall;
    if(image.src!==wide)image.src=wide;
  }
  async function getMap() {
    if(!mapPromise){
      const map=new Image();map.src=mapURL;
      mapPromise=map.decode().then(()=>map).catch(error=>{mapPromise=null;throw error;});
    }
    return mapPromise;
  }
  function stop() {
    clearTimeout(timer);cancelAnimationFrame(raf);
    if(since!==null)elapsed+=(performance.now()-since)/1000;
    since=null;
  }
  function draw(now=performance.now()) {
    if(!renderer || !playing || doc.hidden)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w || !h)return;
    // Native pixels through 4K; never lower the CSS resolution to chase a frame rate.
    const scale=Math.min(devicePixelRatio||1,2,renderer.maxSide/Math.max(w,h),Math.sqrt(8294400/(w*h)));
    renderer.draw(current,Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)),
      elapsed+(since===null ? 0 : Math.max(0,now-since)/1000));
    canvas.classList.add('lit');
  }
  function frame(now) {
    if(!playing || doc.hidden || !wantsLive())return;
    draw(now);
    timer=setTimeout(()=>{raf=requestAnimationFrame(frame);},33);
  }
  function resume() {
    stop();
    if(!playing || doc.hidden || !wantsLive())return;
    since=performance.now();raf=requestAnimationFrame(frame);
  }
  async function load(id,{show=true,boot=false}={}) {
    const mine=++ticket, began=performance.now();
    stop();playing=false;elapsed=0;current=id;
    updateLabel(id);
    if(show && !boot && !dialog.open && dialog.showModal)dialog.showModal();
    stage(0,'chart');
    setPoster(id);canvas.classList.remove('lit');
    // A failed fetch or a suspended decode can never lock the visitor in the loader.
    const bailout=setTimeout(()=>{
      if(mine!==ticket)return;
      ++ticket;playing=false;stop();canvas.classList.remove('lit');
      if(dialog.open)dialog.close();
    },8500);
    try {
      await pause(24); // allow a paint before synchronous GPU uploads/compilation
      if(mine!==ticket)return;
      await image.decode();
      if(mine!==ticket)return;
      stage(1,'optics');
      if(wantsLive()){
        const map=id==='jupiter' && !mapped ? await getMap() : null;
        if(mine!==ticket)return;
        if(!renderer)renderer=createSolarRenderer(canvas);
        if(map && !mapped){renderer.setJupiter(map);mapped=true;}
        playing=true;
        draw();
        stage(2,'contact');
      }else stage(2,'still');
    } catch {
      if(mine!==ticket)return;
      playing=false;canvas.classList.remove('lit');stage(2,'still');
    } finally {
      if(mine===ticket){
        // Brief shutter on a cached cut; these are completed stages, not fake byte counts.
        await pause(Math.max(0,(reduced.matches?150:450)-(performance.now()-began)));
        if(mine===ticket){if(dialog.open)dialog.close();resume();}
      }
      clearTimeout(bailout);
    }
  }
  for(const a of choices) a.addEventListener('click',event=>{
    if(event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
    event.preventDefault();menu.open=false;trigger.focus({preventScroll:true});
    const id=a.dataset.flight;if(id===current)return;
    try{history.pushState(null,'',a.href);}catch{location.assign(a.href);return;}
    load(id);
  });
  window.addEventListener('popstate',()=>{
    const id=Object.keys(flights).find(key=>paths.get(key)===location.pathname)??'jupiter';
    if(id!==current)load(id);
  });
  reduced.addEventListener('change',()=>load(current,{show:false}));
  doc.addEventListener('visibilitychange',resume);
  new ResizeObserver(()=>draw()).observe(canvas);
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();lost=true;renderer=undefined;mapped=false;load(current,{show:false});
  });
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;load(current,{show:false});});
  load(current,{boot:true});
}
const sky=document.querySelector('#orbit-sky');
if(sky)enterObservatory(sky);
