// Entry point: builds the shared stage, the spaces (workshop | bar | dungeon), and the UI and input that
// span them. Space-specific code lives in js/spaces/, shared engine code in js/core/.
import * as THREE from 'three';
import { createStage } from './core/stage.js';
import { Director } from './core/director.js';
import { Drops, Bubbles } from './core/fx.js';
import { LocalStore } from './core/store.js';
import { makeRoster, simulateTeammates } from './core/roster.js';
import { DEFAULT_GLASS } from './core/glass.js';
import { TRINKETS } from './core/trinkets.js';
import { VESSEL_TYPES, WATER_COLORS } from './core/vessels.js';
import { createBar } from './spaces/bar.js';
import { createHall } from './spaces/hall.js';
import { createWorkshop } from './spaces/workshop.js';
import { createDungeon } from './spaces/dungeon.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const $ = (s) => document.querySelector(s);
const fmt = (n) => Math.round(n).toLocaleString();
const DRINKS = { rocks: { label: 'Sip', ml: 150, key: '1' }, tumbler: { label: 'Glass', ml: 250, key: '2' }, bottle: { label: 'Bottle', ml: 500, key: '3' } };
const SPACE_NAMES = { workshop: 'Workshop', bar: 'Bar', dungeon: 'Daily Dungeon' };

// ---------------------------------------------------------------- state
const params = new URLSearchParams(location.search);
const PLAYERS = clamp(Math.round(+(params.get('players') || localStorage.getItem('wellspring.players') || 12)), 2, 15);
const settings = {
  order: localStorage.getItem('wellspring.order') || 'rank',
  follow: localStorage.getItem('wellspring.follow') || 'me',
};
const store = new LocalStore();
function loadGlass() {
  try {
    const g = JSON.parse(localStorage.getItem('wellspring.glass'));
    if (g && VESSEL_TYPES[g.style] && Array.isArray(g.trinkets)) return { style: g.style, water: WATER_COLORS[g.water] ? g.water : 'spring', trinkets: g.trinkets.filter((k) => TRINKETS[k]) };
  } catch { /* fall through to defaults */ }
  const old = localStorage.getItem('wellspring.trinket'); // earlier builds stored a single trinket
  return { ...DEFAULT_GLASS, trinkets: [TRINKETS[old] ? old : 'duck'] };
}
const players = makeRoster(PLAYERS, store, loadGlass());
const you = players.find((p) => p.isYou);

// ---------------------------------------------------------------- stage + spaces
const stage = createStage($('#c'));
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const ctx = {
  stage, store, players, you, settings,
  fit: { fracW: 1, fracH: 1 },
  fx: { drops: new Drops(stage.scene), bubbles: new Bubbles(stage.scene) },
  director: null, bar: null,
  splash(vessel, r) {
    const wp = vessel.group.getWorldPosition(new THREE.Vector3());
    const p = new THREE.Vector3();
    if (!r.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -(wp.y + vessel.level)), p)) return;
    vessel.group.worldToLocal(p);
    if (Math.hypot(p.x, p.z) < vessel.waterR(vessel.level)) { vessel.disturb(p.x, p.z, 0.03, 0.12); vessel.kick(-p.x * 0.4, -p.z * 0.4); ctx.fx.bubbles.plunge(vessel, p.x, p.z, 6); }
  },
  setGlass(g) {
    you.glass = g;
    localStorage.setItem('wellspring.glass', JSON.stringify(g));
    bar.setYourGlass(g); workshop.setGlass(g);
  },
};
const bar = (ctx.bar = createBar(ctx));
createHall(ctx, bar.layout);
const workshop = createWorkshop(ctx, bar.layout);
const dungeon = createDungeon(ctx, bar.layout);
const director = (ctx.director = new Director(stage.camera));
[workshop, bar, dungeon].forEach((s) => director.add(s));

const sim = simulateTeammates(players, (p, kind, ml) => bar.drink(p, kind, ml));
// ?debug exposes the scene for poking at from the browser console (e.g. overriding a space's pose())
if (params.has('debug')) window.wellspring = { THREE, stage, director, ctx, bar, workshop, dungeon };
function drinkMine(kind) {
  const { ml } = DRINKS[kind];
  const e = store.add(ml, kind);
  bar.drink(you, kind, ml, e.id);
  workshop.drink(ml);
  refreshUI();
}

