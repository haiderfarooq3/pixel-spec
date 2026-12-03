// pixel-spec UI: retro windows, big pixel numbers, tags, titles, terminal lines, leader-line labels, a gauge,
// a VS badge, a pixel hand cursor and flashes. Drawn on the 2D canvas over the 3D frame, on whole pixels.
// Every element is { kind, text, t0, t1, layer, group, rect(ctx, t), draw(ctx, t) } in shot-local seconds.
// E = { W, H, u, wide, project(target) }: u is 1% of the short side (10.8 px in both formats).
import { clamp, lerp, EASE } from './core.js';
import { sprite, HAND } from './pixel.js';

export const C = { ink: '#141418', cream: '#f7f0dc', orange: '#f9a825', cyan: '#46d6ff', red: '#e9473b', green: '#5be38f', white: '#ffffff', navy: '#0e1a33' };
export const THEMES = {
  cream: { body: C.cream, text: C.ink, dim: '#9a8f76', accent: C.red, on: C.ink },
  orange: { body: C.orange, text: C.ink, dim: '#a8690e', accent: C.ink, on: C.ink },
  dark: { body: '#0f192b', text: '#eaf6ff', dim: '#4f6a8a', accent: C.cyan, on: C.cyan },
  red: { body: C.red, text: '#fff7ea', dim: '#ffb9ab', accent: '#fff7ea', on: '#fff7ea' },
};
export const FONTS = { pixel: 'PSPixel', label: 'PSLabel', term: 'PSTerm', cap: 'PSCap' };
const q = (s, n = 4) => Math.max(n, Math.round(s / n) * n); // pixel fonts look crisp on whole multiples
const setFont = (x, kind, size, track = 0) => { x.font = `${size}px ${FONTS[kind] || kind}`; x.letterSpacing = `${Math.round(track)}px`; };
const val = (v, t) => (typeof v === 'function' ? v(t) : v);
// stepped pop: 0 -> 0.82 -> 1.09 -> 1.06 -> 1 in four quick steps
export const pop = (t, t0, d = 0.2) => (t < t0 ? 0 : EASE.steps((t - t0) / d, 4, EASE.back));
export function rrect(x, X, Y, w, h, r) { x.beginPath(); x.roundRect(Math.round(X), Math.round(Y), Math.round(w), Math.round(h), Math.max(0, r)); }
function drawX(x, X, Y, s, col, lw) { x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'square'; x.beginPath(); x.moveTo(X + lw, Y + lw); x.lineTo(X + s - lw, Y + s - lw); x.moveTo(X + s - lw, Y + lw); x.lineTo(X + lw, Y + s - lw); x.stroke(); }
// text with a hard (unblurred) drop shadow and an ink outline: the pixel-poster look
export function hardText(x, str, X, Y, { kind = 'pixel', size, color = C.orange, outline = C.ink, ow = 0.1, shadow = 0.12, shadowColor = C.ink, align = 'left', base = 'middle', track = 0 }) {
  setFont(x, kind, size, track); x.textAlign = align; x.textBaseline = base;
  const sx = Math.max(2, Math.round(size * shadow));
  if (shadow) { x.fillStyle = shadowColor; x.fillText(str, Math.round(X + sx), Math.round(Y + sx)); if (ow) { x.lineWidth = size * ow * 2; x.strokeStyle = shadowColor; x.lineJoin = 'miter'; x.strokeText(str, Math.round(X + sx), Math.round(Y + sx)); } }
  if (ow) { x.lineWidth = size * ow * 2; x.strokeStyle = outline; x.lineJoin = 'miter'; x.miterLimit = 2; x.strokeText(str, Math.round(X), Math.round(Y)); }
  x.fillStyle = color; x.fillText(str, Math.round(X), Math.round(Y));
}
const measure = (x, kind, size, str, track = 0) => { setFont(x, kind, size, track); return x.measureText(str).width; };
const fmt = (v, o) => (o.fmt ? o.fmt(v) : Math.round(v).toLocaleString('en-US'));
const timeIn = (el, t) => t >= el.t0 && t < el.t1;

