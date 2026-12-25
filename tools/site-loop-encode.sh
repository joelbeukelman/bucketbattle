#!/bin/bash
# tools/site-loop-encode.sh Name id: frames from tools/site-loops.ts -> apps/site/video/pov-<id>.mp4 (seamless 2.3 s loop) and its poster
N=$1; ID=$2; D=docs/progress/site-loops/$N; O=apps/site
ffmpeg -loglevel error -y -framerate 30 -i $D/f%04d.jpg -filter_complex "[0]split[x][y];[x]trim=start=0.5,setpts=PTS-STARTPTS[a];[y]trim=end=0.5,setpts=PTS-STARTPTS[b];[a][b]xfade=transition=fade:duration=0.5:offset=1.8,format=yuv420p[v]" -map "[v]" -c:v libx264 -preset slow -crf 25 -movflags +faststart -an $O/video/pov-$ID.mp4
convert $D/f0015.jpg -resize 1600x -strip -quality 80 $O/img/pov-$ID.jpg
ls -la $O/video/pov-$ID.mp4 $O/img/pov-$ID.jpg
