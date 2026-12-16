// Glass vessels with simulated water.
// Units: 1 world unit = 10 cm. Every vessel is a lathe built from an inner-radius profile innerR(y);
// the same profile drives the water body so glass and water always agree.
import * as THREE from 'three';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- vessel shapes
// All styles share a height and roughly the same footprint so any of them fits a shelf slot.
// innerR(y) is the inside radius; outerBelow(y) optionally shapes the solid part under the bowl
// (a goblet's foot and stem); outerExtra(y) adds relief to the outside (a mason jar's threads).
export const VESSEL_TYPES = {
  pint: { // nonic pint: the characteristic bulge near the top
    label: 'Pint', height: 2.45, base: 0.17, wall: 0.045, fillTop: 0.93,
    innerR: (y, H) => 0.6 + 0.12 * (y / H) + 0.04 * Math.exp(-((((y / H) - 0.83) / 0.06) ** 2)),
  },
  tumbler: { // straight, slightly flared, heavy base
    label: 'Tumbler', height: 2.3, base: 0.34, wall: 0.055, fillTop: 0.92,
    innerR: (y, H) => 0.62 + 0.07 * (y / H),
  },
  mason: { // jar body, rounded shoulder, threaded neck
    label: 'Mason jar', height: 2.45, base: 0.16, wall: 0.05, fillTop: 0.9,
    innerR: (y) => lerp(0.7, 0.56, smooth(1.7, 2.05, y)) - 0.02 * smooth(0.16, 0.05, y),
    outerExtra: (y) => (y > 2.12 && y < 2.4 ? 0.028 * Math.max(0, Math.sin((y - 2.12) * Math.PI * 2 / 0.09)) ** 2 : 0),
  },
  goblet: { // bowl on a stem
    label: 'Goblet', height: 2.45, base: 1.0, wall: 0.04, fillTop: 0.9,
    innerR: (y, H) => { const t = clamp((y - 1.0) / (H - 1.0), 0, 1); return 0.1 + 0.68 * Math.sin(Math.min(1, t * 1.35) * Math.PI / 2) - 0.06 * smooth(0.75, 1, t); },
    outerBelow: (y) => {
      if (y < 0.07) return 0.62;                                    // foot
      if (y < 0.16) return lerp(0.62, 0.11, smooth(0.07, 0.16, y)); // foot rising into the stem
      const knob = 0.05 * Math.exp(-(((y - 0.55) / 0.07) ** 2));
      return lerp(0.085 + knob, 0.16, smooth(0.8, 1.0, y));         // stem with a knop, flaring into the bowl
    },
  },
};
export const STYLE_KEYS = Object.keys(VESSEL_TYPES);
const GOLD = {
  color: new THREE.Color(0xe8a33a),            // absorption: warm, a touch orange so it never reads as yellow-green
  deep: new THREE.Color(0.72, 0.44, 0.13),      // amber depths
  shallow: new THREE.Color(1.14, 1.04, 0.86),   // pale, bright gold surface
  glow: new THREE.Color(0xffb84a), wash: new THREE.Color(0xf0cf7e), caustic: new THREE.Color(0xffd27a),
};
const WHITE = new THREE.Color(1, 1, 1);

// Water colours a player can pick. `color` tints the water itself (how light is absorbed through it);
// `wash` is the paler tone the Hatch look paints the water with.
export const WATER_COLORS = {
  spring: { label: 'Spring', color: 0x3d9fd0, wash: 0x9fd0ea },
  glacier: { label: 'Glacier', color: 0x8fd8ea, wash: 0xc9ecf5 },
  lagoon: { label: 'Lagoon', color: 0x14a89a, wash: 0x8fd8cc },
  mint: { label: 'Mint', color: 0x58cc8a, wash: 0xb2e6c4 },
  rose: { label: 'Rose', color: 0xe0709c, wash: 0xf2bdd0 },
  lavender: { label: 'Lavender', color: 0x9278dc, wash: 0xcdc0f0 },
  honey: { label: 'Honey', color: 0xe0a030, wash: 0xf2d498 },
  ink: { label: 'Ink', color: 0x2445a8, wash: 0x8a9ed8 },
};

