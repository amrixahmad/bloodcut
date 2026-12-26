#!/bin/sh
# Downloads GSAP 3.15.0, which has its own licence (https://gsap.com/standard-license), next to the runtime.
set -e
cd "$(dirname "$0")/../bloodcut/runtime"
curl -fsSL -o gsap.min.js.part https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js
echo "92bb9a96476f983d212a2bc4f54c889039c1696dd4461d40a736860938570fbb  gsap.min.js.part" | sha256sum -c - >/dev/null
mv gsap.min.js.part gsap.min.js
echo "GSAP is in place"
