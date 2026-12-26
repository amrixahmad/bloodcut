#!/bin/bash
# sandbox.sh check|render VIDEO_FOLDER : runs Bloodcut in a container with no internet that sees only the folder holding
# your videos (read-only). render writes VIDEO_FOLDER/renders/NAME.mp4.
# Needs out/bloodcut, and once: docker build -t bloodcut .
set -e
D=$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)
[ $# = 2 ] && { [ "$1" = check ] || [ "$1" = render ]; } || { echo "usage: sandbox.sh check|render VIDEO_FOLDER" >&2; exit 2; }
BB=${BLOOD_BROWSER:-$(command -v blood-browser)} || { echo "blood-browser isn't on PATH; set BLOOD_BROWSER to its file" >&2; exit 1; }
V=$(realpath "$2"); N=$(basename "$V"); mkdir -p "$V/renders"
O=(); [ "$1" = render ] && O=(-o "/renders/$N.mp4")
docker run --rm -i --network none --memory "${BLOODCUT_MEMORY:-2g}" --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -e BLOODCUT_HOME=/bloodcut -e BLOOD_BROWSER=/bb \
  -v "$D/bloodcut:/bloodcut:ro" -v "$D/out/bloodcut:/app:ro" -v "$BB:/bb:ro" \
  -v "$(dirname "$V"):/videos:ro" -v "$V/renders:/renders" "${BLOODCUT_IMAGE:-bloodcut}" /app "$1" "/videos/$N" "${O[@]}"
[ "$1" = render ] && chmod 644 "$V/renders/$N.mp4" || true
