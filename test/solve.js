// Exhaustive breadth-first search with the real engine: the shortest solution of a room, or none
// within the limit. A development tool for designing rooms:  node test/solve.js <room id> …
// Walls whose WALL IS STOP can never break are turned into fixed blocks, which keeps states small.
import { makeState, step, inspect } from '../engine.js';
const dirs = ['up', 'right', 'down', 'left'], letter = { up: 'U', right: 'R', down: 'D', left: 'L' };
const encode = s => s.entities.map(e => `${e.id}~${e.type}~${e.x}~${e.y}`).sort().join('|');
export function solve(level, { max = 4e6 } = {}) {
  const full = makeState(level);
  const fixedWalls = full.entities.filter(e => !e.word && e.type === 'WALL').map(e => [e.x, e.y]);
  const words = new Map(full.entities.filter(e => e.word).map(e => [e.id, e.word]));
  const base = { width: full.width, height: full.height, walls: fixedWalls, moves: 0, won: false };
  const decode = k => ({ ...base, walls: fixedWalls, entities: k.split('|').map(part => {
    const [id, type, x, y] = part.split('~'); const e = { id, type, x: +x, y: +y };
    if (words.has(id)) e.word = words.get(id); return e;
  }) });
  const first = encode({ entities: full.entities.filter(e => e.word || e.type !== 'WALL') });
  const parent = new Map([[first, null]]);
  let frontier = [first], depth = 0;
  while (frontier.length && parent.size < max) {
    const next = []; depth++;
    for (const k of frontier) {
      const state = decode(k);
      for (const dir of dirs) {
        const after = step(state, dir);
        if (after === state) continue;
        const k2 = encode(after);
        if (parent.has(k2)) continue;
        parent.set(k2, [k, letter[dir]]);
        if (after.won) {
          let path = '', cur = k2;
          while (parent.get(cur)) { path = parent.get(cur)[1] + path; cur = parent.get(cur)[0]; }
          return { moves: path, length: path.length, states: parent.size, rules: inspect(after).rules.map(r => r.text) };
        }
        next.push(k2);
      }
    }
    frontier = next;
  }
  return { moves: null, states: parent.size, depth, exhausted: !frontier.length };
}
if (process.argv[1]?.endsWith('solve.js')) {
  const { levels } = await import('../level.js');
  for (const id of process.argv.slice(2)) {
    const t = Date.now(), r = solve(levels.find(l => l.id === id));
    console.log(id, JSON.stringify(r), `${Date.now() - t} ms`);
  }
}
