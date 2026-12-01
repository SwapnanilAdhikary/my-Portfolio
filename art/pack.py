"""Pack finished sprite frames (from the agent-sprite-forge pipeline) into game atlases.

Run: ~/.venvs/sprite-forge/bin/python art/pack.py
Reads art/sprites.json (what to pack), writes public/sprites/<name>.png and src/game/sprites.json (what the engine loads).
Frames go into a grid of equal cells (<= 4096 px wide, the safe phone texture limit) with a 2 px gutter so mipmaps
never bleed between frames. Entries whose art is not finished yet keep their previous packed version.

Spec kinds in art/sprites.json:
  {"frames": [...png], "height": m}                      a still (props)
  {"selection": gait_loop selection.json, "height": m}   a loop picked by gait_loop
  {"set": art/sets/<x>, "action": a, "body": m}          a finished video2dsprite set action (its package)
  {"dir": frames dir, "fps": n, "body": m, "bodyPx": px, "loop": bool, "pick": [a, b]}   frames we finished by hand
"""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PAD = 2
MAX_W = 4096
MAX_FRAMES = 64   # thin long clips: a 162-frame idle is megabytes of texture for a 70 px tall NPC


def from_set(spec):
    st = json.loads((ROOT / spec["set"] / "set_state.json").read_text())
    pkg = ((st["actions"].get(spec["action"]) or {}).get("output") or {}).get("package")
    if not pkg:
        return None
    pdir = ROOT / spec["set"] / pkg
    anim = json.loads((pdir / "animation.json").read_text())
    fb = anim["fallback"]
    cw, ch = fb["cellSize"]
    ims = []
    for page in fb["pages"]:
        sheet = Image.open(pdir / page["file"]).convert("RGBA")
        for j in range(page["frameCount"]):
            c, r = j % page["columns"], j // page["columns"]
            ims.append(sheet.crop((c * cw, r * ch, c * cw + cw, r * ch + ch)))
    durs = anim["durationsMs"]
    return ims, 1000 * len(durs) / sum(durs), anim["encodedAnchor"], spec["body"] * ch / anim["bodyHeightPx"], anim["loop"]


def frames_for(spec):
    if "set" in spec:
        return from_set(spec)
    if "dir" in spec:
        files = sorted((ROOT / spec["dir"]).glob("*.png"))
        a, b = spec.get("pick", [0, len(files)])
        ims = [Image.open(f).convert("RGBA") for f in files[a:b]]
        fin = json.loads((ROOT / spec["dir"]).parent.joinpath("finish.json").read_text())
        return ims, spec["fps"], fin["anchor"], spec["body"] * ims[0].height / spec["bodyPx"], spec.get("loop", True)
    if "selection" in spec:
        sel = json.loads((ROOT / spec["selection"]).read_text())
        src = (ROOT / spec["selection"]).parent / sel["sourceDirectory"]
        files = sorted(src.glob("*.png"))
        ims = [Image.open(files[i]).convert("RGBA") for i in sel["sourceIndices"]]
        durs = sel.get("durations_ms") or sel.get("durationsMs")
        fps = 1000 / (sum(durs) / len(durs))
        if "body" in spec:  # frames finished by video2dsprite finish_frames: anchor + body scale from finish.json
            fin = json.loads((src.parent / "finish.json").read_text())
            return ims, fps, fin["anchor"], spec["body"] * ims[0].height / spec.get("bodyPx", 176), spec.get("loop", True)
        return ims, fps, spec.get("anchor"), spec["height"], True
    ims = [Image.open(ROOT / f).convert("RGBA") for f in spec["frames"]]
    return ims, spec.get("fps", 1), spec.get("anchor"), spec["height"], True


def main():
    manifest = json.loads((ROOT / "art/sprites.json").read_text())
    out_dir = ROOT / "public/sprites"
    out_dir.mkdir(parents=True, exist_ok=True)
    meta_path = ROOT / "src/game/sprites.json"
    old = json.loads(meta_path.read_text()) if meta_path.exists() else {}
    meta = {}
    for name, spec in manifest.items():
        got = frames_for(spec)
        if got is None:
            if name in old:
                meta[name] = old[name]
                print(f"{name}: not finished yet, keeping the previous pack")
            continue
        ims, fps, anchor, height, loop = got
        if len(ims) > MAX_FRAMES:  # keep timing honest: drop frames evenly and slow the rate to match
            step = len(ims) / MAX_FRAMES
            ims = [ims[int(i * step)] for i in range(MAX_FRAMES)]
            fps /= step
        if "ppm" in spec:  # props: ~2x the pixels they ever get on a 240-line screen, no more
            k = min(1.0, spec["ppm"] * height / ims[0].height)
            ims = [im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS) for im in ims]
            anchor = None
        w, h = ims[0].size
        assert all(im.size == (w, h) for im in ims), f"{name}: frames differ in size"
        cw, ch = w + PAD * 2, h + PAD * 2
        cols = max(1, min(len(ims), MAX_W // cw))
        rows = (len(ims) + cols - 1) // cols
        atlas = Image.new("RGBA", (cw * cols, ch * rows), (0, 0, 0, 0))
        for i, im in enumerate(ims):
            atlas.paste(im, ((i % cols) * cw + PAD, (i // cols) * ch + PAD))
        # 128 colours is plenty under the 15-bit dithered PS1 shader and cuts each file ~3x
        atlas.quantize(colors=128, method=Image.Quantize.FASTOCTREE).save(out_dir / f"{name}.png", optimize=True)
        ax, ay = anchor if anchor else [w / 2, h]  # feet, in frame pixels
        meta[name] = {
            "url": f"/sprites/{name}.png", "frames": len(ims), "fps": round(fps, 3), "loop": loop,
            "cell": [cw, ch], "cols": cols, "rows": rows, "size": [w, h], "pad": PAD, "anchor": [ax, ay],
            "height": round(height, 4),  # world metres from feet to top of frame
        }
        print(f"{name}: {len(ims)} frames {w}x{h} @ {fps:.1f} fps, {cols}x{rows}")
    meta_path.write_text(json.dumps(meta, indent=1) + "\n")


if __name__ == "__main__":
    main()
