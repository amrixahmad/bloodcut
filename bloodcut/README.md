# Inside Bloodcut

`main.blood` commands, `project.blood` builds one page from the scenes, `browser.blood` drives Blood Browser,
`render.blood` draws and compresses, `captions.blood` and `sound.blood` make captions and effects, `runtime/runtime.js` runs in the page.

`codec/` makes the MP4: `h264.blood` + `video.blood` (picture), `mix.blood` (WAV reading, mixing, peak limiter),
`aac.blood` (sound), `mp4.blood` (file). `try.blood` and `try_sound.blood` are test tools that compress loose files.

## New, compared with HyperFrames
- `scene((tl) => { ... })` registers the timeline under the scene's own id. Old scenes with a wrong id are fixed and noted.
- `word("Settings")` is when the voice says it, from `words.json`, in the scene's own time. A word it never says is an error.
- `data-captions=""` on a scene div makes the captions from `words.json` (text inside is extra CSS).
- `data-sounds="auto"` on the root gives every `kit.slap` and `kit.ink` its sound. `sfx("thud", 1.4)` adds others.
- `data-reuse="hook" data-from="0"` shows a scene again (loops), with no copied HTML.
- `<video src data-start data-media-start>` puts a clip, such as a Bloodshot shot, under the HTML. Its sound isn't used.
- Repeated frames are drawn once.
- Checks: safe zones, covered text, overlapping text, near-empty or lopsided frames, missing images, repeated ids.

## Left out
The Studio editor, block registry, cloud rendering, canvas/WebGL, transparent video, HDR, audio effects.
CSS `@keyframes` aren't seeked: animate with GSAP.

## Blood Browser quirks handled in `runtime/runtime.js`
- SVG `pathLength` is ignored, and `[pathLength]` selectors don't match it.
- The computed `transform` includes `rotate`/`translate`/`scale`, so GSAP applied them twice.
