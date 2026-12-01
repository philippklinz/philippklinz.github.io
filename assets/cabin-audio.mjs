// All three voices are band-limited. Small mono loops at 16 kHz are enough;
// after the first click the audio engine does all the mixing and modulation.
function brownLoop(ctx,seconds,knee){
  const rate=16000, buffer=ctx.createBuffer(1,Math.round(seconds*rate),rate);
  const samples=buffer.getChannelData(0), keep=Math.exp(-2*Math.PI*knee/rate);
  const scale=.32*Math.sqrt(3*(1-keep*keep));
  for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1;
  // Prime the leaky integrator with the *end of this loop*: the join is an
  // ordinary noise step rather than a jump to an unrelated filter state.
  let brown=0;
  for(let i=samples.length-rate/4;i<samples.length;i++)brown=keep*brown+samples[i];
  for(let i=0;i<samples.length;i++){
    brown=keep*brown+samples[i];samples[i]=scale*brown;
  }
  return buffer;
}

export function createCabinMix(ctx){
  const master=ctx.createGain(), floor=ctx.createBiquadFilter();
  master.gain.value=0;floor.type='highpass';floor.frequency.value=29;floor.Q.value=.7;
  floor.connect(master).connect(ctx.destination);

  function drift(param,hz,amount){
    const oscillator=ctx.createOscillator(), depth=ctx.createGain();
    oscillator.frequency.value=hz;depth.gain.value=amount;
    oscillator.connect(depth).connect(param);oscillator.start();
  }
  function voice(seconds,knee,type,hz,q,level,pan){
    const source=ctx.createBufferSource(), tone=ctx.createBiquadFilter(), gain=ctx.createGain();
    source.buffer=brownLoop(ctx,seconds,knee);source.loop=true;
    tone.type=type;tone.frequency.value=hz;tone.Q.value=q;gain.gain.value=level;
    source.connect(tone).connect(gain);
    if(ctx.createStereoPanner){
      const position=ctx.createStereoPanner();position.pan.value=pan;gain.connect(position).connect(floor);
    }else gain.connect(floor);
    source.start();
    return {tone,gain};
  }
  const engine=voice(5.37,34,'lowpass',165,.72,.69,0);
  const air=voice(7.19,195,'bandpass',690,.85,.39,-.27);
  const hull=voice(3.83,75,'bandpass',186,3.8,.31,.32);
  drift(engine.gain.gain,.047,.07);
  drift(air.tone.frequency,.031,125);
  drift(hull.gain.gain,.079,.095);
  drift(hull.gain.gain,16.9,.04); // A light mechanical shiver under the air.
  return master;
}

export function setupCabinSound(button){
  const Audio=window.AudioContext||window.webkitAudioContext, value=button.querySelector('.setting-value');
  let ctx, master, enabled=false, command=0, idleTimer;
  function show(){
    button.setAttribute('aria-pressed',String(enabled));
    value.textContent=button.disabled?button.dataset.unavailable:enabled?button.dataset.on:button.dataset.off;
  }
  button.disabled=!Audio;show();
  if(!Audio)return;

  function release(){
    ++command;clearTimeout(idleTimer);enabled=false;
    if(ctx)ctx.close().catch(()=>{});
    ctx=null;master=null;show();
  }
  async function sync(){
    const mine=++command;
    clearTimeout(idleTimer);
    try {
      if(!enabled || document.hidden){
        if(!ctx)return;
        master.gain.setTargetAtTime(0,ctx.currentTime,.045);
        if(document.hidden){
          await ctx.suspend();
        }else{
          idleTimer=setTimeout(()=>{if(mine===command)ctx.suspend().catch(()=>{});},350);
        }
        return;
      }
      if(!ctx){
        ctx=new Audio({latencyHint:'playback'});
        master=createCabinMix(ctx);
      }
      await ctx.resume();
      if(mine===command)master.gain.setTargetAtTime(.55,ctx.currentTime,.18);
    }catch{
      if(mine===command){button.disabled=true;release();}
    }
  }
  button.addEventListener('click',()=>{enabled=!enabled;show();sync();});
  document.addEventListener('visibilitychange',()=>{if(ctx)sync();});
  window.addEventListener('pagehide',release);
}
