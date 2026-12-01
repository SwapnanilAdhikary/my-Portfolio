"""Cut generated prop sheets into single props.

Run: ~/.venvs/sprite-forge/bin/python art/props.py
Keys each sheet with agent-sprite-forge (generate2dsprite.py process -> raw-sheet-clean.png, full resolution),
then finds the props as connected alpha blobs (dilated so a kettle and its stall stay one prop), sorts them in
reading order and writes art/work/props/<name>.png. Equal-cell slicing clamps props that drift over a cell edge.
"""
import subprocess
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SKILL = Path.home() / ".claude/plugins/cache/agent-sprite-forge/agent-sprite-forge/0.6.0/skills/generate2dsprite/scripts"
SHEETS = {  # sheet -> (key, rows, cols, prop names in reading order)
    "sheet-street": ("magenta", 2, 2, ["chai-stall", "ticket-booth", "postbox", "bench"]),
    "sheet-facades": ("magenta", 2, 2, ["shopfront", "cafe-front", "office-building", "college-gate"]),
    "sheet-cafe": ("green", 2, 2, ["crt-desk", "arcade", "phone-table", "lamp-desk"]),
    "sheet-tech": ("magenta", 2, 2, ["server-rack", "catalog", "console", "generator"]),
    "sheet-deep": ("magenta", 2, 2, ["conveyor", "tape-reader", "fusebox", "robot-cage"]),
    "sheet-misc": ("magenta", 2, 2, ["lockers", "sofa", "plant", "trophy"]),
    "sheet-train": ("magenta", 1, 2, ["train-engine", "train-coach"]),
}


def keyed(sheet, key, rows, cols):
    out = ROOT / f"art/work/key-{sheet}"
    if not (out / "raw-sheet-clean.png").exists():
        subprocess.run([sys.executable, str(SKILL / "generate2dsprite.py"), "process", "--input", str(ROOT / f"art/gen/{sheet}/generated.png"),
                        "--target", "asset", "--mode", "sheet", "--rows", str(rows), "--cols", str(cols), "--key", key,
                        "--key-quality", "soft", "--despill-radius", "1", "--scale-strategy", "preserve", "--align", "bottom",
                        "--output-dir", str(out)], check=True, capture_output=True)
    return Image.open(out / "raw-sheet-clean.png").convert("RGBA")


def main():
    dst = ROOT / "art/work/props"
    dst.mkdir(parents=True, exist_ok=True)
    for sheet, (key, rows, cols, names) in SHEETS.items():
        if not (ROOT / f"art/gen/{sheet}/generated.png").exists():
            print(f"skip {sheet}: not generated yet")
            continue
        im = keyed(sheet, key, rows, cols)
        a = np.asarray(im)[..., 3] > 128
        labels, n = ndimage.label(ndimage.binary_dilation(a, iterations=10))
        boxes = ndimage.find_objects(labels)
        sizes = ndimage.sum(a, labels, range(1, n + 1))
        keep = sorted(np.argsort(sizes)[::-1][: len(names)])
        found = [boxes[i] for i in keep]
        H = im.height
        found.sort(key=lambda b: (int((b[0].start + b[0].stop) / 2 // (H / rows)), b[1].start))  # rows, then left to right
        for name, (ys, xs) in zip(names, found):
            crop = im.crop((xs.start, ys.start, xs.stop, ys.stop))
            crop = crop.crop(crop.getbbox())
            crop.save(dst / f"{name}.png")
            print(f"{name}: {crop.size}")


if __name__ == "__main__":
    main()
