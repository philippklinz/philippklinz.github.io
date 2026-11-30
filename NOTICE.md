# Licensing and provenance

## Website source

Philipp Klinz reserves all rights to his original site code, design and text in this version, as stated in [LICENSE](LICENSE). This notice does not change earlier grants. The portrait and third-party assets have the separate terms documented below.

## Orbital view

The spacecraft paths, lighting, solar granulation and eruption, fine-detail treatment, Venus's procedural cloud deck, Saturn and its rings, Neptune's cloud deck and methane-ice veil, and the compositions are original site work. The surface map used for **Jupiter** is separate third-party mission imagery: **NASA/JPL/Space Science Institute**, Cassini, [PIA07782 – cylindrical map](https://science.nasa.gov/photojournal/cassinis-best-maps-of-jupiter-cylindrical-map/). This credit applies to the Jupiter texture, the live view and the rendered stills (WebP posters and downloadable PNGs). The source image is not claimed as the site owner's work. See the [JPL Image Use Policy](https://www.jpl.nasa.gov/jpl-image-use-policy/).

Source: [full-resolution TIFF](https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia07/pia07782/PIA07782.tif), SHA-256 `f92ffc7a2fa0235c47ec8f1f168dd36bffeb6acc318292b237878a00a48cf7d9`. The 3601×1801 ungridded map was cropped to 3600×1800, resampled to 4096×2048 for WebGL 1 repeating/mipmapped sampling and encoded locally as WebP (quality 96). The renderer adds lighting and synthetic fine detail rather than attributing extra observational resolution to the source. No game imagery, model or agency logo is embedded.

## Portrait

`assets/philipp-klinz.jpg` is the unmodified `jupp-.jpg` supplied by the site owner for this personal website. The owner identified the photographer as [Jolly Schwarz](https://jollyschwarz.com/). No separate reuse licence has been supplied. Publication here does not grant permission to reuse the photograph elsewhere.

## Books

Book titles and author names identify the owner's favourite books. Product pages are linked; no cover images, shop descriptions, reviews or affiliate tracking have been copied into the website. Editions and links follow the selected language as documented in `docs/content-sources.md`.

## Font software

The WOFF2 files in `assets/fonts/` are unmodified copies from [LiberationFontsWeb](https://github.com/philippklinz/LiberationFontsWeb/tree/991e89ba225875d100b5bc4048626e8b6ac93927) (also on [Codeberg](https://codeberg.org/philippklinz/LiberationFontsWeb)). They remain under the **SIL Open Font License 1.1**, reproduced with the copyright notices in `assets/fonts/LICENSE`. `fonts.css` contains the corresponding upstream face declarations.

The site includes Liberation Sans Web and Liberation Mono Web in Regular and Bold, with Latin and Latin Extended subsets. Fonts load locally with `font-display: swap`.

## Development tools

[Node.js](https://github.com/nodejs/node/blob/main/LICENSE) runs the static generator; [Python](https://docs.python.org/3/license.html) runs the HTML checks. Neither is a browser dependency.