// ---------------------------------------------------------------- ripple heightfield
// Classic two-buffer wave equation on a grid, masked to a disc (reflective wall).
export class Ripples {
  constructor(n = 56) {
    this.n = n;
    this.cur = new Float32Array(n * n);
    this.prev = new Float32Array(n * n);
    this.mask = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n * 2 - 1, v = (j + 0.5) / n * 2 - 1;
      this.mask[j * n + i] = u * u + v * v <= 1 ? 1 : 0;
    }
    this.acc = 0;
    this.damping = 0.988;
  }
  step(dt) {
    this.acc += dt;
    const h = 1 / 75;
    let guard = 0;
    while (this.acc >= h && guard++ < 4) { this.acc -= h; this._tick(); }
    if (guard >= 4) this.acc = 0;
  }
  _tick() {
    const { n, cur, prev, mask } = this;
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const k = j * n + i;
      if (!mask[k]) continue;
      const c = cur[k];
      const l = mask[k - 1] ? cur[k - 1] : c, r = mask[k + 1] ? cur[k + 1] : c;
      const d = mask[k - n] ? cur[k - n] : c, u = mask[k + n] ? cur[k + n] : c;
      prev[k] = ((l + r + d + u) * 0.5 - prev[k]) * this.damping;
    }
    this.prev = cur; this.cur = prev;
  }
  // u, v in [-1, 1]
  impulse(u, v, amount, radius = 0.12) {
    const { n } = this;
    const ci = (u + 1) / 2 * n, cj = (v + 1) / 2 * n, rr = Math.max(1, radius * n / 2);
    for (let j = Math.floor(cj - rr); j <= Math.ceil(cj + rr); j++) for (let i = Math.floor(ci - rr); i <= Math.ceil(ci + rr); i++) {
      if (i < 1 || j < 1 || i >= n - 1 || j >= n - 1) continue;
      const k = j * n + i; if (!this.mask[k]) continue;
      const d = Math.hypot(i + 0.5 - ci, j + 0.5 - cj) / rr;
      if (d < 1) this.cur[k] -= amount * (0.5 + 0.5 * Math.cos(Math.PI * d));
    }
  }
  sample(u, v) {
    const { n, cur } = this;
    const x = clamp((u + 1) / 2 * n - 0.5, 0, n - 1.001), y = clamp((v + 1) / 2 * n - 0.5, 0, n - 1.001);
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, k = j * n + i;
    return lerp(lerp(cur[k], cur[k + 1], fx), lerp(cur[k + n], cur[k + n + 1], fx), fy);
  }
}

// ---------------------------------------------------------------- materials
export function makeGlassMaterial() {
  // Reflection-only glass: near-black base so only specular/env reflections add light,
  // custom blend (rgb + dst * (1 - a)) and a Fresnel-driven alpha that thickens the edges.
  const m = new THREE.MeshPhysicalMaterial({
    color: 0x0a0d0e, metalness: 0, roughness: 0.04, ior: 1.5, specularIntensity: 1,
    clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      {
        float ndv = clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
        float fr = pow(1.0 - ndv, 3.0);
        gl_FragColor.a = clamp(0.05 + fr * 0.55, 0.0, 0.85);
        gl_FragColor.rgb += vec3(0.62, 0.78, 0.8) * fr * 0.06;
      }`);
  };
  return m;
}

// Water: physical transmission (refraction + absorption) with a depth gradient on top. Deeper water is
// darker and more saturated, the surface lighter. Gold water also glows toward the surface and glitters.
// The gradient uniforms live in material.userData.u; a vessel updates them (streams and drops keep the
// neutral defaults).
export function makeWaterMaterial(opts = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0, roughness: 0.03, transmission: 1, ior: 1.333, thickness: 0.9,
    attenuationColor: new THREE.Color(0x3d9fd0), attenuationDistance: 1.9,
    specularIntensity: 1, envMapIntensity: 1.2, ...opts,
  });
  const u = m.userData.u = {
    uTop: { value: 1 }, uBottom: { value: 0 }, uTime: { value: 0 }, uGold: { value: 0 },
    uDeep: { value: new THREE.Color(1, 1, 1) }, uShallow: { value: new THREE.Color(1, 1, 1) }, uGlow: { value: new THREE.Color(0, 0, 0) },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec3 vLocalPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLocalPos = transformed;');
    sh.fragmentShader = `varying vec3 vLocalPos;
      uniform float uTop, uBottom, uTime, uGold; uniform vec3 uDeep, uShallow, uGlow;\n` + sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      {
        float t = clamp((vLocalPos.y - uBottom) / max(uTop - uBottom, 0.05), 0.0, 1.0);   // 0 at the bottom, 1 at the surface
        gl_FragColor.rgb *= mix(uDeep, uShallow, smoothstep(0.0, 1.0, t));
        gl_FragColor.rgb += uGlow * (0.2 + 0.8 * t * t);                                   // glow gathers toward the surface
        if (uGold > 0.01) {                                                                // glitter suspended in gold water
          vec3 cell = floor(vLocalPos * 38.0);
          float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          float tw = 0.5 + 0.5 * sin(uTime * (3.0 + h * 5.0) + h * 40.0);
          gl_FragColor.rgb += vec3(1.0, 0.86, 0.55) * step(0.972, h) * pow(tw, 5.0) * uGold * 2.4;
        }
      }`);
  };
  m.customProgramCacheKey = () => 'water-depth';
  return m;
}

