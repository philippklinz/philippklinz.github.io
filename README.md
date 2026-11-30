# Philipp Klinz

Personal website for **Philipp Klinz**, hosted through GitHub Pages. The canonical address is **https://philipp-klinz.net/**.

**`cassette-orbit`** is a new composition based on `main`: a full-viewport close pass over a dark planet, sunlight grazing its right-hand limb. Two compact HUD modules sit on the night side. The index selects the profile, skills, books, interests or legal notice (05). The reading frame keeps its top edge when switching records. It grows down to fit the text until its bottom margin matches its top margin; longer text scrolls beneath the record label. A separate control HUD at the lower right contains the orbit and language selectors and a button to hide or show the entire dossier. The controls remain available with the dossier hidden. On narrow screens the index sits above the reading frame.

### Making the view

- Use **Orbital view** in the footer to switch between **00 / Sun** (`sun.html`), **02 / Venus** (`venus.html`), **05 / Jupiter** (`index.html`, the default) and **06 / Saturn** (`saturn.html`). Every language has all four routes. With JavaScript, switching keeps the dossier in place and supports Back/Forward.
- A 3 px amber line spans **Content · Orbital view · Language**. It fills as the scene becomes ready and stays full. The controls work while the opening scene is black or a transfer is in progress. During a transfer, the outgoing planet fades to black over 350 ms while the destination loads. Its first rendered frame (or decoded still) fades in over 800 ms. Reduced motion skips both fades.
- **00 / Sun** is a time-compressed, filtered solar view. The camera orbits at 1.25 solar radii from the centre. Above two spots on a slowly evolving granular photosphere, an erupting prominence rises, expands outward and crosses the camera at **30 s**. `assets/orbit-sun.mjs` samples the emitting plasma in three dimensions, stopping each ray at the photosphere. The warm colours and relative brightness are composed to show both layers together. The event repeats on the next orbit.
- `assets/orbit-flight.mjs` sets the Sun's angular diameter from its nominal radius (695,700 km) and each planet's mean orbital distance. The flybys are time-compressed compositions, not ephemerides. From above [Venus's cloud deck](https://science.nasa.gov/venus/facts/) the Sun spans **0.737°** at 0.723 AU, compared with 0.533° at Earth. The scene is exposed for the clouds: the photosphere saturates white and grazing rays warm in a thin haze. The low-contrast ivory clouds are procedural; the solid ground is hidden. Venus has no moons or rings.
- The Sun spans ~0.10° at Jupiter and ~0.056° at Saturn. At Jupiter its centre clears the limb after about 5½ seconds. Europa and Ganymede are projected and occluded in the same camera as the planet. At Saturn, rays intersect a tilted-in-view annular disk with the Cassini Division, Encke gap and shadows.
- `assets/orbit-render.mjs` renders a full-screen triangle with a perspective camera, analytical silhouettes and pixel-filtered edges. Jupiter uses a locally served Cassini colour map, trilinear mipmaps, anisotropic filtering where available, and separate fine cloud structure. Saturn's bands and rings are procedural. The framebuffer follows device pixels within a 4K pixel budget; tabs in the background stop drawing.
- With reduced motion, data saving, disabled JavaScript or a failed renderer, each route uses its own local still. To re-export them, open `tools/orbit-proof.html` over HTTP, choose the orbit and framing, and save its frame at 18 s to `assets/solar/` (2560×1440 or 1080×1920). Keep existing versioned assets when publishing changed imagery. Map provenance and processing are in [NOTICE.md](NOTICE.md).

## Languages

- English: `index.html` (default)
- German: `de/index.html`
- Polish: `pl/index.html`

Each version is a complete static HTML document. Reading, navigation and language selection work without JavaScript; all five panels are then shown in sequence. JavaScript enables the manual tabs and preserves the selected panel and current section when changing language. Tabs support arrow keys, Home and End, with no automatic rotation. The selected panel is recorded in the URL. The site contains no analytics, cookies, remote translation service or external runtime service. All assets are served locally.

The profile shows Jolly Schwarz's original photograph as a static greyscale image. Only the orbital background uses WebGL.

The owner explicitly limited this website to these three languages. Book titles and links follow the chosen edition in `content/books.json`, with matching language attributes. The owner prefers an English edition when no Polish edition is available. All surrounding text and accessibility labels are translated. German and Polish translations are AI-assisted; independent language review is pending.

## Edit and check

All published pages, CSS, JavaScript and the portrait are checked in. GitHub Pages needs **no build step or package installation**. For centralised maintenance, edit `locales/en.json`, reconcile `locales/de.json` and `locales/pl.json`, and update their source revisions in `locales/provenance.json` only after checking the changed messages. The developer-only generator uses Node's standard library:

```sh
node tools/generate.mjs
node tools/generate.mjs --check
node --check assets/site.js
node --check assets/orbit.mjs
node --check assets/orbit-render.mjs
node --check assets/orbit-sun.mjs
node --test tools/check_flights.mjs
python3 tools/check_html.py
```

`tools/generate.mjs` maintains the twelve orbital pages, a multilingual error page and the sitemap from one shared template. The scenic editions have the same dossier and share its canonical language URL. The generator checks message coverage, empty values and source freshness. The source hash is SHA-256 of `JSON.stringify()` of the parsed English catalogue. Coverage checks establish structural completeness, not native-speaker validation.

Edit book editions in `content/books.json`; keep the title, language and destination together. The generator uses the English entry when an edition for the selected language is absent. A related book is not an equivalent translation: substitutions require the owner's choice.

The generator also publishes content-hashed copies of the site CSS and JavaScript. Keep previously published copies: cached pages still refer to them. Language links carry a shared content version so switching languages after an update requests the matching page release. Canonical URLs stay clean; the selected slide and section survive the switch.

## Publish

Repository: [philippklinz/philippklinz.github.io](https://github.com/philippklinz/philippklinz.github.io).

Preview `cassette-orbit` locally (for example, `python3 -m http.server --bind 127.0.0.1 8000` from this directory). Publication is separate. `.nojekyll` makes a Pages deployment a direct static site. `CNAME`, canonical URLs, language alternates, Open Graph URLs and the sitemap all use `https://philipp-klinz.net/`.

Set `philipp-klinz.net` as the custom domain in GitHub Pages and configure the domain's DNS to point to GitHub Pages. Preserve the checked-in `CNAME` file. The site is already configured for this canonical domain; `siteURL` in `site.config.json` is the shared URL setting if it changes later. See [GitHub's custom-domain instructions](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site). A custom domain on this user site also becomes the default domain for the account's project Pages sites unless they have their own domains.

## Design and assets

Philipp Klinz reserves all rights to his own contributions to this version, including its code, design, writing and orbital artwork. The portrait is credited to Jolly Schwarz; separately licensed assets retain their respective terms.

Cassette Orbit's layout, type and controls are defined in `assets/site.css`. The desktop frame is anchored to the original upper golden-section composition. See [NOTICE.md](NOTICE.md) for licensing and asset provenance, and [docs/content-sources.md](docs/content-sources.md) for the supplied content and checked book links.

The website self-hosts [LiberationFontsWeb](https://github.com/philippklinz/LiberationFontsWeb) at revision `991e89ba225875d100b5bc4048626e8b6ac93927`: Sans for the content and Mono for HUD labels. Latin and Latin Extended subsets cover the three selected languages. The font software keeps its SIL OFL 1.1 licence.
