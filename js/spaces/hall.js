// The room the spaces share: floor plus the side walls. The bar owns the front wall; the workshop sits
// against the left (west) wall and the dungeon door is in the right (east) wall.
import * as THREE from 'three';
import { floorTexture, boardsTexture } from '../core/textures.js';

export const HUB_Z = 22; // depth at which the side spaces sit, roughly level with the bar's viewpoint

export function createHall(ctx, { floorY, halfW, wallZ }) {
  const root = new THREE.Group(); root.name = 'hall';
  const depth = 70;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2, depth), new THREE.MeshStandardMaterial({ map: floorTexture([halfW / 5, depth / 5]), roughness: 0.7 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, floorY, wallZ + depth / 2); floor.receiveShadow = true;
  root.add(floor);
  // west wall: painted boards in a deep green, the workshop's backdrop
  const west = new THREE.Mesh(new THREE.PlaneGeometry(depth, 60), new THREE.MeshStandardMaterial({ map: boardsTexture([depth / 4, 15], '#5f7466'), roughness: 0.85 }));
  west.rotation.y = Math.PI / 2; west.position.set(-halfW, floorY + 30, wallZ + depth / 2); west.receiveShadow = true;
  root.add(west);
  // skirting along both side walls
  const skirt = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.6 });
  for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.9, depth), skirt);
    b.position.set(sx * (halfW - 0.1), floorY + 0.45, wallZ + depth / 2); b.receiveShadow = true; root.add(b);
  }
  ctx.stage.scene.add(root);
  return { root };
}
