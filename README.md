# Philipp Klinz

Personal website for **Philipp Klinz**, hosted through GitHub Pages. The canonical address is **https://philipp-klinz.net/**.

**`cassette-orbit`** is a new composition based on `main`: a full-viewport close pass over a dark planet, sunlight grazing its right-hand limb. Two compact HUD modules sit on the night side. The index has four records: Profile, Skills, Personal and Legal notice. Personal brings together favourite books and interests, in that order. The reading frame keeps its top edge when switching records and grows down to fit the text. On desktop its maximum height leaves equal top and bottom margins. On narrow screens the index sits above the reader, and the reader can extend to 1 rem above the lower control HUD. Longer text scrolls beneath the record label. The lower HUD contains the orbit and language selectors and a button to hide or show the dossier.

### Making the view

- **Flight settings → Data mode** opens the four-page atlas: overview, physical properties, orbit and atmosphere (solar activity for the Sun). The arrows turn pages; **Next fact** turns just the overview card. Open `/de/?scene=jupiter&data=on&t=173&speed=0.25` for the eclipse by Europa, or append `&atlas=orbit` to compare planetary orbits.
- **Flight settings → Trajectory mode** opens the spacecraft navigation instrument directly (`?scene=mars&t=90&trajectory=on`). The solid line is the flown arc of the current revolution, the dashed line its remainder. At T+01:36 the Mars track becomes an ellipse with PE/AP markers. Both instruments use the same frame and flight clock, including pause and poster times. Opening either replaces the other or the dossier.
- Edit the atlas under [`content/atlas/`](content/atlas/README.md), then run the ordinary page generator. All three languages ship locally.

