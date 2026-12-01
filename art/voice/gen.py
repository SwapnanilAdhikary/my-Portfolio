"""Voice every line in art/voice/lines.json via fal.ai -> public/voice/<id>.mp3 + src/game/voices.json.
ENGINE=gemini (default, Gemini 3.8 Flash TTS: directed by plain-English style notes, so accents and age come through)
ENGINE=eleven (Eleven v4, low stability). OUT=dir overrides the output folder (for A/B takes).
The key is read from ~/.config/agent-sprite-forge/config.json and never printed. Existing files are not regenerated."""
import json, os, re, subprocess, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(os.environ.get("OUT", ROOT / "public/voice"))
ENGINE = os.environ.get("ENGINE", "gemini")
KEY = json.loads((Path.home() / ".config/agent-sprite-forge/config.json").read_text())["FAL_KEY"]

ACT = "Performed by a real voice actor in an indie horror game: natural breaths, small hesitations, uneven pacing, never a narrator or announcer voice."
CAST = {  # speaker: (gemini voice, eleven voice, direction)
    "DETECTIVE": ("Algenib", "Brian", "A weary film-noir private detective in his forties, muttering to himself at midnight in the rain. Low, gravelly, a little hoarse, unhurried, dry."),
    "CHAI SELLER": ("Achird", "Bill", "An elderly Bengali tea-stall owner from West Bengal, speaking English with a natural Bengali Indian accent. Warm, grandfatherly, a bit gossipy, relaxed, with soft chuckles."),
    "WATCHMAN": ("Schedar", "Daniel", "An old night watchman from Kolkata, speaking English with a natural Indian accent. Dry, deadpan, tired, slightly suspicious, slow and matter-of-fact."),
    "SWAPNANIL": ("Zubenelgenubi", "Liam", "A friendly Bengali software engineer in his early twenties, speaking English with a light Indian accent. Casual, warm, a little wry, like talking to an old friend on a rooftop at dawn."),
    "RADIO": ("Zubenelgenubi", "Liam", "A young Bengali engineer with a light Indian accent, recording a message to himself on an old tape at 3 AM. Quiet, intimate, slightly hesitant."),
    "MYSTERY GIRL": ("Sulafat", "Rachel", "A Bengali woman in her twenties, speaking English with a natural Indian accent. Quiet, dry sense of humour, a little guarded and tired, sitting on the river steps late at night, talking to a stranger who is asking about an old friend."),
    "PHONE": ("Algenib", "Brian", "A man whispering urgently into a phone, very close to the microphone, calm and unsettling."),
}
FILTER = {  # post-processing per speaker, on top of loudness normalisation
    "RADIO": "highpass=f=350,lowpass=f=3000,acrusher=bits=10:mode=log:aa=1,",
    "PHONE": "highpass=f=420,lowpass=f=3300,aecho=0.8:0.5:70:0.25,",
}
INLINE = {"sighs": "<sigh>", "chuckles": "<laugh>", "laughs softly": "<laugh>"}   # Gemini vocal events


def gemini_body(speaker, text):
    """[cues] become inline events, pauses, or a note for this one line."""
    notes = []
    def cue(m):
        c = m.group(1).lower()
        if c in INLINE: return f" {INLINE[c]} "
        if c in ("pause", "beat"): return " ... "
        if c != "static": notes.append(c)
        return " "
    spoken = re.sub(r"\s*\[([^\]]+)\]\s*", cue, text).strip()
    style = f"{CAST[speaker][2]} {ACT}" + (f" This line: {', '.join(notes)}." if notes else "")
    return "https://fal.run/google/gemini-3.8-flash-tts", {"prompt": spoken, "voice": CAST[speaker][0], "style_instructions": style}


def eleven_body(speaker, text):
    return "https://fal.run/elevenlabs/tts/eleven-v4", {"text": text, "voice": CAST[speaker][1], "stability": 0.3}


def one(line):
    dst = OUT / f"{line['id']}.mp3"
    if dst.exists():
        return line["id"], "cached"
    url, body = (gemini_body if ENGINE == "gemini" else eleven_body)(line["speaker"], line["text"])
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"Authorization": f"Key {KEY}", "Content-Type": "application/json"})
    try:
        res = json.loads(urllib.request.urlopen(req, timeout=300).read())
    except urllib.error.HTTPError as e:
        return line["id"], f"HTTP {e.code} {e.read().decode()[:160]}"
    raw = OUT / f"{line['id']}.raw"
    urllib.request.urlretrieve(res["audio"]["url"], raw)
    # trim dead air at both ends, then normalise; 96k mono keeps breaths and texture
    af = FILTER.get(line["speaker"], "") + "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm=I=-16:TP=-1.5"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(raw), "-af", af, "-ac", "1", "-ar", "44100", "-b:a", "96k", str(dst)], check=True)
    raw.unlink()
    return line["id"], "ok"


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    lines = [l for l in json.loads((ROOT / "art/voice/lines.json").read_text()) if l["speaker"] in CAST]
    only = os.environ.get("ONLY")   # comma-separated ids, for sample takes
    if only: lines = [l for l in lines if l["id"] in only.split(",")]
    with ThreadPoolExecutor(4) as ex:
        for lid, status in ex.map(one, lines):
            if status not in ("ok", "cached"):
                print(lid, status)
    if OUT == ROOT / "public/voice":
        done = sorted(p.stem for p in OUT.glob("*.mp3"))
        (ROOT / "src/game/voices.json").write_text(json.dumps(done) + "\n")
    print(f"{ENGINE}: {len(lines)} lines, ~{sum(len(l['text']) for l in lines)} chars")
