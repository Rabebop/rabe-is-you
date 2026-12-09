// Deterministic, browser-independent subset of the rules needed by this project.
export const NOUNS = new Set(['RABE', 'BOSS', 'DOOR', 'MAIL', 'ICE', 'WORK', 'WINE', 'APE', 'WALL', 'GATE', '18:00', 'DIMUTU', 'BOX', 'HOME', 'BED', 'KEY', 'BOTTLE', 'MONKEY', 'DRAIN']);
export const PROPERTIES = new Set(['YOU', 'PUSH', 'STOP', 'DEFEAT', 'SINK', 'WIN']);
export const DIRECTIONS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
export const wordRole = word => NOUNS.has(word) ? 'noun' : PROPERTIES.has(word) ? 'property' : 'operator';
const copy = value => structuredClone(value);
const key = (x, y) => `${x},${y}`;

export function readRules(state) {
  const cells = new Map(state.entities.filter(e => e.word).map(e => [key(e.x, e.y), e]));
  const rules = [];
  const seen = new Set();
  const active = new Set();
  for (const start of cells.values()) {
    if (!NOUNS.has(start.word)) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const line = [];
      let x = start.x, y = start.y;
      while (cells.has(key(x, y))) {
        line.push(cells.get(key(x, y)));
        x += dx; y += dy;
      }
      let i = 1;
      const subjects = [line[0]];
      while (line[i]?.word === 'AND' && NOUNS.has(line[i + 1]?.word)) {
        subjects.push(line[i + 1]); i += 2;
      }
      if (line[i]?.word !== 'IS') continue;
      i++;
      const validResult = e => e && (NOUNS.has(e.word) || PROPERTIES.has(e.word));
      if (!validResult(line[i])) continue;
      const results = [line[i++]];
      while (line[i]?.word === 'AND' && validResult(line[i + 1])) {
        results.push(line[i + 1]); i += 2;
      }
      let hasRule = false;
      for (const subject of subjects) for (const result of results) {
        const id = `${subject.word} IS ${result.word}`;
        hasRule = true;
        if (!seen.has(id)) {
          rules.push({ subject: subject.word, result: result.word, text: id });
          seen.add(id);
        }
      }
      if (hasRule) for (const entity of line.slice(0, i)) active.add(entity.id);
    }
  }
  return { rules, active };
}

export function propertiesFor(entity, rules) {
  if (entity.word) return new Set(['PUSH']);
  const properties = new Set(rules.filter(r => r.subject === entity.type && PROPERTIES.has(r.result)).map(r => r.result));
  return properties;
}

export function inspect(state) {
  const { rules, active } = readRules(state);
  const controlled = state.entities.filter(e => propertiesFor(e, rules).has('YOU'));
  // The clock strikes when a rule finally gives the hour a meaning (18:00 IS APE, 18:00 IS WIN…).
  return { rules, active, controlled, time: rules.some(r => r.subject === '18:00') ? '18:00' : '17:59' };
}

function transform(entities, rules) {
  const output = [];
  for (const entity of entities) {
    if (entity.word) { output.push(entity); continue; }
    const targets = [...new Set(rules.filter(r => r.subject === entity.type && NOUNS.has(r.result)).map(r => r.result))];
    // A IS A prevents the other transformations of A.
    if (!targets.length || targets.includes(entity.type)) { output.push(entity); continue; }
    targets.forEach((type, i) => output.push({ ...entity, type, id: i === 0 ? entity.id : `${entity.id}:${type}` }));
  }
  return output;
}

