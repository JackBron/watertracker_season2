// Post-process: renders the scene into an HDR target, a normal/depth target and a water mask,
// then one full-screen shader tone-maps and draws either the realistic or the cross-hatch look.
import * as THREE from 'three';

export const MODES = { realistic: 0, hatch: 1 };
export const WATER_LAYER = 2;    // water meshes: drawn white into the water mask
export const OCCLUDER_LAYER = 3; // things floating in water (trinkets): cut out of the mask where above the surface
export const CLEAN_LAYER = 4;
const DEFAULT_WASH = new THREE.Color(0x9fd0ea);    // signs and other lettering: the Hatch look leaves them unhatched so they stay legible

const ndVert = /* glsl */`
#include <common>
varying vec3 vN; varying float vDepth;
void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  vN = normalize(transformedNormal);
  vDepth = -mvPosition.z;
}`;
const ndFrag = /* glsl */`
uniform float far;
varying vec3 vN; varying float vDepth;
void main() {
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  gl_FragColor = vec4(n * 0.5 + 0.5, vDepth / far);
}`;

const quadVert = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const quadFrag = /* glsl */`
uniform sampler2D tColor, tND, tMask;
uniform vec2 res;
uniform float dpr, mode, time, wash, exposure, split, contrast, far, aoStrength, aoRadius;
uniform mat4 invProj;
uniform vec3 paper, ink;
varying vec2 vUv;

vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 grade(vec2 uv) { return toSRGB(aces(texture2D(tColor, uv).rgb * exposure)); }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }

// view-space position of the surface seen at uv (from the linear depth in the normal/depth target)
vec3 viewPos(vec2 uv, float d) {
  vec4 p = invProj * vec4(uv * 2.0 - 1.0, -1.0, 1.0);
  vec3 dir = p.xyz / p.w;
  return dir * (d / -dir.z);
}

// Screen-space ambient occlusion: how much nearby geometry sits "above" this surface's normal.
// Darkens creases, corners and contact points (glass on tray, shelf meeting wall, under shelves).
float ambientOcclusion(vec2 uv) {
  vec4 c = texture2D(tND, uv);
  float d = c.a * far;
  if (c.a > 0.995) return 0.0;
  vec3 P = viewPos(uv, d), N = normalize(c.rgb * 2.0 - 1.0);
  float rPx = clamp(aoRadius * res.y * 1.2 / d, 4.0 * dpr, 90.0 * dpr);
  float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  float occ = 0.0;
  for (int i = 0; i < 14; i++) {
    float t = (float(i) + 0.5) / 14.0;
    float a = float(i) * 2.39996 + spin;
    vec2 suv = uv + vec2(cos(a), sin(a)) * t * rPx / res;
    float sd = texture2D(tND, suv).a * far;
    vec3 v = viewPos(suv, sd) - P;
    float dist = length(v);
    float range = 1.0 - smoothstep(aoRadius * 0.6, aoRadius * 1.6, dist);
    occ += max(0.0, dot(N, v / max(dist, 1e-4)) - 0.12) * range;
  }
  return clamp(occ / 14.0 * 2.2, 0.0, 1.0);
}

// Sobel over depth + normals -> outline strength
float edges(vec2 uv, float px) {
  vec2 o = px / res;
  float s[9]; vec3 n[9]; float dc = texture2D(tND, uv).a;
  int k = 0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec4 t = texture2D(tND, uv + vec2(float(i), float(j)) * o);
    n[k] = t.rgb * 2.0 - 1.0;
    s[k] = t.a * 60.0 / max(dc * 6.0, 0.25) + (t.r + t.g + t.b) * 0.8;
    k++;
  }
  float gx = (s[2] + 2.0 * s[5] + s[8]) - (s[0] + 2.0 * s[3] + s[6]);
  float gy = (s[6] + 2.0 * s[7] + s[8]) - (s[0] + 2.0 * s[1] + s[2]);
  float nEdge = 0.0;
  for (int i = 0; i < 9; i++) nEdge = max(nEdge, 1.0 - dot(n[4], n[i]));
  return clamp(max(length(vec2(gx, gy)) * 0.35, nEdge * 2.2), 0.0, 1.0);
}

float hatchLine(vec2 p, float ang, float spacing, float w) {
  vec2 d = vec2(cos(ang), sin(ang));
  float v = dot(p, d) / spacing;
  float id = floor(v);
  v += (hash(vec2(id, ang)) - 0.5) * 0.25;            // per-line jitter
  float f = abs(fract(v) - 0.5) * 2.0;                 // 0 at line centre
  float aa = fwidth(v) * 2.0;
  float line = (1.0 - smoothstep(w - aa, w + aa, f)) * smoothstep(0.0, 0.06, w);
  float along = dot(p, vec2(-d.y, d.x));               // pencil breaks along the stroke
  line *= smoothstep(0.15, 0.45, noise(vec2(along * 0.045, id * 3.7)));
  return line;
}

vec3 paperAt(vec2 p) {
  float grain = fbm(p * 0.35) * 0.6 + noise(p * 1.7) * 0.4;
  return paper * (0.93 + 0.07 * grain);
}

vec3 realistic(vec2 uv) {
  vec3 c = grade(uv) * (1.0 - ambientOcclusion(uv) * aoStrength);
  vec2 q = uv - 0.5;
  c *= 1.0 - dot(q, q) * 0.45;                                    // vignette
  c += (hash(gl_FragCoord.xy + fract(time) * 100.0) - 0.5) * 0.012; // grain
  return c;
}

// Ink and colour. The page carries the Realistic look's own colour (a touch richer), with paper as grain
// rather than a cream tint, so the saturation matches Realistic. Hatching only describes shadow, and
// outlines carry the form. Signs and plaques (the "clean" layer) show their Realistic pixels untouched
// by hatching, wash or highlight bleaching, so their lettering stays crisp.
vec3 hatchLook(vec2 uv) {
  float ao = ambientOcclusion(uv);
  vec3 raw = grade(uv);
  vec3 col = raw * (1.0 - ao * aoStrength * 1.2);
  float L = luma(col);
  float glint = smoothstep(0.86, 0.97, luma(raw));             // specular highlights stay bare paper
  vec2 p = gl_FragCoord.xy / dpr;
  p += (vec2(noise(p * 0.03), noise(p * 0.03 + 17.0)) - 0.5) * 5.0; // hand wobble

  // mask: rgb = this water's wash colour (a = 1), clean things a = 0.5, everything else a = 0
  vec4 mk = texture2D(tMask, uv);
  // water alpha runs 0.75 (bottom) -> 1.0 (surface), so it also tells us how deep this pixel is
  float wm = smoothstep(0.64, 0.74, mk.a);
  float clean = smoothstep(0.3, 0.42, mk.a) * (1.0 - smoothstep(0.55, 0.62, mk.a));
  glint *= 1.0 - clean;                                          // never bleach a plaque's lettering
  float depthT = clamp((mk.a - 0.75) / 0.25, 0.0, 1.0);            // 0 at the bottom, 1 at the surface
  vec3 wash1 = clamp(mk.rgb / max(smoothstep(0.0, 0.75, mk.a), 0.001), 0.0, 1.0);
  // deeper water: the wash squared (richer, darker); near the surface: the wash, slightly lifted
  vec3 waterWash = toSRGB(mix(wash1 * wash1 * 0.92, min(wash1 * 1.05, vec3(1.0)), smoothstep(0.0, 1.0, depthT)));
  vec3 waterInk = mix(ink, toSRGB(wash1) * 0.42, 0.75);

  // hatching only in the darker half of the tones
  float tone = clamp((0.5 - L) * contrast + 0.5, 0.0, 1.0);
  float inkAmt = 0.0;
  inkAmt = max(inkAmt, hatchLine(p, 0.785, 6.5, clamp((tone - 0.46) * 1.4, 0.0, 0.48)));
  inkAmt = max(inkAmt, hatchLine(p, -0.785, 6.5, clamp((tone - 0.62) * 1.6, 0.0, 0.45)));
  inkAmt = max(inkAmt, hatchLine(p, 0.0, 5.0, clamp((tone - 0.78) * 2.0, 0.0, 0.45)));
  inkAmt = max(inkAmt, hatchLine(p, 1.571, 4.5, clamp((tone - 0.9) * 3.0, 0.0, 0.5)));
  inkAmt *= (0.78 + 0.22 * noise(p * 0.9)) * (1.0 - glint) * (1.0 - clean);

  // water: slow horizontal strokes in the water's own ink, lighter across the top surface
  vec2 pw = p + vec2(0.0, sin(p.x * 0.045 + time * 1.3) * 2.2 + sin(p.x * 0.13 - time * 0.7) * 0.8);
  float up = texture2D(tND, uv).g * 2.0 - 1.0;
  float surface = wm * smoothstep(0.45, 0.8, up);
  float waterLines = hatchLine(pw, 1.5708, 7.5, 0.08 + (1.0 - depthT) * 0.24 + tone * 0.12) * (1.0 - surface * 0.7); // heavier toward the bottom
  inkAmt = max(inkAmt * (1.0 - wm * 0.6), waterLines * wm * 0.6);

  // depth-weighted contours: heavier when near
  float d = texture2D(tND, uv).a * far;
  float near = 1.0 - smoothstep(10.0, 40.0, d);
  float outline = smoothstep(0.3, 0.75, max(edges(uv, 1.0), edges(uv, mix(1.0, 2.2, near) * dpr) * near)) * mix(0.75, 1.0, near);

  // colour fill: Realistic colour, slightly richer, with the paper only as grain
  vec3 paperC = paperAt(p);
  vec3 grain = paperC / paper;                                   // ~1, carries the paper texture
  vec3 rich = clamp(mix(vec3(L), col, 1.18), 0.0, 1.0);          // a little more saturated than Realistic
  vec3 colour = mix(rich, vec3(1.0), 0.05) * grain;
  vec3 fill = mix(paperC, colour, wash);                         // wash 0 = paper-toned, 1 = full colour
  // water: its Realistic colour and depth, blended with the painted wash so it still reads as drawn water
  vec3 waterFill = mix(paperC * waterWash * mix(0.9, 1.04, L), colour, 0.55 * wash);
  fill = mix(fill, waterFill, wm * (0.5 + 0.45 * wash) * (1.0 - surface * 0.3));
  fill = mix(fill, vec3(1.0), glint * 0.9);
  // clean layer (plaques, signs): the true pixels, a whisper of paper grain
  fill = mix(fill, raw * mix(vec3(1.0), grain, 0.4), clean);

  vec3 inkC = mix(ink, waterInk, wm * (1.0 - outline * 0.6));
  return mix(fill, inkC, clamp(max(inkAmt * 0.85, outline), 0.0, 1.0) * 0.92);
}

void main() {
  float m = mode;
  if (split > 0.0 && vUv.x < split) m = 0.0;
  vec3 c = m < 0.5 ? realistic(vUv) : hatchLook(vUv);
  if (split > 0.0 && abs(gl_FragCoord.x - split * res.x) < dpr) c = ink;
  gl_FragColor = vec4(c, 1.0);
}`;

