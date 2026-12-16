// Moves the camera between spaces. Every space reports the pose it wants ({ pos, target }); the director
// eases toward it, turning the view by yaw/pitch (not a straight line through the target) so moving to
// the workshop or the dungeon feels like turning your head and stepping over.
import * as THREE from 'three';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const toAngles = (pos, target) => {
  const d = target.clone().sub(pos);
  return { yaw: Math.atan2(d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), dist: d.length() };
};

export class Director {
  constructor(camera) {
    this.camera = camera;
    this.spaces = {};
    this.order = ['workshop', 'bar', 'dungeon']; // left to right
    this.current = 'bar';
    this.listeners = new Set();
    this.view = null;
  }
  add(space) { this.spaces[space.id] = space; }
  onChange(fn) { this.listeners.add(fn); }
  go(id) {
    if (!this.spaces[id] || id === this.current) return;
    const prev = this.current;
    this.spaces[prev].onLeave?.();
    this.current = id;
    this.spaces[id].onEnter?.();
    this.listeners.forEach((f) => f(id, prev));
  }
  turn(dir) {
    const i = this.order.indexOf(this.current) + dir;
    if (i >= 0 && i < this.order.length) this.go(this.order[i]);
  }
  neighbour(dir) { return this.order[this.order.indexOf(this.current) + dir] ?? null; }
  get space() { return this.spaces[this.current]; }

  update(dt) {
    const goal = this.space.pose();
    const g = toAngles(goal.pos, goal.target);
    if (!this.view) this.view = { pos: goal.pos.clone(), ...g };
    const v = this.view, k = 1 - Math.exp(-dt * 2.6);
    v.pos.lerp(goal.pos, k);
    v.yaw += wrap(g.yaw - v.yaw) * k;
    v.pitch += (g.pitch - v.pitch) * k;
    v.dist += (g.dist - v.dist) * k;
    const dir = new THREE.Vector3(Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), -Math.cos(v.yaw) * Math.cos(v.pitch));
    this.camera.position.copy(v.pos);
    this.camera.lookAt(v.pos.clone().addScaledVector(dir, v.dist));
  }
}
