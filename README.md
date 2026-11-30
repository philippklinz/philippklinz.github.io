# Philipp Klinz

Personal website for **Philipp Klinz**, hosted through GitHub Pages. The canonical address is **https://philipp-klinz.net/**.

**`cassette-orbit`** is a new composition based on `main`: a full-viewport close pass over a dark planet, sunlight grazing its right-hand limb. Two compact HUD modules sit on the night side. The index selects the profile, skills, books or interests. The planet-only control hides the dossier; use the control again or press Escape to bring it back. On narrow screens the index moves above the content and the upper part of the view remains open.

### Making the view

- `assets/orbit.mjs` projects a sphere into a single WebGL draw call. The camera, light, coloured atmospheric falloff and slow differential cloud drift are defined there. The unoccupied sky to the right is reserved for the later station.
- Local wide and portrait WebP stills are available immediately and before JavaScript. They remain the view with reduced motion, data saving (where reported), disabled JS, or unavailable WebGL. Freezing the orbit keeps the current frame; hidden tabs stop rendering. No renderer download or loading screen is needed to read the page.
- The cloud texture is original, generated offline by `node tools/bake-weather.mjs` (art authoring only; requires FFmpeg with libwebp). To export matching stills, serve and open `tools/orbit-proof.html`, select each framing and save the resulting WebPs into `assets/`. Give changed image assets a new versioned name before publishing so older cached pages still have their original artwork.

## Languages

- English: `index.html` (default)
- German: `de/index.html`
- Polish: `pl/index.html`

Each version is a complete static HTML document. Reading, navigation and language selection work without JavaScript; all four panels are then shown in sequence. JavaScript enables the manual tabs and preserves the selected panel and current section when changing language. Tabs support arrow keys, Home and End, with no automatic rotation. The selected panel is recorded in the URL; orbit and portrait pause preferences are stored locally if the browser allows it. The site contains no analytics, cookies, remote translation service or external runtime service. Three.js (for the portrait) and all other assets are served locally.

The living portrait uses the original photograph on a shallow, hand-aligned mesh rather than a reconstructed full head. Its pause control is translated. It keeps the static image when reduced motion is requested or WebGL is unavailable, stops drawing while offscreen or the tab is hidden, and sleeps between gestures. `assets/portrait.mjs` contains the geometry weights and timing. The original JPEG remains untouched.

The owner explicitly limited this website to these three languages. This is a partial adoption of Modern Objectivity's MO-13 language baseline; it does not claim complete coverage of all 24 EU languages. Book titles and links follow the chosen edition in `content/books.json`, with matching language attributes. The owner prefers an English edition when no Polish edition is available. All surrounding text and accessibility labels are translated. German and Polish translations are AI-assisted; independent language review is pending.

## Edit and check

All published pages, CSS, JavaScript and the portrait are checked in. GitHub Pages needs **no build step or package installation**. For centralised maintenance, edit `locales/en.json`, reconcile `locales/de.json` and `locales/pl.json`, and update their source revisions in `locales/provenance.json` only after checking the changed messages. The developer-only generator uses Node's standard library:

```sh
node tools/generate.mjs
node tools/generate.mjs --check
node --check assets/site.js
node --check assets/orbit.mjs
node --check assets/portrait.mjs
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

The local `assets/modern-objectivity.css` is copied without modification from [Modern Objectivity](https://github.com/philippklinz/modern-objectivity-style) at commit `4301cfc75e7732550bc9d078cee5edeae49ce8d6`. `assets/site.css` adapts its typography, semantic colours and controls to a personal website. See [NOTICE.md](NOTICE.md) for licensing and asset provenance, and [docs/content-sources.md](docs/content-sources.md) for the supplied content and checked book links.

The website self-hosts [LiberationFontsWeb](https://codeberg.org/philippklinz/LiberationFontsWeb) at revision `991e89ba225875d100b5bc4048626e8b6ac93927`: Sans for the interface and content, including book titles, and Mono for labels. Header panels share the same label styling and starting baseline. Latin and Latin Extended subsets cover the three selected languages. The font software keeps its SIL OFL 1.1 licence.
