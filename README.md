# pixel-spec

Narrated pixel-retro spec explainer videos, drawn entirely in code. A 3D object lit like a product photo floats over pixel-art backgrounds, with retro UI windows, big pixel numbers, exploded views with leader lines, a gauge, VS spec cards and a pixel hand cursor. The key word in every caption pops into an orange box the moment it's spoken.

It's a free Claude Code skill. No paid APIs, no API keys, no stock footage. Everything runs on your own computer: three.js builds each shot, headless Chromium renders it, Phonon (a small voice model) speaks the script, whisper.cpp times every word, and ffmpeg makes the MP4.

![12 shots from the example video](docs/strip.jpg)

Demo (46 s, made with this skill): "The 70-pound computer that helped land Apollo 11", https://youtube.com/shorts/kPQ42btJ1Pg

Write-up: [pixel-spec: a free Claude Code skill that makes retro pixel explainer videos in code](https://haiderfarooq.dev/blog/pixel-spec-retro-explainer-videos-in-code). How it works, what is new for pixel art, and what it still can't do.

A 10 second clip is in [docs/demo.mp4](docs/demo.mp4). The full example is in [examples/apollo](examples/apollo).

## What you get

- Vertical (1080x1920) and wide (1920x1080) video from the same piece
- Pixel-art backgrounds that stay crisp: a night sky with a pixel moon, sliding stripes, a blueprint grid, cream graph paper, solid panels, a pixel moon surface
- Soft studio light for your 3D hero: key, rim and fill lights that follow the camera, clean reflections, a soft shadow on the background
- Retro UI: windows with a title bar and an X, live numbers, bars, an oscilloscope trace, a job list, counting pixel numbers, tags, typed titles and terminal lines, leader-line labels from 3D points, a gauge, VS cards, a clicking pixel hand
- Word-timed captions burned in, plus an SRT file for YouTube
- An original chiptune bed and small UI blips, synthesized at render time (no samples) and mixed under the voice at about -14 LUFS
- A check step that catches captions and UI outside the Shorts safe zone, overlapping UI, and frames that don't render the same twice

## Install

```
git clone https://github.com/haiderfarooq3/pixel-spec ~/.claude/skills/pixel-spec
cd ~/.claude/skills/pixel-spec
npm install
npx playwright install chromium
node bin/pixel-spec.mjs voice --setup
```

The last line installs the narrator, Phonon, once (free, about 100 MB with its model; it needs Python 3.9 or newer). Then get:

- whisper.cpp: `whisper-cli` on your PATH (or `WHISPER_CLI`) and `ggml-base.en.bin` in `~/.cache/whisper/` (or `WHISPER_MODEL`)
- ffmpeg on your PATH
- Optional, for the older Kokoro voices and lines that aren't in English: `pip install kokoro-onnx soundfile`, and `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the [kokoro-onnx releases](https://github.com/thewh1teagle/kokoro-onnx/releases) into `~/.cache/kokoro/models/` and `~/.cache/kokoro/voices/` (or set `KOKORO_DIR`)

Check it all with:

```
node ~/.claude/skills/pixel-spec/bin/pixel-spec.mjs doctor
```

## Use

In Claude Code, ask for it: "make a pixel-spec short about the first pocket calculator". Or by hand:

```
PS="node ~/.claude/skills/pixel-spec/bin/pixel-spec.mjs"
$PS new pieces/calc                      # copies a 3-shot starter (or --from apollo for the full example)
# edit pieces/calc/voice/script.json, then:
$PS voice pieces/calc                    # Phonon voice + whisper.cpp word times
# write pieces/calc/story.js (one scene per line), then:
$PS still pieces/calc shots sheet.png --scale 0.2 --cols 7
$PS check pieces/calc
$PS export pieces/calc calc.mp4                    # 9:16
$PS export pieces/calc calc-wide.mp4 --format 16:9
```

A scene is a few lines of JavaScript:

```js
scenes.ram = (S) => { // "Its working memory held just 2,048 words."
  S.bg('grid', { major: 4 });                        // pixel blueprint grid
  S.studio({ shadow: 'wall' });                      // soft key, rim and fill light
  const agc = agcModel(S, { open: true });           // your own model, built from primitives
  S.add(agc.root, { rot: [0, -24, 0] });
  S.explode([{ obj: agc.lid, by: [0, 1.35, 0] }, { obj: agc.erasable, by: [0, 0.95, 0.45] }], { at: 0.1 });
  S.cam.orbit({ from: 14, to: -6, radius: 9.4, height: 3 }).shift(0, 0.06);
  S.label(agc.erasable, 'ERASABLE', { sub: '2,048 words', x: 0.07, y: 0.29, at: '2,048' });
  S.count(2048, { label: 'WORDS OF RAM', x: 0.5, y: 0.165, at: '2,048' });
};
```

See [SKILL.md](SKILL.md) for the whole kit and [examples/apollo/story.js](examples/apollo/story.js) for a complete 12-shot piece with its sources.

## The voice

The narrator is [Phonon](https://huggingface.co/gradium/phonon-31m-en), a small open voice model that runs on your own CPU. It reads English only. The model and its voices are Apache 2.0, so you can use them in paid work too.

- `Miles` (the default here): drops low and comes back up. For stories, twists, how things work
- `Preston`: low, steady, clear. For facts, numbers, news, documentary
- `Juniper`: a warm woman's voice. For gentle and personal stories
- `Sterling`: a showman. For old newsreels, ads
- `Micah`: bright and quick. For light, funny videos

Pick one with `--voice Preston`, or put `"voice": "Preston"` at the top of `voice/script.json`. The older Kokoro voices still work: name one (`--voice am_michael`) or add `--engine kokoro`. A script that already names a Kokoro voice keeps it. A line that isn't in English goes to Kokoro too, which reads it with English sounds.

## Tested on

- Windows 11, Intel Iris Xe, Node 24 and 26: 18 to 25 ms a frame on the GPU (ANGLE/D3D11, 3 workers). The 46 s example exports in 45 to 50 seconds per format, a shot sheet of all 12 shots renders in about 3 seconds, and check takes about 5 seconds.
- macOS: Chromium uses Metal. Headless WebGL may fall back to software rendering, which is correct but slower. `doctor` tells you which one you got.
- For the Kokoro voices on Windows: if `python` doesn't have kokoro-onnx, point `KOKORO_PY` at one that does.

## License

MIT. See [NOTICE.md](NOTICE.md) for the open source pieces it uses and the bundled fonts (all SIL Open Font License).

Want one made for your product or channel instead? [Pick a style and say what it's for](https://haiderfarooq.dev/content?style=pixel-spec#start). Or ask for [a style of your own](https://haiderfarooq.dev/content?style=own#start), as finished videos or as a skill like this one.
