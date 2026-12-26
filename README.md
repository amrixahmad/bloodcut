# Bloodcut

Turns a folder of HTML scenes into an MP4, written in [Blood](https://github.com/anomalyco/blood). It reads
[HyperFrames](https://github.com/heygen-com/hyperframes)-style projects, animates them with GSAP, and draws them with
[Blood Browser](https://github.com/context-dot-dev/blood-browser) instead of Chrome. It makes the MP4 itself: the H.264,
AAC and MP4 code is in this repo, so there's no FFmpeg step.

![Two frames of the demo](demo/frames.png)

**Status: experimental.** Built over a holiday for one team's narrated short videos and tested on 16 of them, on x86-64
Linux only. Expect rough edges elsewhere.

## Is it for you?

Good for text, shapes, images, captions and a voiceover, 10 seconds to a minute or so. Not for filmed or grainy footage,
WebGL or canvas, transparent video, or CSS `@keyframes`.

One 10-second vertical video, on a 4-core server, timed once each:

| | Time | Peak memory | File |
| --- | --- | --- | --- |
| HyperFrames 0.10.58 | 27.8 s | 878 MB | 3.5 MB |
| Bloodcut | 5.4 s | 124 MB | 4.1 MB |

Much of that comes from drawing repeated frames only once, so videos that never stop moving gain less.

## Install

You need x86-64 Linux, [Blood](https://github.com/anomalyco/blood#install) 0.0.23,
[`blood-browser`](https://github.com/context-dot-dev/blood-browser) on your PATH, and `curl`.

```sh
git clone https://github.com/amrixahmad/bloodcut && cd bloodcut
scripts/get-gsap.sh
mkdir -p out && cd bloodcut
blood pkg fetch
blood build bloodcut.main --release -o ../out/bloodcut
cd ..
```

## Make a video

```sh
export BLOODCUT_HOME="$PWD/bloodcut"
out/bloodcut render "$PWD/demo" -o demo.mp4
```

| Command | Does |
| --- | --- |
| `bloodcut check DIR` | Lists what a viewer would notice: covered or overlapping text, text under the app's buttons, bare frames, missing images |
| `bloodcut render DIR -o FILE.mp4` | Checks, then renders. `--strict` refuses to render with findings |
| `bloodcut still DIR SECONDS FILE.png` | One frame |
| `bloodcut srt DIR FILE.srt` | Subtitles from `words.json` |

`DIR` has to be a full path. Project pages run as code in a young browser, so for projects you didn't write, use the
container: `docker build -t bloodcut .` once, then `scripts/sandbox.sh render DIR`. It has no internet and sees only the
folder your videos are in. It writes `DIR/renders/NAME.mp4`.

## A project

```
my-video/
  index.html        the root: size, length, frame rate, and when each scene starts
  compositions/     one HTML file per scene
  words.json        optional: when each word is spoken, [{"w": "Hello", "a": 0.2, "b": 0.5, "beat": "hook"}]
  assets/           images, fonts, voice
```

`demo/` is a small complete one. In a scene:

```html
<script>
  scene((tl) => {                                            // a paused GSAP timeline for this scene
    tl.from("#card", { scale: 0.6, duration: 0.3 }, word("Hello"));  // when the voice says it
    sfx("slap", word("Hello"));                              // slap, thud, marker, whoosh, tick or fall
  });
</script>
```

In `index.html`:

- `data-captions=""` on a scene div makes word-by-word captions. Text inside is extra CSS.
- `data-reuse="hook" data-from="0"` shows a scene again, for loops.
- `<audio src="assets/vo.wav" data-start="0" data-volume="1">` adds sound: 48 kHz, 16-bit WAV, mono or stereo.
- `<video src data-start data-media-start>` puts a silent clip in a scene. This one does need FFmpeg.

## Limits

- Files are about twice the size x264 makes at similar quality, and much bigger with grain. `QP` in
  `bloodcut/render.blood` sets quality: higher is smaller and rougher.
- H.264 is Constrained Baseline, one reference frame, no B-frames, CAVLC, no deblocking. AAC is LC at 192 kb/s.
- Whole-number frame rates only.
- Blood Browser doesn't match Chrome exactly, so check your frames. Known differences are handled in
  `bloodcut/runtime/runtime.js`.

## Is the encoder correct?

On 34 test frames, FFmpeg's decoder gave exactly the pixels the encoder expected. FFmpeg also played all 16 finished
videos without errors, with frame counts and loudness matching versions made with x264 and FFmpeg's AAC encoder.
`blood test` runs the unit tests.

## Licence

MIT, except two table files under the LGPL. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
Not connected to HyperFrames, GSAP, FFmpeg or the makers of Blood.
