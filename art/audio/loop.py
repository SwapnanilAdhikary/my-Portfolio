"""Make generated music loop seamlessly and normalise everything. Run: python art/audio/loop.py
Music: the last X s are crossfaded (equal power) into the first X s, so the file ends exactly where it begins."""
import subprocess, sys, tempfile
from pathlib import Path
import numpy as np

A = Path(__file__).parent
OUT = A.parent.parent / "public/audio"
X = 4.0
SR = 44100

def decode(f):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(f), "-af", "loudnorm=I=-20:TP=-2:LRA=11", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2)

def encode(a, dst, kbps):
    with tempfile.NamedTemporaryFile(suffix=".f32") as t:
        a.astype(np.float32).tofile(t.name)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", t.name, "-b:a", f"{kbps}k", str(dst)], check=True)

for f in sorted(A.glob("raw-*.mp3")):
    name = f.stem[4:]
    a = decode(f)
    if name.startswith("sfx-"):
        encode(a, OUT / f"{name}.mp3", 64)
    else:
        n = int(X * SR)
        t = np.linspace(0, np.pi / 2, n)[:, None]
        seam = a[-n:] * np.cos(t) + a[:n] * np.sin(t)          # tail fades out while the head fades in
        loop = np.concatenate([a[n:-n], seam])                  # ends on a[n-1] -> wraps to a[n]
        encode(loop, OUT / f"{name}.mp3", 80)
    print(name, round(len(a) / SR, 1), "s")