// ---------------------------------------------------------------- UI
function refreshUI() {
  $('#goal').textContent = fmt(store.goal);
  $('#goalInput').value = store.goal;
  const log = $('#log'); log.innerHTML = '';
  const items = store.entries().slice().reverse();
  if (!items.length) log.innerHTML = '<li class="empty">Nothing logged yet today. Pick a drink below.</li>';
  for (const e of items.slice(0, 5)) {
    const li = document.createElement('li');
    const time = new Date(e.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    li.innerHTML = `<span class="t">${time}</span><span class="k">${DRINKS[e.kind]?.label || e.kind}</span><span class="ml">+${e.ml}</span><button title="Remove" aria-label="Remove entry">×</button>`;
    li.querySelector('button').onclick = () => {
      const qi = bar.you.queue.findIndex((p) => p.entryId === e.id && !p.started);
      if (qi >= 0) bar.you.queue.splice(qi, 1);
      store.remove(e.id); refreshUI();
    };
    log.appendChild(li);
  }
  if (items.length > 5) log.insertAdjacentHTML('beforeend', `<li class="empty">+ ${items.length - 5} earlier</li>`);
  $('#count').textContent = `${items.length} drink${items.length === 1 ? '' : 's'}`;
  if (director) placeNav();
}
$('#date').textContent = new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
$('#goalInput').addEventListener('change', (e) => { store.setGoal(+e.target.value || 2500); refreshUI(); });
for (const [kind, d] of Object.entries(DRINKS)) {
  const b = document.createElement('button');
  b.innerHTML = `<kbd>${d.key}</kbd><b>${d.label}</b><span>+${d.ml} ml</span>`;
  b.onclick = () => drinkMine(kind);
  $('#cups').appendChild(b);
}

// navigation between spaces
// both side tabs share one height: mid-screen, or just below the Today card if that reaches lower
function placeNav() {
  const card = $('.today').getBoundingClientRect();
  const top = director.current === 'bar' && innerWidth > 760 ? Math.max(innerHeight / 2, card.bottom + 44) : innerHeight / 2;
  document.body.style.setProperty('--nav-top', `${Math.round(top)}px`);
}
function updateNav() {
  placeNav();
  for (const [el, dir] of [[$('#navLeft'), -1], [$('#navRight'), 1]]) {
    const to = director.neighbour(dir);
    el.hidden = !to;
    if (to) el.innerHTML = dir < 0 ? `<span>◀</span>${SPACE_NAMES[to]}` : `${SPACE_NAMES[to]}<span>▶</span>`;
  }
}
$('#navLeft').onclick = () => director.turn(-1);
$('#navRight').onclick = () => director.turn(1);
// Only the lights of the space in view (and the one being left, while the camera turns) are on:
// every light costs shading time on every glass pixel, wherever it is in the room.
const setLights = (id, on) => director.spaces[id].lights.forEach((l) => (l.visible = on));
let lightTimer;
director.onChange((id, prev) => {
  document.body.dataset.space = id; updateNav(); $('#tip').hidden = true;
  setLights(id, true);
  clearTimeout(lightTimer);
  lightTimer = setTimeout(() => Object.keys(director.spaces).forEach((k) => setLights(k, k === director.current)), 2600);
});
Object.keys(director.spaces).forEach((k) => setLights(k, k === 'bar'));
document.body.dataset.space = 'bar';
updateNav();

// settings
const { stylizer } = stage;
const modeBtns = [...document.querySelectorAll('#modes button')];
function setMode(m) {
  stylizer.mode = m; modeBtns.forEach((b) => b.classList.toggle('on', +b.dataset.mode === m));
  document.body.dataset.mode = ['realistic', 'hatch'][m];
  localStorage.setItem('wellspring.mode', m);
}
modeBtns.forEach((b) => (b.onclick = () => setMode(+b.dataset.mode)));
setMode(clamp(+(localStorage.getItem('wellspring.mode') ?? 1), 0, 1));
const bindRange = (sel, uniform) => { const el = $(sel); el.value = stylizer.uniforms[uniform].value; el.oninput = () => (stylizer.uniforms[uniform].value = +el.value); };
bindRange('#wash', 'wash'); bindRange('#contrast', 'contrast'); bindRange('#ao', 'aoStrength');
$('#compare').onchange = (e) => (stylizer.uniforms.split.value = e.target.checked ? 0.5 : 0);
$('#follow').value = settings.follow;
$('#follow').onchange = (e) => { settings.follow = e.target.value; localStorage.setItem('wellspring.follow', e.target.value); };
$('#order').value = settings.order;
$('#order').onchange = (e) => { settings.order = e.target.value; localStorage.setItem('wellspring.order', e.target.value); };
$('#simulate').checked = localStorage.getItem('wellspring.sim') !== '0';
sim.enabled = $('#simulate').checked;
$('#simulate').onchange = (e) => { sim.enabled = e.target.checked; localStorage.setItem('wellspring.sim', e.target.checked ? '1' : '0'); };
const shelvesFor = (k) => (k <= 5 ? 1 : k <= 10 ? 2 : 3);
const playersText = (k) => `${k} · ${shelvesFor(k)} shel${shelvesFor(k) === 1 ? 'f' : 'ves'}`;
$('#players').value = PLAYERS; $('#playersOut').textContent = playersText(PLAYERS);
$('#players').oninput = (e) => ($('#playersOut').textContent = playersText(+e.target.value));
$('#players').onchange = (e) => { localStorage.setItem('wellspring.players', e.target.value); location.href = location.pathname; };

// ---------------------------------------------------------------- input
const tip = $('#tip'), canvas = $('#c');
function setRay(ev) { ndc.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, stage.camera); }
const hitFloater = () => ray.intersectObjects(director.space.floaters().map((f) => f.mesh), true)[0]?.object.userData.floater ?? null;
function surfacePoint(vessel, lift) {
  const wp = vessel.group.getWorldPosition(new THREE.Vector3()), p = new THREE.Vector3();
  return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -(wp.y + vessel.level + lift)), p) ? vessel.group.worldToLocal(p) : null;
}
let down = null, drag = null;
canvas.addEventListener('pointerdown', (ev) => {
  setRay(ev); down = { x: ev.clientX, y: ev.clientY };
  const f = hitFloater();
  if (f) { drag = { f, moved: false }; canvas.setPointerCapture(ev.pointerId); }
});
canvas.addEventListener('pointermove', (ev) => {
  setRay(ev);
  if (drag) {
    if (!drag.moved && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 5) { drag.moved = true; drag.f.grab(); }
    if (drag.moved) {
      const v = drag.f.v, p = surfacePoint(v, 0.3);
      if (p) {
        const R = v.waterR(v.level) - drag.f.def.radius, r = Math.hypot(p.x, p.z);
        if (r > R) { p.x *= R / r; p.z *= R / r; }
        drag.f.holdTarget.set(p.x, p.z);
      }
    }
    tip.hidden = true; return;
  }
  const f = hitFloater();
  const h = f
    ? { cursor: 'grab', html: `<b>${f.def.label}</b> · ${f.v.seat && !f.v.seat.player.isYou ? f.v.seat.player.name + "'s" : 'yours'}<br><small>drag to fling · click to poke</small>` }
    : director.space.hover?.(ray);
  canvas.style.cursor = h?.cursor ?? '';
  if (h) { tip.hidden = false; tip.style.left = ev.clientX + 14 + 'px'; tip.style.top = ev.clientY + 14 + 'px'; tip.innerHTML = h.html; }
  else tip.hidden = true;
});
canvas.addEventListener('pointerup', (ev) => {
  const click = down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) < 6;
  setRay(ev);
  if (drag) { if (drag.moved) drag.f.release(); else drag.f.poke(1); drag = null; down = null; return; }
  down = null;
  if (click) director.space.click?.(ray);
});
let lastWheel = 0;
canvas.addEventListener('wheel', (ev) => {
  ev.preventDefault();
  if (performance.now() - lastWheel < 450 || Math.abs(ev.deltaY) < 4) return;
  lastWheel = performance.now();
  setRay(ev); director.space.wheel?.(ev, ray);
}, { passive: false });
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  const kind = Object.keys(DRINKS).find((k) => DRINKS[k].key === e.key);
  if (kind) return drinkMine(kind);
  if (e.key === 'a' || e.key === 'A') return director.turn(-1);
  if (e.key === 'd' || e.key === 'D') return director.turn(1);
  if (e.key === 'h' || e.key === 'H') return setMode(stylizer.mode > 0.5 ? 0 : 1);
  if (e.key === 'Escape' && director.current !== 'bar') return director.go('bar');
  director.space.key?.(e);
});

