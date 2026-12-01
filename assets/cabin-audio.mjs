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

// One short chirp and its silent gap. The audio engine repeats it at cockpit
// speed while contact lasts, even if the flight is in slow motion or at 8×.
function alarmPulse(ctx){
  const rate=16000,duration=.082,buffer=ctx.createBuffer(1,Math.round(rate*.165),rate);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<duration*rate;i++){
    const t=i/rate,edge=Math.min(1,t/.006,(duration-t)/.014);
    const phase=2*Math.PI*(930*t+1.45*(1-Math.exp(-t/.014)));
    samples[i]=.21*edge*edge*(3-2*edge)*(Math.sin(phase)+.16*Math.sin(2*phase));
  }
  return buffer;
}

export function setupCabinSound(button){
  const Audio=window.AudioContext||window.webkitAudioContext, value=button.querySelector('.setting-value');
  let ctx, master, enabled=false, command=0, idleTimer;
  let crossing=false, pulse, alarm;
  function syncAlarm(){
    const on=crossing && enabled && !document.hidden && ctx?.state==='running';
    if(on && !alarm){
      pulse??=alarmPulse(ctx);
      const source=ctx.createBufferSource(),gain=ctx.createGain();
      source.buffer=pulse;source.loop=true;
      source.connect(gain).connect(master);
      source.onended=()=>{source.disconnect();gain.disconnect();};
      source.start();alarm={source,gain};
    }else if(!on && alarm){
      const now=ctx.currentTime;
      alarm.gain.gain.setTargetAtTime(0,now,.003);
      alarm.source.stop(document.hidden?now:now+.018);
      alarm=null;
    }
  }
  function show(){
    button.setAttribute('aria-pressed',String(enabled));
    value.textContent=button.disabled?button.dataset.unavailable:enabled?button.dataset.on:button.dataset.off;
  }
  button.disabled=!Audio;show();
  if(!Audio)return ()=>{};

  function release(){
    ++command;clearTimeout(idleTimer);enabled=false;crossing=false;syncAlarm();
    if(ctx)ctx.close().catch(()=>{});
    ctx=null;master=null;pulse=null;show();
  }
  async function sync(){
    const mine=++command;
    clearTimeout(idleTimer);
    try {
      if(!enabled || document.hidden){
        syncAlarm();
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
        ctx=new Audio({latencyHint:'interactive'});
        master=createCabinMix(ctx);
      }
      await ctx.resume();
      if(mine===command){master.gain.setTargetAtTime(.55,ctx.currentTime,.18);syncAlarm();}
    }catch{
      if(mine===command){button.disabled=true;release();}
    }
  }
  button.addEventListener('click',()=>{enabled=!enabled;show();sync();});
  document.addEventListener('visibilitychange',()=>{if(ctx)sync();});
  window.addEventListener('pagehide',release);
  return active=>{
    if(active!==crossing){crossing=active;syncAlarm();}
  };
}