// ---------------------------------------------------------------- decals (fake contact shadow + caustic)
function radialTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([o, col]) => grd.addColorStop(o, col));
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const SHADOW_TEX = () => radialTexture([[0, 'rgba(0,0,0,0.55)'], [0.45, 'rgba(0,0,0,0.32)'], [1, 'rgba(0,0,0,0)']]);
const CAUSTIC_TEX = () => radialTexture([[0, 'rgba(255,255,255,0.15)'], [0.25, 'rgba(255,255,255,0.9)'], [0.4, 'rgba(255,255,255,0.35)'], [0.62, 'rgba(255,255,255,0.12)'], [0.8, 'rgba(255,255,255,0.4)'], [1, 'rgba(255,255,255,0)']]);
let _shadowTex, _causticTex;

// ---------------------------------------------------------------- vessel
export class Vessel {
  constructor(typeKey, { lightDir = new THREE.Vector3(-0.5, 0, -0.5) } = {}) {
    const T = VESSEL_TYPES[typeKey] || VESSEL_TYPES.pint;
    this.key = typeKey; this.type = T;
    this.H = T.height; this.base = T.base; this.wall = T.wall;
    this.group = new THREE.Group(); this.group.name = typeKey;

    // inner profile including a fillet at the inner bottom corner
    const fr = Math.min(0.06, T.innerR(T.base, T.height) * 0.25);
    this.fillet = fr;
    this.innerProfile = (y) => {
      const r = T.innerR(y, this.H), dy = y - this.base;
      if (dy < fr) return r - fr + Math.sqrt(Math.max(0, fr * fr - (fr - dy) ** 2));
      return r;
    };
    this.waterR = (y) => Math.max(0.001, this.innerProfile(clamp(y, this.base, this.H)) - 0.006);
    this.rimR = T.innerR(this.H, this.H) + this.wall * 0.5;
    let rmax = 0; for (let i = 0; i <= 64; i++) rmax = Math.max(rmax, T.innerR(lerp(this.base, this.H, i / 64), this.H));
    this.Rmax = rmax;

    this._buildGlass();
    this._buildVolumeTable();
    this.big = true;
    this.floaters = [];            // trinkets riding this vessel's surface
    this.idleWaves = true;         // tiny random ripples so still water never looks frozen
    this.seed = Math.random() * 100;
    this.ripples = new Ripples(this.big ? 52 : 36);
    this.slosh = { x: 0, z: 0, vx: 0, vz: 0, omega: 2 * Math.PI * (this.big ? 1.1 : 1.9), zeta: 0.12 };
    this.tilt = 0; // rotation about local z used for level compensation
    this.level = this.levelForFraction(this.big ? 0 : 1);
    this.water = new WaterBody(this);
    this.group.add(this.water.mesh);

    // decals live in world space (they stay on the table while the vessel moves)
    _shadowTex ||= SHADOW_TEX(); _causticTex ||= CAUSTIC_TEX();
    const r = this.Rmax + this.wall;
    const mk = (tex, blending, color) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending, color, toneMapped: false }));
      m.rotation.x = -Math.PI / 2; m.renderOrder = -1; return m;
    };
    this.shadow = mk(_shadowTex, THREE.NormalBlending, 0xffffff);
    this.shadow.scale.set(r * 3.1, r * 2.4, 1);
    this.caustic = mk(_causticTex, THREE.AdditiveBlending, 0xbfefff);
    this.caustic.scale.set(r * 1.5, r * 1.1, 1);
    this.lightDir = lightDir.clone().setY(0).normalize();
    this.decals = new THREE.Group(); this.decals.add(this.shadow, this.caustic);

    this._prevPos = new THREE.Vector3(); this._prevVel = new THREE.Vector3(); this._first = true;
  }

  _buildGlass() {
    const { H, base, wall, type } = this;
    const pts = [];
    const outer = (y) => type.innerR(Math.max(y, base), H) + wall;
    const outerAt = (y) => (y < base && type.outerBelow ? type.outerBelow(y) : outer(y)) + (type.outerExtra ? type.outerExtra(y) : 0);
    const r0 = outerAt(0), bf = Math.min(0.045, base * 0.6);
    // underside with a slight recess
    pts.push(new THREE.Vector2(0, 0.02));
    pts.push(new THREE.Vector2(r0 * 0.55, 0.012));
    pts.push(new THREE.Vector2(r0 - bf - 0.02, 0.0));
    for (let i = 1; i <= 6; i++) { // bottom outer bevel
      const a = -Math.PI / 2 + (i / 6) * Math.PI / 2;
      pts.push(new THREE.Vector2(r0 - bf + Math.cos(a) * bf, bf + Math.sin(a) * bf));
    }
    const N = 90;
    for (let i = 1; i <= N; i++) {
      const y = lerp(bf, H, i / N);
      let x = outerAt(y);
      if (type.lip) x += type.lip * smooth(H - 0.09, H - 0.05, y);
      pts.push(new THREE.Vector2(x, y));
    }
    // rounded rim
    const ri = type.innerR(H, H), ro = pts[pts.length - 1].x, rc = (ri + ro) / 2, rr = (ro - ri) / 2;
    for (let i = 1; i < 10; i++) { const a = (i / 10) * Math.PI; pts.push(new THREE.Vector2(rc + Math.cos(a) * rr, H + Math.sin(a) * rr * 0.8)); }
    for (let i = 0; i <= 60; i++) { // inner wall going down
      const y = lerp(H, base, i / 60);
      pts.push(new THREE.Vector2(this.innerProfile(y), y));
    }
    pts.push(new THREE.Vector2(0, base));
    const geo = new THREE.LatheGeometry(pts, 96);
    this.glass = new THREE.Mesh(geo, makeGlassMaterial());
    this.glass.renderOrder = 2;
    this.glass.userData.vessel = this;
    this.group.add(this.glass);
  }

  setWater(key) {
    const w = WATER_COLORS[key] || WATER_COLORS.spring;
    this.waterKey = key;
    this.baseColor = new THREE.Color(w.color);
    this.baseWash = new THREE.Color(w.wash);
    this._applyGold(true);
  }

  // Goal reached: the water eases to gold and glows faintly. `goldTarget` is set by whoever owns the
  // glass (0 or 1); `gold` follows it so the change is a slow bloom rather than a switch.
  _applyGold(force) {
    const g = this.gold || 0, m = this.water.mesh.material;
    if (!force && Math.abs(g - (this._goldApplied ?? -1)) < 0.004) return;
    this._goldApplied = g;
    m.attenuationColor.copy(this.baseColor).lerp(GOLD.color, g);
    m.attenuationDistance = 1.9 + 1.4 * g; // clearer as it turns gold, so it shines rather than looks murky
    // a little of the colour in the surface itself so pale tints still read against a pale wall
    m.color.set(0xffffff).lerp(m.attenuationColor, 0.1 + 0.05 * g);
    // depth gradient: the water's own colour deepens toward the bottom; gold runs amber to pale gold
    const u = m.userData.u;
    u.uDeep.value.copy(WHITE).lerp(this.baseColor, 0.5).multiplyScalar(0.74).lerp(GOLD.deep, g);
    u.uShallow.value.copy(WHITE).lerp(this.baseColor, 0.08).multiplyScalar(1.06).lerp(GOLD.shallow, g);
    u.uGold.value = g;
    this.water.mesh.userData.maskColor = g > 0.5 ? GOLD.wash : this.baseWash; // Hatch paints it in gold ink
    this.caustic.material.color.set(0xbfefff).lerp(GOLD.caustic, g);
  }

  _buildVolumeTable() {
    const S = 240; this.vy = new Float32Array(S + 1); this.vv = new Float32Array(S + 1);
    let v = 0; const dy = (this.H - this.base) / S;
    for (let i = 0; i <= S; i++) {
      const y = this.base + i * dy; this.vy[i] = y;
      if (i > 0) { const r = this.waterR(y - dy / 2); v += Math.PI * r * r * dy; }
      this.vv[i] = v;
    }
    const topY = this.base + (this.H - this.base) * this.type.fillTop;
    this.capacity = this._volumeAt(topY);
  }
  _volumeAt(y) {
    const t = clamp((y - this.base) / (this.H - this.base), 0, 1) * (this.vv.length - 1);
    const i = Math.floor(t), f = t - i;
    return lerp(this.vv[i], this.vv[Math.min(i + 1, this.vv.length - 1)], f);
  }
  levelForFraction(f) {
    const target = clamp(f, 0, 1) * this.capacity;
    const { vv, vy } = this;
    let lo = 0, hi = vv.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (vv[m] < target) lo = m; else hi = m; }
    const f2 = (target - vv[lo]) / Math.max(1e-9, vv[hi] - vv[lo]);
    return lerp(vy[lo], vy[hi], clamp(f2, 0, 1));
  }
  yForFraction(f) { return this.levelForFraction(f); }
  outerR(y) { return this.type.innerR(clamp(y, this.base, this.H), this.H) + this.wall; }

  // local surface height offset at (x, z) relative to the flat level
  heightAt(x, z) {
    const R = this.Rmax;
    const ripple = this.ripples.sample(x / R, z / R);
    return ripple + this.slosh.x * x + this.slosh.z * z - Math.tan(this.tilt) * x;
  }

  // hit the surface at a local (x, z) point
  disturb(x, z, amount, radius) {
    this.ripples.impulse(x / this.Rmax, z / this.Rmax, amount, radius);
    this.calm = 0;
  }
  kick(vx, vz) { this.slosh.vx += vx; this.slosh.vz += vz; this.calm = 0; }

  update(dt, time) {
    const gt = this.goldTarget ?? 0;
    if (this.gold === undefined) this.gold = gt;
    this.gold += (gt - this.gold) * (1 - Math.exp(-dt * 1.2));
    if (this.baseColor) this._applyGold(false);
    const wu = this.water.mesh.material.userData.u;
    wu.uTop.value = this.level; wu.uBottom.value = this.base; wu.uTime.value = time;
    wu.uGlow.value.copy(GOLD.glow).multiplyScalar(this.gold * (0.12 + 0.04 * Math.sin(time * 1.8 + this.seed)));
    if (this.idleWaves && this.water.mesh.visible) {
      // light, continuous wave motion: occasional soft drops on the surface and a breath of slosh
      if (Math.random() < dt * 1.4) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * this.Rmax * 0.7;
        this.disturb(Math.cos(a) * r, Math.sin(a) * r, 0.0022 + Math.random() * 0.0018, 0.16);
      }
      this.slosh.vx += Math.sin(time * 0.9 + this.seed) * 0.0025 * dt * 60 * 0.016;
      this.slosh.vz += Math.cos(time * 0.7 + this.seed * 1.3) * 0.0025 * dt * 60 * 0.016;
    }
    // slosh from the vessel's own acceleration (surface tilts against acceleration: slope = -a/g),
    // measured in world space and expressed in the vessel's parent frame
    const p = this.group.getWorldPosition(this._wp ||= new THREE.Vector3());
    if (this._first) { this._prevPos.copy(p); this._first = false; }
    const vel = p.clone().sub(this._prevPos).divideScalar(Math.max(dt, 1e-4));
    const acc = vel.clone().sub(this._prevVel).divideScalar(Math.max(dt, 1e-4));
    this._prevPos.copy(p); this._prevVel.copy(vel);
    if (this.group.parent) acc.applyQuaternion(this.group.parent.getWorldQuaternion(this._pq ||= new THREE.Quaternion()).invert());

    // sleep when nothing is happening (saves work with a dozen+ vessels on the table)
    const moving = vel.lengthSq() > 1e-6 || Math.abs(this.level - (this._lastLevel ?? -1)) > 1e-5 || this.tilt !== (this._lastTilt ?? -1);
    this._lastLevel = this.level; this._lastTilt = this.tilt;
    const s0 = this.slosh;
    if (moving || Math.abs(s0.x) + Math.abs(s0.z) + Math.abs(s0.vx) + Math.abs(s0.vz) > 2e-4) this.calm = 0;
    else this.calm = (this.calm || 0) + dt;
    const asleep = this.calm > 4;
    const g = 98;
    const s = this.slosh, w = s.omega, z2 = 2 * s.zeta * w;
    const ex = clamp(-acc.x / g, -0.5, 0.5), ez = clamp(-acc.z / g, -0.5, 0.5);
    const sub = 3, h = dt / sub;
    for (let i = 0; i < sub; i++) {
      s.vx += (-w * w * (s.x - ex) - z2 * s.vx) * h; s.vz += (-w * w * (s.z - ez) - z2 * s.vz) * h;
      s.x += s.vx * h; s.z += s.vz * h;
    }
    s.x = clamp(s.x, -0.6, 0.6); s.z = clamp(s.z, -0.6, 0.6);

    if (!asleep) {
      this.ripples.step(dt);
      this.water.update(time);
    }

    // decals follow the vessel on the table, fading as it lifts
    const gy = this.groundY ?? 0; // surface the vessel stands on (a shelf)
    const lift = clamp((p.y - gy) / 0.5, 0, 1);
    const off = this.lightDir.clone().multiplyScalar((this.Rmax + this.wall) * 0.55);
    this.shadow.position.set(p.x + off.x * 0.5, gy + 0.002, p.z + off.z * 0.5);
    this.caustic.position.set(p.x + off.x * 1.25, gy + 0.003, p.z + off.z * 1.25);
    this.shadow.rotation.z = this.caustic.rotation.z = Math.atan2(off.x, off.z);
    const fill = clamp((this.level - this.base) / (this.H - this.base), 0, 1);
    this.shadow.material.opacity = (1 - lift) * 0.5;
    // the caustic shimmers with the surface: light focused through moving water
    const shimmer = 0.82 + 0.18 * Math.sin(time * 2.3 + this.seed) * Math.sin(time * 3.7 + this.seed * 2.1) + (Math.abs(this.slosh.x) + Math.abs(this.slosh.z)) * 3;
    this.caustic.material.opacity = (1 - lift) * (0.15 + 0.55 * Math.sqrt(fill)) * (this.water.mesh.visible ? 1 : 0.2) * clamp(shimmer, 0.5, 1.4);
    this.caustic.rotation.z += Math.sin(time * 0.6 + this.seed) * 0.04;
    const cs = (this.Rmax + this.wall) * (1 + 0.05 * Math.sin(time * 1.9 + this.seed));
    this.caustic.scale.set(cs * 1.5, cs * 1.1, 1);
  }
}

