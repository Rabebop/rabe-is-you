import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, inspect, propertiesFor } from '../engine.js';

let serial = 0;
const object = (type, x, y) => ({ id: `t${serial++}`, type, x, y });
const word = (word, x, y) => ({ ...object('TEXT', x, y), word });
const phrase = (text, x, y, vertical = false) => text.split(' ').map((w, i) => word(w, x + (vertical ? 0 : i), y + (vertical ? i : 0)));
const make = (entities, walls = [], width = 15, height = 15) => new Game({ width, height, entities, walls });
const rabeRule = () => phrase('RABE IS YOU', 0, 0);

test('push chains are atomic when blocked, and blocked input does not add undo history', () => {
  const rabe = object('RABE', 1, 5), a = word('ICE', 2, 5), b = word('PUSH', 3, 5);
  const game = make([...rabeRule(), rabe, a, b], [[4, 5]]);
  const original = structuredClone(game.state);
  assert.equal(game.move('right'), false);
  assert.deepEqual(game.state, original);
  assert.equal(game.history.length, 0);
  game.state.walls = [];
  assert.equal(game.move('right'), true);
  assert.equal(game.state.entities.find(e => e.id === b.id).x, 4);
});

test('PUSH plus STOP permits pushing; STOP alone blocks', () => {
  const work = object('WORK', 2, 5);
  const game = make([...rabeRule(), ...phrase('WORK IS STOP', 0, 2), ...phrase('WORK IS PUSH', 5, 2), object('RABE', 1, 5), work]);
  game.move('right');
  assert.equal(game.state.entities.find(e => e.id === work.id).x, 3);
  game.state.entities = game.state.entities.filter(e => e.word !== 'PUSH');
  assert.equal(game.move('right'), false);
});

test('noun transformations persist after breaking the sentence and undo restores original type', () => {
  const boss = object('BOSS', 8, 8);
  const game = make([...rabeRule(), ...phrase('BOSS IS ICE', 0, 3), object('RABE', 5, 5), boss]);
  game.move('right');
  assert.equal(game.state.entities.find(e => e.id === boss.id).type, 'ICE');
  game.state.entities.find(e => e.word === 'ICE').x = 10;
  game.move('down');
  assert.equal(game.state.entities.find(e => e.id === boss.id).type, 'ICE');
  game.undo(); game.undo();
  assert.equal(game.state.entities.find(e => e.id === boss.id).type, 'BOSS');
});

test('identity rules prevent transformation into another noun', () => {
  const boss = object('BOSS', 8, 8);
  const game = make([...rabeRule(), ...phrase('BOSS IS ICE', 0, 3), ...phrase('BOSS IS BOSS', 0, 4), object('RABE', 5, 5), boss]);
  game.move('right');
  assert.equal(game.state.entities.find(e => e.id === boss.id).type, 'BOSS');
});

test('AND shares control; a wall immobilizes only the blocked actor', () => {
  const rabe = object('RABE', 1, 5), ice = object('ICE', 5, 5);
  const game = make([...phrase('RABE AND ICE IS YOU', 0, 0), rabe, ice], [[2, 5]]);
  game.move('right');
  assert.equal(game.state.entities.find(e => e.id === rabe.id).x, 1);
  assert.equal(game.state.entities.find(e => e.id === ice.id).x, 6);
});

test('two controlled STOP objects can move as a group without input-order dependence', () => {
  const a = object('RABE', 1, 5), b = object('ICE', 2, 5);
  const rules = [...phrase('RABE AND ICE IS YOU AND STOP', 0, 0)];
  const forward = make([...rules, a, b]), reverse = make([...rules, b, a]);
  forward.move('right'); reverse.move('right');
  for (const game of [forward, reverse]) {
    assert.equal(game.state.entities.find(e => e.id === a.id).x, 2);
    assert.equal(game.state.entities.find(e => e.id === b.id).x, 3);
  }
});

test('SINK destroys the controlled object and wine; undo restores both', () => {
  const rabe = object('RABE', 1, 5), wine = object('WINE', 2, 5);
  const game = make([...rabeRule(), ...phrase('WINE IS SINK', 0, 2), rabe, wine]);
  game.move('right');
  assert.equal(game.state.entities.some(e => [rabe.id, wine.id].includes(e.id)), false);
  assert.equal(inspect(game.state).controlled.length, 0);
  assert.equal(game.move('right'), false);
  game.undo();
  assert.equal(game.state.entities.some(e => e.id === wine.id), true);
  assert.equal(inspect(game.state).controlled.length, 1);
});

