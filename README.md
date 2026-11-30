# Philipp Klinz

Personal website for **Philipp Klinz**, hosted through GitHub Pages. The canonical address is **https://philipp-klinz.net/**.

**`cassette-orbit`** is a new composition based on `main`: a full-viewport close pass over a dark planet, sunlight grazing its right-hand limb. Two compact HUD modules sit on the night side. The index selects the profile, skills, books, interests or legal notice (05). The reading frame keeps its dimensions as records change; longer records scroll inside it. The +/− in the dossier caption folds and unfolds the HUD in place. On narrow screens the index sits above the reading frame.

### Making the view

- `assets/orbit.mjs` projects a sphere into a single WebGL draw call. The camera, light, coloured atmospheric falloff and slow differential cloud drift are defined there. The unoccupied sky to the right is reserved for the later station.
- Local wide and portrait WebP stills are available immediately and before JavaScript. They remain the view with reduced motion, data saving (where reported), disabled JS, or unavailable WebGL. Otherwise the orbit runs automatically while the page is visible, including when the dossier is folded.
- The cloud texture is original, generated offline by `node tools/bake-weather.mjs` (art authoring only; requires FFmpeg with libwebp). To export matching stills, serve and open `tools/orbit-proof.html`, select each framing and save the resulting WebPs into `assets/`. Give changed image assets a new versioned name before publishing so older cached pages still have their original artwork.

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
python3 tools/check_html.py
```

`tools/generate.mjs` maintains the three pages, a multilingual error page and the sitemap from one shared template. It checks message coverage, empty values and source freshness before generating anything. The source hash is SHA-256 of `JSON.stringify()` of the parsed English catalogue. Coverage checks establish structural completeness, not native-speaker validation.

Edit book editions in `content/books.json`; keep the title, language and destination together. The generator uses the English entry when an edition for the selected language is absent. A related book is not an equivalent translation: substitutions require the owner's choice.

The generator also publishes content-hashed copies of the site CSS and JavaScript. Keep previously published copies: cached pages still refer to them. Language links carry a shared content version so switching languages after an update requests the matching page release. Canonical URLs stay clean; the selected slide and section survive the switch.

## Publish

Repository: [philippklinz/philippklinz.github.io](https://github.com/philippklinz/philippklinz.github.io).

Preview `cassette-orbit` locally (for example, `python3 -m http.server --bind 127.0.0.1 8000` from this directory). Publication is separate. `.nojekyll` makes a Pages deployment a direct static site. `CNAME`, canonical URLs, language alternates, Open Graph URLs and the sitemap all use `https://philipp-klinz.net/`.

Set `philipp-klinz.net` as the custom domain in GitHub Pages and configure the domain's DNS to point to GitHub Pages. Preserve the checked-in `CNAME` file. The site is already configured for this canonical domain; `siteURL` in `site.config.json` is the shared URL setting if it changes later. See [GitHub's custom-domain instructions](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site). A custom domain on this user site also becomes the default domain for the account's project Pages sites unless they have their own domains.

## Design and assets

Philipp Klinz reserves all rights to his own contributions to this version, including its code, design, writing and orbital artwork. The portrait is credited to Jolly Schwarz; separately licensed assets retain their respective terms.

Cassette Orbit's layout, type and controls are defined in `assets/site.css`. The fold control sits at the right-hand edge of the caption. On roomy desktop screens the centre of the HUD is near the upper golden-section line. See [NOTICE.md](NOTICE.md) for licensing and asset provenance, and [docs/content-sources.md](docs/content-sources.md) for the supplied content and checked book links.

The website self-hosts [LiberationFontsWeb](https://github.com/philippklinz/LiberationFontsWeb) at revision `991e89ba225875d100b5bc4048626e8b6ac93927`: Sans for the content and Mono for HUD labels. Latin and Latin Extended subsets cover the three selected languages. The font software keeps its SIL OFL 1.1 licence.
