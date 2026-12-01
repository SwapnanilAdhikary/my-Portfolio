"""Chroma-key video frames against their own measured green. Usage: key.py <raw_dir> <out_dir> <#RRGGBB>
Why not the skill's soft matte: on a muted key (#2F9251) it also removed the muted tan coat.
Rules: near the key = background (pockets between limbs included); greenish pixels count only where they touch
the frame border; the 3 px ring next to the background gets its green clamped (despill), and everything gets a mild clamp."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

src, dst, hexkey = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
key = np.array([int(hexkey[i:i + 2], 16) for i in (1, 3, 5)], float)
dst.mkdir(parents=True, exist_ok=True)
for i, f in enumerate(sorted(src.glob("*.png"))):
    a = np.asarray(Image.open(f).convert("RGB")).astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    d = np.sqrt(((a - key) ** 2).sum(-1))
    greenish = (g > r + 12) & (g > b + 4) & (d < 120)
    lab, _ = ndimage.label(greenish)
    edge_ids = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    bg = (d < 55) | np.isin(lab, edge_ids[edge_ids > 0])
    bg = ndimage.binary_opening(bg, iterations=1) | (d < 40)
    alpha = (~bg).astype(float)
    alpha = np.minimum(alpha, ndimage.uniform_filter(alpha, 3) * 1.6).clip(0, 1)   # 1 px soft edge
    ring = ndimage.binary_dilation(bg, iterations=3) & ~bg
    g = np.where(ring, np.minimum(g, np.maximum(r, b) + 6), g)
    g = np.minimum(g, np.maximum(r, b) + 14)   # none of the cast is green: a mild global despill kills bounce light
    Image.fromarray(np.dstack([r, g, b, alpha * 255]).clip(0, 255).astype(np.uint8)).save(dst / f"clean_{i:04d}.png")