export class Stylizer {
  constructor(renderer, scene, camera) {
    Object.assign(this, { renderer, scene, camera });
    const opts = { type: THREE.HalfFloatType, depthBuffer: true };
    this.colorRT = new THREE.WebGLRenderTarget(1, 1, { ...opts, samples: 4 });
    this.ndRT = new THREE.WebGLRenderTarget(1, 1, opts);
    this.ndMat = new THREE.ShaderMaterial({ vertexShader: ndVert, fragmentShader: ndFrag, uniforms: { far: { value: camera.far } }, side: THREE.DoubleSide });
    this.maskRT = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
    // mask materials write alpha directly (no blending): 1 = water, 0.5 = clean, 0 = cut out
    const raw = (opacity) => new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity, blending: THREE.NoBlending, side: THREE.DoubleSide });
    this.maskClean = raw(0.5); this.maskCut = raw(0);
    this.maskVert = 'varying float vY; void main() { vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
    this.maskFrag = `uniform vec3 color; uniform float top, bottom; varying float vY;
      void main() { float t = clamp((vY - bottom) / max(top - bottom, 0.05), 0.0, 1.0); gl_FragColor = vec4(color, 0.75 + 0.25 * t); }`;
    this.uniforms = {
      tColor: { value: this.colorRT.texture }, tND: { value: this.ndRT.texture }, tMask: { value: this.maskRT.texture },
      res: { value: new THREE.Vector2(1, 1) }, dpr: { value: 1 }, mode: { value: 1 }, time: { value: 0 },
      wash: { value: 1.0 }, exposure: { value: 0.85 }, split: { value: 0 }, contrast: { value: 1.35 },
      far: { value: camera.far }, invProj: { value: new THREE.Matrix4() }, aoStrength: { value: 0.6 }, aoRadius: { value: 0.5 },
      paper: { value: new THREE.Color().setRGB(0.945, 0.918, 0.851) }, // display-space colours
      ink: { value: new THREE.Color().setRGB(0.11, 0.135, 0.19) },
    };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader: quadFrag, uniforms: this.uniforms, depthTest: false, depthWrite: false }));
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene(); this.quadScene.add(this.quad);
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.hideInNormals = [];
  }
  setSize(w, h, dpr) {
    const W = Math.floor(w * dpr), Hh = Math.floor(h * dpr);
    this.colorRT.setSize(W, Hh); this.ndRT.setSize(W, Hh); this.maskRT.setSize(Math.ceil(W / 2), Math.ceil(Hh / 2));
    this.uniforms.res.value.set(W, Hh); this.uniforms.dpr.value = dpr;
  }
  set mode(m) { this.uniforms.mode.value = m; }
  get mode() { return this.uniforms.mode.value; }

  render(time) {
    const { renderer, scene, camera, uniforms } = this;
    uniforms.time.value = time;
    uniforms.invProj.value.copy(camera.projectionMatrixInverse);
    uniforms.far.value = camera.far; this.ndMat.uniforms.far.value = camera.far;
    // normals + depth: outlines and ambient occlusion in both looks. Shadow maps only need
    // rendering once per frame (in the colour pass below), so skip them for these helper passes.
    const bg = scene.background, layers = camera.layers.mask, shadowAuto = renderer.shadowMap.autoUpdate;
    const vis = this.hideInNormals.map((o) => o.visible);
    this.hideInNormals.forEach((o) => (o.visible = false));
    scene.background = null;
    renderer.shadowMap.autoUpdate = false;
    scene.overrideMaterial = this.ndMat;
    renderer.setRenderTarget(this.ndRT);
    renderer.setClearColor(0x8080ff, 1); renderer.clear();
    renderer.render(scene, camera);
    if (uniforms.mode.value > 0.5) {
      // mask: clean lettering first, then each water body in its own wash colour, then floating things cut out
      renderer.setRenderTarget(this.maskRT);
      renderer.setClearColor(0x000000, 0); renderer.clear();
      camera.layers.set(CLEAN_LAYER); scene.overrideMaterial = this.maskClean;
      renderer.render(scene, camera);
      const ac = renderer.autoClear; renderer.autoClear = false;
      scene.overrideMaterial = null; camera.layers.set(WATER_LAYER);
      const swapped = [];
      scene.traverseVisible((o) => {
        if (!o.isMesh || !o.layers.isEnabled(WATER_LAYER)) return;
        // each water body gets its own mask material: wash colour in rgb, depth (bottom -> surface) in alpha
        const mm = (o.userData.maskMat ||= new THREE.ShaderMaterial({
          vertexShader: this.maskVert, fragmentShader: this.maskFrag, side: THREE.DoubleSide,
          uniforms: { color: { value: new THREE.Color() }, top: { value: 1 }, bottom: { value: 0 } },
        }));
        mm.uniforms.color.value.copy(o.userData.maskColor ?? DEFAULT_WASH);
        const v = o.userData.vessel;
        mm.uniforms.top.value = v ? v.level : -999; mm.uniforms.bottom.value = v ? v.base : -1e3; // streams read as surface water
        swapped.push([o, o.material]); o.material = mm;
      });
      renderer.render(scene, camera);
      swapped.forEach(([o, m]) => (o.material = m));
      camera.layers.set(OCCLUDER_LAYER); scene.overrideMaterial = this.maskCut;
      renderer.render(scene, camera);
      renderer.autoClear = ac;
      camera.layers.mask = layers;
    }
    scene.overrideMaterial = null; scene.background = bg;
    this.hideInNormals.forEach((o, i) => (o.visible = vis[i]));
    renderer.shadowMap.autoUpdate = shadowAuto;
    renderer.setRenderTarget(this.colorRT);
    renderer.setClearColor(0x000000, 1); renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.quadScene, this.quadCam);
  }
}
