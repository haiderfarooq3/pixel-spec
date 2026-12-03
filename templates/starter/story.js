// A starter pixel-spec piece: three shots, one per voice line, about a made-up gadget.
// Replace the script, run voice, then build your own scenes. S.at('word') is the local time of a spoken word.
const { scenes, THREE, core } = PIX;
const { mesh, geo, mat, flat, liveTex, clamp, EASE } = core;
const { C } = PIX.ui;
const lay = (S, tall, wide) => (S.wide ? wide : tall);

// your hero is just primitives in a group: a small weather station with a live screen
function blip(S) {
  const g = new THREE.Group();
  g.add(mesh(geo.rbox(1.0, 1.2, 0.5, 0.16, 6), mat('#f1eee6', 'soft')));
  const screen = liveTex(256, 192, (x, w, h, t) => {
    x.fillStyle = '#071410'; x.fillRect(0, 0, w, h); x.fillStyle = '#6dffb0'; x.font = '44px PSPixel'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(`${21 + (Math.floor(t * 2) % 2)}C`, w / 2, h * 0.42);
    for (let i = 0; i < 8; i++) { const v = 0.3 + 0.6 * Math.abs(Math.sin(i * 1.7 + Math.floor(t * 4) * 0.6)); x.fillRect(30 + i * 26, h * 0.92 - v * 50, 16, v * 50); }
  });
  S.every((t) => screen.update(Math.round(t * 30) / 30));
  g.add(mesh(geo.rbox(0.74, 0.56, 0.04, 0.05), mat('#1a1d22', 'plastic'), { at: [0, 0.18, 0.25] }));
  g.add(mesh(geo.plane(0.66, 0.48), flat('#ffffff', { map: screen.tex }), { at: [0, 0.18, 0.272], cast: false }));
  g.add(mesh(geo.cyl(0.03, 0.03, 0.5, 12), mat('#9aa1aa', 'metal'), { at: [0.32, 0.85, 0] }));
  g.add(mesh(geo.sphere(0.07), mat(C.orange, 'gloss'), { at: [0.32, 1.12, 0] }));
  for (const x of [-0.2, 0, 0.2]) g.add(mesh(geo.cyl(0.035, 0.035, 0.02, 16), mat('#c9c4b8', 'plastic'), { at: [x, -0.34, 0.26], rot: [Math.PI / 2, 0, 0] }));
  return g;
}

scenes.open = (S) => { // "Meet Blip, a tiny weather station."
  S.bg('space', { moon: { x: lay(S, 0.74, 0.8), y: lay(S, 0.3, 0.3), r: 16, px: 12 } });
  S.studio({ shadow: false, rim: 2.2 });
  const b = blip(S); S.add(b, { rot: [8, -24, 0] }); S.float(b, { spin: 0.2 });
  S.cam.push({ look: [0, 0.2, 0], from: lay(S, 8, 6.2), to: lay(S, 7.2, 5.6) }).shift(lay(S, 0, -0.15), lay(S, 0.06, 0.04));
  S.title(['BLIP'], { x: lay(S, 0.08, 0.07), y: lay(S, 0.1, 0.1), at: 'Blip' });
  S.term('a tiny weather station', { x: lay(S, 0.08, 0.07), y: lay(S, 0.178, 0.25), at: 'tiny' });
};

scenes.sense = (S) => { // "It checks the air 60 times a minute."
  S.bg('grid', {});
  S.studio({ shadow: 'wall' });
  const b = blip(S); S.add(b, { rot: [6, 18, 0] }); S.float(b, { spin: -0.15 });
  S.cam.push({ look: [0, 0.2, 0], from: lay(S, 8.4, 6.4), to: lay(S, 7.6, 5.8) }).shift(lay(S, 0, -0.18), lay(S, 0.1, 0.06));
  S.win({ title: 'SENSOR.EXE', x: lay(S, 0.5, 0.72), y: lay(S, 0.2, 0.4), w: lay(S, 72, 56), at: 0.1, rows: [
    { text: (t) => `${Math.round(60 * EASE.out(clamp((t - S.at('60')) / 0.6)))} / MIN`, size: 6.4 },
    { bar: (t) => clamp((t - S.at('60')) / 0.6), segs: 20 },
  ] });
};

scenes.battery = (S) => { // "And one charge lasts a whole week."
  S.bg('paper', {});
  S.studio({ shadow: 'wall', wallDist: 0.8 });
  const b = blip(S); S.add(b, { rot: [6, -12, 0] }); S.float(b, { spin: 0.12 });
  S.cam.orbit({ center: [0, 0.2, 0], from: -12, to: 10, radius: lay(S, 8, 6.2), height: 0.6 }).shift(lay(S, 0, -0.16), lay(S, 0.08, 0.06));
  S.win({ title: 'BATTERY.EXE', x: lay(S, 0.5, 0.7), y: lay(S, 0.16, 0.36), w: lay(S, 64, 50), at: 0.1, rows: [{ bar: (t) => 1 - 0.14 * clamp(t / S.dur), segs: 14, color: C.green }] });
  S.tag('7 DAYS', { x: lay(S, 0.5, 0.7), y: lay(S, 0.29, 0.62), at: 'week', rot: -4 });
};