- Use **Orbital view** in the footer to switch between **00 / Sun**, **01 / Mercury**, **02 / Venus**, **04 / Mars**, **05 / Jupiter**, **06 / Saturn** (default), **07 / Uranus** and **08 / Neptune**. The path selects the language and `?scene=` selects its background, e.g. `/de/?scene=mercury`. Switching keeps the dossier in place and supports Back/Forward.
- A continuous 3 px amber line spans the footer controls, with a 3 px gap to the frame above. It fills as the scene becomes ready and stays full. The controls work while the opening scene is black or a transfer is in progress. During a transfer, the outgoing planet fades to black over 350 ms while the destination loads. Its first rendered frame (or decoded still) fades in over 800 ms. Reduced motion skips both fades.
- The gear beside **Language** opens **Flight settings**. Pause holds the current frame; **− / +** change the live flight clock from ¼× to 8× (default 1×). Pause and speed carry across scene changes. A link can set the same clock, e.g. `?scene=jupiter&cupola=on&speed=8&hud=off#scene-jupiter`. On a static view these controls are disabled.
- **Lighting** starts in **Cinematic**, also used for the stills and wallpapers. It uses the original planet palettes and local lighting, with a slight lift in the darker midtones, gentle highlight compression and a separate adjustment for stars. Switch to **Real** while paused to compare the same frame; `?scene=saturn&t=18&light=real` shares the choice across orbit and language changes. In Real, `assets/orbit-light.mjs` sets the direct irradiance to **1361 W/m² / distance-in-AU²**, with one camera exposure referenced to Jupiter (50.3 W/m²; Saturn 14.8, Neptune 1.5). The irradiance ratios are physical; material colours, atmospheric scattering, optics and the display response are approximations. The filtered Sun is an emitting body.
- Switch on **Cupola view** in Flight settings to watch any live flight from inside the seven-window cabin. Its model loads on first use. Mouse/touch, arrow keys and device motion turn your head from a fixed seat (30° left/right, 20° up/down). The outside view and window frames share a 72° field of view on the shorter screen edge. Try `/de/?scene=saturn&t=18&cupola=on&hud=off#scene-saturn`. The seat choice travels in the URL, including on language and orbit switches; stills and wallpapers keep their original framing.
- **Camera control** defaults to **Auto**, the guided view. Choose **Mouse / touch** and drag the open scene (or focus it and use the arrow keys) to look around from the spacecraft, even with the flight paused. Switch back to **Auto** to restore the guided direction. For **Device motion**, hold the screen upright at eye level, in portrait or landscape. This sets the forward heading; looking level in that direction matches **Auto**, even if the phone was flat when the mode was selected. Permission is requested only when selected. A refusal or missing readings switches to drag control and lets you retry. For a phone accessing a preview on another machine over Wi-Fi, serve it over trusted HTTPS: a LAN IP over plain HTTP is not a secure context. The view offset is local to the page and never changes the flight path.
- **Cabin sound** is a separate, opt-in switch and works with a paused flight or a still. On the first click `assets/cabin-audio.mjs` generates three short seamless brown-noise loops for engine rumble, ventilation and hull vibration. The audio engine slowly varies their mix and tone. Switching the sound off fades it out and suspends the audio context; hidden tabs suspend audio as well.
- **00 / Sun** is a time-compressed, filtered view of an active Sun, from 1.42 solar radii (measured from the centre). First two patches on the surface brighten. Unequal jets rise from them, feeding a fan of red and gold plasma threads. The crown crosses the camera at **30 s of flight time**. Spots have dark cores, streaked penumbrae and bright surroundings. A mipmapped cell texture carries a separate turnover phase per granule. `assets/orbit-sun.mjs` draws the surface in one pass and the growing 3D strands in one indexed draw, with the sphere hiding material beyond the limb. The event repeats on the next orbit.
- During that crossing, the camera shudders as it enters the plasma bundle and settles as it leaves. With **Cabin sound** on, the same contact gates a short, repeating cockpit beep. Pausing mid-crossing silences the warning while the cabin ambience continues.
- **01 / Mercury** opens just west of Rachmaninoff in a circular orbit 300 km above the reference sphere. Around **9 s** the first solar sliver spills a white glint and a soft, warm halo over the measured MESSENGER skyline. The glare follows the visible crescent and settles as the disk opens. At 0.3871 AU the Sun appears 2.6 times as wide as from Earth. At **11 s** the centre of the 1.377° disk crosses the reference limb. Watch the long shadows on the basin's outer wall and interior peak ring around **one minute**.
- **02 / Venus** catches a white glint as the first solar sliver clears the [cloud deck](https://science.nasa.gov/venus/facts/) just after **4 s**. Its warm lens halo follows the visible crescent. A thin haze catches grazing light above the procedural ivory clouds. They hide the solid ground. Venus has no moons or rings. The Sun spans **0.737°** at 0.723 AU, compared with 0.533° at Earth. `assets/orbit-flight.mjs` uses each planet's mean orbital distance and a solar radius of 695,700 km; these time-compressed flybys are compositions rather than ephemerides.
- **04 / Mars** opens on Olympus Mons in silhouette. Near **10 s**, the 0.350° solar disk rises beside its flank. The camera then turns towards the western plain: at **88 s** it frames both the volcano and its cast shadow. `assets/orbit-mars.mjs` intersects measured MOLA terrain and lights a Viking colour mosaic. For this equinox shot the elevation of the eastern and western ridgelines is precomputed from the terrain, so the low Sun can disappear behind a distant ridge even on the day side. The [Mars Odyssey horizon view](https://science.nasa.gov/photojournal/odysseys-themis-views-olympus-mons/) is a visual reference.
- At **96 s** a prograde burn ends the low circular pass (about 580 km above the reference equator). The craft coasts on a Kepler ellipse: the whole planet comes into view near apoapsis at **7,500 km** altitude (**272 s**). On the descent, the crescent grows and thins until Mars hides the Sun at about **373 s** and its silhouette stands out against the stars. A single physical clock drives the spacecraft and terrain rotation. Time compression rises from 2.8× to 14× on the low pass and eases to 64× after the burn.
- The Sun spans ~0.10° at Jupiter and ~0.056° at Saturn. At Jupiter its centre clears the limb after about 5½ seconds. The cloud belts fade to near black on the night side. The warm atmospheric rim follows the sunward arc, and disappears where the oblate cloud horizon itself is in shadow. Saturn's atmospheric glow peaks at the cloud edge and fades outward, with its brightness around the limb set by the direction of the Sun. Its tilted rings show the Cassini Division, Encke gap and shadows.
- **05 / Jupiter** opens with Europa and Ganymede. Io, Callisto, Metis, Adrastea, Amalthea and Thebe also orbit at their physical sizes. All eight start from one Jupiter-centred Horizons epoch. The moons and spacecraft share one clock: one lap represents about eight physical hours and takes **3 min 51 s at 8×**. In the Cupola, look for the small inner moons as moving points, sometimes against the cloud tops. Their light depends on phase, eclipse, distance and how much of a pixel the disk covers. See [NOTICE.md](NOTICE.md) for the orbital data.
- At **18 s** the camera looks down on Saturn's rings with the Sun below them. Light scattered through the particle layer makes the dense B ring darker than its more translucent neighbours, as in Cassini's [Night Side Ringplane](https://science.nasa.gov/photojournal/night-side-ringplane/). At **800 s** the camera sees the sunlit face and the same B ring appears bright in reflected light. Both views use the same optical depth for the ring structure and the attenuation of the background.
- All eight flights share **8,926 [Hipparcos/Tycho stars](https://www.cosmos.esa.int/web/hipparcos/catalogues)** and a faint silver Milky Way with real dust lanes ([NASA/Goddard SVS, Ernie Wright; ESA/Gaia/DPAC](https://svs.gsfc.nasa.gov/4851/)). Stars turn with the camera at infinity and retain their relative positions in Auto, free look and the Cupola. Magnitude sets their brightness; B−V gives the brightest ones a hint of colour. The same renderer makes the stills. The two local sky files total **199,608 bytes**.
- The star catalogue stays constant. Its visibility depends on the local solar irradiance, the fraction reaching the camera and how close the sightline is to the Sun. Europa's brief eclipse near **173 s** brings the stars back; the long Jovian shadow at **1584 s** reveals the diffuse band too. Saturn's rings attenuate both the direct sunlight at the camera and the sky seen through the particles. Try `/de/?scene=saturn&t=2008&speed=0.25&cupola=on&hud=off#scene-saturn` for the band beyond the rings.
- At Mars a one-pixel GPU pass measures the fraction of the solar disk above the MOLA skyline and its transmission through dust. This drives stellar visibility and the optical glow; a cool dust aureole gathers around the rising disk.
- **07 / Uranus** starts with a star-locked sunrise at **9 s**. The Sun spans **0.0278°** at 19.2 AU; it first shines through the dusty inner rings and slips behind the narrow epsilon ring near **24 s**. The spacecraft follows a 72° circular orbit at 3.9 equatorial radii. As the view widens, the rings open around the blue-green globe, then turn edge-on at **185 s**. The camera uses ecliptic north so the planet's 97.77° tilt is visible. One smoothly accelerated clock drives both the spacecraft and the cloud tops.
- `assets/orbit-uranus.mjs` renders a hazy cloud deck, a pale sunward polar hood and dark rings. The ring plane casts shadows on the planet and passes through its shadow in turn. Each narrow lane covers only its share of a pixel. The ring dimensions are from the [PDS Ring-Moon Systems Node](https://pds-rings.seti.org/uranus/uranus_rings_table.html); the colours and phases are a visible-light composition.
- **08 / Neptune** uses a prograde circular orbit inclined by 17°, about 15,350 km above the equatorial deck. A single 5× clock advances the 5 h 22 min orbit, the nominal 16.11 h rotation and a latitude-dependent zonal wind. At sunrise the camera holds its attitude against the stars; the limb sinks below the solar centre at **11 s**. At 30.07 AU the Sun spans **0.0177°**. The framing uses Saturn's field of view and the subpixel solar image is filtered according to disk area.
- The methane-ice streaks take their scale and shape from [Voyager 2 image PIA00058](https://science.nasa.gov/photojournal/neptune-clouds-showing-vertical-relief/). `assets/orbit-neptune.mjs` draws procedural groups of broken, approximately latitude-parallel filaments about 50 km above the deeper deck. The same density field makes the foreground streaks, the sunlit tips at the horizon and the shadows on the day side. Direct sunlight turns dense ice cool white; the blue deck shows through the thinner edges. The distribution is a composition, not a reconstruction of that photograph.
- `assets/orbit-render.mjs` renders a full-screen triangle with a perspective camera, analytical silhouettes and pixel-filtered edges. Jupiter uses a locally served Cassini colour map, trilinear mipmaps, anisotropic filtering where available, and separate fine cloud structure. Saturn's bands and rings are procedural. The framebuffer follows device pixels within a 4K pixel budget; tabs in the background stop drawing.
- With reduced motion, data saving or a failed renderer, the scene uses its local WebP still. Without JavaScript the scene menu links to the stills by fragment (e.g. `#scene-sun`). The legal notice includes direct links to lossless PNG wallpapers in Wide (2560×1440) and Tall (1080×1920) at `#downloads`. Its closing invitation opens the Uranus flight with the dossier hidden.
- To refresh a scene's stills, open `tools/orbit-proof.html` over HTTP, choose the orbit and framing, and export the suggested frame as both WebP and PNG to `assets/solar/`. Both exports use the same renderer, camera and `posterVersion`. The Sun shows the emerging jets at 9 s, Mercury the sunlit basin rim at 46 s, Mars the rising disk at 10.5 s and Uranus its open rings at 126 s; the other planets use 18 s. To inspect Neptune's ice in full daylight, select Neptune in the tool and set its flight time to 900 s. Map provenance and processing are in [NOTICE.md](NOTICE.md).

## Languages

- English: `index.html` (default)
- German: `de/index.html`
- Polish: `pl/index.html`

Each version is a complete static HTML document. Reading, navigation and language selection work without JavaScript; all panels are then shown in sequence. JavaScript enables the manual tabs and preserves the selected panel and current section when changing language. Tabs support arrow keys, Home and End, with no automatic rotation. The selected panel is recorded in the URL. The site contains no analytics, cookies, remote translation service or external runtime service. All assets are served locally.

The profile shows Jolly Schwarz's original photograph as a static greyscale image. Only the orbital background uses WebGL.

Shared links use the profile's sunrise invitation in the linked page's language. All three pages include the preview directly in their HTML and point to the same 1200×630 JPEG, `assets/solar/sun-flare-share.v1.jpg`. It shows the Sun at 15 s: render at 3600×1440, crop 1920×1008 from (1680, 432), then downscale and encode at quality 0.83. The plasma loop stays visible in a square centre crop.

The owner explicitly limited this website to these three languages. Book titles and links follow the chosen edition in `content/books.json`, with matching language attributes. The owner prefers an English edition when no Polish edition is available. All surrounding text and accessibility labels are translated. German and Polish translations are AI-assisted; independent language review is pending.

## Edit and check

All published pages, CSS, JavaScript and the portrait are checked in. GitHub Pages needs **no build step or package installation**. The language catalogues and book editions live together in `content/`. Edit `content/en.json`, reconcile `content/de.json` and `content/pl.json`, and update the revisions in `content/provenance.json` after checking the changed messages. The developer-only generator uses Node's standard library:

```sh
node tools/generate.mjs
node tools/generate.mjs --check
node --check assets/site.js
node --check assets/orbit.mjs
node --check assets/orbit-look.mjs
node --check assets/orbit-cupola.mjs
node --check assets/cabin-audio.mjs
node --check assets/orbit-render.mjs
node --check assets/orbit-light.mjs
node --check assets/orbit-sky.mjs
node --check assets/orbit-sky-frame.mjs
node --check assets/orbit-jovian.mjs
node --check assets/orbit-jovian-view.mjs
node --check assets/orbit-mercury.mjs
node --check assets/orbit-mars.mjs
node --check assets/orbit-sun.mjs
node --check assets/orbit-neptune.mjs
node --check assets/orbit-uranus.mjs
node --test tools/check_flights.mjs
python3 tools/check_html.py
```

`tools/generate.mjs` writes one page per language, the multilingual error page and the sitemap. It checks message coverage, empty values and source freshness. The source hash is SHA-256 of `JSON.stringify()` of the parsed English catalogue. Coverage checks establish structural completeness, not native-speaker validation.

To rebuild the shared sky offline, use `node tools/celestial_atlas.mjs hip_main.tsv tyc_main.tsv milkyway_2020_4k.exr assets/sky` with FFmpeg on the path. See [Shared sky in NOTICE.md](NOTICE.md#shared-sky) for the exact catalogue queries, EXR and credits. The source tables and full-size EXR are build inputs only.

Edit book editions in `content/books.json`; keep the title, language and destination together. The generator uses the English entry when an edition for the selected language is absent. A related book is not an equivalent translation: substitutions require the owner's choice.

The favicon, CSS and JavaScript load directly from `assets/`, with a shared version in the HTML URLs (e.g. `site.css?v=1`), including module imports. When changing any of these assets, increment `assetVersion` in `site.config.json` and regenerate the pages. Language links preserve the selected scene, dossier record and visibility.

## Publish

Repository: [philippklinz/philippklinz.github.io](https://github.com/philippklinz/philippklinz.github.io).

Preview `cassette-orbit` locally (for example, `python3 -m http.server --bind 127.0.0.1 8000` from this directory). Publication is separate. `.nojekyll` makes a Pages deployment a direct static site. `CNAME`, canonical URLs, language alternates, Open Graph URLs and the sitemap all use `https://philipp-klinz.net/`.

Set `philipp-klinz.net` as the custom domain in GitHub Pages and configure the domain's DNS to point to GitHub Pages. Preserve the checked-in `CNAME` file. The site is already configured for this canonical domain; `siteURL` in `site.config.json` is the shared URL setting if it changes later. See [GitHub's custom-domain instructions](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site). A custom domain on this user site also becomes the default domain for the account's project Pages sites unless they have their own domains.

## Design and assets

Philipp Klinz reserves all rights to his own contributions to this version, including its code, design, writing and orbital artwork. The portrait is credited to Jolly Schwarz; separately licensed assets retain their respective terms.

Cassette Orbit's layout, type and controls are defined in `assets/site.css`. The desktop frame is anchored to the original upper golden-section composition. See [NOTICE.md](NOTICE.md) for licensing and asset provenance, and [docs/content-sources.md](docs/content-sources.md) for the supplied content and checked book links.

The website self-hosts [LiberationFontsWeb](https://github.com/philippklinz/LiberationFontsWeb) at revision `991e89ba225875d100b5bc4048626e8b6ac93927`: Sans for the content and Mono for HUD labels. Latin and Latin Extended subsets cover the three selected languages. The font software keeps its SIL OFL 1.1 licence.
