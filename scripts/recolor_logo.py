#!/usr/bin/env python3
"""Recolour the GLOBAL | GHA & School of Aviation logo to the official brand colours.

Input   assets/brand/global-logo-source.webp         transparent logo: arc, GLOBAL, tagline, (R)
Output  assets/brand/global-logo-brand-on-light.png  black wordmark, for white / light backgrounds
        assets/brand/global-logo-brand-on-dark.png   white wordmark, for black / dark backgrounds
        assets/brand/global-logo-brand-preview.png   both on their approved bases (quick look only)
        assets/global-logo-original.png              the on-light logo, centred 1:1 on a 1920x1080 canvas:
                                                     the artwork the video pipeline traces (`npm run vectorize`)

Colours come from the Global Brand Guidelines, "Colour Specs" page:
  Yellow Orange #da6e00    Vermilion #bf3922    Black #0e0e10
The arc gradient follows the guideline artwork: flat Yellow Orange over the first ~31 % of the arc's
width, then a linear blend to Vermilion at the right-hand tip.

Only colour changes. The alpha channel (shape + anti-aliasing) is carried over untouched, so the
geometry is pixel-identical to the source file.

    python3 scripts/recolor_logo.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
BRAND_DIR = ROOT / "assets" / "brand"
SRC = BRAND_DIR / "global-logo-source.webp"
VIDEO_ARTWORK = ROOT / "assets" / "global-logo-original.png"
VIDEO_CANVAS = (1920, 1080)

YELLOW_ORANGE = (0xDA, 0x6E, 0x00)
VERMILION = (0xBF, 0x39, 0x22)
BLACK = (0x0E, 0x0E, 0x10)
WHITE = (0xFF, 0xFF, 0xFF)

# Where the gradient runs, as fractions of the arc's width (measured from the guideline artwork).
GRADIENT_START, GRADIENT_END = 0.31, 0.97
ARC_PAD = 8  # px of slack around the arc's bounding box when deciding which pixels are "arc"


def recolor(rgba: np.ndarray, ink: tuple) -> np.ndarray:
    """Return a copy of `rgba` with the arc painted with the brand gradient and everything else in `ink`."""
    h, w, _ = rgba.shape
    alpha = rgba[..., 3]
    r = rgba[..., 0].astype(int)
    b = rgba[..., 2].astype(int)

    # Solid pixels that are orange (R well above B) are the arc; everything else solid is lettering.
    core = alpha >= 200
    orange = core & (r - b > 60)
    ys, xs = np.nonzero(orange)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()

    # The arc lives in its own region of the canvas (above the wordmark, left of the (R)).
    # Using that region, rather than each pixel's own colour, also recolours the soft edge pixels.
    region = np.zeros((h, w), bool)
    region[max(y0 - ARC_PAD, 0): y1 + ARC_PAD + 1, max(x0 - ARC_PAD, 0): x1 + ARC_PAD + 1] = True
    if (core & ~orange & region).any():
        raise SystemExit("Lettering found inside the arc's region: the logo layout is not what this script expects.")

    t = np.clip((np.arange(w) - x0) / (x1 - x0), 0, 1)
    g = np.clip((t - GRADIENT_START) / (GRADIENT_END - GRADIENT_START), 0, 1)
    arc_by_column = (np.array(YELLOW_ORANGE, float)[None, :] * (1 - g)[:, None]
                     + np.array(VERMILION, float)[None, :] * g[:, None])  # (w, 3)

    out = np.empty((h, w, 4), np.uint8)
    rgb = np.where(region[..., None], arc_by_column[None, :, :], np.array(ink, float)[None, None, :])
    out[..., :3] = np.round(rgb).astype(np.uint8)
    out[..., 3] = alpha
    return out


def on_base(rgba: np.ndarray, base: tuple, pad: int) -> Image.Image:
    h, w, _ = rgba.shape
    panel = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), base + (255,))
    panel.alpha_composite(Image.fromarray(rgba), (pad, pad))
    return panel


def on_canvas(rgba: np.ndarray, size: tuple) -> Image.Image:
    """Centre the artwork, pixel for pixel, on a transparent canvas of `size`."""
    h, w, _ = rgba.shape
    canvas = Image.new("RGBA", size, (0, 0, 0, 0))
    canvas.alpha_composite(Image.fromarray(rgba), ((size[0] - w) // 2, (size[1] - h) // 2))
    return canvas


def main() -> None:
    src = np.asarray(Image.open(SRC).convert("RGBA"))
    light = recolor(src, BLACK)
    dark = recolor(src, WHITE)

    Image.fromarray(light).save(BRAND_DIR / "global-logo-brand-on-light.png", optimize=True)
    Image.fromarray(dark).save(BRAND_DIR / "global-logo-brand-on-dark.png", optimize=True)
    on_canvas(light, VIDEO_CANVAS).save(VIDEO_ARTWORK, optimize=True)

    pad = 160
    left = on_base(light, WHITE, pad)
    right = on_base(dark, BLACK, pad)
    sheet = Image.new("RGB", (left.width + right.width, left.height))
    sheet.paste(left.convert("RGB"), (0, 0))
    sheet.paste(right.convert("RGB"), (left.width, 0))
    sheet = sheet.resize((sheet.width // 2, sheet.height // 2), Image.LANCZOS)
    sheet.save(BRAND_DIR / "global-logo-brand-preview.png", optimize=True)

    for path in (BRAND_DIR / "global-logo-brand-on-light.png", BRAND_DIR / "global-logo-brand-on-dark.png",
                 BRAND_DIR / "global-logo-brand-preview.png", VIDEO_ARTWORK):
        print("wrote", path.relative_to(ROOT))


if __name__ == "__main__":
    main()