// ---------- window: { title, x, y, w, anchor: 'c'|'tl'|'tr', theme, rows, at, until } ----------
// rows: 'text' | { text | parts: [{ text, color }], size, font, color, align } | { kv: [k, v] } | { bar: 0..1, segs, color }
//       | { wave: (x, t) => -1..1, h, color } | { item, state: 'keep'|'drop'|'none', right } | { gap }
export function win(E, o) {
  const th = { ...THEMES[o.theme || 'cream'], ...(o.colors || {}) }, u = E.u;
  const el = { kind: 'window', text: o.title || 'window', layer: o.layer || 'front', group: o.group };
  const W0 = Math.round((o.w ?? 64) * u), pad = Math.round(2.4 * u), bar = Math.round(5.4 * u), bw = Math.max(3, Math.round(0.42 * u)), rad = Math.round(1.3 * u), sh = Math.round(0.8 * u);
  const rowsAt = (t) => (typeof o.rows === 'function' ? o.rows(t) : o.rows || []).map((r) => (typeof r === 'string' ? { text: r } : r));
  const rowH = (r) => (r.gap != null ? r.gap * u : r.bar != null ? 3.8 * u : r.wave ? (r.h ?? 9) * u : r.kv || r.item ? (r.size ?? 4.4) * u * 1.45 : (r.size ?? 5) * u * 1.4);
  el.layout = (t) => {
    const rows = rowsAt(t); let h = bar + bw + pad * 0.7; for (const r of rows) h += rowH(r); h += pad * 0.7; h = Math.round(h);
    const ax = (o.x ?? 0.5) * E.W, ay = (o.y ?? 0.3) * E.H, a = o.anchor || 'c';
    const x = Math.round(a === 'tl' ? ax : a === 'tr' ? ax - W0 : ax - W0 / 2), y = Math.round(a === 'c' ? ay - h / 2 : ay);
    return { x, y, w: W0, h, rows };
  };
  el.rect = (x, t) => { if (!timeIn(el, t)) return null; const L = el.layout(t); return { x: L.x, y: L.y, w: L.w + sh, h: L.h + sh }; };
  el.draw = (x, t) => {
    const k = pop(t, el.t0); if (k <= 0) return;
    const L = el.layout(t), cx = L.x + L.w / 2, cy = L.y + L.h / 2;
    x.translate(cx, cy); x.scale(k, k); x.translate(-cx, -cy);
    rrect(x, L.x + sh, L.y + sh, L.w, L.h, rad); x.fillStyle = 'rgba(5,7,12,0.92)'; x.fill();
    rrect(x, L.x, L.y, L.w, L.h, rad); x.fillStyle = C.ink; x.fill();
    rrect(x, L.x + bw, L.y + bw, L.w - 2 * bw, L.h - 2 * bw, rad - bw); x.fillStyle = th.body; x.fill();
    x.fillStyle = C.ink; x.fillRect(L.x + bw, L.y + bar, L.w - 2 * bw, bw);
    const ts = q(2.8 * u, 4), tyM = Math.round(L.y + bw + (bar - bw) / 2 + 1);
    setFont(x, 'label', ts, ts * 0.16); x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = th.text; x.fillText(o.title || '', L.x + pad, tyM);
    const tw = x.measureText(o.title || '').width, xR = L.x + L.w - pad - ts, g0 = L.x + pad + tw + pad * 0.6, g1 = xR - pad * 0.6;
    if (g1 > g0 + 8) { x.fillStyle = th.dim; const lh = Math.max(2, Math.round(u * 0.2)); for (let i = -1; i <= 1; i++) x.fillRect(Math.round(g0), Math.round(tyM + i * ts * 0.3 - lh / 2), Math.round(g1 - g0), lh); }
    drawX(x, xR, tyM - ts / 2, ts, th.text, Math.max(3, Math.round(ts * 0.2)));
    let y = L.y + bar + bw + pad * 0.7; const x0 = L.x + pad, x1 = L.x + L.w - pad;
    for (const r of L.rows) { const h = rowH(r); row(x, r, x0, x1, y, h, th, u, t); y += h; }
  };
  return el;
}
function row(x, r, x0, x1, y, h, th, u, t) {
  const cy = Math.round(y + h / 2);
  if (r.gap != null) return;
  if (r.bar != null) { // segmented progress bar
    const n = r.segs ?? 22, gap = Math.max(2, Math.round(u * 0.35)), sw = (x1 - x0 - gap * (n - 1)) / n, on = Math.round(clamp(val(r.bar, t)) * n), hh = Math.round(h * 0.62);
    for (let i = 0; i < n; i++) { x.fillStyle = i < on ? val(r.color, t) || th.accent : th.dim; x.globalAlpha = i < on ? 1 : 0.3; x.fillRect(Math.round(x0 + i * (sw + gap)), Math.round(cy - hh / 2), Math.max(1, Math.round(sw)), hh); }
    x.globalAlpha = 1; return;
  }
  if (r.wave) { // oscilloscope: a stepped trace
    const st = Math.max(2, Math.round(u * 0.5)), amp = h * 0.36; x.fillStyle = r.color || th.accent;
    let prev = null;
    for (let px = x0; px < x1; px += st) { const v = Math.round((cy - clamp(r.wave((px - x0) / (x1 - x0), t), -1, 1) * amp) / st) * st; if (prev != null && prev !== v) x.fillRect(px - st / 2, Math.min(prev, v), st, Math.abs(prev - v) + st); x.fillRect(px - st / 2, v - st / 2, st, st); prev = v; }
    x.globalAlpha = 0.25; x.fillRect(x0, cy, x1 - x0, 2); x.globalAlpha = 1; return;
  }
  let size = q((r.size ?? (r.kv || r.item ? 4.4 : 5)) * u, r.font === 'term' || r.kv || r.item ? 2 : 4);
  if (r.kv) {
    const kf = r.font || 'term', gapW = u * 2; // shrink to fit the window instead of running past its edge
    while (size > 10 && measure(x, kf, size, String(val(r.kv[0], t))) + measure(x, kf, size, String(val(r.kv[1], t))) + gapW > x1 - x0) size -= 2;
    setFont(x, kf, size); x.textBaseline = 'middle'; x.fillStyle = r.color || th.dim; x.textAlign = 'left'; x.fillText(val(r.kv[0], t), x0, cy);
    x.fillStyle = r.valueColor || th.text; x.textAlign = 'right'; x.fillText(val(r.kv[1], t), x1, cy); return;
  }
  if (r.item) { // a job/list line with a state box on the left and a word on the right
    const state = val(r.state, t) || 'none', box = Math.round(size * 0.62), dead = state === 'drop';
    x.fillStyle = th.text; x.fillRect(x0, cy - box / 2, box, box); x.fillStyle = state === 'keep' ? (r.keepColor || C.green) : th.body; x.fillRect(x0 + 3, cy - box / 2 + 3, box - 6, box - 6);
    setFont(x, r.font || 'term', size); x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillStyle = dead ? th.dim : th.text; x.fillText(r.item, x0 + box + u * 1.4, cy);
    if (dead) { const w = x.measureText(r.item).width; x.fillStyle = r.dropColor || C.red; x.fillRect(x0 + box + u * 1.2, cy - 2, w + u * 0.4, Math.max(3, Math.round(u * 0.35))); }
    const right = val(r.right, t); if (right) { x.textAlign = 'right'; x.fillStyle = dead ? (r.dropColor || C.red) : (r.rightColor || th.text); x.fillText(right, x1, cy); }
    return;
  }
  const font = r.font || 'pixel', parts = r.parts || [{ text: val(r.text, t), color: r.color }];
  const fitW = () => { setFont(x, font, size, font === 'pixel' ? 0 : size * 0.04); return parts.map((p) => x.measureText(String(val(p.text, t))).width); };
  let widths = fitW();
  while (size > 10 && widths.reduce((a, b) => a + b, 0) > x1 - x0) { size -= font === 'pixel' ? 4 : 2; widths = fitW(); } // shrink to fit the window
  x.textBaseline = 'middle';
  const total = widths.reduce((a, b) => a + b, 0);
  let px = r.align === 'center' ? (x0 + x1) / 2 - total / 2 : r.align === 'right' ? x1 - total : x0;
  x.textAlign = 'left';
  parts.forEach((p, i) => { x.fillStyle = val(p.color, t) || th.text; x.fillText(String(val(p.text, t)), Math.round(px), cy + (font === 'pixel' ? Math.round(size * 0.06) : 0)); px += widths[i]; });
}

