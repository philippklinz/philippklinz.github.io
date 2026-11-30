# Licensing and provenance

## Website source

The website source code, styles, templates and localised text are distributed under **GNU GPL version 2 only**, as provided in `LICENSE`. The portrait and third-party assets have the separate terms documented below.

## Orbital view

The cloud field (`tools/bake-weather.mjs`), illumination and haze (`assets/orbit.mjs`), generated weather map and two first-frame posters are original procedural website artwork, distributed with the website source under GPL-2.0-only. No game screenshot, model, logo or texture is embedded in the scene.

## Portrait

`assets/philipp-klinz.jpg` is the unmodified `jupp-.jpg` supplied by the site owner for this personal website. The owner identified the photographer as [Jolly Schwarz](https://jollyschwarz.com/). No separate reuse licence has been supplied. This image is **not included in the website source-code licence**. Publication here does not grant permission to reuse it elsewhere.

## Books

Book titles and author names identify the owner's favourite books. Product pages are linked; no cover images, shop descriptions, reviews or affiliate tracking have been copied into the website. Editions and links follow the selected language as documented in `docs/content-sources.md`.

## Font software

The WOFF2 files in `assets/fonts/` are unmodified copies from [LiberationFontsWeb](https://github.com/philippklinz/LiberationFontsWeb/tree/991e89ba225875d100b5bc4048626e8b6ac93927) (also on [Codeberg](https://codeberg.org/philippklinz/LiberationFontsWeb)). They remain under the **SIL Open Font License 1.1**, reproduced with the copyright notices in `assets/fonts/LICENSE`; they are not relicensed under GPL. `fonts.css` contains the corresponding upstream face declarations.

The HUD uses Liberation Sans Web and Liberation Mono Web. The supplied package also includes Serif Regular. Fonts load locally, with `font-display: swap`; no font CDN is used.

## Development tools

[Node.js](https://github.com/nodejs/node/blob/main/LICENSE) runs the static generator; [Python](https://docs.python.org/3/license.html) runs the HTML checks. The offline cloud baker uses [FFmpeg](https://ffmpeg.org/legal.html) and its [libwebp](https://github.com/webmproject/libwebp/blob/main/COPYING) encoder. These tools are not distributed as browser dependencies.

## Archived assets for cached pages

- `assets/vendor/three-r180/` contains the unmodified [Three.js r180](https://github.com/mrdoob/three.js/tree/r180) builds and their [MIT licence](assets/vendor/three-r180/LICENSE). Earlier portrait modules used them; the current profile displays a static image.
- `assets/modern-objectivity.css` is the unmodified [Modern Objectivity](https://github.com/philippklinz/modern-objectivity-style/tree/4301cfc75e7732550bc9d078cee5edeae49ce8d6) stylesheet with its original GPL-2.0-only notice. Earlier pages referenced it. Cassette Orbit loads its own stylesheet.
