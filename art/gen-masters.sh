#!/bin/bash
# Generate NPC and enemy master stills with agent-sprite-forge (fal.ai), 2 takes each, style-locked to the investigator.
S=$HOME/.claude/plugins/cache/agent-sprite-forge/agent-sprite-forge/0.6.0/skills/generate2dsprite
PY=$HOME/.venvs/sprite-forge/bin/python
STYLE="Rotoscoped 2D animation look, as if traced from live-action film: realistic anatomy and proportions, clean thin dark ink linework of even weight, flat cel shading with two or three tones and hard-edged shadows, subtle hand-drawn grain, muted desaturated 1990s small-town noir palette. Match the SECOND image's style, line weight and shading exactly."
gen() { # name class facing pronoun subject identity [pose]
  [ -f art/master-gen/$1/takes.png ] && return
  $PY $S/scripts/master_still.py generate --name "$1" --class "$2" --facing "$3" --pronoun "$4" --subject "$5" --identity "$6" ${7:+--pose "$7"} \
    --finish hd --key green --genre "a dark 2.5D side-scrolling survival-horror adventure game" --extra "$STYLE" \
    --style-ref art/master/investigator-roto/master.png --style-ref-what "an approved sprite from the same game" --style-dont-copy "the man, his trench coat, his hat or his flashlight" \
    --takes 2 --output-dir art/master-gen/$1 2>&1 | tail -1 | cut -c1-200
}
gen chai-seller hero right he "an elderly Bengali roadside tea seller, full body" "a thin man in his sixties with grey stubble and a lined kind face, a knitted navy-blue woollen monkey cap, a maroon woollen shawl wrapped over a cream kurta, loose brown trousers, worn rubber sandals; he holds a small dented aluminium tea kettle by its handle in his near hand at waist height" "standing upright, relaxed"
gen watchman hero right he "a tired Indian night watchman, full body" "a stocky man in his fifties with a thick grey moustache, a faded khaki uniform shirt and trousers, a khaki peaked cap, a brown leather belt, black boots; he holds a long wooden lathi stick upright in his near hand with its tip on the ground" "standing upright, tired"
gen swapnanil hero left he "a young Bengali software engineer sitting with a laptop, full body" "a slim young man in his mid-twenties with short black hair, light stubble and dark brown skin, a dark navy hoodie, black jeans, white sneakers; he sits on a low concrete ledge with a small open laptop on his lap, both hands on the keyboard, looking at the screen" "seated on an invisible low ledge, knees bent, feet on the ground"
gen audience mob back they "a theatre audience member seated, seen from behind, full body" "a dark, almost featureless silhouette of an adult in a heavy coat sitting perfectly still on an invisible seat, seen exactly from behind: the back of the head and shoulders, no face visible, near-black charcoal with only faint grey edge highlights" "seated, upright, very still"
gen wraith mob left it "a floating static wraith monster, full body" "a tall hooded wraith made of black television static and torn black cloth, no legs, its lower body dissolving into flickering static, long thin clawed hands, two small piercing red eyes in the dark hood" "floating slightly above the ground, leaning forward"
gen crawler mob left it "a cable crawler monster, full body" "a low, spider-like crawling creature built from tangled black cables, cracked green circuit boards and bent copper wires, six thin cable legs, a cluster of glowing red LED eyes at the front" "crawling low on its six legs"
gen hound mob left it "a null hound monster, full body" "a gaunt, starving black dog made of glitching dark pixels and smoke, exposed ribs, a long snout with jagged teeth, glowing red eyes, its edges breaking into square pixel fragments" "standing on four legs, head low, hackles raised"
gen moth mob left it "a static moth monster, full body" "a large night moth the size of a child, its four broad wings patterned like grey television static with black veins, a furry dark body, feathered antennae and two glowing red eyes" "hovering with wings spread wide, seen from the side"
