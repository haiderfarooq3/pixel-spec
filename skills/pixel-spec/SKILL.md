---
name: "pixel-spec"
description: "Make a narrated pixel-retro spec explainer video: a soft-lit 3D hero object over pixel-art backgrounds (night sky with a pixel moon, sliding stripes, blueprint grid, solid panels, a moon surface), retro UI windows with live numbers, big pixel numbers, exploded views with leader-line labels, a gauge, VS spec cards, a pixel hand cursor, a typed terminal line, and bold captions with the key word in an orange box. Free and local: three.js in headless Chromium, Phonon or Kokoro voice, whisper.cpp word timing, ffmpeg. 9:16 and 16:9 from the same piece. Use when the user asks for a gadget or tech spec explainer, a 'how it works' short about a device or machine, a retro pixel-art tech video, or this pixel-spec style."
argument-hint: "[topic or object] [9:16 | 16:9]"
---

# pixel-spec

You make 30-60 s explainer videos about a thing: a gadget, a machine, a historic computer. Every shot puts one 3D hero object, lit like a product photo, in front of a pixel-art background, with retro UI around it: a window with a title bar and an X, a big pixel number that counts up, labels with leader lines, a gauge, two spec cards with VS between them, a pixel hand that clicks. The voice is the clock. Each spoken line is one shot, and the captions put the key word in an orange box the moment it is said.

Everything runs through `bin/pixel-spec.mjs` in this skill folder. Call it `PS="node <this skill dir>/bin/pixel-spec.mjs"`. Pieces live in the user's project, e.g. `<project>/pieces/<name>/`.

## 0. Setup check
`$PS doctor` checks Node, ffmpeg, Playwright + Chromium, three.js, whisper-cli + model, the narrator and whether WebGL runs on the GPU. It prints the fix for anything missing. No Phonon yet? `$PS voice --setup` installs it once (free, Python 3.9 or newer). The older Kokoro voices are optional: set `KOKORO_PY` to a Python that has `kokoro-onnx` and `soundfile` if `python` on PATH doesn't.

## 1. Script (facts first)
- 10-14 lines for a 40-55 s Short (about 3 words a second). Put a number or a surprise in line one.
- Check every claim against two reliable sources (an encyclopedia plus a museum, agency, university or major publication). Keep the source list as a comment at the top of `story.js`. When sources disagree, cut the claim or use the safer number.
- Numbers: digits in `text` (they show in the captions), the spoken form in `say` when the narrator would misread them: `{ "id": "ram", "text": "It held 2,048 words.", "say": "It held two thousand forty-eight words." }`.
- `keys` on a line lists the words that get the orange box: `"keys": ["2,048"]`. Without `keys`, words with digits get it.
- A line id can't be `voice`. Script file: `voice/script.json` = `{ "lead": 0.3, "tail": 1.2, "lines": [{ "id": "hook", "text": "...", "keys": [], "after": 0.25 }] }`.