// ---------------------------------------------------------------- water body mesh
class WaterBody {
  constructor(vessel) {
    this.v = vessel;
    const NR = vessel.big ? 26 : 16, NS = vessel.big ? 88 : 56, NH = 8;
    Object.assign(this, { NR, NS, NH });
    const topCount = 1 + NR * NS, sideCount = (NH + 1) * NS, botCount = 1 + NS;
    this.topStart = 0; this.sideStart = topCount; this.botStart = topCount + sideCount;
    const pos = new Float32Array((topCount + sideCount + botCount) * 3);
    const idx = [];
    const T = (i, j) => 1 + (i - 1) * NS + (j % NS); // ring i (1..NR)
    for (let j = 0; j < NS; j++) idx.push(0, T(1, j + 1), T(1, j));
    for (let i = 1; i < NR; i++) for (let j = 0; j < NS; j++) {
      const A = T(i, j), B = T(i, j + 1), C = T(i + 1, j), D = T(i + 1, j + 1);
      idx.push(A, B, D, A, D, C);
    }
    const S = (k, j) => this.sideStart + k * NS + (j % NS);
    for (let k = 0; k < NH; k++) for (let j = 0; j < NS; j++) {
      const A = S(k, j), B = S(k, j + 1), C = S(k + 1, j), D = S(k + 1, j + 1);
      idx.push(A, C, B, B, C, D);
    }
    const Bc = this.botStart, Bv = (j) => this.botStart + 1 + (j % NS);
    for (let j = 0; j < NS; j++) idx.push(Bc, Bv(j), Bv(j + 1));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(idx);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, vessel.H / 2, 0), vessel.H);
    this.geo = geo; this.pos = pos;
    this.cos = new Float32Array(NS); this.sin = new Float32Array(NS);
    for (let j = 0; j < NS; j++) { const a = j / NS * Math.PI * 2; this.cos[j] = Math.cos(a); this.sin[j] = Math.sin(a); }
    this.rimY = new Float32Array(NS); this.rimR = new Float32Array(NS);
    this.mesh = new THREE.Mesh(geo, makeWaterMaterial());
    this.mesh.renderOrder = 1;
  }
  update() {
    const v = this.v, { NR, NS, NH, pos, cos, sin } = this;
    const lo = v.base + 0.004, hi = v.H - 0.004;
    const L = v.level;
    if (L < v.base + 0.012) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    // rim: find where the surface meets the wall at each angle (one refinement step)
    for (let j = 0; j < NS; j++) {
      let R = v.waterR(L);
      let y = clamp(L + v.heightAt(R * cos[j], R * sin[j]), lo, hi);
      R = v.waterR(y);
      y = clamp(L + v.heightAt(R * cos[j], R * sin[j]), lo, hi);
      this.rimR[j] = v.waterR(y); this.rimY[j] = y;
    }
    // top surface
    let o = 0;
    pos[o++] = 0; pos[o++] = clamp(L + v.heightAt(0, 0), lo, hi); pos[o++] = 0;
    for (let i = 1; i <= NR; i++) {
      const t = i / NR, tt = t * t * (0.35) + t * 0.65; // denser near the rim for the meniscus
      for (let j = 0; j < NS; j++) {
        const R = this.rimR[j] * tt, x = R * cos[j], z = R * sin[j];
        let y = i === NR ? this.rimY[j] : clamp(L + v.heightAt(x, z), lo, hi);
        y += 0.018 * Math.pow(tt, 22); // meniscus creeping up the glass
        pos[o++] = x; pos[o++] = y; pos[o++] = z;
      }
    }
    // side wall
    for (let k = 0; k <= NH; k++) {
      const f = k / NH;
      for (let j = 0; j < NS; j++) {
        const y = lerp(lo, this.rimY[j] + (k === NH ? 0.018 : 0), f), R = v.waterR(y);
        pos[o++] = R * cos[j]; pos[o++] = y; pos[o++] = R * sin[j];
      }
    }
    // bottom
    pos[o++] = 0; pos[o++] = lo; pos[o++] = 0;
    const Rb = v.waterR(lo);
    for (let j = 0; j < NS; j++) { pos[o++] = Rb * cos[j]; pos[o++] = lo; pos[o++] = Rb * sin[j]; }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}
