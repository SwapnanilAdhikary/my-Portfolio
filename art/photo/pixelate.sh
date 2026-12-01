#!/bin/bash
# The photo, made to belong in the game: 160x120, one shared 32-colour palette, ordered (Bayer) dither like the
# renderer's, then a nearest-neighbour 4x upscale so the blocks survive video compression.
# Usage: art/photo/pixelate.sh   (reads art/photo/clip.mp4 + still.png, writes public/art/photo.mp4 + photo.png)
set -e
cd "$(dirname "$0")/../.."
CROP="crop=iw*1140/1200:ih*836/896,scale=160:120:flags=area"
PAL=art/photo/palette.png
ffmpeg -v error -y -i art/photo/clip.mp4 -vf "$CROP,fps=12,palettegen=max_colors=32:stats_mode=full" $PAL
ffmpeg -v error -y -i art/photo/clip.mp4 -i $PAL -lavfi "[0]$CROP,fps=12[s];[s][1]paletteuse=dither=bayer:bayer_scale=3,scale=640:480:flags=neighbor,setsar=1,format=yuv420p" \
  -an -c:v libx264 -profile:v main -crf 16 -preset slow -tune animation -movflags +faststart public/art/photo.mp4
ffmpeg -v error -y -i art/photo/still.png -i $PAL -lavfi "[0]$CROP[s];[s][1]paletteuse=dither=bayer:bayer_scale=3,scale=640:480:flags=neighbor" public/art/photo.png
rm -f public/art/photo.jpg
ls -la public/art/photo.mp4 public/art/photo.png | awk '{print $5, $9}'
