import { defaultFlight, flights } from './orbit-flight.mjs';
import { createSolarRenderer, mapURL } from './orbit-render.mjs';

function enterObservatory(canvas) {
  const doc=document, root=doc.body, reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const menu=doc.querySelector('#orbit-picker'), trigger=menu.querySelector('summary');
  const choices=[...menu.querySelectorAll('[data-flight]')], meter=doc.querySelector('#orbit-progress');
  const scene=canvas.parentElement;
  let current, ticket=0, renderer, mapPromise, mapped=false, lost=false;
  let raf=0, timer=0, startAt=0, elapsed=0, lastFrame=null, playing=false;
  const wantsLive=()=>!reduced.matches && !navigator.connection?.saveData && !lost;

  function loadRoute(){
    const params=new URLSearchParams(location.search), sceneId=params.get('scene');
    const id=Object.hasOwn(flights,sceneId)?sceneId:defaultFlight;
    const value=params.get('t'), seconds=Number(value);
    const start=/^\d+$/.test(value) && seconds<=3600?seconds:0;
    if(id!==current || start!==startAt)load(id,start);
  }
  function updateLabel(id) {
    const entry=choices.find(a=>a.dataset.flight===id);
    const name=entry.querySelector('.readout-value').textContent;
    const code=flights[id].number;
    trigger.querySelector('b').textContent=code;
    trigger.querySelector('.readout-code').hidden=false;
    trigger.querySelector('.readout-value').textContent=name;
    trigger.setAttribute('aria-label',`${trigger.dataset.label}: ${name}`);
    for(const a of choices){
      if(a===entry) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
    }
    root.dataset.orbit=id;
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
    lastFrame=null;
  }
  function draw() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w || !h)return false;
    // Shade the moving granulation at CSS resolution on large displays; spend
    // extra device pixels on smaller ones. Posters export at their full size.
    const budget=current==='sun'?Math.min(8294400,Math.max(1280*720,w*h)):8294400;
    const scale=Math.min(devicePixelRatio||1,2,renderer.maxSide/Math.max(w,h),Math.sqrt(budget/(w*h)));
    renderer.draw(current,Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)),elapsed);
    return true;
  }
  function frame(now) {
    if(!playing || doc.hidden || !wantsLive())return;
    // Loading time is not flight time. A missed frame on a slow device
    // must not skip from unlit footpoints straight to a mature flare.
    if(lastFrame!==null){
      const dt=Math.max(0,now-lastFrame)/1000;
      elapsed+=current==='sun'?Math.min(.12,dt):dt;
    }
    lastFrame=now;draw();
    timer=setTimeout(()=>{raf=requestAnimationFrame(frame);},33);
  }
  function resume() {
    stop();
    if(!playing || doc.hidden || !wantsLive())return;
    raf=requestAnimationFrame(frame);
  }
  async function load(id,start=startAt) {
    const mine=++ticket;
    stop();playing=false;startAt=start;elapsed=start;current=id;
    updateLabel(id);
    stage(0,'chart');

    // Two independent prerequisites: the outgoing image is dark, and the
    // destination assets are ready. Neither waits for the other to start.
    let steps=0;
    const advance=key=>{if(mine===ticket)stage(++steps,key);};
    const dark=fadeOut().then(()=>advance(steps?'optics':'chart'));
    const next=doc.getElementById(`scene-${id}`), image=next.querySelector('img');
    image.loading='eager';
    const still=image.decode().then(()=>true,()=>false);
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
    scene.querySelector('.is-current')?.classList.remove('is-current');
    next.classList.add('is-current');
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
    loadRoute();
  });
  window.addEventListener('popstate',loadRoute);
  reduced.addEventListener('change',()=>load(current));
  doc.addEventListener('visibilitychange',resume);
  new ResizeObserver(()=>{if(playing && !doc.hidden)draw();}).observe(canvas);
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();lost=true;renderer=undefined;mapped=false;load(current);
  });
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;load(current);});
  scene.classList.add('is-managed');
  loadRoute();
}
const sky=document.querySelector('#orbit-sky');
if(sky)enterObservatory(sky);
