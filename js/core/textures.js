// Procedural canvas textures shared by the spaces (no image assets needed).
import * as THREE from 'three';

let seed = 7;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

// Horizontal planks with wavy grain.
export function drawWood(g, W, H, { light = 36, planks = 6, hue = 26, sat = 22 } = {}) {
  const ph = H / planks;
  for (let i = 0; i < planks; i++) {
    g.save(); g.beginPath(); g.rect(0, i * ph, W, ph); g.clip();
    g.fillStyle = `hsl(${hue + rnd() * 8}, ${sat + rnd() * 8}%, ${light + rnd() * 8}%)`; g.fillRect(0, i * ph, W, ph);
    for (let k = 0; k < 50; k++) {
      const y0 = i * ph + rnd() * ph, f1 = 0.002 + rnd() * 0.004, p1 = rnd() * 10;
      g.strokeStyle = `rgba(${rnd() < 0.5 ? '30,15,6' : '120,80,45'},${0.05 + rnd() * 0.14})`;
      g.lineWidth = 0.6 + rnd() * 1.6; g.beginPath();
      for (let x = 0; x <= W; x += 12) { const y = y0 + Math.sin(x * f1 + p1) * 6 + Math.sin(x * 0.017 + k) * 1.5; x ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
    g.restore();
    g.fillStyle = 'rgba(15,8,3,0.6)'; g.fillRect(0, i * ph, W, 2);
  }
}
export const woodTexture = (opts, repeat) => canvasTex(1024, 256, (g, w, h) => drawWood(g, w, h, { light: 34, planks: 3, ...opts }), repeat);

// Floorboards: staggered plank ends.
export const floorTexture = (repeat) => canvasTex(1024, 1024, (g, w, h) => {
  drawWood(g, w, h, { light: 24, planks: 8, sat: 26 });
  const ph = h / 8;
  for (let i = 0; i < 8; i++) for (let k = 0; k < 2; k++) { g.fillStyle = 'rgba(10,5,2,0.6)'; g.fillRect((rnd() * w) | 0, i * ph, 3, ph); }
}, repeat);

// Plaster upper wall with tongue-and-groove boards.
export const boardsTexture = (repeat, base = '#ddd4c2') => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * 0.035})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 30, 1 + rnd() * 3); }
  for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(60,45,30,0.35)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 3, 0, 1, h); }
}, repeat);

// Dressed stone blocks in staggered courses.
export const stoneTexture = (repeat) => canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#4a4744'; g.fillRect(0, 0, w, h);
  const rows = 8, rh = h / rows;
  for (let r = 0; r < rows; r++) {
    let x = r % 2 ? -rh * 0.8 : 0;
    while (x < w) {
      const bw = rh * (1.3 + rnd() * 1.2), l = 50 + rnd() * 16;
      g.fillStyle = `hsl(${30 + rnd() * 15}, ${6 + rnd() * 6}%, ${l}%)`;
      g.fillRect(x + 3, r * rh + 3, bw - 6, rh - 6);
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * 0.08})`; g.fillRect(x + rnd() * bw, r * rh + rnd() * rh, 2 + rnd() * 10, 1 + rnd() * 4); }
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 3, r * rh + rh - 8, bw - 6, 5);
      x += bw;
    }
  }
}, repeat);

// Veined marble.
export const marbleTexture = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#e9e5dc'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 26; k++) {
    g.strokeStyle = `rgba(${90 + rnd() * 40},${90 + rnd() * 30},${100 + rnd() * 30},${0.08 + rnd() * 0.25})`;
    g.lineWidth = 0.5 + rnd() * 2.5; g.beginPath();
    let x = rnd() * w, y = 0;
    g.moveTo(x, y);
    while (y < h) { x += (rnd() - 0.5) * 40; y += 10 + rnd() * 30; g.lineTo(x, y); }
    g.stroke();
  }
});

// Calm painted plaster: soft mottling only, so walls read as one quiet surface in either look.
export const plasterTexture = (repeat) => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#e4dccb'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 70;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `rgba(${rnd() < 0.5 ? '120,100,80' : '255,250,240'},${0.02 + rnd() * 0.03})`);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}, repeat);

// Oak wainscot: raised panels between stiles and rails.
export const wainscotTexture = (repeat) => canvasTex(512, 256, (g, w, h) => {
  drawWood(g, w, h, { light: 40, planks: 2, hue: 26, sat: 24 });
  const pw = w / 2, m = 22;
  for (let i = 0; i < 2; i++) {
    const x = i * pw + m, y = m, ww = pw - m * 2, hh = h - m * 2;
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(x, y, ww, 5); g.fillRect(x, y, 5, hh);
    g.fillStyle = 'rgba(255,230,190,0.18)'; g.fillRect(x, y + hh - 5, ww, 5); g.fillRect(x + ww - 5, y, 5, hh);
    g.fillStyle = 'rgba(255,230,190,0.06)'; g.fillRect(x + 14, y + 14, ww - 28, hh - 28);
  }
}, repeat);
