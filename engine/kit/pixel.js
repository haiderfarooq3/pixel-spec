// pixel-spec backgrounds and sprites: pixel art drawn at low resolution and scaled up with nearest neighbour,
// so every art pixel stays a crisp square. Grids are drawn at full resolution with whole-pixel lines.
// background(kind, opts, W, H) -> { draw(ctx, t) }. Kinds: space, stripes, grid, paper, dark, panel, moonscape.
import { RNG, clamp } from './core.js';

const rgb = (h) => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const CACHE = new Map();
const cached = (key, make) => { if (!CACHE.has(key)) CACHE.set(key, make()); return CACHE.get(key); };

// a vertical gradient posterized into `bands` colours with ordered dithering (classic pixel-art sky)
function ditherGradient(w, h, top, bottom, bands = 6) {
  const c = canvas(w, h), x = c.getContext('2d'), id = x.createImageData(w, h), A = rgb(top), B = rgb(bottom);
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
    const v = (y / (h - 1)) * (bands - 1), lo = Math.floor(v), f = v - lo, k = (f > BAYER[(y % 4) * 4 + (i % 4)] ? lo + 1 : lo) / (bands - 1);
    const c3 = mix(A, B, clamp(k)), p = (y * w + i) * 4; id.data[p] = c3[0]; id.data[p + 1] = c3[1]; id.data[p + 2] = c3[2]; id.data[p + 3] = 255;
  }
  x.putImageData(id, 0, 0); return c;
}

// ---------- sprites ----------
// art: array of strings, one char per pixel; pal: { char: colour }; ' ' and '.' are transparent
export function sprite(ctx, art, pal, x, y, s, { flip = false } = {}) {
  const w = art[0].length;
  for (let r = 0; r < art.length; r++) for (let c = 0; c < w; c++) {
    const ch = art[r][flip ? w - 1 - c : c], col = pal[ch]; if (!col) continue;
    ctx.fillStyle = col; ctx.fillRect(Math.round(x + c * s), Math.round(y + r * s), s, s);
  }
}
export function spriteCanvas(key, art, pal) {
  return cached(`spr|${key}`, () => { const c = canvas(art[0].length, art.length); sprite(c.getContext('2d'), art, pal, 0, 0, 1); return c; });
}
// a pixel moon (or planet): disc with craters and a dithered shadow side
export function moonArt(r = 20, o = {}) {
  return cached(`moon|${r}|${JSON.stringify(o)}`, () => {
    const d = r * 2 + 2, c = canvas(d, d), x = c.getContext('2d'), R = RNG('moon', o.seed ?? 3);
    const base = o.color || '#efe2bf', dark = o.dark || '#cdbb8e', shadow = o.shadow || '#a89566', light = o.light || '#fbf3dc';
    const craters = Array.from({ length: o.craters ?? 9 }, () => ({ x: R.r(-0.65, 0.65) * r, y: R.r(-0.65, 0.65) * r, r: R.r(0.08, 0.24) * r }));
    for (let j = 0; j < d; j++) for (let i = 0; i < d; i++) {
      const px = i - r - 0.5 + 1, py = j - r - 0.5 + 1, dd = Math.hypot(px, py); if (dd > r) continue;
      let col = base;
      for (const k of craters) { const e = Math.hypot(px - k.x, py - k.y); if (e < k.r) col = e > k.r - 1.2 ? shadow : dark; else if (e < k.r + 1 && px - k.x > 0 && py - k.y > 0) col = light; }
      const sh = (px + py * 0.35) / r; // light from the upper left
      if (sh > 0.55 && (sh > 0.78 || BAYER[(j % 4) * 4 + (i % 4)] < (sh - 0.55) * 4)) col = col === base ? dark : shadow;
      if (dd > r - 1.3 && px + py < 0) col = light;
      x.fillStyle = col; x.fillRect(i, j, 1, 1);
    }
    return c;
  });
}

