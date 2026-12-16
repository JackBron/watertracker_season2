// Rustic metal name plaques fixed to the front of the bar shelves, one per shelf slot. They show
// whichever player currently stands in that slot. They're real geometry, so a glass pulled forward
// (and the water falling into it) passes in front of them. The lettering is on CLEAN_LAYER so the
// Hatch look never hatches over it.
import * as THREE from 'three';
import { CLEAN_LAYER } from '../core/stylize.js';
import { WATER_COLORS } from '../core/vessels.js';

const W = 512, H = 168, RES = 2; // layout units (drawn at 2x for crisp lettering); the face keeps this aspect
export const PLAQUE_W = 1.85, PLAQUE_H = PLAQUE_W * H / W;
const fmt = (n) => Math.round(n).toLocaleString();
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

// one fixed set of scratches and patina per plaque, so redrawing the text doesn't make the metal flicker
function wear(seed) {
  let s = seed * 9301 + 49297;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return {
    blotches: Array.from({ length: 14 }, () => [r() * W, r() * H, 10 + r() * 40, r()]),
    scratches: Array.from({ length: 22 }, () => [r() * W, r() * H, (r() - 0.5) * 80, (r() - 0.5) * 14]),
    pits: Array.from({ length: 90 }, () => [r() * W, r() * H, r()]),
  };
}

function drawPlaque(g, d, worn) {
  const iron = d.you;
  // metal body: aged brass, or blackened iron for your own glass
  const body = g.createLinearGradient(0, 0, 0, H);
  if (iron) { body.addColorStop(0, '#55545a'); body.addColorStop(0.45, '#3b3a3f'); body.addColorStop(1, '#24232a'); }
  else { body.addColorStop(0, '#b8924e'); body.addColorStop(0.45, '#97733a'); body.addColorStop(1, '#6b4f24'); }
  g.fillStyle = body; g.fillRect(0, 0, W, H);
  // patina, pitting and scratches
  for (const [x, y, rad, k] of worn.blotches) {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, iron ? `rgba(120,70,40,${0.12 * k})` : `rgba(70,115,95,${0.22 * k})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (const [x, y, k] of worn.pits) { g.fillStyle = `rgba(0,0,0,${0.08 + 0.12 * k})`; g.fillRect(x, y, 1.5, 1.5); }
  g.lineWidth = 1;
  for (const [x, y, dx, dy] of worn.scratches) { g.strokeStyle = 'rgba(255,240,210,0.13)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke(); }
  // bevelled, darkened edge
  g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.strokeRect(5, 5, W - 10, H - 10);
  g.lineWidth = 2; g.strokeStyle = iron ? 'rgba(255,255,255,0.18)' : 'rgba(255,235,190,0.35)'; g.strokeRect(12, 12, W - 24, H - 24);
  // rivets
  for (const [x, y] of [[22, 22], [W - 22, 22], [22, H - 22], [W - 22, H - 22]]) {
    const rv = g.createRadialGradient(x - 2, y - 2, 1, x, y, 8);
    rv.addColorStop(0, iron ? '#9a9aa2' : '#f0d28a'); rv.addColorStop(1, iron ? '#1c1c20' : '#4a3414');
    g.fillStyle = rv; g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill();
  }
  // engraved text: a dark cut with a light lip below it
  const engrave = (text, x, y, font, align = 'left') => {
    g.font = font; g.textAlign = align; g.textBaseline = 'middle';
    g.fillStyle = iron ? 'rgba(255,215,140,0.28)' : 'rgba(255,240,200,0.4)'; g.fillText(text, x + 1.5, y + 1.5);
    g.fillStyle = iron ? '#e3b45a' : 'rgba(40,24,6,0.9)'; g.fillText(text, x, y);
  };
  // stamped rank medallion
  g.lineWidth = 3; g.strokeStyle = iron ? 'rgba(227,180,90,0.8)' : 'rgba(40,24,6,0.75)';
  g.beginPath(); g.arc(80, H / 2, 46, 0, Math.PI * 2); g.stroke();
  engrave(`${d.rank}`, 80, H / 2 + 3, '700 54px "Iowan Old Style", Georgia, serif', 'center');
  if (d.medal) { g.fillStyle = '#f5d36b'; g.font = '700 26px Georgia, serif'; g.textAlign = 'center'; g.fillText('★', 80, 26); }
  // name and amount, sized to fit the plate
  const name = d.name.toUpperCase();
  let size = 52; g.font = `700 ${size}px "Iowan Old Style", Georgia, serif`;
  while (g.measureText(name).width > W - 180 && size > 28) { size -= 2; g.font = `700 ${size}px "Iowan Old Style", Georgia, serif`; }
  engrave(name, 142, 52, g.font);
  engrave(`${fmt(d.ml)} ml · ${Math.round(d.pct * 100)}%`, 142, 104, '700 32px ui-monospace, Consolas, monospace');
  // progress groove, inlaid with the player's water colour (gold once the goal is met)
  const gx = 142, gy = 128, gw = W - 142 - 36, gh = 12;
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(gx, gy, gw, gh);
  g.fillStyle = d.pct >= 1 ? '#e8b64a' : hex(WATER_COLORS[d.water]?.color ?? 0x3d9fd0);
  g.fillRect(gx + 1, gy + 1, Math.max(0, Math.min(1, d.pct)) * (gw - 2), gh - 2);
  g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(gx + 1, gy + 1, Math.max(0, Math.min(1, d.pct)) * (gw - 2), 2);
}

export function createPlaque(index) {
  const c = document.createElement('canvas'); c.width = W * RES; c.height = H * RES;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const face = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.45, roughness: 0.55 });
  const edge = new THREE.MeshStandardMaterial({ color: 0x5a4220, metalness: 0.6, roughness: 0.5 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(PLAQUE_W, PLAQUE_H, 0.035), [edge, edge, edge, edge, face, edge]);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.layers.enable(CLEAN_LAYER);
  const worn = wear(index + 1);
  let last = '';
  return {
    mesh,
    // redraws only when what it shows has changed
    show(d) {
      const key = `${d.rank}|${d.name}|${Math.round(d.ml)}|${d.you}|${d.medal}|${d.water}|${d.pct >= 1}`;
      if (key === last) return;
      last = key;
      edge.color.set(d.you ? 0x2a2a2e : 0x5a4220);
      const g = c.getContext('2d'); g.setTransform(RES, 0, 0, RES, 0, 0);
      drawPlaque(g, d, worn);
      tex.needsUpdate = true;
    },
  };
}
