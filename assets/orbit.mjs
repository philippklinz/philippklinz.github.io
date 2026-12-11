import { defaultFlight, flights } from './orbit-flight.mjs';
import { createSolarRenderer } from './orbit-render.mjs';
import { setupCabinSound } from './cabin-audio.mjs';
import { setupLookControls } from './orbit-look.mjs';
import { setupInstruments } from './orbit-instruments.mjs';

function enterObservatory(canvas) {
  const doc=document, root=doc.body, reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const menu=doc.querySelector('#orbit-picker'), trigger=menu.querySelector('summary');
  const choices=[...menu.querySelectorAll('[data-flight]')], meter=doc.querySelector('#orbit-progress');
  const settings=doc.querySelector('#flight-settings'), playback=settings.querySelector('#flight-playback');
  const lighting=settings.querySelector('#flight-light'),lightValue=lighting.querySelector('.setting-value');
  let lightMode='cinematic';
  const cupola=settings.querySelector('#cupola-view'),cupolaValue=cupola.querySelector('.setting-value');
  const slower=settings.querySelector('#flight-slower'), faster=settings.querySelector('#flight-faster');
  const speed=settings.querySelector('#flight-speed'), rates=[.25,.5,1,2,4,8];
  const scene=canvas.parentElement;
  const instruments=setupInstruments(doc,settings);
  let current, ticket=0, renderer, lost=false;
  let raf=0, lookRaf=0, timer=0, startAt=0, elapsed=0, lastFrame=null, liveReady=false;
  let paused=false, rateIndex=rates.indexOf(1);
  let cupolaWanted=false,cupolaError=false,cupolaPending=null;
  const wantsLive=()=>!reduced.matches && !navigator.connection?.saveData && !lost;
  const shouldRun=()=>liveReady && !paused && !doc.hidden && wantsLive();

  function showLight(){
    lighting.disabled=!liveReady;
    lighting.setAttribute('aria-checked',String(!liveReady || lightMode==='cinematic'));
    lightValue.textContent=lighting.dataset[liveReady?lightMode:'cinematic'];
  }
  lighting.addEventListener('click',()=>{
    lightMode=lightMode==='cinematic'?'real':'cinematic';
    const url=new URL(location.href);
    if(lightMode==='real')url.searchParams.set('light','real');else url.searchParams.delete('light');
    try{history.replaceState(history.state,'',url);}catch{}
    showLight();draw();window.dispatchEvent(new Event('orbitviewchange'));
  });

  function showPlayback(available){
    playback.disabled=!available;
    playback.querySelector('.setting-value').textContent=!available?playback.dataset.still:paused?playback.dataset.play:playback.dataset.pause;
    slower.disabled=!available || rateIndex===0;faster.disabled=!available || rateIndex===rates.length-1;
    const rate=rates[rateIndex];
    speed.value=`${rate===.25?'¼':rate===.5?'½':rate}×`;
  }
  playback.addEventListener('click',()=>{paused=!paused;instruments.pause(paused);showPlayback(true);resume();});
  function stepRate(delta){
    rateIndex=Math.max(0,Math.min(rates.length-1,rateIndex+delta));
    lastFrame=null;showPlayback(true);
    const url=new URL(location.href);
    if(rates[rateIndex]===1)url.searchParams.delete('speed');else url.searchParams.set('speed',rates[rateIndex]);
    try{history.replaceState(history.state,'',url);}catch{}
    window.dispatchEvent(new Event('orbitviewchange'));
  }
  slower.addEventListener('click',()=>stepRate(-1));
  faster.addEventListener('click',()=>stepRate(1));
  const setFlareAlarm=setupCabinSound(settings.querySelector('#cabin-sound'));
  const look=setupLookControls(settings,doc.querySelector('#look-surface'),()=>{
    // The running flight already paints. While paused, paint just the new
    // attitude, coalescing input events without ticking or resuming the clock.
    if(paused && liveReady && !doc.hidden && !lookRaf){
      lookRaf=requestAnimationFrame(()=>{
        lookRaf=0;if(paused && liveReady && !doc.hidden && wantsLive())draw();
      });
    }
  });
  settings.hidden=false;

  function syncCupola(){
    const ready=liveReady && wantsLive(),requested=ready && cupolaWanted && !cupolaError;
    const seated=!!(requested && renderer?.hasCupola),loading=requested && !seated;
    cupola.disabled=!ready;
    cupola.setAttribute('aria-pressed',String(requested));
    cupola.setAttribute('aria-busy',String(loading));
    cupolaValue.textContent=cupola.dataset[!ready?'unavailable':cupolaError?'retry':seated?'on':loading?'loading':'off'];
    look.setSeated(seated);
    if(loading && cupolaPending!==renderer){
      const target=cupolaPending=renderer;
      // Changing planets or cancelling the seat must never resurrect a stale
      // view. Keep the decoded model for this context if it finishes while off.
      target.prepareCupola().then(()=>{
        if(cupolaPending===target){cupolaPending=null;syncCupola();}
      },()=>{
        if(cupolaPending===target){cupolaPending=null;cupolaError=cupolaWanted;syncCupola();}
      });
    }
  }
  cupola.addEventListener('click',()=>{
    cupolaWanted=!cupolaWanted || cupolaError;cupolaError=false;
    const url=new URL(location.href);
    if(cupolaWanted)url.searchParams.set('cupola','on');else url.searchParams.delete('cupola');
    try{history.replaceState(history.state,'',url);}catch{}
    window.dispatchEvent(new Event('orbitviewchange'));
    syncCupola();
  });
  function loadRoute(){
    const params=new URLSearchParams(location.search), sceneId=params.get('scene');
    const nextLight=params.get('light')==='real'?'real':'cinematic',lightChanged=lightMode!==nextLight;
    lightMode=nextLight;
    const requestedRate=rates.indexOf(Number(params.get('speed')));
    const nextRate=requestedRate<0?rates.indexOf(1):requestedRate;
    if(rateIndex!==nextRate){rateIndex=nextRate;lastFrame=null;showPlayback(liveReady);}
    const seated=params.get('cupola')==='on';
    if(cupolaWanted!==seated){cupolaWanted=seated;cupolaError=false;}
    const id=Object.hasOwn(flights,sceneId)?sceneId:defaultFlight;
    instruments.route(id,params);
    const value=params.get('t'), seconds=Number(value);
    const start=/^\d+$/.test(value) && seconds<=3600?seconds:0;
    if(id!==current || start!==startAt)load(id,start);else{
      syncCupola();showLight();
      if(lightChanged && liveReady)draw();
    }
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
      await renderer.loadMaps(id);
      return mine===ticket;
    } catch {return false;}
  }
  function stop() {
    clearTimeout(timer);cancelAnimationFrame(raf);
    cancelAnimationFrame(lookRaf);lookRaf=0;
    lastFrame=null;setFlareAlarm(false);
  }
  function draw() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w || !h){setFlareAlarm(false);return false;}
    // Shade the moving granulation at CSS resolution on large displays; spend
    // extra device pixels on smaller ones. Posters export at their full size.
    const terrain=current==='mars' || current==='mercury';
    const budget=terrain?1600*900:current==='sun'?Math.min(8294400,Math.max(1280*720,w*h)):8294400;
    const scale=Math.min(devicePixelRatio||1,2,renderer.maxSide/Math.max(w,h),Math.sqrt(budget/(w*h)));
    const view=renderer.draw(current,Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)),elapsed,look.offset,cupolaWanted && !cupolaError,lightMode);
    instruments.frame(elapsed,view);
    setFlareAlarm(view.flareContact>0 && shouldRun());
    return true;
  }
  function frame(now) {
    if(!shouldRun()){stop();return;}
    // Loading time is not flight time. A missed frame on a slow device
    // must not skip from unlit footpoints straight to a mature flare.
    if(lastFrame!==null){
      const dt=Math.max(0,now-lastFrame)/1000;
      elapsed+=(current==='sun'?Math.min(.12,dt):dt)*rates[rateIndex];
    }
    lastFrame=now;draw();
    timer=setTimeout(()=>{raf=requestAnimationFrame(frame);},33);
  }
  function resume() {
    stop();
    if(!shouldRun())return;
    raf=requestAnimationFrame(frame);
  }
  async function load(id,start,flightTime=start) {
    const mine=++ticket;
    stop();liveReady=false;startAt=start;elapsed=flightTime;current=id;
    instruments.loading();
    showLight();
    look.setLive(false,wantsLive());
    syncCupola();
    showPlayback(wantsLive());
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
      showPlayback(false);
      look.setLive(false);
      const ready=await still;
      if(mine!==ticket)return;
      if(!ready){stage(2,'unavailable');return;}
    }
    scene.querySelector('.is-current')?.classList.remove('is-current');
    next.classList.add('is-current');
    canvas.classList.toggle('lit',live);
    liveReady=live;showPlayback(live);showLight();
    if(!live)instruments.still();
    look.setLive(live);
    syncCupola();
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
  const refreshView=()=>load(current,startAt,elapsed);
  reduced.addEventListener('change',refreshView);
  doc.addEventListener('visibilitychange',()=>{resume();if(paused && liveReady && !doc.hidden && wantsLive())draw();});
  new ResizeObserver(()=>{if(liveReady && !doc.hidden)draw();}).observe(canvas);
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();lost=true;cupolaPending=null;cupolaError=false;renderer?.dispose();renderer=undefined;refreshView();
  });
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;refreshView();});
  scene.classList.add('is-managed');
  loadRoute();
}
const sky=document.querySelector('#orbit-sky');
if(sky)enterObservatory(sky);
