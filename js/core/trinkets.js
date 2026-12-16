// Floating collectibles. Each trinket is a small procedural model plus float parameters;
// a Floater rides a vessel's simulated surface (buoyancy spring, slides down ripple slopes,
// bounces off the glass, leaves a wake) and can be poked, dragged and flung.
import * as THREE from 'three';
import { OCCLUDER_LAYER } from './stylize.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, ...o });
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function mesh(geo, material, pos, scale, rot) {
  const m = new THREE.Mesh(geo, material);
  if (pos) m.position.set(...pos);
  if (scale) m.scale.set(...scale);
  if (rot) m.rotation.set(...rot);
  return m;
}

// ---------------------------------------------------------------- models (local +x = forward, origin = float centre)
function buildDuck() {
  const s = 0.13, g = new THREE.Group();
  const yellow = mat(0xffc62e, { roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25 });
  const orange = mat(0xff7417, { roughness: 0.35, clearcoat: 0.5 });
  const black = mat(0x111111, { roughness: 0.15, clearcoat: 1 });
  const sph = new THREE.SphereGeometry(1, 28, 18);
  g.add(mesh(sph, yellow, [0, 0, 0], [1.3 * s, 0.82 * s, 1.05 * s]));
  g.add(mesh(sph, yellow, [0.72 * s, 0.98 * s, 0], [0.62 * s, 0.62 * s, 0.62 * s]));
  g.add(mesh(sph, orange, [1.28 * s, 0.86 * s, 0], [0.55 * s, 0.2 * s, 0.42 * s]));
  g.add(mesh(sph, black, [1.13 * s, 1.14 * s, 0.3 * s], [0.085 * s, 0.085 * s, 0.085 * s]));
  g.add(mesh(sph, black, [1.13 * s, 1.14 * s, -0.3 * s], [0.085 * s, 0.085 * s, 0.085 * s]));
  g.add(mesh(new THREE.ConeGeometry(0.42 * s, 0.75 * s, 18), yellow, [-1.18 * s, 0.38 * s, 0], null, [0, 0, 0.95]));
  g.add(mesh(sph, yellow, [0.05 * s, 0.38 * s, 0.72 * s], [0.75 * s, 0.32 * s, 0.32 * s], [0, 0.25, -0.25])); // wings
  g.add(mesh(sph, yellow, [0.05 * s, 0.38 * s, -0.72 * s], [0.75 * s, 0.32 * s, 0.32 * s], [0, -0.25, -0.25]));
  return g;
}

function buildBoat() {
  const s = 0.2, h = 0.45 * s, w = 0.36 * s;
  const A = [-0.5 * s, 0, 0], B = [0.5 * s, 0, 0];
  const P1 = [-s, h, w], P2 = [s, h, w], P3 = [s, h, -w], P4 = [-s, h, -w];
  const S1 = [-0.55 * s, h, 0.07 * s], S2 = [0.55 * s, h, 0.07 * s], S3 = [0.55 * s, h, -0.07 * s], S4 = [-0.55 * s, h, -0.07 * s];
  const T = [0, 1.28 * s, 0];
  const tris = [A, B, P2, A, P2, P1, A, P4, P3, A, P3, B, A, P1, P4, B, P3, P2, // hull
    S1, S2, T, S3, S4, T, S4, S1, T, S2, S3, T, // folded sail
    P1, P2, S2, P1, S2, S1, P3, P4, S4, P3, S4, S3]; // deck folds
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  geo.computeVertexNormals();
  const paper = new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.92, side: THREE.DoubleSide, flatShading: true });
  const g = new THREE.Group();
  const m = new THREE.Mesh(geo, paper); m.position.y = -0.11 * s; g.add(m);
  return g;
}

function buildD20() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.115, 0), mat(0xa0202c, { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05, flatShading: true })));
  // pips on a few faces so it reads as a die
  const pip = new THREE.SphereGeometry(0.014, 10, 8), ivory = mat(0xf2ead6, { roughness: 0.4 });
  const ico = new THREE.IcosahedronGeometry(0.115, 0), p = ico.attributes.position;
  for (let f = 0; f < p.count; f += 3 * 3) {
    const c = new THREE.Vector3();
    for (let k = 0; k < 3; k++) c.add(new THREE.Vector3().fromBufferAttribute(p, f + k));
    c.divideScalar(3).multiplyScalar(1.01);
    g.add(mesh(pip, ivory, [c.x, c.y, c.z]));
  }
  return g;
}

function buildBobber() {
  const r = 0.085, g = new THREE.Group();
  const red = mat(0xd7261e, { roughness: 0.3, clearcoat: 0.8 }), white = mat(0xf3f1ea, { roughness: 0.35, clearcoat: 0.6 });
  const dark = mat(0x161616, { roughness: 0.4 });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), red));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), white));
  g.add(mesh(new THREE.TorusGeometry(r * 1.005, 0.006, 8, 40), dark, null, null, [Math.PI / 2, 0, 0]));
  g.add(mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.14, 8), dark, [0, r + 0.065, 0]));
  g.add(mesh(new THREE.SphereGeometry(0.016, 12, 8), mat(0xffd21e), [0, r + 0.14, 0]));
  g.add(mesh(new THREE.CylinderGeometry(0.009, 0.004, 0.07, 8), dark, [0, -r - 0.03, 0]));
  return g;
}

