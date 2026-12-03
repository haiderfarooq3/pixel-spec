// pixel-spec runtime: loads the piece (piece.json, voice.json, story.js), cuts it into shots on the voice lines,
// builds each shot (a soft-lit 3D hero, a pixel-art background, retro UI) and renders any frame on demand.
// Deterministic: a frame depends only on t. Exposes window.TIMELINE, renderFrame, renderAudioWav, captionsSrt, textBoxes.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as core from './kit/core.js';
import * as hero from './kit/hero.js';
import * as pixel from './kit/pixel.js';
import * as ui from './kit/ui.js';
import { buildChunks, makeOverlay, srtFromVoice, norm } from './kit/overlay.js';
import { renderScore } from './kit/audio.js';

const { RNG, EASE, clamp, lerp, v3, DEG } = core;
const QS = new URLSearchParams(location.search);
const get = async (u) => { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); };
const PIECE = await get('/piece/piece.json');
let VOICE = null; try { VOICE = await get('/piece/voice.json'); } catch { VOICE = null; }
const SCRIPT = await get('/piece/voice/script.json').catch(() => ({ lines: [] }));
const FORMAT = QS.get('format') || (PIECE.formats || ['9:16'])[0];
const [W, H] = FORMAT === '16:9' ? [1920, 1080] : FORMAT === '1:1' ? [1080, 1080] : [1080, 1920];
const WIDE = W > H, FPS = PIECE.fps || 30, U = Math.min(W, H) / 100;

// fonts (OFL, bundled): captions, big pixel numbers, pixel labels, terminal text
for (const [fam, file] of [['PSCap', 'Montserrat-ExtraBold.ttf'], ['PSPixel', 'PressStart2P-Regular.ttf'], ['PSLabel', 'Silkscreen-Bold.ttf'], ['PSTerm', 'VT323-Regular.ttf']]) {
  try { const f = new FontFace(fam, `url(/engine/fonts/${file})`); await f.load(); document.fonts.add(f); } catch (e) { console.warn('font', fam, e.message); }
}

// timeline: one shot per voice line (cut a hair before the line starts), plus optional word splits
if (!VOICE) { // no voice yet: estimate from the script so scenes can be blocked out
  let t = 0.3; const lines = [];
  for (const L of SCRIPT.lines) { const words = L.text.split(/\s+/).filter(Boolean), d = words.length / 3.2; lines.push({ id: L.id, text: L.text, t0: t, t1: t + d, words: words.map((w, i) => ({ w, t0: t + (i * d) / words.length, t1: t + ((i + 1) * d) / words.length })) }); t += d + (L.after ?? 0.3); }
  VOICE = { duration: t + 0.6, lines, estimated: true };
}
const DURATION = PIECE.duration || VOICE.duration;
const FRAMES = Math.ceil(DURATION * FPS);
const PIX = { THREE, scenes: {}, splits: [], core, hero, pixel, ui, piece: PIECE, voice: VOICE, format: FORMAT, W, H, u: U, wide: WIDE };
PIX.split = (line, word, n = 1, key) => PIX.splits.push({ line, word, n, key });
window.PIX = PIX;
await import('/piece/story.js');

const LEAD = PIECE.cutLead ?? 0.06;
const cuts = VOICE.lines.map((L, i) => ({ key: L.id, t: i === 0 ? 0 : Math.max(0, L.t0 - LEAD), line: L }));
for (const sp of PIX.splits) {
  const L = VOICE.lines.find((l) => l.id === sp.line); if (!L) { console.warn('split: no line', sp.line); continue; }
  let seen = 0; const w = L.words.find((x) => norm(x.w) === norm(sp.word) && ++seen === sp.n);
  if (!w) { console.warn('split: word not found', sp.line, sp.word); continue; }
  cuts.push({ key: sp.key, t: Math.max(0, w.t0 - 0.05), line: L });
}
cuts.sort((a, b) => a.t - b.t);
const SHOTS = cuts.map((c, i) => ({ ...c, t0: c.t, t1: i + 1 < cuts.length ? cuts[i + 1].t : DURATION, index: i }));
const KEYS = Object.fromEntries(SCRIPT.lines.map((L) => [L.id, L.keys || []]));
const CHUNKS = buildChunks(VOICE, PIECE.captions || {}, KEYS);

