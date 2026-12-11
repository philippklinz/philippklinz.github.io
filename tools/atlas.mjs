// Build-time only. Each language page carries inert templates for its eight
// records. No ephemeris service, translation request or data fetch at runtime.
import {solarIrradiance} from '../assets/orbit-light.mjs';

import {trajectoryDisplay} from './trajectory.mjs';

export async function makeAtlas(read,flights,languages,esc){
  const pages=await read('atlas/pages'),sources=await read('atlas/sources'),records={};
  const keys=o=>Object.keys(o).sort().join('|');
  for(const [id,s] of Object.entries(sources)){
    if(!s.title || !s.publisher || new URL(s.url).protocol!=='https:')throw Error(`Invalid atlas source: ${id}`);
  }
  for(const id of Object.keys(flights)){
    const data=await read(`atlas/${id}/data`),text={};
    const refs=[...data.sources];
    if(id!=='sun'){
      const m=data.moons;
      if(!Number.isInteger(m.count)||m.count<0||!/^\d{4}-\d\d-\d\d$/.test(m.asOf))throw Error(`Invalid moon record: ${id}`);
      refs.push(m.source);
    }
    if(!refs.length || refs.some(ref=>!Object.hasOwn(sources,ref)))throw Error(`Missing atlas source: ${id}`);
    for(const [lang] of languages){
      const t=text[lang]=await read(`atlas/${id}/${lang}`);
      const required=['type','summary','body','orbit','atmosphere',...(id==='sun'?[]:['composition','tempRef'])];
      if(required.some(k=>typeof t[k]!=='string') || !t.facts || Object.keys(t.facts).length<3 || keys(t.facts)!==keys(text.en.facts)
         || keys(t)!==keys(text.en) || [...Object.values(t).filter(v=>v!==t.facts),...Object.values(t.facts)].some(v=>typeof v!=='string'||!v.trim()))
        throw Error(`Incomplete atlas translation: ${id}/${lang}`);
    }
    records[id]={data,text,refs};
  }
  return function atlasHtml(lang,t){
    const a=t.atlas,attrs=ids=>ids.map(id=>`data-${id.toLowerCase()}="${esc(a[id])}"`).join(' ');
    const number=(v,options={})=>{
      if(!Number.isFinite(v))throw Error(`Missing atlas measurement (${lang})`);
      return v.toLocaleString(lang,options);
    };
    const templates=Object.entries(records).map(([id,{data:d,text,refs}])=>{
      const sun=id==='sun',copy=text[lang],au=d.axisAU;
      const f=(v,unit='',digits=2)=>number(v,{maximumFractionDigits:digits})+(unit?' '+unit:'');
      const values={
        distance:()=>f(au,a.au), diameter:()=>f(2*d.radiusKm,'km',0),polarDiameter:()=>f(2*d.polarRadiusKm,'km',0),
        earthMass:()=>number(d.massKg/5.97217e24,{maximumSignificantDigits:3})+' M⊕',
        mass:()=>{const exp=Math.floor(Math.log10(d.massKg));return f(d.massKg/10**exp,'',3)+' × 10'+String(exp).replace(/\d/g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[c])+' kg';},
        years:()=>f(d.years,a.yearUnit,3),moons:()=>number(d.moons.count),density:()=>f(d.densityGcm3,'g/cm³',3),
        rotation:()=>f(Math.abs(d.rotationH),'h')+(d.rotationH<0?' · '+a.retrograde:''),
        tilt:()=>f(d.tiltDeg)+'°',gravity:()=>f(d.gravityMS2,'m/s²'),escape:()=>f(d.escapeKmS,'km/s'),
        axis:()=>f(au,a.au,4),peri:()=>f(au*(1-d.ecc),a.au,3),ap:()=>f(au*(1+d.ecc),a.au,3),
        ecc:()=>f(d.ecc,'',5),incl:()=>f(d.inclDeg,'',3)+'°',speed:()=>f(d.speedKmS,'km/s'),
        lightTime:()=>f(au*499.005/60,'min',1),solarSize:()=>f(2*Math.asin(695700/(149597870.7*au))*180/Math.PI,'',3)+'°',
        flux:()=>f(solarIrradiance(au),'W/m²'),composition:()=>copy.composition,temperature:()=>f(d.temperatureK,'K')+' · '+copy.tempRef,
        photosphere:()=>f(d.photosphereK,'K'),age:()=>f(d.ageGyr,a.billionYr),cycle:()=>f(d.cycleYears,a.yearUnit),
        core:()=>f(d.coreMK,'MK'),galacticCentre:()=>f(d.galacticCentreLy,a.ly),galacticYears:()=>f(d.galacticPeriodMyr,a.millionYr),
        galacticSpeed:()=>f(d.galacticSpeedKmS,'km/s')
      };
      const panels=Object.entries(pages[sun?'sun':'planet']).map(([page,fields])=>{
        const title=page==='orbit'&&sun?a.galaxy:page==='atmosphere'&&sun?a.activity:page==='atmosphere'&&id==='mercury'?a.exosphere:a[page];
        const rows=fields.map(k=>{
          const value=values[k]?.(),label=sun&&k==='rotation'?a.sunRotation:a[k];
          if(!value||!label)throw Error(`Missing atlas field: ${id}/${page}/${k}`);
          return `<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`;
        }).join('');
        const facts=Object.entries(copy.facts).map(([key,v])=>`<p data-fact="${esc(key)}" hidden>${esc(v)}</p>`).join('');
        return `<section data-page="${page}" data-title="${esc(title)}" hidden>
          <p>${esc(page==='overview'?copy.summary:copy[page])}</p><dl>${rows}</dl>
${page==='overview'?`<div class="atlas-almanac"><strong>${esc(a.fact)}</strong> <small data-fact-number></small><div aria-live="polite">${facts}</div><button type="button" data-next-fact>${esc(a.nextFact)} →</button></div>`:''}
${page==='orbit'&&!sun?`<small>${esc(a.atAxis)}</small>`:''}</section>`;
      }).join('');
      const refsHtml=refs.map(ref=>`<li><a lang="en" hreflang="en" href="${esc(sources[ref].url)}">${esc(sources[ref].publisher+' · '+sources[ref].title)}</a></li>`).join('');
      return `<template id="atlas-${id}" data-name="${flights[id].number} / ${esc(t.orbit[id])}" data-type="${esc(copy.type)}">
        ${panels}<details class="atlas-sources"><summary>${esc(a.sources)}</summary>${sun?'':`<small>${esc(a.asOf)}: ${esc(d.moons.asOf)}</small>`}<ul>${refsHtml}</ul></details></template>
        <template id="trajectory-${id}">${trajectoryDisplay(id,t,flights[id].number,esc)}</template>`;
    }).join('\n');
    return `<aside id="flight-instruments" class="corners" hidden aria-labelledby="instrument-title" ${attrs(['altitude','sunlit','partial','shadow','solarFlight','plasma','eclipse','loading'])} data-still="${esc(t.settings.still)}">
      <div class="module-label"><span id="instrument-title" data-data="${esc(a.title)}" data-trajectory="${esc(a.trajectory)}">${esc(a.title)}</span><button type="button" data-close aria-label="${esc(a.close)}" data-data="${esc(a.close)}" data-trajectory="${esc(a.closeTrajectory)}">×</button></div>
      <header><strong data-object></strong><small data-type></small></header>
      <div class="atlas-nav"><button type="button" data-prev aria-label="${esc(a.previous)}">‹</button><span data-page-label aria-live="polite"></span><button type="button" data-next aria-label="${esc(a.next)}">›</button></div>
      <div class="atlas-content" tabindex="0"><div data-records></div><div data-navigation hidden></div></div><div class="atlas-flight" data-telemetry></div>
    </aside>\n${templates}`;
  };
}
