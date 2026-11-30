import { flights, solarAsset } from './orbit-flight.51f6cf3de1d0a074.mjs';
import { createSolarRenderer, mapURL } from './orbit-render.4d507b8d6e752697.mjs';

function enterObservatory(canvas) {
  const doc=document, root=doc.body, reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const menu=doc.querySelector('#orbit-picker'), trigger=menu.querySelector('summary');
  const choices=[...menu.querySelectorAll('[data-flight]')], meter=doc.querySelector('#orbit-progress');
  const scene=canvas.parentElement, posters=new Map([[root.dataset.orbit,scene.querySelector('picture')]]);
  const paths=new Map(choices.map(link=>[link.dataset.flight,new URL(link.href).pathname]));
  let current=root.dataset.orbit, ticket=0, renderer, mapPromise, mapped=false, lost=false;
  let raf=0, timer=0, elapsed=0, since=null, playing=false;
  const wantsLive=()=>!reduced.matches && !navigator.connection?.saveData && !lost;

  function updateLabel(id) {
    const entry=choices.find(a=>a.dataset.flight===id);
    const name=entry.querySelector('.readout-value').textContent;
    const code=flights[id].number;
    trigger.querySelector('b').textContent=code;
    trigger.querySelector('.readout-value').textContent=name;
    trigger.setAttribute('aria-label',`${trigger.dataset.label}: ${name}`);
    for(const a of choices){
      if(a===entry) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
    }
    root.dataset.orbit=id;root.dataset.orbitFile=flights[id].page;
    window.dispatchEvent(new Event('orbitviewchange'));
  }
  function stage(step,key) {
    meter.setAttribute('aria-valuenow',String(step));
    meter.setAttribute('aria-valuetext',meter.dataset[key]);
  }
  async function fadeOut() {
    scene.classList.add('is-dark');
    doc.documentElement.classList.remove('orbit-boot');
    // Follow the actual opacity transition, including a reversal mid-fade.
    // On entry, at black, or with reduced motion there is nothing to wait for.
    const fade=scene.getAnimations().find(a=>a.transitionProperty==='opacity');
    if(fade)await fade.finished.catch(()=>{});
  }
  function posterFor(id) {
    if(!posters.has(id)){
      const picture=scene.querySelector('picture').cloneNode(true);
      const asset=format=>new URL(`../${solarAsset(id,format)}`,import.meta.url).href;
      picture.querySelector('source').srcset=asset('tall');
      picture.querySelector('img').src=asset('wide');
      posters.set(id,picture);
    }
    return posters.get(id);
  }
  function getMap() {
    if(!mapPromise){
      const map=new Image();map.src=mapURL;
      // A stalled live texture must not hold a decoded destination still at black.
      let timeout;
      const deadline=new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Map timed out')),8500);});
      mapPromise=Promise.race([map.decode(),deadline]).then(()=>map)
        .catch(()=>{mapPromise=null;return null;}).finally(()=>clearTimeout(timeout));
    }
    return mapPromise;
  }
  async function prepareLive(id,mine) {
    if(!wantsLive())return false;
    try {
      if(!renderer){
        // Give the controls a paint before the first synchronous shader compile.
        await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
        if(mine!==ticket)return false;
        renderer=createSolarRenderer(canvas);
      }
      renderer.prepare(id);
      if(id==='jupiter' && !mapped){
        const map=await getMap();
        if(mine!==ticket || !map)return false;
        renderer.setJupiter(map);mapped=true;
      }
      return true;
    } catch {return false;}
  }
  function stop() {
    clearTimeout(timer);cancelAnimationFrame(raf);
    if(since!==null)elapsed+=(performance.now()-since)/1000;
    since=null;
  }
  function draw(now=performance.now()) {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w || !h)return false;
    // Native pixels through 4K; never lower the CSS resolution to chase a frame rate.
    const scale=Math.min(devicePixelRatio||1,2,renderer.maxSide/Math.max(w,h),Math.sqrt(8294400/(w*h)));
    renderer.draw(current,Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)),
      elapsed+(since===null ? 0 : Math.max(0,now-since)/1000));
    return true;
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
  async function load(id) {
    const mine=++ticket;
    stop();playing=false;elapsed=0;current=id;
    updateLabel(id);
    stage(0,'chart');

    // Two independent prerequisites: the outgoing image is dark, and the
    // destination assets are ready. Neither waits for the other to start.
    let steps=0;
    const advance=key=>{if(mine===ticket)stage(++steps,key);};
    const dark=fadeOut().then(()=>advance(steps?'optics':'chart'));
    const next=posterFor(id);
    const still=next.querySelector('img').decode().then(()=>true,()=>false);
    let live=await prepareLive(id,mine);
    if(!live)await still;
    if(mine!==ticket)return;
    advance('optics');
    await dark;
    if(mine!==ticket)return;

    if(live){
      try {live=draw();} catch {live=false;}
    }
    if(!live){
      const ready=await still;
      if(mine!==ticket)return;
      if(!ready){stage(2,'unavailable');return;}
    }
    const previous=scene.querySelector('picture');
    if(previous!==next)previous.replaceWith(next);
    canvas.classList.toggle('lit',live);
    playing=live;
    stage(3,live?'contact':'still');
    scene.classList.remove('is-dark');
    resume();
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
  reduced.addEventListener('change',()=>load(current));
  doc.addEventListener('visibilitychange',resume);
  new ResizeObserver(()=>{if(playing && !doc.hidden)draw();}).observe(canvas);
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();lost=true;renderer=undefined;mapped=false;load(current);
  });
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;load(current);});
  load(current);
}
const sky=document.querySelector('#orbit-sky');
if(sky)enterObservatory(sky);