// renderer: transparent, so the pixel background shows through; soft studio light from a room environment
const glCanvas = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = PIECE.exposure ?? 1.0;
const pmrem = new THREE.PMREMGenerator(renderer);
const ENV = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; pmrem.dispose();
const out = document.getElementById('c'); out.width = W; out.height = H; out.style.width = `${Math.min(W, 540 * W / H)}px`;
const ctx = out.getContext('2d');
const OVER = makeOverlay(W, H, PIECE);
const camera = new THREE.PerspectiveCamera(32, W / H, 0.05, 300);
const E = { W, H, u: U, wide: WIDE, project(p) { const v = p && p.isObject3D ? p.getWorldPosition(new THREE.Vector3()) : typeof p === 'function' ? v3(p()) : v3(p); v.project(camera); return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, z: v.z }; } };

// ---------- camera ----------
function makeCam(S) {
  let fn = () => ({ pos: v3([0, 0.4, 7]), look: v3([0, 0, 0]), fov: 32 });
  let shake = 0, roll = 0, shift = null;
  const ez = (o) => (o.ease ? EASE[o.ease] : EASE.inOut);
  const span = (o, t) => { const t0 = S.time(o.t0 ?? 0), t1 = o.t1 != null ? S.time(o.t1) : S.dur; return ez(o)((t - t0) / Math.max(1e-3, t1 - t0)); };
  const C = {
    set(o) { const p = v3(o.pos), l = v3(o.look || [0, 0, 0]), f = o.fov ?? 32; fn = () => ({ pos: p.clone(), look: l.clone(), fov: f }); return C; },
    move(o) { const a = o.from, b = o.to; fn = (t) => { const k = span(o, t); return { pos: v3(a.pos).lerp(v3(b.pos), k), look: v3(a.look || [0, 0, 0]).lerp(v3(b.look || a.look || [0, 0, 0]), k), fov: lerp(a.fov ?? 32, b.fov ?? a.fov ?? 32, k) }; }; return C; },
    // orbit around a centre: angles in degrees (0 = in front, +z), radius and height can ease too
    orbit(o) { const c = v3(o.center || [0, 0, 0]); fn = (t) => { const k = span({ ease: 'inOut', ...o }, t), a = lerp(o.from ?? -20, o.to ?? 20, k) * DEG, r = lerp(o.radius ?? 6, o.radiusTo ?? o.radius ?? 6, k), h = lerp(o.height ?? 0.6, o.heightTo ?? o.height ?? 0.6, k); return { pos: c.clone().add(new THREE.Vector3(Math.sin(a) * r, h, Math.cos(a) * r)), look: c.clone().add(v3(o.look || [0, 0, 0])), fov: o.fov ?? 32 }; }; return C; },
    // push in (or pull out) on a point along a fixed direction
    push(o) { const look = v3(o.look || [0, 0, 0]), dir = v3(o.dir || [0, 0.12, 1]).normalize(); fn = (t) => { const k = span({ ease: 'out', ...o }, t), d = lerp(o.from ?? 7, o.to ?? 6, k); return { pos: look.clone().addScaledVector(dir, d), look: look.clone(), fov: o.fov ?? 32 }; }; return C; },
    fn(f) { fn = f; return C; },
    // move the subject on screen without turning the camera: [dx, dy] as fractions of the frame (+y = down)
    shift(dx = 0, dy = 0) { shift = [dx, dy]; return C; },
    shake(a = 0.02) { shake = a; return C; },
    roll(r = 0) { roll = r * DEG; return C; },
    get: (t) => { const c = fn(t); if (shake) { const R = (k) => Math.sin(t * (17.3 + k)) * 0.6 + Math.sin(t * (9.1 + k * 2)) * 0.4; c.pos.add(new THREE.Vector3(R(0), R(1), R(2)).multiplyScalar(shake)); } c.roll = roll; c.shift = shift; return c; },
  };
  return C;
}

