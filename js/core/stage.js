// Renderer, scene, camera, studio environment and post-process: everything every space shares.
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { Stylizer } from './stylize.js';

function studioEnvironment() {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(30, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vP; void main(){ float y = normalize(vP).y; gl_FragColor = vec4(mix(vec3(0.04,0.035,0.03), vec3(0.36,0.34,0.31), smoothstep(-0.25, 0.9, y)), 1.0); }',
  })));
  const box = (w, h, pos, k, tint = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.copy(pos); m.lookAt(0, 1, 0); env.add(m);
  };
  box(2.2, 9, new THREE.Vector3(-7, 3.5, 5), 7, 0xfff1e0);   // warm key softbox: the long highlight on each glass
  box(1.2, 8, new THREE.Vector3(7.5, 3, -1), 5, 0xe3eeff);   // cool rim strip on the other edge
  box(7, 5, new THREE.Vector3(0, 10, 1), 1.6);
  box(10, 2, new THREE.Vector3(0, 1.5, 9), 0.8, 0xffe4c4);
  return env;
}

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping; // tone mapping happens in the stylize shader
  const DPR = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(DPR);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  RectAreaLightUniformsLib.init();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1c1916);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studioEnvironment(), 0.02).texture;
  scene.environmentIntensity = 0.55;
  // soft room light: warm from above, wood-brown bounce from the floor
  scene.add(new THREE.HemisphereLight(0xfff2e0, 0x4a3524, 0.9));

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  const stylizer = new Stylizer(renderer, scene, camera);

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    stylizer.setSize(innerWidth, innerHeight, DPR);
  }
  addEventListener('resize', resize);
  resize();
  return { renderer, scene, camera, stylizer, DPR };
}

// Glass and water can only cast all-or-nothing shadows in three.js, so their shadow pass throws away a
// fixed share of fragments in a fine screen-door pattern; the soft shadow filter blends it into a pale shadow.
const partialCache = {};
export function partialShadow(keep) {
  if (partialCache[keep]) return partialCache[keep];
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('void main() {', `void main() {
      if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > ${keep.toFixed(2)}) discard;`);
  };
  m.customProgramCacheKey = () => 'partial' + keep;
  return (partialCache[keep] = m);
}
export function castGlassShadows(vessel) {
  vessel.glass.castShadow = true; vessel.glass.customDepthMaterial = partialShadow(0.22);
  vessel.water.mesh.castShadow = true; vessel.water.mesh.customDepthMaterial = partialShadow(0.5);
}