// ---------------------------------------------------------------- layout: centre the bar in the space the panels leave
function fit() {
  const w = innerWidth, h = innerHeight, wide = w > 760;
  // keep clear of the side panel on both sides so the bar stays centred, but never give up more than 40%
  const side = wide ? Math.min($('.today').offsetWidth + 40, w * 0.2) : 0;
  ctx.fit.fracW = (w - 2 * side) / w;
  ctx.fit.fracH = (h - (wide ? 2 * 80 : $('.today').offsetHeight + 120)) / h;
}
addEventListener('resize', () => { fit(); placeNav(); });
fit();

// ---------------------------------------------------------------- loop
refreshUI();
const clock = new THREE.Clock();
let statTick = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 20), time = clock.elapsedTime;
  bar.update(dt, time);
  workshop.update(dt, time);
  dungeon.update(dt, time);
  ctx.fx.bubbles.ambient([...bar.vessels(), ...workshop.vessels()], dt);
  ctx.fx.bubbles.update(dt, time);
  ctx.fx.drops.update(dt);
  director.update(dt);
  // fake contact decals stay out of the outline pass (glasses can be rebuilt, so refresh the list)
  stylizer.hideInNormals = [...bar.vessels(), ...workshop.vessels()].map((v) => v.decals).concat(ctx.fx.drops.mesh, dungeon.noOutline);

  const mine = bar.you.displayMl, goal = store.goal;
  $('#total').textContent = fmt(mine);
  $('#bar').style.width = `${clamp(mine / goal, 0, 1) * 100}%`;
  if ((statTick += dt) > 0.25) {
    statTick = 0;
    $('#pct').textContent = mine >= goal ? `Goal reached · ${Math.round((mine / goal) * 100)}%` : `${Math.round((mine / goal) * 100)}% of daily goal`;
    $('#rank').textContent = `Rank #${bar.you.rank} of ${players.length}`;
  }
  stylizer.render(time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
