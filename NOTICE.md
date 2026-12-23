# Notices

pixel-spec is MIT licensed (see LICENSE). It uses, but does not include, these open source projects:

- three.js (MIT), installed by `npm install`. The renderer uses its `RoomEnvironment` and `RoundedBoxGeometry` add-ons.
- Playwright (Apache-2.0), installed by `npm install`, drives headless Chromium.
- Phonon, installed separately, for the voice: the `phonon-31m-en` model and its voices by Gradium (Apache-2.0, https://huggingface.co/gradium/phonon-31m-en and https://huggingface.co/gradium/phonon-voices) and the `ptts` package that runs them (MIT or Apache-2.0, https://github.com/gradium-ai/xn-ptts). Only this English 31m model: Gradium's other sizes are CC BY-NC.
- Kokoro (kokoro-onnx, MIT; Kokoro-82M weights, Apache-2.0), installed separately, optional, for the older voices and lines that aren't in English.
- whisper.cpp (MIT), installed separately, for word timing.
- ffmpeg (LGPL/GPL builds), installed separately, for encoding.

Bundled fonts, all under the SIL Open Font License 1.1 (https://openfontlicense.org), each with its license file in `engine/fonts/`:

- `Montserrat-ExtraBold.ttf`: Montserrat by Julieta Ulanovsky and contributors (`Montserrat-OFL.txt`). Used for captions.
- `PressStart2P-Regular.ttf`: Press Start 2P by The Press Start 2P Project Authors (`PressStart2P-OFL.txt`). Used for big pixel numbers and titles.
- `Silkscreen-Bold.ttf`: Silkscreen by The Silkscreen Project Authors (`Silkscreen-OFL.txt`). Used for labels and window titles.
- `VT323-Regular.ttf`: VT323 by The VT323 Project Authors (`VT323-OFL.txt`). Used for terminal lines and window rows.

Code from Haider Farooq's other skills (MIT):

- `tools/render.mjs`, `tools/server.mjs`, `tools/align.mjs`, `bin/pixel-spec.mjs` and parts of `engine/runtime.js` come from cel-story (https://github.com/haiderfarooq3/cel-story).
- `tools/voice.mjs` and `tools/kokoro_lines.py` come from paper-reel (https://github.com/haiderfarooq3/paper-reel). `tools/voice.mjs` was itself adapted from the MIT-licensed animate skill by cth9191 (https://github.com/cth9191/animate), Copyright (c) 2026 cth9191.

The example's facts come from the sources listed at the top of `examples/apollo/story.js`. No footage, images or music from anyone else are used: every frame is built in code, the models are our own simple versions, and the music is synthesized at render time.
