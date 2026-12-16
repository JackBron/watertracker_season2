// The room the spaces share: floor, and one consistent wall treatment on all three walls (plaster above
// an oak wainscot, with a picture rail) so the bar, workshop and dungeon read as the same room.
// The bar stands against the front (north) wall, the workshop against the left (west) wall, and the
// dungeon door is set into the right (east) wall.
import * as THREE from 'three';
import { floorTexture, plasterTexture, wainscotTexture } from '../core/textures.js';

export const HUB_Z = 22;                    // depth at which the side spaces sit
export const DOOR = { width: 7, rect: 8.5 }; // dungeon opening: width and height of its straight sides
const WAINSCOT_H = 7.5, RAIL_H = 19, DEPTH = 70, WALL_H = 60;

export function createHall(ctx, { floorY, halfW, wallZ }) {
  const root = new THREE.Group(); root.name = 'hall';
  const zMid = wallZ + DEPTH / 2;
  const plaster = (w, h) => new THREE.MeshStandardMaterial({ map: plasterTexture([w / 12, h / 12]), roughness: 0.92 });
  const oak = (len) => new THREE.MeshStandardMaterial({ map: wainscotTexture([len / 6, 1]), roughness: 0.6 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 0.55 });
  const add = (m) => { m.receiveShadow = true; root.add(m); return m; };

  const floor = add(new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2, DEPTH), new THREE.MeshStandardMaterial({ map: floorTexture([halfW / 5, DEPTH / 5]), roughness: 0.7 })));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, floorY, zMid);

  // walls: a frame per wall (origin at floor level, x along the wall, facing into the room)
  const walls = {
    north: { pos: new THREE.Vector3(0, floorY, wallZ), rotY: 0, len: halfW * 2 },
    west: { pos: new THREE.Vector3(-halfW, floorY, zMid), rotY: Math.PI / 2, len: DEPTH },
    east: { pos: new THREE.Vector3(halfW, floorY, zMid), rotY: -Math.PI / 2, len: DEPTH, door: HUB_Z - zMid },
  };
  for (const w of Object.values(walls)) {
    const g = new THREE.Group(); g.position.copy(w.pos); g.rotation.y = w.rotY; root.add(g);
    // plaster; the east wall has the arched dungeon opening cut out of it
    const s = new THREE.Shape();
    s.moveTo(-w.len / 2, 0); s.lineTo(w.len / 2, 0); s.lineTo(w.len / 2, WALL_H); s.lineTo(-w.len / 2, WALL_H); s.lineTo(-w.len / 2, 0);
    if (w.door !== undefined) {
      // on the east wall local x runs along world z, so the door sits at x = HUB_Z - zMid
      const x0 = w.door, hw = DOOR.width / 2, hole = new THREE.Path();
      hole.moveTo(x0 - hw, 0); hole.lineTo(x0 + hw, 0); hole.lineTo(x0 + hw, DOOR.rect); hole.absarc(x0, DOOR.rect, hw, 0, Math.PI, false); hole.lineTo(x0 - hw, 0);
      s.holes.push(hole);
    }
    const mat = plaster(1, 1); mat.map.repeat.set(1 / 12, 1 / 12); // shape UVs are in world units
    const wall = new THREE.Mesh(new THREE.ShapeGeometry(s, 24), mat); wall.receiveShadow = true; g.add(wall);
    // wainscot panels, a cap moulding and a picture rail; broken around the door
    const spans = w.door === undefined ? [[-w.len / 2, w.len / 2]] : [[-w.len / 2, w.door - DOOR.width / 2 - 1.5], [w.door + DOOR.width / 2 + 1.5, w.len / 2]];
    for (const [a, b] of spans) {
      const len = b - a, cx = (a + b) / 2;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(len, WAINSCOT_H, 0.12), oak(len)); panel.position.set(cx, WAINSCOT_H / 2, 0.06); panel.receiveShadow = true; g.add(panel);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(len, 0.22, 0.3), trim); cap.position.set(cx, WAINSCOT_H + 0.1, 0.15); cap.castShadow = cap.receiveShadow = true; g.add(cap);
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(len, 0.6, 0.22), trim); skirt.position.set(cx, 0.3, 0.11); g.add(skirt);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w.len, 0.16, 0.14), trim); rail.position.set(0, RAIL_H, 0.07); g.add(rail);
  }
  ctx.stage.scene.add(root);
  return { root };
}
