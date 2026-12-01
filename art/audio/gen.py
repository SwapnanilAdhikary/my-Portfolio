"""Generate music / SFX with fal.ai Stable Audio 3 (key read from the agent-sprite-forge user config, never printed).
Usage: gen.py <music|sfx> <out.wav-ish> <seconds> "<prompt>" """
import json, sys, urllib.request
from pathlib import Path
kind, out, secs, prompt = sys.argv[1], Path(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
key = json.loads((Path.home() / ".config/agent-sprite-forge/config.json").read_text())["FAL_KEY"]
model = {"music": "fal-ai/stable-audio-3/small/music/base/text-to-audio", "sfx": "fal-ai/stable-audio-3/small/sfx/text-to-audio"}[kind]
body = json.dumps({"prompt": prompt, "seconds_total": secs, "duration": secs}).encode()
req = urllib.request.Request(f"https://fal.run/{model}", data=body, headers={"Authorization": f"Key {key}", "Content-Type": "application/json"})
try:
    res = json.loads(urllib.request.urlopen(req, timeout=600).read())
except urllib.error.HTTPError as e:
    sys.exit(f"HTTP {e.code}: {e.read().decode()[:600]}")
url = (res.get("audio_file") or res.get("audio") or {}).get("url") if isinstance(res.get("audio_file") or res.get("audio"), dict) else None
if not url:
    sys.exit("unexpected response: " + json.dumps(res)[:600])
ext = url.rsplit(".", 1)[-1].split("?")[0][:4]
dst = out.with_suffix("." + ext)
urllib.request.urlretrieve(url, dst)
print(dst, {k: v for k, v in res.items() if k not in ("audio_file", "audio")})
