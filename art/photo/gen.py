"""The Mystery Girl's photo: one still (nano-banana-2 edit, refs = both characters + the game's style), then a 5 s Kling clip
that starts and ends on the same frame so it loops. Writes art/photo/still.png and art/photo/clip.mp4. Key never printed."""
import base64, json, sys, urllib.request
from pathlib import Path
KEY = json.loads((Path.home() / ".config/agent-sprite-forge/config.json").read_text())["FAL_KEY"]
HERE = Path(__file__).parent
def uri(p): return "data:image/png;base64," + base64.b64encode(Path(p).read_bytes()).decode()
def call(endpoint, body):
    req = urllib.request.Request(f"https://fal.run/{endpoint}", data=json.dumps(body).encode(), headers={"Authorization": f"Key {KEY}", "Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=900).read())

if sys.argv[1] == "still":
    prompt = ("A slightly faded old photograph, warm film colours, soft grain and a few light scratches, of two college friends sitting side by side "
              "on the worn stone steps of a riverside ghat in Bengal at golden hour. On the left: the young man from the FIRST image (same face, short black hair, "
              "navy hoodie), mid-sentence, pointing at three small glasses of tea arranged on the step between them like the nodes of a binary tree. "
              "On the right: the young woman from the SECOND image (same face, long black braid, mustard-yellow kurti, maroon dupatta), laughing and rolling her eyes, "
              "a thick algorithms textbook open on her knees. Behind them the wide river, a small wooden boat and a soft orange sky. Both seen from the front, "
              "waist up, relaxed and candid, like a friend took the picture. Drawn in exactly the rotoscoped 2D style of the THIRD image: clean thin ink lines, "
              "flat cel shading, muted palette. No text, no watermark, no border.")
    res = call("fal-ai/nano-banana-2/edit", {"prompt": prompt, "aspect_ratio": "4:3", "resolution": "1K", "output_format": "png",
                "image_urls": [uri("art/master/swapnanil/master.png"), uri("art/master/mystery-girl/master.png"), uri("art/master/investigator-roto/master.png")]})
    urllib.request.urlretrieve(res["images"][0]["url"], HERE / "still.png"); print("still ok")
else:
    still = uri(HERE / "still.png")
    res = call("fal-ai/kling-video/v3/pro/image-to-video", {"start_image_url": still, "end_image_url": still, "duration": "5", "generate_audio": False,
               "prompt": "A living photograph: the young man keeps talking and gestures at the tea glasses, the young woman laughs and shakes her head, "
                         "the river ripples and glints, the boat drifts a little, her dupatta moves in the breeze. Locked camera, no zoom, no cuts. "
                         "Gentle, small movements; it ends exactly where it began."})
    urllib.request.urlretrieve(res["video"]["url"], HERE / "clip.mp4"); print("clip ok")