// ---------- big pixel number: { text | count: [from, to], dur, fmt, x, y, size, color, label, unit, align } ----------
export function big(E, o) {
  const u = E.u, size = q((o.size ?? 11) * u, 8), ls = q((o.labelSize ?? 2.6) * u, 4), us = q(size * 0.42, 4);
  const el = { kind: 'big', text: String(o.text ?? o.label ?? 'number'), layer: o.layer || 'front', group: o.group };
  const str = (t) => {
    if (o.count) { const k = EASE.out(clamp((t - el.t0) / (o.dur ?? 0.9))), v = lerp(o.count[0], o.count[1], k); return fmt(k >= 1 ? o.count[1] : v, o); }
    return String(val(o.text, t));
  };
  el.layout = (x, t) => {
    const s = str(t), full = o.count ? fmt(o.count[1], o) : s, w = measure(x, 'pixel', size, full), uw = o.unit ? measure(x, 'pixel', us, ' ' + o.unit) : 0;
    const X = (o.x ?? 0.5) * E.W, Y = (o.y ?? 0.3) * E.H, a = o.align || 'center', tot = w + uw;
    const left = a === 'left' ? X : a === 'right' ? X - tot : X - tot / 2;
    return { s, w, uw, left, Y, top: Y - size * 0.6 - (o.label ? ls * 1.9 : 0), bottom: Y + size * 0.62 };
  };
  el.rect = (x, t) => { if (!timeIn(el, t)) return null; const L = el.layout(x, t); return { x: L.left - size * 0.1, y: L.top, w: L.w + L.uw + size * 0.3, h: L.bottom - L.top + size * 0.14 }; };
  el.draw = (x, t) => {
    const k = pop(t, el.t0, 0.18); if (k <= 0) return; const L = el.layout(x, t);
    const cx = L.left + (L.w + L.uw) / 2; x.translate(cx, L.Y); x.scale(k, k); x.translate(-cx, -L.Y);
    if (o.label) hardText(x, o.label, Math.round(L.left), Math.round(L.Y - size * 0.62 - ls * 0.85), { kind: 'label', size: ls, color: o.labelColor || C.cream, ow: 0, shadow: 0.18, track: ls * 0.2 });
    const right = o.count ? L.left + L.w - measure(x, 'pixel', size, L.s) : L.left; // counting numbers grow from the right
    hardText(x, L.s, Math.round(right), L.Y, { size, color: o.color || C.orange, ow: 0.07, shadow: 0.1 });
    if (o.unit) hardText(x, ' ' + o.unit, Math.round(L.left + L.w), Math.round(L.Y + size * 0.18), { size: us, color: o.unitColor || o.color || C.orange, ow: 0.07, shadow: 0.12 });
  };
  return el;
}

