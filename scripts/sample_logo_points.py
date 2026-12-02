"""Sample particle target points from the official logo for the Diwali particle-convergence reveal.

Writes src/diwali/logoPoints.json: {"pts": [[x, y, layer], ...]} in artwork pixel space.
layer: 0 = arc (orange), 1 = wordmark, 2 = tagline, 3 = ®.
Deterministic (fixed seed).

The three lettering bands (® beside the arc, wordmark, tagline) are found from the artwork itself, so this
works for any logo layout that `scripts/vectorize_logo.py` accepts.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
arr = np.asarray(Image.open(ROOT / "assets/global-logo-original.png").convert("RGBA")).astype(float)
r, g, b, a = (arr[..., i] for i in range(4))
orange = (a > 128) & (r - b > 80)
ink = (a > 128) & ((r + g + b) / 3 < 140) & ~orange  # lettering only (the arc is dark enough to pass the lum test)
rng = np.random.default_rng(8)
H, W = a.shape


def row_bands(mask, min_gap=12):
    """Runs of rows containing `mask` pixels, merged across gaps shorter than `min_gap` rows."""
    present = mask.any(1)
    bands, start, gap = [], None, 0
    for y, c in enumerate(present):
        if c:
            if start is None:
                start = y
            gap = 0
        elif start is not None:
            gap += 1
            if gap >= min_gap:
                bands.append((start, y - gap))
                start, gap = None, 0
    if start is not None:
        bands.append((start, len(present) - 1))
    return bands


def in_band(mask, band):
    m = mask.copy()
    m[: band[0]] = 0
    m[band[1] + 1:] = 0
    return m


def take(mask, n, layer):
    ys, xs = np.nonzero(mask)
    idx = rng.choice(len(xs), size=min(n, len(xs)), replace=False)
    return [[float(xs[i] + rng.random()), float(ys[i] + rng.random()), layer] for i in idx]


bands = [bb for bb in row_bands(ink) if bb[1] - bb[0] > 20]
assert len(bands) == 3, bands  # ® (beside the arc), wordmark, tagline
reg_band, word_band, tag_band = bands

pts = (take(orange, 900, 0) + take(in_band(ink, word_band), 2600, 1)
       + take(in_band(ink, tag_band), 900, 2) + take(in_band(ink, reg_band), 120, 3))
rng.shuffle(pts)
out = ROOT / "src/diwali/logoPoints.json"
out.write_text(json.dumps({"pts": [[round(x, 1), round(y, 1), l] for x, y, l in pts]}))
print("bands (®, wordmark, tagline):", bands)
print("wrote", out, len(pts), "points")
