// The computer that landed on the Moon: the Apollo Guidance Computer, as a pixel-spec explainer.
// Sources (each fact checked against at least two):
// - NASA, "Computers in Spaceflight: The NASA Experience", ch. 2-5 (AGC hardware: 70.1 lb, 1 MHz clock, 2K erasable,
//   36K words of core rope in six modules, wire through a core = 1, around it = 0, DSKY): https://www.nasa.gov/wp-content/uploads/static/history/computers/Ch2-5.html
// - NASA, "Computers in Spaceflight", ch. 2-7 (the verb-noun system on the DSKY): https://www.nasa.gov/wp-content/uploads/static/history/computers/Ch2-7.html
// - Wikipedia, "Apollo Guidance Computer" (2.048 MHz crystal divided to a 1.024 MHz clock, 2,048 words erasable,
//   36,864 words rope, MIT Instrumentation Laboratory, verb and noun codes, 1202 and 1201 alarms): https://en.wikipedia.org/wiki/Apollo_Guidance_Computer
// - Smithsonian National Air and Space Museum, "The Rope Mother Margaret Hamilton" (4 KB read-write and 72 KB read-only
//   memory, through = one, bypass = zero, most rope weavers were women): https://airandspace.si.edu/stories/editorial/rope-mother-margaret-hamilton
// - Smithsonian NASM, "Keyboard, Display (DSKY), Apollo" (verb-noun sequence): https://www.si.edu/object/keyboard-display-dsky-apollo:nasm_A19720317000
// - MIT News, "Behind the scenes of the Apollo mission at MIT", 2019 (rope woven near Boston, mostly by women; 0 outside, 1 through): https://news.mit.edu/2019/behind-scenes-apollo-mission-0718
// - MIT AeroAstro, "MIT and Apollo" (70 pounds): https://web.mit.edu/aeroastro/news/magazine/aeroastro6/mit-apollo.html
// - MIT News, "Recalling the 'Giant Leap'", 2009 (1201/1202, overload, only the highest priority jobs kept): https://news.mit.edu/2009/apollo-vign-0717
// - NASA Apollo Lunar Surface Journal, "The First Lunar Landing" and "Apollo 11 Program Alarms" (1202 then 1201, overload,
//   secondary data ignored, landing went on): https://www.nasa.gov/history/alsj/a11/a11.landing.html
// - NASA, "Apollo by the Numbers" (first alarm at 102:38:22, computer overload, safe to continue): https://www.nasa.gov/wp-content/uploads/2023/04/sp-4029.pdf
// The AGC and DSKY below are our own simplified models, not copies of the real drawings.
const { scenes, THREE, core, hero } = PIX;
const { mesh, geo, mat, flat, group, liveTex, canvasTex, clamp, lerp, EASE } = core;
const { C } = PIX.ui;