// ---------- tag: an orange label box with pixel text (and a hard shadow) ----------
export function tag(E, o) {
  const u = E.u, size = q((o.size ?? 5) * u, 8), padX = Math.round(size * 0.45), padY = Math.round(size * 0.38), bw = Math.max(3, Math.round(0.45 * u)), sh = Math.round(0.8 * u);
  const el = { kind: 'tag', text: String(o.text), layer: o.layer || 'front', group: o.group };
  el.layout = (x) => { const w = measure(x, 'pixel', size, o.text) + padX * 2, h = size + padY * 2; return { x: Math.round((o.x ?? 0.5) * E.W - w / 2), y: Math.round((o.y ?? 0.3) * E.H - h / 2), w: Math.round(w), h: Math.round(h) }; };
  el.rect = (x, t) => { if (!timeIn(el, t)) return null; const L = el.layout(x); return { x: L.x, y: L.y, w: L.w + sh, h: L.h + sh }; };
  el.draw = (x, t) => {
    const k = pop(t, el.t0, 0.18); if (k <= 0) return; const L = el.layout(x), cx = L.x + L.w / 2, cy = L.y + L.h / 2;
    x.translate(cx, cy); x.rotate(((o.rot ?? 0) * Math.PI) / 180); x.scale(k, k); x.translate(-cx, -cy);
    x.fillStyle = C.ink; x.fillRect(L.x + sh, L.y + sh, L.w, L.h);
    x.fillStyle = C.ink; x.fillRect(L.x, L.y, L.w, L.h); x.fillStyle = o.color || C.orange; x.fillRect(L.x + bw, L.y + bw, L.w - 2 * bw, L.h - 2 * bw);
    setFont(x, 'pixel', size); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = o.textColor || C.ink; x.fillText(o.text, Math.round(cx), Math.round(cy + size * 0.06));
  };
  return el;
}

