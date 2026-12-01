# Licensing and provenance

## Website source

Philipp Klinz reserves all rights to his original site code, design and text in this version, as stated in [LICENSE](LICENSE). This notice does not change earlier grants. The portrait and third-party assets have the separate terms documented below.

## Orbital view

The spacecraft paths, lighting, solar granulation and eruption, fine-detail treatment, Venus's procedural cloud deck, Saturn and its rings, Neptune's cloud deck and methane-ice veil, and the compositions are original site work. The surface map used for **Jupiter** is separate third-party mission imagery: **NASA/JPL/Space Science Institute**, Cassini, [PIA07782 – cylindrical map](https://science.nasa.gov/photojournal/cassinis-best-maps-of-jupiter-cylindrical-map/). This credit applies to the Jupiter texture, the live view and the rendered stills (WebP posters and downloadable PNGs). The source image is not claimed as the site owner's work. See the [JPL Image Use Policy](https://www.jpl.nasa.gov/jpl-image-use-policy/).

Source: [full-resolution TIFF](https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia07/pia07782/PIA07782.tif), SHA-256 `f92ffc7a2fa0235c47ec8f1f168dd36bffeb6acc318292b237878a00a48cf7d9`. The 3601×1801 ungridded map was cropped to 3600×1800, resampled to 4096×2048 for WebGL 1 repeating/mipmapped sampling and encoded locally as WebP (quality 96). The renderer adds lighting and synthetic fine detail rather than attributing extra observational resolution to the source. No game imagery, model or agency logo is embedded.

**Jupiter's satellites:** The initial positions and velocities in `assets/orbit-jovian.mjs` are from [NASA/JPL Horizons](https://ssd.jpl.nasa.gov/horizons/), JUP365. Reproduce each row with the [Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html): target 516 (Metis), 515 (Adrastea), 505 (Amalthea), 514 (Thebe), 501 (Io), 502 (Europa), 503 (Ganymede) or 504 (Callisto); `CENTER='500@599'`, `EPHEM_TYPE='VECTORS'`, `REF_PLANE='FRAME'`, `REF_SYSTEM='ICRF'`, `VEC_CORR='NONE'`, `OUT_UNITS='KM-S'`, `VEC_TABLE='2'`, `START_TIME='2026-02-20 12:24'`, `STOP_TIME='2026-02-21 04:24'`, `STEP_SIZE='8 h'`. Times are TDB. The first state initializes the flight; the later states are independent checks. Mean radii and satellite GMs are from JPL's [satellite physical parameters](https://ssd.jpl.nasa.gov/sats/phys_par/).

All eight share Jupiter's fixed J2000 pole (RA 268.056595°, Dec 64.495303°); a common longitude rotation orients the scene. The local integration includes mutual gravity and Jupiter's J₂, J₄ and J₆ ([Juno gravity field](https://pds-atmospheres.nmsu.edu/data_and_services/atmospheres_data/JUNO/gravity_12162024.html)). It is a short-arc visualization, not a long-term precision ephemeris. The spacecraft path, solar direction and moon colours are composed; no image textures are used for the satellites.

**Mercury:** the live view, posters and wallpapers use **MESSENGER/MDIS** data (NASA / Johns Hopkins University Applied Physics Laboratory / Carnegie Institution of Washington; USGS Astrogeology and the MDIS DEM team). The topography and surface imagery are mission products. The camera path, illumination and rendering are composed for the site.

- Topography: [USGS MESSENGER global DEM v2, 665 m](https://astrogeology.usgs.gov/search/map/mercury_messenger_global_dem_665m), K. Becker et al. PDS product [`MSGR_DEM_USG_SC_J_V02.JP2`](https://d29bxnxiw0kjau.cloudfront.net/MESSDEM_1001/DEM/GLOBAL/JPEG2000/MSGR_DEM_USG_SC_J_V02.JP2), SHA-256 `1845938a0fa54cef96ba6638a507ec24ce17f046bcc152fc4682341c918ba313`. The [PDS label](https://d29bxnxiw0kjau.cloudfront.net/MESSDEM_1001/DEM/GLOBAL/JPEG2000/MSGR_DEM_USG_SC_J_V02.LBL) specifies 0.5 m per signed sample above a 2439.4 km sphere, north up, east longitude from 0 to 360°. `mercury-mdis.v1.png` packs height, slopes and east/west terrain skylines for the globe and a denser tile at 50–66°E, 20–36°N. The camera intersects the heights without vertical exaggeration.
- Reflectance: [MESSENGER global low-incidence mosaic](https://messenger.jhuapl.edu/Explore/Images.html#global-mosaics), [64 px/° PNG](https://messenger.jhuapl.edu/Explore/images/MESSENGER_Mosaics/low_incidence/MDIS_LowIncidence_20170512_PDS16_64ppd_equirectangular.png), SHA-256 `ef550f6a15dffd0f17730b9b7f8eb7f9174be170769dcdccef5ec1eb272b1d49`. This monochrome mosaic is centred on 0° longitude. `mercury-loi.v1.webp` combines a 2048×1024 global view and a 2048×1024 detail view at 42–74°E, 20–36°N. The muted grey-brown exposure is illustrative; it is not a multispectral colour measurement.

To reproduce the two assets offline: `node tools/mercury_atlas.mjs DEM.jp2 LOW_INCIDENCE.png assets/solar` with `gdal_translate` and `ffmpeg` (libwebp) on the path.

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
