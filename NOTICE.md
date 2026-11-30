# Licensing and provenance

## Website source

The website source code, styles, templates and localised text are distributed under **GNU GPL version 2 only**, as provided in `LICENSE`, except for the portrait, font software and vendored Three.js files described below. The local Modern Objectivity reference stylesheet retains its original GPL-2.0-only notice.

Upstream: https://github.com/philippklinz/modern-objectivity-style

Pinned revision: `4301cfc75e7732550bc9d078cee5edeae49ce8d6`.

## Orbital view

The cloud field (`tools/bake-weather.mjs`), illumination and haze (`assets/orbit.mjs`), generated weather map and two first-frame posters are original procedural website artwork, distributed with the website source under GPL-2.0-only. No game screenshot, model, logo or texture is embedded in the scene.

## Portrait

`assets/philipp-klinz.jpg` is the unmodified `jupp-.jpg` supplied by the site owner for this personal website. The owner identified the photographer as [Jolly Schwarz](https://jollyschwarz.com/). No separate reuse licence has been supplied. This image is **not included in the website source-code licence**. Publication here does not grant permission to reuse it elsewhere.

## Books

Book titles and author names identify the owner's favourite books. Product pages are linked; no cover images, shop descriptions, reviews or affiliate tracking have been copied into the website. Editions and links follow the selected language as documented in `docs/content-sources.md`.

## Three.js

`assets/vendor/three-r180/` contains the unmodified `three.module.min.js` and `three.core.min.js` builds from [Three.js r180](https://github.com/mrdoob/three.js/tree/r180), version 0.180.0, and the upstream MIT licence in `LICENSE`. They are loaded locally for the optional living-portrait effect. No external rendering or image-processing service receives the photograph.

## Font software

The WOFF2 files in `assets/fonts/` are unmodified copies from [LiberationFontsWeb](https://codeberg.org/philippklinz/LiberationFontsWeb), revision `991e89ba225875d100b5bc4048626e8b6ac93927`. They remain under the **SIL Open Font License 1.1**, reproduced with the copyright notices in `assets/fonts/LICENSE`; they are not relicensed under GPL. `fonts.css` contains the corresponding upstream face declarations.

This site uses Sans Regular/Bold, Mono Regular/Bold and Serif Regular, each with the Latin and Latin Extended subsets needed for English, German and Polish. The supplied Web family names are preserved. Fonts load locally, with `font-display: swap`; no font CDN is used.
