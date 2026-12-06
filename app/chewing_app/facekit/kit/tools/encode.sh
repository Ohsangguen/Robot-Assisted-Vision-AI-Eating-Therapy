#!/usr/bin/env bash
# PNG 프레임 → 고화질 MP4 / GIF
# 사용: tools/encode.sh <프레임폴더> <출력이름(확장자 없이)> [fps=24]
set -e
DIR="$1"; OUT="$2"; FPS="${3:-24}"
# MP4: H.264, CRF 16~17이면 눈으로 원본과 구분 어려움. 홀수 크기 방지
ffmpeg -y -loglevel error -framerate "$FPS" -i "$DIR/f%04d.png" -c:v libx264 -preset veryfast -crf 16 -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" "$OUT.mp4"
# GIF: 팔레트를 먼저 뽑아 색 손실을 줄임 (가로 844px)
ffmpeg -y -loglevel error -framerate "$FPS" -i "$DIR/f%04d.png" -vf "scale=844:-1:flags=lanczos,palettegen=stats_mode=diff" /tmp/_pal.png
ffmpeg -y -loglevel error -framerate "$FPS" -i "$DIR/f%04d.png" -i /tmp/_pal.png -lavfi "scale=844:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=sierra2_4a" "$OUT.gif"
echo "만듦: $OUT.mp4 $OUT.gif"
