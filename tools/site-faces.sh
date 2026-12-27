#!/bin/bash
# tools/site-faces.sh: cast avatars for the landing page (apps/site/img/face-<id>.jpg, 120 x 120).
# First record a sharp still per drummer: SCALE=3 pnpm site-loops <Name> 0 (Gallon: SCALE=3 pnpm site-loops Gallon 0 1600 900 1).
# Each line: Name, square side and centre in still@3x.png pixels (head framed with a little room; re-check after a character changes).
set -e
D=docs/progress/site-loops; O=apps/site/img
while read -r N S X Y; do
  [ -z "$N" ] && continue
  ID=$(echo "$N" | tr 'A-Z' 'a-z')
  convert "$D/$N/still@3x.png" -crop "${S}x${S}+$((X - S / 2))+$((Y - S / 2))" +repage -resize 120x120 -strip -quality 86 "$O/face-$ID.jpg"
  echo "$O/face-$ID.jpg"
done <<'LIST'
Casey 480 2400 720
Bap 440 2395 830
Deuce 480 2405 690
Dot 440 2385 860
Click 480 2400 960
Gallon 460 2385 790
Rudy 440 2375 760
LIST
