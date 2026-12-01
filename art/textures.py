"""Slice the generated 3x3 material sheets into seamless tiles for the engine.

Run: ~/.venvs/sprite-forge/bin/python art/textures.py
Writes public/tex/<name>.png (TILE px square). Seamless trick: blend each swatch with a copy rolled by half its
size, using a weight that is 1 in the centre and 0 at the edges, so every tile edge comes from the swatch's interior.
"""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
TILE = 128  # PS1-sized; the shader dithers and the camera never gets close enough to want more
SHEETS = {
    "art/gen/tex-a/generated.png": ["asphalt", "plaster", "brick", "tin", "planks", "tile", "rock", "rust", "zinc"],
    "art/gen/tex-b/generated.png": ["wood", "curtain", "die", "metal", "dirt", "concrete", "chalk", "pine", "hill"],
}


def seamless(a: np.ndarray) -> np.ndarray:
    h, w = a.shape[:2]
    rolled = np.roll(a, (h // 2, w // 2), axis=(0, 1))
    y = np.abs(np.linspace(-1, 1, h))[:, None]
    x = np.abs(np.linspace(-1, 1, w))[None, :]
    wgt = np.clip(1.0 - np.maximum(x, y), 0, 1) ** 0.7  # 1 at the centre, 0 at every edge
    return a * wgt[..., None] + rolled * (1 - wgt[..., None])


def main():
    out = ROOT / "public/tex"
    out.mkdir(parents=True, exist_ok=True)
    for sheet, names in SHEETS.items():
        im = Image.open(ROOT / sheet).convert("RGB")
        W, H = im.size
        cw, ch = W / 3, H / 3
        for i, name in enumerate(names):
            r, c = divmod(i, 3)
            inset = 0.08  # skip the black gutters and any border the model drew
            box = (int((c + inset) * cw), int((r + inset) * ch), int((c + 1 - inset) * cw), int((r + 1 - inset) * ch))
            sw = np.asarray(im.crop(box).resize((TILE * 2, TILE * 2), Image.LANCZOS), dtype=np.float32)
            tile = Image.fromarray(seamless(sw).clip(0, 255).astype(np.uint8)).resize((TILE, TILE), Image.LANCZOS)
            tile.save(out / f"{name}.png", optimize=True)
            print(name, box)


if __name__ == "__main__":
    main()
