#!/usr/bin/env bash
# Prepare a radio song. Usage: tools/prep-song.sh <folder with the download>/<file>.mp3   (needs ffmpeg)
# Cuts silence off both ends, levels it to -18 LUFS with one fixed gain (so quiet parts stay quiet), and writes a 96 kbps mp3
# of the same name to assets/radio.
set -euo pipefail
in=$1; n=$(basename "$in" .mp3); O=$(dirname "$0")/../assets/radio
T="silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse"
I=$(ffmpeg -hide_banner -i "$in" -vn -af "$T,ebur128" -f null - 2>&1 | awk '/Summary/{s=1} s&&/ I:/{if(!d++)print $2}')
G=$(awk "BEGIN{print -18-($I)}")
ffmpeg -loglevel error -y -i "$in" -map 0:a -map_metadata -1 -af "$T,volume=${G}dB,alimiter=limit=0.89:level=false" -ar 44100 -c:a libmp3lame -b:a 96k "$O/$n.mp3"
echo "$n in=$I $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$in")s -> $(ffprobe -v error -show_entries format=duration,size -of csv=p=0 "$O/$n.mp3") out=$(ffmpeg -hide_banner -i "$O/$n.mp3" -af ebur128 -f null - 2>&1 | awk '/Summary/{s=1} s&&/ I:/{if(!d++)print $2}')"
