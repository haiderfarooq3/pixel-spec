// pixel-spec overlay: word-timed captions (bold uppercase, the key word pops into an orange box when it is spoken),
// a soft vignette, and SRT cues. Drawn on the 2D output canvas after the 3D frame, so text stays sharp.
import { clamp, EASE } from './core.js';

const norm = (w) => w.toLowerCase().replace(/[^a-z0-9']/g, '');
// group the voice's words into 1-3 word chunks that break after punctuation. keys: { lineId: [normalised words] }
export function buildChunks(voice, opts = {}, keys = {}) {
  const maxW = opts.maxWords ?? 3, maxC = opts.maxChars ?? 18, out = [];
  if (!voice) return out;
  for (const L of voice.lines) {
    const K = keys[L.id] && keys[L.id].length ? keys[L.id].map(norm) : null;
    let cur = [];
    const flush = () => { if (cur.length) out.push({ text: cur.map((w) => w.w).join(' '), words: cur.map((w) => ({ w: w.w, t0: w.t0, t1: w.t1, key: K ? K.includes(norm(w.w)) : /\d/.test(w.w) })), t0: cur[0].t0, t1: cur[cur.length - 1].t1, line: L.id }); cur = []; };
    const first = out.length;
    for (const w of L.words) {
      const next = [...cur, w], chars = next.map((x) => x.w).join(' ').length;
      if (cur.length && (next.length > maxW || chars > maxC)) flush();
      cur.push(w);
      if (/[.,!?;:]$/.test(w.w)) flush();
    }
    flush();
    // fold a one-word orphan ("1.") into the chunk before it when that chunk didn't end a phrase
    for (let i = out.length - 1; i > first; i--) {
      const a = out[i - 1], b = out[i];
      if (b.words.length === 1 && b.text.length <= 4 && !/[.,!?;:]$/.test(a.text) && (a.text + ' ' + b.text).length <= maxC + 4) { a.words.push(...b.words); a.text += ' ' + b.text; a.t1 = b.t1; out.splice(i, 1); }
    }
  }
  // each chunk stays up until the next one starts (or 0.35 s after it ends at a pause)
  for (let i = 0; i < out.length; i++) { const nx = out[i + 1]; out[i].hide = nx ? Math.min(nx.t0, Math.max(out[i].t1 + 0.35, nx.t0 - 0.02)) : out[i].t1 + 0.6; }
  return out;
}

export function makeOverlay(W, H, PIECE) {
  const wide = W > H;
  const C = { size: wide ? 0.058 : 0.056, y: wide ? 0.865 : 0.745, maxW: wide ? 0.66 : 0.7, color: '#ffffff', stroke: '#121216', box: '#f9a825', boxText: '#141418', uppercase: true, ...(PIECE.captions || {}) };
  const S0 = Math.round(Math.min(W, H) * C.size);
  const clean = (w) => (C.uppercase ? w.toUpperCase() : w);
  // lay a chunk out word by word at one font size that fits
  function layout(x, ch) {
    let s = S0, words, total;
    for (;;) {
      x.font = `800 ${s}px PSCap, "Arial Black", sans-serif`; x.letterSpacing = '0px';
      const sp = s * 0.26, padX = s * 0.2;
      words = ch.words.map((w) => ({ ...w, str: clean(w.w), wd: x.measureText(clean(w.w)).width }));
      total = words.reduce((a, w) => a + w.wd + (w.key ? padX * 2 : 0), 0) + sp * (words.length - 1);
      if (total <= W * C.maxW || s <= 20) { let cx = W / 2 - total / 2; for (const w of words) { w.x = cx + (w.key ? padX : 0); cx += w.wd + (w.key ? padX * 2 : 0) + sp; } return { s, words, total, padX }; }
      s -= 2;
    }
  }
  const vignette = (x) => { const gr = x.createRadialGradient(W / 2, H * 0.46, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.62); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(4,6,14,${PIECE.vignetteAlpha ?? 0.26})`); x.fillStyle = gr; x.fillRect(0, 0, W, H); };
  return {
    C,
    box(x, ch) { const L = layout(x, ch); return { x: W / 2 - L.total / 2 - L.s * 0.12, y: H * C.y - L.s * 0.72, w: L.total + L.s * 0.24, h: L.s * 1.44, text: ch.text }; },
    captions(x, t, chunks) {
      if (PIECE.captions === false) return;
      const ch = chunks.find((c) => t >= c.t0 - 0.03 && t < c.hide);
      if (!ch) return;
      const L = layout(x, ch), y = Math.round(H * C.y), s = L.s, k0 = EASE.out(clamp((t - ch.t0 + 0.03) / 0.1));
      x.save(); x.translate(W / 2, y); x.scale(0.94 + 0.06 * k0, 0.94 + 0.06 * k0); x.translate(-W / 2, -y);
      x.textBaseline = 'middle'; x.textAlign = 'left'; x.lineJoin = 'round'; x.miterLimit = 2;
      for (const w of L.words) {
        const lit = w.key && t >= w.t0 - 0.04, kb = lit ? EASE.back(clamp((t - w.t0 + 0.04) / 0.14)) : 0;
        if (lit) { // the orange box, popping in on the spoken word
          const bw = w.wd + L.padX * 2, bh = s * 1.18, cx = w.x + w.wd / 2;
          x.save(); x.translate(cx, y); x.scale(kb, kb); x.translate(-cx, -y);
          x.fillStyle = 'rgba(0,0,0,0.55)'; x.beginPath(); x.roundRect(Math.round(w.x - L.padX + s * 0.07), Math.round(y - bh / 2 + s * 0.08), Math.round(bw), Math.round(bh), s * 0.16); x.fill();
          x.fillStyle = C.box; x.beginPath(); x.roundRect(Math.round(w.x - L.padX), Math.round(y - bh / 2), Math.round(bw), Math.round(bh), s * 0.16); x.fill();
          x.restore();
          x.fillStyle = C.boxText; x.fillText(w.str, w.x, y + s * 0.04);
        } else {
          x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = 0; x.shadowOffsetX = s * 0.06; x.shadowOffsetY = s * 0.07;
          x.lineWidth = s * 0.17; x.strokeStyle = C.stroke; x.strokeText(w.str, w.x, y + s * 0.04);
          x.shadowColor = 'transparent'; x.fillStyle = C.color; x.fillText(w.str, w.x, y + s * 0.04);
        }
      }
      x.restore();
    },
    finish(x) { if (PIECE.vignette !== false) vignette(x); },
  };
}

// SRT cues from the voice words: phrases up to ~42 characters / 7 words, broken at punctuation
export function srtFromVoice(voice) {
  const cues = []; if (!voice) return '';
  for (const L of voice.lines) {
    let cur = [];
    const flush = () => { if (cur.length) cues.push({ t0: cur[0].t0, t1: cur[cur.length - 1].t1, text: cur.map((w) => w.w).join(' ') }); cur = []; };
    for (const w of L.words) { const next = [...cur, w].map((q) => q.w).join(' '); if (cur.length && (next.length > 42 || cur.length >= 7)) flush(); cur.push(w); if (/[.!?;:]$/.test(w.w) || (/,$/.test(w.w) && cur.length >= 4)) flush(); }
    flush();
  }
  const ts = (s) => { const ms = Math.max(0, Math.round(s * 1000)), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
  for (let i = 0; i < cues.length; i++) { const nx = cues[i + 1]; cues[i].end = Math.max(cues[i].t1 + 0.15, cues[i].t0 + 0.6); if (nx) cues[i].end = Math.min(cues[i].end, nx.t0 - 0.02); }
  return cues.map((c, i) => `${i + 1}\n${ts(c.t0)} --> ${ts(c.end)}\n${c.text}\n`).join('\n');
}
export { norm };
