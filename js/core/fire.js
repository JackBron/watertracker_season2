// Procedural fire for torches (no textures): a camera-facing flame drawn by a noise shader, a soft glow
// halo, rising embers, and a flickering point light driven by the same noise. The flame body is
// alpha-blended (additive would wash out to white against a lit wall); glow and embers are additive.
// All of it is excluded from the outline pass (list `noOutline`).
import * as THREE from 'three';

const NOISE = /* glsl */`
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }`;

const vert = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const flameFrag = /* glsl */`
uniform float time, seed, intensity;
varying vec2 vUv;
${NOISE}
void main() {
  float h = vUv.y;                                            // 0 at the wick, 1 at the tip
  float n1 = fbm(vec2(vUv.x * 3.0, h * 2.2 - time * 2.4) + seed);
  float n2 = fbm(vec2(vUv.x * 7.0 + 4.0, h * 5.0 - time * 4.1) + seed * 2.0);
  float x = (vUv.x - 0.5) * 2.0;
  x += (n1 - 0.5) * 1.4 * h * h;                              // the tip licks sideways
  float width = 0.46 * pow(1.0 - h, 0.8) * (0.5 + 0.9 * n2) + 0.03;
  float shape = 1.0 - smoothstep(width * 0.45, width, abs(x));
  shape *= smoothstep(0.0, 0.1, h);                           // rounded base
  shape *= 1.0 - smoothstep(0.4 + 0.45 * n1, 1.0, h);         // ragged top
  shape *= smoothstep(0.25, 0.5, n2 + 0.66 - h * 0.85);       // splits into tongues as it rises
  // colour: dark red rim -> orange body -> yellow heart; a small white-hot core just above the wick
  float heart = (1.0 - smoothstep(width * 0.1, width * 0.45, abs(x))) * (1.0 - smoothstep(0.05, 0.6, h));
  float core = (1.0 - smoothstep(width * 0.05, width * 0.22, abs(x))) * (1.0 - smoothstep(0.03, 0.3, h));
  vec3 col = mix(vec3(0.55, 0.06, 0.01), vec3(1.0, 0.36, 0.03), smoothstep(0.0, 0.6, shape));
  col = mix(col, vec3(1.0, 0.68, 0.16), heart * shape);
  col = mix(col, vec3(1.0, 0.9, 0.62), core * shape);
  gl_FragColor = vec4(col * intensity, shape);
}`;

const glowFrag = /* glsl */`
uniform float intensity;
varying vec2 vUv;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float g = pow(max(0.0, 1.0 - d), 2.4);
  gl_FragColor = vec4(vec3(1.0, 0.5, 0.15) * g * intensity, g);
}`;

const fx = (fragmentShader, uniforms, blending) => new THREE.ShaderMaterial({
  vertexShader: vert, fragmentShader, uniforms, transparent: true, depthWrite: false, blending, side: THREE.DoubleSide,
});

export function createTorchFlame({ size = 1, lightIntensity = 60 } = {}) {
  const group = new THREE.Group();
  const seed = Math.random() * 50;
  const flameGeo = new THREE.PlaneGeometry(0.9 * size, 1.25 * size); flameGeo.translate(0, 0.6 * size, 0);
  const flame = new THREE.Mesh(flameGeo, fx(flameFrag, { time: { value: 0 }, seed: { value: seed }, intensity: { value: 0.95 } }, THREE.NormalBlending));
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.4 * size, 3.4 * size), fx(glowFrag, { intensity: { value: 0.2 } }, THREE.AdditiveBlending));
  glow.position.y = 0.55 * size;
  flame.renderOrder = 5; glow.renderOrder = 4;

  // embers: short-lived sparks that drift up and fade
  const N = 22, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const embers = Array.from({ length: N }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1 }));
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  emberGeo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const sparks = new THREE.Points(emberGeo, new THREE.PointsMaterial({ size: 0.07 * size, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sparks.frustumCulled = false;

  const light = new THREE.PointLight(0xff8f3a, lightIntensity, 30, 2);
  light.position.set(0, 0.9 * size, 0.9); // off the wall, so it doesn't burn a white spot into it
  group.add(glow, flame, sparks, light);

  const _wp = new THREE.Vector3(), _pq = new THREE.Quaternion(), _q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  function update(dt, time, camera) {
    flame.material.uniforms.time.value = time;
    // flicker: layered sines, shared by the light, the flame's height and the glow
    const n = Math.sin(time * 9.1 + seed) * 0.5 + Math.sin(time * 17.3 + seed * 2) * 0.3 + Math.sin(time * 3.7 + seed) * 0.2;
    light.intensity = lightIntensity * (0.85 + n * 0.22);
    flame.scale.set(1 + n * 0.05, 1 + n * 0.12, 1);
    glow.material.uniforms.intensity.value = 0.18 + n * 0.05;
    // turn the flat flame and glow to face the camera around the vertical axis
    group.getWorldPosition(_wp);
    const yaw = Math.atan2(camera.position.x - _wp.x, camera.position.z - _wp.z);
    group.parent.getWorldQuaternion(_pq).invert();
    _q.setFromAxisAngle(Y, yaw).premultiply(_pq);
    flame.quaternion.copy(_q); glow.quaternion.copy(_q);
    // embers
    embers.forEach((e, i) => {
      e.life -= dt;
      if (e.life <= 0) {
        if (Math.random() < dt * 6) { e.max = e.life = 0.8 + Math.random() * 1.2; e.p.set((Math.random() - 0.5) * 0.2 * size, 0.4 * size, (Math.random() - 0.5) * 0.2 * size); e.v.set((Math.random() - 0.5) * 0.3, 0.8 + Math.random() * 0.9, (Math.random() - 0.5) * 0.3); }
        else { pos[i * 3 + 1] = -999; return; }
      }
      e.v.x += Math.sin(time * 6 + i) * 0.6 * dt;
      e.p.addScaledVector(e.v, dt * size);
      const k = Math.max(0, e.life / e.max);
      pos.set([e.p.x, e.p.y, e.p.z], i * 3);
      col.set([1.0 * k * 2, 0.45 * k * k * 2, 0.1 * k * k], i * 3);
    });
    emberGeo.attributes.position.needsUpdate = true; emberGeo.attributes.color.needsUpdate = true;
  }
  return { group, light, update, noOutline: [flame, glow, sparks] };
}
