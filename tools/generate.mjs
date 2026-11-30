import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { languages } from './languages.mjs';
import { flights, solarAsset } from '../assets/orbit-flight.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const checkOnly = process.argv.includes('--check');
const hash = content => createHash('sha256').update(content).digest('hex').slice(0, 16);
// Keep each published asset filename immutable so cached HTML stays compatible.
const assetFiles = ['assets/site.css', 'assets/site.js', 'assets/orbit-flight.mjs', 'assets/orbit-render.mjs', 'assets/orbit.mjs'];
const versionedAssets = {};
for (const path of assetFiles) {
  let content = await readFile(root + path, 'utf8');
  // Publish in dependency order so a cached module never imports a newer shader.
  if(path.endsWith('.mjs'))content=content.replace(/from '\.\/([\w-]+\.mjs)'/g,(_,file)=>{
    const target=versionedAssets[`assets/${file}`];
    if(!target)throw Error(`${path}: unpublished dependency ${file}`);
    return `from './${target.slice('assets/'.length)}'`;
  });
  const versionedPath = path.replace(/\.(css|js|mjs)$/, `.${hash(content)}.$1`);
  versionedAssets[path] = versionedPath;
  await output(versionedPath, content);
}
const config = JSON.parse(await readFile(root + 'site.config.json', 'utf8'));
const baseURL = config.siteURL.replace(/\/$/, '') + '/';
const siteHost = new URL(baseURL).hostname;
const source = JSON.parse(await readFile(root + 'locales/en.json', 'utf8'));
const provenance = JSON.parse(await readFile(root + 'locales/provenance.json', 'utf8'));
const revision = createHash('sha256').update(JSON.stringify(source)).digest('hex');
const esc = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
function flatten(value, path = '', result = {}) {
  if (typeof value === 'string') result[path] = value;
  else if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) flatten(item, path ? `${path}.${key}` : key, result);
  else throw new Error(`Invalid catalogue leaf: ${path}`);
  return result;
}
const sourceKeys = Object.keys(flatten(source)).sort();
const catalogue = {};
for (const [lang] of languages) {
  const messages = JSON.parse(await readFile(root + `locales/${lang}.json`, 'utf8'));
  const leaves = flatten(messages);
  if (JSON.stringify(Object.keys(leaves).sort()) !== JSON.stringify(sourceKeys)) throw new Error(`${lang}: catalogue shape differs from English`);
  if (Object.values(leaves).some(value => !value.trim())) throw new Error(`${lang}: empty translation`);
  if (provenance[lang]?.sourceRevision !== revision) throw new Error(`${lang}: stale source revision; reconcile translations before updating provenance`);
  if (messages.skills.groups.length !== 10) throw new Error(`${lang}: expected ten approved skills groups`);
  catalogue[lang] = messages;
}
const books = JSON.parse(await readFile(root + 'content/books.json', 'utf8'));
for (const book of books) {
  for (const [lang] of languages) {
    const edition = book.editions[lang] ?? book.editions.en;
    if (!edition?.title || !edition.shop || !languages.some(([tag]) => tag === edition.language) || new URL(edition.url).protocol !== 'https:') throw new Error(`${book.id}: invalid ${lang} book edition`);
  }
}
const pageVersion = hash(JSON.stringify({ config, catalogue, books, versionedAssets }) + await readFile(fileURLToPath(import.meta.url), 'utf8'));
const contact = { user: 'webdiarrhea', host: 'philipp-klinz.net' };
const encodedEmail = Buffer.from(`${contact.user}@${contact.host}`).toString('base64');
const route = (lang,id='jupiter') => (lang==='en'?'':`${lang}/`)+flights[id].page;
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
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0c0d0e">
<title>${esc(is404 ? t.ui.notFound + ' — Philipp Klinz' : t.meta.title)}</title>
<meta name="description" content="${esc(t.meta.description)}">
${is404 ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(url)}">
${languages.map(([tag]) => `<link rel="alternate" hreflang="${tag}" href="${esc(baseURL + (tag === 'en' ? '' : tag + '/'))}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${esc(baseURL)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(t.meta.title)}">
<meta property="og:description" content="${esc(t.meta.description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(baseURL + 'assets/philipp-klinz.jpg')}">
<meta property="og:image:alt" content="${esc(t.ui.portrait)}">`}
<link rel="icon" href="${prefix}assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="${prefix}assets/fonts/LiberationSansWeb-Regular.latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${prefix}assets/fonts/LiberationSansWeb-Bold.latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${prefix}assets/fonts/fonts.css">
<link rel="stylesheet" href="${prefix + versionedAssets['assets/site.css']}">`;
}
function page(lang, nativeName, id) {
  const t = catalogue[lang];
  const prefix = lang === 'en' ? './' : '../';
  const languageLinks = languages.map(([tag, name]) => `<a class="footer-choice language-link" href="${prefix + route(tag,id)}?v=${pageVersion}" lang="${tag}" hreflang="${tag}"${tag === lang ? ' aria-current="page"' : ''}><span aria-hidden="true"><b>${esc(tag)}</b> /</span>${esc(name)}</a>`).join('\n');
  const orbitLinks = Object.entries(flights).map(([key,f])=>`<a class="footer-choice" data-flight="${key}" href="${prefix + route(lang,key)}?v=${pageVersion}"${key===id?' aria-current="page"':''}><span aria-hidden="true"><b>${f.number}</b> /</span><span class="readout-value">${esc(t.orbit[key])}</span></a>`).join('\n');
  const readout = (label, code, value) => `<span>${esc(label)}<br><b>${esc(code)}</b> / <span class="readout-value">${esc(value)}</span></span>`;
  const files = [['profile',t.header.profileTab],['skills',t.skills.label],['books',t.header.booksTab],['interests',t.header.interestsTab],['imprint',t.legal.title]];
  const digits = n => String(n).padStart(2,'0');
  const count = digits(files.length);
  const strip = i => `<div class="module-label" aria-hidden="true"><span>${esc(files[i][1])}</span><span>PK–${digits(i+1)}</span></div>`;
  return `<!doctype html>
<html lang="${lang}" data-theme="dark">
<head>${head(lang, t, prefix)}</head>
<body id="top" class="orbit-body" data-orbit="${id}" data-orbit-file="${flights[id].page}">
<a class="skip-link" href="#main">${esc(t.ui.skip)}</a>
<dialog id="orbit-loader" aria-labelledby="load-title" data-chart="${esc(t.orbit.chart)}" data-optics="${esc(t.orbit.optics)}" data-contact="${esc(t.orbit.contact)}" data-still="${esc(t.orbit.still)}">
  <div class="module-label" aria-hidden="true"><span>${esc(t.orbit.view)}</span><span>PK / NAV</span></div>
  <div class="load-body"><p class="load-target">${flights[id].number} / ${esc(t.orbit[id])}</p><h2 id="load-title">${esc(t.orbit.loading)}</h2>
    <progress max="2" value="0" aria-labelledby="load-title"></progress><p class="load-phase" role="status">${esc(t.orbit.chart)}</p>
    <form method="dialog"><button type="submit">${esc(t.orbit.skip)}</button></form>
  </div>
</dialog>
<script>{const d=document.getElementById('orbit-loader');if(d.showModal){d.showModal();setTimeout(()=>{if(d.open&&!d.hasAttribute('data-managed'))d.close()},8500)}}</script>
<div class="orbit-scene" aria-hidden="true">
  <picture><source media="(orientation: portrait)" srcset="${prefix+solarAsset(id,'tall')}"><img src="${prefix+solarAsset(id,'wide')}" width="2560" height="1440" alt="" role="presentation" fetchpriority="high"></picture>
  <canvas id="orbit-sky"></canvas>
</div>
<main id="main" tabindex="-1">
  <details id="hud" class="hero" open>
    <summary class="hud-caption" aria-controls="hud-files"><span class="tape-code" aria-hidden="true"></span>${esc(siteHost)}<span class="caption-rule" aria-hidden="true"></span><span class="call-sign" aria-hidden="true">PK / 01–${count}</span><span class="fold-mark" aria-hidden="true"></span></summary>
    <div id="hud-files" class="hud-grid">
      <div class="index-module corners">
        <div class="module-label"><span>${esc(t.orbit.index)}</span><span aria-hidden="true">${count}</span></div>
        <nav class="hero-tabs" aria-label="${esc(t.header.tabsLabel)}">${files.map(([id,label],i) => `<a id="tab-${id}" href="#${id}" data-slide="${id}"><span class="tab-number" aria-hidden="true">${digits(i+1)}</span>${esc(label)}</a>`).join('\n')}</nav>
        <div class="index-scale" aria-hidden="true"></div>
      </div>
      <div class="hero-panels corners">
        <section id="profile" class="hero-panel" aria-labelledby="name">
          ${strip(0)}<div class="file-body">
            <div class="identity"><div><p class="hero-kicker">${esc(t.header.greeting)}</p><h1 id="name">Philipp Klinz</h1><p class="profile-role">${esc(t.header.role)}</p></div><img class="hero-portrait" src="${prefix}assets/philipp-klinz.jpg" alt="${esc(t.ui.portrait)}" title="${esc(t.ui.portraitTooltip)}" width="1024" height="1024" decoding="async"></div>
            <p class="profile-copy">${esc(t.header.description)}</p>
          </div>
        </section>
        <section id="skills" class="hero-panel" aria-labelledby="skills-title">
          ${strip(1)}<div class="file-body"><h2 id="skills-title">${esc(t.skills.title)}</h2><p>${esc(t.skills.intro)}</p>
          <div class="skills-grid">${t.skills.groups.map((group, i) => `<article class="skill"><div class="skill-heading">${icon(icons[i], 'skill-icon')}<h3>${esc(group.title)}</h3></div><ul>${group.items.map(item => `<li>${esc(item)}</li>`).join('')}</ul></article>`).join('\n')}</div></div>
        </section>
        <section id="books" class="hero-panel" aria-labelledby="books-title">
          ${strip(2)}<div class="file-body"><h2 id="books-title">${esc(t.books.title)}</h2><div class="book-list">${books.map(book => {
            const edition = book.editions[lang] ?? book.editions.en;
            return `<article class="book"><p class="book-author">${esc(book.author)}</p><h3 lang="${edition.language}"><a href="${esc(edition.url)}" hreflang="${edition.language}" rel="external" aria-label="${esc(edition.title)} · ${esc(edition.shop)}">${esc(edition.title)}</a></h3></article>`;
          }).join('\n')}</div></div>
        </section>
        <section id="interests" class="hero-panel" aria-labelledby="interests-title">
          ${strip(3)}<div class="file-body"><h2 id="interests-title">${esc(t.interests.title)}</h2><p class="interest-question">${esc(t.interests.question)}</p><p>${esc(t.interests.description)}</p></div>
        </section>
        <section id="imprint" class="hero-panel" aria-labelledby="imprint-title">
          ${strip(4)}<div class="file-body legal-copy">
            <h2 id="imprint-title">${esc(t.legal.title)}</h2>
            <p class="legal-disclosure">${esc(t.legal.disclosure)}</p>
            <section class="legal-section">
              <h3>${esc(t.legal.contact)}</h3>
              <dl class="legal-fields">
                <dt>${esc(t.legal.owner)}</dt><dd>Philipp Klinz</dd>
                <dt>${esc(t.legal.residence)}</dt><dd>${esc(t.legal.place)}</dd>
                <dt>${esc(t.legal.email)}</dt><dd data-email="${encodedEmail}">${esc(contact.user)} [at] ${esc(contact.host.replaceAll('.', ' [dot] '))}</dd>
              </dl>
              <p class="legal-scope">${esc(t.legal.scope)}</p>
            </section>
            <section class="legal-section">
              <h3>${esc(t.credits.rights)}</h3>
              <p><strong>© Philipp Klinz</strong></p>
              <p>${esc(t.credits.reserved)}</p>
            </section>
            <section class="legal-section">
              <h3>${esc(t.credits.photo)}</h3>
              <p><a href="https://jollyschwarz.com/">${esc(t.ui.portraitCredit)}</a></p>
            </section>
            <section class="legal-section">
              <h3>${esc(t.credits.jupiterMap)}</h3>
              <p><a href="https://science.nasa.gov/photojournal/cassinis-best-maps-of-jupiter-cylindrical-map/">Cassini · PIA07782</a></p>
              <p>NASA/JPL/Space Science Institute</p>
            </section>
            <section class="legal-section">
              <h3>${esc(t.credits.fonts)}</h3>
              <dl class="legal-fields">
                <dt>${esc(t.credits.families)}</dt><dd>Liberation Sans Web<br>Liberation Mono Web</dd>
                <dt>${esc(t.credits.project)}</dt><dd><a href="https://github.com/philippklinz/LiberationFontsWeb">LiberationFontsWeb</a></dd>
                <dt>${esc(t.credits.licence)}</dt><dd><a href="https://openfontlicense.org/open-font-license-official-text/" hreflang="en">SIL Open Font License 1.1</a></dd>
              </dl>
            </section>
          </div>
        </section>
      </div>
    </div>
  </details>
</main>
<footer class="shell footer">
  <details id="orbit-picker" class="footer-menu" name="footer-menus">
    <summary class="footer-readout footer-trigger" data-label="${esc(t.orbit.view)}" aria-label="${esc(t.orbit.view)}: ${esc(t.orbit[id])}">${readout(t.orbit.view, flights[id].number, t.orbit[id])}<span class="chevron" aria-hidden="true"></span></summary>
    <nav class="footer-options" aria-label="${esc(t.orbit.view)}">${orbitLinks}</nav>
  </details>
  <span class="stamp-scale" aria-hidden="true"></span>
  <details class="footer-menu languages" name="footer-menus">
    <summary class="footer-readout footer-trigger" aria-label="${esc(t.ui.language)}: ${esc(nativeName)}">${readout(t.ui.language, lang, nativeName)}<span class="chevron" aria-hidden="true"></span></summary>
    <nav class="footer-options" aria-label="${esc(t.ui.language)}">${languageLinks}</nav>
  </details>
</footer>
<script src="${prefix + versionedAssets['assets/site.js']}" defer></script>
<script type="module" src="${prefix + versionedAssets['assets/orbit.mjs']}"></script>
</body>
</html>
`;
}
async function output(path, html) {
  if (checkOnly) {
    if (await readFile(root + path, 'utf8') !== html) throw new Error(`Generated file is out of date: ${path}`);
  } else {
    const parent = path.slice(0, path.lastIndexOf('/'));
    if (parent) await mkdir(root + parent, { recursive: true });
    await writeFile(root + path, html);
  }
}
for (const [lang, name] of languages) for(const id of Object.keys(flights)) await output(route(lang,id), page(lang,name,id));
// A single Pages error document offers every supported language, even without JS.
await output('404.html', `<!doctype html><html lang="en"><head>${head('en', source, baseURL, true)}</head><body><main class="container not-found"><h1>404</h1>${languages.map(([lang, name]) => `<article lang="${lang}"><span class="eyebrow">${esc(name)}</span><h2>${esc(catalogue[lang].ui.notFound)}</h2><p>${esc(catalogue[lang].ui.notFoundText)}</p><a href="${baseURL + route(lang)}">${esc(catalogue[lang].ui.home)}</a></article>`).join('\n')}</main></body></html>\n`);
await output('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${languages.map(([lang]) => `<url><loc>${esc(baseURL + (lang === 'en' ? '' : lang + '/'))}</loc></url>`).join('')}</urlset>\n`);
console.log(`${checkOnly ? 'Verified' : 'Generated'} ${Object.keys(flights).length} orbital views in 3 languages, a multilingual 404 and sitemap. ${sourceKeys.length} message leaves per language. Source: ${revision}`);
