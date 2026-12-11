export function trajectoryDisplay(id,t,number,esc){
  const a=t.atlas,grid=`chart-grid-${id}`,hatch=`chart-hatch-${id}`;
  const meters=[['i','i',a.chartInclination],['e','e',a.ecc],['pe','PE',a.chartPeri],['ap','AP',a.chartApo],
                ['v','v',a.chartSpeed],['period','P',a.chartPeriod]];
  return `<section data-live="${esc(a.chartLive)}" data-paused="${esc(a.chartPaused)}" data-still="${esc(t.settings.still)}" data-loading="—">
  <div class="nav-scope">
    <div class="scope-rail"><span>NAV / ${number}</span><span class="scope-signal"><i aria-hidden="true"></i> <span data-signal></span></span></div>
    <svg data-plot viewBox="0 0 280 182" role="img" aria-label="${esc(a.chartView+' · '+t.orbit[id])}">
      <defs>
        <pattern id="${grid}" patternUnits="userSpaceOnUse" x="0" y="1" width="20" height="18"><path d="M20 0H0V18" fill="none" stroke="currentColor" opacity=".22"/></pattern>
        <pattern id="${hatch}" patternUnits="userSpaceOnUse" width=".14" height=".14"><path d="M-.035 .035L.035 -.035 M0 .14L.14 0 M.105 .175L.175 .105" stroke="currentColor" stroke-width=".017"/></pattern>
      </defs>
      <rect width="280" height="182" fill="url(#${grid})"/>
      <path d="M6 91H274 M140 6V176" fill="none" stroke="currentColor" opacity=".35" stroke-dasharray="4 4"/>
      <circle data-globe cx="140" cy="91" fill="var(--mo-surface)" stroke="var(--instrument)"/>
${id==='sun'?'':`<path data-night fill="url(#${hatch})"/>`}
      <text x="140" y="94" text-anchor="middle">${esc(t.orbit[id])}</text>
${id==='sun'?'':`<text x="247" y="43" text-anchor="middle">${esc(t.orbit.sun)}</text><path data-sun-arrow d="M-9 0H9L4 -4 M9 0L4 4" fill="none" stroke="currentColor"/>`}
      <g fill="none" stroke="var(--instrument)"><path data-approach opacity=".45"/><path data-future stroke-dasharray="3 3" opacity=".85"/><path data-trail/></g>
${id==='mars'?`<g data-apsides visibility="hidden"><g data-apo><path d="M0 -5V5" stroke="currentColor"/><text x="0" y="-9" text-anchor="middle">AP</text></g><g data-peri><path d="M0 -5V5" stroke="currentColor"/><text x="5" y="-9">PE</text></g></g>`:''}
      <g data-ship><path d="M0 -3.4L3.4 0 0 3.4 -3.4 0Z" fill="var(--mo-accent-active)"/><path class="scope-lock" d="M-8 -4V-8H-4 M4 -8H8V-4 M8 4V8H4 M-4 8H-8V4" stroke="currentColor" fill="none"/></g>
    </svg>
    <div class="scope-rail"><span>${esc(a.chartView)}</span><span data-phase></span></div>
  </div>
  <p class="scope-key"><span>◆ ${esc(a.chartShip)}</span> <span>━ ${esc(a.chartTrail)}</span> <span>┄ ${esc(a.chartAhead)}</span></p>
  <dl class="scope-elements">${meters.map(([key,symbol,name])=>`<div><dt><b>${symbol}</b> · ${esc(name)}</dt><dd data-reading="${key}">—</dd></div>`).join('')}</dl>
  <small>${esc(a.chartDatum)}</small>
  </section>`;
}
