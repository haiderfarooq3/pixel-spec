// pixel-spec core: seeded randomness, easing, clean studio materials, cached geometry, canvas textures.
// Everything here is deterministic: no Math.random(), no clocks.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---------- seeded randomness ----------
export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function RNG(...seed) {
  let a = hashStr(seed.join('|')) || 1;
  const f = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { f, r: (lo, hi) => lo + (hi - lo) * f(), i: (lo, hi) => Math.floor(lo + (hi - lo + 1) * f()), pick: (arr) => arr[Math.floor(f() * arr.length)], sign: () => (f() < 0.5 ? -1 : 1) };
}

// ---------- easing / time ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
export const EASE = {
  linear: (k) => clamp(k),
  in: (k) => { k = clamp(k); return k * k * k; },
  out: (k) => { k = clamp(k); return 1 - Math.pow(1 - k, 3); },
  inOut: (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; },
  smooth,
  back: (k) => { k = clamp(k); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); },
  // stepped: snaps an ease to n steps, for a retro, frame-skipping feel
  steps: (k, n = 5, e = (x) => x) => e(Math.floor(clamp(k) * n) / n),
};
export const ev = (t, t0, d) => clamp((t - t0) / Math.max(1e-6, d));
export const v3 = (a) => (a instanceof THREE.Vector3 ? a.clone() : new THREE.Vector3(a[0] || 0, a[1] || 0, a[2] || 0));
export const DEG = Math.PI / 180;

// ---------- colour helpers ----------
export function shade(hex, k) { // k < 0 darker, k > 0 lighter (in sRGB space)
  const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl, THREE.SRGBColorSpace);
  return new THREE.Color().setHSL(hsl.h, hsl.s, clamp(hsl.l + k), THREE.SRGBColorSpace);
}
export const css = (c) => '#' + new THREE.Color(c).getHexString(THREE.SRGBColorSpace);

// ---------- studio materials ----------
// three.js sorts opaque draws by material id, so materials are created fresh per shot (in the same order every time),
// otherwise frames would depend on what was rendered before. runtime.js calls resetMaterials() on every shot build.
const MATS = new Map();
export function resetMaterials() { for (const m of MATS.values()) m.dispose(); MATS.clear(); }
export const PRESETS = {
  plastic: { roughness: 0.42, metalness: 0 },
  matte: { roughness: 0.78, metalness: 0 },
  soft: { roughness: 0.6, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.5 },
  gloss: { roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 },
  metal: { roughness: 0.28, metalness: 1 },
  brushed: { roughness: 0.42, metalness: 0.9 },
  gold: { roughness: 0.34, metalness: 0.85 },
  rubber: { roughness: 0.92, metalness: 0 },
  glass: { roughness: 0.05, metalness: 0, opacity: 0.35, transparent: true },
};
// mat(colour, preset | { preset, roughness, metalness, map, emissive, emissiveIntensity, opacity, side })
export function mat(color = '#ffffff', spec = 'plastic') {
  const o = typeof spec === 'string' ? { preset: spec } : spec;
  const p = { ...(PRESETS[o.preset || 'plastic'] || PRESETS.plastic), ...o };
  const key = o.map || o.emissiveMap || o.side ? null : `${css(color)}|${JSON.stringify(p)}`;
  if (key && MATS.has(key)) return MATS.get(key);
  const phys = p.clearcoat != null;
  const m = new (phys ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color: new THREE.Color(color), roughness: p.roughness, metalness: p.metalness, map: p.map || null });
  if (phys) { m.clearcoat = p.clearcoat; m.clearcoatRoughness = p.clearcoatRoughness ?? 0.2; }
  if (p.emissive) { m.emissive = new THREE.Color(p.emissive); m.emissiveIntensity = p.emissiveIntensity ?? 1; }
  if (p.emissiveMap) { m.emissiveMap = p.emissiveMap; m.emissive = new THREE.Color('#ffffff'); m.emissiveIntensity = p.emissiveIntensity ?? 1; }
  if (p.opacity != null || p.transparent) { m.transparent = true; m.opacity = p.opacity ?? 1; m.depthWrite = (p.opacity ?? 1) > 0.95; }
  if (p.side) m.side = p.side;
  if (p.envMapIntensity != null) m.envMapIntensity = p.envMapIntensity;
  MATS.set(key || Symbol('m'), m);
  return m;
}
// unlit (glows, screens, leader dots)
export function flat(color, opts = {}) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color), map: opts.map || null, transparent: opts.opacity != null || !!opts.transparent, opacity: opts.opacity ?? 1, depthWrite: opts.depthWrite ?? true, side: opts.side || THREE.FrontSide, toneMapped: opts.toneMapped ?? false });
  MATS.set(Symbol('f'), m); return m;
}