export const HAND = [ // a pointing hand cursor (16 x 18); o = fill, # = outline
  '     ##         ',
  '    #oo#        ',
  '    #oo#        ',
  '    #oo#        ',
  '    #oo###      ',
  '    #oo#oo###   ',
  '    #oo#oo#oo## ',
  ' ## #oo#oo#oo#o#',
  '#oo##oooooooo#o#',
  '#ooo#oooooooooo#',
  ' #oo#oooooooooo#',
  '  #oooooooooooo#',
  '  #ooooooooooo# ',
  '   #oooooooooo# ',
  '   #ooooooooo#  ',
  '    #oooooooo#  ',
  '    #oooooooo#  ',
  '    ##########  ',
];
export const LANDER = [ // a lunar lander, our own pixel take (24 x 20)
  '              kk        ',
  '             kWWk  k    ',
  '              kk  kWk   ',
  '        kkkkkkkkkk k    ',
  '       kWWWWWWWWwwkk    ',
  '      kWWWWWWWWWwwwk    ',
  '     kBBkWWWWWWWwwwk    ',
  '     kBBBkWWWWWWwwwk    ',
  '     kWWWWWWWWWWwwwkk   ',
  '    kkkkkkkkkkkkkkkkkk  ',
  '   kGGGGGGGGGGGGGGGgggk ',
  '   kGGgGGGGGgGGGGGGgggk ',
  '   kGGGGGGGGGGGGGGGgggk ',
  '   kGGgGGGGGgGGGGGGgggk ',
  '   kkkkkkkkkkkkkkkkkkkk ',
  '   kk   k        k   kk ',
  '  kk     k      k     kk',
  '  k       k    k      k ',
  ' k         k  k       k ',
  'kkk       kkkkkk     kkk',
];
export const LANDER_PAL = { k: '#16161c', W: '#d9dade', w: '#9ea2ab', B: '#26324a', G: '#e0aa3e', g: '#a57622' };