test('a pushed word can be sacrificed in wine, so level design must account for that shortcut', () => {
  const tile = word('PUSH', 2, 5), wine = object('WINE', 3, 5);
  const game = make([...rabeRule(), ...phrase('WINE IS SINK', 0, 2), object('RABE', 1, 5), tile, wine]);
  game.move('right');
  assert.equal(game.state.entities.some(e => [tile.id, wine.id].includes(e.id)), false);
});

test('DEFEAT removes the controlled actor, not the boss; undo and restart recover the state', () => {
  const boss = object('BOSS', 2, 5);
  const game = make([...rabeRule(), ...phrase('BOSS IS DEFEAT', 0, 2), object('RABE', 1, 5), boss]);
  game.move('right');
  assert.equal(inspect(game.state).controlled.length, 0);
  assert.equal(game.state.entities.some(e => e.id === boss.id), true);
  game.undo(); assert.equal(inspect(game.state).controlled.length, 1);
  game.move('down'); game.restart();
  assert.equal(game.state.moves, 0); assert.equal(game.history.length, 0);
});

test('a word can close two sentences at once: 18:00 IS APE across, APE IS WIN down', () => {
  const clock = object('18:00', 7, 7);
  const game = make([...rabeRule(), object('RABE', 1, 5), clock, word('18:00', 3, 5), word('IS', 4, 5), ...phrase('APE IS WIN', 6, 5, true)]);
  assert.equal(inspect(game.state).time, '17:59');
  game.move('right'); game.move('right');
  assert.deepEqual(inspect(game.state).rules.map(r => r.text).sort(), ['18:00 IS APE', 'APE IS WIN', 'RABE IS YOU']);
  assert.equal(inspect(game.state).time, '18:00');
  assert.equal(game.state.entities.find(e => e.id === clock.id).type, 'APE');
});

test('touching WIN ends the level; undo can undo victory', () => {
  const game = make([...rabeRule(), ...phrase('APE IS WIN', 0, 2), object('RABE', 1, 5), object('APE', 2, 5)]);
  game.move('right'); assert.equal(game.state.won, true);
  assert.equal(game.move('right'), false);
  game.undo(); assert.equal(game.state.won, false);
});

test('being YOU and WIN at once wins on the spot', () => {
  const game = make([...rabeRule(), ...phrase('IS WIN', 0, 1, true).slice(0, 1), word('WIN', 3, 2), object('RABE', 4, 2)]);
  game.move('left'); game.move('left');
  assert.equal(game.state.won, false);
  const g2 = make([...rabeRule(), word('IS', 0, 1), word('WIN', 0, 2), object('RABE', 5, 5)]);
  assert.equal(g2.state.won, true);
});

test('walls and text occupying walls are traversable unless WALL IS STOP is active',()=>{
  const wall=object('WALL',2,5),wall2=object('WALL',3,5),tile=word('WIN',2,5);
  const game=make([...rabeRule(),...phrase('WALL IS STOP',0,2),object('RABE',1,5),wall,wall2,tile]);
  assert.equal(game.move('right'),false);
  const stop=game.state.entities.find(e=>e.word==='STOP');stop.x=10;
  assert(game.move('right'));assert.equal(game.state.entities.find(e=>e.id===tile.id).x,3);
  game.state.entities.find(e=>e.word==='STOP').x=2;
  assert(game.move('left'));assert.equal(game.move('right'),false);
});
test('pushing BOSS onto a winning door does not make BOSS disappear or win',()=>{
  const boss=object('BOSS',2,5);
  const game=make([...rabeRule(),...phrase('BOSS IS PUSH',0,2),...phrase('DOOR IS WIN',5,2),object('RABE',1,5),boss,object('DOOR',3,5)]);
  assert(game.move('right'));assert.equal(game.state.won,false);
  assert.equal(game.state.entities.find(e=>e.id===boss.id).x,3);
  assert(game.move('right'));assert.equal(game.state.won,true);
});