// ---------- title: big pixel lines typed in; { lines: ['MADE AT', { text: 'MIT', invert: true }], x, y, size, cps } ----------
export function title(E, o) {
  const u = E.u, size = q((o.size ?? 7.4) * u, 8), lines = o.lines.map((l) => (typeof l === 'string' ? { text: l } : l)), lh = Math.round(size * 1.5), cps = o.cps ?? 26;
  const el = { kind: 'title', text: lines.map((l) => l.text).join(' '), layer: o.layer || 'front', group: o.group };
  const X = () => Math.round((o.x ?? 0.07) * E.W), Y = () => Math.round((o.y ?? 0.12) * E.H);
  el.rect = (x, t) => {
    if (!timeIn(el, t)) return null; const inv = lines.some((l) => l.invert), pad = inv ? size * 0.3 : 0;
    const w = Math.max(...lines.map((l) => measure(x, 'pixel', size, l.text))) + pad * 2 + size * 0.16, a = o.align || 'left', x0 = a === 'center' ? X() - w / 2 : X() - pad;
    return { x: x0, y: Y() - size * 0.25, w, h: (lines.length - 1) * lh + size * 1.65 };
  };
  el.draw = (x, t) => {
    let shown = Math.floor((t - el.t0) * cps); if (shown < 0) return;
    lines.forEach((l, i) => {
      const n = clamp(shown, 0, l.text.length); shown -= l.text.length + 2; if (n <= 0) return;
      const s = l.text.slice(0, n), y = Y() + i * lh + size * 0.5, w = measure(x, 'pixel', size, l.text), a = o.align || 'left', x0 = a === 'center' ? X() - w / 2 : X();
      if (l.invert) { x.fillStyle = C.ink; x.fillRect(x0 - size * 0.3 + size * 0.14, y - size * 0.72 + size * 0.14, w + size * 0.6, size * 1.44); x.fillStyle = l.box || C.cream; x.fillRect(x0 - size * 0.3, y - size * 0.72, w + size * 0.6, size * 1.44); hardText(x, s, x0, y + size * 0.05, { size, color: l.color || C.ink, ow: 0, shadow: 0 }); }
      else hardText(x, s, x0, y, { size, color: l.color || o.color || C.cream, ow: 0.06, shadow: 0.12 });
    });
  };
  return el;
}

// ---------- terminal line: '> text' typed out with a blinking block cursor ----------
export function term(E, o) {
  const u = E.u, size = q((o.size ?? 4.6) * u, 2), cps = o.cps ?? 34, str = (o.prompt ?? '> ') + o.text;
  const el = { kind: 'term', text: str, layer: o.layer || 'front', group: o.group };
  const X = () => Math.round((o.x ?? 0.07) * E.W), Y = () => Math.round((o.y ?? 0.2) * E.H);
  el.rect = (x, t) => { if (!timeIn(el, t)) return null; const w = measure(x, 'term', size, str + '_', size * 0.04); const x0 = o.align === 'center' ? X() - w / 2 : X(); return { x: x0, y: Y() - size * 0.6, w, h: size * 1.2 }; };
  el.draw = (x, t) => {
    const n = Math.floor((t - el.t0) * cps); if (n < 0) return; const s = str.slice(0, n);
    setFont(x, 'term', size, size * 0.04); x.textBaseline = 'middle'; x.textAlign = 'left';
    const full = x.measureText(str).width, x0 = o.align === 'center' ? X() - full / 2 : X();
    x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillText(s, x0 + 3, Y() + 3); x.fillStyle = o.color || C.cyan; x.fillText(s, x0, Y());
    if (Math.floor((t - el.t0) * 2.6) % 2 === 0 || n < str.length) { const w = x.measureText(s).width; x.fillRect(Math.round(x0 + w + size * 0.08), Math.round(Y() - size * 0.36), Math.round(size * 0.5), Math.round(size * 0.72)); }
  };
  return el;
}

