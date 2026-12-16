// Builds a player's glass from their customisation ({ style, water, trinkets }) and keeps it in sync.
import * as THREE from 'three';
import { Vessel } from './vessels.js';
import { Floater } from './trinkets.js';
import { WATER_LAYER } from './stylize.js';
import { castGlassShadows } from './stage.js';

export const DEFAULT_GLASS = { style: 'pint', water: 'spring', trinkets: ['duck'] };
export const MAX_TRINKETS = 3;

const gradMat = new THREE.MeshBasicMaterial({ color: 0xf6f3ea, transparent: true, opacity: 0.3, depthWrite: false });
function addGraduations(v) {
  const arc = 1.1;
  [0.25, 0.5, 0.75, 1].forEach((f) => {
    const y = v.yForFraction(f), r = v.outerR(y) + 0.003;
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, f === 1 ? 0.008 : 0.005, 6, 40, arc), gradMat);
    t.rotation.x = Math.PI / 2; t.rotation.z = -(Math.PI / 2 - arc / 2) - 0.45; t.position.y = y; t.renderOrder = 3;
    v.group.add(t);
  });
}

export function buildGlass(glass, lightDir) {
  const v = new Vessel(glass.style, { lightDir });
  v.setWater(glass.water);
  castGlassShadows(v);
  v.water.mesh.layers.enable(WATER_LAYER);
  v.water.mesh.userData.vessel = v;
  addGraduations(v);
  syncTrinkets(v, glass.trinkets, true);
  return v;
}

// Add, swap or remove floaters so the glass carries exactly `kinds`.
export function syncTrinkets(v, kinds, settled = false) {
  kinds = kinds.slice(0, MAX_TRINKETS);
  kinds.forEach((k, i) => {
    const f = v.floaters[i];
    if (!f) { const n = new Floater(v, k); if (settled) n.y = v.base + 0.3; }
    else if (f.kind !== k) f.setKind(k);
  });
  while (v.floaters.length > kinds.length) v.floaters[v.floaters.length - 1].dispose();
}

// Apply a changed customisation. A new style needs a new vessel: returns it (or the same one).
export function restyle(v, glass, lightDir, scene) {
  if (v.key !== glass.style) {
    const n = buildGlass({ ...glass, trinkets: [] }, lightDir);
    n.group.position.copy(v.group.position);
    n.groundY = v.groundY; n.level = n.levelForFraction(levelFraction(v));
    if (v.group.parent) v.group.parent.add(n.group);
    v.group.removeFromParent();
    scene.remove(v.decals); scene.add(n.decals);
    for (const f of v.floaters.slice()) f.attach(n);
    syncTrinkets(n, glass.trinkets);
    n.seat = v.seat;
    return n;
  }
  v.setWater(glass.water);
  syncTrinkets(v, glass.trinkets);
  return v;
}
function levelFraction(v) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (v.levelForFraction(m) < v.level) lo = m; else hi = m; }
  return lo;
}
