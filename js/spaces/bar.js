// The bar: everyone's glass on a back-bar shelf (1-3 shelves by player count), ranked by % of goal.
// Logging a drink slides that glass's tray off the shelf and water falls into it from above.
import * as THREE from 'three';
import { buildGlass, restyle } from '../core/glass.js';
import { separateFloaters } from '../core/trinkets.js';
import { Stream } from '../core/fx.js';
import { WATER_LAYER } from '../core/stylize.js';
import { canvasTex, woodTexture, boardsTexture } from '../core/textures.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const fmt = (n) => Math.round(n).toLocaleString();
const $ = (s) => document.querySelector(s);

export function createBar(ctx) {
  const { scene, camera } = ctx.stage;
  const n = ctx.players.length;
  const SHELVES = n <= 5 ? 1 : n <= 10 ? 2 : 3;
  const PER = Math.ceil(n / SHELVES);
  const SLOT = 2.2, GAP_Y = 3.5, JAR_Z = -0.05, TRAY_T = 0.07, WALL_Z = -1.4;
  const shelfW = PER * SLOT + 0.9;
  const shelfY = (s) => (SHELVES - 1 - s) * GAP_Y;
  const shelfFront = (s) => (s === SHELVES - 1 ? 0.9 : 0.6);
  const topY = shelfY(0) + GAP_Y - 0.3;
  const counterY = shelfY(SHELVES - 1) - 1.25;
  const floorY = counterY - 5.2;
  const halfW = Math.max(24, shelfW / 2 + 12);
  const lightDir = new THREE.Vector3(0.3, 0, -1);
  const root = new THREE.Group(); root.name = 'bar'; scene.add(root);
  const add = (m, cast = true, receive = true) => { m.castShadow = cast; m.receiveShadow = receive; root.add(m); return m; };

  function slotPos(i) {
    const s = Math.floor(i / PER), c = i % PER, k = Math.min(PER, n - s * PER);
    const p = new THREE.Vector3((c - (k - 1) / 2) * SLOT, shelfY(s) + TRAY_T, JAR_Z);
    p.shelf = s;
    return p;
  }

  // ---------------------------------------------------------------- lighting
  const key = new THREE.DirectionalLight(0xfff0dc, 1.5); key.position.set(-6, 9, 10);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  root.add(key, key.target);
  {
    const cy = (counterY + topY) / 2, half = Math.max(shelfW + 4, topY - counterY + 4) / 2;
    key.target.position.set(0, cy, 0);
    key.position.set(-6, 9, 10).setLength(30).add(key.target.position);
    Object.assign(key.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 70 });
    key.shadow.camera.updateProjectionMatrix();
  }
  const fill = new THREE.DirectionalLight(0xd9e6ff, 0.35); fill.position.set(8, 3, 9); root.add(fill);
  const rim = new THREE.DirectionalLight(0xcfe3ff, 0.55); rim.position.set(3, 8, -9); root.add(rim); // catches the glass edges
  const lights = [key, fill, rim];

  // ---------------------------------------------------------------- the back bar
  const woodTex = woodTexture();
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x8a6a50, map: woodTex, roughness: 0.55 });
  const shelfWood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.5 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a253, metalness: 1, roughness: 0.28 });
  {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2, 60), new THREE.MeshStandardMaterial({ map: boardsTexture([halfW / 2, 15]), roughness: 0.9 }));
    wall.position.set(0, floorY + 30, WALL_Z); wall.receiveShadow = true; root.add(wall);

    for (let s = 0; s < SHELVES; s++) {
      const y = shelfY(s), bottom = s === SHELVES - 1, th = bottom ? 0.5 : 0.17, depth = shelfFront(s) - WALL_Z;
      add(new THREE.Mesh(new THREE.BoxGeometry(shelfW, th, depth), shelfWood)).position.set(0, y - th / 2, WALL_Z + depth / 2);
      add(new THREE.Mesh(new THREE.BoxGeometry(shelfW, 0.045, 0.02), brass), false).position.set(0, y - 0.035, shelfFront(s) + 0.01);
    }
    const cornice = add(new THREE.Mesh(new THREE.BoxGeometry(shelfW + 0.6, 0.85, 1.3), darkWood));
    cornice.position.set(0, topY + 0.42, -0.75);
    const signW = Math.min(shelfW * 0.6, 7.5), signH = signW / 7.2;
    const signTex = canvasTex(1440, 200, (g, w, h) => {
      g.fillStyle = '#1d2a24'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a253'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24);
      g.lineWidth = 2; g.strokeRect(26, 26, w - 52, h - 52);
      g.fillStyle = '#d8b25e'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '600 104px "Iowan Old Style", "Palatino Linotype", Georgia, serif';
      if ('letterSpacing' in g) g.letterSpacing = '28px';
      g.fillText('WELLSPRING', w / 2 + 14, h / 2 + 4);
      for (const x of [90, w - 90]) { g.beginPath(); g.arc(x, h / 2, 9, 0, Math.PI * 2); g.fill(); }
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45, metalness: 0.25 }));
    sign.position.set(0, topY + 0.42, -0.09); sign.receiveShadow = true; root.add(sign);

    // warm strips under the cornice and under every shelf with another below it
    for (let s = 0; s < SHELVES; s++) {
      const y = s === 0 ? topY - 0.02 : shelfY(s - 1) - 0.2;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(shelfW - 0.5, 0.03, 0.06), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd9a8).multiplyScalar(4) }));
      strip.position.set(0, y, s === 0 ? -0.2 : 0.35); root.add(strip);
      const rl = new THREE.RectAreaLight(0xffdcb0, 6.5, shelfW - 0.5, 0.35);
      rl.position.set(0, y - 0.02, 0.1); rl.lookAt(0, y - 5, 0.1); root.add(rl); lights.push(rl);
    }
    for (const sx of [-1, 1]) {
      const h = topY + 0.85 - (shelfY(SHELVES - 1) - 0.5);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.28, h, 2.2), darkWood)).position.set(sx * (shelfW / 2 + 0.14), shelfY(SHELVES - 1) - 0.5 + h / 2, -0.3);
    }
    // bar counter with a brass bar rail, panelled down to the floor
    const cw = shelfW + 3.5;
    add(new THREE.Mesh(new THREE.BoxGeometry(cw, 0.18, 2.3), shelfWood)).position.set(0, counterY - 0.09, 2.75);
    add(new THREE.Mesh(new THREE.BoxGeometry(cw - 0.2, counterY - floorY, 0.14), darkWood)).position.set(0, (counterY + floorY) / 2 - 0.09, 3.7);
    const barRail = add(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, cw, 20), brass), true, false);
    barRail.rotation.z = Math.PI / 2; barRail.position.set(0, counterY - 0.05, 3.92);
  }

  // ---------------------------------------------------------------- seats
  const pct = (p) => p.total / p.goal;
  const seats = ctx.players.map((player) => {
    const jar = buildGlass(player.glass, lightDir);
    root.add(jar.group); scene.add(jar.decals);
    const tray = new THREE.Group();
    const board = new THREE.Mesh(new THREE.BoxGeometry(SLOT - 0.3, TRAY_T, 1.85), shelfWood); board.position.set(0, -TRAY_T / 2, 0.1);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(SLOT - 0.3, 0.11, 0.035), brass); lip.position.set(0, -TRAY_T / 2 + 0.02, 1.04);
    tray.add(board, lip); tray.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    root.add(tray);
    const runners = [-0.72, 0.72].map((x) => {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.03, 1), brass);
      r.userData.x = x; r.castShadow = true; r.visible = false; root.add(r); return r;
    });
    const el = document.createElement('div');
    el.className = 'plaque' + (player.isYou ? ' you' : '');
    el.innerHTML = '<em></em><b></b><span class="n"></span><i><u></u></i>';
    $('#labels').appendChild(el);
    const seat = { player, jar, tray, runners, displayMl: 0, queue: [], home: new THREE.Vector3(), shelf: 0, move: null, rank: 0,
      label: { el, rank: el.querySelector('em'), name: el.querySelector('b'), n: el.querySelector('.n'), bar: el.querySelector('u') } };
    seat.label.name.textContent = player.name;
    jar.seat = seat;
    return seat;
  });
  const you = seats.find((s) => s.player.isYou);

  const ordered = () => (ctx.settings.order === 'rank'
    ? seats.slice().sort((a, b) => pct(b.player) - pct(a.player) || a.player.name.localeCompare(b.player.name)) : seats.slice());
  function assignSlots(animate) {
    ordered().forEach((s, i) => {
      s.rank = i + 1;
      const h = slotPos(i);
      s.shelf = h.shelf;
      if (h.equals(s.home)) return;
      if (animate) s.move = { from: s.jar.group.position.clone(), t: 0 };
      s.home.copy(h);
    });
  }
  assignSlots(false);
  for (const s of seats) { s.jar.group.position.copy(s.home); s.jar.groundY = s.home.y; }

  // ---------------------------------------------------------------- filling
  const PULL = 0.6, HOLD = 0.35, RETURN = 0.65, PULL_OUT = new THREE.Vector3(0, 0, 2.0);
  class Fill {
    constructor(seat, kind, ml, entryId) { Object.assign(this, { seat, kind, ml, entryId, t: 0, delivered: 0, started: false }); }
    begin() {
      this.started = true;
      this.from = this.seat.jar.group.position.clone();
      this.out = this.seat.home.clone().add(PULL_OUT);
      this.stream = new Stream({ scene, vessel: this.seat.jar, col: this.out.clone().add(new THREE.Vector3(0.13, 0, 0.04)), srcY: topY + 9, ml: this.ml, delay: PULL * 0.45, drops: ctx.fx.drops, bubbles: ctx.fx.bubbles });
      this.stream.layers = WATER_LAYER;
      view.pourStarted(this.seat);
    }
    update(dt, time) {
      const jar = this.seat.jar;
      this.t += dt * (this.seat.queue.length > 2 ? 1.6 : 1);
      const t = this.t;
      let pos, done = false;
      if (t < PULL) pos = this.from.clone().lerp(this.out, ease(t / PULL));
      else if (this.tLanded === undefined || t < this.tLanded + HOLD) pos = this.out.clone();
      else {
        const k = ease(clamp((t - this.tLanded - HOLD) / RETURN, 0, 1));
        pos = this.out.clone().lerp(this.seat.home, k);
        if (k >= 1) done = true;
      }
      jar.group.position.copy(pos);
      this.stream.update(dt, time);
      this.delivered = this.stream.delivered;
      if (this.stream.landed && this.tLanded === undefined) this.tLanded = t;
      return done;
    }
    end() { this.stream.dispose(); view.pourEnded(this.seat); }
  }
  function drink(player, kind, ml, entryId) {
    const s = seats.find((x) => x.player === player);
    s.queue.push(new Fill(s, kind, ml, entryId));
  }

  // ---------------------------------------------------------------- camera: whole bar, or one glass
  const view = {
    base: null, override: null,
    get focused() { return this.override?.seat ?? this.base; },
    focus(seat) { this.base = seat; this.override = null; changed(); },
    showAll() { this.base = null; this.override = null; changed(); },
    pourStarted(seat) {
      const f = ctx.settings.follow;
      if (!(f === 'all' || (f === 'me' && seat.player.isYou))) return;
      if (this.base && this.base !== seat && !seat.player.isYou) return;
      const cur = this.override?.seat;
      if (cur && cur !== seat && cur.player.isYou && this.override.until === Infinity) return;
      const before = this.focused; this.override = { seat, until: Infinity };
      if (before !== seat) changed();
    },
    pourEnded(seat) { if (this.override?.seat === seat) this.override.until = performance.now() + 900; },
  };
  const changed = () => updateCaption();
  const bounds = { minX: -shelfW / 2 - 0.3, maxX: shelfW / 2 + 0.3, minY: counterY - 0.5, maxY: topY + 0.95 };
  function pose() {
    const seat = view.focused;
    if (seat) {
      const p = seat.jar.group.position;
      const target = new THREE.Vector3(p.x, p.y + 1.45, p.z);
      const dist = 7.6 * Math.max(1, 1.1 / camera.aspect);
      return { target, pos: target.clone().add(new THREE.Vector3(0, 0.34, 1).normalize().multiplyScalar(dist)) };
    }
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const w = bounds.maxX - bounds.minX + 1.2, h = bounds.maxY - bounds.minY + 1.0;
    const dist = Math.max(h / (2 * t * ctx.fit.fracH), w / (2 * t * camera.aspect * ctx.fit.fracW));
    const target = new THREE.Vector3(0, (bounds.minY + bounds.maxY) / 2, 0);
    return { target, pos: target.clone().add(new THREE.Vector3(0, Math.sin(0.1) * dist, Math.cos(0.1) * dist)) };
  }

  function updateCaption() {
    const s = view.focused, cap = $('#focus');
    if (!s || ctx.director?.current !== 'bar') { cap.hidden = true; return; }
    const p = s.player;
    cap.hidden = false;
    cap.innerHTML = `<em>#${s.rank}</em><b>${p.isYou ? 'You' : p.name}</b><span>${fmt(s.displayMl)} / ${fmt(p.goal)} ml · ${Math.round((s.displayMl / p.goal) * 100)}%</span><small>scroll out or Esc for the whole bar · ← → next by rank</small>`;
  }

  // ---------------------------------------------------------------- per frame
  let rankTick = 0, labelTick = 0;
  const _v = new THREE.Vector3();
  function update(dt, time) {
    if ((rankTick += dt) > 0.6) {
      rankTick = 0;
      if (seats.every((s) => !s.queue.length && !s.move)) assignSlots(true);
    }
    for (const s of seats) {
      const jar = s.jar, f = s.queue[0];
      if (f && !f.started && !s.move) f.begin();
      if (f?.started) { if (f.update(dt, time)) { f.end(); s.queue.shift(); } }
      else if (s.move) {
        s.move.t += dt / 1.1;
        const k = ease(clamp(s.move.t, 0, 1));
        jar.group.position.copy(s.move.from).lerp(s.home, k);
        jar.group.position.z += Math.sin(Math.PI * k) * 1.6; // step forward to pass the others
        jar.group.position.y += Math.sin(Math.PI * k) * 0.3;
        if (s.move.t >= 1) s.move = null;
      } else jar.group.position.copy(s.home);
      jar.groundY = s.home.y;
      s.tray.position.copy(jar.group.position);

      // drawer runners bridge the shelf edge and a pulled-out tray
      const jp = jar.group.position, atSlot = Math.abs(jp.x - s.home.x) < 0.01 && Math.abs(jp.y - s.home.y) < 0.01;
      const z0 = shelfFront(s.shelf) - 0.25, z1 = jp.z - 0.525, len = z1 - z0;
      for (const r of s.runners) {
        r.visible = atSlot && len > 0.05;
        if (r.visible) { r.scale.z = len; r.position.set(jp.x + r.userData.x, jp.y - TRAY_T - 0.017, (z0 + z1) / 2); }
      }

      const target = s.player.total - s.queue.reduce((a, q) => a + q.ml * (1 - q.delivered), 0);
      s.displayMl += (target - s.displayMl) * (1 - Math.exp(-dt * (s.queue.length ? 10 : 2.2)));
      if (Math.abs(target - s.displayMl) < 0.5) s.displayMl = target;
      jar.level = jar.levelForFraction(s.displayMl / s.player.goal);
      jar.update(dt, time);
      for (const fl of jar.floaters) fl.update(dt, time);
      separateFloaters(jar.floaters);
    }

    // plaques sit on each tray's front edge
    const active = ctx.director?.current === 'bar';
    const focus = view.focused;
    // plaques scale with how wide a shelf slot is on screen so neighbours never overlap
    const a = new THREE.Vector3(0, shelfY(0), JAR_Z).project(camera), b = new THREE.Vector3(SLOT, shelfY(0), JAR_Z).project(camera);
    const slotPx = Math.abs(b.x - a.x) * 0.5 * innerWidth;
    $('#labels').style.setProperty('--plaque', clamp(slotPx / 112, 0.5, 1.15).toFixed(3));
    for (const s of seats) {
      const p = s.jar.group.position, L = s.label;
      _v.set(p.x, p.y - TRAY_T - 0.03, p.z + 1.07).project(camera);
      if (!active || _v.z > 1) { L.el.style.opacity = 0; continue; }
      L.el.style.transform = `translate(${(_v.x * 0.5 + 0.5) * innerWidth}px, ${(-_v.y * 0.5 + 0.5) * innerHeight}px) translateX(-50%) scale(var(--plaque, 1))`;
      L.el.style.opacity = focus && focus !== s ? 0.3 : 1;
      L.el.classList.toggle('pouring', !!s.queue[0]?.started);
    }
    if ((labelTick += dt) > 0.12) {
      labelTick = 0;
      for (const s of seats) {
        const L = s.label, r = s.displayMl / s.player.goal;
        L.rank.textContent = `#${s.rank}`;
        L.el.dataset.medal = ctx.settings.order === 'rank' && s.rank <= 3 ? s.rank : '';
        L.n.textContent = `${fmt(s.displayMl)} / ${fmt(s.player.goal)} · ${Math.round(r * 100)}%`;
        L.bar.style.width = `${clamp(r, 0, 1) * 100}%`;
      }
      if (focus) updateCaption();
    }
  }

  // ---------------------------------------------------------------- input
  const seatMeshes = () => seats.flatMap((s) => [s.jar.glass, s.jar.water.mesh]);
  const hitSeat = (ray) => ray.intersectObjects(seatMeshes(), false)[0]?.object.userData.vessel?.seat ?? null;
  function nearestSeatOnScreen(ev) {
    let best = null, bd = Infinity; const v = new THREE.Vector3();
    for (const s of seats) {
      v.copy(s.jar.group.position).add(new THREE.Vector3(0, 1.2, 0)).project(camera);
      const d = Math.hypot((v.x * 0.5 + 0.5) * innerWidth - ev.clientX, (-v.y * 0.5 + 0.5) * innerHeight - ev.clientY);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  return {
    id: 'bar', root, seats, you, lights, layout: { floorY, halfW, wallZ: WALL_Z, centerY: (bounds.minY + bounds.maxY) / 2 },
    get youGlass() { return you.jar; },
    pose, update, drink, view,
    vessels: () => seats.map((s) => s.jar),
    floaters: () => seats.flatMap((s) => s.jar.floaters),
    onEnter() { updateCaption(); },
    onLeave() { view.showAll(); $('#focus').hidden = true; },
    hover(ray) {
      const s = hitSeat(ray);
      if (!s) return null;
      return { cursor: 'zoom-in', html: `<b>#${s.rank} ${s.player.name}</b> · ${fmt(s.displayMl)} / ${fmt(s.player.goal)} ml<br><small>${view.focused === s ? 'click the water to splash' : 'click or scroll to look closer'}</small>` };
    },
    click(ray) {
      const s = hitSeat(ray);
      if (s && view.focused === s) { ctx.splash(s.jar, ray); return true; }
      if (s) { view.focus(s); return true; }
      if (view.focused) { view.showAll(); return true; }
      return false;
    },
    wheel(ev, ray) {
      if (ev.deltaY < 0) view.focus(hitSeat(ray) || nearestSeatOnScreen(ev)); else view.showAll();
    },
    key(e) {
      if (e.key === 'Escape') view.showAll();
      if (e.key === 'f' || e.key === 'F') view.focus(you);
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const list = seats.slice().sort((a, b) => a.rank - b.rank), k = list.length;
        const i = list.indexOf(view.focused ?? you);
        view.focus(list[(i + (e.key === 'ArrowRight' ? 1 : k - 1)) % k]);
      }
    },
    setYourGlass(glass) { you.jar = restyle(you.jar, glass, lightDir, scene); you.jar.seat = you; },
  };
}
