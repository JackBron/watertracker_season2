// Water effects shared by every space: splash drops, rising bubbles, and the stream of water that
// falls from above the screen into a glass.
import * as THREE from 'three';
import { makeWaterMaterial } from './vessels.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

// ---------------------------------------------------------------- splash drops
export class Drops {
  constructor(scene, n = 240) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), makeWaterMaterial({ thickness: 0.05 }), n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.list = Array.from({ length: n }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, r: 0, vessel: null }));
    this.cursor = 0;
  }
  spawn(vessel, p, v, r) { const d = this.list[this.cursor++ % this.list.length]; d.p.copy(p); d.v.copy(v); d.life = 1.2; d.r = r; d.vessel = vessel; }
  update(dt) {
    this.list.forEach((d, i) => {
      if (d.life > 0) {
        d.v.y -= 12 * dt; d.p.addScaledVector(d.v, dt); d.life -= dt;
        _p.copy(d.p); d.vessel.group.worldToLocal(_p);
        if (d.v.y < 0 && _p.y < d.vessel.level && Math.hypot(_p.x, _p.z) < d.vessel.waterR(d.vessel.level)) { d.vessel.disturb(_p.x, _p.z, 0.004, 0.06); d.life = 0; }
      }
      _s.setScalar(d.life > 0 ? d.r : 0); _m.compose(d.p, _q, _s); this.mesh.setMatrixAt(i, _m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- bubbles
// Air in water: bright Fresnel rim, clear middle, a pin-point highlight. Drawn after the water and
// before the glass, so they read as inside it. They wobble up, then pop with a tiny ripple.
const bubbleMaterial = () => new THREE.ShaderMaterial({
  vertexShader: `#include <common>
    varying vec3 vN; varying vec3 vV;
    void main() {
      #include <beginnormal_vertex>
      #include <defaultnormal_vertex>
      #include <begin_vertex>
      #include <project_vertex>
      vN = normalize(transformedNormal); vV = -mvPosition.xyz;
    }`,
  fragmentShader: `varying vec3 vN; varying vec3 vV;
    void main() {
      vec3 n = normalize(vN), v = normalize(vV);
      float rim = pow(1.0 - abs(dot(n, v)), 2.2);
      float spec = pow(max(dot(reflect(-v, n), normalize(vec3(-0.4, 0.75, 0.55))), 0.0), 36.0);
      gl_FragColor = vec4(vec3(0.82, 0.94, 1.0) * rim * 1.1 + spec * 1.6, clamp(rim * 0.8 + spec, 0.0, 1.0));
    }`,
  transparent: true, depthWrite: false,
});

export class Bubbles {
  constructor(scene, n = 600) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), bubbleMaterial(), n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1.5;
    scene.add(this.mesh);
    this.list = Array.from({ length: n }, () => ({ v: null, p: new THREE.Vector3(), vy: 0, r: 0, ph: 0, life: 0 }));
    this.cursor = 0;
    this.rate = 0.8; // ambient bubbles per glass per second
  }
  spawn(vessel, x, y, z, r, vy = 0) {
    const b = this.list[this.cursor++ % this.list.length];
    b.v = vessel; b.p.set(x, y, z); b.r = r; b.vy = vy; b.ph = Math.random() * 10; b.life = 12;
  }
  // bubbles driven under the surface where a stream lands
  plunge(vessel, x, z, n = 3) {
    for (let i = 0; i < n; i++) {
      const depth = 0.05 + Math.random() * 0.45;
      this.spawn(vessel, x + (Math.random() - 0.5) * 0.18, vessel.level - depth, z + (Math.random() - 0.5) * 0.18, 0.008 + Math.random() * 0.022, -0.6 - Math.random());
    }
  }
  ambient(vessels, dt) {
    for (const v of vessels) {
      if (!v.water.mesh.visible || Math.random() > this.rate * dt) continue;
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * v.waterR(v.base + 0.02) * 0.85;
      this.spawn(v, Math.cos(a) * r, v.base + 0.03, Math.sin(a) * r, 0.007 + Math.random() * 0.018, 0.05);
    }
  }
  update(dt, time) {
    this.list.forEach((b, i) => {
      if (b.life > 0) {
        const v = b.v;
        if (!v.water.mesh.visible || !v.group.parent) b.life = 0;
        else {
          b.life -= dt;
          const rise = 0.35 + b.r * 18;                      // bigger bubbles rise faster
          b.vy += (rise - b.vy) * Math.min(1, dt * 3);
          b.p.y += b.vy * dt;
          b.p.x += Math.sin(time * 7 + b.ph) * 0.06 * dt; b.p.z += Math.cos(time * 6 + b.ph * 1.7) * 0.06 * dt;
          const R = v.waterR(clamp(b.p.y, v.base, v.H)) - b.r - 0.01, d = Math.hypot(b.p.x, b.p.z);
          if (d > R) { b.p.x *= R / d; b.p.z *= R / d; }
          if (b.p.y < v.base + b.r) b.p.y = v.base + b.r;
          if (b.p.y > v.level + v.heightAt(b.p.x, b.p.z) - b.r * 0.4) { v.disturb(b.p.x, b.p.z, 0.0008 + b.r * 0.04, 0.05); b.life = 0; }
        }
      }
      if (b.life > 0) {
        _p.copy(b.p); b.v.group.localToWorld(_p);
        _s.setScalar(b.r); _m.compose(_p, _q, _s);
      } else _m.makeScale(0, 0, 0);
      this.mesh.setMatrixAt(i, _m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the falling stream
// Water falls from srcY (above the top of the screen) onto a fixed point in the world. The head of the
// stream falls under gravity, it runs for a time set by the volume, then the tail falls. delivered
// goes 0 -> 1 while water lands; landed is set once the tail hits the surface.
const G = 30, V0 = 1.5;
const fallTime = (d) => (-V0 + Math.sqrt(V0 * V0 + 2 * G * Math.max(0, d))) / G;
const fallDist = (t) => V0 * t + 0.5 * G * t * t;
let streamMat;

export class Stream {
  constructor({ scene, vessel, col, srcY, ml, delay = 0, drops, bubbles }) {
    Object.assign(this, { scene, vessel, col: col.clone(), srcY, delay, drops, bubbles });
    this.flowDur = clamp(0.7 + (ml / 500) * 1.4, 0.9, 2.2);
    this.thick = 0.75 + (ml / 500) * 0.5;
    this.t = 0; this.tImpact = null; this.landed = false; this.delivered = 0;
    streamMat ||= makeWaterMaterial({ thickness: 0.15, attenuationDistance: 0.6 });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), streamMat);
    this.mesh.renderOrder = 1; this.mesh.visible = false;
    this.mesh.userData.maskColor = vessel.water.mesh.userData.maskColor; // Hatch paints the stream like its glass
    scene.add(this.mesh);
  }
  set layers(l) { this.mesh.layers.enable(l); }
  update(dt, time) {
    const v = this.vessel;
    this.t += dt;
    const ts = this.t - this.delay;
    const vp = v.group.getWorldPosition(_p);
    const surfY = vp.y + v.level;
    const local = { x: this.col.x - vp.x, z: this.col.z - vp.z };
    let headY = this.srcY, tailY = this.srcY;
    if (ts > 0) headY = this.srcY - fallDist(ts);
    if (this.tImpact === null && ts > 0 && headY <= surfY) {
      this.tImpact = ts;
      v.disturb(local.x, local.z, 0.035 * this.thick, 0.14); v.kick(0, -0.04);
      this.bubbles?.plunge(v, local.x, local.z, 10);
    }
    const tTail = this.tImpact !== null ? this.tImpact - fallTime(this.srcY - surfY) + this.flowDur : Infinity;
    if (ts > tTail) tailY = this.srcY - fallDist(ts - tTail);
    const impacting = this.tImpact !== null && tailY > surfY;
    if (this.tImpact !== null) this.delivered = clamp((ts - this.tImpact) / this.flowDur, 0, 1);
    if (this.tImpact !== null && tailY <= surfY) { this.landed = true; this.delivered = 1; }

    const yTop = tailY, yBot = Math.max(headY, surfY - 0.06);
    if (yTop - yBot > 0.02) this._draw(yTop, yBot, time); else this.mesh.visible = false;

    if (impacting) {
      v.disturb(local.x, local.z, 0.004 * this.thick, 0.1);
      for (const f of v.floaters) {
        const dx = f.pos.x - local.x, dz = f.pos.y - local.z, dist = Math.hypot(dx, dz);
        if (dist < 0.6 && !f.held) { const k = (1 - dist / 0.6) * 0.06; f.push((dx / (dist || 1)) * k, (dz / (dist || 1)) * k); f.vy -= k * 0.4; }
      }
      if (Math.random() < 0.8) this.bubbles?.plunge(v, local.x, local.z, 1);
      if (this.drops && Math.random() < 0.8) for (let i = 0; i < 2; i++) {
        this.drops.spawn(v, new THREE.Vector3(this.col.x, surfY, this.col.z), new THREE.Vector3((Math.random() - 0.5) * 1.3, 1.3 + Math.random() * 1.7, (Math.random() - 0.5) * 1.3), 0.012 + Math.random() * 0.02);
      }
    }
    return this;
  }
  _draw(yTop, yBot, time) {
    const h = yTop - yBot, segs = Math.max(2, Math.ceil(h * 4));
    const geo = new THREE.CylinderGeometry(0.05 * this.thick, 0.028 * this.thick, h, 12, segs, true);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + (yTop + yBot) / 2;
      p.setX(i, p.getX(i) + Math.sin(y * 2.7 + time * 13) * 0.008);
      p.setZ(i, p.getZ(i) + Math.cos(y * 3.1 + time * 11) * 0.006);
    }
    geo.computeVertexNormals();
    this.mesh.geometry.dispose(); this.mesh.geometry = geo;
    this.mesh.position.set(this.col.x, (yTop + yBot) / 2, this.col.z);
    this.mesh.visible = true;
  }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
}
