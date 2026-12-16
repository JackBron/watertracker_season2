// The workshop (turn left from the bar): your glass on a pedestal under a spotlight, with panels to
// choose its style and colour, set the trinkets floating in it, and review your stats.
import * as THREE from 'three';
import { buildGlass, restyle, MAX_TRINKETS } from '../core/glass.js';
import { VESSEL_TYPES, STYLE_KEYS, WATER_COLORS } from '../core/vessels.js';
import { TRINKETS, TRINKET_KEYS, separateFloaters } from '../core/trinkets.js';
import { Stream } from '../core/fx.js';
import { WATER_LAYER, CLEAN_LAYER } from '../core/stylize.js';
import { marbleTexture, canvasTex } from '../core/textures.js';
import { HUB_Z } from './hall.js';

const $ = (s) => document.querySelector(s);
const fmt = (n) => Math.round(n).toLocaleString();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createWorkshop(ctx, { floorY, halfW }) {
  const { scene, camera } = ctx.stage;
  const root = new THREE.Group(); root.name = 'workshop'; scene.add(root);
  const P = new THREE.Vector3(-halfW + 7.5, floorY, HUB_Z);
  const PED_H = 7.2, topY = floorY + PED_H;
  const lightDir = new THREE.Vector3(-0.3, 0, 1);

  // ---------------------------------------------------------------- pedestal
  const marble = new THREE.MeshStandardMaterial({ map: marbleTexture(), roughness: 0.35 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a253, metalness: 1, roughness: 0.3 });
  const velvet = new THREE.MeshStandardMaterial({ color: 0x5e1424, roughness: 1 });
  {
    const prof = [[0, 0], [1.9, 0], [1.9, 0.35], [1.7, 0.4], [1.7, 0.65], [1.45, 0.75], [1.25, 0.95], [1.2, 1.1],
      [1.1, PED_H - 1.0], [1.2, PED_H - 0.85], [1.45, PED_H - 0.6], [1.55, PED_H - 0.4], [1.55, PED_H - 0.05], [0, PED_H - 0.05]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    const ped = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), marble);
    ped.position.copy(P); ped.castShadow = ped.receiveShadow = true; root.add(ped);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.05, 10, 64), brass);
    ring.rotation.x = Math.PI / 2; ring.position.set(P.x, topY - 0.06, P.z); root.add(ring);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.05, 64), velvet);
    pad.position.set(P.x, topY - 0.03, P.z); pad.receiveShadow = true; root.add(pad);
    // engraved plate on the plinth's front (facing the room)
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.45), new THREE.MeshStandardMaterial({
      map: canvasTex(512, 144, (g, w, h) => {
        g.fillStyle = '#b8924a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6b5122'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
        g.fillStyle = '#3a2a10'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 64px Georgia, serif'; g.fillText('YOUR GLASS', w / 2, h / 2 + 3);
      }), metalness: 0.6, roughness: 0.35,
    }));
    plate.rotation.y = Math.PI / 2; plate.position.set(P.x + 1.16, floorY + 4.6, P.z); plate.layers.enable(CLEAN_LAYER); root.add(plate);
  }
  // arched niche on the wall behind
  {
    const arch = (path, w, h) => { path.moveTo(-w / 2, 0); path.lineTo(w / 2, 0); path.lineTo(w / 2, h - w / 2); path.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); path.lineTo(-w / 2, 0); return path; };
    const w = 5.5, h = 11, WAINSCOT_TOP = 7.75;
    const niche = new THREE.Mesh(new THREE.ShapeGeometry(arch(new THREE.Shape(), w, h), 32), new THREE.MeshStandardMaterial({ color: 0xb4a78e, roughness: 0.95 }));
    niche.rotation.y = Math.PI / 2; niche.position.set(-halfW + 0.15, floorY + WAINSCOT_TOP, P.z); niche.receiveShadow = true; root.add(niche);
    const frame = arch(new THREE.Shape(), w + 0.5, h + 0.25);
    frame.holes.push(arch(new THREE.Path(), w, h));
    const trim = new THREE.Mesh(new THREE.ExtrudeGeometry(frame, { depth: 0.1, bevelEnabled: false, curveSegments: 32 }), brass);
    trim.rotation.y = Math.PI / 2; trim.position.set(-halfW + 0.12, floorY + WAINSCOT_TOP, P.z); trim.castShadow = true; root.add(trim);
  }
  // spotlight from above and in front, plus a dim warm fill so the room is not black
  const spot = new THREE.SpotLight(0xfff0dc, 1100, 0, 0.32, 0.55, 2);
  spot.position.set(P.x + 6, topY + 13, P.z + 2); spot.target.position.set(P.x, topY + 0.8, P.z);
  spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0005; spot.shadow.normalBias = 0.02;
  root.add(spot, spot.target);
  const fill = new THREE.PointLight(0xffc98a, 40, 30, 2); fill.position.set(P.x + 9, floorY + 9, P.z + 6); root.add(fill);
  const lights = [spot, fill];

  // ---------------------------------------------------------------- your glass
  let glass = buildGlass(ctx.you.glass, lightDir);
  root.add(glass.group); scene.add(glass.decals);
  glass.group.position.set(P.x, topY, P.z); glass.groundY = topY;
  let displayMl = 0;
  const streams = [];

  function setGlass(g) {
    glass = restyle(glass, g, lightDir, scene);
    glass.group.position.set(P.x, topY, P.z); glass.groundY = topY;
    renderPanel();
  }
  function drink(ml) {
    if (ctx.director.current !== 'workshop') return;
    const s = new Stream({ scene, vessel: glass, col: new THREE.Vector3(P.x + 0.04, 0, P.z - 0.13), srcY: topY + 16, ml, drops: ctx.fx.drops, bubbles: ctx.fx.bubbles });
    s.layers = WATER_LAYER; s.ml = ml;
    streams.push(s);
  }

  // ---------------------------------------------------------------- HUD panel
  const panel = $('#workshopHud');
  function renderPanel() {
    const g = ctx.you.glass;
    panel.querySelector('.styles').innerHTML = STYLE_KEYS.map((k) => `<button data-style="${k}" class="${g.style === k ? 'on' : ''}">${VESSEL_TYPES[k].label}</button>`).join('');
    panel.querySelector('.tints').innerHTML = Object.entries(WATER_COLORS).map(([k, t]) =>
      `<button data-water="${k}" class="${g.water === k ? 'on' : ''}" title="${t.label}" style="--sw:#${t.color.toString(16).padStart(6, '0')}"><i></i><span>${t.label}</span></button>`).join('');
    const slots = [];
    for (let i = 0; i < MAX_TRINKETS; i++) {
      const k = g.trinkets[i];
      slots.push(k ? `<button data-remove="${i}" title="Take it out">${TRINKETS[k].label}<b>×</b></button>` : '<span class="empty">empty slot</span>');
    }
    panel.querySelector('.slots').innerHTML = slots.join('');
    panel.querySelector('.collection').innerHTML = TRINKET_KEYS.map((k) => `<button data-add="${k}" ${g.trinkets.length >= MAX_TRINKETS ? 'disabled' : ''}>+ ${TRINKETS[k].label}</button>`).join('');
    renderStats();
  }
  function renderStats() {
    const st = ctx.store, goal = st.goal, today = st.total(), hist = st.history(7), life = st.lifetime();
    const max = Math.max(goal, ...hist.map((d) => d.total));
    panel.querySelector('.stats').innerHTML = `
      <div class="kv"><span>Today</span><b>${fmt(today)} ml</b><span>${Math.round((today / goal) * 100)}% of ${fmt(goal)}</span></div>
      <div class="kv"><span>Drinks</span><b>${st.entries().length}</b><span>rank #${ctx.bar.you.rank} of ${ctx.players.length}</span></div>
      <div class="kv"><span>Streak</span><b>${st.streak()} day${st.streak() === 1 ? '' : 's'}</b><span>goal met in a row</span></div>
      <div class="kv"><span>Best day</span><b>${fmt(life.best)} ml</b><span>${fmt(life.total)} ml over ${life.days} day${life.days === 1 ? '' : 's'}</span></div>
      <div class="week">${hist.map((d) => `<div title="${fmt(d.total)} ml"><i style="height:${(d.total / max) * 100}%" class="${d.total >= goal ? 'hit' : ''}"></i><span>${d.day.toLocaleDateString([], { weekday: 'narrow' })}</span></div>`).join('')}
        <em style="bottom:${(goal / max) * 100}%"></em></div>`;
  }
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const g = { ...ctx.you.glass, trinkets: ctx.you.glass.trinkets.slice() };
    if (b.dataset.style) g.style = b.dataset.style;
    if (b.dataset.water) g.water = b.dataset.water;
    if (b.dataset.add && g.trinkets.length < MAX_TRINKETS) g.trinkets.push(b.dataset.add);
    if (b.dataset.remove !== undefined) g.trinkets.splice(+b.dataset.remove, 1);
    ctx.setGlass(g);
  });
  ctx.store.onChange(() => renderStats());

  // ---------------------------------------------------------------- per frame
  function update(dt, time) {
    for (let i = streams.length - 1; i >= 0; i--) { streams[i].update(dt, time); if (streams[i].landed && streams[i].t > 6) { streams[i].dispose(); streams.splice(i, 1); } }
    const target = ctx.store.total() - streams.reduce((a, s) => a + s.ml * (1 - s.delivered), 0);
    displayMl += (target - displayMl) * (1 - Math.exp(-dt * (streams.length ? 10 : 2.2)));
    glass.level = glass.levelForFraction(displayMl / ctx.store.goal);
    glass.goldTarget = displayMl >= ctx.store.goal ? 1 : 0;
    glass.update(dt, time);
    for (const f of glass.floaters) f.update(dt, time);
    separateFloaters(glass.floaters);
  }
  function pose() {
    // look down the room at the pedestal; push the glass left of centre to leave room for the panel
    const dist = 15 * Math.max(1, 1.0 / camera.aspect);
    const halfW = dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect;
    // centre the glass in the screen area left of the panel (screen-right is world -z from here)
    const panelFrac = innerWidth > 760 ? (panel.offsetWidth + 90) / innerWidth : 0;
    const target = new THREE.Vector3(P.x, topY + 0.6, P.z - panelFrac * halfW);
    return { target, pos: target.clone().add(new THREE.Vector3(dist, 2.6, 0)) };
  }

  renderPanel();
  return {
    id: 'workshop', root, lights, pose, update, setGlass, drink,
    get glass() { return glass; },
    vessels: () => [glass],
    floaters: () => glass.floaters,
    onEnter() { renderPanel(); },
    hover(ray) {
      if (!ray.intersectObjects([glass.glass, glass.water.mesh], false).length) return null;
      return { cursor: 'pointer', html: '<b>Your glass</b><br><small>click the water to splash · drag a trinket to fling it</small>' };
    },
    click(ray) {
      if (!ray.intersectObjects([glass.glass, glass.water.mesh], false).length) return false;
      ctx.splash(glass, ray); return true;
    },
  };
}