// ---------- leader-line label from a 3D point: { target: Object3D | [x,y,z] | () => Vector3, text, sub, x, y, align } ----------
export function label(E, o) {
  const u = E.u, ts = q((o.size ?? 3.8) * u, 4), ss = q((o.subSize ?? 4) * u, 2), col = o.color || C.cyan;
  const el = { kind: 'label', text: o.text, layer: o.layer || 'front', group: o.group };
  const anchor = () => ({ x: Math.round((o.x ?? 0.2) * E.W), y: Math.round((o.y ?? 0.3) * E.H) });
  const align = () => o.align || ((o.x ?? 0.2) < 0.5 ? 'left' : 'right');
  el.rect = (x, t) => {
    if (!timeIn(el, t)) return null; const A = anchor(), w = Math.max(measure(x, 'label', ts, o.text, ts * 0.12), o.sub ? measure(x, 'term', ss, o.sub) : 0);
    const x0 = align() === 'left' ? A.x : A.x - w; return { x: x0, y: A.y - ts * 1.35, w, h: ts * 1.35 + (o.sub ? ss * 1.25 : 0) + 6 };
  };
  el.draw = (x, t) => {
    const k = clamp((t - el.t0) / 0.28); if (k <= 0) return; const A = anchor(), P = E.project(o.target), al = align();
    const lw = Math.max(2, Math.round(u * 0.3)), d = Math.round(u * 1.1);
    const tw = Math.max(measure(x, 'label', ts, o.text, ts * 0.12), o.sub ? measure(x, 'term', ss, o.sub) : 0), jx = al === 'left' ? A.x + tw : A.x - tw; // the leader meets the inner end of the underline
    const ex = lerp(P.x, jx, EASE.out(k)), ey = lerp(P.y, A.y, EASE.out(k));
    x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(P.x, P.y); x.lineTo(ex, ey); x.stroke();
    x.fillStyle = C.ink; x.fillRect(Math.round(P.x - d / 2 - 2), Math.round(P.y - d / 2 - 2), d + 4, d + 4); x.fillStyle = col; x.fillRect(Math.round(P.x - d / 2), Math.round(P.y - d / 2), d, d);
    if (k < 1) return;
    const n = Math.floor((t - el.t0 - 0.28) * 40);
    setFont(x, 'label', ts, ts * 0.12); const w = Math.max(x.measureText(o.text).width, o.sub ? measure(x, 'term', ss, o.sub) : 0);
    x.fillStyle = col; x.fillRect(al === 'left' ? A.x : A.x - w, A.y - lw / 2, w, lw);
    hardText(x, o.text.slice(0, Math.max(0, n)), al === 'left' ? A.x : A.x - w, A.y - ts * 0.75, { kind: 'label', size: ts, color: o.textColor || C.cream, ow: 0, shadow: o.textColor ? 0 : 0.16, track: ts * 0.12 });
    if (o.sub) { setFont(x, 'term', ss); x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillStyle = o.textColor ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.5)'; const sx = al === 'left' ? A.x : A.x - w; x.fillText(o.sub.slice(0, Math.max(0, n - o.text.length)), sx + 2, A.y + ss * 0.72 + 2); x.fillStyle = col; x.fillText(o.sub.slice(0, Math.max(0, n - o.text.length)), sx, A.y + ss * 0.72); }
  };
  return el;
}

// ---------- gauge: an arc with ticks, coloured zones and a needle; value(t) in 0..1 ----------
export function gauge(E, o) {
  const u = E.u, r = Math.round((o.r ?? 26) * u), a0 = (o.from ?? -70) * Math.PI / 180, a1 = (o.to ?? 70) * Math.PI / 180, ls = q((o.labelSize ?? 3.6) * u, 4);
  const el = { kind: 'gauge', text: o.label || 'gauge', layer: o.layer || 'front', group: o.group };
  const C0 = () => ({ x: Math.round((o.x ?? 0.5) * E.W), y: Math.round((o.y ?? 0.5) * E.H) });
  const ang = (k) => a0 + (a1 - a0) * k, pt = (c, a, rr) => [c.x + Math.sin(a) * rr, c.y - Math.cos(a) * rr];
  el.rect = (x, t) => { if (!timeIn(el, t)) return null; const c = C0(); return { x: c.x - r - u * 2, y: c.y - r - u * 2, w: 2 * r + u * 4, h: r + u * 2 + (o.label ? ls * 2.6 : u * 2) }; };
  el.draw = (x, t) => {
    const k = pop(t, el.t0); if (k <= 0) return; const c = C0(); x.translate(c.x, c.y); x.scale(k, k); x.translate(-c.x, -c.y);
    const lw = Math.max(3, Math.round(u * 0.45));
    for (const z of o.zones || []) { x.strokeStyle = z.color; x.lineWidth = Math.round(u * 1.6); x.beginPath(); x.arc(c.x, c.y, r - u * 1.2, ang(z.from) - Math.PI / 2, ang(z.to) - Math.PI / 2); x.stroke(); }
    x.strokeStyle = o.tickColor || 'rgba(247,240,220,0.75)'; x.lineWidth = lw; x.beginPath(); x.arc(c.x, c.y, r, a0 - Math.PI / 2, a1 - Math.PI / 2); x.stroke();
    const n = o.ticks ?? 14;
    for (let i = 0; i <= n; i++) { const a = ang(i / n), big = i % (o.major ?? 7) === 0, [x1, y1] = pt(c, a, r), [x2, y2] = pt(c, a, r + (big ? u * 2.2 : u * 1.2)); x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); }
    const v = clamp(val(o.value, t) ?? 0), a = ang(v), [nx, ny] = pt(c, a, r - u * 0.6);
    x.lineCap = 'round'; x.strokeStyle = C.ink; x.lineWidth = lw * 2.6; x.beginPath(); x.moveTo(c.x, c.y); x.lineTo(nx, ny); x.stroke();
    x.strokeStyle = val(o.needle, t) || C.orange; x.lineWidth = lw * 1.5; x.beginPath(); x.moveTo(c.x, c.y); x.lineTo(nx, ny); x.stroke(); x.lineCap = 'butt';
    x.fillStyle = C.ink; x.fillRect(c.x - u * 1.4, c.y - u * 1.4, u * 2.8, u * 2.8); x.fillStyle = C.cream; x.fillRect(c.x - u * 0.8, c.y - u * 0.8, u * 1.6, u * 1.6);
    if (o.label) hardText(x, val(o.label, t), c.x, c.y + ls * 1.7, { kind: 'label', size: ls, color: val(o.labelColor, t) || C.cream, ow: 0, shadow: 0.18, align: 'center', track: ls * 0.2 });
  };
  return el;
}