function interactions(state, rules) {
  const cells = new Map();
  for (const entity of state.entities) {
    const cell = key(entity.x, entity.y);
    if (!cells.has(cell)) cells.set(cell, []);
    cells.get(cell).push(entity);
  }
  const removed = new Set();
  for (const entities of cells.values()) {
    if (entities.length > 1 && entities.some(e => propertiesFor(e, rules).has('SINK'))) {
      entities.forEach(e => removed.add(e.id));
      continue;
    }
    const hazards = entities.filter(e => propertiesFor(e, rules).has('DEFEAT'));
    for (const entity of entities) {
      if (propertiesFor(entity, rules).has('YOU') && hazards.some(e => e.id !== entity.id)) removed.add(entity.id);
    }
  }
  state.entities = state.entities.filter(e => !removed.has(e.id));
  // Sinking a word can break a rule before the victory check.
  const survivingRules = readRules(state).rules;
  state.won = state.entities.some(you => propertiesFor(you, survivingRules).has('YOU') &&
    state.entities.some(goal => goal.x === you.x && goal.y === you.y && propertiesFor(goal, survivingRules).has('WIN')));
}

export function makeState(level) {
  const state = {
    width: level.width, height: level.height,
    walls: copy(level.walls ?? []), entities: copy(level.entities), moves: 0, won: false,
  };
  const ids = state.entities.map(e => e.id);
  if (new Set(ids).size !== ids.length) throw new Error('Entity IDs must be unique');
  interactions(state, readRules(state).rules);
  return state;
}

export function step(state, direction) {
  const delta = DIRECTIONS[direction];
  if (!delta || state.won) return state;
  const before = inspect(state);
  if (!before.controlled.length) return state;
  const [dx, dy] = delta;
  const walls = new Set(state.walls.map(([x, y]) => key(x, y)));
  const byCell = new Map();
  for (const entity of state.entities) {
    const cell = key(entity.x, entity.y);
    if (!byCell.has(cell)) byCell.set(cell, []);
    byCell.get(cell).push(entity);
  }
  const props = new Map(state.entities.map(e => [e.id, propertiesFor(e, before.rules)]));
  const movers = new Set(before.controlled.map(e => e.id));
  let plan = new Map();
  function move(entity, candidate, visiting) {
    if (candidate.has(entity.id)) return true;
    if (visiting.has(entity.id)) return false;
    const x = entity.x + dx, y = entity.y + dy;
    if (x < 0 || y < 0 || x >= state.width || y >= state.height || walls.has(key(x, y))) return false;
    const nextVisiting = new Set(visiting).add(entity.id);
    for (const other of byCell.get(key(x, y)) ?? []) {
      if (candidate.has(other.id)) continue;
      const p = props.get(other.id);
      if (movers.has(other.id)) {
        const branch = new Map(candidate);
        if (move(other, branch, nextVisiting)) {
          for (const [id, position] of branch) candidate.set(id, position);
          continue;
        }
      }
      if (p.has('PUSH')) {
        if (!move(other, candidate, nextVisiting)) return false;
      } else if (p.has('STOP')) return false;
    }
    candidate.set(entity.id, { x, y });
    return true;
  }
  // Front actors first; a failed push never leaks a partial movement plan.
  const actors = [...before.controlled].sort((a, b) => (b.x * dx + b.y * dy) - (a.x * dx + a.y * dy));
  for (const actor of actors) {
    const candidate = new Map(plan);
    if (move(actor, candidate, new Set())) plan = candidate;
  }
  const next = copy(state);
  next.entities = next.entities.map(e => plan.has(e.id) ? { ...e, ...plan.get(e.id) } : e);
  const afterRules = readRules(next).rules;
  next.entities = transform(next.entities, afterRules);
  interactions(next, afterRules);
  if (JSON.stringify(next.entities) === JSON.stringify(state.entities) && next.won === state.won) return state;
  next.moves++;
  return next;
}

export class Game {
  constructor(level) { this.initial = makeState(level); this.state = copy(this.initial); this.history = []; }
  move(direction) {
    const next = step(this.state, direction);
    if (next === this.state) return false;
    this.history.push(this.state); this.state = next; return true;
  }
  undo() { if (!this.history.length) return false; this.state = this.history.pop(); return true; }
  restart() { this.state = copy(this.initial); this.history = []; }
}
