#!/bin/sh
# A trim between keyframes. Red frames precede the visible video and must never reach export.
set -eu
cd "$(dirname "$0")/.."
mkdir -p AppTests/Fixtures .build
source_movie=$(mktemp .build/recap-source.XXXXXX)
trap 'rm -f "$source_movie"' EXIT
ffmpeg -loglevel error -y -f lavfi -i 'color=red:s=320x180:r=30:d=0.5' \
  -f lavfi -i 'color=0x5cc4a0:s=320x180:r=30:d=2.5' \
  -f lavfi -i 'anullsrc=r=44100:cl=stereo:d=3' \
  -filter_complex '[0:v][1:v]concat=n=2:v=1:a=0,drawbox=x=90:y=40:w=140:h=100:color=0xffe8a0:t=10[v]' \
  -map '[v]' -map 2:a -c:v libx264 -threads 1 -pix_fmt yuv420p -g 90 -sc_threshold 0 -bf 0 \
  -c:a aac -metadata title=PrivateFixture -metadata location=+00.0000+000.0000/ -f mov "$source_movie"
ffmpeg -loglevel error -y -ss 0.8 -display_rotation:v:0 90 -i "$source_movie" \
  -t 1.6 -map 0:v -map 0:a -c copy AppTests/Fixtures/Trimmed.mov
# The white square starts near the top left of a landscape camera frame.
# One extra 30 fps frame tests the tolerance at the 15-second boundary.
ffmpeg -loglevel error -y -f lavfi -i 'color=c=0x1f6253:size=160x96:rate=30' \
  -vf 'drawbox=x=16:y=12:w=32:h=24:color=white:t=fill' -frames:v 451 \
  -c:v libx264 -threads 1 -pix_fmt yuv420p -g 30 -bf 0 -f mov "$source_movie"
for rotation in 0 90 180 270
do
  ffmpeg -loglevel error -y -display_rotation:v:0 "$rotation" -i "$source_movie" \
    -map 0:v -c copy "AppTests/Fixtures/Turn$rotation.mov"
done
# A valid movie outside the rounding tolerance must prompt for a shorter trim.
ffmpeg -loglevel error -y -f lavfi -i 'color=c=0x734DE3:size=160x96:rate=30:duration=17' \
  -c:v libx264 -pix_fmt yuv420p -threads 1 -metadata title=TooLongTest AppTests/Fixtures/TooLong.mov
