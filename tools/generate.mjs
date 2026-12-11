import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { languages } from './languages.mjs';
import { makeAtlas } from './atlas.mjs';
import { defaultFlight, flights, posterFormats, solarAsset } from '../assets/orbit-flight.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const checkOnly = process.argv.includes('--check');
const modules = (await readdir(root + 'assets')).filter(name => name.endsWith('.mjs')).sort().map(name => `assets/${name}`);
const config = JSON.parse(await readFile(root + 'site.config.json', 'utf8'));
if (!Number.isSafeInteger(config.assetVersion) || config.assetVersion < 1) throw new Error('assetVersion must be a positive integer');
const assetQuery = `?v=${config.assetVersion}`;
const baseURL = config.siteURL.replace(/\/$/, '') + '/';
const siteHost = new URL(baseURL).hostname;
const readContent = async name => JSON.parse(await readFile(`${root}content/${name}.json`, 'utf8'));
const source = await readContent('en');
const provenance = await readContent('provenance');
const revision = createHash('sha256').update(JSON.stringify(source)).digest('hex');
const esc = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const atlasHtml=await makeAtlas(readContent,flights,languages,esc);
function flatten(value, path = '', result = {}) {
  if (typeof value === 'string') result[path] = value;
  else if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) flatten(item, path ? `${path}.${key}` : key, result);
  else throw new Error(`Invalid catalogue leaf: ${path}`);
  return result;
}
const sourceKeys = Object.keys(flatten(source)).sort();
const catalogue = {};
for (const [lang] of languages) {
  const messages = lang === 'en' ? source : await readContent(lang);
  const leaves = flatten(messages);
  if (JSON.stringify(Object.keys(leaves).sort()) !== JSON.stringify(sourceKeys)) throw new Error(`${lang}: catalogue shape differs from English`);
  if (Object.values(leaves).some(value => !value.trim())) throw new Error(`${lang}: empty translation`);
  if (provenance[lang]?.sourceRevision !== revision) throw new Error(`${lang}: stale source revision; reconcile translations before updating provenance`);
  if (messages.skills.groups.length !== 10) throw new Error(`${lang}: expected ten approved skills groups`);
  catalogue[lang] = messages;
}
const books = await readContent('books');
for (const book of books) {
  for (const [lang] of languages) {
    const edition = book.editions[lang] ?? book.editions.en;
    if (!edition?.title || !edition.shop || !languages.some(([tag]) => tag === edition.language) || new URL(edition.url).protocol !== 'https:') throw new Error(`${book.id}: invalid ${lang} book edition`);
  }
}
const contact = { user: 'ihaveabadcaseofdiarrhea', host: 'philipp-klinz.net' };
const encodedEmail = Buffer.from(`${contact.user}@${contact.host}`).toString('base64');
const route = lang => (lang==='en'?'':`${lang}/`)+'index.html';
const icon = (paths, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const icons = [
  '<path d="m12 2 9 5v10l-9 5-9-5V7Z"/>',
  '<rect x="3" y="3" width="18" height="18"/><path d="M3 7h18M3 12h18M3 17h18"/>',
  '<rect x="3" y="3" width="18" height="18"/><rect x="6" y="6" width="12" height="12"/>',
  '<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18"/>',
  '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
  '<path d="M3 3v18h18M7 17v-5m5 5V6m5 11V9"/>',
  '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
  '<rect x="2" y="5" width="20" height="14"/><path d="m2 5 10 8L22 5M2 19l7-8m13 8-7-8"/>',
  '<path d="m3 10 17-6v16L3 14Zm4 5 2 6h4l-2-5"/>',
  '<circle cx="12" cy="6" r="3"/><path d="M5 21v-4a7 7 0 0 1 14 0v4Z"/>'
];
function head(lang, t, prefix, is404 = false) {
  const url = baseURL + (lang === 'en' ? '' : `${lang}/`);
  const description = esc(is404 ? t.ui.notFoundText : t.header.invitation);
  const shareImage = esc(baseURL + 'assets/solar/sun-flare-share.v1.jpg');
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0c0d0e">
<title>${esc(is404 ? t.ui.notFound + ' — Philipp Klinz' : t.meta.title)}</title>
<meta name="description" content="${description}">
${is404 ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(url)}">
${languages.map(([tag]) => `<link rel="alternate" hreflang="${tag}" href="${esc(baseURL + (tag === 'en' ? '' : tag + '/'))}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${esc(baseURL)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Philipp Klinz">
${languages.map(([tag,,locale]) => `<meta property="og:locale${tag===lang?'':':alternate'}" content="${locale}">`).join('\n')}
<meta property="og:title" content="${esc(t.meta.title)}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${shareImage}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(t.meta.shareImageAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(t.meta.title)}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${shareImage}">
<meta name="twitter:image:alt" content="${esc(t.meta.shareImageAlt)}">`}
<link rel="icon" href="${prefix}assets/favicon.svg${assetQuery}" type="image/svg+xml" sizes="any">
<link rel="preload" href="${prefix}assets/fonts/LiberationSansWeb-Regular.latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${prefix}assets/fonts/LiberationSansWeb-Bold.latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${prefix}assets/fonts/fonts.css${assetQuery}">
<link rel="stylesheet" href="${prefix}assets/site.css${assetQuery}">`;
}
function orbitalDownloads(t,prefix) {
  const formats = Object.entries(posterFormats);
  const legend = formats.map(([,f])=>`<span>${f.label}: ${f.width} × ${f.height}</span>`).join(' · ');
  const rows = Object.entries(flights).map(([id,{number}]) => {
    const name = t.orbit[id];
    const links = formats.map(([view,{label,width,height}]) => {
      const description = `${label} – ${name}: ${t.downloads[view]} (${width} × ${height})`;
      return `<a href="${prefix+solarAsset(id,view,'png')}" type="image/png" download="${id}-${view}-${width}x${height}.png" aria-label="${esc(description)}"><span lang="en">${label}</span></a>`;
    }).join(' <span aria-hidden="true">|</span> ');
    return `<dt><span class="file-meta">${number} /</span> ${esc(name)}</dt><dd>${links}</dd>`;
  }).join('\n');
  return `<section class="legal-section" aria-labelledby="downloads">
              <h3 id="downloads">${esc(t.downloads.title)}</h3>
              <p class="file-meta download-formats" lang="en">PNG · ${legend}</p>
              <dl class="download-list">${rows}</dl>
            </section>`;
}
function flightSettings(s,a) {
  const gear = icon('<path d="m10 2-.6 2.6-1.6.7L5.5 4 3.9 5.6l1.3 2.2-.7 1.6L2 10v4l2.5.6.7 1.6-1.3 2.2L5.5 20l2.3-1.3 1.6.7.6 2.6h4l.6-2.6 1.6-.7 2.3 1.3 1.6-1.6-1.3-2.2.7-1.6L22 14v-4l-2.5-.6-.7-1.6 1.3-2.2L18.5 4l-2.3 1.3-1.6-.7L14 2Z"/><circle cx="12" cy="12" r="3.3"/>', 'gear-icon');
  return `<details id="flight-settings" class="footer-menu" name="footer-menus" hidden>
      <summary class="footer-trigger" aria-label="${esc(s.title)}" title="${esc(s.title)}"><span class="gear-key">${gear}</span></summary>
      <div class="footer-options settings-panel" role="group" aria-labelledby="settings-title">
        <div class="module-label" id="settings-title">${esc(s.title)}</div>
        <div class="settings-rows">
        ${[['data',a.mode],['trajectory',a.trajectoryMode]].map(([key,title])=>`<button type="button" class="setting-row" id="${key}-mode" data-instrument="${key}" role="switch" aria-checked="false" aria-controls="flight-instruments" aria-label="${esc(title)}" data-on="${esc(s.on)}" data-off="${esc(s.off)}"><span>${esc(title)}</span><span class="setting-value">${esc(s.off)}</span></button>`).join('\n        ')}
        <button type="button" class="setting-row" id="flight-light" role="switch" aria-checked="true" aria-label="${esc(s.lighting)}: ${esc(s.cinematic)}" disabled data-cinematic="${esc(s.cinematic)}" data-real="${esc(s.real)}"><span>${esc(s.lighting)}</span><span class="setting-value">${esc(s.cinematic)}</span></button>
        <button type="button" class="setting-row" id="flight-playback" disabled data-play="${esc(s.play)}" data-pause="${esc(s.pause)}" data-still="${esc(s.still)}"><span>${esc(s.animation)}</span><span class="setting-value">${esc(s.pause)}</span></button>
        <div class="setting-row" role="group" aria-labelledby="speed-label">
          <span id="speed-label">${esc(s.speed)}</span><span class="speed-stepper">
            <button type="button" id="flight-slower" aria-label="${esc(s.slower)}" disabled>−</button>
            <output id="flight-speed" aria-labelledby="speed-label">1×</output>
            <button type="button" id="flight-faster" aria-label="${esc(s.faster)}" disabled>+</button>
          </span>
        </div>
        <button type="button" class="setting-row" id="cabin-sound" aria-pressed="false" disabled data-on="${esc(s.on)}" data-off="${esc(s.off)}" data-unavailable="${esc(s.unavailable)}"><span>${esc(s.sound)}</span><span class="setting-value" aria-hidden="true">${esc(s.off)}</span></button>
        <button type="button" class="setting-row" id="cupola-view" aria-pressed="false" disabled data-on="${esc(s.on)}" data-off="${esc(s.off)}" data-unavailable="${esc(s.unavailable)}" data-loading="${esc(s.cupolaLoading)}" data-retry="${esc(s.cupolaRetry)}"><span>${esc(s.cupola)}</span><span class="setting-value">${esc(s.off)}</span></button>
        <fieldset id="camera-controls" disabled>
          <legend>${esc(s.camera)}</legend>
          <div class="camera-modes">
            <label><input type="radio" name="camera-mode" value="auto" checked> ${esc(s.auto)}</label>
            <label><input type="radio" name="camera-mode" value="pointer"> ${esc(s.pointer)}</label>
            <label hidden><input type="radio" name="camera-mode" value="sensor" disabled> ${esc(s.sensor)}</label>
          </div>
          <p role="status" data-https="${esc(s.sensorHttps)}" data-unsupported="${esc(s.sensorUnsupported)}" data-wait="${esc(s.sensorWait)}" data-denied="${esc(s.sensorDenied)}" data-fallback="${esc(s.sensorFallback)}"></p>
         </fieldset>
        </div>
      </div>
    </details>`;
}
function page(lang, nativeName) {
  const t = catalogue[lang];
  const docsLang = lang === 'pl' ? 'en' : lang; // GitHub Docs has no Polish edition.
  const prefix = lang === 'en' ? './' : '../';
  // A module's query isn't inherited by its relative imports. Map them in the HTML, too.
  const imports = Object.fromEntries(modules.map(path => [prefix + path, prefix + path + assetQuery]));
  const languageLinks = languages.map(([tag, name]) => `<a class="footer-choice language-link" href="${prefix + route(tag)}" lang="${tag}" hreflang="${tag}"${tag === lang ? ' aria-current="page"' : ''}><span aria-hidden="true"><b>${esc(tag)}</b> /</span>${esc(name)}</a>`).join('\n');
  // The fragment also selects a still in browsers without JavaScript.
  const orbitLinks = Object.entries(flights).map(([id,f])=>`<a class="footer-choice" data-flight="${id}" href="?scene=${id}#scene-${id}"><span aria-hidden="true"><b>${f.number}</b> /</span><span class="readout-value">${esc(t.orbit[id])}</span></a>`).join('\n');
  const posters = Object.keys(flights).map(id=>`<picture id="scene-${id}"${id===defaultFlight?' class="is-default"':''}><source media="(orientation: portrait)" srcset="${prefix+solarAsset(id,'tall')}"><img src="${prefix+solarAsset(id,'wide')}" width="${posterFormats.wide.width}" height="${posterFormats.wide.height}" alt="" role="presentation" loading="lazy"></picture>`).join('\n  ');
  const controlLabel = label => `<span class="module-label">${esc(label)}</span>`;
  const readout = (label, code, value) => `${controlLabel(label)}<span class="control-value"><span><span class="readout-code"${code?'':' hidden'}><b>${esc(code)}</b> / </span><span class="readout-value">${esc(value)}</span></span><span class="chevron" aria-hidden="true"></span></span>`;
  const files = [['profile',t.header.profileTab],['skills',t.skills.label],['personal',t.header.personalTab],['imprint',t.legal.title]];
  const digits = n => String(n).padStart(2,'0');
  const count = digits(files.length);
  const strip = i => `<div class="module-label" aria-hidden="true"><span>${esc(files[i][1])}</span><span>PK–${digits(i+1)}</span></div>`;
  return `<!doctype html>
<html lang="${lang}">
<head>${head(lang, t, prefix)}</head>
<body class="orbit-body">
<a class="skip-link" href="#main">${esc(t.ui.skip)}</a>
<script>{const root=document.documentElement;root.classList.add('orbit-boot');setTimeout(()=>root.classList.remove('orbit-boot'),8500)}</script>
<div class="orbit-scene" aria-hidden="true">
  ${posters}
  <canvas id="orbit-sky"></canvas>
</div>
<div id="look-surface" role="region" aria-label="${esc(t.settings.lookHint)}" tabindex="0" hidden></div>
<main id="main" tabindex="-1">
  <div id="hud" class="hero">
    <div class="hud-caption"><span class="tape-code" aria-hidden="true"></span>${esc(siteHost)}<span class="caption-rule" aria-hidden="true"></span><span class="call-sign" aria-hidden="true">PK / 01–${count}</span></div>
    <div class="hud-grid">
      <div class="index-module corners">
        <div class="module-label"><span>${esc(t.orbit.index)}</span><span aria-hidden="true">${count}</span></div>
        <nav class="hero-tabs" aria-label="${esc(t.header.tabsLabel)}">${files.map(([id,label],i) => `<a id="tab-${id}" href="#${id}" data-slide="${id}"><span class="tab-number" aria-hidden="true">${digits(i+1)}</span>${esc(label)}</a>`).join('\n')}</nav>
        <div class="index-scale" aria-hidden="true"></div>
      </div>
      <div class="hero-panels corners">
        <section id="profile" class="hero-panel" aria-labelledby="name">
          ${strip(0)}<div class="file-body">
            <div class="identity"><div><p class="file-meta">${esc(t.header.greeting)}</p><h1 id="name">Philipp Klinz</h1><p>${esc(t.header.role)}</p></div><img class="hero-portrait" src="${prefix}assets/philipp-klinz.jpg" alt="${esc(t.ui.portrait)}" width="1024" height="1024" decoding="async"></div>
            <p class="profile-copy">${esc(t.header.description)}</p>
            <p>${esc(t.header.invitation)}</p>
          </div>
        </section>
        <section id="skills" class="hero-panel" aria-labelledby="skills-title">
          ${strip(1)}<div class="file-body"><h2 id="skills-title">${esc(t.skills.title)}</h2><p>${esc(t.skills.intro)}</p>
          <div class="skills-grid">${t.skills.groups.map((group, i) => `<article class="skill"><div class="skill-heading">${icon(icons[i], 'skill-icon')}<h3>${esc(group.title)}</h3></div><ul>${group.items.map(item => `<li>${esc(item)}</li>`).join('')}</ul></article>`).join('\n')}</div></div>
        </section>
        <section id="personal" class="hero-panel" aria-labelledby="tab-personal">
          ${strip(2)}<div class="file-body"><h2 id="books">${esc(t.books.title)}</h2><div class="book-list">${books.map(book => {
            const edition = book.editions[lang] ?? book.editions.en;
            return `<article class="book"><p class="file-meta">${esc(book.author)}</p><h3 lang="${edition.language}"><a href="${esc(edition.url)}" hreflang="${edition.language}" rel="external" aria-label="${esc(edition.title)} · ${esc(edition.shop)}">${esc(edition.title)}</a></h3></article>`;
          }).join('\n')}</div>
            <h2 id="interests">${esc(t.interests.title)}</h2><p><strong>${esc(t.interests.question)}</strong></p><p>${esc(t.interests.description)}</p>
          </div>
        </section>
        <section id="imprint" class="hero-panel" aria-labelledby="imprint-title">
          ${strip(3)}<div class="file-body legal-copy">
            <h2 id="imprint-title">${esc(t.legal.title)}</h2>
            <p>${esc(t.legal.projectNotice)}</p>
            <p>${esc(t.legal.disclosure)}</p>
            <section class="legal-section">
              <h3>${esc(t.legal.contact)}</h3>
              <dl class="legal-fields">
                <dt class="file-meta">${esc(t.legal.owner)}</dt><dd>Philipp Klinz</dd>
                <dt class="file-meta">${esc(t.legal.residence)}</dt><dd>${esc(t.legal.place)}</dd>
                <dt class="file-meta">${esc(t.legal.email)}</dt><dd data-email="${encodedEmail}">${esc(contact.user)} [at] ${esc(contact.host.replaceAll('.', ' [dot] '))}</dd>
              </dl>
            </section>
            <section class="legal-section">
              <h3>${esc(t.credits.rights)}&nbsp;©&nbsp;Philipp&nbsp;Klinz</h3>
              <p>${esc(t.credits.reserved)}</p>
            </section>
            <section class="legal-section sources">
              <h3 lang="en">Sources</h3>
              <ul>
                <li><a href="https://jollyschwarz.com/">${esc(t.ui.portraitCredit)}</a></li>
                <li><a href="https://github.com/philippklinz/LiberationFontsWeb">LiberationFontsWeb</a></li>
                <li><a href="https://astrogeology.usgs.gov/search/map/mercury-messenger-global-products" title="${esc(t.credits.mercuryMap)}">MESSENGER · NASA/JHUAPL/Carnegie/USGS</a></li>
                <li><a href="https://astrogeology.usgs.gov/search/map/mars_viking_global_color_mosaic_925m" title="${esc(t.credits.marsColour)}">Viking · NASA/USGS</a></li>
                <li><a href="https://pds-geosciences.wustl.edu/missions/mgs/megdr.html" title="${esc(t.credits.marsRelief)}">Mars Global Surveyor · NASA/GSFC/MOLA</a></li>
                <li><a href="https://science.nasa.gov/photojournal/cassinis-best-maps-of-jupiter-cylindrical-map/" title="${esc(t.credits.jupiterMap)} · PIA07782">Cassini · NASA/JPL/Space Science Institute</a></li>
                <li><a href="https://ssd.jpl.nasa.gov/horizons/">Horizons · NASA/JPL Solar System Dynamics</a></li>
                <li><a href="https://www.cosmos.esa.int/web/hipparcos/catalogues">Hipparcos &amp; Tycho · ESA (1997)</a></li>
                <li><a href="https://svs.gsfc.nasa.gov/4851/" lang="en">Deep Star Maps 2020 · NASA/Goddard SVS, Ernie Wright · ESA/Gaia/DPAC</a></li>
                <li>${esc(t.credits.orbitalImplementation)}</li>
              </ul>
            </section>
            ${orbitalDownloads(t,prefix)}
            <section class="legal-section" aria-labelledby="hosting">
              <h3 id="hosting">${esc(t.legal.hosting.title)}</h3>
              ${t.legal.hosting.paragraphs.map(p => `<p>${esc(p)}</p>`).join('\n              ')}
              <ul>
                <li><a href="https://docs.github.com/${docsLang}/pages/getting-started-with-github-pages/what-is-github-pages#data-collection" hreflang="${docsLang}">${esc(t.legal.hosting.pagesLink)}</a></li>
                <li><a href="https://docs.github.com/${docsLang}/site-policy/privacy-policies/github-general-privacy-statement" hreflang="${docsLang}">${esc(t.legal.hosting.privacyLink)}</a></li>
              </ul>
              <p>${esc(t.legal.hosting.closing)} <a href="?scene=uranus&amp;hud=off#scene-uranus">${esc(t.legal.hosting.flightLink)}</a></p>
            </section>
          </div>
        </section>
      </div>
    </div>
  </div>
</main>
${atlasHtml(lang,t)}
<footer class="footer">
  <div class="control-hud corners">
    <div id="orbit-progress" role="progressbar" aria-label="${esc(t.orbit.loading)}" aria-valuemin="0" aria-valuemax="3" aria-valuenow="3" aria-valuetext="${esc(t.orbit.still)}" data-chart="${esc(t.orbit.chart)}" data-optics="${esc(t.orbit.optics)}" data-contact="${esc(t.orbit.contact)}" data-still="${esc(t.orbit.still)}" data-unavailable="${esc(t.orbit.unavailable)}"></div>
    <button id="content-toggle" class="footer-trigger" type="button" hidden aria-controls="hud" aria-expanded="false" data-hide="${esc(t.controls.hide)}" data-show="${esc(t.controls.show)}">
      ${controlLabel(t.controls.content)}<span class="control-value">${esc(t.controls.show)}</span>
    </button>
    <details id="orbit-picker" class="footer-menu" name="footer-menus">
      <summary class="footer-trigger" data-label="${esc(t.orbit.view)}" aria-label="${esc(t.orbit.view)}">${readout(t.orbit.view, '', t.orbit.choose)}</summary>
      <nav class="footer-options" aria-label="${esc(t.orbit.view)}">${orbitLinks}</nav>
    </details>
    <details class="footer-menu languages" name="footer-menus">
      <summary class="footer-trigger" aria-label="${esc(t.ui.language)}: ${esc(nativeName)}">${readout(t.ui.language, lang, nativeName)}</summary>
      <nav class="footer-options" aria-label="${esc(t.ui.language)}">${languageLinks}</nav>
    </details>
    ${flightSettings(t.settings,t.atlas)}
  </div>
</footer>
<script type="importmap">${JSON.stringify({ imports })}</script>
<script src="${prefix}assets/site.js${assetQuery}" defer></script>
<script type="module" src="${prefix}assets/orbit.mjs${assetQuery}"></script>
</body>
</html>
`;
}
async function output(path, html) {
  if (checkOnly) {
    if (await readFile(root + path, 'utf8') !== html) throw new Error(`Generated file is out of date: ${path}`);
  } else {
    await mkdir(dirname(root + path), { recursive: true });
    await writeFile(root + path, html);
  }
}
for (const [lang, name] of languages) await output(route(lang), page(lang,name));
// A single Pages error document offers every supported language, even without JS.
await output('404.html', `<!doctype html><html lang="en"><head>${head('en', source, baseURL, true)}</head><body><main class="container not-found"><h1>404</h1>${languages.map(([lang, name]) => `<article lang="${lang}"><span class="eyebrow">${esc(name)}</span><h2>${esc(catalogue[lang].ui.notFound)}</h2><p>${esc(catalogue[lang].ui.notFoundText)}</p><a href="${baseURL + route(lang)}">${esc(catalogue[lang].ui.home)}</a></article>`).join('\n')}</main></body></html>\n`);
await output('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${languages.map(([lang]) => `<url><loc>${esc(baseURL + (lang === 'en' ? '' : lang + '/'))}</loc></url>`).join('')}</urlset>\n`);
console.log(`${checkOnly ? 'Verified' : 'Generated'} ${languages.length} language pages, a multilingual 404 and sitemap. ${Object.keys(flights).length} scenes share each page.`);