// ride: float-centre height above the surface at rest. bottom: lowest local y (for resting on the glass floor).
// k / c: buoyancy spring and damping. tilt: how much it follows the surface slope. steer: turns to face its motion.
export const TRINKETS = {
  duck:   { label: 'Rubber duck', build: buildDuck,   radius: 0.19, ride: 0.03,  bottom: -0.107, k: 70,  c: 7,   tilt: 0.9, steer: 1.0, drift: 1 },
  boat:   { label: 'Paper boat',  build: buildBoat,   radius: 0.2,  ride: -0.01, bottom: -0.022, k: 90,  c: 9,   tilt: 1.2, steer: 1.4, drift: 1.4 },
  d20:    { label: 'Lucky d20',   build: buildD20,    radius: 0.12, ride: 0.035, bottom: -0.115, k: 55,  c: 5,   tilt: 0.6, steer: 0,   drift: 0.7 },
  bobber: { label: 'Fishing bobber', build: buildBobber, radius: 0.09, ride: 0.0, bottom: -0.15, k: 120, c: 6,  tilt: 1.6, steer: 0,   drift: 0.8 },
};
export const TRINKET_KEYS = Object.keys(TRINKETS);

const UP = new THREE.Vector3(0, 1, 0);
const G = 22; // gravity for floaters (world units/s^2, softened for readability)

