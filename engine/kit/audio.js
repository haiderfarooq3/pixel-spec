// pixel-spec music bed: an original chiptune loop synthesized in an OfflineAudioContext (square lead arpeggio,
// triangle bass, noise hats, soft kick), plus little UI blips on the cues the scenes ask for. Deterministic, no samples.
// moods: 'chip' (upbeat, minor), 'calm' (slower, major), 'tense' (driving, low). events: [{ t, name }] for sfx.
import { RNG, clamp } from './core.js';

const MIDI = (m) => 440 * 2 ** ((m - 69) / 12);
const MOODS = {
  chip: { bpm: 116, root: 57, prog: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -2, 2]], lead: 0.035, hat: 0.03, kick: 0.22 },
  calm: { bpm: 96, root: 60, prog: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], lead: 0.03, hat: 0.018, kick: 0.14 },
  tense: { bpm: 128, root: 52, prog: [[0, 3, 7], [1, 5, 8], [0, 3, 7], [-2, 1, 5]], lead: 0.032, hat: 0.035, kick: 0.26 },
};
const ARP = [0, 1, 2, 3, 2, 1, 0, 2];

export async function renderScore(duration, opts = {}, events = []) {
  const mood = MOODS[opts.mood || 'chip'] || MOODS.chip, sr = 48000, len = Math.ceil((duration + 0.5) * sr);
  const ac = new OfflineAudioContext(2, len, sr), R = RNG('score', opts.seed ?? 'pix');
  const master = ac.createGain(); master.gain.value = 0.8;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; master.connect(comp); comp.connect(ac.destination);
  const tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = opts.bright ?? 3200; tone.connect(master);
  // a short slapback echo, like old sound chips run through a cheap delay
  const dl = ac.createDelay(1); dl.delayTime.value = (60 / mood.bpm) * 0.75; const fb = ac.createGain(); fb.gain.value = 0.22; const wet = ac.createGain(); wet.gain.value = 0.25;
  dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(tone);
  const bus = ac.createGain(); bus.connect(tone); bus.connect(dl);
  const noise = ac.createBuffer(1, sr, sr); { const d = noise.getChannelData(0), RR = RNG('noise'); for (let i = 0; i < d.length; i++) d[i] = RR.f() * 2 - 1; }
  const env = (g, t0, a, peak, hold, rel) => { g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(peak, t0 + a); g.gain.setValueAtTime(peak, t0 + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + hold + rel); };
  const fadeIn = opts.fadeIn ?? 0.6, fadeOut = opts.fadeOut ?? 1.6, fadeK = (t) => clamp(t / fadeIn) * clamp((duration - t) / fadeOut);
  const osc = (type, f, t0, dur, peak, dest, { a = 0.004, rel = 0.05, detune = 0 } = {}) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune; const g = ac.createGain(); env(g, t0, a, peak, Math.max(0, dur - a), rel); o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + rel + 0.02); return o; };
  const hit = (t0, dur, peak, dest, f0 = 7000, type = 'highpass') => { const s = ac.createBufferSource(); s.buffer = noise; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f0; const g = ac.createGain(); env(g, t0, 0.002, peak, 0.005, dur); s.connect(fl); fl.connect(g); g.connect(dest); s.start(t0, R.f() * 0.5); s.stop(t0 + dur + 0.05); };
  const beat = 60 / mood.bpm, bar = beat * 4, sixteenth = beat / 4;
  for (let b = 0; b * bar < duration; b++) {
    const t0 = b * bar, chord = mood.prog[b % mood.prog.length], tones = [...chord, chord[0] + 12], intro = b < 1 ? 0.4 : 1;
    for (let s = 0; s < 16; s++) {
      const tt = t0 + s * sixteenth; if (tt > duration) break; const fk = fadeK(tt) * intro; if (fk <= 0.001) continue;
      if (s % 2 === 0 || R.f() < 0.5) osc('square', MIDI(mood.root + 12 + tones[ARP[s % ARP.length]]), tt, sixteenth * 0.7, mood.lead * fk, bus, { rel: 0.04 }); // lead arpeggio
      if (s % 2 === 0) osc('triangle', MIDI(mood.root - 12 + chord[0] + (s % 4 === 2 ? 12 : 0)), tt, sixteenth * 1.6, 0.13 * fk, bus, { rel: 0.03 }); // bass
      if (s % 4 === 2) hit(tt, 0.04, mood.hat * fk, master); // off-beat hat
      if (s === 4 || s === 12) hit(tt, 0.09, mood.hat * 1.6 * fk, master, 1800, 'bandpass'); // soft snare
      if (s === 0 || s === 8) { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(140, tt); o.frequency.exponentialRampToValueAtTime(45, tt + 0.12); const g = ac.createGain(); env(g, tt, 0.002, mood.kick * fk, 0.02, 0.16); o.connect(g); g.connect(master); o.start(tt); o.stop(tt + 0.3); }
    }
  }
  // sfx
  const sfx = ac.createGain(); sfx.gain.value = opts.sfx ?? 0.9; sfx.connect(master);
  for (const e of events) {
    const t = Math.max(0, e.t); if (t > duration) continue;
    if (e.name === 'pop') { const o = osc('square', 520, t, 0.07, 0.07, sfx); o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(1560, t + 0.07); }
    else if (e.name === 'blip') { osc('square', MIDI(88), t, 0.05, 0.05, sfx); osc('square', MIDI(95), t + 0.055, 0.06, 0.05, sfx); }
    else if (e.name === 'click') hit(t, 0.03, 0.12, sfx, 3000);
    else if (e.name === 'type') for (let i = 0; i < 6; i++) osc('square', 1900 + (i % 2) * 300, t + i * 0.045, 0.012, 0.018, sfx, { rel: 0.01 });
    else if (e.name === 'alarm') for (let i = 0; i < 4; i++) osc('square', i % 2 ? 660 : 880, t + i * 0.11, 0.09, 0.06, sfx, { rel: 0.02 });
    else if (e.name === 'whoosh') { const s = ac.createBufferSource(); s.buffer = noise; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.5; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.35); const g = ac.createGain(); env(g, t, 0.08, 0.12, 0.1, 0.2); s.connect(f); f.connect(g); g.connect(sfx); s.start(t); s.stop(t + 0.5); }
    else if (e.name === 'thump') { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.3); const g = ac.createGain(); env(g, t, 0.004, 0.35, 0.05, 0.35); o.connect(g); g.connect(sfx); o.start(t); o.stop(t + 0.5); }
    else if (e.name === 'coin') { osc('square', MIDI(83), t, 0.06, 0.05, sfx); osc('square', MIDI(88), t + 0.06, 0.18, 0.05, sfx, { rel: 0.12 }); }
  }
  const buf = await ac.startRendering();
  return encodeWav(buf.getChannelData(0), buf.getChannelData(1), sr, Math.ceil(duration * sr));
}

function encodeWav(L, Rr, sr, n) {
  n = Math.min(n, L.length);
  const buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf);
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); ws(8, 'WAVE'); ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, n * 4, true);
  let o = 44; for (let i = 0; i < n; i++) { v.setInt16(o, Math.round(clamp(L[i], -1, 1) * 32767), true); v.setInt16(o + 2, Math.round(clamp(Rr[i], -1, 1) * 32767), true); o += 4; }
  const bytes = new Uint8Array(buf); let s = ''; const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(s);
}
