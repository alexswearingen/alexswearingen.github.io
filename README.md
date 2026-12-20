# alexswearingen.com

My portfolio, at [www.alexswearingen.com](https://www.alexswearingen.com).

Each disk on the 90s computer opens a job or project. On desktop the monitor and manual share one screen.
On phones the disk strip scrolls sideways and the rest of the page scrolls vertically. Select a screenshot
to expand it, or open the technical notes for Anticlassic Studios, Brokk / SlopCop or Revojam.

## How it is built

There is no framework and nothing to install to run it: one HTML file with its CSS inlined, one script, and pictures.

| Path | What it is |
| --- | --- |
| `content.js` | Profile, highlights, work history and technical notes. |
| `site.css`, `site.js` | Styles and behaviour. |
| `tools/build.mjs` | Writes `index.html` and `site.min.js` from the files above. |
| `tools/steps.json` | Layout dimensions and available image scales for each window size. |
| `tools/screens.json` | Which captures and clips each disk shows, with their captions. |
| `tools/screens.mjs` | Imports Guytown JPEGs as monitor images, thumbnails, full-size images and portrait cards. |
| `tools/preview.mjs` | Renders the social sharing card from a running local build. |
| `tools/verify.mjs` | Browser checks for contact links, disk navigation, images and clips across screen sizes. |
| `Alex_Swearingen_Resume.pdf` | Public résumé served directly by GitHub Pages. |
| `art/`, `fonts/` | Pictures, clips and typefaces, already at the sizes they are shown at. |

A few things the script does:

- **The disk insert.** Every disk has its own place in the rack, and "Start here" lies in the place of whichever
  disk is in the drive. A pick can interrupt another mid-flight: each flight starts from wherever its disk is
  drawn at that moment.
- **The portrait.** The start screen draws me in one bit: Atkinson error diffusion in a canvas, at whole device
  pixels, from small greyscale sprite sheets. Poses change as snapshots, and dots that two poses share are
  kept in place so only what moved is redrawn.
- **Clips.** A screen's video is fetched only after its disk is picked, and plays over a still of its first frame.
- **Without scripts** the disks and thumbnails link to chapters on a scrolling page. With reduced motion asked for, a disk is in at once,
  clips stay stills and the portrait holds one pose.

## Working on it

To update the résumé, replace `Alex_Swearingen_Resume.pdf` with the new public PDF. The link stays the same.
If the contact address changes, update the email link in `content.js` and rebuild.

```sh
node tools/build.mjs                                   # after changing content.js, site.css or site.js
python3 -m http.server 8000                            # any static server will do
node tools/verify.mjs http://localhost:8000/ /tmp/shots   # needs playwright-core and Chromium
```

The image scripts are optional. Run `node tools/screens.mjs /path/to/jpeg-directory` with `sharp` available to
replace the four Guytown captures. After rebuilding, run `node tools/preview.mjs http://localhost:8000/`
with the verification browser to refresh `art/og-preview.png`. The full-screen viewer uses `-full.webp`
when available and the largest monitor image otherwise.

GitHub Pages serves the repository as it is, so `index.html` and `site.min.js` are committed.

## Type

[Tanker](https://www.fontshare.com/fonts/tanker) by Indian Type Foundry (ITF Free Font License) and
Apfel Grotezk by [Collletttivo](https://www.collletttivo.it/) (SIL Open Font License 1.1).
Both licences are in `fonts/`.
