// Players at the table. "You" is backed by the real store; teammates are mock data for the proof
// of concept (seeded per day so a reload looks the same) until the Cloudflare roster exists.
import { dayKey } from './store.js';
import { TRINKET_KEYS } from './trinkets.js';
import { STYLE_KEYS, GLASS_TINTS } from './vessels.js';

const NAMES = ['Ash', 'Bram', 'Cleo', 'Dax', 'Eir', 'Fen', 'Gus', 'Hana', 'Iko', 'Juno', 'Kit', 'Lux', 'Mo', 'Nell'];
const CUPS = [['rocks', 150], ['tumbler', 250], ['bottle', 500]];

function seeded(str) {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}

export function makeRoster(count, store, yourGlass) {
  const rnd = seeded('wellspring-' + dayKey());
  const hour = new Date().getHours() + new Date().getMinutes() / 60;
  const dayShare = Math.min(1, Math.max(0.4, (hour - 7) / 13)); // teammates have drunk more later in the day (floor keeps the demo lively)
  const players = [{
    id: 'you', name: 'You', isYou: true, glass: yourGlass,
    get goal() { return store.goal; }, get total() { return store.total(); },
  }];
  for (let i = 0; i < count - 1; i++) {
    const goal = 2000 + Math.round(rnd() * 5) * 250;
    players.push({
      id: 'p' + i, name: NAMES[i % NAMES.length], isYou: false,
      goal, total: Math.round((goal * dayShare * (0.15 + rnd() * 1.1)) / 50) * 50,
      glass: {
        style: STYLE_KEYS[Math.floor(rnd() * STYLE_KEYS.length)],
        tint: rnd() < 0.45 ? 'clear' : Object.keys(GLASS_TINTS)[1 + Math.floor(rnd() * (Object.keys(GLASS_TINTS).length - 1))],
        trinkets: [TRINKET_KEYS[Math.floor(rnd() * TRINKET_KEYS.length)]].concat(rnd() < 0.3 ? [TRINKET_KEYS[Math.floor(rnd() * TRINKET_KEYS.length)]] : []),
      },
    });
  }
  return players;
}

// Teammates drink on their own every so often.
export function simulateTeammates(players, onDrink, { min = 7, max = 16 } = {}) {
  let timer = null, on = false;
  const tick = () => {
    if (!on) return;
    const others = players.filter((p) => !p.isYou);
    const p = others[Math.floor(Math.random() * others.length)];
    const [kind, ml] = CUPS[Math.random() < 0.15 ? 2 : Math.random() < 0.55 ? 1 : 0];
    p.total += ml;
    onDrink(p, kind, ml);
    timer = setTimeout(tick, (min + Math.random() * (max - min)) * 1000);
  };
  return {
    set enabled(v) { on = v; clearTimeout(timer); if (v) timer = setTimeout(tick, 2500 + Math.random() * 3000); },
    get enabled() { return on; },
  };
}
