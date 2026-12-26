# Third-party notices

Bloodcut's own code is under the MIT licence in `LICENSE`. These parts are not:

- **FFmpeg code tables.** `bloodcut/codec/h264tab.blood` and `bloodcut/codec/aactab.blood` hold the code tables of the
  H.264 and AAC standards, converted from `h264_cavlc.c`, `h264data.c` and `aactab.c` in FFmpeg n7.1. Those files are
  copyright their FFmpeg authors and under the LGPL, version 2.1 or later (`LICENSES/LGPL-2.1.txt`), so treat these two
  files the same way.
- **GSAP** is not included. `scripts/get-gsap.sh` downloads it. It has its own
  [licence](https://gsap.com/standard-license), which you accept by using it.
- **HyperFrames** (Apache 2.0). Bloodcut reads the same project format and copies its ideas, not its code.

H.264 and AAC are covered by patents in some countries. The MIT licence doesn't grant any rights to them.