// ---------- the per-shot API handed to scenes ----------
function makeS(scene, shot) {
  const S = { THREE, scene, camera, key: shot.key, t0: shot.t0, t1: shot.t1, dur: shot.t1 - shot.t0, line: shot.line, index: shot.index, format: FORMAT, wide: WIDE, W, H, u: U, updaters: [], lateUpdaters: [], ui: [], sfxList: [], rng: RNG('shot', shot.key, shot.index), core, hero, pixel, C: ui.C };
  S.every = (fn) => { S.updaters.push(fn); return S; };
  S.late = (fn) => { S.lateUpdaters.push(fn); return S; }; // runs after the camera is placed (things that follow the camera)
  // local time of the nth occurrence of a word in this shot's line (falls back to 0)
  S.at = (word, n = 1) => { let seen = 0; const w = shot.line.words.find((x) => norm(x.w) === norm(word) && ++seen === n); if (!w) { console.warn(`S.at: "${word}" not in line ${shot.line.id}`); return 0; } return Math.max(0, w.t0 - shot.t0); };
  S.time = (v) => (typeof v === 'string' ? S.at(v) : v ?? 0);
  S.bg = (kind, o = {}) => { S.bgPainter = pixel.background(kind, o, W, H); return S; };
  S.studio = (o = {}) => hero.studio(S, o);
  S.float = (obj, o) => hero.float(S, obj, o);
  S.explode = (parts, o = {}) => hero.explode(S, parts, { ...o, at: S.time(o.at ?? 0) });
  S.add = (obj, o = {}) => { if (o.at) obj.position.set(...o.at); if (o.rot) obj.rotation.set(...o.rot.map((d) => d * DEG)); if (o.scale != null) obj.scale.setScalar(o.scale); scene.add(obj); if (obj.userData.update) S.every((t) => obj.userData.update(t)); return obj; };
  S.cam = makeCam(S);
  // retro UI: every element takes { at: word | seconds, until: word | seconds }
  const addUI = (el, o = {}, sfx) => { el.t0 = S.time(o.at ?? 0.05); el.t1 = o.until != null ? S.time(o.until) : S.dur + 1; S.ui.push(el); if (sfx && PIECE.sfx !== false && o.sfx !== false) S.sfx(o.sfx || sfx, el.t0); return el; };
  S.win = (o) => addUI(ui.win(E, o), o, 'pop');
  S.big = (text, o = {}) => addUI(ui.big(E, { ...o, text }), o, 'blip');
  S.count = (to, o = {}) => addUI(ui.big(E, { ...o, count: [o.from ?? 0, to] }), o, 'blip');
  S.tag = (text, o = {}) => addUI(ui.tag(E, { ...o, text }), o, 'blip');
  S.title = (lines, o = {}) => addUI(ui.title(E, { ...o, lines }), o, 'type');
  S.term = (text, o = {}) => addUI(ui.term(E, { ...o, text }), o, 'type');
  S.label = (target, text, o = {}) => addUI(ui.label(E, { ...o, target, text }), o, null);
  S.gauge = (o) => addUI(ui.gauge(E, o), o, null);
  S.vs = (o = {}) => addUI(ui.vs(E, o), o, 'pop');
  S.flash = (o = {}) => addUI(ui.flash(E, o), o, null);
  S.cursor = (keys, o = {}) => { const ks = keys.map((k) => ({ ...k, t: S.time(k.t) })); addUI(ui.cursor(E, { ...o, keys: ks }), { ...o, at: Math.max(0, ks[0].t - (o.lead ?? 0.25)) }); for (const k of ks) if (k.click && PIECE.sfx !== false) S.sfx('click', k.t); return S; };
  S.draw = (fn, o = {}) => addUI({ kind: 'draw', text: 'draw', layer: o.layer || 'front', rect: () => null, draw: (x, t) => fn(x, t, E) }, o, null);
  S.sfx = (name, at) => { S.sfxList.push({ name, t: S.time(at) }); return S; };
  S.project = (p) => E.project(p);
  return S;
}
function defaultScene(S) {
  S.bg('grid'); S.studio();
  const box = core.mesh(core.geo.rbox(1.2, 1.2, 1.2, 0.12), core.mat(ui.C.orange, 'soft')); S.add(box); S.float(box, { spin: 0.6 });
  S.cam.set({ pos: [0, 0.6, 7], look: [0, 0, 0] });
}

