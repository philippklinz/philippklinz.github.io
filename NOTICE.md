# Licensing and provenance

## Website source

Philipp Klinz reserves all rights to his original site code, design and text in this version, as stated in [LICENSE](LICENSE). This notice does not change earlier grants. The portrait and third-party assets have the separate terms documented below.

## Orbital view

The spacecraft paths, lighting, solar granulation and eruption, fine-detail treatment, Venus's procedural cloud deck, Saturn and its rings, Neptune's cloud deck and methane-ice veil, and the compositions are original site work. The surface map used for **Jupiter** is separate third-party mission imagery: **NASA/JPL/Space Science Institute**, Cassini, [PIA07782 – cylindrical map](https://science.nasa.gov/photojournal/cassinis-best-maps-of-jupiter-cylindrical-map/). This credit applies to the Jupiter texture, the live view and the rendered stills (WebP posters and downloadable PNGs). The source image is not claimed as the site owner's work. See the [JPL Image Use Policy](https://www.jpl.nasa.gov/jpl-image-use-policy/).

Source: [full-resolution TIFF](https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia07/pia07782/PIA07782.tif), SHA-256 `f92ffc7a2fa0235c47ec8f1f168dd36bffeb6acc318292b237878a00a48cf7d9`. The 3601×1801 ungridded map was cropped to 3600×1800, resampled to 4096×2048 for WebGL 1 repeating/mipmapped sampling and encoded locally as WebP (quality 96). The renderer adds lighting and synthetic fine detail rather than attributing extra observational resolution to the source. No game imagery, model or agency logo is embedded.

**Mars:** the live flight, WebP posters and PNG wallpapers use two separate observational products. The mission data are not claimed as original site work.

- Surface colours: **NASA Viking Orbiter / USGS Astrogeology**, [Mars Viking Global Color Mosaic, 925 m](https://astrogeology.usgs.gov/search/map/mars_viking_global_color_mosaic_925m), published as public domain. The [GeoTIFF](https://planetarymaps.usgs.gov/mosaic/Mars_Viking_ClrMosaic_global_925m.tif) has SHA-256 `5b3c6bea36cec0ec65b9ce5927db6b1c555c5fae60a227c774f9fcaecdf5bb33`. `mars-viking.v1.webp` stacks a 2048×1024 global view over a second 2048×1024 view of Tharsis (202–246°E, 1–35°N; source pixel window 1410, 3523, 2818, 2178). Both were area-resampled and jointly encoded at quality 94.
- Terrain: **NASA / GSFC / Mars Global Surveyor MOLA team**, [MEGDR topography, version 2.0](https://pds-geosciences.wustl.edu/missions/mgs/megdr.html), dataset `MGS-M-MOLA-5-MEGDR-L3-V1.0`. The [global 16 px/° grid](https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/meg016/megt90n000eb.img) and [128 px/° tile containing Olympus Mons](https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/meg128/megt44n180hb.img) have SHA-256 `d18d9b9ab8c5516d02e157dd2cde0f1d0d160c21940e953ba22391269a545e7b` and `951de9b021808027f4b96e4fa82e1f4f9e621b2ddf978bc2ef235cd3d7dbf3c5`, respectively. `node tools/mars_relief.mjs GLOBAL.IMG THARSIS.IMG assets/solar/mars-mola.v1.png` derives the height, slopes and east/west horizon angles from these signed metre samples. For this visualisation, elevations above the areoid are applied to a reference ellipsoid without vertical exaggeration.

**Uranus:** the live flight and both wallpaper formats are rendered from the site's procedural atmosphere and ring model. [NASA's Uranus facts](https://science.nasa.gov/uranus/facts/) inform the colour and obliquity; the [PDS ring table](https://pds-rings.seti.org/uranus/uranus_rings_table.html) supplies the main rings' radii, widths, optical depths and epsilon's eccentricity. The flight geometry, haze and cloud patterns are composed for this scene. No spacecraft photograph is used as a texture.

**Cupola:** the owner supplied `assets/cupola-proportionen-v3.glb` (SHA-256 `c1a06e1905d35bc4e8eadbf55eca590a82962d45364ae26c2155ede06ea88c19`) as the cabin model for this site. Its four materials include vertex-coloured cassette trim and three embedded normal maps. The GLB is used as delivered.

## Portrait

`assets/philipp-klinz.jpg` is the unmodified `jupp-.jpg` supplied by the site owner for this personal website. The owner identified the photographer as [Jolly Schwarz](https://jollyschwarz.com/). No separate reuse licence has been supplied. Publication here does not grant permission to reuse the photograph elsewhere.

## Books

Book titles and author names identify the owner's favourite books. Product pages are linked; no cover images, shop descriptions, reviews or affiliate tracking have been copied into the website. Editions and links follow the selected language as documented in `docs/content-sources.md`.

## Font software

The WOFF2 files in `assets/fonts/` are unmodified copies from [LiberationFontsWeb](https://github.com/philippklinz/LiberationFontsWeb/tree/991e89ba225875d100b5bc4048626e8b6ac93927) (also on [Codeberg](https://codeberg.org/philippklinz/LiberationFontsWeb)). They remain under the **SIL Open Font License 1.1**, reproduced with the copyright notices in `assets/fonts/LICENSE`. `fonts.css` contains the corresponding upstream face declarations.

The site includes Liberation Sans Web and Liberation Mono Web in Regular and Bold, with Latin and Latin Extended subsets. Fonts load locally with `font-display: swap`.

## Development tools

[Node.js](https://github.com/nodejs/node/blob/main/LICENSE) runs the static generator; [Python](https://docs.python.org/3/license.html) runs the HTML checks. Neither is a browser dependency.
