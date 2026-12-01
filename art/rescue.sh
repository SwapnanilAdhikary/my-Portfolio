#!/bin/bash
# Rescue a sprite-set clip whose gates failed on keying: re-key it with the clip's own measured background,
# finish it to game height (colour-locked to the master), then pick the loop or retime the one-shot.
# Usage: art/rescue.sh <set> <action> <loop:walk|run|idle|hover | oneshot:MS>
set -e
S=$1; A=$2; MODE=$3
V=$HOME/.claude/plugins/cache/agent-sprite-forge/agent-sprite-forge/0.6.0/skills/video2dsprite/scripts
PY=$HOME/.venvs/sprite-forge/bin/python
CLIP=$(ls -t art/sets/$S/actions/$A/takes/t*/media/generated.mp4 | head -1)   # newest take that has a clip
OUT=art/work/rescue/$S-$A
MASTER=$(ls art/sets/$S/master/side/*.png | grep -v rgba | head -1)
M=${S%-atk}; M=${M%-talk}; [ "$M" = investigator ] && M=investigator-roto   # the set's own master (investigator = the rotoscope one)
MASTER_RGBA=art/master/$M/master_rgba.png
rm -rf $OUT && mkdir -p $OUT
ffmpeg -v error -i $CLIP -frames:v 1 $OUT/first.png
KEY=$($PY -c "
from PIL import Image; im = Image.open('$OUT/first.png').convert('RGB'); W, H = im.size
px = [im.getpixel((x, y)) for x in (4, W // 2, W - 5) for y in (4, H - 5)]
print('#%02X%02X%02X' % tuple(sorted(c)[len(c) // 2] for c in zip(*px)))")
mkdir -p $OUT/raw && ffmpeg -v error -i $CLIP $OUT/raw/frame_%04d.png
$PY art/key.py $OUT/raw $OUT/clean "$KEY"
$PY $V/finish_frames.py hd --frames $OUT/clean --target-height 176 --role hero --character $S --colour-lock $MASTER_RGBA --output-dir $OUT/fin > /dev/null
case $MODE in
  loop:walk|loop:run) $PY $V/gait_loop.py select --frames-dir $OUT/fin/frames --fps 24 --state ${MODE#loop:} --output-dir $OUT/sel > /dev/null ;;
  loop:*) $PY $V/gait_loop.py select --frames-dir $OUT/fin/frames --fps 24 --kind ${MODE#loop:} --output-dir $OUT/sel > /dev/null ;;
  oneshot:*) $PY $V/retime.py --frames-dir $OUT/fin/frames --fps 24 --range 0:121 --auto-oneshot --duration ${MODE#oneshot:} --kind other --output-dir $OUT/sel > /dev/null ;;
esac
echo "$S/$A key=$KEY ok: $(python3 -c "import json; d=json.load(open('$OUT/sel/selection.json')); print(len(d['sourceIndices']), 'frames', d.get('confidence', ''))")"
