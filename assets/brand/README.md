# Brand logo files

`global-logo-source.webp` is the GLOBAL | GHA & School of Aviation logo as supplied (flat orange arc, dark-grey lettering).
The recoloured files are generated from it by `scripts/recolor_logo.py`. Only colour changes; the shape and
anti-aliasing are identical to the source.

| File | Use |
|---|---|
| `global-logo-brand-on-light.png` | Black wordmark + gradient arc, for white / light backgrounds |
| `global-logo-brand-on-dark.png` | White wordmark + gradient arc, for black / dark backgrounds |
| `global-logo-brand-preview.png` | Both on their approved bases (preview only) |

Colours, from the Global Brand Guidelines (Colour Specs page):

| Name | Hex | RGB | CMYK |
|---|---|---|---|
| Yellow Orange (RAL 2000) | `#da6e00` | 218 110 0 | 0 65 100 0 |
| Vermilion (RAL 2002) | `#bf3922` | 191 57 34 | 0 90 100 10 |
| Black (RAL 9005) | `#0e0e10` | 14 14 16 | 100 100 100 95 |

The arc is flat Yellow Orange along the first ~31 % of its width, then blends linearly to Vermilion at the right tip,
as in the guideline artwork. The tagline and ® use the wordmark colour.

These are raster files at the source size (1500 px wide), so use them for screen and video. The guidelines ask for the
master vector artwork for print and large formats.

The Remotion compositions use the same colours. The script also writes `assets/global-logo-original.png` (the on-light
logo, centred on a 1920×1080 canvas), which `npm run vectorize` traces into `src/logoPaths.ts`. To change the logo or the
palette, edit `scripts/recolor_logo.py`, then run `python3 scripts/recolor_logo.py && npm run vectorize` and
`python3 scripts/sample_logo_points.py` (the Diwali particle targets), and re-render.
