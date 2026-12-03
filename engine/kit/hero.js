// pixel-spec studio: soft product lighting that follows the camera, a shadow catcher behind the hero,
// and small helpers to float, spin and explode a model. Hero objects use core.mat() (MeshStandardMaterial) presets.
import * as THREE from 'three';
import { geo, v3, clamp, EASE, lerp } from './core.js';

// studio(S, { target, key, rim, fill, ambient, env, keyDir, rimDir, fillDir, shadow: 'wall'|'floor'|false,
//             shadowOpacity, wallDist, floorY, size, follow })
// Light directions are in camera space (x right, y up, z toward the camera), so the hero stays lit as the camera moves.
export function studio(S, o = {}) {
  S.lit = true;
  const target = v3(o.target || [0, 0, 0]);
  S.scene.environmentIntensity = o.env ?? 0.85;
  const hemi = new THREE.HemisphereLight('#ffffff', '#4a4f5c', o.ambient ?? 0.4); S.scene.add(hemi);
  const key = new THREE.DirectionalLight(o.keyColor || '#fff3e2', o.key ?? 2.3);
  key.castShadow = o.shadow !== false;
  const sz = o.size ?? 3; Object.assign(key.shadow.camera, { left: -sz, right: sz, top: sz, bottom: -sz, near: 0.5, far: 40 });
  key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02; key.shadow.radius = o.softness ?? 10; key.shadow.blurSamples = 16;
  const rim = new THREE.DirectionalLight(o.rimColor || '#d2e4ff', o.rim ?? 1.5);
  const fill = new THREE.DirectionalLight(o.fillColor || '#ffffff', o.fill ?? 0.45);
  S.scene.add(key, key.target, rim, rim.target, fill, fill.target);
  let catcher = null;
  if (o.shadow !== false) {
    const m = new THREE.ShadowMaterial({ opacity: o.shadowOpacity ?? 0.22, color: new THREE.Color(o.shadowColor || '#000000') });
    catcher = new THREE.Mesh(geo.plane(80, 80), m); catcher.receiveShadow = true; catcher.castShadow = false; S.scene.add(catcher);
  }
  const kd = v3(o.keyDir || [-0.3, 0.42, 1]), rd = v3(o.rimDir || [0.85, 0.35, -0.9]), fd = v3(o.fillDir || [0.9, -0.15, 0.6]);
  const tgt = () => (typeof o.target === 'function' ? o.target() : target);
  S.late(() => {
    const q = S.camera.quaternion, T = tgt();
    const place = (L, d, dist) => { const w = d.clone().normalize().applyQuaternion(q); L.position.copy(T).addScaledVector(w, dist); L.target.position.copy(T); L.target.updateMatrixWorld(); };
    if (o.follow !== false) { place(key, kd, 14); place(rim, rd, 14); place(fill, fd, 14); }
    if (catcher) {
      if ((o.shadow || 'wall') === 'wall') { const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q); catcher.position.copy(T).addScaledVector(fwd, o.wallDist ?? 0.8); catcher.quaternion.copy(q); }
      else { catcher.position.set(T.x, o.floorY ?? -1, T.z); catcher.rotation.set(-Math.PI / 2, 0, 0); }
    }
  });
  return { key, rim, fill, hemi, catcher };
}

// gentle hover: bob, slow spin and a little tilt. o: { amp, speed, spin (rad/s), tilt, from (start yaw) }
export function float(S, obj, o = {}) {
  const base = obj.position.clone(), r0 = obj.rotation.clone();
  S.every((t) => {
    obj.position.y = base.y + Math.sin(t * (o.speed ?? 1.7) + (o.phase ?? 0)) * (o.amp ?? 0.035);
    obj.rotation.y = r0.y + (o.spin ?? 0.18) * t;
    obj.rotation.x = r0.x + Math.sin(t * 1.1 + 0.5) * (o.tilt ?? 0.025);
    obj.rotation.z = r0.z + Math.sin(t * 0.8) * (o.tilt ?? 0.025) * 0.6;
  });
  return obj;
}
// move parts apart: parts [{ obj, by: [dx, dy, dz], delay }], k(t) eases 0 -> 1 from `at` over `dur`
export function explode(S, parts, { at = 0, dur = 0.8, ease = 'inOut', back = null } = {}) {
  for (const p of parts) p.base = p.obj.position.clone();
  S.every((t) => {
    for (const p of parts) {
      let k = EASE[ease]((t - at - (p.delay ?? 0)) / dur);
      if (back != null) k *= 1 - EASE.inOut((t - back) / dur);
      p.obj.position.copy(p.base).add(v3(p.by).multiplyScalar(k));
    }
  });
  return parts;
}
// stepped spin: turns in quick snaps (a retro, frame-skipping feel). o: { every, by (rad), dur }
export function snapSpin(S, obj, o = {}) {
  const y0 = obj.rotation.y, every = o.every ?? 0.9, by = o.by ?? Math.PI / 4, dur = o.dur ?? 0.22;
  S.every((t) => { const n = Math.floor(t / every), f = clamp((t - n * every) / dur); obj.rotation.y = y0 + (n + EASE.back(f)) * by; });
  return obj;
}
export { lerp };
