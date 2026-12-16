// Intake storage. LocalStore is the stand-in for the proof of concept; a CloudStore talking to a
// Cloudflare Worker (+ D1) should implement the same methods so the UI never changes.
const KEY = 'wellspring.v1';

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export class LocalStore {
  constructor() {
    try { this.data = JSON.parse(localStorage.getItem(KEY)); } catch { this.data = null; }
    this.data ||= { goal: 2500, days: {} };
    this.listeners = new Set();
  }
  get mode() { return 'local'; }
  get goal() { return this.data.goal; }
  setGoal(ml) { this.data.goal = Math.max(250, Math.round(ml)); this._save(); }
  entries(day = dayKey()) { return this.data.days[day] || []; }
  total(day = dayKey()) { return this.entries(day).reduce((s, e) => s + e.ml, 0); }
  add(ml, kind) {
    const day = dayKey();
    const e = { id: crypto.randomUUID?.() || String(Math.random()).slice(2), t: Date.now(), ml, kind };
    (this.data.days[day] ||= []).push(e);
    this._save(); return e;
  }
  remove(id) {
    const day = dayKey(), list = this.entries(day), i = list.findIndex(e => e.id === id);
    if (i < 0) return null;
    const [e] = list.splice(i, 1); this._save(); return e;
  }
  // { day, total } for the last n days, oldest first
  history(n = 7) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      out.push({ day: d, total: this.total(dayKey(d)) });
    }
    return out;
  }
  // consecutive days hitting the goal, counting today only once it is reached
  streak() {
    let n = 0;
    for (let i = 0; i < 3650; i++) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const hit = this.total(dayKey(d)) >= this.goal;
      if (hit) n++; else if (i > 0) break;
    }
    return n;
  }
  lifetime() {
    const days = Object.values(this.data.days).map((l) => l.reduce((s, e) => s + e.ml, 0)).filter((t) => t > 0);
    return { total: days.reduce((a, b) => a + b, 0), days: days.length, best: Math.max(0, ...days) };
  }
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  _save() { localStorage.setItem(KEY, JSON.stringify(this.data)); this.listeners.forEach(f => f()); }
}
