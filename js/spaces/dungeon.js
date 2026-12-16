// The dungeon entrance (turn right from the bar): a placeholder arched door in a stone wall, two
// flickering torches, and stairs going down behind it. What lies beyond gets planned later.
import * as THREE from 'three';
import { stoneTexture, woodTexture, canvasTex } from '../core/textures.js';
import { HUB_Z, DOOR } from './hall.js';
import { CLEAN_LAYER } from '../core/stylize.js';
import { createTorchFlame } from '../core/fire.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const $ = (s) => document.querySelector(s);

export function createDungeon(ctx, { floorY, halfW, wallZ }) {
  const { scene, camera } = ctx.stage;
  const root = new THREE.Group(); root.name = 'dungeon'; scene.add(root);
  // local frame: origin on the floor at the door, +z pointing into the room (toward -x in world)
  const door = new THREE.Group();
  door.position.set(halfW, floorY, HUB_Z); door.rotation.y = -Math.PI / 2;
  root.add(door);

  const lights = [];
  const OW = DOOR.width, ORECT = DOOR.rect;    // opening width, height of its straight sides (hall.js cuts the wall)
  const arch = (path, w, rect, x0 = 0) => {
    path.moveTo(x0 - w / 2, 0); path.lineTo(x0 + w / 2, 0); path.lineTo(x0 + w / 2, rect);
    path.absarc(x0, rect, w / 2, 0, Math.PI, false); path.lineTo(x0 - w / 2, 0); return path;
  };
  const stoneTex = stoneTexture(); stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping; stoneTex.repeat.set(0.08, 0.08);
  const stone = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.92 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x1d1d1f, metalness: 0.8, roughness: 0.45 });

  // raised stone frame with a keystone
  {
    const F = arch(new THREE.Shape(), OW + 2.6, ORECT);
    F.holes.push(arch(new THREE.Path(), OW, ORECT));
    const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(F, { depth: 0.6, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 40 }),
      new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xb9b2a6, roughness: 0.85 }));
    frame.castShadow = frame.receiveShadow = true; door.add(frame);
    const key = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.6, 0.9), frame.material);
    key.position.set(0, ORECT + OW / 2 + 0.9, 0.25); key.castShadow = true; door.add(key);
    const step = new THREE.Mesh(new THREE.BoxGeometry(OW + 3.4, 0.35, 2.2), frame.material);
    step.position.set(0, 0.17, 1.1); step.receiveShadow = step.castShadow = true; door.add(step);
  }
  // tunnel and stairs down behind the door
  {
    // same arch, but its floor 5 below the room so the stairs can descend inside it
    const T = new THREE.Shape(); T.moveTo(-OW / 2, -5); T.lineTo(OW / 2, -5); T.lineTo(OW / 2, ORECT);
    T.absarc(0, ORECT, OW / 2, 0, Math.PI, false); T.lineTo(-OW / 2, -5);
    const tunnel = new THREE.Mesh(new THREE.ExtrudeGeometry(T, { depth: 10, bevelEnabled: false, curveSegments: 32 }), new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x6e6660, roughness: 0.95, side: THREE.BackSide }));
    tunnel.position.z = -10; door.add(tunnel);
    for (let i = 0; i < 9; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(OW - 0.2, 0.5, 1.1), stone);
      st.position.set(0, -0.25 - i * 0.5, -1.2 - i * 1.0); st.receiveShadow = true; door.add(st);
    }
    const deep = new THREE.PointLight(0xff7a2e, 45, 16, 2); deep.position.set(0, -3, -7); door.add(deep); lights.push(deep);
  }
  // the two door leaves: planks, iron straps and studs, ring pulls. Each hinges on its outer edge.
  const leaves = [-1, 1].map((side) => {
    // half the arch, drawn with the hinge at x = 0; e points from the hinge toward the centre seam
    const e = -side, s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(e * OW / 2, 0); s.lineTo(e * OW / 2, ORECT + OW / 2);
    s.absarc(e * OW / 2, ORECT, OW / 2, Math.PI / 2, e > 0 ? Math.PI : 0, e < 0);
    s.lineTo(0, 0);
    const woodTex = woodTexture({ light: 22, hue: 22, sat: 30 });
    woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping; woodTex.rotation = Math.PI / 2; woodTex.repeat.set(0.25, 0.25);
    const leaf = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.32, bevelEnabled: false, curveSegments: 24 }), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 }));
    leaf.castShadow = leaf.receiveShadow = true;
    const hinge = new THREE.Group(); hinge.position.set(side * OW / 2, 0, 0.05);
    leaf.position.x = 0; hinge.add(leaf);
    for (const y of [1.6, 4.6, 7.6]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(OW / 2 - 0.25, 0.28, 0.06), iron);
      strap.position.set(e * (OW / 4), y, 0.35); strap.castShadow = true; hinge.add(strap);
      for (let i = 0; i < 4; i++) {
        const stud = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), iron);
        stud.position.set(e * (0.45 + i * 0.85), y, 0.39); hinge.add(stud);
      }
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 10, 28), iron);
    ring.position.set(e * (OW / 2 - 0.6), 4.0, 0.45); ring.castShadow = true; hinge.add(ring);
    hinge.userData.e = e;
    door.add(hinge);
    return hinge;
  });
  // carved sign above the door
  {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.1), new THREE.MeshStandardMaterial({
      map: canvasTex(1280, 220, (g, w, h) => {
        g.fillStyle = '#b3aa9a'; g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
        g.font = '600 92px "Iowan Old Style", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        if ('letterSpacing' in g) g.letterSpacing = '10px';
        g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillText('DAILY DUNGEON', w / 2 + 2, h / 2 + 6);
        g.fillStyle = '#2b2622'; g.fillText('DAILY DUNGEON', w / 2, h / 2 + 3);
      }), roughness: 0.9,
    }));
    sign.position.set(0, ORECT + OW / 2 + 2.5, 0.12); sign.receiveShadow = true; sign.layers.enable(CLEAN_LAYER); door.add(sign);
  }
  // torches
  const flames = [-1, 1].map((side) => {
    const g = new THREE.Group(); g.position.set(side * (OW / 2 + 2.6), 8.2, 0.4);
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.9, 0.6), iron); bracket.position.set(0, -0.6, -0.1); g.add(bracket);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 1.6, 10), new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.9 }));
    stick.rotation.x = 0.25; stick.position.set(0, 0, 0.25); g.add(stick);
    // a wrapped, charred head on the stick, and the fire on top of it
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.4, 12), new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 1, emissive: 0x5a1a04, emissiveIntensity: 0.6 }));
    head.rotation.x = 0.25; head.position.set(0, 0.78, 0.44); g.add(head);
    const fire = createTorchFlame({ size: 1.5, lightIntensity: 32 });
    fire.group.position.set(0, 0.92, 0.48); g.add(fire.group);
    lights.push(fire.light);
    door.add(g);
    return fire;
  });
  const cool = new THREE.DirectionalLight(0x9fb3d6, 0.25); cool.position.set(halfW - 20, floorY + 20, HUB_Z + 10); cool.target.position.set(halfW, floorY + 6, HUB_Z); root.add(cool, cool.target); lights.push(cool);

  // ---------------------------------------------------------------- open / close
  let open = 0, want = 0;
  const caption = $('#dungeonHud');
  function setOpen(v) {
    want = v ? 1 : 0;
    caption.querySelector('.state').textContent = v ? 'The way down is open. What lies below is still being planned.' : 'Sealed until the dungeon is built. Click the door to peek.';
  }
  setOpen(false);

  function update(dt, time) {
    open += (want - open) * (1 - Math.exp(-dt * 1.6));
    const k = ease(Math.min(1, Math.max(0, open)));
    for (const h of leaves) h.rotation.y = h.userData.e * k * 1.15; // swing inward, away from the room
    for (const f of flames) f.update(dt, time, camera);
  }
  function pose() {
    const target = new THREE.Vector3(halfW, floorY + 7.8, HUB_Z);
    const h = ORECT + OW / 2 + 4.5;
    const dist = Math.max(h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * 0.86), 12 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect * 0.8));
    return { target, pos: target.clone().add(new THREE.Vector3(-dist, 1.2, 0)) };
  }
  const doorMeshes = () => leaves.flatMap((h) => h.children);
  return {
    id: 'dungeon', root, lights, pose, update,
    noOutline: flames.flatMap((f) => f.noOutline),
    vessels: () => [], floaters: () => [],
    hover(ray) {
      if (!ray.intersectObjects(doorMeshes(), true).length) return null;
      return { cursor: 'pointer', html: `<b>Daily Dungeon</b><br><small>${want ? 'click to close' : 'click to open'} · coming soon</small>` };
    },
    click(ray) {
      if (!ray.intersectObjects(doorMeshes(), true).length) return false;
      setOpen(!want); return true;
    },
  };
}