let CUR = null;
function shotAt(t) { let i = SHOTS.length - 1; while (i > 0 && SHOTS[i].t0 > t) i--; return SHOTS[i]; }
function build(shot) {
  if (CUR && CUR.shot === shot) return CUR;
  core.resetMaterials();
  const scene = new THREE.Scene(); scene.environment = ENV;
  const S = makeS(scene, shot);
  const fn = PIX.scenes[shot.key];
  if (!fn) console.warn(`no scene for "${shot.key}", using a default`);
  (fn || defaultScene)(S);
  if (!S.bgPainter) S.bg('space');
  if (!S.lit) hero.studio(S, {});
  CUR = { shot, scene, S };
  return CUR;
}
const drawEl = (el, lt) => { if (lt < el.t0 || lt >= el.t1) return; ctx.save(); el.draw(ctx, lt); ctx.restore(); };
function renderFrame(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const { shot, scene, S } = build(shotAt(t));
  const lt = t - shot.t0;
  for (const f of S.updaters) f(lt, lt / S.dur);
  const c = S.cam.get(lt);
  camera.fov = c.fov; camera.aspect = W / H;
  if (c.shift) camera.setViewOffset(W, H, -c.shift[0] * W, -c.shift[1] * H, W, H); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  camera.position.copy(c.pos); camera.up.set(0, 1, 0); camera.lookAt(c.look); if (c.roll) camera.rotateZ(c.roll);
  camera.updateMatrixWorld();
  for (const f of S.lateUpdaters) f(lt, lt / S.dur);
  renderer.render(scene, camera);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
  S.bgPainter.draw(ctx, lt);
  for (const el of S.ui) if (el.layer === 'back') drawEl(el, lt);
  ctx.imageSmoothingEnabled = true; ctx.drawImage(glCanvas, 0, 0, W, H);
  for (const el of S.ui) if (el.layer !== 'back') drawEl(el, lt);
  OVER.finish(ctx);
  OVER.captions(ctx, t, CHUNKS);
  return true;
}
window.renderFrame = renderFrame;
// audio: the chiptune bed plus every sfx cue the shots asked for
window.renderAudioWav = async () => {
  if (PIECE.music === false) return null;
  const events = [];
  for (const sh of SHOTS) { const { S } = build(sh); for (const e of S.sfxList) events.push({ name: e.name, t: sh.t0 + e.t }); }
  return renderScore(DURATION, PIECE.music || {}, events);
};
window.captionsSrt = () => srtFromVoice(VOICE);
window.TIMELINE = { fps: FPS, frames: FRAMES, width: W, height: H, gpu: true, duration: DURATION, shots: SHOTS.map((s) => ({ key: s.key, t0: +s.t0.toFixed(3), t1: +s.t1.toFixed(3), hasScene: !!PIX.scenes[s.key] })), estimated: !!VOICE.estimated, chunks: CHUNKS.length };
// text boxes for the check step: the caption plus every UI element on screen at time t
window.textBoxes = (t) => {
  const { shot, S } = build(shotAt(t)), lt = t - shot.t0, boxes = [];
  const ch = CHUNKS.find((c) => t >= c.t0 - 0.03 && t < c.hide);
  if (ch && PIECE.captions !== false) boxes.push({ kind: 'caption', ...OVER.box(ctx, ch) });
  for (const el of S.ui) { const r = el.rect && el.rect(ctx, lt); if (r) boxes.push({ kind: el.kind, text: el.text, group: el.group || null, free: !!el.free, x: r.x, y: r.y, w: r.w, h: r.h }); }
  return boxes;
};
// live preview in a normal browser tab: ?t=3.2 freezes a frame, otherwise it plays (no audio)
if (!QS.has('export')) {
  if (QS.has('t')) renderFrame(parseFloat(QS.get('t')));
  else { const start = performance.now(); const tick = () => { renderFrame(((performance.now() - start) / 1000) % DURATION); requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
}
window.READY = true;