// ---------- geometry helpers (cached) ----------
const GEO = new Map();
const g = (key, make) => { if (!GEO.has(key)) GEO.set(key, make()); return GEO.get(key); };
export const geo = {
  sphere: (r = 1, ws = 32, hs = 20) => g(`s${r}|${ws}|${hs}`, () => new THREE.SphereGeometry(r, ws, hs)),
  capsule: (r, len, cs = 8, rs = 20) => g(`c${r}|${len}|${cs}|${rs}`, () => new THREE.CapsuleGeometry(r, len, cs, rs)),
  box: (w, h, d) => g(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)),
  rbox: (w, h, d, r = 0.03, seg = 4) => g(`rb${w}|${h}|${d}|${r}|${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01))),
  cyl: (rt, rb, h, rs = 32, open = false) => g(`cy${rt}|${rb}|${h}|${rs}|${open}`, () => new THREE.CylinderGeometry(rt, rb, h, rs, 1, open)),
  cone: (r, h, rs = 32) => g(`co${r}|${h}|${rs}`, () => new THREE.ConeGeometry(r, h, rs)),
  torus: (r, tube, rs = 16, ts = 40, arc = Math.PI * 2) => g(`to${r}|${tube}|${rs}|${ts}|${arc}`, () => new THREE.TorusGeometry(r, tube, rs, ts, arc)),
  plane: (w, h, sx = 1, sy = 1) => g(`pl${w}|${h}|${sx}|${sy}`, () => new THREE.PlaneGeometry(w, h, sx, sy)),
  ico: (r, d = 0) => g(`ic${r}|${d}`, () => new THREE.IcosahedronGeometry(r, d)),
};
// a mesh with shadows on
export function mesh(geometry, material, opts = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = opts.cast ?? true; m.receiveShadow = opts.receive ?? true;
  if (opts.at) m.position.set(...opts.at);
  if (opts.rot) m.rotation.set(...opts.rot);
  if (opts.scale != null) { if (Array.isArray(opts.scale)) m.scale.set(...opts.scale); else m.scale.setScalar(opts.scale); }
  return m;
}
export function group(parent, at) { const gr = new THREE.Group(); if (at) gr.position.set(...at); if (parent) parent.add(gr); return gr; }

// ---------- canvas textures (seeded, cached by key) ----------
const TEX = new Map();
export function canvasTex(key, w, h, draw, { repeat = [1, 1], srgb = true, nearest = false } = {}) {
  const k = `${key}|${repeat}|${w}x${h}`;
  if (TEX.has(k)) return TEX.get(k);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
  if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  TEX.set(k, t); return t;
}
// a texture you redraw every frame (screens, displays): live.update(t) repaints it; draw(ctx, w, h, t)
export function liveTex(w, h, draw, { nearest = false } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  if (nearest) { tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; }
  let last = null;
  const live = { tex, canvas: cv, update(t) { if (t === last) return; last = t; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); draw(x, w, h, t); tex.needsUpdate = true; } };
  live.update(0);
  return live;
}
export { THREE };