// ---------- models ----------
const GOLD = '#b8913e';
function agcModel(S, { open = false } = {}) {
  const root = new THREE.Group(), gold = mat(GOLD, 'gold'), goldLite = mat('#c9a95a', 'gold'), dark = mat('#2a2c31', { preset: 'plastic', roughness: 0.5 }), steel = mat('#9aa1aa', 'brushed'), rubber = mat('#18191c', 'rubber');
  const L = 2.0, D = 1.05, Hh = 0.42, th = 0.04;
  const base = group(root);
  if (open) { // an open tray so the modules show when the lid comes off
    base.add(mesh(geo.box(L, th, D), gold, { at: [0, -Hh / 2 + th / 2, 0] }));
    for (const z of [-1, 1]) base.add(mesh(geo.box(L, Hh, th), gold, { at: [0, 0, z * (D / 2 - th / 2)] }));
    for (const x of [-1, 1]) base.add(mesh(geo.box(th, Hh, D), gold, { at: [x * (L / 2 - th / 2), 0, 0] }));
  } else base.add(mesh(geo.rbox(L, Hh, D, 0.035), gold));
  for (const z of [-1, 1]) { // mounting flanges with bolts
    base.add(mesh(geo.rbox(L + 0.14, 0.035, 0.12, 0.012), goldLite, { at: [0, -Hh / 2 + 0.02, z * (D / 2 + 0.05)] }));
    for (let i = 0; i < 6; i++) base.add(mesh(geo.cyl(0.022, 0.022, 0.03, 12), steel, { at: [-L / 2 + 0.12 + i * ((L - 0.24) / 5), -Hh / 2 + 0.05, z * (D / 2 + 0.07)] }));
  }
  // connectors on the front face
  for (let i = 0; i < 3; i++) {
    const cx = -0.55 + i * 0.36, c = mesh(geo.cyl(0.085, 0.085, 0.07, 28), steel, { at: [cx, -0.02, D / 2 + 0.03], rot: [Math.PI / 2, 0, 0] }); base.add(c);
    base.add(mesh(geo.cyl(0.058, 0.058, 0.075, 24), rubber, { at: [cx, -0.02, D / 2 + 0.04], rot: [Math.PI / 2, 0, 0] }));
  }
  const plate = canvasTex('agc-plate', 512, 160, (x, w, h) => { x.fillStyle = '#e9e2cf'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b1b1b'; x.font = '32px PSLabel'; x.fillText('GUIDANCE', 26, 62); x.fillText('COMPUTER', 26, 112); x.fillRect(320, 40, 160, 6); x.fillRect(320, 64, 120, 6); x.fillRect(320, 88, 150, 6); x.fillRect(320, 112, 100, 6); });
  base.add(mesh(geo.box(0.5, 0.16, 0.012), mat('#ffffff', { preset: 'matte', map: plate }), { at: [0.62, -0.01, D / 2 + 0.006] }));
  // lid with raised module caps and corner bolts
  const lid = group(root, [0, Hh / 2 + 0.035, 0]);
  lid.add(mesh(geo.rbox(L - 0.02, 0.07, D - 0.02, 0.025), goldLite));
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) lid.add(mesh(geo.rbox(0.56, 0.035, 0.36, 0.015), gold, { at: [-0.62 + c * 0.62, 0.045, -0.2 + r * 0.4] }));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lid.add(mesh(geo.cyl(0.03, 0.03, 0.03, 14), steel, { at: [x * (L / 2 - 0.07), 0.045, z * (D / 2 - 0.07)] }));
  // the insides (only seen in the exploded view)
  const inside = { ropes: [], logic: [], erasable: null, clock: null };
  if (open) {
    const ropeTex = canvasTex('rope-weave', 256, 256, (x, w, h) => { x.fillStyle = '#3a2a1c'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d98c45'; x.lineWidth = 3; for (let i = 0; i < 18; i++) { x.beginPath(); for (let j = 0; j <= 16; j++) x.lineTo(j * 16, i * 14 + 7 + ((i + j) % 2 ? 4 : -4)); x.stroke(); } x.fillStyle = '#6d6a64'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.beginPath(); x.arc(16 + i * 32, 16 + j * 32, 6, 0, 7); x.fill(); } });
    const ropeTop = mat('#ffffff', { preset: 'plastic', map: ropeTex, roughness: 0.55 });
    for (let i = 0; i < 6; i++) { const g = group(root, [0.12 + i * 0.145, 0, -0.05]); g.add(mesh(geo.rbox(0.12, 0.34, 0.8, 0.012), dark)); g.add(mesh(geo.box(0.1, 0.012, 0.74), ropeTop, { at: [0, 0.176, 0] })); inside.ropes.push(g); }
    for (let i = 0; i < 7; i++) { const g = group(root, [-0.86 + i * 0.12, 0, -0.05]); g.add(mesh(geo.rbox(0.09, 0.32, 0.82, 0.01), mat('#33463a', 'plastic'))); g.add(mesh(geo.box(0.07, 0.01, 0.7), goldLite, { at: [0, 0.165, 0] })); inside.logic.push(g); }
    inside.erasable = group(root, [-0.02, 0, -0.05]); inside.erasable.add(mesh(geo.rbox(0.12, 0.3, 0.8, 0.012), mat('#4b5a75', 'plastic')));
    inside.clock = group(root, [0.62, 0.02, 0.38]); inside.clock.add(mesh(geo.cyl(0.07, 0.07, 0.16, 20), steel));
  }
  return { root, base, lid, ...inside };
}

// seven-segment digits for the DSKY display
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', '+': 'g' };
function seg7(x, ch, X, Y, w, h, on = '#7dffa0', off = 'rgba(125,255,160,0.07)') {
  const t = Math.max(3, w * 0.16), S = SEG[ch] || '', R = (a, rx, ry, rw, rh) => { x.fillStyle = S.includes(a) ? on : off; x.fillRect(X + rx, Y + ry, rw, rh); };
  R('a', t, 0, w - 2 * t, t); R('g', t, h / 2 - t / 2, w - 2 * t, t); R('d', t, h - t, w - 2 * t, t);
  R('f', 0, t, t, h / 2 - t); R('b', w - t, t, t, h / 2 - t); R('e', 0, h / 2, t, h / 2 - t); R('c', w - t, h / 2, t, h / 2 - t);
  if (ch === '+') { x.fillStyle = on; x.fillRect(X + w / 2 - t / 2, Y + h * 0.22, t, h * 0.56); }
}
// DSKY: display (live texture), status lamps, 19 keys. state(t) -> { prog, verb, noun, r1, r2, r3, lamps: { PROG: true }, press: 'VERB' }
function dskyModel(S, state) {
  const root = new THREE.Group(), body = mat('#bdb7a8', { preset: 'matte', roughness: 0.62 }), bezel = mat('#8d887c', 'brushed'), key = mat('#ece7da', 'soft'), black = mat('#141416', 'rubber');
  root.add(mesh(geo.rbox(1.12, 1.18, 0.6, 0.05), body, { at: [0, 0, -0.3] }));
  // display window
  const disp = liveTex(512, 420, (x, w, h, t) => {
    const s = state(t); x.fillStyle = '#060a08'; x.fillRect(0, 0, w, h);
    const lab = (txt, X, Y, lit = true) => { x.fillStyle = lit ? '#58d98a' : '#1d3b28'; x.fillRect(X, Y, 110, 34); x.fillStyle = '#062010'; x.font = '24px PSLabel'; x.textBaseline = 'middle'; x.fillText(txt, X + 10, Y + 18); };
    lab('PROG', 380, 14, true); lab('VERB', 30, 120, true); lab('NOUN', 380, 120, true);
    const dg = (str, X, Y, cw = 46, ch = 70) => { [...str].forEach((c, i) => seg7(x, c, X + i * (cw + 12), Y, cw, ch)); };
    dg(s.prog ?? '63', 380, 56); dg(s.verb ?? '16', 30, 160); dg(s.noun ?? '68', 380, 160);
    x.fillStyle = 'rgba(125,255,160,0.35)'; for (const yy of [248, 330]) x.fillRect(20, yy - 8, w - 40, 4);
    dg(s.r1 ?? '+00000', 40, 252, 52, 64); dg(s.r2 ?? '+00000', 40, 334, 52, 64);
  });
  const dispMat = flat('#ffffff', { map: disp.tex }); S.every((t) => disp.update(Math.round(t * 30) / 30));
  root.add(mesh(geo.rbox(0.62, 0.5, 0.04, 0.02), bezel, { at: [0.2, 0.28, 0.005] }));
  root.add(mesh(geo.plane(0.56, 0.46), dispMat, { at: [0.2, 0.28, 0.027], cast: false }));
  // status lamps (left of the display)
  const lamps = liveTex(256, 420, (x, w, h, t) => {
    const s = state(t), names = ['UPLINK', 'NO ATT', 'STBY', 'KEY REL', 'OPR ERR', 'TEMP', 'GIMBAL', 'PROG', 'RESTART', 'TRACKER'];
    x.fillStyle = '#26282c'; x.fillRect(0, 0, w, h);
    names.forEach((n, i) => { const c = i % 2, r = Math.floor(i / 2), X = 10 + c * 123, Y = 10 + r * 81, lit = s.lamps && s.lamps[n]; x.fillStyle = lit ? (n === 'PROG' || n === 'RESTART' ? '#ffb02e' : '#f3f0e6') : '#55575c'; x.fillRect(X, Y, 113, 71); x.fillStyle = lit ? '#2a1600' : '#2e3034'; x.font = '18px PSLabel'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, X + 56, Y + 37); });
  });
  S.every((t) => lamps.update(Math.round(t * 30) / 30));
  root.add(mesh(geo.rbox(0.32, 0.5, 0.04, 0.02), bezel, { at: [-0.34, 0.28, 0.005] }));
  root.add(mesh(geo.plane(0.28, 0.46), flat('#ffffff', { map: lamps.tex }), { at: [-0.34, 0.28, 0.027], cast: false }));
  // keys: VERB/NOUN on the left, 5 x 3 in the middle, ENTR/RSET on the right
  const layout = [['+', '7', '8', '9', 'CLR'], ['-', '4', '5', '6', 'PRO'], ['0', '1', '2', '3', 'KEY REL']], keys = {};
  const kTex = (name) => canvasTex(`key|${name}`, 128, 128, (x, w, h) => { x.fillStyle = '#ece7da'; x.fillRect(0, 0, w, h); x.fillStyle = '#16161a'; x.textAlign = 'center'; x.textBaseline = 'middle'; const f = name.length > 3 ? 24 : name.length > 1 ? 32 : 58; x.font = `${f}px PSLabel`; if (name === 'KEY REL') { x.fillText('KEY', 64, 48); x.fillText('REL', 64, 84); } else x.fillText(name, 64, 66); });
  const addKey = (name, x, y, w, h) => { const g = group(root, [x, y, 0.02]); g.add(mesh(geo.rbox(w, h, 0.06, 0.012), key)); g.add(mesh(geo.plane(w * 0.92, h * 0.92), mat('#ffffff', { preset: 'soft', map: kTex(name) }), { at: [0, 0, 0.031], cast: false })); keys[name] = g; };
  const kw = 0.118, gap = 0.016, x0 = -0.5 + kw * 1.5;
  layout.forEach((rowK, r) => rowK.forEach((n, c) => addKey(n, -0.22 + c * (kw + gap) - 0.02, -0.08 - r * (kw + gap), kw, kw)));
  addKey('VERB', -0.45, -0.14, kw, kw * 1.45); addKey('NOUN', -0.45, -0.34, kw, kw * 1.45);
  addKey('ENTR', 0.47, -0.14, kw, kw * 1.45); addKey('RSET', 0.47, -0.34, kw, kw * 1.45);
  root.add(mesh(geo.box(1.0, 0.52, 0.02), black, { at: [0, -0.23, -0.005] }));
  S.every((t) => { const p = state(t).press; for (const [n, g] of Object.entries(keys)) g.position.z = n === p ? 0.0 : 0.02; });
  return { root, keys };
}

// a crystal oscillator can (the clock's heartbeat)
function crystalModel() {
  const root = new THREE.Group(), steel = mat('#c4c9d0', 'metal'), lead = mat('#d8b764', 'gold'), base = mat('#20242b', 'plastic');
  root.add(mesh(geo.rbox(1.0, 0.82, 0.34, 0.15, 6), steel));
  root.add(mesh(geo.rbox(1.08, 0.1, 0.42, 0.04), base, { at: [0, -0.45, 0] }));
  for (const x of [-0.24, 0.24]) root.add(mesh(geo.cyl(0.028, 0.028, 0.8, 10), lead, { at: [x, -0.9, 0] }));
  return root;
}
// one rope memory module: a dark block with the woven top showing
function ropeModule() {
  const root = new THREE.Group();
  const tex = canvasTex('rope-big', 512, 512, (x, w, h) => { x.fillStyle = '#2b2119'; x.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { x.strokeStyle = i % 3 ? '#d98c45' : '#f2b46c'; x.lineWidth = 3; x.beginPath(); for (let j = 0; j <= 32; j++) x.lineTo(j * 16, i * 20 + 10 + ((i + j) % 2 ? 5 : -5)); x.stroke(); } x.fillStyle = '#77736b'; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { x.beginPath(); x.arc(21 + i * 42, 21 + j * 42, 9, 0, 7); x.fill(); x.fillStyle = '#2b2119'; x.beginPath(); x.arc(21 + i * 42, 21 + j * 42, 4, 0, 7); x.fill(); x.fillStyle = '#77736b'; } });
  root.add(mesh(geo.rbox(0.9, 0.5, 1.5, 0.04), mat('#2c2f36', { preset: 'plastic', roughness: 0.5 })));
  root.add(mesh(geo.box(0.8, 0.02, 1.4), mat('#ffffff', { preset: 'plastic', map: tex, roughness: 0.5 }), { at: [0, 0.255, 0] }));
  for (let i = 0; i < 12; i++) root.add(mesh(geo.box(0.04, 0.16, 0.04), mat('#d8b764', 'gold'), { at: [-0.33 + i * 0.06, -0.31, 0.6] }));
  return root;
}
// ferrite cores on a row with wires woven through (1) or around (0) them
function weave(S, { cores = 6, wires = [[1, 0, 1, 1, 0, 1], [0, 1, 1, 0, 1, 0], [1, 1, 0, 1, 0, 0], [0, 0, 1, 0, 1, 1]], spacing = 0.62, live = 3, draw = [0, 1] } = {}) {
  const root = new THREE.Group(), ferrite = mat('#3b3d42', { preset: 'plastic', roughness: 0.35 }), copper = mat('#d4813a', { preset: 'metal', roughness: 0.3 }), copperHi = mat('#ffb05a', { preset: 'metal', roughness: 0.25, emissive: '#5a2a00', emissiveIntensity: 0.6 });
  const x0 = -((cores - 1) * spacing) / 2;
  for (let i = 0; i < cores; i++) root.add(mesh(geo.torus(0.22, 0.065, 20, 48), ferrite, { at: [x0 + i * spacing, 0, 0], rot: [0, Math.PI / 2, 0] }));
  let needle = null;
  wires.forEach((bits, j) => {
    const pts = [new THREE.Vector3(x0 - spacing, 0, 0)], a = (j / wires.length) * Math.PI * 2 + 0.6, off = 0.045;
    bits.forEach((b, i) => { const cx = x0 + i * spacing; if (b) { pts.push(new THREE.Vector3(cx, Math.sin(a) * off, Math.cos(a) * off)); } else { pts.push(new THREE.Vector3(cx - spacing * 0.32, Math.sin(a) * 0.2, Math.cos(a) * 0.2)); pts.push(new THREE.Vector3(cx, Math.sin(a) * 0.42, Math.cos(a) * 0.42)); pts.push(new THREE.Vector3(cx + spacing * 0.32, Math.sin(a) * 0.2, Math.cos(a) * 0.2)); } });
    pts.push(new THREE.Vector3(x0 + cores * spacing, 0, 0));
    const curve = new THREE.CatmullRomCurve3(pts), segs = 240, tube = new THREE.TubeGeometry(curve, segs, 0.018, 8, false);
    const m = mesh(tube, j === live ? copperHi : copper); root.add(m);
    if (j === live) {
      const nd = mesh(geo.cone(0.03, 0.22, 12), mat('#e8ecf2', 'metal')); root.add(nd); needle = nd;
      const t0 = S.time(draw[0]), t1 = S.time(draw[1]);
      S.every((t) => { const k = clamp((t - t0) / Math.max(0.01, t1 - t0)), n = Math.max(1, Math.floor(k * segs)); tube.setDrawRange(0, n * 8 * 6); const p = curve.getPointAt(Math.min(0.999, k)), d = curve.getTangentAt(Math.min(0.999, k)); nd.position.copy(p).addScaledVector(d, 0.1); nd.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); });
    }
  });
  return { root, needle, x0, spacing };
}
// a pixel-art lunar lander drawn in 2D, settling onto the ground with a dust burst
function lander2D(S, { land, x = 0.5, ground = 0.66 }) {
  const { LANDER, LANDER_PAL, sprite } = PIX.pixel, s = Math.round(S.u * (S.wide ? 1.5 : 2.0)), w = LANDER[0].length * s, h = LANDER.length * s;
  S.draw((ctx, t, E) => {
    const k = clamp(t / Math.max(0.1, land)), y = lerp(E.H * 0.18, E.H * ground - h + s * 2, EASE.out(k)), X = Math.round(E.W * x - w / 2), Y = Math.round(y / s) * s;
    if (t > land) { const d = clamp((t - land) / 0.9); ctx.fillStyle = '#c9c6be'; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI, r = s * (3 + d * 16), px = E.W * x + Math.cos(a) * r * 1.6 * (i % 2 ? 1 : -1), py = E.H * ground - Math.sin(a) * r * 0.25; ctx.globalAlpha = (1 - d) * 0.9; ctx.fillRect(Math.round(px / s) * s, Math.round(py / s) * s, s, s); } ctx.globalAlpha = 1; }
    else { ctx.fillStyle = '#ffd27a'; const fl = Math.floor(t * 12) % 2; ctx.fillRect(Math.round(E.W * x - s), Y + h, s * 2, s * (2 + fl)); }
    sprite(ctx, LANDER, LANDER_PAL, X, Y, s);
  }, { at: 0 });
}
const lay = (S, tall, wide) => (S.wide ? wide : tall);