// ---------- backgrounds ----------
export function background(kind = 'space', o = {}, W, H) {
  const make = KINDS[kind]; if (!make) throw new Error(`no background "${kind}" (space, stripes, grid, paper, dark, panel, moonscape)`);
  return make(o, W, H);
}
const PXDEF = 8;
const lowDraw = (ctx, low, W, H) => { ctx.imageSmoothingEnabled = false; ctx.drawImage(low, 0, 0, W, H); };
function stars(R, n, w, h, yMax = 1) { return Array.from({ length: n }, () => ({ x: R.i(0, w - 1), y: R.i(0, Math.floor(h * yMax) - 1), big: R.f() < 0.12, warm: R.f() < 0.25, ph: R.f() * 10, rate: R.r(0.7, 2.2) })); }
function drawStars(x, list, t, { color = '#ffffff', warm = '#ffd28a' } = {}) {
  for (const s of list) {
    const on = Math.floor(t * s.rate + s.ph) % 5; if (on === 0) continue; // blink off one beat in five
    x.fillStyle = s.warm ? warm : color; x.globalAlpha = on === 1 ? 0.55 : 1;
    x.fillRect(s.x, s.y, 1, 1);
    if (s.big && on > 2) { x.fillRect(s.x - 1, s.y, 1, 1); x.fillRect(s.x + 1, s.y, 1, 1); x.fillRect(s.x, s.y - 1, 1, 1); x.fillRect(s.x, s.y + 1, 1, 1); }
  }
  x.globalAlpha = 1;
}
function softLight(ctx, W, H, cx, cy, r, col, a) {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function gridLines(ctx, W, H, cell, line, lw, ox = 0, oy = 0) {
  ctx.fillStyle = line; const cx = W / 2, cy = H / 2;
  for (let x = ((cx + ox) % cell + cell) % cell; x < W; x += cell) ctx.fillRect(Math.round(x - lw / 2), 0, lw, H);
  for (let y = ((cy + oy) % cell + cell) % cell; y < H; y += cell) ctx.fillRect(0, Math.round(y - lw / 2), W, lw);
}

const KINDS = {
  // night sky: dithered navy gradient, blinking pixel stars, optional pixel moon with a soft glow
  space(o, W, H) {
    const px = o.px ?? PXDEF, w = W / px, h = H / px, R = RNG('space', o.seed ?? 1);
    const base = cached(`space|${w}|${h}|${o.top}|${o.bottom}`, () => ditherGradient(w, h, o.top || '#070d24', o.bottom || '#1a3672', o.bands ?? 7));
    const low = canvas(w, h), lx = low.getContext('2d'), list = stars(R, o.stars ?? Math.round(w * h / 260), w, h);
    const moon = o.moon === false ? null : { x: 0.7, y: 0.2, r: 18, px: 14, ...(o.moon || {}) };
    return {
      draw(ctx, t) {
        lx.drawImage(base, 0, 0); drawStars(lx, list, t); lowDraw(ctx, low, W, H);
        if (moon) {
          const art = moonArt(moon.r, moon.art || {}), s = moon.px, mx = Math.round((moon.x * W - art.width * s / 2) / s) * s, my = Math.round((moon.y * H - art.height * s / 2 + Math.floor((t * (moon.drift ?? 6)) / s) * s) / s) * s;
          if (o.glow !== false) softLight(ctx, W, H, mx + art.width * s / 2, my + art.height * s / 2, art.width * s * 0.95, 'rgba(255,236,190,A)', 0.16);
          ctx.imageSmoothingEnabled = false; ctx.drawImage(art, mx, my, art.width * s, art.height * s);
        }
      },
    };
  },
  // diagonal stripes that slide, plus blinking pixel dust
  stripes(o, W, H) {
    const px = o.px ?? PXDEF, w = W / px, h = H / px, A = rgb(o.a || '#1f7040'), B = rgb(o.b || '#185c33'), sw = o.width ?? 7, R = RNG('stripes', o.seed ?? 2);
    const low = canvas(w, h), lx = low.getContext('2d'), id = lx.createImageData(w, h), dust = stars(R, o.dust ?? Math.round(w * h / 300), w, h);
    return {
      draw(ctx, t) {
        const off = Math.floor(t * (o.speed ?? 5));
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = Math.floor((x + y + off) / sw) % 2 ? A : B, p = (y * w + x) * 4; id.data[p] = c[0]; id.data[p + 1] = c[1]; id.data[p + 2] = c[2]; id.data[p + 3] = 255; }
        lx.putImageData(id, 0, 0); drawStars(lx, dust, t, { color: o.dustColor || '#b9f5c9', warm: '#ffffff' });
        lowDraw(ctx, low, W, H);
        if (o.light !== false) softLight(ctx, W, H, W / 2, H * 0.42, Math.max(W, H) * 0.6, 'rgba(255,255,255,A)', 0.08);
      },
    };
  },
  // blueprint grid: blue with thin whole-pixel lines; scroll: [px/s, px/s]
  grid(o, W, H) {
    const cell = o.cell ?? Math.round(Math.min(W, H) / 12), lw = o.lw ?? 2;
    return {
      draw(ctx, t) {
        ctx.fillStyle = o.base || '#1b4a98'; ctx.fillRect(0, 0, W, H);
        if (o.light !== false) softLight(ctx, W, H, W / 2, H * 0.45, Math.max(W, H) * 0.62, o.lightColor || 'rgba(90,150,255,A)', o.lightAlpha ?? 0.3);
        const sc = o.scroll || [0, 0];
        gridLines(ctx, W, H, cell, o.line || 'rgba(160,200,255,0.22)', lw, Math.floor(t * sc[0]), Math.floor(t * sc[1]));
        if (o.major) gridLines(ctx, W, H, cell * o.major, o.majorLine || 'rgba(190,220,255,0.3)', lw + 1, Math.floor(t * sc[0]), Math.floor(t * sc[1]));
      },
    };
  },
  paper(o, W, H) { return KINDS.grid({ base: '#f2e8cf', line: 'rgba(150,120,60,0.16)', lightColor: 'rgba(255,250,235,A)', lightAlpha: 0.7, ...o }, W, H); },
  dark(o, W, H) { return KINDS.grid({ base: '#0c1020', line: 'rgba(120,160,255,0.09)', lightColor: 'rgba(60,90,170,A)', lightAlpha: 0.35, ...o }, W, H); },
  // a solid colour panel with a soft centre light, optional pixel border
  panel(o, W, H) {
    return {
      draw(ctx, t) {
        ctx.fillStyle = o.color || '#e24a3b'; ctx.fillRect(0, 0, W, H);
        if (o.light !== false) softLight(ctx, W, H, W / 2, H * 0.44, Math.max(W, H) * 0.6, o.lightColor || 'rgba(255,200,170,A)', o.lightAlpha ?? 0.35);
        if (o.pulse) { const k = Math.max(0, Math.sin(t * Math.PI * 2 * (o.pulse.rate ?? 2))); ctx.fillStyle = o.pulse.color || 'rgba(255,255,255,0.08)'; ctx.globalAlpha = k; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
      },
    };
  },
  // pixel moon surface: black sky, blinking stars, a small Earth, grey ground with craters
  moonscape(o, W, H) {
    const px = o.px ?? PXDEF, w = W / px, h = H / px, R = RNG('moonscape', o.seed ?? 5), hz = Math.round(h * (o.horizon ?? 0.66));
    const base = cached(`moonscape|${w}|${h}|${hz}|${o.seed}`, () => {
      const c = canvas(w, h), x = c.getContext('2d'); x.drawImage(ditherGradient(w, h, '#020309', '#0b1022', 4), 0, 0);
      const ground = ['#a7a49d', '#918e87', '#7b7972', '#66645e'];
      const prof = (i) => hz + Math.round(Math.sin(i * 0.09 + 1) * 1.6 + Math.sin(i * 0.23) * 0.8);
      for (let i = 0; i < w; i++) for (let j = prof(i); j < h; j++) { const k = (j - hz) / (h - hz), band = Math.min(3, Math.floor(k * 4 + (BAYER[(j % 4) * 4 + (i % 4)] - 0.5) * 0.9)); x.fillStyle = ground[Math.max(0, band)]; x.fillRect(i, j, 1, 1); }
      for (let n = 0; n < (o.craters ?? 9); n++) { const cx = R.i(4, w - 5), cy = R.i(hz + 6, h - 4), rx = R.i(3, 9), ry = Math.max(1, Math.round(rx * 0.32)); for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) { const e = (i * i) / (rx * rx) + (j * j) / (ry * ry); if (e > 1) continue; x.fillStyle = e > 0.55 ? (j < 0 ? '#57554f' : '#b9b6ae') : '#74726b'; x.fillRect(cx + i, cy + j, 1, 1); } }
      return c;
    });
    const low = canvas(w, h), lx = low.getContext('2d'), list = stars(R, o.stars ?? Math.round(w * hz / 200), w, hz);
    const earth = o.earth === false ? null : moonArt(o.earthR ?? 7, { color: '#3d7fd9', dark: '#2fa35e', shadow: '#1d3f80', light: '#e9f2ff', craters: 6, seed: 11 });
    return {
      draw(ctx, t) {
        lx.drawImage(base, 0, 0); lx.save(); lx.beginPath(); lx.rect(0, 0, w, hz); lx.clip(); drawStars(lx, list, t); lx.restore();
        if (earth) lx.drawImage(earth, Math.round(w * (o.earthX ?? 0.78)), Math.round(h * (o.earthY ?? 0.12)));
        lowDraw(ctx, low, W, H);
      },
    };
  },
};
export const KIND_NAMES = Object.keys(KINDS);