export class Floater {
  constructor(vessel, kind) {
    this.v = vessel;
    this.seed = Math.random() * 100;
    this.pos = new THREE.Vector2((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3);
    this.vel = new THREE.Vector2();
    this.vy = 0; this.yaw = Math.random() * Math.PI * 2; this.yawVel = 0;
    this.q = new THREE.Quaternion();
    this.held = false; this.holdTarget = new THREE.Vector2();
    this._wake = 0; this._t = 0;
    vessel.floaters.push(this);
    this.setKind(kind);
  }
  // move this trinket into another vessel (e.g. when the glass style changes)
  attach(vessel) {
    this.v.floaters.splice(this.v.floaters.indexOf(this), 1);
    this.v.group.remove(this.mesh);
    this.v = vessel; vessel.floaters.push(this); vessel.group.add(this.mesh);
  }
  dispose() {
    this.v.floaters.splice(this.v.floaters.indexOf(this), 1);
    this.v.group.remove(this.mesh);
    this.mesh.traverse((o) => o.geometry?.dispose());
  }
  setKind(kind) {
    if (this.mesh) { this.v.group.remove(this.mesh); this.mesh.traverse((o) => o.geometry?.dispose()); }
    this.kind = kind; this.def = TRINKETS[kind];
    this.mesh = this.def.build();
    this.mesh.traverse((o) => { o.userData.floater = this; if (o.isMesh) { o.layers.enable(OCCLUDER_LAYER); o.castShadow = true; } });
    this.v.group.add(this.mesh);
    // drop it in from above the rim: equip moment
    this.y = Math.max(this.v.level, this.v.base) + 0.9; this.vy = 0;
    this.yawVel = (Math.random() - 0.5) * 6;
  }
  get hasWater() { return this.v.water.mesh.visible && this.v.level > this.v.base + 0.035; }
  surfaceY() { return this.v.level + this.v.heightAt(this.pos.x, this.pos.y); }

  poke(power = 1) {
    this.vy -= 1.1 * power;
    this.yawVel += (Math.random() - 0.5) * 7 * power;
    this.vel.x += (Math.random() - 0.5) * 0.4 * power; this.vel.y += (Math.random() - 0.5) * 0.4 * power;
    if (this.hasWater) this.v.disturb(this.pos.x, this.pos.y, 0.022 * power, 0.12);
  }
  push(dx, dz) { this.vel.x += dx; this.vel.y += dz; }
  grab() { this.held = true; this.holdTarget.copy(this.pos); }
  release() { this.held = false; this.vel.multiplyScalar(0.9); }

  update(dt, time) {
    const v = this.v, d = this.def;
    const water = this.hasWater;
    const x = this.pos.x, z = this.pos.y;
    let gx = 0, gz = 0, surf = -Infinity;
    if (water) {
      const e = 0.035;
      surf = v.level + v.heightAt(x, z);
      gx = (v.heightAt(x + e, z) - v.heightAt(x - e, z)) / (2 * e);
      gz = (v.heightAt(x, z + e) - v.heightAt(x, z - e)) / (2 * e);
    }
    const floorY = v.base - d.bottom + 0.003;
    const floatY = Math.max(surf + d.ride, floorY);
    const wet = water && this.y <= floatY + 0.04;

    // ---- horizontal
    if (this.held) {
      this.vel.set((this.holdTarget.x - x) * 14, (this.holdTarget.y - z) * 14);
    } else if (wet) {
      this.vel.x -= gx * 9 * d.drift * dt; this.vel.y -= gz * 9 * d.drift * dt;
      // faint air current so nothing ever sits perfectly still
      this.vel.x += Math.sin(time * 0.23 + this.seed) * 0.012 * dt; this.vel.y += Math.cos(time * 0.19 + this.seed * 2) * 0.012 * dt;
      this.vel.multiplyScalar(Math.exp(-1.3 * dt));
    } else if (this.y <= floorY + 0.01) this.vel.multiplyScalar(Math.exp(-6 * dt));
    this.pos.addScaledVector(this.vel, dt);

    // ---- glass wall
    const R = Math.max(0.01, v.waterR(clamp(this.y, v.base, v.H)) - d.radius);
    const r = this.pos.length();
    if (r > R) {
      const n = this.pos.clone().divideScalar(r);
      this.pos.copy(n).multiplyScalar(R);
      const vn = this.vel.dot(n);
      if (vn > 0) {
        this.yawVel += (n.x * this.vel.y - n.y * this.vel.x) * 9;
        this.vel.addScaledVector(n, -vn * 1.5);
        if (wet && vn > 0.1) v.disturb(this.pos.x, this.pos.y, Math.min(vn * 0.012, 0.02), 0.09);
      }
    }

    // ---- vertical
    const prevVy = this.vy, wasAbove = this.y > floatY + 0.02;
    if (this.held) this.vy = (floatY + 0.3 - this.y) * 10;
    else {
      let a = -G;
      if (water && this.y < floatY + 0.06) a = Math.max(d.k * (floatY - this.y), -G) - d.c * this.vy;
      this.vy += a * dt;
    }
    this.y += this.vy * dt;
    if (this.y < floorY) { this.y = floorY; if (this.vy < 0) this.vy *= -0.25; }
    if (this.y > v.H + 1.5) this.y = v.H + 1.5;

    if (water) {
      // splash on landing
      if (wasAbove && this.y <= floatY + 0.01 && prevVy < -0.7) {
        v.disturb(this.pos.x, this.pos.y, Math.min(-prevVy * 0.014, 0.045), 0.14);
        v.kick((Math.random() - 0.5) * 0.06, (Math.random() - 0.5) * 0.06);
      }
      // bobbing pushes rings out; moving leaves a wake
      if (wet) {
        if (Math.abs(this.vy) > 0.05) v.disturb(this.pos.x, this.pos.y, clamp(-this.vy * dt * 0.08, -0.004, 0.004), 0.08);
        const speed = this.vel.length();
        this._wake += speed * dt;
        if (speed > 0.06 && this._wake > 0.03) { this._wake = 0; v.disturb(this.pos.x, this.pos.y, Math.min(speed * 0.005, 0.008), 0.075); }
      }
    }

    // ---- orientation: follow the surface normal, lean with motion, steer toward heading
    const speed = this.vel.length();
    if (d.steer && speed > 0.05 && !this.held) {
      const want = Math.atan2(-this.vel.y, this.vel.x);
      this.yawVel += wrapAngle(want - this.yaw) * d.steer * Math.min(speed, 1) * 7 * dt;
    }
    this.yawVel *= Math.exp(-(wet ? 1.8 : 0.6) * dt);
    this.yaw += this.yawVel * dt;
    const lean = this.held ? 0.35 : 0.1;
    const nx = wet ? -gx * d.tilt : 0, nz = wet ? -gz * d.tilt : 0;
    const n = new THREE.Vector3(nx + this.vel.x * lean, 1, nz + this.vel.y * lean).normalize();
    const target = new THREE.Quaternion().setFromUnitVectors(UP, n).multiply(new THREE.Quaternion().setFromAxisAngle(UP, this.yaw));
    this.q.slerp(target, 1 - Math.exp(-9 * dt));
    this.mesh.position.set(this.pos.x, this.y, this.pos.y);
    this.mesh.quaternion.copy(this.q);
  }
}

// Keep trinkets sharing a glass from overlapping: push pairs apart and trade the colliding velocity.
export function separateFloaters(list) {
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    const dx = b.pos.x - a.pos.x, dz = b.pos.y - a.pos.y, d = Math.hypot(dx, dz) || 1e-4;
    const min = (a.def.radius + b.def.radius) * 0.92;
    if (d >= min || Math.abs(a.y - b.y) > 0.3) continue;
    const nx = dx / d, nz = dz / d, push = (min - d) / 2;
    if (!a.held) { a.pos.x -= nx * push; a.pos.y -= nz * push; }
    if (!b.held) { b.pos.x += nx * push; b.pos.y += nz * push; }
    const rel = (b.vel.x - a.vel.x) * nx + (b.vel.y - a.vel.y) * nz;
    if (rel < 0) {
      const k = -rel * 0.8;
      a.vel.x -= nx * k; a.vel.y -= nz * k; b.vel.x += nx * k; b.vel.y += nz * k;
      a.yawVel += (Math.random() - 0.5) * k * 6; b.yawVel += (Math.random() - 0.5) * k * 6;
    }
  }
}