// ---------- shots ----------
scenes.hook = (S) => { // "This 70-pound box helped land the first people on the Moon."
  S.bg('space', { moon: { x: lay(S, 0.74, 0.8), y: lay(S, 0.27, 0.32), r: 17, px: lay(S, 13, 12) } });
  S.studio({ shadow: false, rim: 2.4 });
  const agc = agcModel(S), drop = new THREE.Group(); drop.add(agc.root); S.add(drop); agc.root.rotation.set(14 * Math.PI / 180, -32 * Math.PI / 180, 0); S.float(agc.root, { spin: -0.1 });
  S.every((t) => { drop.position.y = (1 - EASE.steps(t / 0.42, 6, EASE.back)) * 2.2; }); // drops in, in a few retro steps
  S.cam.push({ look: [0, 0.05, 0], from: lay(S, 9.4, 6.6), to: lay(S, 8.5, 6.0), dir: [0, 0.18, 1] }).shift(lay(S, 0, -0.14), lay(S, 0.06, 0.04));
  S.title(['AGC'], { x: lay(S, 0.08, 0.07), y: lay(S, 0.1, 0.1), size: 7.2, at: 0 });
  S.term('apollo guidance computer', { x: lay(S, 0.08, 0.07), y: lay(S, 0.178, 0.25), size: 4.6, at: 0.2 });
  S.tag('70 LB', { x: lay(S, 0.3, 0.2), y: lay(S, 0.36, 0.72), at: '70-pound', rot: -4 });
  S.sfx('whoosh', 0);
};
scenes.meet = (S) => { // "Meet the Apollo Guidance Computer, designed at MIT."
  S.bg('stripes', {});
  S.studio({ shadow: 'wall' });
  const agc = agcModel(S); S.add(agc.root, { rot: [16, 0, 0] });
  S.cam.orbit({ center: [0, 0, 0], from: -38, to: 18, radius: lay(S, 9.6, 6.2), height: 1.6, fov: 32 }).shift(lay(S, 0, 0.16), lay(S, 0.06, 0.06));
  S.term('apollo guidance computer', { x: lay(S, 0.08, 0.07), y: lay(S, 0.12, 0.12), size: 4.6, at: 0.1 });
  S.title(['DESIGNED AT', { text: 'MIT', invert: true }], { x: lay(S, 0.08, 0.07), y: lay(S, 0.17, 0.2), size: 7.2, at: 'designed', cps: 30 });
};
scenes.clock = (S) => { // "Its clock ticked about a million times a second."
  S.bg('dark', {});
  S.studio({ shadow: 'wall', key: 2.6 });
  const xtal = crystalModel(); S.add(xtal, { at: [0, 0.1, 0], rot: [8, -28, 6] }); S.float(xtal, { spin: 0.38, amp: 0.05 });
  S.cam.push({ look: [0, -0.1, 0], from: lay(S, 7.2, 6.0), to: lay(S, 6.4, 5.3) }).shift(lay(S, 0, -0.2), lay(S, 0.16, 0.04));
  S.win({ title: 'CLOCK.EXE', x: lay(S, 0.5, 0.66), y: lay(S, 0.22, 0.42), w: lay(S, 74, 62), theme: 'dark', at: 0.05, rows: [
    { text: '1.024 MHz', size: 7, color: C.orange },
    { wave: (x, t) => (Math.floor(x * 14 + t * 18) % 2 ? 1 : -1), h: 9, color: C.cyan },
    { kv: ['TICKS / SEC', (t) => Math.round(1024000 * EASE.out(clamp((t - S.at('million')) / 0.8))).toLocaleString('en-US')], size: 4.2 },
  ] });
  S.label(xtal, 'CRYSTAL', { sub: '2.048 MHz / 2', x: lay(S, 0.08, 0.08), y: lay(S, 0.45, 0.8), at: 0.5, align: 'left' });
};
scenes.ram = (S) => { // "Its working memory held just 2,048 words."
  S.bg('grid', { major: 4 });
  S.studio({ shadow: 'wall', wallDist: 1.4 });
  const agc = agcModel(S, { open: true }); S.add(agc.root, { at: [0, -0.15, 0], rot: [0, -24, 0] });
  S.explode([{ obj: agc.lid, by: [0, 1.35, -0.2] }, ...agc.logic.map((o, i) => ({ obj: o, by: [-0.18, 0.32, 0], delay: 0.03 * i })), ...agc.ropes.map((o, i) => ({ obj: o, by: [0.22, 0.5, 0], delay: 0.04 * i })), { obj: agc.erasable, by: [0, 0.95, 0.45] }, { obj: agc.clock, by: [0.15, 0.3, 0.3] }], { at: 0.1, dur: 0.9 });
  S.cam.orbit({ center: [0, 0.25, 0], from: 14, to: -6, radius: lay(S, 9.4, 6.6), height: 3.0, look: [0, 0, 0] }).shift(lay(S, 0, -0.16), lay(S, 0.06, 0.08));
  S.label(agc.logic[2], 'LOGIC', { sub: 'NOR gate chips', x: lay(S, 0.07, 0.06), y: lay(S, 0.6, 0.62), at: 0.7 });
  S.label(agc.ropes[4], 'ROPE x6', { sub: 'programs', x: lay(S, 0.93, 0.6), y: lay(S, 0.29, 0.25), at: 1.0, align: 'right' });
  S.label(agc.erasable, 'ERASABLE', { sub: '2,048 words', x: lay(S, 0.07, 0.06), y: lay(S, 0.29, 0.25), at: '2,048', color: C.orange });
  S.count(2048, { x: lay(S, 0.5, 0.78), y: lay(S, 0.165, 0.44), size: 11, label: 'WORDS OF RAM', at: '2,048', dur: 0.7 });
};
scenes.rope = (S) => { // "Its programs lived in 36,864 words of rope memory."
  S.bg('space', { moon: false, top: '#060b1e', bottom: '#14285a' });
  S.studio({ shadow: false, rim: 2.2 });
  const mod = ropeModule(); S.add(mod, { at: [0, 0, 0], rot: [24, -30, 0] }); S.float(mod, { spin: 0.22 });
  S.cam.push({ look: [0, 0, 0], from: lay(S, 9.6, 6.8), to: lay(S, 8.8, 6.2) }).shift(lay(S, 0, -0.24), lay(S, -0.22, 0.02));
  const cards = (S.wide ? [0.555, 0.81] : [0.265, 0.655]), cy = lay(S, 0.555, 0.52), cw = lay(S, 37, 34);
  const card = (title, theme, n, rw, kb, at) => S.win({ title, x: cards[theme === 'cream' ? 0 : 1], y: cy, w: cw, theme, group: 'vs', at, rows: [{ text: n, size: 4.6 }, { text: 'WORDS', size: 4.2 }, { text: rw, size: 3.2, font: 'label', color: theme === 'cream' ? '#8a7f68' : '#7a4a08' }, { kv: ['ABOUT', kb], size: 4.6 }] });
  card('ERASABLE', 'cream', '2,048', 'READ + WRITE', '4 KB', 0.05);
  card('ROPE', 'orange', '36,864', 'READ ONLY', '72 KB', '36,864');
  S.vs({ x: (cards[0] + cards[1]) / 2, y: cy - lay(S, 0.148, 0.27), group: 'vs', at: '36,864', size: 7.2 });
};
scenes.woven = (S) => { // "And that rope was woven by hand, mostly by women near Boston."
  S.bg('panel', { color: '#d9432f' });
  S.studio({ shadow: 'wall', shadowOpacity: 0.18 });
  const wv = weave(S, { draw: [0.2, S.dur - 0.2] }); S.add(wv.root, { rot: [18, -18, 0] });
  S.cam.orbit({ center: [0, 0, 0], from: -14, to: 10, radius: lay(S, 6.4, 4.6), height: 0.9, fov: 32 }).shift(lay(S, 0, 0.12), lay(S, 0.07, 0.08));
  S.cursor([{ t: 0.2, at: wv.needle }, { t: S.dur, at: wv.needle }], { lead: 0.2 });
  S.title(['WOVEN', { text: 'BY HAND', invert: true }], { x: lay(S, 0.08, 0.07), y: lay(S, 0.11, 0.12), size: 7.2, at: 'woven', cps: 30 });
  S.term('mostly women, near boston', { x: lay(S, 0.08, 0.07), y: lay(S, 0.29, 0.38), size: 4.6, at: 'women', color: '#fff2d0' });
};
scenes.bits = (S) => { // "A wire through a tiny magnetic ring was a 1. A wire around it was a 0."
  S.bg('paper', {});
  S.studio({ shadow: 'wall', wallDist: 0.9, shadowOpacity: 0.16 });
  const ferrite = mat('#3b3d42', { preset: 'plastic', roughness: 0.35 }), copper = mat('#d4813a', { preset: 'metal', roughness: 0.3 });
  const A = mesh(geo.torus(0.3, 0.1, 24, 64), ferrite, { at: [-0.62, 0, 0], rot: [0, Math.PI / 2 - 0.65, 0] }), B = mesh(geo.torus(0.3, 0.1, 24, 64), ferrite, { at: [0.62, 0, 0], rot: [0, Math.PI / 2 - 0.65, 0] });
  S.add(A); S.add(B);
  const curve = new THREE.CatmullRomCurve3([[-2.2, 0, 0], [-1.2, 0, 0], [-0.62, 0, 0], [0, 0, 0], [0.3, -0.42, 0.1], [0.62, -0.66, 0.16], [0.94, -0.42, 0.1], [1.3, 0, 0], [2.2, 0, 0]].map((p) => new THREE.Vector3(...p)));
  const tube = new THREE.TubeGeometry(curve, 300, 0.028, 10, false); S.add(mesh(tube, copper));
  const tA = S.at('through'), tB = S.at('around');
  S.every((t) => { const k = t < tB ? lerp(0, 0.46, clamp((t - tA + 0.3) / 0.9)) : lerp(0.46, 1, clamp((t - tB + 0.2) / 1.0)); tube.setDrawRange(0, Math.max(1, Math.floor(k * 300)) * 10 * 6); });
  S.cam.move({ from: { pos: [lay(S, 0.3, 0.2), 1.0, lay(S, 8.2, 5.0)], look: [0, -0.15, 0], fov: 30 }, to: { pos: [lay(S, -0.2, -0.2), 0.8, lay(S, 7.6, 4.6)], look: [0, -0.15, 0], fov: 30 } }).shift(0, lay(S, -0.04, 0.02));
  const dig = (txt, obj, at, col) => S.draw((ctx, t, E) => { const k = PIX.ui.pop(t, S.time(at)); if (k <= 0) return; const p = E.project(obj), s = Math.round(E.u * 12 / 8) * 8; ctx.translate(p.x, p.y - E.u * lay(S, 15, 17)); ctx.scale(k, k); PIX.ui.hardText(ctx, txt, 0, 0, { size: s, color: col, align: 'center', ow: 0.07, shadow: 0.1 }); }, { at: 0 });
  dig('1', A, '1', C.orange); dig('0', B, '0', C.cyan);
  S.label(A, 'THROUGH', { sub: 'reads as 1', x: lay(S, 0.07, 0.1), y: lay(S, 0.6, 0.76), at: 'through', color: '#1d5fd6', textColor: C.ink });
  S.label(B, 'AROUND', { sub: 'reads as 0', x: lay(S, 0.85, 0.9), y: lay(S, 0.6, 0.76), at: 'around', color: '#1d5fd6', textColor: C.ink, align: 'right' });
  S.sfx('coin', S.at('1')); S.sfx('coin', S.at('0'));
};
scenes.dsky = (S) => { // "The crew talked to it on a keypad, typing a verb and a noun."
  S.bg('stripes', { a: '#1d4f9a', b: '#19447f', dustColor: '#bfe0ff' });
  S.studio({ shadow: 'wall', wallDist: 1.0 });
  const tv = S.at('verb'), tn = S.at('noun');
  const d = dskyModel(S, (t) => ({ prog: '63', verb: t > tv + 0.15 ? '16' : '  ', noun: t > tn + 0.15 ? '68' : '  ', r1: '+00000', r2: '+00000', press: (t > tv && t < tv + 0.15) ? 'VERB' : (t > tn && t < tn + 0.15) ? 'NOUN' : null, lamps: {} }));
  S.add(d.root, { rot: [0, 14, 0] });
  S.cam.push({ look: [0, 0.02, 0], from: lay(S, 5.2, 4.2), to: lay(S, 4.5, 3.7), dir: [0.12, 0.1, 1] }).shift(lay(S, 0, -0.16), lay(S, 0.03, 0.04));
  S.cursor([{ t: 0.3, at: [0.82, 0.62] }, { t: tv, at: d.keys.VERB, click: true }, { t: tn, at: d.keys.NOUN, click: true }, { t: S.dur, at: d.keys.NOUN }], { move: 0.4 });
  S.win({ title: 'DSKY.EXE', x: lay(S, 0.5, 0.75), y: lay(S, 0.15, 0.3), w: lay(S, 74, 60), theme: 'cream', at: 'keypad', rows: [{ kv: ['VERB', (t) => (t > tv ? 'THE ACTION' : '..')], size: 5 }, { kv: ['NOUN', (t) => (t > tn ? 'THE DATA' : '..')], size: 5 }] });
};
scenes.alarm = (S) => { // "Then, during the Apollo 11 landing, it flashed alarms: 1202. 1201."
  S.bg('panel', { color: '#c23a2c', pulse: { rate: 1.6, color: 'rgba(255,190,150,0.10)' } });
  S.studio({ shadow: 'wall', wallDist: 1.0 });
  const ta = S.at('alarms'), t1 = S.at('1202'), t2 = S.at('1201');
  const d = dskyModel(S, (t) => ({ prog: '63', verb: t > ta ? '05' : '16', noun: t > ta ? '09' : '68', r1: t > t2 ? ' 01201' : t > t1 ? ' 01202' : '+00000', r2: '+00000', lamps: { PROG: t > ta && Math.floor(t * 4) % 2 === 0, RESTART: t > t1 && Math.floor(t * 4 + 1) % 2 === 0 } }));
  S.add(d.root, { rot: [0, -16, 0] });
  S.cam.push({ look: [0.05, 0.05, 0], from: lay(S, 5.6, 4.3), to: lay(S, 4.8, 3.7), dir: [-0.1, 0.06, 1] }).shift(lay(S, 0, -0.2), lay(S, 0.12, 0.06));
  S.term('apollo 11 / lunar descent', { x: lay(S, 0.08, 0.07), y: lay(S, 0.1, 0.1), size: 4.6, at: 0.1, color: '#fff2d0' });
  S.term('PROGRAM ALARM', { x: lay(S, 0.08, 0.6), y: lay(S, 0.145, 0.22), size: 5.4, at: 'alarms', color: '#fff2d0', prompt: '! ' });
  S.tag('1202', { x: lay(S, 0.3, 0.64), y: lay(S, 0.245, 0.42), at: '1202', rot: -5, color: C.orange, size: 6.4 });
  S.tag('1201', { x: lay(S, 0.7, 0.84), y: lay(S, 0.245, 0.42), at: '1201', rot: 4, color: C.cream, size: 6.4 });
  for (const t of [ta, t1, t2]) { S.flash({ at: t, color: '#ffd9c9', alpha: 0.35 }); S.sfx('alarm', t); }
};
scenes.overload = (S) => { // "It was overloaded. So it dropped its low-priority jobs and kept the landing going."
  S.bg('dark', {});
  S.studio({ shadow: 'wall' });
  const td = S.at('dropped'), tk = S.at('kept');
  const agc = agcModel(S); S.add(agc.root, { rot: [18, -30, 0] }); S.float(agc.root, { spin: 0.1 });
  S.cam.push({ look: [0, 0, 0], from: lay(S, 10.8, 7.4), to: lay(S, 10.0, 6.8) }).shift(lay(S, 0, -0.22), lay(S, -0.06, 0.04)).shake(0.012);
  const load = (t) => (t < td ? lerp(0.55, 1.02, EASE.out(clamp(t / 0.9))) + Math.sin(t * 40) * 0.015 : lerp(1.0, 0.62, EASE.inOut(clamp((t - td) / 0.6))));
  S.gauge({ x: lay(S, 0.5, 0.7), y: lay(S, 0.245, 0.3), r: lay(S, 26, 20), value: load, zones: [{ from: 0, to: 0.7, color: 'rgba(91,227,143,0.55)' }, { from: 0.85, to: 1, color: 'rgba(233,71,59,0.9)' }], label: (t) => (load(t) > 0.9 ? 'OVERLOAD' : 'LOAD OK'), labelColor: (t) => (load(t) > 0.9 ? C.red : C.green), at: 0.05 });
  S.win({ title: 'JOBS.EXE', x: lay(S, 0.46, 0.7), y: lay(S, 0.605, 0.6), w: lay(S, 72, 60), theme: 'cream', at: 0.3, rows: [
    { item: 'LANDING', state: 'keep', right: 'KEEP', size: 4.5 },
    { item: 'HIGH PRIORITY', state: 'keep', right: 'KEEP', size: 4.5 },
    { item: 'LOW PRIORITY', state: (t) => (t > td ? 'drop' : 'none'), right: (t) => (t > td ? 'DROP' : 'WAIT'), size: 4.5 },
    { item: 'LOW PRIORITY', state: (t) => (t > td + 0.2 ? 'drop' : 'none'), right: (t) => (t > td + 0.2 ? 'DROP' : 'WAIT'), size: 4.5 },
  ] });
  S.sfx('alarm', 0.1); S.sfx('pop', td); S.sfx('coin', tk);
};
scenes.landed = (S) => { // "Minutes later, Eagle touched down."
  S.bg('moonscape', { horizon: lay(S, 0.6, 0.62) });
  S.studio({ shadow: false });
  const land = S.at('touched') + 0.05;
  lander2D(S, { land, x: lay(S, 0.5, 0.36), ground: lay(S, 0.6, 0.66) });
  S.title(['THE EAGLE', { text: 'HAS LANDED', invert: true }], { x: lay(S, 0.08, 0.54), y: lay(S, 0.11, 0.16), size: lay(S, 6.4, 6.4), at: land, cps: 40 });
  S.tag('20 JULY 1969', { x: lay(S, 0.5, 0.75), y: lay(S, 0.68, 0.6), at: land + 0.25, size: 4 });
  S.sfx('thump', land);
};
scenes.close = (S) => { // "All with about 4 kilobytes of working memory."
  S.bg('paper', {});
  S.studio({ shadow: 'wall', wallDist: 1.2, shadowOpacity: 0.2, target: [0, -0.2, 0] });
  const agc = agcModel(S); S.add(agc.root, { at: [-0.25, -0.55, -0.3], rot: [10, -22, 0], scale: 0.85 });
  const d = dskyModel(S, () => ({ prog: '63', verb: '16', noun: '68', r1: '+00000', r2: '+00000', lamps: {} })); S.add(d.root, { at: [0.62, 0.12, 0.45], rot: [0, -14, 0], scale: 0.78 });
  S.cam.orbit({ center: [0.1, -0.1, 0], from: -10, to: 8, radius: lay(S, 8.6, 6.0), height: 0.9 }).shift(lay(S, 0, -0.18), lay(S, 0.12, 0.06));
  S.win({ title: 'SPECS.EXE', x: lay(S, 0.5, 0.72), y: lay(S, 0.2, 0.36), w: lay(S, 76, 64), theme: 'cream', at: 0.05, rows: [
    { kv: ['CLOCK', '1.024 MHz'], size: 4.6 }, { kv: ['RAM', '2,048 WORDS'], size: 4.6 }, { kv: ['ROPE', '36,864 WORDS'], size: 4.6 }, { kv: ['WEIGHT', '70 LB'], size: 4.6 },
  ] });
  S.tag('4 KB', { x: lay(S, 0.5, 0.72), y: lay(S, 0.37, 0.66), at: '4', size: 7, rot: -3 });
};
