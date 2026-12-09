// Bounded development helper. All candidate moves use the real game engine.
import { step } from '../engine.js';
const dirs = ['up', 'right', 'down', 'left'];
export const hash = s => s.entities.map(e => `${e.id}:${e.type}:${e.x},${e.y}`).join('|');
class Heap {
  a = [];
  push(item) {
    this.a.push(item); let i = this.a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (this.a[p].f <= item.f) break; this.a[i] = this.a[p]; i = p; }
    this.a[i] = item;
  }
  pop() {
    const top = this.a[0], end = this.a.pop();
    if (this.a.length) {
      let i = 0;
      while (i * 2 + 1 < this.a.length) {
        let c = i * 2 + 1;
        if (c + 1 < this.a.length && this.a[c + 1].f < this.a[c].f) c++;
        if (this.a[c].f >= end.f) break;
        this.a[i] = this.a[c]; i = c;
      }
      this.a[i] = end;
    }
    return top;
  }
}
export function plan(start, targets, { movable = Object.keys(targets), actor, frozen = [], max = 60000 } = {}) {
  const allowed = new Set(movable);
  const fixed = start.entities.filter(e => (e.word && !allowed.has(e.id)) || frozen.includes(e.id));
  const essential = Object.keys(targets);
  const distance = state => {
    let h = 0;
    for (const [id, [x, y]] of Object.entries(targets)) {
      const e = state.entities.find(e => e.id === id);
      if (!e) return Infinity;
      h += Math.abs(e.x - x) + Math.abs(e.y - y);
    }
    if (actor) {
      const e = state.entities.find(e => e.id === 'rabe-body');
      if (!e) return Infinity;
      h += Math.abs(e.x - actor[0]) + Math.abs(e.y - actor[1]);
    }
    return h;
  };
  const queue = new Heap(), seen = new Map();
  queue.push({ state: start, parent: null, dir: null, g: 0, f: distance(start) * 3 });
  seen.set(hash(start), 0);
  let expanded = 0;
  while (queue.a.length && expanded++ < max) {
    const current = queue.pop(), h = distance(current.state);
    if (h === 0) {
      const path = []; let node = current;
      while (node.parent) { path.push(node.dir); node = node.parent; }
      return { path: path.reverse(), state: current.state, expanded };
    }
    for (const dir of dirs) {
      const next = step(current.state, dir);
      if (next === current.state) continue;
      if (fixed.some(e => { const n = next.entities.find(n => n.id === e.id); return !n || n.type !== e.type || n.x !== e.x || n.y !== e.y; })) continue;
      if (essential.some(id => !next.entities.some(e => e.id === id))) continue;
      const k = hash(next), g = current.g + 1;
      if ((seen.get(k) ?? Infinity) <= g) continue;
      const h2 = distance(next);
      if (!Number.isFinite(h2)) continue;
      seen.set(k, g);
      queue.push({ state: next, parent: current, dir, g, f: g + h2 * 3 });
    }
  }
  throw new Error(`No path within ${expanded} states; ${seen.size} visited`);
}