// ---------- pixel hand cursor: keys [{ t, at: [fx, fy] | 3D target, click }] (t in shot seconds) ----------
export function cursor(E, o) {
  const s = Math.max(2, Math.round((o.scale ?? 0.85) * E.u)), keys = o.keys;
  const el = { kind: 'cursor', text: 'cursor', layer: o.layer || 'front', group: o.group, rect: () => null };
  const where = (k) => (Array.isArray(k.at) && k.at.length === 2 ? { x: k.at[0] * E.W, y: k.at[1] * E.H } : E.project(k.at));
  el.draw = (x, t) => {
    if (t < keys[0].t - (o.lead ?? 0.25)) return;
    let i = 0; while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
    let p = where(keys[i]);
    if (i < keys.length - 1) { const a = keys[i], b = keys[i + 1], mv = o.move ?? 0.35, k = EASE.inOut(clamp((t - (b.t - mv)) / mv)); const pb = where(b); p = { x: lerp(p.x, pb.x, k), y: lerp(p.y, pb.y, k) }; }
    const ck = keys.filter((k) => k.click && t >= k.t && t < k.t + 0.3).pop(), press = ck ? t - ck.t < 0.12 : false;
    const hx = 5.5 * s, sc = press ? 0.86 : 1;
    if (ck) { const k = clamp((t - ck.t) / 0.3); x.fillStyle = o.burst || C.cream; for (let j = 0; j < 6; j++) { const a = (j / 6) * Math.PI * 2 + 0.3, r0 = s * (2.2 + k * 3), len = s * 1.6; for (let m = 0; m < 2; m++) { const rr = r0 + m * len * 0.6; x.fillRect(Math.round(p.x + Math.cos(a) * rr - s / 2), Math.round(p.y + Math.sin(a) * rr - s / 2), s, s); } } }
    x.translate(Math.round(p.x), Math.round(p.y)); x.scale(sc, sc);
    sprite(x, HAND, { '#': C.ink }, -hx + s, s, s); // shadow
    sprite(x, HAND, { '#': C.ink, o: o.color || C.white }, -hx, 0, s);
  };
  return el;
}

// ---------- full-frame flash: { color, alpha, dur } ----------
export function flash(E, o) {
  return { kind: 'flash', text: 'flash', layer: o.layer || 'front', rect: () => null, draw(x, t) { const k = clamp((t - this.t0) / (o.dur ?? 0.35)); if (k >= 1 || t < this.t0) return; x.globalAlpha = (o.alpha ?? 0.6) * (1 - k) * (1 - k); x.fillStyle = o.color || C.white; x.fillRect(0, 0, E.W, E.H); } };
}
// ---------- VS badge ----------
export function vs(E, o) { return big(E, { size: 9, color: C.cream, ...o, text: o.text || 'VS' }); }
