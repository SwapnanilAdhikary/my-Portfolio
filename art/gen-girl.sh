#!/bin/bash
# The Mystery Girl (secret NPC at the ghat): master still in the same rotoscope style as the rest of the cast.
S=$HOME/.claude/plugins/cache/agent-sprite-forge/agent-sprite-forge/0.6.0/skills/generate2dsprite
PY=$HOME/.venvs/sprite-forge/bin/python
STYLE="Rotoscoped 2D animation look, as if traced from live-action film: realistic anatomy and proportions, clean thin dark ink linework of even weight, flat cel shading with two or three tones and hard-edged shadows, subtle hand-drawn grain, muted desaturated 1990s small-town noir palette. Match the SECOND image's style, line weight and shading exactly."
$PY $S/scripts/master_still.py generate --name mystery-girl --class hero --facing right --pronoun she \
  --subject "a young Bengali woman sitting on a riverside bench at night, full body" \
  --identity "a slim young Bengali woman in her early twenties with long black hair in a loose braid over her near shoulder, small dark eyes, light brown skin, a mustard-yellow cotton kurti, a deep green dupatta draped around her shoulders, dark blue jeans, flat brown sandals; she holds a small clear glass of tea in both hands on her lap and looks ahead, calm and a little tired" \
  --pose "seated on an invisible low bench, knees bent, feet flat on the ground, back slightly curved" \
  --finish hd --key green --genre "a dark 2.5D side-scrolling survival-horror adventure game" --extra "$STYLE" \
  --style-ref art/master/investigator-roto/master.png --style-ref-what "an approved sprite from the same game" --style-dont-copy "the man, his trench coat, his hat or his flashlight" \
  --takes 2 --output-dir art/master-gen/mystery-girl 2>&1 | tail -2 | cut -c1-300