## 2. Voice + timing
`$PS new <project>/pieces/<name>` copies the 3-shot starter (`--from apollo` copies the full worked example). Edit the script, then `$PS voice <piece> [--voice Miles] [--speed 1.15]`.
- The narrator writes one take per line, `voice.mjs` joins them, `align.mjs` times every word with whisper.cpp, one line at a time.
- Read the `align: N/M words heard` line (aim for 90%+). Reword anything misheard and redo just those lines with `--only id1,id2`.
- **The narrator** is Phonon, a small voice model that runs on the CPU and reads English only. The default here is `Miles` at speed 1.15: lively and clear for spec explainers. Others: `Preston` (low, steady, clear: facts, numbers, news, documentary), `Juniper` (a warm woman's voice: gentle and personal stories), `Sterling` (a showman: old newsreels, ads), `Micah` (bright and quick: light, funny videos). Pick one with `--voice`, or put `"voice": "Juniper"` at the top of script.json; a line can have its own `"voice"` and `"speed"`. Phonon reads a year the way people say it (1849 is "eighteen forty-nine"); for a count, write 1,849 with the comma.
- **One line again:** `--only id1` keeps the voice of the lines around it, and `--seed 2` gives another reading. Put `"seed": 2` on that line in script.json to keep that reading when the whole script is read again.
- **Kokoro** still reads when a script or `--voice` names a Kokoro voice (`am_michael`, `af_heart`, `bm_george` ...), with `--engine kokoro`, when a line isn't in English (Kokoro then reads it with English sounds), and when Phonon isn't installed.

## 3. Scenes
Write `story.js` in the piece folder: one `scenes.<line id> = (S) => { ... }` per line. Read `examples/apollo/story.js` first: it has 12 shots with two hand-built models (a computer box and a keypad unit), an exploded view, VS cards, a gauge, a clicking cursor and a pixel lander.

Every shot needs:
1. **A background:** `S.bg(kind, opts)`. Kinds: `space` (dithered night sky, blinking stars, `moon: { x, y, r, px }` or `false`), `stripes` (`a`, `b` colours, sliding), `grid` (blueprint, `major: 4`), `paper` (cream grid), `dark`, `panel` (`color`, `pulse`), `moonscape` (pixel moon surface with Earth). Pixel art is drawn small and scaled up with nearest neighbour, so it stays crisp.
2. **Light:** `S.studio({ shadow: 'wall' | 'floor' | false })`. Soft key, rim and fill lights follow the camera, a room environment gives clean reflections, and a shadow catcher puts a soft shadow on the background. Use `shadow: false` on night skies.
3. **A hero that moves:** build it from primitives with `core.mat(colour, preset)` (presets `plastic, matte, soft, gloss, metal, brushed, gold, rubber, glass`) and `core.geo` (`rbox, box, cyl, torus, sphere, capsule, cone, plane`). Screens use `core.liveTex(w, h, draw)` + `core.flat('#fff', { map })`. Then `S.float(obj, { spin })`, `S.explode(parts, { at, dur })` or your own `S.every((t) => ...)`.
4. **A moving camera:** `S.cam.push`, `.orbit`, `.move`, `.set` or `.fn(t => ...)`. Never a locked frame. `.shift(dx, dy)` moves the subject on screen without turning the camera (`dy` > 0 is down): use it to make room for the UI.
5. **UI on the spoken word:** every element takes `at` and `until` as a word (`'2,048'`) or seconds.
   - `S.win({ title: 'CLOCK.EXE', x, y, w, theme: 'cream'|'orange'|'dark'|'red', rows })`. Rows: `'text'`, `{ text, size, font, color }`, `{ parts: [{ text, color }] }`, `{ kv: [left, right] }`, `{ bar: 0..1, segs }`, `{ wave: (x, t) => -1..1 }`, `{ item, state: 'keep'|'drop', right }`, `{ gap }`. Any value can be a function of `t`.
   - `S.count(2048, { label, unit, x, y, size })` counts up; `S.big(text, o)` shows a fixed pixel number.
   - `S.tag('70 LB', { x, y, rot })`, `S.title(['DESIGNED AT', { text: 'MIT', invert: true }], { x, y })`, `S.term('typed line', { x, y })`, `S.vs({ x, y })`.
   - `S.label(object3D or [x,y,z], 'ROPE', { sub: 'programs', x, y })` draws a leader line from the 3D point to a label.
   - `S.gauge({ x, y, r, value: (t) => 0..1, zones, label })`, `S.cursor([{ t, at: [fx, fy] or object3D, click: true }])`, `S.flash({ at, color })`, `S.draw((ctx, t, E) => ...)` for anything else.
   - `x, y` are fractions of the frame. Sizes are in `u` = 1% of the short side, so they match in both formats.
6. **Fit both formats:** `S.wide` is true in 16:9. The example's `lay(S, tall, wide)` picks a value per format. Hero on one side, UI on the other works well in 16:9.

## 4. Check, then export
- `$PS still <piece> shots sheet.png --scale 0.2 --cols 7` renders the middle of every shot on one sheet. Look at it, then again with `--format 16:9`. Look for text running out of a window, a hero cut by the frame edge, UI on top of the hero, and empty frames.
- `$PS check <piece>` must say `text: PASS` and `deterministic: true`. It checks captions and every UI element (windows, numbers, tags, titles, labels, gauges) against the Shorts safe zone and for overlaps. Elements with the same `group` may touch (the VS cards use `group: 'vs'`).
- `$PS export <piece> out.mp4 [--format 16:9]` renders 1080x1920 (or 1920x1080) at 30 fps, H.264 + AAC at about -14 LUFS, writes `out.srt` from the word times, and deletes the frame cache.
- The music is a chiptune loop synthesized at render time, with small blips when windows and tags pop. You can't hear the mix: say so and ask the user to listen once.

## 5. Deliver
Give the MP4 and SRT paths, the shot sheet, the check numbers, the weakest shot, and the source list. Never post anywhere without the user's go-ahead.

## Gotchas
- three.js sorts draws by material, so `core.mat()` materials are made fresh per shot. Don't keep materials in module-level variables.
- Things that follow the camera belong in `S.late`, not `S.every`. The studio lights already do this.
- Use the seeded `core.RNG(...)` and the shot's `t`; never `Math.random()` or the clock. `check` verifies it.
- Pixel fonts look crisp at whole multiples: the kit rounds sizes for you. Keep window text short; a 37u wide card fits about 6 big digits.
- Don't copy a real product's design, logo, face or name, and don't copy a channel's fonts or music. Build your own simple version of the object.
